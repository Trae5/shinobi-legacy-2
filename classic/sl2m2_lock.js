/* sl2m2_lock.js - SL2 module 2 "THE LAST SHINOBI": the post-event world lock (Fortnite-style blackout).
   Small classic script, loaded FIRST in <head>, before anything else, so a game.js error can never get past it.
   After the event ends (T.END + 1500 s = Fri Dec 18 2026 16:40 UTC = 10:40 AM Central), and for anyone who loads the
   page any time after that, the game is LOCKED: the maintenance gate never injects game.js (index.html go() asks
   window.__slSL2m2Hold first) and the page shows only the termination screen (Ricky's shutdown art as-is +
   "SHINOBI LEGACY / WORLD TERMINATED / CONNECTION LOST / THE OLD ERA HAS CONCLUDED." + the SL2 announcement).
   A player still in the world at the end is saved first, gets profile.legacy + the achievement "The Last Shinobi"
   (merged, nothing else in the save is touched), then the game loop is halted (no update, no render), music muted.
   Reopen paths:
     1. remote: GET /api/status with sl2Open or v1Open true unlocks everyone (no client push). A failed or
        unreachable fetch stays locked (retried every 60 s while locked).
     2. owner: localStorage.slSL2m2Owner="1", or a server-verified owner pass this session (window.__slOwnerPass).
     3. kill switch: localStorage.slSL2m2="0" / window.__slSL2m2=false turns the whole module off, lock included.
   Clock: event clock = localStorage.slSL2m1Time override (runs on from load) else SLEco.now() else Date.now() + the
   server offset from /api/status `now`. The LOCK clock is max(real, event clock), so moving the debug clock back
   can never unlock the game.
   Preview (sl2/m2/preview): SL2m2Lock.preview() -> never locks the page, never writes localStorage.
   window.SL2m2Lock = { VERSION, T, eventNow, lockNow, locked, why, setTime, tick, showScreen, hideScreen, halted,
                        preview, legacy, state }. */
(function () {
  "use strict";
  var W = window, D = document;
  if (W.SL2m2Lock) return;
  var VERSION = "sl2m2-lock-1";
  var STATUS_URL = "https://shinobi-legacy.sotrixy08.workers.dev/api/status";
  var END = Date.UTC(2026, 11, 14, 20, 30, 0) /* up183 */ /* up182 */, DUR = 1500, END_ALL = END + DUR * 1000;
  var T = { END: END, DUR: DUR, END_ALL: END_ALL };
  var isPreview = !!W.__slSL2m2Preview, noWrite = isPreview; // the preview page sets __slSL2m2Preview before this file loads
  function lsg(k) { try { return W.localStorage ? W.localStorage.getItem(k) : null; } catch (e) { return null; } }
  function lss(k, v) { if (noWrite) return; try { W.localStorage && W.localStorage.setItem(k, v); } catch (e) {} }
  function killed() { try { return W.__slSL2m2 === false || lsg("slSL2m2") === "0"; } catch (e) { return false; } }

  /* ---------------- clocks */
  var LOAD = Date.now(), ovr = null, off = 0, offSet = false;
  (function () { var s = lsg("slSL2m1Time"); if (s) { var t = Date.parse(s); if (isFinite(t)) ovr = t; } })();
  function realNow() {
    try { var e = W.SLEco; if (e && e.VERSION && typeof e.now === "function") { var n = +e.now(); if (n > 0) return n; } } catch (x) {}
    return Date.now() + off;
  }
  function eventNow() { return ovr != null ? ovr + (Date.now() - LOAD) : realNow(); }
  function lockNow() { return Math.max(realNow(), eventNow()); }
  function setTime(iso) { // debug / tests only; in memory (the persistent override is slSL2m1Time)
    var t = typeof iso === "number" ? iso : Date.parse(iso); if (!isFinite(t)) return false;
    ovr = t; LOAD = Date.now(); tick(); return true;
  }

  /* ---------------- remote flag */
  var R = { state: "unknown", tries: 0, last: 0, busy: false, next: 0 }; // state: unknown | open | closed
  // up181: spread the crowd. Every client's clock agrees to the second, so fixed delays made every player hit the worker
  // (and fetch the 2.5 MB art) in the same second. PRE = when the one pre-end fetch happens, ART = when the art is fetched.
  function rnd(a, b) { return a + Math.floor(Math.random() * (b - a)); }
  var PRE = rnd(40000, 150000), ART = rnd(60000, 240000), art = { asked: false, img: null, ok: false };
  function preloadArt() {
    if (art.asked || isPreview) return; art.asked = true;
    try {
      if (typeof Image !== "function") return;
      var im = new Image(); art.img = im; im.decoding = "async";
      im.onload = function () { art.ok = true; im.onload = im.onerror = null; art.img = null; };
      im.onerror = function () { im.onload = im.onerror = null; art.img = null; };
      im.src = W.__slSL2m2Art || "shutdown_art.png?v=sl2m2";
    } catch (e) {}
  }
  function readStatus(s) {
    if (!s || typeof s !== "object") return;
    if (typeof s.now === "number" && s.now > 0 && !offSet) { off = s.now - Date.now(); offSet = true; }
    if (s.sl2Open === true || s.v1Open === true) R.state = "open"; else if (R.state !== "open" || s.sl2Open === false || s.v1Open === false) R.state = "closed";
  }
  function fetchStatus() {
    if (R.busy || typeof W.fetch !== "function") return;
    R.busy = true; R.tries++; R.last = Date.now(); R.next = R.last + rnd(55000, 80000);
    var ac = null; try { ac = typeof AbortController === "function" ? new AbortController() : null; } catch (e) { ac = null; }
    var done = false, to = setTimeout(function () { try { ac && ac.abort(); } catch (e) {} if (!done) { done = true; R.busy = false; if (R.state === "unknown") R.state = "closed"; tick(); } }, 6000);
    try {
      W.fetch(STATUS_URL + "?sl2m2=" + Date.now(), ac ? { cache: "no-store", signal: ac.signal } : { cache: "no-store" }).then(function (r) { if (r && r.ok === false) throw new Error("status " + r.status); return r.json(); }).then(function (s) {
        if (done) return; done = true; clearTimeout(to); R.busy = false; readStatus(s); tick();
      }).catch(function () { if (done) return; done = true; clearTimeout(to); R.busy = false; if (R.state === "unknown") R.state = "closed"; tick(); });
    } catch (e) { done = true; clearTimeout(to); R.busy = false; if (R.state === "unknown") R.state = "closed"; }
  }
  function remoteOpen() {
    if (R.state === "open") return true;
    try { var s = W.__slServer; if (s && (s.sl2Open === true || s.v1Open === true)) return true; } catch (e) {}
    return false;
  }
  function owner() {
    if (lsg("slSL2m2Owner") === "1") return true;
    try { if (W.__slOwnerPass === 1 || W.__slOwnerPass === true) return true; } catch (e) {}
    try { var a = W.SLOwnerAuth; if (a && typeof a.unlocked === "function" && a.unlocked() === true) return true; } catch (e) {}
    return false;
  }
  function why() {
    if (killed()) return "killed";
    if (isPreview) return "preview";
    if (lockNow() < END_ALL) return "before-end";
    if (remoteOpen()) return "remote-open";
    if (owner()) return "owner";
    return "locked";
  }
  function locked() { try { return why() === "locked"; } catch (e) { try { return !killed() && !isPreview && lockNow() >= END_ALL; } catch (x) { return false; } } }

  /* ---------------- termination screen */
  function tierLo() {
    try {
      if (W.__slLite163 || W.__slSafe176On) return true;
      var st = JSON.parse(lsg("shinobi_legacy_settings_v1") || "null"); if (st && (st.quality === "low" || st.quality === "medium")) return true;
      if (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) return true;
      if (W.matchMedia && W.matchMedia("(prefers-reduced-motion: reduce)").matches) return true;
    } catch (e) {}
    return false;
  }
  var CSS =
    "body.sl2m2Locked>*:not(#sl2m2Term){display:none!important}body.sl2m2Locked{overflow:hidden!important;background:#000!important}" +
    "#sl2m2Term{position:fixed;inset:0;z-index:2147483000;background:#000;color:#e9e4da;display:flex;flex-direction:column;align-items:center;justify-content:center;justify-content:safe center;" +
    "font-family:Georgia,'Times New Roman',serif;text-align:center;overflow:hidden;user-select:none;-webkit-user-select:none;opacity:0;animation:sl2tIn 2.4s ease-out forwards}" +
    "#sl2m2Term .art{display:block;max-width:100vw;max-height:56vh;width:auto;height:auto;object-fit:contain}" +
    "@media (max-height:520px){#sl2m2Term .art{max-height:46vh}}#sl2m2Term .txt{margin-top:2.2vh;padding:0 18px}" +
    "#sl2m2Term .k{font-size:clamp(11px,1.6vh,15px);letter-spacing:.42em;color:#d8b46a}" +
    "#sl2m2Term .h{margin-top:1vh;font-size:clamp(24px,5.4vh,52px);font-weight:700;letter-spacing:.16em;color:#fff;text-shadow:0 0 18px rgba(200,36,58,.55)}" +
    "#sl2m2Term .c{margin-top:.6vh;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:clamp(12px,2vh,18px);letter-spacing:.34em;color:#ff4a5e}" +
    "#sl2m2Term .o{margin-top:1.2vh;font-size:clamp(12px,1.9vh,17px);letter-spacing:.22em;opacity:.8}" +
    "#sl2m2Term .ann{margin-top:3.2vh;padding-top:2vh;border-top:1px solid rgba(216,180,106,.28);min-width:min(520px,82vw)}" +
    "#sl2m2Term .ann b{display:block;font-size:clamp(18px,3.4vh,32px);letter-spacing:.3em;color:#ffe3a8;text-shadow:0 0 16px rgba(255,190,80,.45)}" +
    "#sl2m2Term .ann span{display:block;margin-top:.7vh;font-size:clamp(11px,1.7vh,15px);letter-spacing:.28em;opacity:.85}" +
    "#sl2m2Term .aw{margin-top:2.4vh;font-size:clamp(10px,1.5vh,13px);letter-spacing:.36em;color:#d8b46a;opacity:.9}" +
    "#sl2m2Term .scan{position:absolute;inset:-10% 0;pointer-events:none;opacity:.07;background:repeating-linear-gradient(0deg,rgba(255,255,255,.5) 0 1px,transparent 1px 4px)}" +
    "#sl2m2Term:not(.lo) .scan{animation:sl2tScan 9s linear infinite;will-change:transform}" +
    "#sl2m2Term:not(.lo) .c{animation:sl2tBlink 3.2s steps(1,end) infinite}" +
    "#sl2m2Term:not(.lo) .ann b{animation:sl2tGlow 5s ease-in-out infinite alternate}" +
    "#sl2m2Term:not(.lo) .art{animation:sl2tArt 14s ease-in-out infinite alternate}" +
    "#sl2m2Term.lo,#sl2m2Term.lo *{animation-duration:0s!important;animation-iteration-count:1!important}#sl2m2Term.lo{animation:none;opacity:1}" +
    "@keyframes sl2tIn{to{opacity:1}}@keyframes sl2tScan{from{transform:translateY(0)}to{transform:translateY(10%)}}" +
    "@keyframes sl2tBlink{0%,86%{opacity:1}88%{opacity:.25}90%{opacity:1}93%{opacity:.4}95%{opacity:1}}" +
    "@keyframes sl2tGlow{from{opacity:.78}to{opacity:1}}@keyframes sl2tArt{from{opacity:.9}to{opacity:1}}";
  var scr = null, cssOn = false, shown = false;
  function el(tag, cls, txt) { var e = D.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function build() {
    if (scr) return scr;
    var s = el("div"); s.id = "sl2m2Term"; s.setAttribute("role", "alert"); s.setAttribute("aria-live", "assertive");
    if (tierLo()) s.className = "lo";
    var img = el("img", "art"); img.alt = "Shinobi Legacy"; img.decoding = "async"; img.draggable = false; img.src = W.__slSL2m2Art || "shutdown_art.png?v=sl2m2";
    var t = el("div", "txt");
    t.appendChild(el("div", "k", "SHINOBI LEGACY")); t.appendChild(el("div", "h", "WORLD TERMINATED"));
    t.appendChild(el("div", "c", "CONNECTION LOST")); t.appendChild(el("div", "o", "THE OLD ERA HAS CONCLUDED."));
    var a = el("div", "ann"); a.appendChild(el("b", null, "SHINOBI LEGACY II"));
    a.appendChild(el("span", null, "A NEW GENERATION.")); a.appendChild(el("span", null, "A NEW DESTINY.")); a.appendChild(el("span", null, "THE LEGACY LIVES ON."));
    t.appendChild(a); s.appendChild(el("div", "scan")); s.appendChild(img); s.appendChild(t);
    var stop = function (e) { try { e.stopPropagation(); e.preventDefault(); } catch (x) {} };
    s.addEventListener("keydown", stop); s.addEventListener("contextmenu", stop);
    scr = s; return s;
  }
  function showScreen() {
    if (!D.body) { D.addEventListener("DOMContentLoaded", function () { if (locked() || isPreview) showScreen(); }); return false; }
    try {
      if (!cssOn) { var st = el("style"); st.id = "sl2m2LockCss"; st.textContent = CSS; (D.head || D.body).appendChild(st); cssOn = true; }
      var s = build(); if (s.parentNode !== D.body) D.body.appendChild(s);
      if (!isPreview) D.body.classList.add("sl2m2Locked");
      if (L.written && !s.__aw) { s.__aw = 1; var aw = el("div", "aw", "ACHIEVEMENT \u2022 " + ACH.title.toUpperCase()); var tx = s.querySelector ? s.querySelector(".txt") : null; (tx || s).appendChild(aw); }
      shown = true; return true;
    } catch (e) { return false; }
  }
  function hideScreen() {
    shown = false;
    try { scr && scr.parentNode && scr.parentNode.removeChild(scr); } catch (e) {}
    try { D.body && D.body.classList.remove("sl2m2Locked"); } catch (e) {}
  }

  /* ---------------- legacy record (never touches anything else in the save) */
  var ACH = { kicker: "FINAL EVENT", title: "The Last Shinobi", sub: "Stood at the end of the old era", icon: "\u26E9", color: "#d8b46a", cls: "pgCard" };
  function legacyRecord() {
    var ev = null; try { ev = W.SL2m2 && W.SL2m2.state || null; } catch (e) {}
    var acts = ev && ev.actsSeen ? ev.actsSeen.slice(0) : [];
    return { eventParticipated: acts.length > 0, actsSeen: acts, joinedAt: ev && ev.joinedAt || null, founder: true, v1Archived: true, endedAt: END_ALL };
  }
  function mergeLegacy(old, rec) {
    var o = old && typeof old === "object" && !Array.isArray(old) ? old : {}, m = {}, k;
    for (k in o) if (Object.prototype.hasOwnProperty.call(o, k)) m[k] = o[k];
    var seen = Array.isArray(o.actsSeen) ? o.actsSeen.slice(0) : [];
    for (var i = 0; i < rec.actsSeen.length; i++) if (seen.indexOf(rec.actsSeen[i]) < 0) seen.push(rec.actsSeen[i]);
    seen.sort();
    m.eventParticipated = !!(o.eventParticipated || rec.eventParticipated || seen.length);
    m.actsSeen = seen;
    m.joinedAt = o.joinedAt && rec.joinedAt ? Math.min(o.joinedAt, rec.joinedAt) : (o.joinedAt || rec.joinedAt || null);
    m.founder = true; m.v1Archived = true; m.endedAt = rec.endedAt; m.achievement = ACH.title;
    return m;
  }
  var L = { written: 0, saved: 0, ach: 0, err: null };
  function writeLegacy() {
    if (noWrite || isPreview) return false;
    var S = W.SL, p = S && S.profile;
    var rec = legacyRecord(), merged = null;
    try { if (S && S.playing && typeof S.saveNow === "function") { S.saveNow(false); L.saved++; } } catch (e) { L.err = String(e && e.message || e); }
    try {
      if (p && typeof p === "object") {
        var had = !!(p.legacy && p.legacy.achievement === ACH.title);
        merged = mergeLegacy(p.legacy, rec); p.legacy = merged;
        // the award card goes through the game's own achievement feed (SL.achievements.push = the pgCard popup queue);
        // it is kept in the save only as profile.legacy.achievement, so nothing else in the profile changes
        var feed = S.achievements;
        if (!had && feed && typeof feed.push === "function") { try { feed.push(Object.assign({}, ACH)); L.ach++; } catch (e) {} }
        else if (!had && Array.isArray(p.achievements) && !p.achievements.some(function (a) { return a && a.title === ACH.title; })) { p.achievements.push(Object.assign({}, ACH)); L.ach++; }
        if (typeof W.__SL2saveProfile === "function") W.__SL2saveProfile();
        L.written++;
      }
    } catch (e) { L.err = String(e && e.message || e); }
    try { var prev = null; try { prev = JSON.parse(lsg("slSL2m2Legacy") || "null"); } catch (x) {} lss("slSL2m2Legacy", JSON.stringify(mergeLegacy(prev, merged || rec))); } catch (e) {}
    return !!merged;
  }

  /* ---------------- halting a running game */
  var H = { on: false, at: 0, wraps: 0 };
  function wrapGate() {
    var g = W.__slGate127;
    if (g && g.__sl2m2) return;
    var inner = g, w;
    if (inner) w = function (ts) { if (H.on) { try { inner(ts); } catch (e) {} return 0; } return inner(ts); };
    else w = function () { return H.on ? 0 : 1; };
    w.__sl2m2 = 1; w.__w163 = 1; W.__slGate127 = w; H.wraps++;
  }
  function muteAll() {
    try { var b = typeof W.__slMusicBus === "function" ? W.__slMusicBus() : W.__slMusicBus; if (b && b.gain) b.gain.value = 0; } catch (e) {}
    try { var sy = W.__slSynth, c = sy && (sy.ctx || sy.ac); if (c && typeof c.suspend === "function") c.suspend(); } catch (e) {}
    try { var a = D.querySelectorAll("audio,video"); for (var i = 0; i < a.length; i++) { try { a[i].pause(); } catch (x) {} } } catch (e) {}
  }
  function halt() {
    if (H.on) return; H.at = Date.now();
    var S = W.SL;
    if (S && (S.playing || S.profile)) writeLegacy();
    H.on = true; wrapGate();
    try { if (S && S.input) { S.input.enabled = false; S.input.releaseLock && S.input.releaseLock(); } } catch (e) {}
    try { D.exitPointerLock && D.exitPointerLock(); } catch (e) {}
    try { W.SL2m2 && W.SL2m2.stop && W.SL2m2.stop("lock"); } catch (e) {}
    muteAll(); showScreen();
  }
  function release() {
    hideScreen();
    if (H.on) { H.on = false; held = null; try { W.location && W.location.reload && W.location.reload(); } catch (e) {} return; } // saved before the halt
    if (held) { var g = held; held = null; try { g(); } catch (e) {} }
  }

  /* ---------------- tick (1 Hz; cheap) */
  var held = null, iv = 0, last = null;
  function tick() {
    var lk = false; try { lk = locked(); } catch (e) {}
    if (lk) {
      if (R.state !== "open" && Date.now() >= R.next) fetchStatus();
      if (W.SL || W.__slGate127) { halt(); wrapGate(); } else showScreen();
    } else if (last === true || H.on || (shown && !isPreview)) release();
    if (!lk && !isPreview && lockNow() >= END_ALL - PRE && R.state === "unknown" && Date.now() >= R.next && !killed()) fetchStatus();
    if (!lk && !art.asked && !isPreview && lockNow() >= END_ALL - ART && lockNow() < END_ALL && !killed() && !owner()) preloadArt();
    last = lk; return lk;
  }
  // index.html gate: go() asks this first; true = don't boot the game (the screen is up instead)
  W.__slSL2m2Hold = function (go) {
    try {
      if (!locked()) return false;
      held = typeof go === "function" ? go : held; showScreen();
      try { var m = D.getElementById("maint"), ml = D.getElementById("mlock"); if (m) m.style.display = "none"; if (ml) ml.style.display = "none"; } catch (e) {}
      if (R.state !== "open" && Date.now() >= R.next) fetchStatus();
      return true;
    } catch (e) { return false; }
  };

  function preview() { isPreview = true; noWrite = true; return true; }
  var API = {
    VERSION: VERSION, T: T, eventNow: eventNow, lockNow: lockNow, locked: locked, why: why, setTime: setTime, tick: tick,
    showScreen: showScreen, hideScreen: hideScreen, preview: preview, legacy: legacyRecord, _merge: mergeLegacy,
    halted: function () { return H.on; }, held: function () { return !!held; },
    state: { R: R, H: H, L: L, get shown() { return shown; }, get off() { return off; }, art: art, PRE: PRE, ART: ART }
  };
  W.SL2m2Lock = API;
  if (killed()) return; // emergency: everything off, the lock included
  try { if (locked()) { if (D.body) showScreen(); else D.addEventListener("DOMContentLoaded", function () { if (locked()) showScreen(); }); fetchStatus(); } } catch (e) {}
  try { D.addEventListener("visibilitychange", function () { // up181: back on the tab while locked -> ask again soon (jittered)
    try { if (!D.hidden && !R.busy && R.state !== "open" && locked()) R.next = Math.min(R.next, Date.now() + rnd(2000, 10000)); } catch (e) {}
  }); } catch (e) {}
  iv = setInterval(tick, 1000);
  API._iv = iv;
})();
