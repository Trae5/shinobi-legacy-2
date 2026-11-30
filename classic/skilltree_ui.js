// skilltree_ui.js - Shinobi Legacy: Remastered, up103. The Skill Tree window (three panels) for skilltree.js.
//   left   : level, Skill Points, unlocked / mastered, completion %, specialization, SP history, search, filters,
//            categories with completion bars, builds (save / rename / switch / delete / preview / compare), presets, reset
//   centre : the category's tree on one <canvas>: pan (drag), zoom (wheel, pinch, buttons), centre and reset-view buttons,
//            animated glowing links between owned skills, node size by rarity, locked / available / owned / maxed looks,
//            legendary and mythic glow, hidden paths ("?" when a prerequisite is owned), purchase bursts
//   right  : the selected skill: icon, rarity, category, branch, cost, level, prerequisites, rank, the exact change of the
//            next rank and the totals, unlock requirements, Learn / Upgrade with a confirmation step
// Phones (<= 760 px wide or <= 500 px tall): the tree fills the screen; the left panel and the details open as sheets.
// Drawing: one canvas, redrawn only when something changed (a dirty flag + requestAnimationFrame); the link animation runs
// at ~30 fps only while owned links are on screen (never with reduced motion); nodes and links outside the view are skipped.
// The up86b fixes stay: pointer-events:auto inline (the HUD layer #ui is pointer-events:none) and the game held in menu
// state (SL.menuOpen, input off, pointer lock released) while the window is open.
const W = globalThis;
let A = null, D = null;   // the engine API and the data module (bind)
export function bind(api){ A = api; D = api.DATA; try { ensureCss(); } catch (e) {} }   // up103h: request the stylesheet at page load, not on the first open
const num = (v, d = 0) => { v = Number(v); return Number.isFinite(v) ? v : d; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const DOC = () => W.document;
const profile = () => W.SL && W.SL.profile;
const later = (fn, ms) => { try { return W.setTimeout(fn, ms); } catch (e) { return 0; } };
const reduced = () => { try { return !!(W.matchMedia && W.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { return false; } };
const mobileNow = () => { const w = num(W.innerWidth, 1280), h = num(W.innerHeight, 800); return w <= 760 || h <= 500; };
const isBw = () => { try { const SL = W.SL; return !!(SL && SL.bw && SL.bw.active) || !!(DOC().body && DOC().body.classList && DOC().body.classList.contains("bwOn")); } catch (e) { return false; } };
const raf = (fn) => { try { return W.requestAnimationFrame ? W.requestAnimationFrame(fn) : later(() => fn(Date.now()), 16); } catch (e) { return 0; } };
const nowMs = () => { try { return W.performance && W.performance.now ? W.performance.now() : Date.now(); } catch (e) { return Date.now(); } };
function el(tag, a, ...kids){
  const e = DOC().createElement(tag);
  if(a) for(const [k, v] of Object.entries(a)){
    if(v == null || v === false) continue;
    if(k === "class") e.className = v; else if(k === "style"){ for(const [sk, sv] of Object.entries(v)){ if(sk.startsWith("--")){ try { e.style.setProperty(sk, sv); } catch (er) {} } else e.style[sk] = sv; } } else if(k === "html") e.innerHTML = v;
    else if(k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? "" : String(v));
  }
  for(const c of kids.flat()) if(c != null && c !== false) e.append(typeof c === "string" || typeof c === "number" ? String(c) : c);
  return e;
}
const icon = (n, cls = "skIco") => el("span", { class: cls, html: D.iconSvg(n) });
const rarName = (r) => D.RARITY[r].name;
const catOf = (id) => D.CAT[id];
const brName = (n) => { const C = catOf(n.cat), b = C.br.find((x) => x[0] === n.br); return b ? b[1] : ""; };
const title = (s) => s ? s[0].toUpperCase() + s.slice(1) : s;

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
  let href = "skilltree.css?v=up103h"; try { href = new URL("skilltree.css?v=up103h", import.meta.url).href; } catch (e) {}
  // up103h: when the sheet arrives, measure the tree again (until it applies, the canvas has its 300x150 default size)
  d.head.append(el("link", { id: "skCss", rel: "stylesheet", href, onload: () => { if(isOpen()){ sizeCanvas(); dirty(); } } }));
}

// ---------------------------------------------------------------- state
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
  UI = { open: true, cat: cat || keep.cat || favCat(p), sel: null, views: keep.views || {}, ptr: new Map(), confirm: 0, q: "", fState: "all", fRar: new Set(),
    preview: null, cmp: null, fx: [], dirty: true, anim: 0, lastAnim: 0, frames: 0, drawn: { nodes: 0, links: 0, culled: 0 }, sheet: null, pending: null };
  if(!D.CAT[UI.cat]) UI.cat = "tai";
  build(); claim();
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
function favCat(p){
  const per = spentPer(p); let best = "tai", v = -1;
  for(const C of D.CATS) if((per[C.id] || 0) > v){ v = per[C.id] || 0; best = C.id; }
  return best;
}
function statsKeyCode(){ try { const k = W.SL && W.SL.settings && W.SL.settings.keys; return (k && k.stats) || "KeyC"; } catch (e) { return "KeyC"; } }
function onKey(ev){
  if(!isOpen()) return;
  claim();
  ev.stopImmediatePropagation && ev.stopImmediatePropagation(); ev.stopPropagation && ev.stopPropagation();
  if(ev.type !== "keydown") return;
  const k = ev.key, c = ev.code, t = ev.target, typing = !!(t && t.tagName && /^(INPUT|TEXTAREA)$/.test(t.tagName));
  if(k === "Escape" || c === "Escape"){
    ev.preventDefault && ev.preventDefault();
    if(typing){ try { t.blur(); } catch (e) {} return; }
    if(UI.modal){ closeModal(); return; }
    if(UI.confirm){ UI.confirm = 0; renderInfo(); return; }
    close(); return;
  }
  if(typing) return;
  if(c && c === statsKeyCode()){ ev.preventDefault && ev.preventDefault(); close(); return; }
  const i = D.CATS.findIndex((C) => C.id === UI.cat);
  if(k === "q" || k === "Q" || c === "KeyQ") setCat(D.CATS[(i + D.CATS.length - 1) % D.CATS.length].id);
  else if(k === "e" || k === "E" || c === "KeyE") setCat(D.CATS[(i + 1) % D.CATS.length].id);
  else if(k === "+" || k === "=") zoomBy(1.2);
  else if(k === "-" || k === "_") zoomBy(1 / 1.2);
  else if(k === "0") resetView();
  else if(k === "f" || k === "F") centerTree();
  else if(k === "/"){ ev.preventDefault && ev.preventDefault(); try { UI.search.focus(); } catch (e) {} }
  else if(k === "Enter" && UI.sel){ buyClick(); }
}
function onResize(){ if(!isOpen()) return; const m = mobileNow(); if(m !== UI.mobile){ UI.mobile = m; UI.root.classList.toggle("skMobile", m); } sizeCanvas(); dirty(); }
let busHooked = false;
function hookBus(){
  if(busHooked) return; let c = null; try { c = typeof W.__SL2cctx === "function" ? W.__SL2cctx() : null; } catch (e) {}
  if(!c || !c.bus || !c.bus.on) return; busHooked = true;
  const re = () => { if(isOpen() && !UI.busy) later(() => { if(isOpen()) renderAll(); }, 0); };
  try { c.bus.on("levelup", re); c.bus.on("rebirth", re); c.bus.on("ryo", re); } catch (e) {}
}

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
function stateOf(p, id){ return A.nodeState(p, id); }  // locked | available | unlocked | maxed
function passFilter(p, n){
  if(UI.fRar.size && !UI.fRar.has(n.rar)) return false;
  const s = stateOf(p, n.id);
  if(UI.fState === "available" && s !== "available") return false;
  if(UI.fState === "owned" && !(s === "unlocked" || s === "maxed")) return false;
  if(UI.fState === "locked" && s !== "locked") return false;
  return matchQ(n);
}

// ---------------------------------------------------------------- build the window
function build(){
  const p = profile();
  const root = el("div", { id: "slSkills", class: "sk sk3" + (reduced() ? " skReduced" : ""), role: "dialog", "aria-modal": "true", "aria-label": "Skill Tree", "data-cat": UI.cat });
  root.style.pointerEvents = "auto";
  root.addEventListener("pointerdown", claim, true); root.addEventListener("mousedown", claim, true);
  UI.mobile = mobileNow(); root.classList.toggle("skMobile", UI.mobile);
  const head = el("header", { class: "skHead" },
    el("button", { class: "skMenuBtn", "aria-label": "Progress and builds", "data-sheet": "left", onclick: () => sheet("left") }, "\u2630"),
    el("div", { class: "skTitle" }, el("b", {}, "SKILL TREE"), el("span", { class: "skSub" }, "Shinobi progression")),
    UI.spEl = el("div", { class: "skSPTop", "aria-live": "polite" }),
    UI.buildEl = el("div", { class: "skBuildTop" }),
    el("button", { class: "skX", "aria-label": "Close skill tree", "data-skclose": "1", onclick: () => close() }, "\u2715"));
  // left
  UI.search = el("input", { class: "skSearch", type: "search", placeholder: "Search skills and effects", "aria-label": "Search skills", autocomplete: "off",
    oninput: (e) => { UI.q = String(e.target.value || ""); renderResults(); dirty(); } });
  UI.left = el("aside", { class: "skL", "aria-label": "Progress, filters and builds" },
    UI.stEl = el("section", { class: "skStats" }),
    el("section", { class: "skFind" }, UI.search, UI.resEl = el("div", { class: "skResults", role: "listbox" }),
      UI.fStateEl = el("div", { class: "skChips", role: "radiogroup", "aria-label": "Show" }), UI.fRarEl = el("div", { class: "skChips skRarChips", "aria-label": "Rarity" })),
    UI.catsEl = el("nav", { class: "skCatList", role: "tablist", "aria-label": "Skill categories" }),
    UI.bEl = el("section", { class: "skBuilds", "aria-label": "Builds" }),
    UI.histEl = el("section", { class: "skHist", "aria-label": "Skill Point history" }));
  // centre
  UI.cv = el("canvas", { class: "skCanvas", "aria-label": "Skill tree", role: "img", style: { position: "absolute", left: "0", top: "0", width: "100%", height: "100%" } });   // up103h: out of the flow even before the stylesheet applies
  UI.brEl = el("div", { class: "skBranches", "aria-hidden": "true" });
  UI.legend = el("div", { class: "skLegend" },
    ...[["available", "Available"], ["unlocked", "Learned"], ["maxed", "Mastered"], ["locked", "Locked"], ["legend", "Legendary / Mythic"]].map(([k, t]) => el("span", { class: "skLg skLg_" + k }, el("i"), t)));
  const ctl = el("div", { class: "skZoom" },
    el("button", { "aria-label": "Zoom in", "data-zoom": "in", onclick: () => zoomBy(1.2) }, "+"),
    el("button", { "aria-label": "Zoom out", "data-zoom": "out", onclick: () => zoomBy(1 / 1.2) }, "\u2212"),
    el("button", { "aria-label": "Centre the tree", "data-zoom": "center", title: "Centre tree (F)", onclick: () => centerTree() }, "\u25ce"),
    el("button", { "aria-label": "Reset view", "data-zoom": "reset", title: "Reset view (0)", onclick: () => resetView() }, "\u21ba"));
  UI.tabs = el("nav", { class: "skCatTabs", role: "tablist", "aria-label": "Categories" });
  UI.prevBar = el("div", { class: "skPrevBar" });
  UI.view = el("section", { class: "skView", "aria-label": "Skill tree" }, UI.tabs, UI.treeHead = el("div", { class: "skTreeHead" }), el("div", { class: "skWrap", style: { position: "relative" } }, UI.cv, UI.brEl), ctl, UI.legend, UI.prevBar,
    UI.toastEl = el("div", { class: "skToasts", "aria-live": "polite" }));
  // right
  UI.info = el("aside", { class: "skR", "aria-label": "Selected skill", "aria-live": "polite" });
  UI.scrim = el("div", { class: "skScrim", onclick: () => sheet(null) });
  root.append(el("div", { class: "skBg", "aria-hidden": "true" }), head, el("div", { class: "skMain" }, UI.left, UI.view, UI.info), UI.scrim);
  UI.root = root;
  (DOC().getElementById("ui") || DOC().body).append(root);
  panZoom(); sizeCanvas();
  // up103h: follow the frame's real size: a resize observer where there is one, plus a few early re-checks
  try { if(W.ResizeObserver){ UI.ro = new W.ResizeObserver(() => { if(isOpen() && sizeCanvas()) dirty(); }); UI.ro.observe(UI.cv.parentNode); } } catch (e) {}
  for(const ms of [60, 250, 800]) later(() => { if(isOpen() && UI.root === root && sizeCanvas()) dirty(); }, ms);
  renderAll();
  if(!UI.views[UI.cat]) resetView(); else dirty();
  void p;
}
function sheet(which){
  if(!isOpen()) return;
  UI.sheet = UI.sheet === which ? null : which;
  UI.root.classList.toggle("skSheetL", UI.sheet === "left"); UI.root.classList.toggle("skSheetR", UI.sheet === "right");
}
function setCat(id){
  if(!isOpen() || !D.CAT[id]) return;
  if(UI.cat !== id){ UI.cat = id; UI.sel = null; UI.confirm = 0; UI.root.setAttribute("data-cat", id); UI.view.classList.remove("skSwap"); void UI.view.offsetWidth; UI.view.classList.add("skSwap");
    later(() => UI && UI.view && UI.view.classList.remove("skSwap"), 420); }
  if(!UI.views[id]) resetView();
  renderAll();
}
export function select(id){
  if(!isOpen() || !D.NODES[id]) return false;
  const n = D.NODES[id];
  if(n.cat !== UI.cat) setCat(n.cat);
  if(A.visibility(profile(), id) === "hidden") return false;
  UI.sel = id; UI.confirm = 0;
  renderInfo(); dirty();
  if(UI.mobile && UI.sheet !== "right") sheet("right");
  return true;
}

// ---------------------------------------------------------------- render: panels
function renderAll(){ if(!isOpen()) return; renderTop(); renderStats(); renderFilters(); renderResults(); renderCats(); renderTabs(); renderBuilds(); renderHist(); renderInfo(); renderTreeHead(); renderPrevBar(); dirty(); }
function renderTop(){
  const p = profile(), sp = A.available(p);
  UI.spEl.replaceChildren(el("span", { class: "skSPv" }, String(sp)), el("span", { class: "skSPl" }, " Skill Points"));
  UI.spEl.classList.toggle("skHas", sp > 0);
  const S = p.skills, b = S.builds[S.act];
  UI.buildEl.replaceChildren(el("span", { class: "skBuildName" }, b ? b.name : "Build"), UI.preview != null ? el("span", { class: "skPrevTag" }, "previewing") : null);
}
function renderStats(){
  const p = profile(), pr = progress(p), sp = specialization(p);
  const row = (k, v, cls) => el("div", { class: "skKv" + (cls ? " " + cls : "") }, el("span", {}, k), el("b", {}, String(v)));
  UI.stEl.replaceChildren(
    el("div", { class: "skLvl" }, el("span", { class: "skLvlN" }, "Lv " + Math.floor(num(p.level, 1))), num(p.reb) ? el("span", { class: "skReb" }, "Rebirth " + Math.floor(num(p.reb))) : null),
    row("Available SP", A.available(p), "skGold"), row("Skill Points earned", A.earned(p)),
    row("Skills unlocked", pr.owned + " / " + pr.nodes), row("Skills mastered", pr.mastered),
    el("div", { class: "skSpec" }, el("span", {}, "Specialization"), el("b", {}, sp.name)),
    el("div", { class: "skComp" }, el("span", {}, "Completion"), el("b", {}, pr.pct + "%"), bar(pr.pct)));
}
const bar = (pct, color) => el("div", { class: "skBar" }, el("i", { style: { width: clamp(pct, 0, 100) + "%", background: color || "" } }));
function renderFilters(){
  UI.fStateEl.replaceChildren(...FILTERS.state.map((s) => el("button", { class: "skChip" + (UI.fState === s ? " on" : ""), role: "radio", "aria-checked": UI.fState === s ? "true" : "false", "data-fstate": s,
    onclick: () => { UI.fState = s; renderFilters(); renderResults(); dirty(); } }, { all: "All", available: "Available", owned: "Learned", locked: "Locked" }[s])));
  UI.fRarEl.replaceChildren(...FILTERS.rar.map((r) => el("button", { class: "skChip skRar_" + r + (UI.fRar.has(r) ? " on" : ""), "aria-pressed": UI.fRar.has(r) ? "true" : "false", "data-frar": r,
    onclick: () => { UI.fRar.has(r) ? UI.fRar.delete(r) : UI.fRar.add(r); renderFilters(); renderResults(); dirty(); } }, rarName(r))));
}
function renderResults(){
  const p = profile(), q = UI.q.trim();
  if(!q && UI.fState === "all" && !UI.fRar.size){ UI.resEl.replaceChildren(); UI.resEl.classList.remove("on"); return; }
  const hits = D.ORDER.filter((id) => { const n = D.NODES[id]; return A.visibility(p, id) !== "hidden" && passFilter(p, n); });
  UI.resEl.classList.add("on");
  UI.resEl.replaceChildren(el("div", { class: "skResN" }, hits.length + " skill" + (hits.length === 1 ? "" : "s")),
    ...hits.slice(0, 30).map((id) => { const n = D.NODES[id], s = stateOf(p, id), sealed = A.visibility(p, id) === "sealed";
      return el("button", { class: "skRes skSt_" + s, role: "option", "data-res": id, onclick: () => select(id) }, icon(n), el("span", {}, sealed ? "??? (hidden path)" : n.name), el("small", {}, catOf(n.cat).short)); }),
    hits.length > 30 ? el("div", { class: "skResN" }, "+" + (hits.length - 30) + " more, narrow the search") : null);
}
function renderCats(){
  const p = profile();
  UI.catsEl.replaceChildren(...D.CATS.map((C) => { const pr = progress(p, C.id), av = C.nodes.some((id) => stateOf(p, id) === "available" && A.visibility(p, id) === "shown");
    return el("button", { class: "skCatRow" + (C.id === UI.cat ? " on" : "") + (av ? " skAv" : ""), role: "tab", "aria-selected": C.id === UI.cat ? "true" : "false", "data-cat": C.id, style: { "--c": C.color },
      onclick: () => { setCat(C.id); if(UI.mobile) sheet(null); } },
      el("span", { class: "skCatIco", html: D.iconSvg({ g: C.glyph }) }), el("span", { class: "skCatName" }, C.name), el("small", {}, pr.pct + "%"), bar(pr.pct, C.color)); }));
}
function renderTabs(){
  UI.tabs.replaceChildren(...D.CATS.map((C) => el("button", { class: "skTab" + (C.id === UI.cat ? " on" : ""), role: "tab", "aria-selected": C.id === UI.cat ? "true" : "false", "data-tab": C.id, title: C.name, style: { "--c": C.color },
    onclick: () => setCat(C.id) }, el("span", { class: "skCatIco", html: D.iconSvg({ g: C.glyph }) }), el("span", { class: "skTabT" }, C.short))));
}
function renderTreeHead(){
  const p = profile(), C = catOf(UI.cat), pr = progress(p, C.id);
  const hidden = C.nodes.filter((id) => A.visibility(p, id) === "hidden").length;
  UI.treeHead.replaceChildren(el("b", { style: { color: C.color } }, C.name), el("span", { class: "skTreeBlurb" }, C.blurb),
    el("span", { class: "skTreePct" }, pr.owned + "/" + pr.nodes + " skills · " + pr.pct + "%" + (hidden ? " · " + hidden + " hidden" : "")));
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

// ---------------------------------------------------------------- builds, presets, compare, reset
function renderBuilds(){
  const p = profile(), S = p.skills, list = A.builds(p);
  const rows = list.map((b) => el("div", { class: "skBRow" + (b.active ? " on" : "") + (UI.preview === b.i ? " skPrev" : ""), "data-build": b.i },
    el("span", { class: "skBN" }, b.name), el("small", {}, b.spent + " SP"),
    b.active ? el("span", { class: "skBAct" }, "in use") : el("button", { class: "skMini", "data-bswitch": b.i, onclick: () => doSwitch(b.i) }, "Switch"),
    el("button", { class: "skMini", "data-bprev": b.i, "aria-label": "Preview " + b.name, onclick: () => togglePreview(b.i) }, UI.preview === b.i ? "Hide" : "Preview"),
    el("button", { class: "skMini", "data-bren": b.i, "aria-label": "Rename " + b.name, onclick: () => renameUI(b.i) }, "Rename"),
    !b.active && list.length > 1 ? el("button", { class: "skMini skDanger", "data-bdel": b.i, "aria-label": "Delete " + b.name, onclick: () => delUI(b.i) }, "\u2715") : null));
  UI.bEl.replaceChildren(el("h4", {}, "Builds ", el("small", {}, list.length + "/" + D.ECON.buildSlots)), ...rows,
    el("div", { class: "skBBtns" },
      list.length < D.ECON.buildSlots ? el("button", { class: "skBtn", "data-bnew": "1", onclick: () => { const r = A.saveBuild(p, list.length, "Build " + (list.length + 1)); r.ok ? (note("Saved a copy of your tree as a new build"), renderAll()) : note(r.why, "warn"); } }, "Save as new") : null,
      list.length >= 2 ? el("button", { class: "skBtn", "data-bcmp": "1", onclick: () => compareUI() }, "Compare") : null,
      el("button", { class: "skBtn", "data-presets": "1", onclick: () => presetsUI() }, "Presets"),
      el("button", { class: "skBtn skDanger", "data-reset": "1", onclick: () => resetUI() }, "Reset tree")));
  void S;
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
function togglePreview(i){ UI.preview = UI.preview === i ? null : i; renderTop(); renderBuilds(); renderPrevBar(); dirty(); }
function renderPrevBar(){
  const p = profile();
  if(UI.preview == null){ UI.prevBar.replaceChildren(); UI.prevBar.classList.remove("on"); return; }
  const b = p.skills.builds[UI.preview], ck = A.checkSet(p, b.nodes);
  UI.prevBar.classList.add("on");
  UI.prevBar.replaceChildren(el("span", {}, `Preview: ${b.name} (${ck.cost} SP)` + (ck.ok ? "" : " · does not fit your progress")),
    el("button", { class: "skMini", onclick: () => togglePreview(UI.preview) }, "Close"));
}
function modal(titleText, body, buttons){
  closeModal();
  const box = el("div", { class: "skModal", role: "alertdialog", "aria-label": titleText }, el("h3", {}, titleText), body, el("div", { class: "skModalBtns" }, ...buttons));
  UI.modal = el("div", { class: "skModalWrap", onclick: (e) => { if(e.target === UI.modal) closeModal(); } }, box);
  UI.root.append(UI.modal); return box;
}
function closeModal(){ if(UI && UI.modal){ try { UI.modal.remove(); } catch (e) {} UI.modal = null; } }
function renameUI(i){
  const p = profile(), b = p.skills.builds[i];
  const inp = el("input", { class: "skInput", value: b.name, maxlength: "24", "aria-label": "Build name" }); inp.value = b.name;
  modal("Rename build", inp, [el("button", { class: "skBtn", onclick: closeModal }, "Cancel"),
    el("button", { class: "skBtn skPrimary", "data-ok": "1", onclick: () => { const r = A.renameBuild(p, i, inp.value); if(r.ok){ closeModal(); renderAll(); } else note(r.why, "warn"); } }, "Save")]);
  later(() => { try { inp.focus(); } catch (e) {} }, 0);
}
function delUI(i){
  const p = profile(), b = p.skills.builds[i];
  modal("Delete build?", el("p", {}, `${b.name} will be removed. Your current tree is not changed.`), [el("button", { class: "skBtn", onclick: closeModal }, "Cancel"),
    el("button", { class: "skBtn skDanger", "data-ok": "1", onclick: () => { const r = A.deleteBuild(p, i); closeModal(); if(r.ok){ if(UI.preview === i) UI.preview = null; renderAll(); } else note(r.why, "warn"); } }, "Delete")]);
}
function fxRows(list){ return list.map(([k, a, b]) => el("div", { class: "skCmpRow" + (a > b ? " skA" : b > a ? " skB" : "") }, el("span", {}, D.EFFECTS[k].label), el("b", {}, a ? A.fxLine(k, a).replace(" " + D.EFFECTS[k].label, "") : "-"), el("b", {}, b ? A.fxLine(k, b).replace(" " + D.EFFECTS[k].label, "") : "-"))); }
function compareUI(a, b){
  const p = profile(), S = p.skills; a = a ?? S.act; b = b ?? (S.act === 0 ? 1 : 0);
  const pick = (cur, set) => { const s = el("select", { class: "skSel", onchange: (e) => set(+e.target.value) }, ...S.builds.map((x, i) => el("option", { value: i, selected: i === cur }, x.name))); s.value = String(cur); return s; };
  const C = A.compareBuilds(p, a, b);
  UI.cmp = { a, b, res: C };
  const body = el("div", { class: "skCmp" },
    el("div", { class: "skCmpHead" }, el("span", {}, ""), pick(a, (v) => compareUI(v, b)), pick(b, (v) => compareUI(a, v))),
    el("div", { class: "skCmpRow skCmpSP" }, el("span", {}, "Skill Points"), el("b", {}, String(C.a.spent)), el("b", {}, String(C.b.spent))),
    el("div", { class: "skCmpRow" }, el("span", {}, "Skills"), el("b", {}, String(C.a.count)), el("b", {}, String(C.b.count))),
    ...fxRows(C.fx.filter(([k]) => !k.startsWith("attr."))),
    ...fxRows(C.fx.filter(([k]) => k.startsWith("attr."))),
    el("p", { class: "skMuted" }, `Only in ${S.builds[a].name}: ${C.onlyA.length} · only in ${S.builds[b].name}: ${C.onlyB.length} · different ranks: ${C.ranks.length}`));
  modal("Compare builds", body, [el("button", { class: "skBtn", onclick: () => { closeModal(); UI.cmp = null; } }, "Close")]);
}
function presetsUI(){
  const p = profile(), S = p.skills;
  const list = el("div", { class: "skPresets" }, ...D.PRESETS.map((P) => { const r = A.presetNodes(p, P.id);
    return el("div", { class: "skPreset", "data-preset": P.id }, el("b", {}, P.name), el("small", {}, P.desc), el("span", { class: "skMuted" }, `${Object.keys(r.nodes).length} skills · ${r.spent} SP with your progress`),
      el("button", { class: "skMini", "data-papply": P.id, onclick: () => {
        const slot = S.builds.length < D.ECON.buildSlots ? S.builds.length : S.builds.findIndex((b, i) => i !== S.act);
        const res = A.applyPreset(p, P.id, slot);
        closeModal(); if(res.ok){ note(`${P.name} applied (${res.cost} SP), saved as a build`); A.after(p); renderAll(); } else note(res.why, "warn"); } }, "Apply")); }));
  modal("Build presets", el("div", {}, el("p", { class: "skMuted" }, "A preset fills a new build slot as far as your level, gates and Skill Points allow, then switches to it. Your current tree stays saved in its own slot."), list),
    [el("button", { class: "skBtn", onclick: closeModal }, "Close")]);
}
function resetUI(){
  const p = profile(), cost = A.respecCost(p), S = p.skills;
  const body = el("div", {}, el("p", {}, `Refund all ${num(S.spent)} spent Skill Points (attributes included) so you can plan again.`),
    el("p", { class: cost ? "skWarn" : "skGold" }, cost ? `This reset costs ${cost.toLocaleString()} ryo (you have ${Math.floor(num(p.ryo)).toLocaleString()}).` : `This reset is free (${S.free} free reset${S.free === 1 ? "" : "s"} left).`),
    el("p", { class: "skMuted" }, "Resets and build switches are blocked during a fight."),
    A.jutsuSpent(p) || Object.keys(S.jn || {}).length ? el("p", { class: "skMuted" }, `Learned techniques (${Object.keys(S.jn || {}).length}) stay learned and are not refunded.`) : null);
  modal("Reset the Skill Tree?", body, [el("button", { class: "skBtn", onclick: closeModal }, "Cancel"),
    el("button", { class: "skBtn skDanger", "data-ok": "1", onclick: () => { const r = A.respec(p); closeModal(); if(r.ok){ note(`Tree reset: ${r.refund} Skill Points refunded`); A.after(p); renderAll(); } else note(r.why, "warn"); } }, cost ? `Reset for ${cost.toLocaleString()} ryo` : "Reset for free")]);
}

// ---------------------------------------------------------------- details panel
function reqList(p, n){
  const S = p.skills, out = [];
  for(const r of n.req){ const q = D.parseReq(r), m = D.NODES[q.id]; if(!m) continue;
    out.push({ ok: A.rankOf(S, q.id) >= q.rank, t: m.name + (q.rank > 1 ? " rank " + q.rank : "") + (m.cat !== n.cat ? " (" + catOf(m.cat).name + ")" : ""), id: q.id }); }
  if(n.any && n.anyN){ const have = n.any.filter((q) => A.rankOf(S, q) >= 1).length; out.push({ ok: have >= n.anyN, t: `Any ${n.anyN} of: ${n.any.map((q) => D.NODES[q].name).join(", ")} (${have})` }); }
  return out;
}
function gateList(p, n){
  const out = [], r = A.rankOf(p.skills, n.id), lvl = D.lvlOf(n, r + 1);
  if(r < n.max) out.push({ ok: num(p.level, 1) >= lvl, t: "Level " + lvl + (r ? " for rank " + (r + 1) : "") });
  if(n.gate && n.gate.sage) out.push({ ok: A.sageTier(p) >= n.gate.sage, t: `Sage progress ${n.gate.sage} (you: ${A.sageTier(p)})` });
  if(n.gate && n.gate.bl) out.push({ ok: D.blOk(n.gate, p.clan), t: n.gate.bl.includes("*") ? "Clans without their own branch only" : `${n.gate.bl.map(title).join(" / ")} bloodline only` });
  if(n.gate && n.gate.reb) out.push({ ok: num(p.reb) >= n.gate.reb, t: "Rebirth " + n.gate.reb });
  const R = D.RARITY[n.rar]; if(R.reb) out.push({ ok: num(p.reb) >= R.reb || num(p.level, 1) >= R.orLvl, t: `Mythic: a rebirth or level ${R.orLvl}` });
  if(n.excl){ const other = D.ORDER.filter((id) => D.NODES[id].excl === n.excl && id !== n.id); out.push({ ok: !other.some((id) => A.rankOf(p.skills, id) > 0), t: "Choice: only one of " + [n.name, ...other.map((id) => D.NODES[id].name)].join(" / ") }); }
  return out;
}
function renderInfo(){
  const p = profile(), id = UI.sel;
  if(!id){
    const C = catOf(UI.cat), pr = progress(p, C.id), per = spentPer(p)[C.id] || 0;
    UI.info.replaceChildren(el("div", { class: "skInfoEmpty" }, el("span", { class: "skBigIco", style: { color: C.color }, html: D.iconSvg({ g: C.glyph }) }), el("h3", {}, C.name), el("p", {}, C.blurb),
      el("div", { class: "skKv" }, el("span", {}, "Skills"), el("b", {}, pr.owned + " / " + pr.nodes)), el("div", { class: "skKv" }, el("span", {}, "Mastered"), el("b", {}, String(pr.mastered))),
      el("div", { class: "skKv" }, el("span", {}, "SP spent here"), el("b", {}, String(per))), bar(pr.pct, C.color),
      el("p", { class: "skMuted" }, UI.mobile ? "Tap a skill to see what it does." : "Click a skill to see what it does. Drag to pan, scroll to zoom.")));
    return;
  }
  const n = D.NODES[id], S = p.skills, r = A.rankOf(S, id), st = stateOf(p, id), vis = A.visibility(p, id), C = catOf(n.cat), R = D.RARITY[n.rar];
  if(n.jutsu && vis !== "sealed"){ jutsuInfo(p, n, st, C, R); return; }
  if(vis === "sealed" && n.grantOnly){
    UI.info.replaceChildren(el("div", { class: "skInfoHead skSealed" }, el("span", { class: "skBigIco" }, "?"), el("div", {}, el("h3", {}, "Sealed technique"), el("span", { class: "skRarTag", style: { color: R.color } }, R.name))),
      el("p", {}, `A sealed technique rests here. It cannot be bought: ${n.via} teaches it, and then it is written into your tree for free.`));
    return;
  }
  if(vis === "sealed"){
    UI.info.replaceChildren(el("div", { class: "skInfoHead skSealed" }, el("span", { class: "skBigIco" }, "?"), el("div", {}, el("h3", {}, "Hidden path"), el("span", { class: "skRarTag", style: { color: R.color } }, R.name))),
      el("p", {}, "An advanced technique lies beyond this point. Learn its prerequisites to reveal it."), el("h4", {}, "Reveal by learning"), reqUl(reqList(p, n)));
    return;
  }
  const next = D.nextFx(n, r), cost = r < n.max ? D.costOf(n, r + 1) : 0, cb = r < n.max ? A.canBuy(p, id, 1) : { ok: false, why: "Mastered" };
  const ranks = el("div", { class: "skRanks", "aria-label": "Rank " + r + " of " + n.max }, ...Array.from({ length: n.max > 12 ? 0 : n.max }, (_, i) => el("i", { class: i < r ? "on" : i === r ? "next" : "" })));
  const perRank = n.max > 1 && n.max <= 12 ? el("div", { class: "skRankTable" }, ...Array.from({ length: n.max }, (_, i) => {
    const f = n.rk ? n.rk[i] : n.fx; return el("div", { class: "skRT" + (i < r ? " on" : i === r ? " next" : "") }, el("span", {}, "R" + (i + 1)), el("span", {}, A.fxText(f)), el("small", {}, D.costOf(n, i + 1) + " SP · Lv " + D.lvlOf(n, i + 1))); })) : null;
  const btnText = r >= n.max ? "Mastered" : UI.confirm ? `Confirm: spend ${cost} SP` : r ? `Upgrade to rank ${r + 1} · ${cost} SP` : `Learn · ${cost} SP`;
  const buyBtn = el("button", { class: "skBuy" + (UI.confirm ? " skConfirm" : "") + (cb.ok ? "" : " skNo"), "data-buy": id, disabled: !cb.ok, "aria-disabled": cb.ok ? "false" : "true", onclick: () => buyClick() }, btnText);
  UI.info.replaceChildren(
    el("div", { class: "skInfoHead skSt_" + st + " skRar_" + n.rar, style: { "--c": C.color, "--r": R.color } }, el("span", { class: "skBigIco", html: D.iconSvg(n) }),
      el("div", {}, el("h3", {}, n.name), el("span", { class: "skRarTag", style: { color: R.color } }, R.name), el("span", { class: "skCatTag" }, C.name + " · " + brName(n)))),
    el("p", { class: "skDesc" }, n.desc),
    el("div", { class: "skKv" }, el("span", {}, "Rank"), el("b", {}, r + " / " + n.max)), ranks,
    r < n.max ? el("div", { class: "skKv" }, el("span", {}, "Cost"), el("b", { class: "skGold" }, cost + " SP")) : null,
    r < n.max ? el("div", { class: "skKv" }, el("span", {}, "Required level"), el("b", {}, String(D.lvlOf(n, r + 1)))) : null,
    r < n.max ? el("div", { class: "skNext" }, el("h4", {}, r ? `Rank ${r} \u2192 ${r + 1}` : "Learning gives"), el("p", {}, A.fxText(next))) : null,
    r ? el("div", { class: "skNow" }, el("h4", {}, "Now"), el("p", {}, A.fxText(D.rankFx(n, r)))) : null,
    perRank,
    n.req.length || n.any ? el("div", {}, el("h4", {}, "Prerequisites"), reqUl(reqList(p, n))) : null,
    el("div", {}, el("h4", {}, "Requirements"), reqUl(gateList(p, n))),
    n.gate && n.gate.bl && r && !A.active(p, n) ? el("p", { class: "skWarn" }, "Dormant: this bloodline is not your clan now.") : null,
    capNote(p, n),
    el("div", { class: "skBuyRow" }, buyBtn, UI.confirm ? el("button", { class: "skBtn", "data-cancel": "1", onclick: () => { UI.confirm = 0; renderInfo(); } }, "Cancel") : null,
      !cb.ok && r < n.max ? el("p", { class: "skWhy" }, cb.why) : null));
}
// a learnable technique: what it is, how it is learned, and the one-time price
const jdefOf = (id) => { try { const c = W.__SL2cctx && W.__SL2cctx(); return c && c.JUTSU && c.JUTSU[id] || null; } catch (e) { return null; } };
function jutsuInfo(p, n, st, C, R){
  const J = jdefOf(n.jutsu), how = A.jutsuHow(p, n.id), cost = D.costOf(n, 1), cb = how ? { ok: false, why: "Learned" } : A.canBuy(p, n.id, 1);
  const name = J && J.name || n.name;
  const howTxt = how === "bought" ? `Learned with ${p.skills.jb[n.id]} Skill Points.` : how === "affinity" ? `Known through your ${title(n.jel)} affinity.` : how === "free" ? "Learned for free (the game taught it)." : null;
  const btnText = how ? "Learned" : UI.confirm ? `Confirm: spend ${cost} SP` : `Learn technique · ${cost} SP`;
  const gl = [];
  if(!n.grantOnly) gl.push({ ok: num(p.level, 1) >= D.lvlOf(n, 1), t: "Level " + D.lvlOf(n, 1) });
  if(n.gate && n.gate.el) gl.push({ ok: Array.isArray(p.elements) && p.elements.includes(n.gate.el), t: `${title(n.gate.el)} affinity` });
  UI.info.replaceChildren(
    el("div", { class: "skInfoHead skSt_" + st + " skRar_" + n.rar, style: { "--c": C.color, "--r": R.color } }, el("span", { class: "skBigIco", html: D.iconSvg(n) }),
      el("div", {}, el("h3", {}, name), el("span", { class: "skRarTag", style: { color: R.color } }, R.name), el("span", { class: "skCatTag" }, C.name + " · " + brName(n) + " · Technique"))),
    el("p", { class: "skDesc" }, J && J.desc ? J.desc : n.desc),
    el("p", { class: "skMuted" }, n.desc),
    howTxt ? el("p", { class: "skGold" }, howTxt) : el("div", { class: "skKv" }, el("span", {}, "Cost (once)"), el("b", { class: "skGold" }, n.grantOnly ? "Not for sale" : cost + " SP")),
    !how && n.via && !n.grantOnly ? el("div", { class: "skKv" }, el("span", {}, "Or free at"), el("b", {}, n.via)) : null,
    n.req.length && !n.grantOnly ? el("div", {}, el("h4", {}, "Prerequisites"), reqUl(reqList(p, n))) : null,
    gl.length ? el("div", {}, el("h4", {}, "Requirements"), reqUl(gl)) : null,
    el("p", { class: "skMuted" }, "A learned technique is yours for good: a tree reset never takes it back or refunds it, and it stays learned in every build."),
    how || n.grantOnly ? null : el("div", { class: "skBuyRow" }, el("button", { class: "skBuy" + (UI.confirm ? " skConfirm" : "") + (cb.ok ? "" : " skNo"), "data-buy": n.id, disabled: !cb.ok, "aria-disabled": cb.ok ? "false" : "true", onclick: () => buyClick() }, btnText),
      UI.confirm ? el("button", { class: "skBtn", "data-cancel": "1", onclick: () => { UI.confirm = 0; renderInfo(); } }, "Cancel") : null,
      !cb.ok ? el("p", { class: "skWhy" }, cb.why) : null));
}
function capNote(p, n){
  const keys = Object.keys(D.rankFx(n, n.max)).filter((k) => !k.startsWith("attr."));
  const hit = keys.filter((k) => A.raw(k, p) >= D.EFFECTS[k].cap - 1e-9 && A.raw(k, p) > 0);
  return hit.length ? el("p", { class: "skMuted" }, "At the cap: " + hit.map((k) => D.EFFECTS[k].label).join(", ") + ". More ranks add nothing there.") : null;
}
const reqUl = (list) => el("ul", { class: "skReq" }, ...list.map((x) => el("li", { class: x.ok ? "ok" : "no", onclick: x.id ? () => select(x.id) : null }, el("i", {}, x.ok ? "\u2713" : "\u2715"), x.t)));
function buyClick(){
  const p = profile(), id = UI.sel; if(!id) return;
  const c = A.canBuy(p, id, 1); if(!c.ok){ note(c.why, "warn"); return; }
  if(!UI.confirm){ UI.confirm = 1; renderInfo(); return; }
  const r = A.buy(p, id, 1); UI.confirm = 0;
  if(!r.ok){ note(r.why, "warn"); renderInfo(); return; }
  const n = D.NODES[id];
  burst(n);
  if(n.jutsu){ note(`New technique: ${(jdefOf(n.jutsu) || n).name}. Equip it in Jutsu.`); A.after(p); renderAll(); return; }
  note(r.rank === 1 ? `Learned ${n.name}` : r.rank >= n.max ? `${n.name} mastered` : `${n.name} rank ${r.rank}`);
  // newly revealed hidden paths
  for(const q of D.CAT[n.cat].nodes) if(D.NODES[q].hidden && A.visibility(p, q) === "shown" && !(UI.revealed && UI.revealed.has(q))){ (UI.revealed = UI.revealed || new Set()).add(q); note(`Hidden path revealed: ${D.NODES[q].name}`, "good"); }
  A.after(p); renderAll();
}

// ---------------------------------------------------------------- canvas: view, pan / zoom, drawing
function sizeCanvas(){
  // up103h: measure the frame the canvas fills, never the canvas itself (its own size is the 300x150 default until the
  // stylesheet applies), and do it again whenever that frame changes size. Returns true when the size changed.
  const cv = UI.cv, dpr = clamp(num(W.devicePixelRatio, 1), 1, 2), wr = cv.parentNode;
  let w = Math.round(num(wr && wr.clientWidth)), h = Math.round(num(wr && wr.clientHeight));
  if(!(w > 0 && h > 0)){ const ww = num(W.innerWidth, 1280), hh = num(W.innerHeight, 800); w = UI.mobile ? ww : Math.max(320, ww - 300 - 340); h = Math.max(240, hh - (UI.mobile ? 150 : 170)); }
  if(w === UI.vw && h === UI.vh && dpr === UI.dpr) return false;
  UI.vw = w; UI.vh = h; UI.dpr = dpr;
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  for(const k of Object.keys(UI.views)) if(UI.views[k].auto) delete UI.views[k];   // fitted views are fitted again to the new size
  return true;
}
const view = () => UI.views[UI.cat] || resetView();
function fitScale(){ const C = catOf(UI.cat); return clamp(Math.min(UI.vw / C.w, UI.vh / C.h) * .96, .3, 1.2); }   // never smaller than readable: pan for the rest
function resetView(){
  const C = catOf(UI.cat), s = UI.mobile ? clamp(Math.min(UI.vw / C.w, 1) * .98, .35, 1) : fitScale();
  UI.views[UI.cat] = { s, tx: (UI.vw - C.w * s) / 2, ty: UI.mobile ? 8 : Math.max(8, (UI.vh - C.h * s) / 2), auto: true };
  dirty(); return UI.views[UI.cat];
}
function centerTree(){
  const v = view(), p = profile(), C = catOf(UI.cat);
  // centre on the owned / available frontier when there is one, else the whole tree
  const ids = C.nodes.filter((id) => stateOf(p, id) !== "locked" && A.visibility(p, id) === "shown");
  let cx = C.w / 2, cy = C.h / 2;
  if(UI.sel){ cx = D.NODES[UI.sel].x; cy = D.NODES[UI.sel].y; }
  else if(ids.length){ cx = ids.reduce((s, id) => s + D.NODES[id].x, 0) / ids.length; cy = ids.reduce((s, id) => s + D.NODES[id].y, 0) / ids.length; }
  v.auto = false; v.tx = UI.vw / 2 - cx * v.s; v.ty = UI.vh / 2 - cy * v.s; dirty();
}
function zoomBy(f, ax, ay){
  const v = view(); v.auto = false; ax = ax ?? UI.vw / 2; ay = ay ?? UI.vh / 2;
  const s = clamp(v.s * f, .12, 2.2); const k = s / v.s; v.tx = ax - (ax - v.tx) * k; v.ty = ay - (ay - v.ty) * k; v.s = s; dirty();
}
function toWorld(x, y){ const v = view(); return [(x - v.tx) / v.s, (y - v.ty) / v.s]; }
function local(e){ let r = null; try { r = UI.cv.getBoundingClientRect && UI.cv.getBoundingClientRect(); } catch (er) {} const kx = r && r.width > 0 && UI.vw ? UI.vw / r.width : 1, ky = r && r.height > 0 && UI.vh ? UI.vh / r.height : 1; return [(num(e.clientX) - (r ? r.left : 0)) * kx, (num(e.clientY) - (r ? r.top : 0)) * ky]; }
export function nodeAt(x, y){
  const [wx, wy] = toWorld(x, y), p = profile(); let best = null, bd = 1e9;
  for(const id of catOf(UI.cat).nodes){ if(A.visibility(p, id) === "hidden") continue; const n = D.NODES[id], d = Math.hypot(n.x - wx, n.y - wy), r = D.radius(n) + 8; if(d < r && d < bd){ bd = d; best = id; } }
  return best;
}
function panZoom(){
  const cv = UI.cv;
  cv.addEventListener("pointerdown", (e) => { claim(); try { cv.setPointerCapture && cv.setPointerCapture(e.pointerId); } catch (er) {} const [x, y] = local(e); UI.ptr.set(e.pointerId, { x, y, sx: x, sy: y, moved: 0 }); });
  cv.addEventListener("pointermove", (e) => {
    const P = UI.ptr.get(e.pointerId), [x, y] = local(e);
    if(!P){ const h = nodeAt(x, y); if(h !== UI.hover){ UI.hover = h; cv.style.cursor = h ? "pointer" : "grab"; dirty(); } return; }
    const v = view();
    if(UI.ptr.size >= 2){
      const pts = [...UI.ptr.values()], o = pts.find((q) => q !== P), d0 = Math.hypot(P.x - o.x, P.y - o.y), d1 = Math.hypot(x - o.x, y - o.y);
      if(d0 > 4) zoomBy(d1 / d0, (x + o.x) / 2, (y + o.y) / 2);
    } else { v.tx += x - P.x; v.ty += y - P.y; if(x !== P.x || y !== P.y) v.auto = false; dirty(); }
    P.moved += Math.abs(x - P.x) + Math.abs(y - P.y); P.x = x; P.y = y;
  });
  const up = (e) => { const P = UI.ptr.get(e.pointerId); UI.ptr.delete(e.pointerId); if(P && P.moved < 8 && !UI.ptr.size){ const id = nodeAt(P.sx, P.sy); if(id) select(id); else if(UI.sel){ UI.sel = null; UI.confirm = 0; renderInfo(); dirty(); } } };
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", (e) => UI.ptr.delete(e.pointerId));
  cv.addEventListener("wheel", (e) => { e.preventDefault && e.preventDefault(); const [x, y] = local(e); zoomBy(num(e.deltaY) < 0 ? 1.12 : 1 / 1.12, x, y); }, { passive: false });
  cv.addEventListener("dblclick", (e) => { const [x, y] = local(e); const id = nodeAt(x, y); if(id){ select(id); buyClick(); } });
}
function dirty(){ if(!UI || !UI.open) return; UI.dirty = true; if(!UI.rafId){ UI.rafId = raf(frame); } }
function frame(t){
  if(!UI || !UI.open){ return; } UI.rafId = 0;
  if(sizeCanvas()) UI.dirty = true;   // up103h: the frame changed size (stylesheet applied, window or browser zoom changed)
  const now = num(t, nowMs());
  if(UI.dirty || UI.animOn){ if(UI.dirty || now - UI.lastAnim >= 33){ UI.lastAnim = now; UI.dirty = false; draw(now); } }
  if(UI.animOn || UI.fx.length) UI.rafId = raf(frame);
}
const PATHS = {};
function glyphPath(g){ if(PATHS[g] !== undefined) return PATHS[g]; try { PATHS[g] = typeof W.Path2D === "function" ? new W.Path2D(D.GLYPH[g] || D.GLYPH.star) : null; } catch (e) { PATHS[g] = null; } return PATHS[g]; }
function burst(n){ if(reduced()) return; UI.fx.push({ x: n.x, y: n.y, t0: nowMs(), c: D.RARITY[n.rar].color }); dirty(); }
function call(ctx, m, ...a){ try { const f = ctx[m]; if(typeof f === "function") return f.apply(ctx, a); } catch (e) {} return undefined; }
function set(ctx, k, v){ try { ctx[k] = v; } catch (e) {} }
const STATE_COL = { locked: "#46506a", available: "#7fc8ff", unlocked: "#e8c25a", maxed: "#ffd86b" };
export function draw(now){
  const ctx = UI.cv.getContext && UI.cv.getContext("2d"); if(!ctx) return;
  now = num(now, nowMs());
  const p = profile(), S = p.skills, C = catOf(UI.cat), v = view(), dpr = UI.dpr || 1, red = reduced();
  const pv = UI.preview != null && S.builds[UI.preview] ? S.builds[UI.preview].nodes : null;
  const rk = (id) => pv && !D.NODES[id].jutsu ? Math.max(0, Math.floor(num(pv[id]))) : A.rankOf(S, id);   // learned jutsu are not part of builds
  call(ctx, "setTransform", dpr, 0, 0, dpr, 0, 0);
  call(ctx, "clearRect", 0, 0, UI.vw, UI.vh);
  // view rectangle in world units (culling)
  const x0 = -v.tx / v.s - 60, y0 = -v.ty / v.s - 60, x1 = (UI.vw - v.tx) / v.s + 60, y1 = (UI.vh - v.ty) / v.s + 60;
  const inView = (n) => n.x > x0 && n.x < x1 && n.y > y0 && n.y < y1;
  call(ctx, "setTransform", dpr * v.s, 0, 0, dpr * v.s, dpr * v.tx, dpr * v.ty);
  // branch columns
  set(ctx, "fillStyle", "rgba(120,150,220,0.035)");
  C.br.forEach((b, i) => { if(i % 2) call(ctx, "fillRect", D.LAYOUT.left + i * (C.col || D.LAYOUT.col), 0, (C.col || D.LAYOUT.col), C.h); });
  if(v.s > .32){ set(ctx, "font", "600 13px system-ui, sans-serif"); set(ctx, "textAlign", "center"); set(ctx, "fillStyle", "rgba(200,214,255,0.55)");
    C.br.forEach((b, i) => call(ctx, "fillText", b[1].toUpperCase(), D.LAYOUT.left + (i + .5) * (C.col || D.LAYOUT.col), 40)); }
  const vis = {}; for(const id of C.nodes) vis[id] = A.visibility(p, id);
  const dim = (n) => !passFilter(p, n);
  // links, batched by look: locked / available / owned (animated)
  let nl = 0, culled = 0, ownedOnScreen = 0;
  const batches = { lock: [], av: [], own: [] };
  for(const id of C.nodes){
    const n = D.NODES[id]; if(vis[id] === "hidden") continue;
    for(const r of [...n.req, ...(n.any || [])]){
      const q = D.parseReq(r).id, m = D.NODES[q]; if(!m || m.cat !== C.id || vis[q] === "hidden") continue;
      if(!inView(n) && !inView(m)){ culled++; continue; }
      const a = rk(q) > 0, b = rk(id) > 0;
      (a && b ? batches.own : a ? batches.av : batches.lock).push([m, n, !!(n.any && n.any.includes(q))]); nl++;
    }
  }
  const pathLinks = (list) => { call(ctx, "beginPath"); for(const [m, n] of list){ const my = (m.y + n.y) / 2; call(ctx, "moveTo", m.x, m.y); call(ctx, "bezierCurveTo", m.x, my, n.x, my, n.x, n.y); } };
  set(ctx, "lineCap", "round");
  if(batches.lock.length){ pathLinks(batches.lock); set(ctx, "strokeStyle", "rgba(90,104,140,0.45)"); set(ctx, "lineWidth", 2); call(ctx, "setLineDash", [5, 7]); call(ctx, "stroke"); call(ctx, "setLineDash", []); }
  if(batches.av.length){ pathLinks(batches.av); set(ctx, "strokeStyle", "rgba(127,200,255,0.55)"); set(ctx, "lineWidth", 2.5); call(ctx, "stroke"); }
  if(batches.own.length){
    ownedOnScreen = batches.own.length;
    pathLinks(batches.own); set(ctx, "strokeStyle", C.color); set(ctx, "globalAlpha", .28); set(ctx, "lineWidth", 9); call(ctx, "stroke");
    set(ctx, "globalAlpha", 1); set(ctx, "lineWidth", 3); set(ctx, "strokeStyle", C.color); call(ctx, "stroke");
    if(!red){ pathLinks(batches.own); set(ctx, "strokeStyle", "rgba(255,255,255,0.85)"); set(ctx, "lineWidth", 1.6); call(ctx, "setLineDash", [3, 18]); set(ctx, "lineDashOffset", -((now / 40) % 21)); call(ctx, "stroke"); call(ctx, "setLineDash", []); }
  }
  // nodes
  let nn = 0;
  const showText = v.s > .5;
  for(const id of C.nodes){
    const n = D.NODES[id], vs = vis[id]; if(vs === "hidden") continue;
    if(!inView(n)){ culled++; continue; } nn++;
    const r = rk(id), st = pv ? (r >= n.max ? "maxed" : r ? "unlocked" : "locked") : stateOf(p, id), R = D.RARITY[n.rar], rad = D.radius(n), sel = UI.sel === id, hov = UI.hover === id;
    const faded = dim(n) && !sel; set(ctx, "globalAlpha", faded ? .22 : 1);
    const legend = R.n >= 4;
    // glow (selected, available pulse, legendary aura)
    if(st === "available" || sel || (legend && r)){
      const pulse = red ? .5 : .5 + .5 * Math.sin(now / 420 + n.x * .01);
      call(ctx, "beginPath"); call(ctx, "arc", n.x, n.y, rad + 7 + (st === "available" ? pulse * 3 : 0), 0, Math.PI * 2);
      set(ctx, "fillStyle", sel ? "rgba(255,255,255,0.16)" : legend && r ? hexA(R.color, .22 + .12 * pulse) : "rgba(127,200,255," + (.1 + .12 * pulse).toFixed(3) + ")"); call(ctx, "fill");
    }
    // body
    call(ctx, "beginPath"); call(ctx, "arc", n.x, n.y, rad, 0, Math.PI * 2);
    set(ctx, "fillStyle", st === "locked" ? "#141a2a" : r ? "#1f2a44" : "#16233c"); call(ctx, "fill");
    set(ctx, "lineWidth", r ? 3.2 : 2.2); set(ctx, "strokeStyle", vs === "sealed" ? "#5a4a7a" : st === "locked" ? STATE_COL.locked : r ? R.color : STATE_COL.available); call(ctx, "stroke");
    if(legend){ call(ctx, "beginPath"); call(ctx, "arc", n.x, n.y, rad - 5, 0, Math.PI * 2); set(ctx, "lineWidth", 1); set(ctx, "strokeStyle", hexA(R.color, st === "locked" ? .35 : .8)); call(ctx, "stroke");
      if(r && !red){ const a0 = (now / 900) % (Math.PI * 2); call(ctx, "beginPath"); call(ctx, "arc", n.x, n.y, rad + 4, a0, a0 + 1.4); set(ctx, "lineWidth", 2.2); set(ctx, "strokeStyle", R.color); call(ctx, "stroke"); } }
    if(n.excl){ call(ctx, "beginPath"); call(ctx, "moveTo", n.x, n.y - rad - 5); call(ctx, "lineTo", n.x + 5, n.y - rad); call(ctx, "lineTo", n.x, n.y - rad + 5); call(ctx, "lineTo", n.x - 5, n.y - rad); set(ctx, "fillStyle", "#c9a0ff"); call(ctx, "fill"); }
    // icon
    if(vs === "sealed"){ set(ctx, "fillStyle", "#8f80b8"); set(ctx, "font", "700 " + Math.round(rad) + "px system-ui"); set(ctx, "textAlign", "center"); set(ctx, "textBaseline", "middle"); call(ctx, "fillText", "?", n.x, n.y + 1); }
    else { const P = glyphPath(n.g), k = rad * 1.1 / 24;
      if(P){ call(ctx, "save"); call(ctx, "translate", n.x - 12 * k, n.y - 12 * k); call(ctx, "scale", k, k); set(ctx, "lineWidth", 1.7); set(ctx, "lineJoin", "round"); set(ctx, "lineCap", "round");
        set(ctx, "strokeStyle", st === "locked" ? "#59627c" : r ? "#fff3cf" : "#cfe6ff"); call(ctx, "stroke", P); call(ctx, "restore"); }
      else { set(ctx, "fillStyle", "#cfe6ff"); set(ctx, "font", "700 11px system-ui"); set(ctx, "textAlign", "center"); set(ctx, "textBaseline", "middle"); call(ctx, "fillText", n.name.slice(0, 2), n.x, n.y); } }
    // learnable technique: a scroll tab on the upper left
    if(n.jutsu && vs !== "sealed"){ const bx = n.x - rad * .72, by = n.y - rad * .72;
      call(ctx, "beginPath"); call(ctx, "arc", bx, by, 9, 0, Math.PI * 2); set(ctx, "fillStyle", r ? "#2a7fd0" : "#0c1222"); call(ctx, "fill");
      set(ctx, "lineWidth", 1); set(ctx, "strokeStyle", r ? "#9fd2ff" : "#3a4a70"); call(ctx, "stroke");
      set(ctx, "strokeStyle", r ? "#ffffff" : "#9fb4d8"); set(ctx, "lineWidth", 1.4); call(ctx, "beginPath"); call(ctx, "moveTo", bx - 4, by - 3); call(ctx, "lineTo", bx + 4, by - 3);
      call(ctx, "moveTo", bx - 4, by); call(ctx, "lineTo", bx + 4, by); call(ctx, "moveTo", bx - 4, by + 3); call(ctx, "lineTo", bx + 2, by + 3); call(ctx, "stroke"); }
    // rank pill
    if(!n.jutsu && (n.max > 1 || r)){ const t = r + "/" + n.max; set(ctx, "font", "700 10px system-ui"); set(ctx, "textAlign", "center"); set(ctx, "textBaseline", "middle");
      call(ctx, "beginPath"); call(ctx, "arc", n.x + rad * .72, n.y + rad * .72, 10, 0, Math.PI * 2); set(ctx, "fillStyle", r >= n.max ? "#e8b93a" : "#0c1222"); call(ctx, "fill");
      set(ctx, "lineWidth", 1); set(ctx, "strokeStyle", "#3a4a70"); call(ctx, "stroke"); set(ctx, "fillStyle", r >= n.max ? "#1b1405" : "#dfe8ff"); call(ctx, "fillText", n.max > 9 && r < 10 ? String(r) : t.length > 4 ? String(r) : t, n.x + rad * .72, n.y + rad * .72 + .5); }
    if(showText || sel || hov){ set(ctx, "font", (sel ? "700 " : "600 ") + "12px system-ui, sans-serif"); set(ctx, "textAlign", "center"); set(ctx, "textBaseline", "top");
      set(ctx, "fillStyle", st === "locked" ? "#7d88a6" : "#e6ecff"); const L = vs === "sealed" ? ["???"] : labelLines(n.name); L.forEach((t, li) => call(ctx, "fillText", t, n.x, n.y + rad + 8 + li * 14)); }
    set(ctx, "globalAlpha", 1);
  }
  // purchase bursts
  UI.fx = UI.fx.filter((f) => now - f.t0 < 900);
  for(const f of UI.fx){ const k = (now - f.t0) / 900; set(ctx, "globalAlpha", 1 - k);
    for(let i = 0; i < 12; i++){ const a = i / 12 * Math.PI * 2, d = 20 + 60 * k; call(ctx, "beginPath"); call(ctx, "arc", f.x + Math.cos(a) * d, f.y + Math.sin(a) * d, 3 * (1 - k) + 1, 0, Math.PI * 2); set(ctx, "fillStyle", f.c); call(ctx, "fill"); }
    call(ctx, "beginPath"); call(ctx, "arc", f.x, f.y, 30 + 50 * k, 0, Math.PI * 2); set(ctx, "lineWidth", 3 * (1 - k)); set(ctx, "strokeStyle", f.c); call(ctx, "stroke"); }
  set(ctx, "globalAlpha", 1);
  UI.animOn = !red && (ownedOnScreen > 0 || C.nodes.some((id) => stateOf(p, id) === "available"));
  UI.frames++; UI.drawn = { nodes: nn, links: nl, culled };
}
// a node name on up to two lines of about 14 characters (word wrap), so neighbours' names never run into each other
const LBL = {};
export function labelLines(name){
  if(LBL[name]) return LBL[name];
  const w = String(name).split(" "), out = [""];
  for(const x of w){ const cur = out[out.length - 1]; if(!cur) out[out.length - 1] = x; else if((cur + " " + x).length <= 14 || out.length >= 2) out[out.length - 1] = cur + " " + x; else out.push(x); }
  if(out[1] && out[1].length > 15) out[1] = out[1].slice(0, 14) + "\u2026";
  return (LBL[name] = out);
}
function hexA(hex, a){ const h = String(hex).replace("#", ""); const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a.toFixed(3)})`; }

// ---------------------------------------------------------------- the Stats tab card
export function statsPanel(){
  const p = profile() || {}; try { A.sync(p); } catch (e) {}
  const a = p.attrs || {}, pr = p.skills ? progress(p) : { owned: 0, nodes: D.ORDER.length, pct: 0 }, sp = p.skills ? specialization(p) : { name: "" };
  return el("div", { class: "skCard", id: "skStatsCard" },
    el("h3", {}, "Skill Tree ", el("span", { class: "pill", style: { background: A.available(p) ? "#ff7a2f" : "" } }, `${A.available(p)} Skill Points`)),
    el("p", { class: "muted" }, `${pr.owned} of ${pr.nodes} skills learned (${pr.pct}%) across 15 trees. ${sp.name}.`),
    el("div", { class: "kv" }, ...["str", "chk", "agi", "vit"].flatMap((k) => [el("b", {}, D.ATTR_NAMES[k]), String(a[k] ?? "")])),
    el("button", { class: "btn primary", "data-skopen": "1", onclick: () => open() }, A.tile + " Open Skill Tree"));
}
