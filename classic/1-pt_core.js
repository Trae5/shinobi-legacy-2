// pt_core.js - up105 Living Weapon Partners: the save state and every rule on it (no DOM, no THREE; node-testable,
// and compiled into the worker's PT block so the server runs the same checks).
// profile.pt = { v, owned: { <pid>: { xp, bond, nodes:{<key>:rank}, st:{kills,duos,..}, ch:{p1:1}, got, duo:[id,id], resets,
//                talk:"<day>", bondDay:"<day>", bondToday } }, active, out, cmd, seals, frags, intro, pacts, keys:{}, voice, bubbles, rev }
// sync(p) migrates / validates in place (called from the save sanitizer through SLWM.sync), so an edited save can never
// hold an unknown partner, more SP spent than earned, a skill above its rank, gate or bond rank, or a bond over the cap.
import * as D from "./pt_data.js?v=up105";
const { PT, PARTNERS, NODE, BRANCHES, CAPS, CHALLENGES, DUO, BOND_AT, BOND_MAX } = D;
const num = (v, d = 0) => { v = Number(v); return Number.isFinite(v) ? v : d; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const stats = { syncs: 0, fixes: 0, buys: 0, refusals: 0, resets: 0, pacts: 0 };
export const dayKey = (t = Date.now()) => { const d = new Date(t); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); };

export function blank(pid){ return { xp: 0, bond: 0, nodes: {}, st: {}, ch: {}, got: Date.now(), duo: defaultDuos(), resets: 0, talk: "", bondDay: "", bondToday: 0, story: 0 }; }
export const defaultDuos = () => ["dual", "sync"];
export function state(p){
  if(!p || typeof p !== "object") return null;
  let S = p.pt; if(!S || typeof S !== "object" || Array.isArray(S)) S = p.pt = {};
  if(S.v !== D.SAVE_V) S.v = D.SAVE_V;
  if(!S.owned || typeof S.owned !== "object" || Array.isArray(S.owned)) S.owned = {};
  if(!S.keys || typeof S.keys !== "object" || Array.isArray(S.keys)) S.keys = {};
  if(!D.COMMANDS.includes(S.cmd)) S.cmd = "assist";
  S.seals = clamp(Math.floor(num(S.seals)), 0, 99); S.frags = clamp(Math.floor(num(S.frags)), 0, 999);
  S.intro = S.intro ? 1 : 0; S.pacts = clamp(Math.floor(num(S.pacts)), 0, 99);
  S.voice = S.voice ? 1 : 0; S.bubbles = S.bubbles === 0 ? 0 : 1; S.out = S.out ? 1 : 0;
  S.rev = num(S.rev) | 0;
  return S;
}
export const owned = (p, pid) => { const S = state(p); return S && S.owned[pid] || null; };
export const ownedIds = p => { const S = state(p); return S ? Object.keys(S.owned).filter(k => PT[k]) : []; };
export const active = p => { const S = state(p); return S && S.active && S.owned[S.active] && PT[S.active] ? S.active : null; };
export const level = O => D.levelOf(O ? O.xp : 0);
export const bondRank = O => D.bondRank(O ? O.bond : 0);
export function chDone(O){ let n = 0; for(const c of CHALLENGES) if(O && O.ch && O.ch[c.id]) n++; return n; }
export const spTotal = O => D.spEarned(level(O).L, bondRank(O), chDone(O));
export function spSpent(pid, O){ let s = 0; for(const [k, r] of Object.entries(O && O.nodes || {})){ const n = NODE[pid + "." + k]; if(n) s += n.c * r; } return s; }
export const spFree = (pid, O) => Math.max(0, spTotal(O) - spSpent(pid, O));
export const rankOf = (O, key) => Math.max(0, Math.floor(num(O && O.nodes && O.nodes[key])));
export function branchPts(pid, O, br){ let s = 0; for(const [k, r] of Object.entries(O && O.nodes || {})){ const n = NODE[pid + "." + k]; if(n && n.br === br) s += r; } return s; }

/* ------------------------------------------------------------------ tree: can / buy / reset */
// Why a skill can't take one more rank right now ("" = it can). Same rules on client and server.
export function whyNot(pid, O, key, ignoreSp){
  const n = NODE[pid + "." + key]; if(!n) return "unknown";
  if(!O) return "not owned";
  const r = rankOf(O, key); if(r >= n.m) return "max";
  if(level(O).L < n.lv) return "level " + n.lv;
  if(bondRank(O) < n.bond) return D.BOND_RANKS[n.bond];
  if(n.req && rankOf(O, n.req.split(".")[1]) < 1) return "needs " + NODE[n.req].name;
  if(n.pts && branchPts(pid, O, n.br) < n.pts) return n.pts + " points in " + BRANCHES.find(b => b.id === n.br).name;
  if(n.excl && n.key === "x4"){ let t5 = 0; for(const B of BRANCHES) if(rankOf(O, B.nodes[4][0]) > 0) t5++; if(t5 < 2) return "two branch capstones"; }
  if(!ignoreSp && spFree(pid, O) < n.c) return "sp";
  return "";
}
export function buy(p, pid, key){
  const O = owned(p, pid); const w = whyNot(pid, O, key); if(w){ stats.refusals++; return w; }
  O.nodes[key] = rankOf(O, key) + 1; state(p).rev++; stats.buys++; return "ok";
}
export function resetCost(O){ if(!O) return 0; if((O.resets | 0) < D.RESET.free) return 0; let s = 0; for(const [k, r] of Object.entries(O.nodes)) s += r; return Math.min(D.RESET.ryoCap, s * D.RESET.ryoPerSP); }
export function reset(p, pid){
  const O = owned(p, pid); if(!O) return "not owned"; const c = resetCost(O);
  if(c > num(p.ryo)) return "ryo"; p.ryo = num(p.ryo) - c; O.nodes = {}; O.resets = (O.resets | 0) + 1; state(p).rev++; stats.resets++; return "ok";
}

/* ------------------------------------------------------------------ effects */
// Summed tree effects for one partner: { dmg, aspd, crit, ..., abilities:[node], passives:{} }, capped by D.CAPS.
const FXC = new Map();
export function fx(pid, O){
  if(!O) return { abilities: [], passive: {} };
  const key = pid + "|" + JSON.stringify(O.nodes) + "|" + bondRank(O); const c = FXC.get(key); if(c) return c;
  const t = { abilities: [], passive: {} };
  for(const B of BRANCHES) for(const n of B.nodes){ const r = rankOf(O, n[0]); if(!r) continue; t[n[2]] = (t[n[2]] || 0) + n[3][Math.min(r, n[3].length) - 1]; }
  for(const x of D.EXCLUSIVE[pid] || []){ if(!rankOf(O, x[0])) continue; const node = NODE[pid + "." + x[0]];
    if(x[2] === "ability") t.abilities.push(node); else for(const [k, v] of Object.entries(x[3])){ t.passive[k] = (t.passive[k] || 0) + v; if(k in CAPS || ["intercept", "stance", "dodge"].includes(k)) t[k] = (t[k] || 0) + v; } }
  for(const [k, cap] of Object.entries(CAPS)) if(t[k] != null) t[k] = clamp(t[k], 0, cap);
  if(FXC.size > 200) FXC.clear(); FXC.set(key, t); return t;
}

/* ------------------------------------------------------------------ XP, bond, challenges */
// Partner XP (from fights with the partner out or wielded). Returns levels gained. perMinute window lives in the caller.
export function addXp(p, pid, x){
  const O = owned(p, pid); if(!O || !(x > 0)) return 0; const a = level(O).L;
  O.xp = clamp(num(O.xp) + x, 0, D.XP_TOTAL); const b = level(O).L; if(b !== a) state(p).rev++; return b - a;
}
// Bond points. src keys D.BOND (kill, boss, mission, story, duo, challenge, talk, gift). Daily cap on fight points.
export function addBond(p, pid, src, n = 1, t = Date.now()){
  const O = owned(p, pid); if(!O) return 0; const per = D.BOND[src] || 0; let v = per * n; if(!(v > 0)) return 0;
  const day = dayKey(t); if(O.bondDay !== day){ O.bondDay = day; O.bondToday = 0; }
  if(src === "kill" || src === "duo"){ v = Math.min(v, Math.max(0, D.BOND.perDay - O.bondToday)); O.bondToday += v; }
  const a = bondRank(O); O.bond = clamp(num(O.bond) + v, 0, BOND_MAX); const b = bondRank(O); if(b !== a) state(p).rev++;
  return b - a;
}
export function bumpSt(p, pid, k, n = 1){
  const O = owned(p, pid); if(!O) return []; O.st[k] = (O.st[k] | 0) + n; const got = [];
  for(const c of CHALLENGES) if(c.stat === k && !O.ch[c.id] && O.st[k] >= c.goal){ O.ch[c.id] = 1; got.push(c); addBond(p, pid, "challenge"); state(p).rev++; }
  return got;
}

/* ------------------------------------------------------------------ duo access */
// mastery = up104 mastery rank (0..9) of the partner's weapon type; form "human" | "weapon"; res = resonance meter 0..1,
// awake = an awakening is running. Returns "" or why not.
export function duoWhy(pid, O, id, { form, mastery = 0, res = 0, awake = false } = {}){
  const d = DUO[id]; if(!d || !O) return "unknown";
  if(bondRank(O) < d.bond) return "Bond: " + D.BOND_RANKS[d.bond];
  if(mastery < d.mastery) return "Mastery rank " + (d.mastery + 1);
  if(d.node && rankOf(O, d.node) < 1) return "Skill: " + NODE[pid + "." + d.node].name;
  if(d.form !== "any" && form && d.form !== form) return d.form === "human" ? "Human form only" : "Weapon form only";
  if(d.id === "final" && !awake) return "During an awakening";
  if(d.res && d.id !== "final" && !(awake || res >= d.res)) return "Resonance " + Math.round(d.res * 100) + "%";
  return "";
}
export function setDuo(p, pid, slot, id){ const O = owned(p, pid); if(!O || !DUO[id] || !(slot === 0 || slot === 1)) return "bad"; O.duo[slot] = id; state(p).rev++; return "ok"; }

/* ------------------------------------------------------------------ getting partners */
export function sealPrice(p){ const n = ownedIds(p).length; return D.ACQ.sealCost[Math.max(0, Math.min(D.ACQ.sealCost.length - 1, n - 1))]; }
export function canPact(p, pid, plLevel = 1){
  const S = state(p), P = PT[pid]; if(!S || !P) return "unknown"; if(S.owned[pid]) return "owned";
  const n = ownedIds(p).length;
  if(n === 0){ if(!S.intro) return "intro"; if(!D.ACQ.firstFree.includes(pid)) return "first"; return ""; }
  if(P.rarity === "legendary"){ if(plLevel < D.ACQ.legendary.lv) return "level " + D.ACQ.legendary.lv; if(!ownedIds(p).some(k => bondRank(S.owned[k]) >= D.ACQ.legendary.bond)) return "bond"; }
  if(S.seals < 1) return "seal";
  return "";
}
export function pact(p, pid, plLevel){
  const w = canPact(p, pid, plLevel); if(w){ stats.refusals++; return w; }
  const S = state(p); if(ownedIds(p).length) S.seals--; S.owned[pid] = blank(pid); S.pacts++; if(!S.active) S.active = pid; S.rev++; stats.pacts++; return "ok";
}
export function buySeal(p){ const c = sealPrice(p); if(num(p.ryo) < c) return "ryo"; p.ryo = num(p.ryo) - c; state(p).seals++; state(p).rev++; return "ok"; }
export function addFrag(p, n = 1){ const S = state(p); S.frags += n; let made = 0; while(S.frags >= D.ACQ.fragPerSeal){ S.frags -= D.ACQ.fragPerSeal; S.seals++; made++; } S.rev++; return made; }
export function setActive(p, pid){ const S = state(p); if(pid && !S.owned[pid]) return "not owned"; S.active = pid || null; S.rev++; return "ok"; }

/* ------------------------------------------------------------------ validation (save sanitizer + server) */
export function sync(p){
  const S = state(p); if(!S) return p; stats.syncs++;
  for(const pid of Object.keys(S.owned)){
    if(!PT[pid]){ delete S.owned[pid]; stats.fixes++; continue; }
    let O = S.owned[pid]; if(!O || typeof O !== "object" || Array.isArray(O)) O = S.owned[pid] = blank(pid);
    O.xp = clamp(num(O.xp), 0, D.XP_TOTAL); O.bond = clamp(num(O.bond), 0, BOND_MAX);
    for(const k of ["nodes", "st", "ch"]) if(!O[k] || typeof O[k] !== "object" || Array.isArray(O[k])) O[k] = {};
    for(const k of Object.keys(O.st)) O.st[k] = clamp(Math.floor(num(O.st[k])), 0, 1e7);
    for(const k of Object.keys(O.ch)) if(!CHALLENGES.find(c => c.id === k) || !(O.st[CHALLENGES.find(c => c.id === k).stat] >= CHALLENGES.find(c => c.id === k).goal)) { delete O.ch[k]; stats.fixes++; }
    if(!Array.isArray(O.duo) || O.duo.length !== 2 || !O.duo.every(d => DUO[d])) O.duo = defaultDuos();
    if(O.nick != null) O.nick = String(O.nick).replace(/[^\w .'-]/g, "").slice(0, 16);
    O.resets = clamp(Math.floor(num(O.resets)), 0, 9999); O.bondToday = clamp(num(O.bondToday), 0, D.BOND.perDay);
    // rebuild the tree in tier order so every kept rank still meets its gate; drop what doesn't
    const want = O.nodes; O.nodes = {};
    const order = D.nodesOf(pid).slice().sort((a, b) => (a.excl - b.excl) || (a.tier - b.tier));
    for(const n of order){ const r = clamp(Math.floor(num(want[n.key])), 0, n.m); for(let i = 0; i < r; i++){ if(whyNot(pid, O, n.key)) { stats.fixes++; break; } O.nodes[n.key] = rankOf(O, n.key) + 1; } }
    for(const k of Object.keys(want)) if(!NODE[pid + "." + k]) stats.fixes++;
  }
  if(S.active && !S.owned[S.active]) S.active = Object.keys(S.owned)[0] || null;
  return p;
}
// What the server sees (/mp/pt, cloud pushes): per partner "xp,bond,nodes,ch" + active + the damage report.
export function summary(p){
  const S = state(p), o = {};
  for(const pid of ownedIds(p)){ const O = S.owned[pid]; o[pid] = { xp: Math.round(O.xp), b: Math.round(O.bond), n: Object.entries(O.nodes).map(([k, r]) => k + ":" + r).join(","), ch: Object.keys(O.ch).join(","), st: { kills: O.st.kills | 0, duos: O.st.duos | 0 } }; }
  return { v: D.SAVE_V, a: S.active || "", p: o, seals: S.seals, pacts: S.pacts };
}
// The structural check of a summary (server + tests). Returns problems ([] = fine).
export function checkSummary(s){
  const bad = []; if(!s || typeof s !== "object" || !s.p || typeof s.p !== "object") return ["shape"];
  const ids = Object.keys(s.p); if(ids.length > PARTNERS.length) bad.push("count");
  if(s.a && !s.p[s.a]) bad.push("active");
  for(const pid of ids){
    if(!PT[pid]){ bad.push("pid:" + String(pid).slice(0, 16)); continue; }
    const o = s.p[pid] || {}; const O = { xp: num(o.xp, -1), bond: num(o.b, -1), nodes: {}, ch: {}, st: { kills: num(o.st && o.st.kills), duos: num(o.st && o.st.duos) } };
    if(!(O.xp >= 0 && O.xp <= D.XP_TOTAL)) bad.push(pid + ":xp");
    if(!(O.bond >= 0 && O.bond <= BOND_MAX)) bad.push(pid + ":bond");
    for(const c of String(o.ch || "").split(",").filter(Boolean)) { if(!CHALLENGES.find(x => x.id === c)) bad.push(pid + ":ch"); else O.ch[c] = 1; }
    const want = {}; for(const t of String(o.n || "").split(",").filter(Boolean).slice(0, 40)){ const [k, r] = t.split(":"); want[k] = Math.floor(num(r)); if(!NODE[pid + "." + k]) bad.push(pid + ":node:" + String(k).slice(0, 8)); }
    const order = D.nodesOf(pid).slice().sort((a, b) => (a.excl - b.excl) || (a.tier - b.tier));
    for(const n of order){ const r = want[n.key] | 0; if(r > n.m){ bad.push(pid + ":rank:" + n.key); continue; } for(let i = 0; i < r; i++){ const w = whyNot(pid, O, n.key); if(w){ bad.push(pid + ":" + n.key + ":" + w); break; } O.nodes[n.key] = rankOf(O, n.key) + 1; } }
  }
  return bad;
}
