/* ============================================================
   Shinobi Legacy: Remastered - THE SHINOBI LEGACY SYSTEM (up106)
   Reputation & World Recognition, Legendary Titles & Achievements, the Hall of Legends,
   Dynamic World Events and the Nemesis system, with a Legacy Profile and an 8-tab Legacy UI.

   Files    legacy_data.js   every content definition (titles, achievements, factions, events, beasts,
                             nemesis personalities, storylines, Hall categories, caps). Shared with the server.
            legacy_core.js   all the rules as pure functions. Shared with the server (the worker embeds both).
            legacy.js        this file: boot, migration, the game hooks, server traffic, adapters.
            legacy_world.js  the 3D side: the Hall of Legends building and statues, event spawns and markers,
                             legendary beasts, invasion commanders, nemesis encounters.
            legacy_ui.js     the Legacy window (8 tabs), the event tracker, title reveals, inspect, NPC lines.
   Hooks    (one-line asserted edits, see up106/edits.json)
            game.js   window.__SL2ach = the achievement list; __SLlgKill(e) in onEnemyKilled; __SLlgix(pl) in the
                      interact chain; __SLlgDlg(npc, extra) around openDialog; __SLlgShop() / __SLlgShopList(bu) in
                      the shop; __SLlgStat(r, n) in the stat chain; __SLlgTile(mk) in the Shinobi Menu.
            mpx.js    __SLlgS(body) adds lgs:1 to /mp/sync; remote tags show the server-validated title (e.lt) and
                      __SLlgTag(remote, e, ctx) draws its rarity badge.
            slnet.js  {t:"lg"} socket pushes go to __SLlgPush(m).
   Adapters (optional; the parallel systems register them, titles show "coming soon" without them)
            SL.legacy.adapters.weapons = () => ({ sword, reaper, dagger, best, bestName })     up104 Weapon Mastery (live: read from SLWM + profile.wm)
            SL.legacy.adapters.partner = () => ({ name, stage, maxed })                        up105 Living Weapons (live: read from SLPT + profile.pt)
            SL.legacy.adapters.skills  = () => ({ spent })                                     up103 Skill Tree (live in m120: read from profile.skills.spent)
            SL.b107 / SLBestiary (up107): commander(), legendary(), nemesis(), spawn() for event bosses, escorts, raiders
            (also read when present: SL.weaponMastery.legacy(), SL.livingWeapon.legacy(), SLSkills.legacy())
   Save     profile.lg (additive, v1). Existing achievements (profile.ach), titles (profile.titlesOwned,
            profile.title) and the Legend panel titles are read, never changed.
   World    Shinobi world only: everything is idle in the Soul Society (bw) and inside buildings.
   Off      window.__slLegacy = false or localStorage slLegacy = "0".
   ============================================================ */
import * as D from "./legacy_data.js";
import * as C from "./legacy_core.js";
import * as UI from "./legacy_ui.js";
import * as WD from "./legacy_world.js?v=up176f";

const W = typeof window !== "undefined" ? window : globalThis;
export const VER = "up106";
const wall = () => Date.now();

export const S = {
  booted: false, attached: false, prof: null, sig: "", rec: null, world: null, hall: null, lastHello: 0, helloBusy: false,
  acts: [], actAt: 0, worldAt: 0, worldRev: 0, pushRev: 0, unlockAt: 0, regionAt: 0, err: 0, online: false,
  hab: { jutsu: 0, melee: 0, ranged: 0, dodge: 0, clones: 0 }, evRep: {}, evRepAt: 0, lastStats: null, stats: { acts: 0, hellos: 0, pushes: 0, reports: 0 },
};

/* ------------------------------------------------------------------ small access helpers */
export function on() { try { if (W.__slLegacy === false) return false; if (W.localStorage && W.localStorage.getItem("slLegacy") === "0") return false; } catch (e) {} return true; }
export const game = () => (W.SL && W.SL.game) || null;
export const profile = () => (W.SL && W.SL.profile) || null;
export const ctx = () => { try { return typeof W.__SL2cctx === "function" ? W.__SL2cctx() : null; } catch (e) { return null; } };
export function bus() { const c = ctx(); return (c && c.bus) || (W.SL && W.SL.bus) || null; }
export function toast(text, kind) { try { const b = bus(); b && b.emit && b.emit("toast", { text, kind: kind || "info" }); } catch (e) {} }
/* the Soul Society (Bleach) world, an interior, a cutscene: nothing of this system runs or shows */
export function blocked() {
  try {
    const SL = W.SL || {}; if (!SL.playing) return "menu";
    if ((SL.bw && SL.bw.active) || (W.document && W.document.body && W.document.body.classList.contains("bwOn"))) return "bleach";
    if (SL.inside && SL.inside.active) return "inside";
  } catch (e) {}
  return "";
}
export function mp() { const g = game(); const m = g && g.mp; return m && typeof m.op === "function" && m.id ? m : null; }
export function adapters() {
  const A = Object.assign({}, (W.SL && W.SL.legacy && W.SL.legacy.adapters) || {});
  try { if (!A.weapons && W.SL && W.SL.weaponMastery && typeof W.SL.weaponMastery.legacy === "function") A.weapons = () => W.SL.weaponMastery.legacy(); } catch (e) {}
  try { if (!A.partner && W.SL && W.SL.livingWeapon && typeof W.SL.livingWeapon.legacy === "function") A.partner = () => W.SL.livingWeapon.legacy(); } catch (e) {}
  try { if (!A.skills && W.SLSkills && typeof W.SLSkills.legacy === "function") A.skills = () => W.SLSkills.legacy(); } catch (e) {}
  /* the live up104 Weapon Mastery (window.SLWM) and up105 Living Weapon Partners (window.SLPT) have no legacy() call:
     read their saves (profile.wm, profile.pt) through their own rules. Mastery ranks map to our 0..5 scale
     (Master = 4, Grandmaster = 5). The partner is maxed at Perfect Bond AND Perfect Resonance (stage 4) in its weapon. */
  try {
    const WM = W.SLWM; if (!A.weapons && WM && WM.CORE && typeof WM.CORE.level === "function" && WM.DATA) A.weapons = () => {
      const p = profile(), cats = (p && p.wm && p.wm.cats) || {}; const R = WM.DATA.RANKS || [], CA = WM.DATA.CATS || [];
      const rk = (c) => { try { return cats[c] ? WM.CORE.level(cats[c]).rank | 0 : 0; } catch (e) { return 0; } };
      const sc = (r) => (r >= 8 ? 5 : r >= 7 ? 4 : r >= 5 ? 3 : r >= 3 ? 2 : r >= 1 ? 1 : 0);
      let bi = null, br = -1; for (const c of CA) { const r = rk(c.id); if (r > br) { br = r; bi = c; } }
      return { sword: Math.max(sc(rk("katana")), sc(rk("great"))), reaper: Math.max(sc(rk("scythe")), sc(rk("spear"))), dagger: sc(rk("dagger")), best: sc(Math.max(0, br)), bestName: bi && br > 0 ? (R[br] || "") + " " + bi.name : "" };
    };
  } catch (e) {}
  try {
    const PT = W.SLPT; if (!A.partner && PT && PT.DATA && PT.DATA.PARTNERS) A.partner = () => {
      const p = profile(), st = p && p.pt; if (!st || !st.owned || !st.active || !st.owned[st.active]) return null;
      const def = PT.DATA.PARTNERS.find((x) => x.id === st.active); if (!def) return null; const O = st.owned[st.active];
      const bond = typeof PT.DATA.bondRank === "function" ? PT.DATA.bondRank(O.bond) : 0, bMax = (PT.DATA.BOND_RANKS || []).length - 1;
      let stage = 0; try { const WM = W.SLWM, C = p.wm && p.wm.cats && p.wm.cats[def.cat]; if (WM && WM.CORE && WM.CORE.stageUnlocked && C) stage = WM.CORE.stageUnlocked(C) | 0; } catch (e) {}
      return { name: def.name, stage, maxed: bond >= bMax && bMax > 0 && stage >= 4 };
    };
  } catch (e) {}
  /* the live up103 Skill Tree (m120) has no legacy() call: its spent skill points sit in profile.skills.spent */
  try { if (!A.skills && W.SLSkills && typeof W.SLSkills.earned === "function") A.skills = () => { const p = profile(); const sp = p && p.skills && +p.skills.spent; return isFinite(sp) ? { spent: Math.max(0, Math.floor(sp)) } : null; }; } catch (e) {}
  /* up107 bestiary: commanders, the Elder Rimefang and nemesis bases (legacy_world.b107()) */
  try { const B = (W.SL && W.SL.b107) || W.SLBestiary; if (B && !A.bestiary) A.bestiary = () => B; } catch (e) {}
  return A;
}
/* the Legend panel's titles (phase5): ROOT.chars[<slot>].a5.titles */
export function phase5Titles(prof) {
  try {
    const raw = W.localStorage && W.localStorage.getItem("sl2_phase1_v1"); if (!raw) return {};
    const R = JSON.parse(raw), chars = (R && R.chars) || {}; const key = prof && (prof.created || prof.name);
    for (const [k, ch] of Object.entries(chars)) if (ch && ch.a5 && ch.a5.titles && (k === String(key) || k === String(prof.name) || Object.keys(chars).length === 1)) return ch.a5.titles;
  } catch (e) {}
  return {};
}
export function lg() { const p = profile(); return p && p.lg ? p.lg : null; }
export function facts() { const p = profile(); return C.factsFor(p, p && p.lg, S.rec, adapters()); }
export function villageAt(x, z) { for (const [id, V] of Object.entries(D.VILLAGES)) if (Math.hypot(x - V.c[0], z - V.c[1]) < V.r) return id; return null; }
export function homeVillage() { const p = profile(); return (p && D.VILLAGES[p.village] && p.village) || "leaf"; }
export function nearVillage() { const g = game(), pl = g && g.player; if (!pl) return homeVillage(); return villageAt(pl.pos.x, pl.pos.z) || null; }

/* ------------------------------------------------------------------ migration + client unlocks */
export function migrateNow() {
  const p = profile(); if (!p) return null;
  const r = C.migrate(p, W.__SL2ach || [], phase5Titles(p), wall());
  if (r.first) { S.firstRun = true; try { UI.firstRun(r); } catch (e) {} }
  return r;
}
export function checkUnlocks(silent) {
  const p = profile(); if (!p || !p.lg) return null;
  const f = facts(); f.__srvOk = !!S.rec;
  /* server-validated titles: copy whatever the server says is earned */
  if (S.rec && Array.isArray(S.rec.vt)) for (const k of S.rec.vt) if (C.TITLE_BY_ID[k] && !p.lg.titles[k]) { p.lg.titles[k] = { at: wall(), src: "server" }; C.tlAdd(p.lg, wall(), "Earned the title " + C.TITLE_BY_ID[k].name + ".", "title"); revealTitle(C.TITLE_BY_ID[k], silent); }
  const u = C.unlocks(p.lg, f, wall());
  for (const t of u.titles) revealTitle(t, silent);
  for (const a of u.ach) { if (!silent) toast("🏆 Legacy achievement: " + a.name, "loot"); }
  if (u.titles.length) S.needHello = true;
  return u;
}
function revealTitle(t, silent) { if (silent) return; try { UI.reveal(t); } catch (e) { toast("New title: " + t.name, "loot"); } }

/* ------------------------------------------------------------------ server traffic */
async function op(o, quiet) {
  const m = mp(); if (!m) return null;
  try { const r = await m.op("/mp/legacy", o, 1); if (r && r.error) { if (!quiet) toast(r.error, "warn"); return null; } return r; } catch (e) { return null; }
}
export async function hello(force) {
  const p = profile(); if (!p || !p.lg || S.helloBusy) return null; const now = wall();
  if (!force && now - S.lastHello < 5 * 60e3 && !S.needHello) return null;
  S.helloBusy = true; S.lastHello = now; S.needHello = false;
  try {
    const f = facts(); const A = adapters(); let wm = null, pt = null;
    try { wm = A.weapons ? A.weapons() : null; } catch (e) {} try { pt = A.partner ? A.partner() : null; } catch (e) {}
    const earlier = Object.keys(p.lg.titles).filter((k) => k.startsWith("e:")).map((k) => k.slice(2));
    const claims = Object.keys(p.lg.titles).filter((k) => C.TITLE_BY_ID[k] && !C.TITLE_BY_ID[k].srv);
    const r = await op({ op: "hello", mig: { earlier, ach: W.__SL2ach ? W.__SL2ach.filter((a) => p.ach && p.ach[a.id]).length : 0, achN: W.__SL2ach ? W.__SL2ach.length : 0 },
      f: { kills: f.kills, bossKills: f.bossKills, villages: f.villages, regions: f.regions, sage: f.sage, sageQuest: f.sageQuest, wmSword: f.wmSword, wmReaper: f.wmReaper, wmDagger: f.wmDagger, resonanceMax: f.resonanceMax, hasW: !!(f.__has && f.__has.weapons), hasP: !!(f.__has && f.__has.partner), wm: wm ? wm.best | 0 : 0, wmName: wm ? wm.bestName || "" : "", res: pt ? pt.stage | 0 : 0, pn: pt ? pt.name || "" : "" },
      claims, eq: p.lg.eq || "" }, true);
    S.stats.hellos++;
    if (r && r.rec) { setRec(r.rec); if (r.w) setWorld(r.w); S.online = true; checkUnlocks(false); claimInbox(); }
    return r;
  } finally { S.helloBusy = false; }
}
export function setRec(rec) {
  S.rec = rec; const p = profile(); if (!p || !p.lg) return;
  p.lg.rep = C.repFix(rec.rep); p.lg.srvS = rec.s || {}; p.lg.priv = { ...D.PRIVACY_DEFAULT, ...(rec.priv || {}) };
  /* server timeline entries the client hasn't seen */
  for (const e of rec.tl || []) C.tlAdd(p.lg, e.t, e.x, e.k);
  if (rec.lt && rec.lt.k && p.lg.titles[rec.lt.k] && p.lg.eq !== rec.lt.k && !p.lg.eqPending) p.lg.eq = rec.lt.k;
  p.lg.nem = (rec.nem || []).slice(0, 13);
  try { UI.refresh(); } catch (e) {}
}
export function setWorld(w) { if (!w) return; S.world = w; S.worldAt = wall(); S.worldRev = w.rev || 0; try { WD.worldChanged(w); UI.worldChanged(w); } catch (e) { if (!S.err++) console.warn("legacy", e); } }
export async function refreshWorld() { const m = mp(); if (!m) return null; const r = await op({ op: "world", id: m.id }, true); if (r && r.w) setWorld(r.w); return r; }
export async function claimInbox() {
  if (!S.rec || !S.rec.inbox || !S.rec.inbox.length) return;
  const ids = S.rec.inbox.map((x) => x.id); const r = await op({ op: "claim", ids }, true); if (!r || !r.got) return;
  const p = profile(); const c = ctx();
  for (const x of r.got) {
    try { if (x.ryo) { p.ryo = (p.ryo || 0) + (x.ryo | 0); c && c.bus && c.bus.emit("ryo", { amount: x.ryo }); } } catch (e) {}
    try { if (x.xp && c && c.addXp) c.addXp(p, x.xp | 0); else if (x.xp && W.SL && W.SL.game && W.SL.game.addXp) W.SL.game.addXp(x.xp | 0); } catch (e) {}
    try { for (const [it, n] of x.items || []) { p.inventory = p.inventory || {}; p.inventory[it] = (p.inventory[it] || 0) + (n | 0); } } catch (e) {}
    if (x.gear) { p.lg.gear = p.lg.gear || []; if (!p.lg.gear.includes(x.gear)) p.lg.gear.push(x.gear); }
    toast("🏮 " + x.name + ": +" + (x.ryo | 0) + " ryo, +" + (x.xp | 0) + " XP" + (x.gear ? ", " + x.gear : ""), "loot");
  }
  S.rec.inbox = []; try { c && c.bus && c.bus.emit("stats"); W.SL && W.SL.autosave && W.SL.autosave(); } catch (e) {}
}
/* reputation actions: batched, sent every few seconds (the server rate-caps every kind and applies the daily caps) */
export function act(a, o) { if (!on() || blocked() === "bleach") return; S.acts.push({ a, ...(o || {}) }); if (S.acts.length > 40) S.acts.splice(0, S.acts.length - 40); }
async function flushActs() {
  if (!S.acts.length || !mp()) return; const acts = S.acts.splice(0, 20); S.stats.acts += acts.length;
  const r = await op({ op: "act", acts }, true); if (!r) return;
  const p = profile(); if (p && p.lg && r.rep) p.lg.rep = C.repFix(r.rep);
  for (const ch of r.ch || []) {
    if (ch.clue) { toast("🔎 A clue about your nemesis. (" + ch.clue.clues + "/" + D.CLUE.lairAt + ")", "info"); S.needHello = true; }
    else if (ch.tierUp) toast("Your standing rose: " + ch.tierUp, "loot");
  }
  try { UI.refresh(); } catch (e) {}
}
/* world events: contributions for the live event the player is in, sent at most every 2 s */
export function evContribute(evId, o) {
  const R = S.evRep[evId] || (S.evRep[evId] = { k: 0, d: 0, dn: 0, hit: 0, dig: 0, buy: 0, talk: 0 });
  for (const [k, v] of Object.entries(o || {})) R[k] = (R[k] || 0) + (+v || 0);
}
async function flushEv() {
  const ids = Object.keys(S.evRep); if (!ids.length || !mp()) return;
  for (const id of ids) {
    const R = S.evRep[id]; delete S.evRep[id]; S.stats.reports++;
    const r = await op({ op: "rep", ev: id, ...R }, true);
    if (r && r.ev) { try { WD.evUpdate(r.ev); UI.evUpdate(r.ev); } catch (e) {} }
  }
}
export function nem(o) { return op({ op: "nem", ...o }, false); }
export function inspect(o) { return op({ op: "inspect", ...o }, false); }
export function hallData() { return op({ op: "hall" }, true).then((r) => { if (r) S.hall = r; return r; }); }
export async function equip(key) {
  const p = profile(); if (!p || !p.lg) return false;
  if (key && !p.lg.titles[key]) { toast("You haven't earned that title.", "warn"); return false; }
  p.lg.eq = key || null; p.lg.eqPending = true;
  const r = mp() ? await op({ op: "equip", k: key || "" }, false) : { lt: key ? { k: key } : null };
  p.lg.eqPending = false;
  if (!r) { toast("The title is equipped here; other players will see it once the server confirms it.", "info"); }
  else if (S.rec) S.rec.lt = r.lt;
  try { WD.localTitle(true); UI.refresh(); W.SL && W.SL.autosave && W.SL.autosave(); } catch (e) {}
  return true;
}
export async function setPrivacy(pv) { const p = profile(); if (!p || !p.lg) return; p.lg.priv = { ...D.PRIVACY_DEFAULT, ...p.lg.priv, ...pv }; const r = await op({ op: "priv", p: p.lg.priv }, false); if (r && r.priv) p.lg.priv = r.priv; try { UI.refresh(); } catch (e) {} }

/* ------------------------------------------------------------------ socket pushes ({t:"lg"}) */
export function onPush(m) {
  if (!m || !on()) return; S.stats.pushes++; if (m.rev) S.pushRev = m.rev;
  if (m.k === "ann") {
    if (blocked() === "bleach") return;   /* the Soul Society hears nothing of the Shinobi world */
    try { UI.announce(m); } catch (e) { toast(m.text, m.lvl === "major" ? "warn" : "info"); }
    if (m.ev) { try { WD.evUpdate(m.ev); UI.evUpdate(m.ev); } catch (e) {} }
    S.worldAt = 0;
  } else if (m.k === "end") { S.worldAt = 0; }
  else if (m.k === "inbox") { S.needHello = true; S.lastHello = 0; }
  else if (m.k === "season") { try { UI.announce(m); } catch (e) {} }
}

/* ------------------------------------------------------------------ game hooks */
/* onEnemyKilled, before the game's own handling. Never swallows a kill (the game's rewards stay). */
export function killHook(e) {
  if (!on() || !e || blocked()) return false;
  try {
    const p = profile(); if (!p || !p.lg) return false;
    if (e.lgEv) evContribute(e.lgEv, e.lgBoss ? {} : { k: 1 });
    if (e.lgNem) WD.nemKilled(e);
    if (e.isBoss || e.ckBoss || e.elite) act(e.isBoss ? "boss" : "elite", { bk: p.bossKills | 0 });
    if (e.lgHunter) act("hunter_squad");
    contractKill(e);
    if (e.rogue || e.kind === "rogue") { const v = nearVillage(); if (!v) act("rogue_kill"); }
    WD.onKill(e);
  } catch (x) { if (!S.err++) console.warn("legacy kill", x); }
  return false;
}
/* exclusive village contracts (Respected+): one at a time, each once a day; kills near the village count.
   Completion reports a ranked village mission to the server (rate-capped there) and pays the contract's ryo/XP. */
export function takeContract(c, v) {
  const p = profile(); if (!p || !p.lg || !c) return false; const L = p.lg, day = C.dayOf(wall());
  L.ctDone = L.ctDone && L.ctDone.d === day ? L.ctDone : { d: day, ids: [] };
  if (L.ctDone.ids.includes(c.id)) { toast(c.name + ": already done today. Come back tomorrow.", "info"); return false; }
  if (L.ct && L.ct.id !== c.id) toast("You set aside " + L.ct.name + ".", "info");
  L.ct = { id: c.id, vid: v, name: c.name, n: c.n | 0, near: c.near | 0, got: 0, rank: c.rank || "B", ryo: c.ryo | 0, xp: c.xp | 0, t: wall() };
  toast("\ud83d\udcdc " + c.name + ": " + c.desc, "info"); return true;
}
function contractKill(e) {
  const p = profile(), L = p && p.lg, ct = L && L.ct; if (!ct || e.lgEv || e.lgNem) return; const V = D.VILLAGES[ct.vid]; if (!V) return;
  const at = e.pos || (game() && game().player && game().player.pos); if (!at || Math.hypot(at.x - V.c[0], at.z - V.c[1]) > ct.near) return;
  ct.got++; if (ct.got < ct.n) { if (ct.got % 4 === 0) toast(ct.name + ": " + ct.got + " / " + ct.n, "info"); return; }
  L.ct = null; L.ctDone = L.ctDone || { d: C.dayOf(wall()), ids: [] }; L.ctDone.ids.push(ct.id);
  p.ryo = (p.ryo | 0) + ct.ryo; try { const c = ctx(); c && c.addXp && c.addXp(p, ct.xp, "contract"); } catch (x) {}
  act("mission", { vil: ct.vid, rank: ct.rank }); C.tlAdd(L, wall(), "Completed the contract " + ct.name + ".", "rep");
  toast("\ud83d\udcdc " + ct.name + " complete: +" + ct.ryo + " ryo, +" + ct.xp + " XP.", "loot");
}
/* the interact chain: the Hall's displays and statues, event NPCs, merchants, ruins, lairs */
export function ixHook(pl) { if (!on() || blocked() || !pl) return null; try { return WD.interact(pl); } catch (e) { return null; } }
/* openDialog: villagers react to the player's standing; extra buttons for exclusive contracts */
export function dlgHook(npc, extra) {
  if (!on() || blocked() || !npc || !npc.def) return extra;
  try {
    const p = profile(); if (!p || !p.lg) return extra;
    const v = nearVillage() || homeVillage(); const aft = S.world && S.world.aftermath && S.world.aftermath[v];
    const line = C.npcLine(p.lg.rep, v, npc.def.id || npc.def.name, { turn: npc.lineIdx | 0, aftermathUntil: aft, now: wall() });
    const btns = UI.dialogExtras(npc, v, line) || [];
    setTimeout(() => { try { UI.dialogLine(line, v); } catch (e) {} }, 0);
    act("help", { vil: v });
    return (extra || []).concat(btns);
  } catch (e) { return extra; }
}
/* the shop: refused when the village holds you Infamous; otherwise prices follow your standing */
export function shopHook() {
  if (!on() || blocked()) return true;
  try { const p = profile(); const v = nearVillage() || homeVillage(); const r = C.repReaction(p.lg.rep, v, { aftermathUntil: S.world && S.world.aftermath && S.world.aftermath[v], pricePassive: pricePassive() });
    if (r.refuse) { toast("Tetsu folds his arms: \"Not for you. The " + D.VILLAGES[v].short + " remembers what you did.\"", "warn"); return false; }
    S.shopMod = r.priceMod || 0;
  } catch (e) { S.shopMod = 0; }
  return true;
}
function pricePassive() { const p = profile(); const ps = C.passiveOf(p && p.lg); return ps && ps.k === "price" ? ps.v : 0; }
export function shopList(bu) {
  const m = S.shopMod || 0; if (!m || !Array.isArray(bu)) return bu;
  return bu.map((r) => ({ ...r, price: Math.max(1, Math.round(r.price * (1 + m))), lgBase: r.price }));
}
/* the stat chain: the equipped title's passive (only while equipped; cosmetic titles have none) */
export function statHook(r, n) {
  if (!on() || !n || !n.lg || blocked() === "bleach") return;
  const ps = C.passiveOf(n.lg); if (!ps) return;
  try {
    if (ps.k === "maxHp") r.maxHp = Math.round(r.maxHp * (1 + ps.v));
    else if (ps.k === "maxChakra") r.maxChakra = Math.round(r.maxChakra * (1 + ps.v));
    else if (ps.k === "hpRegen") r.hpRegen *= 1 + ps.v;
    else if (ps.k === "chakraRegen") r.chakraRegen *= 1 + ps.v;
    else if (ps.k === "speedPct" && ps.v) r.speed *= 1 + ps.v;
    /* evReward, repGain, clue: applied by the server; price: the shop; nemDmg: nemesis fights */
  } catch (e) {}
}
/* the Shinobi Menu tile (World & Progression, next to Legend) */
/* "Legend" becomes the Legacy entry (one tile, no duplicate). The phase5 Legend panel (the Hidden One trial and its
   prestige bonus) stays one tap away inside the Legacy window, so nothing is lost. Off or in the Soul Society: the
   original Legend tile comes back. */
export function menuTile(mk, legend) {
  S.legendOpen = typeof legend === "function" ? legend : null;
  if (!on() || blocked() === "bleach") return mk("\u2b50", "Legend", legend);
  return mk("\ud83c\udfdb", "Legacy", () => { try { W.SL && W.SL.closeMenu && W.SL.closeMenu(); } catch (e) {} open("overview"); });
}
/* /mp/sync body: this client runs the Legacy system in the Shinobi world */
export function syncHook(s) { if (on() && S.booted && !blocked() && profile() && profile().lg) s.lgs = 1; }
export function open(tab) { if (!on()) return false; if (blocked() === "bleach") { toast("The Legacy of the Shinobi world can't be opened from the Soul Society.", "warn"); return false; } try { UI.open(tab || "overview"); hello(false); return true; } catch (e) { console.warn("legacy ui", e); return false; } }

/* ------------------------------------------------------------------ bus listeners */
let busHooked = false;
function hookBus() {
  if (busHooked) return; const b = bus(); if (!b || !b.on) return; busHooked = true;
  const H = (n, f) => { try { b.on(n, (e) => { try { if (on() && blocked() !== "bleach") f(e || {}); } catch (x) { if (!S.err++) console.warn("legacy bus " + n, x); } }); } catch (e) {} };
  H("mission", (e) => { if (e.type === "complete") { const m = e.mission || {}; act("mission", { vil: nearVillage() || homeVillage(), rank: String(m.rank || m.tier || "C").slice(0, 1).toUpperCase() }); WD.onMission(m); } });
  H("bossDefeated", () => { const p = profile(); act("boss", { bk: p ? p.bossKills | 0 : 0 }); });
  H("bounty", () => act("bounty", { vil: homeVillage() }));
  H("rankup", () => act("rankup", { vil: homeVillage() }));
  H("clanLevel", () => act("clanlvl"));
  H("owRegion", (e) => { const p = profile(); if (!p || !p.lg || !e.name) return; const rs = p.lg.st.regions; if (!rs.includes(e.name) && rs.length < 64) { rs.push(e.name); act("explore"); S.unlockAt = 0; } });
  H("owSpot", (e) => { const p = profile(); if (p && p.lg && e.id) { p.lg.st.spots = (p.lg.st.spots || 0) + 1; } });
  H("jutsu", () => { S.hab.jutsu++; });
  H("playerDown", () => { WD.onPlayerDown(); });
  H("achievement", () => { S.unlockAt = 0; migrateNow(); });
  H("levelup", () => { S.unlockAt = 0; });
  H("rebirth", () => { S.unlockAt = 0; S.needHello = true; });
}

/* ------------------------------------------------------------------ the loop */
let lastT = 0;
function tick() {
  try { frame(); } catch (e) { if (!S.err++) console.warn("legacy", e); }
  (W.requestAnimationFrame || ((f) => setTimeout(f, 33)))(tick);
}
function frame() {
  const now = wall(); const dt = lastT ? Math.min(0.1, (now - lastT) / 1000) : 0.016; lastT = now;
  if (!on()) { WD.hideAll(); return; }
  const p = profile(); const g = game();
  if (!p || !g || !W.SL || !W.SL.playing) { WD.hideAll(); return; }
  const sig = (p.name || "") + ":" + (p.created || ""); if (sig !== S.sig) { S.sig = sig; S.rec = null; S.world = null; S.lastHello = 0; migrateNow(); checkUnlocks(true); }
  hookBus();
  const bl = blocked();
  if (bl === "bleach") { WD.hideAll(); UI.hideTracker(); return; }
  if (now > S.unlockAt) { S.unlockAt = now + 5000; checkUnlocks(false); }
  if (!S.helloBusy && (now - S.lastHello > 5 * 60e3 || S.needHello) && mp()) hello(false);
  if (now - S.actAt > 4000) { S.actAt = now; flushActs(); }
  if (now - S.evRepAt > 2000) { S.evRepAt = now; flushEv(); }
  const m = mp();
  if (m && (now - S.worldAt > 20000 || (S.pushRev && S.pushRev !== S.worldRev && now - S.worldAt > 2500))) { S.worldAt = now; refreshWorld(); }
  WD.update(dt, bl);
  UI.tick(dt, bl);
}

/* ------------------------------------------------------------------ boot */
export function boot() {
  if (S.booted) return; S.booted = true;
  W.SL = W.SL || {};
  const prev = W.SL.legacy || {};
  W.SL.legacy = Object.assign(prev, { VER, S, D, C, open, equip, facts, adapters: prev.adapters || {}, register(kind, fn) { this.adapters[kind] = fn; S.unlockAt = 0; S.needHello = true; }, inspect, hello, refreshWorld, world: () => S.world, rec: () => S.rec });
  W.__SLlgKill = killHook; W.__SLlgix = ixHook; W.__SLlgDlg = dlgHook; W.__SLlgShop = shopHook; W.__SLlgShopList = shopList;
  W.__SLlgStat = statHook; W.__SLlgTile = menuTile; W.__SLlgS = syncHook; W.__SLlgPush = onPush; W.__SLlgOpen = open;
  W.__SLlgTag = (R, e, n) => { try { WD.remoteTag(R, e, n); } catch (x) {} };
  try { WD.setHallFetcher(() => hallData()); } catch (e) {}
  try { WD.boot({ S, act, evContribute, nem, toast, profile, game, ctx, blocked, hello, facts, homeVillage, nearVillage, open }); } catch (e) { console.warn("legacy world", e); }
  try { UI.boot({ S, act, evContribute, takeContract, equip, setPrivacy, inspect, hallData, nem, toast, profile, game, ctx, blocked, facts, adapters, refreshWorld, hello, open }); } catch (e) { console.warn("legacy ui", e); }
  try { W.addEventListener && W.addEventListener("keydown", (ev) => {
    if (ev.code !== "Backslash" || ev.repeat || ev.ctrlKey || ev.metaKey || ev.altKey) return; const t = ev.target; if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
    if (!W.SL || !W.SL.playing) return; if (UI.isOpen()) UI.close(); else open("overview"); ev.preventDefault && ev.preventDefault();
  }); } catch (e) {}
  tick();
}
if (typeof window !== "undefined" && !W.__slLegacyNoBoot) boot();
