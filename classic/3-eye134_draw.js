/* eye134_draw.js (up134): procedural 2D eye designs for the Scarlet Mirror Eye line.
   Classic script, no DOM access of its own. Sets window.__SL134draw. Shared by the game UI (eye134.js) and up134/preview.html.
   Every shape here is original geometry (commas, flame tongues, crescents, spiral arms, hooked blades, crenels, seeded petals). */
(function () {
  "use strict";
  var W = typeof window !== "undefined" ? window : globalThis;
  var TAU = Math.PI * 2;

  function seedOf(str) { var h = 2166136261 >>> 0, s = String(str || "wayfarer"); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
  function rng(seed) { var a = seedOf(seed) || 1; return function () { a ^= a << 13; a >>>= 0; a ^= a >>> 17; a ^= a << 5; a >>>= 0; return (a >>> 0) / 4294967296; }; }
  /* the Wayfarer's Vow pattern: unique per save, stable for the same seed */
  function wayfarer(seed) {
    var r = rng(seed);
    return { petals: 3 + Math.floor(r() * 5), twist: .25 + r() * .9, width: .28 + r() * .3, ring: r() < .6, dots: Math.floor(r() * 4), hook: r() < .5, len: .7 + r() * .25 };
  }

  function disk(c, x, y, r, fill) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = fill; c.fill(); }
  function ring(c, x, y, r, w, col) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.lineWidth = w; c.strokeStyle = col; c.stroke(); }

  /* one comma (tomoe): round head + tapered tail that trails backwards along the ring */
  function comma(c, x, y, R, a, s, col) {
    var hx = x + Math.cos(a) * R, hy = y + Math.sin(a) * R;
    disk(c, hx, hy, s, col);
    var back = .85, ro = R + s * .95, ri = R - s * .15;
    c.beginPath();
    c.moveTo(x + Math.cos(a) * ro, y + Math.sin(a) * ro);
    c.arc(x, y, ro, a, a - back, true);
    c.quadraticCurveTo(x + Math.cos(a - back * .55) * (R + s * .2), y + Math.sin(a - back * .55) * (R + s * .2), x + Math.cos(a - .05) * ri, y + Math.sin(a - .05) * ri);
    c.closePath(); c.fillStyle = col; c.fill();
  }
  function tongue(c, x, y, a, r0, r1, w, curl, col) {
    var p0x = x + Math.cos(a - w) * r0, p0y = y + Math.sin(a - w) * r0, p1x = x + Math.cos(a + w) * r0, p1y = y + Math.sin(a + w) * r0;
    var tx = x + Math.cos(a + curl) * r1, ty = y + Math.sin(a + curl) * r1;
    var m = (r0 + r1) / 2;
    c.beginPath(); c.moveTo(p0x, p0y);
    c.quadraticCurveTo(x + Math.cos(a - w * .2 + curl * .3) * m, y + Math.sin(a - w * .2 + curl * .3) * m, tx, ty);
    c.quadraticCurveTo(x + Math.cos(a + w * 1.2 + curl * .2) * m, y + Math.sin(a + w * 1.2 + curl * .2) * m, p1x, p1y);
    c.closePath(); c.fillStyle = col; c.fill();
  }
  function crescent(c, x, y, r, a, iris, col) { disk(c, x, y, r, col); disk(c, x + Math.cos(a) * r * .45, y + Math.sin(a) * r * .45, r * .82, iris); }
  function spiralArm(c, x, y, a, r0, r1, turn, w, col) {
    var n = 14; c.beginPath();
    for (var i = 0; i <= n; i++) { var k = i / n, rr = r0 + (r1 - r0) * k, aa = a + turn * k, ww = w * (1 - k * .85); var px = x + Math.cos(aa) * rr, py = y + Math.sin(aa) * rr; if (!i) c.moveTo(px + Math.cos(aa + 1.57) * ww, py + Math.sin(aa + 1.57) * ww); else c.lineTo(px + Math.cos(aa + 1.57) * ww, py + Math.sin(aa + 1.57) * ww); }
    for (i = n; i >= 0; i--) { k = i / n; rr = r0 + (r1 - r0) * k; aa = a + turn * k; ww = w * (1 - k * .85); px = x + Math.cos(aa) * rr; py = y + Math.sin(aa) * rr; c.lineTo(px - Math.cos(aa + 1.57) * ww, py - Math.sin(aa + 1.57) * ww); }
    c.closePath(); c.fillStyle = col; c.fill();
  }
  function hookBlade(c, x, y, a, r0, r1, w, hook, col) {
    var tx = x + Math.cos(a) * r1, ty = y + Math.sin(a) * r1;
    c.beginPath();
    c.moveTo(x + Math.cos(a - w) * r0, y + Math.sin(a - w) * r0);
    c.lineTo(tx, ty);
    c.quadraticCurveTo(x + Math.cos(a + hook) * r1 * 1.02, y + Math.sin(a + hook) * r1 * 1.02, x + Math.cos(a + hook * 1.6) * r1 * .82, y + Math.sin(a + hook * 1.6) * r1 * .82);
    c.lineTo(x + Math.cos(a + w) * r0, y + Math.sin(a + w) * r0);
    c.closePath(); c.fillStyle = col; c.fill();
  }

  /* the family pattern, drawn on top of the iris. k = side variant (0 left, 1 right) */
  function pattern(c, x, y, r, fam, k, rot, iris, ink, seed) {
    var i, n;
    if (fam === "ash") {
      n = k ? 5 : 6;
      for (i = 0; i < n; i++) tongue(c, x, y, rot + i * TAU / n, r * .18, r * (i % 2 && !k ? .62 : .86), r * .0035 * 60 / n, .42, ink);
      if (k) ring(c, x, y, r * .3, r * .05, ink);
    } else if (fam === "dream") {
      n = 3;
      for (i = 0; i < n; i++) { var a = rot + i * TAU / n; crescent(c, x + Math.cos(a) * r * .5, y + Math.sin(a) * r * .5, r * .22, a + (k ? Math.PI : 0) + .6, iris, ink); }
      ring(c, x, y, r * .5, r * .035, ink);
      if (k) ring(c, x, y, r * .26, r * .05, ink);
    } else if (fam === "hollow") {
      n = k ? 3 : 4;
      for (i = 0; i < n; i++) spiralArm(c, x, y, rot + i * TAU / n, r * .16, r * .88, k ? -1.9 : 1.7, r * .13, ink);
      if (k) { c.save(); c.beginPath(); c.arc(x, y, r * .62, rot, rot + 1.1); c.lineWidth = r * .06; c.strokeStyle = iris; c.stroke(); c.restore(); }
    } else if (fam === "decree") {
      n = k ? 4 : 3;
      ring(c, x, y, r * .34, r * .07, ink);
      for (i = 0; i < n; i++) hookBlade(c, x, y, rot + i * TAU / n + (k ? Math.PI / 4 : 0), r * .3, r * .9, .32, k ? -.5 : .5, ink);
    } else if (fam === "colossus") {
      n = k ? 8 : 4;
      ring(c, x, y, r * .55, r * .12, ink);
      for (i = 0; i < n; i++) { c.save(); c.translate(x, y); c.rotate(rot + i * TAU / n); c.fillStyle = ink; c.fillRect(r * .5, -r * (k ? .07 : .1), r * .36, r * (k ? .14 : .2)); c.restore(); }
      c.save(); c.translate(x, y); c.rotate(rot + Math.PI / 4); c.fillStyle = ink; c.fillRect(-r * .04, -r * .48, r * .08, r * .96); c.fillRect(-r * .48, -r * .04, r * .96, r * .08); c.restore();
    } else if (fam === "wayfarer") {
      var w = wayfarer(seed + (k ? ":R" : ":L"));
      for (i = 0; i < w.petals; i++) {
        var aa = rot + i * TAU / w.petals;
        if (w.hook) hookBlade(c, x, y, aa, r * .2, r * w.len + r * .1, w.width * .9, w.twist, ink);
        else tongue(c, x, y, aa, r * .2, r * w.len + r * .1, w.width * .6, w.twist, ink);
      }
      if (w.ring) ring(c, x, y, r * .3, r * .05, ink);
      for (i = 0; i < w.dots; i++) { var da = rot * -1 + i * TAU / Math.max(1, w.dots); disk(c, x + Math.cos(da) * r * .72, y + Math.sin(da) * r * .72, r * .06, ink); }
    }
  }

  var IRIS = { t1: "#d81a24", t2: "#dc1822", t3: "#e01420", ms: "#d0101e", ems: "#d8101c" };
  var FAMCOL = { ash: "#ff3a2a", dream: "#e0142e", hollow: "#d8102a", decree: "#e81830", colossus: "#d4121e", wayfarer: "#e41626" };

  /* spec: { stage, fam, side, seed, glow, halo }  o: { spin, strain (0..1), lid (0..1 open), quality } */
  function drawEye(c, x, y, r, spec, t, o) {
    spec = spec || {}; o = o || {}; t = +t || 0;
    var st = spec.stage || "t1", fam = spec.fam || "ash", k = spec.side === "R" ? 1 : 0;
    var strain = Math.max(0, Math.min(1, +o.strain || 0));
    var jit = strain > .6 ? (Math.sin(t * 37) * .5 + Math.sin(t * 53) * .5) * r * .015 * (strain - .6) * 2.5 : 0;
    x += jit; y -= jit * .6;
    var irisCol = st === "ms" || st === "ems" ? (FAMCOL[fam] || IRIS[st]) : IRIS[st] || IRIS.t1;
    var rot = (o.spin === false ? 0 : t * (st === "ems" ? .5 : st === "ms" ? .7 : 1.1)) * (k ? -1 : 1);
    c.save();
    if (o.lid != null && o.lid < 1) { c.beginPath(); c.ellipse(x, y, r * 1.15, r * 1.15 * Math.max(.02, o.lid), 0, 0, TAU); c.clip(); }
    var glow = spec.glow || (st === "t3" || st === "ms" || st === "ems" ? "#ff2a2a" : null);
    if (glow && o.quality !== "low") { c.shadowColor = glow; c.shadowBlur = r * (st === "ems" ? .55 : .35); }
    disk(c, x, y, r * 1.02, "#140306");
    c.shadowBlur = 0;
    var g = c.createRadialGradient(x - r * .2, y - r * .25, r * .1, x, y, r);
    g.addColorStop(0, "#ff5a4a"); g.addColorStop(.55, irisCol); g.addColorStop(1, "#5a0008");
    disk(c, x, y, r * .95, g);
    var ink = "#0b0204";
    if (st === "t1" || st === "t2" || st === "t3") {
      var n = st === "t1" ? 1 : st === "t2" ? 2 : 3;
      ring(c, x, y, r * .58, r * .045, "rgba(20,0,4,.85)");
      for (var i = 0; i < n; i++) comma(c, x, y, r * .58, rot + i * TAU / n + (n === 1 ? .2 : 0), r * .13, ink);
      disk(c, x, y, r * .2, ink);
    } else {
      pattern(c, x, y, r * .95, fam, k, rot, irisCol, ink, spec.seed || "save");
      if (st === "ems") {
        /* fused: a second, finer copy of the pattern turning the other way, inside a pale ring */
        c.save(); c.globalAlpha = .55; pattern(c, x, y, r * .5, fam, 1 - k, -rot * 1.4, irisCol, "#2a0006", spec.seed || "save"); c.restore();
        ring(c, x, y, r * .78, r * .03, "rgba(255,200,190,.55)");
      }
      disk(c, x, y, r * .14, ink);
      disk(c, x, y, r * .06, irisCol);
    }
    if (strain > .25) {
      c.globalAlpha = Math.min(.9, (strain - .25) * 1.2); c.strokeStyle = "#3a0006"; c.lineWidth = r * .02;
      for (var v = 0; v < 7; v++) { var va = v * 0.9 + 0.3; c.beginPath(); c.moveTo(x + Math.cos(va) * r * .95, y + Math.sin(va) * r * .95); c.lineTo(x + Math.cos(va + .12) * r * .72, y + Math.sin(va + .12) * r * .72); c.lineTo(x + Math.cos(va - .05) * r * .6, y + Math.sin(va - .05) * r * .6); c.stroke(); }
      c.globalAlpha = 1;
    }
    var hl = c.createRadialGradient(x - r * .35, y - r * .4, 0, x - r * .35, y - r * .4, r * .4);
    hl.addColorStop(0, "rgba(255,255,255,.35)"); hl.addColorStop(1, "rgba(255,255,255,0)");
    disk(c, x, y, r * .95, hl);
    ring(c, x, y, r * .98, r * .05, "#1a0206");
    if (spec.halo) { c.globalAlpha = .6 + .3 * Math.sin(t * 2); ring(c, x, y, r * 1.18, r * .04, "#ffd2a0"); c.globalAlpha = 1; }
    c.restore();
  }

  /* awakening burst: rings and streaks around an eye, p = 0..1 progress, n* = quality caps */
  function drawBurst(c, x, y, r, p, col, q) {
    q = q || { rings: 3, streaks: 48 };
    c.save();
    for (var i = 0; i < q.rings; i++) { var k = (p * 1.2 - i * .15); if (k <= 0 || k > 1) continue; c.globalAlpha = (1 - k) * .8; ring(c, x, y, r * (1 + k * 3), r * .06 * (1 - k), col || "#ff2a2a"); }
    c.globalAlpha = Math.max(0, 1 - p) * .7; c.strokeStyle = col || "#ff2a2a"; c.lineWidth = Math.max(1, r * .02);
    for (var s = 0; s < q.streaks; s++) { var a = s * 2.399, d0 = r * (1.2 + p * 2), d1 = d0 + r * (.3 + (s % 5) * .12); c.beginPath(); c.moveTo(x + Math.cos(a) * d0, y + Math.sin(a) * d0); c.lineTo(x + Math.cos(a) * d1, y + Math.sin(a) * d1); c.stroke(); }
    c.restore();
  }

  W.__SL134draw = { VER: "up134", drawEye: drawEye, drawBurst: drawBurst, wayfarer: wayfarer, seedOf: seedOf };
})();
