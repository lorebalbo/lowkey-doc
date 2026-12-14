// page.mjs - the HTML shell the built dashboard lives in.

import { allCss } from './client/css.mjs';
import { APP_JS } from './client/app.mjs';
import { DIAGRAMS_JS } from './client/diagrams.mjs';
import { API_JS } from './client/api.mjs';
import { MARGIN_MIN, MARGIN_MAX } from './config.mjs';
import { CHECK_SVG } from './sections.mjs';

const escAttr = (s) => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function renderPage({ cfg, docs, reviews = {}, comments = [], was = {}, fontCss, mermaidTag, elkTag }) {
  const runtime = {
    title: cfg.title,
    ns: cfg.ns,
    engine: cfg.diagrams.engine,
    nodeTextWidth: cfg.diagrams.nodeTextWidth,
    edgeTextWidth: cfg.diagrams.edgeTextWidth,
    comments: cfg.comments !== false,
    reviews: cfg.reviews !== false,
    margin: cfg.layout.margin,
    theme: cfg.theme,
  };
  // The reader's own theme, if they picked one in the settings, replaces the
  // project's before anything is drawn, so the page never flashes the other.
  // The key is the one app.mjs keeps it under (keep('theme')).
  const themeKey = JSON.stringify(cfg.ns + ':theme').replace(/</g, '\\u003c');
  const themeBoot = '<script>try{var t=localStorage.getItem(' + themeKey + ');' +
    'if(t==="system"||t==="dark"||t==="light")document.documentElement.setAttribute("data-theme",t)}catch(e){}<\/script>';
  // the theme and fixed margins are set on the root, so the page is painted and
  // laid out right from its first frame
  const rootAttrs = ' data-theme="' + escAttr(cfg.theme) + '"' + (cfg.layout.margin == null ? ''
    : ' class="fixed-margin" style="--margin:' + Number(cfg.layout.margin) + 'px"');

  const data = JSON.stringify({
    docs,
    reviews: cfg.reviews === false ? {} : reviews,
    comments: cfg.comments === false ? [] : comments,
    was: cfg.reviews === false ? {} : was,
  }).replace(/</g, '\\u003c');

  // a script from the CDN carries its pinned hash: the browser refuses any other bytes
  const script = (tag) => !tag ? '' : '<script src="' + escAttr(tag.src) + '"' +
    (tag.integrity ? ' integrity="' + escAttr(tag.integrity) + '" crossorigin="anonymous"' : '') + '><\/script>';

  const searchBox = cfg.search === false ? '' : `
    <div class="search">
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5">
        <circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5L14 14"/>
      </svg>
      <input id="search" type="search" placeholder="Search documents" spellcheck="false" autocomplete="off">
    </div>`;

  let ticks = '';
  for (let v = MARGIN_MIN; v <= MARGIN_MAX; v += 20) {
    const long = v % 100 === 0 || v === MARGIN_MIN || v === MARGIN_MAX;
    ticks += `M${v - MARGIN_MIN} ${long ? 6 : 10}V14`;
  }

  const commentRow = cfg.comments === false ? '' : `
        <button class="set-check set-own" id="cmt-tog" type="button" role="switch" aria-checked="true">
          ${CHECK_SVG}<span>Show comments</span> <span class="set-aside" id="cmt-n"></span>
        </button>`;

  const changeRow = cfg.reviews === false ? '' : `
        <button class="set-check set-own" id="chg-tog" type="button" role="switch" aria-checked="true">
          ${CHECK_SVG}<span>Show changes</span> <span class="set-aside">since review</span>
        </button>`;

  const commentBits = cfg.comments === false ? '' : `
<div class="cmt-add" id="cmt-add" hidden><button type="button" data-kind="highlight">Highlight</button><button type="button">Comment</button></div>
<div class="cmt-pop" id="cmt-pop" hidden></div>`;

  const settingsPage = `
    <section class="side-page side-set" id="settings" aria-label="Settings" hidden>
      <button class="set-back" id="settings-close" type="button" title="Back to the documents  Esc">
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 4L6 8l4 4"/></svg>
        Documents
      </button>
      <div class="set-group" role="group" aria-labelledby="set-g-you">
        <h2 class="set-head" id="set-g-you">This browser</h2>
        <div class="set-name" id="set-theme-lbl">Theme</div>
        <div class="set-rail" id="set-theme" role="radiogroup" aria-labelledby="set-theme-lbl">
          <button type="button" role="radio" data-pick="light" aria-checked="false"><i></i>Light</button>
          <button type="button" role="radio" data-pick="dark" aria-checked="false"><i></i>Dark</button>
          <button type="button" role="radio" data-pick="system" aria-checked="false"><i></i>System <span class="set-aside" id="set-theme-val"></span></button>
        </div>${commentRow}${changeRow}
      </div>
      <div class="set-group" id="set-margins" role="group" aria-labelledby="set-g-project">
        <h2 class="set-head" id="set-g-project">Project<span class="set-where" id="settings-status"></span></h2>
        <div class="set-name">
          <label id="set-margin-lbl" for="set-margin">Side margins</label>
          <span class="set-aside set-narrow">on wide screens</span>
          <span class="set-px" id="set-margin-px" aria-hidden="true"></span>
          <span class="set-narrow" id="set-margin-ro"></span>
        </div>
        <div class="set-ruler" id="set-ruler">
          <svg viewBox="0 0 ${MARGIN_MAX - MARGIN_MIN} 20" preserveAspectRatio="none" aria-hidden="true"><path d="${ticks}"/></svg>
          <input type="range" id="set-margin" min="${MARGIN_MIN}" max="${MARGIN_MAX}" step="4" aria-labelledby="set-margin-lbl">
        </div>
        <button class="set-check" id="set-margin-auto" type="button" role="switch" aria-checked="false">
          ${CHECK_SVG}<span>Automatic</span>
        </button>
        <p class="set-note" id="set-note" hidden></p>
      </div>
    </section>`;

  return `<!doctype html>
<html lang="en"${rootAttrs}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escAttr(cfg.title)}</title>
${themeBoot}
<style>${fontCss}${allCss()}</style>
</head>
<body>
<div class="layout" id="layout">
  <button class="icon-btn side-btn" id="toggle" type="button" title="Hide sidebar  [">
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4">
      <rect x="1.5" y="2.5" width="13" height="11" rx="2.5"/><path d="M6 2.5v11"/>
    </svg>
  </button>
  <aside class="side">
    <div class="side-top">
      <div class="brand">
        <div class="brand-row">
          <span class="brand-name">${escAttr(cfg.title)}</span>
        </div>
      </div>
    </div>
    <div class="side-page side-docs" id="side-docs">${searchBox}
      <nav class="nav" id="nav"></nav>
    </div>${settingsPage}
    <div class="side-foot">
      <button class="foot-btn" id="settings-btn" type="button" title="Settings  ," aria-controls="settings" aria-expanded="false">
        <svg class="foot-shut" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true">
          <path d="M2.5 4.5h6M12 4.5h1.5M2.5 11.5h1.5M7.5 11.5h6"/><circle cx="10.2" cy="4.5" r="1.7"/><circle cx="5.8" cy="11.5" r="1.7"/>
        </svg>
        <svg class="foot-open" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M3.2 8.4l3.1 3.1 6.5-7"/>
        </svg>
        <span class="foot-lbl foot-shut">Settings</span><span class="foot-lbl foot-open">Done</span>
      </button>
    </div>
  </aside>
  <div class="main">
    <div class="topbar" id="topbar"><div class="topbar-in"><b id="topbar-title"></b></div></div>
    <div id="main"></div>
    <div class="mguide" id="mguide" hidden aria-hidden="true"><b><span id="mguide-n"></span></b></div>
  </div>
</div>
${commentBits}${cfg.comments === false && cfg.reviews === false ? '' : `
<div class="cmt-toast" id="cmt-toast" hidden></div>`}
<div class="lightbox" id="lightbox">
  <div class="lightbox-stage" id="lightbox-stage"></div>
  <div class="lightbox-bar">
    <button id="zoom-out" type="button">&minus;</button>
    <span id="zoom-label">100%</span>
    <button id="zoom-in" type="button">+</button>
    <button id="zoom-close" type="button">Close</button>
  </div>
</div>

<script id="doc-data" type="application/json">${data}</script>
<script>window.__LOWKEY_DOC__=${JSON.stringify(runtime).replace(/</g, '\\u003c')};<\/script>
${script(mermaidTag)}
${script(elkTag)}
<script>${DIAGRAMS_JS}<\/script>
<script>${APP_JS}<\/script>
<script>${API_JS}<\/script>
</body>
</html>
`;
}
