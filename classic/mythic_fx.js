// mythic_fx.js (up72) - one small three.js effect engine for every Mythic visual (jutsu, auras, eliminations, awakenings,
// sword resonance). All particles of a scene share FIVE Points draw calls (glow, ember, spark additive; smoke, fragment
// normal), with per-point colour + alpha. Short-lived meshes (rings, orbs, bolts, domes, ghosts) come from shared geometry.
// Visual only: never reads or writes saves, never deals damage.
export const STATS = { engines: 0, meshes: 0, peakMeshes: 0, spawned: 0, peak: {} };
const LAYERS = { glow: [.75, 1, 520], ember: [.2, 1, 520], spark: [.34, 1, 260], smoke: [1.5, 0, 200], frag: [.2, 0, 260] }; // size, additive, cap
let TEX = null;
function dotTex(T) {
  if (TEX) return TEX;
  const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(.4, "rgba(255,255,255,.75)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return (TEX = new T.CanvasTexture(c));
}
const hex = (c) => typeof c === "number" ? [(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255] : hex(parseInt(String(c).replace("#", ""), 16));
export const COL = {
  crimson: hex(0xe0283c), ember: hex(0xff7a3a), hot: hex(0xffc0a0), blood: hex(0x7a0a14), black: hex(0x0c0809), smoke: hex(0x1a1214),
  violet: hex(0x9b6cff), lilac: hex(0xd0b8ff), silver: hex(0xdfe2ee), deep: hex(0x2a1650), ink: hex(0x0d0a14),
};

export class Engine {
  constructor(T, scene, opts = {}) {
    this.T = T; this.scene = scene; this.low = !!opts.low; this.L = {}; this.fx = []; this.t = 0; STATS.engines++;
    const BG = Object.getPrototypeOf(T.SphereGeometry), probe = new T.SphereGeometry(1, 3, 2), BA = probe.getAttribute("position").constructor; probe.dispose();
    this.BG = BG; this.BA = BA;
    for (const [k, [size, add, cap0]] of Object.entries(LAYERS)) {
      const cap = this.low ? Math.ceil(cap0 * .5) : cap0, g = new BG(), pos = new Float32Array(cap * 3).fill(-9999), col = new Float32Array(cap * 4);
      g.setAttribute("position", new BA(pos, 3)); g.setAttribute("color", new BA(col, 4));
      const m = new T.PointsMaterial({ size, map: dotTex(T), vertexColors: true, transparent: true, depthWrite: false, blending: add ? T.AdditiveBlending : T.NormalBlending, sizeAttenuation: true });
      const pts = new T.Points(g, m); pts.frustumCulled = false; pts.renderOrder = add ? 4 : 3; pts.name = "myth:" + k; pts.userData.bake = false;
      this.L[k] = { pts, g, pos, col, cap, n: 0, head: 0, vel: new Float32Array(cap * 3), life: new Float32Array(cap), age: new Float32Array(cap), c0: new Float32Array(cap * 4), grav: new Float32Array(cap), drag: new Float32Array(cap), dirty: false };
      scene.add(pts);
    }
    this.geo = { ring: new T.RingGeometry(.86, 1, this.low ? 28 : 48), disc: new T.CircleGeometry(1, this.low ? 20 : 32), sph: new T.SphereGeometry(1, this.low ? 10 : 16, this.low ? 8 : 12), dome: new T.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), cone: new T.ConeGeometry(1, 1, 8, 1, true) };
  }
  get count() { let n = 0; for (const k in this.L) n += this.L[k].n; return n; }
  // add one particle: layer, position, velocity, life (s), rgb, alpha, gravity, drag
  p(layer, x, y, z, vx, vy, vz, life, c, a = 1, grav = 0, drag = 0) {
    const L = this.L[layer]; if (!L) return; const i = L.head; L.head = (L.head + 1) % L.cap; if (L.life[i] <= 0 || L.age[i] >= L.life[i]) L.n = Math.min(L.cap, L.n + 1);
    L.pos[i * 3] = x; L.pos[i * 3 + 1] = y; L.pos[i * 3 + 2] = z; L.vel[i * 3] = vx; L.vel[i * 3 + 1] = vy; L.vel[i * 3 + 2] = vz;
    L.life[i] = life; L.age[i] = 0; L.grav[i] = grav; L.drag[i] = drag; L.c0[i * 4] = c[0]; L.c0[i * 4 + 1] = c[1]; L.c0[i * 4 + 2] = c[2]; L.c0[i * 4 + 3] = a; L.dirty = true;
    STATS.spawned++;
  }
  // burst helper: n particles around (x,y,z), spherical speed sp, upward bias up
  burst(layer, x, y, z, n, sp, life, c, o = {}) {
    n = Math.max(1, Math.round(n * (this.low ? .45 : 1)));
    for (let i = 0; i < n; i++) {
      const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u), k = sp * (.4 + Math.random() * .6);
      const fl = o.flat ? .15 : 1, r = o.r || 0, rx = (Math.random() * 2 - 1) * r, rz = (Math.random() * 2 - 1) * r;
      this.p(layer, x + rx, y + (o.ry ? Math.random() * o.ry : 0), z + rz, Math.cos(a) * s * k, (u * fl + (o.up || 0)) * k, Math.sin(a) * s * k, life * (.6 + Math.random() * .4), o.mix && Math.random() < .5 ? o.mix : c, o.a ?? 1, o.grav || 0, o.drag ?? 1.2);
    }
  }
  // a mesh that lives `life` seconds; f(mesh, k 0..1, dt) animates it. Materials are per effect (opacity), geometry shared.
  mesh(geo, color, life, f, o = {}) {
    const T = this.T, m = new T.MeshBasicMaterial({ color, transparent: true, opacity: o.opacity ?? 1, depthWrite: false, side: T.DoubleSide, blending: o.normal ? T.NormalBlending : T.AdditiveBlending });
    if (o.back) m.side = T.BackSide; const me = new T.Mesh(typeof geo === "string" ? this.geo[geo] : geo, m); me.userData.bake = false; me.renderOrder = o.normal ? 2 : 5; me.frustumCulled = !o.always;
    (o.parent || this.scene).add(me); const e = { me, life, t: 0, f, own: typeof geo !== "string" && !o.sharedGeo, parent: o.parent || this.scene };
    this.fx.push(e); STATS.meshes++; STATS.peakMeshes = Math.max(STATS.peakMeshes, this.fx.length); return me;
  }
  // a timed callback chain without a mesh (sequenced effects)
  later(delay, fn) { this.fx.push({ me: null, life: delay, t: 0, f: null, done: fn }); }
  ring(x, y, z, r0, r1, life, color, o = {}) {
    const m = this.mesh("ring", color, life, (me, k) => { const r = r0 + (r1 - r0) * (o.ease === "in" ? k * k : 1 - (1 - k) * (1 - k)); me.scale.set(r, r, r); me.material.opacity = (o.a ?? .9) * (1 - k); }, o);
    m.position.set(x, y, z); m.rotation.x = -Math.PI / 2; return m;
  }
  flat(geo, color, life, f, x, y, z, o) { const m = this.mesh(geo, color, life, f, o); m.position.set(x, y, z); m.rotation.x = -Math.PI / 2; return m; }
  // jagged bolt from a to b as a camera-facing-ish ribbon (two crossed strips), one mesh
  bolt(a, b, color, life, w = .12, seg = 8, jit = .6) {
    const T = this.T, pts = [];
    for (let i = 0; i <= seg; i++) { const k = i / seg, j = i === 0 || i === seg ? 0 : jit; pts.push([a.x + (b.x - a.x) * k + (Math.random() - .5) * j, a.y + (b.y - a.y) * k + (Math.random() - .5) * j * .4, a.z + (b.z - a.z) * k + (Math.random() - .5) * j]); }
    const arr = [];
    for (let i = 0; i < seg; i++) { const p = pts[i], q = pts[i + 1]; for (const [dx, dz] of [[w, 0], [0, w]]) arr.push(p[0] - dx, p[1], p[2] - dz, p[0] + dx, p[1], p[2] + dz, q[0] + dx, q[1], q[2] + dz, p[0] - dx, p[1], p[2] - dz, q[0] + dx, q[1], q[2] + dz, q[0] - dx, q[1], q[2] - dz); }
    const g = new this.BG(); g.setAttribute("position", new this.BA(new Float32Array(arr), 3));
    return this.mesh(g, color, life, (m, k) => { m.material.opacity = (k < .15 ? 1 : 1 - k) * (Math.random() < .2 ? .5 : 1); }, { always: true });
  }
  update(dt) {
    this.t += dt;
    for (const k in this.L) {
      const L = this.L[k]; if (!L.n && !L.dirty) continue; let live = 0;
      for (let i = 0; i < L.cap; i++) {
        if (!(L.life[i] > 0)) continue; L.age[i] += dt; const a = L.age[i] / L.life[i];
        if (a >= 1) { L.life[i] = 0; L.pos[i * 3 + 1] = -9999; L.col[i * 4 + 3] = 0; continue; }
        live++; const d = Math.max(0, 1 - L.drag[i] * dt);
        L.vel[i * 3] *= d; L.vel[i * 3 + 2] *= d; L.vel[i * 3 + 1] = L.vel[i * 3 + 1] * d - L.grav[i] * dt;
        L.pos[i * 3] += L.vel[i * 3] * dt; L.pos[i * 3 + 1] += L.vel[i * 3 + 1] * dt; L.pos[i * 3 + 2] += L.vel[i * 3 + 2] * dt;
        const f = a < .12 ? a / .12 : 1 - (a - .12) / .88;
        L.col[i * 4] = L.c0[i * 4]; L.col[i * 4 + 1] = L.c0[i * 4 + 1]; L.col[i * 4 + 2] = L.c0[i * 4 + 2]; L.col[i * 4 + 3] = L.c0[i * 4 + 3] * f;
      }
      L.n = live; L.g.attributes.position.needsUpdate = true; L.g.attributes.color.needsUpdate = true; L.dirty = false;
      STATS.peak[k] = Math.max(STATS.peak[k] || 0, live);
    }
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const e = this.fx[i]; e.t += dt; const k = Math.min(1, e.t / e.life);
      if (e.me && e.f) { try { e.f(e.me, k, dt); } catch (x) {} }
      if (e.tk) { try { e.tk(k, dt); } catch (x) {} }
      if (k >= 1) { this.fx.splice(i, 1); if (e.me) { e.parent.remove(e.me); e.me.material.dispose(); if (e.own) e.me.geometry.dispose(); } if (e.done) try { e.done(); } catch (x) {} }
    }
  }
  clear() { for (const e of this.fx) if (e.me) { e.parent.remove(e.me); e.me.material.dispose(); if (e.own) e.me.geometry.dispose(); } this.fx.length = 0; for (const k in this.L) { const L = this.L[k]; L.life.fill(0); L.pos.fill(-9999); L.n = 0; L.g.attributes.position.needsUpdate = true; } }
  dispose() { this.clear(); for (const k in this.L) { const L = this.L[k]; this.scene.remove(L.pts); L.g.dispose(); L.pts.material.dispose(); } for (const g of Object.values(this.geo)) g.dispose(); }
}

/* --------------------------------------------------------------- ghosts (afterimages) */
// a cheap copy of a character in its current pose: shared geometry, one shared tinted material, at most 14 meshes
const GHOST_MAT = new Map();
export function ghost(E, model, color, life, o = {}) {
  if (!model || !model.root) return null; const T = E.T;
  let base = GHOST_MAT.get(color); if (!base) { base = new T.MeshBasicMaterial({ color, transparent: true, opacity: .5, depthWrite: false, blending: T.AdditiveBlending }); GHOST_MAT.set(color, base); }
  model.root.updateWorldMatrix(true, true); const g = new T.Group(), meshes = [];
  model.root.traverse((m) => { if (m.isMesh && m.visible && m.geometry && !(m.userData && (m.userData.myth || m.userData.eqfx))) { m.geometry.boundingSphere || m.geometry.computeBoundingSphere(); meshes.push(m); } });
  meshes.sort((a, b) => b.geometry.boundingSphere.radius * b.matrixWorld.getMaxScaleOnAxis() - a.geometry.boundingSphere.radius * a.matrixWorld.getMaxScaleOnAxis());
  const mat = base.clone(); mat.opacity = o.a ?? .5;
  for (const m of meshes.slice(0, E.low ? 8 : 14)) { const c = new T.Mesh(m.geometry, mat); c.matrixAutoUpdate = false; c.matrix.copy(m.matrixWorld); c.userData.myth = 1; c.userData.bake = false; g.add(c); }
  g.userData.myth = 1; E.scene.add(g); STATS.meshes++;
  const off = o.offset || null, a0 = mat.opacity;
  E.fx.push({ me: null, life, t: 0, f: null, tk: (k) => { mat.opacity = a0 * (1 - k) * (o.flicker && Math.random() < .25 ? .4 : 1); if (off) g.position.set(off.x * k, off.y * k, off.z * k); }, done: () => { E.scene.remove(g); mat.dispose(); } });
  return g;
}

/* --------------------------------------------------------------- the effects themselves */
const V3 = (T, x, y, z) => new T.Vector3(x, y, z);
// Crimson Cataclysm, phase 1: chakra spirals into the hand (orb grows, cracks of light). Returns a handle with set(pos, k).
export function cataCharge(E, getHand, dur) {
  const T = E.T, orb = E.mesh("sph", 0xe0283c, dur + .05, null, { opacity: .9, always: true }), core = E.mesh("sph", 0xffc0a0, dur + .05, null, { opacity: .8, always: true });
  const shell = E.mesh("sph", 0x3a0610, dur + .05, null, { opacity: .55, normal: true, always: true });
  let t = 0;
  const e = E.fx[E.fx.length - 3]; e.f = (m, k, dt) => {
    t += dt; const p = getHand(); if (!p) return; const r = .08 + .32 * k; m.position.copy(p); m.scale.setScalar(r * (1 + Math.sin(t * 40) * .06));
    core.position.copy(p); core.scale.setScalar(r * .45); shell.position.copy(p); shell.scale.setScalar(r * 1.25);
    const n = E.low ? 1 : 3; for (let i = 0; i < n; i++) { const a = t * 9 + i * 2.1, R = .9 - k * .5; E.p("glow", p.x + Math.cos(a) * R, p.y + Math.sin(a * 1.3) * .3, p.z + Math.sin(a) * R, -Math.cos(a) * R * 3, 0, -Math.sin(a) * R * 3, .28, COL.crimson, .8); }
    if (k > .55 && Math.random() < .5) E.bolt(V3(T, p.x, p.y, p.z), V3(T, p.x + (Math.random() - .5) * r * 3, p.y + (Math.random() - .5) * r * 3, p.z + (Math.random() - .5) * r * 3), 0xff4a40, .08, .02, 3, .15);
  };
  return { orb, stop() { for (const m of [orb, core, shell]) { const x = E.fx.find((f) => f.me === m); if (x) x.t = x.life; } } };
}
// the flying sphere (visual only; position driven by the caller)
export function cataBall(E) {
  const ball = E.mesh("sph", 0xe0283c, 9, null, { opacity: .95, always: true }), core = E.mesh("sph", 0xffd0b0, 9, null, { opacity: .9, always: true });
  ball.scale.setScalar(.45); core.scale.setScalar(.2);
  return { set(p, dt) { ball.position.copy(p); core.position.copy(p); E.p("glow", p.x, p.y, p.z, 0, 0, 0, .35, COL.crimson, .7); if (!E.low || Math.random() < .5) E.p("ember", p.x + (Math.random() - .5) * .4, p.y + (Math.random() - .5) * .4, p.z + (Math.random() - .5) * .4, 0, .6, 0, .5, COL.ember, 1, -.5); if (Math.random() < .4) E.p("smoke", p.x, p.y, p.z, 0, .2, 0, .7, COL.smoke, .45); },
    kill() { for (const m of [ball, core]) { const x = E.fx.find((f) => f.me === m); if (x) x.t = x.life; } } };
}
export function cataBoom(E, p, R) {
  const T = E.T;
  E.mesh("sph", 0xffb08a, .22, (m, k) => { m.scale.setScalar(.5 + k * R * .45); m.material.opacity = 1 - k; }).position.copy(p);
  E.mesh("sph", 0xe0283c, .55, (m, k) => { m.scale.setScalar(.8 + k * R * .8); m.material.opacity = .85 * (1 - k); }).position.copy(p);
  E.ring(p.x, p.y + .08, p.z, .5, R * 1.25, .7, 0xe0283c, { a: 1 }); E.ring(p.x, p.y + .12, p.z, .3, R * .8, .45, 0xffb08a, { a: .8 });
  if (!E.low) E.flat("disc", 0x050203, 1.2, (m, k) => { const s = R * (.5 + k * .7) * (1 + Math.sin(k * 40) * .03); m.scale.set(s, s, s); m.material.opacity = .55 * (1 - k); }, p.x, p.y + .04, p.z, { normal: true });   // brief ground distortion
  E.burst("glow", p.x, p.y + .5, p.z, 40, R * 2.6, .6, COL.crimson, { mix: COL.ember });
  E.burst("ember", p.x, p.y + .4, p.z, 70, R * 2.2, 1.4, COL.ember, { up: .5, grav: 2, mix: COL.hot });
  E.burst("frag", p.x, p.y + .4, p.z, 44, R * 2.4, 1.1, COL.black, { up: .7, grav: 9, drag: .3 });
  E.burst("smoke", p.x, p.y + .4, p.z, 22, R * .9, 1.6, COL.smoke, { up: .5, a: .55, r: R * .3, drag: 1.8 });
  for (let i = 0; i < (E.low ? 2 : 5); i++) { const a = Math.random() * 6.28, r = R * (.4 + Math.random() * .6); E.bolt(V3(T, p.x, p.y + .3, p.z), V3(T, p.x + Math.cos(a) * r, p.y + .2, p.z + Math.sin(a) * r), 0xff3040, .25, .06, 6, .5); }
}
// Heavenfall: raise glow over the caster, dark dome, ground telegraph that fills as the strikes approach
export function hfGather(E, p, dur) {
  E.mesh("sph", 0xe0283c, dur, (m, k) => { m.scale.setScalar(.2 + k * .7); m.material.opacity = .4 + k * .5; }).position.set(p.x, p.y + 3.2, p.z);
  for (let i = 0; i < (E.low ? 8 : 18); i++) E.later(Math.random() * dur, () => E.p("glow", p.x + (Math.random() - .5) * 3, p.y + 1 + Math.random() * 2, p.z + (Math.random() - .5) * 3, 0, 2.5, 0, .4, COL.crimson, .8));
}
export function hfSky(E, c, R, life) {
  const d = E.mesh("dome", 0x0a0306, life, (m, k) => { m.material.opacity = .42 * (k < .12 ? k / .12 : k > .85 ? (1 - k) / .15 : 1); }, { normal: true, back: true, always: true });
  d.position.set(c.x, c.y - .5, c.z); d.scale.set(R * 2.4, R * 1.6, R * 2.4);
  if (!E.low) for (let i = 0; i < 10; i++) E.later(i * life / 10, () => E.burst("smoke", c.x, c.y + 9, c.z, 5, 1.4, 2.2, COL.black, { a: .6, r: R, flat: 1, drag: .4 }));
}
export function hfMark(E, x, y, z, r, life, warn) {
  E.flat("ring", 0xe0283c, life, (me, k) => { me.scale.setScalar(r); me.material.opacity = .35 + .55 * k * (1 + Math.sin(k * 30) * .15); }, x, y + .06, z, { always: true });
  E.flat("disc", warn ? 0x7a0a14 : 0x3a0610, life, (me, k) => { me.scale.setScalar(Math.max(.01, r * k)); me.material.opacity = .45 * k; }, x, y + .05, z, { normal: true, always: true });
}
export function hfStrike(E, x, y, z, r, final) {
  const T = E.T, top = V3(T, x + (Math.random() - .5) * 2, y + 16, z + (Math.random() - .5) * 2), bot = V3(T, x, y + .1, z);
  E.bolt(top, bot, 0xff2a3a, final ? .45 : .3, final ? .3 : .18, 10, 1.4); if (!E.low) E.bolt(top, bot, 0xffd0c0, .16, .05, 10, .9);
  E.mesh("cone", 0xe0283c, .35, (m, k) => { m.scale.set(r * .35 * (1 - k * .5), 16, r * .35 * (1 - k * .5)); m.material.opacity = .6 * (1 - k); }).position.set(x, y + 8, z);
  E.ring(x, y + .1, z, .3, r * (final ? 1.6 : 1.1), final ? .8 : .5, 0xe0283c, { a: 1 });
  E.burst("glow", x, y + .4, z, final ? 36 : 16, r * 2, .5, COL.crimson, { mix: COL.ember });
  E.burst("frag", x, y + .3, z, final ? 36 : 14, r * 2.2, 1, COL.black, { up: .8, grav: 10, drag: .3 });
  E.burst("ember", x, y + .3, z, final ? 50 : 18, r * 1.6, 1.2, COL.ember, { up: .6, grav: 2 });
  if (final) { E.ring(x, y + .14, z, .5, r * 2.6, 1.1, 0xffb08a, { a: .7 }); E.burst("smoke", x, y + .5, z, 18, r, 1.8, COL.smoke, { a: .6, r: r * .4 }); }
}
// Voidstep: ripple at both ends, afterimage at the start, a tear in the air along the path
export function voidRipple(E, p, s = 1, color = 0x9b6cff) {
  const m = E.mesh("ring", color, .55, (me, k) => { const r = (.3 + k * 1.6) * s; me.scale.set(r, r * 1.6, r); me.material.opacity = .9 * (1 - k); }, { always: true }); m.position.set(p.x, p.y + 1.1, p.z);
  const n = E.mesh("ring", 0xdfe2ee, .35, (me, k) => { const r = (.2 + k * 1.1) * s; me.scale.set(r, r * 1.6, r); me.material.opacity = .7 * (1 - k); }, { always: true }); n.position.set(p.x, p.y + 1.1, p.z);
  E.burst("spark", p.x, p.y + 1, p.z, 14 * s, 3 * s, .45, COL.violet, { mix: COL.silver });
  E.burst("frag", p.x, p.y + 1, p.z, 10 * s, 2 * s, .6, COL.ink, { drag: 2 });
  return [m, n];
}
export function voidTrail(E, a, b) {
  const n = E.low ? 8 : 18; for (let i = 0; i <= n; i++) { const k = i / n; E.later(k * .12, () => { E.p("spark", a.x + (b.x - a.x) * k, a.y + 1 + (b.y - a.y) * k, a.z + (b.z - a.z) * k, 0, 0, 0, .5, k % .2 < .1 ? COL.silver : COL.violet, .9); }); }
  E.bolt({ x: a.x, y: a.y + 1.1, z: a.z }, { x: b.x, y: b.y + 1.1, z: b.z }, 0x9b6cff, .3, .04, 10, .25);
}
export function voidSlash(E, p, yaw, big) {
  const T = E.T, L = big ? 3.2 : 1.8, w = big ? .14 : .07, s = Math.sin(yaw), c = Math.cos(yaw), tilt = (Math.random() - .5) * 1.4;
  const a = V3(T, p.x - c * L * .5, p.y + 1 + tilt * .5, p.z + s * L * .5), b = V3(T, p.x + c * L * .5, p.y + 1 - tilt * .5, p.z - s * L * .5);
  E.bolt(a, b, big ? 0xd0b8ff : 0x9b6cff, big ? .35 : .2, w, 4, .05); E.burst("spark", p.x, p.y + 1, p.z, big ? 26 : 8, big ? 5 : 2.5, .35, COL.violet, { mix: COL.silver });
  if (big) { voidRipple(E, p, 1.6); E.ring(p.x, p.y + .1, p.z, .4, 4, .6, 0x9b6cff, { a: .9 }); }
}
// auras (per model; returns {tick(dt, speed), flare(), dispose()})
export function aura(E, model, kind) {
  const ruin = kind === "aura_crimson_ruin"; let t = 0, fl = 0, acc = 0; const root = model.root;
  const tick = (dt, speed, far) => {
    if (!root.parent) return; t += dt; fl = Math.max(0, fl - dt); if (far) return;
    const p = root.position, run = Math.min(1, (speed || 0) / 9), rate = (E.low ? 7 : 15) * (1 + run * .7 + (fl > 0 ? 2.2 : 0)); acc += dt * rate;
    while (acc >= 1) {
      acc -= 1; const a = Math.random() * 6.28, r = .35 + Math.random() * .3;
      if (ruin) {
        const m = Math.random(); if (m < .45) E.p("smoke", p.x + Math.cos(a) * r, p.y + .15, p.z + Math.sin(a) * r, 0, .5 + run * .4, 0, 1.1, COL.smoke, .42, -.1, 1);
        else if (m < .85) E.p("ember", p.x + Math.cos(a) * r, p.y + .3 + Math.random() * 1.2, p.z + Math.sin(a) * r, (Math.random() - .5) * .4, .9 + run, (Math.random() - .5) * .4, .9, Math.random() < .3 ? COL.hot : COL.ember, 1, -.3, .5);
        else E.p("glow", p.x + Math.cos(a) * r * .8, p.y + .4 + Math.random(), p.z + Math.sin(a) * r * .8, 0, .7, 0, .45, COL.crimson, .35);
      } else {
        const m = Math.random(); if (m < .4) E.p("smoke", p.x + Math.cos(a) * r, p.y + .12, p.z + Math.sin(a) * r, Math.cos(a) * .2, .25, Math.sin(a) * .2, 1, COL.ink, .5, 0, 1);
        else if (m < .75) E.p("frag", p.x + Math.cos(a) * r * 1.2, p.y + .3 + Math.random() * 1.4, p.z + Math.sin(a) * r * 1.2, 0, .3, 0, .9, COL.deep, .9, 0, 1.5);
        else E.p("spark", p.x + Math.cos(a) * r, p.y + .4 + Math.random() * 1.2, p.z + Math.sin(a) * r, 0, .35, 0, .5, Math.random() < .4 ? COL.silver : COL.violet, .8);
      }
    }
    const rk = ruin ? .9 : 1.6; if (((t % rk) < dt) && !E.low) {   // periodic distortion ring at the feet
      E.flat("ring", ruin ? 0x7a0a14 : 0x9b6cff, ruin ? .9 : 1.2, (me, k) => { me.scale.setScalar(.4 + k * .7); me.material.opacity = .35 * (1 - k); }, p.x, p.y + .05, p.z);
    }
  };
  return { tick, flare() { fl = .9; const p = root.position; ruin ? E.burst("ember", p.x, p.y + 1, p.z, 20, 3, .8, COL.ember, { up: .5 }) : voidRipple(E, p, .8); }, dispose() {} };
}
// elimination: dark dissolve at the target (box sampled), flash, fade
export function elim(E, pos, kind, h = 1.8) {
  const ruin = kind === "elim_ruin", c1 = ruin ? COL.crimson : COL.violet, c2 = ruin ? COL.blood : COL.deep;
  E.mesh("sph", ruin ? 0xffb08a : 0xdfe2ee, .18, (m, k) => { m.scale.setScalar(.4 + k * 1.2); m.material.opacity = 1 - k; }).position.set(pos.x, pos.y + h * .55, pos.z);
  const n = E.low ? 14 : 34;
  for (let i = 0; i < n; i++) { const y = pos.y + Math.random() * h, a = Math.random() * 6.28, r = Math.random() * .35; E.later(Math.random() * .25, () => E.p(i % 3 ? "frag" : "glow", pos.x + Math.cos(a) * r, y, pos.z + Math.sin(a) * r, Math.cos(a) * (ruin ? .6 : 1.6), ruin ? .9 : .2, Math.sin(a) * (ruin ? .6 : 1.6), ruin ? .9 : .7, i % 3 ? c2 : c1, .9, ruin ? -.4 : 0, 1)); }
  if (ruin) E.burst("ember", pos.x, pos.y + h * .4, pos.z, 18, 2, .9, COL.ember, { up: .8, ry: h * .6 });
  else { voidRipple(E, { x: pos.x, y: pos.y - .1, z: pos.z }, .9, 0x9b6cff); }
}
// awakening: eruption ring + smoke + lightning (ruin) or expanding violet sphere + ripple (void); ~1.4 s, then gone
export function awaken(E, pos, kind) {
  const T = E.T;
  if (kind === "awaken_ruin") {
    E.ring(pos.x, pos.y + .06, pos.z, .4, 5.5, 1.1, 0xe0283c, { a: 1 }); E.ring(pos.x, pos.y + .1, pos.z, .2, 3.4, .7, 0xffb08a, { a: .8 });
    E.mesh("cone", 0xe0283c, .9, (m, k) => { m.scale.set(1.3 * (1 - k * .4), 6 * (.3 + k), 1.3 * (1 - k * .4)); m.position.y = pos.y + 3 * (.3 + k); m.material.opacity = .55 * (1 - k); }).position.set(pos.x, pos.y, pos.z);
    E.burst("smoke", pos.x, pos.y + .3, pos.z, 26, 3, 1.6, COL.smoke, { a: .6, flat: 1, drag: 1.4 });
    E.burst("ember", pos.x, pos.y + .3, pos.z, 50, 5, 1.3, COL.ember, { up: 1, grav: 2.5 });
    for (let i = 0; i < (E.low ? 2 : 6); i++) E.later(i * .12, () => { const a = Math.random() * 6.28, r = 1 + Math.random() * 3; E.bolt(V3(T, pos.x, pos.y + 4 + Math.random() * 3, pos.z), V3(T, pos.x + Math.cos(a) * r, pos.y, pos.z + Math.sin(a) * r), 0xff2a3a, .22, .07, 7, .9); });
  } else {
    E.mesh("sph", 0x9b6cff, 1, (m, k) => { m.scale.setScalar(.5 + k * 4.5); m.material.opacity = .45 * (1 - k); }).position.set(pos.x, pos.y + 1, pos.z);
    E.mesh("sph", 0x0d0a14, .8, (m, k) => { m.scale.setScalar(.3 + k * 2.6); m.material.opacity = .5 * (1 - k); }, { normal: true }).position.set(pos.x, pos.y + 1, pos.z);
    voidRipple(E, pos, 2.2); E.later(.25, () => voidRipple(E, pos, 1.4, 0xdfe2ee));
    E.burst("frag", pos.x, pos.y + 1, pos.z, 40, 5, 1.1, COL.ink, { drag: 1.5 }); E.burst("spark", pos.x, pos.y + 1, pos.z, 40, 6, .9, COL.violet, { mix: COL.silver });
  }
}
// sword resonance pulse (crimson) / spatial ripple (void) at a world point
export function swordPulse(E, p, kind) { kind === "sw_kurogane" ? (E.burst("glow", p.x, p.y, p.z, 10, 2, .3, COL.crimson), E.burst("ember", p.x, p.y, p.z, 12, 2.5, .6, COL.ember, { up: .3 })) : voidRipple(E, { x: p.x, y: p.y - 1.1, z: p.z }, .6); }
export function swordImpact(E, p, kind) { kind === "sw_kurogane" ? (E.burst("spark", p.x, p.y, p.z, 8, 3.5, .25, COL.crimson, { mix: COL.hot }), E.burst("frag", p.x, p.y, p.z, 6, 3, .5, COL.black, { grav: 8 })) : (E.burst("spark", p.x, p.y, p.z, 8, 3.5, .25, COL.violet, { mix: COL.silver }), E.burst("frag", p.x, p.y, p.z, 5, 2, .5, COL.deep, { drag: 2 })); }

// draw-call / particle budget per effect (reported in README; checked by the tests)
export const BUDGET = {
  jt_crimson_cataclysm: { meshes: 8 + 5, particles: 40 + 70 + 44 + 22 + 60 },
  jt_heavenfall: { meshes: 3 + 5 * 6 + 2, particles: 5 * 60 + 140 },
  jt_voidstep: { meshes: 4 + 2 + 1 + 14, particles: 48 + 18 },
  jt_thousandfold: { meshes: 3 * 14 + 8 * 1 + 4, particles: 8 * 16 + 60 },
  aura: { meshes: 1, particles: 18 },
  elim: { meshes: 3, particles: 52 },
  awaken: { meshes: 10, particles: 116 },
};
