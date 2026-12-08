/* ============================================================
   Shinobi Legacy: Remastered - SHADOW CLONE SYSTEM v2.5 (up35: remote clones ride the fast lane with real positions;
   remote clones fall back to full models when the instanced batch can't be built)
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
  place: { minSep: 1.3, playerSep: 1.4, r0: 1.9, rStep: 0.55, tries: 36, maxDy: 1.6 },
  // formation: rings around the player, slots spaced >= spacing m apart; clones keep sep m from each other
  form: { r0: 2.2, ringStep: 1.5, spacing: 1.6, sep: 1.3, playerSep: 1.35, solveMs: 250, trail: 0.55, trailAdd: 0.6, fidget: 0.22 },
  release: { key: "Shift+KeyX", label: "Release all shadow clones" },
  lod: { fullDesktop: 12, fullMobile: 6, farDist: 40, reassignMs: 450 },
  ai: { foeScanMs: 250, foeRange: 14, playerRange: 40, maxBolts: 12 },
  // up19: remote players' clones (visual only). rendered per remote player and in total, full models per remote player;
  // staleMs: the player's visuals stopped running; packetMs: no packet from them; legacy cl:N events from older clients last legacyLifeMs
  remote: { perPlayerDesktop: 10, perPlayerMobile: 5, totalDesktop: 30, totalMobile: 12, fullPerPlayerDesktop: 3, fullPerPlayerMobile: 1,
            staleMs: 4000, packetMs: 15000, legacyLifeMs: 120000, evSettleMs: 400, evGapMs: 1200,
            // up30: the clone state also rides as a short alphanumeric ck event ("clx" + 5 chars) re-sent every hbMs while clones
            // are out, because the live server does not relay vx.cl. A heartbeat state lasts hbLifeMs; release is sent hbOffN times.
            hbMs: 3000, hbMinGapMs: 600, hbLifeMs: 10000, hbOffN: 2, hbOffGapMs: 1500,
            // up35: fast lane (slnet.js): count + up to sendN clone positions per frame; a fast state wins for fastMs, and after
            // that as long as the slower vx.cl still says the same. liteWaitMs: give the instanced batch this long, then
            // draw every shown clone as a full model (before, a failed batch left only the 1 (phone) or 3 (PC) full models)
            fastMs: 3000, sendN: 10, liteWaitMs: 1500 },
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
  lite:null, liteFail:false, lodT:0, foeT:0, foes:[], hudT:0, mpN:-1, mpT:0, mpWrapped:null, mpSeed:0, mpLastN:-1, mpChT:0, rSeen:new Map(), rGone:new WeakMap(), hbLast:"", hbT:-1e9, hbChT:0, hbSeen:"", hbOff:0,
  net:{ sentVx:0, sentHb:0, sentLegacy:0, rxVx:0, rxHb:0, rxLegacy:0, lastVia:"" }, rMat:new Map(), rBuildF:-1,
  trial:false, site:null, siteLoading:false, siteT:0, frame:0, uid:0,
  V3:null, grpC:null, Mesh:null, Sphere:null, MeshBasic:null, Color:null, Inst:null,
  perf:{ tickMs:0, frames:0 },
  formT:0, formDirty:true, fYaw:0, fOff:0, pv:{x:0,z:0}, fc:{x:0,z:0}, relHeld:false, relT:0, liteKey:"", descT:0, tpl:null, tplKey:"", liteSig:"", sigT:0, bakeFails:0
};

/* ---------- formulas (pure, exported for tests) ---------- */
export function drainMul(x){
  const D = CFG.drain;
  if(x <= 0) return 0;
  return 1 + D.lin*(x-1) + D.hiK*Math.pow(Math.max(0, x - D.hiStart), 2);
}
function curve(neff, ctrl){
  const D = CFG.drain;
  if(!(neff > 0)) return 0;
  return D.base * neff * drainMul(neff) * (1 - D.ctrlCut*clamp01(ctrl||0));
}
/* up13: slot 6 clones and the slot 7 squad are paid from two separate curves.
   Before, both were fed into ONE steep curve, so 3 slot-6 clones on top of a
   27-clone squad pushed the upkeep from ~20/s to ~118/s. */
export function drain6(n6, ctrl){ return curve(n6||0, ctrl); }
export function drainSquad(nm, ctrl){ return curve(CFG.drain.multiWeight*(nm||0), ctrl); }
export function totalDrain(n6, nm, ctrl){ return drain6(n6, ctrl) + drainSquad(nm, ctrl); }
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
    try{ if(W.__SL2markMod) c += Math.max(0, Number(W.__SL2markMod("control")) || 0); }catch(e){}   // Binding Mark (marks.js), capped below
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
function ctxT(){ const c = ctxC(); return t3x165(c && c.T3 || null); }
/* up165: the game's T3 kit lacks Matrix4/Matrix3/BufferGeometry/BufferAttribute, so bakeAvatar always threw and the
   far-tier clone batch never built. Fill only what is missing, into a private view (the shared kit is untouched).
   Kill switch: localStorage.slClone165 = "0" or window.__slClone165 = false. */
let _t3xSrc = null, _t3xOut = null;
function t3x165(t){
  try{
    if(!t) return t;
    if(W.__slClone165 === false) return t;
    try{ if(W.localStorage && W.localStorage.getItem("slClone165") === "0") return t; }catch(e){}
    if(t === _t3xSrc && _t3xOut) return _t3xOut;
    const X = W.__SLT3x165; if(!X) return t;
    const add = {}; let n = 0;
    for(const k of ["Matrix4", "Matrix3", "BufferGeometry", "BufferAttribute"]) if(!t[k] && typeof X[k] === "function"){ add[k] = X[k]; n++; }
    _t3xSrc = t; _t3xOut = n ? Object.assign(Object.create(t), add) : t;
    return _t3xOut;
  }catch(e){ return t; }
}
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
function syncLook(){
  const k = appearanceKey();
  if(k !== S.poolKey){ disposePool(); S.poolKey = k; S.liteFail = false; S.bakeFails = 0; }
}
function takeModel(){
  syncLook();
  return S.pool.pop() || buildFull();
}
function giveModel(m){
  if(!m || !m.root) return;
  try{ if(m.root.parent) m.root.parent.remove(m.root); }catch(e){}
  if(S.pool.length < fullMax() + 2) S.pool.push(m);
  else disposeModel(m);
}
function disposeModel(m){ try{ m.root.traverse(o=>{ if(o.isMesh && o.geometry && o.geometry.dispose && !o.userData.g3body && !inG3(o)) o.geometry.dispose(); }); }catch(e){} }
// g3d body and gear geometry is cached and shared by every character: never dispose it here
function inG3(o){ for(let p = o.parent; p; p = p.parent) if(p.name && p.name.startsWith("g3:")) return true; return false; }
function disposePool(){ for(const m of S.pool) disposeModel(m); S.pool.length = 0; for(const v of S.matCache.values()){ try{ v.dispose && v.dispose(); }catch(e){} } S.matCache.clear(); }

/* up16: the far tier is a bake of the SAME visible meshes a full clone renders.
   The real character builder swaps in the g3d blocky body asynchronously: while that
   body loads, model.body is hidden. up13 baked right then, found no visible body
   meshes and fell back to a capsule, and kept it forever. Now a private template
   model is built, the bake waits until the template is ready (g3d body in, nothing
   hidden), and it is re-baked whenever what the template shows changes (body
   loaded, gear added, look changed). Until a good bake exists, every clone is a full
   model; there is no capsule stand-in any more. */
function visibleIn(o, root){ for(let p = o; p; p = p.parent){ if(p.visible === false) return false; if(p === root) break; } return true; }
function liteMeshes(root){
  const out = [];
  root.traverse(o => {
    if(!o.isMesh || o.isInstancedMesh || o.isSprite || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
    if(!visibleIn(o, root)) return;
    const mt = o.material; if(!mt || (Array.isArray(mt) ? !mt.length : mt.visible === false)) return;
    out.push(o);
  });
  return out;
}
export function tplReady(m){
  if(!m || !m.root) return false;
  const u = m.root.userData || {};
  if(u.g3mesh && !u.g3bodyOn) return false;           // g3d body still loading
  if(m.body && m.body.visible === false) return false;  // builder hides the body while it swaps
  return liteMeshes(m.root).length > 0;
}
export function tplSig(m){
  if(!m || !m.root) return "";
  const ms = liteMeshes(m.root); let v = 0; const ids = [];
  for(const o of ms){ const g = o.geometry; v += g.index ? g.index.count : g.attributes.position.count; ids.push(g.uuid.slice(0, 8) + (Array.isArray(o.material) ? "a" : o.material.uuid.slice(0, 4))); }
  return ms.length + ":" + v + ":" + ids.join(",");
}
function tpl(){
  const k = appearanceKey();
  if(S.tpl && S.tplKey === k) return S.tpl;
  if(S.tpl){ disposeModel(S.tpl); S.tpl = null; }
  const m = buildFull(); if(!m) return null;
  try{ if(m.root.parent) m.root.parent.remove(m.root); }catch(e){}
  S.tpl = m; S.tplKey = k;
  return m;
}
function matSig(m){ return m.type + ":" + (m.color && m.color.getHex ? m.color.getHex() : "") + ":" + (m.map ? m.map.uuid : "") + ":" + (m.vertexColors ? "v" : "") + ":" + (m.transparent ? m.opacity : 1) + ":" + (m.side || 0); }
function mergeParts(T, parts, mat){
  const wantC = !!mat.vertexColors, wantUV = !!(mat.map || mat.alphaMap || mat.gradientMap && false);
  let total = 0;
  for(const p of parts){ const g = p.geo; total += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(total*3), nor = new Float32Array(total*3), cols = wantC ? new Float32Array(total*3) : null, uvs = wantUV ? new Float32Array(total*2) : null;
  const v = new T.Vector3(), nm = new T.Matrix3();
  let o = 0, allN = true;
  for(const p of parts){
    const g = p.geo, P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, U = g.attributes.uv, I = g.index;
    const n = I ? I.count : P.count, flip = p.M.determinant() < 0;
    nm.getNormalMatrix(p.M);
    if(!N) allN = false;
    for(let k = 0; k < n; k++){
      // a mirrored part keeps its faces pointing out
      const kk = flip ? (k - k%3) + [0, 2, 1][k%3] : k;
      const i = I ? I.getX(kk) : kk, w = o + k;
      v.fromBufferAttribute(P, i).applyMatrix4(p.M); pos[w*3] = v.x; pos[w*3+1] = v.y; pos[w*3+2] = v.z;
      if(N){ v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor[w*3] = v.x; nor[w*3+1] = v.y; nor[w*3+2] = v.z; }
      if(cols){ if(C){ cols[w*3] = C.getX(i); cols[w*3+1] = C.getY(i); cols[w*3+2] = C.getZ(i); } else { cols[w*3] = cols[w*3+1] = cols[w*3+2] = 1; } }
      if(uvs && U){ uvs[w*2] = U.getX(i); uvs[w*2+1] = U.getY(i); }
    }
    o += n;
  }
  const out = new T.BufferGeometry();
  out.setAttribute("position", new T.BufferAttribute(pos, 3));
  out.setAttribute("normal", new T.BufferAttribute(nor, 3));
  if(cols) out.setAttribute("color", new T.BufferAttribute(cols, 3));
  if(uvs) out.setAttribute("uv", new T.BufferAttribute(uvs, 2));
  if(!allN) out.computeVertexNormals();
  out.computeBoundingSphere();
  return out;
}
export function bakeAvatar(T, m){
  if(!m || !m.root) return null;
  const root = m.root;
  try{
    try{ m.animate && m.animate(0.016, { speed:0, state:"idle", t:9, grounded:true }); }catch(e){}
    root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); root.scale.set(1, 1, 1); root.updateMatrixWorld(true);
    const inv = new T.Matrix4().copy(root.matrixWorld).invert();
    const groups = new Map();
    let meshes = 0, tris = 0;
    for(const o of liteMeshes(root)){
      const M = new T.Matrix4().multiplyMatrices(inv, o.matrixWorld);
      const g = o.geometry, n = g.index ? g.index.count : g.attributes.position.count;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      // multi-material meshes: one part per geometry group
      const grs = Array.isArray(o.material) && g.groups && g.groups.length ? g.groups : [{ start:0, count:n, materialIndex:0 }];
      for(const gr of grs){
        const mt = mats[gr.materialIndex || 0] || mats[0]; if(!mt || mt.visible === false) continue;
        let geo = g;
        if(grs.length > 1 || gr.start || gr.count < n){ geo = new T.BufferGeometry(); for(const k in g.attributes) geo.setAttribute(k, g.attributes[k]); const idx = []; for(let k = gr.start; k < Math.min(n, gr.start + gr.count); k++) idx.push(g.index ? g.index.getX(k) : k); geo.setIndex(idx); }
        const key = matSig(mt); let G = groups.get(key);
        if(!G) groups.set(key, G = { mat:mt, parts:[] });
        G.parts.push({ geo, M });
      }
      meshes++; tris += Math.floor(n/3);
    }
    const out = [];
    for(const G of groups.values()){ const mat = G.mat.clone(); out.push({ geo: mergeParts(T, G.parts, mat), mat }); }
    return { parts: out, meshes, tris };
  }catch(e){ console.warn("clone bake", e); return null; }
}
/* returns the far-tier batch, or null while no good bake exists (callers then use full models) */
function ensureLite(){
  const T = ctxT(), Inst = S.Inst;
  if(!T || !Inst || !S.game || !S.game.scene) return null;
  const t = now();
  if(S.lite && S.liteKey === appearanceKey() && t - S.sigT < 500) return S.lite;
  S.sigT = t;
  const m = tpl();
  if(!m) return S.lite && S.liteKey === appearanceKey() ? S.lite : null;
  if(!tplReady(m)) return S.lite;                    // keep the previous look until the new body is in
  const sig = S.liteKey === appearanceKey() ? tplSig(m) : "";
  if(S.lite && sig && sig === S.liteSig) return S.lite;
  if(S.liteFail && S.liteSig === "fail:" + tplSig(m)) return null;
  try{
    const baked = bakeAvatar(T, m);
    if(!baked || !baked.parts.length || baked.tris < 12){ S.liteFail = true; S.liteSig = "fail:" + tplSig(m); S.bakeFails++; return null; }
    const cap = Math.max(CFG.multi.hardCapDesktop, CFG.multi.hardCapMobile);
    const old = S.lite;
    const mk = (geo, mat) => { const im = new Inst(geo, mat, cap); im.count = 0; im.frustumCulled = false; im.castShadow = false; im.name = "slCloneLite"; S.game.scene.add(im); return im; };
    S.lite = { ims: baked.parts.map(p => mk(p.geo, p.mat)), dummy: old ? old.dummy : new S.grpC(), scene:S.game.scene, avatar:true, meshes:baked.meshes, tris:baked.tris, mats: baked.parts.map(p => matSig(p.mat)) };
    S.liteKey = appearanceKey(); S.liteSig = tplSig(m); S.liteFail = false;
    if(old) disposeLiteObj(old);
    return S.lite;
  }catch(e){ console.warn("clone lite", e); S.liteFail = true; S.liteSig = "fail:" + tplSig(m); return null; }
}
function disposeLiteObj(L){
  for(const im of L.ims){ try{ im.parent && im.parent.remove(im); im.geometry.dispose(); im.material.dispose(); im.dispose && im.dispose(); }catch(e){} }
}
function disposeLite(){
  const L = S.lite; S.lite = null; S.liteSig = "";
  if(L) disposeLiteObj(L);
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
  if(c.lite && !ensureLite() && !attachFull(c)) return false;   // never drawn as a stand-in
  S.clones.push(c); S.formDirty = true;
  smoke(c.pos.x, c.pos.y+1, c.pos.z, big ? 18 : 12);
  hintOnce();
  return true;
}
function poof(c, quiet){
  if(!c || c.dead) return;
  c.dead = true; S.formDirty = true;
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
/* up13: release every clone on purpose (key, HUD pill, mobile button, block+cast).
   Free: no chakra cost, no cooldown change; clones still on the way are refunded. */
export function releaseAll(src){
  const n = liveCount() + pendingCount();
  if(!n){ return 0; }
  const many = liveCount() > 12;
  for(const c of S.clones){ if(!c.dead){ smoke(c.pos.x, c.pos.y+1, c.pos.z, many ? 6 : 12); poof(c, true); } }
  dismissAll(true);
  S.relT = now();
  if(src !== "silent") toast(n > 1 ? "Released " + n + " shadow clones" : "Shadow clone released");
  try{ S.hudT = -1e9; hud(now(), false); }catch(e){}
  return n;
}
function relKeyCode(){ try{ const k = W.SL && W.SL.settings && W.SL.settings.keys; return k && typeof k.clonesOff === "string" ? k.clonesOff : CFG.release.key; }catch(e){ return CFG.release.key; } }
export function relKeyLabel(){
  const c = relKeyCode(); if(!c) return "";
  return c.split("+").map(p => p.replace(/^Key([A-Z])$/, "$1").replace(/^Digit(\d)$/, "$1").replace(/^(Shift|Control|Alt)(Left|Right)$/, "$1")).join("+");
}
/* the release key is a normal rebindable action ("clonesOff"); make sure it exists even on old settings */
function ensureKey(){
  try{
    const ks = W.SL && W.SL.settings && W.SL.settings.keys; if(!ks || typeof ks !== "object") return;
    if(!("clonesOff" in ks)){ const used = Object.keys(ks).some(k => ks[k] === CFG.release.key); ks.clonesOff = used ? "" : CFG.release.key; }
  }catch(e){}
}
function releaseInput(){
  try{
    const inp = W.SL && W.SL.input; if(!inp || !inp.held) return;
    const h = !!inp.held.clonesOff;
    if(h && !S.relHeld && !(W.SL && W.SL.menuOpen) && (liveCount() || pendingCount())) releaseAll("key");
    S.relHeld = h;
  }catch(e){}
}
function hintOnce(){
  try{
    const p = W.SL && W.SL.profile; if(!p) return;
    const st = p.cl2 && typeof p.cl2 === "object" ? p.cl2 : (p.cl2 = {});
    if(st.rh) return; st.rh = 1;
    const k = relKeyLabel();
    toast(isMobile() ? "Tip: tap Release on the clone counter to dismiss your clones" : "Tip: press " + (k || "the release key") + " (or click the clone counter) to release your clones");
    try{ W.__SL2saveProfile && W.__SL2saveProfile(); }catch(e){}
  }catch(e){}
}
/* keep the jutsu descriptions in step with the real controls */
function patchDesc(t){
  if(t - S.descT < 2000) return; S.descT = t;
  try{
    const c = ctxC(), J = c && c.JUTSU; if(!J) return;
    const k = relKeyLabel(), add = " Release them all at once with " + (k ? k + " or " : "") + "a tap on the clone counter (free).";
    for(const id of ["shadowclone", "multiclone"]){
      const j = J[id]; if(!j || typeof j.desc !== "string") continue;
      if(j.__scBase == null) j.__scBase = j.desc.replace(/ Block and cast to dismiss them\.?$/, " Block and cast to dismiss them.");
      const want = j.__scBase + add;
      if(j.desc !== want) j.desc = want;
    }
  }catch(e){}
}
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
        if(pl && pl.blocking && liveCount()){ releaseAll("silent"); return gateMsg("Shadow clones dismissed"); }
        const why = canSummon6(pl);
        if(why === "cap6") return gateMsg("Shadow Clone limit reached (" + CFG.s6.cap + "/" + CFG.s6.cap + ")");
        if(why === "capAll") return gateMsg("Clone limit reached (" + hardCap() + " in total). " + (relKeyLabel() ? relKeyLabel() + " releases them" : "Tap the clone counter to release them"));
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
  if(S.game !== g){ dismissAll(true); disposeLite(); clearRemote(); S.game = g; S.liteFail = false; if(S.tpl){ disposeModel(S.tpl); S.tpl = null; } }
  if(g.scene !== S.scene){ if(S.scene) { dismissAll(true); disposeLite(); clearRemote(); S.liteFail = false; } S.scene = g.scene; }
  harvest(g);
  const prof = W.SL.profile;
  if(prof && prof !== S.lastProfile){ if(S.lastProfile) dismissAll(true); S.lastProfile = prof; migrate(prof); }
  const pl = g.player;
  if(!pl || pl.dead){ if(S.clones.length || S.pending.length) dismissAll(true); hud(t); siteTick(dt, t, pl); mpSync(t); hbSync(t); remoteTick(dt, t); return; }
  for(const c of S.clones) if(!c.dead && c.root && c.root.parent !== g.scene) poof(c, true);
  if(S.lastPos && Math.hypot(pl.pos.x - S.lastPos.x, pl.pos.z - S.lastPos.z) > 25 && liveCount()) dismissAll(true);   // travelled/teleported
  S.lastPos = { x:pl.pos.x, z:pl.pos.z };

  ensureKey(); releaseInput(); patchDesc(t);
  runPending(t);
  drainTick(pl, dt);
  if(S.frame % 60 === 0) enforceSlots(prof);

  if(t - S.foeT > CFG.ai.foeScanMs){
    S.foeT = t;
    S.foes = (g.enemies||[]).filter(e=>e && !e.dead && !e.isDummy && !(e.veiled && !e.rinSeen) && e.pos && Math.hypot(e.pos.x-pl.pos.x, e.pos.z-pl.pos.z) < CFG.ai.playerRange);
  }
  if(t - S.lodT > CFG.lod.reassignMs){ S.lodT = t; assignLod(g); }

  let si = 0; for(const c of S.clones) if(!c.dead) c.slot = si++;
  solveFormation(pl, t, dt);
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
  hbSync(t);
  remoteTick(dt, t);
  injectMenu();
  hud(t);
  const ms = now() - t0; S.perf.tickMs = S.perf.tickMs*0.95 + ms*0.05; S.perf.frames++;
}

function drainTick(pl, dt){
  const prof = W.SL && W.SL.profile;
  if(!liveCount()) return;
  const ctrl = controlOf(prof, pl);
  const rate = totalDrain(count6(), countM(), ctrl)*dt;
  if(rate > (pl.chakra||0)){
    // up13: the whole squad dispels at once when the upkeep can't be paid,
    // instead of shedding one clone per frame and pinning chakra at 0.
    releaseAll("silent");
    toast("Out of chakra: your shadow clones vanished");
    return;
  }
  pl.chakra = Math.max(0, (pl.chakra||0) - rate);
}

function think(c, pl, prof, tt, still, dt){
  // pick foe
  let best = null, bd = CFG.ai.foeRange;
  for(const e of S.foes){ if(e.dead) continue; const d = Math.hypot(e.pos.x-c.pos.x, e.pos.z-c.pos.z); if(d < bd){ bd = d; best = e; } }
  c.foe = best;
  if(best){ c.tx = best.pos.x; c.tz = best.pos.z; c.stop = 1.9; c.run = 7.5; return; }
  // formation: each clone owns one slot on a ring (see solveFormation); small idle fidgets only
  if(c.fa == null){ S.formDirty = true; c.fa = Math.atan2(c.pos.x - pl.pos.x, c.pos.z - pl.pos.z); c.fr = CFG.form.r0; }
  c.wander.t -= dt;
  if(c.wander.t <= 0){ c.wander.t = still ? 1.5 + Math.random()*2.5 : 0.8; const wr = still ? CFG.form.fidget : 0.08; c.wander.x = (Math.random()-0.5)*wr*2; c.wander.z = (Math.random()-0.5)*wr*2; c.lookAt = still && Math.random() < 0.4 ? Math.random()*6.28 : null; }
  c.tx = S.fc.x + Math.sin(c.fa)*c.fr + c.wander.x; c.tz = S.fc.z + Math.cos(c.fa)*c.fr + c.wander.z;
  c.stop = 0.12; c.run = Math.hypot(c.tx - c.pos.x, c.tz - c.pos.z) > 4 ? 8.5 : 5.5;
}
/* up13 formation: rings of slots spaced CFG.form.spacing apart. Clones are matched to
   slots in angular order (no crossing), inner rings go to the nearest clones, and the
   whole ring trails behind the player while running so nobody is run through. */
function angDiff(a, b){ return Math.atan2(Math.sin(a - b), Math.cos(a - b)); }
export function formationRings(n){
  const F = CFG.form, rings = [];
  if(n <= 0) return rings;
  if(n <= 4) return [{ R:F.r0, m:n, arc:true }];
  let left = n, r = 0;
  while(left > 0){
    const R = F.r0 + r*F.ringStep, cap = Math.max(1, Math.floor(2*Math.PI*R/F.spacing)), m = Math.min(cap, left);
    rings.push({ R, m, arc:false }); left -= m; r++;
  }
  return rings;
}
function solveFormation(pl, t, dt){
  const F = CFG.form;
  // smoothed movement direction of the player -> trailing offset of the formation centre
  if(S.fLast){ const vx = (pl.pos.x - S.fLast.x)/Math.max(dt, 1e-3), vz = (pl.pos.z - S.fLast.z)/Math.max(dt, 1e-3); if(Math.hypot(vx, vz) < 30){ const k = Math.min(1, dt*5); S.pv.x += (vx - S.pv.x)*k; S.pv.z += (vz - S.pv.z)*k; } }
  S.fLast = { x:pl.pos.x, z:pl.pos.z };
  const sp = Math.hypot(S.pv.x, S.pv.z), moving = sp > 1.5;
  S.fYaw += angDiff(pl.yaw||0, S.fYaw)*Math.min(1, dt*2.5);
  const arr = S.clones.filter(c => !c.dead && !c.foe);
  const rings = formationRings(arr.length);
  const outer = rings.length ? rings[rings.length-1].R : 0;
  const offT = moving ? outer*F.trail + F.trailAdd : 0;
  S.fOff += (offT - S.fOff)*Math.min(1, dt*(moving ? 3 : 1.5));
  if(sp > 0.3){ S.fDir = { x:S.pv.x/sp, z:S.pv.z/sp }; }
  const dir = S.fDir || { x:Math.sin(pl.yaw||0), z:Math.cos(pl.yaw||0) };
  S.fc.x = pl.pos.x - dir.x*S.fOff; S.fc.z = pl.pos.z - dir.z*S.fOff;
  if(!S.formDirty && t - S.formT < F.solveMs) return;
  S.formT = t; S.formDirty = false;
  const cx = S.fc.x, cz = S.fc.z;
  arr.sort((a, b) => Math.hypot(a.pos.x-cx, a.pos.z-cz) - Math.hypot(b.pos.x-cx, b.pos.z-cz));
  let k = 0;
  rings.forEach((ring, ri) => {
    const mem = arr.slice(k, k + ring.m); k += ring.m;
    const m = mem.length; if(!m) return;
    const back = S.fYaw + Math.PI;
    const slots = [];
    for(let j=0; j<m; j++) slots.push(ring.arc ? back + (j - (m-1)/2)*(F.spacing/ring.R) : ri*0.35 + j*2*Math.PI/m);
    const ang = c => Math.atan2(c.pos.x - cx, c.pos.z - cz);
    if(ring.arc){
      mem.sort((a, b) => angDiff(ang(a), back) - angDiff(ang(b), back));
      mem.forEach((c, j) => { c.fa = slots[j]; c.fr = ring.R; });
      return;
    }
    mem.sort((a, b) => ((ang(a)+7*Math.PI) % (2*Math.PI)) - ((ang(b)+7*Math.PI) % (2*Math.PI)));
    const sl = slots.map(a => (a + 7*Math.PI) % (2*Math.PI)).sort((a, b) => a - b);
    let best = 0, bc = Infinity;
    for(let s=0; s<m; s++){ let cost = 0; for(let i=0; i<m; i++) cost += Math.abs(angDiff(ang(mem[i]), sl[(i+s)%m])); if(cost < bc){ bc = cost; best = s; } }
    mem.forEach((c, i) => { c.fa = sl[(i+best)%m]; c.fr = ring.R; });
  });
}
function move(c, pl, dt, grid, CS, T){
  let dx = c.tx - c.pos.x, dz = c.tz - c.pos.z;
  const d = Math.hypot(dx, dz);
  let vx = 0, vz = 0;
  if(d > (c.stop||0.3) + 0.05){ const sp = Math.min(d, (c.run||5)*dt); vx = dx/d*sp; vz = dz/d*sp; }
  // separation from neighbours and the player
  const gx = Math.floor(c.pos.x/CS), gz = Math.floor(c.pos.z/CS);
  // up13: separation is a positional constraint (half the overlap per frame), not a weak force
  const SEP = CFG.form.sep, PS = CFG.form.playerSep;
  let sx = 0, sz = 0;
  for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++){
    const a = grid.get((gx+i)*73856 + (gz+j)); if(!a) continue;
    for(const o of a){
      if(o === c || o.dead) continue;
      let ex = c.pos.x-o.pos.x, ez = c.pos.z-o.pos.z, e = Math.hypot(ex, ez);
      if(e >= SEP) continue;
      if(e < 1e-4){ const r = (c.uid*2.399) % 6.283; ex = Math.sin(r); ez = Math.cos(r); e = 1e-4; }
      const f = (SEP - e)*0.5/Math.max(e, 1e-4); sx += ex*f; sz += ez*f;
    }
  }
  const px = c.pos.x - pl.pos.x, pz = c.pos.z - pl.pos.z, pd = Math.hypot(px, pz);
  if(pd < PS){ const ux = pd > 1e-4 ? px/pd : Math.sin(c.uid), uz = pd > 1e-4 ? pz/pd : Math.cos(c.uid); sx += ux*(PS-pd); sz += uz*(PS-pd); }
  const sm = Math.hypot(sx, sz), cap = 0.3;
  if(sm > cap){ sx *= cap/sm; sz *= cap/sm; }
  vx += sx; vz += sz;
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
  let any = false; for(const c of S.clones) if(!c.dead && c.lite){ any = true; break; }
  let L = (any || S.lite) ? ensureLite() : null;
  if(!L){ if(S.lite && !any) L = S.lite; else return; }
  let i = 0; const d = L.dummy;
  const tt = now()/1000;
  const ims = L.ims;
  for(const c of S.clones){
    if(c.dead || !c.lite) continue;
    const bob = c.moving ? Math.abs(Math.sin(tt*9 + c.phase))*0.05 : Math.sin(tt*1.7 + c.phase)*0.015;
    let lx = 0, lz = 0;
    if(c.lungeT > 0){ const k = Math.sin(Math.PI*(1 - c.lungeT/0.18))*0.4; lx = Math.sin(c.yaw)*k; lz = Math.cos(c.yaw)*k; }
    d.position.set(c.pos.x + lx, c.pos.y + bob, c.pos.z + lz); d.rotation.set(c.moving ? 0.1 : 0, c.yaw, 0, "YXZ"); d.scale.set(1,1,1); d.updateMatrix();
    for(const im of ims) im.setMatrixAt(i, d.matrix);
    i++;
  }
  if(ims[0].count !== i || i || force){ for(const im of ims){ im.count = i; im.instanceMatrix.needsUpdate = true; } }
}
function assignLod(g){
  const cam = g.camera && g.camera.position, pl = g.player;
  const ref = cam || (pl && pl.pos); if(!ref) return;
  const arr = S.clones.filter(c=>!c.dead);
  if(!ensureLite()){
    // no good far-tier bake yet (body still loading): everyone is a full copy, a few per tick
    let built = 0;
    for(const c of arr) if(c.lite && built < 3){ if(attachFull(c)) built++; }
    return;
  }
  if(arr.length <= fullMax()){
    let built = 0;
    for(const c of arr) if(c.lite && built < 1){ if(attachFull(c)) built++; }
    return;
  }
  arr.sort((a,b)=>Math.hypot(a.pos.x-ref.x, a.pos.z-ref.z) - Math.hypot(b.pos.x-ref.x, b.pos.z-ref.z));
  const fm = fullMax();
  let swaps = 0;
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
  st.textContent = "#scInd{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(112px + env(safe-area-inset-bottom,0px));z-index:45;pointer-events:auto;cursor:pointer;user-select:none;-webkit-user-select:none;touch-action:manipulation;background:rgba(10,12,20,.78);border:1px solid rgba(159,216,255,.45);color:#dff1ff;border-radius:999px;padding:3px 6px 3px 10px;font:700 12px system-ui,sans-serif;display:none;white-space:nowrap;align-items:center;gap:6px}"
    + "#scInd:hover{border-color:#9fd8ff}#scInd .scX{opacity:.8;font-weight:800;padding:0 4px}#scInd .scLow{color:#ffb38a}"
    + "#scInd #scRel{display:none;font:800 12px system-ui,sans-serif;color:#fff;background:#b8324a;border:1px solid rgba(255,255,255,.35);border-radius:999px;padding:4px 10px;margin-left:2px;cursor:pointer;touch-action:manipulation}"
    + "body.touch #scInd #scRel{display:inline-block}body.touch #scInd .scX{display:none}"
    + "#scInd.hot{border-color:#ff7a5a;color:#ffd2c4}body.touch #scInd{bottom:auto;top:calc(70px + env(safe-area-inset-top,0px));padding:3px 4px 3px 10px}"
    + ".jslot.scSeal .ic{opacity:.45;filter:grayscale(1)}.jslot.scFull .c{color:#ff9a7a}.jslot.scSlot .c{font-size:10px;letter-spacing:-.02em}";
  document.head.appendChild(st);
}
function hud(t, off){
  if(!W.document || !document.body) return;
  if(t - S.hudT < (off ? 400 : 120)) return; S.hudT = t;
  try{
    css();
    const prof = W.SL && W.SL.profile, pl = S.game && S.game.player;
    const ind = pill();
    const n = liveCount();
    if(off || !n || !prof || !pl){ ind.style.display = "none"; }
    else {
      const ctrl = controlOf(prof, pl), n6 = count6(), nm = countM();
      const rate = totalDrain(n6, nm, ctrl);
      const left = rate > 0 ? (pl.chakra||0)/rate : Infinity;
      // total on the pill, split by slot when both are out (slot 6 counts only its own clones, slot 7 its squad)
      ind.__t.textContent = String.fromCodePoint(128101) + " " + n + " clone" + (n>1?"s":"") + (n6 && nm ? " (" + n6 + " + " + nm + ")" : "") + " \u00b7 -" + rate.toFixed(rate < 10 ? 1 : 0) + " chakra/s";
      ind.__l.textContent = left < 15 ? " \u00b7 " + Math.max(0, Math.floor(left)) + "s left" : "";
      ind.classList.toggle("hot", rate > 20 || left < 8);
      const k = relKeyLabel();
      ind.title = "Release all clones" + (k ? " (" + k + ")" : "") + (n6 && nm ? " \u00b7 Shadow Clone " + n6 + "/" + CFG.s6.cap + ", squad " + nm : "");
      ind.style.display = "flex";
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
function pill(){
  let ind = document.getElementById("scInd");
  if(ind && ind.__t) return ind;
  if(!ind){ ind = document.createElement("div"); ind.id = "scInd"; document.body.appendChild(ind); }
  ind.setAttribute("role", "button"); ind.setAttribute("aria-label", "Release all clones");
  ind.textContent = "";
  const t = document.createElement("span"), l = document.createElement("span"), x = document.createElement("span"), b = document.createElement("button");
  l.className = "scLow"; x.className = "scX"; x.textContent = "\u2715"; b.id = "scRel"; b.type = "button"; b.textContent = "Release";
  ind.appendChild(t); ind.appendChild(l); ind.appendChild(x); ind.appendChild(b);
  ind.__t = t; ind.__l = l; ind.__b = b;
  const go = e => { try{ e && e.preventDefault && e.preventDefault(); e && e.stopPropagation && e.stopPropagation(); }catch(err){} if(now() - S.relT < 250) return; releaseAll("pill"); };
  const stop = e => { try{ e.stopPropagation(); }catch(err){} };
  ind.addEventListener("pointerdown", stop); ind.addEventListener("touchstart", stop);
  ind.addEventListener("click", go);
  b.addEventListener("click", go);
  return ind;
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
    if(!touch){ const pl = S.game && S.game.player, nm = countM(); const r = pl ? totalDrain(c6, nm, controlOf(W.SL.profile, pl)) : 0; const k = relKeyLabel(); b.title = "Shadow Clone " + label6 + (nm ? " \u00b7 squad " + nm + " (" + (c6 + nm) + " total)" : "") + (r ? " \u00b7 -" + r.toFixed(1) + " chakra/s" : "") + " \u00b7 " + (k ? k + " releases all" : "click the clone counter to release all") + " \u00b7 block + cast also dismisses"; }
  } else if(id === "multiclone" && !sealed){
    b.classList.add("scSlot"); b.classList.remove("scFull");
    const wait = Math.max(0, Math.ceil((CFG.multi.cooldownMs - (now() - S.lastMulti))/1000));
    const nm = countM();
    // its own squad count while the squad is out, otherwise the cooldown
    const v = nm ? String(nm) : (S.lastMulti && wait > 0 ? wait + "s" : "");
    if(c && c.textContent !== v) c.textContent = v;
    if(!touch){ const k = relKeyLabel(); b.title = "Squad " + nm + (wait > 0 && S.lastMulti ? " \u00b7 ready in " + wait + "s" : "") + (nm && k ? " \u00b7 " + k + " releases all" : ""); }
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

/* ---------- multiplayer (up19): other players see your clones ----------
   SEND: the clone state rides on the visual-state object every multiplayer packet
   already carries (game.ck.vx(), which mpx.js copies into "vx"): cl = "<slot6>.<squad>.<seed>",
   e.g. "3.24.k7" (at most 9 chars, only while clones are out). No per-clone positions:
   receivers rebuild the formation from the sender's position and heading with the same
   ring code as local clones. Because it is state, not an event, late joiners see it
   and a lost packet heals itself on the next one. Older clients ignore the unknown key.
   For older clients the legacy "cl:N" event is still sent, but only once the count has
   settled and at most every 1.2 s, so it no longer floods mpx's 4-slot event buffer.
   RECEIVE: clones of each remote player use that player's own look (same full and
   instanced tiers as local clones), capped per player and in total, with smoke on
   summon and dispel. They expire when the state stops arriving. Visual only: a remote
   can never touch local counts, chakra or saves. */
function mpSync(t){
  const n = liveCount(), R = CFG.remote;
  if(n && !S.mpSeed) S.mpSeed = 1 + Math.floor(Math.random()*1295);
  if(!n && !pendingCount()) S.mpSeed = 0;
  if(n !== S.mpLastN){ S.mpLastN = n; S.mpChT = t; }
  if(n === S.mpN || t - S.mpChT < R.evSettleMs || t - S.mpT < R.evGapMs) return;
  S.mpN = n; S.mpT = t;
  try{ const c = ctxC(); c && c.bus && c.bus.emit("ckev", { k:"ck", id:"cl:" + Math.min(99, n) }); S.net.sentLegacy++; }catch(e){}
}
/* up30 heartbeat: the same state as vx.cl, as a ck event id made only of [a-z0-9] so a server that
   sanitizes or whitelists event ids still carries it: "clx" + slot6 (1 base36) + squad (2) + seed (2).
   Sent when the state settles, then every hbMs while clones are out; a release is sent hbOffN times. */
export function hbId(st){
  const p = parseCl(st);
  const n6 = p ? p.n6 : 0, nm = p ? p.nm : 0, seed = p ? p.seed : 0;
  return "clx" + n6.toString(36) + ("0" + nm.toString(36)).slice(-2) + ("0" + (seed % 1296).toString(36)).slice(-2);
}
export function parseHb(id){
  const m = typeof id === "string" && /^clx([0-9a-z])([0-9a-z]{2})([0-9a-z]{2})$/.exec(id.toLowerCase());
  if(!m) return null;
  const n6 = Math.min(CFG.s6.cap, parseInt(m[1], 36)), nm = Math.min(CFG.multi.hardCapDesktop, parseInt(m[2], 36));
  return { n6, nm, n: n6 + nm, seed: parseInt(m[3], 36) || 0 };
}
function hbSync(t){
  const R = CFG.remote; let st = "";
  try{ st = clState(); }catch(e){}
  if(st !== S.hbSeen){ S.hbSeen = st; S.hbChT = t; if(!st && S.hbLast) S.hbOff = R.hbOffN; }
  let send = false;
  if(st){
    S.hbOff = 0;
    if(st !== S.hbLast){ if(t - S.hbChT >= R.evSettleMs && t - S.hbT >= R.hbMinGapMs) send = true; }
    else if(t - S.hbT >= R.hbMs) send = true;
  } else if(S.hbOff > 0 && t - S.hbChT >= R.evSettleMs && t - S.hbT >= (S.hbLast ? R.hbMinGapMs : R.hbOffGapMs)){ send = true; S.hbOff--; }
  if(!send) return;
  S.hbLast = st; S.hbT = t;
  try{ const c = ctxC(); c && c.bus && c.bus.emit("ckev", { k:"ck", id:hbId(st) }); S.net.sentHb++; }catch(e){}
}
function remoteHb(rp, st){
  if(!rp || !rp.model || !rp.model.root || !S.game) return;
  const R = rEntry(rp); R.hb = { n6:st.n6, nm:st.nm, seed:st.seed, t:now() };
  S.net.rxHb++; S.net.lastVia = "event";
}
export function clState(){
  const a = count6(), b = countM();
  if(!a && !b) return "";
  return Math.min(99, a) + "." + Math.min(99, b) + "." + ((S.mpSeed|0) % 1296).toString(36);
}
/* up35: what slnet.js puts on a fast-lane frame: the same count string plus where the clones really are */
export function netState(){
  const c = clState(); if(!c) return null;
  const p = [];
  for(const k of S.clones){ if(p.length >= CFG.remote.sendN) break; if(k.dead || !k.pos) continue; p.push([Math.round(k.pos.x*10)/10, Math.round(k.pos.z*10)/10]); }
  return { c, p };
}
export function parseCl(v){
  if(typeof v !== "string" || v.length > 9) return null;
  const m = /^(\d{1,2})\.(\d{1,2})\.([0-9a-z]{1,2})$/.exec(v); if(!m) return null;
  const n6 = Math.min(CFG.s6.cap, parseInt(m[1], 10)), nm = Math.min(CFG.multi.hardCapDesktop, parseInt(m[2], 10));
  return { n6, nm, n: n6 + nm, seed: parseInt(m[3], 36) || 0 };
}
function wrapRemote(){
  try{
    const g = S.game, ck = g && g.ck;
    if(!ck || S.mpWrapped === ck) return;
    if(typeof ck.remoteEv === "function"){
      const origEv = ck.remoteEv;
      ck.remoteEv = function(rp, e){
        try{
          if(e && typeof e.id === "string"){
            const hb = parseHb(e.id);
            if(hb){ remoteHb(rp, hb); return; }
            // legacy count event; "cl4" is the same id after a server stripped the colon
            const lm = /^cl:?(\d{1,2})$/.exec(e.id);
            if(lm){
              // a sender with the state key or a heartbeat: that wins, the event is only for older clients
              const R = S.remote.find(r => r.rp === rp);
              if(!(rp && rp.vx && parseCl(rp.vx.cl)) && !(R && R.hb && now() - R.hb.t < CFG.remote.hbLifeMs)){ remoteLegacy(rp, parseInt(lm[1], 10)); S.net.rxLegacy++; S.net.lastVia = "legacy"; }
              return;
            }
          }
        }catch(err){}
        return origEv.apply(this, arguments);
      };
    }
    if(typeof ck.remote === "function"){
      const origR = ck.remote;
      ck.remote = function(rp){
        try{ if(rp) S.rSeen.set(rp, now()); }catch(err){}
        return origR.apply(this, arguments);
      };
    }
    if(typeof ck.vx === "function"){
      const origV = ck.vx;
      ck.vx = function(){
        const o = origV.apply(this, arguments);
        try{ const c = clState(); if(c){ S.net.sentVx++; return Object.assign({}, o || {}, { cl:c }); } }catch(err){}
        return o;
      };
    }
    S.mpWrapped = ck;
  }catch(e){}
}
const rPer = () => isMobile() ? CFG.remote.perPlayerMobile : CFG.remote.perPlayerDesktop;
const rTotal = () => isMobile() ? CFG.remote.totalMobile : CFG.remote.totalDesktop;
const rFull = () => isMobile() ? CFG.remote.fullPerPlayerMobile : CFG.remote.fullPerPlayerDesktop;
function rEntry(rp){
  let R = S.remote.find(r => r.rp === rp);
  if(!R){ R = { rp, t0:now(), fcT:0, fp:null, list:[], want:0, n6:0, nm:0, seed:0, t:now(), pktT:now(), sRef:rp && rp.s, legacy:null, hb:null, tpl:null, tplKey:"", lite:null, liteSig:"", pool:[], key:"", hidden:false, cx:rp.pos.x, cz:rp.pos.z, pv:{x:0,z:0}, off:0, last:null }; S.remote.push(R); }
  return R;
}
function remoteLegacy(rp, n){
  if(!rp || !rp.model || !rp.model.root || !S.game) return;
  const R = rEntry(rp); R.legacy = { n: Math.max(0, n|0), t: now() };
  remoteSet(rp, R.legacy.n, 0, 0);
}
function rLook(rp){
  const s = rp && rp.s || {};
  const ap = Object.assign({}, s.ap || {}, { village: s.village });
  try{ const c = ctxC(), C = c && c.CLANS; if(C){ const k = Object.keys(C).find(k => k === s.clan || C[k].name === s.clan); if(k && C[k].color) ap.clanCol = C[k].color; } }catch(e){}
  return ap;
}
function rKey(rp){ try{ return rp.key || JSON.stringify([(rp.s && rp.s.ap) || {}, rp.s && rp.s.village]); }catch(e){ return ""; } }
function rMat(m){
  if(!m || !m.clone) return m;
  const key = "r:" + m.type + ":" + (m.color && m.color.getHex ? m.color.getHex() : "") + ":" + (m.map ? m.map.uuid : "") + (m.vertexColors ? "v" : "");
  let n = S.rMat.get(key); if(!n){ n = m.clone(); n.transparent = true; n.opacity = 0.92; S.rMat.set(key, n); }
  return n;
}
function rBuild(rp){
  try{
    const B = W.__SL2buildChar; if(!B) return null;
    const m = B(rLook(rp), { outline:false }); if(!m || !m.root) return null;
    m.root.traverse(o => { if(o.isMesh && o.material && !Array.isArray(o.material)) o.material = rMat(o.material); if(o.isSprite) o.visible = false; });
    if(m.parts && m.parts.blob) m.parts.blob.visible = false;
    return m;
  }catch(e){ return null; }
}
/* set what a remote player shows: n6 + nm clones (clamped), formation seed */
function remoteSet(rp, n6, nm, seed){
  if(!rp || !rp.model || !rp.model.root || !S.game || !rp.pos) return;
  const R = rEntry(rp);
  R.t = now(); R.n6 = n6|0; R.nm = nm|0; R.seed = seed|0;
  const others = S.remote.reduce((a, r) => a + (r === R ? 0 : r.list.length), 0);
  const n = Math.max(0, Math.min(rPer(), R.n6 + R.nm, rTotal() - others));
  R.want = n;
  const many = R.list.length - n > 6;
  while(R.list.length > n){ const c = R.list.pop(); if(!R.hidden) smoke(c.x, c.y + 1, c.z, many ? 5 : 8); rDrop(R, c); }
  if(R.list.length < n){
    const slots = rSlots(R, n);
    while(R.list.length < n){
      const k = R.list.length, f = R.fp && R.fp[k], s = f ? { x:+f[0], z:+f[1] } : slots[k];
      const c = { k, x:s.x, z:s.z, y:groundY(s.x, s.z, rp.pos.y), yaw:rp.yaw||0, model:null, ph:((R.seed*7 + k*13) % 628)/100 };
      R.list.push(c);
      if(!R.hidden) smoke(c.x, c.y + 1, c.z, n > 6 ? 6 : 10);
    }
  }
}
/* the same rings as local clones, built around the remote player */
function rSlots(R, n){
  const F = CFG.form, rp = R.rp, rings = formationRings(n), out = [];
  const yaw = rp.yaw || 0, back = yaw + Math.PI, rot = (R.seed % 360) * Math.PI / 180;
  rings.forEach((ring, ri) => {
    for(let j = 0; j < ring.m; j++){
      const a = ring.arc ? back + (j - (ring.m - 1)/2)*(F.spacing/ring.R) : rot + ri*0.35 + j*2*Math.PI/ring.m;
      out.push({ x:R.cx + Math.sin(a)*ring.R, z:R.cz + Math.cos(a)*ring.R });
    }
  });
  return out;
}
function rDrop(R, c){
  if(c.model){ try{ c.model.root.parent && c.model.root.parent.remove(c.model.root); }catch(e){} if(R.pool.length < rFull() + 1) R.pool.push(c.model); else disposeModel(c.model); c.model = null; }
}
function rLite(R){
  const T = ctxT(), Inst = S.Inst; if(!T || !Inst || !S.game || !S.game.scene) return null;
  const key = rKey(R.rp);
  if(R.key !== key){ rFree(R, true); R.key = key; }
  if(!R.tpl){ if(S.rBuildF === S.frame) return R.lite; S.rBuildF = S.frame; R.tpl = rBuild(R.rp); if(!R.tpl) return null; }
  if(!tplReady(R.tpl)) return R.lite;
  const sig = tplSig(R.tpl);
  if(R.lite && R.liteSig === sig) return R.lite;
  if(R.liteSig === "fail:" + sig) return null;
  const baked = bakeAvatar(T, R.tpl);
  if(!baked || !baked.parts.length || baked.tris < 12){ R.liteSig = "fail:" + sig; return null; }
  const cap = CFG.remote.perPlayerDesktop;
  const old = R.lite;
  R.lite = { ims: baked.parts.map(p => { p.mat.transparent = true; p.mat.opacity = 0.92; const im = new Inst(p.geo, p.mat, cap); im.count = 0; im.frustumCulled = false; im.castShadow = false; im.name = "slCloneRemote"; S.game.scene.add(im); return im; }), dummy: new S.grpC() };
  R.liteSig = sig;
  if(old) disposeLiteObj(old);
  return R.lite;
}
function rFree(R, keepList){
  for(const c of R.list) rDrop(R, c);
  for(const m of R.pool) disposeModel(m); R.pool.length = 0;
  if(R.lite){ disposeLiteObj(R.lite); R.lite = null; }
  if(R.tpl){ disposeModel(R.tpl); R.tpl = null; }
  R.liteSig = "";
  if(!keepList) R.list.length = 0;
}
function remoteTick(dt, t){
  wrapRemote();
  const cam = S.game && S.game.camera && S.game.camera.position, Rr = CFG.remote;
  // players whose visuals ran recently but have no entry yet: pick up their state
  for(const [rp, st] of S.rSeen){
    if(t - st > Rr.staleMs){ S.rSeen.delete(rp); continue; }
    // a player whose clones expired comes back only with a new packet
    if(!S.remote.some(r => r.rp === rp) && rp && ((rp.vx && parseCl(rp.vx.cl) && S.rGone.get(rp) !== rp.s) || (rp.fc && rp.fc.c && t - rp.fc.t < Rr.fastMs && S.rGone.get(rp) !== rp.fc))) rEntry(rp);
  }
  for(const R of S.remote){
    try{ rOne(R, dt, t, cam, Rr); }catch(e){ if(!S.rErr){ S.rErr = 1; console.warn("remote clones", e); } try{ rFree(R); }catch(e2){} R.dead = true; }
  }
  S.remote = S.remote.filter(r => !r.dead);
}
function rOne(R, dt, t, cam, Rr){
    const rp = R.rp;
    const inScene = rp && rp.model && rp.model.root && rp.model.root.parent && rp.pos;
    if(rp && rp.s !== R.sRef){ R.sRef = rp.s; R.pktT = t; if(rp.vx && parseCl(rp.vx.cl)){ S.net.rxVx++; S.net.lastVia = "vx"; } }
    const seen = S.rSeen.get(rp);
    const st = rp && rp.vx ? parseCl(rp.vx.cl) : null;
    // up35 fast lane: fresh, or still matching what vx.cl says (sender stands still, nothing new to send)
    const fc = rp && rp.fc && typeof rp.fc.c === "string" && (t - rp.fc.t < Rr.fastMs || rp.fc.c === ((rp.vx && rp.vx.cl) || "")) ? rp.fc : null;
    if(fc && fc.t !== R.fcT){ R.fcT = fc.t; R.pktT = t; S.net.rxFast = (S.net.rxFast||0) + 1; S.net.lastVia = "fast"; 
      // clone velocity from the last two fast frames, so copies are drawn where the clones are now, not ~150 ms ago
      const np = fc.p || [], pp = R.fpPrev, dtp = (fc.t - (R.fpT || 0))/1000; R.fv = [];
      if(pp && pp.length === np.length && dtp > 0.02 && dtp < 0.6) for(let i = 0; i < np.length; i++){ let vx = (np[i][0] - pp[i][0])/dtp, vz = (np[i][1] - pp[i][1])/dtp; const m = Math.hypot(vx, vz); if(!(m < 1e9) || m > 14){ vx = vz = 0; } else if(m > 10){ vx *= 10/m; vz *= 10/m; } R.fv.push([vx, vz]); }
      R.fpPrev = np; R.fpT = fc.t;
    }
    R.fp = fc && fc.c && Array.isArray(fc.p) && fc.p.length ? fc.p : null;
    let want = null;
    if(fc){ want = (fc.c && parseCl(fc.c)) || { n6:0, nm:0, seed:0 }; R.legacy = null; }
    else if(st){ want = st; R.legacy = null; }
    else if(R.hb && t - R.hb.t < Rr.hbLifeMs){ want = R.hb; R.legacy = null; }
    else if(R.legacy && t - R.legacy.t < Rr.legacyLifeMs) want = { n6:R.legacy.n, nm:0, seed:0 };
    else want = { n6:0, nm:0, seed:0 };
    const stale = t - R.pktT > Rr.packetMs || (seen != null && t - seen > Rr.staleMs);
    if(!inScene || stale){ rFree(R); R.dead = true; try{ rp && S.rGone.set(rp, rp.fc && rp.fc.c ? rp.fc : rp.s); }catch(e){} return; }
    // hidden when the player is hidden (Show players off, beast form)
    const hid = rp.model.root.visible === false;
    if(hid !== R.hidden){ R.hidden = hid; }
    // formation centre trails the player when it moves, like local clones
    if(R.last){ const vx = (rp.pos.x - R.last.x)/Math.max(dt, 1e-3), vz = (rp.pos.z - R.last.z)/Math.max(dt, 1e-3); if(Math.hypot(vx, vz) < 30){ const k = Math.min(1, dt*5); R.pv.x += (vx - R.pv.x)*k; R.pv.z += (vz - R.pv.z)*k; } }
    R.last = { x:rp.pos.x, z:rp.pos.z };
    const sp = Math.hypot(R.pv.x, R.pv.z), moving = sp > 1.5;
    const rings = formationRings(R.list.length), outer = rings.length ? rings[rings.length-1].R : 0;
    R.off += ((moving ? outer*CFG.form.trail + CFG.form.trailAdd : 0) - R.off)*Math.min(1, dt*(moving ? 3 : 1.5));
    const dir = sp > 0.3 ? { x:R.pv.x/sp, z:R.pv.z/sp } : { x:Math.sin(rp.yaw||0), z:Math.cos(rp.yaw||0) };
    R.cx = rp.pos.x - dir.x*R.off; R.cz = rp.pos.z - dir.z*R.off;
    if(want.n6 !== R.n6 || want.nm !== R.nm || R.want !== Math.min(rPer(), want.n6 + want.nm)) remoteSet(rp, want.n6, want.nm, want.seed);
    else R.seed = want.seed;
    if(!R.list.length){ if(R.lite) for(const im of R.lite.ims){ im.count = 0; im.instanceMatrix.needsUpdate = true; } return; }
    // move clones toward their slots
    const slots = rSlots(R, R.list.length), tt = t/1000, k = Math.min(1, dt*4), kf = Math.min(1, dt*10);
    R.list.forEach((c, i) => {
      const f = R.fp && R.fp[i], real = !!(f && Number.isFinite(+f[0]) && Number.isFinite(+f[1]));
      const v = real && R.fv && R.fv[i], la = v ? Math.min(0.15, Math.max(0, (t - (R.fpT || t))/1000) + 0.05) : 0, s = real ? { x:+f[0] + (v ? v[0]*la : 0), z:+f[1] + (v ? v[1]*la : 0) } : slots[i], fx = real ? 0 : Math.sin(tt*0.7 + c.ph)*CFG.form.fidget*0.5, fz = real ? 0 : Math.cos(tt*0.6 + c.ph)*CFG.form.fidget*0.5;
      const px = c.x, pz = c.z;
      if(real && Math.hypot(s.x - c.x, s.z - c.z) > 12){ c.x = s.x; c.z = s.z; }
      const kk = real ? kf : k; c.x += (s.x + fx - c.x)*kk; c.z += (s.z + fz - c.z)*kk;
      c.y = groundY(c.x, c.z, rp.pos.y);
      const vx = c.x - px, vz = c.z - pz; c.spd = Math.hypot(vx, vz)/Math.max(dt, 1e-3);
      c.yaw = c.spd > 0.6 ? turn(c.yaw, Math.atan2(vx, vz), dt*8) : turn(c.yaw, rp.yaw||0, dt*3);
    });
    // tiers: the nearest few are full models, the rest one instanced batch per remote player
    if(t - (R.lodT||0) > CFG.lod.reassignMs){
      R.lodT = t;
      // full models for the nearest few; every shown clone when the instanced batch isn't there after liteWaitMs
      const ref = cam || rp.pos, fm = (R.lite || t - (R.t0 || t) < Rr.liteWaitMs) ? rFull() : rPer();
      const order = R.list.slice().sort((a, b) => Math.hypot(a.x-ref.x, a.z-ref.z) - Math.hypot(b.x-ref.x, b.z-ref.z));
      order.forEach((c, i) => { c.near = i < fm; if(!c.near && c.model) rDrop(R, c); });
    }
    if(S.rBuildF !== S.frame && R.key === rKey(rp)){
      const c = R.list.find(c => c.near && !c.model);
      if(c){ const m = R.pool.pop() || rBuild(rp); S.rBuildF = S.frame; if(m){ c.model = m; try{ S.game.scene.add(m.root); }catch(e){} } }
    }
    const L = rLite(R);
    let li = 0;
    for(const c of R.list){
      if(c.model){
        const r = c.model.root; r.visible = !R.hidden;
        r.position.set(c.x, c.y + (c.spd > 0.6 ? Math.abs(Math.sin(tt*9 + c.ph))*0.05 : 0), c.z); r.rotation.y = c.yaw;
        if((S.frame + c.k) % (isMobile() ? 2 : 1) === 0){ try{ c.model.animate && c.model.animate(dt*(isMobile() ? 2 : 1), { speed: c.spd > 0.6 ? Math.min(8, c.spd) : 0, state:"idle", t:tt, grounded:true }); }catch(e){} }
      } else if(L && !R.hidden && li < CFG.remote.perPlayerDesktop){
        const d = L.dummy; d.position.set(c.x, c.y + Math.sin(tt*1.7 + c.ph)*0.015, c.z); d.rotation.set(0, c.yaw, 0); d.scale.set(1, 1, 1); d.updateMatrix();
        for(const im of L.ims) im.setMatrixAt(li, d.matrix);
        li++;
      }
    }
    if(L) for(const im of L.ims){ im.count = li; im.instanceMatrix.needsUpdate = true; }
}
function clearRemote(){
  for(const R of S.remote) rFree(R);
  S.remote.length = 0; S.rSeen.clear();
  for(const v of S.rMat.values()){ try{ v.dispose && v.dispose(); }catch(e){} } S.rMat.clear();
}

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
  CFG, S, count6, countM, liveCount, dismissAll, releaseAll, unlockSealed, controlOf, maxChakraOf, toast, smoke,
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
// up30: what the clone network did on this device (open the console and run __SLcloneNet())
try{ W.__SLcloneNet = () => Object.assign({}, S.net, { remotes: S.remote.map(r => ({ shown: r.list.length,
  full: r.list.filter(c => c.model && c.model.root && c.model.root.parent).length,
  batch: r.lite ? Math.max(0, ...r.lite.ims.map(im => im.count|0)) : 0,
  batchState: r.lite ? "ok" : String(r.liteSig || "").startsWith("fail:") ? "failed (full models instead)" : "waiting",
  positions: r.fp ? "real" : "formation",
  via: (r.rp && r.rp.fc && r.fcT && r.rp.fc.t === r.fcT) ? "fast" : (r.rp && r.rp.vx && parseCl(r.rp.vx.cl)) ? "vx" : r.hb ? "event" : r.legacy ? "legacy" : "none" })) }); }catch(e){}
export const __test = { tplReady, tplSig, bakeAvatar, S, tick: tickBody, attach, migrate, findSpot, hud, multiKnown, assignLod, updateLite, ensureLite, disposeLite, wrapRemote, remoteSet, remoteTick, clearRemote, clState, netState, parseCl, hbId, parseHb, hbSync, paintSlot, enforceSlots, solveFormation, formationRings, pill, gate: (pl, id) => W.__SL2castGate(pl, id, 0) };
attach();
