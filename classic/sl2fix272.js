/* sl2fix272.js - SL2 m272: closes the gaps left by m271 (Mirror Eye) and m270b (rig models).
   Classic script, loads after the m271 block. Everything is hidden behind the SL2 switch (SL2Gfx269.open(): sl2Open
   on the server, or the owner switch localStorage.slM269="1").
   Switches:  whole m272 off      localStorage.slM272 = "0"   or   window.__slM272 = false
              one part off        localStorage["slM272_<part>"] = "0"   parts: disc, copy, mirage, sync, xp, shrine, rig
              safety              3 errors in total turn m272 off for the session (m271 / m270b then run exactly as before)
   Hooks (real live names, build 1260):
     disc   : Powers.buildEyes overlay -> eye group children[...]: the iris is the CircleGeometry(r .04) mesh;
              head layouts lP (default) and yE (blocky, cP() refits groups with userData.fitted) both handled
     copy   : Player.prototype.castId(id) (returns true on a cast; cost, cooldown, pendingJutsu, "jutsu" bus event)
     mirage : Enemy (class bn) fields speed, faceTo(x,z,rate), atkCD, throwCD, distracted + game.decoy {pos,until,radius},
              hp (wake-on-hit), applyHit (ctx().applyHit) for the Mirror Dream strike
     sync   : mpx.js vx() -> globalThis.__slInjVx(s) (outgoing per-sync visuals), remote U.update -> model.animate(dt,{vx})
     xp     : SL2Eye271Core.gainXp rolling 60 s cap (EYE_XP.capPerMin) via window.__slXpCap272
     shrine : ctx().m149.sites() village centres, ctx().groundAt, ctx().toon, ctx().textSprite, ctx().buildCharacter
     rig    : SL2Rig270b.build -> merge per-bone meshes into 3 skinned draws (bone texture), distance/crowd LOD */
(function (G) {
  "use strict";
  if (G.SL2Fix272) return;
  var VERSION = "m272-1";

  /* ------------------------------------------------------------------ switches + safety */
  function lsg(k) { try { return G.localStorage ? G.localStorage.getItem(k) : null; } catch (e) { return null; } }
  function clock() { return (G.performance && G.performance.now ? G.performance.now() : Date.now()) / 1000; }
  var ERR = { n: 0, off: false, last: null, parts: {} };
  function killed() { return ERR.off || G.__slM272 === false || lsg("slM272") === "0" || G.__slM269 === false || lsg("slM269") === "0"; }
  function sl2Open() {
    var X = G.SL2Gfx269; if (X && typeof X.open === "function") { try { return !!X.open(); } catch (e) { return false; } }
    try { var s = G.__slServer; return !!(s && s.sl2Open === true); } catch (e) { return false; }
  }
  var onC = { t: -1, v: false };
  function on() { var t = clock(); if (t - onC.t < .25) return onC.v; onC.t = t; onC.v = !killed() && sl2Open(); return onC.v; }
  function partOn(p) { return lsg("slM272_" + p) !== "0" && !(G.__slM272Off && G.__slM272Off[p]); }
  function fail(p, e) {
    ERR.n++; ERR.parts[p] = (ERR.parts[p] | 0) + 1; ERR.last = p + ": " + String(e && e.message || e).slice(0, 140);
    try { console.warn("[m272]", ERR.last); } catch (x) {}
    if (ERR.n >= 3 && !ERR.off) { ERR.off = true; onC.t = -1; try { console.warn("[m272] 3 errors: off for this session"); } catch (x) {} teardown(); }
  }
  function SL() { return G.SL || null; }
  function game() { var s = SL(); return s && s.game || null; }
  function prof() { var g = game(); return g && g.profile || (SL() && SL().profile) || null; }
  function ctx() { try { var f = G.__SL2cctx; return typeof f === "function" ? f() || {} : {}; } catch (e) { return {}; } }
  function core() { return G.SL2Eye271Core || null; }

  /* ------------------------------------------------------------------ gap 1: the iris mesh on every head layout */
  function irisOf(g) {
    if (!partOn("disc")) return g && g.children && g.children[0];
    try {
      var ch = g && g.children || [], first = null;
      for (var i = 0; i < ch.length; i++) {
        var c = ch[i]; if (!c || !c.isMesh || !c.geometry || (c.userData && (c.userData.m271 || c.userData.awkX))) continue;
        if (!first) first = c;
        var p = c.geometry.parameters; if (p && p.radius > .03 && p.radius < .05 && p.innerRadius === undefined) return c;   // CircleGeometry(.04,18)
      }
      return first || ch[0] || null;
    } catch (e) { fail("disc", e); return g && g.children && g.children[0]; }
  }

  /* ------------------------------------------------------------------ gap 2: Mirror Copy through Player.castId */
  function castCopy(pl, id) {
    if (!partOn("copy") || !pl || typeof pl.castId !== "function") return undefined;   // m271 fallback
    try {
      var p = pl.profile || prof(), had = !!(p && p.jm && Object.prototype.hasOwnProperty.call(p.jm, id));
      pl.__m272mirror = id;
      var r = pl.castId(id);
      pl.__m272mirror = null;
      if (r === true) { if (!had && p && p.jm) delete p.jm[id]; return true; }   // a copied technique earns no mastery of its own
      return false;                                                               // castId already toasted why (cooldown, chakra, state)
    } catch (e) { pl.__m272mirror = null; fail("copy", e); return false; }
  }

  /* ------------------------------------------------------------------ gap 3: Mirage Arts on real enemy fields */
  // slow = speed multiplier, turn = faceTo rate multiplier, lock = decoy kind, noCast/delay = throwCD/atkCD hold
  var MIR = {
    s3_snare: { slow: .6, turn: .35 },
    s3_veil: { lock: "side" },
    s3_echo: { lock: "self" },
    aw_dream: { slow: .5, noCast: true, wake: true, strike: true },
    aw_dreamecho: { slow: .5 },
    aw_decree: { slow: .3, noCast: true, delay: true },
    aw_echodecree: { slow: .4 }
  };
  var EFF = typeof Map === "function" ? new Map() : null;
  function getAb(id) { var C = core(); try { return C && C.getAb ? C.getAb(id) || {} : {}; } catch (e) { return {}; } }
  function mirage(e, id, dur, tn, o) {
    if (!partOn("mirage") || !EFF || !MIR[id] || !o || !o.tgt || !o.C) return undefined;   // m271 fallback
    try {
      var a = getAb(id), g = game(), pl = g && g.player, list = [e];
      var base = e.isBoss && a.boss ? dur / a.boss : dur;
      if (a.aoe && g && g.enemies && pl) for (var i = 0; i < g.enemies.length; i++) {
        var x = g.enemies[i]; if (!x || x === e || x.dead || !x.pos) continue;
        var dx = x.pos.x - pl.pos.x, dz = x.pos.z - pl.pos.z; if (dx * dx + dz * dz <= a.aoe * a.aoe) list.push(x);
      }
      var first = 0;
      for (var j = 0; j < list.length; j++) {
        var t = list[j], dd = j ? base * (t.isBoss && a.boss ? a.boss : 1) : dur;
        var d = o.C.applyIllusion(o.tgt(t), id, dd, "self", tn); if (j === 0) first = d; if (d <= 0) continue;
        start(t, id, d, a, g, pl);
        if (typeof o.mark === "function" && t.pos) o.mark(t.pos.x, (t.pos.y || 0) + 1.3, t.pos.z, d, 0xff2236, 1.1);
      }
      return first;
    } catch (x2) { fail("mirage", x2); return undefined; }
  }
  function rec(t) { var R = EFF.get(t); if (!R) { R = { fx: [], base: +t.speed || 0, applied: null, turnOwn: false, turn0: null, hp0: +t.hp || 0 }; EFF.set(t, R); } return R; }
  function start(t, id, d, a, g, pl) {
    var M = MIR[id], R = rec(t), tn = clock();
    R.fx.push({ id: id, until: tn + d, at: tn, M: M, dmg: +a.dmg || 0, hp: +t.hp || 0, woke: false });
    if (M.turn && typeof t.faceTo === "function" && !R.turn0) {
      R.turnOwn = Object.prototype.hasOwnProperty.call(t, "faceTo"); R.turn0 = t.faceTo;
      t.faceTo = function (x, z, r) { var Q = EFF.get(this), k = 1; if (Q) for (var i = 0; i < Q.fx.length; i++) if (Q.fx[i].M.turn) k = Math.min(k, Q.fx[i].M.turn); return R.turn0.call(this, x, z, (+r || 0) * k); };
    }
    if (M.noCast) t.throwCD = Math.max(+t.throwCD || 0, d);
    if (M.delay) t.atkCD = Math.max(+t.atkCD || 0, d);
    if (M.lock && g && pl && pl.pos && typeof pl.pos.clone === "function") {
      var busy = g.decoy && g.decoy.until > g.time && !g.decoy.m272;   // a real substitution decoy wins
      if (!busy) {
        var p = pl.pos.clone();
        if (M.lock === "side" && t.pos) { var vx = pl.pos.x - t.pos.x, vz = pl.pos.z - t.pos.z, L = Math.sqrt(vx * vx + vz * vz) || 1, s = Math.random() < .5 ? 1 : -1; p.x += -vz / L * 6 * s; p.z += vx / L * 6 * s; }
        var c = ctx(); if (typeof c.groundAt === "function") { try { p.y = c.groundAt(p.x, p.z); } catch (e) {} }
        var until = (+g.time || 0) + d;
        if (!(g.decoy && g.decoy.m272 && g.decoy.until > until)) g.decoy = { pos: p, until: until, radius: .5, m272: 1 };
        t.distracted = Math.max(+t.distracted || 0, d);
      } else t.atkCD = Math.max(+t.atkCD || 0, d);   // m271 behaviour when the decoy slot is taken
    }
    step(t, R, tn);
  }
  function step(t, R, tn) {
    var k = 1, alive = [];
    for (var i = 0; i < R.fx.length; i++) {
      var f = R.fx[i], end = tn >= f.until || t.dead;
      if (!end && f.M.wake && tn - f.at > .4 && (+t.hp || 0) < f.hp) { f.woke = true; end = true; }   // any hit after 0.4 s wakes
      if (!end && f.M.wake) f.hp = Math.max(f.hp, +t.hp || 0);
      if (end) { if (f.M.strike && !f.woke && !t.dead && tn >= f.until) strike(t, f); continue; }
      alive.push(f); if (f.M.slow) k = Math.min(k, f.M.slow);
      if (f.M.noCast) t.throwCD = Math.max(+t.throwCD || 0, f.until - tn);
    }
    R.fx = alive;
    if (typeof t.speed === "number") {
      if (R.applied !== null && t.speed !== R.applied) R.base = t.speed / (R.k || 1);   // the game changed it meanwhile
      if (!alive.length) { if (R.applied !== null) t.speed = R.base; }
      else { R.k = k; t.speed = R.base * k; R.applied = t.speed; }
    }
    if (!alive.length) { if (R.turn0) { if (R.turnOwn) t.faceTo = R.turn0; else delete t.faceTo; } EFF.delete(t); }
  }
  function strike(t, f) {
    var c = ctx(), g = game(), pl = g && g.player;
    if (f.dmg > 0 && typeof c.applyHit === "function") try { c.applyHit(g, t, { dmg: f.dmg, from: pl, kind: "jutsu", knock: 1, eye271: f.id }); } catch (e) { fail("mirage", e); }
  }
  function stepMirage() { if (!EFF || !EFF.size) return; var tn = clock(); EFF.forEach(function (R, t) { step(t, R, tn); }); }
  function clearMirage() { if (!EFF) return; EFF.forEach(function (R, t) { for (var i = 0; i < R.fx.length; i++) R.fx[i].until = 0; R.fx.length = 0; step(t, R, clock()); }); EFF.clear(); }

  /* ------------------------------------------------------------------ gap 4: multiplayer without a server change
     The live client has NO custom message channel: G.__slMpx / G.SLmp don't exist and mpx.js only POSTs /mp/sync with a
     fixed state object. Its per-player visuals object (vx) is free-form and every client applies it, so the look string
     (<= 80 bytes, "e1|...") rides there as vx.m7. e271use / e271copy / e271unlock / e271ill stay local (see NOTES). */
  var LOOK_STR = "", injOurs = null;
  function setLook(msg) { if (typeof msg === "string" && msg.length <= 96 && msg.indexOf("e1|") === 0) LOOK_STR = msg; }
  function hookInj() {
    if (!partOn("sync")) return;
    var cur = G.__slInjVx; if (cur && cur === injOurs) return;
    var prev = typeof cur === "function" ? cur : null;
    injOurs = function (s) {
      if (prev) { try { prev(s); } catch (e) {} }
      try { if (s && LOOK_STR && on() && partOn("sync")) s.m7 = LOOK_STR; } catch (e) {}
    };
    injOurs.__m272prev = prev; G.__slInjVx = injOurs;
  }
  function remoteLook(pw) {
    if (!partOn("sync")) return null;
    try {
      var m = pw && pw.pl && pw.pl.model; if (!m) return null;
      if (!m.__m272a && typeof m.animate === "function") {
        var a0 = m.animate; m.__m272a = a0;
        m.animate = function (dt, st) { try { var v = st && st.vx, s = v && v.m7; m.__m272vx = typeof s === "string" && s.length <= 96 && s.indexOf("e1|") === 0 ? s : null; } catch (e) {} return a0.apply(this, arguments); };
      }
      return m.__m272vx || null;
    } catch (e) { fail("sync", e); return null; }
  }

  /* ------------------------------------------------------------------ gap 6: Hiiro Shrine + Elder Akane Hiiro */
  var SH = null, SHT = 0, CREST = null;
  var SPOTS = [[34, -30], [-34, -30], [38, 26], [-38, 26], [0, -46], [52, 0], [-52, 0], [26, 48], [-26, 48], [60, -40], [-60, -40], [0, 64]];
  function crestTex(T) {
    if (CREST) return CREST; var d = G.document; if (!d || !d.createElement || !T.CanvasTexture) return null;
    var cv = d.createElement("canvas"); cv.width = cv.height = 128; var x = cv.getContext && cv.getContext("2d"); if (!x) return null;
    // original Hiiro crest: a six-facet mirror inside a broken ring, three facet shards (no tomoe, no clan fan)
    x.fillStyle = "#1a0d10"; x.beginPath(); x.arc(64, 64, 62, 0, 6.2832); x.fill();
    x.strokeStyle = "#c8c3cf"; x.lineWidth = 6; for (var k = 0; k < 3; k++) { x.beginPath(); x.arc(64, 64, 52, k * 2.0944 + .25, k * 2.0944 + 1.8); x.stroke(); }
    x.fillStyle = "#b3202e"; x.beginPath(); for (var i = 0; i < 6; i++) { var a = i * 1.0472 + .5236; x[i ? "lineTo" : "moveTo"](64 + Math.cos(a) * 34, 64 + Math.sin(a) * 34); } x.closePath(); x.fill();
    x.fillStyle = "#e8e2ee"; for (var j = 0; j < 3; j++) { var b = j * 2.0944 - 1.5708; x.beginPath(); x.moveTo(64 + Math.cos(b) * 8, 64 + Math.sin(b) * 8); x.lineTo(64 + Math.cos(b - .32) * 28, 64 + Math.sin(b - .32) * 28); x.lineTo(64 + Math.cos(b + .32) * 28, 64 + Math.sin(b + .32) * 28); x.closePath(); x.fill(); }
    x.fillStyle = "#1a0d10"; x.beginPath(); x.arc(64, 64, 6, 0, 6.2832); x.fill();
    CREST = new T.CanvasTexture(cv); return CREST;
  }
  function flatAt(gr, x, z) { var h = [], r = 3.2; for (var i = -1; i <= 1; i++) for (var j = -1; j <= 1; j++) h.push(gr(x + i * r, z + j * r)); var lo = Math.min.apply(null, h), hi = Math.max.apply(null, h); return hi - lo < .7 ? h[4] : null; }
  function crowded(scene, x, z) {
    var n = 0, ch = scene && scene.children || [];
    for (var i = 0; i < ch.length && i < 4000; i++) { var o = ch[i]; if (!o || !o.position || o.isLight || o.isCamera) continue; var dx = o.position.x - x, dz = o.position.z - z; if (dx * dx + dz * dz < 36 && (o.position.x || o.position.z)) n++; }
    return n > 0;
  }
  function pickSpot(c, g) {
    var sites = null; try { sites = c.m149 && c.m149.sites && c.m149.sites(); } catch (e) {}
    var p = prof(), v = p && (p.village || p.home) || "leaf", site = sites && (sites[v] || sites.leaf), cx = site && site.c ? site.c[0] : 0, cz = site && site.c ? site.c[1] : 0;
    var gr = c.groundAt; if (typeof gr !== "function") return null;
    for (var i = 0; i < SPOTS.length; i++) { var x = cx + SPOTS[i][0], z = cz + SPOTS[i][1], y = flatAt(gr, x, z); if (y !== null && !crowded(g.scene, x, z)) return { x: x, y: y, z: z, v: v }; }
    return { x: cx + SPOTS[0][0], y: gr(cx + SPOTS[0][0], cz + SPOTS[0][1]), z: cz + SPOTS[0][1], v: v };
  }
  function buildShrine(c, g, at) {
    var T = c.T3, toon = c.toon; if (!T || !T.Group || !T.Mesh || typeof toon !== "function") return null;
    if (!T.BoxGeometry || !T.CylinderGeometry || !T.CircleGeometry || !T.RingGeometry || !T.ConeGeometry || !T.MeshBasicMaterial) return null;   // trimmed THREE: skip quietly
    var root = new T.Group(); root.userData.m272 = 1; root.position.set(at.x, at.y, at.z);
    var own = [], olM = new T.MeshBasicMaterial({ color: 0x14080a, side: T.BackSide }); own.push(olM);
    function part(geo, col, x, y, z, ol) { own.push(geo); var m = new T.Mesh(geo, toon(col)); m.position.set(x, y, z); m.castShadow = true; root.add(m); if (ol !== false) { var o = new T.Mesh(geo, olM); o.scale.setScalar(1.06); m.add(o); } return m; }
    part(new T.BoxGeometry(3.4, .34, 3.4), 0x8d8a92, 0, .17, 0);              // two-step stone base
    part(new T.BoxGeometry(2.5, .3, 2.5), 0xa7a3ad, 0, .49, 0);
    part(new T.CylinderGeometry(.17, .2, 2.7, 10), 0x7a1822, -1.15, 1.99, -.55);   // mirror gate: crimson posts
    part(new T.CylinderGeometry(.17, .2, 2.7, 10), 0x7a1822, 1.15, 1.99, -.55);
    part(new T.BoxGeometry(2.9, .2, .34), 0x5c1119, 0, 3.15, -.55);
    var top = part(new T.BoxGeometry(3.5, .16, .5), 0x2a1a1f, 0, 3.4, -.55); top.rotation.z = 0;
    var capL = part(new T.BoxGeometry(.5, .14, .5), 0x2a1a1f, -1.88, 3.46, -.55), capR = part(new T.BoxGeometry(.5, .14, .5), 0x2a1a1f, 1.88, 3.46, -.55);
    capL.rotation.z = .28; capR.rotation.z = -.28;
    part(new T.CylinderGeometry(.22, .3, .9, 8), 0x9a96a0, 0, 1.09, -.55);      // stand for the clan mirror
    var mg = new T.CircleGeometry(.62, 6); own.push(mg);                         // six-facet mirror (crest texture)
    var tx = crestTex(T), mm = new T.MeshBasicMaterial(tx ? { map: tx, side: T.DoubleSide } : { color: 0xb3202e, side: T.DoubleSide }); own.push(mm);
    var mirror = new T.Mesh(mg, mm); mirror.position.set(0, 2.05, -.55); root.add(mirror);
    var rg = new T.RingGeometry(.62, .72, 6); own.push(rg); var ring = new T.Mesh(rg, toon(0xc8c3cf)); ring.position.set(0, 2.05, -.56); root.add(ring);
    var lanterns = [];
    [-1.35, 1.35].forEach(function (lx) {                                       // two lanterns
      part(new T.BoxGeometry(.18, .9, .18), 0x4a3a32, lx, 1.09, .95);
      var lg = new T.BoxGeometry(.34, .34, .34), lm = new T.MeshBasicMaterial({ color: 0xff7a4a }); own.push(lg, lm);
      var l = new T.Mesh(lg, lm); l.position.set(lx, 1.7, .95); root.add(l); lanterns.push(l);
      part(new T.ConeGeometry(.3, .22, 4), 0x2a1a1f, lx, 2.0, .95).rotation.y = .785;
    });
    try { if (typeof c.textSprite === "function") { var tag = c.textSprite("Hiiro Shrine", { color: "#ffb7c0", size: 30 }); tag.position.set(0, 4.05, -.55); root.add(tag); } } catch (e) {}
    // Elder Akane Hiiro, standing by the gate
    var elder = null;
    try {
      if (typeof c.buildCharacter === "function") {
        elder = c.buildCharacter({ body: "female", hairstyle: "long", hair: "#d8d2cb", eyes: "#8a1c24", outfit: "#4a1820", headband: "none" }, { outline: true, npc: true, mask: false, cloak: "#2a1218" });
        if (elder && elder.root) { elder.root.position.set(1.9, .64, .9); elder.root.rotation.y = -.5; root.add(elder.root);
          if (typeof c.textSprite === "function") { var et = c.textSprite("Elder Akane Hiiro", { color: "#ffd9a0", size: 26 }); et.position.set(1.9, 3.0, .9); root.add(et); } }
        else elder = null;
      }
    } catch (e) { elder = null; }
    g.scene.add(root);
    return { root: root, own: own, mirror: mirror, lanterns: lanterns, elder: elder, at: at, t: 0, btn: null, near: false, scene: g.scene };
  }
  function dropShrine() {
    SHT = 0; if (!SH) return; var S2 = SH; SH = null;
    try { S2.root.parent && S2.root.parent.remove(S2.root); } catch (e) {}
    for (var i = 0; i < S2.own.length; i++) try { S2.own[i].dispose(); } catch (e) {}
    if (S2.btn) try { S2.btn.remove(); } catch (e) {}
  }
  function talkBtn(show) {
    var d = G.document; if (!SH || !d || !d.createElement || !d.body) return;
    if (show && !SH.btn) {
      var b = d.createElement("button"); b.type = "button"; b.textContent = "Talk to Elder Akane Hiiro";
      b.setAttribute("style", "position:fixed;left:50%;bottom:22%;transform:translateX(-50%);z-index:60;padding:12px 18px;min-height:44px;border-radius:10px;border:1px solid #c8c3cf;background:#2a1218;color:#ffd9a0;font:600 15px system-ui,sans-serif;touch-action:manipulation;cursor:pointer");
      b.addEventListener("click", function (ev) { try { ev.preventDefault(); ev.stopPropagation(); var E7 = G.SL2Eye271; if (E7 && E7.talkElder) E7.talkElder(); } catch (e) { fail("shrine", e); } });
      d.body.appendChild(b); SH.btn = b;
    } else if (!show && SH.btn) { try { SH.btn.remove(); } catch (e) {} SH.btn = null; }
  }
  function stepShrine(dt) {
    var g = game(); if (!g || !g.scene || !g.player) return;
    if (!partOn("shrine")) { dropShrine(); return; }
    if (SH && SH.scene !== g.scene) dropShrine();                // world reloaded / village changed
    if (!SH) { SHT -= dt; if (SHT > 0) return; SHT = 3; var c = ctx(), at = pickSpot(c, g); if (at) SH = buildShrine(c, g, at); if (!SH) return; }
    var pl = g.player, dx = pl.pos.x - SH.at.x, dz = pl.pos.z - SH.at.z, d2 = dx * dx + dz * dz;
    SH.root.visible = d2 < 260 * 260; if (!SH.root.visible) { talkBtn(false); return; }
    SH.t += dt; SH.mirror.rotation.z = SH.t * .25;
    var k = .75 + .25 * Math.sin(SH.t * 2.4); for (var i = 0; i < SH.lanterns.length; i++) { var lc = SH.lanterns[i].material.color; if (lc && typeof lc.setRGB === "function") lc.setRGB(1, .48 * k, .29 * k); }
    if (SH.elder && d2 < 60 * 60 && typeof SH.elder.animate === "function") { try { SH.elder.animate(dt, { state: "idle", t: SH.t, speed: 0, grounded: true }); } catch (e) { SH.elder.animate = null; } }
    if (d2 < 1.9 * 1.9 && d2 > 1e-6) { var L = Math.sqrt(d2), f = 1.9 / L; pl.pos.x = SH.at.x + dx * f; pl.pos.z = SH.at.z + dz * f; }   // solid base, removable (no permanent collider)
    var E7 = G.SL2Eye271, near = d2 < 4.5 * 4.5 && E7 && E7.ready && E7.ready();
    if (near !== SH.near) { SH.near = near; talkBtn(near); }
  }

  /* ------------------------------------------------------------------ gap 8: rig draw calls (merge + LOD) */
  var RIGS = [], IDENT = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  function inv4(m, o) {   // general 4x4 inverse (column-major, as three.js elements)
    var a00 = m[0], a01 = m[1], a02 = m[2], a03 = m[3], a10 = m[4], a11 = m[5], a12 = m[6], a13 = m[7], a20 = m[8], a21 = m[9], a22 = m[10], a23 = m[11], a30 = m[12], a31 = m[13], a32 = m[14], a33 = m[15];
    var b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11, b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12,
      b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30, b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
    var det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06; if (!det) { o.set(IDENT); return o; } det = 1 / det;
    o[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det; o[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det; o[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det; o[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
    o[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det; o[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det; o[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det; o[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
    o[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det; o[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det; o[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det; o[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
    o[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det; o[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det; o[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det; o[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
    return o;
  }
  function texCtor(T) { try { return T.DataTexture || (T.CanvasTexture && Object.getPrototypeOf(T.CanvasTexture.prototype).constructor) || null; } catch (e) { return null; } }
  // a three.js-compatible skeleton (the game bundle has no Skeleton/SkinnedMesh class, but its renderer skins any
  // object with isSkinnedMesh + skeleton.update/computeBoneTexture/boneTexture + bindMatrix/bindMatrixInverse)
  function Skel(T, bones, mesh) { this.bones = bones; this.mesh = mesh; this.T = T; this.boneMatrices = new Float32Array(Math.max(16, bones.length * 16)); this.boneTexture = null; this.boneInverses = []; this.frame = -1; }
  Skel.prototype.update = function () {
    var B = this.bones, M = this.boneMatrices, mw = this.mesh.matrixWorld && this.mesh.matrixWorld.elements;
    if (mw) inv4(mw, this.mesh.bindMatrixInverse);
    for (var i = 0; i < B.length; i++) { var e = B[i].matrixWorld.elements; for (var k = 0; k < 16; k++) M[i * 16 + k] = e[k]; }
    if (this.boneTexture) this.boneTexture.needsUpdate = true;
  };
  Skel.prototype.computeBoneTexture = function () {
    var n = this.bones.length, size = Math.max(4, Math.ceil(Math.sqrt(n * 4) / 4) * 4), data = new Float32Array(size * size * 4);
    data.set(this.boneMatrices.subarray(0, Math.min(this.boneMatrices.length, data.length))); this.boneMatrices = data;
    var Tx = texCtor(this.T), t = Tx === this.T.DataTexture && Tx ? new Tx(data, size, size, 1023, 1015) : new Tx();
    if (!t.isDataTexture) { t.isDataTexture = true; t.image = { data: data, width: size, height: size }; t.format = 1023; t.type = 1015; }
    t.magFilter = t.minFilter = 1003; t.generateMipmaps = false; t.flipY = false; t.unpackAlignment = 1; t.needsUpdate = true;
    this.boneTexture = t; return this;
  };
  Skel.prototype.dispose = function () { if (this.boneTexture) { try { this.boneTexture.dispose(); } catch (e) {} this.boneTexture = null; } };
  function canSkin() {
    var s = SL(), r = s && s.renderer; if (!r) return false;
    try { var gl = r.getContext && r.getContext(); if (G.WebGL2RenderingContext && gl instanceof G.WebGL2RenderingContext) return true; var c = r.capabilities; return !!(c && c.maxVertexTextures > 0 && c.floatVertexTextures !== false); } catch (e) { return false; }
  }
  function visibleUp(o, root) { for (var p = o; p && p !== root; p = p.parent) if (p.visible === false) return false; return true; }
  function identityLocal(o) { var p = o.position, r = o.rotation, s = o.scale; return !p.x && !p.y && !p.z && !r.x && !r.y && !r.z && s.x === 1 && s.y === 1 && s.z === 1; }
  function mergeGeo(T, parts) {
    var nv = 0; for (var i = 0; i < parts.length; i++) nv += parts[i].g.attributes.position.count;
    var P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), Cc = new Float32Array(nv * 3), SI = new Uint16Array(nv * 4), SW = new Float32Array(nv * 4), o = 0;
    for (var j = 0; j < parts.length; j++) {
      var g = parts[j].g, c = g.attributes.position.count, bi = parts[j].bi;
      P.set(g.attributes.position.array, o * 3); if (g.attributes.normal) N.set(g.attributes.normal.array, o * 3);
      if (g.attributes.color) Cc.set(g.attributes.color.array, o * 3); else Cc.fill(1, o * 3, (o + c) * 3);
      for (var v = 0; v < c; v++) { SI[(o + v) * 4] = bi; SW[(o + v) * 4] = 1; }
      o += c;
    }
    var out = new T.BufferGeometry();
    out.setAttribute("position", new T.BufferAttribute(P, 3)); out.setAttribute("normal", new T.BufferAttribute(N, 3)); out.setAttribute("color", new T.BufferAttribute(Cc, 3));
    out.setAttribute("skinIndex", new T.BufferAttribute(SI, 4)); out.setAttribute("skinWeight", new T.BufferAttribute(SW, 4));
    out.userData.m272 = 1; return out;
  }
  // the merged geometry is in bone space, so give it a sphere around the whole model (root space) for culling
  function cullSphere(geo, m) {
    try {
      if (!geo.boundingSphere) geo.computeBoundingSphere(); var bs = geo.boundingSphere; if (!bs || !bs.center || !bs.center.set) return false;
      var sc = m.design && m.design.scale || 1; if (!geo.userData.m272bs) { bs.center.set(0, 1.15 * sc, 0); bs.radius = 3.4 * sc; geo.userData.m272bs = 1; }
      return true;
    } catch (e) { return false; }
  }
  function optimize(m, T) {
    var R = G.SL2Rig270b, S = R && R._cache && R._cache()[m.design.id + "|" + m.quality]; if (!S || !S.geos) return null;
    var info = typeof Map === "function" ? new Map() : null; if (!info) return null;
    for (var b in S.geos) for (var k in S.geos[b]) info.set(S.geos[b][k], { bone: b, bk: k });
    var buckets = { s: [], ol: [], g: [] };
    m.root.traverse(function (o) {
      if (!o.isMesh || !info.has(o.geometry)) return; var I = info.get(o.geometry), key = I.bk === "s" ? (o.userData.outline ? "ol" : "s") : I.bk === "g" ? "g" : null;
      if (!key || !o.visible || !visibleUp(o.parent, m.root) || !identityLocal(o) || !o.parent) return;
      buckets[key].push({ o: o, bone: I.bone, piv: o.parent });
    });
    var out = { merged: [], hidden: [], skels: [], before: 0, after: 0 }, sk = S.m272 || (S.m272 = {});
    for (var key2 in buckets) {
      var L = buckets[key2]; if (L.length < 2) continue;
      var bones = [], bi = {}, names = [];
      for (var i = 0; i < L.length; i++) { var nm = L[i].bone; if (!(nm in bi)) { bi[nm] = bones.length; bones.push(L[i].piv); names.push(nm); } }
      var ck = key2 + ":" + L.map(function (q) { return q.bone; }).join(",");
      var geo = sk[ck] || (sk[ck] = mergeGeo(T, L.map(function (q) { return { g: q.o.geometry, bi: bi[q.bone] }; })));
      var mm = new T.Mesh(geo, L[0].o.material);
      mm.isSkinnedMesh = true; mm.bindMode = "detached"; mm.bindMatrix = IDENT; mm.bindMatrixInverse = new Float32Array(IDENT);
      mm.skeleton = new Skel(T, bones, mm); mm.frustumCulled = cullSphere(geo, m); mm.castShadow = key2 === "s"; mm.renderOrder = L[0].o.renderOrder | 0;
      mm.userData.sl2b269 = 1; mm.userData.m272merged = key2; if (key2 === "ol") mm.userData.outline = 1;
      m.root.add(mm); out.merged.push(mm); out.skels.push(mm.skeleton);
      for (var j = 0; j < L.length; j++) { L[j].o.visible = false; out.hidden.push(L[j].o); }
      out.before += L.length; out.after++;
    }
    return out.merged.length ? out : null;
  }
  function unoptimize(m) {
    var O = m.__m272; if (!O) return; m.__m272 = null;
    for (var i = 0; i < O.merged.length; i++) { try { O.merged[i].parent && O.merged[i].parent.remove(O.merged[i]); O.skels[i].dispose(); } catch (e) {} }
    for (var j = 0; j < O.hidden.length; j++) O.hidden[j].visible = true;
    if (m.__m272lod) { var L = m.__m272lod; for (var k = 0; k < L.length; k++) L[k].visible = true; m.__m272lod = null; }
    if (m.fx && m.fx.motes && m.__m272motes === false) { m.fx.motes.visible = true; m.__m272motes = null; }
  }
  function hookRig() {
    var R = G.SL2Rig270b; if (!R || typeof R.build !== "function" || R.build.__m272) return;
    var b0 = R.build;
    var nb = function (T, id, opts) {
      var m = b0.apply(this, arguments);
      if (m && m.root && on() && partOn("rig")) {
        try {
          var Tf = {};
          [T, ctx().T3, G.__SLT3x165, G.THREE].forEach(function (o) { if (o) for (var k in o) if (Tf[k] === undefined) Tf[k] = o[k]; });
          if (!Tf.BufferGeometry && Tf.BoxGeometry) Tf.BufferGeometry = Object.getPrototypeOf(Tf.BoxGeometry.prototype).constructor;
          if (canSkin() && Tf.BufferGeometry && Tf.BufferAttribute && Tf.Mesh && texCtor(Tf)) m.__m272 = optimize(m, Tf);
          var d0 = m.dispose; m.dispose = function () { try { unoptimize(m); } catch (e) {} var i = RIGS.indexOf(m); if (i >= 0) RIGS.splice(i, 1); return d0.apply(this, arguments); };
          RIGS.push(m); if (RIGS.length > 64) RIGS.shift();
        } catch (e) { fail("rig", e); try { unoptimize(m); } catch (x) {} }
      }
      return m;
    };
    nb.__m272 = b0; R.build = nb;
  }
  function tierLow() { try { var s = SL(); if (s && (s.perfLevel === "low")) return true; var D = G.SL2Device270; return !!(D && D.tier && D.tier() === "low"); } catch (e) { return false; } }
  var LODT = 0;
  function stepRigs(dt) {
    LODT -= dt; if (LODT > 0 || !RIGS.length) return; LODT = .25;
    var g = game(), cam = g && g.camera || (SL() && SL().camera); if (!cam || !cam.matrixWorld) return;
    var ce = cam.matrixWorld.elements, cx = ce[12], cy = ce[13], cz = ce[14], near = 0, i;
    for (i = RIGS.length - 1; i >= 0; i--) { var m = RIGS[i]; if (!m.root.parent) continue; var e = m.root.matrixWorld.elements, dx = e[12] - cx, dz = e[14] - cz; m.__m272d = Math.sqrt(dx * dx + (e[13] - cy) * (e[13] - cy) + dz * dz); if (m.__m272d < 40) near++; }
    var tight = tierLow() || near > 6, olFar = tight ? 26 : 80, moteFar = tight ? 32 : 90;
    for (i = 0; i < RIGS.length; i++) {
      var r = RIGS[i], d = r.__m272d; if (d === undefined || !r.root.parent) continue;
      var lod = r.__m272lod || (r.__m272lod = collectOutlines(r)), olOn = r.__m272olOn !== false, wantOl = d < olFar + (olOn ? 2 : -2);   // 2 m hysteresis
      if (wantOl !== olOn) { for (var k = 0; k < lod.length; k++) lod[k].visible = wantOl; r.__m272olOn = wantOl; }
      if (r.fx && r.fx.motes) { var wm = d < moteFar + (r.__m272motes === false ? -2 : 2); if (wm !== (r.__m272motes !== false)) { r.fx.motes.visible = wm; r.__m272motes = wm ? null : false; } }
    }
  }
  function collectOutlines(m) {
    var L = [], merged = m.__m272 && m.__m272.merged || [];
    for (var i = 0; i < merged.length; i++) if (merged[i].userData.m272merged === "ol") L.push(merged[i]);
    if (!L.length) m.root.traverse(function (o) { if (o.isMesh && o.userData.outline && o.visible) L.push(o); });   // not merged: per-bone outlines
    m.__m272olOn = true; return L;
  }

  /* ------------------------------------------------------------------ main loop + teardown */
  var last = 0, raf = null, iv = null;
  function frame() {
    var t = clock(), dt = Math.min(.1, Math.max(0, t - (last || t))); last = t;
    try {
      var o = on(); G.__slXpCap272 = o && partOn("xp");
      if (!o) { if (SH) dropShrine(); if (EFF && EFF.size) clearMirage(); return; }
      hookInj(); hookRig();
      stepMirage(); stepShrine(dt); stepRigs(dt);
    } catch (e) { fail("loop", e); }
  }
  function tick() { frame(); if (!ERR.off) raf = G.requestAnimationFrame(tick); }
  function boot() {
    if (raf || iv) return;
    if (typeof G.requestAnimationFrame === "function") raf = G.requestAnimationFrame(tick);
    else if (typeof setInterval === "function") iv = setInterval(frame, 100);
  }
  function teardown() {
    G.__slXpCap272 = false;
    try { clearMirage(); } catch (e) {}
    try { dropShrine(); } catch (e) {}
    try { for (var i = 0; i < RIGS.length; i++) unoptimize(RIGS[i]); } catch (e) {}
    try { var R = G.SL2Rig270b; if (R && R.build && R.build.__m272) R.build = R.build.__m272; } catch (e) {}
    try { if (G.__slInjVx === injOurs && injOurs) G.__slInjVx = injOurs.__m272prev || undefined; injOurs = null; } catch (e) {}
    LOOK_STR = ""; onC.t = -1;
  }
  function off() { G.__slM272 = false; teardown(); return true; }
  function f8() { return { version: VERSION, on: on(), errors: ERR.n, off: ERR.off, last: ERR.last, parts: ERR.parts, mirage: EFF ? EFF.size : 0, shrine: SH ? { x: Math.round(SH.at.x), z: Math.round(SH.at.z), elder: !!SH.elder } : null,
    rigs: RIGS.map(function (m) { return { id: m.id, q: m.quality, merged: m.__m272 ? m.__m272.before + " -> " + m.__m272.after : "no", d: m.__m272d ? Math.round(m.__m272d) : null }; }), look: LOOK_STR }; }

  G.SL2Fix272 = { VERSION: VERSION, on: on, off: off, f8: f8, irisOf: irisOf, castCopy: castCopy, mirage: mirage, setLook: setLook, remoteLook: remoteLook,
    _: { MIR: MIR, EFF: EFF, step: stepMirage, frame: frame, optimize: optimize, unoptimize: unoptimize, mergeGeo: mergeGeo, Skel: Skel, inv4: inv4, hookRig: hookRig, hookInj: hookInj,
      stepRigs: stepRigs, RIGS: RIGS, pickSpot: pickSpot, buildShrine: buildShrine, stepShrine: stepShrine, dropShrine: dropShrine, shrine: function () { return SH; }, ERR: ERR, fail: fail, teardown: teardown, partOn: partOn, crestTex: crestTex } };
  if (!G.__slM272NoBoot) boot();
})(typeof globalThis !== "undefined" ? globalThis : this);
