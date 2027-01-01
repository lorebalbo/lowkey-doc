// motion.mjs - everything the page's scripts move, inlined before the rest of them.
//
// Most changes of state ease by stylesheet alone. What is here is the part CSS
// cannot do: open a box to a height nobody knows in advance, carry a node
// from where it was before the page was drawn again, and wait for a fade to end.
// The times and the curve are the stylesheet's: --move, --fade and --ease.
// A reader who asked their computer for less motion gets every change at once.

export const MOTION_JS = String.raw`
(function(){
  var root = document.documentElement, css = getComputedStyle(root);
  var less = window.matchMedia ? matchMedia('(prefers-reduced-motion:reduce)') : null;
  function ms(name){ var v = css.getPropertyValue(name).trim(); return parseFloat(v) * (/\dms$/.test(v) ? 1 : 1000); }
  function fading(){ return { duration: ms('--fade'), easing: 'ease-out' }; }
  function moving(){ return { duration: ms('--move'), easing: css.getPropertyValue('--ease').trim() }; }

  function calm(){ return !!(less && less.matches) || !Element.prototype.animate; }

  /* ---------------- a box opening or closing ----------------
     var go = from(box); change whatever opens or closes it; go();

     from() takes the size the box has now, in the middle of an earlier fold too,
     so a second click turns it round from where it is. go() measures the size the
     change gave it and moves it there. Until then the box is .is-folding, which
     keeps a closed one on the page and cuts off what does not fit yet.

     hold: the change comes later (a diagram still to be drawn), so the box is
     kept at its size until go(). */

  var BOX = ['height', 'paddingTop', 'paddingBottom', 'marginTop', 'marginBottom', 'borderTopWidth'];

  function sizeOf(n){
    var cs = getComputedStyle(n), shut = cs.display === 'none', size = { shut: shut, opacity: shut ? 0 : +cs.opacity };
    BOX.forEach(function(k){ size[k] = shut ? 0 : parseFloat(cs[k]); });
    return size;
  }

  function from(n, hold){
    var was = sizeOf(n), run = {};
    end(n);
    n._fold = run;
    if (hold && !calm()){
      n.classList.add('is-folding');
      n.style.height = was.height + 'px';
    }
    return function(){
      if (n._fold !== run) return;      // folded again since
      end(n);
      if (calm() || !n.isConnected) return;
      var now = sizeOf(n);
      n.classList.add('is-folding');
      if (!n.getClientRects().length) return end(n);      // inside something hidden
      // What is below the screen changes at once. Moved as well, a long
      // section would cross the whole screen in the first frames.
      var room = Math.max(innerHeight - n.getBoundingClientRect().top, Math.min(was.height, now.height));
      var steps = {};
      BOX.forEach(function(k){
        var ends = [was[k], now[k]];
        if (k === 'height') ends = ends.map(function(h){ return Math.min(h, room); });
        if (ends[0] !== ends[1]) steps[k] = ends.map(function(v){ return v + 'px'; });
      });
      if (was.opacity !== now.opacity) steps.opacity = [was.opacity, now.opacity];
      if (!Object.keys(steps).length) return end(n);
      n._fold = run;
      run.anim = n.animate(steps, Object.assign(moving(), { fill: 'both' }));
      run.anim.onfinish = function(){ if (n._fold === run) end(n); };
    };
  }
  function end(n){
    var run = n._fold;
    if (!run) return;
    n._fold = null;
    n.style.height = '';
    n.classList.remove('is-folding');
    if (run.anim) run.anim.cancel();
  }

  /* ---------------- appearing, leaving, moving ---------------- */

  function fadeIn(n){ if (!calm()) n.animate({ opacity: [0, 1] }, fading()); }

  // What leaving looks like is .going, in the stylesheet: take it off again and
  // they come back. The promise is kept when it is over, in a hidden tab too.
  function fadeOut(nodes){
    nodes.forEach(function(n){ n.classList.add('going'); });
    return new Promise(function(done){ setTimeout(done, calm() || document.hidden ? 0 : ms('--fade')); });
  }

  // From where it was on the screen to where it is now; x null: only up or down.
  // Further than a third of the screen it would be seen flying, so it fades in.
  function glide(n, x, y){
    if (n._glide) n._glide.cancel();
    if (calm()) return;
    var r = n.getBoundingClientRect(), dx = x == null ? 0 : x - r.left, dy = y - r.top;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
    if (Math.abs(dy) > innerHeight / 3) return fadeIn(n);
    n._glide = n.animate({ transform: ['translate(' + dx + 'px,' + dy + 'px)', 'none'] }, moving());
  }

  // The whole page at once, from how it looks to how the change leaves it. Until it
  // is over the browser gives every click to the root, whatever is under the pointer:
  // one made by then ends it, and is sent on to what it was meant for.
  function swap(change){
    if (calm() || document.hidden || !document.startViewTransition) return change();
    var t = document.startViewTransition(change);
    var pass = function(e){
      if (e.target !== root) return;
      e.stopPropagation();
      t.skipTransition();
      t.finished.then(function(){
        var n = document.elementFromPoint(e.clientX, e.clientY);
        if (n) n.dispatchEvent(new MouseEvent('click', e));
      });
    };
    var over = function(){ removeEventListener('click', pass, true); };
    addEventListener('click', pass, true);
    t.finished.then(over, over);
    [t.ready, t.updateCallbackDone].forEach(function(p){ p.catch(function(){}); });    // skipped
  }

  window.__motion = { calm: calm, from: from, fadeIn: fadeIn, fadeOut: fadeOut, glide: glide, swap: swap };
})();
`;
