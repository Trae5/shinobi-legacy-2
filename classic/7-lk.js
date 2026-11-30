/* lk.js (up69) - Shinobi Legacy luck module: the owner's Luck tab and the "luck boost is on" notice for players.
   game.js imports it lazily (new URL("../lk.js?v=<build>", models/) = next to index.html) and calls:
     init({ h, $, clear, bus, LK })   LK = game.js's luck core (luckMult, setMine, setServer, mine, serverBoost, clampLuck)
     tick(srv, seen)                  every /api/status poll while a server boost is on (or once this module is loaded):
                                      srv = the server boost {mult, at, until} (until already in this device's clock) or null,
                                      seen = 0 on the first poll of this page, 1 after
     view(box, x)                     owner panel Server > Luck (owner.js passes card, apiAdmin, apiErr ...; the old panel passes less)
   The file was referenced by game.js but missing from the site, so the Luck tab always said "could not load" and players
   never saw a boost notice. The odds themselves were never affected: game.js applies status.luck on its own.
   Server side: /api/admin {action:"luck", mult 1-100, minutes 0-10080 (0 = until ended)} and {action:"luck_off"}.
   Only display + those two owner calls; never touches saves. */
export const VERSION = "lk69.1";
const W = typeof window !== "undefined" ? window : globalThis;
const D = () => W.document || globalThis.document;
let C = { bus: null, LK: null };
const ME_KEY = "shinobi_luck_me";
const clampMult = v => Math.min(100, Math.max(1, Math.round(+v) || 1));

function mk(tag, attrs, ...kids) {
  const e = D().createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") e.className = v;
    else if (k === "style") e.style.cssText = v;
    else if (k.startsWith("on") && typeof v === "function") e.addEventListener(k.slice(2), v);
    else if (k === "value" || k === "disabled" || k === "type" || k === "id" || k === "placeholder") e[k] = v;
    else e.setAttribute(k, String(v));
  }
  for (const c of kids.flat(3)) if (c != null && c !== false) e.append(typeof c === "object" ? c : String(c));
  return e;
}
const toast = (text, kind) => { try { C.bus && C.bus.emit("toast", { text, kind: kind || "good" }); } catch (e) {} };
const fmtLeft = ms => { const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(x).padStart(2, "0"); };
const clock = t => { try { return new Date(t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); } catch (e) { return new Date(t).toLocaleTimeString(); } };

export function init(x) { C = Object.assign({ bus: null, LK: null }, x || {}); return VERSION; }

/* ------------------------------------------------------------------ players: boost notice */
export const S = { key: "", pill: null, iv: 0, srv: null };
function pillOff() { try { S.iv && clearInterval(S.iv); } catch (e) {} S.iv = 0; try { S.pill && S.pill.remove(); } catch (e) {} S.pill = null; }
function pillDraw() {
  const s = S.srv; if (!s) { pillOff(); return; }
  const left = s.until ? s.until - Date.now() : 0;
  if (s.until && left <= 0) { S.srv = null; pillOff(); return; }
  if (!S.pill || !S.pill.isConnected) {
    const d = D(); if (!d || !d.body) return;
    S.pill = mk("div", { id: "slLuckPill", role: "status", "aria-live": "polite", style: "position:fixed;top:calc(52px + env(safe-area-inset-top,0px));left:50%;transform:translateX(-50%);z-index:9997;pointer-events:none;padding:4px 12px;border-radius:999px;background:rgba(14,40,22,.86);border:1px solid #4fd16a;color:#c8ffd6;font:700 12px/1.3 system-ui,sans-serif;letter-spacing:.04em;box-shadow:0 2px 12px rgba(0,0,0,.35)" });
    d.body.append(S.pill);
  }
  S.pill.textContent = "\u{1F340} Luck boost \u00d7" + s.mult + (s.until ? " \u00b7 " + fmtLeft(left) + " left" : " \u00b7 for everyone");
}
export function tick(srv, seen) {
  try {
    const on = !!(srv && srv.mult > 1 && (!srv.until || srv.until > Date.now()));
    const key = on ? srv.mult + ":" + (srv.at || 0) + ":" + (srv.until ? Math.round(srv.until / 60000) : 0) : "";
    const was = S.key;
    S.srv = on ? { mult: srv.mult, at: srv.at || 0, until: srv.until || 0 } : null;
    if (key !== was) {
      S.key = key;
      if (on) toast("\u{1F340} Luck boost \u00d7" + srv.mult + " for everyone" + (srv.until ? " until " + clock(srv.until) : "") + ": rare rolls are " + srv.mult + "\u00d7 likelier.", "good");
      else if (was && seen) toast("\u{1F340} The luck boost has ended.", "info");
    }
    if (on) { pillDraw(); if (!S.iv) S.iv = setInterval(pillDraw, 1000); } else pillOff();
    return on;
  } catch (e) { return false; }
}

/* ------------------------------------------------------------------ owner: Server > Luck */
function serverCode() {
  try { const A = W.SLOwnerAuth; if (A && A.serverCode) return A.serverCode() || ""; } catch (e) {}
  try { return W.sessionStorage.getItem("shinobi_owner_code_session") || W.localStorage.getItem("shinobi_owner_login") || ""; } catch (e) { return ""; }
}
async function adminCall(x, action, extra) {
  if (x && typeof x.apiAdmin === "function") return x.apiAdmin(action, extra || {});
  const code = serverCode(); if (!code) return { error: "Set the server owner code first (Server \u2192 Status & server code)." };
  try {
    const r = await W.fetch("/api/admin", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code, action, ...(extra || {}) }), cache: "no-store" });
    let j = {}; try { j = await r.json(); } catch (e) { j = { error: "server error " + r.status }; }
    if (!r.ok && !j.error) j.error = "server error " + r.status; return j;
  } catch (e) { return { error: "No connection to the server" }; }
}
const errText = (x, j) => {
  if (x && typeof x.apiErr === "function") return x.apiErr(j);
  return j.error === "locked" ? "Too many tries, wait " + j.wait + "s." : j.error === "wrong code" ? "The server did not accept the server owner code." : j.error || "The server did not answer";
};
function myLuck() {
  try { const L = C.LK; if (L && L.mine) return L.mine(); } catch (e) {}
  try { const v = JSON.parse(W.localStorage.getItem(ME_KEY) || "null"); return v && v.mult > 1 && (!v.until || Date.now() < v.until) ? v : null; } catch (e) { return null; }
}
function setMyLuck(mult, minutes) {
  try { const L = C.LK; if (L && L.setMine) { L.setMine(mult, minutes); return; } } catch (e) {}
  try { mult > 1 ? W.localStorage.setItem(ME_KEY, JSON.stringify({ mult, until: minutes > 0 ? Date.now() + minutes * 60000 : 0 })) : W.localStorage.removeItem(ME_KEY); } catch (e) {}
}
const nowMult = () => { try { const L = C.LK; if (L && L.luckMult) return L.luckMult(); } catch (e) {} const m = myLuck(), s = S.srv; return Math.max(1, (m && m.mult) || 1, (s && s.mult) || 1); };

export function view(box, x) {
  x = x || {};
  const F = x.F || { m: 3, d: 30 };
  const card = typeof x.card === "function" ? x.card : (t, ...k) => mk("div", { class: "adCard" }, mk("h3", {}, t), ...k);
  const msg = mk("div", { class: "adMsg", id: "lkMsg" }), state = mk("b", { id: "lkState" }, "checking\u2026"), mine = mk("b", { id: "lkMine" }, ""), eff = mk("b", { id: "lkEff" }, "");
  const num = (id, v, min, max, ph) => { const n = mk("input", { type: "number", id, value: String(v), placeholder: ph || "", style: "width:90px" }); n.min = String(min); n.max = String(max); n.addEventListener("keydown", e => e.stopPropagation()); return n; };
  const mult = num("lkMult", F.m || 3, 1, 100), mins = num("lkMins", F.d || 30, 0, 10080, "0 = until I end it");
  const myMult = num("lkMyMult", F.m || 3, 1, 100), myMins = num("lkMyMins", F.d || 30, 0, 10080);
  const B = (id, cls, label, fn) => mk("button", { class: "btn small " + cls, id, onclick: fn }, label);
  const paintSrv = st => {
    const l = st && st.luck, on = l && l.mult > 1 && (!l.until || l.until > (st.now || Date.now()));
    state.textContent = st && st.offline ? "unknown (server offline)" : on ? "\u00d7" + l.mult + (l.until ? " until " + clock(l.until + Date.now() - (st.now || Date.now())) : " until you end it") : "off";
    try { if (C.LK && C.LK.setServer && st && !st.offline) { const s = C.LK.setServer(l, st.now); tick(s, 1); } } catch (e) {}
  };
  const paintMine = () => { const m = myLuck(); mine.textContent = m ? "\u00d7" + m.mult + (m.until ? " until " + clock(m.until) : "") : "off"; eff.textContent = "\u00d7" + nowMult(); };
  const run = async (action, extra, okText) => {
    msg.textContent = "Working\u2026";
    const j = await adminCall(x, action, extra);
    if (!j || !j.ok) { msg.textContent = errText(x, j || {}); return; }
    if (j.status) paintSrv(j.status);
    paintMine(); msg.textContent = okText;
    try { x.ops && x.ops.log && x.ops.log(action, Object.values(extra || {})); } catch (e) {}
  };
  box.append(
    card("\u{1F340} Luck boost for everyone", mk("p", { class: "muted" }, "Makes rare clan, element and spin rolls likelier for every player (the multiplier is capped at \u00d7100 on the server). Open games pick it up within about 10 seconds, and a small \u201cLuck boost\u201d notice shows while it runs."),
      mk("div", { class: "adKv" }, mk("b", {}, "Server boost now"), state),
      mk("div", { class: "adRow" }, mk("label", { class: "adField" }, mk("span", {}, "Multiplier"), mult), mk("label", { class: "adField" }, mk("span", {}, "Minutes (0 = until I end it)"), mins)),
      mk("div", { class: "adChips" }, [2, 3, 5, 10, 25, 100].map(v => mk("button", { class: "chip", "data-lkm": String(v), onclick: () => { mult.value = String(v); } }, "\u00d7" + v))),
      mk("div", { class: "adRow" },
        B("lkStart", "primary", "\u{1F340} Start boost for everyone", () => { const m = clampMult(mult.value), d = Math.max(0, Math.min(10080, Math.round(+mins.value) || 0)); run("luck", { mult: m, minutes: d }, "\u{1F340} Luck \u00d7" + m + " is on for everyone" + (d ? " for " + d + " min." : " until you end it.")); }),
        B("lkEnd", "danger", "End boost", () => run("luck_off", {}, "Luck boost ended for everyone.")))),
    card("\u{1F340} My luck (this device only)", mk("p", { class: "muted" }, "Testing only: changes the odds on this browser, nobody else's."),
      mk("div", { class: "adKv" }, mk("b", {}, "This device"), mine, mk("b", {}, "Odds multiplier in effect here"), eff),
      mk("div", { class: "adRow" }, mk("label", { class: "adField" }, mk("span", {}, "Multiplier"), myMult), mk("label", { class: "adField" }, mk("span", {}, "Minutes (0 = no end)"), myMins),
        B("lkMySet", "", "Set on this device", () => { const m = clampMult(myMult.value), d = Math.max(0, Math.round(+myMins.value) || 0); setMyLuck(m, d); paintMine(); msg.textContent = "This device: luck \u00d7" + m + "."; }),
        B("lkMyOff", "", "Clear", () => { setMyLuck(1, 0); paintMine(); msg.textContent = "This device: normal luck."; }))),
    msg);
  paintMine();
  try { Promise.resolve(W.fetch("/api/status?x=" + Date.now(), { cache: "no-store" })).then(r => r.json()).then(paintSrv).catch(() => { state.textContent = "unknown (offline)"; }); } catch (e) { state.textContent = "unknown (offline)"; }
  return box;
}
export default { VERSION, init, tick, view, S };
