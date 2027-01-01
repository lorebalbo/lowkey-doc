// watch.mjs - lowkey-doc --watch: serve the page, render it again on every save.
// ------------------------------------------------------------------
// The built page stays a file:// document that needs nothing; this is the
// writing-time half. The same page is served from localhost with a small live
// client added (client/live.js), the documents folder is watched, and a save
// renders again only the files whose bytes changed. The open page is told,
// pulls the new data and patches itself in place: the document being read
// keeps its scroll position, its folds and its comments, and a diagram whose
// source did not change is not laid out again. index.html on disk is kept
// current as well, so the file:// page never falls behind.
//
// Changes are detected by content, not by timestamp, so a sync client or an
// editor touching a file without changing it costs nothing and shows nothing.
// Editing docs.config.json reloads the configuration and the page with it.
// The page's Reviewed marks and comments are saved here, to docs.reviews.json
// and docs.comments.json, and reach every open page; an edit to either file
// from outside (a git pull, an agent resolving a comment) does too. The words
// each review was given for go to docs.baselines.json as they are reviewed.
// ------------------------------------------------------------------

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import crypto from 'node:crypto';
import { loadConfig, jsonLike, CONFIG_NAMES, MARGIN_MIN, MARGIN_MAX, VERSION } from './config.mjs';
import { collectDocs, vendorAssets, pageFor, openInBrowser } from './build.mjs';
import { readReviews, saveReviews, keepBaselines, changedSince } from './reviews.mjs';
import { readComments, formatComments, applyComment } from './comments.mjs';
import { clientFile } from './page.mjs';

const LIVE_CSS = clientFile('live.css'), LIVE_JS = clientFile('live.js');

export const DEFAULT_PORT = 4747;
// one save is often several writes (truncate, write, rename); act on the last
const SETTLE_MS = 120;
// Any website can point a hostname of its own at 127.0.0.1 (DNS rebinding) and
// would then read the documents through this server as if it were this page.
// The Host header still names that site, so only a local name gets an answer.
const LOCAL_HOST = /^(127\.0\.0\.1|localhost)(:\d+)?$/i;

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.gif': 'image/gif', '.webp': 'image/webp', '.woff2': 'font/woff2', '.pdf': 'application/pdf',
};

const clock = () => new Date().toTimeString().slice(0, 8) + '  ';
const sha = (s) => crypto.createHash('sha1').update(s).digest('hex').slice(0, 12);

export async function watch(configArgs, { port = DEFAULT_PORT, open = true, refresh = false, quiet = false } = {}) {
  let cfg = loadConfig(configArgs);
  let assets = await vendorAssets(cfg, refresh);
  let configRaw = readOr(cfg.configFile);
  let shell = shellOf(cfg, assets);
  let marks = readReviews(cfg);
  let notes = readComments(cfg);
  let was = {}, wasError = null;   // the words last reviewed, of what has changed since

  const boot = crypto.randomBytes(3).toString('hex');
  let memo = null, docs = [], html = '', seq = 0, error = null;
  let watchers = [], settle = null, retry = null;
  const targets = new Map();   // folder holding a link target outside docs -> its watcher
  let skipped = '';
  const clients = new Set();
  const log = quiet ? () => {} : (msg) => console.log(clock() + msg);

  const state = () => ({ version: boot + ':' + seq, shell, error });
  const send = (res, s) => res.write('event: state\ndata: ' + JSON.stringify(s) + '\n\n');
  const broadcast = () => { const s = state(); for (const res of clients) send(res, s); };

  /* ------------------------------------------------------------ rebuilding */

  function rebuild() {
    const t0 = Date.now();
    let r;
    try {
      r = collectDocs(cfg, memo);
    } catch (err) {
      // the page keeps showing the last good build, with the reason beside it
      const msg = String(err && err.message || err);
      // before the first good build there is no page to keep: the caller throws, and prints it
      if (msg !== error) { error = msg; broadcast(); if (seq) log('failed   ' + msg.split('\n')[0]); }
      if (!fs.existsSync(cfg.docsDir)) waitForFolder();
      return;
    }
    followLinks(r.links);
    if (r.skipped.join('\n') !== skipped) for (const s of r.skipped) log('skipped  ' + s);
    skipped = r.skipped.join('\n');
    const ids = (list) => list.map((d) => d.id).join('\n');
    const reordered = ids(docs) !== ids(r.docs);
    memo = r.memo;
    if (seq && !r.changed.length && !reordered && !error) return;   // touched, not changed

    const gone = docs.filter((d) => !r.docs.some((n) => n.id === d.id));
    docs = r.docs;
    error = null;
    publish();

    if (seq === 1) return;
    const what = r.changed.length > 3 ? r.changed.length + ' documents'
      : r.changed.map((id) => docs.find((d) => d.id === id).file)
        .concat(gone.map((d) => d.file + ' (removed)')).join(', ') || 'document order';
    log('updated  ' + what + '  (' + (Date.now() - t0) + ' ms)');
  }

  // A new version of the page: on disk, and to every open copy. Everything that
  // can move a mark or the words under it ends here, so the baselines are kept
  // here and nowhere else. `reviewed`: the document whose review was just saved.
  function publish(reviewed) {
    const kept = keepBaselines(cfg, docs, marks.reviews, reviewed);
    if (kept.error && kept.error !== wasError) log('reviews  ' + kept.error);
    wasError = kept.error;
    was = changedSince(docs, kept.baselines);
    html = pageFor(cfg, docs, assets, marks.reviews, notes.comments, was);
    seq++;
    try {
      fs.writeFileSync(path.join(cfg.outDir, 'index.html'), html);
    } catch (err) {
      log('could not write index.html: ' + err.message);
    }
    broadcast();
  }

  const soon = () => { clearTimeout(settle); settle = setTimeout(rebuild, SETTLE_MS); };

  // docs.reviews.json changed from outside: a pull, a merge, a hand edit
  function rereadReviews() {
    if (!cfg.reviewsFile || readOr(cfg.reviewsFile) === marks.raw) return;
    marks = readReviews(cfg);
    if (marks.error) log('reviews  ' + marks.error);
    else log('reviews  ' + path.basename(cfg.reviewsFile) + ' reloaded');
    if (seq) publish();
  }

  // docs.comments.json changed from outside: a comment resolved by hand, a pull
  function rereadComments() {
    if (!cfg.commentsFile || readOr(cfg.commentsFile) === notes.raw) return;
    notes = readComments(cfg);
    if (notes.error) log('comments ' + notes.error);
    else log('comments ' + path.basename(cfg.commentsFile) + ' reloaded');
    if (seq) publish();
  }

  async function reconfigure() {
    const raw = readOr(cfg.configFile);
    if (raw === configRaw) return;
    configRaw = raw;
    try {
      const next = loadConfig(configArgs);
      if (next.outDir !== cfg.outDir) assets = await vendorAssets(next);
      cfg = next;
      shell = shellOf(cfg, assets);   // a new shell tells open pages to reload
      marks = readReviews(cfg);
      notes = readComments(cfg);
      memo = null;
      log('config   ' + (cfg.configFile ? path.basename(cfg.configFile) : 'defaults') + ' reloaded');
      arm();
      rebuild();
    } catch (err) {
      error = String(err && err.message || err);
      broadcast();
      log('failed   ' + error.split('\n')[0]);
    }
  }

  /* -------------------------------------------------------------- watching */

  function arm() {
    disarm();
    const outside = (name) => {
      if (!name) return false;
      const abs = path.resolve(cfg.docsDir, name);
      return name.split(/[\\/]/).some((seg) => seg.startsWith('.')) ||
        abs === cfg.outDir || abs.startsWith(cfg.outDir + path.sep);
    };
    try {
      watchers = watchTree(cfg.docsDir, (name) => { if (!outside(name)) soon(); }, waitForFolder);
    } catch {
      return waitForFolder();
    }

    // The folder's own parent: renaming or deleting the watched folder is not
    // reported from inside it (on Windows its watcher quietly follows it to the
    // new name), and the config file usually lives there too.
    const docsName = path.basename(cfg.docsDir);
    const configName = cfg.configFile && path.basename(cfg.configFile);
    const reviewsName = cfg.reviewsFile && path.basename(cfg.reviewsFile);
    const commentsName = cfg.commentsFile && path.basename(cfg.commentsFile);
    const parents = new Set([path.dirname(cfg.docsDir)]);
    if (cfg.configFile) parents.add(path.dirname(cfg.configFile));
    if (cfg.reviewsFile) parents.add(path.dirname(cfg.reviewsFile));
    if (cfg.commentsFile) parents.add(path.dirname(cfg.commentsFile));
    for (const dir of parents) {
      try {
        const w = fs.watch(dir, (_, name) => {
          name = name && String(name);
          if (dir === path.dirname(cfg.docsDir) && (!name || name === docsName)) soon();
          if (configName && dir === path.dirname(cfg.configFile) && (!name || name === configName)) reconfigure();
          if (reviewsName && dir === path.dirname(cfg.reviewsFile) && (!name || name === reviewsName)) rereadReviews();
          if (commentsName && dir === path.dirname(cfg.commentsFile) && (!name || name === commentsName)) rereadComments();
        });
        w.on('error', () => {});
        watchers.push(w);
      } catch { /* the documents still update; only a rename or a config edit needs a restart */ }
    }
  }

  // A link can point outside the documents folder, where its watcher never
  // looks: watch the folder each such target sits in (or the target folder
  // itself), and let only the target's own name through.
  function followLinks(links) {
    const want = new Map();
    for (const { real, dir } of links) {
      const at = dir ? real : path.dirname(real);
      if (dir) want.set(at, null);
      else if (want.get(at) !== null) want.set(at, (want.get(at) || new Set()).add(path.basename(real)));
    }
    for (const [at, t] of targets) if (!want.has(at)) { t.w.close(); targets.delete(at); }
    for (const [at, names] of want) {
      const t = targets.get(at);
      if (t) { t.names = names; continue; }
      try {
        const n = { names };
        n.w = fs.watch(at, (_, name) => { if (!n.names || n.names.has(name && String(name))) soon(); });
        n.w.on('error', () => {});
        targets.set(at, n);
      } catch { /* gone already; the next build reports it */ }
    }
  }

  function disarm() {
    for (const w of watchers) { try { w.close(); } catch {} }
    watchers = [];
  }

  // The documents folder went away (renamed, moved, a sync client replacing
  // it): the page already says so. Let go of it - a watcher left on it would
  // follow it to its new name - and pick it up again once it is back.
  function waitForFolder() {
    if (retry) return;
    disarm();
    retry = setInterval(() => {
      if (!fs.existsSync(cfg.docsDir)) return;
      clearInterval(retry);
      retry = null;
      arm();
      rebuild();
    }, 1000);
  }

  /* --------------------------------------------------------------- serving */

  const withLive = (page) => {
    const tail = '<style>' + LIVE_CSS + '</style>\n' +
      '<script>window.__LOWKEY_DOC_LIVE__=' + JSON.stringify(state()).replace(/</g, '\\u003c') + ';<\/script>\n' +
      '<script>' + LIVE_JS + '<\/script>\n';
    const at = page.lastIndexOf('</body>');
    return at < 0 ? page + tail : page.slice(0, at) + tail + page.slice(at);
  };

  // A JSON body POSTed by this page, handed to then(value, json) - or an
  // answer saying why not. Only this page may change the project, not any
  // site the browser has open.
  function posted(req, res, limit, then) {
    const json = (status, body) => reply(res, status, TYPES['.json'], JSON.stringify(body));
    if (req.method !== 'POST') return json(405, { error: 'POST only' });
    const origin = req.headers.origin;
    if (origin && origin !== 'http://' + req.headers.host) return json(403, { error: 'Not from this page' });
    if (!/^application\/json\b/.test(req.headers['content-type'] || '')) return json(415, { error: 'JSON only' });

    let body = '';
    req.setEncoding('utf8');
    req.on('data', (chunk) => { body += chunk; if (body.length > limit) req.destroy(); });
    req.on('end', () => {
      let value;
      try { value = JSON.parse(body); } catch { return json(400, { error: 'Not JSON' }); }
      then(value, json);
    });
  }

  /* -------------------------------------------------------------- settings */

  // The page's settings panel saves here. They are the project's settings, so
  // they go into its config file - created next to the documents' project if
  // there is none - and the page is rendered again with them. The page that
  // saved already shows them and takes the new shell from the reply; any
  // other open page reloads to pick them up.
  function saveSettings(req, res) {
    posted(req, res, 4096, (next, json) => {
      const margin = next && next.margin;
      if (margin !== null && !(Number.isFinite(margin) && margin >= MARGIN_MIN && margin <= MARGIN_MAX)) {
        return json(400, { error: 'margin must be null or ' + MARGIN_MIN + '–' + MARGIN_MAX });
      }

      const file = cfg.configFile || path.join(cfg.root, CONFIG_NAMES[0]);
      const before = readOr(file);
      try {
        const obj = before == null ? {} : JSON.parse(before);
        const layout = { ...(obj.layout || {}) };
        if (margin === null) delete layout.margin; else layout.margin = Math.round(margin);
        if (Object.keys(layout).length) obj.layout = layout; else delete obj.layout;
        const text = jsonLike(before, obj);
        if (text !== before) fs.writeFileSync(file, text);
        // the watcher will see the write: it is already applied, so let it pass
        configRaw = text;
        if (!cfg.configFile) configArgs = { ...configArgs, configPath: file };
        cfg = loadConfig(configArgs);
      } catch (err) {
        return json(500, { error: 'Could not update ' + path.basename(file) + ': ' + err.message });
      }

      shell = shellOf(cfg, assets);
      html = pageFor(cfg, docs, assets, marks.reviews, notes.comments, was);
      try { fs.writeFileSync(path.join(cfg.outDir, 'index.html'), html); }
      catch (err) { log('could not write index.html: ' + err.message); }
      log('settings saved to ' + path.basename(file) + '  (margin ' + (margin === null ? 'automatic' : Math.round(margin) + ' px') + ')');
      json(200, { shell });
      broadcast();
    });
  }

  /* --------------------------------------------------------------- reviews */

  // The page sends one document's marks, all of them, each time one changes:
  // { file, marks: { "<section id>" | "": { sig, at } } }. Only the sections
  // that document has now are taken, which is also how the marks of a section
  // that has since been removed leave the file.
  function saveReview(req, res) {
    posted(req, res, 1 << 20, (body, json) => {
      if (!cfg.reviewsFile) return json(404, { error: 'Reviews are turned off for this project' });
      const doc = body && docs.find((d) => d.file === body.file);
      if (!doc) return json(400, { error: 'No such document' });
      const ids = new Set(['']);
      (function walk(list) { for (const s of list) { ids.add(s.id); walk(s.kids); } })(doc.outline);
      const given = body.marks && typeof body.marks === 'object' ? body.marks : {};
      const kept = {};
      for (const [key, m] of Object.entries(given)) if (ids.has(key)) kept[key] = m;

      try {
        marks = { ...saveReviews(cfg, doc.file, kept), error: null };
      } catch (err) {
        return json(500, { error: err.message });
      }
      const n = Object.keys(marks.reviews[doc.file] || {}).length;
      log('reviews  ' + doc.file + '  (' + n + (n === 1 ? ' mark' : ' marks') + ')');
      publish(doc);
      json(200, { version: state().version });
    });
  }

  /* -------------------------------------------------------------- comments */

  // One change at a time: { op: "add", comment }, { op: "edit", n, body } or
  // { op: "remove", n }. It is made to the file as it is now, not as this
  // server last read it, so a comment resolved from outside a moment ago stays
  // resolved. The page that sent it takes the list from the reply, and every
  // other open page gets it as a new version of the data.
  function saveComment(req, res) {
    posted(req, res, 1 << 16, (op, json) => {
      if (!cfg.commentsFile) return json(404, { error: 'Comments are turned off for this project' });
      const now = readComments(cfg);
      if (now.error) return json(500, { error: now.error + '. Fix it, and nothing in it is lost.' });
      const done = applyComment(now, op, new Set(docs.map((d) => d.file)), new Date().toISOString());
      if (done.error) return json(400, { error: done.error });

      // removing a comment that is already gone changes nothing, so writes nothing
      const raw = formatComments(done);
      if (raw !== formatComments(now)) {
        try {
          fs.writeFileSync(cfg.commentsFile, raw);
        } catch (err) {
          return json(500, { error: 'Could not write ' + path.basename(cfg.commentsFile) + ': ' + err.message });
        }
        notes = { next: done.next, comments: done.comments, raw, error: null };
        const n = done.n || op.n, it = now.comments.concat(done.comments).find((c) => c.n === n);
        log('comments ' + (it && it.kind === 'highlight' ? 'highlight ' : '') + n + ' ' +
          { add: 'added', edit: 'edited', remove: 'removed' }[op.op]);
        publish();
      }
      json(200, { comments: done.comments, n: done.n });
    });
  }

  const server = http.createServer((req, res) => {
    if (!LOCAL_HOST.test(req.headers.host || '')) return reply(res, 403, 'text/plain; charset=utf-8', 'Forbidden');
    let p;
    try { p = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); }
    catch { return reply(res, 400, 'text/plain; charset=utf-8', 'Bad request'); }

    if (p === '/__lowkey-doc/events') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
      res.write('retry: 1000\n\n');
      send(res, state());
      clients.add(res);
      req.on('close', () => clients.delete(res));
      return;
    }
    if (p === '/__lowkey-doc/data.json') {
      return reply(res, 200, TYPES['.json'],
        JSON.stringify({ version: state().version, docs, reviews: marks.reviews, comments: notes.comments, was }));
    }
    if (p === '/__lowkey-doc/settings') return saveSettings(req, res);
    if (p === '/__lowkey-doc/reviews') return saveReview(req, res);
    if (p === '/__lowkey-doc/comments') return saveComment(req, res);
    if (p === '/' || p === '/index.html') {
      const page = html || '<!doctype html><meta charset="utf-8"><title>' + escHtml(cfg.title) +
        '</title><body><pre>' + escHtml(error || 'Building…') + '</pre></body>';
      return reply(res, 200, TYPES['.html'], withLive(page));
    }
    // the vendored scripts, then anything a document points at (images)
    const file = inside(cfg.outDir, p) || inside(cfg.docsDir, p);
    if (!file) return reply(res, 404, 'text/plain; charset=utf-8', 'Not found');
    reply(res, 200, TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', fs.readFileSync(file));
  });

  rebuild();
  if (!seq) throw new Error(error);
  arm();

  const url = await listen(server, port);
  const beat = setInterval(() => { for (const res of clients) res.write(': ping\n\n'); }, 25000);
  beat.unref();

  if (!quiet) {
    console.log(cfg.title + '  (lowkey-doc ' + VERSION + ')');
    console.log('  ' + docs.length + (docs.length === 1 ? ' document' : ' documents') + ' from ' + cfg.docsDir);
    console.log('  mermaid: ' + assets.mermaid.note + '  ·  elk: ' + assets.elk.note + '  ·  font: ' + assets.font.note);
    console.log('  -> ' + path.join(cfg.outDir, 'index.html'));
    if (marks.error) console.log('  reviews: not shown - ' + marks.error);
    if (notes.error) console.log('  comments: not shown - ' + notes.error);
    console.log('\n  live at ' + url + '   (Ctrl+C to stop)\n');
  }
  if (open) openInBrowser(url);

  const close = () => new Promise((resolve) => {
    clearInterval(beat);
    clearTimeout(settle);
    clearInterval(retry);
    disarm();
    followLinks([]);
    for (const res of clients) res.end();
    clients.clear();
    server.close(() => resolve());
    if (server.closeAllConnections) server.closeAllConnections();
  });
  return { url, close };
}

/* ------------------------------------------------------------------ helpers */

// Recursive watching is native on Windows and macOS, and on Linux from Node 20.
// Elsewhere: the folder, plus each folder directly inside it - as deep as
// listDocs ever looks - following sub-folders as they come and go.
function watchTree(dir, onEvent, onError) {
  try {
    const w = fs.watch(dir, { recursive: true }, (_, name) => onEvent(name && String(name)));
    w.on('error', onError);
    return [w];
  } catch (err) {
    if (err.code !== 'ERR_FEATURE_UNAVAILABLE_ON_PLATFORM') throw err;
  }
  const subs = new Map();
  const follow = () => {
    const now = new Set(fs.readdirSync(dir, { withFileTypes: true })
      .filter((e) => !e.name.startsWith('.') && (e.isDirectory() || e.isSymbolicLink() && isDir(path.join(dir, e.name))))
      .map((e) => e.name));
    for (const [name, w] of subs) if (!now.has(name)) { w.close(); subs.delete(name); }
    for (const name of now) {
      if (subs.has(name)) continue;
      try {
        const w = fs.watch(path.join(dir, name), (_, f) => onEvent(name + '/' + (f || '')));
        w.on('error', () => {});
        subs.set(name, w);
      } catch { /* gone again already */ }
    }
  };
  const top = fs.watch(dir, (_, name) => {
    try { follow(); } catch { /* the folder itself is going; its watcher reports that */ }
    onEvent(name && String(name));
  });
  top.on('error', onError);
  follow();
  return [top, { close: () => { for (const w of subs.values()) w.close(); subs.clear(); } }];
}

function isDir(p) {
  try { return fs.statSync(p).isDirectory(); } catch { return false; }
}

// The page's shell is everything but the documents. When it changes - the
// configuration, or Lowkey Doc itself after a restart - an open page reloads
// rather than patching.
function shellOf(cfg, assets) {
  return sha(pageFor(cfg, [], assets) + LIVE_CSS + LIVE_JS);
}

function listen(server, port, tries = 20) {
  return new Promise((resolve, reject) => {
    const onError = (err) => {
      server.off('listening', onListening);
      if (err.code === 'EADDRINUSE' && port && tries > 1) resolve(listen(server, port + 1, tries - 1));
      else reject(err);
    };
    const onListening = () => {
      server.off('error', onError);
      resolve('http://127.0.0.1:' + server.address().port + '/');
    };
    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(port, '127.0.0.1');
  });
}

function inside(base, p) {
  const file = path.resolve(base, p.replace(/^[\\/]+/, ''));
  if (file !== base && !file.startsWith(base + path.sep)) return null;
  try { return fs.statSync(file).isFile() ? file : null; } catch { return null; }
}

function reply(res, status, type, body) {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(body);
}

function readOr(file) {
  try { return file ? fs.readFileSync(file, 'utf8') : null; } catch { return null; }
}

const escHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
