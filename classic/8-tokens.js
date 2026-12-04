/* tokens.js (up70) - Shinobi Legacy: Remastered, Shinobi Tokens (ST) wallet in the game.
   The server owns every number. This file only:
     - finds who you are (your cloud save, or a device wallet the server hands out) and asks the server for your wallet;
     - reports what you did in the game (missions, bosses, tournament matches, kills, training hits, XP, places visited)
       without ever saying how many tokens that is worth: the server decides;
     - sends claims, purchases and equips, each with an idempotency key so a double click or a retry is charged once;
     - applies what you bought to your save (spin scrolls into your inventory, limited jutsu into your jutsu list) and
       tells the server it landed;
     - keeps the last wallet it saw so the shop can show your balance offline (read-only: buying needs the server).
   window.SLEco is the API the shop UI (shop2.js) and the looks layer (cos.js) use.
   localStorage keys: sl_eco_w (device wallet id + secret), sl_eco_view (last wallet seen). Save field: profile.eco.ack (applied purchases). */
import { ECO } from "./shop_core.js?v=up75";
import { CATALOG } from "./catalog.js?v=up107";
export const VERSION = "eco70.1";
const W = typeof window !== "undefined" ? window : globalThis;
const LS_W = "sl_eco_w", LS_V = "sl_eco_view";
const lsGet = (k) => { try { return W.localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { v == null ? W.localStorage.removeItem(k) : W.localStorage.setItem(k, v); } catch (e) {} };
const jget = (k) => { try { return JSON.parse(lsGet(k) || "null"); } catch (e) { return null; } };
const rid = () => { const a = new Uint8Array(9); try { (W.crypto || globalThis.crypto).getRandomValues(a); } catch (e) { for (let i = 0; i < 9; i++) a[i] = Math.random() * 256 | 0; } return Array.from(a, (x) => x.toString(16).padStart(2, "0")).join(""); };
const RANK_LV = [1, 3, 6, 10, 14, 18, 25];

export const S = { view: jget(LS_V), online: false, busy: 0, err: "", status: null, listeners: [], q: [], agg: { kill: 0, train: 0, xp: 0 }, flushT: 0, hooked: false, lastSeen: 0, pageAt: Date.now(), statT: 0, applying: false };
export const catalog = () => CATALOG;
// relative /api/... : slnet.js sends it to window.SL_SERVER (the game server), like every other /api call in the game
export function base() { const b = W.SL_SERVER; return typeof b === "string" && /^https?:\/\//.test(b) ? b.replace(/\/+$/, "") : ""; }
function emit() { for (const f of S.listeners.slice()) try { f(S); } catch (e) {} }
export function on(f) { S.listeners.push(f); return () => { const i = S.listeners.indexOf(f); i >= 0 && S.listeners.splice(i, 1); }; }
const ownerTok = () => { try { const a = W.SLOwnerAuth; return a && a.unlocked && a.unlocked() ? a.serverCode() : ""; } catch (e) { return ""; } };
export const isOwner = () => { try { const a = W.SLOwnerAuth; return !!(a && a.unlocked && a.unlocked()); } catch (e) { return false; } };
export const shopLive = () => !!(S.status ? S.status.shopLive : S.view && S.view.shopLive);
export const rewardsLive = () => !!(S.status ? S.status.rewardsLive : S.view && S.view.rewardsLive);

async function post(op, body, timeout = 8000) {
  const f = W.fetch || globalThis.fetch, url = base() + "/api/eco/" + op;
  const ac = typeof AbortController === "function" ? new AbortController() : null, to = ac ? setTimeout(() => ac.abort(), timeout) : 0;
  try { const r = await f.call(W, url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body || {}), signal: ac ? ac.signal : undefined, cache: "no-store" }); let j = null; try { j = await r.json(); } catch (e) {} return { s: r.status, j: j || {} }; }
  catch (e) { return { s: 0, j: { error: "No connection to the game server" } }; }
  finally { to && clearTimeout(to); }
}
// who you are: your cloud save when this device is linked to one, else a device wallet
function cloud() { const c = jget("shinobi_cloud_v1"); return c && typeof c.code === "string" && typeof c.dev === "string" ? { cc: c.code, dev: c.dev } : null; }
async function creds() {
  const c = cloud(), d = jget(LS_W);
  if (c) {
    if (d && d.wid && d.linked !== c.cc) { const r = await post("link", { ...c, wid: d.wid, wsec: d.wsec }); if (r.s === 200 || (r.s === 403 && /check failed/.test(r.j.error || ""))) { d.linked = c.cc; lsSet(LS_W, JSON.stringify(d)); } }
    return c;
  }
  if (d && d.wid && d.wsec) return { wid: d.wid, wsec: d.wsec };
  const r = await post("new", {}); if (r.s === 200 && r.j.wid) { lsSet(LS_W, JSON.stringify({ wid: r.j.wid, wsec: r.j.wsec, at: Date.now() })); return { wid: r.j.wid, wsec: r.j.wsec }; }
  return null;
}
function profile() { try { return W.SL && W.SL.profile || null; } catch (e) { return null; } }
export function prof() {
  const p = profile(); if (!p) return null;
  const lvl = Math.max(1, p.level | 0); let rankI = 0; for (let i = 0; i < RANK_LV.length; i++) if (lvl >= RANK_LV[i]) rankI = i;
  let elch = 0; try { for (const k of Object.keys(p.em || {})) elch += Object.keys((p.em[k] && p.em[k].ch) || {}).length; } catch (e) {}
  let bounty = 0; try { for (const v of Object.values((p.bounty && p.bounty.done) || {})) bounty += Math.max(0, +v || 0); } catch (e) {}
  return { lvl, rankI, reb: Math.max(0, p.reb | 0), elch, base: { mis: ((p.missions && p.missions.done) || []).length, boss: Math.max(0, p.bossKills | 0), twin: Math.max(0, (p.tourney && p.tourney.wins) | 0), bounty } };
}
function take(r) {
  if (r.s === 200 && r.j && r.j.ok) { S.view = r.j; S.online = true; if (typeof r.j.now === "number") S.skew = r.j.now - Date.now(); S.err = ""; S.lastSeen = Date.now(); const keep = { ...r.j }; delete keep.res; lsSet(LS_V, JSON.stringify(keep)); applyGrants(); syncLj(); syncMythic(); emit(); }
  else if (r.s === 0) { S.online = false; S.err = r.j.error; emit(); }
  return r;
}
async function call(op, extra) { const c = await creds(); if (!c) { S.online = false; S.err = "No connection to the game server"; emit(); return { s: 0, j: { error: S.err } }; } const t = ownerTok(); return take(await post(op, { ...c, ...(t ? { ownerTok: t } : {}), ...(extra || {}) })); }
export function refresh(withProf = true) { const p = withProf ? prof() : null; return call("state", p ? { prof: p } : {}); }
// up107: the boss gear drop report (boss107.js). Only this op; the server rolls and grants.
export function op(name, extra) { return name === "bdrop" ? call(name, extra || {}) : Promise.resolve({ s: 400, j: { error: "Unknown op" } }); }
export async function claim(kind, id) { const r = await call("claim", { kind, id: String(id), idem: rid() }); return r; }
const pendBuy = new Map();
export async function buy(id, price, preview) {
  if (!S.online && S.view) return { s: 0, j: { error: "You are offline. Buying needs the game server." } };
  let key = pendBuy.get(id); if (!key) { key = rid(); pendBuy.set(id, key); }   // the same key on a retry: charged once
  const r = await call("buy", { id, price, idem: key, preview: preview ? 1 : 0 });
  if (r.s !== 0) pendBuy.delete(id);
  return r;
}
// ---------------------------------------------------------------- up72: Mythic Collection packs
const pendPack = new Map();
export async function buyPack(pack, price, preview) {
  if (!S.online && S.view) return { s: 0, j: { error: "You are offline. Buying needs the game server." } };
  let key = pendPack.get(pack); if (!key) { key = rid(); pendPack.set(pack, key); }   // a retry reuses the key: charged once
  const r = await call("pack", { pack, price, idem: key, preview: preview ? 1 : 0 });
  if (r.s !== 0) pendPack.delete(pack);
  return r;
}
export function packsOwned() { return (S.view && S.view.packs) || {}; }
export function drops() { return (S.view && S.view.drops) || {}; }
// pack item ids this wallet owns (ECO.PACK_OF lists every pack item)
export function packItemsOwned() { const own = (S.view && S.view.own) || {}; return Object.keys(ECO.PACK_OF).filter((id) => own[id] > 0); }
// tell the Mythic content module (mythic_drop.js, window.SLMythic) what this player owns and has equipped
let lastSync = "";
export function syncMythic(force) {
  try {
    const M = W.SLMythic; if (!M || !S.view) return false;
    const ids = packItemsOwned(), e = equipped(), eq = {}; for (const k of ECO.PACK_SLOTS) if (e["p_" + k]) eq[k] = e["p_" + k];
    const key = ids.join(",") + "|" + JSON.stringify(eq);
    if (!force && key === lastSync) return true; lastSync = key;
    if (typeof M.setOwned === "function") M.setOwned(ids.slice());
    if (typeof M.setEquipped === "function") M.setEquipped({ ...eq });
    return true;
  } catch (e) { return false; }
}
export function equip(eq) { return call("equip", { eq, idem: rid() }); }
export function use(id) { return call("use", { id, idem: rid() }); }
export function owned(id) { const v = S.view; return !!(v && v.own && v.own[id] > 0); }
export function count(id) { const v = S.view; return (v && v.own && v.own[id]) || 0; }
export function equipped() { const v = S.view; return (v && v.eq) || { acc: [] }; }
export function ov() { return (S.view && S.view.ov) || { rev: 0, prices: {}, ex: [], days: {}, lim: [], lj: {} }; }
export const now = () => Date.now() + (S.skew || 0);   // server clock
export function rotation(t) { return ECO.rotation(CATALOG, ov(), t || now()); }
export function item(id) { return ECO.index(CATALOG, ov()).get(id) || null; }

// ---------------------------------------------------------------- purchases landing in your save
function bus() { try { const c = W.__SL2cctx && W.__SL2cctx(); return c && c.bus; } catch (e) { return null; } }
function saveNow() { try { W.SL && W.SL.saveNow && W.SL.saveNow(false); } catch (e) {} }
function applyGrants() {
  const v = S.view, p = profile(); if (!v || !p || !Array.isArray(v.grants) || !v.grants.length || S.applying) return;
  S.applying = true;
  try {
    p.eco = p.eco && typeof p.eco === "object" ? p.eco : {}; const ack = p.eco.ack = Array.isArray(p.eco.ack) ? p.eco.ack : [];
    const done = [];
    for (const g of v.grants) {
      if (!g || !g.g) continue;
      if (ack.includes(g.g)) { done.push(g.g); continue; }
      const it = item(g.id) || (CATALOG.items.find((x) => x.id === g.id));
      if (g.id && /^lj_/.test(g.id)) { const d = (ov().lj || {})[g.id]; if (d) addLj(p, g.id, d); }
      else if (it && it.grant && it.grant.inv) { p.inventory = p.inventory || {}; p.inventory[it.grant.inv] = (p.inventory[it.grant.inv] || 0) + (it.grant.n || 1); const b = bus(); b && b.emit("inventory"); b && b.emit("toast", { text: "🎁 " + it.name + " added to your inventory", kind: "good" }); }
      ack.push(g.g); done.push(g.g);
    }
    if (ack.length > 150) ack.splice(0, ack.length - 150);
    if (done.length) { saveNow(); creds().then((c) => c && post("ack", { ...c, g: done })); }
  } catch (e) {} finally { S.applying = false; }
}
const EL_NAMES = { fire: ["Fire", "#ff6a2a"], water: ["Water", "#3fa4ff"], wind: ["Wind", "#9fe0b0"], earth: ["Earth", "#b08a50"], lightning: ["Lightning", "#9fd0ff"], yin: ["Yin", "#9a5aff"] };
function ljEntry(id, d) { const b = d.base || {}; return { id: "custom_" + id, name: String(d.name || id).slice(0, 40), element: EL_NAMES[b.element] ? b.element : "fire", color: b.color || "#e0283c", damage: Math.max(10, Math.min(400, b.damage | 0 || 100)), cost: Math.max(5, Math.min(200, b.cost | 0 || 40)), cooldown: Math.max(1, Math.min(60, +b.cooldown || 8)), shape: ["projectile", "aoe", "dash"].includes(b.shape) ? b.shape : "projectile", icon: b.icon || "✨", lj: id }; }
function register(e) { try { const c = W.__SL2cctx && W.__SL2cctx(), J = c && c.JUTSU; if (!J) return; const el = EL_NAMES[e.element] || EL_NAMES.fire; J[e.id] = { id: e.id, custom: true, power: e.damage, name: e.name, nature: el[0], type: "Custom", cost: e.cost, cooldown: e.cooldown, icon: e.icon, color: e.color || el[1], shape: e.shape, element: e.element, desc: "Limited jutsu · " + el[0] + " · " + e.damage + " damage." }; } catch (e2) {} }
function addLj(p, id, d) {
  p.customJutsu = Array.isArray(p.customJutsu) ? p.customJutsu : [];
  if (p.customJutsu.some((x) => x && x.lj === id)) return;
  const e = ljEntry(id, d); p.customJutsu.push(e); register(e);
  const b = bus(); b && b.emit("toast", { text: "✨ New jutsu: " + e.name + " (set it in your jutsu slots)", kind: "good" }); b && b.emit("stats");
}
// a limited jutsu you own stays yours: if it went missing from this save (other slot, deleted), put it back
function syncLj() {
  const v = S.view, p = profile(); if (!v || !p) return;
  let ch = false;
  for (const id of Object.keys(v.own || {})) {
    if (!/^lj_/.test(id) || !(v.own[id] > 0)) continue;
    const have = (p.customJutsu || []).find((x) => x && x.lj === id);
    if (have) { register(have); continue; }
    const d = (ov().lj || {})[id] || (p.eco && p.eco.ljDefs && p.eco.ljDefs[id]); if (!d) continue;
    addLj(p, id, d); ch = true;
  }
  // remember the definitions this save got, so a jutsu that has left the shop can still be restored here
  try { p.eco = p.eco || {}; p.eco.ljDefs = p.eco.ljDefs || {}; for (const id of Object.keys(v.own || {})) { const d = (ov().lj || {})[id]; if (d && /^lj_/.test(id)) p.eco.ljDefs[id] = { name: d.name, base: d.base }; } } catch (e) {}
  if (ch) saveNow();
}

// ---------------------------------------------------------------- what you did in the game
function push(e, soon) { if (!rewardsLive()) return; S.q.push(e); if (S.q.length > 25) S.q.shift(); schedule(soon ? 1500 : 20000); }
function schedule(ms) { if (S.flushT && ms > 1500) return; clearTimeout(S.flushT); S.flushT = setTimeout(flush, ms); }
let flushing = false, tries = 0;
export async function flush() {
  S.flushT = 0; if (flushing) { schedule(3000); return; }
  const evs = S.q.splice(0, 25); const a = S.agg;
  if (a.kill) evs.push({ k: "kill", n: Math.min(80, a.kill) }); if (a.train) evs.push({ k: "train", n: Math.min(240, a.train) }); if (a.xp) evs.push({ k: "xp", n: a.xp });
  S.agg = { kill: Math.max(0, a.kill - 80), train: Math.max(0, a.train - 240), xp: 0 };
  if (!evs.length) return;
  if (!rewardsLive()) return;
  flushing = true;
  try {
    const r = await call("earn", { evs, idem: rid(), prof: prof() || undefined });
    if (r.s === 0) { if (++tries <= 2) { S.q.unshift(...evs.filter((x) => x.k !== "kill" && x.k !== "train" && x.k !== "xp").slice(0, 10)); schedule(15000); } else tries = 0; }   // offline: nothing is kept for later
    else { tries = 0; const got = r.j && r.j.res && r.j.res.got; if (got > 0) { const b = bus(); b && b.emit("toast", { text: "+" + got + " Shinobi Tokens", kind: "good", quiet: true }); } }
  } finally { flushing = false; }
}
const slug = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 40) || "mission";
let lastSquad = 0;
function squadDone(rank) { const t = Date.now(); if (t - lastSquad < 3000) return; lastSquad = t; push({ k: "mis", id: "sq_" + t, kind: "squad", rank: ECO.RANKS.includes(rank) ? rank : "D" }, true); }
export function hook() {
  if (S.hooked) return true;
  const b = bus(); const g = W.SL && W.SL.game; if (!b || !g) return false;
  S.hooked = true;
  b.on("mission", (e) => { try { if (!e || e.type !== "complete" || !e.mission) return; const m = e.mission; if (m.id) push({ k: "mis", id: String(m.id), kind: "lo", rank: m.rank }, true); else push({ k: "mis", id: slug(m.name), kind: "clan", rank: "C" }, true); } catch (x) {} });
  b.on("bossDefeated", (e) => push({ k: "boss", id: slug((e && e.name) || "boss") }, true));
  b.on("tourney", (e) => { if (!e) return; if (e.type === "report") push({ k: "tour", win: !!e.won }, true); else if (e.type === "join") push({ k: "event" }); });
  b.on("dummyHit", () => { S.agg.train++; });
  b.on("xp", (e) => { const n = +(e && e.amount) || 0; if (n > 0) S.agg.xp += Math.min(n, 5e6); });
  b.on("owSpot", (e) => e && e.id && push({ k: "spot", id: String(e.id).slice(0, 40) }));
  b.on("playerDown", () => push({ k: "down" }));
  b.on("bounty", (e) => e && e.type === "complete" && push({ k: "bounty" }));
  for (const k of ["levelup", "rankup", "rebirth", "achievement"]) b.on(k, () => { clearTimeout(S.statT); S.statT = setTimeout(() => refresh(true), 4000); });
  b.on("playerReady", () => setTimeout(() => { applyGrants(); syncLj(); refresh(true); }, 1500));
  /*hg153{ up153 hook guard: copy the other modules' "__" marks onto a new wrapper, skip when our own wrapper is already in the chain, depth cap 32 */function hg153on(k){try{var v=W.localStorage&&W.localStorage.getItem(k);return v!=="0"&&v!=="off";}catch(e){return true;}}function hg153has(f,t){for(var i=0;f&&i<64;i++,f=f._sl153in)if(f._sl153===t||f["__"+t])return true;return false;}function hg153cap(f,dk,t){if(f&&(f[dk]|0)>=32){if(!hg153cap[t]){hg153cap[t]=1;try{console.warn("up153: "+t+" hook chain at the depth cap, not wrapping again");}catch(e){}}return true;}return false;}function hg153mark(w,f,dk,t){if(f)for(var k of Object.keys(f))if(k.startsWith("__"))w[k]=f[k];w[dk]=(f?(f[dk]|0):0)+1;w._sl153=t;w._sl153in=f||null;return w;}function hg153dd(a){if(!Array.isArray(a))return a;var s=new Set();return a.filter(function(x){if(!x)return false;var k=x.id!=null?"i"+x.id:"n"+x.name+"@"+x.at;if(s.has(k))return false;s.add(k);return true;});}/*}hg153*/
  const wrapKill = () => { const G = W.SL && W.SL.game; if (!G || typeof G.onEnemyKilled !== "function" || G.onEnemyKilled.__eco) return; const HG = hg153on("slWrapGuard"); if (HG && (hg153has(G.onEnemyKilled, "eco") || hg153cap(G.onEnemyKilled, "__slDepth", "enemyKilled"))) return; const o = G.onEnemyKilled; const f = function (e) { try { if (e && !e.isDummy && !e.__czHit) S.agg.kill++; } catch (x) {} return o.apply(this, arguments); }; if (HG) hg153mark(f, o, "__slDepth", "eco"); f.__eco = 1; G.onEnemyKilled = f; };
  wrapKill(); setInterval(wrapKill, 5000);
  // squad missions (academy squads) have no bus event: their banner / their toast says it
  const wrapBanner = () => { const h = W.SL && W.SL.hud; if (!h || typeof h.banner !== "function" || h.banner.__eco) return; const HG = hg153on("slWrapGuard"); if (HG && (hg153has(h.banner, "eco") || hg153cap(h.banner, "__slDepth", "banner"))) return; const o = h.banner; const f = function (a, s) { try { const m = /^([DCBAS])-rank cleared/.exec(String(s || "")); if (/^Mission complete/.test(String(a || "")) && m) squadDone(m[1]); } catch (x) {} return o.apply(this, arguments); }; if (HG) hg153mark(f, o, "__slDepth", "eco"); f.__eco = 1; h.banner = f; };
  wrapBanner(); setInterval(wrapBanner, 5000);
  // watch only the #p1toast element (created on first toast), never the whole page
  let toastEl = null, lastTxt = "";
  const watchToast = () => { try { const t = W.document.getElementById("p1toast"); if (!t || t === toastEl) return; toastEl = t; new MutationObserver(() => { const x = t.textContent || ""; if (x === lastTxt) return; lastTxt = x; const m = /^🏆 ([DCBAS])-rank cleared:/.exec(x); if (m) squadDone(m[1]); }).observe(t, { childList: true, characterData: true, subtree: true }); } catch (e) {} };
  watchToast(); setInterval(watchToast, 3000);
  setInterval(() => { if (S.agg.kill || S.agg.train || S.agg.xp || S.q.length) flush(); }, 60000);
  return true;
}

// ---------------------------------------------------------------- server status (shopLive / rewardsLive / reload)
export function applyStatus(st) {
  if (!st || typeof st !== "object") return;
  const was = S.status; S.statAt = Date.now(); S.status = { shopLive: st.shopLive === true, rewardsLive: st.rewardsLive === true, reloadAt: st.reloadAt || 0, rev: st.shopRev || 0, now: st.now };
  if (!was || was.shopLive !== S.status.shopLive || was.rewardsLive !== S.status.rewardsLive || (S.view && S.view.ov && S.view.ov.rev !== S.status.rev)) { emit(); if (was && S.view && S.view.ov && S.view.ov.rev !== S.status.rev) refresh(false); }
  if (S.status.reloadAt) reloadPush({ at: S.status.reloadAt, skipOwner: true, viaStatus: true });
}
// Owner panel "Refresh all servers": save first, then reload. Never twice for the same broadcast, never inside the first 20 s of a page.
export function reloadPush(m) {
  try {
    const at = +m.at || 0; if (!at) return;
    const k = "sl_eco_rl", seen = +(W.sessionStorage && W.sessionStorage.getItem(k)) || 0;
    if (at <= seen || at < S.pageAt - 5 * 60000) return;
    if (m.viaStatus && at < S.pageAt) return;                       // this page loaded after that broadcast already
    if (m.skipOwner !== false && isOwner()) { W.sessionStorage && W.sessionStorage.setItem(k, String(at)); return; }
    W.sessionStorage && W.sessionStorage.setItem(k, String(at));
    if (Date.now() - S.pageAt < 20000 && !m.restart) return;
    const go = () => { try { W.__SL2saveProfile ? W.__SL2saveProfile() : saveNow(); } catch (e) {} try { W.location.reload(); } catch (e) {} };
    const b = bus(); b && b.emit("toast", { text: "🔄 The game is refreshing for an update… your progress is saved", kind: "warn" });
    setTimeout(go, 2500);
  } catch (e) {}
}
export function boot() {
  if (W.SLEco && W.SLEco.VERSION) return W.SLEco;
  const api = { VERSION, S, now, on, refresh, claim, op, buy, buyPack, packsOwned, drops, packItemsOwned, syncMythic, equip, use, owned, count, equipped, rotation, item, ov, catalog, shopLive, rewardsLive, isOwner, prof, flush, applyStatus, reloadPush, ECO };
  W.SLEco = api;
  const prev = W.__slReloadPush; W.__slReloadPush = (m) => { try { prev && prev(m); } catch (e) {} reloadPush(m); };
  const tryHook = () => { if (!hook()) setTimeout(tryHook, 2000); }; tryHook();
  setTimeout(() => refresh(true), 3000);
  // mythic_drop.js may load after us: hand it the ownership we already know (from the last saved view too)
  setInterval(() => { if (W.SLMythic && !W.SLMythic.__ecoSynced) { if (syncMythic(true)) W.SLMythic.__ecoSynced = 1; } }, 2000);
  setInterval(() => { if (W.document && W.document.visibilityState === "visible") refresh(true); }, 5 * 60000);
  return api;
}
