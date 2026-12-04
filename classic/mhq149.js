/* up149 Mission HQ (client).
   The server (srv199, /api/mhq149/*) owns runs, completions, grades, rewards, daily caps and transaction answers. This file
   only shows what the server says: the Missions HUD button, the full-screen Mission HQ (categories, cards, briefing panel,
   squad, history), the active mission tracker, the completion screen, and the five village Mission Commanders and their
   boards. Every display name comes from mhq149_cfg.js.
   REUSE: the game's own mission list and progress (game.js Lo / profile.missions) stay the source of truth for the classic
   missions. Mission HQ lists them in their rank tabs and accepts / abandons them through the game's own functions
   (ctx.m149.accept / abandon / status = Gu / ib / er); the game's own code still counts their progress and pays their base
   reward (Jx). HQ only adds a server-checked performance bonus on top when a classic mission was started from HQ.
   New HQ missions live in profile.m149 (additive) and are never put into Lo, so old saves and old clients never see them.
   game.js hooks (all on globalThis, all fail-safe, all no-ops when this file is absent):
     SL149tc(profile, kind, target)  the game's mission event (kill / talk / train / jutsu / read): HQ objectives count it.
     SL149om(game, arg)              openMenu("missions"): opens Mission HQ instead (only while HQ is visible).
     SL149tab(profile)               the menu's Missions tab: opens Mission HQ instead (only while HQ is visible).
   Against a server without /api/mhq149 (or mhqLive off and no owner token) HQ stays hidden and every hook returns false,
   so TAB > Menu > Missions works exactly as before.
   Switches: window.__slMhq149 = false or localStorage.slMhq149 = "0" turns it off on this device.
   Save: profile.m149 = { v:1, act:{ id:{ c:[counts], t0, ko, tx, sq, vid } }, tr:id|null, paid:{ tx:1 } } (additive). */
import * as K from "./mhq149_core.js?v=up149";
import * as C from "./mhq149_cfg.js?v=up149";

const W = typeof window !== "undefined" ? window : globalThis;
const D = () => W.document || null;
export const VER = "up149.1";

/* ---------------- small helpers */
const lsGet = (k) => { try { return W.localStorage ? W.localStorage.getItem(k) : null; } catch (e) { return null; } };
const ssGet = (k) => { try { return W.sessionStorage ? W.sessionStorage.getItem(k) : null; } catch (e) { return null; } };
const ssSet = (k, v) => { try { W.sessionStorage && (v == null ? W.sessionStorage.removeItem(k) : W.sessionStorage.setItem(k, v)); } catch (e) {} };
const jget = (k) => { try { return JSON.parse(lsGet(k) || "null"); } catch (e) { return null; } };
export const rid = () => { const a = new Uint8Array(12); try { (W.crypto || globalThis.crypto).getRandomValues(a); } catch (e) { for (let i = 0; i < 12; i++) a[i] = Math.random() * 256 | 0; } return Array.from(a, (x) => x.toString(16).padStart(2, "0")).join(""); };
const SS_TOK = "sl_l149_tok";
export const stats = { errors: 0, lastErr: "", calls: 0 };
const err = (e) => { stats.errors++; stats.lastErr = String((e && e.message) || e); };
export function forcedOff() { const f = W.__slMhq149; if (f === false || f === 0 || f === "0") return true; return lsGet("slMhq149") === "0"; }
const ctx = () => { try { return typeof W.__SL2cctx === "function" ? W.__SL2cctx() : null; } catch (e) { return null; } };
const game = () => (W.SL && W.SL.game) || null;
const profile = () => { try { return (W.SL && W.SL.profile) || (game() && game().player && game().player.profile) || null; } catch (e) { return null; } };
const playing = () => { try { return !!(W.SL && W.SL.playing && !W.SL.menuOpen); } catch (e) { return false; } };
const now = () => Date.now() + (V ? V.skew : 0);
function toast(text, kind) { try { const c = ctx(); if (c && c.bus && c.bus.emit) { c.bus.emit("toast", { text, kind: kind || "info" }); return; } if (W.SL && W.SL.hud && W.SL.hud.toast) W.SL.hud.toast(text); } catch (e) {} }
function sfx(n) { try { const c = ctx(); c && c.sfx && c.sfx[n] && c.sfx[n](); } catch (e) {} }
function saveProfile() { try { if (W.SL && W.SL.saveNow) W.SL.saveNow(false); else if (W.__SL2saveProfile) W.__SL2saveProfile(); } catch (e) { err(e); } }
function h(tag, a, ...kids) {
  const el = D().createElement(tag);
  for (const [k, v] of Object.entries(a || {})) { if (v == null || v === false) continue; if (k === "class") el.className = v; else if (k === "text") el.textContent = v; else if (k === "style") el.setAttribute("style", v); else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v); else el.setAttribute(k, v === true ? "" : String(v)); }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : D().createTextNode(String(c)));
  return el;
}
// one handler for mouse, pen and touch: click fires for all of them; touch-action:manipulation in the css removes the delay
const btn = (t, fn, cls, extra) => h("button", Object.assign({ class: "m149B" + (cls ? " " + cls : ""), type: "button", onclick: (e) => { try { e.preventDefault(); e.stopPropagation(); } catch (x) {} try { fn(e); } catch (x) { err(x); } } }, extra || {}), t);
const fmtT = (s) => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };

/* ---------------- server state */
// V.ok = an mhq149 payload came back. visible = HQ replaces the old Missions entry for this player.
export const V = { ok: false, live: false, owner: false, me: null, world: null, day: 0, skew: 0, nextFetch: 0, busy: false, panel: null, cat: "D", sel: null, view: "list", done: null, lastErr: "" };
export function visible() { return !forcedOff() && V.ok && (V.live || V.owner); }
function base() { const b = W.SL_SERVER; return typeof b === "string" && /^https?:\/\//.test(b) ? b.replace(/\/+$/, "") : ""; }
async function call(method, path, body, timeout) {
  const f = W.fetch || globalThis.fetch; if (typeof f !== "function" || !base()) return { s: 0, j: { error: "No connection to the game server" } };
  const ac = typeof AbortController === "function" ? new AbortController() : null, to = ac ? setTimeout(() => ac.abort(), timeout || 9000) : 0;
  const tok = ssGet(SS_TOK) || ssGet("sl_l148_tok"), qs = tok ? "?token=" + encodeURIComponent(tok) : ""; stats.calls++;
  try {
    const r = await f.call(W, base() + path + qs, { method, headers: method === "POST" ? { "content-type": "application/json" } : undefined, body: method === "POST" ? JSON.stringify(body || {}) : undefined, signal: ac ? ac.signal : undefined, cache: "no-store" });
    let j = null; try { j = await r.json(); } catch (e) {} return { s: r.status, j: j || {} };
  } catch (e) { return { s: 0, j: { error: "No connection to the game server" } }; } finally { to && clearTimeout(to); }
}
function credsNow() {
  const c = jget("shinobi_cloud_v1"); if (c && typeof c.code === "string" && typeof c.dev === "string") { const d = jget("sl_eco_w"); return { cc: c.code, dev: c.dev, ...(d && d.wid ? { wid: d.wid } : {}) }; }
  const d = jget("sl_eco_w"); return d && d.wid && d.wsec ? { wid: d.wid, wsec: d.wsec } : null;
}
async function creds() { let c = credsNow(); if (!c && W.SLEco && W.SLEco.refresh) { try { await W.SLEco.refresh(false); } catch (e) {} c = credsNow(); } return c; }
// an mhq149 answer; anything else (404 from an older server, HTML, no connection) hides Mission HQ
export function take(j, s) {
  if (s !== 200 || !j || j.ok !== true || typeof j.v !== "string" || !/^m149\./.test(j.v)) { if (s !== 0 && s !== 429) V.ok = false; return false; }
  V.ok = true; V.live = j.live === true; V.owner = j.owner === true; if (typeof j.now === "number") V.skew = j.now - Date.now();
  if (j.world) V.world = j.world; if (j.day) V.day = j.day;
  if (j.me) { V.me = j.me; sync(); }
  if (j.token) ssSet(SS_TOK, j.token);
  return true;
}
export function squadSize() { try { const g = game(), p = g && g.mp && g.mp.party; return Math.max(1, Math.min(4, p && Array.isArray(p.members) ? p.members.length : 1)); } catch (e) { return 1; } }
export function statsOf(p) { p = p || {}; return { level: Math.max(1, +p.level || 1), squad: squadSize() }; }
const pend = new Map(); // action key -> tx id, reused on a retry so one action is one server transaction (reconnect-safe)
export async function act(a, extra, key) {
  const c = await creds(); if (!c) { toast("Link your cloud save or wallet to keep Mission HQ progress.", "warn"); return { s: 0, j: { error: "Link your cloud save or wallet first" } }; }
  const k = key || a + ":" + rid(), tx = pend.get(k) || rid(); pend.set(k, tx);
  const r = await call("POST", "/api/mhq149/" + a, { ...c, ...(extra || {}), tx, st: statsOf(profile()) });
  if (r.s !== 0) pend.delete(k);
  if (r.s === 200) take(r.j, 200); else if (r.j && r.j.error) V.lastErr = r.j.error;
  r.tx = tx; return r;
}
export async function refresh() {
  if (V.busy || forcedOff()) return null; V.busy = true;
  try {
    const c = credsNow();
    const r = c ? await call("POST", "/api/mhq149/state", { ...c, tx: "state0000", st: statsOf(profile()) }) : await call("GET", "/api/mhq149/state");
    take(r.j, r.s); return r;
  } catch (e) { err(e); return null; } finally { V.busy = false; }
}

/* ---------------- local save (profile.m149) */
export function save(p) {
  p = p || profile(); if (!p) return null;
  if (!p.m149 || typeof p.m149 !== "object") p.m149 = { v: 1, act: {}, tr: null, paid: {} };
  const m = p.m149; if (!m.act || typeof m.act !== "object") m.act = {}; if (!m.paid || typeof m.paid !== "object") m.paid = {}; if (!("tr" in m)) m.tr = null;
  return m;
}
// the server's runs are the truth: a local run the server no longer has (expired, finished elsewhere) is dropped;
// a server run the device lost (new device, reinstall) is rebuilt with zero progress
function sync() {
  const p = profile(); if (!p || !V.me || !V.me.runs) return; const m = save(p); let dirty = false;
  for (const id of Object.keys(m.act)) if (!V.me.runs[id] && !m.act[id].fin) { delete m.act[id]; if (m.tr === id) m.tr = null; dirty = true; }
  for (const [id, R] of Object.entries(V.me.runs)) if (!m.act[id] && K.M149_isHq(id) && K.M149_BY_ID[id]) { m.act[id] = { c: K.M149_BY_ID[id].obj.map(() => 0), t0: R.t0, ko: 0, sq: R.sq || 1 }; dirty = true; }
  if (dirty) saveProfile();
}

/* ---------------- missions: one list for HQ and classic */
const cmx = () => { const c = ctx(); return c && c.m149 ? c.m149 : null; };
export function legacyList() { const c = ctx(); return c && Array.isArray(c.MISSIONS) ? c.MISSIONS : []; }
// a classic mission in the HQ shape (display only; the game keeps its own record)
export function fromLegacy(L) {
  const obj = L.type === "chain" ? [{ k: "chain", t: L.target, n: L.count || 1 }] : [{ k: L.type, t: L.target, n: L.count || 1 }];
  return { id: L.id, legacy: true, cat: L.rank || "D", rank: L.rank || "D", title: L.title || L.id, desc: L.desc || "", obj, fail: [], squad: [1, 4], loc: L.vx ? (C.VILLAGES[L.vx] || {}).name || "Your village" : "Your village", xp: L.xp | 0, ryo: L.ryo | 0, chain: L.type === "chain", daily: /^daily_/.test(L.id) || !!L.daily, repeat: !!L.repeat, reqRank: L.reqRank || null, raw: L };
}
export function curVillage() { try { const g = game(); return (g && (g.villageId || (g.vx && g.vx.vid))) || (profile() && profile().at) || null; } catch (e) { return null; } }
export function legacyStatus(p, L) { try { const k = cmx(); if (k && k.status) return k.status(p, L) || "available"; } catch (e) { err(e); } const ms = p && p.missions; if (!ms) return "available"; if (ms.active && ms.active[L.id]) return "active"; if (Array.isArray(ms.done) && ms.done.includes(L.id) && !L.repeat) return "done"; return "available"; }
// status of one mission for this player: active | done | today | locked | available (+ why)
export function statusOf(m, p) {
  p = p || profile(); const t = now();
  if (m.legacy) { const s = legacyStatus(p, m.raw); return { s: s === "hidden" ? "hidden" : s === "active" ? "active" : s === "done" ? "done" : s === "locked" ? "locked" : "available", why: s === "locked" ? (m.reqRank ? "Needs rank " + m.reqRank : C.UI.locked) : "" }; }
  const loc = save(p), me = V.me || { runs: {}, done: {}, day: {} };
  if ((loc && loc.act[m.id]) || (me.runs && me.runs[m.id])) return { s: "active", why: "" };
  if (!m.repeat && me.done && me.done[m.id]) return { s: "done", why: "" };
  const why = K.M149_canStart(m.id, statsOf(p), me, t);
  if (why === "Already done today") return { s: "today", why };
  if (why === "Not offered right now") return { s: "hidden", why };
  return { s: why ? "locked" : "available", why };
}
export function listFor(cat, p) {
  p = p || profile(); const t = now(), vid = curVillage(), out = [];
  const hq = K.M149_MISSIONS.filter((m) => K.M149_offered(m.id, t, m.emerg ? vid || "leaf" : undefined));
  const leg = legacyList().map(fromLegacy);
  if (K.M149_RANKS.includes(cat)) { for (const m of leg) if (m.rank === cat && !m.chain && !m.daily) out.push(m); for (const m of hq) if (m.rank === cat && m.cat !== "world") out.push(m); }
  else if (cat === "special") { for (const m of hq) if (m.cat === "special") out.push(m); for (const m of leg) if (m.chain) out.push(m); }
  else if (cat === "village") { for (const m of hq) if (m.cat === "village" && (m.emerg ? true : !vid || m.vil === vid)) out.push(m); if (vid) out.sort((a, b) => (b.emerg ? 1 : 0) - (a.emerg ? 1 : 0)); }
  else if (cat === "daily") { for (const m of hq) if (m.cat === "daily") out.push(m); for (const m of leg) if (m.daily) out.push(m); }
  else if (cat === "world") { for (const m of hq) if (m.cat === "world") out.push(m); }
  return out.map((m) => ({ m, st: statusOf(m, p) })).filter((x) => x.st.s !== "hidden");
}
export const byId = (id) => K.M149_BY_ID[id] || (legacyList().find((L) => L.id === id) ? fromLegacy(legacyList().find((L) => L.id === id)) : null);
export function objText(o) { if (o.k === "chain") return "Follow the mission chain to its next step"; const f = C.OBJ[o.k]; return f ? f(o) : (o.k + " " + (o.t || "") + " x" + o.n); }
export function failText(f) { return f.k === "time" ? "Fails after " + Math.round(f.n / 60) + " min" : f.k === "ko" ? "Fails if you are knocked out" : f.k; }
export function rewardText(m) { return "+" + (m.xp | 0) + " XP · +" + (m.ryo | 0) + " Ryo"; }

/* ---------------- run progress (HQ missions) */
export function progressOf(m, run, p) {
  p = p || profile(); const inv = (p && p.inventory) || {};
  return m.obj.map((o, i) => o.k === "collect" ? Math.min(o.n, inv[o.t] | 0) : o.k === "time" || o.k === "noko" ? 0 : Math.min(o.n, (run.c && run.c[i]) | 0));
}
export function primaryDone(m, run, p) { const pr = progressOf(m, run, p); return m.obj.every((o, i) => o.opt || pr[i] >= o.n); }
const secsOf = (run) => Math.max(0, (now() - (run.t0 || now())) / 1000);
export function perfOf(m, run) {
  const s = secsOf(run); let opt = 0;
  for (const o of m.obj) if (o.opt) { if (o.k === "time" && s <= o.n) opt++; else if (o.k === "noko" && !(run.ko > 0)) opt++; else if (o.k !== "time" && o.k !== "noko" && primaryDone({ obj: [o] }, run)) opt++; }
  return { opt, ko: run.ko | 0, share: 1, squad: run.sq || squadSize() };
}
// the game's mission event, for HQ objectives
export function onEvent(p, kind, target) {
  if (forcedOff() || !visible()) return 0; const m149 = p && p.m149; if (!m149 || !m149.act) return 0; let n = 0;
  for (const [id, run] of Object.entries(m149.act)) {
    const m = K.M149_BY_ID[id]; if (!m || run.fin) continue;
    m.obj.forEach((o, i) => {
      if (o.k !== kind) return;
      const hit = kind === "kill" ? (o.t === "boss" ? target === "boss" : target !== "boss") : kind === "jutsu" ? true : o.t === target || o.t === "any";
      if (!hit) return; run.c = run.c || m.obj.map(() => 0); if (run.c[i] >= o.n) return; run.c[i]++; n++;
    });
  }
  if (n) paintTracker(true);
  return n;
}
async function startMission(m) {
  const p = profile(); if (!p) return toast("Load a character first.", "warn");
  const st = statusOf(m, p); if (st.s !== "available") return toast(st.why || C.UI.locked, "warn");
  if (m.legacy) {
    const k = cmx(); let okA = false; try { okA = !!(k && k.accept && k.accept(p, m.id)); } catch (e) { err(e); }
    if (!okA) return toast("That mission can't be taken right now.", "warn");
    // the classic mission runs in the game as before; HQ also opens a server run so a strong finish earns a bonus
    const r = await act("start", { id: m.id }, "start:" + m.id); if (r.s === 200) { const loc = save(p); loc.act[m.id] = { legacy: 1, t0: now(), ko: 0, sq: squadSize(), c: [] }; }
    save(p).tr = m.id; saveProfile(); sfx("ui"); toast("📜 " + m.title + " accepted", "good"); paint(); paintTracker(true); return;
  }
  const r = await act("start", { id: m.id }, "start:" + m.id);
  if (r.s !== 200 || !(r.j.started)) { toast((r.j && r.j.error) || "The board did not answer. Try again.", "warn"); paint(); return; }
  const loc = save(p), R = r.j.run || {}; loc.act[m.id] = loc.act[m.id] || { c: m.obj.map(() => 0), t0: R.t0 || now(), ko: 0, sq: R.sq || squadSize(), vid: curVillage() };
  loc.tr = m.id; saveProfile(); sfx("ui"); toast("📜 " + m.title + " accepted" + (r.j.resumed ? " (resumed)" : ""), "good"); paint(); paintTracker(true);
}
async function abandonMission(m) {
  const p = profile(); if (!p) return; const loc = save(p);
  if (m.legacy) { try { const k = cmx(); k && k.abandon && k.abandon(p, m.id); } catch (e) { err(e); } }
  if (loc.act[m.id] || (V.me && V.me.runs && V.me.runs[m.id])) await act("abandon", { id: m.id }, "abandon:" + m.id);
  delete loc.act[m.id]; if (loc.tr === m.id) loc.tr = Object.keys(loc.act)[0] || null; saveProfile(); toast(m.title + " abandoned", "info"); paint(); paintTracker(true);
}
async function failMission(id, why) {
  const p = profile(); const loc = save(p); const run = loc && loc.act[id]; if (!run || run.fin) return; run.fin = 1;
  await act("fail", { id, why }, "fail:" + id + ":" + run.t0); delete loc.act[id]; if (loc.tr === id) loc.tr = Object.keys(loc.act)[0] || null; saveProfile();
  const m = byId(id); V.done = { m, failed: true, why }; sfx("hit"); showDone(); paintTracker(true);
}
// pay what the server granted, once per transaction (the server never pays twice; this guards the local save)
export function applyReward(p, tx, rw) {
  if (!p || !rw) return false; const loc = save(p); if (loc.paid[tx]) return false; loc.paid[tx] = 1;
  const ks = Object.keys(loc.paid); if (ks.length > 80) delete loc.paid[ks[0]];
  if (rw.ryo > 0) { p.ryo = (p.ryo | 0) + (rw.ryo | 0); try { const c = ctx(); c && c.bus && c.bus.emit && c.bus.emit("ryo"); } catch (e) {} }
  if (rw.xp > 0) { try { const c = ctx(); let f = c && c.addXp; if (typeof f === "function" && f.length === 0) f = f(); if (typeof f === "function") f(p, rw.xp | 0, "mission"); else p.xp = (p.xp | 0) + (rw.xp | 0); } catch (e) { err(e); } }
  return true;
}
async function finishMission(id) {
  const p = profile(), loc = save(p), run = loc && loc.act[id]; if (!run || run.fin) return; const m = byId(id); if (!m) return; run.fin = 1;
  const perf = m.legacy ? { opt: 0, ko: run.ko | 0, share: 1, squad: run.sq || 1 } : perfOf(m, run);
  const r = await act("finish", { id, perf }, "finish:" + id + ":" + run.t0);
  if (r.s !== 200) { run.fin = 0; if (r.j && r.j.code === "fast") toast(r.j.error, "warn"); else if (r.j && r.j.code === "norun") { delete loc.act[id]; saveProfile(); } else toast((r.j && r.j.error) || "Could not report the mission. It will retry.", "warn"); return; }
  if (r.j.failed) { delete loc.act[id]; saveProfile(); V.done = { m, failed: true, why: r.j.why || "time" }; showDone(); return; }
  // the HQ mission's own items are handed in (a collect objective), like the classic board does
  if (!m.legacy) for (const o of m.obj) if (o.k === "collect" && p.inventory && p.inventory[o.t] >= o.n) { p.inventory[o.t] -= o.n; if (p.inventory[o.t] <= 0) delete p.inventory[o.t]; }
  const rw = r.j.reward || { xp: 0, ryo: 0 }; applyReward(p, r.tx || id + run.t0, rw);
  delete loc.act[id]; if (loc.tr === id) loc.tr = Object.keys(loc.act)[0] || null; saveProfile();
  V.done = { m, grade: r.j.grade, score: r.j.score, secs: r.j.secs, reward: rw, perf, legacy: m.legacy }; sfx("levelup"); showDone(); paintTracker(true);
}
// classic missions: the game finishes them (its own reward); HQ reports the run for the bonus
function onGameMission(e) {
  try { if (!e || e.type !== "complete" || !e.mission) return; const p = profile(), loc = p && p.m149 && p.m149.act; if (loc && loc[e.mission.id] && loc[e.mission.id].legacy) finishMission(e.mission.id); } catch (x) { err(x); }
}
let koWas = false;
export function watch() {
  const p = profile(), loc = p && p.m149; if (!loc || !loc.act) return;
  const g = game(), pl = g && g.player, ko = !!(pl && (pl.dead || (typeof pl.hp === "number" && pl.hp <= 0)));
  const koNow = ko && !koWas; koWas = ko;
  for (const [id, run] of Object.entries(loc.act)) {
    if (run.fin || run.legacy) { if (run.legacy && koNow) run.ko = (run.ko | 0) + 1; continue; }
    const m = K.M149_BY_ID[id]; if (!m) continue;
    if (koNow) { run.ko = (run.ko | 0) + 1; if (m.fail.some((f) => f.k === "ko")) { failMission(id, "ko"); continue; } }
    const lim = K.M149_timeLimit(m); if (lim && secsOf(run) > lim) { failMission(id, "time"); continue; }
    if (primaryDone(m, run, p)) finishMission(id);
  }
}

/* ---------------- Mission HQ (full screen) */
const rankCls = (r) => "m149R" + String(r || "D").replace(/[^A-Z]/g, "");
function card(x) {
  const { m, st } = x, sel = V.sel === m.id;
  const pill = st.s === "active" ? C.UI.active : st.s === "done" ? C.UI.done : st.s === "today" ? "Done today" : st.s === "locked" ? C.UI.locked : C.UI.available;
  const vc = m.vil && C.VILLAGES[m.vil];
  return h("button", { type: "button", class: "m149Card" + (sel ? " sel" : "") + " st-" + st.s + (m.emerg ? " emerg" : ""), "data-id": m.id, onclick: () => { V.sel = m.id; paint(); } },
    h("span", { class: "m149Rank " + rankCls(m.rank) }, m.rank),
    h("span", { class: "m149CT" }, h("b", {}, m.title), h("small", {}, (m.emerg ? C.UI.emergency + " · " : "") + (m.req || m.chain ? C.UI.chain + " · " : "") + (vc ? vc.short + " · " : "") + (m.legacy ? C.UI.oldBoard + " · " : "") + rewardText(m))),
    h("span", { class: "m149Pill p-" + st.s }, pill));
}
function detail(m) {
  if (!m) return h("div", { class: "m149Det empty" }, h("p", { class: "m149Muted" }, C.UI.pick));
  const p = profile(), st = statusOf(m, p), loc = save(p), run = loc && loc.act[m.id], df = C.DIFF[m.rank] || ["", 1];
  const pr = run && !m.legacy ? progressOf(m, run, p) : null, req = [];
  if (m.minLevel) req.push("Level " + m.minLevel + "+");
  if (m.req) { const prev = K.M149_BY_ID[m.req]; req.push("Finish “" + (prev ? prev.title : m.req) + "”"); }
  if (m.reqRank) req.push("Rank " + m.reqRank);
  if (m.squad && m.squad[0] > 1) req.push("Squad of " + m.squad[0] + "+");
  const objs = h("ul", { class: "m149Obj" }, m.obj.map((o, i) => h("li", { class: (o.opt ? "opt" : "") + (pr && pr[i] >= o.n && o.k !== "time" && o.k !== "noko" ? " ok" : "") }, (o.opt ? "◇ " : "◆ ") + objText(o) + (o.opt ? " (optional, bonus)" : "") + (pr && o.k !== "time" && o.k !== "noko" ? " · " + pr[i] + "/" + o.n : ""))));
  const actions = [];
  if (st.s === "available") actions.push(btn(C.UI.accept, () => startMission(m), "pri", { "data-act": "accept" }));
  if (st.s === "active") { actions.push(btn(loc && loc.tr === m.id ? C.UI.tracked : C.UI.track, () => { save(p).tr = m.id; saveProfile(); paint(); paintTracker(true); }, loc && loc.tr === m.id ? "on" : "", { "data-act": "track" })); actions.push(btn(C.UI.abandon, () => abandonMission(m), "warn", { "data-act": "abandon" })); }
  if ((st.s === "locked" || st.s === "today") && st.why) actions.push(h("p", { class: "m149Why" }, st.why));
  const best = V.me && V.me.tot && V.me.tot.best && V.me.tot.best[m.id];
  return h("div", { class: "m149Det" + (m.emerg ? " emerg" : "") },
    h("div", { class: "m149DH" }, h("span", { class: "m149Rank big " + rankCls(m.rank) }, m.rank), h("div", {}, h("h3", {}, m.title), h("small", {}, (m.emerg ? C.UI.emergency + " · " : "") + (C.CATS.find((c) => c.id === m.cat) || { label: m.cat }).label + (m.legacy ? " · " + C.UI.oldBoard : "")))),
    h("p", { class: "m149Desc" }, m.desc),
    h("div", { class: "m149Grid" },
      h("div", {}, h("small", {}, "Difficulty"), h("b", {}, df[0] + " " + "★".repeat(df[1]) + "☆".repeat(5 - df[1]))),
      h("div", {}, h("small", {}, "Squad size"), h("b", {}, m.squad[0] === m.squad[1] ? String(m.squad[0]) : m.squad[0] + " to " + m.squad[1])),
      h("div", {}, h("small", {}, "Location"), h("b", {}, m.loc || "Anywhere")),
      h("div", {}, h("small", {}, "Rewards"), h("b", {}, rewardText(m) + (m.legacy ? " + HQ bonus" : " + grade bonus"))),
      h("div", {}, h("small", {}, "Requirements"), h("b", {}, req.join(" · ") || "None")),
      h("div", {}, h("small", {}, "Best grade"), h("b", {}, best ? K.M149_grade(best) + " (" + best + ")" : "–"))),
    h("h4", {}, "Objectives"), objs,
    m.fail && m.fail.length ? h("p", { class: "m149Fail" }, "Failure: " + m.fail.map(failText).join(" · ")) : null,
    h("div", { class: "m149Acts" }, actions));
}
function extraCards(cat) {
  const out = [];
  const L = W.SLLegend148, Dc = W.SLDisc147;
  if ((cat === "special" || cat === "village") && L && typeof L.openPanel === "function" && (!L.visible || L.visible())) out.push(h("button", { type: "button", class: "m149Card link", "data-link": "legend", onclick: () => { closeHQ(); L.openPanel(); } }, h("span", { class: "m149Rank m149RS" }, "✦"), h("span", { class: "m149CT" }, h("b", {}, "Legend intel"), h("small", {}, "Intelligence missions for the legendary techniques")), h("span", { class: "m149Pill" }, C.UI.legend)));
  if (cat === "world" && Dc && typeof Dc.openPanel === "function") out.push(h("button", { type: "button", class: "m149Card link", "data-link": "disc", onclick: () => { closeHQ(); Dc.openPanel(); } }, h("span", { class: "m149Rank m149RB" }, "🧭"), h("span", { class: "m149CT" }, h("b", {}, "Discoveries"), h("small", {}, "Hidden places found while on missions")), h("span", { class: "m149Pill" }, C.UI.disc)));
  return out;
}
function squadBar() {
  const g = game(), mp = g && g.mp, party = mp && mp.party, n = squadSize(), wrap = h("div", { class: "m149Sq" });
  wrap.append(h("span", { class: "m149SqN" }, "👥 " + C.UI.squad + ": " + (n > 1 ? n + "/4" : C.UI.solo)));
  if (party && Array.isArray(party.members)) for (const mbr of party.members) wrap.append(h("span", { class: "m149Mem" }, String(mbr.name || mbr.id || "Shinobi").slice(0, 16)));
  if (mp && typeof mp.op === "function") {
    if (party) wrap.append(btn(C.UI.leave, () => mp.op("/mp/party", { op: "leave" }).then(() => setTimeout(paint, 600)), "ghost", { "data-act": "leave" }));
    if (!party || party.members.length < 4) {
      const near = []; try { for (const [id, r] of mp.remotes || []) { if (party && party.members.some((x) => x.id === id)) continue; near.push([id, (r.s && r.s.name) || "Shinobi"]); if (near.length >= 4) break; } } catch (e) {}
      for (const [id, nm] of near) wrap.append(btn(C.UI.invite + " " + String(nm).slice(0, 12), () => mp.op("/mp/party", { op: "invite", target: id }).then((v) => toast(v && v.error ? v.error : "👥 Squad invite sent to " + nm, v && v.error ? "warn" : "good")), "ghost", { "data-act": "invite" }));
    }
  }
  return wrap;
}
function historyView() {
  const hs = ((V.me && V.me.hist) || []).slice().reverse(), t = V.me && V.me.tot;
  return h("div", { class: "m149Hist" }, t ? h("p", { class: "m149Muted" }, "Missions finished: " + t.runs + " · XP earned: " + t.xp + " · Ryo earned: " + t.ryo) : null,
    hs.length ? h("ul", {}, hs.map((e) => { const m = byId(e.id); return h("li", { class: "r-" + e.r }, h("b", {}, m ? m.title : e.id), " · " + (e.r === "done" ? "Grade " + e.g + " (" + e.s + ") +" + e.xp + " XP +" + e.ryo + " Ryo" : e.r === "failed" ? C.UI.failed + (e.why ? " (" + (e.why === "ko" ? "knocked out" : e.why === "time" ? "out of time" : e.why) + ")" : "") : e.r) + " · " + new Date(e.t).toLocaleDateString()); })) : h("p", { class: "m149Muted" }, "No missions finished yet."));
}
export function paint() {
  const el = V.panel; if (!el) return; const body = el.querySelector(".m149Body"); if (!body) return;
  el.querySelectorAll(".m149Nav [data-cat]").forEach((b) => b.classList.toggle("sel", V.view === "list" && b.getAttribute("data-cat") === V.cat));
  const hb = el.querySelector("[data-act=history]"); if (hb) hb.classList.toggle("sel", V.view === "hist");
  const sq = el.querySelector(".m149SqSlot"); if (sq) sq.replaceChildren(squadBar());
  if (V.view === "hist") { body.replaceChildren(historyView()); return; }
  const list = listFor(V.cat), cat = C.CATS.find((c) => c.id === V.cat) || C.CATS[0];
  if (V.sel && !list.some((x) => x.m.id === V.sel)) V.sel = null; if (!V.sel && list.length) V.sel = (list.find((x) => x.st.s === "active" || x.st.s === "available") || list[0]).m.id;
  const vid = curVillage(), cmd = vid && C.COMMANDERS[vid];
  const head = h("div", { class: "m149LH" }, h("h3", {}, cat.icon + " " + cat.label), h("small", {}, V.cat === "village" && cmd ? cmd.name + " · " + C.VILLAGES[vid].name : V.cat === "world" && V.world ? "This week: " + ((K.M149_BY_ID[V.world] || {}).title || "") : cat.hint));
  const cards = h("div", { class: "m149Cards" }, list.length ? list.map(card) : h("p", { class: "m149Muted" }, C.UI.none), extraCards(V.cat));
  body.replaceChildren(h("div", { class: "m149List" }, head, cards), detail(V.sel ? byId(V.sel) : null));
}
export function openHQ(cat) {
  const d = D(); if (!d || !d.body) return false; if (V.panel) { if (cat) { V.cat = cat; V.view = "list"; paint(); } return true; }
  if (cat) V.cat = cat; else { const vid = curVillage(); const loc = save(profile()); V.cat = loc && loc.tr && byId(loc.tr) ? byId(loc.tr).cat : V.cat || (vid ? "village" : "D"); }
  if (!C.CATS.some((c) => c.id === V.cat)) V.cat = "D"; V.view = "list";
  const nav = h("nav", { class: "m149Nav" }, C.CATS.map((c) => h("button", { type: "button", class: "m149Tab", "data-cat": c.id, title: c.hint, onclick: () => { V.cat = c.id; V.view = "list"; V.sel = null; paint(); } }, h("i", {}, c.icon), h("span", {}, c.label))),
    btn("🕮 " + C.UI.history, () => { V.view = V.view === "hist" ? "list" : "hist"; paint(); }, "m149Tab hist", { "data-act": "history" }));
  const el = h("div", { class: "m149HQ", role: "dialog", "aria-label": C.UI.title },
    h("header", { class: "m149Top" }, h("div", { class: "m149Brand" }, h("b", {}, "任"), h("div", {}, h("h2", {}, C.UI.title), V.owner && !V.live ? h("small", { class: "m149Own" }, C.UI.ownerTag) : h("small", {}, "Choose your work, shinobi."))), h("div", { class: "m149SqSlot" }), btn("✕", closeHQ, "x", { "aria-label": C.UI.close, "data-act": "close" })),
    nav, h("main", { class: "m149Body" }));
  d.body.append(el); V.panel = el; try { W.SL && (W.SL.menuOpen = true); } catch (e) {}
  requestAnimationFrame(() => el.classList.add("in")); paint(); sfx("ui");
  act("state", {}, "state").then((r) => { if (r.s === 200) paint(); }).catch(err);
  return true;
}
export function closeHQ() { if (V.panel) { const el = V.panel; V.panel = null; el.classList.remove("in"); setTimeout(() => el.remove(), 180); try { W.SL && (W.SL.menuOpen = false); } catch (e) {} } }

/* ---------------- completion screen */
export function showDone() {
  const d = D(); if (!d || !d.body || !V.done) return; const old = d.getElementById("m149Done"); if (old) old.remove();
  const x = V.done, m = x.m || { title: "Mission", obj: [] }, close = () => { el.classList.remove("in"); setTimeout(() => el.remove(), 180); V.done = null; };
  const body = x.failed
    ? [h("div", { class: "m149Big fail" }, "✕"), h("h2", {}, C.UI.failed), h("p", {}, m.title + " · " + (x.why === "ko" ? "You were knocked out." : x.why === "time" ? "Time ran out." : "The mission was lost.")), h("p", { class: "m149Muted" }, "You can take it again from Mission HQ.")]
    : [h("div", { class: "m149Big g" + x.grade }, x.grade), h("h2", {}, C.UI.complete), h("p", {}, m.title),
      h("div", { class: "m149Grid" }, h("div", {}, h("small", {}, "Score"), h("b", {}, String(x.score))), h("div", {}, h("small", {}, "Time"), h("b", {}, fmtT(x.secs || 0))), h("div", {}, h("small", {}, "Bonus objectives"), h("b", {}, String((x.perf && x.perf.opt) || 0))), h("div", {}, h("small", {}, "Squad"), h("b", {}, String((x.perf && x.perf.squad) || 1)))),
      h("p", { class: "m149Rw" }, (x.legacy ? "HQ bonus: " : "") + "+" + (x.reward.xp | 0) + " XP · +" + (x.reward.ryo | 0) + " Ryo" + (x.reward.pct ? " (" + Math.round(x.reward.pct * 100) + "% performance bonus)" : "") + (x.reward.capped ? " · daily cap reached" : ""))];
  const el = h("div", { id: "m149Done", class: "m149Done", role: "dialog" }, h("div", { class: "m149DoneC" }, body, h("div", { class: "m149Acts" }, btn("Mission HQ", () => { close(); openHQ(); }, "ghost", { "data-act": "hq" }), btn("Continue", close, "pri", { "data-act": "continue" }))));
  d.body.append(el); requestAnimationFrame(() => el.classList.add("in"));
}

/* ---------------- tracker HUD + Missions button */
let trKey = "";
export function paintTracker(force) {
  const d = D(); if (!d || !d.body) return; let el = d.getElementById("m149Tr"); const p = profile(), loc = p && p.m149, id = loc && loc.tr, run = id && loc.act[id], m = run && byId(id);
  if (!visible() || !playing() || !m) { if (el) el.remove(); trKey = ""; return; }
  let lines;
  if (m.legacy) { const ms = p.missions && p.missions.active && p.missions.active[id]; lines = [[objText(m.obj[0]) + " · " + ((ms && ms.progress) | 0) + "/" + m.obj[0].n, false]]; }
  else { const pr = progressOf(m, run, p), s = secsOf(run), lim = K.M149_timeLimit(m); lines = m.obj.map((o, i) => [o.k === "time" ? objText(o) + " · " + fmtT(Math.max(0, o.n - s)) : o.k === "noko" ? objText(o) + (run.ko ? " ✕" : " ✓") : objText(o) + " · " + pr[i] + "/" + o.n, !!o.opt, o.k !== "time" && o.k !== "noko" && pr[i] >= o.n]); if (lim) lines.push(["⏱ " + fmtT(Math.max(0, lim - s)) + " left", false, false, true]); }
  const key = id + JSON.stringify(lines); if (!force && key === trKey && el) return; trKey = key;
  if (!el) { el = h("div", { id: "m149Tr", class: "m149Tr", role: "button", tabindex: "0" }); el.addEventListener("click", () => openHQ()); d.body.append(el); }
  el.replaceChildren(h("b", {}, "📜 " + m.title), h("ul", {}, lines.map((l) => h("li", { class: (l[1] ? "opt" : "") + (l[2] ? " ok" : "") + (l[3] ? " lim" : "") }, (l[1] ? "◇ " : "◆ ") + l[0]))));
}
export function hudButton() {
  const d = D(); if (!d || !d.body) return; let b = d.getElementById("m149Hud"); const show = visible() && playing() && !V.panel;
  if (!show) { if (b) b.remove(); return; }
  if (!b) { b = btn(h("span", {}, "📜"), () => openHQ(), "m149Hud", { id: "m149Hud", "aria-label": C.UI.hud }); b.append(h("small", {}, C.UI.hud)); d.body.append(b); }
  const n = Object.keys((profile() && profile().m149 && profile().m149.act) || {}).length; b.classList.toggle("has", n > 0);
}

/* ---------------- village Mission Commanders and boards */
export function siteOf(vid) {
  const g = game(); if (!g || !vid || !C.PLACE[vid]) return null; const off = C.PLACE[vid];
  if (g.ow && g.ow.on) { let s = null; try { const k = cmx(); s = k && k.sites && k.sites(); } catch (e) {} const c = s && s[vid] && s[vid].c; if (!c) return null; return [c[0] + off[0], c[1] + off[1]]; }
  return [off[0], off[1]];
}
const NPC = { vid: null, root: null, pos: null, line: 0 };
function buildNpc(vid) {
  const g = game(), c = ctx() || {}, T = c.T3 || {}, pos = siteOf(vid); if (!pos) return;
  NPC.vid = vid; NPC.pos = pos;
  if (!T.Mesh || !g.scene) return; // no 3D kit: the proximity button still works
  const cm = C.COMMANDERS[vid], col = (s) => parseInt(String(s).replace("#", ""), 16), ground = (c.TER && c.TER.height) || (() => (g.player && g.player.pos ? g.player.pos.y : 0));
  let y = 0; try { y = +ground(pos[0], pos[1]) || 0; } catch (e) {}
  const root = new T.Group(); root.name = "mhq149_" + vid; const M = (cc) => new T.MeshLambertMaterial({ color: cc });
  const body = new T.Mesh(new T.CylinderGeometry(0.3, 0.4, 1.2, 8), M(col(cm.color))); body.position.y = 0.6;
  const head = new T.Mesh(new T.SphereGeometry(0.23, 10, 8), M(0xd9b08c)); head.position.y = 1.42;
  const hair = new T.Mesh(new T.SphereGeometry(0.25, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), M(col(cm.hair))); hair.position.y = 1.47;
  const vest = new T.Mesh(new T.CylinderGeometry(0.33, 0.36, 0.5, 8), M(col((C.VILLAGES[vid] || {}).color || "#888"))); vest.position.y = 0.95;
  const fig = new T.Group(); fig.add(body, vest, head, hair); root.add(fig);
  const board = new T.Group(); board.position.set(1.8, 0, 0);
  const post1 = new T.Mesh(new T.BoxGeometry(0.12, 1.8, 0.12), M(0x4a3523)); post1.position.set(-0.8, 0.9, 0);
  const post2 = post1.clone(); post2.position.x = 0.8;
  const plank = new T.Mesh(new T.BoxGeometry(1.9, 1.1, 0.08), M(0x6b4e32)); plank.position.y = 1.35;
  const roof = new T.Mesh(new T.BoxGeometry(2.2, 0.1, 0.4), M(0x2a2a30)); roof.position.y = 1.98;
  board.add(post1, post2, plank, roof);
  for (let i = 0; i < 4; i++) { const sh = new T.Mesh(new T.BoxGeometry(0.34, 0.42, 0.02), M([0xeadfc8, 0xf0d9a8, 0xe6c9c9, 0xd6e2cf][i])); sh.position.set(-0.6 + i * 0.4, 1.38 + (i % 2 ? 0.08 : -0.08), 0.06); board.add(sh); }
  root.add(board); root.position.set(pos[0], y, pos[1]); g.scene.add(root); NPC.root = root;
}
function dropNpc() { try { if (NPC.root && NPC.root.parent) NPC.root.parent.remove(NPC.root); } catch (e) {} NPC.root = null; NPC.vid = null; NPC.pos = null; }
export function nearCommander() {
  const g = game(), pl = g && g.player; if (!pl || !pl.pos || !NPC.pos) return false;
  return Math.hypot(pl.pos.x - NPC.pos[0], pl.pos.z - NPC.pos[1]) < 7;
}
export function talkCommander() {
  const vid = NPC.vid || curVillage(), cm = vid && C.COMMANDERS[vid]; if (!cm) return;
  const p = profile(); onEvent(p, "talk", "cmd"); NPC.line = (NPC.line + 1) % cm.lines.length;
  try { W.SL && W.SL.hud && W.SL.hud.banner && W.SL.hud.banner(cm.name, cm.lines[NPC.line], 2600); } catch (e) {}
  openHQ("village");
}
function villageTick() {
  const d = D(); const vid = visible() && playing() ? curVillage() : null;
  if (vid !== NPC.vid || (vid && NPC.root && !NPC.root.parent)) { dropNpc(); if (vid && C.COMMANDERS[vid]) buildNpc(vid); }
  let b = d && d.getElementById("m149Near"); const show = vid && NPC.pos && nearCommander() && !V.panel;
  if (!show) { if (b) b.remove(); return; }
  if (!b && d && d.body) { const cm = C.COMMANDERS[vid]; b = btn("🏯 " + cm.name, talkCommander, "m149Near", { id: "m149Near" }); b.append(h("small", {}, "Mission board")); d.body.append(b); }
  if (NPC.root && NPC.root.children[0]) { try { const pl = game().player; NPC.root.children[0].rotation.y = Math.atan2(pl.pos.x - NPC.pos[0], pl.pos.z - NPC.pos[1]); } catch (e) {} }
}

/* ---------------- old-menu hooks */
// openMenu("missions") and the menu's Missions tab open HQ instead, only while HQ is visible (else the old flow runs)
export function menuHook(s) { if (forcedOff() || !visible()) return false; try { s && s.closeMenu && s.closeMenu(); } catch (e) {} setTimeout(() => openHQ(), 0); return true; }
export function tabHook() { if (forcedOff() || !visible()) return false; try { const g = game(); g && g.closeMenu && g.closeMenu(); } catch (e) {} setTimeout(() => openHQ(), 0); return true; }

/* ---------------- owner card (owner panel > Server) */
export const DEPLOY_MSG = "The live server does not know Mission HQ yet. Deploy srv199/worker.js first (see up149/DEPLOY.md).";
export function hookOwner() {
  const L = W.SLStoryLaunch; if (!L || typeof L.ownerCards !== "function") return false; if (L.ownerCards.__m149) return true;
  const o = L.ownerCards; const f = function (x) { const a = o.apply(this, arguments); try { const c = ownerCard(x); return Array.isArray(a) ? [...a, c] : a; } catch (e) { err(e); return a; } };
  for (const k of Object.keys(o)) f[k] = o[k]; f.__m149 = 1; L.ownerCards = f; return true;
}
function ownerCard(x) {
  return x.apiCard("📜 " + C.UI.title, (c, on) => {
    const msg = h("div", { class: "adMsg" }), state = h("p", { class: "muted" }, "Loading…"), log = h("div", { class: "m149OwnLog" });
    const run = async (action) => {
      msg.textContent = "Working…"; const j = await x.apiAdmin(action, {});
      if (j && j.token) ssSet(SS_TOK, j.token);
      if (j && j.ok && j.mhq) { const M = j.mhq; state.textContent = (M.live ? "🟢 Mission HQ is ON for players." : "⚪ OFF for players (you see an owner preview in game; TAB > Menu > Missions stays classic for them).") + " · rev " + (M.rev | 0); log.textContent = ""; for (const l of M.log || []) log.append(h("div", {}, new Date(l.t).toLocaleString() + " · " + l.what)); msg.textContent = "Done."; V.nextFetch = 0; }
      else msg.textContent = j && j.error && /Unknown (admin|mhq) action|unknown action/i.test(j.error) ? DEPLOY_MSG : x.apiErr(j || {});
      return j;
    };
    const b = (t, a, cls) => h("button", { class: "btn small" + (cls ? " " + cls : ""), type: "button", disabled: on ? null : true, onclick: () => run(a) }, t);
    c.append(x.muted("Mission HQ: the Missions button, village Commanders, emergency missions and mission chains. Off for players until you turn it on; while off, you (owner) see it in game to test."), state,
      x.row(b("Turn on for players", "mhq_on", "primary"), b("Turn off", "mhq_off"), b("↻ Refresh", "mhq_view")), msg, h("h4", {}, "Log (newest first)"), log);
    if (on) run("mhq_view"); else state.textContent = "Server not reachable here.";
  });
}

/* ---------------- boot */
function css() { const d = D(); if (!d || !d.head || d.getElementById("m149Css")) return; const l = d.createElement("link"); l.id = "m149Css"; l.rel = "stylesheet"; l.href = new URL("mhq149.css?v=up149", import.meta.url).href; d.head.append(l); }
let rafOn = false, lastPlay = false, hudT = 0, watchT = 0;
function tick() {
  try {
    const t = Date.now(), pl = playing();
    if (forcedOff()) { closeHQ(); hudButton(); paintTracker(); dropNpc(); }
    else {
      hookOwner();
      if (pl !== lastPlay) { lastPlay = pl; V.nextFetch = 0; }
      if (t >= V.nextFetch) { V.nextFetch = t + (pl ? 60000 : 150000); refresh().catch(err); }
      if (pl && visible() && t - watchT > 250) { watchT = t; watch(); }
      if (t - hudT > 400) { hudT = t; hudButton(); paintTracker(); villageTick(); }
    }
  } catch (e) { err(e); }
  W.requestAnimationFrame ? W.requestAnimationFrame(tick) : setTimeout(tick, 100);
}
let busOn = false;
function hookBus() { if (busOn) return; const c = ctx(); if (c && c.bus && typeof c.bus.on === "function") { busOn = true; c.bus.on("mission", onGameMission); } }
export function boot() {
  if (W.__m149Booted) return; W.__m149Booted = true; css(); hookOwner();
  const d = D();
  if (d) d.addEventListener("keydown", (e) => { if (e.key === "Escape") { if (d.getElementById("m149Done")) { d.getElementById("m149Done").remove(); V.done = null; e.stopPropagation(); return; } if (V.panel) { closeHQ(); e.stopPropagation(); } } }, true);
  const tb = setInterval(() => { hookBus(); if (busOn) clearInterval(tb); }, 1000);
  if (!rafOn) { rafOn = true; tick(); }
}
globalThis.SL149tc = (n, e, t) => { try { return onEvent(n, e, t); } catch (x) { err(x); return 0; } };
globalThis.SL149om = (s, P) => { try { return menuHook(s, P); } catch (x) { err(x); return false; } };
globalThis.SL149tab = (n) => { try { return tabHook(n); } catch (x) { err(x); return false; } };
export const API = { VER, V, stats, refresh, act, take, visible, statsOf, squadSize, save, listFor, statusOf, byId, fromLegacy, onEvent, watch, perfOf, progressOf, primaryDone, applyReward, openHQ, closeHQ, paint, showDone, paintTracker, hudButton, siteOf, nearCommander, talkCommander, menuHook, tabHook, hookOwner, startMission, abandonMission, finishMission };
W.SLMhq149 = API;
if (!globalThis.__slMhq149NoBoot && W.document) { try { boot(); } catch (e) { console.warn("mhq149 boot", e); } }
export { startMission, abandonMission, finishMission };
