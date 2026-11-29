/* colossus_ui.js (up41, up49: chakra power gauge, command bar, paint picker, service platform prompts): the Colossus HUD (one per station), the touch buttons, and the synthesized sound.
   DOM only (no THREE). Class names start with "cz". */
import * as L from "./colossus_lay.js?v=up52";
import * as C from "./colossus_core.js?v=up52";

const CSS = `
.czHud{position:fixed;inset:0;pointer-events:none;z-index:40;font-family:system-ui,sans-serif;color:#d9fbf4;text-shadow:0 1px 2px #000;user-select:none}
.czHud .czBox{position:absolute;background:rgba(6,16,20,.62);border:1px solid rgba(46,232,200,.35);border-radius:8px;padding:6px 8px;font-size:12px;line-height:1.35}
.czHud .czTL{left:calc(10px + var(--safe-l,0px));top:calc(10px + var(--safe-t,0px));min-width:190px}
.czHud .czTR{right:calc(10px + var(--safe-r,0px));top:calc(56px + var(--safe-t,0px));min-width:170px}
.czHud .czBL{left:calc(10px + var(--safe-l,0px));bottom:calc(12px + var(--safe-b,0px))}
.czHud .czBC{left:50%;transform:translateX(-50%);bottom:calc(14px + var(--safe-b,0px));text-align:center}
.czHud .czTC{left:50%;transform:translateX(-50%);top:calc(10px + var(--safe-t,0px));text-align:center;font-weight:700;letter-spacing:.08em}
.czHud .czBar{height:7px;border-radius:4px;background:rgba(255,255,255,.12);margin:2px 0 4px;overflow:hidden}.czHud .czBar i{display:block;height:100%;background:#2ee8c8}
.czHud .czBar.h i{background:linear-gradient(90deg,#ffd36a,#ff5a3a)}
.czHud .czSecs{display:grid;grid-template-columns:repeat(7,1fr);gap:3px;margin-top:4px}.czHud .czSec{font-size:10px;text-align:center;padding:2px 0;border-radius:4px;background:rgba(46,232,200,.18)}
.czHud .czSec.d1{background:rgba(255,211,106,.32)}.czHud .czSec.d2{background:rgba(255,106,58,.45)}.czHud .czSec.d3{background:rgba(120,0,0,.7);color:#ffb0b0}
.czHud .czAb{display:flex;gap:4px;flex-wrap:wrap;justify-content:center;max-width:min(96vw,640px)}
.czHud .czAb b{position:relative;display:inline-block;min-width:54px;padding:3px 5px;border-radius:6px;background:rgba(6,16,20,.7);border:1px solid rgba(46,232,200,.4);font-size:11px;font-weight:600;overflow:hidden}
.czHud .czAb b.off{opacity:.42}.czHud .czAb b em{position:absolute;left:0;bottom:0;height:3px;background:#2ee8c8;font-style:normal}
.czHud .czAb b u{text-decoration:none;color:#ffd36a;margin-right:3px}
.czHud .czCrew div{display:flex;justify-content:space-between;gap:8px}.czHud .czCrew .pl{color:#8fffb0}.czHud .czCrew .ai{color:#7fd4ff}.czHud .czCrew .x{color:#ff8a8a}.czHud .czCrew .v{color:#8a96a0}
.czHud .czAlert{position:absolute;left:50%;transform:translateX(-50%);top:calc(46px + var(--safe-t,0px));display:flex;flex-direction:column;gap:3px;align-items:center}
.czHud .czAlert div{background:rgba(70,8,8,.75);border:1px solid #ff5a3a;border-radius:6px;padding:2px 10px;font-size:12px;font-weight:700}
.czHud .czAlert div.l1{background:rgba(70,55,8,.7);border-color:#ffd36a}
.czHud .czPrompt{position:absolute;left:50%;top:58%;transform:translateX(-50%);background:rgba(6,16,20,.72);border:1px solid #2ee8c8;border-radius:8px;padding:4px 12px;font-size:13px;font-weight:700}
.czHud .czCross{position:absolute;left:50%;top:50%;width:6px;height:6px;margin:-3px 0 0 -3px;border-radius:50%;background:rgba(46,232,200,.85)}
.czHud .czBoot{position:absolute;left:50%;top:30%;transform:translateX(-50%);font-family:ui-monospace,monospace;font-size:14px;color:#2ee8c8;text-align:left;background:rgba(0,8,10,.6);padding:10px 16px;border-radius:8px}
.czHud .czLog{position:absolute;left:calc(10px + var(--safe-l,0px));bottom:calc(150px + var(--safe-b,0px));font-size:12px;max-width:min(60vw,360px)}.czHud .czLog div{opacity:.9}
.czHud.red::after{content:"";position:absolute;inset:0;box-shadow:inset 0 0 120px rgba(255,0,0,.35);animation:czPulse 1s infinite}
.czHud .czStatic{position:absolute;inset:0;background:repeating-linear-gradient(0deg,rgba(255,255,255,.04) 0 2px,transparent 2px 4px);opacity:0}
@keyframes czPulse{50%{opacity:.35}}
.czTouch{position:fixed;right:calc(8px + var(--safe-r,0px));bottom:calc(150px + var(--safe-b,0px));z-index:41;display:grid;grid-template-columns:repeat(4,52px);gap:6px;pointer-events:auto}
.czTouch button{width:52px;height:44px;border-radius:10px;border:1px solid rgba(46,232,200,.6);background:rgba(6,16,20,.7);color:#d9fbf4;font:600 10px system-ui,sans-serif;padding:0;touch-action:none}
.czTouch button:active,.czTouch button.on{background:rgba(46,232,200,.35)}
.czMsg{position:fixed;left:50%;top:22%;transform:translateX(-50%);z-index:45;background:rgba(6,16,20,.85);border:1px solid #2ee8c8;border-radius:10px;padding:10px 16px;color:#d9fbf4;font:600 14px system-ui,sans-serif;pointer-events:none;transition:opacity .6s;text-align:center;max-width:86vw}
.czHelp{position:fixed;inset:10% 8%;z-index:46;background:rgba(6,14,18,.95);border:1px solid #2ee8c8;border-radius:12px;padding:16px;color:#d9fbf4;font:13px/1.5 system-ui,sans-serif;overflow:auto;pointer-events:auto}
.czHud .czBar.c i{background:linear-gradient(90deg,#3a7bff,#7fd4ff)}.czHud .czBar.c.low i{background:linear-gradient(90deg,#ff3a3a,#ffb44a)}
.czCmd{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(64px + var(--safe-b,0px));z-index:42;display:flex;gap:6px;align-items:center;pointer-events:auto;width:min(92vw,520px)}
.czCmd input{flex:1;min-width:0;height:36px;border-radius:10px;border:1px solid rgba(46,232,200,.6);background:rgba(6,16,20,.82);color:#d9fbf4;font:600 14px system-ui,sans-serif;padding:0 10px;outline:none}
.czCmd input:focus{border-color:#ffd36a;box-shadow:0 0 0 2px rgba(255,211,106,.25)}
.czCmd button{height:36px;min-width:52px;border-radius:10px;border:1px solid rgba(46,232,200,.6);background:rgba(46,232,200,.22);color:#d9fbf4;font:700 12px system-ui,sans-serif}
@media (orientation:portrait){.czCmd{bottom:calc(196px + var(--safe-b,0px))}}
.czHelp .czPaint{display:flex;gap:6px;flex-wrap:wrap}.czHelp .czPaint button.on{outline:2px solid #ffd36a}
.czMap{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:46;width:min(94vw,640px);max-height:86vh;overflow:auto;background:rgba(6,14,18,.95);border:1px solid #2ee8c8;border-radius:12px;padding:10px 12px;color:#d9fbf4;font:12px/1.35 system-ui,sans-serif;pointer-events:auto}
.czMap h3{margin:0 0 6px;color:#2ee8c8;font-size:14px;display:flex;justify-content:space-between;align-items:center}.czMap h3 button{height:28px;border-radius:8px;border:1px solid #2ee8c8;background:rgba(46,232,200,.2);color:#d9fbf4;font-weight:700}
.czMap .dk{border:1px solid rgba(46,232,200,.25);border-radius:8px;padding:4px 6px;margin:4px 0}.czMap .dk.here{border-color:#ffd36a;background:rgba(255,211,106,.07)}.czMap .dk.lock{border-color:#ff4a4a;background:rgba(120,0,0,.25)}
.czMap .dk b{display:block;font-size:12px;margin-bottom:3px}.czMap .rm{display:inline-block;margin:2px;padding:3px 6px;border-radius:6px;background:rgba(46,232,200,.14);cursor:pointer;font-size:11px}
.czMap .rm.here{background:#ffd36a;color:#111;font-weight:700}.czMap .rm.d1{background:rgba(255,211,106,.3)}.czMap .rm.d2{background:rgba(255,106,58,.45)}.czMap .rm.d3{background:rgba(120,0,0,.7)}.czMap .rm.sealed{outline:1px solid #ff4a4a}
.czMap .rm.goal{outline:2px solid #2ee8c8}.czMap .info{margin-top:6px;padding:6px;border-radius:8px;background:rgba(46,232,200,.08);min-height:2.6em}
.czMapBtn{position:fixed;left:calc(10px + var(--safe-l,0px));top:calc(132px + var(--safe-t,0px));z-index:41;height:34px;min-width:58px;border-radius:10px;border:1px solid rgba(46,232,200,.6);background:rgba(6,16,20,.75);color:#d9fbf4;font:700 12px system-ui,sans-serif;pointer-events:auto}
@media (orientation:portrait){.czMapBtn{top:auto;bottom:calc(150px + var(--safe-b,0px))}}
.czHud .czMini{margin-top:4px;font-size:11px}.czHud .czMini .lk{color:#ff6a5a;font-weight:700}.czHud .czMini .jb{height:5px;border-radius:3px;background:rgba(255,255,255,.12);overflow:hidden;margin-top:2px}.czHud .czMini .jb i{display:block;height:100%;background:#ffd36a}
.czHelp h3{margin:.2em 0;color:#2ee8c8}.czHelp .czActs{display:flex;gap:8px;flex-wrap:wrap;margin:6px 0}.czHelp kbd{background:#1c2a30;border-radius:4px;padding:0 5px;color:#ffd36a}.czHelp button{margin-top:10px}
`;
const h = (tag, a = {}, ...kids) => { const e = document.createElement(tag); for(const k in a){ if(k === "class") e.className = a[k]; else if(k.startsWith("on")) e.addEventListener(k.slice(2), a[k]); else e.setAttribute(k, a[k]); } for(const c of kids) e.append(c); return e; };

export const KEYS = { light: "J", heavy: "K", throw: "F", block: "Q", dodge: "Shift", jump: "Space", interact: "E", sage: "V", realm: "R", origin: "T", formUp: "Y", baryon: "Z", gates: "B", fullbeast: "N", pill: "H" };
export const HELP = [
  ["Inside, walking", "WASD move · mouse/drag look · <kbd>Shift</kbd> run · <kbd>E</kbd> use (seats, lift buttons, service platforms, panels, hatch) · <kbd>Enter</kbd> command bar (type status, repair reactor, shields up, go to hangar…) · hold <kbd>E</kbd> 1 s = emergency exit · <kbd>H</kbd> this help"],
  ["Main Pilot", "<kbd>W</kbd>/<kbd>S</kbd> throttle · <kbd>A</kbd>/<kbd>D</kbd> turn · <kbd>Shift</kbd> boost · <kbd>Space</kbd> thruster hop · <kbd>Q</kbd> guard (hold) · <kbd>J</kbd> punch · <kbd>K</kbd> heavy punch · <kbd>F</kbd> kick · <kbd>Z</kbd> evade · <kbd>Y</kbd> kneel · <kbd>T</kbd> lock / switch target · <kbd>V</kbd> cockpit / outside view · <kbd>R</kbd> switch system (pilot → left arm → right arm)"],
  ["Abilities", "<kbd>1</kbd> Rocket Punch · <kbd>2</kbd> Ground Slam · <kbd>3</kbd> Energy Cannon · <kbd>4</kbd> Shield · <kbd>5</kbd> Reactor Burst · <kbd>6</kbd> Arm Launch (remote) · <kbd>7</kbd> Heavy Guard · <kbd>8</kbd> Overdrive · <kbd>9</kbd> vent heat · <kbd>0</kbd> recall / retrieve arms"],
  ["Arm control (arm station, or R as pilot)", "WASD fly · <kbd>Space</kbd> up · <kbd>Shift</kbd> down · <kbd>J</kbd> punch · <kbd>K</kbd> grab / throw · <kbd>0</kbd> recall · <kbd>X</kbd> drop arm to the ground"],
  ["Other stations", "Commander: <kbd>T</kbd> target · <kbd>B</kbd> orders (hold / follow / engage) · <kbd>N</kbd> AI crew on/off. Reactor: <kbd>1</kbd>-<kbd>4</kbd> power mode · <kbd>9</kbd> vent · <kbd>5</kbd> burst · <kbd>8</kbd> overdrive · <kbd>R</kbd> restart. Weapons: <kbd>J</kbd> / <kbd>3</kbd> cannon · <kbd>T</kbd> target. Defense: <kbd>4</kbd> shield · <kbd>Q</kbd> heavy guard."],
  ["Solo", "As Main Pilot every key works: you run any station that no other player holds. AI crew fill the rest (toggle with N)."],
  ["Stuck?", "Menu (Esc/Tab) → 🤖 Colossus → Safe reset (also at the top of this panel). Hold E 1 s to step outside from anywhere."],
  ["Mobile", "The game's own joystick and buttons drive the Colossus too (attack = punch, jump = hop, block = guard, dodge = run/boost, jutsu slots = abilities). The extra Colossus buttons cover the rest."]
];

export class HUD {
  constructor(){
    if(!document.getElementById("czCss")){ const s = h("style", { id: "czCss" }); s.textContent = CSS; document.head.append(s); }
    this.root = h("div", { class: "czHud", id: "czHud" });
    this.tl = h("div", { class: "czBox czTL" }); this.tr = h("div", { class: "czBox czTR" }); this.bc = h("div", { class: "czBox czBC" });
    this.tc = h("div", { class: "czBox czTC" }); this.al = h("div", { class: "czAlert" }); this.pr = h("div", { class: "czPrompt" }); this.cross = h("div", { class: "czCross" });
    this.boot = h("div", { class: "czBoot" }); this.log = h("div", { class: "czLog" }); this.stat = h("div", { class: "czStatic" });
    this.root.append(this.stat, this.tl, this.tr, this.bc, this.tc, this.al, this.pr, this.cross, this.boot, this.log);
    document.body.append(this.root); this.lines = []; this.last = {}; this.show(false); this._k = "";
  }
  show(on){ this.root.style.display = on ? "" : "none"; this.on = !!on; }
  set(el, html){ if(this.last[el] !== html){ this.last[el] = html; this[el].innerHTML = html; this[el].style.display = html ? "" : "none"; } }
  say(who, text){ this.lines.push({ t: performance.now(), s: "<b>" + esc(who) + ":</b> " + esc(text) }); if(this.lines.length > 5) this.lines.shift(); }
  /* V = view: {mode, station, room, prompt, focus, M (mech), remote (decoded), boot, me} */
  render(V){
    const M = V.M, S = V.S || M;
    if(V.mode === "out" || !S){   // outside: only the prompt (seals, terminal, hatch)
      for(const k of ["tl", "tr", "bc", "tc", "al", "boot", "log"]) this.set(k, "");
      this.cross.style.display = "none"; this.root.classList.remove("red"); this.set("pr", V.prompt ? esc(V.prompt) : ""); return;
    }
    const bar = (v, cls) => `<div class="czBar ${cls || ""}"><i style="width:${Math.max(0, Math.min(100, v)).toFixed(0)}%"></i></div>`;
    const secs = C.SEC.map(s => { const r = S.h ? S.h[s] : C.ratio(M, s); const d = r <= 0 ? 3 : r < 0.25 ? 2 : r < 0.5 ? 1 : 0; return `<div class="czSec d${d}" title="${L.SEC_NAME[s]}">${{ head: "HEAD", chest: "CHST", reactor: "RCT", larm: "L-A", rarm: "R-A", lleg: "L-L", rleg: "R-L" }[s]}<br>${Math.round(r * 100)}</div>`; }).join("");
    const energy = S.energy, heat = S.heat, integ = M ? C.integrity(M) : (C.SEC.reduce((a, s) => a + S.h[s] * C.SEC_MAX[s], 0) / C.SEC.reduce((a, s) => a + C.SEC_MAX[s], 0));
    const flags = [M && M.shieldT > 0 || S.shield ? "SHIELD" : "", M && M.odT > 0 || S.od ? "OVERDRIVE" : "", M && M.vulnT > 0 || S.vuln ? "VULNERABLE" : "", M && M.guard || S.guard ? "GUARD" : "", M && M.overheatT > 0 || S.hot ? "OVERHEAT" : ""].filter(Boolean).join(" · ");
    const armTxt = s => { const A = M ? M.arms[s] : S.arms[s]; const r = S.h ? S.h[s === "L" ? "larm" : "rarm"] : C.ratio(M, s === "L" ? "larm" : "rarm"); return (s === "L" ? "L-arm " : "R-arm ") + (r <= 0 ? "DESTROYED" : A.state.toUpperCase()) + (A.state !== "docked" && A.energy != null ? " " + Math.round(A.energy) + "%" : ""); };
    const legs = S.h ? (S.h.lleg + S.h.rleg) / 2 : (C.ratio(M, "lleg") + C.ratio(M, "rleg")) / 2;
    this.root.classList.toggle("red", !!V.red);
    this.stat.style.opacity = V.static ? String(V.static) : "0";
    const ck = V.ck && V.ck.on ? `<div style="font-size:11px">Chakra power ${Math.round(V.ck.frac * 100)}% · x${V.ck.mul.toFixed(2)}${V.ck.zero ? " · <b style='color:#ff8a6a'>LOW POWER</b>" : V.ck.low ? " · weak" : ""}</div><div class="czBar c${V.ck.low ? " low" : ""}"><i style="width:${(V.ck.frac * 100).toFixed(0)}%"></i></div>` : "";
    if(V.mode === "walk" || V.mode === "ride"){
      this.set("tl", `<b>${esc(V.roomName || "")}</b><br><span style="opacity:.8">${esc(V.sign || "")}</span>${bar(integ * 100)}<div style="font-size:11px">Integrity ${Math.round(integ * 100)}% · Energy ${Math.round(energy)} · ${S.on || (M && M.reactorOn) ? "Reactor online" : "Reactor offline"}</div>${ck}${V.mini || ""}`);
      this.set("tr", crewHtml(V)); this.set("bc", `<span style="opacity:.85">${V.mode === "ride" ? "Riding the service lift…" : "WASD walk · Shift run · E use · hold E exit · M deck map · Enter talk · H help"}</span>`); this.set("tc", "");
      this.cross.style.display = "";
    } else if(V.mode === "seat"){
      const st = L.STATION[V.station], focus = V.focus || V.station;
      this.set("tc", `${esc(st.name.toUpperCase())}${V.solo ? " · SOLO" : ""}${focus !== V.station ? " · CONTROLLING " + (focus === "larm" ? "LEFT ARM" : focus === "rarm" ? "RIGHT ARM" : focus.toUpperCase()) : ""}`);
      const tgt = V.target ? `Target: <b>${esc(V.target)}</b>` : "No target (T)";
      this.set("tl", `<b>TETSUGAMI</b> · ${esc((S.state || "").toUpperCase())}${flags ? " · <span style='color:#ffd36a'>" + flags + "</span>" : ""}<br>Integrity ${Math.round(integ * 100)}%${bar(integ * 100)}Energy ${Math.round(energy)}${bar(energy)}Heat ${Math.round(heat)}${bar(heat, "h")}${ck}<div class="czSecs">${secs}</div><div style="margin-top:4px;font-size:11px">${armTxt("L")} · ${armTxt("R")}<br>Legs ${Math.round(legs * 100)}% · Speed ${Math.abs(S.vel || 0).toFixed(1)} m/s · Power ${esc(M ? M.power : "")}<br>${tgt} · Orders ${esc(M ? M.order.toUpperCase() : "")}</div>`);
      this.set("tr", crewHtml(V) + (V.mini || ""));
      this.set("bc", abilHtml(V));
      this.cross.style.display = V.view === "ext" ? "none" : "";
    } else this.set("tl", "");
    // alerts
    const al = (M ? M.alerts : []).slice(-3).map(a => `<div class="l${a.lvl}">⚠ ${esc(a.text)}</div>`).join("");
    this.set("al", al);
    this.set("pr", V.prompt ? esc(V.prompt) : "");
    this.set("boot", V.boot && V.boot.length ? V.boot.map(l => "› " + esc(l)).join("<br>") : "");
    const now = performance.now(); this.lines = this.lines.filter(l => now - l.t < 9000);
    this.set("log", this.lines.map(l => `<div>${l.s}</div>`).join(""));
  }
}
function crewHtml(V){
  const M = V.M, S = V.S || M; if(!S) return "";
  const rows = L.STATIONS.map(s => {
    const raw = M ? M.st[s.id].who : null, enc = !M && S.st ? S.st[s.id] : "";
    const status = M ? C.stationStatus(M, s.id) : (S.h && S.h[s.sec] <= 0 ? "disabled" : enc ? (enc[0] === "@" ? "ai" : "player") : "vacant");
    const name = M ? (raw ? raw.name : "") : (enc ? (enc[0] === "@" ? enc.slice(1) : (V.names && V.names[enc]) || "Player") : "");
    const cls = status === "player" ? "pl" : status.startsWith("ai") ? "ai" : status === "disabled" ? "x" : "v";
    const label = status === "player" ? esc(name) : status.startsWith("ai") ? "AI " + esc(name) + (status === "ai-damaged" ? " ⚠" : "") + (raw && raw.off ? ` <span style="opacity:.7">· ${esc(String(raw.off).replace(/^.*Deck · /, ""))}</span>` : "") : status === "disabled" ? "DISABLED" : status === "damaged" ? "DAMAGED" : "vacant";
    return `<div><span>${s.short}</span><span class="${cls}">${label}</span></div>`;
  }).join("");
  return `<div class="czCrew"><b>Crew</b>${rows}</div>`;
}
function abilHtml(V){
  const M = V.M; if(!M) return "";
  const focus = V.focus || V.station;
  if(focus === "larm" || focus === "rarm"){
    const A = M.arms[focus === "larm" ? "L" : "R"];
    return `<div class="czAb"><b>${A.state.toUpperCase()} · ${Math.round(A.energy)}%</b><b><u>WASD</u>fly</b><b><u>J</u>punch</b><b><u>K</u>${A.grab ? "throw" : "grab"}</b><b><u>0</u>recall</b><b><u>1</u>rocket</b><b><u>6</u>launch</b><b><u>X</u>drop</b></div>`;
  }
  return `<div class="czAb">` + C.ABIL_IDS.map(id => { const a = C.ABIL[id], cd = M.cd[id], why = C.canUse(M, id, a.st === "arm" ? null : undefined), mine = V.can ? V.can(id) : true;
    const k = cd > 0 ? (1 - cd / a.cd) * 100 : 100; return `<b class="${why && why !== "cooling down" || !mine ? "off" : ""}" title="${esc(why)}"><u>${a.key}</u>${esc(a.name)}${id === "guard" && M.guard ? " ON" : ""}<em style="width:${k.toFixed(0)}%"></em></b>`; }).join("") + `</div>`;
}
const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/* ------------------------------------------------------------------ toasts, help */
export function msg(text, ms = 3200){
  let el = document.getElementById("czMsg"); if(!el){ el = h("div", { class: "czMsg", id: "czMsg" }); document.body.append(el); }
  el.textContent = text; el.style.opacity = "1"; clearTimeout(el._t); el._t = setTimeout(() => { el.style.opacity = "0"; }, ms);
}
/* the controls panel; acts = extra buttons [[label, fn], ...] (safe reset, leave) shown on top */
export function help(on, acts, paint){
  let el = document.getElementById("czHelp");
  if(on === false || (on == null && el)){ el && el.remove(); return false; }
  if(el) el.remove();
  el = h("div", { class: "czHelp", id: "czHelp" }, h("h3", {}, "TETSUGAMI Colossus · controls"));
  if(acts && acts.length){ const row = h("div", { class: "czActs" }); for(const [lbl, fn] of acts) row.append(h("button", { class: "btn", onclick: () => { help(false); try{ fn(); }catch(e){} } }, lbl)); el.append(row); }
  if(paint && paint.ids){ const row = h("div", { class: "czPaint" }); row.append(h("b", {}, "Paint: "));
    for(const id of paint.ids){ const b = h("button", { class: "btn" + (id === paint.cur ? " on" : ""), onclick: () => { try{ paint.set(id); }catch(e){} help(false); } }, paint.names[id] || id); row.append(b); } el.append(row); }
  for(const [t, d] of HELP){ const p = h("p"); p.innerHTML = "<b>" + t + "</b><br>" + d; el.append(p); }
  el.append(h("button", { class: "btn", onclick: () => help(false) }, "Close (H)")); document.body.append(el); return true;
}

/* ------------------------------------------------------------------ the deck map (up51): M or the MAP button while aboard */
export class DeckMap {
  constructor(onPick){
    this.onPick = onPick; this.on = false; this.goal = null; this.data = null;
    this.el = h("div", { class: "czMap", id: "czMap" }); this.el.style.display = "none"; document.body.append(this.el);
    this.btn = h("button", { class: "czMapBtn", id: "czMapBtn", onclick: e => { e.preventDefault(); e.stopPropagation(); this.toggle(); } }, "🗺 MAP"); this.btn.style.display = "none"; document.body.append(this.btn);
    this.el.addEventListener("pointerdown", e => e.stopPropagation());
  }
  showBtn(on){ this.btn.style.display = on ? "" : "none"; if(!on) this.show(false); }
  toggle(){ this.show(!this.on); }
  show(on){ this.on = !!on; this.el.style.display = on ? "" : "none"; if(on && this.data) this.render(this.data); }
  /* data: { decks: mapData(), info: text, title } */
  render(data){
    this.data = data; if(!this.on) return;
    const esc2 = esc, rows = data.decks.map(d => `<div class="dk${d.here ? " here" : ""}${d.lock ? " lock" : ""}"><b style="color:${d.col}">${esc2(d.name)}${d.lock ? " · LOCKDOWN" : ""}${d.here ? " · you are here" : ""}</b>` +
      d.rooms.map(r => { const dd = r.hp <= 0 ? 3 : r.hp < 0.25 ? 2 : r.hp < 0.5 ? 1 : 0; return `<span class="rm d${dd}${r.here ? " here" : ""}${r.sealed ? " sealed" : ""}${this.goal === r.id ? " goal" : ""}" data-id="${esc2(r.id)}" title="${esc2(r.func)}">${esc2(r.icon)} ${esc2(r.name)}</span>`; }).join("") + `</div>`).join("");
    this.el.innerHTML = `<h3><span>TETSUGAMI · DECK MAP</span><button data-x="1">Close (M)</button></h3>${rows}<div class="info">${esc2(data.info || "Tap a room: what it does and how to get there.")}</div>`;
    for(const b of this.el.querySelectorAll(".rm")) b.addEventListener("click", e => { e.stopPropagation(); this.goal = b.getAttribute("data-id"); try{ this.onPick && this.onPick(this.goal); }catch(err){} });
    const x = this.el.querySelector("[data-x]"); if(x) x.addEventListener("click", e => { e.stopPropagation(); this.show(false); });
  }
  hide(){ this.show(false); this.btn.style.display = "none"; }
  remove(){ this.el.remove(); this.btn.remove(); }
}

/* ------------------------------------------------------------------ touch buttons (mobile) */
export class Touch {
  constructor(){ this.el = h("div", { class: "czTouch", id: "czTouch" }); document.body.append(this.el); this.pressed = {}; this.held = {}; this.key = ""; this.show(false); }
  show(on){ this.el.style.display = on ? "" : "none"; }
  layout(kind){
    if(kind === this.key) return; this.key = kind; this.el.innerHTML = "";
    const B = (lbl, act, hold) => { const b = h("button", {}, lbl);
      const dn = e => { e.preventDefault(); e.stopPropagation(); this.pressed[act] = true; if(hold){ this.held[act] = true; b.classList.add("on"); } };
      const up = e => { e.preventDefault(); this.held[act] = false; b.classList.remove("on"); };
      b.addEventListener("pointerdown", dn); b.addEventListener("pointerup", up); b.addEventListener("pointercancel", up); b.addEventListener("pointerleave", up); this.el.append(b); };
    if(kind === "walk"){ B("USE", "interact"); B("RUN", "dodge", true); B("MAP", "czmap"); B("HELP", "pill"); B("EXIT", "exit"); }
    else if(kind === "arm"){ B("PUNCH", "light"); B("GRAB", "heavy"); B("UP", "jump", true); B("DOWN", "dodge", true); B("RECALL", "jutsu10"); B("ROCKET", "jutsu1"); B("DROP", "formSkill"); B("SYS", "realm"); B("STAND", "interact"); }
    else if(kind === "pilot"){
      B("PUNCH", "light"); B("HEAVY", "heavy"); B("KICK", "throw"); B("GUARD", "block", true);
      B("BOOST", "dodge", true); B("HOP", "jump"); B("EVADE", "baryon"); B("TARGET", "origin");
      B("ROCKET", "jutsu1"); B("SLAM", "jutsu2"); B("CANNON", "jutsu3"); B("SHIELD", "jutsu4");
      B("BURST", "jutsu5"); B("LAUNCH", "jutsu6"); B("H.GUARD", "jutsu7"); B("O.DRIVE", "jutsu8");
      B("VENT", "jutsu9"); B("RECALL", "jutsu10"); B("VIEW", "sage"); B("SYS", "realm"); B("STAND", "interact");
    } else { B("1", "jutsu1"); B("2", "jutsu2"); B("3", "jutsu3"); B("4", "jutsu4"); B("5", "jutsu5"); B("8", "jutsu8"); B("9", "jutsu9"); B("ACT", "light"); B("TARGET", "origin"); B("ORDER", "gates"); B("AI", "fullbeast"); B("STAND", "interact"); }
  }
  take(){ const p = this.pressed; this.pressed = {}; return { pressed: p, held: { ...this.held } }; }
  remove(){ this.el.remove(); }
}

/* ------------------------------------------------------------------ sound (WebAudio synth, no files) */
export class Sound {
  constructor(){ this.ctx = null; this.vol = 0.5; this.hum = null; this.alarmT = 0; }
  get ok(){ try{ if(!this.ctx){ const AC = window.AudioContext || window.webkitAudioContext; if(!AC) return false; this.ctx = new AC(); this.out = this.ctx.createGain(); this.out.gain.value = this.vol; this.out.connect(this.ctx.destination); } if(this.ctx.state === "suspended") this.ctx.resume(); return true; }catch(e){ return false; } }
  tone(type, f0, f1, dur, vol = 0.2, at = 0){ if(!this.ok) return; const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); o.connect(g); g.connect(this.out); o.start(t); o.stop(t + dur + 0.05); }
  noise(dur, vol = 0.3, lp = 600, at = 0){ if(!this.ok) return; const c = this.ctx, t = c.currentTime + at, n = Math.floor(c.sampleRate * dur), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for(let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); f.type = "lowpass"; f.frequency.value = lp; s.buffer = b; g.gain.value = vol; s.connect(f); f.connect(g); g.connect(this.out); s.start(t); }
  step(pw = 1, near = 1){ const v = 0.45 * near; this.noise(0.5, v * pw, 180); this.tone("sine", 70, 32, 0.45, v * 0.9); this.tone("square", 220, 140, 0.12, 0.04 * near, 0.05); }
  hydraulic(){ this.noise(0.35, 0.08, 1400); this.tone("sawtooth", 180, 110, 0.3, 0.03); }
  impact(big){ this.noise(big ? 0.7 : 0.35, big ? 0.6 : 0.35, big ? 500 : 900); this.tone("triangle", big ? 140 : 260, 40, big ? 0.6 : 0.3, 0.25); }
  launch(){ this.noise(1.2, 0.35, 2400); this.tone("sawtooth", 90, 600, 0.9, 0.08); }
  charge(){ this.tone("sine", 200, 1400, 1.0, 0.12); this.tone("triangle", 400, 2200, 1.0, 0.05); }
  beam(){ this.tone("sawtooth", 1200, 900, 1.6, 0.07); this.noise(1.6, 0.12, 3000); }
  alarm(){ const now = performance.now(); if(now - this.alarmT < 1600) return; this.alarmT = now; this.tone("square", 880, 880, 0.25, 0.06); this.tone("square", 660, 660, 0.25, 0.06, 0.3); }
  beep(){ this.tone("sine", 1320, 1320, 0.07, 0.06); }
  door(){ this.noise(0.5, 0.05, 900); this.tone("sine", 160, 120, 0.4, 0.03); }
  announce(){ this.tone("sine", 660, 660, 0.12, 0.07); this.tone("sine", 990, 990, 0.18, 0.07, 0.14); }
  startup(){ for(let i = 0; i < 5; i++) this.tone("sine", 60 + i * 40, 120 + i * 80, 1.4, 0.06, i * 0.9); this.noise(2.5, 0.1, 400, 0.5); }
  shutdown(){ this.tone("sawtooth", 300, 30, 2.5, 0.08); this.noise(2, 0.08, 300); }
  /* up51: inside the decks */
  foot(metal = 1){ this.noise(0.07, 0.035 * metal, 2400); this.tone("triangle", 180 + Math.random() * 40, 90, 0.06, 0.015 * metal); }
  siren(){ const now = performance.now(); if(now - (this.sirenT || 0) < 2200) return; this.sirenT = now; this.tone("sawtooth", 520, 900, 0.9, 0.05); this.tone("sawtooth", 900, 520, 0.9, 0.05, 1.0); }
  steam(){ this.noise(0.9, 0.06, 3200); }
  chime(){ this.tone("sine", 880, 880, 0.12, 0.05); this.tone("sine", 1175, 1175, 0.16, 0.05, 0.12); this.tone("sine", 1568, 1568, 0.22, 0.04, 0.26); }
  note(i){ const sc = [262, 294, 330, 392, 440, 523]; this.tone("sine", sc[i % sc.length], sc[i % sc.length], 0.5, 0.025); }
  humOn(level){ if(!this.ok) return; const c = this.ctx;
    if(!this.hum){ const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(); o.type = "sawtooth"; o2.type = "sine"; o.frequency.value = 48; o2.frequency.value = 96; g.gain.value = 0; const f = c.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 260; o.connect(f); o2.connect(f); f.connect(g); g.connect(this.out); o.start(); o2.start(); this.hum = { o, o2, g, f }; }
    this.hum.g.gain.setTargetAtTime(Math.max(0, level) * 0.05, c.currentTime, 0.3); }
  humPitch(k){ if(this.hum && this.ctx){ this.hum.o.frequency.setTargetAtTime(48 * k, this.ctx.currentTime, 0.4); this.hum.o2.frequency.setTargetAtTime(96 * k, this.ctx.currentTime, 0.4); } }
  stopHum(){ if(this.hum && this.ctx) this.hum.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2); }
}

/* ------------------------------------------------------------------ the command bar (up49): only while aboard. Typing
   never reaches the game (every key event stops at the box), Enter sends, Esc leaves the box. */
export class CmdBar {
  constructor(onSend){
    if(!document.getElementById("czCss")){ const st = h("style", { id: "czCss" }); st.textContent = CSS; document.head.append(st); }
    this.onSend = onSend;
    this.el = h("div", { class: "czCmd", id: "czCmd" });
    this.inp = h("input", { type: "text", maxlength: "80", placeholder: "Talk to the TETSUGAMI (Enter) · try: status, repair, shields up", autocomplete: "off", autocapitalize: "off", spellcheck: "false", enterkeyhint: "send" });
    this.btn = h("button", { type: "button" }, "Send");
    const stop = e => { e.stopPropagation(); if(e.stopImmediatePropagation) e.stopImmediatePropagation(); };
    for(const ev of ["keydown", "keyup", "keypress"]) this.inp.addEventListener(ev, e => {
      stop(e);
      if(ev === "keydown" && e.key === "Enter"){ e.preventDefault(); this.send(); }
      else if(ev === "keydown" && e.key === "Escape"){ e.preventDefault(); this.inp.blur(); }
    });
    for(const ev of ["pointerdown", "touchstart", "mousedown"]){ this.inp.addEventListener(ev, stop, { passive: true }); this.btn.addEventListener(ev, stop, { passive: true }); }
    this.btn.addEventListener("click", e => { stop(e); if(this.inp.value.trim()) this.send(); else this.focus(); });
    this.el.append(this.inp, this.btn); document.body.append(this.el); this.show(false);
  }
  show(on){ this.on = !!on; this.el.style.display = on ? "" : "none"; if(!on) this.blur(); }
  focused(){ return document.activeElement === this.inp; }
  focus(){ if(this.on) try{ this.inp.focus(); }catch(e){} }
  blur(){ try{ this.inp.blur(); }catch(e){} }
  send(){ const t = this.inp.value.trim(); this.inp.value = ""; if(t && this.onSend) this.onSend(t); }
  remove(){ this.el.remove(); }
}
