/* sl2compat270.js - SL2 m270: cross-browser layer (Chrome, Edge, Firefox, Safari macOS / iOS / iPadOS, Samsung Internet).
   Classic script, loaded after perf163.js and before game.js runs. Feature detection only: no browser sniffing decides
   behaviour (the user-agent is read for the F8 report label and nothing else).
   Does NOTHING unless the SL2 switch is open (same gate as sl2gfx269.js). Kill switch: localStorage.slM270Compat = "0"
   or window.__slM270Compat = false. Each fix has its own switch (localStorage.slM270C_<name> = "0") and turns itself
   off after 3 errors.

   Fixes (each only when the feature check says it is needed):
   - idle:      requestIdleCallback / cancelIdleCallback fallback (Safari has none) for SL2 time-sliced work.
   - lock:      no Pointer Lock (iPhone Safari, some embedded views): requestPointerLock resolves without locking, so the
                game's own drag-to-look keeps working and the "Click to look around" hint never loops.
   - spike:     the first mouse moves right after pointer lock can jump hundreds of pixels (seen in Firefox and Chromium);
                any move over 250 px in the first 3 events after locking is taken back out of the camera input.
   - audio:     iOS/iPadOS Safari audio: unlock on touchend/click (the gestures WebKit accepts), play one silent sample,
                and resume a context left "interrupted" (after a call or Siri), which game.js only handles for "suspended".
   - gesture:   iOS ignores user-scalable=no: pinch / double-tap zoom over the HUD is blocked while playing.
   - viewport:  visualViewport (iOS URL bar / keyboard) and ResizeObserver: if the window size changes without a resize
                event the game's own resize handler is triggered; --sl2-vvh / --sl2-vvtop CSS variables for SL2 UI.
   - has:       CSS :has() missing (Firefox < 121, Safari < 15.4, older Samsung Internet): the two game rules that hide the
                multiplayer bar under menus get a class-based copy.
   - colormix:  color-mix() missing (Safari < 16.2, Firefox < 113, Samsung Internet < 22): fallback colours for the 6 game
                rules that use it, so those borders and backgrounds don't vanish.
   - webgl2:    three.js r170 (bundled in game.js) needs WebGL 2; there is no WebGL 1 render path. When WebGL 2 is missing
                the generic start error is replaced by a clear one that says which browser versions work.
   - canvas:    WebKit touch devices cap total 2D-canvas memory; canvases of disposed textures are shrunk to 0x0 once
                nothing in the scene uses them (only where the gesture-event feature shows a WebKit touch browser).
   - scheme:    page declares it is dark (color-scheme), which stops forced-dark modes (Samsung Internet) recolouring it.
   - shader:    a shader that fails to compile (drivers differ: Firefox on macOS/Linux uses the native GL compiler, not
                ANGLE) no longer leaves a black or missing object silently: three.js's shader error hook records the
                first error line for the F8 report, and if the failing shader is one of SL2's own (sky dome, rim light,
                bloom-lite) only that look part is switched off, so the game keeps its plain look instead.
   - fullscreen: one helper over the standard and webkit-prefixed Fullscreen API; offered only where it exists.
   Report: SL2Compat270.report() (also shown in the F8 overlay): engine guess, WebGL version, max texture size, float /
   half-float render targets, parallel shader compile, compressed texture formats, pointer lock, fullscreen, audio,
   idle callback, ResizeObserver, visualViewport, passive listeners, :has(), color-mix(), regex lookbehind, and which
   fixes are active. */
(function (G) {
  "use strict";
  if (G.SL2Compat270) return;
  var VERSION = "m270-compat-1";
  function lsg(k) { try { return G.localStorage ? G.localStorage.getItem(k) : null; } catch (e) { return null; } }
  function now() { return G.performance && G.performance.now ? G.performance.now() : Date.now(); }
  function killed() { return G.__slM270Compat === false || lsg("slM270Compat") === "0" || G.__slM269 === false || lsg("slM269") === "0"; }
  function open() { if (killed()) return false; var X = G.SL2Gfx269; if (X && typeof X.open === "function") return X.open(); try { var s = G.__slServer; return !!(s && s.sl2Open === true); } catch (e) { return false; } }

  /* ------------------------------------------------------------------ feature detection (pure: takes a window-like object) */
  function passiveOk(W) {
    var ok = false;
    try { var o = Object.defineProperty({}, "passive", { get: function () { ok = true; return true; } }); W.addEventListener("sl2t", null, o); W.removeEventListener("sl2t", null, o); } catch (e) {}
    return ok;
  }
  function cssOk(W, prop, val) { try { return !!(W.CSS && W.CSS.supports && (val === undefined ? W.CSS.supports(prop) : W.CSS.supports(prop, val))); } catch (e) { return false; } }
  function lookbehindOk() { try { return new RegExp("(?<=a)b").test("ab"); } catch (e) { return false; } }
  function glInfo(W, gl) {
    var r = { webgl: 0, renderer: "", vendor: "", maxTex: 0, maxRB: 0, samples: 0, floatRT: false, halfRT: false, floatLinear: false,
      parallel: false, compressed: [], debugInfo: false };
    try {
      var cv = null;
      if (!gl) { var d = W.document; if (!d || !d.createElement) return r; cv = d.createElement("canvas"); gl = cv.getContext("webgl2"); if (!gl) { gl = cv.getContext("webgl") || cv.getContext("experimental-webgl"); r.webgl = gl ? 1 : 0; } else r.webgl = 2; }
      else r.webgl = (typeof W.WebGL2RenderingContext !== "undefined" && gl instanceof W.WebGL2RenderingContext) ? 2 : 1;
      if (!gl) return r;
      r.maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 0; r.maxRB = gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) || 0;
      if (r.webgl === 2 && gl.MAX_SAMPLES) r.samples = gl.getParameter(gl.MAX_SAMPLES) || 0;
      var dbg = gl.getExtension("WEBGL_debug_renderer_info"); r.debugInfo = !!dbg;
      // Firefox (92+) and Safari already return the unmasked name from RENDERER; the debug extension is optional
      r.renderer = String((dbg && gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || "");
      r.vendor = String((dbg && gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL)) || gl.getParameter(gl.VENDOR) || "");
      r.floatRT = !!gl.getExtension("EXT_color_buffer_float");
      r.halfRT = r.floatRT || !!gl.getExtension("EXT_color_buffer_half_float");
      r.floatLinear = !!gl.getExtension("OES_texture_float_linear");
      r.parallel = !!gl.getExtension("KHR_parallel_shader_compile");
      [["s3tc", "WEBGL_compressed_texture_s3tc"], ["etc", "WEBGL_compressed_texture_etc"], ["astc", "WEBGL_compressed_texture_astc"], ["bptc", "EXT_texture_compression_bptc"], ["pvrtc", "WEBGL_compressed_texture_pvrtc"]]
        .forEach(function (p) { try { if (gl.getExtension(p[1])) r.compressed.push(p[0]); } catch (e) {} });
      if (cv) { var lose = gl.getExtension("WEBGL_lose_context"); if (lose) lose.loseContext(); }
    } catch (e) { r.err = String(e && e.message || e).slice(0, 80); }
    return r;
  }
  function detect(W, gl) {
    var nav = W.navigator || {}, d = W.document, el = (W.Element && W.Element.prototype) || {}, de = d && d.documentElement;
    var f = {
      gl: glInfo(W, gl),
      pointerLock: "requestPointerLock" in el || !!(W.HTMLCanvasElement && "requestPointerLock" in W.HTMLCanvasElement.prototype),
      fullscreen: !!(de && (de.requestFullscreen || de.webkitRequestFullscreen)) && !!(d && (d.fullscreenEnabled || d.webkitFullscreenEnabled)),
      fsPrefixed: !!(de && !de.requestFullscreen && de.webkitRequestFullscreen),
      audio: typeof W.AudioContext !== "undefined" ? "standard" : typeof W.webkitAudioContext !== "undefined" ? "webkit" : "none",
      idle: typeof W.requestIdleCallback === "function",
      resizeObs: typeof W.ResizeObserver === "function",
      vv: !!W.visualViewport,
      offscreen: typeof W.OffscreenCanvas === "function",
      bitmap: typeof W.createImageBitmap === "function",
      passive: passiveOk(W),
      touch: (nav.maxTouchPoints || 0) > 0 || "ontouchstart" in W,
      gesture: "ongesturestart" in W, // WebKit touch (iOS / iPadOS Safari and every iOS browser)
      has: cssOk(W, "selector(:has(a))"),
      colorMix: cssOk(W, "color", "color-mix(in srgb, red 50%, blue)"),
      dvh: cssOk(W, "height", "100dvh"),
      backdrop: cssOk(W, "backdrop-filter", "blur(2px)") || cssOk(W, "-webkit-backdrop-filter", "blur(2px)"),
      lookbehind: lookbehindOk(),
      userActivation: !!nav.userActivation,
      memApi: !!(W.performance && W.performance.memory),
      deviceMemory: nav.deviceMemory || 0,
      battery: typeof nav.getBattery === "function",
      cores: nav.hardwareConcurrency || 0
    };
    f.engine = engineGuess(W, f);
    return f;
  }
  // engine label for the report only, from features (never used to switch behaviour)
  function engineGuess(W, f) {
    var ua = String((W.navigator && W.navigator.userAgent) || "");
    var label = /SamsungBrowser/.test(ua) ? "Samsung Internet" : /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /CriOS|FxiOS|EdgiOS/.test(ua) ? "iOS browser (WebKit)" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "unknown";
    var eng = typeof W.InstallTrigger !== "undefined" || "mozInnerScreenX" in W ? "Gecko" : f.gesture || (!W.chrome && (typeof W.webkitConvertPointFromNodeToPage === "function" || typeof W.WebKitCSSMatrix !== "undefined" || typeof W.webkitAudioContext !== "undefined")) ? "WebKit" : W.chrome ? "Blink" : "unknown";
    return { label: label, engine: eng };
  }
  // which fixes the features call for (pure)
  function plan(f) {
    return {
      idle: !f.idle, lock: !f.pointerLock, spike: f.pointerLock, audio: f.audio !== "none", gesture: f.gesture,
      viewport: f.vv || f.resizeObs, has: !f.has, colormix: !f.colorMix, webgl2: f.gl.webgl !== 2, canvas: f.gesture && f.touch, scheme: true, shader: true,
      fullscreen: f.fullscreen
    };
  }

  /* ------------------------------------------------------------------ the fixes */
  var S = { on: false, f: null, plan: null, act: {}, errs: {}, off: {}, n: { spikes: 0, unlocks: 0, resumes: 0, interrupted: 0, gestures: 0, resizes: 0, hasTick: 0, canvasFreed: 0, lockShim: 0, shaderErr: 0, shaderPartsOff: 0 }, undo: [] };
  function fixOn(name) { return !S.off[name] && lsg("slM270C_" + name) !== "0"; }
  function guard(name, fn) {
    return function () {
      if (S.off[name]) return;
      try { return fn.apply(this, arguments); } catch (e) { S.errs[name] = (S.errs[name] || 0) + 1; if (S.errs[name] >= 3) { S.off[name] = 1; try { console.warn("[m270 compat] " + name + " off after 3 errors", e); } catch (x) {} } }
    };
  }
  function lopt(passive, capture) { return S.f && S.f.passive ? { passive: !!passive, capture: !!capture } : !!capture; }
  function listen(tgt, type, fn, o) { if (!tgt || !tgt.addEventListener) return; tgt.addEventListener(type, fn, o); S.undo.push(function () { try { tgt.removeEventListener(type, fn, o); } catch (e) {} }); }
  function style(id, css) { var d = G.document; if (!d || !d.head || d.getElementById(id)) return; var s = d.createElement("style"); s.id = id; s.textContent = css; d.head.appendChild(s); S.undo.push(function () { try { s.remove(); } catch (e) {} }); }

  // idle callback fallback (SL2 code calls SL2Compat270.idle, and the global is filled only if missing)
  function idleShim(cb, o) {
    var t0 = now(), lim = (o && o.timeout) || 50;
    return setTimeout(function () { cb({ didTimeout: false, timeRemaining: function () { return Math.max(0, 12 - (now() - t0)); } }); }, Math.min(lim, 16));
  }
  function idle(cb, o) { return typeof G.requestIdleCallback === "function" ? G.requestIdleCallback(cb, o) : idleShim(cb, o); }

  function installIdle() { if (typeof G.requestIdleCallback === "function") return; G.requestIdleCallback = idleShim; G.cancelIdleCallback = function (id) { clearTimeout(id); }; S.undo.push(function () { if (G.requestIdleCallback === idleShim) { try { delete G.requestIdleCallback; delete G.cancelIdleCallback; } catch (e) { G.requestIdleCallback = undefined; } } }); }

  // no Pointer Lock: resolve without locking (drag-to-look in game.js keeps working), exit is a no-op
  function installLockShim() {
    var P = G.HTMLCanvasElement && G.HTMLCanvasElement.prototype, D = G.document; if (!P || "requestPointerLock" in P) return;
    P.requestPointerLock = function () { S.n.lockShim++; return Promise.resolve(); };
    if (D && !D.exitPointerLock) D.exitPointerLock = function () {};
    S.undo.push(function () { try { delete P.requestPointerLock; } catch (e) {} });
  }
  // first-move spike filter after pointer lock
  var spikeLeft = 0;
  function onLockChange() { var d = G.document; spikeLeft = d && d.pointerLockElement ? 3 : 0; }
  function onMove(e) {
    if (spikeLeft <= 0) return; spikeLeft--;
    var mx = e.movementX || 0, my = e.movementY || 0; if (Math.abs(mx) < 250 && Math.abs(my) < 250) return;
    var inp = G.SL && G.SL.input; if (!inp || !inp.look) return;
    inp.look.x -= mx; inp.look.y -= my; S.n.spikes++;
  }
  // audio unlock + interrupted resume
  var unlocked = false;
  function audioCtx() { try { var b = G.__slMusicBus && G.__slMusicBus(); return b && b.ctx; } catch (e) { return null; } }
  function onGestureAudio() {
    var c = audioCtx(); if (!c || c.state === "closed") return;
    if (c.state === "interrupted") S.n.interrupted++;
    if (c.state !== "running" && !(G.document && G.document.hidden)) { try { var p = c.resume(); S.n.resumes++; if (p && p.catch) p.catch(function () {}); } catch (e) {} }
    if (!unlocked) { unlocked = true; S.n.unlocks++; try { var b = c.createBuffer(1, 1, c.sampleRate || 44100), s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start(0); } catch (e) {} }
  }
  function onStateCheck() { var c = audioCtx(); if (c && c.state === "interrupted") S.n.interrupted++; }
  // iOS pinch / double-tap zoom over the HUD while playing
  function onGesture(e) { var s = G.SL; if (s && s.playing && e.cancelable) { e.preventDefault(); S.n.gestures++; } }
  // viewport: fire the game's resize when the size changed without a resize event
  var lastW = 0, lastH = 0, lastEvt = 0, vvPending = false;
  function sizeNow() { var vv = G.visualViewport; return { w: G.innerWidth || 0, h: G.innerHeight || 0, vh: vv ? vv.height : G.innerHeight || 0, top: vv ? vv.offsetTop : 0 }; }
  function onWinResize() { lastEvt = now(); var z = sizeNow(); lastW = z.w; lastH = z.h; }
  function checkSize() {
    vvPending = false; var z = sizeNow(), d = G.document;
    if (d && d.documentElement && d.documentElement.style) { d.documentElement.style.setProperty("--sl2-vvh", Math.round(z.vh) + "px"); d.documentElement.style.setProperty("--sl2-vvtop", Math.round(z.top) + "px"); }
    var r = G.SL && G.SL.renderer, cv = r && r.domElement, cw = cv ? cv.clientWidth : lastW, ch = cv ? cv.clientHeight : lastH;
    var off = Math.abs(cw - z.w) > 2 || Math.abs(ch - z.h) > 2;
    if (off && now() - lastEvt > 150) { lastEvt = now(); lastW = z.w; lastH = z.h; S.n.resizes++; try { G.dispatchEvent(new G.Event("resize")); } catch (e) {} }
  }
  function queueSize() { if (vvPending) return; vvPending = true; (G.requestAnimationFrame || setTimeout)(checkSize); }
  // :has() fallback: mirror the two hide rules with body classes
  function hasTick() {
    var d = G.document; if (!d || !d.body) return; S.n.hasTick++;
    var gm = !!d.getElementById("gameMenu"), mm = d.getElementById("mainMenu"), mms = !!(mm && mm.classList && mm.classList.contains("show"));
    d.body.classList.toggle("sl2hGM", gm); d.body.classList.toggle("sl2hMM", mms);
  }
  var HAS_CSS = "body.sl2hGM #mpUi{display:none!important}body.sl2hMM #mpUi,body.sl2hMM #mpParty,body.sl2hMM #mpDuel,body.sl2hMM #mpInv{display:none!important}";
  var MIX_CSS = ".mb2Row.on{background:linear-gradient(90deg,rgba(255,255,255,.1),#ffffff05)}" +
    ".mb2Det{border:1px solid rgba(106,140,255,.45);background:radial-gradient(circle at 100% 0,rgba(106,140,255,.18),transparent 55%),#ffffff08}" +
    ".pgHero{border:1px solid rgba(204,51,51,.55)}.pgCrest{background:radial-gradient(circle,#511414,#0b0b0e 72%);border:1px solid rgba(204,51,51,.6)}" +
    ".pgHeroTx b{text-shadow:0 0 12px rgba(204,51,51,.4)}.susMv{background:radial-gradient(circle at 50% 40%,rgba(138,60,255,.55),#080410e0 75%)}";
  // WebGL 2 missing: clear start message (three.js r170 has no WebGL 1 path)
  var GL2_MSG = "This game needs WebGL 2, which this browser or device does not offer. It works in Chrome or Edge 56+, Firefox 51+, Safari 15+ (macOS, iPhone, iPad) and Samsung Internet 7+. Update the browser, or turn on hardware acceleration in its settings.";
  function webgl2Watch() {
    var n = 0, iv = setInterval(function () {
      var d = G.document, t = d && d.querySelector && d.querySelector("#loading .tag");
      if (t && /could not start WebGL/i.test(t.textContent || "")) { t.textContent = GL2_MSG; clearInterval(iv); }
      if (++n > 120) clearInterval(iv);
    }, 250);
  }
  // WebKit touch: release 2D canvases of disposed textures once nothing in the scene uses them
  var CAN = { q: [], patched: null };
  function canvasPatch() {
    var T = T3(); if (!T || !T.Texture || CAN.patched) return; var P = T.Texture.prototype, orig = P.dispose; CAN.patched = { P: P, orig: orig };
    P.dispose = function () {
      try { var im = this.image; if (fixOn("canvas") && !S.off.canvas && im && im.getContext && !im.isConnected && im.width * im.height >= 4096) CAN.q.push({ c: im, t: now() }); } catch (e) {}
      return orig.apply(this, arguments);
    };
    S.undo.push(function () { if (CAN.patched) { CAN.patched.P.dispose = CAN.patched.orig; CAN.patched = null; } });
  }
  function canvasSweep() {
    if (!CAN.q.length) return; var g = G.SL && G.SL.game, live = new Set(), t = now();
    if (g && g.scene) g.scene.traverse(function (o) { var m = o.material; if (!m) return; var L = Array.isArray(m) ? m : [m]; for (var i = 0; i < L.length; i++) { var x = L[i]; if (x.map && x.map.image) live.add(x.map.image); if (x.alphaMap && x.alphaMap.image) live.add(x.alphaMap.image); } });
    for (var i = CAN.q.length - 1; i >= 0; i--) { var e = CAN.q[i]; if (t - e.t < 3000) continue; CAN.q.splice(i, 1); if (!live.has(e.c) && !e.c.isConnected && e.c.width > 0) { e.c.width = 0; e.c.height = 0; S.n.canvasFreed++; } }
  }
  function T3() { try { var c = typeof G.__SL2cctx === "function" ? G.__SL2cctx() : null; if (c && c.T3) return c.T3; } catch (e) {} return G.THREE || null; }
  // dark colour scheme declaration (forced-dark modes)
  function scheme() {
    var d = G.document; if (!d || !d.head) return;
    if (!d.querySelector('meta[name="color-scheme"]')) { var m = d.createElement("meta"); m.name = "color-scheme"; m.content = "dark"; d.head.appendChild(m); S.undo.push(function () { try { m.remove(); } catch (e) {} }); }
  }
  // fullscreen helper (standard or webkit-prefixed)
  function fsEl() { var d = G.document; return d ? (d.fullscreenElement || d.webkitFullscreenElement || null) : null; }
  function fullscreen(want) {
    var d = G.document, de = d && d.documentElement; if (!de) return false;
    if (want === undefined) want = !fsEl();
    try {
      if (want) { var f = de.requestFullscreen || de.webkitRequestFullscreen; if (!f) return false; var p = f.call(de); if (p && p.catch) p.catch(function () {}); }
      else { var x = d.exitFullscreen || d.webkitExitFullscreen; if (x && fsEl()) { var q = x.call(d); if (q && q.catch) q.catch(function () {}); } }
      return true;
    } catch (e) { return false; }
  }

  /* ------------------------------------------------------------------ on / off */
  // shader compile guard: which SL2 look part a failing shader belongs to (by its own uniform names)
  function shaderPart(src) {
    src = String(src || "");
    if (src.indexOf("uRimC") >= 0) return "rim";
    if (src.indexOf("uHor") >= 0 && src.indexOf("uGlow") >= 0) return "sky";
    if (src.indexOf("tMap") >= 0 && src.indexOf("uPx") >= 0) return "bloom";
    return "";
  }
  function firstErr(log) { var L = String(log || "").split(/\r?\n/); for (var i = 0; i < L.length; i++) if (/ERROR/i.test(L[i])) return L[i].trim().slice(0, 140); return (L[0] || "").trim().slice(0, 140); }
  function onShaderErr(gl, prog, vs, fs) {
    S.n.shaderErr++;
    var fsrc = "", vsrc = "", flog = "", vlog = "", plog = "";
    try { fsrc = gl.getShaderSource(fs) || ""; vsrc = gl.getShaderSource(vs) || ""; flog = gl.getShaderInfoLog(fs) || ""; vlog = gl.getShaderInfoLog(vs) || ""; plog = gl.getProgramInfoLog(prog) || ""; } catch (e) {}
    var part = shaderPart(fsrc + "\n" + vsrc);
    S.lastShader = (part ? "SL2 " + part + ": " : "game: ") + firstErr(flog || vlog || plog);
    try { console.error("[m270 compat] shader compile failed (" + (part || "game") + ")\n" + (flog || vlog || plog)); } catch (e) {}
    if (part) { var F = G.SL2Fx270; if (F && typeof F.offPart === "function" && F.offPart(part, "shader did not compile in this browser")) S.n.shaderPartsOff++; }
  }
  function shaderGuard() {
    var tries = 0;
    var t = setInterval(function () {
      tries++; var r = G.SL && G.SL.renderer;
      if (!r || !r.debug) { if (tries > 120) clearInterval(t); return; }
      clearInterval(t);
      var prev = r.debug.onShaderError; if (prev && prev.__m270) return;
      var h = function (gl, prog, vs, fs) { try { onShaderErr(gl, prog, vs, fs); } catch (e) {} if (typeof prev === "function") try { prev(gl, prog, vs, fs); } catch (e) {} };
      h.__m270 = 1; r.debug.onShaderError = h;
      S.undo.push(function () { try { if (r.debug.onShaderError === h) r.debug.onShaderError = prev || null; } catch (e) {} });
    }, 500);
    ivs.push(t);
  }

  var ivs = [];
  function on() {
    if (S.on) return; S.on = true; S.undo = [];
    var gl = null; try { var r = G.SL && G.SL.renderer; gl = r && r.getContext ? r.getContext() : null; } catch (e) {}
    S.f = detect(G, gl); S.plan = plan(S.f); var P = S.plan, A = S.act = {};
    var D = G.document;
    if (P.idle && fixOn("idle")) { installIdle(); A.idle = 1; }
    if (P.lock && fixOn("lock")) { installLockShim(); A.lock = 1; }
    if (P.spike && fixOn("spike")) { listen(D, "pointerlockchange", guard("spike", onLockChange), false); listen(G, "mousemove", guard("spike", onMove), lopt(true, false)); A.spike = 1; }
    if (P.audio && fixOn("audio")) { var ga = guard("audio", onGestureAudio); listen(G, "touchend", ga, lopt(true, true)); listen(G, "click", ga, lopt(true, true)); listen(G, "keydown", ga, lopt(true, true)); listen(G, "pageshow", ga, false); ivs.push(setInterval(guard("audio", onStateCheck), 3000)); A.audio = 1; }
    if (P.gesture && fixOn("gesture")) { var gg = guard("gesture", onGesture); listen(D, "gesturestart", gg, lopt(false, false)); listen(D, "gesturechange", gg, lopt(false, false)); style("sl2c270g", "html,body{touch-action:manipulation}#game{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}"); A.gesture = 1; }
    if (P.viewport && fixOn("viewport")) {
      listen(G, "resize", guard("viewport", onWinResize), lopt(true, false)); var qs = guard("viewport", queueSize);
      if (G.visualViewport) { listen(G.visualViewport, "resize", qs, lopt(true, false)); listen(G.visualViewport, "scroll", qs, lopt(true, false)); }
      if (typeof G.ResizeObserver === "function" && D && D.documentElement) { var ro = new G.ResizeObserver(qs); ro.observe(D.documentElement); S.undo.push(function () { try { ro.disconnect(); } catch (e) {} }); }
      else ivs.push(setInterval(qs, 1000));
      A.viewport = 1;
    }
    if (P.has && fixOn("has")) { style("sl2c270h", HAS_CSS); ivs.push(setInterval(guard("has", hasTick), 300)); A.has = 1; }
    if (P.colormix && fixOn("colormix")) { style("sl2c270m", MIX_CSS); A.colormix = 1; }
    if (P.webgl2 && fixOn("webgl2")) { webgl2Watch(); A.webgl2 = 1; }
    if (P.canvas && fixOn("canvas")) { canvasPatch(); ivs.push(setInterval(guard("canvas", canvasSweep), 2000)); A.canvas = 1; }
    if (P.scheme && fixOn("scheme")) { scheme(); A.scheme = 1; }
    if (P.shader && fixOn("shader")) { shaderGuard(); A.shader = 1; }
  }
  function off() {
    if (!S.on) return; S.on = false;
    while (ivs.length) clearInterval(ivs.pop());
    while (S.undo.length) { try { S.undo.pop()(); } catch (e) {} }
    var d = G.document; if (d && d.body) { d.body.classList.remove("sl2hGM"); d.body.classList.remove("sl2hMM"); }
  }
  function report() {
    var f = S.f || detect(G), g = f.gl, a = S.act || {}, yes = function (b) { return b ? "yes" : "no"; };
    return [
      "Browser " + f.engine.label + " (" + f.engine.engine + ", label only)",
      "WebGL " + (g.webgl || "none") + "  maxTex " + g.maxTex + "  MSAA " + g.samples + "  GPU " + (g.renderer || "?").slice(0, 38),
      "RT float " + yes(g.floatRT) + " half " + yes(g.halfRT) + "  parallel compile " + yes(g.parallel) + "  tex " + (g.compressed.join("/") || "none"),
      "lock " + yes(f.pointerLock) + "  fullscreen " + (f.fullscreen ? (f.fsPrefixed ? "webkit" : "yes") : "no") + "  audio " + f.audio + "  idleCb " + yes(f.idle),
      "ResizeObs " + yes(f.resizeObs) + "  vViewport " + yes(f.vv) + "  passive " + yes(f.passive) + "  :has " + yes(f.has) + "  color-mix " + yes(f.colorMix) + "  lookbehind " + yes(f.lookbehind),
      "fixes: " + (Object.keys(a).join(", ") || "none") + (Object.keys(S.off).length ? "  (off after errors: " + Object.keys(S.off).join(", ") + ")" : ""),
      "n: spikes " + S.n.spikes + " unlock " + S.n.unlocks + " resume " + S.n.resumes + " gest " + S.n.gestures + " resize " + S.n.resizes + " canvasFree " + S.n.canvasFreed + " shaderErr " + S.n.shaderErr,
      "texture limit " + g.maxTex + " px (bigger images are scaled down by three.js; SL2 caps at the device tier)" + (S.lastShader ? "\nlast shader error: " + S.lastShader : "")
    ];
  }

  G.SL2Compat270 = { VERSION: VERSION, open: open, state: S, report: report, idle: idle, fullscreen: fullscreen, fsActive: function () { return !!fsEl(); },
    features: function () { return S.f; }, on: on, off: off,
    _pure: { shaderPart: shaderPart, firstErr: firstErr, onShaderErr: onShaderErr, detect: detect, plan: plan, engineGuess: engineGuess, glInfo: glInfo, lookbehindOk: lookbehindOk, idleShim: idleShim, MIX_CSS: MIX_CSS, HAS_CSS: HAS_CSS, GL2_MSG: GL2_MSG } };
  if (G.__slM269Test) return;
  // check the gate twice a second (the server flag arrives after load)
  setInterval(function () { try { if (open()) on(); else off(); } catch (e) {} }, 500);
})(typeof window !== "undefined" ? window : globalThis);
