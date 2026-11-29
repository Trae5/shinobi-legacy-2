// bwcrowd.js: ambient people for the Soul Society (Bleach) world.
// Blocky, instanced townsfolk (one draw call per body part, 9 in all) that walk the lanes bw.js publishes
// as api.WALK. Every lane is resampled and checked against the world's colliders and roofs once, so people
// only ever stand on open ground. Pooled near the player: 40 on desktop, 15 on the lite (mobile) path.
// Any failure here only switches the crowd off; the world keeps running.
const PAL = {
  city: { robe: [0x17171c, 0x1d1d24, 0x24242c, 0x15151a], under: [0xf2efe6], low: [0x17171c, 0x202028], sash: [0xf2efe6, 0xe9e4d8], robeLong: 1 },
  noble: { robe: [0xe8d9a0, 0xc9a0dc, 0x9fc7e8, 0xf0b8b8, 0xd8e8c8, 0xf4f1ea], under: [0xf4f1ea], low: [0x6b5a8a, 0x3c4a6e, 0x8a6a4a, 0x5a6e5a], sash: [0xc0141c, 0x2a3f6e, 0xe8d9a0, 0x3a6b4a], robeLong: 1 },
  village: { robe: [0x8a7a5a, 0x6e6a52, 0x9a7b5c, 0x5d6b55, 0xa89470, 0x7b5d48, 0x6a5e74], under: [0xc8b890, 0xb8a888], low: [0x5a4a3a, 0x4a4a3a, 0x6a5a48], sash: [0x4a3b2a, 0x6a5a3a, 0x8a3a2a], robeLong: 0 },
  town: { robe: [0x3d6fb0, 0xd04a3a, 0xf0f0f0, 0x3a8a5a, 0xe8c040, 0x6a4a8a, 0x2a2a2a, 0xf09ab0], under: [0xffffff], low: [0x2a3a5a, 0x3a3a3a, 0x6a5a4a, 0x1e2a44], sash: [0x2a2a2a], robeLong: 0 },
};
PAL.forest = PAL.village;
const SKIN = [0xf2cba8, 0xe8b48e, 0xd09a72, 0xb07a52, 0x8a5a3a, 0xf6d6bc];
const HAIR = [0x1a1414, 0x2a1e16, 0x4a3020, 0x6a4a2a, 0x8a8a8a, 0xd8c8a0, 0x1a1a2a, 0x6a1e1e];
const DENS = { city: 1, noble: .7, village: 1, town: 1.2, forest: .25 };
function rng(s) { let n = s >>> 0 || 1; return () => (n ^= n << 13, n ^= n >>> 17, n ^= n << 5, (n >>> 0) / 4294967296) }
function boxGeo(T, boxes) { // [x,y,z,w,h,d,shade], y is the bottom; one colour attribute so instance colour tints it
  const P = [], N = [], C = [], I = []; let v = 0;
  for (const [x, y, z, w, h, d, sh] of boxes) {
    const x0 = x - w / 2, x1 = x + w / 2, y0 = y, y1 = y + h, z0 = z - d / 2, z1 = z + d / 2;
    const F = [[[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0], .86], [[x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0], [-1, 0, 0], .86],
      [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0], 1], [[x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [0, -1, 0], .7],
      [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], .94], [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], .94]];
    for (const f of F) { const s = sh * f[5]; for (let k = 0; k < 4; k++) P.push(...f[k]), N.push(...f[4]), C.push(s, s, s); I.push(v, v + 1, v + 2, v, v + 2, v + 3), v += 4 }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(N), 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(C), 3)); g.setIndex(I);
  return g;
}
// parts: [name, pivot, boxes (relative to the pivot), colour slot]
const PARTS = [
  ['torso', [0, 0, 0], [[0, .82, 0, .5, .56, .28, 1], [0, 1.3, .1, .2, .1, .06, 1.1]], 'robe'],
  ['skirt', [0, 0, 0], [[0, .14, 0, .56, .7, .34, 1]], 'low'],
  ['sash', [0, 0, 0], [[0, .86, 0, .53, .09, .31, 1]], 'sash'],
  ['head', [0, 1.38, 0], [[0, 0, 0, .3, .32, .3, 1]], 'skin'],
  ['hair', [0, 1.38, 0], [[0, .22, -.02, .33, .14, .34, 1], [0, .04, -.14, .33, .22, .06, 1]], 'hair'],
  ['armL', [-.31, 1.34, 0], [[0, -.56, 0, .14, .58, .16, 1]], 'robe'],
  ['armR', [.31, 1.34, 0], [[0, -.56, 0, .14, .58, .16, 1]], 'robe'],
  ['legL', [-.12, .82, 0], [[0, -.8, 0, .17, .8, .19, 1]], 'low'],
  ['legR', [.12, .82, 0], [[0, -.8, 0, .17, .8, .19, 1]], 'low'],
];
class Crowd {
  constructor(host) {
    this.host = host; this.T = host.T3; this.on = false; this.ok = true; this.agents = []; this.lanes = null; this.t = 0; this.spawnT = 0;
    this.lite = !!host.lite; this.cap = this.lite ? 15 : 40; this.near = this.lite ? 90 : 120; this.far = this.lite ? 120 : 160; this.rnd = rng(9137);
  }
  plugin() { return { update: (d) => this.safe(() => this.update(d)), onEnter: () => this.safe(() => this.enter()), onExit: () => this.safe(() => this.exit()), crowd: this } }
  safe(f) { if (!this.ok) return; try { f() } catch (e) { this.ok = false; try { this.hideAll() } catch (e2) { } console.warn('bleach crowd off', e) } }
  enter() { this.on = true; this.build(); }
  exit() { this.on = false; this.hideAll(); for (const a of this.agents) a.live = false; }
  build() {
    if (this.meshes) { if (this.meshes[0].parent !== this.host.scene) for (const m of this.meshes) this.host.scene.add(m); return }
    const T = this.T, mat = this.host.D && this.host.D.toon ? this.host.D.toon(0xffffff, { vertexColors: true }) : new T.MeshLambertMaterial({ vertexColors: true });
    this.meshes = []; this.part = {};
    for (const [nm, pv, bx, slot] of PARTS) {
      const m = new T.InstancedMesh(boxGeo(T, bx), mat, this.cap); m.frustumCulled = false; m.count = 0; m.userData.crowd = 1;
      m.instanceMatrix.setUsage && T.DynamicDrawUsage && m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      for (let i = 0; i < this.cap; i++) m.setColorAt(i, new T.Color(0xffffff));
      this.part[nm] = { m, pv, slot }; this.meshes.push(m); this.host.scene.add(m);
    }
    for (let i = 0; i < this.cap; i++) this.agents.push({ live: false, i });
    this.own = [];
    this.M = new T.Matrix4(); this.R = new T.Matrix4(); this.L = new T.Matrix4(); this.Q = new T.Matrix4(); this.Z = new T.Matrix4().makeScale(0, 0, 0);
  }
  hideAll() { if (this.meshes) for (const m of this.meshes) { m.count = 0; m.visible = false } }
  // ---- lanes: resampled walk lines, split wherever a sample is blocked, on a roof or off the map
  blocked(x, z) {
    const h = this.host, half = (h.MAP_HALF || 2400) - 90;
    if (!isFinite(x) || !isFinite(z) || Math.abs(x) > half || Math.abs(z) > half) return true;
    const ty = h.terrain(x, z), gy = h.ground(x, z);
    if (!isFinite(gy) || Math.abs(gy - ty) > .7) return true;
    const k = h.kit; if (!k) return false;
    for (const c of k.near(x, z)) {
      if (gy + 1.8 < c.y0 || gy + .2 > c.y1) continue;
      if (c.t === 1) { if (Math.hypot(x - c.x, z - c.z) < c.rad + .45) return true }
      else { const dx = x - c.x, dz = z - c.z, lx = dx * c.cr - dz * c.sr, lz = dx * c.sr + dz * c.cr; if (Math.abs(lx) < c.hx + .45 && Math.abs(lz) < c.hz + .45) return true }
    }
    return false;
  }
  // all lanes at once (tests); in play the same work runs a few ms per frame, nearest walk lines first
  mkLanes() { this.laneGen = null; this.lanesDone = false; this.stepLanes(1e9); }
  stepLanes(budget) {
    if (this.lanesDone) return;
    if (!this.laneGen) {
      const P = this.host.player, px = P && P.pos ? P.pos.x : 0, pz = P && P.pos ? P.pos.z : 0;
      const d = w => { let m = 1e9; for (const p of w.pts) m = Math.min(m, Math.hypot(p[0] - px, p[1] - pz)); return m };
      const W = (this.host.WALK || []).map(w => [d(w), w]).sort((a, b) => a[0] - b[0]).map(e => e[1]);
      this.lanes = []; this.samples = 0; this.laneGen = this.genLanes(W, this.lanes);
    }
    const t0 = performance.now();
    for (;;) {
      const r = this.laneGen.next();
      if (r.done) { this.lanesDone = true; this.laneGen = null; this.samples = this.lanes.reduce((a, l) => a + l.pts.length, 0); return }
      if (performance.now() - t0 > budget) return;
    }
  }
  *genLanes(W, lanes) {
    for (const w of W) {
      const offs = w.w >= 6 ? [-w.w / 3, 0, w.w / 3] : w.w >= 3 ? [-w.w / 4, w.w / 4] : [0];
      for (const off of offs) {
        let cur = [];
        const flush = () => { if (cur.length >= 6) lanes.push({ kind: w.kind, pts: cur, x0: Math.min(...cur.map(p => p[0])), x1: Math.max(...cur.map(p => p[0])), z0: Math.min(...cur.map(p => p[1])), z1: Math.max(...cur.map(p => p[1])) }); cur = [] };
        for (let s = 0; s < w.pts.length - 1; s++) {
          const [ax, az] = w.pts[s], [bx, bz] = w.pts[s + 1], L = Math.hypot(bx - ax, bz - az); if (L < .01) continue;
          const nx = -(bz - az) / L, nz = (bx - ax) / L, k = Math.max(1, Math.round(L / 2));
          for (let q = (s ? 1 : 0); q <= k; q++) {
            const x = ax + (bx - ax) * q / k + nx * off, z = az + (bz - az) * q / k + nz * off;
            if (this.blocked(x, z)) flush(); else {
              if (cur.length) { const p = cur[cur.length - 1]; const mx = (p[0] + x) / 2, mz = (p[1] + z) / 2; if (this.blocked(mx, mz)) { flush() } }
              cur.push([x, z]);
            }
          }
        }
        flush();
        yield 1;
      }
    }
  }
  pickLane(px, pz) {
    const c = [], R = this.near;
    for (const l of this.lanes) {
      if (l.x1 < px - R || l.x0 > px + R || l.z1 < pz - R || l.z0 > pz + R) continue;
      c.push(l);
    }
    if (!c.length) return null;
    for (let tries = 0; tries < 8; tries++) {
      const l = c[Math.floor(this.rnd() * c.length)];
      if (this.rnd() > (DENS[l.kind] || .5)) continue;
      const i = Math.floor(this.rnd() * l.pts.length), [x, z] = l.pts[i], d = Math.hypot(x - px, z - pz);
      if (d < 18 || d > R) continue;
      let crowded = false; for (const a of this.agents) if (a.live && Math.hypot(a.x - x, a.z - z) < 2.5) { crowded = true; break }
      if (crowded) continue;
      return [l, i];
    }
    return null;
  }
  dress(a, kind) {
    const P = PAL[kind] || PAL.village, r = this.rnd, pk = q => q[Math.floor(r() * q.length)];
    a.col = { robe: pk(P.robe), low: pk(P.low), sash: pk(P.sash), skin: pk(SKIN), hair: pk(HAIR) };
    a.skirt = P.robeLong ? 1 : (kind === 'village' && r() < .5) ? 1 : 0;
    if (kind === 'city' && r() < .25) { a.col.robe = 0xf2efe6; a.col.sash = 0x17171c } // an officer's white coat
    a.scale = .92 + r() * .16; a.speed = 1.05 + r() * .55;
    a.dirty = true;
  }
  spawn(a, px, pz) {
    const got = this.pickLane(px, pz); if (!got) return false;
    const [l, i] = got; a.lane = l; a.s = i; a.dir = this.rnd() < .5 ? -1 : 1; a.x = l.pts[i][0]; a.z = l.pts[i][1];
    a.y = this.host.ground(a.x, a.z); a.yaw = 0; a.ph = this.rnd() * 6; a.idle = this.rnd() < .25 ? 1 + this.rnd() * 3 : 0; a.live = true; a.kind = l.kind;
    this.dress(a, l.kind); return true;
  }
  update(dt) {
    if (!this.on || !this.meshes) return;
    const h = this.host, P = h.player; if (!P || !P.pos) return;
    const sr = globalThis.__sr && globalThis.__sr.sr;
    const hidden = !!(sr && sr.inRealm);
    for (const m of this.meshes) m.visible = !hidden;
    if (hidden) return;
    if (!this.lanesDone) { this.stepLanes(this.lite ? 2 : 3); if (!this.lanes) return; }
    dt = Math.min(dt, .05); this.t += dt;
    const px = P.pos.x, pz = P.pos.z;
    // spawn a couple per tick, retire far ones
    let spawned = 0; this.spawnT -= dt;
    for (const a of this.agents) {
      if (a.live && Math.hypot(a.x - px, a.z - pz) > this.far) a.live = false;
      if (!a.live && spawned < 2 && this.spawnT <= 0) { if (this.spawn(a, px, pz)) spawned++; else this.spawnT = .5 }
    }
    for (const a of this.agents) if (a.live) this.step(a, dt, px, pz);
    this.draw();
  }
  step(a, dt, px, pz) {
    const l = a.lane, pts = l.pts;
    const dp = Math.hypot(a.x - px, a.z - pz);
    if (a.idle > 0) { a.idle -= dt; a.moving = false; if (dp < 3) a.yaw = turn(a.yaw, Math.atan2(px - a.x, pz - a.z), dt * 4); return }
    if (dp < 1.6) { a.moving = false; a.yaw = turn(a.yaw, Math.atan2(px - a.x, pz - a.z), dt * 5); return } // make way for the player
    let ni = a.s + a.dir;
    if (ni < 0 || ni >= pts.length) { a.dir = -a.dir; a.idle = this.rnd() < .5 ? 1 + this.rnd() * 4 : 0; return }
    const [tx, tz] = pts[ni], dx = tx - a.x, dz = tz - a.z, d = Math.hypot(dx, dz), v = a.speed * dt;
    if (d <= v) { a.x = tx; a.z = tz; a.s = ni; if (this.rnd() < .006) { a.idle = 2 + this.rnd() * 5 } }
    else { a.x += dx / d * v; a.z += dz / d * v; }
    a.yaw = turn(a.yaw, Math.atan2(dx, dz), dt * 8);
    const gy = this.host.ground(a.x, a.z); if (isFinite(gy)) a.y += (gy - a.y) * Math.min(1, dt * 12);
    a.ph += dt * a.speed * 5.2; a.moving = true;
  }
  draw() {
    const T = this.T, M = this.M, R = this.R, L = this.L, Q = this.Q;
    let n = 0;
    for (const a of this.agents) {
      if (!a.live) continue;
      const sw = a.moving ? Math.sin(a.ph) * .55 : 0, s = a.scale;
      M.makeRotationY(a.yaw); M.scale(new T.Vector3(s, s, s)); M.setPosition(a.x, a.y, a.z);
      for (const nm in this.part) {
        const p = this.part[nm];
        let rx = 0;
        if (nm === 'legL') rx = sw; else if (nm === 'legR') rx = -sw; else if (nm === 'armL') rx = -sw * .8; else if (nm === 'armR') rx = sw * .8;
        if (nm === 'skirt' && !a.skirt) { p.m.setMatrixAt(n, this.Z); continue }
        L.makeTranslation(p.pv[0], p.pv[1], p.pv[2]); R.makeRotationX(rx); L.multiply(R);
        Q.multiplyMatrices(M, L); p.m.setMatrixAt(n, Q);
      }
      if (this.own[n] !== a || a.dirty) { // keep colours in the drawn slot
        this.own[n] = a; a.dirty = false; const c = new T.Color();
        for (const nm in this.part) { const p = this.part[nm]; p.m.setColorAt(n, c.setHex(a.col[p.slot] !== undefined ? a.col[p.slot] : a.col.robe)); p.m.instanceColor && (p.m.instanceColor.needsUpdate = true) }
      }
      n++;
    }
    for (const nm in this.part) { const m = this.part[nm].m; m.count = n; m.instanceMatrix.needsUpdate = true }
    this.drawn = n;
  }
  audit() {
    const h = this.host, half = h.MAP_HALF || 2400, live = this.agents.filter(a => a.live);
    let oob = 0, blocked = 0, nan = 0, roof = 0, far = 0;
    for (const a of live) {
      if (!isFinite(a.x + a.y + a.z)) nan++;
      if (Math.abs(a.x) > half || Math.abs(a.z) > half) oob++;
      if (this.blocked(a.x, a.z)) blocked++;
      if (Math.abs(h.ground(a.x, a.z) - h.terrain(a.x, a.z)) > .7) roof++;
      if (h.player && Math.hypot(a.x - h.player.pos.x, a.z - h.player.pos.z) > this.far + 5) far++;
    }
    return { on: this.on, ok: this.ok, cap: this.cap, live: live.length, drawn: this.drawn | 0, lanes: this.lanes ? this.lanes.length : 0, samples: this.samples | 0, oob, blocked, nan, roof, far, drawCalls: this.meshes ? this.meshes.length : 0 };
  }
}
function turn(a, b, k) { let d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + d * Math.min(1, k) }
export function attach(host) {
  const c = new Crowd(host);
  globalThis.__bwcrowd = c;
  return c.plugin();
}
