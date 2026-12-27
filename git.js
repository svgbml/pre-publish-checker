'use strict';
// Reads a .git folder without git: loose objects, packs (with deltas), branches and tags.
// Format: https://git-scm.com/docs/gitformat-pack
const Git = (() => {
  const text = (b) => new TextDecoder().decode(b);
  const hex = (b, at, n) => { let s = ''; for (let i = at; i < at + n; i++) s += b[i].toString(16).padStart(2, '0'); return s; };
  const TYPES = { 1: 'commit', 2: 'tree', 3: 'blob', 4: 'tag' };
  const CACHE = 64e6; // bytes of unpacked objects kept for deltas

  function applyDelta(base, delta) {
    let p = 0;
    const size = () => { let n = 0, m = 1, c; do { c = delta[p++]; n += (c & 127) * m; m *= 128; } while (c & 128); return n; };
    if (size() !== base.length) throw new Error('delta');
    const out = new Uint8Array(size());
    let o = 0;
    while (p < delta.length) {
      const c = delta[p++];
      if (c & 128) {
        let off = 0, len = 0;
        for (let i = 0; i < 4; i++) if (c & (1 << i)) off += delta[p++] * 2 ** (8 * i);
        for (let i = 0; i < 3; i++) if (c & (16 << i)) len += delta[p++] * 2 ** (8 * i);
        if (!len) len = 65536;
        out.set(base.subarray(off, off + len), o); o += len;
      } else { out.set(delta.subarray(p, p + c), o); p += c; o += c; }
    }
    return out;
  }

  // files: Map from path inside .git to { read }. inflate: bytes -> bytes (zlib).
  async function open(files, inflate) {
    const load = async (p) => (files.has(p) ? files.get(p).read() : null);
    const config = text(await load('config') || new Uint8Array());
    const H = /objectformat\s*=\s*sha256/i.test(config) ? 32 : 20;
    const isId = (s) => s.length === H * 2 && /^[0-9a-f]+$/.test(s);
    const loose = new Map(), packed = new Map(), packs = [], problems = new Set();
    for (const p of files.keys()) {
      const m = /^objects\/([0-9a-f]{2})\/([0-9a-f]+)$/.exec(p);
      if (m && isId(m[1] + m[2])) loose.set(m[1] + m[2], p);
    }
    for (const p of files.keys()) {
      if (!/^objects\/pack\/.+\.pack$/.test(p)) continue;
      const idx = await load(p.replace(/pack$/, 'idx'));
      const v = idx && new DataView(idx.buffer, idx.byteOffset, idx.byteLength);
      if (!v || v.getUint32(0) !== 0xff744f63 || v.getUint32(4) !== 2) { problems.add('pack'); continue; }
      const n = v.getUint32(8 + 255 * 4), ids = 8 + 1024, small = ids + n * (H + 4), big = small + n * 4;
      const pack = { path: p, bytes: null, next: new Map(), at: new Map() }, offsets = [];
      for (let i = 0; i < n; i++) {
        let off = v.getUint32(small + i * 4);
        if (off >= 2 ** 31) off = Number(v.getBigUint64(big + (off - 2 ** 31) * 8));
        const id = hex(idx, ids + i * H, H);
        packed.set(id, { pack, off }); offsets.push(off);
      }
      offsets.sort((a, b) => a - b).forEach((o, i) => pack.next.set(o, offsets[i + 1] || 0));
      packs.push(pack);
    }
    if (files.has('shallow')) problems.add('shallow');
    if (files.has('objects/info/alternates')) problems.add('missing');

    const cache = new Map();
    let cached = 0;
    async function fromPack(pack, off) {
      const key = pack.path + off;
      if (cache.has(key)) return cache.get(key);
      const b = pack.bytes ||= await load(pack.path);
      let p = off, c = b[p++];
      const kind = (c >> 4) & 7;
      while (c & 128) c = b[p++];
      let base;
      if (kind === 6) {
        c = b[p++];
        let back = c & 127;
        while (c & 128) { c = b[p++]; back = (back + 1) * 128 + (c & 127); }
        base = await fromPack(pack, off - back);
      } else if (kind === 7) { base = await object(hex(b, p, H)); p += H; if (!base) throw new Error('missing base'); }
      const data = await inflate(b.subarray(p, pack.next.get(off) || b.length - H));
      const got = base ? { type: base.type, data: applyDelta(base.data, data) } : { type: TYPES[kind], data };
      cache.set(key, got); cached += got.data.length;
      for (const [k, x] of cache) { if (cached <= CACHE) break; cache.delete(k); cached -= x.data.length; }
      return got;
    }
    async function object(id) {
      const at = packed.get(id);
      if (at) return fromPack(at.pack, at.off);
      if (!loose.has(id)) return null;
      const raw = await inflate(await load(loose.get(id))), z = raw.indexOf(0);
      return { type: text(raw.subarray(0, z)).split(' ')[0], data: raw.subarray(z + 1) };
    }
    async function need(id, type) {
      let o = null;
      try { o = await object(id); } catch { /* damaged */ }
      if (!o || (type && o.type !== type)) { problems.add('missing'); return null; }
      return o;
    }

    // Branches and tags. The stash is never pushed.
    const refs = new Map();
    for (const line of text(await load('packed-refs') || new Uint8Array()).split('\n')) {
      const [id, name] = line.trim().split(' ');
      if (name && isId(id)) refs.set(name, id);
    }
    for (const p of files.keys()) if (p.startsWith('refs/') || p === 'HEAD') { const id = text(await load(p)).trim(); if (isId(id)) refs.set(p, id); }
    refs.delete('refs/stash');
    // Newer git can keep its branches in another format; then every commit in the folder is read.
    if ([...files.keys()].some((p) => p.startsWith('reftable/'))) {
      for (const id of [...loose.keys(), ...packed.keys()]) { const o = await need(id); if (o && (o.type === 'commit' || o.type === 'tag')) refs.set(id, id); }
    }

    const person = (s) => { const m = /^(.*?) ?<([^>]*)> ?(\d+)?/.exec(s || ''); return m ? { name: m[1], email: m[2], time: Number(m[3]) || 0 } : null; };
    function headers(data) {
      const s = text(data), cut = s.indexOf('\n\n'), h = { parent: [] };
      for (const line of s.slice(0, cut < 0 ? s.length : cut).split('\n')) {
        const i = line.indexOf(' '), k = line.slice(0, i), val = line.slice(i + 1);
        if (k === 'parent') h.parent.push(val); else if (k && !(k in h)) h[k] = val;
      }
      h.message = cut < 0 ? '' : s.slice(cut + 2);
      return h;
    }
    function* tree(data) {
      for (let p = 0; p < data.length;) {
        const sp = data.indexOf(32, p), z = data.indexOf(0, sp);
        yield { mode: text(data.subarray(p, sp)), name: text(data.subarray(sp + 1, z)), id: hex(data, z + 1, H) };
        p = z + 1 + H;
      }
    }

    // Commits with parents first, so that a file belongs to the commit that added it.
    const commits = [], tags = [], state = new Map(), stack = [];
    for (let id of refs.values()) {
      let o = await need(id);
      while (o && o.type === 'tag') {
        if (state.has(id)) { o = null; break; }
        state.set(id, 2);
        const h = headers(o.data);
        tags.push({ id, name: h.tag, tagger: person(h.tagger), message: h.message });
        id = h.object; o = await need(id);
      }
      if (o && o.type === 'commit') stack.push(id);
    }
    const shallow = new Set(text(await load('shallow') || new Uint8Array()).split('\n'));
    const waiting = new Map();
    while (stack.length) {
      const id = stack[stack.length - 1];
      if (state.get(id) === 2) { stack.pop(); continue; }
      if (state.get(id) === 1) { state.set(id, 2); commits.push(waiting.get(id)); waiting.delete(id); stack.pop(); continue; }
      const o = await need(id, 'commit');
      if (!o) { state.set(id, 2); stack.pop(); continue; }
      const h = headers(o.data);
      state.set(id, 1);
      waiting.set(id, { id, tree: h.tree, author: person(h.author), committer: person(h.committer), message: h.message });
      if (!shallow.has(id)) for (const p of h.parent) if (!state.has(p)) stack.push(p);
    }

    // Every version of every file: { id, path, commit }.
    const versions = [], seen = new Set();
    async function walk(id, dir, commit) {
      if (seen.has(id + dir)) return;
      seen.add(id + dir);
      const o = await need(id, 'tree');
      if (!o) return;
      for (const e of tree(o.data)) {
        const path = dir + e.name;
        if (/^0?40000$/.test(e.mode)) await walk(e.id, path + '/', commit);
        else if (e.mode !== '160000' && !seen.has(e.id + ' ' + path)) { seen.add(e.id + ' ' + path); versions.push({ id: e.id, path, commit }); }
      }
    }
    for (const c of commits) await walk(c.tree, '', c);
    const blob = async (id) => (await need(id, 'blob'))?.data || null;
    const branches = [...refs.keys()].filter((r) => r.startsWith('refs/')).map((r) => r.replace(/^refs\/(heads|tags|remotes)\//, ''));
    return { commits, tags, versions, blob, branches, problems, algorithm: H === 32 ? 'SHA-256' : 'SHA-1' };
  }
  return { open };
})();
if (typeof module !== 'undefined') module.exports = Git;
