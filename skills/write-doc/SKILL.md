---
name: write-doc
description: Write a new high-level product document for this project's documentation folder, change an existing one, or act on a comment or highlight a reader left on the dashboard. Use when asked to document a feature, flow, or area for a non-technical reader — "write a doc about X", "document the checkout flow", "add a docs page for onboarding", "update the onboarding doc" — or pointed at a comment — "comment 3", "do what comment 3 asks", "the comment on 2.3", "the comment that says…", "resolve comment 4" — or at what a reader highlighted — "what I highlighted", "the highlighted parts", "highlight 4".
---

# Writing a document

These are **high-level product documents**: plain-language guides to what a person
experiences, with diagrams anyone can follow. They are not architecture or implementation docs.

Read an existing document in the same folder before writing — match its voice and shape. The
folder is whatever `docs.config.json` sets as `"docs"` (`docs/` if there is no config).

## Rules

1. **Describe the experience, not the code.** What the user sees, taps, and gets back. No file
   names, function names, table names, or libraries in the body. If a technical decision must be
   recorded, put it in an appendix at the very end, clearly marked as direction, not detail.
2. **Plain language.** Short sentences. Define any term the reader might not know; add a
   **Quick glossary** at the end if the doc uses more than a couple.
3. **Diagrams.** Include a Mermaid diagram for every flow, state machine, or set of relationships
   a diagram would make clearer — not just one per doc. See [Diagrams](#diagrams) below.
4. **Tables** for "what exists where" / availability comparisons.
5. **Link every mention.** Any reference to another section, another document, or an open point is
   a link — never a bare "see below" or "see the other doc". Same-doc:
   `[the pipeline](#the-shape-of-the-flow)`. Other doc: `[CATALOG](./2.%20CATALOG.md)`. Open point:
   `[open point](#op-1)`.
6. **Open points, only if there are any.** A `## Points to evaluate (open considerations)` section
   at the very bottom, before any appendix. Numbered list, each item anchored with
   `<a id="op-N"></a>` and starting with a bold one-line title, then what's undecided and the
   arguments each way. State the baseline behaviour until it's settled. These are questions, not
   decisions — anything settled belongs in the body.

## Diagrams

Prefer `flowchart TD`; use whatever Mermaid type fits (sequence, state, ER). Label nodes with what
the *user* does or sees, quote every label, and use `<br/>` for line breaks. A reader with no
technical background must be able to follow it.

The dashboard re-lays flowcharts and ER diagrams out with ELK, which routes edges at right angles
and reserves space for every edge label, so a dense chart stays readable without hand-tuning. Two
things still help it:

- **Name the transition, not the mechanism.** `-->|"tap Save"|` reads; `-->|"POST /parcels"|` does not.
- **Keep an edge label short.** One short phrase, or two lines split with `<br/>`. A label longer
  than a dozen words is prose that escaped into the diagram — move it to the paragraph above.

Do not hand-place nodes, add `linkStyle`, or otherwise fight the layout: the dashboard lays the
chart out itself, and those directives only affect the mermaid fallback.

For an `erDiagram`, the entity is drawn as a table with the keys pinned to its right edge, so:

- **Give the attributes** in a `{ ... }` block whenever the diagram is about a schema. An entity
  with no block is drawn as a plain named box — right for a diagram about how things relate, wrong
  for one about what is stored.
- **Mark the keys** as mermaid spells them — `PK`, `FK`, `UK`, comma-separated for more than one
  (`uuid parcel_id PK,FK`) — and quote a comment: `string note "free text"`.
- **Let the foreign key say what it joins.** A relationship is drawn from the foreign key's row to
  the row of the key it points at, so name it after the table (`sender_id`, `origin_airport_id`)
  or, when the name cannot say it, write `%% references dock.dock_code` on the line under it.
- **Name the role in the reader's words.** `VOYAGE ||--o{ STOWAGE : carries` reads;
  `: fk_stowage_voyage` does not.

## Shape

```markdown
# TITLE IN CAPS

> A plain-language guide to <what this covers>. It describes *what the user experiences*
> at each step, not how the code works. Each flow includes a diagram you can follow
> without any technical background.

---

## <Orienting section — the mental model, the two or three ideas to keep separate>

## <What exists where — a comparison table, if relevant>

## 1. <First flow>
   Prose, then a ```mermaid block.

## 2. <Next flow>
...

## Quick glossary   (if needed)

## Points to evaluate (open considerations)   (if any)

## Appendix — implementation direction   (only if a decision must be recorded)
```

## Changing what someone has reviewed

Readers mark sections **Reviewed** on the dashboard, and the marks are kept in `docs.reviews.json`
beside `docs.config.json`. A mark means a person read those words and agreed with them, so it must
not outlive them. Before editing a document, look for its file name in `docs.reviews.json`:

- **Every section whose words you change loses its mark: delete its line.** A section is keyed by
  its heading's GitHub-style anchor (`## 2. Inviting somebody in` → `"2-inviting-somebody-in"`),
  and `""` is the document's own words: the blockquote under the title and anything before the
  first section.
- **A mark covers only the words directly under its heading**, up to the next heading of any level.
  Changing a sub-section removes the sub-section's line, not its chapter's; the chapter and the
  document show as open on their own until the changed part is reviewed again.
- **Renaming a heading or moving a section** changes its anchor: delete its old line as well.
- Re-wrapping lines or changing only formatting leaves the words as they were: keep the mark.
- **Never add or change a mark yourself.** Only a person reviews.
- **Leave `docs.baselines.json` alone**, also when you delete a mark, rename a heading or move a
  section. It holds the words of each section as a person last reviewed them, and the dashboard
  compares your edit against them to show the reader in blue what changed. Only the dashboard
  writes it.
- **Say which reviewed sections you changed** at the end of your reply, so the reviewer knows what
  to read again.

The dashboard would show a changed section as open anyway, since each mark carries a fingerprint
of its words; deleting the line keeps the file honest in git as well.

## Acting on a comment or a highlight

Readers leave comments and highlights on the dashboard, and both are kept in `docs.comments.json`
beside `docs.config.json`. Each one is a record in its `"comments"` list. A comment:

```json
{
  "n": 3,
  "file": "4. READING.md",
  "where": "5. Comments > 5.1 Storage",
  "quote": "They live in your browser",
  "body": "Not true anymore.",
  "prefix": "words just before the quote",
  "suffix": "words just after it",
  "at": "2026-12-01T14:03:00.000Z"
}
```

A highlight is a comment with no words. Its record has `"kind": "highlight"` and no `body`:

```json
{
  "n": 4,
  "kind": "highlight",
  "file": "4. READING.md",
  "where": "5. Comments > 5.1 Storage",
  "quote": "Only lowkey-doc --watch writes it",
  "prefix": "words just before the quote",
  "suffix": "words just after it",
  "at": "2026-12-04T09:12:00.000Z"
}
```

The reader marked those words and said nothing about them. The person's own message says what to
do with them: expand them, fix them, explain them, or cut them. A record with no `"kind"` is a
comment.

- **Find the comment the person means.** Match what they said against `n` (*comment 3*), `where`
  (*the comment on 5.1*, *the one in Comments*), `file` (*the comment in the reading doc*), and the
  words of `body` and `quote` (*the comment that says it is not true*). If more than one matches,
  ask which.
- **Find what they highlighted.** For *what I highlighted*, *the highlighted parts* or *my
  highlights*, take every record with `"kind": "highlight"`. Keep only those in one `file` when
  the person names a document, and those whose `where` names a section when they name one
  (*the highlights in 5.1*). *Highlight 4* is the record whose `n` is 4. Comments and highlights
  share one count, so no number belongs to both.
- **Find the passage.** `file` is relative to the documents folder that `docs.config.json` names
  in `"docs"` (`docs/` if it names none). Search that file for `quote`. It is the text as the page
  shows it, without Markdown marks, link targets or the source's line breaks, so search for a few
  of its words rather than all of it. `prefix` and `suffix` tell two copies of the same words apart.
- **Leave the record in place** when you have done what it asks. Remove it only when the person
  asks to resolve or delete the comment, or to remove the highlight: delete that one record from
  `"comments"` and change nothing else, `"next"` included, since it keeps a deleted comment's
  number from being handed out again. With `lowkey-doc --watch` running, the open page drops the
  comment or the highlight.
- The rules above about reviewed sections still apply to the words you change.

## Filing

- Name: `<n>. TITLE-IN-CAPS.md` in the documents folder, `<n>` being the next free number.
  The number drives the order in the sidebar; a document without one sorts after the numbered ones.
- Sub-folders become their own group in the sidebar, named after the folder — put audits, reviews,
  and other second-class material in one rather than in the main run.
- Sections separated by `---`. Wrap prose at ~100 columns.
- After writing, check whether the document settled anything about the product; if so update the
  project's context document (usually `0. CONTEXT.md` or `0. ABOUT.md`).
