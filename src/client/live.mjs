// live.mjs - the part of the page only `lowkey-doc --watch` serves.
// Listens for rebuilds, fetches the new documents and hands them to the page,
// which patches itself (applyUpdate() in app.mjs). A small pill in the corner says
// what happened: what changed and where, a build that failed and why, or a
// watcher that has gone away. With nothing to say it is only a dot in the corner,
// clear of the comments beside the text. None of this is in the built index.html.

export const LIVE_CSS = `
.live{position:fixed;right:16px;bottom:16px;z-index:12;display:flex;align-items:center;gap:7px;
  max-width:min(520px,calc(100vw - 32px));padding:3px 10px 3px 8px;border:1px solid var(--line);
  border-radius:var(--r);background:var(--bg);color:var(--muted);font-size:12px;line-height:20px;transition:border-color .2s,color .2s,background .2s}
.live.calm{right:2px;bottom:2px;padding:1px;border-color:transparent;background:none}
.live.calm .live-msg{display:none}
.live-dot{flex:none;width:7px;height:7px;border-radius:50%;background:var(--accent);transition:background .2s}
.live.off .live-dot{background:var(--faint)}
.live-msg{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.live.go{cursor:pointer}
.live.go:hover{color:var(--ink);border-color:var(--line-2)}
.live.news{color:var(--ink)}
.live.bad{align-items:flex-start;border-color:color-mix(in srgb,var(--bad) 45%,transparent);color:var(--bad)}
.live.bad .live-dot{margin-top:5px;background:var(--bad)}
.live.bad .live-msg{white-space:pre-wrap;font-family:var(--mono);font-size:12px}
.dc-changed{animation:dc-changed 2.6s ease-out 1}
@keyframes dc-changed{
  0%,30%{background-color:var(--accent-soft);box-shadow:0 0 0 4px var(--accent-soft)}
  100%{background-color:transparent;box-shadow:0 0 0 4px transparent}}
.diagram-out{transition:opacity .2s}
.diagram.dc-redraw .diagram-out{opacity:.45}
@starting-style{.diagram.dc-redraw .diagram-out{opacity:1}}
@media print{.live{display:none}}
`;

export const LIVE_JS = String.raw`
(function(){
  var LIVE = window.__LOWKEY_DOC_LIVE__ || {};
  var app = window.__lowkey_doc;
  var version = LIVE.version, shell = LIVE.shell;

  /* ---------------- the pill ---------------- */

  var pill = document.createElement('div');
  pill.className = 'live calm';
  pill.innerHTML = '<span class="live-dot"></span><span class="live-msg"></span>';
  document.body.appendChild(pill);
  var msg = pill.querySelector('.live-msg'), dot = pill.querySelector('.live-dot');
  var action = null, calm = 0, failing = false, down = false;

  // the dot goes from the corner to the head of what is said, and back
  function say(text, cls, onClick, ms){
    var was = dot.getBoundingClientRect(), news = msg.textContent !== text;
    pill.className = 'live' + (cls ? ' ' + cls : '') + (onClick ? ' go' : '');
    msg.textContent = text;
    window.__motion.glide(dot, was.left, was.top);
    if (news) window.__motion.fadeIn(msg);
    pill.title = onClick ? 'Show me' : (cls === 'bad' ? '' : 'Live: rebuilt on every save');
    action = onClick || null;
    clearTimeout(calm);
    if (ms) calm = setTimeout(idle, ms);
  }
  function idle(){ say('Live', 'calm', null, 0); }
  idle();

  pill.addEventListener('click', function(){
    if (!action) return;
    var go = action;
    idle();
    go();
  });

  // a block marked as changed loses the mark once it has faded, so the next
  // edit to the same block can flash again
  document.addEventListener('animationend', function(e){
    if (e.animationName === 'dc-changed') e.target.classList.remove('dc-changed');
  });

  /* ---------------- pulling ---------------- */

  var pulling = false, again = false;

  function pull(){
    if (pulling){ again = true; return; }
    pulling = true;
    fetch('/__lowkey-doc/data.json', { cache: 'no-store' }).then(function(r){
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function(data){
      if (!app) return location.reload();
      version = data.version;
      tell(app.apply(data.docs, data.reviews, data.comments, data.was));
    }).catch(function(err){
      say('Could not load the update: ' + (err && err.message || err), 'bad', null, 0);
    }).then(function(){
      pulling = false;
      if (again){ again = false; pull(); }
    });
  }

  function plural(n, one){ return n + ' ' + one + (n === 1 ? '' : 's'); }

  function tell(r){
    if (!r || failing) return;
    if (r.moved) return say('Renamed or removed — now showing ' + titleOf(r.current), 'news', null, 5000);
    var here = r.changed.indexOf(r.current) >= 0;
    var others = r.changed.filter(function(id){ return id !== r.current; });
    if (here && r.first){
      var first = r.first;
      return say('Updated · ' + plural(r.count, 'change') + ' ↓', 'news', function(){ app.bring(first); }, 6000);
    }
    if (others.length === 1){
      var id = others[0];
      return say('Updated: ' + titleOf(id) + ' →', 'news', function(){ location.hash = '#/' + id; }, 6000);
    }
    if (others.length) return say(plural(others.length, 'document') + ' updated', 'news', null, 4000);
    if (r.removed.length) return say(plural(r.removed.length, 'document') + ' removed', 'news', null, 4000);
    if (here) return say('Updated', 'news', null, 2500);
  }

  function titleOf(id){ var d = app && app.doc(id); return d ? d.title : id; }

  /* ---------------- saving settings ---------------- */

  // The settings panel keeps its changes through here. Saving renders the page
  // again, which changes the shell: this page already shows the new settings,
  // so it takes the shell it is sent instead of reloading like the others.
  var saving = 0;
  if (app) app.save = function(settings){
    saving++;
    // keepalive: the page may be closing
    return fetch('/__lowkey-doc/settings', {
      method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(settings)
    }).then(function(r){
      return r.json().catch(function(){ return {}; }).then(function(body){
        if (!r.ok) throw new Error(body.error || 'HTTP ' + r.status);
        if (body.shell) shell = body.shell;
      });
    }).then(function(){ saving--; }, function(err){ saving--; throw err; });
  };

  /* ---------------- saving reviews ---------------- */

  // One document's marks, all of them, to docs.reviews.json. The save comes
  // back to every open page - this one too - as a new version of the data.
  if (app) app.saveReviews = function(file, marks){
    return fetch('/__lowkey-doc/reviews', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ file: file, marks: marks })
    }).then(function(r){
      return r.json().catch(function(){ return {}; }).then(function(body){
        if (!r.ok) throw new Error(body.error || 'HTTP ' + r.status);
      });
    });
  };

  /* ---------------- saving comments ---------------- */

  // One change to docs.comments.json: { op: 'add', comment }, { op: 'edit',
  // n, body } or { op: 'remove', n }. It resolves with the reply, which
  // carries every comment, and the number an add was given.
  if (app) app.saveComments = function(op){
    return fetch('/__lowkey-doc/comments', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(op)
    }).then(function(r){
      return r.json().catch(function(){ return {}; }).then(function(body){
        if (!r.ok) throw new Error(body.error || 'HTTP ' + r.status);
        return body;
      });
    });
  };

  /* ---------------- listening ---------------- */

  if (!window.EventSource) return say('Live updates need a newer browser', 'off', null, 0);

  var es = new EventSource('/__lowkey-doc/events');
  es.addEventListener('state', function(e){
    var s;
    try { s = JSON.parse(e.data); } catch (x) { return; }
    if (s.shell !== shell && !saving) return location.reload();
    if (s.error){
      failing = true;
      say('Build failed — the page shows the last good version.\n' + s.error, 'bad', null, 0);
    } else if (failing || down){
      failing = false;
      idle();
    }
    down = false;
    if (s.version !== version) pull();
  });
  es.onerror = function(){
    if (es.readyState === EventSource.CLOSED) return say('Live updates stopped — reload the page', 'off', null, 0);
    down = true;
    say('Disconnected — is lowkey-doc --watch still running?', 'off', null, 0);
  };
})();
`;
