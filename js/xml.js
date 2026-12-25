// Reads and writes the CPS XML export. Written so an untouched file comes back out byte for byte.
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const dec = s => s.indexOf('&') < 0 ? s : s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) =>
  e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? m);
const encT = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const encA = s => encT(s).replace(/"/g, '&quot;');

export function parseXML(src) {
  src = src.replace(/^\uFEFF/, '');
  const eol = src.includes('\r\n') ? '\r\n' : '\n';
  const m = /^\s*<\?xml[^>]*\?>/.exec(src);
  const decl = m ? m[0].trim() : '<?xml version="1.0" encoding="UTF-8"?>';
  let i = m ? m[0].length : 0;
  const stack = []; let root = null;
  const n = src.length;
  while (i < n) {
    const lt = src.indexOf('<', i);
    if (lt < 0) break;
    const top = stack[stack.length - 1];
    if (lt > i && top) { const t = src.slice(i, lt); if (t.trim() || (src[lt + 1] === '/' && !top.kids.length)) top.text = (top.text ?? '') + dec(t); }
    if (src.startsWith('<!--', lt)) { i = src.indexOf('-->', lt) + 3; if (i < 3) throw new Error('Unclosed comment in the XML.'); continue; }
    if (src.startsWith('<!', lt)) throw new Error('This XML has a DOCTYPE or CDATA block, which CPS exports never contain.');
    const gt = src.indexOf('>', lt);
    if (gt < 0) throw new Error('The XML ends in the middle of a tag. The file may be cut off.');
    let tag = src.slice(lt + 1, gt);
    i = gt + 1;
    if (tag[0] === '/') {
      const e = stack.pop();
      if (!e || e.tag !== tag.slice(1).trim()) throw new Error(`Mismatched tag </${tag.slice(1)}>.`);
      if (e.kids.length && e.text != null && !e.text.trim()) e.text = null;
      continue;
    }
    const self = tag.endsWith('/'); if (self) tag = tag.slice(0, -1);
    const sp = tag.search(/\s/), name = sp < 0 ? tag : tag.slice(0, sp), attrs = {};
    if (sp > 0) for (const a of tag.slice(sp).matchAll(/([\w:.-]+)\s*=\s*"([^"]*)"/g)) attrs[a[1]] = dec(a[2]);
    const el = { tag: name, attrs, kids: [], text: null };
    if (top) top.kids.push(el); else if (root) throw new Error('More than one top level element.'); else root = el;
    if (!self) stack.push(el);
  }
  if (stack.length) throw new Error(`The XML ends before <${stack[stack.length - 1].tag}> is closed. The file may be cut off.`);
  if (!root) throw new Error('No XML found in this file.');
  return { decl, eol, root };
}

function write(e, ind, out) {
  let s = ind + '<' + e.tag;
  for (const k in e.attrs) s += ` ${k}="${encA(e.attrs[k])}"`;
  if (e.kids.length) {
    out.push(s + '>');
    for (const c of e.kids) write(c, ind + '  ', out);
    out.push(`${ind}</${e.tag}>`);
  } else out.push(e.text == null || e.text === '' ? s + ' />' : `${s}>${encT(e.text)}</${e.tag}>`);
}
export function writeXML({ decl, eol, root }) {
  const out = [decl]; write(root, '', out);
  return out.join(eol);
}
export const clone = e => ({ tag: e.tag, attrs: { ...e.attrs }, kids: e.kids.map(clone), text: e.text });
