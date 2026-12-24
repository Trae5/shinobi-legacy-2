/* anim276.js - SL2 m276: animation wiring for the path kits (m275) and the existing release cinematics (bwanim259) on the
   player rig, for the local player AND remote players. Classic script, no game.js edit.
   Off unless the SL2 switch is open. Kill switch: localStorage.slM276="0" / window.__slM276=false; off after 3 errors.
   How it hooks the rig: it wraps animate() on the local player's model and on each remote player's model
   (game.mp.real.remotes), once per model, checked every second. The game's own animate (and anim.js V2 through
   __slA2, untouched) runs first; our layer runs after it on the same frame. Kill switch restores the original animate.
   Our layer only writes joint rotations (like sl2rig270b / anim.js) and only on models that play a clip or carry a kit,
   so every other character costs one property check per frame.
   - Clips: original key-pose clips (CLIPS) blended over the game's pose with a short in/out envelope.
   - Local: SL2Anim276.playLocal(id) (m275 calls it on every cast) + vx.a276 "seq.clip" so remotes play it too.
   - Remotes: reads vx.a276 (clip), vx.k275 (kit look: dress + visual-only effect on each new cast), vx.b276 (a release
     began: "k.s36.elem") -> feeds globalThis.SLbwAnim.receive() (the bwanim259 cinematic, its own Slots/LOD) and plays
     the matching rig clip rel_s / rel_l. If the server relay (net276) is live it carries releases instead (no doubles).
   - Distance LOD for remotes: > 30 m no outline gear and no clip; > 60 m no gear. At most 6 remotes animate clips.
   - globalThis.SLbwAnimNet = { send, now, pos } is defined here if missing: send() stores the local release for vx and
     hands it to SL2Net276.bwxSend when that module is on.
   F8: SL2Anim276.f8(). */
(function () {
  "use strict";
  var G = typeof window !== "undefined" ? window : globalThis;
  if (G.SL2Anim276) return;
  var VERSION = "m276-1";
  var ST = { errs: 0, off: false, last: "", wraps: 0, frames: 0, plays: 0, remotePlays: 0, dressed: 0, rfx: 0, bwIn: 0, bwOut: 0, lod: 0 };
  function lsg(k) { try { return G.localStorage ? G.localStorage.getItem(k) : null; } catch (e) { return null; } }
  function owner() { try { if (G.__slOwnerPass === 1 || G.__slOwnerPass === true) return true; } catch (e) {} return false; }
  function killed() { return ST.off || G.__slM276 === false || lsg("slM276") === "0"; }
  function sl2() { try { var g = G.SL2Gfx269; if (g && typeof g.open === "function") return g.open() === true; } catch (e) {} return lsg("slM269") === "1" && owner(); }
  function on() { return !killed() && sl2(); }
  function fail(where, e) { ST.errs++; ST.last = where + ": " + (e && e.message || e); try { console.warn("[m276]", ST.last); } catch (x) {} if (ST.errs >= 3) ST.off = true; }
  function SL() { return G.SL || null; }
  function game() { var s = SL(); return s && s.game || null; }
  function nowS() { return (G.performance && G.performance.now ? G.performance.now() : Date.now()) / 1000; }

  /* ------------------------------------------------------------------ clips (radians; t in seconds) */
  // joints: t torso.x (+ = lean forward), ty torso.y, h head.x, Ls/Rs shoulder.x (- = arm forward/up), Lz/Rz shoulder.z,
  // Le/Re elbow.x (- = bend), Ll/Rl hip.x, Lk/Rk knee.x
  var CLIPS = {
    beamPush: { dur: 0.5, k: [[0.08, { Rs: -1.55, Re: -0.1, t: -0.08, ty: 0.25 }], [0.4, { Rs: -1.5, Re: -0.05, t: -0.1, ty: 0.25 }]] },
    dashLean: { dur: 0.35, k: [[0.05, { t: 0.45, Ls: 0.8, Rs: 0.8, Ll: -0.5, Rk: 0.6 }], [0.3, { t: 0.4, Ls: 0.7, Rs: 0.7 }]] },
    roar: { dur: 0.75, k: [[0.12, { t: -0.35, h: -0.35, Ls: -0.7, Rs: -0.7, Lz: 0.5, Rz: -0.5 }], [0.6, { t: -0.3, h: -0.3, Ls: -0.6, Rs: -0.6, Lz: 0.6, Rz: -0.6 }]] },
    lunge: { dur: 0.45, k: [[0.06, { t: 0.2, Rs: -0.6, Ls: -0.6 }], [0.18, { t: 0.55, Rs: -1.6, Ls: -1.3, Ll: -0.6, Rk: 0.7 }], [0.4, { t: 0.4, Rs: -1.2, Ls: -1.0 }]] },
    bowShot: { dur: 0.45, k: [[0.08, { Ls: -1.55, ty: -0.5, Rs: -1.45, Re: -1.7 }], [0.25, { Ls: -1.55, ty: -0.5, Rs: -1.3, Re: -0.6 }], [0.42, { Ls: -1.4, ty: -0.4, Rs: -1.0, Re: -0.4 }]] },
    bowSky: { dur: 0.65, k: [[0.12, { Ls: -2.6, Rs: -2.3, Re: -1.3, t: -0.2, h: -0.5 }], [0.35, { Ls: -2.6, Rs: -2.1, Re: -0.4, t: -0.25, h: -0.55 }]] },
    bowCharge: { dur: 0.85, k: [[0.1, { Ls: -1.55, ty: -0.55, Rs: -1.4, Re: -1.8, Ll: -0.2, Rk: 0.3 }], [0.38, { Ls: -1.6, ty: -0.6, Rs: -1.5, Re: -2.0, Ll: -0.25, Rk: 0.35 }], [0.5, { Ls: -1.55, ty: -0.5, Rs: -1.1, Re: -0.4 }]] },
    maskOn: { dur: 0.6, k: [[0.15, { Rs: -2.4, Re: -2.0, h: 0.25, t: 0.15 }], [0.32, { Rs: -2.1, Re: -1.5, h: 0.05, t: 0.05 }], [0.5, { Rs: -0.6, Re: -0.3, h: -0.1 }]] },
    mantle: { dur: 0.75, k: [[0.15, { t: 0.35, Ls: -0.4, Rs: -0.4, Le: -1.3, Re: -1.3, Lk: 0.5, Rk: 0.5 }], [0.5, { t: -0.15, h: -0.3, Ls: -0.5, Rs: -0.5, Lz: 0.7, Rz: -0.7 }]] },
    crown: { dur: 0.85, k: [[0.2, { Ls: -2.8, Rs: -2.8, h: -0.45, t: -0.15 }], [0.6, { Ls: -2.6, Rs: -2.6, Lz: 0.4, Rz: -0.4, h: -0.3 }]] },
    formOff: { dur: 0.3, k: [[0.1, { t: 0.12, h: 0.2 }]] },
    // the two release cinematics (timings = bwanim259 TL phases: stance, draw, raise, call, burst, pose)
    rel_s: { dur: 2.0, k: [[0.0, { t: 0.1 }], [0.35, { Rs: -0.6, Re: -0.8, ty: -0.3, t: 0.15 }], [0.8, { Rs: -2.8, Re: -0.2, ty: 0 }], [1.0, { Rs: -2.85, Re: -0.15, h: -0.15 }],
      [1.2, { Rs: -2.9, Ls: -0.8, Lz: 0.5, h: -0.3, t: -0.1 }], [1.4, { Rs: -1.2, Re: -0.3, Ls: -0.3, t: 0.1 }], [1.95, { Rs: -1.0, Re: -0.3, t: 0.05 }]] },
    rel_l: { dur: 4.0, k: [[0.0, { t: 0.1 }], [0.6, { Rs: -0.6, Re: -0.9, ty: -0.35, t: 0.2, Lk: 0.3, Rk: 0.3 }], [1.5, { Rs: -2.8, Re: -0.2, ty: 0, Lk: 0.2, Rk: 0.2 }],
      [2.1, { Rs: -2.9, Re: -0.1, h: -0.25, Ls: -0.5 }], [2.6, { Rs: -2.95, Ls: -1.2, Lz: 0.8, h: -0.4, t: -0.2, Lk: 0.6, Rk: 0.6, Ll: -0.4 }],
      [2.9, { Rs: -1.3, Re: -0.3, Ls: -0.4, t: 0.15, Lk: 0.2, Rk: 0.2 }], [3.9, { Rs: -1.1, Re: -0.3, t: 0.1 }]] }
  };
  var IDS = ["beamPush", "dashLean", "roar", "lunge", "bowShot", "bowSky", "bowCharge", "maskOn", "mantle", "crown", "formOff", "rel_s", "rel_l"];
  function jref(p, j) {
    switch (j) {
      case "t": return [p.torso, "x"]; case "ty": return [p.torso, "y"]; case "h": return [p.head, "x"];
      case "Ls": return [p.armL && p.armL.sh, "x"]; case "Lz": return [p.armL && p.armL.sh, "z"]; case "Le": return [p.armL && p.armL.el, "x"];
      case "Rs": return [p.armR && p.armR.sh, "x"]; case "Rz": return [p.armR && p.armR.sh, "z"]; case "Re": return [p.armR && p.armR.el, "x"];
      case "Ll": return [p.legL && p.legL.hp, "x"]; case "Rl": return [p.legR && p.legR.hp, "x"]; case "Lk": return [p.legL && p.legL.kn, "x"]; case "Rk": return [p.legR && p.legR.kn, "x"];
    }
    return [null, ""];
  }
  // value of joint j at time t (linear between the keys that name it; before the first key: the first value)
  function sample(clip, j, t) {
    var a = null, b = null, K = clip.k;
    for (var i = 0; i < K.length; i++) { if (K[i][1][j] === undefined) continue; if (K[i][0] <= t) a = K[i]; else { b = K[i]; break; } }
    if (!a && !b) return null; if (!a) return b[1][j]; if (!b) return a[1][j];
    var u = (t - a[0]) / (b[0] - a[0] || 1); return a[1][j] + (b[1][j] - a[1][j]) * u;
  }
  function env(clip, t) { var i = Math.min(1, t / 0.12), o = Math.min(1, (clip.dur - t) / 0.15); return Math.max(0, Math.min(i, o)); }
  var JOINTS = ["t", "ty", "h", "Ls", "Lz", "Le", "Rs", "Rz", "Re", "Ll", "Rl", "Lk", "Rk"];
  // apply one clip frame on parts; returns false when the clip is over
  function applyClip(p, st) {
    var c = CLIPS[st.clip]; if (!c || st.t >= c.dur) return false;
    var w = env(c, st.t);
    for (var i = 0; i < JOINTS.length; i++) {
      var v = sample(c, JOINTS[i], st.t); if (v === null) continue;
      var r = jref(p, JOINTS[i]), o = r[0]; if (!o || !o.rotation) continue;
      o.rotation[r[1]] = o.rotation[r[1]] + (v - o.rotation[r[1]]) * w;
    }
    return true;
  }

  /* ------------------------------------------------------------------ local cue + vx */
  var LOCAL = { seq: 0, clip: "", t: 0, bw: "" };
  function playLocal(id) { if (!on() || !CLIPS[id]) return false; LOCAL.seq = (LOCAL.seq + 1) % 1296; LOCAL.clip = id; LOCAL.t = 0; LOCAL.started = true; ST.plays++; return true; }
  function hookVx() {
    var prev = G.__slInjVx; if (prev && prev.__a276) return;
    var f = function (s) {
      if (typeof prev === "function") { try { prev(s); } catch (e) {} }
      try { if (s && on()) { if (LOCAL.started) s.a276 = LOCAL.seq.toString(36) + "." + IDS.indexOf(LOCAL.clip); if (LOCAL.bw) s.b276 = LOCAL.bw; } } catch (e) {}
    };
    if (prev) for (var k in prev) if (k.slice(0, 2) === "__") f[k] = prev[k];
    f.__a276 = 1; G.__slInjVx = f;
  }
  function encBw(msg) { if (!msg || msg.t !== "bwx") return ""; var e = typeof msg.e === "string" && /^[A-Za-z0-9_-]{0,16}$/.test(msg.e) ? msg.e : ""; return msg.k + "." + Math.round(msg.s / 100).toString(36) + "." + e; }
  function decBw(s) {
    if (typeof s !== "string" || s.length > 40) return null; var p = s.split("."); if (p.length !== 3) return null;
    var k = parseInt(p[0], 10), ds = parseInt(p[1], 36); if (!(k === 0 || k === 1 || k === 2) || !(ds > 0)) return null;
    if (!/^[A-Za-z0-9_-]{0,16}$/.test(p[2])) return null; return { k: k, s: ds * 100, e: p[2] };
  }
  function netNow() { try { var e = G.SLEco; if (e && typeof e.now === "function") { var v = e.now(); if (v > 1e12) return v; } } catch (x) {} return Date.now(); }
  var BWPOS = {};
  if (!G.SLbwAnimNet) G.SLbwAnimNet = {
    __m276: 1,
    send: function (msg) {
      if (!on()) return;
      try { LOCAL.bw = encBw(msg); ST.bwOut++; var N = G.SL2Net276; if (N && typeof N.bwxSend === "function") N.bwxSend(msg); } catch (e) { fail("bwsend", e); }
    },
    now: netNow,
    pos: function (id) { var m = BWPOS[id]; if (m) return m; try { var R = remotes(), r = R && R.get(id), o = r && (r.pos || r.model && r.model.root && r.model.root.position); return o || null; } catch (e) { return null; } }
  };

  /* ------------------------------------------------------------------ the rig layer */
  var LAYERS = [];
  var remoteN = 0, frameId = 0, remoteCount = 0;
  function camDist(m) {
    try { var g = game(), c = g && g.camera, r = m.root; if (!c || !r) return 0; var dx = c.position.x - r.position.x, dz = c.position.z - r.position.z; return Math.sqrt(dx * dx + dz * dz); } catch (e) { return 0; }
  }
  function layer(m, dt, H, parts) {
    var g = game(), local = !!(g && g.player && g.player.model === m), vx = !local && H && H.vx;
    if (!local && !(vx && (vx.a276 || vx.k275 || vx.b276)) && !m.__a276) return;
    parts = parts || m.parts; if (!parts) return;
    var st = m.__a276 || (m.__a276 = { clip: "", t: 0, a: null, k: null, b: null, kseq: -1, bowT: 0, id: "" });
    if (local) {
      if (LOCAL.clip) { LOCAL.t += dt; st.clip = LOCAL.clip; st.t = LOCAL.t; if (!applyClip(parts, st)) LOCAL.clip = ""; }
    } else {
      var d = camDist(m), far = d > 30; if (far) ST.lod++;
      // clip cue
      if (vx && vx.a276 !== st.a) {
        var first = st.a === null; st.a = vx.a276 || "";
        if (!first && st.a) { var ci = parseInt(st.a.split(".")[1], 10), id = IDS[ci]; if (id && !far && remoteCount < 6) { st.clip = id; st.t = 0; ST.remotePlays++; } }
      }
      if (st.clip) { remoteCount++; st.t += dt; if (!applyClip(parts, st)) st.clip = ""; }
      // kit look + visual effect on each new cast
      var K = G.SL2Kit275;
      if (K && typeof K.dress === "function" && vx) {
        var look = vx.k275 ? K.decode(vx.k275) : null, t = nowS();
        if (look && look.seq !== st.kseq) { if (st.kseq >= 0 && look.last && look.last !== "form" && d < 60) { var r = m.root || {}; K.remoteFx(look, r.position, r.rotation ? r.rotation.y : 0); ST.rfx++; if (look.race === "quincy") st.bowT = t + 2.5; } st.kseq = look.seq; }
        if (look) look.bow = look.race === "quincy" && (look.form || t < st.bowT);
        K.dress(m, look && d < 60 ? look : null, far); ST.dressed++;
      }
      // release cue (vx path; skipped while the server relay carries releases)
      if (vx && vx.b276 !== st.b) {
        st.b = vx.b276 || "";
        var N = G.SL2Net276, relay = N && typeof N.bwxLive === "function" && N.bwxLive();
        var bw = !relay ? decBw(st.b) : null;   // a stale cue (seen on first sight) is dropped by its age below
        if (bw) { if (!st.id) st.id = "m276:" + (++remoteN); BWPOS[st.id] = m.root ? m.root.position : null; remoteRelease(m, st, { t: "bwx", v: 1, p: st.id, k: bw.k, s: bw.s, e: bw.e, q: m.root ? [m.root.position.x, m.root.position.y, m.root.position.z] : null }); }
      }
    }
    for (var i = 0; i < LAYERS.length; i++) { try { LAYERS[i](m, dt, H, local); } catch (e) { fail("layer", e); } }
  }
  function remoteRelease(m, st, msg) {
    if (msg.k !== 0 && netNow() - msg.s > (msg.k === 2 ? 4000 : 2000)) return;   // already over
    ST.bwIn++;
    try { var A = G.SLbwAnim; if (A && typeof A.receive === "function") A.receive(msg, netNow()); } catch (e) {}
    if (m && st) { if (msg.k === 0) st.clip = ""; else { st.clip = msg.k === 2 ? "rel_l" : "rel_s"; st.t = Math.max(0, (netNow() - msg.s) / 1000); if (st.t >= CLIPS[st.clip].dur) st.clip = ""; } }
  }
  // net276 calls this for server-relayed releases (real player id)
  function onRelay(msg) {
    if (!on() || !msg) return;
    try {
      var R = remotes(), r = R && R.get(msg.p), m = r && r.model; if (m) wrapModel(m);
      var st = m ? m.__a276 || (m.__a276 = { clip: "", t: 0, a: null, k: null, b: null, kseq: -1, bowT: 0, id: "" }) : null;
      remoteRelease(m, st, msg);
    } catch (e) { fail("relay", e); }
  }

  /* ------------------------------------------------------------------ wrap each model's animate() (no __slA2 change) */
  function remotes() { var g = game(), mp = g && g.mp, r = mp && (mp.real || mp); return r && r.remotes && typeof r.remotes.forEach === "function" ? r.remotes : null; }
  var WRAPPED = [];
  function wrapModel(m) {
    if (!m || typeof m.animate !== "function" || m.animate.__m276) return;
    var orig = m.animate;
    var f = function (dt, H) { var r = orig.apply(this, arguments); if (on()) { try { layer(this, dt, H, this.parts); } catch (e) { fail("drive", e); } } return r; };
    f.__m276 = 1; f.__orig = orig; m.animate = f; WRAPPED.push(m); ST.wraps++;
    if (WRAPPED.length > 400) WRAPPED = WRAPPED.filter(function (x) { return x.animate && x.animate.__m276; }).slice(-200);
  }
  function wrap() {
    var g = game(); if (g && g.player) wrapModel(g.player.model);
    var R = remotes(); if (R) R.forEach(function (r) { r && wrapModel(r.model); });
  }
  function unwrap() { for (var i = 0; i < WRAPPED.length; i++) { var m = WRAPPED[i]; if (m.animate && m.animate.__m276) m.animate = m.animate.__orig; } WRAPPED = []; }
  function tick() {
    try {
      if (killed()) { unwrap(); return; }
      if (!on()) return;
      wrap(); hookVx(); remoteCount = 0;
    } catch (e) { fail("install", e); }
  }
  // remoteCount is per frame: reset from rAF when available, else from the 1 s tick
  function rf() { remoteCount = 0; frameId++; if (!killed() && G.requestAnimationFrame) G.requestAnimationFrame(rf); }
  if (G.requestAnimationFrame) G.requestAnimationFrame(rf);
  var iv = setInterval(tick, 1000); tick();

  G.SL2Anim276 = {
    VERSION: VERSION, on: on, CLIPS: CLIPS, IDS: IDS, playLocal: playLocal, onRelay: onRelay,
    addLayer: function (f) { if (typeof f === "function") LAYERS.push(f); },
    _sample: sample, _applyClip: applyClip, _encBw: encBw, _decBw: decBw, _layer: layer, _wrapModel: wrapModel, _tick: tick, _stop: function () { clearInterval(iv); ST.off = true; unwrap(); },
    f8: function () { return { v: VERSION, on: on(), killed: killed(), errs: ST.errs, last: ST.last, wraps: ST.wraps, plays: ST.plays, remotePlays: ST.remotePlays, dressed: ST.dressed, rfx: ST.rfx, bwIn: ST.bwIn, bwOut: ST.bwOut, lod: ST.lod, models: WRAPPED.length }; }
  };
})();
