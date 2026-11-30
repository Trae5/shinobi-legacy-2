// pt_ui.js - up105 Living Weapon Partners window. Loaded lazily by pt.js. DOM + SVG only, no web fonts, no images.
// Tabs: Roster (all partners, Pacts, Pact Seals) | Partner (card, stats, behaviour, transform controls, abilities, bond)
//       | Skill Tree (6 branches + exclusives, inspect panel with Unlock) | Duos (7 techniques, 2 slots) | Story | Controls
let A = null, D = null, K = null;
const W = globalThis, DOC = () => W.document;
const num = (v, d = 0) => { v = Number(v); return Number.isFinite(v) ? v : d; };
const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const fmt = n => Math.round(num(n)).toLocaleString("en-US");
let UI = null;
export const stats = { opens: 0, renders: 0, buys: 0, errors: 0 };
export function install(api){ A = api; D = api.DATA; K = api.CORE; W.__slPtUi = { isOpen, open, close, refresh: () => UI && render() }; }
export const isOpen = () => !!(UI && UI.open);
const TABS = [["roster", "Roster"], ["partner", "Partner"], ["tree", "Skill Tree"], ["duo", "Duos"], ["story", "Story"], ["keys", "Controls"]];

/* ------------------------------------------------------------------ icons (original, drawn here) */
const CATG = { katana: "M8 34 L10 32 M10 32 Q26 22 34 4 Q30 20 13 34 Z M7 29 l5 5", dual: "M6 6 L30 30 M34 6 L10 30 M4 28 l6 6 M36 28 l-6 6",
  scythe: "M10 36 L22 6 M22 6 Q34 6 36 18 Q30 10 21 11", spear: "M6 34 L30 10 M30 10 L36 4 L34 12 Z M10 28 l4 4", great: "M17 34 V30 M12 30 H28 M17 30 V8 L20 3 L23 8 V30",
  staff: "M8 34 L32 6 M10 28 a3 3 0 1 0 0.1 0 M30 8 a3 3 0 1 0 0.1 0", dagger: "M14 34 L18 26 M12 26 H24 M18 26 L28 6 L22 26" };
const BRG = { ci: "M20 6 A14 14 0 1 1 19.9 6 Z M20 13 v7 l5 4", at: "M6 34 L30 10 M24 6 L34 16 M8 26 l6 6", df: "M20 4 L33 9 V20 Q33 31 20 36 Q7 31 7 20 V9 Z",
  sy: "M6 20 Q13 8 20 20 Q27 32 34 20 M6 20 Q13 32 20 20 Q27 8 34 20", tr: "M8 12 H28 L24 8 M32 28 H12 L16 32", rs: "M20 4 L34 20 L20 36 L6 20 Z M20 12 L26 20 L20 28 L14 20 Z",
  x: "M20 4 L23 16 L36 20 L23 24 L20 36 L17 24 L4 20 L17 16 Z" };
const ico = (d, col, s = 22) => `<svg class="ptIco" width="${s}" height="${s}" viewBox="0 0 40 40"><path d="${d}" fill="none" stroke="${col}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
// a small front portrait of the partner, drawn from its look (hair, skin, outfit, scarf, eye glow)
export function portrait(P, s = 72){
  const a = P.ap || {}, c = P.acc || {}, hair = a.hair || "#333", skin = a.skin || "#e8c8a8", out = a.outfit || "#223", eye = c.eye || P.col;
  const hs = a.hairstyle || "short", top = hs === "spiky" ? "M14 20 L16 8 L20 14 L24 6 L27 14 L31 8 L32 20 Z" : hs === "long" || hs === "wavy" ? "M12 34 Q10 10 22 8 Q34 10 32 34 L28 34 L28 20 L16 20 L16 34 Z"
    : hs === "ponytail" ? "M13 21 Q13 8 22 8 Q31 8 31 21 Z M30 14 Q38 20 34 32" : hs === "bun" ? "M13 21 Q13 9 22 9 Q31 9 31 21 Z M22 9 a4 4 0 1 0 0.1 0" : "M13 21 Q13 9 22 9 Q31 9 31 21 Z";
  return `<svg class="ptPor" width="${s}" height="${s}" viewBox="0 0 44 44"><defs><radialGradient id="pg${P.id}"><stop offset="0" stop-color="${P.col}" stop-opacity=".45"/><stop offset="1" stop-color="${P.col}" stop-opacity="0"/></radialGradient></defs>
    <circle cx="22" cy="22" r="21" fill="url(#pg${P.id})"/><path d="M8 44 Q8 32 22 31 Q36 32 36 44 Z" fill="${out}"/><path d="M14 33 Q22 37 30 33 L30 36 Q22 40 14 36 Z" fill="${c.scarf || P.col}"/>
    <rect x="19" y="26" width="6" height="6" fill="${skin}"/><ellipse cx="22" cy="20" rx="8" ry="9" fill="${skin}"/><path d="${top}" fill="${hair}" stroke="${hair}" stroke-width="1.5"/>
    <circle cx="19" cy="21" r="1.3" fill="${eye}"/><circle cx="25" cy="21" r="1.3" fill="${eye}"/>${c.glasses ? `<path d="M16 21 h6 M22 21 h6" stroke="${c.glasses}" stroke-width="1"/>` : ""}</svg>`;
}

/* ------------------------------------------------------------------ open / close */
const SL = () => W.SL || null, prof = () => A.profile();
function claim(){ const S = SL(); if(!S) return; S.menuOpen = true; try { if(S.input){ S.input.enabled = false; S.input.dragging = false; S.input.wantLock = false; S.input.releaseLock && S.input.releaseLock(); } } catch (e) {}
  try { const d = DOC(); d.pointerLockElement && d.exitPointerLock && d.exitPointerLock(); } catch (e) {} }
export function open(tab){
  const S = SL(), p = prof(); if(!S || !p || !DOC()) return false;
  if(isOpen()){ if(tab) setTab(tab); return true; }
  try { const gm = DOC().querySelector("#gameMenu"); if(gm && S.closeMenu){ S.closeMenu(); gm.remove && gm.remove(); } } catch (e) {}
  K.sync(p); const st = K.state(p);
  UI = { open: true, tab: tab || (K.ownedIds(p).length ? "partner" : "roster"), pid: K.active(p) || (UI && UI.pid) || D.PARTNERS[0].id, sel: null, msg: "", bind: null, confirm: 0 };
  if(!K.ownedIds(p).length && !st.intro) UI.tab = "roster";
  const r = DOC().createElement("div"); r.id = "slPt"; r.className = "pt"; (DOC().getElementById("ui") || DOC().body).append(r); UI.root = r;
  r.addEventListener("click", onClick); r.addEventListener("change", onChange);
  render(); claim(); stats.opens++;
  for(const t of ["keydown", "keyup", "keypress"]) W.addEventListener(t, onKey, true);
  return true;
}
export function close(){
  if(!isOpen()) return false; UI.open = false; try { UI.root.remove(); } catch (e) {}
  for(const t of ["keydown", "keyup", "keypress"]) W.removeEventListener(t, onKey, true);
  const S = SL(); if(S){ S.menuOpen = false; try { if(S.input) S.input.enabled = true; } catch (e) {} }
  try { W.__SL2saveProfile && W.__SL2saveProfile(); } catch (e) {}
  return true;
}
function onKey(ev){
  if(!isOpen()) return; claim(); ev.stopImmediatePropagation && ev.stopImmediatePropagation(); ev.stopPropagation && ev.stopPropagation();
  if(ev.type !== "keydown") return;
  if(UI.bind){ ev.preventDefault && ev.preventDefault(); const c = ev.code || ""; if(c === "Escape"){ UI.bind = null; render(); return; } if(/^(Shift|Alt|Control|Meta)/.test(c)) return;
    const code = (ev.shiftKey ? "Shift+" : "") + c, r = A.rebind(UI.bind, code); UI.msg = r === "ok" ? "Saved: " + A.keyLabel(code) : r === "taken" ? A.keyLabel(code) + " is already used by the game or Weapons" : "That key can't be used"; UI.bind = null; render(); return; }
  const k = ev.code; if(k === "Escape" || k === A.KEYS().open){ ev.preventDefault && ev.preventDefault(); close(); return; }
  const i = TABS.findIndex(t => t[0] === UI.tab); if(k === "KeyQ") setTab(TABS[(i + TABS.length - 1) % TABS.length][0]); if(k === "KeyE") setTab(TABS[(i + 1) % TABS.length][0]);
}
function setTab(t){ UI.tab = t; UI.sel = null; UI.msg = ""; UI.confirm = 0; render(); }

/* ------------------------------------------------------------------ helpers */
const P_ = () => D.PT[UI.pid];
const O_ = () => K.owned(prof(), UI.pid);
function wmInfo(P){ try { const w = W.SLWM, p = prof(), C = w.CORE.cat(p, P.cat), L = w.CORE.level(C); return { rank: L.rank, rname: (w.DATA.RANKS[L.rank] || {}).name || "", lv: L.L, res: C.res.m / w.DATA.RES.max, stage: ((w.DATA.RES.stages || [])[(num(w.CORE.stageUnlocked(C)) | 0) - 1] || {}).name || "", cat: w.DATA.CAT[P.cat] }; } catch (e) { return { rank: 0, rname: "", lv: 1, res: 0, stage: "", cat: null }; } }
function abilitiesOf(pid, O){ const P = D.PT[pid], L = [{ id: P.special.id, name: P.special.name, def: P.special, special: 1, desc: "Signature technique." }]; for(const n of K.fx(pid, O).abilities) L.push({ id: n.id, name: n.name, def: n.def, desc: n.desc }); return L; }
function bar(f, cls = ""){ return `<div class="ptBar ${cls}"><i style="width:${Math.round(Math.max(0, Math.min(1, f)) * 100)}%"></i></div>`; }
function whyText(w){ return w === "intro" ? "Finish the Mission Desk task \"The Blade That Spoke\" first" : w === "first" ? "Your first Pact must be with " + D.ACQ.firstFree.map(id => D.PT[id].name.split(" ")[0]).join(", ")
  : w === "seal" ? "Needs a Pact Seal" : w === "bond" ? "Needs another partner at " + D.BOND_RANKS[D.ACQ.legendary.bond] : /^level/.test(w) ? "Needs player " + w : w === "owned" ? "Already your partner" : w === "sp" ? "Not enough partner skill points" : w === "max" ? "Maxed" : w; }

/* ------------------------------------------------------------------ render */
function render(){
  if(!isOpen()) return; stats.renders++;
  try {
    const p = prof(), P = P_(), st = K.state(p);
    UI.root.style.setProperty("--pc", P.col); UI.root.style.setProperty("--pg", P.glow || P.col);
    UI.root.innerHTML = `<div class="ptBg"></div>
      <div class="ptTop"><div class="ptTitle"><b>LIVING WEAPONS</b><span>Partners who fight beside you, or in your hands.</span></div>
        <div class="ptTabs">${TABS.map(([id, n]) => `<button class="ptTab ${UI.tab === id ? "on" : ""}" data-tab="${id}">${n}</button>`).join("")}</div>
        <div class="ptMeta">🜲 ${st.seals} seal${st.seals === 1 ? "" : "s"} · ✦ ${st.frags}/${D.ACQ.fragPerSeal} · ${fmt(p.ryo)} ryo</div>
        <button class="ptX" data-act="close" title="Close (Esc)">✕</button></div>
      <div class="ptMain">${({ roster, partner, tree, duo, story, keys })[UI.tab]()}</div>
      <div class="ptFoot">${UI.msg ? `<span class="ptMsg">${esc(UI.msg)}</span>` : `<span>Q / E switch tabs · Esc closes</span>`}</div>`;
  } catch (e) { stats.errors++; try { console.warn("[up105 ui]", e); } catch (er) {} }
}

function roster(){
  const p = prof(), st = K.state(p), L = num(p.level, 1);
  const cards = D.PARTNERS.map(P => { const O = K.owned(p, P.id), w = K.canPact(p, P.id, L), lv = O ? K.level(O).L : 0, br = O ? K.bondRank(O) : 0;
    return `<div class="ptRc r-${P.rarity} ${O ? "own" : ""} ${st.active === P.id ? "act" : ""}" style="--pc:${P.col}" data-pick="${P.id}">${portrait(P, 64)}
      <div><b>${esc(P.name)}</b><i>${esc(P.title)}</i><span>${ico(CATG[P.cat] || CATG.katana, P.col, 14)} ${esc(P.weapon.name)} · ${esc(D.PERS[P.pers].name || P.pers)} · ${P.rarity}</span>
      ${O ? `<em>Lv ${lv} · ${D.BOND_RANKS[br]}</em>` : `<em class="lock">${w ? esc(whyText(w)) : "Pact available"}</em>`}</div>
      ${O ? (st.active === P.id ? `<button class="ptB" disabled>Active</button>` : `<button class="ptB" data-act="active" data-id="${P.id}">Set active</button>`) : `<button class="ptB gold" data-act="pact" data-id="${P.id}" ${w ? "disabled" : ""}>Make Pact</button>`}</div>`; }).join("");
  const n = K.ownedIds(p).length, price = K.sealPrice(p);
  return `<div class="ptCol wide"><div class="ptRoster">${cards}</div></div>
    <div class="ptCol side"><div class="ptCard"><b class="ptH">Getting a partner</b>
      <p>1. Take <b>The Blade That Spoke</b> from the Mission Desk (player Lv ${D.MISSION_INTRO.minLevel}+) and defeat ${D.MISSION_INTRO.count} foes.</p>
      <p>2. Your first Pact is free: ${D.ACQ.firstFree.map(id => esc(D.PT[id].name.split(" ")[0])).join(", ")}.</p>
      <p>3. Every next partner needs a <b>Pact Seal</b>: buy one for ryo, or forge one from ${D.ACQ.fragPerSeal} fragments (bosses drop them, ${Math.round(D.ACQ.fragDrop * 100)}%).</p>
      <p>4. Legendary partners also need player Lv ${D.ACQ.legendary.lv} and another partner at ${D.BOND_RANKS[D.ACQ.legendary.bond]}.</p>
      ${n ? `<button class="ptB gold" data-act="seal">Buy a Pact Seal (${fmt(price)} ryo)</button>` : ""}
      ${st.frags >= D.ACQ.fragPerSeal ? `<button class="ptB" data-act="forge">Forge a seal from fragments</button>` : ""}</div></div>`;
}

function statLine(k, v){ return `<div class="ptSt"><span>${k}</span><b>${v}</b></div>`; }
function partner(){
  const p = prof(), P = P_(), O = O_(), st = K.state(p);
  if(!O) return `<div class="ptCol wide"><div class="ptCard center">${portrait(P, 120)}<b class="ptBig">${esc(P.name)}</b><p>${esc(P.bio)}</p><p class="lock">${esc(whyText(K.canPact(p, P.id, num(p.level, 1))) || "Pact available on the Roster tab")}</p></div></div>`;
  const lv = K.level(O), br = K.bondRank(O), nextB = D.BOND_AT[br + 1], wi = wmInfo(P), out = A.runtime.ent && A.runtime.ent.pid === P.id, f = K.fx(P.id, O);
  const bondF = nextB ? (O.bond - D.BOND_AT[br]) / (nextB - D.BOND_AT[br]) : 1, xpF = lv.need ? lv.into / lv.need : 1;
  const base = (() => { try { return A.partnerDamage ? A.partnerDamage(1, null) : 0; } catch (e) { return 0; } })();
  const ab = abilitiesOf(P.id, O).map(a => `<button class="ptAb ${UI.sel === "ab:" + a.id ? "on" : ""}" data-sel="ab:${a.id}">${ico(BRG.x, a.special ? "#f1c75b" : P.col, 18)}<span>${esc(a.name)}</span></button>`).join("");
  const form = out ? (A.form() === "w" ? "Weapon form (you wield " + P.name.split(" ")[0] + ")" : "Human form, fighting beside you") : "Resting";
  return `<div class="ptCol left"><div class="ptCard r-${P.rarity}">${portrait(P, 110)}<b class="ptBig">${esc(P.name)}</b><i class="ptSub">${esc(P.title)}</i>
      <div class="ptTags"><span>${ico(CATG[P.cat] || CATG.katana, P.col, 14)} ${esc(wi.cat ? wi.cat.name : P.cat)}</span><span>${esc(D.PERS[P.pers].name || P.pers)}</span><span>${P.rarity}</span></div>
      <p class="ptBio">${esc(P.bio)}</p><p class="ptSpec">${esc(P.spec)}</p>
      <label class="ptName">Nickname <input data-nick maxlength="16" value="${esc(O.nick || "")}" placeholder="${esc(P.name.split(" ")[0])}"></label></div></div>
    <div class="ptCol mid">
      <div class="ptCard"><div class="ptRow"><b>Partner level ${lv.L}</b><i>${lv.need ? fmt(lv.into) + " / " + fmt(lv.need) + " XP" : "max"}</i></div>${bar(xpF)}
        <div class="ptRow"><b>Bond: ${D.BOND_RANKS[br]}</b><i>${nextB ? fmt(O.bond) + " / " + fmt(nextB) : "Perfect"}</i></div>${bar(bondF, "bond")}
        <div class="ptRow"><b>${esc(wi.cat ? wi.cat.name : P.cat)} mastery: ${esc(wi.rname)} (Lv ${wi.lv})</b><i>Resonance ${Math.round(wi.res * 100)}% ${esc(wi.stage)}</i></div>${bar(wi.res, "res")}</div>
      <div class="ptCard"><b class="ptH">Combat</b><div class="ptStats">
        ${statLine("Hit (vs your light hit)", base ? Math.round(base / Math.max(1, A.baseHit ? A.baseHit() : base) * 100) + "%" : "-")}${statLine("Damage bonus", "+" + Math.round(num(f.dmg) * 100) + "%")}
        ${statLine("Attack speed", "+" + Math.round(num(f.aspd) * 100) + "%")}${statLine("Crit chance", "+" + Math.round(num(f.crit) * 100) + "%")}
        ${statLine("Dodge", Math.round(num(f.dodge) * 100) + "%")}${statLine("Intercept", Math.round(num(f.intercept) * 100) + "%")}
        ${statLine("Reaction", "-" + num(f.react).toFixed(2) + "s")}${statLine("Kills together", fmt(O.st.kills || 0))}</div></div>
      <div class="ptCard"><b class="ptH">Behaviour</b><div class="ptSeg">${D.COMMANDS.map(c => `<button class="ptB ${st.cmd === c ? "on" : ""}" data-act="cmd" data-id="${c}">${esc(D.COMMAND_NAME[c])}</button>`).join("")}</div>
        <p class="ptNow">Now: ${esc(form)} · Style: ${esc(D.PERS[P.pers].name || P.pers)}</p>
        <div class="ptSeg"><button class="ptB" data-act="summon">${out ? "Dismiss" : "Summon"} <kbd>${A.keyLabel(A.KEYS().summon)}</kbd></button>
          <button class="ptB" data-act="transform" ${out ? "" : "disabled"}>Transform <kbd>${A.keyLabel(A.KEYS().transform)}</kbd></button>
          <button class="ptB" data-act="talk" ${out ? "" : "disabled"}>Talk</button></div>
        <div class="ptSeg"><label><input type="checkbox" data-opt="bubbles" ${st.bubbles ? "checked" : ""}> Speech bubbles</label><label><input type="checkbox" data-opt="voice" ${st.voice ? "checked" : ""}> Browser voice</label></div></div></div>
    <div class="ptCol side"><div class="ptCard"><b class="ptH">Abilities</b><div class="ptAbs">${ab}</div></div>${inspect()}
      <div class="ptCard"><b class="ptH">Bond unlocks</b>${D.BOND_RANKS.map((n, i) => `<div class="ptBu ${i <= br ? "got" : ""}"><b>${n}</b><span>${D.BOND_UNLOCKS[i].map(esc).join(" · ")}</span></div>`).join("")}</div></div>`;
}

function tree(){
  const p = prof(), P = P_(), O = O_();
  if(!O) return `<div class="ptCol wide"><div class="ptCard center"><p class="lock">Make a Pact with ${esc(P.name)} to open their skill tree.</p></div></div>`;
  const nodes = D.nodesOf(P.id), free = K.spFree(P.id, O), cols = [...D.BRANCHES.map(b => ({ id: b.id, name: b.name, col: b.col })), { id: "x", name: P.name.split(" ")[0] + " (exclusive)", col: "#f1c75b" }];
  const col = c => `<div class="ptBr" style="--bc:${c.col}"><div class="ptBrH">${ico(BRG[c.id] || BRG.x, c.col, 18)}<b>${esc(c.name)}</b><i>${c.id === "x" ? "" : K.branchPts(P.id, O, c.id) + " pts"}</i></div>
    ${nodes.filter(n => (c.id === "x" ? n.excl : n.br === c.id)).map(n => { const r = K.rankOf(O, n.key), w = K.whyNot(P.id, O, n.key);
      return `<button class="ptNd ${r ? "got" : ""} ${r >= n.m ? "max" : ""} ${!w ? "can" : ""} ${UI.sel === "n:" + n.key ? "on" : ""}" data-sel="n:${n.key}"><span>${esc(n.name)}</span><i>${r}/${n.m}</i></button>`; }).join("")}</div>`;
  const rc = K.resetCost(O);
  return `<div class="ptCol wide"><div class="ptTreeTop"><b>${esc(P.name)}: ${nodes.length} skills</b><span>${free} skill point${free === 1 ? "" : "s"} free of ${K.spTotal(O)}</span>
      <button class="ptB ${UI.confirm ? "warn" : ""}" data-act="reset">${UI.confirm ? "Confirm reset" : "Reset tree"} (${rc ? fmt(rc) + " ryo" : "free"})</button></div>
    <div class="ptTree">${cols.map(col).join("")}</div></div><div class="ptCol side">${inspect() || `<div class="ptCard"><p>Pick a skill to inspect it.</p><p class="ptDim">Points come from partner levels (1 each), bond ranks (2 each) and partner challenges (1 each).</p></div>`}</div>`;
}

function inspect(){
  if(!UI.sel) return ""; const P = P_(), O = O_(); if(!O) return "";
  if(UI.sel.startsWith("ab:")){ const a = abilitiesOf(P.id, O).find(x => x.id === UI.sel.slice(3)); if(!a) return ""; const d = a.def || {};
    return `<div class="ptCard ptIns"><b class="ptH">${esc(a.name)}</b><p>${esc(a.desc || "")}</p><div class="ptStats">${statLine("Type", esc(d.arch || "-"))}${statLine("Power", "x" + num(d.mult, 1).toFixed(2) + (d.hits ? " x " + d.hits + " hits" : d.n ? " x " + d.n : ""))}
      ${statLine("Cooldown", num(d.cd) + "s")}${statLine("Range", num(d.range) + " m")}${d.burn ? statLine("Burn", Math.round(d.burn * 100) + "% over 3s") : ""}${d.stun ? statLine("Stun", d.stun + "s") : ""}${d.heal ? statLine("Heals you", Math.round(d.heal * 100) + "%") : ""}</div>
      <p class="ptDim">Your partner uses it on its own, when its style says the moment is right.</p></div>`; }
  const n = D.NODE[P.id + "." + UI.sel.slice(2)]; if(!n) return ""; const r = K.rankOf(O, n.key), w = K.whyNot(P.id, O, n.key), v = n.v ? n.v[Math.min(Math.max(r, 1), n.v.length) - 1] : null;
  const desc = String(n.desc || "").replace("{v}", v == null ? "" : v).replace("{p}", v == null ? "" : Math.round(v * 100) + "%");
  const reqs = [n.lv > 1 ? "Partner Lv " + n.lv : "", n.bond ? "Bond: " + D.BOND_RANKS[n.bond] : "", n.req ? "After " + (D.NODE[n.req] ? D.NODE[n.req].name : n.req) : "", n.pts ? n.pts + " points in the branch" : ""].filter(Boolean);
  return `<div class="ptCard ptIns"><b class="ptH">${esc(n.name)}</b><i class="ptSub">${n.excl ? "Exclusive " + (n.def ? "ability" : "passive") : esc((D.BRANCHES.find(b => b.id === n.br) || {}).name || "")} · rank ${r}/${n.m} · ${n.c} pt${n.c > 1 ? "s" : ""}</i>
    <p>${esc(desc)}</p>${reqs.length ? `<p class="ptDim">Needs: ${esc(reqs.join(", "))}</p>` : ""}
    <button class="ptB gold" data-act="buy" data-id="${n.key}" ${w ? "disabled" : ""}>${w ? esc(whyText(w)) : r ? "Rank up" : "Unlock"}</button></div>`;
}

function duo(){
  const p = prof(), P = P_(), O = O_(); if(!O) return `<div class="ptCol wide"><div class="ptCard center"><p class="lock">Make a Pact first.</p></div></div>`;
  const slots = O.duo || K.defaultDuos(), out = A.runtime.ent && A.runtime.ent.pid === P.id;
  const rows = D.DUOS.map(d => { const I = out ? A.duoInfo(d.id) : null, br = K.bondRank(O), why = I ? I.why : (br < d.bond ? D.BOND_RANKS[d.bond] + " bond" : "Summon your partner");
    return `<div class="ptDuo ${why ? "" : "ready"}"><div><b>${esc(d.name)}</b><i>${d.form === "human" ? "Partner in human form" : d.form === "weapon" ? "While you wield them" : "Either form"} · ${esc(D.BOND_RANKS[d.bond])} bond · mastery rank ${d.mastery}+${d.res ? " · " + (d.res >= 1 ? "awakened" : Math.round(d.res * 100) + "% resonance") : ""} · ${d.cd}s</i>
      <span>${esc(d.desc)}</span>${why ? `<em>${esc(why)}</em>` : ""}</div>
      <div class="ptSeg">${[0, 1].map(i => `<button class="ptB ${slots[i] === d.id ? "on" : ""}" data-act="duoSlot" data-id="${d.id}" data-i="${i}">Slot ${i + 1} <kbd>${A.keyLabel(A.KEYS()["duo" + (i + 1)])}</kbd></button>`).join("")}</div></div>`; }).join("");
  return `<div class="ptCol wide"><div class="ptCard"><b class="ptH">Duo techniques</b><p class="ptDim">Duo techniques need bond with ${esc(P.name.split(" ")[0])} and mastery of the ${esc(P.cat)} weapon type. Put two in your slots.</p>${rows}</div></div>`;
}

function story(){
  const p = prof(), P = P_(), O = O_(), M = p.missions || { active: {}, done: [] };
  const st = m => (M.done || []).includes(m.id) ? "done" : M.active && M.active[m.id] ? "active" : m.req === "__pt_locked" ? "locked" : m.req && !(M.done || []).includes(m.req) ? "locked" : "available";
  try { A.refreshMissions(); } catch (e) {}
  const mine = A.MISSIONS.filter(m => m.id === "pt_intro" || m.pid === P.id);
  const ms = mine.map(m => { const s = st(m), a = M.active && M.active[m.id];
    return `<div class="ptMis ${s}"><b>${esc(m.title)}</b><i>${s === "active" ? "In progress " + num(a.progress) + " / " + m.count : s === "locked" ? esc(m.reqText || "Finish the chapter before") : s === "done" ? "Complete" : "Take it at the Mission Desk"}</i><span>${esc(m.desc)}</span></div>`; }).join("");
  const ch = D.CHALLENGES.map(c => { const v = O ? num(O.st[c.stat]) : 0, got = O && O.ch[c.id]; return `<div class="ptMis ${got ? "done" : ""}"><b>${esc(c.name)}</b><i>${got ? "Complete (+1 skill point)" : Math.min(v, c.goal) + " / " + c.goal}</i><span>${esc(c.desc)}</span></div>`; }).join("");
  return `<div class="ptCol mid"><div class="ptCard"><b class="ptH">${esc(P.name.split(" ")[0])}'s story</b>${ms}</div></div><div class="ptCol side"><div class="ptCard"><b class="ptH">Partner challenges</b>${ch}</div></div>`;
}

function keys(){
  const K2 = A.KEYS(), N = { summon: "Summon / dismiss", transform: "Transform (human / weapon)", duo1: "Duo slot 1", duo2: "Duo slot 2", command: "Cycle behaviour", open: "Open this window" };
  return `<div class="ptCol wide"><div class="ptCard"><b class="ptH">Controls</b>${Object.keys(D.KEYS).map(a => `<div class="ptKey"><span>${esc(N[a] || a)}</span><button class="ptB ${UI.bind === a ? "on" : ""}" data-act="bind" data-id="${a}">${UI.bind === a ? "Press a key…" : A.keyLabel(K2[a])}</button></div>`).join("")}
    <p class="ptDim">On touch screens the partner buttons sit on the right edge. Keys that the game or Weapons already use are refused.</p></div></div>`;
}

/* ------------------------------------------------------------------ input */
function onClick(ev){
  const t = ev.target && ev.target.closest ? ev.target.closest("[data-act],[data-tab],[data-sel],[data-pick]") : null; if(!t) return;
  const p = prof(), ds = t.dataset || {}; UI.msg = "";
  try {
    if(ds.tab){ setTab(ds.tab); return; }
    if(ds.pick && !ds.act){ UI.pid = ds.pick; render(); return; }
    if(ds.sel){ UI.sel = UI.sel === ds.sel ? null : ds.sel; render(); return; }
    const a = ds.act, id = ds.id;
    if(a === "close"){ close(); return; }
    if(a === "pact"){ const r = A.pact(id); UI.msg = r === "ok" ? "Pact sealed with " + D.PT[id].name : whyText(r); if(r === "ok"){ UI.pid = id; UI.tab = "partner"; } }
    if(a === "active"){ const r = A.setActive(id); UI.msg = r === "ok" ? D.PT[id].name + " is now your active partner" : r; UI.pid = id; }
    if(a === "seal"){ const r = K.buySeal(p); UI.msg = r === "ok" ? "Bought a Pact Seal" : "Not enough ryo"; }
    if(a === "forge"){ const S = K.state(p); if(S.frags >= D.ACQ.fragPerSeal){ S.frags -= D.ACQ.fragPerSeal; S.seals++; S.rev++; UI.msg = "Forged a Pact Seal"; } }
    if(a === "buy"){ const r = K.buy(p, UI.pid, id); if(r === "ok"){ stats.buys++; UI.msg = "Learned " + D.NODE[UI.pid + "." + id].name; try { A.invalidate && A.invalidate(); } catch (e) {} } else UI.msg = whyText(r); }
    if(a === "reset"){ if(!UI.confirm){ UI.confirm = 1; render(); return; } UI.confirm = 0; const r = K.reset(p, UI.pid); UI.msg = r === "ok" ? "Skill points refunded" : r === "ryo" ? "Not enough ryo" : r; }
    if(a === "cmd"){ const S = K.state(p); S.cmd = id; S.rev++; }
    if(a === "summon"){ if(K.active(p) !== UI.pid) A.setActive(UI.pid); A.toggleSummon(); }
    if(a === "transform"){ const r = A.transform(); if(r && r !== "ok") UI.msg = String(r); }
    if(a === "talk"){ const r = A.talk(); UI.msg = r === "done" ? "You already talked today" : r === "ok" ? "A quiet moment together (+bond)" : ""; }
    if(a === "duoSlot"){ K.setDuo(p, UI.pid, +ds.i, id); }
    if(a === "bind"){ UI.bind = id; }
    render();
  } catch (e) { stats.errors++; UI.msg = "Something went wrong"; render(); }
}
function onChange(ev){
  const t = ev.target; if(!t || !t.dataset) return; const p = prof();
  try {
    if(t.dataset.opt === "voice") A.setVoice(t.checked); if(t.dataset.opt === "bubbles") A.setBubbles(t.checked);
    if("nick" in t.dataset){ const O = O_(); if(O){ O.nick = String(t.value || "").replace(/[^\w .'-]/g, "").slice(0, 16); K.state(p).rev++; } }
  } catch (e) { stats.errors++; }
}
