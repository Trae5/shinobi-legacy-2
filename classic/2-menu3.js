/* menu3.js (up65) - Shinobi Legacy: Remastered, main menu restyle to the owner's mockup (menu3/mockup.jpg).
   Restyles and rearranges the menu game.js already builds (vD, "#mainMenu.mm3"); it never rebuilds any button's logic:
   every original button keeps its own node and its own click handler, and is only moved / restyled.
   - Left column: PLAY, STORY MODE (new), WORLD, SHOP (new), CLAN, SPIN, EYE CATALOG | MARK CATALOG, STORE. No HOT.
   - Player card (top left, real nameplate data) gets the SLOT button and the "New" (create character) button.
   - Right: Update Log card (top) and the compact STORY MODE widget ("Owner Drops soon" / "Out now").
     up63's big Story card (#slStoryCard) is hidden while this layout is on, so there is one story card.
   - Bottom: brand plate (left, Players Online chip above it), Settings / News / Credits bar (center, Cloud Save icon
     first), nothing bottom right (no Discord).
   - Positions are computed here (layout()) from the window size and written as inline styles, so the CSS only
     paints, and the tests can check the same numbers for overlaps.
   Skipped (menu left exactly as game.js built it): the classic menu style, the Soul Society (Bleach) world title
   (bwmenu.js has its own look), and when window.__slMenu3 === false.
   Shop: Tetsu's Ninja Supply only exists in the village (talk to Old Man Tetsu), so SHOP opens the menu's own
   slot viewer on the Inventory tab (ryo + items, the existing menu screen) with a one-line pointer to Tetsu. */
export const VERSION = "sl65.1";
const W = typeof window !== "undefined" ? window : globalThis;
const doc = () => W.document || globalThis.document;
const q = (s, r) => { try { return (r || doc()).querySelector(s); } catch (e) { return null; } };
const CSS_HREF = "menu3.css?v=up65";

export const TEXT = {
  story: "STORY MODE", soon: "SOON", drops: "Owner Drops soon", out: "Out now", peek: "▶ Sneak peek",
  shop: "SHOP", shopSub: "Ryo & items", news: "News",
  plateT: "Shinobi Legacy: Remastered", plateS: "A new era begins...", isNew: "New!",
  shopNote: "Tetsu's Ninja Supply is in the village: talk to Old Man Tetsu to buy pills, stars and gear with ryo."
};
const SVG = {
  lock: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.8a4 4 0 0 1 8 0v2.7"/><circle cx="12" cy="15.5" r="1.3" fill="currentColor"/></svg>',
  book: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6.5C10 5 7 4.6 3.5 5v13c3.5-.4 6.5 0 8.5 1.5 2-1.5 5-1.9 8.5-1.5V5C17 4.6 14 5 12 6.5z"/><path d="M12 6.5v13"/></svg>',
  shop: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 9.5 5 4.5h14l1.5 5"/><path d="M3.5 9.5c0 1.5 1.2 2.5 2.7 2.5s2.6-1 2.6-2.5c0 1.5 1.3 2.5 2.7 2.5s2.7-1 2.7-2.5c0 1.5 1.2 2.5 2.6 2.5s2.7-1 2.7-2.5"/><path d="M5 12v7.5h14V12"/><path d="M10 19.5v-4.5h4v4.5"/></svg>',
  news: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10v4h3l7 4V6L7 10H4z"/><path d="M17.5 9a4 4 0 0 1 0 6"/><path d="M8 14l1 5h2.5l-1-4.4"/></svg>',
  emblem: '<svg viewBox="0 0 64 64" width="56" height="56" aria-hidden="true"><defs><radialGradient id="m3eg" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#d9f3ff"/><stop offset=".55" stop-color="#46b7ff"/><stop offset="1" stop-color="#1e5fd6"/></radialGradient></defs><circle cx="32" cy="32" r="27" fill="none" stroke="#46b7ff" stroke-width="1.6" opacity=".75"/><circle cx="32" cy="32" r="21" fill="none" stroke="#a8e4ff" stroke-width=".8" stroke-dasharray="2 3" opacity=".7"/><path d="M32 2 37 27 62 32 37 37 32 62 27 37 2 32 27 27Z" fill="url(#m3eg)"/><path d="M32 14 35 29 50 32 35 35 32 50 29 35 14 32 29 29Z" fill="#071226" opacity=".55"/><circle cx="32" cy="32" r="4.2" fill="#071226" stroke="#d9f3ff" stroke-width="1.4"/></svg>',
  star: '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M12 1.5 14.2 9.8 22.5 12 14.2 14.2 12 22.5 9.8 14.2 1.5 12 9.8 9.8Z" fill="currentColor"/><circle cx="12" cy="12" r="2.2" fill="#071226"/></svg>',
  swoosh: '<svg viewBox="0 0 300 160" preserveAspectRatio="none" aria-hidden="true"><path d="M0 150C60 120 120 60 300 8 150 70 80 120 10 160Z" fill="url(#m3sw)"/><path d="M0 120C70 95 140 40 260 0 150 55 70 100 0 132Z" fill="url(#m3sw)" opacity=".55"/><defs><linearGradient id="m3sw" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#46b7ff" stop-opacity=".0"/><stop offset=".5" stop-color="#46b7ff" stop-opacity=".55"/><stop offset="1" stop-color="#d9f3ff" stop-opacity=".0"/></linearGradient></defs></svg>'
};

/* ------------------------------------------------------------------ helpers */
function el(tag, attrs, ...kids) {
  const e = doc().createElement(tag);
  for (const k in attrs || {}) { const v = attrs[k]; if (v == null || v === false) continue; if (k === "onclick") e.addEventListener("click", v); else if (k === "class") e.className = v; else if (k === "text") e.textContent = v; else if (k === "html") e.innerHTML = v; else e.setAttribute(k, v === true ? "" : String(v)); }
  for (const c of kids) if (c != null && c !== false) e.append(c);
  return e;
}
const icon = (k, cls) => el("i", { class: "mm2I m3I" + (cls ? " " + cls : ""), "aria-hidden": "true", html: SVG[k] });
const uiSfx = () => { try { const s = W.SL; s && s.sfx && s.sfx.ui && s.sfx.ui(); } catch (e) {} };
const SLL = () => W.SLStoryLaunch || null;
export function storyLive() { const L = SLL(); try { if (L && L.isLive) return !!L.isLive(); } catch (e) {} return W.__slStoryForce === true; }
function setStyle(e, props) {
  if (!e) return;
  const st = e.style; if (!st) return;
  for (const k in props) {
    const v = props[k];
    if (typeof st.setProperty === "function") { if (v == null) st.removeProperty(k); else st.setProperty(k, String(v), "important"); }
    else { const c = k.replace(/-([a-z])/g, (m, x) => x.toUpperCase()); if (v == null) delete st[c]; else st[c] = String(v); }
  }
}
function before(parent, node, ref) { if (!parent || !node) return; if (ref && ref.parentNode === parent && typeof parent.insertBefore === "function") parent.insertBefore(node, ref); else if (ref && ref.parentNode === parent && parent.children) { node.parentNode && node.remove(); const i = parent.children.indexOf(ref); node.parentNode = parent; parent.children.splice(i, 0, node); } else parent.append(node); }
function firstChild(p) { return p && (p.firstElementChild || (p.children && p.children[0])) || null; }

/* ------------------------------------------------------------------ which menu */
export function bleachOpen() {
  try { const f = W.SL_BLEACH_OPEN; if (f === true) return true; if (f === "testers") { const hn = String((W.location && W.location.hostname) || ""); if (/pubtest|localhost|127\.0\.0\.1/.test(hn)) return true; try { if (W.SLOwnerAuth && W.SLOwnerAuth.unlocked()) return true; } catch (e) {} } return false; } catch (e) { return false; }
}
export function inBleach(m) {
  try { const b = doc().body; if (b && b.classList && b.classList.contains("bwOn")) return true; } catch (e) {}
  try { const s = W.SL; if (s && s.bw && s.bw.active) return true; } catch (e) {}
  if (!m) return false;
  if (m.classList.contains("bwmOn") || q("#bwm", m)) return true;
  const w = q("#btnWorld", m); return !!(w && /Bleach/.test(w.textContent || ""));
}
const eligible = m => !!m && m.classList.contains("mm3") && W.__slMenu3 !== false && !inBleach(m);

/* ------------------------------------------------------------------ layout (pure: px rects, no DOM) */
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const R = (x, y, w, h) => ({ x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) });
export const ROWS = ["btnPlay", "btnStory", "btnWorld", "btnShop", "btnClans", "btnSpin", "cat", "btnStore"];
/* the character on the menu: the same formula game.js (vD) uses for #mmStage; frame top/ground are the avatar
   frame's fractions, assumed 0.05 / 0.95 here (only used to keep the panels off the character) */
export function stageRect(A, E) {
  const P = 1920, H = 1072, F = Math.max(A / P, E / H), Wb = P * F, U = H * F, N = E > A * 1.1;
  const L = Wb > A + 1 ? Math.min(1, Math.max(0, (A / 2 - .525 * Wb) / (A - Wb))) : .5, O = N ? 1 : .85;
  const j = (A - Wb) * L, $ = (E - U) * O, I = j + .525 * Wb, K = Math.min(E - (N ? 150 : 40), $ + .885 * U);
  const Q = Math.min(E * (N ? .34 : .4), U * .4, K - (N ? 250 : 40)), top = .05, ground = .95, ve = Q / (ground - top), Se = ve * .62;
  /* the drawn character is about 60% of the frame width */
  return R(I - Se * .3, K - Q, Se * .6, Q);
}
export function layout(vw, vh, ins) {
  ins = ins || { l: 0, r: 0, t: 0, b: 0 };
  const W0 = Math.max(240, vw), H0 = Math.max(240, vh);
  const ox = ins.l || 0, oy = ins.t || 0, Wd = W0 - ox - (ins.r || 0), Hd = H0 - oy - (ins.b || 0);
  const portrait = H0 > W0 * 1.1;
  const out = { portrait, vw: W0, vh: H0, hide: {}, chipRight: false };
  const sr = stageRect(W0, H0); out.stage = sr;
  const nav = (x, y, w, b, g, pk) => { out.nav = R(x, y, w, pk * b + 7 * b + 7 * g); out.b = Math.floor(b); out.p = Math.floor(pk * b); out.gap = Math.round(g); };
  if (!portrait) {
    const s = clamp(Math.min(Wd / 1366, Hd / 768), .48, 1.45); out.s = +s.toFixed(3);
    const p = Math.round(clamp(16 * s, 8, 22)); let g = Math.round(clamp(8 * s, 4, 12));
    const cardW = Math.round(clamp(300 * s, 196, 400)), cardH = Math.round(clamp(94 * s, 58, 128));
    const own = Math.round(clamp(36 * s, 28, 40)), plateH = Math.round(clamp(50 * s, 30, 64)), plateW = Math.round(clamp(270 * s, 160, 350));
    const chipH = Math.round(clamp(26 * s, 20, 32)), chipW = Math.round(clamp(176 * s, 128, 220));
    const barH = Math.round(clamp(42 * s, 30, 48)), barW = Math.round(clamp(400 * s, 280, 460));
    const rw = Math.round(clamp(300 * s, 186, 380));
    out.card = R(ox + p, oy + p, cardW, cardH);
    out.own = R(ox + p, oy + Hd - p - own, own, own);
    out.plate = R(ox + p + own + g, oy + Hd - p - plateH, plateW, plateH);
    out.chip = R(ox + p, out.plate.y - g - chipH, chipW, chipH);
    // bar: centered, pushed right of the plate when the screen is narrow
    let bx = ox + (Wd - barW) / 2; const plateR = out.plate.x + out.plate.w + g;
    if (bx < plateR) bx = plateR;
    if (bx + barW > ox + Wd - p) { out.hide.plate = true; bx = Math.max(ox + p + own + g, ox + (Wd - barW) / 2); }
    out.bar = R(bx, oy + Hd - p - barH, barW, barH);
    // right column: Update Log, then the Story widget
    const newsH = Math.round(clamp(Math.min(330 * s, Hd * .46), 112, 380));
    out.news = R(ox + Wd - p - rw, oy + p, rw, newsH);
    const ww = Math.round(clamp(214 * s, 150, 262)), wh = Math.round(clamp(78 * s, 54, 96));
    out.widget = R(ox + Wd - p - ww, out.news.y + newsH + g * 2, ww, wh);
    // left column: as tall as the room between the card and the bottom-left stack allows
    const navY = out.card.y + cardH + Math.round(g * 1.4), pk = 1.42, maxB = clamp(50 * s, 30, 62);
    const fit = lim => (lim - navY - 7 * g) / (7 + pk);
    let lim = out.chip.y - g, b = fit(lim);
    if (b < 26) { out.chipRight = true; lim = (out.hide.plate ? out.own.y : out.plate.y) - g; b = fit(lim); }
    if (b < 24) { out.hide.plate = true; lim = out.own.y - g; b = fit(lim); }
    if (b < 22) { g = 3; b = fit(lim); }
    // the bar is in the way of the column only on a narrow screen: then stop above it too
    if (out.bar.x < ox + p + cardW + g) { lim = Math.min(lim, out.bar.y - g); b = fit(lim); }
    b = clamp(b, 18, maxB);
    nav(ox + p, navY, cardW, b, g, pk);
    if (out.chipRight) out.chip = R(ox + Wd - p - chipW, out.widget.y + wh + g, chipW, chipH);
    // keep the right column above the bar when they share x
    const colBottom = (out.chipRight ? out.chip.y + chipH : out.widget.y + wh);
    if (out.bar.x + out.bar.w > out.news.x && colBottom > out.bar.y - g) {
      const cut = colBottom - (out.bar.y - g); out.news.h = Math.max(90, out.news.h - cut); out.widget.y -= cut; if (out.chipRight) out.chip.y -= cut;
    }
    out.logChip = null;
    if (out.hide.plate) out.plate = null;
  } else {
    const s = clamp(Math.min(Wd / 430, Hd / 900), .7, 1.35); out.s = +s.toFixed(3);
    const p = Math.round(clamp(10 * s, 8, 14)), g = Math.round(clamp(6 * s, 4, 9));
    const cardH = Math.round(clamp(66 * s, 54, 88));
    out.card = R(ox + p, oy + p, Wd - 2 * p, cardH);
    const row2 = out.card.y + cardH + g;
    const rw = Math.round(Math.min(Wd * .4, 180 * s)), lch = Math.round(clamp(30 * s, 26, 38));
    out.logChip = R(ox + Wd - p - rw, row2, rw, lch);
    const wh = Math.round(clamp(70 * s, 56, 92));
    out.widget = R(ox + Wd - p - rw, row2 + lch + g, rw, wh);
    const chipH = Math.round(clamp(24 * s, 20, 30));
    out.chip = R(ox + Wd - p - rw, out.widget.y + wh + g, rw, chipH); out.chipRight = true;
    out.news = null;
    const own = Math.round(clamp(32 * s, 28, 40)), barH = Math.round(clamp(38 * s, 30, 46)), plateH = Math.round(clamp(38 * s, 30, 48));
    out.own = R(ox + p, oy + Hd - p - own, own, own);
    const barW = Math.round(Math.min(Wd - 2 * p - 2 * (own + g), 360 * s));
    out.bar = R(ox + (Wd - barW) / 2, oy + Hd - p - barH, barW, barH);
    const plateW = Math.round(Math.min(Wd - 2 * p, 300 * s));
    out.plate = R(ox + (Wd - plateW) / 2, out.bar.y - g - plateH, plateW, plateH);
    const nw = Math.round(Math.min(Wd * .44, 200 * s)), pk = 1.32;
    let lim = out.plate.y - g;
    const hov = (ox + p + nw > sr.x) && (ox + p < sr.x + sr.w);
    if (hov) lim = Math.min(lim, sr.y - g);
    let b = (lim - row2 - 7 * g) / (7 + pk);
    b = clamp(b, 20, clamp(44 * s, 32, 54));
    nav(ox + p, row2, nw, b, g, pk);
  }
  return out;
}
export const rectList = L => { const r = []; for (const k of ["card", "nav", "news", "widget", "chip", "plate", "bar", "own", "logChip"]) if (L[k]) r.push([k, L[k]]); return r; };
export const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/* ------------------------------------------------------------------ build */
export const S = { started: false, timers: [], listeners: [], mo: null, ins: null, last: null };
function insets() {
  if (S.ins) return S.ins;
  const z = { l: 0, r: 0, t: 0, b: 0 };
  try {
    const d = doc(); if (!d.body || typeof W.getComputedStyle !== "function") return z;
    const pr = el("div", { style: "position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)" });
    d.body.append(pr); const c = W.getComputedStyle(pr);
    z.t = parseFloat(c.paddingTop) || 0; z.r = parseFloat(c.paddingRight) || 0; z.b = parseFloat(c.paddingBottom) || 0; z.l = parseFloat(c.paddingLeft) || 0; pr.remove();
  } catch (e) {}
  return (S.ins = z);
}
function ensureCss() {
  const d = doc(); if (!d || d.getElementById("m3Css")) return;
  const l = d.createElement("link"); l.id = "m3Css"; l.setAttribute("rel", "stylesheet"); l.setAttribute("href", CSS_HREF); (d.head || d.body).appendChild(l);
}
function storyClick() {
  uiSfx();
  const L = SLL();
  if (storyLive()) {
    const St = W.SLStory;
    try { if (St && St.open && (!St.available || St.available())) { St.open(); return "open"; } } catch (e) {}
    try { if (!St && W.__slStoryLoad) W.__slStoryLoad(); } catch (e) {}
  }
  if (L && L.openPicker) { L.openPicker("story"); return "picker"; }
  return "none";
}
export function openShop() {
  uiSfx();
  const m = q("#mainMenu"), clans = q("#btnClans", m);
  if (!clans) return false;
  clans.click();
  let n = 0;
  const t = setInterval(() => {
    const pk = q("#menuPeek"); const tab = pk && q('[data-pk="inventory"]', pk);
    if (tab) {
      clearInterval(t);
      if (!tab.classList.contains("primary")) tab.click();
      const pk2 = q("#menuPeek");
      if (pk2 && !q(".m3ShopNote", pk2)) before(pk2, el("p", { class: "m3ShopNote", role: "note", text: TEXT.shopNote }), firstChild(pk2));
    } else if (++n > 60) clearInterval(t);
  }, 40);
  S.timers.push(t);
  return true;
}
function decorateStory(m) {
  const live = storyLive();
  const b = q("#btnStory", m), w = q("#m3Story", m);
  if (b && b.getAttribute("data-live") !== String(live)) {
    b.setAttribute("data-live", String(live)); b.classList.toggle("locked", !live);
    b.setAttribute("aria-label", live ? "Story Mode, out now" : "Story Mode, coming soon");
    const ic = q(".m3I", b); if (ic) ic.innerHTML = live ? SVG.book : SVG.lock;
    const bd = q(".m3Soon", b); if (bd) bd.textContent = live ? "" : TEXT.soon; if (bd) bd.classList.toggle("off", live);
  }
  if (w && w.getAttribute("data-live") !== String(live)) {
    w.setAttribute("data-live", String(live)); w.classList.toggle("live", live);
    const l = q(".m3WLine", w); if (l) l.textContent = live ? TEXT.out : TEXT.drops;
    w.setAttribute("aria-label", live ? "Story Mode, out now" : "Story Mode, " + TEXT.drops);
  }
  const c = doc().getElementById && doc().getElementById("slStoryCard");
  if (c && c.parentNode === m && c.getAttribute("data-m3") !== "1") { c.setAttribute("data-m3", "1"); c.setAttribute("hidden", ""); c.setAttribute("aria-hidden", "true"); setStyle(c, { display: "none" }); }
}
function decorateWorld(m) {
  const w = q("#btnWorld", m); if (!w) return;
  const want = bleachOpen(); const has = q(".m3New", w);
  if (want && !has) w.append(el("span", { class: "m3New" }, el("i", { "aria-hidden": "true" }), TEXT.isNew));
  if (!want && has) has.remove();
}
export function apply(m) {
  m = m || q("#mainMenu");
  if (!eligible(m)) return false;
  if (m.__m3) { decorateStory(m); decorateWorld(m); return true; }
  ensureCss();
  m.__m3 = 1; m.classList.add("m3");
  try { doc().body.classList.add("m3On"); } catch (e) {}
  const nav = q(".mm3Nav", m), card = q(".mm3Card", m), bar = q(".mm3Bar", m), foot = q(".mm3Foot", m);
  const get = id => q("#" + id, m);
  // ---- left column
  if (nav) {
    const story = el("button", { class: "mm3B story locked", id: "btnStory", type: "button", "data-live": "", onclick: storyClick }, icon("lock"), el("span", { class: "mm3L", text: TEXT.story }), el("span", { class: "m3Soon", text: TEXT.soon }));
    const shop = el("button", { class: "mm3B shop", id: "btnShop", type: "button", title: "Shop (Tetsu's Ninja Supply)", onclick: openShop }, icon("shop"), el("span", { class: "mm3L", text: TEXT.shop }), el("small", { class: "mm3Cont", text: TEXT.shopSub }));
    const catRow = q(".mm3CatRow", nav);
    const order = [get("btnPlay"), story, get("btnWorld"), shop, get("btnClans"), get("btnSpin"), catRow, get("btnStore")].filter(Boolean);
    for (const x of order) nav.append(x);
    // anything else game.js put in the column (none today) stays, after STORE
    nav.addEventListener("keydown", navKeys);
  }
  // ---- player card: SLOT + New
  if (card) {
    const box = el("div", { class: "m3CardBtns" });
    const slot = get("btnSlots2"), create = get("btnCreate");
    if (slot) { slot.classList.add("m3Mini"); slot.setAttribute("title", "Save slots"); box.append(slot); }
    if (create) { create.className = "mm3S m3Mini m3NewBtn"; create.setAttribute("title", "Create a new character"); box.append(create); }
    card.append(box);
  }
  // ---- bottom bar: Cloud, Settings, News, Credits
  if (bar) {
    const news = el("button", { class: "mm3S", id: "btnNews", type: "button", title: "Full update log", onclick: () => { const l = get("btnLog"); l ? l.click() : null; } }, icon("news"), " " + TEXT.news);
    for (const x of [get("btnCloud"), get("btnSettings3"), news, get("btnCredits")].filter(Boolean)) bar.append(x);
  }
  // ---- news card: chevron on Read more
  const more = get("btnLog"); if (more && !q(".m3Chev", more)) more.append(el("i", { class: "m3Chev", "aria-hidden": "true", text: "›" }));
  // ---- story widget (right)
  const wdg = el("div", { class: "m3W", id: "m3Story", role: "button", tabindex: "0", "data-live": "", "aria-label": "Story Mode" },
    el("span", { class: "m3WEm", html: SVG.emblem }),
    el("span", { class: "m3WTx" }, el("b", { text: TEXT.story }), el("span", { class: "m3WLine", text: TEXT.drops }),
      el("button", { class: "m3WPeek", id: "m3StoryPeek", type: "button", text: TEXT.peek, onclick: e => { e && e.stopPropagation && e.stopPropagation(); uiSfx(); const L = SLL(); L && L.playTeaser && L.playTeaser("button"); } })));
  wdg.addEventListener("click", e => { const t = e && e.target; if (t && t.closest && t.closest("#m3StoryPeek")) return; storyClick(); });
  wdg.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target === wdg) { e.preventDefault && e.preventDefault(); storyClick(); } });
  m.append(wdg);
  // ---- brand plate
  if (foot) {
    foot.classList.add("m3Plate");
    const head = el("div", { class: "m3PlateT" }, el("b", { text: TEXT.plateT }), el("small", { text: TEXT.plateS }));
    before(foot, head, firstChild(foot));
  }
  // ---- decoration
  m.append(el("div", { class: "m3Deco", "aria-hidden": "true" }, el("i", { class: "m3Sw tl", html: SVG.swoosh }), el("i", { class: "m3Sw br", html: SVG.swoosh }), el("i", { class: "m3Star s1", html: SVG.star }), el("i", { class: "m3Star s2", html: SVG.star })));
  decorateStory(m); decorateWorld(m);
  place(m);
  return true;
}
function navKeys(e) {
  if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
  const nav = e.currentTarget; const bs = [...nav.querySelectorAll("button")]; const i = bs.indexOf(doc().activeElement);
  if (i < 0) return;
  const n = bs.length; bs[(i + (e.key === "ArrowDown" ? 1 : n - 1)) % n].focus();
  e.preventDefault && e.preventDefault();
}
const px = v => v + "px";
export function place(m) {
  m = m || q("#mainMenu"); if (!m || !m.__m3) return null;
  const L = layout(W.innerWidth || 1280, W.innerHeight || 720, insets());
  S.last = L;
  m.setAttribute("data-m3", L.portrait ? "portrait" : "landscape");
  m.classList.toggle("m3Tight", L.s < .72);
  m.classList.toggle("m3Tiny", L.s < .56);
  setStyle(m, { "--m3s": L.s, "--m3b": px(L.b), "--m3p": px(L.p), "--m3g": px(L.gap) });
  const box = (e, r) => { if (!e) return; if (!r) { setStyle(e, { display: "none" }); return; } setStyle(e, { display: null, position: "absolute", left: px(r.x), top: px(r.y), right: "auto", bottom: "auto", width: px(r.w), height: px(r.h), "min-width": "0", "max-width": "none", transform: "none", margin: "0" }); };
  box(q(".mm3Card", m), L.card); box(q(".mm3Nav", m), L.nav); box(q(".mm3News", m), L.news);
  box(q("#m3Story", m), L.widget); box(q("#mpStatus", m), L.chip); box(q(".mm3Foot", m), L.plate);
  box(q(".mm3Bar", m), L.bar); box(q("#btnOwner", m), L.own); box(q("#btnLogChip", m), L.logChip);
  return L;
}

/* ------------------------------------------------------------------ start */
function tick() { try { const m = q("#mainMenu"); if (m) apply(m); } catch (e) {} }
export function start() {
  if (S.started) return api; S.started = true;
  const add = (t, ev, fn) => { try { t.addEventListener(ev, fn); S.listeners.push([t, ev, fn]); } catch (e) {} };
  add(W, "resize", () => { S.ins = null; place(); });
  add(W, "orientationchange", () => { S.ins = null; setTimeout(() => place(), 120); });
  S.timers.push(setInterval(tick, 500));
  try { const ui = doc().getElementById && doc().getElementById("ui"); if (ui && typeof W.MutationObserver === "function") { const mo = new W.MutationObserver(tick); mo.observe(ui, { childList: true }); S.mo = mo; } } catch (e) {}
  tick();
  return api;
}
export function stopAll() { try { S.mo && S.mo.disconnect(); } catch (e) {} S.mo = null; S.timers.forEach(t => { clearInterval(t); clearTimeout(t); }); S.timers = []; S.listeners.forEach(([t, e, f]) => { try { t.removeEventListener(e, f); } catch (x) {} }); S.listeners = []; S.started = false; S.ins = null; }
export const api = { VERSION, start, stop: stopAll, apply, place, layout, stageRect, rectList, overlap, openShop, storyLive, bleachOpen, inBleach, S, TEXT };
W.SLMenu3 = api;
if (W.__slMenu3Auto !== false && (W.document || globalThis.document)) start();
