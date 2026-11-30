// up79 (+ up79b hotfix, same code): in-game HUD restyle helper (hud2.css does the look). HUD/UI only: never touches the scene, lights, fog or colour grading.
// What it adds to the game's existing HUD DOM (built once by game.js), without replacing any element or handler:
//  - body.hud2 (every hud2.css rule is scoped to it)
//  - Health / Chakra / Stamina name + % labels inside the existing bars, a "Lv. N" line in the level badge
//  - the minimap wrapped with a compass ring (N/E/S/W turn with the map, which turns with the camera), the area name and a ping chip under it
//  - the menu key shown on the Menu button
//  - clan row keys shown as "Shift 1".."Shift 4" (the game shows them as a shift arrow + number)
//  - Shift+1..4 always reach clan slot 1..4: the default keys already are Shift+Digit1..4 (game.js handles them and never fires
//    jutsu 1..4 for them); if a player rebound the clan slots elsewhere and left Shift+N unbound, Shift+N would have cast jutsu N,
//    so here it taps clan slot N instead (the rebound key keeps working too). A Shift+N the player bound to anything is left alone.
// Updates run on a 100 ms timer and write to the DOM only when a value changed. Nothing runs per frame.
const W = window, D = document;
const LBL = { hp: "Health", ck: "Chakra", st: "Stamina" };
const S = { lv: undefined, yaw: undefined, ping: undefined, key: undefined, pct: {} };
let hud = null, ring = null, ping = null, kbd = null, lvEl = null, rinObs = null, rinEl = null, n = 0, timer = 0;
const bars = {};
function el(tag, cls, txt) { const e = D.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
function keyName(c) {
  if (!c) return "";
  if (c.indexOf("Shift+") === 0) return "Shift " + keyName(c.slice(6));
  return c.replace(/^Key/, "").replace(/^Digit/, "").replace("ShiftLeft", "L-Shift").replace("ShiftRight", "R-Shift")
    .replace("ControlLeft", "L-Ctrl").replace("ControlRight", "R-Ctrl").replace("AltLeft", "L-Alt").replace(/^Arrow/, "");
}
function shiftLabel(t) { t = String(t || ""); return t.charAt(0) === "\u21e7" ? "Shift " + t.slice(1) : t; }
function relabelRin() {
  if (!rinEl) return;
  for (const k of rinEl.querySelectorAll(".k")) { const want = shiftLabel(k.textContent); if (k.textContent !== want) k.textContent = want; }
}
function attachRin() {
  const r = D.getElementById("rinBar");
  if (!r || r === rinEl) return;
  rinEl = r; relabelRin();
  if (rinObs) rinObs.disconnect();
  if (typeof MutationObserver === "function") { rinObs = new MutationObserver(relabelRin); rinObs.observe(r, { subtree: true, childList: true, characterData: true }); }
}
function setup() {
  hud = D.getElementById("hud");
  if (!hud) return false;
  D.body.classList.add("hud2");
  const tl = hud.querySelector(".hudTL"), tr = hud.querySelector(".hudTR");
  for (const k of ["hp", "ck", "st"]) {
    const b = tl && tl.querySelector(".bar." + k); if (!b) continue;
    let p = b.querySelector(".h2p");
    if (!p) { b.append(el("b", "h2n", LBL[k]), (p = el("em", "h2p", ""))); }
    bars[k] = p;
  }
  const port = tl && tl.querySelector(".hudPort");
  if (port) { lvEl = port.querySelector(".h2lv") || port.appendChild(el("span", "h2lv", "")); }
  const mm = D.getElementById("minimap");
  if (mm && tr && !mm.closest(".h2mm")) {
    const wrap = el("div", "h2mm"), box = el("div", "h2mmBox");
    ring = el("div", "h2ring"); ring.setAttribute("aria-hidden", "true");
    for (const [c, t] of [["cn", "N"], ["ce", "E"], ["cs", "S"], ["cw", "W"]]) ring.append(el("b", "h2c " + c, t));
    tr.insertBefore(wrap, mm);
    box.append(mm, ring); wrap.append(box);
    const zone = hud.querySelector(".zone"); if (zone) wrap.append(zone);
    ping = el("span", "h2ping h2off", ""); ping.setAttribute("role", "status"); ping.setAttribute("aria-label", "Ping"); wrap.append(ping);
  } else if (mm && mm.closest(".h2mm")) { const w = mm.closest(".h2mm"); ring = w.querySelector(".h2ring"); ping = w.querySelector(".h2ping"); }
  return true;
}
function pct(k, v, max) {
  const e = bars[k]; if (!e || !(max > 0) || typeof v !== "number") return;
  const p = Math.max(0, Math.min(100, Math.round((v / max) * 100)));
  if (S.pct[k] !== p) { S.pct[k] = p; e.textContent = p + "%"; }
}
function slow(G) {
  attachRin();
  if (!kbd) { const b = hud.querySelector(".hudBtns .whBtnPc"); if (b) { kbd = b.querySelector(".h2kbd") || b.appendChild(el("kbd", "h2kbd", "")); S.key = undefined; } }
  if (kbd) {
    let k = ""; try { const ks = G.input && G.input.getKeys && G.input.getKeys(); k = keyName(ks && ks.menu); } catch (e) {}
    if (k !== S.key) { S.key = k; kbd.textContent = k; kbd.style.display = k ? "" : "none"; }
  }
  if (ping) {
    let ms = null; try { const st = W.__SLnetStats && W.__SLnetStats(); ms = st && typeof st.rttMs === "number" ? st.rttMs : null; } catch (e) {}
    if (ms !== S.ping) {
      S.ping = ms;
      ping.classList.toggle("h2off", ms == null);
      ping.textContent = ms == null ? "" : "Ping " + ms + "ms";
      ping.setAttribute("data-q", ms == null ? "" : ms < 120 ? "good" : ms < 250 ? "ok" : "bad");
    }
  }
}
function tick() {
  if (!hud && !setup()) return;
  if (!hud.classList.contains("show")) return;
  const G = W.SL, g = G && G.game, p = g && g.player;
  if (n++ % 10 === 0) slow(G || {});
  if (p) {
    pct("hp", p.hp, p.maxHp); pct("ck", p.chakra, p.maxChakra); pct("st", p.stamina, p.maxStamina);
    const lv = p.profile && p.profile.level;
    if (lvEl && lv !== S.lv) { S.lv = lv; lvEl.textContent = lv != null ? "Lv. " + lv : ""; }
  }
  const y = g && g.cam && g.cam.yaw;
  if (ring && typeof y === "number" && isFinite(y) && (S.yaw === undefined || Math.abs(y - S.yaw) > 0.004)) { S.yaw = y; ring.style.setProperty("--h2yaw", y.toFixed(3) + "rad"); }
}
// Shift+1..4 -> clan slot 1..4 when the player's own keys leave Shift+N unbound (see the header). Window capture runs before
// the game's own window keydown listener.
function onKey(e) {
  if (!e.shiftKey || !/^Digit[1-4]$/.test(e.code || "")) return;
  const G = W.SL, inp = G && G.input;
  if (!inp || inp.capture || !G.playing || D.body.classList.contains("bwOn")) return;
  const t = e.target, tg = (t && t.tagName) || "";
  if (tg === "INPUT" || tg === "TEXTAREA" || tg === "SELECT" || (t && t.isContentEditable)) return;
  let a = null; try { a = inp.actionForCode("Shift+" + e.code); } catch (x) { return; }
  if (a) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (inp.shiftT) inp.shiftT.chord = true;   // the Shift press was part of a chord: no dodge on its release
  if (!e.repeat) inp.tap("rin" + e.code.slice(5));
}
export function start() {
  if (timer) return;
  addEventListener("keydown", onKey, true);
  timer = setInterval(tick, 100); tick();
}
export const __test = { tick, setup, onKey, keyName, shiftLabel, relabelRin, attachRin, state: S, get ring() { return ring; }, get ping() { return ping; } };
if (!W.__SLhud2NoAuto) start();
