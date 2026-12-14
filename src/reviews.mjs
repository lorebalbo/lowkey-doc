// reviews.mjs
// ------------------------------------------------------------------
// The reader's Reviewed marks belong to the project, not to one browser: they
// are kept in docs.reviews.json beside docs.config.json, committed like any
// other file, so a team shares one set of marks and git says who changed them.
// Every build reads the file into the page. Only lowkey-doc --watch writes it:
// a page opened from its file cannot write anything.
//
// A mark carries a fingerprint of the words it was given for. Edit those words
// and the mark stops matching, so the section reads as open again - and so do
// the chapter and the document above it - until someone reviews it again.
//
// The words themselves, as they were when a person last reviewed them, are the
// section's baseline: what the page compares an edited section against. They
// have a file of their own, docs.baselines.json, because a baseline has to
// outlive its mark. An agent following the write-doc skill deletes the mark of
// a section it edits, copies of that skill already installed stay as they are
// until someone runs init --force, and an older lowkey-doc writes
// docs.reviews.json back with nothing but { sig, at } in it.
// ------------------------------------------------------------------

import fs from 'node:fs';
import crypto from 'node:crypto';

const SIG_RE = /^[0-9a-f]{12}$/;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

// The words of some rendered HTML: what a reader agrees with. Markup and the
// page's own buttons are left out, so a change in how Lowkey Doc draws a page
// does not reopen every review.
export const words = (html) => html
  .replace(/<button\b[\s\S]*?<\/button>/g, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

export const fingerprint = (text) => crypto.createHash('sha1').update(text).digest('hex').slice(0, 12);

const asMark = (m) => m && SIG_RE.test(m.sig) && DAY_RE.test(m.at) ? { sig: m.sig, at: m.at } : null;
const asWords = (w) => typeof w === 'string' ? w : null;

// Both files hold { "<file>": { "<section id>": value } }, with "" standing for
// the document's own words. Only well-formed values survive: `as` gives the
// value to keep, or null.
function clean(docs, as) {
  const out = {};
  if (!docs || typeof docs !== 'object' || Array.isArray(docs)) return out;
  for (const [file, marks] of Object.entries(docs)) {
    if (!marks || typeof marks !== 'object' || Array.isArray(marks)) continue;
    const kept = {};
    for (const [key, v] of Object.entries(marks)) {
      const value = as(v);
      if (value !== null) kept[key] = value;
    }
    if (Object.keys(kept).length) out[file] = kept;
  }
  return out;
}

function read(file, as) {
  let raw = null;
  try {
    if (file) raw = fs.readFileSync(file, 'utf8');
    return { docs: raw === null ? {} : clean(JSON.parse(raw).docs, as), raw, error: null };
  } catch (err) {
    return { docs: {}, raw, error: err.code === 'ENOENT' ? null : file + ' could not be read: ' + err.message };
  }
}

// The marks in the project, and why they could not be read if they could not.
export function readReviews(cfg) {
  const { docs, raw, error } = read(cfg.reviewsFile, asMark);
  return { reviews: docs, raw, error };
}

// The same for the baselines: { "<file>": { "<section id>": "<words>" } }.
export function readBaselines(cfg) {
  const { docs, raw, error } = read(cfg.baselinesFile, asWords);
  return { baselines: docs, raw, error };
}

const inNameOrder = (docs) => Object.keys(docs).sort((a, b) => a.localeCompare(b));

// One line per mark, documents in name order: a diff shows exactly which
// sections were reviewed, and two people reviewing different documents do not
// touch the same lines.
export function formatReviews(reviews) {
  const q = JSON.stringify;
  const files = inNameOrder(reviews);
  return '{\n  "version": 1,\n  "docs": {' + (files.length ? '\n' + files.map((f) =>
    '    ' + q(f) + ': {\n' + Object.entries(reviews[f]).map(([key, m]) =>
      '      ' + q(key) + ': { "sig": ' + q(m.sig) + ', "at": ' + q(m.at) + ' }').join(',\n') +
    '\n    }').join(',\n') + '\n  ' : '') + '}\n}\n';
}

// Replace one document's marks and write the file. A file that cannot be read
// is never written over: it may be one merge away from holding everyone's work.
export function saveReviews(cfg, file, marks) {
  const now = readReviews(cfg);
  if (now.error) throw new Error(now.error + '. Fix it, and nothing in it is lost.');
  const reviews = { ...now.reviews };
  const kept = clean({ [file]: marks }, asMark)[file];
  if (kept) reviews[file] = kept; else delete reviews[file];
  const text = formatReviews(reviews);
  if (text !== now.raw) fs.writeFileSync(cfg.reviewsFile, text);
  return { reviews, raw: text };
}

// Bring docs.baselines.json up to date with the marks: wherever a mark still
// matches its words, those words are the baseline. Doing it twice changes
// nothing. `reviewed` is the document whose review was just saved, and only its
// baselines can go: those of sections it no longer has. On any other call a
// section that is missing may be on its way from one place to another. A file
// that cannot be read is never written over, and one that cannot be written is
// reported, not thrown: a review must not be lost for want of its baseline.
export function keepBaselines(cfg, docs, reviews, reviewed = null) {
  const now = readBaselines(cfg);
  if (!cfg.baselinesFile || now.error) return now;
  const baselines = { ...now.baselines };
  for (const doc of docs) {
    const marks = reviews[doc.file] || {}, before = baselines[doc.file] || {};
    const kept = doc === reviewed ? {} : { ...before };
    for (const { id, sig, text } of doc.own) {
      if (marks[id] && marks[id].sig === sig) kept[id] = text;
      else if (Object.hasOwn(before, id)) kept[id] = before[id];
    }
    if (Object.keys(kept).length) baselines[doc.file] = kept; else delete baselines[doc.file];
  }

  const files = inNameOrder(baselines);
  const raw = JSON.stringify({ version: 1, docs: Object.fromEntries(files.map((f) => [f, baselines[f]])) }, null, 2) + '\n';
  if (raw === now.raw || (now.raw === null && !files.length)) return now;
  try {
    fs.writeFileSync(cfg.baselinesFile, raw);
  } catch (err) {
    return { ...now, error: cfg.baselinesFile + ' could not be written: ' + err.message };
  }
  return { baselines, raw, error: null };
}

// The baselines of the parts whose words are no longer the ones reviewed:
// { "<file>": { "<section id>": "<words>" } }. The page gets these and no others.
export function changedSince(docs, baselines) {
  const was = {};
  for (const doc of docs) {
    const before = baselines[doc.file] || {};
    const moved = doc.own.filter(({ id, text }) => Object.hasOwn(before, id) && before[id] !== text);
    if (moved.length) was[doc.file] = Object.fromEntries(moved.map(({ id }) => [id, before[id]]));
  }
  return was;
}
