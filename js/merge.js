// Compare two codeplugs, and copy records from one into another along with everything they depend on.
import { R, REFS, val, own, key, rowsOf, tables, table, isSpecial, zoneName } from './model.js';
import { clone, writeXML } from './xml.js';
const ser = e => writeXML({ decl: '', eol: '', root: e });
export function closure(src, rec, keys) { // records needed by these ones -> Map(rec -> Set(key))
  const need = new Map(), q = keys.map(k => [rec, k]); const want = (r, k) => { if (isSpecial(k)) return; const s = need.get(r) ?? need.set(r, new Set()).get(r); if (!s.has(k) && src.node(r, k)) { s.add(k); q.push([r, k]); } };
  for (const [r, k] of [...q]) want(r, k); q.splice(0, keys.length);
  while (q.length) { const [r, k] = q.shift(), n = src.node(r, k); for (const [from, f, to] of REFS) if (from === r) for (const c of [n, ...tables(n).flatMap(t => t.kids)]) want(to, val(c, f)); if (r === R.Z) for (const c of rowsOf(n)) want(val(c, 'Channel Type') === 'Cnv' ? R.CP : R.TP, val(c, 'Personality')); }
  return need; }
const ORDER = [R.VA, R.NR, R.RP, R.DP, R.CEP, R.TEP, R.TSL, R.ATL, R.CS, R.TS, R.SL, R.CP, R.TP, R.Z, R.AC, R.GF];
// same: what to do when a record of that name is already here: 'keep' yours, or 'replace' with theirs
export function copyIn(cp, src, need, same = 'keep') {
  const rep = { added: 0, kept: 0, replaced: 0, dropped: 0 }, zmap = new Map();
  cp.edit('Copy records from another codeplug', () => {
    for (const rec of [...ORDER, ...[...need.keys()].filter(r => !ORDER.includes(r))]) for (const k of need.get(rec) ?? []) {
      const n = src.node(rec, k), mine = rec === R.Z ? cp.nodes(R.Z).find(z => val(z, 'Zone Name') === val(n, 'Zone Name')) : cp.node(rec, k);
      if (mine && same === 'keep') { rep.kept++; if (rec === R.Z) zmap.set(k, [key(mine), n]); continue; }
      const c = clone(n); if (rec === R.SL) c.fresh = 1; if (mine) { const rs = cp.rec(rec); if (rec === R.Z) c.attrs.ReferenceKey = key(mine); cp.setKids(rs, rs.kids.map(x => x === mine ? c : x)); rep.replaced++; } else { const rs = cp.ensureRec(rec, src.rec(rec)); if (rec === R.Z) c.attrs.ReferenceKey = `${rs.kids.length + 1}-${val(n, 'Zone Name')}`; cp.setKids(rs, [...rs.kids, c]); rep.added++; }
      if (rec === R.Z) zmap.set(k, [key(c), n]); }
    // zone numbers differ between files, so point scan members and actions at the zones as numbered here
    const names = z => new Set(rowsOf(cp.node(R.Z, z) ?? { kids: [] }).map(key)); const here = (z, c) => { const m = zmap.get(z)?.[0] ?? cp.nodes(R.Z).map(key).find(q => zoneName(q) === zoneName(z)); if (!m) return null; const s = names(m); if (s.has(c)) return [m, c]; const by = [...s].find(x => zoneName(x) === zoneName(c)); return by ? [m, by] : null; };
    for (const sl of cp.nodes(R.SL)) if (sl.fresh) { delete sl.fresh; const t = table(sl, 'Scan Member List'); if (!t) continue; const keep = [], plan = []; for (const r of t.kids) { if (isSpecial(val(r, 'Zone'))) { keep.push(r); plan.push(null); continue; } const p = here(val(r, 'Zone'), val(r, 'Channel')); if (p) { keep.push(r); plan.push(p); } else rep.dropped++; } if (!keep.length && t.kids[0]) { keep.push(t.kids[0]); cp.setAll(t.kids[0], { Zone: '<Unassigned>', Channel: '<Unassigned>' }); cp.setAttr(t.kids[0], 'ReferenceKey', '1-(<Unassigned>)(<Unassigned>)'); plan.push(null); } cp.setScanMembers(sl, keep, plan); }
    for (const k of need.get(R.AC) ?? []) { const a = cp.node(R.AC, k); if (a) for (const r of rowsOf(a)) if (!isSpecial(val(r, 'Zone'))) { const p = here(val(r, 'Zone'), val(r, 'Channel')); if (p) { cp.set(r, 'Zone', p[0]); cp.set(r, 'Channel', p[1]); } } }
  }); return rep; }

// Records that moved or were renamed since the baseline. CPS matches on the name (and number, for zones), so
// these arrive as new records and the old ones stay behind unless they are deleted first.
export function leftovers(cp, ch) { const added = ch.filter(c => c.kind === 'added'), out = []; for (const c of ch) if (c.kind === 'removed') { const m = c.rec === R.Z && added.find(a => a.rec === R.Z && zoneName(a.key) === zoneName(c.key)); out.push({ rec: c.rec, old: c.key, now: m ? m.key : null }); } return out; }

// After importing in CPS and exporting again: did CPS keep what we sent?
export function verify(cp, back) { const out = [], push = (kind, rec, k, msg, d) => out.push({ kind, rec, key: k, msg, ...d }); let same = 0;
  for (const rs of cp.top.kids) { const rec = rs.attrs.Name, theirs = new Map(back.nodes(rec).map(n => [key(n), n])); if (!back.rec(rec)) continue; const mine = new Set(rs.kids.map(key));
    for (const n of rs.kids) { const b = theirs.get(key(n)); if (!b) { const nm = rec === R.Z && [...theirs.keys()].find(k => zoneName(k) === zoneName(key(n))); push('missing', rec, key(n), nm ? `Came back as ${nm}` : 'Not in the CPS export'); continue; } if (ser(n) === ser(b)) { same++; continue; }
      const df = []; for (const [f, e] of own(n)) { const v = own(b).get(f); if (v && (v.text ?? '') !== (e.text ?? '')) df.push([f, e.text ?? '', v.text ?? '']); } for (const t of tables(n)) { const u = table(b, t.attrs.Name); if (!u) continue; if (u.kids.length !== t.kids.length) df.push([t.attrs.Name + ' rows', String(t.kids.length), String(u.kids.length)]); const idOf = r => /^(Channel Assignment List|Scan Member List)$/.test(t.attrs.Name) ? zoneName(key(r)) : key(r); const seen = new Map(); for (const r of u.kids) { const id = idOf(r); seen.set(id, (seen.get(id) ?? 0) + 1); } const ours = new Map(); for (const r of t.kids) { const id = idOf(r); ours.set(id, (ours.get(id) ?? 0) + 1); } for (const [id, c] of seen) if (c > (ours.get(id) ?? 0) && ours.has(id) && id !== t.attrs.Name) push('duplicate', rec, key(n), `${id} is in ${t.attrs.Name} ${c} times`); const by = new Map(u.kids.map(r => [key(r), r])); if (by.size === u.kids.length) for (const r of t.kids) { const q = by.get(key(r)); if (q) for (const [f, e] of own(r)) { const v = own(q).get(f); if (v && (v.text ?? '') !== (e.text ?? '')) df.push([`${key(r)}: ${f}`, e.text ?? '', v.text ?? '']); } } } if (df.length) push('differs', rec, key(n), `${df.length} ${df.length === 1 ? 'value' : 'values'} changed by CPS`, { df }); else same++; }
    const names = new Map(); for (const k of theirs.keys()) { const id = rec === R.Z ? zoneName(k) : k.replace(/[ _-]*\(?\d+\)?$/, ''); (names.get(id) ?? names.set(id, []).get(id)).push(k); } for (const k of theirs.keys()) if (!mine.has(k)) { const id = rec === R.Z ? zoneName(k) : k.replace(/[ _-]*\(?\d+\)?$/, ''); const tw = names.get(id).filter(x => mine.has(x)); push(tw.length ? 'duplicate' : 'extra', rec, k, tw.length ? `Looks like a second copy of ${tw[0]}` : 'In CPS but not in this file'); } }
  return { list: out, same }; }

// The smallest file that updates a radio without leaving second copies behind.
// Zone numbers are part of a zone's identity, so once one shifts, every zone from there on is sent again, along
// with anything that points at them.
export function plan(cp, ch, base) {
  const was = [...(base.get(R.Z)?.keys() ?? [])], now = cp.names(R.Z); let from = -1; for (let i = 0; i < Math.max(was.length, now.length); i++) if (was[i] !== now[i]) { from = i; break; } if (from >= was.length) from = -1; // only added at the end
  const send = new Set(ch.map(c => c.node).filter(Boolean)); let moved = null;
  if (from >= 0) { const zs = new Set(now.slice(from)); cp.nodes(R.Z).slice(from).forEach(z => send.add(z)); cp.eachZoneRef((c, zf, cf, n, rec) => { if (zs.has(val(c, zf))) send.add(n); }); moved = { from: from + 1, old: was.slice(from) }; }
  const gone = ch.filter(c => c.kind === 'removed' && c.rec !== R.Z).map(c => [c.rec, c.key]);
  // rows inside a zone that changed number or went away; CPS does not say whether import clears the old ones
  const reflow = ch.filter(c => c.kind === 'changed' && c.rec === R.Z && (() => { const now = new Set(rowsOf(c.node).map(key)), old = [...base.get(R.Z).get(c.key).matchAll(/<EmbeddedNode[^>]*ReferenceKey="([^"]*)"/g)].map(m => m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')); return old.some(k => !now.has(k)); })()).map(c => c.key);
  return { send, moved, gone, reflow, recs: [...new Set(cp.top.kids.filter(r => r.kids.some(n => send.has(n))).map(r => r.attrs.Name))]}; }
