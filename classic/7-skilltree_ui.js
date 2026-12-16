// skilltree_ui.js - Shinobi Legacy: Remastered, up103c "old look, new skills". The Skill Tree window for skilltree.js,
// rebuilt in the look and feel of the up86 tree (v1.166 and before) and carrying everything up103 added.
//   header : title, Skill Points, the build in use, close
//   left   : name and level, the Skill Points box, the four attributes, progress and specialization, search with state and
//            rarity filters, the 15 categories with completion bars, builds (switch / preview / rename / delete / save as
//            new / compare / presets), reset, SP history
//   centre : the category's tree as real elements: round node buttons with drawn SVG icons, rank badges and names, SVG
//            links (animated once learned), branch titles; drag to pan, wheel or pinch to zoom, +/-, centre and fit buttons
//   right  : the selected skill: every effect with the exact numbers per rank (now -> next, max rank, the limit for all
//            skills and in duels, your total), cost, level, prerequisites, why it is locked, Learn with a confirm step;
//            techniques show the game's own numbers (type, power, chakra, cooldown) and the same with your skills
//   bottom : the 15 category tabs
// Hover a node for a short tooltip; every button has a tooltip (title). Descriptions come from skilltree_desc.js.
// Sharpness: nothing is a bitmap. Nodes and text are DOM, links and icons are SVG, so they are drawn at the screen's own
// pixel density at every zoom. The start zoom is readable (80% or more on desktop, 70% on phones) and a too-large tree is
// panned, never shrunk to unreadable. Phones (<= 760 px wide or <= 500 px tall): the tree fills the screen, the left panel
// opens as a sheet (the menu button) and the details as a bottom sheet.
// The up86b menu fixes stay: pointer-events:auto inline (the HUD layer #ui is pointer-events:none) and the game held in
// menu state (SL.menuOpen, input off, pointer lock released) while the window is open.
import * as T from "./skilltree_desc.js?v=up103c";
export const UI_KIND = "dom";
const W = globalThis;
let A = null, D = null;   // the engine API and the data module (bind)
export function bind(api){ A = api; D = api.DATA; try { ensureCss(); } catch (e) {} }   // the stylesheet loads with the page
const num = (v, d = 0) => { v = Number(v); return Number.isFinite(v) ? v : d; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const DOC = () => W.document;
const profile = () => W.SL && W.SL.profile;
const later = (fn, ms) => { try { return W.setTimeout(fn, ms); } catch (e) { return 0; } };
const reduced = () => { try { return !!(W.matchMedia && W.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { return false; } };
const mobileNow = () => { const w = num(W.innerWidth, 1280), h = num(W.innerHeight, 800); return w <= 760 || h <= 500; };
const isBw = () => { try { const SL = W.SL; return !!(SL && SL.bw && SL.bw.active) || !!(DOC().body && DOC().body.classList && DOC().body.classList.contains("bwOn")); } catch (e) { return false; } };
const SVGNS = "http://www.w3.org/2000/svg";
function el(tag, a, ...kids){
  const e = DOC().createElement(tag);
  if(a) for(const [k, v] of Object.entries(a)){
    if(v == null || v === false) continue;
    if(k === "class") e.className = v;
    else if(k === "style"){ for(const [sk, sv] of Object.entries(v)){ if(sk.startsWith("--")){ try { e.style.setProperty(sk, sv); } catch (er) {} } else e.style[sk] = sv; } }
    else if(k === "html") e.innerHTML = v;
    else if(k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? "" : String(v));
  }
  for(const c of kids.flat()) if(c != null && c !== false) e.append(typeof c === "string" || typeof c === "number" ? String(c) : c);
  return e;
}
function sv(tag, a){ const e = DOC().createElementNS(SVGNS, tag); for(const [k, v] of Object.entries(a || {})) e.setAttribute(k, String(v)); return e; }
const btn = (cls, tip, onclick, ...kids) => el("button", { class: cls, title: tip, type: "button", onclick }, ...kids);
const icon = (n, cls = "skIco") => el("span", { class: cls, html: D.iconSvg(n) });
const rarName = (r) => D.RARITY[r].name;
const catOf = (id) => D.CAT[id];
const brName = (n) => { const C = catOf(n.cat), b = C.br.find((x) => x[0] === n.br); return b ? b[1] : ""; };
const TIP = T.BUTTON_TIPS;
// a lighter tint of a category colour for the second accent
function tint(hex, k = .45){ const h = String(hex).replace("#", ""), n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  const f = (c) => Math.round(c + (255 - c) * k).toString(16).padStart(2, "0"); return "#" + f((n >> 16) & 255) + f((n >> 8) & 255) + f(n & 255); }

// ---------------------------------------------------------------- menu state (up86b)
export function claim(){
  if(!isOpen()) return;
  const SL = W.SL; if(!SL) return;
  SL.menuOpen = true;
  try { if(SL.input){ if(SL.input.enabled) SL.input.enabled = false; SL.input.dragging = false; SL.input.wantLock = false; SL.input.releaseLock && SL.input.releaseLock(); } } catch (e) {}
  try { const d = DOC(); if(d && d.pointerLockElement && d.exitPointerLock) d.exitPointerLock(); } catch (e) {}
  try { const h = DOC().getElementById("lookHint"); h && h.classList && h.classList.remove("show"); } catch (e) {}
}
function onLock(){ if(isOpen()) claim(); }
function ensureCss(){
  const d = DOC(); if(!d || !d.head || d.getElementById("skCss")) return;
  let href = "skilltree.css?v=up103c"; try { href = new URL("skilltree.css?v=up103c", import.meta.url).href; } catch (e) {}
  d.head.append(el("link", { id: "skCss", rel: "stylesheet", href, onload: () => { if(isOpen()){ measure(); fitIfAuto(); } } }));
}

// ---------------------------------------------------------------- the window
/*st160{ up160 kill switch: localStorage slStats160Fix = "0"/"off" */function st160on(){ try { const v = W.localStorage && W.localStorage.getItem("slStats160Fix"); return v !== "0" && v !== "off"; } catch (e) { return true; } }
function st160charge(){ try { const C = W.SLCharge155; if(!C || !C.L) return; C.L.keyDown = false; C.L.touch = false; if(C.charging && C.charging()){ C.stop("menu"); C.L.latch = true; } } catch (e) {} }/*}st160*/
let UI = null;
export const isOpen = () => !!(UI && UI.open);
export const _ui = () => UI;
const FILTERS = { state: ["all", "available", "owned", "locked"], rar: ["common", "uncommon", "rare", "epic", "legendary", "mythic"] };
export function open(cat){
  const SL = W.SL, p = profile(); if(!SL || !p || !DOC()) return false;
  if(isBw()){ A.toast("The Skill Tree opens in the Shinobi world", "warn"); return false; }
  if(isOpen()){ if(cat) setCat(cat); return true; }
  try { const gm = DOC().querySelector("#gameMenu"); if(gm && SL.closeMenu){ SL.closeMenu(); gm.remove && gm.remove(); } } catch (e) {}
  A.sync(p); ensureCss();
  const keep = UI || {};
  UI = { open: true, cat: cat || keep.cat || favCat(p), sel: keep.sel || null, views: keep.views || {}, ptr: new Map(), confirm: 0, q: "", fState: "all", fRar: new Set(),
    preview: null, cmp: null, modal: null, sheet: null, mobile: false, vw: 0, vh: 0, drag: null, dragT: -1e9, renders: 0 };
  if(!D.CAT[UI.cat]) UI.cat = "tai";
  if(UI.sel && (!D.NODES[UI.sel] || D.NODES[UI.sel].cat !== UI.cat)) UI.sel = null;
  build(); claim(); if(st160on()) st160charge(); /*st160*/
  for(const t of ["keydown", "keyup", "keypress"]) W.addEventListener(t, onKey, true);
  W.addEventListener("resize", onResize);
  try { DOC().addEventListener("pointerlockchange", onLock); } catch (e) {}
  hookBus();
  return true;
}
export function close(){
  if(!UI || !UI.open) return false;
  UI.open = false; try { UI.ro && UI.ro.disconnect(); } catch (e) {} try { UI.root.remove(); } catch (e) {}
  for(const t of ["keydown", "keyup", "keypress"]) W.removeEventListener(t, onKey, true);
  W.removeEventListener("resize", onResize);
  try { DOC().removeEventListener("pointerlockchange", onLock); } catch (e) {}
  const SL = W.SL;
  if(SL){ SL.menuOpen = false; try { if(SL.input && !DOC().querySelector(".modal.show")) SL.input.enabled = true; } catch (e) {} A.after(SL.profile); }
  return true;
}
export function toggle(cat){ return isOpen() ? close() : open(cat); }
export function key(){
  if(isOpen()){ close(); return true; }
  const SL = W.SL; if(!SL || !SL.playing || isBw()) return false;
  try { for(const m of DOC().querySelectorAll(".modal.show")) if(m.id !== "gameMenu") return false; } catch (e) {}
  return open();
}
function favCat(p){ const per = spentPer(p); let best = "tai", v = -1; for(const C of D.CATS) if((per[C.id] || 0) > v){ v = per[C.id] || 0; best = C.id; } return best; }
function statsKeyCode(){ try { const k = W.SL && W.SL.settings && W.SL.settings.keys; return (k && k.stats) || "Shift+KeyC"; } catch (e) { return "Shift+KeyC"; } } /*sk160: Stats default is Shift+C*/
function onKey(ev){
  if(!isOpen()) return;
  claim();
  ev.stopImmediatePropagation && ev.stopImmediatePropagation(); ev.stopPropagation && ev.stopPropagation();
  if(ev.type !== "keydown") return;
  const k = ev.key, c = ev.code, t = ev.target, typing = !!(t && t.tagName && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
  if(k === "Escape" || c === "Escape"){
    ev.preventDefault && ev.preventDefault();
    if(typing){ try { t.blur(); } catch (e) {} return; }
    if(UI.modal){ closeModal(); return; }
    if(UI.confirm){ UI.confirm = 0; renderInfo(); return; }
    if(UI.sheet){ sheet(null); return; }
    close(); return;
  }
  if(typing) return;
  if(c && (c === statsKeyCode() || (st160on() && ev.shiftKey && "Shift+" + c === statsKeyCode()))){ ev.preventDefault && ev.preventDefault(); close(); return; } /*st160: Shift+C closes Stats again*/
  const i = D.CATS.findIndex((C) => C.id === UI.cat);
  if(k === "q" || k === "Q" || c === "KeyQ") setCat(D.CATS[(i + D.CATS.length - 1) % D.CATS.length].id);
  else if(k === "e" || k === "E" || c === "KeyE") setCat(D.CATS[(i + 1) % D.CATS.length].id);
  else if(k === "+" || k === "=") zoomBy(1.2);
  else if(k === "-" || k === "_") zoomBy(1 / 1.2);
  else if(k === "0") resetView();
  else if(k === "f" || k === "F") centerTree();
  else if(k === "/"){ ev.preventDefault && ev.preventDefault(); try { UI.search.focus(); } catch (e) {} }
  else if(/*ctl186*/W.__SL186sk && W.__SL186sk(ev, UI, { D, select, posOf, centerOn, view, applyT })/*/ctl186*/){}
  else if(k === "Enter" && UI.sel){ buyClick(); }
}
function onResize(){ if(!isOpen()) return; const m = mobileNow(); if(m !== UI.mobile){ UI.mobile = m; UI.root.classList.toggle("skMobile", m); } measure(); fitIfAuto(); }
let busHooked = false;
function hookBus(){
  if(busHooked) return; let c = null; try { c = typeof W.__SL2cctx === "function" ? W.__SL2cctx() : null; } catch (e) {}
  if(!c || !c.bus || !c.bus.on) return; busHooked = true;
  const re = () => { if(!isOpen() || UI.busy) return; if(st160on()){ if(UI.re160) return; UI.re160 = 1; later(() => { if(UI) UI.re160 = 0; if(isOpen()) renderAll(); }, 0); return; } /*st160: one pending re-render at a time*/
    later(() => { if(isOpen()) renderAll(); }, 0); };
  try { c.bus.on("levelup", re); c.bus.on("rebirth", re); c.bus.on("ryo", re); } catch (e) {}
}
const jdefOf = (id) => { try { const c = W.__SL2cctx && W.__SL2cctx(); return c && c.JUTSU && c.JUTSU[id] || null; } catch (e) { return null; } };
export function describeNode(p, id){ const n = D.NODES[id]; return T.describe(D, A, p, id, n && n.jutsu ? jdefOf(n.jutsu) : null); }

// ---------------------------------------------------------------- numbers for the panels
function spentPer(p){ const out = {}; const S = p.skills; if(!S) return out; for(const id in S.nodes){ const n = D.NODES[id]; if(n && !n.attr) out[n.cat] = (out[n.cat] || 0) + D.spentOf(n, S.nodes[id]); } return out; }
const countable = (p, n) => !(n.gate && n.gate.bl && !D.blOk(n.gate, p.clan));
export function progress(p, cat){
  const S = p.skills; let ranks = 0, have = 0, owned = 0, mastered = 0, nodes = 0;
  for(const id of D.ORDER){ const n = D.NODES[id]; if(cat && n.cat !== cat) continue; if(!countable(p, n) && !A.rankOf(S, id)) continue;
    nodes++; ranks += n.max; const r = A.rankOf(S, id); have += Math.min(r, n.max); if(r) owned++; if(r >= n.max) mastered++; }
  return { ranks, have, owned, mastered, nodes, pct: ranks ? Math.floor(have / ranks * 1000) / 10 : 0 };
}
export function specialization(p){
  const per = spentPer(p), tot = Object.values(per).reduce((a, b) => a + b, 0);
  if(!tot) return { name: "Unspecialised", cat: null, share: 0 };
  const top = Object.entries(per).sort((a, b) => b[1] - a[1]);
  const share = top[0][1] / tot, C = catOf(top[0][0]);
  if(share < .3 && top.length >= 4) return { name: "Balanced Shinobi", cat: null, share };
  const sec = top[1] && top[1][1] / tot >= .25 ? catOf(top[1][0]) : null;
  return { name: C.name + (sec ? " / " + sec.name : "") + " Specialist", cat: C.id, share };
}
const TXT = {};
function textOf(n){ return TXT[n.id] || (TXT[n.id] = (n.name + " " + n.desc + " " + A.fxText(D.rankFx(n, n.max)) + " " + catOf(n.cat).name + " " + brName(n) + " " + rarName(n.rar)).toLowerCase()); }
function matchQ(n){ const q = UI.q.trim().toLowerCase(); if(!q) return true; return q.split(/\s+/).every((w) => textOf(n).includes(w)); }
const stateOf = (p, id) => A.nodeState(p, id);   // locked | available | unlocked | maxed
function passFilter(p, n){
  if(UI.fRar.size && !UI.fRar.has(n.rar)) return false;
  const s = stateOf(p, n.id);
  if(UI.fState === "available" && s !== "available") return false;
  if(UI.fState === "owned" && !(s === "unlocked" || s === "maxed")) return false;
  if(UI.fState === "locked" && s !== "locked") return false;
  return matchQ(n);
}
const filtering = () => !!(UI.q.trim() || UI.fState !== "all" || UI.fRar.size);

// ---------------------------------------------------------------- layout: the tree in px (the data's layout, spread out)
export const SPREAD = { x: 1.3, y: 1.15 };   // more room than the data layout: names never touch, nodes never crowd
export const NODE = { size: 56, attr: 64, cap: 66, label: 132, nameTop: { size: 66, attr: 74, cap: 76 } };   // nameTop: the name sits clear of the rank badge
export const posOf = (n) => [Math.round(n.x * SPREAD.x), Math.round(n.y * SPREAD.y)];
export const sizeOf = (C) => [Math.round(C.w * SPREAD.x), Math.round(C.h * SPREAD.y)];
// a node name on up to two lines of about 17 characters (word wrap at the label width): never cut. A short last word
// (a rank numeral like II, "of") stays on the line before when that line still fits the 132px label (20 characters).
const LBL = {};
export function labelLines(name){
  if(LBL[name]) return LBL[name];
  const w = String(name).split(" "), out = [""];
  for(const x of w){ const cur = out[out.length - 1]; if(!cur) out[out.length - 1] = x; else if((cur + " " + x).length <= 17 || out.length >= 3) out[out.length - 1] = cur + " " + x; else out.push(x); }
  if(out.length > 1){ const last = out[out.length - 1], prev = out[out.length - 2]; if(last.length <= 3 && (prev + " " + last).length <= 20){ out.splice(out.length - 2, 2, prev + " " + last); } }
  return (LBL[name] = out);
}

// ---------------------------------------------------------------- build the window
function build(){
  const p = profile(), C = catOf(UI.cat);
  const root = el("div", { id: "slSkills", class: "sk skO" + (reduced() ? " skReduced" : ""), role: "dialog", "aria-modal": "true", "aria-label": "Skill Tree", "data-cat": UI.cat });
  root.style.pointerEvents = "auto";
  root.addEventListener("pointerdown", claim, true); root.addEventListener("mousedown", claim, true);
  UI.mobile = mobileNow(); root.classList.toggle("skMobile", UI.mobile);
  accent(root, C);
  const fx = el("div", { class: "skFx", "aria-hidden": "true" });
  if(!reduced()) for(let i = 0; i < 26; i++) fx.append(el("i", { style: { left: ((i * 37 + 11) % 97) + "%", top: ((i * 53 + 7) % 93) + "%", animationDelay: (-(i * .71) % 9).toFixed(2) + "s", animationDuration: (7 + i % 5) + "s" } }));
  const head = el("header", { class: "skHead" },
    el("button", { class: "skMenuBtn", type: "button", title: TIP.menu, "aria-label": "Progress, search and builds", "data-sheet": "left", onclick: () => sheet("left") }, "\u2630"),
    el("div", { class: "skTitle" }, el("b", {}, "SKILL TREE"), el("span", { class: "skSub" }, "Shinobi progression")),
    UI.buildEl = el("div", { class: "skBuildTop" }),
    UI.spEl = el("div", { class: "skSPTop", "aria-live": "polite" }),
    el("button", { class: "skX", type: "button", title: TIP.close, "aria-label": "Close skill tree", "data-skclose": "1", onclick: () => close() }, "\u2715"));
  // left navigation
  UI.search = el("input", { class: "skSearch", type: "search", placeholder: "Search skills and effects", title: "Search names, effects and categories (/)", "aria-label": "Search skills", autocomplete: "off",
    oninput: (e) => { UI.q = String(e.target.value || ""); renderResults(); renderTree(); } });
  UI.nav = el("nav", { class: "skNav", "aria-label": "Progression" },
    UI.whoEl = el("div", { class: "skWho" }), UI.ptsEl = el("div", { class: "skPts" }), UI.attrEl = el("div", { class: "skAttrs" }), UI.stEl = el("div", { class: "skStats" }),
    el("section", { class: "skFind" }, UI.search, UI.resEl = el("div", { class: "skResults", role: "listbox" }),
      UI.fStateEl = el("div", { class: "skChips", role: "radiogroup", "aria-label": "Show" }), UI.fRarEl = el("div", { class: "skChips skRarChips", "aria-label": "Rarity" })),
    UI.catsEl = el("div", { class: "skCatList", role: "tablist", "aria-label": "Skill categories" }),
    UI.bEl = el("section", { class: "skBuilds", "aria-label": "Builds" }),
    UI.respecEl = el("button", { class: "skRespec", type: "button", title: TIP.resetTree, "data-reset": "1", onclick: () => resetUI() }, "Reset tree"),
    UI.histEl = el("section", { class: "skHist", "aria-label": "Skill Point history" }));
  // centre
  UI.stage = el("div", { class: "skStage" });
  UI.wrapEl = el("div", { class: "skWrap", style: { position: "relative" } }, UI.stage);
  const zoom = el("div", { class: "skZoom" },
    el("button", { type: "button", title: TIP.zoomIn, "aria-label": "Zoom in", "data-zoom": "in", onclick: () => zoomBy(1.2) }, "+"),
    el("button", { type: "button", title: TIP.zoomOut, "aria-label": "Zoom out", "data-zoom": "out", onclick: () => zoomBy(1 / 1.2) }, "\u2212"),
    el("button", { type: "button", title: TIP.center, "aria-label": "Centre the tree", "data-zoom": "center", onclick: () => centerTree() }, "\u25ce"),
    el("button", { type: "button", title: TIP.reset, "aria-label": "Fit the tree", "data-zoom": "reset", onclick: () => resetView() }, "\u2922"));
  UI.tip = el("div", { class: "skTip", role: "tooltip", "aria-hidden": "true" });
  UI.prevBar = el("div", { class: "skPrevBar" });
  UI.toastEl = el("div", { class: "skToasts", "aria-live": "polite" });
  UI.treeHead = el("div", { class: "skTreeHead" });
  UI.view = el("section", { class: "skView", "aria-label": "Skill tree" }, UI.treeHead, UI.wrapEl, zoom, UI.prevBar, UI.tip, UI.toastEl);
  UI.info = el("aside", { class: "skInfo", "aria-label": "Selected skill", "aria-live": "polite" });
  UI.tabs = el("nav", { class: "skCats", role: "tablist", "aria-label": "Categories" });
  UI.scrim = el("div", { class: "skScrim", onclick: () => sheet(null) });
  root.append(el("div", { class: "skBg", "aria-hidden": "true" }), fx, head, el("div", { class: "skMain" }, UI.nav, UI.view, UI.info), UI.tabs, UI.scrim);
  UI.root = root;
  (DOC().getElementById("ui") || DOC().body).append(root);
  panZoom(); measure();
  try { if(W.ResizeObserver){ UI.ro = new W.ResizeObserver(() => { if(isOpen() && measure()) fitIfAuto(); }); UI.ro.observe(UI.wrapEl); } } catch (e) {}
  for(const ms of [60, 250, 800]) later(() => { if(isOpen() && UI.root === root && measure()) fitIfAuto(); }, ms);
  renderAll();
  void p;
}
function accent(root, C){ try { root.style.setProperty("--acc", C.color); root.style.setProperty("--acc2", tint(C.color)); } catch (e) {} }
function sheet(which){
  if(!isOpen()) return;
  UI.sheet = UI.sheet === which ? null : which;
  UI.root.classList.toggle("skSheetL", UI.sheet === "left"); UI.root.classList.toggle("skSheetR", UI.sheet === "right");
}
function setCat(id){
  if(!isOpen() || !D.CAT[id]) return;
  if(UI.cat !== id){ UI.cat = id; UI.sel = null; UI.confirm = 0; UI.root.setAttribute("data-cat", id); accent(UI.root, catOf(id));
    UI.stage.classList.remove("skSwap"); void UI.stage.offsetWidth; UI.stage.classList.add("skSwap"); later(() => UI && UI.stage && UI.stage.classList.remove("skSwap"), 450); }
  if(UI.mobile && UI.sheet === "right") sheet(null);
  renderAll();
}
export function select(id){
  if(!isOpen() || !D.NODES[id]) return false;
  const n = D.NODES[id];
  if(n.cat !== UI.cat) setCat(n.cat);
  if(A.visibility(profile(), id) === "hidden") return false;
  UI.sel = id; UI.confirm = 0;
  for(const b of UI.stage.querySelectorAll(".skNode")) b.classList.toggle("skSel", b.getAttribute("data-node") === id);
  renderInfo();
  if(UI.mobile && UI.sheet !== "right") sheet("right");
  return true;
}

// ---------------------------------------------------------------- render
function renderAll(){ if(!isOpen()) return; UI.busy = true; try { renderTop(); renderNav(); renderFilters(); renderResults(); renderCats(); renderBuilds(); renderHist(); renderTreeHead(); renderTree(); renderInfo(); renderTabs(); renderPrevBar(); UI.renders++; } finally { UI.busy = false; } }
function renderTop(){
  const p = profile(), sp = A.available(p), S = p.skills, b = S.builds[S.act];
  UI.spEl.replaceChildren(el("b", { "data-sp": "top" }, String(sp)), el("span", {}, " Skill Points"));
  UI.spEl.classList.toggle("skHas", sp > 0);
  UI.buildEl.replaceChildren(el("span", { class: "skBuildName" }, b ? b.name : "Build"), UI.preview != null ? el("span", { class: "skPrevTag" }, "previewing") : null);
}
const bar = (pct, color) => el("i", { class: "skBar" }, el("i", { style: { width: clamp(pct, 0, 100) + "%", background: color || "" } }));
function renderNav(){
  const p = profile(), S = p.skills, pr = progress(p), sp = specialization(p);
  UI.whoEl.replaceChildren(el("b", {}, String(p.name || "Shinobi")), el("span", {}, "Level " + Math.floor(num(p.level, 1)) + (num(p.reb) ? " \u00b7 Rebirth " + Math.floor(num(p.reb)) : "")));
  UI.ptsEl.replaceChildren(el("b", { "data-sp": "1" }, String(A.available(p))), el("span", {}, "Skill Points to spend"), el("small", {}, `Earned ${A.earned(p)} \u00b7 Spent ${num(S.spent)}`));
  UI.attrEl.replaceChildren(...["str", "chk", "agi", "vit"].map((k) => el("div", { class: "skAttr", "data-attr": k, title: T.ATTR_LONG[k] + ": " + T.ATTR_GAME[k].map(([l, kind, v]) => `${T.val(kind, v)} ${l}`).join(", ") + " per point" }, el("span", {}, D.ATTR_NAMES[k]), el("b", {}, String(num(p.attrs[k]))))));
  UI.stEl.replaceChildren(el("div", { class: "skKv" }, el("span", {}, "Skills learned"), el("b", {}, pr.owned + " / " + pr.nodes)),
    el("div", { class: "skKv" }, el("span", {}, "Mastered"), el("b", {}, String(pr.mastered))),
    el("div", { class: "skKv" }, el("span", {}, "Completion"), el("b", {}, pr.pct + "%")), bar(pr.pct),
    el("div", { class: "skKv skSpec" }, el("span", {}, "Specialization"), el("b", {}, sp.name)));
  const cost = A.respecCost(p);
  UI.respecEl.replaceChildren(cost ? `Reset tree \u00b7 ${cost.toLocaleString()} ryo` : `Reset tree (free, ${S.free} left)`);
}
function renderFilters(){
  UI.fStateEl.replaceChildren(...FILTERS.state.map((s) => el("button", { class: "skChip" + (UI.fState === s ? " on" : ""), type: "button", title: TIP.filter, role: "radio", "aria-checked": UI.fState === s ? "true" : "false", "data-fstate": s,
    onclick: () => { UI.fState = s; renderFilters(); renderResults(); renderTree(); } }, { all: "All", available: "Available", owned: "Learned", locked: "Locked" }[s])));
  UI.fRarEl.replaceChildren(...FILTERS.rar.map((r) => el("button", { class: "skChip skRar_" + r + (UI.fRar.has(r) ? " on" : ""), type: "button", title: TIP.rarity, "aria-pressed": UI.fRar.has(r) ? "true" : "false", "data-frar": r,
    onclick: () => { UI.fRar.has(r) ? UI.fRar.delete(r) : UI.fRar.add(r); renderFilters(); renderResults(); renderTree(); } }, rarName(r))));
}
function renderResults(){
  const p = profile();
  if(!filtering()){ UI.resEl.replaceChildren(); UI.resEl.classList.remove("on"); return; }
  const hits = D.ORDER.filter((id) => A.visibility(p, id) !== "hidden" && passFilter(p, D.NODES[id]));
  UI.resEl.classList.add("on");
  UI.resEl.replaceChildren(el("div", { class: "skResN" }, hits.length + " skill" + (hits.length === 1 ? "" : "s")),
    ...hits.slice(0, 30).map((id) => { const n = D.NODES[id], s = stateOf(p, id), sealed = A.visibility(p, id) === "sealed";
      return el("button", { class: "skRes skSt_" + s, type: "button", title: TIP.result, role: "option", "data-res": id, onclick: () => { select(id); centerOn(id); if(UI.mobile && UI.sheet === "left") sheet("right"); } },
        icon(n), el("span", {}, sealed ? "??? (hidden path)" : n.name), el("small", {}, catOf(n.cat).short)); }),
    hits.length > 30 ? el("div", { class: "skResN" }, "+" + (hits.length - 30) + " more, narrow the search") : null);
}
function renderCats(){
  const p = profile();
  UI.catsEl.replaceChildren(...D.CATS.map((C) => { const pr = progress(p, C.id), av = C.nodes.some((id) => stateOf(p, id) === "available" && A.visibility(p, id) === "shown");
    return el("button", { class: "skCatRow" + (C.id === UI.cat ? " on" : "") + (av ? " skAv" : ""), type: "button", title: C.blurb, role: "tab", "aria-selected": C.id === UI.cat ? "true" : "false", "data-cat": C.id, style: { "--c": C.color },
      onclick: () => { setCat(C.id); if(UI.mobile) sheet(null); } },
      el("span", { class: "skCatIc", html: D.iconSvg({ g: C.glyph }) }), el("span", { class: "skCatNm" }, C.name), el("small", {}, `${pr.owned}/${pr.nodes} \u00b7 ${pr.pct}%`), bar(pr.pct, C.color)); }));
}
function renderTabs(){
  UI.tabs.replaceChildren(...D.CATS.map((C) => el("button", { class: "skCat" + (C.id === UI.cat ? " on" : ""), type: "button", role: "tab", "aria-selected": String(C.id === UI.cat), "data-tab": C.id, title: C.name + ": " + C.blurb, style: { "--c": C.color },
    onclick: () => setCat(C.id) }, el("span", { class: "skCatIc", html: D.iconSvg({ g: C.glyph }) }), el("span", { class: "skCatT" }, C.short))));
  // keep the open tab in view on a narrow bar
  try { const on = UI.tabs.querySelector(".skCat.on"); on && on.scrollIntoView && on.scrollIntoView({ block: "nearest", inline: "center" }); } catch (e) {}
}
function renderTreeHead(){
  const p = profile(), C = catOf(UI.cat), pr = progress(p, C.id), hidden = C.nodes.filter((id) => A.visibility(p, id) === "hidden").length;
  UI.treeHead.replaceChildren(el("b", {}, C.name), el("span", { class: "skTreeBlurb" }, C.blurb), el("span", { class: "skTreePct" }, pr.owned + "/" + pr.nodes + " skills \u00b7 " + pr.pct + "%" + (hidden ? " \u00b7 " + hidden + " hidden" : "")));
}
function renderHist(){
  const p = profile(), L = (p.skills.log || []).slice(-8).reverse();
  const line = (e) => {
    const n = e.id && D.NODES[e.id], t = new Date(num(e.t)); const when = isNaN(t) ? "" : t.toLocaleDateString(undefined, { month: "short", day: "numeric" });
    const txt = e.k === "buy" ? `${n ? n.name : e.id}${e.n > 1 ? " x" + e.n : ""}` : e.k === "respec" ? "Tree reset" + (e.ryo ? ` (${num(e.ryo).toLocaleString()} ryo)` : " (free)") :
      e.k === "switch" ? "Switched build" : e.k === "milestone" ? "Level milestone" : e.k === "migrate" ? "Overhaul grant" : e.k === "save" ? "Build saved" : e.k === "jfree" ? `${n ? n.name : e.id} (learned free)` : e.k;
    const sp = e.k === "buy" || e.k === "switch" ? "-" + num(e.sp) : e.k === "respec" || e.k === "milestone" || e.k === "migrate" ? "+" + num(e.sp) : "";
    return el("div", { class: "skHl" }, el("span", {}, txt), el("small", {}, when), sp ? el("b", { class: sp[0] === "+" ? "skPlus" : "skMinus" }, sp) : null);
  };
  UI.histEl.replaceChildren(el("h4", {}, "SP history"), ...(L.length ? L.map(line) : [el("div", { class: "skMuted" }, "Nothing spent yet.")]));
}

// ---------------------------------------------------------------- the tree
function renderTree(){
  const p = profile(), S = p.skills, C = catOf(UI.cat), st = UI.stage, [Wd, Ht] = sizeOf(C);
  const pv = UI.preview != null && S.builds[UI.preview] ? S.builds[UI.preview].nodes : null;
  const rk = (id) => pv && !D.NODES[id].jutsu ? Math.max(0, Math.floor(num(pv[id]))) : A.rankOf(S, id);   // learned techniques are in every build
  st.textContent = ""; st.style.width = Wd + "px"; st.style.height = Ht + "px";
  st.classList.toggle("skFiltering", filtering());
  const vis = {}; for(const id of C.nodes) vis[id] = A.visibility(p, id);
  // branch titles
  const cols = el("div", { class: "skBrs", "aria-hidden": "true" });
  C.br.forEach((b, i) => { const col = (C.col || D.LAYOUT.col) * SPREAD.x, x = D.LAYOUT.left * SPREAD.x + i * col;
    cols.append(el("div", { class: "skBr" + (i % 2 ? " skBrAlt" : ""), style: { left: x + "px", width: col + "px", height: Ht + "px" } }, el("span", {}, b[1]))); });
  st.append(cols);
  // links
  const svg = sv("svg", { class: "skLines", width: Wd, height: Ht, viewBox: `0 0 ${Wd} ${Ht}`, "aria-hidden": "true" });
  let nl = 0;
  for(const id of C.nodes){
    const n = D.NODES[id]; if(vis[id] === "hidden") continue;
    for(const r of [...n.req, ...(n.any || [])]){
      const q = D.parseReq(r).id, m = D.NODES[q]; if(!m || m.cat !== C.id || vis[q] === "hidden") continue;
      const a = rk(q) > 0, b = rk(id) > 0, cls = a && b ? "on" : a ? "avail" : "off", [x1, y1] = posOf(m), [x2, y2] = posOf(n), my = (y1 + y2) / 2;
      svg.append(sv("path", { class: "skLn " + cls + (n.any && n.any.includes(q) ? " skAny" : ""), d: `M${x1} ${y1} C${x1} ${my} ${x2} ${my} ${x2} ${y2}`, "data-from": q, "data-to": id }));
      nl++;
    }
  }
  st.append(svg);
  // nodes
  let nn = 0;
  for(const id of C.nodes){
    const n = D.NODES[id], vs = vis[id]; if(vs === "hidden") continue;
    const r = rk(id), s = pv ? (r >= n.max ? "maxed" : r ? "unlocked" : "locked") : stateOf(p, id), R = D.RARITY[n.rar], [x, y] = posOf(n), sealed = vs === "sealed";
    const cls = ["skNode", s, "skRar_" + n.rar, n.attr ? "skAttrN" : "", n.cap ? "skCap" : "", n.jutsu ? "skJutsu" : "", sealed ? "skSealed" : "", UI.sel === id ? "skSel" : "", filtering() && !passFilter(p, n) ? "skDim" : ""].filter(Boolean).join(" ");
    const name = sealed ? "???" : n.jutsu ? (jdefOf(n.jutsu) || n).name : n.name;
    const b = el("button", { class: cls, type: "button", "data-node": id, "data-state": s, "aria-label": `${name}, ${s}, rank ${r} of ${n.max}`, style: { left: x + "px", top: y + "px", "--r": R.color },
      onclick: (ev) => { ev && ev.stopPropagation && ev.stopPropagation(); if(nowMs() - UI.dragT < 250) return; select(id); },
      ondblclick: () => { if(!sealed){ select(id); buyClick(); } },
      onpointerenter: (ev) => showTip(id, ev), onpointerleave: () => hideTip(), onfocus: () => showTip(id), onblur: () => hideTip() },
      el("span", { class: "skIc", html: sealed ? '<svg viewBox="0 0 24 24" aria-hidden="true"><text x="12" y="17" text-anchor="middle" font-size="15" font-weight="700" fill="currentColor">?</text></svg>' : D.iconSvg(n) }),
      n.jutsu && !sealed ? el("span", { class: "skJt", title: "Technique" }, "\u5dfb") : null,
      n.excl ? el("span", { class: "skEx", title: "Choice: only one in this row" }) : null,
      n.max > 1 ? el("span", { class: "skRk" }, `${r}/${n.max}`) : r ? el("span", { class: "skRk" }, "\u2713") : null,
      el("span", { class: "skNm" }, ...labelLines(name).map((t) => el("span", {}, t))));
    st.append(b); nn++;
  }
  UI.drawn = { nodes: nn, links: nl };
  applyT();
}
const nowMs = () => { try { return W.performance && W.performance.now ? W.performance.now() : Date.now(); } catch (e) { return Date.now(); } };
function showTip(id, ev){
  if(!isOpen() || UI.mobile || (ev && ev.pointerType === "touch") || UI.drag) return;
  const d = describeNode(profile(), id); if(!d) return;
  UI.tipFor = id;
  const n = D.NODES[id], [x, y] = posOf(n), v = view(), sx = x * v.s + v.tx, sy = y * v.s + v.ty;
  UI.tip.replaceChildren(el("b", {}, d.name), el("small", {}, d.rar + " \u00b7 " + (d.kind === "jutsu" ? "Technique" : d.kind === "sealed" ? "Hidden" : `Rank ${d.rank}/${d.max}`)),
    el("p", {}, d.kind === "jutsu" && d.jutsu ? d.jutsu.what + ": " + d.jutsu.baseText : d.rows[0] ? d.rows[0].text + (d.rows.length > 1 ? ` (+${d.rows.length - 1} more)` : "") : d.flavour),
    d.kind === "sealed" ? null : el("p", { class: d.why ? "skWhy" : "skMuted" }, d.why ? "Locked: " + d.why : d.rank >= d.max ? (d.kind === "jutsu" ? d.how || "Learned" : "Mastered") : `${d.cost} SP \u00b7 level ${d.lvl}`));
  const left = sx + 36 > UI.vw - 260 ? Math.max(4, sx - 290) : sx + 36;
  UI.tip.style.left = Math.round(left) + "px"; UI.tip.style.top = Math.round(clamp(sy + 40, 50, Math.max(50, UI.vh - 120))) + "px";
  UI.tip.classList.add("on"); UI.tip.setAttribute("aria-hidden", "false");
}
function hideTip(){ if(!UI || !UI.tip) return; UI.tipFor = null; UI.tip.classList.remove("on"); UI.tip.setAttribute("aria-hidden", "true"); }

// ---------------------------------------------------------------- builds, presets, compare, reset
function renderBuilds(){
  const p = profile(), list = A.builds(p);
  const rows = list.map((b) => el("div", { class: "skBRow" + (b.active ? " on" : "") + (UI.preview === b.i ? " skPrev" : ""), "data-build": b.i },
    el("span", { class: "skBN" }, b.name), el("small", {}, b.spent + " SP"),
    el("div", { class: "skBAct" },
      b.active ? el("span", { class: "skBUse" }, "in use") : el("button", { class: "skMini", type: "button", title: TIP.switch, "data-bswitch": b.i, onclick: () => doSwitch(b.i) }, "Switch"),
      el("button", { class: "skMini", type: "button", title: TIP.preview, "data-bprev": b.i, "aria-label": "Preview " + b.name, onclick: () => togglePreview(b.i) }, UI.preview === b.i ? "Hide" : "Preview"),
      el("button", { class: "skMini", type: "button", title: TIP.rename, "data-bren": b.i, "aria-label": "Rename " + b.name, onclick: () => renameUI(b.i) }, "Rename"),
      !b.active && list.length > 1 ? el("button", { class: "skMini skDanger", type: "button", title: TIP.del, "data-bdel": b.i, "aria-label": "Delete " + b.name, onclick: () => delUI(b.i) }, "\u2715") : null)));
  UI.bEl.replaceChildren(el("h4", {}, "Builds ", el("small", {}, list.length + "/" + D.ECON.buildSlots)), ...rows,
    el("div", { class: "skBBtns" },
      list.length < D.ECON.buildSlots ? el("button", { class: "skBtn", type: "button", title: TIP.saveNew, "data-bnew": "1", onclick: () => { const r = A.saveBuild(p, list.length, "Build " + (list.length + 1)); r.ok ? (note("Saved a copy of your tree as a new build"), A.after(p), renderAll()) : note(r.why, "warn"); } }, "Save as new") : null,
      list.length >= 2 ? el("button", { class: "skBtn", type: "button", title: TIP.compare, "data-bcmp": "1", onclick: () => compareUI() }, "Compare") : null,
      el("button", { class: "skBtn", type: "button", title: TIP.presets, "data-presets": "1", onclick: () => presetsUI() }, "Presets")));
}
function note(text, kind = "good"){
  if(!isOpen()) return;
  const t = el("div", { class: "skToast skToast_" + kind }, text); UI.toastEl.append(t);
  later(() => { try { t.classList.add("out"); } catch (e) {} }, 2600); later(() => { try { t.remove(); } catch (e) {} }, 3100);
}
function doSwitch(i){
  const p = profile(), r = A.switchBuild(p, i);
  if(r.ok){ UI.preview = null; note(`Switched to ${p.skills.builds[i].name}`); A.after(p); renderAll(); }
  else note(r.why, "warn");
}
function togglePreview(i){ UI.preview = UI.preview === i ? null : i; renderTop(); renderBuilds(); renderPrevBar(); renderTree(); }
function renderPrevBar(){
  const p = profile();
  if(UI.preview == null || !p.skills.builds[UI.preview]){ UI.preview = null; UI.prevBar.replaceChildren(); UI.prevBar.classList.remove("on"); return; }
  const b = p.skills.builds[UI.preview], ck = A.checkSet(p, b.nodes);
  UI.prevBar.classList.add("on");
  UI.prevBar.replaceChildren(el("span", {}, `Preview: ${b.name} (${ck.cost} SP)` + (ck.ok ? "" : " \u00b7 does not fit your progress")),
    el("button", { class: "skMini", type: "button", title: "Stop the preview", "data-prevclose": "1", onclick: () => togglePreview(UI.preview) }, "Close"));
}
function modal(titleText, body, buttons){
  closeModal();
  const box = el("div", { class: "skModal", role: "alertdialog", "aria-label": titleText }, el("h3", {}, titleText), body, el("div", { class: "skModalBtns" }, ...buttons));
  UI.modal = el("div", { class: "skModalWrap", onclick: (e) => { if(e.target === UI.modal) closeModal(); } }, box);
  UI.root.append(UI.modal); return box;
}
function closeModal(){ if(UI && UI.modal){ try { UI.modal.remove(); } catch (e) {} UI.modal = null; UI.cmp = null; } }
function renameUI(i){
  const p = profile(), b = p.skills.builds[i];
  const inp = el("input", { class: "skInput", value: b.name, maxlength: "24", "aria-label": "Build name", title: "Up to 24 characters" }); inp.value = b.name;
  modal("Rename build", inp, [btn("skBtn", TIP.cancel, closeModal, "Cancel"),
    el("button", { class: "skBtn skPrimary", type: "button", title: "Save the new name", "data-ok": "1", onclick: () => { const r = A.renameBuild(p, i, inp.value); if(r.ok){ closeModal(); A.after(p); renderAll(); } else note(r.why, "warn"); } }, "Save")]);
  later(() => { try { inp.focus(); } catch (e) {} }, 0);
}
function delUI(i){
  const p = profile(), b = p.skills.builds[i];
  modal("Delete build?", el("p", {}, `${b.name} will be removed. Your current tree is not changed.`), [btn("skBtn", TIP.cancel, closeModal, "Cancel"),
    el("button", { class: "skBtn skDanger", type: "button", title: TIP.del, "data-ok": "1", onclick: () => { const r = A.deleteBuild(p, i); closeModal(); if(r.ok){ if(UI.preview === i) UI.preview = null; A.after(p); renderAll(); } else note(r.why, "warn"); } }, "Delete")]);
}
function fxRows(list){ return list.map(([k, a, b]) => el("div", { class: "skCmpRow" + (a > b ? " skA" : b > a ? " skB" : "") }, el("span", {}, T.up(D.EFFECTS[k].label)), el("b", {}, a ? T.val(D.EFFECTS[k].kind, a) : "-"), el("b", {}, b ? T.val(D.EFFECTS[k].kind, b) : "-"))); }
function compareUI(a, b){
  const p = profile(), S = p.skills; a = a ?? S.act; b = b ?? (S.act === 0 ? 1 : 0);
  if(!S.builds[a] || !S.builds[b]) return;
  const pick = (cur, set, k) => { const s = el("select", { class: "skSel", title: "Pick a build", "data-cmp": k, onchange: (e) => set(+e.target.value) }, ...S.builds.map((x, i) => el("option", { value: i, selected: i === cur }, x.name))); s.value = String(cur); return s; };
  const C = A.compareBuilds(p, a, b);
  const body = el("div", { class: "skCmp" },
    el("div", { class: "skCmpHead" }, el("span", {}, ""), pick(a, (v) => compareUI(v, b), "a"), pick(b, (v) => compareUI(a, v), "b")),
    el("div", { class: "skCmpRow skCmpSP" }, el("span", {}, "Skill Points"), el("b", {}, String(C.a.spent)), el("b", {}, String(C.b.spent))),
    el("div", { class: "skCmpRow" }, el("span", {}, "Skills"), el("b", {}, String(C.a.count)), el("b", {}, String(C.b.count))),
    ...fxRows(C.fx.filter(([k]) => !k.startsWith("attr."))), ...fxRows(C.fx.filter(([k]) => k.startsWith("attr."))),
    el("p", { class: "skMuted" }, `Only in ${S.builds[a].name}: ${C.onlyA.length} \u00b7 only in ${S.builds[b].name}: ${C.onlyB.length} \u00b7 different ranks: ${C.ranks.length}`));
  modal("Compare builds", body, [btn("skBtn", "Close the comparison", () => closeModal(), "Close")]);
  UI.cmp = { a, b, res: C };
}
function presetsUI(){
  const p = profile(), S = p.skills;
  const list = el("div", { class: "skPresets" }, ...D.PRESETS.map((P) => { const r = A.presetNodes(p, P.id);
    return el("div", { class: "skPreset", "data-preset": P.id }, el("b", {}, P.name), el("small", {}, P.desc), el("span", { class: "skMuted" }, `${Object.keys(r.nodes).length} skills \u00b7 ${r.spent} SP with your progress`),
      el("button", { class: "skMini", type: "button", title: TIP.apply, "data-papply": P.id, onclick: () => {
        const slot = S.builds.length < D.ECON.buildSlots ? S.builds.length : S.builds.findIndex((b, i) => i !== S.act);
        const res = A.applyPreset(p, P.id, slot);
        closeModal(); if(res.ok){ note(`${P.name} applied (${res.cost} SP), saved as a build`); A.after(p); renderAll(); } else note(res.why, "warn"); } }, "Apply")); }));
  modal("Build presets", el("div", {}, el("p", { class: "skMuted" }, "A preset fills a new build slot as far as your level, gates and Skill Points allow, then switches to it. Your current tree stays saved in its own slot."), list),
    [btn("skBtn", "Close the presets", closeModal, "Close")]);
}
function resetUI(){
  const p = profile(), cost = A.respecCost(p), S = p.skills;
  const body = el("div", {}, el("p", {}, `Refund all ${num(S.spent)} spent Skill Points (attributes included) so you can plan again.`),
    el("p", { class: cost ? "skWarn" : "skGold" }, cost ? `This reset costs ${cost.toLocaleString()} ryo (you have ${Math.floor(num(p.ryo)).toLocaleString()}).` : `This reset is free (${S.free} free reset${S.free === 1 ? "" : "s"} left).`),
    el("p", { class: "skMuted" }, "Resets and build switches are blocked during a fight."),
    A.jutsuSpent(p) || Object.keys(S.jn || {}).length ? el("p", { class: "skMuted" }, `Learned techniques (${Object.keys(S.jn || {}).length}) stay learned and are not refunded.`) : null);
  modal("Reset the Skill Tree?", body, [btn("skBtn", TIP.cancel, closeModal, "Cancel"),
    el("button", { class: "skBtn skDanger", type: "button", title: TIP.resetTree, "data-ok": "1", onclick: () => { const r = A.respec(p); closeModal(); if(r.ok){ note(`Tree reset: ${r.refund} Skill Points refunded`); A.after(p); renderAll(); } else note(r.why, "warn"); } }, cost ? `Reset for ${cost.toLocaleString()} ryo` : "Reset for free")]);
}

// ---------------------------------------------------------------- details panel
const reqUl = (list) => el("ul", { class: "skReq" }, ...list.map((x) => el("li", { class: x.ok ? "ok" : "no", title: x.id ? "Open this skill" : null, onclick: x.id ? () => { select(x.id); centerOn(x.id); } : null }, el("span", { class: "skRt" }, x.t), el("span", {}, x.ok ? "\u2713" : "\u2715"))));
function sheetX(){ return UI.mobile ? el("button", { class: "skSheetX", type: "button", title: TIP.sheetClose, "aria-label": "Close details", "data-sheet-close": "1", onclick: () => sheet(null) }, "\u2715") : null; }
function renderInfo(){
  const p = profile(), id = UI.sel, box = UI.info;
  if(!id){
    const C = catOf(UI.cat), pr = progress(p, C.id), per = spentPer(p)[C.id] || 0;
    box.replaceChildren(sheetX(), el("div", { class: "skEmpty" }, el("span", { class: "skIIc", html: D.iconSvg({ g: C.glyph }) }), el("b", {}, C.name), el("p", {}, C.blurb),
      el("div", { class: "skKv" }, el("span", {}, "Skills"), el("b", {}, pr.owned + " / " + pr.nodes)), el("div", { class: "skKv" }, el("span", {}, "Mastered"), el("b", {}, String(pr.mastered))),
      el("div", { class: "skKv" }, el("span", {}, "SP spent here"), el("b", {}, String(per))), bar(pr.pct, C.color),
      el("p", { class: "skHint" }, UI.mobile ? "Tap a skill to see what it does. Drag to move, pinch to zoom." : "Click a skill to see what it does. Drag to pan, scroll to zoom. Q / E switch categories, Esc closes.")));
    return;
  }
  const n = D.NODES[id], S = p.skills, r = A.rankOf(S, id), st = stateOf(p, id), C = catOf(n.cat), R = D.RARITY[n.rar], d = describeNode(p, id);
  const head = (name, tag) => el("div", { class: "skIHead" }, el("span", { class: "skIIc " + st, style: { "--r": R.color }, html: d.kind === "sealed" ? '<svg viewBox="0 0 24 24"><text x="12" y="17" text-anchor="middle" font-size="15" font-weight="700" fill="currentColor">?</text></svg>' : D.iconSvg(n) }),
    el("div", {}, el("b", { class: "skIName" }, name), el("span", { class: "skITree" }, C.name + " \u00b7 " + brName(n) + (tag ? " \u00b7 " + tag : "")),
      el("span", { class: "skRarTag", style: { color: R.color } }, R.name), el("span", { class: "skPill " + st, "data-status": st }, { locked: "Locked", available: "Available", unlocked: "Learned", maxed: n.jutsu ? "Learned" : "Mastered" }[st])));
  if(d.kind === "sealed"){
    box.replaceChildren(sheetX(), head(d.name, ""), el("p", { class: "skDesc", "data-desc": "1" }, d.flavour),
      d.reqs.length ? el("div", {}, el("small", { class: "skReqH" }, "Reveal by learning"), reqUl(d.reqs)) : null);
    return;
  }
  if(d.kind === "jutsu"){ renderJutsu(p, n, d, head, st); return; }
  const cb = r < n.max ? A.canBuy(p, id, 1) : { ok: false, why: "Mastered" };
  const btnText = r >= n.max ? "Mastered" : UI.confirm ? `Confirm: spend ${d.cost} SP` : r ? `Rank up \u00b7 ${d.cost} SP` : `Learn \u00b7 ${d.cost} SP`;
  const perRank = n.max > 1 && n.max <= 12 ? el("div", { class: "skRankTable" }, ...Array.from({ length: n.max }, (_, i) => {
    const f = n.rk ? n.rk[i] : n.fx; return el("div", { class: "skRT" + (i < r ? " on" : i === r ? " next" : "") }, el("span", {}, "R" + (i + 1)), el("span", {}, Object.entries(f || {}).map(([k, v]) => T.val(D.EFFECTS[k].kind, v)).join(" \u00b7 ")), el("small", {}, D.costOf(n, i + 1) + " SP \u00b7 Lv " + D.lvlOf(n, i + 1))); })) : null;
  box.replaceChildren(sheetX(), head(n.name, n.attr ? "Attribute" : n.cap ? "Capstone" : ""),
    el("p", { class: "skDesc", "data-desc": "1" }, d.flavour),
    el("div", { class: "skRank" }, el("span", {}, `Rank ${r} / ${n.max}`), bar(r / n.max * 100)),
    el("div", { class: "skEff", "data-fx": "1" }, el("small", {}, r >= n.max ? "What it gives" : r ? "Next rank" : "What it does"),
      ...d.rows.map((x) => el("div", { class: "skFxRow", "data-fxkey": x.key }, el("p", { class: "skFxT" }, x.text), x.maxText ? el("p", { class: "skFxM" }, x.maxText) : null, x.capText ? el("p", { class: "skFxC" }, x.capText) : null)),
      ...d.attr.map((t) => el("p", { class: "skFxM" }, t))),
    perRank,
    r < n.max ? el("div", { class: "skKv" }, el("span", {}, r ? `Rank ${r + 1} costs` : "Costs"), el("b", { class: "skGold" }, d.cost + " SP")) : null,
    r < n.max ? el("div", { class: "skKv" }, el("span", {}, "Required level"), el("b", {}, String(d.lvl))) : null,
    d.reqs.length ? el("div", {}, el("small", { class: "skReqH" }, "Prerequisites"), reqUl(d.reqs)) : null,
    d.gates.length ? el("div", {}, el("small", { class: "skReqH" }, "Requirements"), reqUl(d.gates)) : null,
    n.gate && n.gate.bl && r && !A.active(p, n) ? el("p", { class: "skWarn" }, "Dormant: this bloodline is not your clan now.") : null,
    el("div", { class: "skBuy" }, el("button", { class: "skUnlock" + (UI.confirm ? " skConfirm" : ""), type: "button", title: TIP.learn, "data-buy": id, disabled: !cb.ok, "aria-disabled": cb.ok ? "false" : "true", onclick: () => buyClick() }, btnText),
      UI.confirm ? el("button", { class: "skBulk", type: "button", title: TIP.cancel, "data-cancel": "1", onclick: () => { UI.confirm = 0; renderInfo(); } }, "Cancel") : null,
      !UI.confirm && n.max > 5 && r < n.max ? [5, 25, "max"].map((k) => { const want = k === "max" ? n.max : k, c = A.canBuy(p, id, want);
        return el("button", { class: "skBulk", type: "button", title: TIP.bulk + (c.ok ? ` (${c.n} ranks, ${c.cost} SP)` : ""), "data-bulk": String(k), disabled: !c.ok, onclick: () => doBuy(id, want) }, k === "max" ? "Max" : "+" + k); }) : null),
    !cb.ok && r < n.max ? el("p", { class: "skWhy", "data-why": "1" }, "Locked: " + cb.why) : null);
}
function renderJutsu(p, n, d, head, st){
  const J = d.jutsu, how = A.jutsuHow(p, n.id), cb = how ? { ok: false, why: "Learned" } : A.canBuy(p, n.id, 1);
  const btnText = how ? "Learned" : UI.confirm ? `Confirm: spend ${d.cost} SP` : `Learn technique \u00b7 ${d.cost} SP`;
  UI.info.replaceChildren(sheetX(), head(d.name, "Technique"),
    el("p", { class: "skDesc", "data-desc": "1" }, J && J.desc ? J.desc : n.desc),
    J ? el("div", { class: "skEff", "data-fx": "1" }, el("small", {}, "What it does"), el("p", { class: "skFxT" }, J.what), el("p", { class: "skFxT", "data-jbase": "1" }, J.baseText),
      J.mineText ? el("p", { class: "skFxM" }, J.mineText) : null) : el("p", { class: "skMuted" }, "The game's numbers for this technique show while you play."),
    el("p", { class: "skMuted" }, n.desc),
    how ? el("p", { class: "skGold" }, d.how) : el("div", { class: "skKv" }, el("span", {}, "Cost (once)"), el("b", { class: "skGold" }, n.grantOnly ? "Not for sale" : d.cost + " SP")),
    !how && n.via && !n.grantOnly ? el("div", { class: "skKv" }, el("span", {}, "Or free at"), el("b", {}, n.via)) : null,
    d.reqs.length && !n.grantOnly ? el("div", {}, el("small", { class: "skReqH" }, "Prerequisites"), reqUl(d.reqs)) : null,
    d.gates.length ? el("div", {}, el("small", { class: "skReqH" }, "Requirements"), reqUl(d.gates)) : null,
    el("p", { class: "skMuted" }, "A learned technique is yours for good: a tree reset never takes it back or refunds it, and it stays learned in every build. Equip it from the Jutsu menu."),
    how || n.grantOnly ? null : el("div", { class: "skBuy" }, el("button", { class: "skUnlock" + (UI.confirm ? " skConfirm" : ""), type: "button", title: TIP.learn, "data-buy": n.id, disabled: !cb.ok, "aria-disabled": cb.ok ? "false" : "true", onclick: () => buyClick() }, btnText),
      UI.confirm ? el("button", { class: "skBulk", type: "button", title: TIP.cancel, "data-cancel": "1", onclick: () => { UI.confirm = 0; renderInfo(); } }, "Cancel") : null),
    !how && !cb.ok ? el("p", { class: "skWhy", "data-why": "1" }, "Locked: " + cb.why) : null);
  void st;
}
function buyClick(){
  const p = profile(), id = UI.sel; if(!id) return;
  const c = A.canBuy(p, id, 1); if(!c.ok){ note(c.why, "warn"); return; }
  if(!UI.confirm){ UI.confirm = 1; renderInfo(); return; }
  UI.confirm = 0; doBuy(id, 1);
}
function doBuy(id, want){
  const p = profile(), r = A.buy(p, id, want);
  if(!r.ok){ note(r.why, "warn"); renderInfo(); return; }
  const n = D.NODES[id];
  if(n.jutsu) note(`New technique: ${(jdefOf(n.jutsu) || n).name}. Equip it in Jutsu.`);
  else note(r.rank === 1 ? `Learned ${n.name}` : r.rank >= n.max ? `${n.name} mastered` : `${n.name} rank ${r.rank}`);
  for(const q of D.CAT[n.cat].nodes) if(D.NODES[q].hidden && A.visibility(p, q) === "shown" && !(UI.revealed && UI.revealed.has(q))){ (UI.revealed = UI.revealed || new Set()).add(q); note(`Hidden path revealed: ${D.NODES[q].name}`); }
  A.after(p); renderAll();
  const b = UI.stage.querySelector(`[data-node="${id}"]`);
  if(b){ b.classList.add("skBurst"); later(() => b.classList && b.classList.remove("skBurst"), 800); }
}

// ---------------------------------------------------------------- view: pan / zoom (desktop drag + wheel, phones drag + pinch)
// measure the frame, never the stage: returns true when its size changed
function measure(){
  const w0 = Math.round(num(UI.wrapEl && UI.wrapEl.clientWidth)), h0 = Math.round(num(UI.wrapEl && UI.wrapEl.clientHeight));
  let w = w0, h = h0;
  if(!(w > 40 && h > 40)){ const ww = num(W.innerWidth, 1280), hh = num(W.innerHeight, 800); w = UI.mobile ? ww - 8 : Math.max(320, ww - 250 - 330 - 24); h = Math.max(220, hh - (UI.mobile ? 150 : 150)); }
  if(w === UI.vw && h === UI.vh) return false;
  UI.vw = w; UI.vh = h; return true;
}
function fitIfAuto(){ for(const k of Object.keys(UI.views)) if(UI.views[k].auto) delete UI.views[k]; applyT(); }
const view = () => UI.views[UI.cat] || resetView(true);
export const ZOOM = { min: .45, max: 2, startDesk: .8, startPhone: .7 };
// where the first view looks when the tree is wider than the frame: the stretch of the tree (one frame wide) holding the
// most of what the player can use now: the tree's root counts most, then learned skills, then the ones to learn next
function startFocus(p, C, span){
  const pts = C.nodes.filter((id) => A.visibility(p, id) === "shown").map((id) => { const n = D.NODES[id], st = stateOf(p, id);
    return { x: posOf(n)[0], w: n.depth === 0 ? 3 : st === "locked" ? 0 : st === "available" ? 1 : 1.5 }; }).filter((q) => q.w > 0);
  if(!pts.length) return sizeOf(C)[0] / 2;
  const W = Math.max(120, span - 120); let best = null;
  for(const a of pts){ const L = a.x - 60, inside = pts.filter((q) => q.x >= L && q.x <= L + W), sc = inside.reduce((t, q) => t + q.w, 0);
    const mid = (Math.min(...inside.map((q) => q.x)) + Math.max(...inside.map((q) => q.x))) / 2;
    if(!best || sc > best.sc + 1e-9) best = { sc, mid }; }
  return best.mid;
}
function resetView(quiet){
  const C = catOf(UI.cat), p = profile(), [Wd, Ht] = sizeOf(C);
  const fit = Math.min(UI.vw / Wd, UI.vh / Ht) * .96, s = clamp(fit, UI.mobile ? ZOOM.startPhone : ZOOM.startDesk, 1);
  let tx, ty;
  if(Wd * s <= UI.vw) tx = (UI.vw - Wd * s) / 2; else tx = clamp(UI.vw / 2 - startFocus(p, C, UI.vw / s) * s, UI.vw - Wd * s, 0);
  ty = Ht * s <= UI.vh ? (UI.vh - Ht * s) / 2 : 0;
  UI.views[UI.cat] = { s, tx: Math.round(tx), ty: Math.round(ty), auto: true };
  if(!quiet) applyT();
  return UI.views[UI.cat];
}
function applyT(){
  if(!UI || !UI.stage) return; const v = view();
  UI.stage.style.transform = `translate(${v.tx}px, ${v.ty}px) scale(${v.s})`;
  UI.stage.classList.toggle("skFar", v.s < .6);
  hideTip();
}
function centerOn(id){ const n = D.NODES[id]; if(!n || n.cat !== UI.cat) return; const v = view(), [x, y] = posOf(n); v.auto = false; v.tx = Math.round(UI.vw / 2 - x * v.s); v.ty = Math.round(UI.vh / 2 - y * v.s); applyT(); }
function centerTree(){
  const p = profile(), C = catOf(UI.cat);
  if(UI.sel){ centerOn(UI.sel); return; }
  const v = view(), [Wd, Ht] = sizeOf(C), ids = C.nodes.filter((id) => stateOf(p, id) !== "locked" && A.visibility(p, id) === "shown");
  let cx = Wd / 2, cy = Ht / 2;
  if(ids.length){ cx = ids.reduce((s, id) => s + posOf(D.NODES[id])[0], 0) / ids.length; cy = ids.reduce((s, id) => s + posOf(D.NODES[id])[1], 0) / ids.length; }
  v.auto = false; v.tx = Math.round(UI.vw / 2 - cx * v.s); v.ty = Math.round(UI.vh / 2 - cy * v.s); applyT();
}
function zoomBy(f, ax, ay){
  const v = view(); v.auto = false; ax = ax ?? UI.vw / 2; ay = ay ?? UI.vh / 2;
  const s = clamp(v.s * f, ZOOM.min, ZOOM.max), k = s / v.s; v.tx = ax - (ax - v.tx) * k; v.ty = ay - (ay - v.ty) * k; v.s = s; applyT();
}
function local(e){ let r = null; try { r = UI.wrapEl.getBoundingClientRect && UI.wrapEl.getBoundingClientRect(); } catch (er) {} return [num(e.clientX) - (r ? r.left : 0), num(e.clientY) - (r ? r.top : 0)]; }
// the node under a point of the tree frame (frame px), for tests and tools
export function nodeAt(x, y){
  const v = view(), wx = (x - v.tx) / v.s, wy = (y - v.ty) / v.s, p = profile(); let best = null, bd = 1e9;
  for(const id of catOf(UI.cat).nodes){ if(A.visibility(p, id) === "hidden") continue; const n = D.NODES[id], [nx, ny] = posOf(n), d = Math.hypot(nx - wx, ny - wy), r = (n.attr ? NODE.attr : n.cap ? NODE.cap : NODE.size) / 2 + 4; if(d < r && d < bd){ bd = d; best = id; } }
  return best;
}
export const screenOf = (id) => { const v = view(), [x, y] = posOf(D.NODES[id]); return [x * v.s + v.tx, y * v.s + v.ty]; };
function panZoom(){
  const w = UI.wrapEl;
  w.addEventListener("wheel", (e) => { e.preventDefault && e.preventDefault(); const [x, y] = local(e); zoomBy(num(e.deltaY) < 0 ? 1.12 : 1 / 1.12, x, y); }, { passive: false });
  w.addEventListener("pointerdown", (e) => { const [x, y] = local(e);
    // a mouse has one pointer: an entry whose pointerup was lost (released outside the window) must not turn the next drag into a pinch
    if(e.pointerType === "mouse" || e.pointerType === "pen") for(const k of [...UI.ptr.keys()]) if(k !== e.pointerId) UI.ptr.delete(k);
    UI.ptr.set(e.pointerId, { x, y, sx: x, sy: y, moved: 0, onNode: !!(e.target && e.target.closest && e.target.closest(".skNode")) }); });
  w.addEventListener("pointermove", (e) => {
    const P = UI.ptr.get(e.pointerId); if(!P) return; const [x, y] = local(e), v = view();
    if(UI.ptr.size >= 2){
      const o = [...UI.ptr.values()].find((q) => q !== P), d0 = Math.hypot(P.x - o.x, P.y - o.y), d1 = Math.hypot(x - o.x, y - o.y);
      if(d0 > 4) zoomBy(d1 / d0, (x + o.x) / 2, (y + o.y) / 2); UI.dragT = nowMs();
    } else {
      P.moved += Math.abs(x - P.x) + Math.abs(y - P.y);
      if(P.moved > 6){ if(!UI.drag){ UI.drag = P; hideTip(); try { w.setPointerCapture && w.setPointerCapture(e.pointerId); } catch (er) {} w.classList.add("skGrab"); }
        v.tx += x - P.x; v.ty += y - P.y; v.auto = false; applyT(); UI.dragT = nowMs(); }
    }
    P.x = x; P.y = y;
  });
  const up = (e) => { const P = UI.ptr.get(e.pointerId); UI.ptr.delete(e.pointerId); if(UI.drag === P){ UI.drag = null; w.classList.remove("skGrab"); }
    if(P && P.moved <= 6 && !UI.ptr.size && !P.onNode && UI.sel && !UI.mobile){ UI.sel = null; UI.confirm = 0; renderInfo(); for(const b of UI.stage.querySelectorAll(".skNode.skSel")) b.classList.remove("skSel"); } };
  w.addEventListener("pointerup", up); w.addEventListener("lostpointercapture", (e) => { if(UI.ptr.has(e.pointerId) && UI.drag === UI.ptr.get(e.pointerId)) up(e); });
  w.addEventListener("pointercancel", (e) => { UI.ptr.delete(e.pointerId); if(!UI.ptr.size){ UI.drag = null; w.classList.remove("skGrab"); } });
}

// ---------------------------------------------------------------- the Stats tab card
export function statsPanel(){
  const p = profile() || {}; try { A.sync(p); } catch (e) {}
  const a = p.attrs || {}, pr = p.skills ? progress(p) : { owned: 0, nodes: D.ORDER.length, pct: 0 }, sp = p.skills ? specialization(p) : { name: "" };
  return el("div", { class: "skCard", id: "skStatsCard" },
    el("h3", {}, "Skill Tree ", el("span", { class: "pill", style: { background: A.available(p) ? "#ff7a2f" : "" } }, `${A.available(p)} Skill Points`)),
    el("p", { class: "muted" }, `${pr.owned} of ${pr.nodes} skills learned (${pr.pct}%) across 15 trees. ${sp.name}.`),
    el("div", { class: "kv" }, ...["str", "chk", "agi", "vit"].flatMap((k) => [el("b", {}, D.ATTR_NAMES[k]), String(a[k] ?? "")])),
    el("button", { class: "btn primary", type: "button", title: "Open the Skill Tree", "data-skopen": "1", onclick: () => open() }, A.tile + " Open Skill Tree"));
}
