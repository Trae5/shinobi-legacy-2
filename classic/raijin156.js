/* up156 Flying Raijin (client).
   Throw a marking kunai (Shift+- on PC, KUNAI on phones, hold the right stick click on a controller): where it lands it becomes
   a glowing space-time mark. Flying Raijin (Shift+=, RAIJIN button, tap the right stick click) teleports you to a mark with a
   golden distortion. Shift+; (COMBO button, double tap the right stick click) runs your equipped combination; Shift+/ opens the
   Flying Raijin panel (mastery, marks, targets, costs, cooldowns, unlocks, training quest, combination editor).
   Standing on your own kunai and pressing the kunai key picks it up again. Marks expire, can be retrieved, replaced and cleared.
   The NAME "Flying Raijin" is kept on purpose (Ricky approved); the up148 Rasengan name is kept as it was; nothing else canon.
   Server (srv202, /api/r156/*) owns everything that matters: the live flag (raijinLive, owner actions raijin_on / raijin_off /
   raijin_view), the marks, every throw and teleport (range, cooldown, mark count, duplicates, chakra, chain limit, position),
   the training quest stages and the saved combinations. The shared core156 block below is the same text on both sides.
   Mastery: no new system. Flying Raijin mastery is the up154 Tanto (kunai) weapon track "wp:tanto", read with
   SLMastery154.level("wp:tanto") (server: the same m154p record) and fed with SLMastery154.report("tech", n, "wp:tanto").
   Follow-ups (light / heavy / jutsu slots) are pressed through the game's own input inside __slBlk.want, so the game's own
   attack, animation lock, chakra and cooldown rules decide them. Rasengan follow-ups call SLLegend148.cast() (its own rules).
   Hooks (hg156 guard, the hg153 pattern: never wrap twice, never past depth 32):
     globalThis.__slBlk.want(player, input, dt)   original always runs first; queued follow-up presses; frame bookkeeping
     window.__slInjVx(s)                           nothing is added by the client (the server writes vx.r156 itself)
   Switches: localStorage.slRaijin156 = "0" or window.__slRaijin156 = false turns it off on this device.
   Save: nothing new in the profile; quest progress and combinations live in the server record r156p:<player key>. */
const W = typeof window !== "undefined" ? window : globalThis;
export const VER = "up156.1";
/*hg156{ wrap guard: copy of hg155 with 156 tags */function hg156on(k){try{var v=W.localStorage&&W.localStorage.getItem(k);return v!=="0"&&v!=="off";}catch(e){return true;}}function hg156has(f,t){for(var i=0;f&&i<64;i++,f=f._sl156in)if(f._sl156===t||f["__"+t])return true;return false;}function hg156cap(f,dk,t){if(f&&(f[dk]|0)>=32){if(!hg156cap[t]){hg156cap[t]=1;try{console.warn("up156: "+t+" hook chain at the depth cap, not wrapping again");}catch(e){}}return true;}return false;}function hg156mark(w,f,dk,t){if(f)for(var k of Object.keys(f))if(k.startsWith("__"))w[k]=f[k];w[dk]=(f?(f[dk]|0):0)+1;w._sl156=t;w._sl156in=f||null;return w;}/*}hg156*/
export const HG = { on: hg156on, has: hg156has, cap: hg156cap, mark: hg156mark };

// -- core156 begin --
// Flying Raijin rules (up156). The same text runs in the client (m214/raijin156.js) and the server (srv202 worker),
// so both sides agree on mark limits, ranges, costs, cooldowns, the chain limit, unlocks and training goals.
const R156_VERSION = "r156.1";
const R156 = {
  track: "wp:tanto",          // mastery = the up154 Tanto (kunai) weapon track, levels 1..1000
  throwRange: 30,             // kunai flight, metres from the thrower
  throwCdMs: 450,             // between two kunai throws
  pickRange: 2.6,             // stand this close to your own kunai to pick it up
  dupR: 1.5,                  // a new mark this close to an existing one is a duplicate
  trainRange: 20,             // teleport range before the training quest is complete
  bound: 3588,                // largest world (open world 3600 minus the 12 m edge); the client checks the exact map
  tpGapMs: 350,               // never two teleports closer than this
  chainWinMs: 4000, chainN: 3, chainLockMs: 3000, // at most chainN teleports in chainWinMs, then a lock
  ttlMs: 20000, ttlMaxMs: 45000,
  spendWinMs: 10000,          // chakra spent in this window is capped (anti infinite teleport even with a lying client)
  maxCap: 100000, maxDrift: 0.1,
  strikes: 6, coolMs: 30000,
  rsyncMs: 2500, counterMs: 700,
  arriveR: 4,                 // a combo may arrive this far from its mark (behind the target), never further
  posSpeed: 60, posSlack: 20, posResetMs: 10000 // server: how far a player may have moved between two Raijin actions
};
// cost (chakra), cooldown (ms), unlock id per action kind
const R156_KINDS = {
  throw: { cost: 4, cd: 450, un: "kunai" },
  tp: { cost: 12, cd: 1200, un: "tp" },
  strike: { cost: 18, cd: 2500, un: "strike" },
  weapon: { cost: 20, cd: 3500, un: "adv" },
  surprise: { cost: 22, cd: 4000, un: "adv" },
  escape: { cost: 20, cd: 6000, un: "adv" },
  rasengan: { cost: 26, cd: 8000, un: "rasengan" },
  counter: { cost: 24, cd: 7000, un: "counter" }
};
// follow-up steps the combo editor may add after the teleport step (each runs through the game's own input)
const R156_STEPS = { light: { cost: 0, un: "strike" }, heavy: { cost: 0, un: "strike" }, weapon: { cost: 4, un: "adv", need: "weapon" }, rasengan: { cost: 0, un: "rasengan", need: "sphere" }, jutsu1: { cost: 0, un: "adv", need: "jutsu" }, jutsu2: { cost: 0, un: "adv", need: "jutsu" }, jutsu3: { cost: 0, un: "adv", need: "jutsu" }, jutsu4: { cost: 0, un: "adv", need: "jutsu" } };
const R156_LEADS = ["tp", "surprise", "escape", "counter"]; // a combo starts with one of these
// unlock: mastery level AND training stages done (5 = quest complete)
const R156_UNLOCKS = [
  { id: "kunai", L: 1, done: 0, name: "Flying Raijin Kunai" },
  { id: "tp", L: 50, done: 2, name: "Basic mark teleportation" },
  { id: "strike", L: 150, done: 3, name: "Teleporting Strike" },
  { id: "multi", L: 300, done: 5, name: "Multiple active marks" },
  { id: "adv", L: 500, done: 5, name: "Advanced combinations (Surprise Attack, Weapon, Escape)" },
  { id: "rasengan", L: 650, done: 5, name: "Flying Raijin Rasengan" },
  { id: "counter", L: 750, done: 5, name: "Raijin Counter" },
  { id: "spacetime", L: 900, done: 5, name: "Advanced space-time technique" },
  { id: "master", L: 1000, done: 5, name: "Flying Raijin Master (title + golden trail)" }
];
// training quest: 5 stages, each with a mastery gate and goals counted from server-accepted actions
const R156_STAGES = [
  { n: 1, name: "Kunai Proficiency", L: 1, goals: { throws: 10, acc: 4 }, tip: "Throw 10 marking kunai, 4 of them at an enemy (a hit or a landing within 3 m)." },
  { n: 2, name: "Space-Time Marking", L: 10, goals: { spots: 6 }, tip: "Place 6 marks, each at least 8 m from your last one." },
  { n: 3, name: "Teleportation Control", L: 50, goals: { tps: 8, far: 3 }, tip: "Teleport to your marks 8 times, 3 of them from 15 m or more." },
  { n: 4, name: "Combat Application", L: 150, goals: { strikes: 5 }, tip: "Land 5 Teleporting Strikes (teleport, then a melee attack)." },
  { n: 5, name: "Rasengan Combination", L: 200, goals: { rsync: 3 }, tip: "With Rasengan equipped, cast it within 2.5 s of a teleport, 3 times." }
];
function R156_num(v, lo, hi, d) { v = +v; return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; }
function R156_lv(L) { return Math.round(R156_num(L, 1, 1000, 1)); }
function R156_has(id, L, done) { const u = R156_UNLOCKS.find((x) => x.id === id); return !!u && R156_lv(L) >= u.L && (done | 0) >= u.done; }
function R156_unlocked(L, done) { return R156_UNLOCKS.filter((u) => R156_has(u.id, L, done)).map((u) => u.id); }
function R156_marks(L, done) { L = R156_lv(L); if (!R156_has("multi", L, done)) return 1; return L >= 900 ? 5 : L >= 500 ? 3 : 2; }
function R156_range(L, done) { L = R156_lv(L); if ((done | 0) < 5) return R156.trainRange; return Math.round(40 + 30 * Math.min(1, (L - 1) / 999)); }
function R156_ttl(L) { L = R156_lv(L); return Math.round(R156.ttlMs + (R156.ttlMaxMs - R156.ttlMs) * Math.min(1, (L - 1) / 999)); }
function R156_disc(L) { L = R156_lv(L); return 1 - 0.25 * Math.min(1, (L - 1) / 999); } // up to 25% cheaper at 1000
function R156_cost(kind, L, steps) {
  const K = R156_KINDS[kind]; if (!K) return 0; let c = K.cost;
  if (Array.isArray(steps)) for (const s of steps.slice(1)) { const S = R156_STEPS[s]; if (S) c += S.cost; }
  return Math.round(c * R156_disc(L) * 10) / 10;
}
function R156_cd(kind, L) { const K = R156_KINDS[kind]; if (!K) return 0; return Math.round(K.cd * (R156_has("spacetime", L, 5) ? 0.75 : 1)); }
function R156_chainN(L) { return R156_has("spacetime", L, 5) ? R156.chainN + 1 : R156.chainN; }
// teleport times (ms) inside the window -> "" when allowed, else the reason
function R156_chainOk(times, now, L, lockTo) {
  if (lockTo && now < lockTo) return "lock";
  const t = (times || []).filter((x) => now - x < R156.chainWinMs);
  if (t.length && now - t[t.length - 1] < R156.tpGapMs) return "gap";
  return t.length >= R156_chainN(L) ? "chain" : "";
}
// combo steps -> "" when legitimate, else the reason (need = what the player has: { weapon, sphere, jutsu })
function R156_comboOk(steps, L, done, need) {
  if (!Array.isArray(steps) || steps.length < 1) return "empty";
  if (!R156_LEADS.includes(steps[0])) return "lead";
  if (!R156_has(R156_KINDS[steps[0]].un, L, done) || !R156_has("tp", L, done)) return "locked:" + steps[0];
  const max = R156_has("adv", L, done) ? 3 : 2; if (steps.length > max) return "long";
  for (const s of steps.slice(1)) { const S = R156_STEPS[s]; if (!S) return "step"; if (!R156_has(S.un, L, done)) return "locked:" + s; if (S.need && need && need[S.need] === false) return "need:" + S.need; }
  return "";
}
// the kind the server charges for a combo: its lead, or a named combo kind when the follow-up is one
function R156_comboKind(steps) { const a = steps[0], b = steps[1]; if (a === "tp" && (b === "light" || b === "heavy")) return "strike"; if (b === "rasengan") return "rasengan"; if (a === "tp" && b === "weapon") return "weapon"; return a; }
function R156_newQ() { return { st: 1, done: 0, c: { throws: 0, acc: 0, spots: 0, tps: 0, far: 0, strikes: 0, rsync: 0 }, last: null, at: 0 }; }
function R156_stageMet(Q, L) { const S = R156_STAGES[(Q.st | 0) - 1]; if (!S) return false; if (R156_lv(L) < S.L) return false; for (const k of Object.keys(S.goals)) if ((Q.c[k] | 0) < S.goals[k]) return false; return true; }
// -- core156 end --

/* ---------------- state */
export const stats = { throws: 0, tps: 0, combos: 0, refused: {}, srvNo: {}, picks: 0, calls: 0, errors: 0, lastErr: "", wraps: {}, injected: 0, reported: 0, cleared: 0 };
export const S = { ok: false, live: false, owner: false, v: "", nextFetch: 0, busy: false, me: null, zones: [] };
// me (from the server): { L, done, Q, marks:[{id,x,y,z,exp}], un:[ids], max, range, ttl, cds:{kind:untilMs}, combos:[[steps]], eq, lockTo, title }
export const L = { keys: null, pad: null, padDown: false, padT0: 0, padTap: 0, padHeldFired: false, queue: [], lastTp: null, hpPrev: null, hurtAt: 0, deadPrev: false, panel: null, hud: null, msg: "", msgT: 0, pending: false, sel: -1, fx: [], remoteSeq: new Map(), meshes: new Map(), skew: 0 };
function err(e) { stats.errors++; try { stats.lastErr = String(e && e.message || e).slice(0, 200); } catch (x) {} }
function ls(k) { try { return W.localStorage ? W.localStorage.getItem(k) : null; } catch (e) { return null; } }
function lsSet(k, v) { try { W.localStorage && (v === null ? W.localStorage.removeItem(k) : W.localStorage.setItem(k, v)); } catch (e) {} }
export function killed() { if (W.__slRaijin156 === false) return true; const v = ls("slRaijin156"); return v === "0" || v === "off"; }
export function active() { return !killed() && S.ok && (S.live || S.owner); } // the owner previews while the server flag is off
const SLg = () => W.SL || null;
const game = () => { const s = SLg(); return (s && s.game) || W.__SL2game || null; };
const player = () => { const g = game(); return (g && g.player) || null; };
const ctx = () => { try { return W.__SL2cctx ? W.__SL2cctx() : null; } catch (e) { return null; } };
const now = () => Date.now();
const srvNow = () => now() + L.skew;
function toast(text, kind) { try { const c = ctx(); if (c && c.bus && c.bus.emit) { c.bus.emit("toast", { text, kind: kind || "info" }); return; } if (W.SL && W.SL.hud && W.SL.hud.toast) W.SL.hud.toast(text); } catch (e) {} }
function sfx(n) { try { const c = ctx(); c && c.sfx && c.sfx[n] && c.sfx[n](); } catch (e) {} }
function inDuel() { try { const M = W.SLMastery154; if (M && typeof M.inDuel === "function") return !!M.inDuel(); } catch (e) {} try { const g = game(); return !!(g && g.mp && g.mp.duel); } catch (e) { return false; } }
export function level() { if (S.me && S.me.L) return R156_lv(S.me.L); try { const M = W.SLMastery154; const v = M && typeof M.level === "function" ? M.level(R156.track) : 0; return R156_lv(v || 1); } catch (e) { return 1; } }
export function done() { return S.me ? S.me.done | 0 : 0; }
export function has(id) { return R156_has(id, level(), done()); }
function say(m, kind) { L.msg = m; L.msgT = now(); toast(m, kind || "warn"); }
function refuse(why, m) { stats.refused[why] = (stats.refused[why] | 0) + 1; if (m) say(m); return false; }

/* ---------------- keys: four free Shift combos, every one rebindable (checked against the game's keys, sheath, charge) */
const KEY_LS = "slRaijin156Keys", PAD_LS = "slRaijin156Pad";
export const DEFAULT_KEYS = { throw: "Shift+Minus", tp: "Shift+Equal", combo: "Shift+Semicolon", panel: "Shift+Slash" };
export const DEFAULT_PAD = 11; // right stick click: tap = Flying Raijin, hold 0.35 s = throw, double tap = combo
export function keys() { if (L.keys) return L.keys; let o = null; try { o = JSON.parse(ls(KEY_LS) || "null"); } catch (e) {} const k = { ...DEFAULT_KEYS }; if (o && typeof o === "object") for (const a of Object.keys(k)) if (typeof o[a] === "string" && o[a]) k[a] = o[a]; return (L.keys = k); }
export function key(a) { return keys()[a || "tp"]; }
export function pad() { if (L.pad !== null) return L.pad; const v = parseInt(ls(PAD_LS), 10); return (L.pad = v >= 0 && v <= 31 ? v : DEFAULT_PAD); }
export function setPad(n) { n = parseInt(n, 10); if (!(n >= 0 && n <= 31)) return "bad"; L.pad = n; lsSet(PAD_LS, String(n)); return "ok"; }
export function codeOf(ev) { const c = ev && ev.code || ""; if (!c || /^(Shift|Alt|Control|Meta)/.test(c)) return ""; return (ev.shiftKey ? "Shift+" : "") + c; }
function keysObj() { const s = SLg(); return s && s.settings && s.settings.keys; }
export function usedBy(code, self) {
  try { const k = keysObj(); if (k) for (const [a, c] of Object.entries(k)) if (c === code) return a; } catch (e) {}
  try { const SH = W.SLSheath; if (SH && typeof SH.key === "function" && SH.key() === code) return "sheath"; } catch (e) {}
  try { const CH = W.SLCharge155; if (CH && typeof CH.key === "function" && CH.key() === code) return "charge155"; } catch (e) {}
  for (const [a, c] of Object.entries(keys())) if (a !== self && c === code) return "raijin " + a;
  return null;
}
export function rebind(a, code) {
  if (!DEFAULT_KEYS[a]) return "bad"; if (!code || code === "Escape") return "cancel"; if (code === key(a)) return "ok";
  const u = usedBy(code, a); if (u) return "taken:" + u;
  const k = { ...keys(), [a]: code }; L.keys = k; lsSet(KEY_LS, JSON.stringify(k)); return "ok";
}
const KN = { Semicolon: ";", Quote: "'", Backslash: "\\", Slash: "/", Comma: ",", Period: ".", Minus: "-", Equal: "=", BracketLeft: "[", BracketRight: "]", Backquote: "`", Space: "Space" };
export function keyLabel(code) { code = code || key("tp"); const sh = /^Shift\+/.test(code), c = code.replace(/^Shift\+/, ""); return (sh ? "Shift+" : "") + (KN[c] || c.replace(/^Key/, "").replace(/^Digit/, "")); }
function typing(ev) { const t = ev.target, tag = t && t.tagName; return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || !!(t && t.isContentEditable); }
let capture = null;
export function onKey(ev) {
  if (!ev || ev.type !== "keydown") return;
  if (capture) { const c = codeOf(ev); if (!c && ev.code !== "Escape") return; const f = capture; capture = null; ev.preventDefault && ev.preventDefault(); ev.stopImmediatePropagation && ev.stopImmediatePropagation(); f(ev.code === "Escape" ? "Escape" : c); return; }
  if (!active() || ev.ctrlKey || ev.metaKey || ev.altKey || typing(ev) || ev.repeat) return;
  const c = codeOf(ev), K = keys(); const a = Object.keys(K).find((x) => K[x] === c); if (!a) return;
  ev.preventDefault && ev.preventDefault(); ev.stopImmediatePropagation && ev.stopImmediatePropagation();
  press(a);
}
export function press(a) {
  if (!active()) return false; // kill switch / server flag off: keys do nothing
  try { if (a === "panel") return togglePanel(); if (a === "throw") return throwKunai(); if (a === "tp") return teleport("tp", null); if (a === "combo") return runCombo(); } catch (e) { err(e); }
  return false;
}
function padState() {
  try { const n = W.navigator, gp = n && n.getGamepads ? n.getGamepads() : null; if (!gp) return false;
    for (const g of gp) if (g && g.buttons && g.buttons[pad()] && g.buttons[pad()].pressed) return true; } catch (e) {}
  return false;
}
// controller: hold = throw (fires once at 350 ms), tap = teleport, two taps inside 300 ms = combo
export function padTick(down, t) {
  t = t || now();
  if (down && !L.padDown) { L.padDown = true; L.padT0 = t; L.padHeldFired = false; }
  else if (down && L.padDown && !L.padHeldFired && t - L.padT0 >= 350) { L.padHeldFired = true; press("throw"); }
  else if (!down && L.padDown) { L.padDown = false; if (!L.padHeldFired) { if (L.padTap && t - L.padTap < 300) { L.padTap = 0; press("combo"); } else L.padTap = t; } }
  if (!down && L.padTap && t - L.padTap >= 300) { L.padTap = 0; press("tp"); }
}

/* ---------------- world checks: the map's own bounds, colliders and the optional __slNoWarp(x, z) area hook */
function TER() { const c = ctx(); return (c && c.TER) || null; }
export function bound() { const T = TER(); try { if (T && T.OW && T.OW.on === false) return Math.max(10, (+T.WORLD || 200) - 10); } catch (e) {} return R156.bound; }
export function ground(x, z) { const T = TER(); try { if (T && typeof T.groundAt === "function") return +T.groundAt(x, z) || 0; } catch (e) {} return 0; }
export function blocked(x, z, pad = 0.55) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return "bad";
  const b = bound(); if (Math.abs(x) > b || Math.abs(z) > b) return "bounds";
  try { if (typeof W.__slNoWarp === "function" && W.__slNoWarp(x, z)) return "restricted"; } catch (e) {}
  try { for (const q of S.zones || []) if (q && Math.hypot(x - q.x, z - q.z) <= q.r) return "restricted"; } catch (e) {}
  const T = TER(); if (!T || typeof T.inCollider !== "function") return "";
  try {
    const list = []; const a = typeof T.colliders === "function" ? T.colliders() : T.colliders; if (Array.isArray(a)) list.push(...a);
    if (typeof T.worldCollidersNear === "function") { const n = T.worldCollidersNear(x, z); if (Array.isArray(n)) list.push(...n); }
    for (const c of list) if (c && T.inCollider(c, x, z, pad)) return "wall";
  } catch (e) { err(e); }
  return "";
}
function aimYaw(p) { try { const g = game(); if (g && g.cam && Number.isFinite(+g.cam.yaw)) return +g.cam.yaw - Math.PI; } catch (e) {} return +p.yaw || 0; }
export function fighters() {
  const g = game(), out = []; if (!g) return out;
  try { for (const e of g.enemies || []) if (e && !e.dead && e.pos) out.push({ o: e, x: e.pos.x, y: e.pos.y, z: e.pos.z, name: e.name || "Enemy", remote: false }); } catch (e) {}
  try { const R = g.mp && g.mp.remotes; if (R && typeof R.forEach === "function" && inDuel()) R.forEach((r) => { if (r && r.pos && r.state !== "dead") out.push({ o: r, x: r.pos.x, y: r.pos.y, z: r.pos.z, name: r.name || "Player", remote: true }); }); } catch (e) {}
  return out;
}
function nearest(x, z, maxD) { let best = null, bd = maxD; for (const f of fighters()) { const d = Math.hypot(f.x - x, f.z - z); if (d < bd) { bd = d; best = f; } } return best ? { ...best, d: bd } : null; }
// kunai flight: an enemy in a 20 degree cone in front is the aim point, else straight along the aim; stops at the first wall
export function flight(p) {
  const y = aimYaw(p), dx = Math.sin(y), dz = Math.cos(y), px = p.pos.x, pz = p.pos.z;
  let aim = null, best = 0.94; for (const f of fighters()) { const vx = f.x - px, vz = f.z - pz, d = Math.hypot(vx, vz); if (d < 1 || d > R156.throwRange) continue; const c = (vx * dx + vz * dz) / d; if (c > best) { best = c; aim = { f, d }; } }
  const ux = aim ? (aim.f.x - px) / aim.d : dx, uz = aim ? (aim.f.z - pz) / aim.d : dz, far = aim ? aim.d : R156.throwRange * 0.6;
  let lx = px + ux * 1.2, lz = pz + uz * 1.2, stop = "";
  for (let s = 1.2; s <= far + 1e-6; s += 0.5) { const x = px + ux * s, z = pz + uz * s, b = blocked(x, z, 0.2); if (b) { stop = b; break; } lx = x; lz = z; }
  if (aim && !stop) { lx = aim.f.x - ux * 0.6; lz = aim.f.z - uz * 0.6; }
  return { x: lx, y: ground(lx, lz), z: lz, at: aim && !stop ? aim.f : null, stop };
}

/* ---------------- local guards (the server repeats every one of them) */
const OK_STATES = ["idle", "run", "walk", "move", "fall", "jump", "land", "sprint", "block"];
export function why(p, kind) {
  if (!active()) return "off"; if (!p || p.dead || p.state === "dead") return "dead";
  if (L.pending) return "busy";
  try { const CH = W.SLCharge155; if (CH && typeof CH.charging === "function" && CH.charging()) return "charging"; } catch (e) {}
  try { const s = SLg(); if (s && s.playing === false) return "menu"; } catch (e) {}
  const st = String(p.state || "idle"), stun = (+p.stunT || 0) > 0 || st === "stunned";
  if (kind === "counter") { if (stun && st === "stunned" && (+p.stunT || 0) > 0.8) return "stun"; if (now() - L.hurtAt > R156.counterMs) return "nohit"; return ""; }
  if (stun || st === "hurt") return "stun";
  if (!OK_STATES.includes(st) && !st.startsWith("run")) return "action"; // attacks, casts, dodges keep their animation lock
  if (kind === "escape" && inDuel()) return "duel";
  return "";
}
const WHY_TXT = { off: "", dead: "", busy: "", charging: "Stop charging chakra first", menu: "", stun: "You can't move through space while staggered", action: "Finish your current move first", duel: "Raijin Escape is off in duels", nohit: "Counter works right after you are hit" };
function cdLeft(kind) { const c = S.me && S.me.cds && S.me.cds[kind]; return c ? Math.max(0, c - srvNow()) : 0; }
function chakraOk(p, cost) { return (+p.chakra || 0) >= cost; }
export function marks() { const t = srvNow(); return ((S.me && S.me.marks) || []).filter((m) => m.exp > t); }
// the mark you face most (smallest angle); tie -> the newest; L.sel (panel) wins when still alive
export function pickMark(p, kind) {
  const M = marks(); if (!M.length) return null;
  if (L.sel >= 0) { const m = M.find((x) => x.id === L.sel); if (m) return m; L.sel = -1; }
  if (kind === "escape") { const e = nearest(p.pos.x, p.pos.z, 80); let best = null, bd = -1; for (const m of M) { const d = e ? Math.hypot(m.x - e.x, m.z - e.z) : Math.hypot(m.x - p.pos.x, m.z - p.pos.z); if (d > bd) { bd = d; best = m; } } return best; }
  const y = aimYaw(p), dx = Math.sin(y), dz = Math.cos(y); let best = null, bs = -9;
  for (const m of M) { const vx = m.x - p.pos.x, vz = m.z - p.pos.z, d = Math.hypot(vx, vz) || 1, s = (vx * dx + vz * dz) / d + m.id * 1e-6; if (s > bs) { bs = s; best = m; } }
  return best;
}
// where you arrive: on the mark; Surprise Attack / strike / counter: behind the nearest target within arriveR of the mark
export function arrival(p, m, kind) {
  let x = m.x, z = m.z, face = null;
  if (kind !== "tp" && kind !== "escape") {
    const e = nearest(m.x, m.z, kind === "surprise" ? 4 : R156.arriveR + 2);
    if (kind === "surprise" && !e) return { err: "notarget" };
    if (e) { const ey = +(e.o && e.o.yaw) || Math.atan2(p.pos.x - e.x, p.pos.z - e.z); const bx = e.x - Math.sin(ey) * 1.4, bz = e.z - Math.cos(ey) * 1.4;
      if (Math.hypot(bx - m.x, bz - m.z) <= R156.arriveR && !blocked(bx, bz)) { x = bx; z = bz; } face = Math.atan2(e.x - x, e.z - z); }
  }
  const b = blocked(x, z); if (b) return { err: b };
  return { x, z, y: ground(x, z), face };
}

/* ---------------- server */
function base() { const b = W.SL_SERVER; return typeof b === "string" && /^https?:\/\//.test(b) ? b.replace(/\/+$/, "") : ""; }
function rid() { let s = ""; const a = "abcdefghijklmnopqrstuvwxyz0123456789"; for (let i = 0; i < 16; i++) s += a[(Math.random() * 36) | 0]; return s; }
function jget(k) { try { return JSON.parse(ls(k) || "null"); } catch (e) { return null; } }
function creds() {
  const c = jget("shinobi_cloud_v1"); if (c && typeof c.code === "string" && typeof c.dev === "string") { const d = jget("sl_eco_w"); return { cc: c.code, dev: c.dev, ...(d && d.wid ? { wid: d.wid } : {}) }; }
  const d = jget("sl_eco_w"); return d && d.wid && d.wsec ? { wid: d.wid, wsec: d.wsec } : null;
}
function tok() { try { const s = W.sessionStorage; return s && (s.getItem("sl_m154_tok") || s.getItem("sl_l149_tok") || s.getItem("sl_l148_tok")); } catch (e) { return null; } }
export async function call(method, path, body) {
  const f = W.fetch || globalThis.fetch; if (typeof f !== "function" || !base()) return { s: 0, j: {} };
  const t = tok(), qs = t ? "?token=" + encodeURIComponent(t) : ""; stats.calls++;
  try { const r = await f.call(W, base() + path + qs, { method, headers: method === "POST" ? { "content-type": "application/json" } : undefined, body: method === "POST" ? JSON.stringify(body || {}) : undefined, cache: "no-store" });
    let j = null; try { j = await r.json(); } catch (e) {} return { s: r.status, j: j || {} }; } catch (e) { return { s: 0, j: {} }; }
}
// an r156 answer; anything else (older server, offline) keeps the feature off
export function take(j, s) {
  if (s !== 200 || !j || j.ok !== true || typeof j.v !== "string" || !/^r156\./.test(j.v)) { if (s !== 0 && s !== 429) { S.ok = false; S.live = false; S.owner = false; } return false; }
  S.ok = true; S.live = j.live === true; S.owner = j.owner === true; S.v = j.v;
  if (typeof j.now === "number") L.skew = j.now - now();
  if (j.me && typeof j.me === "object") { S.me = j.me; paintPanel(); }
  if (Array.isArray(j.zones)) S.zones = j.zones.filter((q) => q && Number.isFinite(q.x) && Number.isFinite(q.z) && q.r > 0).slice(0, 64);
  return true;
}
function owned() { const o = {}; if (S.owner || tok()) { const tl = parseInt(ls("slRaijin156TestL"), 10), td = parseInt(ls("slRaijin156TestDone"), 10); if (tl >= 1) o.testL = tl; if (td >= 0) o.testDone = td; } return o; }
export async function send(act, extra) {
  const c = creds(); if (!c) return { s: 0, j: {} };
  const mid = ls("shinobi_mp_id");
  const r = await call("POST", "/api/r156/" + act, { ...c, ...owned(), ...(extra || {}), ...(mid ? { mid: String(mid).slice(0, 40) } : {}), tx: rid() });
  take(r.j, r.s); if (r.j && r.j.no) stats.srvNo[r.j.no] = (stats.srvNo[r.j.no] | 0) + 1; return r;
}
export async function refresh() { if (S.busy) return null; S.busy = true; try { const c = creds(); const r = c ? await call("POST", "/api/r156/state", { ...c, ...owned() }) : await call("GET", "/api/r156/state"); take(r.j, r.s); return r; } finally { S.busy = false; } }
const NO_TXT = { cool: "Flying Raijin is recharging", chakra: "Not enough chakra", range: "That mark is out of range", dup: "There is already a mark there", locked: "Not unlocked yet", chain: "Too many jumps in a row, catch your breath", lock: "Space-time is unstable, wait a moment", gap: "", nomark: "That mark is gone", pos: "Position out of sync, try again", bounds: "You can't mark outside the map", far: "You threw it too far", bad: "", dead: "", ban: "Flying Raijin is cooling down", combo: "That combination isn't allowed", nohit: "Counter works right after you are hit", duel: "Raijin Escape is off in duels", stage: "", restricted: "That area blocks space-time marks", zone: "That area blocks space-time marks" };
function srvSay(j) { const m = j && NO_TXT[j.no]; if (m) say(m); }
function mastery(n) { if (inDuel() || !(n > 0)) return; try { const M = W.SLMastery154; if (M && typeof M.report === "function" && M.report("tech", n, R156.track)) stats.reported += n; } catch (e) { err(e); } }
function quest(j) {
  if (!j) return;
  if (j.stageUp) { const s = R156_STAGES[(j.stageUp | 0) - 1]; toast("✦ Flying Raijin training: " + (s ? s.name : "stage") + " complete", "good"); sfx("levelup"); }
  if (j.newUn && j.newUn.length) for (const id of j.newUn) { const u = R156_UNLOCKS.find((x) => x.id === id); if (u) toast("✦ Unlocked: " + u.name, "good"); }
}

/* ---------------- actions */
export async function throwKunai() {
  const p = player(), w = why(p, "throw"); if (w) return refuse(w, WHY_TXT[w]);
  if (!has("kunai")) return refuse("locked", "Flying Raijin Kunai is not unlocked yet");
  // on your own kunai: pick it up
  const own = marks().find((m) => Math.hypot(m.x - p.pos.x, m.z - p.pos.z) <= R156.pickRange);
  if (own) { L.pending = true; try { const r = await send("pick", { id: own.id, x: p.pos.x, y: p.pos.y, z: p.pos.z }); if (r.j && r.j.picked) { stats.picks++; sfx("pickup"); toast("Kunai retrieved", "info"); } else srvSay(r.j); return !!(r.j && r.j.picked); } finally { L.pending = false; } }
  const cost = R156_cost("throw", level()); if (cdLeft("throw") > 0) return refuse("cool"); if (!chakraOk(p, cost)) return refuse("chakra", "Not enough chakra");
  const f = flight(p); if (f.stop === "bounds" && Math.hypot(f.x - p.pos.x, f.z - p.pos.z) < 1.3) return refuse("bounds", NO_TXT.bounds);
  L.pending = true; sfx("throw");
  try {
    const near = !!(f.at && Math.hypot(f.at.x - f.x, f.at.z - f.z) <= 3);
    const r = await send("throw", { x: p.pos.x, y: p.pos.y, z: p.pos.z, kx: f.x, ky: f.y, kz: f.z, near: near ? 1 : 0, cur: +p.chakra || 0, max: +p.maxChakra || 0 });
    const j = r.j || {}; if (!j.mark) { srvSay(j); return false; }
    p.chakra = Math.max(0, (+p.chakra || 0) - (+j.cost || 0)); stats.throws++; fxThrow(p, j.mark); mastery(1); quest(j);
    if (j.replaced) toast("Your oldest mark was replaced", "info");
    return true;
  } finally { L.pending = false; }
}
export async function teleport(kind, steps) {
  const p = player(); kind = kind || "tp"; const w = why(p, kind); if (w) return refuse(w, WHY_TXT[w]);
  const K = R156_KINDS[kind] || R156_KINDS.tp; steps = Array.isArray(steps) && steps.length ? steps : [kind];
  const ck = R156_comboOk(steps, level(), done(), needs()); if (ck) return refuse("combo", ck.startsWith("locked") ? "Not unlocked yet" : ck.startsWith("need:") ? needTxt(ck.slice(5)) : NO_TXT.combo);
  const ckind = R156_comboKind(steps), cost = R156_cost(ckind, level(), steps);
  if (cdLeft(ckind) > 0 || cdLeft("tp") > 0 && ckind === "tp") return refuse("cool", NO_TXT.cool);
  if (!chakraOk(p, cost)) return refuse("chakra", NO_TXT.chakra);
  const m = pickMark(p, kind); if (!m) return refuse("nomark", "No mark placed. Throw a kunai first (" + keyLabel(key("throw")) + ")");
  const dist = Math.hypot(m.x - p.pos.x, m.z - p.pos.z), rg = S.me && S.me.range || R156_range(level(), done()); if (dist > rg) return refuse("range", NO_TXT.range + " (" + Math.round(dist) + " m, max " + rg + " m)");
  const a = arrival(p, m, kind); if (a.err) return refuse(a.err, a.err === "notarget" ? "Surprise Attack needs a mark next to an opponent" : "You can't arrive there");
  L.pending = true;
  try {
    const from = { x: p.pos.x, y: p.pos.y, z: p.pos.z };
    const r = await send("tp", { id: m.id, kind, steps, x: from.x, y: from.y, z: from.z, ax: a.x, ay: a.y, az: a.z, hurtMs: now() - L.hurtAt, cur: +p.chakra || 0, max: +p.maxChakra || 0 });
    const j = r.j || {}; if (!j.tp) { srvSay(j); return false; }
    if (!player() || player() !== p || p.dead) return false;
    // move: keep orientation (Surprise Attack / strike / counter turn to face the target), stop falling and knockback
    p.pos.x = a.x; p.pos.z = a.z; p.pos.y = Math.max(a.y, ground(a.x, a.z)); p.vy = 0; p.grounded = true; try { p.knock && p.knock.set && p.knock.set(0, 0, 0); } catch (e) {}
    if (a.face !== null && kind !== "tp" && kind !== "escape") p.yaw = a.face;
    try { const T = TER(); T && typeof T.resolveCollision === "function" && T.resolveCollision(p.pos, p.radius || 0.5); } catch (e) {}
    p.chakra = Math.max(0, (+p.chakra || 0) - (+j.cost || 0));
    L.lastTp = { t: now(), tx: j.tp, kind: ckind, steps, hp0: null, tgt: null }; stats.tps++; if (steps.length > 1 || kind !== "tp") stats.combos++;
    fxTeleport(from, a); sfx("whoosh"); mastery(steps.length > 1 ? 3 : 2); quest(j);
    for (const s of steps.slice(1)) L.queue.push({ s, at: now() + (L.queue.length ? 260 : 60) * (1 + L.queue.length) });
    if (ckind === "strike" || kind === "surprise" || kind === "counter") { const e = nearest(a.x, a.z, 3.5); if (e && e.o) L.lastTp.tgt = { o: e.o, hp: +e.o.hp || 0 }; }
    return true;
  } finally { L.pending = false; }
}
function needs() { let weapon = false, sphere = false, jutsu = true; try { const SH = W.SLSheath; weapon = !!(SH && SH.hasSword && SH.hasSword() && (!SH.drawn || SH.drawn())); } catch (e) {} try { const LG = W.SLLegend148, e = LG && LG.equipped && LG.equipped(); sphere = typeof e === "string" && /^sphere/.test(e); } catch (e) {} return { weapon, sphere, jutsu }; }
function needTxt(n) { return n === "weapon" ? "Draw a sword for that combination" : n === "sphere" ? "Equip Rasengan (Legendary Techniques) for that combination" : "You can't use that now"; }
export function equippedCombo() { const C = (S.me && S.me.combos) || [], i = S.me ? S.me.eq | 0 : 0; return Array.isArray(C[i]) && C[i].length ? C[i] : null; }
export function runCombo() { const c = equippedCombo(); if (!c) { togglePanel(true, "combo"); return refuse("nocombo", "Build a combination in the Flying Raijin panel first"); } return teleport(c[0], c); }
export async function clear(why) { const r = await send("clear", { why: String(why || "clear").slice(0, 12) }); if (r.j && r.j.cleared != null) stats.cleared++; return r; }
export async function saveCombo(slot, steps) {
  const ck = R156_comboOk(steps, level(), done(), null); if (ck) { say(NO_TXT.combo + " (" + ck + ")"); return false; }
  const r = await send("combo", { slot: slot | 0, steps }); if (r.j && r.j.saved) { toast("Combination saved", "good"); return true; } srvSay(r.j); return false;
}
export async function equipCombo(slot) { const r = await send("combo", { slot: slot | 0, equip: 1 }); return !!(r.j && r.j.saved); }

/* ---------------- the frame (inside __slBlk.want): follow-up presses, hits after a strike, Rasengan sync, respawn, counter */
const STEP_KEY = { light: "light", heavy: "heavy", weapon: "heavy", jutsu1: "jutsu1", jutsu2: "jutsu2", jutsu3: "jutsu3", jutsu4: "jutsu4" };
export function frame(p, t) {
  if (!active() || p !== player()) { L.queue.length = 0; return; }
  const hp = +p.hp || 0; if (L.hpPrev !== null && hp < L.hpPrev - 0.01) L.hurtAt = now(); L.hpPrev = hp;
  const dead = !!(p.dead || p.state === "dead"); if (dead && !L.deadPrev && marks().length) clear("respawn").catch(err); L.deadPrev = dead;
  const tn = now();
  while (L.queue.length && L.queue[0].at <= tn) {
    const q = L.queue.shift();
    if (q.s === "rasengan") { try { const LG = W.SLLegend148; if (LG && typeof LG.cast === "function") LG.cast(); } catch (e) { err(e); } continue; }
    const k = STEP_KEY[q.s]; if (k && t && t.pressed) { t.pressed[k] = true; stats.injected++; }
  }
  const T = L.lastTp;
  if (T && T.tgt && tn - T.t < 1800) { const o = T.tgt.o; if (o && (+o.hp || 0) < T.tgt.hp - 0.01) { T.tgt = null; send("hit", { k: "strike", ref: T.tx }).then((r) => quest(r.j)).catch(err); } }
}
function onCast() { const T = L.lastTp; if (!active() || !T || T.rs || now() - T.t > R156.rsyncMs) return; T.rs = 1; send("hit", { k: "rsync", ref: T.tx }).then((r) => quest(r.j)).catch(err); }

/* ---------------- hooks */
export function hookWant() {
  const B = W.__slBlk; if (!B || typeof B.want !== "function") return false; const orig = B.want, on = hg156on("slWrapGuard");
  if (orig.__r156 || (on && (hg156has(orig, "r156") || hg156cap(orig, "__slDepth", "want")))) return true;
  const w = function (p, t, dt) { const out = orig.apply(this, arguments); try { frame(p, t, dt); } catch (e) { err(e); } return out; };
  if (on) hg156mark(w, orig, "__slDepth", "r156"); w.__r156 = 1;
  try { B.want = w; stats.wraps.want = (stats.wraps.want | 0) + 1; return true; } catch (e) { return false; }
}
let busOn = false;
function hookBus() { if (busOn) return; const c = ctx(); if (c && c.bus && typeof c.bus.on === "function") { c.bus.on("l148cast", onCast); busOn = true; } }

/* ---------------- VFX: gold, thin, short; remote marks are dimmer and smaller so nobody's view is blocked */
const GOLD = 0xffc83a, GOLD2 = 0xfff1b0;
function T3() { const c = ctx(); return c && c.T3; }
function scene() { const g = game(); return g && (g.scene || (g.renderer && g.renderer.scene)); }
function emit(at, o) { const g = game(); try { if (g && g.fx && typeof g.fx.emit === "function") { const P = player(), V = P && P.pos && P.pos.constructor ? new P.pos.constructor(at.x, at.y, at.z) : at; g.fx.emit(V, o); } } catch (e) { err(e); } }
function markMesh(m, remote) {
  const T = T3(), sc = scene(); if (!T || !sc || !T.Mesh || !T.MeshBasicMaterial) return null;
  try {
    const grp = T.Group ? new T.Group() : new T.Object3D(); const add = (geo, op) => { const mat = new T.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: op, depthWrite: false, ...(T.AdditiveBlending ? { blending: T.AdditiveBlending } : {}) }); const me = new T.Mesh(geo, mat); grp.add(me); return me; };
    if (T.RingGeometry) { const r = add(new T.RingGeometry(remote ? 0.35 : 0.5, remote ? 0.45 : 0.62, 24), remote ? 0.35 : 0.7); r.rotation.x = -Math.PI / 2; r.position.y = 0.05; }
    if (!remote && T.ConeGeometry) { const k = add(new T.ConeGeometry(0.07, 0.42, 6), 0.95); k.rotation.x = Math.PI; k.position.y = 0.22; }
    grp.position.set(m.x, m.y, m.z); sc.add(grp); return { grp, sc };
  } catch (e) { err(e); return null; }
}
function dropMesh(k) { const h = L.meshes.get(k); if (!h) return; try { h.sc.remove(h.grp); h.grp.traverse && h.grp.traverse((o) => { o.geometry && o.geometry.dispose(); o.material && o.material.dispose(); }); } catch (e) {} L.meshes.delete(k); }
function syncMeshes() {
  const want = new Set(), t = now();
  for (const m of marks()) { const k = "me:" + m.id; want.add(k); if (!L.meshes.has(k)) { const h = markMesh(m, false); if (h) L.meshes.set(k, h); } else { const h = L.meshes.get(k); try { h.grp.rotation.y += 0.03; const left = m.exp - srvNow(); h.grp.visible = left > 3000 || Math.floor(t / 200) % 2 === 0; } catch (e) {} } }
  const g = game(), R = g && g.mp && g.mp.remotes;
  if (R && typeof R.forEach === "function") R.forEach((rp, id) => { try { const v = remoteVx(rp); if (!v) return; v.marks.forEach((m, i) => { const k = "r:" + id + ":" + i; want.add(k); if (!L.meshes.has(k)) { const h = markMesh(m, true); if (h) L.meshes.set(k, h); } else { const h = L.meshes.get(k); h.grp.position.set(m.x, m.y, m.z); } });
    const prev = L.remoteSeq.get(id); if (prev !== undefined && prev !== v.seq && v.tp) fxTeleport(v.tp.from, v.tp.to, true); L.remoteSeq.set(id, v.seq); } catch (e) {} });
  for (const k of [...L.meshes.keys()]) if (!want.has(k)) dropMesh(k);
}
const VX_RE = /^(\d{1,6})\|((?:-?\d{1,4},-?\d{1,4},-?\d{1,4};){0,5})\|(?:(-?\d{1,4}),(-?\d{1,4}),(-?\d{1,4}),(-?\d{1,4}))?$/;
export function remoteVx(rp) {
  const vx = rp && (rp.vx || (rp.s && rp.s.vx) || (rp.view && rp.view.vx) || (rp.last && rp.last.vx)); const s = vx && vx.r156; if (typeof s !== "string" || s.length > 160) return null;
  const m = VX_RE.exec(s); if (!m) return null;
  const marks = m[2].split(";").filter(Boolean).map((q) => { const [x, y, z] = q.split(",").map(Number); return { x, y, z }; });
  const tp = m[3] != null ? { from: { x: +m[3], y: ground(+m[3], +m[4]), z: +m[4] }, to: { x: +m[5], y: ground(+m[5], +m[6]), z: +m[6] } } : null;
  return { seq: +m[1], marks, tp };
}
function fxThrow(p, m) { emit({ x: m.x, y: m.y + 0.3, z: m.z }, { n: 6, color: GOLD, speed: 1.6, up: 1.2, life: 0.35, size: 0.22, gravity: -2, spread: 0.5 }); }
export function fxTeleport(from, to, remote) {
  const n = remote ? 4 : 9;
  emit({ x: from.x, y: (from.y || 0) + 1, z: from.z }, { n, color: GOLD, color2: GOLD2, speed: 3, up: 1.4, life: 0.3, size: remote ? 0.22 : 0.32, gravity: 0, spread: 0.9 });
  emit({ x: to.x, y: (to.y || 0) + 1, z: to.z }, { n: n + 3, color: GOLD2, color2: GOLD, speed: 2.2, up: 1.8, life: 0.4, size: remote ? 0.25 : 0.36, gravity: -1, spread: 0.7 });
  if (!remote) { const D = d(); if (D && D.body && !(W.matchMedia && W.matchMedia("(prefers-reduced-motion: reduce)").matches)) { try { const el = D.createElement("div"); el.className = "r156Warp"; D.body.append(el); setTimeout(() => el.remove(), 320); } catch (e) {} } }
}

/* ---------------- HUD (marks, cooldown, cost) + phone buttons */
function d() { return W.document || null; }
function css() { const D = d(); if (!D || !D.head || D.getElementById("r156Css")) return; const l = D.createElement("link"); l.id = "r156Css"; l.rel = "stylesheet"; try { l.href = new URL("raijin156.css?v=up156", import.meta.url).href; } catch (e) { l.href = "raijin156.css?v=up156"; } D.head.append(l); }
function touchy() { try { return !!(W.matchMedia && W.matchMedia("(pointer: coarse)").matches) || "ontouchstart" in W; } catch (e) { return false; } }
function hudEl() {
  if (L.hud) return L.hud; const D = d(); if (!D || !D.body || !D.createElement) return null;
  const el = D.createElement("div"); el.id = "r156"; el.className = "r156"; el.setAttribute("role", "group"); el.setAttribute("aria-label", "Flying Raijin");
  el.innerHTML = '<div class="r156Info"><b>FLYING RAIJIN</b><span class="r156Marks"></span><span class="r156Cd"></span></div>' +
    '<div class="r156Btns"><button type="button" class="r156B" data-a="throw" aria-label="Throw marking kunai">KUNAI</button><button type="button" class="r156B r156Main" data-a="tp" aria-label="Flying Raijin teleport">RAIJIN</button><button type="button" class="r156B" data-a="combo" aria-label="Equipped combination">COMBO</button><button type="button" class="r156B r156Sm" data-a="panel" aria-label="Flying Raijin panel">⚙</button></div>';
  for (const b of el.querySelectorAll(".r156B")) { const go = (e) => { try { e.preventDefault && e.preventDefault(); e.stopPropagation && e.stopPropagation(); } catch (x) {} press(b.getAttribute("data-a")); }; b.addEventListener("pointerdown", go); b.addEventListener("touchstart", (e) => { try { e.preventDefault(); } catch (x) {} }, { passive: false }); }
  D.body.append(el); return (L.hud = el);
}
let lastHud = "";
export function hud() {
  const p = player(), s = SLg(), show = active() && !!p && !(s && s.playing === false) && has("kunai");
  const el = show ? hudEl() : L.hud; if (!el) return;
  if (!show) { if (lastHud !== "off") { el.className = "r156"; lastHud = "off"; } return; }
  const M = marks(), max = S.me ? S.me.max | 0 || R156_marks(level(), done()) : 1, cd = Math.ceil(cdLeft("tp") / 100) / 10, cost = R156_cost("tp", level());
  const k = [M.length, max, cd, cost, touchy(), has("tp"), L.msg && now() - L.msgT < 2000 ? L.msg : ""].join("|"); if (k === lastHud) return; lastHud = k;
  el.className = "r156 on" + (touchy() ? " touch" : "") + (has("tp") ? "" : " notp");
  const q = (c) => el.querySelector(c);
  q(".r156Marks").textContent = "Marks " + M.length + "/" + max + " · " + cost + " chakra";
  q(".r156Cd").textContent = cd > 0 ? "Recharging " + cd.toFixed(1) + " s" : has("tp") ? keyLabel(key("tp")) : "Teleport: Lv 50 + training";
}

/* ---------------- the Flying Raijin panel: mastery, marks, targets, costs, cooldowns, unlocks, training, combinations */
export function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]); }
const STEP_NAME = { tp: "Flying Raijin", surprise: "Surprise Attack", escape: "Raijin Escape", counter: "Raijin Counter", light: "Light strike", heavy: "Heavy strike", weapon: "Sword cut", rasengan: "Rasengan", jutsu1: "Jutsu slot 1", jutsu2: "Jutsu slot 2", jutsu3: "Jutsu slot 3", jutsu4: "Jutsu slot 4" };
export function panelHtml() {
  const Lv = level(), dn = done(), me = S.me || {}, Q = me.Q || R156_newQ(), M = marks(), un = R156_unlocked(Lv, dn);
  const stg = R156_STAGES.map((s) => { const cur = (Q.st | 0) === s.n && dn < 5, ok = dn >= s.n; const g = Object.keys(s.goals).map((k) => esc(k) + " " + Math.min(Q.c[k] | 0, s.goals[k]) + "/" + s.goals[k]).join(" · ");
    return '<li class="' + (ok ? "ok" : cur ? "cur" : "") + '"><b>' + s.n + ". " + esc(s.name) + "</b> <small>(Lv " + s.L + ")</small><br><span>" + esc(s.tip) + "</span>" + (cur ? "<em>" + g + (Lv < s.L ? " · needs Lv " + s.L : "") + "</em>" : "") + "</li>"; }).join("");
  const unl = R156_UNLOCKS.map((u) => '<li class="' + (un.includes(u.id) ? "ok" : "") + '"><b>Lv ' + u.L + "</b> " + esc(u.name) + (u.done ? " <small>(training " + Math.min(dn, u.done) + "/" + u.done + ")</small>" : "") + "</li>").join("");
  const kinds = Object.keys(R156_KINDS).map((k) => "<tr><td>" + esc(STEP_NAME[k] || (k === "throw" ? "Kunai throw" : k === "strike" ? "Teleporting Strike" : k === "weapon" ? "Weapon combo" : k === "rasengan" ? "Flying Raijin Rasengan" : k)) + "</td><td>" + R156_cost(k, Lv) + "</td><td>" + (R156_cd(k, Lv) / 1000).toFixed(1) + " s</td><td>" + (cdLeft(k) > 0 ? (cdLeft(k) / 1000).toFixed(1) + " s" : "ready") + "</td></tr>").join("");
  const p = player(), tg = M.map((m) => { const dd = p && p.pos ? Math.round(Math.hypot(m.x - p.pos.x, m.z - p.pos.z)) : 0, e = nearest(m.x, m.z, 4); return '<li class="' + (L.sel === m.id ? "sel" : "") + '" data-sel="' + m.id + '">Mark ' + m.id + " · " + dd + " m · " + Math.max(0, Math.round((m.exp - srvNow()) / 1000)) + " s" + (e ? " · near " + esc(e.name) : "") + "</li>"; }).join("") || "<li>No marks. Throw a kunai (" + esc(keyLabel(key("throw"))) + ").</li>";
  const C = me.combos || [], eq = me.eq | 0;
  const combos = [0, 1, 2, 3].map((i) => { const c = C[i] || []; return '<div class="r156Slot' + (i === eq && c.length ? " eq" : "") + '" data-slot="' + i + '"><b>Slot ' + (i + 1) + "</b> " + (c.length ? c.map((s) => esc(STEP_NAME[s] || s)).join(" → ") : "<i>empty</i>") + ' <button type="button" class="r156Eq" data-eq="' + i + '"' + (c.length ? "" : " disabled") + ">Equip</button></div>"; }).join("");
  const leads = R156_LEADS.map((s) => '<option value="' + s + '"' + (R156_has(R156_KINDS[s].un, Lv, dn) && R156_has("tp", Lv, dn) ? "" : " disabled") + ">" + esc(STEP_NAME[s]) + "</option>").join("");
  const fol = '<option value="">(none)</option>' + Object.keys(R156_STEPS).map((s) => '<option value="' + s + '"' + (R156_has(R156_STEPS[s].un, Lv, dn) ? "" : " disabled") + ">" + esc(STEP_NAME[s]) + "</option>").join("");
  const title = R156_has("master", Lv, dn) ? '<div class="r156Title">✦ Flying Raijin Master ✦</div>' : "";
  return '<div class="r156Card" role="dialog" aria-label="Flying Raijin"><button type="button" class="r156X" aria-label="Close">×</button><h2>Flying Raijin</h2>' + title +
    '<div class="r156Top"><div><small>Mastery (Tanto track)</small><b>Lv ' + Lv + " / 1000</b></div><div><small>Training</small><b>" + dn + " / 5</b></div><div><small>Marks</small><b>" + M.length + " / " + (me.max || R156_marks(Lv, dn)) + "</b></div><div><small>Range</small><b>" + (me.range || R156_range(Lv, dn)) + " m</b></div><div><small>Mark life</small><b>" + Math.round((me.ttl || R156_ttl(Lv)) / 1000) + " s</b></div></div>" +
    '<section><h3>Targets</h3><ul class="r156Tg">' + tg + '</ul><button type="button" class="r156Clr">Clear all marks</button></section>' +
    '<section><h3>Chakra and cooldowns</h3><table class="r156T"><tr><th>Action</th><th>Chakra</th><th>Cooldown</th><th>Now</th></tr>' + kinds + "</table><small>At most " + R156_chainN(Lv) + " teleports in " + R156.chainWinMs / 1000 + " s. Not while charging chakra.</small></section>" +
    '<section><h3>Training: Flying Raijin</h3><ol class="r156Q">' + stg + "</ol></section>" +
    '<section><h3>Unlocks</h3><ul class="r156U">' + unl + "</ul></section>" +
    '<section class="r156Ed"><h3>Combinations</h3>' + combos + '<div class="r156Mk"><select class="r156S0" aria-label="Lead">' + leads + '</select><select class="r156S1" aria-label="Follow-up 1">' + fol + '</select><select class="r156S2" aria-label="Follow-up 2"' + (R156_has("adv", Lv, dn) ? "" : " disabled") + ">" + fol + '</select><select class="r156Sl" aria-label="Slot"><option value="0">Slot 1</option><option value="1">Slot 2</option><option value="2">Slot 3</option><option value="3">Slot 4</option></select><button type="button" class="r156Sv">Save</button></div><small class="r156Why"></small></section>' +
    '<section><h3>Keys</h3><div class="r156Keys"></div></section></div>';
}
let panelTab = "";
export function togglePanel(force, tab) {
  const D = d(); if (!D || !D.body) return false; if (tab) panelTab = tab;
  const open = force === true || (force !== false && !L.panel); if (!open) { if (L.panel) { L.panel.remove(); L.panel = null; } return true; }
  if (!active()) return false;
  if (!L.panel) { const el = D.createElement("div"); el.className = "r156P"; D.body.append(el); L.panel = el; el.addEventListener("click", panelClick); el.addEventListener("change", panelChange); }
  paintPanel(true); refresh().catch(err); return true;
}
export function paintPanel(force) {
  const el = L.panel; if (!el) return;
  el.innerHTML = panelHtml();
  const k = el.querySelector(".r156Keys"); if (k) for (const a of Object.keys(DEFAULT_KEYS)) { const b = (W.document).createElement("button"); b.type = "button"; b.className = "r156Key"; b.setAttribute("data-key", a); b.textContent = ({ throw: "Throw / pick up kunai", tp: "Flying Raijin", combo: "Equipped combination", panel: "This panel" })[a] + ": " + keyLabel(key(a)); k.append(b); }
  if (k) { const p = (W.document).createElement("button"); p.type = "button"; p.className = "r156Key"; p.setAttribute("data-pad", "1"); p.textContent = "Controller button " + pad() + " (tap teleport, hold throw, double tap combo)"; k.append(p); }
  if (panelTab === "combo") { const e = el.querySelector(".r156Ed"); try { e && e.scrollIntoView && e.scrollIntoView(); } catch (x) {} panelTab = ""; }
}
function editorSteps(el) { const v = (c) => { const s = el.querySelector(c); return s && !s.disabled ? s.value : ""; }; return [v(".r156S0"), v(".r156S1"), v(".r156S2")].filter(Boolean); }
function panelChange() { const el = L.panel; if (!el) return; const w = el.querySelector(".r156Why"), ck = R156_comboOk(editorSteps(el), level(), done(), needs()); if (w) w.textContent = ck ? "Not allowed: " + ck : "Chakra " + R156_cost(R156_comboKind(editorSteps(el)), level(), editorSteps(el)) + " · cooldown " + (R156_cd(R156_comboKind(editorSteps(el)), level()) / 1000).toFixed(1) + " s"; }
function panelClick(ev) {
  const t = ev.target, el = L.panel; if (!t || !el) return; const g = (a) => t.getAttribute && t.getAttribute(a);
  if (t.classList.contains("r156X") || t === el) return togglePanel(false);
  if (t.classList.contains("r156Clr")) return clear("panel").catch(err);
  if (g("data-sel") != null) { const id = +g("data-sel"); L.sel = L.sel === id ? -1 : id; return paintPanel(); }
  if (g("data-eq") != null) return equipCombo(+g("data-eq")).catch(err);
  if (t.classList.contains("r156Sv")) { const sl = el.querySelector(".r156Sl"); return saveCombo(sl ? +sl.value : 0, editorSteps(el)).catch(err); }
  if (g("data-pad")) { setPad((pad() + 1) % 16); return paintPanel(); }
  const a = g("data-key"); if (a) { t.textContent = "Press a key…"; capture = (c) => { const r = rebind(a, c); paintPanel(); if (/^taken/.test(r)) say("That key is used by " + r.slice(6)); }; }
}

/* ---------------- Settings rows (the game's own Controls list) */
function settingsRow() {
  const R = W.slSettingsRows; if (!R || typeof R.add !== "function" || R.__r156) return; R.__r156 = 1;
  R.add("controls", (o) => {
    try { if (killed() || !active()) return null;
      const h = o.h, b = h("button", { type: "button", class: "fsBtn fsKey", "data-action": "raijin156" }, "Keys…");
      b.onclick = () => togglePanel(true);
      return o.row("Flying Raijin", "Throw " + keyLabel(key("throw")) + " · teleport " + keyLabel(key("tp")) + " · combo " + keyLabel(key("combo")) + " · panel " + keyLabel(key("panel")) + " · controller button " + pad() + ". Change them in the Flying Raijin panel.", b);
    } catch (e) { err(e); return null; }
  });
}

/* ---------------- boot */
let hookT = 0, hudT = 0, meshT = 0;
function loop() {
  try {
    const t = now();
    if (t >= S.nextFetch) { S.nextFetch = t + (S.live ? 90000 : 60000); refresh().catch(err); }
    if (t - hookT > 3000) { hookT = t; hookWant(); hookBus(); settingsRow(); }
    if (active()) { padTick(padState(), t); if (t - meshT > 50) { meshT = t; syncMeshes(); } } else { L.queue.length = 0; if (L.meshes.size) for (const k of [...L.meshes.keys()]) dropMesh(k); if (L.panel) togglePanel(false); }
    if (t - hudT > 150) { hudT = t; hud(); if (L.panel && t % 1000 < 160) paintPanelSoft(); }
  } catch (e) { err(e); }
  W.requestAnimationFrame ? W.requestAnimationFrame(loop) : setTimeout(loop, 50);
}
function paintPanelSoft() { const el = L.panel; if (!el) return; const D = d(); const a = D && D.activeElement; if (a && el.contains(a) && a.tagName === "SELECT") return; paintPanel(); }
export const API = { VERSION: VER, CORE: { R156, R156_VERSION, R156_KINDS, R156_STEPS, R156_UNLOCKS, R156_STAGES, R156_cost, R156_cd, R156_marks, R156_range, R156_ttl, R156_comboOk, R156_comboKind, R156_chainOk }, S, L, stats, active, killed, level, done, has, keys, key, keyLabel, rebind, pad, setPad, usedBy, press, padTick, throwKunai, teleport, runCombo, clear, saveCombo, equipCombo, marks, pickMark, arrival, flight, blocked, bound, why, frame, refresh, take, send, hookWant, remoteVx, togglePanel, panelHtml, hud };
export function boot() {
  if (W.__r156Booted) return; W.__r156Booted = true; W.SLRaijin156 = API; css();
  const D = d(); if (D && D.addEventListener) D.addEventListener("keydown", onKey, true);
  loop();
}
if (typeof window !== "undefined" && !W.__r156NoBoot) boot();
