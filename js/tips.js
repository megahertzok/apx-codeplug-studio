// Hover, focus or tap a name marked data-tip to see what it does. Descriptions are this project's own short summaries.
// If the user has loaded their CPS help file, the matching topic from their copy is shown underneath.
import { h } from './ui.js';
import { norm } from './deps.js';
import { helpFor } from './help.js';
let D = { f: {}, o: {}, r: {} }; export const setAbout = d => { D = d; };
export const about = { field: (rec, f) => D.f[`${rec}/${norm(f)}`] ?? D.f[norm(f)] ?? null, option: n => D.o[n] ?? null, record: r => D.r[r] ?? null };
// What to put in data-tip: 'f|record|field', 'o|option name', 'r|record type'
export const tipF = (rec, f) => `f|${rec}|${f}`, tipO = n => `o|${n}`, tipR = r => `r|${r}`;
const box = h('div', { id: 'tip', role: 'tooltip', hidden: true }); let cur = null, t = 0;
function show(el) { const [k, a, ...b] = el.dataset.tip.split('|'), f = b.join('|'); const text = k === 'f' ? about.field(a, f) : k === 'o' ? about.option(a) : about.record(a), hp = k === 'f' ? helpFor(f, a, true) : null; if (!text && !hp) return; cur = el; box.replaceChildren(...[text && h('p', {}, text), hp && h('p', { class: 'mut' }, 'CPS help: ' + hp)].filter(Boolean)); box.hidden = false; const r = el.getBoundingClientRect(), w = box.offsetWidth, hh = box.offsetHeight; box.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left)) + 'px'; box.style.top = (r.bottom + hh + 12 < innerHeight ? r.bottom + 6 : Math.max(8, r.top - hh - 6)) + 'px'; el.setAttribute('aria-describedby', 'tip'); }
function hide() { clearTimeout(t); if (cur) cur.removeAttribute('aria-describedby'); cur = null; box.hidden = true; }
export function startTips() { document.body.append(box); const at = e => e.target.closest?.('[data-tip]');
  document.addEventListener('pointerover', e => { if (e.pointerType === 'touch') return; const el = at(e); if (el === cur) return; hide(); if (el && !document.body.classList.contains('dragging')) t = setTimeout(() => el.isConnected && show(el), 280); }); document.addEventListener('pointerout', e => { if (e.pointerType !== 'touch' && !e.relatedTarget) hide(); });
  document.addEventListener('click', e => { const el = at(e); if (e.detail && el && matchMedia('(hover: none)').matches && el !== cur) { hide(); show(el); } else hide(); }, true); document.addEventListener('focusin', e => { const el = e.target.matches?.(':focus-visible') ? e.target.closest('[data-f]')?.querySelector('[data-tip]') ?? at(e) : null; hide(); if (el) show(el); }); document.addEventListener('keydown', e => { if (e.key === 'Escape') hide(); }); addEventListener('scroll', hide, true); addEventListener('hashchange', hide); }
