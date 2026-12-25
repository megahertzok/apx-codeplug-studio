// Everything remembered between visits goes through here, and nothing is written until the user says yes.
const mem = new Map(); let ok = false; try { ok = localStorage.getItem('apx.ok') === 'yes'; } catch { /* storage blocked */ }
export const consent = { given: () => ok, asked: () => { try { return ok || sessionStorage.getItem('apx.ok') === 'no'; } catch { return true; } },
  yes() { ok = true; try { localStorage.setItem('apx.ok', 'yes'); for (const [k, v] of mem) localStorage.setItem('apx.' + k, JSON.stringify(v)); } catch { ok = false; } return ok; }, no() { try { sessionStorage.setItem('apx.ok', 'no'); } catch { /* fine */ } },
  async forget() { ok = false; try { for (const k of Object.keys(localStorage)) if (k.startsWith('apx.')) localStorage.removeItem(k); for (const n of ['apx-radios', 'apx-help']) await new Promise(r => { const q = indexedDB.deleteDatabase(n); q.onsuccess = q.onerror = q.onblocked = () => r(); }); } catch { /* storage blocked */ } } };
export const store = { get(k, d) { if (mem.has(k)) return mem.get(k); if (!ok) return d; try { return JSON.parse(localStorage.getItem('apx.' + k)) ?? d; } catch { return d; } }, set(k, v) { mem.set(k, v); if (ok) try { localStorage.setItem('apx.' + k, JSON.stringify(v)); } catch { /* full or blocked */ } } };

// Saved radios: one entry per codeplug alias, with the last few versions, compressed.
const db = (mode, fn) => new Promise((yes, no) => { const q = indexedDB.open('apx-radios', 1); q.onupgradeneeded = () => q.result.createObjectStore('r', { keyPath: 'id' }); q.onerror = () => no(q.error); q.onsuccess = () => { const t = q.result.transaction('r', mode), r = fn(t.objectStore('r')); t.oncomplete = () => { yes(r?.result); q.result.close(); }; t.onerror = t.onabort = () => { no(t.error); q.result.close(); }; }; });
const zip = async t => new Response(new Blob([t]).stream().pipeThrough(new CompressionStream('gzip'))).blob(); const unzip = async b => new Response(b.stream().pipeThrough(new DecompressionStream('gzip'))).text();
const hash = t => { let h = t.length; for (let i = 0; i < t.length; i += 7) h = (h * 31 + t.charCodeAt(i)) >>> 0; return h; };
export const radios = {
  async list() { if (!ok) return []; try { return (await db('readonly', s => s.getAll())).sort((a, b) => b.versions[0].at - a.versions[0].at); } catch { return []; } },
  get: id => db('readonly', s => s.get(id)), put: e => db('readwrite', s => s.put(e)), remove: id => db('readwrite', s => s.delete(id)),
  async save(id, info, original, extra) { if (!ok) return null; const e = await this.get(id) ?? { id, alias: '', versions: [] }; Object.assign(e, info); const k = hash(original); let v = e.versions.find(x => x.k === k); if (!v) { v = { k, orig: await zip(original), cur: null }; e.versions.unshift(v); e.versions.length = Math.min(e.versions.length, 5); } else e.versions = [v, ...e.versions.filter(x => x !== v)]; Object.assign(v, extra, { at: Date.now() }); await this.put(e); return k; },
  async edits(id, original, text) { if (!ok) return; const e = await this.get(id), v = e?.versions.find(x => x.k === hash(original)); if (!v) return; v.cur = text === original ? null : await zip(text); v.at = Date.now(); await this.put(e); },
  async open(v) { const orig = await unzip(v.orig); return { orig, cur: v.cur ? await unzip(v.cur) : orig }; } };
