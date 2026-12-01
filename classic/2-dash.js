// dash.js - Shinobi Legacy: Remastered, up87 "Advanced Chain Dodge & Flash-Step System".
//
// Upgrades the Shift dodge (game.js player class) into a directional, chainable dash:
//   stage 1 Standard Dodge   small chakra trail
//   stage 2 Quick Step       first afterimage
//   stage 3 Flash Step       several afterimages, stronger trail, FOV kick + light screen streak
//   stage 4 Phantom Step     more afterimages, world motion streaks, light shake
//   stage 5 Max Flash Step   top permitted speed, many fading silhouettes, strongest (still controlled) feedback
// game.js keeps its own dodge as the fallback: every hook checks globalThis.slDash first, and
// window.__slDashOff = true (or slDash.enabled = false) gives back the original dodge exactly.
//
// Hooks (see up87/reapply.py): game.js dodge start / dash move / dodge end / speedNow / frame tick,
// anim.js dodge pick + pose layer, index.html script tag. mpx.js is NOT edited: dash events ride the
// existing "ckev" event lane ({k:"ck", id:"ds:..."}) and the remote side is reached through
// game.ck.remoteEv, which mpx already calls for k "ck" events.
//
// Afterimages are snapshots of the character's own meshes (silhouette, clothes, accessories) baked into one
// pooled BufferGeometry each, drawn with an additive vertex-coloured material in the player's chakra colour.
// They are plain Mesh objects in the scene with raycast disabled; they are never fighters, colliders or players.

export const VERSION = "dash1.0";

/* ------------------------------------------------------------------ tuning (all times in seconds) */
export const CFG = {
  chainWindow: 0.45,        // after a dash ends, a press within this time chains to the next stage
  dur1: 0.22,               // stage 1 standard dodge
  durAdv: [0.20, 0.19, 0.18, 0.16],   // stages 2..5
  chainReset: 0.60,         // idle this long after a dash and the chain state is cleared (HUD/visuals; a press after the window already starts fresh)
  maxStages: 5,
  fullRecovery: 0.80,       // after stage 5 (or the modded max) no new dash for this long
  buffer: 0.12,             // a press this close before the dash ends is queued and fires the moment it ends
  rec: [0.12, 0.12, 0.12, 0.13, 0.16],  // recovery pose time after each stage (state stays "dodge", no movement)
  peak: [22, 24, 26, 28, 30],           // peak speed per stage (m/s); walk is 14
  maxSpeed: 30,             // hard cap, never exceeded (mods and dashMul included)
  iframes: [0.10, 0.10, 0.08, 0.05, 0], // i-frames from the START of each dash; stage 1 also gets the class's own dodgeIframes
  stage1Iframes: true,      // stage 1 keeps the character's dodgeIframes stat (as before up87)
  chainCostMul: 0.5,        // stamina per chained stage = max(minCost, dodgeCost * chainCostMul)
  minCost: 6,
  knockCut: 1.5,            // knockback speed above this interrupts / blocks a dash
  substep: 0.3,             // collision substep length (m) - well under the player radius, so no tunnelling
  ghosts: [0, 1, 3, 5, 8],  // afterimages spawned per stage
  ghostLife: [0, 0.30, 0.34, 0.40, 0.48],
  ghostAlpha: [0, 0.55, 0.60, 0.66, 0.72],
  capLocal: 12, capRemote: 6, capAll: 24,  // simultaneous afterimages (scaled by quality)
  trail: [2, 3, 4, 5, 6],   // chakra trail particles per 0.05 s
  fov: [0, 0, 2.5, 4, 5.5], // FOV kick (deg)
  nudge: [0, 0.35, 0.5, 0.7, 0.9],    // camera lag nudge (m)
  shake: [0, 0, 0, 0.10, 0.18],
  streak: [0, 0, 0.12, 0.24, 0.34],   // screen-edge streak overlay opacity
  worldStreaks: [0, 0, 0, 2, 3],      // motion streak lines per frame
  staleMs: 600,             // a remote dash event this late is dropped (its dash is already over)
};
export const DUR = s => s <= 1 ? CFG.dur1 : CFG.durAdv[Math.min(3, s - 2)];

/* ------------------------------------------------------------------ velocity curve */
// normalised speed profile over the dash (u = 0..1): quick launch, hold, ease-out brake
export function prof(u){
  if(u <= 0) return 0.55; if(u >= 1) return 0.2;
  if(u < 0.15) return 0.55 + 0.45 * sm(0, 0.15, u);
  if(u < 0.55) return 1;
  return 1 - 0.8 * sm(0.55, 1, u);
}
const NT = 200, CUM = new Float64Array(NT + 1);
for(let i = 1; i <= NT; i++){ const a = (i - 1) / NT, b = i / NT; CUM[i] = CUM[i - 1] + (prof(a) + 4 * prof((a + b) / 2) + prof(b)) / 6 / NT; }
export const AVG = CUM[NT];
export function cum(u){ if(u <= 0) return 0; if(u >= 1) return AVG; const x = u * NT, i = Math.floor(x), f = x - i; return CUM[i] + (CUM[i + 1] - CUM[i]) * f; }
export const maxDist = s => CFG.maxSpeed * DUR(s) * AVG;   // absolute ceiling per stage (server uses the same table)

/* ------------------------------------------------------------------ helpers */
const W = globalThis;
function sm(a, b, x){ const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
const cl = (v, a, b) => v < a ? a : v > b ? b : v;
const nowMs = () => (W.performance && typeof performance.now === "function" ? performance.now() : Date.now());
const nowS = () => nowMs() / 1000;
const K = () => W.__SL2ex2k || null;
function T3(){ try { const k = K(); return (k && k.T) || API.THREE || null; } catch (e) { return API.THREE || null; } }
const settings = () => (W.SL && W.SL.settings) || {};
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
const hex6 = s => typeof s === "string" && /^#?[0-9a-f]{6}$/i.test(s) ? s.replace("#", "").toLowerCase() : null;
const DEF_C1 = "3fa4ff", DEF_C2 = "bfe4ff";

export const stats = { dashes: 0, chained: 0, maxStage: 0, interrupted: 0, wall: 0, ghosts: 0, ghostsLive: 0, bufStolen: 0,
  remote: 0, rejRemote: 0, ooo: 0, stale: 0, dup: 0, sent: 0, errors: 0, lastErr: "" };
function err(e){ stats.errors++; stats.lastErr = String(e && e.message || e).slice(0, 160); }

/* ------------------------------------------------------------------ mods (skill-tree hook, up86 / m72t) */
// Anything may set slDash.mod = { speed, stam, iframes, window, maxStage } or slDash.modFn = p => ({...}).
// Values are clamped, so a bad mod can never break the caps.
function mods(p){
  let m = API.mod || {};
  if(typeof API.modFn === "function"){ try { const r = API.modFn(p); if(r && typeof r === "object") m = Object.assign({}, m, r); } catch (e) { err(e); } }
  return {
    speed: cl(Number(m.speed) || 1, 0.6, 1.25),
    stam: cl(Number(m.stam) || 1, 0.5, 1.5),
    iframes: cl(Number(m.iframes) || 0, 0, 0.05),
    window: cl(Number(m.window) || 0, 0, 0.15),
    maxStage: cl(Math.round(Number(m.maxStage) || CFG.maxStages), 1, CFG.maxStages),
    recov: cl(Number(m.recov) || 1, 0.6, 1),
  };
}

/* ------------------------------------------------------------------ quality */
export function quality(){
  const st = settings(), q = st.quality;
  if(q === "low") return 0.35; if(q === "medium") return 0.65; if(q === "high") return 1;
  let v = 1; const g = API.game;
  if(g && g.quality === "low") v = 0.5; else if(g && g.quality === "medium") v = 0.75;
  const pf = W.__slPerf; if(pf && pf.fps && pf.fps < 38) v = Math.min(v, 0.5);
  return v;
}
const caps = q => ({ local: Math.max(2, Math.round(CFG.capLocal * q)), remote: Math.max(1, Math.round(CFG.capRemote * q)), all: Math.max(4, Math.round(CFG.capAll * q)) });
const ghostN = (s, q) => { const n = CFG.ghosts[s - 1]; return n ? Math.max(1, Math.round(n * Math.max(0.5, q))) : 0; };

/* ------------------------------------------------------------------ chakra colour */
export function localColour(){
  try {
    const U = W.__ux75;
    if(U && typeof U.colourOf === "function"){
      const id = (U.CK && typeof U.CK.ck === "string") ? U.CK.ck : (W.SL && W.SL.profile && W.SL.profile.ux75 && W.SL.profile.ux75.ck) || "";
      const c = U.colourOf(id); const a = c && hex6(c.c1), b = c && hex6(c.c2);
      if(a) return { c1: a, c2: b || a };
    }
  } catch (e) {}
  return { c1: DEF_C1, c2: DEF_C2 };
}
export function remoteColour(rem){
  const v = rem && rem.vx;
  const s = v && typeof v.dkc === "string" ? v.dkc : v && typeof v.uxc === "string" ? v.uxc : null;
  if(s && /^[0-9a-f]{6}\.[0-9a-f]{6}$/i.test(s)){ const [a, b] = s.toLowerCase().split("."); return { c1: a, c2: b }; }
  return { c1: DEF_C1, c2: DEF_C2 };
}
const rgb = h => [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255];
const hexNum = h => parseInt(h, 16);

/* ------------------------------------------------------------------ dash event codec (24 chars, rides mpx's ckev lane) */
export const TM = 46656;   // 36^3 ms clock wrap (~46.7 s); ordering uses modular difference
export const ID_RE = /^ds:([1-5])([0-9a-z]{3})\.(-?[0-9a-z]{1,4})\.(-?[0-9a-z]{1,4})\.([0-9a-z]{1,2})\.([0-9a-z]{3})$/;
const KINDS = ["F", "B", "L", "R"];
export function encode(ev){
  const a = ((Math.round(ev.a) % 360) + 360) % 360, ak = a * 4 + (KINDS.indexOf(ev.k) & 3);
  const xs = cl(Math.round(ev.x * 10), -46000, 46000), zs = cl(Math.round(ev.z * 10), -46000, 46000);
  const d = cl(Math.round(ev.d * 10), 0, 1295), t = ((Math.round(ev.t) % TM) + TM) % TM;
  return "ds:" + ev.s + ak.toString(36).padStart(3, "0") + "." + xs.toString(36) + "." + zs.toString(36) + "." + d.toString(36) + "." + t.toString(36).padStart(3, "0");
}
export function decode(id){
  if(typeof id !== "string" || id.length > 24) return null;
  const m = ID_RE.exec(id); if(!m) return null;
  const s = +m[1], ak = parseInt(m[2], 36), a = ak >> 2, k = KINDS[ak & 3];
  const x = parseInt(m[3], 36) / 10, z = parseInt(m[4], 36) / 10, d = parseInt(m[5], 36) / 10, t = parseInt(m[6], 36);
  if(!(a < 360) || !Number.isFinite(x) || !Number.isFinite(z) || Math.abs(x) > 4600 || Math.abs(z) > 4600 || t >= TM) return null;
  if(d > maxDist(s) * 1.05 + 0.2) return null;
  return { s, a, k, x, z, d, t };
}
export const modDiff = (a, b) => ((a - b) % TM + TM * 1.5) % TM - TM / 2;

/* ================================================================== local gameplay */
function sd(p){ return p._sd || (p._sd = { act: false, stage: 0, t0: 0, dur: 0, peak: 0, dx: 0, dz: 1, kind: "B", face: null,
  lastStage: 0, lastEnd: -99, broken: false, bufT: -99, clock: 0, ifUntil: -99, sx: 0, sz: 0, moved: 0, seq: 0,
  hp: -1, gi: 0, gn: 0, trailT: 0, wallN: 0, maxV: 0 }); }

function gbLocked(p){ try { const B = p.__bk || p._bk; if(B && B.gbUntil && B.gbUntil > nowS()) return true; } catch (e) {} return false; }
const NO_START = new Set(["heavy", "cast", "throw", "stunned", "dead"]);
const BREAKS = new Set(["light1", "light2", "light3", "heavy", "cast", "throw", "hurt", "stunned", "dead", "block"]);

export function on(p){
  if(!API.enabled || W.__slDashOff) return false;
  if(!p || !p.pos || !p.knock) return false;
  return true;
}

// called every frame from the player's update in place of the old dodge-start expression
// o = pressed, s = class stats, l = stick magnitude, u/c = camera-relative direction (unit), e = dt, V = game sfx
export function input(p, o, s, l, u, c, e, V){
  const S = sd(p); if(e > 0 && e < 1) S.clock += e; const now = S.clock;
  const knocked = Math.hypot(p.knock.x, p.knock.z) > CFG.knockCut;
  const stunned = p.state === "stunned" || p.stunT > 0 || gbLocked(p);
  if(S.hp < 0) S.hp = p.hp;
  const hit = p.hp < S.hp - 0.01; S.hp = p.hp;
  if(S.act && (p.dead || stunned || knocked || hit || p.state !== "dodge" || p.dashT > 0)) interrupt(p, S, p.dashT > 0 ? "jutsu" : p.dead ? "dead" : stunned ? "stun" : knocked ? "knock" : hit ? "hit" : "state");
  if(!S.act){
    p._sdV = 0;
    if(BREAKS.has(p.state) && S.lastStage) { S.broken = true; }
    if(S.lastStage && now - S.lastEnd > Math.max(CFG.chainReset, S.lastStage >= mods(p).maxStage ? CFG.fullRecovery * mods(p).recov : 0)) { S.lastStage = 0; S.broken = false; }
  }
  if(o && o.dodge) S.bufT = now;
  if(now - S.bufT <= CFG.buffer + 0.034 && !S.act){
    if(tryStart(p, S, s || {}, l, u, c, V, knocked, stunned)) S.bufT = -99;
  }
  return 0;
}

function tryStart(p, S, s, l, u, c, V, knocked, stunned){
  if(p.dead || stunned || knocked || p.__czLock) return false;
  if(p.dashT > 0) return false;                         // a jutsu dash owns the body
  const st = String(p.state || "idle");
  if(NO_START.has(st)) return false;
  const M = mods(p), now = S.clock, since = now - S.lastEnd;
  let stage = 1;
  if(S.lastStage >= M.maxStage){ if(since < CFG.fullRecovery * M.recov) return false; }
  else if(S.lastStage >= 1 && !S.broken){
    if(since <= CFG.chainWindow + M.window) stage = S.lastStage + 1;   // later than the window: a fresh stage 1
  }
  const base = s.dodgeCost ?? 20;
  const cost = stage === 1 ? base : Math.max(CFG.minCost, Math.round(base * CFG.chainCostMul)) * M.stam;
  if(!(p.stamina >= cost)) return false;
  start(p, S, stage, s, l, u, c, V, cost, M);
  return true;
}

function nearFoe(p){ try { const g = p.game; return !!(g && g.nearestEnemy && g.nearestEnemy(p.pos, 10)); } catch (e) { return false; } }

function start(p, S, stage, s, l, u, c, V, cost, M){
  const now = S.clock, D = DUR(stage);
  let dx, dz;
  if(l > 0.1 && Number.isFinite(u) && Number.isFinite(c)){ const m = Math.hypot(u, c) || 1; dx = u / m; dz = c / m; }
  else { dx = -Math.sin(p.yaw); dz = -Math.cos(p.yaw); }          // no input: consistent backward evasive dodge
  const lock = !!(W.SL && W.SL.input && W.SL.input.shiftLock) || p.blocking || nearFoe(p);
  // free roam: turn into the dash (smoothly, see move); locked on / blocking / no input: keep facing and side-step
  S.face = (l > 0.1 && !lock) ? Math.atan2(dx, dz) : null;
  const fy = S.face != null ? S.face : p.yaw, sy = Math.sin(fy), cy = Math.cos(fy);
  const fw = dx * sy + dz * cy, lat = dx * cy - dz * sy;
  S.kind = Math.abs(fw) >= Math.abs(lat) ? (fw >= 0 ? "F" : "B") : (lat > 0 ? "L" : "R");
  S.peak = Math.min(CFG.maxSpeed, CFG.peak[stage - 1] * cl(Number(s.dashMul) || 1, 0.5, 1.3) * M.speed);
  S.dx = dx; S.dz = dz; S.stage = stage; S.t0 = now; S.dur = D; S.act = true; S.broken = false;
  S.sx = p.pos.x; S.sz = p.pos.z; S.moved = 0; S.gi = 0; S.gn = ghostN(stage, quality()); S.trailT = 0; S.wallN = 0; S.seq++;
  if(stage > 1) stats.chained++;
  stats.dashes++; stats.maxStage = Math.max(stats.maxStage, stage);
  // state: "dodge" for the whole chain (the original dodge-end check waits for _sdEnd, see game.js hook)
  if(p.state !== "dodge"){ p.setState ? p.setState("dodge") : (p.state = "dodge"); }
  p.t = 0; p.hitDone = false; p._sdEnd = D + CFG.rec[stage - 1];
  p.stamina -= cost;
  // i-frames: per dash, from its start only. Our own leftover i-frames are cut so a chain is never continuously invulnerable.
  const own = Math.max(0, S.ifUntil - now), other = p.invulnT > own + 1e-3 ? p.invulnT : 0;
  let iv = stage === 1 && CFG.stage1Iframes ? Math.max(CFG.iframes[0], Math.min(0.5, Number(s.dodgeIframes) || 0)) : CFG.iframes[stage - 1];
  iv += M.iframes;   // up114: the skill tree bonus on every dash of a chain, the 5th too
  p.invulnT = Math.max(other, iv); S.ifUntil = now + iv; S.iv = iv;
  try { const T = T3(); if(T && T.Vector3){ p.dashDir = p.dashDir && p.dashDir.set ? p.dashDir.set(dx, 0, dz) : new T.Vector3(dx, 0, dz); } else p.dashDir = { x: dx, y: 0, z: dz }; } catch (e) {}
  try { V && V.dodge && V.dodge(); } catch (e) {}
  try { const fx = p.game && p.game.fx; if(fx && fx.dust && stage <= 2){ const T = T3(); fx.dust(T ? new T.Vector3(p.pos.x, p.pos.y + 0.2, p.pos.z) : { x: p.pos.x, y: p.pos.y + 0.2, z: p.pos.z }); } } catch (e) {}
  // animation + feedback + network
  const r = p.model && p.model.root;
  if(r) setPose(r, { stage, kind: S.kind, t0: nowS(), dur: D, rec: CFG.rec[stage - 1], local: true, seq: S.seq });
  FB.kick(stage, dx, dz, p);
  emit(p, S);
  if(API.onDash) try { API.onDash({ stage, kind: S.kind, dx, dz, iv, cost }); } catch (e) {}
}

function interrupt(p, S, why){
  S.act = false; S.lastStage = 0; S.broken = true; S.lastEnd = S.clock; p._sdV = 0; p._sdEnd = 0;
  if(S.ifUntil > S.clock){ const own = S.ifUntil - S.clock; if(p.invulnT <= own + 1e-3) p.invulnT = 0; S.ifUntil = S.clock; }
  stats.interrupted++; S.why = why;
  const r = p.model && p.model.root, rec = r && POSE.get(r); if(rec) rec.cut = nowS();
}

function finish(p, S, el){
  S.act = false; S.lastStage = S.stage; S.lastEnd = S.clock; p._sdV = 0;
  p._sdEnd = Math.max(0.05, el) + CFG.rec[S.stage - 1];
  const r = p.model && p.model.root, rec = r && POSE.get(r); if(rec && el < rec.dur - 1e-3) rec.dur = Math.max(0.05, el);
}

const ZERO = [0, 0];
// called from the player's update in place of the old dashT block; moves the body itself in substeps
export function move(p, e){
  const S = p._sd; if(!S || !S.act) return ZERO;
  if(!(e > 0)) return ZERO;
  const el = S.clock - S.t0, u0 = cl((el - e) / S.dur, 0, 1), u1 = cl(el / S.dur, 0, 1);
  const slow = p.celSlowT > 0 ? 0.45 : 1;
  let dist = S.peak * S.dur * (cum(u1) - cum(u0)) * slow;
  const vmax = CFG.maxSpeed * e;  if(dist > vmax) dist = vmax;          // never above the hard cap, whatever dt does
  const n = Math.max(1, Math.ceil(dist / CFG.substep)), st = dist / n, push = K() && K().push;
  let moved = 0, blocked = false;
  for(let i = 0; i < n; i++){
    const ox = p.pos.x, oz = p.pos.z;
    p.pos.x += S.dx * st; p.pos.z += S.dz * st;
    if(push) try { push(p.pos, p.colR || p.radius || 0.45); } catch (x) {}
    else if(API.push) API.push(p.pos, p.colR || p.radius || 0.45);
    const a = (p.pos.x - ox) * S.dx + (p.pos.z - oz) * S.dz;           // progress along the dash
    moved += Math.max(0, a);
    if(a < st * 0.3){ if(++S.wallN >= 2){ blocked = true; break; } } else S.wallN = 0;
  }
  S.moved += moved;
  const v = moved / e; p._sdV = v; if(v > S.maxV) S.maxV = v;
  if(S.face != null){ const d = wrapA(S.face - p.yaw); p.yaw += d * Math.min(1, e * 22); }
  if(blocked){ stats.wall++; finish(p, S, el); }
  else if(el >= S.dur - 1e-6) finish(p, S, el);
  return ZERO;
}

/* ------------------------------------------------------------------ network (one compact event per dash) */
function emit(p, S){
  try {
    const k = K(), B = k && k.B; if(!B || !B.emit) return;
    const id = encode({ s: S.stage, a: (Math.atan2(S.dx, S.dz) * 180 / Math.PI + 360) % 360, k: S.kind, x: S.sx, z: S.sz,
      d: S.peak * S.dur * AVG, t: Math.round(nowMs()) });
    B.emit("ckev", { k: "ck", id }); stats.sent++; API.lastSent = id;
  } catch (e) { err(e); }
}

/* ================================================================== remote dashers */
const PEERS = new WeakSet();             // model roots of remotes that run up87 (they send vx.dkc)
const RREC = [];                         // active remote playbacks
export function remote(rem, id){
  const ev = decode(id); if(!ev || !rem){ stats.rejRemote++; return false; }
  const R = rem._sdR || (rem._sdR = { lastT: -1, lastS: 0, off: null, seen: [], at: 0 });
  if(R.seen.includes(id)){ stats.dup++; return false; }
  R.seen.push(id); if(R.seen.length > 8) R.seen.shift();
  if(R.lastT >= 0 && modDiff(ev.t, R.lastT) <= 0){ stats.ooo++; return false; }   // older than one already played
  // lateness: offset between the sender clock and ours, tracked as the smallest seen (the fastest delivery)
  const recv = nowMs(), raw = recv - ev.t;
  if(R.off == null || modDiff(raw, R.off) < 0 || recv - R.at > 30000) R.off = ((raw % TM) + TM) % TM;
  const late = Math.max(0, modDiff(raw, R.off));
  R.lastT = ev.t; R.at = recv;
  if(late > CFG.staleMs){ stats.stale++; return false; }
  const root = rem.model && rem.model.root; if(root) PEERS.add(root);
  const a = ev.a * Math.PI / 180, dur = DUR(ev.s), t0 = nowS() - Math.min(late / 1000, dur * 0.5);
  // at most 2 playbacks per dasher (a newer stage replaces the oldest)
  let mine = 0; for(let i = RREC.length - 1; i >= 0; i--) if(RREC[i].rem === rem && ++mine >= 2) RREC.splice(i, 1);
  const col = remoteColour(rem);
  RREC.push({ rem, s: ev.s, sx: ev.x, sz: ev.z, dx: Math.sin(a), dz: Math.cos(a), d: ev.d, t0, dur, gi: 0, gn: ghostN(ev.s, quality() * 0.75), c: col, trailT: 0 });
  if(root) setPose(root, { stage: ev.s, kind: ev.k, t0, dur, rec: CFG.rec[ev.s - 1], local: false });
  R.iUntil = t0 + (ev.s === 1 ? 0.3 : CFG.iframes[ev.s - 1]);
  stats.remote++;
  return true;
}
// duel i-frames for a remote fighter: follows its real dash windows when it runs up87
export function remoteIF(rem, dflt){
  const R = rem && rem._sdR, root = rem && rem.model && rem.model.root;
  if(!R || !root || !PEERS.has(root)) return dflt;
  const left = (R.iUntil || 0) - nowS();
  if(left > 0) return Math.min(dflt, left);
  if(nowMs() - R.at > 600){ // state says dodge but no event yet: a short grace window only
    R.gr = R.gr || nowS(); return nowS() - R.gr < 0.3 ? dflt : 0;
  }
  R.gr = 0; return 0;
}

/* ================================================================== poses (anim.js integration) */
const POSE = new WeakMap(), LAST = new WeakMap();   // LAST: the pose + weight last blended in, per model (cross-fade source)
function setPose(root, rec){ const L = LAST.get(root); if(L && L.w > 0.01 && nowS() - L.at < 0.1){ rec.fromT = Object.assign({}, L.T); rec.fromW = L.w; } POSE.set(root, rec); }
const CH = ["bx", "by", "bz", "bpy", "trx", "try", "trz", "hdx", "hdy", "Lsx", "Lsz", "Lsy", "Lex", "Rsx", "Rsz", "Rsy", "Rex", "Llx", "Llz", "Lkx", "Rlx", "Rlz", "Rkx", "hry"];
const MIRROR = { bz: -1, by: -1, trz: -1, try: -1, hdy: -1, hry: -1 };
const SWAP = { Lsx: "Rsx", Lsz: "Rsz", Lsy: "Rsy", Lex: "Rex", Llx: "Rlx", Llz: "Rlz", Lkx: "Rkx" };
const NEG_SWAP = new Set(["Lsz", "Lsy", "Llz", "Rsz", "Rsy", "Rlz"]);
function mk(o){ const r = {}; for(const c of CH) r[c] = o[c] || 0; return r; }
function mirror(P){ const r = {}; for(const c of CH) r[c] = 0;
  for(const c of CH){ let v = P[c]; if(MIRROR[c]) v = -v;
    let t = c; if(SWAP[c]) t = SWAP[c]; else for(const k in SWAP) if(SWAP[k] === c) t = k;
    if(NEG_SWAP.has(c)) v = -v; r[t] = v; }
  return r; }
// a = aggression 0..1 (stage 1..5)
function travel(kind, a){
  if(kind === "F") return mk({ bx: 0.28 + 0.42 * a, trx: 0.16 + 0.26 * a, bpy: -0.08 - 0.18 * a, hdx: -0.22 - 0.3 * a,
    Lsx: 0.7 + 0.7 * a, Rsx: 0.7 + 0.7 * a, Lsz: -0.18 - 0.1 * a, Rsz: 0.18 + 0.1 * a, Lex: -0.3, Rex: -0.3,
    Llx: -0.8 - 0.2 * a, Lkx: 0.9 + 0.3 * a, Rlx: 0.45 + 0.2 * a, Rkx: 0.5 + 0.3 * a });
  if(kind === "B") return mk({ bx: -0.2 - 0.14 * a, trx: -0.1 - 0.06 * a, bpy: -0.18 - 0.14 * a, hdx: 0.16 + 0.06 * a,
    Lsx: -0.95, Lsz: 0.25, Lex: -1.2, Rsx: -0.8, Rsz: -0.25, Rex: -1.3, Llx: -0.55 - 0.15 * a, Lkx: 1.0 + 0.2 * a, Rlx: -0.2, Rkx: 0.9 + 0.2 * a });
  const L = mk({ bz: -(0.2 + 0.24 * a), by: 0.16, bx: 0.08 + 0.18 * a, bpy: -0.12 - 0.16 * a, trx: 0.08 + 0.12 * a, trz: -0.08 - 0.06 * a,
    try: -0.1, hdy: -0.14, hdx: -0.04, Llz: -0.45 - 0.15 * a, Lkx: 0.35 + 0.2 * a, Llx: -0.25, Rlz: 0.25 + 0.1 * a, Rkx: 0.15 + 0.15 * a, Rlx: 0.1,
    Lsz: -0.7 - 0.2 * a, Lsx: -0.3, Lex: -0.4, Rsx: -1.1, Rsz: -0.35, Rex: -1.3 });
  return kind === "L" ? L : mirror(L);
}
function launch(kind, a){ const T = travel(kind, a), r = Object.assign({}, T); r.bpy = T.bpy - 0.1; r.Lkx = T.Lkx + 0.3; r.Rkx = T.Rkx + 0.3; r.bx = T.bx * 0.6; return r; }
const RECOVER = mk({ bx: 0.1, trx: 0.08, bpy: -0.1, Lsx: -0.7, Lsz: 0.1, Lex: -1.0, Rsx: -0.6, Rsz: -0.1, Rex: -1.1, Llx: -0.25, Lkx: 0.45, Rlx: 0.2, Rkx: 0.5, Llz: -0.08, Rlz: 0.08 });
const POSE_CACHE = new Map();
function poseSet(kind, stage){ const k = kind + stage; let P = POSE_CACHE.get(k); if(!P){ const a = (stage - 1) / 4; P = { L: launch(kind, a), T: travel(kind, a), a }; POSE_CACHE.set(k, P); } return P; }
const TGT = {};
export function targetPose(kind, stage, u, el, out){
  const P = poseSet(kind, stage), o = out || TGT;
  const k1 = sm(0, 0.18, u), k2 = sm(0.72, 1, u);
  for(const c of CH){ const l = P.L[c], t = P.T[c], r = RECOVER[c]; o[c] = u < 0.18 ? l + (t - l) * k1 : t + (r - t) * k2; }
  // footwork: forward = sprint strides (low sprint from stage 4), sides = skip steps, back = tucked hop
  const a = P.a, f = 12 + 8 * a, ph = el * f * Math.PI, w = (1 - k2) * (u > 0.1 ? 1 : u * 10);
  if(kind === "F"){ const sn = Math.sin(ph); o.Llx += 0.55 * sn * w; o.Rlx -= 0.55 * sn * w; o.Lkx += 0.35 * Math.max(0, sn) * w; o.Rkx += 0.35 * Math.max(0, -sn) * w;
    if(stage >= 4){ o.Lsx += 0.35 * w; o.Rsx += 0.35 * w; o.Lex = -0.15; o.Rex = -0.15; } }
  else if(kind === "L" || kind === "R"){ const sn = Math.sin(ph * 0.8), sg = kind === "L" ? 1 : -1; o.Llz -= 0.18 * sn * w * sg; o.Rlz -= 0.18 * sn * w * sg; o.bpy += 0.03 * Math.abs(sn) * w; }
  else { o.bpy += 0.06 * Math.sin(Math.min(1, u) * Math.PI) * w; }
  return o;
}
function poseRec(root, st){
  const r = POSE.get(root); if(!r) return null;
  const now = nowS(), el = now - r.t0;
  if(el > r.dur + r.rec + 0.25){ POSE.delete(root); return null; }
  return r;
}
// anim.js pickMove("dodge") hook: while an up87 dash plays, the old roll/flip move is not started
export function pick(S, ent){
  try {
    const root = S && S.root; if(!root || !API.enabled) return undefined;
    const r = poseRec(root); if(!r) return undefined;
    if(S.a && !S.aOut){ S.aOut = true; S.aOutT = 0; S.aWexit = S.aW; S.aRec = 0.08; }
    return null;
  } catch (e) { err(e); return undefined; }
}
// anim.js step() hook, after the base layers: blend the dash pose in (the animator's inertial blend smooths it)
const ANGC = { bx: 1, by: 1 };
export function poseLayer(S, out, dt, st, ent, C){
  try {
    const root = S && S.root; if(!root || !C || !API.enabled) return;
    const r = poseRec(root); if(!r) return;
    const now = nowS(); let el = now - r.t0; if(el < 0) return;
    let dur = r.dur;
    if(r.cut){ dur = Math.min(dur, Math.max(0.01, r.cut - r.t0)); }
    if(ent && ent.state !== "dodge" && !r.cut) r.cut = now;
    const wIn = sm(0, 0.04, el), wOut = el < dur ? 1 : 1 - sm(0, r.cut ? 0.08 : r.rec, el - dur);
    let w = wIn * wOut;
    const T = targetPose(r.kind, r.stage, Math.min(1, el / dur), el);
    if(r.fromT){ const k = sm(0, 0.09, el); if(k >= 1) r.fromT = null; else { for(const c of CH) T[c] = r.fromT[c] + (T[c] - r.fromT[c]) * k; w = Math.max(w, r.fromW * (1 - k) + w * k); } }   // chained stage: cross-fade from the last pose, no pop
    let L = LAST.get(root); if(!L){ L = { T: {}, w: 0, at: 0 }; LAST.set(root, L); } Object.assign(L.T, T); L.w = w; L.at = now;
    if(w <= 0) return;
    for(const c of CH){ const i = C[c]; if(i == null) continue; const v = out[i];
      out[i] = ANGC[c] ? v + wrapA(T[c] - v) * w : v + (T[c] - v) * w; }
    if(C.pvh != null) out[C.pvh] *= 1 - w;     // no spin pivot during the dash
  } catch (e) { err(e); }
}

/* ================================================================== afterimages */
class PoseBuf {
  constructor(T, cap){ this.T = T; this.cap = 0; this.n = 0; this.refs = 0; this.use = 0; this.alloc(cap); }
  alloc(cap){ const T = this.T; if(this.geo) this.geo.dispose();
    this.cap = cap; this.pos = new Float32Array(cap * 3); this.col = new Float32Array(cap * 3);
    this.geo = new T.BufferGeometry(); this.pa = new T.BufferAttribute(this.pos, 3); this.ca = new T.BufferAttribute(this.col, 3);
    this.geo.setAttribute("position", this.pa); this.geo.setAttribute("color", this.ca); this.geo.setDrawRange(0, 0); }
  dispose(){ if(this.geo) this.geo.dispose(); this.geo = null; }
}
const POOL = { slots: [], bufs: [], T: null, scene: null, mat: new Map() };
const _m = {}, MAXV = 60000;
function ensureT(){ const T = T3(); if(!T) return null; if(POOL.T !== T){ POOL.T = T; _m.inv = new T.Matrix4(); _m.rel = new T.Matrix4(); _m.nrm = []; _m.v = new T.Vector3(); _m.n = new T.Vector3(); _m.cp = new T.Vector3(); _m.root = new T.Matrix4(); } return T; }
function okMesh(o, root){
  if(!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh && !o.geometry || o.userData && (o.userData.slGhost || o.userData.noGhost)) return false;
  const g = o.geometry; if(!g || !g.attributes || !g.attributes.position) return false;
  const ms = Array.isArray(o.material) ? o.material[0] : o.material; if(!ms || ms.visible === false) return false;
  if(ms.side === 1) return false;                                  // back-face outline shells
  if(ms.transparent && (ms.opacity < 0.9 || ms.blending !== 1)) return false;  // auras, glows, flames
  if(ms.depthWrite === false) return false;
  for(let p = o; p && p !== root; p = p.parent) if(!p.visible) return false;
  return true;
}
// bake the character's current pose into buf (positions relative to the model root, colour from a fresnel rim term)
export function snapshot(buf, root, c1, c2, camPos){
  const T = POOL.T, inv = _m.inv; root.updateWorldMatrix(true, true); inv.copy(root.matrixWorld).invert();
  const A = rgb(c1), B = rgb(c2), cp = camPos || _m.cp.set(root.matrixWorld.elements[12], root.matrixWorld.elements[13] + 1.5, root.matrixWorld.elements[14] + 6);
  let n = 0;
  const list = []; root.traverse(o => { if(okMesh(o, root)) list.push(o); });
  let need = 0; for(const o of list){ const g = o.geometry; need += g.index ? g.index.count : g.attributes.position.count; }
  need = Math.min(need, MAXV); if(need > buf.cap){ buf.alloc(Math.min(MAXV, Math.ceil(need * 1.25))); }
  const pos = buf.pos, col = buf.col, v = _m.v, nv = _m.n;
  for(const o of list){
    const g = o.geometry, P = g.attributes.position, Nn = g.attributes.normal, I = g.index, cnt = I ? I.count : P.count;
    const me = o.matrixWorld.elements, rel = _m.rel.multiplyMatrices(inv, o.matrixWorld).elements;
    for(let k = 0; k < cnt && n < buf.cap; k++){
      const vi = I ? I.getX(k) : k; const x = P.getX(vi), y = P.getY(vi), z = P.getZ(vi);
      pos[n * 3] = rel[0] * x + rel[4] * y + rel[8] * z + rel[12];
      pos[n * 3 + 1] = rel[1] * x + rel[5] * y + rel[9] * z + rel[13];
      pos[n * 3 + 2] = rel[2] * x + rel[6] * y + rel[10] * z + rel[14];
      let rim = 0.5;
      if(Nn){ const nx = Nn.getX(vi), ny = Nn.getY(vi), nz = Nn.getZ(vi);
        let wx = me[0] * nx + me[4] * ny + me[8] * nz, wy = me[1] * nx + me[5] * ny + me[9] * nz, wz = me[2] * nx + me[6] * ny + me[10] * nz;
        const L = Math.hypot(wx, wy, wz) || 1; wx /= L; wy /= L; wz /= L;
        const px = me[0] * x + me[4] * y + me[8] * z + me[12], py = me[1] * x + me[5] * y + me[9] * z + me[13], pz = me[2] * x + me[6] * y + me[10] * z + me[14];
        let vx = cp.x - px, vy = cp.y - py, vz = cp.z - pz; const VL = Math.hypot(vx, vy, vz) || 1;
        rim = 1 - Math.abs((wx * vx + wy * vy + wz * vz) / VL); }
      const kk = Math.pow(rim, 1.2), it = 0.3 + 0.7 * kk;
      col[n * 3] = (B[0] * (1 - kk) + A[0] * kk) * it; col[n * 3 + 1] = (B[1] * (1 - kk) + A[1] * kk) * it; col[n * 3 + 2] = (B[2] * (1 - kk) + A[2] * kk) * it;
      n++;
    }
  }
  buf.n = n; buf.geo.setDrawRange(0, n); buf.pa.needsUpdate = true; buf.ca.needsUpdate = true;
  buf.geo.computeBoundingSphere && buf.geo.computeBoundingSphere();
  return n;
}
function getBuf(T){
  for(const b of POOL.bufs) if(b.refs === 0) return b;
  if(POOL.bufs.length < caps(quality()).all){ const b = new PoseBuf(T, 6000); POOL.bufs.push(b); return b; }
  let o = POOL.bufs[0]; for(const b of POOL.bufs) if(b.use < o.use) o = b;      // steal the oldest
  for(const s of POOL.slots) if(s.live && s.buf === o) freeSlot(s);
  stats.bufStolen++; o.owner = null; return o;
}
function getSlot(T, scene){
  const q = caps(quality());
  let live = 0; for(const s of POOL.slots) if(s.live) live++;
  let s = POOL.slots.find(x => !x.live);
  if(!s && POOL.slots.length < CFG.capAll){
    const mat = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: 2, toneMapped: false });
    const mesh = new T.Mesh(new T.BufferGeometry(), mat); mesh.matrixAutoUpdate = false; mesh.frustumCulled = false; mesh.renderOrder = 6;
    mesh.raycast = () => {}; mesh.userData.slGhost = 1; mesh.name = "slDashGhost"; mesh.visible = false;
    s = { mesh, mat, live: false, age: 0, life: 0, a0: 0, buf: null, owner: null, ph: mesh.geometry }; POOL.slots.push(s);
  }
  if(s && live >= q.all) s = null;
  if(!s){ let o = null; for(const x of POOL.slots) if(x.live && (!o || x.age / x.life > o.age / o.life)) o = x; if(o){ freeSlot(o); s = o; } }
  if(s && s.mesh.parent !== scene && scene) scene.add(s.mesh);
  return s;
}
function freeSlot(s){ if(!s.live) return; s.live = false; s.mesh.visible = false; s.mesh.geometry = s.ph; if(s.buf){ s.buf.refs--; s.buf = null; } s.owner = null; }
function ownerCount(owner){ let n = 0; for(const s of POOL.slots) if(s.live && s.owner === owner) n++; return n; }
// spawn one afterimage of `root` (current pose), placed at world (x, y, z) keeping root's rotation
export function ghost(owner, root, x, y, z, stage, col, fresh, isLocal){
  const T = ensureT(), g = API.game, scene = (g && g.scene) || API.scene; if(!T || !root || !scene) return null;
  const cap = isLocal ? caps(quality()).local : caps(quality()).remote;
  if(ownerCount(owner) >= cap){ let o = null; for(const s of POOL.slots) if(s.live && s.owner === owner && (!o || s.age / s.life > o.age / o.life)) o = s; if(o) freeSlot(o); }
  const s = getSlot(T, scene); if(!s) return null;
  // reuse the owner's last snapshot buffer for ghosts of the same dash half, else take a new one
  let buf = !fresh && owner._sdBuf && owner._sdBuf.owner === owner && owner._sdBuf.geo ? owner._sdBuf : null;
  if(!buf){ buf = getBuf(T); buf.owner = owner; const cam = g && g.camera; snapshot(buf, root, col.c1, col.c2, cam && cam.position); owner._sdBuf = buf; }
  buf.refs++; buf.use = nowMs();
  s.buf = buf; s.mesh.geometry = buf.geo; s.owner = owner; s.live = true; s.age = 0;
  s.life = CFG.ghostLife[stage - 1] || 0.3; s.a0 = CFG.ghostAlpha[stage - 1] || 0.5;
  const M = s.mesh.matrix; M.copy(root.matrixWorld); M.elements[12] = x; M.elements[13] = y; M.elements[14] = z;
  s.mesh.matrixWorldNeedsUpdate = true; s.mat.opacity = s.a0; s.mesh.visible = true;
  stats.ghosts++;
  return s;
}
function updGhosts(dt){
  let live = 0;
  for(const s of POOL.slots){ if(!s.live) continue; s.age += dt; const f = s.age / s.life; if(f >= 1){ freeSlot(s); continue; }
    s.mat.opacity = s.a0 * (1 - f) * (1 - f); live++; }
  stats.ghostsLive = live;
}

/* ------------------------------------------------------------------ world motion streaks */
const STK = { list: [], geo: null };
function streak(x, y, z, dx, dz, len, c1){
  const T = ensureT(), g = API.game, scene = g && g.scene; if(!T || !scene) return;
  let s = STK.list.find(o => !o.live);
  if(!s){ if(STK.list.length >= 16) return; if(!STK.geo) STK.geo = new T.BoxGeometry(1, 1, 1);
    const m = new T.Mesh(STK.geo, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: 2 }));
    m.raycast = () => {}; m.userData.slGhost = 1; m.frustumCulled = false; s = { m, live: false, age: 0 }; STK.list.push(s); }
  if(s.m.parent !== scene) scene.add(s.m);
  s.live = true; s.age = 0; s.m.visible = true; s.m.material.color.setHex(hexNum(c1)); s.m.material.opacity = 0.55;
  s.m.position.set(x, y, z); s.m.rotation.set(0, Math.atan2(dx, dz), 0); s.m.scale.set(0.035, 0.035, len);
}
function updStreaks(dt){ for(const s of STK.list){ if(!s.live) continue; s.age += dt; const f = s.age / 0.18; if(f >= 1){ s.live = false; s.m.visible = false; continue; } s.m.material.opacity = 0.55 * (1 - f); s.m.scale.z *= 1 + dt * 2; } }

/* ------------------------------------------------------------------ camera feedback */
const FB = { t: 9, stage: 0, fovSet: null, fovBase: 60, el: null, op: 0,
  kick(stage, dx, dz, p){
    this.t = 0; this.stage = stage;
    const cs = this.cs(); if(cs <= 0) return;
    const g = API.game, cam = g && g.cam;
    if(cam && cam.smoothT && CFG.nudge[stage - 1]){ const n = CFG.nudge[stage - 1] * cs; cam.smoothT.x -= dx * n; cam.smoothT.z -= dz * n; }  // the camera lags behind the dash, then catches up on its own
    if(CFG.shake[stage - 1] && g && typeof g.shake === "function") try { g.shake(CFG.shake[stage - 1]); } catch (e) {}   // game.shake applies camShake itself
    if(this.el) this.el.style.transform = "rotate(" + ((Math.random() * 10) | 0) + "deg) scale(1.15)";
  },
  cs(){ const st = settings(); let v = st.camShake; v = v == null ? 1 : Number(v); if(!Number.isFinite(v)) v = 1;
    if(st.reduceMotion || st.reducedMotion || this.rm()) v *= 0.5; return cl(v, 0, 1); },
  rm(){ if(this._rm == null){ try { this._rm = !!(W.matchMedia && W.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { this._rm = false; } } return this._rm; },
  tick(dt){
    this.t += dt; const g = API.game, cam = g && g.camera, cs = this.cs(), s = this.stage;
    const env = this.t < 0.06 ? this.t / 0.06 : Math.exp(-(this.t - 0.06) / 0.18);
    const busy = !!(W.SL && (W.SL.cineActive || W.SL.introActive));
    let df = busy || !s ? 0 : (CFG.fov[s - 1] || 0) * env * cs; if(Math.abs(df) < 0.01) df = 0;
    if(cam && typeof cam.fov === "number"){
      if(this.fovSet != null && Math.abs(cam.fov - this.fovSet) > 1e-4) this.fovSet = null;        // someone else set the FOV: adopt it as the new base
      if(this.fovSet == null) this.fovBase = cam.fov;
      const up = () => { cam.updateProjectionMatrix && cam.updateProjectionMatrix(); };
      if(df !== 0){ const want = this.fovBase + df; if(Math.abs(cam.fov - want) > 1e-4){ cam.fov = want; up(); } this.fovSet = cam.fov; }
      else if(this.fovSet != null){ cam.fov = this.fovBase; up(); this.fovSet = null; }
    }
    const op = busy || !s ? 0 : (CFG.streak[s - 1] || 0) * env * cs;
    if(Math.abs(op - this.op) > 0.01 || (op === 0 && this.op !== 0)){ this.op = op; const el = this.overlay(); if(el) el.style.opacity = op.toFixed(3); }
  },
  overlay(){
    if(this.el || !W.document || !W.document.body || !W.document.createElement) return this.el;
    try { const d = W.document.createElement("div"); d.id = "slDashStreak";
      d.style.cssText = "position:fixed;inset:-10%;pointer-events:none;z-index:3;opacity:0;mix-blend-mode:screen;transition:none;" +
        "background:repeating-conic-gradient(from 0deg at 50% 50%,rgba(255,255,255,0) 0deg 5deg,rgba(190,225,255,.55) 5.4deg 6deg);" +
        "-webkit-mask:radial-gradient(circle at 50% 50%,transparent 36%,#000 78%);mask:radial-gradient(circle at 50% 50%,transparent 36%,#000 78%)";
      W.document.body.appendChild(d); this.el = d; } catch (e) {}
    return this.el;
  },
};

/* ================================================================== per-frame tick (from game.js, before mp.update) */
let hookT = 9, hookG = null;
export function tick(game, dt){
  try {
    if(!API.enabled || W.__slDashOff) return;
    API.game = game; if(!(dt > 0)) dt = 0; if(dt > 0.25) dt = 0.25;
    if((hookT += dt) > 1 || game !== hookG){ hookT = 0; hookG = game; hooks(game); }
    const now = nowS(), q = quality(), p = game && game.player;
    if(p && p._sd){
      const S = p._sd;
      if(S.act) localFx(p, S, localColour(), q, dt);
    }
    for(let i = RREC.length - 1; i >= 0; i--) if(!remoteFx(RREC[i], q, dt, now)) RREC.splice(i, 1);
    updGhosts(dt); updStreaks(dt); FB.tick(dt);
  } catch (e) { err(e); }
}
function localFx(p, S, col, q, dt){
  if(!S.act) return;
  const el = S.clock - S.t0, u = cl(el / S.dur, 0, 1), root = p.model && p.model.root, st = S.stage;
  // afterimages: spread over the dash, from where the body was
  while(S.gi < S.gn && u >= (S.gi + 0.5) / S.gn){      // spread over the dash, each one a fresh snapshot of the pose at that moment
    if(root) ghost(p, root, root.position.x, root.position.y, root.position.z, st, col, true, true);
    S.gi++;
  }
  const fx = p.game && p.game.fx;
  if(fx && fx.emit && (S.trailT -= dt) <= 0){ S.trailT = 0.05;
    const n = Math.max(1, Math.round(CFG.trail[st - 1] * q)), T = T3();
    try { fx.emit(T ? new T.Vector3(p.pos.x, p.pos.y + 0.9, p.pos.z) : p.pos, { n, color: hexNum(col.c1), color2: hexNum(col.c2), speed: 1.2 + 0.3 * st, up: 0.5, life: 0.3 + 0.04 * st, size: 0.3 + 0.05 * st, gravity: 0, drag: 3 }); } catch (e) {}
  }
  const ns = q >= 0.5 ? CFG.worldStreaks[st - 1] : 0;
  for(let i = 0; i < ns; i++){ const ox = (Math.random() - 0.5) * 1.6, oy = 0.3 + Math.random() * 1.5;
    streak(p.pos.x + S.dz * ox - S.dx * 1.2, p.pos.y + oy, p.pos.z - S.dx * ox - S.dz * 1.2, S.dx, S.dz, 1.2 + 0.4 * st, col.c1); }
}
function remoteFx(R, q, dt, now){
  const el = now - R.t0, u = el / R.dur, rem = R.rem, root = rem && rem.model && rem.model.root;
  if(!root || !root.parent || u > 1.5) return false;
  if(u < 0) return true;
  while(R.gi < R.gn && Math.min(1, u) >= (R.gi + 0.5) / R.gn){
    const f = cum((R.gi + 0.5) / R.gn) / AVG, x = R.sx + R.dx * R.d * f, z = R.sz + R.dz * R.d * f;
    const y = rem.pos ? rem.pos.y : root.position.y;
    ghost(rem, root, x, y, z, R.s, R.c, R.gi % 2 === 0, false); R.gi++;   // remotes: a fresh snapshot every other one
  }
  const fx = API.game && API.game.fx;
  if(u <= 1 && fx && fx.emit && (R.trailT -= dt) <= 0){ R.trailT = 0.08; const T = T3();
    try { fx.emit(T ? new T.Vector3(root.position.x, root.position.y + 0.9, root.position.z) : root.position, { n: Math.max(1, Math.round(CFG.trail[R.s - 1] * q * 0.5)), color: hexNum(R.c.c1), speed: 1.5, up: 0.5, life: 0.35, size: 0.35, gravity: 0, drag: 3 }); } catch (e) {}
  }
  return true;
}

/* ------------------------------------------------------------------ runtime hooks (no mpx.js edits) */
function hooks(game){
  // 1. our chakra colour rides the existing vx block (relay forwards unknown vx keys); marks us as an up87 peer
  try { if(!(W.__slInjVx && W.__slInjVx.__up87)){ const prev = W.__slInjVx, f = function(s){ try { prev && prev(s); } catch (e) {} try { if(s){ const c = localColour(); s.dkc = c.c1 + "." + c.c2; } } catch (e) {} };
    if(prev) for(const k of Object.keys(prev)) if(k.startsWith("__")) f[k] = prev[k]; f.__up87 = 1; W.__slInjVx = f; } } catch (e) {}
  // 2. remote dash events: mpx calls game.ck.remoteEv(remote, ev) for every k:"ck" event
  try { const ck = game && game.ck; if(ck && typeof ck.remoteEv === "function" && !ck.remoteEv.__up87){ const o = ck.remoteEv, f = function(r, e){ if(e && typeof e.id === "string" && e.id.startsWith("ds:")){ try { remote(r, e.id); } catch (x) { err(x); } return; } return o.apply(this, arguments); };
    f.__up87 = 1; f.__inner = o; ck.remoteEv = f; } } catch (e) {}
  // 3. duel opponents: their dodge i-frames follow their real dash windows, not the whole "dodge" state of a chain
  try { const mp = game && game.mp; if(game && game.enemies && mp && mp.remotes) for(const f of game.enemies){ if(!f || !f.isDuel || f.__up87) continue;
    let rem = null; for(const r of mp.remotes.values()) if(r.model === f.model){ rem = r; break; } if(!rem) continue;
    const u = f.update; f.update = function(o){ const r = u.apply(this, arguments); try { if(this.state === "dodge" && this.invulnT > 0 && this.invulnT < 1) this.invulnT = remoteIF(rem, this.invulnT); } catch (e) {} return r; }; f.__up87 = 1; } } catch (e) {}
}

/* ------------------------------------------------------------------ cleanup */
export function dispose(){
  for(const s of POOL.slots){ freeSlot(s); if(s.mesh.parent) s.mesh.parent.remove(s.mesh); s.mat.dispose(); s.ph.dispose(); }
  for(const b of POOL.bufs) b.dispose();
  for(const s of STK.list){ if(s.m.parent) s.m.parent.remove(s.m); s.m.material.dispose(); }
  if(STK.geo) STK.geo.dispose();
  POOL.slots.length = 0; POOL.bufs.length = 0; STK.list.length = 0; STK.geo = null; RREC.length = 0;
  if(FB.el && FB.el.parentNode) FB.el.parentNode.removeChild(FB.el); FB.el = null;
}
export function pools(){ return { slots: POOL.slots.length, live: POOL.slots.filter(s => s.live).length, bufs: POOL.bufs.length, bufRefs: POOL.bufs.reduce((a, b) => a + b.refs, 0), streaks: STK.list.length, remotes: RREC.length,
  verts: POOL.bufs.reduce((a, b) => a + b.cap, 0) }; }
export function chainOf(p){ const S = p && p._sd; return S ? { act: S.act, stage: S.act ? S.stage : S.lastStage, lastEnd: S.lastEnd, clock: S.clock, broken: S.broken, moved: S.moved, maxV: S.maxV, kind: S.kind, iv: S.iv, why: S.why } : null; }

export const API = { VERSION, CFG, DUR, AVG, cum, prof, maxDist, enabled: true, mod: {}, modFn: null, onDash: null,
  on, input, move, tick, pick, poseLayer, targetPose, remote, remoteIF, encode, decode, modDiff, localColour, remoteColour, quality,
  ghost, snapshot, dispose, pools, chainOf, stats, game: null, THREE: null, push: null, lastSent: "" };
export function boot(){
  try { W.slDash = API; W.__slDashPick = pick; W.__slDashPose = poseLayer; } catch (e) {}
  return API;
}
if(!W.__slDashNoBoot) boot();
