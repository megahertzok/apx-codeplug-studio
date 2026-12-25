// When does CPS let you edit a field? Paraphrased from the "Accessed Only" notes in the CPS online help.
// why() returns null when the field is live, or a short reason when CPS would grey it out.
import { R, val, own, isSpecial } from './model.js';
const y = v => v === 'True' || v === 'Enabled';
let DF = null; // Direct Frequency Enable is radio wide
export function resetAccess() { DF = null; }
function directFreq(cp) { if (DF === null) { DF = false; for (const rs of cp.top.kids) for (const n of rs.kids.slice(0, 1)) if (own(n).has('Direct Frequency Enable')) DF = y(val(n, 'Direct Frequency Enable')); } return DF; }
const RO = 'Receive Only Personality is on', DIG = 'Personality is digital only', ANA = 'Personality is analog only';
export function why(cp, rec, node, el, f) {
  if (rec === R.CP) {
    const ro = val(node, 'Receive Only Personality') === 'True', rx = val(node, 'Rx Voice / Signal Type'), tx = val(node, 'Tx Voice / Signal Type'), sig = val(node, 'Non-ASTRO\\Signaling Type');
    if (el !== node && own(el).has('Tx Squelch Type')) {
      const mpl = val(el, 'User Selectable PL [MPL]'), ts = val(el, 'Tx Squelch Type'), rs = val(el, 'Rx / TA Squelch Type');
      if (/^Direct (Squelch|PL|DPL|Frequency|Network)/.test(f)) { if (!directFreq(cp)) return 'Direct Frequency Enable is off radio wide'; if (ro) return RO; if (val(el, 'Direct / Talkaround') !== 'True') return 'Direct / Talkaround is off'; if (/Network/.test(f)) return rx === 'Non-ASTRO' ? ANA : null; if (/Squelch|PL/.test(f) && rx === 'ASTRO') return DIG; const ds = val(el, 'Direct Squelch Type'); if (/^Direct PL/.test(f) && ds !== 'PL') return 'Direct Squelch Type is not PL'; if (/^Direct DPL/.test(f) && ds !== 'DPL') return 'Direct Squelch Type is not DPL'; return null; }
      if (f === 'Direct / Talkaround') { if (ro) return RO; const same = val(el, 'Rx / TA Frequency (MHz)') === val(el, 'Tx Frequency (MHz)') && (rx === 'ASTRO' ? val(el, 'Rx / TA  Network ID') === val(el, 'Tx Network ID') : rs.replace('CSQ', 'Disabled') === ts && (ts !== 'PL' || val(el, 'Rx / TA PL Freq') === val(el, 'Tx PL Freq')) && (ts !== 'DPL' || val(el, 'Rx / TA DPL Code') === val(el, 'Tx DPL Code'))); return same ? 'Transmit already matches receive' : null; }
      if (/^User Selectable PL/.test(f)) return rx === 'ASTRO' ? DIG : null;
      if (/^Tx (Frequency|Deviation)/.test(f)) return ro ? RO : null;
      if (f === 'Tx Network ID') return ro ? RO : rx === 'Non-ASTRO' ? ANA : null; if (f === 'Rx / TA  Network ID' || f === 'ASTRO Talkgroup ID') return rx === 'Non-ASTRO' ? ANA : f[0] === 'A' && val(node, 'Talkgroup') !== 'True' ? 'Talkgroup is off in this personality' : null;
      if (/^Tx (Squelch|PL|DPL)/.test(f)) { if (ro) return RO; if (rx === 'ASTRO') return DIG; if (mpl === 'Tx' || mpl === 'Tx & Rx') return 'User Selectable PL controls transmit'; if (/^Tx PL/.test(f) && ts !== 'PL') return 'Tx Squelch Type is not PL'; if (/^Tx DPL/.test(f) && ts !== 'DPL') return 'Tx Squelch Type is not DPL'; return null; }
      if (/^Rx \/ TA +(Squelch|PL|DPL)/.test(f)) { if (rx === 'ASTRO') return DIG; if (/ PL/.test(f) && rs !== 'PL') return 'Rx Squelch Type is not PL'; if (/DPL/.test(f) && rs !== 'DPL') return 'Rx Squelch Type is not DPL'; return null; }
      if (f === 'Mixed Vote Scan Persistent Member') return val(node, 'Scan\\Mixed Vote Scan Enable') === 'True' ? null : 'Mixed Vote Scan is off';
      return null;
    }
    if (/^(Transmit |Reverse Burst|Time Out|Smart PTT|DTMF Mic|Hot Keypad|Tx Voice)/.test(f) && ro) return RO;
    if (/^(ASTRO\\ASTRO|Talkgroup|Selection Type|Tactical Inhibit|ASTRO Call|ASTRO Unlimited)/.test(f) && rx === 'Non-ASTRO') return ANA;
    if (/^(Talkgroup List|Selection Type)$/.test(f) && val(node, 'Talkgroup') !== 'True') return 'Talkgroup is off';
    if (/^Non-ASTRO/.test(f) && rx === 'ASTRO') return DIG; if (/^MDC\\/.test(f) && (rx === 'ASTRO' || sig !== 'MDC')) return 'Signaling is not MDC';
    if (/^(Repeater Access Button|Access Type|Singletone)/.test(f)) return ro ? RO : tx !== 'Non-ASTRO' ? 'Transmit is digital' : val(node, 'Repeater Access') !== 'True' ? 'Repeater Access is off' : null;
    if (f === 'Scan\\Automatic Scan' && isSpecial(val(node, 'Scan\\Scan List Selection'))) return 'No scan list selected'; if (/Mixed Vote Scan Tx/.test(f) && val(node, 'Scan\\Mixed Vote Scan Enable') !== 'True') return 'Mixed Vote Scan is off';
    if (/^RSSI Display/.test(f) && val(node, 'Conventional RSSI Display') !== 'True') return 'Conventional RSSI Display is off'; if (/^(DTMF Timing|Auto Access)/.test(f) && !/List|Unlimited/.test(val(node, 'Phone Operation'))) return 'Phone Operation is off';
    if (/^(XL |Key ID|Proper Code|DES-XL|Scan Select)/.test(f) && rx === 'ASTRO') return DIG;
  }
  if (rec === R.TP) {
    const p25 = val(node, 'System Info\\Protocol Type') === 'ASTRO 25', sys = cp.node(R.TS, val(node, 'System Info\\System')), cov = sys ? val(sys, 'Coverage Type') : '';
    if (/^Type II/.test(f) || f === 'Status Message\\Message Enable') return p25 ? 'System is ASTRO 25, not Type II' : null; if (/Tx Voice \/ Signal Type|AG Voice/.test(f) && p25) return 'System is ASTRO 25, always digital';
    if (/^(TG|AG) WACN|RAS WACN/.test(f) && !/Inter-WACN/.test(cov)) return 'System does not roam between WACNs'; if (/^(TG|AG) System ID/.test(f) && !/WACN/.test(cov)) return 'System does not roam between systems';
    if (el !== node && /Failsoft/.test(f) && f !== 'Talkgroup Failsoft') { if (val(el, 'Talkgroup Failsoft') !== 'True') return 'Talkgroup Failsoft is off'; if (/^Secondary/.test(f) && val(el, 'TG Secondary Failsoft') !== 'True') return 'Secondary failsoft is off'; }
    if (el !== node && f === 'Key Select' && val(el, 'Secure / Clear Strapping') === 'Clear') return 'Talkgroup is strapped clear'; if (f === 'Scan\\Automatic Scan' && isSpecial(val(node, 'Scan\\Scan List Selection'))) return 'No scan list selected';
    if (/^Emergency/.test(f) && isSpecial(val(node, 'Trunking Emergency Profile Selection'))) return 'No emergency profile selected';
    if (/^(AG|Talkgroup Failsoft\\A)/.test(f) && /None/.test(val(node, 'Announcement Group'))) return 'No announcement group'; if (f === 'Private Call Operation' && val(node, 'Private Call Type') === 'Disabled') return 'Private Call Type is disabled';
  }
  if (rec === R.CS) { const t = val(node, 'System Type'); if (/^(MDC|System Group)/.test(f) && t !== 'MDC' && !/ID/.test(f)) return `System type is ${t}`; if (/^(Data Profile|Dynamic Regrouping|Text Messaging)/.test(f) && t !== 'ASTRO') return `System type is ${t}`; }
  if (rec === R.TS) { const t = val(node, 'System Type'); if (/Type II/.test(f) && t !== 'Type II') return 'System is ASTRO 25'; if (/Connect Tone/.test(f) && t !== 'Type II') return 'Only for Type II systems'; if (/WACN/.test(f) && t === 'Type II') return 'Only for ASTRO 25 systems'; }
  if (rec === R.SL && el === node) {
    const t = val(node, 'Scan Type'); if (/Trunking System\\Record/.test(f)) return t === 'Priority Monitor' ? null : 'Only for Priority Monitor lists'; if (/Dynamic Priority|Designated Data/.test(f)) return t !== 'Conventional' ? 'Only for Conventional lists' : f === 'Designated Data Member' && val(node, 'Designated Data Rx / Tx Type') !== 'Fixed' ? 'Type is not Fixed' : null;
    if (/Priority (1|2) - Type/.test(f)) return ['Conventional', 'Priority Monitor', 'Intelligent Priority'].includes(t) ? null : `Not used by ${t}`; const m = /Priority Member (\d)/.exec(f); if (m) return /Selected|Disabled/.test(val(node, `Priority Assignment\\Priority ${m[1]} - Type`)) ? `Priority ${m[1]} type does not use a member` : null;
    if (f === 'Designated Voice Tx Member') return val(node, 'Designated Voice Tx Member Type') === 'Fixed' ? null : 'Voice Tx member type is not Fixed'; if (/^(Voting|Tx Steering|Display Strongest)/.test(f)) return t === 'Voting Scan' ? null : 'Only for Voting Scan lists'; if (f === 'Non-Priority Members' && t === 'Voting Scan') return 'Not used by Voting Scan';
  }
  if (rec === R.Z) {
    if (el !== node) { const c = val(el, 'Channel Type') === 'Cnv'; if (f === 'Conventional Frequency Option' && !c) return 'Channel is trunked'; if (f === 'Trunking Talkgroup' && c) return 'Channel is conventional'; if (f === 'Fallback Channel' && isSpecial(val(el, 'Fallback Zone'))) return 'No fallback zone'; if (val(node, 'Dynamic Zone Enable') === 'True') return 'Zone is dynamic'; }
    else { if (f === 'Dynamic Zone Enable' && (val(node, 'Protected Zone') === 'True' || val(node, 'FPP Enable') === 'True')) return 'Turn off Protected Zone and FPP first'; if (f === 'FPP Enable' && val(node, 'Dynamic Zone Enable') === 'True') return 'Zone is dynamic'; }
  }
  if (rec === R.AC && el !== node) { const a = val(el, 'Action ID'); if (/^(Zone|Channel)$/.test(f) && a !== 'Mode') return 'Action is not Mode'; if (/^Alert (Interval|Audio)/.test(f) && a !== 'Voice Announcement') return 'Action is not Voice Announcement'; if (f === 'Text Message' && a !== 'Text Message') return 'Action is not Text Message'; if (f === 'Transmit Power Level' && a !== 'Transmit Power Level') return 'Action is not Transmit Power Level'; if (f === 'Index' && !/^Direct/.test(a)) return 'Only for status and message actions'; if (/^Mute Site/.test(f) && a !== 'Mute Site Selectable Alert') return 'Action is not Mute Site Selectable Alert'; }
  return null;
}
