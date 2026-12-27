'use strict';
const T = () => TEXT[lang];
let folder = null, choices = [], result = null, message = null, running = 0, checkedWords = '';
const unpack = (kind) => async (b) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream(kind))).arrayBuffer());
const tools = { inflate: unpack('deflate'), inflateRaw: unpack('deflate-raw') };
const lines = (id) => $(id).value.split('\n').map((x) => x.trim()).filter(Boolean);

// ---------- check ----------

async function open(files) { // files: [{ path, read }]
  result = null; choices = []; folder = null;
  if (!files.length) { message = ['none']; render(); return; }
  const roots = Check.roots(files), top = files[0].path.split('/')[0] + '/';
  if (roots.length > 1) { choices = roots.map((root) => ({ files, root })); message = null; render(); $('choices').querySelector('button').focus(); return; }
  await check({ files, root: roots[0] ?? (files.every((f) => f.path.startsWith(top)) ? top : '') });
}
async function check(what) {
  const mine = ++running;
  folder = what; choices = []; result = null; checkedWords = $('words').value;
  let last = 0;
  const progress = async (n, m) => {
    if (mine !== running) throw new Error('stopped');
    if (performance.now() - last < 100) return;
    message = ['busy', { n, m }]; renderStatus();
    await new Promise((r) => setTimeout(r)); // lets the screen update
    last = performance.now();
  };
  message = ['opening']; render();
  try {
    const r = await Check.run(what.files, { root: what.root, words: lines('words'), tools, progress });
    if (mine !== running) return;
    result = r; message = null;
  } catch { if (mine !== running) return; message = ['failed']; }
  render();
  if (result) $('verdict').focus();
}
const stop = () => { running++; folder = null; result = null; choices = []; message = null; };

// ---------- screen ----------

const shown = () => result.findings.filter((f) => !Check.allowed(f, lines('ok')));
let said = false;
function renderStatus() { // leaves a message of the updater alone until there is one of our own
  if (message || said) $('status').textContent = message ? t(message[0], message[1]) : '';
  said = !!message;
}
function render() {
  renderStatus();
  $('start').hidden = !!(result || choices.length);
  $('choose').hidden = !choices.length;
  $('banner').hidden = !result;
  $('again').hidden = !folder;
  $('clear').hidden = !(folder || choices.length);
  $('choices').replaceChildren(...choices.map((c) => el('button', { type: 'button', onclick: () => check(c) }, c.root.replace(/\/$/, '') || '.')));
  if (!result) { $('findings').replaceChildren(); return; }
  const list = shown(), { stats } = result, n = list.filter((f) => f.level === 'stop').length, m = list.length - n, full = stats.history === 'full';
  $('verdict').textContent = t(n ? 'stop' : m ? 'check' : full ? 'clean' : 'partly');
  $('banner').className = n ? 'stop' : m || !full ? 'check' : 'clean';
  $('summary').textContent = n ? (n === 1 ? t('stopText1') : t('stopText', { n })) + (m ? ' ' + t('andCheck', { n: m }) : '') : m ? (m === 1 ? t('checkText1') : t('checkText', { n: m })) : t('cleanText');
  const [head, history, ignored] = TEXT.checked(T(), stats), hidden = result.findings.length - list.length;
  $('stats').replaceChildren(el('li', {}, head), el('li', { className: full ? '' : 'warn' }, history), ...(ignored ? [el('li', {}, ignored)] : []), ...(hidden ? [el('li', {}, t('hidden', { n: hidden }))] : []));
  $('save').disabled = !list.length;
  const groups = Map.groupBy ? Map.groupBy(list, (f) => f.rule) : list.reduce((g, f) => g.set(f.rule, [...(g.get(f.rule) || []), f]), new Map());
  $('findings').replaceChildren(...[...groups].map(([rule, items]) => group(rule, items)));
}
function group(rule, items) {
  const [title, why, fix, link] = T().rules[rule], level = items[0].level;
  const help = el('details', {}, el('summary', {}, t('fix')), el('p', {}, fix));
  if (link) help.append(el('p', {}, el('a', { href: link, target: '_blank', rel: 'noreferrer' }, link.replace('https://', ''))));
  return el('section', { className: 'group ' + level },
    el('h3', {}, el('span', { className: 'tag' }, T().levels[level]), title), el('p', { className: 'dim' }, why), help,
    el('ul', {}, ...items.map((f) => el('li', {},
      el('div', { className: 'what' }, el('strong', {}, f.shown), f.note ? ` (${T().notes[f.note]})` : '', el('span', { className: 'state' }, TEXT.state(T(), f))),
      el('div', { className: 'where' }, ...f.places.slice(0, 5).map((p) => el('div', {}, TEXT.place(T(), p))), ...(f.places.length > 5 ? [el('div', { className: 'dim' }, t('more', { n: f.places.length - 5 }))] : [])),
      el('button', { type: 'button', onclick: () => allow(f) }, t('allow'))))));
}
function allow(f) {
  // A key goes on the list in its masked form, so the key itself is not stored.
  $('ok').value = [...lines('ok'), f.shown].join('\n');
  store(); render(); $('verdict').focus();
}
function store() {
  const on = $('keep').checked;
  remember('keep', on || null);
  for (const id of ['words', 'ok']) remember(id, on ? $(id).value : null);
}
// ---------- controls ----------

$('files').onchange = async (e) => {
  seal();
  const list = [...e.target.files].map((f) => ({ path: f.webkitRelativePath || f.name, read: async () => new Uint8Array(await f.arrayBuffer()) }));
  e.target.value = '';
  await open(list);
};
$('example').onclick = async () => open(await Example.files());
$('again').onclick = () => check(folder);
$('words').onchange = () => { seal(); store(); if (result && $('words').value !== checkedWords) check(folder); };
$('ok').oninput = () => { store(); if (result) render(); };
$('keep').onchange = store;
$('save').onclick = () => {
  download(t('saveName'), TEXT.report(T(), shown(), result.stats).replace(/\n/g, '\r\n'), 'text/plain');
};

// Chrome and Edge refuse the older way (walk) on a page that was opened from disk, so handles come first.
async function walkHandle(handle, path = handle.name) {
  if (handle.kind === 'file') return [{ path, read: async () => new Uint8Array(await (await handle.getFile()).arrayBuffer()) }];
  const out = [];
  for await (const child of handle.values()) for (const f of await walkHandle(child, `${path}/${child.name}`)) out.push(f);
  return out;
}
async function walk(entry) {
  const path = entry.fullPath.slice(1);
  if (entry.isFile) return [{ path, read: async () => new Uint8Array(await (await new Promise((ok, no) => entry.file(ok, no))).arrayBuffer()) }];
  const reader = entry.createReader(), out = [];
  for (;;) { // readEntries gives at most 100 at a time
    const part = await new Promise((ok, no) => reader.readEntries(ok, no));
    if (!part.length) return out;
    for (const e of part) for (const f of await walk(e)) out.push(f);
  }
}
let depth = 0;
const hint = (on) => { $('hint').hidden = !on; };
const isDrop = (e) => e.dataTransfer?.types.includes('Files');
addEventListener('dragenter', (e) => { if (isDrop(e)) { e.preventDefault(); depth++; hint(true); } });
addEventListener('dragleave', () => { if (--depth <= 0) { depth = 0; hint(false); } });
addEventListener('dragover', (e) => { if (isDrop(e)) e.preventDefault(); });
addEventListener('drop', async (e) => {
  if (!isDrop(e)) return;
  e.preventDefault(); depth = 0; hint(false); stop(); seal();
  const items = [...e.dataTransfer.items].filter((i) => i.kind === 'file'); // read them all before the first await
  const entries = items.map((i) => i.webkitGetAsEntry?.()).filter(Boolean), handles = items.map((i) => i.getAsFileSystemHandle?.());
  message = ['opening']; render();
  let files;
  try { files = (await Promise.all((await Promise.all(handles)).map((h) => walkHandle(h)))).flat(); } catch {
    try { files = (await Promise.all(entries.map(walk))).flat(); } catch { message = ['dropFailed']; render(); return; }
  }
  await open(files);
});
if (recall('keep')) { $('keep').checked = true; $('lists').open = true; for (const id of ['words', 'ok']) $(id).value = recall(id) || ''; }
start();
