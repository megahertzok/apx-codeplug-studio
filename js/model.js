import { parseXML, writeXML, clone } from './xml.js';

// Record type names, as CPS writes them.
export const R = {
  CP: 'Conventional Personality', CS: 'Conventional System', TP: 'Trunking Personality', TS: 'Trunking System',
  Z: 'Zone Channel Assignment', SL: 'Scan List', AC: 'Action Consolidation', GF: 'Mission Critical Geofence',
  TSL: 'Tone Signaling List', ATL: 'ASTRO Talkgroup List', VA: 'Voice Announcement List', VAW: 'Voice Announcement Wide',
  RP: 'Radio Profiles', DP: 'Data Profiles', CEP: 'Conventional Emergency Profiles', TEP: 'Trunking Emergency Profiles',
  NR: 'Radio Noise Reduction Profile', RE: 'Radio Ergonomics Wide', RW: 'Radio Wide', RI: 'Radio Information', UCL: 'Unified Call List',
};
// Which field points at which record type. '*' means every non-boolean field in that record.
export const REFS = [
  [R.CP, 'Non-ASTRO\\System Number', R.CS], [R.CP, 'ASTRO\\ASTRO System', R.CS], [R.CP, 'Tone Signaling List', R.TSL],
  [R.CP, 'Singletone List Selection', R.TSL], [R.CP, 'Talkgroup List', R.ATL], [R.CP, 'Scan\\Scan List Selection', R.SL],
  [R.CS, 'Data Profile Selection', R.DP], [R.CS, 'Emergency Profile Selection', R.CEP],
  [R.TP, 'System Info\\System', R.TS], [R.TP, 'Scan\\Scan List Selection', R.SL], [R.TP, 'Tone Signaling List', R.TSL],
  [R.TP, 'Trunking Emergency Profile Selection', R.TEP], [R.TS, 'Data Profile Selection', R.DP],
  [R.SL, 'Trunking System\\Record', R.TS], [R.GF, 'Entry Action', R.AC], [R.GF, 'Exit Action', R.AC],
  [R.AC, 'Alert Audio File', R.VA], [R.Z, 'Zone Announcement', R.VA], [R.Z, 'Channel Announcement', R.VA],
  [R.Z, 'Radio Profile Selection', R.RP], [R.RE, 'Covert Profile', R.RP], [R.RE, 'Default Profile', R.RP],
  [R.RE, 'Loud Audio Profile', R.RP], [R.RE, 'Surveillance Profile', R.RP], [R.RP, 'Noise Reduction Profile Selection (Radio)', R.NR],
];
const NAME_FIELDS = {
  [R.CP]: 'Conventional Personality Name', [R.CS]: 'Conventional System Name', [R.TP]: 'Trunking Personality Name',
  [R.TS]: 'Trunking System Name', [R.SL]: 'Scan List Alias', [R.Z]: 'Zone Name', [R.AC]: 'Consolidated Action Name',
  [R.GF]: 'Geofence Alias Name', [R.TSL]: 'Tone List Alias', [R.ATL]: 'ASTRO Talkgroup List Name', [R.VA]: 'Voice Filename',
  [R.RP]: 'Radio Profile Name', [R.DP]: 'Data Profile Name', [R.CEP]: 'Emergency Profile Name', [R.UCL]: 'Contact Name',
};
export const ROW_NAME = {
  'Frequency Options': 'Name', 'Talkgroup': 'Talkgroup Name', 'Channel Assignment List': 'Channel Name',
  'Talkgroup Table': 'Talkgroup Alias Text', 'Tone Signaling Table': 'Tone Alias',
};
export const PL = {}; // tone -> Motorola code; a tone with no letter code uses the frequency itself
'67.0 XZ 69.3 WZ 71.9 XA 74.4 WA 77.0 XB 79.7 WB 82.5 YZ 85.4 YA 88.5 YB 91.5 ZZ 94.8 ZA 97.4 ZB 100.0 1Z 103.5 1A 105.4 - 107.2 1B 109.1 - 110.9 2Z 114.8 2A 118.8 2B 123.0 3Z 127.3 3A 129.6 - 131.8 3B 134.2 - 136.5 4Z 138.9 - 141.3 4A 143.8 - 146.2 4B 148.8 - 150.0 - 151.4 5Z 156.7 5A 159.5 - 159.8 - 162.2 5B 165.1 - 165.5 - 167.9 6Z 170.9 - 171.3 - 173.8 6A 176.9 - 177.3 - 179.9 6B 183.1 - 183.5 - 186.2 7Z 189.5 - 189.9 - 192.8 7A 196.6 - 198.2 - 199.5 - 203.5 M1 206.5 8Z 210.7 M2 213.8 - 218.1 M3 221.3 - 225.7 M4 229.1 9Z 233.6 M5 237.1 - 241.8 M6 245.5 - 250.3 M7 254.1 0Z'
  .split(' ').forEach((v, i, a) => { if (i % 2) PL[a[i - 1]] = v === '-' ? a[i - 1] : v; });
export const DPL = new Set('023 025 026 031 032 043 047 051 054 065 071 072 073 074 114 115 116 125 131 132 134 143 152 153 155 156 162 165 172 174 205 223 226 243 244 245 251 261 263 265 271 306 311 315 331 343 346 351 364 365 371 411 412 413 423 431 432 445 464 465 466 503 506 516 525 532 546 565 606 612 624 627 631 632 645 654 662 664 703 712 723 731 732 734 743 754'.split(' '));

export const isSpecial = v => v === '' || v == null || v[0] === '<';
export const letters = s => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
const ownMap = new WeakMap();
export function own(el) { // field name -> Field element, not descending into embedded rows
  let m = ownMap.get(el);
  if (m) return m;
  m = new Map();
  const walk = e => { for (const c of e.kids) { if (c.tag === 'Field') m.set(c.attrs.Name, c); else if (c.tag === 'Section' || c.tag === 'EmbeddedSection') walk(c); } };
  walk(el); ownMap.set(el, m); return m;
}
export const val = (el, name) => own(el).get(name)?.text ?? '';
export const key = el => el.attrs.ReferenceKey;
export function tables(node) { const o = []; const w = e => { for (const c of e.kids) c.tag === 'EmbeddedRecset' ? o.push(c) : c.kids.length && c.tag !== 'Field' && w(c); }; w(node); return o; }
export const table = (node, name) => tables(node).find(t => t.attrs.Name === name);
export const rowsOf = (node, name) => (name ? table(node, name) : tables(node)[0])?.kids ?? [];
export const zoneName = k => k.slice(k.indexOf('-') + 1);

let templates = null, sections = null;
export const setSections = t => { sections = parseXML(t); };
export const setTemplates = t => { templates = parseXML(t); };
const tplNode = rec => { const rs = templates?.root.kids.find(k => k.tag === 'Root')?.kids.find(x => x.attrs.Name === rec); return rs && { rs, node: rs.kids[0] }; };

export class Codeplug {
  constructor(text, filename = 'codeplug.xml') {
    this.doc = parseXML(text); this.original = text; this.filename = filename;
    this.top = this.doc.root.kids.find(k => k.tag === 'Root');
    if (this.doc.root.tag !== 'import_export_doc' || !this.top) throw new Error('This is XML, but not a CPS export. In CPS use the application button, then Export to XML.');
    this.undoStack = []; this.redoStack = []; this.log = []; this.tx = null; this.version = 0; this.listeners = new Set();
  }
  isChanged(rec, node) { return this.changedCheck ? this.changedCheck(rec, node) : true; }
  toXML() { return writeXML(this.doc); }
  partialXML(recs, filter) {
    const root = { ...this.doc.root, kids: this.doc.root.kids.map(k => k !== this.top ? k : { ...this.top, attrs: { ...this.top.attrs, ExportedAllFeatures: 'False' },
      kids: this.top.kids.filter(r => recs.includes(r.attrs.Name)).map(r => filter ? { ...r, kids: r.kids.filter(n => filter(r.attrs.Name, n)) } : r) }) };
    return writeXML({ ...this.doc, root });
  }
  rec(name) { return this.top.kids.find(r => r.attrs.Name === name); }
  nodes(name) { return this.rec(name)?.kids ?? []; }
  node(name, k) { return this.nodes(name).find(n => key(n) === k); }
  names(name) { return this.nodes(name).map(key); }

  // ---- edits. Everything goes through set/attr/kids inside edit(), so undo is complete.
  edit(label, fn) {
    if (this.tx) return fn();
    this.tx = []; let out, err;
    try { out = fn(); } catch (e) { err = e; }
    const tx = this.tx; this.tx = null;
    if (err) { for (const op of tx.reverse()) this.#swap(op); throw err; }
    if (tx.length) { this.undoStack.push({ label, tx }); this.redoStack.length = 0; this.log.push(label); this.#changed(); }
    return out;
  }
  #swap(op) { if (op.k === 'kids') { const o = op.el.kids; op.el.kids = op.v; op.v = o; ownMap.delete(op.el); if (op.owner) ownMap.delete(op.owner); } else if (op.k === 'attr') { const o = op.el.attrs[op.a]; op.el.attrs[op.a] = op.v; op.v = o; } else { const o = op.el.text; op.el.text = op.v; op.v = o; } }
  #changed() { this.version++; for (const l of this.listeners) l(); }
  undo() { const t = this.undoStack.pop(); if (!t) return null; for (const op of [...t.tx].reverse()) this.#swap(op); t.tx.reverse(); this.redoStack.push(t); this.log.push('Undo: ' + t.label); this.#changed(); return t.label; }
  redo() { const t = this.redoStack.pop(); if (!t) return null; for (const op of [...t.tx].reverse()) this.#swap(op); t.tx.reverse(); this.undoStack.push(t); this.log.push('Redo: ' + t.label); this.#changed(); return t.label; }
  setText(f, v) { v = v === '' ? null : String(v); if ((f.text ?? null) === v) return; this.tx.push({ k: 'text', el: f, v: f.text }); f.text = v; }
  setAttr(e, a, v) { if (e.attrs[a] === v) return; this.tx.push({ k: 'attr', el: e, a, v: e.attrs[a] }); e.attrs[a] = v; }
  setKids(e, kids) { this.tx.push({ k: 'kids', el: e, v: e.kids }); e.kids = kids; }
  set(el, name, v) { const f = own(el).get(name); if (!f) return false; this.setText(f, v); return true; }
  setAll(el, o) { for (const k in o) if (o[k] !== undefined) this.set(el, k, o[k]); }

  ensureRec(name, from) {
    let rs = this.rec(name); if (rs) return rs;
    const t = tplNode(name) ?? (from && { rs: from }); if (!t) throw new Error(`This codeplug has no ${name} section and there is no template for one.`);
    rs = { tag: 'Recset', attrs: { ...t.rs.attrs }, kids: [], text: null };
    this.setKids(this.top, [...this.top.kids, rs]); return rs;
  }
  addSection(name) { const rs = sections?.root.kids.find(k => k.tag === 'Root')?.kids.find(x => x.attrs.Name === name) ?? templates?.root.kids.find(k => k.tag === 'Root')?.kids.find(x => x.attrs.Name === name); if (!rs) throw new Error(`There is no starter for ${name}.`); if (this.rec(name)) return; this.setKids(this.top, [...this.top.kids, clone(rs)]); }
  nameField(rec, node) {
    if (NAME_FIELDS[rec]) return NAME_FIELDS[rec];
    for (const [n, f] of own(node)) if (/Name|Alias/.test(n) && f.text === key(node)) return n;
    return null;
  }
  unique(list, name, max = 14) { if (!list.includes(name)) return name; for (let i = 2; ; i++) { const s = ' ' + i, c = name.slice(0, max - s.length) + s; if (!list.includes(c)) return c; } }
  // Clone a record. src may be a node in this codeplug; otherwise the first match, then the built in template.
  addNode(rec, name, src) {
    const rs = this.ensureRec(rec); const from = src ?? rs.kids[0] ?? tplNode(rec)?.node; if (!from) throw new Error('No template for ' + rec);
    const n = clone(from), nf = this.nameField(rec, from);
    if (rec === R.Z) { n.attrs.ReferenceKey = `${rs.kids.length + 1}-${name}`; }
    else { name = this.unique(rs.kids.map(key), name); n.attrs.ReferenceKey = name; }
    this.setKids(rs, [...rs.kids, n]); if (nf) this.set(n, nf, rec === R.Z ? name : key(n)); return n;
  }
  removeNode(rec, node) { const rs = this.rec(rec); this.setKids(rs, rs.kids.filter(n => n !== node)); if (rec === R.Z) this.renumberZones(new Map([[key(node), null]])); }
  addRow(tbl, k, src) { const from = src ?? tbl.kids[0]; const r = clone(from); r.attrs.ReferenceKey = k; this.setKids(tbl, [...tbl.kids, r]); return r; }

  usersOf(rec, k) { // every field that points at a record
    const out = [];
    for (const [from, f, to] of REFS) if (to === rec) for (const n of this.nodes(from)) {
      if (val(n, f) === k) out.push({ rec: from, node: n, el: n, field: f });
      for (const t of tables(n)) for (const r of t.kids) if (val(r, f) === k) out.push({ rec: from, node: n, el: r, field: f });
    }
    if (rec === R.VA) for (const n of this.nodes(R.VAW)) for (const [f, e] of own(n)) if (e.text === k) out.push({ rec: R.VAW, node: n, el: n, field: f });
    if (rec === R.CP || rec === R.TP) for (const z of this.nodes(R.Z)) for (const r of rowsOf(z)) if (val(r, 'Personality') === k && (val(r, 'Channel Type') === 'Cnv') === (rec === R.CP)) out.push({ rec: R.Z, node: z, el: r, field: 'Personality' });
    if (rec === R.Z) this.eachZoneRef((c, zf, cf, node, rn) => { if (val(c, zf) === k) out.push({ rec: rn, node, el: c, field: zf }); });
    return out;
  }
  rename(rec, node, name) {
    const old = key(node);
    if (rec === R.Z) { this.set(node, 'Zone Name', name); return this.renumberZones(); }
    if (this.nodes(rec).some(n => n !== node && key(n) === name)) throw new Error(`There is already a ${rec} called "${name}". CPS treats duplicate names as invalid.`);
    for (const u of this.usersOf(rec, old)) this.set(u.el, u.field, name);
    const nf = this.nameField(rec, node); if (nf) this.set(node, nf, name); this.setAttr(node, 'ReferenceKey', name);
  }
  renameRow(rec, node, tbl, row, name) {
    const t = tbl.attrs.Name, old = key(row), nf = ROW_NAME[t];
    if (t === 'Channel Assignment List') { this.set(row, 'Channel Name', name); return this.renumberChannels(node); }
    if (tbl.kids.some(r => r !== row && key(r) === name)) throw new Error(`"${name}" is already used in this table.`);
    if (nf) this.set(row, nf, name); this.setAttr(row, 'ReferenceKey', name);
    const cf = t === 'Frequency Options' ? 'Conventional Frequency Option' : t === 'Talkgroup' ? 'Trunking Talkgroup' : null;
    if (cf) for (const r of this.channelsUsing(rec, key(node), old)) this.set(r, cf, name);
  }
  channelsUsing(rec, pers, opt) {
    const cnv = rec === R.CP, f = cnv ? 'Conventional Frequency Option' : 'Trunking Talkgroup', o = [];
    for (const z of this.nodes(R.Z)) for (const r of rowsOf(z)) if ((val(r, 'Channel Type') === 'Cnv') === cnv && val(r, 'Personality') === pers && (opt == null || val(r, f) === opt)) o.push(r);
    return o;
  }
  // Calls cb(container, zoneField, channelField, node, rec) for each zone/channel pair outside scan member keys.
  eachZoneRef(cb) {
    for (const rs of this.top.kids) for (const n of rs.kids) for (const c of [n, ...tables(n).flatMap(t => t.kids)]) for (const f of own(c).keys()) {
      if (!/\bZone$/.test(f)) continue; const cf = f.replace(/Zone$/, 'Channel');
      if (own(c).has(cf)) cb(c, f, cf, n, rs.attrs.Name);
    }
  }
  // Rebuild `n-Name` keys and carry every reference along. gone: zone key -> null for a zone being deleted.
  renumberZones(gone = new Map()) {
    const zm = new Map(gone); this.nodes(R.Z).forEach((z, i) => { const nk = `${i + 1}-${val(z, 'Zone Name')}`; if (nk !== key(z)) { zm.set(key(z), nk); } });
    if (!zm.size) return; const upd = this.nodes(R.Z).map((z, i) => [z, `${i + 1}-${val(z, 'Zone Name')}`]);
    this.#remap(zm, new Map()); for (const [z, k] of upd) this.setAttr(z, 'ReferenceKey', k);
  }
  renumberChannels(zone, gone = []) {
    const m = new Map(gone.map(k => [k, null])); const rows = rowsOf(zone);
    rows.forEach((r, i) => { const nk = `${i + 1}-${val(r, 'Channel Name')}`; if (nk !== key(r)) m.set(key(r), nk); });
    if (!m.size) return; this.#remap(new Map(), new Map([[key(zone), m]])); rows.forEach((r, i) => this.setAttr(r, 'ReferenceKey', `${i + 1}-${val(r, 'Channel Name')}`));
  }
  #remap(zm, cm, pm) { // pm: 'zone\0channel' -> [zone, channel], or null when the channel is gone
    const look = (z, c) => {
      if (pm) { const bare = /^\d+$/.test(c); if (bare) { for (const [a, b] of pm) if (a.startsWith(`${z}\0${c}-`)) return b && [b[0], b[1].slice(0, b[1].indexOf('-'))]; return [z, c]; } const v = pm.get(z + '\0' + c); return v === undefined ? [z, c] : v; }
      if (zm.get(z) === null) return null; const m = cm.get(z); let nc = m?.get(c);
      if (m && /^\d+$/.test(c)) { nc = undefined; for (const [a, b] of m) if (a.startsWith(c + '-')) nc = b === null ? null : b.slice(0, b.indexOf('-')); } // presets store a bare channel number
      if (nc === null) return null; return [zm.get(z) ?? z, nc ?? c]; };
    this.eachZoneRef((c, zf, cf, node, rec) => {
      if (rec === R.SL) return; const z = val(c, zf), ch = val(c, cf); if (isSpecial(z)) return;
      const n = look(z, ch); if (!n) return; this.set(c, zf, n[0]); if (!isSpecial(ch)) this.set(c, cf, n[1]);
    });
    for (const sl of this.nodes(R.SL)) {
      const t = table(sl, 'Scan Member List'); if (!t) continue; let touched = false; const keep = [], plan = [];
      for (const r of t.kids) { const z = val(r, 'Zone'); if (isSpecial(z)) { keep.push(r); plan.push(null); continue; } const n = look(z, val(r, 'Channel')); if (!n) { touched = true; continue; } if (n[0] !== z || n[1] !== val(r, 'Channel')) touched = true; keep.push(r); plan.push(n); }
      if (touched) this.setScanMembers(sl, keep, plan);
    }
  }
  // Rearrange channels in one or more zones, then carry every scan list, geofence and button link to the new spot.
  relayout(zones, fn) {
    const before = zones.flatMap(z => rowsOf(z).map(r => [r, key(z), key(r)])), names = new Map(before.map(([r]) => [r, val(r, 'Channel Name')])); fn(names);
    const at = new Map(), pm = new Map(); for (const z of zones) rowsOf(z).forEach((r, i) => at.set(r, [key(z), `${i + 1}-${val(r, 'Channel Name')}`]));
    for (const [r, z, c] of before) { const n = at.get(r); if (!n) pm.set(z + '\0' + c, null); else if (n[0] !== z || n[1] !== c) pm.set(z + '\0' + c, n); }
    if (pm.size) this.#remap(null, null, pm); for (const [r, n] of at) this.setAttr(r, 'ReferenceKey', n[1]); return pm.size;
  }
  moveChannels(from, rows, to, at, copy = false) { // at: index in the target before anything moves
    const T = table(to, 'Channel Assignment List'), F = table(from, 'Channel Assignment List'), set = new Set(rows); if (!copy && from !== to && set.size === F.kids.length) throw new Error('A zone needs at least one channel. Leave one behind, or delete the zone.');
    const add = copy ? rows.map(clone) : rows; this.relayout(from === to ? [to] : [from, to], () => {
      if (!copy && from !== to) this.setKids(F, F.kids.filter(r => !set.has(r)));
      const before = T.kids.slice(0, at).filter(r => copy || !set.has(r)), after = T.kids.slice(at).filter(r => copy || !set.has(r)); if (copy || from !== to) { const have = [...before, ...after].map(r => val(r, 'Channel Name')); for (const r of add) { const n = this.unique(have, val(r, 'Channel Name')); have.push(n); this.set(r, 'Channel Name', n); } }
      this.setKids(T, [...before, ...add, ...after]); }); return add;
  }
  removeChannels(zone, rows) { const t = table(zone, 'Channel Assignment List'), s = new Set(rows); if (s.size >= t.kids.length) throw new Error('A zone needs at least one channel. Delete the zone instead.'); this.relayout([zone], () => this.setKids(t, t.kids.filter(r => !s.has(r)))); }
  optionsOf(type, pers) { const n = this.node(type === 'Cnv' ? R.CP : R.TP, pers); return n ? rowsOf(n, type === 'Cnv' ? 'Frequency Options' : 'Talkgroup') : []; }
  assign(row, type, pers, opt, rename = true) { const cnv = type === 'Cnv', nm = key(opt).slice(0, 14); this.setAll(row, { 'Channel Type': type, Personality: pers, 'Conventional Frequency Option': cnv ? key(opt) : '', 'Trunking Talkgroup': cnv ? '' : key(opt) }); if (rename) this.setAll(row, { 'Channel Name': nm, 'Top Display Channel': nm.length > 8 ? nm.replace(/ /g, '').slice(0, 8) : nm }); }
  // Put a run of options from one personality into a zone, starting at a row. insert: push rows down instead of replacing them.
  placeOptions(zone, at, type, pers, opts, { insert = false, rename = true } = {}) {
    const t = table(zone, 'Channel Assignment List'), out = { set: 0, added: 0 }; if (!opts.length) return out;
    this.relayout([zone], () => { const kids = [...t.kids], like = kids[Math.min(Math.max(at - (insert ? 1 : 0), 0), kids.length - 1)]; opts.forEach((o, i) => { let r = insert ? null : kids[at + i]; if (r) out.set++; else { r = clone(like); kids.splice(at + i, 0, r); out.added++; } this.assign(r, type, pers, o, rename || out.added > 0 && !kids.includes(r)); }); this.setKids(t, kids); }); return out;
  }
  // What comes after this channel in its own personality's list.
  sequenceAfter(row) { const type = val(row, 'Channel Type') === 'Cnv' ? 'Cnv' : 'Trk', pers = val(row, 'Personality'), L = this.optionsOf(type, pers), i = L.findIndex(o => key(o) === val(row, type === 'Cnv' ? 'Conventional Frequency Option' : 'Trunking Talkgroup')); return { type, pers, list: L, i, rest: i < 0 ? [] : L.slice(i + 1) }; }
  setScanMembers(sl, rows, plan) { // rows: ordered member rows; plan: optional [zone, channel] per row
    const t = table(sl, 'Scan Member List'), km = new Map();
    rows.forEach((r, i) => {
      const old = key(r); if (plan?.[i]) { this.set(r, 'Zone', plan[i][0]); this.set(r, 'Channel', plan[i][1]); }
      const z = val(r, 'Zone'); if (isSpecial(z)) return; const nk = `${i + 1}-(${z})(${val(r, 'Channel')})`;
      km.set(old, nk); this.setAttr(r, 'ReferenceKey', nk);
    });
    if (rows.length !== t.kids.length || rows.some((r, i) => r !== t.kids[i])) this.setKids(t, rows);
    for (const f of ['Priority Assignment\\Priority Member 1', 'Priority Assignment\\Priority Member 2', 'Designated Voice Tx Member', 'Designated Data Member']) {
      const v = val(sl, f); if (isSpecial(v)) continue; const nv = km.get(v); if (nv) this.set(sl, f, nv); else if (!rows.some(r => key(r) === v)) this.set(sl, f, f.startsWith('Des') && rows[0] ? key(rows[0]) : '<None>');
    }
  }
  addScanMember(sl, z, c) {
    const t = table(sl, 'Scan Member List'); if (t.kids.some(r => val(r, 'Zone') === z && val(r, 'Channel') === c)) return false;
    const blank = t.kids.length === 1 && isSpecial(val(t.kids[0], 'Zone')); let r;
    if (blank) r = t.kids[0]; else r = this.addRow(t, 'x', t.kids[0] ?? table(tplNode(R.SL).node, 'Scan Member List').kids[0]);
    const n = blank ? 1 : t.kids.length; this.setAll(r, { Zone: z, Channel: c }); this.setAttr(r, 'ReferenceKey', `${n}-(${z})(${c})`);
    if (n === 1) for (const f of ['Designated Voice Tx Member', 'Designated Data Member']) this.set(sl, f, key(r));
    return true;
  }
  moveNode(rec, node, to) { const rs = this.rec(rec), k = rs.kids.filter(n => n !== node); k.splice(to, 0, node); this.setKids(rs, k); if (rec === R.Z) this.renumberZones(); }
  moveRow(node, tbl, row, to) { const k = tbl.kids.filter(n => n !== row); k.splice(to, 0, row); if (tbl.attrs.Name === 'Scan Member List') return this.setScanMembers(node, k); this.setKids(tbl, k); if (tbl.attrs.Name === 'Channel Assignment List') this.renumberChannels(node); }
  removeRow(node, tbl, row) { const k = tbl.kids.filter(r => r !== row); if (tbl.attrs.Name === 'Scan Member List') return this.setScanMembers(node, k); this.setKids(tbl, k); if (tbl.attrs.Name === 'Channel Assignment List') this.renumberChannels(node, [key(row)]); }

  // ---- higher level builders used by the importers and packs
  ensurePersonality(name, { mode = 'A', ro = false, scan, src } = {}) { // mode A analog, P digital
    const have = this.node(R.CP, name); if (have) return have;
    const want = mode === 'P' ? ['ASTRO', 'Mixed Mode'] : ['Non-ASTRO'];
    const like = src ?? this.nodes(R.CP).find(n => want.includes(val(n, 'Rx Voice / Signal Type')) && val(n, 'Receive Only Personality') !== 'True' && rowsOf(n, 'Frequency Options').length);
    const n = this.addNode(R.CP, name, like); const t = table(n, 'Frequency Options'); this.setKids(t, [t.kids[0]]);
    this.setAll(n, { 'Rx Voice / Signal Type': mode === 'P' ? 'ASTRO' : 'Non-ASTRO', 'Tx Voice / Signal Type': mode === 'P' ? 'ASTRO' : 'Non-ASTRO', 'Receive Only Personality': ro ? 'True' : 'False', 'Scan\\Scan List Selection': scan ?? '<None>', 'Scan\\Automatic Scan': 'False', 'Scan\\Mixed Vote Scan Enable': 'False' });
    const fix = (f, rec, none) => { const v = val(n, f); if (!isSpecial(v) && !this.node(rec, v)) this.set(n, f, this.names(rec)[0] ?? none); };
    if (!this.nodes(R.CS).length) this.addNode(R.CS, 'Conv System'); if (!this.nodes(R.ATL).length) this.addNode(R.ATL, 'TG List 1');
    fix('Non-ASTRO\\System Number', R.CS, ''); fix('Talkgroup List', R.ATL, ''); fix('Tone Signaling List', R.TSL, '<Tone Signaling Disabled>');
    if (mode === 'P' && isSpecial(val(n, 'ASTRO\\ASTRO System'))) { let s = this.nodes(R.CS).find(x => /ASTRO/.test(val(x, 'System Type'))); if (!s) { s = this.addNode(R.CS, 'P25 System'); this.set(s, 'System Type', 'ASTRO'); } this.set(n, 'ASTRO\\ASTRO System', key(s)); }
    n.fresh = true; return n;
  }
  // ch: {name, rx, tx, rt, tt, bw, talkaround}. Tones: '' none, '156.7', 'D023', 'D023I', '$293' (hex NAC)
  addOption(pers, ch) {
    const t = table(pers, 'Frequency Options'), nm = this.unique(pers.fresh ? [] : t.kids.map(key), ch.name.slice(0, 14)); let r;
    if (pers.fresh) { r = t.kids[0]; delete pers.fresh; this.setAttr(r, 'ReferenceKey', nm); } else r = this.addRow(t, nm);
    this.setOption(r, { ...ch, name: nm });
    const atl = this.node(R.ATL, val(pers, 'Talkgroup List')), tg = atl && rowsOf(atl, 'Talkgroup Table').map(key);
    if (tg?.length && !tg.includes(val(r, 'ASTRO Talkgroup ID'))) this.set(r, 'ASTRO Talkgroup ID', tg[0]); return r;
  }
  setOption(r, ch) {
    const f = x => Number(x).toFixed(6), tx = ch.tx || ch.rx;
    const o = { Name: ch.name, 'Rx / TA Frequency (MHz)': f(ch.rx), 'Tx Frequency (MHz)': f(tx), 'Tx Deviation / Channel Spacing': ch.bw >= 25 ? '5 kHz / 25 kHz' : ch.bw >= 20 ? '4 kHz / 20 kHz' : '2.5 kHz / 12.5 kHz', 'Direct / Talkaround': ch.talkaround && (f(ch.rx) !== f(tx) || (ch.rt ?? '') !== (ch.tt ?? '')) ? 'True' : 'False', 'User Selectable PL (MPL)': 'False', 'User Selectable PL [MPL]': 'Disabled', 'Direct Squelch Type': 'Disabled' };
    const tone = (s, side) => {
      s = s ?? ''; const T = side === 'Tx' ? { t: 'Tx Squelch Type', p: 'Tx PL Freq', c: 'Tx PL Code', d: 'Tx DPL Code', i: 'Tx DPL Invert', n: 'Tx Network ID' } : { t: 'Rx / TA Squelch Type', p: 'Rx / TA PL Freq', c: 'Rx / TA  PL Code', d: 'Rx / TA DPL Code', i: 'Rx / TA DPL Invert', n: 'Rx / TA  Network ID' };
      if (s[0] === '$') { o[T.n] = String(parseInt(s.slice(1), 16)); s = ''; }
      if (s === '') { o[T.t] = side === 'Tx' ? 'Disabled' : 'CSQ'; o[T.p] = '67.0'; o[T.c] = 'XZ'; }
      else if (s[0] === 'D') { o[T.t] = 'DPL'; o[T.d] = s.slice(1, 4); o[T.i] = s[4] === 'I' ? 'True' : 'False'; }
      else { const p = Number(s).toFixed(1); if (!PL[p]) throw new Error(`${p} Hz is not a PL tone CPS supports.`); o[T.t] = 'PL'; o[T.p] = p; o[T.c] = PL[p]; }
    };
    tone(ch.rt, 'Rx'); tone(ch.tt, 'Tx'); this.setAll(r, o);
  }
  ensureZone(name, top) {
    const have = this.nodes(R.Z).find(z => val(z, 'Zone Name') === name); if (have) return have;
    const z = this.addNode(R.Z, name); const t = table(z, 'Channel Assignment List'); this.setKids(t, [t.kids[0]]); z.fresh = true;
    this.setAll(z, { 'Top Display Zone': (top ?? name).slice(0, 8), 'Zone Announcement': '<None>', 'Dynamic Zone Enable': 'False', 'Clone Enable': 'False', 'Protected Zone': 'False', 'FPP Enable': 'False' }); return z;
  }
  addChannel(zone, { type = 'Cnv', personality, option, name, top, color = 'White' }) {
    const t = table(zone, 'Channel Assignment List'); let r; const n = zone.fresh ? 1 : t.kids.length + 1;
    name = this.unique(zone.fresh ? [] : t.kids.map(x => val(x, 'Channel Name')), name.slice(0, 14));
    if (zone.fresh) { r = t.kids[0]; delete zone.fresh; this.setAttr(r, 'ReferenceKey', `1-${name}`); } else r = this.addRow(t, `${n}-${name}`);
    this.setAll(r, { 'Channel Type': type, Personality: personality, 'Conventional Frequency Option': type === 'Cnv' ? option : '', 'Trunking Talkgroup': type === 'Cnv' ? '' : option, 'Channel Name': name, 'Top Display Channel': (top ?? name).slice(0, 8), 'Active Channel': 'True', 'Channel Announcement': '<None>', 'Radio Profile Selection': '<Last Selected>', 'Channel Color Backlight Selection': color, 'Fallback Zone': '<Disabled>', 'Fallback Channel': '<Disabled>' });
    return r;
  }
  ensureScanList(name, type = 'Intelligent Priority') {
    const have = this.node(R.SL, name); if (have) return have; const like = this.nodes(R.SL).find(n => val(n, 'Scan Type') === type);
    const n = this.addNode(R.SL, name, like), t = table(n, 'Scan Member List'), r = t.kids[0] ? clone(t.kids[0]) : clone(table(tplNode(R.SL).node, 'Scan Member List').kids[0]);
    r.attrs.ReferenceKey = '1-(<Unassigned>)(<Unassigned>)'; own(r).get('Zone').text = '<Unassigned>'; own(r).get('Channel').text = '<Unassigned>'; this.setKids(t, [r]);
    this.setAll(n, { 'Scan Type': type, 'Priority Assignment\\Priority Member 1': '<None>', 'Priority Assignment\\Priority Member 2': '<None>', 'Designated Voice Tx Member': '<None>', 'Designated Data Member': '<None>', 'Priority Assignment\\Dynamic Priority': 'False' });
    const s = val(n, 'Trunking System\\Record'); if (!isSpecial(s) && !this.node(R.TS, s) && this.nodes(R.TS)[0]) this.set(n, 'Trunking System\\Record', this.names(R.TS)[0]); return n;
  }
  addTalkgroup(pers, id, name) {
    const t = table(pers, 'Talkgroup'); const ex = !pers.fresh && t.kids.find(r => Number(val(r, 'Talkgroup ID')) === id); if (ex) return ex;
    const nm = this.unique(pers.fresh ? [] : t.kids.map(key), name.slice(0, 14)); let r;
    if (pers.fresh) { r = t.kids[0]; delete pers.fresh; this.setAttr(r, 'ReferenceKey', nm); } else r = this.addRow(t, nm);
    this.setAll(r, { 'Talkgroup Name': nm, 'Talkgroup ID': String(id), 'Secure / Clear Strapping': 'Clear', 'Priority Talkgroup': '<None>' }); return r;
  }
  ensureTrunkPersonality(name, system) {
    const have = this.node(R.TP, name); if (have) return have; const like = this.nodes(R.TP).find(n => val(n, 'System Info\\System') === system) ?? this.nodes(R.TP)[0];
    const n = this.addNode(R.TP, name, like), s = this.node(R.TS, system), t = table(n, 'Talkgroup'); this.setKids(t, [t.kids[0]]); n.fresh = true;
    this.set(n, 'System Info\\System', system); if (s && !like) for (const f of ['System ID', 'Unit ID']) this.set(n, 'System Info\\' + f, val(s, f)); return n;
  }
}
