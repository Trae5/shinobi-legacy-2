// anim.js - Shinobi Legacy: Remastered, animation core V2 (combat & animation overhaul, phase 1).
// Loaded lazily by game.js (same ?v= as the other modules). Purely visual: it only writes joint
// rotations / body offsets of the procedural rig (root > body > hips > torso > head, armL/armR {sh, el},
// legL/legR {hp, kn}). It never reads or writes saves, never changes entity state, timers, damage,
// hitboxes or anything that is sent over the network.
//
// How it plugs in: game.js PE() builds every character with
//   animate: function(P,H){ var D=globalThis.__slA2; return D&&D.on() ? D.drive(this,E,P,H,parts,body,root) : E(P,H) }
// so with the flag off (window.__slAnimV2 = false) the original animator E runs alone, byte-for-byte as before.
// drive() runs the original E first (hair, cloak, kunai visibility and its own little state stay intact),
// then layers the V2 pose on top:
//   locomotion (accel/decel, gait blend walk-run-sprint, directional strafe/backpedal, turn bank, stop, air, land)
//   + action layer (attacks/combos per weapon class, block, cast, throw, dodge) with crossfades & recovery tails
//   + hit reactions (directional, strength-scaled flinch/stagger, block impact, guard break, knockdown & get-up, death)
//   + injury overlay (lost arm hangs, low-HP wounded posture, limp; severity scales the change)
//   -> inertial blending (any remaining jump in the target is absorbed and decays like a damped spring)
// A post pass runs after every other animate wrapper (eqm sword draw/guard, Bleach soul-reaper poses) and
// smooths the joints those wrappers overwrite, so their pose changes no longer snap either.
//
// Flag: window.__slAnimV2 = false (or localStorage slAnimV2 = "0") turns V2 off; it fades out over 0.3 s and the
// original animation takes over. Any exception inside V2 falls back to the original pose for that model.
//
// up47 (a2.3): locomotion source switch + fixes.
//   Movement style: "classic" = the original animator E's walk / run / ninja run / jump / fall / land / idle (the
//   pre-up32 movement, byte-identical source in game.js since m16) is the locomotion layer; V2 still layers attacks,
//   block, cast, throw, dodge, hit reactions, deaths and injuries on top. "new" = the V2 locomotion of a2.2.
//   Chosen per frame: SL.introActive -> new (the intro is choreographed for it); window.__slOldMove === true ->
//   classic; === false -> new; otherwise the module default (setLoco; "new" here, mv.js makes "classic" the game
//   default and drives the Settings toggle). Classic walks clean on hurt legs (window.__slLimp=true adds the limp
//   overlay there too); New limps (window.__slLimp=false turns limp visuals off in both). Low HP no longer makes anyone limp (window.__slLowHpLimp=true restores it).
//   Fixes: inertial blend kept a stale joint velocity after a discontinuity, so a joint kept drifting and then sat
//   at a wrong angle for as long as the target stayed still (the "frozen" knee / sideways forearm); joint limits
//   (no backward elbow or knee, no sideways forearm unless the arm is raised); NaN guard; elbow/knee/hand local
//   positions held at their rest offsets (re-captured when g3d swaps the body); remote players' grounded flag
//   debounced (stairs no longer flash the air pose); the local player settles to idle when the body stops moving
//   while the game still reports speed (movement locked). lastAnim(model) lets mv.js spot a model the game stopped
//   animating (menus, exam freezes) and settle it to idle on the ground.

export const VERSION = "a2.5";
const TAU = Math.PI * 2, PI = Math.PI;

/* ------------------------------------------------------------------ channels */
const CHN = ["bx", "by", "bz", "bpy", "bpz", "bsy", "pvh", "hpx", "hry", "trx", "try", "trz", "hdx", "hdy",
  "Lsx", "Lsz", "Lsy", "Lex", "Lez", "Rsx", "Rsz", "Rsy", "Rex", "Rez", "Llx", "Llz", "Lkx", "Rlx", "Rlz", "Rkx", "spz"];
const N = CHN.length, C = {}; CHN.forEach((n, i) => { C[n] = i; });
export const CHANNELS = CHN.slice();
const ANG = new Uint8Array(N); ANG[C.bx] = 1; ANG[C.by] = 1;               // wrapped angles (flips, spins)
const GRP = new Uint8Array(N);                                             // 0 upper, 1 lower, 2 body
for(const n of ["Llx", "Llz", "Lkx", "Rlx", "Rlz", "Rkx", "hry", "hpx", "bpy", "bsy"]) GRP[C[n]] = 1;
for(const n of ["bx", "by", "bz", "bpz", "pvh"]) GRP[C[n]] = 2;
// which channels the original animator writes: 2 = always, 1 = blocky rigs only, 0 = never (V2-only channels)
const BASEW = new Uint8Array(N);
for(const n of ["bx", "by", "bpy", "try", "hdx", "Lsx", "Lsz", "Lex", "Rsx", "Rsz", "Rex", "Llx", "Lkx", "Rlx", "Rkx"]) BASEW[C[n]] = 2;
for(const n of ["bz", "bsy", "hpx", "hdy", "Lez", "Rez", "spz"]) BASEW[C[n]] = 1;
const ARMCH = ["Lsx", "Lsz", "Lsy", "Lex", "Lez", "Rsx", "Rsz", "Rsy", "Rex", "Rez"].map(n => C[n]);
const RARM = new Uint8Array(N); for(const n of ["Rsx", "Rsz", "Rsy", "Rex", "Rez"]) RARM[C[n]] = 1;
const TWISTY = new Uint8Array(N); TWISTY[C.try] = TWISTY[C.trx] = TWISTY[C.hdy] = 1;
const POSTCH = ["Lsx", "Lsz", "Lex", "Lez", "Rsx", "Rsz", "Rex", "Rez", "trx", "try", "hdx", "Llx", "Lkx", "Rlx", "Rkx"].map(n => C[n]);

/* ------------------------------------------------------------------ helpers */
const cl = (x, a, b) => x < a ? a : x > b ? b : x;
const sm = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const wrapA = a => a - TAU * Math.round(a / TAU);
const lerpA = (a, b, t) => a + wrapA(b - a) * t;
const ease = t => { t = cl(t, 0, 1); return t * t * (3 - 2 * t); };
const easeOut = t => { t = cl(t, 0, 1); return 1 - (1 - t) * (1 - t); };
const damp = (cur, tgt, tau, dt) => tau <= 0 ? tgt : cur + (tgt - cur) * (1 - Math.exp(-dt / tau));
const now = () => (globalThis.performance && performance.now ? performance.now() : Date.now());

/* ------------------------------------------------------------------ flag & master weight */
let LSOFF = false;
try { LSOFF = !!(globalThis.localStorage && globalThis.localStorage.getItem("slAnimV2") === "0"); } catch (e) {}
const FLAG = () => globalThis.__slAnimV2 !== false && !LSOFF && !DISABLED;
let DISABLED = false, ERRS = 0, MW = FLAG() ? 1 : 0, MWT = now(), WASON = MW > 0;
const TRACK = [];                                   // WeakRefs to model states (for the fade-out cleanup)
export const stats = { frames: 0, models: 0, errors: 0, lastErr: "", posts: 0, absorbed: 0, restFix: 0, nanFix: 0, clamped: 0, stalls: 0, classic: 0 };
/* ------------------------------------------------------------------ locomotion source (up47) */
let LOCO = "new";
function locoNow(){
  try { const g = globalThis.SL; if(g && g.introActive) return "new"; } catch (e) {}
  const f = globalThis.__slOldMove; return f === true ? "classic" : f === false ? "new" : LOCO;
}
function on(){
  const tgt = FLAG() ? 1 : 0, t = now(), dt = cl((t - MWT) / 1000, 0, .25); MWT = t;
  if(MW !== tgt){ MW = tgt > MW ? Math.min(1, MW + dt / .3) : Math.max(0, MW - dt / .3); if(dt === 0 && tgt === 0 && !WASON) MW = 0; }
  if(MW <= 0 && WASON){ WASON = false; cleanupAll(); }
  if(MW > 0) WASON = true;
  return MW > 0;
}
function cleanupAll(){ // V2 fully faded out: return the V2-only channels to rest, the original animator owns the rest
  for(let i = TRACK.length - 1; i >= 0; i--){
    const S = TRACK[i].deref ? TRACK[i].deref() : TRACK[i];
    if(!S){ TRACK.splice(i, 1); continue; }
    try { unswapBlades(S); if(S.scaled){ armScale(S, S.scaled, 1); S.scaled = null; } const v = new Float32Array(N); readJ(S, v); for(let c = 0; c < N; c++) if(BASEW[c] === 0 || (BASEW[c] === 1 && !S.blk)) v[c] = 0; writeJ(S, v); S.init = false; } catch (e) {}
  }
}

/* ------------------------------------------------------------------ joint IO */
function readJ(S, v){
  const p = S.parts, b = S.body;
  v[C.bx] = b.rotation.x; v[C.by] = b.rotation.y; v[C.bz] = b.rotation.z;
  v[C.bpy] = b.position.y; v[C.bpz] = b.position.z; v[C.bsy] = b.scale.y - 1; v[C.pvh] = 0;
  v[C.hpx] = p.hips.position.x; v[C.hry] = p.hips.rotation.y;
  v[C.trx] = p.torso.rotation.x; v[C.try] = p.torso.rotation.y; v[C.trz] = p.torso.rotation.z;
  v[C.hdx] = p.head.rotation.x; v[C.hdy] = p.head.rotation.y;
  const L = p.armL, R = p.armR;
  v[C.Lsx] = L.sh.rotation.x; v[C.Lsz] = L.sh.rotation.z; v[C.Lsy] = L.sh.rotation.y; v[C.Lex] = L.el.rotation.x; v[C.Lez] = L.el.rotation.z;
  v[C.Rsx] = R.sh.rotation.x; v[C.Rsz] = R.sh.rotation.z; v[C.Rsy] = R.sh.rotation.y; v[C.Rex] = R.el.rotation.x; v[C.Rez] = R.el.rotation.z;
  v[C.Llx] = p.legL.hp.rotation.x; v[C.Llz] = p.legL.hp.rotation.z; v[C.Lkx] = p.legL.kn.rotation.x;
  v[C.Rlx] = p.legR.hp.rotation.x; v[C.Rlz] = p.legR.hp.rotation.z; v[C.Rkx] = p.legR.kn.rotation.x;
  v[C.spz] = S.blk ? L.sh.position.z : 0;
  // the pivot channel is folded into the body position on write; undo it on read
  if(S.lastPvh){ v[C.bpy] -= S.lastPvh * (1 - Math.cos(v[C.bx])); v[C.bpz] += S.lastPvh * Math.sin(v[C.bx]); }
}
function writeJ(S, v){
  const p = S.parts, b = S.body, pv = v[C.pvh];
  b.rotation.x = v[C.bx]; b.rotation.y = v[C.by]; b.rotation.z = v[C.bz];
  b.position.y = v[C.bpy] + pv * (1 - Math.cos(v[C.bx])); b.position.z = v[C.bpz] - pv * Math.sin(v[C.bx]); S.lastPvh = pv;
  const sy = 1 + v[C.bsy]; b.scale.y = sy; if(S.blk) b.scale.x = b.scale.z = 1 + (1 - sy) * .5;
  p.hips.position.x = v[C.hpx]; p.hips.rotation.y = v[C.hry];
  p.torso.rotation.x = v[C.trx]; p.torso.rotation.y = v[C.try]; p.torso.rotation.z = v[C.trz];
  p.head.rotation.x = v[C.hdx]; p.head.rotation.y = v[C.hdy];
  const L = p.armL, R = p.armR;
  L.sh.rotation.x = v[C.Lsx]; L.sh.rotation.z = v[C.Lsz]; L.sh.rotation.y = v[C.Lsy]; L.el.rotation.x = v[C.Lex]; L.el.rotation.z = v[C.Lez];
  R.sh.rotation.x = v[C.Rsx]; R.sh.rotation.z = v[C.Rsz]; R.sh.rotation.y = v[C.Rsy]; R.el.rotation.x = v[C.Rex]; R.el.rotation.z = v[C.Rez];
  p.legL.hp.rotation.x = v[C.Llx]; p.legL.hp.rotation.z = v[C.Llz]; p.legL.kn.rotation.x = v[C.Lkx];
  p.legR.hp.rotation.x = v[C.Rlx]; p.legR.hp.rotation.z = v[C.Rlz]; p.legR.kn.rotation.x = v[C.Rkx];
  if(S.blk) L.sh.position.z = R.sh.position.z = v[C.spz];
}

/* ------------------------------------------------------------------ move library */
// A move: keys [[t, {channel: value}]], times in seconds of state time. Channels a move never names are left to
// the layers below it. `fix`: keys up to this time are absolute (the strike lines up with the game's hit frame,
// which is fixed); later keys stretch with the attack-speed multiplier. `nom`: nominal state length.
// `lower`: how much of the legs/hips the move owns. `fin`: fade-in seconds, `rec`: recovery tail after the state ends.
function compile(def, name){
  const keys = def.keys, nk = keys.length, ts = new Float32Array(nk), vals = new Float32Array(nk * N), mask = new Uint8Array(N);
  for(let k = 0; k < nk; k++){ ts[k] = keys[k][0]; for(const n in keys[k][1]){ if(!(n in C)) throw new Error("bad channel " + n + " in " + name); mask[C[n]] = 1; } }
  for(let c = 0; c < N; c++){
    if(!mask[c]) continue;
    const def_ = []; for(let k = 0; k < nk; k++){ const v = keys[k][1][CHN[c]]; if(v !== undefined) def_.push([k, v]); }
    for(let k = 0; k < nk; k++){
      let v = keys[k][1][CHN[c]];
      if(v === undefined){
        let a = null, b = null; for(const d of def_){ if(d[0] < k) a = d; if(d[0] > k && !b) b = d; }
        v = a && b ? lerp(a[1], b[1], (ts[k] - ts[a[0]]) / (ts[b[0]] - ts[a[0]] || 1)) : (a || b)[1];
      }
      vals[k * N + c] = v;
    }
  }
  return { name, ts, vals, mask, nk, end: ts[nk - 1], fix: def.fix ?? .12, nom: def.nom || ts[nk - 1], lower: def.lower ?? .85,
    body: def.body ?? def.lower ?? .85, fin: def.fin ?? .05, rec: def.rec ?? .2, hand: def.hand || "R", strike: def.strike ?? .08, loop: !!def.loop };
}
function sample(mc, t, out){ // C1 cubic Hermite (Catmull-Rom tangents, flat at the ends) over every masked channel
  const ts = mc.ts, nk = mc.nk, V = mc.vals;
  if(nk === 1 || t <= ts[0]){ for(let c = 0; c < N; c++) if(mc.mask[c]) out[c] = V[c]; return; }
  if(t >= ts[nk - 1]){ const o = (nk - 1) * N; for(let c = 0; c < N; c++) if(mc.mask[c]) out[c] = V[o + c]; return; }
  let k = 0; while(k < nk - 2 && t > ts[k + 1]) k++;
  const t0 = ts[k], t1 = ts[k + 1], h = t1 - t0, u = (t - t0) / h, u2 = u * u, u3 = u2 * u;
  const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
  for(let c = 0; c < N; c++){
    if(!mc.mask[c]) continue;
    const p0 = V[k * N + c], p1 = V[(k + 1) * N + c];
    const m0 = k > 0 ? (p1 - V[(k - 1) * N + c]) / (t1 - ts[k - 1]) * h : 0;
    const m1 = k + 2 < nk ? (V[(k + 2) * N + c] - p0) / (ts[k + 2] - t0) * h : 0;
    out[c] = h00 * p0 + h10 * m0 + h01 * p1 + h11 * m1;
  }
}
function mirror(def){ // swap sides; rotations about y and z flip sign
  const sw = n => /^[LR][sel][xyz]$/.test(n) || /^[LR][lk][xz]$/.test(n) ? (n[0] === "L" ? "R" : "L") + n.slice(1) : n;
  const neg = n => /^(by|bz|hpx|hry|try|trz|hdy|Lsz|Lsy|Lez|Rsz|Rsy|Rez|Llz|Rlz)$/.test(n);
  return Object.assign({}, def, { hand: def.hand === "L" ? "R" : "L", keys: def.keys.map(([t, o]) => { const r = {}; for(const n in o) r[sw(n)] = neg(n) ? -o[n] : o[n]; return [t, r]; }) });
}

// Shared poses (sign conventions: sh.x < 0 = arm forward/up, el.x < 0 = elbow bent, armL sh.z > 0 / armR sh.z < 0 =
// arm inward, hp.x < 0 = thigh forward, kn.x > 0 = knee bent, torso.y < 0 turns the armR shoulder forward,
// trx/bx > 0 = lean forward, bz > 0 tips the top toward -x).
const P_SWORD_GUARD = { Rsx: -.85, Rsz: -.22, Rex: -.8, Lsx: -.95, Lsz: .5, Lex: -1.05, Rez: 0, Lez: 0, try: .22, hry: -.25, trx: .06, hdy: -.1, Llx: .22, Lkx: .42, Rlx: -.3, Rkx: .34, Llz: -.07, Rlz: .05, bpy: -.06 };
const P_FIST_GUARD = { Lsx: -.95, Lsz: .28, Lex: -1.75, Rsx: -.7, Rsz: -.25, Rex: -1.65, try: -.18, hry: .22, trx: .05, Llx: -.25, Lkx: .34, Rlx: .2, Rkx: .4, bpy: -.05 };
const G = (o, extra) => Object.assign({}, o, extra || {});
// one-handed guard: side-on, blade forward at chest height, free arm back and out for balance
const P_OH_GUARD = { Rsx: -.95, Rsz: .05, Rex: -.55, Rez: 0, Lsx: .35, Lsz: -.45, Lex: -.5, try: -.45, hry: .35, trx: .04, hdy: .3, Llx: .3, Lkx: .38, Rlx: -.35, Rkx: .3, Llz: -.05, Rlz: .08, bpy: -.05 };

const DEFS = {
  /* ---- sword (two-handed katana; zanpakuto uses the same set) ---- */
  // 1: kesa-giri, high-right to low-left diagonal
  sA1: { nom: .3, strike: .085, keys: [
    [0, G(P_SWORD_GUARD, { bpz: 0 })],
    [.04, { bpz: -.05, Rsx: -2.45, Rsz: .55, Rex: -1.05, Lsx: -2.1, Lsz: .6, Lex: -1.3, try: .55, trx: -.12, hry: .2, bx: -.04, Rlx: -.32, Rkx: .3, Llx: .22, Lkx: .34, bpy: -.04, hdy: -.15 }],
    [.1, { bpz: .16, Rsx: -.35, Rsz: -.4, Rex: -.25, Lsx: -.55, Lsz: .75, Lex: -.6, try: -.55, trx: .3, hry: -.12, bx: .12, Rlx: -.58, Rkx: .58, Llx: .38, Lkx: .32, bpy: -.11, hdy: .1 }],
    [.2, { bpz: .2, Rsx: .05, Rsz: -.5, Rex: -.3, Lsx: -.3, try: -.7, trx: .26 }],
    [.42, G(P_SWORD_GUARD, { bpz: 0 })]] },
  // 2: gyaku-kesa, rising backhand from where 1 ended
  sA2: { nom: .3, strike: .085, keys: [
    [0, { Rsx: .05, Rsz: -.5, Rex: -.3, Lsx: -.35, Lsz: .7, Lex: -.6, try: -.65, trx: .24, bx: .1 }],
    [.045, { Rsx: .25, Rsz: -.62, Rex: -.35, Lsx: -.2, try: -.8, trx: .3, bpy: -.1, Rlx: -.45, Rkx: .6, Llx: .3, Lkx: .45 }],
    [.1, { bpz: .16, Rsx: -2.15, Rsz: .7, Rex: -.55, Lsx: -1.9, Lsz: .55, Lex: -.9, try: .55, trx: -.16, bx: -.06, bpy: -.02, Rlx: -.2, Rkx: .3, Llx: .2, Lkx: .25, hdy: -.1 }],
    [.2, { bpz: .2, Rsx: -2.6, Rsz: .9, Rex: -.7, Lsx: -2.3, try: .7, trx: -.2 }],
    [.42, G(P_SWORD_GUARD, { bpz: 0 })]] },
  // 3: wide stepping horizontal sweep (the game's 3rd hit knocks back and launches)
  sA3: { nom: .45, strike: .095, keys: [
    [0, { Rsx: -2.2, Rsz: .7, Rex: -.6, Lsx: -1.8, try: .6 }],
    [.05, { Rsx: -1.45, Rsz: 1.25, Rex: -.4, Lsx: -1.2, Lsz: .9, Lex: -1.1, try: 1.05, hry: .35, trx: .05, bpy: -.13, Rlx: -.25, Rkx: .55, Llx: .3, Lkx: .6, hdy: -.25 }],
    [.11, { bpz: .2, Rsx: -1.55, Rsz: -.55, Rex: -.15, Lsx: -1.5, Lsz: .4, Lex: -.4, try: -1.0, hry: -.4, trx: .18, bx: .1, bpy: -.15, Rlx: -.75, Rkx: .7, Llx: .45, Lkx: .25, hdy: .3 }],
    [.24, { Rsx: -1.35, Rsz: -.85, Rex: -.25, try: -1.25, hry: -.5, bx: .15 }],
    [.45, { Rsx: -1.0, Rsz: -.4, Rex: -.6, try: -.6, hry: -.2, bx: .05 }],
    [.62, G(P_SWORD_GUARD, { bpz: 0 })]] },
  // 4: thrust lunge (second cycle, first hit)
  sA4: { nom: .3, strike: .085, keys: [
    [0, { Rsx: -1.0, Rsz: -.3, Rex: -.7, Lsx: -1.0, Lsz: .5, Lex: -1.0, try: -.3 }],
    [.045, { Rsx: -1.25, Rsz: .25, Rex: -1.95, Lsx: -1.2, Lsz: .55, Lex: -1.6, try: .45, trx: -.05, bx: -.06, Rlx: -.2, Rkx: .3, Llx: .3, Lkx: .55, bpy: -.06 }],
    [.1, { bpz: .3, Rsx: -1.62, Rsz: -.05, Rex: -.02, Lsx: -1.5, Lsz: .35, Lex: -.25, try: -.28, trx: .22, bx: .22, Rlx: -.85, Rkx: .7, Llx: .55, Lkx: .12, bpy: -.16, hdx: .08 }],
    [.22, { bpz: .32, Rsx: -1.58, Rex: -.05, Lsx: -1.45, bx: .2 }],
    [.42, G(P_SWORD_GUARD, { bpz: 0 })]] },
  // 5: crescent spin cut (the body turns a full circle; the blade crosses the front on the hit frame)
  sA5: { nom: .3, strike: .09, lower: .9, keys: [
    [0, { Rsx: -1.4, Rsz: .3, Rex: -.4, Lsx: -1.3, Lsz: .45, Lex: -.8, by: 0, try: .1 }],
    [.04, { Rsx: -1.5, Rsz: 1.05, Rex: -.25, Lsx: -.6, Lsz: -.5, Lex: -.4, by: .4, try: .35, bpy: -.1, Lkx: .5, Rkx: .5 }],
    [.09, { by: -1.57, try: -.2, Rsz: .95, bpy: -.14, Lkx: .55, Rkx: .4, Rlx: -.3, Llx: .25 }],
    [.17, { by: -3.6, try: -.3, Rsz: .7, bpy: -.1 }],
    [.25, { by: -TAU, Rsx: -1.3, Rsz: -.3, Rex: -.5, Lsx: -1.0, Lsz: .5, Lex: -1.0, try: -.1, bpy: -.06 }],
    [.42, G(P_SWORD_GUARD, { by: -TAU })]] },
  // 6: leaping overhead finisher (second cycle, third hit)
  sA6: { nom: .45, strike: .1, keys: [
    [0, { Rsx: -2.0, Rex: -.6, Lsx: -1.8, Lex: -.9 }],
    [.05, { Rsx: -2.95, Rsz: .15, Rex: -.55, Lsx: -2.85, Lsz: .35, Lex: -.7, trx: -.28, bx: -.08, bpy: -.04, Llx: -.7, Lkx: 1.1, Rlx: -.5, Rkx: .9, hdx: -.1 }],
    [.11, { Rsx: -.25, Rsz: -.1, Rex: -.1, Lsx: -.35, Lsz: .5, Lex: -.25, trx: .55, bx: .3, bpy: -.22, Rlx: -.95, Rkx: .9, Llx: .5, Lkx: .55, hdx: .1 }],
    [.3, { Rsx: -.15, trx: .5, bx: .28, bpy: -.2 }],
    [.62, G(P_SWORD_GUARD)]] },
  // iai draw-cut: the first strike right after the blade leaves the sheath
  sIai: { nom: .3, strike: .08, keys: [
    [0, { Rsx: .35, Rsz: -.45, Rex: -1.3, Lsx: .1, Lsz: .45, Lex: -1.2, try: .5, hry: .3, bpy: -.1, Rlx: -.4, Rkx: .55, Llx: .3, Lkx: .5, trx: .12 }],
    [.1, { Rsx: -1.45, Rsz: 1.0, Rex: -.1, Lsx: .25, Lsz: -.3, Lex: -.4, try: -.7, hry: -.3, bx: .1, bpy: -.12, Rlx: -.7, Rkx: .6 }],
    [.22, { Rsx: -1.6, Rsz: 1.2, Rex: -.15, try: -.85 }],
    [.42, G(P_SWORD_GUARD)]] },
  // running slash: dash-through cut out of a sprint
  sRun: { nom: .3, strike: .085, lower: .75, keys: [
    [0, { Rsx: .7, Rsz: .3, Rex: -.3, Lsx: -.6, try: .3, bx: .35, trx: .1 }],
    [.05, { Rsx: .55, Rsz: -.5, Rex: -.4, Lsx: -.3, try: .5, bx: .42, bpy: -.12, Rlx: -.6, Rkx: .5, Llx: .5, Lkx: .7 }],
    [.1, { Rsx: -1.4, Rsz: 1.1, Rex: -.1, Lsx: .4, Lsz: -.4, try: -.8, bx: .32, bpy: -.14, Rlx: -.8, Rkx: .6, Llx: .6, Lkx: .3 }],
    [.24, { Rsx: -1.3, Rsz: 1.25, try: -.9, bx: .2 }],
    [.45, G(P_SWORD_GUARD)]] },
  // aerial slash
  sAir: { nom: .3, strike: .085, lower: .55, keys: [
    [0, { Rsx: -2.3, Rsz: .5, Rex: -.8, Lsx: -2.0, Lsz: .5, Lex: -1.0, try: .5, Llx: -.6, Lkx: 1.1, Rlx: -.2, Rkx: .8 }],
    [.1, { Rsx: -.6, Rsz: -.5, Rex: -.2, Lsx: -.7, Lsz: .7, try: -.6, trx: .35, bx: .25, Llx: -.9, Lkx: 1.3, Rlx: .1, Rkx: .9 }],
    [.24, { Rsx: -.3, Rsz: -.6, try: -.7, trx: .3 }],
    [.42, { Rsx: -1.0, Rsz: -.2, Rex: -.7, Lsx: -1.0, Lsz: .5, Lex: -1.0, try: 0, trx: .05, bx: .05 }]] },
  // charged overhead (jodan) heavy: rises to t .28, falls on the .32 hit, lunges with the game's .30-.42 step
  sHeavy: { nom: .6, fix: .6, strike: .3, fin: .08, rec: .26, keys: [
    [0, G(P_SWORD_GUARD, { bpz: 0 })],
    [.12, { bpz: -.08, Rsx: -2.7, Rsz: .2, Rex: -.8, Lsx: -2.6, Lsz: .4, Lex: -.9, trx: -.22, bx: -.08, hry: .2, try: .25, bpy: -.08, Rlx: -.15, Rkx: .45, Llx: .35, Lkx: .6 }],
    [.26, { Rsx: -3.05, Rsz: .15, Rex: -.95, Lsx: -2.95, Lsz: .38, Lex: -1.0, trx: -.32, bx: -.14, hry: .3, try: .3, bpy: -.12, Rlx: -.1, Rkx: .55, Llx: .45, Lkx: .7, hdx: -.12 }],
    [.33, { bpz: .3, Rsx: -.1, Rsz: -.05, Rex: -.08, Lsx: -.25, Lsz: .5, Lex: -.2, trx: .62, bx: .36, hry: -.15, try: -.15, bpy: -.24, Rlx: -.95, Rkx: .85, Llx: .55, Lkx: .35, hdx: .15 }],
    [.46, { Rsx: .1, Lsx: -.1, trx: .55, bx: .3, bpy: -.22 }],
    [.6, { Rsx: -.4, Rex: -.4, Lsx: -.5, trx: .3, bx: .15, bpy: -.14 }],
    [.86, G(P_SWORD_GUARD, { bpz: 0 })]] },
  // combo finisher heavy: coiled spinning cleave, the blade crosses the front on the .32 hit
  sFin: { nom: .6, fix: .6, strike: .31, fin: .06, rec: .26, lower: .95, keys: [
    [0, { Rsx: -1.3, Rsz: .3, Rex: -.5, Lsx: -1.1, Lsz: .5, Lex: -.9, by: 0 }],
    [.2, { Rsx: -1.45, Rsz: 1.25, Rex: -.25, Lsx: -.5, Lsz: -.45, Lex: -.5, by: .55, try: .9, hry: .35, bpy: -.17, Lkx: .75, Rkx: .65, Llx: .3, Rlx: -.3, hdy: -.3 }],
    [.26, { by: .62, try: 1.0, bpy: -.2 }],
    [.31, { by: -1.57, try: -.25, Rsz: 1.05, bpy: -.2, Rlx: -.55, Rkx: .55 }],
    [.42, { by: -4.2, try: -.4, Rsz: .8, bpy: -.16 }],
    [.52, { by: -TAU, Rsx: -1.2, Rsz: -.5, Rex: -.4, try: -.3, bpy: -.12 }],
    [.86, G(P_SWORD_GUARD, { by: -TAU })]] },
  // heavy in the air: plunging downward strike, blade point down
  sPlunge: { nom: .6, fix: .6, strike: .3, lower: .7, keys: [
    [0, { Rsx: -2.0, Rex: -.6, Lsx: -1.8, Lex: -.8, Llx: -.8, Lkx: 1.3, Rlx: -.6, Rkx: 1.2 }],
    [.25, { Rsx: -2.9, Rsz: .2, Rex: -1.4, Lsx: -2.8, Lex: -1.4, trx: -.25, Llx: -1.0, Lkx: 1.6, Rlx: -.8, Rkx: 1.5 }],
    [.33, { Rsx: -.6, Rex: -1.5, Lsx: -.7, Lex: -1.5, trx: .55, bx: .35, Llx: -.3, Lkx: .9, Rlx: .2, Rkx: 1.0, bpy: -.15 }],
    [.6, { Rsx: -.5, Rex: -1.2, trx: .45, bx: .25, bpy: -.18 }],
    [.86, G(P_SWORD_GUARD)]] },
  sBlock: { loop: true, fin: .1, rec: .16, lower: .7, keys: [[0, { Rsx: -1.05, Rsz: .55, Rex: -1.15, Lsx: -1.0, Lsz: .45, Lex: -1.25, try: .15, trx: .08, bx: .04, Llz: -.12, Rlz: .12, Lkx: .45, Rkx: .45, Llx: .1, Rlx: -.18, bpy: -.08, hdx: .05 }]] },
  sDodge: { nom: .36, fix: .36, fin: .03, rec: .14, lower: 1, keys: [
    [0, { bx: .2, Rsx: .2, Rsz: .2, Lsx: -.6 }],
    [.06, { bx: .55, trx: .2, bpy: -.28, Rsx: .9, Rsz: .3, Rex: -.15, Lsx: -1.1, Lsz: -.2, Lex: -.4, Llx: -.9, Lkx: .5, Rlx: .7, Rkx: .4 }],
    [.26, { bx: .5, bpy: -.26 }],
    [.36, { bx: .15, bpy: -.08, Rsx: -.4, Lsx: -.6, Llx: -.2, Lkx: .35, Rlx: .1, Rkx: .4 }]] },
  sDodgeBack: { nom: .36, fix: .36, fin: .03, rec: .14, lower: 1, keys: [
    [0, { bx: -.1 }],
    [.07, { bx: -.35, trx: -.1, bpy: -.24, Rsx: -.9, Rsz: .4, Rex: -.9, Lsx: -.8, Lsz: .4, Lex: -1.1, Llx: .5, Lkx: 1.1, Rlx: -.5, Rkx: .5 }],
    [.27, { bx: -.3, bpy: -.2 }],
    [.36, G(P_SWORD_GUARD, { bx: 0 })]] },

  /* ---- one-handed sword (Phase 2): the usable hand holds the blade, the free arm counterbalances ---- */
  // authored for the blade in the right hand; mirrored ("...L") when the right arm is the one that is out
  oA1: { nom: .3, strike: .085, keys: [   // wrist-led diagonal, free arm swings back against it
    [0, G(P_OH_GUARD)],
    [.04, { Rsx: -2.3, Rsz: .75, Rex: -1.2, Lsx: .55, Lsz: -.7, Lex: -.3, try: -.15, trx: -.1, hry: .3, Rlx: -.3, Rkx: .3, Llx: .3, Lkx: .35, bpy: -.04 }],
    [.1, { Rsx: -.45, Rsz: -.55, Rex: -.2, Lsx: .1, Lsz: -.9, Lex: -.2, try: -.85, trx: .26, hry: .05, bx: .1, Rlx: -.6, Rkx: .6, Llx: .42, Lkx: .3, bpy: -.1 }],
    [.2, { Rsx: -.15, Rsz: -.6, Rex: -.3, try: -.9, trx: .22, Lsx: .2, Lsz: -.8 }],
    [.42, G(P_OH_GUARD)]] },
  oA2: { nom: .3, strike: .085, keys: [   // rising backhand
    [0, { Rsx: -.2, Rsz: -.6, Rex: -.3, try: -.85, trx: .22, Lsx: .2, Lsz: -.8, Lex: -.2 }],
    [.045, { Rsx: .05, Rsz: -.75, Rex: -.4, try: -1.0, trx: .28, bpy: -.1, Rlx: -.45, Rkx: .6, Llx: .32, Lkx: .42, Lsx: .35, Lsz: -.6 }],
    [.1, { Rsx: -2.0, Rsz: 1.0, Rex: -.25, try: -.05, trx: -.12, bx: -.04, Lsx: -.2, Lsz: -1.0, Lex: -.4, Rlx: -.3, Rkx: .35, Llx: .3, Lkx: .3 }],
    [.2, { Rsx: -2.35, Rsz: 1.15, Rex: -.3, try: .05, Lsx: -.1, Lsz: -1.1 }],
    [.42, G(P_OH_GUARD)]] },
  oA3: { nom: .45, strike: .095, keys: [  // fencing lunge (the game's 3rd hit knocks back)
    [0, { Rsx: -2.1, Rsz: .9, Rex: -.4, try: 0, Lsx: 0, Lsz: -1.0 }],
    [.05, { Rsx: -1.0, Rsz: .15, Rex: -1.8, try: -.3, trx: -.04, bpy: -.06, Rlx: -.2, Rkx: .35, Llx: .35, Lkx: .6, Lsx: .4, Lsz: -.6, Lex: -.9 }],
    [.11, { Rsx: -1.6, Rsz: 0, Rex: -.02, try: -.75, hry: .45, trx: .25, bx: .2, bpy: -.2, Rlx: -1.05, Rkx: .75, Llx: .65, Lkx: .1, Lsx: .9, Lsz: -.5, Lex: -.1, hdx: .1 }],
    [.26, { Rsx: -1.55, Rex: -.05, bx: .18, bpy: -.18, Lsx: .85 }],
    [.45, { Rsx: -1.1, Rex: -.4, bx: .06, bpy: -.08, Lsx: .4 }],
    [.62, G(P_OH_GUARD)]] },
  oA4: { nom: .3, strike: .085, keys: [   // flat forehand cut outward
    [0, { Rsx: -1.0, Rsz: -.3, Rex: -.6, try: -.5 }],
    [.045, { Rsx: -1.45, Rsz: -.6, Rex: -1.3, try: -1.0, hry: .1, trx: .05, bpy: -.06, Lsx: .3, Lsz: -.4, Lex: -.6, Rlx: -.4, Rkx: .4 }],
    [.1, { Rsx: -1.55, Rsz: 1.1, Rex: -.1, try: .35, hry: .45, trx: .15, bx: .06, bpy: -.12, Lsx: -.4, Lsz: -.9, Lex: -.3, Rlx: -.6, Rkx: .55, Llx: .4, Lkx: .35, hdy: .1 }],
    [.22, { Rsx: -1.4, Rsz: 1.3, Rex: -.15, try: .45, Lsx: -.3 }],
    [.42, G(P_OH_GUARD)]] },
  oA5: { nom: .3, strike: .09, lower: .9, keys: [  // spinning backhand, free arm flung out
    [0, { Rsx: -1.4, Rsz: 1.2, Rex: -.2, try: .4, by: 0, Lsx: -.3, Lsz: -.9 }],
    [.04, { by: .35, Rsx: -1.5, Rsz: 1.35, try: .5, bpy: -.1, Lkx: .5, Rkx: .5, Lsx: -.1, Lsz: -1.3, Lex: -.1 }],
    [.09, { by: -1.57, Rsx: -1.5, Rsz: -.7, Rex: -.1, try: -.4, bpy: -.14, Lsz: -1.4, Rlx: -.3, Llx: .25, Lkx: .55, Rkx: .4 }],
    [.17, { by: -3.6, Rsz: -.9, try: -.6, bpy: -.1 }],
    [.25, { by: -TAU, Rsx: -1.1, Rsz: -.2, Rex: -.5, try: -.5, Lsx: .3, Lsz: -.5, Lex: -.5, bpy: -.06 }],
    [.42, G(P_OH_GUARD, { by: -TAU })]] },
  oA6: { nom: .45, strike: .1, keys: [  // leaping downward cut
    [0, { Rsx: -2.0, Rex: -.6, Lsx: .2, Lsz: -.6 }],
    [.05, { Rsx: -3.0, Rsz: .2, Rex: -.5, Lsx: -.9, Lsz: -1.0, Lex: -.3, trx: -.28, bx: -.08, Llx: -.7, Lkx: 1.1, Rlx: -.5, Rkx: .9, bpy: -.04 }],
    [.11, { Rsx: -.3, Rsz: -.1, Rex: -.1, Lsx: .8, Lsz: -.6, Lex: -.2, trx: .55, bx: .3, bpy: -.22, Rlx: -.95, Rkx: .9, Llx: .5, Lkx: .55 }],
    [.3, { Rsx: -.2, trx: .5, bx: .28, bpy: -.2 }],
    [.62, G(P_OH_GUARD)]] },
  oIai: { nom: .3, strike: .08, keys: [
    [0, { Rsx: .35, Rsz: -.45, Rex: -1.3, Lsx: .2, Lsz: -.4, Lex: -.4, try: .5, hry: .3, bpy: -.1, Rlx: -.4, Rkx: .55, Llx: .3, Lkx: .5, trx: .12 }],
    [.1, { Rsx: -1.45, Rsz: 1.05, Rex: -.1, Lsx: .55, Lsz: -.7, Lex: -.2, try: -.4, hry: -.1, bx: .1, bpy: -.12, Rlx: -.7, Rkx: .6 }],
    [.22, { Rsx: -1.6, Rsz: 1.25, Rex: -.15, try: -.3 }],
    [.42, G(P_OH_GUARD)]] },
  oRun: { nom: .3, strike: .085, lower: .75, keys: [
    [0, { Rsx: .7, Rsz: .3, Rex: -.3, Lsx: -.4, Lsz: -.3, try: .3, bx: .35, trx: .1 }],
    [.05, { Rsx: .55, Rsz: -.5, Rex: -.4, Lsx: .3, Lsz: -.5, try: .5, bx: .42, bpy: -.12, Rlx: -.6, Rkx: .5, Llx: .5, Lkx: .7 }],
    [.1, { Rsx: -1.4, Rsz: 1.1, Rex: -.1, Lsx: .7, Lsz: -.8, try: -.6, bx: .32, bpy: -.14, Rlx: -.8, Rkx: .6, Llx: .6, Lkx: .3 }],
    [.24, { Rsx: -1.3, Rsz: 1.25, try: -.7, bx: .2 }],
    [.45, G(P_OH_GUARD)]] },
  oAir: { nom: .3, strike: .085, lower: .55, keys: [
    [0, { Rsx: -2.3, Rsz: .6, Rex: -.8, Lsx: -.3, Lsz: -.9, try: .2, Llx: -.6, Lkx: 1.1, Rlx: -.2, Rkx: .8 }],
    [.1, { Rsx: -.6, Rsz: -.5, Rex: -.2, Lsx: .5, Lsz: -1.0, try: -.8, trx: .35, bx: .25, Llx: -.9, Lkx: 1.3, Rlx: .1, Rkx: .9 }],
    [.24, { Rsx: -.3, Rsz: -.6, try: -.85, trx: .3 }],
    [.42, { Rsx: -1.0, Rsz: 0, Rex: -.6, Lsx: .3, Lsz: -.5, try: -.4, trx: .05, bx: .05 }]] },
  oHeavy: { nom: .6, fix: .6, strike: .3, fin: .08, rec: .26, keys: [   // whole-body overhead diagonal, no support hand
    [0, G(P_OH_GUARD)],
    [.12, { Rsx: -2.6, Rsz: .6, Rex: -1.1, Lsx: -.9, Lsz: -.8, Lex: -.6, trx: -.2, bx: -.08, hry: .3, try: .15, bpy: -.08, Rlx: -.15, Rkx: .45, Llx: .35, Lkx: .6 }],
    [.26, { Rsx: -3.0, Rsz: .7, Rex: -1.3, Lsx: -1.2, Lsz: -.9, Lex: -.5, trx: -.3, bx: -.14, hry: .4, try: .25, bpy: -.12, Rlx: -.1, Rkx: .55, Llx: .45, Lkx: .7, hdx: -.12 }],
    [.33, { Rsx: -.15, Rsz: -.45, Rex: -.05, Lsx: .9, Lsz: -.6, Lex: -.2, trx: .6, bx: .36, hry: -.25, try: -.75, bpy: -.24, Rlx: -.95, Rkx: .85, Llx: .55, Lkx: .35, hdx: .15 }],
    [.46, { Rsx: .05, Lsx: .8, trx: .55, bx: .3, bpy: -.22 }],
    [.6, { Rsx: -.4, Rex: -.4, Lsx: .4, trx: .3, bx: .15, bpy: -.14 }],
    [.86, G(P_OH_GUARD)]] },
  oFin: { nom: .6, fix: .6, strike: .31, fin: .06, rec: .26, lower: .95, keys: [
    [0, { Rsx: -1.3, Rsz: .3, Rex: -.5, Lsx: .3, Lsz: -.6, Lex: -.4, by: 0 }],
    [.2, { Rsx: -1.45, Rsz: 1.3, Rex: -.25, Lsx: -.2, Lsz: -1.2, Lex: -.2, by: .55, try: .7, hry: .35, bpy: -.17, Lkx: .75, Rkx: .65, Llx: .3, Rlx: -.3, hdy: -.3 }],
    [.26, { by: .62, try: .8, bpy: -.2 }],
    [.31, { by: -1.57, try: -.4, Rsz: -.7, Rex: -.05, Lsz: -1.4, bpy: -.2, Rlx: -.55, Rkx: .55 }],
    [.42, { by: -4.2, try: -.5, Rsz: -.9, bpy: -.16 }],
    [.52, { by: -TAU, Rsx: -1.2, Rsz: -.3, Rex: -.4, Lsx: .4, Lsz: -.5, try: -.45, bpy: -.12 }],
    [.86, G(P_OH_GUARD, { by: -TAU })]] },
  oPlunge: { nom: .6, fix: .6, strike: .3, lower: .7, keys: [
    [0, { Rsx: -2.0, Rex: -.6, Lsx: -.6, Lsz: -.8, Llx: -.8, Lkx: 1.3, Rlx: -.6, Rkx: 1.2 }],
    [.25, { Rsx: -2.9, Rsz: .3, Rex: -1.4, Lsx: -1.4, Lsz: -1.1, trx: -.25, Llx: -1.0, Lkx: 1.6, Rlx: -.8, Rkx: 1.5 }],
    [.33, { Rsx: -.5, Rex: -1.5, Lsx: .6, Lsz: -.9, trx: .55, bx: .35, Llx: -.3, Lkx: .9, Rlx: .2, Rkx: 1.0, bpy: -.15 }],
    [.6, { Rsx: -.5, Rex: -1.2, trx: .45, bx: .25, bpy: -.18 }],
    [.86, G(P_OH_GUARD)]] },
  // guard: opens with a parry beat (in, then out), then holds a side-on high guard while the block lasts
  oBlock: { nom: .7, fix: .7, fin: .05, rec: .16, lower: .7, keys: [
    [0, G(P_OH_GUARD)],
    [.06, { Rsx: -1.35, Rsz: -.35, Rex: -1.2, try: -.65, trx: .02, bx: -.04, Lsx: .4, Lsz: -.6, Lex: -.5, bpy: -.06 }],
    [.12, { Rsx: -1.25, Rsz: .35, Rex: -1.0, try: -.4, bx: .02 }],
    [.24, { Rsx: -1.2, Rsz: .15, Rex: -1.3, Rez: 0, try: -.5, trx: .08, bx: .04, Lsx: .25, Lsz: -.5, Lex: -.9, Llz: -.1, Rlz: .12, Lkx: .45, Rkx: .4, Llx: .25, Rlx: -.3, bpy: -.08, hdx: .05, hdy: .3 }]] },
  // counter: riposte thrust straight out of a blocked hit
  oCounter: { nom: .3, strike: .085, keys: [
    [0, { Rsx: -1.2, Rsz: .15, Rex: -1.3, try: -.5 }],
    [.04, { Rsx: -1.0, Rsz: -.2, Rex: -1.9, try: -.15, bpy: -.06, Lsx: .3, Lsz: -.5, Lex: -.8, Rlx: -.2, Rkx: .35, Llx: .3, Lkx: .5 }],
    [.09, { Rsx: -1.62, Rsz: .05, Rex: -.02, try: -.8, hry: .4, trx: .24, bx: .22, bpy: -.18, Rlx: -.95, Rkx: .75, Llx: .6, Lkx: .12, Lsx: .85, Lsz: -.55, Lex: -.1 }],
    [.22, { Rsx: -1.5, Rex: -.1, bx: .15, Lsx: .7 }],
    [.42, G(P_OH_GUARD)]] },
  oDodge: { nom: .36, fix: .36, fin: .03, rec: .14, lower: 1, keys: [
    [0, { bx: .1, Rsx: .1, Rsz: .2 }],
    [.06, { bx: .3, trx: .15, bpy: -.26, Rsx: .75, Rsz: .35, Rex: -.2, Lsx: -.9, Lsz: -.6, Lex: -.3, Llx: -.85, Lkx: .6, Rlx: .6, Rkx: .45, hry: .4, try: -.3 }],
    [.26, { bx: .25, bpy: -.22 }],
    [.36, G(P_OH_GUARD, { bx: .05, bpy: -.06 })]] },
  oDodgeBack: { nom: .36, fix: .36, fin: .03, rec: .14, lower: 1, keys: [
    [0, { bx: -.1 }],
    [.07, { bx: -.32, trx: -.1, bpy: -.22, Rsx: -1.1, Rsz: .2, Rex: -.9, Lsx: .4, Lsz: -.9, Lex: -.3, Llx: .5, Lkx: 1.1, Rlx: -.5, Rkx: .5 }],
    [.27, { bx: -.28, bpy: -.18 }],
    [.36, G(P_OH_GUARD, { bx: 0 })]] },

  /* ---- default set: kunai / bare hands ---- */
  dL1: { nom: .3, strike: .08, keys: [
    [0, G(P_FIST_GUARD)],
    [.035, { Rsx: -.55, Rsz: .1, Rex: -1.8, try: .4, trx: -.04, Rlx: .15, Llx: -.3 }],
    [.09, { Rsx: -1.65, Rsz: -.12, Rex: -.08, try: -.55, trx: .14, bx: .08, Llx: -.5, Lkx: .45, Rlx: .3, Rkx: .3, bpy: -.07, Lsx: -1.0, Lex: -1.8 }],
    [.18, { Rsx: -1.5, Rex: -.4, try: -.4 }],
    [.4, G(P_FIST_GUARD)]] },
  dL2: { nom: .3, strike: .085, keys: [
    [0, { Rsx: -1.3, Rex: -.6, Lsx: -.9, Lsz: .3, Lex: -1.7, try: -.4 }],
    [.04, { Lsx: -.8, Lsz: -.5, Lex: -1.5, try: -.65, trx: -.04, hry: -.15 }],
    [.1, { Lsx: -1.55, Lsz: .62, Lex: -.5, try: .55, trx: .12, hry: .2, bx: .07, Rsx: -.75, Rex: -1.7, Rlx: -.4, Rkx: .45, Llx: .25, Lkx: .3, bpy: -.07 }],
    [.2, { Lsx: -1.35, Lsz: .75, Lex: -.7, try: .65 }],
    [.42, G(P_FIST_GUARD)]] },
  dL3: { nom: .45, strike: .095, lower: 1, keys: [
    [0, G(P_FIST_GUARD)],
    [.05, { Rlx: -.95, Rkx: 1.65, Rlz: .25, Llx: .05, Lkx: .3, bx: -.08, try: .45, hry: .35, Lsx: -1.1, Rsx: -.4, Rsz: .3, Rex: -1.2, bpy: -.03 }],
    [.11, { Rlx: -1.5, Rkx: .08, Rlz: .75, Llz: -.1, Lkx: .25, bx: -.32, bz: -.22, try: -.3, hry: -.75, Lsx: -.9, Lsz: .2, Lex: -1.7, Rsx: .35, Rsz: .55, Rex: -.3, trz: .1 }],
    [.26, { Rlx: -.9, Rkx: 1.4, Rlz: .3, bx: -.15, bz: -.08, hry: -.35 }],
    [.45, { Rlx: .1, Rkx: .3, Rlz: 0, bx: 0, bz: 0, hry: .1 }],
    [.62, G(P_FIST_GUARD, { Rlz: 0, Llz: 0, bz: 0, trz: 0 })]] },
  dUpper: { nom: .3, strike: .085, keys: [
    [0, G(P_FIST_GUARD)],
    [.045, { Rsx: .35, Rsz: -.2, Rex: -1.9, try: .4, bpy: -.12, Lkx: .6, Rkx: .6, trx: .15 }],
    [.1, { Rsx: -2.2, Rsz: -.25, Rex: -1.4, try: -.4, trx: -.2, bx: -.05, bpy: .02, Lkx: .2, Rkx: .25, hdx: -.15 }],
    [.2, { Rsx: -2.4, Rex: -1.3 }],
    [.42, G(P_FIST_GUARD)]] },
  dSpinKick: { nom: .45, strike: .1, lower: 1, keys: [
    [0, G(P_FIST_GUARD, { by: 0 })],
    [.04, { by: .35, Lkx: .5, Rkx: .5, bpy: -.08 }],
    [.1, { by: -1.57, Rlx: -1.45, Rkx: .1, Rlz: .8, bz: -.25, bx: -.25, Rsz: .5, Lsz: -.4, Lsx: -.5, Rsx: -.5 }],
    [.24, { by: -4.0, Rlx: -1.0, Rkx: .9, Rlz: .4, bz: -.1 }],
    [.36, { by: -TAU, Rlx: .1, Rkx: .3, Rlz: 0, bz: 0, bx: 0 }],
    [.6, G(P_FIST_GUARD, { by: -TAU, Rlz: 0, bz: 0 })]] },
  dHeavy: { nom: .6, fix: .6, strike: .3, fin: .08, rec: .24, keys: [
    [0, G(P_FIST_GUARD)],
    [.14, { Rsx: -2.5, Rsz: .15, Rex: -.7, Lsx: -2.45, Lsz: .25, Lex: -.7, trx: -.2, bx: -.1, bpy: -.06, Llx: .3, Lkx: .5, Rlx: -.2, Rkx: .4 }],
    [.27, { Rsx: -2.85, Rex: -.8, Lsx: -2.8, Lex: -.8, trx: -.3, bx: -.15, bpy: -.1, hdx: -.1 }],
    [.34, { Rsx: .9, Rsz: -.25, Rex: -.3, Lsx: .9, Lsz: .25, Lex: -.3, trx: .5, bx: .32, bpy: -.2, Rlx: -.85, Rkx: .8, Llx: .5, Lkx: .35, hdx: .15 }],
    [.48, { Rsx: 1.0, Lsx: 1.0, trx: .45, bx: .28, bpy: -.18 }],
    [.84, G(P_FIST_GUARD)]] },
  dAir: { nom: .3, strike: .085, lower: .85, keys: [
    [0, { Llx: -.8, Lkx: 1.4, Rlx: -.4, Rkx: 1.0, Lsx: -1.0, Rsx: -.7 }],
    [.1, { Rlx: -1.3, Rkx: .05, Llx: -.2, Lkx: 1.5, bx: -.2, Lsx: -1.3, Lsz: -.4, Rsx: .3, Rsz: .4, try: -.3 }],
    [.24, { Rlx: -1.1, Rkx: .2 }],
    [.42, { Rlx: -.4, Rkx: .8, Llx: -.5, Lkx: 1.0, bx: 0, try: 0 }]] },
  dPlunge: { nom: .6, fix: .6, strike: .3, lower: .9, keys: [
    [0, { Rlx: -.6, Rkx: 1.2, Llx: -.4, Lkx: 1.0 }],
    [.25, { Rlx: -2.2, Rkx: .1, Llx: .2, Lkx: .9, bx: -.3, Lsx: -1.6, Lsz: -.5, Rsx: -1.6, Rsz: .5 }],
    [.33, { Rlx: -.3, Rkx: .2, Llx: .3, Lkx: 1.1, bx: .3, trx: .3, Lsx: -.4, Rsx: -.4, bpy: -.15 }],
    [.6, { Rlx: -.2, Rkx: .6, bx: .2, bpy: -.15 }],
    [.84, G(P_FIST_GUARD)]] },
  dBlock: { loop: true, fin: .09, rec: .14, lower: .6, keys: [[0, { Lsx: -1.5, Lsz: -.45, Lex: -1.9, Rsx: -1.5, Rsz: .45, Rex: -1.9, trx: .14, hdx: .12, bx: .06, Lkx: .42, Rkx: .42, Llx: -.15, Rlx: .2, Llz: -.08, Rlz: .08, bpy: -.07 }]] },
  dThrow: { nom: .22, fix: .22, strike: .05, fin: .03, rec: .2, keys: [
    [0, { Rsx: -2.35, Rsz: .3, Rex: -1.2, try: .5, Lsx: -.9, Lsz: -.2, Lex: -.4, trx: -.06 }],
    [.06, { Rsx: -.85, Rsz: -.15, Rex: -.05, try: -.5, trx: .14, bx: .08, Lsx: .2, Llx: -.4, Lkx: .4, Rlx: .3, Rkx: .35 }],
    [.22, { Rsx: -.3, Rsz: -.25, Rex: -.25, try: -.55, bx: .06 }]] },
  // forward ninja roll / backward flip: full rotation about the hips, tucked
  dRoll: { nom: .36, fix: .36, fin: .025, rec: .12, lower: 1, keys: [
    [0, { bx: 0, pvh: .75, bpy: 0 }],
    [.05, { bx: .5, bpy: -.22, Llx: -1.25, Lkx: 1.7, Rlx: -1.05, Rkx: 1.8, Lsx: -1.2, Lex: -1.8, Rsx: -1.2, Rex: -1.8, trx: .6, hdx: .5 }],
    [.18, { bx: 3.1, bpy: -.27 }],
    [.3, { bx: 5.7, bpy: -.2, Llx: -.6, Lkx: 1.1, Rlx: -.5, Rkx: 1.2, trx: .2 }],
    [.36, { bx: TAU, bpy: -.08, pvh: .75, Llx: -.25, Lkx: .45, Rlx: .1, Rkx: .5, Lsx: -.6, Lex: -1.2, Rsx: -.6, Rex: -1.2, trx: .1, hdx: .1 }],
    [.48, { bx: TAU, pvh: 0, bpy: 0 }]] },
};
DEFS.dL1b = mirror(DEFS.dL1);
const OH_NAMES = Object.keys(DEFS).filter(n => /^o[A-Z]/.test(n));
for(const n of OH_NAMES) DEFS[n + "L"] = mirror(DEFS[n]);        // blade in the left hand
const P_OH_GUARD_L = mirror({ keys: [[0, P_OH_GUARD]] }).keys[0][1];
DEFS.dFlipBack = { nom: .36, fix: .36, fin: .025, rec: .12, lower: 1, keys: DEFS.dRoll.keys.map(([t, o]) => { const r = Object.assign({}, o); if(r.bx !== undefined) r.bx = -r.bx; if(r.trx !== undefined) r.trx = -r.trx * .5; if(r.hdx !== undefined) r.hdx = -r.hdx * .5; return [t, r]; }) };
// hand-sign cast: three seals (the rig's own seal table), chakra release on the game's .38 fire time
const SEALS = [[[-1.252, .381, -.102, 1.132], [-1.256, .381, -.094, 1.131]], [[-1.957, .381, .006, 1.054], [-1.95, .381, -.008, 1.053]], [[-1.237, .381, .286, 1.05], [-1.571, .381, -.001, 1.189]]];
const seal = (i, extra) => { const s = SEALS[i]; return Object.assign({ Lsx: s[0][0], Lsz: s[0][1], Lex: s[0][2], Lez: s[0][3], Rsx: s[1][0], Rsz: -s[1][1], Rex: s[1][2], Rez: -s[1][3], spz: .1 }, extra || {}); };
DEFS.cast = { nom: .56, fix: .56, strike: .38, fin: .07, rec: .22, lower: .8, keys: [
  [0, seal(0, { trx: .1, hdx: .12, bpy: -.04, Lkx: .25, Rkx: .25, Llz: -.06, Rlz: .06 })],
  [.11, seal(0, { trx: .12, bpy: -.06 })], [.15, seal(1, {})], [.24, seal(1, { bpy: -.08, Lkx: .35, Rkx: .35 })], [.28, seal(2, {})],
  [.35, seal(2, { trx: .15, bpy: -.1, Lkx: .4, Rkx: .4, hdx: .15 })],
  [.42, { Lsx: -1.6, Lsz: .18, Lex: -.05, Lez: .2, Rsx: -1.6, Rsz: -.18, Rex: -.05, Rez: -.2, spz: .02, trx: .22, bx: .1, bpy: -.08, Rlx: -.4, Rkx: .45, Llx: .3, Lkx: .35, hdx: .05 }],
  [.56, { Lsx: -1.45, Lez: .1, Rsx: -1.45, Rez: -.1, trx: .16, bx: .06, spz: 0 }],
  [.8, { Lsx: .05, Lsz: 0, Lex: -.25, Lez: 0, Rsx: .05, Rsz: 0, Rex: -.25, Rez: 0, trx: 0, bx: 0, bpy: 0, Rlx: 0, Rkx: .08, Llx: 0, Lkx: .08, spz: 0, Llz: 0, Rlz: 0, hdx: 0 }]] };


/* ---- a2.5 jutsu cast archetypes: same .56 s timeline as DEFS.cast (release on .38), one pose family per element/type ---- */
const CREST = DEFS.cast.keys[DEFS.cast.keys.length - 1][1];
const castDef = keys => { // every channel the move touches starts and ends at neutral (the key compiler would otherwise hold a late channel from t=0)
  const k0 = Object.assign({}, keys[0][1]), kE = Object.assign({}, CREST);
  for(const k of keys) for(const n in k[1]){ if(!(n in k0)) k0[n] = 0; if(!(n in kE)) kE[n] = 0; }
  return { nom: .56, fix: .56, strike: .38, fin: .07, rec: .24, lower: .8, keys: [[0, k0]].concat(keys.slice(1), [[.84, kE]]) }; };
// fire: two quick seals, hands to the mouth, chest swells back, then the breath snaps out
const FACE = { Lsx: -2.0, Lsz: .2, Lex: -1.7, Lez: .1, Rsx: -2.0, Rsz: -.2, Rex: -1.7, Rez: -.1, Llx: .15, Lkx: .3, Rlx: -.15, Rkx: .3 };
DEFS.cFire = castDef([
  [0, seal(0, { trx: .08, bpy: -.04, Lkx: .25, Rkx: .25 })], [.1, seal(1, { trx: .06, bpy: -.06 })],
  [.22, G(FACE, { trx: -.2, bx: -.06, hdx: -.2, bpy: -.04, bsy: .03 })], [.32, G(FACE, { trx: -.3, bx: -.12, hdx: -.28, bsy: .05, bpy: -.03 })],
  [.4, { Lsx: -.95, Lsz: -.45, Lex: -.4, Lez: 0, Rsx: -.95, Rsz: .45, Rex: -.4, Rez: 0, trx: .5, bx: .2, hdx: .25, bpy: -.14, bpz: .1, bsy: -.02, Rlx: -.5, Rkx: .5, Llx: .3, Lkx: .3, spz: 0 }],
  [.56, { Lsx: -.7, Lsz: -.35, Lex: -.5, Rsx: -.7, Rsz: .35, Rex: -.5, trx: .4, bx: .15, hdx: .15, bpy: -.1, bpz: .08, Rlx: -.4, Rkx: .45, Llx: .25, Lkx: .3, spz: 0 }]]);
// lightning: left hand grips the right wrist low at the hip, crouch and crackle, then a lunging thrust
DEFS.cLightning = castDef([
  [0, seal(0, { trx: .1, bpy: -.05, Lkx: .3, Rkx: .3 })],
  [.14, { Lsx: -.5, Lsz: .35, Lex: -1.3, Rsx: -.35, Rsz: -.15, Rex: -1.0, Rez: 0, Lez: 0, trx: .12, try: -.35, hry: .3, bpy: -.1, Llx: .3, Lkx: .5, Rlx: -.3, Rkx: .4, hdy: .2, spz: 0 }],
  [.3, { Lsx: -.35, Lsz: .4, Lex: -1.4, Rsx: .1, Rsz: -.3, Rex: -1.1, trx: .2, try: -.5, hry: .4, bpy: -.16, Llx: .35, Lkx: .65, Rlx: -.25, Rkx: .45, hdy: .25, bx: .05 }],
  [.4, { Lsx: -.9, Lsz: .5, Lex: -.5, Rsx: -1.55, Rsz: -.08, Rex: -.05, trx: .3, try: .3, hry: -.15, bx: .2, bpy: -.14, bpz: .28, Rlx: -.85, Rkx: .7, Llx: .55, Lkx: .15, hdy: -.1 }],
  [.56, { Lsx: -.7, Lsz: .5, Lex: -.5, Rsx: -1.5, Rsz: -.05, Rex: -.08, trx: .26, try: .25, bx: .16, bpy: -.12, bpz: .3, Rlx: -.8, Rkx: .65, Llx: .5, Lkx: .15 }]]);
// water: arms flow low-left to high-right like a wave, torso follows, palms push out on release
DEFS.cWater = castDef([
  [0, seal(0, { trx: .08, bpy: -.04, Lkx: .25, Rkx: .25 })],
  [.14, { Lsx: -.3, Lsz: .25, Lex: -.7, Lez: 0, Rsx: -.45, Rsz: -.3, Rex: -.8, Rez: 0, try: -.55, hry: .35, trx: .14, bpy: -.1, bz: -.05, Llx: .3, Lkx: .45, Rlx: -.3, Rkx: .35, spz: 0 }],
  [.28, { Lsx: -1.45, Lsz: -.35, Lex: -.35, Rsx: -1.8, Rsz: .5, Rex: -.3, try: .55, hry: -.3, trx: -.05, bz: .06, bpy: -.06, Llx: -.2, Lkx: .35, Rlx: .1, Rkx: .45 }],
  [.4, { Lsx: -1.55, Lsz: .12, Lex: -.1, Rsx: -1.55, Rsz: -.12, Rex: -.1, try: -.1, hry: 0, trx: .24, bx: .12, bz: 0, bpy: -.1, bpz: .14, Rlx: -.5, Rkx: .5, Llx: .3, Lkx: .35 }],
  [.56, { Lsx: -1.4, Lsz: .05, Lex: -.15, Rsx: -1.4, Rsz: -.05, Rex: -.15, trx: .2, bx: .1, bpy: -.08, bpz: .12, Rlx: -.4, Rkx: .45 }]]);
// wind: crossed forearms at the chest, then both arms cut outward flat with a torso whip
DEFS.cWind = castDef([
  [0, seal(0, { trx: .06, bpy: -.04, Lkx: .25, Rkx: .25 })],
  [.16, { Lsx: -1.3, Lsz: .75, Lex: -1.5, Rsx: -1.3, Rsz: -.75, Rex: -1.5, Lez: 0, Rez: 0, try: .3, trx: .1, bpy: -.08, Llx: .25, Lkx: .4, Rlx: -.25, Rkx: .4, spz: 0 }],
  [.3, { Lsx: -1.5, Lsz: .95, Lex: -1.6, Rsx: -1.5, Rsz: -.95, Rex: -1.6, try: .55, trx: .06, bpy: -.1, Llx: .3, Lkx: .5, Rlx: -.3, Rkx: .45, hdy: -.2 }],
  [.4, { Lsx: -1.45, Lsz: -1.15, Lex: -.1, Rsx: -1.45, Rsz: 1.15, Rex: -.1, try: -.65, hry: -.2, trx: .22, bx: .12, bpy: -.12, bpz: .1, Rlx: -.55, Rkx: .5, Llx: .35, Lkx: .35, hdy: .2 }],
  [.56, { Lsx: -1.4, Lsz: -1.05, Lex: -.15, Rsx: -1.4, Rsz: 1.05, Rex: -.15, try: -.4, trx: .18, bpy: -.08, Rlx: -.4, Rkx: .45 }]]);
// earth: both hands raised high, then a deep crouch and a double-handed slam into the ground
DEFS.cEarth = castDef([
  [0, seal(0, { trx: .1, bpy: -.05, Lkx: .3, Rkx: .3 })],
  [.16, { Lsx: -2.2, Lsz: .25, Lex: -.6, Rsx: -2.2, Rsz: -.25, Rex: -.6, trx: -.15, bx: -.05, bpy: -.04, Llx: .1, Lkx: .25, Rlx: .05, Rkx: .25, spz: 0 }],
  [.3, { Lsx: -2.95, Lsz: .15, Lex: -.4, Rsx: -2.95, Rsz: -.15, Rex: -.4, trx: -.3, bx: -.1, hdx: -.15, bpy: .02, Llx: -.1, Lkx: .2, Rlx: -.1, Rkx: .2 }],
  [.4, { Lsx: -.15, Lsz: .1, Lex: -.1, Rsx: -.15, Rsz: -.1, Rex: -.1, trx: .7, bx: .4, hdx: .2, bpy: -.38, bpz: .12, Llx: -.9, Lkx: 1.3, Rlx: -.7, Rkx: 1.25 }],
  [.56, { Lsx: -.1, Lsz: .12, Lex: -.15, Rsx: -.1, Rsz: -.12, Rex: -.15, trx: .65, bx: .36, hdx: .15, bpy: -.36, bpz: .1, Llx: -.85, Lkx: 1.25, Rlx: -.65, Rkx: 1.2 }]]);
// shadow / yin: ram-seal at the chest, head bowed, a slow lean, then the hand reaches out low
DEFS.cYin = castDef([
  [0, seal(0, { trx: .12, bpy: -.05, Lkx: .3, Rkx: .3 })],
  [.2, { Lsx: -1.5, Lsz: .35, Lex: -1.45, Lez: .6, Rsx: -1.5, Rsz: -.35, Rex: -1.45, Rez: -.6, trx: .22, hdx: .25, bpy: -.1, Llx: .25, Lkx: .45, Rlx: -.2, Rkx: .4, spz: 0 }],
  [.34, { Lsx: -1.5, Lsz: .3, Lex: -1.5, Lez: .65, Rsx: -1.5, Rsz: -.3, Rex: -1.5, Rez: -.65, trx: .3, hdx: .32, bpy: -.14, Llx: .3, Lkx: .5, Rlx: -.2, Rkx: .45 }],
  [.42, { Lsx: -.9, Lsz: .5, Lex: -.5, Lez: 0, Rsx: -1.35, Rsz: -.1, Rex: -.1, Rez: 0, trx: .3, try: .25, bx: .15, bpy: -.18, bpz: .14, hdx: .12, Rlx: -.55, Rkx: .6, Llx: .35, Lkx: .4 }],
  [.56, { Lsx: -.7, Lsz: .5, Lex: -.5, Rsx: -1.3, Rsz: -.1, Rex: -.12, trx: .26, try: .2, bx: .12, bpy: -.14, bpz: .12, Rlx: -.5, Rkx: .55 }]]);
// void / light (space, gravity, holy): arms sweep wide and high, hold the charge, palms snap together forward
DEFS.cVoid = castDef([
  [0, seal(0, { trx: .05, bpy: -.03, Lkx: .2, Rkx: .2 })],
  [.16, { Lsx: -1.2, Lsz: -.7, Lex: -.4, Lez: 0, Rsx: -1.2, Rsz: .7, Rex: -.4, Rez: 0, trx: -.05, bpy: -.02, Llx: .1, Lkx: .2, Rlx: -.1, Rkx: .2, spz: 0 }],
  [.3, { Lsx: -2.0, Lsz: -1.25, Lex: -.25, Rsx: -2.0, Rsz: 1.25, Rex: -.25, trx: -.22, bx: -.06, hdx: -.18, bpy: .03, Llx: .1, Lkx: .15, Rlx: .05, Rkx: .15 }],
  [.4, { Lsx: -1.6, Lsz: .12, Lex: -.1, Rsx: -1.6, Rsz: -.12, Rex: -.1, trx: .25, bx: .12, hdx: .1, bpy: -.08, bpz: .12, Rlx: -.4, Rkx: .45, Llx: .25, Lkx: .3 }],
  [.56, { Lsx: -1.5, Lsz: .1, Lex: -.12, Rsx: -1.5, Rsz: -.1, Rex: -.12, trx: .2, bx: .1, bpy: -.06, bpz: .1, Rlx: -.35, Rkx: .4 }]]);
// clan / body techniques (blood, beast, bone, steel): coil the striking arm back, lunge and drive the palm out
DEFS.cStrike = castDef([
  [0, seal(0, { trx: .1, bpy: -.05, Lkx: .3, Rkx: .3 })],
  [.16, { Lsx: -.9, Lsz: .35, Lex: -1.1, Rsx: .2, Rsz: -.5, Rex: -1.5, Lez: 0, Rez: 0, try: .55, hry: .3, trx: .12, bpy: -.12, Llx: .3, Lkx: .5, Rlx: -.35, Rkx: .4, hdy: -.15, spz: 0 }],
  [.32, { Lsx: -1.0, Lsz: .4, Lex: -1.0, Rsx: .45, Rsz: -.55, Rex: -1.6, try: .75, hry: .4, trx: .16, bpy: -.17, Llx: .35, Lkx: .6, Rlx: -.3, Rkx: .45, hdy: -.25, bpz: -.06 }],
  [.4, { Lsx: .35, Lsz: -.3, Lex: -.4, Rsx: -1.55, Rsz: -.05, Rex: -.04, try: -.4, hry: -.25, trx: .3, bx: .22, bpy: -.16, bpz: .3, Rlx: -.85, Rkx: .7, Llx: .55, Lkx: .15, hdy: .1 }],
  [.56, { Lsx: .25, Lsz: -.3, Lex: -.4, Rsx: -1.5, Rsz: -.05, Rex: -.06, try: -.3, trx: .26, bx: .18, bpy: -.13, bpz: .3, Rlx: -.8, Rkx: .65, Llx: .5, Lkx: .15 }]]);
// summon: thumb bitten at the mouth, then a crouching palm slam into the ground
DEFS.cSummon = castDef([
  [0, seal(0, { trx: .1, bpy: -.05, Lkx: .3, Rkx: .3 })],
  [.14, { Lsx: -.6, Lsz: .3, Lex: -1.0, Rsx: -2.1, Rsz: -.2, Rex: -1.9, Rez: 0, trx: .15, hdx: .18, bpy: -.1, Llx: .25, Lkx: .45, Rlx: -.25, Rkx: .4, spz: 0 }],
  [.26, { Lsx: -.6, Lsz: .3, Lex: -1.0, Rsx: -2.2, Rsz: -.15, Rex: -1.95, trx: .18, hdx: .22, bpy: -.14, Llx: .3, Lkx: .55, Rlx: -.3, Rkx: .5 }],
  [.4, { Lsx: .3, Lsz: .45, Lex: -.4, Rsx: -.2, Rsz: -.05, Rex: -.08, trx: .8, bx: .42, hdx: -.1, bpy: -.46, bpz: .1, Llx: -1.1, Lkx: 1.5, Rlx: -.25, Rkx: 1.9, try: -.2 }],
  [.56, { Lsx: .25, Lsz: .45, Lex: -.4, Rsx: -.15, Rsz: -.05, Rex: -.1, trx: .75, bx: .38, hdx: -.05, bpy: -.44, Llx: -1.05, Lkx: 1.45, Rlx: -.2, Rkx: 1.85 }]]);
// eye / dojutsu: one hand to the eye, head lifts, stillness, then the hand drops and the stare locks forward
DEFS.cEye = castDef([
  [0, seal(0, { trx: .06, bpy: -.03, Lkx: .25, Rkx: .25 })],
  [.16, { Lsx: -.5, Lsz: .35, Lex: -1.0, Rsx: -2.25, Rsz: -.25, Rex: -1.95, Rez: 0, trx: -.05, hdx: -.12, bpy: -.04, Llx: .15, Lkx: .3, Rlx: -.15, Rkx: .3, spz: 0 }],
  [.34, { Lsx: -.5, Lsz: .35, Lex: -1.0, Rsx: -2.3, Rsz: -.3, Rex: -2.0, trx: -.1, hdx: -.2, bx: -.04, bpy: -.03 }],
  [.42, { Lsx: -1.0, Lsz: .4, Lex: -.5, Rsx: -1.3, Rsz: -.3, Rex: -.4, trx: .12, hdx: .05, bx: .06, bpy: -.08, bpz: .06, Rlx: -.3, Rkx: .4 }],
  [.56, { Lsx: -.8, Lsz: .35, Lex: -.5, Rsx: -1.1, Rsz: -.3, Rex: -.45, trx: .1, bx: .04, bpy: -.06, Rlx: -.25, Rkx: .35 }]]);

const MOVES = {}; for(const k in DEFS) MOVES[k] = compile(DEFS[k], k);
export const MOVE_NAMES = Object.keys(MOVES);
export const moveInfo = n => MOVES[n] && { name: n, nom: MOVES[n].nom, end: MOVES[n].end, strike: MOVES[n].strike, fix: MOVES[n].fix };
// up162: animation set "New 2" (olly's pass). mv.js sets globalThis.__slAnimSet = "new2" for Movement Style New 2;
// anything else leaves this module exactly as before (Classic / New). New 2 = its own guard poses (sword, one-hand,
// unarmed), held guards that breathe, swings that follow through past the strike, and hit reactions that settle with
// a short wobble and a head that lags the chest. Live: read per action start and per frame.
const n2on = () => globalThis.__slAnimSet === "new2";
const DEFS2 = {
  sBlock: { loop: true, fin: .1, rec: .16, lower: .7, keys: [[0, { Rsx: -.95, Rsz: -.02, Rsy: -.1, Rex: -1.55, Lsx: -.95, Lsz: .34, Lsy: .08, Lex: -1.5, try: -.22, hry: .18, trx: .1, bx: .05, hdx: .1, hdy: .12, Llz: -.1, Rlz: .1, Lkx: .5, Rkx: .4, Llx: -.26, Rlx: .18, bpy: -.11 }]] },
  oBlock: { nom: .7, fix: .7, fin: .05, rec: .16, lower: .7, keys: [
    [0, G(P_OH_GUARD)],
    [.06, { Rsx: -1.35, Rsz: -.35, Rex: -1.2, try: -.65, trx: .02, bx: -.04, Lsx: .4, Lsz: -.6, Lex: -.5, bpy: -.06 }],
    [.12, { Rsx: -1.25, Rsz: .35, Rex: -1.0, try: -.4, bx: .02 }],
    [.24, { Rsx: -1.1, Rsz: -.12, Rex: -1.6, Rez: 0, try: -.45, trx: .1, bx: .04, Lsx: -.95, Lsz: .3, Lex: -1.5, Llz: -.1, Rlz: .1, Lkx: .5, Rkx: .4, Llx: -.25, Rlx: .16, bpy: -.1, hdx: .1, hdy: .28 }]] },
  dBlock: { loop: true, fin: .09, rec: .14, lower: .72, keys: [[0, { Lsx: -1.18, Lsz: .26, Lsy: .08, Lex: -2.0, Rsx: -1.28, Rsz: -.2, Rsy: -.12, Rex: -2.1, trx: .1, try: -.38, hry: .3, hdx: .14, hdy: .2, bx: .05, bpy: -.12, Llx: -.34, Lkx: .58, Rlx: .22, Rkx: .44, Llz: -.12, Rlz: .12 }]] },
};
DEFS2.oBlockL = mirror(DEFS2.oBlock);
const MOVES2 = {}; for(const k in DEFS2) MOVES2[k] = compile(DEFS2[k], k);
export const ANIM_SETS = ["classic", "new", "new2"];

/* ------------------------------------------------------------------ per-model state */
const ST = new WeakMap(); let SEED = 1;
function mkState(parts, body, root){
  const S = { parts, body, root, blk: !!parts.blk, init: false, seed: (SEED++ * 7919) % 1000 / 1000,
    raw: new Float32Array(N), rawP: new Float32Array(N), rawV: new Float32Array(N), off: new Float32Array(N), offV: new Float32Array(N),
    fin: new Float32Array(N), pre: new Float32Array(N), fin2: new Float32Array(N), base: new Float32Array(N), tmp: new Float32Array(N), act: new Float32Array(N), last: new Float32Array(N),
    clock: 0, lastNow: 0, lastPvh: 0,
    // locomotion
    px: 0, py: 0, pz: 0, vx: 0, vz: 0, vy: 0, vyP: 0, yaw: 0, yawRate: 0, spd: 0, spdP: 0, acc: 0, ph: 0, fwd: 1, lat: 0,
    air: 0, grounded: true, landT: 9, landK: 0, landHigh: false, landDur: .3, flipT: 9, stopT: 9, turnPh: 0, idleT: 0, shiftT: 0, shiftD: 1, lookT: 0, lookD: 0,
    // action
    a: null, aState: "idle", aT: 0, aW: 0, aOut: false, aWexit: 0, aOutT: 0, aRec: .2, aDur: 0, aMul: 1,
    chain: 0, lastAtkEnd: -9, prevState: "idle", combatT: 99, wc: "default", wcT: 9, drawn: false, eqMode: null, drawT: 9,
    // reactions
    rx: null, hpP: -1, stamP: -1, deadT: 0, deadDir: -1,
    // injuries
    inj: { armL: 0, armR: 0, legL: 0, legR: 0 }, injApi: null, injT: 9, hpSev: 0, lost: null, oh: false, ohHand: "R", local: false, remote: false,
    scaled: null, swap: null, blockHitT: -9, sheT: 9,
    // post pass
    post: null };
  return S;
}

/* ------------------------------------------------------------------ inputs */
function isAtk(s){ return s === "light1" || s === "light2" || s === "light3" || s === "heavy"; }
const ACT = new Set(["light1", "light2", "light3", "heavy", "block", "dodge", "cast", "throw"]);
function weaponClass(S, m){
  try {
    const sr = m && m.userData_sr; if(sr && sr.holder && sr.holder.visible) return "zan";
    const u = S.root.userData || {}, W = u.eqw;
    if(W) for(const id in W){ return "sword"; }
    const want = u.g3 && u.g3.want; if(want) for(const id of want){ if(/katana|short|venuzdor|sword|blade/.test(id)) return "sword"; if(/staff|spear/.test(id)) return "staff"; if(/kunai/.test(id)) return "kunai"; }
  } catch (e) {}
  return "default";
}
function eqMode(S){ try { const W = S.root.userData.eqw; if(W) for(const id in W) return W[id].mode; } catch (e) {} return null; }
let INJC = { t: -9, v: null, model: null };
function localInjury(S, m){
  try {
    const g = (globalThis.SL && globalThis.SL.game) || globalThis.__SL2game; if(!g || !g.player || g.player.model !== m){ S.local = false; return null; }
    S.local = true;
    const t = S.clock;
    if(!INJC.v || INJC.model !== m || now() - INJC.t > 1000){ INJC = { t: now(), v: globalThis.__SL2injState ? globalThis.__SL2injState() : null, model: m }; }
    return INJC.v;
  } catch (e) { return null; }
}

/* ------------------------------------------------------------------ injuries in (Phase 2) */
// local player: inj.js (temporary arm/leg injuries) + phase6 (lost arm); remote players: the optional vx.inj field
// [armL, armR, legL, legR, lost] (0..9 each, lost 1 = left, 2 = right); anyone: setInjury() overrides.
const ARMSCALE = .12;
function injInputs(S, m, H, dt){
  const inj = S.inj, api = S.injApi || {};
  let lost = null, t = null;
  const li = localInjury(S, m);
  if(li && li.arm) lost = li.arm === "left" ? "L" : "R";
  if(S.local){ try { const I = globalThis.__slInj; t = I && I.get ? I.get() : null; } catch (e) { t = null; } }
  else if(H && H.vx && typeof H.vx === "object"){ S.remote = true; const a = H.vx.inj;
    if(Array.isArray(a)){ const q = i => cl((+a[i] || 0) / 9, 0, 1); t = { armL: q(0), armR: q(1), legL: q(2), legR: q(3) }; if(a[4] === 1) lost = "L"; else if(a[4] === 2) lost = "R"; } }
  if(api.lost === "L" || api.lost === "R") lost = api.lost;
  const g = k => Math.max(t && Number.isFinite(t[k]) ? t[k] : 0, Number.isFinite(api[k]) ? api[k] : 0);
  inj.armL = Math.max(lost === "L" ? 1 : 0, g("armL")); inj.armR = Math.max(lost === "R" ? 1 : 0, g("armR"));
  inj.legL = g("legL"); inj.legR = g("legR");
  S.lost = lost;
  // one-handed: an arm that is lost or severely hurt (on at .7, off below .6) takes the second hand off the blade
  const thr = S.oh ? .6 : .7, lOut = lost === "L" || inj.armL >= thr, rOut = lost === "R" || inj.armR >= thr;
  S.oh = lOut || rOut;
  S.ohHand = rOut && !lOut ? "L" : rOut && lOut ? (lost === "R" ? "L" : "R") : "R";
  // a remote player's lost arm is shown the way phase6 shows the local one
  if(S.remote || api.lost){ const want = lost;
    if(S.scaled !== want){ try { if(S.scaled) armScale(S, S.scaled, 1); if(want) armScale(S, want, ARMSCALE); } catch (e) {} S.scaled = want; } }
}
function armScale(S, side, k){ const a = S.parts[side === "L" ? "armL" : "armR"]; for(const n of ["sh", "el", "hand"]) if(a[n] && a[n].scale) a[n].scale.setScalar(k); }
// blade in the left hand: eqm.js always holds the blade on armR.el. While the right arm is out, the post pass moves
// the blade to armL.el (mirrored) for the frame, and drive() puts it back before anything else runs, so eqm.js
// keeps seeing its own transform and never notices.
function swapBlades(S){
  if(!(S.oh && S.ohHand === "L" && S.wc === "sword")) return;
  const W = S.root.userData && S.root.userData.eqw; if(!W) return;
  const R = S.parts.armR.el, L = S.parts.armL.el;
  for(const id in W){ const b = W[id] && W[id].bladeG; if(!b || b.parent !== R) continue;
    const sv = { b, px: b.position.x, py: b.position.y, pz: b.position.z, qx: b.quaternion.x, qy: b.quaternion.y, qz: b.quaternion.z, qw: b.quaternion.w };
    R.remove(b); L.add(b); b.position.set(-sv.px, sv.py, sv.pz); b.quaternion.set(sv.qx, -sv.qy, -sv.qz, sv.qw);
    (S.swap || (S.swap = [])).push(sv); }
}
function unswapBlades(S){
  if(!S.swap || !S.swap.length) return;
  const R = S.parts.armR.el, L = S.parts.armL.el;
  for(const sv of S.swap){ const b = sv.b; if(b.parent === L){ L.remove(b); R.add(b); b.position.set(sv.px, sv.py, sv.pz); b.quaternion.set(sv.qx, sv.qy, sv.qz, sv.qw); } }
  S.swap.length = 0;
}

/* ------------------------------------------------------------------ main step */
function step(S, dt, H, m){
  const st = H.state || "idle", T = H.t || 0, ent = H.ent && typeof H.ent === "object" ? H.ent : null;
  if(ent && globalThis.__slCastAnim !== false){ loadFlavor(); if(!ent.__ccw) hookCast(ent); }
  const r = S.root, yaw = r.rotation.y;
  S.clock += dt;
  // ---- motion estimate from the root (works for local entities, remote players and anything else)
  const px = r.position.x, py = r.position.y, pz = r.position.z;
  if(!S.init){ S.px = px; S.py = py; S.pz = pz; S.yaw = yaw; }
  const jump = Math.hypot(px - S.px, pz - S.pz) > 4 || Math.abs(py - S.py) > 6;           // teleport / respawn
  let ivx = 0, ivz = 0, ivy = 0, iyr = 0;
  if(dt > 0 && !jump){ ivx = (px - S.px) / dt; ivz = (pz - S.pz) / dt; ivy = (py - S.py) / dt; iyr = wrapA(yaw - S.yaw) / dt; }
  if(dt > 0){ S.vx = damp(S.vx, ivx, .06, dt); S.vz = damp(S.vz, ivz, .06, dt); S.yawRate = damp(S.yawRate, cl(iyr, -20, 20), .08, dt); }
  const vyNow = ent && typeof ent.vy === "number" ? ent.vy : (dt > 0 ? damp(S.vy, ivy, .04, dt) : S.vy);
  S.px = px; S.py = py; S.pz = pz; S.yaw = yaw;
  const sy = Math.sin(yaw), cy = Math.cos(yaw), vm = Math.hypot(S.vx, S.vz);
  if(vm > .4){ S.fwd = damp(S.fwd, (S.vx * sy + S.vz * cy) / vm, .08, dt); S.lat = damp(S.lat, (S.vx * cy - S.vz * sy) / vm, .08, dt); }
  else { S.fwd = damp(S.fwd, 1, .2, dt); S.lat = damp(S.lat, 0, .2, dt); }
  const spdIn = Number.isFinite(H.speed) ? Math.max(0, H.speed) : vm;
  // visual accel / decel (the gameplay speed is instant; the body takes ~0.15 s to get going, ~0.2 s to settle)
  const prevSpd = S.spd;
  if(dt > 0){ S.spd = damp(S.spd, spdIn, spdIn > S.spd ? .12 : .17, dt); S.acc = damp(S.acc, (S.spd - prevSpd) / dt, .1, dt); }
  if(S.spdP > 4.5 && spdIn < .6 && H.grounded && !ACT.has(st)) S.stopT = 0;           // sharp stop
  S.spdP = spdIn;
  // ---- air / land / flip
  const grounded = H.grounded !== false;
  if(!grounded){
    if(S.grounded) S.air = 0;
    S.air += dt;
    if(!S.grounded && vyNow - S.vyP > 5 && S.air > .08) S.flipT = 0;                  // second jump: vertical speed kicks up in the air
    if(ent && ent.jumps === 2 && S.jumpsP !== 2 && S.air > .05) S.flipT = 0;
  } else if(!S.grounded && S.init){
    const v = Math.min(S.vyP, vyNow), k = cl((-v - 3) / 12, .15, 1) * (S.air > .22 ? 1 : .5);
    S.landHigh = -v > 15 || S.air > 1.15; S.landK = cl(k + (S.inj.legL + S.inj.legR) * .25, 0, 1);
    S.landDur = .2 + .22 * S.landK + (S.landHigh ? .32 : 0); S.landT = 0; S.flipT = 9;
  }
  S.jumpsP = ent ? ent.jumps : 0;
  S.vy = vyNow; S.vyP = vyNow; S.grounded = grounded;
  if(dt > 0){ S.landT += dt; S.flipT += dt; S.stopT += dt; S.combatT += dt; S.idleT += dt; S.drawT += dt; }
  // ---- weapon & injuries (cheap re-check twice a second)
  S.wcT += dt;
  if(S.wcT > .5 || !S.init){ S.wcT = 0; S.wc = weaponClass(S, m); }
  injInputs(S, m, H, dt);
  const mode = S.wc === "sword" ? eqMode(S) : null;
  if(mode !== S.eqMode){ if(mode === "drawn" && S.eqMode !== "drawn") S.drawT = 0; if(mode === "sheathing" && S.eqMode === "drawn") S.sheT = 0; S.eqMode = mode; }
  if(dt > 0) S.sheT += dt;
  const swordOut = S.wc === "zan" || (S.wc === "sword" && (mode === "drawn" || mode === null && S.combatT < 4));
  S.drawn = swordOut;
  if(ent && ent.maxHp > 0 && !ent.dead){ const f = ent.hp / ent.maxHp; S.hpSev = damp(S.hpSev, cl((.4 - f) / .3, 0, 1), .5, dt); } else if(!ent) S.hpSev = damp(S.hpSev, 0, .5, dt);

  // ---- state transitions -> action layer / reactions
  if(st !== S.prevState || !S.init) onState(S, st, S.prevState, T, ent, grounded);
  S.prevState = st;
  if(ent){ // hits that do not change state: blocked hits, hits during committed moves
    if(S.hpP >= 0 && ent.hp < S.hpP - .01 && !ent.dead){
      if(st === "block" || ent.blocking){ startReact(S, "block", ent, .5); S.blockHitT = S.clock; }
      else if(st !== "hurt" && st !== "stunned") startReact(S, "flinch", ent, cl((S.hpP - ent.hp) / Math.max(1, ent.maxHp) * 6, .2, .7));
    }
    S.hpP = ent.hp;
  }
  if(S.a){ // advance the action
    S.aT = S.aOut ? S.aT + dt : T;
    if(S.aOut){ S.aOutT += dt; if(S.aOutT >= S.aRec){ S.a = null; } }
  }
  if(st === "dead") S.deadT += dt; else S.deadT = 0;

  // ---- compose the target pose
  const out = S.raw;
  if(S.loco === "classic" && st !== "dead" && st !== "hurt" && st !== "stunned"){ locoClassic(S, out, dt, st); stats.classic++; }
  else locomotion(S, out, dt, st, grounded, swordOut);  // reactions and deaths keep the V2 base they were built on (the original has its own and they would double up)
  actionLayer(S, out, dt, st, grounded);
  reactLayer(S, out, dt, st, ent);
  injuryLayer(S, out, dt, st);
  if(globalThis.__slDashPose) globalThis.__slDashPose(S, out, dt, st, ent, C);   // up87 dash pose layer
}

function onState(S, st, prev, T, ent, grounded){
  if(isAtk(prev) || prev === "attack") S.lastAtkEnd = S.clock;
  if(ACT.has(st)){
    S.combatT = 0;
    const mv = pickMove(S, st, grounded, ent);
    if(mv){ startAction(S, mv, st, ent); }
  } else if(S.a && !S.aOut){ S.aOut = true; S.aOutT = 0; S.aWexit = S.aW; S.aRec = S.a.rec; }
  if(st === "hurt") startReact(S, "hurt", ent, 0);
  else if(st === "stunned") startReact(S, prev === "block" ? "guardbreak" : "stun", ent, 0);
  else if(st === "dead") startReact(S, "dead", ent, 0);
  if(st === "idle" && S.rx && S.rx.kind === "stun") S.rx.end = true;
}

/* ------------------------------------------------------------------ jutsu -> cast archetype (a2.5) */
// The jutsu id comes from the local player's castId() (wrapped once, below). Its element/type comes from the game's own
// classifier (jx.js flavorOf, loaded lazily with the same ?v=), so every technique, clan ones included, picks a family.
// Dev hooks: window.__slCastAnim = false -> original cast for all;  window.__slCastFlavor = id => "fire" overrides the classifier.
let FLAVOR = null, FLAVOR_TRIED = false;
function loadFlavor(){
  if(FLAVOR_TRIED) return; FLAVOR_TRIED = true;
  try { const u = new URL("jx.js" + (new URL(import.meta.url).search || ""), import.meta.url).href; import(u).then(m => { if(m && typeof m.flavorOf === "function") FLAVOR = m.flavorOf; }).catch(() => {}); } catch (e) {}
}
const CAST_BY_FLAVOR = { fire: "cFire", lightning: "cLightning", water: "cWater", wind: "cWind", earth: "cEarth", yin: "cYin", void: "cVoid", light: "cVoid",
  blood: "cStrike", beast: "cStrike", bone: "cStrike", steel: "cStrike", melee: "cStrike" };
function castMoveFor(S, ent){
  if(globalThis.__slCastAnim === false || !ent) return "cast";
  const id = ent.__castId; if(!id || now() - (ent.__castAt || 0) > 2500) return "cast";
  let fl = null;
  try { const o = globalThis.__slCastFlavor; fl = typeof o === "function" ? o(id) : (FLAVOR ? FLAVOR(id) : null); } catch (e) { fl = null; }
  const sid = String(id);
  if(/^summon/.test(sid)) return "cSummon";
  if(/^eye/.test(sid) || /dojutsu|sharingan|byakugan|rinnegan/i.test(sid)) return "cEye";
  return CAST_BY_FLAVOR[fl] || "cast";
}
function hookCast(ent){ // the player's castId(id) records which technique is being cast; nothing else about it changes
  if(!ent || ent.__ccw || typeof ent.castId !== "function") return;
  try { const f = ent.castId; ent.__ccw = 1; ent.castId = function(id){ try { this.__castId = id; this.__castAt = now(); } catch (e) {} return f.apply(this, arguments); }; } catch (e) {}
}
function pickMove(S, st, grounded, ent){
  const sw = S.wc === "sword" || S.wc === "zan";
  const recent = S.clock - S.lastAtkEnd < .55 || (S.a && isAtk(S.aState) && !S.aOut);
  const oh = sw && S.oh, hs = oh && S.ohHand === "L" ? "L" : "", O = n => n + hs;
  const legBad = Math.max(S.inj.legL, S.inj.legR) >= .5;
  if(st === "light1" || st === "light2" || st === "light3"){
    S.chain = recent ? S.chain + 1 : 1;
    const cyc = Math.floor((S.chain - 1) / 3) % 2, n = st === "light1" ? 1 : st === "light2" ? 2 : 3;
    if(oh){
      if(!grounded) return O("oAir");
      if(S.chain === 1 && S.clock - S.blockHitT < .5) return O("oCounter");
      if(S.chain === 1 && S.spd > 5.2) return O("oRun");
      if(S.chain === 1 && S.drawT < .25) return O("oIai");
      return O(cyc ? ["oA4", "oA5", "oA6"][n - 1] : ["oA1", "oA2", "oA3"][n - 1]);
    }
    if(sw){
      if(!grounded) return "sAir";
      if(S.chain === 1 && S.spd > 5.2) return "sRun";
      if(S.chain === 1 && S.drawT < .25) return "sIai";
      return cyc ? ["sA4", "sA5", "sA6"][n - 1] : ["sA1", "sA2", "sA3"][n - 1];
    }
    if(!grounded) return "dAir";
    return cyc ? ["dL1b", "dUpper", "dSpinKick"][n - 1] : ["dL1", "dL2", "dL3"][n - 1];
  }
  if(st === "heavy"){
    const fin = recent && S.chain >= 1; S.chain = 0;
    if(oh) return O(!grounded ? "oPlunge" : fin ? "oFin" : "oHeavy");
    if(sw) return !grounded ? "sPlunge" : fin ? "sFin" : "sHeavy";
    return !grounded ? "dPlunge" : "dHeavy";
  }
  if(st === "block") return oh ? O("oBlock") : sw ? "sBlock" : "dBlock";
  if(st === "cast") return castMoveFor(S, ent);
  if(st === "throw") return "dThrow";
  if(st === "dodge"){
    if(globalThis.__slDashPick){ const dq = globalThis.__slDashPick(S, ent); if(dq !== undefined) return dq; }   // up87 chain dash poses
    const back = S.fwd < -.3 || (ent && ent.dashDir && (ent.dashDir.x * Math.sin(S.yaw) + ent.dashDir.z * Math.cos(S.yaw)) < -.3);
    if(oh) return O(back ? "oDodgeBack" : "oDodge");
    if(sw || legBad) return back ? "sDodgeBack" : "sDodge";             // a bad leg steps out instead of rolling
    return back ? "dFlipBack" : "dRoll";
  }
  return null;
}
function startAction(S, name, st, ent){
  const mc = (n2on() && MOVES2[name]) || MOVES[name]; if(!mc) return;
  const had = !!S.a; S.a = mc; S.aState = st; S.aT = 0; S.aOut = false; S.aOutT = 0; S.aW = had ? S.aW : 0; S.aRec = mc.rec;
  // attack-speed stats stretch the light attack length (the hit frame itself is fixed at .1 s in game.js)
  const mul = ent && ent.d && ent.d.atkT ? ent.d.atkT : 1; S.aMul = st.startsWith("light") ? mul : 1;
  if(S.rx && S.rx.kind !== "dead") S.rx.cut = true;                                   // player action outranks a reaction
}
function actTime(S){
  const a = S.a, t = S.aT;
  if(S.aMul === 1 || t <= a.fix) return t;
  const realNom = a.nom * S.aMul; if(realNom <= a.fix) return t;
  if(t <= realNom) return a.fix + (t - a.fix) * (a.nom - a.fix) / (realNom - a.fix);
  return a.nom + (t - realNom);
}

/* ------------------------------------------------------------------ layers */
function locomotion(S, o, dt, st, grounded, swordOut){
  const sp = S.spd, g = Math.min(1, sp / 6), s7 = sm(5.8, 7.2, sp) * (1 - .7 * Math.max(S.inj.legL, S.inj.legR, S.hpSev * .6)), t = S.clock;
  const back = S.fwd < -.35, latA = cl(S.lat, -1, 1);
  const LO = globalThis.__slLimp === false ? 0 : 1;
  const limpL = Math.max(S.inj.legL, globalThis.__slLowHpLimp === true ? S.hpSev * .55 : 0) * LO, limpR = S.inj.legR * LO, limp = Math.max(limpL, limpR);
  // uneven gait: the stride hurries through the stance on the bad leg (phase warp) instead of a symmetric swing
  const lside = limpL >= limpR ? 1 : -1;
  if(dt > 0) S.ph += dt * (3 + sp * 1.5) * (back ? -1 : 1);
  const p0 = S.ph, p = p0 + lside * limp * .38 * Math.sin(p0) * (1 - .5 * sm(4, 7, sp)), sn = Math.sin(p), cs = Math.cos(p);
  const idle = 1 - sm(.15, 1.3, sp), mv = 1 - idle;
  // stride
  const A = lerp(.42, 1.0, g) * (1 + .12 * s7) * (back ? .7 : 1), K = lerp(.45, 1.2, g) + .3 * s7;
  o.fill(0);
  o[C.Llx] = (sn * A) * mv * (1 - .35 * limpL); o[C.Rlx] = (-sn * A) * mv * (1 - .35 * limpR);
  o[C.Lkx] = (.08 + Math.max(0, -cs) * K) * mv * (1 - .5 * limpL) + .06 * idle; o[C.Rkx] = (.08 + Math.max(0, cs) * K) * mv * (1 - .5 * limpR) + .06 * idle;
  // strafe: the pelvis turns toward the travel direction, the chest stays on the target
  const strafe = (back ? -1 : 1) * Math.atan2(latA, Math.max(.25, Math.abs(S.fwd))) * cl(sp / 2, 0, 1) * .75;
  o[C.hry] = cl(strafe, -.75, .75); o[C.try] = -o[C.hry] * .85 + sn * .11 * g; o[C.hdy] = -o[C.hry] * .1;
  // arms swing against the legs; sprint folds them back (ninja run), blended instead of switched at 6.5
  const armA = lerp(.32, .85, g);
  let Lsx = -sn * armA * mv + (.06 + Math.sin(t * 2.2 + S.seed * 6) * .03) * idle, Rsx = sn * armA * mv + (.06 - Math.sin(t * 2.2 + S.seed * 6) * .03) * idle;
  let Lex = -.25 - Math.max(0, sn) * .5 * g, Rex = -.25 - Math.max(0, -sn) * .5 * g;
  o[C.Lsx] = lerp(Lsx, 1.25, s7); o[C.Rsx] = lerp(Rsx, 1.25, s7); o[C.Lex] = lerp(Lex, -.3, s7); o[C.Rex] = lerp(Rex, -.3, s7);
  o[C.Lsz] = -.12 * s7; o[C.Rsz] = .12 * s7;
  // body: lean with speed & acceleration, bank into turns, bob on footfalls
  const accLean = cl(S.acc * .03, -.18, .22);
  o[C.bx] = ((.05 + .26 * g + .2 * s7) * (back ? -.4 : 1)) * mv + accLean * (1 - idle * .6);
  o[C.bz] = cl(-S.yawRate * sp * .016, -.28, .28) + limpL * .07 * sn * mv;
  o[C.bpy] = (-.025 * g + Math.abs(sn) * .06 * g) * mv - limpL * .05 * Math.max(0, sn) * mv;
  if(limp > 0){ // limp: dip and lean away as the bad leg takes weight, stiff knee, the good leg does the work
    const stanceBad = Math.max(0, lside > 0 ? -sn : sn);
    o[C.bpy] += (-.07 * limp * stanceBad * mv) - .02 * limp; o[C.bz] += lside * (.06 * limp * mv * stanceBad + .03 * limp);
    o[C.hpx] += lside * .035 * limp; o[C.trz] += -lside * .05 * limp * mv; o[C.hdx] += .04 * limp * stanceBad * mv;
    o[C[lside > 0 ? "Lkx" : "Rkx"]] += .12 * limp * idle; o[C[lside > 0 ? "Rkx" : "Lkx"]] += .05 * limp * idle;
  }
  o[C.hdy] += cl(S.yawRate * .07, -.45, .45);
  // idle: breathing, weight shifts, a glance now and then
  if(idle > 0){
    const br = Math.sin(t * 2.2 + S.seed * 6);
    if(S.idleT > S.shiftT){ S.idleT = 0; S.shiftT = 5 + S.seed * 4 + Math.random() * 3; S.shiftD = -S.shiftD; S.lookD = (Math.random() - .5) * .9; S.lookT = 0; }
    const sh = sm(0, 1.2, S.idleT) * S.shiftD * idle;
    S.lookT += dt; const look = S.lookT > 1.5 && S.lookT < 3.6 ? Math.sin((S.lookT - 1.5) / 2.1 * PI) * S.lookD : 0;
    o[C.trx] += br * .02 * idle; o[C.bsy] += br * .012 * idle; o[C.hpx] += .028 * sh; o[C.bz] += .025 * sh;
    o[C.Lkx] += .16 * Math.max(0, sh); o[C.Rkx] += .16 * Math.max(0, -sh); o[C.hdy] += look * idle; o[C.hdx] += -.02 * br * idle;
    o[C.Lex] = lerp(o[C.Lex], -.22, idle); o[C.Rex] = lerp(o[C.Rex], -.22, idle);
    // turning on the spot: little stepping shuffle
    if(Math.abs(S.yawRate) > 1.5){ S.turnPh += Math.abs(S.yawRate) * dt * 2.2; const ts = Math.sin(S.turnPh) * idle * cl((Math.abs(S.yawRate) - 1.5) / 3, 0, 1);
      o[C.Llx] += ts * .18; o[C.Rlx] -= ts * .18; o[C.Lkx] += Math.max(0, ts) * .35; o[C.Rkx] += Math.max(0, -ts) * .35; }
  }
  // stances: fighting stance after combat, two-handed guard with a drawn sword
  const stanceW = swordOut ? 1 : sm(4, 2.5, S.combatT) * (S.wc === "staff" ? .6 : 1);
  if(stanceW > 0){
    const oh = swordOut && S.oh, hl = S.ohHand === "L";
    const P = oh ? (hl ? P_OH_GUARD_L : P_OH_GUARD) : swordOut ? P_SWORD_GUARD : P_FIST_GUARD, bounce = Math.sin(t * (swordOut ? 2.4 : 5)) * (swordOut ? .008 : .016);
    const wl = stanceW * idle, wu = stanceW * (swordOut ? 1 : idle);
    for(const n in P){ const c = C[n]; o[c] = lerp(o[c], P[n], GRP[c] === 0 && !TWISTY[c] ? wu : wl); }
    o[C.bpy] += bounce * wl;
    if(oh && mv > 0){ // one-handed, moving: blade arm low and forward, trailing at a run; the free arm keeps its own swing
      const run = sm(2.5, 5.5, sp), W = hl ? "L" : "R", sg = hl ? -1 : 1;
      o[C[W + "sx"]] = lerp(o[C[W + "sx"]], lerp(lerp(-.55, .5, run), 1.0, s7), mv); o[C[W + "sz"]] = lerp(o[C[W + "sz"]], sg * lerp(.05, .3, run), mv);
      o[C[W + "ex"]] = lerp(o[C[W + "ex"]], lerp(-.5, -.3, run), mv);
    } else if(swordOut && mv > 0){ // moving with a drawn blade: weapon arm low and steady, trailing behind at a run
      const run = sm(2.5, 5.5, sp);
      o[C.Rsx] = lerp(o[C.Rsx], lerp(lerp(-.45, .55, run), 1.0, s7), mv); o[C.Rsz] = lerp(o[C.Rsz], lerp(-.1, .25, run), mv);
      o[C.Rex] = lerp(o[C.Rex], lerp(-.6, -.3, run), mv);
      const sl = mv * (1 - run);                                    // the support hand lets go once running
      o[C.Lsx] = lerp(o[C.Lsx], -.6, sl); o[C.Lsz] = lerp(o[C.Lsz], .4, sl); o[C.Lex] = lerp(o[C.Lex], -1.0, sl);
    }
  }
  // draw / sheath gestures: the body turns toward the sheath at the hip and back
  if(S.wc === "sword" && (S.drawT < .3 || S.sheT < .34)){
    const dr = S.drawT < .3, k = Math.sin((dr ? S.drawT / .3 : S.sheT / .34) * PI);
    o[C.try] += .3 * k; o[C.trx] += .06 * k; o[C.bpy] += -.035 * k; if(!dr) o[C.hdx] += .12 * k;
    if(S.oh && S.ohHand === "L"){ o[C.Lsx] = lerp(o[C.Lsx], .3, k); o[C.Lsz] = lerp(o[C.Lsz], .5, k); o[C.Lex] = lerp(o[C.Lex], -1.3, k); }
  }
  // stop: brace and settle when a run ends abruptly
  if(S.stopT < .32){ const k = Math.sin(S.stopT / .32 * PI) * (1 - S.stopT / .32 * .3);
    o[C.bx] += -.17 * k; o[C.Llx] += -.38 * k; o[C.Lkx] += .3 * k; o[C.Rlx] += .22 * k; o[C.Rkx] += .45 * k; o[C.bpy] += -.06 * k; o[C.Lsx] += -.3 * k; o[C.Rsx] += -.25 * k; o[C.trx] += -.06 * k; }
  // air
  if(!grounded){
    const aw = sm(0, .07, S.air), vy = S.vy, u = cl((vy + 5) / 10, 0, 1), fall = 1 - u, lf = sm(.7, 1.1, S.air) * fall, tuck = 1 - .6 * Math.max(S.inj.legL, S.inj.legR);
    const tgt = [
      [C.Llx, lerp(-.35, -.85, u)], [C.Lkx, lerp(.4, 1.25, u) * tuck], [C.Rlx, lerp(.12, -.25, u)], [C.Rkx, lerp(.55, .6, u) * tuck],
      [C.Lsx, lerp(-.6 - .9 * lf, -1.05, u)], [C.Rsx, lerp(-.6 - .9 * lf, .35, u)], [C.Lsz, lerp(-.45, -.05, u)], [C.Rsz, lerp(.45, .05, u)],
      [C.Lex, -.35], [C.Rex, lerp(-.35, -.7, u)], [C.bx, lerp(-.05, .12, u)], [C.hdx, lerp(-.1, .05, u)]];
    for(const [c, v] of tgt) o[c] = lerp(o[c], v + (c === C.Lsx || c === C.Rsx ? Math.sin(t * 9) * .25 * lf : 0), aw);
    if(swordOut){ o[C.Rsx] = lerp(o[C.Rsx], .6, aw * .7); o[C.Rsz] = lerp(o[C.Rsz], .3, aw * .7); }
    if(globalThis.__slFeel !== false && S.flipT >= .45){ // a2.4 feel pass: launch stretch -> apex tuck -> reaching fall
      const lw = (1 - sm(.03, .2, S.air)) * aw, ah = (1 - cl(Math.abs(vy) / 3.2, 0, 1)) * sm(.12, .3, S.air), fr = sm(2, 9, -vy) * sm(.25, .6, S.air) * tuck;
      const L = (c, v, w) => { o[c] = lerp(o[c], v, cl(w, 0, 1)); };
      // launch: arms thrown up, legs driving out straight, body stretched
      L(C.Lsx, -2.25, lw); L(C.Rsx, -2.05, lw); L(C.Lsz, -.3, lw); L(C.Rsz, .3, lw); L(C.Lex, -.3, lw); L(C.Rex, -.3, lw);
      L(C.Llx, .08, lw); L(C.Lkx, .2, lw); L(C.Rlx, .3, lw); L(C.Rkx, .25, lw); L(C.bx, -.03, lw); o[C.bsy] += .05 * lw;
      // apex: knees pull up, arms open for balance, body compresses a touch
      o[C.Lkx] += .3 * ah; o[C.Rkx] += .4 * ah; o[C.Llx] += -.2 * ah; o[C.Rlx] += -.15 * ah; o[C.Lsz] -= .35 * ah; o[C.Rsz] += .35 * ah; o[C.bsy] -= .03 * ah;
      // fall: legs reach down for the ground, arms rise
      L(C.Llx, -.22, fr * .8); L(C.Lkx, .18, fr * .8); L(C.Rlx, .12, fr * .8); L(C.Rkx, .24, fr * .8); o[C.bsy] += .025 * fr;
    }
    if(S.flipT < .45){ // front flip on the second jump, tucked, about the hips
      const k = S.flipT / .45, e = ease(k), tw = Math.sin(k * PI);
      o[C.bx] = lerpA(o[C.bx], TAU * e, 1); o[C.pvh] = .75 * Math.min(1, tw * 3);
      o[C.Llx] = lerp(o[C.Llx], -1.3, tw); o[C.Lkx] = lerp(o[C.Lkx], 1.9, tw); o[C.Rlx] = lerp(o[C.Rlx], -1.2, tw); o[C.Rkx] = lerp(o[C.Rkx], 1.9, tw);
      o[C.Lsx] = lerp(o[C.Lsx], -1.4, tw); o[C.Rsx] = lerp(o[C.Rsx], -1.4, tw); o[C.Lex] = lerp(o[C.Lex], -1.6, tw); o[C.Rex] = lerp(o[C.Rex], -1.6, tw); o[C.trx] += .4 * tw;
    }
  }
  // landing: absorbs into the knees (soft/hard by fall speed), high landing drops to one knee and a hand
  if(grounded && S.landT < S.landDur){
    const k = S.landT / S.landDur, inn = sm(0, .12, k), outn = 1 - sm(S.landHigh ? .55 : .25, 1, k), w = inn * outn * S.landK * (1 - .6 * g);
    if(S.landHigh){
      const P = { Llx: -1.15, Lkx: 1.6, Rlx: .55, Rkx: 1.95, Rsx: -.25, Rsz: .55, Rex: -.15, Lsx: .75, Lsz: -.65, Lex: -.4, bpy: -.38, bx: .32, trx: .3, hdx: -.25, try: .2 };
      for(const n in P) o[C[n]] = lerp(o[C[n]], P[n], w * 1.0);
    } else {
      o[C.Llx] += -.5 * w; o[C.Rlx] += -.32 * w; o[C.Lkx] += 1.0 * w; o[C.Rkx] += 1.05 * w; o[C.bpy] += -.17 * w; o[C.bx] += .22 * w; o[C.trx] += .14 * w;
      o[C.Lsx] += -.35 * w; o[C.Rsx] += -.35 * w; o[C.hdx] += .12 * w; o[C.bsy] += -.06 * w;
    }
  }
}

// classic: the original animator's pose (read right after it ran) is the locomotion layer. Channels the original
// never writes stay at rest. Only real leg injuries add a limp, as an overlay that keeps the original stride.
function locoClassic(S, o, dt, st){
  const B = S.base;
  for(let c = 0; c < N; c++) o[c] = BASEW[c] === 2 || (BASEW[c] === 1 && S.blk) ? B[c] : 0;
  o[C.by] = 0;                                                                              // the original's dodge spin: V2 dodges roll instead
  const LO = globalThis.__slLimp === true && st !== "dead" ? 1 : 0, limpL = S.inj.legL * LO, limpR = S.inj.legR * LO, limp = Math.max(limpL, limpR);   // classic: no limp unless __slLimp === true
  if(limp <= 0) return;
  const mv = sm(.15, 1.3, S.spd), idle = 1 - mv, lside = limpL >= limpR ? 1 : -1;
  o[C.Llx] *= 1 - .35 * limpL * mv; o[C.Rlx] *= 1 - .35 * limpR * mv;
  o[C.Lkx] *= 1 - .5 * limpL * mv; o[C.Rkx] *= 1 - .5 * limpR * mv;
  const stanceBad = cl(-(lside > 0 ? o[C.Llx] : o[C.Rlx]) / .6, 0, 1);
  o[C.bpy] += (-.07 * limp * stanceBad * mv) - .02 * limp; o[C.bz] += lside * (.06 * limp * mv * stanceBad + .03 * limp);
  o[C.hpx] += lside * .035 * limp; o[C.trz] += -lside * .05 * limp * mv; o[C.hdx] += .04 * limp * stanceBad * mv;
  o[C[lside > 0 ? "Lkx" : "Rkx"]] += .12 * limp * idle; o[C[lside > 0 ? "Rkx" : "Lkx"]] += .05 * limp * idle;
}

function actionLayer(S, o, dt, st, grounded){
  const a = S.a; if(!a) return;
  // weight: quick fade in, recovery tail fades out (follow-through keeps moving while it fades)
  if(!S.aOut) S.aW = Math.min(1, S.aW + dt / Math.max(.001, a.fin));
  else S.aW = S.aWexit * (1 - ease(S.aOutT / Math.max(.001, S.aRec)));
  const w = S.aW; if(w <= 0) return;
  const P = S.act; for(let c = 0; c < N; c++) P[c] = o[c];
  sample(a, a.loop ? 0 : actTime(S), P);
  if(a.loop && !n2on()){ const b = Math.sin(S.clock * 3) * .01; P[C.bpy] += b; }
  else if(a.loop){ // New 2: held poses (block) breathe instead of freezing
    const b = Math.sin(S.clock * 1.9), b2 = Math.sin(S.clock * 1.9 - .8);
    P[C.bpy] += b * .013; P[C.trx] += b * .022; P[C.Rsx] += b2 * .03; P[C.Lsx] += b2 * .03;
    P[C.Rex] += b2 * .05; P[C.Lex] += b2 * .05; P[C.hdx] += -b * .022; P[C.Rkx] += b * .012; P[C.Lkx] += b * .012;
  } else if(!S.aOut && n2on()){ // New 2 follow-through: past the strike the swing keeps travelling, then damps out
    const at = actTime(S), u = at - a.strike;
    if(u > 0){
      const dec = Math.exp(-u * 4.2), ph = Math.sin(u * 17);
      const amp = ph * dec * .1, sw = a.hand === "L" ? -1 : 1;
      P[C.Rsx] += amp * .9 * sw; P[C.Lsx] += amp * .7 * sw; P[C.Rex] += amp * 1.1 * sw; P[C.Lex] += amp * .8 * sw;
      P[C.trx] += amp * .7; P[C.try] += amp * .5 * sw; P[C.hdx] += -amp * .35; P[C.hdy] += -amp * .3 * sw;
    }
  }
  const moving = sm(.8, 3, S.spd), lowW = w * a.lower * (grounded ? (1 - .65 * moving) : .8), bodyW = w * a.body * (grounded ? 1 - .5 * moving : .8);
  for(let c = 0; c < N; c++){
    if(!a.mask[c]) continue;
    const ww = GRP[c] === 0 ? w : GRP[c] === 1 ? lowW : bodyW;
    o[c] = ANG[c] ? lerpA(o[c], P[c], ww) : lerp(o[c], P[c], ww);
  }
}

/* ---- reactions ---- */
function startReact(S, kind, ent, s0){
  let hx = 0, hz = 1, s = s0 || .35;
  const yaw = S.yaw, sy = Math.sin(yaw), cy = Math.cos(yaw);
  let kx = 0, kz = 0;
  if(ent && ent.knock && (Math.abs(ent.knock.x) + Math.abs(ent.knock.z)) > .05){ kx = ent.knock.x; kz = ent.knock.z; }
  else if(Math.hypot(S.vx, S.vz) > .6){ kx = S.vx; kz = S.vz; }
  const km = Math.hypot(kx, kz);
  if(km > .05){ const lx = (kx * cy - kz * sy) / km, lz = (kx * sy + kz * cy) / km; hx = -lx; hz = -lz; } // the blow came from opposite the push
  if(!s0) s = km > .05 ? cl(km / 12, .2, 1) : .35;
  if(kind === "dead"){ S.deadDir = hz < -.3 ? 1 : -1; }
  const heavy = s > .55;
  S.rx = { kind, t: 0, hx, hz, s, dur: kind === "block" ? .24 : kind === "flinch" ? .22 : kind === "guardbreak" ? .9 : kind === "stun" ? 99 : kind === "dead" ? 99 : heavy ? .7 : .38,
    down: kind === "hurt" && s > .7 && ent && (!ent.grounded || ent.vy > 1), cut: false, air: 0, lieT: 0, end: false, grounded0: ent ? ent.grounded : true };
}
function reactLayer(S, o, dt, st, ent){
  const R = S.rx; if(!R) return;
  R.t += dt * (R.cut ? 4 : 1);
  const t = R.t, s = R.s, hx = R.hx, hz = R.hz;
  if(R.kind === "dead"){
    const k1 = sm(0, .25, S.deadT), k2 = ease((S.deadT - .18) / .45), d = S.deadDir;            // knees buckle, then fall
    const P = { Lkx: 1.15, Rkx: .9, Llx: -.6, Rlx: -.3, bpy: -.28, trx: .35, hdx: .3, Lsx: .2, Rsx: .2, Lex: -.3, Rex: -.3, Lsz: -.15, Rsz: .15 };
    for(const n in P) o[C[n]] = lerp(o[C[n]], P[n], k1 * (1 - k2));
    const F = { bx: d > 0 ? 1.45 : -1.52, bpy: d > 0 ? .14 : .2, Llx: -.15, Rlx: .1, Lkx: .25, Rkx: .1, Lsx: d > 0 ? -2.6 : -1.3, Rsx: d > 0 ? -2.4 : .4, Lsz: -.9, Rsz: .7, Lex: -.2, Rex: -.4, trx: d > 0 ? -.1 : .05, hdx: d > 0 ? -.3 : .2, hdy: .5 * (S.seed - .5), bz: 0, by: 0, hry: 0, try: 0, trz: 0 };
    for(const n in F){ const c = C[n]; o[c] = ANG[c] ? lerpA(o[c], F[n], k2) : lerp(o[c], F[n], k2); }
    return;
  }
  if(R.kind === "stun" || R.kind === "guardbreak"){
    const gb = R.kind === "guardbreak", T = S.clock;
    const enter = sm(0, .1, t), leave = R.end ? 1 - sm(0, .25, R.leaveT = (R.leaveT || 0) + dt) : 1;
    if(R.end && R.leaveT > .25){ S.rx = null; return; }
    const w = enter * leave;
    if(gb && t < .5){ const k = Math.sin(Math.min(1, t / .5) * PI) * w;
      const P = { Lsx: -2.2, Lsz: -.8, Lex: -.3, Rsx: -2.2, Rsz: .8, Rex: -.3, bx: -.35, trx: -.25, hdx: -.3, Llx: .35, Lkx: .4, Rlx: -.2, Rkx: .3, bpy: -.06 };
      for(const n in P) o[C[n]] = lerp(o[C[n]], P[n], k);
    }
    const dz = w * (gb ? sm(.35, .6, t) : 1);
    o[C.hdy] += Math.sin(T * 3) * .25 * dz; o[C.hdx] += (.18 + Math.sin(T * 4.3) * .06) * dz; o[C.trz] += Math.sin(T * 2.6) * .08 * dz; o[C.bz] += Math.sin(T * 2.1) * .04 * dz;
    o[C.Lkx] += .3 * dz; o[C.Rkx] += .25 * dz; o[C.bpy] += -.05 * dz;
    for(const c of [C.Lsx, C.Rsx]) o[c] = lerp(o[c], .2, .7 * dz); for(const c of [C.Lex, C.Rex]) o[c] = lerp(o[c], -.2, .7 * dz);
    if(st !== "stunned" && !R.end) R.end = true;
    return;
  }
  // knockdown: tumble in the air, lie for a moment, get up (cut short the moment the entity acts or moves)
  if(R.down){
    if(!S.grounded){ R.air += dt; const k = sm(0, .15, R.air);
      o[C.bx] = lerp(o[C.bx], -.95, k); o[C.Lsx] = lerp(o[C.Lsx], -1.6, k); o[C.Rsx] = lerp(o[C.Rsx], -1.4, k); o[C.Lsz] = lerp(o[C.Lsz], -.6, k); o[C.Rsz] = lerp(o[C.Rsz], .6, k);
      o[C.Llx] = lerp(o[C.Llx], -.9, k); o[C.Lkx] = lerp(o[C.Lkx], .7, k); o[C.Rlx] = lerp(o[C.Rlx], -.5, k); o[C.Rkx] = lerp(o[C.Rkx], .3, k); o[C.hdx] = lerp(o[C.hdx], -.3, k);
      return; }
    if(R.air > 0 || R.lieT > 0){
      const busy = ACT.has(st) || S.spd > 1.2; R.lieT += dt * (busy ? 5 : 1);
      const lie = .38, up = .5, T = R.lieT;
      const wLie = T < lie ? 1 : 1 - ease((T - lie) / up);
      if(T > lie + up){ S.rx = null; return; }
      const kneel = T > lie ? Math.sin(Math.min(1, (T - lie) / up) * PI) : 0;
      const L = { bx: -1.45, bpy: .18, Lsx: -.2, Rsx: -.2, Lsz: -.9, Rsz: .9, Llx: -.2, Lkx: .4, Rlx: -.1, Rkx: .2, hdx: .25, trx: 0 };
      for(const n in L){ const c = C[n]; o[c] = lerp(o[c], L[n] * (n === "bx" ? 1 - kneel * .6 : 1), wLie); }
      if(kneel > 0){ o[C.Llx] = lerp(o[C.Llx], -1.2, kneel); o[C.Lkx] = lerp(o[C.Lkx], 1.6, kneel); o[C.Rkx] = lerp(o[C.Rkx], 1.9, kneel); o[C.Rlx] = lerp(o[C.Rlx], .4, kneel); o[C.bpy] = lerp(o[C.bpy], -.35, kneel); o[C.Rsx] = lerp(o[C.Rsx], -.2, kneel); o[C.trx] = lerp(o[C.trx], .35, kneel); }
      return;
    }
  }
  // flinch / hurt / stagger / block impact: additive, away from the blow, scaled by strength
  if(t >= R.dur){ S.rx = null; return; }
  const inT = R.kind === "block" ? .04 : .05, k = t < inT ? easeOut(t / inT) : 1 - ease((t - inT) / (R.dur - inT));
  const N2 = n2on();
  // New 2 settle: a hit snaps in, then the body wobbles once or twice and dies out instead of easing straight back
  const stl = N2 && t > inT ? Math.sin((t - inT) * 24) * Math.exp(-(t - inT) * 8.5) * k * .2 : 0;
  const upperOnly = R.kind === "flinch" ? .5 : 1, w = (k + stl) * s;
  if(R.kind === "block"){
    if(!N2){ o[C.Lsx] += .35 * w; o[C.Rsx] += .35 * w; o[C.Lex] += .25 * w; o[C.Rex] += .25 * w; o[C.trx] += -.16 * w; o[C.bx] += -.1 * w; o[C.hdx] += -.12 * w; o[C.Lkx] += .15 * w; o[C.Rkx] += .15 * w; o[C.bpy] += -.03 * w; }
    else { o[C.Lsx] += -.06 * w; o[C.Rsx] += -.06 * w; o[C.Lsz] += .05 * w; o[C.Rsz] += -.05 * w; o[C.Lex] += -.1 * w; o[C.Rex] += -.1 * w; o[C.trx] += -.08 * w; o[C.bx] += -.05 * w; o[C.hdx] += .05 * w; o[C.Lkx] += .12 * w; o[C.Rkx] += .12 * w; o[C.bpy] += -.04 * w; }
    return;
  }
  if(!N2){ o[C.trx] += -hz * .55 * w; o[C.trz] += hx * .45 * w; o[C.try] += hx * .3 * w; o[C.hdx] += -hz * .45 * w; o[C.hdy] += -hx * .35 * w; }
  else {
    o[C.trx] += -hz * .55 * w; o[C.trz] += hx * .45 * w; o[C.try] += hx * .3 * w;
    // head lags the torso by a beat: it whips a moment after the chest
    const hk = t > .04 ? (t - .04 < inT ? easeOut((t - .04) / inT) : 1 - ease((t - .04 - inT) / Math.max(.001, R.dur - inT))) : 0;
    const hw = (hk + (t > .04 ? Math.sin((t - .04) * 24) * Math.exp(-(t - .04) * 8.5) * hk * .2 : 0)) * s;
    o[C.hdx] += -hz * .45 * hw * 1.15; o[C.hdy] += -hx * .35 * hw * 1.15;
  }
  o[C.Lsx] += .45 * w; o[C.Rsx] += .45 * w; o[C.Lsz] += -.35 * w; o[C.Rsz] += .35 * w; o[C.Lex] += -.35 * w; o[C.Rex] += -.35 * w;
  if(upperOnly === 1){
    o[C.bx] += -hz * .28 * w; o[C.bz] += hx * .18 * w; o[C.bpy] += -.05 * w;
    // stagger: heavier blows walk the legs back a couple of steps
    const steps = s > .55 ? Math.sin(t / R.dur * PI * 2.2) : Math.sin(t / R.dur * PI);
    o[C.Llx] += (hz * .35 * steps) * w; o[C.Rlx] += (-hz * .2 * steps) * w; o[C.Lkx] += .3 * Math.max(0, steps) * w; o[C.Rkx] += .3 * Math.max(0, -steps) * w + .1 * w;
    o[C.Llz] += -hx * .1 * w; o[C.Rlz] += hx * .1 * w;
  }
}

/* ---- injuries ---- */
function injuryLayer(S, o, dt, st){
  const inj = S.inj, hs = S.hpSev;
  const busyU = S.a ? S.aW : 0, T = S.clock, g = Math.min(1, S.spd / 6);
  for(const side of ["L", "R"]){
    const a = side === "L" ? inj.armL : inj.armR; if(a <= 0) continue;
    // the injured arm hangs: no swing of its own, a lagging pendulum from the body's motion, kept out of actions.
    // One-handed: the free arm keeps part of its balance motion (a lost arm's stump keeps most of it); a hurt
    // weapon arm still fights, just with less range.
    const lostHere = S.lost === side, freeArm = S.oh && S.drawn && S.ohHand !== side, weaponArm = S.drawn && !S.oh && side === "R";
    const sw = -S.acc * .02 + Math.sin(S.ph) * .07 * g, s = side === "L" ? 1 : -1;
    const w = lostHere ? (freeArm ? .3 : .6) : freeArm ? .65 * a : weaponArm ? .45 * a * (1 - .5 * busyU) : a * (.95 - .35 * busyU);
    o[C[side + "sx"]] = lerp(o[C[side + "sx"]], .12 + sw, w); o[C[side + "sz"]] = lerp(o[C[side + "sz"]], .06 * s, w);
    o[C[side + "ex"]] = lerp(o[C[side + "ex"]], -.12, w); o[C[side + "ez"]] = lerp(o[C[side + "ez"]], 0, w); o[C[side + "sy"]] = lerp(o[C[side + "sy"]], 0, w);
    o[C.trz] += -s * .04 * a; o[C.trx] += .03 * a;                                       // shoulder drops, guarded posture
  }
  if(hs > 0 && st !== "dead"){
    o[C.trx] += .14 * hs; o[C.hdx] += .1 * hs; o[C.bpy] += -.025 * hs;
    // free hand clutches the side when it is not busy (the support hand, or either with no weapon)
    const free = inj.armL > 0 ? "R" : "L", fw = .7 * hs * (1 - busyU) * (free === "R" && S.drawn ? 0 : 1);
    if(fw > 0){ const sg = free === "L" ? 1 : -1; o[C[free + "sx"]] = lerp(o[C[free + "sx"]], -.35, fw); o[C[free + "sz"]] = lerp(o[C[free + "sz"]], .5 * sg, fw); o[C[free + "ex"]] = lerp(o[C[free + "ex"]], -1.5, fw); }
    o[C.bsy] += Math.sin(T * 3.1) * .01 * hs;                                              // heavier breathing
  }
}

/* ------------------------------------------------------------------ inertial blend */
// raw is the layered target. Any jump in raw beyond what its own motion predicts (a layer switch the weights did
// not cover, an angle wrap, an external write) is moved into an offset that decays like a critically damped spring.
const OMEGA = 22;
// exact critically damped spring step (stable for any dt, no overshoot on the first frame)
let CX = 0, CV = 0;
function crit(x, v, w, dt){ const e = Math.exp(-w * dt), k = v + w * x; CX = (x + k * dt) * e; CV = (v - w * k * dt) * e; }
function inertial(S, dt){
  const raw = S.raw, P = S.rawP, V = S.rawV, off = S.off, ov = S.offV, out = S.fin;
  if(!S.init){ // first frame (or back after a long gap): start from wherever the joints are and ease into V2
    for(let c = 0; c < N; c++){ P[c] = raw[c]; V[c] = 0; off[c] = ANG[c] ? wrapA(S.pre[c] - raw[c]) : S.pre[c] - raw[c]; ov[c] = 0; if(c === C.pvh) off[c] = 0; out[c] = raw[c] + off[c]; }
    return;
  }
  const lim = Math.max(dt, 1 / 240) * 7;                                                    // 7 rad/s of unexplained change
  for(let c = 0; c < N; c++){
    let d = raw[c] - P[c]; if(ANG[c]) d = wrapA(d);
    if(dt <= 0) off[c] -= d;                                                                 // frozen frame (hit-stop): never jump
    else { const ex = d - V[c] * dt; if(Math.abs(ex) > lim){ off[c] -= ex; V[c] *= Math.exp(-dt * 30); } else V[c] = d / dt; }   // up47: the old velocity fades (was kept forever: drift)
    P[c] += d;
    if(dt > 0 && (off[c] !== 0 || ov[c] !== 0)){ crit(off[c], ov[c], OMEGA, dt); off[c] = CX; ov[c] = CV;
      if(Math.abs(off[c]) < 1e-5 && Math.abs(ov[c]) < 1e-4){ off[c] = 0; ov[c] = 0; } }
    out[c] = P[c] + off[c];
  }
  for(const c of [C.bx, C.by]){ const k = Math.round(out[c] / TAU); if(k){ P[c] -= k * TAU; out[c] -= k * TAU; } }  // keep spins bounded
}

/* ------------------------------------------------------------------ post pass (after eqm / Bleach wrappers) */
function ensurePost(m, S){
  const f = m.animate; if(typeof f !== "function" || f.__a2post) return;
  const W = function(dt, H){ const r = f.apply(this, arguments); try { if(m.animate === W && MW > 0 && S.init && !(S.bad > 3)) post(S, dt || 0); } catch (e) { fail(S, e); } return r; };
  W.__a2post = 1; W.__a2inner = f; m.animate = W; stats.posts++;
}
function post(S, dt){
  const v = S.tmp; readJ(S, v);
  const P = S.post || (S.post = { cur: new Float32Array(N), vel: new Float32Array(N), hold: new Float32Array(N) });
  let any = false;
  const dropR = S.oh && S.ohHand === "L" && S.wc === "sword" && S.drawn;   // eqm.js poses armR for the blade; it is in the left hand now
  for(const c of POSTCH){
    const over = Math.abs(v[c] - S.fin2[c]) > 1e-6;                                          // someone wrote after V2
    if(over && dropR && RARM[c]){ v[c] = S.fin2[c]; any = true; continue; }
    if(over) P.hold[c] = .14; else if(P.hold[c] > 0) P.hold[c] -= dt;
    if(over || P.hold[c] > 0){
      if(!P.act || !P.act[c]){ P.cur[c] = S.last[c]; P.vel[c] = 0; (P.act || (P.act = new Uint8Array(N)))[c] = 1; }
      crit(P.cur[c] - v[c], P.vel[c], 30, dt);
      P.vel[c] = CV; P.cur[c] = v[c] + CX; v[c] = P.cur[c]; any = true;
    } else if(P.act) P.act[c] = 0;
  }
  if(any) writeJ(S, v);
  for(let c = 0; c < N; c++) S.last[c] = v[c];
  swapBlades(S);
}

/* ------------------------------------------------------------------ guards (up47) */
// joint limits on the final pose: elbows and knees only bend one way, and a forearm only bends sideways (el.z, the
// hand-seal bend) once its upper arm is raised forward - the same rule the original animator applies to itself.
function clampJ(S, v){
  let n = 0;
  const lim = (c, a, b) => { const x = v[c]; if(x < a){ v[c] = a; n++; } else if(x > b){ v[c] = b; n++; } };
  lim(C.Lex, -2.7, .05); lim(C.Rex, -2.7, .05); lim(C.Lkx, -.05, 2.7); lim(C.Rkx, -.05, 2.7);
  const inL = .3 + 1.05 * sm(.55, 1.05, -v[C.Lsx]), inR = .3 + 1.05 * sm(.55, 1.05, -v[C.Rsx]);
  lim(C.Lez, -.3, inL); lim(C.Rez, -inR, .3);
  if(n) stats.clamped++;
}
function nanGuard(S, F){
  for(let c = 0; c < N; c++) if(!Number.isFinite(F[c])){
    const b = S.base[c]; F[c] = Number.isFinite(b) && (BASEW[c] === 2 || (BASEW[c] === 1 && S.blk)) ? b : 0;
    S.off[c] = 0; S.offV[c] = 0; S.rawP[c] = F[c]; S.rawV[c] = 0; stats.nanFix++;
  }
}
// limb segments never separate: elbow, knee and hand keep their rest offsets from their parent joint. Re-captured when
// g3d swaps the body (it moves these pivots on purpose).
function restGuard(S){
  const p = S.parts, u = (S.root && S.root.userData) || {}, key = (u.g3bodyOn ? 1 : 0) + ":" + (u.g3body || "");
  const L = S.restL || (S.restL = [p.armL.el, p.armR.el, p.legL && p.legL.kn, p.legR && p.legR.kn, p.armL.hand, p.armR.hand]);
  if(S.restKey !== key || !S.rest){ S.restKey = key; S.rest = L.map(o => o && o.position && [o.position.x, o.position.y, o.position.z].every(Number.isFinite) ? [o.position.x, o.position.y, o.position.z] : null); return; }
  for(let i = 0; i < L.length; i++){
    const o = L[i], r = S.rest[i]; if(!o || !r) continue; const q = o.position;
    if(Math.abs(q.x - r[0]) > 1e-4 || Math.abs(q.y - r[1]) > 1e-4 || Math.abs(q.z - r[2]) > 1e-4 || !Number.isFinite(q.x + q.y + q.z)){ q.set(r[0], r[1], r[2]); stats.restFix++; }
  }
}
// what the game hands the animator, cleaned: remote players' grounded flag debounced (stairs and slopes made mpx report
// a few airborne frames), and the local player's speed dropped to 0 when the body has not moved for .4 s (locked).
function cleanH(S, H, d){
  let H2 = H;
  const remote = "vx" in H;
  if(remote && H.grounded === false && !S.wasAir){ S.ugT = (S.ugT || 0) + d; if(S.ugT < .15) H2 = Object.assign({}, H2, { grounded: true }); else S.wasAir = true; }
  else if(H.grounded !== false){ S.ugT = 0; S.wasAir = false; }
  if(S.local && !remote && globalThis.__slStallIdle !== false){
    const r = S.root.position, sp = Number(H.speed) || 0;
    if(S.stx === undefined || sp <= .3 || Math.hypot(r.x - S.stx, r.y - S.sty, r.z - S.stz) > .05){ S.stx = r.x; S.sty = r.y; S.stz = r.z; S.stallT = 0; }
    else S.stallT += d;
    if(S.stallT > .4 && H2.grounded !== false){ H2 = Object.assign({}, H2, { speed: 0 }); if(!S.stalled) stats.stalls++; S.stalled = true; } else S.stalled = false;
  }
  return H2;
}

/* ------------------------------------------------------------------ drive (called from game.js) */
function fail(S, e){ ERRS++; stats.errors++; stats.lastErr = String(e && e.message || e); if(S) S.bad = (S.bad || 0) + 1; if(ERRS > 40) DISABLED = true; if(ERRS === 1) try { console.warn("anim v2", e); } catch (x) {} }
function drive(m, E, dt, H, parts, body, root){
  let S;
  try {
    if(!parts || !body || !root || !parts.armL || !parts.legL || !H) return E(dt, H);
    S = ST.get(parts);
    if(!S){ S = mkState(parts, body, root); ST.set(parts, S); TRACK.push(typeof WeakRef === "function" ? new WeakRef(S) : S); stats.models++; if(TRACK.length % 200 === 0) for(let i = TRACK.length - 1; i >= 0; i--) if(TRACK[i].deref && !TRACK[i].deref()) TRACK.splice(i, 1); }
    unswapBlades(S);                                                                       // eqm.js gets its blade back first
    restGuard(S);
    if(!H.__wd) S.gameT = now();                                                            // the game itself animated it
    S.loco = locoNow();
    H = cleanH(S, H, cl(Number(dt) || 0, 0, .1));
    if(S.bad > 3) return E(dt, H);
    // something outside the animate chain moved a joint since our last frame: start from where it is now
    readJ(S, S.pre);
    const t = now(); if(S.init && t - S.lastNow > 600) S.init = false; S.lastNow = t;
    if(S.init) for(let c = 0; c < N; c++){ const d = S.pre[c] - S.last[c]; if(Math.abs(d) > 1e-5){ S.off[c] += d; stats.absorbed++; } }
  } catch (e) { fail(S, e); return E(dt, H); }
  const res = E(dt, H);                                                                     // the original animator, untouched
  try {
    const d = cl(Number(dt) || 0, 0, .1);
    S.on = true; stats.frames++;
    if(m && typeof m === "object") ensurePost(m, S);
    readJ(S, S.base);
    step(S, d, H, m);
    inertial(S, d);
    const F = S.fin;
    if(MW < 1){ const B = S.base; for(let c = 0; c < N; c++){ const b = BASEW[c] === 2 || (BASEW[c] === 1 && S.blk) ? B[c] : 0; F[c] = ANG[c] ? lerpA(b, F[c], MW) : lerp(b, F[c], MW); } }
    nanGuard(S, F); clampJ(S, F);
    writeJ(S, F);
    readJ(S, S.fin2); for(let c = 0; c < N; c++) S.last[c] = S.fin2[c];
    S.init = true;
  } catch (e) { fail(S, e); }
  return res;
}

/* ------------------------------------------------------------------ public API */
function setInjury(model, o){ // optional: other systems (future leg injuries, remote peers) can feed severities 0..1
  const parts = model && (model.parts || model); const S = parts && ST.get(parts); if(!S) return false;
  S.injApi = Object.assign({}, S.injApi || {}, o || {}); S.wcT = 9; return true;
}
function inspect(model){ const parts = model && (model.parts || model); const S = parts && ST.get(parts); if(!S) return null;
  return { weapon: S.wc, drawn: S.drawn, move: S.a && S.a.name, weight: S.aW, chain: S.chain, reaction: S.rx && S.rx.kind, speed: S.spd, injuries: Object.assign({}, S.inj), hpSev: S.hpSev,
    lost: S.lost, oneHanded: S.oh, hand: S.ohHand, local: S.local, remote: S.remote, swapped: !!(S.swap && S.swap.length), loco: S.loco, stalled: !!S.stalled, maxOffset: S.off ? Math.max(0, ...Array.from(S.off, x => Math.abs(x) || 0)) : 0 }; }
function setLoco(m){ LOCO = m === "classic" ? "classic" : "new"; return LOCO; }
function lastAnim(model){ const parts = model && (model.parts || model); const S = parts && ST.get(parts); return S && S.gameT ? S.gameT : null; }
export const API = { version: VERSION, on, drive, setInjury, inspect, stats, MOVES, CHANNELS: CHN, setLoco, lastAnim, get loco(){ return locoNow(); },
  get master(){ return MW; }, _reset(){ DISABLED = false; ERRS = 0; MW = FLAG() ? 1 : 0; WASON = MW > 0; MWT = now(); } };
export function boot(){ try { globalThis.__slA2 = API; } catch (e) {} return API; }
boot();
