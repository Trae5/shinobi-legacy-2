/* sneak121.js (up121) - Shinobi Legacy: Remastered, Item Shop SNEAK PEEK + scheduled opening.
   - Sneak peek: a ~20 s skippable teaser drawn with plain DOM/CSS (no WebGL): the shop panel reveals, the camera pans
     across the opening day's highlight tiles (up120 tile art via window.SLshop120.iconFor), then a title card
     "Item Shop: Opening Soon" with a live countdown. Esc / click / tap / Skip ends it; controls always come back.
   - Plays once by itself when a player is in the world while the shop is still closed (localStorage seen flag),
     can be rewatched from the Coming soon card ("Sneak Peek" button) and from the owner panel
     (Server > Story Launch > "Shop Sneak Peek & Opening": "Play Shop Sneak Peek").
   - Scheduled open: the server (up121 worker) opens the shop at SHOP_OPEN_AT and reports it as shopOpenAt in the
     state view. At that moment (server clock) this module flips the shop to open locally, repaints STORE, swaps an
     open Coming soon card for the shop, then confirms with the server (a jittered status read) and backs off if the
     owner locked it. Without the up121 server (no shopOpenAt) it only counts down and waits for the server.
   window.SLSneak121 = { VERSION, play, end, openAt, countdown, isPlaying, picks }. No imports; reads window.SLEco.  */
const VERSION = "up121";
const W = typeof window !== "undefined" ? window : globalThis;
const D = () => W.document;
// Display fallback only (the server's shopOpenAt decides). Keep in step with SHOP_OPEN_AT in srv/worker.js.
export const SHOP_OPEN_AT = Date.parse("2026-12-02T23:00:00Z");
const LS_SEEN = "sl_sneak121_seen";
export const DURATION = 21;          // seconds
const U = { T: null, held: false, forcedAt: 0, confirmT: 0, playSince: 0, autoDone: false, tick: 0, openT: 0 };

const eco = () => (W.SLEco && W.SLEco.VERSION ? W.SLEco : null);
const wall = () => Date.now();
const now = () => { const e = eco(); try { return e && e.now ? e.now() : wall(); } catch (x) { return wall(); } };
const lsGet = (k) => { try { return W.localStorage ? W.localStorage.getItem(k) : null; } catch (e) { return null; } };
const lsSet = (k, v) => { try { W.localStorage && W.localStorage.setItem(k, v); } catch (e) {} };
function h(tag, a, ...kids) {
  const el = D().createElement(tag);
  for (const [k, v] of Object.entries(a || {})) { if (v == null || v === false) continue; if (k === "class") el.className = v; else if (k === "html") el.innerHTML = v; else if (k === "text") el.textContent = v; else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v); else el.setAttribute(k, v === true ? "" : v); }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c && c.nodeType ? c : String(c));
  return el;
}
const live = () => { const e = eco(); try { return !!(e && e.shopLive()); } catch (x) { return false; } };

// ---------------------------------------------------------------- schedule
// { at, srv }: at = open time (ms, server clock), srv = the server reported it (up121 worker). at 0 = nothing scheduled.
export function openAt() {
  const e = eco(), v = e && e.S && e.S.view;
  if (v && typeof v.shopOpenAt === "number") return { at: U.held ? 0 : v.shopOpenAt, srv: true };
  return { at: U.held ? 0 : SHOP_OPEN_AT, srv: false };
}
const pad = (n) => String(n).padStart(2, "0");
// "1d 15h 02m 10s", "15:02:10", "02:10"; "" once due
export function countdown(ms) {
  if (!(ms > 0)) return "";
  const s = Math.ceil(ms / 1000), d = Math.floor(s / 86400), hh = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60, ss = s % 60;
  if (d > 0) return d + "d " + hh + "h " + pad(m) + "m " + pad(ss) + "s";
  return (hh ? hh + ":" + pad(m) : pad(m)) + ":" + pad(ss);
}
function whenText(at) {
  try { return new Date(at).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }); } catch (e) { return new Date(at).toUTCString(); }
}
// what the countdown line says right now
function cdLine() {
  if (live()) return { t: "OPEN NOW", sub: "The Item Shop is open. Press STORE.", open: true };
  const o = openAt();
  if (!o.at) return { t: "SOON", sub: "Opening date coming soon", open: false };
  const left = o.at - now();
  if (left > 0) return { t: countdown(left), sub: "Opens " + whenText(o.at), open: false };
  return { t: "00:00", sub: "Opening now…", open: false };
}
function emit() { const e = eco(); if (!e || !e.S) return; for (const f of (e.S.listeners || []).slice()) try { f(e.S); } catch (x) {} }
function confirmOpen(delay) {
  clearTimeout(U.confirmT);
  U.confirmT = setTimeout(async () => {
    let j = null;
    try { const L = W.SLStoryLaunch; if (L && L.fetchStatus) j = await L.fetchStatus(); } catch (e) {}
    try { const e = eco(); e && e.refresh && e.refresh(false); } catch (e) {}
    if (j && j.shopLive === false) {
      if (j.shopOpenAt === 0 || typeof j.shopOpenAt !== "number") { U.held = typeof j.shopOpenAt === "number"; }   // owner locked it (or server without schedule)
      else if (j.shopOpenAt > 0) confirmOpen(5000);                                                       // server clock a hair behind: ask again
    }
  }, delay);
}
function forceOpen() {
  const e = eco(); if (!e || !e.S) return;
  e.S.status = Object.assign({ rewardsLive: false, reloadAt: 0, rev: 0 }, e.S.status || {}, { shopLive: true });
  if (e.S.view) e.S.view.shopOpenAt = 0;
  U.forcedAt = now(); emit();   // server clock
  try { const soon = D().getElementById("sl2soon"); if (soon) { const x = soon.querySelector(".stX"); x ? x.click() : soon.remove(); W.SLShop && W.SLShop.openShop && W.SLShop.openShop("featured"); } } catch (x) {}
  confirmOpen(1200 + Math.floor(Math.random() * 6000));   // spread the confirm reads over a few seconds
}
function tick() {
  const e = eco(); if (!e) return;
  const o = openAt();
  if (!live() && o.srv && o.at > 0 && !U.held) {
    const left = o.at - now();
    if (left <= 0) forceOpen();
    else if (left <= 400 && !U.openT) U.openT = setTimeout(() => { U.openT = 0; try { tick(); } catch (e) {} }, left + 15);   // land on the second, not up to 1 s late
  }
  paintSoon(); autoPlay();
  if (U.T) paintTitle(U.T);
}

// ---------------------------------------------------------------- highlight tiles
const RANK = { mythic: 6, legendary: 5, epic: 4, rare: 3, uncommon: 2, common: 1 };
const soldIn = (it) => it && it.price > 0 && !it.lj && it.rot !== "drop" && !/never sold|boss drop only/i.test(it.desc || "");
export function picks(n = 6) {
  const e = eco(); if (!e) return [];
  let items = []; try { const c = e.catalog(); items = (c && c.items) || []; } catch (x) {}
  const get = (id) => { try { return e.item ? e.item(id) : items.find((x) => x.id === id); } catch (x) { return null; } };
  let rot = null; try { const o = openAt(); rot = e.rotation(o.at > now() ? o.at + 60000 : undefined); } catch (x) {}
  const lim = (it) => { try { return !!(W.SLshop120 && W.SLshop120.isLimited && W.SLshop120.isLimited(it, rot)); } catch (x) { return false; } };
  const out = [], seen = new Set(), add = (it) => { if (it && !seen.has(it.id) && soldIn(it) && !lim(it) && !/^ut_/.test(it.id)) { seen.add(it.id); out.push(it); } };
  const day = rot ? [...(rot.featured || []), ...(rot.daily || [])].map(get).filter(Boolean) : [];
  day.filter((x) => (RANK[x.rarity] || 0) >= 4).sort((a, b) => (RANK[b.rarity] || 0) - (RANK[a.rarity] || 0)).forEach(add);
  items.filter((x) => (RANK[x.rarity] || 0) >= 5).sort((a, b) => (RANK[b.rarity] || 0) - (RANK[a.rarity] || 0) || b.price - a.price).forEach((x) => out.length < n && add(x));
  day.forEach((x) => out.length < n && add(x));
  return out.slice(0, n);
}
function art(it) {
  try { if (W.SLshop120 && W.SLshop120.iconFor && !W.SLshop120off) return W.SLshop120.iconFor(it); } catch (e) {}
  return '<svg viewBox="0 0 100 100" class="sp121Fallback"><defs><radialGradient id="sp121g"><stop offset="0" stop-color="#ffd27a"/><stop offset="1" stop-color="#2a1630"/></radialGradient></defs><rect width="100" height="100" fill="url(#sp121g)"/><path d="M50 18 61 44 88 46 66 62 74 88 50 73 26 88 34 62 12 46 39 44Z" fill="#fff6" /></svg>';
}
const TOKEN = '<svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="sp121t" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe7a3"/><stop offset=".55" stop-color="#e0a23a"/><stop offset="1" stop-color="#8a4f12"/></linearGradient></defs><circle cx="32" cy="32" r="29" fill="url(#sp121t)" stroke="#5a3108" stroke-width="2"/><circle cx="32" cy="32" r="21" fill="none" stroke="#fff3" stroke-width="2"/><path d="M32 14 37 27 50 28 40 37 43 50 32 43 21 50 24 37 14 28 27 27Z" fill="#5a3108" opacity=".85"/></svg>';

// ---------------------------------------------------------------- audio (tiny synth, optional)
function makeAudio() {
  try {
    const AC = W.AudioContext || W.webkitAudioContext; if (!AC) return null;
    const ac = new AC(), g = ac.createGain(); let vol = 0.5; try { const st = W.SL && W.SL.settings; if (st && typeof st.master === "number") vol = st.master * 0.6; } catch (e) {}
    g.gain.value = Math.max(0, Math.min(0.6, vol)); g.connect(ac.destination);
    const tone = (f, t, d, type = "sine", v = 0.25, f2) => { try { const o = ac.createOscillator(), e = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, ac.currentTime + t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, ac.currentTime + t + d); e.gain.setValueAtTime(0.0001, ac.currentTime + t); e.gain.exponentialRampToValueAtTime(v, ac.currentTime + t + 0.03); e.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + t + d); o.connect(e); e.connect(g); o.start(ac.currentTime + t); o.stop(ac.currentTime + t + d + 0.05); } catch (e) {} };
    return { ac, start() { tone(110, 0, 2.6, "triangle", 0.2, 220); tone(220, 2.8, 1.2, "sine", 0.18, 660); [0, 1, 2, 3, 4, 5].forEach((i) => tone([523, 587, 659, 784, 880, 988][i], 6.6 + i * 1.5, 0.5, "triangle", 0.14)); [262, 330, 392, 523].forEach((f) => tone(f, 15.6, 3.2, "sine", 0.12)); },
      stop() { try { g.gain.setTargetAtTime(0, ac.currentTime, 0.08); setTimeout(() => { try { ac.close(); } catch (e) {} }, 400); } catch (e) {} } };
  } catch (e) { return null; }
}

// ---------------------------------------------------------------- the sneak peek
const SL = () => W.SL || null;
export const isPlaying = () => !!U.T;
function paintTitle(T) {
  const c = cdLine();
  if (T.cd.textContent !== c.t) T.cd.textContent = c.t;
  if (T.when.textContent !== c.sub) T.when.textContent = c.sub;
  const head = c.open ? "Item Shop: Open Now" : "Item Shop: Opening Soon";
  if (T.head.textContent !== head) T.head.textContent = head;
  T.box.classList.toggle("isOpen", c.open);
}
export function play(why = "button", onDone) {
  if (U.T) return U.T;
  const d = D(); if (!d || !d.body) return null;
  if (why === "auto") lsSet(LS_SEEN, "1");
  try { const st = W.SLStoryLaunch; if (st && st.endTeaser) st.endTeaser("sneak"); } catch (e) {}
  const s = SL(), game = s && s.game, inGame = !!(s && s.playing && game);
  const freeze = { inGame, prev: inGame ? !!game.introActive : false, inp: s && s.input ? s.input.enabled : null };
  try { if (inGame) game.introActive = true; if (s && s.input) { s.input.releaseLock && s.input.releaseLock(); s.input.enabled = false; } } catch (e) {}
  const P = picks(6), e = eco();
  const tiles = P.map((it, i) => h("div", { class: "sp121Tile r-" + (it.rarity || "common"), style: "--i:" + i },
    h("div", { class: "sp121Art", html: art(it) }), h("b", {}, it.name || ""), h("small", {}, (it.rarity || "").toUpperCase())));
  const strip = h("div", { class: "sp121Strip" }, tiles);
  const tabs = ["Featured", "Daily", "Cosmetics", "Weapons", "Utility"].map((t, i) => h("span", { class: i ? "" : "on" }, t));
  const panel = h("div", { class: "sp121Panel" },
    h("div", { class: "sp121Top" }, h("i", { class: "sp121Tok", html: TOKEN }), h("div", {}, h("b", {}, "ITEM SHOP"), h("small", {}, "Shinobi Legacy")), h("div", { class: "sp121Tabs" }, tabs)),
    h("div", { class: "sp121Stage" }, strip, h("div", { class: "sp121Spot" })),
    h("div", { class: "sp121Name" }, h("b", { class: "sp121NameB" }, ""), h("small", { class: "sp121NameS" }, "")));
  const head = h("h2", { class: "sp121Head" }, "Item Shop: Opening Soon"), cd = h("div", { class: "sp121Cd", role: "timer", "aria-live": "off" }, ""), when = h("div", { class: "sp121When" }, "");
  const title = h("div", { class: "sp121Title" }, h("i", { class: "sp121TokBig", html: TOKEN }), head, cd, when, h("p", {}, "Cosmetics, weapon skins and new looks, bought with Shinobi Tokens you earn by playing. No real money."));
  const line = h("div", { class: "sp121Line", role: "status", "aria-live": "polite" }, "");
  const skip = h("button", { class: "sp121Skip", id: "sp121Skip", type: "button", onclick: (ev) => { ev.stopPropagation(); end("skip"); } }, "Skip ›");
  const bar = h("div", { class: "sp121Bar" }, h("i", {}));
  const box = h("div", { id: "sp121Peek", class: "sp121 sc0", role: "dialog", "aria-label": "Item Shop sneak peek", tabindex: "-1",
    onclick: () => end("tap"), onkeydown: (ev) => { if (ev.key === "Escape" || ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); end("key"); } ev.stopPropagation(); } },
    h("div", { class: "sp121Bg" }), h("div", { class: "sp121Rays" }), panel, title, line, bar, skip);
  const T = { why, box, strip, tiles, panel, head, cd, when, line, bar: bar.querySelector("i"), t0: wall(), raf: 0, iv: 0, safety: 0, freeze, done: onDone || null, audio: null, scene: -1, focus: -1, P,
    reduce: !!(W.matchMedia && W.matchMedia("(prefers-reduced-motion: reduce)").matches) };
  U.T = T;
  if (T.reduce) box.classList.add("reduce");
  const onKey = (ev) => { if (U.T !== T) return; if (ev.key === "Escape") { ev.preventDefault(); ev.stopImmediatePropagation(); end("key"); } };
  T.onKey = onKey; try { W.addEventListener("keydown", onKey, true); } catch (x) {}
  try { T.audio = makeAudio(); T.audio && T.audio.start(); } catch (x) {}
  d.body.append(box); try { box.focus({ preventScroll: true }); } catch (x) {}
  paintTitle(T);
  const LINES = [[0.4, 3, "A new store is coming to the Hidden Villages…"], [3.2, 6.4, "Your Shinobi Tokens finally have somewhere to go."], [6.6, 15.4, ""], [15.6, 21, ""]];
  const step = () => {
    if (U.T !== T) return;
    const t = (wall() - T.t0) / 1000;
    if (t >= DURATION) { end("end"); return; }
    const sc = t < 3 ? 0 : t < 6.5 ? 1 : t < 15.5 ? 2 : 3;
    if (sc !== T.scene) { T.scene = sc; box.className = "sp121 sc" + sc + (T.reduce ? " reduce" : "") + (box.classList.contains("isOpen") ? " isOpen" : ""); paintTitle(T); }
    const L = LINES.find((x) => t >= x[0] && t < x[1]); const lt = L ? L[2] : ""; if (line.textContent !== lt) { line.textContent = lt; line.classList.toggle("on", !!lt); }
    // pan: 6.6 s .. 15.4 s, one tile in focus at a time
    if (sc < 2 && tiles.length && !T.home) { T.home = 1; strip.style.transform = "translateX(" + (-(tiles[0].offsetWidth || 150) / 2) + "px)"; }
    if (sc === 2 && tiles.length) {
      const k = Math.min(1, Math.max(0, (t - 6.6) / 8.8)), f = Math.min(tiles.length - 1, Math.floor(k * tiles.length));
      const seg = k * tiles.length - f, tw = tiles[0].offsetWidth || 150, gap = 18;
      const move = Math.min(1, Math.max(0, (seg - 0.72) / 0.28)), sm = move * move * (3 - 2 * move);   // hold on a tile, then glide to the next
      const cx = Math.min(tiles.length - 1, f + sm) * (tw + gap);
      strip.style.transform = "translateX(" + (-cx - tw / 2).toFixed(1) + "px)" + (T.reduce ? "" : " rotateY(" + (Math.sin(t * 0.7) * 4).toFixed(2) + "deg)");
      if (f !== T.focus) { T.focus = f; tiles.forEach((x, i) => x.classList.toggle("on", i === f)); const it = T.P[f]; panel.querySelector(".sp121NameB").textContent = it ? it.name : ""; panel.querySelector(".sp121NameS").textContent = it ? (it.rarity || "") + " · " + (it.type || "") : ""; }
    }
    T.bar.style.width = (t / DURATION * 100).toFixed(1) + "%";
    T.raf = W.requestAnimationFrame ? W.requestAnimationFrame(step) : setTimeout(step, 50);
  };
  step();
  T.iv = setInterval(() => { if (U.T === T) { paintTitle(T); if ((wall() - T.t0) / 1000 >= DURATION) end("end"); } }, 250);   // countdown + a backstop when rAF is paused (hidden tab)
  T.safety = setTimeout(() => end("safety"), (DURATION + 6) * 1000);
  return T;
}
export function end(why = "end") {
  const T = U.T; if (!T) return false;
  U.T = null; U.lastEnd = why;
  try { W.cancelAnimationFrame ? W.cancelAnimationFrame(T.raf) : clearTimeout(T.raf); } catch (e) {}
  clearInterval(T.iv); clearTimeout(T.safety);
  try { W.removeEventListener("keydown", T.onKey, true); } catch (e) {}
  try { T.audio && T.audio.stop(); } catch (e) {}
  try { T.box.remove(); } catch (e) {}
  const s = SL(), game = s && s.game;
  try {
    if (T.freeze.inGame && game) { game.introActive = T.freeze.prev; if (game.player) game.player.invulnT = Math.max(game.player.invulnT || 0, 2); }
    // controls come back unless they were off before for another reason (a menu, the shop) that is still open
    if (s && s.input) { const d = D(), other = s.menuOpen || (d && (d.getElementById("sl2shop") || d.getElementById("sl2soon"))); s.input.enabled = other ? false : T.freeze.prev ? T.freeze.inp !== false : true; }
  } catch (e) {}
  try { T.done && T.done(why); } catch (e) {}
  return true;
}

// ---------------------------------------------------------------- auto play once + Coming soon card button
function busy() {
  const d = D(); if (!d) return true;
  return !!(d.getElementById("slStoryTeaser") || d.getElementById("sl2shop") || d.getElementById("sl2soon") || d.getElementById("slStoryPicker") || d.getElementById("pkConfirm"));
}
function autoPlay() {
  if (U.autoDone || U.T) return;
  if (lsGet(LS_SEEN)) { U.autoDone = true; return; }
  if (live()) return;
  const o = openAt(); if (o.at && now() >= o.at) return;
  const s = SL(); if (!(s && s.playing && s.game)) { U.playSince = 0; return; }
  if (!U.playSince) U.playSince = wall();
  if (wall() - U.playSince < 4500 || busy() || s.menuOpen || (s.game && s.game.introActive)) return;
  U.autoDone = true; play("auto");
}
function paintSoon() {
  const d = D(); if (!d) return;
  const m = d.getElementById("sl2soon"); if (!m) return;
  const box = m.querySelector(".stSoon") || m;
  let row = box.querySelector(".sp121Soon");
  if (!row) {
    row = h("div", { class: "sp121Soon" }, h("div", { class: "sp121SoonCd" }, h("small", {}, "Opens in"), h("b", { class: "sp121SoonT" }, ""), h("span", { class: "sp121SoonW" }, "")),
      h("button", { class: "btn primary sp121SoonBtn", id: "sp121SoonBtn", type: "button", onclick: (ev) => { ev.stopPropagation(); const x = m.querySelector(".stX"); x ? x.click() : m.remove(); play("soon"); } }, "▶ Sneak Peek"));
    const bal = box.querySelector(".stSoonBal"); bal && bal.parentNode === box ? box.insertBefore(row, bal) : box.append(row);
  }
  const c = cdLine(), tt = row.querySelector(".sp121SoonT"), tw = row.querySelector(".sp121SoonW");
  if (tt.textContent !== c.t) tt.textContent = c.t; if (tw.textContent !== c.sub) tw.textContent = c.sub;
}

// ---------------------------------------------------------------- owner panel card (Server > Story Launch)
function ownerCard(x) {
  const { apiCard, el: Q, row, muted, confirmBox, apiAdmin, apiErr } = x;
  return apiCard("Shop Sneak Peek & Opening", (c, on) => {
    const msg = Q("div", { class: "adMsg", id: "sp121OwnMsg" }), when = Q("b", { id: "sp121OwnWhen" }, "…"), left = Q("b", { id: "sp121OwnLeft" }, "…");
    const paint = () => { const o = openAt(); when.textContent = live() ? "Open now" : o.at ? whenText(o.at) + (o.srv ? "" : " (server not updated yet)") : "Not scheduled (locked)"; left.textContent = cdLine().t; };
    const run = async (action, ok) => { msg.textContent = "Working…"; const j = await apiAdmin(action, {}); if (j.ok) { msg.textContent = ok; U.held = action === "shop_off"; try { const e = eco(); j.status && e.applyStatus(j.status); e.refresh && e.refresh(false); } catch (e) {} } else msg.textContent = apiErr(j) || j.error || "Failed"; setTimeout(paint, 1500); return j; };
    c.append(muted("A ~20 second teaser of the Item Shop: shop reveal, the opening day's highlight items, then \"Item Shop: Opening Soon\" with a live countdown. Players see it once by themselves while the shop is closed, and can rewatch it from the Coming soon card. Playing it here only plays it on this screen."),
      x.kv(["Opens", when], ["Countdown", left]),
      row(Q("button", { class: "btn small primary", id: "sp121OwnPlay", onclick: () => play("owner") }, "▶ Play Shop Sneak Peek"),
        Q("button", { class: "btn small", id: "sp121OwnAuto", disabled: !on, onclick: () => confirmBox("Go back to the scheduled opening (" + whenText(SHOP_OPEN_AT) + ")? This undoes Release or Lock.", () => { run("shop_auto", "⏰ Back on the schedule."); return ""; }) }, "⏰ Use scheduled opening")),
      muted("Release / Lock in the Item Shop card still work: Release opens it right away, Lock keeps it closed even after the scheduled time until you press \"Use scheduled opening\"."), msg);
    paint(); let n = 0; const iv = setInterval(() => { if (++n > 3 && !c.isConnected) { clearInterval(iv); return; } paint(); }, 1000);
  });
}
function hookOwner() {
  const L = W.SLStoryLaunch; if (!L || typeof L.ownerCards !== "function") return false;
  if (L.ownerCards.__sneak121) return true;
  const o = L.ownerCards; const f = function (x) { const a = o.apply(this, arguments) || []; try { return [...a, ownerCard(x)]; } catch (e) { return a; } };
  f.__sneak121 = 1; if (o.__eco) f.__eco = o.__eco; L.ownerCards = f; return true;
}

// ---------------------------------------------------------------- boot
export function boot() {
  if (W.SLSneak121 && W.SLSneak121.VERSION) return W.SLSneak121;
  const api = { VERSION, play, end, openAt, countdown, isPlaying, picks, SHOP_OPEN_AT, DURATION, _U: U, _tick: tick };
  W.SLSneak121 = api;
  // shop2 wraps SLStoryLaunch.ownerCards first (its __eco flag); wrap after it so both cards show
  const hk = setInterval(() => { const L = W.SLStoryLaunch; if (L && L.ownerCards && (L.ownerCards.__eco || U.tick > 80) && hookOwner()) clearInterval(hk); }, 500);
  setInterval(() => { U.tick++; U.tickAt = wall(); try { tick(); } catch (e) { U.err = String(e && e.message || e); } }, 250);   // cheap: a few lookups; keeps countdowns on the second
  return api;
}
if (!W.SLSneak121off) boot();
