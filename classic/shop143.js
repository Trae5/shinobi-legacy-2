/* shop143.js (up143) - SHINOBI TOKEN MARKETPLACE for Shinobi Legacy: Remastered.
   Cosmetics, titles, emotes, utility items, limited collections and the Black Market, paid in ST (Shinobi Tokens) only.
   It extends the existing Item Shop: it adds one "Marketplace" button inside the Item Shop window (#sl2shop, shop2.js)
   and opens its own panel from there. It uses the same wallet as the Item Shop (tokens.js / SLEco): cloud save when
   linked, else this device's wallet. No new currency, no real money.
   Hidden by default. Nothing is drawn, fetched or patched unless BOTH are true:
     - the testing switch: window.__slShop143 === true, or localStorage slShop143 = "1"
     - the game server reports the Item Shop open (/api/status shopLive)
   Force off: window.__slShop143 = false or localStorage slShop143 = "0" (wins over everything).
   Buying also needs the owner's switch on the server (admin shop143_on -> status shop143Live); the server checks the
   catalog, price, stock, Black Market rotation, ownership and the ST balance, and charges the wallet. This file only
   shows the answer.
   Save: profile.s143 = { v:1, own:{id:count}, eq:{slot:id} }. Written only after the player owns something; an old save
   without it reads as "owns nothing". Nothing else in the save is touched. */
import { SHOP143, ITEMS, byId, RARITY, bmRotation } from "./shop143_items.js?v=up143";
export const VERSION = "s143.1";
const W = typeof window !== "undefined" ? window : globalThis;
const HAS_DOM = typeof document !== "undefined" && typeof W.addEventListener === "function";

// ==== ui start ====  (shared with up143/preview.html, which inlines this section: no game, no network in here)
const UI_CSS = `
.m143{position:fixed;inset:0;z-index:9600;display:none;flex-direction:column;color:#ece6da;font:14px/1.35 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;
 background:radial-gradient(ellipse at 50% 0,rgba(90,40,140,.28),transparent 60%),linear-gradient(180deg,#0c0a10,#060508)}
.m143.on{display:flex}
.m143 *{box-sizing:border-box}
.m143 button{font:inherit;color:inherit;cursor:pointer}
.m143 .top{display:flex;align-items:center;gap:10px;padding:10px 14px;border-bottom:1px solid #2a2333;flex-wrap:wrap}
.m143 .ttl{font-weight:900;letter-spacing:.22em;font-size:15px;color:#f3d88a}
.m143 .bal{margin-left:auto;font-weight:800;color:#f3d88a;white-space:nowrap}
.m143 .x{background:#16121c;border:1px solid #3a3046;border-radius:8px;padding:4px 10px;font-size:18px;line-height:1}
.m143 .cats{display:flex;gap:6px;overflow-x:auto;padding:8px 14px;border-bottom:1px solid #1f1a27;-webkit-overflow-scrolling:touch}
.m143 .cat{flex:none;background:#14111a;border:1px solid #2e2638;border-radius:16px;padding:5px 11px;font-size:12px;white-space:nowrap}
.m143 .cat.sel{border-color:#f3d88a;color:#f3d88a}
.m143 .cat.bm{border-color:#6b2a8a}
.m143 .body{flex:1;min-height:0;overflow:auto;padding:12px 14px 20px}
.m143 .note{font-size:12px;color:#a99cb8;margin:0 0 10px}
.m143 .bmh{display:flex;justify-content:space-between;align-items:center;background:linear-gradient(90deg,#1c0f26,#0f0a14);border:1px solid #4a2266;border-radius:10px;padding:8px 12px;margin-bottom:10px}
.m143 .bmh b{letter-spacing:.2em;color:#c79bff}
.m143 .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
.m143 .card{position:relative;background:#120f17;border:1px solid #2a2333;border-radius:12px;padding:8px;display:flex;flex-direction:column;gap:4px;border-top:3px solid var(--r)}
.m143 .card.sel{box-shadow:0 0 0 1px var(--r),0 0 16px -6px var(--r)}
.m143 .pv{height:96px;border-radius:8px;background:#0b0910;display:flex;align-items:center;justify-content:center;overflow:hidden}
.m143 .pv svg{width:100%;height:100%}
.m143 .nm{font-weight:700;font-size:13px}
.m143 .rr{font-size:10px;letter-spacing:.16em;color:var(--r);text-transform:uppercase}
.m143 .pr{font-weight:800;color:#f3d88a}
.m143 .tag{position:absolute;top:6px;right:6px;font-size:9px;letter-spacing:.14em;padding:2px 6px;border-radius:10px;background:#000a;border:1px solid var(--r);color:var(--r)}
.m143 .left{font-size:11px;color:#a99cb8}
.m143 .act{margin-top:auto;padding:7px;border-radius:8px;border:1px solid #6a5a2a;background:linear-gradient(180deg,#3a2c10,#1e1608);font-weight:800;font-size:12px;letter-spacing:.1em}
.m143 .act[disabled]{opacity:.45;cursor:default}
.m143 .act.eq{border-color:#3a6a3a;background:linear-gradient(180deg,#183018,#0c180c)}
.m143 .colh{margin:14px 0 6px;font-weight:800;letter-spacing:.14em;color:#f3d88a;font-size:12px}
.m143 .msg{min-height:18px;font-size:12px;color:#f0a8a0;padding:0 14px 8px}
.m143 .msg.ok{color:#b8e8a0}
@media (max-width:480px){.m143 .grid{grid-template-columns:repeat(2,1fr)}.m143 .pv{height:80px}}
`;
const fmt = (n) => String(Math.max(0, Math.round(n || 0))).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function hsh(s) { let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
// simple original procedural preview: a shape per slot, colored by rarity, with a seeded spark pattern
export function previewSvg(it, rar) {
  const c = (rar && rar.color) || "#aaa", h = hsh(it.id), g = (it.style && it.style.g) || c, s = it.slot || it.category;
  const sp = []; for (let i = 0; i < 7; i++) { const x = 10 + ((h >>> (i * 3)) % 80), y = 8 + ((h >>> (i * 4 + 1)) % 50); sp.push(`<circle cx="${x}" cy="${y}" r="${1 + (i % 3) * .6}" fill="${c}" opacity=".7"/>`); }
  let art;
  if (s === "title") art = `<text x="50" y="38" text-anchor="middle" font-size="9" font-weight="800" fill="${(it.style && it.style.c) || c}" stroke="${g}" stroke-width=".4">${esc(it.name.slice(0, 22))}</text>`;
  else if (s === "face") art = `<path d="M30 16 Q50 6 70 16 L66 44 Q50 58 34 44 Z" fill="#1a1418" stroke="${c}" stroke-width="2"/><path d="M38 28 l8 3 M62 28 l-8 3" stroke="${c}" stroke-width="3"/>`;
  else if (s === "head" || s === "halo") art = s === "halo" ? `<ellipse cx="50" cy="20" rx="22" ry="6" fill="none" stroke="${c}" stroke-width="3"/><circle cx="50" cy="44" r="12" fill="#222"/>` : `<path d="M28 40 L34 18 L42 30 L50 12 L58 30 L66 18 L72 40 Z" fill="${g}" stroke="${c}" stroke-width="2"/>`;
  else if (s === "back" || s === "outfit") art = `<path d="M50 10 Q20 20 18 54 L50 46 L82 54 Q80 20 50 10 Z" fill="${g}" opacity=".85" stroke="${c}" stroke-width="2"/>`;
  else if (s === "weapon_skin") art = `<path d="M22 50 L74 10 L78 14 L26 54 Z" fill="${c}"/><rect x="16" y="48" width="14" height="5" transform="rotate(-38 23 50)" fill="#444"/>`;
  else if (s === "weapon_trail" || s === "trail") art = `<path d="M10 50 Q50 0 90 30" fill="none" stroke="${c}" stroke-width="6" stroke-linecap="round" opacity=".8"/><path d="M14 52 Q50 10 88 34" fill="none" stroke="#fff" stroke-width="1.5" opacity=".6"/>`;
  else if (s === "aura" || s === "eyes" || s === "steps") art = `<circle cx="50" cy="32" r="22" fill="${c}" opacity=".18"/><circle cx="50" cy="32" r="14" fill="none" stroke="${c}" stroke-width="2" stroke-dasharray="3 3"/><circle cx="50" cy="32" r="6" fill="#222"/>`;
  else if (s === "companion") art = `<path d="M20 40 Q35 14 52 30 Q66 44 80 22 Q76 46 56 46 Q40 48 20 40 Z" fill="${g}" stroke="${c}" stroke-width="2"/><circle cx="74" cy="26" r="2" fill="#fff"/>`;
  else if (s === "entrance") art = `<circle cx="50" cy="32" r="20" fill="none" stroke="${c}" stroke-width="3"/><circle cx="50" cy="32" r="10" fill="none" stroke="${c}" stroke-width="2" opacity=".6"/>`;
  else if (it.category === "utility") art = `<rect x="30" y="14" width="40" height="36" rx="4" fill="#d8c79a"/><rect x="26" y="12" width="48" height="6" rx="3" fill="${c}"/><rect x="26" y="46" width="48" height="6" rx="3" fill="${c}"/>`;
  else if (it.category === "emote") art = `<circle cx="50" cy="16" r="7" fill="${c}"/><path d="M50 23 L50 42 M50 30 L36 ${24 + h % 14} M50 30 L64 ${24 + (h >>> 4) % 14} M50 42 L40 56 M50 42 L60 56" stroke="${c}" stroke-width="4" stroke-linecap="round"/>`;
  else art = `<rect x="34" y="40" width="32" height="10" fill="#333"/><path d="M50 8 L66 40 L34 40 Z" fill="${g}" stroke="${c}" stroke-width="2"/>`;
  return `<svg viewBox="0 0 100 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${sp.join("")}${art}</svg>`;
}
// mount the marketplace panel. api: { state() -> V, db, now(), buy(id), equip(id), close() }
export function mountMarket(doc, api) {
  if (!doc.getElementById("m143css")) { const st = doc.createElement("style"); st.id = "m143css"; st.textContent = UI_CSS; (doc.head || doc.body).appendChild(st); }
  const root = doc.createElement("div"); root.className = "m143"; root.id = "sl143market"; root.setAttribute("role", "dialog"); root.setAttribute("aria-label", "Marketplace");
  doc.body.appendChild(root);
  const DB = api.db, RAR = Object.fromEntries(DB.rarities.map(([k, n, c]) => [k, { name: n, color: c }]));
  let cat = "black_market", openNow = false;
  const itemSt = (V, it) => (V.items && V.items[it.id]) || null;
  function card(V, it) {
    const r = RAR[it.rarity] || RAR.common, s = itemSt(V, it), own = (V.mine && V.mine[it.id]) | 0, eq = V.eq && Object.values(V.eq).includes(it.id);
    const price = s && s.price != null ? s.price : it.priceST, st = s ? s.st : "available";
    let btn;
    if (it.reuse) btn = `<button class="act" data-shop="1">IN THE ITEM SHOP</button>`;
    else if (own && it.unique && it.slot) btn = `<button class="act eq" data-eq="${it.id}">${eq ? "EQUIPPED" : "EQUIP"}</button>`;
    else if (own && it.unique) btn = `<button class="act" disabled>OWNED</button>`;
    else if (st === "sold_out") btn = `<button class="act" disabled>SOLD OUT</button>`;
    else if (st === "rotated_out") btn = `<button class="act" disabled>NOT IN ROTATION</button>`;
    else if (st === "ended") btn = `<button class="act" disabled>ENDED</button>`;
    else if (it.stack && own >= it.stack) btn = `<button class="act" disabled>MAX ${it.stack}</button>`;
    else btn = `<button class="act" data-buy="${it.id}" ${V.live && !V.busy ? "" : "disabled"}>${V.live ? "BUY" : "NOT OPEN YET"}</button>`;
    const tag = it.flags.blackMarket ? "BLACK MARKET" : it.flags.collection ? "LIMITED" : "";
    const left = s && s.left != null ? `<div class="left">${fmt(s.left)} of ${fmt(s.stock)} left</div>` : it.stock ? `<div class="left">Limited: ${fmt(it.stock)}</div>` : "";
    return `<div class="card" style="--r:${r.color}">${tag ? `<span class="tag">${tag}</span>` : ""}<div class="pv">${previewSvg(it, r)}</div>
      <div class="nm">${esc(it.name)}</div><div class="rr">${esc(r.name)}</div><div class="note">${esc(it.description)}</div>
      <div class="pr">${fmt(price)} ST${own > 1 || (own && it.stack) ? ` <small>(owned x${own})</small>` : ""}</div>${left}${btn}</div>`;
  }
  function render() {
    const V = api.state(), now = api.now();
    const cats = DB.categories.map(([k, n]) => `<button class="cat${k === cat ? " sel" : ""}${k === "black_market" ? " bm" : ""}" data-cat="${k}">${esc(n)}</button>`).join("");
    let body = "";
    if (cat === "black_market") {
      const rot = V.rotation || api.rotation(now), ids = new Set(rot.ids), left = Math.max(0, rot.to - now), hh = Math.floor(left / 3600000), mm = Math.floor(left / 60000) % 60;
      body += `<div class="bmh"><b>BLACK MARKET</b><span>Changes in ${hh}h ${mm}m</span></div><p class="note">A few rare items at a time. The selection changes every ${DB.blackMarket.windowHours} hours. Items you buy stay yours.</p>`;
      body += `<div class="grid">${DB.items.filter((x) => x.flags.blackMarket && ids.has(x.id)).map((x) => card(V, x)).join("")}</div>`;
    } else if (cat === "collection") {
      for (const c of DB.collections) { const st = (V.cols && V.cols[c.id]) || c.status; body += `<div class="colh">${esc(c.name.toUpperCase())}${st === "ended" ? " (ENDED)" : ""}</div><div class="grid">${DB.items.filter((x) => x.flags.collection === c.id).map((x) => card(V, x)).join("")}</div>`; }
    } else body = `<div class="grid">${DB.items.filter((x) => x.category === cat).map((x) => card(V, x)).join("")}</div>`;
    root.innerHTML = `<div class="top"><span class="ttl">MARKETPLACE</span><span class="bal">${V.bal == null ? "-" : fmt(V.bal)} ST</span><button class="x" data-x="1" aria-label="Close">&times;</button></div>
      <div class="cats">${cats}</div><div class="msg${V.ok ? " ok" : ""}">${esc(V.msg || (V.live ? "" : "The Marketplace is not open yet. You can look around."))}</div><div class="body">${body}</div>`;
  }
  root.addEventListener("click", (e) => {
    const t = e.target.closest ? e.target.closest("button") : null; if (!t) return;
    if (t.dataset.x) return api.close ? (close(), api.close()) : close();
    if (t.dataset.cat) { cat = t.dataset.cat; return render(); }
    if (t.dataset.buy) return api.buy(t.dataset.buy);
    if (t.dataset.eq) return api.equip(t.dataset.eq);
    if (t.dataset.shop) { close(); if (api.itemShop) api.itemShop(); }
  });
  function open() { openNow = true; root.classList.add("on"); render(); }
  function close() { openNow = false; root.classList.remove("on"); }
  return { open, close, render, root, isOpen: () => openNow, setCat: (c) => { cat = c; render(); } };
}
// ==== ui end ====

/* ================================================================ runtime (in the game) */
const LS_V = "sl_s143_view";
const lsGet = (k) => { try { return W.localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { v == null ? W.localStorage.removeItem(k) : W.localStorage.setItem(k, v); } catch (e) {} };
const jget = (k) => { try { return JSON.parse(lsGet(k) || "null"); } catch (e) { return null; } };
const rid = () => { const a = new Uint8Array(12); try { (W.crypto || globalThis.crypto).getRandomValues(a); } catch (e) { for (let i = 0; i < 12; i++) a[i] = Math.random() * 256 | 0; } return Array.from(a, (x) => x.toString(16).padStart(2, "0")).join(""); };
export const stats = { errors: 0, lastErr: "", buys: 0 };
const err = (e) => { stats.errors++; stats.lastErr = String(e && e.message || e); };

export function forcedOff() { const f = W.__slShop143; if (f === false || f === 0 || f === "0") return true; return lsGet("slShop143") === "0"; }
export function switchOn() { if (forcedOff()) return false; return W.__slShop143 === true || lsGet("slShop143") === "1"; }
// the server's flags ride on the game's own /api/status, through the window.__slStoryStatus chain (as armory138 does)
export const SRV = { shopLive: false, live: false, seen: false };
export function takeStatus(st) { if (!st || typeof st !== "object" || !("shopLive" in st || "shop143Live" in st || "now" in st)) return;
  SRV.seen = true; SRV.shopLive = st.shopLive === true; SRV.live = st.shop143Live === true; }
function hookStatus() {
  const s = W.__slStoryStatus; if (typeof s === "function" && s.__s143) return;
  const f = function (st) { try { takeStatus(st); } catch (e) {} if (typeof s === "function") return s.apply(this, arguments); };
  if (typeof s === "function") for (const k of Object.keys(s)) if (/^__/.test(k)) f[k] = s[k];
  f.__s143 = 1; W.__slStoryStatus = f;
}
function eco() { return W.SLEco || null; }
export function serverShopLive() { if (SRV.shopLive === true) return true; try { const e = eco(); return !!(e && e.shopLive && e.shopLive()); } catch (e) { return false; } }
// shown only when the testing switch is on AND the server says the Item Shop is open
export function visible() { return !forcedOff() && switchOn() && serverShopLive(); }

/* ---------------- save (profile.s143), old saves safe */
const profile = () => { try { return (W.SL && W.SL.profile) || null; } catch (e) { return null; } };
export function readSave(p) {
  const m = p && p.s143, out = { v: 1, own: {}, eq: {} }; if (!m || typeof m !== "object") return out;
  if (m.own && typeof m.own === "object") for (const [id, n] of Object.entries(m.own)) if (byId(id) && (n | 0) > 0) out.own[id] = n | 0;
  if (m.eq && typeof m.eq === "object") for (const [sl, id] of Object.entries(m.eq)) { const it = byId(id); if (it && it.slot === sl && out.own[id]) out.eq[sl] = id; }
  return out;
}
export function writeSave(p, own, eq) {
  if (!p || typeof p !== "object") return false;
  const ids = Object.keys(own || {}).filter((id) => byId(id) && !byId(id).reuse && (own[id] | 0) > 0);
  if (!ids.length && !p.s143) return false;   // nothing owned: an old save stays exactly as it was
  const o = {}; for (const id of ids.sort()) o[id] = own[id] | 0;
  const e = {}; for (const [sl, id] of Object.entries(eq || {})) { const it = byId(id); if (it && it.slot === sl && o[id]) e[sl] = id; }
  p.s143 = { v: 1, own: o, eq: e }; return true;
}
function persist() { const p = profile(); if (writeSave(p, V.mine, V.eq)) { try { W.SL.saveNow && W.SL.saveNow(false); } catch (e) { err(e); } } }

const cache = jget(LS_V) || {};
export const V = { live: false, now: Date.now(), items: null, rotation: null, cols: null, mine: cache.mine || {}, eq: {}, bal: null, busy: false, msg: "", ok: false, skew: 0 };
const srvNow = () => Date.now() + (V.skew || 0);
function loadFromSave() { const s = readSave(profile()); for (const [id, n] of Object.entries(s.own)) if (!(V.mine[id] > 0)) V.mine[id] = n; V.eq = s.eq; }

/* ---------------- server */
function base() { const b = W.SL_SERVER; return typeof b === "string" && /^https?:\/\//.test(b) ? b.replace(/\/+$/, "") : ""; }
async function post(path, body, timeout = 9000) {
  const f = W.fetch || globalThis.fetch; if (typeof f !== "function") return { s: 0, j: { error: "No connection to the game server" } };
  const ac = typeof AbortController === "function" ? new AbortController() : null, to = ac ? setTimeout(() => ac.abort(), timeout) : 0;
  try { const r = await f.call(W, base() + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body || {}), signal: ac ? ac.signal : undefined, cache: "no-store" });
    let j = null; try { j = await r.json(); } catch (e) {} return { s: r.status, j: j || {} }; }
  catch (e) { return { s: 0, j: { error: "No connection to the game server" } }; }
  finally { to && clearTimeout(to); }
}
function credsNow() {
  const c = jget("shinobi_cloud_v1"); if (c && typeof c.code === "string" && typeof c.dev === "string") { const d = jget("sl_eco_w"); return { cc: c.code, dev: c.dev, ...(d && d.wid ? { wid: d.wid } : {}) }; }
  const d = jget("sl_eco_w"); return d && d.wid && d.wsec ? { wid: d.wid, wsec: d.wsec } : null;
}
async function creds() { let c = credsNow(); if (!c && eco() && eco().refresh) { try { await eco().refresh(false); } catch (e) {} c = credsNow(); } return c; }
export function take(j) {
  if (!j || !j.ok) return;
  V.live = j.live === true; if (typeof j.now === "number") { V.skew = j.now - Date.now(); V.now = j.now; }
  V.items = j.items ? Object.fromEntries(j.items.map((x) => [x.id, x])) : null; V.rotation = j.rotation || null; V.cols = j.cols || null;
  if (j.mine) { V.mine = { ...j.mine }; lsSet(LS_V, JSON.stringify({ mine: j.mine, t: Date.now() })); }
  if (typeof j.bal === "number") V.bal = j.bal;
  for (const [sl, id] of Object.entries(V.eq)) if (!(V.mine[id] > 0)) delete V.eq[sl];
}
export async function refresh() { const c = await creds(); const r = await post("/api/shop143/state", c || {}); if (r.s === 200) { take(r.j); persist(); } else if (r.s === 0) V.msg = r.j.error; redraw(); return r; }
const pend = new Map();   // item id -> request id, reused on a network retry so a purchase is charged once
export async function buy(id) {
  const it = byId(id); if (!it || V.busy) return null;
  if (it.reuse) { V.msg = it.name + " is sold in the Item Shop."; V.ok = false; redraw(); return null; }
  if (it.unique && V.mine[id] > 0) { V.msg = "You already own " + it.name + "."; V.ok = false; redraw(); return null; }
  const c = await creds(); if (!c) { V.msg = "No connection to the game server"; V.ok = false; redraw(); return null; }
  let k = pend.get(id); if (!k) { k = rid(); pend.set(id, k); }
  const s = V.items && V.items[id], price = s && s.price != null ? s.price : it.priceST;
  V.busy = true; V.msg = ""; redraw();
  const r = await post("/api/shop143/buy", { ...c, id, rid: k, price });
  V.busy = false; if (r.s !== 0) pend.delete(id);
  if (r.s === 200 && r.j.ok) { take(r.j); stats.buys++; V.msg = "Bought " + it.name + "."; V.ok = true; persist(); try { eco() && eco().refresh && eco().refresh(false); } catch (e) {} }
  else { V.msg = (r.j && r.j.error) || "Could not buy that right now"; V.ok = false; if (r.s === 409 || r.s === 402) refresh(); }
  redraw(); return r;
}
export function equip(id) {
  const it = byId(id); if (!it || !it.slot || !(V.mine[id] > 0)) return false;
  if (V.eq[it.slot] === id) delete V.eq[it.slot]; else V.eq[it.slot] = id;
  persist(); redraw(); return true;
}

/* ---------------- UI hook: one button inside the existing Item Shop window */
let ui = null;
function redraw() { try { ui && ui.isOpen() && ui.render(); } catch (e) { err(e); } }
function ensureUI() { if (!ui && HAS_DOM) ui = mountMarket(document, { state: () => V, db: SHOP143, now: srvNow, rotation: bmRotation, buy, equip, close: () => {}, itemShop: () => {} }); return ui; }
export function open() { if (!visible()) return false; ensureUI(); loadFromSave(); ui.open(); refresh(); return true; }
export function close() { ui && ui.close(); }
function injectButton() {
  const shop = document.getElementById("sl2shop"); if (!shop || shop.querySelector("[data-s143]") || shop.classList.contains("rewardsOnly")) return;
  const b = document.createElement("button"); b.type = "button"; b.setAttribute("data-s143", "1"); b.textContent = "MARKETPLACE";
  b.style.cssText = "position:absolute;top:10px;right:64px;z-index:5;padding:6px 12px;border-radius:16px;border:1px solid #f3d88a;background:#1a1420;color:#f3d88a;font:700 12px system-ui,sans-serif;letter-spacing:.14em;cursor:pointer";
  b.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); open(); });
  shop.appendChild(b);
}

/* ---------------- boot */
let CHK = 0;
function poll() {
  CHK++;
  try {
    if (!forcedOff()) { hookStatus(); if (!SRV.seen && W.__slServer) takeStatus(W.__slServer); }
    if (visible()) injectButton(); else if (ui && ui.isOpen()) ui.close();
  } catch (e) { err(e); }
  setTimeout(poll, 1200);
}
export const API = { VERSION, V, SRV, stats, open, close, refresh, buy, equip, visible, switchOn, forcedOff, readSave, writeSave, takeStatus, data: SHOP143 };
export function boot() {
  if (globalThis.__slShop143Api && globalThis.__slShop143Api.VERSION === VERSION) return globalThis.__slShop143Api;
  globalThis.__slShop143Api = API;
  if (!HAS_DOM || globalThis.__slShop143NoBoot) return API;
  W.SLShop143 = API;
  setTimeout(poll, 1800);   // only cheap flag checks until it is visible: no DOM, no requests
  return API;
}
boot();
export default API;
