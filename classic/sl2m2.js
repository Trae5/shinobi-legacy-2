/* sl2m2.js - SL2 module 2 "THE LAST SHINOBI": the live final event engine (25 minutes, Fri Dec 18 2026 16:15-16:40 UTC).
   Needs sl2m2_data.js (words, timeline) and sl2m2_lock.js (clock + the post-event lock). Classic script, no game.js edits.
   Timeline (seconds after T.END): Act I THE GATHERING 0-240, Act II FIVE NATIONS FALL 240-960 (5 phases x 144 s),
   Act III BETRAYAL 960-1260, Act IV THE FINAL SACRIFICE 1260-1500; at 1500 sl2m2_lock.js saves, writes the legacy
   record and locks the world. Everyone runs the same absolute timeline (server-synced clock), so a late joiner lands
   on the current beat; lines and cards already past are skipped, lasting effects (dark sky, cracks, light) applied.
   Acts I, III, IV are cinematic: HUD hidden (body.cineOn), letterbox, input off, skippable cards (skipping hides the
   card; the shared clock keeps going). Movement and combat only in Act II: Origin constructs (the game's own rogue
   enemy, capped, never respawn, removed at the end of each phase). Progress is time-driven plus your kills and
   cannot fail.
   Cost: one 4 Hz timer for the story; a small rAF only while 3D pieces exist (no allocations in it). Low tier
   (window.__slLite163, or quality low/medium, or safe mode __slSafe176On) gets 2D overlays only. After 3 errors in
   the 3D layer it is dropped and the 2D cards carry the story on.
   Kill switch: localStorage.slSL2m2="0" / window.__slSL2m2=false (also turns the lock off).
   Debug: SL2m2Lock.setTime(iso) or localStorage.slSL2m1Time. Preview: SL2m2.demo.preview() (2D only, writes nothing).
   window.SL2m2 = { VERSION, sec, act, state, stop, demo }. */
(function () {
  "use strict";
  var W = window, D = document;
  if (W.SL2m2) return;
  var VERSION = "sl2m2-1";
  var DATA = W.SL2m2Data, LOCK = W.SL2m2Lock;
  function lsg(k) { try { return W.localStorage ? W.localStorage.getItem(k) : null; } catch (e) { return null; } }
  function killed() { return W.__slSL2m2 === false || lsg("slSL2m2") === "0"; }
  if (!DATA || !LOCK) { W.SL2m2 = { VERSION: VERSION, off: true, why: "missing data or lock" }; return; }
  var END = LOCK.T.END, ALL = DATA.T.ALL, PL = DATA.PHASE_LEN, BEATS = DATA.BEATS;

  var S = {
    on: false, stopped: null, sec: -1, last: -1, act: null, actsSeen: [], joinedAt: null, bi: 0,
    phase: -1, phaseT0: 0, kills: 0, phaseKills: 0, prog: 0, spawned: [], spawnT: 0, encErr: 0,
    fx: { darken: 0, collapse: 0, relics: 0, light: 0, black: 0, silence: 0, seal: 0, gather: 0 },
    cine: false, cineSkipped: {}, tier: "full", dead3d: 0, errs: 0, errs3: 0, lastErr: null,
    card: null, cardUntil: 0, sub: null, subUntil: 0, shown: { cards: 0, lines: 0, toasts: 0, phases: 0 }, demo: false, moved: 0, ended: false
  };
  function err(e, three) { S.errs++; S.lastErr = String(e && e.message || e).slice(0, 200); if (three && ++S.errs3 >= 3 && !S.dead3d) { S.dead3d = 1; dispose3d(); } }

  /* ---------------- game access */
  function SL() { return W.SL || null; }
  function game() { var s = SL(); return s && s.game || null; }
  /* up181: while the event runs a directional light's shadow may go off but never back on. Each castShadow flip makes
     three.js recompile every material in the world (30+ shader programs in one frame = the worst hitch on a weak GPU),
     and the game's Auto quality flips it whenever it crosses the medium/low line. Kill: localStorage.slSL2m2Hold181="0". */
  var G181 = { off: lsg("slSL2m2Hold181") === "0", scene: null, t: 0, n: 0, blocked: 0, err: null };
  function hold181() { return S.on && !S.demo && !G181.off && !killed(); }
  function guard181() {
    var g = game(); if (G181.off || !g || !g.scene) return; G181.scene = g.scene; G181.t = 0;
    try {
      g.scene.traverse(function (o) {
        if (!o || !o.isDirectionalLight || o.__sl181) return;
        var d = Object.getOwnPropertyDescriptor(o, "castShadow"); if (!d || !d.configurable || !("value" in d)) return;
        var v = d.value; o.__sl181 = 1; G181.n++;
        Object.defineProperty(o, "castShadow", { configurable: true, enumerable: true, get: function () { return v; },
          set: function (x) { if (x && !v && hold181()) { G181.blocked++; return; } v = x; } });
      });
    } catch (e) { G181.err = String(e && e.message || e).slice(0, 120); G181.off = true; }
  }
  function player() { var g = game(); return g && g.player || null; }
  function playing() { if (S.demo) return true; var s = SL(); return !!(s && s.playing && s.game && s.game.player); }
  var CTX = null, ctxT = 0;
  function cctx() { var n = Date.now(); if (!CTX || n - ctxT > 5000) { ctxT = n; try { CTX = typeof W.__SL2cctx === "function" ? W.__SL2cctx() : null; } catch (e) { CTX = null; } } return CTX; }
  function tierNow() {
    var f = lsg("slSL2m2Tier"); if (f === "low" || f === "full") return f;
    if (S.demo || W.__slLite163 || W.__slSafe176On) return "low";
    var g = game(), q = g && g.quality; if (q === "low" || q === "medium") return "low"; return "full";
  }
  function tone(a, b, c, d, e) { try { var s = W.__slSynth; s && s.tone(a, b, c, d, e, 0); } catch (x) {} }
  function shake(a) { try { if (S.tier !== "full") return; var g = game(); g && typeof g.shake === "function" && g.shake(a); } catch (e) {} }
  function busToast(text) { try { var c = cctx(); if (c && c.bus) { c.bus.emit("toast", { text: text }); return true; } } catch (e) {} return false; }

  /* ---------------- 2D layer */
  var CSS =
    "#sl2m2{position:fixed;inset:0;pointer-events:none;z-index:9400;font-family:Georgia,'Times New Roman',serif;color:#f2ece0}" +
    "#sl2m2 .tint,#sl2m2 .crack,#sl2m2 .light,#sl2m2 .black{position:absolute;inset:0;opacity:0;transition:opacity 3s}" +
    "#sl2m2 .tint{background:radial-gradient(ellipse at 50% 30%,rgba(40,10,60,.15),rgba(6,2,14,.62))}" +
    "#sl2m2 .crack{background:linear-gradient(115deg,transparent 47.6%,rgba(255,90,60,.55) 48%,transparent 48.5%),linear-gradient(62deg,transparent 30%,rgba(255,120,60,.4) 30.3%,transparent 30.7%),linear-gradient(160deg,transparent 70%,rgba(255,70,50,.45) 70.25%,transparent 70.6%);mix-blend-mode:screen}" +
    "#sl2m2 .light{background:radial-gradient(circle at 50% 45%,#fff,rgba(255,248,230,.96) 45%,rgba(255,240,210,.9));transition:opacity 6s}" +
    "#sl2m2 .black{background:#000;transition:opacity 4s}" +
    "#sl2m2.f-darken .tint,#sl2m2.f-collapse .crack{opacity:1}#sl2m2.f-light .light{opacity:1}#sl2m2.f-black .black{opacity:1}" +
    "#sl2m2 .flash{position:absolute;inset:0;background:rgba(255,40,30,.35);opacity:0}#sl2m2 .flash.go{animation:sl2m2fl .9s ease-out}" +
    "#sl2m2 .lb{position:absolute;left:0;right:0;height:0;background:#000;transition:height .8s}#sl2m2 .lb.t{top:0}#sl2m2 .lb.b{bottom:0}" +
    "#sl2m2.cine .lb{height:9vh}" +
    "#sl2m2 .card{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;opacity:0;transition:opacity 1.2s;background:rgba(0,0,0,.55)}" +
    "#sl2m2 .card.final{background:#000}#sl2m2 .card.on{opacity:1}" +
    "#sl2m2 .card i{font-style:normal;font-size:12px;letter-spacing:.5em;color:#d8b46a}#sl2m2 .card b{margin-top:10px;font-size:clamp(16px,3vh,24px);letter-spacing:.4em;color:#fff}" +
    "#sl2m2 .card span{margin-top:10px;font-size:clamp(22px,5vh,46px);letter-spacing:.16em;color:#fff;text-shadow:0 0 22px rgba(200,140,255,.45);padding:0 18px}" +
    "#sl2m2 .sub{position:absolute;left:50%;bottom:12vh;bottom:max(12vh,calc(9vh + 46px));transform:translateX(-50%);max-width:min(820px,88vw);text-align:center;opacity:0;transition:opacity .5s;" +
    "background:rgba(4,3,10,.72);border-radius:10px;padding:9px 16px}#sl2m2 .sub.on{opacity:1}" +
    "#sl2m2 .sub em{display:block;font-style:normal;font-size:11px;letter-spacing:.3em}#sl2m2 .sub p{margin:4px 0 0;font-size:clamp(14px,2.3vh,19px);line-height:1.4}" +
    "#sl2m2 .sub.big p{font-size:clamp(17px,3vh,26px);letter-spacing:.04em}" +
    "#sl2m2 .obj{position:absolute;left:50%;top:70px;transform:translateX(-50%);min-width:min(380px,80vw);text-align:center;opacity:0;transition:opacity .5s;" +
    "background:rgba(10,6,20,.8);border:1px solid rgba(216,180,106,.5);border-radius:10px;padding:7px 14px}#sl2m2 .obj.on{opacity:1}" +
    "#sl2m2 .obj b{display:block;font-size:12px;letter-spacing:.24em;color:#ffe3a8}#sl2m2 .obj span{display:block;font-size:12px;opacity:.85;margin-top:2px}" +
    "#sl2m2 .obj u{display:block;height:4px;margin-top:6px;border-radius:2px;background:rgba(255,255,255,.12);overflow:hidden}" +
    "#sl2m2 .obj u s{display:block;height:100%;width:100%;background:linear-gradient(90deg,#d8b46a,#ffe3a8);transform-origin:0 50%;transform:scaleX(0);transition:transform .3s}" +
    "#sl2m2 .skip{position:absolute;right:16px;bottom:calc(9vh + 12px);pointer-events:auto;cursor:pointer;display:none;font:inherit;font-size:11px;letter-spacing:.2em;" +
    "padding:5px 10px;border-radius:7px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.5);color:#fff}#sl2m2.cine .skip.on{display:block}" +
    "#sl2m2 .seal{position:absolute;inset:0;opacity:0;transition:opacity 2s;background:conic-gradient(from 0deg at 50% 60%,#7fd36a33,#e8c27a33,#9ec7c933,#d8e6ff33,#c9a98a33,#7fd36a33)}#sl2m2.f-seal .seal{opacity:1}" +
    "#sl2m2.lo *{transition-duration:.01s!important}" +
    "@keyframes sl2m2fl{0%{opacity:1}100%{opacity:0}}";
  var UI = null;
  function mk(tag, cls, par) { var e = D.createElement(tag); if (cls) e.className = cls; par && par.appendChild(e); return e; }
  function ui() {
    if (UI && UI.root.parentNode) return UI;
    if (!D.body) return null;
    if (!D.getElementById("sl2m2Css")) { var st = mk("style"); st.id = "sl2m2Css"; st.textContent = CSS; (D.head || D.body).appendChild(st); }
    var r = mk("div"); r.id = "sl2m2";
    var u = { root: r };
    mk("div", "tint", r); mk("div", "crack", r); mk("div", "seal", r); u.flash = mk("div", "flash", r); mk("div", "light", r); mk("div", "black", r);
    mk("div", "lb t", r); mk("div", "lb b", r);
    u.obj = mk("div", "obj", r); u.objB = mk("b", null, u.obj); u.objS = mk("span", null, u.obj); var bar = mk("u", null, u.obj); u.bar = mk("s", null, bar);
    u.sub = mk("div", "sub", r); u.subW = mk("em", null, u.sub); u.subP = mk("p", null, u.sub);
    u.card = mk("div", "card", r); u.cK = mk("i", null, u.card); u.cH = mk("b", null, u.card); u.cS = mk("span", null, u.card);
    u.skip = mk("button", "skip", r); u.skip.type = "button"; u.skip.textContent = "SKIP \u25B8";
    u.skip.addEventListener("click", function (e) { try { e.stopPropagation(); } catch (x) {} skip(); });
    D.body.appendChild(r); UI = u; return u;
  }
  function cls(name, on) { var u = ui(); if (u) u.root.classList.toggle(name, !!on); }
  function showCard(b) {
    var u = ui(); if (!u) return; S.shown.cards++;
    u.cK.textContent = b.k || ""; u.cH.textContent = b.h || ""; u.cS.textContent = b.s || "";
    u.card.classList.toggle("final", !!b.final); u.card.classList.add("on"); S.card = b; S.cardUntil = S.sec + (b.d || 5);
    u.skip.classList.toggle("on", !b.final);
    tone("sine", b.final ? 70 : 110, b.final ? 40 : 55, b.final ? 3 : 1.4, b.final ? .12 : .18);
  }
  function hideCard() { var u = ui(); if (u) { u.card.classList.remove("on"); u.skip.classList.remove("on"); } S.card = null; }
  function showSub(who, text, big, dur) {
    var u = ui(); if (!u) return;
    u.subW.textContent = who ? (who.name + (who.title ? " \u2022 " + who.title : "")) : ""; u.subW.style.color = who && who.color || "#d8b46a";
    u.subP.textContent = text; u.sub.classList.toggle("big", !!big); u.sub.classList.add("on");
    S.sub = text; S.subUntil = S.sec + (dur || Math.min(14, 4 + text.length / 14));
    if (S.cine) u.skip.classList.add("on");
  }
  function hideSub() { var u = ui(); if (u) u.sub.classList.remove("on"); S.sub = null; }
  function skip() { if (S.card && !S.card.final) hideCard(); else hideSub(); var u = ui(); if (u && !S.card && !S.sub) u.skip.classList.remove("on"); }
  function note(text) { S.shown.toasts++; if (S.cine || S.demo || !busToast(text)) showSub(null, text, false, 5); }

  /* ---------------- cinematic mode (Acts I, III, IV) */
  var CINE = { update: function () {}, end: function () { cineOff(true); }, get t() { return S.sec; }, seek: function () {} };
  function cineOn() {
    if (S.cine || S.cineSkipped[S.act]) return;
    S.cine = true; cls("cine", true);
    if (S.demo) return;
    try { D.body.classList.add("cineOn"); } catch (e) {}
    var s = SL(); if (!s) return;
    try { if (!s.cineActive) { s.cineActive = true; s.cine = CINE; } } catch (e) {}
    try { if (s.input) { S.inTaken = s.input.enabled !== false; s.input.enabled = false; s.input.releaseLock && s.input.releaseLock(); } } catch (e) {}
  }
  function cineOff(byGame) {
    if (!S.cine) return; S.cine = false; cls("cine", false);
    if (byGame) S.cineSkipped[S.act] = true;
    if (S.demo) return;
    try { D.body.classList.remove("cineOn"); } catch (e) {}
    var s = SL(); if (!s) return;
    try { if (s.cine === CINE) { s.cineActive = false; s.cine = null; } } catch (e) {}
    try { if (s.input && (S.inTaken || s.playing) && !s.menuOpen && !(s.hud && s.hud.dialogOpen)) s.input.enabled = true; } catch (e) {}
    S.inTaken = false;
  }

  /* ---------------- 3D (full tier only, a few pieces, disposed at the end)
     CP7: nothing pops, slides or passes through anything. The pillars stand still on the terrain under each one and rise
     out of the ground at the gathering (already standing on a late join), sink back at the light; beams grow up out of the
     pillars at the seal; the ring fades in and turns in place. The player and the constructs are kept out of the pillars
     (they have no game collider, and adding one would leave an invisible wall after the event). Constructs grow in where
     they appear and shrink away when a phase clears them, instead of popping. */
  var X = null, raf = 0, rafT = 0, FXL = [];
  var PIL_R = 0.7, PIL_RING = 10;
  function T3() { var c = cctx(); return c && c.T3 || null; }
  function arenaXZ() { var c = cctx(), L = c && c.LOC && c.LOC.arena; return L && L.length >= 2 ? L : [0, -168]; }
  function ground(x, z) { try { var c = cctx(); if (c && typeof c.groundAt === "function") { var y = +c.groundAt(x, z); if (isFinite(y)) return y; } } catch (e) {} return 0; }
  function can3d() { return S.tier === "full" && !S.dead3d && !S.demo && !W.__slSafe176On && !!T3() && !!(game() && game().scene); }
  function sm(x) { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }
  function pilXZ(i) { var A = arenaXZ(), a = i / DATA.LEADERS.length * Math.PI * 2; return [A[0] + Math.cos(a) * PIL_RING, A[1] + Math.sin(a) * PIL_RING]; }
  function build3d() {
    if (X || !can3d()) return X;
    try {
      var T = T3(), g = game(), A = arenaXZ(), y0 = ground(A[0], A[1]);
      var x = { g: g, root: new T.Group(), pil: [], beams: [], made: [], ring: null, rise: S.sec > 11 ? 1 : 0, bk: 0, rk: 0 };
      x.root.position.set(A[0], y0, A[1]); g.scene.add(x.root);
      var pg = new T.CylinderGeometry(0.5, PIL_R, 4, 8), bg = new T.CylinderGeometry(0.35, 0.35, 60, 8, 1, true); x.made.push(pg, bg);
      bg.translate(0, 30, 0); // beam grows from its foot (inside the pillar) upwards
      for (var i = 0; i < DATA.LEADERS.length; i++) {
        var col = new T.Color(DATA.LEADERS[i].color), a = i / DATA.LEADERS.length * Math.PI * 2, P = pilXZ(i), gy = ground(P[0], P[1]) - y0;
        var pm = new T.MeshBasicMaterial({ color: col, transparent: true, opacity: .85 }), p = new T.Mesh(pg, pm);
        p.position.set(Math.cos(a) * PIL_RING, 2 + gy, Math.sin(a) * PIL_RING); p.userData.gy = gy; x.root.add(p); x.pil.push(p); x.made.push(pm);
        var bm = new T.MeshBasicMaterial({ color: col, transparent: true, opacity: .5, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }), b = new T.Mesh(bg, bm);
        b.position.set(Math.cos(a) * PIL_RING, gy + 1, Math.sin(a) * PIL_RING); b.visible = false; b.scale.set(1, 0.001, 1); x.root.add(b); x.beams.push(b); x.made.push(bm);
      }
      var rg = new T.RingGeometry(9, 10.5, 40), rm = new T.MeshBasicMaterial({ color: 0xffe3a8, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide });
      x.ring = new T.Mesh(rg, rm); x.ring.rotation.x = -Math.PI / 2; x.ring.position.y = ringY(A, y0); x.ring.visible = false; x.root.add(x.ring); x.made.push(rg, rm);
      X = x; pose3d(0); startRaf(); return X;
    } catch (e) { err(e, true); dispose3d(); return null; }
  }
  function ringY(A, y0) { // CP7: the flat seal ring sits just above the highest terrain under it (never cut by a slope)
    var hi = -1e9; for (var k = 0; k < 32; k++) { var a = k / 32 * Math.PI * 2; for (var rr = 9; rr <= 10.51; rr += .75) { var g = ground(A[0] + Math.cos(a) * rr, A[1] + Math.sin(a) * rr); if (isFinite(g)) hi = Math.max(hi, g); } }
    return (hi > -1e8 ? hi - y0 : 0) + .1;
  }
  function dispose3d() {
    if (!X) return;
    try { X.root.parent && X.root.parent.remove(X.root); } catch (e) {}
    for (var i = 0; i < X.made.length; i++) { try { X.made[i].dispose && X.made[i].dispose(); } catch (e) {} }
    X = null; if (!FXL.length) stopRaf();
  }
  function pose3d(dt) { // eases the pieces toward what the story wants; dt 0 = place as they are now
    var f = S.fx, k = dt ? Math.min(1, dt / 2) : 0, kb = dt ? Math.min(1, dt / 1.5) : 0;
    var wantR = f.light ? 0 : 1, wantB = f.seal && !f.light ? 1 : 0;
    if (dt) { X.rise += Math.max(-k, Math.min(k, wantR - X.rise)); X.bk += Math.max(-kb, Math.min(kb, wantB - X.bk)); X.rk += Math.max(-kb, Math.min(kb, (f.seal ? 1 : 0) - X.rk)); }
    var r = sm(X.rise), b = sm(X.bk);
    for (var i = 0; i < X.pil.length; i++) { var p = X.pil[i]; p.visible = X.rise > 0.002; p.position.y = p.userData.gy + 2 - 4.2 * (1 - r); }
    for (var j = 0; j < X.beams.length; j++) { var be = X.beams[j]; be.visible = X.bk > 0.002 && X.rise > 0.5; be.scale.y = Math.max(0.001, b); }
    X.ring.visible = X.rk > 0.002; X.ring.material.opacity = (.4 + .2 * Math.sin((rafT || 0) * 2)) * sm(X.rk);
  }
  function keepOut(u, P, rr) { // push a unit out of a pillar it walked into (same rule the game uses for its own colliders)
    if (!u || !u.pos) return; var dx = u.pos.x - P[0], dz = u.pos.z - P[1], d = Math.sqrt(dx * dx + dz * dz), m = rr + (u.radius || .45);
    if (d < m) { if (d < 1e-4) { dx = 1; dz = 0; d = 1; } u.pos.x = P[0] + dx / d * m; u.pos.z = P[1] + dz / d * m; }
  }
  function frame(ts) {
    raf = 0; var keep = false;
    var t = (ts || 0) / 1000, dt = rafT ? Math.min(.1, Math.max(0, t - rafT)) : 0; rafT = t;
    if (X) {
      try {
        if (X.g !== game() || !X.root.parent) dispose3d();
        else {
          keep = true; pose3d(dt); X.ring.rotation.z += dt * .05;
          for (var i = 0; i < X.beams.length; i++) if (X.beams[i].visible) X.beams[i].material.opacity = .35 + .2 * Math.sin(t * 3 + i);
          if (X.rise > 0.3) { var g = game(), es = g && g.enemies || [];
            for (var q = 0; q < X.pil.length; q++) { var P = pilXZ(q); keepOut(player(), P, PIL_R); for (var e = 0; e < es.length; e++) keepOut(es[e], P, PIL_R); } }
        }
      } catch (e) { err(e, true); }
    }
    for (var n = FXL.length - 1; n >= 0; n--) { var a = FXL[n]; a.t += dt; var u = a.u, ro = u && u.model && u.model.root, k = sm(a.t / a.d);
      try {
        if (a.out) { if (ro) ro.scale.setScalar(Math.max(0.01, a.s0 * (1 - k))); if (k >= 1) { u.remove && u.remove(); FXL.splice(n, 1); } }
        else { if (ro) ro.scale.setScalar(Math.max(0.01, a.s0 * k)); if (k >= 1 || u.dead) { if (ro) ro.scale.setScalar(a.s0); FXL.splice(n, 1); } }
      } catch (e) { FXL.splice(n, 1); }
    }
    if (keep || FXL.length) raf = requestAnimationFrame(frame);
  }
  function startRaf() { if (!raf && typeof requestAnimationFrame === "function") { rafT = 0; raf = requestAnimationFrame(frame); } }
  function stopRaf() { if (raf && typeof cancelAnimationFrame === "function") cancelAnimationFrame(raf); raf = 0; }
  function unitFx(u, out) { // grow in / shrink away; without a frame loop (or a model) it simply happens at once
    var ro = u && u.model && u.model.root; if (!ro || typeof requestAnimationFrame !== "function") { if (out) u.remove && u.remove(); return; }
    for (var i = 0; i < FXL.length; i++) if (FXL[i].u === u) { FXL[i].out = out; FXL[i].t = 0; FXL[i].d = out ? .5 : .6; startRaf(); return; }
    var s0 = ro.scale && ro.scale.x || 1; if (!out) ro.scale.setScalar(0.01);
    FXL.push({ u: u, out: out, t: 0, d: out ? .5 : .6, s0: s0 }); startRaf();
  }
  function flushFx() { for (var i = 0; i < FXL.length; i++) { var a = FXL[i]; try { if (a.out) a.u.remove && a.u.remove(); else a.u.model.root.scale.setScalar(a.s0); } catch (e) {} } FXL = []; }
  function apply3d() {
    try {
      if (!S.fx.gather || S.fx.black) { dispose3d(); return; }
      var x = build3d(); if (!x) return;
    } catch (e) { err(e, true); }
  }

  /* ---------------- effects */
  var musicPrev = null;
  function setSilence(on) {
    try {
      var b = typeof W.__slMusicBus === "function" ? W.__slMusicBus() : null; if (!b || !b.gain) return;
      if (on && musicPrev == null) { musicPrev = b.gain.value; b.gain.value = 0; }
      else if (!on && musicPrev != null) { b.gain.value = musicPrev; musicPrev = null; }
    } catch (e) {}
  }
  function fxApply(id, live) {
    if (id === "quake" || id === "relics") { if (live) { shake(id === "quake" ? .5 : .35); flash(); tone("sawtooth", 60, 30, 1.2, .12); } if (id === "relics") S.fx.relics = 1; }
    else if (id in S.fx) S.fx[id] = 1;
    if (live && id === "seal") tone("sine", 220, 440, 3, .1);
    if (live && id === "light") tone("sine", 880, 1760, 2.5, .08);
    if (live && id === "collapse") shake(.6);
    renderFx();
  }
  function renderFx() {
    var f = S.fx; cls("f-darken", f.darken && !f.light); cls("f-collapse", f.collapse && !f.light); cls("f-seal", f.seal && !f.light); cls("f-light", f.light && !f.black); cls("f-black", f.black);
    setSilence(!!f.silence); apply3d();
  }
  function flash() { var u = ui(); if (!u) return; u.flash.classList.remove("go"); void u.flash.offsetWidth; u.flash.classList.add("go"); }
  function moveToArena() {
    if (S.demo || S.moved) return; S.moved = 1;
    try {
      var p = player(); if (!p || !p.pos) return; var A = arenaXZ(), a = Math.random() * Math.PI * 2, r = 4 + Math.random() * 4.5; // inside the pillar ring (r 10), never in a pillar
      var x = A[0] + Math.cos(a) * r, z = A[1] + Math.sin(a) * r; p.pos.set(x, ground(x, z) + .2, z); p.vel && p.vel.set(0, 0, 0);
      var g = game(); if (g && g.cam) g.cam.first = true;
    } catch (e) { err(e); }
  }

  /* ---------------- Act II encounter */
  function capNow() { return S.tier === "full" ? 6 : 3; }
  function alive(u) { return u && !u.dead && u.hp > 0; }
  function spawnOne() {
    var c = cctx(), g = game(), p = player(); if (!c || !c.Enemy || !g || !p || !p.pos || !g.enemies) return false;
    var home = p.pos.clone(), hx = 0, hz = 0;
    for (var tr = 0; tr < 16; tr++) { var a = Math.random() * Math.PI * 2, r = 14 + Math.random() * 8; hx = p.pos.x + Math.cos(a) * r; hz = p.pos.z + Math.sin(a) * r; if (clearSpot(hx, hz)) break; }
    home.x = hx; home.z = hz; home.y = 0;
    var lv = 1; try { lv = Math.max(1, Math.round((SL().profile && SL().profile.level || 10) - 2)); } catch (e) {}
    var u = new c.Enemy(g, { kind: "rogue", home: home, level: lv, outline: g.quality === "high" });
    u.adminSpawn = true; u.sl2m2 = 1; u.name = "Origin Construct";
    try { if (u.maxHp) { u.maxHp = u.hp = Math.max(1, Math.round(u.maxHp * .6)); } } catch (e) {}
    g.enemies.push(u); S.spawned.push(u); unitFx(u, false); return true;
  }
  function clearSpot(x, z) { // CP7: never spawn a construct inside a shrine pillar, a gate post, an event pillar or another construct
    var A = arenaXZ(), m = .45 + .35, i, a;
    for (i = 0; i < 8; i++) { if (i === 2) continue; a = i / 8 * Math.PI * 2; if (Math.hypot(x - A[0] - Math.cos(a) * 18, z - A[1] - Math.sin(a) * 18) < .9 + m) return false; }
    if (Math.hypot(x - A[0] - 3, z - A[1] - 18) < .45 + m || Math.hypot(x - A[0] + 3, z - A[1] - 18) < .45 + m) return false;
    for (i = 0; i < DATA.LEADERS.length; i++) { var P = pilXZ(i); if (Math.hypot(x - P[0], z - P[1]) < PIL_R + m) return false; }
    for (i = 0; i < S.spawned.length; i++) { var u = S.spawned[i]; if (u && u.pos && Math.hypot(x - u.pos.x, z - u.pos.z) < 2) return false; }
    return true;
  }
  function clearEnemies(now) { // a phase change lets live constructs shrink away (out of the fight at once); stop/lock removes at once
    var g = game(), list = S.spawned; S.spawned = [];
    for (var i = 0; i < list.length; i++) {
      var u = list[i];
      try { if (g && g.enemies) { var k = g.enemies.indexOf(u); if (k >= 0) { g.enemies.splice(k, 1); if (now || !alive(u)) u.remove && u.remove(); else unitFx(u, true); } } } catch (e) { err(e); }
    }
    if (now) flushFx();
  }
  function encounter() {
    if (S.phase < 0) return;
    var el = S.sec - S.phaseT0;
    // kills: count once each
    for (var i = S.spawned.length - 1; i >= 0; i--) {
      var u = S.spawned[i]; if (!u) { S.spawned.splice(i, 1); continue; }
      if (!alive(u)) { if (!u.__sl2m2k) { u.__sl2m2k = 1; S.kills++; S.phaseKills++; } var g = game(); if (!g || !g.enemies || g.enemies.indexOf(u) < 0) S.spawned.splice(i, 1); }
    }
    S.prog = Math.max(S.prog, Math.min(.99, el / PL * .85 + S.phaseKills * .04));
    if (el >= PL - 6) S.prog = 1;
    var u2 = ui(); if (u2) u2.bar.style.transform = "scaleX(" + S.prog.toFixed(3) + ")";
    if (S.demo || S.encErr >= 3 || el >= PL - 10) return;
    if (S.sec >= S.spawnT) {
      S.spawnT = S.sec + 4; var live = 0; for (var j = 0; j < S.spawned.length; j++) if (alive(S.spawned[j])) live++;
      if (live < capNow()) { try { spawnOne(); } catch (e) { S.encErr++; err(e); } }
    }
  }
  function startPhase(n) {
    if (n === S.phase) return; clearEnemies();
    S.phase = n; S.phaseT0 = 240 + n * PL; S.prog = 0; S.phaseKills = 0; S.spawnT = S.sec + 3; S.shown.phases++;
    var P = DATA.PHASES[n], u = ui(); if (!u) return;
    u.objB.textContent = "PHASE " + (n + 1) + " OF 5 \u2022 " + P.title; u.objS.textContent = P.obj; u.obj.classList.add("on");
    if (S.sec - S.phaseT0 < 8) tone("triangle", 330, 495, .5, .12);
  }
  function endPhases() { clearEnemies(); S.phase = -1; var u = ui(); u && u.obj.classList.remove("on"); }

  /* ---------------- the runner */
  function actAt(sec) { var A = DATA.ACTS; for (var i = A.length - 1; i >= 0; i--) if (sec >= A[i].from) return A[i].id; return null; }
  function runBeat(b, live) {
    if (b.kind === "fx") fxApply(b.fx, live);
    else if (b.kind === "move") moveToArena();
    else if (b.kind === "phase") startPhase(b.n);
    else if (!live) return;
    else if (b.kind === "card") { hideSub(); showCard(b); }
    else if (b.kind === "line") { S.shown.lines++; showSub(b.who, b.x, b.big, b.d); if (b.who && b.who.name === DATA.ORIGIN.name) tone("sine", 82, 61, 2, .1); }
    else if (b.kind === "toast") note(b.x);
  }
  function resetTo(sec) { // clock moved backwards (debug only): rebuild the state from zero
    clearEnemies(); endPhases(); hideCard(); hideSub();
    for (var k in S.fx) S.fx[k] = 0; S.bi = 0; S.moved = 0; S.cineSkipped = {}; renderFx();
  }
  function catchUp(sec) { // late join or a jump: lasting effects only, then the act card if the act already started
    var lastCard = null;
    while (S.bi < BEATS.length && BEATS[S.bi].t <= sec - 2) { var b = BEATS[S.bi++]; if (b.kind === "card") lastCard = b; runBeat(b, false); }
    if (S.phase >= 0 && sec >= 240 + (S.phase + 1) * PL) endPhases();
    var n = sec >= 240 && sec < 960 ? Math.floor((sec - 240) / PL) : -1; if (n >= 0) startPhase(n);
    if (lastCard && !lastCard.final && S.fx.black === 0) showCard({ k: "THE LAST SHINOBI \u2022 JOINING", h: lastCard.h, s: lastCard.s, d: 4 });
    else if (lastCard && lastCard.final) showCard(lastCard);
  }
  function step() {
    if (killed()) { if (S.on) stop("kill"); return; }
    if (S.stopped === "lock" && !S.demo) return;
    var now = S.demo ? demoNow() : LOCK.eventNow(), sec = (now - END) / 1000;
    if (sec < 0 || sec >= ALL) { if (S.on) stop(sec < 0 ? "before" : "end"); return; }
    if (!playing()) return;
    try {
      if (!S.on) { S.on = true; S.tier = tierNow(); cls("lo", S.tier !== "full"); S.last = -1; }
      if (S.joinedAt == null && !S.demo) S.joinedAt = Math.round(now);
      S.sec = sec;
      if (!S.demo && !G181.off) { var g181 = game(); if (g181 && (g181.scene !== G181.scene || ++G181.t >= 40)) guard181(); }
      if (S.last >= 0 && sec < S.last - 2) resetTo(sec);
      var act = actAt(sec);
      if (act !== S.act) { S.act = act; if (S.actsSeen.indexOf(act) < 0) S.actsSeen.push(act); }
      if (S.last < 0 || sec - S.last > 3) catchUp(sec);
      while (S.bi < BEATS.length && BEATS[S.bi].t <= sec) runBeat(BEATS[S.bi++], true);
      if (act === "II") { cineOff(false); if (S.phase >= 0) { try { encounter(); } catch (e) { S.encErr++; err(e); } } }
      else { if (S.phase >= 0) endPhases(); cineOn(); }
      if (S.card && sec >= S.cardUntil) hideCard();
      if (S.sub && sec >= S.subUntil) hideSub();
      S.last = sec;
    } catch (e) { err(e); }
  }
  function stop(why) {
    S.stopped = why; S.on = false;
    clearEnemies(true); endPhases(); hideCard(); hideSub(); cineOff(false); setSilence(false); dispose3d();
    for (var k in S.fx) S.fx[k] = 0;
    S.bi = 0; S.last = -1; S.act = null; S.moved = 0; S.cineSkipped = {};
    try { UI && UI.root.parentNode && UI.root.parentNode.removeChild(UI.root); } catch (e) {} UI = null;
    if (why === "end" && S.demo) { try { LOCK.showScreen(); } catch (e) {} }
  }

  /* ---------------- preview / demo (no game, 2D only, writes nothing) */
  var DEMO = { t0: 0, base: 0, speed: 1 };
  function demoNow() { return DEMO.base + (Date.now() - DEMO.t0) * DEMO.speed; }
  var API = {
    VERSION: VERSION, state: S, hold181: G181,
    sec: function () { return S.sec; }, act: function () { return S.act; }, stop: stop, step: step,
    demo: {
      preview: function () { S.demo = true; try { LOCK.preview(); } catch (e) {} return true; },
      jump: function (sec) { S.stopped = null; DEMO.t0 = Date.now(); DEMO.base = END + sec * 1000; try { LOCK.hideScreen(); } catch (e) {} step(); return S.sec; },
      speed: function (x) { DEMO.base = demoNow(); DEMO.t0 = Date.now(); DEMO.speed = x; },
      skip: skip, x3d: function () { return X; }, spawned: function () { return S.spawned; }, encounter: encounter
    }
  };
  W.SL2m2 = API;
  if (W.__slSL2m2Preview) API.demo.preview();
  if (killed()) return;
  API._iv = setInterval(step, 250);
})();
