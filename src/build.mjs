// build.mjs - read the documents, write the page.

import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { listDocs, assignIds, buildDoc } from './collect.mjs';
import { vendorMermaid, vendorElk, vendorFont, writeNotices } from './vendor.mjs';
import { renderPage } from './page.mjs';
import { readReviews, readBaselines, changedSince } from './reviews.mjs';
import { readComments } from './comments.mjs';
import { DEFAULTS, CLI, VERSION } from './config.mjs';

export async function build(cfg, { open = true, refresh = false, quiet = false } = {}) {
  const { docs, skipped } = collectDocs(cfg);
  if (!quiet) for (const s of skipped) console.warn('  skipped: ' + s);

  const assets = await vendorAssets(cfg, refresh);
  const marks = readReviews(cfg);
  const kept = readBaselines(cfg);
  const notes = readComments(cfg);
  const html = pageFor(cfg, docs, assets, marks.reviews, notes.comments, changedSince(docs, kept.baselines));

  const outFile = path.join(cfg.outDir, 'index.html');
  fs.writeFileSync(outFile, html);

  const report = {
    outFile,
    docs,
    bytes: fs.statSync(outFile).size,
    notes: { mermaid: assets.mermaid.note, elk: assets.elk.note, font: assets.font.note },
    reviews: marks.error,
    baselines: kept.error,
    comments: notes.error,
  };

  if (!quiet) print(cfg, report);
  if (open) openInBrowser(outFile);
  return report;
}

// The documents half of a build, kept apart from the page so the watcher can
// redo it after a save without redoing everything. Hand the previous memo back
// in and only files whose bytes changed are rendered again - unless the set of
// files itself changed, which can move where any link points, so then every
// document is rendered again.
export function collectDocs(cfg, memo = null) {
  // A folder named on the command line was checked before we got here, so a
  // missing one is either the configured folder or the default docs/.
  const shown = (path.relative(process.cwd(), cfg.docsDir) || '.') + path.sep;
  if (!fs.existsSync(cfg.docsDir)) {
    throw new Error(cfg.configFile
      ? path.basename(cfg.configFile) + ' points at ' + shown + ', which does not exist.' +
        '\nCreate it, or run: ' + CLI + ' init'
      : 'No ' + shown + ' folder here.' +
        '\nSet one up with: ' + CLI + ' init' +
        '\nOr render another folder: ' + CLI + ' <folder>');
  }

  const { entries, links, skipped } = listDocs(cfg);
  if (!entries.length) {
    throw new Error('Nothing to render in ' + shown + ': add a .md file to it.' +
      '\nIt reads files ending in ' + [...cfg.extensions, ...Object.keys(cfg.verbatim)].join(', ') +
      skipped.map((s) => '\nSkipped: ' + s).join(''));
  }

  // ids first: cross-document links need to resolve to documents not yet built
  const byFile = assignIds(entries);
  const layout = JSON.stringify(entries.map((e) => [e.rel, e.group]));
  const reuse = memo && memo.layout === layout;
  const files = new Map();
  const changed = [];

  const docs = entries.map((e) => {
    const raw = fs.readFileSync(e.abs, 'utf8');
    const was = reuse && memo.files.get(e.rel);
    if (was && was.raw === raw) { files.set(e.rel, was); return was.doc; }
    let doc;
    try {
      doc = buildDoc(e, byFile, cfg, raw);
    } catch (err) {
      throw new Error(e.rel + ': ' + (err && err.message || err));
    }
    files.set(e.rel, { raw, doc });
    changed.push(doc.id);
    return doc;
  });

  return { docs, changed, links, skipped, memo: { layout, files } };
}

// ELK travels even when the default engine is mermaid, so a config edit under
// --watch can turn the clean layout on without fetching anything.
export async function vendorAssets(cfg, refresh = false) {
  fs.mkdirSync(cfg.outDir, { recursive: true });
  // The default output folder keeps itself out of git, so no project has to
  // remember to. A custom `out` may be meant to be committed (GitHub Pages).
  const ignore = path.join(cfg.outDir, '.gitignore');
  if (cfg.outDir === path.resolve(cfg.root, DEFAULTS.out) && !fs.existsSync(ignore)) {
    fs.writeFileSync(ignore, '# written by lowkey-doc: everything here is build output\n*\n');
  }
  const assets = {
    mermaid: await vendorMermaid(cfg.outDir, refresh),
    elk: await vendorElk(cfg.outDir, refresh),
    font: await vendorFont(cfg.outDir, refresh),
  };
  writeNotices(cfg.outDir);
  return assets;
}

// reviews and comments: what docs.reviews.json and docs.comments.json hold.
// was: the words last reviewed, of the parts that have changed since.
// The watcher leaves them out of the page it fingerprints as its shell, so
// saving one never reloads a page.
export function pageFor(cfg, docs, assets, reviews = {}, comments = [], was = {}) {
  return renderPage({
    cfg, docs, reviews, comments, was,
    fontCss: assets.font.css,
    mermaidTag: assets.mermaid.tag,
    elkTag: assets.elk.tag,
  });
}

function print(cfg, r) {
  const pad = (s, n) => String(s).padEnd(n).slice(0, n);
  console.log(cfg.title + '  (lowkey-doc ' + VERSION + ')');
  for (const d of r.docs) {
    console.log('  ' + String(d.badge).padStart(3) + '  ' + pad(d.title, 38) +
      String(d.sections.length).padStart(3) + ' sections' +
      (d.diagrams ? '  ' + d.diagrams + (d.diagrams > 1 ? ' diagrams' : ' diagram') : ''));
  }
  console.log('  mermaid: ' + r.notes.mermaid);
  console.log('  elk:     ' + r.notes.elk);
  console.log('  font:    ' + r.notes.font);
  if (r.reviews) console.log('  reviews: not shown - ' + r.reviews);
  if (r.baselines) console.log('  changes: not shown - ' + r.baselines);
  if (r.comments) console.log('  comments: not shown - ' + r.comments);
  console.log('  -> ' + r.outFile + '  (' + (r.bytes / 1024).toFixed(0) + ' KB)');
}

// `start` is a cmd built-in rather than a program, so on Windows it has to go
// through cmd; the empty first argument stops a quoted path being taken for
// the window title.
export function openInBrowser(target) {
  const [cmd, args] = process.platform === 'darwin' ? ['open', [target]]
    : process.platform === 'win32' ? ['cmd', ['/c', 'start', '""', target]]
    : ['xdg-open', [target]];
  execFile(cmd, args, (err) => { if (err) console.error('  (open failed: ' + err.message + ')'); });
}
