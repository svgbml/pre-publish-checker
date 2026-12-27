'use strict';
// For Node: lists a folder the way the browser does, and unpacks with zlib.
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib');
function list(dir, base = '') {
  return fs.readdirSync(path.join(dir, base), { withFileTypes: true }).flatMap((e) => {
    const p = base ? `${base}/${e.name}` : e.name;
    if (e.isDirectory()) return list(dir, p);
    return e.isFile() ? [{ path: p, read: async () => new Uint8Array(fs.readFileSync(path.join(dir, p))) }] : [];
  });
}
const tools = { inflate: async (b) => new Uint8Array(zlib.inflateSync(b)), inflateRaw: async (b) => new Uint8Array(zlib.inflateRawSync(b)) };
module.exports = { list, tools };
