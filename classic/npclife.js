// npclife.js - Shinobi Legacy: Remastered, up89 "village life".
// Standalone module (index.html: <script type="module" src="npclife.js?v=up89"></script>).
//
// Why NPCs stared: NPC.update() in game.js began with `if(i<4&&t&&!t.dead) faceTo(player), idle` for EVERY NPC,
// wanderers included, so anyone within 4 m froze and turned to the player. The open-world crowd (ow.js) did the
// same within 3.4-5 m. Two tiny hooks in game.js and one in ow.js now ask this module first:
//   window.__SLnpcStay(npc, dt, dist)  -> true = old "stop and face the player" branch. Quest givers, shop and
//                                         elder NPCs keep the old 4 m rule exactly; ambient wanderers only stop
//                                         while the player is actually interacting with them (E / tap).
//   window.__SLnpcDrive(npc, dt, player, dist) -> [vx, vz] (a reused array) for ambient wanderers, or null to run
//                                         the original wander code (module missing, Soul Society world, etc.).
//   window.__SLnpcLife(game, dt)        -> once per frame after the cull pass: props, effects, spawned villagers.
//   window.__SLnlC(agent, dist)         -> ow.js crowd: face/stop only while talked to (talkT), never just for
//                                         being near.
// Everything here is client-side visuals: it never reads or writes saves or browser storage, makes no network
// calls and bumps no version. Deterministic: every choice comes from seeded PRNGs (mulberry32).
export const VERSION = "up89";
const W = typeof window !== "undefined" ? window : globalThis;

// ---------------------------------------------------------------- tunables
export const CFG = {
  hub: { cx: 0, cz: 0, R: 46, step: 2, clear: .55, edgeR: .45, npcClear: 3.2, boardClear: 3.6, roadPad: 1.2 },
  speed: { walk: 1.45, kid: 3.0, carry: 1.25, sweep: .55 },
  near: { d1: 1.5, k1: .35, d2: 2.6, k2: .6 },          // slow down right next to the player: easy to hit E
  glance: { dist: 4.5, dur: .75, cdMin: 6, cdMax: 11, max: 1.0 },   // head-only glance, s / rad
  hold: { minMs: 1500, maxDist: 6 },                    // stop while interacting (dialog/menu/toast window)
  forgeSpots: [[16, -10], [-17, -37], [12, -32]],       // candidate centres, validated against the live colliders
  ramenSpots: [[-22, -6.2], [-17, 31], [-22, 8.2]],
  chatSpots: [[6, -15], [-6, -15], [-8, 11], [8, -24], [-12, -7], [13, 9], [-4, 26]],
  sparSpots: [[19.5, 9.5], [17, 12], [21, 13]],
  kidLoop: { r: 8.5, n: 8 },
  order: ["smith", "cook", "emi", "taro", "porter", "sweeper", "kota", "hina", "sora", "kaede", "nobu"],
  capByTier: [4, 6, 8, 11], phoneCap: 6,
  sparksByTier: [12, 24, 36, 48], steamByTier: [4, 6, 8, 10],
  fxDist: 70,             // m: effects only animate when the camera is this close
  poseDist: 38,           // m: procedural poses only this close (cheap far, frozen when culled)
  gridBudgetMs: 3,        // ms per frame spent building the walk grid
};

// ---------------------------------------------------------------- small pure helpers (exported for tests)
export function rng(seed){ let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export function hashStr(s){ let h = 2166136261; for(let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export function slowFactor(d){ const N = CFG.near; return d < N.d1 ? N.k1 : d < N.d2 ? N.k2 : 1; }
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz || 1, t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / L, 0, 1); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
// hub streets in game.js (a4/Cb): Hokage Way, Office Steps, Plaza West, East Gate Road. Kept clear of props.
export const HUB_ROADS = [[[0, -53], [0, -12.4], 4.2], [[0, 12.4], [0, 21], 4.2], [[-44, 0], [-12.4, 0], 3.6], [[12.4, .6], [30, 2.5], 3.4], [[30, 2.5], [45, 6], 3.4]];
export function roadDist(x, z, roads = HUB_ROADS){ let m = 1e9; for(const [a, b, w] of roads){ const d = segD(x, z, a, b) - w / 2; d < m && (m = d); } return m; }
// world.streets entries are [points, width]: flatten the ones near the hub into [a, b, w] segments
export function hubRoads(streets, cx = 0, cz = 0, R = 70){ const out = HUB_ROADS.slice(); for(const s of streets || []){ const pts = s && s[0], w = s && s[1]; if(!Array.isArray(pts) || typeof w !== "number") continue;
    for(let i = 0; i < pts.length - 1; i++){ const a = pts[i], b = pts[i + 1]; if(segD(cx, cz, a, b) < R) out.push([a, b, w]); } } return out; }

// ---------------------------------------------------------------- environment
// env = { K: kit (window.__SL2ex2k shape), C: collider api (window.__SL2ex2c shape), SL: () => window.SL, now: () => ms }
function liveEnv(){ return { get K(){ return W.__SL2ex2k; }, get C(){ return W.__SL2ex2c; }, SL: () => W.SL, now: () => performance.now() }; }

// ---------------------------------------------------------------- walk grid + A*
export class Grid {
  static D = [[1, 0], [0, 1], [1, 1], [1, -1]];
  constructor(cx, cz, R, step){ this.cx = cx; this.cz = cz; this.R = R; this.step = step; this.N = Math.floor(2 * R / step) + 1; const NN = this.N * this.N;
    this.free = new Uint8Array(NN); this.edge = new Uint8Array(NN); this.y = new Float32Array(NN); this.phase = 0; this.k = 0; this.ready = false;
    this.g = new Float32Array(NN); this.came = new Int32Array(NN); this.seen = new Uint32Array(NN); this.stamp = 0; this.heap = new Int32Array(NN); this.hf = new Float32Array(NN); this.nfree = 0; this.list = null; }
  x(i){ return this.cx - this.R + Math.floor(i / this.N) * this.step; } z(i){ return this.cz - this.R + (i % this.N) * this.step; }
  idx(x, z){ const a = Math.round((x - this.cx + this.R) / this.step), b = Math.round((z - this.cz + this.R) / this.step); return a < 0 || b < 0 || a >= this.N || b >= this.N ? -1 : a * this.N + b; }
  // incremental build. test(x,z,r) -> true when blocked. Returns true when finished.
  build(test, gy, budgetMs, now){ const t0 = now(), N = this.N, NN = N * N; this.test = test;
    while(now() - t0 < budgetMs || !budgetMs){
      if(this.phase === 0){ const i = this.k++, x = this.x(i), z = this.z(i); this.y[i] = gy(x, z);
        this.free[i] = Math.hypot(x - this.cx, z - this.cz) < this.R - 1 && !test(x, z, CFG.hub.clear) ? 1 : 0; this.free[i] && this.nfree++;
        if(this.k >= NN){ this.phase = 1; this.k = 0; } }
      else if(this.phase === 1){ const i = this.k++; this.edge[i] = this.free[i] ? this.edgeAt(i, test) : 0;
        if(this.k >= NN){ this.phase = 2; this.ready = true; const L = []; for(let i = 0; i < NN; i++) this.free[i] && this.deg(i) > 1 && L.push(i); this.list = Int32Array.from(L); return true; } }
      else return true;
      if(!budgetMs && this.phase === 2) return true; }
    return this.ready; }
  edgeAt(i, test){ const N = this.N, a = Math.floor(i / N), b = i % N, D = Grid.D; let m = 0;
    for(let d = 0; d < 4; d++){ const a2 = a + D[d][0], b2 = b + D[d][1]; if(a2 >= N || b2 < 0 || b2 >= N) continue; const j = a2 * N + b2; if(!this.free[j] || Math.abs(this.y[j] - this.y[i]) > .9) continue;
      if(d >= 2 && (!this.free[a2 * N + b] || !this.free[a * N + b2])) continue;
      const x0 = this.x(i), z0 = this.z(i), x1 = this.x(j), z1 = this.z(j); let ok = true; for(let q = 1; q < 4; q++){ const f = q / 4; if(test(x0 + (x1 - x0) * f, z0 + (z1 - z0) * f, CFG.hub.edgeR)){ ok = false; break; } }
      ok && (m |= 1 << d); } return m; }
  // re-test the nodes and edges around (x,z) after new colliders appeared there (the forge / stall)
  refresh(x, z, rad, test){ const N = this.N; for(let i = 0; i < N * N; i++){ const d = Math.hypot(this.x(i) - x, this.z(i) - z); if(d < rad){ const f = this.free[i]; this.free[i] = f && !test(this.x(i), this.z(i), CFG.hub.clear) ? 1 : 0; f && !this.free[i] && this.nfree--; } }
    for(let i = 0; i < N * N; i++){ const d = Math.hypot(this.x(i) - x, this.z(i) - z); if(d < rad + this.step * 1.5) this.edge[i] = this.free[i] ? this.edgeAt(i, test) : 0; }
    const L = []; for(let i = 0; i < N * N; i++) this.free[i] && this.deg(i) > 1 && L.push(i); this.list = Int32Array.from(L); }
  deg(i){ let n = 0; this.nb(i, () => n++); return n; }
  // neighbours of i (calls f(j, cost))
  nb(i, f){ const N = this.N, a = Math.floor(i / N), b = i % N, e = this.edge[i], s = this.step;
    e & 1 && f(i + N, s); e & 2 && f(i + 1, s); e & 4 && f(i + N + 1, s * 1.4142); e & 8 && f(i + N - 1, s * 1.4142);
    if(a > 0){ const j = i - N; this.edge[j] & 1 && f(j, s); }
    if(b > 0){ const j = i - 1; this.edge[j] & 2 && f(j, s); }
    if(a > 0 && b > 0){ const j = i - N - 1; this.edge[j] & 4 && f(j, s * 1.4142); }
    if(a > 0 && b < N - 1){ const j = i - N + 1; this.edge[j] & 8 && f(j, s * 1.4142); } }
  nearestFree(x, z){ const c = this.idx(x, z); if(c >= 0 && this.free[c] && this.deg(c)) return c;
    const N = this.N, a0 = Math.round((x - this.cx + this.R) / this.step), b0 = Math.round((z - this.cz + this.R) / this.step); let best = -1, bd = 1e9;
    for(let r = 1; r <= 4; r++){ for(let a = a0 - r; a <= a0 + r; a++) for(let b = b0 - r; b <= b0 + r; b++){ if(a < 0 || b < 0 || a >= N || b >= N) continue; const i = a * N + b; if(!this.free[i] || !this.deg(i)) continue; const d = Math.hypot(this.x(i) - x, this.z(i) - z); d < bd && (bd = d, best = i); } if(best >= 0) return best; }
    return -1; }
  // A* from node s to node t; writes node ids into out (Int32Array), returns count (0 = no path)
  path(s, t, out){ if(s < 0 || t < 0) return 0; if(s === t){ out[0] = t; return 1; }
    const st = ++this.stamp, g = this.g, came = this.came, seen = this.seen, heap = this.heap, hf = this.hf, tx = this.x(t), tz = this.z(t); let n = 0;
    const push = (i, f) => { let k = n++; while(k > 0){ const p = (k - 1) >> 1; if(hf[p] <= f) break; heap[k] = heap[p]; hf[k] = hf[p]; k = p; } heap[k] = i; hf[k] = f; };
    const pop = () => { const r = heap[0], li = heap[--n], lf = hf[n]; let k = 0; for(;;){ let c = 2 * k + 1; if(c >= n) break; c + 1 < n && hf[c + 1] < hf[c] && c++; if(hf[c] >= lf) break; heap[k] = heap[c]; hf[k] = hf[c]; k = c; } heap[k] = li; hf[k] = lf; return r; };
    seen[s] = st; g[s] = 0; came[s] = -1; push(s, Math.hypot(this.x(s) - tx, this.z(s) - tz)); let found = false, iter = 0;
    let cur = 0; const relax = (j, c) => { const ng = g[cur] + c; if(seen[j] !== st || ng < g[j] - 1e-6){ seen[j] = st; g[j] = ng; came[j] = cur; push(j, ng + Math.hypot(this.x(j) - tx, this.z(j) - tz)); } };
    while(n > 0 && iter++ < 6000){ cur = pop(); if(cur === t){ found = true; break; } this.nb(cur, relax); }
    if(!found) return 0; let L = 0; for(let i = t; i >= 0 && L < 4096; i = came[i]) L++; const m = Math.min(L, out.length); let k = L; for(let i = t; i >= 0; i = came[i]){ k--; k < m && (out[k] = i); } // keep the first m nodes
    return this.pull(out, m); }
  // string pulling: drop nodes we can walk straight past (line of free cells)
  los(i, j){ const x0 = this.x(i), z0 = this.z(i), x1 = this.x(j), z1 = this.z(j), L = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(L / (this.step * .4));
    for(let k = 1; k < n; k++){ const f = k / n, x = x0 + (x1 - x0) * f, z = z0 + (z1 - z0) * f, c = this.idx(x, z); if(c < 0 || !this.free[c]) return false; if(this.test && this.test(x, z, CFG.hub.edgeR)) return false; } return true; }
  pull(p, n){ if(n < 3) return n; let w = 1, a = p[0]; for(let i = 1; i < n - 1; i++){ if(!this.los(a, p[i + 1])){ p[w++] = p[i]; a = p[i]; } } p[w++] = p[n - 1]; return w; }
}

// ---------------------------------------------------------------- colours / merged static meshes
const lin = h => { const c = v => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return [c(h >> 16 & 255), c(h >> 8 & 255), c(h & 255)]; };
// parts: [geometry, color, x,y,z, rx,ry,rz]. Returns one Mesh with vertex colours (1 draw call).
function merged(T, parts, basic){
  let P = [], Nn = [], Cc = []; const M = new T.Matrix4(), E = new T.Euler(), Q = new T.Quaternion(), V = new T.Vector3(), S = new T.Vector3(1, 1, 1), nm = new T.Matrix4();
  for(const [geo, col, x, y, z, rx = 0, ry = 0, rz = 0] of parts){ let g = geo.index ? geo.toNonIndexed() : geo.clone(); Q.setFromEuler(E.set(rx, ry, rz)); M.compose(V.set(x, y, z), Q, S); g.applyMatrix4(M);
    const p = g.attributes.position.array, n = g.attributes.normal ? g.attributes.normal.array : null, c = lin(col);
    for(let i = 0; i < p.length; i++) P.push(p[i]); for(let i = 0; i < p.length; i++) Nn.push(n ? n[i] : 0); for(let i = 0; i < p.length / 3; i++) Cc.push(c[0], c[1], c[2]); g.dispose && g.dispose(); }
  void nm; const G = new T.BufferGeometry(); G.setAttribute("position", new T.BufferAttribute(new Float32Array(P), 3)); G.setAttribute("normal", new T.BufferAttribute(new Float32Array(Nn), 3)); G.setAttribute("color", new T.BufferAttribute(new Float32Array(Cc), 3));
  G.computeBoundingSphere(); const mat = basic ? new T.MeshBasicMaterial({ vertexColors: true }) : new T.MeshToonMaterial({ vertexColors: true }); return new T.Mesh(G, mat);
}
const bx = (T, w, h, d) => new T.BoxGeometry(w, h, d), cy = (T, rt, rb, h, s = 10) => new T.CylinderGeometry(rt, rb, h, s);
function glowTex(T){ try{ const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(.35, "rgba(255,255,255,.45)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new T.CanvasTexture(c); T.SRGBColorSpace && (t.colorSpace = T.SRGBColorSpace); return t; }catch(e){ return null; } }
const ADD = 2; // THREE.AdditiveBlending

// ---------------------------------------------------------------- props
// Ember Anvil forge (original design). Local frame: +z faces the street.
export function buildForge(T){
  const g = new T.Group(); g.name = "nlForge"; const st = 0x7c7a78, dk = 0x4b4846, wd = 0x6b4a2e, wd2 = 0x4a3220, ir = 0x3a3d44, br = 0x8a4a34;
  const P = [[bx(T, 4.8, .2, 3.8), st, 0, .1, 0],
    [bx(T, 1.6, 1.0, 1.3), dk, -1.1, .6, -.95], [bx(T, 1.75, .12, 1.45), st, -1.1, 1.12, -.95],
    [bx(T, 1.7, .55, 1.4), br, -1.1, 2.1, -.98], [bx(T, .62, 1.9, .62), br, -1.1, 3.2, -1.15],
    [cy(T, .26, .3, .45, 8), wd2, .6, .42, .5], [bx(T, .56, .2, .26), ir, .6, .74, .5], [bx(T, .26, .12, .15), ir, .95, .76, .5], [bx(T, .2, .1, .3), ir, .42, .62, .5],
    [cy(T, .33, .3, .72, 10), wd, 1.6, .56, -.95], [cy(T, .29, .29, .02, 10), 0x2a4a5e, 1.6, .93, -.95],
    [bx(T, 2.0, 1.6, .08), wd, .95, 1.2, -1.8], [bx(T, .05, .5, .05), ir, .4, 1.4, -1.73], [bx(T, .14, .1, .1), ir, .4, 1.15, -1.73], [bx(T, .05, .45, .05), ir, .8, 1.45, -1.73], [bx(T, .05, .55, .05), ir, 1.2, 1.38, -1.73], [bx(T, .2, .08, .08), ir, 1.2, 1.12, -1.73],
    [bx(T, .7, .26, .42), 0x5b3a26, -.05, .55, -1.25], [bx(T, .3, .06, .06), wd, .35, .55, -1.25],
    [bx(T, .7, .08, .1), wd, 2.0, .35, 1.05], [bx(T, .7, .08, .1), wd, 2.0, 1.0, 1.05], [bx(T, .05, 1.0, .05), 0xb9c0c8, 1.8, .75, 1.12, 0, 0, .08], [bx(T, .05, 1.0, .05), 0xb9c0c8, 2.0, .75, 1.12], [bx(T, .05, 1.0, .05), 0xb9c0c8, 2.2, .75, 1.12, 0, 0, -.08],
    [bx(T, .6, .55, .6), wd, -2.0, .48, 1.0], [bx(T, .5, .45, .5), wd2, -2.05, 1.0, .95, 0, .3, 0], [bx(T, .55, .5, .55), wd, -1.55, .45, 1.35, 0, .5, 0]];
  for(const [x, z] of [[-2.25, -1.75], [2.25, -1.75], [-2.25, 1.75], [2.25, 1.75]]) P.push([cy(T, .09, .1, 2.6, 6), wd2, x, 1.5, z]);
  P.push([bx(T, 5.0, .14, 4.1), 0x4a3b36, 0, 2.86, 0, -.1, 0, 0], [bx(T, 2.4, .32, .08), 0x3b2a1c, 0, 2.5, 1.9]);
  const body = merged(T, P); body.name = "nlForgeBody"; g.add(body);
  const ember = merged(T, [[bx(T, 1.25, .08, .95), 0xff6a1a, -1.1, 1.2, -.95], [bx(T, .6, .06, .5), 0xffb347, -1.1, 1.25, -.95]], true); ember.name = "nlEmber"; g.add(ember);
  return { root: g, ember, hearth: [-1.1, 1.3, -.95], anvil: [.6, .86, .5], stand: [.6, -.2], standYaw: 0, barrel: [1.6, -.12], crates: [-1.9, 2.25],
    cols: [[-1.1, -.95, .9], [1.6, -.95, .42], [.6, .5, .36], [.95, -1.8, .55], [0, -1.8, .4], [-.05, -1.25, .35], [2.0, 1.05, .36], [-2.0, 1.0, .45], [-1.55, 1.35, .4], [-2.25, -1.75, .15], [2.25, -1.75, .15], [-2.25, 1.75, .15], [2.25, 1.75, .15]],
    foot: [-2.5, 2.5, -2.0, 2.3] };
}
// Haruka Ramen stall (the game's own "Leaf Ramen" lore). Local frame: +z is the customer side.
export function buildRamen(T){
  const g = new T.Group(); g.name = "nlRamen"; const wl = 0xc79a5b, wd = 0x8a5a34, dk = 0x3b2a1c, rf = 0x8a2f24, ind = 0x27305a;
  const P = [[bx(T, 3.6, .12, 2.1), 0x9a8a74, 0, .06, -.6], [bx(T, 3.2, 1.0, .6), wl, 0, .5, .35], [bx(T, 3.4, .07, .82), wd, 0, 1.035, .42],
    [bx(T, .8, .75, .6), 0x444148, -.75, .375, -.55], [cy(T, .3, .28, .42, 12), 0x9aa0a8, -.75, .96, -.55], [cy(T, .2, .18, .3, 10), 0x9aa0a8, -.05, .9, -1.05],
    [bx(T, 3.4, 1.6, .1), wd, 0, 1.35, -1.6], [bx(T, 3.2, .05, .3), dk, 0, 1.45, -1.48], [bx(T, 3.2, .05, .3), dk, 0, 1.9, -1.48]];
  for(let i = 0; i < 6; i++) P.push([cy(T, .12, .08, .14, 8), 0xf1ead8, -1.25 + i * .5, 1.55, -1.45], [cy(T, .12, .08, .14, 8), 0xf1ead8, -1.25 + i * .5, 1.68, -1.45]);
  for(const [x, z, h] of [[-1.75, .75, 2.45], [1.75, .75, 2.45], [-1.75, -1.6, 2.7], [1.75, -1.6, 2.7]]) P.push([cy(T, .08, .09, h, 6), dk, x, h / 2, z]);
  P.push([bx(T, 4.0, .12, 3.0), rf, 0, 2.62, -.42, -.1, 0, 0], [bx(T, 4.1, .1, .14), 0x5a1d17, 0, 2.5, 1.06]);
  for(let i = 0; i < 5; i++) P.push([bx(T, .6, .6, .02), ind, -1.3 + i * .65, 2.08, .8]);
  P.push([bx(T, 2.2, .34, .06), 0xf3e9d2, 0, 2.62, 1.12]);
  for(const x of [-1, 0, 1]) P.push([cy(T, .21, .21, .07, 10), 0x5a3a24, x, .46, 1.05], [cy(T, .05, .06, .42, 6), dk, x, .21, 1.05]);
  for(const [x, z] of [[2.35, -1.0], [2.35, -.4]]) P.push([bx(T, .55, .5, .55), wd, x, .25, z]); P.push([bx(T, .5, .45, .5), 0x6b4a2e, 2.35, .72, -.7, 0, .4, 0]);
  const body = merged(T, P); body.name = "nlRamenBody"; g.add(body);
  const lamps = merged(T, [[cy(T, .17, .17, .36, 10), 0xff4a3a, -1.95, 2.0, .9], [cy(T, .17, .17, .36, 10), 0xff4a3a, 1.95, 2.0, .9]], true); lamps.name = "nlLanterns"; g.add(lamps);
  const bowls = []; for(const x of [-1, 0, 1]){ const b = merged(T, [[cy(T, .14, .08, .09, 10), 0xf4efe2, 0, .045, 0], [cy(T, .125, .125, .01, 10), 0xd9a441, 0, .085, 0], [bx(T, .015, .015, .26), 0x7a4a26, .04, .1, .02, .2, .4, 0], [bx(T, .015, .015, .26), 0x7a4a26, .07, .1, .02, .2, .5, 0]]); b.position.set(x, 1.07, .6); b.visible = false; b.name = "nlBowl"; g.add(b); bowls.push(b); }
  return { root: g, lamps, bowls, pot: [-.75, 1.2, -.55], cook: [.15, -.55], cookYaw: -Math.PI / 2,
    seats: [[-1, 1.05], [0, 1.05], [1, 1.05]], approach: [[-1, 1.85], [0, 1.85], [1, 1.85]], drop: [2.45, .3], lampPos: [[-1.95, 2.0, .9], [1.95, 2.0, .9]],
    cols: [[-1.2, .3, .45], [-.4, .3, .45], [.4, .3, .45], [1.2, .3, .45], [-.75, -.55, .42], [-1.2, -1.6, .4], [0, -1.6, .4], [1.2, -1.6, .4], [-1.8, -.3, .4], [-1.8, -1.0, .4], [1.8, -.3, .4], [1.8, -1.0, .4], [2.35, -.7, .45]],
    foot: [-2.3, 2.8, -1.9, 2.2] };
}

// rig props held by NPCs
function hammer(T){ return merged(T, [[bx(T, .04, .34, .04), 0x6b4a2e, 0, -.15, 0], [bx(T, .16, .08, .08), 0x3a3d44, 0, -.33, 0]]); }
function ladle(T){ return merged(T, [[bx(T, .03, .5, .03), 0x8a6a44, 0, -.22, 0], [cy(T, .06, .04, .05, 8), 0x9aa0a8, 0, -.48, 0]]); }
function chop(T){ return merged(T, [[bx(T, .012, .26, .012), 0x7a4a26, -.01, -.1, .05], [bx(T, .012, .26, .012), 0x7a4a26, .01, -.1, .05]]); }
function broom(T){ return merged(T, [[bx(T, .035, 1.25, .035), 0x8a6a44, 0, -.55, .12, .25, 0, 0], [bx(T, .32, .16, .08), 0xc9b070, 0, -1.15, .3, .25, 0, 0]]); }
function crate(T){ return merged(T, [[bx(T, .55, .42, .45), 0x8a5a34, 0, 0, 0], [bx(T, .57, .06, .47), 0x5a3a24, 0, .12, 0]]); }

// ---------------------------------------------------------------- pooled effects (no per-frame allocation)
class Sparks {
  constructor(T, cap){ this.cap = cap; this.p = new Float32Array(cap * 7); this.n = 0; this.live = 0;
    this.im = new T.InstancedMesh(new T.BoxGeometry(.035, .035, .035), new T.MeshBasicMaterial({ color: 0xffb347, transparent: true, blending: ADD, depthWrite: false }), cap); this.im.frustumCulled = false; this.im.name = "nlSparks";
    const a = this.im.instanceMatrix.array; for(let i = 0; i < cap; i++) a[i * 16 + 15] = 1; this.im.instanceMatrix.needsUpdate = true; }
  burst(x, y, z, n, r){ for(let k = 0; k < n; k++){ const i = this.n++ % this.cap, o = i * 7, a = r() * 6.283, s = 1.2 + r() * 2.2; this.p[o] = x; this.p[o + 1] = y; this.p[o + 2] = z; this.p[o + 3] = Math.cos(a) * s; this.p[o + 4] = 1.5 + r() * 2.5; this.p[o + 5] = Math.sin(a) * s; this.p[o + 6] = .35 + r() * .35; } this.live = this.cap; }
  update(dt){ if(!this.live) return; const p = this.p, a = this.im.instanceMatrix.array; let any = 0;
    for(let i = 0; i < this.cap; i++){ const o = i * 7, m = i * 16; if(p[o + 6] > 0){ p[o + 6] -= dt; p[o + 4] -= 9.8 * dt; p[o] += p[o + 3] * dt; p[o + 1] += p[o + 4] * dt; p[o + 2] += p[o + 5] * dt; any = 1; }
      const s = p[o + 6] > 0 ? Math.min(1, p[o + 6] * 3) : 0; a[m] = a[m + 5] = a[m + 10] = s; a[m + 12] = p[o]; a[m + 13] = p[o + 1]; a[m + 14] = p[o + 2]; }
    this.im.instanceMatrix.needsUpdate = true; any || (this.live = 0); }
  active(){ let n = 0; for(let i = 0; i < this.cap; i++) this.p[i * 7 + 6] > 0 && n++; return n; }
}
class Steam {
  constructor(T, cap, tex){ this.cap = cap; this.p = new Float32Array(cap * 3); this.t = 0;
    this.im = new T.InstancedMesh(new T.PlaneGeometry(.5, .5), new T.MeshBasicMaterial({ color: 0xe6ecef, transparent: true, opacity: .3, depthWrite: false, map: tex || null }), cap); this.im.frustumCulled = false; this.im.name = "nlSteam";
    for(let i = 0; i < cap; i++) this.p[i * 3 + 2] = i / cap; }
  update(dt, x, y, z, cam){ const a = this.im.instanceMatrix.array, e = cam && cam.matrixWorld ? cam.matrixWorld.elements : null;
    for(let i = 0; i < this.cap; i++){ const o = i * 3; let f = this.p[o + 2] += dt / 2.4; f > 1 && (f = this.p[o + 2] = f - 1, this.p[o] = Math.sin(i * 12.9 + this.t) * .12, this.p[o + 1] = Math.cos(i * 7.3 + this.t) * .12);
      const s = (.35 + f * 1.1) * (f < .85 ? 1 : (1 - f) / .15), m = i * 16, px = x + this.p[o] + Math.sin(f * 4 + i) * .08, py = y + f * 1.3, pz = z + this.p[o + 1];
      if(e){ a[m] = e[0] * s; a[m + 1] = e[1] * s; a[m + 2] = e[2] * s; a[m + 4] = e[4] * s; a[m + 5] = e[5] * s; a[m + 6] = e[6] * s; a[m + 8] = e[8] * s; a[m + 9] = e[9] * s; a[m + 10] = e[10] * s; }
      else { a[m] = a[m + 5] = a[m + 10] = s; }
      a[m + 3] = a[m + 7] = a[m + 11] = 0; a[m + 12] = px; a[m + 13] = py; a[m + 14] = pz; a[m + 15] = 1; }
    this.t += dt; this.im.instanceMatrix.needsUpdate = true; }
}

// ---------------------------------------------------------------- cast (original villagers)
export const CAST = {
  smith: { name: "Hibana", tagText: "Smith Hibana · Ember Anvil", kind: "smith", ap: { body: "male", build: "broad", hairstyle: "short", hair: "#2a1c14", eyes: "#2b2b33", outfit: "#5a3b2a", skin: "#d9a77c", headband: "neck" },
    lines: ["Mind the sparks. They don't care whose sleeve they land on.", "Good steel takes heat, patience and a lot of hammering.", "Bring me good ore someday and I'll show you a real blade."] },
  cook: { name: "Haruka", tagText: "Haruka · Haruka Ramen", kind: "cook", ap: { body: "female", hairstyle: "bun", hair: "#1d1a22", eyes: "#2b2b33", outfit: "#efece2", headband: "neck" },
    lines: ["Welcome to Haruka Ramen! Grab any free stool.", "The broth simmers all night. That's the whole secret.", "Training hard? Eat first, then train."] },
  emi: { name: "Emi", kind: "villager", ap: { body: "female", hairstyle: "ponytail", hair: "#4a2a1a", eyes: "#2b2b33", outfit: "#8a6a9a", headband: "neck" }, lines: ["Haruka's broth is the best in the village.", "Lovely day for a walk."] },
  taro: { name: "Taro", kind: "villager", ap: { body: "male", hairstyle: "short", hair: "#222222", eyes: "#2b2b33", outfit: "#7a5a3a", headband: "neck" }, lines: ["Did you see the new blades at the Ember Anvil?", "The Mission Desk is busy today."] },
  porter: { name: "Daichi", tagText: "Porter Daichi", kind: "porter", ap: { body: "male", build: "athletic", hairstyle: "spiky", hair: "#3a2a1a", eyes: "#2b2b33", outfit: "#3d5a6b", headband: "neck" }, lines: ["Charcoal for the forge, noodles for the stall. Back and forth all day.", "These crates won't carry themselves."] },
  sweeper: { name: "Old Kenji", kind: "sweeper", ap: { body: "male", build: "slim", hairstyle: "short", hair: "#d8d8de", eyes: "#2b2b33", outfit: "#6b6a4a", headband: "neck" }, lines: ["Leaves, dust, lost kunai... you'd be amazed what ends up out here.", "A clean village is a safe village."] },
  kota: { name: "Kota", kind: "kid", scale: .72, ap: { body: "male", hairstyle: "spiky", hair: "#5a3a26", eyes: "#2b2b33", outfit: "#d0702a", headband: "forehead" }, lines: ["Tag! You're it!", "I'm gonna be faster than a jonin!"] },
  hina: { name: "Hina", kind: "kid", scale: .7, ap: { body: "female", hairstyle: "ponytail", hair: "#2a1a12", eyes: "#2b2b33", outfit: "#c65a8a", headband: "forehead" }, lines: ["You can't catch me!", "Kota always cheats at tag."] },
  sora: { name: "Sora", kind: "spar", ap: { body: "male", build: "athletic", hairstyle: "spiky", hair: "#1b1b22", eyes: "#2b2b33", outfit: "#2b3a55", headband: "forehead" }, lines: ["Keep your guard up!", "One more round, Kaede!"] },
  kaede: { name: "Kaede", kind: "spar", ap: { body: "female", hairstyle: "ponytail", hair: "#7a3b1f", eyes: "#2b2b33", outfit: "#3b5a3b", headband: "forehead" }, lines: ["Footwork first, fists second.", "Sora telegraphs every punch. Don't tell him."] },
  nobu: { name: "Nobu", kind: "villager", ap: { body: "male", build: "heavy", hairstyle: "short", hair: "#3a2a1a", eyes: "#2b2b33", outfit: "#4a6a4a", headband: "neck" }, lines: ["A second bowl never hurt anyone.", "Have you tried the spicy broth?"] },
};
export const CHAT_LINES = ["...", "Nice weather for training.", "Ha! No way.", "Seriously?", "My cousin made chunin!", "Heard there are rogues near the forest.", "...", "The new blades look sharp.", "Let's get ramen later.", "..."];

// ---------------------------------------------------------------- the life system
export class Life {
  constructor(env){ this.env = env; this.on = false; this.g = null; this.world = null; this.grid = null; this.props = null; this.agents = []; this.spawned = []; this.held = null;
    this.out = [0, 0]; this.P = { x: 0, y: 0, z: 0 }; this.tick = 0; this.stats = { drives: 0, replans: 0, stuck: 0, chats: 0, meals: 0, strikes: 0, served: 0, trips: 0 }; this.chats = []; this.myCols = []; this.r = rng(89); this.ms = 0; this.tier = 2; }
  // ------------------------------------------------ gating
  bw(){ try{ const SL = this.env.SL(); if(SL && SL.bw && SL.bw.active) return true; }catch(e){} try{ return typeof document !== "undefined" && document.body && document.body.classList.contains("bwOn"); }catch(e){ return false; } }
  leafHub(g){ return g && g.world && (g.villageId === "leaf" || !g.villageId) && !this.bw(); }
  quality(){ const SL = this.env.SL() || {}; let t = SL.perf && typeof SL.perf.tier === "number" ? SL.perf.tier : -1; const q = this.g && this.g.quality;
    if(t < 0) t = q === "high" ? 3 : q === "low" ? 0 : 2; q === "low" && (t = Math.min(t, 0)); return clamp(t | 0, 0, 3); }
  phone(){ const SL = this.env.SL() || {}; return !!SL.isTouch; }
  dlgOpen(){ const SL = this.env.SL() || {}; try{ return !!(SL.hud && SL.hud.dialogOpen) || !!SL.menuOpen; }catch(e){ return false; } }
  // ------------------------------------------------ interaction hold
  note(npc){ if(!npc) return; this.held = { npc, t0: this.env.now() }; }
  isHeld(n, d){ const h = this.held; if(!h || h.npc !== n) return false; const ok = d < CFG.hold.maxDist && (this.dlgOpen() || this.env.now() - h.t0 < CFG.hold.minMs); ok || (this.held = null); return ok; }
  wrapInteract(g){ if(g.__nlIx || typeof g.interact !== "function") return; const self = this, o = g.interact; g.interact = function(){ const r = o.apply(this, arguments); try{ r && r.npc && self.note(r.npc); }catch(e){} return r; }; g.__nlIx = 1; }
  // ------------------------------------------------ per NPC state
  A(n){ let A = n.__nl; if(A) return A; const id = n.def && n.def.id || n.name || "npc", r = rng(hashStr(id) ^ 0x89);
    A = n.__nl = { r, kind: n.def && n.def.nl || (n.def && n.def.role === "wander" ? "villager" : "fixed"), st: "idle", wait: 1 + r() * 3, path: new Int32Array(64), pn: 0, pi: 0, tx: n.pos.x, tz: n.pos.z, fyaw: null, sm: 1,
      gl: 0, glT: 0, glCd: 2 + r() * 6, glYaw: 0, pose: null, pt: 0, rh: null, stuckT: 0, lx: n.pos.x, lz: n.pos.z, stuck: 0, act: null, seat: -1, partner: null, chat: null, carry: false, prop: null, bubble: null, ph: r() * 6, next: null, idleFace: null };
    this.wrapSync(n); return A; }
  wrapSync(n){ if(n.__nlSync) return; const self = this, base = Object.getPrototypeOf(n).syncModel; n.__nlSync = 1; n.syncModel = function(dt){ base.call(this, dt); try{ self.post(this, dt); }catch(e){} }; }
  // ------------------------------------------------ hooks
  stay(n, dt, d){ const pl = this.g && this.g.player; if(!this.on || !n.def || n.def.role !== "wander") return d < 4 && !!pl && !pl.dead; // original rule for quest/shop/elder NPCs
    return !!pl && !pl.dead && this.isHeld(n, d); }
  drive(n, dt, pl, d){ if(!this.on || !n.def || n.def.role !== "wander") return null; this.stats.drives++; const A = this.A(n), o = this.out; o[0] = o[1] = 0;
    // glance: head only, short, with cooldown, keeps walking
    A.glCd -= dt; if(A.glT > 0) A.glT -= dt; else if(pl && !pl.dead && d < CFG.glance.dist && A.glCd <= 0 && !A.chat){ A.glT = CFG.glance.dur; A.glCd = CFG.glance.cdMin + A.r() * (CFG.glance.cdMax - CFG.glance.cdMin); }
    if(pl && A.glT > 0) A.glYaw = clamp(wrap(Math.atan2(pl.pos.x - n.pos.x, pl.pos.z - n.pos.z) - n.yaw), -CFG.glance.max, CFG.glance.max);
    const want = this.grid && this.grid.ready ? (A.st === "idle" && (this.pb168 || 0) > 6 && pb168On() ? 0 : this.brain(n, A, dt)) : this.simple(n, A, dt);
    let k = want; if(k > 0){ const sf = pl && !pl.dead ? slowFactor(d) : 1; A.sm += (sf - A.sm) * Math.min(1, dt * 6); k *= A.sm; }
    if(k > 0 && A.tx !== undefined){ const dx = A.tx - n.pos.x, dz = A.tz - n.pos.z, L = Math.hypot(dx, dz); if(L > .05){ n.faceTo(A.tx, A.tz, dt * 6); o[0] = dx / L * k; o[1] = dz / L * k; } }
    else if(A.fyaw !== null){ n.yaw += wrap(A.fyaw - n.yaw) * Math.min(1, dt * 5); }
    // stuck watchdog
    A.stuckT += dt; if(A.stuckT > 1.5){ const m = Math.hypot(n.pos.x - A.lx, n.pos.z - A.lz); if(k > .5 && m < .25){ A.stuck++; this.stats.stuck++; if(A.stuck > 2){ A.st = "idle"; A.next = null; A.wait = .5; A.stuck = 0; this.endAct(n, A); } else if(A.st === "walk" && this.grid && this.grid.ready){ const nx = A.next; this.goTo(n, A, A.gx, A.gz, nx); } } else A.stuck = 0; A.stuckT = 0; A.lx = n.pos.x; A.lz = n.pos.z; }
    if(n.state === "hurt") return o; n.setState(k > .05 ? "walk" : "idle"); return o; }
  // fallback wander (no grid: other worlds / before the grid exists): like the original but never stares
  simple(n, A, dt){ A.fyaw = null; A.pose = null; if(A.st !== "walk"){ A.wait -= dt; if(A.wait > 0) return 0; const g = this.g, f = g && g.night > .6 ? 8 : 30, a = A.r() * 6.283, c = A.r() * f, h = n.home || n.pos; A.tx = (Math.abs(h.x) > 60 || Math.abs(h.z) > 60 ? h.x : 0) + Math.cos(a) * c; A.tz = (Math.abs(h.x) > 60 || Math.abs(h.z) > 60 ? h.z : 0) + Math.sin(a) * c; A.st = "walk"; }
    if(Math.hypot(A.tx - n.pos.x, A.tz - n.pos.z) < .8){ A.st = "idle"; A.wait = 4 + A.r() * 6; return 0; } return CFG.speed.walk; }
  // ------------------------------------------------ path following
  goTo(n, A, x, z, then){ const _t168 = this.env.now(); try { return this.goTo0(n, A, x, z, then); } finally { this.pb168 = (this.pb168 || 0) + (this.env.now() - _t168); } }
  goTo0(n, A, x, z, then){ const G = this.grid, s = G.nearestFree(n.pos.x, n.pos.z), t = G.nearestFree(x, z); A.pn = G.path(s, t, A.path); A.pi = 0; A.gx = x; A.gz = z; this.stats.replans++;
    if(!A.pn){ A.st = "idle"; A.next = null; A.wait = 1 + A.r() * 2; this.endAct(n, A); return false; } A.next = then; A.st = "walk"; return true; }
  follow(n, A, spd){ const G = this.grid; if(A.pi < A.pn){ const i = A.path[A.pi], last = A.pi === A.pn - 1; A.tx = last ? A.gx : G.x(i); A.tz = last ? A.gz : G.z(i); const d = Math.hypot(A.tx - n.pos.x, A.tz - n.pos.z); if(d < (last ? .3 : .8)){ A.pi++; } return spd; }
    A.tx = A.gx; A.tz = A.gz; if(Math.hypot(A.gx - n.pos.x, A.gz - n.pos.z) > .3 && A.pn > 0) return spd; A.st = "arrived"; return 0; }
  // ------------------------------------------------ brains
  brain(n, A, dt){ const g = this.g, night = g && g.night > .6; A.fyaw = null;
    if(A.st === "walk"){ const v = this.follow(n, A, A.spd || CFG.speed.walk); if(A.st !== "arrived") return v; const f = A.next; A.next = null; A.st = "idle"; A.wait = 0; f && f(n, A); return 0; }
    switch(A.kind){
      case "smith": return this.smith(n, A, dt); case "cook": return this.cook(n, A, dt); case "porter": return this.porter(n, A, dt);
      case "sweeper": return this.sweeper(n, A, dt); case "kid": return this.kid(n, A, dt, night); case "spar": return this.spar(n, A, dt);
      default: return this.villager(n, A, dt, night); } }
  villager(n, A, dt, night){
    if(A.st === "chat"){ A.pose = A.chat && A.chat.sp === n ? "talk" : "listen"; const p = A.partner; p && (A.fyaw = Math.atan2(p.pos.x - n.pos.x, p.pos.z - n.pos.z)); return 0; }
    if(A.st === "chatwait"){ A.pose = null; const c = A.chat; if(!c || c.done){ A.st = "idle"; A.wait = 1; return 0; } const p = A.partner; p && (A.fyaw = Math.atan2(p.pos.x - n.pos.x, p.pos.z - n.pos.z)); A.wait -= dt; A.wait < -20 && this.endChat(c); return 0; }
    if(A.st === "sit"){ return this.eat(n, A, dt); }
    if(A.st === "toseat" || A.st === "unseat"){ const R = this.props && this.props.ramen; if(!R || A.seat < 0){ A.st = "idle"; return 0; } const to = A.st === "toseat" ? R.w.seats[A.seat] : R.w.approach[A.seat];
      A.tx = to[0]; A.tz = to[1]; if(Math.hypot(to[0] - n.pos.x, to[1] - n.pos.z) > .08) return .8;
      if(A.st === "toseat"){ n.pos.x = to[0]; n.pos.z = to[1]; A.st = "sit"; A.sit = 0; A.served = false; A.eatT = 9 + A.r() * 8; A.fyaw = R.w.yaw + Math.PI; A.pose = "sit"; R.wait[A.seat] = 0; return 0; }
      R.taken[A.seat] = null; A.seat = -1; A.st = "idle"; A.wait = .8; n.colR = A.colR0; return 0; }
    A.pose = null; A.wait -= dt; if(A.wait > 0){ A.idleFace !== null && (A.fyaw = A.idleFace); return 0; } A.idleFace = null;
    const r = A.r(), R = this.props && this.props.ramen;
    if(R && r < (night ? .45 : .25) && this.freeSeat() >= 0){ const s = this.freeSeat(); R.taken[s] = n; A.seat = s; const ap = R.w.approach[s]; this.goTo(n, A, ap[0], ap[1], (n2, A2) => this.sitDown(n2, A2)); return 0; }
    if(A.seat >= 0) this.leaveSeat(n, A, true);
    if(!night && r < .6 && this.startChat(n, A)) return 0;
    const L = this.grid.list, i = L[Math.floor(A.r() * L.length)], G = this.grid; const x = G.x(i), z = G.z(i);
    if(Math.hypot(x - CFG.hub.cx, z - CFG.hub.cz) > (night ? 16 : 34)) { A.wait = .3; return 0; }
    this.goTo(n, A, x, z, (n2, A2) => { A2.wait = 2 + A2.r() * 5; A2.idleFace = A2.r() * 6.283 - 3.14; }); return 0; }
  freeSeat(){ const R = this.props && this.props.ramen; if(!R) return -1; for(let i = 0; i < R.taken.length; i++) if(!R.taken[i]) return i; return -1; }
  sitDown(n, A){ A.st = "toseat"; A.colR0 = n.colR; n.colR = .22; }
  eat(n, A, dt){ const R = this.props.ramen, s = R.w.seats[A.seat]; n.pos.x = s[0]; n.pos.z = s[1]; A.fyaw = R.w.yaw + Math.PI; A.sit += dt;
    if(!A.served){ A.pose = "sit"; R.wait[A.seat] += dt; if(R.served[A.seat]){ A.served = true; A.sit = 0; } else if(A.sit > 25){ this.leaveSeat(n, A); } return 0; }
    A.pose = "eat"; if(A.sit > A.eatT){ this.leaveSeat(n, A); this.stats.meals++; } return 0; }
  // stand up and step back to the approach point (the seat stays taken until then); hard=true frees it at once
  leaveSeat(n, A, hard){ const R = this.props.ramen, i = A.seat; if(i >= 0){ R.served[i] = false; R.wait[i] = 0; R.w.bowls[i].visible = false; }
    A.pose = null; if(i >= 0 && !hard && A.st === "sit"){ A.st = "unseat"; return; } if(i >= 0) R.taken[i] = null; A.seat = -1; A.st = "idle"; A.wait = .8; A.colR0 !== undefined && (n.colR = A.colR0); }
  startChat(n, A){ const sp = this.spots && this.spots.chat; if(!sp || !sp.length) return false; let best = null, bd = 1e9;
    for(const m of this.managed()){ if(m === n) continue; const B = m.__nl; if(!B || B.kind !== "villager" || B.st !== "idle" || B.chat || B.seat >= 0) continue; if(this.held && this.held.npc === m) continue; const d = Math.hypot(m.pos.x - n.pos.x, m.pos.z - n.pos.z); d < bd && d < 30 && (bd = d, best = m); }
    if(!best) return false; const B = best.__nl; let s = sp[0], sd = 1e9; for(const q of sp){ const d = Math.hypot(q[0] - n.pos.x, q[1] - n.pos.z) + Math.hypot(q[0] - best.pos.x, q[1] - best.pos.z) + (q.busy ? 1e3 : 0); d < sd && (sd = d, s = q); }
    if(s.busy) return false; s.busy = true; const c = { a: n, b: best, spot: s, arrived: 0, t: 0, sp: n, swapT: 2.5, len: 9 + A.r() * 8, done: false, line: -1 }; this.chats.push(c);
    const ang = A.r() * 3.14, ox = Math.cos(ang) * .75, oz = Math.sin(ang) * .75; A.chat = B.chat = c; A.partner = best; B.partner = n;
    const arrive = (m, M) => { M.st = "chatwait"; M.wait = 0; c.arrived++; c.arrived >= 2 && (c.a.__nl.st = c.b.__nl.st = "chat", this.stats.chats++); };
    if(!this.goTo(n, A, s[0] + ox, s[1] + oz, arrive) || !this.goTo(best, B, s[0] - ox, s[1] - oz, arrive)){ this.endChat(c); return false; } return true; }
  endChat(c){ if(c.done) return; c.done = true; c.spot.busy = false; for(const m of [c.a, c.b]){ const M = m.__nl; if(!M) continue; M.chat = null; M.partner = null; M.pose = null; if(M.st === "chat" || M.st === "chatwait" || M.st === "walk" && M.next){ M.st = "idle"; M.next = null; M.pn = 0; } M.wait = 1.5 + M.r() * 3; this.bubble(m, null); } }
  endAct(n, A){ A.chat && !A.chat.done && this.endChat(A.chat); A.seat >= 0 && this.props && this.props.ramen && this.leaveSeat(n, A, true); }
  chatTick(dt){ for(let i = this.chats.length - 1; i >= 0; i--){ const c = this.chats[i]; if(c.done){ this.chats.splice(i, 1); continue; } if(c.a.__nl.st !== "chat" || c.b.__nl.st !== "chat"){ c.wait = (c.wait || 0) + dt; c.wait > 25 && this.endChat(c); continue; }
      c.t += dt; c.swapT -= dt; if(c.swapT <= 0){ c.sp = c.sp === c.a ? c.b : c.a; c.swapT = 2.2 + c.a.__nl.r() * 2; const r = c.a.__nl.r(); this.bubble(c.sp, r < .55 ? "..." : CHAT_LINES[Math.floor(r * 997) % CHAT_LINES.length]); this.bubble(c.sp === c.a ? c.b : c.a, null); }
      if(c.t > c.len) this.endChat(c); } }
  smith(n, A, dt){ const F = this.props && this.props.forge; if(!F){ return this.villager(n, A, dt, false); } const w = F.w;
    if(A.st === "quench"){ A.pose = "dip"; A.fyaw = Math.atan2(w.barrelW[0] - n.pos.x, w.barrelW[1] - n.pos.z); A.wait -= dt; if(A.wait <= 0){ A.st = "idle"; this.goTo(n, A, w.standW[0], w.standW[1], (m, M) => { M.st = "work"; M.wait = 22 + M.r() * 12; }); } return 0; }
    if(A.st !== "work"){ if(Math.hypot(n.pos.x - w.standW[0], n.pos.z - w.standW[1]) > .4){ this.goTo(n, A, w.standW[0], w.standW[1], (m, M) => { M.st = "work"; M.wait = 22 + M.r() * 12; }); return 0; } A.st = "work"; A.wait = 22 + A.r() * 12; }
    A.fyaw = w.yaw; A.pose = this.isHeld(n, this.pdist(n)) ? null : "hammer"; A.wait -= dt;
    if(A.wait <= 0){ this.goTo(n, A, w.barrelW[0], w.barrelW[1], (m, M) => { M.st = "quench"; M.wait = 2.2; this.puff(); }); A.pose = null; }
    return 0; }
  cook(n, A, dt){ const R = this.props && this.props.ramen; if(!R) return this.villager(n, A, dt, false); const w = R.w;
    if(Math.hypot(n.pos.x - w.cookW[0], n.pos.z - w.cookW[1]) > .5 && A.st !== "serve"){ n.pos.x = w.cookW[0]; n.pos.z = w.cookW[1]; }
    if(A.st === "serve"){ A.pose = "serve"; const s = w.seatsW[A.sv]; A.fyaw = Math.atan2(s[0] - n.pos.x, s[1] - n.pos.z); A.wait -= dt; if(A.wait <= 0){ R.served[A.sv] = true; w.bowls[A.sv].visible = true; this.stats.served++; A.st = "cook"; A.wait = 1.5; } return 0; }
    A.st = "cook"; A.pose = "stir"; A.fyaw = w.yaw + w.cookYaw; A.wait -= dt;
    if(A.wait <= 0){ for(let i = 0; i < R.taken.length; i++){ if(R.taken[i] && !R.served[i] && R.wait[i] > 1.5){ A.st = "serve"; A.sv = i; A.wait = 1.1; return 0; } } A.wait = .5; }
    return 0; }
  porter(n, A, dt){ const F = this.props && this.props.forge, R = this.props && this.props.ramen; if(!F || !R) return this.sweeper(n, A, dt);
    A.spd = A.carry ? CFG.speed.carry : CFG.speed.walk;
    if(A.st === "pick" || A.st === "put"){ A.pose = "pick"; A.wait -= dt; if(A.wait <= 0){ A.carry = A.st === "pick"; A.prop && (A.prop.visible = A.carry); A.carry || this.stats.trips++; A.st = "idle"; A.wait = 0; } return 0; }
    A.pose = A.carry ? "carry" : null; A.wait -= dt; if(A.wait > 0) return 0;
    const to = A.carry ? R.w.dropW : F.w.cratesW; this.goTo(n, A, to[0], to[1], (m, M) => { M.st = M.carry ? "put" : "pick"; M.wait = 1; }); return 0; }
  sweeper(n, A, dt){ A.spd = CFG.speed.sweep; A.pose = "sweep"; A.wait -= dt; if(A.wait > 0){ A.pose = null; return 0; } const r = 12.6 + A.r() * 2.5, a = A.ang = (A.ang === undefined ? A.r() * 6.283 : A.ang) + .5 + A.r() * .4;
    this.goTo(n, A, CFG.hub.cx + Math.sin(a) * r, CFG.hub.cz + Math.cos(a) * r, (m, M) => { M.wait = 1.5 + M.r() * 2; }); return 0; }
  kid(n, A, dt, night){ A.spd = CFG.speed.kid * (n.def.id === "nl_hina" ? 1.04 : 1); A.pose = null; A.wait -= dt; if(A.wait > 0) return 0; const K = CFG.kidLoop, L = this.spots.kids; if(!L || !L.length) return this.villager(n, A, dt, night);
    A.ki = ((A.ki === undefined ? (n.def.id === "nl_hina" ? 3 : 0) : A.ki) + 1) % L.length; const p = L[A.ki]; this.goTo(n, A, p[0], p[1], (m, M) => { M.wait = M.r() < .15 ? 1.2 : 0; }); void K; return 0; }
  spar(n, A, dt){ const S = this.spots.spar; if(!S) return this.villager(n, A, dt, false); const me = n.def.id === "nl_sora" ? 0 : 1, p = S[me], q = S[1 - me];
    if(Math.hypot(n.pos.x - p[0], n.pos.z - p[1]) > 1.2 && A.st !== "walk"){ this.goTo(n, A, p[0], p[1], null); return 0; }
    A.fyaw = Math.atan2(q[0] - n.pos.x, q[1] - n.pos.z); if(this.isHeld(n, this.pdist(n))){ A.pose = null; return 0; } A.pt += dt; const c = (A.pt + me * 1.1) % 2.2; A.pose = c < .9 ? "guard" : c < 1.3 ? "punchR" : c < 1.5 ? "guard" : c < 1.9 ? "punchL" : "guard";
    A.tx = p[0] + Math.sin(A.pt * 1.3 + me) * .35; A.tz = p[1] + Math.cos(A.pt * 1.1 + me) * .35; return .6; }
  pdist(n){ const pl = this.g && this.g.player; return pl ? Math.hypot(pl.pos.x - n.pos.x, pl.pos.z - n.pos.z) : 99; }
  managed(){ return this.g ? this.g.npcs.filter(m => m.def && m.def.role === "wander" && m.__nl) : []; }
  // ------------------------------------------------ poses (after the game's own animate; skipped when culled)
  post(n, dt){ const A = n.__nl; if(!A || !this.on) return; const P = n.model && n.model.parts; if(!P || !P.armR || !P.armR.sh || !P.head) return;
    const cam = this.g && this.g.camera; if(cam && cam.position){ const d = Math.hypot(cam.position.x - n.pos.x, cam.position.z - n.pos.z); if(d > CFG.poseDist) return; }
    if(A.rh === null && P.hips) A.rh = P.hips.position.y;
    A.pt2 = (A.pt2 || 0) + dt; const t = A.pt2 + A.ph, held = this.held && this.held.npc === n;
    if(A.prop){ A.prop.visible = A.kind === "porter" ? A.carry : !held || A.kind === "sweeper"; }
    const pose = A.pose, aR = P.armR, aL = P.armL, s = (o, x, z) => { if(!o) return; o.rotation.x = x; z !== undefined && (o.rotation.z = z); };
    // the rig's animate() blends arms/legs back but leaves hips height, torso pitch and head angles alone: restore ours
    if(A.tor){ P.torso && (P.torso.rotation.x = 0); A.tor = false; } if(A.hx){ P.head.rotation.x = 0; A.hx = false; }
    if(pose === "sit" || pose === "eat"){ if(P.hips && A.rh !== null) P.hips.position.y = A.rh - .36; for(const l of [P.legL, P.legR]) if(l){ s(l.hp, -1.45); s(l.kn, 1.4); } P.torso && (A.tor = true, P.torso.rotation.x = .06);
      if(pose === "eat"){ const c = .5 - .5 * Math.cos(t * 2.3), k = Math.sin(t * .7) > -.3 ? c : 0; s(aR.sh, -.7 - k * .65, .15); s(aR.el, -.8 - k * .8); aL && (s(aL.sh, -.8, -.15), s(aL.el, -.9)); A.hx = true, P.head.rotation.x = .15 + k * .1; } }
    else if(pose === "hammer"){ const ph = (t / 1.15) % 1, up = ph < .55 ? ph / .55 : ph < .68 ? 1 - (ph - .55) / .13 : 0, e = up * up * (3 - 2 * up); s(aR.sh, -.55 - e * 2.05, .1); s(aR.el, -.35 - e * .4); aL && (s(aL.sh, -.75, -.1), s(aL.el, -.55)); P.torso && (A.tor = true, P.torso.rotation.x = ph > .55 && ph < .75 ? .2 : .06);
      const was = A.lastPh || 0; if(was < .66 && ph >= .66) this.strike(); A.lastPh = ph; }
    else if(pose === "stir"){ const w = t * 3.2; s(aR.sh, -.95 + .12 * Math.sin(w), .18 * Math.cos(w)); s(aR.el, -.7); aL && s(aL.sh, -.35); }
    else if(pose === "serve"){ s(aR.sh, -1.25, .05); s(aR.el, -.3); aL && (s(aL.sh, -1.15, -.05), s(aL.el, -.3)); }
    else if(pose === "sweep"){ const w = Math.sin(t * 2.6); s(aR.sh, -.55 + .3 * w, .2 * w); s(aR.el, -.3); aL && (s(aL.sh, -.45 + .3 * w, .15 * w), s(aL.el, -.3)); P.torso && (A.tor = true, P.torso.rotation.x = .22); }
    else if(pose === "carry"){ s(aR.sh, -1.05, .12); s(aR.el, -.95); aL && (s(aL.sh, -1.05, -.12), s(aL.el, -.95)); }
    else if(pose === "pick" || pose === "dip"){ P.torso && (A.tor = true, P.torso.rotation.x = .5); s(aR.sh, -1.1); s(aR.el, -.2); aL && (pose === "pick" ? (s(aL.sh, -1.1), s(aL.el, -.2)) : s(aL.sh, -.3)); }
    else if(pose === "talk"){ const k = Math.abs(Math.sin(t * 2.4)); s(aR.sh, -.45 - .5 * k, -.25); s(aR.el, -1.0); A.hx = true; P.head.rotation.x = .06 * Math.sin(t * 3); }
    else if(pose === "listen"){ A.hx = true; P.head.rotation.x = .12 * Math.max(0, Math.sin(t * 1.7)); aL && s(aL.sh, -.25); }
    else if(pose === "guard" || pose === "punchR" || pose === "punchL"){ s(aR.sh, pose === "punchR" ? -1.55 : -1.25, .25); s(aR.el, pose === "punchR" ? -.05 : -1.75); aL && (s(aL.sh, pose === "punchL" ? -1.55 : -1.25, -.25), s(aL.el, pose === "punchL" ? -.05 : -1.75)); }
    if(pose === "sit" || pose === "eat") A.sat = true; else if(A.sat){ A.sat = false; P.hips && A.rh !== null && (P.hips.position.y = A.rh); }
    // glance (head only, eases in and out)
    const gk = A.glT > 0 ? Math.min(1, (CFG.glance.dur - A.glT) * 6, A.glT * 6) : 0; A.gl += ((gk ? A.glYaw * gk : 0) - A.gl) * Math.min(1, dt * 10);
    if(Math.abs(A.gl) > .002){ P.head.rotation.y = A.gl; A.hy = true; } else if(A.hy){ P.head.rotation.y = 0; A.hy = false; A.gl = 0; } }
  // ------------------------------------------------ effects
  strike(){ const F = this.props && this.props.forge; if(!F || !F.sparks) return; this.stats.strikes++; const a = F.w.anvilW; F.sparks.burst(a[0], a[1], a[2], 6 + Math.floor(this.r() * 5), this.r); F.flash = .25; }
  puff(){ const F = this.props && this.props.forge; F && (F.puffT = 1.5); }
  fx(dt){ const P = this.props; if(!P) return; const cam = this.g && this.g.camera, cp = cam && cam.position, night = this.g ? clamp((this.g.night || 0) * 1.4, 0, 1) : 0;
    const near = (x, z) => !cp || Math.hypot(cp.x - x, cp.z - z) < CFG.fxDist;
    const F = P.forge; if(F && near(F.w.x, F.w.z)){ F.sparks && F.sparks.update(dt); F.t += dt; F.flash = Math.max(0, (F.flash || 0) - dt); const fl = .82 + .12 * Math.sin(F.t * 7.1) + .06 * Math.sin(F.t * 17.3) + F.flash;
      F.glow && (F.glow.material.opacity = (.55 + .35 * night) * fl, F.glow.scale.setScalar(1.6 * fl)); F.ground && (F.ground.material.opacity = (.22 + .35 * night) * fl);
      F.w.ember.material.color && F.w.ember.material.color.setRGB(1, .62 + .2 * fl, .45 + .15 * fl); }
    const R = P.ramen; if(R && near(R.w.x, R.w.z)){ R.steam && R.steam.update(dt, R.w.potW[0], R.w.potW[1], R.w.potW[2], cam); for(const l of R.glows) l.material.opacity = .25 + .65 * night; } }
  bubble(n, text){ const A = n.__nl; if(!A) return; const K = this.env.K;
    if(!text){ A.bubble && (A.bubble.visible = false); return; } if(!K || !K.qt) return; this.bub = this.bub || new Map();
    let m = this.bub.get(text); if(!m){ const sp = K.qt(text, { color: "#222", bg: "rgba(255,255,255,0.92)", size: 26 }); m = { mat: sp.material, sx: sp.scale.x, sy: sp.scale.y, proto: sp }; this.bub.set(text, m); }
    if(!A.bubble){ A.bubble = new m.proto.constructor(m.mat); A.bubble.position.y = 2.75; n.model.root.add(A.bubble); }
    A.bubble.material = m.mat; A.bubble.scale.set(m.sx, m.sy, 1); A.bubble.visible = !(this.held && this.held.npc === n); }
  // ------------------------------------------------ world setup
  test(x, z, r){ const K = this.env.K, P = this.P; P.x = x; P.z = z; P.y = K.gy(x, z); K.push(P, r); if(Math.abs(P.x - x) + Math.abs(P.z - z) > 1e-3) return true; if(K.wet && K.wet(x, z)) return true;
    const g = this.g; if(g) for(const m of g.npcs){ if(!m.def || m.def.role === "wander") continue; if(Math.hypot(m.home ? m.home.x - x : m.pos.x - x, m.home ? m.home.z - z : m.pos.z - z) < CFG.hub.npcClear) return true; }
    const b = this.board; if(b && Math.hypot(b[0] - x, b[1] - z) < CFG.hub.boardClear) return true; return false; }
  footOk(w, cx, cz, yaw){ const [x0, x1, z0, z1] = w.foot, c = Math.cos(yaw), s = Math.sin(yaw);
    for(let lx = x0; lx <= x1 + 1e-6; lx += .5) for(let lz = z0; lz <= z1 + 1e-6; lz += .5){ const x = cx + lx * c + lz * s, z = cz - lx * s + lz * c; if(this.test(x, z, .2)) return false; if(roadDist(x, z, this.roads) < CFG.hub.roadPad) return false; } return true; }
  place(w, spots, faceTo){ for(const [x, z] of spots){ const yaw = Math.atan2(faceTo[0] - x, faceTo[1] - z); if(this.footOk(w, x, z, yaw)) return { x, z, yaw }; } return null; }
  toW(w, l, y){ const c = Math.cos(w.yaw), s = Math.sin(w.yaw); return y === undefined ? [w.x + l[0] * c + l[1] * s, w.z - l[0] * s + l[1] * c] : [w.x + l[0] * c + l[2] * s, y, w.z - l[0] * s + l[2] * c]; }
  // stage 1: the forge, stage 2: the stall, stage 3: walk-grid refresh and activity spots (one per frame)
  setupProps(stage = 0){ const K = this.env.K, T = K.T, g = this.g, C = this.env.C, tier = this.tier, all = !stage; stage === 1 || all ? (this.props = {}, this.tex = glowTex(T)) : 0; const tex = this.tex;
    const addCols = w => { for(const [lx, lz, r] of w.cols){ const [x, z] = this.toW(w, [lx, lz]); C && C.add(x, z, r); this.myCols.push([x, z]); } };
    const mkSprite = (color, sc) => { try{ const sp = K.qt(" ", { size: 8, bg: "rgba(0,0,0,0)" }), Mat = sp.material.constructor, m = new Mat({ map: tex, color, transparent: true, blending: ADD, depthWrite: false }); const s = new sp.constructor(m); s.scale.set(sc, sc, 1); return s; }catch(e){ return null; } };
    const fw = (all || stage === 1) && buildForge(T), fp = fw && this.place(fw, CFG.forgeSpots, [0, 0]);
    if(fp){ Object.assign(fw, fp); fw.root.position.set(fp.x, K.gy(fp.x, fp.z), fp.z); fw.root.rotation.y = fp.yaw; g.scene.add(fw.root); addCols(fw);
      const gy = K.gy(fp.x, fp.z); fw.anvilW = this.toW(fw, fw.anvil, gy + fw.anvil[1]); fw.standW = this.toW(fw, fw.stand); fw.barrelW = this.toW(fw, fw.barrel); fw.cratesW = this.toW(fw, fw.crates); const hw = this.toW(fw, fw.hearth, gy + fw.hearth[1]);
      const F = this.props.forge = { w: fw, t: 0, flash: 0, sparks: new Sparks(T, CFG.sparksByTier[tier]) }; g.scene.add(F.sparks.im);
      F.glow = mkSprite(0xff7a2a, 1.6); F.glow && (F.glow.position.set(hw[0], hw[1] + .15, hw[2]), g.scene.add(F.glow));
      const gm = new T.Mesh(new T.PlaneGeometry(4.5, 4.5), new T.MeshBasicMaterial({ map: tex, color: 0xff5a1a, transparent: true, opacity: .3, blending: ADD, depthWrite: false })); gm.rotation.x = -Math.PI / 2; gm.position.set(hw[0], gy + .25, hw[2]); g.scene.add(gm); F.ground = gm; }
    const rw = (all || stage === 2) && buildRamen(T), rp = rw && this.place(rw, CFG.ramenSpots, [CFG.hub.cx, CFG.hub.cz]);
    if(rp){ // prefer facing the nearest road: snap yaw to the axis pointing at the plaza
      Object.assign(rw, rp); rw.root.position.set(rp.x, K.gy(rp.x, rp.z), rp.z); rw.root.rotation.y = rp.yaw; g.scene.add(rw.root); addCols(rw); const gy = K.gy(rp.x, rp.z);
      rw.seatsW = rw.seats.map(s => this.toW(rw, s)); rw.approach = rw.approach.map(s => this.toW(rw, s)); rw.seats = rw.seatsW; rw.cookW = this.toW(rw, rw.cook); rw.potW = this.toW(rw, rw.pot, gy + rw.pot[1]); rw.dropW = this.toW(rw, rw.drop);
      const R = this.props.ramen = { w: rw, taken: [null, null, null], served: [false, false, false], wait: [0, 0, 0], steam: new Steam(T, CFG.steamByTier[tier], tex), glows: [] }; g.scene.add(R.steam.im);
      for(const lp of rw.lampPos){ const s = mkSprite(0xff6a4a, .9); if(s){ const p = this.toW(rw, lp, gy + lp[1]); s.position.set(p[0], p[1], p[2]); g.scene.add(s); R.glows.push(s); } } }
    if(!all && stage !== 3) return;
    for(const w of [this.props.forge && this.props.forge.w, this.props.ramen && this.props.ramen.w]) w && this.grid.refresh(w.x, w.z, 4.5, (x, z, r) => this.test(x, z, r));
    // validated activity spots
    const ok = (x, z) => !this.test(x, z, .8) && this.grid.idx(x, z) >= 0 && this.grid.free[this.grid.nearestFree(x, z)] === 1 && Math.hypot(this.grid.x(this.grid.nearestFree(x, z)) - x, this.grid.z(this.grid.nearestFree(x, z)) - z) < 2;
    this.spots = { chat: CFG.chatSpots.filter(([x, z]) => ok(x, z) && ok(x + .75, z) && ok(x - .75, z)).map(p => p.slice()), spar: null, kids: [] };
    for(let i = 0; i < CFG.sparSpots.length - 1 && !this.spots.spar; i++){ const a = CFG.sparSpots[i], b = [a[0] + 1.8, a[1] + 1.2]; ok(a[0], a[1]) && ok(b[0], b[1]) && (this.spots.spar = [a, b]); }
    for(let i = 0; i < CFG.kidLoop.n; i++){ const a = i / CFG.kidLoop.n * 6.283, x = CFG.hub.cx + Math.sin(a) * CFG.kidLoop.r, z = CFG.hub.cz + Math.cos(a) * CFG.kidLoop.r; ok(x, z) && this.spots.kids.push([x, z]); }
  }
  spawn(){ const K = this.env.K, g = this.g, tier = this.tier; let cap = CFG.capByTier[tier]; this.phone() && (cap = Math.min(cap, CFG.phoneCap)); const T = K.T, G = this.grid;
    const P = this.props, need = { smith: P.forge, cook: P.ramen, porter: P.forge && P.ramen, sora: this.spots.spar, kaede: this.spots.spar, kota: this.spots.kids.length > 3, hina: this.spots.kids.length > 3 };
    this.spawnQ = []; let n = 0; for(const id of CFG.order){ if(n >= cap) break; if(id in need && !need[id]) continue; this.spawnQ.push(id); n++; } }
  // one villager per frame, so building their models never causes one big hitch
  spawnOne(){ const id = this.spawnQ && this.spawnQ.shift(); if(!id) return; const K = this.env.K, g = this.g, T = K.T, G = this.grid, P = this.props; { const c = CAST[id];
      let at; if(id === "smith") at = P.forge.w.standW; else if(id === "cook") at = P.ramen.w.cookW; else if(id === "sora" || id === "kaede") at = this.spots.spar[id === "sora" ? 0 : 1]; else { const L = G.list; const i = L[(hashStr(id) >>> 3) % L.length]; at = [G.x(i), G.z(i)]; }
      const def = { id: "nl_" + id, name: c.name, role: "wander", nl: c.kind, ap: c.ap, at: [at[0], at[1]], lines: c.lines, tagText: c.tagText, scale: c.scale };
      let m; try{ m = K.npc(g, def); }catch(e){ return; } g.npcs.push(m); this.spawned.push(m); const A = this.A(m); m.colR = .3;
      const hand = m.model && m.model.parts && m.model.parts.armR && (m.model.parts.armR.hand || m.model.parts.armR.el);
      const pr = c.kind === "smith" ? hammer(T) : c.kind === "cook" ? ladle(T) : c.kind === "sweeper" ? broom(T) : null;
      if(pr && hand){ pr.position.set(0, -.32, .04); hand.add(pr); A.prop = pr; }
      if(c.kind === "porter" && m.model.parts.torso){ const cr = crate(T); cr.position.set(0, .05, .42); cr.visible = false; m.model.parts.torso.add(cr); A.prop = cr; } }
  }
  teardown(){ const g = this.g; for(const c of this.chats) c.done = true; this.chats.length = 0;
    if(g){ for(const m of this.spawned){ try{ m.remove(); }catch(e){} const i = g.npcs.indexOf(m); i >= 0 && g.npcs.splice(i, 1); }
      const P = this.props; if(P) for(const o of [P.forge && P.forge.w.root, P.forge && P.forge.sparks.im, P.forge && P.forge.glow, P.forge && P.forge.ground, P.ramen && P.ramen.w.root, P.ramen && P.ramen.steam.im, ...(P.ramen ? P.ramen.glows : [])]) o && g.scene.remove(o);
      for(const m of g.npcs) if(m.__nl){ m.__nl.pn = 0; m.__nl.st = "idle"; m.__nl.pose = null; m.__nl.chat = null; m.__nl.seat = -1; } }
    if(this.myCols.length && this.env.C && this.g && this.g.world === this.world){ const S = new Set(this.myCols.map(([x, z]) => x + "," + z)); this.env.C.del((x, z) => S.has(x + "," + z)); }
    this.myCols = []; this.spawned = []; this.spawnQ = null; this.stage = 0; this.props = null; this.grid = null; this.world = null; this.spots = null; }
  hubChunksReady(){ const ow = W.__ow, g = this.g; if(!g.ow || !g.ow.on) return true; if(!ow || !ow.ready || !ow.chunks || !ow.chunkOf) return false;
    for(const x of [-CFG.hub.R, CFG.hub.R]) for(const z of [-CFG.hub.R, CFG.hub.R]){ const [i, j] = ow.chunkOf(x, z); if(!ow.chunks.has(ow.key ? ow.key(i, j) : i * 64 + j)) return false; } return true; }
  // ------------------------------------------------ per frame
  // on = the no-stare walking (any Shinobi village); hub = the Leaf hub's props, grid and extra villagers
  frame(g, dt, Re){ const t0 = this.env.now(); this.pb168 = 0; this.g = g; this.wrapInteract(g); const shin = !!g && !!g.world && !this.bw(), want = shin && this.leafHub(g) && !!this.env.K;
    this.on = shin;
    if(!want){ if(this.world) this.teardown(); return; }
    if(this.world !== g.world){ this.world && this.teardown(); this.world = g.world; this.tier = this.quality(); this.roads = hubRoads(g.world.streets, CFG.hub.cx, CFG.hub.cz); }
    this.board = Re && Re.board || this.board || [8, 1.5];
    const pl = g.player, pd = pl ? Math.hypot(pl.pos.x - CFG.hub.cx, pl.pos.z - CFG.hub.cz) : 0;
    if(!this.grid && pd < 160 && this.hubChunksReady()){ this.grid = new Grid(CFG.hub.cx, CFG.hub.cz, CFG.hub.R, CFG.hub.step); }
    if(this.grid && !this.grid.ready){ this.grid.build((x, z, r) => this.test(x, z, r), (x, z) => this.env.K.gy(x, z), CFG.gridBudgetMs, this.env.now);
      this.grid.ready && (this.stage = 1); }
    else if(this.grid && this.stage){ try{ this.stage === 1 ? this.setupProps(1) : this.stage === 2 ? this.setupProps(2) : (this.setupProps(3), this.spawn()); }catch(e){ this.stage = 0; try{ console.warn("npclife setup", e); }catch(_){} }
      this.stage && (this.stage = this.stage < 3 ? this.stage + 1 : 0); }
    else if(this.grid && this.grid.ready && this.spawnQ && this.spawnQ.length) this.spawnOne();
    dt = Math.min(dt || 0, .1); this.chatTick(dt); this.fx(dt);
    // night: kids, sparrers, porter and sweeper go home; back in the morning
    const night = g.night > .6; for(const m of this.spawned){ const k = m.def.nl, away = night && (k === "kid" || k === "spar" || k === "porter" || k === "sweeper"); m.model && (m.__nlAway = away); away && m.model && (m.model.root.visible = false); }
    this.ms = this.env.now() - t0; }
}

function pb168On(){ try{ if(W.__slNpcPath168 === false) return false; const l = W.localStorage; return !(l && l.getItem("slNpcPath168") === "0"); }catch(e){ return true; } }
// ---------------------------------------------------------------- install (browser)
export function install(env = liveEnv()){
  const L = new Life(env);
  W.__SLnpcLifeObj = L;
  W.__SLnpcLife = (g, dt, Re) => { try{ L.frame(g, dt, Re); }catch(e){ L.on = false; } };
  W.__SLnpcStay = (n, dt, d) => { try{ return L.stay(n, dt, d); }catch(e){ const pl = n.game && n.game.player; return d < 4 && !!pl && !pl.dead; } };
  W.__SLnpcDrive = (n, dt, pl, d) => { try{ if(n.__nlAway) return L.out[0] = L.out[1] = 0, L.out; return L.drive(n, dt, pl, d); }catch(e){ return null; } };
  W.__SLnlC = (a, dp) => { if(!L.on) return dp < 5 && a.st !== "flee"; return false; };   // crowd: keep walking unless talked to (talkT)
  return L;
}
if(typeof window !== "undefined" && !W.__SLnpcLifeNoAuto) install();
