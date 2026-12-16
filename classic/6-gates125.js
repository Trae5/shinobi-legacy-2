/* gates125.js (up125) - THE EIGHT SINEW LOCKS: Taijutsu body-limit system for Shinobi Legacy: Remastered.
   Hidden by default. Nothing is drawn, fetched or patched until:
     - window.__slGates125 === true, or localStorage slGates125 = "1"   (testing switch, this device only)
   Force off on a device: window.__slGates125 = false or localStorage slGates125 = "0" (wins over everything).
   Server: POST <MP_URL>/mp/gates (up125 worker block, World.mpG125). The quest, trials, unlocks, exhaustion meter,
   recovery lockout and technique cooldowns are all decided server-side; this file shows them and asks. The record lives
   on the server; localStorage sl_g125_mirror only keeps the last server-signed view (sent back on hello so the server
   can restore it after a wipe of its own storage). The game save (profile) is never written. No epoch change.
   Combat: while a lock is open the player's combat136 weapon class becomes "g125_<n>" (registered in combat136's
   WEAPONS table; m189/combat136.js wOf() honours entity.__c136w), so swing speed, reach, knock, trail and hit FX come
   from combat136's own melee wraps, not the generic Unarmed class. The lock's damage goes through combat136's
   __c136mul hook (g125Stack caps every other bonus at +12%), so all damage still lands through game.js ot().
   Keys (desktop): Shift+G open the next lock, Shift+H close, Shift+T lock technique, Shift+J the Sinew Locks panel.
   Original names and designs only. */
import * as D from "./gates125_data.js?v=up125";
const { G125_SYSTEM: SYS, G125_GATES: GATES, G125_TECH: TECH, G125_QUEST: QUEST, G125_TRIALS: TRIALS } = D;
export const VERSION = "g125c.1";
const W = typeof window !== "undefined" ? window : globalThis;
const HAS_DOM = typeof document !== "undefined" && typeof W.addEventListener === "function";
export const stats = { posts: 0, bad: 0, hits: 0, techs: 0, patched: "", errors: 0, lastErr: "" };
const err = (e) => { stats.errors++; stats.lastErr = String(e && e.message || e); };
const nowS = () => (W.performance && performance.now ? performance.now() : Date.now()) / 1000;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ls = (k, v) => { try { if (v === undefined) return W.localStorage.getItem(k); if (v === null) W.localStorage.removeItem(k); else W.localStorage.setItem(k, v); } catch (e) {} return null; };

/* ---------------- switches */
export function forcedOff() { return W.__slGates125 === false || ls("slGates125") === "0"; }
export function switchOn() { return !forcedOff() && (W.__slGates125 === true || ls("slGates125") === "1"); }
export function visible() { return !forcedOff() && switchOn(); }

/* ---------------- game access */
function SL() { return W.SL || {}; }
function game() { const s = SL(); return s.game || W.__SL2game || null; }
function ctx() { try { const f = W.__SL2cctx; return typeof f === "function" ? f() || {} : {}; } catch (e) { return {}; } }
let CTX = null; const C = () => (CTX && CTX.MP_URL ? CTX : (CTX = ctx()));
const profile = () => SL().profile || (game() && game().profile) || null;
function toast(text, kind) { try { const b = C().bus; b && b.emit && b.emit("toast", { text, kind: kind || "good" }); } catch (e) {} }
const C136 = () => globalThis.__slC136 || null;
function c136On(P) { const A = C136(); return !!(A && P && P.__c136 && !(A.isOff && A.isOff()) && W.__slCombat136 !== false); }
const isRemote = (d) => !!(d && (d.isPlayer || d.remote || d.isRemote || d.netId || d.pvp));
function fwd(e) { try { if (e && typeof e.forward === "function") { const f = e.forward(); if (f && isFinite(f.x)) { const l = Math.hypot(f.x, f.z) || 1; return { x: f.x / l, z: f.z / l }; } } } catch (x) {}
  const y = e && (e.yaw != null ? e.yaw : e.mesh && e.mesh.rotation ? e.mesh.rotation.y : 0) || 0; return { x: Math.sin(y), z: Math.cos(y) }; }
const hex = (s) => parseInt(String(s).replace("#", ""), 16) || 0xffffff;
function vfx(key, x, y, z, size, tint, dur, rot) {
  try { const A = globalThis.__slVfx141; if (!A || (A.isOff && A.isOff()) || !A._t || !A._t.spawn) return null; return A._t.spawn(key, x, y, z, size || 1, rot || 0, Math.random() < .5, tint, dur || 1); } catch (e) { err(e); return null; }
}
/* equipped weapon as the server reads it: "fist" when bare-handed */
export function weaponName() {
  const p = profile(), id = p && p.equipment && p.equipment.weapon; if (!id) return "fist";
  const A = C136(); const c = A && A.weaponClass ? A.weaponClass(id) : String(id);
  return c === "default" ? "fist" : String(c).slice(0, 12);
}
/* transformations (sage, beast cloak, mode, mech...) do not mix with the locks */
export function transformed(p) {
  try { const g = game(); p = p || (g && g.player); if (!p) return false; const d = p.d || {};
    return !!(p.sage || p.sageMode || p.cloak || p.beastMode || p.transformed || d.sage || d.modeMul > 1 || (g && (g.kmode || g.mech || g.colossus))); } catch (e) { return false; }
}

/* ---------------- state (server view + local estimate) */
export const V = { rec: null, elig: null, at: 0, skew: 0, busy: false, last: "", arm: 0 };
export const RT = { hits: 0, hbHits: 0, combo: 0, maxCombo: 0, lastHp: -1, tr: null, tech: null, hbT: 0, fxT: 0, base: null };
const srvNow = () => Date.now() + V.skew;
export const openLock = () => (V.rec && V.rec.act ? V.rec.act.g | 0 : 0);
export function meter() { // local estimate of the exhaustion meter, using the same rule as the server
  if (!V.rec) return 0; try { const r = D.g125Fix(JSON.parse(JSON.stringify(V.rec))); r.exAt = V.rec.now || r.exAt; if (r.act) r.act.hb = r.act.hb || V.rec.now; D.g125Advance(r, srvNow()); return r.ex; } catch (e) { return V.rec.ex || 0; }
}
function take(j) {
  if (!j || !j.rec) return; V.rec = j.rec; if (j.rec.now) V.skew = j.rec.now - Date.now(); V.at = Date.now();
  if (j.elig) V.elig = j.elig; if (j.rec.sig) ls("sl_g125_mirror", JSON.stringify(j.rec));
  applyClass();
}
/* qj257: SL2 six stat Eight Gates rule. Only when the SL2 stats system is on (window.SL255.on()); in V1 this returns
   null and nothing below changes. Local check for a fast answer; the server (srv209) decides. cr = the stats account creds
   (same as charge155 creds()) so the server can load the stat record and lock the gates when the build is not eligible. */
function sl2Gates() {
  try {
    const A = W.SL255; if (!A || !A.on || !A.on() || !A.core || typeof A.core.gatesOk !== "function") return null;
    const g = A.core.gatesOk(A.st2() || {}), w = [];
    if (g.why === "tai" || g.why === "both") w.push("Needs Taijutsu 40+");
    if (g.why === "other" || g.why === "both") w.push("Other combat stats must be 25 or less");
    let c = null, d = null; try { c = JSON.parse(ls("shinobi_cloud_v1") || "null"); d = JSON.parse(ls("sl_eco_w") || "null"); } catch (e) {}
    const cr = c && typeof c.code === "string" && typeof c.dev === "string" ? { cc: c.code, dev: c.dev, ...(d && d.wid ? { wid: d.wid } : {}) }
      : d && d.wid && d.wsec ? { wid: d.wid, wsec: d.wsec } : null;
    // qj258: loc = spent stats saved on this device; srv210 checks it only for players without a server stats record
    const s = A.st2() || {}, loc = {}; for (const k of ["n", "t", "g", "k", "c", "h"]) loc[k] = Math.max(0, Math.min(250, Math.floor(+s[k] || 0)));
    return { g, why: w.join(". "), cr, loc };
  } catch (e) { err(e); return null; }
}
export async function post(op, extra) {
  const c = C(), g = game(), mp = g && g.mp, p = profile();
  if (!c.MP_URL || !mp || !mp.id || !mp.tok) return { ok: false, why: "Connecting to the multiplayer server\u2026" };
  const s2 = sl2Gates(); // qj257
  if (s2 && op === "open" && !s2.g.ok) { V.last = s2.why; redraw(); return { ok: false, why: s2.why }; }
  const body = { op, id: mp.id, tok: mp.tok, sk: p && p.skills, weapon: weaponName(), trans: transformed() ? 1 : 0, ...(extra || {}) };
  if (s2) body.s2 = { ...(s2.cr || {}), loc: s2.loc }; // qj257 + qj258: account creds (if any) and this device's spent stats
  stats.posts++; let ac = null, tm = 0;
  try { ac = typeof AbortController === "function" ? new AbortController() : null; tm = setTimeout(() => ac && ac.abort(), 9000);
    const res = await fetch(c.MP_URL + "/mp/gates", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: ac ? ac.signal : undefined });
    const j = await res.json().catch(() => ({})); if (!res.ok) { stats.bad++; return { ok: false, why: j.error || "Server error " + res.status }; }
    take(j); V.last = j.why || ""; redraw(); return j;
  } catch (e) { stats.bad++; return { ok: false, why: "The game server cannot be reached right now" }; }
  finally { clearTimeout(tm); }
}
export async function hello() { let mirror = null; try { mirror = JSON.parse(ls("sl_g125_mirror") || "null"); } catch (e) {} return post("hello", mirror ? { mirror } : {}); }

/* ---------------- combat136 weapon classes, one per lock */
export function registerClasses() {
  const A = C136(); if (!A || !A.WEAPONS) return false; const B = A.WEAPONS.default; if (!B) return false;
  for (let n = 1; n <= D.G125_MAX; n++) { const G = GATES[n], k = "g125_" + n; if (A.WEAPONS[k]) continue;
    A.WEAPONS[k] = { ...B, name: G.name, speed: +(B.speed * G.aspd).toFixed(3), reach: +(B.reach * (1 + .025 * n)).toFixed(3), dmg: B.dmg,
      recovery: +(B.recovery / (1 + .03 * n)).toFixed(3), weight: +(B.weight + .08 * n).toFixed(3), knock: +(B.knock * (1 + .07 * n)).toFixed(3),
      spark: [hex(G.eye), hex(G.trail)], trail: hex(G.trail), combo: ["horizontal", "horizontal", "vertical"], heavy: "vertical", run: "thrust", air: "vertical", g125: n };
  }
  return true;
}
function applyClass() {
  const g = game(), p = g && g.player; if (!p) return; const n = openLock();
  if (n && visible() && registerClasses()) p.__c136w = "g125_" + n; else if (p.__c136w && /^g125_/.test(p.__c136w)) delete p.__c136w;
}

/* ---------------- damage (outside combat136 and the armory, so their wraps stay inside ours) */
const weakNow = () => !!(V.rec && !openLock() && srvNow() < (V.rec.weak || 0));
export function lockMul(n, other, pvp) { const G = GATES[n]; if (!G) return 1; return D.g125Stack(G.dmg, other, pvp, G.pvp); }
function nearestRemote(p, reach) { const g = game(); let best = null, bd = 1e9; for (const d of (g && g.enemies) || []) { if (!d || d.dead || !d.pos) continue; const dd = Math.hypot(d.pos.x - p.pos.x, d.pos.z - p.pos.z); if (dd < bd) { bd = dd; best = d; } } return best && bd <= reach + 1 ? isRemote(best) : false; }
export function patchPlayer(P) {
  if (!P || P.__g125 || typeof P.meleeHit !== "function") return false;
  const mh = P.meleeHit, up = P.update; P.__g125 = 1;
  P.meleeHit = function (e, tt, i, s) {
    const g = this.game || game(); if (!g || g.player !== this || forcedOff()) return mh.apply(this, arguments);
    const n = openLock(), weak = weakNow(); if (!n && !weak && !RT.tech) return mh.apply(this, arguments);
    const pvp = nearestRemote(this, (+tt || 2)), via = c136On(this);
    let mul = n ? lockMul(n, via ? this.__c136mul || 1 : 1, pvp) / (via && this.__c136mul ? this.__c136mul : 1) : 1;
    if (weak) mul *= D.G125_WEAK_MUL;
    let s2 = s; const T = RT.tech;
    if (T && n >= T.t.gate) { mul *= T.t.mul * (pvp ? D.G125_TECH_PVP : 1); s2 = { ...(s || {}), knock: Math.max((s && s.knock) || 0, 4 + T.t.lunge), launch: T.t.launch && T.i === T.t.seq.length - 1 ? T.t.launch : (s && s.launch) || 0 }; }
    const before = new Map(); try { for (const d of g.enemies || []) if (d && !d.dead) before.set(d, d.hp); } catch (x) {}
    let r, ee = +e || 1; if (via) this.__c136mul = (this.__c136mul || 1) * mul; else ee *= mul;
    try { r = mh.call(this, ee, tt, i, s2); } finally { if (via && this.__c136mul) this.__c136mul = 0; }
    try { let any = 0, kill = 0; for (const [d, hp0] of before) { if (d.hp < hp0 || (d.dead && hp0 > 0)) { any++; if (d.dead) kill++; if (n) impactFx(d, n); } }
      if (any && n) { RT.hits += any; RT.hbHits += any; RT.combo += 1; RT.maxCombo = Math.max(RT.maxCombo, RT.combo); stats.hits += any; trialHit(any, kill); } } catch (x) { err(x); }
    return r;
  };
  if (typeof up === "function") P.update = function (dt) {
    const g = this.game || game(), n = g && g.player === this && !forcedOff() ? openLock() : 0, weak = !n && g && g.player === this && weakNow(), d = this.d;
    if ((!n && !weak) || !d) { if (d && RT.base && g && g.player === this) restoreArmor(d); return up.apply(this, arguments); }
    const G = n ? GATES[n] : null, s0 = d.speed, r0 = d.staminaRegen;
    if (G) { if (s0 != null) d.speed = s0 * G.spd; if (r0 != null) d.staminaRegen = r0 * G.stam; holdArmor(d, G.armor); } else if (s0 != null) d.speed = s0 * D.G125_WEAK_MUL;
    try { return up.apply(this, arguments); }
    finally { if (s0 != null) d.speed = s0; if (r0 != null) d.staminaRegen = r0;
      if (G && typeof dt === "number" && dt > 0 && dt < .25 && G.drain && this.hp > 1 && this.maxHp) this.hp = Math.max(1, this.hp - (this.maxHp * G.drain / 100) * dt); }
  };
  stats.patched += "player "; return true;
}
// armor in game.js is a reduction (0..0.9); the lock's armor value is a damage-taken multiplier
function holdArmor(d, mulTaken) {
  if (!RT.base || d.armor !== RT.base.set) RT.base = { a: +d.armor || 0, set: 0 };
  const a = clamp(1 - (1 - RT.base.a) * mulTaken, 0, .9); d.armor = a; RT.base.set = a;
}
function restoreArmor(d) { if (RT.base && d.armor === RT.base.set) d.armor = RT.base.a; RT.base = null; }

/* ---------------- effects: unique colour, eyes, trail and aura per lock */
function impactFx(d, n) { const G = GATES[n]; vfx(n >= 5 ? "hitHv" : "flare", d.pos.x, d.pos.y + 1.1, d.pos.z, .8 + n * .08, hex(G.trail)); }
function auraFx(p, n, dt) {
  RT.fxT -= dt; if (RT.fxT > 0) return; const G = GATES[n], low = SL().isTouch || (SL().settings || {}).quality === "low";
  RT.fxT = (low ? .5 : .22) / (1 + n * .1); const x = p.pos.x, y = p.pos.y, z = p.pos.z, c = hex(G.color);
  vfx("spark", x + (Math.random() - .5) * .8, y + .4 + Math.random() * 1.4, z + (Math.random() - .5) * .8, .35 + n * .05, c, .8);
  if (n >= 4) vfx("flare", x, y + 1.6, z, .25 + n * .03, hex(G.eye), .5);
  if (n >= 5 && Math.random() < .35) vfx("boltHit", x + (Math.random() - .5), y + 1, z + (Math.random() - .5), .5, hex(G.trail), .5);
  if (n >= 6 && Math.random() < .3) vfx("windCast", x, y + .2, z, .9 + n * .1, c, .7);
  if (n >= 7 && Math.random() < .25) vfx("crash", x, y + .05, z, 1.2, c, .9);
}

/* ---------------- actions */
function say(j, okText) { if (j && j.ok !== false) { if (okText) toast(okText, "good"); } else toast((j && j.why) || "Not now", "bad"); return j; }
/*c155 gate*/function c155why(k) { // up155: the Shift+G shortcut asks the same up154 Taijutsu mastery question as the menu and HUD
  try { const M = W.SLMastery154; if (!M || typeof M.visible !== "function" || !M.visible()) return ""; // mastery off or switched off: as before
    if (typeof M.gateBlock === "function") return M.gateBlock(k) || "";
    k = +k; const req = M.CORE && M.CORE.M154_GATE_REQ && M.CORE.M154_GATE_REQ[k]; if (!req || !M.V || !M.V.me) return "";
    if (V.rec && V.rec.u >= k) return ""; // locks already earned stay earned
    const T = M.V.me.tr && M.V.me.tr.tai, L = T ? T.L : 1, nm = (M.CFG && M.CFG.GATE_NAMES && M.CFG.GATE_NAMES[k]) || "";
    if (L < req) return (nm || "This lock") + " needs Taijutsu mastery level " + req + " (you are " + L + ").";
    if (!(M.V.me.gate && M.V.me.gate[k])) return "Clear the " + (nm || "gate") + " mastery trial first (SHINOBI MASTERY > Taijutsu).";
  } catch (e) {} return "";
}
export async function openNext() {
  if (!visible() || V.busy) return null; if (transformed()) return say({ ok: false, why: "Return to your normal form first. The locks do not mix with transformations." });
  const cur = openLock(), k = cur ? cur + 1 : Math.min(D.G125_DIRECT_MAX, Math.max(1, (V.rec && V.rec.u) || 1)) && (cur + 1);
  { const why = c155why(k); if (why) { toast(why, "bad"); return { ok: false, blocked: true, why }; } } /*c155 gate end*/
  return openLockN(k);
}
export async function openLockN(k) {
  V.busy = true; try { const j = await post("open", { k });
    if (j && j.arm) { toast(j.why, "bad"); return j; }
    if (j && j.opened) { RT.hbT = 0; const G = GATES[j.opened]; toast(G.name.toUpperCase() + " OPEN. " + G.title + ".", "good"); burstFx(j.opened); return j; }
    return say(j); } finally { V.busy = false; }
}
export async function closeLock() { if (!openLock()) return null; const j = await post("close"); RT.tech = null; return say(j, "The locks close. Your body pays."); }
function burstFx(n) { const p = game() && game().player; if (!p || !p.pos) return; const G = GATES[n]; vfx("flare", p.pos.x, p.pos.y + 1.2, p.pos.z, 1.4 + n * .15, hex(G.color), 1.2); vfx("crash", p.pos.x, p.pos.y + .05, p.pos.z, 1 + n * .2, hex(G.trail), 1); }
export function techFor(n) { n = n || openLock(); let t = null; for (const x of TECH) if (x.gate <= n) t = x; return t; }
export async function useTech(id) {
  const n = openLock(); const T = id ? TECH.find((x) => x.id === id) : techFor(n); if (!T) return say({ ok: false, why: "Open a lock first" });
  if (RT.tech) return null; const p = game() && game().player; if (!p || p.dead) return null;
  const j = await post("tech", { t: T.id }); if (!j || !j.tech) return say(j);
  stats.techs++; toast(T.name, "good"); RT.tech = { t: T, i: -1, next: 0, p }; return j;
}
// a technique drives the game's own melee states in order (light1/light2/light3/heavy) with a lunge per step
function stepTech(dt) {
  const R = RT.tech; if (!R) return; const p = R.p, t = nowS();
  if (!p || p.dead || !openLock()) { RT.tech = null; return; }
  if (t < R.next) return; R.i++; if (R.i >= R.t.seq.length) { RT.tech = null; return; }
  const st = R.t.seq[R.i]; try { if (typeof p.setState === "function") p.setState(st); else { p.state = st; p.t = 0; } p.hitDone = false; } catch (e) { err(e); }
  const f = fwd(p), L = R.t.lunge / R.t.seq.length; try { p.pos.x += f.x * L * .5; p.pos.z += f.z * L * .5; if (p.vel) { p.vel.x += f.x * L * 2; p.vel.z += f.z * L * 2; } } catch (e) {}
  const G = GATES[R.t.gate]; vfx(R.i === R.t.seq.length - 1 ? "slashHv" : "slashEn", p.pos.x + f.x, p.pos.y + 1.1, p.pos.z + f.z, 1 + R.t.gate * .1, hex(G.trail), 1, Math.atan2(f.x, f.z));
  R.next = t + (st === "heavy" ? .42 : .24);
}

/* ---------------- quest + trials (the server decides; the client counts what it saw) */
export const SPOT = { x: -118, z: 96, r: 10 };   // Hollow Cedar Clearing (edge of the Whispering Forest)
export const CLUES = [{ id: "c_notes", name: "Scrawled training notes", x: -60, z: 40 }, { id: "c_posts", name: "Cracked training posts", x: -92, z: 70 }, { id: "c_weight", name: "A broken stone weight", x: -104, z: 118 }];
const near = (p, o, r) => p && p.pos && Math.hypot(p.pos.x - o.x, p.pos.z - o.z) <= (r || 4);
export async function questStep() {
  const q = (V.rec && V.rec.q) | 0, p = game() && game().player;
  if (q === 0) { const c = CLUES.find((c) => near(p, c, 5) && !(V.rec.clues || []).includes(c.id)); if (!c) return say({ ok: false, why: "Look for signs of the hermit (" + ((V.rec.clues || []).length) + "/3 clues)" }); return say(await post("quest", { a: "clue", c: c.id }), "Clue found: " + c.name); }
  const step = { 1: "found", 2: "speak", 3: "prove", 4: "intro", 7: "return" }[q];
  if (step && q <= 2 && !near(p, SPOT, SPOT.r)) return say({ ok: false, why: "Find the " + SYS.spot });
  if (step) return say(await post("quest", { a: step }), QUEST[Math.min(q, QUEST.length - 1)] && QUEST[q] ? QUEST[q].name : "");
  if (q === 5) return startTrial(1);
  return null;
}
export async function startTrial(k) {
  const j = await post("trial", { a: "start", k }); if (!j || !j.trial) return say(j);
  RT.tr = { k, t0: nowS(), hits: 0, rings: 0, perfect: 0, win: 0, combo: 0, beat: nowS(), still: 0, ring: 0 }; RT.combo = 0; RT.maxCombo = 0;
  toast("Trial: " + TRIALS[k].name + ". " + TRIALS[k].desc, "good"); return j;
}
export async function endTrial(quit) {
  const T = RT.tr; if (!T) return null; RT.tr = null;
  if (quit) return say(await post("trial", { a: "quit" }), "Trial abandoned");
  const j = await post("trial", { a: "end", m: { hits: T.hits, rings: T.rings, perfect: T.perfect, win: T.win, combo: Math.max(T.combo, RT.maxCombo) } });
  if (j && j.pass) toast("Garan nods. The " + GATES[j.unlocked].name + " is yours.", "good"); else toast("Trial failed: " + ((j && (j.why || []).join ? j.why.join(", ") : j && j.why) || "try again"), "bad");
  return j;
}
function ringPos(i, n) { const a = (i / n) * Math.PI * 2; return { x: SPOT.x + Math.cos(a) * 14, z: SPOT.z + Math.sin(a) * 14 }; }
function trialHit(n, kill) {
  const T = RT.tr; if (!T) return; T.hits += n; T.combo = Math.max(T.combo, RT.combo);
  const beatOk = Math.abs(((nowS() - T.beat) % 1.5) - 0) < .18 || Math.abs(((nowS() - T.beat) % 1.5) - 1.5) < .18; if (beatOk) T.perfect++;
  if (kill && TRIALS[T.k].need.win && T.hits >= TRIALS[T.k].need.hits) T.win = 1;
}
function stepTrial(dt, p) {
  const T = RT.tr; if (!T || !p || !p.pos) return; const D0 = TRIALS[T.k], need = D0.need.rings || 0;
  if (need && T.rings < need) { const r = ringPos(T.rings, need); if (near(p, r, 2.2)) { T.rings++; vfx("flare", r.x, p.pos.y + 1, r.z, 1, 0x9fe0a0); } else if (Math.random() < dt * 3) vfx("spark", r.x, p.pos.y + .3, r.z, .8, 0xd8c070, .8); }
  if (D0.need.perfect && ((nowS() - T.beat) % 1.5) < dt) vfx("flare", p.pos.x, p.pos.y + 2.4, p.pos.z, .5, 0xff4060, .3);
  const done = Object.keys(D0.need).every((k) => (T[k] || 0) >= D0.need[k]) && nowS() - T.t0 >= D0.minSec + .5;
  if (done) endTrial(false); else if (nowS() - T.t0 > D0.maxSec + 20) endTrial(false);
}
function watchHurt(p) { if (!p) return; if (RT.lastHp >= 0 && p.hp < RT.lastHp - .5) RT.combo = 0; RT.lastHp = p.hp; }

/* ---------------- UI: one pill (meter + lock) and one panel */
const CSS = `.g125pill{position:fixed;right:12px;bottom:calc(150px + var(--safe-b,0px));z-index:60;min-width:120px;padding:6px 10px;border-radius:10px;border:1px solid rgba(255,190,120,.35);
background:rgba(14,10,8,.82);color:#f3e6d2;font:700 11px/1.2 system-ui,sans-serif;letter-spacing:.12em;cursor:pointer;display:none}
.g125pill .m{height:4px;margin-top:4px;border-radius:2px;background:rgba(255,255,255,.12);overflow:hidden}.g125pill .m i{display:block;height:100%;background:linear-gradient(90deg,#ffd27a,#ff5a3a)}
.g125pane{position:fixed;inset:8% 8%;z-index:9400;display:none;flex-direction:column;gap:8px;padding:14px 18px;border-radius:14px;overflow:auto;color:#eee3d0;font:13px/1.4 system-ui,sans-serif;
background:linear-gradient(180deg,rgba(20,14,10,.97),rgba(8,6,5,.97));border:1px solid rgba(214,170,90,.3)}.g125pane.on{display:flex}
.g125pane h3{margin:0;letter-spacing:.25em;font-size:14px;color:#f6dc9a}.g125pane .row{display:flex;flex-wrap:wrap;gap:6px}.g125pane button{font:inherit;padding:5px 10px;border-radius:8px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.06);color:inherit;cursor:pointer}
.g125pane .lk{padding:4px 8px;border-radius:8px;border-left:4px solid var(--c);background:rgba(255,255,255,.04)}.g125pane .lk.off{opacity:.45}.g125pane small{color:#b9a88e}`;
let pill = null, pane = null;
function ensureUI() {
  if (!HAS_DOM || !document.body || pill) return;
  const st = document.createElement("style"); st.id = "g125css"; st.textContent = CSS; document.head.appendChild(st);
  pill = document.createElement("button"); pill.type = "button"; pill.className = "g125pill"; pill.addEventListener("click", () => togglePane()); document.body.appendChild(pill);
  pane = document.createElement("div"); pane.className = "g125pane"; document.body.appendChild(pane);
  pane.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("button[data-a]"); if (!b) return; const a = b.dataset.a, v = b.dataset.v;
    if (a === "x") togglePane(false); else if (a === "open") openLockN(+v); else if (a === "close") closeLock(); else if (a === "tech") useTech(v); else if (a === "quest") questStep();
    else if (a === "trial") startTrial(+v); else if (a === "quit") endTrial(true); else if (a === "hello") hello(); });
}
export function togglePane(on) { if (!visible()) return; ensureUI(); if (!pane) return; const o = on == null ? !pane.classList.contains("on") : !!on; pane.classList.toggle("on", o); if (o) { hello(); redraw(); } }
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
export function redraw() {
  if (!pane || !pane.classList.contains("on")) return; const r = V.rec || { q: 0, u: 0, m: [], clues: [] }, n = openLock(), e = V.elig;
  let h = `<div class="row" style="justify-content:space-between"><h3>${esc(SYS.name.toUpperCase())}</h3><button data-a="x">Close</button></div>`;
  h += `<small>${esc(SYS.master)}, ${esc(SYS.masterTitle)} \u00b7 ${esc(SYS.spot)} \u00b7 Exhaustion ${Math.round(meter())}/100</small>`;
  if (e && !e.ok) h += `<div class="lk" style="--c:#a44"><b>Not a full Taijutsu build</b><br><small>${(e.why || []).map(esc).join("<br>")}</small></div>`;
  if (r.q < 8) { const Q = QUEST[Math.min(r.q, QUEST.length - 1)]; h += `<div class="lk" style="--c:#d8b060"><b>${esc(SYS.quest)}: ${esc(Q.name)}</b><br><small>${esc(Q.obj)}</small><div class="row"><button data-a="quest">Continue</button></div></div>`; }
  for (let k = 1; k <= D.G125_MAX; k++) { const G = GATES[k], T = TRIALS[k], has = r.u >= k, tech = TECH.find((x) => x.gate === k);
    h += `<div class="lk${has ? "" : " off"}" style="--c:${G.color}"><b>${esc(G.title)}: ${esc(G.name)}</b> <small>x${G.dmg} Taijutsu \u00b7 mastery ${Math.floor((r.m || [])[k] || 0)}/100</small><br><small>${esc(G.desc)}</small><br><small>Technique: ${esc(tech ? tech.name : "")}</small><div class="row">`;
    if (has) h += n === k ? `<button data-a="tech" data-v="${tech.id}">${esc(tech.name)}</button><button data-a="close">Close the locks</button>` : `<button data-a="open" data-v="${k}">Open</button>`;
    else if (r.u === k - 1 && r.q >= 5) h += RT.tr ? `<button data-a="quit">Abandon trial</button>` : `<button data-a="trial" data-v="${k}">Trial: ${esc(T.name)}</button>`;
    h += `</div></div>`; }
  if (V.last) h += `<small>${esc(V.last)}</small>`;
  pane.innerHTML = h;
}
function hud() {
  if (!HAS_DOM) return; const show = visible(); if (show) ensureUI(); if (!pill) return;
  pill.style.display = show ? "" : "none"; if (!show) return;
  const n = openLock(), ex = meter(), G = n ? GATES[n] : null;
  pill.style.borderColor = G ? G.color : ""; pill.innerHTML = `${esc(G ? G.name.toUpperCase() : SYS.short.toUpperCase())}${RT.tr ? " \u00b7 TRIAL" : ""}<div class="m"><i style="width:${clamp(ex, 0, 100)}%"></i></div>`;
}

/* ---------------- loop */
let booted = false, rafOn = false, lastT = 0, CHK = 0, helloAt = 0;
function frame() {
  if (!rafOn) return; requestAnimationFrame(frame);
  const t = nowS(), dt = Math.min(.1, Math.max(0, t - (lastT || t))); lastT = t;
  try { const g = game(), p = g && g.player; if (!p || forcedOff()) return; const n = openLock(); watchHurt(p);
    if (n) { auraFx(p, n, dt); RT.hbT -= dt; if (RT.hbT <= 0) { RT.hbT = D.G125_HB_MS / 1000; const h = RT.hbHits; RT.hbHits = 0; post("hb", { hits: h }).then((j) => { if (j && j.closed) { toast(j.why === "build" ? "Your build changed. The locks slam shut." : j.why === "trans" ? "The locks close for your transformation." : "The locks close.", "bad"); RT.tech = null; } }); }
      if (meter() >= 99.5) post("hb", { hits: 0 }); }
    stepTech(dt); stepTrial(dt, p);
  } catch (e) { err(e); }
}
function patchAll() {
  try { const g = game(); if (g && g.player) { const P = Object.getPrototypeOf(g.player); const A = C136(), waitC = A && !(A.isOff && A.isOff()) && !P.__c136 && CHK < 24;
    const waitA = globalThis.__slArmory && P && !P.__arm138 && CHK < 24 && globalThis.__slArmory.visible && globalThis.__slArmory.visible();
    if (P && !waitC && !waitA) patchPlayer(P); } registerClasses(); applyClass(); } catch (e) { err(e); }
}
function start() {
  if (booted) return; booted = true;
  if (HAS_DOM) {
    W.addEventListener("keydown", (e) => { try {
      const tg = e.target; if (tg && (tg.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName || ""))) return; if (!e.shiftKey || e.repeat || !visible()) return;
      if (e.code === "KeyG") { e.preventDefault(); openNext(); } else if (e.code === "KeyH") { e.preventDefault(); closeLock(); } else if (e.code === "KeyT" && openLock()) { e.preventDefault(); useTech(); } else if (e.code === "KeyJ") { e.preventDefault(); togglePane(); }
    } catch (x) { err(x); } });
    rafOn = typeof requestAnimationFrame === "function"; if (rafOn) requestAnimationFrame(frame);
  }
}
function poll() {
  CHK++;
  try { if (visible()) { start(); patchAll(); if (Date.now() - helloAt > 60000 && game() && game().mp && game().mp.tok) { helloAt = Date.now(); hello(); } }
    else { const p = game() && game().player; if (p && p.__c136w && /^g125_/.test(p.__c136w)) delete p.__c136w; }
    hud(); } catch (e) { err(e); }
  setTimeout(poll, booted ? 1000 : 2500);
}
export const API = { VERSION, V, RT, stats, post, hello, openNext, openLock: openLockN, closeLock, useTech, questStep, startTrial, endTrial, togglePane, meter, lockMul, techFor,
  weaponName, transformed, registerClasses, visible, switchOn, forcedOff, patchPlayer, data: D };
export function boot() {
  if (globalThis.__slGates && globalThis.__slGates.VERSION === VERSION) return globalThis.__slGates;
  globalThis.__slGates = API;
  if (!HAS_DOM || globalThis.__slGates125NoBoot) return API;
  W.SLGates = API;
  setTimeout(poll, 1500);   // only cheap flag checks until the switch is on: no DOM, no requests, no patches
  return API;
}
boot();
export default API;
