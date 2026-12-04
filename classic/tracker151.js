/* ============================================================
   up151 · Ninja Tracker (Map panel tab)
   A "Ninja Tracker" tab in the World Map: every boss and every enemy
   ninja (static spawn points with respawn state + live loaded enemies),
   with level, area, distance + compass direction and a danger colour
   against the player's level. Track sets the game's own waypoint
   (profile.ow.wp / wpId "t151_<key>") and shows an on-screen arrow.
   The Wandering Sage always has a row (guide, blue) so he can be found.

   Off       window.__slTracker151 = false or localStorage slTracker151 = "0"
             (the Map draws exactly as before).
   Hook      game.js drawMap end: window.SL151map(menuCtx, container, el, data)
   Pins      adds NO __SL2pins wrapper (the sage/boss pin chain is untouched).
   Save      only profile.ow.wp / wpId, saved through window.__SL2saveProfile.
   ============================================================ */
const W = typeof window !== "undefined" ? window : globalThis;
export const VER = "up151";
const hyp = Math.hypot, PI = Math.PI;
const now = () => (W.performance && W.performance.now ? W.performance.now() : Date.now());

/* ---------- kill switch ---------- */
export function on() {
  if (W.__slTracker151 === false) return false;
  try { return !(W.localStorage && W.localStorage.getItem("slTracker151") === "0"); } catch (e) { return true; }
}

/* ---------- constants ---------- */
export const WP_PREFIX = "t151_";
export const KUROGANE_LV = 10;                 // the bounty "Wanted: Kurogane" opens at Lv 8; the fight plays like Lv 10
export const SAGE = { name: "The Wandering Sage", at: [-1652.2, -3051.4], color: "#4fc3ff",
  hint: "On top of the Forgotten Summit mesa (Frostcrown Range). Climb the spiral stair from the south side." };
export const RIN = { ringuardian: { name: "Guardian of the Ring Gate", lv: 14 }, rinecho: { name: "Echo of Rin Tensho", lv: 30 } };
/* Danger vs the player's level, d = enemy Lv - player Lv
   ninja: d <= -3 green (easy) · -2..+2 yellow (fair) · d >= +3 red (dangerous)
   boss:  d <= -6 green        · -5..-1 yellow        · d >=  0 red  (bosses hit far above their level) */
export const DANGER = { ninja: { easy: -3, red: 3 }, boss: { easy: -6, red: 0 } };
export function danger(lv, pl, boss) {
  const T = boss ? DANGER.boss : DANGER.ninja, d = (lv | 0) - (pl | 0);
  return d <= T.easy ? "green" : d >= T.red ? "red" : "yellow";
}
const DIRS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
export function compass(dx, dz) { const a = Math.atan2(dx, -dz); return DIRS[((Math.round(a / (PI / 4)) % 8) + 8) % 8]; }   // north = -z

/* ---------- game access ---------- */
const SLg = () => (W.SL && W.SL.game) || null;
const SLp = () => (W.SL && W.SL.profile) || null;
let D = null;                                 // game data handed over by the drawMap hook {Yw,ah,ep,kt,Bb,Re,ju}
export function setData(d) { if (d && typeof d === "object") D = d; }
function area(x, z) { try { if (D && typeof D.ah === "function") return D.ah(x, z) || "Wildlands"; } catch (e) {} return "Wildlands"; }
const plLevel = (p) => Math.max(1, Number((p || {}).level) || 1);

const EXCLUDE = (e) => !e || e.dead || e.isDummy || e.noBrain || e.ckBody || e.sbBeast || e.tourney || e.examDuel || e.ex2 || e.isDuel ||
  e.slStoryTag || e.sm2 || e.bw || e.bwFoe || (e.team && e.team !== "enemy") || !e.pos;
const isBossE = (e) => !!(e.isBoss || e.ckBoss || e.rinBoss || e.celGuardian || e.eqBoss || e.bountyId || e.isQuestBoss || e.b107boss || e.b100 || e.lgB107);
let uid = 0;
const idOf = (e) => e.__t151 || (e.__t151 = ++uid);

/* ---------- the list ---------- */
// row: { key, name, lv, boss, kind, at:[x,z], area, status, alive, live (enemy|null), guide }
export function rows() {
  const g = SLg(), prof = SLp(), out = [], used = new Set(), en = (g && g.enemies) || [], rs = (g && g.respawns) || [];
  const pl = plLevel(prof);
  const cand = []; for (const e of en) if (e && !EXCLUDE(e)) cand.push(e);   // one pass over the enemies per rebuild
  const liveBy = (f) => { for (let i = 0; i < cand.length; i++) { const e = cand[i]; if (!used.has(e) && f(e)) { used.add(e); return e; } } return null; };
  const add = (r, e) => { if (e) { r.live = e; r.at = [e.pos.x, e.pos.z]; r.alive = true; r.status = "Alive"; if (e.level && !r.fixLv) r.lv = e.level | 0; } r.area = area(r.at[0], r.at[1]); out.push(r); };
  const resp = (k, slot) => { for (const c of rs) if (c && c.kind === k && (slot === undefined || c.slot === slot)) return c; return null; };
  // the Wandering Sage: always listed, so he can always be found
  { const q = prof && prof.sageq, c = q ? q.c | 0 : 0, off = W.__slSageQuest === false || (() => { try { return W.localStorage.getItem("slSageQuest") === "0"; } catch (e) { return false; } })();
    out.push({ key: "sage", name: SAGE.name, lv: 0, boss: false, kind: "guide", guide: true, at: SAGE.at.slice(), area: area(SAGE.at[0], SAGE.at[1]) || "Frostcrown Range",
      status: off ? "Quest switched off" : c >= 6 ? "Path of the Sage complete" : c === 0 ? "Waiting for you: speak to him" : c === 5 ? "Quest 6: return to him" : "Quest " + (c + 1) + " of 6", alive: true, live: null, hint: SAGE.hint }); }
  if (D) {
    // Kurogane, the arena boss
    if (D.Re && D.Re.arena) { const e = liveBy((x) => x.isBoss && !x.rinBoss && !x.ckBoss && !x.celGuardian && !x.eqBoss && !x.bountyId && !x.adminSpawn && !x.b107boss && !x.b100 && !x.lgB107 && !x.isQuestBoss && !x.lgEv && !x.sq), c = e ? null : resp("boss");
      add({ key: "kurogane", name: "Kurogane", lv: KUROGANE_LV, fixLv: 1, boss: true, kind: "boss", at: D.Re.arena.slice(), alive: false, live: null, status: c ? "Respawning in " + Math.ceil(c.t) + "s" : "At the arena" }, e); }
    // the Rin temple bosses (summoned at the altar)
    if (D.kt && D.kt.altar) for (const k of ["ringuardian", "rinecho"]) { const e = liveBy((x) => x.rinBoss && x.rinKind === k);
      add({ key: "rin_" + k, name: RIN[k].name, lv: RIN[k].lv, fixLv: 1, boss: true, kind: "boss", at: [D.kt.altar[0], D.kt.altar[1] + 7], alive: false, live: null, status: "Summoned at the Rin altar" }, e); }
    // named bounty targets (spawn while their bounty is active)
    if (Array.isArray(D.ju)) for (const b of D.ju) { if (!b || b.kind !== "named" || b.soon || !b.at) continue; const e = liveBy((x) => x.bountyId === b.id);
      add({ key: "bty_" + b.id, name: b.target || b.name, lv: b.level | 0, boss: true, kind: "bounty", at: b.at.slice(), alive: false, live: null, status: "Wanted: take the bounty" }, e); }
    // veiled sentinels around the Rin temple
    if (Array.isArray(D.Bb)) D.Bb.forEach((p, i) => { const e = liveBy((x) => x.veiled && x.veilSlot === i);
      add({ key: "veil" + i, name: "Veiled Sentinel", lv: 6, boss: false, kind: "veiled", at: p.slice(), alive: false, live: null, status: "Veiled (Rising)" }, e); });
    // rogue camp slots
    if (Array.isArray(D.Yw)) D.Yw.forEach((s, i) => { const e = liveBy((x) => x.slot === i && !x.adminSpawn && !x.isBoss), c = e ? null : resp("rogue", i);
      add({ key: "rogue" + i, name: "Rogue Ninja", lv: s.lv | 0, boss: false, kind: "rogue", at: s.at.slice(), alive: false, live: null, status: c ? "Respawning in " + Math.ceil(c.t) + "s" : "Not spawned" }, e); });
  }
  // clan bosses (boss107) and the Azure Sovereign (boss100)
  try { const R = W.SLBestiary || (W.SL && W.SL.b107), A = W.SLClanBosses || (W.SL && W.SL.clanBosses);
    if (R && R.bosses) for (const b of R.bosses()) { const Bd = A && A.BOSSES && A.BOSSES[b.id], e = liveBy((x) => x.b107boss === b.id);
      add({ key: "b107_" + b.id, name: b.name, lv: Math.max(Bd ? Bd.lvlMin | 0 : 1, pl + 2), boss: true, kind: "boss", at: b.site.slice(), alive: false, live: null,
        status: prof && prof.clan === b.clan ? (b.siteName || "Sealed site") : "Clan trial (" + b.clan + " only)" }, e); } } catch (e) {}
  try { const A = W.SLAzureSovereign || (W.SL && W.SL.azureSovereign);
    if (A && A.CFG) { let p = A.CFG.site; try { const c = W.__SL2cctx && W.__SL2cctx(); if (c && c.rel) p = c.rel("rimuru", p[0], p[1]) || p; } catch (x) {}
      const e = liveBy((x) => x.b100);
      add({ key: "b100", name: A.CFG.name || "The Azure Sovereign", lv: Math.max(25, pl + 2), boss: true, kind: "boss", at: [p[0], p[1]], alive: false, live: null,
        status: prof && prof.clan === "rimuru" ? "Seven Pools Grotto" : "Clan trial (rimuru only)" }, e); } } catch (e) {}
  // every other live enemy that is loaded right now (roaming ninja, event bosses, quest guardians...)
  for (let i = 0; i < cand.length; i++) { const e = cand[i]; if (used.has(e)) continue;
    let T = null; try { const A = W.SLClanBosses; T = e.b107type && A && A.TYPES ? A.TYPES[e.b107type] : null; } catch (x) {}
    if (T && (T.summon || (T.beast && !T.legendary))) continue;     // wild beasts and summons are not ninja
    const boss = isBossE(e) || !!(T && T.legendary);
    let name = e.name || "Rogue Ninja"; if (e.rinKind && RIN[e.rinKind]) name = RIN[e.rinKind].name; else if (e.veiled) name = "Veiled Sentinel";
    add({ key: "live" + idOf(e), name, lv: e.level | 0 || 1, boss, kind: boss ? "boss" : "ninja", at: [0, 0], alive: false, live: null, status: "" }, e); used.add(e); }
  return out;
}

/* decorate with distance / direction / danger for the player */
export function decorate(list) {
  const g = SLg(), p = g && g.player && g.player.pos, pl = plLevel(SLp());
  for (const r of list) {
    const dx = p ? r.at[0] - p.x : 0, dz = p ? r.at[1] - p.z : 0;
    r.dist = p ? Math.round(hyp(dx, dz)) : null; r.dir = p ? compass(dx, dz) : "";
    r.danger = r.guide ? "guide" : danger(r.lv, pl, r.boss);
  }
  return list;
}
export function filtered(list, f, sort) {
  const a = list.filter((r) => r.guide || f === "all" || (f === "bosses" ? r.boss : !r.boss));
  a.sort((x, y) => (x.guide !== y.guide ? (x.guide ? -1 : 1) : sort === "level" ? (y.lv - x.lv) || ((x.dist || 0) - (y.dist || 0)) : ((x.dist || 0) - (y.dist || 0)) || (y.lv - x.lv)));
  return a;
}

/* ---------- tracking (the game's own waypoint) ---------- */
export const T = { key: null, name: "", live: null, prev: null, wasLive: false, raf: 0, lastFollow: 0, lastPick: -1e9, dm: -1, el: null, ang: 1e9, txt: "", msg: "" };
const save = () => { try { W.__SL2saveProfile && W.__SL2saveProfile(); } catch (e) {} };
const ours = (ow) => !!(ow && ow.wpId && String(ow.wpId).indexOf(WP_PREFIX) === 0);
export function track(r) {
  const prof = SLp(); if (!prof || !r) return false;
  const ow = prof.ow || (prof.ow = { v: 1 });
  if (!ours(ow) && ow.wp) T.prev = { wp: ow.wp.slice ? ow.wp.slice() : ow.wp, wpId: ow.wpId || null }; else if (!ours(ow)) T.prev = null;
  ow.wp = [Math.round(r.at[0]), Math.round(r.at[1])]; ow.wpId = WP_PREFIX + r.key;
  T.key = r.key; T.name = r.name; T.live = r.live || null; T.wasLive = !!r.live; T.at = r.at.slice(); T.guide = !!r.guide; T.msg = "";
  save(); arrowOn(); return true;
}
export function clear(why) {
  const prof = SLp(), ow = prof && prof.ow;
  if (ow && ours(ow)) { if (T.prev) { ow.wp = T.prev.wp; ow.wpId = T.prev.wpId; } else { ow.wp = null; ow.wpId = null; } save(); }
  T.key = null; T.live = null; T.prev = null; T.msg = why || ""; arrowOff(); return true;
}
/* one tracking step: follow a live target, auto-clear on death, stop if the player replaced the waypoint */
export function step(t) {
  if (!T.key) return;
  const prof = SLp(), ow = prof && prof.ow;
  if (!on()) { clear(); return; }
  if (!ow || ow.wpId !== WP_PREFIX + T.key) { T.key = null; T.live = null; T.prev = null; arrowOff(); return; }   // the player set another waypoint: let go, touch nothing
  const g = SLg(), en = (g && g.enemies) || [];
  if (T.live && (T.live.dead || T.live.hp <= 0 || en.indexOf(T.live) < 0)) { clear(T.name + " defeated: tracking cleared"); return; }
  if (!T.live && !T.guide && T.key.indexOf("live") !== 0 && t - T.lastPick > 500) { T.lastPick = t;   // a static spawn that came alive: pick it up (2 Hz, never per frame)
    try { const r = rows().find((x) => x.key === T.key); if (r && r.live) { T.live = r.live; T.wasLive = true; } } catch (e) {}
  }
  if (T.live) { T.at[0] = T.live.pos.x; T.at[1] = T.live.pos.z;
    if (t - T.lastFollow > 250) { T.lastFollow = t; const x = Math.round(T.at[0]), z = Math.round(T.at[1]); if (!ow.wp || ow.wp[0] !== x || ow.wp[1] !== z) { ow.wp[0] = x; ow.wp[1] = z; } } }
  const p = g && g.player && g.player.pos; if (!p) return;
  const dx = T.at[0] - p.x, dz = T.at[1] - p.z, d = hyp(dx, dz);
  if (!T.live && d < 8) { clear("Arrived: " + T.name); return; }
  arrowDraw(Math.atan2(dx, -dz) + ((g.cam && typeof g.cam.yaw === "number") ? g.cam.yaw : 0), d);
}

/* after a reload: a saved tracker waypoint picks its arrow back up (or is dropped if the target is gone) */
export function resume() {
  if (T.key || !on()) return false; const prof = SLp(), ow = prof && prof.ow; if (!ours(ow)) return false;
  const k = String(ow.wpId).slice(WP_PREFIX.length);
  let r = null; try { r = decorate(rows()).find((x) => x.key === k); } catch (e) {}
  if (!r && k.indexOf("live") === 0) { ow.wp = null; ow.wpId = null; save(); return false; }   // a live-only target from an old session: nothing to follow
  if (!r) { if (!ow.wp) return false; r = { key: k, name: "Tracked target", at: ow.wp.slice ? ow.wp.slice() : [0, 0], live: null, guide: false }; }   // map data not handed over yet: point at the saved spot
  T.key = r.key; T.name = r.name; T.live = r.live || null; T.wasLive = !!r.live; T.at = (ow.wp && ow.wp.slice ? ow.wp.slice() : r.at.slice()); T.guide = !!r.guide; T.prev = null; arrowOn(); return true;
}
/* ---------- on-screen arrow (DOM, updated only when it changes) ---------- */
function arrowOn() {
  if (typeof document === "undefined") return;
  if (!T.el) { const el = document.createElement("div"); el.id = "t151Arrow"; el.className = "t151Arrow";
    el.innerHTML = '<div class="t151ArrowHead">\u27a4</div><div class="t151ArrowTxt"></div>'; T.el = el; T.head = el.firstChild; T.tx = el.lastChild; }
  if (!T.el.isConnected && document.body) document.body.appendChild(T.el);
  T.el.style.display = ""; T.ang = 1e9; T.txt = ""; T.dm = -1; T.lastPick = -1e9;
  if (!T.raf) { const loop = (t) => { T.raf = 0; try { step(t); } catch (e) {} if (T.key) T.raf = raf(loop); }; T.raf = raf(loop); }
}
function arrowOff() { if (T.el) T.el.style.display = "none"; }
function arrowDraw(a, d) {
  if (!T.el) return;
  const deg = Math.round(a * 180 / PI);
  if (deg !== T.ang) { T.ang = deg; T.head.style.transform = "rotate(" + (deg - 90) + "deg)"; }   // the glyph points east at 0
  const m = Math.round(d);
  if (m !== T.dm || T.txt !== T.name) { T.dm = m; T.txt = T.name; T.tx.textContent = T.name + " \u00b7 " + m + "m"; }   // a new string only when the metre count changes
}
const raf = (f) => { try { if (typeof W.requestAnimationFrame === "function") return W.requestAnimationFrame(f); } catch (e) {} return setTimeout(() => f(now()), 33); };

/* ---------- the tab UI ---------- */
const UI = { filter: "all", sort: "distance", timer: 0, refreshes: 0 };
function css() {
  if (typeof document === "undefined" || document.getElementById("t151css")) return;
  try { const l = document.createElement("link"); l.id = "t151css"; l.rel = "stylesheet"; l.href = new URL("tracker151.css?v=up151", import.meta.url).href; document.head.appendChild(l); } catch (e) {}
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
export function render(box) {
  const list = filtered(decorate(rows()), UI.filter, UI.sort);
  const prof = SLp(), pl = plLevel(prof), ow = prof && prof.ow;
  const sec = (title, a) => a.length ? '<div class="t151Sec">' + title + " \u00b7 " + a.length + "</div>" + a.map(row).join("") : "";
  const row = (r) => '<div class="t151Row t151-' + r.danger + (T.key === r.key ? " t151On" : "") + '" data-k="' + esc(r.key) + '">' +
    '<span class="t151Dot"></span><span class="t151Name">' + esc(r.name) + (r.guide ? ' <em>guide</em>' : r.boss ? ' <em>boss</em>' : "") + "</span>" +
    '<span class="t151Lv">' + (r.guide ? "" : "Lv " + r.lv) + "</span>" +
    '<span class="t151Area">' + esc(r.area) + "</span>" +
    '<span class="t151Dist">' + (r.dist == null ? "" : r.dist + "m " + r.dir) + "</span>" +
    '<span class="t151St">' + esc(r.status) + "</span>" +
    '<button class="t151Btn" data-t="' + esc(r.key) + '">' + (T.key === r.key ? "Tracking" : "Track") + "</button>" +
    (r.hint ? '<span class="t151Hint">' + esc(r.hint) + "</span>" : "") + "</div>";
  const guide = list.filter((r) => r.guide), boss = list.filter((r) => !r.guide && r.boss), nin = list.filter((r) => !r.guide && !r.boss);
  const chip = (k, l) => '<button class="t151Chip' + (UI.filter === k ? " on" : "") + '" data-f="' + k + '">' + l + "</button>";
  const sb = (k, l) => '<button class="t151Chip' + (UI.sort === k ? " on" : "") + '" data-s="' + k + '">' + l + "</button>";
  box.innerHTML = '<div class="t151Bar">' + chip("all", "All") + chip("bosses", "Bosses") + chip("ninjas", "Ninjas") + '<span class="t151Gap"></span>' + sb("distance", "Nearest") + sb("level", "Level") + "</div>" +
    '<div class="t151Info">You are Lv ' + pl + '. <b class="g">green</b> easy · <b class="y">yellow</b> fair · <b class="r">red</b> dangerous' +
    (T.key ? ' · tracking <b>' + esc(T.name) + '</b> <button class="t151Btn t151Clr" data-c="1">Clear</button>' : ow && ow.wp && !ours(ow) ? " · your own waypoint is kept until you press Track" : "") + "</div>" +
    (T.msg ? '<div class="t151Msg">' + esc(T.msg) + "</div>" : "") +
    sec("Guide", guide) + sec("Bosses", boss) + sec("Enemy ninja", nin) + (boss.length + nin.length ? "" : '<div class="t151Info">Nobody here.</div>');
  box.__t151list = list; UI.refreshes++;
  return list;
}
export function mount(menu, t, data) {
  setData(data); css();
  if (typeof document === "undefined" || !t || !t.firstChild) return null;
  const kids = Array.from(t.children);
  const bar = document.createElement("div"); bar.className = "t151Tabs";
  bar.innerHTML = '<button class="t151Tab on" data-v="map">World Map</button><button class="t151Tab" data-v="trk">Ninja Tracker</button>';
  const box = document.createElement("div"); box.className = "t151Box"; box.id = "t151Box"; box.style.display = "none";
  t.insertBefore(bar, t.firstChild); t.appendChild(box);
  const show = (v) => { UI.open = v; for (const b of bar.children) b.classList.toggle("on", b.dataset.v === v); for (const k of kids) k.style.display = v === "map" ? "" : "none"; box.style.display = v === "trk" ? "" : "none";
    clearInterval(UI.timer); UI.timer = 0;
    if (v === "trk") { render(box); UI.timer = setInterval(() => { if (!box.isConnected || box.style.display === "none") { clearInterval(UI.timer); UI.timer = 0; return; } render(box); }, 500); } };
  bar.addEventListener("click", (ev) => { const b = ev.target.closest && ev.target.closest("[data-v]"); if (b) show(b.dataset.v); });
  box.addEventListener("click", (ev) => { const el = ev.target.closest ? ev.target.closest("button") : null; if (!el) return;
    if (el.dataset.f) UI.filter = el.dataset.f; else if (el.dataset.s) UI.sort = el.dataset.s; else if (el.dataset.c) clear("Tracking cleared");
    else if (el.dataset.t) { if (T.key === el.dataset.t) clear("Tracking cleared"); else { const r = (box.__t151list || []).find((x) => x.key === el.dataset.t); if (r) track(r); } }
    render(box); });
  if (UI.open === "trk") show("trk");
  return { bar, box, show };
}
export function hook(menu, t, el, data) { if (!on()) return null; resume(); try { return mount(menu, t, data); } catch (e) { if (!UI.err++) console.warn("tracker151", e); return null; } }
UI.err = 0;
{ let n = 0; const tryResume = () => { if (!on() || T.key) return; if (SLp() && SLg()) { try { resume(); } catch (e) {} return; } if (++n < 60) setTimeout(tryResume, 2000); }; if (typeof document !== "undefined") setTimeout(tryResume, 1500); }
W.SL151map = (m, t, el, data) => hook(m, t, el, data);
W.SLTracker151 = { VER, on, rows: () => decorate(rows()), track: (k) => { const r = decorate(rows()).find((x) => x.key === k); return r ? track(r) : false; }, clear: () => clear(), resume, state: () => ({ key: T.key, name: T.name }) };
export const __test = { T, UI, get D() { return D; }, reset() { clear(); T.prev = null; T.msg = ""; D = null; UI.filter = "all"; UI.sort = "distance"; UI.refreshes = 0; } };
