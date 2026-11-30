/* codes.js (up73) - Reward Codes, player side. Loaded from index.html (module).
   - "🎁 Redeem Code" on the main menu (inside the Update Log card, or a small chip beside the log chip when that card is
     hidden on small screens) opens the Redeem window: code box, Redeem button, a clear message for every outcome,
     exactly what you received, the codes that are active now, and your recently redeemed codes.
   - The server decides everything (exists, active, dates, limits, once per account) and pays Shinobi Tokens and shop
     items straight into your token wallet in the same write. Rewards that live in your save (Ryo, XP, scrolls, items,
     gear, titles, stat points) come back as a grant with a redemption id: it is applied to the loaded save ONCE
     (ids kept in profile.rcodes.done), saved, then acknowledged. Until then it stays pending on the server and is
     picked up again on the next load, so a closed tab or a crash never loses or doubles a reward.
   - Identity is the same as the Shinobi Token wallet (up70): your cloud save when this device is linked, else a device
     wallet (localStorage sl_eco_w). No passwords or secrets are stored here. */
import { RC_REG, TYPES, norm, CODE_RE, msgFor, MSG, rewardText, rewardIcon, rewardsText, fmtDate, fmtN, validatePublic } from "./codes_core.js?v=up73";
export const VERSION = "codes74.1";
const W = typeof window !== "undefined" ? window : globalThis;
const D = () => W.document || globalThis.document;
const LS_W = "sl_eco_w";
const lsGet = (k) => { try { return W.localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { v == null ? W.localStorage.removeItem(k) : W.localStorage.setItem(k, v); } catch (e) {} };
const jget = (k) => { try { return JSON.parse(lsGet(k) || "null"); } catch (e) { return null; } };
const rnd = () => { const a = new Uint8Array(9); try { (W.crypto || globalThis.crypto).getRandomValues(a); } catch (e) { for (let i = 0; i < 9; i++) a[i] = Math.random() * 256 | 0; } return Array.from(a, (x) => x.toString(16).padStart(2, "0")).join(""); };
export const S = { busy: false, pending: [], mine: [], pub: [], lastMe: 0, lastPub: 0, msg: null, got: null, open: false, listeners: [], applying: false, waitNote: "" };
const emit = () => { for (const f of S.listeners.slice()) try { f(S); } catch (e) {} };
export const on = (f) => { S.listeners.push(f); };

// ------------------------------------------------------------------ server
export function base() { const b = W.SL_SERVER; return typeof b === "string" && /^https?:\/\//.test(b) ? b.replace(/\/+$/, "") : ""; }
async function req(path, body, timeout = 9000) {
  const f = W.fetch || globalThis.fetch; if (typeof f !== "function") return { s: 0, j: {} };
  const ac = typeof AbortController === "function" ? new AbortController() : null, to = ac ? setTimeout(() => ac.abort(), timeout) : 0;
  try {
    const r = await f.call(W, base() + path, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store", signal: ac ? ac.signal : undefined } : { cache: "no-store", signal: ac ? ac.signal : undefined });
    let j = null; try { j = await r.json(); } catch (e) {} return { s: r.status, j: j || {} };
  } catch (e) { return { s: 0, j: {} }; } finally { to && clearTimeout(to); }
}
function cloud() { const c = jget("shinobi_cloud_v1"); return c && typeof c.code === "string" && typeof c.dev === "string" ? { cc: c.code, dev: c.dev } : null; }
// same identity as the Shinobi Token wallet (tokens.js, up70): cloud save, else this device's wallet
export async function creds(noCreate) {
  const c = cloud(), d = jget(LS_W);
  if (c) {
    if (d && d.wid && d.linked !== c.cc) { const r = await req("/api/eco/link", { ...c, wid: d.wid, wsec: d.wsec }); if (r.s === 200 || (r.s === 403 && /check failed/.test(r.j.error || ""))) { d.linked = c.cc; lsSet(LS_W, JSON.stringify(d)); } }
    return d && d.wid ? { ...c, wid: d.wid } : c;
  }
  if (d && d.wid && d.wsec) return { wid: d.wid, wsec: d.wsec };
  if (noCreate) return null;   // a new device wallet is only made when you actually redeem
  const r = await req("/api/eco/new", {}); if (r.s === 200 && r.j.wid) { lsSet(LS_W, JSON.stringify({ wid: r.j.wid, wsec: r.j.wsec, at: Date.now() })); return { wid: r.j.wid, wsec: r.j.wsec }; }
  return null;
}
const ownerTok = () => { try { const a = W.SLOwnerAuth; return a && a.unlocked && a.unlocked() ? a.serverCode() : ""; } catch (e) { return ""; } };
async function call(op, extra) {
  const c = await creds(op !== "redeem"); if (!c) return { s: op === "redeem" ? 0 : -2, j: {} };
  const t = ownerTok(); return req("/api/codes/" + op, { ...c, ...(t ? { ownerTok: t } : {}), ...(extra || {}) });
}
function takeLists(j) {
  if (Array.isArray(j.pending)) S.pending = j.pending.filter((g) => g && typeof g.rid === "string" && Array.isArray(g.rw));
  if (Array.isArray(j.mine)) S.mine = j.mine.slice(0, 15);
}
export async function refreshMe(force) {
  if (!force && Date.now() - S.lastMe < 20000) return;
  S.lastMe = Date.now();
  const r = await call("me"); if (r.s === 200 && r.j.ok) { takeLists(r.j); applyPending(); emit(); }
}
export async function refreshPublic(force) {
  if (!force && Date.now() - S.lastPub < 30000) return;
  S.lastPub = Date.now();
  const r = await req("/api/codes/public"); if (r.s === 200) { const L = validatePublic(r.j); if (L) { S.pub = L; emit(); } }
  try { const U = W.SLul; U && U.checkCodes && U.checkCodes(true); } catch (e) {}
}

// ------------------------------------------------------------------ applying save rewards (once per redemption id)
function ctx() { try { return typeof W.__SL2cctx === "function" ? W.__SL2cctx() : null; } catch (e) { return null; } }
function profile() { try { return W.SL && W.SL.profile || null; } catch (e) { return null; } }
// can every row of this grant be applied to this save right now? (gear needs the gear module loaded)
export function canApply(g, C) {
  const items = (C && C.ITEMS) || {};
  for (const r of g.rw) {
    const T = TYPES[r.t]; if (!T) return false;
    if (T.side === "server") continue;
    if ((T.pick === "items" || T.pick === "gear") && !items[r.id]) return false;
    if (T.inv && !items[T.inv]) return false;
  }
  return true;
}
// apply one grant to profile p. Returns false (and changes nothing) when it was already applied or can't be yet.
export function applyGrant(p, g, C) {
  if (!p || !g || typeof g.rid !== "string") return false;
  p.rcodes = p.rcodes && typeof p.rcodes === "object" && Array.isArray(p.rcodes.done) ? p.rcodes : { done: [] };
  if (p.rcodes.done.includes(g.rid)) return "dup";
  if (!canApply(g, C)) return false;
  const Sx = (C && C.S) || {}, bus = C && C.bus, ev = new Set();
  const addItem = (id, n) => { if (typeof Sx.addItem === "function") Sx.addItem(p, id, n); else { p.inventory = p.inventory || {}; p.inventory[id] = (p.inventory[id] || 0) + n; } ev.add("inventory"); };
  for (const r of g.rw) {
    const T = TYPES[r.t], n = Math.max(1, Math.min(T.max, Math.floor(+r.n || 1)));
    if (T.side === "server") continue;
    if (r.t === "ryo") { p.ryo = (+p.ryo || 0) + n; ev.add("ryo"); }
    else if (r.t === "xp") { if (typeof Sx.addXp === "function") Sx.addXp(p, n, "code"); else p.xp = (+p.xp || 0) + n; ev.add("xp"); }
    else if (r.t === "points") { p.points = (+p.points || 0) + n; ev.add("stats"); }
    else if (r.t === "title") { const t = String(r.id || "").slice(0, 32); p.titlesOwned = Array.isArray(p.titlesOwned) ? p.titlesOwned : []; if (t && !p.titlesOwned.includes(t)) p.titlesOwned.push(t); }
    else if (T.inv) addItem(T.inv, n);
    else if (T.pick === "items" || T.pick === "gear") addItem(r.id, n);
  }
  p.rcodes.done.push(g.rid); if (p.rcodes.done.length > 300) p.rcodes.done.splice(0, p.rcodes.done.length - 300);
  try { typeof Sx.clampStats === "function" && Sx.clampStats(p); } catch (e) {}
  if (bus && typeof bus.emit === "function") for (const e of ev) try { bus.emit(e); } catch (x) {}
  return true;
}
function saveNow(C) {
  try { if (typeof W.__SL2saveProfile === "function") { W.__SL2saveProfile(); return true; } } catch (e) {}
  try { const p = profile(); if (C && C.S && typeof C.S.save === "function" && p) { C.S.save(p); return true; } } catch (e) {}
  return false;
}
export function applyPending() {
  if (S.applying || !S.pending.length) return 0;
  const p = profile(), C = ctx();
  if (!p || !C) { S.waitNote = "Load your shinobi and the rewards are added to that save."; return 0; }
  S.applying = true; const acks = []; let n = 0, wait = 0;
  try {
    for (const g of S.pending) { const r = applyGrant(p, g, C); if (r === true) { n++; acks.push(g.rid); } else if (r === "dup") acks.push(g.rid); else wait++; }
    if (n) saveNow(C);
  } finally { S.applying = false; }
  S.waitNote = wait ? "Some rewards are added once the game finishes loading." : "";
  if (acks.length) { S.pending = S.pending.filter((g) => !acks.includes(g.rid)); call("ack", { rids: acks }).then((r) => { if (r.s === 200 && r.j.ok) takeLists(r.j); emit(); }); }
  if (n) toast("🎁 Code rewards added to your save", "good");
  return n;
}
function toast(text, kind) { try { const C = ctx(); C && C.bus && C.bus.emit("toast", { text, kind: kind || "good" }); } catch (e) {} }

// ------------------------------------------------------------------ redeem
let idemFor = { code: "", key: "" };
export async function redeem(input) {
  const code = norm(input);
  if (S.busy) return { s: -1 };
  if (!code) { S.msg = { bad: true, text: MSG.empty }; S.got = null; emit(); return { s: 400, j: { code: "empty" } }; }
  if (!CODE_RE.test(code)) { S.msg = { bad: true, text: MSG.invalid }; S.got = null; emit(); return { s: 404, j: { code: "invalid" } }; }
  // one idempotency key per code attempt: a retry after a lost answer can never redeem twice
  if (idemFor.code !== code) idemFor = { code, key: "rc" + rnd() };
  S.busy = true; S.msg = { text: "Checking code…" }; S.got = null; emit();
  let r;
  try {
    const p = profile(); const nm = p && typeof p.name === "string" ? p.name.slice(0, 24) : "";
    r = await call("redeem", { code, idem: idemFor.key, nm });
    if (r.s === 401 && r.j && r.j.needWallet && !cloud()) { lsSet(LS_W, null); r = await call("redeem", { code, idem: idemFor.key, nm }); }   // device wallet gone on the server: make a new one once
  } finally { S.busy = false; }
  if (r.s === 200 && r.j.ok) {
    idemFor = { code: "", key: "" };
    takeLists(r.j);
    const got = [];
    if (r.j.got && r.j.got.tokens) got.push({ t: "tokens", n: r.j.got.tokens });
    if (r.j.grant && Array.isArray(r.j.grant.rw)) for (const x of r.j.grant.rw) got.push(x);
    if (r.j.got && Array.isArray(r.j.got.items) && r.j.got.items.length) {
      const pc = S.pub.find((c) => c.code === code); const srv = pc ? pc.rewards.filter((x) => TYPES[x.t] && TYPES[x.t].side === "server" && x.t !== "tokens") : [];
      for (const id of r.j.got.items) { const m = srv.find((x) => x.id === id); got.push(m || { t: "shopitem", id, n: 1, name: id }); }
    }
    S.got = { code: r.j.code || code, list: got, text: r.j.text || rewardsText(got) };
    S.msg = { ok: true, text: "Code redeemed!" };
    if (r.j.grant && !S.pending.some((g) => g.rid === r.j.grant.rid)) S.pending.push({ ...r.j.grant, code });
    applyPending();
    try { const E = W.SLEco; E && E.refresh && E.refresh(true); } catch (e) {}
    refreshPublic(true);
  } else {
    if (r.s !== 0 && r.s < 500 && r.j && r.j.code && r.j.code !== "server_error") idemFor = { code: "", key: "" };
    S.msg = { bad: true, text: msgFor(r.s, r.j) };
  }
  emit();
  return r;
}

// ------------------------------------------------------------------ UI
const CSS_ID = "rcCss";
function css() {
  const d = D(); if (!d || d.getElementById(CSS_ID)) return;
  const l = d.createElement("link"); l.id = CSS_ID; l.rel = "stylesheet"; l.href = new URL("codes.css?v=up74", import.meta.url).href; (d.head || d.body).append(l);
}
function el(tag, attrs, ...kids) {
  const e = D().createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) { if (v == null || v === false) continue; if (k === "class") e.className = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else if (k === "value") e.value = v; else e.setAttribute(k, v === true ? "" : v); }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(typeof c === "object" ? c : String(c));
  return e;
}
const chip = (r) => el("span", { class: "rcRw" }, el("i", {}, rewardIcon(r)), rewardText(r));
let modal = null, inp = null;
function sfx() { try { const s = W.SL; s && s.sfx && s.sfx.ui && s.sfx.ui(); } catch (e) {} }
export function open(prefill) {
  css(); const d = D(); if (!d) return;
  if (!modal) build();
  modal.classList.add("show"); S.open = true; render();
  if (prefill) inp.value = norm(prefill);
  setTimeout(() => { try { inp.focus(); } catch (e) {} }, 50);
  refreshMe(true); refreshPublic(true); sfx();
}
export function close() {
  if (!modal) return; modal.classList.remove("show"); S.open = false;
  try { const d = D(); if (inp && d && d.activeElement === inp) inp.blur(); } catch (e) {}
}
// up74: keys while the window is open. Inside the window every key stays in the window (the game never sees WASD,
// Backquote, Tab... while you type); Escape closes from anywhere. If focus slipped out of the window (onto the page),
// keys are kept from the hidden menu / game and a typed character puts the cursor back in the code box.
export function onWinKey(e) {
  if (!S.open || !modal || !e) return;
  const t = e.target, inside = !!(t && typeof modal.contains === "function" && modal.contains(t));
  if (e.type === "keydown" && (e.key === "Escape" || e.code === "Escape")) { e.preventDefault && e.preventDefault(); e.stopImmediatePropagation && e.stopImmediatePropagation(); e.stopPropagation && e.stopPropagation(); close(); return; }
  if (inside) return;   // the window's own handlers run (and stop the event there)
  const tag = t && t.tagName || ""; if (/^(INPUT|TEXTAREA|SELECT)$/.test(tag) || (t && t.isContentEditable)) return;   // some other box (owner panel...) keeps its keys
  e.stopImmediatePropagation && e.stopImmediatePropagation(); e.stopPropagation && e.stopPropagation();
  if (e.type === "keydown" && inp && !e.ctrlKey && !e.metaKey && !e.altKey && typeof e.key === "string" && e.key.length === 1) { try { inp.focus(); } catch (x) {} }
}
const keepKeys = (e) => { e.stopPropagation(); };
function build() {
  // up74: not a login / address field: no autofill or saved-entry suggestions (Chrome offered the email here)
  inp = el("input", { id: "rcInput", name: "sl-reward-code-" + rnd().slice(0, 6), type: "text", inputmode: "text", enterkeyhint: "go", maxlength: "40", placeholder: "ENTER CODE",
    autocomplete: "off", "aria-autocomplete": "none", autocapitalize: "characters", autocorrect: "off", spellcheck: "false", "data-lpignore": "true", "data-1p-ignore": "true", "data-form-type": "other", "aria-label": "Reward code",
    onkeydown: (e) => { e.stopPropagation(); if (e.key === "Enter" && !e.isComposing) { e.preventDefault && e.preventDefault(); go(); } else if (e.key === "Escape") { e.preventDefault && e.preventDefault(); close(); } },
    onkeyup: keepKeys, onkeypress: keepKeys, oninput: () => { S.msg = null; S.got = null; render(); } });
  const btn = el("button", { id: "rcGo", class: "rcGo", type: "button", onclick: () => go() }, "REDEEM");
  modal = el("div", { id: "rcModal", class: "rcModal", role: "dialog", "aria-modal": "true", "aria-label": "Redeem code", onclick: (e) => { if (e.target === modal) close(); },
    onkeydown: (e) => { if (e.key === "Escape") { e.preventDefault && e.preventDefault(); close(); } e.stopPropagation(); }, onkeyup: keepKeys, onkeypress: keepKeys },
    el("div", { class: "rcCard" },
      el("header", {}, el("div", { class: "rcSeal" }, "🎁"), el("div", {}, el("b", {}, "REDEEM CODE"), el("small", {}, "Enter a reward code to claim free rewards")), el("button", { id: "rcClose", class: "rcX", type: "button", "aria-label": "Close", title: "Close", onclick: (e) => { e && e.stopPropagation && e.stopPropagation(); close(); } }, "×")),
      el("div", { class: "rcRow" }, inp, btn),
      el("div", { id: "rcPrev", class: "rcPrev" }),
      el("div", { id: "rcMsg", class: "rcMsg", role: "status", "aria-live": "polite" }),
      el("div", { id: "rcGot", class: "rcGot" }),
      el("h4", {}, "Active codes"), el("div", { id: "rcActive", class: "rcList" }),
      el("h4", {}, "Recently redeemed"), el("div", { id: "rcMine", class: "rcList" })));
  // up74: on <body>, not inside #ui. #ui is pointer-events:none (only its .screen / .modal children take clicks), so inside
  // it every click went through the window to the menu behind it: the X did nothing and clicking the box took focus away.
  (D().body || D().getElementById("ui")).append(modal);
}
async function go() {
  if (S.busy) return;
  const b = D().getElementById("rcGo"); b && (b.disabled = true);
  try { await redeem(inp.value); } finally { b && (b.disabled = false); render(); }
}
function clear(n) { if (n && typeof n.replaceChildren === "function") n.replaceChildren(); else while (n && n.firstChild) n.firstChild.remove(); return n; }
function render() {
  if (!modal) return; const $ = (id) => D().getElementById(id);
  const b = $("rcGo"); if (b) { b.disabled = S.busy; b.textContent = S.busy ? "…" : "REDEEM"; }
  const code = norm(inp.value), pc = S.pub.find((c) => c.code === code && c.status === "ACTIVE");
  const pv = clear($("rcPrev")); if (pc && !S.got) pv.append(el("span", { class: "rcLbl" }, "This code gives:"), ...pc.rewards.map(chip));
  const m = clear($("rcMsg")); if (S.msg) { m.className = "rcMsg" + (S.msg.ok ? " ok" : S.msg.bad ? " bad" : ""); m.append(S.msg.text); }
  const g = clear($("rcGot"));
  if (S.got) {
    g.append(el("div", { class: "rcGotH" }, "You received (" + S.got.code + "):"), el("div", { class: "rcGotL" }, ...(S.got.list.length ? S.got.list.map(chip) : [el("span", { class: "rcMuted" }, S.got.text)])));
    const pend = S.pending.length; if (pend) g.append(el("p", { class: "rcMuted" }, S.waitNote || "Adding rewards to your save…"));
    else if (S.got.list.some((r) => TYPES[r.t] && TYPES[r.t].side !== "server")) g.append(el("p", { class: "rcMuted" }, "Added to your save."));
  }
  const a = clear($("rcActive")); const act = S.pub.filter((c) => c.status === "ACTIVE");
  if (!act.length) a.append(el("p", { class: "rcMuted" }, "No active codes right now. New codes show up in the Update Log."));
  const mineCodes = new Set(S.mine.map((x) => x.code));
  for (const c of act) a.append(el("div", { class: "rcItem" }, el("div", { class: "rcItemT" }, el("b", {}, c.code), mineCodes.has(c.code) ? el("span", { class: "rcTag" }, "redeemed") : null, c.end ? el("small", {}, "until " + fmtDate(c.end, true)) : el("small", {}, "no expiry")),
    el("div", { class: "rcItemR" }, ...c.rewards.map(chip)), c.left != null ? el("small", { class: "rcMuted" }, fmtN(c.left) + " left") : null,
    mineCodes.has(c.code) && c.per <= 1 ? null : el("button", { class: "rcUse", type: "button", onclick: () => { inp.value = c.code; S.msg = null; S.got = null; render(); go(); } }, "Use")));
  const mi = clear($("rcMine"));
  if (!S.mine.length) mi.append(el("p", { class: "rcMuted" }, "You haven't redeemed any codes yet."));
  for (const x of S.mine.slice(0, 8)) mi.append(el("div", { class: "rcItem" }, el("div", { class: "rcItemT" }, el("b", {}, x.code), el("small", {}, fmtDate(x.t, true))), el("div", { class: "rcMuted" }, x.text), x.applied ? null : el("small", { class: "rcTag" }, "waiting for your save")));
  updButton();
}
on(() => S.open && render());

// ------------------------------------------------------------------ main-menu entry
function hasNew() { const mine = new Set(S.mine.map((x) => x.code)); return S.pub.some((c) => c.status === "ACTIVE" && !mine.has(c.code)); }
function updButton() { const d = D(); if (!d) return; for (const id of ["rcBtn", "rcChip"]) { const b = d.getElementById(id); b && b.classList.toggle("new", hasNew()); } }
function visible(n) { if (!n || !n.getBoundingClientRect) return false; const r = n.getBoundingClientRect(); return r.width > 0 && r.height > 0 && W.getComputedStyle(n).visibility !== "hidden"; }
export function mount() {
  const d = D(); if (!d || !d.body) return; css();
  const news = d.getElementById("mmNews"), more = d.getElementById("btnLog");
  if (news && more && more.parentNode && !d.getElementById("rcBtn")) more.parentNode.insertBefore(el("button", { id: "rcBtn", class: "mm3More rcBtn", type: "button", onclick: () => open() }, "🎁 Redeem Code"), more.nextSibling || null);
  const menu = d.getElementById("mainMenu"), showMenu = !!(menu && menu.classList.contains("show"));
  let ch = d.getElementById("rcChip");
  const useChip = showMenu && !visible(news);
  if (useChip && !ch) { ch = el("button", { id: "rcChip", class: "rcChip", type: "button", "aria-label": "Redeem code", onclick: () => open() }, "🎁 Codes"); d.body.append(ch); }
  if (ch) {
    const lc = d.getElementById("btnLogChip");
    if (useChip && visible(lc)) { const r = lc.getBoundingClientRect(); ch.style.top = Math.round(r.bottom + 6) + "px"; ch.style.left = Math.round(Math.min(W.innerWidth - 96, Math.max(6, r.left))) + "px"; ch.classList.add("show"); }
    else if (useChip) { ch.style.top = ""; ch.style.left = ""; ch.classList.add("show", "corner"); }
    else ch.classList.remove("show");
  }
  updButton();
}
export function boot() {
  if (W.SLCodes && W.SLCodes.VERSION) return W.SLCodes;
  const api = { VERSION, open, close, onWinKey, redeem, refreshMe, refreshPublic, applyPending, state: S };
  W.SLCodes = api;
  try { if (W.addEventListener) for (const k of ["keydown", "keyup", "keypress"]) W.addEventListener(k, onWinKey, true); } catch (e) {}
  if (D()) {
    let t = 0; const tick = () => { try { mount(); } catch (e) {} };
    setInterval(tick, 1500); W.addEventListener && W.addEventListener("resize", () => { clearTimeout(t); t = setTimeout(tick, 150); });
    setTimeout(tick, 300);
  }
  // pick up pending save rewards (also after a crash or a closed tab) once a shinobi is loaded
  let hooked = false;
  const hook = () => { const C = ctx(); if (C && C.bus && !hooked) { hooked = true; try { C.bus.on("playerReady", () => { S.lastMe = 0; refreshMe(true); }); } catch (e) {} } return hooked; };
  const poll = setInterval(() => { if (hook()) clearInterval(poll); }, 2000);
  setTimeout(() => { refreshPublic(true); refreshMe(true); }, 4000);
  setInterval(() => { if (S.pending.length) applyPending(); }, 15000);
  setInterval(() => { const d = D(); if (d && d.visibilityState === "visible") { refreshPublic(); if (profile()) refreshMe(); } }, 300000);
  return api;
}
if (typeof window !== "undefined" && !W.__rcNoBoot) boot();
