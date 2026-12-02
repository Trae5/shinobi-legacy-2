/* armory138.js (up138) - THE FORBIDDEN ARMORY: limited weapon collection for Shinobi Legacy: Remastered.
   Hidden by default. Nothing is drawn, fetched or patched until ONE of these is true:
     - window.__slArmory138 === true, or localStorage slArmory138 = "1"   (testing switch, this device only)
     - the game server reports armoryLive (owner action armory_on = "open the armory" for everyone)
     - this player already owns an Armory weapon (owned weapons stay usable after the collection closes)
   Force off on a device: window.__slArmory138 = false or localStorage slArmory138 = "0" (wins over everything).
   Server: POST /api/armory/state and /api/armory/buy (up138 worker block). Stock, serials, price and the wallet
   charge are all server-side; this file only shows them and asks. Wallet sign-in = the same cloud save / device
   wallet tokens.js (SLEco) uses.
   Combat: wraps the player's meleeHit OUTSIDE combat136 (its extra damage goes through combat136's __c136mul hook,
   so weapon class, clash and hit FX still come from combat136) and every bonus hit goes through the game's own
   applyHit (powers, skills, block, evade and PvP rules all still apply). Effects use vfx141 sprites tinted per weapon.
   localStorage: sl_arm138_eq (equipped Armory weapon id), sl_arm138_view (last owned list + serials, read-only cache). */
import { ARMORY, RARITY, WEAPONS, byId, serialText, serialLabel, rarestOwned, vfxCaps } from "./armory138_data.js?v=up138";
export const VERSION = "arm138.1";
const W = typeof window !== "undefined" ? window : globalThis;
const HAS_DOM = typeof document !== "undefined" && typeof W.addEventListener === "function";

// ==== ui start ====  (shared with up138/preview.html, which inlines this section: no game, no network in here)
const UI_CSS = `
.a138{position:fixed;inset:0;z-index:9500;display:none;color:#eee3d0;font:14px/1.35 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;
 background:radial-gradient(ellipse at 50% 30%,rgba(120,10,20,.35),transparent 60%),linear-gradient(180deg,#0b0809,#050405 70%);}
.a138.on{display:flex;flex-direction:column;animation:a138in .35s ease}
@keyframes a138in{from{opacity:0;transform:scale(1.02)}to{opacity:1;transform:none}}
.a138 *{box-sizing:border-box}
.a138 .top{display:flex;align-items:center;gap:12px;padding:12px 18px;border-bottom:1px solid rgba(214,170,90,.25)}
.a138 .ttl{font-weight:800;letter-spacing:.32em;font-size:15px;background:linear-gradient(90deg,#f6dc9a,#b8862e,#f6dc9a);-webkit-background-clip:text;background-clip:text;color:transparent}
.a138 .sub{font-size:11px;letter-spacing:.2em;color:#a77;text-transform:uppercase}
.a138 .tabs{margin-left:auto;display:flex;gap:6px}
.a138 button{font:inherit;color:inherit;cursor:pointer}
.a138 .tab,.a138 .x{background:#141012;border:1px solid #3a2a22;border-radius:8px;padding:6px 12px}
.a138 .tab.sel{border-color:#d6aa5a;color:#f6dc9a}
.a138 .x{font-size:18px;line-height:1;padding:4px 10px}
.a138 .main{flex:1;min-height:0;display:grid;grid-template-columns:240px 1fr 280px;gap:14px;padding:14px 18px}
.a138 .col{min-height:0;overflow:auto;background:rgba(18,13,14,.75);border:1px solid #2c2020;border-radius:12px;padding:12px}
.a138 .nav{display:flex;flex-direction:column;gap:8px}
.a138 .it{display:flex;align-items:center;gap:10px;text-align:left;background:#120d0e;border:1px solid #2a1d1d;border-radius:10px;padding:8px 10px;transition:.18s}
.a138 .it:hover{transform:translateX(3px);border-color:#5a3a2a}
.a138 .it.sel{border-color:var(--c);box-shadow:0 0 14px -4px var(--c) inset}
.a138 .it .no{font-size:11px;color:#8a7060;width:18px}
.a138 .it .nm{font-weight:700;font-size:13px;letter-spacing:.06em}
.a138 .it .rr{font-size:10px;letter-spacing:.18em;color:var(--r)}
.a138 .it .bar{height:3px;background:#2a1e1e;border-radius:2px;margin-top:4px;overflow:hidden}
.a138 .it .bar i{display:block;height:100%;background:var(--c)}
.a138 .it .own{margin-left:auto;font-size:10px;color:#f6dc9a}
.a138 .ctr{display:flex;flex-direction:column;align-items:center;text-align:center}
.a138 .stage{position:relative;width:100%;height:300px;perspective:700px;display:flex;align-items:center;justify-content:center}
.a138 .stage:before{content:"";position:absolute;width:260px;height:260px;border-radius:50%;background:radial-gradient(circle,var(--g) 0,transparent 65%);opacity:.35;filter:blur(8px)}
.a138 .spin{animation:a138spin 7s linear infinite;transform-style:preserve-3d;height:290px}
.a138 .spin svg{height:290px;filter:drop-shadow(0 0 10px var(--g))}
@keyframes a138spin{from{transform:rotateY(0) rotateZ(-8deg)}to{transform:rotateY(360deg) rotateZ(-8deg)}}
.a138 .mote{position:absolute;width:5px;height:5px;border-radius:50%;background:var(--g);box-shadow:0 0 8px var(--g);animation:a138mote 3.2s linear infinite;opacity:0}
@keyframes a138mote{0%{opacity:0;transform:translateY(40px)}20%{opacity:.9}100%{opacity:0;transform:translateY(-140px)}}
.a138 .wn{font-size:28px;font-weight:900;letter-spacing:.18em;margin:6px 0 2px;color:#fff;text-shadow:0 0 18px var(--g)}
.a138 .wr{font-size:12px;letter-spacing:.3em;color:var(--r)}
.a138 .wk{font-size:12px;color:#b9a28a;margin:2px 0 10px}
.a138 .desc{font-style:italic;color:#d6c6b2;max-width:560px;margin:0 auto 12px}
.a138 .abil{display:grid;grid-template-columns:1fr 1fr;gap:10px;width:100%;max-width:640px;text-align:left}
.a138 .ab{background:#120d0e;border:1px solid #2c2020;border-radius:10px;padding:10px}
.a138 .ab b{display:block;color:var(--c);letter-spacing:.06em}
.a138 .ab small{color:#8a7060;letter-spacing:.14em;font-size:10px}
.a138 .stats{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;width:100%;max-width:640px;margin-top:10px}
.a138 .st{background:#120d0e;border:1px solid #2c2020;border-radius:8px;padding:6px}
.a138 .st small{display:block;font-size:10px;color:#8a7060;letter-spacing:.14em}
.a138 .fxp{margin-top:10px;font-size:11px;color:#9a8470}
.a138 .price{font-size:30px;font-weight:900;color:#f6dc9a}
.a138 .price small{font-size:13px;color:#b8862e;margin-left:4px}
.a138 .big{font-size:34px;font-weight:900;color:#fff}
.a138 .lbl{font-size:10px;letter-spacing:.2em;color:#8a7060;text-transform:uppercase;margin-top:12px}
.a138 .lim{display:inline-block;margin-top:6px;padding:3px 8px;border:1px solid var(--c);border-radius:20px;font-size:10px;letter-spacing:.2em;color:var(--c)}
.a138 .serial{font-family:ui-monospace,Menlo,Consolas,monospace;color:#f6dc9a;font-size:14px;margin-top:4px}
.a138 .buy{width:100%;margin-top:16px;padding:14px;border-radius:10px;border:1px solid #d6aa5a;font-weight:800;letter-spacing:.2em;
 background:linear-gradient(180deg,#8a1420,#4a0710);color:#fff3d8;box-shadow:0 0 18px -6px #e0303c;transition:.18s}
.a138 .buy:hover:not([disabled]){filter:brightness(1.2);transform:translateY(-1px)}
.a138 .buy[disabled]{opacity:.5;cursor:default}
.a138 .buy.eq{background:linear-gradient(180deg,#3a2a12,#1c140a)}
.a138 .msg{margin-top:10px;font-size:12px;min-height:16px;color:#f0b0a0}
.a138 .msg.ok{color:#bfe8a0}
.a138 .bot{display:grid;grid-template-columns:1.2fr 1fr 1fr 2fr;gap:12px;padding:10px 18px 14px;border-top:1px solid rgba(214,170,90,.2);align-items:center}
.a138 .prog{height:6px;background:#2a1e1e;border-radius:3px;overflow:hidden;margin-top:4px}
.a138 .prog i{display:block;height:100%;background:linear-gradient(90deg,#b8862e,#f6dc9a)}
.a138 .cd{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:18px;color:#f6dc9a}
.a138 .ann{font-size:12px;font-style:italic;color:#c9b39a}
.a138 .col.mine .card{display:flex;gap:10px;align-items:center;background:#120d0e;border:1px solid #2c2020;border-radius:10px;padding:8px;margin-bottom:8px}
.a138 .col.mine .card svg{height:70px;width:24px}
.a138 .sold{color:#e0303c;font-weight:800;letter-spacing:.2em}
@media (max-width:820px){.a138 .main{grid-template-columns:1fr;overflow:auto}.a138 .col{overflow:visible}.a138 .nav{flex-direction:row;overflow:auto}
 .a138 .it{min-width:160px}.a138 .stage{height:220px}.a138 .spin,.a138 .spin svg{height:210px}.a138 .bot{grid-template-columns:1fr 1fr}.a138 .abil,.a138 .stats{grid-template-columns:1fr 1fr}}
@media (prefers-reduced-motion:reduce){.a138 .spin,.a138 .mote,.a138.on{animation:none}}
.a138pill{position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:60;padding:5px 14px;border-radius:20px;border:1px solid #d6aa5a;
 background:linear-gradient(180deg,#2a0a0e,#120507);color:#f6dc9a;font:700 11px system-ui,sans-serif;letter-spacing:.22em;cursor:pointer;box-shadow:0 0 14px -4px #e0303c}
.a138abil{position:fixed;right:14px;bottom:200px;z-index:60;width:58px;height:58px;border-radius:50%;border:2px solid var(--c,#d6aa5a);background:rgba(10,6,8,.8);
 color:#fff;font:800 10px system-ui,sans-serif;display:none;align-items:center;justify-content:center;text-align:center;padding:4px}
.a138abil.on{display:flex}.a138abil.cd{opacity:.55}
`;
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = (n) => Math.round(+n || 0).toLocaleString("en-US");
const pad3 = (n) => String(n).padStart(3, "0");
// original blade art per weapon: blade, guard, handle drawn as layered SVG (the in-game look; the shop spins it in 3D)
const GUARDS = {
  arm_blood_moon: (c) => `<circle cx="60" cy="300" r="26" fill="${c.accent}" stroke="${c.main}" stroke-width="5"/><circle cx="60" cy="300" r="12" fill="none" stroke="${c.glow}" stroke-width="2"/>`,
  arm_heavenly_frost: (c) => [0, 30, 60, 90, 120, 150].map((a) => `<rect x="57" y="272" width="6" height="56" rx="3" fill="${c.main}" transform="rotate(${a} 60 300)"/>`).join("") + `<circle cx="60" cy="300" r="9" fill="${c.accent}"/>`,
  arm_void_reaper: (c) => `<polygon points="60,276 92,292 80,312 60,322 40,312 28,292" fill="${c.accent}" stroke="${c.main}" stroke-width="4"/><polygon points="60,286 72,298 60,310 48,298" fill="${c.glow}"/>`,
  arm_godsplitter: (c) => `<ellipse cx="60" cy="300" rx="38" ry="14" fill="${c.main}" stroke="${c.accent}" stroke-width="3"/>` + [0, 45, 90, 135].map((a) => `<path d="M60 270 L66 300 L60 330 L54 300 Z" fill="${c.accent}" transform="rotate(${a} 60 300)" opacity=".85"/>`).join(""),
  arm_serpents_fang: (c) => `<path d="M24 300 C24 280 44 284 52 296 C60 308 68 312 76 300 C84 288 98 292 96 304 C94 318 74 322 60 312 C46 302 30 320 24 300 Z" fill="${c.accent}" stroke="${c.main}" stroke-width="4"/><circle cx="90" cy="298" r="3" fill="${c.glow}"/>`,
  arm_soul_executioner: (c) => `<polygon points="20,296 40,284 50,292 60,278 70,292 80,284 100,296 84,306 70,314 60,326 50,314 36,306" fill="${c.accent}" stroke="${c.main}" stroke-width="3"/>`,
};
export function bladeSVG(w, small) {
  const c = w.colors, id = w.id, wide = id === "arm_soul_executioner" ? 1.35 : 1;
  const bw = 11 * wide, tip = id === "arm_serpents_fang" ? "M60 6 C70 30 72 40 70 60" : "M60 8 C72 40 74 50 72 70";
  const blade = `<path d="${tip} L${60 + bw} 280 L${60 - bw} 280 L${60 - bw} 80 C${60 - bw} 50 54 26 60 8 Z" fill="url(#g${id})" stroke="${c.glow}" stroke-width="1.2"/>`;
  let deco = "";
  if (id === "arm_blood_moon") deco = `<path d="M58 90 L64 120 L57 150 L65 190 L58 230 L63 262" stroke="${c.glow}" stroke-width="2" fill="none"/>`;
  if (id === "arm_heavenly_frost") deco = `<path d="M54 100 L66 120 L54 140 L66 160 L54 180 L66 200" stroke="#ffffff" stroke-width="1.5" fill="none" opacity=".75"/>`;
  if (id === "arm_void_reaper") deco = `<path d="M70 70 L62 110 L72 140 L60 180 L71 220 L61 262" stroke="${c.glow}" stroke-width="2" fill="none"/><rect x="58" y="80" width="4" height="190" fill="${c.main}" opacity=".9"/>`;
  if (id === "arm_godsplitter") deco = `<rect x="58" y="40" width="4" height="230" fill="#fff8e0" opacity=".9"/>`;
  if (id === "arm_serpents_fang") deco = `<path d="M${60 + bw - 1} 80 L${60 + bw - 1} 278" stroke="${c.glow}" stroke-width="2.5"/>`;
  if (id === "arm_soul_executioner") deco = [110, 150, 190, 230].map((y) => `<path d="M54 ${y} l6 -8 l6 8 l-6 8 z" fill="none" stroke="${c.main}" stroke-width="1.6"/>`).join("");
  const handle = `<rect x="52" y="326" width="16" height="78" rx="4" fill="#0c0a0b"/>` + [334, 348, 362, 376, 390].map((y) => `<path d="M52 ${y} L68 ${y + 8}" stroke="${c.main}" stroke-width="3"/>`).join("") + `<rect x="50" y="402" width="20" height="10" rx="3" fill="${c.main}"/>`;
  const dark = id === "arm_heavenly_frost" || id === "arm_godsplitter" ? c.main : "#151214";
  return `<svg viewBox="0 0 120 420" ${small ? 'width="24" height="70"' : 'width="84" height="294"'} xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
<defs><linearGradient id="g${id}" x1="0" x2="1"><stop offset="0" stop-color="${dark}"/><stop offset=".55" stop-color="${id === "arm_heavenly_frost" ? "#ffffff" : c.main}"/><stop offset="1" stop-color="${dark}"/></linearGradient></defs>
${blade}${deco}${(GUARDS[id] || GUARDS.arm_blood_moon)(c)}${handle}</svg>`;
}
const stockOf = (V, w) => { const it = V.items && V.items.find((x) => x.id === w.id); return it ? { left: it.left, sold: it.sold, stock: it.stock, price: it.price } : null; };
const msLeft = (V) => (V.closeAt ? Math.max(0, V.closeAt - V.now) : 0);
export function countdown(ms) {
  if (!(ms > 0)) return "00:00:00";
  const s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
  return (d ? d + "d " : "") + [h, m, x].map((v) => String(v).padStart(2, "0")).join(":");
}
// state the shop draws from: { live, closed, closeAt, now, items|null, mine:{id:{n,serial,label}}, bal, eq, busy, msg, ok, tab, sel }
export function shopHTML(V) {
  const w = byId(V.sel) || WEAPONS[0], R = RARITY[w.rarity], c = w.colors, own = V.mine && V.mine[w.id], s = stockOf(V, w);
  const vars = (x) => `--c:${x.colors.glow};--g:${x.colors.glow};--r:${RARITY[x.rarity].color}`;
  const nav = WEAPONS.map((x) => { const sx = stockOf(V, x), pct = sx ? 100 * sx.left / sx.stock : 100;
    return `<button class="it${x.id === w.id ? " sel" : ""}" data-sel="${x.id}" style="${vars(x)}"><span class="no">${x.no}</span><span style="flex:1"><div class="nm">${esc(x.name)}</div>
<div class="rr">${RARITY[x.rarity].label} · ${sx ? (sx.left ? sx.left + " / " + sx.stock + " LEFT" : "SOLD OUT") : x.stock + " MADE"}</div><div class="bar"><i style="width:${pct}%"></i></div></span>${V.mine && V.mine[x.id] ? `<span class="own">OWNED</span>` : ""}</button>`; }).join("");
  const motes = Array.from({ length: 9 }, (_, i) => `<i class="mote" style="left:${30 + (i * 37) % 40}%;top:${40 + (i * 23) % 40}%;animation-delay:${(i * .37).toFixed(2)}s"></i>`).join("");
  const center = `<div class="stage">${motes}<div class="spin">${bladeSVG(w)}</div></div>
<div class="wn">${esc(w.name)}</div><div class="wr">${R.label}</div><div class="wk">${esc(w.kind)} · ${esc(w.element)}</div>
<div class="desc">"${esc(w.desc)}"</div>
<div class="abil"><div class="ab"><small>PASSIVE</small><b>${esc(w.passive.name)}</b>${esc(w.passive.text)}</div>
<div class="ab"><small>ABILITY · ${w.active.cd}s COOLDOWN</small><b>${esc(w.active.name)}</b>${esc(w.active.text)}</div></div>
<div class="stats"><div class="st"><small>DAMAGE</small>${Math.round(w.stats.dmg * 100)}%</div><div class="st"><small>SPEED</small>${Math.round(w.stats.speed * 100)}%</div>
<div class="st"><small>REACH</small>${w.stats.reach.toFixed(2)} m</div><div class="st"><small>CRIT</small>+${Math.round(w.stats.crit * 100)}%</div></div>
<div class="fxp">Exclusive effects: ${esc(w.fx.trail)} slash trails · ${esc(w.fx.impact)} impacts · ${esc(w.fx.elim)} elimination · ${esc(w.fx.equip)} equip</div>`;
  let btn, cls = "buy", dis = "";
  const open = V.live && !V.closed;
  if (own) { const eq = V.eq === w.id; btn = eq ? "UNEQUIP" : "EQUIP"; cls += " eq"; }
  else if (!V.live) { btn = "OPENS SOON"; dis = " disabled"; }
  else if (V.closed) { btn = "COLLECTION CLOSED"; dis = " disabled"; }
  else if (s && s.left <= 0) { btn = "SOLD OUT"; dis = " disabled"; }
  else if (V.busy) { btn = "FORGING..."; dis = " disabled"; }
  else { btn = "PURCHASE"; if (V.bal != null && V.bal < w.price) btn = "NOT ENOUGH " + ARMORY.cur; }
  const nextN = s ? s.sold + 1 : 1;
  const right = `<div class="lbl">Price</div><div class="price">${fmt(w.price)}<small>${ARMORY.cur}</small></div>
<div class="lbl">Remaining global stock</div><div class="big">${s ? (s.left > 0 ? s.left : `<span class="sold">SOLD OUT</span>`) : "—"}<small style="font-size:14px;color:#8a7060"> / ${w.stock}</small></div>
<span class="lim">LIMITED · ${w.stock} EVER MADE</span>
<div class="lbl">${own ? "Your serial" : "Serial numbers"}</div>
${own ? `<div class="serial">${esc(own.serial)}</div><div style="font-size:12px;color:#d6aa5a">${esc(own.label)}</div>`
    : `<div style="font-size:12px;color:#b9a28a">Every unit is numbered #001–#${pad3(w.stock)} and the number is yours forever.${open && s && s.left > 0 ? `<br>Next: <span class="serial">#${pad3(nextN)}/${pad3(w.stock)}</span> · ${serialLabel(nextN)}` : ""}<br>#001 First Edition · #002–#010 Early Collector · rest Original Collection</div>`}
${V.bal != null ? `<div class="lbl">Your balance</div><div>${fmt(V.bal)} ${ARMORY.cur}</div>` : ""}
<button class="${cls}" data-act="${own ? "equip" : "buy"}"${dis}>${btn}</button><div class="msg${V.ok ? " ok" : ""}">${esc(V.msg || "")}</div>`;
  const ownedN = WEAPONS.filter((x) => V.mine && V.mine[x.id]).length, best = rarestOwned(V.mine);
  const left = msLeft(V);
  const bot = `<div><div class="lbl" style="margin:0">Collection</div>${ownedN} / 6 owned<div class="prog"><i style="width:${ownedN / 6 * 100}%"></i></div></div>
<div><div class="lbl" style="margin:0">Rarest owned</div>${best ? esc(best.x.serial) : "—"}</div>
<div><div class="lbl" style="margin:0">${V.closed ? "Status" : "Closes in"}</div><div class="cd" data-cd>${V.closed ? "CLOSED" : V.live && V.closeAt ? countdown(left) : "—"}</div></div>
<div class="ann">${esc(ARMORY.announce)}</div>`;
  const mine = `<div class="col mine" style="grid-column:1/-1">${ownedN ? WEAPONS.filter((x) => V.mine[x.id]).map((x) => { const o = V.mine[x.id];
    return `<div class="card" style="${vars(x)}">${bladeSVG(x, 1)}<div style="flex:1"><b>${esc(x.name)}</b> <span style="color:${RARITY[x.rarity].color};font-size:11px">${RARITY[x.rarity].label}</span>
<div class="serial">${esc(o.serial)}</div><div style="font-size:12px;color:#b9a28a">${esc(o.label)} · ${esc(x.passive.name)} · ${esc(x.active.name)}</div></div>
<button class="tab${V.eq === x.id ? " sel" : ""}" data-eq="${x.id}">${V.eq === x.id ? "Equipped" : "Equip"}</button></div>`; }).join("")
    : `<div style="padding:30px;text-align:center;color:#8a7060">No Armory weapons yet. Weapons you buy stay yours forever, even after the collection closes.</div>`}</div>`;
  return `<div class="top"><div><div class="ttl">${esc(ARMORY.name)}</div><div class="sub">Limited collection · ${V.closed ? "closed" : V.live ? "now open" : "not open yet"}</div></div>
<div class="tabs"><button class="tab${V.tab !== "mine" ? " sel" : ""}" data-tab="shop">Armory</button><button class="tab${V.tab === "mine" ? " sel" : ""}" data-tab="mine">My Collection</button></div>
<button class="x" data-act="close" aria-label="Close">×</button></div>
<div class="main" style="${vars(w)}">${V.tab === "mine" ? mine : `<div class="col nav">${nav}</div><div class="col ctr">${center}</div><div class="col">${right}</div>`}</div>
<div class="bot">${bot}</div>`;
}
// mounts the shop into a document; hooks: { buy(id), equip(id|null), close(), state() -> V }
export function mountShop(doc, hooks) {
  if (!doc.getElementById("a138css")) { const st = doc.createElement("style"); st.id = "a138css"; st.textContent = UI_CSS; doc.head.appendChild(st); }
  const el = doc.createElement("div"); el.className = "a138"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", ARMORY.name); doc.body.appendChild(el);
  let timer = 0;
  const draw = () => { el.innerHTML = shopHTML(hooks.state()); };
  el.addEventListener("click", (ev) => {
    const b = ev.target.closest && ev.target.closest("button"); if (!b) return; const V = hooks.state();
    if (b.dataset.sel) { V.sel = b.dataset.sel; V.msg = ""; draw(); }
    else if (b.dataset.tab) { V.tab = b.dataset.tab; draw(); }
    else if (b.dataset.eq) { hooks.equip(V.eq === b.dataset.eq ? null : b.dataset.eq); }
    else if (b.dataset.act === "close") api.close();
    else if (b.dataset.act === "buy") hooks.buy(V.sel || WEAPONS[0].id);
    else if (b.dataset.act === "equip") hooks.equip(V.eq === V.sel ? null : V.sel);
  });
  const tick = () => { const n = el.querySelector("[data-cd]"), V = hooks.state(); if (n && V.live && !V.closed && V.closeAt) { V.now = hooks.now ? hooks.now() : Date.now(); n.textContent = countdown(msLeft(V)); } };
  const api = {
    el, draw, isOpen: () => el.classList.contains("on"),
    open() { draw(); el.classList.add("on"); clearInterval(timer); timer = setInterval(tick, 1000); },
    close() { el.classList.remove("on"); clearInterval(timer); hooks.close && hooks.close(); },
  };
  return api;
}
// ==== ui end ====

/* ================================================================ runtime (in the game) */
const LS_EQ = "sl_arm138_eq", LS_V = "sl_arm138_view";
const lsGet = (k) => { try { return W.localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { v == null ? W.localStorage.removeItem(k) : W.localStorage.setItem(k, v); } catch (e) {} };
const jget = (k) => { try { return JSON.parse(lsGet(k) || "null"); } catch (e) { return null; } };
const nowS = () => (globalThis.performance && performance.now ? performance.now() : Date.now()) / 1000;
const rid = () => { const a = new Uint8Array(12); try { (W.crypto || globalThis.crypto).getRandomValues(a); } catch (e) { for (let i = 0; i < 12; i++) a[i] = Math.random() * 256 | 0; } return Array.from(a, (x) => x.toString(16).padStart(2, "0")).join(""); };
export const stats = { patched: "", hits: 0, procs: 0, abilities: 0, kills: 0, fx: 0, errors: 0, lastErr: "" };
const err = (e) => { stats.errors++; stats.lastErr = String(e && e.message || e); };

export function forcedOff() { if (W.__slArmory138 === false) return true; return lsGet("slArmory138") === "0"; }
export function switchOn() { if (forcedOff()) return false; return W.__slArmory138 === true || lsGet("slArmory138") === "1"; }
function eco() { return W.SLEco || null; }
// the server's live flag rides on the game's own /api/status (no extra request while hidden): we sit in the
// window.__slStoryStatus chain like shop2.js / countdown122.js do, copying their flags so nobody re-wraps forever
const SRV = { live: false, closed: false, closeAt: 0, seen: false };
function takeStatus(st) { if (!st || typeof st !== "object" || !("shopLive" in st || "armoryLive" in st || "now" in st)) return;
  SRV.seen = true; SRV.live = st.armoryLive === true; SRV.closed = !!st.armoryClosed; SRV.closeAt = st.armoryCloseAt || 0; }
function hookStatus() {
  const s = W.__slStoryStatus; if (typeof s === "function" && s.__arm138) return;
  const f = function (st) { try { takeStatus(st); } catch (e) {} if (typeof s === "function") return s.apply(this, arguments); };
  if (typeof s === "function") for (const k of Object.keys(s)) if (/^__/.test(k)) f[k] = s[k];
  f.__arm138 = 1; W.__slStoryStatus = f;
}
export function serverLive() { return SRV.live === true; }
// what decides whether anything shows: testing switch, the server's live flag, or weapons already owned
export function visible() { if (forcedOff()) return false; return switchOn() || serverLive() || V.live === true || ownsAny(); }
const ownsAny = () => !!(V.mine && Object.keys(V.mine).some((id) => byId(id)));

const cache = jget(LS_V) || {};
export const V = { live: false, closed: false, closeAt: 0, now: Date.now(), items: null, mine: cache.mine || {}, bal: null, eq: lsGet(LS_EQ) || null, busy: false, msg: "", ok: false, tab: "shop", sel: WEAPONS[0].id, skew: 0 };
if (V.eq && !V.mine[V.eq]) V.eq = null;
const srvNow = () => Date.now() + (V.skew || 0);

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
// the same wallet as the Item Shop (tokens.js): cloud save when linked, else this device's wallet
function credsNow() {
  const c = jget("shinobi_cloud_v1"); if (c && typeof c.code === "string" && typeof c.dev === "string") { const d = jget("sl_eco_w"); return { cc: c.code, dev: c.dev, ...(d && d.wid ? { wid: d.wid } : {}) }; }
  const d = jget("sl_eco_w"); return d && d.wid && d.wsec ? { wid: d.wid, wsec: d.wsec } : null;
}
async function creds() { let c = credsNow(); if (!c && eco() && eco().refresh) { try { await eco().refresh(false); } catch (e) {} c = credsNow(); } return c; }
function take(j) {
  if (!j || !j.ok) return;
  V.live = j.live === true; V.closed = !!j.closed; V.closeAt = j.closeAt || 0; if (typeof j.now === "number") { V.skew = j.now - Date.now(); V.now = j.now; }
  V.items = j.items || null; if (j.mine) { V.mine = j.mine; lsSet(LS_V, JSON.stringify({ mine: j.mine, t: Date.now() })); }
  if (typeof j.bal === "number") V.bal = j.bal;
  if (V.eq && !V.mine[V.eq]) { V.eq = null; lsSet(LS_EQ, null); }
}
export async function refresh() { const c = await creds(); const r = await post("/api/armory/state", c || {}); if (r.s === 200) take(r.j); else if (r.s === 0) V.msg = r.j.error; redraw(); return r; }
const pend = new Map();   // weapon id -> request id, reused on a network retry so a purchase is charged once
export async function buy(id) {
  const w = byId(id); if (!w || V.busy) return null;
  if (V.mine[id]) { V.msg = "You already own " + w.name + "."; V.ok = false; redraw(); return null; }
  const c = await creds(); if (!c) { V.msg = "No connection to the game server"; V.ok = false; redraw(); return null; }
  let k = pend.get(id); if (!k) { k = rid(); pend.set(id, k); }
  V.busy = true; V.msg = ""; redraw();
  const r = await post("/api/armory/buy", { ...c, id, rid: k });
  V.busy = false;
  if (r.s !== 0) pend.delete(id);
  if (r.s === 200 && r.j.ok) {
    take(r.j); const res = r.j.res || {}; V.ok = true; V.msg = "Acquired " + (res.serial || w.name) + " · " + (res.label || "");
    toast("THE FORBIDDEN ARMORY: " + (res.serial || w.name) + " is yours forever.", "good");
    try { eco() && eco().refresh && eco().refresh(false); } catch (e) {}
    if (!V.eq) equip(id);
  } else { V.ok = false; V.msg = (r.j && r.j.error) || "Purchase failed, nothing was charged"; if (r.j && r.j.code === "sold_out") refresh(); }
  redraw(); return r;
}
export function equip(id) {
  if (id && !V.mine[id]) return false;
  V.eq = id || null; lsSet(LS_EQ, V.eq); V.msg = id ? byId(id).name + " equipped." : "Armory weapon unequipped."; V.ok = true;
  RT.reset(); if (id) { equipFx(byId(id)); toast(byId(id).name + " equipped · " + byId(id).active.name + ": " + keyLabel(), "good"); }
  redraw(); hud(); return true;
}
// owner only (same owner code as every other server admin action): armory_on / armory_off / armory_close_at / armory_state
export async function admin(action, extra) {
  let code = ""; try { const A = W.SLOwnerAuth; code = A && A.serverCode ? A.serverCode() || "" : ""; } catch (e) {}
  if (!code) try { code = W.sessionStorage.getItem("shinobi_owner_code_session") || W.localStorage.getItem("shinobi_owner_login") || ""; } catch (e) {}
  if (!code || !/^armory_/.test(String(action))) return { error: "Owner sign-in needed" };
  const r = await post("/api/admin", { code, action, ...(extra || {}) }); if (r.j && r.j.armory) take(r.j.armory); redraw(); return r.j;
}

/* ---------------- game access */
function SL() { return W.SL || {}; }
function game() { const s = SL(); return s.game || W.__SL2game || null; }
function ctx() { try { const f = W.__SL2cctx; return typeof f === "function" ? f() || {} : {}; } catch (e) { return {}; } }
let CTX = null; const C = () => CTX || (CTX = ctx());
function toast(text, kind) { try { const b = C().bus; b && b.emit && b.emit("toast", { text, kind: kind || "good" }); } catch (e) {} }
function c136On(P) { const A = globalThis.__slC136; return !!(A && P && P.__c136 && !(A.isOff && A.isOff())); }
function fwd(e) { try { if (e && typeof e.forward === "function") { const f = e.forward(); if (f && isFinite(f.x)) { const l = Math.hypot(f.x, f.z) || 1; return { x: f.x / l, z: f.z / l }; } } } catch (x) {}
  const y = e && (e.yaw != null ? e.yaw : e.mesh && e.mesh.rotation ? e.mesh.rotation.y : 0) || 0; return { x: Math.sin(y), z: Math.cos(y) }; }
// Armory weapons infuse a drawn blade: no effect while unarmed or holding a non-blade (staff, kunai)
function bladeOut(p) {
  try { const A = globalThis.__slA2, m = p && (p.model || p.mesh); if (A && A.inspect && m) { const r = A.inspect(m); if (r && r.weapon != null) { const k = String(r.weapon); return k === "sword" || k === "zan"; } } } catch (e) {}
  return true;
}
const isRemote = (d) => !!(d && (d.isPlayer || d.remote || d.isRemote || d.netId || d.pvp));
const keyLabel = () => (SL().isTouch ? "tap the ability button" : "Shift+I");
function eqW() { return V.eq && V.mine[V.eq] ? byId(V.eq) : null; }
function active(p) { return !forcedOff() && !!eqW() && !!p && !p.dead && bladeOut(p); }

/* ---------------- effects (vfx141 sprites, tinted) */
const hex = (s) => parseInt(String(s).replace("#", ""), 16) || 0xffffff;
let fps = 60, fpsAcc = 0, fpsN = 0;
function caps() { const s = SL(), st = s.settings || {}; return vfxCaps(st.quality || "auto", !!s.isTouch); }
function vfx(key, x, y, z, size, tint, dur, rot) {
  try { const A = globalThis.__slVfx141; if (!A || (A.isOff && A.isOff()) || !A._t || !A._t.spawn) return null; const it = A._t.spawn(key, x, y, z, size || 1, rot || 0, Math.random() < .5, tint, dur || 1); if (it) stats.fx++; return it; } catch (e) { err(e); return null; }
}
const FXK = { // per-weapon sprite keys: trail, impact, ability, elimination
  crimson: ["slashEn", "hitHv", "slashHv", "crash"], frost: ["slashT", "waterHit", "waterCast", "windHit"], void: ["slashEn", "boltHit", "boltCast", "crash"],
  gold: ["slashHv", "flare", "flare", "crash"], venom: ["slashT", "puff", "windCast", "puff"], shadow: ["slashEn", "hitHv", "slashHv", "puff"],
};
const fxOf = (w) => FXK[w.fx.trail] || FXK.crimson;
function trailFx(p, w) { const f = fwd(p), k = fxOf(w); vfx(k[0], p.pos.x + f.x * 1.1, p.pos.y + 1.15, p.pos.z + f.z * 1.1, 1.15, hex(w.colors.glow), 1, Math.atan2(f.x, f.z)); }
function impactFx(d, w, big) { const k = fxOf(w); vfx(k[1], d.pos.x, d.pos.y + 1.1, d.pos.z, big ? 1.4 : 1, hex(w.colors.glow)); }
function elimFx(d, w) { const k = fxOf(w), t = hex(w.colors.glow); vfx(k[3], d.pos.x, d.pos.y + .6, d.pos.z, 2, t, 1.3); vfx("flare", d.pos.x, d.pos.y + 1.4, d.pos.z, 1.4, hex(w.colors.main)); }
function equipFx(w) { const p = game() && game().player; if (!p || !p.pos) return; const t = hex(w.colors.glow); vfx("flare", p.pos.x, p.pos.y + 1.2, p.pos.z, 1.8, t, 1.2); vfx(fxOf(w)[2], p.pos.x, p.pos.y + .4, p.pos.z, 1.6, t); }

/* ---------------- passives, abilities, zones */
export const RT = {
  hitN: 0, lastHit: -99, stacks: 0, voidE: 0, cd: 0, frags: [], zones: [], waves: [], pend: [], boostT: 0, ambT: 0,
  reset() { this.hitN = 0; this.stacks = 0; this.voidE = 0; this.lastHit = -99; this.frags.length = 0; this.zones.length = 0; this.waves.length = 0; this.pend.length = 0; this.boostT = 0; },
};
function baseDmg(p) { const d = p && p.d || {}; return 8 * (+d.meleeMul || 1); }
function hurt(p, d, mul, extra) {
  const g = game(), ah = C().applyHit; if (!g || !d || d.dead || typeof ah !== "function") return null;
  let dmg = baseDmg(p) * mul; if (isRemote(d)) dmg *= ARMORY.pvpMul;
  const hp0 = d.hp; let r = null; try { r = ah(g, d, { dmg, from: p, crit: false, kind: "melee", armory: 1, ...(extra || {}) }); } catch (e) { err(e); return null; }
  if (hp0 > 0 && d.dead) onKill(p, eqW(), d);
  return r;
}
function enemiesNear(x, z, r) { const g = game(), out = []; for (const d of (g && g.enemies) || []) { if (!d || d.dead || !d.pos) continue; if (Math.hypot(d.pos.x - x, d.pos.z - z) <= r + (d.radius || .5)) out.push(d); } return out; }
function onHit(p, w, d, s, t) {
  stats.hits++; const P = w.passive;
  if (t - RT.lastHit > (P.resetSec || 4)) { RT.hitN = 0; RT.stacks = 0; }
  RT.lastHit = t; RT.hitN++;
  impactFx(d, w, s && s.heavy);
  switch (P.key) {
    case "bloodlust": RT.stacks = Math.min(P.maxStacks, RT.stacks + 1); break;
    case "frostbite": if (RT.hitN % P.every === 0 && !isRemote(d)) { d.__a138slow = { mul: P.slowMul, until: t + P.slowSec }; vfx("waterHit", d.pos.x, d.pos.y + .3, d.pos.z, 1.3, hex(w.colors.glow)); stats.procs++; } break;
    case "void_pressure": RT.voidE = Math.min(P.max, RT.voidE + P.perHit); break;
    case "divine_authority": if (RT.hitN % P.every === 0) { stats.procs++; vfx("flare", d.pos.x, d.pos.y + .2, d.pos.z, 2.2, hex(w.colors.glow), 1.2);
      for (const e of enemiesNear(d.pos.x, d.pos.z, P.waveRadius)) if (e !== d) hurt(p, e, P.waveDmg, { knock: 4 }); } break;
    case "venom_mark": if (RT.hitN % P.every === 0) { const m = d.__a138mk && d.__a138mk.until > t ? d.__a138mk.n + 1 : 1; d.__a138mk = { n: m, until: t + P.markSec };
      vfx("puff", d.pos.x, d.pos.y + 1.6, d.pos.z, .8, hex(w.colors.glow)); stats.procs++;
      if (m >= P.marks) { d.__a138mk = null; RT.zones.push({ kind: "dot", d, until: t + P.dotSec, next: t + P.tickSec, tick: P.tickSec, mul: P.dotPct, w }); } } break;
  }
}
function onKill(p, w, d) { if (!w || !d || d.__a138dead) return; d.__a138dead = 1; stats.kills++; elimFx(d, w);
  if (w.passive.key === "soul_collector") { const P = w.passive; if (RT.frags.length >= P.maxFrags) RT.frags.shift(); RT.frags.push({ x: d.pos.x, y: d.pos.y, z: d.pos.z, until: nowS() + P.fragSec }); } }
export function useAbility() {
  const g = game(), p = g && g.player, w = eqW(), t = nowS();
  if (!active(p)) return false; if (t < RT.cd) { toast(w.active.name + " ready in " + Math.ceil(RT.cd - t) + "s", "warn"); return false; }
  if (p.stunT > 0 || String(p.state || "") === "dead") return false;
  const A = w.active, f = fwd(p), tint = hex(w.colors.glow); RT.cd = t + A.cd; stats.abilities++;
  vfx(fxOf(w)[2], p.pos.x + f.x, p.pos.y + 1.1, p.pos.z + f.z, 1.6, tint, 1, Math.atan2(f.x, f.z));
  try { const S = C().synth || globalThis.__slSynth; S && S.noise && S.noise(.25, 900, 200, "lowpass", .25, 0, 0); } catch (e) {}
  if (A.shape === "wave") RT.waves.push({ w, x: p.pos.x, z: p.pos.z, y: p.pos.y, fx: f.x, fz: f.z, dist: 0, hit: new Set(), next: 0 });
  else if (A.shape === "rift") RT.zones.push({ kind: "rift", w, x0: p.pos.x, z0: p.pos.z, fx: f.x, fz: f.z, until: t + A.riftSec, next: t, y: p.pos.y });
  else if (A.shape === "slam") RT.pend.push({ at: t + A.windup, fn: () => { const cx = p.pos.x + f.x * A.range, cz = p.pos.z + f.z * A.range; vfx("crash", cx, p.pos.y + .2, cz, 2.6, tint, 1.2); vfx("flare", cx, p.pos.y + 1, cz, 2.4, tint); try { g.shake && g.shake(.35); } catch (e) {}
    for (const d of enemiesNear(cx, cz, A.radius)) hurt(p, d, A.dmg, { knock: 12, launch: 4 }); } });
  else if (A.shape === "sweep") { const cx = p.pos.x + f.x * A.range * .6, cz = p.pos.z + f.z * A.range * .6;
    for (const d of enemiesNear(p.pos.x, p.pos.z, A.range)) { const dx = d.pos.x - p.pos.x, dz = d.pos.z - p.pos.z, l = Math.hypot(dx, dz) || 1; if (Math.acos(Math.max(-1, Math.min(1, (dx * f.x + dz * f.z) / l))) <= A.arc / 2) hurt(p, d, A.dmg, { knock: 6 }); }
    RT.zones.push({ kind: "pool", w, x: cx, z: cz, y: p.pos.y, until: t + A.zoneSec, next: t + A.zoneTick }); }
  hud(); return true;
}
function stepRT(dt) {
  const g = game(), p = g && g.player, t = nowS(); if (!p || !p.pos) return;
  fpsAcc += dt; fpsN++; if (fpsAcc >= 1) { fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; }
  for (let i = RT.pend.length - 1; i >= 0; i--) if (t >= RT.pend[i].at) { const x = RT.pend.splice(i, 1)[0]; try { x.fn(); } catch (e) { err(e); } }
  for (let i = RT.waves.length - 1; i >= 0; i--) {
    const v = RT.waves[i], A = v.w.active, step = A.speed * dt; v.dist += step; const x = v.x + v.fx * v.dist, z = v.z + v.fz * v.dist;
    if (t >= v.next) { v.next = t + .06; vfx(fxOf(v.w)[0], x, v.y + 1, z, 1.5, hex(v.w.colors.glow), .8, Math.atan2(v.fx, v.fz)); }
    for (const d of enemiesNear(x, z, A.width / 2)) if (!v.hit.has(d)) { v.hit.add(d); hurt(p, d, A.dmg, { knock: 8 });
      if (A.slowMul && !isRemote(d)) d.__a138slow = { mul: A.slowMul, until: t + A.slowSec }; }
    if (A.pullR) for (const d of enemiesNear(x, z, A.pullR)) if (!v.hit.has(d) && Math.random() < .2) vfx("puff", d.pos.x, d.pos.y + 1, d.pos.z, .7, hex(v.w.colors.glow));
    if (v.dist >= A.range) RT.waves.splice(i, 1);
  }
  for (let i = RT.zones.length - 1; i >= 0; i--) {
    const z = RT.zones[i]; if (t >= z.until || (z.kind === "dot" && (!z.d || z.d.dead))) { RT.zones.splice(i, 1); continue; }
    if (t < z.next) continue; const A = z.w.active, tint = hex(z.w.colors.glow);
    if (z.kind === "dot") { z.next = t + z.tick; hurt(p, z.d, z.mul, { knock: 0 }); vfx("puff", z.d.pos.x, z.d.pos.y + 1, z.d.pos.z, .7, tint); }
    else if (z.kind === "rift") { z.next = t + A.tickSec; const hit = new Set();
      for (let s = 1; s <= A.range; s += 1.5) { const x = z.x0 + z.fx * s, zz = z.z0 + z.fz * s; vfx("boltHit", x, z.y + 1, zz, 1, tint, .8); for (const d of enemiesNear(x, zz, A.width / 2)) if (!hit.has(d)) { hit.add(d); hurt(p, d, A.dmg, { knock: 2 }); } } }
    else if (z.kind === "pool") { z.next = t + A.zoneTick; vfx("windCast", z.x, z.y + .2, z.z, 2, tint, .9); for (const d of enemiesNear(z.x, z.z, A.zoneRadius)) hurt(p, d, A.zoneDmg, { knock: 0 }); }
  }
  const w = eqW();
  if (w && w.passive.key === "soul_collector") for (let i = RT.frags.length - 1; i >= 0; i--) { const f = RT.frags[i]; if (t >= f.until) { RT.frags.splice(i, 1); continue; }
    if (Math.random() < .15) vfx("spark", f.x, f.y + 1, f.z, .6, hex(w.colors.glow));
    if (Math.hypot(p.pos.x - f.x, p.pos.z - f.z) <= w.passive.pickR) { RT.frags.splice(i, 1); RT.boostT = t + w.passive.speedSec; vfx("flare", p.pos.x, p.pos.y + 1, p.pos.z, 1.2, hex(w.colors.glow)); toast("Soul Fragment: speed up", "good"); } }
  // ambient: motes around a drawn Armory blade (paused under the fps floor; impacts still show)
  if (active(p) && fps >= ARMORY.fpsSkipBelow) { const cp = caps(); RT.ambT -= dt; if (cp.aura && RT.ambT <= 0) { RT.ambT = 1 / cp.emitHz; const f = fwd(p);
    vfx("spark", p.pos.x + f.x * .6 + (Math.random() - .5) * .5, p.pos.y + .9 + Math.random() * .8, p.pos.z + f.z * .6 + (Math.random() - .5) * .5, .45, hex(w.colors.glow), .9); } }
}

/* ---------------- patches (after combat136: its wrap stays inside ours) */
export function patchPlayer(P) {
  if (!P || P.__arm138 || typeof P.meleeHit !== "function") return false;
  const mh = P.meleeHit, up = P.update; P.__arm138 = 1;
  P.meleeHit = function (e, tt, i, s) {
    const g = this.game || game();
    if (!g || g.player !== this || !active(this)) return mh.apply(this, arguments);
    const w = eqW(), t = nowS(), Pv = w.passive;
    if (t - RT.lastHit > (Pv.resetSec || 4)) { RT.hitN = 0; RT.stacks = 0; }
    let mul = w.stats.dmg; if (Pv.key === "bloodlust") mul *= 1 + RT.stacks * Pv.perStack;
    const d0 = this.d, crit0 = d0 ? d0.crit : 0; if (d0) d0.crit = Math.min(.95, (+crit0 || 0) + w.stats.crit);
    const reach = 1 + (w.stats.reach - 1) * .2;
    const before = new Map(); try { for (const d of g.enemies || []) if (d && !d.dead) before.set(d, d.hp); } catch (x) {}
    let r, ee = +e || 1; const via = c136On(this);
    if (via) this.__c136mul = (this.__c136mul || 1) * mul; else ee *= mul;
    try { r = mh.call(this, ee, (+tt || 2) * reach, i, s); }
    finally { if (d0) d0.crit = crit0; if (via && this.__c136mul) this.__c136mul = 0; }
    try {
      trailFx(this, w);
      let any = false;
      for (const [d, hp0] of before) { if (!d.pos) continue; if (d.hp < hp0 || (d.dead && hp0 > 0)) { any = true; onHit(this, w, d, s, t); if (d.dead) onKill(this, w, d); } }
      if (any && Pv.key === "void_pressure" && s && s.heavy && RT.voidE >= Pv.max) { RT.voidE = 0; stats.procs++; vfx("boltCast", this.pos.x, this.pos.y + .8, this.pos.z, 2.2, hex(w.colors.glow), 1.1);
        for (const d of enemiesNear(this.pos.x, this.pos.z, Pv.burstRadius)) hurt(this, d, Pv.burstDmg, { knock: 6 }); }
    } catch (x) { err(x); }
    return r;
  };
  if (typeof up === "function") P.update = function (dt) {
    const g = this.game || game(); const boost = g && g.player === this && RT.boostT > nowS() && eqW() && eqW().passive.key === "soul_collector" && this.d;
    if (!boost) return up.apply(this, arguments);
    const s0 = this.d.speed; this.d.speed = s0 * eqW().passive.speedMul; try { return up.apply(this, arguments); } finally { if (this.d) this.d.speed = s0; }
  };
  stats.patched += "player "; return true;
}
export function patchEnemy(E) {
  const P = E && E.prototype; if (!P || P.__arm138 || typeof P.update !== "function") return false;
  const up = P.update; P.__arm138 = 1;
  P.update = function (dt) { const s = this.__a138slow; if (s && typeof dt === "number") { if (nowS() < s.until) { const a = Array.from(arguments); a[0] = dt * s.mul; return up.apply(this, a); } this.__a138slow = null; } return up.apply(this, arguments); };
  stats.patched += "enemy "; return true;
}

/* ---------------- HUD: pill (opens the shop) + ability button */
let shop = null, pill = null, abil = null;
function redraw() { if (shop && shop.isOpen()) shop.draw(); }
function ensureUI() {
  if (!HAS_DOM || !document.body) return;
  if (!shop) shop = mountShop(document, { state: () => V, now: srvNow, buy, equip, close: () => {} });
  if (!pill) { pill = document.createElement("button"); pill.className = "a138pill"; pill.type = "button"; pill.textContent = "THE FORBIDDEN ARMORY"; pill.addEventListener("click", open); document.body.appendChild(pill); }
  if (!abil) { abil = document.createElement("button"); abil.className = "a138abil"; abil.type = "button"; abil.addEventListener("click", (e) => { e.preventDefault(); useAbility(); }); document.body.appendChild(abil); }
}
function hud() {
  if (!HAS_DOM) return; const show = visible();
  if (show) ensureUI();
  if (pill) pill.style.display = show && (switchOn() || V.live || serverLive()) ? "" : "none";
  if (abil) { const w = eqW(), p = game() && game().player, on = show && !!w && active(p); abil.classList.toggle("on", on);
    if (on) { const left = Math.ceil(RT.cd - nowS()); abil.style.setProperty("--c", w.colors.glow); abil.classList.toggle("cd", left > 0); abil.textContent = left > 0 ? left + "s" : w.active.name.toUpperCase(); } }
}
export function open() { if (!visible()) return false; ensureUI(); V.now = srvNow(); shop.open(); refresh(); return true; }
export function close() { shop && shop.close(); }

/* ---------------- boot */
let booted = false, rafOn = false, lastT = 0, CHK = 0;
function frame() {
  if (!rafOn) return; requestAnimationFrame(frame);
  const t = nowS(), dt = Math.min(.1, Math.max(0, t - (lastT || t))); lastT = t;
  try { if (eqW()) stepRT(dt); } catch (e) { err(e); }
}
function patchAll() {
  try { const c = C(); if (c.Enemy) patchEnemy(c.Enemy); else CTX = null;
    const g = game(); if (g && g.player) { const P = Object.getPrototypeOf(g.player);
      // wait for combat136 to wrap first (so ours sits outside it), up to ~12 s; then patch anyway
      const A = globalThis.__slC136, waitC = A && !(A.isOff && A.isOff()) && !P.__c136 && CHK < 24;
      if (P && !waitC) patchPlayer(P); }
  } catch (e) { err(e); }
}
function start() {
  if (booted) return; booted = true;
  if (HAS_DOM) {
    W.addEventListener("keydown", (e) => { try {
      const tg = e.target, typing = tg && (tg.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName || "")); if (typing) return;
      if (e.code === "Escape" && shop && shop.isOpen()) { shop.close(); return; }
      if (e.shiftKey && e.code === "KeyI" && !e.repeat && eqW()) { if (useAbility()) e.preventDefault(); }
    } catch (x) { err(x); } });
    rafOn = typeof requestAnimationFrame === "function"; if (rafOn) requestAnimationFrame(frame);
  }
  refresh();
}
function poll() {
  CHK++;
  try {
    if (!forcedOff()) { hookStatus(); if (!SRV.seen && W.__slServer) takeStatus(W.__slServer); }
    if (!forcedOff() && visible()) { start(); patchAll(); }
    hud();
  } catch (e) { err(e); }
  setTimeout(poll, booted ? 1000 : 2500);
}
export const API = { VERSION, V, RT, SRV, stats, open, close, refresh, buy, equip, admin, useAbility, visible, switchOn, forcedOff, patchPlayer, patchEnemy, data: { ARMORY, RARITY, WEAPONS, serialText, serialLabel } };
export function boot() {
  if (globalThis.__slArmory && globalThis.__slArmory.VERSION === VERSION) return globalThis.__slArmory;
  globalThis.__slArmory = API;
  if (!HAS_DOM || globalThis.__slArmory138NoBoot) return API;
  W.SLArmory = API;
  setTimeout(poll, 1500);   // only cheap flag checks until the armory is visible: no DOM, no requests, no patches
  return API;
}
boot();
export default API;
