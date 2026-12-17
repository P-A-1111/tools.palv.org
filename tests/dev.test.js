/* Node tests for the DEV family: node app/tests/dev.test.js */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const d = require(path.join(__dirname, '..', 'static', 'families', 'dev.js'));

let passed = 0;
function eq(actual, expected, msg) { assert.deepStrictEqual(actual, expected, msg); passed++; }
function ok(cond, msg) { assert.ok(cond, msg); passed++; }
function throws(fn, re, msg) { assert.throws(fn, re, msg); passed++; }

/* mapping: existing entries are dev-family; new tools live in additions-dev.json */
{
  const map = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'mappings', 'dev.json'), 'utf8'));
  ok(Object.keys(map).length > 0);
  ok(Object.values(map).every(v => v.family === 'dev' && typeof v.engine === 'string'));
}

/* basics */
eq(d.slugify('Olá, Mundo! 2026 — Teste'), 'ola-mundo-2026-teste');
eq(d.b64encode('héllo ✓'), Buffer.from('héllo ✓', 'utf8').toString('base64'));
eq(d.b64decode(d.b64encode('héllo ✓')), 'héllo ✓');
eq(d.b64urlDecode(d.b64urlEncode('{"a":"+/=?"}')), '{"a":"+/=?"}');
ok(!/[+/=]/.test(d.b64urlEncode('þÿþÿ')), 'base64url alphabet');
eq(d.escHtml('<a href="x">&\''), '&lt;a href=&quot;x&quot;&gt;&amp;&#39;');

/* color */
eq(d.hexToRgba('#6c5ce7'), {r:108, g:92, b:231, a:1});
eq(d.hexToRgba('#f00'), {r:255, g:0, b:0, a:1});
eq(d.rgbaToHex(108, 92, 231), '#6c5ce7');
eq(d.rgbaToHex(255, 0, 0, 0.5), '#ff000080');
eq(d.parseRgba('rgba(10, 20, 30, 0.5)'), {r:10, g:20, b:30, a:0.5});
eq(d.mixColors({r:0,g:0,b:0}, {r:255,g:255,b:255}, 0.5), {r:128,g:128,b:128,a:1});
eq(d.colorShades('#000000', 3), ['#ffffff', '#000000', '#000000']);
eq(d.colorShades('#808080', 5).length, 5);
throws(() => d.hexToRgba('nope'), /Invalid HEX/);

/* CSV / JSON */
eq(d.parseCSV('a,b\n"x,y","line1\nline2"\n1,2'),
   [['a','b'], ['x,y','line1\nline2'], ['1','2']]);
eq(d.csvToJson('name,age,ok\nAda,36,true', {types:true}),
   [{name:'Ada', age:36, ok:true}]);
eq(d.csvToJson('a;b\n1;2', {}), [{a:'1', b:'2'}], 'semicolon auto-detect');
eq(d.jsonToCsv([{a:1, b:'x,y'}, {a:2, c:true}]), 'a,b,c\n1,"x,y",\n2,,true');
eq(d.csvToJson(d.jsonToCsv([{a:'1', b:'2'}]), {}), [{a:'1', b:'2'}], 'CSV roundtrip');
throws(() => d.parseCSV('a\n"unclosed'), /Unclosed/);

/* YAML subset */
eq(d.parseYAML('name: Ada\nage: 36\nskills:\n  - math\n  - code\naddr:\n  city: London\nadmin: true\nnick: null'),
   {name:'Ada', age:36, skills:['math','code'], addr:{city:'London'}, admin:true, nick:null});
eq(d.parseYAML('items:\n  - id: 1\n    ok: true\n  - id: 2\n    ok: false'),
   {items:[{id:1, ok:true}, {id:2, ok:false}]}, 'list of maps');
eq(d.parseYAML('a: [1, 2, {b: c}]\nd: {e: f}'), {a:[1,2,{b:'c'}], d:{e:'f'}}, 'flow');
eq(d.parseYAML('text: |\n  line one\n  line two\nother: "quoted: value"'),
   {text:'line one\nline two\n', other:'quoted: value'}, 'block scalar');
eq(d.parseYAML('- a\n- b'), ['a','b']);
throws(() => d.parseYAML('a: &anchor 1'), /subset/, 'anchors rejected honestly');
throws(() => d.parseYAML('a:\n\tb: 1'), /tabs/);
{
  const obj = {name:'Ada Lovelace', n:42, f:1.5, ok:true, nil:null,
    list:[1,'two', {deep:[3]}], nested:{a:{b:'c'}}, tricky:'yes: no # maybe'};
  eq(d.parseYAML(d.jsonToYamlText(obj)), obj, 'JSON->YAML->JSON roundtrip');
}

/* JSON diff / line diff */
eq(d.jsonDiff({a:1,b:2}, {a:1,b:3,c:4}),
   [{path:'$.b',type:'changed',from:2,to:3},{path:'$.c',type:'added',to:4}]);
eq(d.jsonDiff({a:[1,2]}, {a:[1,2]}), []);
eq(d.lineDiff('a\nb\nc', 'a\nx\nc').map(o => o.type + o.text),
   [' a', '-b', '+x', ' c']);

/* Markdown */
{
  const html = d.markdownToHtml('# Hi\n\n**bold** *it* `x<y` [ok](https://e.com) [bad](javascript:alert(1))\n\n- one\n- two\n\n> quote\n\n```\n<a>\n```');
  ok(html.includes('<h1>Hi</h1>') && html.includes('<strong>bold</strong>'));
  ok(html.includes('<code>x&lt;y</code>'), 'code escaped');
  ok(html.includes('href="https://e.com"') && !html.includes('javascript:'), 'unsafe link dropped');
  ok(html.includes('<ul><li>one</li><li>two</li></ul>'));
  ok(html.includes('<blockquote>') && html.includes('&lt;a&gt;'), 'raw HTML escaped');
  const table = d.markdownToHtml('| A | B |\n|---|---:|\n| 1 | 2 |');
  ok(table.includes('<th style="text-align:left">A</th>') &&
     table.includes('<td style="text-align:right">2</td>'), 'table aligns');
}
eq(d.markdownTable([['A','B'],['1','x|y']], 'center'),
   '| A | B |\n| :---: | :---: |\n| 1 | x\\|y |');
{
  const md = d.htmlToMarkdown('<h1>Hi</h1><p>a <strong>b</strong> <a href="https://e.com">link</a></p><ul><li>one</li><li>two</li></ul><script>alert(1)</script>');
  ok(md.includes('# Hi') && md.includes('**b**') && md.includes('[link](https://e.com)'));
  ok(md.includes('- one') && !md.includes('alert'), 'script dropped');
}

/* formatters / minifiers: strings, templates, regex preserved */
eq(d.minifyCode('const s = "a  b"; // gone\nlet x = a + +b;', 'js'),
   'const s="a  b";let x=a+ +b;');
eq(d.minifyCode('const t = `hi ${ name } !`; const r = /a{2}\\/b/g;', 'js'),
   'const t=`hi ${ name } !`;const r=/a{2}\\/b/g;');
eq(d.minifyCode('.a > .b { width: calc(100% - 10px); content: "x; y"; }', 'css'),
   '.a>.b{width:calc(100% - 10px);content:"x; y"}');
eq(d.minifyCode('.a .b { color: red; }', 'css'), '.a .b{color:red}', 'descendant space kept');
eq(d.formatJS('function f(a){if(a){return 1;}return 2;}'),
   'function f(a) {\n  if(a) {\n    return 1;\n  }\n  return 2;\n}\n');
ok(d.formatCSS('.a{color:red}').includes('  color:red'));
eq(d.minifyHTML('<div>  <p>hi   there</p> <!-- c --> <pre>  keep  </pre></div>'),
   '<div><p>hi there</p><pre>  keep  </pre></div>');
ok(d.formatHTML('<div><p>hi</p></div>').includes('  <p>'));
ok(d.formatSQL('select id from users where x=1').startsWith('SELECT id\nFROM users\nWHERE'));

/* hashes: known vectors */
eq(d.md5('abc'), '900150983cd24fb0d6963f7d28e17f72');
eq(d.md5(''), 'd41d8cd98f00b204e9800998ecf8427e');
eq(d.sha224('abc'), '23097d223405d8228642a477bda255b32aadbce4bda0b3f7e36c9da7');
eq(d.sha256Pure('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
eq(d.sha3('', 256), 'a7ffc6f8bf1ed76651c14756a061d662f580ff4de43b49fa82d80a4b80f8434a');
eq(d.sha3('abc', 256), '3a985da74fe225b2045c172d6bd390bd855f086e3e9d525b46bfe24511431532');
eq(d.sha3('abc', 224), 'e642824c3f8cf24ad09234ee7d3c766fc9a3a5168d0c94ad73b46fdf');
eq(d.sha3('abc', 384), 'ec01498288516fc926459f58e2c6ad8df9b473cb0fc08c2596da7cf0e49be4b298d88cea927ac7f539f1edf228376d25');
eq(d.sha3('abc', 512), 'b751850b1a57168a5693cd924b6b096e08f621827444f70d884f5d0240d2712e10e116e9192af3c91a7ec57647e3934057340b4cf408d5a56592f8274eec53f0');
eq(d.crc32('123456789'), 'cbf43926');
eq(d.ntlm('password'), '8846F7EAEE8FB117AD06BDD830B7586C');
ok(d.identifyHash('5d41402abc4b2a76b9719d911017c592').includes('MD5'));
ok(d.identifyHash('$2b$12$' + 'a'.repeat(53)).join().includes('bcrypt'));
ok(d.identifyHash('a'.repeat(64)).includes('SHA-256'));

/* password */
{
  const r = d.generatePassword(24, {lower:true, upper:true, digits:true, symbols:true});
  eq(r.password.length, 24);
  ok(/[a-z]/.test(r.password) && /[A-Z]/.test(r.password) && /\d/.test(r.password));
  ok(r.entropyBits > 100);
  throws(() => d.generatePassword(10, {}), /at least one/);
}

/* barcode */
eq(d.CODE128_PATTERNS.length, 107);
ok(d.CODE128_PATTERNS.every((p, i) =>
  [...p].reduce((a, c) => a + +c, 0) === (i === 106 ? 13 : 11)), 'pattern widths sum to 11 (stop 13)');
{
  const b = d.code128Bits('HELLO');
  eq(b.values, [104, 40, 37, 44, 44, 47, 40, 106]);
  eq(b.checksum, 40);
  eq(b.bits.length, 7 * 11 + 13);
  throws(() => d.code128Bits('olá'), /printable ASCII/);
  const e = d.ean13Bits('590123412345');
  eq(e.digits, '5901234123457'); // classic EAN-13 example
  eq(e.bits.length, 95);
  ok(e.bits.startsWith('101') && e.bits.endsWith('101'));
  throws(() => d.ean13Bits('5901234123450'), /check digit/);
}

/* QR: structure + independent extraction (unmask, deinterleave, RS syndrome, payload) */
const QR_EC = [0,10,16,26,18,24,16,18,22,22,26];
const QR_BLOCKS = [0,1,1,1,2,2,4,4,4,5,5];
const QR_ALIGN = [[],[],[6,18],[6,22],[6,26],[6,30],[6,34],[6,22,38],[6,24,42],[6,26,46],[6,28,50]];
function extractQrPayload(qr) {
  const {size, version, modules} = qr;
  // read format bits back from the first copy
  let bits = 0;
  const setBit = (i, v) => { if (v) bits |= (1 << i); };
  for (let i = 0; i <= 5; i++) setBit(i, modules[i][8]);
  setBit(6, modules[7][8]); setBit(7, modules[8][8]); setBit(8, modules[8][7]);
  for (let i = 9; i < 15; i++) setBit(i, modules[8][14 - i]);
  assert.strictEqual(bits, qr.formatBits, 'format bits placed correctly');
  const data5 = (bits ^ 0x5412) >> 10;
  assert.strictEqual(data5 >> 3, 0, 'ECC level M indicator (00)');
  assert.strictEqual(data5 & 7, qr.mask, 'mask in format info matches');
  // BCH check
  let rem = data5;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ (((rem >>> 9) & 1) ? 0x537 : 0);
  assert.strictEqual(((data5 << 10) | rem) ^ 0x5412, bits, 'format BCH valid');
  // function-module map
  const fn = Array.from({length:size}, () => new Array(size).fill(false));
  for (let i = 0; i < size; i++) { fn[6][i] = true; fn[i][6] = true; }
  for (let y = 0; y <= 8; y++) for (let x = 0; x <= 8; x++) fn[y][x] = true;
  for (let y = 0; y <= 8; y++) for (let x = size - 8; x < size; x++) fn[y][x] = true;
  for (let y = size - 8; y < size; y++) for (let x = 0; x <= 8; x++) fn[y][x] = true;
  for (const cy of QR_ALIGN[version]) for (const cx of QR_ALIGN[version]) {
    if ((cx <= 8 && cy <= 8) || (cx >= size - 9 && cy <= 8) || (cx <= 8 && cy >= size - 9)) continue;
    for (let y = cy - 2; y <= cy + 2; y++) for (let x = cx - 2; x <= cx + 2; x++) fn[y][x] = true;
  }
  if (version >= 7) {
    for (let y = 0; y < 6; y++) for (let x = size - 11; x < size - 8; x++) { fn[y][x] = true; fn[x][y] = true; }
  }
  const maskBit = (x, y) => [ (x+y)%2===0, y%2===0, x%3===0, (x+y)%3===0,
    (Math.floor(x/3)+Math.floor(y/2))%2===0, (x*y)%2+(x*y)%3===0,
    ((x*y)%2+(x*y)%3)%2===0, ((x+y)%2+(x*y)%3)%2===0 ][qr.mask];
  const rawBits = [];
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) for (let j = 0; j < 2; j++) {
      const x = right - j;
      const y = ((right + 1) & 2) === 0 ? size - 1 - vert : vert;
      if (!fn[y][x]) rawBits.push(modules[y][x] !== maskBit(x, y) ? 1 : 0);
    }
  }
  const codewords = [];
  for (let i = 0; i + 8 <= rawBits.length; i += 8)
    codewords.push(rawBits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
  // deinterleave
  const numBlocks = QR_BLOCKS[version], ecLen = QR_EC[version];
  const dataTotal = codewords.length - ecLen * numBlocks;
  const shortLen = Math.floor(dataTotal / numBlocks), longCount = dataTotal % numBlocks;
  const blockLens = Array.from({length:numBlocks},
    (_, i) => shortLen + (i >= numBlocks - longCount ? 1 : 0));
  const blocks = blockLens.map(() => []);
  let idx = 0;
  for (let i = 0; i < Math.max(...blockLens); i++)
    for (let b = 0; b < numBlocks; b++) if (i < blockLens[b]) blocks[b].push(codewords[idx++]);
  const eccs = Array.from({length:numBlocks}, () => []);
  for (let i = 0; i < ecLen; i++)
    for (let b = 0; b < numBlocks; b++) eccs[b].push(codewords[idx++]);
  const divisor = d.rsDivisor(ecLen);
  blocks.forEach((blk, b) => {
    const syndrome = d.rsRemainder([...blk, ...eccs[b]], divisor);
    assert.ok(syndrome.every(v => v === 0), 'RS syndrome zero for block ' + b);
  });
  const data = blocks.flat();
  const bitStr = data.map(c => c.toString(2).padStart(8, '0')).join('');
  assert.strictEqual(bitStr.slice(0, 4), '0100', 'byte mode indicator');
  const lenBits = version <= 9 ? 8 : 16;
  const len = parseInt(bitStr.slice(4, 4 + lenBits), 2);
  const bytes = [];
  for (let i = 0; i < len; i++)
    bytes.push(parseInt(bitStr.slice(4 + lenBits + i * 8, 4 + lenBits + (i + 1) * 8), 2));
  return Buffer.from(bytes).toString('utf8');
}
eq(d.qrDataCodewords(new TextEncoder().encode('A'), 1).slice(0, 5),
   [0x40, 0x14, 0x10, 0xec, 0x11], 'known data codewords for "A"');
for (const text of ['A', 'HELLO WORLD', 'https://tools.palv.org',
                    'x'.repeat(100), 'áé-✓-'.repeat(10), 'y'.repeat(213)]) {
  const qr = d.qrEncode(text);
  eq(qr.size, qr.version * 4 + 17);
  ok(qr.modules[0][0] && qr.modules[0][6] && !qr.modules[1][1] && qr.modules[3][3],
     'finder pattern');
  ok(qr.modules[qr.size - 8][8], 'dark module');
  eq(extractQrPayload(qr), text, 'QR roundtrip v' + qr.version + ' len ' + text.length);
}
eq(d.qrEncode('y'.repeat(213)).version, 10);
throws(() => d.qrEncode('y'.repeat(214)), /too long/);

/* HAR */
{
  const har = {log:{entries:[{time:12,
    request:{method:'GET', url:'https://e.com/?token=abc&ok=1',
      headers:[{name:'Authorization', value:'Bearer x'}, {name:'Accept', value:'*/*'}],
      cookies:[{name:'session', value:'s'}],
      queryString:[{name:'token', value:'abc'}, {name:'ok', value:'1'}]},
    response:{status:200, headers:[{name:'Set-Cookie', value:'a=b'}],
      content:{size:2048, mimeType:'text/html'}}}]}};
  const {har:clean, removed} = d.sanitizeHAR(har);
  ok(removed >= 4, 'removed count');
  const s = JSON.stringify(clean);
  ok(!s.includes('Bearer') && !s.includes('a=b') && s.includes('REDACTED') && s.includes('Accept'));
  eq(d.harEntries(har), [{method:'GET', url:'https://e.com/?token=abc&ok=1',
    status:200, time:12, size:2048, mime:'text/html'}]);
  throws(() => d.harEntries({}), /log\.entries/);
}

/* sorting */
for (const algo of ['bubble', 'selection', 'insertion']) {
  const steps = d.sortingSteps([5, 2, 9, 1, 7], algo);
  eq(steps[steps.length - 1].arr, [1, 2, 5, 7, 9], algo + ' sorts');
  ok(steps.every(s => [...s.arr].sort((a, b) => a - b).join() === '1,2,5,7,9'),
     algo + ' steps are permutations');
}


/* ---- dev additions ---- */
{
  const add = JSON.parse(fs.readFileSync(
    path.join(__dirname, '..', 'data', 'additions-dev.json'), 'utf8'));
  eq(add.length, 39, '39 new dev tools');
  eq(new Set(add.map(x => x.slug)).size, 39, 'addition slugs unique');
  ok(add.every(x => x.family === 'dev' && x.name && x.category &&
    ['devTool','transform','color','qr','hash'].includes(x.engine) &&
    x.config && typeof x.config === 'object'), 'additions well-formed');
  const desc = JSON.parse(fs.readFileSync(
    path.join(__dirname, '..', 'data', 'descriptions-dev.json'), 'utf8'));
  const kept = ('barcode-generator,base64-encode-decode,bulk-qr-code-generator,' +
    'code-to-image-converter,color-shades-generator,css-background-pattern-generator,' +
    'css-border-radius-generator,css-box-shadow-generator,css-clip-path-generator,' +
    'css-cubic-bezier-generator,css-formatter,css-glassmorphism-generator,' +
    'css-gradient-generator,css-loader-generator,css-minifier,css-triangle-generator,' +
    'csv-editor,csv-to-json,har-viewer,hash-identifier,hex-to-rgba-converter,' +
    'html-editor,html-formatter,html-minifier,html-to-markdown,javascript-formatter,' +
    'javascript-minifier,json-diff,json-editor,json-formatter,json-to-csv,json-to-yaml,' +
    'json-validator,jwt-encoder-decoder,markdown-editor,markdown-table-generator,' +
    'markdown-to-html,password-generator,qr-code-generator,rgba-to-hex-converter,' +
    'slug-generator,sorting-algorithm-visualizer,url-encode-decode,yaml-to-json').split(',');
  eq(Object.keys(desc).sort(), [...kept, ...add.map(x => x.slug)].sort(),
     'descriptions cover exactly kept + new dev tools');
  for (const [slug, v] of Object.entries(desc)) {
    ok(v.meta.length >= 130 && v.meta.length <= 160, slug + ' meta 130-160 chars');
    ok(Array.isArray(v.about) && v.about.length && Array.isArray(v.how) &&
       v.example && 'input' in v.example && 'output' in v.example &&
       Array.isArray(v.notes) && Array.isArray(v.faq), slug + ' description shape');
  }
}

/* uuid / ulid / token */
ok(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(d.uuidV4()), 'uuid v4 shape');
eq(d.uuidV7(1700000000000, new Uint8Array(16)), '018bcfe5-6800-7000-8000-000000000000');
ok(d.uuidV7(2000) > d.uuidV7(1000), 'uuid v7 sorts by time');
eq(d.ulid(1700000000000, new Uint8Array(10)), '01HF7YAT000000000000000000');
eq(d.ulidTimestamp('01HF7YAT000000000000000000'), 1700000000000);
ok(/^[0-9A-HJKMNP-TV-Z]{26}$/.test(d.ulid()), 'ulid shape');
throws(() => d.ulidTimestamp('nope'), /26 Crockford/);
eq(d.generateToken(8, 'hex', new Uint8Array([0xde,0xad,0xbe,0xef])), 'deadbeef');
eq(d.generateToken(32, 'alphanumeric').length, 32);
ok(/^[A-Za-z0-9_-]+$/.test(d.generateToken(64, 'base64url')));
throws(() => d.generateToken(0, 'hex'), /between 1 and 4096/);

/* cron */
eq(d.describeCron('30 9 * * 1-5'), 'At 09:30, on MON, TUE, WED, THU, FRI');
eq(d.describeCron('@daily'), 'At 00:00');
eq(d.nextCronRuns('*/15 * * * *', new Date('2026-01-01T10:07:00'), 3)
     .map(x => x.getMinutes()), [15, 30, 45]);
eq(d.nextCronRuns('0 0 29 2 *', new Date('2025-01-01T00:00:00'), 1)[0].getFullYear(), 2028);
{ // dom/dow OR rule: 1st of month OR Monday
  const runs = d.nextCronRuns('0 12 1 * 1', new Date('2026-01-02T00:00:00'), 2);
  eq(runs.map(x => x.getDate()), [5, 12], 'Mondays match even when not the 1st'); }
eq(d.parseCron('0 9 * JAN MON').month, new Set([1]));
throws(() => d.parseCron('61 * * * *'), /out of range/);
throws(() => d.parseCron('* * * *'), /5 fields/);
throws(() => d.parseCron('@reboot'), /no schedule/);

/* subnet / chmod */
{
  const s = d.subnetCalc('192.168.1.10/24');
  eq([s.network, s.broadcast, s.firstHost, s.lastHost, s.usableHosts, s.netmask],
     ['192.168.1.0','192.168.1.255','192.168.1.1','192.168.1.254',254,'255.255.255.0']);
  eq(d.subnetCalc('10.0.0.5', '255.255.255.0').cidr, '10.0.0.0/24');
  eq(d.subnetCalc('172.16.3.9/12').network, '172.16.0.0');
  eq(d.subnetCalc('8.8.8.8/32').usableHosts, 1);
  throws(() => d.subnetCalc('999.1.1.1/24'), /Invalid IPv4/);
  throws(() => d.subnetCalc('10.0.0.1', '255.0.255.0'), /not contiguous/);
  throws(() => d.subnetCalc('10.0.0.1/33'), /prefix 0-32/);
}
eq(d.chmodParse('755').symbolic, 'rwxr-xr-x');
eq(d.chmodParse('4755').symbolic, 'rwsr-xr-x');
eq(d.chmodParse('1755').special, ['sticky']);
eq(d.chmodParse('rwxr-xr-x').octal, '755');
eq(d.chmodParse('-rw-r--r--').octal, '644');
eq(d.chmodParse('rwsr-xr-x').octal, '4755');
throws(() => d.chmodParse('999'), /octal like 755/);

/* reference tables */
eq(d.searchHttp('404')[0].text, 'Not Found');
eq(d.searchHttp('teapot')[0].code, 418);
eq(d.searchHttp('').length, 60);
eq(d.searchMime('png')[0].type, 'image/png');
eq(d.searchMime('.json')[0].type, 'application/json');
ok(d.searchMime('image/').every(x => x.type.startsWith('image/')));

/* converters */
eq(d.parseTimestamp('1700000000', 'auto').iso, '2023-11-14T22:13:20.000Z');
eq(d.parseTimestamp('1700000000000', 'auto').detectedUnit, 'ms');
eq(d.parseTimestamp('2023-11-14T22:13:20Z').seconds, 1700000000);
eq(d.relativeTime(1000, 1000 + 3600), '1 hour ago');
throws(() => d.parseTimestamp('not a date'), /Not a Unix timestamp/);
eq(d.baseConvert('255', 10, 16), 'ff');
eq(d.baseConvert('ff', 16, 2), '11111111');
eq(d.baseConvert('-1010', 2, 10), '-10');
eq(d.baseConvert('9007199254740993', 10, 16), '20000000000001', 'BigInt precision');
throws(() => d.baseConvert('8', 8, 10), /not valid in base 8/);
eq(d.toRoman(1994), 'MCMXCIV');
eq(d.fromRoman('MCMXCIV'), 1994);
eq(d.fromRoman(d.toRoman(3999)), 3999);
throws(() => d.toRoman(4000), /1-3999/);
throws(() => d.fromRoman('IIII'), /Not a standard/);

/* color / contrast */
eq(d.parseColor('rgb(108, 92, 231)'), {r:108, g:92, b:231, a:1});
eq(d.parseColor('hsl(120, 100%, 25%)'), {r:0, g:128, b:0, a:1});
eq(d.colorFormats({r:255, g:0, b:0, a:1}).cmyk, 'cmyk(0%, 100%, 100%, 0%)');
eq(d.colorFormats(d.parseColor('#6c5ce7')).hsl, 'hsl(247, 74%, 63%)');
ok(Math.abs(d.contrastRatio(d.parseColor('#000'), d.parseColor('#fff')) - 21) < 0.01);
ok(Math.abs(d.contrastRatio(d.parseColor('#767676'), d.parseColor('#fff')) - 4.54) < 0.02,
   'known #767676 on white ratio');
eq(d.contrastVerdict(4.6)[0][1], 'pass');
eq(d.contrastVerdict(3.2)[0][1], 'fail');
throws(() => d.parseColor('banana'), /Use #hex/);

/* text encodings */
eq(d.natoEncode('SOS 9'), 'Sierra Oscar Sierra / Niner');
eq(d.natoDecode('Sierra Oscar Sierra / Niner'), 'sos 9');
throws(() => d.natoDecode('Banana'), /Unknown NATO word/);
ok(d.unicodeLines('é')[0].includes('U+00E9'));
eq(d.decodeUnicodeEscapes('\\u0041\\u{1F600}&#x2713;&#65;'), 'A😀✓A');
eq(d.basicAuthHeader('ada', 's3cret'), 'Authorization: Basic YWRhOnMzY3JldA==');
eq(d.decodeBasicAuth('Basic YWRhOnMzY3JldA=='), {user:'ada', password:'s3cret'});
{
  const u = d.parseUrlParts('https://user@example.com:8080/p?q=hello+world&lang=en#s');
  eq([u.hostname, u.port, u.pathname, u.hash], ['example.com','8080','/p','#s']);
  eq(u.query, [['q','hello world'],['lang','en']]);
  eq(d.parseUrlParts('example.com/x').assumed, true);
  throws(() => d.parseUrlParts('http://'), /does not parse/);
}

/* base32 / base58 / hexdump */
eq(d.base32Encode('foobar'), 'MZXW6YTBOI======'); // RFC 4648 vector
eq(d.base32Encode('f'), 'MY======');
eq(new TextDecoder().decode(d.base32Decode('MZXW6YTBOI======')), 'foobar');
throws(() => d.base32Decode('MZXW6!'), /A-Z and 2-7/);
eq(d.base58Encode('Hello World!'), '2NEpo7TZRRrLZSi2U');
eq(new TextDecoder().decode(d.base58Decode('2NEpo7TZRRrLZSi2U')), 'Hello World!');
eq(d.base58Encode(new Uint8Array([0,0,1])), '112');
eq([...d.base58Decode('112')], [0,0,1]);
throws(() => d.base58Decode('0OIl'), /not in the Bitcoin/);
ok(d.hexdump('Hi!').startsWith('00000000  48 69 21') && d.hexdump('Hi!').endsWith('|Hi!|'));
ok(d.hexdump('A'.repeat(20)).split('\n')[1].startsWith('00000010'));

/* extraction / compare */
eq(d.extractIps('bad 999.1.1.1 ok 8.8.8.8 again 8.8.8.8 v6 2001:db8::1'),
   ['8.8.8.8', '2001:db8::1']);
eq(d.extractDomains('mail ada@example.com https://docs.example.co.uk/x example.com'),
   ['example.com', 'docs.example.co.uk']);
eq(d.levenshtein('kitten', 'sitting'), 3);
eq(d.levenshtein('', 'abc'), 3);
eq(d.levenshtein('same', 'same'), 0);
ok(Math.abs(d.similarity('kitten', 'sitting') - (1 - 3/7)) < 1e-9);

/* wifi / bytes / hidden / meta / qr svg / key / device */
eq(d.wifiPayload({ssid:'Home;Net', password:'p:ss', type:'WPA'}),
   'WIFI:T:WPA;S:Home\\;Net;P:p\\:ss;;');
eq(d.wifiPayload({ssid:'Cafe', type:'nopass'}), 'WIFI:T:nopass;S:Cafe;;');
throws(() => d.wifiPayload({ssid:'x', type:'WPA'}), /Password is required/);
eq(Object.fromEntries(d.byteConvert(1, 'GB'))['MB'], '1000');
eq(Object.fromEntries(d.byteConvert(1, 'GiB'))['MiB'], '1024');
eq(Object.fromEntries(d.byteConvert(8, 'bit'))['B'], '1');
{
  const found = d.hiddenChars('a\u200bb\u202ec');
  eq(found.map(f => f.code), ['U+200B', 'U+202E']);
  eq(d.cleanHidden('a\u200bb\u00a0c'), 'ab c');
  eq(d.hiddenChars('plain text'), []);
}
ok(d.metaTags({title:'A "B" <C>', description:'d', url:'https://e.com/',
  image:'https://e.com/i.png'}).includes('<title>A &quot;B&quot; &lt;C&gt;</title>'));
ok(d.metaTags({title:'t', image:'i.png'}).includes('summary_large_image'));
{
  const svg = d.qrSvg(d.qrEncode('tools.palv.org'));
  ok(svg.startsWith('<svg') && svg.includes('viewBox="0 0 ') && svg.includes('<path'));
}
eq(d.keyInfo({key:'a', code:'KeyA', keyCode:65, which:65, location:0})[1], ['code','KeyA']);
eq(d.deviceInfoLines({A:1, B:'', C:['x','y']}), ['A: 1', 'C: x, y']);

/* sql / xml formatters */
ok(d.formatSQL("select id, name from users where note='a, from b' and x=1")
     .includes("note='a, from b'"), 'SQL string literal preserved');
ok(d.formatSQL('select * from a left join b on a.id=b.id').includes('LEFT JOIN b'));
eq(d.formatXML('<a><b>hi</b><c x="1>2"/></a>'),
   '<a>\n  <b>hi</b>\n  <c x="1>2"/>\n</a>\n');
throws(() => d.formatXML('<a><b></a>'), /Mismatched closing tag/);
throws(() => d.formatXML('<a>'), /Unclosed tag/);
eq(d.sortKeysDeep({b:{d:1,c:2},a:[{z:1,y:2}]}), {a:[{y:2,z:1}],b:{c:2,d:1}});


/* async: SubtleCrypto hashes + JWT HS256 */
(async () => {
  eq(await d.hashText('sha256', 'abc'),
     'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  eq(await d.hashText('sha1', 'abc'), 'a9993e364706816aba3e25717850c26c9cd0d89d');
  eq(await d.hashText('sha512', 'abc'),
     'ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f');
  const token = await d.jwtSignHS256({sub:'123', name:'Ada'}, 'secret');
  eq(token.split('.').length, 3);
  const dec = d.jwtDecode(token);
  eq(dec.header, {alg:'HS256', typ:'JWT'});
  eq(dec.payload, {sub:'123', name:'Ada'});
  eq(await d.jwtVerifyHS256(token, 'secret'), true);
  eq(await d.jwtVerifyHS256(token, 'wrong'), false);
  // well-known jwt.io example token/secret
  const known = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';
  eq(await d.jwtVerifyHS256(known, 'your-256-bit-secret'), true, 'jwt.io vector verifies');
  /* hmac / totp / aes / gzip / all-hashes */
  eq(await d.hmacHex('SHA-256', 'key',
       'The quick brown fox jumps over the lazy dog'),
     'f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8');
  eq(await d.hmacHex('SHA-256', '6b6579',
       'The quick brown fox jumps over the lazy dog', 'hex'),
     'f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8');
  // RFC 6238 vector: secret "12345678901234567890", T=59, 8 digits
  eq((await d.totp('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', {time:59, digits:8})).code,
     '94287082');
  eq((await d.totp('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ',
       {time:1111111109, digits:8})).code, '07081804');
  eq(d.parseOtpauth('otpauth://totp/Issuer:ada?secret=JBSWY3DPEHPK3PXP&issuer=Issuer&digits=7').digits, 7);
  {
    const enc = await d.aesEncrypt('Meet me at dawn ✓', 'correct horse');
    ok(enc.startsWith('aesgcm1:'), 'aes format prefix');
    eq(await d.aesDecrypt(enc, 'correct horse'), 'Meet me at dawn ✓');
    ok(enc !== await d.aesEncrypt('Meet me at dawn ✓', 'correct horse'),
       'fresh salt/IV each time');
    let failed = false;
    try { await d.aesDecrypt(enc, 'wrong'); } catch (e) { failed = /wrong password/.test(e.message); }
    ok(failed, 'aes wrong password rejected');
    let badFmt = false;
    try { await d.aesDecrypt('hello', 'pw'); } catch (e) { badFmt = /aesgcm1:/.test(e.message); }
    ok(badFmt, 'aes format checked');
  }
  {
    const gz = await d.gzipCompress('hello hello hello');
    ok(gz.base64.startsWith('H4sI'), 'gzip magic in base64');
    eq(await d.gzipDecompress(gz.base64), 'hello hello hello');
    let failed = false;
    try { await d.gzipDecompress('aGVsbG8='); } catch (e) { failed = /gunzip/.test(e.message); }
    ok(failed, 'non-gzip rejected');
  }
  {
    const pairs = Object.fromEntries(await d.hashTextAll('abc'));
    eq(pairs['MD5'], '900150983cd24fb0d6963f7d28e17f72');
    eq(pairs['SHA-256'], 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    eq(pairs['SHA3-256'], '3a985da74fe225b2045c172d6bd390bd855f086e3e9d525b46bfe24511431532');
    eq(pairs['CRC32'], '352441c2');
    const filePairs = Object.fromEntries(
      await d.hashBytesAll(new TextEncoder().encode('abc')));
    eq(filePairs, pairs, 'file bytes hash like text');
  }
  console.log('dev.test.js: all ' + passed + ' assertions passed');
})().catch(e => { console.error(e); process.exit(1); });
