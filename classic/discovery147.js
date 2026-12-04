/* up147 World Time & Discovery (client).
   The server (srv197, /api/disc147/*) owns the world clock, the spawn scheduler, collection and rewards. This file only shows
   what the server says: a HUD clock chip (AM/PM, day/night, countdown), glowing pooled low-poly finds at the spawn points,
   the "Pick up" prompt (through the game's own interact chain, window.__SLb107ix), notifications through the game's own
   toast/banner, the Discovery Tracker (main menu + HUD chip) and an owner panel card.
   It follows the game's own sky: game.time (0..1, 0 = midnight) is set from the world clock, and profile.world.rain from the
   server weather, unless the owner froze time (/freeze) or turned "sky" off. Nothing runs or shows on menu screens except the
   Tracker button. Against a server without /api/disc147 (or with discoveryLive off and no owner token) everything stays hidden.
   Switches: window.__slDisc147 = false or localStorage.slDisc147 = "0" turns it off on this device.
   No game.js / owner.js / story_launch.js edits. Save: profile.d147 = { v:1, done:[tx...], n } (additive; old saves untouched). */
import * as K from "./discovery147_core.js?v=up147";

const W = typeof window !== "undefined" ? window : globalThis;
const D = () => W.document || null;
export const VER = "up147.1";

/* ================================================================ ui (pure: also inlined in up147/preview.html) */
// ==== ui begin ====
const UI_CAT_IC = { technique: "📜", transformation: "🌀", companion: "🦊", relic: "🏺", material: "⛏️", cosmetic: "🎀", secret: "❔", limited: "⏳" };
const UI_WX = { clear: "☀️ Clear", rain: "🌧️ Rain", storm: "⛈️ Storm" };
function uiH(doc, tag, a, ...kids) {
  const el = doc.createElement(tag);
  for (const [k, v] of Object.entries(a || {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v; else if (k === "text") el.textContent = v; else if (k === "style") el.setAttribute("style", v);
    else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : doc.createTextNode(String(c)));
  return el;
}
export function uiMmss(ms) { ms = Math.max(0, Math.round(ms / 1000)); const h = Math.floor(ms / 3600), m = Math.floor((ms % 3600) / 60), s = ms % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(s).padStart(2, "0"); }
export function uiWhere(e) {
  const any = !e.loc || !e.loc.length || e.loc.includes("any");
  const v = any ? "Any village" : e.loc.map((x) => (K.D147_VIL[x] ? K.D147_VIL[x].short : x)).join(", ");
  const z = { village: "inside", outskirts: "outskirts", wilds: "wilds" }[e.zone];
  return v + (z ? " · " + z : "");
}
export function uiWhen(e) {
  const o = []; if (e.time && e.time !== "any" && e.winH > 0) o.push("from " + e.time + " " + e.ampm + " for " + e.winH + "h (world time)");
  for (const c of e.cond || []) o.push(K.D147_CONDN[c] || c);
  return o.length ? o.join(" · ") : "Any time";
}
// world clock on this device, from the server's anchor (no drift: same formula as the server)
export function uiClock(S, now) { return K.D147_clock(now, { dayMin: S.dayMin || 48, offMin: S.offMin != null ? S.offMin : 480, anchor: S.anchor || 0 }); }
export function uiHud(S, now) {
  const c = uiClock(S, now), next = S.nextAt ? Math.max(0, S.nextAt - now) : 0;
  return { icon: c.night ? "🌙" : "☀️", time: c.label, phase: c.night ? "Night" : "Day", next: uiMmss(next), wx: S.weather || "clear", veiled: c.veiled, event: S.event ? S.eventName || "World event" : "" };
}
// which notifications a new server state produces (pure). prev/next: { active:[...], windows:[...] }; told: Set of keys already shown
export function uiEvents(prev, next, told) {
  const out = [], had = new Set((prev && prev.active || []).map((a) => a.sid)), vname = (v) => (K.D147_VIL[v] ? K.D147_VIL[v].short : "the wilds");
  if (prev) for (const a of next.active || []) {
    if (had.has(a.sid) || told.has("a:" + a.sid)) continue; told.add("a:" + a.sid);
    if (a.r === "secret") { out.push({ kind: "banner", r: "secret", title: "Something secret stirred", sub: "A secret discovery appeared somewhere in the world." }); continue; }
    if (a.hidden) continue;
    if (a.r === "legendary" || a.r === "mythical") out.push({ kind: "banner", r: a.r, title: K.D147_RNAME[a.r] + " discovery available", sub: a.name + " · somewhere around " + vname(a.v) });
    else if (a.r === "rare" || a.r === "epic") out.push({ kind: "toast", r: a.r, text: K.D147_RNAME[a.r] + " find appeared near " + vname(a.v) + ": " + a.name });
  }
  for (const w of next.windows || []) {
    if (!(w.r === "legendary" || w.r === "mythical" || w.r === "secret") || w.inMs > 150000) continue;
    const k = "w:" + (w.id || "secret") + ":" + Math.round(((next.now || 0) + w.inMs) / 60000); if (told.has(k)) continue; told.add(k);
    out.push({ kind: "toast", r: w.r, text: w.id ? "Special window soon: " + w.name + " in " + uiMmss(w.inMs) : "A secret window opens soon…" });
  }
  return out;
}
export function uiCollected(g, itemName) { return "Collected " + g.name + "! " + K.D147_rewardText(g.reward, itemName); }
export function uiFilter(entries, F, me, active) {
  const act = new Set((active || []).filter((a) => !a.hidden).map((a) => a.id)), got = (me && me.byId) || {};
  return entries.filter((e) => {
    if (F.r && F.r !== "all" && e.rarity !== F.r) return false;
    if (F.c && F.c !== "all" && e.cat !== F.c) return false;
    if (F.v && F.v !== "all") { if (e.hidden) return false; if (!(e.loc || []).includes("any") && !(e.loc || []).includes(F.v)) return false; }
    if (F.s === "active" && !act.has(e.id)) return false;
    if (F.s === "found" && !(got[e.id] > 0)) return false;
    if (F.s === "missing" && got[e.id] > 0) return false;
    return true;
  });
}
// the Discovery Tracker panel; S = server state, me = { byId, total } or null, F = filters, opts = { itemName, onClose, now }
export function uiTracker(doc, S, me, F, opts) {
  opts = opts || {}; const h = (...a) => uiH(doc, ...a), now = opts.now || Date.now(), itemName = opts.itemName;
  const root = h("div", { class: "d147Trk", role: "dialog", "aria-label": "Discovery Tracker" });
  const hud = uiHud(S, now), got = (me && me.byId) || {};
  const sel = (key, opts2) => { const s = h("select", { class: "d147Sel", "aria-label": key }); for (const [v, t] of opts2) { const o = h("option", { value: v }, t); if ((F[key] || "all") === v) o.selected = true; s.append(o); }
    s.addEventListener("change", () => { F[key] = s.value; paint(); }); return s; };
  const list = h("div", { class: "d147List" }), count = h("span", { class: "d147Cnt" });
  const head = h("div", { class: "d147Head" },
    h("div", { class: "d147Title" }, "🧭 Discovery Tracker"),
    h("div", { class: "d147Now" }, hud.icon + " " + hud.time + " · " + hud.phase + " · " + (UI_WX[hud.wx] || hud.wx) + (hud.event ? " · 🎏 " + hud.event : "") + (hud.veiled ? " · 🌑 Veiled Moon" : "")),
    h("button", { class: "d147X", type: "button", "aria-label": "Close", onclick: () => opts.onClose && opts.onClose() }, "✕"));
  const filters = h("div", { class: "d147Filt" },
    sel("r", [["all", "All rarities"], ...K.D147_RARITIES.map((r) => [r, K.D147_RNAME[r]])]),
    sel("c", [["all", "All kinds"], ...K.D147_CATS.map((c) => [c, K.D147_CATN[c]])]),
    sel("v", [["all", "All villages"], ...K.D147_VIDS.map((v) => [v, K.D147_VIL[v].short])]),
    sel("s", [["all", "Everything"], ["active", "Out right now"], ["found", "Found"], ["missing", "Not found yet"]]), count);
  const actv = (S.active || []).filter((a) => !a.hidden), hiddenN = (S.active || []).filter((a) => a.hidden).length;
  const nowBox = h("div", { class: "d147NowBox" });
  if (actv.length || hiddenN) {
    nowBox.append(h("div", { class: "d147Sub" }, "Out in the world now"));
    for (const a of actv.slice().sort((p, q) => K.D147_RARITIES.indexOf(q.r) - K.D147_RARITIES.indexOf(p.r)).slice(0, 8))
      nowBox.append(h("div", { class: "d147Act", style: "--rc:" + K.D147_RCOL[a.r] }, h("b", {}, a.name), " · " + (K.D147_VIL[a.v] ? K.D147_VIL[a.v].short : "") + (a.zone ? " " + a.zone : "") + " · fades in " + uiMmss(a.exp - now)));
    if (hiddenN) nowBox.append(h("div", { class: "d147Act", style: "--rc:" + K.D147_RCOL.secret }, "❔ " + hiddenN + " secret discover" + (hiddenN > 1 ? "ies are" : "y is") + " out there somewhere"));
  } else nowBox.append(h("div", { class: "d147Sub" }, "Nothing out right now. Next roll in " + hud.next + "."));
  const wins = (S.windows || []).slice(0, 3);
  if (wins.length) nowBox.append(h("div", { class: "d147Win" }, "Upcoming: " + wins.map((w) => (w.name || "Secret window") + " in " + uiMmss(w.inMs)).join(" · ")));
  function card(e) {
    const n = got[e.id] | 0, out = actv.find((a) => a.id === e.id);
    if (e.hidden) return h("div", { class: "d147Card hid", style: "--rc:" + K.D147_RCOL.secret }, h("div", { class: "d147CT" }, h("span", { class: "d147Ic" }, "❔"), h("b", {}, "??? Secret discovery"), h("span", { class: "d147R" }, "Secret")), h("div", { class: "d147CL" }, "Its conditions are hidden. Keep exploring at the right moment."));
    return h("div", { class: "d147Card" + (n ? " got" : ""), style: "--rc:" + K.D147_RCOL[e.rarity] },
      h("div", { class: "d147CT" }, h("span", { class: "d147Ic" }, UI_CAT_IC[e.cat] || "✨"), h("b", {}, e.name), h("span", { class: "d147R" }, K.D147_RNAME[e.rarity])),
      h("div", { class: "d147CL" }, (K.D147_CATN[e.cat] || e.cat) + " · " + uiWhere(e)),
      h("div", { class: "d147CL" }, "🕒 " + uiWhen(e)),
      h("div", { class: "d147CL" }, "🎁 " + K.D147_rewardText(e.reward, itemName) + (e.prob != null ? " · " + e.prob + "% per roll" : "")),
      h("div", { class: "d147CF" }, out ? h("span", { class: "d147Live" }, "● Out now near " + (K.D147_VIL[out.v] ? K.D147_VIL[out.v].short : "")) : null, n ? h("span", { class: "d147Got" }, "✔ Found " + n + "×") : h("span", { class: "d147Miss" }, "Not found yet")));
  }
  function paint() {
    const L = uiFilter(S.entries || [], F, me, S.active); list.textContent = "";
    count.textContent = L.length + " of " + (S.entries || []).length + (me ? " · found " + Object.keys(got).filter((k) => got[k] > 0).length : "");
    if (!L.length) list.append(h("div", { class: "d147Sub" }, "No discoveries match these filters."));
    for (const e of L) list.append(card(e));
  }
  root.append(h("div", { class: "d147Box" }, head, nowBox, filters, list, h("div", { class: "d147Foot" }, "Discoveries appear on the ground, at shrines and on rocks with a glow. Walk up and press the interact key to pick one up. They fade after 15 to 25 minutes.")));
  paint(); root.__paint = paint; return root;
}
// ==== ui end ====

/* ================================================================ runtime */
const lsGet = (k) => { try { return W.localStorage.getItem(k); } catch (e) { return null; } };
const ssGet = (k) => { try { return W.sessionStorage ? W.sessionStorage.getItem(k) : null; } catch (e) { return null; } };
const ssSet = (k, v) => { try { W.sessionStorage && (v == null ? W.sessionStorage.removeItem(k) : W.sessionStorage.setItem(k, v)); } catch (e) {} };
const jget = (k) => { try { return JSON.parse(lsGet(k) || "null"); } catch (e) { return null; } };
const rid = () => { const a = new Uint8Array(12); try { (W.crypto || globalThis.crypto).getRandomValues(a); } catch (e) { for (let i = 0; i < 12; i++) a[i] = Math.random() * 256 | 0; } return Array.from(a, (x) => x.toString(16).padStart(2, "0")).join(""); };
const SS_TOK = "sl_d147_tok";
export const stats = { errors: 0, lastErr: "", fetches: 0, collects: 0 };
const err = (e) => { stats.errors++; stats.lastErr = String(e && e.message || e); };

export function forcedOff() { const f = W.__slDisc147; if (f === false || f === 0 || f === "0") return true; return lsGet("slDisc147") === "0"; }
// server state; ok = the server answered /api/disc147/state with a d147 payload
export const V = { ok: false, live: false, owner: false, S: null, me: null, skew: 0, lastFetch: 0, nextFetch: 0, busy: false, told: new Set(), prev: null, F: { r: "all", c: "all", v: "all", s: "all" }, trk: null, wx: null, sky: null };
export const SRV = { seen: false, live: false, rev: -1 };
const srvNow = () => Date.now() + (V.skew || 0);
export function visible() { return !forcedOff() && V.ok && !!V.S && (V.live || V.owner); }
const ctx = () => { try { return typeof W.__SL2cctx === "function" ? W.__SL2cctx() : null; } catch (e) { return null; } };
const game = () => (W.SL && W.SL.game) || null;
const profile = () => { try { return (W.SL && W.SL.profile) || null; } catch (e) { return null; } };
const playing = () => { try { return !!(W.SL && W.SL.playing && !W.SL.menuOpen); } catch (e) { return false; } };
export function itemName(id) { try { const c = ctx(); const it = c && c.ITEMS && c.ITEMS[id]; if (it && it.name) return it.name; } catch (e) {} return String(id); }

/* ---------------- server */
function base() { const b = W.SL_SERVER; return typeof b === "string" && /^https?:\/\//.test(b) ? b.replace(/\/+$/, "") : ""; }
async function call(method, path, body, q, timeout) {
  const f = W.fetch || globalThis.fetch; if (typeof f !== "function" || !base()) return { s: 0, j: { error: "No connection to the game server" } };
  const ac = typeof AbortController === "function" ? new AbortController() : null, to = ac ? setTimeout(() => ac.abort(), timeout || 9000) : 0;
  const qs = new URLSearchParams(q || {}); const tok = ssGet(SS_TOK); if (tok) qs.set("token", tok);
  try {
    const r = await f.call(W, base() + path + (qs.toString() ? "?" + qs : ""), { method, headers: method === "POST" ? { "content-type": "application/json" } : undefined, body: method === "POST" ? JSON.stringify(body || {}) : undefined, signal: ac ? ac.signal : undefined, cache: "no-store" });
    let j = null; try { j = await r.json(); } catch (e) {} return { s: r.status, j: j || {} };
  } catch (e) { return { s: 0, j: { error: "No connection to the game server" } }; } finally { to && clearTimeout(to); }
}
function credsNow() {
  const c = jget("shinobi_cloud_v1"); if (c && typeof c.code === "string" && typeof c.dev === "string") { const d = jget("sl_eco_w"); return { cc: c.code, dev: c.dev, ...(d && d.wid ? { wid: d.wid } : {}) }; }
  const d = jget("sl_eco_w"); return d && d.wid && d.wsec ? { wid: d.wid, wsec: d.wsec } : null;
}
async function creds() { let c = credsNow(); if (!c && W.SLEco && W.SLEco.refresh) { try { await W.SLEco.refresh(false); } catch (e) {} c = credsNow(); } return c; }
// a d147 answer: anything else (404 from an older server, HTML, no connection) hides the feature
export function take(j, s) {
  if (s !== 200 || !j || j.ok !== true || typeof j.v !== "string" || !/^d147\./.test(j.v)) { V.ok = false; return false; }
  V.ok = true; V.live = j.live === true; V.owner = j.owner === true; if (typeof j.now === "number") V.skew = j.now - Date.now();
  if (!j.clock) { V.S = null; return true; }   // off for players and not the owner: nothing more is sent
  const S = Object.assign({}, j); S.nextAt = j.now + (j.nextMs || 0); S.windows = (j.windows || []).map((w) => Object.assign({}, w)); S.now = j.now;
  const ev = uiEvents(V.prev, S, V.told); V.prev = { active: S.active || [] }; V.S = S;
  if (playing()) for (const e of ev) notify(e);
  return true;
}
export async function refresh(force) {
  if (V.busy && !force) return null; V.busy = true; stats.fetches++;
  try {
    const g = game(), pl = g && g.player, q = {}; if (pl && pl.pos && playing()) { q.x = String(Math.round(pl.pos.x)); q.z = String(Math.round(pl.pos.z)); }
    const r = await call("GET", "/api/disc147/state", null, q); take(r.j, r.s); V.lastFetch = Date.now();
    if (visible() && !V.me) await refreshMe();
    redraw(); return r;
  } catch (e) { err(e); return null; } finally { V.busy = false; }
}
export async function refreshMe() {
  const c = await creds(); if (!c) return null;
  const r = await call("POST", "/api/disc147/me", c); if (r.s === 200 && r.j && r.j.me) { V.me = r.j.me; mirror(r.j.me.grants || []); } return r;
}

/* ---------------- save mirror: profile.d147 = { v:1, done:[tx...], n } */
export function readSave(p) { const m = p && p.d147; return m && typeof m === "object" && Array.isArray(m.done) ? { v: 1, done: m.done.filter((x) => typeof x === "string").slice(-120), n: m.n | 0 } : { v: 1, done: [], n: 0 }; }
// apply one server grant to the profile with the game's own systems (same path as codes.js applyGrant); true when applied now
export function applyGrant(p, g, Cx) {
  if (!p || !g || typeof g.tx !== "string") return false; const s = readSave(p); if (s.done.includes(g.tx)) return false;
  const rw = g.reward || {}, Sx = (Cx && Cx.S) || {};
  if (rw.item) { const n = Math.max(1, rw.n | 0); if (typeof Sx.addItem === "function") Sx.addItem(p, rw.item, n); else { p.inventory = p.inventory || {}; p.inventory[rw.item] = (p.inventory[rw.item] || 0) + n; } }
  if (rw.xp) { if (typeof Sx.addXp === "function") Sx.addXp(p, rw.xp | 0, "discovery"); else p.xp = (+p.xp || 0) + (rw.xp | 0); }
  if (rw.ryo) p.ryo = (+p.ryo || 0) + (rw.ryo | 0);
  if (rw.title) { p.titlesOwned = Array.isArray(p.titlesOwned) ? p.titlesOwned : []; const t = String(rw.title).slice(0, 32); if (t && !p.titlesOwned.includes(t)) p.titlesOwned.push(t); }
  s.done.push(g.tx); s.n++; p.d147 = { v: 1, done: s.done.slice(-120), n: s.n }; return true;
}
function saveProfile() { try { if (W.SL && W.SL.saveNow) W.SL.saveNow(false); else if (W.__SL2saveProfile) W.__SL2saveProfile(); } catch (e) { err(e); } }
export function mirror(grants) { const p = profile(); if (!p) return 0; let n = 0; const Cx = ctx(); for (const g of grants || []) if (applyGrant(p, g, Cx)) n++; if (n) saveProfile(); return n; }

/* ---------------- notifications (the game's own toast + banner) */
function toast(text, kind) { try { const c = ctx(); if (c && c.bus && c.bus.emit) { c.bus.emit("toast", { text, kind: kind || "info" }); return; } if (W.SL && W.SL.hud && W.SL.hud.toast) W.SL.hud.toast(text); } catch (e) {} }
function banner(t, s, ms) { try { if (W.SL && W.SL.hud && W.SL.hud.banner) return W.SL.hud.banner(t, s, ms || 3600); } catch (e) {} toast(t + " · " + s, "good"); }
function sfx(n) { try { const c = ctx(); c && c.sfx && c.sfx[n] && c.sfx[n](); } catch (e) {} }
function notify(e) { if (e.kind === "banner") { banner(e.title, e.sub, 4200); sfx("levelup"); } else toast(e.text, e.r === "epic" || e.r === "legendary" || e.r === "mythical" ? "good" : "info"); }

/* ---------------- collect */
const pend = new Map();   // sid -> tx, reused on a retry so one pick-up is one claim
export async function collect(a) {
  if (!a || a.hidden || V.busyCollect) return null; const g = game(), pl = g && g.player; if (!pl) return null;
  const c = await creds(); if (!c) { toast("Link your cloud save or wallet to keep discoveries.", "warn"); return null; }
  V.busyCollect = true; stats.collects++;
  try {
    const tx = pend.get(a.sid) || rid(); pend.set(a.sid, tx);
    const r = await call("POST", "/api/disc147/collect", { ...c, tx, sid: a.sid, x: Math.round(pl.pos.x * 10) / 10, z: Math.round(pl.pos.z * 10) / 10 });
    const j = r.j || {};
    if (r.s === 200 && j.collected && j.grant) {
      pend.delete(a.sid); mirror([j.grant]); if (V.me) { V.me.byId = V.me.byId || {}; V.me.byId[j.grant.id] = (V.me.byId[j.grant.id] | 0) + 1; V.me.total = j.total; }
      mine.add(a.sid); toast(uiCollected(j.grant, itemName), "loot"); sfx("pickup"); burst(a);
    } else if (r.s === 409 || r.s === 404) { pend.delete(a.sid); mine.add(a.sid); toast(j.error || "That discovery has faded", "warn"); }
    else if (r.s === 0) toast("No connection to the game server. Try again.", "warn");
    else { if (r.s !== 403) pend.delete(a.sid); toast(j.error || "Could not pick that up", "warn"); }
    redraw(); return r;
  } finally { V.busyCollect = false; }
}
const mine = new Set();   // sids this device already claimed (hidden from the world)

/* ---------------- world: pooled low-poly finds */
const P = { pool: [], used: new Map(), geo: null, mats: {}, T: null, scene: null };
function T3() { const c = ctx(); return (c && c.T3) || null; }
function ground(x, z) { try { const c = ctx(); if (c && c.groundAt) return c.groundAt(x, z) || 0; } catch (e) {} return 0; }
function lowFx() { try { const s = W.SL; return !!(s && (s.isTouch || (s.settings && s.settings.quality === "low") || s.perfLevel === "low")); } catch (e) { return false; } }
function mats(T, r) {
  if (P.mats[r] && P.mats[r].T === T) return P.mats[r];
  const col = new T.Color(K.D147_RCOL[r]), glow = (op) => new T.MeshBasicMaterial({ color: col, transparent: true, opacity: op, blending: T.AdditiveBlending, depthWrite: false });
  const m = { T, gem: new T.MeshLambertMaterial({ color: col, emissive: col, emissiveIntensity: 0.6, flatShading: true }), ring: glow(0.55), beam: glow(0.22), rock: new T.MeshLambertMaterial({ color: 0x6b6a66, flatShading: true }) };
  for (const k of ["gem", "ring", "beam", "rock"]) m[k].userData.d147 = 1; P.mats[r] = m; return m;
}
function geos(T) {
  if (P.geo && P.geo.T === T) return P.geo;
  const beam = new T.CylinderGeometry(0.35, 0.6, 9, 6, 1, true); beam.translate(0, 4.5, 0);
  const ring = new T.RingGeometry(0.7, 1.15, 16); ring.rotateX(-Math.PI / 2);
  P.geo = { T, gem: new T.OctahedronGeometry(0.42, 0), ring, beam, rock: new T.DodecahedronGeometry(0.55, 0) }; return P.geo;
}
function grab(T) {
  let o = P.pool.pop(); if (o) return o; const G = geos(T), M = mats(T, "common");
  const grp = new T.Group(); grp.userData.d147 = 1;
  const rock = new T.Mesh(G.rock, M.rock); rock.position.y = 0.2; rock.scale.set(1.1, 0.55, 1.1);
  const gem = new T.Mesh(G.gem, M.gem); gem.position.y = 1.15;
  const ring = new T.Mesh(G.ring, M.ring); ring.position.y = 0.06;
  const beam = new T.Mesh(G.beam, M.beam);
  grp.add(rock, gem, ring, beam); return { grp, rock, gem, ring, beam, r: null };
}
function dress(o, T, r, low) { const M = mats(T, r); o.gem.material = M.gem; o.ring.material = M.ring; o.beam.material = M.beam; o.beam.visible = !low || K.D147_RARITIES.indexOf(r) >= 2; o.r = r; }
function release(sid) { const o = P.used.get(sid); if (!o) return; P.used.delete(sid); if (o.grp.parent) o.grp.parent.remove(o.grp); if (P.pool.length < 32) P.pool.push(o); }
export function clearWorld() { for (const sid of [...P.used.keys()]) release(sid); }
function syncWorld(t) {
  const g = game(), T = T3(), sc = g && g.scene, pl = g && g.player;
  if (!visible() || !playing() || !T || !sc || !pl) { clearWorld(); return; }
  const now = srvNow(), low = lowFx(), R = low ? 110 : 170, want = new Set();
  for (const a of (V.S && V.S.active) || []) {
    if (a.hidden || a.exp <= now || mine.has(a.sid) || !Number.isFinite(a.x)) continue;
    if (Math.hypot(pl.pos.x - a.x, pl.pos.z - a.z) > R) continue; want.add(a.sid);
    let o = P.used.get(a.sid);
    if (!o) { o = grab(T); dress(o, T, a.r, low); o.born = t; o.grp.position.set(a.x, ground(a.x, a.z), a.z); sc.add(o.grp); P.used.set(a.sid, o); }
    else if (o.grp.parent !== sc) sc.add(o.grp);
    const k = Math.min(1, (t - o.born) / 0.9), ease = 1 - Math.pow(1 - k, 3), fade = Math.min(1, (a.exp - now) / 20000);
    o.grp.scale.setScalar(Math.max(0.01, ease * (0.35 + 0.65 * fade)));
    o.gem.rotation.y = t * 1.6; o.gem.position.y = 1.15 + Math.sin(t * 2.2 + a.x) * 0.12 + (1 - ease) * 1.5;
    o.ring.scale.setScalar(1 + 0.12 * Math.sin(t * 3)); o.beam.scale.set(1, ease, 1);
  }
  for (const sid of [...P.used.keys()]) if (!want.has(sid)) release(sid);
}
function burst(a) { try { const g = game(), T = T3(); if (g && g.fx && T) { if (g.fx.chakra) g.fx.chakra(new T.Vector3(a.x, ground(a.x, a.z) + 1, a.z), new T.Color(K.D147_RCOL[a.r]).getHex()); } } catch (e) {} release(a.sid); }

/* ---------------- interact: wrap window.__SLb107ix (boss107 re-sets it when it attaches, so it is re-wrapped every tick) */
export function nearest(pl) {
  if (!visible() || !pl || !V.S) return null; const now = srvNow(); let best = null, bd = 3.2;
  for (const a of V.S.active || []) { if (a.hidden || a.exp <= now || mine.has(a.sid) || !Number.isFinite(a.x)) continue; const d = Math.hypot(pl.pos.x - a.x, pl.pos.z - a.z); if (d < bd) { bd = d; best = a; } }
  return best;
}
export function ixHook(pl) {
  const a = nearest(pl); if (!a) return null;
  return { type: "npc", amb: 1, label: "Pick up " + a.name + " (" + K.D147_RNAME[a.r] + ")", npc: { onTalk() { collect(a).catch(err); } }, d147: 1 };
}
export function wrapIx() {
  const prev = W.__SLb107ix; if (typeof prev === "function" && prev.__d147) return;
  const f = function (pl) { let t = null; if (typeof prev === "function") { try { t = prev.apply(this, arguments); } catch (e) { t = null; } } if (t) return t; try { return ixHook(pl); } catch (e) { return null; } };
  f.__d147 = 1; W.__SLb107ix = f;
}

/* ---------------- sky: the game's own clock (game.time) and rain (profile.world.rain) follow the server */
function syncSky() {
  const g = game(), p = profile(); if (!g || !p) return;
  const S = V.S, on = visible() && playing() && S && S.sky !== false, frozen = !!(p.world && p.world.frozen);
  if (!on || frozen) { if (V.wx && p.world) { p.world.rain = V.wx.rain; p.world.fog = V.wx.fog; } V.wx = null; return; }
  g.time = uiClock(S, srvNow()).frac;
  const wx = S.weather || "clear"; p.world = p.world || {};
  if (!V.wx) V.wx = { rain: !!p.world.rain, fog: !!p.world.fog };
  p.world.rain = wx !== "clear"; p.world.fog = wx === "storm" ? true : V.wx.fog;
}

/* ---------------- HUD chip */
let chip = null, chipT = 0;
function paintChip() {
  const d = D(); if (!d || !d.body) return;
  if (!visible() || !playing() || !V.S) { if (chip) chip.style.display = "none"; return; }
  if (!chip) { chip = d.createElement("button"); chip.type = "button"; chip.id = "d147Hud"; chip.className = "d147Hud"; chip.setAttribute("aria-label", "World time and Discovery Tracker"); chip.addEventListener("click", (e) => { e.stopPropagation(); openTracker(); }); d.body.append(chip); }
  const x = uiHud(V.S, srvNow()); chip.style.display = "";
  chip.textContent = x.icon + " " + x.time + " · " + x.phase + (x.wx !== "clear" ? (x.wx === "storm" ? " ⛈️" : " 🌧️") : "") + " · ✨ " + x.next + (V.live ? "" : " · preview");
}

/* ---------------- tracker + main menu button */
export function openTracker() {
  const d = D(); if (!d || !d.body) return; closeTracker();
  if (!V.S) { toast("Discoveries are not available right now.", "info"); return; }
  const el = uiTracker(d, V.S, V.me, V.F, { itemName, now: srvNow(), onClose: closeTracker });
  el.addEventListener("click", (e) => { if (e.target === el) closeTracker(); }); d.body.append(el); V.trk = el;
  if (!V.me) refreshMe().then(() => { if (V.trk === el) openTracker(); }).catch(err);
}
export function closeTracker() { if (V.trk) { V.trk.remove(); V.trk = null; } }
function redraw() { if (V.trk && V.S) { const d = D(); const el = uiTracker(d, V.S, V.me, V.F, { itemName, now: srvNow(), onClose: closeTracker }); el.addEventListener("click", (e) => { if (e.target === el) closeTracker(); }); V.trk.replaceWith(el); V.trk = el; } menuButton(); }
function menuButton() {
  const d = D(); if (!d || !d.getElementById) return; const old = d.getElementById("btnDisc147"), show = visible();
  if (!show) { if (old) (old.closest(".d147Row") || old).remove(); return; } if (old) return;
  const mm = d.getElementById("mainMenu"); if (!mm) return; const nav2 = mm.querySelector && mm.querySelector(".mm3Nav");
  const tap = (e) => { try { e.preventDefault(); e.stopPropagation(); } catch (x) {} openTracker(); };
  if (mm.classList && mm.classList.contains("m3") && nav2) {
    const b = d.createElement("button"); b.id = "btnDisc147"; b.className = "mm3B d147Mm"; b.type = "button"; b.setAttribute("aria-label", "Discovery Tracker");
    b.innerHTML = '<i class="mm2I wIc">🧭</i><span class="mm3L">DISCOVERIES</span><small class="mm3Cont">World time &amp; rare finds</small>'; b.addEventListener("click", tap);
    const row = d.createElement("div"); row.className = "mm3CatRow d147Row"; row.append(b); nav2.append(row); return;
  }
  const set = d.getElementById("btnSettings");
  if (set && set.parentNode) { const b = d.createElement("button"); b.id = "btnDisc147"; b.className = "btn d147Mm"; b.type = "button"; b.textContent = "Discoveries"; b.addEventListener("click", tap); set.parentNode.insertBefore(b, set.nextSibling); }
}

/* ---------------- status hook (/api/status rides through window.__slStoryStatus) */
export function takeStatus(st) {
  if (!st || typeof st !== "object" || !("now" in st || "discoveryLive" in st)) return false;
  const was = SRV.live, rev = SRV.rev; SRV.seen = true; SRV.live = st.discoveryLive === true; SRV.rev = st.disc147Rev | 0;
  if ("discoveryLive" in st && (was !== SRV.live || rev !== SRV.rev)) V.nextFetch = 0;
  return true;
}
function hookStatus() {
  const s = W.__slStoryStatus; if (typeof s === "function" && s.__d147) return;
  const f = function (st) { try { takeStatus(st); } catch (e) { err(e); } if (typeof s === "function") return s.apply(this, arguments); };
  if (typeof s === "function") for (const k of Object.keys(s)) if (/^__/.test(k)) f[k] = s[k];
  f.__d147 = 1; W.__slStoryStatus = f;
}

/* ================================================================ owner card (owner panel > Server) */
function oh(tag, a, ...kids) { return uiH(D(), tag, a, ...kids); }
export function hookOwner() {
  const L = W.SLStoryLaunch; if (!L || typeof L.ownerCards !== "function") return false; if (L.ownerCards.__d147) return true;
  const o = L.ownerCards; const f = function (x) { const a = o.apply(this, arguments); try { const c = ownerCard(x); return Array.isArray(a) ? [...a, c] : a; } catch (e) { err(e); return a; } };
  for (const k of Object.keys(o)) f[k] = o[k]; f.__d147 = 1; L.ownerCards = f; return true;
}
export const DEPLOY_MSG = "The live server does not know discoveries yet. Deploy srv197/worker.js first (see up147/DEPLOY.md).";
export function entryFromForm(F) {
  const csv = (s) => String(s || "").split(/[\s,]+/).map((x) => x.trim()).filter(Boolean);
  const num = (s) => (String(s).trim() === "" ? null : +s);
  const rw = {}; if (F.item) { rw.item = F.item; rw.n = num(F.n) || 1; } if (num(F.xp)) rw.xp = num(F.xp); if (num(F.ryo)) rw.ryo = num(F.ryo); if (String(F.title || "").trim()) rw.title = String(F.title).trim();
  const lo = num(F.dlo), hi = num(F.dhi);
  return { id: String(F.id || "").trim(), name: String(F.name || "").trim(), rarity: F.rarity, cat: F.cat, loc: csv(F.loc).length ? csv(F.loc) : ["any"], zone: F.zone || "any",
    time: String(F.time || "").trim() || "any", ampm: F.ampm || "", winH: num(F.winH) || 0, max: num(F.max) || 1, cond: csv(F.cond), prob: num(F.prob),
    despawn: lo != null && hi != null ? [lo, hi] : null, reward: rw, on: F.on !== false };
}
function ownerCard(x) {
  return x.apiCard("🧭 World Time & Discovery", (c, on) => {
    const msg = oh("div", { class: "adMsg" }), state = oh("p", { class: "muted" }, "Loading…"), act = oh("div", { class: "d147OwnList" }), logBox = oh("div", { class: "d147OwnLog" }), ents = oh("div", { class: "d147OwnList" });
    let view = null;
    const run = async (action, extra, ok) => {
      msg.textContent = "Working…"; const j = await x.apiAdmin(action, extra || {});
      if (j && j.token) ssSet(SS_TOK, j.token);
      if (j && j.ok) { if (j.status) takeStatus(j.status); if (j.discovery) { view = j.discovery; paint(); } if (j.log) paintLog(j.log); msg.textContent = ok ? ok(j) : "Done."; V.nextFetch = 0; x.ops && x.ops.log && x.ops.log(action, [extra && (extra.id || extra.entry && extra.entry.id) || ""]); }
      else msg.textContent = j && j.error && /Unknown admin action|unknown action/i.test(j.error) ? DEPLOY_MSG : x.apiErr(j || {});
      return j;
    };
    const inp = (v, ph, w) => oh("input", { class: "adIn", value: v == null ? "" : String(v), placeholder: ph || "", style: w ? "width:" + w : null });
    const pick = (list, v) => { const s = oh("select", { class: "adIn" }); for (const o of list) { const e = oh("option", { value: o }, o || "(none)"); if (o === v) e.selected = true; s.append(e); } return s; };
    const lab = (t, el) => oh("label", { class: "adField" }, oh("span", {}, t), el);
    const btn = (t, fn, cls) => oh("button", { class: "btn small" + (cls ? " " + cls : ""), type: "button", disabled: on ? null : true, onclick: fn }, t);
    // settings, time, event, rates
    const S = { dayMin: inp("", "48"), slotMin: inp("", "10"), dlo: inp("", "15"), dhi: inp("", "25"), tol: inp("", "14"), maxActive: inp("", "24"), rainPct: inp("", "22"), stormPct: inp("", "7"), weather: pick(["auto", "clear", "rain", "storm"], "auto"), sky: oh("input", { type: "checkbox" }) };
    const T = { hour: inp("8", "0-23", "4em"), minute: inp("0", "0-59", "4em") }, EV = { name: inp("", "Event name (optional)") };
    const R = {}; for (const r of K.D147_RARITIES) R[r] = inp("", String(K.D147_RATES[r]), "4em");
    // entry form
    const F = { id: inp("", "d_new_find"), name: inp("", "Name"), rarity: pick(K.D147_RARITIES, "common"), cat: pick(K.D147_CATS, "material"), loc: inp("any", "any or leaf,sand,mist,cloud,stone"), zone: pick(K.D147_ZONES, "any"),
      time: inp("any", "any or 7:30"), ampm: pick(["", "AM", "PM"], ""), winH: inp("0", "hours"), max: inp("1", "max alive"), cond: inp("", K.D147_CONDS.join(",")), prob: inp("", "blank = rarity rate"), dlo: inp("", "min"), dhi: inp("", "max"),
      item: pick(["", ...K.D147_ITEMS], ""), n: inp("1", "n"), xp: inp("", "xp"), ryo: inp("", "ryo"), title: inp("", "title"), on: oh("input", { type: "checkbox", checked: true }) };
    const val = (o) => Object.fromEntries(Object.entries(o).map(([k, el]) => [k, el.type === "checkbox" ? el.checked : el.value]));
    const fill = (e) => { e = e || {}; const rw = e.reward || {}, set = (k, v) => { if (F[k].type === "checkbox") F[k].checked = v !== false; else F[k].value = v == null ? "" : String(v); };
      set("id", e.id); set("name", e.name); set("rarity", e.rarity || "common"); set("cat", e.cat || "material"); set("loc", (e.loc || ["any"]).join(",")); set("zone", e.zone || "any"); set("time", e.time || "any"); set("ampm", e.ampm || "");
      set("winH", e.winH || 0); set("max", e.max || 1); set("cond", (e.cond || []).join(",")); set("prob", e.prob); set("dlo", e.despawn && e.despawn[0]); set("dhi", e.despawn && e.despawn[1]);
      set("item", rw.item || ""); set("n", rw.n || 1); set("xp", rw.xp); set("ryo", rw.ryo); set("title", rw.title); set("on", e.on); };
    const paintLog = (log) => { logBox.textContent = ""; for (const l of (log || []).slice(0, 40)) logBox.append(oh("div", { class: "d147OwnRow" }, new Date(l.t).toLocaleTimeString() + " · " + l.k + " · " + (l.id || l.what || "") + (l.v ? " @" + l.v : "") + (l.who ? " · " + l.who : ""))); if (!logBox.firstChild) logBox.append(x.muted("Log is empty.")); };
    const paint = () => {
      if (!view) return; const C2 = view.settings || {}, clk = view.clock || {};
      state.textContent = (view.live ? "🟢 Discoveries are ON for players." : "⚪ Discoveries are OFF for players (you see an owner preview in game).") + " World time " + (clk.label || "?") + (clk.night ? " (night)" : " (day)") + " · weather " + view.weather + (C2.event ? " · event: " + (C2.eventName || "on") : "") + " · " + (view.active || []).length + " out now";
      S.dayMin.value = C2.dayMin; S.slotMin.value = C2.slotMin; S.dlo.value = (C2.despawn || [])[0]; S.dhi.value = (C2.despawn || [])[1]; S.tol.value = C2.tol; S.maxActive.value = C2.maxActive; S.rainPct.value = C2.rainPct; S.stormPct.value = C2.stormPct; S.weather.value = C2.weather || "auto"; S.sky.checked = C2.sky !== false; EV.name.value = C2.eventName || "";
      for (const r of K.D147_RARITIES) R[r].value = (view.rates || {})[r];
      act.textContent = ""; for (const a of view.active || []) { const e = (view.entries || []).find((v) => v.id === a.id) || {};
        act.append(oh("div", { class: "d147OwnRow" }, (e.name || a.id) + " · " + K.D147_RNAME[a.r] + " · " + a.v + "/" + a.zone + " (" + a.x + ", " + a.z + ") · fades in " + uiMmss(a.exp - view.now) + " · picked " + (a.n | 0), btn("Despawn", () => run("discovery_despawn", { sid: a.sid })))); }
      if (!act.firstChild) act.append(x.muted("Nothing is out right now."));
      ents.textContent = ""; for (const e of view.entries || []) ents.append(oh("div", { class: "d147OwnRow" + (e.on === false ? " off" : "") }, e.name + " · " + K.D147_RNAME[e.rarity] + " · " + e.cat + " · " + K.D147_prob(e, view.rates) + "%" + (e.on === false ? " · disabled" : ""),
        btn("Edit", () => { fill(e); msg.textContent = "Editing " + e.name + ". Change the form below and press Save entry."; }), btn("Spawn now", () => run("discovery_spawn", { id: e.id }, () => e.name + " spawned.")), btn("Delete", () => { if (confirm("Delete " + e.name + "?")) run("discovery_entry_delete", { id: e.id }); })));
      paintLog(view.log);
    };
    const num = (el) => (el.value === "" ? undefined : +el.value);
    c.append(x.muted("Server clock, scheduled discovery spawns and rewards. Off for players until you turn it on; while off, you (owner) see it in game as a preview. Rewards come from items the game already has; nothing here is sold."),
      state, x.row(btn("Turn on for players", () => run("discovery_on", {}, () => "Discoveries are ON for players."), "primary"), btn("Turn off", () => run("discovery_off", {}, () => "Discoveries are OFF for players.")), btn("↻ Refresh", () => run("discovery_view", {}, () => "Refreshed."))),
      msg,
      oh("h4", {}, "World clock & weather"), x.row(lab("Set hour", T.hour), lab("Minute", T.minute), btn("Set world time", () => run("discovery_time", { hour: +T.hour.value, minute: +T.minute.value }))),
      x.row(lab("Real minutes per world day", S.dayMin), lab("Roll every (min)", S.slotMin), lab("Despawn min", S.dlo), lab("Despawn max", S.dhi)),
      x.row(lab("Pick-up distance", S.tol), lab("Max out at once", S.maxActive), lab("Rain %", S.rainPct), lab("Storm %", S.stormPct), lab("Weather", S.weather), lab("Game sky follows clock", S.sky)),
      x.row(btn("💾 Save settings", () => run("discovery_settings", { settings: { dayMin: num(S.dayMin), slotMin: num(S.slotMin), tol: num(S.tol), maxActive: num(S.maxActive), rainPct: num(S.rainPct), stormPct: num(S.stormPct), weather: S.weather.value, sky: S.sky.checked, despawn: [num(S.dlo), num(S.dhi)] } }, () => "Settings saved."))),
      x.row(lab("World event", EV.name), btn("Start event", () => run("discovery_event", { on: true, name: EV.name.value }, () => "Event started.")), btn("End event", () => run("discovery_event", { on: false }, () => "Event ended."))),
      oh("h4", {}, "Spawn chance per roll (%)"), x.row(...K.D147_RARITIES.map((r) => lab(K.D147_RNAME[r], R[r]))),
      x.row(btn("💾 Save rates", () => run("discovery_rates", { rates: Object.fromEntries(K.D147_RARITIES.map((r) => [r, +R[r].value])) }, () => "Rates saved."))),
      oh("h4", {}, "Out in the world now"), act, x.row(btn("Clear all", () => { if (confirm("Remove every active discovery?")) run("discovery_clear"); })),
      oh("h4", {}, "Discovery table"), ents,
      oh("h4", {}, "Add or edit an entry"), x.row(lab("Id", F.id), lab("Name", F.name), lab("Rarity", F.rarity), lab("Kind", F.cat)),
      x.row(lab("Villages", F.loc), lab("Area", F.zone), lab("Window start", F.time), lab("AM/PM", F.ampm), lab("Window hours", F.winH)),
      x.row(lab("Conditions", F.cond), lab("Chance % (blank = rarity)", F.prob), lab("Max alive", F.max), lab("Despawn min", F.dlo), lab("Despawn max", F.dhi)),
      x.row(lab("Reward item", F.item), lab("Count", F.n), lab("XP", F.xp), lab("Ryo", F.ryo), lab("Title", F.title), lab("Enabled", F.on)),
      x.row(btn("💾 Save entry", () => run("discovery_entry_save", { entry: entryFromForm(val(F)) }, () => "Entry saved.")), oh("button", { class: "btn small", type: "button", onclick: () => { fill(null); msg.textContent = "New entry."; } }, "New"),
        btn("Reset table to default", () => { if (confirm("Put back the 37 default discoveries? Your custom entries are removed.")) run("discovery_entries_reset"); })),
      oh("h4", {}, "Log (newest first)"), logBox, x.row(btn("Load full log", () => run("discovery_log", { n: 150 }, (j) => (j.log || []).length + " log lines."))));
    fill(null);
    if (on) run("discovery_view", {}, () => ""); else state.textContent = "Server not reachable here.";
  });
}

/* ================================================================ boot */
function css() { const d = D(); if (!d || !d.head || d.getElementById("d147Css")) return; const l = d.createElement("link"); l.id = "d147Css"; l.rel = "stylesheet"; l.href = new URL("discovery147.css?v=up147", import.meta.url).href; d.head.append(l); }
let rafOn = false, t0 = 0, lastPlay = false;
function tick(ts) {
  try {
    const t = (ts || 0) / 1000, now = Date.now(), pl = playing();
    if (forcedOff()) { clearWorld(); paintChip(); closeTracker(); }
    else {
      wrapIx(); hookOwner();
      if (pl !== lastPlay) { lastPlay = pl; V.nextFetch = 0; if (!pl) clearWorld(); }
      const S = V.S, due = S && S.nextAt && srvNow() > S.nextAt + 1500;
      if (now >= V.nextFetch || (pl && due && now - V.lastFetch > 4000)) { V.nextFetch = now + (pl ? 15000 : 60000); refresh().catch(err); }
      if (pl) { syncWorld(t); syncSky(); } else syncSky();
      if (now - chipT > 500) { chipT = now; paintChip(); if (V.trk && V.trk.__paint && now - (V.trkT || 0) > 5000) { V.trkT = now; redraw(); } }
    }
  } catch (e) { err(e); }
  W.requestAnimationFrame ? W.requestAnimationFrame(tick) : setTimeout(() => tick(performance.now()), 100);
}
let mo = null;
export function boot() {
  if (W.__d147Booted) return; W.__d147Booted = true; css(); hookStatus(); hookOwner(); wrapIx();
  const d = D(); if (d && typeof MutationObserver === "function") { mo = new MutationObserver(() => { try { if (visible() && !d.getElementById("btnDisc147")) menuButton(); } catch (e) {} }); const mm = d.getElementById("mainMenu"); mo.observe(mm || d.body, { childList: true, subtree: true }); }
  if (d) d.addEventListener("keydown", (e) => { if (e.key === "Escape" && V.trk) { closeTracker(); e.stopPropagation(); } }, true);
  if (!rafOn) { rafOn = true; tick(0); }
}
export const API = { VER, V, SRV, stats, refresh, refreshMe, openTracker, closeTracker, collect, visible, applyGrant, readSave, take, takeStatus, ixHook, nearest, wrapIx, hookOwner, entryFromForm };
W.SLDisc147 = API;
if (!globalThis.__slDisc147NoBoot && W.document) { try { boot(); } catch (e) { console.warn("discovery147 boot", e); } }
