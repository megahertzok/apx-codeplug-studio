// Ties RadioReference county names to Census county boundaries, and filters rows by county, category and department.
import { decodeArcs, ringOf, area, centroid, dist } from './geom.js';
export const flat = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/^st\.? /, 'saint ').replace(/^ste\.? /, 'sainte ').replace(/[^a-z]/g, '');
const bare = s => flat(String(s).replace(/\b(County|Co\.?|Parish|Borough|Census Area|Municipality|Municipio|City and Borough|Planning Region)\s*$/i, ''));
export function matcher(list) { const ex = new Map(), b = new Map(); for (const [f, n] of list) { ex.set(flat(n), f); const k = bare(n); if (!b.has(k) || /County$/i.test(n)) b.set(k, f); } return n => ex.get(flat(n)) ?? b.get(bare(n)) ?? null; }
// Which state do these county names belong to? hint: the file name, for lists too short to be sure.
export function detectState(counties, names, hint, states) { const cs = [...new Set(counties)].filter(c => c && !/^(statewide|imported|nationwide|multi)/i.test(c)); const h = flat(hint ?? ''); const sc = Object.entries(names).map(([s, l]) => { const m = matcher(l), n = cs.filter(c => m(c)).length, full = states.find(x => x.s === s)?.n ?? ''; return { s, n, hint: h.includes(flat(full)) }; }).sort((a, b) => b.n - a.n || b.hint - a.hint); const top = sc[0]; if (!top?.n) return { state: null, sure: false, total: cs.length, matched: 0 }; const tie = sc.filter(x => x.n === top.n); const best = tie.find(x => x.hint) ?? top; return { state: best.s, sure: tie.length === 1 || best.hint, total: cs.length, matched: best.n }; }
export const OFF = /^(Business|Railroad|Media|Data|Deprecated|Other|Aircraft|Retail)$/i, SAFETY = /^(Law|Fire|EMS|Multi|Emergency|Interop|Hospital|Corrections)/i;
export const count = (l, f) => { const m = new Map(); for (const x of l) m.set(f(x), (m.get(f(x)) ?? 0) + 1); return m; };
// f: {counties: Set of names left out, tags: Set left out, depts: Set left out, analog, digital}
export const keep = (e, f) => !f.counties.has(e.county) && !f.tags.has(e.tag) && !f.depts.has(e.agency) && (e.digital ? f.digital : f.analog);
// A talkgroup category like "Creek County" or "Tulsa County Rural Fire" belongs to that county.
export function countyOfCategory(cat, counties) { const m = /^(.+?)\s+(County|Parish|Borough)\b/i.exec(cat ?? ''); if (!m) return null; const k = flat(m[1]); return counties.find(c => bare(c) === k) ?? null; }
export function centers(t) { const arcs = decodeArcs(t); return new Map(t.c.map(c => [c.f, centroid(c.p.map(r => ringOf(r, arcs)).sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)))[0])])); }
export const nearest = (fips, at, home, n) => { const h = at.get(home); return h ? [...fips].sort((a, b) => dist(at.get(a), h) - dist(at.get(b), h)).slice(0, n) : [...fips].slice(0, n); };
