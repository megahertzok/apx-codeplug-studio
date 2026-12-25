// Dependency and limit checks. "help" marks a rule from Motorola's CPS online help (with the topic to look up),
// "seen" one learned from a real import, "reported" a community figure that Motorola's help does not state.
import { R, REFS, own, val, key, rowsOf, tables, table, isSpecial, PL, DPL, zoneName } from './model.js';
import { profile, channelCap, feature, activeBands, inBands, BANDS } from './radios.js';
import { polyValid } from './geom.js';

export const LIMITS = { geofences: 100, vertices: 100, scanConv: 30, scanPriMon: 50, scanVoting: 10, msTotal: 250, msConv: 10, msPerSys: 50, msSystems: 5, mixedVote: 15, cloneZones: 15, otar: 19, ca: 20, contacts: 2500, control: 250, dataUsers: 100, nat: 16, repZoneCh: 625, repZones: 200, repPers: 255, repScan: 200 };

export function validate(cp) {
  const out = []; const add = (sev, code, msg, where = {}, src = 'help', topic) => out.push({ sev, code, msg, ...where, src, topic });
  const zones = new Map(cp.nodes(R.Z).map(z => [key(z), new Map(rowsOf(z).map(r => [key(r), r]))]));
  const cps = new Map(cp.nodes(R.CP).map(n => [key(n), n])), tps = new Map(cp.nodes(R.TP).map(n => [key(n), n])), tss = new Map(cp.nodes(R.TS).map(n => [key(n), n]));
  const opts = new Map([...cps].map(([k, n]) => [k, new Map(rowsOf(n, 'Frequency Options').map(r => [key(r), r]))]));
  const tgs = new Map([...tps].map(([k, n]) => [k, new Set(rowsOf(n, 'Talkgroup').map(key))]));
  const at = (rec, node, row, field) => ({ rec, node, row, field });
  const m = profile.model, fam = m?.family ?? '', bands = activeBands();

  // references
  for (const [from, f, to] of REFS) { const have = new Set(cp.names(to)); if (!cp.rec(to)) continue;
    for (const n of cp.nodes(from)) for (const c of [n, ...tables(n).flatMap(t => t.kids)]) { const v = val(c, f); if (own(c).has(f) && !isSpecial(v) && !have.has(v)) add('error', 'ref', `${f.split('\\').pop()} points to "${v}", which is not in ${to}.`, at(from, n, c === n ? null : c, f), 'seen'); } }
  cp.eachZoneRef((c, zf, cf, n, rec) => { const z = val(c, zf), ch = val(c, cf); if (isSpecial(z)) return; const w = at(rec, n, c === n ? null : c, zf); if (!zones.has(z)) add('error', 'ref', `Points to zone "${z}", which does not exist. Zones may have been moved or renamed.`, w, 'seen'); else if (!isSpecial(ch) && !(/^\d+$/.test(ch) ? +ch >= 1 && +ch <= zones.get(z).size : zones.get(z).has(ch))) add('error', 'ref', `Points to channel "${ch}" in ${z}, which does not exist.`, w, 'seen'); });

  // names
  for (const rs of cp.top.kids) { const s = new Map(); if (rs.kids.length > 1) for (const n of rs.kids) { const k = rs.attrs.Name === R.Z ? val(n, 'Zone Name') : key(n); if (s.has(k)) add('error', 'dup', `Two records are named "${k}". CPS treats duplicate names as invalid.`, at(rs.attrs.Name, n), 'help', 'CPS Name Field Data Validation'); s.set(k, 1); const nf = cp.nameField(rs.attrs.Name, n); if (nf && rs.attrs.Name !== R.VA && rs.attrs.Name !== 'CA Certificates' && val(n, nf).length > 14) add('error', 'len', `"${val(n, nf)}" is ${val(n, nf).length} characters. The limit is 14.`, at(rs.attrs.Name, n, null, nf)); }
    for (const n of rs.kids) for (const t of tables(n)) if (['Frequency Options', 'Talkgroup'].includes(t.attrs.Name)) { const q = new Set(); for (const r of t.kids) { if (q.has(key(r))) add('error', 'dup', `"${key(r)}" appears twice in ${t.attrs.Name}.`, at(rs.attrs.Name, n, r), 'help', 'CPS Name Field Data Validation'); q.add(key(r)); } } }

  // zones and channels
  let total = 0; const zl = cp.nodes(R.Z); let clones = 0;
  zl.forEach((z, i) => {
    const rows = rowsOf(z); total += rows.length; if (val(z, 'Clone Enable') === 'True') clones++;
    if (key(z) !== `${i + 1}-${val(z, 'Zone Name')}`) add('error', 'zkey', `Zone key "${key(z)}" does not match its position (${i + 1}) and name.`, at(R.Z, z), 'seen');
    if (rows.length > LIMITS.repZoneCh) add('warn', 'max', `${rows.length} channels in this zone. ${LIMITS.repZoneCh} is the reported limit.`, at(R.Z, z), 'reported');
    for (const r of rows) { const p = val(r, 'Personality'), w = at(R.Z, z, r);
      if (val(r, 'Channel Name').length > 14) add('error', 'len', `Channel name is ${val(r, 'Channel Name').length} characters. The limit is 14.`, { ...w, field: 'Channel Name' });
      if (val(r, 'Top Display Channel').length > 8) add('warn', 'top', `Top display text "${val(r, 'Top Display Channel')}" is longer than 8 characters.`, { ...w, field: 'Top Display Channel' }, 'help', 'Top Display Channel Name');
      if (val(r, 'Channel Type') === 'Cnv') { if (!opts.has(p)) add('error', 'ref', `Uses personality "${p}", which does not exist.`, { ...w, field: 'Personality' }, 'seen'); else if (!opts.get(p).has(val(r, 'Conventional Frequency Option'))) add('error', 'ref', `Uses frequency option "${val(r, 'Conventional Frequency Option')}", which is not in ${p}.`, { ...w, field: 'Conventional Frequency Option' }, 'seen'); }
      else if (!tgs.has(p)) add('error', 'ref', `Uses trunking personality "${p}", which does not exist.`, { ...w, field: 'Personality' }, 'seen'); else if (!/^(DYN|ATG)$/.test(val(r, 'Trunking Talkgroup')) && !tgs.get(p).has(val(r, 'Trunking Talkgroup'))) add('error', 'ref', `Uses talkgroup "${val(r, 'Trunking Talkgroup')}", which is not in ${p}.`, { ...w, field: 'Trunking Talkgroup' }, 'seen');
    }
  });
  if (clones > LIMITS.cloneZones) add('error', 'max', `${clones} zones have cloning enabled. The limit is 15.`, { rec: R.Z }, 'help', 'Dynamic Zone Enable');
  const cc = channelCap(); if (cc && total > cc.max) add(cc.src === 'set' ? 'error' : 'warn', 'max', cc.src === 'set' ? `${total} channels, but you set this radio's Maximum Channels to ${cc.max}.` : `${total} channels. Motorola lists ${cc.max} for the ${profile.model.family}. ${cc.note}`.trim(), { rec: R.Z }, 'help', 'Maximum Channels');
  if (zl.length > LIMITS.repZones) add('warn', 'max', `${zl.length} zones. ${LIMITS.repZones} is the reported limit.`, { rec: R.Z }, 'reported');
  if (cps.size > LIMITS.repPers) add('warn', 'max', `${cps.size} conventional personalities. ${LIMITS.repPers} is the reported limit.`, { rec: R.CP }, 'reported');

  // conventional personalities
  const usedOpt = new Set(); for (const z of zones.values()) for (const r of z.values()) if (val(r, 'Channel Type') === 'Cnv') usedOpt.add(val(r, 'Personality') + '\0' + val(r, 'Conventional Frequency Option'));
  for (const [k, n] of cps) { const rx = val(n, 'Rx Voice / Signal Type'), tx = val(n, 'Tx Voice / Signal Type'), ro = val(n, 'Receive Only Personality') === 'True', rows = rowsOf(n, 'Frequency Options');
    if (val(n, 'Scan\\Mixed Vote Scan Enable') === 'True' && rows.length > LIMITS.mixedVote) add('error', 'max', `Mixed Vote Scan allows 15 frequency options. This has ${rows.length}.`, at(R.CP, n), 'help', 'Mixed Vote Scan Enable');
    tot(n, R.CP); if (rx === 'ASTRO' && isSpecial(val(n, 'ASTRO\\ASTRO System')) && rows.some(r => usedOpt.has(k + '\0' + key(r)))) add('warn', 'sys', 'Digital personality with no ASTRO System selected.', at(R.CP, n, null, 'ASTRO\\ASTRO System'));
    for (const r of rows) { if (!usedOpt.has(k + '\0' + key(r))) continue; const w = at(R.CP, n, r), frx = +val(r, 'Rx / TA Frequency (MHz)'), ftx = +val(r, 'Tx Frequency (MHz)');
      if (!inBands(frx, bands)) add('error', 'band', `Receives on ${frx} MHz, outside the bands selected for this radio.`, { ...w, field: 'Rx / TA Frequency (MHz)' }, 'help', 'Ultra High Frequency Bands');
      if (!ro && !inBands(ftx, bands)) add('error', 'band', `Transmits on ${ftx} MHz, outside the bands selected for this radio.`, { ...w, field: 'Tx Frequency (MHz)' }, 'help', 'Ultra High Frequency Bands');
      for (const [side, t, f, c, d, vt] of [['Transmit', 'Tx Squelch Type', 'Tx PL Freq', 'Tx PL Code', 'Tx DPL Code', tx], ['Receive', 'Rx / TA Squelch Type', 'Rx / TA PL Freq', 'Rx / TA  PL Code', 'Rx / TA DPL Code', rx]]) { const s = val(r, t); if (side === 'Transmit' && ro) continue;
        if ((s === 'PL' || s === 'DPL') && vt === 'ASTRO' && rx === 'ASTRO') { if (s === 'PL' && val(r, f) !== '67.0') add('warn', 'pldig', `${side} PL ${val(r, f)} is set, but "${k}" is digital only. CPS resets the tone to 67.0 on import. Use an analog or mixed mode personality.`, { ...w, field: t }, 'seen'); }
        else if (s === 'PL') { if (!PL[val(r, f)]) add('error', 'pl', `${side} PL ${val(r, f) || '(blank)'} is not a supported tone.`, { ...w, field: f }, 'help', 'Tx PL Frequency'); else if (PL[val(r, f)] !== val(r, c)) add('error', 'pl', `${side} PL ${val(r, f)} does not match code ${val(r, c)}. It should be ${PL[val(r, f)]}.`, { ...w, field: c, fix: () => cp.set(r, c, PL[val(r, f)]) }, 'help', 'Tx PL Frequency'); }
        else if (s === 'DPL' && !DPL.has(val(r, d))) add('error', 'dpl', `${side} DPL ${val(r, d)} is not a supported code.`, { ...w, field: d }, 'help', 'Tx DPL Code'); }
      if (!ro && val(r, 'Tx Deviation / Channel Spacing').startsWith('5 kHz') && ((ftx >= 150.8 && ftx <= 162.025 && !(ftx >= 156.0 && ftx <= 157.45)) || (ftx >= 450 && ftx <= 512 && !(ftx >= 462.5 && ftx <= 467.75)))) add('info', 'nb', `25 kHz transmit on ${ftx} MHz. Most US Part 90 VHF and UHF licences require 12.5 kHz.`, { ...w, field: 'Tx Deviation / Channel Spacing' }, 'help', 'Tx Deviation/Channel Spacing'); } }
  function tot(n, rec) { const v = val(n, 'Time Out Timer (sec)'); if (!v) return; const w = at(rec, n, null, 'Time Out Timer (sec)'), x = parseInt(v); const bad = a => add('error', 'tot', `Time out timer is ${v}. The ${fam} allows ${a}.`, w, 'help', 'Time Out Timer'); if (fam === 'APX 4000XH' && !(x >= 15 && x <= 60)) bad('15 to 60 seconds'); if (fam === 'APX NEXT XN' && !(x >= 30 && x <= 180)) bad('30 to 180 seconds'); }

  // trunking
  if (cps.size && tps.size) for (const [k, n] of tps) { tot(n, R.TP); const s = tss.get(val(n, 'System Info\\System')); if (s) { const pt = val(n, 'System Info\\Protocol Type'), st = val(s, 'System Type'); if (pt && st && pt !== st) add('error', 'proto', `Protocol is ${pt} but system "${key(s)}" is ${st}. They must match or the write fails.`, at(R.TP, n, null, 'System Info\\Protocol Type'), 'help', 'System Type'); }
    const ids = new Map(); for (const r of rowsOf(n, 'Talkgroup')) { const id = +val(r, 'Talkgroup ID'); if (!(id >= 0 && id <= 65535)) add('error', 'tg', `Talkgroup ID ${id} is out of range (0 to 65535).`, at(R.TP, n, r, 'Talkgroup ID'), 'help', 'Talkgroup ID'); else if (ids.has(id)) add('info', 'tgdup', `Talkgroup ${id} is also "${ids.get(id)}" in this personality.`, at(R.TP, n, r), 'seen'); else ids.set(id, key(r)); } }
  if (/6000|6500/.test(fam) && new Set([...tss.values()].map(s => val(s, 'System Type'))).size > 1) add('info', 'li', `If this is an APX 6000Li or 6500Li, every trunking system must be the same type.`, { rec: R.TS }, 'help', 'System Type');
  for (const [k, n] of tss) { const t = table(n, 'Control Channels'); const cc = t?.kids ?? []; if (cc.length > LIMITS.control) add('error', 'max', `${cc.length} control channels. The limit is 250 (128 before firmware R12.01).`, at(R.TS, n), 'help', 'Control Channels');
    for (const r of cc) { const a = +val(r, 'Rx Frequency (MHz)'), b = +val(r, 'Tx Frequency (MHz)'); if (!a || !b) continue; const want = a >= 764 && a < 776 ? a + 30 : a >= 851 && a < 870 ? a - 45 : a >= 935 && a <= 941 ? a - 39 : null; if (want && Math.abs(want - b) > 1e-4) add('error', 'cc', `Control channel ${a} needs transmit ${want.toFixed(4)}, not ${b}.`, at(R.TS, n, r), 'help', 'Trunking Frequency Constraints'); } }

  // scan lists
  if (cp.nodes(R.SL).length > LIMITS.repScan) add('warn', 'max', `${cp.nodes(R.SL).length} scan lists. ${LIMITS.repScan} is the reported limit.`, { rec: R.SL }, 'reported');
  for (const n of cp.nodes(R.SL)) { const type = val(n, 'Scan Type'), w = at(R.SL, n), T = 'Scan Type'; let conv = 0, tot = 0; const sys = new Map(), seen = new Set(), modes = new Set();
    for (const r of rowsOf(n, 'Scan Member List')) { const z = val(r, 'Zone'), c = val(r, 'Channel'); if (isSpecial(z)) continue; tot++; const id = z + '\0' + c; if (seen.has(id)) add('warn', 'scandup', `${c} is listed twice.`, at(R.SL, n, r), 'seen'); seen.add(id); const ch = zones.get(z)?.get(c); if (!ch) continue;
      if (val(ch, 'Channel Type') === 'Cnv') { conv++; const p = cps.get(val(ch, 'Personality')); if (p) { modes.add(val(p, 'Tx Voice / Signal Type')); if (type !== 'Conventional' && val(p, 'Scan\\Mixed Vote Scan Enable') === 'True') add('error', 'scan', `${c} uses Mixed Vote Scan, which is not allowed in a ${type} list.`, at(R.SL, n, r), 'help', T); if (type === 'Voting Scan' && val(p, 'Scan\\Automatic Scan') === 'True') add('error', 'scan', `${c} has Automatic Scan on, which is not allowed in a Voting Scan list.`, at(R.SL, n, r), 'help', T); } }
      else { const s = val(tps.get(val(ch, 'Personality')) ?? { kids: [] }, 'System Info\\System') || '?'; sys.set(s, (sys.get(s) ?? 0) + 1); if (/^(DYN|ATG)$/.test(val(ch, 'Trunking Talkgroup'))) add('error', 'scan', `${c} is a DYN or ATG channel, which cannot be scanned here.`, at(R.SL, n, r), 'help', T); }
      if (fam === 'APX 3000' && parseInt(c) > 48) add('error', '3000', `The APX 3000 only accepts the first 48 channels of a zone here. ${c} is past that.`, at(R.SL, n, r), 'help', 'Channel'); }
    const E = msg => add('error', 'scan', msg, w, 'help', T); const trunk = tot - conv;
    if (type === 'Conventional') { if (trunk) E(`Conventional scan lists cannot hold trunked channels. This has ${trunk}.`); if (conv > LIMITS.scanConv) E(`${conv} members. A Conventional list holds 30.`); }
    if (type === 'Priority Monitor') { if (conv) E('Priority Monitor lists hold only trunked channels.'); if (tot > 50) E(`${tot} members. A Priority Monitor list holds 50.`); if (sys.size > 1 || (sys.size && !sys.has(val(n, 'Trunking System\\Record')))) E('Every member must be on the trunking system chosen for this list.'); }
    if (type === 'Voting Scan') { if (trunk) E('Voting Scan lists hold only conventional channels.'); if (tot > 10) E(`${tot} members. A Voting Scan list holds 10.`); if (modes.size > 1) E('Voting Scan cannot mix analog and digital channels.'); if (feature('voting') === false) add('error', 'opt', 'Conventional Voting Scan is not enabled on this radio.', w, 'flashlab'); }
    if (type === 'Intelligent Priority' || type === 'Multi-System Talkgroup') { if (conv > 10) E(`${conv} conventional members. This type holds 10.`); for (const [s, c] of sys) if (c > 50) E(`${c} talkgroups on ${s}. The limit is 50 per system.`); if (sys.size > 5) E(`${sys.size} trunking systems. The limit is 5.`); if (tot > 250) E(`${tot} members. The limit is 250.`); }
    if (!tot && cp.usersOf(R.SL, key(n)).length) add('warn', 'scan', 'This scan list is in use but empty.', w, 'seen'); }

  // actions and geofences
  const ac = new Map(cp.nodes(R.AC).map(n => [key(n), n])), gf = cp.nodes(R.GF), pr = new Map();
  if (gf.length > LIMITS.geofences) add('error', 'geo', `${gf.length} geofences. A radio holds 100.`, { rec: R.GF }, 'help', 'Geofence Boundary');
  const live = gf.filter(n => rowsOf(n, 'Coordinates').some(r => +val(r, 'Latitude') || +val(r, 'Longitude')));
  if (live.length) { const rw = cp.nodes(R.RW)[0]; if (rw && val(rw, 'Location Enable') !== 'True') add('error', 'geo', 'Geofences need Location Enable turned on in Radio Wide.', { ...at(R.RW, rw, null, 'Location Enable'), fix: () => cp.set(rw, 'Location Enable', 'True') }, 'help', 'Configuring a Geofence'); for (const [f, t] of [['geofence', 'Mission Critical Geofence'], ['gps', 'GPS Activation']]) if (feature(f) === false) add('error', 'opt', `${t} is not enabled on this radio, so geofences will not run.`, { rec: R.GF }, 'flashlab'); }
  for (const n of gf) { const w = at(R.GF, n), p = +val(n, 'Priority'), pts = rowsOf(n, 'Coordinates').map(r => [+val(r, 'Latitude'), +val(r, 'Longitude')]);
    if (!(p >= 1 && p <= 100)) add('error', 'geo', `Priority ${val(n, 'Priority')} is outside 1 to 100.`, w, 'help', 'Priority'); if (pr.has(p)) add('error', 'geo', `Priority ${p} is also used by "${pr.get(p)}". Each geofence needs its own.`, w, 'help', 'Priority'); pr.set(p, key(n));
    if (pts.length > LIMITS.vertices) add('error', 'geo', `${pts.length} corners. The limit is 100.`, w, 'help', 'Geofence Boundary'); if (pts.some(([a, b]) => Math.abs(a) > 90 || Math.abs(b) > 180)) add('error', 'geo', 'A coordinate is out of range.', w); else if (pts.length > 2 && !polyValid(pts)) add('warn', 'geo', 'The boundary crosses itself.', w);
    const e = val(n, 'Entry Action'), a = ac.get(e); if (a) { if (val(a, 'Action Type') === 'Control') add('error', 'geo', 'The entry action cannot be a Control type.', w, 'help', 'Entry Action'); for (const r of rowsOf(a)) if (val(r, 'Action ID') === 'Mode') { const ch = zones.get(val(r, 'Zone'))?.get(val(r, 'Channel')); if (ch && val(ch, 'Channel Type') !== 'Cnv') add('warn', 'affil', `Entering this fence selects trunked channel ${val(r, 'Channel')}, so the radio would affiliate by itself.`, w, 'seen'); if (ch && !isSpecial(val(ch, 'Fallback Zone'))) add('error', 'geo', 'The target channel has a fallback channel. Zone change actions need one without.', w, 'help', 'Action Consolidation'); } }
    const x = ac.get(val(n, 'Exit Action')); if (x && val(x, 'Action Type') !== 'Exit Geofence') add('error', 'geo', 'The exit action must have the type Exit Geofence.', w, 'help', 'Exit Action'); }

  // options and other counts
  if (feature('trunk25') === false && [...tss.values()].some(s => val(s, 'System Type') === 'ASTRO 25')) add('error', 'opt', 'ASTRO 25 trunking is not enabled on this radio.', { rec: R.TS }, 'flashlab');
  if (feature('astro') === false && [...cps.values()].some(n => val(n, 'Rx Voice / Signal Type') !== 'Non-ASTRO' && rowsOf(n, 'Frequency Options').some(r => usedOpt.has(key(n) + '\0' + key(r))))) add('error', 'opt', 'Digital (ASTRO) operation is not enabled on this radio.', { rec: R.CP }, 'flashlab');
  const cap = (rec, max, topic) => { const c = cp.nodes(rec).length; if (c > max) add('error', 'max', `${c} records. The limit is ${max}.`, { rec }, 'help', topic); };
  cap('ASTRO OTAR Profile', LIMITS.otar, 'ASTRO OTAR Profile'); cap('CA Certificates', LIMITS.ca, 'CA Certificates'); cap(R.UCL, LIMITS.contacts, 'Unified Call List');
  if (['APX 1000', 'APX 2000', 'APX 4000'].includes(fam) && m.tier === 'Model 1.5') for (const n of cp.nodes('Menu Items')) for (const [f, e] of own(n)) if (/Selected/.test(f) && e.kids.length > 3) add('error', 'menu', `${f} has ${e.kids.length} items. This model shows 3.`, at('Menu Items', n, null, f), 'help', 'Menu Items');

  // unused
  const un = (rec, what) => { const l = cp.nodes(rec).filter(n => !cp.usersOf(rec, key(n)).length); if (l.length) add('info', 'unused', `${l.length} ${what} not used by anything: ${l.slice(0, 6).map(key).join(', ')}${l.length > 6 ? ', ...' : ''}`, { rec }, 'seen'); };
  un(R.CP, 'conventional personalities are'); un(R.TP, 'trunking personalities are'); un(R.SL, 'scan lists are');
  wide(cp, add);
  const rank = { error: 0, warn: 1, info: 2 }; return out.sort((a, b) => rank[a.sev] - rank[b.sev]);
}
// Notes for fields that only some models use. Source: CPS online help.
export const MODEL_NOTES = [[/ViQi|Voice Control|TTS/, 'APX NEXT and N70 only', /NEXT|N70/], [/Custom Power Up Image|Custom Radio Inhibit|Invalid SIM|Application Session Lock/, 'APX NEXT and N70 only', /NEXT|N70/], [/Hazard Zone/, 'APX NEXT XN only', /NEXT XN/], [/Side Arrow|Multi Function Button/, 'APX 3000 only', /3000/], [/Lock Menu Item/, 'Not used on APX NEXT', /^(?!.*NEXT)/]];
export const modelNote = f => MODEL_NOTES.find(n => n[0].test(f));

// Cross checks for the radio settings sections, from the notes in the CPS help about what makes a field invalid.
function wide(cp, add) {
  const N = r => cp.nodes(r)[0], num = (n, f) => { const v = n && own(n).has(f) ? val(n, f).trim() : ''; return /^-?[\d.]+$/.test(v) ? +v : null; }, on = (n, f) => !!n && !/^(False|Disabled|None|<.*>|)$/.test(val(n, f).trim());
  const cmp = (rec, n, a, b, msg, eq) => { const x = num(n, a), y = num(n, b); if (x !== null && y !== null && (eq ? x > y : x >= y)) add('error', 'pair', msg, { rec, node: n, field: a }); };
  const E = 'Radio Ergonomics Wide', D = 'Display', RW = 'Radio Wide', SW = 'Secure Wide', DW = 'Data Wide'; const e = N(E), d = N(D), rw = N(RW), sw = N(SW), dw = N(DW);
  if (num(e, 'Long Keypress Duration for Emergency (ms)') !== 0) cmp(E, e, 'Short Keypress Duration for Emergency (ms)', 'Long Keypress Duration for Emergency (ms)', 'The short emergency press has to be shorter than the long one.');
  for (const n of cp.nodes('Radio Profiles')) { cmp('Radio Profiles', n, 'Volume Control\\Minimum Audio Volume', 'Volume Control\\Maximum Audio Volume', 'Minimum Audio Volume has to be lower than the maximum.'); cmp('Radio Profiles', n, 'Minimum Volume', 'Maximum Volume', 'Minimum Volume has to be lower than Maximum Volume.'); }
  if (d) { const f = [...own(d).keys()], a = f.find(x => /Fast Scroll Rate/.test(x)), b = f.find(x => /Slow Scroll Rate/.test(x)); if (a && b) cmp(D, d, a, b, 'Fast Scroll Rate cannot be higher than Slow Scroll Rate.', true); if (on(d, f.find(x => /Test Mode Password Enabled/.test(x)) ?? '') && !val(d, f.find(x => /(^|\\)Password$/.test(x)) ?? '').trim()) add('warn', 'pwd', 'Test mode needs a password, but the password is blank, so nobody can get in.', { rec: D, node: d });
    for (const [re, zf, ch] of [[/Top Zone Text Size/, 'Top Display Zone', 0], [/Top Channel Text Size/, 'Top Display Channel', 1]]) { const m = num(d, f.find(x => re.test(x)) ?? ''); if (m !== null) { const long = cp.nodes(R.Z).flatMap(z => ch ? rowsOf(z).map(r => [z, r]) : [[z, z]]).filter(([, x]) => val(x, zf).length > m); if (long.length) add('error', 'top', `${long.length} ${ch ? 'channels' : 'zones'} have a top display name longer than the ${m} characters set in Display.`, { rec: D, node: d, field: f.find(x => re.test(x)) }); } } }
  if (sw) { if (on(sw, 'Infinite UKEK Retention') && on(sw, 'Infinite Key Retention')) add('error', 'pair', 'Infinite UKEK Retention and Infinite Key Retention cannot both be on.', { rec: SW, node: sw, field: 'Infinite UKEK Retention' }); const ids = new Map(); for (const t of tables(sw)) for (const r of t.kids) { const v = own(r).has('Selectable ADP Key ID') ? val(r, 'Selectable ADP Key ID').trim() : ''; if (/^[0-9A-F]+$/i.test(v)) { if (ids.has(v)) add('error', 'dup', `ADP key ID ${v} is used twice.`, { rec: SW, node: sw, row: r }); ids.set(v, 1); } } }
  if (dw) { const p = new Map(); for (const [f, x] of own(dw)) if (/(UDP|TCP) Port$/.test(f) && +x.text) { if (p.has(x.text)) add('error', 'port', `${f} uses the same port as ${p.get(x.text)}.`, { rec: DW, node: dw, field: f }); else p.set(x.text, f); } }
  const ars = cp.nodes('Data Profiles').some(n => [...own(n)].some(([f, x]) => /ARS Mode$/.test(f) && x.text === 'Enhanced Server')); if (cp.rec('Data Profiles')) { if (on(rw, 'System Managed Geofence') && !ars) add('error', 'ars', 'System Managed Geofence needs a data profile with ARS Mode set to Enhanced Server.', { rec: RW, node: rw, field: 'System Managed Geofence' }); for (const t of cp.nodes(R.TS)) if (on(t, 'Location on PTT') && !ars) add('error', 'ars', 'Location on PTT needs a data profile with ARS Mode set to Enhanced Server.', { rec: R.TS, node: t, field: 'Location on PTT' }); }
}
