// bwanim259.js: Bleach world Shikai / Bankai transformation animations, first pass (hidden SL2 build m259, marker qj259).
// OFF BY DEFAULT. bw.js only imports this file when localStorage slBwAnim === "1" (or window.SL_BWANIM === true), and only
// inside the Bleach world (bw.js itself only runs there, behind slWorld === "bleach" and slBlLocked). With the flag off the
// file is never fetched and the game is byte for byte the m258 game.
// It reuses the SL1 systems in bw_sr3.js instead of copying them: startRelease / relTick (the release timeline and its
// effects), syncSword + SLbkSword (blade and Bankai ring), shake(), cineLock, the combat controller (ctl) and cb.hit.
// It only wraps those methods on the live instance (window.__sr.sr) and adds code VFX on top. No downloaded assets.
// Node tests import this file without THREE or a DOM: everything at top level is pure; THREE is only touched in attach().

// ---------- pure core (tested in node) ----------
export const FLAG_KEY = "slBwAnim";
export const LOD_FLASH_M = 30;          // past this a remote transform is flash only
export const MAX_FULL = 2;              // full transforms on screen at once
export const PARTICLE_CAP = 300;        // low tier hard cap (never more)
export const PARTICLE_CAP_LITE = 160;
export const DMG_TAKEN = 0.25;          // player takes 25% damage (no knock, no stun) while transforming
export const REMOTE_AURA_S = 8;         // remote aura loops this long unless a stop message arrives

// Release timelines. Same shape as bw_sr3.js qs (dur, phases, voiceAt, burstAt, pillar, ring) so relTick runs them as is.
export const TL = {
  shikai: { dur: 2.0, phases: [["stance", 0], ["draw", 0.35], ["raise", 0.8], ["call", 1.0], ["burst", 1.2], ["pose", 1.4]],
    voiceAt: 0.95, burstAt: 1.2, pillar: 26, ring: 9, hitStop: 0.06, shake: 0.55, pull: 2.5, orbit: 0, ringR: 7, pillarH: 9 },
  bankai: { dur: 4.0, phases: [["stance", 0], ["draw", 0.6], ["raise", 1.5], ["call", 2.1], ["burst", 2.6], ["pose", 2.9]],
    voiceAt: 2.0, burstAt: 2.6, pillar: 80, ring: 22, line: "Bankai!", later: true, hitStop: 0.085, shake: 0.9, pull: 5, orbit: 1.1, ringR: 16, pillarH: 22 }
};
export const BEATS = ["anticipation", "buildup", "release", "reveal", "aura"];
export const RELEASE_WIN = 0.25;        // the release beat lasts this long after burstAt

export function beatAt(kind, t) {
  const L = TL[kind]; if (!L) return { beat: "none", k: 0 };
  const a = L.phases[1][1], b = L.burstAt, r = b + RELEASE_WIN;
  if (t < 0) return { beat: "none", k: 0 };
  if (t < a) return { beat: "anticipation", k: t / a };
  if (t < b) return { beat: "buildup", k: (t - a) / (b - a) };
  if (t < r) return { beat: "release", k: (t - b) / RELEASE_WIN };
  if (t < L.dur) return { beat: "reveal", k: (t - r) / (L.dur - r) };
  return { beat: "aura", k: 0 };
}
// hit-stop: game time runs at 5% for hitStop seconds right at the burst (50 to 90 ms)
export function hitStopScale(kind, t) { const L = TL[kind]; return L && t >= L.burstAt && t < L.burstAt + L.hitStop ? 0.05 : 1; }
// screen flash alpha: ramps up 40 ms before the burst, peaks on it (the blade swap happens here), gone 180 ms later
export function flashAlpha(kind, t) {
  const L = TL[kind]; if (!L) return 0; const d = t - L.burstAt;
  if (d < -0.04 || d > 0.18) return 0; return d < 0 ? 1 + d / 0.04 : Math.max(0, 1 - d / 0.18);
}
// camera trauma: shake offset = trauma^2 * max, trauma decays 1.6 per second
export function shakeAmt(trauma) { const x = Math.max(0, Math.min(1, trauma)); return x * x; }
export function decayTrauma(trauma, dt) { return Math.max(0, trauma - 1.6 * dt); }
// reveal camera: extra distance (pull-out) and orbit yaw offset, eased in over the reveal, eased back over 0.6 s of aura
export function camRig(kind, t) {
  const L = TL[kind]; if (!L) return { dist: 0, yaw: 0 };
  const r0 = L.burstAt, ease = (x) => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
  let k = ease((t - r0) / (L.dur - r0));
  if (t > L.dur) k = 1 - ease((t - L.dur) / 0.6);
  return { dist: L.pull * k, yaw: L.orbit * (t > L.dur ? 1 : k) * (t > L.dur ? k : 1) };
}

// Light combo swing: windup 0.15 / active 0.10 / recovery 0.25 (0.50 s). The SL1 table bs[n] (hit at .11, end .34 for the
// first three hits) is kept; the controller's clock is time-scaled so its hit lands at the end of the new windup.
export const SWING = { windup: 0.15, active: 0.10, recovery: 0.25 };
export function swingPhase(t) {
  const w = SWING.windup, a = w + SWING.active, e = a + SWING.recovery;
  if (t < w) return { ph: "windup", k: t / w }; if (t < a) return { ph: "active", k: (t - w) / SWING.active };
  if (t < e) return { ph: "recovery", k: (t - a) / SWING.recovery }; return { ph: "done", k: 1 };
}
// dt scale for the SL1 controller so (hit .11 of .34) plays as (hit .15 of .50)
export function swingDtScale(ctlT, hit = 0.11, d = 0.34) {
  const total = SWING.windup + SWING.active + SWING.recovery;
  return ctlT < hit ? hit / SWING.windup : (d - hit) / (total - SWING.windup);
}

// Pool: fixed size, never allocates past n, counts everything so tests can prove reuse.
export class Pool {
  constructor(make, n, reset) { this.free = []; this.all = []; this.n = n; this.made = 0; this.gets = 0; this.misses = 0; this.reset = reset || null;
    for (let i = 0; i < n; i++) { const o = make(i); this.all.push(o); this.free.push(o); this.made++; } }
  get() { const o = this.free.pop(); if (!o) { this.misses++; return null; } this.gets++; return o; }
  put(o) { if (!o || this.free.includes(o) || !this.all.includes(o)) return false; this.reset && this.reset(o); this.free.push(o); return true; }
  get inUse() { return this.n - this.free.length; }
}

// Particle budget: a ring of slots, at most cap alive.
export class Particles {
  constructor(cap) { this.cap = Math.min(cap, PARTICLE_CAP); this.alive = 0; this.life = new Float32Array(this.cap); this.head = 0; this.peak = 0; }
  spawn(n) { let got = 0; for (let i = 0; i < n; i++) { const s = this.head; this.head = (this.head + 1) % this.cap;
      if (this.life[s] <= 0) this.alive++; this.life[s] = 1; got++; }
    this.peak = Math.max(this.peak, this.alive); return got; }
  tick(dt, rate = 1.4) { for (let i = 0; i < this.cap; i++) if (this.life[i] > 0) { this.life[i] -= dt * rate; if (this.life[i] <= 0) { this.life[i] = 0; this.alive--; } } }
}

// Who gets a full transform: the local player always; remotes only inside 30 m and while fewer than 2 are full.
// When the local player starts and 2 remotes are full, the oldest remote is demoted to its aura only.
export class Slots {
  constructor() { this.full = []; }   // ids, oldest first
  admit(id, isLocal, dist) {
    const demote = [];
    if (this.full.includes(id)) this.release(id);
    if (!isLocal && !(dist <= LOD_FLASH_M)) return { mode: "flash", demote };
    if (this.full.length >= MAX_FULL) {
      if (!isLocal) return { mode: "flash", demote };
      const victim = this.full.find((x) => x !== "local"); if (victim !== undefined) { this.release(victim); demote.push(victim); }
    }
    this.full.push(id); return { mode: "full", demote };
  }
  release(id) { const i = this.full.indexOf(id); if (i >= 0) this.full.splice(i, 1); }
}

// Netcode: only "player X began transform T at time S" (plus a stop). The cinematic itself is local on every client.
export function encodeBegin(id, kind, sMs, elem, pos) {
  return { t: "bwx", v: 1, p: String(id), k: kind === "bankai" ? 2 : kind === "shikai" ? 1 : 0, s: Math.round(sMs), e: String(elem || ""),
    q: pos ? [+(+pos.x).toFixed(2), +(+pos.y).toFixed(2), +(+pos.z).toFixed(2)] : null };
}
export function decode(m) {
  if (!m || m.t !== "bwx" || m.v !== 1 || typeof m.p !== "string" || !Number.isFinite(m.s)) return null;
  const kind = m.k === 2 ? "bankai" : m.k === 1 ? "shikai" : m.k === 0 ? "stop" : null; if (!kind) return null;
  const q = Array.isArray(m.q) && m.q.length === 3 && m.q.every(Number.isFinite) ? { x: m.q[0], y: m.q[1], z: m.q[2] } : null;
  return { id: m.p, kind, s: m.s, elem: m.e || "", pos: q };
}
// a late remote client skips ahead: start offset in seconds, or "aura" when the cinematic is already over
export function lateStart(kind, sMs, nowMs) {
  const L = TL[kind]; if (!L) return null; const off = Math.max(0, (nowMs - sMs) / 1000);
  if (off >= L.dur) return { aura: true, t: L.dur, flash: false };
  return { aura: false, t: off, flash: off <= L.burstAt + 0.18 };
}

// Blade shapes, one per Zanpakuto element (at least 3 distinct procedural outlines). Outline = [x, z] points, z along the blade.
export const BLADES = {
  katana: (L) => [[0, 0], [0.035, 0], [0.04, L * 0.5], [0.03, L * 0.9], [0, L * 1.02], [-0.02, L * 0.85], [-0.025, L * 0.4], [-0.02, 0]],
  cleaver: (L) => { const p = [[-0.03, 0], [0.11, 0], [0.13, L * 0.9], [0.06, L * 1.0]]; for (let i = 0; i < 6; i++) { const z = L * (0.9 - i * 0.14); p.push([-0.06, z], [-0.03, z - L * 0.07]); } p.push([-0.03, 0.02]); return p; },
  crescent: (L) => [[0, 0], [0.035, 0], [0.045, L * 0.6], [0.12, L * 0.82], [0.16, L * 1.02], [0.06, L * 0.95], [0.0, L * 0.88], [-0.03, L * 0.5], [-0.02, 0]],
  twin: (L) => [[-0.03, 0], [0.03, 0], [0.035, L * 0.7], [0.07, L * 1.0], [0.035, L * 0.86], [0, L * 0.78], [-0.035, L * 0.86], [-0.07, L * 1.0], [-0.035, L * 0.7]]
};
export const BLADE_BY_ELEM = { fire: "cleaver", water: "crescent", lightning: "twin", ice: "katana", speed: "katana", gravity: "cleaver",
  shadow: "crescent", blood: "twin", illusion: "crescent", spatial: "twin" };
export function bladeFor(elem) { return BLADE_BY_ELEM[elem] || "katana"; }

export function flagOn(ls, g) {
  try { if (g && g.SL_BWANIM === true) return true; return !!ls && ls.getItem(FLAG_KEY) === "1"; } catch (e) { return false; }
}

// ---------- shaders ----------
const NOISE = `float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}`;
const VS = `varying vec2 vUv;varying vec3 vN;varying vec3 vV;void main(){vUv=uv;vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}`;
const FS_PILLAR = `uniform float uT,uOp;uniform vec3 uC,uC2;varying vec2 vUv;varying vec3 vN;varying vec3 vV;${NOISE}
void main(){float fr=pow(1.-abs(dot(vN,vV)),1.6);float n=vn(vec2(vUv.x*8.,vUv.y*3.-uT*2.6))*.65+vn(vec2(vUv.x*19.,vUv.y*7.-uT*4.1))*.35;
float a=(.25+fr)*(.35+n)*smoothstep(1.,.55,vUv.y)*smoothstep(0.,.06,vUv.y)*uOp;gl_FragColor=vec4(mix(uC,uC2,n)*a,a);}`;
const FS_RING = `uniform float uP,uOp;uniform vec3 uC;varying vec2 vUv;
void main(){float e=smoothstep(0.,.35,vUv.y)*smoothstep(1.,.6,vUv.y);float a=e*(1.-uP)*uOp;gl_FragColor=vec4(uC*a,a);}`;
const FS_AURA = `uniform float uT,uOp;uniform vec3 uC;varying vec2 vUv;varying vec3 vN;varying vec3 vV;${NOISE}
void main(){float fr=pow(1.-abs(dot(vN,vV)),2.4);float n=vn(vec2(vUv.x*10.,vUv.y*6.-uT*1.8));float a=fr*(.55+.45*n)*(.8+.2*sin(uT*6.))*uOp;gl_FragColor=vec4(uC*a,a);}`;
const FS_FLASH = `uniform float uOp;uniform vec3 uC;varying vec2 vUv;void main(){float d=length(vUv-.5)*2.;float a=smoothstep(1.,0.,d)*uOp;gl_FragColor=vec4(mix(vec3(1.),uC,d)*a,a);}`;
const FS_RIBBON = `uniform vec3 uC;varying vec2 vUv;void main(){float a=vUv.x*smoothstep(0.,.3,vUv.y)*smoothstep(1.,.7,vUv.y);gl_FragColor=vec4(uC*a,a);}`;
const VS_PTS = `attribute float aLife;attribute vec3 aCol;varying float vL;varying vec3 vC;void main(){vL=aLife;vC=aCol;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=aLife>0.?(22.*aLife)/max(1.,-mv.z)*6.:0.;gl_Position=projectionMatrix*mv;}`;
const FS_PTS = `varying float vL;varying vec3 vC;void main(){if(vL<=0.)discard;float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,0.,d)*vL;gl_FragColor=vec4(vC*a,a);}`;

// ---------- THREE side ----------
export function attach(host) {
  const g = host.T3, R = { on: false };
  if (!g || !flagOn(globalThis.localStorage, globalThis)) return { onEnter() {}, onExit() {}, update() {}, late() {} };
  const lite = !!host.lite;
  const add = (o) => { o.visible = false; o.frustumCulled = false; o.renderOrder = 20; host.scene.add(o); return o; };
  const uni = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }]));
  const mat = (fs, u, vs = VS) => new g.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: uni(u), transparent: true,
    depthWrite: false, blending: g.AdditiveBlending, side: g.DoubleSide });
  const C = (hex) => new g.Color(hex);
  // pools (2 full transforms + flash-only extras). Geometry is shared and kept; nothing is disposed or rebuilt mid-game.
  const gPillar = new g.CylinderGeometry(1, 1.25, 1, 24, 1, true); gPillar.translate(0, 0.5, 0);
  const gRing = new g.RingGeometry(0.82, 1, 48, 1); gRing.rotateX(-Math.PI / 2);
  const gAura = new g.SphereGeometry(1, 20, 14); const gFlash = new g.PlaneGeometry(1, 1);
  const pools = {
    pillar: new Pool(() => add(new g.Mesh(gPillar, mat(FS_PILLAR, { uT: 0, uOp: 0, uC: C(0xffffff), uC2: C(0xffffff) }))), MAX_FULL),
    ring: new Pool(() => add(new g.Mesh(gRing, mat(FS_RING, { uP: 0, uOp: 0, uC: C(0xffffff) }))), MAX_FULL * 2),
    aura: new Pool(() => add(new g.Mesh(gAura, mat(FS_AURA, { uT: 0, uOp: 0, uC: C(0xffffff) }))), MAX_FULL + 4),
    flash: new Pool(() => add(new g.Mesh(gFlash, mat(FS_FLASH, { uOp: 0, uC: C(0xffffff) }))), 6)
  };
  for (const p of Object.values(pools)) p.reset = (o) => { o.visible = false; };
  // particles: one Points object, one draw call
  const cap = lite ? PARTICLE_CAP_LITE : PARTICLE_CAP, PB = new Particles(cap);
  const pPos = new Float32Array(cap * 3), pVel = new Float32Array(cap * 3), pLife = new Float32Array(cap), pCol = new Float32Array(cap * 3);
  const pg = new g.BufferGeometry(); pg.setAttribute("position", new g.BufferAttribute(pPos, 3)); pg.setAttribute("aLife", new g.BufferAttribute(pLife, 1));
  pg.setAttribute("aCol", new g.BufferAttribute(pCol, 3));
  const pts = add(new g.Points(pg, new g.ShaderMaterial({ vertexShader: VS_PTS, fragmentShader: FS_PTS, transparent: true, depthWrite: false, blending: g.AdditiveBlending })));
  pts.visible = true;
  const burstParticles = (pos, n, col, speed, up) => {
    const c = C(col); n = Math.min(n, cap);
    for (let i = 0; i < n; i++) { const s = PB.head; PB.spawn(1); pLife[s] = 1; const a = Math.random() * 6.283, r = Math.random();
      pPos.set([pos.x + Math.cos(a) * r, pos.y + 0.3 + Math.random() * 1.6, pos.z + Math.sin(a) * r], s * 3);
      pVel.set([Math.cos(a) * speed * (0.4 + r), up * (0.3 + Math.random()), Math.sin(a) * speed * (0.4 + r)], s * 3); pCol.set([c.r, c.g, c.b], s * 3); }
  };
  // ribbon slash trail: 16 segments, one strip, pooled (single)
  const SEG = 16, rPos = new Float32Array(SEG * 2 * 3), rUv = new Float32Array(SEG * 2 * 2), rIdx = [];
  for (let i = 0; i < SEG; i++) { rUv.set([1 - i / (SEG - 1), 0, 1 - i / (SEG - 1), 1], i * 4); if (i < SEG - 1) { const a = i * 2; rIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const rg = new g.BufferGeometry(); rg.setAttribute("position", new g.BufferAttribute(rPos, 3)); rg.setAttribute("uv", new g.BufferAttribute(rUv, 2)); rg.setIndex(rIdx);
  const ribbon = add(new g.Mesh(rg, mat(FS_RIBBON, { uC: C(0xffffff) }, `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`)));
  const trail = { on: false, n: 0, t: 0, last: null };
  // DOM screen flash for the local player (one div, reused)
  let flashDiv = null;
  try { if (typeof document !== "undefined") { flashDiv = document.createElement("div");
    flashDiv.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:40;opacity:0;background:#fff;mix-blend-mode:screen";
    document.body.appendChild(flashDiv); } } catch (e) { flashDiv = null; }
  // precompile every shader once, at entry, so the first release never stalls
  const precompile = () => { try { const all = [...pools.pillar.all, ...pools.ring.all, ...pools.aura.all, ...pools.flash.all, ribbon];
      all.forEach((o) => (o.visible = true)); host.renderer && host.renderer.compile(host.scene, host.camera); all.forEach((o) => (o.visible = false)); R.compiled = true; } catch (e) { R.compiled = false; } };

  const slots = new Slots(), active = new Map(); // id -> transform
  let trauma = 0, camApplied = { dist: 0, yaw: 0 }, sr = null;
  const elemCol = (elem) => { try { const t = host.app && host.app.bwElem; return t && t[elem]; } catch (e) { return null; } };
  const colsFor = (tr) => { const s = tr.local && sr && sr.zp ? sr.zp.type : tr.elem; const c = tr.cols || elemCol(s); return c || [0x7fd4ff, 0xe8f6ff]; };

  function start(id, kind, isLocal, pos, t0, elem, cols, dist) {
    stop(id);
    const L = TL[kind]; if (!L) return null;
    const ad = slots.admit(id, isLocal, dist); for (const d of ad.demote) { const o = active.get(d); if (o) { freeFull(o); o.mode = "flash"; } }
    const tr = { id, kind, local: isLocal, pos: { x: pos.x, y: pos.y, z: pos.z }, t: t0, mode: ad.mode, elem, cols, fx: {}, aura: null, auraT: 0 };
    if (tr.mode === "full") { tr.fx.pillar = pools.pillar.get(); tr.fx.ring = pools.ring.get(); tr.fx.ring2 = pools.ring.get(); }
    active.set(id, tr); return tr;
  }
  function freeFull(tr) { for (const k of Object.keys(tr.fx)) { const p = k.startsWith("ring") ? pools.ring : pools[k]; p && p.put(tr.fx[k]); } tr.fx = {}; slots.release(tr.id); }
  function stop(id) { const tr = active.get(id); if (!tr) return; freeFull(tr); tr.fx.flash && pools.flash.put(tr.fx.flash); tr.aura && pools.aura.put(tr.aura); active.delete(id); }

  function tickOne(tr, dt) {
    const L = TL[tr.kind], [c1, c2] = colsFor(tr), p = tr.pos, t = (tr.t += dt), cam = host.camera, B = beatAt(tr.kind, t);
    if (tr.local && sr && sr.A) { p.x = sr.A.pos.x; p.y = sr.A.pos.y; p.z = sr.A.pos.z; }
    else if (globalThis.SLbwAnimNet && globalThis.SLbwAnimNet.pos) { const q = globalThis.SLbwAnimNet.pos(tr.id); q && (p.x = q.x, p.y = q.y, p.z = q.z); }
    // flash (every mode): DOM overlay for the local player, a billboard for others
    const fa = flashAlpha(tr.kind, t);
    if (tr.local && flashDiv) { flashDiv.style.background = "#" + c2.toString(16).padStart(6, "0"); flashDiv.style.opacity = String(fa * 0.85); }
    else if (fa > 0) { tr.fx.flash = tr.fx.flash || pools.flash.get(); const f = tr.fx.flash; if (f) { f.visible = true; f.position.set(p.x, p.y + 1.3, p.z);
        cam && f.quaternion.copy(cam.quaternion); f.scale.setScalar(tr.mode === "full" ? 7 : 4); f.material.uniforms.uOp.value = fa; f.material.uniforms.uC.value.setHex(c1); } }
    else if (tr.fx.flash) { pools.flash.put(tr.fx.flash); tr.fx.flash = null; }
    if (tr.mode === "full") {
      const pl = tr.fx.pillar; if (pl) { const up = B.beat === "buildup" ? 0.2 + 0.4 * B.k : B.beat === "release" ? 1 : B.beat === "reveal" ? 1 - B.k : 0;
        pl.visible = up > 0.01; pl.position.set(p.x, p.y, p.z); pl.scale.set(0.6 + up * (tr.kind === "bankai" ? 1.4 : 0.8), L.pillarH * Math.max(0.15, up), 0.6 + up * (tr.kind === "bankai" ? 1.4 : 0.8));
        const u = pl.material.uniforms; u.uT.value = t; u.uOp.value = Math.min(1, up * 1.3); u.uC.value.setHex(c1); u.uC2.value.setHex(c2); }
      [tr.fx.ring, tr.fx.ring2].forEach((rg, i) => { if (!rg) return; const d = t - L.burstAt - i * 0.12, k = d / 0.5; rg.visible = k >= 0 && k < 1;
        if (rg.visible) { rg.position.set(p.x, p.y + 0.05 + i * 0.6, p.z); rg.scale.setScalar(0.3 + k * L.ringR * (i ? 0.7 : 1)); rg.material.uniforms.uP.value = k; rg.material.uniforms.uOp.value = 1; rg.material.uniforms.uC.value.setHex(i ? c2 : c1); } });
      if (B.beat === "anticipation" && Math.random() < dt * 10) burstParticles(p, 2, c2, -1.5, 0.6);
      if (B.beat === "buildup" && Math.random() < dt * 30) burstParticles(p, 3, Math.random() < 0.5 ? c1 : c2, -2.2, 2.4);
      if (!tr.burst && t >= L.burstAt) { tr.burst = 1; burstParticles(p, tr.kind === "bankai" ? 90 : 50, c1, 9, 5); }
    }
    // looping aura from the reveal on
    if (t >= L.burstAt) { tr.aura = tr.aura || pools.aura.get(); const a = tr.aura; if (a) { a.visible = true; a.position.set(p.x, p.y + 1, p.z);
        const s = tr.kind === "bankai" ? 1.35 : 1.1; a.scale.set(0.75 * s, 1.15 * s, 0.75 * s); const u = a.material.uniforms; u.uT.value = t;
        u.uOp.value = Math.min(1, (t - L.burstAt) * 3) * (tr.mode === "full" ? 1 : 0.6); u.uC.value.setHex(c1); } }
    if (t >= L.dur && tr.mode === "full") freeFull(tr);
    // when does the aura end: local = while the release is on, remote = REMOTE_AURA_S or a stop
    if (tr.local) { if (t > L.dur + 0.2 && sr && !(tr.kind === "bankai" ? sr.bk : sr.rel)) stop(tr.id); }
    else if (t > L.dur + REMOTE_AURA_S) stop(tr.id);
  }

  // ---- wrapping the live SL1 instance (only our own player) ----
  function wrapSr() {
    const S = globalThis.__sr && globalThis.__sr.sr; if (!S || S.__bwanim259) return S || null; S.__bwanim259 = 1; sr = S;
    const oStart = S.startRelease, oUpdate = S.update, oSync = S.syncSword;
    S.startRelease = function (kind, done) {
      const prevLock = this.cineLock || 0, r = oStart.call(this, kind, done);
      if (this.relSeq && TL[kind]) {
        // retime the SL1 table in place (same object qs[kind]) so its sound cue and every later release use the new beats
        const q = this.relSeq.tl; if (q && q !== TL[kind] && !q.__bw259) { q.__bw259 = 1; for (const k of ["dur", "phases", "voiceAt", "burstAt"]) q[k] = TL[kind][k]; }
        this.relSeq.tl = TL[kind]; this.cineLock = Math.max(prevLock, TL[kind].dur); trauma = 0;
        const cols = (() => { try { return this.__bwCols ? this.__bwCols() : null; } catch (e) { return null; } })();
        start("local", kind, true, this.A.pos, 0, this.zp && this.zp.type, cols, 0);
        const msg = encodeBegin(myId(), kind, nowMs(), this.zp && this.zp.type, this.A.pos);
        try { globalThis.SLbwAnimNet && globalThis.SLbwAnimNet.send && globalThis.SLbwAnimNet.send(msg); } catch (e) {} }
      return r;
    };
    // hit-stop: our player's world update runs at 5% for 60 / 85 ms right on the burst
    S.update = function (d, m) { const tr = active.get("local"); const sc = tr ? hitStopScale(tr.kind, tr.t) : 1; R.lastScale = sc; return oUpdate.call(this, d * sc, m); };
    // blade swap under the flash: relTick calls syncSword on the burst frame; the SL1 blade is hidden and a procedural outline added
    S.syncSword = function (model) {
      const r = oSync.call(this, model);
      try { const h = model && model.userData_sr && model.userData_sr.holder; if (h && this.rel && this.zp) { const top = h.children[0]; if (top) {
          const base = top.userData && top.userData.bkRing ? top.children[0] : top; base && (base.visible = false);
          const L = ((this.zp.sword && this.zp.sword.len) || 1) * (this.bk ? 1.25 : 1.05); top.add(bladeMesh(bladeFor(this.zp.type), L, colsFor({ local: true })[1])); } } } catch (e) {}
      return r;
    };
    // damage taken while transforming: 25%, no knock, no stun
    const cb = S.cb; if (cb && cb.hit && !cb.__bwanim259) { cb.__bwanim259 = 1; const oHit = cb.hit;
      cb.hit = function (t, e) { if (t && t.isPlayer && active.has("local") && active.get("local").t < TL[active.get("local").kind].dur && e) e = { ...e, dmg: (e.dmg || 0) * DMG_TAKEN, knock: 0, stun: 0 }; return oHit.call(this, t, e); }; }
    // swing timing: rescale the controller clock during the first three light hits
    const ctl = S.ctl; if (ctl && ctl.tick && !ctl.__bwanim259) { ctl.__bwanim259 = 1; const oTick = ctl.tick;
      ctl.tick = function (dt, e, s) { if (this.st === "atk" && (this.n | 0) < 3) { if (!trail.on || trail.st !== this.n) { trail.on = true; trail.st = this.n; trail.t = 0; trail.n = 0; }
          trail.t += dt; dt *= swingDtScale(this.t || 0); } else if (trail.on && this.st !== "atk") trail.on = false;
        return oTick.call(this, dt, e, s); }; }
    return S;
  }
  const bladeCache = {};
  function bladeMesh(kind, L, col) {
    const key = kind + ":" + L.toFixed(2) + ":" + col; let geo = bladeCache[key];
    if (!geo) { const sh = new g.Shape(); BLADES[kind](L).forEach(([x, z], i) => (i ? sh.lineTo(x, z) : sh.moveTo(x, z)));
      geo = new g.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: false }); geo.rotateX(Math.PI / 2); geo.translate(0, 0.006, 0); geo.userData.keep = true; bladeCache[key] = geo; }
    const m = new g.MeshBasicMaterial({ color: col }); m.userData.keep = true; const me = new g.Mesh(geo, m); me.name = "bwanim259Blade"; return me;
  }
  const myId = () => { try { return (host.app && host.app.mp && host.app.mp.id) || "me"; } catch (e) { return "me"; } };
  const nowMs = () => { try { return globalThis.SLbwAnimNet && globalThis.SLbwAnimNet.now ? globalThis.SLbwAnimNet.now() : Date.now(); } catch (e) { return Date.now(); } };

  function tickTrail(dt) {
    if (!trail.on || !sr || !sr.P || !sr.P.model || !sr.P.model.userData_sr) { if (ribbon.visible) { trail.fade = (trail.fade || 1) - dt * 6; if (trail.fade <= 0) ribbon.visible = false; } return; }
    const h = sr.P.model.userData_sr.holder, L = ((sr.zp && sr.zp.sword && sr.zp.sword.len) || 1);
    const sp = swingPhase(trail.t); if (sp.ph === "windup") return;
    const a = new g.Vector3(0, 0, L * 0.25), b = new g.Vector3(0, 0, L * 1.05); h.localToWorld(a); h.localToWorld(b);
    rPos.copyWithin(6, 0, (SEG - 1) * 6); rPos.set([a.x, a.y, a.z, b.x, b.y, b.z], 0);
    if (trail.n < SEG) { for (let i = trail.n; i < SEG; i++) rPos.set([a.x, a.y, a.z, b.x, b.y, b.z], i * 6); trail.n = SEG; }
    rg.attributes.position.needsUpdate = true; rg.computeBoundingSphere(); ribbon.visible = sp.ph !== "done"; trail.fade = 1;
    ribbon.material.uniforms.uC.value.setHex(colsFor({ local: true })[1]);
  }

  const api = {
    receive(m, now) { const d = decode(m); if (!d || d.id === myId()) return null;
      if (d.kind === "stop") { stop(d.id); return "stop"; }
      const ls = lateStart(d.kind, d.s, now === undefined ? nowMs() : now); const cam = host.camera;
      const pos = d.pos || { x: 0, y: 0, z: 0 }, dist = cam ? Math.hypot(cam.position.x - pos.x, cam.position.z - pos.z) : 0;
      const tr = start(d.id, d.kind, false, pos, ls.t, d.elem, null, dist); return tr ? tr.mode : null; },
    stats: () => ({ active: active.size, full: slots.full.slice(), particles: PB.alive, cap: PB.cap, peak: PB.peak, compiled: !!R.compiled,
      pools: Object.fromEntries(Object.entries(pools).map(([k, p]) => [k, { n: p.n, inUse: p.inUse, made: p.made, misses: p.misses }])) }),
    play: (kind) => { const S = wrapSr(); if (S && !S.relSeq && !S.cine) S.startRelease(kind, null); }
  };
  globalThis.SLbwAnim = api;

  return {
    onEnter() { R.on = true; wrapSr(); R.compiled || precompile(); },
    onExit() { R.on = false; for (const id of [...active.keys()]) stop(id); flashDiv && (flashDiv.style.opacity = "0"); unCam(); },
    update(dt) {
      if (!R.on) return; wrapSr();
      // the local transform follows the SL1 release clock exactly while it runs
      const lt = active.get("local"); if (lt && sr && sr.relSeq && sr.relSeq.kind === lt.kind) { const want = sr.relSeq.t; tickOne(lt, Math.max(0, want - lt.t)); }
      else if (lt) tickOne(lt, dt * (R.lastScale || 1));
      for (const tr of active.values()) if (!tr.local) tickOne(tr, dt);
      if (lt && !lt.shook && lt.t >= TL[lt.kind].burstAt) { lt.shook = 1; trauma = Math.min(1, trauma + TL[lt.kind].shake); }
      // particles
      PB.tick(dt); for (let i = 0; i < cap; i++) { pLife[i] = PB.life[i]; if (pLife[i] > 0) { pVel[i * 3 + 1] -= 3 * dt; pPos[i * 3] += pVel[i * 3] * dt; pPos[i * 3 + 1] += pVel[i * 3 + 1] * dt; pPos[i * 3 + 2] += pVel[i * 3 + 2] * dt; } }
      pg.attributes.position.needsUpdate = true; pg.attributes.aLife.needsUpdate = true; pg.attributes.aCol.needsUpdate = true;
      tickTrail(dt);
    },
    late(dt) {
      if (!R.on) return;
      // local camera only (remote clients never touch anyone's camera): reveal pull-out / orbit, then trauma shake
      const lt = active.get("local"), rig = host.rig, cam = host.camera;
      if (rig) { const want = lt ? camRig(lt.kind, lt.t) : { dist: 0, yaw: 0 };
        rig.dist += want.dist - camApplied.dist; rig.yaw += want.yaw - camApplied.yaw; camApplied = want; }
      trauma = decayTrauma(trauma, dt || 0.016);
      if (cam && trauma > 0) { const a = shakeAmt(trauma) * 0.35, tt = performance.now() / 1000;
        cam.position.x += Math.sin(tt * 71) * a; cam.position.y += Math.sin(tt * 53 + 1) * a; cam.position.z += Math.sin(tt * 67 + 2) * a; }
    }
  };
  function unCam() { const rig = host.rig; if (rig) { rig.dist -= camApplied.dist; rig.yaw -= camApplied.yaw; } camApplied = { dist: 0, yaw: 0 }; }
}
