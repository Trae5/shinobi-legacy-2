/* shop2.js (up70) - Shinobi Legacy: Remastered, the Item Shop and Rewards behind the main menu STORE button.
   - STORE (main menu): while the shop is locked it shows a small "Coming soon" card with your Shinobi Tokens and the
     Rewards page; once the owner releases it, the full-screen Item Shop opens. The owner can always preview it.
   - The shop refreshes for everyone at 00:00 UTC (8 daily items, "Shop refreshes in HH:MM:SS"), Featured changes every
     Monday 00:00 UTC (3 rare + 1 legendary), seasonal and limited items show while they are on. Prices and what is in the
     shop come from shop_core.js + the owner's setup on the server, the same rules the server checks a purchase against.
   - REWARDS (main menu, next to STORE, and inside the shop): level rewards, dailies, weeklies, achievements, events.
   - Looks: what you equip shows on your shinobi (and on other players through the multiplayer vx field) via cos.js.
   - Owner panel: Server > Story Launch gets an "Item Shop" card below the Story Launch card (wraps SLStoryLaunch.ownerCards,
     so owner.js is untouched).
   No game.js edits: the STORE click is taken in the capture phase, the subtitle is rewritten by a MutationObserver. */
import { ECO } from "./shop_core.js?v=up75";
import { CATALOG } from "./catalog.js?v=up107";
import * as E from "./tokens.js?v=up107";
import * as COS from "./cos.js?v=up107";
import * as AR from "./archives.js?v=up107";
export const VERSION = "shop70.1";
const W = typeof window !== "undefined" ? window : globalThis;
const D = () => W.document;
const fmt = (n) => Math.max(0, Math.floor(+n || 0)).toLocaleString("en-US");
const esc = (s) => String(s == null ? "" : s);
function h(tag, a, ...kids) {
  const e = D().createElement(tag);
  if (a) for (const [k, v] of Object.entries(a)) { if (v == null || v === false) continue; if (k === "class") e.className = v; else if (k === "style" && typeof v === "object") Object.assign(e.style, v); else if (k.startsWith("on") && typeof v === "function") e.addEventListener(k.slice(2), v); else if (k === "html") e.innerHTML = v; else e.setAttribute(k, v === true ? "" : v); }
  for (const c of kids.flat(9)) if (c != null && c !== false) e.append(c && c.nodeType ? c : String(c));
  return e;
}
const stop = (e) => { e.stopPropagation(); };
export const TOKEN_SVG = '<svg viewBox="0 0 32 32" class="stTok" aria-hidden="true"><defs><linearGradient id="stg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f1d38a"/><stop offset="1" stop-color="#a8792e"/></linearGradient></defs><path d="M16 1.5 28.6 8.75v14.5L16 30.5 3.4 23.25V8.75Z" fill="#17151a" stroke="url(#stg)" stroke-width="2"/><path d="M16 7.5l2.2 6.3 6.3 2.2-6.3 2.2L16 24.5l-2.2-6.3L7.5 16l6.3-2.2Z" fill="url(#stg)"/><circle cx="16" cy="16" r="2.1" fill="#17151a"/></svg>';
const tok = (n, cls) => h("span", { class: "stAmt " + (cls || "") }, h("i", { html: TOKEN_SVG }), h("b", {}, fmt(n)));
const RC = { common: "#9aa0a8", uncommon: "#5fae7a", rare: "#4f8fd8", epic: "#9a6ad8", legendary: "#d8a24a", mythic: "#d8485a" };

// ---------------------------------------------------------------- item art (original, drawn from the item's own colours)
export function art(it) {
  const L = it.look || {}, a = L.c1 || RC[it.rarity] || "#999", b = L.c2 || "#e8e8ee";
  const s = (body) => '<svg viewBox="0 0 64 64" aria-hidden="true">' + body + "</svg>";
  switch (it.type) {
    case "aura": return s(`<ellipse cx="32" cy="52" rx="20" ry="5" fill="none" stroke="${a}" stroke-width="2.5" opacity=".8"/><path d="M22 50c-4-10 2-16 0-26M32 50c-3-12 3-20 0-34M42 50c4-10-2-16 0-26" stroke="${b}" stroke-width="2" fill="none" stroke-linecap="round" opacity=".85"/><circle cx="32" cy="14" r="3" fill="${a}"/>`);
    case "chakra": return s(`<circle cx="32" cy="34" r="16" fill="${a}" opacity=".25"/><circle cx="32" cy="34" r="9" fill="${a}"/><path d="M32 12v8M32 48v8M10 34h8M46 34h8" stroke="${a}" stroke-width="2.5" stroke-linecap="round"/>`);
    case "trail": return s(`<path d="M10 50c10-2 14-10 24-10s14 6 22 4" stroke="${a}" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="16" cy="46" r="3" fill="${a}" opacity=".6"/><circle cx="28" cy="41" r="4" fill="${a}" opacity=".8"/><circle cx="44" cy="42" r="2.5" fill="${a}" opacity=".5"/>`);
    case "cloak": return s(`<path d="M20 12h24l8 42H12Z" fill="${a}"/><path d="M12 54h40" stroke="${b}" stroke-width="4"/><path d="M26 12l6 10 6-10" fill="${b}"/>`);
    case "mask": return s(`<path d="M14 18c0-6 36-6 36 0v14c0 12-10 20-18 20s-18-8-18-20Z" fill="${a}"/><path d="M20 28h9M35 28h9" stroke="${b}" stroke-width="3.5" stroke-linecap="round"/>`);
    case "headband": return s(`<path d="M8 30h48v10H8Z" fill="${a}"/><rect x="22" y="27" width="20" height="16" rx="2" fill="${b}"/><path d="M8 34l-4 18M10 36l2 18" stroke="${a}" stroke-width="3"/>`);
    case "acc": return s(`<circle cx="32" cy="30" r="15" fill="none" stroke="${a}" stroke-width="5"/><path d="M40 40l8 16" stroke="${a}" stroke-width="5" stroke-linecap="round"/><circle cx="32" cy="15" r="3" fill="${b}"/>`);
    case "title": return s(`<path d="M10 22h44v20H10Z" fill="#1b181d" stroke="#d8b46a" stroke-width="2"/><path d="M18 32h28" stroke="#d8b46a" stroke-width="3" stroke-linecap="round"/><path d="M6 32l4-4v8ZM58 32l-4-4v8Z" fill="#d8b46a"/>`);
    case "emote": return s(`<circle cx="32" cy="18" r="7" fill="${a}"/><path d="M32 26v16M22 34l10-6 10 6M26 56l6-14 6 14" stroke="${a}" stroke-width="4" fill="none" stroke-linecap="round"/>`);
    case "transform": return s(`<path d="M32 6l6 14 14 2-10 10 3 16-13-8-13 8 3-16-10-10 14-2Z" fill="${a}" opacity=".9"/><circle cx="32" cy="30" r="6" fill="${b}"/>`);
    case "sword": return s(`<path d="M50 6 22 40l4 4L54 10Z" fill="${a}"/><path d="M14 40l10 10" stroke="${b}" stroke-width="5" stroke-linecap="round"/><path d="M20 46l-8 8" stroke="#2a2a30" stroke-width="6" stroke-linecap="round"/>`);
    case "wskin": case "wtrail": case "weffect": return s(`<path d="M46 8 20 40l4 4L52 14Z" fill="${a}"/><path d="M18 42l-6 10 4 4 10-6Z" fill="${b}"/><path d="M14 38l12 12" stroke="${b}" stroke-width="3"/>${it.type === "wtrail" ? `<path d="M10 20c8 14 22 22 38 26" stroke="${b}" stroke-width="2" fill="none" opacity=".7"/>` : ""}${it.type === "weffect" ? `<circle cx="50" cy="12" r="3" fill="${b}"/><circle cx="44" cy="6" r="2" fill="${b}"/>` : ""}`);
    case "display": return s(`<path d="M14 54 50 10" stroke="${a}" stroke-width="6" stroke-linecap="round"/><path d="M40 16l8 8" stroke="${b}" stroke-width="4"/>`);
    case "hair": return s(`<path d="M14 36c0-16 8-24 18-24s18 8 18 24c-4-6-8-8-10-14-4 6-12 8-26 14Z" fill="${a === "#999" ? "#3a3036" : "#3a3036"}"/><path d="M32 12c2-6 8-8 10-6" stroke="#3a3036" stroke-width="4" fill="none"/>`);
    case "haircolor": return s(`<path d="M16 40c0-16 7-24 16-24s16 8 16 24c-5-7-9-9-11-15-5 7-12 9-21 15Z" fill="${a}"/>`);
    case "eyes": return s(`<path d="M8 32c10-12 38-12 48 0-10 12-38 12-48 0Z" fill="#eee"/><circle cx="32" cy="32" r="8" fill="${a}"/><circle cx="32" cy="32" r="3" fill="#111"/>`);
    case "marking": return s(`<circle cx="32" cy="32" r="20" fill="#e4c7a8"/><path d="M14 34l10 1M14 39l10-1M50 34l-10 1M50 39l-10-1" stroke="${a}" stroke-width="2.5" stroke-linecap="round"/>`);
    case "outfit": return s(`<path d="M20 12h24l10 10-6 6-4-4v30H20V24l-4 4-6-6Z" fill="${a}"/>`);
    case "clanspin": case "elementspin": return s(`<rect x="14" y="10" width="36" height="44" rx="4" fill="#e8dcc0"/><rect x="10" y="8" width="44" height="6" rx="3" fill="#8a2230"/><rect x="10" y="50" width="44" height="6" rx="3" fill="#8a2230"/><circle cx="32" cy="32" r="9" fill="none" stroke="${it.type === "clanspin" ? "#a81e2a" : "#4f8fd8"}" stroke-width="3"/><path d="M32 23v18M23 32h18" stroke="${it.type === "clanspin" ? "#a81e2a" : "#4f8fd8"}" stroke-width="2"/>`);
    case "namechange": return s(`<rect x="12" y="14" width="40" height="36" rx="3" fill="#e8dcc0"/><path d="M20 26h24M20 34h16" stroke="#3a3036" stroke-width="3"/><path d="M40 40l10-14 4 3-10 14-5 1Z" fill="#a81e2a"/>`);
    case "slot": return s(`<rect x="12" y="12" width="40" height="40" rx="6" fill="none" stroke="${RC.epic}" stroke-width="3" stroke-dasharray="6 4"/><path d="M32 22v20M22 32h20" stroke="${RC.epic}" stroke-width="4" stroke-linecap="round"/>`);
    case "ljutsu": return s(`<circle cx="32" cy="32" r="22" fill="none" stroke="${a}" stroke-width="2"/><path d="M32 12 38 28 52 32 38 36 32 52 26 36 12 32 26 28Z" fill="${a}"/>`);
  }
  return s(`<circle cx="32" cy="32" r="16" fill="${a}"/>`);
}

// ---------------------------------------------------------------- state of the shop UI
const U = { open: null, tab: "featured", q: "", rar: "", preview: null, ownerPreview: false, tryOn: null, timer: 0, msg: "", busy: false };
const live = () => E.shopLive();
const ownerOk = () => E.isOwner();
const shopItems = () => { const r = E.rotation(); return { r, all: r.ids.map((id) => E.item(id)).filter(Boolean) }; };
const priceIn = (r, id) => (r.prices && r.prices[id]) || (E.item(id) || {}).price || 0;

function card(it, r, opts = {}) {
  const own = E.owned(it.id), n = E.count(it.id), p = priceIn(r, it.id), big = opts.big;
  return h("div", { class: "stCard r-" + it.rarity + (own && !it.stack ? " owned" : "") + (big ? " big" : ""), "data-id": it.id, tabindex: "0", role: "button", "aria-label": it.name + ", " + ECO.RAR_NAME[it.rarity] + ", " + p + " Shinobi Tokens",
    onclick: () => openPreview(it.id), onkeydown: (e) => { if (e.key === "Enter") openPreview(it.id); } },
    h("div", { class: "stArt", html: art(it) }),
    h("div", { class: "stRar" }, ECO.RAR_NAME[it.rarity], h("span", {}, " · " + (ECO.TYPE_NAME[it.type] || it.type))),
    h("div", { class: "stName" }, it.name),
    big ? h("div", { class: "stDesc" }, it.desc) : null,
    h("div", { class: "stFoot" }, own && !it.stack ? h("span", { class: "stOwned" }, "✓ Owned") : tok(p), it.stack && n ? h("span", { class: "stHave" }, "×" + n) : null, opts.until ? h("span", { class: "stUntil" }, opts.until) : null,
      h("button", { class: "stBtnS", onclick: (e) => { stop(e); openPreview(it.id); } }, own && !it.stack ? "Preview" : "Buy")));
}
const filt = (list) => list.filter((it) => (!U.rar || it.rarity === U.rar) && (!U.q || (it.name + " " + it.desc + " " + (ECO.TYPE_NAME[it.type] || "")).toLowerCase().includes(U.q)));

function viewShop(body) {
  const { r, all } = shopItems(), byId = (id) => E.item(id);
  const sec = (title, cls, items, extra) => items.length ? h("section", { class: "stSec " + (cls || "") }, h("div", { class: "stSecH" }, h("h2", {}, title), extra || null), h("div", { class: "stGrid" }, items)) : null;
  const tab = U.tab;
  if (tab === "archives") { AR.viewArchives(body, arCtx()); return; }
  if (tab === "featured") {
    const tz = AR.teaser(arCtx(), () => { U.tab = "archives"; paint(); }); if (tz && !U.q && !U.rar) body.append(tz);
    const f = filt(r.featured.map(byId).filter(Boolean)), d = filt(r.daily.map(byId).filter(Boolean)), s = filt(r.seasonal.map(byId).filter(Boolean)), l = filt(r.limited.map((x) => byId(x.id)).filter(Boolean));
    const leg = f.find((x) => x.rarity === "legendary" || x.rarity === "mythic");
    body.append(
      f.length ? h("section", { class: "stSec stFeat" }, h("div", { class: "stSecH" }, h("h2", {}, "Featured"), h("span", { class: "stCd", "data-cd": r.weekEnds }, "Featured changes in " + ECO.hms(r.weekEnds - E.now()))),
        h("div", { class: "stFeatGrid" }, leg ? card(leg, r, { big: true }) : null, h("div", { class: "stGrid" }, f.filter((x) => x !== leg).map((x) => card(x, r))))) : null,
      sec("Daily Shop", "stDaily", d.map((x) => card(x, r)), h("span", { class: "stCd", "data-cd": r.dailyEnds }, "Shop refreshes in " + ECO.hms(r.dailyEnds - E.now()))),
      sec("Seasonal", "", s.map((x) => card(x, r))),
      sec("Limited", "", l.map((x) => card(x, r, { until: r.limited.find((q) => q.id === x.id).to ? "until " + r.limited.find((q) => q.id === x.id).to : "" }))));
    if (!f.length && !d.length) body.append(h("p", { class: "stEmpty" }, "Nothing matches your search."));
    return;
  }
  if (tab === "collection") return viewCollection(body);
  const list = filt(all.filter((it) => (tab === "limited" ? (it.cat === "limited" || r.limited.some((x) => x.id === it.id) || r.seasonal.includes(it.id)) : it.cat === tab)));
  body.append(list.length ? h("div", { class: "stGrid" }, list.map((x) => card(x, r))) : h("p", { class: "stEmpty" }, tab === "limited" ? "No limited items in the shop right now. Check back during events and seasons." : "Nothing from this category is in today's shop. It refreshes in " + ECO.hms(r.dailyEnds - E.now()) + "."));
}
function eqList() { const e = E.equipped(); return [...Object.entries(e).filter(([k]) => k !== "acc" && !k.startsWith("p_")).map(([, v]) => v), ...(e.acc || [])].filter(Boolean); }
// equipped Mythic pack items (p_sword, p_aura, ...) as a short multiplayer string "sword:sw_kurogane,aura:aura_voidwalker"
function packEqCode() { const e = E.equipped(); return ECO.PACK_SLOTS.filter((k) => e["p_" + k]).map((k) => k + ":" + e["p_" + k]).join(","); }
function viewCollection(body) {
  const { r } = shopItems(), v = E.S.view, own = (v && v.own) || {}, eq = E.equipped();
  const mine = Object.keys(own).filter((id) => own[id] > 0).map((id) => E.item(id)).filter(Boolean);
  const isEq = (it) => it.type === "acc" ? (eq.acc || []).includes(it.id) : eq[it.type] === it.id;
  const row = (it) => {
    const inShop = r.ids.includes(it.id), have = own[it.id] > 0, slot = ECO.SLOT_OF[it.type];
    return h("div", { class: "stCol r-" + it.rarity + (have ? "" : " missing") },
      h("div", { class: "stArt sm", html: art(it) }),
      h("div", { class: "stColT" }, h("b", {}, it.name), h("small", {}, ECO.RAR_NAME[it.rarity] + " · " + (ECO.TYPE_NAME[it.type] || it.type) + (have && it.stack ? " · ×" + own[it.id] : "") + (!have ? (inShop ? " · in the shop now" : it.rot === "drop" ? " · boss drop" + (it.drop ? ": " + it.drop : "") : " · not in the shop today") : ""))),
      h("div", { class: "stColB" },
        have && slot ? h("button", { class: "stBtnS" + (isEq(it) ? " on" : ""), onclick: () => toggleEquip(it) }, isEq(it) ? "Unequip" : "Equip") : null,
        have && ECO.USABLE[it.type] ? h("button", { class: "stBtnS", onclick: () => useLook(it.id) }, "Use") : null,
        have && it.type === "namechange" ? h("button", { class: "stBtnS", onclick: () => rename() }, "Use") : null,
        have && (it.type === "clanspin" || it.type === "elementspin") ? h("small", { class: "muted" }, "In your inventory") : null,
        have && it.type === "ljutsu" ? h("small", { class: "muted" }, "In your jutsu list") : null,
        h("button", { class: "stBtnS ghost", onclick: () => openPreview(it.id) }, "Preview")));
  };
  const showMissing = U.missing;
  const lst = filt(showMissing ? [...ECO.index(CATALOG, E.ov()).values()].filter((x) => !own[x.id] && !(x.lj && !x.enabled)) : mine);
  const mc = !U.missing && AR.collectionRows(arCtx()); if (mc) body.append(mc);
  body.append(h("div", { class: "stColBar" }, h("span", {}, mine.length + " owned · " + (eq.acc || []).length + "/" + (1 + Math.min(2, own.ut_slot || 0)) + " accessory slots"),
    h("button", { class: "stChip" + (showMissing ? "" : " on"), onclick: () => { U.missing = false; paint(); } }, "Owned"), h("button", { class: "stChip" + (showMissing ? " on" : ""), onclick: () => { U.missing = true; paint(); } }, "Missing")),
    lst.length ? h("div", { class: "stColList" }, lst.map(row)) : h("p", { class: "stEmpty" }, showMissing ? "You own everything. Impressive." : "Nothing here yet. Earn Shinobi Tokens from missions and Rewards, then pick something up in the shop."));
}
async function toggleEquip(it) {
  const eq = JSON.parse(JSON.stringify(E.equipped())); eq.acc = eq.acc || [];
  if (it.type === "acc") { const i = eq.acc.indexOf(it.id); if (i >= 0) eq.acc.splice(i, 1); else { const cap = 1 + Math.min(2, E.count("ut_slot")); if (eq.acc.length >= cap) eq.acc.shift(); eq.acc.push(it.id); } }
  else if (eq[it.type] === it.id) delete eq[it.type]; else eq[it.type] = it.id;
  const r = await E.equip(eq); say(r.s === 200 ? "Saved." : (r.j.error || "Could not save that right now"), r.s !== 200); paint();
}
function useLook(id) { const ok = Looks.play(id); say(ok ? "" : "Start or continue a game to use this.", !ok); if (ok) closeShop(); }
async function rename() {
  const p = W.SL && W.SL.profile; if (!p) return say("Start or continue a game first, then use it on that shinobi.", true);
  const nm = W.prompt("New name for " + (p.name || "your shinobi") + " (3 to 16 letters):", p.name || ""); if (nm == null) return;
  const n = String(nm).trim(); if (!/^[A-Za-z][A-Za-z0-9 _'-]{2,15}$/.test(n)) return say("That name won't work. Use 3 to 16 letters or numbers.", true);
  const r = await E.use("ut_name"); if (r.s !== 200) return say(r.j.error || "Could not use it right now", true);
  p.name = n; try { W.SL.saveNow && W.SL.saveNow(false); } catch (e) {} say("Your shinobi is now " + n + "."); paint();
}

// ---------------------------------------------------------------- rewards
function bar(p, n) { return h("div", { class: "stBar" }, h("i", { style: { width: Math.round(100 * Math.min(1, n ? p / n : 0)) + "%" } })); }
function lockText(lock) {
  if (!lock) return "";
  if (lock.k === "wait") { const hrs = Math.max(1, Math.ceil((lock.wait - (E.now() - ((E.S.view && E.S.view.now) || E.now()))) / 3600000)); return "Available in " + hrs + "h"; }
  return lock.msg || "Not available yet";
}
function rewardRow(title, sub, st, prog, need, done, claimed, onClaim, lock) {
  if (lock && done && !claimed) return h("div", { class: "stRw locked" },
    h("div", { class: "stRwT" }, h("b", {}, title), sub ? h("small", {}, sub) : null, bar(prog, need), h("small", { class: "stRwP stLock" }, "🔒 " + lockText(lock))),
    h("div", { class: "stRwR" }, tok(st), h("button", { class: "stBtnS", disabled: true }, lock.k === "cloud" ? "Cloud save" : lock.k === "wait" ? lockText(lock) : "Locked")));
  return h("div", { class: "stRw" + (claimed ? " claimed" : done ? " ready" : "") },
    h("div", { class: "stRwT" }, h("b", {}, title), sub ? h("small", {}, sub) : null, bar(prog, need), h("small", { class: "stRwP" }, fmt(prog) + " / " + fmt(need))),
    h("div", { class: "stRwR" }, tok(st), claimed ? h("span", { class: "stOwned" }, "✓ Claimed") : h("button", { class: "stBtnS" + (done ? " gold" : ""), disabled: !done || !E.rewardsLive(), onclick: onClaim }, done ? "Claim" : "In progress")));
}
function viewRewards(body) {
  const v = E.S.view;
  if (!v) { body.append(h("p", { class: "stEmpty" }, E.S.online === false ? "You are offline. Rewards need the game server." : "Loading your rewards…")); return; }
  const cl = (kind, id) => async () => { const r = await E.claim(kind, id); say(r.s === 200 ? "+" + fmt(r.j.res && r.j.res.got) + " Shinobi Tokens" : (r.j.error || "Could not claim right now"), r.s !== 200); paint(); };
  if (!E.rewardsLive()) body.append(h("div", { class: "stNote" }, "Rewards open soon. Your level rewards and achievements already count, so everything you've reached will be ready to claim."));
  const nextL = v.lv.find((x) => !x.done);
  body.append(h("div", { class: "stRwHead" }, h("div", {}, h("small", {}, "Lifetime earned"), tok(v.earned)), h("div", {}, h("small", {}, "Lifetime spent"), tok(v.spent)), h("div", {}, h("small", {}, "Next goal"), h("b", {}, nextL ? "Reach level " + nextL.lvl : (v.dch.find((x) => !x.done) || {}).name || "All caught up"))));
  body.append(h("section", { class: "stSec" }, h("div", { class: "stSecH" }, h("h2", {}, "Daily challenges"), h("span", { class: "stCd", "data-cd": v.dayEnds }, "New in " + ECO.hms(v.dayEnds - E.now()))), v.dch.map((c) => rewardRow(c.name, null, c.st, c.prog, c.need, c.done, c.claimed, cl("d", c.id)))));
  body.append(h("section", { class: "stSec" }, h("div", { class: "stSecH" }, h("h2", {}, "Weekly challenges"), h("span", { class: "stCd", "data-cd": v.weekEnds }, "New in " + ECO.hms(v.weekEnds - E.now()))), v.wch.map((c) => rewardRow(c.name, null, c.st, c.prog, c.need, c.done, c.claimed, cl("w", c.id)))));
  body.append(h("section", { class: "stSec" }, h("div", { class: "stSecH" }, h("h2", {}, "Level rewards"), h("small", {}, "One-time, never reset")), v.lv.map((x) => rewardRow("Level " + x.lvl, null, x.st, Math.min(v.stats.lvl, x.lvl), x.lvl, x.done, x.claimed, cl("lv", x.lvl), x.lock))));
  body.append(h("section", { class: "stSec" }, h("div", { class: "stSecH" }, h("h2", {}, "Achievements")), v.ach.map((a) => rewardRow(a.name, a.desc, a.st, a.prog, a.need, a.done, a.claimed, cl("ach", a.id), a.lock))));
  body.append(h("section", { class: "stSec" }, h("div", { class: "stSecH" }, h("h2", {}, "Events")), h("p", { class: "muted" }, "Tournaments and live events count toward your daily and weekly challenges, and every tournament match you win pays Shinobi Tokens. Event items appear in the Limited section while they run, and anything you get stays yours.")));
  body.append(h("section", { class: "stSec" }, h("div", { class: "stSecH" }, h("h2", {}, "Missions")), h("p", { class: "muted" }, "Every mission pays by rank: " + ECO.RANKS.map((r) => r + " " + fmt(ECO.MB[r][0]) + " to " + fmt(ECO.MB[r][1])).join(", ") + ". Bosses and tournament wins pay too. Repeating the same easy missions pays less after a few in a day, and you can earn up to " + fmt(ECO.CAP.earnDay) + " a day from missions, bosses and tournaments, plus your challenges.")));
}
function viewHistory(body) {
  const v = E.S.view; if (!v) { body.append(h("p", { class: "stEmpty" }, "Loading…")); return; }
  body.append(h("div", { class: "stRwHead" }, h("div", {}, h("small", {}, "Balance"), tok(v.bal)), h("div", {}, h("small", {}, "Lifetime earned"), tok(v.earned)), h("div", {}, h("small", {}, "Lifetime spent"), tok(v.spent))));
  body.append(v.hist.length ? h("div", { class: "stHist" }, v.hist.map((x) => h("div", { class: "stHr" }, h("span", {}, new Date(x.t).toLocaleString()), h("b", {}, x.why), h("em", { class: x.n < 0 ? "neg" : "pos" }, x.n ? (x.n > 0 ? "+" : "-") + fmt(Math.abs(x.n)) : "")))) : h("p", { class: "stEmpty" }, "No transactions yet."));
}

// ---------------------------------------------------------------- the window
let root = null, msgEl = null;
function say(m, bad) { U.msg = m || ""; if (msgEl) { msgEl.textContent = U.msg; msgEl.classList.toggle("bad", !!bad); msgEl.classList.toggle("show", !!U.msg); clearTimeout(say.t); if (U.msg) say.t = setTimeout(() => msgEl.classList.remove("show"), 3500); } }
function inputOff(on) { try { const S = W.SL; if (!S || !S.input) return; if (on) { S.input.enabled = false; S.input.releaseLock && S.input.releaseLock(); } else if (!S.menuOpen) S.input.enabled = true; } catch (e) {} }
export function openShop(tab, opts = {}) {
  U.ownerPreview = !!opts.preview && ownerOk();
  if (!live() && !U.ownerPreview) return openSoon();
  closeShop(); U.tab = tab || "featured"; U.open = true; inputOff(true);
  root = h("div", { id: "sl2shop", class: "stRoot", role: "dialog", "aria-label": "Item Shop", onkeydown: (e) => { if (e.key === "Escape") { const c = D().getElementById("pkConfirm"), dd = D().getElementById("pkDetail"); if (c) c.remove(); else if (dd) AR.closePack(); else if (U.preview) closePreview(); else closeShop(); } e.stopPropagation(); } });
  D().body.append(root); paint(); E.refresh(true).then(paint);
  clearInterval(U.timer); U.timer = setInterval(tickCd, 1000);
  try { root.focus(); } catch (e) {}
}
const arCtx = () => ({ root, say, repaint: () => paint(), preview: U.ownerPreview, live: live() });
export function closeShop() { try { AR.closePack(); } catch (e) {} closePreview(); if (root) root.remove(); root = null; U.open = false; clearInterval(U.timer); inputOff(false); }
let lastDay = -1;
function tickCd() { if (!root) return; const d = ECO.dayIdx(E.now()); if (lastDay !== -1 && d !== lastDay) { lastDay = d; paint(); return; } lastDay = d; root.querySelectorAll("[data-cd]").forEach((e) => { const t = +e.getAttribute("data-cd"); e.textContent = e.textContent.replace(/\d+d \d\d:\d\d:\d\d|\d\d:\d\d:\d\d/, ECO.hms(t - E.now())); if (t - E.now() <= 0 && !tickCd.busy && Date.now() - (tickCd.at || 0) > 10000) { tickCd.busy = 1; tickCd.at = Date.now(); E.refresh(false).then(() => { tickCd.busy = 0; if (!D().getElementById("pkConfirm") && !D().getElementById("pkDetail")) paint(); }); } }); }
function paint() {
  if (!root) return; if (root.classList.contains("rewardsOnly")) return paintRewardsOnly(); const v = E.S.view, keepScroll = root.querySelector(".stBody") ? root.querySelector(".stBody").scrollTop : 0;
  root.innerHTML = "";
  const tabs = [ECO.CATS[0], ["archives", "Limited Archives"], ...ECO.CATS.slice(1), ["rewards", "Rewards"], ["history", "History"]];
  const head = h("header", { class: "stHead" },
    h("div", { class: "stBrand" }, h("i", { html: TOKEN_SVG }), h("div", {}, h("b", {}, "ITEM SHOP"), h("small", {}, U.ownerPreview && !live() ? "Owner preview · players see Coming soon" : "Shinobi Legacy"))),
    h("div", { class: "stBal", title: "Your Shinobi Tokens" + (E.S.online ? "" : " (offline: last known balance)") }, tok(v ? v.bal : 0, "lg"), E.S.online ? null : h("small", { class: "stOff" }, "offline")),
    h("button", { class: "stX", "aria-label": "Close", onclick: closeShop }, "×"));
  const nav = h("nav", { class: "stNav" }, tabs.map(([k, l]) => h("button", { class: "stTab" + (U.tab === k ? " on" : ""), onclick: () => { U.tab = k; paint(); } }, l)));
  const tools = ["rewards", "history", "archives"].includes(U.tab) ? null : h("div", { class: "stTools" },
    (() => { const i = h("input", { type: "search", class: "stSearch", placeholder: "Search", value: U.q, "aria-label": "Search items" }); i.addEventListener("input", () => { U.q = i.value.trim().toLowerCase(); const b = root.querySelector(".stBody"); b.innerHTML = ""; viewShop(b); }); i.addEventListener("keydown", stop); return i; })(),
    h("div", { class: "stRars" }, [["", "All"], ...ECO.RAR.map((r) => [r, ECO.RAR_NAME[r]])].map(([r, l]) => h("button", { class: "stChip" + (U.rar === r ? " on" : "") + (r ? " r-" + r : ""), onclick: () => { U.rar = r; paint(); } }, l))));
  const body = h("div", { class: "stBody" });
  if (U.tab === "rewards") viewRewards(body); else if (U.tab === "history") viewHistory(body); else viewShop(body);
  msgEl = h("div", { class: "stMsg" + (U.msg ? " show" : "") }, U.msg);
  root.append(h("div", { class: "stFrame" }, head, nav, tools, body, msgEl));
  body.scrollTop = keepScroll;
}

// ---------------------------------------------------------------- preview + purchase
let pv = null;
function closePreview() { if (pv) { try { pv.dispose(); } catch (e) {} pv = null; } const m = D().getElementById("sl2pv"); m && m.remove(); U.preview = null; }
function openPreview(id) {
  closePreview(); const it = E.item(id); if (!it || !root) return; U.preview = id;
  const { r } = shopItems(), inShop = r.ids.includes(id), price = priceIn(r, id), own = E.owned(id), v = E.S.view, bal = v ? v.bal : 0;
  const lim = it.limit ? (v && v.lim && v.lim[id]) || 0 : 0;
  const stage = h("div", { class: "stStage" }), info = h("div", { class: "stInfo" });
  const m = h("div", { id: "sl2pv", class: "stPv", onclick: (e) => { if (e.target === m) closePreview(); } }, h("div", { class: "stPvBox r-" + it.rarity }, h("button", { class: "stX", "aria-label": "Close preview", onclick: closePreview }, "×"), stage, info));
  root.append(m);
  const reason = !inShop ? "Not in the shop right now" + (own ? "" : ". Items come back in later rotations.") : (!it.stack && own) ? "" : it.max && E.count(id) >= it.max ? "You have the most you can own" : it.limit && lim >= it.limit ? "Daily limit reached (" + it.limit + ")" : it.lj && it.minLevel && v && v.stats.lvl < it.minLevel ? "Needs level " + it.minLevel : bal < price ? "You need " + fmt(price - bal) + " more Shinobi Tokens" : !E.S.online ? "Offline: buying needs the game server" : (!live() && !U.ownerPreview) ? "The shop opens soon" : "";
  const buyBtn = h("button", { class: "stBuy", disabled: !!reason || (own && !it.stack) }, own && !it.stack ? "✓ Owned" : h("span", {}, "Buy for ", tok(price)));
  const confirm = h("div", { class: "stConfirm" });
  buyBtn.addEventListener("click", () => {
    confirm.innerHTML = ""; confirm.append(h("p", {}, "Spend ", tok(price), " on ", h("b", {}, it.name), "?", h("br"), h("small", {}, "Balance after: " + fmt(bal - price) + " ST" + (U.ownerPreview && !live() ? " · owner test purchase from your own wallet" : ""))),
      h("div", { class: "stRow" }, h("button", { class: "stBtnS ghost", onclick: () => { confirm.innerHTML = ""; } }, "Cancel"),
        h("button", { class: "stBtnS gold", onclick: async (e) => { const b = e.currentTarget; if (U.busy) return; U.busy = true; b.disabled = true; b.textContent = "Buying…";
          const res = await E.buy(id, price, U.ownerPreview && !live()); U.busy = false;
          if (res.s === 200) { say("✓ " + it.name + " is yours" + (ECO.SLOT_OF[it.type] ? ". Equip it in My Collection." : ".")); try { const c = W.__SL2cctx && W.__SL2cctx(); c && c.sfx && c.sfx.coin && c.sfx.coin(); } catch (x) {} closePreview(); paint(); }
          else { say(res.j.error || "The purchase did not go through. Nothing was charged.", true); b.disabled = false; b.textContent = "Confirm"; if (res.j.price) paint(); } } }, "Confirm")));
  });
  info.append(h("div", { class: "stRar" }, ECO.RAR_NAME[it.rarity] + " · " + (ECO.TYPE_NAME[it.type] || it.type)), h("h3", {}, it.name), h("p", {}, it.desc),
    it.limit ? h("small", { class: "muted" }, "Limit " + it.limit + " per day · bought today: " + lim) : null,
    it.lj ? h("small", { class: "muted" }, "Limited jutsu" + (it.limit1 ? " · one per player" : "") + (it.minLevel ? " · level " + it.minLevel + "+" : "") + (it.to ? " · in the shop until " + it.to : "") + ". Yours to keep after it leaves the shop.") : null,
    h("div", { class: "stPvPrice" }, tok(price), own ? h("span", { class: "stOwned" }, it.stack ? "You have ×" + E.count(id) : "✓ Owned") : null),
    reason && !(own && !it.stack) ? h("p", { class: "stWhy" }, reason) : null, buyBtn, confirm,
    ECO.USABLE[it.type] ? h("button", { class: "stBtnS ghost", onclick: () => pv && pv.play(id) }, "▶ Play preview") : null);
  pv = makePreview(stage, id);
}
// rotatable 3D preview on your own shinobi (falls back to the item art when the 3D renderer is not available)
function makePreview(stage, id) {
  const it = E.item(id), ctx = W.__SL2cctx && W.__SL2cctx(), S = W.SL;
  const fallback = () => { stage.innerHTML = ""; stage.append(h("div", { class: "stArt xl", html: art(it) })); return { dispose() {}, play() {} }; };
  if (!ctx || !S || !S.renderer || !S.game || !S.game.scene || !S.game.camera || ["clanspin", "elementspin", "namechange", "slot", "ljutsu"].includes(it.type)) return fallback();
  try {
    const T = ctx.T3, cv = h("canvas", { class: "stCv", "aria-label": "Drag to rotate" }); stage.append(cv, h("small", { class: "stHint" }, "Drag to rotate · scroll to zoom"));
    const R = new S.renderer.constructor({ canvas: cv, antialias: !S.isTouch, alpha: true }); R.setPixelRatio(Math.min(W.devicePixelRatio || 1, S.isTouch ? 1.5 : 2));
    const scene = new S.game.scene.constructor(), cam = new S.game.camera.constructor(32, 1, 0.1, 50);
    let hemi = null, dir = null; S.game.scene.traverse((o) => { if (!hemi && o.isHemisphereLight) hemi = o; if (!dir && o.isDirectionalLight) dir = o; });
    if (hemi) { const l = new hemi.constructor(0xffffff, 0x404050, 1.1); scene.add(l); } if (dir) { const l = new dir.constructor(0xffffff, 1.4); l.position.set(3, 6, 5); scene.add(l); }
    const p = S.profile || {}; const ap = { ...(p.appearance || {}), village: p.village || "leaf" };
    const model = ctx.buildCharacter(ap, {}); scene.add(model.root);
    const base = eqList().filter((x) => { const a = E.item(x); return a && a.type !== it.type; });
    const ids = (it.type === "acc") ? [...base.filter((x) => (E.item(x) || {}).type !== "acc"), id] : [...base, id];
    const H = COS.attach(model, ids, { app: p.appearance || {}, titleY: 2.5 });
    const floor = new T.Mesh(new T.CircleGeometry(1.1, 32), new T.MeshBasicMaterial({ color: 0x1a171c, transparent: true, opacity: 0.85 })); floor.rotation.x = -Math.PI / 2; scene.add(floor);
    let yaw = 0.5, dist = 4.6, drag = null, auto = true, raf = 0, last = performance.now(), dead = false;
    const size = () => { const w = stage.clientWidth || 320, hh = stage.clientHeight || 360; R.setSize(w, hh, false); cam.aspect = w / hh; cam.updateProjectionMatrix(); };
    const frame = (t) => { if (dead) return; raf = requestAnimationFrame(frame); const dt = Math.min(0.05, (t - last) / 1000); last = t; if (auto) yaw += dt * 0.35;
      model.root.rotation.y = yaw; try { model.animate(dt, { speed: 0, state: "idle", t: t / 1000, grounded: true, ent: null }); } catch (e) { H && H.tick(dt, { speed: 0, state: "idle" }); }
      const ty = ["mask", "headband", "hair", "haircolor", "eyes", "marking"].includes(it.type) ? 1.55 : 1.05, dd = ["mask", "headband", "hair", "haircolor", "eyes", "marking"].includes(it.type) ? Math.min(dist, 2.4) : dist;
      cam.position.set(0, ty + 0.25, dd); cam.lookAt(0, ty, 0); R.render(scene, cam); };
    cv.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: yaw }; auto = false; try { cv.setPointerCapture(e.pointerId); } catch (x) {} });
    cv.addEventListener("pointermove", (e) => { if (drag) yaw = drag.y + (e.clientX - drag.x) * 0.012; });
    cv.addEventListener("pointerup", () => { drag = null; }); cv.addEventListener("pointercancel", () => { drag = null; });
    cv.addEventListener("wheel", (e) => { e.preventDefault(); dist = Math.max(2.2, Math.min(7, dist + Math.sign(e.deltaY) * 0.4)); }, { passive: false });
    /*ctl186*/globalThis.__SL186cv && globalThis.__SL186cv(cv, { get yaw() { return yaw; }, set yaw(v) { yaw = v; auto = false; }, get dist() { return dist; }, set dist(v) { dist = v; } });/*/ctl186*/
    size(); const ro = typeof ResizeObserver === "function" ? new ResizeObserver(size) : null; ro && ro.observe(stage);
    raf = requestAnimationFrame(frame);
    if (ECO.USABLE[it.type]) setTimeout(() => H && H.play(id), 500);
    return { play: (x) => H && H.play(x), dispose() { dead = true; cancelAnimationFrame(raf); ro && ro.disconnect(); try { H && H.dispose(); } catch (e) {} try { scene.traverse((o) => { o.geometry && o.geometry.dispose && o.geometry.dispose(); }); } catch (e) {} try { R.dispose(); R.forceContextLoss && R.forceContextLoss(); } catch (e) {} } };
  } catch (e) { if (W.SL_DEBUG) console.warn("preview", e); return fallback(); }
}

// ---------------------------------------------------------------- "Coming soon" (shop locked)
function openSoon() {
  closeSoon(); inputOff(true);
  const v = E.S.view;
  const m = h("div", { id: "sl2soon", class: "stRoot soon", role: "dialog", "aria-label": "Item Shop coming soon", onclick: (e) => { if (e.target === m) closeSoon(); }, onkeydown: (e) => { if (e.key === "Escape") closeSoon(); e.stopPropagation(); } },
    h("div", { class: "stSoon" }, h("button", { class: "stX", "aria-label": "Close", onclick: closeSoon }, "×"),
      h("i", { class: "stSoonTok", html: TOKEN_SVG }), h("span", { class: "stBadge" }, "COMING SOON"), h("h3", {}, "Item Shop"), soonCd(),
      h("p", {}, "Cosmetics, weapon skins, new looks and utility scrolls, all bought with Shinobi Tokens you earn by playing. No real money, nothing pay-to-win."),
      h("div", { class: "stSoonBal" }, h("small", {}, "Your Shinobi Tokens"), tok(v ? v.bal : 0, "lg")),
      h("p", { class: "muted" }, E.rewardsLive() ? "Tokens you earn now are kept for when the shop opens." : "Your level rewards and achievements already count, and will be ready to claim when Rewards open."),
      h("div", { class: "stRow" }, h("button", { class: "stBtnS gold", onclick: () => { closeSoon(); openRewards(); } }, "Rewards"), ownerOk() ? h("button", { class: "stBtnS ghost", onclick: () => { closeSoon(); openShop("featured", { preview: true }); } }, "Owner preview") : null)));
  D().body.append(m); E.refresh(true).then(() => { const b = m.querySelector(".stSoonBal .stAmt b"); if (b && E.S.view) b.textContent = fmt(E.S.view.bal); });
}
// up147: release countdown on the Coming soon card (Dec 2, 10:15 AM Central = 16:15Z)
const SOON_AT = Date.parse("2026-12-02T16:15:00Z");
function soonCd() {
  if (!(Date.now() < SOON_AT + 3600e3)) return null;
  const el = h("div", { class: "stSoonCd", style: "margin:8px 0 4px;font-weight:800;letter-spacing:.04em;color:#ffdf94;font-size:clamp(15px,4.2vw,20px);text-align:center" }, "");
  const paint = () => { if (!el.isConnected && el.__t) { clearInterval(el.__t); return; } const ms = SOON_AT - Date.now();
    if (ms <= 0) { el.textContent = "Releasing now..."; return; }
    const t = Math.ceil(ms / 1000), hh = Math.floor(t / 3600), mm = Math.floor(t % 3600 / 60), ss = t % 60, p2 = (n) => String(n).padStart(2, "0");
    el.textContent = "Releases in " + (hh ? hh + ":" : "") + p2(mm) + ":" + p2(ss); };
  paint(); el.__t = setInterval(paint, 1000); return el;
}
function closeSoon() { const m = D().getElementById("sl2soon"); if (m) { m.remove(); inputOff(false); } }
export function openRewards() {
  if (live() || ownerOk()) return openShop("rewards", { preview: !live() });
  // rewards work even while the shop is locked: a shop window with only Rewards and History
  closeShop(); U.tab = "rewards"; U.open = true; U.ownerPreview = false; inputOff(true);
  root = h("div", { id: "sl2shop", class: "stRoot rewardsOnly", role: "dialog", "aria-label": "Rewards", onkeydown: (e) => { if (e.key === "Escape") closeShop(); e.stopPropagation(); } });
  D().body.append(root); paintRewardsOnly(); E.refresh(true).then(paintRewardsOnly); clearInterval(U.timer); U.timer = setInterval(tickCd, 1000);
}
function paintRewardsOnly() {
  if (!root) return; const v = E.S.view; root.innerHTML = "";
  const body = h("div", { class: "stBody" }); U.tab === "history" ? viewHistory(body) : viewRewards(body);
  msgEl = h("div", { class: "stMsg" }, "");
  root.append(h("div", { class: "stFrame" }, h("header", { class: "stHead" }, h("div", { class: "stBrand" }, h("i", { html: TOKEN_SVG }), h("div", {}, h("b", {}, "REWARDS"), h("small", {}, "Shinobi Tokens"))), h("div", { class: "stBal" }, tok(v ? v.bal : 0, "lg")), h("button", { class: "stX", "aria-label": "Close", onclick: closeShop }, "×")),
    h("nav", { class: "stNav" }, [["rewards", "Rewards"], ["history", "History"]].map(([k, l]) => h("button", { class: "stTab" + (U.tab === k ? " on" : ""), onclick: () => { U.tab = k; paintRewardsOnly(); } }, l))), body, msgEl));
}

// ---------------------------------------------------------------- your looks in the world (+ other players')
const Looks = {
  me: null, model: null, key: "", em: null, remotes: new WeakMap(),
  ids() { return eqList(); },
  sync() {
    const g = W.SL && W.SL.game, pl = g && g.player, m = pl && pl.model; const ids = this.ids(), key = ids.join(",") + "|" + JSON.stringify((W.SL.profile || {}).appearance || {});
    if (!m) { if (this.me) { this.me.dispose(); this.me = null; this.model = null; } return; }
    if (m === this.model && key === this.key) return;
    if (this.me) this.me.dispose(); this.me = null; this.model = m; this.key = key;
    if (ids.length) this.me = COS.attach(m, ids, { app: (W.SL.profile || {}).appearance || {}, local: true });
  },
  play(id) { this.sync(); if (!this.me) { const g = W.SL && W.SL.game; if (!g || !g.player || !g.player.model) return false; this.me = COS.attach(g.player.model, this.ids(), { app: (W.SL.profile || {}).appearance || {}, local: true }); this.model = g.player.model; }
    const ok = this.me && this.me.play(id); if (ok) this.em = { id, at: Date.now() }; return !!ok; },
  hookMp() {
    const prev = globalThis.__slInjVx;
    if (!(prev && prev.__eco)) { const f = function (s) { try { prev && prev(s); } catch (e) {} try { const ids = Looks.ids(); if (ids.length || Looks.em) s.sx = COS.encode(ids, Looks.em && Date.now() - Looks.em.at < 15000 ? Looks.em : null); const pk = packEqCode(); if (pk) s.sxp = pk; } catch (e) {} }; f.__eco = 1; globalThis.__slInjVx = f; }
    const g = W.SL && W.SL.game, ck = g && g.ck;
    if (ck && typeof ck.remote === "function" && !ck.remote.__eco) { const o = ck.remote; const f = function (e, t) { try { Looks.remote(e, t); } catch (x) {} return o.apply(this, arguments); }; f.__eco = 1; ck.remote = f; }
  },
  remote(e, t) {
    if (!e || !e.model) return; const code = t && typeof t.sx === "string" ? t.sx : "", cur = this.remotes.get(e);
    const pk0 = t && typeof t.sxp === "string" ? t.sxp.slice(0, 200) : "";
    if (cur && cur.code === code && cur.model === e.model && (cur.pk || "") === pk0) return;
    const d = COS.decode(code);
    if (cur && cur.code.split("|")[0] === code.split("|")[0] && cur.model === e.model && cur.H) { cur.code = code; } else { if (cur && cur.H) cur.H.dispose(); const H = d && d.ids.length ? COS.attach(e.model, d.ids, { app: e.ap || e.appearance || (t && t.ap) || {} }) : null; this.remotes.set(e, { code, model: e.model, H, em: cur && cur.em }); }
    // Mythic pack looks on other players are drawn by mythic_drop.js: hand it what they have equipped
    const pk = pk0;
    if ((cur ? cur.pk || "" : "") !== pk || !cur || cur.model !== e.model) { try { const M = W.SLMythic; if (M && typeof M.remoteEquip === "function") { const o = {}; for (const kv of pk.split(",")) { const [k, v] = kv.split(":"); if (ECO.PACK_SLOTS.includes(k) && ECO.PACK_OF[v] && ECO.pslotOf(v) === k) o[k] = v; } M.remoteEquip(e, o); } } catch (x) {} }
    const r = this.remotes.get(e); r.pk = pk; if (d && d.em && r.H && (!r.em || r.em < d.em.at) && Date.now() - d.em.at < 15000) { r.em = d.em.at; r.H.play(d.em.id); }
  },
};

// ---------------------------------------------------------------- main menu: STORE + REWARDS
function menuHook() {
  const doc = D(); if (!doc || !doc.body) return;
  const paintMenu = () => {
    const b = doc.getElementById("btnStore"); if (!b) return;
    const sub = b.querySelector(".mm3Cont"), want = live() ? "Shinobi Tokens" : "Shinobi Tokens · Soon"; if (sub && sub.textContent !== want) sub.textContent = want;
    const mm = doc.getElementById("mainMenu"); if (mm && !mm.classList.contains("m3")) { if (!paintMenu.seen || paintMenu.seen.m !== mm) paintMenu.seen = { m: mm, t: Date.now() }; if (Date.now() - paintMenu.seen.t < 2500) { setTimeout(paintMenu, 2600); return; } }
    if (!doc.getElementById("btnRewards") && b.parentNode) {
      const r = h("button", { class: "mm3B store rewards", id: "btnRewards", title: "Rewards", "aria-label": "Rewards", onclick: (e) => { e.preventDefault(); e.stopPropagation(); openRewards(); } },
        h("i", { class: "mm2I wIc stMenuTok", html: TOKEN_SVG }), h("span", { class: "mm3L" }, "REWARDS"), h("small", { class: "mm3Cont" }, "Claim tokens"));
      // one row, two halves (same height as the STORE button was, so the menu column keeps its layout)
      const row = h("div", { class: "mm3CatRow stMenuRow" });
      b.parentNode.insertBefore(row, b); row.append(b, r);
    }
  };
  // take STORE before game.js's old "coming soon" modal (capture phase, so its own handler never runs)
  const take = (e) => { const t = e.target && e.target.closest && e.target.closest("#btnStore"); if (!t) return; if (e.type === "keydown" && e.key !== "Enter" && e.key !== " ") return; e.preventDefault(); e.stopImmediatePropagation(); try { const c = W.__SL2cctx && W.__SL2cctx(); c && c.sfx && c.sfx.ui && c.sfx.ui(); } catch (x) {} openShop("featured"); };
  doc.addEventListener("click", take, true); doc.addEventListener("keydown", take, true);
  try { new MutationObserver(paintMenu).observe(doc.body, { childList: true, subtree: true }); } catch (e) {}
  E.on(paintMenu); paintMenu();
}

// ---------------------------------------------------------------- owner panel card (Server > Story Launch, under the Story Launch card)
export function ownerCards(x) {
  const { apiCard, el: Q, row, muted, confirmBox, apiAdmin, apiErr, numIn, stop: st } = x;
  const dropCard = (() => { try { return AR.ownerDropCard(x); } catch (e) { return null; } })();
  return [apiCard("Item Shop", (c, on) => {
    const msg = Q("div", { class: "adMsg", id: "stOwnMsg" }), state = Q("b", { id: "stOwnState" }, "…"), rew = Q("b", { id: "stOwnRew" }, "…");
    const out = Q("div", { class: "stOwn" });
    let shop = null, selDay = null;
    const run = async (action, extra, ok) => { msg.textContent = "Working…"; const j = await apiAdmin(action, extra || {}); if (j.ok) { msg.textContent = typeof ok === "function" ? ok(j) : ok || "Saved."; if (j.status) { paint0(j.status); E.applyStatus(j.status); } if (j.shop) { shop = j.shop; draw(); } } else msg.textContent = apiErr(j) || j.error || "Failed"; return j; };
    const paint0 = (s) => { if (!s) return; state.textContent = s.shopLive ? "🛒 Released (open for everyone)" : "🔒 Locked (Coming soon)"; rew.textContent = s.rewardsLive ? "✅ On (players earn and claim)" : "⏸ Off"; };
    const B = (id, cls, label, fn) => Q("button", { class: "btn small " + cls, id, disabled: !on, onclick: fn }, label);
    const inc = Q("input", { type: "checkbox", id: "stOwnInc" });
    c.append(muted("The Shinobi Token shop behind the main menu STORE button. Locked = players see Coming soon. Rewards decides whether players earn and claim tokens (level rewards and achievements are kept either way). Changes reach every open game within about a minute."),
      x.kv(["Item Shop", state], ["Rewards", rew]),
      row(B("stOwnOn", "primary", "🛒 Release Item Shop", () => confirmBox("Open the Item Shop for every player now? STORE switches from Coming soon to the shop within about a minute.", () => { run("shop_on", {}, "🛒 Item Shop is open."); return ""; })),
        B("stOwnOff", "danger", "🔒 Lock Item Shop", () => confirmBox("Lock the Item Shop again? Players go back to Coming soon. Tokens and items they own are kept.", () => { run("shop_off", {}, "🔒 Item Shop locked."); return ""; })),
        Q("button", { class: "btn small", id: "stOwnPrev", onclick: () => openShop("featured", { preview: true }) }, "👁 Preview here")),
      row(B("stOwnRwOn", "primary", "✅ Rewards on", () => confirmBox("Turn rewards on? Players start earning Shinobi Tokens from missions, bosses and challenges, and can claim level rewards and achievements.", () => { run("rewards_on", {}, "Rewards are on."); return ""; })),
        B("stOwnRwOff", "", "⏸ Rewards off", () => confirmBox("Turn rewards off? Players keep every token they have. New earnings and claims pause.", () => { run("rewards_off", {}, "Rewards paused."); return ""; }))),
      Q("h4", {}, "Servers"),
      row(B("stOwnReload", "primary", "🔄 Refresh all servers", () => confirmBox("Reload every open game now? Each game saves first, then reloads (about 3 seconds). Only once every 2 minutes." + (inc.checked ? " Your page reloads too." : " Your page stays."), () => { run("reload_all", { includeOwner: inc.checked }, (j) => "🔄 Sent to " + (j.sent || 0) + " open games."); return ""; })),
        Q("label", { class: "adField" }, inc, Q("span", {}, " also reload my page"))),
      row(B("stOwnRestart", "danger", "♻ Restart server state", () => confirmBox("Clear the server's live memory: everyone online is disconnected and reconnects by themselves (players in the world, parties, duels, chat). Saves, cloud saves, tokens, items, settings and the save epoch are NOT touched.", () => { run("reset_state", {}, (j) => "♻ Live state cleared, " + (j.closed || 0) + " connections closed."); return ""; }))),
      out, msg);
    const fetchStatus = () => { try { (W.fetch || globalThis.fetch).call(W, "/api/status?x=" + Date.now(), { cache: "no-store" }).then((r) => r.json()).then(paint0).catch(() => { state.textContent = "unknown (offline)"; }); } catch (e) {} };
    fetchStatus();
    const load = async () => { const j = await apiAdmin("eco_get", {}); if (j.ok) { shop = j.shop; draw(); } else out.replaceChildren(muted(apiErr(j) || j.error || "Could not load the shop setup. Deploy up70/srv/worker.js first.")); };
    const nm = (id) => { const it = shop && shop.items.find((q) => q.id === id); return it ? it.name : id; };
    const itemSel = (val, idA) => { const s = Q("select", { class: "stOwnSel", id: idA || null }); s.append(Q("option", { value: "" }, "(empty)")); for (const it of (shop ? shop.items : []).slice().sort((a, b) => a.name.localeCompare(b.name))) { const o = Q("option", { value: it.id }, it.name + " · " + it.rarity + (it.removed ? " · removed" : "")); if (it.id === val) o.selected = true; s.append(o); } s.value = val || ""; s.addEventListener("keydown", st); return s; };
    function draw() {
      if (!shop) return; out.replaceChildren();
      // calendar
      const cal = Q("div", { class: "stOwnCal" }, shop.days.map((d, i) => Q("button", { class: "btn small" + (d.custom ? " primary" : "") + (selDay === d.day ? " on" : ""), onclick: () => { selDay = d.day; draw(); } }, (i === 0 ? "Today " : "") + d.day.slice(5) + (d.custom ? " ★" : ""))));
      out.append(Q("h4", {}, "Rotation calendar (★ = hand-picked, others auto)"), cal);
      const day = shop.days.find((d) => d.day === selDay);
      if (day) {
        const ds = day.daily.concat(Array(Math.max(0, ECO.DAILY_N - day.daily.length)).fill("")).map((id, i) => itemSel(id, "stOwnD" + i)), fs = day.featured.concat(Array(Math.max(0, 4 - day.featured.length)).fill("")).map((id, i) => itemSel(id, "stOwnF" + i));
        out.append(Q("div", { class: "stOwnDay" }, Q("b", {}, day.day + (day.custom ? " · hand-picked" : " · auto")), Q("small", {}, "Daily slots"), Q("div", { class: "stOwnSlots" }, ds), Q("small", {}, "Featured slots (the week's featured, or your own for this day)"), Q("div", { class: "stOwnSlots" }, fs),
          row(Q("button", { class: "btn small primary", onclick: () => run("eco_day_set", { day: day.day, daily: ds.map((s) => s.value).filter(Boolean), featured: fs.map((s) => s.value).filter(Boolean) }, "Saved " + day.day + " as hand-picked.") }, "💾 Save this day"),
            Q("button", { class: "btn small", onclick: () => confirmBox("Put " + day.day + " back to the automatic rotation?", () => { run("eco_day_clear", { day: day.day }, day.day + " is automatic again."); return ""; }) }, "↺ Back to auto"))));
      }
      // prices
      const ps = itemSel("", "stOwnPItem"), pin = numIn({ id: "stOwnPrice", min: "1", max: String(shop.max), placeholder: "price (1 to " + Number(shop.max || ECO.PRICE_MAX).toLocaleString("en-US") + ")" }), warn = Q("small", { class: "muted" });
      const upd = () => { const it = shop.items.find((q) => q.id === ps.value); if (!it) { warn.textContent = ""; return; } pin.placeholder = "now " + it.price + " (default " + it.def + ")"; const b = shop.bands[it.rarity], p = +pin.value; warn.textContent = p && b && (p < b[0] || p > b[1]) ? "⚠ Outside the usual " + it.rarity + " range (" + b[0] + " to " + b[1] + "). Allowed." : (b ? "Usual " + it.rarity + " range " + b[0] + " to " + b[1] : ""); };
      ps.addEventListener("change", upd); pin.addEventListener("input", upd);
      out.append(Q("h4", {}, "Prices and items"), row(ps, pin), warn,
        row(Q("button", { class: "btn small primary", onclick: () => { const p = Math.round(+pin.value); if (!ps.value) return; if (!(p >= 1 && p <= shop.max)) { msg.textContent = "Price must be a whole number from 1 to " + shop.max.toLocaleString() + "."; return; } run("eco_price", { id: ps.value, price: p }, nm(ps.value) + " now costs " + p.toLocaleString() + " ST."); } }, "💾 Set price"),
          Q("button", { class: "btn small", onclick: () => ps.value && run("eco_price", { id: ps.value, price: null }, nm(ps.value) + " is back to its default price.") }, "↺ Default price"),
          Q("button", { class: "btn small danger", onclick: () => ps.value && confirmBox("Take " + nm(ps.value) + " out of the shop (auto rotation)? Players who own it keep it.", () => { run("eco_remove", { id: ps.value, on: true }, nm(ps.value) + " removed from the rotation."); return ""; }) }, "🚫 Remove"),
          Q("button", { class: "btn small", onclick: () => ps.value && run("eco_remove", { id: ps.value, on: false }, nm(ps.value) + " is back in the rotation.") }, "✅ Restore")),
        Object.keys(shop.prices).length ? muted("Custom prices: " + Object.entries(shop.prices).map(([k, v]) => nm(k) + " " + v).join(" · ")) : null,
        shop.ex.length ? muted("Removed: " + shop.ex.map(nm).join(", ")) : null);
      // limited windows
      const ls = itemSel("", "stOwnLItem"), lf = Q("input", { type: "date", id: "stOwnLFrom" }), lt = Q("input", { type: "date", id: "stOwnLTo" });
      out.append(Q("h4", {}, "Limited items (extra shelf with dates)"), row(ls, lf, lt, Q("button", { class: "btn small primary", onclick: () => ls.value && run("eco_lim_add", { id: ls.value, from: lf.value, to: lt.value }, nm(ls.value) + " added to Limited.") }, "➕ Add")),
        shop.lim.length ? Q("div", { class: "stOwnList" }, shop.lim.map((l) => Q("div", {}, nm(l.id) + " · " + (l.from || "now") + " to " + (l.to || "until removed") + " ", Q("button", { class: "btn small", onclick: () => run("eco_lim_del", { id: l.id }, "Removed.") }, "✖")))) : muted("No limited items."));
      // limited jutsu
      out.append(Q("h4", {}, "Limited jutsu"), ljForm(), Q("div", { class: "stOwnList" }, Object.values(shop.lj).map((d) => Q("div", {}, (d.enabled ? "🟢 " : "⚪ ") + d.name + " · " + d.price.toLocaleString() + " ST · " + (d.from || "now") + " to " + (d.to || "open") + (d.limit1 ? " · 1 per player" : "") + (d.minLevel ? " · Lv " + d.minLevel + "+" : "") + " ",
        Q("button", { class: "btn small", onclick: () => { editLj = d; draw(); } }, "✏"), Q("button", { class: "btn small danger", onclick: () => confirmBox("Delete " + d.name + "? Players who bought it keep the jutsu.", () => { run("eco_lj_del", { id: d.id }, "Deleted."); return ""; }) }, "✖")))));
      // suspicious
      const sus = Q("div", { class: "stOwnList", id: "stOwnSus" });
      const lvq = Q("div", { class: "stOwnList", id: "stOwnLvq" }), lvSel = new Set();
      const lvBar = Q("div", { class: "row", id: "stOwnLvBar" });
      const loadLvq = async () => {
        const j = await apiAdmin("eco_lvq", {}); lvSel.clear();
        if (!j.ok) { lvq.replaceChildren(muted(apiErr(j) || j.error)); lvBar.replaceChildren(); return; }
        const pend = j.q.filter((x) => x.st === "pending");
        lvq.replaceChildren(...(j.q.length ? j.q.map((x) => {
          const cb = Q("input", { type: "checkbox", class: "stLvCb", "data-w": x.w }); cb.addEventListener("change", () => { cb.checked ? lvSel.add(x.w) : lvSel.delete(x.w); selB.textContent = "✔ Approve selected (" + lvSel.size + ")"; });
          return Q("div", {}, cb, " ", (x.st === "denied" ? "⛔ " : "⏳ ") + x.who + " · level " + x.lvl + " (trusted " + x.from + ") · " + x.why + " · " + new Date(x.t).toLocaleString() + " ",
            Q("button", { class: "btn small primary", onclick: () => { run("eco_lv_review", { w: x.w, approve: true }, (r) => "Approved: level " + r.lvl + " rewards can be claimed."); setTimeout(loadLvq, 400); } }, "Approve"),
            x.st === "denied" ? null : Q("button", { class: "btn small", onclick: () => { run("eco_lv_review", { w: x.w, approve: false }, "Denied: rewards above level " + j.max + " stay locked for this wallet."); setTimeout(loadLvq, 400); } }, "Deny"));
        }) : [muted("Nothing waiting for review.")]));
        const selB = Q("button", { class: "btn small", id: "stOwnLvSel", onclick: () => { if (!lvSel.size) { msg.textContent = "Tick at least one wallet first."; return; } const ws = [...lvSel]; confirmBox("Approve " + ws.length + " selected wallet" + (ws.length === 1 ? "" : "s") + "? Their claimed levels are trusted and those level rewards open.", () => { run("eco_lv_review_many", { ws }, (r) => "Approved " + r.approved + (r.skipped ? ", skipped " + r.skipped : "") + "."); setTimeout(loadLvq, 400); return ""; }); } }, "✔ Approve selected (0)");
        const allB = Q("button", { class: "btn small primary", id: "stOwnLvAll", disabled: !pend.length, onclick: () => confirmBox("Approve all " + pend.length + " pending wallet" + (pend.length === 1 ? "" : "s") + "? Their claimed levels are trusted and those level rewards open. Denied wallets are left alone.", () => { run("eco_lv_review_many", { all: true }, (r) => "Approved " + r.approved + (r.skipped ? ", skipped " + r.skipped : "") + "."); setTimeout(loadLvq, 400); return ""; }) }, "✔ Approve all pending (" + pend.length + ")");
        lvBar.replaceChildren(selB, allB);
      };
      out.append(Q("h4", {}, "Level reviews"), muted("Level rewards above " + 100 + " need a cloud save, 24 h, and a level the server saw the player reach. Cloud saves from before the economy started are trusted at their stored level. First reports above that and big jumps wait here."), row(Q("button", { class: "btn small", onclick: loadLvq }, "🔍 Load reviews")), lvq, lvBar);
      out.append(Q("h4", {}, "Suspicious activity"), row(Q("button", { class: "btn small", onclick: async () => { const j = await apiAdmin("eco_sus", {}); sus.replaceChildren(...(j.ok ? (j.sus.length ? j.sus.map((s) => Q("div", {}, new Date(s.t).toLocaleString() + " · " + s.kind + " · " + s.w + " · " + s.d)) : [muted("Nothing flagged.")]) : [muted(apiErr(j) || j.error)])); } }, "🔍 Load log"), Q("button", { class: "btn small", onclick: () => confirmBox("Clear the suspicious activity log?", () => { run("eco_sus_clear", {}, "Log cleared."); sus.replaceChildren(); return ""; }) }, "Clear")), sus);
      const wc = Q("input", { type: "text", placeholder: "cloud code SL-XXXX-XXXX", id: "stOwnWc" }), wo = Q("div", { class: "stOwnList" }); wc.addEventListener("keydown", st);
      out.append(Q("h4", {}, "Look up a wallet"), row(wc, Q("button", { class: "btn small", onclick: async () => { const j = await apiAdmin("eco_wallet", { code: wc.value.trim() }); wo.replaceChildren(j.ok ? Q("div", {}, "Balance " + j.wallet.bal + " · earned " + j.wallet.earned + " · spent " + j.wallet.spent + " · items " + j.wallet.own + " · flags " + j.wallet.sus) : muted(apiErr(j) || j.error), ...(j.ok ? j.wallet.hist.map((x) => Q("div", {}, new Date(x.t).toLocaleString() + " · " + x.why + " · " + x.n)) : [])); } }, "Look up")), wo);
    }
    let editLj = null;
    function ljForm() {
      const d = editLj || { id: "", name: "", desc: "", rarity: "mythic", price: 55000, from: "", to: "", enabled: false, limit1: true, minLevel: 0, base: { shape: "projectile", element: "fire", damage: 120, cost: 40, cooldown: 8, color: "#e0283c", icon: "🔥" } }, b = d.base || {};
      const I = (k, v, a) => { const i = Q("input", { type: "text", value: v == null ? "" : v, placeholder: k, ...(a || {}) }); i.addEventListener("keydown", st); return i; };
      const S = (opts, v) => { const s = Q("select", {}); for (const o of opts) { const e = Q("option", { value: o }, o); if (o === v) e.selected = true; s.append(e); } return s; };
      const f = { id: I("id (lj_name)", d.id), name: I("name", d.name), desc: I("description", d.desc), rarity: S(ECO.RAR, d.rarity), price: numIn({ value: d.price, min: "1", max: "100000", placeholder: "price" }), from: I("from", d.from, { type: "date" }), to: I("to", d.to, { type: "date" }), minLevel: numIn({ value: d.minLevel || 0, min: "0", placeholder: "min level" }),
        shape: S(["projectile", "aoe", "dash"], b.shape), element: S(["fire", "water", "wind", "earth", "lightning", "yin"], b.element), damage: numIn({ value: b.damage, min: "10", max: "400", placeholder: "damage" }), cost: numIn({ value: b.cost, min: "5", max: "200", placeholder: "chakra" }), cooldown: numIn({ value: b.cooldown, min: "1", max: "60", placeholder: "cooldown s" }), color: I("color", b.color || "#e0283c", { type: "color" }), icon: I("icon", b.icon, { maxlength: "4" }) };
      const en = Q("input", { type: "checkbox" }); en.checked = !!d.enabled; const l1 = Q("input", { type: "checkbox" }); l1.checked = d.limit1 !== false;
      return Q("div", { class: "stOwnLj" }, muted("Suggested price 25,000 to 50,000 ST. Damage is kept inside the game's normal jutsu limits. It is a real jutsu players set in their slots and keep forever."),
        row(f.id, f.name, f.rarity, f.price), row(f.desc), row(Q("small", {}, "In shop from / to"), f.from, f.to, Q("small", {}, "Min level"), f.minLevel), row(f.shape, f.element, f.damage, f.cost, f.cooldown, f.color, f.icon),
        row(Q("label", { class: "adField" }, en, Q("span", {}, " in the shop (enabled)")), Q("label", { class: "adField" }, l1, Q("span", {}, " one per player"))),
        row(Q("button", { class: "btn small primary", onclick: () => run("eco_lj_save", { id: f.id.value.trim(), def: { name: f.name.value.trim(), desc: f.desc.value.trim(), rarity: f.rarity.value, price: +f.price.value, from: f.from.value, to: f.to.value, enabled: en.checked, limit1: l1.checked, minLevel: +f.minLevel.value || 0, base: { shape: f.shape.value, element: f.element.value, damage: +f.damage.value, cost: +f.cost.value, cooldown: +f.cooldown.value, color: f.color.value, icon: f.icon.value } } }, () => { editLj = null; return "Saved " + (f.name.value || f.id.value) + "."; }) }, "💾 Save jutsu"),
          editLj ? Q("button", { class: "btn small", onclick: () => { editLj = null; draw(); } }, "New") : null));
    }
    load();
  }), dropCard].filter(Boolean);
}
function hookOwner() {
  const L = W.SLStoryLaunch; if (!L || typeof L.ownerCards !== "function" || L.ownerCards.__eco) return !!(L && L.ownerCards && L.ownerCards.__eco);
  const o = L.ownerCards; const f = function (x) { const a = o.apply(this, arguments) || []; try { return [...a, ...ownerCards(x)]; } catch (e) { return a; } }; f.__eco = 1; L.ownerCards = f; return true;
}
function hookStatus() {
  const s = W.__slStoryStatus; if (typeof s === "function" && s.__eco) return;
  const f = function (st) { try { E.applyStatus(st); } catch (e) {} if (typeof s === "function") return s.apply(this, arguments); }; f.__eco = 1; W.__slStoryStatus = f;
}

export function boot() {
  if (W.SLShop && W.SLShop.VERSION) return W.SLShop;
  E.boot();
  const api = { VERSION, openShop, closeShop, openRewards, ownerCards, art, Looks, TOKEN_SVG };
  W.SLShop = api;
  const css = D().createElement("link"); css.rel = "stylesheet"; css.href = new URL("shop2.css?v=up75", import.meta.url).href; D().head.append(css);
  menuHook();
  hookStatus(); setInterval(hookStatus, 3000);
  const ho = () => { if (!hookOwner()) setTimeout(ho, 1500); }; ho();
  // status on our own when nothing else hands it over (menu before the game's poll starts)
  const poll = () => { try { (W.fetch || globalThis.fetch).call(W, "/api/status?x=" + Date.now(), { cache: "no-store" }).then((r) => r.json()).then((j) => E.applyStatus(j)).catch(() => {}); } catch (e) {} };
  setTimeout(poll, 1500); setInterval(() => { if (!E.S.status || Date.now() - (E.S.statAt || 0) > 50000) poll(); }, 60000);
  E.on(() => { try { Looks.sync(); } catch (e) {} if (U.open && root && !U.preview && !D().getElementById("pkConfirm") && !D().getElementById("pkDetail")) { if (root.classList.contains("rewardsOnly")) return paintRewardsOnly(); const a = D().activeElement; if (!(a && a.classList && a.classList.contains("stSearch"))) paint(); } });
  setInterval(() => { try { Looks.sync(); Looks.hookMp(); } catch (e) {} }, 1000);
  return api;
}
if (typeof window !== "undefined" && window.document && !window.__slShopNoBoot) { if (D().readyState === "loading") D().addEventListener("DOMContentLoaded", boot); else boot(); }
