/* colossus_hud.js (up57): a tidy HUD while you are aboard the TETSUGAMI.
   Loaded on its own by index.html (<script type="module" src="colossus_hud.js?v=up61">), it imports no other module and
   needs no edit in game.js, mpx.js or the other colossus_*.js files. It finds the running Colossus through
   window.__SLcolossus (set by colossus.js install()) and adds to the classes of the HUD, the command bar and the deck map
   that runtime uses (their prototypes), so it keeps working whatever ?v= tag those modules carry.

   While aboard (only then):
   - body.sl-aboard (+ sl-aboard-walk or sl-aboard-seat) hides the normal-world widgets that have nothing to do inside
     the mech: quest tracker, Six Paths Resonance (#d2Hud), Mystic Mark (#mkHud), the clan / Rin bar (#rinBar, the
     Shift+1-4 and 神 slots), Goku form bar, summon chip / tracker, eye lineage card, clone counter, the leaderboard and
     players buttons next to chat, event pill, chakra-sense line, the XP bar and the title / village lines of the
     nameplate. Walking also hides the round minimap (M opens the deck map instead). Kept: name, HP / chakra / stamina,
     ryo / clock, the online badge and chat, the Menu button, toasts and the interaction prompt.
   - the Zord status panel sits in its own slot below the player bars: a header (room, or TETSUGAMI and its state, plus a
     one-line summary) that folds the panel on a click / tap, and a compact two-column body. The fold is remembered.
   - the crew roster is a small "Crew 7/7" pill under the ryo / clock line (under the minimap while seated); C or a tap
     opens the full roster. Remembered too.
   - the command bar is a small "Talk (Enter)" button until Enter, / or a tap opens the text box; it folds again when
     the box loses focus empty.
   - the key-hint strip shows for 8 s after you start walking, then hides (H still opens the full controls).
   - every slot (status, MAP button, crew, message log, command bar) is placed by plan(), which keeps them clear of each
     other and of the player bars, chat, the mobile stick and touch buttons, the party card and the ability bar.
   Everything comes back exactly as before (classes and inline styles removed) the moment you step out, the game menu or
   a cinematic opens, you go to Soul Society, or the Colossus is unloaded. */

export const VERSION = "up57";
export const LS_KEY = "slColossusHud_v1";
export const HINT_MS = 8000;
const CLS = ["sl-aboard", "sl-aboard-walk", "sl-aboard-seat"];

export const CSS = `
body.sl-aboard #hud .tracker,body.sl-aboard #qtPanel,body.sl-aboard #d2Hud,body.sl-aboard #mkHud,body.sl-aboard #rinBar,body.sl-aboard #hud .rinbar,body.sl-aboard .rinbar,
body.sl-aboard #gkHud,body.sl-aboard .gkHud,body.sl-aboard #sm2Chip,body.sl-aboard #sm2Trk,body.sl-aboard #eylHud,body.sl-aboard #scInd,body.sl-aboard #mpBoard,body.sl-aboard #mpPeople,
body.sl-aboard #evPill,body.sl-aboard #ckSense,body.sl-aboard #hud .hudTL .bar.xp,body.sl-aboard #hud .who .title,body.sl-aboard #hud .who .vc,body.sl-aboard #originFx{display:none!important}
body.sl-aboard-walk #minimap{display:none!important}
body.sl-aboard .czHud .czTL{min-width:0;padding:0;overflow:hidden;box-sizing:border-box}
body.sl-aboard .czHud .czTR{min-width:0;padding:0;overflow:hidden;box-sizing:border-box}
body.sl-aboard .czHud .czLog{overflow:hidden;display:flex;flex-direction:column;justify-content:flex-end}
.czHud .czGone{display:none!important}
.czHud .czHd{display:flex;align-items:center;gap:6px;padding:4px 8px;cursor:pointer;pointer-events:auto;white-space:nowrap;touch-action:manipulation}
.czHud .czHd b{overflow:hidden;text-overflow:ellipsis;min-width:0;flex:1}
.czHud .czHd i{font-style:normal;color:#2ee8c8;width:10px;display:inline-block}
.czHud .czHd .czSum{font-size:11px;opacity:.85;font-weight:600}
.czHud .czHd .czSum .lk{color:#ff6a5a;font-weight:700}
.czHud .czBd{padding:0 8px 6px}
.czHud .czBd .czSg{font-size:11px;opacity:.75;margin-bottom:3px;white-space:normal}
.czHud .czG2{display:grid;grid-template-columns:1fr 1fr;gap:2px 10px;font-size:11px;align-items:end}
.czHud .czG2>div{min-width:0}
.czHud .czG2 .czBar{margin:2px 0 1px}
.czHud .czBd .czMini{display:grid;grid-template-columns:1fr 1fr;gap:1px 10px;margin-top:4px}
.czHud .czBd .czMini>div:has(.lk),.czHud .czBd .czMini>div:has(.jb){grid-column:1 / -1}
.czHud .czTL.czFold .czBd{display:none}
.czHud .czCrewPill{display:flex;gap:6px;align-items:center;padding:4px 9px;font-weight:700;cursor:pointer;pointer-events:auto;white-space:nowrap;touch-action:manipulation}
.czHud .czCrewPill .x{color:#ff8a8a}.czHud .czCrewPill u{text-decoration:none;color:#ffd36a;font-size:10px;opacity:.9}
.czHud .czTR .czCrew{padding:0 8px 6px}
.czHud .czTR .czMini{padding:0 8px 6px;margin-top:0}
.czCmd.czCmdMin{width:auto}
.czCmd.czCmdMin input{position:absolute;left:0;top:0;width:1px;height:1px;opacity:0;pointer-events:none;border:0;padding:0}
.czCmd.czCmdMin button{min-width:0;padding:0 12px;background:rgba(6,16,20,.75);font-weight:700}
`;

/* ------------------------------------------------------------------ the layout: pure, so the tests can check it */
const R4 = (x, y, w, h) => ({ x, y, w, h });
export const hit = (a, b) => !!(a && b && a.w > 0 && a.h > 0 && b.w > 0 && b.h > 0 && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h);
const clampR = (r, vp) => { if(!r) return null; const x = Math.max(0, r.x), y = Math.max(0, r.y), x2 = Math.min(vp.w, r.x + r.w), y2 = Math.min(vp.h, r.y + r.h); return x2 > x && y2 > y ? R4(x, y, x2 - x, y2 - y) : null; };
/* vp {w, h, portrait}; m: measured rects {x, y, w, h} or null (bars: the player's nameplate and bars, info: what is left of
   the game's top-right block, chat, stick, touch, party, abil: the seated ability bar) and natural sizes (statusH, hdH,
   crewW, crewH, logH, logW, cmdW, cmdH, mapW, mapH). Returns rects for status, map, crew, log, cmd (a null crew or a log
   of height 0 means "none shown"), and forced (the status panel had to be folded to fit). */
export function plan(vp, m = {}){
  const G = 6, PAD = 10, cl = k => clampR(m[k], vp);
  const bars = cl("bars"), info = cl("info"), obst = ["chat", "stick", "touch", "party", "abil"].map(cl).filter(Boolean);
  const inCol = (r, x, w) => r.x < x + w && x < r.x + r.w;
  const x0 = bars ? Math.max(4, Math.round(bars.x)) : PAD;
  const statusW = vp.w < 700 ? Math.max(170, Math.min(240, Math.round(vp.w * 0.5))) : 260;
  const mapW = m.mapW || 70, mapH = m.mapH || 34, hdH = m.hdH || 24;
  const logW = Math.max(120, Math.min(m.logW || 360, Math.round(vp.w * 0.6), vp.w - x0 - PAD));
  // the command bar: bottom centre (as colossus_ui.js puts it), lifted over the ability bar / chat / touch buttons under it
  const cmdW = Math.min(m.cmdW || 150, vp.w - 2 * PAD), cmdH = m.cmdH || 36, cx = Math.round((vp.w - cmdW) / 2);
  let cy = vp.h - (vp.portrait ? 196 : 64) - cmdH;
  for(let g = 0; g < 8; g++){ const o = obst.find(r => inCol(r, cx, cmdW) && r.y < cy + cmdH && cy < r.y + r.h); if(!o) break; cy = Math.round(o.y - G - cmdH); }
  const cmd = R4(cx, Math.max(PAD, cy), cmdW, cmdH);
  // left column: the status panel then the MAP button, from below the player bars down to the first thing in the way;
  // the message log sits at the foot of the same column
  const leftObst = obst.concat([cmd, info].filter(Boolean)), sw = Math.max(statusW, mapW);
  let y0 = Math.max(bars ? Math.round(bars.y + bars.h + G) : PAD, PAD);
  for(let g = 0; g < 8; g++){ const o = leftObst.find(r => inCol(r, x0, sw) && r.y <= y0 && r.y + r.h > y0); if(!o) break; y0 = Math.round(o.y + o.h + G); }
  const below = (w) => leftObst.filter(r => inCol(r, x0, w) && r.y >= y0).reduce((a, r) => Math.min(a, r.y), vp.h - PAD);
  const limTop = below(sw), limLog = below(logW);
  const want = Math.max(hdH, m.statusH || hdH);
  let logH = Math.max(0, Math.min(m.logH || 0, Math.round(vp.h * 0.3)));
  const top = () => Math.min(limTop, logH ? limLog - G - logH - G : limTop);
  let avail = top() - y0 - G - mapH;
  if(avail < want && logH > 36){ logH -= Math.min(logH - 36, want - avail); avail = top() - y0 - G - mapH; }
  let mapBeside = false, sH;
  if(avail >= hdH) sH = Math.min(want, avail);
  else { mapBeside = true; if(top() - y0 < hdH) logH = 0; sH = Math.max(hdH, Math.min(want, top() - y0)); }
  const status = R4(x0, y0, statusW, Math.round(sH));
  const map = mapBeside ? R4(x0 + statusW + G, y0, mapW, mapH) : R4(x0, y0 + status.h + G, mapW, mapH);
  const log = R4(x0, Math.round(limLog - G - logH), logW, logH);
  // right column: the crew pill / roster, below what is left of the game's top-right block, clear of everything else
  const crewW = Math.min(m.crewW || 110, vp.w - 2 * PAD);
  const xr = Math.round((info ? info.x + info.w : vp.w - PAD) - crewW);
  const rightObst = obst.concat([cmd, status, map, bars, logH ? log : null]).filter(Boolean);
  let ry = Math.max(info ? Math.round(info.y + info.h + G) : PAD, PAD);
  for(let g = 0; g < 8; g++){ const o = rightObst.find(r => inCol(r, xr, crewW) && r.y <= ry && r.y + r.h > ry); if(!o) break; ry = Math.round(o.y + o.h + G); }
  const rLim = rightObst.filter(r => inCol(r, xr, crewW) && r.y >= ry).reduce((a, r) => Math.min(a, r.y), vp.h - PAD) - G;
  const pillH = m.pillH || 26, cH = Math.min(m.crewH || pillH, rLim - ry);
  const crew = cH >= pillH ? R4(xr, ry, crewW, Math.round(cH)) : null;
  return { status, map, crew, log, cmd, mapBeside, clipped: status.h < want };
}

/* ------------------------------------------------------------------ remembered folds */
const store = () => { try{ return typeof localStorage !== "undefined" ? localStorage : null; }catch(e){ return null; } };
export function prefs(){ try{ const s = store(), v = s && s.getItem(LS_KEY); const o = v ? JSON.parse(v) : {}; return { st: o.st === 1 ? 1 : o.st === 0 ? 0 : null, crew: o.crew === 1 ? 1 : 0 }; }catch(e){ return { st: null, crew: 0 }; } }
function savePrefs(p){ try{ const s = store(); s && s.setItem(LS_KEY, JSON.stringify({ st: p.st, crew: p.crew })); }catch(e){} }

/* ------------------------------------------------------------------ the HTML of the panels */
const SPLIT = /<div class="czMini">/;
/* the walking status html from colossus_ui.js HUD.render: <b>room</b><br><span ...>sign</span>bar<div ...>Integrity · Energy
   · Reactor</div>[chakra line + bar][mini]; anything it doesn't recognise is kept whole under a plain header */
export function statusHtml(html, mode, fold){
  if(!html) return html;
  const i = html.search(SPLIT), mini = i >= 0 ? html.slice(i) : "", main = i >= 0 ? html.slice(0, i) : html;
  const lock = /class="lk"/.test(mini) ? ` · <span class="lk">LOCKDOWN</span>` : "";
  const num = (re) => { const m = main.match(re); return m ? m[1] : null; };
  const integ = num(/Integrity (\d+)%/), energy = num(/Energy (\d+)/), heat = num(/Heat (\d+)/);
  const sum = [integ != null ? integ + "%" : "", energy != null ? "E " + energy : "", heat != null && mode === "seat" ? "H " + heat : ""].filter(Boolean).join(" · ") + lock;
  const head = (title) => `<div class="czHd" data-czt="st" title="Fold / unfold"><i>${fold ? "▸" : "▾"}</i><b>${title}</b><span class="czSum">${sum}</span></div>`;
  if(mode === "walk" || mode === "ride"){
    const m = main.match(/^<b>([\s\S]*?)<\/b><br><span[^>]*>([\s\S]*?)<\/span>(<div class="czBar[^"]*"><i[^>]*><\/i><\/div>)<div[^>]*>([\s\S]*?)<\/div>([\s\S]*)$/);
    if(m){
      const [, room, sign, ibar, stats, rest] = m, parts = stats.split(" · ");
      const ck = rest.match(/^<div[^>]*>([\s\S]*?)<\/div>(<div class="czBar[^"]*"><i[^>]*><\/i><\/div>)$/);
      const cells = [`<div>${parts[0] || ""}${ibar}</div>`, ck ? `<div>${ck[1]}${ck[2]}</div>` : `<div>${parts[1] || ""}</div>`];
      for(const p of (ck ? parts.slice(1) : parts.slice(2))) cells.push(`<div>${p}</div>`);
      if(!ck && rest) cells.push(`<div style="grid-column:1 / -1">${rest}</div>`);
      return `${head(room)}<div class="czBd">${sign ? `<div class="czSg">${sign}</div>` : ""}<div class="czG2">${cells.join("")}</div>${mini}</div>`;
    }
  }
  const b = main.match(/^([\s\S]*?)<br>([\s\S]*)$/);
  if(b) return `${head(b[1])}<div class="czBd">${b[2]}${mini}</div>`;
  return `${head("TETSUGAMI")}<div class="czBd">${html}</div>`;
}
/* the crew roster html: <div class="czCrew"><b>Crew</b>rows</div>[mini] -> a pill (folded) or the pill + rows */
export function crewHtml(html, open, touch){
  if(!html) return html;
  const i = html.search(SPLIT), mini = i >= 0 ? html.slice(i) : "", roster = i >= 0 ? html.slice(0, i) : html;
  if(!/class="czCrew"/.test(roster)) return html;
  const rows = (roster.match(/<div><span>/g) || []).length, on = (roster.match(/class="(pl|ai)"/g) || []).length;
  const bad = /class="x"|⚠|DAMAGED/.test(roster) ? ` <span class="x">⚠</span>` : "";
  const pill = `<div class="czCrewPill" data-czt="crew" title="Crew roster${touch ? "" : " (C)"}">👥 Crew ${on}/${rows}${bad} <i style="font-style:normal">${open ? "▾" : "▸"}</i>${touch ? "" : " <u>C</u>"}</div>`;
  return pill + (open ? roster.replace(/<b>Crew<\/b>/, "") : "") + mini;
}

/* ------------------------------------------------------------------ hooking the runtime */
const doc = () => (typeof document !== "undefined" ? document : null);
const win = () => (typeof window !== "undefined" ? window : globalThis);
function css(){ const d = doc(); if(!d || !d.head || d.getElementById("czHudCss")) return; const s = d.createElement("style"); s.id = "czHudCss"; s.textContent = CSS; d.head.appendChild(s); }
const touchy = () => { try{ const W = win(); return !!(W.SL && W.SL.isTouch); }catch(e){ return false; } };
export const state = { p: null, mode: "", t0: 0, lay: 0, rt: null };
const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
const P = () => state.p || (state.p = prefs());
const folded = () => { const p = P(); if(p.st != null) return !!p.st; try{ return win().innerHeight < 560; }catch(e){ return false; } };

function setBody(mode){
  const d = doc(); if(!d || !d.body || !d.body.classList) return;
  const on = mode === "walk" || mode === "ride" || mode === "seat";
  d.body.classList.toggle("sl-aboard", on);
  d.body.classList.toggle("sl-aboard-walk", on && mode !== "seat");
  d.body.classList.toggle("sl-aboard-seat", on && mode === "seat");
}
const STY = ["top", "left", "right", "bottom", "width", "maxHeight"];
const clearStyle = el => { if(!el || !el.style) return; for(const k of STY) el.style[k] = ""; };
/* back to how colossus_ui.js draws it, and the body classes off */
export function clear(hud){
  setBody("");
  state.mode = "";
  const rt = state.rt;
  for(const el of [hud && hud.tl, hud && hud.tr, hud && hud.log]){ clearStyle(el); el && el.classList && el.classList.remove("czGone", "czFold"); }
  if(hud && hud.last){ delete hud.last.tl; delete hud.last.tr; delete hud.last.bc; }
  const map = rt && rt.map; if(map && map.btn) clearStyle(map.btn);
  const cmd = rt && rt.cmd; if(cmd && cmd.el){ clearStyle(cmd.el); fold(cmd, true); }
}
function fold(cmd, min){
  if(!cmd || !cmd.el) return; cmd.el.classList.toggle("czCmdMin", !!min);
  if(cmd.btn){ const t = min ? (touchy() ? "⌨ Talk" : "⌨ Talk (Enter)") : "Send"; if(cmd.btn.textContent !== t) cmd.btn.textContent = t; }
}
const rectOf = el => { try{ if(!el || !el.getBoundingClientRect) return null; if(el.style && el.style.display === "none") return null; const r = el.getBoundingClientRect(); return r && r.width > 0 && r.height > 0 ? { x: r.left, y: r.top, w: r.width, h: r.height } : null; }catch(e){ return null; } };
const q = s => { const d = doc(); try{ return d ? d.querySelector(s) : null; }catch(e){ return null; } };

/* place every slot (throttled from render; at once after a fold) */
export function layout(hud, force){
  if(!hud || !state.mode) return null;
  const t = now(); if(!force && t - state.lay < 150) return null; state.lay = t;
  const W = win(), vp = { w: W.innerWidth || 1280, h: W.innerHeight || 720 }; vp.portrait = vp.h > vp.w;
  const rt = state.rt, map = rt && rt.map, cmd = rt && rt.cmd, seat = state.mode === "seat";
  const m = {
    bars: rectOf(q("#hud .hudTL")), info: rectOf(q("#hud .hudTR")), chat: rectOf(q("#mpUi")), party: rectOf(q("#mpParty")),
    stick: touchy() ? rectOf(q("#touch .stick")) || rectOf(q(".stick")) : null, touch: rectOf(q("#czTouch")),
    abil: seat ? rectOf(hud.bc) : null,
    statusH: hud.tl ? hud.tl.scrollHeight : 0, crewH: hud.tr ? hud.tr.scrollHeight : 0, crewW: hud.tr ? hud.tr.offsetWidth : 0,
    logH: hud.log && hud.log.style.display !== "none" ? hud.log.scrollHeight : 0,
    cmdW: cmd && cmd.el ? cmd.el.offsetWidth : 0, cmdH: cmd && cmd.el ? cmd.el.offsetHeight : 0,
    mapW: map && map.btn ? map.btn.offsetWidth : 0, mapH: map && map.btn ? map.btn.offsetHeight : 0
  };
  const L = plan(vp, m);
  const px = v => Math.round(v) + "px";
  if(hud.tl){ const s = hud.tl.style; s.top = px(L.status.y); s.left = px(L.status.x); s.width = px(L.status.w); s.maxHeight = px(L.status.h); s.right = ""; s.bottom = "";
    hud.tl.classList.toggle("czFold", folded()); }
  if(map && map.btn){ const s = map.btn.style; s.top = px(L.map.y); s.left = px(L.map.x); s.bottom = "auto"; }
  if(hud.tr){ hud.tr.classList.toggle("czGone", !L.crew); if(L.crew){ const s = hud.tr.style; s.top = px(L.crew.y); s.right = px(vp.w - L.crew.x - L.crew.w); s.left = "auto"; s.maxHeight = px(L.crew.h); s.overflowY = ""; } }
  if(hud.log){ const s = hud.log.style; s.bottom = px(vp.h - L.log.y - L.log.h); s.left = px(L.log.x); s.maxHeight = px(L.log.h); s.top = "auto"; }
  if(cmd && cmd.el && cmd.el.style && cmd.on){ cmd.el.style.bottom = px(vp.h - L.cmd.y - L.cmd.h); }
  return L;
}

/* the HUD class from colossus_ui.js: render() remembers the view, set() reshapes the status / crew / hint html, show(false)
   puts everything back */
export function patchHud(proto){
  if(!proto || proto.__czUp57 || typeof proto.set !== "function" || typeof proto.render !== "function") return false;
  const oset = proto.set, orender = proto.render, oshow = proto.show;
  proto.set = function(el, html){
    const md = state.mode;
    if(md && html){
      if(el === "tl") html = statusHtml(html, md, folded());
      else if(el === "tr") html = crewHtml(html, !!P().crew, touchy());
      else if(el === "bc" && md === "walk" && now() - state.t0 > HINT_MS) html = "";
      else if(el === "bc" && md === "walk" && !touchy() && html.indexOf("C crew") < 0) html = html.replace(" · H help", " · C crew · H help");
    }
    return oset.call(this, el, html);
  };
  proto.render = function(V){
    const md = V && (V.mode === "walk" || V.mode === "ride" || V.mode === "seat") ? V.mode : "";
    const was = state.mode;
    if(md !== was){ if(!md) clear(this); else { if(md === "walk" && was !== "ride") state.t0 = now(); state.mode = md; setBody(md); if(this.last){ delete this.last.tl; delete this.last.tr; delete this.last.bc; } } }
    const r = orender.call(this, V);
    if(state.mode){ bindRoot(this); layout(this, md !== was); }
    return r;
  };
  proto.show = function(on){ const r = oshow.call(this, on); if(!on) clear(this); return r; };
  proto.__czUp57 = 1; return true;
}
function bindRoot(hud){
  const root = hud.root; if(!root || root.__czUp57) return; root.__czUp57 = 1;
  let last = 0;
  const go = e => {
    const t = e.target && e.target.closest ? e.target.closest("[data-czt]") : null; if(!t) return;
    e.preventDefault && e.preventDefault(); e.stopPropagation && e.stopPropagation();
    const n = now(); if(n - last < 300) return; last = n;
    toggle(t.getAttribute("data-czt"), hud);
  };
  for(const k of ["pointerdown", "mousedown", "touchstart"]) root.addEventListener(k, go, k === "touchstart" ? { passive: false } : false);
}
/* fold / unfold: "st" the status panel, "crew" the roster */
export function toggle(which, hud){
  hud = hud || (state.rt && state.rt.hud); const p = P();
  if(which === "st") p.st = folded() ? 0 : 1; else if(which === "crew") p.crew = p.crew ? 0 : 1; else return;
  savePrefs(p);
  if(hud && hud.last){ delete hud.last.tl; delete hud.last.tr; }
  if(hud && hud.tl) hud.tl.classList.toggle("czFold", folded());
  layout(hud, true);
}
/* the command bar from colossus_ui.js: a small Talk button until it gets focus */
export function patchCmd(cmd){
  if(!cmd || !cmd.el || !cmd.inp) return false;
  const proto = Object.getPrototypeOf(cmd);
  if(proto && !proto.__czUp57 && typeof proto.focus === "function" && typeof proto.show === "function"){
    const ofocus = proto.focus, oshow = proto.show;
    proto.focus = function(){ fold(this, false); return ofocus.apply(this, arguments); };
    proto.show = function(on){ const r = oshow.apply(this, arguments); if(on && !(this.focused && this.focused())) fold(this, true); if(!on){ fold(this, true); clearStyle(this.el); } return r; };
    proto.__czUp57 = 1;
  }
  if(!Object.prototype.hasOwnProperty.call(cmd, "__czBar")){ cmd.__czBar = 1;
    cmd.inp.addEventListener("focus", () => fold(cmd, false));
    cmd.inp.addEventListener("blur", () => { if(!String(cmd.inp.value || "").trim()) fold(cmd, true); });
    if(cmd.on && !(cmd.focused && cmd.focused())) fold(cmd, true);
  }
  return true;
}
/* C (no modifier, not typing) opens / folds the crew roster while aboard; nothing reaches the game (C is its stats key) */
function onKey(e){
  const d = doc(); if(!state.mode || !d || !d.body || !d.body.classList.contains("sl-aboard")) return;
  if(!(e.code === "KeyC" || e.key === "c" || e.key === "C") || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
  if(e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName || "")) return;
  e.preventDefault && e.preventDefault(); e.stopPropagation && e.stopPropagation(); e.stopImmediatePropagation && e.stopImmediatePropagation();
  if(e.type === "keydown" && !e.repeat) toggle("crew");
}
/* once per runtime: patch what it has made so far; also drops the classes if the runtime went away while they were on */
export function attach(rt){
  if(!rt) return false;
  state.rt = rt; css();
  if(rt.hud) patchHud(Object.getPrototypeOf(rt.hud));
  if(rt.cmd) patchCmd(rt.cmd);
  const away = !rt.me || rt.me.where !== "in" || rt.domGated || rt.hidden || !rt.hud || rt.hud.on === false || (rt.hud.root && rt.hud.root.isConnected === false);
  if(state.mode && away) clear(rt.hud);
  return true;
}
export function tick(){ try{ const d = doc(), rt = win().__SLcolossus || null; if(rt) attach(rt); else if(state.mode || (d && d.body && d.body.classList && d.body.classList.contains("sl-aboard"))) clear(state.rt && state.rt.hud); }catch(e){} }
export function boot(){
  const W = win(); if(W.__czHudUp57) return false; W.__czHudUp57 = 1;
  try{ W.addEventListener("keydown", onKey, true); W.addEventListener("keyup", onKey, true); }catch(e){}
  if(typeof W.setInterval === "function"){ const id = W.setInterval(tick, 250); if(id && id.unref) id.unref(); }
  tick(); return true;
}
export const _onKey = onKey;
if(typeof window !== "undefined" && !window.__slColossusNoBoot) boot();
