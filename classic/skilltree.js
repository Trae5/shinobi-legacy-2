// skilltree.js - Shinobi Legacy: Remastered, up86 "Skill Tree" (replaces the old STR / CHAKRA / AGI / VIT point spending).
// Loaded from index.html as <script type="module" src="skilltree.js?v=up86b">. Installs globalThis.SLSkills, which a few
// small, unique hooks in game.js call (each falls back to the old behaviour when this module is missing):
//   sync(profile)                 end of bs() (the save sanitizer): migration, validation, attributes from the tree
//   stat(derived, profile)        in Oo() (the stat builder), after gear / clan / eyes / jx, before owner overrides
//   jutsu(profile, id, res, el)   end of ss() (jutsu cost / cooldown / damage)
//   xp(profile, n, src)           start of Kt() (XP gain)       mxp(profile, id, base, lvl)   rb() (mastery XP per cast)
//   ryo(profile, n)               enemy kill ryo and mission ryo
//   buyAttr(profile, attr, n)     eb() (the old "spend points on an attribute" call) buys along that attribute's ladder
//   open() / key() / statsPanel() the Skill Tree window, the Stats key (C by default), the Stats tab card
// Save: profile.skills = { v, nodes:{id:rank}, spent, bank, base, snap, ms, free, rev, at } (additive), plus a one-time
// backup of the old stat block in profile.statsLegacy. profile.attrs and profile.points keep their meaning (attrs are
// now derived from the tree, points are the unspent Skill Points), so every formula, the up84 aura, PvP, cloud saves
// and the server keep working on the same fields.
import * as D from "./skilltree_data.js?v=up86b";
export { D as DATA };
export const VERSION = "sk86.2";   // up86b: the window takes the mouse (pointer-events / pointer lock)
const W = globalThis;
const { TREES, NODES, EFFECTS, ECON, ATTR_LADDER, ATTR_NAMES, parseReq, JUTSU_LIMITS, SAVE_V } = D;
const ATTRS = ["str", "chk", "agi", "vit"];
const ORDER = TREES.flatMap(T => T.nodes.map(n => n.id));
export const stats = { syncs: 0, migrations: 0, validations: 0, absorbed: 0, buys: 0, respecs: 0, errors: 0, lastErr: "" };

// ---------------------------------------------------------------- helpers
const num = (v, d = 0) => { v = Number(v); return Number.isFinite(v) ? v : d; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const capPts = () => { try { const c = W.SL && W.SL.caps && W.SL.caps.points; return c > 0 ? c : ECON.pointsCap; } catch (e) { return ECON.pointsCap; } };
const capAttr = () => { try { const c = W.SL && W.SL.caps && W.SL.caps.attr; return c > 0 ? c : 999; } catch (e) { return 999; } };
const ctx = () => { try { return typeof W.__SL2cctx === "function" ? W.__SL2cctx() : null; } catch (e) { return null; } };
function emit(k, v){ try { const c = ctx(); c && c.bus && c.bus.emit(k, v); } catch (e) {} }
function toast(text, kind = "good"){ emit("toast", { text, kind }); }
const costOf = (n, ranks) => (n ? n.cost : 1) * ranks;
const rankOf = (S, id) => Math.max(0, Math.floor(num(S && S.nodes && S.nodes[id])));
function reqMet(S, n){ for(const r of n.req){ const q = parseReq(r); if(rankOf(S, q.id) < q.rank) return false; } return true; }

// ---------------------------------------------------------------- totals (cached per skills object + rev)
const TOT = new WeakMap();
function totals(p){
  const S = p && p.skills; if(!S || typeof S !== "object") return {};
  const c = TOT.get(S); if(c && c.rev === S.rev) return c.t;
  const t = {};
  for(const id of ORDER){ const r = rankOf(S, id); if(!r) continue; const n = NODES[id]; for(const k in n.fx) t[k] = (t[k] || 0) + n.fx[k] * r; }
  TOT.set(S, { rev: S.rev, t }); return t;
}
export function raw(key, p){ p = p || (W.SL && W.SL.profile); return num(totals(p)[key]); }
// The one multiplier API: total of an effect key over the profile's unlocked nodes, capped (PvP fairness).
export function mod(key, p){ const v = raw(key, p), e = EFFECTS[key]; return e ? clamp(v, 0, e.cap) : 0; }
function bump(S){ S.rev = (num(S.rev) | 0) + 1; }

// ---------------------------------------------------------------- SP pool (profile.points, overflow above the cap in skills.bank)
export function available(p){ return Math.max(0, Math.floor(num(p.points))) + Math.max(0, Math.floor(num(p.skills && p.skills.bank))); }
function addSP(p, n){
  n = Math.max(0, Math.floor(num(n))); if(!n) return;
  const S = p.skills, cap = capPts(), pts = Math.max(0, Math.floor(num(p.points))), room = Math.max(0, cap - pts), a = Math.min(room, n);
  p.points = pts + a; if(n > a) S.bank = Math.max(0, Math.floor(num(S.bank))) + (n - a);
}
function takeSP(p, n){
  const S = p.skills; let b = Math.max(0, Math.floor(num(S.bank))); const fromB = Math.min(b, n); S.bank = b - fromB;
  p.points = Math.max(0, Math.floor(num(p.points)) - (n - fromB));
}
function bankFlow(p){
  const S = p.skills, b = Math.max(0, Math.floor(num(S.bank))); if(!b) { S.bank = 0; return; }
  const cap = capPts(), pts = Math.max(0, Math.floor(num(p.points))), mv = Math.min(b, Math.max(0, cap - pts));
  if(mv){ p.points = pts + mv; S.bank = b - mv; }
}
export const earned = (p) => available(p) + Math.max(0, Math.floor(num(p.skills && p.skills.spent)));

// ---------------------------------------------------------------- attribute ladders
function ladderAdd(S, k, n){ // add n ranks to attribute k's ladder (I first), ignoring level gates (migration / absorb); returns added
  let left = n;
  for(const id of ATTR_LADDER[k]){ if(left <= 0) break; const N = NODES[id], r = rankOf(S, id), room = N.max - r; if(room <= 0) continue; const a = Math.min(room, left); S.nodes[id] = r + a; left -= a; }
  return n - left;
}
function ladderRemove(S, k, n){ // take n ranks off the top of attribute k's ladder; returns removed
  let left = n; const L = ATTR_LADDER[k];
  for(let i = L.length - 1; i >= 0 && left > 0; i--){ const id = L[i], r = rankOf(S, id); if(!r) continue; const a = Math.min(r, left); if(r - a) S.nodes[id] = r - a; else delete S.nodes[id]; left -= a; }
  return n - left;
}
function derive(p){
  const S = p.skills, t = totals(p), cap = capAttr();
  for(const k of ATTRS){ const v = clamp(Math.round(num(S.base[k], 1) + num(t["attr." + k])), 0, cap); p.attrs[k] = v; S.snap[k] = v; }
}

// ---------------------------------------------------------------- migration / validation / absorb / milestones
function migrate(p){
  const a = p.attrs || {}, cap = capAttr();
  if(!p.statsLegacy || typeof p.statsLegacy !== "object")
    p.statsLegacy = { v: 1, at: Date.now(), attrs: Object.fromEntries(ATTRS.map(k => [k, num(a[k], 1)])), points: Math.floor(num(p.points)), level: Math.floor(num(p.level, 1)), reb: Math.floor(num(p.reb)) };
  const S = p.skills = { v: SAVE_V, nodes: {}, spent: 0, bank: 0, base: {}, snap: {}, ms: { r: Math.floor(num(p.reb)), l: 0 }, free: 1, rev: 1, at: Date.now(), mig: {} };
  for(const k of ATTRS){
    const v = clamp(Math.round(num(a[k], 1)), 0, cap), base = Math.min(1, v), rest = v - base;
    S.base[k] = base; const put = ladderAdd(S, k, rest); S.mig[k] = put; S.spent += put;
    if(put < rest) addSP(p, rest - put);   // never happens with the 998-rank ladders, kept for safety
  }
  S.migrating = true; stats.migrations++;
  return S;
}
function stripCost(S, excess){ // tampered save: take ranks off (capstones first, attribute ladders last) until it fits
  const ids = ORDER.slice().reverse().sort((x, y) => (NODES[x].attr ? 1 : 0) - (NODES[y].attr ? 1 : 0));
  for(const id of ids){ if(excess <= 0) break; const n = NODES[id], r = rankOf(S, id); if(!r) continue; const k = Math.min(r, Math.ceil(excess / n.cost)); if(r - k) S.nodes[id] = r - k; else delete S.nodes[id]; excess -= k * n.cost; }
}
function costNow(S){ let c = 0; for(const id of Object.keys(S.nodes)) if(NODES[id]) c += costOf(NODES[id], rankOf(S, id)); return c; }
function validate(p){
  const S = p.skills; stats.validations++;
  if(!S.nodes || typeof S.nodes !== "object" || Array.isArray(S.nodes)) S.nodes = {};
  for(const k of ["spent", "bank"]) S[k] = Math.max(0, Math.floor(num(S[k])));
  if(!S.base || typeof S.base !== "object") S.base = {}; for(const k of ATTRS) S.base[k] = clamp(Math.round(num(S.base[k], 1)), 0, 1);
  if(!S.snap || typeof S.snap !== "object") S.snap = {};
  S.free = Math.max(0, Math.floor(num(S.free)));
  for(const id of Object.keys(S.nodes)){                         // unknown ids, bad ranks, ranks above max
    const n = NODES[id], r = Math.floor(num(S.nodes[id]));
    if(!n || !(r > 0)) { delete S.nodes[id]; continue; }
    S.nodes[id] = Math.min(n.max, r);
  }
  for(let guard = 0; guard < 50; guard++){                         // a node whose prerequisites are gone is refunded
    let changed = false;
    for(const id of Object.keys(S.nodes)) if(!reqMet(S, NODES[id])) { delete S.nodes[id]; changed = true; }
    if(!changed) break;
  }
  let c = costNow(S);
  if(c > S.spent){ stripCost(S, c - S.spent); for(let g = 0; g < 50; g++){ let ch = false; for(const id of Object.keys(S.nodes)) if(!reqMet(S, NODES[id])) { delete S.nodes[id]; ch = true; } if(!ch) break; } c = costNow(S); S.spent = c; }
  else if(c < S.spent){ addSP(p, S.spent - c); S.spent = c; }   // refund what was dropped
  bump(S);
}
function absorb(p){ // attributes raised or lowered outside the tree (an old client's stat UI, the owner panel): keep the tree in step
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
  for(const M of ECON.milestones) if(M > num(S.ms.l) && M <= lv) { got += ECON.milestoneSP; last = M; }
  if(lv > num(S.ms.l)) S.ms.l = lv;
  if(got){ addSP(p, got); S.msGot = Math.floor(num(S.msGot)) + got; if(!S.migrating) toast(`Level ${last} milestone: +${got} Skill Points`); }
}

// ---------------------------------------------------------------- the save hook
export function sync(p){
  if(!p || typeof p !== "object") return p;
  try {
    stats.syncs++;
    if(!p.attrs || typeof p.attrs !== "object") p.attrs = { str: 1, chk: 1, agi: 1, vit: 1 };
    p.points = Math.max(0, Math.floor(num(p.points)));
    let S = p.skills;
    if(S && typeof S === "object" && num(S.v) > SAVE_V) return p;          // a newer build's save: leave it alone
    let fresh = false;
    if(!S || typeof S !== "object" || S.v !== SAVE_V){ S = migrate(p); fresh = true; }
    if(!VALID.has(S)){ validate(p); VALID.add(S); }
    absorb(p); derive(p); milestones(p); bankFlow(p);
    if(fresh){ delete S.migrating; Object.defineProperty(S, "_fresh", { value: true, enumerable: false, configurable: true }); }
    installBlock();
  } catch (e) { stats.errors++; stats.lastErr = String(e && e.message || e); }
  return p;
}
const VALID = new WeakSet();

// ---------------------------------------------------------------- buying / respec
export function nodeState(p, id){
  const S = p.skills, n = NODES[id]; if(!n) return "locked";
  const r = rankOf(S, id); if(r >= n.max) return "maxed"; if(r > 0) return "unlocked";
  return reqMet(S, n) && num(p.level, 1) >= n.lvl ? "available" : "locked";
}
export function canBuy(p, id, want = 1){
  sync(p); const S = p.skills, n = NODES[id];
  if(!n) return { ok: false, why: "Unknown skill" };
  if(S.v !== SAVE_V) return { ok: false, why: "This save belongs to a newer version" };
  const r = rankOf(S, id); if(r >= n.max) return { ok: false, why: "Already maxed" };
  for(const q of n.req.map(parseReq)) if(rankOf(S, q.id) < q.rank) return { ok: false, why: `Needs ${NODES[q.id] ? NODES[q.id].name : q.id}${q.rank > 1 ? " at rank " + q.rank : ""}` };
  if(num(p.level, 1) < n.lvl) return { ok: false, why: `Reach level ${n.lvl}` };
  const have = available(p), k = Math.min(Math.max(1, Math.floor(num(want, 1))), n.max - r, Math.floor(have / n.cost));
  if(!(k >= 1)) return { ok: false, why: `Needs ${n.cost} Skill Point${n.cost > 1 ? "s" : ""} (you have ${have})`, cost: n.cost };
  return { ok: true, n: k, cost: k * n.cost, rank: r };
}
export function buy(p, id, want = 1){
  const c = canBuy(p, id, want); if(!c.ok) return c;
  const S = p.skills; takeSP(p, c.cost); S.nodes[id] = c.rank + c.n; S.spent += c.cost; bump(S); derive(p); stats.buys++;
  return { ok: true, n: c.n, cost: c.cost, rank: c.rank + c.n };
}
export function buyAttr(p, attr, want = 1){ // eb() compatibility: spend along the attribute's ladder (I, II, III)
  if(!p || !ATTR_LADDER[attr]) return false;
  let left = Math.max(0, Math.floor(num(want))), any = false;
  for(const id of ATTR_LADDER[attr]){ if(left <= 0) break; const r = buy(p, id, left); if(r.ok){ left -= r.n; any = true; } }
  if(any) after(p);
  return any;
}
export const respecCost = (p) => (p.skills && p.skills.free > 0) ? 0 : D.respecCost(p.level);
export function respec(p){
  sync(p); const S = p.skills, cost = respecCost(p);
  if(cost > 0 && num(p.ryo) < cost) return { ok: false, why: `Respec costs ${cost.toLocaleString()} ryo` };
  if(!S.spent && !Object.keys(S.nodes).length) return { ok: false, why: "Nothing to refund yet" };
  const refund = S.spent; S.nodes = {}; S.spent = 0; if(cost > 0) p.ryo = num(p.ryo) - cost; else S.free = Math.max(0, S.free - 1);
  addSP(p, refund); bump(S); derive(p); stats.respecs++;
  if(cost > 0) emit("ryo");
  return { ok: true, refund, cost };
}
// Owner tool: put the old stat block back (attrs + points, plus any Skill Points earned since), for a rollback.
export function revert(p){
  const L = p && p.statsLegacy; if(!L || !p.skills) return false;
  const gained = Math.max(0, earned(p) - (num(L.points) + ATTRS.reduce((s, k) => s + Math.max(0, num(L.attrs[k], 1) - 1), 0)));
  p.attrs = { ...L.attrs }; p.points = Math.min(capPts(), Math.floor(num(L.points) + gained)); delete p.skills; return true;
}

// ---------------------------------------------------------------- game hooks
const fin = (v, d) => Number.isFinite(v) ? v : d;
export function stat(r, p){
  try {
    if(!r || !p || !p.skills || p.skills.v !== SAVE_V) return r;
    const m = (k) => mod(k, p);
    r.meleeMul = fin(r.meleeMul * (1 + m("tai.melee")), r.meleeMul);
    r.crit = fin(r.crit + m("tai.crit"), r.crit);
    r.critMul = 1.75 * (1 + m("tai.critDmg"));
    r.atkT = fin((r.atkT || 1) * (1 - m("tai.combo")), 1);
    r.heavyMul = 1 + m("tai.heavy"); r.finMul = 1 + m("tai.finisher");
    r.blockCost = 1 - m("tai.guard"); r.parryMul = 1 + m("tai.parry");
    r.armor = fin(r.armor + m("tai.armor"), r.armor);
    r.maxChakra = fin(Math.round(r.maxChakra * (1 + m("nin.chakra"))), r.maxChakra);
    r.chakraRegen = fin(r.chakraRegen * (1 + m("nin.regen")), r.chakraRegen);
    r.jutsuMul = fin(r.jutsuMul * (1 + m("nin.jutsu")), r.jutsuMul);
    r.speed = fin(r.speed * (1 + m("shin.speed")), r.speed);
    r.maxStamina = fin(Math.round(r.maxStamina * (1 + m("shin.stamina"))), r.maxStamina);
    r.staminaRegen = fin(r.staminaRegen * (1 + m("shin.stamRegen")), r.staminaRegen);
    r.dodgeCost = fin((r.dodgeCost ?? 20) * (1 - m("shin.dodge")), r.dodgeCost ?? 20);
    r.dodgeIframes = fin((r.dodgeIframes || 0) + m("shin.iframes"), r.dodgeIframes);
    r.jumpMul = fin((r.jumpMul || 1) * (1 + m("shin.jump")), 1);
    r.dashMul = fin((r.dashMul || 1) * (1 + m("shin.dash")), 1);
    r.maxHp = fin(Math.round(r.maxHp * (1 + m("shin.hp"))), r.maxHp);
    r.hpRegen = fin((r.hpRegen || 0) + m("shin.hpRegen"), r.hpRegen);
    r.skills = { sp: available(p), spent: num(p.skills.spent) };
  } catch (e) { stats.errors++; stats.lastErr = String(e && e.message || e); }
  return r;
}
export function jutsu(p, id, res, el){
  try {
    if(!res || !p || !p.skills || p.skills.v !== SAVE_V) return res;
    const lvl = Math.max(1, num(res.mastery && res.mastery.lvl, 1)), m = (k) => mod(k, p);
    let dmg = 1 + m("jr.lvdmg") * (lvl - 1) + (lvl >= 3 ? m("jr.adept") : 0) + (lvl >= 10 ? m("jr.grand") : 0);
    if(el) dmg += m("nin." + el) + m("nin.elall");
    dmg = Math.min(JUTSU_LIMITS.dmgMax, dmg);
    const cost = Math.max(JUTSU_LIMITS.costMin, (1 - m("nin.cost")) * (lvl >= 5 ? 1 - m("jr.expert") : 1));
    const cd = Math.max(JUTSU_LIMITS.cdMin, (1 - m("nin.cd")) * (1 - m("jr.lvcd") * (lvl - 1)) * (lvl >= 7 ? 1 - m("jr.master") : 1));
    if(cost < 1 && res.cost > 0) res.cost = Math.max(1, Math.round(res.cost * cost));
    if(cd < 1 && res.cooldown > 0) res.cooldown = Math.round(res.cooldown * cd * 10) / 10;
    if(dmg > 1){ res.damage = Math.round(num(res.damage) * dmg); res.scale = num(res.scale, 1) * dmg; }
    res.skill = { dmg, cost, cd };
  } catch (e) { stats.errors++; stats.lastErr = String(e && e.message || e); }
  return res;
}
export function xp(p, n, src){ if(!(n > 0) || /^(admin|code|rcode|owner)$/.test(String(src || ""))) return n; return Math.round(n * (1 + mod("shin.xp", p))); }
export function ryo(p, n){ n = num(n); return n > 0 ? Math.round(n * (1 + mod("shin.ryo", p))) : n; }
export function mxp(p, id, base, lvl){ base = num(base); if(!(base > 0)) return base; return Math.round(base * (1 + mod("jr.mxp", p) + (num(lvl, 1) < 3 ? mod("jr.early", p) : 0))); }

// block.js (up77) reads its parry window and guard cost from one shared CFG; the local player's tree scales them for the
// duration of that one hit() call only (NPCs and remote players are untouched).
let blkDone = null;
export function installBlock(){
  const B = W.__slBlk; if(!B || typeof B.hit !== "function" || !B.CFG || B.hit.__sk86 || blkDone === B) return !!(B && B.hit && B.hit.__sk86);
  const orig = B.hit;
  const wrapped = function(n, e, t, r, s){
    const d = e && n && e === n.player && e.d;
    if(!d || ((d.parryMul || 1) === 1 && (d.blockCost || 1) === 1)) return orig.apply(this, arguments);
    const C = B.CFG, pw = C.parryWin, cb = C.costBase, cm = C.costMul;
    C.parryWin = pw * (d.parryMul || 1); C.costBase = cb * (d.blockCost || 1); C.costMul = cm * (d.blockCost || 1);
    try { return orig.apply(this, arguments); } finally { C.parryWin = pw; C.costBase = cb; C.costMul = cm; }
  };
  wrapped.__sk86 = true; wrapped.orig = orig; B.hit = wrapped; blkDone = B; return true;
}

// ---------------------------------------------------------------- after a change: stats, HUD, save
function after(p){
  emit("stats");
  try { const SL = W.SL, pl = SL && SL.game && SL.game.player; if(pl && SL.profile === p && pl.refreshStats) pl.refreshStats(false); } catch (e) {}
  try { const SL = W.SL; SL && SL.profile === p && SL.autosave && SL.autosave(); } catch (e) {}
}

// ---------------------------------------------------------------- effect text
const pct = (v) => { const x = Math.round(v * 1000) / 10; return (Number.isInteger(x) ? x : x.toFixed(1)) + "%"; };
export function fxText(fx, ranks = 1){
  return Object.entries(fx).map(([k, v]) => {
    const e = EFFECTS[k] || { kind: "flat", label: k }, t = v * ranks;
    switch (e.kind){
      case "attr": return `+${t} ${e.label}`;
      case "pct": return `+${pct(t)} ${e.label}`;
      case "neg": return `-${pct(t)} ${e.label}`;
      case "sec": return `+${Math.round(t * 100) / 100} s ${e.label}`;
      case "perlvl": return `+${pct(t)} ${e.label}`;
      default: return `+${Math.round(t * 100) / 100} ${e.label}`;
    }
  }).join(" · ");
}

// ---------------------------------------------------------------- DOM helpers
const DOC = () => W.document;
function el(tag, a, ...kids){
  const e = DOC().createElement(tag);
  if(a) for(const [k, v] of Object.entries(a)){
    if(v == null || v === false) continue;
    if(k === "class") e.className = v; else if(k === "style") Object.assign(e.style, v); else if(k === "html") e.innerHTML = v;
    else if(k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? "" : String(v));
  }
  for(const c of kids.flat()) if(c != null && c !== false) e.append(typeof c === "string" || typeof c === "number" ? String(c) : c);
  return e;
}
// up86b: while the window is open the game counts it as a menu (SL.menuOpen, input off) and the cursor is free.
// The game's controls refuse to (re)lock the canvas while SL.menuOpen is set, and drop a lock that appears anyway.
function claim(){
  if(!isOpen()) return;
  const SL = W.SL; if(!SL) return;
  SL.menuOpen = true;
  try { if(SL.input){ if(SL.input.enabled) SL.input.enabled = false; SL.input.dragging = false; SL.input.wantLock = false; SL.input.releaseLock && SL.input.releaseLock(); } } catch (e) {}
  try { const d = DOC(); if(d && d.pointerLockElement && d.exitPointerLock) d.exitPointerLock(); } catch (e) {}
  try { const h = DOC().getElementById("lookHint"); h && h.classList && h.classList.remove("show"); } catch (e) {}
}
function onLock(){ if(isOpen()) claim(); }
const SVGNS = "http://www.w3.org/2000/svg";
function sv(tag, a){ const e = DOC().createElementNS(SVGNS, tag); for(const [k, v] of Object.entries(a || {})) e.setAttribute(k, String(v)); return e; }
const isBw = () => { try { const SL = W.SL; return !!(SL && SL.bw && SL.bw.active) || !!(DOC().body && DOC().body.classList && DOC().body.classList.contains("bwOn")); } catch (e) { return false; } };
const mobileNow = () => { const w = num(W.innerWidth, 1280), h = num(W.innerHeight, 800); return w <= 760 || h <= 500; };
const reduced = () => { try { return !!(W.matchMedia && W.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { return false; } };
const later = (fn, ms) => { try { return W.setTimeout(fn, ms); } catch (e) { return 0; } };
export const tile = String.fromCodePoint(127795);   // the tree emoji used by the game menu tile and the menu wheel

function ensureCss(){
  const d = DOC(); if(!d || !d.head || d.getElementById("skCss")) return;
  let href = "skilltree.css?v=up86b"; try { href = new URL("skilltree.css?v=up86b", import.meta.url).href; } catch (e) {}
  d.head.append(el("link", { id: "skCss", rel: "stylesheet", href }));
}

// ---------------------------------------------------------------- the window
let UI = null;
export const isOpen = () => !!(UI && UI.open);
function profile(){ return W.SL && W.SL.profile; }
export function open(cat){
  const SL = W.SL, p = profile(); if(!SL || !p || !DOC()) return false;
  if(isBw()){ toast("The Skill Tree opens in the Shinobi world", "warn"); return false; }
  if(isOpen()){ if(cat) setCat(cat); return true; }
  try { const gm = DOC().querySelector("#gameMenu"); if(gm && SL.closeMenu){ SL.closeMenu(); gm.remove && gm.remove(); } } catch (e) {}
  sync(p); ensureCss();
  UI = { open: true, cat: cat || (UI && UI.cat) || "tai", sel: null, s: 1, tx: 0, ty: 0, ptr: new Map(), confirm: 0 };
  if(!TREES.some(T => T.id === UI.cat)) UI.cat = "tai";
  build();
  claim();
  for(const t of ["keydown", "keyup", "keypress"]) W.addEventListener(t, onKey, true);
  W.addEventListener("resize", onResize);
  DOC().addEventListener("pointerlockchange", onLock);
  hookBus();
  return true;
}
export function close(){
  if(!UI || !UI.open) return false;
  UI.open = false; try { UI.root.remove(); } catch (e) {}
  for(const t of ["keydown", "keyup", "keypress"]) W.removeEventListener(t, onKey, true);
  W.removeEventListener("resize", onResize);
  try { DOC().removeEventListener("pointerlockchange", onLock); } catch (e) {}
  const SL = W.SL;
  if(SL){ SL.menuOpen = false; try { if(SL.input && !DOC().querySelector(".modal.show")) SL.input.enabled = true; } catch (e) {} after(SL.profile); }
  return true;
}
export function toggle(cat){ return isOpen() ? close() : open(cat); }
// The Stats key (C by default) and the Stats menu entries open the tree. Returns true when it handled the key.
export function key(){
  if(isOpen()) { close(); return true; }
  const SL = W.SL; if(!SL || !SL.playing || isBw()) return false;
  try { for(const m of DOC().querySelectorAll(".modal.show")) if(m.id !== "gameMenu") return false; } catch (e) {}
  return open();
}
function statsKeyCode(){ try { const k = W.SL && W.SL.settings && W.SL.settings.keys; return (k && k.stats) || "KeyC"; } catch (e) { return "KeyC"; } }
function onKey(ev){
  if(!isOpen()) return;
  claim();
  ev.stopImmediatePropagation && ev.stopImmediatePropagation(); ev.stopPropagation && ev.stopPropagation();
  if(ev.type !== "keydown") return;
  const k = ev.key, c = ev.code;
  if(k === "Escape" || c === "Escape" || (c && c === statsKeyCode())){ ev.preventDefault && ev.preventDefault(); close(); return; }
  const i = TREES.findIndex(T => T.id === UI.cat);
  if(k === "q" || k === "Q" || c === "KeyQ") setCat(TREES[(i + TREES.length - 1) % TREES.length].id);
  else if(k === "e" || k === "E" || c === "KeyE") setCat(TREES[(i + 1) % TREES.length].id);
  else if(/^[1-9]$/.test(String(k)) && TREES[+k - 1]) setCat(TREES[+k - 1].id);
}
function onResize(){ if(!isOpen()) return; const m = mobileNow(); if(m !== UI.mobile){ UI.mobile = m; UI.root.classList.toggle("skMobile", m); fit(); } }
let busHooked = false;
function hookBus(){
  if(busHooked) return; const c = ctx(); if(!c || !c.bus || !c.bus.on) return; busHooked = true;
  const re = () => { if(isOpen() && !UI.busy) later(() => { if(isOpen()) renderAll(); }, 0); };
  try { c.bus.on("levelup", re); c.bus.on("rebirth", re); } catch (e) {}
}

function build(){
  const T = curTree();
  const root = el("div", { id: "slSkills", class: "sk" + (reduced() ? " skReduced" : ""), role: "dialog", "aria-modal": "true", "aria-label": "Skill Tree", "data-cat": UI.cat });
  // up86b: #ui (the HUD layer this mounts in) is pointer-events:none, which every child inherits; set it inline so the
  // window takes clicks even before skilltree.css has loaded. A press anywhere in it also re-claims the mouse.
  root.style.pointerEvents = "auto";
  root.addEventListener("pointerdown", claim, true); root.addEventListener("mousedown", claim, true);
  UI.mobile = mobileNow(); root.classList.toggle("skMobile", UI.mobile);
  const fx = el("div", { class: "skFx", "aria-hidden": "true" });
  if(!reduced()) for(let i = 0; i < 26; i++) fx.append(el("i", { style: { left: ((i * 37 + 11) % 97) + "%", top: ((i * 53 + 7) % 93) + "%", animationDelay: (-(i * .71) % 9).toFixed(2) + "s", animationDuration: (7 + i % 5) + "s" } }));
  const head = el("header", { class: "skHead" },
    el("div", { class: "skTitle" }, el("b", {}, "SKILL TREE"), el("span", { class: "skSub" }, "Shinobi progression")),
    UI.spEl = el("div", { class: "skSPTop", "aria-live": "polite" }),
    el("button", { class: "skX", "aria-label": "Close skill tree", "data-skclose": "1", onclick: () => close() }, "\u2715"));
  UI.nav = el("nav", { class: "skNav", "aria-label": "Progression" });
  UI.wrap = el("div", { class: "skWrap" });
  UI.stage = el("div", { class: "skStage" });
  UI.wrap.append(UI.stage);
  const zoom = el("div", { class: "skZoom" },
    el("button", { "aria-label": "Zoom in", "data-zoom": "in", onclick: () => zoomBy(1.2) }, "+"),
    el("button", { "aria-label": "Zoom out", "data-zoom": "out", onclick: () => zoomBy(1 / 1.2) }, "\u2212"),
    el("button", { "aria-label": "Fit tree", "data-zoom": "fit", onclick: () => fit() }, "\u2922"));
  UI.view = el("section", { class: "skView", "aria-label": "Skill tree" }, el("div", { class: "skTreeHead" }), UI.wrap, zoom);
  UI.info = el("aside", { class: "skInfo", "aria-label": "Selected skill", "aria-live": "polite" });
  UI.cats = el("nav", { class: "skCats", role: "tablist", "aria-label": "Skill categories" });
  root.append(el("div", { class: "skBg", "aria-hidden": "true" }), fx, head, el("div", { class: "skMain" }, UI.nav, UI.view, UI.info), UI.cats);
  UI.root = root;
  panZoom();
  (DOC().getElementById("ui") || DOC().body).append(root);
  renderAll(); fit();
  void T;
}
const curTree = () => TREES.find(T => T.id === UI.cat) || TREES[0];
function setCat(id){
  if(!isOpen() || !TREES.some(T => T.id === id) || UI.cat === id) return;
  UI.cat = id; UI.sel = null; UI.root.setAttribute("data-cat", id);
  UI.stage.classList.remove("skSwap"); void UI.stage.offsetWidth; UI.stage.classList.add("skSwap");
  later(() => UI && UI.stage && UI.stage.classList.remove("skSwap"), 450);
  renderAll(); fit();
}
export function select(id){
  if(!isOpen() || !NODES[id]) return;
  if(NODES[id].tree !== UI.cat) setCat(NODES[id].tree);
  UI.sel = id; UI.confirm = 0;
  for(const b of UI.stage.querySelectorAll(".skNode")) b.classList.toggle("skSel", b.getAttribute("data-node") === id);
  renderInfo(); if(UI.mobile) UI.info.classList.add("open");
}
function renderAll(){ if(!isOpen()) return; UI.busy = true; try { renderTop(); renderNav(); renderTree(); renderInfo(); renderCats(); } finally { UI.busy = false; } }
function renderTop(){
  const p = profile(); UI.spEl.textContent = "";
  UI.spEl.append(el("b", {}, String(available(p))), el("span", {}, " Skill Points"));
}
function treeProg(p, T){ let u = 0, sp = 0; for(const n of T.nodes){ const r = rankOf(p.skills, n.id); if(r) u++; sp += costOf(n, r); } return { u, n: T.nodes.length, sp }; }
function renderNav(){
  const p = profile(), S = p.skills, nav = UI.nav; nav.textContent = "";
  nav.append(el("div", { class: "skWho" }, el("b", {}, String(p.name || "Shinobi")), el("span", {}, "Level " + Math.floor(num(p.level, 1)) + (num(p.reb) ? " · Rebirth " + Math.floor(num(p.reb)) : ""))));
  nav.append(el("div", { class: "skPts" }, el("b", { "data-sp": "1" }, String(available(p))), el("span", {}, "Skill Points to spend"), el("small", {}, `Earned ${earned(p)} · Spent ${num(S.spent)}`)));
  nav.append(el("div", { class: "skAttrs" }, ...ATTRS.map(k => el("div", { class: "skAttr", "data-attr": k }, el("span", {}, ATTR_NAMES[k]), el("b", {}, String(p.attrs[k]))))));
  const list = el("div", { class: "skCatList" });
  for(const T of TREES){
    const g = treeProg(p, T);
    list.append(el("button", { class: "skCatRow" + (T.id === UI.cat ? " on" : ""), "data-catrow": T.id, style: { "--c": T.color }, onclick: () => setCat(T.id) },
      el("span", { class: "skCatIc", html: D.iconSvg({ g: T.glyph }) }), el("span", { class: "skCatNm" }, T.name),
      el("small", {}, `${g.u}/${g.n} · ${g.sp} SP`), el("i", { class: "skBar" }, el("i", { style: { width: Math.round(g.u / g.n * 100) + "%" } }))));
  }
  nav.append(list);
  const cost = respecCost(p);
  nav.append(el("button", { class: "skRespec" + (UI.confirm === -1 ? " warn" : ""), "data-respec": "1", onclick: onRespec },
    UI.confirm === -1 ? "Tap again to refund every skill" : cost ? `Respec · ${cost.toLocaleString()} ryo` : `Free respec (${S.free} left)`));
  if(UI.msg) nav.append(el("div", { class: "skMsg" }, UI.msg));
}
function onRespec(){
  const p = profile();
  if(UI.confirm !== -1){ UI.confirm = -1; UI.msg = ""; renderNav(); later(() => { if(UI && UI.confirm === -1){ UI.confirm = 0; isOpen() && renderNav(); } }, 4000); return; }
  UI.confirm = 0; const r = respec(p);
  UI.msg = r.ok ? `Refunded ${r.refund} Skill Points` : r.why;
  if(r.ok){ toast(UI.msg + (r.cost ? ` for ${r.cost.toLocaleString()} ryo` : "")); after(p); }
  renderAll();
}
function renderTree(){
  const p = profile(), S = p.skills, T = curTree(), st = UI.stage; st.textContent = "";
  UI.view.querySelector(".skTreeHead").textContent = "";
  UI.view.querySelector(".skTreeHead").append(el("b", {}, T.name), el("span", {}, T.blurb));
  const svg = sv("svg", { class: "skLines", viewBox: "0 0 100 100", preserveAspectRatio: "none", "aria-hidden": "true" });
  for(const n of T.nodes) for(const r of n.req){
    const q = parseReq(r), a = NODES[q.id]; if(!a || a.tree !== T.id) continue;
    const on = rankOf(S, q.id) >= q.rank, lit = on && rankOf(S, n.id) > 0, cls = lit ? "on" : on ? "avail" : "off";
    const my = (a.y + n.y) / 2;
    svg.append(sv("path", { class: "skLn " + cls, d: `M${a.x} ${a.y} C${a.x} ${my} ${n.x} ${my} ${n.x} ${n.y}`, "data-from": q.id, "data-to": n.id, "vector-effect": "non-scaling-stroke" }));
  }
  st.append(svg);
  for(const n of T.nodes){
    const s = nodeState(p, n.id), r = rankOf(S, n.id);
    const b = el("button", { class: `skNode ${s}` + (n.cap ? " skCap" : "") + (n.attr ? " skAttrN" : "") + (UI.sel === n.id ? " skSel" : ""), "data-node": n.id, "data-state": s,
      "aria-label": `${n.name}, ${s}, rank ${r} of ${n.max}`, style: { left: n.x + "%", top: n.y + "%" }, onclick: (ev) => { ev && ev.stopPropagation && ev.stopPropagation(); select(n.id); } },
      el("span", { class: "skIc", html: D.iconSvg(n) }), el("span", { class: "skRk" }, n.max > 1 ? `${r}/${n.max}` : r ? "\u2713" : ""), el("span", { class: "skNm" }, n.name));
    st.append(b);
  }
}
function renderInfo(){
  const p = profile(), S = p.skills, box = UI.info; box.textContent = "";
  if(UI.mobile) box.append(el("button", { class: "skSheetX", "aria-label": "Close details", "data-sheet-close": "1", onclick: () => box.classList.remove("open") }, "\u2715"));
  const id = UI.sel;
  if(!id){ box.classList.remove("open"); box.append(el("div", { class: "skEmpty" }, el("b", {}, curTree().name), el("p", {}, "Select a skill to see what it does, what it needs and to unlock it."), el("p", { class: "skHint" }, "Q / E switch trees · Esc closes"))); return; }
  const n = NODES[id], T = TREES.find(x => x.id === n.tree), r = rankOf(S, id), s = nodeState(p, id), c = canBuy(p, id, 1);
  box.append(el("div", { class: "skIHead" }, el("span", { class: "skIIc " + s, html: D.iconSvg(n) }),
    el("div", {}, el("b", { class: "skIName" }, n.name), el("span", { class: "skITree" }, T.name + (n.cap ? " · Capstone" : n.attr ? " · Attribute" : "")), el("span", { class: "skPill " + s, "data-status": s }, { locked: "Locked", available: "Available", unlocked: "Unlocked", maxed: "Maxed" }[s]))));
  box.append(el("div", { class: "skRank" }, el("span", {}, `Rank ${r} / ${n.max}`), el("i", { class: "skBar" }, el("i", { style: { width: Math.round(r / n.max * 100) + "%" } }))));
  box.append(el("p", { class: "skDesc" }, n.desc));
  if(r) box.append(el("div", { class: "skFxNow" }, el("small", {}, "Now"), fxText(n.fx, r)));
  if(r < n.max) box.append(el("div", { class: "skFxNext" }, el("small", {}, r ? "Next rank" : "Unlock"), fxText(n.fx, 1) + (n.max > 1 ? ` (max ${fxText(n.fx, n.max)})` : "")));
  if(n.attr) box.append(el("div", { class: "skFxNow" }, el("small", {}, ATTR_NAMES[n.attr]), `${p.attrs[n.attr]} now`));
  const req = el("ul", { class: "skReq" });
  const lvOk = num(p.level, 1) >= n.lvl;
  req.append(el("li", { class: lvOk ? "ok" : "no", "data-req": "level" }, `Required level ${n.lvl}`, el("span", {}, lvOk ? "\u2713" : `you are ${Math.floor(num(p.level, 1))}`)));
  for(const q of n.req.map(parseReq)){ const ok = rankOf(S, q.id) >= q.rank; req.append(el("li", { class: ok ? "ok" : "no", "data-req": q.id }, (NODES[q.id] ? NODES[q.id].name : q.id) + (q.rank > 1 ? ` rank ${q.rank}` : ""), el("span", {}, ok ? "\u2713" : `${rankOf(S, q.id)}/${q.rank}`))); }
  const have = available(p);
  req.append(el("li", { class: have >= n.cost ? "ok" : "no", "data-req": "sp" }, `Required points: ${n.cost} SP per rank`, el("span", {}, `you have ${have}`)));
  box.append(el("small", { class: "skReqH" }, "Requirements"), req);
  const row = el("div", { class: "skBuy" });
  row.append(el("button", { class: "skUnlock primary", "data-unlock": id, disabled: !c.ok, onclick: () => doBuy(id, 1) }, s === "maxed" ? "Maxed" : r ? `Rank up · ${n.cost} SP` : `Unlock · ${n.cost} SP`));
  if(n.max > 5 && r < n.max) for(const k of [5, 25, "max"]) row.append(el("button", { class: "skBulk", "data-bulk": String(k), disabled: !c.ok, onclick: () => doBuy(id, k === "max" ? n.max : k) }, k === "max" ? "Max" : "+" + k));
  box.append(row);
  if(!c.ok && s !== "maxed") box.append(el("div", { class: "skWhy", "data-why": "1" }, c.why));
}
function doBuy(id, k){
  const p = profile(), res = buy(p, id, k);
  if(!res.ok){ UI.msg = res.why; renderInfo(); return; }
  after(p);
  renderAll();
  const b = UI.stage.querySelector(`[data-node="${id}"]`);
  if(b){ b.classList.add("skBurst"); later(() => b.classList && b.classList.remove("skBurst"), 800); }
  if(UI.mobile) UI.info.classList.add("open");
  if(res.rank === NODES[id].max && NODES[id].cap) toast(`${NODES[id].name} mastered`);
}
function renderCats(){
  UI.cats.textContent = "";
  for(const T of TREES) UI.cats.append(el("button", { class: "skCat" + (T.id === UI.cat ? " on" : ""), role: "tab", "aria-selected": String(T.id === UI.cat), "data-cat": T.id, style: { "--c": T.color }, onclick: () => setCat(T.id) },
    el("span", { class: "skCatIc", html: D.iconSvg({ g: T.glyph }) }), el("span", {}, T.name)));
}

// ---------------------------------------------------------------- pan / zoom (desktop wheel + drag, phones drag + pinch)
function applyT(){ UI.stage.style.transform = `translate(${UI.tx}px, ${UI.ty}px) scale(${UI.s})`; }
function fit(){ if(!isOpen()) return; UI.s = 1; UI.tx = 0; UI.ty = 0; if(UI.mobile){ const w = num(UI.wrap.clientWidth, 0) || Math.max(300, num(W.innerWidth, 390) - 16); UI.s = clamp(w / 680, .45, 1); } applyT(); }
function zoomBy(f, cx = 0, cy = 0){ const s0 = UI.s, s = clamp(s0 * f, .45, 2.6); UI.tx = cx - (cx - UI.tx) * (s / s0); UI.ty = cy - (cy - UI.ty) * (s / s0); UI.s = s; applyT(); }
function panZoom(){
  const w = UI.wrap;
  w.addEventListener("wheel", (e) => { e.preventDefault && e.preventDefault(); zoomBy(e.deltaY < 0 ? 1.1 : 1 / 1.1, num(e.offsetX), num(e.offsetY)); }, { passive: false });
  w.addEventListener("pointerdown", (e) => { if(e.target && e.target.closest && e.target.closest(".skNode")) return; UI.ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { w.setPointerCapture && w.setPointerCapture(e.pointerId); } catch (x) {} });
  w.addEventListener("pointermove", (e) => {
    const P = UI.ptr; if(!P.has(e.pointerId)) return; const o = P.get(e.pointerId), nx = e.clientX, ny = e.clientY;
    if(P.size === 1){ UI.tx += nx - o.x; UI.ty += ny - o.y; applyT(); }
    else if(P.size === 2){ const [a, b] = [...P.values()]; const other = a === o ? b : a; const d0 = Math.hypot(o.x - other.x, o.y - other.y) || 1, d1 = Math.hypot(nx - other.x, ny - other.y) || 1; zoomBy(d1 / d0, (nx + other.x) / 2, (ny + other.y) / 2); }
    P.set(e.pointerId, { x: nx, y: ny });
  });
  const up = (e) => UI.ptr.delete(e.pointerId);
  w.addEventListener("pointerup", up); w.addEventListener("pointercancel", up);
}

// ---------------------------------------------------------------- the Stats tab card (replaces the old attribute spending rows)
export function statsPanel(){
  const p = profile() || {}; try { sync(p); } catch (e) {}
  const a = p.attrs || {};
  return el("div", { class: "skCard", id: "skStatsCard" },
    el("h3", {}, "Skill Tree ", el("span", { class: "pill", style: { background: available(p) ? "#ff7a2f" : "" } }, `${available(p)} Skill Points`)),
    el("p", { class: "muted" }, "Attributes and skills are trained in the Skill Tree: Taijutsu (STR), Ninjutsu (CHAKRA), Shinobi (AGI, VIT) and Jutsu Ranks."),
    el("div", { class: "kv" }, ...ATTRS.flatMap(k => [el("b", {}, ATTR_NAMES[k]), String(a[k] ?? "")])),
    el("button", { class: "btn primary", "data-skopen": "1", onclick: () => open() }, tile + " Open Skill Tree"));
}

// ---------------------------------------------------------------- install
const API = { VERSION, DATA: D, stats, claim, sync, stat, jutsu, xp, ryo, mxp, mod, raw, available, earned, canBuy, buy, buyAttr, respec, respecCost, revert, nodeState, fxText,
  open, close, toggle, key, isOpen, select, statsPanel, installBlock, tile, _ui: () => UI };
W.SLSkills = API;
try { const p = profile(); if(p){ sync(p); const pl = W.SL.game && W.SL.game.player; pl && pl.refreshStats && pl.refreshStats(false); } } catch (e) {}
export default API;
