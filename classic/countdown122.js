/* countdown122.js (up122) - Shinobi Legacy: Remastered, the HUGE "Item Shop opens in 10…1" countdown.
   - Owner presses "🛒 Release Item Shop": the owner card asks the server for a 10 s countdown (admin shop_on
     {countdown:10}); the server opens the shop at that moment (purchases refused until zero) and pushes
     {t:"shopcd", at, now} to every socket (slnet.js hands it to window.__slShopCdPush). Every open game shows a
     full-screen countdown, a tick each second, then an "ITEM SHOP IS OPEN" burst, and STORE unlocks at zero
     (through sneak121's on-time unlock, fed the new open moment).
   - The same countdown runs by itself for the last 10 s before the scheduled opening (sneak121 openAt()).
   - Players who join (or reload) mid-countdown see the remaining seconds (the state view / status carry shopOpenAt).
   - Lock or "Use scheduled opening" during a countdown cancels it on every screen ({t:"shopcd", cancel:1}).
   - Never blocks input: the overlay is pointer-events:none, except one small "hide" X. Skipped when the shop is
     already open; never replays after the open (localStorage sl_cd122_done).
   - Owner card (Shop Sneak Peek & Opening) gets "▶ Preview countdown (only me)": plays it locally, unlocks nothing.
   window.SLCountdown122 = { VERSION, start, cancel, preview, isRunning, push, state }. No imports. */
const VERSION = "up122";
const W = typeof window !== "undefined" ? window : globalThis;
const D = () => W.document;
export const LEAD = 10500;                 // the scheduled countdown shows for the last ~10 s
const LS_DONE = "sl_cd122_done";
const U = { total: 10000, el: null, at: 0, end: 0, sec: -1, preview: false, hidden: false, burst: 0, push: null, x: null, ac: null, why: "", lastEnd: "", iv: 0 };

const eco = () => (W.SLEco && W.SLEco.VERSION ? W.SLEco : null);
const sp = () => (W.SLSneak121 && W.SLSneak121.VERSION ? W.SLSneak121 : null);
const wall = () => Date.now();
const srvNow = () => { const e = eco(); try { return e && e.now ? e.now() : wall(); } catch (x) { return wall(); } };
const live = () => { const e = eco(); try { return !!(e && e.shopLive()); } catch (x) { return false; } };
const lsGet = (k) => { try { return W.localStorage ? W.localStorage.getItem(k) : null; } catch (e) { return null; } };
const lsSet = (k, v) => { try { W.localStorage && W.localStorage.setItem(k, v); } catch (e) {} };
function h(tag, a, ...kids) {
  const el = D().createElement(tag);
  for (const [k, v] of Object.entries(a || {})) { if (v == null || v === false) continue; if (k === "class") el.className = v; else if (k === "html") el.innerHTML = v; else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v); else el.setAttribute(k, v === true ? "" : v); }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c && c.nodeType ? c : String(c));
  return el;
}
function setView(at) { const e = eco(); if (e && e.S && e.S.view) e.S.view.shopOpenAt = at; }
function setHeld(v) { const s = sp(); if (s && s._U) s._U.held = v; }

// ---------------------------------------------------------------- sound (small WebAudio synth, game volume)
function vol() { try { const st = W.SL && W.SL.settings; if (st && typeof st.master === "number") return Math.max(0, Math.min(1, st.master)); } catch (e) {} return 0.8; }
function audio() {
  if (U.ac === false) return null;
  try { if (!U.ac) { const AC = W.AudioContext || W.webkitAudioContext; if (!AC) { U.ac = false; return null; } U.ac = new AC(); } if (U.ac.state === "suspended" && U.ac.resume) U.ac.resume(); return U.ac; } catch (e) { U.ac = false; return null; }
}
function tone(f, d, type, v, t0, f2) {
  const ac = audio(); if (!ac || U.hidden) return;
  try { const t = ac.currentTime + (t0 || 0), o = ac.createOscillator(), g = ac.createGain(); o.type = type || "triangle"; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, (v || 0.2) * vol()), t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + d + 0.05); } catch (e) {}
}
const tick = (n) => { if (n <= 3) { tone(1320, 0.16, "square", 0.12); tone(660, 0.22, "triangle", 0.16); } else { tone(880, 0.12, "triangle", 0.16); tone(110, 0.18, "sine", 0.22, 0, 70); } };
const boom = () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, 1.6, "triangle", 0.14, i * 0.06)); tone(90, 0.9, "sine", 0.35, 0, 45); tone(2093, 0.6, "sine", 0.05, 0.25); };

// ---------------------------------------------------------------- overlay
const TOKEN = '<svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="cd122t" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe7a3"/><stop offset=".55" stop-color="#e0a23a"/><stop offset="1" stop-color="#8a4f12"/></linearGradient></defs><circle cx="32" cy="32" r="29" fill="url(#cd122t)" stroke="#5a3108" stroke-width="2"/><circle cx="32" cy="32" r="21" fill="none" stroke="#fff3" stroke-width="2"/><path d="M32 14 37 27 50 28 40 37 43 50 32 43 21 50 24 37 14 28 27 27Z" fill="#5a3108" opacity=".85"/></svg>';
const R = 46, CIRC = +(2 * Math.PI * R).toFixed(2);
function build() {
  const ring = h("div", { class: "cd122Ring", html: `<svg viewBox="0 0 100 100" aria-hidden="true"><circle class="cd122Tr" cx="50" cy="50" r="${R}"/><circle class="cd122Pr" cx="50" cy="50" r="${R}" stroke-dasharray="${CIRC}" stroke-dashoffset="0"/></svg>` });
  const el = h("div", { id: "cd122", class: "cd122", role: "status", "aria-live": "assertive", "aria-label": "Item Shop countdown" },
    h("div", { class: "cd122Vig" }), h("div", { class: "cd122Rays" }),
    h("div", { class: "cd122Box" }, h("i", { class: "cd122Tok", html: TOKEN }), h("small", { class: "cd122Kick" }, "THE ITEM SHOP OPENS IN"),
      h("div", { class: "cd122Num" }, ring, h("b", { class: "cd122N" }, "")), h("small", { class: "cd122Sub" }, "Get your Shinobi Tokens ready")),
    h("button", { class: "cd122X", id: "cd122X", type: "button", "aria-label": "Hide countdown", title: "Hide", onclick: (ev) => { ev.stopPropagation(); hide(); } }, "×"));
  return el;
}
function hide() { U.hidden = true; if (U.el) U.el.classList.add("hid"); }
export const isRunning = () => !!U.el;
export function state() { return { running: !!U.el, at: U.at, left: U.el ? U.end - wall() : 0, preview: U.preview, hidden: U.hidden, burst: !!U.burst, lastEnd: U.lastEnd }; }

// start (or retarget) a countdown that ends at `at` (server ms); `end` = the same moment on this device's clock
export function start(at, end, why = "status", opt = {}) {
  if (!(at > 0)) return false;
  const pv = !!opt.preview;
  if (!pv && (live() || lsGet(LS_DONE) === String(at))) return false;
  if (end == null) end = wall() + (at - srvNow());
  if (end - wall() <= 0 && !U.el) return false;
  if (U.el && !U.burst) { if (U.preview && !pv) remove("replaced"); else { U.at = at; U.end = end; U.why = why; if (opt.total) U.total = opt.total; return true; } }
  if (U.el && U.burst) { if (pv || U.at === at) return false; remove("replaced"); }
  const d = D(); if (!d || !d.body) return false;
  try { const s = sp(); if (s && s.isPlaying && s.isPlaying()) s.end("countdown"); if (s && s._U) s._U.autoDone = true; } catch (e) {}
  U.el = build(); U.at = at; U.end = end; U.total = opt.total || 10000; U.sec = -1; U.preview = pv; U.hidden = false; U.burst = 0; U.why = why;
  d.body.append(U.el); audio(); frame();
  clearInterval(U.iv); U.iv = setInterval(frame, 100);
  return true;
}
function remove(why) {
  clearInterval(U.iv); U.iv = 0;
  if (U.el) { try { U.el.remove(); } catch (e) {} }
  U.el = null; U.burst = 0; U.sec = -1; U.lastEnd = why || "";
}
export function cancel(why = "cancel") {
  if (!U.el || U.burst) { if (U.el && U.burst && why === "cancel") remove("cancel"); return false; }
  const el = U.el; clearInterval(U.iv); U.iv = 0; U.el = null; U.lastEnd = why;
  try { el.classList.add("cancel"); el.querySelector(".cd122N").textContent = ""; el.querySelector(".cd122Kick").textContent = "COUNTDOWN CANCELLED"; el.querySelector(".cd122Sub").textContent = "The Item Shop stays closed for now";
    setTimeout(() => { try { el.remove(); } catch (e) {} }, 1600); } catch (e) { try { el.remove(); } catch (x) {} }
  return true;
}
function frame() {
  const el = U.el; if (!el) return;
  if (U.burst) { if (wall() - U.burst > 3200) remove("done"); return; }
  const left = U.end - wall();
  if (left <= 0) { open(); return; }
  const n = Math.ceil(left / 1000);
  if (n !== U.sec) {
    U.sec = n; const N = el.querySelector(".cd122N"); N.textContent = String(n);
    el.classList.toggle("last", n <= 3); el.classList.remove("pulse"); void el.offsetWidth; el.classList.add("pulse");
    tick(n);
  }
  const tot = Math.max(10000, U.total || 10000), pr = el.querySelector(".cd122Pr");
  if (pr) pr.setAttribute("stroke-dashoffset", (CIRC * (1 - Math.max(0, Math.min(1, left / tot)))).toFixed(2));
}
function open() {
  const el = U.el; U.burst = wall();
  if (!U.preview) {
    lsSet(LS_DONE, String(U.at));
    // unlock on time: sneak121 flips the shop open once shopOpenAt has passed (server clock); feed it the moment
    setHeld(false); setView(U.at);
    try { const s = sp(); s && s._tick && s._tick(); } catch (e) {}
  }
  if (!el) return;
  el.classList.remove("last", "pulse"); el.classList.add("open");
  el.querySelector(".cd122N").textContent = "";
  el.querySelector(".cd122Kick").textContent = "ITEM SHOP IS OPEN";
  el.querySelector(".cd122Sub").textContent = U.preview ? "Preview: only you saw this" : "Press STORE to shop";
  boom();
}
export function preview() { return start(srvNow() + 10000, wall() + 10000, "preview", { preview: true }); }

// ---------------------------------------------------------------- server signals
// push frame from slnet.js: {t:"shopcd", at, now} or {t:"shopcd", cancel:1, at:<next scheduled open or 0>}
export function push(m) {
  if (!m || m.t !== "shopcd") return;
  if (m.cancel) {
    U.push = null; setView(typeof m.at === "number" ? m.at : 0); setHeld(!(m.at > 0));
    if (U.el && !U.preview) cancel("cancel");
    return;
  }
  if (!(m.at > 0)) return;
  const end = wall() + (typeof m.now === "number" ? m.at - m.now : m.at - srvNow());
  U.push = { at: m.at, end };
  setView(m.at); setHeld(false);
  start(m.at, end, "push", { total: Math.max(10000, end - wall()) });
}
// raw /api/status from game.js's 10 s poll (shop2 keeps only some fields): learn shopOpenAt, cancel when it's gone
function onStatus(st) {
  if (!st || typeof st !== "object" || typeof st.shopOpenAt !== "number") return;
  if (st.shopLive === true) return;
  setView(st.shopOpenAt); if (st.shopOpenAt > 0) setHeld(false);
  if (st.shopOpenAt === 0) { setHeld(true); U.push = null; if (U.el && !U.preview && !U.burst) cancel("cancel"); }
  else if (U.el && !U.preview && !U.burst && U.at !== st.shopOpenAt) { U.at = st.shopOpenAt; U.end = wall() + (st.shopOpenAt - (typeof st.now === "number" ? st.now : srvNow())); }
}
function hookStatus() {
  const s = W.__slStoryStatus; if (typeof s === "function" && s.__cd122) return;
  const f = function (st) { try { onStatus(st); } catch (e) {} if (typeof s === "function") return s.apply(this, arguments); };
  f.__cd122 = 1; if (s && s.__eco) f.__eco = s.__eco; W.__slStoryStatus = f;
}
function watch() {
  // the scheduled (or any known) open moment coming up within 10 s: start, joiners included
  if (U.el && !U.preview) {
    if (live() && !U.burst) { const left = U.end - wall(); if (left > 1500) cancel("opened"); }
    return;
  }
  if (live()) return;
  const s = sp(); if (!s || !s.openAt) return;
  try { const v = eco().S.view; if (v && v.shopOpenAt > 0 && s._U && s._U.held) s._U.held = false; } catch (e) {}   // server says it's scheduled again
  const o = s.openAt(); if (!o.srv || !(o.at > 0)) return;
  const left = o.at - srvNow();
  if (left > 0 && left <= LEAD) start(o.at, U.push && U.push.at === o.at ? U.push.end : wall() + left, "schedule");
}

// ---------------------------------------------------------------- owner panel
const RELEASE_TXT = "Start a 10-second countdown on every player's screen, then open the Item Shop for everyone? Purchases unlock at zero. Lock during the countdown cancels it.";
async function release(x) {
  const d = D(), msg = d.getElementById("stOwnMsg"), state = d.getElementById("stOwnState");
  if (msg) msg.textContent = "Working…";
  const j = await x.apiAdmin("shop_on", { countdown: 10 });
  if (!j || !j.ok) { if (msg) msg.textContent = (x.apiErr && x.apiErr(j)) || (j && j.error) || "Failed"; return j; }
  try { const e = eco(); j.status && e && e.applyStatus(j.status); } catch (e) {}
  if (j.cd && j.cd.at > 0) {
    push({ t: "shopcd", at: j.cd.at, now: j.cd.now });
    if (msg) msg.textContent = "⏳ 10-second countdown started on every screen. The Item Shop opens at zero.";
    if (state) state.textContent = "⏳ Opening in 10 s";
    setTimeout(() => { try { const e = eco(); e && e.refresh && e.refresh(false); if (state && live()) state.textContent = "🛒 Released (open for everyone)"; if (msg && live()) msg.textContent = "🛒 Item Shop is open."; } catch (e) {} }, Math.max(500, j.cd.at - j.cd.now + 800));
  } else if (msg) msg.textContent = "🛒 Item Shop is open.";
  return j;
}
function onClickCap(e) {
  const t = e.target && e.target.closest && e.target.closest("#stOwnOn"); if (!t || !U.x || t.disabled) return;
  e.preventDefault(); e.stopImmediatePropagation();
  const x = U.x; x.confirmBox(RELEASE_TXT, () => { release(x); return ""; });
}
function patchOwner() {
  const d = D(); if (!d) return;
  const pl = d.getElementById("sp121OwnPlay");
  if (pl && !d.getElementById("cd122Prev") && pl.parentNode) {
    const b = h("button", { class: "btn small", id: "cd122Prev", type: "button", onclick: () => preview() }, "▶ Preview countdown (only me)");
    const kids = Array.from(pl.parentNode.children), nx = pl.nextElementSibling !== undefined ? pl.nextElementSibling : kids[kids.indexOf(pl) + 1];
    pl.parentNode.insertBefore(b, nx || null);
  }
  const on = d.getElementById("stOwnOn"); if (on && on.title !== "Starts a 10-second countdown on every screen") on.title = "Starts a 10-second countdown on every screen";
}
function hookOwner() {
  const L = W.SLStoryLaunch; if (!L || typeof L.ownerCards !== "function") return false;
  if (L.ownerCards.__cd122) return true;
  const o = L.ownerCards; const f = function (x) { U.x = x; return o.apply(this, arguments); };
  for (const k of Object.keys(o)) f[k] = o[k]; f.__cd122 = 1; L.ownerCards = f; return true;
}

// ---------------------------------------------------------------- boot
export function boot() {
  if (W.SLCountdown122 && W.SLCountdown122.VERSION) return W.SLCountdown122;
  const api = { VERSION, start, cancel, preview, isRunning, push, state, LEAD, _U: U, _watch: watch, _status: onStatus };
  W.SLCountdown122 = api;
  W.__slShopCdPush = push;
  try { D().addEventListener("click", onClickCap, true); } catch (e) {}
  // wrap after shop2 (__eco) and sneak121 (__sneak121) so all three keep working
  let n = 0; const hk = setInterval(() => { n++; const L = W.SLStoryLaunch; if (L && L.ownerCards && ((L.ownerCards.__eco && L.ownerCards.__sneak121) || n > 40) && hookOwner()) clearInterval(hk); }, 500);
  setInterval(() => { try { hookStatus(); patchOwner(); } catch (e) {} }, 1000);
  setInterval(() => { try { watch(); } catch (e) {} }, 200);
  return api;
}
if (!W.SLCountdown122off) boot();
