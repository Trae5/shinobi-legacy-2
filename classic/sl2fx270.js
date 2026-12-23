/* sl2fx270.js - SL2 m270: faster world rendering + the toon look pass.
   Classic script, loaded after sl2device270.js. Gate: SL2 switch (same as sl2gfx269.js).
   Kill switch: localStorage.slM270Fx = "0" or window.__slM270Fx = false. Each part: localStorage.slM270F_<name> = "0".
   3 errors in a part turn that part off and put back what it changed.

   Speed:
   - cells:  the game's forest (up to 1,100 trees in 4 instanced meshes), rocks (140) and grass (2,500) are drawn with
             culling turned off, so every tree is drawn every frame AND drawn again into the shadow map. Each one gets a
             packed copy (same geometry, same material, same colours) that holds only the trees within 60 m (so shadows
             around the player stay right) plus the ones inside a widened view cone up to the fog. It is repacked only
             when the camera moves 6 m or turns ~11 degrees, so the draw-call count stays the same (4 + 4).
             Originals stay in the scene, hidden; if the game ever changes them, the copy goes and the originals return.
   - shadow: the sun's shadow map is held to 1024 on phones and tablets (Ultra / Custom could ask for 2048 = 4x memory).
   - hooks used by the optional game.js anchor patches (reapply.py --anchors): cached colours for the Celestial domain
             fog/sky fade (2 colour objects a frame), one reused result object for the world's day/night update, and a
             main-menu orientation listener that removes itself (the old one kept every closed main menu alive).
   Look (all original, all off on Low, which keeps the plain flat sky and plain materials):
   - sky:    gradient sky dome with a soft toon banding and a sun glow, coloured from the game's own day/night colours
             (Medium and High). Uses the colours the game already computes, so day, dusk, night and the Celestial domain
             all still work.
   - rim:    soft rim light on the world's toon materials, tinted by the sky (Medium subtle, High stronger), added a few
             materials per second so shader compiles never stack up (Firefox has no parallel shader compile).
   - soft:   soft shadow edges (PCF soft) on High.
   - bloom:  bloom-lite on High on strong GPUs only: one copy of the finished frame and one 25-tap glow pass added on
             top. No extra render targets. Turns itself off when dynamic resolution has to lower the resolution. */
(function (G) {
  "use strict";
  if (G.SL2Fx270) return;
  var VERSION = "m270-fx-1";
  function lsg(k) { try { return G.localStorage ? G.localStorage.getItem(k) : null; } catch (e) { return null; } }
  function now() { return G.performance && G.performance.now ? G.performance.now() : Date.now(); }
  function killed() { return G.__slM270Fx === false || lsg("slM270Fx") === "0" || G.__slM269 === false || lsg("slM269") === "0"; }
  function open() { if (killed()) return false; var X = G.SL2Gfx269; return !!(X && typeof X.open === "function" && X.open()); }
  function SL() { return G.SL || null; }
  function T3() { try { var c = typeof G.__SL2cctx === "function" ? G.__SL2cctx() : null; if (c && c.T3) return c.T3; } catch (e) {} return G.THREE || null; }
  function tier() { var g = G.SL2Gfx269; return g && g.tier ? g.tier() : "medium"; }
  function dev() { var d = G.SL2Device270; return (d && d.device && d.device()) || { cls: "laptop", score: 2 }; }

  var X = { on: false, errs: {}, off: {}, n: { cells: 0, cellMeshes: 0, inst: 0, dissolved: 0, rim: 0, shadowCap: 0, colorHits: 0, skyHits: 0, oriFixed: 0, bloomFrames: 0 }, sky: null, bloom: null, cells: [], srcs: new Map(), watch: new Map(), rimQ: [], rimDone: new Set(), last: {} };
  function partOn(n) { return !X.off[n] && lsg("slM270F_" + n) !== "0"; }
  function err(n, e) { X.errs[n] = (X.errs[n] || 0) + 1; X.lastErr = n + ": " + String(e && e.message || e).slice(0, 120); if (X.errs[n] >= 3) { X.off[n] = 1; try { console.warn("[m270 fx] " + n + " off after 3 errors", e); } catch (x) {} undoPart(n); } }
  function undoPart(n) { try { if (n === "cells") cellsClear(); if (n === "sky") skyOff(); if (n === "rim") rimOff(); if (n === "bloom") bloomOff(); if (n === "soft") softSet(false); } catch (e) {} }

  /* ------------------------------------------------------------------ pure helpers (tested in Node) */
  var NEAR = 60, MARGIN = .45, MOVE = 6, TURN = .2;
  function hiddenM(e, o) { o = o || 0; return Math.abs(e[o]) + Math.abs(e[o + 1]) + Math.abs(e[o + 2]) + Math.abs(e[o + 4]) + Math.abs(e[o + 5]) + Math.abs(e[o + 6]) + Math.abs(e[o + 8]) + Math.abs(e[o + 9]) + Math.abs(e[o + 10]) < 1e-6; }
  function viewDist(t, fogFar) { var v = t === "low" ? 170 : t === "high" ? 420 : 270; return fogFar ? Math.min(v, fogFar + 25) : v; }
  // which instances to draw: everything within NEAR (shadows around the player) + what is inside the view cone
  // (widened by MARGIN on each side so small turns need no repack) up to far. xz: Float32Array [x0,z0,x1,z1...]
  function pickVisible(xz, n, cx, cz, yaw, hfov, far, out) {
    var c = 0, near2 = NEAR * NEAR, far2 = far * far, half = hfov / 2 + MARGIN, fx = Math.sin(yaw), fz = Math.cos(yaw), cosH = Math.cos(Math.min(Math.PI, half));
    for (var i = 0; i < n; i++) {
      var dx = xz[2 * i] - cx, dz = xz[2 * i + 1] - cz, d2 = dx * dx + dz * dz;
      if (d2 !== d2) continue;
      if (d2 < near2) { out[c++] = i; continue; }
      if (d2 > far2) continue;
      if (half >= Math.PI || (dx * fx + dz * fz) >= cosH * Math.sqrt(d2) - 6) out[c++] = i; // 6 m slack for tree size
    }
    return c;
  }
  function needRepack(st, cx, cz, yaw, far) { if (!st.done) return true; var dx = cx - st.cx, dz = cz - st.cz, dy = Math.atan2(Math.sin(yaw - st.yaw), Math.cos(yaw - st.yaw)); return dx * dx + dz * dz > MOVE * MOVE || Math.abs(dy) > TURN || far !== st.far; }

  /* ------------------------------------------------------------------ packed forest: one instanced mesh per source, holding only what can be seen */
  function isCand(o) { return o && o.isInstancedMesh && o.frustumCulled === false && o.count >= 100 && !(o.userData && (o.userData.sl2c270 || o.userData.keep)) && o.parent && o.geometry && o.material && !Array.isArray(o.material); }
  function cellsScan(scene) {
    var t = now(), found = [];
    scene.traverse(function (o) { if (isCand(o) && !X.srcs.has(o)) found.push(o); });
    for (var i = 0; i < found.length; i++) { var o = found[i], w = X.watch.get(o);
      if (!w) X.watch.set(o, { v: o.instanceMatrix.version, c: o.count, t: t, n: 0 });
      else if (w.v !== o.instanceMatrix.version || w.c !== o.count) { w.v = o.instanceMatrix.version; w.c = o.count; w.t = t; w.n++; if (w.n > 3) { o.userData.sl2c270 = "moving"; X.watch.delete(o); } }
      else if (t - w.t > 3000) { X.watch.delete(o); cellsBuild(o); } }
  }
  function cellsBuild(src) {
    var n = src.count, A = src.instanceMatrix.array, all = new Float32Array(n * 16), xz = new Float32Array(n * 2), cols = null, keep = 0;
    for (var i = 0; i < n; i++) { var o = i * 16; if (hiddenM(A, o)) { xz[2 * i] = NaN; xz[2 * i + 1] = NaN; continue; } for (var k = 0; k < 16; k++) all[o + k] = A[o + k]; xz[2 * i] = A[o + 12]; xz[2 * i + 1] = A[o + 14]; keep++; }
    if (src.instanceColor && src.instanceColor.array) cols = src.instanceColor.array.slice(0, n * 3);
    var dst = new src.constructor(src.geometry, src.material, n);
    if (cols && dst.setColorAt && T3() && T3().Color) { var tc = new (T3().Color)(); for (var j = 0; j < n; j++) { tc.setRGB(cols[3 * j], cols[3 * j + 1], cols[3 * j + 2]); dst.setColorAt(j, tc); } }
    dst.frustumCulled = false; dst.castShadow = src.castShadow; dst.receiveShadow = src.receiveShadow; dst.renderOrder = src.renderOrder; dst.layers.mask = src.layers.mask;
    dst.position.copy(src.position); dst.quaternion.copy(src.quaternion); dst.scale.copy(src.scale); dst.userData.sl2c270 = "packed"; dst.name = "sl2pack270"; dst.count = 0;
    src.parent.add(dst); src.visible = false;
    X.srcs.set(src, { dst: dst, all: all, xz: xz, cols: cols, n: n, keep: keep, idx: new Uint32Array(n), st: { done: false }, v: src.instanceMatrix.version, c: src.count, parent: src.parent });
    X.n.cellMeshes++; X.n.inst += keep;
  }
  function cellsDissolve(src, why) {
    var r = X.srcs.get(src); if (!r) return; X.srcs.delete(src);
    if (r.dst.parent) r.dst.parent.remove(r.dst); try { r.dst.dispose(); } catch (e) {}
    if (why !== "gone") src.visible = true; src.userData.sl2c270 = why === "off" ? undefined : "dissolved"; X.n.dissolved++;
  }
  function repack(r, cx, cz, yaw, hfov, far) {
    var c = pickVisible(r.xz, r.n, cx, cz, yaw, hfov, far, r.idx), M = r.dst.instanceMatrix.array, C = r.dst.instanceColor ? r.dst.instanceColor.array : null;
    for (var i = 0; i < c; i++) { var s = r.idx[i] * 16, d = i * 16; for (var k = 0; k < 16; k++) M[d + k] = r.all[s + k]; if (C && r.cols) { var s3 = r.idx[i] * 3, d3 = i * 3; C[d3] = r.cols[s3]; C[d3 + 1] = r.cols[s3 + 1]; C[d3 + 2] = r.cols[s3 + 2]; } }
    r.dst.count = c; r.dst.instanceMatrix.needsUpdate = true; if (C) r.dst.instanceColor.needsUpdate = true;
    r.st.done = true; r.st.cx = cx; r.st.cz = cz; r.st.yaw = yaw; r.st.far = far; r.shown = c; X.n.cells++;
  }
  // cam: {x, z, yaw, hfov}
  function cellsTick(cam, fogFar) {
    var far = viewDist(tier(), fogFar);
    X.srcs.forEach(function (r, src) {
      if (!src.parent || src.parent !== r.parent) return cellsDissolve(src, "gone");
      if (src.instanceMatrix.version !== r.v || src.count !== r.c) return cellsDissolve(src, "changed");
      if (src.visible) return cellsDissolve(src, "shown"); // the game showed it again: give it back
      r.dst.castShadow = src.castShadow;
      var cx = cam.x - src.position.x, cz = cam.z - src.position.z;
      if (needRepack(r.st, cx, cz, cam.yaw, far)) repack(r, cx, cz, cam.yaw, cam.hfov, far);
    });
  }
  function cellsClear() { Array.from(X.srcs.keys()).forEach(function (s) { cellsDissolve(s, "off"); }); X.watch.clear(); }
  var camDir = null;
  function camInfo(cam) {
    var T = T3(); if (!camDir && T && T.Vector3) camDir = new T.Vector3(); var yaw = 0;
    if (camDir && cam.getWorldDirection) { cam.getWorldDirection(camDir); yaw = Math.atan2(camDir.x, camDir.z); }
    var vf = (cam.fov || 60) * Math.PI / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * (cam.aspect || 1.78));
    return { x: cam.position.x, z: cam.position.z, yaw: yaw, hfov: hf };
  }

  /* ------------------------------------------------------------------ toon sky dome */
  var SKY_V = "varying vec3 vDir;\nvoid main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }";
  var SKY_F = "uniform vec3 uHor; uniform vec3 uTop; uniform vec3 uSunC; uniform vec3 uSun; uniform float uGlow;\nvarying vec3 vDir;\n" +
    "void main(){ vec3 d = normalize(vDir); float h = clamp(d.y, 0.0, 1.0); float t = smoothstep(0.0, 0.62, h); float tb = floor(t * 4.0 + 0.5) / 4.0; t = mix(t, tb, 0.45);\n" +
    " vec3 c = mix(uHor, uTop, t); float s = max(dot(d, normalize(uSun)), 0.0); c += uSunC * (pow(s, 28.0) * 0.55 + pow(s, 5.0) * 0.14) * uGlow;\n" +
    " c = mix(uHor, c, smoothstep(-0.04, 0.03, d.y)); gl_FragColor = vec4(c, 1.0); }";
  function shaderCtor(scene) { var C = null; scene.traverse(function (o) { if (!C && o.material && o.material.isShaderMaterial && !o.material.isRawShaderMaterial) C = o.material.constructor; }); return C; }
  function skyOn(scene) {
    if (X.sky || !partOn("sky")) return; var T = T3(); if (!T || !T.SphereGeometry || !T.Mesh || !T.Color) return;
    var SM = X.SM || (X.SM = shaderCtor(scene)); if (!SM) return;
    var u = { uHor: { value: new T.Color() }, uTop: { value: new T.Color() }, uSunC: { value: new T.Color(1, .9, .7) }, uSun: { value: new (T.Vector3)(0, 1, 0) }, uGlow: { value: 1 } };
    var mat = new SM({ uniforms: u, vertexShader: SKY_V, fragmentShader: SKY_F, depthTest: false, depthWrite: false, side: T.BackSide, fog: false });
    var m = new T.Mesh(new T.SphereGeometry(10, 32, 16), mat); m.frustumCulled = false; m.renderOrder = -1000; m.name = "sl2sky270"; m.userData.keep = 1; m.matrixAutoUpdate = true;
    scene.add(m); X.sky = { m: m, u: u, scene: scene };
  }
  function skyOff() { var s = X.sky; if (!s) return; X.sky = null; if (s.m.parent) s.m.parent.remove(s.m); try { s.m.geometry.dispose(); s.m.material.dispose(); } catch (e) {} }
  var RIM = null;
  function skyUpdate(scene, sun) {
    var s = X.sky, bg = scene && scene.background; if (!s || !bg || !bg.isColor) return;
    var cam = SL() && SL().game && SL().game.camera; if (cam) s.m.position.copy(cam.position);
    s.u.uHor.value.copy(bg);
    var top = s.u.uTop.value.copy(bg), lum = bg.r * .3 + bg.g * .59 + bg.b * .11;
    top.r = top.r * .55 + .04 * lum; top.g = top.g * .7 + .06 * lum; top.b = Math.min(1, top.b * .92 + .18 * lum);
    if (sun && sun.isLight) { var p = sun.position, q = sun.target ? sun.target.position : null; s.u.uSun.value.set(p.x - (q ? q.x : 0), p.y - (q ? q.y : 0), p.z - (q ? q.z : 0)); s.u.uSunC.value.copy(sun.color); s.u.uGlow.value = Math.max(0, Math.min(1, sun.intensity / 2.3)); }
    if (RIM) { RIM.uRimC.value.copy(bg).lerp(s.u.uSunC.value, .35); }
  }

  /* ------------------------------------------------------------------ rim light on world toon materials */
  var RIM_KEY = "sl2rim270";
  function rimUniforms(T) { if (!RIM && T && T.Color) RIM = { uRimC: { value: new T.Color(.8, .85, 1) }, uRimK: { value: .25 } }; return RIM; }
  function rimPatch(m) {
    if (m.userData.rim || m.userData.keep || Object.prototype.hasOwnProperty.call(m, "onBeforeCompile")) return false;
    m.onBeforeCompile = function (sh) {
      sh.uniforms.uRimC = RIM.uRimC; sh.uniforms.uRimK = RIM.uRimK;
      sh.fragmentShader = "uniform vec3 uRimC; uniform float uRimK;\n" + sh.fragmentShader.replace("#include <dithering_fragment>",
        "{ vec3 rv = normalize(vViewPosition); float rf = 1.0 - clamp(abs(dot(normalize(normal), rv)), 0.0, 1.0); rf = smoothstep(0.55, 0.95, rf); gl_FragColor.rgb += uRimC * rf * uRimK; }\n#include <dithering_fragment>");
    };
    m.customProgramCacheKey = function () { return RIM_KEY; }; m.userData.rim270 = 1; m.needsUpdate = true; X.rimDone.add(m); X.n.rim++; return true;
  }
  function rimUnpatch(m) { if (!m.userData.rim270) return; delete m.onBeforeCompile; delete m.customProgramCacheKey; delete m.userData.rim270; m.needsUpdate = true; }
  function rimScan(scene) { scene.traverse(function (o) { var m = o.material; if (!m || Array.isArray(m)) return; if (m.isMeshToonMaterial && !X.rimDone.has(m) && !m.userData.rim270 && X.rimQ.indexOf(m) < 0) X.rimQ.push(m); }); }
  function rimWork() { var n = 0; while (X.rimQ.length && n < 6) { var m = X.rimQ.shift(); if (rimPatch(m)) n++; } }
  function rimOff() { X.rimDone.forEach(rimUnpatch); X.rimDone.clear(); X.rimQ = []; }

  /* ------------------------------------------------------------------ shadows */
  var softWas = null;
  function softSet(on) {
    var r = SL() && SL().renderer; if (!r || !r.shadowMap) return;
    if (on && softWas === null) { softWas = r.shadowMap.type; if (softWas !== 2) { r.shadowMap.type = 2; matsNeedUpdate(); } }
    else if (!on && softWas !== null) { if (r.shadowMap.type !== softWas) { r.shadowMap.type = softWas; matsNeedUpdate(); } softWas = null; }
  }
  function matsNeedUpdate() { var g = SL() && SL().game; if (!g || !g.scene) return; var seen = new Set(); g.scene.traverse(function (o) { var m = o.material; if (!m) return; (Array.isArray(m) ? m : [m]).forEach(function (x) { if (!seen.has(x)) { seen.add(x); x.needsUpdate = true; } }); }); }
  function shadowCap(sun) {
    if (!sun || !sun.shadow || !partOn("shadow")) return; var c = dev().cls; if (c !== "phone" && c !== "tablet") return;
    var ms = sun.shadow.mapSize; if (ms.x > 1024 || ms.y > 1024) { ms.set(1024, 1024); if (sun.shadow.map) { try { sun.shadow.map.dispose(); } catch (e) {} sun.shadow.map = null; } X.n.shadowCap++; }
  }

  /* ------------------------------------------------------------------ bloom-lite */
  var BL_V = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
  var BL_F = "uniform sampler2D tMap; uniform vec2 uPx; uniform float uK; uniform float uT; varying vec2 vUv;\n" +
    "vec3 br(vec2 p){ vec3 c = texture2D(tMap, p).rgb; float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); return c * smoothstep(uT, uT + 0.2, l); }\n" +
    "void main(){ vec3 s = br(vUv) * 0.5; for (int i = 0; i < 12; i++){ float a = float(i) * 0.5235988; vec2 d = vec2(cos(a), sin(a)) * uPx; s += br(vUv + d * 5.0) * 0.07; s += br(vUv + d * 13.0) * 0.045; }\n" +
    " gl_FragColor = vec4(s * uK, 1.0); }";
  function bloomWanted() { var d = dev(), D = G.SL2Device270; return partOn("bloom") && tier() === "high" && d.score >= 3 && (d.cls === "desktop" || d.cls === "laptop") && !(D && D.scale && D.scale() < .95); }
  function bloomInit() {
    var s = SL(), r = s && s.renderer, g = s && s.game, T = T3(); if (!r || !g || !g.scene || !T || !T.CanvasTexture || !T.PlaneGeometry || !T.Mesh) return false;
    if (typeof r.copyFramebufferToTexture !== "function") return false;
    var SM = X.SM || (X.SM = shaderCtor(g.scene)); if (!SM) return false;
    var Tex = Object.getPrototypeOf(T.CanvasTexture); if (typeof Tex !== "function") return false;
    var u = { tMap: { value: null }, uPx: { value: { x: 0, y: 0 } }, uK: { value: .55 }, uT: { value: .72 } };
    var mat = new SM({ uniforms: u, vertexShader: BL_V, fragmentShader: BL_F, depthTest: false, depthWrite: false, transparent: true, blending: T.AdditiveBlending, toneMapped: false });
    var mesh = new T.Mesh(new T.PlaneGeometry(2, 2), mat); mesh.frustumCulled = false;
    var sc = new g.scene.constructor(); sc.add(mesh);
    X.bloom = { Tex: Tex, u: u, mesh: mesh, scene: sc, tex: null, w: 0, h: 0, r: r, orig: r.render };
    var B = X.bloom;
    r.render = function (scene, camera) {
      var out = B.orig.apply(this, arguments);
      if (B.active && scene === (SL() && SL().game && SL().game.scene) && this.getRenderTarget() === null) { try { bloomPass(camera); } catch (e) { B.active = false; err("bloom", e); } }
      return out;
    };
    return true;
  }
  function bloomPass(camera) {
    var B = X.bloom, r = B.r, gl = r.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
    if (!B.tex || B.w !== w || B.h !== h) {
      if (B.tex) B.tex.dispose(); var t = new B.Tex(); t.isFramebufferTexture = true; t.image = { width: w, height: h }; t.magFilter = 1006; t.minFilter = 1006; t.generateMipmaps = false; t.needsUpdate = true;
      B.tex = t; B.w = w; B.h = h; B.u.tMap.value = t; B.u.uPx.value = { x: 1 / w, y: 1 / h };
    }
    r.copyFramebufferToTexture(B.tex, null, 0);
    var ac = r.autoClear; r.autoClear = false; B.orig.call(r, B.scene, camera); r.autoClear = ac; X.n.bloomFrames++;
  }
  function bloomOff() { var B = X.bloom; if (!B) return; X.bloom = null; try { if (B.r.render !== B.orig) B.r.render = B.orig; } catch (e) {} try { if (B.tex) B.tex.dispose(); B.mesh.geometry.dispose(); B.mesh.material.dispose(); } catch (e) {} }

  /* ------------------------------------------------------------------ hooks for the game.js anchor patches */
  var colCache = {};
  G.__slC270 = function (hex) { var T = T3(); if (!open() || !T || !T.Color) return T && T.Color ? new T.Color(hex) : null; X.n.colorHits++; var c = colCache[hex] || (colCache[hex] = new T.Color(hex)); return c.setHex(hex); };
  var skyRes = { night: 0 };
  G.__slSky270 = function (night, scene, sun) {
    if (!open()) return { night: night };
    X.n.skyHits++; X.last.scene = scene; X.last.sun = sun;
    if (X.on) { try { if (X.sky) skyUpdate(scene, sun); } catch (e) { err("sky", e); } try { shadowCap(sun); } catch (e) { err("shadow", e); } }
    skyRes.night = night; return skyRes;
  };
  G.__slOri270 = function (node, fn) {
    var o = function () { if (node && node.isConnected === false) { G.removeEventListener("orientationchange", o); X.n.oriFixed++; return; } setTimeout(fn, 250); };
    G.addEventListener("orientationchange", o);
  };

  /* ------------------------------------------------------------------ loop */
  var lastSlow = 0, lastRim = 0;
  function sunOf(scene) { var s = X.last.sun; if (s && s.parent) return s; var f = null; scene.traverse(function (o) { if (!f && o.isDirectionalLight) f = o; }); return f; }
  function frame() {
    if (!open()) { if (X.on) off(); return; }
    if (!X.on) X.on = true;
    var s = SL(), g = s && s.game; if (!g || !g.scene) return;
    var t = now(), tr = tier(), scene = g.scene, cam = g.camera;
    if (cam && partOn("cells")) { try { cellsTick(camInfo(cam), scene.fog && scene.fog.far); } catch (e) { err("cells", e); } }
    if (!X.last.scene && X.sky) { try { skyUpdate(scene, sunOf(scene)); } catch (e) { err("sky", e); } } // no anchor patch: update from the loop
    if (t - lastRim > 1000) { lastRim = t; if (tr !== "low" && partOn("rim") && rimUniforms(T3())) { RIM.uRimK.value = tr === "high" ? .32 : .2; try { rimWork(); } catch (e) { err("rim", e); } } }
    if (t - lastSlow > 2000) {
      lastSlow = t;
      if (X.scene !== scene) { cellsClear(); skyOff(); X.scene = scene; X.SM = null; }
      if (partOn("cells")) { try { cellsScan(scene); } catch (e) { err("cells", e); } }
      if (tr !== "low") { try { skyOn(scene); } catch (e) { err("sky", e); } if (partOn("rim")) { try { rimScan(scene); } catch (e) { err("rim", e); } } }
      else { skyOff(); if (X.rimDone.size) rimOff(); }
      try { softSet(tr === "high" && partOn("soft")); } catch (e) { err("soft", e); }
      try { shadowCap(sunOf(scene)); } catch (e) { err("shadow", e); }
      try { var want = bloomWanted(); if (want && !X.bloom) bloomInit(); if (X.bloom) X.bloom.active = want; } catch (e) { err("bloom", e); }
      if (X.last.scene && X.last.scene !== scene) X.last = {};
    }
  }
  function off() { X.on = false; cellsClear(); skyOff(); rimOff(); bloomOff(); softSet(false); X.scene = null; }
  function report() {
    var b = X.bloom; var shown = 0; X.srcs.forEach(function (r) { shown += r.shown || 0; });
    return ["fx270 forest " + shown + "/" + X.n.inst + " drawn in " + X.srcs.size + " packs, " + X.n.cells + " repacks  sky " + (X.sky ? "on" : "off") + "  rim " + X.rimDone.size + (X.rimQ.length ? "+" + X.rimQ.length : ""),
      "soft " + (softWas !== null ? "on" : "off") + "  bloom " + (b && b.active ? "on" : "off") + "  shadowCap " + X.n.shadowCap + "  hooks sky " + (X.n.skyHits ? "yes" : "no") + " col " + X.n.colorHits + " ori " + X.n.oriFixed];
  }
  function wrapFrame() {
    var f = G.__slFrame127; if (!f) return false; if (f.__m270fx) return true; if (!f.__m270) return false;
    var w = function () { var r = f.apply(this, arguments); try { frame(); } catch (e) {} return r; };
    w.__m269 = 1; w.__m270 = 1; w.__m270fx = 1; w.__w163 = f.__w163; G.__slFrame127 = w; return true;
  }
  function offPart(n, why) { if (!n || X.off[n]) return false; X.off[n] = 1; X.lastErr = n + ": " + String(why || "turned off").slice(0, 120); undoPart(n); try { console.warn("[m270 fx] " + n + " off: " + (why || "")); } catch (e) {} return true; }
  G.SL2Fx270 = { VERSION: VERSION, open: open, state: X, report: report, off: off, offPart: offPart,
    _pure: { pickVisible: pickVisible, needRepack: needRepack, hiddenM: hiddenM, viewDist: viewDist, NEAR: NEAR, MARGIN: MARGIN, SKY_V: SKY_V, SKY_F: SKY_F, BL_V: BL_V, BL_F: BL_F },
    _test: { cellsBuild: cellsBuild, cellsTick: cellsTick, cellsDissolve: cellsDissolve, cellsScan: cellsScan, rimPatch: rimPatch, rimUnpatch: rimUnpatch, rimUniforms: rimUniforms, frame: frame } };
  if (G.__slM269Test) return;
  var tries = 0, own = false;
  function ownLoop() { if (G.__slFrame127 && G.__slFrame127.__m270fx) { own = false; return; } frame(); G.requestAnimationFrame(ownLoop); }
  var iv = setInterval(function () { tries++; if (wrapFrame()) { clearInterval(iv); return; } if (!own && tries > 80 && G.requestAnimationFrame) { own = true; G.requestAnimationFrame(ownLoop); clearInterval(iv); } }, 250);
})(typeof window !== "undefined" ? window : globalThis);
