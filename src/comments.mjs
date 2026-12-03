// comments.mjs
// ------------------------------------------------------------------
// The comments a reader leaves on the page belong to the project, not to one
// browser: they are kept in docs.comments.json beside docs.config.json, where
// the rest of the team sees them and so does an agent working in the
// repository. Every build reads the file into the page. Only lowkey-doc
// --watch writes it: a page opened from its file cannot write anything.
//
// Each comment has a number of its own, never given to another one even after
// it is deleted, so "comment 3" names one comment for as long as the file
// exists. It also says in words where it is - the headings around it, as the
// page numbers them - so it can be found from the file alone.
//
// The file holds highlights too. A highlight is a comment with no words: the
// reader marked a passage and said nothing about it. It carries
// "kind": "highlight" and no body, and takes its number from the same count.
// A comment has no kind at all, as before highlights existed, so a file
// written by an older version reads the same.
// ------------------------------------------------------------------

import fs from 'node:fs';

const isCount = (v) => Number.isInteger(v) && v > 0;
const isText = (v) => typeof v === 'string' && v.trim() !== '';
const str = (v) => typeof v === 'string' ? v : '';

const isHighlight = (c) => c.kind === 'highlight';

// A record the file can keep: a comment with some text, or a highlight.
const isRecord = (c) => isHighlight(c) || (c.kind === undefined && isText(c.body));

// One comment or highlight, with its fields in the order the file keeps them.
const record = (c) => isHighlight(c) ? {
  n: c.n, kind: 'highlight', file: c.file, where: str(c.where), quote: c.quote,
  prefix: str(c.prefix), suffix: str(c.suffix), at: str(c.at),
} : {
  n: c.n, file: c.file, where: str(c.where), quote: c.quote, body: c.body,
  prefix: str(c.prefix), suffix: str(c.suffix), at: str(c.at),
};

// The number a new comment gets: past every number in use and every number
// ever handed out, so a deleted comment's number does not come back.
const fresh = (next, comments) => Math.max(next, ...comments.map((c) => c.n + 1));

// Only well-formed records survive, in number order; a kind this version does
// not know is dropped rather than shown as something it is not. A number found
// twice - two branches that each added a comment, merged - stays with the
// first, and the later one gets a new number here, which the next save writes
// down.
function clean(obj) {
  const given = obj && Array.isArray(obj.comments) ? obj.comments : [];
  const kept = given.filter((c) => c && isCount(c.n) && isText(c.file) && isText(c.quote) && isRecord(c)).map(record);
  let next = fresh(obj && isCount(obj.next) ? obj.next : 1, kept);
  const seen = new Set();
  for (const c of kept) {
    if (seen.has(c.n)) c.n = next++;
    seen.add(c.n);
  }
  return { next, comments: kept.sort((a, b) => a.n - b.n) };
}

// The comments in the project, and why they could not be read if they could not.
export function readComments(cfg) {
  const none = { next: 1, comments: [], raw: null, error: null };
  if (!cfg.commentsFile) return none;
  let raw;
  try { raw = fs.readFileSync(cfg.commentsFile, 'utf8'); } catch { return none; }
  try {
    return { ...clean(JSON.parse(raw)), raw, error: null };
  } catch (err) {
    return { ...none, raw, error: cfg.commentsFile + ' could not be read: ' + err.message };
  }
}

// A field to a line, in number order, so a diff shows which comment changed.
export const formatComments = ({ next, comments }) =>
  JSON.stringify({ version: 1, next, comments }, null, 2) + '\n';

// One change sent by the page, made to the comments as they are now: what
// they are after it, with the number an add was given - or why it was refused.
// `files` are the documents a comment can be on.
export function applyComment({ next, comments }, op, files, at) {
  switch (op && op.op) {
    case 'add': {
      const c = op.comment || {};
      if (!files.has(c.file)) return { error: 'No such document' };
      if (c.kind !== undefined && !isHighlight(c)) return { error: 'Unknown kind' };
      if (!isText(c.quote) || !isRecord(c)) {
        return { error: isHighlight(c) ? 'A highlight needs a quote' : 'A comment needs a quote and some text' };
      }
      // the same words on the same spot are one comment, or one highlight, however often they are sent
      const r = record({ ...c, n: 0 });
      const twin = comments.find((x) => x.kind === r.kind && x.file === r.file && x.quote === r.quote &&
        x.prefix === r.prefix && x.suffix === r.suffix && x.body === r.body);
      if (twin) return { next, comments, n: twin.n };
      const n = fresh(next, comments);
      return { next: n + 1, comments: [...comments, { ...r, n, at }], n };
    }
    case 'edit': {
      const was = comments.find((c) => c.n === op.n);
      if (!was) return { error: 'There is no comment ' + op.n };
      if (isHighlight(was)) return { error: 'A highlight has no text to edit' };
      if (!isText(op.body)) return { error: 'A comment needs some text' };
      return { next, comments: comments.map((c) => c === was ? { ...c, body: op.body, at } : c) };
    }
    case 'remove':
      if (!isCount(op.n)) return { error: 'No comment number given' };
      return { next, comments: comments.filter((c) => c.n !== op.n) };
    default:
      return { error: 'Unknown op' };
  }
}
