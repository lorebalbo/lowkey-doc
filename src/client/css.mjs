// css.mjs - the whole stylesheet, inlined into the page.

// The two palettes, written once each: the light one is used twice, by its own
// name and by "system" on a computer set to light.
const DARK = `
  color-scheme:dark;
  --bg:#1c1d20; --surface:#222326; --surface-2:#292a2e;
  --ink:#d6d3cc; --muted:#a19d95; --faint:#8f8b83;
  --wash:236 232 224; --line:rgb(var(--wash) / .085); --line-2:rgb(var(--wash) / .15);
  --shadow:0 0 0; --shadow-k:.85;
  /* the one accent, a dusk blue, for what is lit, current or alive; reviewed is
     a sage as soft as it, so the two sit together. A reader's highlight takes
     the palette's warm amber, so it never passes for a comment */
  --accent:#86a9d4; --ok:#86b99a; --bad:#d39090; --mark:#e3b95a;
  /* a filled button is the ink with the page's colour on it */
  --on-ink:#1c1d20; --ink-hover:#c4c1ba;
  --code-bg:rgb(var(--wash) / .06); --code-bg-on-white:rgb(var(--wash) / .07); --code-bg-table:rgb(var(--wash) / .06);
  --code-ring:rgb(var(--wash) / .1); --code-ink:#bccbdc; --code-var:#d2b47c; --code-text:#cdcac3;
  --scroll:rgb(var(--wash) / .13); --scroll-on:rgb(var(--wash) / .24);
  --tip-bg:#2c2d31;
  /* HTTP verbs, and the colours code is highlighted in */
  --v-get:#8fb0d8; --v-post:#8dbd9d; --v-put:#cfaa76; --v-patch:#ada0d3; --v-delete:#d39090; --v-other:#aaa69e;
  --hl-key:#9fb9d8; --hl-str:#9cc0a3; --hl-num:#cfaa76; --hl-lit:#b3a6d4; --hl-kw:#8fb0d8;
  --hl-type:#88bcc0; --hl-fn:#b3a6d4; --hl-var:#cf9bb3; --hl-com:#8f8b83;
  --pie-1:#86a9d4; --pie-2:#5f84b3; --pie-3:#3f5f87; --pie-4:#a19d95; --pie-5:#45474d;
  /* diagrams */
  --dg-node:#26272b; --dg-node-line:#45464b; --dg-edge:#7f7c76; --dg-edge-text:#a19d95;
  --dg-group:#1f2023; --dg-group-line:#333438; --dg-hot-soft:#2a3442;
  --dg-tie:#45464b; --dg-life:#3a3b40; --dg-text-2:#bdb9b1;
  --dg-er-line:#323337; --dg-er-badge:#2d2e32; --dg-er-badge-line:#3d3e43; --dg-er-badge-ink:#a19d95;
  --dg-er-badge-pk:#35373c; --dg-er-badge-pk-line:#4b4d53;
  /* sequences: notes are the one warm surface, so an aside never reads as a message */
  --dg-seq-num:#5a5c62; --dg-seq-num-ink:#ecebe6;
  --dg-seq-note:#2b2922; --dg-seq-note-line:#4a4535; --dg-seq-note-ink:#d6ccab;`;

const LIGHT = `
  color-scheme:light;
  /* paper, not a lightbox: an off-white with a little warmth in it, and ink
     that is a deep warm grey rather than black */
  --bg:#f3f0e9; --surface:#f8f6f0; --surface-2:#ebe7de;
  --ink:#2f2d29; --muted:#625e56; --faint:#6e6a61;
  --wash:70 55 30; --line:rgb(var(--wash) / .12); --line-2:rgb(var(--wash) / .2);
  --shadow:70 55 30; --shadow-k:.28;
  --accent:#3a6797; --ok:#357353; --bad:#a34444; --mark:#bf8f1f;
  --on-ink:#f6f4ee; --ink-hover:#4a4741;
  --code-bg:rgb(var(--wash) / .06); --code-bg-on-white:rgb(var(--wash) / .06); --code-bg-table:rgb(var(--wash) / .055);
  --code-ring:rgb(var(--wash) / .11); --code-ink:#3b4d6e; --code-var:#87601c; --code-text:#36342f;
  --scroll:rgb(var(--wash) / .18); --scroll-on:rgb(var(--wash) / .3);
  --tip-bg:#fbfaf6;
  --v-get:#2f5f93; --v-post:#2f6f4c; --v-put:#8a5a16; --v-patch:#644aa0; --v-delete:#9c3a3a; --v-other:#625e56;
  --hl-key:#2f5f93; --hl-str:#3a6e4c; --hl-num:#8a5a16; --hl-lit:#644aa0; --hl-kw:#2f5f93;
  --hl-type:#2a6b72; --hl-fn:#644aa0; --hl-var:#94416a; --hl-com:#6e6a61;
  --pie-1:#3a6797; --pie-2:#6b8fb8; --pie-3:#a3bcd6; --pie-4:#8c877d; --pie-5:#d3cec3;
  --dg-node:#fbfaf6; --dg-node-line:#c9c3b7; --dg-edge:#8c877d; --dg-edge-text:#625e56;
  --dg-group:#efebe3; --dg-group-line:#ddd8cd; --dg-hot-soft:#e2e8ef;
  --dg-tie:#c9c3b7; --dg-life:#d6d1c6; --dg-text-2:#4a4740;
  --dg-er-line:#e3ded3; --dg-er-badge:#eeeae2; --dg-er-badge-line:#dbd5c9; --dg-er-badge-ink:#625e56;
  --dg-er-badge-pk:#e3dfd5; --dg-er-badge-pk-line:#cdc6b8;
  --dg-seq-num:#8c877d; --dg-seq-num-ink:#fff;
  --dg-seq-note:#f6efda; --dg-seq-note-line:#e0d3ab; --dg-seq-note-ink:#5a4e2e;`;

export const CSS = `
*,*::before,*::after{box-sizing:border-box}
/* At its top and its end the page stops, rather than bounce away from the parts
   fixed over it. Only up and down: a swipe sideways still goes back. */
html{-webkit-text-size-adjust:100%;overscroll-behavior-y:none}
:root{
  /* Everything a theme does not change. The colour tokens below this block are
     the theme's; the derived ones here are worked out from them, so a theme
     sets its accent once and every wash and ring of it follows. */
  --accent-soft:color-mix(in srgb,var(--accent) 13%,transparent);
  --accent-ring:color-mix(in srgb,var(--accent) 38%,transparent);
  --ok-soft:color-mix(in srgb,var(--ok) 13%,transparent);
  --ok-ring:color-mix(in srgb,var(--ok) 38%,transparent);
  --hover:rgb(var(--wash) / .05);
  --serif:"Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif;
  --mono:ui-monospace,"JetBrains Mono","Cascadia Mono",SFMono-Regular,"SF Mono",Menlo,Consolas,monospace;
  /* Figtree is vendored into the page as a variable font; everything after it
     is the offline fallback. Swap this one line to re-face the whole dashboard. */
  --font:Figtree,"Avenir Next","Segoe UI",system-ui,-apple-system,BlinkMacSystemFont,Helvetica,Arial,sans-serif;
  /* The page outside its diagrams is set in five sizes of text - 12, 13, 15, 18
     and 28px - two weights, one corner, and space in steps of 4px. A new part
     takes one of these rather than a size of its own. */
  --strong:600; --r:6px;
  /* Movement is set in three times and one curve: --quick for what answers the
     pointer, --fade for what appears and leaves, --move for what opens, closes or
     goes somewhere. motion.mjs reads the last two and the curve from here. */
  --quick:.12s; --fade:.18s; --move:.24s; --ease:cubic-bezier(.2,.7,.3,1);
  /* --side is the sidebar's own width, --rail the room the page gives it */
  --side:280px; --rail:var(--side);
  /* the least room either side of the text: a section's number hangs in it */
  --gutter:48px;
  /* entity tables: the header band and the row hover are washes laid over the
     box, so a classDef colour on an entity still reads through them */
  --dg-er-head:rgb(var(--wash) / .035); --dg-er-head-hot:color-mix(in srgb,var(--accent) 9%,transparent);
  --dg-er-hover:color-mix(in srgb,var(--accent) 10%,transparent);
  --dg-hot:var(--accent);
}

/* Registered as lengths so that they can ease: the sidebar's room and the two
   margins. Everything worked out from one of them then moves with it. */
@property --rail{syntax:"<length>";inherits:true;initial-value:0px}
@property --margin{syntax:"<length>";inherits:true;initial-value:0px}
@property --beside{syntax:"<length>";inherits:true;initial-value:0px}

/* A box being opened or closed (from() in motion.mjs): on the page until it has
   closed, and cut off at the height it has got to */
.is-folding{display:block!important;overflow:hidden!important}

/* ---- themes ----
   Two, both made to be read for hours. What tires the eye on a screen is not
   dark or light as such but the extremes: pure white on pure black (the text
   glows and smears, worst for astigmatic eyes), a glaring white page, and
   saturated colour. So neither theme goes near the ends of the scale - body
   text sits near 11-12:1, not the 18:1 of white on black, and secondary text
   still clears 5.5:1 - the neutrals lean a little warm, and every colour is a
   muted one, kept for what means something. Nothing textured sits behind the
   text. The theme is data-theme on the root - dark, light, or system, which
   follows the computer's own setting as it changes - set from the config
   (theme), or from the reader's own pick in Settings, before the first frame.

   --wash and --shadow are bare rgb triplets, used as rgb(var(--wash) / a): the
   wash is what hover, rules and plates are made of - light on the dark page,
   dark on the light one - and --shadow-k scales every shadow at once.
   Tokens mermaid is handed (diagrams.mjs, initMermaid) must stay plain hex. */
:root,:root[data-theme=dark],:root[data-theme=system]{
${DARK}
}
:root[data-theme=light]{
${LIGHT}
}
/* system: the reader's own setting, followed as it changes */
@media (prefers-color-scheme:light){:root[data-theme=system]{
${LIGHT}
}}
/* one theme fades into the other (swap() in motion.mjs) */
::view-transition-old(root),::view-transition-new(root){animation-duration:var(--fade)}
/* Paper is white: printing goes back to ink on white rather than spend a
   cartridge on a dark page, or lose the text when backgrounds are dropped.
   :root[data-theme] so it outranks either theme. */
@media print{:root,:root[data-theme]{color-scheme:light;
  --bg:#fff; --ink:#141a26; --muted:#5f6674; --faint:#98a0ad; --line:#d7dbe2; --line-2:#c3c9d4;
  --surface:#fff; --surface-2:#f2f3f6; --accent:#1d4ed8; --ok:#357353; --mark:#bf8f1f; --on-ink:#fff;
  --wash:20 26 38; --tip-bg:#fff; --dg-hot-soft:#e8edf5; --dg-seq-num-ink:#fff;
  --v-get:#2f5f93; --v-post:#2f6f4c; --v-put:#8a5a16; --v-patch:#644aa0; --v-delete:#9c3a3a; --v-other:#5f6674;
  --hl-key:#2f5f93; --hl-str:#3a6e4c; --hl-num:#8a5a16; --hl-lit:#644aa0; --hl-kw:#2f5f93;
  --hl-type:#2a6b72; --hl-fn:#644aa0; --hl-var:#94416a; --hl-com:#8a91a0;
  --code-bg:#f5f6f9; --code-bg-on-white:#f5f6f9; --code-bg-table:#f1f3f8; --code-ring:rgba(20,26,38,.1);
  --code-ink:#3a3d78; --code-var:#7a5a1e; --code-text:#2a3040;
  --dg-node:#fff; --dg-node-line:#c3c9d4; --dg-edge:#8a91a0; --dg-edge-text:#5f6674;
  --dg-group:#f7f8fa; --dg-group-line:#dfe3ea; --dg-tie:#c3c9d4; --dg-life:#d3d8e0; --dg-text-2:#3a4150;
  --dg-er-head:rgba(20,26,38,.045); --dg-er-line:#e7eaf0;
  --dg-er-badge:#eef0f4; --dg-er-badge-line:#dce0e8; --dg-er-badge-ink:#5f6674;
  --dg-er-badge-pk:#dfe4ee; --dg-er-badge-pk-line:#c8d0dd;
  --dg-seq-num:#5f6674; --dg-seq-note:#fbf8ee; --dg-seq-note-line:#e7dfc4; --dg-seq-note-ink:#4f4a3a}
  }
body{margin:0;background:var(--bg);color:var(--ink);
  font:15px/24px var(--font);
  -webkit-font-smoothing:antialiased}
a{color:inherit;text-decoration:none}
/* --area is the width left for reading. --side-room is the margin from its edge
   to the text: --margin, the project's or the automatic one, as far as the area
   leaves the text a column to be read in. Comments are written at the right of
   the text at every width, so the right margin is never less than --beside, the
   room they take: 288px where there is plenty, 200px where there is not. --notes
   is the part of it --side-room does not already give. --spill is how far a
   diagram or a wide table may run past the text, into that room, short of the
   edge. They are set here, not on the root, as a hidden sidebar changes --rail
   here. */
.layout{display:grid;grid-template-columns:var(--rail) 1fr;min-height:100vh;
  --area:calc(100vw - var(--rail));
  --beside:clamp(200px,calc(var(--area) * .288),288px);
  --side-room:max(var(--gutter),min(var(--margin),(var(--area) - 320px) / 2,var(--area) - 320px - var(--beside)));
  --column:calc(100% - var(--side-room) * 2 + var(--gutter) * 2);
  --notes:max(0px,calc(var(--beside) - var(--side-room)));
  --spill:min(420px,calc(var(--side-room) + var(--notes) - 32px))}
.layout.collapsed{--rail:0px}
/* no comments in the project, or the reader has them off: no room kept for them
   past the least there is anyway, so that easing to it moves the text all the way */
.layout.no-notes{--beside:var(--gutter)}
/* Hiding the sidebar slides it out whole: its column closes while the
   sidebar moves left by as much, so nothing in it squeezes on the way out.
   Only a toggle the reader makes is animated (.anim), never the state a page
   opens in. */
.layout.anim{transition:--rail .28s ease}
/* a switch in the settings that changes the margins moves the text, for as long as
   this class is on the root; dragging one does not (settle() in app.mjs) */
:root.settling{transition:--margin var(--move) var(--ease)}
.settling .layout{transition:--beside var(--move) var(--ease),--rail .28s ease}

/* ---- scrollbars ----
   Chrome and Safari take the ::-webkit rules. Firefox only understands the two
   standard properties - and Chrome lets those override everything below - so
   they are kept behind a Firefox-only @supports. */
::-webkit-scrollbar{width:11px;height:11px}
::-webkit-scrollbar-track{background:transparent}
::-webkit-scrollbar-thumb{min-height:34px;border:3px solid transparent;border-radius:99px;
  background:var(--scroll);background-clip:padding-box}
::-webkit-scrollbar-thumb:hover{background:var(--scroll-on);background-clip:padding-box}
::-webkit-scrollbar-thumb:active{background:var(--muted);background-clip:padding-box}
::-webkit-scrollbar-corner{background:transparent}
@supports (-moz-appearance:none){*{scrollbar-width:thin;scrollbar-color:var(--scroll) transparent}}

/* ---- sidebar ----
   Three columns run down it: the marks - the dot by the title, the icons, a
   document's number, a section's node - are centred on x=24, the text starts at
   40, and a section's own text at 60. */
.side{position:sticky;top:0;width:var(--side);height:100vh;display:flex;flex-direction:column;
  border-right:1px solid var(--line);overflow:hidden;font-size:13px;line-height:20px}
.collapsed .side{transform:translateX(-100%);visibility:hidden}
.anim .side{transition:transform .28s ease,visibility 0s}
.anim.collapsed .side{transition:transform .28s ease,visibility 0s .28s}
.side-top{padding:14px 14px 14px 20px}
.brand{min-width:0}
/* the toggle sits at the end of the title's row (it lives outside the sidebar,
   see .side-btn), so the row keeps its 28px and the gap before it free */
.brand-row{display:flex;align-items:center;min-width:0;padding-right:36px}
.brand-name{flex:1;min-width:0;height:28px;line-height:28px;font-size:15px;font-weight:var(--strong);
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.brand-name::before{content:"";display:inline-block;width:8px;height:8px;margin:0 12px 2px 0;
  border-radius:50%;background:var(--accent);vertical-align:middle}
.icon-btn{width:28px;height:28px;flex:none;display:grid;place-items:center;padding:0;border:0;
  border-radius:var(--r);background:none;color:var(--muted);cursor:pointer;transition:background .15s,color .15s,scale var(--quick)}
.icon-btn:hover{background:var(--hover);color:var(--ink)}
.icon-btn:focus-visible,.item:focus-visible,.sub:focus-visible,.foot-btn:focus-visible{outline:2px solid var(--accent-ring);outline-offset:-2px}
.icon-btn svg{width:16px;height:16px}
.icon-btn:active,.rv:active,.diagram-btn:active,.sec-tog:active,.lightbox-bar button:active{scale:.94}
/* One button hides the sidebar and brings it back. It can't live in the
   sidebar - the sidebar's slide would carry it off - so it is fixed over it,
   on the title's row (.side-top's 14px down, 14px in from the edge). As the
   sidebar slides out the button rides along until it reaches the corner,
   12px in, and stops there; the sidebar coming back picks it up on its way.
   That is the sidebar's own ease over 280px, cut off where the button's 225
   run out (--ride-out), or starting only once the sidebar reaches it
   (--ride-in) - both worked out for a --side near 280px.
   Away, it gets a face of its own, which comes in as it stops. */
.side-btn{position:fixed;top:14px;left:12px;z-index:8;isolation:isolate;
  translate:calc(var(--side) - 55px);
  --ride-out:linear(0,.041 4.9%,.117 9.9%,.228 14.8%,.364 19.8%,.505 24.7%,.636 29.6%,.751 34.6%,.848 39.5%,.931 44.5%,1 49.4%,1);
  --ride-in:linear(0,0 15.9%,.238 24.3%,.453 32.7%,.621 41.1%,.746 49.5%,.838 58%,.904 66.4%,.949 74.8%,.979 83.2%,.995 91.6%,1)}
.side-btn::before{content:"";position:absolute;inset:0;z-index:-1;border-radius:inherit;background:var(--bg);
  opacity:0;transition:background .15s}
.collapsed .side-btn{translate:none}
.collapsed .side-btn::before{opacity:1}
.collapsed .side-btn:hover::before{background:var(--surface-2)}
.collapsed .side-btn:hover{background:none}
.anim .side-btn{transition:translate .28s var(--ride-in),background .15s,color .15s,scale var(--quick)}
.anim.collapsed .side-btn{transition:translate .28s var(--ride-out),background .15s,color .15s,scale var(--quick)}
.anim .side-btn::before{transition:opacity .1s,background .15s}
.anim.collapsed .side-btn::before{transition:opacity .14s ease .1s,background .15s}
/* ...and the top bar's title keeps clear of it */
.collapsed .topbar-in{padding-left:max(var(--gutter),calc(52px + var(--gutter) - var(--side-room)))}
.search{margin:0 12px 12px;position:relative}
.search input{display:block;width:100%;height:32px;padding:0 8px 0 27px;border:1px solid var(--line-2);border-radius:var(--r);
  background:none;color:var(--ink);font:inherit;outline:none;transition:border-color .15s}
.search input::placeholder{color:var(--faint);opacity:1}
.search input:focus{border-color:var(--accent)}
.search svg{position:absolute;left:5px;top:9px;width:14px;height:14px;color:var(--faint)}
.nav{flex:1;overflow-y:auto;overflow-x:hidden;overscroll-behavior-y:none;padding:0 12px 24px}
.nav::-webkit-scrollbar{width:9px}
/* the groups' names are there to tell them apart: a folder with one has no need of it */
.nav-group{margin:20px 8px 4px;font-size:12px;color:var(--faint)}
.nav-group:first-child{margin-top:4px}
.nav-group.only{display:none}

/* documents: a flat row; the open one is in the ink, and heavier */
.item{position:relative;display:flex;align-items:flex-start;padding:6px 8px 6px 4px;
  border-radius:var(--r);cursor:pointer;color:var(--muted);transition:color .12s,background .12s}
.item:hover{color:var(--ink);background:var(--hover)}
.item.active{color:var(--ink)}
.num{flex:none;min-width:16px;margin-right:8px;text-align:center;font-variant-numeric:tabular-nums}
.item-title{flex:1;min-width:0;overflow-wrap:anywhere}
.item.active .item-title{font-weight:var(--strong)}
/* the caret takes the check's place while the pointer is on the row */
.caret{position:absolute;right:8px;top:10px;width:12px;height:12px;color:var(--faint);opacity:0;
  transition:transform var(--move) var(--ease),opacity .15s}
.item:hover .caret{opacity:1}
.item:hover:has(.caret)>.rv-mark{opacity:0}
.item.open .caret{transform:rotate(90deg)}

/* sections: a hairline rail with one node per heading */
.subs{display:none;position:relative;margin:4px 0 12px}
.subs::before{content:"";position:absolute;left:11.5px;top:14px;bottom:14px;width:1px;background:var(--line-2)}
.item.open+.subs{display:block}
.subs:empty{margin-top:0}
.sub{position:relative;display:flex;align-items:flex-start;padding:4px 8px 4px 28px;border-radius:var(--r);
  color:var(--muted);cursor:pointer;transition:color .12s,background .12s}
.sub::after{content:"";position:absolute;left:8px;top:10px;width:8px;height:8px;
  border-radius:50%;background:var(--bg);border:1px solid rgb(var(--wash) / .38);transition:background .15s,border-color .15s}
.sub:hover{color:var(--ink);background:var(--hover)}
.sub:hover::after{border-color:var(--muted)}
.sub.current{color:var(--ink);font-weight:var(--strong)}
.sub.current::after{background:var(--accent);border-color:var(--accent)}
.sub-n{flex:none;min-width:20px;padding-right:4px;font-weight:400;font-variant-numeric:tabular-nums}
.sub-t{flex:1;min-width:0;overflow-wrap:anywhere}
/* a reviewed document or section carries a green check in the sidebar. Its room is
   kept before it is there, so that marking one never moves its text to a new line */
.rv-mark{opacity:0;flex:none;width:12px;height:12px;margin:4px 0 4px 8px;color:var(--ok);transition:opacity .15s}
.rv-mark svg{display:block;width:100%;height:100%}
.is-reviewed>.rv-mark{opacity:1}

/* the foot of the sidebar: the settings, an icon with its name beside it */
.side-foot{display:flex;padding:12px;border-top:1px solid var(--line)}
.foot-btn{flex:1;display:flex;align-items:center;gap:8px;padding:6px 8px 6px 4px;border:0;
  border-radius:var(--r);background:none;color:var(--muted);font:inherit;text-align:left;cursor:pointer;
  white-space:nowrap;overflow:hidden;transition:background .15s,color .15s}
.side-foot[hidden]{display:none}
.foot-btn:hover{background:var(--hover);color:var(--ink)}
.foot-btn svg{flex:none;width:16px;height:16px}
@media print{.side-foot{display:none}}
`;

export const CSS_MAIN = `
/* ---- main ---- */
.main{min-width:0;display:flex;flex-direction:column}
/* The title, its standfirst, and the document's Reviewed button at the end of its line. */
.head{width:100%;max-width:var(--column);margin:0 auto;padding:56px var(--gutter) 0;overflow-wrap:break-word;
  display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:16px}
.head h1{margin:0;font-size:28px;line-height:36px;font-weight:var(--strong);letter-spacing:-.02em;color:var(--ink)}
.head .lede{grid-column:1/-1;grid-row:2;margin:12px 0 0;color:var(--muted)}
.lede>*{margin:0}
.lede>*+*{margin-top:8px}
.doc{padding:0 var(--gutter) 32px;width:100%;max-width:var(--column);margin-inline:auto}

/* ---- prev / next ----
   Always at the very bottom of the page: under a long document it follows the
   text, and under a short one it is pushed down to the foot of the screen
   (the page is at least a screen tall, and the links take what is left). */
.docnav{width:100%;max-width:var(--column);margin:auto auto 0;padding:32px var(--gutter);
  display:grid;grid-template-columns:1fr 1fr;gap:16px;font-size:13px;line-height:20px}
.docnav-btn{min-width:0;color:var(--muted)}
.docnav-btn.next{grid-column:2;text-align:right}
.docnav-label{display:block;font-size:12px;color:var(--faint)}
.docnav-title{display:block;color:var(--ink);overflow-wrap:anywhere;transition:color var(--quick)}
.docnav-btn:hover .docnav-title{color:var(--accent)}

/* ---- sections ----
   Every heading owns the blocks under it, so a section can be folded away and
   the space between two of them can be set as one rule instead of guessed at
   from heading margins. */
.doc [id],.sec-head{scroll-margin-top:48px}
.collapsed .doc [id],.collapsed .sec-head{scroll-margin-top:92px}
/* space alone parts two sections, and there is less of it the deeper they sit */
.sec{margin-top:32px}
.doc>.sec{margin-top:48px}
.sec .sec .sec{margin-top:24px}
.sec.shut>.sec-body{display:none}
/* numbers hang out of the text on the left and diagrams run past it on the right */
.sec-body.is-folding{overflow:visible clip!important}
/* The gap under a heading is the body's, so that it folds away with the words. It
   is a margin on an empty table because that meets the margin of what comes first,
   a list or a section, as the heading's own would, and keeps both inside the body. */
.sec-body::before{content:"";display:table;margin-bottom:8px}
:is(h4,h5,h6)+.sec-body::before{margin-bottom:4px}

.sec-head{position:relative;display:flex;align-items:baseline;gap:11px;cursor:pointer;
  line-height:24px;transition:color var(--fade)}
h1.sec-head,h2.sec-head{margin:0;font-size:18px;font-weight:var(--strong);letter-spacing:-.01em}
/* under a chapter, a section steps down a size */
.sec .sec>h2.sec-head,h3.sec-head{margin:0;font-size:15px;letter-spacing:0;font-weight:var(--strong)}
h4.sec-head,h5.sec-head,h6.sec-head{margin:0;font-size:15px;font-weight:var(--strong);color:var(--muted)}
/* The fold arrow and the number sit out in the margin, so a heading starts on
   the same left edge as the prose under it. The cluster is anchored by its
   right edge and grows leftwards, so the number never moves when the arrow
   fades in; its box is exactly one line tall, which is what centres both of
   them on the heading's first line whatever the heading's size. */
.sec-gut{position:absolute;right:100%;top:0;margin-right:16px;height:24px;
  display:flex;align-items:center;gap:4px;white-space:nowrap;user-select:none}
.sec-num{font-size:13px;font-weight:400;letter-spacing:0;color:var(--muted);
  font-variant-numeric:tabular-nums}
.sec-txt{min-width:0}
.sec-head em{font-family:var(--serif);font-style:italic;font-weight:500;letter-spacing:-.005em;color:var(--accent)}
.sec-tog{flex:none;width:18px;height:18px;padding:0;display:grid;place-items:center;
  border:0;border-radius:4px;background:none;color:var(--faint);
  cursor:pointer;opacity:0;transition:opacity .15s,background .15s,color .15s,scale var(--quick)}
.sec-tog svg{width:12px;height:12px;transition:transform var(--move) var(--ease)}
.sec-tog:hover{background:var(--hover);color:var(--ink)}
.sec-head:hover .sec-tog,.sec.shut>.sec-head .sec-tog{opacity:1}
.sec.shut>.sec-head{color:var(--muted)}
.sec.shut>.sec-head .sec-num{color:var(--muted)}
.sec.shut>.sec-head .sec-tog svg{transform:rotate(-90deg)}
.h-anchor{flex:none;font-size:13px;font-weight:400;color:var(--faint);
  opacity:0;transition:opacity .15s,color .15s}
.sec-head:hover .h-anchor{opacity:1}
.h-anchor:hover{color:var(--ink)}
/* The section a link led to: a ring lights up round it and fades away, so
   which part of the page the link meant is never a guess. It stands off the
   text on every side - on the left past the numbers hanging in the margin, on
   the right past a diagram spilling out of the column - by --lit-l and
   --lit-r, measured when it is lit. It sits behind the section, so the text,
   and every box with a face of its own, stays on top of it. */
.sec.is-lit{position:relative;isolation:isolate}
.sec.is-lit::after{content:"";position:absolute;z-index:-1;pointer-events:none;
  top:-14px;bottom:-14px;left:calc(0px - var(--lit-l,16px));right:calc(0px - var(--lit-r,16px));
  border:1px solid var(--accent-ring);border-radius:var(--r);
  animation:sec-lit 2.4s ease-in-out both}
@keyframes sec-lit{0%{opacity:0}16%,48%{opacity:1}100%{opacity:0}}

/* ---- reviews ----
   Every section, and the document beside its title, has a Reviewed button:
   a grey check until the reader marks it, then green. What it does, and when it
   was done, is in its tooltip. */
.rv{flex:none;align-self:flex-start;margin:0 -4px 0 auto;display:grid;place-items:center;width:24px;height:24px;
  padding:0;border:0;border-radius:var(--r);background:none;color:var(--faint);cursor:pointer;transition:color .15s,background .15s,scale var(--quick)}
.rv svg{width:16px;height:16px}
.rv:hover{color:var(--ink);background:var(--hover)}
.rv:focus-visible{outline:2px solid var(--ok-ring);outline-offset:1px}
.rv.is-on{color:var(--ok)}
.rv-bar{grid-column:2;grid-row:1;height:36px;display:flex;align-items:center;gap:8px}
.rv-bar .rv{align-self:center}
.rv-count{font-size:12px;color:var(--muted);font-variant-numeric:tabular-nums}
.rv-count:empty{display:none}
/* the words changed since a section was reviewed (paintChanges); plain on paper */
@media screen{::highlight(rv-new){color:var(--accent)}}

/* ---- prose ---- */
.doc p{margin:0 0 16px}
.doc>:first-child:not(.sec){margin-top:16px}
.sec-body>:last-child,.doc blockquote>:last-child,.doc li>:last-child{margin-bottom:0}
.doc li{margin:8px 0}
.doc ul,.doc ol{margin:0 0 16px;padding-left:20px}
.doc li>ul,.doc li>ol{margin:8px 0}
.doc li::marker{color:var(--faint)}
.doc strong{font-weight:var(--strong);color:inherit}
.doc em{font-style:italic}
.doc a:not(.h-anchor),.lede a{color:var(--ink);border-bottom:1px solid var(--line-2);padding-bottom:1px;
  transition:border-color .12s,color .12s}
.doc a:not(.h-anchor):hover,.lede a:hover{border-bottom-color:var(--accent);color:var(--accent)}
.doc hr{margin:32px 0;border:0;border-top:1px solid var(--line)}
.doc blockquote{margin:0 0 16px;padding:0 0 0 16px;border-left:1px solid var(--line-2);color:var(--muted)}
/* Inline code is a plate set into the sentence: a faint fill that lifts it off
   the page, and an ink a shade cooler than the prose, so a name reads as a name
   without shouting. Padding is in em, so the plate tracks the text it sits in,
   headings included. */
.doc code,.lede code{font-family:var(--mono);font-size:.867em;
  background:var(--code-bg);border-radius:4px;padding:.1em .3em;color:var(--code-ink);line-height:1;white-space:nowrap;
  -webkit-box-decoration-break:clone;box-decoration-break:clone}
.api code{background:var(--code-bg-on-white)}
.doc a:not(.h-anchor) code,.lede a code{color:var(--accent)}
.doc h1 code,.doc h2 code,.doc h3 code,.doc h4 code{font-weight:var(--strong)}
/* a {placeholder} inside code: the braces fade, the name stays */
.c-var{color:var(--code-var);font-style:italic}
/* an HTTP verb named in the prose, alone or leading a url */
.c-verb{font-weight:var(--strong);letter-spacing:.02em;color:var(--m-ink)}
.doc code.c-verb-only{color:var(--m-ink);background:var(--m-soft);font-weight:var(--strong);font-size:12px;letter-spacing:.02em}
/* one colour per verb, as a family: ink for text, a soft fill and a ring for
   plates, and a solid for the badge on a call's header */
.m-get{--m-ink:var(--v-get)}
.m-post{--m-ink:var(--v-post)}
.m-put{--m-ink:var(--v-put)}
.m-patch{--m-ink:var(--v-patch)}
.m-delete{--m-ink:var(--v-delete)}
.m-head,.m-options{--m-ink:var(--v-other)}
.m-get,.m-post,.m-put,.m-patch,.m-delete,.m-head,.m-options{
  --m-soft:color-mix(in srgb,var(--m-ink) 13%,transparent);--m-ring:color-mix(in srgb,var(--m-ink) 38%,transparent)}
.doc del{color:var(--faint)}
.doc img{max-width:100%;border-radius:var(--r)}

/* ---- code ---- */
/* a block with long lines runs past the text, as a table does, before it scrolls */
.code-wrap{position:relative;margin:0 0 20px;width:max-content;min-width:100%;max-width:calc(100% + var(--spill))}
.code-lang{position:absolute;top:8px;left:16px;font-size:12px;line-height:20px;color:var(--faint);pointer-events:none}
pre.code{margin:0;padding:12px 16px;overflow-x:auto;max-width:100%;background:var(--surface);
  border:1px solid var(--line);border-radius:var(--r)}
.code-lang+pre.code{padding-top:32px}

/* ---- tables ---- */
/* a table is as wide as the text, and runs past it only as far as its cells ask */
.table-wrap{margin:0 0 20px;overflow-x:auto;width:max-content;min-width:100%;max-width:calc(100% + var(--spill));background:var(--surface);
  border:1px solid var(--line);border-radius:var(--r)}
table{border-collapse:collapse;width:100%;font-size:13px;line-height:20px}
th,td{padding:8px 12px;text-align:left;vertical-align:top;border-bottom:1px solid var(--line)}
th{font-size:12px;color:var(--muted);font-weight:var(--strong);white-space:nowrap}
tbody tr:last-child td{border-bottom:0}
/* a table written with no headings has none, not an empty band */
thead:not(:has(th:not(:empty))){display:none}
/* code in a table is often a whole column of it, so it wraps with its cell */
.doc td code{font-size:12px;white-space:normal}
.doc th code{font-size:12px;font-weight:var(--strong);color:var(--muted)}

/* ---- api calls ----
   A call is a neutral box: a solid badge in the colour of its verb, the url
   in mono beside it, and a chevron. The header is all there is until it is clicked;
   the body then lists what each part of the url is. */
.api{margin:0 0 20px;background:var(--surface);border:1px solid var(--line);border-radius:var(--r);
  overflow:hidden}
.api-head{display:flex;align-items:center;gap:12px;min-height:44px;padding:8px 12px 8px 15px;
  background:var(--surface);transition:background .12s}
.api-head[role=button]{cursor:pointer;user-select:text}
.api-head[role=button]:hover{background:var(--surface-2)}
.api-head:focus-visible{outline:2px solid var(--m-ring);outline-offset:-2px;border-radius:var(--r)}
.api-verb{flex:none;min-width:62px;padding:0 8px;border-radius:4px;text-align:center;
  font:var(--strong) 12px/20px var(--font);color:var(--m-ink);background:var(--m-soft)}
.doc .api-url{flex:1;min-width:0;padding:0;background:none;border-radius:0;
  font-size:13px;color:var(--ink);white-space:normal;overflow-wrap:anywhere}
.api-scheme{color:var(--faint)}
.api-url .c-var{color:var(--m-ink);font-style:normal;font-weight:var(--strong)}
.api-title{flex:none;max-width:34%;font-size:13px;color:var(--muted);white-space:nowrap;
  overflow:hidden;text-overflow:ellipsis}
.api-tog{flex:none;width:22px;height:22px;display:grid;place-items:center;border-radius:var(--r);
  color:var(--faint);transition:transform var(--move) var(--ease),color .15s,background .15s}
.api-tog svg{width:13px;height:13px}
.api-head:hover .api-tog{color:var(--ink);background:var(--hover)}
.api.is-open .api-tog{transform:rotate(90deg)}
/* a described part of the url: marked only while the key is held, so the
   url reads as a url the rest of the time */
.api-part{border-radius:4px;transition:background .12s,box-shadow .12s}
.api-asking .api:not(.is-open) .api-part{box-shadow:inset 0 -1.5px 0 var(--m-ring);cursor:help}
.api-part.is-asked{background:var(--m-soft);box-shadow:0 0 0 2px var(--m-soft)}
.api-body{display:none;margin:0;padding:6px 0;border-top:1px solid var(--line)}
.api.is-open .api-body{display:block}
.api-row{display:grid;grid-template-columns:minmax(120px,max-content) 1fr;gap:4px 18px;
  align-items:baseline;padding:8px 16px;font-size:13px;line-height:20px}
.api-row+.api-row{border-top:1px solid var(--dg-er-line)}
.api-row dt{margin:0}
.api-row dt .c-var{color:var(--m-ink);font-style:normal;font-weight:var(--strong)}
.api-row dd{margin:0;color:var(--ink)}
.api-row dd p{margin:0}
.api-row dd ul{margin:4px 0 0;padding-left:18px}
.api-row dd li{margin:2px 0}
.api-tip-key{margin-bottom:5px}
.api-tip-key code{font-weight:var(--strong);color:var(--ink)}
.dg-tip.api-tip .c-var{color:var(--code-var);font-style:normal}
.dg-tip.api-tip ul{margin:5px 0 0;padding-left:16px}
/* ---- http examples ----
   The same box as a call, with the example's own parts under the header: the
   HTTP headers as a quiet list of names and values, then the body, coloured
   when it is JSON. A response wears its status in the badge, in the colour of
   what it means; written after the request in the same block, it sits
   under it in the same box. */
.http{margin:0 0 20px;background:var(--surface);border:1px solid var(--line);border-radius:var(--r);overflow:hidden}
.http-msg+.http-msg{border-top:1px solid var(--line)}
/* the response, when it follows the request in the same box: set a step
   back, so the two read as what was sent and what came back */
.http-msg.is-res:not(:first-child){background:rgb(var(--wash) / .015)}
.http-msg.is-res:not(:first-child) .http-headers{background:rgb(var(--wash) / .03)}
.http-head{display:flex;align-items:center;gap:12px;min-height:44px;padding:8px 14px 8px 15px}
.http-reason{flex:1;min-width:0;font-size:13px;font-weight:var(--strong);color:var(--ink)}
.http-kind{flex:none;font-size:12px;color:var(--faint)}
.http-headers{margin:0;padding:9px 16px 9px 15px;border-top:1px solid var(--line);
  font-family:var(--mono);font-size:12px;line-height:20px}
.http-headers div{display:flex;gap:8px;min-width:0}
.http-headers dt{flex:none;color:var(--muted)}
.http-headers dt::after{content:":";color:var(--faint)}
.http-headers dd{margin:0;min-width:0;color:var(--ink);overflow-wrap:anywhere}
.http-body{margin:0;padding:14px 17px 15px;overflow-x:auto;border-top:1px solid var(--line)}
.doc .http-body code,.doc pre.code code{font-size:13px;line-height:20px;white-space:pre;
  background:none;border-radius:0;padding:0;color:var(--code-text)}
/* json */
.j-key{color:var(--hl-key)}
.j-str{color:var(--hl-str)}
.j-num{color:var(--hl-num)}
.j-lit{color:var(--hl-lit);font-weight:var(--strong)}
.j-pun{color:var(--faint)}
/* sql: keywords carry the statement's shape, so they get the weight; names
   stay in the ink, and what is data - strings, numbers - takes the colours
   JSON uses for the same things */
.s-kw{color:var(--hl-kw);font-weight:600}
.s-type{color:var(--hl-type)}
.s-fn{color:var(--hl-fn)}
.s-str{color:var(--hl-str)}
.s-num{color:var(--hl-num)}
.s-var{color:var(--hl-var)}
.s-id{color:var(--code-text)}
.s-com{color:var(--hl-com);font-style:italic}
.s-pun{color:var(--muted)}
@media (max-width:640px){
  .api-title,.http-kind{display:none}
  .api-row{grid-template-columns:1fr}
}
@media print{.api-body{display:block}.api-tog{display:none}}

/* ---- misc ---- */
.empty{padding:56px var(--gutter);width:100%;max-width:var(--column);margin-inline:auto;color:var(--muted)}
mark{background:color-mix(in srgb,var(--accent) 22%,transparent);color:var(--ink);border-radius:3px;padding:0 2px}
/* On a phone the sidebar is a page of its own over the document, which stays
   laid out behind it: a link into the document has somewhere to land, and closing
   the list goes back to the line it was opened from. Screen only - a printed page
   is this narrow too, and must not lose its document. */
@media screen and (max-width:820px){
  :root{--gutter:20px;--side:100vw;--rail:0px}
  :root:has(.layout:not(.collapsed)){overflow:hidden}
  .layout{grid-template-columns:minmax(0,1fr);--column:100%;--notes:0px;--spill:0px}
  /* Text and comments cannot be read side by side here, so the text has the
     screen, the comments the room past its right edge, and a swipe, or a tap on
     the words a comment is about, slides from one to the other. */
  .main{overflow-x:auto;overflow-y:hidden;overscroll-behavior-x:contain;scroll-snap-type:x mandatory;scrollbar-width:none}
  .main::-webkit-scrollbar{display:none}
  @media (prefers-reduced-motion:no-preference){.main{scroll-behavior:smooth}}
  .body-wrap{scroll-snap-align:start}
  .body-wrap.has-notes{width:calc(100% + 260px);padding-right:260px}
  .has-notes>.cmt-layer::after{content:"";position:absolute;top:0;right:0;width:1px;height:1px;scroll-snap-align:end}
  .side{position:fixed;inset:0;z-index:7;background:var(--bg);border-right:0}
  .layout:not(.collapsed) .main{visibility:hidden}
  .anim:not(.collapsed) .main{transition:visibility 0s .28s}    /* once the list is over it */
  .item,.sub{padding-block:10px}
  .sub::after{top:16px}
  .subs::before{top:20px;bottom:20px}
  .head{padding-top:64px}
  .doc code,.lede code{white-space:normal;overflow-wrap:anywhere}
}
/* Not enough room beside the column to hang the arrow and the number in:
   bring them back into the heading row rather than let them fall off-screen. */
@media (max-width:1050px){
  :root{--gutter:32px}
  .sec-head{gap:8px}
  .sec-gut{position:static;margin-right:0}
  .sec-tog{opacity:1}
}
@media print{
  .side,.side-btn{display:none}.layout{grid-template-columns:1fr}
  /* paper has margins of its own */
  .layout{--column:calc(640px + var(--gutter) * 2);--notes:0px;--spill:0px}
  .main{overflow:visible}.body-wrap.has-notes{width:auto;padding-right:0}
  .head{padding-top:0}
  .doc pre.code code,.doc .http-body code{white-space:pre-wrap;overflow-wrap:anywhere}
  .sec.shut>.sec-body{display:block}.sec-tog,.h-anchor,.rv,.rv-bar,.sec.is-lit::after{display:none}
}
`;

/* The bar is solid, not frosted. A backdrop blur on a fixed bar has to be
   redrawn under it on every frame of a scroll, and when the browser misses one
   the bar flickers between its glass and the bare page beneath - and without
   the blur, anything short of opaque lets the text scrolling under it show.
   It is there only while the sidebar is not: with the sidebar open, the lit
   document in it already says where you are. It is 56px tall so the title
   centred in it sits on the line of the corner button beside it.
   Scrolling past the title slides it down (transform, .show). The sidebar moves
   it sideways with the text already, so for that it only fades: sliding down as
   well, it would cross the page at a slant. Its title comes after it and leaves
   before it, so as never to show on top of the text. Out of sight it is put above the
   screen (translate), as what sits under it asks where it ends. */
export const CSS_BAR = `
.topbar{position:fixed;top:0;left:var(--rail);right:0;z-index:6;pointer-events:none;visibility:hidden;
  display:flex;height:56px;background:var(--bg);padding-right:var(--notes);
  border-bottom:1px solid var(--line);transform:translateY(-101%);translate:0 -101%;opacity:0;
  transition:opacity var(--quick),translate 0s var(--quick),visibility 0s var(--quick)}
.topbar.show{transform:none}
.collapsed .topbar{opacity:1;translate:none;transition:transform .2s ease,opacity var(--quick) .06s,visibility 0s .2s}
.collapsed .topbar.show{visibility:visible;transition:transform .2s ease,opacity var(--quick) .06s,visibility 0s}
.topbar-in{display:flex;align-items:center;min-width:0;width:100%;
  max-width:var(--column);margin-inline:auto;padding:0 var(--gutter)}
.topbar b{font-size:13px;line-height:20px;font-weight:var(--strong);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
  opacity:0;transition:opacity .05s}
.collapsed .topbar b{opacity:1;transition:opacity .14s .14s}
@media print{.topbar{display:none}}
`;

/* ------------------------------------------------------------- diagrams */

export const CSS_DIAGRAM = `
.diagram{position:relative;margin:0 0 22px;padding:0 18px 22px;background:var(--surface);
  border:1px solid var(--line);border-radius:var(--r);text-align:center;overflow-x:auto;max-width:100%;
  transition:border-color var(--quick)}
.diagram-src{display:none}
.diagram svg{max-width:100%;height:auto}
/* The header: what the diagram is, and what can be done with it. It spans the
   frame (the negative margins undo the frame's side padding) and stays put
   while a diagram wider than the frame is scrolled sideways. */
.diagram-head{position:sticky;left:0;z-index:4;display:flex;align-items:center;gap:12px;min-height:40px;
  margin:0 -18px 20px;padding:6px 8px 6px 16px;border-bottom:1px solid var(--line);
  background:var(--surface);border-radius:var(--r) var(--r) 0 0;text-align:left}
.diagram-name{flex:1;min-width:0;display:flex;align-items:baseline;gap:9px;overflow:hidden;white-space:nowrap}
.diagram-kind{flex:none;font-size:12px;color:var(--faint)}
.diagram-title{min-width:0;overflow:hidden;text-overflow:ellipsis;font-size:13px;font-weight:var(--strong);color:var(--ink)}
.diagram-head{cursor:pointer;transition:background .12s,border-color var(--quick)}
.diagram-head:hover{background:var(--surface-2)}
.diagram-bar{flex:none;display:flex;gap:2px}
.diagram-btn{width:26px;height:26px;padding:0;display:grid;place-items:center;
  background:none;border:0;border-radius:var(--r);color:var(--faint);cursor:pointer;
  transition:background .15s,color .15s,scale var(--quick),opacity var(--fade),visibility var(--fade)}
.diagram-btn svg{width:14px;height:14px}
.diagram-btn[data-act=fold] svg{transition:transform var(--move) var(--ease)}
.diagram-head:hover .diagram-btn[data-act=fold],.diagram-btn:hover{color:var(--ink)}
.diagram-btn:hover{background:var(--hover)}
.diagram:has(.diagram-out > svg):hover{border-color:var(--line-2)}
.diagram .fail{font-family:var(--mono);font-size:12px;color:var(--muted);text-align:left;white-space:pre-wrap}
.diagram-note{margin-top:12px;font-size:12px;color:var(--faint);text-align:center}
/* A collapsed diagram is its header and nothing else: a plain white box the
   height of a line, which a click opens again. Its chevron turns to point at
   the header, as a closed dropdown's does. What is under the header stays until
   it has closed (.is-folding). */
.diagram.is-folded{padding-bottom:0;overflow:hidden;cursor:pointer}
.diagram.is-folded .diagram-btn[data-act=fold] svg{transform:rotate(-90deg)}
.diagram.is-folded:not(.is-folding) .diagram-head{margin-bottom:0;border-bottom-color:transparent}
.diagram.is-folded:hover{border-color:var(--line-2)}
.diagram.is-folded:not(.is-folding) .diagram-out,.diagram.is-folded:not(.is-folding) .diagram-note{display:none}
.diagram.is-folded .diagram-btn:not([data-act=fold]){opacity:0;visibility:hidden}
@media print{.diagram.is-folded{display:none}.diagram-bar{display:none}}

/* A diagram is allowed past the text column - the point of the column is to
   keep prose readable, and a diagram is not prose. It runs over the margin the
   comments are written in, and they keep clear of it (place() in app.mjs). */
.diagram{width:calc(100% + var(--spill));max-width:none}

/* ---- the clean renderer ----
   Nothing here is decoration. Every rule exists so a reader can answer one of
   two questions in a dense chart: which arrow is this label on, and what
   touches this box. Hovering answers the first, clicking a node the second. */
svg.dg{display:block;margin-inline:auto;cursor:default;-webkit-user-select:none;user-select:none}
svg.dg text{font-family:var(--font);dominant-baseline:middle}
.dg-node-shape{fill:var(--dg-node);stroke:var(--dg-node-line);stroke-width:1.1}
.dg-node.is-root .dg-node-shape{fill:var(--bg)}
.dg-node-text{fill:var(--ink);font-size:12.5px}
.dg-group-shape{fill:var(--dg-group);stroke:var(--dg-group-line);stroke-width:1}
.dg-group-text{fill:var(--muted);font-size:12.5px;font-weight:560}
/* the first line of a titled label, "<b>Title</b><br/>description": its size
   and weight are TITLE_FS and TITLE_WEIGHT in diagrams.mjs, which measure it */
.dg-node-text .dg-title,.dg-group-text .dg-title{font-size:14px;font-weight:600}
.dg-group-text .dg-title{fill:var(--ink)}
.dg-edge-line{fill:none;stroke:var(--dg-edge);stroke-width:1.3;stroke-linejoin:round}
.dg-edge-hit{fill:none;stroke:transparent;stroke-width:14;stroke-linejoin:round;cursor:pointer}
.dg-edge-text{fill:var(--dg-edge-text);font-size:11.5px}
/* arrowheads are drawn into the edge's own group, not shared <marker>s, so one
   rule recolours a head with its line and a cloned diagram carries its own */
.dg-head{fill:var(--dg-edge);stroke:none}
.dg-head-open{fill:var(--surface);stroke:var(--dg-edge);stroke-width:1.4}
/* the plate under a label: the label owns its own space, so this only has to
   survive the odd arc that ELK routes through the reserved band */
.dg-label-plate{fill:var(--surface);fill-opacity:.95}
/* the tie between a label and its arc: a hairline to a dot sitting on the arc
   itself, which is what makes "which arrow is this text on" a fact, not a guess */
.dg-tie{stroke:var(--dg-tie);stroke-width:1}
.dg-tie-dot{fill:var(--dg-edge)}
.dg-label{cursor:pointer}

/* hover states: two tiers, both fully lit - see .is-near below */
.dg-el{transition:opacity .12s ease}
.dg-el *{transition:fill var(--quick),stroke var(--quick),stroke-width var(--quick)}
svg.dg.has-hot .dg-el{opacity:.14}
svg.dg .dg-el.is-hot,svg.dg .dg-el.is-near{opacity:1}
.dg-el.is-hot .dg-edge-line{stroke:var(--dg-hot);stroke-width:2}
.dg-el.is-hot .dg-tie{stroke:var(--dg-hot)}
.dg-el.is-hot .dg-tie-dot{fill:var(--dg-hot)}
.dg-el.is-hot .dg-edge-text{fill:var(--dg-hot);font-weight:560}
.dg-el.is-hot .dg-label-plate{fill:var(--dg-hot-soft);fill-opacity:1}
.dg-el.is-hot .dg-node-shape{stroke:var(--dg-hot);stroke-width:2;fill:var(--dg-hot-soft)}
.dg-el.is-hot .dg-head{fill:var(--dg-hot)}
.dg-el.is-hot .dg-head-open{fill:var(--surface);stroke:var(--dg-hot)}
/* the box at the far end of a lit arrow: lit too - "where does this go" is the
   question being asked - but left unfilled, so which box the pointer is on stays
   obvious. Both tiers are fully opaque; only the untouched rest fades. */
.dg-el.is-near .dg-node-shape{stroke:var(--dg-hot);stroke-width:1.5}

/* ---- entities ----
   The reason ER gets the same treatment as flowcharts: mermaid draws an entity
   as a stack of text, so nothing lines up and every row has to be read in full.
   Here it is a table - the type column, the name column, and the keys pinned
   right - which is what lets the eye scan one column instead of all of them. */
.dg-er-head{fill:var(--dg-er-head);stroke:none;pointer-events:none}
.dg-er-rule{stroke:var(--dg-node-line);stroke-width:1}
.dg-er-sep{stroke:var(--dg-er-line);stroke-width:.8}
.dg-er-title{fill:var(--ink);font-size:13px;font-weight:600;letter-spacing:-.004em}
.dg-er-type{fill:var(--muted);font-size:11.6px}
.dg-er-name{fill:var(--ink);font-size:11.6px}
.dg-er-comment{fill:var(--faint);font-size:11.6px;font-style:italic}
.dg-er-badge{fill:var(--dg-er-badge);stroke:var(--dg-er-badge-line);stroke-width:.8}
.dg-er-badge.is-pk{fill:var(--dg-er-badge-pk);stroke:var(--dg-er-badge-pk-line)}
.dg-er-key{fill:var(--dg-er-badge-ink);font-size:9.4px;font-weight:600;letter-spacing:.02em}
/* on a wide entity the band is what keeps the eye on one row while it travels
   from the type on the left across to the keys on the right */
.dg-er-band{fill:transparent;transition:fill .12s ease}
.dg-er-row:hover .dg-er-band{fill:var(--dg-er-hover)}
/* the columns a lit relationship joins: lit with it, so which field it meets
   reads without following the line to its end */
.dg-er-row.is-linked .dg-er-band{fill:var(--dg-er-hover)}
.dg-er-row.is-linked .dg-er-name{fill:var(--dg-hot)}

/* crow's feet: line-drawn like the arrowheads, and lit by the same rules, so a
   relationship and both of its cardinalities light as one thing */
.dg-card-line{fill:none;stroke:var(--dg-edge);stroke-width:1.3;stroke-linecap:round}
.dg-card-ring{fill:var(--surface);stroke:var(--dg-edge);stroke-width:1.3}
.dg-card-dot{fill:var(--dg-edge);stroke:none}
.dg-el.is-hot .dg-card-line{stroke:var(--dg-hot);stroke-width:1.8}
.dg-el.is-hot .dg-card-ring{stroke:var(--dg-hot);stroke-width:1.8}
.dg-el.is-hot .dg-card-dot{fill:var(--dg-hot)}
.dg-el.is-hot .dg-er-head{fill:var(--dg-er-head-hot)}

/* the button in an entity's header that opens it to every column, and closes it */
.dg-er-more{cursor:pointer}
.dg-er-more-box{fill:var(--surface);stroke:var(--dg-node-line);stroke-width:1;transition:fill .12s,stroke .12s}
.dg-er-more-icon{fill:none;stroke:var(--muted);stroke-width:1.4;stroke-linecap:round;stroke-linejoin:round}
.dg-er-more:hover .dg-er-more-box{fill:var(--dg-hot-soft);stroke:var(--dg-hot)}
.dg-er-more:hover .dg-er-more-icon{stroke:var(--dg-hot)}
.dg-er-more.is-open .dg-er-more-box{fill:var(--dg-er-badge-pk);stroke:var(--dg-er-badge-pk-line)}
.dg-er-more.is-open .dg-er-more-icon{stroke:var(--ink)}
.dg-er-more.is-open:hover .dg-er-more-box{fill:var(--dg-hot-soft);stroke:var(--dg-hot)}

/* ---- an opened entity ----
   The same table with every column a schema document writes down, and the
   notes above it - in the faces and weights of the compact table, so opening
   an entity adds columns without changing how the ones already there read.
   The sizes here are the ones the layout measures with: change them together. */
.dg-er-x-label{fill:var(--faint);font-size:9.2px;font-weight:620;letter-spacing:.07em}
.dg-er-x-name{font-weight:560}
.dg-er-x-code{font-family:var(--mono);font-size:10.8px;fill:var(--dg-text-2)}
.dg-er-x-bold{font-weight:620}
.dg-er-note,.dg-er-desc{fill:var(--dg-text-2);font-size:11.6px}
.dg-er-bullet{fill:var(--faint)}
.dg-er-ref{fill:var(--muted);font-size:10.6px}
/* text.dg-er-def, to outweigh svg.dg text, which sets the family of every label */
svg.dg text.dg-er-def{fill:var(--dg-text-2);font-family:var(--mono);font-size:10.8px}
.dg-er-none{fill:var(--faint);font-size:11px}
.dg-er-notnull{fill:var(--faint);font-size:9.4px;font-weight:600;letter-spacing:.02em}
.dg-er-null{fill:var(--dg-seq-note);stroke:var(--dg-seq-note-line);stroke-width:.8}
.dg-er-null-text{fill:var(--dg-seq-note-ink);font-size:9.4px;font-weight:600;letter-spacing:.02em}
/* laid out again around it: the entities glide (inline transitions), and the
   relationships fade back in once their new routes are drawn */
.dg-reflow .dg-edges,.dg-reflow .dg-labels{animation:dg-fade-in .3s ease-out .18s both}
.dg-er-opening{animation:dg-fade-in .24s ease-out both}
@keyframes dg-fade-in{from{opacity:0}}
/* what an entity is for, shown while the pointer is on it */
.dg-tip{position:fixed;z-index:70;max-width:min(440px,calc(100vw - 16px));padding:9px 12px;text-align:left;
  font-size:13px;line-height:20px;color:var(--ink);background:var(--tip-bg);border:1px solid var(--line-2);border-radius:var(--r);
  pointer-events:none;box-shadow:0 4px 16px -6px rgb(var(--shadow) / calc(.7 * var(--shadow-k)));animation:dg-fade-in .12s ease-out}
.dg-tip p{margin:0}
.dg-tip p+p{margin-top:6px}
.dg-tip code{font-family:var(--mono);font-size:.88em;background:rgb(var(--wash) / .11);border-radius:4px;padding:.05em .3em}
@media print{.dg-er-more,.dg-tip{display:none}}

/* ---- sequences ----
   Participants are nodes and messages are edges, so hovering and pinning run
   on the rules above; what follows is only what a sequence adds. Frames, notes
   and participant boxes are the ground the messages sit on: they fade part of
   the way with the rest, never all the way, so a lit message keeps its context. */
.dg-seq-life{stroke:var(--dg-life);stroke-width:1.1}
.dg-seq-life-hit{stroke:transparent;stroke-width:12;cursor:pointer}
.dg-seq-actor{font-weight:560;letter-spacing:-.004em}
.dg-seq-glyph{fill:none;stroke:var(--muted);stroke-width:1.2}
.dg-seq-bar{fill:var(--dg-group);stroke:var(--dg-node-line);stroke-width:1}
.dg-seq-x{fill:none;stroke:var(--dg-edge);stroke-width:1.7;stroke-linecap:round}
.dg-seq-text{fill:var(--dg-text-2)}
.dg-head-line{fill:none;stroke:var(--dg-edge);stroke-width:1.4;stroke-linecap:round;stroke-linejoin:round}
.dg-seq-num{fill:var(--dg-seq-num);stroke:var(--surface);stroke-width:1.5}
.dg-seq-num-text{fill:var(--dg-seq-num-ink);font-size:9.6px;font-weight:620}
.dg-seq-frame{fill:rgb(var(--wash) / .015);stroke:var(--dg-life);stroke-width:1}
.dg-seq-split{stroke:var(--dg-tie);stroke-width:1;stroke-dasharray:5 4}
.dg-seq-tab{fill:var(--dg-er-badge);stroke:var(--dg-life);stroke-width:1}
.dg-seq-kw{fill:var(--dg-er-badge-ink);font-size:9.4px;font-weight:620;letter-spacing:.05em}
.dg-seq-cond{fill:var(--muted);font-size:11.5px}
.dg-seq-rect{fill:var(--dg-group);fill-opacity:.8}
.dg-seq-note{fill:var(--dg-seq-note);stroke:var(--dg-seq-note-line);stroke-width:1}
.dg-seq-note-text{fill:var(--dg-seq-note-ink);font-size:11.5px}
.dg-seq-box{fill:var(--dg-group);stroke:var(--dg-group-line);stroke-width:1}
.dg-seq-box-text{fill:var(--muted);font-size:12px;font-weight:560}
.dg-seq-title{fill:var(--ink);font-size:14px;font-weight:620}
.dg-seq-boxes,.dg-seq-frames,.dg-seq-notes,.dg-seq-marks{transition:opacity .12s ease}
svg.dg.has-hot .dg-seq-boxes,svg.dg.has-hot .dg-seq-frames,
svg.dg.has-hot .dg-seq-notes,svg.dg.has-hot .dg-seq-marks{opacity:.4}
.dg-el.is-hot .dg-seq-life{stroke:var(--dg-hot);stroke-width:1.6}
.dg-el.is-near .dg-seq-life{stroke:var(--dg-hot);stroke-opacity:.5}
.dg-el.is-hot .dg-seq-bar{stroke:var(--dg-hot)}
.dg-el.is-hot .dg-seq-x{stroke:var(--dg-hot)}
.dg-el.is-hot .dg-head-line{stroke:var(--dg-hot)}
.dg-el.is-hot .dg-seq-num{fill:var(--dg-hot)}
.dg-el.is-hot .dg-seq-num-text{fill:var(--on-ink)}
.dg-el.is-hot .dg-seq-text{fill:var(--dg-hot)}
/* the participant row that rides along the top of a long sequence */
.dg-float{position:absolute;left:0;right:0;top:0;z-index:3;pointer-events:none;opacity:0;visibility:hidden;
  background:color-mix(in srgb,var(--surface) 93%,transparent);backdrop-filter:blur(6px);border-bottom:1px solid var(--line);
  box-shadow:0 8px 16px -12px rgb(var(--shadow) / calc(.6 * var(--shadow-k)));transition:opacity .15s ease,visibility .15s}
.dg-float.on{opacity:1;visibility:visible}
.dg-float svg.dg{position:absolute;top:0;margin:0;max-width:none}
.dg-float.on .dg-node{pointer-events:auto;cursor:pointer}

/* a box given its own fill by a classDef: the text takes whichever ink reads
   on that fill, not the theme's - dark on a light fill (written, most likely,
   for a light page), light on a dark one - so the fill reads as the author
   meant it whichever theme the page is in */
svg.dg .dg-node.on-light text{fill:#141a26}
svg.dg .dg-node.on-light .dg-er-type,svg.dg .dg-node.on-light .dg-er-comment,
svg.dg .dg-node.on-light .dg-er-ref,svg.dg .dg-node.on-light .dg-er-x-label{fill:#4f5664}
svg.dg .dg-node.on-dark text{fill:#ecebe7}
svg.dg .dg-node.on-dark .dg-er-type,svg.dg .dg-node.on-dark .dg-er-comment,
svg.dg .dg-node.on-dark .dg-er-ref,svg.dg .dg-node.on-dark .dg-er-x-label{fill:#b9b6af}
svg.dg .dg-node.on-light .dg-er-key,svg.dg .dg-node.on-dark .dg-er-key{fill:var(--dg-er-badge-ink)}

@media print{svg.dg.has-hot .dg-el{opacity:1}
  svg.dg.has-hot .dg-seq-boxes,svg.dg.has-hot .dg-seq-frames,
  svg.dg.has-hot .dg-seq-notes,svg.dg.has-hot .dg-seq-marks{opacity:1}
  .dg-float{display:none}}
`;

export const CSS_LIGHTBOX = `
.lightbox{position:fixed;inset:0;z-index:50;display:none;background:color-mix(in srgb,var(--bg) 95%,transparent);
  backdrop-filter:blur(8px);cursor:grab;opacity:0;pointer-events:none;
  transition:opacity var(--fade),display var(--fade) allow-discrete}
.lightbox.on{display:block;opacity:1;pointer-events:auto}
.lightbox.drag{cursor:grabbing}
/* centred and opened by properties of their own: the transform is the zoom and the pan */
.lightbox-stage{position:absolute;top:50%;left:50%;translate:-50% -50%;scale:.98;transform-origin:center;will-change:transform;
  transition:scale var(--fade) var(--ease)}
.lightbox-stage.eased{transition:scale var(--fade) var(--ease),transform var(--move) var(--ease)}
.lightbox.on .lightbox-stage{scale:1}
@starting-style{.lightbox.on{opacity:0}.lightbox.on .lightbox-stage{scale:.98}}
.lightbox-stage svg{max-width:none}
.lightbox-bar{position:absolute;top:16px;right:18px;display:flex;gap:6px;align-items:center;
  font-size:12px;color:var(--muted)}
.lightbox-bar button{padding:4px 12px;font:inherit;font-size:12px;background:var(--surface);
  border:1px solid var(--line-2);border-radius:var(--r);color:var(--ink);cursor:pointer;
  transition:background var(--quick),scale var(--quick)}
.lightbox-bar button:hover{background:var(--surface-2)}
`;

export const CSS_CMT = `
/* ---- comments ----
   A comment is a note in the margin: its words, level with the line it is about.
   Nothing is drawn round it. Its number, its day, Edit and Delete show once it is
   clicked (.on); hovering the note or the words it quotes lights the words (.hot).
   A highlight (.bare) has no note until it is clicked, and then only that line. */
.body-wrap{position:relative;display:flex;flex-direction:column;min-height:100vh;padding-right:var(--notes)}
.cmt-hl{--cmt-tint:var(--accent);background:color-mix(in srgb,var(--cmt-tint) 20%,transparent);
  padding:0;border-radius:0;color:inherit;cursor:pointer;transition:background .12s}
.cmt-hl.hot,.cmt-hl.on{background:color-mix(in srgb,var(--cmt-tint) 42%,transparent)}
.cmt-hl.bare{--cmt-tint:var(--mark)}
/* words just marked, and a comment being removed with its words (fadeOut() in motion.mjs) */
.cmt-hl.fresh{animation:cmt-wash var(--fade) ease-out}
@keyframes cmt-wash{from{background:transparent}}
.going{opacity:0;pointer-events:none}
.cmt-hl.going{opacity:1;background:transparent;transition-duration:var(--fade)}
.cmt-layer{position:absolute;inset:0;pointer-events:none;z-index:2}
.cmt-note{position:absolute;pointer-events:auto;font-size:13px;line-height:20px;
  transition:opacity var(--fade),display var(--fade) allow-discrete}
.cmt-note.going{pointer-events:none}
.cmt-note[hidden],.cmt-note.bare:not(.on){display:none;opacity:0;pointer-events:none}
/* a table or a block of code with a comment on it stays in the column, so the
   comment can sit level with its line */
.table-wrap.has-cmt,.code-wrap.has-cmt{max-width:100%}
.cmt-text{white-space:pre-wrap;overflow-wrap:anywhere}
.cmt-note>.cmt-text{cursor:pointer}
.cmt-note{scroll-margin:72px 0 16px}
.cmt-hl:focus-visible,.cmt-note>.cmt-text:focus-visible,.cmt-fold-head:focus-visible{outline:2px solid var(--accent-ring);outline-offset:3px;border-radius:2px}
.cmt-foot{display:flex;flex-wrap:wrap;gap:0 12px;margin-top:4px;font-size:12px;color:var(--muted)}
.cmt-note:not(.on,.bare)>.cmt-foot,.writing>.cmt-text,.writing>.cmt-foot{display:none}
.cmt-foot>:first-child{flex:1 0 auto;white-space:nowrap}
.bare>.cmt-foot{margin-top:0}
.cmt-acts{display:flex;gap:12px}
.cmt-act{padding:0;border:0;background:none;color:inherit;font:inherit;cursor:pointer;transition:color var(--quick)}
.cmt-act:hover,.cmt-act:focus-visible{color:var(--ink);text-decoration:underline;text-underline-offset:3px}
/* writing one: the box stands off its text by as much as its padding, so the
   words stay on the line they will be on once saved */
.cmt-edit textarea{display:block;width:calc(100% + 18px);min-height:54px;max-height:60vh;margin:-7px -9px 0;padding:6px 8px;
  border:1px solid var(--line-2);border-radius:var(--r);background:var(--bg);color:var(--ink);font:inherit;resize:none;outline:none;
  transition:border-color var(--quick)}
.cmt-edit textarea:focus{border-color:var(--accent)}
.cmt-edit textarea::placeholder{color:var(--faint);opacity:1}
.cmt-edit .cmt-foot{display:flex;margin-top:8px}
.cmt-act.go{color:var(--ink);font-weight:var(--strong)}

/* comments on removed text wait under one line at the top of the margin. Open,
   it lists them as endnotes, the quote struck through. The list holds the gap
   above its first one (flow-root), so that it opens with it */
.cmt-gone-list:not([hidden]){display:flow-root}
.cmt-fold{position:absolute;z-index:2;font-size:13px;line-height:20px;color:var(--muted);transition:opacity var(--fade)}
.cmt-fold-head{display:flex;align-items:flex-start;gap:6px;padding:0;background:none;border:0;color:inherit;font:inherit;text-align:left;cursor:pointer;transition:color var(--quick)}
.cmt-fold-head:hover{color:var(--ink)}
.cmt-fold-head svg{flex:none;width:12px;height:12px;margin-top:4px;transition:transform var(--move) var(--ease)}
.cmt-fold-head[aria-expanded="true"] svg{transform:rotate(180deg)}
.cmt-gone-item{display:grid;grid-template-columns:minmax(12px,max-content) minmax(0,1fr);column-gap:8px;margin-top:12px;
  transition:opacity var(--fade)}
.cmt-gone-item>*{grid-column:2}
.cmt-gone-item>.cmt-num{grid-column:1;color:var(--accent);font-variant-numeric:tabular-nums}
.cmt-gone-item>.cmt-text{color:var(--ink)}
.cmt-quote{overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;
  text-decoration:line-through;text-decoration-color:var(--faint)}

/* ---- comments: floating bits ---- */
.cmt-add{position:fixed;z-index:9;display:flex;overflow:hidden;background:var(--surface-2);border:1px solid var(--line-2);
  border-radius:var(--r);font-size:13px;line-height:20px;box-shadow:0 2px 8px rgb(var(--shadow) / calc(.35 * var(--shadow-k)));
  transition:opacity var(--fade),translate var(--fade) var(--ease),display var(--fade) allow-discrete}
.cmt-add[hidden]{display:none;opacity:0;pointer-events:none}
@starting-style{.cmt-add{opacity:0;translate:0 4px}}
.cmt-add button{padding:5px 12px;background:none;color:var(--ink);border:0;font:inherit;cursor:pointer;transition:background var(--quick)}
.cmt-add button+button{border-left:1px solid var(--line-2)}
.cmt-add button:hover{background:var(--hover)}
.cmt-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:10;max-width:calc(100vw - 32px);padding:8px 12px;
  background:var(--surface-2);color:var(--ink);border:1px solid var(--line-2);border-radius:var(--r);font-size:13px;line-height:20px;
  box-shadow:0 2px 8px rgb(var(--shadow) / calc(.35 * var(--shadow-k)));
  transition:opacity var(--fade),translate var(--fade) var(--ease),display var(--fade) allow-discrete}
.cmt-toast[hidden]{display:none;opacity:0;translate:0 8px;pointer-events:none}
@starting-style{.cmt-toast{opacity:0;translate:0 8px}}
@media print{.cmt-layer,.cmt-fold,.cmt-add,.cmt-toast{display:none}}
`;

/* ---- settings ---- */
export const CSS_SETTINGS = `
.side-page{flex:1;min-height:0;display:flex;flex-direction:column}
.side-page[hidden]{display:none}
.side-set{--quiet:var(--faint);
  overflow-y:auto;overflow-x:hidden;overscroll-behavior-y:none;padding:0 12px 24px}
.side.paging .side-set{animation:page-next .22s var(--ease)}
.side.paging .side-docs{animation:page-back .22s var(--ease)}
@keyframes page-next{from{opacity:0;transform:translateX(18px)}}
@keyframes page-back{from{opacity:0;transform:translateX(-18px)}}
.side.paging .side-foot{animation:dg-fade-in var(--fade) ease-out}

.set-back{display:flex;align-items:center;gap:8px;width:100%;margin:0;padding:6px 8px 6px 4px;border:0;border-radius:var(--r);
  background:none;color:var(--muted);font:inherit;text-align:left;cursor:pointer;transition:color .15s,background .15s}
.set-back:hover{color:var(--ink);background:var(--hover)}
.set-back:focus-visible{outline:2px solid var(--accent-ring);outline-offset:-2px}
.set-back svg{flex:none;width:16px;height:16px}

.set-group{margin-top:20px}
.set-head{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin:0 8px 4px;
  font:inherit;font-size:12px;color:var(--quiet)}
.set-where{font-size:12px;white-space:nowrap;transition:color var(--fade)}
.set-where.bad{color:var(--bad)}
.set-where code{font-family:var(--mono);font-size:12px}
.set-retry{margin:-6px -8px -6px 2px;padding:6px 8px;border:0;border-radius:var(--r);background:none;
  color:var(--ink);font:inherit;font-weight:var(--strong);cursor:pointer;transition:background var(--quick)}
.set-retry:hover{background:var(--hover)}
.set-retry:focus-visible{outline:2px solid var(--accent-ring);outline-offset:-2px}

.set-name{display:flex;align-items:baseline;gap:8px;padding:6px 8px 4px;color:var(--ink);font-weight:var(--strong)}
.set-aside{font-size:12px;font-weight:400;color:var(--quiet);font-variant-numeric:tabular-nums;white-space:nowrap}

.set-rail{position:relative;margin:0 0 8px}
.set-rail::before{content:"";position:absolute;left:11.5px;top:14px;bottom:14px;width:1px;background:var(--line-2)}
.set-rail button{position:relative;display:flex;align-items:baseline;gap:8px;width:100%;padding:4px 8px 4px 28px;
  border:0;border-radius:var(--r);background:none;color:var(--muted);font:inherit;text-align:left;
  cursor:pointer;transition:color .12s,background .12s}
.set-rail button:hover{color:var(--ink);background:var(--hover)}
.set-rail button[aria-checked=true]{color:var(--ink);font-weight:var(--strong)}
.set-rail button:focus-visible{outline:2px solid var(--accent-ring);outline-offset:-2px}
.set-rail i{position:absolute;left:8px;top:50%;width:8px;height:8px;margin-top:-4px;border-radius:50%;
  background:var(--bg);border:1px solid rgb(var(--wash) / .38);transition:.15s}
.set-rail button:hover i{border-color:var(--muted)}
.set-rail [aria-checked=true] i{background:var(--accent);border-color:var(--accent)}

.set-check{display:flex;align-items:center;gap:8px;width:100%;padding:4px 8px 4px 4px;border:0;border-radius:var(--r);
  background:none;color:var(--muted);font:inherit;text-align:left;cursor:pointer;
  transition:background .12s,color .12s}
.set-check:hover{color:var(--ink);background:var(--hover)}
.set-check:focus-visible{outline:2px solid var(--accent-ring);outline-offset:-2px}
.set-check svg{flex:none;width:16px;height:16px;color:var(--quiet);transition:color .15s}
.set-check svg path{opacity:0;transition:opacity .15s}
.set-check:hover svg path{opacity:.5}
.set-check[aria-checked=true]{color:var(--ink)}
.set-check[aria-checked=true] svg{color:var(--accent)}
.set-check[aria-checked=true] svg path{opacity:1}
.set-own{margin-top:8px}
.set-own+.set-own{margin-top:0}
.set-own .set-aside{margin-left:auto}

.set-px{margin-left:auto;font-weight:400;color:var(--ink);font-variant-numeric:tabular-nums;transition:color var(--quick)}
.set-px.auto{color:var(--muted)}
.set-ruler{--p:0;position:relative;height:28px;margin:4px 8px 4px}
.set-ruler svg{position:absolute;left:0;top:0;width:100%;height:20px;overflow:visible;
  fill:none;stroke:color-mix(in srgb,var(--faint) 80%,transparent);stroke-width:1;pointer-events:none}
.set-ruler path{vector-effect:non-scaling-stroke}
.set-ruler::before,.set-ruler::after{content:"";position:absolute;left:0;top:13.5px;height:1px;pointer-events:none}
.set-ruler::before{right:0;background:var(--line-2)}
.set-ruler::after{width:calc(var(--p) * 100%);background:var(--accent);opacity:0;transition:opacity .15s}
.set-ruler.fixed::after{opacity:1}
/* the browser keeps a range thumb inside its input, so its centre stops half a
   thumb from each end; the input overhangs the ruler by that much on each side */
.set-ruler input{position:absolute;z-index:1;left:-7px;top:0;width:calc(100% + 14px);height:28px;margin:0;padding:0;
  -webkit-appearance:none;appearance:none;background:none;cursor:pointer;outline:none}
.set-ruler input::-webkit-slider-runnable-track{height:28px;background:none}
.set-ruler input::-moz-range-track{height:28px;background:none}
.set-ruler input::-webkit-slider-thumb{-webkit-appearance:none;box-sizing:border-box;width:14px;height:14px;margin-top:7px;
  border-radius:50%;background:var(--bg);border:1.5px solid var(--muted);transition:border-color .15s,background .15s,box-shadow .15s}
.set-ruler input::-moz-range-thumb{box-sizing:border-box;width:14px;height:14px;border-radius:50%;
  background:var(--bg);border:1.5px solid var(--muted)}
.set-ruler input:hover::-webkit-slider-thumb{border-color:var(--ink)}
.set-ruler.fixed input::-webkit-slider-thumb{background:var(--accent);border-color:var(--accent)}
.set-ruler.fixed input::-moz-range-thumb{background:var(--accent);border-color:var(--accent)}
.set-ruler input:focus-visible::-webkit-slider-thumb{box-shadow:0 0 0 4px var(--accent-soft),0 0 0 5px var(--accent-ring)}
.set-ruler input:focus-visible::-moz-range-thumb{box-shadow:0 0 0 4px var(--accent-soft),0 0 0 5px var(--accent-ring)}
.set-narrow{display:none}
#set-margin-ro{margin-left:auto;font-weight:400;font-variant-numeric:tabular-nums}
@media (max-width:820px){
  .set-px,.set-ruler,#set-margin-auto,.set-note,#settings-status:not(.bad){display:none}
  .set-narrow{display:inline}
  .set-rail button,.set-check{padding-block:10px}
  .set-rail::before{top:20px;bottom:20px}
  .set-back,.foot-btn{min-height:40px}
}
.set-note{margin:8px 8px 0;font-size:12px;color:var(--muted);transition:opacity var(--fade)}
@starting-style{.set-note{opacity:0}}
.set-note.bad{color:var(--bad)}
.set-note code{font-family:var(--mono);font-size:12px;color:var(--ink);white-space:nowrap}

.mguide{position:fixed;inset:0;z-index:5;pointer-events:none;--mg:color-mix(in srgb,var(--accent) 34%,transparent);
  transition:opacity var(--fade),display var(--fade) allow-discrete}
.mguide[hidden]{display:none;opacity:0}
.mguide[hidden] i{pointer-events:none}
@starting-style{.mguide{opacity:0}}
.mguide.hot{--mg:color-mix(in srgb,var(--accent) 75%,transparent)}
.mguide i{position:absolute;width:1px;border-left:1px dashed var(--mg);pointer-events:auto;cursor:ew-resize;
  transition:border-color var(--quick)}
.mguide i.still{pointer-events:none}
.mguide i::before{content:"";position:absolute;top:0;bottom:0;left:-6px;width:11px}
.mguide i.grip::after{content:"";position:absolute;top:50%;left:-5px;width:5px;height:22px;margin-top:-11px;
  border-radius:3px;background:color-mix(in srgb,var(--accent) 60%,var(--bg))}
.mguide i.grip[data-edge=r]::after{left:-1px}
.mguide b{position:absolute;display:flex;height:0;border-top:1px solid var(--mg);justify-content:center;
  opacity:0;transition:opacity var(--quick),border-color var(--quick)}
.mguide.hot b{opacity:1}
.mguide span{margin-top:-10px;padding:0 5px;background:var(--bg);color:var(--accent);
  font-size:12px;line-height:20px;font-variant-numeric:tabular-nums;white-space:nowrap}
:root.mg-drag,:root.mg-drag *{cursor:ew-resize!important;user-select:none!important}
@media print{.side-set,.mguide{display:none}}
`;

/* For a reader who asked their computer for less motion, last so that it wins:
   fades and colours stay, and nothing travels, turns or changes its size. */
export const CSS_CALM = `
@media (prefers-reduced-motion:reduce){
  :root{--move:0s}
  .layout.anim,.settling .layout,.anim .side,.anim.collapsed .side,.anim:not(.collapsed) .main,
  .topbar,.collapsed .topbar,.collapsed .topbar.show{transition:none}
  .anim .side-btn,.anim.collapsed .side-btn{transition:background .15s,color .15s}
  .cmt-add,.cmt-toast{translate:none!important}
  .lightbox-stage,:active{scale:none!important}
  .side.paging .side-page{animation-name:dg-fade-in}
}
`;

export const allCss = () => CSS + CSS_MAIN + CSS_BAR + CSS_DIAGRAM + CSS_LIGHTBOX + CSS_CMT + CSS_SETTINGS + CSS_CALM;
