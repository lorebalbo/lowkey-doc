// changes.mjs - which words of a text are new, next to an older version of it.
// ------------------------------------------------------------------
// The page colours the words that changed since a section was reviewed, and
// this is how it finds them. page.mjs puts newWords() into the page as it is
// written here, so the code the tests run is the code that ships. For the same
// reason it must not use anything from outside itself.
// ------------------------------------------------------------------

// Where `now` holds words that `was` does not, as [start, end] character
// offsets, neighbouring words joined into one. Words taken out of `was` leave
// nothing in `now` to point at, so they are not in the list.
export function newWords(was, now) {
  // A word is letters, marks, digits and _, with single joiners inside it, so
  // don't, 1.5 and src/app.mjs are one word each. A run of other punctuation is
  // a word of its own: when foo becomes "foo", only the quotes are new.
  var WORD = /[\p{L}\p{M}\p{N}_]+(?:[.'’/:@&+-][\p{L}\p{M}\p{N}_]+)*|[^\s\p{L}\p{M}\p{N}_]+/gu;
  // The most words taken out and put in that are worth telling apart. The
  // search takes time and memory by the square of it, and a text that has
  // changed more than this was rewritten: past it, everything between the
  // first change and the last counts as new.
  var MOST = 4000;

  // Each different word gets a number, the same one in both texts: comparing
  // numbers is most of the work, and three times as fast as comparing words.
  var numbers = new Map();
  function split(text) {
    var ids = [], at = [], hit;
    while ((hit = WORD.exec(text))) {
      if (!numbers.has(hit[0])) numbers.set(hit[0], numbers.size);
      ids.push(numbers.get(hit[0]));
      at.push([hit.index, WORD.lastIndex]);
    }
    return { ids: Int32Array.from(ids), at: at };
  }

  // what the two have in common at each end is no part of the search
  var old = split(was).ids, cur = split(now), from = 0, oldEnd = old.length, curEnd = cur.ids.length;
  while (from < oldEnd && from < curEnd && old[from] === cur.ids[from]) from++;
  while (oldEnd > from && curEnd > from && old[oldEnd - 1] === cur.ids[curEnd - 1]) { oldEnd--; curEnd--; }
  var a = old.subarray(from, oldEnd), b = cur.ids.subarray(from, curEnd);

  // Myers' O(ND) search for the fewest edits that turn a into b. rows[d][i] is
  // how far into a the best d edits get when i of them take a word out and the
  // rest put one in, which makes it x - 2i + d into b.
  var rows = [], found = false, d, i, x, y, up, row;
  // whether the last of those edits put a word in, rather than took one out
  function putIn(up, d, i) { return i === 0 || (i < d && up[i - 1] < up[i]); }

  for (d = 0; a.length && b.length && !found && d <= MOST; d++) {
    up = rows[d - 1];
    rows.push(row = new Int32Array(d + 1));
    for (i = 0; i <= d && !found; i++) {
      x = !d ? 0 : putIn(up, d, i) ? up[i] : up[i - 1] + 1;
      y = x - 2 * i + d;
      while (x < a.length && y < b.length && a[x] === b[y]) { x++; y++; }
      row[i] = x;
      found = x >= a.length && y >= b.length;
    }
  }

  // back along the edits it found, noting each word that was put in
  var ids = cur.ids, at = cur.at, fresh = new Uint8Array(ids.length);
  if (!found) fresh.fill(1, from, curEnd);
  else for (d--, i--; d > 0; d--) {
    up = rows[d - 1];
    if (putIn(up, d, i)) fresh[from + up[i] - 2 * i + d - 1] = 1;
    else i--;
  }

  // how good a place word n is to start at: 2 a sentence or a block, 1 a line
  function opens(n) {
    if (!n) return 2;
    var gap = now.slice(at[n - 1][1], at[n][0]);
    return /[.!?]\W*$/.test(now.slice(at[n - 1][0], at[n - 1][1])) || /\n\s*\n/.test(gap) ? 2 : /\n/.test(gap) ? 1 : 0;
  }

  // With "The cat ran." put before "The cat sat.", the new words are as truly
  // "ran. The cat" as "The cat ran.": a run can slide along while the word it
  // leaves is the one it takes. Each goes where a reader would start it.
  var out = [], last = 0, start, end, best, next;
  for (start = 0; start < ids.length; start = next) {
    next = start + 1;
    if (!fresh[start]) continue;
    while (fresh[next]) next++;
    best = start;
    end = next;
    while (start > last && ids[start - 1] === ids[end - 1]) { start--; end--; }
    for (; ; start++, end++) {
      if (opens(start) > opens(best)) best = start;
      if (end >= ids.length || (end >= next && fresh[end]) || ids[start] !== ids[end]) break;
    }
    end = best + end - start;
    if (out.length && best === last) out[out.length - 1][1] = at[end - 1][1];
    else out.push([at[best][0], at[end - 1][1]]);
    last = end;
    next = Math.max(next, end);
  }
  return out;
}
