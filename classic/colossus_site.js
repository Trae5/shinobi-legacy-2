/* colossus_site.js (up49): the TETSUGAMI hangar's place in the Shinobi world. No game.js edits: it works on the live
   objects the game already exposes (__SL2cctx().TER, the scene graph, the DOM).
   - clear zone: the hangar pad + a margin, the entrance path to the Duskpine Trail and the four seal stones. Trees,
     bushes and rocks there are hidden (visual instances, any instanced mesh) and their colliders removed, again whenever
     the forest streams a chunk back in (instance buffers are re-checked when their version changes);
   - floors: a solid deck over the whole pad at pad height (TER.addDeck, so the game's own ground, player physics and
     landing all stand on it) + colliders for the pylons, terminal and seal stones, and a safety catch that lifts anyone
     who ends up below the pad back on top;
   - aboard: body.czAboard hides the jutsu bar, powers bar and the game's touch combat buttons while you are in the mech. */

/* ------------------------------------------------------------------ the clear zone (pure) */
export const PAD = { hw: 46, hd: 38 };
export const MARGIN = 16;
export const PATH_W = 9;
export const SEAL_R = 12;
/* zone = { x, z, yaw, hw, hd, path: [[x0,z0],[x1,z1]], seals: [{x,z}] } */
export function makeZone(site, seals, trailEnd){
  const c = Math.cos(site.yaw || 0), s = Math.sin(site.yaw || 0);
  // the entrance: from the terminal side of the pad (+v) to the end of the Duskpine Trail
  const v0 = PAD.hd + 2, ex = site.x + v0 * s, ez = site.z + v0 * c;
  return { x: site.x, z: site.z, yaw: site.yaw || 0, hw: PAD.hw + MARGIN, hd: PAD.hd + MARGIN,
    path: trailEnd ? [[ex, ez], [trailEnd[0], trailEnd[1]]] : null, seals: (seals || []).map(q => ({ x: q.x, z: q.z })) };
}
export function inPad(Z, x, z, m = 0){
  const lx = x - Z.x, lz = z - Z.z, c = Math.cos(Z.yaw), s = Math.sin(Z.yaw), u = lx * c - lz * s, v = lx * s + lz * c;
  return Math.abs(u) < PAD.hw + m && Math.abs(v) < PAD.hd + m;
}
function segDist(px, pz, a, b){ const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1; let t = ((px - a[0]) * dx + (pz - a[1]) * dz) / L2; t = Math.max(0, Math.min(1, t)); return Math.hypot(px - a[0] - dx * t, pz - a[1] - dz * t); }
/* true where nothing may grow: the pad + margin, the entrance path, a ring round each seal */
export function inZone(Z, x, z, pad = 0){
  if(inPad(Z, x, z, MARGIN + pad)) return true;
  if(Z.path && segDist(x, z, Z.path[0], Z.path[1]) < PATH_W + pad) return true;
  for(const q of Z.seals) if(Math.hypot(x - q.x, z - q.z) < SEAL_R + pad) return true;
  return false;
}
/* a rough bound for quick rejects */
export function zoneBox(Z){
  const pts = [[Z.x, Z.z]]; const r = Math.hypot(Z.hw, Z.hd);
  let x0 = Z.x - r, x1 = Z.x + r, z0 = Z.z - r, z1 = Z.z + r;
  if(Z.path) for(const p of Z.path){ x0 = Math.min(x0, p[0] - PATH_W); x1 = Math.max(x1, p[0] + PATH_W); z0 = Math.min(z0, p[1] - PATH_W); z1 = Math.max(z1, p[1] + PATH_W); }
  for(const q of Z.seals){ x0 = Math.min(x0, q.x - SEAL_R); x1 = Math.max(x1, q.x + SEAL_R); z0 = Math.min(z0, q.z - SEAL_R); z1 = Math.max(z1, q.z + SEAL_R); }
  void pts; return [x0, z0, x1, z1];
}

/* ------------------------------------------------------------------ vegetation sweep */
const SKIP = /crowd|colossus|cz|npc|enemy|player|avatar|ui/i;
/* hide every instance of every instanced mesh under root whose world position is in the zone. Returns how many it hid.
   Each mesh remembers the instanceMatrix version it was swept at, so only new or rebuilt chunks are read again. */
export function sweepInstances(root, Z, o = {}){
  if(!root || !root.traverse) return 0;
  const B = zoneBox(Z); let hid = 0;
  root.traverse(m => {
    if(!m || !m.isInstancedMesh || !m.instanceMatrix || SKIP.test(m.name || "") || m.userData && m.userData.czKeep) return;
    const im = m.instanceMatrix, ver = (im.version || 0) + ":" + m.count;
    if(!o.force && m.__czSwept === ver) return;
    const a = im.array, n = Math.min(m.count, (a.length / 16) | 0);
    let W = null; try{ m.updateMatrixWorld && m.updateMatrixWorld(false); const e = m.matrixWorld && m.matrixWorld.elements; if(e && !(e[0] === 1 && e[5] === 1 && e[10] === 1 && e[12] === 0 && e[13] === 0 && e[14] === 0)) W = e; }catch(err){}
    let changed = 0;
    for(let i = 0; i < n; i++){
      const k = i * 16; let x = a[k + 12], y = a[k + 13], z = a[k + 14];
      if(W){ const X = W[0] * x + W[4] * y + W[8] * z + W[12], Y = W[1] * x + W[5] * y + W[9] * z + W[13], Zz = W[2] * x + W[6] * y + W[10] * z + W[14]; x = X; y = Y; z = Zz; }
      if(y < -50 || x < B[0] || x > B[2] || z < B[1] || z > B[3]) continue;
      if(a[k] === 0 && a[k + 5] === 0 && a[k + 10] === 0) continue;   // already hidden
      if(!inZone(Z, x, z, 1.5)) continue;
      for(let j = 0; j < 16; j++) a[k + j] = 0; a[k + 13] = -80; a[k + 15] = 1;
      changed++;
    }
    if(changed){ im.needsUpdate = true; hid += changed; }
    m.__czSwept = (im.version || 0) + ":" + m.count;
  });
  return hid;
}
/* tree and vegetation colliders: the game's tree map (removeTreesWhere) and the chunk world colliders near the zone */
export function sweepColliders(TER, Z, keep){
  if(!TER) return 0; let n = 0;
  try{ TER.removeTreesWhere && TER.removeTreesWhere((x, z) => inZone(Z, x, z, 1) && (++n, true)); }catch(e){}
  try{
    if(TER.worldCollidersNear && TER.removeWorldCollider){
      const B = zoneBox(Z), seen = new Set();
      for(let x = B[0]; x <= B[2]; x += 8) for(let z = B[1]; z <= B[3]; z += 8){
        if(!inZone(Z, x, z, 10)) continue;
        const list = TER.worldCollidersNear(x, z); if(!list) continue;
        for(const c of list.slice()){ if(seen.has(c) || (keep && keep.has(c)) || c.czKeep) continue; seen.add(c);
          if((c.r || 0) <= 5 && c.hw === undefined && inZone(Z, c.x, c.z, 0.5)){ TER.removeWorldCollider(c); n++; } }
      }
    }
  }catch(e){}
  try{ // the older collider list (oi): trees and rocks are small circles
    const L = TER.colliders; if(Array.isArray(L)) for(const c of L){ if(c && !c.off && !c.czKeep && (c.r || 0) <= 5 && c.hw === undefined && Number.isFinite(c.x) && inZone(Z, c.x, c.z, 0.5)){ c.off = true; n++; } }
  }catch(e){}
  return n;
}

/* ------------------------------------------------------------------ floors */
/* a solid deck over the pad at its height, plus colliders for what stands on it. Returns the handles (for removal). */
export function addFloors(TER, Z, top, extra = []){
  const out = { deck: null, cols: [] };
  if(!TER) return out;
  try{ if(TER.addDeck) out.deck = TER.addDeck(Z.x, Z.z, PAD.hw, PAD.hd, Z.yaw, top, top, 0); else if(TER.addPad) out.deck = TER.addPad(Z.x, Z.z, Math.hypot(PAD.hw, PAD.hd), top); }catch(e){}
  try{ if(TER.addWorldCollider) for(const c of extra){ const o = TER.addWorldCollider(Object.assign({}, c)); if(o){ o.czKeep = true; out.cols.push(o); } } }catch(e){}
  return out;
}
export function removeFloors(TER, F){
  if(!TER || !F) return;
  try{ F.deck && TER.removePad && TER.removePad(F.deck); }catch(e){}
  try{ for(const c of F.cols) TER.removeWorldCollider && TER.removeWorldCollider(c); }catch(e){}
  F.deck = null; F.cols = [];
}
/* the four pylons, the terminal and the seal stones, as world colliders */
export function solidsFor(Z, seals){
  const c = Math.cos(Z.yaw), s = Math.sin(Z.yaw), W = (u, v) => [Z.x + u * c + v * s, Z.z - u * s + v * c], out = [];
  for(const [u, v] of [[-PAD.hw + 3, -PAD.hd + 3], [PAD.hw - 3, -PAD.hd + 3], [-PAD.hw + 3, PAD.hd - 3], [PAD.hw - 3, PAD.hd - 3]]){ const [x, z] = W(u, v); out.push({ x, z, hw: 1.7, hd: 1.7, rot: Z.yaw }); }
  { const [x, z] = W(0, PAD.hd + 2.7); out.push({ x, z, hw: 1.3, hd: 0.8, rot: Z.yaw }); }
  for(const q of seals || []) out.push({ x: q.x, z: q.z, r: 1.6 });
  return out;
}
/* safety catch: a body inside the pad that dropped under the deck goes back on top. Returns true when it moved it. */
export function catchFall(Z, top, P){
  if(!P || !P.pos || !Number.isFinite(top)) return false;
  const p = P.pos; if(!Number.isFinite(p.x) || !Number.isFinite(p.y)) return false;
  if(!inPad(Z, p.x, p.z, -0.3)) return false;
  if(p.y < top - 0.35){ p.y = top + 0.05; if("vy" in P) P.vy = 0; if("grounded" in P) P.grounded = true; return true; }
  return false;
}

/* ------------------------------------------------------------------ the HUD while aboard */
export const ABOARD_CSS = "body.czAboard #hud .jbar,body.czAboard #powersHud,body.czAboard #pwBtns,body.czAboard #tbtns,body.czAboard #touch .tbtns,body.czAboard #tjutsu{display:none!important}";
export function aboard(on, doc){
  const d = doc || (typeof document !== "undefined" ? document : null); if(!d || !d.body) return false;
  if(!d.getElementById("czAboardCss")){ try{ const st = d.createElement("style"); st.id = "czAboardCss"; st.textContent = ABOARD_CSS; (d.head || d.body).appendChild(st); }catch(e){} }
  try{ d.body.classList.toggle("czAboard", !!on); }catch(e){ return false; }
  return true;
}
