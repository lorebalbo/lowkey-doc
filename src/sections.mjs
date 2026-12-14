// sections.mjs
// ------------------------------------------------------------------
// Every heading takes ownership of the blocks that follow it, so the page can
// fold a whole section away and space two of them apart with one rule instead
// of a stack of heading margins. Numbers come from the nesting, not the level:
// a document whose top level is ## still starts at 1.
// ------------------------------------------------------------------

import { words, fingerprint } from './reviews.mjs';

const FOLD_SVG = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" ' +
  'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 6L8 10.5 12.5 6"/></svg>';
export const CHECK_SVG = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" ' +
  'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="8" r="6.3"/>' +
  '<path d="M5.3 8.2l1.9 1.9 3.6-3.9"/></svg>';
// The word on the button is drawn by CSS, so it is never part of the heading's
// text: not copied with it, not matched by search, not quoted by a comment.
const REVIEW_BTN = '<button class="rv" type="button" aria-pressed="false" aria-label="Reviewed">' + CHECK_SVG + '</button>';

const HEAD_RE = /^<h([1-6]) id="([^"]+)">([\s\S]*)<\/h[1-6]>$/;
const ANCHOR_RE = /^<a class="h-anchor"[^>]*>#<\/a>/;
export const SECNUM_RE = /^(\d+(?:\.\d+)*)[.)]?\s+(?=\S)/;
// empty anchors an author puts before the words, as in ## <a id="x"></a>5. Comments
const MARKS_RE = /^(?:<a\b[^>]*><\/a>\s*)*/;

export function nestSections(blocks, ctx) {
  // A --- written just above a heading is the author drawing the section break
  // by hand. The section itself draws that rule now, so drop the duplicate.
  blocks = blocks.filter((html, n) =>
    html !== '<hr>' || !(blocks[n + 1] || '').match(HEAD_RE));

  const root = { level: 0, kids: [] };
  const stack = [root];
  for (const html of blocks) {
    const m = html.match(HEAD_RE);
    if (!m) { stack[stack.length - 1].kids.push(html); continue; }
    const level = +m[1];
    while (stack.length > 1 && stack[stack.length - 1].level >= level) stack.pop();
    const node = { level, id: m[2], inner: m[3], kids: [] };
    stack[stack.length - 1].kids.push(node);
    stack.push(node);
  }
  // The shape of the sections, for reviews, with a fingerprint of the words
  // each one holds directly under its heading. A chapter with nothing of its
  // own before its first section has nothing of its own to review (sig null).
  // ctx.own lists the same parts in reading order, with the words themselves.
  const own = (node) => words(node.kids.filter((k) => typeof k === 'string').join('\n'));
  const outline = (node) => node.kids.filter((k) => typeof k !== 'string').map((k) => {
    const part = { id: k.id, sig: null, text: own(k) };
    ctx.own.push(part);
    const kids = outline(k);
    if (part.text || !kids.length) part.sig = fingerprint(part.text);
    return { id: k.id, sig: part.sig, kids };
  });
  ctx.outline = outline(root);
  ctx.intro = own(root);
  return emitSections(root, [], ctx);
}

function emitSections(node, prefix, ctx) {
  let n = 0;
  return node.kids.map((kid) => {
    if (typeof kid === 'string') return kid;
    n++;
    const anchor = (kid.inner.match(ANCHOR_RE) || [''])[0];
    let text = kid.inner.slice(anchor.length);

    // A heading that numbers itself keeps its own number: the prose around it
    // says things like "the diagram in 1.2", and a second number invented here
    // would both duplicate it and contradict the cross-reference.
    const marks = text.match(MARKS_RE)[0];
    const own = text.slice(marks.length).match(SECNUM_RE);
    const num = own ? own[1].split('.') : prefix.concat(n);
    const label = num.join('.');
    if (own) text = marks + text.slice(marks.length + own[0].length);
    ctx.numbers.set(kid.id, label);

    const head = '<h' + kid.level + ' id="' + kid.id + '" class="sec-head">' +
      '<span class="sec-gut">' +
        '<button class="sec-tog" type="button" tabindex="-1" aria-label="Fold section">' + FOLD_SVG + '</button>' +
        '<span class="sec-num">' + label + '</span>' +
      '</span>' +
      '<span class="sec-txt">' + text + '</span>' + anchor + (ctx.reviews ? REVIEW_BTN : '') +
      '</h' + kid.level + '>';
    return '<section class="sec" data-sec="' + kid.id + '">' + head +
      '<div class="sec-body">' + emitSections(kid, num, ctx) + '</div></section>';
  }).join('\n');
}
