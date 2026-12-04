/* up148 Legendary Techniques (client).
   The server (srv198, /api/legend148/*) owns discovery, training runs, scoring, evolutions, mastery and titles. This file
   only shows what the server says: the Legends panel (main menu + HUD chip), the training minigames, the skippable
   acquisition cinematic, casting of a learned tier (G key / touch button), clue triggers from real play, clue sharing,
   and an owner card (owner panel > Server). Every display name comes from legend148_cfg.js.
   It also carries the up148 hooks game.js calls (all on globalThis, all fail-safe):
     SL148known(profile, list)  9a: a NEW character (marked by SL148new) knows Substitution only; the rest of the old
                                starter kit unlocks with level. Old saves (no profile.l148.starter) are never filtered.
     SL148new(profile)          9a: marks a brand-new profile when the server reports legendStarter.
     SL148gate(profile, id)     9b: while legendElock is on, a regular Ninjutsu of an element the player lacks is not
                                unlocked (clan, eye and beast techniques are never blocked; nothing already owned is lost).
     SL148el(ctx, profile, kit) 9c: replaces the in-game element roll on load with a one-time creation-style element screen.
     SL148cc(profile, kit)      9c: the element roll as the last step of character creation (when the creator gave none).
   Against a server without /api/legend148 (or legendLive off and no owner token) the legend features stay hidden, and
   when the server never reported legendElroll the element hooks return false (the old behaviour stays).
   Switches: window.__slLegend148 = false or localStorage.slLegend148 = "0" turns it off on this device.
   Save: profile.l148 = { v:1, starter?:1, eq?:tierId, told?:{} } (additive; old saves untouched). */
import * as K from "./legend148_core.js?v=up148";
import * as C from "./legend148_cfg.js?v=up148";

const W = typeof window !== "undefined" ? window : globalThis;
const D = () => W.document || null;
export const VER = "up148.1";

/* ---------------- small helpers */
const lsGet = (k) => { try { return W.localStorage ? W.localStorage.getItem(k) : null; } catch (e) { return null; } };
const ssGet = (k) => { try { return W.sessionStorage ? W.sessionStorage.getItem(k) : null; } catch (e) { return null; } };
const ssSet = (k, v) => { try { W.sessionStorage && (v == null ? W.sessionStorage.removeItem(k) : W.sessionStorage.setItem(k, v)); } catch (e) {} };
const jget = (k) => { try { return JSON.parse(lsGet(k) || "null"); } catch (e) { return null; } };
const rid = () => { const a = new Uint8Array(12); try { (W.crypto || globalThis.crypto).getRandomValues(a); } catch (e) { for (let i = 0; i < 12; i++) a[i] = Math.random() * 256 | 0; } return Array.from(a, (x) => x.toString(16).padStart(2, "0")).join(""); };
const SS_TOK = "sl_l148_tok";
export const stats = { errors: 0, lastErr: "", calls: 0, casts: 0 };
const err = (e) => { stats.errors++; stats.lastErr = String((e && e.message) || e); };
export function forcedOff() { const f = W.__slLegend148; if (f === false || f === 0 || f === "0") return true; return lsGet("slLegend148") === "0"; }
const ctx = () => { try { return typeof W.__SL2cctx === "function" ? W.__SL2cctx() : null; } catch (e) { return null; } };
const game = () => (W.SL && W.SL.game) || null;
const profile = () => { try { return (W.SL && W.SL.profile) || null; } catch (e) { return null; } };
const playing = () => { try { return !!(W.SL && W.SL.playing && !W.SL.menuOpen); } catch (e) { return false; } };
const isTouch = () => { try { return !!(W.SL && W.SL.isTouch); } catch (e) { return false; } };
function toast(text, kind) { try { const c = ctx(); if (c && c.bus && c.bus.emit) { c.bus.emit("toast", { text, kind: kind || "info" }); return; } if (W.SL && W.SL.hud && W.SL.hud.toast) W.SL.hud.toast(text); } catch (e) {} }
function sfx(n) { try { const c = ctx(); c && c.sfx && c.sfx[n] && c.sfx[n](); } catch (e) {} }
function saveProfile() { try { if (W.SL && W.SL.saveNow) W.SL.saveNow(false); else if (W.__SL2saveProfile) W.__SL2saveProfile(); } catch (e) { err(e); } }
export const nameOf = (id) => C.NAMES[id] || C.UI.unknown;

/* ---------------- server state */
// SRV: what /api/status said (rides through window.__slStoryStatus). seen=false means no up148 server answered yet.
export const SRV = { seen: false, live: false, elock: false, starter: false, elroll: false, rev: -1 };
// V: the /api/legend148 answers. ok = a legend148 payload came back.
export const V = { ok: false, live: false, owner: false, me: null, rumor: -1, skew: 0, nextFetch: 0, busy: false, panel: null, run: null, told: new Set(), seenGrants: new Set() };
export function visible() { return !forcedOff() && V.ok && (V.live || V.owner); }
export function takeStatus(st) {
  if (!st || typeof st !== "object" || !("legendElroll" in st || "legendLive" in st)) return false;
  const was = SRV.live; SRV.seen = true; SRV.live = st.legendLive === true; SRV.elock = st.legendElock === true; SRV.starter = st.legendStarter === true; SRV.elroll = st.legendElroll === true;
  if (was !== SRV.live) V.nextFetch = 0;
  return true;
}
function hookStatus() {
  const s = W.__slStoryStatus; if (typeof s === "function" && s.__l148) return;
  const f = function (st) { try { takeStatus(st); } catch (e) { err(e); } if (typeof s === "function") return s.apply(this, arguments); };
  if (typeof s === "function") for (const k of Object.keys(s)) if (/^__/.test(k)) f[k] = s[k];
  f.__l148 = 1; W.__slStoryStatus = f;
}
function base() { const b = W.SL_SERVER; return typeof b === "string" && /^https?:\/\//.test(b) ? b.replace(/\/+$/, "") : ""; }
async function call(method, path, body, timeout) {
  const f = W.fetch || globalThis.fetch; if (typeof f !== "function" || !base()) return { s: 0, j: { error: "No connection to the game server" } };
  const ac = typeof AbortController === "function" ? new AbortController() : null, to = ac ? setTimeout(() => ac.abort(), timeout || 9000) : 0;
  const tok = ssGet(SS_TOK), qs = tok ? "?token=" + encodeURIComponent(tok) : ""; stats.calls++;
  try {
    const r = await f.call(W, base() + path + qs, { method, headers: method === "POST" ? { "content-type": "application/json" } : undefined, body: method === "POST" ? JSON.stringify(body || {}) : undefined, signal: ac ? ac.signal : undefined, cache: "no-store" });
    let j = null; try { j = await r.json(); } catch (e) {} return { s: r.status, j: j || {} };
  } catch (e) { return { s: 0, j: { error: "No connection to the game server" } }; } finally { to && clearTimeout(to); }
}
async function statusOnce() { if (SRV.seen || !base()) return; const r = await call("GET", "/api/status", null, 6000); if (r.s === 200) takeStatus(r.j); }
function credsNow() {
  const c = jget("shinobi_cloud_v1"); if (c && typeof c.code === "string" && typeof c.dev === "string") { const d = jget("sl_eco_w"); return { cc: c.code, dev: c.dev, ...(d && d.wid ? { wid: d.wid } : {}) }; }
  const d = jget("sl_eco_w"); return d && d.wid && d.wsec ? { wid: d.wid, wsec: d.wsec } : null;
}
async function creds() { let c = credsNow(); if (!c && W.SLEco && W.SLEco.refresh) { try { await W.SLEco.refresh(false); } catch (e) {} c = credsNow(); } return c; }
// a legend148 answer: anything else (404 from an older server, HTML, no connection) hides the feature
export function take(j, s) {
  if (s !== 200 || !j || j.ok !== true || typeof j.v !== "string" || !/^l148\./.test(j.v)) { if (s !== 0 && s !== 429) V.ok = false; return false; }
  V.ok = true; V.live = j.live === true; V.owner = j.owner === true; if (typeof j.now === "number") V.skew = j.now - Date.now();
  if (typeof j.rumor === "number") V.rumor = j.rumor;
  if ("elroll" in j) { SRV.seen = true; SRV.elroll = j.elroll === true; SRV.elock = j.elock === true; SRV.starter = j.starter === true; }
  if (j.me) { V.me = j.me; mirror(j.me); }
  return true;
}
// player stats, mapped from the real profile (see REPORT.md: requirement -> stat map)
export function statsOf(p) {
  p = p || {}; const a = p.attrs || {};
  return K.L148_stats({ level: p.level, chk: a.chk, agi: a.agi, str: a.str, vit: a.vit, missions: p.missions && Array.isArray(p.missions.done) ? p.missions.done.length : 0, kills: p.kills, bossKills: p.bossKills });
}
const pend = new Map(); // action key -> tx id, reused on a retry so one action is one server transaction
export async function act(a, extra, key) {
  const c = await creds(); if (!c) { toast("Link your cloud save or wallet to keep your legendary training.", "warn"); return { s: 0, j: { error: "No save link" } }; }
  const k = key || a + ":" + rid(), tx = pend.get(k) || rid(); pend.set(k, tx);
  const r = await call("POST", "/api/legend148/" + a, { ...c, ...(extra || {}), tx, st: statsOf(profile()) });
  if (r.s !== 0) pend.delete(k);
  if (r.s === 200) take(r.j, 200);
  return r;
}
export async function refresh() {
  if (V.busy || forcedOff()) return null; V.busy = true;
  try {
    const c = credsNow();
    const r = c ? await call("POST", "/api/legend148/state", { ...c, tx: "state0000", st: statsOf(profile()) }) : await call("GET", "/api/legend148/state");
    take(r.j, r.s); return r;
  } catch (e) { err(e); return null; } finally { V.busy = false; }
}

/* ---------------- save mirror (titles, equipped tier) and grant notifications */
export function readSave(p) { const m = p && p.l148; return m && typeof m === "object" ? m : null; }
function mirror(me) {
  const p = profile(); let dirty = false;
  if (p && Array.isArray(me.titles)) { p.titlesOwned = Array.isArray(p.titlesOwned) ? p.titlesOwned : []; for (const t of me.titles) if (!p.titlesOwned.includes(t)) { p.titlesOwned.push(t); dirty = true; } }
  if (p) { const m = p.l148 && typeof p.l148 === "object" ? p.l148 : null, eq = m && m.eq; if (eq && K.L148_TIER_OF(eq) > tierOf(K.L148_TECH_OF(eq))) { m.eq = null; dirty = true; } }
  for (const g of me.grants || []) { if (V.seenGrants.has(g.g)) continue; V.seenGrants.add(g.g); const p2 = profile(), told = p2 && p2.l148 && p2.l148.told; if (told && told[g.g]) continue; announce(g); if (p2) { p2.l148 = p2.l148 || { v: 1 }; p2.l148.told = p2.l148.told || {}; p2.l148.told[g.g] = 1; const ks = Object.keys(p2.l148.told); if (ks.length > 60) delete p2.l148.told[ks[0]]; dirty = true; } }
  if (dirty) saveProfile();
}
const tierOf = (t) => (V.me && V.me.tr && V.me.tr[t] && V.me.tr[t].tier) | 0;
function announce(g) {
  if (!playing() && !V.panel) return;
  if (g.k === "found") { toast(C.MYSTERY[(K.L148_hash(g.g) >>> 0) % C.MYSTERY.length] + " (Legends)", "loot"); sfx("levelup"); }
  else if (g.k === "tech") cinematic(g);
  else if (g.k === "title") toast("🏅 New title: " + g.title, "good");
}

/* ---------------- 9a / 9b / 9c hooks */
const GP = { fire: "fireball", wind: "windblade", water: "el_water_1", earth: "el_earth_1", lightning: "el_lightning_1", yin: "el_yin_1" };
const ELS = Object.keys(GP);
const elsOf = (n) => (n && Array.isArray(n.elements) ? n.elements.filter(Boolean) : []);
export function known(n, list) {
  if (!Array.isArray(list) || !n || n.godmode || forcedOff()) return list; const m = n.l148; if (!m || m.starter !== 1) return list;
  const lv = +n.level || 1, lock = new Set(), own = new Set([...(n.unlocked || []), ...(n.customJutsu || []).map((x) => x && x.id)]);
  let sig = null; try { const c = ctx(); sig = c && c.CLANS && c.CLANS[n.clan] && c.CLANS[n.clan].signature; } catch (e) {}
  for (const [id, at] of K.L148_STARTER.unlock) {
    if (lv >= at) continue;
    if (id === "element") for (const x of Object.values(GP)) lock.add(x); else if (id === "signature") { if (sig) lock.add(sig); } else lock.add(id);
  }
  return list.filter((id) => !lock.has(id) || own.has(id));
}
export function markNew(a) {
  if (!a || typeof a !== "object" || forcedOff() || !SRV.starter) return false;
  a.l148 = Object.assign({}, a.l148 || {}, { v: 1, starter: 1 });
  const n = Array.isArray(a.jutsuSlots) ? a.jutsuSlots.length : 10; a.jutsuSlots = [K.L148_STARTER.keep, ...Array(Math.max(0, n - 1)).fill(null)];
  return true;
}
let gateTold = 0;
export function gate(n, id) {
  if (forcedOff() || !SRV.elock || !n || n.godmode) return true;
  let t = null, c = null; try { c = ctx(); t = c && c.JUTSU && c.JUTSU[id]; } catch (e) {}
  if (!t || t.type !== "Ninjutsu" || t.custom || t.grant) return true;
  if ((n.unlocked || []).includes(id) || (n.elFree || []).includes(id) || (n.l148 && Array.isArray(n.l148.free) && n.l148.free.includes(id))) return true;
  try { for (const cl of Object.values((c && c.CLANS) || {})) if (cl && (cl.signature === id || cl.ult === id || (Array.isArray(cl.techs) && cl.techs.includes(id)))) return true; } catch (e) {}
  const nat = String(t.nature || "").toLowerCase(), el = ELS.includes(t.element) ? t.element : ELS.find((x) => nat.includes(x));
  if (!el || elsOf(n).includes(el)) return true;
  if (Date.now() - gateTold > 8000) { gateTold = Date.now(); toast("✦ That technique belongs to another chakra nature. Off-element techniques are found, not taught.", "warn"); }
  return false;
}
// one creation-style element screen (also the last step of character creation)
let elBox = null, elTries = 0;
function elScreen(title, sub, onRoll, onLater) {
  const d = D(); if (!d || !d.body) return false; if (elBox) return true;
  const box = d.createElement("div"); box.className = "l148El"; box.setAttribute("role", "dialog");
  box.innerHTML = '<div class="l148ElCard"><div class="l148ElOrb"></div><h2></h2><p></p><button type="button" class="btn primary l148ElGo">🌀 Reveal my chakra nature</button><button type="button" class="btn small l148ElLater">Later</button></div>';
  box.querySelector("h2").textContent = title; box.querySelector("p").textContent = sub;
  const close = () => { box.remove(); if (elBox === box) elBox = null; };
  box.querySelector(".l148ElGo").addEventListener("click", () => { close(); onRoll(); });
  box.querySelector(".l148ElLater").addEventListener("click", () => { close(); onLater && onLater(); });
  d.body.append(box); elBox = box; return true;
}
// 9c on load: true = the game's own load roll is skipped
export function elHook(cx, p, kit) {
  if (forcedOff() || !p || p.godmode || elsOf(p).length) return false;
  if (!SRV.seen) { if (elTries++ < 12 && kit && kit.retry) { setTimeout(() => kit.retry(), 1100); return true; } return false; }
  if (!SRV.elroll) return false;
  return elScreen("Your chakra nature", "Every shinobi starts with a chakra nature. This is part of creating your character, it only happens once.", () => {
    try { kit.roll(() => { if (!elsOf(p).length) setTimeout(() => elHook(cx, p, kit), 600); }); } catch (e) { err(e); }
  }, () => { setTimeout(() => elHook(cx, p, kit), 90000); });
}
// 9c in creation: true = the creator waits for done()
export function ccHook(H, kit) {
  if (forcedOff() || !SRV.elroll || !H || elsOf(H).length) return false;
  let fin = false; const done = () => { if (fin) return; fin = true; try { kit.done(); } catch (e) { err(e); } };
  return elScreen("Last step: your chakra nature", "Spin for your element now. It is part of your character and never happens again in game.", () => {
    try { kit.roll(() => done()); } catch (e) { err(e); done(); }
  }, done);
}

/* ---------------- casting a learned tier (G key / touch button). The server owns ownership and mastery. */
const castCd = {};
let useBuf = {}, useT = 0;
export function equipped() { const p = profile(), m = readSave(p), eq = m && m.eq; if (eq && K.L148_TIER_OF(eq) <= tierOf(K.L148_TECH_OF(eq))) return eq; for (const t of K.L148_TECHS) { const n = tierOf(t); if (n) return K.L148_TIERS[t][n - 1]; } return null; }
export function equip(id) { const p = profile(); if (!p || !id || K.L148_TIER_OF(id) > tierOf(K.L148_TECH_OF(id))) return false; p.l148 = p.l148 || { v: 1 }; p.l148.eq = id; saveProfile(); return true; }
export function cast(id) {
  id = id || equipped(); const g = game(), pl = g && g.player, cx = ctx(); if (!id || !pl || !cx || pl.dead) return false;
  const d = K.L148_DEFS[id], t = K.L148_TECH_OF(id), m = (V.me && V.me.tr[t] && V.me.tr[t].m[id]) || 0, now = performance.now();
  if ((castCd[id] || 0) > now) { toast(nameOf(id) + " is recharging", "warn"); return false; }
  if ((+pl.chakra || 0) < d.cost) { toast("Not enough chakra", "warn"); return false; }
  pl.chakra -= d.cost; castCd[id] = now + d.cooldown * 1000; stats.casts++;
  const chk = (profile() && profile().attrs && profile().attrs.chk) || 0, sputter = Math.random() < K.L148_instab(id, m);
  const dmg = Math.round(K.L148_power(id, m, chk) * (sputter ? 0.55 : 1)), yaw = +pl.yaw || +(pl.mesh && pl.mesh.rotation && pl.mesh.rotation.y) || 0;
  const dir = { x: Math.sin(yaw), z: Math.cos(yaw) }, at = { x: pl.pos.x + dir.x * d.range * 0.6, y: pl.pos.y, z: pl.pos.z + dir.z * d.range * 0.6 };
  let landed = 0; const hit = (o) => { try { const r = cx.applyHit(g, o, { dmg, from: pl, knock: d.knock, stun: d.stun, dir, kind: "jutsu", jutsu: id }); if (r !== "dead" && r !== "evade") landed++; } catch (e) { err(e); } };
  try {
    if (d.radius > 0) cx.aoe(g, at, d.radius, pl.team || "player", (o) => hit(o));
    else cx.aoe(g, at, Math.max(1.6, d.range * 0.55), pl.team || "player", (o) => hit(o));
  } catch (e) { err(e); }
  fx(g, cx, id, pl.pos, at, d); sfx(t === "blade" ? "zap" : "whoosh");
  if (sputter) toast("The technique sputtered. Mastery steadies it.", "warn");
  if (landed) { useBuf[id] = (useBuf[id] || 0) + 1; }
  try { cx.bus && cx.bus.emit && cx.bus.emit("l148cast", { id, at, landed }); } catch (e) {}
  return true;
}
const fxList = [];
function fx(g, cx, id, from, at, d) {
  try {
    const T = cx.T3, scene = g.scene || (g.renderer && g.renderer.scene); if (!T || !scene || !T.Mesh || !T.MeshBasicMaterial) return;
    const Geo = T.SphereGeometry || T.IcosahedronGeometry; if (!Geo) return; const tier = K.L148_TIER_OF(id);
    const mat = new T.MeshBasicMaterial({ color: d.color, transparent: true, opacity: 0.85, depthWrite: false, ...(T.AdditiveBlending ? { blending: T.AdditiveBlending } : {}) });
    const mesh = new T.Mesh(new Geo(0.35 + tier * 0.25, 14, 10), mat); mesh.position.set(from.x, from.y + 1.1, from.z); scene.add(mesh);
    fxList.push({ mesh, scene, t0: performance.now(), life: 650 + tier * 150, from: { x: from.x, y: from.y + 1.1, z: from.z }, to: { x: at.x, y: at.y + 1.1, z: at.z }, grow: d.radius > 0 ? d.radius / 2 : 1 });
  } catch (e) { err(e); }
}
function fxTick() {
  const now = performance.now();
  for (let i = fxList.length - 1; i >= 0; i--) {
    const f = fxList[i], k = Math.min(1, (now - f.t0) / f.life);
    try { f.mesh.position.set(f.from.x + (f.to.x - f.from.x) * k, f.from.y, f.from.z + (f.to.z - f.from.z) * k); const s = 1 + k * f.grow; f.mesh.scale.set(s, s, s); f.mesh.rotation.y += 0.4; f.mesh.material.opacity = 0.85 * (1 - k * k); } catch (e) {}
    if (k >= 1) { try { f.scene.remove(f.mesh); f.mesh.geometry.dispose(); f.mesh.material.dispose(); } catch (e) {} fxList.splice(i, 1); }
  }
}
async function flushUse() {
  const ids = Object.keys(useBuf); if (!ids.length) return; const b = useBuf; useBuf = {};
  for (const id of ids) { const r = await act("use", { id, n: Math.min(K.L148_SRV ? 20 : 20, b[id]) }); const j = r.j || {}; if (r.s === 200 && j.mGain > 0 && V.panel) paintPanel(); }
}

/* ---------------- clue triggers from real play (the server caps them per day and decides every clue) */
const watch = { kills: -1, boss: -1, missions: -1, lvl: -1, walk: 0, last: 0 };
async function clue(tech, route) {
  const r = await act("clue", { tech, route }); const j = r.j || {};
  if (r.s === 200 && j.gain > 0 && !j.found) { toast(C.MYSTERY[Math.max(0, j.mystery | 0) % C.MYSTERY.length], "loot"); sfx("pickup"); }
}
function watchPlay(dt) {
  const p = profile(); if (!p || !visible()) return; const s = statsOf(p);
  if (watch.kills < 0) { watch.kills = s.kills; watch.boss = s.bossKills; watch.missions = s.missions; watch.lvl = s.level; return; }
  const pick = () => K.L148_TECHS[(K.L148_hash(rid()) >>> 0) % 2];
  const open = (t) => V.me && V.me.disc && V.me.disc[t] && !V.me.disc[t].found;
  if (s.kills >= watch.kills + 25) { watch.kills = s.kills; const t = pick(); if (open(t)) clue(t, "scroll").catch(err); }
  if (s.bossKills > watch.boss) { watch.boss = s.bossKills; const t = pick(); if (open(t)) clue(t, "special").catch(err); }
  if (s.missions > watch.missions) { watch.missions = s.missions; act("mission", {}).catch(err); const t = pick(); if (open(t)) clue(t, "intel").catch(err); }
  if (s.level > watch.lvl) { const was = watch.lvl; watch.lvl = s.level; if (p.l148 && p.l148.starter) for (const [id, at] of K.L148_STARTER.unlock) if (was < at && s.level >= at) toast("📜 A new technique is ready in your Jutsu menu.", "good"); }
  watch.walk += dt; if (watch.walk > 360) { watch.walk = 0; const t = pick(); if (open(t)) clue(t, "wander").catch(err); }
}

/* ---------------- cinematic (skippable) */
export function cinematic(g) {
  const d = D(); if (!d || !d.body) return null; const id = g.id, t = K.L148_TECH_OF(id);
  const box = d.createElement("div"); box.className = "l148Cine l148" + t; box.setAttribute("role", "dialog");
  box.innerHTML = '<div class="l148CineArt"><i></i><i></i><i></i></div><div class="l148CineTxt"><small></small><h1></h1><p></p></div><button type="button" class="btn small l148Skip">Skip ▸</button>';
  box.querySelector("small").textContent = g.evolve ? C.BANNER.evolve : C.RARITY.name;
  box.querySelector("h1").textContent = g.evolve ? nameOf(id) : C.BANNER[t] || nameOf(id);
  box.querySelector("p").textContent = C.DESC[id] || "";
  const close = () => { box.remove(); clearTimeout(tm); d.removeEventListener("keydown", key, true); };
  const key = (e) => { if (e.key === "Escape" || e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); close(); } };
  const tm = setTimeout(close, 5200); box.querySelector(".l148Skip").addEventListener("click", close); d.addEventListener("keydown", key, true);
  d.body.append(box); sfx("levelup"); return box;
}

/* ---------------- training minigame */
const KEYS = { x: ["Space", " ", "x", "X"], l: ["ArrowLeft", "a", "A"], r: ["ArrowRight", "d", "D"], u: ["ArrowUp", "w", "W"], d: ["ArrowDown"], o: ["e", "E"], s: ["s", "S"], b: ["b", "B"] };
const KEY_LABEL = { x: "●", l: "◀", r: "▶", u: "▲", d: "▼", o: "◆", s: "S Strike", b: "B Block" };
export const keyOf = (ev) => Object.keys(KEYS).find((k) => KEYS[k].includes(ev.key) || KEYS[k].includes(ev.code)) || null;
export async function train(tech, sid, opt) {
  if (V.run) return null; const d = D(); if (!d || !d.body) return null;
  const r = await act("start", { tech, stage: sid }); const j = r.j || {};
  if (r.s !== 200 || !j.rid) { if (j.locked && j.req) toast("Not ready yet: " + reqText(j.req), "warn"); else if (j.already) toast("Already passed.", "info"); else toast(j.error || "Could not start", "warn"); return r; }
  const spec = j.spec, targets = j.targets, dur = j.dur, I = C.INSTRUCTORS[tech];
  const box = d.createElement("div"); box.className = "l148Game"; box.setAttribute("role", "dialog");
  box.innerHTML = '<div class="l148GCard"><header><b></b><span class="l148GHow"></span><button type="button" class="btn small l148GQuit">✕</button></header><div class="l148Stage"><div class="l148Core"></div><div class="l148Ring"></div><div class="l148Cue"></div></div><div class="l148Bar"><i></i></div><div class="l148Fb"></div><div class="l148Keys"></div></div>';
  box.querySelector("b").textContent = C.STAGE_NAMES[sid] || sid; box.querySelector(".l148GHow").textContent = C.STAGE_HOW[spec.kind] || "";
  const ring = box.querySelector(".l148Ring"), cue = box.querySelector(".l148Cue"), fb = box.querySelector(".l148Fb"), bar = box.querySelector(".l148Bar i"), keysEl = box.querySelector(".l148Keys");
  const events = [], t0 = performance.now(); let done = false, idx = 0, hits = 0;
  const press = (k) => {
    if (done || !k || !spec.keys.includes(k)) return; const t = Math.round(performance.now() - t0); events.push([t, k]);
    const tg = targets.find((x) => Math.abs(x.t - t) <= spec.win && x.k === k && !x._h); if (tg) { tg._h = 1; hits++; fb.textContent = Math.abs(tg.t - t) < spec.win / 3 ? "Perfect" : "Good"; fb.className = "l148Fb ok"; sfx("pickup"); } else { fb.textContent = "Off"; fb.className = "l148Fb bad"; }
  };
  for (const k of spec.keys) { const b = d.createElement("button"); b.type = "button"; b.className = "btn l148K"; b.textContent = KEY_LABEL[k] || k; b.addEventListener("pointerdown", (e) => { e.preventDefault(); press(k); }); keysEl.append(b); }
  const onKey = (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); quit(); return; } const k = keyOf(e); if (k && spec.keys.includes(k)) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) press(k); } };
  let sx = 0, sy = 0; const st = box.querySelector(".l148Stage");
  st.addEventListener("pointerdown", (e) => { sx = e.clientX; sy = e.clientY; }); st.addEventListener("pointerup", (e) => { const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.hypot(dx, dy) < 24) { if (spec.keys.includes("x")) press("x"); return; } press(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? "l" : "r") : dy < 0 ? "u" : "d"); });
  d.addEventListener("keydown", onKey, true);
  const cleanup = () => { done = true; d.removeEventListener("keydown", onKey, true); box.remove(); V.run = null; };
  const quit = () => { cleanup(); toast("Training stopped. Your finished stages are kept.", "info"); };
  box.querySelector(".l148GQuit").addEventListener("click", quit);
  const frame = () => {
    if (done) return; const t = performance.now() - t0; bar.style.width = Math.min(100, (t / dur) * 100) + "%";
    while (idx < targets.length && targets[idx].t + spec.win < t) idx++;
    const nx = targets[idx]; if (nx) { const lead = nx.t - t, k = Math.max(0, Math.min(1, lead / 900)); ring.style.transform = "scale(" + (1 + k * 2.2) + ")"; ring.style.opacity = lead < 900 ? "1" : "0.25"; cue.textContent = KEY_LABEL[nx.k] || ""; cue.style.opacity = lead < 900 ? "1" : "0.3"; } else { ring.style.opacity = "0"; cue.textContent = ""; }
    if (t >= dur) { finish(); return; } (W.requestAnimationFrame || ((f) => setTimeout(f, 16)))(frame);
  };
  const finish = async () => {
    done = true; d.removeEventListener("keydown", onKey, true); fb.className = "l148Fb"; fb.textContent = "Checking…";
    const ex = { rid: j.rid, events }; if (opt && opt.autopass && V.owner) ex.autopass = true;
    const f = await act("finish", ex, "finish:" + j.rid); const o = f.j || {}; const lines = C.TALK[tech];
    let msg; if (f.s !== 200) msg = o.error || "No connection. Try again."; else if (o.tooFast) msg = "That run ended too fast to count. Try again."; else if (o.expired) msg = "That attempt expired. Start again.";
    else if (o.pass) msg = (o.grants && o.grants.length ? lines.done[0] : lines.pass[(hits | 0) % lines.pass.length]) + " (" + o.score.pct + "%)"; else msg = lines.fail[(o.score ? o.score.miss : 0) % lines.fail.length] + " (" + (o.score ? o.score.pct : 0) + "% of " + o.need + "% needed)";
    fb.textContent = (I ? I.name + ": " : "") + msg; fb.className = "l148Fb " + (o.pass ? "ok" : "bad");
    const close = d.createElement("button"); close.type = "button"; close.className = "btn primary"; close.textContent = o.pass ? "Continue" : "Try again later"; close.addEventListener("click", () => { cleanup(); if (V.panel) paintPanel(); }); keysEl.textContent = ""; keysEl.append(close);
    if (V.panel) paintPanel();
  };
  d.body.append(box); V.run = { box, rid: j.rid }; frame(); return r;
}

/* ---------------- Legends panel */
export function reqText(req) { return (req && req.miss || []).map((m) => (m.k === "mastery" ? nameOf(m.id) + " mastery " + m.have + "/" + m.need + "%" : m.k === "trial" ? (C.STAGE_NAMES[m.id] || "challenge") : (C.STAT_NAMES[m.k] || m.k) + " " + m.have + "/" + m.need)).join(" · ") || "ready"; }
function h(tag, a, ...kids) {
  const el = D().createElement(tag);
  for (const [k, v] of Object.entries(a || {})) { if (v == null || v === false) continue; if (k === "class") el.className = v; else if (k === "text") el.textContent = v; else if (k === "style") el.setAttribute("style", v); else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v); else el.setAttribute(k, v === true ? "" : String(v)); }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : D().createTextNode(String(c)));
  return el;
}
const btn = (t, fn, cls) => h("button", { class: "btn small" + (cls ? " " + cls : ""), type: "button", onclick: fn }, t);
let shareOpen = {};
export function techCard(t, me) {
  const D0 = (me && me.disc && me.disc[t]) || { c: 0, need: K.L148_DISC.need, found: false }, T = me && me.tr && me.tr[t], st = statsOf(profile()), I = C.INSTRUCTORS[t];
  const pips = h("div", { class: "l148Pips" }, ...Array.from({ length: D0.need }, (_, i) => h("i", { class: i < D0.c ? "on" : "" })));
  if (!D0.found) {
    return h("section", { class: "l148Card unknown" }, h("div", { class: "l148Art q" }, "?"), h("div", { class: "l148Body" }, h("h3", {}, C.UI.unknown), h("span", { class: "l148Rar" }, C.RARITY.name), h("p", { class: "muted" }, C.UI.hint), pips,
      h("p", { class: "muted small" }, "Clues come from " + K.L148_ROUTES.map((r) => C.ROUTE_NAMES[r]).join(", ").toLowerCase() + "."),
      D0.c >= 2 ? (shareOpen[t] ? h("p", { class: "l148Code" }, shareOpen[t]) : btn("Share clues with an ally", async () => { const r = await act("share", { tech: t }); const j = r.j || {}; shareOpen[t] = j.code ? "Code " + j.code + " · " + j.n + " clues · 3 allies · 3 days" : j.capped ? "You already shared today." : j.error || "Could not share"; paintPanel(); })) : null));
  }
  const tier = (T && T.tier) | 0, ids = K.L148_TIERS[t], cur = tier ? ids[tier - 1] : ids[0], nx = T ? T.next : 0;
  const stages = K.L148_STAGES[t].map((s, i) => h("li", { class: T && T.st[s.id] ? "done" : i === nx ? "next" : "" }, (T && T.st[s.id] ? "✓ " : i === nx ? "▸ " : "· ") + (C.STAGE_NAMES[s.id] || s.id) + ((T && T.tries[s.id]) ? " (" + T.tries[s.id] + " tries)" : ""),
    i === nx && T && T.acc ? btn("Train", () => train(t, s.id)) : null, i === nx && T && T.acc && V.owner ? btn("Owner: auto-pass", () => train(t, s.id, { autopass: true }), "ghost") : null));
  const tree = h("div", { class: "l148Tree" }, ...ids.map((id, i) => {
    const has = tier > i, m = (T && T.m[id]) || 0, req = i ? K.L148_reqCheck(id, st, me.tr) : null, eq = equipped() === id;
    return h("div", { class: "l148Node" + (has ? " has" : "") + (eq ? " eq" : "") }, h("b", {}, C.ICONS[id] + " " + nameOf(id)), h("small", {}, K.L148_DEFS[id].role),
      has ? h("div", { class: "l148Mast" }, h("i", { style: "width:" + Math.min(100, m) + "%" }), h("span", {}, Math.floor(m) + "% mastery" + (T.perks[id] && T.perks[id].length ? " · " + T.perks[id].map((k) => K.L148_PERKS.find((p) => p.k === k).d).join(", ") : ""))) : null,
      has ? (eq ? h("span", { class: "pill" }, "Equipped (G)") : btn("Equip", () => { equip(id); paintPanel(); })) : null,
      !has && i === tier && i > 0 ? h("div", {}, h("small", { class: "muted" }, "Needs: " + reqText(req)),
        !(T.trial[id]) ? btn("Evolution challenge", () => train(t, id)) : null, btn("Evolve", async () => { const r = await act("evolve", { tech: t }); const j = r.j || {}; if (!j.evolved) toast(j.req ? "Not ready: " + reqText(j.req) : j.error || "Not ready", "warn"); paintPanel(); }, "primary")) : null);
  }));
  const talk = async () => { const r = await act("talk", { tech: t }); const j = r.j || {}; const L = C.TALK[t]; const lines = j.back ? L.back : L.first; V.say = { t, lines: j.req && !j.req.ok && !j.acc ? [...lines, ...L.deny, "(" + reqText(j.req) + ")"] : lines }; paintPanel(); };
  const accept = async () => { const r = await act("accept", { tech: t }); const j = r.j || {}; if (!j.acc) toast(j.error || "Not yet: " + reqText(j.req), "warn"); paintPanel(); };
  return h("section", { class: "l148Card l148" + t }, h("div", { class: "l148Art " + t }, h("i"), h("i")),
    h("div", { class: "l148Body" }, h("h3", {}, C.ICONS[cur] + " " + nameOf(cur)), h("span", { class: "l148Rar" }, C.RARITY.name), h("p", { class: "muted" }, C.DESC[cur]),
      h("p", { class: "small" }, "Found through: " + (Object.keys(D0.src || {}).map((k) => C.ROUTE_NAMES[k] || (k === "share" ? "an ally's clues" : k)).join(", ") || "clues")),
      h("div", { class: "l148Inst" }, h("b", {}, I.name), h("small", {}, I.role + " · " + I.place), h("small", { class: "muted" }, I.look),
        V.say && V.say.t === t ? h("blockquote", {}, ...V.say.lines.map((l) => h("p", {}, l)), btn("Skip", () => { V.say = null; paintPanel(); }, "ghost")) : null,
        h("div", { class: "l148Row" }, btn(T && T.met ? "Talk again" : "Talk", talk), T && !T.acc ? btn("Ask to train", accept, "primary") : h("span", { class: "pill" }, "Accepted as a student"))),
      tier < 1 ? h("ol", { class: "l148Stages" }, ...stages) : null,
      tier >= 1 ? h("div", { class: "l148Row" }, btn("Daily mastery exam", () => train(t, "exam_" + t))) : null,
      h("h4", {}, "Evolution tree"), tree));
}
export function paintPanel() {
  const d = D(); if (!d || !V.panel) return; const body = V.panel.querySelector(".l148PBody"); body.textContent = "";
  if (!V.me) { body.append(h("p", { class: "muted" }, V.ok ? "Loading…" : "Legendary techniques are not available right now.")); return; }
  body.append(h("p", { class: "l148Rumor" }, V.rumor >= 0 ? "Rumor of the day: " + C.RUMORS[V.rumor % C.RUMORS.length] : C.UI.hint));
  for (const t of K.L148_TECHS) body.append(techCard(t, V.me));
  const inp = h("input", { class: "adIn", placeholder: "Ally's clue code", maxlength: "12" });
  body.append(h("div", { class: "l148Row" }, inp, btn("Use code", async () => { const r = await act("redeem", { code: inp.value.trim() }); const j = r.j || {}; toast(j.gain > 0 ? "✦ Your ally's notes add " + j.gain + " clues." : j.found ? "You already know that one." : j.error || "Nothing new", j.gain > 0 ? "loot" : "info"); paintPanel(); })));
  if (V.me.titles && V.me.titles.length) body.append(h("p", { class: "small" }, "Titles: " + V.me.titles.join(", ")));
}
export async function openPanel() {
  const d = D(); if (!d || !d.body) return; closePanel();
  const el = h("div", { class: "l148Panel", role: "dialog" }, h("div", { class: "l148PCard" }, h("header", {}, h("h2", {}, C.UI.title), btn("✕", closePanel)), h("div", { class: "l148PBody" })));
  el.addEventListener("click", (e) => { if (e.target === el) closePanel(); }); d.body.append(el); V.panel = el; paintPanel();
  const r = await act("state", {}, "state"); if (r.s === 200) paintPanel(); else if (V.panel) { V.panel.querySelector(".l148PBody").textContent = (r.j && r.j.error) || "Legendary techniques are not available right now."; }
}
export function closePanel() { if (V.panel) { V.panel.remove(); V.panel = null; V.say = null; } }
function menuButton() {
  const d = D(); if (!d || !d.getElementById) return; const old = d.getElementById("btnLeg148"), show = visible();
  if (!show) { if (old) (old.closest(".l148Row0") || old).remove(); return; } if (old) return;
  const mm = d.getElementById("mainMenu"); if (!mm) return; const nav = mm.querySelector && mm.querySelector(".mm3Nav");
  const tap = (e) => { try { e.preventDefault(); e.stopPropagation(); } catch (x) {} openPanel(); };
  if (mm.classList && mm.classList.contains("m3") && nav) {
    const b = d.createElement("button"); b.id = "btnLeg148"; b.className = "mm3B l148Mm"; b.type = "button"; b.setAttribute("aria-label", C.UI.title);
    b.innerHTML = '<i class="mm2I wIc">✦</i><span class="mm3L"></span><small class="mm3Cont"></small>'; b.querySelector(".mm3L").textContent = "LEGENDS"; b.querySelector(".mm3Cont").textContent = C.UI.title; b.addEventListener("click", tap);
    const row = d.createElement("div"); row.className = "mm3CatRow l148Row0"; row.append(b); nav.append(row); return;
  }
  const set = d.getElementById("btnSettings"); if (set && set.parentNode) { const b = d.createElement("button"); b.id = "btnLeg148"; b.className = "btn l148Mm"; b.type = "button"; b.textContent = C.UI.button; b.addEventListener("click", tap); set.parentNode.insertBefore(b, set.nextSibling); }
}
// HUD chip (panel) and touch cast button, only while playing
function hud() {
  const d = D(); if (!d || !d.body) return; let chip = d.getElementById("l148Hud"); const show = visible() && playing();
  if (!show) { if (chip) chip.remove(); return; }
  if (!chip) { chip = h("div", { id: "l148Hud" }, h("button", { type: "button", class: "l148Chip", onclick: openPanel }, C.UI.button), h("button", { type: "button", class: "l148Cast", onpointerdown: (e) => { e.preventDefault(); cast(); } })); d.body.append(chip); }
  const eq = equipped(), c = chip.querySelector(".l148Cast"); c.style.display = eq ? "" : "none"; if (eq) c.textContent = C.ICONS[eq] + (isTouch() ? "" : " G");
}

/* ---------------- owner card (owner panel > Server) */
export const DEPLOY_MSG = "The live server does not know legendary techniques yet. Deploy srv198/worker.js first (see up148/DEPLOY.md).";
export function hookOwner() {
  const L = W.SLStoryLaunch; if (!L || typeof L.ownerCards !== "function") return false; if (L.ownerCards.__l148) return true;
  const o = L.ownerCards; const f = function (x) { const a = o.apply(this, arguments); try { const c = ownerCard(x); return Array.isArray(a) ? [...a, c] : a; } catch (e) { err(e); return a; } };
  for (const k of Object.keys(o)) f[k] = o[k]; f.__l148 = 1; L.ownerCards = f; return true;
}
function ownerCard(x) {
  return x.apiCard("✦ " + C.UI.title, (c, on) => {
    const msg = h("div", { class: "adMsg" }), state = h("p", { class: "muted" }, "Loading…"), log = h("div", { class: "l148OwnLog" });
    const run = async (action, extra) => {
      msg.textContent = "Working…"; const j = await x.apiAdmin(action, extra || {});
      if (j && j.token) ssSet(SS_TOK, j.token);
      if (j && j.ok) { if (j.status) takeStatus(j.status); const L = j.legend; if (L) { state.textContent = (L.live ? "🟢 Legendary techniques are ON for players." : "⚪ OFF for players (you see an owner preview in game).") + " Element lock " + (L.rawElock ? "on" : "off") + " · Substitution-only start " + (L.rawStarter ? "on" : "off") + " · Element roll only in creation " + (L.rawElroll ? "on" : "off") + " (lock and start act only while live) · rev " + L.rev; log.textContent = ""; for (const l of L.log || []) log.append(h("div", {}, new Date(l.t).toLocaleString() + " · " + l.what)); } msg.textContent = "Done."; V.nextFetch = 0; }
      else msg.textContent = j && j.error && /Unknown (admin|legend) action|unknown action/i.test(j.error) ? DEPLOY_MSG : x.apiErr(j || {});
      return j;
    };
    const b = (t, a, e, cls) => h("button", { class: "btn small" + (cls ? " " + cls : ""), type: "button", disabled: on ? null : true, onclick: () => run(a, e) }, t);
    c.append(x.muted("Secret legendary questlines, training, evolutions and mastery. Off for players until you turn it on; while off, you (owner) see it in game and can auto-pass training stages to test."), state,
      x.row(b("Turn on for players", "legend_on", {}, "primary"), b("Turn off", "legend_off"), b("↻ Refresh", "legend_view")), msg,
      x.row(b("Element lock on", "legend_elock", { on: true }), b("Element lock off", "legend_elock", { on: false })),
      x.row(b("Substitution-only start on", "legend_starter", { on: true }), b("off", "legend_starter", { on: false })),
      x.row(b("Element roll only in creation on", "legend_elroll", { on: true }), b("off (old load roll)", "legend_elroll", { on: false })), h("h4", {}, "Log (newest first)"), log);
    if (on) run("legend_view"); else state.textContent = "Server not reachable here.";
  });
}

/* ---------------- boot */
function css() { const d = D(); if (!d || !d.head || d.getElementById("l148Css")) return; const l = d.createElement("link"); l.id = "l148Css"; l.rel = "stylesheet"; l.href = new URL("legend148.css?v=up148", import.meta.url).href; d.head.append(l); }
let rafOn = false, lastT = 0, lastPlay = false, hudT = 0;
function tick(ts) {
  try {
    const now = Date.now(), t = (ts || 0) / 1000, dt = lastT ? Math.min(1, t - lastT) : 0, pl = playing(); lastT = t;
    if (forcedOff()) { closePanel(); hud(); }
    else {
      hookOwner();
      if (pl !== lastPlay) { lastPlay = pl; V.nextFetch = 0; }
      if (now >= V.nextFetch) { V.nextFetch = now + (pl ? 45000 : 120000); refresh().catch(err); }
      if (pl) { watchPlay(dt); if (now - useT > 20000) { useT = now; flushUse().catch(err); } }
      fxTick(); if (now - hudT > 400) { hudT = now; hud(); menuButton(); }
    }
  } catch (e) { err(e); }
  W.requestAnimationFrame ? W.requestAnimationFrame(tick) : setTimeout(() => tick(performance.now()), 100);
}
export function boot() {
  if (W.__l148Booted) return; W.__l148Booted = true; css(); hookStatus(); hookOwner(); setTimeout(() => statusOnce().catch(err), 1500);
  const d = D();
  if (d) d.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && V.panel && !V.run) { closePanel(); e.stopPropagation(); return; }
    if ((e.key === "g" || e.key === "G") && !e.repeat && playing() && !V.run && visible() && !(e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName))) { if (cast()) e.preventDefault(); }
  }, true);
  if (!rafOn) { rafOn = true; tick(0); }
}
// the game.js hooks (see the header). Each one is fail-safe: an error returns the game's own behaviour.
globalThis.SL148known = (n, list) => { try { return known(n, list); } catch (e) { err(e); return list; } };
globalThis.SL148new = (a) => { try { return markNew(a); } catch (e) { err(e); return false; } };
globalThis.SL148gate = (n, id) => { try { return gate(n, id); } catch (e) { err(e); return true; } };
globalThis.SL148el = (cx, p, kit) => { try { return elHook(cx, p, kit); } catch (e) { err(e); return false; } };
globalThis.SL148cc = (H, kit) => { try { return ccHook(H, kit); } catch (e) { err(e); return false; } };
export const API = { VER, V, SRV, stats, refresh, act, take, takeStatus, statsOf, known, markNew, gate, elHook, ccHook, cast, equip, equipped, train, cinematic, openPanel, closePanel, reqText, keyOf, hookOwner, nameOf };
W.SLLegend148 = API;
if (!globalThis.__slLegend148NoBoot && W.document) { try { boot(); } catch (e) { console.warn("legend148 boot", e); } }
