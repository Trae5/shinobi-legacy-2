/* ============================================================
   Shinobi Legacy: Remastered - BARYON MODE VISUALS (up81c)

   A new look for Baryon Mode, Nine-Tails only (original design):
     - deep orange-red flame shroud over the whole body with a dark
       crimson / near-black core showing through it, and a hot rim
     - two long rabbit-ear-like flame horns on the head (layered:
       dark core, flame, hot tip), swaying and flickering
     - a long flowing cape of crackling chakra from the shoulders
       to below the knees (two layers: dark crimson + flame), with
       a ragged, flickering hem
     - dark seal markings (chest rings, belly seal, arm and leg
       bands, cheek marks)
     - red-orange chakra wisps orbiting the body
     - a heat shimmer (a wavering translucent haze around the body)
     - red lightning crackles that jump across the body
     - a pulsing life-force drain glow: a double heartbeat pulse on
       the shroud, a crimson chest glow, a ground ring and drain
       motes pulled in toward the chest
   Activation: an implosion (a dark sphere and rings collapsing in
   on the body) then an explosive red shockwave (ground ring,
   vertical ring, flash, pillar) with rising embers. When the mode
   ends the whole look fades out. No camera is touched.

   Visuals only: like up76 (beast.js) and up81a (kmode.js) this only
   wraps the Powers prototype's buildAura and updateVisuals. Stats,
   ladder, unlocks, the HP drain and timers stay in game.js. The up75
   Baryon coat still comes from the game's coat path, under this
   translucent shroud. Other beasts and other forms are untouched.
   Remote players use the same path (mpx sends beast + form).

   Efficiency: shared static geometry (built once), seal pieces merged
   per bone, one dynamic cape geometry, one Points cloud for wisps +
   drain motes, one pooled set of lightning segments, no allocation
   per frame, everything per-shroud disposed when it ends. Low
   quality / phones: fewer particles, fewer bolts, no limb rims.
   Loaded from index.html as <script type="module" src="baryon.js?v=up81c">.
   Kill switch: window.SLBaryonFx.off(true) (or window.__SLup81coff = true).
   ============================================================ */
const W = typeof window !== "undefined" ? window : globalThis;
export const VER = "up81c";
export const STATS = { built: 0, disposed: 0, live: 0, geo: 0, geoFreed: 0, mat: 0, matFreed: 0, bursts: 0, ghosts: 0, errors: 0 };
const nowMs = () => (W.performance && W.performance.now ? W.performance.now() : Date.now());
const lowFx = () => { try { const s = W.SL; return !!(s && (s.isTouch || (s.settings && s.settings.quality === "low") || s.perfLevel === "low")); } catch (e) { return false; } };
const TR = Math.PI / 2, rnd = (a, b) => a + Math.random() * (b - a);
export const FORM = "baryon", BEAST = "ninetails";
export const PAL = { shell: 0xff4a1a, core: 0x2a0306, rim: 0xff7a2a, flame: 0xff5a1a, deep: 0xc0180c, tip: 0xffc070, seal: 0x140205, wisp: 0xff6a20, wisp2: 0xff2a10, bolt: 0xff3a2a, boltCore: 0xffd0c0, drain: 0xff1a2a, glow: 0xe0101a };

// shell ellipsoids per bone (same rig keys as up81a): [bone, center, half-size]
export const SHELL = [["hips", [0, 0, 0], [.3, .18, .22]], ["torso", [0, .3, 0], [.35, .36, .25]], ["head", [0, .1, .02], [.33, .35, .33]],
  ["armL.sh", [0, -.15, 0], [.13, .24, .13]], ["armR.sh", [0, -.15, 0], [.13, .24, .13]], ["armL.el", [0, -.19, 0], [.12, .27, .12]], ["armR.el", [0, -.19, 0], [.12, .27, .12]],
  ["legL.hp", [0, -.2, 0], [.14, .28, .15]], ["legR.hp", [0, -.2, 0], [.14, .28, .15]], ["legL.kn", [0, -.22, 0], [.13, .3, .14]], ["legR.kn", [0, -.22, 0], [.13, .3, .14]]];
const CORE = new Set(["hips", "torso", "head"]);
// rabbit-ear horns: base on the head, leaning back and out. [x, y, z, rotX, rotZ, length]
const HORNS = [[-.11, .3, -.03, -.32, .2, .62], [.11, .3, -.03, -.32, -.2, .62]];
// dark seal marks: [bone, kind, pos, rot, scale]  kind t = thin ring, b = box
const SEALS = [
  ["torso", "t", [0, .5, 0], [TR, 0, 0], [.27, .27, .5]], ["torso", "t", [0, .3, 0], [TR, 0, 0], [.33, .33, .5]], ["torso", "t", [0, .12, .2], [0, 0, 0], [.08, .08, .7]],
  ["torso", "b", [0, .12, .225], [0, 0, .785], [.1, .1, .015]], ["torso", "b", [-.12, .4, .22], [0, 0, .5], [.12, .02, .015]], ["torso", "b", [.12, .4, .22], [0, 0, -.5], [.12, .02, .015]],
  ["torso", "b", [0, .32, -.235], [0, 0, 0], [.2, .025, .015]], ["torso", "b", [0, .4, -.235], [0, 0, .785], [.09, .09, .015]],
  ["armL.el", "t", [0, -.08, 0], [TR, 0, 0], [.105, .105, .5]], ["armR.el", "t", [0, -.08, 0], [TR, 0, 0], [.105, .105, .5]],
  ["armL.sh", "t", [0, -.05, 0], [TR, 0, 0], [.12, .12, .5]], ["armR.sh", "t", [0, -.05, 0], [TR, 0, 0], [.12, .12, .5]],
  ["legL.kn", "t", [0, -.1, 0], [TR, 0, 0], [.115, .115, .5]], ["legR.kn", "t", [0, -.1, 0], [TR, 0, 0], [.115, .115, .5]],
  ["head", "b", [-.15, .07, .2], [0, 0, .25], [.07, .014, .01]], ["head", "b", [-.15, .03, .2], [0, 0, .25], [.07, .014, .01]],
  ["head", "b", [.15, .07, .2], [0, 0, -.25], [.07, .014, .01]], ["head", "b", [.15, .03, .2], [0, 0, -.25], [.07, .014, .01]]];

let K = null;
function kit(T) {
  if (K && K.T === T) return K;
  const probe = new T.SphereGeometry(1, 3, 2), BA = probe.getAttribute("position").constructor; probe.dispose();
  const geo = { sphere: new T.SphereGeometry(1, 12, 9), lsphere: new T.SphereGeometry(1, 8, 6), cone: new T.ConeGeometry(1, 1, 7), box: new T.BoxGeometry(1, 1, 1),
    cylinder: new T.CylinderGeometry(1, 1, 1, 10, 1, true), tline: new T.TorusGeometry(1, .06, 4, 28), torus: new T.TorusGeometry(1, .14, 6, 32), ring: new T.RingGeometry(.86, 1, 40), bolt: new T.BoxGeometry(1, 1, 1) };
  geo.cone.translate(0, .5, 0); geo.cylinder.translate(0, .5, 0); geo.bolt.translate(0, 0, .5);
  K = { T, BG: Object.getPrototypeOf(T.SphereGeometry), BA, geo, v: [0, 1, 2, 3].map(() => new T.Vector3()), q: new T.Quaternion(), Z: new T.Vector3(0, 0, 1) };
  return K;
}
export const sharedGeoCount = () => (K ? Object.keys(K.geo).length : 0);
const boneOf = (parts, key) => {
  if (!parts) return null;
  const [a, b] = key.split("."), p = parts[a]; if (!p) return null;
  return b ? (p[b] && p[b].isObject3D ? p[b] : null) : (p.isObject3D ? p : null);
};
function mergeInto(k, list) {   // [geo, pos, rot, scale] -> one BufferGeometry (positions only)
  let nv = 0, ni = 0; const T = k.T;   // (no Matrix4 in the game's T3: transform by hand)
  for (const [g] of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(nv * 3), idx = new Array(ni), e = new T.Euler(), q = new T.Quaternion(), v = new T.Vector3();
  let vo = 0, io = 0;
  for (const [g, p, r, s] of list) {
    const P = g.attributes.position; e.set(r[0], r[1], r[2]); q.setFromEuler(e);
    for (let i = 0; i < P.count; i++) { v.set(P.getX(i) * s[0], P.getY(i) * s[1], P.getZ(i) * s[2]).applyQuaternion(q); pos[(vo + i) * 3] = v.x + p[0]; pos[(vo + i) * 3 + 1] = v.y + p[1]; pos[(vo + i) * 3 + 2] = v.z + p[2]; }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx[io++] = g.index.getX(i) + vo; else for (let i = 0; i < P.count; i++) idx[io++] = vo + i;
    vo += P.count;
  }
  const out = new k.BG(); out.setAttribute("position", new k.BA(pos, 3)); out.setIndex(idx); return out;
}

/* ============================================================ the shroud ============================================================ */
export function buildShroud(T, o) {
  const k = kit(T), low = !!o.low, pal = Object.assign({}, PAL, o.pal || {}), parts = o.model && o.model.parts;
  const C = { mode: FORM, beastId: o.beastId || BEAST, low, pal, group: new T.Group(), mats: [], geos: [], pieces: [], pulse: [], flick: [], horns: [], bolts: [], dead: false, fade: 1, fading: false, kickT: 0, t: 0, boltT: 0, hold: 0, rise: 1 };
  C.group.name = "up81cBaryon"; C.group.userData.up81c = C;
  // what game.js's updateVisuals pokes every frame on an aura: stand-ins it can scale and fade (never drawn)
  C.group.userData.shell = { scale: { set() {} }, material: { opacity: 0 } }; C.group.userData.op = 0;
  const mat = (col, op, add, side) => { const m = new T.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false, blending: add ? T.AdditiveBlending : T.NormalBlending, side: side || 0 }); m.userData.o0 = op; C.mats.push(m); STATS.mat++; return m; };
  const attach = (parent, geo, m, p, r, s, ro) => { const x = new T.Mesh(geo, m); x.position.set(p[0], p[1], p[2]); if (r) x.rotation.set(r[0], r[1], r[2]); x.scale.set(s[0], s[1], s[2]); x.renderOrder = ro || 3; x.frustumCulled = false; parent.add(x); C.pieces.push(x); return x; };
  const M = { core: mat(pal.core, .55, false), shell: mat(pal.shell, .3, true), rim: mat(pal.rim, .26, true, T.BackSide), haze: mat(pal.deep, .08, true, T.DoubleSide),
    hornCore: mat(pal.deep, .85, false), horn: mat(pal.flame, .8, true), hornTip: mat(pal.tip, .7, true), seal: mat(pal.seal, .9, false),
    cape: mat(pal.flame, .55, true, T.DoubleSide), capeDark: mat(pal.deep, .5, false, T.DoubleSide), glow: mat(pal.glow, .45, true), ring: mat(pal.drain, .5, true, T.DoubleSide), bolt: mat(pal.bolt, .95, true), boltCore: mat(pal.boltCore, .9, true) };
  C.M = M;
  // 1. shell + dark core + rim + heat haze, per bone
  for (const [key, c, s] of SHELL) {
    const b = boneOf(parts, key); if (!b) continue;
    if (CORE.has(key)) attach(b, k.geo.lsphere, M.core, c, null, [s[0] * .8, s[1] * .82, s[2] * .8], 2);
    C.pulse.push(attach(b, k.geo.sphere, M.shell, c, null, s, 4));
    if (!low || CORE.has(key)) attach(b, k.geo.lsphere, M.rim, c, null, [s[0] * 1.14, s[1] * 1.1, s[2] * 1.14], 5);
  }
  const haze = attach(C.group, k.geo.sphere, M.haze, [0, 1.05, 0], null, [.62, 1.1, .5], 6); C.haze = haze;
  // 2. rabbit-ear flame horns
  const head = boneOf(parts, "head");
  if (head) for (const [x, y, z, rx, rz, L] of HORNS) {
    const g = new T.Group(); g.position.set(x, y, z); g.rotation.set(rx, 0, rz); head.add(g); C.pieces.push(g);
    attach(g, k.geo.cone, M.hornCore, [0, 0, 0], null, [.045, L * .9, .03], 3);
    const f = attach(g, k.geo.cone, M.horn, [0, -.02, 0], null, [.075, L, .05], 4);
    const tip = new T.Group(); tip.position.set(0, L * .78, 0); tip.rotation.x = -.35; g.add(tip);
    attach(tip, k.geo.cone, M.hornTip, [0, 0, 0], null, [.04, L * .35, .03], 5);
    C.horns.push({ g, tip, f, rx, rz, L, ph: Math.random() * 6 });
  }
  // 3. seals, merged per bone
  const perBone = new Map();
  for (const [key, kind, p, r, s] of SEALS) { const b = boneOf(parts, key); if (!b) continue; if (!perBone.has(b)) perBone.set(b, []); perBone.get(b).push([kind === "t" ? k.geo.tline : k.geo.box, p, r, s]); }
  for (const [b, list] of perBone) { const g = mergeInto(k, list); C.geos.push(g); STATS.geo++; attach(b, g, M.seal, [0, 0, 0], null, [1, 1, 1], 6); }
  // 4. chest drain glow + ground ring
  const torso = boneOf(parts, "torso");
  if (torso) C.chest = attach(torso, k.geo.sphere, M.glow, [0, .32, .12], null, [.16, .16, .1], 6);
  C.gring = attach(C.group, k.geo.ring, M.ring, [0, .05, 0], [-TR, 0, 0], [1.05, 1.05, 1.05], 2);
  // 5. cape: one dynamic grid hung from the shoulders (2 layers share it)
  { const cols = low ? 6 : 9, rows = low ? 7 : 12, n = (cols + 1) * (rows + 1), pos = new Float32Array(n * 3), base = new Float32Array(n * 2), idx = [];
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) { const v = j * (cols + 1) + i; base[v * 2] = i / cols - .5; base[v * 2 + 1] = j / rows; }
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = j * (cols + 1) + i, b = a + 1, c = a + cols + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    const g = new k.BG(); g.setAttribute("position", new k.BA(pos, 3)); g.setIndex(idx); C.geos.push(g); STATS.geo++;
    C.cape = { g, pos: g.attributes.position.array, base, cols, rows, n };   // (the attribute copies the array: write into its own)
    const host = torso || C.group, at = torso ? [0, .6, -.21] : [0, 1.62, -.24];
    C.capeA = attach(host, g, M.capeDark, at, null, [1, 1, 1], 1);
    C.capeB = attach(host, g, M.cape, [at[0], at[1] + .01, at[2] - .025], null, [1.04, 1.02, 1], 3);
  }
  // 6. orbiting wisps + drain motes: one Points cloud
  { const nW = low ? 14 : 34, nD = low ? 6 : 14, n = nW + nD, pp = new Float32Array(n * 3), pc = new Float32Array(n * 3);
    const g = new k.BG(); g.setAttribute("position", new k.BA(pp, 3)); g.setAttribute("color", new k.BA(pc, 3)); C.geos.push(g); STATS.geo++;
    const pmo = { size: low ? .2 : .16, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 1 }; if (o.dot) pmo.map = o.dot;
    const pm = new T.PointsMaterial(pmo); pm.userData.o0 = 1; C.mats.push(pm); STATS.mat++;
    const pts = new T.Points(g, pm); pts.frustumCulled = false; pts.renderOrder = 7; C.group.add(pts); C.pieces.push(pts);
    const P = { pts, g, pp: g.attributes.position.array, pc: g.attributes.color.array, n, nW, ang: new Float32Array(n), rad: new Float32Array(n), y: new Float32Array(n), w: new Float32Array(n), life: new Float32Array(n), max: new Float32Array(n), col: new Float32Array(n * 3) };
    const c1 = new T.Color(pal.wisp), c2 = new T.Color(pal.wisp2), c3 = new T.Color(pal.drain);
    for (let i = 0; i < n; i++) { const c = i >= nW ? c3 : (i % 3 ? c1 : c2); P.col[i * 3] = c.r; P.col[i * 3 + 1] = c.g; P.col[i * 3 + 2] = c.b; spawnP(P, i, true); }
    C.pts = P;
  }
  // 7. lightning: pooled segments, re-drawn as short crackles
  { const nb = low ? 2 : 4, segs = 5;
    for (let b = 0; b < nb; b++) { const S = []; for (let s = 0; s < segs; s++) { const m = attach(C.group, k.geo.bolt, s % 2 ? M.boltCore : M.bolt, [0, 0, 0], null, [.02, .02, .1], 8); m.visible = false; S.push(m); } C.bolts.push({ S, t: 0, on: 0 }); } }
  STATS.built++; STATS.live++;
  C.tick = (dt, t) => tickShroud(C, dt, t);
  C.dispose = () => disposeShroud(C);
  C.kick = (pow) => { C.kickT = Math.max(C.kickT, pow || 1); };
  // hidden while the activation implodes, then bursts in with the shockwave
  C.reveal = (after) => { C.hold = after; C.rise = 0; };
  tickShroud(C, 0, o.t || 0);
  return C;
}
function spawnP(P, i, first) {
  const a = Math.random() * Math.PI * 2;
  P.ang[i] = a;
  if (i >= P.nW) { P.rad[i] = rnd(.7, 1.1); P.y[i] = rnd(.3, 1.6); P.w[i] = rnd(.5, 1.1); P.max[i] = P.life[i] = rnd(.7, 1.1); }   // drain mote: pulled into the chest
  else { P.rad[i] = rnd(.5, .85); P.y[i] = rnd(.15, 1.9); P.w[i] = rnd(1.6, 2.8) * (i % 2 ? 1 : -1); P.max[i] = P.life[i] = rnd(1.4, 2.4); }
  if (first) P.life[i] *= Math.random();
}
// double heartbeat: two quick beats then a rest (~1.15 s)
export function heartbeat(t) { const u = (t % 1.15) / 1.15, b = (x, c, w) => Math.exp(-Math.pow((x - c) / w, 2)); return Math.min(1, b(u, .1, .05) + .7 * b(u, .28, .05)); }
function crackle(C, B) {
  const k = K, pts = k.v, low = C.low;
  // start somewhere on the body, wander out and back along a jagged line
  const a = Math.random() * Math.PI * 2, r = rnd(.28, .45), y = rnd(.35, 1.85);
  pts[0].set(Math.cos(a) * r, y, Math.sin(a) * r);
  const a2 = a + rnd(-1, 1), y2 = y + rnd(-.55, .55), r2 = rnd(.35, .75);
  pts[1].set(Math.cos(a2) * r2, y2, Math.sin(a2) * r2);
  const n = B.S.length;
  for (let s = 0; s < n; s++) {
    const m = B.S[s], u0 = s / n, u1 = (s + 1) / n;
    const j1 = s === n - 1 ? 0 : .09;
    const x0 = pts[0].x + (pts[1].x - pts[0].x) * u0 + (s ? m.userData.jx || 0 : 0), y0 = pts[0].y + (pts[1].y - pts[0].y) * u0 + (s ? m.userData.jy || 0 : 0), z0 = pts[0].z + (pts[1].z - pts[0].z) * u0;
    const jx = rnd(-j1, j1), jy = rnd(-j1, j1);
    const x1 = pts[0].x + (pts[1].x - pts[0].x) * u1 + jx, y1 = pts[0].y + (pts[1].y - pts[0].y) * u1 + jy, z1 = pts[0].z + (pts[1].z - pts[0].z) * u1;
    if (s + 1 < n) { B.S[s + 1].userData.jx = jx; B.S[s + 1].userData.jy = jy; }
    pts[2].set(x1 - x0, y1 - y0, z1 - z0); const len = pts[2].length() || .01; pts[2].multiplyScalar(1 / len);
    m.position.set(x0, y0, z0); m.quaternion.setFromUnitVectors(k.Z, pts[2]); const w = low ? .03 : .022; m.scale.set(w, w, len); m.visible = true;
  }
  B.on = rnd(.06, .12);
}
function tickShroud(C, dt, t) {
  if (C.dead) return;
  C.t += dt;
  if (C.hold > 0) C.hold -= dt; else if (C.rise < 1) C.rise = Math.min(1, C.rise + dt / .12);
  const f = C.fade * (C.hold > 0 ? 0 : C.rise), M = C.M, hb = heartbeat(t), kick = C.kickT = Math.max(0, C.kickT - dt * 1.6);
  const pul = 1 + hb * .07 + kick * .25;
  for (const p of C.pulse) { const s0 = p.userData.s0 || (p.userData.s0 = [p.scale.x, p.scale.y, p.scale.z]); p.scale.set(s0[0] * pul, s0[1] * pul, s0[2] * pul); }
  const fl = .85 + .15 * Math.sin(t * 23) * Math.sin(t * 7.3);
  M.shell.opacity = M.shell.userData.o0 * (1 + hb * .6 + kick) * fl * f;
  M.rim.opacity = M.rim.userData.o0 * (1 + hb * .5) * f;
  M.core.opacity = M.core.userData.o0 * f;
  M.seal.opacity = M.seal.userData.o0 * f;
  M.hornCore.opacity = M.hornCore.userData.o0 * f; M.horn.opacity = M.horn.userData.o0 * fl * f; M.hornTip.opacity = M.hornTip.userData.o0 * (.7 + .3 * Math.sin(t * 17)) * f;
  M.glow.opacity = M.glow.userData.o0 * (.35 + hb * 1.1) * f;
  M.ring.opacity = M.ring.userData.o0 * (.4 + hb * .9) * f;
  if (C.chest) { const s = .16 * (1 + hb * .6); C.chest.scale.set(s, s, s * .62); }
  if (C.gring) { const s = 1.05 + hb * .18; C.gring.scale.set(s, s, s); C.gring.rotation.z = t * .6; }
  // heat shimmer: a fast, uneven wobble of a faint haze
  if (C.haze) { const h = C.haze; h.scale.set(.62 + .025 * Math.sin(t * 31), 1.1 + .03 * Math.sin(t * 19 + 1), .5 + .025 * Math.sin(t * 27 + 2)); h.position.y = 1.05 + .02 * Math.sin(t * 13); M.haze.opacity = M.haze.userData.o0 * (.7 + .3 * Math.sin(t * 41)) * f; }
  // horns sway, tips lick
  for (const H of C.horns) { H.g.rotation.x = H.rx + .06 * Math.sin(t * 3.1 + H.ph); H.g.rotation.z = H.rz + .05 * Math.sin(t * 2.3 + H.ph); H.tip.rotation.x = -.35 + .18 * Math.sin(t * 6 + H.ph); const s = 1 + .08 * Math.sin(t * 14 + H.ph); H.f.scale.y = H.L * s; }
  // cape
  { const K_ = C.cape, p = K_.pos, b = K_.base, W_ = .62, H_ = 1.3;
    for (let v = 0; v < K_.n; v++) {
      const x = b[v * 2], u = b[v * 2 + 1], bottom = u > .999;
      const wave = Math.sin(t * 3.2 + u * 5 + x * 3) * .07 * u + Math.sin(t * 5.7 + x * 7) * .025 * u;
      const rag = bottom ? .09 * Math.abs(Math.sin(x * 23 + t * 9)) + .04 * Math.sin(t * 13 + x * 11) : 0;
      p[v * 3] = x * W_ * (1 + u * .55) + Math.sin(t * 2.1 + u * 4) * .02 * u;
      p[v * 3 + 1] = -u * H_ - rag;
      p[v * 3 + 2] = -u * u * .32 - .03 * u + wave;
    }
    K_.g.attributes.position.needsUpdate = true;
    const cr = Math.random() < .2 ? 1.25 : 1;   // crackle: random flicker
    M.cape.opacity = M.cape.userData.o0 * (.8 + .2 * Math.sin(t * 19)) * cr * f; M.capeDark.opacity = M.capeDark.userData.o0 * f;
  }
  // wisps orbit, drain motes spiral in toward the chest
  { const P = C.pts, pp = P.pp, pc = P.pc;
    for (let i = 0; i < P.n; i++) {
      P.life[i] -= dt; if (P.life[i] <= 0 && !C.fading) spawnP(P, i, false);
      const lu = Math.max(0, P.life[i] / P.max[i]), j = i * 3; let a, r, y;
      if (i >= P.nW) { P.ang[i] += P.w[i] * dt * 2.5; r = P.rad[i] * lu + .05; y = P.y[i] + (1.35 - P.y[i]) * (1 - lu); a = P.ang[i]; pp[j] = Math.cos(a) * r; pp[j + 1] = y; pp[j + 2] = Math.sin(a) * r * .8 + .1 * (1 - lu); }
      else { P.ang[i] += P.w[i] * dt; r = P.rad[i] + .05 * Math.sin(t * 3 + i); y = P.y[i] + .25 * Math.sin(t * 1.7 + i * 1.3) + (1 - lu) * .35; a = P.ang[i]; pp[j] = Math.cos(a) * r; pp[j + 1] = y; pp[j + 2] = Math.sin(a) * r; }
      const br = Math.sin(Math.PI * (1 - lu)) * f * (i >= P.nW ? .6 + hb * .6 : 1);
      pc[j] = P.col[j] * br; pc[j + 1] = P.col[j + 1] * br; pc[j + 2] = P.col[j + 2] * br;
    }
    P.pts.material.opacity = f; P.g.attributes.position.needsUpdate = true; P.g.attributes.color.needsUpdate = true;
  }
  // lightning crackles
  M.bolt.opacity = M.bolt.userData.o0 * f; M.boltCore.opacity = M.boltCore.userData.o0 * f;
  for (const B of C.bolts) {
    if (B.on > 0) { B.on -= dt; if (B.on <= 0) for (const m of B.S) m.visible = false; }
    else if (!C.fading && f > .5 && dt > 0 && Math.random() < dt * (C.low ? 1.6 : 2.4) * (1 + kick * 3)) crackle(C, B);
  }
}
function disposeShroud(C) {
  if (C.dead) return; C.dead = true;
  for (const o of C.pieces) o.parent && o.parent.remove(o);
  C.group.parent && C.group.parent.remove(C.group);
  for (const g of C.geos) { g.dispose(); STATS.geoFreed++; }
  for (const m of C.mats) { m.dispose(); STATS.matFreed++; }
  C.pieces.length = 0; C.pulse.length = 0; C.horns.length = 0; C.bolts.length = 0; C.geos.length = 0; C.mats.length = 0;
  STATS.disposed++; STATS.live--;
}

/* ============================================================ activation: implosion -> red shockwave + rising embers ============================================================ */
export const IMPLODE_S = .45;
export function activation(T, parent, pal0, o = {}) {
  const k = kit(T), pal = Object.assign({}, PAL, pal0 || {}), low = !!o.low;
  const B = { mats: [], meshes: [], geos: [], t: 0, dur: 1.9, dead: false, phase: "implode" };
  const mat = (c, op, add) => { const m = new T.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthWrite: false, blending: add === false ? T.NormalBlending : T.AdditiveBlending, side: T.DoubleSide }); m.userData.o0 = op; B.mats.push(m); STATS.mat++; return m; };
  const add = (geo, m, kind, d) => { const x = new T.Mesh(geo, m); x.userData.k = kind; x.userData.d = d || 0; x.renderOrder = 9; x.frustumCulled = false; x.visible = kind.startsWith("in"); parent.add(x); B.meshes.push(x); return x; };
  // implosion
  add(k.geo.sphere, mat(pal.core, .5, false), "inDark").position.y = 1.05;
  add(k.geo.sphere, mat(pal.deep, .35), "inShell").position.y = 1.05;
  const r1 = add(k.geo.torus, mat(pal.flame, .8), "inRing"); r1.position.y = 1.05; r1.rotation.x = TR;
  const r2 = add(k.geo.torus, mat(pal.wisp2, .7), "inRing", .1); r2.position.y = 1.05; r2.rotation.y = TR;
  // explosion
  const g1 = add(k.geo.ring, mat(pal.shell, .95), "ground"); g1.rotation.x = -TR; g1.position.y = .06;
  const g2 = add(k.geo.ring, mat(pal.drain, .8), "ground", .12); g2.rotation.x = -TR; g2.position.y = .07;
  const v1 = add(k.geo.torus, mat(pal.flame, .85), "vring"); v1.position.y = 1.05;
  const v2 = add(k.geo.torus, mat(pal.bolt, .7), "vring", .1); v2.position.y = 1.05; v2.rotation.y = TR;
  add(k.geo.cylinder, mat(pal.deep, .55), "pillar");
  add(k.geo.sphere, mat(pal.shell, .6), "flash").position.y = 1.05;
  // embers
  const n = low ? 22 : 56, pp = new Float32Array(n * 3), pc = new Float32Array(n * 3), vel = new Float32Array(n * 3), base = new Float32Array(n * 3);
  const c1 = new T.Color(pal.tip), c2 = new T.Color(pal.shell), c3 = new T.Color(pal.wisp2);
  for (let i = 0; i < n; i++) { const c = i % 3 === 0 ? c1 : i % 3 === 1 ? c2 : c3; base[i * 3] = c.r; base[i * 3 + 1] = c.g; base[i * 3 + 2] = c.b; pp[i * 3 + 1] = -999; }
  const eg = new k.BG(); eg.setAttribute("position", new k.BA(pp, 3)); eg.setAttribute("color", new k.BA(pc, 3)); B.geos.push(eg); STATS.geo++;
  const pmo = { size: low ? .2 : .15, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 1 }; if (o.dot) pmo.map = o.dot;
  const em = new T.PointsMaterial(pmo); em.userData.o0 = 1; B.mats.push(em); STATS.mat++;
  const ep = new T.Points(eg, em); ep.frustumCulled = false; ep.renderOrder = 9; ep.visible = false; ep.userData.k = "embers"; parent.add(ep); B.meshes.push(ep);
  B.embers = { n, pp: eg.attributes.position.array, pc: eg.attributes.color.array, vel, base, pts: ep, g: eg, fired: false };
  B.tick = (dt) => {
    if (B.dead) return true; B.t += dt; const t = B.t;
    if (t < IMPLODE_S) {
      const u = t / IMPLODE_S, e = u * u;
      for (const m of B.meshes) { const kk = m.userData.k, mt = m.material;
        if (kk === "inDark") { const s = 2.4 * (1 - e) + .18; m.scale.set(s, s * 1.15, s); mt.opacity = mt.userData.o0 * (.3 + .7 * u); }
        else if (kk === "inShell") { const s = 2.8 * (1 - e) + .25; m.scale.set(s, s * 1.1, s); mt.opacity = mt.userData.o0 * u; }
        else if (kk === "inRing") { const s = 3.2 * (1 - e) + .2; m.scale.set(s, s, s * .5); m.rotation.z = -u * 5; mt.opacity = mt.userData.o0 * (.4 + .6 * u); } }
      return false;
    }
    if (B.phase === "implode") {
      B.phase = "explode";
      for (const m of B.meshes) m.visible = !m.userData.k.startsWith("in");
      const E = B.embers; E.fired = true;
      for (let i = 0; i < E.n; i++) { const a = Math.random() * Math.PI * 2, s = rnd(.6, 3.2); E.pp[i * 3] = Math.cos(a) * rnd(.1, .5); E.pp[i * 3 + 1] = rnd(.2, 1.4); E.pp[i * 3 + 2] = Math.sin(a) * rnd(.1, .5); E.vel[i * 3] = Math.cos(a) * s; E.vel[i * 3 + 1] = rnd(1.6, 4.2); E.vel[i * 3 + 2] = Math.sin(a) * s; }
    }
    const u0 = (t - IMPLODE_S) / (B.dur - IMPLODE_S);
    for (const m of B.meshes) {
      const kk = m.userData.k, d = m.userData.d, mt = m.material; if (kk === "embers" || kk.startsWith("in")) continue;
      const u = Math.max(0, Math.min(1, (u0 - d) / (1 - d))), e = 1 - Math.pow(1 - u, 3);
      if (kk === "ground") { const s = .3 + e * 5.2; m.scale.set(s, s, s); mt.opacity = mt.userData.o0 * (1 - u); }
      else if (kk === "vring") { const s = .25 + Math.min(1, u * 2) * 1.7; m.scale.set(s, s, s * .4); m.rotation.z = u * 4; mt.opacity = mt.userData.o0 * Math.max(0, 1 - u * 1.3); }
      else if (kk === "pillar") { const s = .6 * (1 - u) + .05; m.scale.set(s, 4.4 * Math.min(1, u * 4), s); mt.opacity = mt.userData.o0 * (1 - u); }
      else if (kk === "flash") { const s = .5 + Math.sqrt(u) * 2.2; m.scale.set(s, s * 1.15, s); mt.opacity = mt.userData.o0 * Math.pow(1 - u, 1.8); }
    }
    const E = B.embers; E.pts.visible = true;
    for (let i = 0; i < E.n; i++) { const j = i * 3; E.vel[j] *= 1 - dt * 2.2; E.vel[j + 2] *= 1 - dt * 2.2; E.vel[j + 1] = E.vel[j + 1] * (1 - dt * .6) + dt * .4;
      E.pp[j] += E.vel[j] * dt; E.pp[j + 1] += E.vel[j + 1] * dt; E.pp[j + 2] += E.vel[j + 2] * dt; const br = Math.max(0, 1 - u0) * (.7 + .3 * Math.sin(t * 30 + i)); E.pc[j] = E.base[j] * br; E.pc[j + 1] = E.base[j + 1] * br; E.pc[j + 2] = E.base[j + 2] * br; }
    E.g.attributes.position.needsUpdate = true; E.g.attributes.color.needsUpdate = true;
    if (u0 >= 1) { B.dispose(); return true; } return false;
  };
  B.dispose = () => { if (B.dead) return; B.dead = true; for (const m of B.meshes) m.parent && m.parent.remove(m); for (const g of B.geos) { g.dispose(); STATS.geoFreed++; } for (const m of B.mats) { m.dispose(); STATS.matFreed++; } B.meshes.length = 0; B.mats.length = 0; B.geos.length = 0; };
  STATS.bursts++;
  return B;
}

/* ============================================================ hooks on the game's Powers prototype ============================================================ */
const LIVE = new Set();
export const FADE_S = .6;
function stateOf(self) { return self.__u81c || (self.__u81c = { sh: null, ghosts: [], bursts: [], on: false, last: nowMs(), err: 0 }); }
function beastIdOf(self) { try { const pw = self.pw; return pw && pw.beast ? String(pw.beast) : null; } catch (e) { return null; } }
export function wants(self, r) { return !!(self.cloak && r && self.form === FORM && !W.__SLup81coff && beastIdOf(self) === BEAST); }
function freeTree(g) { if (!g || !g.traverse) return; g.traverse((o) => { if (o.geometry && o.geometry.dispose) o.geometry.dispose(); const m = o.material; if (m) (Array.isArray(m) ? m : [m]).forEach((x) => x && x.dispose && x.dispose()); }); }

export function auraHook(self, r, orig, T, opt = {}) {
  const st = stateOf(self); st.last = nowMs(); LIVE.add(st);
  const on = wants(self, r), prev = st.sh; st.sh = null;
  const model = self.pl && self.pl.model, root = model && model.root;
  // always run the chain below first (the game, beast.js, kmode.js): it hands over / fades whatever look was on before
  let out = orig.call(self, r), C = null;
  if (on && root && st.err < 3) {
    try { C = buildShroud(T, { model, low: opt.low ? opt.low() : lowFx(), dot: opt.dot ? opt.dot() : null, t: self.t || 0, pal: opt.pal ? opt.pal() : null }); }
    catch (e) { STATS.errors++; st.err++; C = null; try { console.warn("up81c baryon:", e && e.message); } catch (x) {} }
  }
  if (C) {
    if (out && out !== C.group) { if (out.parent) out.parent.remove(out); freeTree(out); }   // the game's plain Baryon glow: replaced
    self.tails = []; self.orbMesh = []; out = C.group; st.sh = C; C.root = root;
  }
  if (prev) {
    if (!C && prev.root === root && root && !prev.dead) { prev.fading = true; prev.fadeT = FADE_S; root.add(prev.group); st.ghosts.push(prev); STATS.ghosts++; }
    else prev.dispose();
  }
  if (C && !st.on) { st.bursts.push(activation(T, root, C.pal, { low: C.low, dot: opt.dot ? opt.dot() : null })); C.kick(1); C.reveal(IMPLODE_S); C.tick(0, self.t || 0); }
  st.on = !!C;
  return out;
}
export function tickHook(self, e) {
  const st = self.__u81c; if (!st) return;
  st.last = nowMs();
  const dt = Math.max(0, Math.min(.1, +e || 0)), t = self.t || 0, C = st.sh;
  if (C) { if (self.aura !== C.group && !C.dead) { C.dispose(); st.sh = null; st.on = false; } else C.tick(dt, t); }
  for (let i = st.ghosts.length - 1; i >= 0; i--) { const g = st.ghosts[i]; g.fadeT -= dt; g.fade = Math.max(0, g.fadeT / FADE_S); g.tick(dt, t); if (g.fadeT <= 0) { g.dispose(); st.ghosts.splice(i, 1); } }
  for (let i = st.bursts.length - 1; i >= 0; i--) if (st.bursts[i].tick(dt)) st.bursts.splice(i, 1);
}
export function disposeState(st) {
  if (!st) return; st.sh && st.sh.dispose(); st.sh = null;
  for (const g of st.ghosts) g.dispose(); st.ghosts.length = 0;
  for (const b of st.bursts) b.dispose(); st.bursts.length = 0; st.on = false; LIVE.delete(st);
}
export function sweep(maxIdleMs = 4000) { const n = nowMs(); let k = 0; for (const st of [...LIVE]) if (n - st.last > maxIdleMs) { disposeState(st); k++; } return k; }
export function install(proto, T, opt = {}) {
  if (!proto || !T) return false;
  if (proto.__u81chook) return true;
  const ob = proto.buildAura, ov = proto.updateVisuals;
  if (typeof ob !== "function" || typeof ov !== "function") return false;
  Object.defineProperty(proto, "__u81chook", { value: { ob, ov, opt }, configurable: true });
  proto.buildAura = function (r) { return auraHook(this, r, ob, T, opt); };
  proto.updateVisuals = function (e) { const res = ov.call(this, e); try { tickHook(this, e); } catch (x) { STATS.errors++; STATS.lastError = String(x && x.message || x); try { disposeState(this.__u81c); } catch (y) {} this.__u81c = null; } return res; };
  return true;
}
export function uninstall(proto) { const h = proto && proto.__u81chook; if (!h) return false; proto.buildAura = h.ob; proto.updateVisuals = h.ov; delete proto.__u81chook; return true; }

function boot() {
  let tries = 0;
  const go = () => {
    tries++;
    try {
      const g = W.SL && W.SL.game, pw = g && g.powers, ctx = W.__SL2cctx ? W.__SL2cctx() : null;
      // wait (up to 20 s) for up76 beast.js and up81a kmode.js when they are on the page, so the chain is game -> beast -> kmode -> baryon
      const has = (f) => !!(W.document && W.document.querySelector && W.document.querySelector('script[src*="' + f + '"]'));
      const kmWait = tries < 40 && ((has("kmode.js") && !W.SLModeFx) || (has("beast.js") && !W.SLBeastFx));
      if (pw && ctx && ctx.T3 && !kmWait) {
        const proto = Object.getPrototypeOf(pw);
        if (install(proto, ctx.T3, { dot: ctx.softDot ? () => ctx.softDot() : null, low: lowFx })) {
          W.SLBaryonFx = { VER, STATS, sweep, off: (v) => { W.__SLup81coff = !!v; } };
          if (W.setInterval) W.setInterval(() => { try { sweep(); } catch (e) {} }, 2500);
          return;
        }
      }
    } catch (e) {}
    if (tries < 600 && W.setTimeout) W.setTimeout(go, 500);
  };
  go();
}
if (!W.__up81cNoBoot && typeof document !== "undefined") boot();
