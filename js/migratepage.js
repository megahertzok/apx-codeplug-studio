// The "Move to another radio" page: pick the new radio, choose what goes, get a file and a checklist.
import { h, fill, sel, check, guard, toast, fmt, download } from './ui.js';
import { Codeplug, R, key } from './model.js';
import { BUNDLES, migrate, idsOf } from './migrate.js';
import { MODELS, lookup, readFlash, profile } from './radios.js';
import { dropZone } from './importer.js';
import { S, go, link } from './state.js';
import { store } from './store.js';
import { capacity } from './capacity.js';
import { inUse } from './features.js';
import { rank } from './tree.js';
import { validate } from './rules.js';
import { changes } from './preflight.js';

const list = (a, n = 12) => a.slice(0, n).join(', ') + (a.length > n ? ` and ${a.length - n} more` : '');
export function checklist(m) { // [phase, id, what to do, why]
  const r = m.rep, has = b => m.pick.includes(b), L = [], add = (p, id, t, d) => L.push({ p, id, t, d });
  add('Before you import', 'backup', `Read the ${m.family} in CPS and save that codeplug somewhere safe`, 'It is the only copy of how the radio came.');
  add('Before you import', 'cps', `Check that your CPS version supports the ${m.family}`, 'An older CPS will not know all of its fields.');
  if (!r.file) add('Before you import', 'file', 'Better: export the new radio to XML and run this again with that file', 'Without it this tool only knows the model limits in the CPS version 40 help, so expect more invalid fields.');
  if (has('core')) add('Before you import', 'keys', 'Load the system keys for your trunking systems', 'Without them CPS skips protected trunking fields and does not say so.');
  if (m.need.length) add('Before you import', 'flash', `Get these options on the new radio, or turn the features off: ${list(m.need)}`, 'Your codeplug uses them and the FLASHcode you entered does not have them.'); else if (!m.flash) add('Before you import', 'flash', 'Check that the new radio has the paid options you use', 'Enter its FLASHcode on the radio page and the checks page lists anything missing.');
  if (m.errors) add('Before you import', 'errors', `Clear the ${fmt(m.errors)} errors on the checks page`, 'These would show up as invalid fields in CPS.');
  if (m.over.length) add('Before you import', 'room', `Trim what does not fit: ${list(m.over)}`, 'The new radio holds less than the old one.');
  if (r.sameIds.length) add('Before you import', 'ids', `Get new radio IDs for ${list([...new Set(r.sameIds.map(x => x.key))])}`, 'They still have the old radio\'s ID. Two radios on one ID confuse the system, and emergencies show the wrong user.');
  else if (m.mode === 'replace') add('Before you import', 'ids', 'Take the old radio out of service before the new one goes on the air', 'They have the same radio IDs.');
  if (r.zones.length) add('Import into CPS', 'zones', `Delete the new radio's own zones: ${list(r.zones, 6)}`, 'CPS keeps at least one zone. Leave the last one, then delete it after the import.');
  add('Import into CPS', 'import', 'Save the file from the export page and import it into the new radio\'s codeplug', 'The export page lists which sections to tick.');
  add('Import into CPS', 'report', 'Read the import report, then the invalid field list', 'Click each invalid field and compare it with the old radio.');
  add('Import into CPS', 'compare', 'Export from CPS again and drop that file on the compare page', 'It shows anything CPS dropped, changed or doubled.');
  if (r.menu.length) add('Set by hand', 'menu', `Add these menu items back if the new radio offers them: ${list([...new Set(r.menu)], 30)}`, 'They were left out because the new radio\'s export does not list them, and one unsupported item makes CPS skip the whole menu list.');
  if (!has('controls') || !r.file) add('Set by hand', 'buttons', 'Set the buttons, switches and emergency button', 'The controls are different, so check every one.');
  if (!has('display') || !r.file) add('Set by hand', 'display', 'Set the display options', 'The screens are different.');
  if (has('secure') || r.masked) add('Set by hand', 'crypt', 'Load the encryption keys with your keyloader, and type any software keys again', 'CPS hides key values, so they cannot be moved.');
  if (!has('data')) add('Set by hand', 'data', 'Set up Wi-Fi, data profiles and text messaging', 'Copied systems have data turned off until you pick a profile that belongs to this radio.');
  if (r.fixed.length) add('Set by hand', 'fixed', `Look at the ${fmt(r.fixed.length)} values that were changed to fit`, 'They are listed below.');
  add('Test before you rely on it', 'talk', 'Talk both ways on each system and on your main conventional channels');
  if (has('emergency')) add('Test before you rely on it', 'emerg', 'Test the emergency button with your dispatch center, by arrangement', `On the ${m.family} a press can take longer to register.`);
  if (has('geo')) add('Test before you rely on it', 'geo', 'Cross at least one geofence and watch the zone change');
  if (has('profiles')) add('Test before you rely on it', 'audio', 'Listen to each radio profile, with and without your accessories');
  add('Test before you rely on it', 'scan', 'Turn on scan in a few zones and check that priority channels break in');
  if (/^APX (NEXT|N70)/.test(m.family)) add('Test before you rely on it', 'central', 'Decide whether CPS or RadioCentral manages this radio, and use only one', 'These models can be programmed by either.');
  return L; }
const text = m => [`Moving to the ${m.family}`, `From ${m.from}`, '', ...[...new Set(checklist(m).map(x => x.p))].flatMap(p => [p, ...checklist(m).filter(x => x.p === p).map(x => `[${m.done.includes(x.id) ? 'x' : ' '}] ${x.t}${x.d ? `\r\n      ${x.d}` : ''}`), '']), 'Changed to fit', ...m.rep.fixed.map(f => `  ${f.rec}, ${f.key}: ${f.f} from ${f.from} to ${f.to}. ${f.why}.`), '', 'Left behind', ...m.rep.dropped.map(d => `  ${d.rec}: ${d.f}. ${d.why}.`)].join('\r\n');

export function migratePage(root, ctx) {
  const saved = S.cp && store.get('move.' + S.cp.filename, null); if (saved && !ctx.again) { result(saved); return { refresh: () => result(saved) }; }
  const all = MODELS(), fams = [...new Set(all.map(m => m.family))]; const st = { src: S.cp, tgt: null, noFile: false, family: 'APX NEXT XN', model: '', flash: '', pick: new Set(BUNDLES.filter(b => b.on).map(b => b.id)), mode: '', ids: [] };
  const setSrc = cp => { st.src = cp; st.ids = cp ? idsOf(cp) : []; }; setSrc(S.cp); const read = async f => new Codeplug(await f.text(), f.name);
  const step = (t, ...b) => h('li', {}, h('h3', {}, t), ...b);
  function draw() {
    const ms = all.filter(m => m.family === st.family); if (!ms.some(m => m.model === st.model)) st.model = ms.length === 1 ? ms[0].model : '';
    fill(root, h('h1', {}, 'Move to another radio'), h('p', { class: 'lead' }, 'Take a codeplug you like and fit it to a different model. Settings the new radio does not have are left out, values outside its limits are corrected, and you get a checklist for the rest.'),
      h('ol', { class: 'cpsteps' },
        step('The radio you are moving from', st.src ? h('p', {}, h('b', {}, ctx.title(st.src)), `, ${st.src.filename}, ${fmt(st.src.nodes(R.Z).length)} zones`) : '', dropZone(st.src ? 'Use a different file' : 'Drop the old radio\'s CPS export here, or click to choose it', '.xml', async f => { setSrc(await read(f)); draw(); })),
        step('The radio you are moving to', h('div', { class: 'opts' }, h('label', { class: 'fld' }, 'Radio', sel(fams, st.family, v => { st.family = v; st.model = ''; draw(); })), h('label', { class: 'fld' }, 'Model number', sel([['', 'Choose a model number'], ...ms.map(m => [m.model, `${m.model}${m.tier ? `: ${m.tier}` : ''}`])], st.model, v => { st.model = v; })), h('label', { class: 'fld grow' }, 'Its FLASHcode, if you have it', h('input', { class: 'mono', value: st.flash, spellcheck: 'false', onchange: e => { st.flash = e.target.value.trim(); } })))),
        step('The new radio\'s own export', h('p', {}, 'This is what stops invalid fields. In CPS, read the new radio, choose Export to XML, and export every section. Your settings are then poured into the fields that radio really has.'), st.tgt ? h('p', {}, h('b', {}, st.tgt.filename), `, ${fmt(st.tgt.top.kids.length)} sections`) : '', dropZone(st.tgt ? 'Use a different file' : 'Drop the new radio\'s CPS export here, or click to choose it', '.xml', async f => { const t = await read(f); if (st.src && t.original === st.src.original) throw new Error('That is the same file as the old radio.'); st.tgt = t; st.noFile = false; draw(); }), st.tgt ? '' : check('I do not have it yet. Use the known limits for this model instead', st.noFile, v => { st.noFile = v; draw(); })),
        step('What to bring', h('div', { class: 'mv' }, BUNDLES.map(b => { const off = b.needsFile && !st.tgt, have = !st.src || b.recs.some(r => st.src.rec(r)); return h('label', { class: 'mvr' + (off || !have ? ' dim' : '') }, h('input', { type: 'checkbox', checked: st.pick.has(b.id) && !off && have, disabled: b.id === 'core' || off || !have, onchange: e => { e.target.checked ? st.pick.add(b.id) : st.pick.delete(b.id); } }), h('span', {}, h('b', {}, b.name), h('small', {}, !have ? 'Not in the old radio\'s file.' : off ? `${b.note} Needs the new radio's export.` : b.note))); }))),
        step('Radio IDs', !st.ids.length ? h('p', {}, 'No radio IDs found in the old codeplug.') : [h('p', {}, 'Every radio on a system needs its own ID. Which is it?'), h('label', { class: 'mvr' }, h('input', { type: 'radio', name: 'idm', checked: st.mode === 'replace', onchange: () => { st.mode = 'replace'; draw(); } }), h('span', {}, h('b', {}, 'The new radio replaces the old one'), h('small', {}, 'Keep the same IDs. Do not run both radios at once.'))), h('label', { class: 'mvr' }, h('input', { type: 'radio', name: 'idm', checked: st.mode === 'both', onchange: () => { st.mode = 'both'; draw(); } }), h('span', {}, h('b', {}, 'I am keeping both'), h('small', {}, 'Enter the IDs your system administrators gave you for the new radio.'))),
          st.mode === 'both' ? h('div', { class: 'mvids' }, st.ids.map(x => h('label', { class: 'fld' }, `${x.key}, ${x.f.replace(/ \(hex\)$/, '')}${/hex/.test(x.f) ? ' in hex' : ''}`, h('input', { value: x.now, placeholder: `Old radio: ${x.old}`, spellcheck: 'false', onchange: e => { x.now = e.target.value.trim(); } })))) : ''])),
      h('button', { type: 'button', class: 'pri big', onclick: guard(run) }, 'Make the new codeplug')); }
  async function run() {
    if (!st.src) throw new Error('Add the old radio\'s export first.'); if (!st.tgt && !st.noFile) throw new Error('Add the new radio\'s export, or tick the box that says you do not have it yet.'); if (st.ids.length && !st.mode) throw new Error('Choose what to do about radio IDs.'); if (S.cp && S.cp !== st.src && S.cp.undoStack.length && !confirm('Replace the open codeplug? Changes you have not exported will be lost.')) return;
    const fl = st.flash ? readFlash(st.flash) : null, m = st.model ? lookup(st.model) : all.find(x => x.family === st.family), from = `${ctx.title(st.src)}, ${st.src.filename}`; const pick = new Set([...st.pick].filter(id => st.tgt || !BUNDLES.find(b => b.id === id).needsFile));
    const name = `${ctx.title(st.src).replace(/\.xml$/i, '').replace(/\s*-?\s*APX.*$/i, '').replace(/[^\w -]/g, '').trim() || 'codeplug'}-${st.family.replace(/ /g, '-')}.xml`; const { cp, rep } = migrate(st.src, st.tgt, { family: st.family, pick, ids: st.mode === 'both' ? st.ids : [], both: st.mode === 'both', filename: name });
    ctx.radio(m, fl, st.flash); ctx.open(cp); const iss = validate(cp), was = new Set(); const mig = { from, family: st.family, flash: !!fl, pick: [...pick], mode: st.mode, rep, errors: iss.filter(i => i.sev === 'error').length, over: capacity(cp).filter(x => x.max && x.n > x.max).map(x => `${x.name.toLowerCase()} (${fmt(x.n)} of ${fmt(x.max)})`), need: inUse(cp, was).map(o => o.name), done: [] };
    store.set('move.' + cp.filename, mig); ctx.again = false; result(mig); ctx.nav(); scrollTo(0, 0); toast(`New codeplug made for the ${st.family}. It is open now.`); }
  function result(m) {
    const L = checklist(m), put = () => store.set('move.' + S.cp.filename, m), left = h('span', {}), count = () => { left.textContent = `${L.filter(x => m.done.includes(x.id)).length} of ${L.length} done`; }; count(); const by = (a, f) => { const g = new Map(); for (const x of a) (g.get(f(x)) ?? g.set(f(x), []).get(f(x))).push(x); return [...g].sort((x, y) => rank(x[0]) - rank(y[0])); };
    const r = m.rep, sent = changes(S.cp).filter(c => c.kind !== 'removed').length;
    fill(root, h('h1', {}, `Moving to the ${m.family}`), h('p', { class: 'lead' }, `From ${m.from}. ${fmt(sent)} records are ready to import.${r.file ? '' : ' Made without the new radio\'s export, from known model limits only.'}`),
      h('div', { class: 'row' }, h('a', { class: 'btn pri', href: '#export' }, 'Go to export'), m.errors ? h('a', { class: 'btn', href: '#checks' }, `${fmt(m.errors)} errors to clear`) : '', h('button', { type: 'button', onclick: () => download(`checklist-${m.family.replace(/ /g, '-')}.txt`, text(m), 'text/plain') }, 'Save checklist'), h('button', { type: 'button', onclick: () => { ctx.again = true; migratePage(root, ctx); } }, 'Start another')),
      h('h2', { class: 'mvh' }, 'Checklist ', left), [...new Set(L.map(x => x.p))].map(p => h('section', { class: 'mvs' }, h('h3', {}, p), L.filter(x => x.p === p).map(x => h('label', { class: 'mvr' }, h('input', { type: 'checkbox', checked: m.done.includes(x.id), onchange: e => { m.done = e.target.checked ? [...m.done, x.id] : m.done.filter(i => i !== x.id); put(); count(); } }), h('span', {}, h('b', {}, x.t), x.d ? h('small', {}, x.d) : ''))))),
      h('h2', { class: 'mvh' }, 'What was changed'), r.fixed.length ? h('details', { class: 'opts2', open: r.fixed.length < 15 }, h('summary', {}, `${fmt(r.fixed.length)} values changed to fit`), h('div', { class: 'scroll cats' }, r.fixed.map(f => h('div', {}, h('a', { href: link('rec', f.rec, f.key, 'f:' + f.f) }, `${f.rec}, ${f.f}`), ` from ${f.from || 'blank'} to ${f.to}. ${f.why}.`)))) : h('p', {}, 'No values were outside the new radio\'s known limits.'),
      r.dropped.length ? h('details', { class: 'opts2' }, h('summary', {}, `${fmt(r.dropped.length)} settings left behind`), h('div', { class: 'scroll cats' }, by(r.dropped, d => d.rec).map(([rec, D]) => h('div', {}, h('b', {}, rec), ': ', D.map(d => d.f).join(', '), '. ', [...new Set(D.map(d => d.why))].join('. '), '.')))) : '',
      r.absent.length ? h('details', { class: 'opts2' }, h('summary', {}, `${r.absent.length} sections not in the new radio's export`), h('p', {}, `${r.absent.join(', ')}. Either the radio does not have them or they were not ticked when you exported. If you did not tick them, export again and start over.`)) : '',
      r.plain.length ? h('p', { class: 'mut' }, `The new radio had no record to copy the shape of in: ${r.plain.join(', ')}. Those went over exactly as the old radio had them, so look there first if CPS complains.`) : '', r.left.length ? h('p', { class: 'mut' }, `The new radio's own records were kept alongside yours in: ${r.left.map(x => x[0]).join(', ')}. Delete them in CPS if you do not want them.`) : '', r.masked ? h('p', { class: 'mut' }, `${fmt(r.masked)} hidden values, such as software keys, were skipped.`) : ''); }
  draw(); return { refresh: () => {} };
}
