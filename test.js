'use strict';
// Leaks in here are invented and put together while running, so this file itself stays clean.
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { execFileSync } = require('node:child_process');
for (const f of ['tool', 'kit-text', 'kit', 'example', 'text']) globalThis[{ tool: 'TOOL', example: 'Example' }[f] || f] = require(`./${f}.js`);
const read = (f) => fs.readFileSync(`${__dirname}/${f}`, 'utf8');
const Check = require('./check.js'), Rules = require('./rules.js'), Git = require('./git.js'), { list, tools } = require('./folder.js');

const at = '@', MAIL = `anna.devries${at}mailbox.nl`, TOKEN = 'ghp' + '_' + 'a1B2c3D4e5F6'.repeat(3), SAFE = `1+anna${at}users.noreply.github.com`;
function repo(...init) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ppc-'));
  const git = (...a) => execFileSync('git', ['-C', dir, '-c', 'user.name=anna', '-c', `user.email=${git.mail}`, '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  git.mail = SAFE;
  git('init', '-q', '-b', 'main', ...init);
  const write = (f, s) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), s); };
  const commit = (m) => { git('add', '-A'); git('commit', '-q', '--allow-empty', '-m', m); };
  return { dir, git, write, commit };
}
const run = (dir, words = []) => Check.run(list(dir), { words, tools });
const get = (r, rule) => r.findings.filter((f) => f.rule === rule);
const values = (s, rule, opt) => Rules.scanText(s, null, opt).filter((h) => h.rule === rule).map((h) => h.value);

test('finds a private address in commit authors, not a noreply address', async () => {
  const r = repo();
  r.write('a.txt', 'hello'); r.commit('one');
  let out = await run(r.dir);
  assert.deepEqual(out.findings, []);
  assert.equal(out.stats.history, 'full');
  r.git.mail = MAIL; r.commit('two');
  out = await run(r.dir);
  assert.deepEqual(get(out, 'authorEmail').map((f) => f.value), [MAIL]);
});

for (const [name, init, pack] of [['loose', [], false], ['packed', [], true], ['packed SHA-256', ['--object-format=sha256'], true]]) {
  test(`finds a key that was deleted later (${name})`, async () => {
    const r = repo(...init), filler = Array.from({ length: 400 }, (_, i) => `line ${i} of a long file`).join('\n');
    for (let i = 0; i < 12; i++) { r.write('src/app.js', `${filler}\n${i}\n${i === 5 ? TOKEN : ''}`); r.commit('v' + i); }
    if (pack) { r.git('gc', '-q', '--aggressive'); assert.match(execFileSync('sh', ['-c', `git -C ${r.dir} verify-pack -v ${r.dir}/.git/objects/pack/*.idx`], { encoding: 'utf8' }), /chain length/); }
    const [f] = get(await run(r.dir), 'key');
    assert.equal(f.value, TOKEN);
    assert.ok(!f.shown.includes(TOKEN));
    assert.equal(f.places.length, 1);
    assert.equal(f.places[0].state, 'history');
    assert.equal(f.places[0].line, 402);
    assert.equal(f.places[0].commit, r.git('rev-parse', 'HEAD~6'));
  });
}

test('reads the same objects as git itself', async () => {
  const r = repo();
  for (let i = 0; i < 30; i++) { r.write(`d${i % 4}/f${i}.txt`, 'x'.repeat(i * 50) + i); r.write('big.txt', Array.from({ length: 900 }, (_, k) => (k === i ? 'changed' : 'row ' + k)).join('\n')); r.commit('c' + i); if (i === 20) r.git('gc', '-q'); }
  r.git('checkout', '-q', '-b', 'side', 'HEAD~3'); r.write('side.txt', 'side'); r.commit('side'); r.git('checkout', '-q', 'main'); r.git('merge', '-q', '--no-edit', 'side');
  r.git('tag', '-a', 'v1', '-m', 'first'); r.git('pack-refs', '--all');
  const files = new Map(list(r.dir).filter((f) => f.path.startsWith('.git/')).map((f) => [f.path.slice(5), f]));
  const g = await Git.open(files, tools.inflate);
  assert.deepEqual(g.commits.map((c) => c.id).sort(), r.git('rev-list', '--all').split('\n').sort());
  const blobs = r.git('rev-list', '--all', '--objects', '--filter=object:type=blob', '--filter-provided-objects').split('\n').map((l) => l.split(' ')[0]);
  assert.deepEqual([...new Set(g.versions.map((v) => v.id))].sort(), [...new Set(blobs)].sort());
  for (const v of g.versions) assert.equal(Buffer.from(await g.blob(v.id)).toString(), execFileSync('git', ['-C', r.dir, 'cat-file', 'blob', v.id], { encoding: 'utf8' }));
  assert.equal(g.tags[0].name, 'v1');
  assert.equal(g.problems.size, 0);
});

test('a shallow or damaged history is never called complete', async () => {
  const r = repo();
  for (const m of ['a', 'b', 'c']) { r.write('f', m); r.commit(m); }
  const copy = fs.mkdtempSync(path.join(os.tmpdir(), 'ppc-'));
  execFileSync('git', ['clone', '-q', '--depth', '1', 'file://' + r.dir, copy]);
  const s = (await run(copy)).stats;
  assert.equal(s.history, 'part'); assert.deepEqual(s.problems, ['shallow']); assert.equal(s.commits, 1);
  const id = r.git('rev-parse', 'HEAD~1');
  fs.rmSync(path.join(r.dir, '.git/objects', id.slice(0, 2), id.slice(2)), { force: true });
  assert.equal((await run(r.dir)).stats.history, 'part');
});

test('says where: current files, history, not committed; skips ignored files', async () => {
  const r = repo();
  r.write('now.txt', `call ${MAIL}`); r.write('old.txt', `old_${MAIL}`); r.write('.gitignore', 'secret/\n*.log\n!keep.log\n'); r.commit('a');
  fs.rmSync(path.join(r.dir, 'old.txt')); r.commit('b');
  r.write('fresh.txt', `new_${MAIL}`); r.write('secret/x.txt', `no_${MAIL}`); r.write('a.log', `no_${MAIL}`); r.write('keep.log', `keep_${MAIL}`);
  const out = await run(r.dir), state = Object.fromEntries(get(out, 'email').map((f) => [f.value, f.places[0].state]));
  assert.deepEqual(state, { [MAIL]: 'now', [`old_${MAIL}`]: 'history', [`new_${MAIL}`]: 'new', [`keep_${MAIL}`]: 'new' });
  assert.equal(out.stats.ignored, 2);
});

test('Windows line endings still count as the committed file', async () => {
  const r = repo();
  r.write('a.txt', `x\n${MAIL}\n`); r.commit('a'); r.write('a.txt', `x\r\n${MAIL}\r\n`);
  assert.equal(get(await run(r.dir), 'email')[0].places[0].state, 'now');
});

test('own words in files, file names, messages, branches and authors', async () => {
  const r = repo();
  r.write('notes-devries.md', 'By Anna de Vries.'); r.commit('work of DeVries'); r.git('branch', 'devries-test'); r.git.mail = MAIL.replace('.', '-'); r.commit('x');
  const out = await run(r.dir, ['anna de vries', 'devries']);
  assert.deepEqual(new Set(get(out, 'word').flatMap((f) => f.places.map((p) => p.kind))), new Set(['file', 'message', 'branch', 'author']));
});

test('a folder without .git says that the history was not checked', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ppc-'));
  fs.writeFileSync(path.join(dir, 'id_rsa'), 'x');
  const out = await run(dir);
  assert.equal(out.stats.history, 'none');
  assert.equal(get(out, 'keyFile').length, 1);
});

test('several repositories in one folder are listed', () => {
  assert.deepEqual(Check.roots([{ path: 'p/b/.git/HEAD' }, { path: 'p/a/.git/HEAD' }, { path: 'p/a/sub/x/.git/HEAD' }]), ['p/a/', 'p/b/']);
  assert.deepEqual(Check.roots([{ path: 'a/x.txt' }]), []);
});

test('text rules', () => {
  assert.deepEqual(values(`a${at}example.com git${at}github.com icon${at}2x.png pkg${at}1.2.3 ${SAFE} ${MAIL}`, 'email'), [MAIL]);
  assert.equal(values('C:\\Users\\' + 'annad\\x C:\\Users\\<name>\\x /home/runner/x /home/' + 'annad/y https://x.nl/home/page', 'homePath').length, 2);
  assert.equal(values('06-1234' + '5679, +31 6 1234' + ' 5679, 0.0612345679, 10612345679', 'phone').length, 2);
  assert.equal(values('NL91ABNA' + '0417' + '164300 NL92ABNA' + '0417' + '164300', 'iban').length, 1);
  assert.equal(values('BSN: 1112' + '22333, bsn 111222334, 111222333', 'bsn').length, 1);
  assert.equal(values('Lange Dorps' + 'straat 12 in Breda; het weg 5', 'address').length, 1);
  assert.equal(values(`apiKey: "${'k9Xw2'.repeat(4)}", password: "Wachtwoord", token = "\${TOKEN}", secret: 'your-key-123'`, 'maybeKey').length, 1);
  assert.equal(values(`API_KEY=${'k9Xw2'.repeat(4)}\nNAME=x`, 'maybeKey', { env: true }).length, 1);
  assert.equal(values('postgres://anna:h4nnapw' + '@db.host/x https://user:password@host/x', 'key').length, 1);
  assert.equal(values('-----BEGIN ' + 'RSA PRIVATE KEY-----\nabc', 'key').length, 1);
});

test('gitignore patterns', () => {
  const rules = Check.ignoreRules('node_modules/\n/dist\n*.tmp\n!good.tmp\ndocs/**/x.md\n# c\na?.b\n[ab]c.d', '');
  const yes = ['node_modules/a/b.js', 'q/node_modules/a', 'dist/x', 'a.tmp', 'q/b.tmp', 'docs/x.md', 'docs/a/b/x.md', 'a1.b', 'bc.d'], no = ['node_modules', 'q/dist/x', 'good.tmp', 'x.md', 'cc.d', 'a.b'];
  for (const p of yes) assert.ok(Check.ignored(p, rules), p);
  for (const p of no) assert.ok(!Check.ignored(p, rules), p);
});

// A TIFF block with GPS 51°35'30"N 4°46'15"E and an artist.
function exif() {
  const b = Buffer.alloc(200), e = (at, tag, type, n, v) => { b.writeUInt16LE(tag, at); b.writeUInt16LE(type, at + 2); b.writeUInt32LE(n, at + 4); if (typeof v === 'string') b.write(v, at + 8); else b.writeUInt32LE(v, at + 8); };
  b.write('II'); b.writeUInt16LE(42, 2); b.writeUInt32LE(8, 4); b.writeUInt16LE(2, 8);
  e(10, 0x13b, 2, 5, 38); e(22, 0x8825, 4, 1, 50); b.write('Anna\0', 38);
  b.writeUInt16LE(4, 50); e(52, 1, 2, 2, 'N\0'); e(64, 2, 5, 3, 110); e(76, 3, 2, 2, 'E\0'); e(88, 4, 5, 3, 140);
  [51, 35, 30].forEach((x, i) => { b.writeUInt32LE(x, 110 + i * 8); b.writeUInt32LE(1, 114 + i * 8); });
  [4, 46, 15].forEach((x, i) => { b.writeUInt32LE(x, 140 + i * 8); b.writeUInt32LE(1, 144 + i * 8); });
  return b;
}
test('photo location and artist in jpg, png and webp', async () => {
  const parts = { 'a.jpg': ['\xff\xd8\xff\xe1\0\0Exif\0\0', exif()], 'a.png': ['\x89PNG\0\0\0\xc8eXIf', exif()], 'a.webp': ['RIFF\0\0\0\0WEBPEXIF\0\0\0\0', exif()] };
  for (const [name, [head, body]] of Object.entries(parts)) {
    const hits = await Rules.scan(name, new Uint8Array(Buffer.concat([Buffer.from(head, 'latin1'), body])), null, tools);
    assert.deepEqual(hits.map((h) => [h.rule, h.value]), [['location', '51.59167, 4.77083'], ['property', 'Anna']], name);
  }
});

test('Word file: text, author and a photo inside', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ppc-')), w = (f, s) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), s); };
  w('word/document.xml', `<w:p><w:r><w:t>anna.dev</w:t></w:r><w:r><w:t>ries${at}mailbox.nl</w:t></w:r></w:p>`);
  w('docProps/core.xml', '<cp:x><dc:creator>Anna</dc:creator></cp:x>');
  w('word/media/i.jpg', Buffer.concat([Buffer.from('Exif\0\0'), exif()]));
  execFileSync('python3', ['-c', 'import shutil,sys;shutil.make_archive(sys.argv[1]+"/../z"+sys.argv[1][-6:],"zip",sys.argv[1])', dir]);
  const b = new Uint8Array(fs.readFileSync(path.join(dir, `../z${dir.slice(-6)}.zip`)));
  const hits = await Rules.scan('r.docx', b, null, tools);
  assert.deepEqual(hits.map((h) => h.rule).sort(), ['email', 'location', 'property', 'property']);
  assert.equal(hits.find((h) => h.rule === 'email').value, MAIL);
  assert.equal((await Rules.scan('r.docx', b.subarray(0, 100), null, tools))[0].note, 'damaged');
});

test('the example shows a leak in the history, on commits and in the files', async () => {
  const r = await Check.run(await Example.files(), { tools });
  assert.equal(r.stats.history, 'full');
  assert.deepEqual(r.findings.map((f) => f.rule), ['authorEmail', 'key', 'email', 'authorName', 'homePath']);
});

// ---------- the same in every tool: keep these ----------

test('tables: separators, quotes and numbers', () => {
  assert.deepEqual(Kit.parseCsv('\uFEFFa;b\r\n"x;1";"say ""hi"""\r\n\r\n'), [['a', 'b'], ['x;1', 'say "hi"']]);
  assert.deepEqual(Kit.parseCsv('a,b\n1,\n'), [['a', 'b'], ['1', '']]);
  assert.deepEqual(['12,4', '1.234,5', '1,234.5', '1.234.567', '-0.5', '1e-3', 'A1', '', '1,2,3'].map(Kit.number), [12.4, 1234.5, 1234.5, 1234567, -0.5, 0.001, null, null, null]);
  assert.equal(Kit.toCsv([['a;b', 1.5, '=1+1', '-3', null]], 'nl'), `\uFEFF"a;b";1,5;'=1+1;-3;\r\n`);
  assert.ok(Kit.isNewer('1.10.0', '1.9.3') && !Kit.isNewer('1.0.0', '1.0.0') && !Kit.isNewer('0.9.9', '1.0.0'));
});

test('Dutch and English have the same texts, and every text that is used exists', () => {
  const gaps = (s) => [...JSON.stringify(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
  for (const T of [TEXT, KIT_TEXT]) {
    assert.deepEqual(Object.keys(T.nl).sort(), Object.keys(T.en).sort());
    for (const k of Object.keys(T.nl)) {
      assert.deepEqual(gaps(T.nl[k]), gaps(T.en[k]), k);
      assert.equal(Array.isArray(T.nl[k]) && T.nl[k].length, Array.isArray(T.en[k]) && T.en[k].length, k);
    }
  }
  const source = read('index.html') + read('app.js') + read('kit.js');
  for (const [, k] of source.matchAll(/(?:data-t="|\bt\(')(\w+)["']/g)) if (!k.endsWith('_')) assert.ok(k in TEXT.nl || k in KIT_TEXT.nl, k);
});

test('every element that the code asks for is on the page', () => {
  const html = read('index.html');
  for (const [, id] of (read('app.js') + read('kit.js')).matchAll(/\$\('([\w-]+)'\)/g)) assert.ok(html.includes(`id="${id}"`), id);
});

test('the build is one file that loads nothing from elsewhere', () => {
  execFileSync(process.execPath, [`${__dirname}/build.js`]);
  const html = read(`dist/${TOOL.file}`);
  assert.match(html, /Content-Security-Policy" content="default-src 'none'/);
  assert.doesNotMatch(html, /<script[^>]+src=|<link[^>]+href="(?!data:)|@import/);
});
