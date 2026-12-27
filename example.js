'use strict';
// An invented repository, put together in memory. Leaks are glued together here so that this file stays clean itself.
const Example = (() => {
  const enc = (s) => new TextEncoder().encode(s), at = '@';
  const join = (...parts) => { const all = parts.map((p) => (typeof p === 'string' ? enc(p) : p)), out = new Uint8Array(all.reduce((n, p) => n + p.length, 0)); let i = 0; for (const p of all) { out.set(p, i); i += p.length; } return out; };
  const deflate = async (b) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
  async function files() {
    const out = new Map(), work = new Map();
    const store = async (type, data) => {
      const raw = join(`${type} ${data.length}\0`, data), id = [...new Uint8Array(await crypto.subtle.digest('SHA-1', raw))].map((x) => x.toString(16).padStart(2, '0')).join('');
      out.set(`.git/objects/${id.slice(0, 2)}/${id.slice(2)}`, await deflate(raw));
      return id;
    };
    const bytes = (id) => Uint8Array.from(id.match(/../g), (h) => parseInt(h, 16));
    const readme = '# Meetapp\n\nProject van Noor en Sam.\nVragen: noor.bakker' + at + 'mailbox.nl\n';
    const key = 'const token = "ghp' + '_' + 'Zx81Kq27Vb39'.repeat(3) + '";\n';
    const steps = [
      ['Eerste versie', { 'README.md': '# Meetapp\n', 'app.js': key + 'start(token);\n' }],
      ['Sleutel weggehaald', { 'README.md': '# Meetapp\n', 'app.js': 'start(prompt("Token?"));\n' }],
      ['Uitleg toegevoegd', { 'README.md': readme, 'app.js': 'start(prompt("Token?"));\n' }],
    ];
    let parent = '', time = 1790000000;
    for (const [message, tree] of steps) {
      const rows = [];
      for (const [name, s] of Object.entries(tree)) { rows.push(join(`100644 ${name}\0`, bytes(await store('blob', enc(s))))); work.set(name, enc(s)); }
      const who = `noor <noor.bakker${at}mailbox.nl> ${time += 86400} +0100`;
      parent = await store('commit', enc(`tree ${await store('tree', join(...rows))}\n${parent ? `parent ${parent}\n` : ''}author ${who}\ncommitter ${who}\n\n${message}\n`));
    }
    out.set('.git/HEAD', enc('ref: refs/heads/main\n'));
    out.set('.git/refs/heads/main', enc(parent + '\n'));
    work.set('notities.txt', enc('Gemaakt in C:\\Users\\' + 'noorb\\Documents\\meetapp\n'));
    return [...out, ...work].map(([path, b]) => ({ path, read: async () => b }));
  }
  return { files };
})();
if (typeof module !== 'undefined') module.exports = Example;
