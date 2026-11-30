/* archives.js (up70 + up72 client) - Limited Archives: The Mythic Collection Drop inside the Item Shop.
   Two Mythic bundle packs with one shared window. Ids, prices and what each pack grants come from shop_core.js (the same
   table the server checks a purchase against). Names, art, descriptions and live previews come from mythic_drop.js
   (window.SLMythic) when it is loaded; otherwise the built-in text below is used, so the shop works on its own.
   SLMythic hooks used when present: packs (array or {id: pack}), preview(itemId, el) -> {dispose()} | dispose fn,
   icon(itemId) -> svg string | url, setOwned(ids), setEquipped({sword, aura, title, elim, awaken}). */
import { ECO } from "./shop_core.js?v=up75";
import * as E from "./tokens.js?v=up107";
const W = typeof window !== "undefined" ? window : globalThis;
const D = () => W.document;
const fmt = (n) => Math.max(0, Math.floor(+n || 0)).toLocaleString("en-US");
function h(tag, a, ...kids) {
  const e = D().createElement(tag);
  if (a) for (const [k, v] of Object.entries(a)) { if (v == null || v === false) continue; if (k === "class") e.className = v; else if (k === "style" && typeof v === "object") Object.assign(e.style, v); else if (k.startsWith("on") && typeof v === "function") e.addEventListener(k.slice(2), v); else if (k === "html") e.innerHTML = v; else e.setAttribute(k, v === true ? "" : v); }
  for (const c of kids.flat(9)) if (c != null && c !== false) e.append(c && c.nodeType ? c : String(c));
  return e;
}

// ---------------------------------------------------------------- built-in display text (used when mythic_drop.js is absent)
const FALLBACK = {
  ruined_god: { banner: "Mythic Limited", tag: "Destruction · Crimson chakra", items: {
    jt_crimson_cataclysm: ["Crimson chakra gathers at your hand, spirals into a sphere that fractures, and launches forward on a crimson trail. It bursts into a huge explosion with an expanding shockwave, black fragments and fading embers.", "Area burst · damage falls off from the center · brief stagger · blocked by walls · no tracking · cooldown 42 s"],
    jt_heavenfall: ["Raise your arm and the sky above the target darkens. A telegraphed area takes a chain of crimson strikes from above, the last one the biggest, with knockback and a ground shockwave.", "Ultimate area control · damage spread across strikes · dodgeable · never through terrain · respects safe zones · cooldown 90 s"],
    sw_kurogane: ["Obsidian blade with a glowing crimson edge, fractured red cracks and a twisted black guard, in a sheath that gives off faint embers. Its own draw, stances, swings and inspection.", "Ruin Resonance (cosmetic): consecutive swings make the blade glow brighter, up to a crimson pulse. No change to damage, speed, reach or combos."],
    aura_crimson_ruin: ["Black smoke and red embers with a faint chakra distortion. A little stronger while sprinting, flares when you use an ability.", "Cosmetic aura"],
    title_ruined_god: ["The title RUINED GOD in crimson, readable over your name.", "Title"],
    elim_ruin: ["Defeated foes dissolve into dark crimson particles with a short flash and fading embers.", "Cosmetic elimination effect · never delays a respawn"],
    awaken_ruin: ["Your awakening erupts in crimson: a ring of energy on the ground, dark smoke and crimson lightning.", "Cosmetic awakening animation · no change to awakening stats, duration or forms"],
  } },
  voidwalker: { banner: "Mythic Limited", tag: "Spatial distortion · Precision", items: {
    jt_voidstep: ["Violet distortion folds around you: a departure ripple, a short teleport that leaves a fading afterimage, and an arrival ripple, placing you near a nearby target.", "Mobility · reposition only, no auto attack · can't pass barriers, locked places or safe zones · cooldown 24 s"],
    jt_thousandfold: ["Vanish into distortion while violet afterimages surround the target and slash in quick succession, then reappear for one concentrated final slash and a spatial ripple.", "Multi-hit combo · damage spread across hits · interruptible · avoidable · doesn't follow across the map · cooldown 75 s"],
    sw_shinkai: ["Sleek silver-black katana with a hollow-looking blade, violet fractures along the edge and a broken ring guard. The air distorts when it's drawn.", "Hollow Resonance (cosmetic): swings leave violet afterimages, the last combo swing a small ripple. No stat changes."],
    aura_voidwalker: ["Black mist with violet distortions and fragments that appear and fade. A little stronger in motion, strongest on ability use.", "Cosmetic aura"],
    title_voidwalker: ["The title VOIDWALKER in violet and silver.", "Title"],
    elim_void: ["Defeated foes distort and dissolve into violet fragments.", "Cosmetic elimination effect · short"],
    awaken_void: ["Your awakening warps space: violet energy expands with black and purple particles and a dimensional ripple.", "Cosmetic awakening animation · no stat change"],
  } },
};
const CAT = { jutsu: "Jutsus", sword: "Weapon", aura: "Aura", title: "Title", elim: "Elimination effect", awaken: "Awakening", other: "Other" };
const CAT_ORDER = ["jutsu", "sword", "aura", "title", "elim", "awaken", "other"];
const TYPE = { jutsu: "Jutsu", sword: "Sword", aura: "Aura", title: "Title", elim: "Elimination effect", awaken: "Awakening animation", other: "Item" };

function mythicPack(id) { try { const M = W.SLMythic; if (!M || !M.packs) return null; const P = Array.isArray(M.packs) ? M.packs.find((x) => x && x.id === id) : M.packs[id]; return P && typeof P === "object" ? P : null; } catch (e) { return null; } }
// one pack, ids + price from the server's table, display text from SLMythic or the fallback
export function pack(id) {
  const S = ECO.PACKS[id]; if (!S) return null;
  const M = mythicPack(id) || {}, F = FALLBACK[id] || { items: {} };
  const mItems = Array.isArray(M.items) ? M.items : [];
  const items = S.items.map(([iid, nm]) => {
    const m = mItems.find((x) => x && x.id === iid) || {}, f = F.items[iid] || ["", ""], slot = ECO.pslotOf(iid);
    return { id: iid, name: m.name || nm, slot, cat: CAT[slot] || "Other", type: TYPE[slot], rarity: "Mythic", desc: m.desc || m.description || f[0], info: m.gameplay || m.info || f[1], icon: m.icon || null };
  });
  return { id, drop: S.drop, name: M.name || S.name, price: S.price, quote: M.quote || S.quote, theme: S.theme, banner: M.banner || F.banner, tag: M.tag || M.subtitle || F.tag, art: M.art || null, items };
}
export const packIds = () => Object.keys(ECO.PACKS);

// ---------------------------------------------------------------- art (original, themed)
export function packArt(id) {
  if (id === "voidwalker") return '<svg viewBox="0 0 200 120" class="pkSvg" aria-hidden="true"><defs><radialGradient id="pv1" cx=".5" cy=".55" r=".6"><stop offset="0" stop-color="#6d3fb8" stop-opacity=".75"/><stop offset="1" stop-color="#07060b" stop-opacity="0"/></radialGradient></defs><rect width="200" height="120" fill="#09080d"/><circle cx="100" cy="64" r="58" fill="url(#pv1)"/><g fill="none" stroke="#b9a6ff" stroke-width="1.2" opacity=".75"><ellipse cx="100" cy="64" rx="44" ry="12"/><ellipse cx="100" cy="64" rx="30" ry="34" transform="rotate(30 100 64)"/></g><path d="M100 16 106 58 100 112 94 58Z" fill="#d9dbe6"/><path d="M100 22 103 58 100 104" stroke="#8a5cf0" stroke-width="1.5" fill="none"/><path d="M84 60a16 16 0 1 0 32 0" fill="none" stroke="#c9c9d6" stroke-width="3" stroke-dasharray="10 6"/><g fill="#a07cff"><circle cx="58" cy="36" r="2"/><circle cx="146" cy="44" r="1.6"/><circle cx="138" cy="92" r="2.2"/><rect x="62" y="86" width="5" height="5" transform="rotate(20 64 88)"/></g></svg>';
  return '<svg viewBox="0 0 200 120" class="pkSvg" aria-hidden="true"><defs><radialGradient id="pr1" cx=".5" cy=".6" r=".6"><stop offset="0" stop-color="#b3121f" stop-opacity=".8"/><stop offset="1" stop-color="#0a0607" stop-opacity="0"/></radialGradient></defs><rect width="200" height="120" fill="#0b0708"/><circle cx="100" cy="66" r="58" fill="url(#pr1)"/><path d="M100 14 107 60 100 114 93 60Z" fill="#141012" stroke="#e0283c" stroke-width="1.6"/><path d="M100 30 96 48 103 58 97 76 102 92" stroke="#ff5a4a" stroke-width="1.4" fill="none"/><path d="M78 62h44" stroke="#2b1a1e" stroke-width="7" stroke-linecap="round"/><path d="M76 60l-6-6M124 60l6-6" stroke="#2b1a1e" stroke-width="4"/><g fill="#ff7a3a"><circle cx="56" cy="40" r="1.8"/><circle cx="148" cy="34" r="1.4"/><circle cx="140" cy="88" r="2"/><circle cx="62" cy="94" r="1.6"/><path d="M44 78l6-3-2 6Z"/></g></svg>';
}
function itemArt(it, theme) {
  try { const M = W.SLMythic; if (M && typeof M.icon === "function") { const x = M.icon(it.id); if (typeof x === "string" && x) return /^\s*</.test(x) ? x : '<img src="' + x.replace(/"/g, "") + '" alt="" loading="lazy">'; } } catch (e) {}
  if (it.icon && typeof it.icon === "string") return /^\s*</.test(it.icon) ? it.icon : '<img src="' + it.icon.replace(/"/g, "") + '" alt="" loading="lazy">';
  const a = theme === "void" ? "#9b6cff" : "#e0283c", b = theme === "void" ? "#d9dbe6" : "#ff7a3a";
  const s = (x) => '<svg viewBox="0 0 64 64" aria-hidden="true">' + x + "</svg>";
  switch (it.slot) {
    case "jutsu": return s(`<circle cx="32" cy="32" r="22" fill="none" stroke="${a}" stroke-width="2"/><circle cx="32" cy="32" r="11" fill="${a}" opacity=".85"/><path d="M32 6v8M32 50v8M6 32h8M50 32h8" stroke="${b}" stroke-width="2" stroke-linecap="round"/>`);
    case "sword": return s(`<path d="M48 8 22 40l3 3L52 12Z" fill="#141216" stroke="${a}" stroke-width="1.5"/><path d="M18 40l6 6M14 44l6 6" stroke="${b}" stroke-width="3"/><path d="M16 46l-6 8" stroke="#3a3036" stroke-width="4"/>`);
    case "aura": return s(`<path d="M22 54c-6-12 2-18 0-30M32 54c-4-14 4-22 0-38M42 54c6-12-2-18 0-30" stroke="${a}" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="20" cy="18" r="2" fill="${b}"/><circle cx="46" cy="24" r="1.6" fill="${b}"/>`);
    case "title": return s(`<rect x="8" y="22" width="48" height="20" rx="2" fill="#141216" stroke="${a}" stroke-width="2"/><path d="M16 32h32" stroke="${b}" stroke-width="3" stroke-linecap="round"/>`);
    case "elim": return s(`<g fill="${a}"><rect x="28" y="12" width="8" height="8"/><rect x="18" y="26" width="6" height="6" opacity=".8"/><rect x="40" y="24" width="7" height="7" opacity=".7"/><rect x="26" y="40" width="5" height="5" opacity=".6"/><rect x="38" y="44" width="4" height="4" opacity=".5"/></g>`);
    case "awaken": return s(`<ellipse cx="32" cy="50" rx="22" ry="6" fill="none" stroke="${a}" stroke-width="2.5"/><path d="M32 46V10M24 20l8-10 8 10" stroke="${b}" stroke-width="2.5" fill="none"/>`);
  }
  return s(`<circle cx="32" cy="32" r="16" fill="${a}"/>`);
}
const TOK = '<svg viewBox="0 0 32 32" class="stTok" aria-hidden="true"><path d="M16 1.5 28.6 8.75v14.5L16 30.5 3.4 23.25V8.75Z" fill="#17151a" stroke="#d2ad62" stroke-width="2"/><path d="M16 7.5l2.2 6.3 6.3 2.2-6.3 2.2L16 24.5l-2.2-6.3L7.5 16l6.3-2.2Z" fill="#d2ad62"/></svg>';
const tok = (n) => h("span", { class: "stAmt" }, h("i", { html: TOK }), h("b", {}, fmt(n)));

// ---------------------------------------------------------------- state helpers
export function dropOf(id) {
  const P = ECO.PACKS[id]; const d = (E.drops() || {})[P ? P.drop : "mythic1"];
  if (d) return liveState(d);
  return { status: "none", active: false, from: 0, to: 0, next: null };
}
function liveState(d) {
  const now = E.now();
  if (d.status === "upcoming" && d.from && now >= d.from) return { ...d, status: now < d.to ? "active" : "archived", active: now < d.to, next: null };
  if (d.status === "active" && d.to && now >= d.to) return { ...d, status: "archived", active: false };
  if (d.status === "archived" && d.next && now >= d.next.from && now < d.next.to) return { ...d, status: "active", active: true, from: d.next.from, to: d.next.to, rerun: true, next: null };
  return d;
}
export function timeLine(d) {
  const now = E.now();
  // the window times are fixed, so a release or expiry that just passed shows right away (the server agrees on the next call)
  if (d.status === "upcoming" && d.from && now >= d.from) d = { ...d, status: now < d.to ? "active" : "archived", next: null };
  else if (d.status === "active" && d.to && now >= d.to) d = { ...d, status: "archived" };
  else if (d.status === "archived" && d.next && now >= d.next.from) d = { ...d, status: now < d.next.to ? "active" : "archived", from: d.next.from, to: d.next.to, rerun: true, next: null };
  if (d.status === "active") return { cls: "live", text: (d.rerun ? "Rerun · " : "") + "Ends in " + ECO.hms(d.to - now), at: d.to };
  if (d.status === "upcoming") return { cls: "soon", text: "Releases in " + ECO.hms(d.from - now), at: d.from };
  if (d.status === "archived") return d.next ? { cls: "arch", text: "Archived · returns in " + ECO.hms(d.next.from - now), at: d.next.from } : { cls: "arch", text: "Archived · no longer available", at: 0 };
  return { cls: "none", text: "Release date to be announced", at: 0 };
}
const ownedPack = (id) => !!E.packsOwned()[id];

// ---------------------------------------------------------------- the Limited Archives section
// ctx: { root, say(msg, bad), repaint(), preview: owner preview on, live: shop released }
export function viewArchives(body, ctx) {
  const ids = packIds(), d = dropOf(ids[0]), t = timeLine(d), v = E.S.view, bal = v ? v.bal : 0;
  body.append(h("section", { class: "stSec pkVault" },
    h("div", { class: "pkVaultHead" }, h("div", {}, h("small", {}, "LIMITED ARCHIVES"), h("h2", {}, "The Mythic Collection")),
      h("span", { class: "pkTime " + t.cls, "data-cd": t.at || null, "data-cdfmt": t.at ? t.text.replace(/\d+d \d\d:\d\d:\d\d|\d\d:\d\d:\d\d/, "{t}") : null }, t.text)),
    h("p", { class: "pkVaultSub" }, d.status === "archived" ? "This collection has left the shop. Everyone who got it keeps it forever." : "Two Mythic Limited collections, released together and gone together. Bought with Shinobi Tokens only, the whole collection at once."),
    h("div", { class: "pkGrid" }, ids.map((id) => packCard(id, d, bal, ctx)))));
}
function packCard(id, d, bal, ctx) {
  const P = pack(id), own = ownedPack(id), t = timeLine(d), pct = Math.min(1, bal / P.price), need = Math.max(0, P.price - bal);
  return h("article", { class: "pkCard pk-" + P.theme + (own ? " owned" : "") + (d.status === "archived" ? " archived" : ""), "data-pack": id },
    h("div", { class: "pkArt", html: P.art && /^\s*</.test(P.art) ? P.art : packArt(id) }),
    h("div", { class: "pkBody" },
      h("div", { class: "pkBadges" }, h("span", { class: "pkBadge" }, "MYTHIC LIMITED"), own ? h("span", { class: "pkOwned" }, "✓ Owned") : null, d.status === "archived" ? h("span", { class: "pkArch" }, "ARCHIVED") : null),
      h("h3", {}, P.name), h("small", { class: "pkTag" }, P.tag), h("q", {}, P.quote),
      h("div", { class: "pkMeta" }, tok(P.price), h("span", {}, P.items.length + " items"), h("span", { class: "pkTime " + t.cls, "data-cd": t.at || null, "data-cdfmt": t.at ? t.text.replace(/\d+d \d\d:\d\d:\d\d|\d\d:\d\d:\d\d/, "{t}") : null }, t.text)),
      own ? null : h("div", { class: "pkAfford" }, h("div", { class: "stBar" }, h("i", { style: { width: Math.round(pct * 100) + "%" } })), h("small", {}, need ? fmt(bal) + " / " + fmt(P.price) + " · " + fmt(need) + " more needed" : "You can afford this")),
      h("div", { class: "stRow" }, h("button", { class: "stBtnS ghost", onclick: () => openPack(id, ctx) }, "Preview"),
        own ? h("button", { class: "stBtnS", onclick: () => openPack(id, ctx) }, "View collection") : h("button", { class: "stBtnS gold", disabled: !canBuy(id, d, ctx).ok, onclick: () => confirmPack(id, ctx) }, "Purchase"))));
}
export function canBuy(id, d, ctx) {
  const P = ECO.PACKS[id], v = E.S.view;
  if (ownedPack(id)) return { ok: false, why: "You own this collection" };
  if (!E.S.online) return { ok: false, why: "Offline: buying needs the game server" };
  if (!ctx.live && !ctx.preview) return { ok: false, why: "The shop opens soon" };
  if (d.status === "archived") return { ok: false, why: "In the Limited Archives: no longer available" };
  if (d.status !== "active") return { ok: false, why: d.status === "upcoming" ? "Not released yet" : "Release date to be announced" };
  if (!v || v.bal < P.price) return { ok: false, why: "You need " + fmt(P.price - (v ? v.bal : 0)) + " more Shinobi Tokens" };
  return { ok: true, why: "" };
}

// ---------------------------------------------------------------- pack detail page
let pvDispose = [];
function clearPv() { for (const f of pvDispose) try { f(); } catch (e) {} pvDispose = []; }
export function closePack() { clearPv(); const m = D().getElementById("pkDetail"); m && m.remove(); const c = D().getElementById("pkConfirm"); c && c.remove(); }
export function openPack(id, ctx) {
  closePack(); const P = pack(id); if (!P || !ctx.root) return;
  const d = dropOf(id), t = timeLine(d), own = ownedPack(id), cb = canBuy(id, d, ctx), v = E.S.view, bal = v ? v.bal : 0, eq = E.equipped();
  const groups = CAT_ORDER.map((c) => [c, P.items.filter((i) => i.slot === c)]).filter(([, l]) => l.length);
  const box = h("div", { class: "pkDBox pk-" + P.theme },
    h("button", { class: "stX", "aria-label": "Close", onclick: closePack }, "×"),
    h("div", { class: "pkDHead" }, h("div", { class: "pkArt", html: P.art && /^\s*</.test(P.art) ? P.art : packArt(id) }),
      h("div", { class: "pkDTitle" }, h("span", { class: "pkBadge" }, "MYTHIC LIMITED"), h("h3", {}, P.name), h("q", {}, P.quote),
        h("div", { class: "pkMeta" }, tok(P.price), h("span", {}, P.items.length + " items"), h("span", { class: "pkTime " + t.cls, "data-cd": t.at || null, "data-cdfmt": t.at ? t.text.replace(/\d+d \d\d:\d\d:\d\d|\d\d:\d\d:\d\d/, "{t}") : null }, t.text)),
        own ? h("span", { class: "pkOwned" }, "✓ Owned · yours forever") : h("div", {}, cb.why ? h("p", { class: "stWhy" }, cb.why) : null, h("button", { class: "stBuy", disabled: !cb.ok, onclick: () => confirmPack(id, ctx) }, h("span", {}, "Purchase for ", tok(P.price)))))),
    groups.map(([c, list]) => h("section", { class: "pkGroup" }, h("h4", {}, CAT[c]), list.map((it) => itemRow(it, P, own, eq, ctx)))));
  const m = h("div", { id: "pkDetail", class: "stPv pkD", onclick: (e) => { if (e.target === m) closePack(); } }, box);
  ctx.root.append(m);
}
function itemRow(it, P, own, eq, ctx) {
  const stage = h("div", { class: "pkPrev", "aria-label": it.name + " preview" });
  stage.innerHTML = itemArt(it, P.theme);
  const prevBtn = h("button", { class: "stBtnS ghost", onclick: () => livePreview(it, stage) }, "▶ Preview");
  const slot = it.slot, eqd = eq["p_" + slot] === it.id, canEquip = own && ECO.PACK_SLOTS.includes(slot);
  return h("div", { class: "pkItem" }, stage,
    h("div", { class: "pkItemT" }, h("b", {}, it.name), h("small", { class: "pkRar" }, "Mythic · " + it.type), h("p", {}, it.desc), h("small", { class: "pkInfo" }, it.info),
      h("div", { class: "stRow" }, prevBtn,
        canEquip ? h("button", { class: "stBtnS" + (eqd ? " on" : ""), onclick: async () => { const e2 = JSON.parse(JSON.stringify(E.equipped())); if (eqd) delete e2["p_" + slot]; else e2["p_" + slot] = it.id; const r = await E.equip(e2); ctx.say(r.s === 200 ? (eqd ? "Unequipped " : "Equipped ") + it.name : (r.j.error || "Could not save that right now"), r.s !== 200); E.syncMythic(true); openPack(P.id, ctx); } }, eqd ? "Unequip" : "Equip") : null,
        own && slot === "jutsu" ? h("small", { class: "muted" }, "In your jutsu list") : null)));
}
function livePreview(it, stage) {
  try {
    const M = W.SLMythic;
    if (M && typeof M.preview === "function") { stage.innerHTML = ""; const r = M.preview(it.id, stage); if (typeof r === "function") pvDispose.push(r); else if (r && typeof r.dispose === "function") pvDispose.push(() => r.dispose()); return true; }
  } catch (e) {}
  stage.classList.remove("pulse"); void stage.offsetWidth; stage.classList.add("pulse");   // art-only preview
  return false;
}

// ---------------------------------------------------------------- confirmation
export function confirmPack(id, ctx) {
  const P = pack(id), d = dropOf(id), cb = canBuy(id, d, ctx); if (!P || !ctx.root) return;
  const old = D().getElementById("pkConfirm"); old && old.remove();
  const v = E.S.view, bal = v ? v.bal : 0, test = ctx.preview && !ctx.live;
  const go = h("button", { class: "stBtnS gold", disabled: !cb.ok }, "Confirm purchase");
  const m = h("div", { id: "pkConfirm", class: "stPv pkC", role: "dialog", "aria-label": "Confirm purchase", onclick: (e) => { if (e.target === m) m.remove(); } },
    h("div", { class: "pkCBox pk-" + P.theme },
      h("h3", {}, P.name), h("span", { class: "pkBadge" }, "MYTHIC LIMITED"),
      h("div", { class: "pkCRows" }, h("div", {}, h("span", {}, "Price"), tok(P.price)), h("div", {}, h("span", {}, "Your balance"), tok(bal)), h("div", {}, h("span", {}, "Balance after"), tok(Math.max(0, bal - P.price)))),
      h("small", { class: "muted" }, "You get all " + P.items.length + " items, yours to keep forever:"),
      h("ul", { class: "pkCList" }, P.items.map((i) => h("li", {}, h("b", {}, i.name), " · " + i.type))),
      test ? h("p", { class: "stWhy" }, "Owner test purchase: the shop is locked, this uses your own wallet and is marked as a test.") : null,
      cb.ok ? null : h("p", { class: "stWhy" }, cb.why),
      h("div", { class: "stRow" }, h("button", { class: "stBtnS ghost", onclick: () => m.remove() }, "Cancel"), go)));
  go.addEventListener("click", async () => {
    if (go.__busy) return; go.__busy = 1; go.disabled = true; go.textContent = "Buying…";
    const r = await E.buyPack(id, P.price, test);
    if (r.s === 200) { m.remove(); closePack(); E.syncMythic(true); ctx.say("✓ " + P.name + " is yours. Every item is unlocked."); ctx.repaint(); }
    else { go.__busy = 0; go.disabled = false; go.textContent = "Confirm purchase"; ctx.say(r.j.error || "The purchase did not go through. Nothing was charged.", true); if (r.j.owned || r.j.drop) { m.remove(); ctx.repaint(); } }
  });
  ctx.root.append(m);
}

// Featured page teaser while the drop is upcoming or live
export function teaser(ctx, goArchives) {
  const ids = packIds(), d = dropOf(ids[0]); if (!(d.status === "active" || d.status === "upcoming")) return null; const t = timeLine(d);
  return h("section", { class: "stSec pkTeaser", role: "button", tabindex: "0", onclick: goArchives, onkeydown: (e) => { if (e.key === "Enter") goArchives(); } },
    h("div", { class: "pkTeaserArt" }, ids.map((id) => h("i", { class: "pk-" + ECO.PACKS[id].theme, html: packArt(id) }))),
    h("div", {}, h("small", {}, "LIMITED ARCHIVES · MYTHIC DROP"), h("h2", {}, "The Mythic Collection"), h("p", {}, ids.map((id) => ECO.PACKS[id].name).join("  ·  ")),
      h("span", { class: "pkTime " + t.cls, "data-cd": t.at || null, "data-cdfmt": t.at ? t.text.replace(/\d+d \d\d:\d\d:\d\d|\d\d:\d\d:\d\d/, "{t}") : null }, t.text)));
}
// Collection tab: pack items you own, with equip
export function collectionRows(ctx) {
  const own = E.packItemsOwned(); if (!own.length) return null; const eq = E.equipped();
  const rows = []; for (const pid of packIds()) { const P = pack(pid); for (const it of P.items) if (own.includes(it.id)) rows.push([it, P]); }
  return h("section", { class: "stSec" }, h("div", { class: "stSecH" }, h("h2", {}, "Mythic Collection")), h("div", { class: "stColList" }, rows.map(([it, P]) => {
    const eqd = eq["p_" + it.slot] === it.id, can = ECO.PACK_SLOTS.includes(it.slot);
    return h("div", { class: "stCol r-mythic" }, h("div", { class: "stArt sm", html: itemArt(it, P.theme) }), h("div", { class: "stColT" }, h("b", {}, it.name), h("small", {}, "Mythic · " + it.type + " · " + P.name)),
      h("div", { class: "stColB" }, can ? h("button", { class: "stBtnS" + (eqd ? " on" : ""), onclick: async () => { const e2 = JSON.parse(JSON.stringify(E.equipped())); if (eqd) delete e2["p_" + it.slot]; else e2["p_" + it.slot] = it.id; const r = await E.equip(e2); ctx.say(r.s === 200 ? "Saved." : (r.j.error || "Could not save that right now"), r.s !== 200); E.syncMythic(true); ctx.repaint(); } }, eqd ? "Unequip" : "Equip") : h("small", { class: "muted" }, "In your jutsu list"),
        h("button", { class: "stBtnS ghost", onclick: () => openPack(P.id, ctx) }, "View")));
  })));
}

// ---------------------------------------------------------------- owner panel: Mythic Drop card
export function ownerDropCard(x) {
  const { apiCard, el: Q, row, muted, confirmBox, apiAdmin, apiErr, kv } = x;
  return apiCard("Mythic Drop", (c, on) => {
    const msg = Q("div", { class: "adMsg", id: "pkOwnMsg" }), info = Q("div", { id: "pkOwnInfo" }), out = Q("div", { class: "stOwnList", id: "pkOwnLog" });
    const pad = (n) => String(n).padStart(2, "0");
    const toLocal = (ms) => { if (!ms) return ""; const d = new Date(ms); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes()); };
    const fromLocal = (s) => { const v = Date.parse(s); return isNaN(v) ? 0 : v; };
    const when = (ms) => ms ? new Date(ms).toLocaleString() : "not set";
    const rf = Q("input", { type: "datetime-local", id: "pkOwnFrom" }), rt = Q("input", { type: "datetime-local", id: "pkOwnTo" });
    const xf = Q("input", { type: "datetime-local", id: "pkOwnRrFrom" }), xt = Q("input", { type: "datetime-local", id: "pkOwnRrTo" });
    let D0 = null;
    const draw = (dr) => {
      D0 = dr && dr.mythic1; if (!D0) return; info.replaceChildren();
      const st = { none: "⚪ No window set (nothing shows to players)", upcoming: "🕒 Upcoming", active: "🟢 Live" + (D0.rerun ? " (rerun)" : ""), archived: "📦 Archived" }[D0.status] || D0.status;
      info.append(kv(["Status", Q("b", {}, st)], ["Window", Q("span", {}, when(D0.from) + " to " + when(D0.to))], ["Next", Q("span", {}, D0.next ? D0.next.kind + ": " + when(D0.next.from) + " to " + when(D0.next.to) : "none")],
        ...D0.packs.map((p) => [p.name, Q("span", {}, p.price.toLocaleString() + " ST · " + p.items + " items · " + p.sold + " sold")])));
      const reruns = (D0.wins || []).filter((w) => w.kind === "rerun" && w.from > Date.now());
      if (reruns.length) info.append(Q("div", { class: "stOwnList" }, reruns.map((w) => Q("div", {}, "Rerun " + when(w.from) + " to " + when(w.to) + " ", Q("button", { class: "btn small", onclick: () => confirmBox("Remove this rerun?", () => { run("drop_rerun_del", { from: w.from }, "Rerun removed."); return ""; }) }, "✖")))));
      if (D0.status === "upcoming" || D0.status === "none") { rf.value = toLocal(D0.from); rt.value = toLocal(D0.to); } else if (D0.status === "active") { rf.value = toLocal(D0.from); rt.value = toLocal(D0.to); rf.disabled = true; }
    };
    const run = async (action, extra, okMsg) => { msg.textContent = "Working…"; const j = await apiAdmin(action, extra || {}); if (j.ok) { msg.textContent = okMsg; draw(j.drop); try { E.refresh(false); } catch (e) {} } else msg.textContent = apiErr(j) || j.error || "Failed"; return j; };
    c.append(muted("Both Mythic packs (Blood of the Ruined God 65,000 ST, The Voidwalker Collection 80,000 ST) share one window: they release, count down and go to the Limited Archives together. Times are your local time. Players also need the Item Shop released to buy."),
      info,
      Q("h4", {}, "Release window"), row(Q("small", {}, "Release"), rf, Q("small", {}, "Expiry"), rt),
      row(Q("button", { class: "btn small primary", id: "pkOwnSet", disabled: !on, onclick: () => { const f = fromLocal(rf.value), t = fromLocal(rt.value); if (!(f && t > f)) { msg.textContent = "Set a release time and an expiry after it."; return; } confirmBox("Release both packs from " + new Date(f).toLocaleString() + " until " + new Date(t).toLocaleString() + "?", () => { run("drop_set", { from: f, to: t }, "Window saved."); return ""; }); } }, "💾 Save window"),
        Q("button", { class: "btn small danger", id: "pkOwnEnd", disabled: !on, onclick: () => confirmBox("End the drop now? Both packs move to the Limited Archives at once. Owners keep everything.", () => { run("drop_end", {}, "Ended: both packs are archived."); return ""; }) }, "⏹ End now"),
        Q("button", { class: "btn small", id: "pkOwnClear", disabled: !on, onclick: () => confirmBox("Cancel windows that haven't started yet (release and reruns)? A live window ends now.", () => { run("drop_clear", {}, "Upcoming windows cleared."); return ""; }) }, "✖ Clear upcoming")),
      Q("h4", {}, "Joint rerun (both packs together)"), row(Q("small", {}, "From"), xf, Q("small", {}, "To"), xt,
        Q("button", { class: "btn small primary", id: "pkOwnRerun", disabled: !on, onclick: () => { const f = fromLocal(xf.value), t = fromLocal(xt.value); if (!(f && t > f)) { msg.textContent = "Set a start and an end after it."; return; } confirmBox("Bring both packs back from " + new Date(f).toLocaleString() + " until " + new Date(t).toLocaleString() + "?", () => { run("drop_rerun", { from: f, to: t }, "Rerun scheduled."); return ""; }); } }, "🔁 Schedule rerun")),
      Q("h4", {}, "Purchases"), row(Q("button", { class: "btn small", id: "pkOwnLogBtn", onclick: async () => { const j = await apiAdmin("drop_log", {}); out.replaceChildren(...(j.ok ? (j.log.length ? j.log.map((r) => Q("div", {}, new Date(r.t).toLocaleString() + " · " + r.pack + " · " + r.cost.toLocaleString() + " ST · " + r.w + (r.status === "owner_test" ? " · owner test" : ""))) : [muted("No purchases yet.")]) : [muted(apiErr(j) || j.error)])); } }, "🔍 Load purchases")), out, msg);
    apiAdmin("drop_get", {}).then((j) => { if (j.ok) draw(j.drop); else info.replaceChildren(muted(apiErr(j) || j.error || "Could not load the drop. Deploy up70/srv/worker.js first.")); });
  });
}
