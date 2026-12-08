/* layout135.js (up135) - desktop HUD layout: every in-game HUD piece gets its own spot, nothing overlaps.
   PC only: runs when the screen is at least 800 CSS px wide (1280x720 at 150% zoom is 853 px) and the game is NOT
   in touch mode (body.touchUi / body.touch). Phones and tablets keep their m175 layout untouched.
   Only position changes: top/left/right/bottom, margin 0 and, for the two bars that used to be right-anchored,
   their centring. No colour, font, border, icon or size change. One exception, reported: when the chat log
   cannot fit between the player cluster and the bottom stack, its log height is capped (it scrolls, as it already can).
   Groups (one spacing unit U = 8 px between pieces, M = 12 px from the screen edge):
     top-left     player card + bars (.hudTL), then dojutsu / summon chip / squad, top-down
     top-right    minimap + compass + info + quest tracker (.hudTR), then side trackers, party, toasts lane
     top row      utility buttons (.hudBtns: guide + help), fps / perf boxes, right-to-left left of the minimap
     top-centre   boss bar, event pill, luck pill, notes: a top-down stack under the screen edge
     bottom-centre jutsu bar 1..0, clan row (Shift 1..4), weapon-art bar, then mode bars and prompts, bottom-up
     bottom-right sword button, eye / chakra buttons, bottom-up
     bottom-left  mouse-look pill, chat above it
   The resolver measures boxes on resize, on toast / chat changes and on a slow 500 ms check (no per-frame work),
   and only writes a style when the value changes. It never sets `translate`, so safe124 keeps its own channel and,
   with nothing overlapping, its nudge stays empty. Pure plan() is exported for the up135 tests. */
export const U = 8, M = 12, GAP = 4, MIN_W = 800;
export const TL = ["#hud .hudTL"];
export const TR = ["#hud .hudTR"];
export const UTIL = ["#hud .hudBtns", "#fpsBox", "#perf127Dev"];
/*hud160{ kill switch localStorage slHud160 = "0"/"off" */const H160 = (() => { try { const v = globalThis.localStorage && globalThis.localStorage.getItem("slHud160"); return v !== "0" && v !== "off"; } catch (e) { return true; } })();
export const C160 = H160 ? ["#c155 .c155Bar", "#r156 .r156Info"] : [];/*}hud160*/
export const BC = ["#hud .jbar", ".rinbar:not(.touch)", ...C160, "#wmHud", "#mkHud", ".gkHud", "#scInd", "#sus2Moves", "#hud .prompt", "#r2Hint", "#eylTalk", "#sm2Dlg", "#sqDlg"];
export const BC_CORE = ["#hud .jbar", ".rinbar:not(.touch)", ...C160, "#wmHud", "#mkHud"];
export const BR = ["#sw117", "#uxCkBtn", "#ux98Btn", "#rnSwap", "#sqSkip"];
export const BL = ["#mouseBtn"];
export const CHAT = ".mpUi";
export const TC = ["#hud .zone", "#hud .bossbar", "#evPill", "#achPop", ".mpxDuel", "#slvHud", "#slLuckPill", "#ckSense", "#sus2Hud", "#mkTrial", ".mpxInv", "#sm2Notes", "#evBanner"];
export const TRX = ["#sm2Trk", "#eylHud", "#sqTrk.sqFixed", ".lg-track", ".mpxParty", "#toasts"];
export const TLX = ["#d2Hud", "#sm2Chip", "#sqTrk.sqLeft", ".sqHud"];
export const POP = [["#uxCkPick", "#uxCkBtn"], ["#ux98Pan", "#ux98Btn"]];
/* pieces that centre themselves (left:50% + translate(-50%)): only their top/bottom is set */
export const OWN = new Set(["#hud .jbar", ".rinbar:not(.touch)", ...C160, ".gkHud", "#scInd", "#sus2Moves", "#hud .prompt", "#r2Hint", "#eylTalk", "#sm2Dlg", "#sqDlg",
  "#hud .zone", "#achPop", "#evPill", ".mpxDuel", "#slvHud", "#hud .bossbar", "#slLuckPill", "#ckSense", "#sus2Hud", "#mkTrial", ".mpxInv", "#sm2Notes", "#evBanner"]);
/* parts that hang outside a box (the weapon-art resonance label sits 12 px under the ring, the takeover label 30 px above its view) */
export const HANG = { "#wmHud": { b: 12 } };
/* modal overlays, left exactly where m175 puts them and never moved: the NPC / story dialog box (#ui .dialog, bottom
   centre over the bars while a conversation is open) and the 30 s beast-takeover picture-in-picture (#realmTakeover,
   top-right). They open on purpose over the HUD and close by themselves, like a menu. */
export const OVERLAY = ["#ui .dialog", "#realmTakeover"];
/* pieces whose own CSS shifts them by transform:translate(-50%) for a centred spot they no longer use (the toasts
   column and, without hud2, the utility row): that shift is cleared so their right edge sits where it is placed */
export const NOTRANS = new Set(["#toasts", "#hud .hudBtns"]);
/* the toasts lane is reserved even while empty, so a new toast never lands anywhere else */
export const TOAST_RESERVE = { w: 280, h: 104 };
/*hud174{ PC: the pieces layout135 did not know get their own spot (only with the up174 HUD on) */
if (globalThis.__slHud174on) {
  TC.unshift("#era166", ".a138pill");                    /* countdown pill first, the Armory banner right under it */
  TC.push("#d147Hud", "#d158chip", ".t151Arrow");         /* world-time chip, Second Dawn objective, tracker arrow */
  for (const s of ["#era166", ".a138pill", "#d147Hud", "#d158chip", ".t151Arrow"]) OWN.add(s);   /* they centre themselves */
  TRX.unshift("#l148Hud");                                /* Legend chip under the minimap */
  TLX.push("#m149Tr");                                    /* mission tracker under the player card */
  BR.push(".a138abil", ".v140-fab");                      /* Armory ability + village buttons above the sword / eye buttons */
}
/*}hud174*/
export const ALL = [...TL, ...TR, ...UTIL, ...BC, ...BR, ...BL, CHAT, ...TC, ...TRX, ...TLX, ...POP.map(p => p[0])];
export function active(vw, touch) { return !touch && vw >= MIN_W; }
export function hit(a, b, m = GAP) { return !!(a && b && a.w > 0 && a.h > 0 && b.w > 0 && b.h > 0 && a.x < b.x + b.w + m && b.x < a.x + a.w + m && a.y < b.y + b.h + m && b.y < a.y + a.h + m); }
const inside = (c, vp) => c.x >= 0 && c.y >= 0 && c.x + c.w <= vp.w + .01 && c.y + c.h <= vp.h + .01;
function grow(r, sel) { const g = HANG[sel]; return g ? { x: r.x, y: r.y - (g.t || 0), w: r.w, h: r.h + (g.t || 0) + (g.b || 0) } : r; }
/* the centre of the screen the HUD keeps clear: middle 40 % of the width, 28 % to 62 % of the height */
export function centre(vp) { return { x: vp.w * .3, y: vp.h * .28, w: vp.w * .4, h: vp.h * .34 }; }
/* nearest free spot to r: rings of growing size around it, cost |dx|*wx + |dy|*wy (cheap directions are the ones the
   group grows in), stops as soon as no farther ring can be cheaper. Only on resize / HUD changes, never per frame. */
const STEP = 4;
function seek(r, w, placed, vp) {
  const free = c => inside(c, vp) && !placed.some(p => hit(c, p.r));
  if (free(r)) return r;
  const wx = w[0], wy = w[1], wmin = Math.min(wx, wy), lim = Math.max(vp.w, vp.h); let best = null, bc = Infinity;
  for (let d = STEP; d <= lim; d += STEP) {
    if (d * wmin > bc) break;
    for (let k = -d; k <= d; k += STEP) for (const [dx, dy] of [[k, -d], [k, d], [-d, k], [d, k]]) {
      const cost = Math.abs(dx) * wx + Math.abs(dy) * wy; if (cost >= bc) continue;
      const c = { x: r.x + dx, y: r.y + dy, w: r.w, h: r.h }; if (free(c)) { best = c; bc = cost; }
    }
  }
  return best;
}
/* direction weights per group: [sideways, vertical]; lower = preferred */
const WV = [3, 1], WH = [1, 3], WE = [1, 1];
/* vp {w,h}; B {selector: {w,h[,logH]}} for the visible, positioned pieces. Returns
   {pos: {selector: {x,y,w,h,a}}, logMax: px|null, misses: [selector]}. a = anchor (tl tr bl br bc tc). */
export function plan(vp, B) {
  const a = plan1(vp, B, false);
  if (!B[CHAT] || !a.pos[CHAT]) return a;
  const bad = a.misses.length || a.intoCentre.length;
  if (!bad) return a;
  /* small screens: the chat column is wider than the room left of the centre view, so the chat goes under the
     centre view instead, bottom-left above the mouse pill, and the bars above the jutsu bar step right of it */
  const b = plan1(vp, B, true);
  const score = r => r.misses.length * 100 + r.intoCentre.length;
  return score(b) < score(a) ? b : a;
}
function plan1(vp, B, chatLow) {
  const pos = {}, misses = [], intoCentre = []; let logMax = null;
  const placed = [{ sel: "centre", r: centre(vp) }];
  const has = s => B[s] && B[s].w > 0 && B[s].h > 0;
  const put = (sel, r, a, w) => { const g = grow(r, sel); let c = w ? seek(g, w, placed, vp) : g;
    /* no free spot outside the centre view (only on small screens with many panels open at once): take the nearest
       spot that overlaps no other HUD piece, even if it reaches into the centre view, and report it in `intoCentre` */
    if (!c && w) { c = seek(g, w, placed.slice(1), vp); if (c) intoCentre.push(sel); }
    if (!c) { misses.push(sel); c = { x: Math.max(0, Math.min(vp.w - g.w, g.x)), y: Math.max(0, Math.min(vp.h - g.h, g.y)), w: g.w, h: g.h }; }   /* last resort: stay on screen */
    const out = { x: c.x, y: c.y + ((HANG[sel] && HANG[sel].t) || 0), w: r.w, h: r.h, a }; pos[sel] = out; placed.push({ sel, r: c }); return out; };
  const chat = () => {                                                   /* chat: bottom-left column, under the player card (or under the centre view) */
    if (!has(CHAT)) return; const b = B[CHAT], x = M, w = b.w; let floor = vp.h - M, ceil = tlBot;
    for (const p of placed) { if (!(p.r.x < x + w + GAP && x < p.r.x + p.r.w + GAP)) continue;
      if (p.r.y + p.r.h / 2 > vp.h / 2) floor = Math.min(floor, p.r.y - U); else ceil = Math.max(ceil, p.r.y + p.r.h + U); }
    let h = b.h; const avail = floor - ceil;
    if (h > avail && b.logH > 0) { const cut = Math.min(Math.max(0, b.logH - (chatLow ? 24 : 48)), h - avail); logMax = Math.floor(b.logH - cut); h -= cut; }
    put(CHAT, { x, y: floor - h, w, h }, "bl", WV);
  };
  let tl = null, tr = null;
  if (has(TL[0])) tl = put(TL[0], { x: M, y: M, w: B[TL[0]].w, h: B[TL[0]].h }, "tl", WE);
  if (has(TR[0])) tr = put(TR[0], { x: vp.w - M - B[TR[0]].w, y: M, w: B[TR[0]].w, h: B[TR[0]].h }, "tr", WE);
  const trBot = (tr ? tr.y + tr.h : M - U) + U, tlBot = (tl ? tl.y + tl.h : M - U) + U;
  { const s = "#toasts", b = { w: Math.max(TOAST_RESERVE.w, (B[s] && B[s].w) || 0), h: Math.max(TOAST_RESERVE.h, (B[s] && B[s].h) || 0) };   /* toasts lane first: always under the minimap */
    if (B[s]) put(s, { x: vp.w - M - b.w, y: trBot, w: b.w, h: b.h }, "tr", WV); }
  if (chatLow) for (const s of BL) if (has(s)) { const b = B[s]; put(s, { x: M, y: vp.h - M - b.h, w: b.w, h: b.h }, "bl", WH); }
  let cur = vp.h - M;                                                    /* bottom-centre stack, bottom-up: jutsu bar, clan row, weapon arts */
  for (const s of BC_CORE) if (has(s)) { const b = B[s], hb = (HANG[s] && HANG[s].b) || 0; const p = put(s, { x: (vp.w - b.w) / 2, y: cur - b.h - hb, w: b.w, h: b.h }, "bc", WV); cur = Math.min(cur, p.y - U);
    if (chatLow && s === BC[0]) chat(); }
  if (chatLow && !has(BC[0])) chat();
  { /* then the mode bars and prompts, packed side by side in centred rows no wider than the jutsu bar */
    const rowMax = has(BC[0]) ? B[BC[0]].w : vp.w * .5, list = BC.filter(s => !BC_CORE.includes(s) && has(s)); let row = [];
    const flush = () => { if (!row.length) return; const tw = row.reduce((t, s) => t + B[s].w, 0) + U * (row.length - 1); let x = (vp.w - tw) / 2, top = cur;
      for (const s of row) { const b = B[s], hb = (HANG[s] && HANG[s].b) || 0; const p = put(s, { x, y: cur - b.h - hb, w: b.w, h: b.h }, "bc", WV); x += b.w + U; top = Math.min(top, p.y); }
      cur = top - U; row = []; };
    /* first-fit by width: widest first, each into the first row it fits, rows kept in BC order of their first piece */
    const rows = [], rw = r => r.reduce((t, k) => t + B[k].w, 0) + U * (r.length - 1);
    for (const s of [...list].sort((a, b) => B[b].w - B[a].w || list.indexOf(a) - list.indexOf(b))) {
      const r = rows.find(r => rw(r) + U + B[s].w <= rowMax); if (r) r.push(s); else rows.push([s]); }
    for (const r of rows) { row = r.sort((a, b) => list.indexOf(a) - list.indexOf(b)); flush(); } }
  cur = vp.h - M;                                                        /* bottom-right stack, bottom-up */
  for (const s of BR) if (has(s)) { const b = B[s]; const p = put(s, { x: vp.w - M - b.w, y: cur - b.h, w: b.w, h: b.h }, "br", WV); cur = Math.min(cur, p.y - U); }
  if (!chatLow) for (const s of BL) if (has(s)) { const b = B[s]; put(s, { x: M, y: vp.h - M - b.h, w: b.w, h: b.h }, "bl", WH); }
  { let y = M; const right = (tr ? tr.x : vp.w - M) - U;                /* utility column left of the minimap: guide / help row, fps and perf under it */
    for (const s of UTIL) if (has(s)) { const p = put(s, { x: right - B[s].w, y, w: B[s].w, h: B[s].h }, "tr", WV); y = Math.max(y, p.y + p.h + U); } }
  if (!chatLow) chat();
  cur = M;                                                               /* top-centre stack, top-down */
  for (const s of TC) if (has(s)) { const b = B[s]; const p = put(s, { x: (vp.w - b.w) / 2, y: cur, w: b.w, h: b.h }, "tc", WV); cur = Math.max(cur, p.y + p.h + U); }
  cur = trBot;                                                           /* right column under the minimap (after the toasts lane) */
  if (pos["#toasts"]) cur = Math.max(cur, pos["#toasts"].y + pos["#toasts"].h + U);
  for (const s of TRX) if (s !== "#toasts" && has(s)) { const b = B[s]; const p = put(s, { x: vp.w - M - b.w, y: cur, w: b.w, h: b.h }, "tr", WV); cur = Math.max(cur, p.y + p.h + U); }
  cur = tlBot;                                                           /* left column under the player card */
  for (const s of TLX) if (has(s)) { const b = B[s]; const p = put(s, { x: M, y: cur, w: b.w, h: b.h }, "tl", WV); cur = Math.max(cur, p.y + p.h + U); }
  for (const [s, by] of POP) if (has(s) && pos[by]) { const b = B[s], o = pos[by];      /* popups open to the left of their button, over the HUD */
    const x = Math.max(M, o.x - U - b.w), y = Math.max(M, Math.min(vp.h - M - b.h, o.y + o.h - b.h)); pos[s] = { x, y, w: b.w, h: b.h, a: "br" }; }
  return { pos, logMax, misses, intoCentre };
}
/* the CSS for one placement (px, in the viewport; #ui and #hud both cover the whole screen) */
export function cssFor(sel, p, vp, offCentre) {
  const px = v => Math.round(v) + "px", o = { margin: "0px" };
  const vert = p.a === "bl" || p.a === "br" || p.a === "bc" ? "bottom" : "top";
  if (vert === "top") { o.top = px(p.y); o.bottom = "auto"; } else { o.bottom = px(vp.h - p.y - p.h); o.top = "auto"; }
  if (p.a === "tl" || p.a === "bl") { o.left = px(p.x); o.right = "auto"; }
  else if (p.a === "tr" || p.a === "br") { o.right = px(vp.w - p.x - p.w); o.left = "auto"; }
  else if (!OWN.has(sel) || offCentre) { o.left = px(p.x); o.right = "auto"; o.transform = "none"; }
  if (NOTRANS.has(sel)) o.transform = "none";
  return o;
}
/* ---------------- runtime ---------------- */
const SET = "__l135p";
function el1(doc, s) { return doc.querySelector(s); }
function box(el) { if (!el) return null; const cs = getComputedStyle(el); if (cs.display === "none" || cs.visibility === "hidden" || +cs.opacity === 0) return null;
  if (cs.position !== "absolute" && cs.position !== "fixed") return null; const r = el.getBoundingClientRect(); return { r, cs }; }
function clear(el) { const k = el && el[SET]; if (!k) return; for (const p of k) el.style.removeProperty(p); el[SET] = null; }
function setp(el, o) { const k = el[SET] || (el[SET] = new Set()); for (const p in o) { if (el.style.getPropertyValue(p) !== o[p] || el.style.getPropertyPriority(p) !== "important") el.style.setProperty(p, o[p], "important"); k.add(p); }
  for (const p of [...k]) if (!(p in o)) { el.style.removeProperty(p); k.delete(p); } }
let LOG = null;
export function layoutUi(doc) {
  doc = doc || document; const vp = { w: innerWidth, h: innerHeight }, body = doc.body;
  const touch = !body || body.classList.contains("touchUi") || body.classList.contains("touch");
  const els = {}; for (const s of ALL) els[s] = el1(doc, s);
  if (!active(vp.w, touch)) { for (const s of ALL) clear(els[s]); if (LOG) { LOG.style.removeProperty("max-height"); LOG = null; } return null; }
  const B = {}; const meas = {};
  for (const s of ALL) { const el = els[s]; if (!el) continue; const m = s === "#toasts" ? (getComputedStyle(el).display === "none" ? null : { r: el.getBoundingClientRect(), cs: getComputedStyle(el) }) : box(el);
    if (!m) { clear(el); continue; } meas[s] = m; B[s] = { w: m.r.width, h: m.r.height }; }
  const log = els[CHAT] && els[CHAT].querySelector(".mpLog");
  if (B[CHAT] && log) { const lh = log.clientHeight, nat = Math.min(log.scrollHeight, vp.h * .36); B[CHAT].h = B[CHAT].h - lh + nat; B[CHAT].logH = nat; }
  const res = plan(vp, B);
  for (const s in res.pos) { const el = els[s], m = meas[s]; if (!el) continue;
    const p = res.pos[s], was = !!(el[SET] && el[SET].has("left"));
    /* a self-centring piece gets an explicit left only when the plan moved it sideways, or when its own CSS does not
       centre it (e.g. the Celestial-only clan row, read while we had not set its left); otherwise its own
       left:50% + translate(-50%) stays in charge */
    if (OWN.has(s) && !was && m) el.__l135c = Math.abs(m.r.left + m.r.width / 2 - vp.w / 2) > 2;
    const off = OWN.has(s) && (Math.abs(p.x + p.w / 2 - vp.w / 2) > 1 || !!el.__l135c);
    setp(el, cssFor(s, p, vp, off)); }
  if (log) { if (res.logMax != null) { const v = res.logMax + "px"; if (log.style.getPropertyValue("max-height") !== v) log.style.setProperty("max-height", v, "important"); LOG = log; }
    else if (LOG) { LOG.style.removeProperty("max-height"); LOG = null; } }
  return res;
}
function boot() {
  let q = 0; const run = () => { if (q) return; q = 1; requestAnimationFrame(() => { q = 0; try { layoutUi(); } catch (_) {} }); };
  let n163 = 0; setInterval(() => { if (globalThis.__slLite163 && (n163 = (n163 + 1) % 3)) return; run(); }, 500); addEventListener("resize", run); addEventListener("orientationchange", run);
  let obs = null; const watch = () => { try { if (obs || typeof MutationObserver === "undefined") return; const t = document.getElementById("toasts"), l = document.querySelector(".mpUi .mpLog");
    if (!t && !l) return; obs = new MutationObserver(run); t && obs.observe(t, { childList: true }); l && obs.observe(l, { childList: true }); } catch (_) {} };
  const w = setInterval(() => { watch(); if (obs) clearInterval(w); }, 1000);
  globalThis.__sl135 = { plan, layoutUi, active };
}
if (typeof window !== "undefined" && typeof document !== "undefined" && !globalThis.__sl135) boot();
