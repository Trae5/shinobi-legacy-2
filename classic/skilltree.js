// skilltree.js - Shinobi Legacy: Remastered, up103 "Skill Tree Overhaul" (engine + game hooks; the window is skilltree_ui.js).
// Loaded from index.html as <script type="module" src="skilltree.js?v=up103c">. Installs globalThis.SLSkills with the same
// API names as up86 / up86b (sync, stat, jutsu, xp, ryo, mxp, buyAttr, statsPanel, key, open ...) plus the up103 hooks:
//   hit(game, target, hitInfo, dmg)   game.js ot(): the one place every hit passes. Outgoing damage per attack type
//                                     (taijutsu, kenjutsu, kunai, techniques), incoming damage reduction, evasion,
//                                     knockback / stun given and taken, chakra shield. Returns null = the hit is slipped.
//   tick(player, dt)                  game.js frame tick (next to dash.js): healing received, out-of-combat regen,
//                                     emergency heal, last stand, chakra while guarding, perfect-block heals, timers.
//   volley(profile) / save1(profile)  shuriken throw: count, damage, crit; a chance not to spend the shuriken.
//   senseR(base) / seeVeil()          minimap enemy range and veiled foes.
//   summonMod(rt)                     summon2.js rtOf(): cost, cooldown, duration, damage, ability cost and cooldown.
//   dash mods                         slDash.modFn (speed, chain stamina, chain window, i-frames, full recovery).
// Effects are summed per key over the owned nodes and capped (EFFECTS in skilltree_data.js; duels use the lower PvP
// caps and HIT_LIMITS). Save: profile.skills v2 (additive; v1 = up86 migrates, see migrate()).
import * as D from "./skilltree_data.js?v=up114";
import * as RL from "./skilltree_rules.js?v=up103h";
export { D as DATA };
export const VERSION = "sk103.1";
const W = globalThis;
const { CATS, NODES, ORDER, EFFECTS, ECON, ATTR_LADDER, ATTR_NAMES, parseReq, JUTSU_LIMITS, HIT_LIMITS, SAVE_V, RARITY } = D;
const ATTRS = ["str", "chk", "agi", "vit"];
export const RULES = RL.compile(D);
export const stats = { syncs: 0, migrations: 0, validations: 0, absorbed: 0, buys: 0, respecs: 0, switches: 0, hits: 0, slips: 0, ticks: 0, errors: 0, lastErr: "" };

// ---------------------------------------------------------------- helpers
const num = (v, d = 0) => { v = Number(v); return Number.isFinite(v) ? v : d; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const nowS = () => Date.now() / 1000;
let RNG = Math.random;
export function setRandom(f){ RNG = typeof f === "function" ? f : Math.random; }
const capPts = () => { try { const c = W.SL && W.SL.caps && W.SL.caps.points; return c > 0 ? c : ECON.pointsCap; } catch (e) { return ECON.pointsCap; } };
const capAttr = () => { try { const c = W.SL && W.SL.caps && W.SL.caps.attr; return c > 0 ? c : 999; } catch (e) { return 999; } };
const ctx = () => { try { return typeof W.__SL2cctx === "function" ? W.__SL2cctx() : null; } catch (e) { return null; } };
export function emit(k, v){ try { const c = ctx(); c && c.bus && c.bus.emit(k, v); } catch (e) {} }
export function toast(text, kind = "good"){ emit("toast", { text, kind }); }
function err(e){ stats.errors++; stats.lastErr = String(e && e.message || e).slice(0, 200); }
export const rankOf = (S, id) => NODES[id] && NODES[id].jutsu ? (S && S.jn && S.jn[id] ? 1 : 0) : Math.max(0, Math.floor(num(S && S.nodes && S.nodes[id])));
const profile = () => W.SL && W.SL.profile;
const game = () => W.SL && W.SL.game;

// ---------------------------------------------------------------- gates
export function sageTier(p){
  if(!p) return 0;
  let t = 0;
  try { t = Math.max(t, num(p.sanct && p.sanct.tier) | 0); } catch (e) {}
  try { t = Math.max(t, num(p.sageq && p.sageq.c) | 0); } catch (e) {}
  try { if(p.powers && p.powers.sage) t = Math.max(t, 1); } catch (e) {}
  return clamp(t, 0, 6);
}
// is the node's gate open for buying
export function gateOk(p, n){
  const g = n.gate; if(!g) return true;
  if(g.sage && sageTier(p) < g.sage) return false;
  if(g.reb && num(p.reb) < g.reb) return false;
  if(g.bl && !D.blOk(g, p.clan)) return false;
  if(g.el && !hasEl(p, g.el)) return false;
  return true;
}
const hasEl = (p, el) => Array.isArray(p && p.elements) && p.elements.includes(el);
// does an owned node apply now (only bloodline nodes can be dormant: another clan)
export const active = (p, n) => !(n.gate && n.gate.bl && !D.blOk(n.gate, p && p.clan));
function rarityOk(p, n){ const R = RARITY[n.rar]; if(!R || !R.reb) return true; return num(p.reb) >= R.reb || num(p.level, 1) >= R.orLvl; }
export function reqMet(S, n){
  for(const r of n.req){ const q = parseReq(r); if(rankOf(S, q.id) < q.rank) return false; }
  if(n.any && n.anyN){ let c = 0; for(const q of n.any) if(rankOf(S, q) >= 1) c++; if(c < n.anyN) return false; }
  return true;
}
function exclTaken(S, n){ if(!n.excl) return null; for(const id of ORDER){ const m = NODES[id]; if(m.excl === n.excl && id !== n.id && rankOf(S, id) > 0) return m; } return null; }

// ---------------------------------------------------------------- totals (cached per skills object + rev + clan)
const TOT = new WeakMap();
function totals(p){
  const S = p && p.skills; if(!S || typeof S !== "object" || !S.nodes) return {};
  const key = S.rev + "|" + (p.clan || "");
  const c = TOT.get(S); if(c && c.key === key) return c.t;
  const t = {};
  for(const id in S.nodes){ const n = NODES[id]; if(!n || !active(p, n)) continue; const r = rankOf(S, id); if(!r) continue; const f = D.rankFx(n, r); for(const k in f) t[k] = (t[k] || 0) + f[k]; }
  TOT.set(S, { key, t }); return t;
}
export function raw(key, p){ p = p || profile(); return num(totals(p)[key]); }
// the one multiplier API: total of an effect key over the profile's active nodes, capped (pvp: the lower PvP cap)
export function mod(key, p, pvp){ const v = raw(key, p), e = EFFECTS[key]; return e ? clamp(v, 0, pvp ? e.pvp : e.cap) : 0; }
function bump(S){ S.rev = (num(S.rev) | 0) + 1; }

// ---------------------------------------------------------------- SP pool (profile.points, overflow above the cap in skills.bank)
export function available(p){ return Math.max(0, Math.floor(num(p.points))) + Math.max(0, Math.floor(num(p.skills && p.skills.bank))); }
function addSP(p, n){
  n = Math.max(0, Math.floor(num(n))); if(!n) return;
  const S = p.skills, cap = capPts(), pts = Math.max(0, Math.floor(num(p.points))), room = Math.max(0, cap - pts), a = Math.min(room, n);
  p.points = pts + a; if(n > a) S.bank = Math.max(0, Math.floor(num(S.bank))) + (n - a);
}
function takeSP(p, n){
  const S = p.skills; const b = Math.max(0, Math.floor(num(S.bank))), fromB = Math.min(b, n); S.bank = b - fromB;
  p.points = Math.max(0, Math.floor(num(p.points)) - (n - fromB));
}
function bankFlow(p){
  const S = p.skills, b = Math.max(0, Math.floor(num(S.bank))); if(!b){ S.bank = 0; return; }
  const cap = capPts(), pts = Math.max(0, Math.floor(num(p.points))), mv = Math.min(b, Math.max(0, cap - pts));
  if(mv){ p.points = pts + mv; S.bank = b - mv; }
}
export const earned = (p) => available(p) + Math.max(0, Math.floor(num(p.skills && p.skills.spent)));
function log(p, k, x){ const S = p.skills; if(!Array.isArray(S.log)) S.log = []; S.log.push({ t: Date.now(), k, ...x }); if(S.log.length > 40) S.log.splice(0, S.log.length - 40); }

// ---------------------------------------------------------------- attribute ladders (unchanged from up86)
function ladderAdd(S, k, n){
  let left = n;
  for(const id of ATTR_LADDER[k]){ if(left <= 0) break; const N = NODES[id], r = rankOf(S, id), room = N.max - r; if(room <= 0) continue; const a = Math.min(room, left); S.nodes[id] = r + a; left -= a; }
  return n - left;
}
function ladderRemove(S, k, n){
  let left = n; const L = ATTR_LADDER[k];
  for(let i = L.length - 1; i >= 0 && left > 0; i--){ const id = L[i], r = rankOf(S, id); if(!r) continue; const a = Math.min(r, left); if(r - a) S.nodes[id] = r - a; else delete S.nodes[id]; left -= a; }
  return n - left;
}
function derive(p){
  const S = p.skills, t = totals(p), cap = capAttr();
  for(const k of ATTRS){ const v = clamp(Math.round(num(S.base[k], 1) + num(t["attr." + k])), 0, cap); p.attrs[k] = v; S.snap[k] = v; }
}

// ---------------------------------------------------------------- migration: none -> v2, up86 v1 -> v2
const grantFor = (p) => Math.min(ECON.grantMax, ECON.grantPerLevel * Math.floor(num(p.level, 1)) + ECON.grantPerRebirth * Math.floor(num(p.reb)));
function fresh(p){
  const a = p.attrs || {}, cap = capAttr();
  if(!p.statsLegacy || typeof p.statsLegacy !== "object")
    p.statsLegacy = { v: 1, at: Date.now(), attrs: Object.fromEntries(ATTRS.map((k) => [k, num(a[k], 1)])), points: Math.floor(num(p.points)), level: Math.floor(num(p.level, 1)), reb: Math.floor(num(p.reb)) };
  const S = p.skills = { v: SAVE_V, nodes: {}, spent: 0, bank: 0, base: {}, snap: {}, ms: { r: Math.floor(num(p.reb)), l: 0 }, free: 1, rev: 1, at: Date.now(), mig: { from: 0 }, log: [], builds: [], act: 0, swAt: 0, rsAt: 0, grant: 0 };
  for(const k of ATTRS){
    const v = clamp(Math.round(num(a[k], 1)), 0, cap), base = Math.min(1, v), rest = v - base;
    S.base[k] = base; const put = ladderAdd(S, k, rest); S.mig[k] = put; S.spent += put;
    if(put < rest) addSP(p, rest - put);
  }
  return S;
}
export function migrate(p){
  let S = p.skills, from = 0;
  if(!S || typeof S !== "object" || !(S.v === 1 || S.v === SAVE_V)) S = fresh(p);
  else if(S.v === 1){ from = 1; S.v = SAVE_V; S.mig = Object.assign({}, S.mig || {}, { from: 1, at: Date.now() }); }
  else return S;
  // the Overhaul Grant (once): SP to explore the new trees, on top of everything already owned; plus a free reset
  if(!S.grant){
    const g = (from === 1 || Math.floor(num(p.level, 1)) > 1 || num(p.reb) > 0) ? grantFor(p) : 0;
    S.grant = Math.max(1, g); if(g) addSP(p, g);
    S.free = Math.max(1, Math.floor(num(S.free)));
    S.migrating = true; stats.migrations++;
    log(p, "migrate", { from, sp: g });
  }
  if(!Array.isArray(S.log)) S.log = [];
  if(!Array.isArray(S.builds) || !S.builds.length) S.builds = [{ name: "Build 1", nodes: { ...S.nodes }, at: Date.now() }];
  S.act = clamp(Math.floor(num(S.act)), 0, S.builds.length - 1);
  S.swAt = num(S.swAt); S.rsAt = num(S.rsAt);
  return S;
}

// ---------------------------------------------------------------- validation (the shared rules) / absorb / milestones
function validate(p){
  const S = p.skills; stats.validations++;
  for(const k of ["spent", "bank"]) S[k] = Math.max(0, Math.floor(num(S[k])));
  if(!S.base || typeof S.base !== "object") S.base = {}; for(const k of ATTRS) S.base[k] = clamp(Math.round(num(S.base[k], 1)), 0, 1);
  if(!S.snap || typeof S.snap !== "object") S.snap = {};
  S.free = Math.max(0, Math.floor(num(S.free)));
  const before = S.spent;
  // the client only repairs structure (ids, ranks, prerequisites, exclusive groups, sage gates); the SP bound is the server's
  const issues = [], nodes = RL.checkNodes(RULES, S.nodes, { level: 1000, reb: Math.max(1, Math.floor(num(p.reb))) /*up114*/, sage: sageTier(p) }, issues, "");
  S.nodes = nodes;
  const c = RL.costOfNodes(RULES, nodes);
  if(c < before) addSP(p, before - c);          // refund what was dropped
  else if(c > before){                          // owned ranks cost more than was ever spent: strip from the end
    let over = c - before;
    for(const id of ORDER.filter((x) => !NODES[x].jutsu).reverse().sort((x, y) => (NODES[x].attr ? 1 : 0) - (NODES[y].attr ? 1 : 0))){
      if(over <= 0) break; const n = NODES[id]; while(over > 0 && rankOf(S, id) > 0){ over -= D.costOf(n, rankOf(S, id)); const r = rankOf(S, id) - 1; if(r) S.nodes[id] = r; else delete S.nodes[id]; }
    }
    S.nodes = RL.checkNodes(RULES, S.nodes, { level: 1000, reb: Math.max(1, Math.floor(num(p.reb))) /*up114*/, sage: sageTier(p) }, issues, "");
    const c2 = RL.costOfNodes(RULES, S.nodes); if(c2 < before) addSP(p, before - c2);
  }
  S.spent = RL.costOfNodes(RULES, S.nodes);
  // bought jutsu: drop impossible records (unknown node, trial-only); their SP goes back (a newer build may have moved them)
  const jb0 = S.jb && typeof S.jb === "object" && !Array.isArray(S.jb) ? S.jb : {}, JB = RL.checkJutsu(RULES, jb0, { level: 1000, reb: 1 }, issues);
  let back = 0; for(const k in jb0) if(JB.jb[k] == null) back += Math.max(0, Math.floor(num(jb0[k])));
  S.jb = JB.jb; if(back) addSP(p, back);
  if(!Array.isArray(S.builds)) S.builds = [];
  S.builds = S.builds.slice(0, ECON.buildSlots).filter((b) => b && typeof b === "object").map((b, i) => ({ name: String(b.name || "Build " + (i + 1)).slice(0, 24),
    nodes: RL.checkNodes(RULES, b.nodes, { level: 1000, reb: Math.max(1, Math.floor(num(p.reb))) /*up114*/, sage: sageTier(p) }, [], ""), at: num(b.at) }));
  if(!S.builds.length) S.builds = [{ name: "Build 1", nodes: { ...S.nodes }, at: Date.now() }];
  S.act = clamp(Math.floor(num(S.act)), 0, S.builds.length - 1);
  if(issues.length) S.lastIssues = issues.slice(0, 20);
  bump(S);
}
function absorb(p){
  const S = p.skills; let ch = false;
  for(const k of ATTRS){
    const snap = S.snap[k]; if(snap == null) continue;
    const cur = clamp(Math.round(num(p.attrs[k], snap)), 0, capAttr());
    if(cur === snap) continue;
    if(cur > snap){ const a = ladderAdd(S, k, cur - snap); S.spent += a; stats.absorbed += a; }
    else { const r = ladderRemove(S, k, snap - cur); S.spent = Math.max(0, S.spent - r); if(r < snap - cur) S.base[k] = Math.max(0, S.base[k] - (snap - cur - r)); stats.absorbed += r; }
    ch = true;
  }
  if(ch) bump(S);
}
function milestones(p){
  const S = p.skills, reb = Math.floor(num(p.reb)), lv = Math.floor(num(p.level, 1));
  if(!S.ms || typeof S.ms !== "object" || S.ms.r !== reb) S.ms = { r: reb, l: 0 };
  let got = 0, last = 0;
  for(const M of ECON.milestones) if(M > num(S.ms.l) && M <= lv){ got += ECON.milestoneSP; last = M; }
  if(lv > num(S.ms.l)) S.ms.l = lv;
  if(got){ addSP(p, got); S.msGot = Math.floor(num(S.msGot)) + got; if(!S.migrating){ toast(`Level ${last} milestone: +${got} Skill Points`); log(p, "milestone", { sp: got }); } }
}

// ---------------------------------------------------------------- the save hook (game.js bs())
const VALID = new WeakSet();
export function sync(p){
  if(!p || typeof p !== "object") return p;
  try {
    stats.syncs++;
    let S = p.skills;
    if(S && typeof S === "object" && num(S.v) > SAVE_V) return p;            // a newer build's save: leave it alone
    if(!p.attrs || typeof p.attrs !== "object") p.attrs = { str: 1, chk: 1, agi: 1, vit: 1 };
    p.points = Math.max(0, Math.floor(num(p.points)));
    const was = S;
    S = migrate(p);
    if(!VALID.has(S)){ validate(p); VALID.add(S); }
    absorb(p); derive(p); milestones(p); bankFlow(p); jsync(p);
    if(S.migrating){ delete S.migrating; S.builds[S.act] = { ...S.builds[S.act], nodes: { ...S.nodes } }; }
    void was;
    installBlock(); installDash();
  } catch (e) { err(e); }
  return p;
}

// ---------------------------------------------------------------- learnable jutsu (up103b)
// One record of known jutsu: profile.unlocked (the game's). A jutsu node is learned when its jutsu is known (or, for the
// element starters, while you have that affinity). skills.jn mirrors that for the tree (rankOf), skills.jb holds the SP
// paid for jutsu bought here. Everything the game teaches on its own (element mastery, Forbidden Scroll, the clone trial,
// owner tools, old saves) simply shows as learned, free. Learned jutsu nodes are permanent: never refunded, never in builds.
const JIDS = ORDER.filter((id) => NODES[id].jutsu);
export const knows = (p, jid) => !!(p && Array.isArray(p.unlocked) && p.unlocked.includes(jid));
const freeByAffinity = (p, n) => n.jel && D.JUTSU_FREE[n.jel] === n.jutsu && hasEl(p, n.jel);
export function jutsuOwned(p, id){ const n = NODES[id]; return !!(n && n.jutsu && (knows(p, n.jutsu) || freeByAffinity(p, n))); }
export const jutsuSpent = (p) => { let s = 0; const jb = p && p.skills && p.skills.jb; if(jb) for(const k in jb) s += Math.max(0, Math.floor(num(jb[k]))); return s; };
// how a learned jutsu node was learned: "bought" (SP), "affinity", "free" (the game taught it)
export function jutsuHow(p, id){ const S = p.skills, n = NODES[id]; if(!jutsuOwned(p, id)) return null; if(S && S.jb && S.jb[id] != null) return "bought"; return knows(p, n.jutsu) ? "free" : "affinity"; }
function teach(p, jid, quiet){
  if(!Array.isArray(p.unlocked)) p.unlocked = [];
  if(p.unlocked.includes(jid)) return false;
  p.unlocked.push(jid);
  if(!quiet){ emit("abilityUnlock", { id: jid }); const c = ctx(), J = c && c.JUTSU && c.JUTSU[jid]; toast(`${J && J.icon ? J.icon + " " : ""}New technique: ${J && J.name || NODES[D.JUTSU_NODE[jid]].name}! Equip it in Jutsu.`); emit("stats"); }
  return true;
}
function jsync(p){
  const S = p.skills; if(!S.jb || typeof S.jb !== "object" || Array.isArray(S.jb)) S.jb = {};
  // paid for but no longer known (an owner tool took it, a save edit): it was bought, so it is taught again
  for(const id in S.jb){ const n = NODES[id]; if(n && n.jutsu && !knows(p, n.jutsu)) teach(p, n.jutsu, true); }
  const first = !S.jn || typeof S.jn !== "object"; const jn = first ? {} : S.jn; let ch = first;
  for(const id of JIDS){
    const own = jutsuOwned(p, id);
    if(own && !jn[id]){ jn[id] = 1; ch = true; if(!first && S.jb[id] == null) log(p, "jfree", { id }); }
    else if(!own && jn[id]){ delete jn[id]; ch = true; }    // an affinity starter after an affinity change
  }
  if(first){ S.jmig = { at: Date.now(), n: Object.keys(jn).length }; }    // old save: every jutsu it already knew is learned, free
  S.jn = jn; if(ch) bump(S);
}
export function canLearn(p, id){
  sync(p); const S = p.skills, n = NODES[id];
  if(!n || !n.jutsu) return { ok: false, why: "Not a technique" };
  if(S.v !== SAVE_V) return { ok: false, why: "This save belongs to a newer version" };
  if(jutsuOwned(p, id)) return { ok: false, why: freeByAffinity(p, n) && !knows(p, n.jutsu) ? "You know it through your affinity" : "Already learned" };
  if(n.grantOnly) return { ok: false, why: `Learned only through ${n.via}` };
  const c = ctx(); if(c && c.JUTSU && !c.JUTSU[n.jutsu]) return { ok: false, why: "This technique is not in this version of the game" };
  for(const q of n.req.map(parseReq)) if(rankOf(S, q.id) < q.rank) return { ok: false, why: `Needs ${NODES[q.id] ? NODES[q.id].name : q.id}` };
  if(n.gate && n.gate.el && !hasEl(p, n.gate.el)) return { ok: false, why: `Needs the ${n.gate.el[0].toUpperCase() + n.gate.el.slice(1)} affinity` };
  if(num(p.level, 1) < D.lvlOf(n, 1)) return { ok: false, why: `Needs level ${D.lvlOf(n, 1)}` };
  const cost = D.costOf(n, 1), have = available(p);
  if(cost > have) return { ok: false, why: `Needs ${cost} Skill Point${cost > 1 ? "s" : ""} (you have ${have})`, cost };
  return { ok: true, n: 1, cost, rank: 0 };
}
export function learn(p, id){
  const c = canLearn(p, id); if(!c.ok) return c;
  const S = p.skills, n = NODES[id];
  takeSP(p, c.cost); S.jb[id] = c.cost; teach(p, n.jutsu); S.jn[id] = 1; bump(S); stats.buys++;
  log(p, "buy", { id, n: 1, sp: c.cost });
  return { ok: true, n: 1, cost: c.cost, rank: 1, jutsu: n.jutsu };
}

// ---------------------------------------------------------------- buying / respec / builds
export function nodeState(p, id){
  const S = p.skills, n = NODES[id]; if(!n) return "locked";
  if(n.jutsu) return jutsuOwned(p, id) ? "maxed" : !n.grantOnly && reqMet(S, n) && gateOk(p, n) && num(p.level, 1) >= D.lvlOf(n, 1) ? "available" : "locked";
  const r = rankOf(S, id); if(r >= n.max) return "maxed"; if(r > 0) return "unlocked";
  return reqMet(S, n) && num(p.level, 1) >= D.lvlOf(n, 1) && gateOk(p, n) && rarityOk(p, n) && !exclTaken(S, n) ? "available" : "locked";
}
// hidden advanced paths: sealed until a prerequisite is owned, revealed when every prerequisite is met
export function visibility(p, id){
  const n = NODES[id], S = p.skills; if(!n.hidden || rankOf(S, id) > 0) return "shown";
  if(n.grantOnly) return "sealed";      // a trial technique: its place shows, sealed, until the trial teaches it
  if(reqMet(S, n)) return "shown";
  const ids = [...n.req.map((r) => parseReq(r).id), ...(n.any || [])];
  return ids.some((q) => rankOf(S, q) > 0) ? "sealed" : "hidden";
}
export function canBuy(p, id, want = 1){
  if(NODES[id] && NODES[id].jutsu) return canLearn(p, id);
  sync(p); const S = p.skills, n = NODES[id];
  if(!n) return { ok: false, why: "Unknown skill" };
  if(S.v !== SAVE_V) return { ok: false, why: "This save belongs to a newer version" };
  const r = rankOf(S, id); if(r >= n.max) return { ok: false, why: "Already at max rank" };
  for(const q of n.req.map(parseReq)) if(rankOf(S, q.id) < q.rank) return { ok: false, why: `Needs ${NODES[q.id] ? NODES[q.id].name : q.id}${q.rank > 1 ? " at rank " + q.rank : ""}` };
  if(n.any && n.anyN && !reqMet(S, n)) return { ok: false, why: `Needs any ${n.anyN} of: ${n.any.map((q) => NODES[q].name).join(", ")}` };
  const ex = exclTaken(S, n); if(ex) return { ok: false, why: `You chose ${ex.name} (only one per row)` };
  if(n.gate && n.gate.bl && !D.blOk(n.gate, p.clan)) return { ok: false, why: n.gate.bl.includes("*") ? "Only for clans without their own bloodline branch" : `Only for the ${n.gate.bl.map((c) => c[0].toUpperCase() + c.slice(1)).join(" / ")} bloodline` };
  if(n.gate && n.gate.sage && sageTier(p) < n.gate.sage) return { ok: false, why: `Needs Sage progress ${n.gate.sage} (you have ${sageTier(p)})` };
  if(n.gate && n.gate.reb && num(p.reb) < n.gate.reb) return { ok: false, why: `Needs rebirth ${n.gate.reb}` };
  if(!rarityOk(p, n)) return { ok: false, why: `Mythic: needs a rebirth or level ${RARITY.mythic.orLvl}` };
  const have = available(p); let k = 0, cost = 0;
  const wantN = Math.min(Math.max(1, Math.floor(num(want, 1))), n.max - r);
  for(let i = 1; i <= wantN; i++){
    const rk = r + i, c = D.costOf(n, rk);
    if(num(p.level, 1) < D.lvlOf(n, rk)) { if(!k) return { ok: false, why: `Rank ${rk} needs level ${D.lvlOf(n, rk)}` }; break; }
    if(cost + c > have){ if(!k) return { ok: false, why: `Needs ${c} Skill Point${c > 1 ? "s" : ""} (you have ${have})`, cost: c }; break; }
    k++; cost += c;
  }
  return { ok: true, n: k, cost, rank: r };
}
export function buy(p, id, want = 1){
  if(NODES[id] && NODES[id].jutsu) return learn(p, id);
  const c = canBuy(p, id, want); if(!c.ok) return c;
  const S = p.skills; takeSP(p, c.cost); S.nodes[id] = c.rank + c.n; S.spent += c.cost; bump(S); derive(p); stats.buys++;
  S.builds[S.act] = { ...S.builds[S.act], nodes: { ...S.nodes } };
  log(p, "buy", { id, n: c.n, sp: c.cost });
  return { ok: true, n: c.n, cost: c.cost, rank: c.rank + c.n };
}
export function buyAttr(p, attr, want = 1){
  if(!p || !ATTR_LADDER[attr]) return false;
  let left = Math.max(0, Math.floor(num(want))), any = false;
  for(const id of ATTR_LADDER[attr]){ if(left <= 0) break; const r = buy(p, id, left); if(r.ok){ left -= r.n; any = true; } }
  if(any) after(p);
  return any;
}
// combat: any hit dealt or taken in the last ECON.combatLock seconds
export const U = { lastCombat: -1e9, lastBlock: -1e9, lastDodge: -1e9, lastSwing: -1e9, drawUntil: -1e9, chainUntil: -1e9, lastUntil: -1e9, lastCd: -1e9, emergAt: -1e9,
  pressT: null, press: 0, pressAt: -1e9, hits: 0, hitAt: -1e9, lastHp: null, parries: 0, lastJ: 1, lastJAt: -1e9 };
export const inCombat = () => nowS() - U.lastCombat < ECON.combatLock;
export const respecCost = (p) => (p.skills && p.skills.free > 0) ? 0 : D.respecCost(p.level);
export function respec(p){
  sync(p); const S = p.skills, cost = respecCost(p);
  if(inCombat()) return { ok: false, why: "Not during a fight" };
  const rw = ECON.respecCooldown - (Date.now() - num(S.rsAt)) / 1000;
  if(cost > 0 && rw > 0) return { ok: false, why: `Next paid reset in ${Math.ceil(rw / 60)} min`, wait: rw };
  if(cost > 0 && num(p.ryo) < cost) return { ok: false, why: `A reset costs ${cost.toLocaleString()} ryo` };
  if(!S.spent && !Object.keys(S.nodes).length) return { ok: false, why: "Nothing to refund yet" };
  const refund = S.spent; S.nodes = {}; S.spent = 0; if(cost > 0) p.ryo = num(p.ryo) - cost; else S.free = Math.max(0, S.free - 1);
  addSP(p, refund); bump(S); derive(p); stats.respecs++; S.rsAt = Date.now();
  S.builds[S.act] = { ...S.builds[S.act], nodes: {} };
  log(p, "respec", { sp: refund, ryo: cost });
  if(cost > 0) emit("ryo");
  return { ok: true, refund, cost };
}
export function revert(p){
  const L = p && p.statsLegacy; if(!L || !p.skills) return false;
  const gained = Math.max(0, earned(p) - (num(L.points) + ATTRS.reduce((s, k) => s + Math.max(0, num(L.attrs[k], 1) - 1), 0)));
  p.attrs = { ...L.attrs }; p.points = Math.min(capPts(), Math.floor(num(L.points) + gained)); delete p.skills; return true;
}
// ---- builds: save / rename / switch / delete / preview / compare / presets
export function builds(p){ sync(p); return p.skills.builds.map((b, i) => ({ i, name: b.name, at: b.at, active: i === p.skills.act, spent: RL.costOfNodes(RULES, b.nodes), nodes: b.nodes })); }
export function saveBuild(p, i, name){
  sync(p); const S = p.skills; i = Math.floor(num(i, S.builds.length));
  if(i < 0 || i >= ECON.buildSlots) return { ok: false, why: `Up to ${ECON.buildSlots} builds` };
  const nm = String(name || (S.builds[i] && S.builds[i].name) || "Build " + (i + 1)).replace(/[<>]/g, "").trim().slice(0, 24) || "Build " + (i + 1);
  S.builds[i] = { name: nm, nodes: { ...S.nodes }, at: Date.now() };
  for(let k = 0; k < S.builds.length; k++) if(!S.builds[k]) S.builds[k] = { name: "Build " + (k + 1), nodes: {}, at: Date.now() };
  S.act = i; bump(S); log(p, "save", { b: i });
  return { ok: true, i };
}
export function renameBuild(p, i, name){ sync(p); const b = p.skills.builds[i]; if(!b) return { ok: false, why: "No such build" }; const nm = String(name || "").replace(/[<>]/g, "").trim().slice(0, 24); if(!nm) return { ok: false, why: "Give it a name" }; b.name = nm; bump(p.skills); return { ok: true }; }
export function deleteBuild(p, i){ sync(p); const S = p.skills; if(S.builds.length <= 1 || i === S.act || !S.builds[i]) return { ok: false, why: i === S.act ? "That build is in use" : "Keep at least one build" }; S.builds.splice(i, 1); if(S.act > i) S.act--; bump(S); return { ok: true }; }
// check a node set against everything the character has: prerequisites, levels, gates, exclusive rows, SP
export function checkSet(p, nodes){
  sync(p); const S = p.skills, issues = [];
  const fixed = RL.checkNodes(RULES, nodes, { level: num(p.level, 1), reb: Math.floor(num(p.reb)) /*up114*/, sage: sageTier(p) }, issues, "");
  for(const id of Object.keys(fixed)) if(NODES[id].gate && NODES[id].gate.bl && !active(p, NODES[id]) && rankOf(S, id) < fixed[id]) issues.push("bloodline:" + id);
  for(const id of Object.keys(fixed)) if(!rarityOk(p, NODES[id]) && rankOf(S, id) < fixed[id]) issues.push("mythic:" + id);
  const cost = RL.costOfNodes(RULES, fixed), have = earned(p);
  if(cost > have) issues.push("sp");
  return { ok: !issues.length, issues, cost, have, nodes: fixed };
}
export function canSwitch(p){
  sync(p); const S = p.skills, wait = ECON.switchCooldown - (Date.now() - num(S.swAt)) / 1000;
  if(inCombat()) return { ok: false, why: "Not during a fight (wait a few seconds after the last hit)" };
  if(wait > 0) return { ok: false, why: `Next build switch in ${Math.ceil(wait)} s`, wait };
  return { ok: true };
}
export function switchBuild(p, i){
  sync(p); const S = p.skills, b = S.builds[i];
  if(!b) return { ok: false, why: "No such build" };
  if(i === S.act) return { ok: false, why: "Already using this build" };
  const cs = canSwitch(p); if(!cs.ok) return cs;
  const ck = checkSet(p, b.nodes); if(!ck.ok) return { ok: false, why: ck.issues.includes("sp") ? `That build needs ${ck.cost} SP, you have ${ck.have}` : "That build no longer fits your progress (" + ck.issues[0] + ")", issues: ck.issues };
  S.builds[S.act] = { ...S.builds[S.act], nodes: { ...S.nodes }, at: Date.now() };
  const refund = S.spent; addSP(p, refund); S.nodes = {}; S.spent = 0;
  takeSP(p, ck.cost); S.nodes = { ...ck.nodes }; S.spent = ck.cost;
  S.act = i; S.swAt = Date.now(); bump(S); derive(p); stats.switches++;
  log(p, "switch", { b: i, sp: ck.cost });
  return { ok: true, cost: ck.cost };
}
// totals of a node set without touching the profile (preview and compare)
export function summarize(p, nodes){
  const q = { level: p.level, reb: p.reb, clan: p.clan, skills: { v: SAVE_V, nodes: nodes || {}, rev: -1 } };
  const t = {}; for(const k of Object.keys(EFFECTS)){ const v = mod(k, q); if(v) t[k] = v; }
  const cat = {}; for(const id in q.skills.nodes){ const n = NODES[id]; if(n) cat[n.cat] = (cat[n.cat] || 0) + D.spentOf(n, q.skills.nodes[id]); }
  return { fx: t, spent: RL.costOfNodes(RULES, q.skills.nodes), perCat: cat, count: Object.keys(q.skills.nodes).length };
}
export function compareBuilds(p, a, b){
  sync(p); const S = p.skills, A = (S.builds[a] || {}).nodes || {}, B = (S.builds[b] || {}).nodes || {};
  const sa = summarize(p, A), sb = summarize(p, B), keys = [...new Set([...Object.keys(sa.fx), ...Object.keys(sb.fx)])];
  return { a: sa, b: sb, onlyA: Object.keys(A).filter((k) => !B[k]), onlyB: Object.keys(B).filter((k) => !A[k]),
    ranks: Object.keys(A).filter((k) => B[k] && B[k] !== A[k]).map((k) => [k, A[k], B[k]]), fx: keys.map((k) => [k, sa.fx[k] || 0, sb.fx[k] || 0]) };
}
// a preset as a node set: follow the plan, buy what the character can (level, gates, SP), in order
export function presetNodes(p, id){
  sync(p); const P = D.PRESETS.find((x) => x.id === id); if(!P) return null;
  const S = { nodes: {} }, budget = earned(p); let spent = 0;
  const lv = num(p.level, 1), sg = sageTier(p);
  const tryBuy = (nid, upto) => {
    const n = NODES[nid]; if(!n || n.jutsu) return;
    if(!reqMet(S, n) || !gateOk(p, n) || !rarityOk(p, n) || exclTaken(S, n)) return;
    while(rankOf(S, nid) < Math.min(upto, n.max)){
      const rk = rankOf(S, nid) + 1, c = D.costOf(n, rk);
      if(lv < D.lvlOf(n, rk) || spent + c > budget) return;
      S.nodes[nid] = rk; spent += c;
    }
  };
  const order = (cat) => { const ids = D.CAT[cat].nodes.slice(); return ids.sort((x, y) => NODES[x].depth - NODES[y].depth || RARITY[NODES[x].rar].n - RARITY[NODES[y].rar].n); };
  for(const e of P.plan){
    if(e.startsWith("attr:")){ const [, k, n] = e.split(":"); let left = +n; for(const lid of ATTR_LADDER[k]){ const before = rankOf(S, lid); tryBuy(lid, before + left); left -= rankOf(S, lid) - before; if(left <= 0) break; } continue; }
    if(e.startsWith("cat:")){ const ids = order(e.slice(4)); for(let pass = 0; pass < 3; pass++) for(const nid of ids) if(!NODES[nid].attr) tryBuy(nid, NODES[nid].max); continue; }
    const [nid, n] = e.split(":"); tryBuy(nid, n ? +n : NODES[nid] ? NODES[nid].max : 0);
  }
  void sg;
  return { nodes: S.nodes, spent, preset: P };
}
// apply a preset into a build slot (a new slot when there is room) and switch to it
export function applyPreset(p, id, slot){
  const r = presetNodes(p, id); if(!r) return { ok: false, why: "No such preset" };
  const cs = canSwitch(p); if(!cs.ok) return cs;
  const S = p.skills; let i = slot != null ? slot : S.builds.length < ECON.buildSlots ? S.builds.length : -1;
  if(i < 0) return { ok: false, why: "All build slots are full: pick one to replace" };
  if(i === S.act) return { ok: false, why: "Pick a slot other than the build in use" };
  S.builds[i] = { name: r.preset.name.slice(0, 24), nodes: r.nodes, at: Date.now() };
  return switchBuild(p, i);
}

// ---------------------------------------------------------------- game hooks: stats (game.js Oo)
const fin = (v, d) => Number.isFinite(v) ? v : d;
export function weaponClass(p){
  try { const w = String(p && p.equipment && p.equipment.weapon || ""); if(!w) return "fist";
    if(/kunai/i.test(w)) return "kunai";
    if(/^sw_|katana|short|venuzdor|spear|wyrm|blade|sword/i.test(w)) return "sword";
    return /kunai|shuriken/.test(w) ? "kunai" : "fist"; } catch (e) { return "fist"; }
}
export function stat(r, p){
  try {
    if(!r || !p || !p.skills || p.skills.v !== SAVE_V) return r;
    const m = (k) => mod(k, p), sword = weaponClass(p) === "sword";
    r.meleeMul = fin(r.meleeMul * (1 + m("tai.melee")), r.meleeMul);
    r.crit = fin(r.crit + m("tai.crit"), r.crit);
    r.critMul = 1.75 * (1 + m("tai.critDmg"));
    r.atkT = fin((r.atkT || 1) * (1 - m("tai.combo")) * (sword ? 1 - m("ken.atk") : 1), 1);
    r.heavyMul = 1 + m("tai.heavy"); r.finMul = 1 + m("tai.finisher");
    r.blockCost = (1 - m("tai.guard")) * (sword ? 1 - m("ken.guard") : 1); r.parryMul = (1 + m("tai.parry")) * (sword ? 1 + m("ken.parry") : 1);
    r.armor = fin(r.armor + m("tai.armor"), r.armor);
    r.maxChakra = fin(Math.round(r.maxChakra * (1 + m("nin.chakra"))), r.maxChakra);
    r.chakraRegen = fin(r.chakraRegen * (1 + m("nin.regen")) * (1 + m("sage.regen")), r.chakraRegen);
    r.jutsuMul = fin(r.jutsuMul * (1 + m("nin.jutsu")), r.jutsuMul);
    r.speed = fin(r.speed * (1 + m("shin.speed")), r.speed);
    r.maxStamina = fin(Math.round(r.maxStamina * (1 + m("shin.stamina"))), r.maxStamina);
    r.staminaRegen = fin(r.staminaRegen * (1 + m("shin.stamRegen")), r.staminaRegen);
    r.dodgeCost = fin((r.dodgeCost ?? 20) * (1 - m("shin.dodge")), r.dodgeCost ?? 20);
    r.dodgeIframes = fin((r.dodgeIframes || 0) + m("shin.iframes"), r.dodgeIframes);
    r.jumpMul = fin((r.jumpMul || 1) * (1 + m("shin.jump")), 1);
    r.dashMul = fin((r.dashMul || 1) * (1 + m("shin.dash")), 1);
    r.maxHp = fin(Math.round(r.maxHp * (1 + m("shin.hp"))), r.maxHp);
    r.hpRegen = fin((r.hpRegen || 0) + m("shin.hpRegen") + r.maxHp * m("med.regenPct"), r.hpRegen);
    r.airCtl = 1 + m("mob.air"); r.throwT = 1 - m("buki.reload");
    r.skills = { sp: available(p), spent: num(p.skills.spent) };
  } catch (e) { err(e); }
  return r;
}

// ---------------------------------------------------------------- jutsu (game.js ss) and casts (game.js rb)
const jdef = (id) => { try { const c = ctx(); return c && c.JUTSU && c.JUTSU[id] || null; } catch (e) { return null; } };
export function jclass(def, id, el){
  const s = ((def && (def.name + " " + (def.nature || ""))) || "") + " " + id;
  return {
    gen: el === "yin" || (def && def.shape === "bind") || /genjutsu|illusion|tsukuyomi|nightmare|mirage/i.test(s),
    clone: !!(def && def.shape === "clone") || /clone/i.test(s),
    heal: !!(def && def.shape === "heal") || /heal|mend|mystic|renew|regenerat/i.test(s),
    nin: !!(def && (def.type === "Ninjutsu" || def.nature === "Ninjutsu"))
  };
}
const LASTJ = {};
export function jutsu(p, id, res, el){
  try {
    if(!res || !p || !p.skills || p.skills.v !== SAVE_V) return res;
    const lvl = Math.max(1, num(res.mastery && res.mastery.lvl, 1)), m = (k) => mod(k, p), def = jdef(id), J = jclass(def, id, el);
    let dmg = 1 + m("jr.lvdmg") * (lvl - 1) + (lvl >= 3 ? m("jr.adept") : 0) + (lvl >= 10 ? m("jr.grand") : 0);
    if(el) dmg += m("nin." + el) + m("nin.elall") + (lvl >= 7 ? m(`el.${el}.ult`) : 0);
    if(J.nin) dmg += m("nin.ninjutsu");
    if(J.gen) dmg += m("gen.dmg");
    if(J.clone) dmg += m("gen.clone");
    try { const pl = W.SL && W.SL.game && W.SL.game.player; if(pl && pl.profile === p && pl.maxChakra > 0 && pl.chakra / pl.maxChakra >= .75) dmg += m("cc.surge"); } catch (e) {}
    dmg = Math.min(JUTSU_LIMITS.dmgMax, dmg);
    let cost = (1 - m("nin.cost")) * (lvl >= 5 ? 1 - m("jr.expert") : 1) * (J.gen ? 1 - m("gen.cost") : 1) * (J.heal ? 1 - m("med.cost") : 1) * (el ? 1 - m(`el.${el}.cost`) : 1);
    let cd = (1 - m("nin.cd")) * (1 - m("jr.lvcd") * (lvl - 1)) * (lvl >= 7 ? 1 - m("jr.master") : 1) * (J.gen ? 1 - m("gen.cd") : 1) * (J.heal ? 1 - m("med.cd") : 1) * (el ? 1 - m(`el.${el}.cd`) : 1);
    cost = Math.max(JUTSU_LIMITS.costMin, cost); cd = Math.max(JUTSU_LIMITS.cdMin, cd);
    if(cost < 1 && res.cost > 0) res.cost = Math.max(1, Math.round(res.cost * cost));
    if(cd < 1 && res.cooldown > 0) res.cooldown = Math.round(res.cooldown * cd * 10) / 10;
    if(dmg > 1){ res.damage = Math.round(num(res.damage) * dmg); res.scale = num(res.scale, 1) * dmg; }
    res.skill = { dmg, cost, cd, cls: J };
    LASTJ[id] = { cost: num(res.cost), el: el || null, dmg };
  } catch (e) { err(e); }
  return res;
}
// rb(): once per cast. Mastery XP, chakra refund, instant recast chance.
export function mxp(p, id, base, lvl){
  base = num(base);
  try {
    const pl = W.SL && W.SL.game && W.SL.game.player, J = LASTJ[id];
    if(pl && pl.profile === p && J){
      const ref = mod("nin.refund", p) + (J.el ? mod(`el.${J.el}.refund`, p) : 0);
      if(ref > 0 && J.cost > 0) pl.chakra = Math.min(num(pl.maxChakra, 0), num(pl.chakra) + J.cost * Math.min(.3, ref));
      const dbl = mod("nin.double", p);
      if(dbl > 0 && pl.cool && RNG() < dbl){ pl.cool[id] = 0; toast("Technique ready again", "good"); }
      U.lastJ = J.dmg; U.lastJAt = nowS();
    }
  } catch (e) { err(e); }
  if(!(base > 0)) return base;
  return Math.round(base * (1 + mod("jr.mxp", p) + (num(lvl, 1) < 3 ? mod("jr.early", p) : 0)));
}
export function xp(p, n, src){
  if(!(n > 0) || /^(admin|code|rcode|owner|staff)$/.test(String(src || ""))) return n;
  if(src === "battle" || src === "boss" /*up114*/) try { const pl = W.SL && W.SL.game && W.SL.game.player, k = mod("med.kill", p); if(pl && pl.profile === p && k > 0 && !pl.dead) pl.hp = Math.min(num(pl.maxHp), num(pl.hp) + num(pl.maxHp) * k); } catch (e) {}
  return Math.round(n * (1 + mod("shin.xp", p)));
}
export function ryo(p, n){ n = num(n); return n > 0 ? Math.round(n * (1 + mod("shin.ryo", p))) : n; }

// ---------------------------------------------------------------- the central hit hook (game.js ot)
function powers(g){ return g && g.powers || null; }
export const sageOn = (g) => { const w = powers(g); return !!(w && (num(w.sageT) > 0 || /sage/.test(String(w.form || "")) && w.cloak)); };
export const formOn = (g) => { const w = powers(g); return !!(w && (w.cloak || num(w.sageT) > 0 || num(w.gate) > 0)); };
// up114: the element of an incoming hit. The hit's own tag (bai.js enemy and boss techniques: t.el), else an enemy
// technique takes its caster's element (bai.js t._bai.el). Melee, shuriken / thrown weapons and untagged hits have none.
export function hitEl(t){
  try { if(!t || t.kind === "melee") return null; let e = t.el != null ? t.el : t.element;
    if(e == null && t.kind === "jutsu" && t.from && t.from._bai) e = t.from._bai.el;
    e = typeof e === "string" ? e.toLowerCase() : ""; return D.ELEMENTS.includes(e) ? e : null; } catch (x) { return null; }
}
export function hit(g, e, t, r){
  try {
    if(!g || !t || !Number.isFinite(r)) return r;
    const P = g.player, p = P && P.profile; if(!P || !p || !p.skills || p.skills.v !== SAVE_V) return r;
    const out = t.from === P, inc = e === P; if(!out && !inc) return r;
    const pvp = !!((out && e && e.isDuel) || (inc && t.from && t.from.isDuel));
    const m = (k) => mod(k, p, pvp), now = nowS(); stats.hits++;
    U.lastCombat = now;
    if(out){
      let mul = 1; const melee = t.kind === "melee";
      if(melee){
        const wc = weaponClass(p), fresh = now - U.lastSwing > 3;
        if(fresh) U.drawUntil = now + .05; U.lastSwing = now;
        const counter = now - U.lastBlock < 1, tough = !!(e.blocking || e.isBoss), fin3 = t.knock === 9 && t.launch === 3;
        if(wc === "sword"){
          mul *= 1 + m("ken.dmg");
          if(t.heavy) mul *= 1 + m("ken.heavy");
          if(fin3) mul *= 1 + m("ken.combo");
          if(now <= U.drawUntil) mul *= 1 + m("ken.draw");
          if(counter) mul *= 1 + m("ken.counter");
          if(tough) mul *= 1 + m("ken.pierce");
          if(!t.crit && RNG() < m("ken.crit")){ t.crit = true; mul *= num(P.d && P.d.critMul, 1.75); }
        } else {
          mul *= 1 + m("tai.fist");
          if(wc === "kunai") mul *= 1 + m("buki.kunai");
        }
        if(!P.grounded) mul *= 1 + m("tai.aerial");
        if(counter) mul *= 1 + m("tai.counter");
        if(tough) mul *= 1 + m("tai.breaker");
        if(U.pressT === e && now - U.pressAt < 2) U.press = Math.min(5, U.press + 1); else U.press = 0;
        U.pressT = e; U.pressAt = now;
        mul *= 1 + m("tai.press") * U.press;
        if(P.maxChakra > 0 && P.chakra / P.maxChakra >= .5) mul *= 1 + m("cc.reinforce");
        if(sageOn(g)) mul *= 1 + m("sage.str");
        if(t.launch) t.launch *= 1 + m("tai.launch");
        if(t.knock) t.knock *= 1 + m("tai.knock");
      } else {
        if(t.knock) t.knock *= 1 + m("nin.knock");
        if(e.isBoss) mul *= 1 + m("nin.boss");
        if(sageOn(g)) mul *= 1 + m("sage.jutsu");
        if(RNG() < m("ult.jcrit")){ mul *= 1.5; t.crit = true; }
      }
      if(t.stun > 0) t.stun *= 1 + m("gen.stun");
      if(num(e.stunT) > 0) mul *= 1 + m("gen.vsStun");
      if(e.isBoss) mul *= 1 + m("sen.boss");
      if(num(e.maxHp) > 0 && num(e.hp) / e.maxHp < .3) mul *= 1 + m("sen.hurt");
      if(sageOn(g)) mul *= 1 + m("sage.dmg");
      if(formOn(g)) mul *= 1 + m("ult.form");
      if(now - U.hitAt < 3) U.hits++; else U.hits = 1; U.hitAt = now;
      if(U.hits % 10 === 0) mul *= 1 + m("ult.combo");
      if(now < U.chainUntil) mul *= 1 + m("ult.chain");
      if(now < U.lastUntil) mul *= 1 + m("ult.last");
      mul *= 1 + m("ult.all");
      if(pvp){
        // duels: the whole tree (stat-level bonuses already inside the damage + these) stays under the PvP ceiling
        const statF = melee ? (1 + mod("tai.melee", p)) : (1 + mod("nin.jutsu", p)) * (now - U.lastJAt < 3 ? num(U.lastJ, 1) : 1);
        mul = Math.min(statF * mul, HIT_LIMITS.pvpOutMax) / statF;
      } else mul = Math.min(mul, HIT_LIMITS.outMax);
      r *= mul;
      const ab = m("sage.absorb"); if(ab > 0 && sageOn(g) && !P.dead) P.hp = Math.min(num(P.maxHp), num(P.hp) + r * ab);
      return r;
    }
    // incoming
    if(t.kind !== "domain" && !t.ignoreBlock){
      const ev = Math.min(HIT_LIMITS.evadeMax, m("sen.evade") + (now - U.lastDodge < 1 ? m("gen.mirage") : 0));
      if(ev > 0 && RNG() < ev){ stats.slips++; return null; }
    }
    let keep = 1;
    keep *= 1 - m("def.dr");
    if(num(P.maxHp) > 0 && P.hp / P.maxHp < .3) keep *= 1 - m("def.lowDr");
    if(P.blocking) keep *= 1 - m("def.block");
    if(sageOn(g)) keep *= 1 - m("sage.dr");
    if(t.crit || (t.from && t.from.isBoss)) keep *= 1 - m("sen.danger");
    { const he = hitEl(t); if(he) keep *= 1 - m(`el.${he}.res`); }   // up114: a Ward only against its own element
    if(now < U.lastUntil) keep *= 1 - m("ult.last");
    keep *= 1 - m("ult.all");
    keep = Math.max(1 - (pvp ? HIT_LIMITS.pvpDrMax : HIT_LIMITS.drMax), keep);
    r *= keep;
    if(t.knock) t.knock *= 1 - m("def.knock");
    if(t.stun) t.stun *= (1 - m("gen.res")) * (1 - m("def.stunRes"));
    const sh = m("nin.shield");
    if(sh > 0 && r > 0){ const a = r * sh, c = a * 1.5; if(num(P.chakra) >= c){ P.chakra -= c; r -= a; } }
    return r;
  } catch (x) { err(x); return r; }
}

// ---------------------------------------------------------------- frame tick (game.js, next to slDash.tick)
export function tick(P, dt){
  try {
    const g = P && P.game; if(!P || !g || P !== g.player) return;
    const p = P.profile; if(!p || !p.skills || p.skills.v !== SAVE_V){ U.lastHp = P.hp; return; }
    stats.ticks++; const now = nowS(), m = (k) => mod(k, p); dt = clamp(num(dt), 0, .25);
    if(P.blocking) U.lastBlock = now;
    if(P.state === "dodge") U.lastDodge = now;
    try { const ch = W.slDash && W.slDash.chainOf && W.slDash.chainOf(P); if(ch && ch.act && ch.stage >= 5 && U.chainUntil < now) U.chainUntil = now + 4; } catch (e) {}
    if(P.dead){ U.lastHp = P.hp; return; }
    const maxHp = num(P.maxHp, 0);
    // healing received: any rise above the frame's regeneration is amplified
    if(U.lastHp != null && maxHp > 0){
      const d = num(P.hp) - U.lastHp, exp = num(P.d && P.d.hpRegen) * dt + .5, h = m("med.heal");
      if(h > 0 && d > exp) P.hp = Math.min(maxHp, num(P.hp) + (d - exp + .5) * h);
    }
    if(now - U.lastCombat > 6 && maxHp > 0){ const o = m("med.ooc"); if(o > 0) P.hp = Math.min(maxHp, num(P.hp) + num(P.d && P.d.hpRegen) * o * dt); }
    if(P.blocking){ const b = m("cc.block"); if(b > 0) P.chakra = Math.min(num(P.maxChakra), num(P.chakra) + num(P.d && P.d.chakraRegen) * b * dt); }
    if(maxHp > 0){
      const f = P.hp / maxHp, em = m("med.emerg");
      if(em > 0 && f < .3 && now >= U.emergAt){ P.hp = Math.min(maxHp, P.hp + maxHp * em); U.emergAt = now + 90; toast("Emergency Recovery", "good"); }
      const ls = m("ult.last");
      if(ls > 0 && f < .25 && now >= U.lastCd){ U.lastUntil = now + 8; U.lastCd = now + 60; toast("Last stand", "good"); }
    }
    try { const B = W.__slBlk, n = B && B.stats ? num(B.stats.parries) : 0; if(n > U.parries){ const ph = m("ult.parryHeal"); if(ph > 0 && maxHp > 0) P.hp = Math.min(maxHp, P.hp + maxHp * ph); } U.parries = n; } catch (e) {}
    U.lastHp = num(P.hp);
  } catch (e) { err(e); }
}

// ---------------------------------------------------------------- thrown weapons, sensing, summons, dash
export function volley(p){
  const n = p && p.skills ? (RNG() < mod("buki.multi", p) ? 3 : 1) : 1, crit = !!(p && p.skills) && RNG() < mod("buki.crit", p);
  let mul = 1 + (p && p.skills ? mod("buki.dmg", p) : 0); if(crit) mul *= 1.75;
  return { n, mul, crit };
}
export const buki = (p) => 1 + (p && p.skills ? mod("buki.dmg", p) : 0);
export const save1 = (p) => !!(p && p.skills) && RNG() < mod("buki.save", p);
export function senseR(base){ try { const p = profile(); if(!p || !p.skills) return base; return base + mod("sen.range", p) + (sageOn(game()) ? mod("sage.sense", p) : 0); } catch (e) { return base; } }
export function seeVeil(){ try { const p = profile(); return !!(p && p.skills && mod("sen.veil", p) > 0); } catch (e) { return false; } }
export function summonMod(rt){
  try {
    const p = profile(); if(!rt || !p || !p.skills) return rt; const m = (k) => mod(k, p);
    return { ...rt, cost: Math.max(1, Math.round(num(rt.cost) * (1 - m("sum.cost")))), cd: num(rt.cd) * (1 - m("sum.cd")), dur: num(rt.dur) + m("sum.dur"), dmg: num(rt.dmg) * (1 + m("sum.dmg")),
      aCost: rt.aCost != null ? Math.max(1, Math.round(num(rt.aCost) * (1 - m("sum.aCost")))) : rt.aCost, aCd: rt.aCd != null ? num(rt.aCd) * (1 - m("sum.aCd")) : rt.aCd };
  } catch (e) { err(e); return rt; }
}
let dashDone = null;
export function dashMods(p){
  if(!p || !p.skills) return {};
  return { speed: 1 + mod("mob.flash", p), stam: 1 - mod("mob.chainCost", p), iframes: mod("mob.dashIf", p), window: mod("mob.chainWin", p), recov: 1 - mod("mob.recov", p) };
}
export function installDash(){
  const A = W.slDash; if(!A || dashDone === A) return; dashDone = A;
  const prev = typeof A.modFn === "function" ? A.modFn : null;
  A.modFn = function(pl){
    let o = {}; try { if(prev) o = prev(pl) || {}; } catch (e) {}
    try { const p = pl && pl.profile; if(p && p.skills){ const s = dashMods(p); for(const k of ["speed", "stam", "recov"]) o[k] = (num(o[k], 1) || 1) * s[k]; o.iframes = num(o.iframes) + s.iframes; o.window = num(o.window) + s.window; } } catch (e) {}
    return o;
  };
  A.modFn.__sk103 = true;
}
// block.js (up77): the local player's parry window and guard cost for the duration of that one hit() call
let blkDone = null;
export function installBlock(){
  const B = W.__slBlk; if(!B || typeof B.hit !== "function" || !B.CFG || B.hit.__sk86 || blkDone === B) return !!(B && B.hit && B.hit.__sk86);
  const orig = B.hit;
  const wrapped = function(n, e){
    const d = e && n && e === n.player && e.d;
    if(!d || ((d.parryMul || 1) === 1 && (d.blockCost || 1) === 1)) return orig.apply(this, arguments);
    const C = B.CFG, pw = C.parryWin, cb = C.costBase, cm = C.costMul;
    C.parryWin = pw * Math.min(2.1 /*up114*/, d.parryMul || 1); C.costBase = cb * (d.blockCost || 1); C.costMul = cm * (d.blockCost || 1);
    try { return orig.apply(this, arguments); } finally { C.parryWin = pw; C.costBase = cb; C.costMul = cm; }
  };
  wrapped.__sk86 = true; wrapped.orig = orig; B.hit = wrapped; blkDone = B; return true;
}

// ---------------------------------------------------------------- after a change: stats, HUD, save
export function after(p){
  emit("stats");
  try { const SL = W.SL, pl = SL && SL.game && SL.game.player; if(pl && SL.profile === p && pl.refreshStats) pl.refreshStats(false); } catch (e) {}
  try { const SL = W.SL; SL && SL.profile === p && SL.autosave && SL.autosave(); } catch (e) {}
}

// ---------------------------------------------------------------- effect text
const pct = (v) => { const x = Math.round(v * 1000) / 10; return (Number.isInteger(x) ? x : x.toFixed(1)) + "%"; };
export function fxLine(k, v){
  const e = EFFECTS[k] || { kind: "flat", label: k };
  switch (e.kind){
    case "attr": return `+${v} ${e.label}`;
    case "pct": return `+${pct(v)} ${e.label}`;
    case "neg": return `-${pct(v)} ${e.label}`;
    case "chance": return `${pct(v)} ${e.label}`;
    case "stack": return `+${pct(v)} ${e.label}`;
    case "sec": return `+${Math.round(v * 100) / 100} s ${e.label}`;
    case "m": return `+${Math.round(v * 10) / 10} m ${e.label}`;
    case "perlvl": return `+${pct(v)} ${e.label}`;
    case "flag": return e.label;
    default: return `+${Math.round(v * 100) / 100} ${e.label}`;
  }
}
export function fxText(fx, ranks = 1){ return Object.entries(fx || {}).map(([k, v]) => fxLine(k, v * ranks)).join(" · "); }

// ---------------------------------------------------------------- the window (skilltree_ui.js) and the Stats tab card
import * as UI from "./skilltree_ui.js?v=up103c";
export const tile = String.fromCodePoint(127795);
const API = { VERSION, DATA: D, RULES, RL, stats, U, sync, stat, jutsu, hit, tick, xp, ryo, mxp, volley, buki, save1, senseR, seeVeil, summonMod, dashMods, installDash, installBlock,
  mod, raw, available, earned, canBuy, buy, buyAttr, respec, respecCost, revert, nodeState, visibility, fxText, fxLine, hitEl, sageTier, gateOk, active, weaponClass, jclass,
  builds, saveBuild, renameBuild, deleteBuild, switchBuild, canSwitch, checkSet, summarize, compareBuilds, presetNodes, applyPreset, inCombat, setRandom, migrate, after, emit, toast, rankOf, reqMet, tile,
  canLearn, learn, jutsuOwned, jutsuHow, jutsuSpent, knows, jutsuDef: (id) => { try { const c = ctx(); return c && c.JUTSU && c.JUTSU[id] || null; } catch (e) { return null; } },
  sageOn, formOn };
/*qj251*/if(!globalThis.__SLnoSkills){
UI.bind(API);
Object.assign(API, { open: UI.open, close: UI.close, toggle: UI.toggle, key: UI.key, isOpen: UI.isOpen, select: UI.select, claim: UI.claim, statsPanel: UI.statsPanel, _ui: UI._ui, describe: UI.describeNode, nodeAt: UI.nodeAt, screenOf: UI.screenOf });
W.SLSkills = API;
try { const p = profile(); if(p){ sync(p); const pl = W.SL.game && W.SL.game.player; pl && pl.refreshStats && pl.refreshStats(false); } } catch (e) {}
}/*/qj251*/
export const open = UI.open, close = UI.close, key = UI.key, isOpen = UI.isOpen, select = UI.select, statsPanel = UI.statsPanel;
export default API;
