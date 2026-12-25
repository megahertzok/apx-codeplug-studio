// Fields CPS shows in hex or decimal. The XML keeps most in decimal; names ending "(hex)", MDC call list IDs and ADP key IDs are kept in hex.
import { nz } from './state.js';
const D = (digits, max) => ({ base: 10, digits, max }), H = (digits, max) => ({ base: 16, digits, max });
const NAC = D(3, 0xFFF), SYS = D(3, 0xFFFF), WACN = D(5, 0xFFFFF), SITE = D(2, 0xFF), TG = D(4, 0xFFFF), UNIT = D(6, 0xFFFFFF);
const IDS = { rxtanetworkid: NAC, txnetworkid: NAC, directnetworkid: NAC, networkid: TG, systemid: SYS, agsystemid: SYS, tgsystemid: SYS, customsystemid: SYS, homewacnid: WACN, agwacnid: WACN, tgwacnid: WACN, raswacnid: WACN, customwacnid: WACN, homeraswacnnumber: WACN,
  rfssid: SITE, siteid: SITE, talkgroupid: TG, reverttalkgroup: TG, systemgroupnumber: TG, customgroupnumber: TG, unitid: UNIT, individualid: UNIT, userloginunitid: UNIT, defaultrcmid: UNIT, astro25datagroupid: UNIT, individualastrootarradioid: UNIT, 'Conventional Wide/groupid': UNIT, kmcid: TG, ckr: TG,
  selectableadpkeyid: H(4, 0xFFFF), 'Unified Call List/primaryid': H(4, 0xFFFF), 'Conventional System/mdcprimaryid': H(4, 0xFFFF), 'Conventional System/secondaryid': H(8, 0xFFFFFFFF), 'Conventional System/variableid': H(3, 0xFFF), conventionalcustomerid: H(4, 0xFFFF), personnelaccountabilitysectorid: H(2, 0xFF) };
export const idKind = (rec, f) => IDS[`${rec}/${nz(f)}`] ?? IDS[nz(f)] ?? null;
const hex = (n, w) => n.toString(16).toUpperCase().padStart(w, '0');
// Read typed text. Plain text uses the given base; 0x2A, $2A and 2Ah are always hex. Null when it is not a number.
export function readId(t, base) { t = String(t).trim(); const m = /^(?:0x|\$)([0-9a-f]+)$/i.exec(t) ?? /^([0-9a-f]+)h$/i.exec(t); if (m) return parseInt(m[1], 16); if (base === 16) return /^[0-9a-f]+$/i.test(t) ? parseInt(t, 16) : null; return /^\d+$/.test(t) ? parseInt(t, 10) : null; }
export const both = (k, v) => { const n = readId(v, k.base); return n === null ? null : { n, dec: String(n), hex: hex(n, k.digits) }; };
// Back to the way the file keeps it, with leading zeros only where the old value had them.
export const toStored = (k, n, old = '') => k.base === 10 ? String(n) : hex(n, /^0./.test(old) ? old.length : 1);
export const limitText = k => `Up to ${k.max} (${k.max.toString(16).toUpperCase()} hex).`;
export function storeId(k, text, old, name) { const n = readId(text, k.base); if (n === null) return null; if (n > k.max && !((readId(old, k.base) ?? 0) > k.max)) throw new Error(`${name} goes up to ${k.max} (${k.max.toString(16).toUpperCase()} hex).`); return toStored(k, n, old); }
