/* shop146.js (up146) - one Item Shop window for everything paid in Shinobi Tokens.
   Adds two tabs inside the existing Item Shop window (#sl2shop, shop2.js): "Forbidden Armory" (the 6 up138 weapons)
   and "Marketplace" (the 86 up143 items). No new window, no new currency.
   - Shown only while the Item Shop itself is open for players (SLEco.shopLive(), i.e. server status shopLive).
     While the shop is locked ("Coming soon") shop2 never builds #sl2shop, and this file draws nothing.
   - Armory tab: the same API, stock, serials and prices as armory138.js (W.SLArmory: refresh/buy/equip ->
     /api/armory/state, /api/armory/buy). Buying needs the server's armory switch (owner armory_on).
   - Marketplace tab: the same API as shop143.js (W.SLShop143: refresh/buy/equip -> /api/shop143/*). Its own
     floating "MARKETPLACE" button and separate panel stay unused (hidden here if the testing switch ever shows it).
   Force off: window.__slShop146 = false or localStorage slShop146 = "0". Nothing in any save is changed here. */
import * as ARM from "./armory138.js?v=up138";
import { WEAPONS, RARITY as ARAR, serialLabel } from "./armory138_data.js?v=up138";
import * as M143 from "./shop143.js?v=up143";
import { SHOP143, bmRotation } from "./shop143_items.js?v=up143";
export const VERSION = "s146.1";
const W = typeof window !== "undefined" ? window : globalThis;
const HAS_DOM = typeof document !== "undefined" && typeof W.addEventListener === "function";
const lsGet = (k) => { try { return W.localStorage.getItem(k); } catch (e) { return null; } };
export function forcedOff() { const f = W.__slShop146; if (f === false || f === 0 || f === "0") return true; return lsGet("slShop146") === "0"; }
export function shopLive() { try { const e = W.SLEco; return !!(e && e.shopLive && e.shopLive()); } catch (e) { return false; } }
export const active = () => !forcedOff() && shopLive();
const fmt = (n) => String(Math.max(0, Math.round(n || 0))).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pad3 = (n) => String(n).padStart(3, "0");
const A = () => W.SLArmory || ARM.API;
const MK = () => W.SLShop143 || M143.API;
const RAR = Object.fromEntries(SHOP143.rarities.map(([k, n, c]) => [k, { name: n, color: c }]));

export const CSS = `
#sl2shop [data-s143]{display:none!important}
body.sl146-shop .a138pill{display:none!important}
.s146 .s146cats{display:flex;gap:6px;overflow-x:auto;padding:8px 0 10px;-webkit-overflow-scrolling:touch}
.s146 .s146cat{flex:none;background:#14111a;border:1px solid #2e2638;border-radius:16px;padding:5px 11px;font-size:12px;white-space:nowrap;color:inherit;cursor:pointer}
.s146 .s146cat.sel{border-color:#f3d88a;color:#f3d88a}
.s146 .s146note{font-size:12px;color:#a99cb8;margin:2px 0 10px}
.s146 .s146msg{min-height:18px;font-size:12px;color:#f0a8a0;margin:0 0 8px}
.s146 .s146msg.ok{color:#b8e8a0}
.s146 .s146grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:10px}
.s146 .s146card{position:relative;background:#120f17;border:1px solid #2a2333;border-top:3px solid var(--r);border-radius:12px;padding:8px;display:flex;flex-direction:column;gap:4px}
.s146 .s146pv{height:90px;border-radius:8px;background:#0b0910;display:flex;align-items:center;justify-content:center;overflow:hidden}
.s146 .s146pv svg{width:100%;height:100%}
.s146 .s146nm{font-weight:700;font-size:13px}
.s146 .s146rr{font-size:10px;letter-spacing:.16em;color:var(--r);text-transform:uppercase}
.s146 .s146pr{font-weight:800;color:#f3d88a}
.s146 .s146left{font-size:11px;color:#a99cb8}
.s146 .s146tag{position:absolute;top:6px;right:6px;font-size:9px;letter-spacing:.14em;padding:2px 6px;border-radius:10px;background:#000a;border:1px solid var(--r);color:var(--r)}
.s146 .s146act{margin-top:auto;padding:7px;border-radius:8px;border:1px solid #6a5a2a;background:linear-gradient(180deg,#3a2c10,#1e1608);color:inherit;font-weight:800;font-size:12px;letter-spacing:.1em;cursor:pointer}
.s146 .s146act[disabled]{opacity:.45;cursor:default}
.s146 .s146act.eq{border-color:#3a6a3a;background:linear-gradient(180deg,#183018,#0c180c)}
.s146 .s146h{margin:14px 0 6px;font-weight:800;letter-spacing:.14em;color:#f3d88a;font-size:12px}
.s146 .s146bm{display:flex;justify-content:space-between;align-items:center;background:linear-gradient(90deg,#1c0f26,#0f0a14);border:1px solid #4a2266;border-radius:10px;padding:8px 12px;margin-bottom:10px}
@media (max-width:480px){.s146 .s146grid{grid-template-columns:repeat(2,1fr)}.s146 .s146pv{height:76px}}
`;

/* ---------------- pure renderers (also inlined by up146/preview.html) */
// armory state V (armory138): { live, closed, items:[{id,left,sold,stock,price}]|null, mine:{id:{n,serial,label}}, eq, busy, msg, ok }
export function armoryHTML(V, svg) {
  const open = V.live === true && !V.closed;
  const cards = WEAPONS.map((w) => {
    const R = ARAR[w.rarity], it = V.items && V.items.find((x) => x.id === w.id), own = V.mine && V.mine[w.id];
    const price = it && it.price != null ? it.price : w.price, left = it ? it.left : null, sold = it ? it.sold | 0 : 0;
    let b;
    if (own) b = `<button class="s146act eq" data-aeq="${w.id}">${V.eq === w.id ? "EQUIPPED" : "EQUIP"}</button>`;
    else if (!V.live) b = `<button class="s146act" disabled>OPENS SOON</button>`;
    else if (V.closed) b = `<button class="s146act" disabled>COLLECTION CLOSED</button>`;
    else if (left != null && left <= 0) b = `<button class="s146act" disabled>SOLD OUT</button>`;
    else b = `<button class="s146act" data-abuy="${w.id}"${V.busy ? " disabled" : ""}>BUY</button>`;
    const stock = it ? (left > 0 ? `${fmt(left)} of ${fmt(it.stock)} left` : "SOLD OUT") : `${fmt(w.stock)} made`;
    const ser = own ? `<div class="s146left">Yours: ${esc(own.serial || w.name)}${own.label ? " · " + esc(own.label) : ""}</div>`
      : open && left > 0 ? `<div class="s146left">Next: #${pad3(sold + 1)}/${pad3(w.stock)} · ${esc(serialLabel(sold + 1))}</div>` : "";
    return `<div class="s146card" style="--r:${R.color}"><span class="s146tag">#${esc(w.no)}</span><div class="s146pv">${svg ? svg(w) : ""}</div>
<div class="s146nm">${esc(w.name)}</div><div class="s146rr">${esc(R.label)} · ${esc(w.kind)}</div><div class="s146note">${esc(w.element)}</div>
<div class="s146pr">${fmt(price)} ST</div><div class="s146left">${stock}</div>${ser}${b}</div>`;
  }).join("");
  const msg = V.msg || (V.live ? "" : "The Forbidden Armory is not open yet. You can look around.");
  return `<div class="s146" data-s146sec="armory"><p class="s146note">Six weapons, limited global stock. Every unit is numbered and the number is yours forever.</p>
<div class="s146msg${V.ok ? " ok" : ""}">${esc(msg)}</div><div class="s146grid">${cards}</div></div>`;
}
// marketplace state V (shop143): { live, items:{id:{st,price,left,stock}}|null, rotation, cols, mine:{id:n}, eq:{slot:id}, busy, msg, ok }
export function marketHTML(V, cat, now, svg) {
  const card = (it) => {
    const r = RAR[it.rarity] || RAR.common, s = V.items && V.items[it.id], own = (V.mine && V.mine[it.id]) | 0, eq = V.eq && Object.values(V.eq).includes(it.id);
    const price = s && s.price != null ? s.price : it.priceST, st = s ? s.st : "available";
    let b;
    if (it.reuse) b = `<button class="s146act" disabled>IN THE ITEM SHOP</button>`;
    else if (own && it.unique && it.slot) b = `<button class="s146act eq" data-meq="${it.id}">${eq ? "EQUIPPED" : "EQUIP"}</button>`;
    else if (own && it.unique) b = `<button class="s146act" disabled>OWNED</button>`;
    else if (st === "sold_out") b = `<button class="s146act" disabled>SOLD OUT</button>`;
    else if (st === "rotated_out") b = `<button class="s146act" disabled>NOT IN ROTATION</button>`;
    else if (st === "ended") b = `<button class="s146act" disabled>ENDED</button>`;
    else if (it.stack && own >= it.stack) b = `<button class="s146act" disabled>MAX ${it.stack}</button>`;
    else b = `<button class="s146act" data-mbuy="${it.id}"${V.live && !V.busy ? "" : " disabled"}>${V.live ? "BUY" : "NOT OPEN YET"}</button>`;
    const tag = it.flags.blackMarket ? "BLACK MARKET" : it.flags.collection || it.flags.limited ? "LIMITED" : "";
    const left = s && s.left != null ? `<div class="s146left">${fmt(s.left)} of ${fmt(s.stock)} left</div>` : it.stock ? `<div class="s146left">Limited: ${fmt(it.stock)}</div>` : "";
    return `<div class="s146card" style="--r:${r.color}">${tag ? `<span class="s146tag">${tag}</span>` : ""}<div class="s146pv">${svg ? svg(it, r) : ""}</div>
<div class="s146nm">${esc(it.name)}</div><div class="s146rr">${esc(r.name)}</div><div class="s146note">${esc(it.description)}</div>
<div class="s146pr">${fmt(price)} ST${own > 1 || (own && it.stack) ? ` <small>(owned x${own})</small>` : ""}</div>${left}${b}</div>`;
  };
  const cats = SHOP143.categories.map(([k, n]) => `<button class="s146cat${k === cat ? " sel" : ""}" data-mcat="${k}">${esc(n)}</button>`).join("");
  let body = "";
  if (cat === "black_market") {
    const rot = V.rotation || bmRotation(now), ids = new Set(rot.ids), l = Math.max(0, rot.to - now);
    body = `<div class="s146bm"><b>BLACK MARKET</b><span>Changes in ${Math.floor(l / 3600000)}h ${Math.floor(l / 60000) % 60}m</span></div>
<p class="s146note">A few rare items at a time. The selection changes every ${SHOP143.blackMarket.windowHours} hours. Items you buy stay yours.</p>
<div class="s146grid">${SHOP143.items.filter((x) => x.flags.blackMarket && ids.has(x.id)).map(card).join("")}</div>`;
  } else if (cat === "collection") {
    for (const c of SHOP143.collections) { const st = (V.cols && V.cols[c.id]) || c.status;
      body += `<div class="s146h">${esc(c.name.toUpperCase())}${st === "ended" ? " (ENDED)" : ""}</div><div class="s146grid">${SHOP143.items.filter((x) => x.flags.collection === c.id).map(card).join("")}</div>`; }
  } else body = `<div class="s146grid">${SHOP143.items.filter((x) => x.category === cat).map(card).join("")}</div>`;
  const msg = V.msg || (V.live ? "" : "The Marketplace is not open yet. You can look around.");
  return `<div class="s146" data-s146sec="market"><div class="s146cats">${cats}</div><div class="s146msg${V.ok ? " ok" : ""}">${esc(msg)}</div>${body}</div>`;
}

/* ---------------- runtime: tabs inside #sl2shop */
export const stats = { injects: 0, renders: 0, errors: 0, lastErr: "" };
const err = (e) => { stats.errors++; stats.lastErr = String(e && e.message || e); };
const U = { root: null, sec: null, cat: "wearable", obs: null };
const TABS = [["armory", "Forbidden Armory"], ["market", "Marketplace"]];
function css() { if (document.getElementById("s146css")) return; const s = document.createElement("style"); s.id = "s146css"; s.textContent = CSS; (document.head || document.body).appendChild(s); }
function render() {
  const root = U.root; if (!root || !U.sec) return; const body = root.querySelector(".stBody"); if (!body) return;
  stats.renders++;
  const keep = body.scrollTop;
  body.innerHTML = U.sec === "armory" ? armoryHTML(A().V, (w) => ARM.bladeSVG(w, true)) : marketHTML(MK().V, U.cat, Date.now() + (MK().V.skew || 0), M143.previewSvg);
  body.scrollTop = keep;
  const tools = root.querySelector(".stTools"); if (tools) tools.style.display = "none";
  root.querySelectorAll("nav.stNav .stTab").forEach((t) => t.classList.toggle("on", t.dataset.s146 === U.sec));
}
const after = (p) => { render(); Promise.resolve(p).then(render, render); };
function openSec(k) {
  U.sec = k;
  if (k === "market") { try { const s = M143.readSave(W.SL && W.SL.profile), V = MK().V; for (const [sl, id] of Object.entries(s.eq)) if (!V.eq[sl]) V.eq[sl] = id; } catch (e) { err(e); } after(MK().refresh()); }
  else after(A().refresh());
}
function inject(root) {
  if (!root || root.classList.contains("rewardsOnly") || root.id !== "sl2shop") return;
  const nav = root.querySelector("nav.stNav"); if (!nav) return;
  if (!nav.querySelector("[data-s146]")) {
    stats.injects++;
    const hist = [...nav.querySelectorAll(".stTab")].find((b) => /rewards/i.test(b.textContent));
    for (const [k, l] of TABS) {
      const b = document.createElement("button"); b.type = "button"; b.className = "stTab"; b.dataset.s146 = k; b.textContent = l;
      b.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); openSec(k); });
      nav.insertBefore(b, hist || null);
    }
  }
  if (U.sec) render();
}
function onClick(e) {
  const t = e.target && e.target.closest ? e.target.closest("button") : null; if (!t || !U.root || !U.root.contains(t)) return;
  if (t.classList.contains("stTab") && !t.dataset.s146) { U.sec = null; return; }   // a shop2 tab: shop2 repaints
  if (!U.sec) return; const d = t.dataset;
  if (d.abuy) { e.stopPropagation(); return after(A().buy(d.abuy)); }
  if (d.aeq) { e.stopPropagation(); A().equip(A().V.eq === d.aeq ? null : d.aeq); return render(); }
  if (d.mcat) { e.stopPropagation(); U.cat = d.mcat; return render(); }
  if (d.mbuy) { e.stopPropagation(); return after(MK().buy(d.mbuy)); }
  if (d.meq) { e.stopPropagation(); MK().equip(d.meq); return render(); }
}
function attach(root) {
  if (U.root === root) return;
  if (U.obs) U.obs.disconnect(); U.root = root; U.sec = null; U.obs = null;
  if (!root) return;
  root.addEventListener("click", onClick, true);
  U.obs = new MutationObserver(() => { try { if (active()) inject(root); } catch (e) { err(e); } });
  U.obs.observe(root, { childList: true });   // shop2 paint() replaces the frame: put the tabs back
  inject(root);
}
let CHK = 0;
function poll() {
  CHK++;
  try {
    const on = active(); document.body && document.body.classList.toggle("sl146-shop", on);
    const r = document.getElementById("sl2shop");
    if (on && r && !r.classList.contains("rewardsOnly")) { css(); attach(r); if (U.sec && !r.querySelector("[data-s146sec]")) render(); }
    else if (U.root && (!r || r !== U.root || !on)) { attach(null); if (r) r.querySelectorAll("[data-s146]").forEach((b) => b.remove()); }
  } catch (e) { err(e); }
  setTimeout(poll, 400);
}
export const API = { VERSION, U, stats, active, shopLive, forcedOff, armoryHTML, marketHTML, open: (k) => { if (!U.root) return false; openSec(k === "armory" ? "armory" : "market"); return true; } };
export function boot() {
  if (globalThis.__slShop146Api) return globalThis.__slShop146Api;
  globalThis.__slShop146Api = API;
  if (!HAS_DOM || globalThis.__slShop146NoBoot) return API;
  W.__slShop146 !== false && (W.SLShop146 = API);
  setTimeout(poll, 1000);
  return API;
}
boot();
export default API;
