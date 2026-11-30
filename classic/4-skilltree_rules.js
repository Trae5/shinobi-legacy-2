// skilltree_rules.js - Shinobi Legacy: Remastered, up103. The Skill Tree's purchase rules as pure functions with no imports,
// shared by the client (skilltree.js validates every save it loads) and the Cloudflare worker (srv/worker.js gets an
// exact copy of this file's body plus a compiled rules table, see tools/build_worker.py).
//
//   compile(DATA)               -> table { v, econ, n: { id: [max, costs, lvls, req, any, anyN, gate, excl, attr] },
//                                          j: { node id: [jutsu id, cost, level, trial only] } }   (learnable jutsu nodes)
//   validate(T, skills, ctx)    -> { issues, nodes, spent, builds, jb, jspent }   (a repaired copy; the input is not changed)
//      ctx: { level, reb, clan, sage, points, now, unlocked }
//   earnedBound(T, level, reb)  -> the most SP a character can have earned
//
// Rules (each broken rule is one issue string and is repaired, never thrown):
//   unknown skill ids, ranks outside 1..max, prerequisites (all + "any N of"), exclusive groups (one per group),
//   level per rank (only before the first rebirth; rebirth resets the level but keeps skills), Sage gates,
//   spent == the cost of the owned ranks, bought jutsu (skills.jb: known, buyable, right cost, level), skill spending (not the attribute ladders) + bought jutsu + unspent SP <= earnedBound, the same checks on every saved build,
//   and build switches no closer together than the switch cooldown.
// Bloodline nodes of a clan other than the current one are kept but marked dormant (a clan change is legal and the
// client never applies a dormant node); they can never be bought without that clan (client) and count toward spent.
export const RULES_V = 1;

export function compile(D){
  const n = {};
  const j = {};
  for(const id of D.ORDER){
    const x = D.NODES[id];
    if(x.jutsu){ j[id] = [x.jutsu, x.costs[0], x.lvls[0], x.grantOnly ? 1 : 0]; continue; }   // learnable jutsu: checked by checkJutsu
    n[id] = [x.max, x.costs.slice(), x.lvls.slice(), x.req.map((r) => { const q = D.parseReq(r); return [q.id, q.rank]; }),
      x.any ? x.any.slice() : null, x.anyN | 0, x.gate || null, x.excl || null, x.attr || null];
  }
  const E = D.ECON;
  return { v: RULES_V, data: D.VERSION, econ: { perLevel: E.perLevel, perRebirth: E.perRebirth, milestoneSP: E.milestoneSP, milestones: E.milestones.slice(),
    grantPerLevel: E.grantPerLevel, grantPerRebirth: E.grantPerRebirth, grantMax: E.grantMax, switchCooldown: E.switchCooldown, buildSlots: E.buildSlots }, n, j };
}

export function earnedBound(T, level, reb){
  const E = T.econ;
  level = Math.max(1, Math.min(1000, Math.floor(Number(level) || 1))); reb = Math.max(0, Math.min(999, Math.floor(Number(reb) || 0)));
  const cycle = E.perLevel * 999 + E.perRebirth + E.milestoneSP * E.milestones.length;
  return E.perLevel * (level - 1) + reb * cycle + E.milestoneSP * E.milestones.filter((m) => m <= level).length
    + Math.min(E.grantMax, E.grantPerLevel * (reb ? 1000 : level) + E.grantPerRebirth * reb)
    + 600 + 3 * level + 100 * reb;   // slack: Scrolls of Mastery (+5), reward codes, owner gifts
}

const num = (v, d) => { v = Number(v); return Number.isFinite(v) ? v : d; };
function costTo(row, r){ let s = 0; for(let i = 0; i < r; i++) s += row[1][Math.min(row[0] - 1, i)]; return s; }
export function costOfNodes(T, nodes){ let c = 0; for(const id in nodes){ const row = T.n[id]; if(row) c += costTo(row, nodes[id]); } return c; }

// one node set (the live tree or a saved build): returns the repaired copy and what was wrong
export function checkNodes(T, src, ctx, issues, tag){
  const out = {}, order = Object.keys(T.n);
  if(!src || typeof src !== "object" || Array.isArray(src)){ if(src != null) issues.push(tag + "bad_nodes"); return out; }
  for(const id of Object.keys(src)){
    const row = T.n[id], r = Math.floor(num(src[id], 0));
    if(!row){ issues.push(tag + "unknown:" + id); continue; }
    if(!(r >= 1)){ issues.push(tag + "rank:" + id); continue; }
    if(r > row[0]){ issues.push(tag + "over_max:" + id); out[id] = row[0]; } else out[id] = r;
  }
  const lvl = Math.floor(num(ctx.level, 1)), reb = Math.floor(num(ctx.reb, 0)), sage = Math.floor(num(ctx.sage, 0));
  // levels (before the first rebirth only) and Sage gates: trim ranks / drop nodes
  for(const id of Object.keys(out)){
    const row = T.n[id], g = row[6];
    if(g && g.sage && sage < g.sage){ issues.push(tag + "sage_gate:" + id); delete out[id]; continue; }
    if(g && g.reb && reb < g.reb){ issues.push(tag + "reb_gate:" + id); delete out[id]; continue; }
    if(reb < 1){ let r = out[id]; while(r > 0 && row[2][r - 1] > lvl) r--; if(r !== out[id]){ issues.push(tag + "level:" + id); if(r) out[id] = r; else delete out[id]; } }
  }
  // exclusive groups: keep the first owned in registry order
  const seen = {};
  for(const id of order){ if(!out[id]) continue; const ex = T.n[id][7]; if(!ex) continue; if(seen[ex]){ issues.push(tag + "exclusive:" + id); delete out[id]; } else seen[ex] = id; }
  // prerequisites, to a fixpoint
  for(let guard = 0; guard < 64; guard++){
    let ch = false;
    for(const id of Object.keys(out)){
      const row = T.n[id]; let okAll = true;
      for(const [q, k] of row[3]) if(!((out[q] || 0) >= k)){ okAll = false; break; }
      if(okAll && row[4] && row[5]){ let c = 0; for(const q of row[4]) if((out[q] || 0) >= 1) c++; if(c < row[5]) okAll = false; }
      if(!okAll){ issues.push(tag + "prereq:" + id); delete out[id]; ch = true; }
    }
    if(!ch) break;
  }
  return out;
}

// learned jutsu bought with SP (skills.jb = { node id: SP paid }). Jutsu learned for free (element mastery, scrolls,
// trials, old saves) are not in jb: they cost nothing and are never checked or refunded. A bought jutsu must be known
// (reported when profile.unlocked lacks it; the record is kept and the client teaches it again), be buyable (not a trial-only node), cost what the node costs, and its
// level must have been reached (before the first rebirth only).
export function checkJutsu(T, src, ctx, issues){
  const out = {}, J = T.j || {}; let spent = 0;
  if(src == null) return { jb: out, spent };
  if(typeof src !== "object" || Array.isArray(src)){ issues.push("bad_jb"); return { jb: out, spent }; }
  const lvl = Math.floor(num(ctx.level, 1)), reb = Math.floor(num(ctx.reb, 0)), known = Array.isArray(ctx.unlocked) ? ctx.unlocked : null;
  for(const id of Object.keys(src)){
    const row = J[id];
    if(!row){ issues.push("jb_unknown:" + id); continue; }
    if(row[3]){ issues.push("jb_trial:" + id); continue; }
    if(reb < 1 && lvl < row[2]){ issues.push("jb_level:" + id); continue; }
    if(known && !known.includes(row[0])) issues.push("jb_not_known:" + id);   // report only: the client teaches it again (it was paid for)
    if(Math.floor(num(src[id], -1)) !== row[1]) issues.push("jb_cost:" + id);
    out[id] = row[1]; spent += row[1];
  }
  return { jb: out, spent };
}

export function validate(T, S, ctx){
  ctx = ctx || {}; const issues = [];
  if(!S || typeof S !== "object") return { issues: ["no_skills"], nodes: {}, spent: 0, builds: [], jb: {}, jspent: 0 };
  const nodes = checkNodes(T, S.nodes, ctx, issues, "");
  const JB = checkJutsu(T, S.jb, ctx, issues); let jspent = JB.spent;
  let spent = costOfNodes(T, nodes);
  if(Math.floor(num(S.spent, -1)) !== spent) issues.push("spent_mismatch");
  // SP bound: owned + unspent never above what the character can have earned
  // Attribute ladders (STR / CHAKRA / AGI / VIT) are left out of the bound: they hold the attribute points every save had
  // before the tree (some set by owner tools), which were never server-checked. Only skill spending is bounded.
  const bound = earnedBound(T, ctx.level, ctx.reb), free = Math.max(0, Math.floor(num(ctx.points, 0))) + Math.max(0, Math.floor(num(S.bank, 0)));
  const attrCost = (ns) => { let c = 0; for(const id in ns){ const row = T.n[id]; if(row && row[8]) c += costTo(row, ns[id]); } return c; };
  let skillSpent = spent - attrCost(nodes);
  // unspent points above the bound on their own come from outside the tree (codes, gifts): reported, nothing stripped
  if(free > bound) issues.push("points_over_bound");
  else if(skillSpent + jspent + free > bound){
    issues.push("sp_over_bound");
    const ids = Object.keys(T.n).reverse();
    for(const id of ids){ if(skillSpent + jspent + free <= bound) break; if(!nodes[id] || T.n[id][8]) continue; while(nodes[id] && skillSpent + jspent + free > bound){ skillSpent -= T.n[id][1][Math.min(T.n[id][0] - 1, nodes[id] - 1)]; nodes[id]--; if(!nodes[id]) delete nodes[id]; } }
    const fix = checkNodes(T, nodes, ctx, [], ""); for(const k of Object.keys(nodes)) if(!fix[k]) delete nodes[k];
    spent = costOfNodes(T, nodes);
    // still over with every skill gone: drop bought jutsu records (newest node ids last)
    for(const id of Object.keys(JB.jb).reverse()){ if(skillSpent + jspent + free <= bound) break; jspent -= JB.jb[id]; delete JB.jb[id]; }
  }
  // saved builds: same rules; a build may not cost more than everything the character has
  const total = spent + free, builds = [];
  const list = Array.isArray(S.builds) ? S.builds.slice(0, T.econ.buildSlots) : [];
  if(Array.isArray(S.builds) && S.builds.length > T.econ.buildSlots) issues.push("too_many_builds");
  list.forEach((b, i) => {
    if(!b || typeof b !== "object"){ issues.push("build" + i + ":bad"); return; }
    const bn = checkNodes(T, b.nodes, ctx, issues, "build" + i + ":"), c = costOfNodes(T, bn);
    if(c > total){ issues.push("build" + i + ":over_sp"); builds.push({ name: String(b.name || "Build " + (i + 1)).slice(0, 24), nodes: {}, at: num(b.at, 0) }); return; }
    builds.push({ name: String(b.name || "Build " + (i + 1)).slice(0, 24), nodes: bn, at: num(b.at, 0) });
  });
  // switch spacing (from the client's own log): two switches inside the cooldown are reported
  const log = Array.isArray(S.log) ? S.log : [], cd = T.econ.switchCooldown * 1000 - 5000; let last = -Infinity;
  for(const e of log){ if(!e || e.k !== "switch") continue; const t = num(e.t, 0); if(t - last < cd) { issues.push("switch_too_fast"); break; } last = t; }
  if(num(S.swAt, 0) > num(ctx.now, Date.now()) + 60000) issues.push("switch_in_future");
  return { issues, nodes, spent, builds, jb: JB.jb, jspent };
}
