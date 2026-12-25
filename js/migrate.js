// Move a codeplug from one radio model to another. Given an export from the new radio, every value is poured into
// that radio's own fields, so a field it does not have can never be sent. Without one, known model rules are applied.
import { R, val, own, key, tables, table, Codeplug } from './model.js';
import { clone } from './xml.js';
import { FIXES } from './preflight.js';
import { rank } from './tree.js';
import { idKind, storeId } from './ids.js';
const W = 'Radio Wide', EW = 'Radio Ergonomics Wide', VW = 'Voice Announcement Wide';
export const CORE = [R.CS, R.ATL, 'Conventional Alias Lists', R.TS, R.CP, R.TP, R.Z, R.SL];
// [id, name, sections, on by default, note]
export const BUNDLES = [
  ['core', 'Zones, channels, personalities, systems and scan lists', CORE, true, 'The heart of the codeplug. They point at each other, so they move together.'],
  ['wide', 'Radio wide and ergonomics', [W, EW, 'Personnel Accountability'], true, 'Alert tones, location, Bluetooth, presets and press times. Values outside the new radio\'s limits are corrected.'],
  ['geo', 'Geofences and their actions', [R.AC, R.GF], true, 'The new radio needs the Mission Critical Geofence option.'],
  ['controls', 'Buttons, switches and keypad', ['Buttons', 'Switches', 'Keypad', 'Accessory Buttons', 'Smart Key Fob Buttons'], false, 'Off because the controls are different hardware. If you turn it on, only controls both radios have are copied.', true],
  ['menu', 'Menu items', ['Menu Items'], true, 'Only items the new radio\'s export already lists. CPS throws out the whole list if one item is not supported.', true],
  ['display', 'Display', ['Display'], false, 'Off because the screens are different hardware.', true],
  ['profiles', 'Radio profiles and noise reduction', [R.RP, R.NR, 'Radio Noise Reduction Profile', 'Accessory Noise Reduction Profile'], true, 'Volume and microphone levels were set for the old radio. Listen to each profile before you rely on it.'],
  ['tones', 'Tone signaling and alerts', [R.TSL, 'Site Selectable Alert List'], true, ''],
  ['voice', 'Voice announcements', [R.VA, VW], true, 'The audio itself is inside the XML.'],
  ['secure', 'Secure settings and key slots', ['Secure Wide', 'ASTRO OTAR Profile'], true, 'Slot names and numbers only. The keys never leave the old radio and have to be loaded again.'],
  ['emergency', 'Emergency', ['Emergency Wide', R.CEP, R.TEP], true, 'Test with your dispatch center before carrying the radio.'],
  ['data', 'Data, Wi-Fi and certificates', ['Data Wide', R.DP, 'CA Certificates'], false, 'Off because these run the new radio\'s own connections, such as LTE. Leaving it off also turns off data profiles on the copied systems.'],
  ['wides', 'Conventional, trunking and scan wide', ['Conventional Wide', 'MPL Configuration', 'Repeater ID List', 'Trunking Wide', 'Scan Wide'], true, ''],
  ['calls', 'Phone, contacts and call lists', ['Phone Wide', R.UCL, 'Call List Wide', 'ASTRO 25 Trunking Hot List', 'Type II Trunking Hot List', 'ASTRO Conventional Hot List', 'MDC Conventional Hot List', 'Phone Hot List'], true, ''],
].map(([id, name, recs, on, note, needsFile]) => ({ id, name, recs: [...new Set(recs.filter(Boolean))], on, note, needsFile: !!needsFile }));
const FIXED = new Set(['Buttons', 'Switches', 'Keypad', 'Accessory Buttons', 'Smart Key Fob Buttons', 'Display']); // rows are physical things
const masked = v => /^\*+$/.test((v ?? '').trim());

const next = f => /^APX NEXT/.test(f), xn = f => f === 'APX NEXT XN', cloudy = f => next(f) || /^APX N70/.test(f);
const num = (lo, hi, inf) => v => { const t = v.trim(); if (/^infinite$/i.test(t)) return inf ?? null; if (!/^\d+$/.test(t)) return null; return +t < lo ? lo : +t > hi ? hi : null; };
// Model limits, from the CPS version 40 help. fix returns the new value, or null when the old one is fine.
export const RULES = [
  { to: xn, rec: EW, f: /^Short Keypress Duration for Emergency/, fix: num(1000, 3000), why: 'APX NEXT XN takes 1000 to 3000 ms' },
  { to: xn, rec: EW, f: /^Long Keypress Duration for Emergency/, fix: num(2000, 63750), why: 'APX NEXT XN needs at least 2000 ms' },
  { to: xn, rec: W, f: /Standby Chirp/, fix: num(30, 600), why: 'NFPA radios take 30 to 600 seconds' },
  { to: xn, rec: R.CP, f: /^Time Out Timer/, fix: num(30, 180, 180), why: 'APX NEXT XN takes 30 to 180 seconds and never Infinite' },
  { to: f => f === 'APX 4000XH', rec: R.CP, f: /^Time Out Timer/, fix: num(15, 60, 60), why: 'APX 4000XH takes 15 to 60 seconds and never Infinite' },
  { to: f => f === 'APX 4000XH', rec: R.TP, f: /^Time Out Timer/, fix: num(15, 60, 60), why: 'APX 4000XH cannot use Infinite' },
  { to: f => !cloudy(f), rec: 'Data Wide', f: /^Security Type$/, fix: v => /WPA3/.test(v) ? 'WPA/WPA2' : null, why: 'WPA3 is only on APX NEXT and N70' },
  { to: f => !/^APX 8000/.test(f), rec: 'Data Wide', f: /^Wireless Programming TCP Port$/, drop: 'Only on the APX 8000' },
  { to: cloudy, rec: 'Display', f: /^Lock Menu Item$/, drop: 'Not on APX NEXT or N70' },
  { to: next, rec: W, f: /^Bluetooth (Radio Visibility Duration|PAN Network Base Address)/, drop: 'Not used on radios with LTE' },
  { to: next, rec: R.RP, f: /^Bluetooth Mic Gain Level/, drop: 'Not used on radios with LTE' },
  { to: xn, rec: VW, f: /Dynamic Regrouped/, drop: 'Hidden on APX NEXT XN' },
  { to: f => !cloudy(f), rec: null, f: /^ViQi|Virtual Partner|^Session Lock|^Custom (Splash|Radio Inhibit)|^Channel Fallback/, drop: 'Only on APX NEXT and N70' },
  { to: f => !xn(f), rec: null, f: /^Hazard Zone Mode|^RF Device Cumulative/, drop: 'Only on APX NEXT XN' },
  { to: f => !cloudy(f) && !/^APX N/.test(f), rec: null, f: /Voice Control Name/, drop: 'Only on APX NEXT and N series radios' },
];
export const idsOf = cp => [...cp.nodes(R.CS).flatMap(n => ['Individual ID', 'MDC Primary ID (hex)'].map(f => [R.CS, n, f])), ...cp.nodes(R.TS).map(n => [R.TS, n, 'Unit ID'])].filter(([, n, f]) => own(n).has(f) && !/^0*[01]?$/.test(val(n, f).trim())).map(([rec, n, f]) => ({ rec, key: key(n), f, old: val(n, f).trim(), now: '' }));

// opts: { family, pick: Set of bundle ids, ids: [{rec,key,f,old,now}], filename }
export function migrate(src, target, opts) {
  const rep = { fixed: [], dropped: new Map(), masked: 0, menu: [], shaped: 0, plain: new Set(), absent: [], left: [], ids: 0, sameIds: [], zones: [], file: !!target }, B = BUNDLES.filter(b => opts.pick.has(b.id) && (target || !b.needsFile)), want = new Set(B.flatMap(b => b.recs));
  const lose = (rec, f, why) => { const k = rec + '|' + f, d = rep.dropped.get(k) ?? { rec, f, why, n: 0 }; d.n++; rep.dropped.set(k, d); };
  const pour = (from, into, rec) => { // values of from, in the shape of into
    const n = clone(into); n.attrs = { ...into.attrs, ReferenceKey: from.attrs.ReferenceKey }; if (from.attrs.Name && from.attrs.Name !== rec) n.attrs.Name = from.attrs.Name; const F = own(n);
    for (const [f, e] of own(from)) { const t = F.get(f); if (!t) { lose(rec, f, 'The new radio has no such field'); continue; } if (masked(e.text)) { rep.masked++; t.gone = 1; continue; } t.text = e.text; t.kids = e.kids.map(clone); }
    for (const t of tables(from)) { const mine = tables(n).find(x => x.attrs.Name === t.attrs.Name); if (!mine) { if (t.kids.length) lose(rec, `${t.attrs.Name} (table)`, 'The new radio has no such table'); continue; } const by = new Map(mine.kids.map(r => [key(r), r])), like = mine.kids[0]; if (!like && t.kids.length) rep.plain.add(`${rec}, ${t.attrs.Name}`);
      if (FIXED.has(rec)) { mine.kids = mine.kids.map(r => { const s = t.kids.find(x => key(x) === key(r)); return s ? pour(s, r, rec) : r; }); const lost = t.kids.filter(r => !by.has(key(r))); lost.forEach(r => lose(rec, key(r), 'The new radio has no such control')); }
      else if (t.kids.length) mine.kids = t.kids.map(r => like ? pour(r, by.get(key(r)) ?? like, rec) : bare(r)); }
    const sweep = x => { x.kids = x.kids.filter(k => !k.gone && !(k.tag === 'Field' && masked(k.text))); x.kids.forEach(k => k.kids.length && k.tag !== 'Field' && sweep(k)); }; sweep(n); return n; };
  const bare = n => { const c = clone(n), strip = x => { x.kids = x.kids.filter(k => { if (k.tag === 'Field' && masked(k.text)) { rep.masked++; return false; } strip(k); return true; }); }; strip(c); return c; };
  const cp = new Codeplug(target ? target.toXML() : src.toXML(), opts.filename);
  if (target) { cp.original = target.toXML(); cp.starter = 'moved'; } else { cp.original = src.partialXML([]); cp.starter = 'built'; }
  cp.edit(`Move settings to the ${opts.family}`, () => {
    if (!target) cp.setKids(cp.top, cp.top.kids.filter(rs => want.has(rs.attrs.Name)).map(rs => ({ ...rs, attrs: { ...rs.attrs }, kids: rs.kids.map(bare) })));
    else for (const rs of [...src.top.kids].sort((a, b) => rank(a.attrs.Name) - rank(b.attrs.Name))) {
      const rec = rs.attrs.Name; if (!want.has(rec) || !rs.kids.length) continue; let mine = cp.rec(rec);
      if (!mine) { if (FIXED.has(rec) || rec === 'Menu Items' || / Wide$/.test(rec)) { rep.absent.push(rec); continue; } mine = { tag: rs.tag, attrs: { ...rs.attrs }, kids: [], text: null }; cp.setKids(cp.top, [...cp.top.kids, mine]); }
      const like = mine.kids[0], one = / Wide$/.test(rec) || FIXED.has(rec) || rec === 'Menu Items';
      if (rec === 'Menu Items') { const n = clone(like); for (const [f, e] of own(rs.kids[0])) { const t = own(n).get(f); if (!t || !e.kids.length) continue; const ok = new Set([...own(like).values()].filter(x => !/Trunking|Conventional/.test(x.attrs.Name) || x.attrs.Name.split(' ')[0] === f.split(' ')[0]).flatMap(x => x.kids.map(k => k.text))); const keep = e.kids.filter(k => ok.has(k.text)); rep.menu.push(...e.kids.filter(k => !ok.has(k.text)).map(k => k.text)); if (keep.length) t.kids = keep.map(clone); } cp.setKids(mine, [n]); rep.shaped++; continue; }
      if (one && like) { const n = pour(rs.kids[0], like, rec); n.attrs.ReferenceKey = key(like); cp.setKids(mine, [n, ...mine.kids.slice(1)]); rep.shaped++; continue; }
      if (!like) rep.plain.add(rec); const made = rs.kids.map(n => { if (!like) return bare(n); rep.shaped++; return pour(n, mine.kids.find(x => key(x) === key(n)) ?? like, rec); }), names = new Set(made.map(key)), extra = mine.kids.filter(x => !names.has(key(x)));
      if (rec === R.Z) { rep.zones = extra.map(key); cp.setKids(mine, made); } else { if (extra.length) rep.left.push([rec, extra.map(key)]); cp.setKids(mine, [...made, ...extra]); }
    }
    for (const rs of cp.top.kids) for (const r of RULES) { if (!r.to(opts.family) || (r.rec && r.rec !== rs.attrs.Name) || !want.has(rs.attrs.Name)) continue; for (const n of rs.kids) for (const c of [n, ...tables(n).flatMap(t => t.kids)]) for (const [f, e] of [...own(c)]) if (r.f.test(f)) {
      if (r.fix) { const v = r.fix(e.text ?? ''); if (v !== null && String(v) !== (e.text ?? '').trim()) { rep.fixed.push({ rec: rs.attrs.Name, key: key(n), f, from: (e.text ?? '').trim(), to: String(v), why: r.why }); cp.setText(e, v); } }
      else if (!target) { const home = [c, ...c.kids.filter(k => k.tag === 'Section')].find(k => k.kids.includes(e)); if (home) { cp.setKids(home, home.kids.filter(k => k !== e)); lose(rs.attrs.Name, f, r.drop); } } } }
    for (const z of cp.nodes(R.Z)) if (val(z, 'Clone Enable') === 'True') cp.set(z, 'Clone Enable', 'False');
    for (const x of opts.ids ?? []) { const n = cp.node(x.rec, x.key); if (!n) continue; if (!x.now?.trim()) { if (opts.both) rep.sameIds.push(x); continue; } const v = storeId(idKind(x.rec, x.f), x.now, x.old, `${x.f} in ${x.key}`); if (v === null) throw new Error(`"${x.now}" is not a number. Fix ${x.f} for ${x.key}.`); cp.set(n, x.f, v); rep.ids++; }
    for (const [id, label, fn] of FIXES) if (id === 'refs' || id === 'scan') { const n = fn(cp); if (n) rep[id] = { n, label }; }
  });
  const done = new Codeplug(cp.toXML(), opts.filename); done.original = cp.original; done.starter = cp.starter; done.log.push(`Moved from ${src.filename} to the ${opts.family}`);
  return { cp: done, rep: { ...rep, plain: [...rep.plain], dropped: [...rep.dropped.values()].sort((a, b) => rank(a.rec) - rank(b.rec)) } };
}
