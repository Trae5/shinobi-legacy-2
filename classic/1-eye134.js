/* eye134.js (up134): Scarlet Mirror Eye runtime. Classic script, loads after eye134_data.js, eye134_draw.js, eye134_hook.js.
   OFF by default (switch lives in eye134_hook.js: window.__slEye134 = true or localStorage.slEye134 = "1";
   false or "0" forces it off and wins). API object: window.__SL134.
   No double effects: eyeawk.js (up116) owns every eye toggle (3D forming, sound, camera); polish.js (up110) is already
   handed over to eyeawk. eye134 never reacts to toggles. It only listens to the game's own "eyeEvolve" bus event (a real
   stage-up) and draws a small, silent 2D eye animation INTO the game's own evolution card (.pgCard). Only if that card
   never appears does it show one small card of its own. No 3D, no sound, no camera, no edge glow, no save writes.
   Never touches Susanoo, weapons, combat136, armory138, village140 or shelved systems. */
(function () {
  "use strict";
  var W = typeof window !== "undefined" ? window : globalThis;
  if (W.__SL134) return;
  var D = W.__SL134data, DR = W.__SL134draw, H = W.__SL134hook;
  var EYE_TO_STAGE = { sharingan: { 1: "t1", 2: "t2", 3: "t3" }, mangekyo: { 1: "ms" }, eternal: { 1: "ems" } };
  var st = { bound: false, tries: 0, timer: null, live: [], cards: 0, last: null };

  function on() { return !!(H && H.on && H.on()); }
  function doc() { return typeof document !== "undefined" ? document : null; }
  function reduced() { try { return !!(W.matchMedia && W.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { return false; } }
  function quality() { var q = "medium"; try { var s = W.localStorage && W.localStorage.getItem("slEye134fx"); if (s && D.FX[s]) q = s; } catch (e) {} return D.FX[q] || D.FX.medium; }

  /* {eye, stage} from the game's event -> up134 stage id (null for eyes up134 doesn't cover, e.g. the ringed eye) */
  function stageId(eye, stage) { var m = EYE_TO_STAGE[eye]; if (!m) return null; return m[stage | 0] || (eye === "sharingan" ? (stage > 3 ? "t3" : null) : m[1]); }
  /* read-only: highest up134 stage from the game's own save (profile.powers.eyes) */
  function stageOf(profile) {
    var e = profile && profile.powers && profile.powers.eyes || {};
    if ((e.eternal | 0) > 0) return "ems";
    if ((e.mangekyo | 0) > 0) return "ms";
    var s = e.sharingan | 0; return s >= 3 ? "t3" : s === 2 ? "t2" : s === 1 ? "t1" : null;
  }
  function stageRow(id) { for (var i = 0; i < D.STAGES.length; i++) if (D.STAGES[i].id === id) return D.STAGES[i]; return null; }
  function profile() { try { return W.SL && W.SL.game && W.SL.game.profile || null; } catch (e) { return null; } }
  function specFor(id) {
    var p = profile(), seed = "save", fam = "ash";
    try { if (p && p.name) seed = String(p.name); } catch (e) {}
    try { var x = p && p.sl134; if (x && x.fam) fam = String(x.fam); } catch (e) {}
    var ok = false; D.FAMILIES.forEach(function (f) { if (f.id === fam) ok = true; }); if (!ok) fam = "ash";
    return { stage: id, fam: fam, side: "L", seed: seed, halo: id === "ems" };
  }

  /* ---------- the animation (one canvas, one rAF loop, stops itself) ---------- */
  function animate(cv, id, dur) {
    var c = cv.getContext && cv.getContext("2d"); if (!c) return null;
    var q = quality(), still = reduced(), t0 = null, spec = specFor(id), job = { stop: false };
    var raf = W.requestAnimationFrame || function (f) { return setTimeout(function () { f(Date.now()); }, 16); };
    var size = cv.width, r = size * .3;
    function frame(now) {
      if (job.stop) return;
      if (t0 == null) t0 = now;
      var t = (now - t0) / 1000, p = Math.min(1, t / dur);
      c.clearRect(0, 0, size, size);
      var lid = still ? 1 : Math.min(1, .05 + p * 3);
      if (!still && q.rings) DR.drawBurst(c, size / 2, size / 2, r, Math.min(1, p * 1.4), "#ff2a2a", { rings: q.rings, streaks: Math.min(q.streaks, 48) });
      DR.drawEye(c, size / 2, size / 2, r, spec, still ? 0 : t, { lid: lid, spin: !still, quality: q.id });
      if (p < 1) raf(frame); else end(job);
    }
    st.live.push(job);
    while (st.live.length > q.maxLive) { var o = st.live.shift(); o.stop = true; }
    raf(frame);
    return job;
  }
  function end(job) { job.stop = true; var i = st.live.indexOf(job); if (i >= 0) st.live.splice(i, 1); }

  function mkCanvas(px) {
    var d = doc(), cv = d.createElement("canvas"), dpr = Math.min(2, W.devicePixelRatio || 1);
    cv.width = Math.round(px * dpr); cv.height = cv.width; cv.className = "sl134eye";
    cv.style.cssText = "width:" + px + "px;height:" + px + "px;display:block;margin:4px auto 0;pointer-events:none";
    cv.setAttribute("aria-hidden", "true"); return cv;
  }
  /* the game's own card first; our own card only as a fallback (never both) */
  function newestCard(after) {
    var d = doc(); if (!d || !d.querySelectorAll) return null;
    var all = d.querySelectorAll(".pgCard"); for (var i = all.length - 1; i >= 0; i--) { var el = all[i]; if (!el.__sl134seen && !el.querySelector(".sl134eye")) return el; }
    return null;
  }
  function ownCard(row) {
    var d = doc(); if (!d || !d.body) return null;
    var old = d.getElementById("sl134card"); if (old && old.parentNode) old.parentNode.removeChild(old);
    var box = d.createElement("div"); box.id = "sl134card"; box.setAttribute("role", "status"); box.setAttribute("aria-live", "polite");
    box.style.cssText = "position:fixed;left:50%;top:18%;transform:translateX(-50%);z-index:9998;pointer-events:none;background:rgba(12,4,8,.92);" +
      "border:1px solid rgba(220,30,40,.55);border-radius:14px;padding:10px 18px 12px;color:#ffd9d4;font:600 13px system-ui,sans-serif;text-align:center;" +
      "box-shadow:0 8px 28px rgba(0,0,0,.6);max-width:86vw;transition:opacity .4s";
    var k = d.createElement("div"); k.style.cssText = "font-size:10px;letter-spacing:.18em;color:#ff6a5a"; k.textContent = "EYE EVOLUTION";
    var tt = d.createElement("div"); tt.style.cssText = "font-size:15px;margin-top:2px"; tt.textContent = row.label;
    var ds = d.createElement("div"); ds.style.cssText = "font-weight:400;font-size:12px;opacity:.85;margin-top:2px"; ds.textContent = row.desc;
    box.appendChild(k); box.appendChild(tt); d.body.appendChild(box);
    var cv = mkCanvas(72); box.appendChild(cv); box.appendChild(ds);
    setTimeout(function () { box.style.opacity = "0"; setTimeout(function () { if (box.parentNode) box.parentNode.removeChild(box); }, 450); }, 3600);
    return { box: box, cv: cv };
  }

  function onEvolve(ev) {
    if (!on() || !D || !DR) return false;
    ev = ev || {};
    var id = stageId(ev.eye, ev.stage); if (!id) return false;
    var row = stageRow(id); if (!row) return false;
    st.last = { id: id, eye: ev.eye, stage: ev.stage, at: Date.now() };
    if (!doc()) return true;
    var t0 = Date.now();
    (function look() {
      if (!on()) return;
      var el = newestCard();
      if (el) { el.__sl134seen = true; var cv = mkCanvas(64); try { el.appendChild(cv); animate(cv, id, 2.4); st.cards++; } catch (e) {} return; }
      if (Date.now() - t0 > 1500) { var oc = ownCard(row); if (oc) { animate(oc.cv, id, 2.4); st.cards++; } return; }
      setTimeout(look, 120);
    })();
    return true;
  }

  /* ---------- binding to the game's bus (game.js is a module the page adds later) ---------- */
  function bind() {
    if (st.bound) return true;
    var f = W.__SL2cctx, ctx = null;
    try { if (typeof f === "function") ctx = f(); } catch (e) {}
    var bus = ctx && ctx.bus;
    if (!bus || typeof bus.on !== "function") return false;
    bus.on("eyeEvolve", function (e) { try { onEvolve(e); } catch (x) { try { console.warn("eye134", x); } catch (y) {} } });
    st.bound = true; return true;
  }
  function boot() {
    if (st.timer || st.bound) return;
    if (bind()) return;
    st.timer = setInterval(function () { if (bind() || ++st.tries > 180) { clearInterval(st.timer); st.timer = null; } }, 1000);
  }

  function setLS(v) { try { if (W.localStorage) { if (v == null) W.localStorage.removeItem("slEye134"); else W.localStorage.setItem("slEye134", v); } } catch (e) {} }
  W.__SL134 = {
    VER: "up134",
    on: on,
    /* opt in: names come back at once, cards on the next real stage-up */
    enable: function () { W.__slEye134 = true; setLS("1"); if (H) H.reapply(); boot(); return on(); },
    /* opt out: every renamed field is restored exactly, any live animation stops */
    disable: function () { W.__slEye134 = false; setLS("0"); if (H) H.restore(); st.live.slice().forEach(end); var d = doc(), b = d && d.getElementById && d.getElementById("sl134card"); if (b && b.parentNode) b.parentNode.removeChild(b); return on(); },
    off: function () { return W.__SL134.disable(); },
    stageId: stageId, stageOf: stageOf, stageRow: stageRow, specFor: specFor,
    data: D, draw: DR, hook: H,
    state: function () { return { on: on(), bound: st.bound, live: st.live.length, cards: st.cards, last: st.last, renamed: H ? H.count() : 0 }; },
    _onEvolve: onEvolve, _bind: bind
  };
  if (!W.__slEye134NoBoot) boot();
})();
