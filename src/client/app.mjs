// app.mjs - the page's own behaviour, inlined into the built file.
// Sidebar and routing, folding sections, search, the diagram lightbox, and
// the margin comments. Diagram rendering itself lives in diagrams.mjs.

import { newWords } from './changes.mjs';

export const APP_JS = String.raw`
(function(){
  var CFG = window.__LOWKEY_DOC__ || {};
  var NS = CFG.ns || 'lowkey-doc';
  var DATA = JSON.parse(document.getElementById('doc-data').textContent);
  var docs = DATA.docs, byId = {};
  docs.forEach(function(d){ byId[d.id] = d; });

  var layout = document.getElementById('layout');
  var nav = document.getElementById('nav');
  var main = document.getElementById('main');
  var bar = document.getElementById('topbar');
  var barTitle = document.getElementById('topbar-title');
  var search = document.getElementById('search');
  var motion = window.__motion;
  var cache = {};
  var current = null;
  var heads = [];

  // a file:// origin can refuse storage; the dashboard must still work
  function keep(k, v){ try { localStorage.setItem(NS + ':' + k, v); } catch (e) {} }
  function recall(k){ try { return localStorage.getItem(NS + ':' + k); } catch (e) { return null; } }
  function forget(k){ try { localStorage.removeItem(NS + ':' + k); } catch (e) {} }

  /* ---------------- sidebar ---------------- */

  function el(tag, cls, text){
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  var CARET = '<svg class="caret" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M6 4l4 4-4 4"/></svg>';
  var CHECK = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="8" r="6.3"/><path d="M5.3 8.2l1.9 1.9 3.6-3.9"/></svg>';
  var TICK = '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 6.5l2.7 2.7L10 3.5"/></svg>';
  var FOLD = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 6L8 10.5 12.5 6"/></svg>';

  function buildNav(){
    var group = null, groups = {};
    docs.forEach(function(d){ groups[d.group] = 1; });
    docs.forEach(function(d){
      if (d.group !== group){
        group = d.group;
        nav.appendChild(el('div', Object.keys(groups).length > 1 ? 'nav-group' : 'nav-group only', group));
      }
      var item = el('div', 'item');
      item.dataset.doc = d.id;
      item.title = d.file;
      item.appendChild(el('span', 'num', d.badge));
      item.appendChild(el('span', 'item-title', d.title));
      if (RV_ON) item.insertAdjacentHTML('beforeend', '<span class="rv-mark" title="Reviewed">' + TICK + '</span>');
      if (d.sections.length) item.insertAdjacentHTML('beforeend', CARET);
      item.addEventListener('click', function(e){
        // the open document's row folds its sections away, and brings them back; on a
        // phone the row goes to the document, and only its caret folds
        if (current === d.id && (!phone() || e.target.closest('.caret'))) openRows([item], function(){ item.classList.toggle('open'); });
        else go(d.id);
      });
      nav.appendChild(item);

      var subs = el('div', 'subs');
      subs.dataset.subs = d.id;
      d.sections.forEach(function(s){
        var a = el('a', 'sub');
        a.href = '#/' + d.id + '/' + s.id;
        a.title = (s.num ? s.num + '  ' : '') + s.text;
        if (s.num) a.appendChild(el('span', 'sub-n', s.num));
        a.appendChild(el('span', 'sub-t', s.text));
        if (RV_ON) a.insertAdjacentHTML('beforeend', '<span class="rv-mark" title="Reviewed">' + TICK + '</span>');
        a.dataset.sec = s.id;
        subs.appendChild(a);
      });
      nav.appendChild(subs);
    });
  }

  // The lists of these rows, opened or closed by change(). Those that open go
  // first: how much of a list shows is measured with the ones above it closed.
  function openRows(items, change){
    var lists = items.map(function(item){ return { item: item, go: motion.from(item.nextSibling) }; });
    change();
    lists.sort(function(a, b){ return b.item.classList.contains('open') - a.item.classList.contains('open'); });
    lists.forEach(function(l){ l.go(); });
  }

  /* ---------------- routing ---------------- */

  function parseHash(){
    var m = location.hash.match(/^#\/([^/]+)(?:\/(.+))?$/);
    return m ? { id: decodeURIComponent(m[1]), anchor: m[2] && decodeURIComponent(m[2]) } : null;
  }

  function go(id){
    // on a phone the document asked for may be the one behind the list
    var at = phone() && parseHash();
    if (at && at.id === id && !at.anchor) route();
    else location.hash = '#/' + id;
  }

  // On a phone the sidebar covers the document, so going anywhere in it puts the
  // sidebar away. Not kept: it is where the reader went, not how they like the page.
  var small = window.matchMedia ? matchMedia('(max-width:820px)') : null;
  function phone(){ return !!small && small.matches; }

  function route(){
    var r = parseHash();
    if (r && phone()){
      closeSettings(true);
      if (current !== null) layout.classList.add('anim');    // as the button slides it, but not on load
      setSide(true);
    }
    var id = r && byId[r.id] ? r.id : (recall('last') || docs[0].id);
    if (!byId[id]) id = docs[0].id;
    show(id, r && r.anchor);
  }

  function show(id, anchor){
    var d = byId[id], first = current === null, turned = current !== id;
    if (turned){
      current = id;
      onId = null;
      keep('last', id);

      light(null);    // a document is kept once built: left lit, it would light again on its return
      main.textContent = '';
      main.appendChild(bodyFor(d));
      if (!first) motion.fadeIn(main.firstChild);

      var rows = [].slice.call(nav.querySelectorAll('.item')), turn = function(){
        rows.forEach(function(n){
          var on = n.dataset.doc === id;
          n.classList.toggle('active', on);
          n.classList.toggle('open', on);
        });
      };
      if (first) turn();
      else openRows(rows.filter(function(n){ return n.classList.contains('open') !== (n.dataset.doc === id); }), turn);
      heads = [].slice.call(main.querySelectorAll('h1[id],h2[id]'));
      barTitle.textContent = d.title;
      document.title = d.title + ' — ' + CFG.title;
      restoreFolds(main);
      if (window.__diagrams) window.__diagrams.drawAll(main);
      renderComments();
      paintReviews();
      watch();
    }
    if (anchor && reveal(anchor, !turned)) return;
    if (!anchor){ if (turned) window.scrollTo(0, 0); else goTo(main.querySelector('.head')); }
    requestAnimationFrame(sync);
  }

  // step to the neighbouring document, in sidebar order
  function navBtn(d, dir){
    var a = el('a', 'docnav-btn ' + dir);
    a.href = '#/' + d.id;
    a.title = d.file;
    a.appendChild(el('span', 'docnav-label', dir === 'prev' ? '← Previous' : 'Next →'));
    a.appendChild(el('span', 'docnav-title', d.title));
    return a;
  }

  function bodyFor(d){
    if (cache[d.id]) return cache[d.id];
    var wrap = document.createDocumentFragment();

    var head = el('header', 'head');
    head.appendChild(el('h1', null, d.title));
    if (d.subtitle){
      var lede = el('div', 'lede');
      lede.innerHTML = d.subtitle;
      head.appendChild(lede);
    }
    if (RV_ON){
      var rvBar = el('div', 'rv-bar');
      rvBar.appendChild(el('span', 'rv-count'));
      rvBar.insertAdjacentHTML('beforeend', '<button class="rv rv-doc" type="button" aria-pressed="false" aria-label="Reviewed">' + CHECK + '</button>');
      head.appendChild(rvBar);
    }
    wrap.appendChild(head);

    var body = el('article', 'doc');
    body.innerHTML = d.html;
    wrap.appendChild(body);

    var i = docs.indexOf(d);
    var prev = i > 0 ? docs[i - 1] : null;
    var next = i >= 0 && i < docs.length - 1 ? docs[i + 1] : null;
    if (prev || next){
      var footer = el('nav', 'docnav');
      if (prev) footer.appendChild(navBtn(prev, 'prev'));
      if (next) footer.appendChild(navBtn(next, 'next'));
      wrap.appendChild(footer);
    }

    var holder = el('div', 'body-wrap');
    holder.appendChild(wrap);
    holder.appendChild(el('div', 'cmt-layer'));
    cache[d.id] = holder;
    return holder;
  }

  /* ---------------- folding sections ---------------- */
  // Which sections are folded is remembered per document, so a long reference
  // page stays folded down to the parts you actually read.

  var shut = {};
  try { shut = JSON.parse(recall('folded') || '{}') || {}; } catch (e) { shut = {}; }

  function secKey(sec){ return current + '#' + sec.dataset.sec; }

  function fold(sec, on, persist){
    sec.classList.toggle('shut', on);
    var tog = sec.querySelector(':scope > .sec-head > .sec-tog');
    if (tog) tog.setAttribute('aria-label', on ? 'Unfold section' : 'Fold section');
    if (persist){
      if (on) shut[secKey(sec)] = 1; else delete shut[secKey(sec)];
      keep('folded', JSON.stringify(shut));
    }
    schedulePlace();
  }

  function restoreFolds(scope){
    [].slice.call(scope.querySelectorAll('.sec')).forEach(function(sec){
      if (shut[current + '#' + sec.dataset.sec]) fold(sec, true, false);
    });
  }

  // a target inside folded sections is useless - open every ancestor first
  function unfoldTo(node){
    for (var p = node; p && p !== main; p = p.parentNode){
      if (p.classList && p.classList.contains('shut')) fold(p, false, true);
    }
  }

  var revealed = null;   // the heading last jumped to, for sync() at the foot of the page
  function reveal(id, here){      // here: in the document already open
    var t = document.getElementById(id);
    if (!t) return false;
    revealed = id;
    unfoldTo(t);
    if (here) goTo(t); else t.scrollIntoView();
    var head = t.closest('.sec-head');    // the heading, or an <a id> the author put in it
    if (head) light(head.parentNode);
    requestAnimationFrame(sync);   // at the foot of the page nothing scrolls, so no scroll event would
    return true;
  }

  // To a place in the document that is open. Near, the page scrolls there. Further
  // off a scroll is only a blur, so it jumps, and the text fades in as another's does.
  function goTo(n, block){
    var far = Math.abs(n.getBoundingClientRect().top) > innerHeight * 2;
    n.scrollIntoView({ behavior: far || motion.calm() ? 'auto' : 'smooth', block: block || 'start' });
    if (far) motion.fadeIn(main.querySelector('.body-wrap'));
  }

  // The section a link led to lights up (.is-lit) and fades. The ring is drawn
  // round everything in it that is on view, inside the reading area.
  var lit = null;
  function light(sec){
    if (lit) lit.classList.remove('is-lit');
    lit = sec;
    if (!sec) return;
    var box = sec.getBoundingClientRect(), area = main.getBoundingClientRect();
    var l = box.left, r = box.right;
    sec.querySelectorAll('.sec-gut,.diagram,.table-wrap').forEach(function(n){
      if (!n.offsetParent) return;                    // inside a folded section
      var b = n.getBoundingClientRect();
      l = Math.min(l, b.left); r = Math.max(r, b.right);
    });
    sec.style.setProperty('--lit-l', Math.round(box.left - Math.max(area.left + 4, l - 16)) + 'px');
    sec.style.setProperty('--lit-r', Math.round(Math.min(area.right - 4, r + 16) - box.right) + 'px');
    void sec.offsetWidth;                             // lit again: the fade starts over
    sec.classList.add('is-lit');
  }
  main.addEventListener('animationend', function(e){
    if (e.animationName === 'sec-lit') e.target.classList.remove('is-lit');
  });

  /* ---------------- reviews ----------------
     A reader marks what they have read and agree with. Every section owns the
     words directly under its heading, and the document owns its standfirst
     and whatever comes before its first section; each of those is marked on
     its own, with a fingerprint of the words it was given for. A section is
     reviewed when its own words are and every section under it is. So marking
     a chapter or the document marks everything in it, reviewing the last open
     section of a chapter completes the chapter, and clearing one opens what is
     above it again. Words edited after their review, and a section written
     later, leave their chapter and document open until they are read too.

     The marks are the project's, in docs.reviews.json: the page shows the ones
     its build read, and only lowkey-doc --watch can save a change (app.saveReviews). */

  var RV_ON = CFG.reviews !== false;
  var reviews = DATA.reviews || {};
  var rvSaving = 0;

  // the document as the root of its own outline; its own words are the "" mark
  function rvRoot(d){ return { id: '', sig: d.sig, kids: d.outline || [] }; }

  // the nodes from the document down to one of its sections (id null: the document)
  function rvTrail(d, id){
    var trail = [rvRoot(d)];
    if (!id) return trail;
    var seek = function(list){
      for (var i = 0; i < list.length; i++){
        trail.push(list[i]);
        if (list[i].id === id || seek(list[i].kids)) return true;
        trail.pop();
      }
      return false;
    };
    return seek(trail[0].kids) ? trail : null;
  }

  function ownDone(marks, n){ var m = marks[n.id]; return n.sig == null || !!(m && m.sig === n.sig); }
  function allDone(marks, n){ return ownDone(marks, n) && n.kids.every(function(k){ return allDone(marks, k); }); }

  function isReviewed(d, id){
    var trail = rvTrail(d, id);
    return !!trail && allDone(reviews[d.file] || {}, trail[trail.length - 1]);
  }

  // A document's marks once one part of it is marked (on) or cleared: the
  // part and everything in it, then upwards - marking completes each chapter
  // whose sections are now all reviewed, clearing opens every one above.
  function rvNext(d, id, on){
    var trail = rvTrail(d, id);
    if (!trail) return null;
    var was = reviews[d.file] || {}, mine = {}, all = [];
    var t = new Date(), today = t.getFullYear() + '-' + ('0' + (t.getMonth() + 1)).slice(-2) + '-' + ('0' + t.getDate()).slice(-2);
    (function walk(n){ all.push(n); n.kids.forEach(walk); })(trail[0]);
    all.forEach(function(n){ if (was[n.id] && n.sig != null) mine[n.id] = was[n.id]; });
    var set = function(n){
      if (n.sig == null) return;
      var m = was[n.id];
      mine[n.id] = m && m.sig === n.sig ? m : { sig: n.sig, at: today };
    };
    (function each(n){ if (on) set(n); else delete mine[n.id]; n.kids.forEach(each); })(trail[trail.length - 1]);
    for (var i = trail.length - 2; i >= 0; i--){
      if (!on){ delete mine[trail[i].id]; continue; }
      if (!trail[i].kids.every(function(k){ return allDone(mine, k); })) break;
      set(trail[i]);
    }
    var out = {};
    all.forEach(function(n){ if (mine[n.id]) out[n.id] = mine[n.id]; });
    return out;
  }

  function putMarks(file, marks){
    if (marks && Object.keys(marks).length) reviews[file] = marks; else delete reviews[file];
  }

  function day(at){
    var p = String(at).split('-');
    var t = new Date(+p[0], +p[1] - 1, +p[2]);
    return isNaN(t) ? at : t.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  }

  // the latest day anything in this part was reviewed, and whether its own
  // words have changed since
  function rvAbout(d, id){
    var trail = rvTrail(d, id), marks = reviews[d.file] || {}, last = '';
    if (!trail) return {};
    var node = trail[trail.length - 1], m = marks[node.id];
    (function walk(n){ if (marks[n.id] && marks[n.id].at > last) last = marks[n.id].at; n.kids.forEach(walk); })(node);
    return { last: last, changed: !!(m && node.sig != null && m.sig !== node.sig) ? m.at : '' };
  }

  function paintBtn(btn, d, id, what){
    var on = isReviewed(d, id), about = rvAbout(d, id);
    btn.classList.toggle('is-on', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.title = on ? 'Reviewed' + (about.last ? ' on ' + day(about.last) : '') + '. Click to open ' + what + ' again'
      : about.changed ? 'Changed since it was reviewed on ' + day(about.changed) + '. Click to review it again'
      : 'Mark ' + what + ' as reviewed';
  }

  function paintReviews(){
    if (!RV_ON) return;
    paintChanges();
    nav.querySelectorAll('.item').forEach(function(item){
      var d = byId[item.dataset.doc];
      if (!d) return;
      item.classList.toggle('is-reviewed', isReviewed(d, null));
      var subs = nav.querySelector('[data-subs="' + d.id + '"]');
      if (subs) subs.querySelectorAll('.sub').forEach(function(a){
        a.classList.toggle('is-reviewed', isReviewed(d, a.dataset.sec));
      });
    });
    var d = byId[current];
    if (!d) return;
    main.querySelectorAll('.sec').forEach(function(sec){
      var btn = sec.querySelector(':scope > .sec-head > .rv');
      if (btn) paintBtn(btn, d, sec.dataset.sec, 'this section');
    });
    var whole = main.querySelector('.rv-doc'), count = main.querySelector('.rv-count');
    if (whole) paintBtn(whole, d, null, 'the whole document');
    if (count){
      // the sections with words of their own to review
      var marks = reviews[d.file] || {}, done = 0, of = 0;
      (function walk(list){
        list.forEach(function(n){ if (n.sig != null){ of++; if (ownDone(marks, n)) done++; } walk(n.kids); });
      })(d.outline || []);
      count.textContent = done && !isReviewed(d, null) ? done + ' of ' + of + ' sections' : '';
    }
  }

  // Shown at once, saved behind; a save that fails puts the marks back.
  function toggleReview(btn){
    var d = byId[current];
    if (!d) return;
    if (!app.saveReviews){
      toast('Reviews are saved to the project by lowkey-doc --watch. This page was opened from its file, so it can only show them.');
      return;
    }
    var sec = btn.classList.contains('rv-doc') ? null : btn.closest('.sec');
    var id = sec ? sec.dataset.sec : null;
    var before = reviews[d.file], next = rvNext(d, id, !isReviewed(d, id));
    if (!next) return;
    putMarks(d.file, next);
    paintReviews();
    rvSaving++;
    app.saveReviews(d.file, next).then(function(){ rvSaving--; }, function(err){
      rvSaving--;
      putMarks(d.file, before);
      paintReviews();
      toast('Review not saved: ' + (err && err.message || err));
    });
  }

  /* ---------------- changes since a review ----------------
     In a section edited since someone reviewed it, the words that are not the
     ones they reviewed are blue, until it is reviewed again. The page is sent
     the reviewed words of those sections only (oldWords), and finds the new
     ones by reading its own text the way words() in reviews.mjs reads the html.

     The blue is a CSS custom highlight: it colours ranges of text and adds
     nothing to the document. Comments are anchored to its text nodes, and a
     live update compares its markup, so neither can tell. A browser that has
     no custom highlights shows no changes, and no switch for them. */

  ${newWords}

  var CHG_ON = RV_ON && !!(window.CSS && CSS.highlights && window.Highlight);
  var chgOn = CHG_ON && recall('changes-off') !== '1';
  var chgTog = document.getElementById('chg-tog');
  var oldWords = DATA.was || {};

  // The text of these elements with a space at every tag, a blank line at those
  // of a block, so newWords() can tell where one starts, and the text nodes it is
  // made of. Buttons are left out, as words() leaves them out, and so are the
  // sections inside and what diagrams.mjs draws. The mark around commented words
  // is the page's too, and can cut a word in half, so it alone adds no space.
  function readText(roots){
    var r = { nodes: [], starts: [], text: '' };
    roots.forEach(function read(n){
      if (n.nodeType === 3){
        r.nodes.push(n);
        r.starts.push(r.text.length);
        r.text += n.nodeValue;
        return;
      }
      var gap = n.matches('mark.cmt-hl') ? '' : n.matches(BLOCKS + ',tr') ? '\n\n' : ' ';
      r.text += gap;
      if (!n.matches('button,.sec,.diagram-out,.diagram-note')) [].forEach.call(n.childNodes, read);
      r.text += gap;
    });
    return r;
  }

  // the reviewed words are kept as html has them, &amp; and all
  function decode(html){ return new DOMParser().parseFromString(html, 'text/html').body.textContent; }

  function paintChanges(){
    if (!CHG_ON) return;
    CSS.highlights.delete('rv-new');
    var d = byId[current], was = d && oldWords[d.file];
    if (!chgOn || !was) return;
    var marks = reviews[d.file] || {}, blue = new Highlight();
    Object.keys(was).forEach(function(id){
      var trail = rvTrail(d, id);
      if (!trail || ownDone(marks, trail[trail.length - 1])) return;
      var now = readText([].slice.call(main.querySelectorAll(
        id ? '.sec[data-sec="' + CSS.escape(id) + '"] > .sec-body' : '.head .lede,.doc'))), i = 0;
      newWords(decode(was[id]), now.text).forEach(function(at){
        while (now.starts[i] + now.nodes[i].length <= at[0]) i++;
        for (var j = i; j < now.nodes.length && now.starts[j] < at[1]; j++){
          var range = document.createRange();
          range.setStart(now.nodes[j], Math.max(0, at[0] - now.starts[j]));
          range.setEnd(now.nodes[j], Math.min(now.nodes[j].length, at[1] - now.starts[j]));
          blue.add(range);
        }
      });
    });
    CSS.highlights.set('rv-new', blue);
  }

  if (CHG_ON){
    chgTog.setAttribute('aria-checked', chgOn);
    chgTog.addEventListener('click', function(){
      chgOn = !chgOn;
      keep('changes-off', chgOn ? '' : '1');
      chgTog.setAttribute('aria-checked', chgOn);
      paintChanges();
    });
  } else if (chgTog) chgTog.remove();

  /* ---------------- lightbox ---------------- */

  var box = document.getElementById('lightbox');
  var stage = document.getElementById('lightbox-stage');
  var zoomLabel = document.getElementById('zoom-label');
  var scale = 1, tx = 0, ty = 0, dragging = false, sx = 0, sy = 0, moved = false;

  // eased: a step of the buttons. The wheel and a drag keep up with the hand, and
  // an entity opened from here is measured where the drawing ends up.
  function apply(eased){
    stage.classList.toggle('eased', !!eased);
    stage.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + scale + ')';
    zoomLabel.textContent = Math.round(scale * 100) + '%';
  }
  function zoom(mult, eased){ scale = Math.min(8, Math.max(.2, scale * mult)); apply(eased); }

  // The diagram shown full size is a copy; it remembers the one on the page, so
  // a change made from the copy (an entity opened) can be made to the original.
  function stageCopy(svg){
    stage.innerHTML = '';
    var clone = svg.cloneNode(true);
    clone.removeAttribute('style');
    clone._source = svg;

    // size from the viewBox: the rendered rect depends on the column it came from
    var vb = (clone.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
    var w = vb[2] || svg.getBoundingClientRect().width || 1;
    var h = vb[3] || svg.getBoundingClientRect().height || 1;
    clone.setAttribute('width', w);
    clone.setAttribute('height', h);
    stage.appendChild(clone);
    return { svg: clone, w: w, h: h };
  }

  function openBox(svg){
    var copy = stageCopy(svg);
    box.classList.add('on');

    // fit the whole diagram, but never so small it stops being readable:
    // tall flowcharts open at a legible scale and are panned instead
    var fitW = (innerWidth - 120) / copy.w, fitH = (innerHeight - 140) / copy.h;
    scale = Math.min(2, Math.max(Math.min(fitW, fitH), Math.min(.75, fitW)));
    tx = 0; ty = 0; apply();
  }
  function closeBox(){ box.classList.remove('on'); }
  // emptied once it has faded out, unless it was opened again on the way
  box.addEventListener('transitionend', function(e){
    if (e.target === box && !box.classList.contains('on')) stage.innerHTML = '';
  });
  window.__lightbox = openBox;
  // a redrawn diagram replaces the one on view, at the same zoom and pan...
  openBox.swap = function(svg){
    if (!box.classList.contains('on')) return null;
    var copy = stageCopy(svg);
    apply();
    return copy.svg;
  };
  // ...which the caller then nudges, to keep what the reader was looking at in place
  openBox.nudge = function(dx, dy){ tx += dx; ty += dy; apply(); };

  // Dragging pans, but a plain click inside the diagram is the reader talking
  // to the diagram (pinning an arrow), so only start a drag on empty space.
  box.addEventListener('pointerdown', function(e){
    if (e.target.closest('.lightbox-bar')) return;
    if (e.target.closest('.dg-node,.dg-edge,.dg-label')) return;
    dragging = true; moved = false; sx = e.clientX - tx; sy = e.clientY - ty;
    box.classList.add('drag'); box.setPointerCapture(e.pointerId);
  });
  box.addEventListener('pointermove', function(e){
    if (!dragging) return;
    moved = true;
    tx = e.clientX - sx; ty = e.clientY - sy; apply();
  });
  box.addEventListener('pointerup', function(){ dragging = false; box.classList.remove('drag'); });
  box.addEventListener('wheel', function(e){ e.preventDefault(); zoom(e.deltaY < 0 ? 1.042 : 1 / 1.042); }, { passive: false });
  document.getElementById('zoom-in').addEventListener('click', function(){ zoom(1.25, true); });
  document.getElementById('zoom-out').addEventListener('click', function(){ zoom(1 / 1.25, true); });
  document.getElementById('zoom-close').addEventListener('click', closeBox);

  /* ---------------- events ---------------- */

  document.addEventListener('click', function(e){
    // A click on the diagram's own furniture opens it full size. A click on a
    // node or an arrow belongs to the diagram - it pins that part - so it is
    // left alone here.
    var fig = e.target.closest('.diagram');
    if (fig && !e.target.closest('svg.dg') && !e.target.closest('.diagram-head')){
      var svg = fig.querySelector('.diagram-out > svg');
      if (svg) openBox(svg);
      return;
    }
    var a = e.target.closest('a[href^="#"]');
    if (a){
      var href = a.getAttribute('href');
      if (href.indexOf('#/') === 0){
        // a link to where the page already is changes no hash, so would do nothing
        if (a.hash === location.hash){ e.preventDefault(); route(); }
        return;
      }
      e.preventDefault();
      if (reveal(href.slice(1), true)) history.replaceState(null, '', '#/' + current + '/' + href.slice(1));
      return;
    }
    var rv = e.target.closest('.rv');
    if (rv){ toggleReview(rv); return; }
    // anywhere on a heading folds its section - unless the click was really the
    // end of a drag that selected some of it
    var head = e.target.closest('.sec-head');
    if (!head || !head.parentNode.classList.contains('sec')) return;
    var s = window.getSelection();
    if (s && !s.isCollapsed && String(s).trim()) return;
    var sec = head.parentNode, go = motion.from(sec.querySelector(':scope > .sec-body'));
    fold(sec, !sec.classList.contains('shut'), true);
    go();
  });

  var sideBtn = document.getElementById('toggle');
  function setSide(on){
    layout.classList.toggle('collapsed', on);
    sideBtn.title = (on ? 'Show' : 'Hide') + ' sidebar  [';
    follow();
  }
  function toggleSide(){
    layout.classList.add('anim');    // slid when the reader asks, never on load
    var on = !layout.classList.contains('collapsed');
    if (on) closeSettings(true);
    setSide(on);
    keep('collapsed', on ? '1' : '');
    schedulePlace();
  }
  sideBtn.addEventListener('click', toggleSide);

  if (search) search.addEventListener('input', function(){
    var q = search.value.trim().toLowerCase();
    nav.querySelectorAll('.item').forEach(function(item){
      var d = byId[item.dataset.doc];
      var subs = nav.querySelector('[data-subs="' + d.id + '"]');
      if (!q){
        item.style.display = '';
        item.classList.toggle('open', d.id === current);
        subs.querySelectorAll('.sub').forEach(function(s){ s.style.display = ''; });
        return;
      }
      var hitDoc = (d.title + ' ' + d.file).toLowerCase().indexOf(q) >= 0;
      var hitSub = 0;
      subs.querySelectorAll('.sub').forEach(function(s){
        var on = s.textContent.toLowerCase().indexOf(q) >= 0;
        s.style.display = (hitDoc || on) ? '' : 'none';
        if (on) hitSub++;
      });
      item.style.display = (hitDoc || hitSub) ? '' : 'none';
      item.classList.toggle('open', !!hitSub);
    });
    nav.querySelectorAll('.nav-group').forEach(function(g){ g.style.display = q ? 'none' : ''; });
  });

  document.addEventListener('keydown', function(e){
    if (e.key === 'Escape'){
      if (box.classList.contains('on')) return closeBox();
      if (search && document.activeElement === search){
        search.value = ''; search.dispatchEvent(new Event('input')); search.blur();
      }
      return;
    }
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === '/' && search){ e.preventDefault(); search.focus(); }
    if (e.key === '[') toggleSide();
    if (e.key === ',') setOpen ? closeSettings() : openSettings();
  });

  function sync(){
    var head = main.querySelector('.head');
    bar.classList.toggle('show', head ? head.getBoundingClientRect().bottom < 8 : false);
    var y = scrollY + 120, at = null;
    for (var i = 0; i < heads.length; i++){
      if (!heads[i].offsetParent) continue;          // inside a folded section
      if (heads[i].offsetTop <= y) at = heads[i].id; else break;
    }
    // The last sections of a document can be too short to scroll up to the
    // top bar. At the foot of the page the one jumped to is current if it is
    // in view, and otherwise the last one is.
    if (scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 2){
      var r = revealed && document.getElementById(revealed);
      var box = r && r.offsetParent && r.getBoundingClientRect();
      var seen = box && box.bottom > 0 && box.top < innerHeight;
      var shown = heads.filter(function(h){ return h.offsetParent; });
      if (seen) at = revealed;
      else if (shown.length) at = shown[shown.length - 1].id;
    }
    var subs = nav.querySelector('[data-subs="' + current + '"]');
    if (subs) subs.querySelectorAll('.sub').forEach(function(s){
      s.classList.toggle('current', !!at && s.getAttribute('href') === '#/' + current + '/' + at);
    });
  }

  var ticking = false;
  addEventListener('scroll', function(){
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function(){ ticking = false; sync(); });
  }, { passive: true });

  addEventListener('hashchange', route);
  // a link to where the page already is changes no hash, so on a phone it would
  // leave the list up
  nav.addEventListener('click', function(e){
    var a = e.target.closest('a.sub');
    if (a && phone() && a.hash === location.hash){ e.preventDefault(); route(); }
  });

  /* ---------------- comments ---------------- */
  // Selected text is stored as a quote plus a little context either side, so a
  // comment can find its home again after the document is edited and re-rendered.
  //
  // The comments are the project's, in docs.comments.json: the page shows the
  // ones its build read, and only lowkey-doc --watch can save a change
  // (app.saveComments). Each carries the number the watcher gave it, for good,
  // and the headings it sits under, so a person can point anyone - an agent
  // included - at "comment 3" or "the comment on 2.3".
  //
  // A highlight is a comment with no words, kept in the same list with
  // kind "highlight": the same wash in its own colour, and no note in the margin
  // until it is clicked, when its number, its day and Remove show there.

  var CMT_ON = CFG.comments !== false;
  // a note's width at most, its distance from the text at most, from the edge of
  // the page, and from the note above it
  var NOTE_W = 224, NOTE_GAP = 40, EDGE = 16, NOTE_SPACE = 16;
  var QUOTE_MAX = 600;
  var READ_ONLY = 'Comments and highlights are saved to the project by lowkey-doc --watch. This page was opened from its file, so it can only show them.';
  var comments = DATA.comments || [];
  var cmtSaving = 0;
  var cmtOn = CMT_ON && recall('cmt-off') !== '1';
  var goneOpen = recall('cmt-gone-open') === '1';
  var pending = null, ro = null, placeTick = false;
  var onId = null;      // the comment that was clicked
  // the one being written: { n, cap, was, box }. n is 'new' until it has a number, and
  // cap is the words it is about, and the document they are in
  var draft = null;
  var addBtn = document.getElementById('cmt-add');
  var toastEl = document.getElementById('cmt-toast'), toastT = 0;

  function isHighlight(c){ return c.kind === 'highlight'; }
  function plural(n, what){ return n + ' ' + what + (n === 1 ? '' : 's'); }

  function paintCount(){
    var n = document.getElementById('cmt-n');
    if (!n) return;
    var marked = comments.filter(isHighlight).length, said = comments.length - marked;
    // short enough to sit beside "Show comments" without wrapping it: "3 + 2 highlights"
    n.textContent = !comments.length ? 'none yet' : !marked ? said + ' written' :
      (said ? said + ' + ' : '') + plural(marked, 'highlight');
  }

  function toast(msg){
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastT);
    toastT = setTimeout(function(){ toastEl.hidden = true; }, 4200);
  }

  function forDoc(d){ return comments.filter(function(c){ return c.file === d.file; }); }
  function layerEl(){ return main.querySelector('.cmt-layer'); }

  // A change goes to docs.comments.json through lowkey-doc --watch, and the
  // page shows the comments the reply carries, numbers and all. then(reply), if
  // given, runs before they are drawn.
  function send(op, then){
    cmtSaving++;
    return app.saveComments(op).then(function(reply){
      cmtSaving--;
      comments = reply.comments;
      if (then) then(reply);
      glideNotes(renderComments);
      return reply;
    }, function(err){
      cmtSaving--;
      throw err;
    });
  }

  // a page opened from its file has nowhere to save to: it says so before anyone types
  function canSave(){
    if (app.saveComments) return true;
    toast(READ_ONLY);
    return false;
  }

  // the day is enough beside a note; the time is in its tooltip
  function when(ts){
    var d = new Date(ts), far = Date.now() - d > 300 * 864e5;    // a year only once the day alone could be two
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: far ? 'numeric' : undefined });
  }

  /* --- text addressing --- */

  function flatten(root){
    var walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function(n){
        if (!n.nodeValue) return NodeFilter.FILTER_REJECT;
        for (var p = n.parentNode; p && p !== root; p = p.parentNode){
          var tag = (p.nodeName || '').toUpperCase();
          if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'SVG') return NodeFilter.FILTER_REJECT;
          if (p.classList && p.classList.contains('diagram-src')) return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var nodes = [], starts = [], text = '', n;
    while ((n = walk.nextNode())){ nodes.push(n); starts.push(text.length); text += n.nodeValue; }
    return { nodes: nodes, starts: starts, text: text };
  }

  function posOf(flat, node, off){
    if (node.nodeType !== 3){
      var kid = node.childNodes[off] || node.lastChild;
      while (kid && kid.nodeType !== 3) kid = kid.firstChild || kid.nextSibling;
      if (!kid) return -1;
      node = kid; off = 0;
    }
    var i = flat.nodes.indexOf(node);
    return i < 0 ? -1 : flat.starts[i] + off;
  }

  // Where a node is, in words: the headings around it, outermost first, as the
  // page numbers them - "5. Comments > 5.1 Storage".
  function trailAt(node){
    var steps = [];
    for (var p = node; p; p = p.parentNode){
      if (!p.classList || !p.classList.contains('sec')) continue;
      var head = p.querySelector(':scope > .sec-head');
      var num = head.querySelector('.sec-num').textContent;
      var text = head.querySelector('.sec-txt').textContent.replace(/\s+/g, ' ').trim();
      steps.unshift(num + (num.indexOf('.') < 0 ? '. ' : ' ') + text);
    }
    return steps.join(' > ');
  }

  function capture(){
    var s = window.getSelection();
    if (!s || s.isCollapsed || !s.rangeCount) return null;
    var body = main.querySelector('.doc');
    if (!body) return null;
    var r = s.getRangeAt(0);
    if (!body.contains(r.startContainer) || !body.contains(r.endContainer)) return null;
    var host = r.startContainer.nodeType === 3 ? r.startContainer.parentNode : r.startContainer;
    if (host.closest && host.closest('.diagram')) return null;
    var flat = flatten(body);
    var a = posOf(flat, r.startContainer, r.startOffset);
    var b = posOf(flat, r.endContainer, r.endOffset);
    if (a < 0 || b < 0 || b <= a) return null;
    var quote = flat.text.slice(a, b).trim();
    if (quote.length < 2 || quote.length > QUOTE_MAX) return null;
    a = flat.text.indexOf(quote, Math.max(0, a - 8));
    if (a < 0) return null;
    b = a + quote.length;
    var lines = r.getClientRects();
    return {
      file: byId[current].file,
      where: trailAt(r.startContainer),
      quote: quote,
      prefix: flat.text.slice(Math.max(0, a - 48), a),
      suffix: flat.text.slice(b, b + 48),
      first: lines[0], last: lines[lines.length - 1]
    };
  }

  // quote plus context first, then progressively looser fallbacks
  function locate(flat, c){
    var t = flat.text, at;
    if (c.prefix){
      at = t.indexOf(c.prefix + c.quote + (c.suffix || ''));
      if (at < 0) at = t.indexOf(c.prefix + c.quote);
      if (at >= 0) return [at + c.prefix.length, at + c.prefix.length + c.quote.length];
    }
    if (c.suffix){
      at = t.indexOf(c.quote + c.suffix);
      if (at >= 0) return [at, at + c.quote.length];
    }
    // reworded in place: the comment moves onto what now sits between its context,
    // a surer home than its old words found somewhere else
    if (c.prefix && c.suffix){
      var from = t.indexOf(c.prefix), to = from < 0 ? -1 : t.indexOf(c.suffix, from + c.prefix.length);
      var gap = to < 0 ? '' : t.slice(from + c.prefix.length, to), words = gap.trim();
      if (words && words.length <= QUOTE_MAX){
        at = from + c.prefix.length + gap.indexOf(words);
        return [at, at + words.length];
      }
    }
    at = t.indexOf(c.quote);
    return at >= 0 ? [at, at + c.quote.length] : null;
  }

  function paintRange(flat, from, to, c){
    var made = [];
    for (var i = flat.nodes.length - 1; i >= 0; i--){
      var node = flat.nodes[i], s = flat.starts[i], e = s + node.nodeValue.length;
      if (e <= from || s >= to) continue;
      var a = Math.max(from, s) - s, b = Math.min(to, e) - s;
      if (b < node.nodeValue.length) node.splitText(b);
      if (a > 0) node = node.splitText(a);
      var m = document.createElement('mark');
      m.className = isHighlight(c) ? 'cmt-hl bare' : 'cmt-hl';
      m.dataset.cmt = c.n;
      node.parentNode.insertBefore(m, node);
      m.appendChild(node);
      made.unshift(m);
    }
    // a highlight shows nothing in the margin until it is clicked, so its words are
    // the keyboard's only way to it; a comment has its note
    if (made[0] && isHighlight(c)){
      made[0].tabIndex = 0;
      made[0].setAttribute('role', 'button');
    }
    made.forEach(function(m){
      var box = m.closest('.table-wrap,.code-wrap');
      if (box) box.classList.add('has-cmt');
    });
    return made;
  }

  /* --- rendering --- */

  // Drawing the comments joins and splits the text nodes the changes are
  // painted on, so wherever it stopped they are painted again. typing: whether the
  // cursor was in the comment being written, from a caller that has already taken
  // the page apart.
  function renderComments(typing){
    drawComments(typing || isTyping());
    paintChanges();
  }

  function isTyping(){ return !!draft && draft.box.contains(document.activeElement); }

  function drawComments(typing){
    if (!CMT_ON) return;
    layout.classList.toggle('no-notes', !cmtOn);
    paintCount();
    var wrap = main.querySelector('.body-wrap'), body = main.querySelector('.doc'), layer = layerEl();
    if (!body || !layer) return;

    [].slice.call(body.querySelectorAll('mark.cmt-hl')).forEach(function(m){
      var p = m.parentNode;
      while (m.firstChild) p.insertBefore(m.firstChild, m);
      p.removeChild(m);
    });
    body.normalize();
    body.querySelectorAll('.has-cmt').forEach(function(b){ b.classList.remove('has-cmt'); });
    layer.textContent = '';
    var fold = wrap.querySelector('.cmt-fold');
    if (fold) fold.remove();
    if (!cmtOn) return place();

    // one being edited was deleted, by an agent resolving it say: what was typed
    // goes on as a new comment on the same words
    if (draft && draft.n !== 'new' && !comments.some(function(c){ return c.n === draft.n; })){
      draft.n = 'new';
      draft.was = '';
      toast('The comment you were editing has been deleted. Save to add it again.');
    }
    var list = forDoc(byId[current]);
    // the words of a comment being written are lit like any other's
    if (draft && draft.n === 'new' && draft.cap.file === byId[current].file){
      list = list.concat({ n: 'new', quote: draft.cap.quote, prefix: draft.cap.prefix, suffix: draft.cap.suffix, body: '' });
    }
    if (!list.length){ onId = null; return place(); }

    var flat = flatten(body);
    var found = [], lost = [];
    list.forEach(function(c){
      var at = locate(flat, c);
      if (at) found.push({ c: c, at: at });
      else if (c.n === 'new') layer.appendChild(noteFor(c, null));
      else lost.push(c);
    });
    // Painting splits text nodes, and a reading of the text taken before it
    // misses the pieces, so a range over words already painted would be
    // painted only in part: each range gets a fresh reading. The longest go
    // first, so where two overlap the shorter sits inside, where the pointer
    // finds it - a comment on one word of a highlighted sentence.
    found.sort(function(x, y){ return (y.at[1] - y.at[0]) - (x.at[1] - x.at[0]); });
    found.forEach(function(f){ f.marks = paintRange(flatten(body), f.at[0], f.at[1], f.c); });
    found.sort(function(x, y){ return x.at[0] - y.at[0]; });

    // Words gone from the document take their comment out of its sentence, not
    // out of the project: the file may be half saved, or on another branch.
    // Those comments lead the margin, under one line that folds.
    if (lost.length) wrap.insertBefore(goneBox(lost), body);
    // asked before any note is on the page: one hidden after that would fade out
    var off = found.map(function(f){ return away(f.marks[0]); });
    found.forEach(function(f, i){ layer.appendChild(noteFor(f.c, f.marks[0])).hidden = off[i]; });
    mountDraft(typing);
    setOn(onId);
  }

  // the day, then Edit and Delete for a comment, or Remove for a highlight;
  // name: say which one it is, where its number is not already beside it
  function cmtFoot(c, name){
    var foot = el('div', 'cmt-foot');
    var said = el('span', null, (name ? (isHighlight(c) ? 'Highlight ' : 'Comment ') + c.n + (c.at ? ', ' : '') : '') + (c.at ? when(c.at) : ''));
    if (c.at) said.title = new Date(c.at).toLocaleString();
    foot.appendChild(said);
    var acts = el('span', 'cmt-acts');
    foot.appendChild(acts);
    var act = function(text, run){
      var b = el('button', 'cmt-act', text);
      b.type = 'button';
      b.addEventListener('click', function(){ run(b); });
      acts.appendChild(b);
    };
    if (isHighlight(c)) act('Remove', function(){ unmark(c); });
    else {
      act('Edit', function(){ if (canSave()) write(c, null); });
      act('Delete', function(b){ armDelete(b, c); });
    }
    return foot;
  }

  // a comment in the margin; a highlight's shows only once it is clicked
  function noteFor(c, mark){
    var note = el('div', 'cmt-note' + (isHighlight(c) ? ' bare' : ''));
    note.dataset.cmt = c.n;
    note._mark = mark;
    if (c.n === 'new') return note;
    if (!isHighlight(c)){
      var text = el('div', 'cmt-text', c.body);
      text.tabIndex = 0;
      text.setAttribute('role', 'button');
      // a drag that selected some of its words is not a click on it
      text.addEventListener('click', function(){ if (window.getSelection().isCollapsed) toggleOn(String(c.n)); });
      text.addEventListener('keydown', function(e){
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        toggleOn(String(c.n));
      });
      note.appendChild(text);
    }
    note.appendChild(cmtFoot(c, true));
    return note;
  }

  // an endnote: the number leads, and divs only, as live update counts the
  // page's blocks (BLOCKS) to judge how much of it changed
  function goneEntry(c){
    var item = el('div', 'cmt-gone-item');
    item.dataset.cmt = c.n;
    var n = el('span', 'cmt-num', String(c.n));
    n.title = (isHighlight(c) ? 'Highlight ' : 'Comment ') + c.n;
    item.appendChild(n);
    item.appendChild(el('div', 'cmt-quote', c.quote));
    if (!isHighlight(c)) item.appendChild(el('div', 'cmt-text', c.body));
    item.appendChild(cmtFoot(c));
    return item;
  }

  // a line at the top of the margin, and under it, once opened, the comments as endnotes
  function goneBox(lost){
    var box = el('div', 'cmt-fold');
    var head = el('button', 'cmt-fold-head');
    var marked = lost.filter(isHighlight).length, said = lost.length - marked;
    head.type = 'button';
    head.appendChild(el('span', null, [said && plural(said, 'comment'), marked && plural(marked, 'highlight')].filter(Boolean).join(' and ') +
      ' on removed text'));
    head.insertAdjacentHTML('beforeend', FOLD);
    // one being edited is kept in sight
    if (draft && lost.some(function(c){ return c.n === draft.n; })) goneOpen = true;
    head.setAttribute('aria-expanded', goneOpen);
    var list = el('div', 'cmt-gone-list');
    list.hidden = !goneOpen;
    lost.forEach(function(c){ list.appendChild(goneEntry(c)); });
    box.appendChild(head);
    box.appendChild(list);
    head.addEventListener('click', function(){
      var go = motion.from(list);
      goneOpen = !goneOpen;
      keep('cmt-gone-open', goneOpen ? '1' : '');
      head.setAttribute('aria-expanded', goneOpen);
      list.hidden = !goneOpen;
      glideNotes(place);
      go();
    });
    return box;
  }

  // closed from the moment the reader closes it, though it is still folding
  function inShut(n){ return !!n.closest('.sec.shut,.api:not(.is-open) .api-body'); }
  // a comment shows only with its words
  function away(mark){ return !!mark && (inShut(mark) || !mark.offsetParent); }

  // Every note goes level with the line it is about. One that would cover the
  // note above it moves down until it is clear, and one that would cover a
  // diagram or a table that runs into the margin goes over or under it, whichever
  // is nearer. The one being read or written keeps its line, and those above it
  // move up instead, as long as there is somewhere to go.
  function place(){
    var wrap = main.querySelector('.body-wrap'), body = main.querySelector('.doc'), layer = layerEl();
    if (!wrap || !body || !layer) return;
    wrap.style.minHeight = '';
    wrap.classList.toggle('has-notes', cmtOn && !!(layer.children.length || wrap.querySelector('.cmt-fold')));
    if (!cmtOn) return;
    var fold = wrap.querySelector('.cmt-fold'), notes = [].slice.call(layer.children);
    if (!fold && !notes.length) return;

    var wr = wrap.getBoundingClientRect(), dr = body.getBoundingClientRect(), pad = getComputedStyle(body);
    var textR = dr.right - wr.left - parseFloat(pad.paddingRight);
    // the room the stylesheet keeps beside the text (--beside), shared out
    var room = wr.width - textR, gap = Math.min(NOTE_GAP, Math.max(20, room * .14));
    var x = textR + gap, w = Math.min(NOTE_W, room - gap - EDGE);
    var set = function(n){ n.style.left = Math.round(x) + 'px'; n.style.width = Math.floor(w) + 'px'; };

    notes.forEach(function(n){
      var gone = n.hidden && !n.getClientRects().length;     // and not still fading out
      n.hidden = away(n._mark);
      if (gone && !n.hidden) motion.fadeIn(n);
      set(n);
    });
    growDraft();
    // one on its way out is still there to measure, but takes no room
    notes = notes.filter(function(n){ return !n.hidden && !n.matches('.bare:not(.on)') && n.offsetHeight; });

    var lowest = 0;
    if (fold){
      set(fold);
      growDraft();
      var top = main.querySelector('.head h1').getBoundingClientRect().top - wr.top + 8;
      fold.style.top = Math.round(top) + 'px';
      lowest = top + fold.offsetHeight + NOTE_SPACE;
      // while its list opens or closes, as tall as it will be
      var folding = fold.querySelector('.is-folding');
      if (folding) lowest += (goneOpen ? folding.scrollHeight : 0) - folding.offsetHeight;
    }
    var boxes = [].filter.call(body.querySelectorAll('.diagram,.table-wrap,.code-wrap,img'), function(b){ return !inShut(b); })
      .map(function(b){ return b.getBoundingClientRect(); })
      .filter(function(b){ return b.height && b.right - wr.left > x - 8; })
      .map(function(b){ return [b.top - wr.top - 12, b.bottom - wr.top + 12]; });
    var clear = function(y, h, up){
      (up ? boxes.slice().reverse() : boxes).forEach(function(b){ if (y < b[1] && y + h > b[0]) y = up ? b[0] - h : b[1]; });
      return y;
    };
    var free = function(y, h, least){
      var under = clear(Math.max(y, least), h), over = clear(Math.max(y, least), h, true);
      return over >= least && y - over < under - y ? over : under;
    };
    var list = notes.map(function(n){
      var at = n._mark ? n._mark.getClientRects()[0] : dr;
      return { n: n, y: at.top - wr.top + 1, h: n.offsetHeight };
    }).sort(function(a, b){ return a.y - b.y; });
    var down = function(from, y){
      for (var i = from; i < list.length; i++){
        list[i].top = free(list[i].y, list[i].h, y);
        y = list[i].top + list[i].h + NOTE_SPACE;
      }
    };
    down(0, lowest);

    var k = -1;
    list.forEach(function(e, i){ if (e.n.matches('.writing') || (k < 0 && e.n.matches('.on'))) k = i; });
    if (k > 0){
      var keepAt = free(list[k].y, list[k].h, lowest), y = keepAt, tops = [];
      if (list[k].top > keepAt && keepAt >= lowest){
        for (var i = k - 1; i >= 0; i--){
          tops[i] = clear(Math.min(list[i].top, y - NOTE_SPACE - list[i].h), list[i].h, true);
          y = tops[i];
        }
        if (y >= lowest){
          tops.forEach(function(t, i){ list[i].top = t; });
          list[k].top = keepAt;
          down(k + 1, keepAt + list[k].h + NOTE_SPACE);
        }
      }
    }
    var foot = 0;
    list.forEach(function(e){
      e.n.style.top = Math.round(e.top) + 'px';
      foot = Math.max(foot, e.top + e.h + NOTE_SPACE);
    });
    // a long comment on the last lines of a short document makes the page longer
    if (foot > wr.height) wrap.style.minHeight = Math.ceil(foot) + 'px';
  }

  // What the reader does to one note moves the others. Around such a change each
  // goes from where it was to its new place, and one that was not there fades in.
  // They are known by number, since drawing the comments makes every note anew.
  function glideNotes(change){
    var id = current, was = {}, top = layerEl().getBoundingClientRect().top;
    var each = function(run){
      main.querySelectorAll('.cmt-note,.cmt-gone-item').forEach(function(n){ if (n.getClientRects().length) run(n); });
    };
    each(function(n){ was[n.dataset.cmt] = { top: n.getBoundingClientRect().top - top, on: n.matches('.on') }; });
    change();
    if (current !== id) return;
    top = layerEl().getBoundingClientRect().top;
    each(function(n){
      // one just saved was there while it was written
      var at = was[n.dataset.cmt] || (n.dataset.cmt === onId && was['new']);
      if (at){
        motion.glide(n, null, top + at.top);
        if (n.matches('.on') && !at.on) motion.fadeIn(n.querySelector('.cmt-foot'));
      } else if (n.matches('.cmt-note')) motion.fadeIn(n);
    });
  }

  function schedulePlace(){
    if (placeTick) return;
    placeTick = true;
    requestAnimationFrame(function(){ placeTick = false; place(); });
  }

  function watch(){
    if (!ro) return;
    ro.disconnect();
    // the text as well: under a short document the page stays a screen tall
    main.querySelectorAll('.body-wrap,.doc').forEach(function(n){ ro.observe(n); });
  }

  // the comment being read: its words stay lit, and its number, Edit and Delete show
  function setOn(id){
    onId = id !== null && layerEl().querySelector('.cmt-note[data-cmt="' + id + '"]') ? id : null;
    id = onId;
    layerEl().querySelectorAll('.cmt-note').forEach(function(n){
      var on = n.dataset.cmt === id, text = n.querySelector('.cmt-text');
      n.classList.toggle('on', on);
      if (text) text.setAttribute('aria-expanded', on);
    });
    var writing = draft && String(draft.n);
    main.querySelectorAll('mark.cmt-hl').forEach(function(m){
      m.classList.toggle('on', m.dataset.cmt === id || m.dataset.cmt === writing);
      if (m.hasAttribute('role')) m.setAttribute('aria-expanded', m.dataset.cmt === id);
    });
    place();
  }
  function toggleOn(id){
    glideNotes(function(){
      dropIdle();
      setOn(onId === id ? null : id);
      if (onId) goTo(layerEl().querySelector('.cmt-note.on'), 'nearest');
    });
    slide(!!onId);
  }
  // on a phone, to the comments' column or back to the text; elsewhere both are in view
  function slide(toNotes){
    var m = document.querySelector('.main');
    m.scrollLeft = toNotes ? m.scrollWidth : 0;
  }
  // back to the comment once its editor has gone, for whoever is on the keyboard
  function focusNote(id){
    var t = main.querySelector('.cmt-note[data-cmt="' + id + '"] .cmt-text') ||
      main.querySelector('.cmt-gone-item[data-cmt="' + id + '"] .cmt-act');
    if (t) t.focus({ preventScroll: true });
  }

  // a note and the words it is about are one comment seen twice: the pointer on
  // either lights the words, so the link between the two is never a guess
  var hotId = null;
  function hot(id){
    if (id === hotId) return;
    hotId = id;
    main.querySelectorAll('mark.cmt-hl').forEach(function(m){ m.classList.toggle('hot', !!id && m.dataset.cmt === id); });
  }

  function marksOf(n){ return [].slice.call(main.querySelectorAll('mark.cmt-hl[data-cmt="' + n + '"]')); }
  // the wash of words just marked comes in, and nobody else's
  function washIn(n){ marksOf(n).forEach(function(m){ m.classList.add('fresh'); }); }

  /* --- the bar over a selection, and writing --- */

  function showAdd(cap){
    addBtn.hidden = false;
    var w = addBtn.offsetWidth, h = addBtn.offsetHeight;
    var left = Math.min(Math.max(8, (cap.first.left + cap.first.right - w) / 2), innerWidth - w - 8);
    var top = cap.first.top - h - 6;
    if (top < 64) top = Math.min(cap.last.bottom + 6, innerHeight - h - 8);
    addBtn.style.left = Math.round(left) + 'px';
    addBtn.style.top = Math.round(top) + 'px';
  }
  function hideAdd(){ if (addBtn) addBtn.hidden = true; }

  function draftText(){ return draft ? draft.box.querySelector('textarea') : null; }

  // A comment is written where it will be read: in its note, or for one on
  // removed text, in its entry. c is the comment edited, cap the words a new one
  // is about. What is typed is never thrown away for a click somewhere else.
  function write(c, cap){
    dropIdle();
    if (draft){
      showDraft();
      toast('Save or cancel the comment you are writing first.');
      return;
    }
    var box = el('div', 'cmt-edit'), ta = document.createElement('textarea');
    ta.placeholder = 'Comment';
    ta.setAttribute('aria-label', 'Comment');
    ta.value = c ? c.body : '';
    box.appendChild(ta);
    var foot = el('div', 'cmt-foot');
    foot.appendChild(el('span'));
    var cancel = el('button', 'cmt-act', 'Cancel'), save = el('button', 'cmt-act go', 'Save');
    cancel.type = save.type = 'button';
    foot.appendChild(cancel);
    foot.appendChild(save);
    box.appendChild(foot);
    draft = { n: c ? c.n : 'new', cap: c || cap, was: ta.value, box: box };

    cancel.addEventListener('click', cancelDraft);
    // a save that fails leaves the note open, with what was typed in it
    save.addEventListener('click', function(){
      var text = ta.value.trim();
      if (!text) { ta.focus(); return; }
      save.disabled = true;
      var n = draft.n, at = draft.cap;
      send(n !== 'new' ? { op: 'edit', n: n, body: text } : { op: 'add', comment: {
        file: at.file, where: at.where, quote: at.quote, prefix: at.prefix, suffix: at.suffix, body: text
      } }, function(reply){
        draft = null;
        onId = String(n === 'new' ? reply.n : n);
      }).then(function(reply){ focusNote(n === 'new' ? reply.n : n); }, function(err){
        save.disabled = false;
        toast('Comment not saved: ' + (err && err.message || err));
      });
    });
    ta.addEventListener('input', place);
    ta.addEventListener('keydown', function(e){
      // Shift makes a new line; an Enter that picks a word in an input method is the method's
      if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
      e.preventDefault();
      save.click();
    });

    onId = null;
    glideNotes(function(){
      if (c){ mountDraft(true); setOn(null); }
      else {
        renderComments();
        window.getSelection().removeAllRanges();
      }
      ta.focus({ preventScroll: true });
      ta.setSelectionRange(ta.value.length, ta.value.length);
      goTo(box, 'nearest');
    });
    // the note of a new one is new too, and has faded in with the box in it
    if (c) motion.fadeIn(box); else washIn('new');
    slide(true);
  }

  // put the editor in the note it belongs to, whenever the notes are drawn again:
  // the page can be updated under someone who is typing
  function mountDraft(focus){
    if (!draft) return;
    var host = main.querySelector('.cmt-note[data-cmt="' + draft.n + '"],.cmt-gone-item[data-cmt="' + draft.n + '"]');
    if (!host) return;
    host.classList.add('writing');
    host.appendChild(draft.box);
    if (focus) draftText().focus({ preventScroll: true });
  }

  // as tall as its words, once it has the width it is read at
  function growDraft(){
    var ta = draftText();
    if (!ta || !ta.offsetWidth) return;
    ta.style.height = '';
    ta.style.height = ta.scrollHeight + 2 + 'px';
  }

  function endDraft(){
    if (!draft) return;
    var n = draft.n;
    draft = null;
    onId = n === 'new' ? null : String(n);
    glideNotes(renderComments);
    if (n !== 'new') focusNote(n); else slide(false);
  }
  // given up: a new one fades out first, its words' wash with it
  function cancelDraft(){
    var d = draft, note = d.n === 'new' && d.box.closest('.cmt-note');
    if (!note) return endDraft();
    motion.fadeOut([note].concat(marksOf('new'))).then(function(){ if (draft === d) endDraft(); });
  }

  // The one being written can be out of sight: on another document, in a section
  // folded since, or under the folded line of those on removed text.
  function showDraft(){
    var home = docs.filter(function(d){ return d.file === draft.cap.file; })[0];
    if (home && home.id !== current){
      addEventListener('hashchange', showDraft, { once: true });
      return go(home.id);
    }
    // its document is gone: it waits at the top of this one
    if (!home){
      draft.n = 'new';
      draft.cap = Object.assign({}, draft.cap, { file: byId[current].file });
      renderComments();
    }
    if (!draft.box.isConnected || draft.box.closest('.cmt-gone-list[hidden]')) renderComments();
    var note = draft.box.closest('.cmt-note');
    if (note && note._mark) unfoldTo(note._mark);
    place();
    goTo(draft.box, 'center');
    slide(true);
    draftText().focus({ preventScroll: true });
  }
  // nothing typed, nothing to keep
  function dropIdle(){ if (draft && draftText().value.trim() === draft.was.trim() && !draft.box.querySelector('.go').disabled) endDraft(); }

  // nothing written to keep, so it is saved at once
  function saveMark(cap){
    send({ op: 'add', comment: {
      kind: 'highlight', file: cap.file, where: cap.where, quote: cap.quote, prefix: cap.prefix, suffix: cap.suffix
    } }).then(function(reply){
      washIn(reply.n);
      var s = window.getSelection();
      if (s) s.removeAllRanges();
    }, function(err){
      toast('Highlight not saved: ' + (err && err.message || err));
    });
  }

  // What is removed fades out before it goes, and comes back if it could not be
  function takeOut(c, sorry){
    var bits = [].slice.call(main.querySelectorAll('[data-cmt="' + c.n + '"]'));
    if (bits.some(function(b){ return b.matches('.going'); })) return;
    motion.fadeOut(bits).then(function(){ return send({ op: 'remove', n: c.n }); }).catch(function(err){
      bits.forEach(function(b){ b.classList.remove('going'); });
      toast(sorry + ': ' + (err && err.message || err));
    });
  }

  // one tap, unlike Delete: a highlight is quicker to make again than to confirm
  function unmark(c){ if (canSave()) takeOut(c, 'Highlight not removed'); }

  // two taps rather than a blocking confirm dialog
  function armDelete(btn, c){
    if (!canSave()) return;
    if (btn.dataset.armed) return takeOut(c, 'Comment not deleted');
    btn.dataset.armed = '1';
    btn.textContent = 'Sure?';
    setTimeout(function(){
      if (!btn.isConnected) return;
      delete btn.dataset.armed;
      btn.textContent = 'Delete';
    }, 3000);
  }

  /* --- wiring --- */

  function near(e, s){ var t = e.target; return t && t.closest ? t.closest(s) : null; }

  if (CMT_ON){
    document.addEventListener('mouseup', function(e){
      if (near(e, '#cmt-add') || near(e, '.cmt-layer,.cmt-fold')) return;
      setTimeout(function(){
        if (!cmtOn) return;
        var cap = capture();
        if (!cap){ hideAdd(); return; }
        pending = cap;
        showAdd(cap);
      }, 0);
    });

    document.addEventListener('mousedown', function(e){
      if (!near(e, '#cmt-add')) hideAdd();
    });

    addBtn.addEventListener('click', function(e){
      var b = near(e, 'button');
      if (!b || !pending) return;
      hideAdd();
      if (!canSave()) return;
      if (b.dataset.kind === 'highlight') saveMark(pending);
      else write(null, pending);
    });

    document.addEventListener('mouseover', function(e){
      var t = near(e, 'mark.cmt-hl,.cmt-note');
      hot(t ? t.dataset.cmt : null);
    });

    // A click on the words opens their comment, and does nothing else: not the fold
    // of the heading they are in, and not their link where the comment is not on
    // show - a second click follows that. Taken on the way down, before those.
    document.addEventListener('click', function(e){
      var m = near(e, 'mark.cmt-hl');
      if (!m || m.dataset.cmt === 'new' || e.metaKey || e.ctrlKey || e.shiftKey) return;
      // the end of a drag that selected text is the selection's, not the mark's
      if (!window.getSelection().isCollapsed) return;
      var only = m.matches('.bare') || phone();
      if (m.closest('a[href]') && (!only || onId === m.dataset.cmt)) return;
      e.preventDefault();
      e.stopPropagation();
      toggleOn(m.dataset.cmt);
    }, true);
    document.addEventListener('keydown', function(e){
      if ((e.key !== 'Enter' && e.key !== ' ') || !e.target.matches || !e.target.matches('mark.cmt-hl')) return;
      e.preventDefault();
      toggleOn(e.target.dataset.cmt);
    });

    // and a click on the rest of the page closes it
    document.addEventListener('click', function(e){
      if (!e.target.isConnected || near(e, '.cmt-layer,.cmt-fold,#cmt-add')) return;
      if (near(e, 'mark.cmt-hl') || !window.getSelection().isCollapsed) return;
      dropIdle();
      if (onId !== null) glideNotes(function(){ setOn(null); });
      slide(false);
    });

    document.addEventListener('keydown', function(e){
      if (e.key !== 'Escape' || box.classList.contains('on')) return;
      if (draft && draft.box.contains(e.target)) cancelDraft();
      else if (!addBtn.hidden) hideAdd();
      else if (onId !== null && e.target !== search) glideNotes(function(){ setOn(null); });
      else return;
      e.stopImmediatePropagation();
    }, true);

    document.getElementById('cmt-tog').addEventListener('click', function(){
      cmtOn = !cmtOn;
      keep('cmt-off', cmtOn ? '' : '1');
      this.setAttribute('aria-checked', cmtOn);
      hideAdd();
      settle(function(){
        var bits = '.cmt-note,.cmt-fold,mark.cmt-hl';
        if (cmtOn){
          renderComments();
          main.querySelectorAll(bits).forEach(function(n){ if (n.matches('mark')) n.classList.add('fresh'); else motion.fadeIn(n); });
        } else {
          layout.classList.add('no-notes');
          motion.fadeOut([].slice.call(main.querySelectorAll(bits))).then(renderComments);
        }
      });
    });
    document.getElementById('cmt-tog').setAttribute('aria-checked', cmtOn);
    // once live.mjs, further down the page, has given it app.saveComments
    addEventListener('DOMContentLoaded', moveOldComments);
  }

  addEventListener('resize', schedulePlace);
  // placed before the frame is painted, so they do not trail text that is moving
  if (typeof ResizeObserver !== 'undefined') ro = new ResizeObserver(place);

  /* Comments used to be kept in the reader's browser. The page served by
     lowkey-doc --watch moves any still there into the project, oldest first,
     so their numbers follow the order they were written in. The project never
     takes one it already has, so two tabs moving the same comment, or a visit
     whose reply never came, cannot add it twice. Any that cannot be moved, on
     a document since removed say, stay in the browser. */
  function moveOldComments(){
    if (!app.saveComments) return;
    var old;
    try { old = JSON.parse(recall('comments')); } catch (e) { return; }
    var list = (Array.isArray(old) ? old : (old && old.comments) || [])
      .filter(function(c){ return c && c.doc && c.quote && c.body; })
      .sort(function(a, b){ return (a.created || 0) - (b.created || 0); });
    var left = [];
    (function step(i){
      if (i === list.length){
        if (left.length) keep('comments', JSON.stringify({ version: 1, comments: left }));
        else forget('comments');
        return;
      }
      var c = list[i], d = byId[c.doc];
      if (!d){ left.push(c); return step(i + 1); }
      var add = { file: d.file, where: oldWhere(d, c.section), quote: c.quote,
                  prefix: c.prefix || '', suffix: c.suffix || '', body: c.body };
      send({ op: 'add', comment: add }).then(function(){ step(i + 1); }, function(){ left.push(c); step(i + 1); });
    })(0);
  }

  // an old comment kept the id of the heading above it; its trail is read off
  // a copy of the document that is never shown
  function oldWhere(d, id){
    if (!id) return '';
    var t = document.createElement('template');
    t.innerHTML = d.html;
    var sec = t.content.querySelector('[data-sec="' + CSS.escape(id) + '"]');
    return sec ? trailAt(sec) : '';
  }

  /* ---------------- live update ---------------- */
  // Only the page served by lowkey-doc --watch calls this; one opened from disk
  // never does. New documents replace old ones one by one: the sidebar is
  // rebuilt only if something it shows moved, and the document being read is
  // patched rather than opened again - same place on the page, same folds, same
  // comments, and a diagram whose source did not change is carried over as
  // drawn instead of being laid out again. What did change is marked.

  var BLOCKS = 'p,li,h1,h2,h3,h4,h5,h6,pre,table,blockquote,figure,img,hr';
  var MARK_SHARE = .5;       // past half the page changed, marking all of it says nothing
  var TOP_EDGE = 78;         // below the sticky top bar
  var hold = null;

  function applyUpdate(next, marks, notes, was){
    var old = byId, before = docs;
    // while this page is saving a review, its own marks are the newest there
    // are; while it is saving a comment, the reply brings the newest comments
    if (marks && !rvSaving){
      reviews = marks;
      oldWords = was || {};
    }
    var notesMoved = !!notes && !cmtSaving && JSON.stringify(notes) !== JSON.stringify(comments);
    if (notesMoved) comments = notes;
    var navOf = function(list){
      return JSON.stringify(list.map(function(d){ return [d.id, d.title, d.badge, d.group, d.file, d.sections]; }));
    };
    var navMoved = navOf(before) !== navOf(next);

    docs = next;
    byId = {};
    docs.forEach(function(d){ byId[d.id] = d; });
    var changed = docs.filter(function(d){
      return !old[d.id] || JSON.stringify(old[d.id]) !== JSON.stringify(d);
    }).map(function(d){ return d.id; });
    var removed = before.filter(function(d){ return !byId[d.id]; }).map(function(d){ return d.id; });

    // other documents are built again when next opened; when the order or a
    // title moved, their previous / next links are stale too
    Object.keys(cache).forEach(function(id){
      if (id !== current && (navMoved || !byId[id] || changed.indexOf(id) >= 0)) delete cache[id];
    });
    if (navMoved) rebuildNav();

    var r = { changed: changed, removed: removed, current: current, count: 0, first: null };
    if (!byId[current]){
      // a rename is one document gone and one arrived: follow it
      var added = changed.filter(function(id){ return !old[id]; });
      var to = removed.length === 1 && added.length === 1 ? added[0] : docs[0].id;
      // a comment being written goes with its document
      if (draft && added.length === 1 && old[removed[0]] && draft.cap.file === old[removed[0]].file){
        draft.cap = Object.assign({}, draft.cap, { file: byId[to].file });
      }
      delete cache[current];
      current = null;
      history.replaceState(null, '', '#/' + to);
      show(to);
      r.current = to;
      r.moved = true;
      return r;
    }
    if (navMoved || changed.indexOf(current) >= 0) patch(old[current], byId[current], r);
    else {
      paintReviews();
      if (notesMoved) renderComments();
    }
    return r;
  }

  function rebuildNav(){
    var top = nav.scrollTop, open = {};
    nav.querySelectorAll('.item').forEach(function(n){ open[n.dataset.doc] = n.classList.contains('open'); });
    nav.textContent = '';
    buildNav();
    nav.querySelectorAll('.item').forEach(function(n){
      n.classList.toggle('active', n.dataset.doc === current);
      var was = open[n.dataset.doc];    // undefined: a document just added
      n.classList.toggle('open', was === undefined ? n.dataset.doc === current : was);
    });
    if (search && search.value) search.dispatchEvent(new Event('input'));
    paintReviews();
    nav.scrollTop = top;
  }

  function patch(was, d, r){
    var from = main.querySelector('.body-wrap');
    var at = anchorPoint();
    delete cache[d.id];
    var to = bodyFor(d);
    var marks = changedBlocks(was, d, to);
    carryDiagrams(from, to);
    var typing = isTyping();

    main.textContent = '';
    main.appendChild(to);
    heads = [].slice.call(main.querySelectorAll('h1[id],h2[id]'));
    barTitle.textContent = d.title;
    document.title = d.title + ' — ' + CFG.title;
    restoreFolds(main);
    if (window.__diagrams) window.__diagrams.drawAll(main);
    renderComments(typing);
    paintReviews();
    watch();
    keepPlace(at);

    r.count = marks.length;
    r.first = marks[0] || null;
    if (marks.length <= Math.max(3, MARK_SHARE * to.querySelectorAll(BLOCKS).length)){
      marks.forEach(function(m){ m.classList.add('dc-changed'); });
    }
    requestAnimationFrame(sync);
  }

  // Blocks of the new copy that were not in the old one, compared as markup
  // before anything (diagrams, comments) is drawn into either. Only the
  // innermost is kept: an edited list item marks the item, not the list.
  function changedBlocks(was, d, holder){
    var out = [];
    var head = holder.querySelector('.head');
    if (was.title !== d.title) out.push(head.querySelector('h1'));
    if (was.subtitle !== d.subtitle && head.querySelector('.lede')) out.push(head.querySelector('.lede'));

    var body = holder.querySelector('.doc');
    var t = document.createElement('template');
    t.innerHTML = was.html;
    var left = {};
    [].slice.call(t.content.querySelectorAll(BLOCKS)).forEach(function(n){
      left[n.outerHTML] = (left[n.outerHTML] || 0) + 1;
    });
    var hits = [].slice.call(body.querySelectorAll(BLOCKS)).filter(function(n){
      if (!left[n.outerHTML]) return true;
      left[n.outerHTML]--;
      return false;
    }).filter(function(n){
      // a diagram's source is hidden; the diagram itself is what changed
      return n.tagName === 'FIGURE' || !n.closest('figure');
    });
    var outer = new Set();
    hits.forEach(function(n){
      for (var p = n.parentNode; p && p !== body; p = p.parentNode) outer.add(p);
    });
    return out.concat(hits.filter(function(n){ return !outer.has(n); }));
  }

  function srcOf(fig){
    var s = fig.querySelector('.diagram-src');
    return s ? s.textContent : '';
  }

  function carryDiagrams(from, to){
    if (!from) return;
    var olds = [].slice.call(from.querySelectorAll('figure[data-diagram]'));
    var pool = {}, used = new Set(), fresh = [];
    olds.forEach(function(f){ (pool[srcOf(f)] = pool[srcOf(f)] || []).push(f); });
    [].slice.call(to.querySelectorAll('figure[data-diagram]')).forEach(function(f){
      var same = pool[srcOf(f)];
      if (!same || !same.length) return fresh.push(f);
      var o = same.shift();
      used.add(o);
      f.parentNode.replaceChild(o, f);
    });

    // Edited diagrams, when they line up one for one with the ones they
    // replace: the old drawing stays up, faded, until the new one is ready -
    // no collapse and regrow under the reader - and an entity opened from the
    // page stays open.
    var stale = olds.filter(function(f){ return !used.has(f); });
    if (stale.length !== fresh.length) return;
    fresh.forEach(function(f, i){
      var o = stale[i];
      if (o._open) f._open = o._open;
      var out = f.querySelector('.diagram-out'), prev = o.querySelector('.diagram-out');
      if (!out || !prev || !prev.firstChild) return;
      while (prev.firstChild) out.appendChild(prev.firstChild);
      f.classList.add('dc-redraw');
      if (typeof MutationObserver === 'undefined') return;
      new MutationObserver(function(_, mo){
        f.classList.remove('dc-redraw');
        mo.disconnect();
      }).observe(out, { childList: true });
    });
  }

  // What the reader is looking at: the first visible block under the top bar,
  // remembered by its text so the same block can be found in the new copy,
  // plus the heading of its section in case that block is the one edited.
  function blockKey(n){
    return n.tagName + '\n' + (n.tagName === 'FIGURE' ? srcOf(n) : n.textContent);
  }

  function anchorPoint(){
    var body = main.querySelector('.doc');
    if (!body || scrollY < 4) return null;
    var list = [].slice.call(body.querySelectorAll(BLOCKS));
    for (var i = 0; i < list.length; i++){
      if (!list[i].offsetParent || list[i].getBoundingClientRect().bottom <= TOP_EDGE) continue;
      var pick = list[i];
      for (var j = i + 1; j < list.length && pick.contains(list[j]); j++){
        if (list[j].offsetParent && list[j].getBoundingClientRect().bottom > TOP_EDGE) pick = list[j];
      }
      var key = blockKey(pick), nth = 0;
      for (var k = 0; list[k] !== pick; k++) if (list[k].tagName === pick.tagName && blockKey(list[k]) === key) nth++;
      var sec = pick.closest('.sec');
      var h = sec && document.getElementById(sec.dataset.sec);
      return {
        key: key, tag: pick.tagName, nth: nth, top: pick.getBoundingClientRect().top,
        head: h ? h.id : null, headTop: h ? h.getBoundingClientRect().top : 0
      };
    }
    return null;
  }

  function findAnchor(at){
    var list = main.querySelectorAll('.doc ' + BLOCKS.split(',').join(',.doc '));
    for (var i = 0, n = 0; i < list.length; i++){
      if (list[i].tagName !== at.tag || blockKey(list[i]) !== at.key) continue;
      if (n++ !== at.nth) continue;
      if (list[i].offsetParent) return { el: list[i], top: at.top };
      break;
    }
    var h = at.head && document.getElementById(at.head);
    return h && main.contains(h) && h.offsetParent ? { el: h, top: at.headTop } : null;
  }

  // Put that block back where it was, and keep it there while edited diagrams
  // finish drawing and change the height of what is above it - until the reader
  // scrolls, clicks or types, which means they have moved on.
  function keepPlace(at){
    if (hold) hold.stop();
    if (!at) return;
    var target = findAnchor(at);
    if (!target) return;
    var until = Date.now() + 4000, stopped = false;
    var kinds = ['wheel', 'touchstart', 'keydown', 'mousedown'];
    var stop = function(){
      stopped = true;
      kinds.forEach(function(k){ removeEventListener(k, stop, true); });
      hold = null;
    };
    kinds.forEach(function(k){ addEventListener(k, stop, true); });
    hold = { stop: stop };
    (function align(){
      if (stopped) return;
      if (Date.now() > until || !target.el.isConnected) return stop();
      var drift = target.el.getBoundingClientRect().top - target.top;
      if (Math.abs(drift) >= 1) window.scrollBy(0, drift);
      requestAnimationFrame(align);
    })();
  }

  function bring(n){
    if (!n || !n.isConnected) return;
    if (hold) hold.stop();
    unfoldTo(n);
    goTo(n, 'center');
    n.classList.remove('dc-changed');
    void n.offsetWidth;
    n.classList.add('dc-changed');
  }

  /* ---------------- settings ---------------- */

  var side = document.querySelector('.side');
  var docsPage = document.getElementById('side-docs');
  var setBox = document.getElementById('settings');
  var setBtn = document.getElementById('settings-btn');
  var setMargins = document.getElementById('set-margins');
  var setMarginIn = document.getElementById('set-margin');
  var setRuler = document.getElementById('set-ruler');
  var setPx = document.getElementById('set-margin-px');
  var setPxNarrow = document.getElementById('set-margin-ro');
  var setMarginAuto = document.getElementById('set-margin-auto');
  var MIN = Number(setMarginIn.min), MAX = Number(setMarginIn.max);
  var setStatus = document.getElementById('settings-status');
  var setNote = document.getElementById('set-note');
  var guide = document.getElementById('mguide');
  var settings = { margin: CFG.margin == null ? null : CFG.margin };
  var saveTimer = 0, saved = JSON.stringify(settings);
  var setOpen = false, borrowed = false, back = null, navTop = 0;

  function applyMargin(px){
    root.style.setProperty('--margin', (px == null ? CFG.marginAuto : px) + 'px');
    schedulePlace();
  }

  function textEdges(){
    var col = main.querySelector('.doc') || main.querySelector('.head') || main.querySelector('.empty');
    if (!col) return null;
    var r = col.getBoundingClientRect(), cs = getComputedStyle(col);
    if (!r.width) return null;
    var a = main.getBoundingClientRect();
    return { area: a.left, areaRight: a.right,
      left: r.left + (parseFloat(cs.paddingLeft) || 0), right: r.right - (parseFloat(cs.paddingRight) || 0) };
  }
  function clampPx(px){ return Math.max(MIN, Math.min(MAX, px)); }

  function showSettings(){
    var auto = settings.margin == null;
    var px = auto ? CFG.marginAuto : settings.margin;
    var said = px + ' pixels' + (auto ? ', automatic' : '');
    setMarginIn.value = px;
    setRuler.style.setProperty('--p', (clampPx(px) - MIN) / (MAX - MIN));
    setRuler.classList.toggle('fixed', !auto);
    setMarginIn.setAttribute('aria-valuetext', said);
    setPx.textContent = px + ' px';
    setPx.classList.toggle('auto', auto);
    setPxNarrow.textContent = auto ? 'Automatic' : px + ' px';
    setMarginAuto.setAttribute('aria-checked', auto ? 'true' : 'false');
    drawGuide();
  }

  function setMargin(px){
    root.classList.remove('settling');      // a drag keeps up with the pointer
    if (px === settings.margin) return showSettings();
    settings.margin = px;
    changed();
  }

  var GAP = 4, SHORTEST = 32, ACROSS = '.diagram,.table-wrap';
  var guideHover = false, onGuide = false, dragEdge = '', segs = [];
  var guideMeasure = guide.querySelector('b'), guideN = document.getElementById('mguide-n');

  function openRuns(x, h){
    var cuts = bar.classList.contains('show') ? [[0, bar.getBoundingClientRect().bottom + 6]] : [];
    [].forEach.call(main.querySelectorAll(ACROSS), function(el){
      var r = el.getBoundingClientRect();
      if (r.left < x && r.right > x && r.bottom > 0 && r.top < h) cuts.push([r.top - 10, r.bottom + 10]);
    });
    cuts.sort(function(a, b){ return a[0] - b[0]; });
    var runs = [], y = 0;
    cuts.forEach(function(c){ if (c[0] > y) runs.push([y, c[0]]); y = Math.max(y, c[1]); });
    if (y < h) runs.push([y, h]);
    return runs.filter(function(r){ return r[1] - r[0] >= SHORTEST; });
  }
  function longest(runs){ return runs.reduce(function(a, b){ return b[1] - b[0] > a[1] - a[0] ? b : a; }, [0, 0]); }
  function drawGuide(){
    // closed, they still go with the text while they fade out
    var t = (setOpen || guide.getClientRects().length) && textEdges();
    guide.hidden = !setOpen || !t;
    if (!t) return;
    var a = document.activeElement;
    var hot = guideHover || onGuide || !!dragEdge || (setMargins.contains(a) && a.matches(':focus-visible'));
    guide.classList.toggle('hot', hot);
    var h = innerHeight, n = 0, lx = Math.round(t.left) - GAP - 1, rx = Math.round(t.right) + GAP;
    var left = openRuns(lx, h), right = openRuns(rx, h), run = longest(left);
    // with the comments' margin beside it the text is not in the middle, and a
    // drag of its right edge would throw the left one as far in: the left one drags
    var even = Math.abs((t.areaRight - t.right) - (t.left - t.area)) < 4;
    [['l', lx, left, run], ['r', rx, right, longest(right)]].forEach(function(g){
      g[2].forEach(function(r){
        var i = segs[n++] || (segs[n - 1] = guide.insertBefore(document.createElement('i'), guideMeasure));
        i.setAttribute('data-edge', g[0]);
        i.className = g[0] === 'r' && !even ? 'still' : r === g[3] ? 'grip' : '';
        i.style.cssText = 'left:' + g[1] + 'px;top:' + r[0] + 'px;height:' + (r[1] - r[0]) + 'px';
      });
    });
    for (var k = n; k < segs.length; k++) segs[k].style.cssText = 'display:none';
    guideMeasure.style.cssText = !run[1] ? 'display:none'
      : 'left:' + t.area + 'px;width:' + (lx - t.area) + 'px;top:' + Math.round((run[0] + run[1]) / 2) + 'px';
    guideN.textContent = Math.round(t.left - t.area) + ' px';
  }
  var guideFrame = 0;
  function redrawGuide(){
    if (!setOpen || guideFrame) return;
    guideFrame = requestAnimationFrame(function(){ guideFrame = 0; drawGuide(); });
  }
  // on every frame, for as long as the sidebar or the margins are moving the text
  var root = document.documentElement, following = 0;
  function follow(){
    cancelAnimationFrame(following);
    drawGuide();
    if (!motion.calm() && layout.getAnimations().concat(root.getAnimations()).length) following = requestAnimationFrame(follow);
    else root.classList.remove('settling');
  }
  // a switch that changes the margins: the text moves to its new ones
  function settle(change){
    if (!motion.calm()) root.classList.add('settling');
    change();
    follow();
  }
  addEventListener('scroll', redrawGuide, { passive: true });
  bar.addEventListener('transitionend', redrawGuide);
  setMargins.addEventListener('pointerenter', function(){ guideHover = true; drawGuide(); });
  setMargins.addEventListener('pointerleave', function(){ guideHover = false; drawGuide(); });
  setMargins.addEventListener('focusin', drawGuide);
  setMargins.addEventListener('focusout', function(){ setTimeout(drawGuide); });
  guide.addEventListener('pointerover', function(e){ if (e.target.tagName === 'I'){ onGuide = true; drawGuide(); } });
  guide.addEventListener('pointerout', function(e){ if (e.target.tagName === 'I'){ onGuide = false; drawGuide(); } });
  guide.addEventListener('pointerdown', function(e){
    var edge = e.target.getAttribute('data-edge');
    if (!edge || e.button !== 0) return;
    e.preventDefault();
    dragEdge = edge;
    root.classList.add('mg-drag');
    drawGuide();
  });
  addEventListener('pointermove', function(e){
    if (!dragEdge) return;
    var t = textEdges();
    if (!t) return;
    var px = dragEdge === 'l' ? e.clientX + GAP - t.area : t.areaRight - e.clientX + GAP;
    px = clampPx(Math.round(px / 4) * 4);
    if (px !== settings.margin) setMargin(px);
  });
  function endDrag(){
    if (!dragEdge) return;
    dragEdge = '';
    root.classList.remove('mg-drag');
    drawGuide();
  }
  addEventListener('pointerup', endDrag);
  addEventListener('pointercancel', endDrag);
  addEventListener('resize', redrawGuide);

  /* The theme is the reader's own, like the comments switch: kept in this
     browser, never written to the project. The project's (CFG.theme) is what
     a reader sees until they pick; the page's head has already put their pick
     on the root before the first frame, so here it only has to be shown. */
  var THEMES = ['light', 'dark', 'system'];
  var setTheme = document.getElementById('set-theme');
  var setThemeVal = document.getElementById('set-theme-val');
  var themeBtns = [].slice.call(setTheme.querySelectorAll('[data-pick]'));
  var lightOs = window.matchMedia ? matchMedia('(prefers-color-scheme: light)') : null;

  function themePicked(){ var t = recall('theme'); return THEMES.indexOf(t) >= 0 ? t : null; }
  function themeChosen(){ return themePicked() || (THEMES.indexOf(CFG.theme) >= 0 ? CFG.theme : 'system'); }
  function showTheme(){
    var t = themeChosen();
    themeBtns.forEach(function(b){
      var on = b.getAttribute('data-pick') === t;
      b.setAttribute('aria-checked', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
    });
    setThemeVal.textContent = (lightOs && lightOs.matches ? 'light' : 'dark') + ' now';
  }
  function applyTheme(){
    motion.swap(function(){
      root.setAttribute('data-theme', themeChosen());
      showTheme();
      if (window.__diagrams && window.__diagrams.retheme) window.__diagrams.retheme();
    });
  }
  function pickTheme(t){ keep('theme', t); applyTheme(); }

  themeBtns.forEach(function(b){
    b.addEventListener('click', function(){ pickTheme(b.getAttribute('data-pick')); });
  });
  // one stop on the tab order, and the arrows move the choice along it
  setTheme.addEventListener('keydown', function(e){
    var step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    var at = THEMES.indexOf(themeChosen());
    var to = THEMES[(at + step + THEMES.length) % THEMES.length];
    pickTheme(to);
    themeBtns[THEMES.indexOf(to)].focus();
  });
  // the computer switching between light and dark, and a pick made in another tab
  if (lightOs){
    var osChanged = function(){ if (themeChosen() === 'system') applyTheme(); else showTheme(); };
    if (lightOs.addEventListener) lightOs.addEventListener('change', osChanged);
    else if (lightOs.addListener) lightOs.addListener(osChanged);
  }
  window.addEventListener('storage', function(e){ if (e.key === NS + ':theme') applyTheme(); });
  showTheme();

  function status(html, kind, note){
    setStatus.className = 'set-where' + (kind ? ' ' + kind : '');
    setStatus.innerHTML = html;
    setNote.className = 'set-note' + (kind === 'bad' ? ' bad' : '');
    setNote.innerHTML = note || '';
    setNote.hidden = !note;
  }
  // a page opened from its file cannot write the project's config, so only
  // lowkey-doc --watch sets app.save
  function idleStatus(){
    if (app.save) return status('<code>docs.config.json</code>');
    status('Preview only', '', JSON.stringify(settings) === saved ? ''
      : 'Gone on reload.<br>Run <code>lowkey-doc --watch</code> to keep it.');
  }

  function changed(){
    applyMargin(settings.margin);
    showSettings();
    idleStatus();
    if (!app.save) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(save, 450);
  }
  // closed or reloaded before that: what is waiting is sent on the way out
  addEventListener('pagehide', function(){ if (saveTimer) save(); });
  function save(){
    clearTimeout(saveTimer);
    saveTimer = 0;
    var sent = JSON.stringify(settings);
    idleStatus();
    if (sent === saved) return;
    app.save(JSON.parse(sent)).then(function(){ saved = sent; }, function(err){
      if (JSON.stringify(settings) !== sent) return;
      status('Not saved<button class="set-retry" id="set-retry" type="button">Retry</button>', 'bad',
        escText(err && err.message || err));
      document.getElementById('set-retry').addEventListener('click', function(){
        save();
        setMarginIn.focus({ preventScroll: true });
      });
    });
  }
  function escText(s){ return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }

  function turnTo(toSettings){
    if (toSettings) navTop = nav.scrollTop;
    side.classList.add('paging');
    docsPage.hidden = toSettings;
    setBox.hidden = !toSettings;
    if (!toSettings) nav.scrollTop = navTop;
    setBtn.parentNode.hidden = toSettings;
  }

  function openSettings(){
    if (setOpen) return;
    setOpen = true;
    back = document.activeElement;
    borrowed = layout.classList.contains('collapsed');
    if (borrowed){
      layout.classList.add('anim');
      setSide(false);
      schedulePlace();
    }
    turnTo(true);
    showTheme();
    showSettings();
    idleStatus();
    (themeBtns.filter(function(b){ return b.tabIndex === 0; })[0] || setMarginIn).focus({ preventScroll: true });
  }
  function closeSettings(keepSide){
    if (!setOpen) return;
    setOpen = false;
    guideHover = onGuide = false;
    endDrag();
    drawGuide();
    var wasIn = setBox.contains(document.activeElement), lent = borrowed;
    borrowed = false;
    turnTo(false);
    if (keepSide) return;
    if (lent){
      layout.classList.add('anim');
      setSide(true);
      schedulePlace();
      if (!wasIn) return;
      if (back && back.isConnected && back !== document.body && !side.contains(back)) back.focus({ preventScroll: true });
      else document.activeElement.blur();
    } else if (wasIn || document.activeElement === document.body) setBtn.focus();
  }

  setBtn.addEventListener('click', openSettings);
  document.getElementById('settings-close').addEventListener('click', function(){ closeSettings(); });
  setMarginIn.addEventListener('input', function(){ setMargin(Number(setMarginIn.value)); });
  setMarginAuto.addEventListener('click', function(){
    settings.margin = settings.margin == null ? Number(setMarginIn.value) : null;
    settle(changed);
  });
  // Esc leaves the settings before the page's own Esc; a comment being read or
  // written has a listener added earlier, and takes it first
  document.addEventListener('keydown', function(e){
    if (e.key !== 'Escape' || !setOpen || box.classList.contains('on')) return;
    e.stopImmediatePropagation();
    closeSettings();
  }, true);

  var app = window.__lowkey_doc = {
    save: null,
    saveReviews: null,
    saveComments: null,
    apply: applyUpdate,
    bring: bring,
    doc: function(id){ return byId[id]; }
  };

  if (recall('collapsed')) setSide(true);
  buildNav();
  route();
})();
`;
