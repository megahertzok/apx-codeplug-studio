// Shared by every page: the open codeplug, plus small helpers that need it.
import { h, dialog, toast } from './ui.js';
import { needs, wish } from './features.js';
export const S = { cp: null, facts: {}, help: null, issues: [], page: null, nifog: null, reviewed: new Set() };
export const go = p => { if (location.hash === '#' + p) dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = p; };
export const link = (...a) => '#' + a.map(encodeURIComponent).join('/');
export const nz = f => f.split('\\').pop().replace(/\([^)]*\)|\[[^\]]*\]/g, '').replace(/[^A-Za-z0-9]/g, '').toLowerCase();
const fc = new Map(); // a section's own facts win over the general ones
export const fact = (f, rec) => { const k = `${rec ?? ''}/${nz(f)}`; let v = fc.get(k); if (v === undefined) { const a = S.facts[nz(f)], b = rec && S.facts[k]; v = a || b ? { ...a, ...b } : null; fc.set(k, v); } return v; };
export const label = f => { const p = f.split('\\'); return p.length > 1 ? `${p.at(-1).trim()} (${p.slice(0, -1).join(', ')})` : f.trim(); };
export const optName = o => o.part ? `${o.name} (${o.part})` : o.name;
// After an edit that leans on an option this radio lacks: say so, offer the upgrade list, or back out.
const asked = new Set();
export function askOption(o) { if (!o || asked.has(o.name)) return; asked.add(o.name);
  dialog(`This radio does not have ${o.name}`, [h('p', {}, o.never ? `The option table does not list ${o.name} for this radio model, so it probably cannot be added.` : `Your change is in the codeplug, but it needs a FLASHcode upgrade before you import or write it. Missing option: ${optName(o)}.`), o.never ? '' : h('p', { class: 'mut' }, 'Upgrades come from Motorola or your dealer. The upgrade list on the Radio page collects what to ask for.')],
    [['Undo the change', () => { S.cp.undo(); asked.delete(o.name); }], o.never ? ['Keep it anyway', null, 'pri'] : ['Keep it, add to upgrade list', () => { wish.add(o); toast(`${optName(o)} added to the upgrade list.`); dispatchEvent(new Event('wish')); }, 'pri']]); }
export const checkOption = (rec, field, value) => { const o = needs(rec, field, value); if (o) setTimeout(() => askOption(o)); };
export const resetAsked = () => asked.clear();
