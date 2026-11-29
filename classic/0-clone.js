/* ============================================================
   Shinobi Legacy: Remastered - SHADOW CLONE SYSTEM v2 (up11)
   Slot 6: Shadow Clone. One clone per cast, shared cap 10,
   upfront chakra cost, upkeep that climbs steeply with count.
   Slot 7: sealed technique (see clx.js). Multi summon with a
   count formula, staggered waves, hard cap per device class.

   AUTHORITY: this module is the single source of truth for
   clone counts and clone chakra accounting. The game has no
   server for clones or chakra (saves are localStorage), so all
   validation runs here inside the simulation: the cast gate
   pre-checks, cast() re-checks everything before it spends a
   single point of chakra, counts come from S.clones/S.pending
   (never from UI or key events), and the drain loop can never
   push chakra below 0. Every tunable lives in CFG.
   ============================================================ */
import { toast as p1toast } from "./phase1.js?v=p1135";

const W = (typeof window !== "undefined") ? window : globalThis;
const toast = m => { try{ p1toast(m); }catch(e){} };
const now = () => (W.performance && performance.now) ? performance.now() : Date.now();

/* ---------- configuration: every tunable in one place ---------- */
export const CFG = {
  s6: {
    cap: 10,            // max live Shadow Clones (slot 6)
    cost: 15,           // chakra per summon before control discount
    costCtrl: 0.25,     // control discount on the summon cost (x ctrl)
    debounceMs: 280,    // authoritative minimum gap between two summons
    lifeMs: 90000       // a clone poofs after this if never hit
  },
  drain: {
    // TotalDrain = base * Neff * M(Neff) * (1 - ctrlCut*ctrl)
    // M(x) = 1 + lin*(x-1) + hiK*max(0, x-hiStart)^2
    // Neff = slot6Clones + multiWeight * multiClones
    base: 1.2, lin: 0.18, hiStart: 7, hiK: 0.6, ctrlCut: 0.35, multiWeight: 0.3
  },
  multi: {
    hardCapDesktop: 30, // total live clones (slot 6 + slot 7) on desktop
    hardCapMobile: 16,  // same on touch devices
    cost: 10,           // chakra per multi clone before discount
    costStep: 0.03,     // each extra clone in one cast costs 3% more
    costCtrl: 0.3,      // control discount on multi cost
    potDiv: 50,         // potential = floor(maxChakra*(0.5+0.5*ctrl)/potDiv)
    reserveSec: 3,      // must still afford this many seconds of upkeep
    floorFrac: 0.05,    // and keep this fraction of max chakra untouched
    cooldownMs: 20000,  // authoritative cooldown between multi casts
    lifeMs: 45000,
    waveGapMs: 180,     // gap between summon waves
    waveSizeDesktop: 6, waveSizeMobile: 4,
    perFrameDesktop: 2, perFrameMobile: 1   // full models built per frame
  },
  place: { minSep: 1.15, playerSep: 1.4, r0: 1.9, rStep: 0.5, tries: 30, maxDy: 1.6 },
  lod: { fullDesktop: 12, fullMobile: 6, farDist: 40, reassignMs: 450 },
  ai: { foeScanMs: 250, foeRange: 14, playerRange: 40, maxBolts: 12 },
  remote: { perPlayerDesktop: 6, perPlayerMobile: 3, total: 18, lifeMs: 120000 },
  unlock: { maxChakra: 1600 }   // see clx.js / REPORT.md
};

const isMobile = () => { try{ return !!(W.SL && W.SL.isTouch) || !!(W.__slIsMob && W.__slIsMob()); }catch(e){ return false; } };
const hardCap = () => isMobile() ? CFG.multi.hardCapMobile : CFG.multi.hardCapDesktop;
const fullMax = () => isMobile() ? CFG.lod.fullMobile : CFG.lod.fullDesktop;

const S = {
  attached:false, tries:0, timer:0, game:null, scene:null,
  clones:[], pending:[], bolts:[], remote:[],
  lastProfile:null, last6:0, lastMulti:0, castLock:0,
  pool:[], poolKey:"", matCache:new Map(),
  lite:null, liteFail:false, lodT:0, foeT:0, foes:[], hudT:0, mpN:-1, mpT:0, mpWrapped:null,
  trial:false, site:null, siteLoading:false, siteT:0, frame:0, uid:0,
  V3:null, grpC:null, Mesh:null, Sphere:null, MeshBasic:null, Color:null, Inst:null,
  perf:{ tickMs:0, frames:0 }
};

/* ---------- formulas (pure, exported for tests) ---------- */
export function drainMul(x){
  const D = CFG.drain;
  if(x <= 0) return 0;
  return 1 + D.lin*(x-1) + D.hiK*Math.pow(Math.max(0, x - D.hiStart), 2);
}
export function totalDrain(n6, nm, ctrl){
  const D = CFG.drain;
  const neff = (n6||0) + D.multiWeight*(nm||0);
  if(neff <= 0) return 0;
  return D.base * neff * drainMul(neff) * (1 - D.ctrlCut*clamp01(ctrl||0));
}
export function summonCost6(ctrl){ return Math.round(CFG.s6.cost*(1 - CFG.s6.costCtrl*clamp01(ctrl||0))*10)/10; }
export function multiPotential(maxChakra, ctrl){ return Math.max(0, Math.floor((maxChakra||0)*(0.5+0.5*clamp01(ctrl||0))/CFG.multi.potDiv)); }
/* how many clones one multi cast summons and what it costs. Pure. */
export function multiCount(o){
  const M = CFG.multi;
  const ctrl = clamp01(o.ctrl||0), mx = Math.max(0, o.maxChakra||0), cur = Math.max(0, o.chakra||0);
  const live6 = o.live6||0, liveM = o.liveM||0, live = live6 + liveM + (o.pending||0);
  const cap = o.hardCap != null ? o.hardCap : M.hardCapDesktop;
  const avail = Math.max(0, Math.min(cap - live, multiPotential(mx, ctrl) - live));
  const c0 = M.cost*(1 - M.costCtrl*ctrl), floor = mx*M.floorFrac;
  let n = 0, spend = 0; const costs = [];
  while(n < avail){
    const c = c0*(1 + M.costStep*n);
    const keep = totalDrain(live6, liveM + (o.pending||0) + n + 1, ctrl)*M.reserveSec;
    if(spend + c + keep > cur - floor) break;
    spend += c; costs.push(c); n++;
  }
  return { n, spend: Math.round(spend*10)/10, costs, avail, potential: multiPotential(mx, ctrl) };
}
function clamp01(v){ return v < 0 ? 0 : v > 1 ? 1 : v; }
/* chakra control: the game has no control stat, so derive one from the CHAKRA attribute (+ a few control clans) */
export function controlOf(prof, player){
  try{
    const attrs = (player && player.d && player.d.attrs) || (prof && prof.attrs) || {};
    const chk = Math.max(0, Number(attrs.chk)||0);
    let c = chk/(chk + 60);
    const clan = prof && prof.clan;
    if(clan === "hyuga" || clan === "uzumaki") c += 0.1; else if(clan === "nara") c += 0.05;
    return Math.min(0.9, clamp01(c));
  }catch(e){ return 0; }
}
export function maxChakraOf(player){ try{ return Math.round((player && player.d && player.d.maxChakra) || (player && player.maxChakra) || 0); }catch(e){ return 0; } }

/* ---------- counts (authoritative) ---------- */
const live = () => S.clones.filter(c=>!c.dead);
export function count6(){ let n=0; for(const c of S.clones) if(!c.dead && c.kind==="6") n++; return n; }
export function countM(){ let n=0; for(const c of S.clones) if(!c.dead && c.kind==="m") n++; return n; }
export function liveCount(){ return count6() + countM(); }
const pendingCount = () => S.pending.length;

/* ---------- THREE harvest ---------- */
function harvest(g){
  if(S.V3 && S.grpC){
    if(!S.Inst){ const c = ctxC(); if(c && c.IM) S.Inst = c.IM; }
    return true;
  }
  const sc = g && g.scene; if(!sc) return false;
  let meshC=null, grpC=null, sphC=null, matC=null, v3C=null, colC=null, instC=null;
  try{
    sc.traverse(o=>{
      if(o.isInstancedMesh && !instC) instC = o.constructor;
      if(o.isMesh){
        if(!meshC && !o.isInstancedMesh && !o.isSkinnedMesh) meshC=o.constructor;
        if(!sphC && o.geometry && o.geometry.type==="SphereGeometry") sphC=o.geometry.constructor;
        if(o.material){ const m=Array.isArray(o.material)?o.material[0]:o.material; if(m && !matC && m.type==="MeshBasicMaterial") matC=m.constructor; if(m && m.color && !colC) colC=m.color.constructor; }
      }
      if(!grpC && o.isGroup && o!==sc) grpC=o.constructor;
      if(!v3C && o.position) v3C=o.position.constructor;
    });
  }catch(e){}
  const T = ctxT();
  const C = ctxC(); if(C && C.IM) instC = instC || C.IM;
  if(T){ grpC = grpC || T.Group; meshC = meshC || T.Mesh; sphC = sphC || T.SphereGeometry; matC = matC || T.MeshBasicMaterial; colC = colC || T.Color; v3C = v3C || T.Vector3; }
  if(!v3C && g.player && g.player.pos) v3C = g.player.pos.constructor;
  if(!v3C || !grpC) return false;
  S.V3=v3C; S.grpC=grpC; S.Mesh=meshC; S.Sphere=sphC; S.MeshBasic=matC; S.Color=colC; S.Inst=instC||S.Inst||null;
  return true;
}
function ctx(){ try{ return W.__SL2cctx ? W.__SL2cctx() : null; }catch(e){ return null; } }
let _ctxC = null, _ctxT = 0;
function ctxC(){ const t = now(); if(!_ctxC || t - _ctxT > 2000){ _ctxC = ctx(); _ctxT = t; } return _ctxC; }
function ctxT(){ const c = ctxC(); return c && c.T3 || null; }
function groundY(x, z, fallback){
  if(W.__SL2groundFn){ try{ const v = W.__SL2groundFn(x,z); if(isFinite(v)) return v; }catch(e){} }
  return fallback;
}
function terr(){ const c = ctxC(); return c && c.TER || null; }
function openWorldOn(){ const T = terr(); try{ return !!(T && T.OW && T.OW.on); }catch(e){ return false; } }
function bleachOn(){ try{ return !!(W.document && document.body && document.body.classList.contains("bwOn")); }catch(e){ return false; } }

/* ---------- placement: no overlap, no walls, no water, no cliffs ---------- */
function blocked(x, z, pad){
  const T = terr(); if(!T) return false;
  try{
    if(T.inRiver && T.inRiver(x, z)) return true;
    const cols = T.colliders || [];
    for(const r of cols){ if(r && !r.off && Math.abs(x-r.x) < (r.r||0)+pad+1 && Math.abs(z-r.z) < (r.r||0)+pad+1 && T.inCollider(r, x, z, pad)) return true; }
    if(T.OW && T.OW.on && T.worldCollidersNear){
      const near = T.worldCollidersNear(x, z);
      if(near) for(const r of near){ if(r && T.inCollider(r, x, z, pad)) return true; }
    }
  }catch(e){}
  return false;
}
function waterAt(y){ const T = terr(); try{ return T && isFinite(T.WATER_Y) && y < T.WATER_Y + 0.15; }catch(e){ return false; } }
export function findSpot(px, py, pz, yaw, others, opt){
  const P = CFG.place; opt = opt || {};
  const r0 = opt.r0 || P.r0, spread = opt.spread || 1;
  for(let k=0; k<P.tries; k++){
    const ring = Math.floor(k/7);
    const a = (opt.base != null ? opt.base : yaw + Math.PI) + (k*2.39996) + (Math.random()-0.5)*0.5;
    const r = (r0 + ring*P.rStep*spread + Math.random()*0.45*spread) * (opt.wide ? 1.35 : 1);
    const x = px + Math.sin(a)*r, z = pz + Math.cos(a)*r;
    if(opt.inside && !opt.inside(x, z)) continue;
    const y = groundY(x, z, py);
    if(!isFinite(y) || Math.abs(y - py) > P.maxDy || waterAt(y)) continue;
    if(Math.hypot(x-px, z-pz) < P.playerSep) continue;
    let ok = true;
    for(const o of others){ if(Math.hypot(o.x - x, o.z - z) < P.minSep){ ok = false; break; } }
    if(!ok) continue;
    if(blocked(x, z, 0.45)) continue;
    let wall = false;   // no spawning on the far side of a wall
    for(let q=1; q<8 && !wall; q++) if(blocked(px + (x-px)*q/8, pz + (z-pz)*q/8, 0.15)) wall = true;
    if(wall) continue;
    return { x, y, z };
  }
  return null;
}
function occupied(){
  const a = [];
  for(const c of S.clones) if(!c.dead) a.push({ x:c.pos.x, z:c.pos.z });
  for(const p of S.pending) if(p.spot) a.push({ x:p.spot.x, z:p.spot.z });
  return a;
}

/* ---------- models: real character bodies, pooled; far/overflow clones are instanced ---------- */
function appearanceKey(){
  try{ const p = W.SL && W.SL.profile; return p ? JSON.stringify([p.appearance||{}, p.village, p.rogue?1:0]) : ""; }catch(e){ return ""; }
}
function sharedMat(m){
  if(!m || !m.clone) return m;
  let key = m.type + ":" + (m.color && m.color.getHex ? m.color.getHex() : "") + ":" + (m.map ? m.map.uuid : "") + (m.vertexColors ? "v" : "");
  let n = S.matCache.get(key);
  if(!n){ n = m.clone(); n.transparent = true; n.opacity = 0.92; S.matCache.set(key, n); }
  return n;
}
function buildFull(){
  try{
    const p = W.SL && W.SL.profile; const B = W.__SL2buildChar; if(!p || !B) return null;
    const m = B(Object.assign({}, p.appearance||{}, { village:p.village, rogue:p.rogue?1:0 }), { outline:false });
    if(!m || !m.root) return null;
    m.root.traverse(o=>{ if(o.isMesh && o.material && !Array.isArray(o.material)) o.material = sharedMat(o.material); });
    if(m.parts && m.parts.blob) m.parts.blob.visible = false;
    m.root.userData.slModel = m;
    return m;
  }catch(e){ return null; }
}
function takeModel(){
  const k = appearanceKey();
  if(k !== S.poolKey){ disposePool(); S.poolKey = k; }
  return S.pool.pop() || buildFull();
}
function giveModel(m){
  if(!m || !m.root) return;
  try{ if(m.root.parent) m.root.parent.remove(m.root); }catch(e){}
  if(S.pool.length < fullMax() + 2) S.pool.push(m);
  else disposeModel(m);
}
function disposeModel(m){ try{ m.root.traverse(o=>{ if(o.isMesh && o.geometry && o.geometry.dispose) o.geometry.dispose(); }); }catch(e){} }
function disposePool(){ for(const m of S.pool) disposeModel(m); S.pool.length = 0; for(const v of S.matCache.values()){ try{ v.dispose && v.dispose(); }catch(e){} } S.matCache.clear(); }

function ensureLite(){
  if(S.lite || S.liteFail) return S.lite;
  try{
    const T = ctxT(); const Inst = S.Inst;
    if(!T || !Inst || !S.game || !S.game.scene){ S.liteFail = true; return null; }
    const cap = Math.max(CFG.multi.hardCapDesktop, CFG.multi.hardCapMobile);
    let col = 0x2a3550;
    try{ const p = W.SL.profile, ap = p && p.appearance || {}; const c = ap.outfitColor || ap.outfit || ap.top || ap.color; if(typeof c === "number") col = c; else if(typeof c === "string" && /^#?[0-9a-f]{6}$/i.test(c)) col = parseInt(c.replace("#",""), 16); }catch(e){}
    const mk = (geo, color) => { const mat = new T.MeshToonMaterial({ color, transparent:true, opacity:0.9 }); const im = new Inst(geo, mat, cap); im.count = 0; im.frustumCulled = false; im.name = "slCloneLite"; S.game.scene.add(im); return im; };
    const body = mk(new T.CylinderGeometry(0.24, 0.3, 1.15, 7), col);
    const head = mk(new T.SphereGeometry(0.22, 8, 6), 0xe8c9a8);
    const dummy = new S.grpC();
    S.lite = { body, head, dummy, scene:S.game.scene };
    return S.lite;
  }catch(e){ S.liteFail = true; return null; }
}
function disposeLite(){
  const L = S.lite; if(!L) return; S.lite = null;
  for(const im of [L.body, L.head]){ try{ im.parent && im.parent.remove(im); im.geometry.dispose(); im.material.dispose(); }catch(e){} }
}

function attachFull(c){
  const m = takeModel(); if(!m) return false;
  c.model = m; c.root = m.root; c.lite = false;
  m.root.visible = true;
  m.root.position.set(c.pos.x, c.pos.y, c.pos.z); m.root.rotation.y = c.yaw;
  try{ S.game.scene.add(m.root); }catch(e){ return false; }
  return true;
}
function detachFull(c){ if(c.model){ giveModel(c.model); } c.model = null; c.root = null; c.lite = true; }

/* ---------- spawn / poof ---------- */
function smoke(x, y, z, n){ try{ const g = S.game; if(g && g.fx && S.V3) g.fx.smoke(new S.V3(x, y, z), n); }catch(e){} }
function makeClone(kind, spot, yaw, slotIdx){
  const V = S.V3, t = now();
  const c = {
    uid: ++S.uid, kind, pos: new V(spot.x, spot.y, spot.z), yaw,
    hp:1, maxHp:1, radius:.45, dead:false, invulnT:0, blocking:false, armor:0, grounded:true, vy:0, stunT:0,
    knock: new V(0,0,0), decoy:true, team:"player", isClone:true,
    born:t, life:(kind==="m" ? CFG.multi.lifeMs : CFG.s6.lifeMs),
    meleeCd:.9+Math.random()*.6, boltCd:1.6+Math.random(), lungeT:0, atkT:9,
    slot:slotIdx, phase:Math.random()*6.28, wander:{x:0,z:0,t:0}, aiT:0, aiEvery:1,
    tx:spot.x, tz:spot.z, foe:null, moving:false, spd:0, model:null, root:null, lite:true
  };
  c.inFront = () => false;
  c.onHurt = () => poof(c);
  c.onDeath = () => poof(c);
  return c;
}
function placeClone(c, big){
  const wantFull = S.clones.filter(o=>!o.dead && !o.lite).length < fullMax();
  if(wantFull && !attachFull(c)){ /* falls back to instanced body */ }
  if(c.lite && !ensureLite() && !attachFull(c)) return false;
  S.clones.push(c);
  smoke(c.pos.x, c.pos.y+1, c.pos.z, big ? 18 : 12);
  return true;
}
function poof(c, quiet){
  if(!c || c.dead) return;
  c.dead = true;
  if(!quiet) smoke(c.pos.x, c.pos.y+1, c.pos.z, 12);
  if(c.model) detachFull(c);
}
export function dismissAll(quiet){
  for(const c of S.clones) poof(c, quiet);
  S.clones.length = 0;
  for(const p of S.pending) refund(p);
  S.pending.length = 0;
  for(const b of S.bolts){ try{ b.mesh && b.mesh.parent && b.mesh.parent.remove(b.mesh); }catch(e){} }
  S.bolts.length = 0;
  updateLite(true);
}
export const poofAll = () => dismissAll(false);
function refund(p){
  try{ const pl = S.game && S.game.player; if(pl && !pl.dead && p && p.cost > 0) pl.chakra = Math.min(pl.maxChakra||Infinity, (pl.chakra||0) + p.cost); }catch(e){}
}

/* ---------- gate: pre-check before the game spends anything ---------- */
function gateMsg(m){ W.__SL2castMsg = m; return false; }
export function canSummon6(pl, t){
  t = t == null ? now() : t;
  const prof = W.SL && W.SL.profile;
  if(!pl || pl.dead || !prof) return "dead";
  if(bleachOn()) return "world";
  if(t - S.last6 < CFG.s6.debounceMs || t < S.castLock) return "debounce";
  if(count6() >= CFG.s6.cap) return "cap6";
  if(liveCount() + pendingCount() >= hardCap()) return "capAll";
  if((pl.chakra||0) < summonCost6(controlOf(prof, pl))) return "chakra";
  return "";
}
function multiKnown(prof){ return !!(prof && (prof.unlocked||[]).includes("multiclone")); }
export function canMulti(pl, t){
  t = t == null ? now() : t;
  const prof = W.SL && W.SL.profile;
  if(!pl || pl.dead || !prof) return { why:"dead" };
  if(!multiKnown(prof)) return { why:"sealed" };
  if(bleachOn()) return { why:"world" };
  if(t - S.lastMulti < CFG.multi.cooldownMs || t < S.castLock) return { why:"cooldown", wait: Math.ceil((CFG.multi.cooldownMs - (t - S.lastMulti))/1000) };
  if(S.pending.length) return { why:"busy" };
  const ctrl = controlOf(prof, pl);
  const r = multiCount({ maxChakra:maxChakraOf(pl), chakra:pl.chakra, ctrl, live6:count6(), liveM:countM(), pending:0, hardCap:hardCap() });
  if(!r.n) return { why: (liveCount() >= Math.min(hardCap(), r.potential) ? "cap" : "chakra"), r };
  return { why:"", r };
}
(function gate(){
  const prev = W.__SL2castGate;
  W.__SL2castGate = function(pl, id, t){
    if(prev && !prev(pl, id, t)) return false;
    if(id !== "shadowclone" && id !== "multiclone") return true;
    try{
      if(id === "shadowclone"){
        if(pl && pl.blocking && liveCount()){ dismissAll(false); return gateMsg("Shadow clones dismissed"); }
        const why = canSummon6(pl);
        if(why === "cap6") return gateMsg("Shadow Clone limit reached (" + CFG.s6.cap + "/" + CFG.s6.cap + ")");
        if(why === "capAll") return gateMsg("Too many clones are already standing");
        if(why === "chakra") return gateMsg("Not enough chakra for another clone");
        if(why === "world") return gateMsg("Your clones can't follow you here");
        if(why === "debounce") return gateMsg("Steady... one clone at a time");
        return why ? gateMsg("The clone fizzled") : true;
      }
      const prof = W.SL && W.SL.profile;
      if(!multiKnown(prof)) return gateMsg("That slot is sealed");
      const m = canMulti(pl);
      if(m.why === "cooldown") return gateMsg("Your chakra network is still recovering (" + m.wait + "s)");
      if(m.why === "cap") return gateMsg("No room for more clones right now");
      if(m.why === "chakra") return gateMsg("Not enough chakra to call a clone squad");
      if(m.why === "busy") return gateMsg("Your clones are still arriving");
      if(m.why === "world") return gateMsg("Your clones can't follow you here");
      return m.why ? gateMsg("The technique fizzled") : true;
    }catch(e){ return true; }
  };
})();

/* ---------- casts (called by the game's jutsu system after the cast pose) ---------- */
export function cast(game, player, mul, id, multi){
  try{
    const prof = W.SL && W.SL.profile;
    if(!game || !player || player.dead || !prof) return false;
    S.game = game;
    if(!harvest(game)) return false;
    const ok = multi ? castMulti(game, player, prof) : castOne(game, player, prof);
    if(!ok){ try{ const k = multi ? "multiclone" : "shadowclone"; if(player.cool && player.cool[k] > 1) player.cool[k] = 0.5; }catch(e){} }
    return ok;
  }catch(e){ console.warn("clone cast", e); return false; }
}
function castOne(game, pl, prof){
  const t = now();
  const why = canSummon6(pl, t);         // authoritative re-check
  if(why) return false;
  const spot = findSpot(pl.pos.x, pl.pos.y, pl.pos.z, pl.yaw||0, occupied(), { inside: S.trial && S.site && S.site.inside });
  if(!spot){ toast("No room for a clone here"); return false; }
  const cost = summonCost6(controlOf(prof, pl));
  if((pl.chakra||0) < cost) return false;
  const c = makeClone("6", spot, pl.yaw||0, count6());
  if(!placeClone(c)) return false;
  pl.chakra = Math.max(0, pl.chakra - cost);
  S.last6 = t;
  return true;
}
function castMulti(game, pl, prof){
  const t = now();
  const m = canMulti(pl, t);             // authoritative re-check
  if(m.why) return false;
  const r = m.r;
  pl.chakra = Math.max(0, pl.chakra - r.spend);
  S.lastMulti = t; S.castLock = t + 250;
  const ws = isMobile() ? CFG.multi.waveSizeMobile : CFG.multi.waveSizeDesktop;
  for(let i=0; i<r.n; i++) S.pending.push({ at: t + 260 + Math.floor(i/ws)*CFG.multi.waveGapMs, cost: r.costs[i], idx:i, n:r.n, spot:null });
  try{
    if(game.fx && S.V3){
      const p = new S.V3(pl.pos.x, pl.pos.y+1, pl.pos.z);
      game.fx.smoke(p, Math.min(40, 16 + r.n));
      game.fx.emit && game.fx.emit(p, { n: Math.min(70, 24 + r.n*2), color:0x9fd8ff, color2:0xffffff, speed:9, up:1.2, life:0.9, size:0.8 });
    }
    game.shake && game.shake(Math.min(0.7, 0.25 + r.n*0.015));
  }catch(e){}
  toast(r.n + " shadow clone" + (r.n>1?"s":"") + " answer the call");
  return true;
}
function runPending(t){
  if(!S.pending.length) return;
  const g = S.game, pl = g && g.player; if(!pl) return;
  let builds = isMobile() ? CFG.multi.perFrameMobile : CFG.multi.perFrameDesktop, lites = 6;
  const occ = occupied();
  while(S.pending.length && S.pending[0].at <= t && (builds > 0 || lites > 0)){
    const p = S.pending[0];
    if(liveCount() >= hardCap()){ S.pending.shift(); refund(p); continue; }
    const spot = findSpot(pl.pos.x, pl.pos.y, pl.pos.z, pl.yaw||0, occ, { wide:true, spread:1.6, r0:2.2, inside: S.trial && S.site && S.site.inside });
    S.pending.shift();
    if(!spot){ refund(p); continue; }
    const c = makeClone("m", spot, pl.yaw||0, liveCount());
    const full = S.clones.filter(o=>!o.dead && !o.lite).length < fullMax();
    if(full){ if(builds <= 0){ S.pending.unshift(p); break; } builds--; } else { if(lites <= 0){ S.pending.unshift(p); break; } lites--; }
    if(!placeClone(c, p.idx % 5 === 0)){ refund(p); continue; }
    occ.push({ x:spot.x, z:spot.z });
  }
}

/* ---------- enemies pick a clone to swing at ---------- */
export function enemyTarget(game, enemy){
  if(!S.clones.length || !game || !game.player || game.player.dead) return null;
  const ep = enemy && enemy.pos; if(!ep) return null;
  let best = null, bd = 13;
  for(const c of S.clones){
    if(c.dead) continue;
    const d = Math.hypot(c.pos.x-ep.x, c.pos.z-ep.z);
    if(d < bd){ bd = d; best = c; }
  }
  if(!best) return null;
  const dp = Math.hypot(game.player.pos.x-ep.x, game.player.pos.z-ep.z);
  if(dp < bd - 1.5) return null;
  return best;
}

function dmgOf(prof, mult){
  const lvl = (prof && prof.level) || 1;
  const n = liveCount();
  const crowd = n > 9 ? Math.min(1, 3/Math.sqrt(n)) : 1;   // a 30-clone squad is not 30x damage
  return Math.max(1, Math.round((7 + lvl*1.3) * (mult||1) * crowd));
}

/* ---------- per-frame update ---------- */
let lastT = 0;
function tick(t){
  try{ tickBody(t); }catch(e){ console.warn("clone tick", e); }
  if(S.attached && W.requestAnimationFrame) requestAnimationFrame(tick);
}
export function tickBody(t){
  const t0 = now();
  const dt = Math.min(0.05, (t - lastT)/1000 || 0.016); lastT = t;
  S.frame++;
  const g = W.SL && W.SL.game;
  if(!g || !(W.SL && W.SL.playing) || !g.scene || bleachOn() || (W.SL && W.SL.realmOpen)){
    if(S.clones.length || S.pending.length || S.bolts.length) dismissAll(true);
    clearRemote();
    if(S.site && S.site.away) try{ S.site.away(); }catch(e){}
    hud(t, true);
    return;
  }
  if(S.game !== g){ dismissAll(true); disposeLite(); S.game = g; S.liteFail = false; }
  if(g.scene !== S.scene){ if(S.scene) { dismissAll(true); disposeLite(); S.liteFail = false; } S.scene = g.scene; }
  harvest(g);
  const prof = W.SL.profile;
  if(prof && prof !== S.lastProfile){ if(S.lastProfile) dismissAll(true); S.lastProfile = prof; migrate(prof); }
  const pl = g.player;
  if(!pl || pl.dead){ if(S.clones.length || S.pending.length) dismissAll(true); hud(t); siteTick(dt, t, pl); return; }
  for(const c of S.clones) if(!c.dead && c.root && c.root.parent !== g.scene) poof(c, true);
  if(S.lastPos && Math.hypot(pl.pos.x - S.lastPos.x, pl.pos.z - S.lastPos.z) > 25 && liveCount()) dismissAll(true);   // travelled/teleported
  S.lastPos = { x:pl.pos.x, z:pl.pos.z };

  runPending(t);
  drainTick(pl, dt);
  if(S.frame % 60 === 0) enforceSlots(prof);

  if(t - S.foeT > CFG.ai.foeScanMs){
    S.foeT = t;
    S.foes = (g.enemies||[]).filter(e=>e && !e.dead && !e.isDummy && !(e.veiled && !e.rinSeen) && e.pos && Math.hypot(e.pos.x-pl.pos.x, e.pos.z-pl.pos.z) < CFG.ai.playerRange);
  }
  if(t - S.lodT > CFG.lod.reassignMs){ S.lodT = t; assignLod(g); }

  let si = 0; for(const c of S.clones) if(!c.dead) c.slot = si++;   // formation slots stay unique as clones come and go
  const n = S.clones.length;
  const every = n <= 10 ? 1 : n <= 20 ? 2 : 3;   // AI decisions are staggered with count
  const tt = t/1000;
  const still = (pl.speedNow||0) < 0.4;
  const cam = g.camera && g.camera.position;
  // spatial grid for separation
  const grid = new Map(), CS = 2;
  for(const c of S.clones){ if(c.dead) continue; const k = Math.floor(c.pos.x/CS)*73856 + Math.floor(c.pos.z/CS); let a = grid.get(k); if(!a) grid.set(k, a = []); a.push(c); }
  const T = terr();
  for(let i=0; i<S.clones.length; i++){
    const c = S.clones[i];
    if(c.dead) continue;
    if(!S.trial && t - c.born > c.life){ poof(c); continue; }
    const far = cam ? Math.hypot(cam.x - c.pos.x, cam.z - c.pos.z) > CFG.lod.farDist : false;
    const step = far ? every*2 : every;
    if((S.frame + c.uid) % step === 0) think(c, pl, prof, tt, still, dt*step);
    move(c, pl, dt, grid, CS, T);
    act(c, g, prof, dt);
    visual(c, pl, dt, tt, far, (S.frame + c.uid) % (far ? 3 : (n > 16 ? 2 : 1)) === 0);
  }
  S.clones = S.clones.filter(c=>!c.dead);
  bolts(g, dt);
  enemySwings(g);
  updateLite(false);
  if(S.trial && S.site && S.site.tick) {} // trial runs in siteTick
  siteTick(dt, t, pl);
  mpSync(t);
  remoteTick(dt, t);
  injectMenu();
  hud(t);
  const ms = now() - t0; S.perf.tickMs = S.perf.tickMs*0.95 + ms*0.05; S.perf.frames++;
}

function drainTick(pl, dt){
  const prof = W.SL && W.SL.profile;
  if(!liveCount()) return;
  const ctrl = controlOf(prof, pl);
  let rate = totalDrain(count6(), countM(), ctrl)*dt;
  let shed = false;
  while(rate > (pl.chakra||0) && liveCount()){
    // shed the newest clone until the upkeep is affordable again
    let newest = null; for(const c of S.clones) if(!c.dead && (!newest || c.born >= newest.born)) newest = c;
    if(!newest) break; poof(newest); shed = true;
    S.clones = S.clones.filter(c=>!c.dead);
    rate = totalDrain(count6(), countM(), ctrl)*dt;
  }
  pl.chakra = Math.max(0, (pl.chakra||0) - rate);
  if(shed && !liveCount()){
    for(const p of S.pending) refund(p); S.pending.length = 0;
    toast("Out of chakra: your shadow clones vanished");
  }
}

function think(c, pl, prof, tt, still, dt){
  // pick foe
  let best = null, bd = CFG.ai.foeRange;
  for(const e of S.foes){ if(e.dead) continue; const d = Math.hypot(e.pos.x-c.pos.x, e.pos.z-c.pos.z); if(d < bd){ bd = d; best = e; } }
  c.foe = best;
  if(best){ c.tx = best.pos.x; c.tz = best.pos.z; c.stop = 1.9; c.run = 7.5; return; }
  // formation: rings around the player, slowly drifting, idle fidgets when the player stands still
  const n = Math.max(1, liveCount());
  const idx = c.slot % Math.max(1, n);
  const ring = idx < 8 ? 0 : idx < 20 ? 1 : 2;
  const per = ring === 0 ? Math.min(8, n) : ring === 1 ? Math.min(12, n-8) : Math.max(1, n-20);
  const k = ring === 0 ? idx : ring === 1 ? idx-8 : idx-20;
  const R = 2.3 + ring*1.45;
  const arc = ring === 0 && n <= 4;   // a few clones flank behind, a crowd surrounds
  const a = (pl.yaw||0) + Math.PI + (arc ? (k - (per-1)/2)*0.8 : (k/per)*Math.PI*2 + ring*0.4) + Math.sin(tt*0.3 + c.phase)*0.12;
  c.wander.t -= dt;
  if(c.wander.t <= 0){ c.wander.t = still ? 1.5 + Math.random()*2.5 : 0.8; const wr = still ? 0.9 : 0.25; c.wander.x = (Math.random()-0.5)*wr*2; c.wander.z = (Math.random()-0.5)*wr*2; c.lookAt = still && Math.random() < 0.4 ? Math.random()*6.28 : null; }
  c.tx = pl.pos.x + Math.sin(a)*R + c.wander.x; c.tz = pl.pos.z + Math.cos(a)*R + c.wander.z;
  c.stop = 0.25; c.run = Math.hypot(c.tx - c.pos.x, c.tz - c.pos.z) > 6 ? 8 : 5.2;
}
function move(c, pl, dt, grid, CS, T){
  let dx = c.tx - c.pos.x, dz = c.tz - c.pos.z;
  const d = Math.hypot(dx, dz);
  let vx = 0, vz = 0;
  if(d > (c.stop||0.3) + 0.05){ const sp = Math.min(d, (c.run||5)*dt); vx = dx/d*sp; vz = dz/d*sp; }
  // separation from neighbours and the player
  const gx = Math.floor(c.pos.x/CS), gz = Math.floor(c.pos.z/CS);
  let sx = 0, sz = 0;
  for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++){
    const a = grid.get((gx+i)*73856 + (gz+j)); if(!a) continue;
    for(const o of a){ if(o === c || o.dead) continue; const ex = c.pos.x-o.pos.x, ez = c.pos.z-o.pos.z, e = Math.hypot(ex, ez); if(e < CFG.place.minSep && e > 1e-4){ const f = (CFG.place.minSep - e)/CFG.place.minSep; sx += ex/e*f; sz += ez/e*f; } }
  }
  const px = c.pos.x - pl.pos.x, pz = c.pos.z - pl.pos.z, pd = Math.hypot(px, pz);
  if(pd < 1.1 && pd > 1e-4){ sx += px/pd*(1.1-pd); sz += pz/pd*(1.1-pd); }
  vx += sx*dt*4; vz += sz*dt*4;
  const nx = c.pos.x + vx, nz = c.pos.z + vz;
  const ny = groundY(nx, nz, c.pos.y);
  if(Math.abs(ny - c.pos.y) < 1.2 || ny < c.pos.y){   // never climb walls or cliffs
    c.pos.x = nx; c.pos.z = nz;
  }
  if(T && T.resolveCollision){ try{ T.resolveCollision(c.pos, 0.4); }catch(e){} }
  c.pos.y = groundY(c.pos.x, c.pos.z, c.pos.y);
  const moved = Math.hypot(vx, vz);
  c.moving = moved > 0.002;
  c.spd = dt > 0 ? moved/dt : 0;
  if(c.moving && d > 0.3) c.yaw = turn(c.yaw, Math.atan2(dx, dz), dt*10);
  else if(c.foe && !c.foe.dead) c.yaw = turn(c.yaw, Math.atan2(c.foe.pos.x-c.pos.x, c.foe.pos.z-c.pos.z), dt*10);
  else if(c.lookAt != null) c.yaw = turn(c.yaw, c.lookAt, dt*2);
  else c.yaw = turn(c.yaw, Math.atan2(pl.pos.x-c.pos.x, pl.pos.z-c.pos.z) + Math.PI*0.0 + Math.sin(c.phase)*0.6, dt*2);
}
function turn(a, b, k){ let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d*Math.min(1, k); }
function act(c, g, prof, dt){
  const enemy = c.foe; if(!enemy || enemy.dead) return;
  const ed = Math.hypot(enemy.pos.x - c.pos.x, enemy.pos.z - c.pos.z);
  if(ed < 2.2){
    c.meleeCd -= dt;
    if(c.meleeCd <= 0){
      c.meleeCd = 1.05 + Math.random()*0.5; c.lungeT = 0.18; c.atkT = 0;
      try{ W.SL.applyHit(enemy, { dmg: dmgOf(prof, 1), from:{ pos:c.pos }, knock:4, kind:"melee" }); }catch(e){}
    }
  } else if(ed > 3 && ed < 14 && S.Mesh && S.MeshBasic && S.Sphere && S.bolts.length < CFG.ai.maxBolts){
    c.boltCd -= dt;
    if(c.boltCd <= 0){
      c.boltCd = 2.2 + Math.random() + liveCount()*0.08; c.atkT = 0;
      try{
        const m = new S.Mesh(boltGeo(), boltMat());
        const from = new S.V3(c.pos.x, c.pos.y+1.2, c.pos.z);
        const to = new S.V3(enemy.pos.x, enemy.pos.y+1.1, enemy.pos.z);
        const dir = to.sub(from).normalize();
        m.position.copy(from); g.scene.add(m);
        S.bolts.push({ pos:from, dir, speed:16, life:1.1, mesh:m, dmg:dmgOf(prof, 0.75) });
      }catch(e){}
    }
  }
}
let _bg = null, _bm = null;
function boltGeo(){ return _bg || (_bg = new S.Sphere(0.18, 10, 8)); }
function boltMat(){ return _bm || (_bm = new S.MeshBasic({ color:0x9fd8ff, transparent:true, opacity:0.85 })); }
function visual(c, pl, dt, tt, far, doAnim){
  c.lungeT = Math.max(0, c.lungeT - dt); c.atkT += dt;
  if(c.lite || !c.root) return;
  const bob = c.moving ? Math.abs(Math.sin(tt*9 + c.phase))*0.05 : 0;
  let lx = 0, lz = 0;
  if(c.lungeT > 0){ const k = Math.sin(Math.PI*(1 - c.lungeT/0.18))*0.4; lx = Math.sin(c.yaw)*k; lz = Math.cos(c.yaw)*k; }
  c.root.position.set(c.pos.x + lx, c.pos.y + bob, c.pos.z + lz);
  c.root.rotation.y = c.yaw;
  if(doAnim && c.model && c.model.animate){
    c.animAcc = (c.animAcc||0) + dt;
    try{ c.model.animate(c.animAcc, { speed: c.moving ? Math.min(8, c.spd) : 0, state: c.atkT < 0.3 ? "light1" : "idle", t: c.atkT, grounded:true }); }catch(e){}
    c.animAcc = 0;
  } else c.animAcc = (c.animAcc||0) + dt;
}
function updateLite(force){
  const L = S.lite; if(!L) return;
  let i = 0; const d = L.dummy;
  const tt = now()/1000;
  for(const c of S.clones){
    if(c.dead || !c.lite) continue;
    const bob = c.moving ? Math.abs(Math.sin(tt*9 + c.phase))*0.06 : Math.sin(tt*1.7 + c.phase)*0.02;
    d.position.set(c.pos.x, c.pos.y + 0.62 + bob, c.pos.z); d.rotation.set(0, c.yaw, c.moving ? 0.08 : 0); d.scale.set(1,1,1); d.updateMatrix();
    L.body.setMatrixAt(i, d.matrix);
    d.position.set(c.pos.x, c.pos.y + 1.45 + bob, c.pos.z); d.updateMatrix();
    L.head.setMatrixAt(i, d.matrix);
    i++;
  }
  if(L.body.count !== i || i || force){ L.body.count = i; L.head.count = i; L.body.instanceMatrix.needsUpdate = true; L.head.instanceMatrix.needsUpdate = true; }
}
function assignLod(g){
  const cam = g.camera && g.camera.position, pl = g.player;
  const ref = cam || (pl && pl.pos); if(!ref) return;
  const arr = S.clones.filter(c=>!c.dead);
  if(arr.length <= fullMax()){
    let built = 0;
    for(const c of arr) if(c.lite && built < 1){ if(attachFull(c)) built++; }
    return;
  }
  arr.sort((a,b)=>Math.hypot(a.pos.x-ref.x, a.pos.z-ref.z) - Math.hypot(b.pos.x-ref.x, b.pos.z-ref.z));
  const fm = fullMax();
  let swaps = 0;
  if(!ensureLite()) return;
  for(let i=fm; i<arr.length; i++) if(!arr[i].lite && swaps < 2){ detachFull(arr[i]); swaps++; }
  for(let i=0; i<fm && i<arr.length; i++) if(arr[i].lite && swaps < 3){ if(S.clones.filter(o=>!o.dead && !o.lite).length < fm && attachFull(arr[i])) swaps++; }
}
function bolts(g, dt){
  for(const b of S.bolts){
    b.life -= dt;
    b.pos.x += b.dir.x*b.speed*dt; b.pos.y += b.dir.y*b.speed*dt; b.pos.z += b.dir.z*b.speed*dt;
    b.mesh.position.copy(b.pos);
    if(b.life <= 0) b.dead = true;
    else for(const e2 of (g.enemies||[])){
      if(e2.dead) continue;
      const dd = Math.hypot(e2.pos.x-b.pos.x, e2.pos.z-b.pos.z);
      if(dd < 0.9 + (e2.radius||0.45) && Math.abs(e2.pos.y-b.pos.y) < 2){
        try{ W.SL.applyHit(e2, { dmg:b.dmg, from:{ pos:b.pos }, knock:3, kind:"jutsu" }); }catch(e){}
        b.dead = true; break;
      }
    }
    if(b.dead && b.mesh && b.mesh.parent){ try{ smoke(b.pos.x, b.pos.y, b.pos.z, 6); b.mesh.parent.remove(b.mesh); }catch(e){} }
  }
  S.bolts = S.bolts.filter(b=>!b.dead);
}
function enemySwings(g){
  if(!S.clones.length) return;
  for(const e of (g.enemies||[])){
    if(e.dead) continue;
    let tg = null; try{ tg = e.target ? e.target() : null; }catch(err){ tg = null; }
    if(tg && tg.isClone && !tg.dead && e.state === "attack" && e.t > 0.08 && Math.hypot(e.pos.x-tg.pos.x, e.pos.z-tg.pos.z) < 2.8) poof(tg);
  }
}

/* ---------- profile: slot 6 home, sealed slot 7, old saves ---------- */
const SLOT6 = 5, SLOT7 = 6;   // jutsuSlots index (keys 6 and 7)
export function migrate(prof){
  try{
    if(!prof) return;
    prof.unlocked = Array.isArray(prof.unlocked) ? prof.unlocked : [];
    if(!prof.unlocked.includes("shadowclone")) prof.unlocked.push("shadowclone");
    const st = prof.cl2 && typeof prof.cl2 === "object" ? prof.cl2 : (prof.cl2 = {});
    const s = prof.jutsuSlots;
    if(!Array.isArray(s)) return;
    while(s.length < 10) s.push(null);
    const unlocked = multiKnown(prof);
    if(unlocked && !st.mu){ st.mu = 1; st.via = st.via || "legacy"; }   // bought the old scroll or staff-granted: kept
    if((st.v||0) < 2){
      // 1) Shadow Clone lives on slot 6
      if(s[SLOT6] !== "shadowclone"){
        const cur = s.indexOf("shadowclone"), occ = s[SLOT6];
        s[SLOT6] = "shadowclone";
        if(cur >= 0 && cur !== SLOT7) s[cur] = occ;
        else { if(cur === SLOT7) s[SLOT7] = null; if(occ) placeFree(s, occ); }
      }
      // 2) slot 7 is kept free for the sealed technique
      if(!unlocked && s[SLOT7] && s[SLOT7] !== "multiclone"){ const o = s[SLOT7]; if(placeFree(s, o)) s[SLOT7] = null; }
      if(unlocked && s.indexOf("multiclone") < 0 && !s[SLOT7]) s[SLOT7] = "multiclone";
      st.v = 2;
      try{ W.__SL2saveProfile && W.__SL2saveProfile(); }catch(e){}
    }
  }catch(e){ console.warn("clone migrate", e); }
}
function placeFree(s, id){
  if(s.includes(id) && s.indexOf(id) !== SLOT6 && s.indexOf(id) !== SLOT7) return true;
  for(const i of [7, 8, 9, 4, 3, 2, 1, 0]) if(!s[i]){ s[i] = id; return true; }
  return false;   // every slot full: it stays known, just unslotted
}
function enforceSlots(prof){
  try{
    if(!prof || multiKnown(prof)) return;
    const s = prof.jutsuSlots; if(!Array.isArray(s)) return;
    if(s[SLOT7] === "multiclone") s[SLOT7] = null;
    if(s[SLOT7]){ const o = s[SLOT7]; if(placeFree(s, o)){ s[SLOT7] = null; toast("Slot 7 is sealed"); } }
  }catch(e){}
}
/* called by clx.js when the hidden trial is passed; permanent */
export function unlockSealed(){
  const prof = W.SL && W.SL.profile; if(!prof) return false;
  migrate(prof);
  const st = prof.cl2;
  if(multiKnown(prof) && st.mu) return false;
  prof.unlocked.push("multiclone");
  st.mu = 1; st.via = "trial"; st.mat = Date.now();
  const s = prof.jutsuSlots;
  if(Array.isArray(s)){
    const old = s[SLOT7];
    s[SLOT7] = "multiclone";
    if(old && old !== "multiclone") placeFree(s, old);
  }
  try{ W.__SL2saveProfile && W.__SL2saveProfile(); }catch(e){}
  return true;
}

/* ---------- HUD: slot 6 count, slot 7 seal, small active indicator ---------- */
let cssDone = false;
function css(){
  if(cssDone || !W.document || !document.head) return; cssDone = true;
  const st = document.createElement("style"); st.id = "scCss";
  st.textContent = "#scInd{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(112px + env(safe-area-inset-bottom,0px));z-index:30;pointer-events:none;background:rgba(10,12,20,.78);border:1px solid rgba(159,216,255,.45);color:#dff1ff;border-radius:999px;padding:3px 10px;font:700 12px system-ui,sans-serif;display:none;white-space:nowrap}"
    + "#scInd.hot{border-color:#ff7a5a;color:#ffd2c4}body.touch #scInd{bottom:auto;top:calc(70px + env(safe-area-inset-top,0px))}"
    + ".jslot.scSeal .ic{opacity:.45;filter:grayscale(1)}.jslot.scFull .c{color:#ff9a7a}.jslot.scSlot .c{font-size:10px;letter-spacing:-.02em}";
  document.head.appendChild(st);
}
function hud(t, off){
  if(!W.document || !document.body) return;
  if(t - S.hudT < (off ? 400 : 120)) return; S.hudT = t;
  try{
    css();
    const prof = W.SL && W.SL.profile, pl = S.game && S.game.player;
    let ind = document.getElementById("scInd");
    const n = liveCount();
    if(!ind){ ind = document.createElement("div"); ind.id = "scInd"; ind.setAttribute("aria-live","polite"); document.body.appendChild(ind); }
    if(off || !n || !prof || !pl){ ind.style.display = "none"; }
    else {
      const rate = totalDrain(count6(), countM(), controlOf(prof, pl));
      ind.textContent = String.fromCodePoint(128101) + " " + n + " clone" + (n>1?"s":"") + " \u00b7 -" + rate.toFixed(rate < 10 ? 1 : 0) + " chakra/s";
      ind.classList.toggle("hot", rate > 20);
      ind.style.display = "block";
    }
    if(off || !prof || !Array.isArray(prof.jutsuSlots)) return;
    const c6 = count6(), sealed = !multiKnown(prof);
    const label6 = c6 + "/" + CFG.s6.cap;
    const s = prof.jutsuSlots;
    const desk = document.querySelectorAll(".jbar .jslot:not(.item)");
    for(let i=0; i<desk.length && i<10; i++) paintSlot(desk[i], s[i] || null, i, label6, sealed, c6, false);
    for(const b of document.querySelectorAll("#tjutsu .jslot:not(.item)")){
      if(b.classList.contains("fbOff")) continue;
      const raw = (b.dataset.id || "").split("|")[0];
      const m = /^Empty slot (\d+)$/.exec(b.getAttribute("aria-label") || "");
      const idx = m ? parseInt(m[1], 10) - 1 : -1;
      paintSlot(b, raw && raw !== "scx" ? raw : null, idx, label6, sealed, c6, true);
    }
  }catch(e){}
}
function jName(id){ try{ const c = ctxC(); return (c && c.JUTSU && c.JUTSU[id] && c.JUTSU[id].name) || (id === "shadowclone" ? "Shadow Clone" : ""); }catch(e){ return ""; } }
function paintSlot(b, id, idx, label6, sealed, c6, touch){
  if(!b) return;
  const c = b.querySelector(".c"), ic = b.querySelector(".ic");
  const isSeal = sealed && idx === SLOT7 && !id;
  b.classList.toggle("scSeal", isSeal);
  if(isSeal){ if(ic && ic.textContent !== "?") ic.textContent = "?"; if(!touch) b.title = "Slot 7: undiscovered"; else b.setAttribute("aria-label","Empty slot 7"); return; }
  if(id === "shadowclone"){
    b.classList.add("scSlot"); b.classList.toggle("scFull", c6 >= CFG.s6.cap);
    if(c && c.textContent !== label6) c.textContent = label6;
    if(!touch){ const pl = S.game && S.game.player; const r = pl ? totalDrain(c6, countM(), controlOf(W.SL.profile, pl)) : 0; b.title = "Shadow Clone " + label6 + (r ? " \u00b7 -" + r.toFixed(1) + " chakra/s" : "") + " \u00b7 block + cast to dismiss"; }
  } else if(id === "multiclone" && !sealed){
    b.classList.add("scSlot"); b.classList.remove("scFull");
    const wait = Math.max(0, Math.ceil((CFG.multi.cooldownMs - (now() - S.lastMulti))/1000));
    const v = S.lastMulti && wait > 0 ? wait + "s" : String(countM());
    if(c && c.textContent !== v) c.textContent = v;
  } else if(b.classList.contains("scSlot")){
    b.classList.remove("scSlot","scFull"); b.dataset.id = "scx";   // let the game repaint this slot
  }
}
/* jutsu menu: hide the sealed slot and its assign buttons, explain clone costs */
function injectMenu(){
  if(!(W.SL && W.SL.menuOpen) || !W.document) return;
  if(S.frame % 15) return;
  try{
    const prof = W.SL.profile; if(!prof) return;
    const sealed = !multiKnown(prof);
    if(sealed){
      const tile = document.querySelector('.tile[data-empty="7"]');
      if(tile && !tile.dataset.scSeal){ tile.dataset.scSeal = "1"; tile.innerHTML = '<div class="t">? <span class="pill">Slot 7</span></div><div class="d muted">Undiscovered</div>'; tile.style.opacity = ".55"; }
      for(const b of document.querySelectorAll('button[data-slot$=":6"]')) b.style.display = "none";
    }
    for(const tile of document.querySelectorAll(".tile")){
      if(tile.dataset.scCost) continue;
      const tl = tile.querySelector(".t"); if(!tl) continue;
      const txt = tl.textContent || "";
      const isSC = txt.indexOf(jName("shadowclone")) >= 0 && txt.indexOf(jName("multiclone")) < 0;
      const isM = !sealed && txt.indexOf(jName("multiclone")) >= 0;
      if(!isSC && !isM) continue;
      for(const d of tile.querySelectorAll(".d")){
        if(/^Cost 0 chakra/.test(d.textContent||"")){
          const pl = S.game && S.game.player, ctrl = controlOf(prof, pl);
          d.textContent = isSC ? ("Cost " + summonCost6(ctrl) + " chakra per clone + upkeep \u00b7 up to " + CFG.s6.cap) : ("Cost " + Math.round(CFG.multi.cost*(1-CFG.multi.costCtrl*ctrl)) + "+ chakra per clone + upkeep \u00b7 cooldown " + Math.round(CFG.multi.cooldownMs/1000) + "s");
          tile.dataset.scCost = "1";
        }
      }
    }
  }catch(e){}
}

/* ---------- multiplayer: others see your clones, nobody can push your counts ---------- */
function mpSync(t){
  const n = liveCount();
  if(n === S.mpN || t - S.mpT < 500) return;
  S.mpN = n; S.mpT = t;
  try{ const c = ctxC(); c && c.bus && c.bus.emit("ckev", { k:"ck", id:"cl:" + Math.min(99, n) }); }catch(e){}
}
function wrapRemote(){
  try{
    const g = S.game, ck = g && g.ck;
    if(!ck || S.mpWrapped === ck || typeof ck.remoteEv !== "function") return;
    const orig = ck.remoteEv.bind(ck);
    ck.remoteEv = function(rp, e){
      try{ if(e && typeof e.id === "string" && /^cl:\d{1,2}$/.test(e.id)){ remoteSet(rp, parseInt(e.id.slice(3), 10)); return; } }catch(err){}
      return orig(rp, e);
    };
    S.mpWrapped = ck;
  }catch(e){}
}
function remoteSet(rp, n){
  if(!rp || !rp.model || !rp.model.root || !S.game) return;
  const per = isMobile() ? CFG.remote.perPlayerMobile : CFG.remote.perPlayerDesktop;
  n = Math.max(0, Math.min(per, n|0));   // visual only, clamped: a remote can never touch local counts
  let R = S.remote.find(r=>r.rp === rp);
  if(!R){ R = { rp, list:[] }; S.remote.push(R); }
  R.t = now();
  const others = S.remote.reduce((a, r)=>a + (r === R ? 0 : r.list.length), 0);
  n = Math.min(n, Math.max(0, CFG.remote.total - others));
  while(R.list.length > n){ const p = R.list.pop(); smoke(p.position.x, p.position.y+1, p.position.z, 8); try{ p.parent && p.parent.remove(p); }catch(e){} }
  while(R.list.length < n){
    let p = null; try{ p = rp.model.root.clone(true); }catch(e){}
    if(!p) break;
    p.traverse(o=>{ if(o.isSprite) o.visible = false; });
    const k = R.list.length, a = (rp.yaw||0) + Math.PI + (k - (n-1)/2)*0.7;
    p.position.set(rp.pos.x + Math.sin(a)*2.2, rp.pos.y, rp.pos.z + Math.cos(a)*2.2);
    p.userData.scA = a - (rp.yaw||0); try{ S.game.scene.add(p); }catch(e){}
    smoke(p.position.x, p.position.y+1, p.position.z, 10);
    R.list.push(p);
  }
}
function remoteTick(dt, t){
  wrapRemote();
  for(const R of S.remote){
    const rp = R.rp;
    const gone = !rp || !rp.model || !rp.model.root || !rp.model.root.parent || t - R.t > CFG.remote.lifeMs;
    if(gone){ for(const p of R.list){ try{ p.parent && p.parent.remove(p); }catch(e){} } R.list.length = 0; R.dead = true; continue; }
    const tt = t/1000;
    R.list.forEach((p, k)=>{
      const a = (rp.yaw||0) + p.userData.scA + Math.sin(tt*0.4 + k)*0.1;
      const x = rp.pos.x + Math.sin(a)*2.3, z = rp.pos.z + Math.cos(a)*2.3;
      p.position.x += (x - p.position.x)*Math.min(1, dt*4); p.position.z += (z - p.position.z)*Math.min(1, dt*4);
      p.position.y = groundY(p.position.x, p.position.z, rp.pos.y);
      p.rotation.y = rp.yaw||0;
    });
  }
  S.remote = S.remote.filter(r=>!r.dead);
}
function clearRemote(){ for(const R of S.remote) for(const p of R.list){ try{ p.parent && p.parent.remove(p); }catch(e){} } S.remote.length = 0; }

/* ---------- the hidden site loads only when you are near it ---------- */
const _SQ = "1lh.12p";   // packed site anchor
function anchor(){ const [a,b] = _SQ.split(".").map(v=>parseInt(v,36)); return [-(a - 400), -(b - 1000)]; }
export function siteAnchor(){ return anchor(); }
function siteTick(dt, t, pl){
  try{
    if(S.site && S.site.tick) S.site.tick(dt, t);
    if(t - S.siteT < 1000) return; S.siteT = t;
    if(!pl || S.site || S.siteLoading || !openWorldOn() || bleachOn()) return;
    const [ax, az] = anchor();
    if(Math.hypot(pl.pos.x - ax, pl.pos.z - az) > 420) return;
    S.siteLoading = true;
    import(new URL("./clx.js" + new URL(import.meta.url).search, import.meta.url).href).then(m=>{
      try{ S.site = m.init(api); }catch(e){ console.warn("site", e); S.site = { tick(){} }; }
    }).catch(()=>{ S.siteLoading = false; S.siteT = t + 30000; });
  }catch(e){}
}
export const api = {
  CFG, S, count6, countM, liveCount, dismissAll, unlockSealed, controlOf, maxChakraOf, toast, smoke,
  anchor, groundY, terr, ctx: ctxC, openWorldOn, bleachOn, isMobile, now,
  setTrial(on, inside){ S.trial = !!on; if(S.site) S.site.inside = on ? inside : null; },
  game: () => W.SL && W.SL.game, profile: () => W.SL && W.SL.profile, V3: () => S.V3
};

/* ---------- attach / cleanup ---------- */
function attach(){
  const g = W.SL && W.SL.game;
  if(g && g.scene && W.SL.playing && !S.attached){
    S.attached = true; S.game = g; S.scene = g.scene;
    harvest(g);
    lastT = now();
    if(W.requestAnimationFrame) requestAnimationFrame(tick);
    return;
  }
  S.tries++; S.timer = setTimeout(attach, 1000);
}
try{ W.addEventListener && W.addEventListener("pagehide", ()=>{ try{ dismissAll(true); clearRemote(); }catch(e){} }); }catch(e){}

export const boot = attach;
export const __test = { S, tick: tickBody, attach, migrate, findSpot, hud, multiKnown, assignLod, updateLite, ensureLite, wrapRemote, remoteSet, paintSlot, enforceSlots, gate: (pl, id) => W.__SL2castGate(pl, id, 0) };
attach();
