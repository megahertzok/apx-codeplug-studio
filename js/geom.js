// Geometry helpers. Points are [lat, lon] in degrees.
export const M = 111320;
export const xy = (p, lat0) => [p[1] * M * Math.cos(lat0 * Math.PI / 180), p[0] * 110950];
export const dist = (a, b) => { const k = Math.cos((a[0] + b[0]) / 2 * Math.PI / 180); return Math.hypot((a[1] - b[1]) * M * k, (a[0] - b[0]) * 110950); };
export function inPoly(p, r) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][0] > p[0]) !== (r[j][0] > p[0]) && p[1] < (r[j][1] - r[i][1]) * (p[0] - r[i][0]) / (r[j][0] - r[i][0]) + r[i][1]) c = !c; return c; }
export function segDist(p, a, b) { const l = p[0], P = xy(p, l), A = xy(a, l), B = xy(b, l), dx = B[0] - A[0], dy = B[1] - A[1], d = dx * dx + dy * dy; const t = d ? Math.max(0, Math.min(1, ((P[0] - A[0]) * dx + (P[1] - A[1]) * dy) / d)) : 0; return Math.hypot(P[0] - A[0] - t * dx, P[1] - A[1] - t * dy); }
export const edgeDist = (p, r) => { let m = Infinity; for (let i = 0; i < r.length; i++) m = Math.min(m, segDist(p, r[i], r[(i + 1) % r.length])); return m; };
export function area(r) { let s = 0; const l = r[0][0]; for (let i = 0; i < r.length; i++) { const a = xy(r[i], l), b = xy(r[(i + 1) % r.length], l); s += a[0] * b[1] - b[0] * a[1]; } return s / 2; }
export function centroid(r) { let x = 0, y = 0, a = 0; const o = r[0]; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; const c = (p[1] - o[1]) * (q[0] - o[0]) - (q[1] - o[1]) * (p[0] - o[0]); a += c; x += (p[1] + q[1] - 2 * o[1]) * c; y += (p[0] + q[0] - 2 * o[0]) * c; } if (Math.abs(a) < 1e-14) return o; return [o[0] + y / (3 * a), o[1] + x / (3 * a)]; }
export function polyValid(r) { const n = r.length, o = (a, b, c) => Math.sign((b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1])); for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) { if (!i && j === n - 1) continue; const a = r[i], b = r[i + 1], c = r[j], d = r[(j + 1) % n]; if (o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0) return false; } return true; }
export function simplify(pts, tol) { // Douglas-Peucker on an open line
  if (pts.length < 3 || !tol) return pts.slice(); const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1; const st = [[0, pts.length - 1]];
  while (st.length) { const [a, b] = st.pop(); let m = 0, k = -1; for (let i = a + 1; i < b; i++) { const d = segDist(pts[i], pts[a], pts[b]); if (d > m) { m = d; k = i; } } if (m > tol) { keep[k] = 1; st.push([a, k], [k, b]); } } return pts.filter((_, i) => keep[i]); }
export function fitRing(r, max = 99, base = 0) { if (r.length <= max && !base) return r; let far = 0, m = 0; r.forEach((p, i) => { const d = dist(p, r[0]); if (d > m) { m = d; far = i; } }); for (let t = base || 5; ; t *= 1.15) { const o = [...simplify(r.slice(0, far + 1), t).slice(0, -1), ...simplify([...r.slice(far), r[0]], t).slice(0, -1)]; if (o.length <= max || t > 1e6) return o; } }

// Counties for one state: {c:[{n,f,p:[[arc,...],...]}], a:[[x0,y0,dx,dy,...]]}. Borders are shared arcs, so
// simplifying an arc once keeps neighbours touching with no gaps and no overlaps.
export function decodeArcs(t) { return t.a.map(a => { let x = a[0], y = a[1]; const o = [[y / 1e5, x / 1e5]]; for (let i = 2; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; o.push([y / 1e5, x / 1e5]); } return o; }); }
export const ringOf = (ids, arcs) => { const o = []; for (const i of ids) { const a = i < 0 ? [...arcs[~i]].reverse() : arcs[i]; o.push(...a.slice(0, -1)); } return o; };
export function countyRings(t, pick, { max = 99, loose = 0 } = {}) { // -> [{name, fips, pts, islands}]
  const arcs = decodeArcs(t), tol = arcs.map(() => loose), memo = new Map(); const red = (i, x) => { const k = i + ':' + x; let v = memo.get(k); if (!v) memo.set(k, v = simplify(arcs[i], x)); return v; };
  const cs = t.c.filter(c => pick.has(c.f)).map(c => { const rs = c.p.map(ids => ({ ids, a: Math.abs(area(ringOf(ids, arcs))) })).sort((a, b) => b.a - a.a); return { c, ids: rs[0].ids.map(i => i < 0 ? ~i : i), raw: rs[0].ids, islands: rs.length - 1 }; });
  const count = (c, x) => c.ids.reduce((s, i) => s + red(i, Math.max(x, tol[i])).length - 1, 0);
  for (let pass = 0; pass < 3; pass++) for (const c of cs) { let x = loose; while (count(c, x) > max) x = x ? x * 1.15 : 15; for (const i of c.ids) tol[i] = Math.max(tol[i], x); }
  const out = arcs.map((_, i) => red(i, tol[i])); return cs.map(({ c, raw, ids, islands }) => { let pts = ringOf(raw, out), t = Math.max(...ids.map(i => tol[i])); if (pts.length < 3 || !polyValid(pts)) { const full = ringOf(raw, arcs); for (t = Math.max(loose, 20); t < 2e5; t *= 1.3) { pts = fitRing(full, max, t); if (pts.length > 2 && polyValid(pts)) break; } } return { name: c.n, fips: c.f, islands, pts, tol: t }; });
}
// Merge fences that share exact border points: cancel edges used twice and walk what is left.
export function mergeRings(rs) { const k = p => p[0].toFixed(7) + ',' + p[1].toFixed(7), e = new Map(); for (let r of rs) { if (area(r) < 0) r = [...r].reverse(); r.forEach((p, i) => { const q = r[(i + 1) % r.length], b = k(q) + '|' + k(p); if (e.has(b)) e.delete(b); else e.set(k(p) + '|' + k(q), [p, q]); }); }
  const nx = new Map(); for (const [p, q] of e.values()) { const l = nx.get(k(p)) ?? []; l.push(q); nx.set(k(p), l); } const loops = []; while (nx.size) { const s = nx.keys().next().value; let c = s; const o = []; for (;;) { const l = nx.get(c); if (!l) break; const q = l.pop(); if (!l.length) nx.delete(c); o.push(q); c = k(q); if (c === s) break; } if (o.length > 2) loops.push(o); } loops.sort((a, b) => Math.abs(area(b)) - Math.abs(area(a))); return { ring: loops[0], extra: loops.length - 1 }; }
