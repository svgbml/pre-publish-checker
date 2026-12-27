#!/usr/bin/env node
'use strict';
// node cli.js <folder> [--words file] [--ok file] [--nl]    exit code: 0 nothing serious, 1 do not publish, 2 not (fully) checked
const fs = require('node:fs');
const Check = require('./check.js'), TEXT = require('./text.js'), { list, tools } = require('./folder.js');
const args = process.argv.slice(2);
const option = (name) => { const i = args.indexOf(name); return i < 0 ? null : args.splice(i, 2)[1]; };
const lines = (file) => (file ? fs.readFileSync(file, 'utf8').split(/\r?\n/).filter((x) => x.trim()) : []);
const words = lines(option('--words')), ok = lines(option('--ok')), T = TEXT[args.includes('--nl') ? 'nl' : 'en'];
const dir = args.find((a) => !a.startsWith('--'));
if (!dir) { console.error('node cli.js <folder> [--words file] [--ok file] [--nl]'); process.exit(2); }
(async () => {
  const files = list(dir), roots = Check.roots(files);
  if (roots.length > 1) { console.error(T.several + '\n' + roots.join('\n')); process.exit(2); }
  const { findings, stats } = await Check.run(files, { root: roots[0] || '', words, tools });
  const left = findings.filter((f) => !Check.allowed(f, ok));
  console.log(TEXT.report(T, left, stats));
  process.exitCode = left.some((f) => f.level === 'stop') ? 1 : stats.history === 'full' ? 0 : 2;
})();
