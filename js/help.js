// Optional: read the CPS help file the user already has. It stays in this browser and is never uploaded or shipped here.
import { nz } from './state.js';
let map = null; const DB = 'apx-help';
const idb = fn => new Promise((ok, no) => { const q = indexedDB.open(DB, 1); q.onupgradeneeded = () => q.result.createObjectStore('h'); q.onerror = () => no(q.error); q.onsuccess = () => { const t = q.result.transaction('h', 'readwrite'), r = fn(t.objectStore('h')); t.oncomplete = () => { ok(r?.result); q.result.close(); }; t.onerror = () => no(t.error); }; });
export async function restoreHelp() { try { const d = await idb(s => s.get('m')); if (d) map = new Map(d); } catch { /* storage blocked */ } return !!map; }
export async function loadHelp(file) { const d = new DOMParser().parseFromString(await file.text(), 'text/html'), m = new Map(); for (const x of d.querySelectorAll('main')) { const t = x.querySelector('h1')?.textContent.trim(); if (!t) continue; const p = []; for (const e of x.querySelectorAll('p,dt,dd,.notetext,li,td')) { if (e.tagName !== 'P' && e.querySelector('p,li')) continue; const s = e.textContent.replace(/\s+/g, ' ').trim(); if (s) p.push(s); } const k = nz(t); if (p.length && !m.has(k)) m.set(k, p.slice(0, 24)); } if (m.size < 50) throw new Error('That does not look like the CPS help file. In the CPS help folder, pick index.html.'); map = m; try { await idb(s => s.put([...m], 'm')); } catch { /* storage blocked */ } return m.size; }
export async function forgetHelp() { map = null; try { await idb(s => s.delete('m')); } catch { /* storage blocked */ } }
export const hasHelp = () => map?.size ?? 0;
export function helpFor(f) { const p = map?.get(nz(f)); return p ? p.map(t => { const e = document.createElement('p'); e.textContent = t; return e; }) : null; }
