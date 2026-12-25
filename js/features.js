// Which settings lean on a FLASHcode option. Fields the radio is not licensed for stay visible and greyed; using one
// puts the missing option on an upgrade list. The list is a shopping list: this app never makes a FLASHcode.
import { R, own, key, tables, isSpecial } from './model.js';
import { profile, optionsFor } from './radios.js';
const is = (...v) => x => v.includes(x), on = v => !isSpecial(v) && !/^(False|Disabled|None|Off|0|Clear|Never)$/.test(v);
// [id, option name in the table, record or null for any, field pattern or null for the whole record, value test]
const NEED = [
  ['voting', /^Conventional Voting Scan/, R.SL, /^Scan Type$/, is('Voting Scan')],
  ['trunk25', /^ASTRO 25 9600/, R.TS, /^System Type$/, is('ASTRO 25')], ['smartnet', /^SMARTNET Systems/, R.TS, /^System Type$/, is('Type II')],
  ['astro', /^ASTRO Digital Operation/, R.CP, /^[RT]x Voice \/ Signal Type$/, v => /ASTRO|Mixed/.test(v) && v !== 'Non-ASTRO'], ['astro', /^ASTRO Digital Operation/, R.CS, /^System Type$/, is('ASTRO')],
  ['geofence', /^Mission Critical Geofence/, R.GF, /^Entry Action$/, on], ['gps', /^GPS Activation/, R.RW, /^Location Enable$/, on], ['gps', /^GPS Activation/, null, /^(Location on PTT|Send Location to Peer|P25 Location Reporting$)/, on],
  ['wifi', /^Wi-Fi/, null, /^Wi-Fi Enable$/, on], ['tdma', /^TDMA/, null, /^Phase 2 Voice Capable/, on], ['tone', /^Tone Signaling/, null, /^Tone Signaling List$/, on],
  ['pa', /^Personnel Accountability/, null, /^Personnel Accountability(\\.*Registration| List Selection)$/, on], ['smartconnect', /^SmartConnect$/, null, /^SmartConnect Operation/, v => on(v) && v !== 'LMR Only'],
  ['bt', /^Bluetooth/, R.RW, /^Bluetooth Enable$/, on], ['fall', /^Fall Alert/, null, /^Fall Alert (Enable|Trigger)/, on], ['fpp', /Front Panel Programming/, null, /^FPP Enable$/, on],
  ['otar', /^OTAR with Multikey/, null, /^(OTAR Operation|OTAR\\OTAR Tx)$/, on], ['adp', /^Advanced Digital Privacy/, null, /Advanced Digital Privacy \(ADP\)$/, on], ['rekey', /Tactical Rekey/, null, /^Tactical Rekey Enable/, on],
  ['ssa', /^Site Selectable Alert/, null, /Site Selectable Alert List Selection$/, on], ['inhibit', /^Encrypted Tactical Inhibit|^Tactical Services/, null, /^Tactical Inhibit\\Enable/, on],
];
export function missing(re) { // null when the radio has it or we cannot tell, otherwise the option it lacks
  if (!profile.model || !profile.flash) return null; const o = optionsFor(profile.model, profile.flash).filter(x => re.test(x.name)); if (o.some(x => x.on)) return null;
  return o.find(x => /^FCC/.test(x.name)) ?? o[0] ?? { name: re.source.replace(/[\^$\\]/g, '').split('|')[0], part: null, never: true };
}
export function needs(rec, field, value) { for (const [id, re, r, f, t] of NEED) if ((!r || r === rec) && f.test(field) && (value === undefined || t(value))) { const m = missing(re); if (m) return { id, ...m, always: r !== R.SL && r !== R.CP && r !== R.CS && r !== R.TS }; } return null; }
export function inUse(cp, changed) { // options this codeplug uses that the radio lacks -> [{name, part, n, first, fresh}]
  if (!profile.model || !profile.flash) return []; const out = new Map(), live = NEED.map(n => [n, missing(n[1])]).filter(x => x[1]); if (!live.length) return [];
  for (const rs of cp.top.kids) { const L = live.filter(([n]) => !n[2] || n[2] === rs.attrs.Name); if (!L.length) continue; for (const n of rs.kids) for (const c of [n, ...tables(n).flatMap(t => t.kids)]) for (const [f, e] of own(c)) for (const [[id, , , re, t], m] of L) if (re.test(f) && t(e.text ?? '')) { const o = out.get(m.name) ?? out.set(m.name, { ...m, id, n: 0, fresh: 0, first: { rec: rs.attrs.Name, node: n, field: f } }).get(m.name); o.n++; if (changed.has(n)) o.fresh++; } }
  return [...out.values()]; }
export const wish = { parts: new Set(), load() { try { this.parts = new Set(JSON.parse(localStorage.getItem('apx.wish') ?? '[]')); } catch { /* private window */ } }, save() { try { localStorage.setItem('apx.wish', JSON.stringify([...this.parts])); } catch { /* private window */ } },
  add(o) { if (!o?.part) return false; this.parts.add(o.part); this.save(); return true; },
  prereqs(o) { const all = optionsFor(profile.model, profile.flash); return (o.requires ?? []).map(q => all.find(a => a.part === q)).filter(x => x && !x.on && !this.parts.has(x.part)); },
  remove(p) { this.parts.delete(p); this.save(); }, list() { return profile.model ? optionsFor(profile.model, profile.flash).filter(o => this.parts.has(o.part) && !o.on) : []; } };
