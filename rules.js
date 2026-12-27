'use strict';
// What counts as a leak in one file. Returns hits: { rule, value, line, note }.
const Rules = (() => {
  // stop: do not publish. check: a person has to look.
  const LEVEL = { authorEmail: 'stop', key: 'stop', keyFile: 'stop', location: 'stop', iban: 'stop', bsn: 'stop', word: 'stop',
    maybeKey: 'check', email: 'check', authorName: 'check', property: 'check', phone: 'check', address: 'check', homePath: 'check', trace: 'check', unread: 'check' };

  const KEYS = [
    ['GitHub', /(?<![A-Za-z0-9])(?:gh[pousr]_[A-Za-z0-9._-]{36,2000}|github_pat_[A-Za-z0-9_]{50,255})/g],
    ['Anthropic', /sk-ant-[A-Za-z0-9_-]{20,200}/g],
    ['OpenAI', /(?<![A-Za-z0-9-])sk-(?!ant-)(?:proj-|svcacct-|admin-)?[A-Za-z0-9_-]{32,200}/g],
    ['AWS', /(?<![A-Za-z0-9])(?:AKIA|ASIA)[A-Z2-7]{16}(?![A-Za-z0-9])/g],
    ['Google', /(?<![A-Za-z0-9_-])AIza[A-Za-z0-9_-]{35}(?![A-Za-z0-9_-])/g],
    ['Google OAuth', /GOCSPX-[A-Za-z0-9_-]{28}/g],
    ['Slack', /xox[abeoprs]-[A-Za-z0-9-]{20,250}|hooks\.slack\.com\/services\/T\w+\/B\w+\/\w{20,}/g],
    ['Discord', /discord(?:app)?\.com\/api\/webhooks\/\d{15,}\/[\w-]{50,}|(?<![\w-])[MNO][\w-]{23,27}\.[\w-]{6}\.[\w-]{27,40}(?![\w-])/g],
    ['Stripe', /(?<![A-Za-z0-9])[sr]k_live_[A-Za-z0-9]{20,}/g],
    ['npm', /(?<![A-Za-z0-9])npm_[A-Za-z0-9]{36}(?![A-Za-z0-9])/g],
    ['PyPI', /pypi-AgE[A-Za-z0-9_-]{50,}/g],
    ['Hugging Face', /(?<![A-Za-z0-9])hf_[A-Za-z0-9]{34}(?![A-Za-z0-9])/g],
    ['Telegram', /(?<!\d)\d{8,10}:AA[A-Za-z0-9_-]{33}(?![A-Za-z0-9_-])/g],
    ['JWT', /(?<![\w-])eyJ[\w-]{10,2000}\.eyJ[\w-]{10,4000}\.[\w-]{20,1000}/g],
    ['private key', /-----BEGIN (?:[A-Z]+ ){0,3}PRIVATE KEY(?: BLOCK)?-----(?=\s|\\n|\\r)/g],
  ];
  const URL_PASSWORD = /\b[a-z][a-z+]{1,15}:\/\/[^\s:/@"'<>`]{1,80}:([^\s/@"'<>`]{3,120})@[\w.-]{2,}/gi;
  const ASSIGN = /(?:api[_-]?key|secret|token|passw(?:or)?d|passphrase|wachtwoord|access[_-]?key|toegangscode|access[_-]?code|subscription[_-]?key)[\w-]{0,40}["']?\s{0,4}(?::|=>?)\s{0,4}(["'`])([^"'`\s]{6,300})\1/gi;
  const ENV = /^(?:export\s+)?[\w.]{0,60}(?:key|secret|token|passw(?:or)?d|wachtwoord)[\w.]{0,40}\s*[=:]\s*([^\s"'#]{6,300})\s*$/gim;
  const DUMMY = /your|jouw|xxx|example|voorbeeld|changeme|placeholder|dummy|redacted|\.\.\.|…|[<>{}$()[\]]|\*\*|^(.)\1+$/i;
  const looksSecret = (v) => !DUMMY.test(v) && /\d/.test(v) && /[a-z]/i.test(v) && !/^[a-z-]+\d?$/i.test(v) && new Set(v).size >= 5 && !/^(https?:|\.{0,2}\/|data:|#)/.test(v);

  // These two look for the fixed part first and then backwards: much faster in large files.
  function* backwards(s, re, before) {
    for (const m of s.matchAll(re)) { const b = before.exec(s.slice(Math.max(0, m.index - 65), m.index)); if (b) yield { index: m.index - b[0].length, value: b[0] + m[0] }; }
  }
  const LOCAL = /(?<![A-Za-z0-9._%+-])[A-Za-z0-9._%+-]{1,64}$/, STREET = /(?<!\p{L})\p{Lu}[\p{L}.'-]{1,30}$/u;
  const EMAIL = /@(?:(?:[A-Za-z0-9-]{1,63}\.){1,5}[A-Za-z]{2,24}(?![A-Za-z0-9@-]))/g;
  const SAFE_MAIL = /^(git|noreply|no-reply|donotreply)@|^support@github\.com$|@users\.noreply\.|[@.]example(\.|$)|@.*\.(test|invalid|localhost|local|example|png|jpe?g|gif|svg|webp|ico|js|mjs|cjs|ts|css|html|json|py|java|kt|txt|xml)$|@(noreply\.github\.com|email\.com|domain\.com|domein\.nl|voorbeeld\.nl|company\.com|test\.com|host\.com)$/i;
  const isPrivateMail = (m) => !!m && m.includes('@') && !SAFE_MAIL.test(m);

  const HOME = /(?:[A-Z]:(?:\\{1,2}|\/)Users(?:\\{1,2}|\/)|(?<![\w.~/-])\/(?:home|Users)\/)([\p{L}\p{N}._-]{2,40})(?![\p{L}\p{N}._-])/gu;
  const ANYONE = /^(user|users|username|name|you|me|naam|gebruiker|jouwnaam|yourname|your-name|runner|runneradmin|public|default|shared|root|ubuntu|node|app|vscode|codespace|circleci|linuxbrew|travis|jovyan|claude|student|docker|git|www|example|test|\.+)$/i;
  const PHONE = /(?<![\d.,+\w-])(?:(?:\+|00)31[ -]?(?:\(0\))?[ -]?[1-9]|0[1-9])(?:[ -]?\d){8}(?![\d\w]|[.,]\d)/g;
  const IBAN = /(?<![A-Za-z0-9])[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){2,7}(?: ?[A-Z0-9]{1,3})?(?![A-Za-z0-9])/g;
  const BSN = /(?:\bbsn\b|burgerservicenummer|sofinummer)[^\d\n]{0,30}(\d{9}|\d{4}[. ]\d{2}[. ]\d{3})(?!\d)/gi;
  const ADDRESS = /(?:straat|laan|weg|plein|singel|gracht|dreef|kade|steeg|dijk|lei) \d{1,4}(?: ?[a-zA-Z])?(?![A-Za-z\u00c0-\u024f\d%°])/g;

  function ibanOk(s) {
    const c = s.replace(/ /g, '');
    if (c.length < 15 || c.length > 34 || (c.startsWith('NL') && !/^NL\d{2}[A-Z]{4}\d{10}$/.test(c))) return false;
    let r = 0;
    for (const ch of c.slice(4) + c.slice(0, 4)) r = Number(String(r) + parseInt(ch, 36)) % 97;
    return r === 1;
  }
  const bsnOk = (s) => { const d = [...s.replace(/\D/g, '')].map(Number); return d.length === 9 && d.reduce((a, x, i) => a + x * (i === 8 ? -1 : 9 - i), 0) % 11 === 0 && new Set(d).size > 1; };
  const mask = (s) => (s.length <= 8 ? '•'.repeat(s.length) : s.slice(0, 4) + '…' + s.slice(-2) + ` (${s.length})`);
  const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const wordsRegex = (words) => {
    const list = words.map((w) => w.trim()).filter((w) => w.length > 1).sort((a, b) => b.length - a.length);
    return list.length ? new RegExp(`(?<![\\p{L}\\p{N}])(?:${list.map((w) => escape(w).replace(/\s+/g, '[\\s_-]+')).join('|')})(?![\\p{L}\\p{N}])`, 'giu') : null;
  };

  // Text rules. loud = only keys and own words, for programs and other binary files.
  function scanText(s, words, { loud = false, env = false, lock = false, only = false } = {}) {
    const hits = [], taken = [];
    let starts = null;
    const lineOf = (at) => {
      if (!starts) { starts = [0]; for (let i = s.indexOf('\n'); i >= 0; i = s.indexOf('\n', i + 1)) starts.push(i + 1); }
      let a = 0, b = starts.length;
      while (b - a > 1) { const m = (a + b) >> 1; if (starts[m] <= at) a = m; else b = m; }
      return a + 1;
    };
    const add = (rule, at, value, extra = {}) => hits.push({ rule, value, line: loud ? 0 : lineOf(at), ...extra });
    const free = (a, b) => !taken.some(([x, y]) => a < y && b > x);
    if (!only) for (const [name, re] of KEYS) for (const m of s.matchAll(re)) {
      if (DUMMY.test(m[0].replace(/^-----.*/, '')) || !free(m.index, m.index + m[0].length)) continue;
      taken.push([m.index, m.index + m[0].length]);
      add('key', m.index, m[0], { shown: name === 'private key' ? m[0] : `${name}: ${mask(m[0])}` });
    }
    if (words) for (const m of s.matchAll(words)) add('word', m.index, m[0], { fold: true });
    if (loud || only) return hits;
    const secret = (re, g, rule) => {
      for (const m of s.matchAll(re)) {
        const v = m[g], end = m.index + m[0].length;
        if (rule === 'key') taken.push([m.index, end]); // user:password@host is never an email address
        if ((rule === 'key' ? DUMMY.test(v) || /^(pass|password|pwd|wachtwoord)$/i.test(v) : !looksSecret(v) || !free(m.index, end))) continue;
        if (rule !== 'key') taken.push([m.index, end]);
        add(rule, m.index, v, { shown: mask(v) });
      }
    };
    secret(URL_PASSWORD, 1, 'key');
    secret(ASSIGN, 2, 'maybeKey');
    if (env) secret(ENV, 1, 'maybeKey');
    if (!lock) for (const m of backwards(s, EMAIL, LOCAL)) if (isPrivateMail(m.value) && free(m.index, m.index + m.value.length)) add('email', m.index, m.value, { fold: true });
    for (const m of s.matchAll(HOME)) if (!ANYONE.test(m[1])) add('homePath', m.index, m[0]);
    for (const m of s.matchAll(IBAN)) if (ibanOk(m[0])) add('iban', m.index, m[0]);
    for (const m of s.matchAll(BSN)) if (bsnOk(m[1])) add('bsn', m.index, m[1]);
    for (const m of s.matchAll(PHONE)) if (new Set(m[0].replace(/\D/g, '')).size > 3 && !'01234567890'.includes(m[0])) add('phone', m.index, m[0]);
    for (const m of backwards(s, ADDRESS, STREET)) add('address', m.index, m.value);
    return hits;
  }

  // Two numbers of 32 bits as one: https://github.com/bryc/code/blob/master/jshash/experimental/cyrb53.js
  function hash(s, from, to) {
    let a = 0xdeadbeef, b = 0x41c6ce57;
    for (let i = from; i < to; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return 4294967296 * (2097151 & b) + (a >>> 0);
  }
  // Versions of one file are mostly the same. memo remembers the lines of earlier versions, so only new lines are searched.
  function scanVersion(s, words, opt, memo) {
    if (!memo || opt.loud) return scanText(s, words, opt);
    const fresh = [], text = [], seen = [], hits = [];
    for (let at = 0, line = 1; at <= s.length; line++) {
      let end = s.indexOf('\n', at);
      if (end < 0) end = s.length;
      const h = hash(s, at, end);
      if (!memo.has(h)) { memo.set(h, null); fresh.push(h); text.push(s.slice(at, end)); }
      seen.push(h);
      at = end + 1;
    }
    for (const x of scanText(text.join('\n'), null, opt)) { const h = fresh[x.line - 1]; memo.set(h, [...(memo.get(h) || []), x]); }
    seen.forEach((h, i) => { for (const x of memo.get(h) || []) hits.push({ ...x, line: i + 1 }); });
    return words ? hits.concat(scanText(s, words, { ...opt, only: true })) : hits; // own words can run over two lines
  }

  // Names of files that usually hold keys.
  const KEY_FILE = /(^|\/)(\.env(\.(?!example|sample|template|dist)[\w.-]+)?|id_(rsa|dsa|ecdsa|ed25519)|\.git-credentials|\.netrc|_netrc|\.pgpass|[^/]+\.(pem|p12|pfx|keystore|jks|ppk|kdbx))$/i;
  const MAYBE_FILE = /(^|\/)[^/]*(wachtwoord|password|credential|secret)[^/]*\.(txt|json|ya?ml|csv|ini|docx?|xlsx?)$/i;
  function scanName(path, words) {
    const hits = [], name = path.split('/').pop();
    if (KEY_FILE.test(path)) hits.push({ rule: 'keyFile', value: name });
    else if (MAYBE_FILE.test(path)) hits.push({ rule: 'maybeKey', value: name });
    if (/\.(ab1|abi|fsa|hid)$/i.test(name)) hits.push({ rule: 'trace', value: name });
    if (words) for (const m of path.matchAll(words)) hits.push({ rule: 'word', value: m[0], fold: true });
    return hits.map((h) => ({ line: 0, ...h }));
  }

  // ---------- photos and video ----------

  const latin = (b) => new TextDecoder('latin1').decode(b);
  function find(b, codes, from = 0) {
    for (let i = b.indexOf(codes[0], from); i >= 0; i = b.indexOf(codes[0], i + 1)) if (codes.every((c, k) => b[i + k] === c)) return i;
    return -1;
  }
  function tiff(b) { // Exif block: https://www.media.mit.edu/pia/Research/deepview/exif.html
    const out = {}, le = b[0] === 0x49, v = new DataView(b.buffer, b.byteOffset, b.byteLength);
    if (!((le && b[1] === 0x49) || (b[0] === 0x4d && b[1] === 0x4d)) || v.getUint16(2, le) !== 42) return out;
    const SIZE = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8];
    const dir = (at) => {
      const tags = new Map();
      if (!at || at + 2 > b.length) return tags;
      const n = v.getUint16(at, le);
      for (let i = 0; i < n && at + 14 + i * 12 <= b.length; i++) {
        const e = at + 2 + i * 12, type = v.getUint16(e + 2, le), count = v.getUint32(e + 4, le), len = (SIZE[type] || 1) * count;
        const p = len <= 4 ? e + 8 : v.getUint32(e + 8, le);
        if (p + len > b.length) continue;
        tags.set(v.getUint16(e, le), type === 2 ? new TextDecoder().decode(b.subarray(p, p + count)).replace(/\0[^]*$/, '').trim()
          : type === 5 ? Array.from({ length: count }, (_, k) => v.getUint32(p + k * 8, le) / v.getUint32(p + k * 8 + 4, le))
            : type === 4 || type === 13 ? v.getUint32(p, le) : null);
      }
      return tags;
    };
    const main = dir(v.getUint32(4, le)), exif = dir(main.get(0x8769)), gps = dir(main.get(0x8825));
    const deg = (a, ref) => (Array.isArray(a) && a.length === 3 && a.every(Number.isFinite) ? (a[0] + a[1] / 60 + a[2] / 3600) * (/[SW]/.test(ref) ? -1 : 1) : NaN);
    const lat = deg(gps.get(2), gps.get(1)), lon = deg(gps.get(4), gps.get(3));
    if (lat || lon) out.gps = `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
    out.people = [main.get(0x13b), exif.get(0xa430)].filter((x) => typeof x === 'string' && x);
    return out;
  }
  const IMAGE = /\.(jpe?g|png|webp|heic|heif|avif|tiff?|dng)$/i, VIDEO = /\.(mp4|mov|m4v|3gp|m4a)$/i;
  function scanMedia(path, b) {
    const hits = [], add = (rule, value) => { if (!hits.some((h) => h.rule === rule && h.value === value)) hits.push({ rule, value, line: 0 }); };
    const blocks = [];
    if (/\.(tiff?|dng)$/i.test(path)) blocks.push(b);
    else {
      for (let i = find(b, [0x45, 0x78, 0x69, 0x66, 0, 0]); i >= 0; i = find(b, [0x45, 0x78, 0x69, 0x66, 0, 0], i + 6)) blocks.push(b.subarray(i + 6)); // "Exif" + 2 zero bytes
      const png = find(b, [0x65, 0x58, 0x49, 0x66]), webp = find(b, [0x45, 0x58, 0x49, 0x46]); // eXIf, EXIF
      if (png > 0) blocks.push(b.subarray(png + 4));
      if (webp > 0) blocks.push(b.subarray(webp + 8));
    }
    if (IMAGE.test(path)) for (const x of blocks) {
      try { const t = tiff(x); if (t.gps) add('location', t.gps); (t.people || []).forEach((p) => add('property', p)); } catch { /* not a real Exif block */ }
    }
    const s = latin(b);
    for (const m of s.matchAll(/exif:GPSLatitude(?:="|>)([^"<]{1,40})/g)) add('location', m[1]);
    if (VIDEO.test(path)) for (const m of s.matchAll(/[+-]\d{2}\.\d{2,8}[+-]\d{3}\.\d{2,8}(?:[+-][\d.]{1,10})?\//g)) add('location', m[0]);
    return hits;
  }

  // ---------- Word, Excel, PowerPoint, zip and PDF ----------

  const ZIP = /\.(docx|dotx|docm|xlsx|xlsm|pptx|potx|odt|ods|odp|zip)$/i;
  const MAX = 40e6;
  async function unzip(b, inflateRaw) {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength), out = [];
    let end = b.length - 22;
    while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
    if (end < 0) throw new Error('zip');
    let p = v.getUint32(end + 16, true), total = 0, all = true;
    for (let i = v.getUint16(end + 10, true); i > 0; i--) {
      const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), full = v.getUint32(p + 24, true), at = v.getUint32(p + 42, true);
      const nameLen = v.getUint16(p + 28, true), name = new TextDecoder().decode(b.subarray(p + 46, p + 46 + nameLen)), locked = v.getUint16(p + 8, true) & 1;
      p += 46 + nameLen + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
      if (name.endsWith('/')) continue;
      total += full;
      if (locked || total > MAX || (method !== 0 && method !== 8)) { all = false; continue; }
      const start = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), raw = b.subarray(start, start + size);
      out.push({ name, data: method ? await inflateRaw(raw) : raw });
    }
    return { out, all };
  }
  const xmlText = (s) => s.replace(/<\/(?:w:p|a:p|text:p|si|row)>/g, '\n').replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  const TOOL = /^(python-docx|openpyxl|docx4j|apache poi|un-named|microsoft office user|user|gebruiker|unknown|claude|pandoc|libreoffice.*|)$/i;

  // Scans one file. tools: { inflateRaw }. words: from wordsRegex.
  async function scan(path, b, words, tools, memo = null, inside = false) {
    const env = /(^|\/)(\.env[^/]*|[^/]+\.(env|ini|cfg|conf|properties|toml|ya?ml))$|wachtwoord|password/i.test(path);
    const unread = (note) => ({ rule: 'unread', value: path.split('/').pop(), note, line: 0 });
    if (!b) return [unread('damaged')];
    if (b.length > MAX) return [unread('large')];
    if (ZIP.test(path)) {
      try {
        const { out, all } = await unzip(b, tools.inflateRaw), hits = all ? [] : [unread('zip')];
        for (const f of out) {
          if (/^(word|xl|ppt)\/|^content\.xml$/.test(f.name) && /\.xml$/.test(f.name)) hits.push(...scanText(xmlText(new TextDecoder().decode(f.data)), words).map((h) => ({ ...h, line: 0, inside: f.name })));
          else if (/^(docProps\/core|meta)\.xml$/.test(f.name)) {
            const s = new TextDecoder().decode(f.data);
            for (const m of s.matchAll(/<(dc:creator|cp:lastModifiedBy|meta:initial-creator)[^>]*>([^<]*)</g)) if (!TOOL.test(m[2].trim())) hits.push({ rule: 'property', value: m[2].trim(), line: 0 });
          } else if (ZIP.test(f.name) && inside) hits.push(unread('zip'));
          else hits.push(...[...scanName(f.name, words), ...await scan(f.name, f.data, words, tools, null, true)].map((h) => ({ ...h, inside: f.name })));
        }
        return hits;
      } catch { return [unread('damaged')]; }
    }
    if (IMAGE.test(path) || VIDEO.test(path)) return [...scanMedia(path, b), ...scanText(latin(b), null, { loud: true })];
    if (/\.pdf$/i.test(path)) {
      const s = latin(b), hits = [unread('pdf'), ...scanText(s, words, { loud: true })];
      for (const m of s.matchAll(/\/Author\s*\(((?:\\.|[^\\)]){1,200})\)/g)) {
        const name = m[1].startsWith('\xfe\xff') ? m[1].slice(2).replace(/\0/g, '') : m[1];
        if (!TOOL.test(name.trim())) hits.push({ rule: 'property', value: name.trim(), line: 0 });
      }
      return hits;
    }
    if (/\.(7z|rar|gz|tgz|xz|bz2|bundle|doc|xls|ppt)$/i.test(path)) return [unread('packed'), ...scanText(latin(b), words, { loud: true })];
    if (b[0] === 0xff && b[1] === 0xfe) return scanText(new TextDecoder('utf-16le').decode(b), words, { env });
    if (b[0] === 0xfe && b[1] === 0xff) return scanText(new TextDecoder('utf-16be').decode(b), words, { env });
    const lock = /(^|\/)(package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|composer\.lock)$/.test(path); // addresses of package authors
    const binary = b.subarray(0, 8000).includes(0);
    return scanVersion(binary ? latin(b) : new TextDecoder().decode(b), words, { loud: binary, env, lock }, memo);
  }
  return { LEVEL, scan, scanText, scanName, wordsRegex, isPrivateMail, mask };
})();
if (typeof module !== 'undefined') module.exports = Rules;
