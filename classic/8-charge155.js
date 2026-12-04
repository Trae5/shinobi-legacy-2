/* up155 Manual Chakra Charging (client).
   Hold C (PC, rebindable), hold the CHARGE CHAKRA button (phones) or hold a controller button (default 10, the left stick
   click; configurable) to charge chakra. Release stops at once. While charging you walk slowly and cannot use jutsu,
   attacks, throws, pills or jumps; any damage, stun, hurt or death interrupts it. When the feature is live, charging
   REPLACES passive chakra regen (the per-frame regen game.js adds is undone exactly). When it is not live, or switched off
   on this device, nothing here touches chakra and the game plays exactly as before.
   Server (srv201, /api/c155/*): owns the live flag (chargeLive, owner actions charge_on / charge_off / charge_view) and
   checks every tick's gain against the shared core155 formula with the up154 mastery numbers. A rejected gain is taken back.
   Mastery: window.SLMastery154.chakra() gives efficiency, control and the unlocked aura (ember/tide/storm/crown); each charge
   of 1.5 s or more is reported once with SLMastery154.report("charge", 1).
   Hooks (hg155 guard, the hg153/hg154 pattern: never wrap twice, never past depth 32):
     globalThis.__slBlk.want(player, input, dt)   every frame of the local player (original always runs, result unchanged)
     game.powers.speedMul()                        slow walk while charging (original result times the charge multiplier)
     window.__slInjVx(s)                           presence: s.c155 = "<tier><pose letter><aura letter>" for remotes
   Switches: localStorage.slCharge155 = "0" or window.__slCharge155 = false turns it off on this device.
   Keys: Stats moves from C to Shift+C once, only if it was still the default C (put back if the feature is switched off).
   game.js is not edited. Save: nothing new in the profile. */
const W = typeof window !== "undefined" ? window : globalThis;
export const VER = "up155.1";

// -- core155 begin --
// up155 Manual Chakra Charging: the numbers the client and the server share. The server uses the same text (srv201) to
// decide how much a charge may give; the client uses it to feel instant. Mastery values come from up154 M154_chakra().
const C155_VERSION = "c155.1";
const C155 = {
  baseRate: 0.15,      // share of max chakra gained per second of charging at full ramp (empty to full in about 7 s)
  effCap: 0.2,         // up154 chargeEff is capped at +20% (same cap as M154_FX_CAP.chargeEff)
  ctlCap: 0.15,        // up154 control is capped at +15%
  rampS: 0.6,          // seconds from press to full charging speed (control shortens it, never below 0.3 s)
  moveMul: 0.35,       // walking speed while charging (control adds up to +0.15, so never above half speed)
  slack: 1.3,          // server tolerance for timing jitter on a tick
  slackAbs: 2,         // plus a flat 2 chakra per tick for rounding
  maxDt: 1.5,          // seconds one tick may cover at most (a frozen tab cannot bank a big charge)
  tickMs: 500,         // client tick interval
  tickMin: 150,        // server: ticks closer than this are spam
  ttl: 4000,           // server: a session with no tick for this long has ended (disconnect)
  startGap: 250,       // server: a new start this soon after the last stop is spam
  strikes: 20,         // server: this many spam strikes in a minute -> 30 s cool-off
  coolMs: 30000,
  maxCap: 100000,      // max chakra the server accepts as a claim
  maxDrift: 0.25       // max chakra may change by at most 25% inside one session (a level-up or a pill)
};
const C155_STATES = ["idle", "run"];                       // charging is allowed only from these player states
const C155_STOPS = ["release", "hit", "dead", "stun", "action", "leave", "menu", "full", "air", "off", "srv"];
// up154 aura unlock -> pose
const C155_POSES = { base: "stand", ember: "focus", tide: "advanced", storm: "meditate", crown: "meditate" };
const C155_ORDER = ["base", "ember", "tide", "storm", "crown"];
function C155_num(v, lo, hi, d) { v = +v; if (!isFinite(v)) return d; return Math.max(lo, Math.min(hi, v)); }
function C155_ck(ck) {
  ck = ck && typeof ck === "object" ? ck : {};
  const anims = Array.isArray(ck.anims) ? ck.anims.filter((a) => C155_ORDER.includes(a)) : [];
  if (!anims.includes("base")) anims.unshift("base");
  return { L: C155_num(ck.L, 1, 1000, 1) | 0, chargeEff: C155_num(ck.chargeEff, 0, C155.effCap, 0), control: C155_num(ck.control, 0, C155.ctlCap, 0), anims };
}
function C155_rate(ck) { return C155.baseRate * (1 + C155_ck(ck).chargeEff); }
function C155_rampS(ck) { return Math.max(0.3, C155.rampS * (1 - 2 * C155_ck(ck).control)); }
function C155_ramp(heldS, ck) { return Math.max(0, Math.min(1, (+heldS || 0) / C155_rampS(ck))); }
function C155_move(ck) { return C155.moveMul + C155_ck(ck).control; }
// chakra gained in one frame of dt seconds, heldS seconds into the hold, never past max
function C155_gain(cur, max, dt, heldS, ck) {
  max = C155_num(max, 0, C155.maxCap, 0); cur = C155_num(cur, 0, max, 0); dt = C155_num(dt, 0, C155.maxDt, 0);
  return Math.min(max - cur, C155_rate(ck) * max * dt * C155_ramp(heldS, ck));
}
// the most the server accepts for one tick covering dtS seconds
function C155_allowed(max, dtS, ck) { return C155_rate(ck) * C155_num(max, 0, C155.maxCap, 0) * C155_num(dtS, 0, C155.maxDt, 0) * C155.slack + C155.slackAbs; }
// VFX tier by chakra share: 0 particles, 1 aura, 2 stronger energy, 3 full aura
function C155_tier(pct) { pct = C155_num(pct, 0, 1, 0); return pct < 0.25 ? 0 : pct < 0.5 ? 1 : pct < 0.75 ? 2 : 3; }
// the aura a player shows: their pick if unlocked, else the best unlocked one
function C155_aura(anims, pick) { const a = C155_ck({ anims }).anims; if (pick && a.includes(pick)) return pick; let best = "base"; for (const k of C155_ORDER) if (a.includes(k)) best = k; return best; }
function C155_pose(aura) { return C155_POSES[aura] || "stand"; }
// -- core155 end --

/*hg155{ wrap guard: copy of hg154 with 155 tags */function hg155on(k){try{var v=W.localStorage&&W.localStorage.getItem(k);return v!=="0"&&v!=="off";}catch(e){return true;}}function hg155has(f,t){for(var i=0;f&&i<64;i++,f=f._sl155in)if(f._sl155===t||f["__"+t])return true;return false;}function hg155cap(f,dk,t){if(f&&(f[dk]|0)>=32){if(!hg155cap[t]){hg155cap[t]=1;try{console.warn("up155: "+t+" hook chain at the depth cap, not wrapping again");}catch(e){}}return true;}return false;}function hg155mark(w,f,dk,t){if(f)for(var k of Object.keys(f))if(k.startsWith("__"))w[k]=f[k];w[dk]=(f?(f[dk]|0):0)+1;w._sl155=t;w._sl155in=f||null;return w;}/*}hg155*/
export const HG = { on: hg155on, has: hg155has, cap: hg155cap, mark: hg155mark };

/*fx160{ up160: a charge never outlives a lost keyup or an open panel. Kill switch: localStorage slCharge160Fix = "0"/"off" */
function fx160on() { try { const v = W.localStorage && W.localStorage.getItem("slCharge160Fix"); return v !== "0" && v !== "off"; } catch (e) { return true; } }
export const FX160 = { busy: false, reentry: 0, menu: 0, wd: 0, stall: 0, cap: 0, capped: 0, slow: 0, maxMs: 0, keyupWin: 0 };
function menu160() { try { const s = W.SL; if (s && (s.menuOpen === true || (s.input && s.input.enabled === false))) return true; const K = W.SLSkills; if (K && typeof K.isOpen === "function" && K.isOpen()) return true; } catch (e) {} return false; }
function hr160() { try { return W.performance && W.performance.now ? W.performance.now() : Date.now(); } catch (e) { return Date.now(); } }
function keyup160(ev) { if (!fx160on() || !ev || ev.type !== "keyup") return; if (ev.code === key().replace(/^Shift\+/, "") && L.keyDown) { L.keyDown = false; FX160.keyupWin++; } }
/*}fx160*/

/* ---------------- state */
export const stats = { frames: 0, gained: 0, undone: 0, sessions: 0, stops: {}, ticks: 0, clipped: 0, wraps: {}, calls: 0, errors: 0, lastErr: "", migrated: 0, reported: 0 };
export const S = { ok: false, live: false, owner: false, v: "", nextFetch: 0, busy: false };
export const L = { key: null, pad: null, keyDown: false, touch: false, padDown: false, sess: null, lastC: null, lastT: 0, latch: false, aura: null, color: null, hud: null, msg: "" };
function err(e) { stats.errors++; try { stats.lastErr = String(e && e.message || e).slice(0, 200); } catch (x) {} }
function ls(k) { try { return W.localStorage ? W.localStorage.getItem(k) : null; } catch (e) { return null; } }
function lsSet(k, v) { try { W.localStorage && (v === null ? W.localStorage.removeItem(k) : W.localStorage.setItem(k, v)); } catch (e) {} }
export function killed() { if (W.__slCharge155 === false) return true; const v = ls("slCharge155"); return v === "0" || v === "off"; }
export function active() { return !killed() && S.ok && (S.live || S.owner); } // owner previews while the server flag is off
const SLg = () => W.SL || null;
const game = () => { const s = SLg(); return (s && s.game) || W.__SL2game || null; };
const player = () => { const g = game(); return (g && g.player) || null; };
function now() { return Date.now(); }
function mastery() { try { const M = W.SLMastery154; if (M && typeof M.chakra === "function" && (!M.visible || M.visible())) return C155_ck(M.chakra()); } catch (e) { err(e); } return C155_ck(null); }
function inDuel() { try { const M = W.SLMastery154; if (M && typeof M.inDuel === "function") return !!M.inDuel(); } catch (e) {} try { const g = game(); return !!(g && g.mp && g.mp.duel); } catch (e) { return false; } }

/* ---------------- keys */
const KEY_LS = "slCharge155Key", PAD_LS = "slCharge155Pad", MIG_LS = "slCharge155Mig";

function sk160on() { try { const v = W.localStorage && W.localStorage.getItem("slStatsKey160"); return v !== "0" && v !== "off"; } catch (e) { return true; } } /*sk160: Stats is Shift+C, plain C is Chakra Charging only. Kill switch: localStorage slStatsKey160 = "0"/"off" */
function shift160() { try { const i = W.SL && W.SL.input; return !!(i && i.shiftT); } catch (e) { return false; } }
export const DEFAULT_KEY = "KeyC", DEFAULT_PAD = 10;
export function key() { if (L.key) return L.key; return (L.key = ls(KEY_LS) || DEFAULT_KEY); }
export function pad() { if (L.pad !== null) return L.pad; const v = parseInt(ls(PAD_LS), 10); return (L.pad = v >= 0 && v <= 31 ? v : DEFAULT_PAD); }
export function setPad(n) { n = parseInt(n, 10); if (!(n >= 0 && n <= 31)) return "bad"; L.pad = n; lsSet(PAD_LS, String(n)); return "ok"; }
export function codeOf(ev) { const c = ev && ev.code || ""; if (!c || /^(Shift|Alt|Control|Meta)/.test(c)) return ""; return (ev.shiftKey ? "Shift+" : "") + c; }
function keysObj() { const s = SLg(); return s && s.settings && s.settings.keys; }
function usedBy(code) {
  try { const k = keysObj(); if (k) for (const [a, c] of Object.entries(k)) if (c === code) return a; } catch (e) {}
  try { const SH = W.SLSheath; if (SH && typeof SH.key === "function" && SH.key() === code) return "sheath"; } catch (e) {}
  try { const RJ = W.SLRaijin156; if (RJ && typeof RJ.keys === "function") for (const [a, c] of Object.entries(RJ.keys())) if (c === code) return "raijin " + a; } catch (e) {} /*r156 used*/
  return null;
}
export function rebind(code) {
  if (!code || code === "Escape") return "cancel"; if (code === key()) return "ok";
  const u = usedBy(code); if (u) return "taken:" + u;
  L.key = code; lsSet(KEY_LS, code); return "ok";
}
const KN = { Semicolon: ";", Quote: "'", Backslash: "\\", Slash: "/", Comma: ",", Period: ".", Minus: "-", Equal: "=", BracketLeft: "[", BracketRight: "]", Backquote: "`", Space: "Space" };
export function keyLabel(code = key()) { const sh = /^Shift\+/.test(code), c = code.replace(/^Shift\+/, ""); return (sh ? "Shift+" : "") + (KN[c] || c.replace(/^Key/, "").replace(/^Digit/, "")); }
function save() { try { const S2 = SLg(); if (S2 && typeof S2.saveSettings === "function") S2.saveSettings(); else { const R = W.slSettingsRows; R && R.saveSettings && R.saveSettings(); } } catch (e) {} }
// Stats: C -> Shift+C, only when still on the default C; put back when the feature is off and we were the one who moved it
export function migrate() {
  const k = keysObj(); if (!k) return false;
  // shelved partners (pt_data duo1) own Shift+C when they are switched back on: then Stats is never moved
  if (active() && W.SL_PARTNERS_ENABLED === true) return false;
  if (sk160on()) { if (W.SL_PARTNERS_ENABLED === true) return false; if (k.stats === "KeyC") { k.stats = "Shift+KeyC"; lsSet(MIG_LS, "1"); stats.migrated++; save(); return true; } return false; } /*sk160: always, charge on or off, never moved back*/
  if (active()) { if (k.stats === "KeyC" && key() === "KeyC") { k.stats = "Shift+KeyC"; lsSet(MIG_LS, "1"); stats.migrated++; save(); return true; } return false; }
  if (ls(MIG_LS) === "1" && k.stats === "Shift+KeyC") { k.stats = "KeyC"; lsSet(MIG_LS, null); save(); return true; }
  return false;
}
function typing(ev) { const t = ev.target, tag = t && t.tagName; return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || !!(t && t.isContentEditable); }
let capture = null;
export function onKey(ev) {
  if (!ev) return;
  if (ev.type === "keydown" && capture) { const c = codeOf(ev); if (!c && ev.code !== "Escape") return; const f = capture; capture = null; ev.preventDefault && ev.preventDefault(); ev.stopImmediatePropagation && ev.stopImmediatePropagation(); f(ev.code === "Escape" ? "Escape" : c); return; }
  if (ev.type === "keyup") { if (ev.code === key().replace(/^Shift\+/, "")) L.keyDown = false; return; }
  if (ev.type === "keydown" && ev.code === "KeyC" && sk160on()) migrate(); /*sk160: before the game reads its keys (window bubble)*/
  if (ev.type !== "keydown" || !active() || ev.ctrlKey || ev.metaKey || ev.altKey || typing(ev)) return;
  if (codeOf(ev) === key() && !(sk160on() && !/^Shift\+/.test(key()) && shift160())) { L.keyDown = true; if (!ev.repeat) L.latch = false; }
}
function blur() { L.keyDown = false; L.touch = false; L.padDown = false; }
function padHeld() {
  try { const n = W.navigator, gp = n && n.getGamepads ? n.getGamepads() : null; if (!gp) return false;
    for (const g of gp) if (g && g.buttons && g.buttons[pad()] && g.buttons[pad()].pressed) return true; } catch (e) {}
  return false;
}
export function held() { return !!(L.keyDown || L.touch || (L.padDown = padHeld())); }

/* ---------------- the frame (inside __slBlk.want) */
const BLOCK = ["jutsu1", "jutsu2", "jutsu3", "jutsu4", "jutsu5", "jutsu6", "jutsu7", "jutsu8", "jutsu9", "jutsu10", "light", "heavy", "throw", "pill", "jump", "dodge", "interact", "origin"];
export function canStart(p) {
  if (!p || p.dead || p.state === "dead") return "dead";
  if ((+p.stunT || 0) > 0 || p.state === "stunned" || p.state === "hurt") return "stun";
  if (!C155_STATES.includes(String(p.state || "idle"))) return "action";
  if (p.grounded === false) return "air";
  if (p.blocking) return "action";
  try { const s = SLg(); if (s && s.playing === false) return "menu"; } catch (e) {}
  if (fx160on() && menu160()) return "menu"; /*fx160*/
  return "";
}
export function frame(p, t, dt) { /*fx160: no re-entrancy, panel stop, frame-budget watchdog, session cap */
  if (!fx160on()) return frame0(p, t, dt);
  if (FX160.busy) { FX160.reentry++; return; }
  FX160.busy = true; const a = hr160();
  try {
    if (menu160()) { if (L.keyDown || L.touch) { L.keyDown = false; L.touch = false; } if (L.sess && p === player()) { stop("menu"); L.latch = true; FX160.menu++; } }
    else if (L.sess && now() - L.sess.t0 > 120000) { stop("cap"); L.latch = true; L.keyDown = false; FX160.cap++; }
    return frame0(p, t, dt);
  } finally {
    FX160.busy = false; const ms = hr160() - a; if (ms > FX160.maxMs) FX160.maxMs = ms;
    if (ms > 8) { if (++FX160.slow >= 3 && L.sess) { stop("wd"); L.latch = true; L.keyDown = false; FX160.wd++; FX160.slow = 0; } } else FX160.slow = 0;
  }
}
function frame0(p, t, dt) {
  stats.frames++; dt = C155_num(dt, 0, 0.25, 0);
  if (!active() || p !== player()) { if (L.sess && p === player()) stop("off"); L.lastC = null; return; }
  const max = +p.maxChakra || 0, tNow = now();
  // 1) undo this frame's passive regen exactly (game.js added min(max, c + regen*dt))
  const r = p.d && +p.d.chakraRegen || 0;
  if (r > 0) {
    // with last frame's value the undo is exact; on the first frame (or after a gap) take back r*dt unless at max,
    // where game.js clamped and nothing (or less) was added
    const c = +p.chakra || 0, u = L.lastC !== null && tNow - L.lastT < 500 ? Math.min(r * dt, Math.max(0, c - L.lastC)) : (c < max - 1e-9 ? Math.min(r * dt, c) : 0);
    if (u > 0) { p.chakra = c - u; stats.undone += u; }
  }
  // 2) charge
  const why = canStart(p), h = held();
  if (L.sess) {
    const sp = L.sess;
    if (!h) stop("release");
    else if (why) stop(why);
    else if ((+p.hp || 0) < sp.hp - 0.001) stop("hit");
    else {
      sp.heldS += dt; const g = C155_gain(p.chakra, max, dt, sp.heldS, sp.ck);
      if (g > 0) { p.chakra += g; sp.acc += g; sp.total += g; stats.gained += g; }
      sp.hp = +p.hp || 0;
      if (p.chakra >= max - 1e-6) { p.chakra = max; stop("full"); L.latch = true; }
    }
  } else if (h && !why && !L.latch && (+p.chakra || 0) < max - 1e-6) start(p);
  if (!h) L.latch = false;
  if (L.sess && t && t.pressed) for (const k of BLOCK) if (t.pressed[k]) t.pressed[k] = false;
  L.lastC = +p.chakra || 0; L.lastT = tNow;
}
function start(p) {
  const ck = mastery();
  L.sess = { t0: now(), heldS: 0, acc: 0, total: 0, hp: +p.hp || 0, ck, aura: C155_aura(ck.anims, ls("slCharge155Aura")), sid: rid(), seq: 0, lastTick: now(), pending: [] };
  stats.sessions++; const sid = L.sess.sid;
  const q = send("start", { sid, max: +p.maxChakra || 0, cur: +p.chakra || 0 });
  // the server said no (cooling down, too soon, dead): end it here too; the stop takes back anything gained meanwhile
  if (q && q.then) q.then((r) => { if (r && r.s === 200 && r.j && r.j.charging === false && L.sess && L.sess.sid === sid) { stop("srv"); L.latch = true; } });
}
export function stop(why) {
  const sp = L.sess; if (!sp) return; L.sess = null; stats.stops[why] = (stats.stops[why] | 0) + 1;
  flushTick(sp, true, why);
  if ((now() - sp.t0) / 1000 >= 1.5 && sp.total > 0 && !inDuel()) { try { const M = W.SLMastery154; if (M && typeof M.report === "function") { M.report("charge", 1); stats.reported++; } } catch (e) { err(e); } }
  if (why === "hit" || why === "stun") L.msg = "Charge interrupted"; else if (why === "full") L.msg = "Chakra full";
}
export function charging() { return !!L.sess; }
export function moveMul() { return L.sess ? C155_move(L.sess.ck) : 1; }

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
// a c155 answer; anything else (older server without the block, offline) leaves the feature off: passive regen as before
export function take(j, s) {
  if (s !== 200 || !j || j.ok !== true || typeof j.v !== "string" || !/^c155\./.test(j.v)) { if (s !== 0 && s !== 429) { S.ok = false; S.live = false; S.owner = false; } return false; }
  S.ok = true; S.live = j.live === true; S.owner = j.owner === true; S.v = j.v; return true;
}
export async function refresh() { if (S.busy) return null; S.busy = true; try { const r = await call("GET", "/api/c155/state"); take(r.j, r.s); return r; } finally { S.busy = false; } }
function send(act, extra) {
  const c = creds(); if (!c) return null;
  const mid = ls("shinobi_mp_id");
  return call("POST", "/api/c155/" + act, { ...c, ...extra, ...(mid ? { mid: String(mid).slice(0, 40) } : {}), tx: rid() }).then((r) => { take(r.j, r.s); if (r.j && typeof r.j.clip === "number" && r.j.clip > 0) undo(r.j.clip); return r; }).catch(err);
}
function undo(n) { const p = player(); if (!p) return; n = Math.max(0, +n || 0); p.chakra = Math.max(0, (+p.chakra || 0) - n); if (L.lastC !== null) L.lastC = p.chakra; stats.clipped += n; }
function flushTick(sp, end, why) {
  const p = player(), t = now(); if (!sp || (!end && t - sp.lastTick < C155.tickMs)) return;
  const n = sp.acc; sp.acc = 0; sp.lastTick = t; stats.ticks++;
  send(end ? "stop" : "tick", { sid: sp.sid, seq: ++sp.seq, n: Math.round(n * 1000) / 1000, max: p ? +p.maxChakra || 0 : 0, cur: p ? +p.chakra || 0 : 0, ...(end ? { why: String(why || "release").slice(0, 12) } : {}) });
}

/* ---------------- hooks */
export function hookWant() {
  const B = W.__slBlk; if (!B || typeof B.want !== "function") return false; const orig = B.want, on = hg155on("slWrapGuard");
  if (orig.__c155 || (on && (hg155has(orig, "c155") || hg155cap(orig, "__slDepth", "want")))) return true;
  const w = function (p, t, dt) { const out = orig.apply(this, arguments); try { frame(p, t, dt); } catch (e) { err(e); } return L.sess && p === player() ? false : out; };
  if (on) hg155mark(w, orig, "__slDepth", "c155"); w.__c155 = 1;
  try { B.want = w; stats.wraps.want = (stats.wraps.want | 0) + 1; return true; } catch (e) { return false; }
}
export function hookSpeed() {
  const g = game(), P = g && g.powers; if (!P || typeof P.speedMul !== "function") return false; const orig = P.speedMul, on = hg155on("slWrapGuard");
  if (orig.__c155 || (on && (hg155has(orig, "c155") || hg155cap(orig, "__slDepth", "speed")))) return true;
  const w = function () { const r = orig.apply(this, arguments); return L.sess ? r * moveMul() : r; };
  if (on) hg155mark(w, orig, "__slDepth", "c155"); w.__c155 = 1;
  try { P.speedMul = w; stats.wraps.speed = (stats.wraps.speed | 0) + 1; return true; } catch (e) { return false; }
}
const POSE_L = { stand: "s", focus: "f", advanced: "a", meditate: "m" }, AURA_L = { base: "b", ember: "e", tide: "t", storm: "s", crown: "c" };
export function vxOut(s) { try { if (s && L.sess && active()) { const p = player(), pct = p && p.maxChakra ? p.chakra / p.maxChakra : 0; s.c155 = C155_tier(pct) + POSE_L[C155_pose(L.sess.aura)] + AURA_L[L.sess.aura]; } } catch (e) {} }
export function hookVx() {
  const prev = W.__slInjVx, on = hg155on("slWrapGuard");
  if (prev && (prev.__c155 || (on && (hg155has(prev, "c155") || hg155cap(prev, "__slDepth", "vx"))))) return true;
  const f = function (s) { try { prev && prev.apply(this, arguments); } catch (e) {} vxOut(s); };
  if (on) hg155mark(f, prev, "__slDepth", "c155"); else if (prev) for (const k of Object.keys(prev)) if (k.startsWith("__")) f[k] = prev[k];
  f.__c155 = 1; W.__slInjVx = f; stats.wraps.vx = (stats.wraps.vx | 0) + 1; return true;
}

/* ---------------- look: colour, tiers, poses (VFX through the game's own particle pool) */
const NATURE = { fire: "#ff7a2f", water: "#3fa9ff", wind: "#8ff0c8", lightning: "#ffe95a", earth: "#c9a15a", base: "#7fd4ff" };
const AURA_C = { base: null, ember: "#ff9a3c", tide: "#3fc2ff", storm: "#b48cff", crown: "#ffd95a" };
export function colorFor(p, aura) {
  const pick = ls("slCharge155Color"); if (pick && /^#[0-9a-f]{6}$/i.test(pick)) return pick;
  const pr = p && p.profile || {}; const n = String(pr.element || pr.nature || (Array.isArray(pr.elements) && pr.elements[0]) || "").toLowerCase();
  return NATURE[n] || AURA_C[aura] || NATURE.base;
}
function hexN(c) { return parseInt(String(c).slice(1), 16) || 0x7fd4ff; }
let fxT = 0;
function vfx(p, tier, pose, color, dt) {
  const g = game(); if (!g || !g.fx || typeof g.fx.emit !== "function" || !p || !p.pos) return;
  fxT += dt; const every = [0.12, 0.08, 0.05, 0.035][tier]; if (fxT < every) return; fxT = 0;
  const V = p.pos.constructor ? new p.pos.constructor(p.pos.x, p.pos.y + (pose === "meditate" ? 0.2 : 1), p.pos.z) : { x: p.pos.x, y: p.pos.y + 1, z: p.pos.z };
  const n = [2, 4, 7, 11][tier], c = hexN(color);
  try {
    g.fx.emit(V, { n, color: c, speed: pose === "focus" ? 1.2 : 2 + tier, up: pose === "meditate" ? 0.6 : 1.6, life: 0.45 + tier * 0.12, size: 0.3 + tier * 0.12, gravity: -1.5 - tier, spread: pose === "advanced" ? 2.2 : 1.4 + tier * 0.3 });
    if (tier >= 2 && g.fx.emit) g.fx.emit(V, { n: tier, color: 0xffffff, color2: c, speed: 1, up: 3, life: 0.3, size: 0.5, gravity: -3, spread: 0.6 });
  } catch (e) { err(e); }
}
export function remoteFx(dt) {
  const g = game(), R = g && g.mp && g.mp.remotes; if (!R || typeof R.forEach !== "function") return;
  let n160 = 0; R.forEach((rp) => { if (fx160on() && ++n160 > 64) { FX160.capped++; return; } try { const vx = rp && (rp.vx || (rp.s && rp.s.vx) || (rp.view && rp.view.vx) || (rp.last && rp.last.vx)); const c = vx && vx.c155; if (typeof c !== "string" || !/^[0-3][sfam][betsc]$/.test(c) || !rp.pos) return;
    const aura = { b: "base", e: "ember", t: "tide", s: "storm", c: "crown" }[c[2]], pose = { s: "stand", f: "focus", a: "advanced", m: "meditate" }[c[1]];
    vfx(rp, +c[0], pose, AURA_C[aura] || NATURE.base, dt); } catch (e) {} });
}

/* ---------------- HUD: big CHARGE CHAKRA button with %, and the chakra readout */
function d() { return W.document || null; }
function css() { const D = d(); if (!D || !D.head || D.getElementById("c155Css")) return; const l = D.createElement("link"); l.id = "c155Css"; l.rel = "stylesheet"; try { l.href = new URL("charge155.css?v=up155", import.meta.url).href; } catch (e) { l.href = "charge155.css?v=up155"; } D.head.append(l); }
function touchy() { try { return !!(W.matchMedia && W.matchMedia("(pointer: coarse)").matches) || "ontouchstart" in W; } catch (e) { return false; } }
function hudEl() {
  if (L.hud) return L.hud; const D = d(); if (!D || !D.body || !D.createElement) return null;
  const el = D.createElement("div"); el.id = "c155"; el.className = "c155"; el.setAttribute("role", "group"); el.setAttribute("aria-label", "Chakra charge");
  el.innerHTML = '<div class="c155Bar"><i class="c155Fill"></i><span class="c155Txt"></span></div><button type="button" class="c155Btn" aria-label="Charge chakra, hold"><b>CHARGE CHAKRA</b><span class="c155Pct">0%</span><kbd class="c155Key"></kbd></button>';
  const b = el.querySelector(".c155Btn");
  const dn = (e) => { try { e.preventDefault && e.preventDefault(); e.stopPropagation && e.stopPropagation(); } catch (x) {} L.touch = true; L.latch = false; };
  const up = (e) => { try { e.stopPropagation && e.stopPropagation(); } catch (x) {} L.touch = false; };
  if (b) { b.addEventListener("pointerdown", dn); b.addEventListener("touchstart", dn, { passive: false }); for (const ev of ["pointerup", "pointercancel", "pointerleave", "touchend", "touchcancel", "lostpointercapture"]) b.addEventListener(ev, up); b.addEventListener("contextmenu", (e) => e.preventDefault()); }
  D.body.append(el); return (L.hud = el);
}
let lastHud = "";
export function hud() {
  const p = player(), s = SLg(), show = active() && !!p && !(s && s.playing === false);
  const el = show ? hudEl() : L.hud; if (!el) return;
  if (!show) { if (lastHud !== "off") { el.className = "c155"; lastHud = "off"; } return; }
  const max = +p.maxChakra || 0, cur = Math.max(0, +p.chakra || 0), pct = max ? cur / max : 0, tier = C155_tier(pct);
  const aura = L.sess ? L.sess.aura : C155_aura(mastery().anims, ls("slCharge155Aura")), col = colorFor(p, aura);
  const status = L.sess ? "CHARGING" : L.msg || (pct >= 1 ? "FULL" : "");
  const key = [Math.round(cur), Math.round(max), tier, !!L.sess, status, col, touchy(), keyLabel()].join("|"); if (key === lastHud) return; lastHud = key;
  el.className = "c155 on t" + tier + (L.sess ? " charging" : "") + (touchy() ? " touch" : "");
  try { el.style.setProperty("--c155", col); } catch (e) {}
  const q = (c) => el.querySelector(c);
  const f = q(".c155Fill"); if (f) f.style.width = Math.round(pct * 100) + "%";
  const t = q(".c155Txt"); if (t) t.textContent = "Chakra " + Math.round(cur) + " / " + Math.round(max) + " (" + Math.round(pct * 100) + "%)" + (status ? " \u00b7 " + status : "");
  const pc = q(".c155Pct"); if (pc) pc.textContent = Math.round(pct * 100) + "%";
  const k = q(".c155Key"); if (k) k.textContent = "Hold " + keyLabel();
}

/* ---------------- Settings rows: charge key, controller button */
function settingsRow() {
  const R = W.slSettingsRows; if (!R || typeof R.add !== "function" || R.__c155) return; R.__c155 = 1;
  R.add("controls", (o) => {
    try { if (killed()) return null;
      const h = o.h, b = h("button", { type: "button", class: "fsBtn fsKey", "data-action": "charge155" }, keyLabel());
      b.onclick = () => { b.textContent = "Press a key\u2026"; capture = (c) => { const r = rebind(c); b.textContent = keyLabel(); if (/^taken/.test(r)) b.textContent = keyLabel() + " (that key is used by " + r.slice(6) + ")"; }; };
      const p = h("button", { type: "button", class: "fsBtn fsKey", "data-action": "charge155pad" }, "Pad " + pad());
      p.onclick = () => { setPad((pad() + 1) % 16); p.textContent = "Pad " + pad(); };
      const r = o.row("Charge chakra (hold)", "Click, then press the new key. The second button cycles the controller button (default 10, left stick click). On phones, hold CHARGE CHAKRA.", b); try { r && r.append && r.append(p); } catch (e) {} if (r) r._enter = () => b.click(); return r;
    } catch (e) { err(e); return null; }
  });
}

/* ---------------- boot */
let lastF = 0, hookT = 0, hudT = 0, tickT = 0;
function loop(ts) {
  try {
    if (fx160on() && lastF && now() - lastF > 2000) { blur(); FX160.stall++; if (L.sess) { stop("stall"); L.latch = true; } } /*fx160*/
    const t = now(), dt = lastF ? Math.min(0.1, (t - lastF) / 1000) : 0; lastF = t;
    if (t >= S.nextFetch) { S.nextFetch = t + (S.live ? 120000 : 60000); refresh().catch(err); }
    if (t - hookT > 3000) { hookT = t; hookWant(); hookSpeed(); hookVx(); settingsRow(); migrate(); }
    if (!active()) { if (L.sess) stop("off"); blur(); }
    else {
      const p = player(); if (L.sess && p) { vfx(p, C155_tier(p.maxChakra ? p.chakra / p.maxChakra : 0), C155_pose(L.sess.aura), colorFor(p, L.sess.aura), dt); if (t - tickT >= C155.tickMs) { tickT = t; flushTick(L.sess, false); } }
      remoteFx(dt);
      if (L.msg && !L.sess && t - hudT > 1800) L.msg = "";
    }
    if (t - hudT > 120) { hudT = t; hud(); }
  } catch (e) { err(e); }
  W.requestAnimationFrame ? W.requestAnimationFrame(loop) : setTimeout(loop, 50);
}
export const API = { FX160, VERSION: VER, CORE: { C155, C155_VERSION, C155_gain, C155_allowed, C155_tier, C155_aura, C155_pose, C155_move, C155_rate }, S, L, stats, active, killed, key, keyLabel, rebind, pad, setPad, charging, moveMul, held, frame, stop, refresh, hook: () => [hookWant(), hookSpeed(), hookVx()] };
export function boot() {
  if (W.__c155Booted) return; W.__c155Booted = true; W.SLCharge155 = API; css();
  const D = d(); if (D && D.addEventListener) { D.addEventListener("keydown", onKey, true); D.addEventListener("keyup", onKey, true); }
  if (W.addEventListener) { W.addEventListener("blur", blur); W.addEventListener("keyup", keyup160, true); W.addEventListener("pagehide", blur); } /*fx160: window capture runs before any panel swallows the keyup */
  if (D && D.addEventListener) D.addEventListener("visibilitychange", () => { if (D.visibilityState === "hidden") { blur(); if (L.sess) stop("leave"); } });
  try { if (sk160on()) migrate(); } catch (e) {} /*sk160*/
  loop();
}
if (typeof window !== "undefined" && !W.__c155NoBoot) boot();
