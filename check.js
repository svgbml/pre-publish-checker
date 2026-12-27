'use strict';
// Checks a whole folder: current files, every older version in .git, commit authors and messages.
if (typeof module !== 'undefined') { globalThis.Git = require('./git.js'); globalThis.Rules = require('./rules.js'); }
const Check = (() => {
  // .gitignore rules, https://git-scm.com/docs/gitignore. Later rules win.
  function ignoreRules(text, dir) {
    return text.split(/\r?\n/).map((line) => {
      let s = line.replace(/(?<!\\)\s+$/, '');
      if (!s || s.startsWith('#')) return null;
      const not = s.startsWith('!');
      if (not) s = s.slice(1);
      const folder = s.endsWith('/');
      s = s.replace(/\/$/, '').replace(/^\\(?=[#!])/, '');
      const fixed = s.includes('/');
      s = s.replace(/^\//, '');
      const re = s.replace(/\\(.)|\*\*\/|\/\*\*$|\*+|\?|\[!?[^\]]+\]|[.+^${}()|[\]\\]/g, (m, esc) => (esc ? '\\' + esc : m === '**/' ? '(?:.*/)?' : m === '/**' ? '/.*' : m[0] === '*' ? '[^/]*' : m === '?' ? '[^/]' : /^\[.+\]$/.test(m) ? m.replace('[!', '[^') : '\\' + m));
      try { return { not, folder, dir, re: new RegExp(`^${fixed ? '' : '(?:.*/)?'}${re}$`) }; } catch { return null; }
    }).filter(Boolean);
  }
  function ignored(path, rules) {
    const parts = path.split('/');
    for (let i = 1; i <= parts.length; i++) { // a file in an ignored folder cannot come back
      const p = parts.slice(0, i).join('/');
      let hit = false;
      for (const r of rules) if (p.startsWith(r.dir) && (!r.folder || i < parts.length) && r.re.test(p.slice(r.dir.length))) hit = !r.not;
      if (hit) return true;
    }
    return false;
  }

  // Folders in this list that are a repository themselves; the ones closest to the top.
  function roots(files) {
    const all = files.map((f) => /^(.*?\/)?\.git\/HEAD$/.exec(f.path)).filter(Boolean).map((m) => m[1] || '');
    const least = Math.min(...all.map((d) => d.split('/').length));
    return all.filter((d) => d.split('/').length === least).sort();
  }

  async function blobId(bytes, algorithm) {
    const head = new TextEncoder().encode(`blob ${bytes.length}\0`), b = new Uint8Array(head.length + bytes.length);
    b.set(head); b.set(bytes, head.length);
    return [...new Uint8Array(await crypto.subtle.digest(algorithm, b))].map((x) => x.toString(16).padStart(2, '0')).join('');
  }
  const noCr = (b) => (b.includes(13) && !b.subarray(0, 8000).includes(0) ? b.filter((c, i) => c !== 13 || b[i + 1] !== 10) : b);

  // files: [{ path, read }]. tools: { inflate, inflateRaw }. Returns { findings, stats }.
  async function run(files, { root = '', words = [], tools, progress = () => {} }) {
    const list = files.filter((f) => f.path.startsWith(root)).map((f) => ({ path: f.path.slice(root.length), read: f.read }));
    const inGit = new Map(list.filter((f) => f.path.startsWith('.git/')).map((f) => [f.path.slice(5), f]));
    const work = list.filter((f) => !/(^|\/)\.git(\/|$)/.test(f.path));
    const re = Rules.wordsRegex(words), found = new Map();
    const stats = { files: 0, ignored: 0, commits: 0, versions: 0, history: 'none', problems: [] };
    const add = (hit, where) => {
      const key = hit.rule + '\n' + (hit.fold ? hit.value.toLowerCase() : hit.value);
      if (!found.has(key)) found.set(key, { rule: hit.rule, level: Rules.LEVEL[hit.rule], value: hit.value, shown: hit.shown || hit.value, note: hit.note, places: [] });
      const { places } = found.get(key), path = where.path && hit.inside ? `${where.path} → ${hit.inside}` : where.path;
      // The same value in later versions of the same file is one place.
      const old = places.find((p) => p.kind === where.kind && p.path === path && (path || p.commit === where.commit));
      if (!old) places.push({ ...where, path, line: hit.line });
      else if (where.state !== 'history' && old.state === 'history') Object.assign(old, { state: where.state, line: hit.line });
    };

    let git = null;
    if (inGit.has('HEAD')) {
      try { git = await Git.open(inGit, tools.inflate); stats.history = git.problems.size ? 'part' : 'full'; } catch { stats.history = 'failed'; }
      if (git && !git.commits.length) stats.history = git.problems.size ? 'failed' : 'empty';
    } else if (list.some((f) => f.path === '.git')) stats.history = 'failed'; // worktree or submodule

    // Current files: the ones that are also in git are scanned there.
    const rules = inGit.has('info/exclude') ? ignoreRules(new TextDecoder().decode(await inGit.get('info/exclude').read()), '') : [];
    for (const f of work.filter((x) => /(^|\/)\.gitignore$/.test(x.path)).sort((a, b) => a.path.length - b.path.length)) rules.push(...ignoreRules(new TextDecoder().decode(await f.read()), f.path.slice(0, -10)));
    const versions = git ? git.versions : [], known = new Set(versions.map((v) => v.id + v.path)), now = new Set(), tracked = new Set(versions.map((v) => v.path));
    let done = 0;
    for (const f of work) {
      await progress(done++, work.length + versions.length);
      if (!tracked.has(f.path) && ignored(f.path, rules)) { stats.ignored++; continue; }
      stats.files++;
      let bytes = null;
      try { bytes = await f.read(); } catch { /* reported as unread */ }
      if (git && bytes) {
        const same = [bytes, noCr(bytes)];
        let id = null;
        for (const b of same) { const x = await blobId(b, git.algorithm); if (known.has(x + f.path)) { id = x; break; } }
        if (id) { now.add(id + f.path); continue; }
      }
      const where = { kind: 'file', path: f.path, state: git ? 'new' : 'now' };
      for (const h of [...Rules.scanName(f.path, re), ...await Rules.scan(f.path, bytes, re, tools)]) add(h, where);
    }

    if (git) {
      const memos = new Map(), scanned = new Map(); // the same contents under another name are scanned once per extension
      for (const v of versions) {
        await progress(done++, work.length + versions.length);
        const key = v.id + v.path.split('.').pop();
        if (!memos.has(v.path)) memos.set(v.path, new Map());
        if (!scanned.has(key)) scanned.set(key, await Rules.scan(v.path, await git.blob(v.id), re, tools, memos.get(v.path)));
        const where = { kind: 'file', path: v.path, state: now.has(v.id + v.path) ? 'now' : 'history', commit: v.commit.id, time: v.commit.committer?.time };
        for (const h of [...Rules.scanName(v.path, re), ...scanned.get(key)]) add(h, where);
      }
      const people = [...git.commits.flatMap((c) => [[c.author, c, 'author'], [c.committer, c, 'committer']]), ...git.tags.map((t) => [t.tagger, t, 'tagger'])];
      const loginOf = (p) => /^(?:\d+\+)?([^@]+)@users\.noreply/i.exec(p?.email)?.[1].toLowerCase();
      const logins = new Set(people.map(([p]) => loginOf(p)));
      for (const [p, c] of people) {
        if (!p) continue;
        const where = { kind: 'author', commit: c.id, time: p.time, state: 'history' };
        if (Rules.isPrivateMail(p.email)) add({ rule: 'authorEmail', value: p.email, fold: true }, where);
        if (p.name && !/\[bot\]$|^(claude|github|github actions|root|user)$/i.test(p.name) && !logins.has(p.name.toLowerCase())) add({ rule: 'authorName', value: p.name }, where);
        if (re) for (const m of `${p.name} ${p.email}`.matchAll(re)) add({ rule: 'word', value: m[0], fold: true }, where);
      }
      for (const c of [...git.commits, ...git.tags]) {
        const where = { kind: 'message', commit: c.id, time: (c.committer || c.tagger)?.time, state: 'history' };
        for (const h of Rules.scanText(c.message, re)) add(h, where);
      }
      for (const b of git.branches) if (re) for (const m of b.matchAll(re)) add({ rule: 'word', value: m[0], fold: true, line: 0 }, { kind: 'branch', path: b, state: 'now' });
      stats.commits = git.commits.length; stats.versions = versions.length; stats.problems = [...git.problems];
      if (git.problems.size && stats.history === 'full') stats.history = 'part';
    }
    const order = Object.keys(Rules.LEVEL);
    const findings = [...found.values()].sort((a, b) => order.indexOf(a.rule) - order.indexOf(b.rule) || b.places.length - a.places.length);
    return { findings, stats };
  }
  const allowed = (finding, ok) => ok.some((x) => x.trim().toLowerCase() === finding.value.toLowerCase() || x.trim() === finding.shown);
  return { run, roots, allowed, ignoreRules, ignored };
})();
if (typeof module !== 'undefined') module.exports = Check;
