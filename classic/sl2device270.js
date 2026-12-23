/* sl2device270.js - SL2 m270: runs well on every device (phones, tablets, laptops, gaming PCs).
   Classic script, loaded after sl2gfx269.js. It drives what is already there (perf127 presets + frame limiter, the
   game's own quality manager, perf163's context-lost recovery, the game's own touch controls, sl2gfx269's
   Auto/Low/Medium/High) and adds only what was missing:

   1. Device tier: GPU name (WEBGL_debug_renderer_info, or the plain RENDERER string that Firefox and Safari give),
      device memory, CPU cores, screen size, pixel density, touch and max texture size -> device class
      (phone / tablet / laptop / desktop) and a starting level (Low / Medium / High). Used as the "recommended"
      level for SL2 Graphics = Auto. A level the player picked is never overridden.
   2. Dynamic resolution: a pixel-density cap per device class, then a render scale between 1.0 and 0.6 (0.5 on Low)
      that drops in 10 % steps when the frame rate stays under the target and climbs back in 5 % steps when it is
      smooth again. Done by wrapping renderer.setPixelRatio, so the player's own Render Scale setting is not changed
      or saved. Only while playing, never under a menu.
   3. Frame cap 30 / 60 / Unlimited (Settings > Video, "Frame cap (SL2)"), stored through perf127's own limiter
      (settings.p127Fps), so there is still exactly one loop. Weak phones start at 30 if the player never chose.
   4. Texture size per level (Low 1024 or 512 on 2 GB devices, Medium 2048, High 4096, never above the GPU limit):
      bigger image textures are redrawn smaller in idle time, one at a time; the originals are kept and put back when
      the level rises or SL2 turns off.
   5. Memory limit: estimated texture memory is checked every 5 s against a budget for the device (phone 160 MB,
      tablet 256 MB, laptop 512 MB, desktop 1 GB, lower on 2-4 GB devices); over budget lowers the texture size
      one step and clears three.js's file cache. Two lost WebGL contexts within 2 minutes (usually memory pressure on
      iPhone / iPad) drop to Low. perf163 still does the actual context-lost recovery; this file never touches it.
   6. Touch: the game already has a joystick, drag-to-look and ability / jutsu buttons on touch screens. This adds a
      "Touch controls" setting (Auto / On / Off), bigger controls on tablets, tighter ones on small landscape phones,
      safe-area room, and dvh heights for the menus that used 100vh (iOS toolbar jump). Mouse + keyboard untouched.
   7. F8 overlay: a second panel under the m269 one with device class, tier, render scale, frame cap, texture cap,
      memory estimate and the SL2Compat270 browser report.
   Gate: SL2 switch (same as sl2gfx269.js). Kill switch: localStorage.slM270Dev = "0" or window.__slM270Dev = false.
   Each part: localStorage.slM270D_<tier|dyn|cap|tex|mem|touch|css> = "0". 3 errors in a part turn that part off. */
(function (G) {
  "use strict";
  if (G.SL2Device270) return;
  var VERSION = "m270-device-1";
  function lsg(k) { try { return G.localStorage ? G.localStorage.getItem(k) : null; } catch (e) { return null; } }
  function now() { return G.performance && G.performance.now ? G.performance.now() : Date.now(); }
  function killed() { return G.__slM270Dev === false || lsg("slM270Dev") === "0" || G.__slM269 === false || lsg("slM269") === "0"; }
  function open() { if (killed()) return false; var X = G.SL2Gfx269; return !!(X && typeof X.open === "function" && X.open()); }

  /* ------------------------------------------------------------------ pure parts */
  // GPU class from the renderer string: 3 strong, 2 mid, 1 weak, 0 software
  function gpuScore(gpu) {
    var g = String(gpu || "").toLowerCase();
    if (!g) return -1;
    if (/swiftshader|llvmpipe|softpipe|software|microsoft basic/.test(g)) return 0;
    if (/rtx|gtx 1[0-9]{3}|gtx 9[6-8]0|radeon rx [5-7][0-9]{3}|rx 6[0-9]{2}0|rx 7[0-9]{2}0|radeon pro|arc a[57]|apple m[1-9]( pro| max| ultra)?|quadro|titan/.test(g)) return 3;
    if (/adreno.*(7[3-9][0-9]|8[0-9]{2})|immortalis|mali-g7[1-9]|mali-g6[1-9][0-9]|xclipse|apple a1[5-9]|apple a[2-9][0-9]/.test(g)) return 2;
    if (/iris xe|iris plus|radeon(\(tm\))? (graphics|vega 1[01])|780m|680m|gtx|mx[1-5][0-9]{2}|adreno.*(6[4-9][0-9])|mali-g6[8-9]|mali-g7[0-9]/.test(g)) return 2;
    if (/apple gpu/.test(g)) return 2; // Safari hides the model; screen + cores decide below
    if (/adreno|mali|powervr|sgx|intel.*(hd|uhd)|hd graphics|uhd graphics|vega [3-8]|radeon r[2-7]|videocore|tegra/.test(g)) return 1;
    return 2;
  }
  // info: {gpu, mem, cores, sw, sh, dpr, touch, maxTex, webgl}
  function classify(info) {
    var sw = Math.max(info.sw || 0, info.sh || 0), sh = Math.min(info.sw || 0, info.sh || 0), touch = !!info.touch;
    var g0 = gpuScore(info.gpu), cls = touch ? (sh < 500 ? "phone" : "tablet") : ((g0 === 3 && !/apple/i.test(info.gpu || "")) || sw >= 2400 ? "desktop" : "laptop");
    if (touch && sh >= 500 && sw >= 1300 && (info.cores || 0) >= 8 && /apple m|rtx|radeon/i.test(info.gpu || "")) cls = "tablet"; // touch laptops / iPad Pro stay tablet
    var g = gpuScore(info.gpu), mem = info.mem || 0, cores = info.cores || 0, score;
    if (g === 0 || (info.webgl || 2) < 2) score = 0;
    else if (g === -1) score = touch ? 1 : 2;
    else score = g;
    if (/apple gpu/i.test(info.gpu || "")) score = cls === "phone" ? ((cores && cores <= 4) || (info.maxTex && info.maxTex <= 4096) ? 1 : 2) : cls === "tablet" ? 2 : 3;
    if (mem && mem <= 2) score = Math.min(score, 1);
    else if (mem && mem <= 4 && cls !== "desktop") score = Math.min(score, 2);
    if (cores && cores <= 2) score = Math.min(score, 1);
    if (cls === "phone") score = Math.min(score, 2); // phones never start on High (heat + battery)
    var tier = score >= 3 ? "high" : score === 2 ? "medium" : "low";
    var prCap = { phone: [1, 1.25, 1.5], tablet: [1, 1.25, 1.5], laptop: [1, 1.25, 1.5], desktop: [1, 1.5, 2] }[cls][tier === "low" ? 0 : tier === "medium" ? 1 : 2];
    var texCap = tier === "low" ? (mem && mem <= 2 ? 512 : 1024) : tier === "medium" ? 2048 : 4096;
    if (info.maxTex) texCap = Math.min(texCap, info.maxTex);
    var budget = { phone: 160, tablet: 256, laptop: 512, desktop: 1024 }[cls];
    if (mem && mem <= 2) budget = Math.min(budget, 128); else if (mem && mem <= 4) budget = Math.min(budget, 256);
    var fps = cls === "phone" && tier === "low" ? 30 : 0;
    return { cls: cls, tier: tier, score: score, gpuScore: g, prCap: prCap, texCap: texCap, budgetMB: budget, startFps: fps, minScale: tier === "low" ? .5 : .6 };
  }
  // dynamic resolution controller (pure). feed() once per ~0.5 s window, returns the new scale
  function makeDynRes(o) {
    o = o || {}; var D = { scale: 1, min: o.min || .6, max: 1, low: 0, good: 0, lastChange: -1e9, changes: 0, hist: [] };
    D.feed = function (t, fps, target, active) {
      if (!active || !fps || !target) { D.low = D.good = 0; return D.scale; }
      if (fps < target * .88) { D.low++; D.good = 0; } else if (fps >= target * .97) { D.good++; D.low = 0; } else { D.low = D.good = 0; }
      if (t - D.lastChange < 1500) return D.scale;
      var s = D.scale;
      if (D.low >= 2 && s > D.min) s = Math.max(D.min, Math.round((s - .1) * 100) / 100);
      else if (D.good >= 6 && s < D.max) s = Math.min(D.max, Math.round((s + .05) * 100) / 100);
      if (s !== D.scale) { D.scale = s; D.lastChange = t; D.low = D.good = 0; D.changes++; D.hist.push([Math.round(t), s]); if (D.hist.length > 20) D.hist.shift(); }
      return D.scale;
    };
    D.setMin = function (m) { D.min = m; if (D.scale < m) D.scale = m; };
    D.reset = function () { D.scale = 1; D.low = D.good = 0; };
    return D;
  }
  // texture target size (keeps aspect, power of two when the source was)
  function texFit(w, h, cap) {
    if (!w || !h || (w <= cap && h <= cap)) return null;
    var k = cap / Math.max(w, h), nw = Math.max(1, Math.round(w * k)), nh = Math.max(1, Math.round(h * k));
    var pot = function (x) { return (x & (x - 1)) === 0; };
    if (pot(w) && pot(h)) { nw = Math.max(1, w >> Math.round(Math.log2(w / nw))); nh = Math.max(1, h >> Math.round(Math.log2(h / nh))); }
    return { w: nw, h: nh };
  }
  function texBytes(t) {
    var im = t && t.image; if (!im) return 0; var w = im.width || im.videoWidth || 0, h = im.height || im.videoHeight || 0;
    if (Array.isArray(im)) { var s = 0; for (var i = 0; i < im.length; i++) s += (im[i] && im[i].width * im[i].height * 4) || 0; return s; }
    return w * h * 4 * (t.generateMipmaps === false ? 1 : 4 / 3);
  }

  /* ------------------------------------------------------------------ runtime */
  var X = { on: false, info: null, dev: null, dyn: null, scale: 1, base: 1, errs: {}, off: {}, n: { scaleChanges: 0, texShrunk: 0, texRestored: 0, memSteps: 0, lost: 0, cacheClears: 0 },
    texCap: 0, texLevel: 0, memMB: 0, lostTimes: [], undo: [], pr: null, ov: null };
  function partOn(n) { return !X.off[n] && lsg("slM270D_" + n) !== "0"; }
  function err(n, e) { X.errs[n] = (X.errs[n] || 0) + 1; X.lastErr = n + ": " + String(e && e.message || e).slice(0, 120); if (X.errs[n] >= 3) { X.off[n] = 1; try { console.warn("[m270 device] " + n + " off after 3 errors", e); } catch (x) {} if (n === "dyn") unwrapPR(); if (n === "tex") restoreTex(); } }
  function SL() { return G.SL || null; }
  function S() { var s = SL(); return (s && s.settings) || {}; }
  function P127() { return G.__slPerf127 || null; }
  function T3() { try { var c = typeof G.__SL2cctx === "function" ? G.__SL2cctx() : null; if (c && c.T3) return c.T3; } catch (e) {} return G.THREE || null; }
  function gfx() { return G.SL2Gfx269 || null; }

  function readInfo() {
    var nav = G.navigator || {}, sc = G.screen || {}, r = SL() && SL().renderer, gl = null, gpu = "", maxTex = 0, webgl = 2;
    try { gl = r && r.getContext && r.getContext(); } catch (e) {}
    var C = G.SL2Compat270, f = C && C.features && C.features();
    if (f && f.gl) { gpu = f.gl.renderer; maxTex = f.gl.maxTex; webgl = f.gl.webgl || 2; }
    if (!gpu && gl) { try { var d = gl.getExtension("WEBGL_debug_renderer_info"); gpu = String((d && gl.getParameter(d.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || ""); maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 0; } catch (e) {} }
    if (!gpu) { try { gpu = (SL().perf && SL().perf.gpu) || ""; } catch (e) {} }
    return { gpu: gpu, mem: nav.deviceMemory || 0, cores: nav.hardwareConcurrency || 0, sw: sc.width || G.innerWidth || 0, sh: sc.height || G.innerHeight || 0,
      dpr: G.devicePixelRatio || 1, touch: !!(SL() && SL().isTouch) || ((nav.maxTouchPoints || 0) > 0 && !!(G.matchMedia && G.matchMedia("(pointer:coarse)").matches)), maxTex: maxTex, webgl: webgl };
  }

  // 1. starting level for Auto
  function applyTierRec() {
    var g = gfx(); if (!g || !g.state || !partOn("tier")) return;
    var st = g.state; st.rec = X.dev.tier;
    if (st.mode === "auto" && st.tier !== X.dev.tier && !X.tierSet) { X.tierSet = true; try { g.setMode("auto"); } catch (e) { err("tier", e); } }
  }
  // 2. dynamic resolution through renderer.setPixelRatio
  function wrapPR() {
    var r = SL() && SL().renderer; if (!r || X.pr || !r.setPixelRatio) return;
    var orig = r.setPixelRatio; X.pr = { r: r, orig: orig, want: r.getPixelRatio ? r.getPixelRatio() : 1 };
    r.setPixelRatio = function (v) { X.pr.want = v; return orig.call(this, effPR(v)); };
    applyPR();
  }
  function effPR(v) { var cap = X.dev ? X.dev.prCap : 2; return Math.max(.35, Math.min(v, cap) * (partOn("dyn") ? X.scale : 1)); }
  function applyPR() { if (!X.pr) return; try { X.pr.orig.call(X.pr.r, effPR(X.pr.want)); } catch (e) { err("dyn", e); } }
  function unwrapPR() { if (!X.pr) return; var p = X.pr; X.pr = null; try { p.r.setPixelRatio = p.orig; p.orig.call(p.r, p.want); } catch (e) {} }
  // 3. frame cap
  function capValue() { var v = +S().p127Fps; return v === 30 || v === 60 ? v : 0; }
  function setCap(v) { var s = S(), P = P127(); s.p127Fps = v; if (P) { try { P.apply("m270 cap"); P.persist && P.persist(); } catch (e) { err("cap", e); } } }
  function startCap() { var s = S(); if (!partOn("cap") || X.dev.startFps === 0) return; if (s.p127Fps === undefined && s.sl2FpsSet === undefined) { setCap(X.dev.startFps); s.sl2FpsSet = 1; } }
  // 4. texture size
  var TEX = { orig: new WeakMap(), list: [], queue: [], busy: false };
  function texCapNow() { var t = gfx() ? gfx().tier() : "medium", d = X.dev; var base = t === "low" ? (d.texCap <= 1024 ? d.texCap : 1024) : t === "medium" ? Math.min(2048, d.texCap) : d.texCap; for (var i = 0; i < X.texLevel; i++) base = Math.max(256, base >> 1); return base; }
  function texOk(t) { return t && t.isTexture && t.image && !t.isDataTexture && !t.isCompressedTexture && !t.isVideoTexture && !t.isRenderTargetTexture && !t.isCubeTexture && !t.isDepthTexture && !t.isFramebufferTexture && !t.image.data && !Array.isArray(t.image) && !(t.userData && t.userData.keep); }
  function texScan() {
    var g = SL() && SL().game; if (!g || !g.scene) return; var seen = new Set(), cap = X.texCap, est = 0;
    g.scene.traverse(function (o) { var m = o.material; if (!m) return; var L = Array.isArray(m) ? m : [m];
      for (var i = 0; i < L.length; i++) { var x = L[i]; for (var k in x) { var t = x[k]; if (t && t.isTexture && !seen.has(t)) { seen.add(t); est += texBytes(t); if (texOk(t)) { var o2 = TEX.orig.get(t), src = o2 || t.image, w = src.width || 0, h = src.height || 0;
        if (partOn("tex") && w && h && Math.max(w, h) > cap && (!o2 || Math.max(t.image.width, t.image.height) !== Math.max(texFit(w, h, cap).w, texFit(w, h, cap).h))) TEX.queue.push(t);
        else if (o2 && Math.max(w, h) <= cap) TEX.queue.push(t); } } } } });
    X.memMB = Math.round(est / 1048576); X.texCount = seen.size;
  }
  function texWork(dl) {
    var d = G.document; if (!d) return;
    while (TEX.queue.length && (!dl || dl.timeRemaining() > 3)) {
      var t = TEX.queue.shift(), o2 = TEX.orig.get(t), src = o2 || t.image, cap = X.texCap, fit = texFit(src.width, src.height, cap);
      try {
        if (!fit) { if (o2) { t.image = o2; TEX.orig.delete(t); t.needsUpdate = true; X.n.texRestored++; } continue; }
        var c = d.createElement("canvas"); c.width = fit.w; c.height = fit.h; var cx = c.getContext("2d"); if (!cx) continue;
        cx.imageSmoothingEnabled = true; if ("imageSmoothingQuality" in cx) cx.imageSmoothingQuality = "high"; cx.drawImage(src, 0, 0, fit.w, fit.h);
        if (!o2) TEX.orig.set(t, src); TEX.list.push(t); t.image = c; t.needsUpdate = true; X.n.texShrunk++;
      } catch (e) { err("tex", e); }
    }
  }
  function texPump() { if (!TEX.queue.length) return; var C = G.SL2Compat270; var idle = C && C.idle ? C.idle : function (f) { return setTimeout(function () { f(null); }, 30); }; idle(function (dl) { texWork(dl || { timeRemaining: function () { return 8; } }); }, { timeout: 500 }); }
  function restoreTex() { for (var i = 0; i < TEX.list.length; i++) { var t = TEX.list[i], o2 = TEX.orig.get(t); if (o2) { try { t.image = o2; t.needsUpdate = true; X.n.texRestored++; } catch (e) {} TEX.orig.delete(t); } } TEX.list = []; TEX.queue = []; }
  // 5. memory
  function memCheck() {
    if (!partOn("mem")) return; texScan();
    if (X.memMB > X.dev.budgetMB && X.texLevel < 2) { X.texLevel++; X.n.memSteps++; try { var T = T3(); if (T && T.Cache && T.Cache.clear) { T.Cache.clear(); X.n.cacheClears++; } } catch (e) {} }
    else if (X.memMB < X.dev.budgetMB * .5 && X.texLevel > 0 && now() - (X.lastMemUp || 0) > 60000) { X.texLevel--; X.lastMemUp = now(); }
  }
  function onLost() {
    X.n.lost++; var t = now(); X.lostTimes.push(t); X.lostTimes = X.lostTimes.filter(function (x) { return t - x < 120000; });
    if (X.lostTimes.length >= 2) { X.texLevel = 2; var g = gfx(); if (g && g.mode() === "auto" && g.state) { g.state.rec = "low"; try { g.setMode("auto"); } catch (e) {} } }
  }
  // 6. touch + responsive CSS
  var CSS = [
    "@supports (height:100dvh){.mm2News{max-height:calc(100dvh - 128px)}.mm3News ul{max-height:calc(100dvh - 170px)}.card.gm2Wide .card{max-height:calc(100dvh - 20px)}.modal .card.wide{height:min(88dvh,800px);max-height:calc(100dvh - 24px)!important}}",
    "@media (pointer:coarse) and (min-width:900px) and (min-height:600px){body.touchUi .stick{width:150px;height:150px}body.touchUi .tbtns{transform:scale(1.15);transform-origin:100% 100%}body.touchUi .tjutsu{transform:scale(1.1);transform-origin:100% 100%}}",
    "@media (orientation:landscape) and (max-height:430px){body.touchUi .tbtns{transform:scale(.88);transform-origin:100% 100%}body.touchUi .tjutsu{transform:scale(.9);transform-origin:100% 100%}}",
    "body.sl2TouchOff .stick,body.sl2TouchOff #tbtns,body.sl2TouchOff #tjutsu,body.sl2TouchOff #touchInteract{display:none!important}",
    "body.touchUi #game{touch-action:none}"
  ].join("");
  function css() { var d = G.document; if (!d || !d.head || d.getElementById("sl2d270css") || !partOn("css")) return; var s = d.createElement("style"); s.id = "sl2d270css"; s.textContent = CSS; d.head.appendChild(s); X.undo.push(function () { try { s.remove(); } catch (e) {} }); }
  function touchMode() { var v = S().sl2Touch; return v === "on" || v === "off" ? v : "auto"; }
  function applyTouch() {
    if (!partOn("touch")) return; var s = SL(), d = G.document; if (!s || !s.touchUi || !d || !d.body) return; var m = touchMode();
    d.body.classList.toggle("sl2TouchOff", m === "off");
    if (m === "on" && !X.touchForced) { try { s.touchUi.show(true); X.touchForced = true; } catch (e) { err("touch", e); } }
    else if (m !== "on" && X.touchForced) { try { s.touchUi.show(!!s.isTouch); } catch (e) {} X.touchForced = false; }
  }
  // settings rows (the game's own row builder: mouse, keyboard and touch)
  var rowsDone = false;
  function persist() { try { var raw = lsg("shinobi_legacy_settings_v1"), o = raw ? JSON.parse(raw) : {}, s = S(); ["sl2Touch", "sl2Dyn", "sl2FpsSet"].forEach(function (k) { if (s[k] !== undefined) o[k] = s[k]; }); G.localStorage.setItem("shinobi_legacy_settings_v1", JSON.stringify(o)); } catch (e) {} }
  function rows() {
    if (rowsDone) return true; var R = G.slSettingsRows; if (!R || typeof R.add !== "function") return false; rowsDone = true;
    R.add("video", function (B) {
      if (!open() || !X.dev) return [];
      var a = B.settings || S(); a.sl2Cap = String(capValue()); if (a.sl2Dyn !== "off") a.sl2Dyn = "on";
      return [B.pick("sl2Cap", "Frame cap (SL2)", "30 saves battery and heat on phones and tablets. Unlimited follows the screen.", [["30", "30"], ["60", "60"], ["0", "Unlimited"]], function () { setCap(+a.sl2Cap); }),
        B.pick("sl2Dyn", "Dynamic resolution (SL2)", "Lowers the render resolution a little when the frame rate drops, and raises it again when things are smooth.", [["on", "On"], ["off", "Off"]], function () { if (a.sl2Dyn === "off") { X.scale = 1; X.dyn.reset(); } applyPR(); persist(); })];
    });
    R.add("controls", function (B) {
      if (!open() || !X.dev) return [];
      var a = B.settings || S(); if (!/^(auto|on|off)$/.test(a.sl2Touch)) a.sl2Touch = "auto";
      return [B.pick("sl2Touch", "Touch controls (SL2)", "Auto shows the joystick and buttons on touch screens only. Mouse and keyboard always work.", [["auto", "Auto"], ["on", "On"], ["off", "Off"]], function () { applyTouch(); persist(); })];
    });
    return true;
  }
  // 7. F8 panel under the m269 overlay
  function overlay() {
    var g = gfx(), m = g && g.state && g.state.ov, d = G.document;
    if (!m) { if (X.ov) { try { X.ov.remove(); } catch (e) {} X.ov = null; } return; }
    if (!X.ov) { X.ov = d.createElement("pre"); X.ov.id = "sl2dev270"; X.ov.style.cssText = m.style.cssText; d.body.appendChild(X.ov); }
    var r = m.getBoundingClientRect ? m.getBoundingClientRect() : { bottom: 200 }; X.ov.style.top = Math.round(r.bottom + 6) + "px";
    var dv = X.dev, C = G.SL2Compat270, lines = ["SL2 m270 device " + dv.cls + "  start " + dv.tier + " (gpu " + dv.gpuScore + ")",
      "res scale " + X.scale.toFixed(2) + "  dpr cap " + dv.prCap + "  pr " + (X.pr ? effPR(X.pr.want).toFixed(2) : "-") + "  cap " + (capValue() || "none"),
      "tex cap " + X.texCap + "  shrunk " + X.n.texShrunk + "  ~" + X.memMB + "/" + dv.budgetMB + " MB  lost " + X.n.lost];
    if (C && C.report) { try { lines = lines.concat(C.report()); } catch (e) {} }
    var F = G.SL2Fx270; if (F && F.report) { try { lines = lines.concat(F.report()); } catch (e) {} }
    X.ov.textContent = lines.join("\n");
  }

  var lastF = 0, frames = 0, win0 = 0, lastSlow = 0;
  function frame() {
    if (!open()) { if (X.on) off(); return; }
    if (!X.on) on();
    var t = now(); frames++;
    if (!win0) win0 = t;
    if (t - win0 >= 500) {
      var fps = frames * 1000 / (t - win0); frames = 0; win0 = t;
      try {
        if (partOn("dyn") && S().sl2Dyn !== "off" && X.dyn) {
          var s = SL(), P = P127(), cap = (P && P.lim && (P.lim.effective() || P.lim.hz)) || 60, target = Math.min(cap, 60);
          var act = !!(s && s.playing && !s.menuOpen && !(G.document && G.document.hidden));
          X.dyn.setMin(gfx() && gfx().tier() === "low" ? .5 : X.dev.minScale);
          var ns = X.dyn.feed(t, fps, target, act); if (ns !== X.scale) { X.scale = ns; X.n.scaleChanges++; applyPR(); }
        }
      } catch (e) { err("dyn", e); }
    }
    if (t - lastSlow > 2000) {
      lastSlow = t;
      try { if (!X.pr && partOn("dyn")) wrapPR(); var nc = texCapNow(); if (nc !== X.texCap) { X.texCap = nc; texScan(); } texPump(); } catch (e) { err("tex", e); }
      try { applyTouch(); } catch (e) { err("touch", e); }
      try { overlay(); } catch (e) {}
    }
  }
  var memIv = 0;
  function on() {
    X.on = true; X.undo = [];
    try { X.info = readInfo(); X.dev = classify(X.info); } catch (e) { X.dev = classify({}); err("tier", e); }
    X.dyn = makeDynRes({ min: X.dev.minScale }); X.texCap = texCapNow();
    applyTierRec(); try { startCap(); } catch (e) { err("cap", e); }
    css(); rows(); wrapPR();
    var cv = SL() && SL().renderer && SL().renderer.domElement;
    if (cv && cv.addEventListener) { var fl = function () { try { onLost(); } catch (e) {} }; cv.addEventListener("webglcontextlost", fl, false); X.undo.push(function () { cv.removeEventListener("webglcontextlost", fl, false); }); }
    memIv = setInterval(function () { try { memCheck(); } catch (e) { err("mem", e); } }, 5000);
  }
  function off() {
    X.on = false; clearInterval(memIv); unwrapPR(); restoreTex(); X.scale = 1;
    while (X.undo.length) { try { X.undo.pop()(); } catch (e) {} }
    var d = G.document; if (d && d.body) d.body.classList.remove("sl2TouchOff");
    if (X.touchForced) { try { SL().touchUi.show(!!SL().isTouch); } catch (e) {} X.touchForced = false; }
    if (X.ov) { try { X.ov.remove(); } catch (e) {} X.ov = null; }
    X.tierSet = false;
  }
  function wrapFrame() {
    var f = G.__slFrame127; if (!f) return false; if (f.__m270) return true; if (!f.__m269) return false; // wrap only on top of m269's wrapper
    var w = function () { var r = f.apply(this, arguments); try { frame(); } catch (e) {} return r; };
    w.__m269 = 1; w.__m270 = 1; w.__w163 = f.__w163; G.__slFrame127 = w; return true;
  }

  G.SL2Device270 = { VERSION: VERSION, open: open, state: X, classify: classify, info: function () { return X.info; }, device: function () { return X.dev; }, scale: function () { return X.scale; },
    setCap: setCap, on: on, off: off,
    _pure: { gpuScore: gpuScore, classify: classify, makeDynRes: makeDynRes, texFit: texFit, texBytes: texBytes, CSS: CSS }, _frame: frame };
  if (G.__slM269Test) return;
  var tries = 0, own = false;
  function ownLoop() { if (G.__slFrame127 && G.__slFrame127.__m270) { own = false; return; } frame(); G.requestAnimationFrame(ownLoop); }
  var iv = setInterval(function () {
    tries++; var ok = wrapFrame(); rows();
    if (ok) { clearInterval(iv); return; }
    if (!own && tries > 60 && G.requestAnimationFrame) { own = true; G.requestAnimationFrame(ownLoop); clearInterval(iv); }
  }, 250);
})(typeof window !== "undefined" ? window : globalThis);
