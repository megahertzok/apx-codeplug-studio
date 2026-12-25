// Model numbers, bands, carried options and the FLASHcode reader.
// Table and decoding method: FLASHlab by K4YT3X, MIT licence. https://github.com/k4yt3x/flashlab
// This reads a code. It deliberately has no way to write one.
let T = null;
export const setRadios = t => { T = t; };
export const release = () => T.release;
export const MODELS = () => T.models.map(([model, family, tier, band, refresh, carries]) => ({ model, family, tier, band, refresh: !!refresh, carries, mobile: !model.startsWith('H') }));
export const lookup = m => MODELS().find(x => x.model === String(m).trim().toUpperCase()) ?? null;
const ALPHA = '0123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz#(+$)&%';
const ds = v => { let s = 0; for (; v > 0; v = Math.floor(v / 10)) s += v % 10; return s; };
const check = (c, w) => (10 - c.slice(0, w).reduce((t, v, i) => t + ds(i % 2 ? v : v * 2), 0) % 10) % 10;
export function readFlash(text) {
  const ch = [...text].filter(c => c !== '-' && !/\s/.test(c)), n = ch.length;
  if (![12, 13, 24, 25].includes(n)) throw new Error(`A FLASHcode has 12 or 24 characters plus a check digit. This has ${n}.`);
  const at = n % 2 ? 12 : -1, w = n > 13 ? 24 : 12, code = Array(24).fill(0); let stated = null;
  ch.forEach((c, i) => { const v = ALPHA.indexOf(c); if (v < 0) throw new Error(`"${c}" is never used in a FLASHcode.`); if (i === at) stated = v; else code[at < 0 || i < at ? i : i - 1] = v; });
  const expected = check(code, w); return { code, note: stated !== null && stated !== expected ? `The check digit is ${stated} but should be ${expected}, so a character may be wrong.` : null };
}
const admits = (g, m) => g.every(a => { const neg = a[0] === '!', k = neg ? a.slice(1) : a; const v = { mobile: m.mobile, portable: !m.mobile, is8500hp: /^M37TXS9PW1[AC]N$/.test(m.model), singleband8900: m.model[3] === 'V', refresh: m.refresh }[k]; return neg ? !v : v; });
export function optionsFor(m, flash) { // options this radio family can carry, with on: true/false/null
  const carried = new Set(T.carried[m.carries]);
  return T.options.filter(o => carried.has(o.p) && admits(o.g, m)).map(o => ({ part: o.p, name: o.n, requires: o.rq, on: flash ? ((flash[o.c] >> o.l) & ((1 << o.w) - 1)) === o.v : null }));
}
export const BANDS = [ // Motorola CPS help, frequency band sections
  { id: 'VHF', name: 'VHF', lo: 136, hi: 174 }, { id: 'UHF1', name: 'UHF R1', lo: 380, hi: 470 }, { id: 'UHF2', name: 'UHF R2', lo: 450, hi: 520 },
  { id: '78', name: '700/800', lo: 762, hi: 870 }, { id: '900', name: '900', lo: 896, hi: 941 }];
export function bandsFor(m, opts) {
  const b = { VHF: ['VHF'], 'UHF 1': ['UHF1'], 'UHF 2': ['UHF2'], UHF: ['UHF1', 'UHF2'], '7/800': ['78'], '900': ['900'], '8/900': ['78', '900'] }[m.band];
  if (b) return b;
  if (opts?.some(o => o.on)) { const s = new Set(); for (const o of opts) if (o.on) { if (/^VHF/.test(o.name)) s.add('VHF'); if (/UHF (R1|Range 1)/.test(o.name)) s.add('UHF1'); if (/UHF (R2|Range 2)/.test(o.name)) s.add('UHF2'); if (/7\/800/.test(o.name)) s.add('78'); if (/900 ?MHz/.test(o.name)) s.add('900'); } if (s.size) return [...s]; }
  return ['VHF', 'UHF1', 'UHF2', '78'];
}
export const inBands = (f, bands) => BANDS.some(b => bands.includes(b.id) && f >= b.lo && f <= b.hi);
// codeplug feature -> option name in the table
export const FEATURES = { trunk25: /^ASTRO 25 9600/, astro: /^ASTRO Digital/, geofence: /^Mission Critical Geofence/, gps: /^GPS/, voting: /^Conventional Voting/, wifi: /^Wi-Fi/, tdma: /^TDMA/, tone: /^Tone Signaling/, pa: /^Personnel/, smartconnect: /^SmartConnect$/ };
// Channels, from Motorola data sheets: [standard, most with an enhancement package (Infinity when the sheet gives no number)].
// A third entry is a second figure from another Motorola sheet for the same radio.
const CHANNELS = { 'APX 8000': m => m.tier === 'Model 1.5' ? [1200] : [3000], 'APX NEXT': () => [3000], 'APX 8500': () => [3000], 'APX 7000': () => [2000, null, 3000], 'APX 7000XE': m => m.tier === 'Model 1.5' ? [1200] : [2000], 'APX 7500': () => [1250, null, 2000], 'APX 6500': () => [1000, 3000], 'APX 6000': m => /^Model 1\.5/.test(m.tier) ? [96, Infinity] : [1000, Infinity], 'APX 2500': () => [512, 1000], 'APX 4000': () => [512], 'APX 3000': () => [512, null, 1000], 'APX 1000': () => [512], 'APX 900': () => [512] };
export function channelCap() { if (profile.maxChannels) return { max: profile.maxChannels, src: 'set', note: '' }; const m = profile.model, c = m && CHANNELS[m.family]?.(m); if (!c) return null; const n = x => x.toLocaleString('en-US'), [std, more, other] = c;
  return { max: std, more: more ?? other ?? null, src: 'sheet', note: other ? `Motorola's own sheets disagree, giving ${n(std)} or ${n(other)}. Read Maximum Channels in CPS and enter it on the radio page.` : more === Infinity ? `Standard for this ${m.family}. An enhancement package raises it.` : more ? `Standard for the ${m.family}. An enhancement package raises it to ${n(more)}.` : '' }; }
export const profile = { model: null, flash: null, bands: null, maxChannels: 0 };
export function feature(id) { // true on, false off or unavailable, null unknown
  if (!profile.model) return null; const o = optionsFor(profile.model, profile.flash).find(x => FEATURES[id].test(x.name));
  return o ? o.on : false;
}
export const activeBands = () => profile.bands ?? (profile.model ? bandsFor(profile.model, optionsFor(profile.model, profile.flash)) : BANDS.map(b => b.id));
