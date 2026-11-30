/* menu2.js (up85) - Shinobi Legacy: Remastered, main menu polish on top of up65's menu3 layout.
   An upgrade, not a rebuild: it never creates, removes, renames or reorders a menu button, and never replaces a click
   handler. menu3.js (up65) keeps the layout (positions from its layout()); this module only adds:
   - feel: press feedback (ripple), hover sheen, PLAY breathing sheen, tap-delay removal, readable minimum font sizes,
     line icons in place of the 4 emoji icons (WORLD, EYE / MARK CATALOG, STORE) and the Settings / Credits glyphs;
   - character showcase: soft contact shadow + moonlit back glow (CSS), a cool rim light and a slow sway on the menu's
     own preview stage (its own small scene, never the game world), a fade-in when the stage canvas appears;
   - background: cheap atmosphere over the existing painted village (fog bands, moonlight breathing, depth vignette,
     drifting chakra motes on a 2D canvas). Phones / Low quality: fewer motes at 30 fps; reduced motion: no movement;
   - load sequence: the interface fades in (staggered) once the loading screen is gone; panels open with a short fade;
   - Update Log: readable spacing, Read More + Redeem Code side by side, fix / new markers, scroll fade;
   - Players Online: polite live region + a short pulse when the count changes; SLMenu.setOnline(n) for other code;
   - phones: the Redeem Code chip (codes.js) gets its own spot under Players Online instead of covering the Story panel;
     the Story panel keeps its Sneak Peek button on small landscape phones;
   - six-slot prep: window.SLMenu.slots() / openSlots() / openCreate() / registerSlotScreen() (read-only, no save change).
   Skipped entirely when menu3 is not on (classic menu style, Soul Society title, __slMenu3 === false) or __slMenu2 === false. */
export const VERSION = "sl85.1";
const W = typeof window !== "undefined" ? window : globalThis;
const doc = () => W.document || globalThis.document;
const q = (s, r) => { try { return (r || doc()).querySelector(s); } catch (e) { return null; } };
const CSS_HREF = "menu2.css?v=up85";
const M3 = () => W.SLMenu3 || null;

/* ------------------------------------------------------------------ the menu as Ricky's brief lists it */
export const NAV_ORDER = ["btnPlay", "btnStory", "btnWorld", "btnShop", "btnClans", "btnSpin", "btnEyeCat", "btnMarkCat", "btnStore"];
export const CARD_BTNS = ["btnSlots2", "btnCreate"];
export const QUICK = ["btnSettings3", "btnNews", "btnCredits"];

const SVG = {
  globe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3.2"/><circle cx="12" cy="12" r=".9" fill="currentColor"/></svg>',
  seal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M8.5 8.5h7M12 8.5v7M8.5 12h7M9 15.5h6"/></svg>',
  coin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="12" rx="8.5" ry="8.5"/><ellipse cx="12" cy="12" rx="5.2" ry="5.2"/><rect x="10.3" y="10.3" width="3.4" height="3.4"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.1"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/><circle cx="12" cy="12" r="6.6"/></svg>',
  star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6-4.5-4.2 6.1-.7z"/></svg>'
};
const ICONS = { btnWorld: "globe", btnEyeCat: "eye", btnMarkCat: "seal", btnStore: "coin" };
const BAR_ICONS = { btnSettings3: ["gear", "Settings"], btnCredits: ["star", "Credits"] };

/* ------------------------------------------------------------------ helpers */
function el(tag, attrs, ...kids) {
  const e = doc().createElement(tag);
  for (const k in attrs || {}) { const v = attrs[k]; if (v == null || v === false) continue; if (k === "class") e.className = v; else if (k === "text") e.textContent = v; else if (k === "html") e.innerHTML = v; else e.setAttribute(k, v === true ? "" : String(v)); }
  for (const c of kids) if (c != null && c !== false) e.append(c);
  return e;
}
function setStyle(e, props) {
  if (!e || !e.style) return; const st = e.style;
  for (const k in props) { const v = props[k]; if (typeof st.setProperty === "function") { if (v == null) st.removeProperty(k); else st.setProperty(k, String(v), "important"); } else st[k] = v == null ? "" : String(v); }
}
const mm = qs => { try { return !!(W.matchMedia && W.matchMedia(qs).matches); } catch (e) { return false; } };
const lastNode = n => n && (n.lastChild || (n.children && n.children[n.children.length - 1])) || null;
const px = v => Math.round(v) + "px";

/* ------------------------------------------------------------------ quality tier: high | low | still */
export function tier() {
  if (W.__slMenu2Tier) return W.__slMenu2Tier;
  if (mm("(prefers-reduced-motion: reduce)")) return "still";
  let qset = "";
  try { const s = W.SL && W.SL.settings; qset = (s && s.quality) || ""; } catch (e) {}
  if (!qset) { try { const s = JSON.parse(W.localStorage.getItem("shinobi_legacy_settings_v1") || "null"); qset = (s && s.quality) || ""; } catch (e) {} }
  if (qset === "low") return "low";
  if (qset === "high" || qset === "medium") return "high";
  const nav = W.navigator || {};
  if (mm("(pointer: coarse)") || (nav.connection && nav.connection.saveData) || (nav.deviceMemory && nav.deviceMemory <= 4) || Math.min(W.innerWidth || 1280, W.innerHeight || 720) < 520) return "low";
  return "high";
}

/* ------------------------------------------------------------------ extra layout (pure): menu3's layout + up85's rects */
export function layout2(vw, vh, ins) {
  const A = M3(); if (!A || !A.layout) return null;
  const L = A.layout(vw, vh, ins);
  const st = L.stage, out = { base: L, portrait: L.portrait, rc: null };
  // contact shadow under the feet and a soft moonlit glow behind the character (paint only, no clicks)
  out.shadow = { x: Math.round(st.x + st.w / 2 - st.w * .95), y: Math.round(st.y + st.h - st.w * .16), w: Math.round(st.w * 1.9), h: Math.round(st.w * .34) };
  out.glow = { x: Math.round(st.x + st.w / 2 - st.h * .5), y: Math.round(st.y - st.h * .12), w: Math.round(st.h), h: Math.round(st.h * 1.05) };
  // portrait phones: codes.js shows its Redeem chip there (the Update Log card is hidden); give it its own row under
  // Players Online in the right column instead of letting it land on the Story panel
  if (L.portrait && L.logChip && L.chip) out.rc = { x: L.chip.x, y: L.chip.y + L.chip.h + Math.max(4, L.gap), w: L.chip.w, h: L.logChip.h };
  return out;
}
export const rectList2 = L2 => { const A = M3(); const r = A ? A.rectList(L2.base) : []; if (L2.rc) r.push(["rc", L2.rc]); return r; };

/* ------------------------------------------------------------------ state */
export const S = { started: false, timers: [], listeners: [], mo: null, introDone: false, waitT: 0, tier: "high", fx: null, last: null, onlineText: "", slotScreen: null, createScreen: null, frames: 0 };
const later = (fn, ms) => { const t = setTimeout(fn, ms); S.timers.push(t); return t; };

function ensureCss() {
  const d = doc(); if (!d || (d.getElementById && d.getElementById("m85Css"))) return;
  const l = d.createElement("link"); l.id = "m85Css"; l.setAttribute("rel", "stylesheet"); l.setAttribute("href", CSS_HREF); (d.head || d.body).appendChild(l);
}
const eligible = m => !!m && !!m.__m3 && m.classList.contains("m3") && W.__slMenu2 !== false && !(M3() && M3().inBleach && M3().inBleach(m));

/* ------------------------------------------------------------------ feel: press feedback, icons */
function press(e) {
  const b = e && e.currentTarget; if (!b || !b.classList) return;
  try { if (b.getBoundingClientRect && e.clientX != null) { const r = b.getBoundingClientRect(); setStyle(b, { "--m85x": px(e.clientX - r.left), "--m85y": px(e.clientY - r.top) }); } } catch (x) {}
  b.classList.remove("m85Press"); void b.offsetWidth; b.classList.add("m85Press");
  clearTimeout(b.__m85t); b.__m85t = setTimeout(() => b.classList.remove("m85Press"), 420);
}
function keyPress(e) { if (e && (e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) press(e); }
/* soft: no ripple layer (codes.js draws its "new" dot with ::after on the Redeem buttons) */
function bindPress(b, soft) {
  if (!b || b.__m85b) return; b.__m85b = 1;
  b.addEventListener("pointerdown", press); b.addEventListener("keydown", keyPress);
  b.classList.add(soft ? "m85Soft" : "m85Btn");
}
function icons(m) {
  if (W.__slMenu2Icons === false) return;
  for (const id in ICONS) {
    const b = q("#" + id, m), i = b && q(".mm2I", b);
    if (i && !i.__m85) { i.__m85 = 1; i.setAttribute("data-glyph", i.textContent || ""); i.innerHTML = SVG[ICONS[id]]; i.classList.add("m85Ic"); }
  }
  for (const id in BAR_ICONS) {
    const b = q("#" + id, m); if (!b || b.__m85i) continue;
    const [ic, label] = BAR_ICONS[id];
    if (!new RegExp(label).test(b.textContent || "")) continue;
    b.__m85i = 1; b.textContent = "";
    b.append(el("i", { class: "mm2I m3I m85Ic", "aria-hidden": "true", html: SVG[ic] }), " " + label);
  }
}

/* ------------------------------------------------------------------ Update Log */
const FIX = /\b(fix|fixed|fixes|bug|bugs|crash|repaired)\b/i;
function logPanel(m) {
  const news = q("#mmNews", m); if (!news) return;
  const more = q("#btnLog", news);
  if (more && more.parentNode === news) { const foot = el("div", { class: "m85LogFoot" }); news.insertBefore ? news.insertBefore(foot, more) : news.append(foot); foot.append(more); }
  const foot = q(".m85LogFoot", news), rc = q("#rcBtn", news);
  if (foot && rc && rc.parentNode !== foot) foot.append(rc);
  const list = q("#mmNewsList", news);
  if (list) {
    for (const li of list.children || []) {
      if (!li || li.nodeType !== 1 || li.__m85) continue;
      li.__m85 = 1; const fix = FIX.test(li.textContent || ""); li.classList.add(fix ? "m85Fix" : "m85New"); li.setAttribute("title", li.textContent || "");
    }
    try { list.classList.toggle("m85Scroll", (list.scrollHeight || 0) > (list.clientHeight || 0) + 2); } catch (e) {}
  }
  bindPress(more); bindPress(rc, true);
}

/* ------------------------------------------------------------------ Players Online */
function online(m) {
  const c = q("#mpStatus", m); if (!c) return;
  if (!c.__m85) { c.__m85 = 1; c.setAttribute("role", "status"); c.setAttribute("aria-live", "polite"); }
  const t = c.textContent || "";
  if (t !== S.onlineText) {
    const first = !S.onlineText; S.onlineText = t;
    const n = /Players Online:\s*(\d+)/.exec(t); c.setAttribute("data-online", n ? n[1] : "");
    if (!first) { c.classList.add("m85Tick"); later(() => c.classList.remove("m85Tick"), 800); }
  }
}
/* other code (or a future server push) can update the chip the same way game.js does every 20 s */
export function setOnline(n) {
  const c = q("#mpStatus"); if (!c) return false;
  const t = lastNode(c); if (!t) return false;
  if (n == null || !isFinite(n)) { c.className = "mmChip mm3On"; t.textContent = "Server offline"; }
  else { c.className = "mmChip mm3On on"; t.textContent = "Players Online: " + Math.max(0, Math.floor(n)); }
  const m = q("#mainMenu"); m && online(m);
  return true;
}

/* ------------------------------------------------------------------ atmosphere + character showcase */
function atmosphere(m) {
  if (q(".m85Atmo", m)) return;
  const a = el("div", { class: "m85Atmo", "aria-hidden": "true" },
    el("i", { class: "m85Light" }), el("i", { class: "m85Fog f1" }), el("i", { class: "m85Fog f2" }), el("i", { class: "m85Vig" }),
    el("i", { class: "m85Glow" }), el("i", { class: "m85Shadow" }));
  const first = m.children ? (m.firstElementChild || m.children[0]) : null;
  if (first && m.insertBefore) m.insertBefore(a, first); else m.append(a);
  if (S.tier !== "still") fxCanvas(m, a);
}
function sprite() {
  try {
    const c = doc().createElement("canvas"); c.width = c.height = 32; const x = c.getContext("2d");
    if (!x || typeof x.createRadialGradient !== "function") return null;
    const g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, "rgba(235,247,255,1)"); g.addColorStop(.25, "rgba(150,210,255,.75)"); g.addColorStop(1, "rgba(70,150,255,0)");
    x.fillStyle = g; x.fillRect(0, 0, 32, 32); return c;
  } catch (e) { return null; }
}
function fxCanvas(m, a) {
  const cv = el("canvas", { class: "m85Fx" }); a.append(cv);
  let ctx = null; try { ctx = cv.getContext("2d"); } catch (e) {}
  const low = S.tier === "low", N = low ? 14 : 34, R = Math.random;
  const parts = Array.from({ length: N }, () => ({ x: R(), y: .25 + R() * .8, v: .006 + R() * .014, s: (low ? 1.6 : 1.2) + R() * 2.2, ph: R() * 6.28, tw: .6 + R() * 1.4, a: .25 + R() * .45, d: .004 + R() * .01 }));
  const F = S.fx = { m, cv, ctx, img: sprite(), parts, low, w: 0, h: 0, dpr: 1, last: 0, raf: 0 };
  F.raf = raf(t => loop(F, t));
}
const raf = f => (W.requestAnimationFrame ? W.requestAnimationFrame(f) : setTimeout(() => f(Date.now()), 33));
function size(F) {
  const dpr = Math.min(W.devicePixelRatio || 1, F.low ? 1 : 1.5), w = Math.round((W.innerWidth || 1280) * dpr), h = Math.round((W.innerHeight || 720) * dpr);
  if (w !== F.w || h !== F.h) { F.cv.width = F.w = w; F.cv.height = F.h = h; F.dpr = dpr; }
}
/* one loop per menu: it ends when its menu is gone (game.js rebuilds the menu after a panel closes) or replaced */
function loop(F, t) {
  const m = F.m;
  if (!m.isConnected || !S.started || S.fx !== F) { if (S.fx === F) S.fx = null; return; }
  F.raf = raf(t2 => loop(F, t2));
  const d = doc();
  if ((d && d.hidden) || (W.SL && W.SL.playing) || !m.classList.contains("show")) return;
  if (F.low && t - F.last < 32) return;
  const dt = Math.min(.05, F.last ? (t - F.last) / 1000 : .016); F.last = t; S.frames++;
  stageTick(m, t / 1000, dt);
  const x = F.ctx; if (!x || !F.img || typeof x.drawImage !== "function") return;
  size(F);
  x.clearRect(0, 0, F.w, F.h); x.globalCompositeOperation = "lighter";
  const ts = t / 1000;
  for (const p of F.parts) {
    p.y -= p.v * dt; p.x += Math.sin(ts * .4 + p.ph) * p.d * dt;
    if (p.y < -.03) { p.y = 1.03; p.x = Math.random(); }
    const al = p.a * (.55 + .45 * Math.sin(ts * p.tw + p.ph)), s = p.s * F.dpr * 2;
    x.globalAlpha = Math.max(0, al); x.drawImage(F.img, p.x * F.w - s, p.y * F.h - s, s * 2, s * 2);
  }
  x.globalAlpha = 1; x.globalCompositeOperation = "source-over";
}
/* the menu's own character preview (game.js OT(): its own renderer + small scene, exposed as #mainMenu.__stage).
   Only that scene is touched: a cool rim light that fades in, and a slow sway of the model around its own pose. */
export function enhanceStage(m) {
  const st = m && m.__stage; if (!st || st.__m85) return st ? st.__m85 : null;
  const info = { rim: null, base: 0, sway: S.tier !== "still" };
  st.__m85 = info;
  try {
    const root = st.model && st.model.root, scene = root && root.parent;
    if (!root || !scene) return info;
    info.root = root; info.base = root.rotation ? root.rotation.y : 0;
    if (S.tier === "high") {
      const key = (scene.children || []).find(o => o && o.isDirectionalLight);
      if (key && typeof key.constructor === "function") {
        const rim = new key.constructor(0x7cc8ff, 0);
        if (rim.position && rim.position.set) rim.position.set(-2.6, 2.9, -2.8);
        rim.name = "m85Rim"; scene.add(rim); info.rim = rim; info.rimTo = 1.15;
      }
    }
  } catch (e) {}
  return info;
}
function stageTick(m, ts, dt) {
  const info = enhanceStage(m); if (!info) return;
  if (info.rim && info.rim.intensity < info.rimTo) info.rim.intensity = Math.min(info.rimTo, info.rim.intensity + dt * .9);
  if (info.sway && info.root && info.root.rotation) info.root.rotation.y = info.base + Math.sin(ts * .32) * .05;
}

/* ------------------------------------------------------------------ load sequence */
function intro(m) {
  if (S.introDone) return;
  const d = doc();
  if (d.getElementById && d.getElementById("loading")) {
    m.classList.add("m85Wait");
    if (!S.waitT) {
      const t0 = Date.now();
      S.waitT = setInterval(() => { if (!d.getElementById("loading") || Date.now() - t0 > 25000) { clearInterval(S.waitT); S.waitT = 0; reveal(q("#mainMenu")); } }, 150);
      S.timers.push(S.waitT);
    }
    return;
  }
  reveal(m);
}
function reveal(m) {
  S.introDone = true;
  if (!m || !m.classList) return;
  m.classList.remove("m85Wait");
  if (S.tier === "still") return;
  m.classList.add("m85Intro"); later(() => m.classList.remove("m85Intro"), 1800);
}

/* ------------------------------------------------------------------ six-slot prep (read-only) */
export const SLOTS = { key: "shinobi_legacy_save_v1", current: "shinobi_legacy_slot", count: 5, target: 6, free: 3 };
const RANKS = [["Academy Student", 1], ["Genin", 3], ["Chunin", 6], ["Jonin", 10], ["Special Jonin", 14], ["ANBU", 18], ["Kage-level", 25]];
export const slotKey = i => i === 0 ? SLOTS.key : SLOTS.key + "_s" + (i + 1);
export const slotCount = () => { const n = parseInt(W.SL_SLOT_COUNT, 10); return n >= 1 && n <= 12 ? n : SLOTS.count; };
function readSave(k) {
  const ls = W.localStorage; if (!ls) return null;
  for (const key of [k, k + "_bak"]) { try { const s = ls.getItem(key); if (!s) continue; const o = JSON.parse(s); if (o && o.version === 1 && typeof o.clan === "string" && o.clan) return o; } catch (e) {} }
  return null;
}
export function rankOf(o) {
  try { if (W.__SL2ex2 && W.__SL2ex2.on && W.__SL2ex2.on()) return W.__SL2ex2.rankName(JSON.parse(JSON.stringify(o))); } catch (e) {}
  if (o.rankOverride && RANKS.some(r => r[0] === o.rankOverride)) return o.rankOverride;
  const lv = Math.max(1, o.level || 1); let i = 0; RANKS.forEach((r, j) => { if (lv >= r[1]) i = j; });
  const passed = o.exams && typeof o.exams === "object" && isFinite(o.exams.passed) ? o.exams.passed : i;
  return RANKS[Math.max(0, Math.min(i, passed))][0];
}
const cap = s => String(s || "").replace(/[_-]+/g, " ").replace(/\b\w/g, c => c.toUpperCase());
/* every slot: { index, slot, key, empty, locked, current, name, clan, clanName, village, level, xp, xpNext, xpPct, rank,
   progress: { missions, achievements, bossKills, rebirths }, appearance, savedAt }. Never writes. */
export function slots(n) {
  n = n || slotCount();
  let cur = 0; try { cur = parseInt(W.localStorage.getItem(SLOTS.current) || "0", 10) || 0; } catch (e) {}
  const raw = []; for (let i = 0; i < n; i++) raw.push(readSave(slotKey(i)));
  const kage = raw.some(o => o && rankOf(o) === "Kage-level");
  return raw.map((o, i) => {
    const base = { index: i, slot: i + 1, key: slotKey(i), empty: !o, locked: !o && !(i < SLOTS.free || kage), current: i === cur && !!o };
    if (!o) return base;
    const lv = Math.max(1, o.level || 1), xpNext = Math.round(60 * Math.pow(lv, 1.5)), xp = Math.max(0, Math.floor(o.xp || 0));
    return { ...base, name: String(o.name || ""), clan: o.clan, clanName: cap(o.clan), village: o.village || "", level: lv, xp, xpNext, xpPct: Math.max(0, Math.min(100, xpNext ? xp / xpNext * 100 : 0)), rank: rankOf(o),
      progress: { missions: o.missions && Array.isArray(o.missions.done) ? o.missions.done.length : Array.isArray(o.done) ? o.done.length : 0, achievements: o.ach ? Object.keys(o.ach).length : 0, bossKills: Math.max(0, o.bossKills || 0), rebirths: Math.max(0, o.reb || 0) },
      appearance: o.appearance || null, savedAt: o.savedAt || 0 };
  });
}
/* SLOT: today the existing slot picker (the SLOT button's own handler). A future six-slot screen registers itself with
   registerSlotScreen(fn); then SLOT opens it with { slots, current } instead. Same for NEW and registerCreateScreen. */
export function openSlots() { const f = S.slotScreen; if (f) { f({ slots: slots(), api }); return "screen"; } const b = q("#btnSlots2"); if (b) { b.click(); return "picker"; } return "none"; }
export function openCreate() { const f = S.createScreen; if (f) { f({ slots: slots(), api }); return "screen"; } const b = q("#btnCreate"); if (b) { b.click(); return "picker"; } return "none"; }
export function registerSlotScreen(fn) { S.slotScreen = typeof fn === "function" ? fn : null; return !!S.slotScreen; }
export function registerCreateScreen(fn) { S.createScreen = typeof fn === "function" ? fn : null; return !!S.createScreen; }
/* one capture listener on the menu (runs before the button's own handler); it acts only while a screen is registered,
   otherwise the SLOT / NEW handlers run exactly as before */
function hookCard(m) {
  if (m.__m85h) return; m.__m85h = 1;
  m.addEventListener("click", e => {
    const t = e && e.target, b = t && t.closest && t.closest("#btnSlots2, #btnCreate"); if (!b) return;
    const f = S[b.id === "btnSlots2" ? "slotScreen" : "createScreen"]; if (!f) return;
    e.stopImmediatePropagation && e.stopImmediatePropagation(); e.stopPropagation && e.stopPropagation(); e.preventDefault && e.preventDefault();
    f({ slots: slots(), api });
  }, true);
}

/* ------------------------------------------------------------------ apply / place */
export function apply(m) {
  m = m || q("#mainMenu");
  if (!eligible(m)) { menuOn(false); return false; }
  menuOn(m.classList.contains("show"));
  if (m.__m85) { refresh(m); return true; }
  ensureCss();
  m.__m85 = 1; m.classList.add("m85"); m.setAttribute("data-m85q", S.tier);
  for (const id of NAV_ORDER.concat(CARD_BTNS, QUICK, ["btnCloud", "btnOwner", "btnLogChip", "m3Story", "m3StoryPeek"])) bindPress(q("#" + id, m));
  const play = q("#btnPlay", m); play && play.classList.add("m85Hero");
  icons(m); hookCard(m); atmosphere(m); intro(m); refresh(m); place(m);
  return true;
}
function refresh(m) { logPanel(m); online(m); icons(m); enhanceStage(m); const rc = q("#rcChip"); rc && bindPress(rc, true); }
function menuOn(on) { try { doc().body.classList.toggle("m85Menu", !!on); } catch (e) {} }
export function place(m) {
  m = m || q("#mainMenu"); if (!m || !m.__m85) return null;
  const A = M3(); const L = layout2(W.innerWidth || 1280, W.innerHeight || 720, (A && A.S && A.S.ins) || undefined);
  if (!L) return null; S.last = L;
  const box = (e, r) => e && r && setStyle(e, { left: px(r.x), top: px(r.y), width: px(r.w), height: px(r.h) });
  box(q(".m85Shadow", m), L.shadow); box(q(".m85Glow", m), L.glow);
  const b = doc().body;
  if (b && b.classList) {
    b.classList.toggle("m85Rc", !!L.rc);
    if (L.rc) setStyle(b, { "--m85rcX": px(L.rc.x), "--m85rcY": px(L.rc.y), "--m85rcW": px(L.rc.w), "--m85rcH": px(L.rc.h) });
  }
  return L;
}

/* ------------------------------------------------------------------ start / stop */
function tick() { try { const m = q("#mainMenu"); if (m) apply(m); else menuOn(false); } catch (e) {} }
export function start() {
  if (S.started) return api; S.started = true; S.tier = tier();
  const add = (t, ev, fn) => { try { t.addEventListener(ev, fn); S.listeners.push([t, ev, fn]); } catch (e) {} };
  // registered after menu3's own resize listener (this module loads after menu3.js), so it reads menu3's fresh layout
  add(W, "resize", () => later(() => place(), 0));
  add(W, "orientationchange", () => later(() => place(), 180));
  S.timers.push(setInterval(tick, 500));
  try { const ui = doc().getElementById && doc().getElementById("ui"); if (ui && typeof W.MutationObserver === "function") { const mo = new W.MutationObserver(tick); mo.observe(ui, { childList: true }); S.mo = mo; } } catch (e) {}
  tick();
  return api;
}
export function stopAll() {
  try { S.mo && S.mo.disconnect(); } catch (e) {} S.mo = null;
  S.timers.forEach(t => { clearInterval(t); clearTimeout(t); }); S.timers = []; S.waitT = 0;
  S.listeners.forEach(([t, e, f]) => { try { t.removeEventListener(e, f); } catch (x) {} }); S.listeners = [];
  try { S.fx && W.cancelAnimationFrame && W.cancelAnimationFrame(S.fx.raf); } catch (e) {} S.fx = null;
  S.started = false;
}
export const api = { VERSION, start, stop: stopAll, apply, place, layout2, rectList2, tier, setOnline, slots, slotKey, slotCount, rankOf, openSlots, openCreate, registerSlotScreen, registerCreateScreen, enhanceStage, NAV_ORDER, QUICK, CARD_BTNS, SLOTS, S };
W.SLMenu = api;
if (W.__slMenu2Auto !== false && (W.document || globalThis.document)) start();
