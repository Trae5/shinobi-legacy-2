/* title132.js (up132): title screen shown once per page load, after the loading screen and before the main menu.
   Original art only: procedural canvas 2D village, a mountain with carved stone guardian faces, the player's ninja
   seen from behind on a rooftop railing, and a brush/ink "SHINOBI LEGACY / REMASTERED" logo.
   Any key / click / tap / gamepad A -> whoosh -> the existing main menu (untouched underneath).
   Skip: localStorage "sl_title132_skip" = "1", Settings > Interface > "Title Screen" OFF (settings key titleScreen),
   or ?title=0 in the URL (?title=1 forces it). Hooks: window.__slTitle132 {show, dismiss, state, isSkipped, setSkip}.
   window.__slTitle132NoBoot = true before load disables the automatic start (tests / preview). */
(function (W) {
  "use strict";
  if (!W || W.__slTitle132) return;
  var D = W.document;
  var SKIP_KEY = "sl_title132_skip", SET_KEY = "shinobi_legacy_settings_v1", SET_FIELD = "titleScreen";
  var Z = 99980;                       // just under the boot loader (#loading.slBoot = 99990), above every game layer
  var st = { state: "idle", how: "", shownAt: 0, listeners: [], raf: 0, poll: 0, timers: [], root: null, cv: null,
             ctx: null, layers: null, t: 0, last: 0, pads: {}, keysDown: {}, frame: 0, audio: null };

  // ---------- small helpers ----------
  function ls(k) { try { return W.localStorage ? W.localStorage.getItem(k) : null; } catch (e) { return null; } }
  function lsSet(k, v) { try { if (W.localStorage) { if (v == null) W.localStorage.removeItem(k); else W.localStorage.setItem(k, v); } } catch (e) {} }
  function jparse(s) { try { return s ? JSON.parse(s) : null; } catch (e) { return null; } }
  function settings() {
    var s = null;
    try { s = W.SL && W.SL.settings; } catch (e) {}
    return s || jparse(ls(SET_KEY)) || {};
  }
  function on(t, ev, fn, opt) { t.addEventListener(ev, fn, opt); st.listeners.push([t, ev, fn, opt]); }
  function later(fn, ms) { var id = W.setTimeout(fn, ms); st.timers.push(id); return id; }
  function el(tag, cls, txt) { var e = D.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function rm(e) { try { if (!e) return; if (e.remove) e.remove(); else if (e.parentNode) e.parentNode.removeChild(e); } catch (x) {} }
  function qparam(n) { try { return new URLSearchParams(W.location.search).get(n); } catch (e) { return null; } }
  function isHex(c) { return typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c); }
  function isTouch() {
    try { if (W.SL && typeof W.SL.isTouch === "boolean") return W.SL.isTouch; } catch (e) {}
    try { if (W.matchMedia && W.matchMedia("(pointer: coarse)").matches) return true; } catch (e) {}
    return "ontouchstart" in W;
  }
  function reduced() {
    try { if (settings().reduceMotion) return true; } catch (e) {}
    try { return !!(W.matchMedia && W.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { return false; }
  }
  function quality() {
    var q = String(settings().quality || "auto");
    if (q === "auto") { try { var p = W.__slPerf; if (p && p.fps && p.fps < 40) return "low"; } catch (e) {} return isTouch() ? "medium" : "high"; }
    return q === "low" || q === "medium" || q === "high" ? q : "medium";
  }
  function gamepads() { try { return navigator.getGamepads ? Array.prototype.filter.call(navigator.getGamepads(), function (p) { return p && p.connected; }) : []; } catch (e) { return []; } }

  function isSkipped() {
    var q = qparam("title");
    if (q === "1") return false;
    if (q === "0") return true;
    if (ls(SKIP_KEY) === "1") return true;
    return settings()[SET_FIELD] === "off";
  }
  function setSkip(skip) {
    lsSet(SKIP_KEY, skip ? "1" : null);
    try { var s = W.SL && W.SL.settings; if (s) s[SET_FIELD] = skip ? "off" : "on"; } catch (e) {}
  }

  function readVersion() {
    var txt = "";
    try { var g = D.getElementById("gameVersion"); if (g) txt = g.textContent || ""; } catch (e) {}
    if (!/\d+\.\d+\.\d+/.test(txt)) { try { var v = D.querySelector(".ver"); if (v) txt = v.textContent || ""; } catch (e) {} }
    var m = /v?(\d+\.\d+\.\d+[a-z]?)/i.exec(txt);
    return m ? m[1] : "";
  }

  function readLook() {   // read-only: tint the silhouette with the active save's colours
    var look = { outfit: "#2b3a55", hair: "#1b1b22", skin: "#e2b48c", band: "#2b2f3a", style: "spiky" };
    try {
      var n = parseInt(ls("shinobi_legacy_slot") || "0", 10); if (!(n >= 0 && n < 20)) n = 0;
      var sv = jparse(ls(n ? "shinobi_legacy_save_v1_s" + (n + 1) : "shinobi_legacy_save_v1"));
      var a = sv && sv.appearance;
      if (a) {
        if (isHex(a.outfit)) look.outfit = a.outfit;
        if (isHex(a.hair)) look.hair = a.hair;
        if (isHex(a.skin)) look.skin = a.skin;
        if (isHex(a.headband)) look.band = a.headband;
        if (typeof a.hairstyle === "string") look.style = a.hairstyle;
      }
    } catch (e) {}
    return look;
  }

  // ---------- art ----------
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function shade(hex, k) {   // k<0 darker, k>0 lighter
    var n = parseInt(hex.slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255;
    function f(c) { return Math.max(0, Math.min(255, Math.round(k < 0 ? c * (1 + k) : c + (255 - c) * k))); }
    return "rgb(" + f(r) + "," + f(g) + "," + f(b) + ")";
  }
  function canvas(w, h) { var c = D.createElement("canvas"); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; }

  function layout(w, h) {
    var port = h > w * 1.05;
    return port
      ? { port: true, horizon: 0.60, mtnTop: 0.20, faceY: 0.33, faceW: 0.20, hx: 0.80, ry: 0.80, hs: 0.0027, mtnL: -0.15, mtnR: 1.15 }
      : { port: false, horizon: 0.58, mtnTop: 0.12, faceY: 0.26, faceW: 0.105, hx: 0.85, ry: 0.70, hs: 0.0042, mtnL: 0.02, mtnR: 0.82 };
  }

  function drawSky(c, w, h) {
    var g = c.createLinearGradient(0, 0, 0, h * 0.7);
    g.addColorStop(0, "#2f86e8"); g.addColorStop(0.55, "#6fbaf6"); g.addColorStop(1, "#cdeeff");
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    var s = c.createRadialGradient(w * 0.12, h * 0.08, 0, w * 0.12, h * 0.08, Math.max(w, h) * 0.55);
    s.addColorStop(0, "rgba(255,250,220,.95)"); s.addColorStop(0.12, "rgba(255,240,190,.45)"); s.addColorStop(1, "rgba(255,240,190,0)");
    c.fillStyle = s; c.fillRect(0, 0, w, h);
  }

  function cloudSprite(r, w, rand) {
    var cw = w * (0.22 + rand() * 0.18), ch = cw * 0.38, cv = canvas(cw, ch), c = cv.getContext("2d");
    if (!c) return cv;
    for (var i = 0; i < 9; i++) {
      var x = cw * (0.15 + rand() * 0.7), y = ch * (0.45 + rand() * 0.25), rr = ch * (0.22 + rand() * 0.22);
      var g = c.createRadialGradient(x, y - rr * 0.3, rr * 0.1, x, y, rr);
      g.addColorStop(0, "rgba(255,255,255,.95)"); g.addColorStop(0.7, "rgba(245,250,255,.75)"); g.addColorStop(1, "rgba(235,245,255,0)");
      c.fillStyle = g; c.beginPath(); c.arc(x, y, rr, 0, Math.PI * 2); c.fill();
    }
    return cv;
  }

  function drawFace(c, x, y, fw, kind) {   // one carved stone guardian face (original designs)
    var fh = fw * 1.25, dark = "rgba(70,54,38,.85)", lite = "rgba(255,240,215,.35)";
    c.save(); c.translate(x, y);
    // carved recess
    c.fillStyle = "rgba(90,70,50,.45)"; c.beginPath(); c.ellipse(fw * 0.04, fh * 0.04, fw * 0.56, fh * 0.56, 0, 0, Math.PI * 2); c.fill();
    var g = c.createLinearGradient(-fw / 2, -fh / 2, fw / 2, fh / 2); g.addColorStop(0, "#d8c3a2"); g.addColorStop(1, "#a88d6a");
    c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, fw * 0.5, fh * 0.52, 0, 0, Math.PI * 2); c.fill();
    c.lineCap = "round"; c.lineJoin = "round"; c.strokeStyle = dark; c.lineWidth = Math.max(1.2, fw * 0.035);
    function line(pts) { c.beginPath(); c.moveTo(pts[0] * fw, pts[1] * fh); for (var i = 2; i < pts.length; i += 2) c.lineTo(pts[i] * fw, pts[i + 1] * fh); c.stroke(); }
    // shared features: brows, closed eyes, nose, mouth
    line([-0.34, -0.12, -0.08, -0.16]); line([0.08, -0.16, 0.34, -0.12]);
    line([-0.28, -0.04, -0.12, -0.03]); line([0.12, -0.03, 0.28, -0.04]);
    line([0, -0.1, -0.05, 0.12, 0.05, 0.13]);
    c.strokeStyle = lite; line([-0.33, -0.15, -0.1, -0.19]); c.strokeStyle = dark;
    if (kind === 0) {          // founder: topknot and long moustache
      c.fillStyle = "#9c8262"; c.beginPath(); c.ellipse(0, -fh * 0.58, fw * 0.16, fh * 0.11, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      line([-0.46, -0.28, 0, -0.44, 0.46, -0.28]);
      line([-0.04, 0.2, -0.22, 0.24, -0.3, 0.4]); line([0.04, 0.2, 0.22, 0.24, 0.3, 0.4]);
    } else if (kind === 1) {   // guardian: swept helmet crest
      c.fillStyle = "#b39a76";
      c.beginPath(); c.moveTo(-fw * 0.48, -fh * 0.2); c.quadraticCurveTo(-fw * 0.5, -fh * 0.62, 0, -fh * 0.6); c.quadraticCurveTo(fw * 0.5, -fh * 0.62, fw * 0.48, -fh * 0.2); c.closePath(); c.fill(); c.stroke();
      line([-0.3, -0.5, -0.55, -0.82]); line([0.3, -0.5, 0.55, -0.82]);
      line([-0.14, 0.26, 0.14, 0.26]);
    } else if (kind === 2) {   // sage: round cap, long beard, lined forehead
      c.fillStyle = "#a58b67"; c.beginPath(); c.ellipse(0, -fh * 0.42, fw * 0.4, fh * 0.16, 0, Math.PI, 0); c.fill(); c.stroke();
      line([-0.2, -0.27, 0.2, -0.27]);
      c.fillStyle = "#b9a07c"; c.beginPath(); c.moveTo(-fw * 0.3, fh * 0.2); c.quadraticCurveTo(0, fh * 0.95, fw * 0.3, fh * 0.2); c.closePath(); c.fill(); c.stroke();
      line([-0.1, 0.35, -0.06, 0.6]); line([0.1, 0.35, 0.06, 0.6]); line([-0.12, 0.24, 0.12, 0.24]);
    } else {                   // warden: half mask, flat-carved spikes of hair
      c.fillStyle = "#b19873"; c.beginPath(); c.moveTo(-fw * 0.42, fh * 0.06); c.lineTo(fw * 0.42, fh * 0.06); c.quadraticCurveTo(fw * 0.3, fh * 0.5, 0, fh * 0.52); c.quadraticCurveTo(-fw * 0.3, fh * 0.5, -fw * 0.42, fh * 0.06); c.fill(); c.stroke();
      line([-0.4, -0.3, -0.3, -0.62, -0.15, -0.38, 0, -0.68, 0.15, -0.38, 0.3, -0.62, 0.4, -0.3]);
      line([-0.25, 0.22, 0.25, 0.22]);
    }
    c.restore();
  }

  function drawMountain(c, w, h, L, rand) {
    var top = h * L.mtnTop, base = h * (L.horizon + 0.02), x0 = w * L.mtnL, x1 = w * L.mtnR;
    // distant hills
    c.fillStyle = "rgba(120,160,190,.55)"; c.beginPath(); c.moveTo(0, base);
    for (var i = 0; i <= 12; i++) c.lineTo(w * i / 12, h * (L.horizon - 0.08 - 0.05 * Math.sin(i * 1.7) - rand() * 0.03));
    c.lineTo(w, base); c.closePath(); c.fill();
    // rock mass
    var g = c.createLinearGradient(0, top, 0, base); g.addColorStop(0, "#c2a882"); g.addColorStop(0.6, "#9d8463"); g.addColorStop(1, "#7a664d");
    c.fillStyle = g; c.beginPath(); c.moveTo(x0, base);
    var pts = 14; for (i = 0; i <= pts; i++) { var f = i / pts, bump = Math.sin(f * Math.PI); c.lineTo(x0 + (x1 - x0) * f, base - (base - top) * (0.55 + 0.45 * bump) + (rand() - 0.5) * h * 0.03 * bump); }
    c.lineTo(x1, base); c.closePath(); c.fill();
    // strata and cracks
    c.save(); c.clip();
    c.strokeStyle = "rgba(90,70,48,.25)"; c.lineWidth = Math.max(1, h * 0.002);
    for (i = 0; i < 18; i++) { var yy = top + (base - top) * rand(); c.beginPath(); c.moveTo(x0, yy); c.bezierCurveTo(w * 0.3, yy + h * 0.01, w * 0.5, yy - h * 0.015, x1, yy + h * 0.005); c.stroke(); }
    c.fillStyle = "rgba(255,240,210,.12)"; c.fillRect(x0, top, (x1 - x0) * 0.35, base - top);
    // greenery on the ridge
    c.fillStyle = "#4f8a4a";
    for (i = 0; i < 40; i++) { var gx = x0 + (x1 - x0) * rand(), gy = top + (base - top) * (0.02 + rand() * 0.14); c.beginPath(); c.arc(gx, gy, h * (0.006 + rand() * 0.01), 0, Math.PI * 2); c.fill(); }
    c.restore();
    // carved faces
    var fw = w * L.faceW, n = 4, span = (x1 - x0) * (L.port ? 0.86 : 0.78), sx = (x0 + x1) / 2 - span / 2 + span / n / 2;
    for (i = 0; i < n; i++) drawFace(c, sx + span / n * i, h * L.faceY + (i % 2 ? h * 0.01 : 0), Math.min(fw, span / n * 0.8), i);
  }

  function roofShape(c, x, y, bw, rh, col) {   // flared eaves
    c.fillStyle = col; c.beginPath(); c.moveTo(x - bw * 0.12, y); c.quadraticCurveTo(x + bw * 0.1, y - rh * 0.25, x + bw * 0.2, y - rh);
    c.lineTo(x + bw * 0.8, y - rh); c.quadraticCurveTo(x + bw * 0.9, y - rh * 0.25, x + bw * 1.12, y); c.closePath(); c.fill();
    c.fillStyle = "rgba(0,0,0,.18)"; c.fillRect(x - bw * 0.1, y - rh * 0.12, bw * 1.2, rh * 0.12);
  }

  function drawVillage(c, w, h, L, rand) {
    var hz = h * L.horizon, roofs = ["#2f8f9a", "#c4553b", "#3a5a8c", "#d9893a", "#4d7f5a"], walls = ["#f1e6cf", "#e9d8b8", "#f6efe1", "#dcc7a5"];
    var vx = w * 0.46;   // street vanishing point
    // ground
    var g = c.createLinearGradient(0, hz, 0, h); g.addColorStop(0, "#9bb07a"); g.addColorStop(1, "#6f8a52");
    c.fillStyle = g; c.fillRect(0, hz - h * 0.01, w, h - hz);
    // main street
    c.fillStyle = "#d9c9a6"; c.beginPath(); c.moveTo(vx - w * 0.01, hz); c.lineTo(vx + w * 0.01, hz); c.lineTo(vx + w * 0.2, h); c.lineTo(vx - w * 0.2, h); c.closePath(); c.fill();
    var rows = L.port ? 7 : 6;
    for (var r = 0; r < rows; r++) {
      var f = (r + 1) / rows, by = hz + (h - hz) * Math.pow(f, 1.6) * 0.9, sc = 0.25 + f * 1.1, bw = w * 0.035 * sc * (L.port ? 1.6 : 1), bh = bw * 0.75;
      var gap = w * 0.03 + (w * 0.2) * Math.pow(f, 1.6) * 0.9;
      for (var x = -bw; x < w + bw; x += bw * (1.15 + rand() * 0.5)) {
        if (Math.abs(x + bw / 2 - vx) < gap) continue;
        var hh = bh * (0.8 + rand() * 0.9), col = roofs[(rand() * roofs.length) | 0];
        if (rand() < 0.08) {  // trees
          c.fillStyle = "#3f7a45"; c.beginPath(); c.arc(x + bw / 2, by - hh * 0.6, bw * 0.45, 0, Math.PI * 2); c.fill(); continue;
        }
        c.fillStyle = walls[(rand() * walls.length) | 0]; c.fillRect(x, by - hh, bw, hh);
        c.fillStyle = "rgba(60,50,40,.55)";
        for (var wy = by - hh * 0.75; wy < by - hh * 0.15; wy += hh * 0.3) for (var wx = x + bw * 0.15; wx < x + bw * 0.85; wx += bw * 0.28) c.fillRect(wx, wy, bw * 0.12, hh * 0.12);
        roofShape(c, x, by - hh, bw, bh * 0.35, col);
        if (rand() < 0.15) {  // round water tank on the roof
          c.fillStyle = "#c9c2b0"; c.fillRect(x + bw * 0.55, by - hh - bh * 0.7, bw * 0.3, bh * 0.35);
          c.beginPath(); c.ellipse(x + bw * 0.7, by - hh - bh * 0.7, bw * 0.15, bw * 0.05, 0, 0, Math.PI * 2); c.fill();
        }
      }
      if (r === 1) {  // pagoda towers on the far row
        for (var p = 0; p < 3; p++) {
          var px = w * (0.18 + p * 0.33) + (rand() - 0.5) * w * 0.05, pw = w * 0.03 * (L.port ? 1.6 : 1);
          for (var t = 0; t < 3; t++) { var ty = by - pw * (0.9 + t * 0.85), tw = pw * (1 - t * 0.2); c.fillStyle = "#efe2c6"; c.fillRect(px - tw / 2, ty, tw, pw * 0.85); roofShape(c, px - tw / 2, ty, tw, pw * 0.35, t % 2 ? "#c4553b" : "#2f8f9a"); }
        }
      }
      if (r === 2) {  // lantern strings over the street
        c.strokeStyle = "rgba(60,40,30,.6)"; c.lineWidth = 1; var ly = by - bh * 1.6;
        c.beginPath(); c.moveTo(vx - gap, ly); c.quadraticCurveTo(vx, ly + bh * 0.4, vx + gap, ly); c.stroke();
        c.fillStyle = "#e8603c"; for (var k = 1; k < 8; k++) { var lx = vx - gap + gap * 2 * k / 8, lyy = ly + Math.sin(Math.PI * k / 8) * bh * 0.2; c.beginPath(); c.ellipse(lx, lyy + 3, bw * 0.06, bw * 0.08, 0, 0, Math.PI * 2); c.fill(); }
      }
    }
    // atmospheric haze on the far rows
    var hzG = c.createLinearGradient(0, hz - h * 0.05, 0, hz + h * 0.12); hzG.addColorStop(0, "rgba(205,235,255,.55)"); hzG.addColorStop(1, "rgba(205,235,255,0)");
    c.fillStyle = hzG; c.fillRect(0, hz - h * 0.05, w, h * 0.17);
  }

  function drawRooftop(c, w, h, L) {   // the foreground roof and railing the ninja leans on
    var ry = h * L.ry, x0 = w * (L.port ? 0.42 : 0.6), u = h * L.hs;
    var g = c.createLinearGradient(0, ry, 0, h); g.addColorStop(0, "#3c4f6e"); g.addColorStop(1, "#1d2840");
    c.fillStyle = g; c.beginPath(); c.moveTo(x0 - u * 30, h); c.lineTo(x0, ry + u * 70); c.lineTo(w, ry + u * 62); c.lineTo(w, h); c.closePath(); c.fill();
    c.strokeStyle = "rgba(255,255,255,.08)"; c.lineWidth = Math.max(1, u * 1.2);
    for (var i = 0; i < 14; i++) { var yy = ry + u * 72 + i * u * 9; c.beginPath(); c.moveTo(x0 - u * 30, yy); c.lineTo(w, yy - u * 8); c.stroke(); }
    // railing: posts and two rails
    c.fillStyle = "#6b4a32";
    for (var px = x0; px < w + u * 30; px += u * 34) c.fillRect(px, ry - u * 2, u * 4, u * 72);
    c.fillStyle = "#8a6242"; c.fillRect(x0 - u * 6, ry - u * 4, w - x0 + u * 12, u * 6);
    c.fillStyle = "#7a5638"; c.fillRect(x0 - u * 6, ry + u * 30, w - x0 + u * 12, u * 4);
    c.fillStyle = "rgba(255,230,190,.35)"; c.fillRect(x0 - u * 6, ry - u * 4, w - x0 + u * 12, u * 1.4);
  }

  function drawHero(c, w, h, L, look, t, calm) {   // player's ninja from behind, forearms on the rail
    var u = h * L.hs, x = w * L.hx, y = h * L.ry, br = calm ? 0 : Math.sin(t * 1.7) * 0.7, wind = calm ? 0.3 : Math.sin(t * 2.3) * 0.5 + Math.sin(t * 3.7) * 0.25;
    c.save(); c.translate(x, y); c.lineJoin = "round"; c.lineCap = "round";
    var dark = shade(look.outfit, -0.45), mid = look.outfit, lite = shade(look.outfit, 0.18);
    // scarf tail behind (wind blows to the left)
    c.fillStyle = "#e0563a";
    c.beginPath(); c.moveTo(-u * 6, -u * 33 + br);
    for (var k = 0; k <= 6; k++) c.lineTo(-u * (8 + k * 8), -u * 30 + br + Math.sin(t * 4 - k * 0.8) * u * (1 + k * 0.6) * (1 + wind) + k * u * 1.5);
    for (k = 6; k >= 0; k--) c.lineTo(-u * (8 + k * 8), -u * 25 + br + Math.sin(t * 4 - k * 0.8) * u * (1 + k * 0.6) * (1 + wind) + k * u * 1.8);
    c.closePath(); c.fill();
    // legs
    c.fillStyle = "#232838";
    c.beginPath(); c.moveTo(-u * 11, u * 16); c.lineTo(-u * 13, u * 66); c.lineTo(-u * 4, u * 66); c.lineTo(-u * 1, u * 20); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(u * 11, u * 16); c.lineTo(u * 14, u * 66); c.lineTo(u * 5, u * 66); c.lineTo(u * 1, u * 20); c.closePath(); c.fill();
    c.fillStyle = "#d9d4c8"; c.fillRect(-u * 13, u * 50, u * 9, u * 7); c.fillRect(u * 5, u * 50, u * 9, u * 7);   // leg wraps
    c.fillStyle = "#14161f"; c.fillRect(-u * 14, u * 64, u * 11, u * 5); c.fillRect(u * 4, u * 64, u * 11, u * 5);   // sandals
    // torso (jacket) leaning forward
    var g = c.createLinearGradient(-u * 18, 0, u * 18, 0); g.addColorStop(0, dark); g.addColorStop(0.45, mid); g.addColorStop(1, lite);
    c.fillStyle = g; c.beginPath();
    c.moveTo(-u * 17, -u * 30 + br); c.quadraticCurveTo(0, -u * 35 + br, u * 17, -u * 30 + br);
    c.lineTo(u * 14, u * 20); c.quadraticCurveTo(0, u * 23, -u * 14, u * 20); c.closePath(); c.fill();
    c.strokeStyle = "rgba(0,0,0,.25)"; c.lineWidth = u * 1.2; c.beginPath(); c.moveTo(0, -u * 30 + br); c.lineTo(0, u * 21); c.stroke();
    c.fillStyle = dark; c.fillRect(-u * 14, u * 8, u * 28, u * 5);   // belt
    c.fillStyle = "#f1c75b"; c.save(); c.translate(0, -u * 10 + br * 0.5); c.rotate(Math.PI / 4); c.fillRect(-u * 3.2, -u * 3.2, u * 6.4, u * 6.4); c.restore();   // diamond crest
    c.fillStyle = mid; c.save(); c.translate(0, -u * 10 + br * 0.5); c.rotate(Math.PI / 4); c.fillRect(-u * 1.6, -u * 1.6, u * 3.2, u * 3.2); c.restore();
    // arms: upper arms out to the elbows resting on the rail
    c.strokeStyle = mid; c.lineWidth = u * 8;
    c.beginPath(); c.moveTo(-u * 14, -u * 26 + br); c.lineTo(-u * 22, -u * 3); c.stroke();
    c.beginPath(); c.moveTo(u * 14, -u * 26 + br); c.lineTo(u * 22, -u * 3); c.stroke();
    c.strokeStyle = dark; c.lineWidth = u * 7; c.beginPath(); c.moveTo(-u * 22, -u * 3); c.lineTo(-u * 10, -u * 2); c.stroke(); c.beginPath(); c.moveTo(u * 22, -u * 3); c.lineTo(u * 10, -u * 2); c.stroke();
    // scarf wrap at the neck
    c.fillStyle = "#e0563a"; c.beginPath(); c.ellipse(0, -u * 33 + br, u * 12, u * 4.5, 0, 0, Math.PI * 2); c.fill();
    // head
    var hy = -u * 44 + br;
    c.fillStyle = look.skin; c.fillRect(-u * 4, hy + u * 6, u * 8, u * 6);
    c.fillStyle = look.hair; c.beginPath(); c.ellipse(0, hy, u * 9.5, u * 10.5, 0, 0, Math.PI * 2); c.fill();
    var s = look.style;
    c.beginPath();
    if (/spiky|messy|wolf|wild/.test(s)) { for (var i = 0; i < 7; i++) { var a = Math.PI * (0.95 + i * 0.18); c.moveTo(Math.cos(a - 0.15) * u * 9, hy + Math.sin(a - 0.15) * u * 9); c.lineTo(Math.cos(a) * u * (15 + (i % 2) * 2) + wind * u, hy + Math.sin(a) * u * 15); c.lineTo(Math.cos(a + 0.15) * u * 9, hy + Math.sin(a + 0.15) * u * 9); } }
    else if (/long|braid|ponytail/.test(s)) { c.moveTo(-u * 4, hy + u * 4); c.quadraticCurveTo(-u * 2 + wind * u * 3, hy + u * 22, u * 1 + wind * u * 4, hy + u * 30); c.quadraticCurveTo(u * 4, hy + u * 20, u * 4, hy + u * 4); }
    else if (/bun/.test(s)) { c.ellipse(0, hy - u * 11, u * 5, u * 4.5, 0, 0, Math.PI * 2); }
    else { c.ellipse(0, hy - u * 2, u * 10.5, u * 9, 0, Math.PI, 0); }
    c.fill();
    // headband and its two fluttering ties
    c.fillStyle = look.band; c.fillRect(-u * 9.8, hy - u * 1.5, u * 19.6, u * 4);
    c.beginPath(); c.moveTo(-u * 2, hy); for (k = 0; k <= 4; k++) c.lineTo(-u * (4 + k * 4.5), hy + u * (1 + k * 1.2) + Math.sin(t * 5 - k) * u * 1.5 * (1 + wind)); c.lineTo(-u * 21, hy + u * 8); c.lineTo(-u * 2, hy + u * 3); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(-u * 1, hy + u * 1); for (k = 0; k <= 4; k++) c.lineTo(-u * (3 + k * 4), hy + u * (4 + k * 2) + Math.sin(t * 5.5 - k) * u * 1.4 * (1 + wind)); c.lineTo(-u * 18, hy + u * 14); c.lineTo(-u * 1, hy + u * 3); c.closePath(); c.fill();
    c.restore();
  }

  function drawLogo() {   // brush/ink logo pre-rendered once, scaled by CSS
    var W2 = 1200, H2 = 640, cv = canvas(W2, H2), c = cv.getContext("2d");
    if (!c) return cv;
    var rand = rng(132), i;
    // ink splatters
    c.fillStyle = "rgba(10,24,60,.85)";
    for (i = 0; i < 46; i++) { var a = rand() * Math.PI * 2, d = 230 + rand() * 330; c.beginPath(); c.arc(600 + Math.cos(a) * d * 1.3, 300 + Math.sin(a) * d * 0.55, 3 + rand() * 13, 0, Math.PI * 2); c.fill(); }
    // flame-ink swooshes
    function swoosh(x0, y0, cx1, cy1, cx2, cy2, x1, y1, wd, c0, c1) {
      var g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, c0); g.addColorStop(1, c1);
      c.strokeStyle = g; c.lineWidth = wd; c.lineCap = "round"; c.beginPath(); c.moveTo(x0, y0); c.bezierCurveTo(cx1, cy1, cx2, cy2, x1, y1); c.stroke();
    }
    swoosh(70, 470, 300, 560, 800, 120, 1150, 90, 60, "rgba(255,120,30,0)", "rgba(255,150,40,.95)");
    swoosh(120, 420, 420, 520, 820, 210, 1110, 170, 30, "rgba(255,200,80,0)", "rgba(255,214,90,.95)");
    swoosh(1130, 520, 900, 600, 380, 120, 60, 130, 46, "rgba(255,110,30,0)", "rgba(255,130,40,.9)");
    swoosh(1080, 560, 820, 620, 330, 260, 90, 220, 18, "rgba(255,220,120,0)", "rgba(255,226,120,.9)");
    // dark ink band behind the text
    c.fillStyle = "rgba(8,20,52,.88)"; c.beginPath(); c.moveTo(110, 140); c.bezierCurveTo(420, 90, 820, 110, 1110, 150); c.lineTo(1080, 470); c.bezierCurveTo(780, 440, 400, 450, 130, 480); c.closePath(); c.fill();
    function word(txt, x, y, size) {
      c.save(); c.translate(x, y); c.transform(1, 0, -0.14, 1, 0, 0);
      c.font = "900 " + size + "px 'Arial Black', Impact, 'Trebuchet MS', sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
      c.lineJoin = "round"; c.strokeStyle = "#071433"; c.lineWidth = size * 0.26;
      for (var j = 0; j < 3; j++) { c.save(); c.translate((rand() - 0.5) * 6, (rand() - 0.5) * 6); c.strokeText(txt, 0, 0); c.restore(); }
      c.strokeStyle = "#f1c75b"; c.lineWidth = size * 0.13; c.strokeText(txt, 0, 0);
      c.strokeStyle = "#ffffff"; c.lineWidth = size * 0.06; c.strokeText(txt, 0, 0);
      var g = c.createLinearGradient(0, -size / 2, 0, size / 2); g.addColorStop(0, "#9fe2ff"); g.addColorStop(0.45, "#3b9cff"); g.addColorStop(1, "#123b8a");
      c.fillStyle = g; c.fillText(txt, 0, 0);
      c.globalAlpha = 0.35; c.fillStyle = "#ffffff"; c.fillRect(-size * 4, -size * 0.5, size * 8, size * 0.18); c.globalAlpha = 1;
      c.restore();
    }
    word("SHINOBI", 560, 215, 150);
    word("LEGACY", 650, 365, 150);
    // REMASTERED banner
    c.save(); c.translate(600, 515); c.transform(1, 0, -0.14, 1, 0, 0);
    c.fillStyle = "#0d2a66"; c.beginPath(); c.moveTo(-300, -42); c.lineTo(300, -42); c.lineTo(330, 0); c.lineTo(300, 42); c.lineTo(-300, 42); c.lineTo(-330, 0); c.closePath(); c.fill();
    c.strokeStyle = "#f1c75b"; c.lineWidth = 6; c.stroke();
    c.font = "900 58px 'Trebuchet MS', 'Arial Black', sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
    c.lineWidth = 10; c.strokeStyle = "#071433"; c.strokeText("REMASTERED", 0, 2);
    var gg = c.createLinearGradient(0, -30, 0, 30); gg.addColorStop(0, "#fff3c4"); gg.addColorStop(1, "#f1b73b"); c.fillStyle = gg; c.fillText("REMASTERED", 0, 2);
    c.restore();
    return cv;
  }

  // ---------- scene ----------
  function buildLayers() {
    var cv = st.cv, w = cv.width, h = cv.height, L = layout(w, h), m = 1.06, rand = rng(1717);
    var lay = { w: w, h: h, L: L, sky: canvas(w, h), back: canvas(w * m, h), front: canvas(w * 1.02, h), clouds: [], birds: [], leaves: [] };
    var c;
    if ((c = lay.sky.getContext("2d"))) drawSky(c, w, h);
    if ((c = lay.back.getContext("2d"))) { drawMountain(c, w * m, h, L, rand); drawVillage(c, w * m, h, L, rand); }
    if ((c = lay.front.getContext("2d"))) drawRooftop(c, w * 1.02, h, L);
    var q = st.q, nc = q === "low" ? 3 : 6;
    for (var i = 0; i < nc; i++) lay.clouds.push({ img: cloudSprite(i, w, rand), x: rand() * w * 1.3 - w * 0.15, y: h * (0.03 + rand() * 0.22), v: w * (0.004 + rand() * 0.006) });
    var nb = q === "low" ? 3 : 7;
    for (i = 0; i < nb; i++) lay.birds.push({ x: rand() * w, y: h * (0.08 + rand() * 0.2), v: w * (0.02 + rand() * 0.02), p: rand() * 6, s: h * (0.006 + rand() * 0.004) });
    var nl = q === "low" ? 0 : (q === "medium" ? 10 : 22);
    for (i = 0; i < nl; i++) lay.leaves.push({ x: rand() * w, y: rand() * h, v: h * (0.03 + rand() * 0.04), r: rand() * 6, s: h * (0.004 + rand() * 0.004), c: rand() < 0.5 ? "#7fbf5a" : "#f0a04b" });
    st.layers = lay;
  }

  function render(dt) {
    var c = st.ctx, lay = st.layers; if (!c || !lay) return;
    var w = lay.w, h = lay.h, t = st.t, calm = st.calm, drift = calm ? 0 : Math.sin(t * 0.12) * w * 0.02, i, o;
    c.drawImage(lay.sky, 0, 0);
    for (i = 0; i < lay.clouds.length; i++) { o = lay.clouds[i]; o.x += o.v * dt; if (o.x > w * 1.1) o.x = -o.img.width; c.drawImage(o.img, o.x + drift * 0.3, o.y); }
    c.strokeStyle = "rgba(30,40,60,.7)"; c.lineWidth = Math.max(1, h * 0.002); c.lineCap = "round";
    for (i = 0; i < lay.birds.length; i++) {
      o = lay.birds[i]; o.x += o.v * dt; if (o.x > w + 20) o.x = -20; var f = Math.sin(t * 8 + o.p) * o.s * 0.6;
      c.beginPath(); c.moveTo(o.x - o.s, o.y - f); c.lineTo(o.x, o.y); c.lineTo(o.x + o.s, o.y - f); c.stroke();
    }
    c.drawImage(lay.back, -w * 0.03 + drift * 0.6, 0);
    c.drawImage(lay.front, -w * 0.01 + drift, 0);
    c.save(); c.translate(drift, 0); drawHero(c, w, h, lay.L, st.look, t, calm); c.restore();
    for (i = 0; i < lay.leaves.length; i++) {
      o = lay.leaves[i]; o.y += o.v * dt; o.x -= o.v * 0.6 * dt; o.r += dt * 2; if (o.y > h + 10 || o.x < -10) { o.y = -10; o.x = Math.random() * w * 1.2; }
      c.save(); c.translate(o.x, o.y); c.rotate(o.r); c.fillStyle = o.c; c.beginPath(); c.ellipse(0, 0, o.s * 1.6, o.s * 0.7, 0, 0, Math.PI * 2); c.fill(); c.restore();
    }
  }

  function size() {
    if (!st.cv) return;
    var dprCap = st.q === "low" ? 1 : (st.q === "medium" ? 1.5 : 2), dpr = Math.min(W.devicePixelRatio || 1, dprCap);
    var w = Math.max(1, Math.round((W.innerWidth || 800) * dpr)), h = Math.max(1, Math.round((W.innerHeight || 450) * dpr));
    if (st.layers && st.layers.w === w && st.layers.h === h) return;
    st.cv.width = w; st.cv.height = h; buildLayers(); render(0);
  }

  function loop(now) {
    st.raf = 0;
    if (st.state !== "shown" && st.state !== "leaving") return;
    st.raf = W.requestAnimationFrame(loop);
    pollPads();
    if (D.hidden) { st.last = now; return; }
    var dt = st.last ? Math.min(0.1, (now - st.last) / 1000) : 0.016; st.last = now;
    st.frame++;
    if (st.q === "low" && st.frame % 2) { st.t += dt; return; }   // ~30 fps on the low preset
    st.t += dt; /*t133*/if (W.__slTitle133 && W.__slTitle133.covers && W.__slTitle133.covers()) return;/*t133*/ render(st.q === "low" ? dt * 2 : dt);
  }

  // ---------- input ----------
  var MOD = { Shift: 1, Control: 1, Alt: 1, Meta: 1, CapsLock: 1, Tab: 1, NumLock: 1, ScrollLock: 1, OS: 1, ContextMenu: 1 };
  function onKey(e) {
    if (st.state !== "shown" && st.state !== "leaving") {
      if (e.type === "keyup" && st.keysDown[e.code || e.key]) { delete st.keysDown[e.code || e.key]; e.stopImmediatePropagation && e.stopImmediatePropagation(); }
      return;
    }
    var k = e.key || "";
    if (MOD[k] || /^F\d{1,2}$/.test(k) || e.ctrlKey || e.metaKey) return;   // let refresh, devtools and shortcuts through
    if (e.preventDefault) e.preventDefault();
    if (e.stopImmediatePropagation) e.stopImmediatePropagation(); else if (e.stopPropagation) e.stopPropagation();
    if (e.type === "keyup") { delete st.keysDown[e.code || k]; return; }
    st.keysDown[e.code || k] = 1;
    if (e.repeat) return;
    if (k === "Escape" || k === "Esc") { nudgeExit(); return; }
    dismiss("key");
  }
  function onPointer(e) {
    if (e.preventDefault && e.cancelable !== false) e.preventDefault();
    if (e.stopPropagation) e.stopPropagation();
    if (st.state === "shown") dismiss(e.pointerType === "touch" || e.type === "touchstart" ? "tap" : "click");
  }
  function pollPads() {
    if (st.state !== "shown") return;
    var ps = gamepads();
    if (ps.length && !st.padSeen) { st.padSeen = true; setPrompt(); }
    for (var i = 0; i < ps.length; i++) {
      var p = ps[i], id = p.index, a = !!(p.buttons[0] && p.buttons[0].pressed), b = !!(p.buttons[1] && p.buttons[1].pressed), was = st.pads[id];
      st.pads[id] = { a: a, b: b };
      if (!was) continue;                       // first sight of a pad: ignore buttons already held
      if (a && !was.a) { dismiss("pad"); return; }
      if (b && !was.b) nudgeExit();
    }
  }
  function nudgeExit() {
    var h = st.root && st.root.querySelector && st.root.querySelector(".t132Exit");
    if (!h || !h.classList) return;
    h.classList.remove("t132Nudge"); void h.offsetWidth; h.classList.add("t132Nudge");
  }
  function setPrompt() {
    var p = st.root && st.root.querySelector && st.root.querySelector(".t132Prompt"), x = st.root && st.root.querySelector && st.root.querySelector(".t132Exit b");
    var pad = st.padSeen || gamepads().length > 0;
    if (p) p.textContent = pad ? "Press A to start" : (isTouch() ? "Tap to start" : "Press any key to start");
    if (x) x.textContent = pad ? "B" : "Esc";
    if (st.root && st.root.classList) st.root.classList.toggle("t132Touch", !pad && isTouch());
  }

  // ---------- audio (only after the first input, respecting the game's sound settings) ----------
  function whoosh() {
    try {
      var s = settings(); if (s.muted) return;
      var vol = (s.master == null ? 0.8 : +s.master) * (s.sfx == null ? 0.8 : +s.sfx) * 0.5; if (!(vol > 0.001)) return;
      var AC = W.AudioContext || W.webkitAudioContext; if (!AC) return;
      var ac = new AC(), n = Math.floor(ac.sampleRate * 0.7), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
      for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 1.5);
      var src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      src.buffer = buf; f.type = "bandpass"; f.Q.value = 1.2;
      f.frequency.setValueAtTime(300, ac.currentTime); f.frequency.exponentialRampToValueAtTime(2600, ac.currentTime + 0.35); f.frequency.exponentialRampToValueAtTime(500, ac.currentTime + 0.7);
      g.gain.setValueAtTime(0.0001, ac.currentTime); g.gain.exponentialRampToValueAtTime(vol, ac.currentTime + 0.12); g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.7);
      src.connect(f); f.connect(g); g.connect(ac.destination); src.start();
      st.audio = ac;
      W.setTimeout(function () { try { ac.close(); } catch (e) {} if (st.audio === ac) st.audio = null; }, 1200);
    } catch (e) {}
  }

  // ---------- lifecycle ----------
  function build(opts) {
    var root = el("div", "t132"); root.id = "slTitle132"; root.setAttribute("role", "dialog"); root.setAttribute("aria-label", "Title screen");
    root.style.zIndex = String(Z);
    if (st.calm) root.className += " t132Calm";
    var cv = el("canvas", "t132Bg"); cv.setAttribute("aria-hidden", "true");
    var logo = el("div", "t132Logo"), lc = drawLogo(); lc.className = "t132LogoArt"; lc.setAttribute("aria-hidden", "true");
    var ink = el("div", "t132Ink"); ink.setAttribute("aria-hidden", "true");
    var shine = el("div", "t132Shine"); shine.setAttribute("aria-hidden", "true");
    try { var url = lc.toDataURL && lc.toDataURL("image/png"); if (url && url.length > 30) { shine.style.webkitMaskImage = shine.style.maskImage = "url(" + url + ")"; } else shine.style.display = "none"; } catch (e) { shine.style.display = "none"; }
    var h1 = el("h1", "t132Sr", "Shinobi Legacy: Remastered");
    logo.appendChild(ink); logo.appendChild(lc); logo.appendChild(shine); logo.appendChild(h1);
    var prompt = el("div", "t132Prompt", "Press any key to start"); prompt.setAttribute("aria-live", "polite");
    var foot = el("div", "t132Foot");
    foot.appendChild(el("div", "t132Copy", "\u00a9 2026 Trae5 \u00b7 Shinobi Legacy: Remastered"));
    var ver = opts.version != null ? opts.version : readVersion();
    if (ver) foot.appendChild(el("div", "t132Ver", "Ver. " + ver));
    var exit = el("div", "t132Exit"); exit.appendChild(el("b", null, "Esc")); exit.appendChild(el("span", null, "Exit"));
    var swipe = el("div", "t132Swipe"); swipe.setAttribute("aria-hidden", "true");
    root.appendChild(cv); root.appendChild(logo); root.appendChild(prompt); root.appendChild(foot); root.appendChild(exit); root.appendChild(swipe);
    st.root = root; st.cv = cv; st.ctx = cv.getContext ? cv.getContext("2d") : null;
    (opts.parent || D.body).appendChild(root);
  }

  function show(opts) {
    opts = opts || {};
    if (st.state === "shown" || st.state === "leaving") return false;
    if (W.__slTitle132Shown && !opts.force) return false;
    W.__slTitle132Shown = true;
    st.q = opts.quality || quality(); st.calm = reduced(); st.look = opts.look || readLook();
    st.t = 0; st.last = 0; st.frame = 0; st.pads = {}; st.padSeen = false; st.keysDown = {};
    build(opts);
    st.state = "shown"; st.shownAt = Date.now(); st.how = "";
    try { D.body.classList.add("t132On"); } catch (e) {}
    setPrompt(); size();
    var pe = "PointerEvent" in W;
    on(W, "keydown", onKey, true); on(W, "keyup", onKey, true);
    on(st.root, pe ? "pointerdown" : "mousedown", onPointer, false);
    if (!pe) on(st.root, "touchstart", onPointer, { passive: false });
    on(st.root, "contextmenu", function (e) { e.preventDefault && e.preventDefault(); }, false);
    on(W, "resize", size, false);
    on(W, "orientationchange", function () { later(size, 250); }, false);
    on(W, "gamepadconnected", function () { st.padSeen = true; setPrompt(); }, false);
    later(function () { if (st.root && st.root.classList) st.root.classList.add("t132In"); }, 20);
    st.raf = W.requestAnimationFrame(loop);
    try { W.dispatchEvent && W.CustomEvent && W.dispatchEvent(new W.CustomEvent("sl:title132", { detail: { state: "shown" } })); } catch (e) {}
    return true;
  }

  function dismiss(how) {
    if (st.state !== "shown") return false;
    st.state = "leaving"; st.how = how || "api";
    if (how !== "api" && how !== "auto") whoosh();
    if (st.root && st.root.classList) { st.root.classList.add("t132Out"); }
    later(cleanup, st.calm ? 260 : 700);
    return true;
  }

  function cleanup() {
    if (st.raf) { try { W.cancelAnimationFrame(st.raf); } catch (e) {} st.raf = 0; }
    for (var i = 0; i < st.listeners.length; i++) { var l = st.listeners[i]; try { l[0].removeEventListener(l[1], l[2], l[3]); } catch (e) {} }
    st.listeners = [];
    for (i = 0; i < st.timers.length; i++) { try { W.clearTimeout(st.timers[i]); } catch (e) {} }
    st.timers = [];
    var lay = st.layers;
    if (lay) { [lay.sky, lay.back, lay.front].forEach(function (c) { c.width = 0; c.height = 0; }); lay.clouds.forEach(function (o) { o.img.width = 0; o.img.height = 0; }); }
    if (st.cv) { st.cv.width = 0; st.cv.height = 0; }
    rm(st.root);
    st.root = st.cv = st.ctx = st.layers = null;
    try { D.body.classList.remove("t132On"); } catch (e) {}
    if (st.state === "leaving" || st.state === "shown") st.state = "done";
    try { W.dispatchEvent && W.CustomEvent && W.dispatchEvent(new W.CustomEvent("sl:title132", { detail: { state: "done", how: st.how } })); } catch (e) {}
  }

  // ---------- boot: wait for the loader to go and the main menu to be up ----------
  function menuReady() {
    if (D.getElementById("loading")) return false;
    if (!D.getElementById("mainMenu")) return false;
    if (D.getElementById("intro") || D.getElementById("rkCine") || D.querySelector(".modal.show")) return false;
    try { if (D.body.classList.contains("introOn")) return false; } catch (e) {}
    try { if (W.SL && (W.SL.playing || (W.SL.game && W.SL.game.introActive))) return false; } catch (e) {}
    return true;
  }
  function boot() {
    if (st.state !== "idle") return;
    if (W.__slTitle132Shown || isSkipped()) { st.state = "skipped"; return; }
    st.state = "waiting";
    var t0 = Date.now();
    st.poll = W.setInterval(function () {
      try {
        if (st.state !== "waiting") { W.clearInterval(st.poll); st.poll = 0; return; }
        if (W.SL && W.SL.playing) { st.state = "skipped"; W.clearInterval(st.poll); st.poll = 0; return; }   // already in a match: never interrupt
        if (Date.now() - t0 > 120000) { st.state = "skipped"; W.clearInterval(st.poll); st.poll = 0; return; }
        if (!menuReady()) return;
        W.clearInterval(st.poll); st.poll = 0;
        if (isSkipped()) { st.state = "skipped"; return; }
        st.state = "idle"; show({});
      } catch (e) { try { W.clearInterval(st.poll); } catch (x) {} st.poll = 0; st.state = "skipped"; }
    }, 120);
  }

  // ---------- Settings > Interface toggle (stored in the game's own settings as titleScreen: on/off) ----------
  var rowsT = 0, rowsTries = 0;
  function addSettingsRow() {
    rowsTries++;
    try {
      var R = W.slSettingsRows;
      if (R && typeof R.add === "function" && !R.__title132) {
        R.__title132 = 1;
        R.add("interface", function (d) {
          if (!d || !(d.pill || d.pick)) return null;
          var s = d.settings; if (s && s[SET_FIELD] == null) s[SET_FIELD] = ls(SKIP_KEY) === "1" ? "off" : "on";
          return (d.pill || d.pick)(SET_FIELD, "Title Screen", "Shows the title screen once after the game loads. Off goes straight to the main menu.",
            [["on", "ON"], ["off", "OFF"]], function () { lsSet(SKIP_KEY, d.settings && d.settings[SET_FIELD] === "off" ? "1" : null); });
        });
      }
      if (R && R.__title132) { W.clearInterval(rowsT); rowsT = 0; }
      else if (rowsTries > 400) { W.clearInterval(rowsT); rowsT = 0; }   // give up after ~6 minutes
    } catch (e) { W.clearInterval(rowsT); rowsT = 0; }
  }

  W.__slTitle132 = {
    show: function (o) { return show(o || { force: true }); },
    dismiss: function (how) { return dismiss(how || "api"); },
    state: function () { return st.state; },
    how: function () { return st.how; },
    isSkipped: isSkipped, setSkip: setSkip, readVersion: readVersion,
    _debug: function () { return { listeners: st.listeners.length, raf: st.raf, timers: st.timers.length, root: !!st.root, poll: st.poll }; },
    _boot: boot
  };
  if (!W.__slTitle132NoBoot) {
    boot();
    rowsT = W.setInterval(addSettingsRow, 900);
  }
})(typeof window !== "undefined" ? window : undefined);
