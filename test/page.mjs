// page.mjs - open a built page in Chrome and say what it drew and how long it took.
//
//   node test/page.mjs <index.html> [--snap <file.json>] [--runs <n>] [--doc <id>]
//
// With the page alone it opens every document, waits for its diagrams, and
// stops on anything the page throws. `npm run check:page` does that to
// test/fixture, which holds the kinds of diagram the project's own documents
// do not.
//
// --snap   also write what every document looks like once drawn: its text, its
//          markup and each diagram. Two builds that draw the same page write
//          the same file, so `cmp` of two snapshots is the check that a change
//          to the code did not change the page. Take both on one computer:
//          the fonts and the browser decide where a line breaks.
// --runs   load the page this many times, each in a browser started for it,
//          and print when the text was on screen, when the first diagram was
//          drawn, when the last was, and how long the page was too busy to
//          answer the reader.
// --doc    time this document instead of the first.
//
// Chrome is driven over its own debugging socket, so this needs nothing but
// Node and a Chrome. Set CHROME to the program if it is not where it usually is.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { pathToFileURL, fileURLToPath } from 'node:url';

const CHROME = process.env.CHROME || [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
].find((p) => fs.existsSync(p));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function browser() {
  if (!CHROME) throw new Error('No Chrome found. Set CHROME to its program.');
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'lowkey-page-'));
  const proc = spawn(CHROME, [
    '--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + profile,
    '--no-first-run', '--no-default-browser-check', '--window-size=1440,900', 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  const port = await new Promise((resolve, reject) => {
    let err = '';
    proc.stderr.on('data', (d) => {
      err += d;
      const m = err.match(/DevTools listening on ws:\/\/[^:]+:(\d+)\//);
      if (m) resolve(m[1]);
    });
    proc.on('exit', () => reject(new Error('Chrome did not start:\n' + err)));
  });
  const targets = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
  const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let seq = 0;
  const waiting = new Map();
  const problems = [];
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (msg.method === 'Runtime.exceptionThrown') {
      const d = msg.params.exceptionDetails;
      problems.push((d.exception && d.exception.description) || d.text);
    }
    if (!msg.id) return;
    const { resolve, reject } = waiting.get(msg.id);
    waiting.delete(msg.id);
    if (msg.error) reject(new Error(msg.error.message)); else resolve(msg.result);
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    waiting.set(++seq, { resolve, reject });
    ws.send(JSON.stringify({ id: seq, method, params }));
  });
  // run an expression in the page and hand back its value
  const run = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception.description || r.exceptionDetails.text);
    return r.result.value;
  };
  await send('Page.enable');
  await send('Runtime.enable');
  const close = () => {
    ws.close();
    proc.kill();
    return new Promise((resolve) => proc.on('exit', () => {
      fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
      resolve();
    }));
  };
  return { send, run, close, problems };
}

// In the page before any of its own scripts: note when the text was on screen,
// when the first diagram was in the page, and every stretch the main thread
// was busy. Text in the page is not text on screen: the frame after it is.
const PROBE = `(() => {
  const t = window.__probe = { text: null, diagram: null, busy: [] };
  new PerformanceObserver((l) => l.getEntries().forEach((e) => t.busy.push(Math.round(e.duration))))
    .observe({ type: 'longtask', buffered: true });
  let seen = false;
  new MutationObserver(() => {
    if (!seen && document.querySelector('#main .doc')) {
      seen = true;
      requestAnimationFrame(() => requestAnimationFrame(() => { t.text = performance.now(); }));
    }
    if (t.diagram === null && document.querySelector('#main .diagram-out > *')) t.diagram = performance.now();
  }).observe(document, { childList: true, subtree: true });
})()`;

// Mermaid draws some shapes with a hand that wobbles at random. The same
// numbers on every load, so the same page is the same snapshot.
const STEADY = `(() => {
  let a = 1;
  Math.random = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
})()`;

// Every diagram that is going to be drawn has been, and the page has stopped changing.
const SETTLED = `(async () => {
  const main = document.getElementById('main');
  const open = () => [...main.querySelectorAll('[data-diagram]:not(.is-folded)')];
  const drawn = () => open().every((f) => f.querySelector('.diagram-out').firstElementChild);
  const idle = () => !document.getAnimations().some((a) => a.playState === 'running');
  await document.fonts.ready;
  const start = performance.now();
  let last = '', same = 0, at = 0;
  while (performance.now() - start < 30000) {
    await new Promise((r) => setTimeout(r, 50));
    const now = main.innerHTML;
    if (now !== last) { last = now; same = 0; at = performance.now(); continue; }
    if (drawn() && idle() && ++same >= 6) return { at, drawn: open().length };
  }
  throw new Error('the page never settled');
})()`;

// What a reader sees of the open document, with what differs from one load to
// the next (the ids mermaid numbers its drawings with) taken out.
const SHOT = `(() => {
  const main = document.getElementById('main');
  const tidy = (s) => s.replace(/mermaid-\\d+/g, 'mermaid-N').replace(/dg-\\d{6,}/g, 'dg-N');
  return {
    title: document.title,
    text: main.innerText,
    html: tidy(main.innerHTML),
    nav: document.getElementById('nav').innerHTML,
    // colours laid over the text without touching it: the words changed since a review
    painted: window.CSS && CSS.highlights ? [...CSS.highlights].map(([name, h]) => name + ' ' + [...h].map(String).join(' | ')) : [],
    height: document.documentElement.scrollHeight,
  };
})()`;

async function timeOnce(url) {
  const b = await browser();
  try {
    await b.send('Page.addScriptToEvaluateOnNewDocument', { source: PROBE });
    await b.send('Page.navigate', { url });
    await b.run('new Promise((r) => document.readyState === "complete" ? r() : addEventListener("load", r))');
    const settled = await b.run(SETTLED);
    const probe = await b.run('window.__probe');
    const paint = await b.run('(performance.getEntriesByName("first-contentful-paint")[0] || {}).startTime || null');
    if (b.problems.length) throw new Error('the page threw:\n' + b.problems.join('\n'));
    return {
      paint, text: probe.text, diagram: probe.diagram, settled: settled.at, diagrams: settled.drawn,
      busy: probe.busy.reduce((a, n) => a + n, 0), longest: Math.max(0, ...probe.busy),
    };
  } finally {
    await b.close();
  }
}

async function snapshot(url) {
  const b = await browser();
  try {
    await b.send('Page.addScriptToEvaluateOnNewDocument', { source: STEADY });
    await b.send('Page.navigate', { url });
    await b.run('new Promise((r) => document.readyState === "complete" ? r() : addEventListener("load", r))');
    const ids = await b.run('JSON.parse(document.getElementById("doc-data").textContent).docs.map((d) => d.id)');
    const shots = {};
    for (const id of ids) {
      await b.run('location.hash = "#/" + ' + JSON.stringify(encodeURIComponent(id)));
      await sleep(50);
      await b.run(SETTLED);
      shots[id] = await b.run(SHOT);
    }
    if (b.problems.length) throw new Error('the page threw:\n' + b.problems.join('\n'));
    return shots;
  } finally {
    await b.close();
  }
}

const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

async function main() {
  const argv = process.argv.slice(2);
  const opt = (name) => { const i = argv.indexOf(name); return i < 0 ? null : argv.splice(i, 2)[1]; };
  const snap = opt('--snap'), runs = Number(opt('--runs') || 0), doc = opt('--doc');
  if (argv.length !== 1) throw new Error('usage: node test/page.mjs <index.html> [--snap <file.json>] [--runs <n>] [--doc <id>]');
  const url = pathToFileURL(path.resolve(argv[0])).href + (doc ? '#/' + encodeURIComponent(doc) : '');

  if (snap || !runs) {
    const shots = await snapshot(url);
    for (const [id, shot] of Object.entries(shots)) {
      const by = {};
      for (const [, engine] of shot.html.matchAll(/data-drawn="([a-z]+)"/g)) by[engine] = (by[engine] || 0) + 1;
      console.log('  ' + id.padEnd(28) + (Object.entries(by).map(([k, n]) => n + ' ' + k).join(', ') || 'no diagrams'));
    }
    if (snap) {
      fs.writeFileSync(snap, JSON.stringify(shots, null, 1));
      console.log('snapshot of ' + Object.keys(shots).length + ' documents -> ' + snap);
    }
  }
  if (runs) {
    const all = [];
    for (let i = 0; i < runs; i++) all.push(await timeOnce(url));
    const cols = ['paint', 'text', 'diagram', 'settled', 'busy', 'longest'];
    console.log('ms      ' + cols.map((c) => c.padStart(9)).join(''));
    all.forEach((r, i) => console.log(('run ' + (i + 1)).padEnd(8) + cols.map((c) => String(Math.round(r[c])).padStart(9)).join('')));
    console.log('median  ' + cols.map((c) => String(Math.round(median(all.map((r) => r[c])))).padStart(9)).join(''));
    console.log('diagrams drawn: ' + all[0].diagrams);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main().catch((err) => { console.error(String(err && err.message || err)); process.exit(1); });
