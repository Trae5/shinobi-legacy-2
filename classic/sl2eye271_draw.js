/* sl2eye271_draw.js - SL2 m271: Mirror Eye art (2D canvas, original geometry). Sets SL2Eye271Draw.
   Used three ways: (1) baked once per look into a small texture for the eye on the 3D model, (2) the Mirror Eye tab's
   previews, (3) the phone preview page. No DOM of its own, no timers.
   Stages 1-3 are FACETS: crystal shards standing on a thin ring, with hairline cracks between them (no comma marks).
   The awakened patterns are the up134 originals (flame tongues, crescents, spiral arms, hooked blades, crenels, seeded
   petals), ported here so this file has no load-order dependency. The undying eye fuses the pattern with its mirror
   image turning the other way, inside a pale ring with six facet points. */
(function (G) {
  "use strict";
  if (G.SL2Eye271Draw) return;
  var TAU = Math.PI * 2;
  function seedOf(str) { var h = 2166136261 >>> 0, s = String(str || "wayfarer"); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
  function rng(seed) { var a = seedOf(seed) || 1; return function () { a ^= a << 13; a >>>= 0; a ^= a >>> 17; a ^= a << 5; a >>>= 0; return (a >>> 0) / 4294967296; }; }
  function wayfarer(seed) { var r = rng(seed); return { petals: 3 + Math.floor(r() * 5), twist: .25 + r() * .9, width: .28 + r() * .3, ring: r() < .6, dots: Math.floor(r() * 4), hook: r() < .5, len: .7 + r() * .25 }; }
  function disk(c, x, y, r, fill) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = fill; c.fill(); }
  function ring(c, x, y, r, w, col) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.lineWidth = w; c.strokeStyle = col; c.stroke(); }

  /* one facet shard: a long thin crystal (kite) standing on the ring, pointing outward, tilted along the turn */
  function shard(c, x, y, R, a, len, w, tilt, col) {
    var bx = x + Math.cos(a) * R, by = y + Math.sin(a) * R, ta = a + tilt;
    var tx = bx + Math.cos(ta) * len * .62, ty = by + Math.sin(ta) * len * .62;      // outer tip
    var ix = bx - Math.cos(ta) * len * .38, iy = by - Math.sin(ta) * len * .38;      // inner tip
    var px = -Math.sin(ta) * w, py = Math.cos(ta) * w;
    c.beginPath(); c.moveTo(tx, ty); c.lineTo(bx + px, by + py); c.lineTo(ix, iy); c.lineTo(bx - px * .6, by - py * .6); c.closePath();
    c.fillStyle = col; c.fill();
  }
  function crack(c, x, y, r0, r1, a, col, lw) { c.beginPath(); c.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); c.lineTo(x + Math.cos(a + .05) * (r0 + r1) / 2, y + Math.sin(a + .05) * (r0 + r1) / 2); c.lineTo(x + Math.cos(a - .03) * r1, y + Math.sin(a - .03) * r1); c.lineWidth = lw; c.strokeStyle = col; c.stroke(); }

  /* ---- up134 original pattern pieces (ported) ---- */
  function tongue(c, x, y, a, r0, r1, w, curl, col) {
    var p0x = x + Math.cos(a - w) * r0, p0y = y + Math.sin(a - w) * r0, p1x = x + Math.cos(a + w) * r0, p1y = y + Math.sin(a + w) * r0;
    var tx = x + Math.cos(a + curl) * r1, ty = y + Math.sin(a + curl) * r1, m = (r0 + r1) / 2;
    c.beginPath(); c.moveTo(p0x, p0y);
    c.quadraticCurveTo(x + Math.cos(a - w * .2 + curl * .3) * m, y + Math.sin(a - w * .2 + curl * .3) * m, tx, ty);
    c.quadraticCurveTo(x + Math.cos(a + w * 1.2 + curl * .2) * m, y + Math.sin(a + w * 1.2 + curl * .2) * m, p1x, p1y);
    c.closePath(); c.fillStyle = col; c.fill();
  }
  function crescent(c, x, y, r, a, iris, col) { disk(c, x, y, r, col); disk(c, x + Math.cos(a) * r * .45, y + Math.sin(a) * r * .45, r * .82, iris); }
  function spiralArm(c, x, y, a, r0, r1, turn, w, col) {
    var n = 14, i, k, rr, aa, ww, px, py; c.beginPath();
    for (i = 0; i <= n; i++) { k = i / n; rr = r0 + (r1 - r0) * k; aa = a + turn * k; ww = w * (1 - k * .85); px = x + Math.cos(aa) * rr; py = y + Math.sin(aa) * rr; if (!i) c.moveTo(px + Math.cos(aa + 1.57) * ww, py + Math.sin(aa + 1.57) * ww); else c.lineTo(px + Math.cos(aa + 1.57) * ww, py + Math.sin(aa + 1.57) * ww); }
    for (i = n; i >= 0; i--) { k = i / n; rr = r0 + (r1 - r0) * k; aa = a + turn * k; ww = w * (1 - k * .85); px = x + Math.cos(aa) * rr; py = y + Math.sin(aa) * rr; c.lineTo(px - Math.cos(aa + 1.57) * ww, py - Math.sin(aa + 1.57) * ww); }
    c.closePath(); c.fillStyle = col; c.fill();
  }
  function hookBlade(c, x, y, a, r0, r1, w, hook, col) {
    c.beginPath(); c.moveTo(x + Math.cos(a - w) * r0, y + Math.sin(a - w) * r0); c.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1);
    c.quadraticCurveTo(x + Math.cos(a + hook) * r1 * 1.02, y + Math.sin(a + hook) * r1 * 1.02, x + Math.cos(a + hook * 1.6) * r1 * .82, y + Math.sin(a + hook * 1.6) * r1 * .82);
    c.lineTo(x + Math.cos(a + w) * r0, y + Math.sin(a + w) * r0); c.closePath(); c.fillStyle = col; c.fill();
  }
  function pattern(c, x, y, r, fam, k, rot, iris, ink, seed) {
    var i, n, a;
    if (fam === "ash") { n = k ? 5 : 6; for (i = 0; i < n; i++) tongue(c, x, y, rot + i * TAU / n, r * .18, r * (i % 2 && !k ? .62 : .86), r * .0035 * 60 / n, .42, ink); if (k) ring(c, x, y, r * .3, r * .05, ink); }
    else if (fam === "dream") { n = 3; for (i = 0; i < n; i++) { a = rot + i * TAU / n; crescent(c, x + Math.cos(a) * r * .5, y + Math.sin(a) * r * .5, r * .22, a + (k ? Math.PI : 0) + .6, iris, ink); } ring(c, x, y, r * .5, r * .035, ink); if (k) ring(c, x, y, r * .26, r * .05, ink); }
    else if (fam === "hollow") { n = k ? 3 : 4; for (i = 0; i < n; i++) spiralArm(c, x, y, rot + i * TAU / n, r * .16, r * .88, k ? -1.9 : 1.7, r * .13, ink); }
    else if (fam === "decree") { n = k ? 4 : 3; ring(c, x, y, r * .34, r * .07, ink); for (i = 0; i < n; i++) hookBlade(c, x, y, rot + i * TAU / n + (k ? Math.PI / 4 : 0), r * .3, r * .9, .32, k ? -.5 : .5, ink); }
    else if (fam === "colossus") { n = k ? 8 : 4; ring(c, x, y, r * .55, r * .12, ink); for (i = 0; i < n; i++) { c.save(); c.translate(x, y); c.rotate(rot + i * TAU / n); c.fillStyle = ink; c.fillRect(r * .5, -r * (k ? .07 : .1), r * .36, r * (k ? .14 : .2)); c.restore(); }
      c.save(); c.translate(x, y); c.rotate(rot + Math.PI / 4); c.fillStyle = ink; c.fillRect(-r * .04, -r * .48, r * .08, r * .96); c.fillRect(-r * .48, -r * .04, r * .96, r * .08); c.restore(); }
    else { var w = wayfarer(seed + (k ? ":R" : ":L")); for (i = 0; i < w.petals; i++) { a = rot + i * TAU / w.petals; if (w.hook) hookBlade(c, x, y, a, r * .2, r * w.len + r * .1, w.width * .9, w.twist, ink); else tongue(c, x, y, a, r * .2, r * w.len + r * .1, w.width * .6, w.twist, ink); }
      if (w.ring) ring(c, x, y, r * .3, r * .05, ink); for (i = 0; i < w.dots; i++) { var da = -rot + i * TAU / Math.max(1, w.dots); disk(c, x + Math.cos(da) * r * .72, y + Math.sin(da) * r * .72, r * .06, ink); } }
  }

  var IRIS = { s1: "#d81a24", s2: "#dc1822", s3: "#e01420", aw: "#d0101e", et: "#d8101c" };
  var FAMCOL = { ash: "#ff3a2a", dream: "#e0142e", hollow: "#d8102a", decree: "#e81830", colossus: "#d4121e", wayfarer: "#e41626" };
  var INK = "#0b0204";

  /* spec: { stage s1..et, pat, side "L"|"R", seed, halo }  o: { spin (bool), strain 0..1, lid 0..1, quality, glow 0..1 } */
  function drawEye(c, x, y, r, spec, t, o) {
    spec = spec || {}; o = o || {}; t = +t || 0;
    var st = spec.stage || "s1", fam = spec.pat || "ash", k = spec.side === "R" ? 1 : 0, i, n;
    var strain = Math.max(0, Math.min(1, +o.strain || 0));
    var irisCol = (st === "aw" || st === "et") ? (FAMCOL[fam] || IRIS[st]) : (IRIS[st] || IRIS.s1);
    var rot = (o.spin === false ? 0 : t * (st === "et" ? .45 : st === "aw" ? .7 : 1)) * (k ? -1 : 1);
    c.save();
    if (o.lid != null && o.lid < 1) { c.beginPath(); c.ellipse(x, y, r * 1.15, r * 1.15 * Math.max(.02, o.lid), 0, 0, TAU); c.clip(); }
    if (o.quality !== "low" && (o.glow == null || o.glow > 0)) { c.shadowColor = "#ff2236"; c.shadowBlur = r * (st === "et" ? .55 : st === "aw" ? .45 : .3) * (o.glow == null ? 1 : o.glow); }
    disk(c, x, y, r * 1.02, "#140306"); c.shadowBlur = 0;
    var g = c.createRadialGradient(x - r * .2, y - r * .25, r * .1, x, y, r);
    g.addColorStop(0, "#ff5a4a"); g.addColorStop(.55, irisCol); g.addColorStop(1, "#5a0008"); disk(c, x, y, r * .95, g);
    if (st === "s1" || st === "s2" || st === "s3") {
      n = st === "s1" ? 1 : st === "s2" ? 2 : 3;
      ring(c, x, y, r * .6, r * .035, "rgba(20,0,4,.85)");
      for (i = 0; i < n; i++) shard(c, x, y, r * .6, rot + i * TAU / n + (n === 1 ? .4 : 0), r * .42, r * .07, .55, INK);
      // hairline cracks grow with the stage (a mirror starting to split)
      for (i = 0; i < n * 2; i++) crack(c, x, y, r * .22, r * .5, rot * .5 + i * TAU / (n * 2) + .3, "rgba(15,0,3,.55)", r * .015);
      c.save(); c.translate(x, y); c.rotate(rot * .25); c.beginPath(); c.moveTo(0, -r * .2); c.lineTo(r * .14, 0); c.lineTo(0, r * .2); c.lineTo(-r * .14, 0); c.closePath(); c.fillStyle = INK; c.fill(); c.restore();
    } else {
      pattern(c, x, y, r * .95, fam, k, rot, irisCol, INK, spec.seed || "save");
      if (st === "et") {
        c.save(); c.globalAlpha = .55; pattern(c, x, y, r * .5, fam, 1 - k, -rot * 1.4, irisCol, "#2a0006", spec.seed || "save"); c.restore();
        ring(c, x, y, r * .8, r * .025, "rgba(220,235,255,.6)");
        for (i = 0; i < 6; i++) shard(c, x, y, r * .8, -rot * .3 + i * TAU / 6, r * .14, r * .03, 0, "rgba(230,240,255,.75)");
      }
      disk(c, x, y, r * .14, INK); disk(c, x, y, r * .06, irisCol);
    }
    if (strain > .25) {
      c.globalAlpha = Math.min(.9, (strain - .25) * 1.2); c.strokeStyle = "#3a0006"; c.lineWidth = r * .02;
      for (var v = 0; v < 7; v++) { var va = v * .9 + .3; c.beginPath(); c.moveTo(x + Math.cos(va) * r * .95, y + Math.sin(va) * r * .95); c.lineTo(x + Math.cos(va + .12) * r * .72, y + Math.sin(va + .12) * r * .72); c.lineTo(x + Math.cos(va - .05) * r * .6, y + Math.sin(va - .05) * r * .6); c.stroke(); }
      c.globalAlpha = 1;
    }
    var hl = c.createRadialGradient(x - r * .35, y - r * .4, 0, x - r * .35, y - r * .4, r * .4);
    hl.addColorStop(0, "rgba(255,255,255,.35)"); hl.addColorStop(1, "rgba(255,255,255,0)"); disk(c, x, y, r * .95, hl);
    ring(c, x, y, r * .98, r * .05, "#1a0206");
    if (spec.halo) { c.globalAlpha = .6 + .3 * Math.sin(t * 2); ring(c, x, y, r * 1.18, r * .04, "#cfe6ff"); c.globalAlpha = 1; }
    c.restore();
  }
  /* activation burst / awakening rings (p 0..1) */
  function drawBurst(c, x, y, r, p, col, q) {
    q = q || { rings: 3, streaks: 40 }; c.save();
    for (var i = 0; i < q.rings; i++) { var k = p * 1.2 - i * .15; if (k <= 0 || k > 1) continue; c.globalAlpha = (1 - k) * .8; ring(c, x, y, r * (1 + k * 3), r * .06 * (1 - k), col || "#ff2236"); }
    c.globalAlpha = Math.max(0, 1 - p) * .7; c.strokeStyle = col || "#ff2236"; c.lineWidth = Math.max(1, r * .02);
    for (var s = 0; s < q.streaks; s++) { var a = s * 2.399, d0 = r * (1.2 + p * 2), d1 = d0 + r * (.3 + (s % 5) * .12); c.beginPath(); c.moveTo(x + Math.cos(a) * d0, y + Math.sin(a) * d0); c.lineTo(x + Math.cos(a) * d1, y + Math.sin(a) * d1); c.stroke(); }
    c.restore();
  }
  /* the undying cinematic (3.2 s): eye closes, cracks glow blue-white, shards pull in, fused eye opens with halo */
  function drawCinematic(c, w, h, t, spec) {
    var x = w / 2, y = h / 2, r = Math.min(w, h) * .26, T = 3.2, p = Math.max(0, Math.min(1, t / T));
    c.fillStyle = "#02040a"; c.fillRect(0, 0, w, h);
    var lid = p < .25 ? 1 - p / .25 : p < .55 ? 0 : Math.min(1, (p - .55) / .2);
    var stg = p < .45 ? "aw" : "et";
    if (p > .2 && p < .62) { c.save(); c.globalAlpha = Math.sin((p - .2) / .42 * Math.PI); for (var i = 0; i < 12; i++) { var a = i * TAU / 12 + p * 2, d = r * (2.2 - (p - .2) * 3.5); shard(c, x, y, Math.max(r * .3, d), a, r * .35, r * .06, .4, "#cfe6ff"); } c.restore(); }
    drawEye(c, x, y, r, { stage: stg, pat: spec && spec.pat, seed: spec && spec.seed, halo: stg === "et" }, t, { lid: Math.max(.02, lid), glow: 1 });
    if (p > .55) drawBurst(c, x, y, r, (p - .55) / .45, "#9fd0ff", { rings: 3, streaks: 36 });
  }
  G.SL2Eye271Draw = { VERSION: "m271-draw-1", drawEye: drawEye, drawBurst: drawBurst, drawCinematic: drawCinematic, wayfarer: wayfarer, seedOf: seedOf, FAMCOL: FAMCOL };
  if (typeof module !== "undefined" && module.exports) module.exports = G.SL2Eye271Draw;
})(typeof globalThis !== "undefined" ? globalThis : this);
