// combat119.js (up119) - combat animation overhaul for Shinobi Legacy: Remastered. PRESENTATION ONLY.
// Swaps the hand-keyed fighting moves inside anim.js (v2 animator) for curves retargeted offline from
// Universal Animation Library 1 and 2 by Quaternius, CC0 (see combat119_data.js, made by up119/src/bake.mjs).
// It never touches the game state, damage, hit frames, cooldowns, dash distance/speed, input or the network:
// the game still decides WHAT happens and WHEN (state + state time); this only changes how the body moves.
// Each replaced move keeps the original's timing contract (nom, fix, strike, fin, rec, lower, body, hand, loop),
// so the strike pose still lands on the game's own hit frame and anim.js keeps doing the blending (fade-in,
// recovery tail, inertial blend, joint limits, NaN guard, priority of hit reactions over attacks).
// Off switches: window.__slCombat119 = false before load, localStorage slCombat119 = "0", or __slC119.off() live
// (restores anim.js's own moves at once). Remote players use the same moves (states already arrive over the
// existing channels), so nothing new is sent and the worker needs no change.
import { CLIPS, BAKE } from "./combat119_data.js?v=up119";

export const VERSION = "c119.1";
// mirrored copies the game asks for: dL1b is the left-hand jab of the second combo cycle; oA*L are the
// one-handed moves with the blade in the left hand (an injured / lost right arm).
const MIRRORS = { dL1b: "dL1", oA1L: "oA1", oA2L: "oA2" };
const SW = n => /^[LR][sel][xyz]$/.test(n) || /^[LR][lk][xz]$/.test(n) ? (n[0] === "L" ? "R" : "L") + n.slice(1) : n;
const NEG = /^(by|bz|hpx|hry|try|trz|hdy|Lsz|Lsy|Lez|Rsz|Rsy|Rez|Llz|Rlz)$/;      // same rule as anim.js mirror()

let A2 = null, ORIG = null, ACTIVE = false, TRIES = 0;
const BUILT = {}, info = { version: VERSION, bake: BAKE, replaced: [], skipped: [], errors: 0, lastErr: "" };

function flagOff(){
  try { if(globalThis.__slCombat119 === false) return true; } catch (e) {}
  try { return globalThis.localStorage && globalThis.localStorage.getItem("slCombat119") === "0"; } catch (e) { return false; }
}
// anim.js sample(): C1 Hermite, Catmull-Rom tangents, flat ends (used to read the original move at new key times)
function sampleOrig(mc, c, t, N){
  const ts = mc.ts, nk = mc.nk, V = mc.vals;
  if(nk === 1 || t <= ts[0]) return V[c];
  if(t >= ts[nk - 1]) return V[(nk - 1) * N + c];
  let k = 0; while(k < nk - 2 && t > ts[k + 1]) k++;
  const t0 = ts[k], t1 = ts[k + 1], h = t1 - t0, u = (t - t0) / h, u2 = u * u, u3 = u2 * u;
  const p0 = V[k * N + c], p1 = V[(k + 1) * N + c];
  const m0 = k > 0 ? (p1 - V[(k - 1) * N + c]) / (t1 - ts[k - 1]) * h : 0;
  const m1 = k + 2 < nk ? (V[(k + 2) * N + c] - p0) / (ts[k + 2] - t0) * h : 0;
  return (2 * u3 - 3 * u2 + 1) * p0 + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * p1 + (u3 - u2) * m1;
}
// one compiled move in anim.js's own shape: baked channels from the clip; channels the clip leaves out (or keeps
// on purpose, keepOrig) come from the original move sampled at the same times, so nothing goes missing
export function buildMove(name, clip, orig, CH){
  const N = CH.length, CI = {}; CH.forEach((n, i) => { CI[n] = i; });
  const ts = Float32Array.from(clip.t), nk = ts.length, vals = new Float32Array(nk * N), mask = new Uint8Array(N);
  if(!nk || clip.v.length !== nk) throw new Error("bad clip " + name);
  for(let k = 1; k < nk; k++) if(!(ts[k] > ts[k - 1])) throw new Error("time order " + name);
  const ch = clip.ch.split(",");
  ch.forEach((n, j) => { const c = CI[n]; if(c === undefined) throw new Error("channel " + n);
    mask[c] = 1; for(let k = 0; k < nk; k++){ const v = clip.v[k][j] / 1000; if(!Number.isFinite(v)) throw new Error("NaN " + name); vals[k * N + c] = v; } });
  for(let c = 0; c < N; c++){
    if(mask[c] || !orig.mask[c]) continue;
    mask[c] = 1; for(let k = 0; k < nk; k++) vals[k * N + c] = sampleOrig(orig, c, ts[k], N);
  }
  return { name, ts, vals, mask, nk, end: ts[nk - 1], fix: orig.fix, nom: orig.nom, lower: orig.lower, body: orig.body,
    fin: orig.fin, rec: orig.rec, hand: orig.hand, strike: orig.strike, loop: orig.loop, c119: clip.src };
}
export function mirrorMove(name, mc, orig, CH){
  const N = CH.length, CI = {}; CH.forEach((n, i) => { CI[n] = i; });
  const vals = new Float32Array(mc.vals.length), mask = new Uint8Array(N);
  for(let c = 0; c < N; c++){ if(!mc.mask[c]) continue; const n = CH[c], d = CI[SW(n)], s = NEG.test(n) ? -1 : 1; mask[d] = 1;
    for(let k = 0; k < mc.nk; k++) vals[k * N + d] = s * mc.vals[k * N + c]; }
  return Object.assign({}, mc, { name, vals, mask, ts: mc.ts.slice(), fix: orig.fix, nom: orig.nom, lower: orig.lower, body: orig.body,
    fin: orig.fin, rec: orig.rec, hand: orig.hand, strike: orig.strike, loop: orig.loop, c119: mc.c119 + " (mirrored)" });
}

function build(){
  const M = A2.MOVES, CH = A2.CHANNELS;
  ORIG = {}; for(const k in M) ORIG[k] = M[k];
  for(const k in CLIPS){
    if(!ORIG[k]){ info.skipped.push(k); continue; }
    try { BUILT[k] = buildMove(k, CLIPS[k], ORIG[k], CH); } catch (e) { info.errors++; info.lastErr = String(e && e.message || e); info.skipped.push(k); }
  }
  for(const k in MIRRORS){ const b = BUILT[MIRRORS[k]];
    if(b && ORIG[k]) try { BUILT[k] = mirrorMove(k, b, ORIG[k], CH); } catch (e) { info.errors++; info.lastErr = String(e && e.message || e); } }
}
export function on(){
  if(!A2 || !ORIG) return false;
  info.replaced = []; for(const k in BUILT){ A2.MOVES[k] = BUILT[k]; info.replaced.push(k); }
  ACTIVE = true; return true;
}
export function off(){ // anim.js picks moves by name at the start of each action, so this takes effect on the next one
  if(!A2 || !ORIG) return false;
  for(const k in BUILT) A2.MOVES[k] = ORIG[k];
  ACTIVE = false; return true;
}
function attach(api){
  if(!api || !api.MOVES || !api.CHANNELS || A2) return !!A2;
  A2 = api; build(); if(!flagOff()) on(); return true;
}
export const API = { version: VERSION, info, on, off, toggle(){ return ACTIVE ? (off(), false) : on(); },
  get active(){ return ACTIVE; }, get attached(){ return !!A2; }, moves: () => Object.keys(BUILT),
  clipOf: n => BUILT[n] ? BUILT[n].c119 : null, _attach: attach };
export function boot(){ try { globalThis.__slC119 = API; } catch (e) {} return API; }
// anim.js is imported lazily by game.js once the world loads: wait for it with a cheap poll (2 per second for the
// first 3 minutes, then every 5 s). Attaching always happens, so __slC119.on() works later even when the flag is off.
function poll(){
  if(attach(globalThis.__slA2)) return;
  TRIES++; setTimeout(poll, TRIES < 360 ? 500 : 5000);
}
boot(); poll();
