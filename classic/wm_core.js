// wm_core.js - up104 Weapon Mastery: the save state and every rule on it (no DOM, no THREE; node-testable).
// profile.wm = { v, cats: { <cat>: { xp, nodes:{id:rank}, lo:[[a1..a4] x3], set, st:{kills,..}, ch:{c1:1..}, res:{m} } },
//                rw: { titles:[], emblems:[], trails:{cat:id}, emblem, whispers }, resets:{cat:n}, resetAt:{cat:t},
//                keys:{}, rev, flag }
// sync(p) migrates / validates in place (called from the save sanitizer), so a hand-edited or old save can never hold
// more SP spent than earned, an unknown node, a node above its rank or prerequisites, or an art it doesn't own.
import * as D from "./wm_data.js?v=up104";
const { CATS, CAT, NODE, ARTS, EFFECTS, LOADOUT, RES, IDENT, REWARDS, CHALLENGES } = D;
const num = (v, d = 0) => { v = Number(v); return Number.isFinite(v) ? v : d; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const stats = { syncs: 0, fixes: 0, buys: 0, refusals: 0, resets: 0 };

export function blankCat(){ return { xp: 0, nodes: {}, lo: [[], [], []], set: 0, st: {}, ch: {}, res: { m: 0 } }; }
export function state(p){
  if(!p || typeof p !== "object") return null;
  let W = p.wm;
  if(!W || typeof W !== "object" || Array.isArray(W)) W = p.wm = {};
  if(W.v !== D.SAVE_V) W.v = D.SAVE_V;
  if(!W.cats || typeof W.cats !== "object") W.cats = {};
  for(const c of CATS) if(!W.cats[c.id] || typeof W.cats[c.id] !== "object") W.cats[c.id] = blankCat();
  if(!W.rw || typeof W.rw !== "object") W.rw = {};
  const R = W.rw; for(const k of ["titles", "emblems"]) if(!Array.isArray(R[k])) R[k] = [];
  if(!R.trails || typeof R.trails !== "object") R.trails = {};
  if(!R.skins || typeof R.skins !== "object") R.skins = {};
  if(!R.got || typeof R.got !== "object") R.got = {};
  if(!W.resets || typeof W.resets !== "object") W.resets = {};
  if(!W.resetAt || typeof W.resetAt !== "object") W.resetAt = {};
  if(!W.keys || typeof W.keys !== "object") W.keys = {};
  W.rev = num(W.rev) | 0;
  return W;
}
export const cat = (p, c) => { const W = state(p); return W && W.cats[c]; };
export const level = C => D.levelOf(C ? C.xp : 0);
export function chDone(C){ let n = 0; for(const ch of CHALLENGES) if(C && C.ch && C.ch[ch.id]) n++; return n; }
export const spTotal = C => D.spEarned(level(C).L, chDone(C));
export function spSpent(C){ let s = 0; for(const [id, r] of Object.entries(C && C.nodes || {})){ const n = NODE[id]; if(n) s += n.c * r; } return s; }
export const spFree = C => Math.max(0, spTotal(C) - spSpent(C));
export const rankOf = (C, id) => Math.max(0, Math.floor(num(C && C.nodes && C.nodes[id])));

/* ------------------------------------------------------------------ buying */
export function canBuy(p, c, id, why, ident){
  const C = cat(p, c), n = NODE[id];
  const no = s => { if(why) why.r = s; return false; };
  if(!C || !n || n.cat !== c) return no("unknown");
  if(n.ident && ident !== undefined && ident !== n.ident) return no("weapon");
  const r = rankOf(C, id); if(r >= n.m) return no("maxed");
  if(level(C).rank < n.rk) return no("rank");
  for(const q of n.req) if(rankOf(C, q) < 1) return no("req");
  if(spFree(C) < n.c) return no("sp");
  return true;
}
export function buy(p, c, id, ident){
  const why = {}; if(!canBuy(p, c, id, why, ident)){ stats.refusals++; return why.r; }
  const C = cat(p, c); C.nodes[id] = rankOf(C, id) + 1; bump(p); stats.buys++;
  // a newly learned art goes into the first free slot of the active loadout
  const n = NODE[id];
  if(n.x && n.x.art && C.nodes[id] === 1){ const L = C.lo[C.set] || (C.lo[C.set] = []); if(L.length < LOADOUT.slots && !L.includes(n.x.art)) L.push(n.x.art); }
  return "ok";
}
function bump(p){ const W = state(p); W.rev = (W.rev | 0) + 1; }
export function owned(C, artId){
  const a = ARTS[artId]; if(!a || a.special) return false;
  for(const [id, r] of Object.entries(C.nodes)) if(r > 0 && NODE[id] && NODE[id].x && NODE[id].x.art === artId) return true;
  if(C.fin && artId === "fin") return true;
  return false;
}
export function ownedArts(C, c){ return Object.keys(ARTS).filter(a => ARTS[a].cat === c && owned(C, a)); }
export function equip(p, c, set, slot, artId){
  const C = cat(p, c); if(!C) return "unknown";
  set = clamp(num(set) | 0, 0, LOADOUT.sets - 1); slot = clamp(num(slot) | 0, 0, LOADOUT.slots - 1);
  const L = C.lo[set] || (C.lo[set] = []);
  if(artId == null){ L.splice(slot, 1); bump(p); return "ok"; }
  if(!owned(C, artId) || ARTS[artId].cat !== c) { stats.refusals++; return "unowned"; }
  const at = L.indexOf(artId); if(at >= 0) L.splice(at, 1);
  while(L.length < slot) L.push(null);
  L[slot] = artId; for(let i = L.length - 1; i >= 0 && !L[i]; i--) L.pop();
  bump(p); return "ok";
}
export function setLoadout(p, c, set){ const C = cat(p, c); if(!C) return; C.set = clamp(num(set) | 0, 0, LOADOUT.sets - 1); bump(p); }
export const loadout = (C) => (C && C.lo && C.lo[C.set] || []).slice(0, LOADOUT.slots);

/* ------------------------------------------------------------------ reset */
export function resetCost(p, c){
  const W = state(p), C = W.cats[c], sp = spSpent(C);
  const n = num(W.resets[c]) | 0; if(n < D.RESET.freeFirst) return 0;
  return Math.min(D.RESET.ryoCap, sp * D.RESET.ryoPerSP);
}
export function reset(p, c, now = Date.now()){
  const W = state(p), C = W.cats[c]; if(!C) return "unknown";
  const t = num(W.resetAt[c]); if(t && now - t < D.RESET.cooldownMin * 60000) return "cooldown";
  if(!spSpent(C)) return "empty";
  const cost = resetCost(p, c); if(cost > num(p.ryo)) return "ryo";
  p.ryo = num(p.ryo) - cost; C.nodes = {}; C.lo = [[], [], []]; C.set = 0;
  W.resets[c] = (num(W.resets[c]) | 0) + 1; W.resetAt[c] = now; bump(p); stats.resets++; return "ok";
}

/* ------------------------------------------------------------------ validation (sanitizer + server mirror) */
export function sync(p){
  const W = state(p); if(!W) return p; stats.syncs++;
  for(const c of CATS){
    const C = W.cats[c.id];
    C.xp = clamp(num(C.xp), 0, D.XP_TOTAL + 1e6);
    if(!C.nodes || typeof C.nodes !== "object" || Array.isArray(C.nodes)) C.nodes = {};
    if(!C.st || typeof C.st !== "object") C.st = {};
    if(!C.ch || typeof C.ch !== "object") C.ch = {};
    if(!C.res || typeof C.res !== "object") C.res = { m: 0 };
    C.res.m = clamp(num(C.res.m), 0, RES.max);
    for(const k of Object.keys(C.st)) C.st[k] = Math.max(0, Math.floor(num(C.st[k])));
    for(const ch of CHALLENGES){ if(C.ch[ch.id] && !(num(C.st[ch.stat]) >= ch.goal)) { delete C.ch[ch.id]; stats.fixes++; } else if(!C.ch[ch.id] && num(C.st[ch.stat]) >= ch.goal) C.ch[ch.id] = 1; }
    for(const k of Object.keys(C.ch)) if(!CHALLENGES.some(x => x.id === k)) delete C.ch[k];
    fixNodes(C, c.id);
    if(!Array.isArray(C.lo)) C.lo = [[], [], []];
    C.lo = C.lo.slice(0, LOADOUT.sets); while(C.lo.length < LOADOUT.sets) C.lo.push([]);
    C.lo = C.lo.map(L => { const seen = new Set(); return (Array.isArray(L) ? L : []).slice(0, LOADOUT.slots).map(a => (a && owned(C, a) && ARTS[a].cat === c.id && !seen.has(a) && seen.add(a)) ? a : null); });
    C.set = clamp(num(C.set) | 0, 0, LOADOUT.sets - 1);
    C.fin = level(C).rank >= 5 ? 1 : 0;
  }
  grantRewards(p, true);
  return p;
}
// drop what can't be held: unknown ids, ranks above max, rank/prereq gaps, then the most expensive top nodes until SP fits
function fixNodes(C, c){
  const L = level(C);
  for(const id of Object.keys(C.nodes)){
    const n = NODE[id], r = Math.floor(num(C.nodes[id]));
    if(!n || n.cat !== c || r < 1){ delete C.nodes[id]; stats.fixes++; continue; }
    if(r > n.m){ C.nodes[id] = n.m; stats.fixes++; }
    if(n.rk > L.rank){ delete C.nodes[id]; stats.fixes++; }
  }
  let changed = true;
  while(changed){ changed = false; for(const id of Object.keys(C.nodes)){ const n = NODE[id]; if(n.req.some(q => !(C.nodes[q] >= 1))){ delete C.nodes[id]; stats.fixes++; changed = true; } } }
  while(spSpent(C) > spTotal(C)){
    // remove a leaf (nothing depends on it), the deepest first
    const ids = Object.keys(C.nodes).filter(id => !Object.keys(C.nodes).some(o => NODE[o].req.includes(id))).sort((a, b) => NODE[b].r - NODE[a].r);
    if(!ids.length) { C.nodes = {}; break; }
    const id = ids[0]; if(C.nodes[id] > 1) C.nodes[id]--; else delete C.nodes[id]; stats.fixes++;
  }
}
// Compact summary the server checks (see srv/worker.js WM block): xp, spent, nodes, challenges, per category.
export function summary(p){
  const W = state(p), o = {};
  for(const c of CATS){ const C = W.cats[c.id]; if(!C.xp && !Object.keys(C.nodes).length) continue;
    o[c.id] = { xp: Math.floor(C.xp), n: Object.entries(C.nodes).map(([k, v]) => k + (v > 1 ? ":" + v : "")).join(","), ch: Object.keys(C.ch).join(","), lo: loadout(C).filter(Boolean).join(",") }; }
  return o;
}

/* ------------------------------------------------------------------ totals (effects) */
export function totals(p, c, weaponIdent){
  const C = cat(p, c), t = {}; if(!C) return t;
  const add = (fx, r = 1) => { for(const k in fx) if(typeof fx[k] === "number") t[k] = (t[k] || 0) + fx[k] * r; };
  for(const [id, r] of Object.entries(C.nodes)){ const n = NODE[id]; if(!n || !n.x.fx) continue; if(n.ident && n.ident !== weaponIdent) continue; add(n.x.fx, r); }
  const rk = level(C).rank;
  for(let i = 1; i <= rk; i++) for(const R of (REWARDS[i] || [])) if(R.kind === "passive") add(R.fx);
  if(weaponIdent && IDENT[weaponIdent]) add(IDENT[weaponIdent].passive.fx);
  return t;
}
export function capped(t){ const o = {}; for(const k in t){ const e = EFFECTS[k]; o[k] = e ? clamp(t[k], 0, e.cap) : t[k]; } return o; }
// per-art modifiers bought in the tree (sum of mod nodes that name the art)
export function artMods(C, artId){
  const m = {};
  for(const [id, r] of Object.entries(C && C.nodes || {})){
    const n = NODE[id]; if(!n || !n.x.mod || !n.x.mod.arts.includes(artId)) continue;
    for(const [k, v] of Object.entries(n.x.mod)){ if(k === "arts") continue; if(typeof v === "number") m[k] = (m[k] || 0) + v * r; else m[k] = v; }
  }
  return m;
}

/* ------------------------------------------------------------------ resonance stage */
export function stageUnlocked(C){
  const rk = level(C).rank; let s = 0;
  for(const S of RES.stages) if(rk >= S.rank && S.chal.every(id => C.ch && C.ch[id])) s = S.n; else break;
  return s;
}

/* ------------------------------------------------------------------ rewards */
const catName = c => CAT[c].name;
export function rewardsFor(c, rank){ return (REWARDS[rank] || []).map(R => ({ ...R, v: R.v && R.v.replace("{C}", catName(c)), name: (R.name || R.v || "").replace("{C}", catName(c)).replace("{F}", D.FINISHERS[c].name) })); }
// Gives every reward a category has reached and not yet received. Returns the list of new ones (for toasts).
export function grantRewards(p, quiet){
  const W = state(p), got = [], R = W.rw;
  for(const c of CATS){
    const C = W.cats[c.id], rk = level(C).rank;
    for(let i = 1; i <= rk; i++){
      const key = c.id + ":" + i; if(R.got[key]) continue; R.got[key] = 1;
      for(const r of rewardsFor(c.id, i)){
        if(r.kind === "title"){ p.titlesOwned = Array.isArray(p.titlesOwned) ? p.titlesOwned : []; if(!p.titlesOwned.includes(r.v)) p.titlesOwned.push(r.v); if(!R.titles.includes(r.v)) R.titles.push(r.v); }
        if(r.kind === "emblem"){ const e = c.id + "." + r.v; if(!R.emblems.includes(e)) R.emblems.push(e); }
        got.push({ cat: c.id, rank: i, ...r });
      }
    }
  }
  if(got.length && !quiet) bump(p);
  return got;
}
export function skinsOwned(C){ const rk = level(C).rank, o = ["base"]; for(let i = 1; i <= rk; i++) for(const R of (REWARDS[i] || [])) if(R.kind === "skin") o.push(R.v); return o; }
export function trailsOwned(C){ const rk = level(C).rank, o = ["base"]; for(let i = 1; i <= rk; i++) for(const R of (REWARDS[i] || [])) if(R.kind === "trail") o.push(R.v); return o; }
export function nextReward(c, C){ const rk = level(C).rank; for(let i = rk + 1; i < D.RANKS.length; i++){ const r = rewardsFor(c, i); if(r.length) return { rank: i, list: r }; } return null; }
