/* ============================================================
   Shinobi Legacy: Remastered - up106 Legacy models (art pass)
   Original procedural models for everything the Legacy system puts in the world:
     beast(T, B, o)       the 5 legendary beasts (Hoshikui, Gajumaru, Raikaku, Shinkiro, Elder Rimefang)
     hall(T, g, o)        the Hall of Legends temple + its gate, lanterns, banners, pedestals (visual only:
                          footprint, colliders and interaction points stay in legacy_world.js)
     gear(T, m, spec)     armour / cape / weapon / accents on a game character (commanders, world bosses, nemeses)
     keyBanner, digMound  event props
   Shaped geometry only (lathe, tapered tubes, extrusions, parametric roofs), vertex-colour tinting, emissive accents.
   Static parts are merged per material, so a beast is ~15-30 draw calls and the Hall ~60.
   o.q === "low" drops segment counts (phones). No textures, no network, no logic here.
   ============================================================ */

const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (t) => t * t * (3 - 2 * t);

/* ------------------------------------------------------------------ kit */
export function kit(T, o) {
  o = o || {};
  const low = o.q === "low", cache = new Map();
  const toonF = typeof o.toon === "function" ? o.toon : null;
  const M = (color, x) => {
    x = x || {}; const key = [color, x.vc ? 1 : 0, x.side || 0, x.glow != null ? x.glow : -1, x.gi || 0].join("|");
    if (cache.has(key)) return cache.get(key);
    let m = null;
    if (toonF && !x.glow) { try { const b = toonF(x.vc ? 0xffffff : color); m = b && b.clone ? b.clone() : null; } catch (e) { m = null; } }
    if (!m) m = new T.MeshToonMaterial({ color: x.vc ? 0xffffff : color });
    if (x.vc) { m.vertexColors = true; m.needsUpdate = true; }
    if (x.side) m.side = x.side;
    if (x.glow != null && m.emissive) { m.emissive.setHex(x.glow); m.emissiveIntensity = x.gi || 0.85; }
    cache.set(key, m); return m;
  };
  const G = (color, gi) => M(color, { glow: color, gi: gi || 0.9 });
  const v3 = (p) => (p.isVector3 ? p : new T.Vector3(p[0], p[1], p[2]));
  const S = (n) => Math.max(3, Math.round(low ? n * 0.6 : n));

  /* a tapered tube through points, radius r(t) (number, [r0,r1] or fn), flattened by sx/sy, parallel-transport frames */
  function tubeGeo(pts, r, seg, rad, x) {
    x = x || {}; seg = S(seg || 16); rad = S(rad || 10);
    const P = pts.map(v3), curve = P.length > 2 ? new T.CatmullRomCurve3(P, false, "centripetal") : new T.LineCurve3(P[0], P[1]);
    const rf = typeof r === "function" ? r : Array.isArray(r) ? (t) => lerp(r[0], r[1], t) : () => r;
    const sx = x.sx || 1, sy = x.sy || 1, up = new T.Vector3(0, 1, 0);
    const pos = [], col = [], idx = [], cf = x.color;
    let N = null; const pts2 = [], tans = [];
    for (let i = 0; i <= seg; i++) { const t = i / seg; pts2.push(curve.getPointAt(t)); tans.push(curve.getTangentAt(t).normalize()); }
    for (let i = 0; i <= seg; i++) {
      const Tg = tans[i];
      if (!N) { N = new T.Vector3().crossVectors(Tg, Math.abs(Tg.y) > 0.9 ? new T.Vector3(1, 0, 0) : up).normalize(); N.crossVectors(N, Tg).normalize(); if (N.y < 0) N.negate(); }
      else { const B0 = new T.Vector3().crossVectors(tans[i - 1], N); N = new T.Vector3().crossVectors(B0, Tg).normalize(); }
      const B = new T.Vector3().crossVectors(Tg, N).normalize(); const t = i / seg, rr = rf(t);
      for (let j = 0; j <= rad; j++) {
        const a = (j / rad) * TAU, ca = Math.cos(a), sa = Math.sin(a);
        /* N is "up" around the tube, B is sideways */
        const p = pts2[i].clone().addScaledVector(B, ca * rr * sx).addScaledVector(N, sa * rr * sy);
        pos.push(p.x, p.y, p.z);
        if (cf) { const c = cf(t, sa, ca); col.push(c[0], c[1], c[2]); }
      }
    }
    const rw = rad + 1;
    for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) { const a = i * rw + j, b = a + rw; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const cap = (i, flip) => { const c = pts2[i], base = pos.length / 3; pos.push(c.x, c.y, c.z); if (cf) { const cc = cf(i / seg, 0, 0); col.push(cc[0], cc[1], cc[2]); } for (let j = 0; j < rad; j++) { const a = i * rw + j; if (flip) idx.push(base, a + 1, a); else idx.push(base, a, a + 1); } };
    if (x.cap0 !== false && rf(0) > 0.001) cap(0, false);
    if (x.cap1 !== false && rf(1) > 0.001) cap(seg, true);
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); if (cf) g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  const tube = (pts, r, mat, seg, rad, x) => new T.Mesh(tubeGeo(pts, r, seg, rad, x), mat);
  /* lathe around Y from [[r,y],...] */
  const lathe = (prof, mat, seg) => new T.Mesh(new T.LatheGeometry(prof.map((p) => new T.Vector2(p[0], p[1])), S(seg || 16)), mat);
  const ell = (rx, ry, rz, mat, ws, hs) => { const m = new T.Mesh(new T.SphereGeometry(1, S(ws || 12), S(hs || 8)), mat); m.scale.set(rx, ry, rz); return m; };
  const cone = (r, h, mat, seg) => new T.Mesh(new T.ConeGeometry(r, h, S(seg || 8)), mat);
  const boxm = (w, h, d, mat) => new T.Mesh(new T.BoxGeometry(w, h, d), mat);
  const cylm = (rt, rb, h, mat, seg) => new T.Mesh(new T.CylinderGeometry(rt, rb, h, S(seg || 12)), mat);
  /* a cone pointing from a to b */
  const spike = (a, b, r, mat, seg) => { const A = v3(a), B = v3(b), d = new T.Vector3().subVectors(B, A), L = d.length(); const m = cone(r, L, mat, seg || 6); m.position.copy(A).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); return m; };
  const at = (m, x, y, z, rx, ry, rz) => { m.position.set(x, y, z); if (rx || ry || rz) m.rotation.set(rx || 0, ry || 0, rz || 0); return m; };
  /* gradient colour helpers */
  const rgb = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
  const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
  return { T, low, M, G, v3, S, tubeGeo, tube, lathe, ell, cone, boxm, cylm, spike, at, rgb, mix, shade };
}

/* bake every static mesh under `root` into one mesh per material (positions in root space). Keeps groups listed in keep. */
export function merge(T, root, keep) {
  root.updateMatrixWorld(true); const inv = new T.Matrix4().copy(root.matrixWorld).invert();
  const by = new Map(), drop = [];
  root.traverse((o) => {
    if (!o.isMesh || o === root) return; for (let p = o.parent; p && p !== root; p = p.parent) if (keep && keep.has(p)) return; if (keep && keep.has(o)) return;
    if (o.userData && o.userData.keep) return;
    const m = new T.Matrix4().multiplyMatrices(inv, o.matrixWorld); let g = o.geometry.index ? o.geometry : o.geometry; g = g.clone(); g.applyMatrix4(m);
    if (m.determinant() < 0) { const I = g.index; if (I) { for (let i = 0; i < I.count; i += 3) { const a = I.getX(i + 1); I.setX(i + 1, I.getX(i + 2)); I.setX(i + 2, a); } } }
    const k = o.material; if (!by.has(k)) by.set(k, []); by.get(k).push(g); drop.push(o);
  });
  for (const o of drop) o.parent && o.parent.remove(o);
  for (const [mat, list] of by) {
    const hasC = list.some((g) => g.attributes.color); let nv = 0, ni = 0; for (const g of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = hasC ? new Float32Array(nv * 3) : null, I = new (nv > 65535 ? Uint32Array : Uint16Array)(ni);
    let vo = 0, io = 0;
    for (const g of list) {
      if (!g.attributes.normal) g.computeVertexNormals(); const n = g.attributes.position.count;
      P.set(g.attributes.position.array.subarray(0, n * 3), vo * 3); N.set(g.attributes.normal.array.subarray(0, n * 3), vo * 3);
      if (C) { if (g.attributes.color) C.set(g.attributes.color.array.subarray(0, n * 3), vo * 3); else C.fill(1, vo * 3, (vo + n) * 3); }
      if (g.index) { const a = g.index.array; for (let i = 0; i < g.index.count; i++) I[io + i] = a[i] + vo; io += g.index.count; } else { for (let i = 0; i < n; i++) I[io + i] = vo + i; io += n; }
      vo += n;
    }
    const gg = new T.BufferGeometry(); gg.setAttribute("position", new T.BufferAttribute(P, 3)); gg.setAttribute("normal", new T.BufferAttribute(N, 3)); if (C) gg.setAttribute("color", new T.BufferAttribute(C, 3)); gg.setIndex(new T.BufferAttribute(I, 1));
    gg.computeBoundingSphere(); const mm = new T.Mesh(gg, mat); mm.name = root.name || ""; root.add(mm);
  }
  return root;
}
export function tris(o) { let n = 0; o.traverse((m) => { if (m.isMesh && m.geometry) n += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3; }); return Math.round(n); }

/* ================================================================== beasts */
export function beast(T, B, o) {
  const K = kit(T, o), L = B.look || {}; const body = L.body;
  const f = body === "moth" ? moth : body === "stag" ? stag : body === "serpent" ? serpent : body === "wolf" ? wolf : scorpion;
  const r = f(K, L); r.lgBeast = 1; r.lgParts = r.lgParts || { wings: [], legs: [], seg: [], tail: [] };
  return r;
}

/* ---- Hoshikui, the Star-Eating Moth: night, starfall. ~24 m wingspan, hovering. */
function moth(K, L) {
  const { T, M, G, tube, lathe, ell, spike, at, rgb, mix, shade } = K;
  const root = new T.Group(), bd = new T.Group(); bd.position.y = 6.5; root.add(bd);
  const c1 = rgb(L.c1), c2 = rgb(L.c2), gl = L.glow;
  const VC = M(0, { vc: true }), VCs = M(0, { vc: true, side: T.DoubleSide }), GL = G(gl), DARK = M(0x0b0e1c), FUR = M(L.c2);
  /* thorax: furry barrel, head forward (+z) */
  const thx = new T.Mesh(K.tubeGeo([[0, 0, -2.2], [0, 0.15, 0], [0, 0.1, 2.0]], (t) => 1.05 + Math.sin(t * Math.PI) * 0.75, 16, 14, { sy: 0.95, color: (t, s) => mix(shade(c1, 1.2), c2, clamp(0.25 + s * 0.35, 0, 1) * 0.6) }), VC); bd.add(thx);
  /* fur collar: soft spikes around the neck */
  for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU, r = 1.55; bd.add(spike([Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.75 + 0.15, 1.6], [Math.cos(a) * (r + 0.9), Math.sin(a) * (r + 0.6) + 0.1, 1.0], 0.32, FUR, 5)); }
  /* head + compound eyes + feathered antennae + coiled tongue */
  bd.add(at(ell(1.0, 0.95, 0.9, M(L.c1)), 0, 0.1, 2.6));
  for (const s of [-1, 1]) {
    bd.add(at(ell(0.62, 0.7, 0.62, GL), s * 0.72, 0.25, 3.0));
    bd.add(at(ell(0.25, 0.3, 0.2, DARK), s * 0.95, 0.35, 3.45));
    const ant = [[s * 0.3, 0.9, 3.1], [s * 1.1, 2.6, 4.2], [s * 2.3, 3.6, 4.6], [s * 3.4, 4.0, 4.0]];
    bd.add(tube(ant, [0.12, 0.05], M(L.c2), 14, 5));
    const cv = new T.CatmullRomCurve3(ant.map((p) => new T.Vector3(...p)));
    for (let i = 2; i < 13; i++) { const t = i / 13, p = cv.getPointAt(t), tg = cv.getTangentAt(t); for (const k of [-1, 1]) { const side = new T.Vector3(-tg.z * k, 0.35, tg.x * k).normalize(); bd.add(spike(p.toArray(), p.clone().addScaledVector(side, 0.9 * (1 - t * 0.6)).toArray(), 0.05, G(gl, 0.6), 3)); } }
  }
  const coil = []; for (let i = 0; i <= 14; i++) { const a = i * 0.6, r = 0.45 - i * 0.025; coil.push([Math.sin(a) * r * 0.4, -0.7 - Math.cos(a) * r, 3.2 + i * 0.02]); } bd.add(tube(coil, 0.07, M(L.c2), 20, 5));
  /* abdomen: 7 banded segments drooping back, in its own group (sways) */
  const ab = new T.Group(); ab.position.set(0, -0.1, -1.9); bd.add(ab);
  for (let i = 0; i < 7; i++) { const z0 = -i * 1.05, r = 1.25 - i * 0.12, dz = i * 0.12; const seg = lathe([[0, -0.6], [r * 0.85, -0.5], [r, -0.1], [r * 0.95, 0.35], [r * 0.7, 0.6], [0, 0.62]], i % 2 ? M(L.c1) : M(mixHex(L.c1, L.c2, 0.45)), 14); seg.rotation.x = Math.PI / 2; at(seg, 0, -dz, z0); ab.add(seg); }
  ab.add(spike([0, -1.0, -7.2], [0, -1.5, -8.6], 0.3, GL, 6));
  /* wings: shaped membranes with vertex gradient, glowing veins, star spots, a moon eye */
  const wing = (outline, veins, spots, eye, tailStreamer) => {
    const g = new T.Group(), sh = new T.Shape(); sh.moveTo(outline[0][0], outline[0][1]); sh.splineThru(outline.slice(1).map((p) => new T.Vector2(p[0], p[1]))); sh.closePath();
    const geo = new T.ShapeGeometry(sh, K.S(18)); geo.rotateX(Math.PI / 2);
    const P = geo.attributes.position, C = []; let maxd = 1; for (let i = 0; i < P.count; i++) maxd = Math.max(maxd, Math.hypot(P.getX(i), P.getZ(i)));
    for (let i = 0; i < P.count; i++) { const d = Math.hypot(P.getX(i), P.getZ(i)) / maxd; const c = d > 0.9 ? shade(c1, 0.9) : mix(shade(c1, 1.6), c2, smooth(clamp(d * 1.3, 0, 1))); C.push(c[0], c[1], c[2]); }
    geo.setAttribute("color", new T.Float32BufferAttribute(C, 3)); geo.computeVertexNormals(); g.add(new T.Mesh(geo, VCs));
    for (const v of veins) g.add(tube(v, [0.11, 0.03], G(gl, 0.55), 10, 4));
    for (const s of spots) for (const y of [0.05, -0.05]) { const c = new T.Mesh(new T.CircleGeometry(s[2], K.S(10)), G(0xffffff, 0.8)); c.rotation.x = Math.PI / 2; c.material.side = T.DoubleSide; c.position.set(s[0], y, s[1]); g.add(c); }
    if (eye) for (const y of [0.06, -0.06]) { const ring = new T.Mesh(new T.RingGeometry(eye[2] * 0.55, eye[2], K.S(20)), G(gl, 0.9)); ring.material.side = T.DoubleSide; ring.rotation.x = Math.PI / 2; ring.position.set(eye[0], y, eye[1]); g.add(ring); const pupil = new T.Mesh(new T.CircleGeometry(eye[2] * 0.4, K.S(14)), M(0x0b0e1c, { side: T.DoubleSide })); pupil.rotation.x = Math.PI / 2; pupil.position.set(eye[0], y * 1.2, eye[1]); g.add(pupil); }
    void tailStreamer; return g;
  };
  const fore = [[0, 1.2], [2.6, 3.4], [6.2, 4.8], [9.6, 4.6], [11.8, 2.6], [12.1, 0.4], [10.4, -1.6], [7.2, -2.6], [3.6, -2.4], [0.4, -1.0]];
  const foreV = [[[0, 0, 0.6], [4, 0, 3.2], [9.2, 0, 4.2]], [[0, 0, 0.2], [5.2, 0, 1.6], [11.4, 0, 1.6]], [[0, 0, -0.2], [5.4, 0, -0.6], [10.6, 0, -1.2]], [[0, 0, -0.6], [3.8, 0, -1.8], [7.4, 0, -2.4]]];
  const foreS = [[8.4, 3.0, 0.22], [10.2, 0.9, 0.18], [6.6, -1.6, 0.16], [9.4, -0.6, 0.12], [7.6, 3.9, 0.14], [11.2, 2.1, 0.12], [5.0, 2.6, 0.1]];
  const hind = [[0, 0.2], [3.2, 0.6], [6.4, -0.6], [7.4, -2.8], [6.6, -5.0], [5.8, -8.4], [6.6, -11.6], [5.2, -12.0], [4.0, -8.6], [2.4, -4.6], [0.2, -1.6]];
  const hindV = [[[0, 0, -0.2], [3.4, 0, -1.6], [6.4, 0, -3.0]], [[0, 0, -0.6], [3.6, 0, -4.4], [5.6, 0, -10.8]]];
  const hindS = [[5.6, -2.6, 0.18], [4.8, -6.2, 0.14], [6.0, -10.6, 0.2]];
  const wings = [];
  for (const s of [-1, 1]) {
    const pf = new T.Group(); pf.position.set(s * 1.3, 0.55, 0.6); const wf = wing(fore, foreV, foreS, [7.0, 1.4, 1.15]); wf.scale.x = s; pf.add(wf); bd.add(pf); wings.push([pf, s, 0]);
    const ph = new T.Group(); ph.position.set(s * 1.1, 0.2, -0.9); const wh = wing(hind, hindV, hindS, null, 1); wh.scale.x = s; ph.add(wh); bd.add(ph); wings.push([ph, s, 0.45]);
  }
  /* 6 jointed legs, tucked */
  const legs = [];
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const z = 1.2 - i * 1.1, lg = new T.Group(); lg.position.set(s * 0.8, -0.8, z); lg.add(tube([[0, 0, 0], [s * 1.3, -0.9, 0.3], [s * 1.6, -2.4, 0.9 - i * 0.4], [s * 1.5, -3.2, 1.3 - i * 0.6]], (t) => 0.22 - t * 0.15, M(L.c1), 14, 6)); bd.add(lg); legs.push(lg); }
  /* starfall motes around it */
  const motes = new T.Group(); for (let i = 0; i < 14; i++) { const a = i * 2.39, r = 4 + (i % 5) * 1.6; motes.add(at(new T.Mesh(new T.OctahedronGeometry(0.18 + (i % 3) * 0.08), G(0xffffff, 1)), Math.cos(a) * r, (i % 7) - 3, Math.sin(a) * r)); } bd.add(motes);
  const keep = new Set([ab, motes, ...wings.map((w) => w[0]), ...legs]);
  for (const w of wings) merge(T, w[0]); for (const l of legs) merge(T, l); merge(T, ab); merge(T, bd, keep);
  root.lgTagY = 12;
  root.lgAnim = (t) => {
    bd.position.y = 6.5 + Math.sin(t * 1.5) * 0.45; bd.rotation.x = Math.sin(t * 1.5 + 0.8) * 0.05;
    for (const [w, s, lag] of wings) w.rotation.z = s * (Math.sin(t * 3.1 - lag) * 0.5 + 0.12);
    ab.rotation.x = Math.sin(t * 1.5) * 0.06; ab.rotation.y = Math.sin(t * 0.9) * 0.08;
    legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 2 + i) * 0.12; });
    motes.rotation.y = t * 0.25;
  };
  return { root, lgAnim: root.lgAnim, lgParts: { wings: [], legs: [], seg: [], tail: [] } };
}

/* ---- Gajumaru, the Thousand-Root Stag: living wood antlers, moss mane, hanging roots. ~7 m at the shoulder. */
function stag(K, L) {
  const { T, M, G, tube, ell, spike, at, rgb, mix, shade } = K;
  const root = new T.Group(), bd = new T.Group(); root.add(bd);
  const c1 = rgb(L.c1), c2 = rgb(L.c2), gl = L.glow, bark = rgb(0x5a4630);
  const VC = M(0, { vc: true }), GL = G(gl), HOOF = M(0x1e1a14), ANT = M(0x8f7a58);
  const hide = (t, s) => mix(mix(shade(bark, 0.9), c1, 0.55), mix(c2, rgb(0xd8e6b0), 0.4), clamp(-s * 0.7, 0, 1) * 0.55 + (Math.sin(t * 40) > 0.7 ? 0.05 : 0));
  /* torso along the spine: rump -> chest */
  const tor = new T.Mesh(K.tubeGeo([[0, 6.0, -4.4], [0, 6.2, -2.0], [0, 6.0, 0.6], [0, 6.5, 3.0], [0, 7.0, 4.0]], (t) => [1.3, 1.85, 1.75, 2.05, 1.5][Math.min(4, Math.floor(t * 4.999))] * 0.6 + lerpArr([1.3, 1.85, 1.75, 2.05, 1.5], t) * 0.4, 26, 16, { sx: 0.82, color: hide }), VC);
  bd.add(tor);
  /* neck + head */
  const hd = new T.Group(); hd.position.set(0, 7.2, 3.6); bd.add(hd);
  hd.add(new T.Mesh(K.tubeGeo([[0, -0.2, 0], [0, 1.4, 1.2], [0, 2.8, 2.0]], [1.25, 0.8], 14, 12, { sx: 0.85, color: hide }), VC));
  const head = new T.Group(); head.position.set(0, 3.0, 2.2); hd.add(head);
  head.add(new T.Mesh(K.tubeGeo([[0, 0.2, -0.6], [0, 0.1, 0.6], [0, -0.45, 2.1]], (t) => lerp(0.85, 0.38, smooth(t)), 14, 12, { sx: 0.82, sy: 0.9, color: hide }), VC));
  head.add(at(ell(0.32, 0.26, 0.3, M(0x1a1612)), 0, -0.45, 2.25));
  for (const s of [-1, 1]) {
    head.add(at(ell(0.17, 0.2, 0.17, GL), s * 0.58, 0.3, 0.55)); /* eyes */
    const ear = spike([s * 0.6, 0.55, -0.3], [s * 1.7, 0.9, -0.8], 0.32, M(L.c1), 6); ear.scale.z = 0.45; head.add(ear);
  }
  /* antlers: branching living wood with glowing buds and leaf clusters */
  const leaves = M(L.c2);
  const branch = (p, d, len, r, depth, side) => {
    const q = [p[0] + d[0] * len, p[1] + d[1] * len, p[2] + d[2] * len], mid = [lerp(p[0], q[0], 0.5) + side * 0.15 * len, lerp(p[1], q[1], 0.5) + 0.1 * len, lerp(p[2], q[2], 0.5)];
    head.add(tube([p, mid, q], [r, r * 0.55], ANT, depth > 1 ? 6 : 3, depth > 1 ? 6 : 4));
    if (depth <= 0) { head.add(at(ell(0.2, 0.2, 0.2, GL, 6, 4), ...q)); if (side * q[0] > 0) head.add(at(ell(0.42, 0.14, 0.32, leaves, 6, 4), q[0], q[1] - 0.3, q[2])); return; }
    const kids = depth === 3 ? [[0.25, 0.95, -0.25], [0.85, 0.5, 0.15], [0.35, 0.6, 0.75]] : [[0.4, 0.9, -0.2], [0.75, 0.55, 0.35]];
    for (const k of kids) { const dd = [d[0] * 0.4 + side * k[0] * 0.8, d[1] * 0.4 + k[1] * 0.8, d[2] * 0.4 + k[2] * 0.8], n = Math.hypot(...dd); branch(q, dd.map((v) => v / n), len * 0.62, r * 0.6, depth - 1, side); }
  };
  for (const s of [-1, 1]) branch([s * 0.42, 0.75, -0.2], [s * 0.45, 0.85, -0.3].map((v, i, a) => v / Math.hypot(...a)), 2.4, 0.26, 3, s);
  /* moss mane along the neck and spine */
  for (let i = 0; i < 22; i++) { const t = i / 21, z = lerp(-3.6, 5.0, t), y = t < 0.8 ? 7.7 + Math.sin(t * 3) * 0.5 : 8.2 + (t - 0.8) * 9; bd.add(spike([0, y - 0.3, z], [((i % 3) - 1) * 0.3, y + 0.8 + (i % 2) * 0.4, z - 0.5], 0.36, leaves, 5)); }
  /* legs: jointed, slender cannons, dark hooves */
  const legs = [];
  const leg = (x, z, front) => {
    const g = new T.Group(); g.position.set(x, 5.6, z); bd.add(g);
    const pts = front ? [[0, 0.3, 0], [0, -1.8, -0.15], [0, -3.4, 0.15], [0, -5.0, 0.05], [0, -5.35, 0.12]] : [[0, 0.4, 0], [0, -1.6, 0.6], [0, -2.9, -0.55], [0, -4.9, -0.15], [0, -5.3, -0.05]];
    g.add(new T.Mesh(K.tubeGeo(pts, (t) => (t < 0.3 ? lerp(0.62, 0.38, t / 0.3) : lerp(0.3, 0.2, (t - 0.3) / 0.7)) * (1 + 0.15 * Math.exp(-Math.pow((t - 0.5) * 9, 2))), 22, 10, { color: hide }), VC));
    const hoof = K.lathe([[0, 0], [0.32, 0], [0.28, 0.38], [0.2, 0.5], [0, 0.5]], HOOF, 10); hoof.position.set(0, -5.6, pts[4][2]); g.add(hoof); legs.push(g);
  };
  leg(-1.05, 2.8, true); leg(1.05, 2.8, true); leg(-1.0, -3.3, false); leg(1.0, -3.3, false);
  /* hanging roots under the belly and roots wrapping the legs */
  for (let i = 0; i < 10; i++) { const z = lerp(-2.8, 2.2, i / 9), x = ((i % 3) - 1) * 0.6; bd.add(tube([[x, 4.6, z], [x * 1.6 + 0.3, 3.2, z + 0.3], [x * 1.2 - 0.2, 1.6 - (i % 3) * 0.4, z - 0.2]], [0.12, 0.03], M(0x3a2c1c), 8, 5)); }
  bd.add(tube([[0, 6.6, -4.4], [0, 6.2, -5.3], [0, 5.4, -5.6]], [0.45, 0.1], leaves, 8, 8));
  /* spore motes */
  const motes = new T.Group(); for (let i = 0; i < 12; i++) { const a = i * 2.2; motes.add(at(ell(0.16, 0.16, 0.16, G(0xeaffc0, 1), 6, 5), Math.cos(a) * (3 + (i % 3)), 3 + (i % 5) * 1.3, Math.sin(a) * (4 + (i % 4)))); } root.add(motes);
  merge(T, head); merge(T, hd, new Set([head])); for (const l of legs) merge(T, l); merge(T, bd, new Set([hd, ...legs]));
  root.lgTagY = 15;
  root.lgAnim = (t) => {
    bd.position.y = Math.sin(t * 1.2) * 0.06; bd.scale.set(1, 1 + Math.sin(t * 1.2) * 0.012, 1);
    hd.rotation.x = Math.sin(t * 0.7) * 0.06; hd.rotation.y = Math.sin(t * 0.45) * 0.12; head.rotation.x = Math.sin(t * 0.7 + 1) * 0.05;
    legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 0.9 + i * 1.7) * 0.03; });
    motes.rotation.y = t * 0.2; motes.position.y = Math.sin(t) * 0.3;
  };
  return { root, lgAnim: root.lgAnim };
}
function lerpArr(a, t) { const x = clamp(t, 0, 1) * (a.length - 1), i = Math.min(a.length - 2, Math.floor(x)), f = x - i; return lerp(a[i], a[i + 1], smooth(f)); }
function mixHex(a, b, t) { const A = [(a >> 16) & 255, (a >> 8) & 255, a & 255], B = [(b >> 16) & 255, (b >> 8) & 255, b & 255]; return (Math.round(lerp(A[0], B[0], t)) << 16) | (Math.round(lerp(A[1], B[1], t)) << 8) | Math.round(lerp(A[2], B[2], t)); }

/* ---- Raikaku, the Storm-Horned Serpent: coiled, head raised, branching storm horns. ~34 m long. */
function serpent(K, L) {
  const { T, M, G, tube, ell, spike, at, rgb, mix, shade } = K;
  const root = new T.Group(), bd = new T.Group(); root.add(bd);
  const c1 = rgb(L.c1), c2 = rgb(L.c2), gl = L.glow, VC = M(0, { vc: true }), GL = G(gl), STORM = G(0x9fe8ff, 0.8);
  const path = [[-1.5, 0.7, -17], [4.5, 1.0, -12.5], [-3.5, 1.4, -7.0], [3.2, 1.8, -1.5], [-1.2, 2.6, 2.8], [0, 5.2, 5.2], [0, 8.4, 6.0], [0, 10.0, 6.6]];
  const radius = (t) => (t < 0.08 ? lerp(0.15, 0.7, t / 0.08) : t < 0.55 ? lerp(0.7, 1.75, smooth((t - 0.08) / 0.47)) : lerp(1.75, 1.35, (t - 0.55) / 0.45));
  const scales = (t, s) => { const belly = clamp(-s, 0, 1), ring = Math.sin(t * 160) > 0.55 ? 0.82 : 1; return shade(mix(mix(c1, shade(c2, 0.55), 0.25), mix(c2, rgb(0xe8fbff), 0.35), belly * 0.85), ring); };
  bd.add(new T.Mesh(K.tubeGeo(path, radius, 90, 14, { color: scales }), VC));
  /* lightning crest along the back */
  const cv = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p)), false, "centripetal");
  for (let i = 0; i < 26; i++) { const t = 0.12 + (i / 25) * 0.8, p = cv.getPointAt(t), r = radius(t), h = 0.8 + Math.sin(i * 1.3) * 0.3 + r * 0.5; bd.add(spike([p.x, p.y + r * 0.8, p.z], [p.x, p.y + r + h, p.z - 0.6], 0.2 + r * 0.12, i % 2 ? STORM : GL, 4)); }
  /* head: skull, lower jaw (opens), fangs, eyes, storm horns, barbels */
  const head = new T.Group(); head.position.set(0, 10.0, 6.6); bd.add(head);
  const skin = (t, s) => mix(shade(c1, 1.3), c2, clamp(-s, 0, 1) * 0.6);
  head.add(new T.Mesh(K.tubeGeo([[0, 0.2, -0.8], [0, 0.35, 1.2], [0, 0.0, 3.6]], (t) => lerp(1.35, 0.42, smooth(t)), 14, 14, { sx: 1.0, sy: 0.62, color: skin }), VC));
  for (const s of [-1, 1]) { const brow = spike([s * 0.75, 0.75, 0.6], [s * 1.0, 0.95, 2.0], 0.32, M(L.c1), 5); head.add(brow); head.add(at(ell(0.3, 0.2, 0.36, GL), s * 0.82, 0.55, 1.5)); }
  const jaw = new T.Group(); jaw.position.set(0, -0.35, -0.3); head.add(jaw);
  jaw.add(new T.Mesh(K.tubeGeo([[0, 0, 0], [0, -0.25, 1.6], [0, -0.1, 3.3]], (t) => lerp(1.0, 0.3, smooth(t)), 12, 12, { sy: 0.45, color: (t, s) => mix(c2, rgb(0xe8fbff), 0.4 + clamp(-s, 0, 1) * 0.3) }), VC));
  const FANG = M(0xf2f4ff);
  for (const s of [-1, 1]) { head.add(spike([s * 0.45, -0.1, 3.0], [s * 0.42, -0.95, 3.15], 0.12, FANG, 5)); head.add(spike([s * 0.7, -0.05, 2.2], [s * 0.66, -0.6, 2.3], 0.08, FANG, 4)); jaw.add(spike([s * 0.35, 0, 2.6], [s * 0.33, 0.55, 2.65], 0.09, FANG, 4)); }
  const HORN = M(0x2a3242);
  for (const s of [-1, 1]) {
    const h0 = [s * 0.65, 0.7, -0.5], h1 = [s * 1.6, 2.0, -1.8], h2 = [s * 2.2, 3.6, -2.6], h3 = [s * 2.0, 5.0, -2.2];
    head.add(tube([h0, h1, h2, h3], [0.32, 0.06], HORN, 16, 8)); head.add(at(ell(0.16, 0.16, 0.16, GL), ...h3));
    const b0 = [s * 1.5, 1.85, -1.7], b1 = [s * 2.7, 2.4, -1.4], b2 = [s * 3.3, 3.2, -0.6]; head.add(tube([b0, b1, b2], [0.2, 0.05], HORN, 10, 6)); head.add(at(ell(0.13, 0.13, 0.13, GL), ...b2));
    const c0 = [s * 2.0, 3.2, -2.4], c1b = [s * 2.9, 4.2, -3.4]; head.add(tube([c0, c1b], [0.14, 0.04], HORN, 6, 5)); head.add(at(ell(0.1, 0.1, 0.1, GL), ...c1b));
    head.add(tube([[s * 0.4, -0.15, 3.2], [s * 1.4, -0.6, 2.4], [s * 2.6, -1.6, 0.4], [s * 3.2, -3.0, -1.6]], [0.08, 0.02], STORM, 16, 4));
  }
  for (let i = 0; i < 9; i++) head.add(spike([((i % 3) - 1) * 0.4, 0.6, -0.6 - i * 0.25], [((i % 3) - 1) * 0.6, 1.6 + (i % 2) * 0.4, -1.8 - i * 0.35], 0.16, M(L.c2), 4));
  merge(T, jaw); merge(T, head, new Set([jaw]));
  /* body bend: bake the body into bd space and sway it by vertex offsets (head end stays rigid) */
  merge(T, bd, new Set([head]));
  const wave = []; for (const m of bd.children) { if (m === head || !m.isMesh) continue; const p = m.geometry.attributes.position; wave.push({ m, base: Float32Array.from(p.array) }); }
  root.lgTagY = 15;
  let last = -1;
  root.lgAnim = (t) => {
    if (Math.abs(t - last) < 1 / 40) return; last = t;
    for (const w of wave) { const p = w.m.geometry.attributes.position, a = p.array, b = w.base; for (let i = 0; i < a.length; i += 3) { const z = b[i + 2], k = clamp((3 - z) / 8, 0, 1); a[i] = b[i] + Math.sin(z * 0.38 - t * 1.8) * 0.9 * k; a[i + 1] = b[i + 1] + Math.sin(z * 0.3 - t * 1.8) * 0.18 * k; } p.needsUpdate = true; }
    head.rotation.y = Math.sin(t * 0.6) * 0.16; head.rotation.x = Math.sin(t * 0.9) * 0.05; head.position.y = 10.0 + Math.sin(t * 1.1) * 0.25;
    jaw.rotation.x = 0.12 + Math.max(0, Math.sin(t * 0.8)) * 0.22;
  };
  return { root, lgAnim: root.lgAnim };
}

/* ---- Shinkiro, the Mirage Scorpion: glass-crystal back, amber bands, tail arched over. ~16 m. */
function scorpion(K, L) {
  const { T, M, G, tube, ell, spike, at, rgb, mix, shade } = K;
  const root = new T.Group(), bd = new T.Group(); bd.position.y = 0.2; root.add(bd);
  const c1 = rgb(L.c1), c2 = rgb(L.c2), gl = L.glow, VC = M(0, { vc: true }), GL = G(gl), GLASS = G(0xffe2a0, 0.55), DARK = M(mixHex(L.c1, 0x000000, 0.4));
  const shell = (t, s) => mix(shade(c1, 0.85), c2, clamp(-s * 0.9 + 0.1, 0, 1) * 0.55 + (s > 0.85 ? 0.08 : 0));
  /* cephalothorax */
  bd.add(new T.Mesh(K.tubeGeo([[0, 2.5, 0.6], [0, 2.75, 2.4], [0, 2.5, 4.4]], (t) => [1.9, 2.3, 1.4][Math.round(t * 2)] * 0 + lerpArr([1.9, 2.35, 1.3], t), 14, 16, { sy: 0.42, color: shell }), VC));
  for (const s of [-1, 1]) { bd.add(at(ell(0.28, 0.28, 0.28, GL), s * 0.35, 3.45, 3.0)); for (let i = 0; i < 3; i++) bd.add(at(ell(0.14, 0.14, 0.14, GL), s * (1.0 + i * 0.25), 3.05 - i * 0.06, 4.0 - i * 0.25)); }
  bd.add(tube([[0, 3.3, 1.0], [0, 3.55, 2.6], [0, 3.2, 3.6]], [0.18, 0.08], DARK, 8, 5));
  /* mesosoma: 6 overlapping plates with a keel */
  for (let i = 0; i < 6; i++) { const z = 0.4 - i * 1.15, w = lerp(2.25, 1.7, i / 5); bd.add(new T.Mesh(K.tubeGeo([[0, 2.45, z + 0.75], [0, 2.6, z], [0, 2.45, z - 0.75]], (t) => w * (0.85 + Math.sin(t * Math.PI) * 0.15), 8, 16, { sy: 0.42, color: shell }), VC)); bd.add(spike([0, 3.25, z + 0.4], [0, 3.55, z - 0.5], 0.18, DARK, 4)); if (i % 2 === 0) for (const s of [-1, 1]) { const cr = spike([s * 0.9, 3.1, z], [s * 1.25, 4.0 + (i % 3) * 0.3, z - 0.2], 0.24, GLASS, 4); bd.add(cr); } }
  /* metasoma: 5 tail segments in a chain arching up and forward, glass stinger */
  const tail = new T.Group(); tail.position.set(0, 2.6, -6.2); bd.add(tail);
  let parent = tail; const segs = [];
  for (let i = 0; i < 5; i++) {
    const s = new T.Group(); s.position.set(0, 0, i === 0 ? 0 : -1.75); s.rotation.x = i === 0 ? 0.55 : 0.42; parent.add(s);
    const r = lerp(0.78, 0.55, i / 4); s.add(new T.Mesh(K.tubeGeo([[0, 0, 0.1], [0, 0.08, -0.85], [0, 0, -1.75]], (t) => r * (0.85 + Math.sin(t * Math.PI) * 0.22), 8, 12, { color: shell }), VC));
    s.add(spike([0, r * 0.8, -0.4], [0, r * 1.5, -1.2], 0.14, DARK, 4)); segs.push(s); parent = s;
  }
  const sting = new T.Group(); sting.position.set(0, 0, -1.8); sting.rotation.x = 0.6; parent.add(sting);
  sting.add(at(ell(0.75, 0.62, 0.95, GLASS), 0, 0, -0.7)); sting.add(tube([[0, 0, -1.4], [0, -0.3, -2.3], [0, -1.1, -2.7], [0, -1.8, -2.4]], [0.3, 0.02], GL, 12, 8));
  /* pincers */
  const claws = [];
  for (const s of [-1, 1]) {
    bd.add(tube([[s * 1.4, 2.4, 3.6], [s * 3.0, 3.0, 4.6], [s * 3.6, 2.8, 6.4]], [0.55, 0.42], VC.clone ? M(L.c1) : M(L.c1), 12, 10));
    const cl = new T.Group(); cl.position.set(s * 3.6, 2.8, 6.6); bd.add(cl);
    cl.add(new T.Mesh(K.tubeGeo([[0, 0, -0.3], [0, 0.1, 0.8], [0, 0, 1.8]], (t) => lerp(0.75, 0.6, t) * (1 + Math.sin(t * Math.PI) * 0.25), 10, 14, { sx: 0.85, sy: 0.7, color: shell }), VC));
    cl.add(tube([[s * 0.25, 0.05, 1.7], [s * 0.55, 0.1, 2.8], [s * 0.3, 0.05, 3.8]], [0.36, 0.04], M(L.c1), 12, 8));
    const mv = new T.Group(); mv.position.set(-s * 0.25, 0, 1.6); cl.add(mv); mv.add(tube([[0, 0, 0], [-s * 0.35, 0.05, 1.1], [-s * 0.05, 0.05, 2.1]], [0.3, 0.04], M(L.c1), 12, 8)); claws.push([mv, s]);
    for (let i = 0; i < 4; i++) mv.add(spike([-s * (0.12 + i * 0.05), 0, 0.4 + i * 0.4], [s * 0.2, 0, 0.5 + i * 0.4], 0.06, GLASS, 3));
  }
  /* 8 legs, 3 joints each */
  const legs = [];
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const z = 2.3 - i * 1.1, sp = (i - 1.5) * 0.9, lg = new T.Group(); lg.position.set(s * 1.4, 2.2, z); bd.add(lg); lg.add(new T.Mesh(K.tubeGeo([[0, 0, 0], [s * 1.9, 1.5, sp * 0.4], [s * 3.4, 0.7, sp * 0.8], [s * 4.1, -2.2, sp * 1.2]], (t) => lerp(0.36, 0.1, t) * (1 + 0.25 * Math.exp(-Math.pow((t - 0.35) * 10, 2))), 12, 6, { color: shell }), VC)); legs.push(lg); }
  for (const l of legs) merge(T, l); for (const [mv] of claws) merge(T, mv); merge(T, sting); for (const s of segs) merge(T, s, new Set([...segs.filter((x) => x !== s), sting]));
  merge(T, bd, new Set([tail, ...legs, ...claws.map((c) => c[0]), ...bd.children.filter((c) => c.isGroup && c !== tail && !legs.includes(c))]));
  for (const c of bd.children) if (c.isGroup && c !== tail && !legs.includes(c)) merge(T, c, new Set(claws.map((x) => x[0])));
  root.lgTagY = 12;
  root.lgAnim = (t) => {
    segs.forEach((s, i) => { s.rotation.x = (i === 0 ? 0.55 : 0.42) + Math.sin(t * 1.4 + i * 0.5) * 0.05; s.rotation.y = Math.sin(t * 0.8 + i * 0.4) * 0.04; });
    for (const [mv, s] of claws) mv.rotation.y = s * (0.15 + Math.max(0, Math.sin(t * 1.3)) * 0.25);
    legs.forEach((l, i) => { l.rotation.z = Math.sin(t * 2 + i * 1.1) * 0.03; });
    bd.position.y = 0.2 + Math.sin(t * 1.6) * 0.05;
  };
  return { root, lgAnim: root.lgAnim };
}

/* ---- Elder Rimefang, the Frozen Maw: frost wolf with an ice-shard ruff. ~6 m at the shoulder. */
function wolf(K, L) {
  const { T, M, G, tube, ell, spike, at, rgb, mix, shade } = K;
  const root = new T.Group(), bd = new T.Group(); root.add(bd);
  const c1 = rgb(L.c1), c2 = rgb(L.c2), gl = L.glow, VC = M(0, { vc: true }), GL = G(gl), ICE = G(0xd8f6ff, 0.45), CLAW = M(0x1f2a36);
  const fur = (t, s) => mix(shade(c2, 0.85), mix(c1, rgb(0xffffff), 0.3), clamp(-s * 0.8 + 0.25, 0, 1));
  bd.add(new T.Mesh(K.tubeGeo([[0, 5.0, -4.0], [0, 5.3, -1.8], [0, 5.25, 0.6], [0, 5.6, 2.4], [0, 6.1, 3.4]], (t) => lerpArr([1.25, 1.45, 1.35, 1.85, 1.55], t), 26, 16, { sx: 0.78, color: fur }), VC));
  const hd = new T.Group(); hd.position.set(0, 6.2, 3.3); bd.add(hd);
  hd.add(new T.Mesh(K.tubeGeo([[0, -0.3, -0.4], [0, 0.6, 0.9], [0, 1.2, 1.8]], [1.45, 1.0], 12, 14, { sx: 0.85, color: fur }), VC));
  const head = new T.Group(); head.position.set(0, 1.4, 2.1); hd.add(head);
  head.add(new T.Mesh(K.tubeGeo([[0, 0.15, -0.9], [0, 0.25, 0.1], [0, 0.0, 0.9]], (t) => lerp(1.0, 0.75, t), 10, 14, { sx: 0.95, sy: 0.85, color: fur }), VC));
  head.add(new T.Mesh(K.tubeGeo([[0, -0.05, 0.6], [0, -0.15, 1.6], [0, -0.3, 2.45]], (t) => lerp(0.62, 0.32, smooth(t)), 10, 12, { sx: 0.9, sy: 0.75, color: fur }), VC));
  head.add(at(ell(0.22, 0.17, 0.18, M(0x10161e)), 0, -0.22, 2.5));
  const jaw = new T.Group(); jaw.position.set(0, -0.45, 0.6); head.add(jaw);
  jaw.add(new T.Mesh(K.tubeGeo([[0, 0, 0], [0, -0.1, 0.9], [0, -0.05, 1.7]], (t) => lerp(0.48, 0.24, t), 8, 10, { sy: 0.45, color: (t, s) => mix(c1, rgb(0xffffff), 0.4) }), VC));
  const FANG = M(0xf4fbff);
  for (const s of [-1, 1]) {
    head.add(at(ell(0.2, 0.13, 0.17, GL), s * 0.5, 0.35, 0.75));
    const ear = spike([s * 0.5, 0.75, -0.3], [s * 0.75, 1.75, -0.65], 0.34, M(L.c2), 5); ear.scale.z = 0.55; head.add(ear);
    head.add(spike([s * 0.25, -0.35, 2.1], [s * 0.24, -0.9, 2.15], 0.08, FANG, 4)); jaw.add(spike([s * 0.2, 0, 1.4], [s * 0.2, 0.45, 1.45], 0.07, FANG, 4));
  }
  /* ice ruff: shards around neck/shoulders, crest along the spine */
  for (let i = 0; i < 34; i++) { const a = -0.3 + (i / 33) * (Math.PI + 0.6), r = 1.5, y = 6.4 + Math.sin(a) * r * 0.9, x = Math.cos(a) * r * 0.95; const p = [x, y, 3.0 + (i % 3) * 0.35], q = [x * 1.75, y + Math.sin(a) * 0.8 + 0.3, 1.8 + (i % 3) * 0.3]; bd.add(spike(p, q, 0.28, i % 4 ? M(mixHex(L.c1, 0xffffff, 0.4)) : ICE, 4)); }
  for (let i = 0; i < 14; i++) { const z = lerp(2.2, -3.6, i / 13), y = 6.4 - (i / 13) * 0.9; bd.add(spike([0, y - 0.2, z], [((i % 2) - 0.5) * 0.4, y + 1.1 - (i / 13) * 0.5, z - 0.7], 0.26, i % 3 ? ICE : GL, 4)); }
  /* legs: digitigrade, paws + claws */
  const legs = [];
  const leg = (x, z, front) => {
    const g = new T.Group(); g.position.set(x, 5.0, z); bd.add(g);
    const P = front ? [[0, 0.4, 0], [0, -1.6, -0.35], [0, -3.6, 0.1], [0, -4.6, 0.3]] : [[0, 0.3, 0], [0, -1.4, 0.8], [0, -3.1, -0.7], [0, -4.6, -0.3]];
    g.add(new T.Mesh(K.tubeGeo(P, (t) => (t < 0.35 ? lerp(0.68, 0.42, t / 0.35) : lerp(0.36, 0.26, (t - 0.35) / 0.65)), 20, 10, { color: fur }), VC));
    const pz = P[3][2] + 0.25; g.add(at(ell(0.42, 0.24, 0.55, M(mixHex(L.c1, 0xffffff, 0.2))), 0, -4.75, pz));
    for (let k = -1; k <= 1; k++) g.add(spike([k * 0.2, -4.8, pz + 0.4], [k * 0.24, -4.98, pz + 0.8], 0.07, CLAW, 4));
    legs.push(g);
  };
  leg(-0.95, 2.2, true); leg(0.95, 2.2, true); leg(-0.9, -3.2, false); leg(0.9, -3.2, false);
  /* bushy tail with frost tips */
  const tail = new T.Group(); tail.position.set(0, 5.3, -4.1); bd.add(tail);
  tail.add(new T.Mesh(K.tubeGeo([[0, 0, 0], [0, -1.1, -1.4], [0, -0.9, -3.2], [0, 0.2, -4.6]], (t) => Math.sin(clamp(t * 1.05, 0, 1) * Math.PI) * 0.75 + 0.18, 18, 12, { color: fur }), VC));
  for (let i = 0; i < 7; i++) tail.add(spike([0, -0.5 + i * 0.1, -2.2 - i * 0.35], [((i % 3) - 1) * 0.5, 0.4 + i * 0.12, -2.8 - i * 0.4], 0.2, ICE, 4));
  /* frost breath motes */
  const motes = new T.Group(); for (let i = 0; i < 10; i++) motes.add(at(new T.Mesh(new T.OctahedronGeometry(0.14 + (i % 3) * 0.06), G(0xe8fbff, 1)), ((i % 5) - 2) * 1.8, 1 + (i % 4) * 1.4, ((i % 7) - 3) * 1.5)); root.add(motes);
  merge(T, jaw); merge(T, head, new Set([jaw])); merge(T, hd, new Set([head])); for (const l of legs) merge(T, l); merge(T, tail); merge(T, bd, new Set([hd, tail, ...legs]));
  root.lgTagY = 11;
  root.lgAnim = (t) => {
    bd.scale.set(1, 1 + Math.sin(t * 1.4) * 0.015, 1 + Math.sin(t * 1.4) * 0.01);
    hd.rotation.x = Math.sin(t * 0.8) * 0.05; hd.rotation.y = Math.sin(t * 0.5) * 0.1; jaw.rotation.x = 0.05 + Math.max(0, Math.sin(t * 0.7)) * 0.18;
    tail.rotation.y = Math.sin(t * 1.7) * 0.32; tail.rotation.x = Math.sin(t * 0.9) * 0.08;
    legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 0.9 + i * 1.6) * 0.025; });
    motes.rotation.y = -t * 0.2;
  };
  return { root, lgAnim: root.lgAnim };
}

/* ================================================================== the Hall of Legends (visual) */
/* g: the hall group (local frame: +z = front, door at z = hd). o: { hw, hd, layout, walls, plaque, q, toon } */
export function hall(T, g, o) {
  const K = kit(T, o), { M, G, tube, lathe, cone, boxm, cylm, at, rgb, mix } = K;
  const hw = o.hw, hd = o.hd, LAY = o.layout, low = K.low;
  const STONE = M(0x7a746c), STONE2 = M(0x948d83), STONEd = M(0x5d5852), PLASTER = M(0xe9e1cf), WOOD = M(0x4a3324), WOODd = M(0x2e2018), LACQ = M(0x9a2424), BLACK = M(0x1b1a1f), GOLD = M(0xd7a948, { glow: 0x3a2a08, gi: 0.6 }), WARM = G(0xffc46a, 0.95), WARMd = G(0xffa040, 0.7), NAVY = M(0x1c2a4a), TILEc = rgb(0x2b3654);
  const sec = {}; const S = (k) => (sec[k] || (sec[k] = (() => { const x = new T.Group(); x.name = "lgHall_" + k; g.add(x); return x; })()));
  const add = (k, m, x, y, z, ry) => { m.position.set(x, y, z); if (ry) m.rotation.y = ry; S(k).add(m); return m; };

  /* ---- platform: plinth, body, cap lip, front steps with railings */
  add("base", boxm(hw * 2 + 7.2, 0.5, hd * 2 + 7.2, STONEd), 0, 0.25, 0);
  add("base", boxm(hw * 2 + 6, 1.0, hd * 2 + 6, STONE), 0, 0.9, 0);
  add("base", boxm(hw * 2 + 6.4, 0.22, hd * 2 + 6.4, STONE2), 0, 1.31, 0);
  for (let i = 0; i < 5; i++) add("base", boxm(13 - i * 0.2, 0.3, 1.0 + (4 - i) * 0.9, STONE2), 0, 0.15 + i * 0.28, hd + 3.2 + (4 - i) * 0.45 + 0.9);
  for (const s of [-1, 1]) {
    const x = s * 7.1; add("base", boxm(0.9, 1.6, 6.0, STONE), x, 0.8, hd + 5.4);
    for (const z of [hd + 3.4, hd + 7.8]) { add("trim", cylm(0.16, 0.16, 1.6, LACQ, 8), x, 2.2, z); add("trim", lathe([[0, 0], [0.24, 0.02], [0.28, 0.2], [0.14, 0.42], [0.04, 0.62], [0, 0.66]], GOLD, 10), x, 3.0, z); }
    add("trim", tube([[x, 2.9, hd + 3.4], [x, 2.6, hd + 5.6], [x, 2.2, hd + 7.8]], 0.12, LACQ, 6, 6), 0, 0, 0);
  }
  /* inner floor, the long carpet, veranda boards */
  add("floor", boxm(hw * 2, 0.2, hd * 2, M(0x3a3f52)), 0, 1.3, 0);
  add("floor", boxm(6, 0.06, hd * 2 - 4, M(0x6b1c24)), 0, 1.42, 0); add("floor", boxm(6.6, 0.05, hd * 2 - 3.4, GOLD), 0, 1.4, 0);
  add("floor", boxm(hw * 2 + 4, 0.16, 3.4, WOOD), 0, 1.46, hd + 1.9);

  /* ---- timber frame: posts on stone bases, plaster panels, lattice windows glowing warm, beams */
  const postAt = [];
  const nX = low ? 9 : 13, nZ = low ? 7 : 10;
  for (let i = 0; i < nX; i++) { const x = -hw + (2 * hw * i) / (nX - 1); postAt.push([x, -hd]); postAt.push([x, hd]); }
  for (let i = 1; i < nZ - 1; i++) { const z = -hd + (2 * hd * i) / (nZ - 1); postAt.push([-hw, z]); postAt.push([hw, z]); }
  const doorW = LAY.door.w / 2;
  for (const [x, z] of postAt) {
    add("frame", lathe([[0, 0], [0.95, 0], [0.95, 0.25], [0.75, 0.45], [0.7, 0.55], [0, 0.55]], STONE2, 8), x, 1.4, z);
    add("frame", cylm(0.5, 0.56, 8.2, LACQ, 10), x, 5.95, z);
    for (const y of [2.4, 9.4]) add("trim", cylm(0.6, 0.6, 0.22, BLACK, 8), x, y, z);
    /* bracket set (three stacked blocks + arms) */
    add("brk", boxm(1.4, 0.4, 1.4, WOOD), x, 10.25, z); add("brk", boxm(2.6, 0.35, 0.7, WOODd), x, 10.62, z); add("brk", boxm(0.7, 0.35, 2.6, WOODd), x, 10.62, z); add("brk", boxm(1.2, 0.35, 1.2, WOOD), x, 10.98, z);
  }
  /* front colonnade (unchanged positions) on the veranda */
  for (let i = -3; i <= 3; i++) { if (i === 0) continue; const x = i * 3.6, z = hd + 3; add("frame", lathe([[0, 0], [1.0, 0], [1.0, 0.3], [0.8, 0.5], [0, 0.5]], STONE2, 12), x, 1.4, z); add("frame", cylm(0.62, 0.7, 8.9, LACQ, 14), x, 6.3, z); add("trim", cylm(0.74, 0.74, 0.25, GOLD, 14), x, 2.3, z); add("trim", cylm(0.7, 0.7, 0.25, GOLD, 14), x, 10.0, z); add("brk", boxm(1.6, 0.45, 1.6, WOOD), x, 10.9, z); add("brk", boxm(3.0, 0.38, 0.8, WOODd), x, 11.3, z); }
  add("frame", boxm(hw * 2 + 5, 0.6, 1.2, WOOD), 0, 11.2, hd + 3);
  /* walls between posts (same planes as the colliders), with a dark wainscot and a glowing lattice band */
  for (const w of o.walls) {
    const alongX = w.hw > w.hd, len = (alongX ? w.hw : w.hd) * 2, cxw = w.lx, czw = w.lz;
    const pan = (h, y, mat, th) => add("wall", alongX ? boxm(len, h, th) : boxm(th, h, len), cxw, y, czw).material = mat;
    pan(1.3, 2.05, WOODd, 0.9); pan(3.8, 4.6, PLASTER, 0.7);
    const lat = boxm(alongX ? len : 0.6, 1.9, alongX ? 0.6 : len, WARMd); add("glow", lat, cxw, 7.6, czw);
    pan(1.0, 9.1, PLASTER, 0.7);
    for (const y of [2.75, 6.55, 8.65, 9.75]) pan(0.32, y, WOOD, 0.95);
    /* lattice slats over the glow */
    const n = Math.max(2, Math.round(len / (low ? 1.4 : 0.8)));
    for (let i = 0; i < n; i++) { const t = -len / 2 + (i + 0.5) * (len / n); add("lat", alongX ? boxm(0.14, 1.9, 0.75, WOODd) : boxm(0.75, 1.9, 0.14, WOODd), alongX ? cxw + t : cxw, 7.6, alongX ? czw : czw + t); }
    add("lat", alongX ? boxm(len, 0.12, 0.75, WOODd) : boxm(0.75, 0.12, len, WOODd), cxw, 7.6, czw);
  }
  /* door frame and the glow of the interior through the door */
  add("frame", boxm(LAY.door.w + 1.4, 0.8, 1.3, WOOD), 0, 8.0, hd); for (const s of [-1, 1]) add("frame", boxm(0.7, 6.6, 1.3, LACQ), s * (doorW + 0.35), 4.7, hd);
  add("glow", boxm(LAY.door.w - 0.4, 6.2, 0.2, WARMd), 0, 4.6, -hd + 1.25);

  /* ---- roofs: curved hip roofs with corrugated tile rows, upturned corners, fascia, hip ridges, onigawara */
  const TILE = M(0, { vc: true });
  const roof = (k, W, D, yE, rise, up, ny, yRidge) => {
    const rw = Math.max(0.5, (W - D) / 2), grp = S(k), tilesN = low ? 0.5 : 1;
    const side = (sx, sz, along) => {
      const nu = 2 * Math.round(((along ? W : D) * 0.55 * tilesN + 6) / 2), nv = ny, pos = [], col = [], idx = [];
      for (let iv = 0; iv <= nv; iv++) for (let iu = 0; iu <= nu; iu++) {
        const u = (iu / nu) * 2 - 1, v = iv / nv;
        const ex = along ? u * W / 2 : sx * W / 2, ez = along ? sz * D / 2 : u * D / 2;
        const rx = along ? u * rw : sx * rw, rz = along ? 0 : 0;
        const fl = Math.pow(Math.abs(u), 5) * (1 - v) * 1.4;
        let x = lerp(ex, rx, v), z = lerp(ez, rz, v);
        if (along) z += sz * fl * 0.6; else x += sx * fl * 0.6;
        const curve = Math.pow(v, 1.7), corner = Math.pow(Math.abs(u), 4) * Math.pow(1 - v, 2.2) * up;
        const rib = Math.abs(Math.sin(iu * Math.PI / 2)) * 0.14;
        const y = yE + (yRidge - yE) * curve + corner + rib;
        pos.push(x, y, z); const c = mix(TILEc, [0.25, 0.3, 0.42], (iu % 2) * 0.3 + (iv % 3 === 0 ? 0.12 : 0)); col.push(...c);
      }
      const rwN = nu + 1; for (let iv = 0; iv < nv; iv++) for (let iu = 0; iu < nu; iu++) { const a = iv * rwN + iu, b = a + rwN; idx.push(a, a + 1, b, b, a + 1, b + 1); }
      const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); geo.setAttribute("color", new T.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals();
      const m = new T.Mesh(geo, TILE); m.material.side = T.DoubleSide; grp.add(m);
      /* fascia along the eave: dark board + gold edge, following the curve */
      const ep = []; for (let iu = 0; iu <= 24; iu++) { const u = (iu / 24) * 2 - 1, fl = Math.pow(Math.abs(u), 5) * 1.4; const ex = along ? u * W / 2 : sx * (W / 2 + fl * 0.6), ez = along ? sz * (D / 2 + fl * 0.6) : u * D / 2; ep.push([ex, yE - 0.25 + Math.pow(Math.abs(u), 4) * up, ez]); }
      grp.add(tube(ep, 0.36, WOODd, 28, 5, { sy: 1.4 })); grp.add(tube(ep.map((p) => [p[0], p[1] - 0.45, p[2]]), 0.1, GOLD, 28, 3));
    };
    side(0, 1, true); side(0, -1, true); side(1, 0, false); side(-1, 0, false);
    /* hip ridges from each corner to the ridge ends, with upturned end tiles */
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const pts = []; for (let i = 0; i <= 8; i++) { const v = i / 8, x = lerp(sx * (W / 2 + 0.84), sx * rw, v), z = lerp(sz * (D / 2 + 0.84), 0, v), y = yE + (yRidge - yE) * Math.pow(v, 1.7) + Math.pow(1 - v, 2.2) * up + 0.35; pts.push([x, y, z]); }
      grp.add(tube(pts, 0.42, M(0x1d2438), 12, 6)); const e = pts[0];
      grp.add(at(tube([[e[0], e[1], e[2]], [e[0] + sx * 0.6, e[1] + 0.7, e[2] + sz * 0.6], [e[0] + sx * 0.3, e[1] + 1.4, e[2] + sz * 0.3]], [0.4, 0.12], GOLD, 10, 6), 0, 0, 0));
    }
    /* main ridge with gold flame crests at both ends */
    grp.add(at(new T.Mesh(new T.CylinderGeometry(0.55, 0.55, rw * 2 + 1.2, K.S(10)), M(0x1d2438)), 0, yRidge + 0.4, 0, 0, 0, Math.PI / 2));
    for (const s of [-1, 1]) { const x = s * (rw + 0.6); grp.add(tube([[x, yRidge + 0.4, 0], [x + s * 0.5, yRidge + 1.6, 0], [x - s * 0.2, yRidge + 2.8, 0], [x + s * 0.4, yRidge + 3.6, 0]], [0.55, 0.05], GOLD, 14, 8)); grp.add(at(K.ell(0.3, 0.3, 0.3, G(0xffd98a, 0.8)), x + s * 0.1, yRidge + 2.2, 0)); }
    /* underside (soffit) so the roof reads solid from below, and rafter ends */
    const soff = boxm(W - 2.6, 0.25, D - 2.6, WOODd); soff.position.set(0, yE - 0.2, 0); grp.add(soff);
    const nr = Math.round(W / (low ? 2.4 : 1.4));
    for (let i = 0; i <= nr; i++) { const x = -W / 2 + 1.2 + (i / nr) * (W - 2.4); for (const sz of [-1, 1]) { const r = boxm(0.3, 0.3, 2.4, WOOD); r.position.set(x, yE - 0.5, sz * (D / 2 - 1.3)); grp.add(r); } }
    const nr2 = Math.round(D / (low ? 2.4 : 1.4));
    for (let i = 0; i <= nr2; i++) { const z = -D / 2 + 1.2 + (i / nr2) * (D - 2.4); for (const sx of [-1, 1]) { const r = boxm(2.4, 0.3, 0.3, WOOD); r.position.set(sx * (W / 2 - 1.3), yE - 0.5, z); grp.add(r); } }
  };
  const ny = low ? 6 : 10;
  roof("roofL", hw * 2 + 12, hd * 2 + 14, 11.6, 0, 1.8, ny, 16.8);
  /* upper storey: dark wood walls with glowing lattice and red corner posts, a railing balcony */
  const UW = 30, UD = 22;
  for (const s of [-1, 1]) { add("upper", boxm(UW, 4.4, 0.6, WOODd), 0, 17.0, s * UD / 2); add("upper", boxm(0.6, 4.4, UD, WOODd), s * UW / 2, 17.0, 0); add("glowU", boxm(UW - 3, 1.6, 0.7, WARMd), 0, 17.6, s * UD / 2); add("glowU", boxm(0.7, 1.6, UD - 3, WARMd), s * UW / 2, 17.6, 0); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add("upper", cylm(0.45, 0.45, 4.6, LACQ, 10), sx * UW / 2, 17.0, sz * UD / 2);
  for (let i = 0; i <= (low ? 8 : 14); i++) { const x = -UW / 2 + 1 + i * ((UW - 2) / (low ? 8 : 14)); for (const s of [-1, 1]) add("latU", boxm(0.16, 1.6, 0.8, WOODd), x, 17.6, s * UD / 2); }
  add("upper", boxm(UW + 3, 0.3, UD + 3, WOOD), 0, 15.0, 0);
  for (const s of [-1, 1]) { add("upper", boxm(UW + 3, 0.18, 0.18, LACQ), 0, 16.0, s * (UD / 2 + 1.4)); add("upper", boxm(0.18, 0.18, UD + 3, LACQ), s * (UW / 2 + 1.4), 16.0, 0); }
  roof("roofU", UW + 10, UD + 10, 19.6, 0, 1.6, ny, 25.2);
  /* front bow gable over the entrance: cusped bargeboard, dark face with a gold sun crest */
  { const pts = []; for (let i = 0; i <= 16; i++) { const u = (i / 16) * 2 - 1, y = 12.2 + (1 - Math.pow(Math.abs(u), 1.6)) * 3.0 + Math.pow(Math.abs(u), 6) * 0.9; pts.push([u * 8.5, y, hd + 7.25 - Math.abs(u) * 0.6]); }
    S("gable").add(tube(pts, 0.42, WOODd, 40, 8)); S("gable").add(tube(pts.map((p) => [p[0], p[1] + 0.5, p[2] + 0.12]), 0.16, GOLD, 40, 5));
    const sh = new T.Shape(); sh.moveTo(-8.2, 12.2); for (const p of pts) sh.lineTo(p[0], p[1] - 0.3); sh.lineTo(8.2, 12.2); sh.closePath();
    const face = new T.Mesh(new T.ShapeGeometry(sh, 8), M(0x22283e, { side: T.DoubleSide })); face.position.z = hd + 7.0; S("gable").add(face);
    const sun = at(new T.Mesh(new T.CircleGeometry(1.1, K.S(20)), GOLD), 0, 13.7, hd + 7.06); S("gable").add(sun);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, r = i % 2 ? 1.7 : 2.1; const ray = K.spike([Math.cos(a) * 1.15, 13.7 + Math.sin(a) * 1.15, hd + 7.05], [Math.cos(a) * r, 13.7 + Math.sin(a) * r * 0.85, hd + 7.05], 0.16, GOLD, 4); ray.scale.z = 0.3; S("gable").add(ray); }
    /* gable roof wings over the bow */
    for (const s of [-1, 1]) { const g2 = boxm(8.8, 0.35, 5.6, M(0x232c46)); g2.position.set(s * 4.3, 13.6, hd + 4.8); g2.rotation.z = -s * 0.34; S("gable").add(g2); }
    for (const s of [-1, 1]) { S("gable").add(at(cylm(0.5, 0.56, 10.4, LACQ, 12), s * 7.4, 6.9, hd + 6.6)); S("gable").add(at(K.lathe([[0, 0], [1.0, 0], [1.0, 0.3], [0.8, 0.5], [0, 0.5]], STONE2, 12), s * 7.4, 1.3, hd + 6.6)); }
    S("gable").add(at(boxm(16, 0.8, 1.0, WOOD), 0, 12.0, hd + 6.6));
  }
  /* the plaque (texture supplied by legacy_world) */
  if (o.plaque) { const pl = new T.Mesh(new T.PlaneGeometry(14, 3.2), new T.MeshBasicMaterial({ map: o.plaque })); pl.position.set(0, 8.95, hd + 0.7); pl.userData.keep = 1; g.add(pl); const fr = boxm(14.8, 3.9, 0.2, GOLD); fr.position.set(0, 8.95, hd + 0.6); S("trim").add(fr); }

  /* ---- the Legend Gate: roofed gate on red pillars, out front */
  { const gz = hd + 17, GW = 9;
    for (const s of [-1, 1]) { add("gate", lathe([[0, 0], [1.3, 0], [1.3, 0.5], [1.0, 0.8], [0, 0.8]], STONE, 12), s * GW, 0, gz); add("gate", cylm(0.7, 0.78, 11, LACQ, 14), s * GW, 6.2, gz); add("gate", cylm(0.85, 0.85, 0.35, BLACK, 14), s * GW, 1.6, gz); add("gate", cylm(0.82, 0.82, 0.3, GOLD, 14), s * GW, 11.2, gz); for (const k of [-1, 1]) add("gate", boxm(0.5, 2.4, 1.0, WOOD), s * GW, 1.6, gz + k * 1.0); }
    add("gate", boxm(GW * 2 + 2.4, 0.9, 1.1, LACQ), 0, 9.7, gz); add("gate", boxm(GW * 2 + 1, 0.5, 0.8, BLACK), 0, 10.6, gz);
    add("gate", boxm(3.6, 2.6, 0.4, NAVY), 0, 8.0, gz + 0.2); add("gate", boxm(4.0, 3.0, 0.3, GOLD), 0, 8.0, gz + 0.05);
    for (let i = -2; i <= 2; i++) add("gate", boxm(1.0, 0.8, 1.0, WOOD), i * 4.2, 11.3, gz);
  }
  roof("roofG", 24, 5.5, 11.9, 0, 1.0, low ? 4 : 5, 13.8); for (const c of S("roofG").children) c.position.z += hd + 17;

  /* ---- lanterns (stone toro), banners, statue pedestals, hanging paper lanterns, keeper desk */
  const toro = (x, z, sc) => { const k = "lant", y = 0; const sx = sc || 1;
    add(k, lathe([[0, 0], [0.9, 0], [0.9, 0.3], [0.5, 0.45], [0.35, 0.5], [0, 0.5]].map((p) => [p[0] * sx, p[1] * sx]), STONE, 10), x, y, z);
    add(k, cylm(0.28 * sx, 0.34 * sx, 1.6 * sx, STONE, 10), x, y + 1.3 * sx, z);
    add(k, boxm(1.3 * sx, 0.25 * sx, 1.3 * sx, STONE2), x, y + 2.2 * sx, z);
    add("lglow", boxm(0.9 * sx, 0.8 * sx, 0.9 * sx, WARM), x, y + 2.75 * sx, z);
    for (const a of [0, Math.PI / 2]) { const f = boxm(1.05 * sx, 0.9 * sx, 0.12 * sx, STONE2); f.rotation.y = a; add(k, f, x, y + 2.75 * sx, z); }
    const cap = cone(1.15 * sx, 0.8 * sx, STONEd, 4); cap.rotation.y = Math.PI / 4; add(k, cap, x, y + 3.6 * sx, z);
    add(k, K.ell(0.24 * sx, 0.3 * sx, 0.24 * sx, STONE2, 8, 6), x, y + 4.15 * sx, z);
  };
  for (const [x, z] of [[-7, hd + 6], [7, hd + 6], [-H2(hw), -hd + 3], [H2(hw), -hd + 3], [-H2(hw), hd - 3], [H2(hw), hd - 3]]) toro(x, z, z > hd ? 1.25 : 0.9);
  for (const s of [-1, 1]) toro(s * 12.5, hd + 15, 1.1);
  const banner = (x, z) => { add("ban", cylm(0.1, 0.12, 9, WOODd, 6), x, 4.5, z); add("ban", lathe([[0, 0], [0.22, 0.05], [0.18, 0.3], [0, 0.5]], GOLD, 8), x, 9.0, z); add("ban", boxm(0.08, 0.08, 1.8, WOODd), x, 8.4, z + 0.9);
    const cloth = new T.PlaneGeometry(1.7, 6.2, 4, 12); const P = cloth.attributes.position; for (let i = 0; i < P.count; i++) P.setX(i, P.getX(i) + Math.sin(P.getY(i) * 0.9) * 0.18); cloth.rotateY(Math.PI / 2); cloth.computeVertexNormals();
    const c = new T.Mesh(cloth, M(0x1c2a4a, { side: T.DoubleSide })); add("ban", c, x + 0.05, 5.2, z + 0.95);
    const tr = new T.Mesh(new T.PlaneGeometry(1.95, 6.5), M(0xd7a948, { side: T.DoubleSide })); tr.rotation.y = Math.PI / 2; add("ban", tr, x + 0.01, 5.2, z + 0.95);
    for (const yy of [6.6, 3.8]) { const d = new T.Mesh(new T.CircleGeometry(0.5, K.S(14)), GOLD); d.rotation.y = Math.PI / 2; add("ban", d, x + 0.2, 5.2 + (yy - 5.2), z + 0.95); const d2 = d.clone(); d2.rotation.y = -Math.PI / 2; add("ban", d2, x - 0.1, 5.2 + (yy - 5.2), z + 0.95); } };
  for (const s of [-1, 1]) { banner(s * 9.2, hd + 9); banner(s * 11.6, hd + 9); }
  for (const s of LAY.statues) {
    add("ped", lathe([[0, 0], [2.0, 0], [2.0, 0.35], [1.8, 0.45], [1.8, 0.8], [1.5, 0.95], [1.45, 1.1], [1.7, 1.2], [1.7, 1.35], [0, 1.35]], STONE2, 8), s.lx, 1.35, s.lz);
    add("ped", cylm(1.72, 1.72, 0.08, GOLD, 8), s.lx, 2.45, s.lz); add("lglow", cylm(1.9, 1.9, 0.06, WARMd, 16), s.lx, 1.38, s.lz);
  }
  if (!low) for (let i = 0; i < 8; i++) { const x = (i % 2 ? 1 : -1) * 5, z = -hd + 6 + Math.floor(i / 2) * 9; add("hang", cylm(0.03, 0.03, 2.2, BLACK, 4), x, 10.3, z); add("lglow", lathe([[0, -0.7], [0.42, -0.55], [0.55, 0], [0.42, 0.55], [0, 0.7]], WARM, 10), x, 8.4, z); add("hang", cylm(0.3, 0.3, 0.12, BLACK, 8), x, 9.15, z); add("hang", cylm(0.3, 0.3, 0.12, BLACK, 8), x, 7.65, z); }
  add("desk", boxm(3.4, 1.1, 1.4, WOOD), LAY.keeper.lx, 1.95, LAY.keeper.lz - 1.4); add("desk", boxm(3.6, 0.15, 1.6, LACQ), LAY.keeper.lx, 2.55, LAY.keeper.lz - 1.4); add("desk", boxm(0.5, 0.4, 0.5, WARM), LAY.keeper.lx + 1.2, 2.82, LAY.keeper.lz - 1.4);
  /* merge each section per material: few draw calls */
  for (const k of Object.keys(sec)) merge(T, sec[k]);
  return g;
}
const H2 = (hw) => hw - 3;

/* ================================================================== character gear */
/* m: a game character ({root, parts, animate}); spec: { c1, c2, glow (hex), kind: "commander"|"worldboss"|"nemesis", weapon, stage, cape, horns } */
export function gear(T, m, spec, o) {
  if (!m || !m.root) return m; const K = kit(T, o), { M, G, tube, lathe, boxm, at, spike } = K; const P = m.parts || {};
  const c1 = spec.c1 != null ? spec.c1 : 0x2a1410, c2 = spec.c2 != null ? spec.c2 : 0xff6a3a, gl = spec.glow != null ? spec.glow : c2;
  const ARM = M(mixHex(c1, 0x8a8f99, 0.25)), ARMd = M(c1), TRIM = M(mixHex(c2, 0xd7a948, 0.5), { glow: mixHex(c2, 0, 0.7), gi: 0.5 }), GL = G(gl), CLOTH = M(mixHex(c1, 0x000000, 0.2), { side: T.DoubleSide }), CLOTH2 = M(mixHex(c2, c1, 0.55), { side: T.DoubleSide });
  const kind = spec.kind || "commander", st = spec.stage | 0, big = kind === "worldboss";
  const gearRoot = []; const put = (parent, obj) => { if (!parent || !obj) return null; parent.add(obj); gearRoot.push(obj); return obj; };
  const torso = P.torso || m.root, head = P.head || null, armL = P.armL && P.armL.sh, armR = P.armR && P.armR.sh, elR = P.armR && P.armR.el, elL = P.armL && P.armL.el, hips = P.hips || null;
  /* pauldrons */
  if (kind !== "nemesis" || st >= 2) for (const [sh, s] of [[armL, -1], [armR, 1]]) { if (!sh) continue; const g = new T.Group(); g.position.set(s * 0.04, 0.03, 0); g.scale.setScalar(big ? 0.8 : 0.7);
    for (let i = 0; i < 3; i++) { const p = lathe([[0, 0], [0.24 - i * 0.03, 0.02], [0.27 - i * 0.03, 0.1], [0.2 - i * 0.03, 0.2], [0, 0.24 - i * 0.04]], i ? ARMd : ARM, 12); p.scale.set(1, 0.9, 1.1); p.position.set(s * (0.05 + i * 0.03), -i * 0.08, 0); p.rotation.z = -s * (0.5 + i * 0.15); g.add(p); }
    g.add(at(K.cylm(0.27, 0.27, 0.03, TRIM, 12), s * 0.06, -0.02, 0, 0, 0, -s * 0.5));
    if (kind !== "nemesis" || st >= 4) g.add(spike([s * 0.1, 0.14, 0], [s * 0.34, 0.38, -0.05], 0.06, TRIM, 5));
    put(sh, g); }
  /* chest plate + glowing crest */
  if (torso && (kind !== "nemesis" || st >= 1)) { const g = new T.Group(); g.position.set(0, 0.24, 0.15); g.scale.set(0.78, 0.72, 0.8);
    const sh = new T.Shape(); sh.moveTo(-0.3, 0.28); sh.quadraticCurveTo(0, 0.36, 0.3, 0.28); sh.lineTo(0.27, -0.1); sh.quadraticCurveTo(0.1, -0.34, 0, -0.38); sh.quadraticCurveTo(-0.1, -0.34, -0.27, -0.1); sh.closePath();
    const plate = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1, curveSegments: K.S(8) }), ARM); g.add(plate);
    const em = new T.Mesh(new T.OctahedronGeometry(0.07), GL); em.position.set(0, 0.02, 0.1); em.scale.set(1, 1.4, 0.5); g.add(em);
    g.add(at(boxm(0.5, 0.03, 0.02, TRIM), 0, 0.2, 0.09)); put(torso, g); }
  /* tassets on the hips */
  if (hips && kind !== "nemesis") { const g = new T.Group(); for (const [x, r] of [[-0.18, 0.12], [0.18, -0.12], [0, 0]]) { const p = boxm(0.2, 0.32, 0.04, x === 0 ? ARMd : ARM); p.position.set(x, -0.1, 0.17); p.rotation.set(-0.12, 0, r); g.add(p); } put(hips, g); }
  /* cape: curved cloth from the shoulders, ragged hem; swings in animate */
  let cape = null;
  if (torso && (spec.cape !== false) && (kind !== "nemesis" || st >= 3)) { const w = big ? 0.9 : 0.75, h = big ? 1.7 : 1.45, geo = new T.PlaneGeometry(w, h, 6, 10); const Pp = geo.attributes.position;
    for (let i = 0; i < Pp.count; i++) { const x = Pp.getX(i), y = Pp.getY(i), tt = (h / 2 - y) / h; Pp.setZ(i, -Math.cos((x / w) * Math.PI) * 0.12 - tt * 0.18); Pp.setX(i, x * (1 + tt * 0.45)); if (y < -h / 2 + 0.01) Pp.setY(i, y + ((Math.round((x / w) * 12) % 2) ? 0.12 : 0)); }
    geo.translate(0, -h / 2, 0); geo.computeVertexNormals(); cape = new T.Group(); cape.position.set(0, 0.62, -0.2); cape.add(new T.Mesh(geo, CLOTH)); const lin = new T.Mesh(geo, CLOTH2); lin.position.z = 0.012; lin.scale.set(0.97, 0.99, 1); cape.add(lin);
    cape.add(at(boxm(w + 0.1, 0.05, 0.05, TRIM), 0, 0, 0.02)); put(torso, cape); }
  /* helm: horns / crest */
  if (head && (kind !== "nemesis" || st >= 3)) { const g = new T.Group(); g.position.set(0, 0.16, 0); g.scale.setScalar(0.8);
    if (spec.horns !== false) for (const s of [-1, 1]) g.add(tube([[s * 0.17, 0.1, 0.02], [s * 0.32, 0.22, -0.06], [s * 0.38, 0.45, -0.14], [s * 0.3, 0.6, -0.1]], [0.05, 0.008], ARMd, 10, 6));
    g.add(at(K.ell(0.06, 0.04, 0.03, GL), 0, 0.17, 0.22)); g.add(at(boxm(0.3, 0.04, 0.05, TRIM), 0, 0.12, 0.21)); put(head, g); }
  /* weapon in the right hand (and a second for twin sets) */
  const wpn = (side) => { const g = new T.Group(); const type = spec.weapon || "cleaver";
    if (type === "cleaver") { const sh = new T.Shape(); sh.moveTo(-0.05, 0); sh.lineTo(0.06, 0); sh.quadraticCurveTo(0.3, 0.6, 0.18, 1.25); sh.lineTo(-0.02, 1.4); sh.quadraticCurveTo(0.02, 0.6, -0.05, 0); const b = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.012, bevelSegments: 1, curveSegments: 8 }), M(0x8d939c)); b.position.set(0, 0.18, -0.015); g.add(b);
      const edge = new T.Mesh(new T.ExtrudeGeometry((() => { const e = new T.Shape(); e.moveTo(0.06, 0); e.quadraticCurveTo(0.3, 0.6, 0.18, 1.25); e.lineTo(0.15, 1.22); e.quadraticCurveTo(0.26, 0.6, 0.04, 0.02); e.closePath(); return e; })(), { depth: 0.045, bevelEnabled: false, curveSegments: 8 }), GL); edge.position.set(0, 0.18, -0.022); g.add(edge);
      g.add(at(K.cylm(0.025, 0.025, 0.55, M(0x2a1d14), 6), 0, -0.1, 0)); g.add(at(boxm(0.26, 0.05, 0.08, TRIM), 0, 0.18, 0)); }
    else if (type === "sickle") { g.add(at(K.cylm(0.02, 0.02, 0.5, M(0x2a1d14), 6), 0, 0, 0)); g.add(tube([[0, 0.25, 0], [0.18, 0.5, 0], [0.42, 0.52, 0], [0.55, 0.36, 0]], [0.05, 0.006], M(0x9aa0aa), 12, 5, { sy: 0.25 })); g.add(tube([[0.02, 0.27, 0.01], [0.2, 0.47, 0.01], [0.42, 0.48, 0.01]], 0.012, GL, 10, 4)); }
    else if (type === "maul") { g.add(at(K.cylm(0.03, 0.03, 1.3, M(0x2a1d14), 6), 0, 0.3, 0)); const hd = K.cylm(0.17, 0.17, 0.45, M(0x5a5f68), 10); hd.rotation.z = Math.PI / 2; hd.position.y = 0.95; g.add(hd); for (const s of [-1, 1]) g.add(at(K.cylm(0.19, 0.19, 0.04, GL, 10), s * 0.18, 0.95, 0, 0, 0, Math.PI / 2)); }
    else { g.add(at(K.cylm(0.03, 0.03, 1.9, M(0x2a1d14), 6), 0, 0.5, 0)); g.add(spike([0, 1.45, 0], [0, 2.1, 0], 0.08, M(0x9aa0aa), 4)); g.add(spike([0, 1.5, 0.02], [0, 2.0, 0.02], 0.03, GL, 4)); }
    g.position.set(0, -0.36, 0.06); g.rotation.set(1.15, 0, -0.22); if (side < 0) g.scale.x = -1; return g; };
  if (elR && (kind !== "nemesis" || st >= 1)) put(elR, wpn(1));
  if (elL && spec.twin) put(elL, wpn(-1));
  /* emissive accent ring at the feet for bosses */
  if (kind !== "nemesis" || st >= 4) { const ring = new T.Mesh(new T.RingGeometry(0.55, 0.62, K.S(28)), G(gl, 0.8)); ring.material.side = T.DoubleSide; ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; put(m.root, ring); }
  /* cape sway on top of the character's own animation */
  if (cape && typeof m.animate === "function" && !m.lgGear) { const base = m.animate.bind(m); let t = 0; m.animate = function (dt, h) { const r = base(dt, h); t += dt || 0.016; const sp = (h && h.speed) || 0; cape.rotation.x = 0.08 + Math.min(0.7, sp * 0.06) + Math.sin(t * 2.2) * 0.05; cape.rotation.z = Math.sin(t * 1.3) * 0.03; return r; }; }
  m.lgGear = gearRoot; return m;
}

/* ================================================================== event props */
export function keyBanner(T, o) {
  const K = kit(T, o), { M, G, cylm, lathe, at } = K, g = new T.Group();
  g.add(at(lathe([[0, 0], [0.8, 0], [0.8, 0.3], [0.55, 0.45], [0, 0.45]], M(0x7a746c), 10), 0, 0, 0));
  g.add(at(cylm(0.1, 0.12, 6.2, M(0x2e2018), 6), 0, 3.3, 0)); g.add(at(lathe([[0, 0], [0.22, 0.05], [0.18, 0.3], [0, 0.55]], M(0xd7a948), 8), 0, 6.4, 0));
  g.add(at(K.boxm(1.9, 0.08, 0.08, M(0x2e2018)), 0.95, 6.0, 0));
  const cloth = new T.PlaneGeometry(1.8, 2.8, 6, 6); const P = cloth.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, Math.sin(P.getX(i) * 2.4) * 0.12); cloth.computeVertexNormals();
  const c = new T.Mesh(cloth, M(0x2f6fd0, { side: T.DoubleSide })); c.position.set(1.0, 4.55, 0); g.add(c);
  const em = new T.Mesh(new T.CircleGeometry(0.45, 16), G(0xffe7a8, 0.8)); em.material.side = T.DoubleSide; em.position.set(1.0, 4.7, 0.14); g.add(em);
  merge(T, g); return g;
}
export function digMound(T, o) {
  const K = kit(T, o), { M, G, at } = K, g = new T.Group();
  g.add(at(K.ell(2.4, 0.9, 2.0, M(0x6b5a3e), 14, 8), 0, 0, 0));
  for (let i = 0; i < 7; i++) { const a = i * 0.9; const r = new T.Mesh(new T.DodecahedronGeometry(0.35 + (i % 3) * 0.18), M(i % 2 ? 0x7d7468 : 0x5e574d)); r.position.set(Math.cos(a) * 2.2, 0.25, Math.sin(a) * 1.9); r.rotation.set(i, i * 2, 0); g.add(r); }
  const relic = new T.Mesh(new T.OctahedronGeometry(0.5), G(0x9fe0ff, 0.9)); relic.position.set(0.3, 1.0, 0.2); relic.scale.y = 1.6; g.add(relic);
  for (let i = 0; i < 3; i++) g.add(at(K.boxm(0.12, 1.4, 0.12, M(0x4a3324)), -1.2 + i * 0.9, 0.9, -1.4, 0.2, 0, -0.2 + i * 0.2));
  merge(T, g); return g;
}
