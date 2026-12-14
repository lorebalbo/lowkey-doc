// collect.mjs
// ------------------------------------------------------------------
// Turn a folder of files into the ordered, grouped list the sidebar shows,
// then render each one.
//
// Ordering: a leading number wins ("2. CATALOG.md" before "10. TESTS.md",
// which a plain sort gets backwards); everything else follows alphabetically.
// Grouping: files sitting in the folder itself are one group, each sub-folder
// is another named after itself, and anything that is not Markdown is grouped
// by what it is (a schema dump, a data file) rather than shown as prose.
// ------------------------------------------------------------------

import fs from 'node:fs';
import path from 'node:path';
import { esc, plain, slugify, parkFences, renderBlocks, takeQuote } from './markdown.mjs';
import { nestSections, SECNUM_RE } from './sections.mjs';
import { words, fingerprint } from './reviews.mjs';
import { titleCase } from './config.mjs';

function orderKey(name) {
  const m = name.match(/^(\d+)/);
  return m ? String(+m[1]).padStart(4, '0') : 'zzz' + name.toLowerCase();
}

const extOf = (f) => (f.match(/\.[^.]+$/) || [''])[0].toLowerCase();

// A symbolic link counts as whatever it points at, under its own name. A target
// outside the documents folder lands in links, for the watcher to follow; a link
// that cannot be followed - broken, or a folder holding the documents folder
// itself - lands in skipped, with the reason.
function readDir(dir, home, links, skipped) {
  if (!fs.existsSync(dir)) return { files: [], dirs: [] };
  const files = [], dirs = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.')) continue;
    let kind = e;
    if (e.isSymbolicLink()) {
      const at = path.relative(process.cwd(), path.join(dir, e.name));
      let real;
      try { real = fs.realpathSync(path.join(dir, e.name)); kind = fs.statSync(real); }
      catch { skipped.push(at + ' is a broken link'); continue; }
      if (kind.isDirectory() && (home === real || home.startsWith(real + path.sep))) {
        skipped.push(at + ' links back to a folder that holds it');
        continue;
      }
      if (!real.startsWith(home + path.sep)) links.push({ real, dir: kind.isDirectory() });
    }
    if (kind.isFile()) files.push(e.name);
    else if (kind.isDirectory()) dirs.push(e.name);
  }
  return { files, dirs };
}

export function listDocs(cfg) {
  const home = fs.existsSync(cfg.docsDir) ? fs.realpathSync(cfg.docsDir) : cfg.docsDir;
  const links = [], skipped = [];
  const known = new Set([...cfg.extensions, ...Object.keys(cfg.verbatim)].map((e) => e.toLowerCase()));
  const isDoc = (f) => cfg.extensions.includes(extOf(f));
  const pick = (dir, rel, files = readDir(dir, home, links, skipped).files) => files
    .filter((f) => known.has(extOf(f)))
    .map((f) => ({ file: f, abs: path.join(dir, f), rel: rel ? rel + '/' + f : f }))
    .sort((a, b) => orderKey(a.file).localeCompare(orderKey(b.file)));

  const top = readDir(cfg.docsDir, home, links, skipped);
  const root = pick(cfg.docsDir, '', top.files);

  const out = [];
  // 1. the documents themselves
  for (const d of root.filter((d) => isDoc(d.file))) out.push({ ...d, group: cfg.rootGroup });

  // 2. one group per sub-folder, in the configured order then alphabetically
  const rank = (name) => {
    const i = cfg.groupOrder.findIndex((g) => g.toLowerCase() === name.toLowerCase());
    return i < 0 ? cfg.groupOrder.length : i;
  };
  const subs = top.dirs.slice().sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
  for (const sub of subs) {
    const label = titleCase(sub);
    for (const d of pick(path.join(cfg.docsDir, sub), sub)) out.push({ ...d, group: label });
  }

  // 3. whatever is not a document, grouped by what it is
  for (const d of root.filter((d) => !isDoc(d.file))) {
    out.push({ ...d, group: cfg.verbatim[extOf(d.file)] || 'Files' });
  }
  return { entries: out, links, skipped };
}

// Documents are addressed two ways: by the path a link actually writes
// ("./audits/one.md") and, for convenience, by bare filename ("one.md") - the
// second only where it is unambiguous, so two files called the same thing in
// different folders never silently resolve to each other.
export function assignIds(entries) {
  const taken = new Set();
  const map = new Map();
  const seenName = new Map();
  for (const e of entries) seenName.set(e.file, (seenName.get(e.file) || 0) + 1);

  for (const e of entries) {
    const stem = (seenName.get(e.file) > 1 ? e.rel : e.file).replace(/\.[^.]+$/, '');
    let id = slugify(stem.replace(/\//g, '-')) || 'doc';
    let n = 2;
    const base = id;
    while (taken.has(id)) id = base + '-' + n++;
    taken.add(id);
    map.set(e.rel, id);
    if (seenName.get(e.file) === 1) map.set(e.file, id);
  }
  return map;
}

export function buildDoc(entry, byFile, cfg, raw = fs.readFileSync(entry.abs, 'utf8')) {
  const name = entry.file.replace(/\.[^.]+$/, '');
  const id = byFile.get(entry.file);
  const seen = new Map();
  const ctx = {
    blocks: [], headings: [], byFile, numbers: new Map(), outline: [], own: [], intro: '', reviews: cfg.reviews !== false,
    uniqueSlug(base) {
      const key = base || 'section';
      const n = seen.get(key) || 0;
      seen.set(key, n + 1);
      return n ? key + '-' + n : key;
    },
  };

  // own: the document's own words, for reviews - its standfirst and whatever
  // comes before its first section; a verbatim file is all its own words.
  // text: the same words as the page shows them. They differ for a verbatim
  // file, whose fingerprint is of the file as written: taking it from the page
  // instead would reopen every review of one
  let title = name, subtitle = '', html, own, text;

  if (cfg.extensions.includes(extOf(entry.file))) {
    const lines = parkFences(raw, ctx);

    // H1 becomes the page title
    const h1 = lines.findIndex((l) => /^# +\S/.test(l));
    if (h1 >= 0) {
      title = plain(lines[h1].replace(/^# +/, ''));
      lines.splice(h1, 1);
    }

    // the blockquote under it - all of it, every paragraph - becomes the subtitle
    let j = 0;
    while (j < lines.length && !lines[j].trim()) j++;
    if (j < lines.length && /^ {0,3}>/.test(lines[j])) {
      const lede = takeQuote(lines, j);
      subtitle = renderBlocks(lede.buf, ctx);
      lines.splice(0, lede.end);
    }

    html = nestSections(renderBlocks(lines, ctx, true), ctx);
    own = text = (words(subtitle) + ' ' + ctx.intro).trim();
  } else {
    const kind = extOf(entry.file).slice(1);
    subtitle = '<p>Kept verbatim as <code>' + esc(kind) + '</code>.</p>';
    html = '<div class="code-wrap"><span class="code-lang">' + esc(kind) +
      '</span><pre class="code"><code>' + esc(raw) + '</code></pre></div>';
    own = raw.replace(/\s+/g, ' ').trim();
    text = words(subtitle) + ' ' + words(html);
  }

  const badge = (name.match(/^(\d+)/) || [])[1] || (name.trim()[0] || '?').toUpperCase();

  const doc = {
    id, title, subtitle, html, badge,
    outline: ctx.outline,
    sig: own || !ctx.outline.length ? fingerprint(own) : null,
    group: entry.group,
    file: entry.rel || entry.file,
    words: raw.split(/\s+/).filter(Boolean).length,
    // counted from the rendered page, not from the fences found: a diagram
    // inside an HTML comment is parked like any other but never emitted
    diagrams: (html.match(/data-diagram/g) || []).length,
    sections: ctx.headings.filter((h) => h.level <= 2).map((h) => {
      const num = ctx.numbers.get(h.id) || '';
      const own = h.text.match(SECNUM_RE);
      return { id: h.id, num, text: own && own[1] === num ? h.text.slice(own[0].length) : h.text };
    }),
  };
  // Every part with words of its own to review, and those words: { id, sig, text },
  // the document itself under "". A document is sent to the page whole, and the
  // page has these words already in its html, so JSON must not see this list.
  return Object.defineProperty(doc, 'own', {
    value: [{ id: '', sig: doc.sig, text }, ...ctx.own].filter((part) => part.sig !== null),
  });
}
