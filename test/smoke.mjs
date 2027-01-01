#!/usr/bin/env node
// smoke.mjs - build a throwaway folder of documents and assert the page came
// out whole. No test framework: this runs anywhere Node does.
//
//   node test/smoke.mjs

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadConfig } from '../src/config.mjs';
import { build, collectDocs, pageFor } from '../src/build.mjs';
import { buildDoc } from '../src/collect.mjs';
import { saveReviews } from '../src/reviews.mjs';
import { readComments } from '../src/comments.mjs';
import { watch } from '../src/watch.mjs';
import { newWords } from '../src/client/changes.mjs';
import { init } from '../src/init.mjs';
import { NOTICES_FILE } from '../src/vendor.mjs';
import { newer, notice } from '../src/update.mjs';
import { clientFile } from '../src/page.mjs';
import http from 'node:http';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

let failed = 0;
const ok = (cond, what) => {
  console.log((cond ? '  ok   ' : '  FAIL ') + what);
  if (!cond) failed++;
};

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lowkey-doc-'));
const docs = path.join(tmp, 'docs');
fs.mkdirSync(path.join(docs, 'audits'), { recursive: true });

fs.writeFileSync(path.join(docs, '1. FIRST.md'), `# FIRST

> The lede of the first document.

---

## 1. A section

Prose with **bold**, *italic*, \`code\`, a [link](./10.%20TENTH.md#a-heading) and a url
<https://example.com>.

| Column | Other |
|---|:--:|
| a \`|\` pipe | b |

- a list
  - nested
- and more

\`\`\`mermaid
flowchart TD
    A["Start"] --> B{"Choose"}
    B -->|"yes"| C["Ship it"]
    B -->|"no"| D["Fix it"]
    D --> B
    subgraph G ["A group"]
      C --> E[("Store")]
    end
    E -.-> F(["Done"])
    classDef warn fill:#fee
    class D warn
\`\`\`

<!-- this comment must not render -->
`);

fs.writeFileSync(path.join(docs, '10. TENTH.md'), '# TENTH\n\n## A heading\n\nText.\n');
fs.writeFileSync(path.join(docs, 'ZZ NO NUMBER.md'), '# UNNUMBERED\n\nText.\n');
fs.writeFileSync(path.join(docs, 'audits', 'one.md'), '# AN AUDIT\n\nText.\n');
fs.writeFileSync(path.join(docs, 'schema.dbml'), 'Table users {\n  id uuid\n}\n');

console.log('lowkey-doc smoke test\n  ' + tmp + '\n');

const cfg = loadConfig({ root: tmp, docs: 'docs', title: 'Smoke Docs' });
const r = await build(cfg, { open: false, quiet: true });
const html = fs.readFileSync(r.outFile, 'utf8');
const ids = r.docs.map((d) => d.id);

ok(r.docs.length === 5, 'all five files were picked up');
ok(ids.join(',') === '1-first,10-tenth,zz-no-number,one,schema',
  'ordered by leading number, then unnumbered, then sub-folders, then verbatim files — got ' + ids.join(','));
ok(r.docs[0].title === 'FIRST', 'the H1 became the title');
ok(r.docs[0].subtitle.includes('lede'), 'the blockquote became the standfirst');
ok(!r.docs[0].html.includes('<h1'), 'the H1 is not repeated in the body');
ok(r.docs.find((d) => d.id === 'one').group === 'Audits', 'a sub-folder became its own group');
ok(r.docs.find((d) => d.id === 'schema').group === 'Schema', 'a .dbml file landed in Schema');
ok(r.docs[0].diagrams === 1, 'the mermaid fence was counted as a diagram');
ok(r.docs[0].html.includes('data-diagram'), 'the diagram survived into the page');
ok(r.docs[0].html.includes('href="#/10-tenth/a-heading"'), 'a cross-document link became a route');
ok(r.docs[0].html.includes('<table>'), 'the table rendered');
ok(!r.docs[0].html.includes('must not render'), 'the HTML comment was stripped');
ok(r.docs[0].html.includes('<section class="sec"'), 'headings own their sections');

// the whole blockquote under the title is the standfirst, however many paragraphs it has
const lede = (md) => buildDoc({ file: 'L.md', rel: 'L.md', group: '' }, new Map([['L.md', 'l']]), cfg, md);
const multi = lede('# L\n\n> First paragraph.\n>\n> Second, **bold**.\n\n---\n\n> A quote in the body.\n');
ok(multi.subtitle.includes('First paragraph.') && multi.subtitle.includes('Second, <strong>bold</strong>.'),
  'every paragraph of the blockquote under the title went into the standfirst');
ok(!multi.html.includes('Second,') && (multi.html.match(/<blockquote>/g) || []).length === 1,
  'none of it is left in the body, and a later blockquote stays where it is');
const tight = lede('# L\n\n> The lede.\n---\n\nBody.\n');
ok(tight.subtitle === '<p>The lede.</p>' && tight.html.includes('<hr>'), 'a rule right under the lede is not swallowed by it');
ok(lede('# L\n\nSome *italic\nacross a break* here.\n').html.includes('<em>italic\nacross a break</em>'),
  'italics may run across a line break');

// a hard-wrapped line in a nested list item stays in that item
const list = (md) => lede('# L\n\n' + md + '\n').html.replace(/>\s+</g, '><');
const wrapped = list(`- **Which account.** The form shows the address. Two examples:
  - Dario taps **Forgot password** on a shared phone. Marta then signs in, and Dario
    opens the password link. The form shows Dario's address.
  - A person asks for a password link and sends the email to Marta. Marta's
    phone did not ask for the link.`);
const inner = wrapped.slice(wrapped.indexOf('<ul>', 1));
ok(inner.startsWith('<ul><li>Dario taps <strong>Forgot password</strong> on a shared phone. Marta then signs in, and Dario\n' +
  'opens the password link. The form shows Dario\'s address.</li><li>A person asks for a password link and sends the email to Marta. Marta\'s\n' +
  'phone did not ask for the link.</li></ul>'), 'each wrapped line stays inside its own nested list item - got ' + wrapped);
ok(!inner.includes('<p>'), 'no paragraph falls out between or after the nested items');
ok(list('- outer\n    - inner one\n      wrapped inner\n    - inner two') ===
  '<ul><li><p>outer</p><ul><li>inner one\nwrapped inner</li><li>inner two</li></ul></li></ul>',
  'a nested list indented four spaces keeps its wrapped line');
ok(list('1. first\n   - nested\n     wrapped\n2. second') ===
  '<ol><li><p>first</p><ul><li>nested\nwrapped</li></ul></li><li>second</li></ol>',
  'bullets nested in a numbered item keep their wrapped line');
ok(list('- top item that wraps\n  onto a second line\n- next') === '<ul><li>top item that wraps\nonto a second line</li><li>next</li></ul>',
  'a wrapped top-level item stays one item');

// reviews: every section carries its button, and the page gets the outline the marks roll up through,
// with a fingerprint of the words each part holds of its own
const nested = lede('# L\n\n## A\n\n### A1\n\nOne.\n\n### A2\n\nTwo.\n\n## B\n\nThree.\n');
const shape = (list) => list.map((n) => n.id + (n.kids.length ? '(' + shape(n.kids) + ')' : '')).join(',');
ok(shape(nested.outline) === 'a(a1,a2),b', 'the outline of the sections went into the document - got ' + shape(nested.outline));
const edited = lede('# L\n\n## A\n\n### A1\n\nOne, edited.\n\n### A2\n\nTwo.\n\n## B\n\nThree.\n');
ok(nested.outline[0].sig === null && edited.outline[0].kids[0].sig !== nested.outline[0].kids[0].sig &&
  edited.outline[0].kids[1].sig === nested.outline[0].kids[1].sig && edited.outline[1].sig === nested.outline[1].sig,
  'editing a section changes its fingerprint and no other; a chapter with no words of its own has none');
ok(multi.sig !== lede('# L\n\n> First paragraph.\n>\n> Second, edited.\n\n---\n\n> A quote in the body.\n').sig,
  'the standfirst is part of what a review of the document covers');
ok((nested.html.match(/<button class="rv"/g) || []).length === 4, 'every section heading has a Reviewed button');

// a heading that numbers itself after an anchor keeps that number, and shows it once
const marked = lede('# L\n\n## <a id="comments"></a>5. Comments\n\nText.\n').html;
ok(marked.includes('<span class="sec-num">5</span>') && marked.includes('<span class="sec-txt"><a id="comments"></a>Comments</span>'),
  'a heading numbered after an anchor shows its number in the margin only');

const noReviews = buildDoc({ file: 'L.md', rel: 'L.md', group: '' }, new Map([['L.md', 'l']]), { ...cfg, reviews: false }, '# L\n\n## A\n');
ok(!noReviews.html.includes('class="rv"'), '"reviews": false leaves the buttons out');
ok(html.includes('"reviews":true'), 'the page is told reviews are on');

ok(html.includes('vendor/mermaid.min.js') || html.includes('cdn.jsdelivr'), 'mermaid is referenced');
ok(html.includes('__LOWKEY_DOC__'), 'the runtime config is in the page');
ok(html.includes('Smoke Docs'), 'the title reached the page');
ok(html.includes('<html lang="en" data-theme="system" '), 'the page opens in the default theme, the system\'s');
ok(html.indexOf('localStorage.getItem("lowkey-doc:smoke-docs:theme")') > 0 &&
  html.indexOf('localStorage.getItem("lowkey-doc:smoke-docs:theme")') < html.indexOf('<style>'),
  "the reader's own theme is put on the page before its styles");
ok(html.includes('id="set-theme"') && ['light', 'dark', 'system'].every((t) => html.includes('data-pick="' + t + '"')),
  'the settings offer light, dark and system');
const bare = { font: { css: '' }, elk: { tag: null }, mermaid: { tag: null } };
ok(pageFor({ ...cfg, theme: 'light' }, r.docs, bare).includes('<html lang="en" data-theme="light" '),
  'theme: light reaches the page');
const sepia = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'lowkey-doc-theme-')), 'docs.config.json');
fs.writeFileSync(sepia, JSON.stringify({ docs, theme: 'sepia' }));
ok((() => { try { loadConfig({ configPath: sepia }); return false; }
  catch (e) { return /theme must be 'system', 'dark' or 'light'/.test(e.message); } })(), 'an unknown theme is refused');
ok(!/<script>\s*<\/script>/.test(html), 'no empty inline script blocks were emitted');
ok(html.split('<script').length - 1 >= 4, 'every script block is present');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
ok([...scripts, clientFile('live.js')].every((js) => { try { return new vm.Script(js); } catch (e) { console.log(e.message); } }),
  'every inline script parses');
const gives = scripts.findIndex((js) => js.includes('window.__motion ='));
ok(gives >= 0 && scripts.every((js, n) => n >= gives || !js.includes('__motion')), 'what moves the page is there before the scripts that use it');
ok(r.bytes > 50_000, 'the page has real content in it (' + (r.bytes / 1024).toFixed(0) + ' KB)');

// a second build must not need the network, and must be identical
const again = await build(cfg, { open: false, quiet: true });
ok(fs.readFileSync(again.outFile, 'utf8') === html, 'rebuilds are deterministic');
ok(/cached/.test(again.notes.mermaid), 'the second build used the cached mermaid');

// the vendored files are checked by hash, and carry their licenses with them
const vendor = path.join(tmp, '.lowkey-doc', 'vendor');
const notices = fs.readFileSync(path.join(vendor, NOTICES_FILE), 'utf8');
ok(['Knut Sveidqvist', 'Eclipse Public License', 'SIL OPEN FONT LICENSE'].every((s) => notices.includes(s)),
  'the notices beside the page cover mermaid, ELK and the font');
ok(html.includes('SIL OPEN FONT LICENSE'), 'the inlined font carries its license inside the page');
fs.writeFileSync(path.join(vendor, 'elk.bundled.js'), 'tampered');
const healed = await build(cfg, { open: false, quiet: true });
ok(/downloaded/.test(healed.notes.elk) && fs.readFileSync(path.join(vendor, 'elk.bundled.js'), 'utf8') !== 'tampered',
  'a cached file that is not the pinned one is fetched again');
const fallback = pageFor(cfg, r.docs, { font: { css: '' }, elk: { tag: null },
  mermaid: { tag: { src: 'https://cdn.example/mermaid.min.js', integrity: 'sha384-abc' } } });
ok(fallback.includes('src="https://cdn.example/mermaid.min.js" integrity="sha384-abc" crossorigin="anonymous"'),
  'a CDN fallback carries its hash, so the browser checks it');

// incremental: a save renders again only what it changed
const one = collectDocs(cfg);
fs.appendFileSync(path.join(docs, '10. TENTH.md'), '\nMore text.\n');
const two = collectDocs(cfg, one.memo);
ok(two.changed.join(',') === '10-tenth', 'an edit renders only the edited document again — got ' + two.changed.join(','));
ok(two.docs[0] === one.docs[0], 'an untouched document is reused as it was');
ok(collectDocs(cfg, two.memo).changed.length === 0, 'a save that changes nothing renders nothing');
fs.writeFileSync(path.join(docs, '2. SECOND.md'), '# SECOND\n\nText.\n');
ok(collectDocs(cfg, two.memo).changed.length === 6, 'a new file renders every document again, since links may now resolve');

// watch: the served page is live, the file on disk is not, and a save reaches the page
const live = await watch({ root: tmp, docs: 'docs', title: 'Smoke Docs' }, { port: 0, open: false, quiet: true });
const served = await (await fetch(live.url)).text();
ok(served.includes('__LOWKEY_DOC_LIVE__'), 'the served page carries the live client');
ok(!fs.readFileSync(r.outFile, 'utf8').includes('__LOWKEY_DOC_LIVE__'), 'index.html on disk stays a plain page');
const foreign = await new Promise((done, fail) => {
  const req = http.get(live.url + '__lowkey-doc/data.json', { headers: { Host: 'rebound.example:' + new URL(live.url).port } },
    (res) => { res.resume(); done(res.statusCode); });
  req.on('error', fail);
});
ok(foreign === 403, 'a request addressed to any other host is turned away');

const tenth = path.join(docs, '10. TENTH.md');
const seqOf = (st) => +st.version.split(':')[1];
const events = await eventStream(live.url + '__lowkey-doc/events');
const s1 = await events.next();
fs.writeFileSync(tenth, '# TENTH\n\n## A heading\n\nEdited.\n');
const s2 = await events.next();
ok(seqOf(s2) === seqOf(s1) + 1 && !s2.error && s2.shell === s1.shell, 'a save pushed one new version');
const data = await (await fetch(live.url + '__lowkey-doc/data.json')).json();
ok(data.version === s2.version && data.docs.find((d) => d.id === '10-tenth').html.includes('Edited.'),
  'the pushed data carries the edit');

fs.writeFileSync(tenth, '# TENTH\n\n## A heading\n\nEdited.\n');
await new Promise((done) => setTimeout(done, 500));
fs.writeFileSync(tenth, '# TENTH\n\n## A heading\n\nEdited twice.\n');
const s3 = await events.next();
ok(seqOf(s3) === seqOf(s2) + 1, 'a write that changes nothing pushes nothing');

fs.rmSync(path.join(docs, '2. SECOND.md'));
const s4 = await events.next();
ok(seqOf(s4) === seqOf(s3) + 1, 'removing a file pushed a new version');

fs.renameSync(docs, docs + '-away');
const s5 = await events.next();
ok(!!s5.error && seqOf(s5) === seqOf(s4), 'a missing folder is reported, and the last good version kept');
fs.renameSync(docs + '-away', docs);
const s6 = await events.next();
ok(!s6.error, 'the folder coming back clears the error');

// reviews: the page saves one document's marks through the watcher, into docs.reviews.json
const tenthNow = (await (await fetch(live.url + '__lowkey-doc/data.json')).json()).docs.find((d) => d.id === '10-tenth');
const mark = { sig: tenthNow.outline[0].sig, at: '2026-10-28' };
const review = (body, headers = {}) => fetch(live.url + '__lowkey-doc/reviews',
  { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
const saved = await review({ file: '10. TENTH.md', marks: { 'a-heading': mark, 'no-such-section': mark } });
const s7 = await events.next();
const onDisk = JSON.parse(fs.readFileSync(path.join(tmp, 'docs.reviews.json'), 'utf8'));
ok(saved.status === 200 && seqOf(s7) === seqOf(s6) + 1 && s7.shell === s6.shell &&
  JSON.stringify(onDisk.docs) === JSON.stringify({ '10. TENTH.md': { 'a-heading': mark } }),
  'a review is saved to docs.reviews.json, only for sections the document has, without reloading the page');
const pulled = await (await fetch(live.url + '__lowkey-doc/data.json')).json();
ok(pulled.reviews['10. TENTH.md']['a-heading'].sig === mark.sig, 'every open page gets the new marks');
ok((await review({ file: '10. TENTH.md', marks: {} }, { Origin: 'http://rebound.example' })).status === 403,
  'a review sent from another site is refused');
ok((await review({ file: 'nope.md', marks: {} })).status === 400, 'a review of a document that does not exist is refused');

// comments: the page sends each change through the watcher, into docs.comments.json,
// and every comment keeps the number it was given
const commentsFile = path.join(tmp, 'docs.comments.json');
const comment = (body, headers = {}) => fetch(live.url + '__lowkey-doc/comments',
  { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
const quoted = (quote, body) => ({ file: '10. TENTH.md', where: '1. A heading', quote, prefix: 'A heading ', suffix: '', body });
const add = async (quote, body) => (await comment({ op: 'add', comment: quoted(quote, body) })).json();
const c1 = await add('Edited', 'One.');
const c2 = await add('twice', 'Two.');
ok(c1.n === 1 && c2.n === 2 && c2.comments.map((c) => c.n).join() === '1,2', 'two comments are numbered 1 and 2');
const gone = [await comment({ op: 'remove', n: 1 }), await comment({ op: 'remove', n: 1 })];
const c3 = await add('Edited twice', 'Three.');
const twins = await Promise.all([add('Edited twice', 'Three.'), add('Edited twice', 'Three.')]);
ok(twins.every((r) => r.n === 3 && r.comments.map((c) => c.n).join() === '2,3'),
  'the same comment sent twice at once, as two tabs moving it would, is kept once');
ok(gone.every((r) => r.status === 200) && c3.n === 3 && c3.comments.map((c) => c.n).join() === '2,3',
  'a deleted number is never handed out again, and deleting a comment twice is no error');
await new Promise((done) => setTimeout(done, 5));
const edit = await (await comment({ op: 'edit', n: 2, body: 'Two, edited.' })).json();
const second = edit.comments.find((c) => c.n === 2);
ok(second.body === 'Two, edited.' && second.at > c2.comments[1].at && !('n' in edit), 'an edit changes the text and the time');
ok((await comment({ op: 'remove', n: 2 }, { Origin: 'http://rebound.example' })).status === 403,
  'a comment sent from another site is refused');
const refused400 = [
  await comment({ op: 'add', comment: { ...quoted('Edited', 'x'), file: 'nope.md' } }),
  await comment({ op: 'add', comment: quoted('Edited', '  ') }),
  await comment({ op: 'edit', n: 1, body: 'x' }),
  await comment({ op: 'move', n: 2 }),
];
ok(refused400.every((r) => r.status === 400),
  'a comment on a document that does not exist, an empty one, an edit of a deleted one and an unknown change are refused');
const ISO = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/;
const laidOut = JSON.stringify({ version: 1, next: 4, comments: [
  { n: 2, file: '10. TENTH.md', where: '1. A heading', quote: 'twice', body: 'Two, edited.', prefix: 'A heading ', suffix: '', at: second.at },
  { n: 3, file: '10. TENTH.md', where: '1. A heading', quote: 'Edited twice', body: 'Three.', prefix: 'A heading ', suffix: '', at: c3.comments[1].at },
] }, null, 2) + '\n';
ok(fs.readFileSync(commentsFile, 'utf8') === laidOut && ISO.test(second.at),
  'docs.comments.json holds the comments in number order, a field to a line, each with the time of its last change');
const latest = (await (await fetch(live.url + '__lowkey-doc/data.json')).json());
ok(JSON.stringify(latest.comments) === JSON.stringify(edit.comments), 'every open page gets the comments');

// an agent resolving a comment edits the file; the open pages follow, and its number stays used
for (let s = s7; s.version !== latest.version;) s = await events.next();
const byHand = JSON.parse(fs.readFileSync(commentsFile, 'utf8'));
byHand.comments = byHand.comments.filter((c) => c.n !== 3);
fs.writeFileSync(commentsFile, JSON.stringify(byHand, null, 2) + '\n');
const s8 = await events.next();
const resolved = await (await fetch(live.url + '__lowkey-doc/data.json')).json();
ok(resolved.version === s8.version && resolved.comments.map((c) => c.n).join() === '2',
  'a comment removed from the file from outside leaves every open page');
ok((await add('Edited', 'Four.')).n === 4, 'the number of a comment removed by hand is not handed out again');

const kept = fs.readFileSync(commentsFile, 'utf8');
fs.writeFileSync(commentsFile, '<<<<<<< HEAD\n');
const conflicted = await comment({ op: 'add', comment: quoted('Edited', 'Five.') });
ok(conflicted.status === 500 && /could not be read/.test((await conflicted.json()).error) &&
  fs.readFileSync(commentsFile, 'utf8') === '<<<<<<< HEAD\n', 'a comments file that cannot be read is never written over');
fs.writeFileSync(commentsFile, kept);

// a highlight is a comment with no words: same file, same numbers, a kind and no body
const highlight = async (quote) => (await comment({ op: 'add', comment: { kind: 'highlight', ...quoted(quote) } })).json();
const h5 = await highlight('Edited');
const hTwins = await Promise.all([highlight('Edited'), highlight('Edited')]);
const h5At = h5.comments.find((c) => c.n === 5).at;
const withHighlight = JSON.stringify({ version: 1, next: 6, comments: [...JSON.parse(kept).comments,
  { n: 5, kind: 'highlight', file: '10. TENTH.md', where: '1. A heading', quote: 'Edited', prefix: 'A heading ', suffix: '', at: h5At },
] }, null, 2) + '\n';
ok(h5.n === 5 && fs.readFileSync(commentsFile, 'utf8') === withHighlight && ISO.test(h5At),
  'a highlight takes the next number, beside comment 4 on the same words, and is saved with its kind and no text');
ok(hTwins.every((r) => r.n === 5 && r.comments.length === 3), 'the same highlight sent twice is kept once');
const refusedHighlight = [
  await comment({ op: 'edit', n: 5, body: 'x' }),
  await comment({ op: 'add', comment: { ...quoted('Edited', 'x'), kind: 'sticker' } }),
];
ok(refusedHighlight.every((r) => r.status === 400) && fs.readFileSync(commentsFile, 'utf8') === withHighlight,
  'a highlight cannot be edited, and a record of an unknown kind is refused');
events.close();
await live.close();

const withMarks = await build(cfg, { open: false, quiet: true });
ok(fs.readFileSync(withMarks.outFile, 'utf8').includes('"10. TENTH.md":{"a-heading":{"sig":"' + mark.sig + '"'),
  'a build reads docs.reviews.json into the page');
fs.writeFileSync(path.join(tmp, 'docs.reviews.json'), '<<<<<<< HEAD\n');
let refused = '';
try { saveReviews(cfg, '10. TENTH.md', {}); } catch (err) { refused = err.message; }
ok(/could not be read/.test(refused) && fs.readFileSync(path.join(tmp, 'docs.reviews.json'), 'utf8') === '<<<<<<< HEAD\n',
  'a reviews file that cannot be read is never written over');

ok(fs.readFileSync(withMarks.outFile, 'utf8').includes('"comments":[{"n":2,"file":"10. TENTH.md","where":"1. A heading"'),
  'a build reads docs.comments.json into the page');
// two branches that each added comment 4, merged: the later one is given a number of its own
const merged = JSON.parse(kept);
merged.comments.push({ ...merged.comments[1], body: 'Four, from the other branch.' });
fs.writeFileSync(commentsFile, JSON.stringify(merged, null, 2));
const read = readComments(cfg);
ok(read.comments.map((c) => c.n + ' ' + c.body).join() === '2 Two, edited.,4 Four.,5 Four, from the other branch.' && read.next === 6,
  'a number found twice is kept by the first comment, and the later one gets the next free number');
const h = { n: 5, kind: 'highlight', file: '10. TENTH.md', where: '1. A heading', quote: 'Edited', prefix: 'A heading ', suffix: '', at: '' };
fs.writeFileSync(commentsFile, JSON.stringify({ version: 1, next: 7, comments: [
  { ...h, body: 'left over' }, { ...h, n: 6, kind: 'sticker' },
] }));
ok(JSON.stringify(readComments(cfg).comments) === JSON.stringify([h]),
  'a highlight is read without any text it was given, and a record of an unknown kind is dropped');
fs.writeFileSync(commentsFile, '{ "comments": [');
const unread = await build(cfg, { open: false, quiet: true });
ok(/could not be read/.test(unread.comments) && fs.readFileSync(unread.outFile, 'utf8').includes('"comments":[]'),
  'a build says why it shows no comments when their file cannot be read');

// "comments": false turns the feature off in the watcher too, and nothing is written
fs.rmSync(commentsFile);
const offConfig = path.join(tmp, 'off.config.json');
fs.writeFileSync(offConfig, '{ "comments": false }\n');
const off = await watch({ root: tmp, docs: 'docs', title: 'Smoke Docs', configPath: offConfig }, { port: 0, open: false, quiet: true });
const offReply = await fetch(off.url + '__lowkey-doc/comments', { method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ op: 'add', comment: quoted('Edited', 'One.') }) });
await off.close();
ok(offReply.status === 404 && !fs.existsSync(commentsFile), '"comments": false refuses a comment and writes no file');

// baselines: the words of each part as they were last reviewed, in docs.baselines.json
const bl = path.join(tmp, 'baselines');
const blDocs = path.join(bl, 'docs');
fs.mkdirSync(blDocs, { recursive: true });
const PLAN = `# Plan

> The plan & its parts.

Before "the" parts.

## First

One **bold** word.

## Second

### Inner

Two.

## Empty
`;
fs.writeFileSync(path.join(blDocs, 'PLAN.md'), PLAN);
fs.writeFileSync(path.join(blDocs, 'data.csv'), 'a,b\n"1",2\n');
const blCfg = loadConfig({ root: bl, docs: 'docs' });
const blFile = path.join(bl, 'docs.baselines.json');
const blMarks = path.join(bl, 'docs.reviews.json');
const blText = () => fs.readFileSync(blFile, 'utf8');

const sigsOf = (d) => {
  const out = { '': d.sig };
  (function walk(list) { for (const s of list) { out[s.id] = s.sig; walk(s.kids); } })(d.outline);
  return out;
};
const built = collectDocs(blCfg).docs;
ok(JSON.stringify(built.map(sigsOf)) === JSON.stringify([
  { '': 'e87474fb3aa2', first: 'a3d3cecd0eff', second: null, inner: '55691f90515f', empty: 'da39a3ee5e6b' },
  { '': 'aad13f0fc7eb' },
]), 'the fingerprints are the ones 1.3.8 gave, so no review already in a project reopens');

let blLive, blEvents;
const blOpen = async () => {
  blLive = await watch({ root: bl, docs: 'docs' }, { port: 0, open: false, quiet: true });
  blEvents = await eventStream(blLive.url + '__lowkey-doc/events');
  await blEvents.next();
  await new Promise((done) => setTimeout(done, 300));   // macOS: see the linked folders below
};
const blClose = () => { blEvents.close(); return blLive.close(); };
const blData = async () => (await fetch(blLive.url + '__lowkey-doc/data.json')).json();
// review these parts of a document as the page does, with the fingerprints it was sent
const blReview = async (file, ids) => {
  const sigs = sigsOf((await blData()).docs.find((d) => d.file === file));
  const res = await fetch(blLive.url + '__lowkey-doc/reviews', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ file, marks: Object.fromEntries(ids.map((id) => [id, { sig: sigs[id], at: '2026-12-14' }])) }) });
  await blEvents.next();
  return res.status;
};
const blEdit = async (file, text) => { fs.writeFileSync(file, text); await blEvents.next(); return blData(); };

await blOpen();
ok(!fs.existsSync(blFile), 'a project with no reviews gets no baselines file');
await blReview('PLAN.md', ['', 'first', 'empty']);
await blReview('data.csv', ['']);
const reviewedText = `{
  "version": 1,
  "docs": {
    "data.csv": {
      "": "Kept verbatim as csv . csv a,b &quot;1&quot;,2"
    },
    "PLAN.md": {
      "": "The plan &amp; its parts. Before &quot;the&quot; parts.",
      "first": "One bold word.",
      "empty": ""
    }
  }
}
`;
ok(blText() === reviewedText, 'a review writes down the words it was given for, a line to a section');
ok(JSON.stringify((await blData()).was) === '{}', 'words nobody has changed since are not sent to the page');

const PLAN_2 = PLAN.replace('word.', 'claim.');
const changed = await blEdit(path.join(blDocs, 'PLAN.md'), PLAN_2);
const wasFirst = JSON.stringify({ 'PLAN.md': { first: 'One bold word.' } });
ok(JSON.stringify(changed.was) === wasFirst && blText() === reviewedText,
  'a section edited after its review reaches the page with the words reviewed, and the file stays as it was');
ok(!JSON.stringify(changed).includes('One bold claim.') && !fs.readFileSync(path.join(bl, '.lowkey-doc', 'index.html'), 'utf8').includes('One bold claim.'),
  'the words of every part, which the html already has, are not sent a second time');

await fetch(blLive.url + '__lowkey-doc/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ margin: 120 }) });
await blEvents.next();
const reset = fs.readFileSync(path.join(bl, '.lowkey-doc', 'index.html'), 'utf8');
ok(reset.includes('"margin":120') && reset.includes('"was":' + wasFirst), 'the page rendered when the settings are saved has the reviewed words too');

ok(reset.includes('style="--margin:120px"'), 'a margin the project sets is on the page from its first frame');
await fetch(blLive.url + '__lowkey-doc/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ margin: null }) });
await blEvents.next();
ok(fs.readFileSync(path.join(bl, '.lowkey-doc', 'index.html'), 'utf8').includes('style="--margin:92px"'), 'and Automatic is 92 pixels');

// what an agent following the write-doc skill does: the edited section's line goes
const unmarkedData = await blEdit(blMarks, fs.readFileSync(blMarks, 'utf8').replace(/ +"first": .*\n/, ''));
ok(!unmarkedData.reviews['PLAN.md'].first && JSON.stringify(unmarkedData.was) === wasFirst && blText() === reviewedText,
  'deleting a mark from the file leaves its baseline alone');

await blReview('PLAN.md', ['', 'first', 'empty']);
const againText = reviewedText.replace('One bold word.', 'One bold claim.');
ok(JSON.stringify((await blData()).was) === '{}' && blText() === againText, 'reviewing the section again moves its baseline to the new words');

const moving = await blEdit(path.join(blDocs, 'PLAN.md'), PLAN_2.replace(/## First[\s\S]*?(?=## Second)/, ''));
await blReview('data.csv', ['']);
ok(!('first' in sigsOf(moving.docs[0])) && blText() === againText,
  'a section gone from its document keeps its baseline through a rebuild, and through a review of another document');
await blReview('PLAN.md', ['', 'empty']);
ok(blText() === againText.replace(/ +"first": .*\n/, ''), 'it goes with the next review saved on its own document');
await blClose();

const marksOnly = blText();
fs.rmSync(blFile);
await blOpen();
ok(blText() === marksOnly, 'a watch that starts on marks with no baselines file writes one');
fs.writeFileSync(blFile, '<<<<<<< HEAD\n');
const status = await blReview('PLAN.md', ['', 'inner']);
ok(status === 200 && JSON.parse(fs.readFileSync(blMarks, 'utf8')).docs['PLAN.md'].inner && blText() === '<<<<<<< HEAD\n',
  'a baselines file that cannot be read is never written over, and the review is still saved');
await blClose();

const blUnread = await build(blCfg, { open: false, quiet: true });
ok(/could not be read/.test(blUnread.baselines) && fs.readFileSync(blUnread.outFile, 'utf8').includes('"was":{}'),
  'a build says why it shows no changes when their file cannot be read');
fs.writeFileSync(blFile, marksOnly);
fs.writeFileSync(path.join(blDocs, 'PLAN.md'), PLAN.replace('parts.\n\nBefore', 'pieces.\n\nBefore'));
const blMarksText = fs.readFileSync(blMarks, 'utf8');
const oneOff = fs.readFileSync((await build(blCfg, { open: false, quiet: true })).outFile, 'utf8');
ok(oneOff.includes('"was":{"PLAN.md":{"":"The plan &amp; its parts. Before &quot;the&quot; parts."}}') &&
  blText() === marksOnly && fs.readFileSync(blMarks, 'utf8') === blMarksText,
  'a build reads docs.baselines.json into the page, and writes neither file');
const blOffConfig = path.join(bl, 'off.config.json');
fs.writeFileSync(blOffConfig, '{ "reviews": false }\n');
const blOff = await build(loadConfig({ root: bl, docs: 'docs', configPath: blOffConfig }), { open: false, quiet: true });
const blOffPage = fs.readFileSync(blOff.outFile, 'utf8');
ok(blOffPage.includes('"was":{}') && !blOffPage.includes('id="chg-tog"') && oneOff.includes('id="chg-tog"'),
  '"reviews": false leaves the words reviewed, and the Show changes switch, out of the page');

// the new words of an edited section, found by the function the page carries:
// made from its source alone, as the page makes it
ok(oneOff.includes(String(newWords)), 'the page carries newWords as it is written');
const inPage = new Function('return (' + newWords + ')')();
const newIn = (was, now) => inPage(was, now).map(([from, to]) => now.slice(from, to)).join(' | ');
ok(newIn('Tap the red button twice.', 'Tap the green button twice.') === 'green', 'a changed word is new, and the words around it are not');
ok(newIn('It is saved. Then it closes.', 'It is saved. You see a check. Then it closes.') === 'You see a check.', 'an added sentence is one piece');
ok(newIn('Now, the cat sat. It slept.', 'So, the cat ran. the cat sat. It slept.') === 'So | the cat ran.' &&
  newIn('Used for 30 days. Then not.', 'Used for 45 days. It warns you. Then not.') === '45 | It warns you.' &&
  newIn('the link\n\nthe page', 'the link\n\nthe form\n\nthe page') === 'the form' && newIn('a = 1,\nb = 1,', 'a = 1,\nc = 1,\nb = 1,') === 'c = 1,',
  'an added sentence, block or line is marked from its own first word, not from the end of the one before it');
ok(newIn('One two three, four.', 'One four.') === '', 'words taken out leave nothing to show');
ok(newIn('Say foo and go', 'Say "foo", and go') === '" | ",', 'punctuation put round a word is new, the word is not');
ok(newIn('I do, at 1.4, in app.js', "I don't, at 1.5, in app.mjs") === "don't | 1.5 | app.mjs", "don't, 1.5 and app.mjs are one word each");
ok(newIn('the cat and the dog', 'the cat and the the dog') === 'the', 'a word said once more is new once');
ok(newIn('', 'All of it.') === 'All of it.' && newIn('All of it.', '') === '', 'next to nothing every word is new, and nothing has no new words');
const long = Array.from({ length: 50_000 }, (_, n) => 'w' + n % 700);
const longNow = long.slice();
longNow[90] = 'HERE';
longNow[49_800] = 'THERE';
ok(newIn(long.join(' '), longNow.join(' ')) === 'HERE | THERE', 'two edits far apart in 50,000 words are two pieces');
const rewrite = (word, n) => 'Start ' + Array.from({ length: n }, (_, i) => word + i).join(' ') + ' middle ' + word + ' end';
ok(newIn(rewrite('old', 50), rewrite('new', 50)).split(' | ').length === 2 &&
  newIn(rewrite('old', 2500), rewrite('new', 2500)) === rewrite('new', 2500).slice('Start '.length, -' end'.length),
  'a text rewritten past the limit is new as a whole, from its first change to its last');

// the default output folder keeps itself out of git
ok(fs.readFileSync(path.join(tmp, '.lowkey-doc', '.gitignore'), 'utf8').includes('\n*\n'),
  'the output folder ignores itself');

// a folder on the command line replaces `docs` only: the config still applies,
// and the page goes to the project root, never the folder's parent
const proj = path.join(tmp, 'proj');
fs.mkdirSync(path.join(proj, 'guides'), { recursive: true });
fs.writeFileSync(path.join(proj, 'docs.config.json'), '{\n  "docs": "docs",\n  "out": "site"\n}\n');
const pointed = loadConfig({ folder: path.join(proj, 'guides') });
ok(pointed.root === proj && pointed.outDir === path.join(proj, 'site') && pointed.docsDir === path.join(proj, 'guides'),
  'a folder argument reads that folder and writes to the config\'s project');
const dot = loadConfig({ folder: proj });
ok(dot.root === proj && dot.configFile === path.join(proj, 'docs.config.json'),
  'pointing at the project itself finds the config inside it');
const loose = loadConfig({ folder: path.join(tmp, 'docs') });
ok(loose.configFile === null && loose.root === process.cwd(), 'with no config, the page goes where the command ran');

const noDocs = (cfgArgs) => { try { collectDocs(loadConfig(cfgArgs)); return ''; } catch (err) { return err.message; } };
fs.writeFileSync(path.join(proj, 'gone.json'), '{ "docs": "gone" }\n');
ok(/gone\.json points at .*gone.*init/s.test(noDocs({ configPath: path.join(proj, 'gone.json') })),
  'a configured folder that is missing says so, and offers init');
ok(/No .* folder here.*init.*<folder>/s.test(noDocs({ root: path.join(tmp, 'new') })),
  'no folder and no config offers both ways out');
ok(/Nothing to render in .*guides.*add a \.md file/s.test(noDocs({ folder: path.join(proj, 'guides') })),
  'an empty folder asks for a document');

// init: creates what is missing, edits a config rather than replacing it
const fresh = path.join(tmp, 'new', 'project');
const i1 = init(fresh, {});
ok(fs.existsSync(path.join(fresh, 'docs', '0. ABOUT.md')) && fs.existsSync(path.join(fresh, '.claude', 'skills', 'write-doc', 'SKILL.md')),
  'init sets up a folder that did not exist yet');
ok(!i1.kept && !fs.existsSync(path.join(fresh, '.gitignore')), 'init leaves .gitignore alone');
const command = fs.readFileSync(path.join(fresh, '.claude', 'commands', 'docs.md'), 'utf8');
const version = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url))).version;
ok(command.includes('npx lowkey-doc@' + version + ' $ARGUMENTS') && !/npx lowkey-doc(?!@)/.test(command),
  'the /docs command runs the version that installed it');
ok(/^allowed-tools: Bash\(npx lowkey-doc@[^)]*:\*\)$/m.test(command), 'the /docs command may run nothing but that');
const confFile = path.join(fresh, 'docs.config.json');
fs.writeFileSync(confFile, fs.readFileSync(confFile, 'utf8').replace('".lowkey-doc"', '"site"'));
const i2 = init(fresh, { docs: 'guides', force: true });
const conf = JSON.parse(fs.readFileSync(confFile, 'utf8'));
ok(conf.out === 'site' && conf.docs === 'guides', 'init --force --docs edits the config and keeps its other settings');
ok(fs.existsSync(path.join(fresh, 'guides', '0. ABOUT.md')), 'init creates the folder the config now names');
ok(i2.done.some((d) => d.includes('(replaced)')), 'init --force replaces the Claude files');
const i3 = init(fresh, {});
ok(i3.kept && i3.skipped.some((s) => s.startsWith('docs.config.json')), 'a plain init again keeps everything');

// symlinks: a link counts as what it points at, under its own name
const lk = path.join(tmp, 'links');
const lkDocs = path.join(lk, 'docs');
fs.mkdirSync(lkDocs, { recursive: true });
fs.mkdirSync(path.join(lk, 'shared'));
fs.mkdirSync(path.join(lk, 'elsewhere'));
fs.writeFileSync(path.join(lkDocs, 'A.md'), '# A\n\nPlain.\n');
fs.writeFileSync(path.join(lk, 'AGENTS.md'), '# Agents\n\nRules for agents, kept above docs.\n');
fs.writeFileSync(path.join(lk, 'elsewhere', 'zz-last.md'), '# Start\n\nNamed by its link.\n');
fs.writeFileSync(path.join(lk, 'shared', 'NOTE.md'), '# Note\n\nIn a linked folder.\n');
fs.symlinkSync('../AGENTS.md', path.join(lkDocs, 'AGENTS.md'));
fs.symlinkSync('../elsewhere/zz-last.md', path.join(lkDocs, '0. START.md'));
fs.symlinkSync('./nowhere.md', path.join(lkDocs, 'BROKEN.md'));
fs.symlinkSync('../shared', path.join(lkDocs, 'shared'));
fs.symlinkSync('..', path.join(lkDocs, 'up'));
fs.symlinkSync('.', path.join(lkDocs, 'self'));
const lkBuild = spawnSync(process.execPath, [fileURLToPath(new URL('../bin/lowkey-doc.mjs', import.meta.url)), '--no-open'],
  { cwd: lk, encoding: 'utf8', env: { ...process.env, npm_command: '' } });
ok(lkBuild.status === 0, 'a folder with broken and looping links still builds');
const lkData = (() => {
  const page = fs.readFileSync(path.join(lk, '.lowkey-doc', 'index.html'), 'utf8');
  return { page, files: collectDocs(loadConfig({ root: lk, docs: 'docs' })).docs.map((d) => d.file + ' ' + d.id) };
})();
ok(lkData.page.includes('Rules for agents, kept above docs.') && lkData.files.includes('AGENTS.md agents'),
  'a linked file is rendered and listed under its link name — got ' + lkData.files.join(', '));
ok(lkData.files[0] === '0. START.md 0-start', 'the link name, not the target name, sets order and id');
ok(lkData.files.includes('shared/NOTE.md shared-note') || lkData.files.includes('shared/NOTE.md note'),
  'a linked folder is a group like any other');
ok(!lkData.files.some((f) => /^(up|self)\//.test(f)), 'a link back to the documents folder or above it is skipped');
ok(lkBuild.stderr.split('\n').filter((l) => l.includes('BROKEN.md')).length === 1,
  'a broken link is named in one warning line');
ok(/\bup\b/.test(lkBuild.stderr) && /\bself\b/.test(lkBuild.stderr), 'a looping link is named in a warning');

const lkLive = await watch({ root: lk, docs: 'docs' }, { port: 0, open: false, quiet: true });
const lkEvents = await eventStream(lkLive.url + '__lowkey-doc/events');
await lkEvents.next();
// macOS starts a new watcher's event stream a moment late: an edit made within
// milliseconds of it, under load, can go unreported
await new Promise((done) => setTimeout(done, 300));
const lkDoc = async (id) => (await (await fetch(lkLive.url + '__lowkey-doc/data.json')).json()).docs.find((d) => d.id === id);
fs.writeFileSync(path.join(lk, 'AGENTS.md'), '# Agents\n\nEdited outside docs.\n');
const lkS1 = await lkEvents.next().catch((err) => ({ error: err.message }));
ok(!lkS1.error && (await lkDoc('agents')).html.includes('Edited outside docs.'), '--watch sees an edit to a link target outside docs');
fs.writeFileSync(path.join(lk, 'shared', 'NOTE.md'), '# Note\n\nEdited in the linked folder.\n');
const lkS2 = await lkEvents.next().catch((err) => ({ error: err.message }));
ok(!lkS2.error && JSON.stringify(await (await fetch(lkLive.url + '__lowkey-doc/data.json')).json()).includes('Edited in the linked folder.'),
  '--watch sees an edit inside a linked folder outside docs');
lkEvents.close();
await lkLive.close();

// the command line refuses what it does not know
const cli = (...args) => spawnSync(process.execPath, [fileURLToPath(new URL('../bin/lowkey-doc.mjs', import.meta.url)), ...args],
  { cwd: tmp, encoding: 'utf8', env: { ...process.env, npm_command: '' } });
const typo = cli('--wach');
ok(typo.status === 1 && typo.stderr.includes('Did you mean --watch?'), 'an unknown option stops, with a suggestion');
ok(cli('int').stderr.includes('Did you mean: lowkey-doc init?'), 'a mistyped command is recognised');
ok(cli('--force').stderr.includes('only works with init'), 'an init option outside init is refused');
ok(cli('init', '--watch').stderr.includes('does not apply to init'), 'a build option inside init is refused');
ok(cli('--out').stderr.includes('--out needs a value'), 'an option missing its value is refused');
ok(cli('--version').stdout.trim() === JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url))).version,
  '--version prints the package version');
const cache = path.join(tmp, 'cache');
fs.mkdirSync(path.join(cache, 'lowkey-doc'), { recursive: true });
fs.writeFileSync(path.join(cache, 'lowkey-doc', 'update-check.json'), JSON.stringify({ checkedAt: Date.now(), latest: '99.0.0' }));
const piped = spawnSync(process.execPath, [fileURLToPath(new URL('../bin/lowkey-doc.mjs', import.meta.url)), 'init', '--title', 'Piped'],
  { cwd: tmp, encoding: 'utf8', env: { ...process.env, npm_command: '', CI: '', XDG_CACHE_HOME: cache } });
ok(piped.status === 0 && !piped.stderr.includes('Update available'), 'no update notice when the output is not a terminal');

// the update notice
ok(newer('1.10.0', '1.9.3') && newer('2.0.0', '1.99.99') && newer('1.2.0', '1.2.0-beta.1'), 'a newer release is an update');
ok(!newer('1.1.1', '1.1.1') && !newer('1.0.9', '1.1.0') && !newer('2.0.0-beta.1', '1.1.1') && !newer('', '1.1.1'),
  'the same, an older or a pre-release version is not');
ok(notice('9.0.0', '1.0.0', {}).includes('npm install -g lowkey-doc@latest') &&
  notice('9.0.0', '1.0.0', { npm_command: 'exec' }).includes('npx lowkey-doc@latest') &&
  notice('9.0.0', '1.0.0', { npm_command: 'run-script' }).includes('Run: npm install lowkey-doc@latest'),
  'the notice gives the update line for how it was run');

fs.rmSync(tmp, { recursive: true, force: true });
console.log('\n' + (failed ? failed + ' failed' : 'all good'));
process.exit(failed ? 1 : 0);

// The watcher's server-sent events, one at a time.
async function eventStream(url) {
  const ctrl = new AbortController();
  const res = await fetch(url, { signal: ctrl.signal });
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  const read = async () => {
    for (;;) {
      const m = buf.match(/event: state\ndata: (.*)\n\n/);
      if (m) { buf = buf.slice(m.index + m[0].length); return JSON.parse(m[1]); }
      const { value, done } = await reader.read();
      if (done) throw new Error('event stream closed');
      buf += dec.decode(value, { stream: true });
    }
  };
  return {
    next: () => Promise.race([read(), new Promise((_, no) => setTimeout(() => no(new Error('no event within 5s')), 5000))]),
    close: () => ctrl.abort(),
  };
}
