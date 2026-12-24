/* up154 Shinobi Mastery (client).
   The server (srv200, /api/m154/*) owns every number: EXP, levels, caps, milestones, claims, challenges, talents, dual natures,
   Advanced Gate trials and the Hall of Masters. This file only reports what happened in play, shows the SHINOBI MASTERY screen
   (6 tabs: Elements (+ Chakra and dual natures), Bloodlines, Weapons, Taijutsu, Summoning, Tailed Beast), runs the training
   drills and applies the small, capped stat bonuses of claimed milestones (never in PvP duels).
   REUSE, no duplicate systems: element mastery (profile.em), clan progress (profile.cp), beast sync (profile.bp), weapon mastery
   (SLWM), summon contracts (profile.summon2), the Eight Sinew Locks (SLGates) all stay where they are and keep working. Mastery
   reads them for the one-time grandfathering seed and listens to their events; it never changes or resets them.
   Hooks (all fail-safe, all guarded by hg154 so nothing is wrapped twice):
     window.__SL2kill(enemy)        kills and boss kills (wrapped, original always runs first)
     window.SLWM.hit(g, e, h)       weapon / fist hits (wrapped, original result returned unchanged)
     window.__SL2statMod(r, n)      the stat builder (wrapped through its accessor; exams2 perks and marks keep running)
     bus: jutsu, mission, bossDefeated, beastSync     (listen only)
     SLGates.startTrial(k) + pane "trial" buttons for locks 6 to 8   (needs Taijutsu mastery; locks already earned stay earned)
   Fairness: SLWM.isPvp(e) and game.mp.duel give 0 mastery EXP and switch every mastery bonus off.
   Switches: window.__slM154 = false or localStorage.slM154 = "0" turns it off on this device. Hidden until the server says live
   (or the owner previews). game.js is not edited. Save: nothing new in the profile; progress lives on the server (m154p:<key>).
   up155 hooks in through window.SLMastery154.chakra() / report("charge", n). */
import * as K from "./mastery154_core.js?v=up154";
import * as C from "./mastery154_cfg.js?v=up154";

const W = typeof window !== "undefined" ? window : globalThis;
const D = () => W.document || null;
export const VER = "up154.1";

/* ---------------- hg154 (copy of hg153 with 154 tags) */
/*hg154{ wrap guard: never wrap a hook that already carries us, never past depth 32 */function hg154on(k){try{var v=W.localStorage&&W.localStorage.getItem(k);return v!=="0"&&v!=="off";}catch(e){return true;}}function hg154has(f,t){for(var i=0;f&&i<64;i++,f=f._sl154in)if(f._sl154===t||f["__"+t])return true;return false;}function hg154cap(f,dk,t){if(f&&(f[dk]|0)>=32){if(!hg154cap[t]){hg154cap[t]=1;try{console.warn("up154: "+t+" hook chain at the depth cap, not wrapping again");}catch(e){}}return true;}return false;}function hg154mark(w,f,dk,t){if(f)for(var k of Object.keys(f))if(k.startsWith("__"))w[k]=f[k];w[dk]=(f?(f[dk]|0):0)+1;w._sl154=t;w._sl154in=f||null;return w;}/*}hg154*/
export const HG = { on: hg154on, has: hg154has, cap: hg154cap, mark: hg154mark };

/* ---------------- small helpers */
const lsGet = (k) => { try { return W.localStorage ? W.localStorage.getItem(k) : null; } catch (e) { return null; } };
const ssGet = (k) => { try { return W.sessionStorage ? W.sessionStorage.getItem(k) : null; } catch (e) { return null; } };
const ssSet = (k, v) => { try { W.sessionStorage && (v == null ? W.sessionStorage.removeItem(k) : W.sessionStorage.setItem(k, v)); } catch (e) {} };
const jget = (k) => { try { return JSON.parse(lsGet(k) || "null"); } catch (e) { return null; } };
export const rid = () => { const a = new Uint8Array(12); try { (W.crypto || globalThis.crypto).getRandomValues(a); } catch (e) { for (let i = 0; i < 12; i++) a[i] = Math.random() * 256 | 0; } return Array.from(a, (x) => x.toString(16).padStart(2, "0")).join(""); };
const SS_TOK = "sl_l154_tok";
export const stats = { errors: 0, lastErr: "", calls: 0, sent: 0, droppedPvp: 0, wraps: {} };
const err = (e) => { stats.errors++; stats.lastErr = String((e && e.message) || e); };
export function forcedOff() { const f = W.__slM154; if (f === false || f === 0 || f === "0") return true; return lsGet("slM154") === "0"; }
const ctx = () => { try { return typeof W.__SL2cctx === "function" ? W.__SL2cctx() : null; } catch (e) { return null; } };
const game = () => (W.SL && W.SL.game) || null;
const profile = () => { try { return (W.SL && W.SL.profile) || (game() && game().player && game().player.profile) || null; } catch (e) { return null; } };
const playing = () => { try { return !!(W.SL && W.SL.playing && !W.SL.menuOpen); } catch (e) { return false; } };
function toast(text, kind) { try { const c = ctx(); if (c && c.bus && c.bus.emit) { c.bus.emit("toast", { text, kind: kind || "info" }); return; } if (W.SL && W.SL.hud && W.SL.hud.toast) W.SL.hud.toast(text); } catch (e) {} }
function banner(t, s, ms) { try { if (W.SL && W.SL.hud && W.SL.hud.banner) { W.SL.hud.banner(t, s, ms || 3200); return; } } catch (e) {} toast(t + (s ? " · " + s : ""), "good"); }
function sfx(n) { try { const c = ctx(); c && c.sfx && c.sfx[n] && c.sfx[n](); } catch (e) {} }
function h(tag, a, ...kids) {
  const el = D().createElement(tag);
  for (const [k, v] of Object.entries(a || {})) { if (v == null || v === false) continue; if (k === "class") el.className = v; else if (k === "text") el.textContent = v; else if (k === "style") el.setAttribute("style", v); else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v); else el.setAttribute(k, v === true ? "" : String(v)); }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : D().createTextNode(String(c)));
  return el;
}
const btn = (t, fn, cls, extra) => h("button", Object.assign({ class: "m154B" + (cls ? " " + cls : ""), type: "button", onclick: (e) => { try { e.preventDefault(); e.stopPropagation(); } catch (x) {} try { fn(e); } catch (x) { err(x); } } }, extra || {}), t);
const fmt = (n) => Math.floor(n || 0).toLocaleString("en-US");

/* ---------------- server state */
export const V = { ok: false, live: false, owner: false, me: null, day: 0, skew: 0, nextFetch: 0, busy: false, panel: null, tab: "el", sel: null, show: null, lastErr: "", deployed: null };
export function visible() { return !forcedOff() && V.ok && (V.live || V.owner); }
function base() { const b = W.SL_SERVER; return typeof b === "string" && /^https?:\/\//.test(b) ? b.replace(/\/+$/, "") : ""; }
async function call(method, path, body, timeout) {
  const f = W.fetch || globalThis.fetch; if (typeof f !== "function" || !base()) return { s: 0, j: { error: C.UI.offline } };
  const ac = typeof AbortController === "function" ? new AbortController() : null, to = ac ? setTimeout(() => ac.abort(), timeout || 9000) : 0;
  const tok = ssGet(SS_TOK) || ssGet("sl_l149_tok") || ssGet("sl_l148_tok"), qs = tok ? "?token=" + encodeURIComponent(tok) : ""; stats.calls++;
  try {
    const r = await f.call(W, base() + path + qs, { method, headers: method === "POST" ? { "content-type": "application/json" } : undefined, body: method === "POST" ? JSON.stringify(body || {}) : undefined, signal: ac ? ac.signal : undefined, cache: "no-store" });
    let j = null; try { j = await r.json(); } catch (e) {} return { s: r.status, j: j || {} };
  } catch (e) { return { s: 0, j: { error: C.UI.offline } }; } finally { to && clearTimeout(to); }
}
function credsNow() {
  const c = jget("shinobi_cloud_v1"); if (c && typeof c.code === "string" && typeof c.dev === "string") { const d = jget("sl_eco_w"); return { cc: c.code, dev: c.dev, ...(d && d.wid ? { wid: d.wid } : {}) }; }
  const d = jget("sl_eco_w"); return d && d.wid && d.wsec ? { wid: d.wid, wsec: d.wsec } : null;
}
async function creds() { let c = credsNow(); if (!c && W.SLEco && W.SLEco.refresh) { try { await W.SLEco.refresh(false); } catch (e) {} c = credsNow(); } return c; }
// an m154 answer; anything else (404 from an older server, HTML, no connection) hides mastery
export function take(j, s) {
  if (s !== 200 || !j || j.ok !== true || typeof j.v !== "string" || !/^m154\./.test(j.v)) { if (s !== 0 && s !== 429) { V.ok = false; V.deployed = false; } return false; }
  V.ok = true; V.deployed = true; V.live = j.live === true; V.owner = j.owner === true; if (typeof j.now === "number") V.skew = j.now - Date.now();
  if (j.day) V.day = j.day; if (j.me) V.me = j.me; if (j.token) ssSet(SS_TOK, j.token);
  return true;
}
let lastInput = Date.now();
export function statsOf(p) { p = p || {}; return { level: Math.max(1, Math.min(999, +p.level || 1)), afk: Date.now() - lastInput > 300000 }; }
const pend = new Map(); // action key -> tx id, reused on a retry so one action is one server transaction (reconnect-safe)
export async function act(a, extra, key) {
  const c = await creds(); if (!c) { toast(C.UI.noCreds, "warn"); return { s: 0, j: { error: C.UI.noCreds } }; }
  const k = key || a + ":" + rid(), tx = pend.get(k) || rid(); pend.set(k, tx);
  const r = await call("POST", "/api/m154/" + a, { ...c, ...(extra || {}), tx, st: statsOf(profile()) });
  if (r.s !== 0) pend.delete(k);
  if (r.s === 200) { take(r.j, 200); invalidate(); } else if (r.j && r.j.error) V.lastErr = r.j.error;
  r.tx = tx; return r;
}
export async function refresh() {
  if (V.busy || forcedOff()) return null; V.busy = true;
  try {
    const c = credsNow();
    const r = c ? await call("POST", "/api/m154/state", { ...c, st: statsOf(profile()) }) : await call("GET", "/api/m154/state");
    take(r.j, r.s); if (V.me && !V.me.seeded && visible()) seed().catch(err); invalidate(); return r;
  } catch (e) { err(e); return null; } finally { V.busy = false; }
}

/* ---------------- what the player has (read only, from the systems that own it) */
const lvlOf = (xp, T) => { let l = 1; for (let i = 1; i < T.length; i++) if ((+xp || 0) >= T[i]) l = i + 1; return l; };
const TH = { em: [0, 60, 160, 320, 540, 820, 1160, 1560, 2020, 2540], cp: [0, 100, 250, 450, 700, 1000, 1400, 1900, 2500, 3200], sx: [0, 80, 200, 380, 620, 920, 1300, 1760, 2300, 3000] }; // game.js ja / Ns / Po
export function clanOf(p) { const c = p && typeof p.clan === "string" ? p.clan.toLowerCase().replace(/[^a-z0-9_]/g, "") : ""; return c.length >= 2 ? c.slice(0, 20) : ""; }
export function beastOf(p) { const b = p && p.powers && p.powers.beast; return typeof b === "string" && /^[a-z0-9_]{2,20}$/i.test(b) ? b.toLowerCase() : ""; }
export function weaponTrack() { try { const w = W.SLWM && W.SLWM.equipped ? W.SLWM.equipped() : null; const c = K.M154_wclassOf(w && w.cat); return c ? "wp:" + c : ""; } catch (e) { return ""; } }
const ELN = { "fire release": "fire", "water release": "water", "wind release": "wind", "earth release": "earth", "lightning release": "lightning", "yin release": "yin" };
export function elementOfJutsu(id) {
  try { const c = ctx(), J = c && c.JUTSU; let j = null; if (Array.isArray(J)) j = J.find((x) => x && x.id === id); else if (J && typeof J === "object") j = J[id] || Object.values(J).find((x) => x && x.id === id);
    const n = j && String(j.nature || "").toLowerCase(); if (!n) return ""; if (ELN[n]) return ELN[n]; for (const e of K.M154_ELEMENTS) if (n.startsWith(e)) return e; return ""; } catch (e) { return ""; }
}
// grandfathering: the levels the save already has, read from the systems that own them (seed is once, server-checked, never lowers)
export function oldLevels(p) {
  p = p || profile() || {}; const o = {};
  for (const e of K.M154_ELEMENTS) { const m = p.em && p.em[e]; if (m && m.xp > 0) o["el:" + e] = lvlOf(m.xp, TH.em); }
  for (const c of Object.keys(p.cp || {}).slice(0, K.M154_MAX_BL)) { const id = String(c).toLowerCase(); if (/^[a-z0-9_]{2,20}$/.test(id) && p.cp[c] && p.cp[c].xp > 0) o["bl:" + id] = lvlOf(p.cp[c].xp, TH.cp); }
  for (const b of Object.keys(p.bp || {}).slice(0, K.M154_MAX_BST)) { const id = String(b).toLowerCase(); if (/^[a-z0-9_]{2,20}$/.test(id) && p.bp[b] && p.bp[b].sx > 0) o["bst:" + id] = lvlOf(p.bp[b].sx, TH.sx); }
  const S = p.summon2 && p.summon2.s; if (S) for (const id of Object.keys(S)) if (K.M154_SUMMONS.includes(id) && S[id] && S[id].signed) o["sum:" + id] = Math.max(1, +S[id].lv || 1);
  try { const CO = W.SLWM && W.SLWM.CORE; if (CO && CO.state && CO.level) { const st = CO.state(p); for (const c of Object.keys((st && st.cats) || st || {})) { const wc = K.M154_wclassOf(c); const L = CO.level(CO.cat ? CO.cat(p, c) : st[c]); if (wc && L && L.L > 1) o["wp:" + wc] = Math.max(o["wp:" + wc] || 0, L.L); } } } catch (e) {}
  try { const r = W.SLGates && W.SLGates.V && W.SLGates.V.rec; if (r && r.u > 0) o.tai = +r.u; } catch (e) {}
  return o;
}
let seeding = false;
export async function seed() { if (seeding) return; seeding = true; try { const r = await act("seed", { old: oldLevels() }, "seed"); if (r.s === 200 && r.j.seeded > 0) toast("Shinobi Mastery: your earlier training counted. " + r.j.seeded + " tracks start ahead.", "good"); } finally { seeding = false; } }

/* ---------------- event reporting (batched; the server decides what each is worth) */
const Q = new Map(); let lastFlush = 0, flushing = false, lastEl = "", lastElAt = 0, lastBoss = 0;
export function inDuel() { try { const g = game(); return !!(g && g.mp && g.mp.duel); } catch (e) { return false; } }
export function isPvp(e) { try { if (inDuel()) return true; return !!(e && W.SLWM && typeof W.SLWM.isPvp === "function" && W.SLWM.isPvp(e)); } catch (x) { return false; } }
const known = (t) => !!(V.me && V.me.tr && V.me.tr[t]);
export function report(t, k, n, x) {
  if (forcedOff() || !visible()) return false; if (inDuel()) { stats.droppedPvp++; return false; }
  if (!t || !K.M154_SRC[k] || !(n > 0)) return false;
  const key = t + "|" + k + "|" + ((x && x.lv) | 0) + "|" + ((x && x.b) || ""), e = Q.get(key) || { t, k, n: 0, ...(x || {}) };
  e.n = Math.min(K.M154_SRC[k].max, e.n + n); Q.set(key, e); return true;
}
function active(p) { const out = []; const wt = weaponTrack(); if (wt) out.push(wt); if (!wt || wt === "wp:fist") out.push("tai"); if (lastEl && Date.now() - lastElAt < 20000) out.push("el:" + lastEl); const c = clanOf(p); if (c) out.push("bl:" + c); const b = beastOf(p); if (b && p.powers && p.powers.cloak) out.push("bst:" + b); return out; }
export function onKill(e) {
  try {
    if (!e || isPvp(e)) { if (e) stats.droppedPvp++; return; }
    const p = profile(), lv = Math.max(1, Math.floor(+e.level || +e.lvl || 1)), boss = !!(e.boss || e.isBoss || e.elite === "boss");
    if (boss) lastBoss = Date.now();
    for (const t of active(p)) report(t, boss ? "boss" : "kill", 1, boss ? { lv, b: String(e.name || e.id || "boss").toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 24) || "boss" } : { lv });
  } catch (x) { err(x); }
}
export function onHit(e) { try { if (!e || isPvp(e)) return; const wt = weaponTrack(); if (wt) report(wt, "hit", 1); if (!wt || wt === "wp:fist") report("tai", "hit", 1); } catch (x) { err(x); } }
export function onJutsu(ev) {
  try { const el = elementOfJutsu(ev && ev.id); report("ck", "cast", 1); if (!el) { const c = clanOf(profile()); if (c) report("bl:" + c, "cast", 1); return; }
    lastEl = el; lastElAt = Date.now(); report("el:" + el, "cast", 1);
    for (const d of Object.keys(K.M154_DUALS)) if (K.M154_DUALS[d].includes(el) && known("dual:" + d)) report("dual:" + d, "cast", 1);
    const c = clanOf(profile()); if (c) report("bl:" + c, "cast", 1); } catch (x) { err(x); }
}
export function onMission(ev) { try { if (!ev || ev.type !== "complete") return; const p = profile(); const ts = new Set(active(p)); if (lastEl) ts.add("el:" + lastEl); const b = beastOf(p); if (b) ts.add("bst:" + b); for (const t of Object.keys((V.me && V.me.tr) || {})) if (/^sum:/.test(t)) ts.add(t); for (const t of ts) report(t, "mission", 1); } catch (x) { err(x); } }
export function onBossBus(ev) { try { if (Date.now() - lastBoss < 5000) return; lastBoss = Date.now(); const p = profile(); for (const t of active(p)) report(t, "boss", 1, { lv: Math.max(1, +(p && p.level) || 1), b: String((ev && ev.name) || "boss").toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 24) || "boss" }); } catch (x) { err(x); } }
// passive samples every 4 s: beast sync while the cloak is up, summon cooperation from the contract's own counters
const sumSeen = {};
function sample() {
  const p = profile(); if (!p || inDuel()) return;
  const b = beastOf(p); if (b && p.powers && p.powers.cloak) report("bst:" + b, "sync", 4);
  const S = p.summon2 && p.summon2.s; if (S) for (const id of K.M154_SUMMONS) { const s = S[id]; if (!s || !s.signed) continue; const n = (+s.uses || 0) + (+s.kills || 0), was = sumSeen[id]; sumSeen[id] = n; if (was != null && n > was) report("sum:" + id, "coop", Math.min(20, n - was)); }
}
export async function flush(force) {
  if (flushing || !Q.size || !visible()) return null; const t = Date.now(); if (!force && t - lastFlush < 4500) return null;
  flushing = true; lastFlush = t;
  try { const ev = Array.from(Q.values()).slice(0, K.M154_SRV.batchMaxEv); for (const e of ev) Q.delete(e.t + "|" + e.k + "|" + ((e.lv) | 0) + "|" + (e.b || ""));
    const r = await act("ev", { ev }); stats.sent += ev.length; if (r.s === 0) for (const e of ev) Q.set(e.t + "|" + e.k + "|" + ((e.lv) | 0) + "|" + (e.b || ""), e); return r; } catch (e) { err(e); return null; } finally { flushing = false; }
}

/* ---------------- stat bonuses (claimed milestones + talent, capped by the core; off in duels) */
export function fx() { if (forcedOff() || !visible() || inDuel() || !V.me || !V.me.fx) return null; return V.me.fx; }
export function applyStats(r) {
  const F = fx(); if (!F || !r || typeof r !== "object") return r;
  const mul = (k, v) => { if (typeof r[k] === "number" && isFinite(r[k]) && v > 0) r[k] = k === "maxHp" || k === "maxChakra" || k === "maxStamina" ? Math.round(r[k] * (1 + v)) : r[k] * (1 + v); };
  mul("maxHp", F.maxHp); mul("maxChakra", F.maxChakra); mul("meleeMul", F.melee); mul("jutsuMul", F.elemDmg); mul("speed", F.speed); mul("maxStamina", F.stamina);
  if (typeof r.costMul === "number" && F.chakraCost > 0) r.costMul *= 1 - F.chakraCost; // chakraRegen is never touched
  return r;
}
let fxKey = "";
function invalidate() { const k = JSON.stringify(fx() || {}); if (k === fxKey) return; fxKey = k; try { const pl = game() && game().player; pl && pl.refreshStats && pl.refreshStats(false); } catch (e) {} }

/* ---------------- hooks */
export function hookKill() {
  const HGo = hg154on("slWrapGuard"), orig = W.__SL2kill;
  if (orig && (orig.__m154 || (HGo && (hg154has(orig, "m154") || hg154cap(orig, "__slDepth", "kill"))))) return true;
  const w = function (e) { try { return typeof orig === "function" ? orig.apply(this, arguments) : undefined; } finally { onKill(e); } };
  if (HGo) hg154mark(w, orig, "__slDepth", "m154"); w.__m154 = 1; W.__SL2kill = w; stats.wraps.kill = (stats.wraps.kill | 0) + 1; return true;
}
export function hookHit() {
  const A = W.SLWM; if (!A || typeof A.hit !== "function") return false; const orig = A.hit, HGo = hg154on("slWrapGuard");
  if (orig.__m154 || (HGo && (hg154has(orig, "m154") || hg154cap(orig, "__slDepth", "hit")))) return true;
  const w = function (g, e, hh) { const out = orig.apply(this, arguments); try { if (hh && !hh.wmSkip && hh.kind !== "jutsu") onHit(e); } catch (x) { err(x); } return out; };
  if (HGo) hg154mark(w, orig, "__slDepth", "m154"); w.__m154 = 1;
  try { A.hit = w; stats.wraps.hit = (stats.wraps.hit | 0) + 1; return true; } catch (x) { return false; }
}
// __SL2statMod may be exams2's accessor (its setter replaces the inner function). Never assign over it: wrap its getter once.
let statDone = false, statT0 = Date.now();
export function hookStat() {
  if (statDone || W.__m154stat) return true;
  try {
    const d = Object.getOwnPropertyDescriptor(W, "__SL2statMod");
    if (d && d.get && d.get.__m154) { statDone = true; return true; }
    if (d && d.configurable === false) return false;
    if (d && d.get) { // exams2 is in place: keep its getter/setter, add us after it
      const g0 = d.get, s0 = d.set; const wrapped = function (r, n) { let out; try { const f = g0.call(W); if (typeof f === "function") out = f.apply(this, arguments); } catch (e) {} try { applyStats(r, n); } catch (e) { err(e); } return out; };
      const get = () => wrapped; get.__m154 = 1; if (g0.__ex2) get.__ex2 = 1; // exams2 already installed: it must not install again
      Object.defineProperty(W, "__SL2statMod", { configurable: true, enumerable: true, get, set: (v) => { if (v !== wrapped && s0) s0.call(W, v); } });
    } else {
      if (Date.now() - statT0 < 20000) return false; // give exams2 time to install its accessor first
      let inner = d ? d.value : undefined; const wrapped = function (r, n) { let out; try { if (typeof inner === "function") out = inner.apply(this, arguments); } catch (e) {} try { applyStats(r, n); } catch (e) { err(e); } return out; };
      const get = () => wrapped; get.__m154 = 1;
      Object.defineProperty(W, "__SL2statMod", { configurable: true, enumerable: true, get, set: (v) => { if (v !== wrapped) inner = v; } });
    }
    statDone = true; W.__m154stat = 1; stats.wraps.stat = 1; return true;
  } catch (e) { err(e); return false; }
}
// Advanced Gates (locks 6 to 8): the trial needs Taijutsu mastery and the mastery gate trial. Locks already earned stay earned.
export function gateBlock(k) {
  k = +k; if (!K.M154_GATE_REQ[k] || forcedOff() || !visible() || !V.me) return "";
  try { const r = W.SLGates && W.SLGates.V && W.SLGates.V.rec; if (r && r.u >= k) return ""; } catch (e) {}
  const T = V.me.tr && V.me.tr.tai, L = T ? T.L : 1;
  if (L < K.M154_GATE_REQ[k]) return (C.GATE_NAMES[k] || "This lock") + " needs Strength mastery level " + K.M154_GATE_REQ[k] + " (you are " + L + ").";
  if (!(V.me.gate && V.me.gate[k])) return "Clear the " + (C.GATE_NAMES[k] || "gate") + " mastery trial first (SHINOBI MASTERY > Strength).";
  return "";
}
export function hookGates() {
  const A = W.SLGates; if (!A || typeof A.startTrial !== "function") return false; const orig = A.startTrial;
  if (orig.__m154 || (hg154on("slWrapGuard") && hg154has(orig, "m154"))) return true;
  const w = function (k) { const why = gateBlock(k); if (why) { toast(why, "warn"); return Promise.resolve({ blocked: true, why }); } return orig.apply(this, arguments); };
  hg154mark(w, orig, "__slDepth", "m154"); w.__m154 = 1; try { A.startTrial = w; stats.wraps.gates = 1; } catch (e) { return false; } return true;
}
function gateClick(e) { try { const b = e.target && e.target.closest && e.target.closest(".g125pane button[data-a=\"trial\"]"); if (!b) return; const why = gateBlock(b.dataset.v); if (why) { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation && e.stopImmediatePropagation(); toast(why, "warn"); } } catch (x) { err(x); } }
let busOn = false;
function hookBus() { if (busOn) return; const c = ctx(); if (c && c.bus && typeof c.bus.on === "function") { busOn = true; c.bus.on("jutsu", onJutsu); c.bus.on("mission", onMission); c.bus.on("bossDefeated", onBossBus); } }

/* ---------------- the SHINOBI MASTERY screen */
const tracksOf = (cat) => { const tr = (V.me && V.me.tr) || {}; return Object.keys(tr).filter((t) => cat === "el" ? /^(el|dual):/.test(t) || t === "ck" : cat === "tai" ? t === "tai" : t.startsWith(cat + ":")); };
function suggested(cat) {
  const p = profile() || {}, out = [];
  if (cat === "el") { for (const e of K.M154_ELEMENTS) out.push("el:" + e); out.push("ck"); }
  if (cat === "bl") { const c = clanOf(p); if (c) out.push("bl:" + c); }
  if (cat === "wp") { const w = weaponTrack(); if (w) out.push(w); }
  if (cat === "tai") out.push("tai");
  if (cat === "sum") { const S = p.summon2 && p.summon2.s; if (S) for (const id of K.M154_SUMMONS) if (S[id] && S[id].signed) out.push("sum:" + id); }
  if (cat === "bst") { const b = beastOf(p); if (b) out.push("bst:" + b); }
  return out;
}
function viewOf(t) { const T = V.me && V.me.tr && V.me.tr[t]; return T || K.M154_view(t, K.M154_newT()); }
export function openPanel(tab) {
  const d = D(); if (!d || !d.body || !visible()) return false; closePanel(); if (tab) V.tab = tab;
  V.panel = h("div", { id: "m154Panel", class: "m154Panel", role: "dialog", "aria-label": C.TITLE }); d.body.append(V.panel); paint(); sfx("open"); refresh().then(paint).catch(err); return true;
}
export function closePanel() { if (V.panel) { V.panel.remove(); V.panel = null; } const dr = D() && D().getElementById("m154Drill"); if (dr) dr.remove(); }
function paint() {
  const P = V.panel; if (!P) return; P.textContent = ""; const me = V.me || {}, acc = C.ACCENT[V.tab] || "#ccc";
  P.style.setProperty("--acc", acc);
  const head = h("div", { class: "m154Head" }, h("h2", {}, C.TITLE), h("div", { class: "m154Tot" }, C.UI.total + ": ", h("b", {}, fmt(me.total)), me.tal && me.tal.a ? " · " + C.UI.talent + ": " + ((C.TALENTS[me.tal.a] || {}).name || me.tal.a) : ""), btn("✕", closePanel, "m154X", { "aria-label": C.UI.close }));
  const tabs = h("div", { class: "m154Tabs", role: "tablist" }, C.TABS.map((T) => btn(h("span", {}, T.icon + " " + T.name), () => { V.tab = T.id; V.sel = null; paint(); }, V.tab === T.id ? "on" : "", { role: "tab", style: "--tacc:" + T.accent })));
  const tabInfo = C.TABS.find((x) => x.id === V.tab) || C.TABS[0];
  const list = h("div", { class: "m154List" }); const ids = Array.from(new Set(suggested(V.tab).concat(tracksOf(V.tab))));
  if (!ids.length) list.append(h("p", { class: "m154Muted" }, "Nothing here yet. Unlock it in the game first; its mastery track appears here on its own."));
  for (const t of ids) list.append(card(t));
  const side = h("div", { class: "m154Side" }, h("p", { class: "m154Muted" }, tabInfo.desc), extras(V.tab));
  P.append(head, tabs, h("div", { class: "m154Body" }, list, side), h("p", { class: "m154Foot" }, C.UI.pvp, inDuel() ? " (You are in a duel right now.)" : "", V.lastErr ? " · " + V.lastErr : ""));
}
function card(t) {
  const v = viewOf(t), c = K.M154_cat(t), pct = v.need ? Math.min(100, Math.round(v.x / v.need * 100)) : 100;
  const el = h("div", { class: "m154Card" + (V.sel === t ? " sel" : ""), style: "--acc:" + (C.ACCENT[t === "ck" ? "ck" : K.M154_isDual(t) ? "dual" : c] || "#ccc") },
    h("div", { class: "m154CardTop" }, h("b", {}, (t.startsWith("el:") ? C.EL_ICON[t.slice(3)] + " " : "") + C.trackName(t)), h("span", { class: "m154Lv" }, "Lv " + v.L + " / " + K.M154_MAXL)),
    h("div", { class: "m154Bar" }, h("i", { style: "width:" + pct + "%" })), h("small", {}, v.need ? fmt(v.x) + " / " + fmt(v.need) + " EXP" : "Mastered"),
    v.held ? h("small", { class: "m154Held" }, C.UI.held) : null);
  el.addEventListener("click", () => { V.sel = V.sel === t ? null : t; paint(); });
  if (V.sel === t) el.append(detail(t, v));
  return el;
}
function detail(t, v) {
  const box = h("div", { class: "m154Detail" }), me = V.me || {}, T = { tot: v.tot, un: v.un || [], ch: Object.fromEntries((v.ch || []).map((L) => [L, 1])) };
  const P0 = { t: (me.tr && Object.fromEntries(Object.keys(me.tr).map((k) => [k, { un: me.tr[k].un || [] }]))) || {}, req: me.req || {} };
  for (const m of K.M154_msOf(t)) {
    const got = (v.un || []).includes(m.L), why = got ? "" : K.M154_canClaim(t, m.L, { ...K.M154_newT(), tot: v.tot, un: v.un || [], ch: T.ch }, P0);
    const row = h("div", { class: "m154Ms" + (got ? " got" : "") }, h("span", { class: "m154MsL" }, m.L), h("span", {}, (/*c1*/globalThis.__SLc1 && globalThis.__SLc1.blName(t, m.L) ||/*/c1*/ C.rewardName(t, m.L)), h("small", {}, " · " + (/*c1*/globalThis.__SLc1 && globalThis.__SLc1.blKind(t, m.k) ||/*/c1*/ C.kindName(m.k)))));
    if (got) row.append(h("span", { class: "m154Ok" }, "✓"));
    else if (m.chal && v.L >= m.L && !(v.ch || []).includes(m.L)) row.append(btn(C.UI.challenge, () => drill({ mode: "chal", t, L: m.L })));
    else if (!why) row.append(btn(C.UI.claim, () => claim(t, m)));
    else row.append(h("small", { class: "m154Lock" }, v.L < m.L ? C.UI.locked : why));
    box.append(row);
  }
  const kinds = K.M154_TRAIN[K.M154_cat(t)] || [];
  if (kinds.length) box.append(h("div", { class: "m154Row" }, kinds.map((k) => btn(C.UI.train + ": " + C.TRAIN_NAMES[k] + " (tier " + (v.tier || 1) + ")", () => drill({ mode: "train", t, kind: k, tier: v.tier || 1 })))));
  if (t === "ck") { const ck = (me.ck) || K.M154_chakra(null); box.append(h("p", { class: "m154Muted" }, C.CK_DESC), h("p", {}, "Charging efficiency +" + Math.round(ck.chargeEff * 100) + "% · Control +" + Math.round(ck.control * 100) + "% · Max chakra +" + Math.round(ck.maxChakraPct * 100) + "% · Auras: " + ck.anims.map((a) => C.CK_ANIM_NAMES[a] || a).join(", "))); }
  return box;
}
function extras(tab) {
  const me = V.me || {}, box = h("div", { class: "m154Extras" });
  if (tab === "el") {
    box.append(h("h4", {}, "Dual natures"));
    for (const d of Object.keys(K.M154_DUALS)) {
      const q = (me.dq && me.dq[d]) || { s: [], done: 0 }, [a, b] = K.M154_DUALS[d];
      const row = h("div", { class: "m154Dual" }, h("b", {}, C.DUAL_NAMES[d]), h("small", {}, " " + C.EL_NAMES[a] + " + " + C.EL_NAMES[b] + " · " + C.DUAL_DESC[d]));
      if (q.done) row.append(h("span", { class: "m154Ok" }, "✓ unlocked"));
      else if (!q.s.includes("study")) row.append(btn("Study", async () => { const r = await act("dual", { d }); if (r.s !== 200) toast(r.j.error || "Not yet", "warn"); paint(); }));
      else row.append(btn(q.s.includes("fuse") ? "Combination trial" : "Fusion drill", () => drill({ mode: "dual", d })));
      box.append(row);
    }
  }
  if (tab === "bl") { const c = clanOf(profile()); if (c) { const R = (me.req && me.req[c]) || {}; box.append(h("h4", {}, "Bloodline requirements"), ...Object.keys(C.REQ_NAMES).map((r) => h("div", { class: "m154Req" + (R[r] ? " got" : "") }, (R[r] ? "✓ " : "○ ") + C.REQ_NAMES[r]))); } }
  if (tab === "tai") { box.append(h("h4", {}, "Advanced Gates")); for (const k of Object.keys(K.M154_GATE_REQ)) { const ok = me.gate && me.gate[k]; const L = (me.tr && me.tr.tai && me.tr.tai.L) || 1; box.append(h("div", { class: "m154Req" + (ok ? " got" : "") }, (ok ? "✓ " : "○ ") + C.GATE_NAMES[k] + " · Strength " + K.M154_GATE_REQ[k], !ok && L >= K.M154_GATE_REQ[k] ? btn("Gate trial", () => drill({ mode: "gate", k: +k })) : null)); } }
  box.append(h("h4", {}, C.UI.talent));
  const tl = h("div", { class: "m154Tal" });
  for (const a of Object.keys(C.TALENTS)) tl.append(btn(h("span", {}, h("b", {}, C.TALENTS[a].name), h("small", {}, C.TALENTS[a].desc)), () => pickTalent(a), me.tal && me.tal.a === a ? "on" : ""));
  box.append(tl, h("h4", {}, C.UI.showcase), btn("View the Hall of Masters", showcase));
  return box;
}
async function claim(t, m) {
  let sp = ""; if (m.k === "spec" || m.k === "style") { const opts = m.k === "spec" ? C.SPECS : C.STYLES; sp = await choose(m.k === "spec" ? "Pick a specialization" : "Pick a fighting style", opts); if (!sp) return; }
  const r = await act("claim", { t, L: m.L, sp }, "claim:" + t + ":" + m.L);
  if (r.s === 200) { sfx("level"); banner(C.trackName(t).toUpperCase(), (/*c1*/globalThis.__SLc1 && globalThis.__SLc1.blName(t, m.L) ||/*/c1*/ C.rewardName(t, m.L)) + (r.j.prestige ? " · PRESTIGE" : ""), 3500); } else toast(r.j.error || "Could not claim", "warn"); paint();
}
function choose(title, opts) { return new Promise((res) => { const d = D(); const m = h("div", { class: "m154Pick" }, h("h3", {}, title), ...Object.keys(opts).map((k) => btn(opts[k], () => { m.remove(); res(k); })), btn("Cancel", () => { m.remove(); res(""); }, "ghost")); (V.panel || d.body).append(m); }); }
async function pickTalent(a) {
  let el = ""; if (a === "affinity") { el = await choose("Pick your element", C.EL_NAMES); if (!el) return; }
  const r = await act("talent", { a, el }); if (r.s === 200) toast(C.UI.talent + ": " + C.TALENTS[a].name, "good"); else toast(r.j.error || "Not yet", "warn"); paint();
}
async function showcase() {
  const r = await call("GET", "/api/m154/show"); const L = (r.j && r.j.show) || []; const d = D();
  const m = h("div", { class: "m154Pick m154Show" }, h("h3", {}, C.UI.showcase), L.length ? h("ol", {}, L.map((x) => h("li", {}, h("b", {}, x.n), " · " + x.pr.map((t) => C.trackName(t)).join(", ") + " · total " + fmt(x.tl)))) : h("p", {}, "No one has mastered a path to level 1000 yet."), btn(C.UI.close, () => m.remove()));
  (V.panel || d.body).append(m);
}

/* ---------------- training drills (hold / timing / seal sequence). The server starts the run, sets the tier and its minimum time. */
export function drillScore(kind, hits, total) { total = Math.max(1, total | 0); return Math.max(0, Math.min(1, (hits || 0) / total)); }
export async function drill(o) {
  const r = await act("train", { a: "start", mode: o.mode, t: o.t, kind: o.kind, tier: o.tier, L: o.L, d: o.d, k: o.k }, "train:start");
  if (r.s !== 200) { toast(r.j.error || "Training is not available", "warn"); return; }
  const run = r.j.run || {}, sp = r.j.spec || K.M154_tierSpec(run.tier || 1), kind = K.M154_DRILL[run.kind] || "timing", t0 = Date.now();
  const d = D(), box = h("div", { id: "m154Drill", class: "m154Drill" }); (V.panel || d.body).append(box);
  const title = h("h3", {}, (C.TRAIN_NAMES[run.kind] || "Training") + " · tier " + (run.tier || 1)), help = h("p", { class: "m154Muted" }, C.DRILL_HELP[kind]);
  const track = h("div", { class: "m154Track" }), zone = h("i", { class: "m154Zone" }), mark = h("b", { class: "m154Mark" }); track.append(zone, mark);
  const info = h("p", {}), act1 = btn(kind === "hold" ? "Hold" : kind === "seq" ? "" : "Now!", () => {}, "big");
  box.append(title, help, track, info, act1, btn("Give up", async () => { box.remove(); await act("train", { a: "quit" }); paint(); }, "ghost"));
  let round = 0, hits = 0, pos = 0, dir = 1, z0 = 0.2 + Math.random() * 0.5, holding = false, held = 0, live = 0, done = false, seq = [], at = 0;
  const total = kind === "seq" ? sp.seq * Math.ceil(sp.rounds / 2) : sp.rounds;
  const place = () => { zone.style.left = z0 * 100 + "%"; zone.style.width = sp.zone * 100 + "%"; };
  const inZone = () => pos >= z0 && pos <= z0 + sp.zone; place();
  const finish = async () => {
    if (done) return; done = true; const wait = sp.minSec * 1000 - (Date.now() - t0) + 400; info.textContent = "Finishing…";
    if (wait > 0) await new Promise((res) => setTimeout(res, wait));
    const score = kind === "hold" ? drillScore(kind, held, Math.max(1, live)) : drillScore(kind, hits, total);
    const e = await act("train", { a: "end", score: Math.round(score * 1000) / 1000 }, "train:end:" + run.t0);
    box.remove(); if (e.s === 200) { const j = e.j; banner(j.pass ? "TRAINING PASSED" : "TRAINING FAILED", Math.round(score * 100) + "%" + (j.exp ? " · +" + fmt(j.exp) + " EXP" : "") + (j.dual ? " · " + C.DUAL_NAMES[j.dual] + " Release unlocked" : ""), 3000); } else toast(e.j.error || "Training not saved", "warn"); paint();
  };
  if (kind === "seq") {
    const seals = ["◆", "▲", "●", "■", "✦", "✚"]; act1.remove(); const pad = h("div", { class: "m154Seals" }); box.insertBefore(pad, info);
    const next = () => { if (round >= Math.ceil(sp.rounds / 2)) return finish(); seq = Array.from({ length: sp.seq }, () => Math.floor(Math.random() * seals.length)); at = 0; info.textContent = "Repeat: " + seq.map((i) => seals[i]).join(" "); round++; };
    seals.forEach((s, i) => pad.append(btn(s, () => { if (done) return; if (i === seq[at]) { hits++; at++; } else at = seq.length; if (at >= seq.length) next(); }))); next();
    track.remove(); return;
  }
  if (kind === "hold") { act1.addEventListener("pointerdown", () => { holding = true; }); for (const ev of ["pointerup", "pointerleave", "pointercancel"]) act1.addEventListener(ev, () => { holding = false; }); }
  else act1.addEventListener("click", () => { if (done) return; if (inZone()) hits++; round++; z0 = 0.1 + Math.random() * (0.8 - sp.zone); place(); if (round >= total) finish(); });
  let last = performance.now(); const dur = kind === "hold" ? 4000 + sp.rounds * 900 : 0;
  const step = (now2) => {
    if (done || !box.isConnected) return; const dt = Math.min(0.05, (now2 - last) / 1000); last = now2;
    pos += dir * sp.speed * dt; if (pos > 1) { pos = 1; dir = -1; } if (pos < 0) { pos = 0; dir = 1; }
    if (kind === "hold") { live++; if (holding && inZone()) held++; if (Math.random() < dt * 0.6) { z0 = Math.max(0, Math.min(1 - sp.zone, z0 + (Math.random() - 0.5) * 0.3)); place(); } info.textContent = "Focus " + Math.round(held / Math.max(1, live) * 100) + "%"; if (Date.now() - t0 > dur) return finish(); }
    else info.textContent = "Round " + Math.min(total, round + 1) + " / " + total;
    mark.style.left = pos * 100 + "%"; (W.requestAnimationFrame || ((f) => setTimeout(() => f(performance.now()), 16)))(step);
  };
  (W.requestAnimationFrame || ((f) => setTimeout(() => f(performance.now()), 16)))(step);
}

/* ---------------- HUD button + owner card */
export function hudButton() {
  const d = D(); if (!d || !d.body) return; let b = d.getElementById("m154Hud"); const show = visible() && playing() && !V.panel;
  if (!show) { if (b) b.remove(); return; }
  if (!b) { b = btn(h("span", {}, "🥋"), () => openPanel(), "m154Hud", { id: "m154Hud", "aria-label": C.UI.hud }); b.append(h("small", {}, C.UI.hud)); d.body.append(b); }
  let n = 0; for (const t of Object.keys((V.me && V.me.tr) || {})) { const v = V.me.tr[t]; for (const m of K.M154_msOf(t)) if (!(v.un || []).includes(m.L) && v.L >= m.L && !m.chal && !m.req) n++; } b.classList.toggle("has", n > 0);
}
export const DEPLOY_MSG = C.DEPLOY_MSG;
export function hookOwner() {
  const L = W.SLStoryLaunch; if (!L || typeof L.ownerCards !== "function") return false; if (L.ownerCards.__m154) return true;
  const o = L.ownerCards; const f = function (x) { const a = o.apply(this, arguments); try { const c = ownerCard(x); return Array.isArray(a) ? [...a, c] : a; } catch (e) { err(e); return a; } };
  for (const k of Object.keys(o)) f[k] = o[k]; f.__m154 = 1; L.ownerCards = f; return true;
}
function ownerCard(x) {
  return x.apiCard("🥋 " + C.TITLE, (c, on) => {
    const msg = h("div", { class: "adMsg" }), state = h("p", { class: "muted" }, "Loading…"), log = h("div", { class: "m154OwnLog" });
    const run = async (action) => {
      msg.textContent = "Working…"; const j = await x.apiAdmin(action, {});
      if (j && j.token) ssSet(SS_TOK, j.token);
      if (j && j.ok && j.mastery) { const M = j.mastery; state.textContent = (M.live ? "🟢 Shinobi Mastery is ON for players." : "⚪ OFF for players (you see an owner preview in game).") + " · rev " + (M.rev | 0) + (M.showcase != null ? " · Hall of Masters: " + M.showcase : ""); log.textContent = ""; for (const l of M.log || []) log.append(h("div", {}, new Date(l.t).toLocaleString() + " · " + l.what)); msg.textContent = ""; }
      else msg.textContent = j && j.error && /Unknown (admin|mastery) action|unknown action/i.test(j.error) ? DEPLOY_MSG : x.apiErr(j || {});
      return j;
    };
    const b = (t, a, cls) => h("button", { class: "btn small" + (cls ? " " + cls : ""), type: "button", disabled: on ? null : true, onclick: () => run(a) }, t);
    c.append(x.muted("Shinobi Mastery: six mastery categories to level 1000, training drills, dual natures, talents and the Hall of Masters. Off for players until you turn it on."), state,
      x.row(b("Turn on for players", "mastery_on", "primary"), b("Turn off", "mastery_off"), b("↻ Refresh", "mastery_view")), msg, h("h4", {}, "Log (newest first)"), log);
    if (on) run("mastery_view"); else state.textContent = "Server not reachable here.";
  });
}

/* ---------------- public API (up155 reads chakra(); other modules may report events) */
export const API = {
  VERSION: VER, CORE: K, CFG: C, V, stats, visible, refresh, open: openPanel, close: closePanel, fx, inDuel,
  chakra() { return V.me && V.me.ck ? { ...V.me.ck, anims: (V.me.ck.anims || ["base"]).slice() } : { L: 1, chargeEff: 0, control: 0, maxChakraPct: 0, anims: ["base"] }; },
  level(t) { const v = V.me && V.me.tr && V.me.tr[t]; return v ? v.L : 0; },
  report(k, n, t) { return report(t || (k === "charge" ? "ck" : ""), k, n); }
};

/* ---------------- boot */
function css() { const d = D(); if (!d || !d.head || d.getElementById("m154Css")) return; const l = d.createElement("link"); l.id = "m154Css"; l.rel = "stylesheet"; l.href = new URL("mastery154.css?v=up154", import.meta.url).href; d.head.append(l); }
let lastPlay = false, hudT = 0, smpT = 0, hookT = 0;
function tick() {
  try {
    const t = Date.now(), pl = playing();
    if (forcedOff()) { closePanel(); hudButton(); }
    else {
      if (t - hookT > 3000) { hookT = t; hookOwner(); hookBus(); hookKill(); hookHit(); hookStat(); hookGates(); } // the guard makes each a no-op once installed
      if (pl !== lastPlay) { lastPlay = pl; V.nextFetch = 0; }
      if (t >= V.nextFetch) { V.nextFetch = t + (pl ? 90000 : 180000); refresh().catch(err); }
      if (pl && visible() && t - smpT > 4000) { smpT = t; sample(); flush(false).catch(err); }
      if (t - hudT > 500) { hudT = t; hudButton(); }
    }
  } catch (e) { err(e); }
  W.requestAnimationFrame ? W.requestAnimationFrame(tick) : setTimeout(tick, 100);
}
export function boot() {
  if (W.__m154Booted) return; W.__m154Booted = true; css(); W.SLMastery154 = API;
  const d = D();
  if (d) {
    for (const ev of ["keydown", "pointerdown", "touchstart"]) d.addEventListener(ev, () => { lastInput = Date.now(); }, { capture: true, passive: true });
    d.addEventListener("keydown", (e) => { if (e.key === "Escape" && V.panel) { closePanel(); e.stopPropagation(); } }, true);
    d.addEventListener("click", gateClick, true);
    d.addEventListener("visibilitychange", () => { if (d.visibilityState === "hidden") flush(true).catch(err); });
  }
  tick();
}
if (typeof window !== "undefined" && !W.__m154NoBoot) boot();
