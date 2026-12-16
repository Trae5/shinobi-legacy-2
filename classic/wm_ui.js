// wm_ui.js - up104 Weapon Mastery window: category tabs, LEFT weapon card, CENTER zoom/drag tree (search, filters),
// RIGHT node / art inspector with the unlock button, BOTTOM loadout bar (3 sets x 4 slots, switch, preview, compare),
// resonance stage, achievements, rewards, controls (rebinding), reset. Loaded lazily by wm.js. DOM + SVG only.
let A = null, D = null, K = null;
const W = globalThis, DOC = () => W.document;
const num = (v, d = 0) => { v = Number(v); return Number.isFinite(v) ? v : d; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
let UI = null;
export const stats = { opens: 0, builds: 0, buys: 0, equips: 0, errors: 0 };
export function install(api){ A = api; D = api.DATA; K = api.CORE; W.__slWmUi = { isOpen, open, close, refresh: () => UI && render() }; W.__slWmIcon = artIcon; }
export const isOpen = () => !!(UI && UI.open);

/* ------------------------------------------------------------------ original icons (SVG paths, drawn here) */
const GLYPH = {
  cut: "M6 30 Q18 4 34 8 Q20 12 10 30 Z", line: "M5 33 L33 5 L35 7 L7 35 Z M8 26 l3 3 M14 20 l3 3", thrust: "M4 20 H28 M28 14 L37 20 L28 26 Z M4 17 v6",
  dash: "M6 10 L16 20 L6 30 M16 10 L26 20 L16 30 M26 12 L34 20 L26 28", spin: "M20 6 A14 14 0 1 1 6.5 16 M6 9 v8 h8 M20 34 A14 14 0 0 0 20 6",
  slam: "M20 4 L23 15 L34 12 L26 20 L34 30 L22 25 L20 36 L17 25 L6 30 L13 20 L6 11 L17 15 Z", leap: "M6 32 Q20 0 34 32 M30 26 L34 33 L27 33 M4 36 H36",
  wave: "M4 26 Q20 2 36 26 Q20 12 4 26 Z", throw: "M8 32 L22 18 M22 18 L30 6 L34 10 L22 18 Z M8 32 m-3 -3 a4 4 0 1 0 6 6", flurry: "M6 10 L30 14 M4 20 L34 20 M8 30 L32 26 M10 6 L26 34",
  counter: "M20 4 L33 9 V20 Q33 31 20 36 Q7 31 7 20 V9 Z M12 28 L28 12", blink: "M5 20 h4 M13 20 h4 M21 20 h4 M29 14 L36 20 L29 26", chain: "M4 30 L13 12 L20 26 L27 10 L36 26",
  buff: "M20 4 Q30 16 24 22 Q30 26 20 36 Q10 26 16 22 Q10 16 20 4 Z", mark: "M20 4 V12 M20 28 V36 M4 20 H12 M28 20 H36 M20 13 A7 7 0 1 1 19.9 13 Z",
};
const CATG = {
  katana: "M8 34 L10 32 M10 32 Q26 22 34 4 Q30 20 13 34 Z M7 29 l5 5", dual: "M6 6 L30 30 M34 6 L10 30 M4 28 l6 6 M36 28 l-6 6",
  scythe: "M10 36 L22 6 M22 6 Q34 6 36 18 Q30 10 21 11", spear: "M6 34 L30 10 M30 10 L36 4 L34 12 Z M10 28 l4 4", great: "M17 34 V30 M12 30 H28 M17 30 V8 L20 3 L23 8 V30",
  dagger: "M14 34 L18 26 M12 26 H24 M18 26 L28 6 L22 26", staff: "M8 34 L32 6 M10 28 a3 3 0 1 0 0.1 0 M30 8 a3 3 0 1 0 0.1 0", proj: "M6 34 L18 22 M18 22 L24 10 L28 14 Z M30 26 l4 -4 l2 6 l-6 2 l-4 -6 z",
};
const PASSG = { dmg: "M20 4 L24 16 H16 Z M18 16 V34 H22 V16", crit: "M20 4 L23 16 L36 20 L23 24 L20 36 L17 24 L4 20 L17 16 Z", atk: "M6 12 L16 20 L6 28 M18 12 L28 20 L18 28",
  cdr: "M10 4 H30 L22 20 L30 36 H10 L18 20 Z", armor: "M20 4 L33 9 V20 Q33 31 20 36 Q7 31 7 20 V9 Z", evade: "M4 12 H26 M8 20 H34 M4 28 H24", ls: "M20 4 Q32 22 20 34 Q8 22 20 4 Z",
  res: "M20 4 L34 20 L20 36 L6 20 Z M20 12 L26 20 L20 28 L14 20 Z", spd: "M6 30 L16 10 H26 L22 18 H32 L18 34 Z", def: "M20 6 L32 20 L20 34 L8 20 Z" };
function pathFor(n){ if(!n) return PASSG.def; const a = n.x && n.x.art && D.ARTS[n.x.art]; if(a) return GLYPH[a.arch] || PASSG.def; const k = n.x && n.x.fx && Object.keys(n.x.fx)[0];
  if(n.k === "mod") return "M20 6 V34 M6 20 H34 M11 11 L29 29 M29 11 L11 29"; return PASSG[k] || (k === "sunder" || k === "apen" ? PASSG.crit : k === "combo" ? PASSG.atk : k === "stam" || k === "regen" ? PASSG.res : PASSG.def); }
export function artIcon(artId, size = 28){ const a = D.ARTS[artId]; if(!a) return ""; const c = D.CAT[a.cat]; return `<svg class="wmIco" width="${size}" height="${size}" viewBox="0 0 40 40"><path d="${GLYPH[a.arch] || PASSG.def}" fill="none" stroke="${a.legendary ? "#f1c75b" : c.col}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/></svg>`; }
const catIcon = (c, size = 22, col) => `<svg class="wmIco" width="${size}" height="${size}" viewBox="0 0 40 40"><path d="${CATG[c]}" fill="none" stroke="${col || D.CAT[c].col}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/* ------------------------------------------------------------------ open / close */
const SL = () => W.SL || null, prof = () => A.profile();
function claim(){ const S = SL(); if(!S) return; S.menuOpen = true; try { if(S.input){ S.input.enabled = false; S.input.dragging = false; S.input.wantLock = false; S.input.releaseLock && S.input.releaseLock(); } } catch (e) {}
  try { const d = DOC(); d.pointerLockElement && d.exitPointerLock && d.exitPointerLock(); } catch (e) {} }
export function open(cat){
  const S = SL(), p = prof(); if(!S || !p || !DOC()) return false;
  if(isOpen()){ if(cat) setCat(cat); return true; }
  try { const gm = DOC().querySelector("#gameMenu"); if(gm && S.closeMenu){ S.closeMenu(); gm.remove && gm.remove(); } } catch (e) {}
  K.sync(p); const w = A.equipped(p);
  UI = { open: true, cat: cat || (w && w.cat) || (UI && UI.cat) || "katana", sel: null, s: 1, tx: 0, ty: 0, ptr: new Map(), q: "", filt: "all", tab: "tree", cmp: null, prev: null, confirm: 0, bind: null };
  build(); claim(); stats.opens++;
  for(const t of ["keydown", "keyup", "keypress"]) W.addEventListener(t, onKey, true);
  W.addEventListener("resize", onResize);
  return true;
}
export function close(){
  if(!isOpen()) return false; UI.open = false; try { UI.root.remove(); } catch (e) {}
  for(const t of ["keydown", "keyup", "keypress"]) W.removeEventListener(t, onKey, true); W.removeEventListener("resize", onResize);
  const S = SL(); if(S){ S.menuOpen = false; try { if(S.input){ S.input.enabled = true; } } catch (e) {} }
  try { A.refresh(); W.__SL2saveProfile && W.__SL2saveProfile(); } catch (e) {}
  return true;
}
function onResize(){ if(isOpen()) render(); }
function onKey(ev){
  if(!isOpen()) return; claim(); ev.stopImmediatePropagation && ev.stopImmediatePropagation(); ev.stopPropagation && ev.stopPropagation();
  if(ev.type !== "keydown") return;
  if(UI.bind){ ev.preventDefault && ev.preventDefault(); const c = ev.code || ""; if(c === "Escape"){ UI.bind = null; render(); return; } if(/^(Shift|Alt|Control|Meta)/.test(c)) return;
    const code = (ev.shiftKey ? "Shift+" : "") + c, r = A.rebind(UI.bind, code); UI.msg = r === "ok" ? "Saved: " + A.keyLabel(code) : r === "taken" ? A.keyLabel(code) + " is already a game key" : r === "mine" ? A.keyLabel(code) + " is already a weapon key" : "That key can't be used"; UI.bind = null; render(); return; }
  const t = ev.target; if(t && t.tagName === "INPUT") { if(ev.key === "Escape") { t.blur(); } return; }
  const k = ev.code; if(k === "Escape" || k === A.KEYS().open){ ev.preventDefault && ev.preventDefault(); close(); return; }
  /*ctl186*/if(W.__SL186wm && W.__SL186wm(ev, UI, { zoom, render, fit, applyView, D })) return;/*/ctl186*/
  const i = D.CATS.findIndex(c => c.id === UI.cat);
  if(k === "KeyQ") setCat(D.CATS[(i + D.CATS.length - 1) % D.CATS.length].id); if(k === "KeyE") setCat(D.CATS[(i + 1) % D.CATS.length].id);
  if(k === "Equal" || k === "NumpadAdd") zoom(1.15); if(k === "Minus" || k === "NumpadSubtract") zoom(1 / 1.15); if(k === "Digit0"){ UI.s = 1; UI.tx = UI.ty = 0; applyView(); }
}
function setCat(c){ UI.cat = c; UI.sel = null; UI.s = 1; UI.tx = UI.ty = 0; UI.fitted = 0; UI.cmp = null; UI.prev = null; render(); }

/* ------------------------------------------------------------------ layout */
const mobile = () => num(W.innerWidth, 1280) <= 760 || num(W.innerHeight, 800) <= 500;
function el(tag, cls, html){ const e = DOC().createElement(tag); if(cls) e.className = cls; if(html != null) e.innerHTML = html; return e; }
function build(){ const r = el("div", "wm"); r.id = "slWm"; (DOC().getElementById("ui") || DOC().body).append(r); UI.root = r;
  r.addEventListener("click", onClick); r.addEventListener("input", onInput); r.addEventListener("change", onInput); render(); }
function render(){
  if(!isOpen()) return; stats.builds++;
  const p = prof(), c = UI.cat, Cs = K.cat(p, c), w = A.equipped(p), lv = K.level(Cs), C = D.CAT[c], mob = mobile();
  const r = UI.root; r.dataset.cat = c; r.classList.toggle("mob", mob); r.style.setProperty("--acc", C.col); r.style.setProperty("--acc2", C.glow);
  r.innerHTML = `<div class="wmBg"></div>
  <header class="wmTop"><div class="wmTitle"><b>WEAPON MASTERY</b><span>${esc(C.tag)}</span></div>
    <nav class="wmCats">${D.CATS.map(x => { const L = K.level(K.cat(p, x.id)); return `<button class="wmCat${x.id === c ? " on" : ""}${w && w.cat === x.id ? " eq" : ""}" data-cat="${x.id}" style="--cc:${x.col}" title="${esc(x.name)}">${catIcon(x.id, 22)}<span>${esc(x.short)}</span><i>${D.RANKS[L.rank].slice(0, 3)} ${L.sub}</i></button>`; }).join("")}</nav>
    <button class="wmX" data-act="close" title="Close (Esc)">✕</button></header>
  ${mob ? `<nav class="wmTabs">${["weapon", "tree", "info", "loadout"].map(t => `<button data-tab="${t}" class="${UI.tab === t ? "on" : ""}">${({ weapon: "Weapon", tree: "Tree", info: "Details", loadout: "Loadout" })[t]}</button>`).join("")}</nav>` : ""}
  <main class="wmMain" data-tab="${UI.tab}">
    <aside class="wmLeft">${left(p, c, Cs, w, lv)}</aside>
    <section class="wmCenter"><div class="wmTools"><input class="wmSearch" placeholder="Search skills" value="${esc(UI.q)}"><select class="wmFilt">${[["all", "All"], ["art", "Arts"], ["pass", "Passives"], ["mod", "Modifiers"], ["avail", "Available"], ["owned", "Learned"], ["locked", "Locked"]].map(([v, t]) => `<option value="${v}"${UI.filt === v ? " selected" : ""}>${t}</option>`).join("")}</select>
      <span class="wmSp"><b>${K.spFree(Cs)}</b> Weapon SP</span><button data-act="zin">+</button><button data-act="zout">−</button><button data-act="zfit">Fit</button></div>
      <div class="wmView"><svg class="wmSvg"></svg></div></section>
    <aside class="wmRight">${right(p, c, Cs, w)}</aside>
  </main>
  <footer class="wmBottom">${bottom(p, c, Cs, w, lv)}</footer>${UI.confirm ? confirmBox(p, c) : ""}`;
  tree(p, c, Cs, w); bindView();
}
function bar(v, max){ return `<div class="wmBar"><i style="width:${clamp(max ? 100 * v / max : 100, 0, 100).toFixed(1)}%"></i></div>`; }
function left(p, c, Cs, w, lv){
  const eqHere = w && w.cat === c, item = eqHere ? itemOf(w.id) : null, I = eqHere && w.ident && D.IDENT[w.ident], st = K.stageUnlocked(Cs);
  const t = eqHere ? A.fx(p, w) : K.capped(K.totals(p, c));
  const tot = D.XP_TOTAL, done = Math.min(tot, Cs.xp), nr = K.nextReward(c, Cs);
  const rows = Object.entries(t).filter(([k, v]) => v && D.EFFECTS[k]).map(([k, v]) => `<li><span>${esc(D.EFFECTS[k].label)}</span><b>${D.EFFECTS[k].pct ? (D.EFFECTS[k].neg ? "−" : "+") + Math.round(v * 1000) / 10 + "%" : "+" + v}</b></li>`).join("");
  return `<div class="wmCard ${item ? "r-" + esc(String(item.rarity || "").toLowerCase()) : ""}">
    <div class="wmWpn">${catIcon(c, 54, I ? I.col : null)}</div>
    <div class="wmWn">${eqHere ? esc(item ? item.name : w.id) : `<em>No ${esc(D.CAT[c].name)} equipped</em>`}</div>
    <div class="wmWs">${esc(D.CAT[c].name)}${item && item.rarity ? " · " + esc(item.rarity) : ""}</div>
    ${I ? `<div class="wmIdent" style="--ic:${I.col}"><b>${esc(I.name)}</b><span>${esc(I.passive.name)}: ${esc(I.passive.d)}</span>${I.trait ? `<span class="trait">${esc(I.trait.name)}: ${esc(I.trait.d)}</span>` : ""}</div>` : ""}
    <div class="wmRank"><b>${D.RANKS[lv.rank]}</b> <span>Level ${lv.sub} / 10</span><i>Mastery ${lv.L} / ${D.MAX_LV}</i></div>
    ${bar(lv.into, lv.need)}<div class="wmXp">${lv.need ? `${Math.floor(lv.into).toLocaleString()} / ${lv.need.toLocaleString()} XP · ${Math.ceil(lv.need - lv.into).toLocaleString()} to next` : "Mastery complete"}</div>
    <div class="wmXp">Total progress ${(100 * done / tot).toFixed(1)}%</div>${bar(done, tot)}
    <div class="wmResL"><b>Resonance</b> ${st ? `Stage ${st}: ${esc(D.RES.stages[st - 1].name)}` : "Locked (reach Apprentice)"}${bar(Cs.res.m, D.RES.max)}<span>${esc(D.AWAKEN[c].name)}</span></div>
    ${nr ? `<div class="wmNext">Next reward at <b>${D.RANKS[nr.rank]}</b>: ${nr.list.map(r => esc(r.name)).join(", ")}</div>` : ""}
    <ul class="wmStats">${rows || "<li><span>No weapon bonuses yet</span></li>"}</ul>
    ${!eqHere ? `<div class="wmNote">Equip a ${esc(D.CAT[c].name)} to use these arts. ${esc(weaponsFor(c))}</div>` : ""}
  </div>`;
}
function itemOf(id){ try { const c = A.CORE && W.__SL2cctx && W.__SL2cctx(); return c && c.ITEMS && c.ITEMS[id] || null; } catch (e) { return null; } }
function weaponsFor(c){ const L = Object.entries(D.REGISTRY).filter(([, v]) => v.cat === c).map(([id]) => (itemOf(id) || {}).name).filter(Boolean); return L.length ? "Weapons: " + L.slice(0, 4).join(", ") : ""; }

function right(p, c, Cs, w){
  const id = UI.sel, n = id && D.NODE[id];
  if(!n) return `<div class="wmInfo empty"><h3>${esc(D.CAT[c].name)} tree</h3><p>Select a skill to inspect it. Arts are active abilities you equip in the slots below; passives and modifiers work while a ${esc(D.CAT[c].name)} is equipped.</p>
    <p class="wmLegend"><i class="lg l-own"></i>Learned <i class="lg l-av"></i>Available <i class="lg l-lock"></i>Locked <i class="lg l-leg"></i>Legendary</p>
    <h4>Branches</h4><ul>${D.TREES[c].branches.map(b => `<li>${esc(b)}</li>`).join("")}</ul></div>`;
  const r = K.rankOf(Cs, id), why = {}, ok = K.canBuy(p, c, id, why, w && w.cat === c ? (w.ident || null) : null);
  const art = n.x.art && A.artInfo(n.x.art, Cs), raw = n.x.art && D.ARTS[n.x.art];
  const reqs = n.req.map(q => `<li class="${K.rankOf(Cs, q) ? "ok" : ""}">${esc(D.NODE[q].n)}</li>`).join("");
  const fxl = n.x.fx ? Object.entries(n.x.fx).map(([k, v]) => D.EFFECTS[k] ? `<li>+${D.EFFECTS[k].pct ? Math.round(v * 1000) / 10 + "%" : v} ${esc(D.EFFECTS[k].label)} per rank</li>` : "").join("") : "";
  const modl = n.x.mod ? `<li>Changes: ${n.x.mod.arts.map(a => esc(D.ARTS[a].name)).join(", ")}</li>` + Object.entries(n.x.mod).filter(([k]) => k !== "arts").map(([k, v]) => `<li>${esc(modTxt(k, v))}</li>`).join("") : "";
  const whyT = { rank: `Needs ${D.RANKS[n.rk]} mastery`, req: "Learn the skills before it first", sp: `Needs ${n.c} Weapon SP`, maxed: "Fully learned", weapon: "Equip its weapon to learn it", unknown: "" }[why.r] || "";
  return `<div class="wmInfo ${n.k}${raw && raw.legendary ? " leg" : ""}">
    <div class="wmArt">${art ? artIcon(n.x.art, 72) : `<svg width="72" height="72" viewBox="0 0 40 40"><path d="${pathFor(n)}" fill="none" stroke="var(--acc)" stroke-width="2.4"/></svg>`}</div>
    <h3>${esc(n.n)}</h3><div class="wmKind">${({ root: "Foundation", art: "Weapon art", pass: "Passive", mod: "Art modifier", ult: "Legendary art", cap: "Capstone" })[n.k]} · ${esc(n.b >= 0 && n.b < 5 ? D.TREES[c].branches[n.b] : n.ident ? "Signature" : "Root")}</div>
    <p>${esc(n.x.d || (raw ? artDesc(raw, art) : ""))}</p>
    ${art ? `<ul class="wmNums"><li>Damage <b>${dmgTxt(art)}</b></li><li>Cooldown <b>${art.cdT.toFixed(1)} s</b></li><li>Chakra <b>${art.ckT}</b>${raw.st ? ` · Stamina <b>${raw.st}</b>` : ""}</li>${art.range || art.r || art.len || art.dist ? `<li>Reach <b>${(art.range || art.r || art.len || art.dist).toFixed(1)} m</b></li>` : ""}</ul>` : ""}
    <ul class="wmFx">${fxl}${modl}</ul>
    <div class="wmReq"><span>Requires <b>${D.RANKS[n.rk]}</b> mastery</span>${reqs ? `<ul>${reqs}</ul>` : ""}</div>
    <div class="wmBuy"><span>Rank ${r} / ${n.m} · Cost ${n.c} SP</span>
      <button data-act="buy" ${ok ? "" : "disabled"}>${r >= n.m ? "Learned" : r ? "Rank up" : "Unlock"}</button>${!ok && whyT ? `<em>${esc(whyT)}</em>` : ""}
      ${art && r ? `<button data-act="preview" class="ghost">Preview in loadout</button>` : ""}</div></div>`;
}
const modTxt = (k, v) => ({ cdr: `−${Math.round(v * 100)}% cooldown per rank`, critAdd: `+${Math.round(v * 100)}% crit chance per rank`, mult: `+${Math.round(v * 100)}% damage per rank`, win: `+${v}s counter window per rank`, hits: `+${v} hit per rank`,
  rings: `+${v} shockwave per rank`, r: `+${v} m radius per rank`, range: `+${v} m range per rank`, stun: `+${v}s stun per rank`, bounce: `+${v} bounce per rank`, blastR: `+${v} m blast per rank`, bleedT: `+${v}s bleed per rank`, wide: "Hits all around you", spread: "Brands a second foe", echo: "Adds a mirrored echo", step: "Shockwaves travel further" })[k] || k;
function dmgTxt(a){ if(!a.mult) return a.buff ? "Buff" : "—"; const h = a.hits || a.n || 1, v = a.volleys || 1; return `${Math.round(a.mult * 100)}%${h * v > 1 ? " × " + h * v : ""}`; }
function artDesc(a, o){
  const s = { cut: "A weapon cut in front of you", thrust: "A straight piercing thrust", dash: `Dash ${Math.round(o.dist)} m, cutting everything you pass`, spin: "Spin and cut all around you", slam: "Smash the ground in a shockwave",
    leap: "Leap forward and crash down", wave: "Release a cutting wave that flies forward", throw: "Throw weapons that fly at the nearest foe", flurry: "A storm of cuts on the spot ahead", counter: "Brace; if struck in the window, riposte",
    blink: "Vanish behind your target", chain: `Flash between up to ${o.n} foes`, buff: `Empower yourself for ${o.dur} s`, mark: `Brand a foe; after ${o.dur} s the mark bursts`, line: `Cut through a ${Math.round(o.dist)} m line and appear at its end` }[a.arch] || "";
  const x = []; if(a.stun) x.push("stuns"); if(a.launch) x.push("launches"); if(a.knock < 0) x.push("pulls foes in"); if(a.exec) x.push("brutal on foes under 30% health"); if(a.bleed) x.push("bleeds"); if(a.apen) x.push("pierces armour");
  if(a.sunder) x.push("leaves foes sundered"); if(a.armored) x.push("you can't be staggered while swinging"); if(a.echo) x.push("an echo repeats it"); if(a.blast) x.push("explodes"); if(a.bounce) x.push(`bounces ${o.bounce}x`); if(a.heal) x.push("heals you");
  return s + (x.length ? " (" + x.join(", ") + ")." : ".");
}
function bottom(p, c, Cs, w, lv){
  const L = K.loadout(Cs), owned = K.ownedArts(Cs, c), KS = A.KEYS(), prev = UI.prev;
  const slot = (i) => { const a = L[i]; return `<div class="wmSlot${a ? "" : " empty"}${UI.pick === i ? " pick" : ""}" data-slot="${i}">${a ? artIcon(a, 30) : "+"}<span>${a ? esc(D.ARTS[a].name) : "Empty"}</span><kbd>${A.keyLabel(KS["art" + (i + 1)])}</kbd>${a ? `<b data-act="unslot" data-slot="${i}">✕</b>` : ""}</div>`; };
  const ach = D.CHALLENGES.map(ch => `<li class="${Cs.ch[ch.id] ? "done" : ""}" title="${esc(ch.desc)}"><b>${esc(ch.name)}</b><span>${Math.min(ch.goal, Cs.st[ch.stat] | 0)}/${ch.goal}</span></li>`).join("");
  const st = K.stageUnlocked(Cs);
  const R = prof().wm.rw, trails = K.trailsOwned(Cs), emb = R.emblems.filter(e => e.startsWith(c + "."));
  return `<div class="wmLo"><div class="wmSets">${[0, 1, 2].map(s => `<button data-set="${s}" class="${Cs.set === s ? "on" : ""}">Set ${s + 1}</button>`).join("")}<button data-act="cmp" class="ghost">${UI.cmp != null ? "Hide compare" : "Compare"}</button></div>
      <div class="wmSlots">${[0, 1, 2, 3].map(slot).join("")}</div>
      <div class="wmOwned">${owned.length ? owned.map(a => `<button class="wmOA${L.includes(a) ? " in" : ""}${prev === a ? " prev" : ""}" data-art="${a}" title="${esc(D.ARTS[a].name)}">${artIcon(a, 24)}</button>`).join("") : `<em>Learn arts in the tree to equip them</em>`}</div>
      ${UI.cmp != null ? compare(Cs) : ""}</div>
    <div class="wmRes"><b>Resonance stages</b><ol>${D.RES.stages.map(S => `<li class="${st >= S.n ? "on" : ""}" title="${esc(stageReq(S))}"><b>${S.n}</b>${esc(S.name)}<span>+${Math.round(S.dmg * 100)}% dmg · ${S.dur}s</span></li>`).join("")}</ol>
      <span class="wmKey">Awaken: <kbd>${A.keyLabel(KS.res)}</kbd> when the meter is full${st >= 2 ? ` · again for <b>${esc(D.ARTS[D.AWAKEN[c].special].name)}</b>` : ""}</span></div>
    <div class="wmAch"><b>Weapon challenges</b><ul>${ach}</ul></div>
    <div class="wmMisc"><b>Style</b><label>Finish <select data-pick="skin">${K.skinsOwned(Cs).map(t => `<option value="${t}"${(R.skins[c] || "base") === t ? " selected" : ""}>${t === "base" ? "Original" : t[0].toUpperCase() + t.slice(1)}</option>`).join("")}</select></label><label>Trail <select data-pick="trail">${trails.map(t => `<option value="${t}"${(R.trails[c] || "base") === t ? " selected" : ""}>${t === "base" ? "Category colour" : t[0].toUpperCase() + t.slice(1)}</option>`).join("")}</select></label>
      <label>Emblem <select data-pick="emblem"><option value="">None</option>${emb.map(e => `<option value="${e}"${R.emblem === e ? " selected" : ""}>${e.split(".")[1].replace("e", "Rank ")}</option>`).join("")}</select></label>
      <label><input type="checkbox" data-pick="whispers"${R.whispers ? " checked" : ""}> Weapon whispers</label>
      <div class="wmKeys">${["art1", "art2", "art3", "art4", "res", "open"].map(k => `<button data-bind="${k}" class="${UI.bind === k ? "on" : ""}">${({ art1: "Art 1", art2: "Art 2", art3: "Art 3", art4: "Art 4", res: "Resonance", open: "Window" })[k]} <kbd>${UI.bind === k ? "press a key" : A.keyLabel(KS[k])}</kbd></button>`).join("")}</div>
      ${UI.msg ? `<em>${esc(UI.msg)}</em>` : ""}<button data-act="reset" class="danger">Reset ${esc(D.CAT[c].short)} SP</button></div>`;
}
function stageReq(S){ return `Needs ${D.RANKS[S.rank]} mastery` + (S.chal.length ? " and " + S.chal.map(id => D.CHALLENGES.find(c => c.id === id).name).join(", ") : ""); }
function compare(Cs){
  const sets = [0, 1, 2].map(s => (Cs.lo[s] || []).filter(Boolean)), row = a => { const o = A.artInfo(a, Cs); return `<li>${artIcon(a, 18)} ${esc(D.ARTS[a].name)} <span>${dmgTxt(o)} · ${o.cdT.toFixed(1)}s · ${o.ckT} ck</span></li>`; };
  const score = L => L.reduce((s, a) => { const o = A.artInfo(a, Cs); return s + (o.mult || 0) * (o.hits || o.n || 1) * (o.volleys || 1) / Math.max(1, o.cdT); }, 0);
  return `<div class="wmCmp">${sets.map((L, i) => `<div><b>Set ${i + 1}</b> <i>burst/s ${(score(L) * 100).toFixed(0)}%</i><ul>${L.map(row).join("") || "<li>empty</li>"}</ul></div>`).join("")}</div>`;
}
function confirmBox(p, c){ const cost = K.resetCost(p, c), sp = K.spSpent(K.cat(p, c)); return `<div class="wmConf"><div><h3>Reset ${esc(D.CAT[c].name)} skills?</h3><p>All ${sp} Weapon SP come back and the ${esc(D.CAT[c].name)} loadouts are cleared. Mastery, XP, rewards and Resonance stay.</p>
  <p>${cost ? `Cost: <b>${cost.toLocaleString()} ryo</b> (you have ${Math.floor(num(p.ryo)).toLocaleString()})` : "Your first reset of this weapon is free."} After a reset this weapon can't be reset again for ${D.RESET.cooldownMin} minutes.</p>
  <button data-act="doreset" class="danger">Reset</button><button data-act="noreset" class="ghost">Cancel</button></div></div>`; }

/* ------------------------------------------------------------------ the tree (SVG, zoom/drag) */
const SVGNS = "http://www.w3.org/2000/svg";
function sv(tag, a){ const e = DOC().createElementNS(SVGNS, tag); for(const [k, v] of Object.entries(a || {})) e.setAttribute(k, String(v)); return e; }
const pos = n => ({ x: n.b < 0 ? 0 : (n.b - 2.5) * 170 + 85, y: n.r * 104 });
function visible(n, Cs){ const q = UI.q.trim().toLowerCase(); if(q && !(n.n.toLowerCase().includes(q) || (n.x.art && D.ARTS[n.x.art].name.toLowerCase().includes(q)))) return false;
  const r = K.rankOf(Cs, n.id), f = UI.filt; if(f === "art") return n.k === "art" || n.k === "ult"; if(f === "pass") return n.k === "pass" || n.k === "cap" || n.k === "root"; if(f === "mod") return n.k === "mod";
  if(f === "owned") return r > 0; if(f === "avail") return K.canBuy(prof(), UI.cat, n.id); if(f === "locked") return !r && !K.canBuy(prof(), UI.cat, n.id); return true; }
function tree(p, c, Cs, w){
  const svg = UI.root.querySelector(".wmSvg"), nodes = D.allNodes(c), g = sv("g", { class: "wmG" }); svg.append(defs(), g); UI.g = g;
  const bx = [-2, -1, 0, 1, 2, 3].map(b => (b - .5) * 170 + 85);
  D.TREES[c].branches.forEach((b, i) => { const t = sv("text", { x: (i - 2.5) * 170 + 85, y: 50, class: "wmBr" }); t.textContent = b.toUpperCase(); g.append(t); });
  if(nodes.some(n => n.ident)){ const t = sv("text", { x: (5 - 2.5) * 170 + 85, y: 50, class: "wmBr sig" }); t.textContent = "SIGNATURE"; g.append(t); }
  for(const n of nodes) for(const q of n.req){ const a = pos(D.NODE[q]), b = pos(n), own = K.rankOf(Cs, q) > 0 && K.rankOf(Cs, n.id) > 0, av = K.rankOf(Cs, q) > 0;
    const midY = (a.y + b.y) / 2; g.append(sv("path", { d: `M${a.x} ${a.y} C${a.x} ${midY} ${b.x} ${midY} ${b.x} ${b.y}`, class: "wmLink" + (own ? " own" : av ? " av" : "") })); }
  for(const n of nodes){ const P = pos(n), r = K.rankOf(Cs, n.id), av = !r && K.canBuy(p, c, n.id, null, w && w.cat === c ? (w.ident || null) : null), leg = n.k === "ult" || n.k === "cap";
    const G = sv("g", { class: `wmN k-${n.k}${r ? " own" : av ? " av" : " lock"}${leg ? " leg" : ""}${n.ident ? " sig" : ""}${UI.sel === n.id ? " sel" : ""}${visible(n, Cs) ? "" : " dim"}`, transform: `translate(${P.x} ${P.y})`, "data-id": n.id });
    const R0 = leg ? 34 : n.k === "art" ? 29 : 24;
    G.append(n.k === "art" || leg ? sv("polygon", { points: hex(R0), class: "wmNb" }) : sv("circle", { r: R0, class: "wmNb" }));
    G.append(sv("path", { d: pathFor(n), transform: `translate(-15 -15) scale(.75)`, class: "wmNi" }));
    if(n.m > 1){ const t = sv("text", { y: R0 + 14, class: "wmNr" }); t.textContent = r + "/" + n.m; G.append(t); }
    const t2 = sv("text", { y: -R0 - 7, class: "wmNt" }); t2.textContent = n.n; G.append(t2); g.append(G); }
  applyView();
}
const hex = r => [0, 1, 2, 3, 4, 5].map(i => { const a = Math.PI / 3 * i + Math.PI / 6; return (Math.cos(a) * r).toFixed(1) + "," + (Math.sin(a) * r).toFixed(1); }).join(" ");
function defs(){ const d = sv("defs"); const f = sv("filter", { id: "wmGlow", x: "-50%", y: "-50%", width: "200%", height: "200%" }); f.append(sv("feGaussianBlur", { stdDeviation: 3.5, result: "b" })); const m = sv("feMerge"); m.append(sv("feMergeNode", { in: "b" }), sv("feMergeNode", { in: "SourceGraphic" })); f.append(m); d.append(f); return d; }
function applyView(){ if(!UI.g) return; const v = UI.root.querySelector(".wmView"), w = v.clientWidth || 800, h = v.clientHeight || 500; UI.g.setAttribute("transform", `translate(${w / 2 + UI.tx} ${40 + UI.ty}) scale(${UI.s})`); }
function zoom(f, cx, cy){ const s0 = UI.s, s1 = clamp(s0 * f, .35, 2.2); UI.s = s1; if(cx != null){ const v = UI.root.querySelector(".wmView"), w = v.clientWidth; const ox = cx - w / 2 - UI.tx, oy = cy - 40 - UI.ty; UI.tx -= ox * (s1 / s0 - 1); UI.ty -= oy * (s1 / s0 - 1); } applyView(); }
function fit(){ const v = UI.root.querySelector(".wmView"), w = v.clientWidth || 800, h = v.clientHeight || 500, nodes = D.allNodes(UI.cat); const maxR = Math.max(...nodes.map(n => n.r)), cols = nodes.some(n => n.ident) ? 6 : 5;
  UI.s = clamp(Math.min(w / (cols * 170 + 60), h / (maxR * 104 + 120)), .35, 1.4); UI.tx = (nodes.some(n => n.ident) ? -85 : 0) * UI.s; UI.ty = 0; applyView(); }
function bindView(){
  const v = UI.root.querySelector(".wmView"); if(!v) return;
  if(!UI.fitted){ UI.fitted = 1; fit(); } else applyView();
  v.addEventListener("wheel", e => { e.preventDefault(); const r = v.getBoundingClientRect(); zoom(e.deltaY < 0 ? 1.1 : 1 / 1.1, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  v.addEventListener("pointerdown", e => { v.setPointerCapture && v.setPointerCapture(e.pointerId); UI.ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }); });
  v.addEventListener("pointermove", e => { const q = UI.ptr.get(e.pointerId); if(!q) return;
    if(UI.ptr.size === 2){ const [a, b] = [...UI.ptr.values()], d0 = Math.hypot(a.x - b.x, a.y - b.y); q.x = e.clientX; q.y = e.clientY; const [c2, d2] = [...UI.ptr.values()], d1 = Math.hypot(c2.x - d2.x, c2.y - d2.y); if(d0 > 0) zoom(d1 / d0); return; }
    UI.tx += e.clientX - q.x; UI.ty += e.clientY - q.y; q.x = e.clientX; q.y = e.clientY; applyView(); });
  const up = e => { const q = UI.ptr.get(e.pointerId); UI.ptr.delete(e.pointerId); if(q && Math.hypot(e.clientX - q.x0, e.clientY - q.y0) < 6){ const t = DOC().elementFromPoint ? DOC().elementFromPoint(e.clientX, e.clientY) : e.target; const n = t && t.closest && t.closest(".wmN"); if(n){ UI.sel = n.getAttribute("data-id"); if(mobile()) UI.tab = "info"; render(); } } };
  v.addEventListener("pointerup", up); v.addEventListener("pointercancel", e => UI.ptr.delete(e.pointerId));
}

/* ------------------------------------------------------------------ events */
function onInput(e){ const t = e.target, p = prof();
  if(t.classList.contains("wmSearch")){ UI.q = t.value; const caret = t.selectionStart; render(); const s = UI.root.querySelector(".wmSearch"); s.focus(); try { s.setSelectionRange(caret, caret); } catch (er) {} return; }
  if(t.classList.contains("wmFilt")){ UI.filt = t.value; render(); return; }
  const k = t.dataset.pick; if(!k) return; const R = p.wm.rw;
  if(k === "trail"){ R.trails[UI.cat] = t.value; } if(k === "skin"){ R.skins[UI.cat] = t.value; A.skinDirty && A.skinDirty(); } if(k === "emblem") R.emblem = t.value || null; if(k === "whispers") R.whispers = t.checked ? 1 : 0; p.wm.rev++; render(); }
function onClick(e){
  try {
    const t = e.target, p = prof(), c = UI.cat, Cs = K.cat(p, c), w = A.equipped(p);
    const b = t.closest("[data-act],[data-cat],[data-tab],[data-set],[data-slot],[data-art],[data-bind]"); if(!b) return;
    if(b.dataset.act === "close") return close();
    if(b.dataset.cat) return setCat(b.dataset.cat);
    if(b.dataset.tab){ UI.tab = b.dataset.tab; return render(); }
    if(b.dataset.bind){ UI.bind = b.dataset.bind; UI.msg = "Press a key (Esc cancels)"; return render(); }
    if(b.dataset.set != null){ K.setLoadout(p, c, +b.dataset.set); A.invalidate(); return render(); }
    const act = b.dataset.act;
    if(act === "unslot"){ e.stopPropagation(); K.equip(p, c, Cs.set, +b.dataset.slot, null); return render(); }
    if(b.dataset.slot != null && !act){ UI.pick = UI.pick === +b.dataset.slot ? null : +b.dataset.slot; return render(); }
    if(b.dataset.art){ const a = b.dataset.art; let slot = UI.pick != null ? UI.pick : K.loadout(Cs).findIndex(x => !x); if(slot < 0) slot = 3;
      const r = K.equip(p, c, Cs.set, slot, a); if(r === "ok") stats.equips++; else A.toast("You haven't learned that art yet", "warn"); UI.pick = null; UI.prev = null; return render(); }
    if(act === "buy"){ const r = K.buy(p, c, UI.sel, w && w.cat === c ? (w.ident || null) : null); if(r === "ok"){ stats.buys++; A.invalidate(); A.refresh(); sfxBuy(); } return render(); }
    if(act === "preview"){ const n = D.NODE[UI.sel]; UI.prev = n && n.x.art; UI.tab = "loadout"; return render(); }
    if(act === "zin") return zoom(1.15); if(act === "zout") return zoom(1 / 1.15); if(act === "zfit") return fit();
    if(act === "cmp"){ UI.cmp = UI.cmp != null ? null : 1; return render(); }
    if(act === "reset"){ UI.confirm = 1; return render(); } if(act === "noreset"){ UI.confirm = 0; return render(); }
    if(act === "doreset"){ const r = K.reset(p, c); UI.confirm = 0; UI.msg = { ok: "Skills reset", cooldown: "Reset is on cooldown", ryo: "Not enough ryo", empty: "Nothing to reset" }[r] || r; if(r === "ok"){ A.invalidate(); A.refresh(); try { const cc = W.__SL2cctx(); cc.bus.emit("ryo"); } catch (er) {} } return render(); }
  } catch (er) { stats.errors++; }
}
function sfxBuy(){ try { const c = W.__SL2cctx(); c.sfx && c.sfx.level && c.sfx.level(); } catch (e) {} }
