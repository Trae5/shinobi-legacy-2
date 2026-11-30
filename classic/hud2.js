// up79 (+ up79b, up79c, up79d hotfixes): in-game HUD restyle helper (hud2.css does the look). HUD/UI only: never touches the scene, lights, fog or colour grading.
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
  try { watchSlots(); watchFloaters(); healTick(G); } catch (e) {}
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

// ---- up79c: hotbar icon self-heal. game.js writes a slot's icon only when the slot's key (id|cost|cooldown) changes, and
// jutsu_names.js paints the atlas icon only for spans still on its pending list when the sheet arrives. On a cold first load
// (1 MB sheet, slow network) an icon that was not ready at that one moment was never asked for again, so the slot kept a
// blank / emoji / "·" until a reload. Here every assigned slot is checked (cheap string compares) and redrawn when its icon
// is missing, stale or wrong: every 1 s for 20 s after the HUD shows / the player spawns, every 3 s after that, and at once on
// fonts ready, page load, pageshow, tab visible and any slot change. A sheet that failed falls back to the emoji, and with no
// emoji to the name's initial: an assigned slot is never blank.
const now = () => (typeof performance !== "undefined" && performance.now ? performance.now() : Date.now());
const HS = { since: 0, playing: false, last: 0, fixes: 0, J: null, rinObs: null, slotObs: null, floObs: null, lastReset: 0, dupResets: 0 };
function jutsuTable() {
  if (HS.J) return HS.J;
  try { const c = W.__SL2cctx && W.__SL2cctx(); if (c && c.JUTSU) HS.J = c.JUTSU; } catch (e) {}
  return HS.J;
}
function byTitle(J, t) {   // the clan row has no id on the slot: its title starts with the technique's name
  if (!J || !t) return null; let best = null, bl = 0;
  const JN = W.__slJN;
  for (const k in J) { const e = J[k]; if (!e) continue;
    for (const n of [e.name, JN && JN.oldOf && JN.oldOf(k)]) if (n && n.length > bl && t.indexOf(n) === 0) { best = e; bl = n.length; } }   // new or pre-rename name
  return best;
}
function initialOf(e) { const n = String((e && e.name) || "?").replace(/^[^A-Za-z0-9]+/, ""); return (n[0] || "?").toUpperCase(); }
function kidOf(el) { const k = el.children || el.childNodes || []; for (let i = 0; i < k.length; i++) if (k[i] && k[i].nodeType !== 3) return k[i]; return null; }
// why an assigned slot's icon needs redrawing: "" when it is fine

// ---- up79d: the HUD no longer trusts that a painted icon is visible. An atlas icon is a span whose picture comes from a
// CSS rule (#jnIcCss, injected by jutsu_names.js, url relative to the page). Here every HUD icon also gets its picture
// inline, from an absolute URL next to this file, and only once this file's own copy of that sheet has really loaded
// (kept referenced, retried 4 times). Until then, or if it never loads, the slot shows the jutsu's emoji / initial.
const ICON_BASE = (() => { try { return new URL("icons/", import.meta.url).href; } catch (e) { return "icons/"; } })();
const PR = [];   // PR[n] = { im, st: 1 loading / 2 ok / 3 failed, tries, url }
function sheetAbs(n) { const JN = W.__slJN, S = JN && JN.atlas && JN.atlas.sheets[n]; if (!S) return null; return ICON_BASE + S.f + "?v=" + ((JN.icons && JN.icons.v) || "up59"); }
function probe(n) {
  let p = PR[n]; if (p && (p.st === 1 || p.st === 2 || (p.st === 3 && p.tries >= 5))) return p.st;
  const url = sheetAbs(n); if (!url || typeof Image !== "function") return 3;
  p = PR[n] = p || { tries: 0, st: 0, url }; if (p.st === 3 && now() < (p.next || 0)) return 3;
  p.st = 1; p.tries++;
  try { const im = new Image(); p.im = im;
    im.onload = () => { p.st = (im.naturalWidth === 0) ? 3 : 2; if (p.st === 3) p.next = now() + 2000 * p.tries; else soon(); };
    im.onerror = () => { p.st = 3; p.next = now() + 2000 * p.tries; soon(); };
    im.src = url;
  } catch (e) { p.st = 3; p.next = now() + 4000; }
  return p.st;
}
function emOf(v) { const JN = W.__slJN; return +(v * 1.25 / JN.atlas.cell).toFixed(4) + "em"; }
function decorate(span, c) {   // inline picture, absolute URL: independent of #jnIcCss and of the page's base URL
  const JN = W.__slJN, S = JN.atlas.sheets[c.sheet], st = span.style;
  st.backgroundImage = 'url("' + PR[c.sheet].url + '")'; st.backgroundSize = emOf(S.w) + " " + emOf(S.h);
  st.backgroundRepeat = "no-repeat"; st.backgroundPosition = "-" + emOf(c.x) + " -" + emOf(c.y);
  st.display = "inline-block"; st.width = "1.25em"; st.height = "1.25em"; st.opacity = "1"; st.visibility = "visible";
  span.setAttribute("data-h2d", String(c.sheet));
}
function showEmoji(icEl, e) {
  const JN = W.__slJN; let em = e.icon || ""; if (!em && JN && JN.emojiOf) { try { em = JN.emojiOf(JN.idOf(e)) || ""; } catch (x) {} }
  icEl.textContent = "";
  if (em) { const t = D.createElement("span"); t.className = "h2em"; t.textContent = em; icEl.appendChild(t); }
  else { const b = D.createElement("span"); b.className = "h2ini"; b.textContent = initialOf(e); icEl.appendChild(b); }
}
function iconState(icEl, e) {
  const JN = W.__slJN, kid = kidOf(icEl), txt = String(icEl.textContent || "").trim();
  if (!kid && (!txt || txt === "\u00b7")) return "blank";
  if (!JN || !JN.cellOf || !JN.icons || !JN.atlas) return "";
  let c = null; try { c = JN.cellOf(e); } catch (x) {}
  if (!c) return "";
  const ps = probe(c.sheet), cls = kid ? String(kid.className || "") : "";
  if (ps !== 2) {                                                   // the picture is not really there (yet / ever)
    if (kid && cls.indexOf("jnS") >= 0) return "unready";          // a painted icon with no picture behind it = blank slot
    if (kid && cls.indexOf("h2em") < 0 && cls.indexOf("h2ini") < 0 && cls.indexOf("jnF") < 0) return "unready";
    return "";                                                      // emoji showing: fine until the sheet arrives
  }
  if (!kid || cls.indexOf("h2em") >= 0 || cls.indexOf("h2ini") >= 0) return "emoji";   // icon exists and is loaded
  if (kid.getAttribute && kid.getAttribute("data-jn") !== c.id) return "wrong";
  if (cls.indexOf("jnS") < 0) return "stale";                       // jnF placeholder that missed its paint
  if (kid.getAttribute("data-h2d") !== String(c.sheet)) return "decorate";
  return "";
}
function draw(icEl, e) {
  const JN = W.__slJN; let c = null;
  try { c = JN && JN.cellOf ? JN.cellOf(e) : null; } catch (x) {}
  if (c && probe(c.sheet) === 2) {                                  // this file's copy of the sheet is loaded: draw the icon ourselves
    let k = kidOf(icEl);
    if (!(k && k.getAttribute && k.getAttribute("data-jn") === c.id && String(k.className || "").indexOf("jnS") >= 0)) {
      k = D.createElement("span"); k.setAttribute("data-jn", c.id); k.setAttribute("role", "img"); if (e.icon) k.setAttribute("aria-label", e.icon);
      icEl.textContent = ""; icEl.appendChild(k);
    }
    k.className = "jnIc jnS" + c.sheet; k.textContent = ""; decorate(k, c); return;
  }
  showEmoji(icEl, e);                                               // never blank
}
function healSlot(b, e, viaKey) {
  const icEl = b.querySelector && b.querySelector(".ic"); if (!icEl || !e) return 0;
  const why = iconState(icEl, e); if (!why) return 0;
  draw(icEl, e); HS.last_why = why;
  if (why === "decorate" || why === "unready") { HS.fixes++; return 1; }   // the slot itself is right: no game redraw needed
  b.__h2n = (b.__h2n || 0) + 1; HS.quiet = now() + 400;
  if (viaKey && b.dataset && b.__h2n <= 6) b.dataset.id = "";                    // the game redraws the slot (icon, cost, title) next frame too
  HS.fixes++; return 1;
}
function heal() {
  const J = jutsuTable(); if (!J) return 0; let n = 0;
  for (const b of [...D.querySelectorAll("#hud .jbar .jslot"), ...D.querySelectorAll("#touch .tjutsu .jslot")]) {
    if (b.classList.contains("item") || b.classList.contains("tflip")) continue;
    const id = b.dataset && b.dataset.id ? String(b.dataset.id).split("|")[0] : ""; if (!id || !J[id]) continue;
    n += healSlot(b, J[id], true);
  }
  for (const b of D.querySelectorAll("#rinBar .jslot.rin")) {
    if (b.classList.contains("origin")) continue;
    const t = b.title || b.getAttribute && b.getAttribute("title") || ""; if (!t || /^Empty/.test(t)) continue;
    n += healSlot(b, byTitle(J, t), false);
  }
  return n;
}
function healTick(G) {
  const playing = !!(G && G.playing), t = now();
  if (playing && !HS.playing) HS.since = t;                       // spawned / back in the world
  HS.playing = playing;
  if (!HS.since) HS.since = t;
  const every = t - HS.since < 20000 ? 1000 : 3000;
  if (t - HS.last >= every) { HS.last = t; heal(); }
}
function soon() { HS.last = 0; HS.since = now(); }
function slotChanged() { if (now() >= (HS.quiet || 0)) soon(); }   // a change the check itself made does not re-arm it
function watchSlots() {
  if (HS.slotObs || typeof MutationObserver !== "function" || !hud) return;
  const jb = hud.querySelector(".jbar"); if (!jb) return;
  HS.slotObs = new MutationObserver(slotChanged);                         // a loadout change: re-check right away
  HS.slotObs.observe(jb, { subtree: true, attributes: true, attributeFilter: ["data-id"] });
}
// one "Reset" over the training dummy per 0.9 s: a hit bigger than its health resets it, and a multi-hit jutsu reset it
// several times in a row, drawing the label two or three times on top of itself
function onFloaters(list) {
  for (const m of list) for (const node of m.addedNodes || []) {
    if (!node || !node.classList || !node.classList.contains("dmg") || node.textContent !== "Reset") continue;
    const t = now(); if (t - HS.lastReset < 900) { HS.dupResets++; try { node.remove(); } catch (e) {} } else HS.lastReset = t;
  }
}
function watchFloaters() {
  if (HS.floObs || typeof MutationObserver !== "function") return;
  const f = D.getElementById("floaters"); if (!f) return;
  HS.floObs = new MutationObserver(onFloaters);
  HS.floObs.observe(f, { childList: true });
}
function onEvents() {
  try { if (D.fonts && D.fonts.ready && D.fonts.ready.then) D.fonts.ready.then(soon, () => {}); } catch (e) {}
  addEventListener("load", soon); addEventListener("pageshow", soon);
  D.addEventListener("visibilitychange", () => { if (!D.hidden) soon(); });
}

// window.__SLhudDiag(): what the player's browser really shows for the hotbar (paste the output to the developer)
function diagSlot(b, J) {
  const cs = (el, pseudo) => { try { const s = getComputedStyle(el, pseudo || null); const o = {}; for (const k of ["display", "visibility", "opacity", "zIndex", "position", "width", "height", "fontSize", "color", "backgroundImage", "backgroundSize", "backgroundPosition", "transform", "content", "inset", "filter"]) o[k] = s[k]; return o; } catch (e) { return String(e); } };
  const ic = b.querySelector(".ic"), k = ic && kidOf(ic), cd = b.querySelector(".cd"), id = b.dataset && b.dataset.id ? String(b.dataset.id).split("|")[0] : "";
  let top = null; try { const r = (k || ic || b).getBoundingClientRect(); const el = D.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    top = { rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], el: el ? (el.tagName + (el.id ? "#" + el.id : "") + "." + String(el.className || "").replace(/\s+/g, ".")) : null, inSlot: !!(el && b.contains(el)) }; } catch (e) { top = String(e); }
  let cell = null; try { cell = J && J[id] && W.__slJN.cellOf(J[id]); } catch (e) {}
  return { id, title: b.title, ic: ic ? ic.innerHTML : null, kid: k ? String(k.className) : null, state: J && J[id] ? iconState(ic, J[id]) : "-", sheet: cell ? cell.sheet : null,
    slot: cs(b), before: cs(b, "::before"), icStyle: ic ? cs(ic) : null, kidStyle: k ? cs(k) : null, cd: cd ? cs(cd) : null, cdInline: cd ? cd.getAttribute("style") : null, top };
}
function diag() {
  const JN = W.__slJN, J = jutsuTable(), out = { url: typeof location !== "undefined" ? location.href : "", base: D.baseURI, iconBase: ICON_BASE, jn: JN ? JN.ver : null,
    scripts: [...D.querySelectorAll("script[src],link[rel=stylesheet]")].map((s) => s.getAttribute("src") || s.getAttribute("href")).filter((x) => /hud2|jutsu_names|styles/.test(x)),
    jnCss: !!D.getElementById("jnIcCss"), sheetsJN: JN && JN.atlas ? JN.atlas.sheets.map((s, n) => JN.icons.sheet(n)) : null, sheetsHud: PR.map((p) => p && { st: p.st, tries: p.tries, w: p.im && p.im.naturalWidth }),
    pending: JN && JN.icons ? JN.icons.pending() : null, fixes: HS.fixes, heal: { since: HS.since, playing: HS.playing }, slots: [] };
  for (const b of [...D.querySelectorAll("#hud .jbar .jslot"), ...D.querySelectorAll("#rinBar .jslot.rin")].slice(0, 16)) out.slots.push(diagSlot(b, J));
  try { console.log("[SL HUD diag]", JSON.stringify(out)); } catch (e) {}
  return out;
}
W.__SLhudDiag = diag;
export function start() {
  if (timer) return;
  addEventListener("keydown", onKey, true);
  onEvents();
  timer = setInterval(tick, 100); tick();
}
export const __test = { diag, probe, PR, ICON_BASE, onFloaters, heal, iconState, healState: HS, byTitle, soon, tick, setup, onKey, keyName, shiftLabel, relabelRin, attachRin, state: S, get ring() { return ring; }, get ping() { return ping; } };
if (!W.__SLhud2NoAuto) start();
