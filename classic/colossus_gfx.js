/* colossus_gfx.js (up41, up49: paint schemes with a separate metal trim material, service platform lifts, a real
   opening/closing hangar hatch with lights and dust, crew poses): everything you SEE of the TETSUGAMI Colossus, built from merged low-poly boxes.
   - the exterior: a joint hierarchy (pelvis, torso, head, arms, legs), 2 draw calls per part (lit armour + glow lines)
   - the interior: inward-facing room shells with real openings for doors, hatches and windows, lift shafts with sliding
     doors and moving cars, service platform lifts, consoles, the reactor core, crew avatars. Built lazily, only once someone is inside.
   - the hangar (blast doors, lift platform, terminal) and the four seal stones
   - a small effects pool: shockwave rings, sparks, smoke, the energy beam, arm thruster trails
   T is the game's THREE subset (hr().T3, plus BufferGeometry / BufferAttribute taken from it by colossus.js three()). */
import * as L from "./colossus_lay.js?v=up52";
import * as DG from "./colossus_deckgfx.js?v=up52";

const COL = { iron: 0x2b2f37, plate: 0x3d424c, dark: 0x1a1c21, gold: 0xc9a24a, glow: 0x2ee8c8, red: 0xd2323c, white: 0xd8dde4, floor: 0x40454e, wall: 0x2e333b, trim: 0x59606b, panel: 0x232830 };
export { COL };

/* ------------------------------------------------------------------ paint schemes (up49)
   The exterior is built from 4 colour roles: iron (main armour), plate (outer plates), dark (joints, vents), trim (the
   gold boxes) and accent (the sloped plates: chest, helm, shins, toes). Trim + accent go in their own mesh with a
   metallic material, so the frame reads as two finishes. glow = eyes / reactor / lines (heat still shifts it). */
export const PAINTS = {
  ronin:   { name: "Ronin (gunmetal · crimson · gold)", iron: 0x23262d, plate: 0x34373f, dark: 0x0d0e11, trim: 0xd4a640, accent: 0xa81c2a, glow: [1.0, 0.24, 0.2] },
  classic: { name: "Classic (steel · gold · teal)", iron: 0x2b2f37, plate: 0x3d424c, dark: 0x1a1c21, trim: 0xc9a24a, accent: 0x3d424c, glow: null },
  shiro:   { name: "Shiro (white · red · gold)", iron: 0x9aa1ab, plate: 0xd9dee5, dark: 0x2a2d33, trim: 0xd8b25a, accent: 0xc4263a, glow: [0.35, 0.85, 1.0] }
};
export const PAINT_IDS = Object.keys(PAINTS);
export const PAINT_KEY = "slColossusPaint";
export function loadPaint(){ try{ const v = typeof localStorage !== "undefined" && localStorage.getItem(PAINT_KEY); if(v && PAINTS[v]) return v; }catch(e){} return "ronin"; }
export function savePaint(id){ if(!PAINTS[id]) return false; try{ localStorage.setItem(PAINT_KEY, id); }catch(e){} return true; }
/* route the EXT part builders into armour (a) and trim/accent (b) with the scheme's colours */
class PaintGeo {
  constructor(P){ this.P = P; this.a = new Geo(); this.b = new Geo(); }
  col(c){ const P = this.P; return c === COL.iron ? P.iron : c === COL.plate ? P.plate : c === COL.dark ? P.dark : c === COL.gold ? P.trim : c; }
  box(b, c, o){ (c === COL.gold ? this.b : this.a).box(b, this.col(c), o); return this; }
  slope(b, c, dz){ if(c === COL.plate && this.P.accent !== this.P.plate) this.b.slope(b, this.P.accent, dz); else this.a.slope(b, this.col(c), dz); return this; }
}

/* ------------------------------------------------------------------ geometry builder */
export class Geo {
  constructor(){ this.p = []; this.c = []; }
  quad(a, b, c, d, col){ // a b c d counter-clockwise seen from the visible side
    const r = (col >> 16 & 255) / 255, g = (col >> 8 & 255) / 255, bl = (col & 255) / 255;
    for(const v of [a, b, c, a, c, d]){ this.p.push(v[0], v[1], v[2]); this.c.push(r, g, bl); }
  }
  /* an outward box [x0,y0,z0,x1,y1,z1]; faces: skip = {px,nx,py,ny,pz,nz:true} */
  box(b, col, o = {}){
    const [x0, y0, z0, x1, y1, z1] = b, sk = o.skip || {}, shade = o.flat ? [1, 1, 1, 1, 1, 1] : [0.86, 0.86, 1, 0.62, 0.95, 0.78];
    const C = k => o.cols && o.cols[k] != null ? o.cols[k] : mul(col, shade[["px", "nx", "py", "ny", "pz", "nz"].indexOf(k)]);
    if(!sk.px) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], C("px"));
    if(!sk.nx) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], C("nx"));
    if(!sk.py) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], C("py"));
    if(!sk.ny) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], C("ny"));
    if(!sk.pz) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], C("pz"));
    if(!sk.nz) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], C("nz"));
    return this;
  }
  /* a wedge-topped box (sloped front): used for armour plates */
  slope(b, col, dz){ const [x0, y0, z0, x1, y1, z1] = b; this.box([x0, y0, z0, x1, y1, z1 - dz], col, { skip: { pz: true } });
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1 - dz], [x0, y1, z1 - dz], mul(col, 0.95)); return this; }
  /* one wall rectangle on a plane, with holes, facing +normal; plane: axis "x"|"y"|"z", at, u = the other two axes */
  wall(axis, at, u0, u1, v0, v1, holes, col, inward){
    const rects = cut([[u0, u1, v0, v1]], holes || []);
    for(const [a0, a1, b0, b1] of rects){
      let A, B, Cc, D;
      if(axis === "x"){ A = [at, b0, a0]; B = [at, b1, a0]; Cc = [at, b1, a1]; D = [at, b0, a1]; }       // u = z, v = y : normal +x
      else if(axis === "z"){ A = [a0, b0, at]; B = [a1, b0, at]; Cc = [a1, b1, at]; D = [a0, b1, at]; }  // u = x, v = y : normal +z
      else { A = [a0, at, b1]; B = [a1, at, b1]; Cc = [a1, at, b0]; D = [a0, at, b0]; }                 // u = x, v = z : normal +y
      if(inward) this.quad(D, Cc, B, A, col); else this.quad(A, B, Cc, D, col);
    }
    return this;
  }
  mesh(T, mat){
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute("color", new T.BufferAttribute(new Float32Array(this.c), 3));
    g.computeVertexNormals && g.computeVertexNormals();
    g.computeBoundingSphere && g.computeBoundingSphere();
    const m = new T.Mesh(g, mat); m.matrixAutoUpdate = true; return m;
  }
  get tris(){ return this.p.length / 9; }
}
function mul(c, k){ const r = Math.min(255, (c >> 16 & 255) * k), g = Math.min(255, (c >> 8 & 255) * k), b = Math.min(255, (c & 255) * k); return (r << 16) | (g << 8) | b; }
/* subtract holes [u0,u1,v0,v1] from rects */
export function cut(rects, holes){
  let out = rects;
  for(const h of holes){
    const nx = [];
    for(const r of out){
      const [a0, a1, b0, b1] = r;
      if(h[0] >= a1 || h[1] <= a0 || h[2] >= b1 || h[3] <= b0){ nx.push(r); continue; }
      const c0 = Math.max(a0, h[0]), c1 = Math.min(a1, h[1]), d0 = Math.max(b0, h[2]), d1 = Math.min(b1, h[3]);
      if(b0 < d0) nx.push([a0, a1, b0, d0]);
      if(d1 < b1) nx.push([a0, a1, d1, b1]);
      if(a0 < c0) nx.push([a0, c0, d0, d1]);
      if(c1 < a1) nx.push([c1, a1, d0, d1]);
    }
    out = nx;
  }
  return out.filter(r => r[1] - r[0] > 1e-4 && r[3] - r[2] > 1e-4);
}

/* ------------------------------------------------------------------ materials */
export function mats(T){
  const toon = new T.MeshToonMaterial({ vertexColors: true });
  const glow = new T.MeshBasicMaterial({ vertexColors: true, color: 0xffffff });
  const glowAdd = new T.MeshBasicMaterial({ color: COL.glow, transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false });
  // the metal finish for trim + accents: a lit PBR material when the game hands one over, else a second toon material
  let metal; try{ metal = T.MeshStandardMaterial ? new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.75, roughness: 0.32 }) : new T.MeshToonMaterial({ vertexColors: true }); }catch(e){ metal = new T.MeshToonMaterial({ vertexColors: true }); }
  let armour; try{ armour = T.MeshStandardMaterial ? new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.45, roughness: 0.62 }) : toon; }catch(e){ armour = toon; }
  return { toon, glow, glowAdd, metal, armour };
}

/* ------------------------------------------------------------------ exterior */
/* part-local boxes are written in rest-local coords and shifted by the part pivot */
const EXT = {
  pelvis: g => { g.box([-10.8, 34.2, -5.8, 10.8, 41, 5.8], COL.iron); g.box([-11.6, 27, 5.2, -3, 37, 6.6], COL.plate); g.box([3, 27, 5.2, 11.6, 37, 6.6], COL.plate);
    g.box([-11.6, 27, -6.6, 11.6, 36, -5.2], COL.plate); g.box([-12.2, 26, -4.5, -10.8, 37, 4.5], COL.plate); g.box([10.8, 26, -4.5, 12.2, 37, 4.5], COL.plate);
    g.box([-2.4, 30, 5.6, 2.4, 38, 6.9], COL.gold); },
  torso: g => { g.box([-11.6, 41.2, -7.2, 11.6, 60.4, 7.2], COL.iron); g.box([-9, 38.5, -5, 9, 41.5, 5], COL.dark);
    g.slope([-11.2, 52, 7.2, 11.2, 60, 9.4], COL.plate, 1.6); g.box([-12.4, 58.6, -6, 12.4, 61.2, 6], COL.plate);       // collar
    g.box([-8, 42, -10.4, 8, 58, -7.2], COL.plate); g.box([-6.5, 44, -11.4, -2.5, 56, -10.4], COL.dark); g.box([2.5, 44, -11.4, 6.5, 56, -10.4], COL.dark); // back pack + thrusters
    g.box([-11.9, 44, -5, -11.6, 54, 5], COL.gold); g.box([11.6, 44, -5, 11.9, 54, 5], COL.gold); g.box([-1.2, 41.5, 7.2, 1.2, 52, 7.8], COL.gold); },
  head: g => { g.box([-6.3, 61.2, -5.9, 6.3, 70.2, 6.9], COL.iron); g.box([-3.5, 59.6, -3.5, 3.5, 61.4, 3.5], COL.dark);
    g.slope([-6.6, 69.6, -6.2, 6.6, 71.6, 7.4], COL.plate, 2.2); g.box([-0.6, 70.8, 4.6, 0.6, 75.5, 7.4], COL.gold);       // crest blade
    g.box([-6.9, 63, -3, -6.3, 69, 4], COL.plate); g.box([6.3, 63, -3, 6.9, 69, 4], COL.plate); g.box([-4.6, 61.2, 6.9, 4.6, 63.6, 7.8], COL.plate); },   // cheek guards + mempo
  lsh: g => { g.box([11, 53.2, -4.6, 19.2, 61, 4.6], COL.iron); g.box([10.4, 58.8, -5.6, 21.2, 63, 5.6], COL.plate); g.box([19.2, 54, -4.8, 21.2, 59, 4.8], COL.plate);
    g.box([12, 42.6, -3.2, 18, 53.4, 3.2], COL.iron); g.box([10.4, 62.6, -5.6, 21.2, 63.2, 5.6], COL.gold); },
  rsh: g => { g.box([-19.2, 53.2, -4.6, -11, 61, 4.6], COL.iron); g.box([-21.2, 58.8, -5.6, -10.4, 63, 5.6], COL.plate); g.box([-21.2, 54, -4.8, -19.2, 59, 4.8], COL.plate);
    g.box([-18, 42.6, -3.2, -12, 53.4, 3.2], COL.iron); g.box([-21.2, 62.6, -5.6, -10.4, 63.2, 5.6], COL.gold); },
  lfore: g => { g.box([11.7, 30, -3.3, 18.3, 43.4, 3.3], COL.iron); g.box([11.2, 33, 3.3, 18.8, 41, 4.4], COL.plate); g.box([11.9, 22.4, -3, 18.1, 30, 4.2], COL.plate);
    g.box([12.6, 22.4, 4.2, 17.4, 27.5, 5.2], COL.dark); g.box([13, 40, -4.6, 17, 43, -3.3], COL.dark); },
  rfore: g => { g.box([-18.3, 30, -3.3, -11.7, 43.4, 3.3], COL.iron); g.box([-18.8, 33, 3.3, -11.2, 41, 4.4], COL.plate); g.box([-18.1, 22.4, -3, -11.9, 30, 4.2], COL.plate);
    g.box([-17.4, 22.4, 4.2, -12.6, 27.5, 5.2], COL.dark); g.box([-17, 40, -4.6, -13, 43, -3.3], COL.dark); },
  lthigh: g => { g.box([3.4, 20.4, -3.4, 10.6, 35, 3.4], COL.iron); g.box([3, 24, 3.4, 11, 34, 4.5], COL.plate); g.box([10.6, 22, -3, 11.5, 33, 3], COL.gold); },
  rthigh: g => { g.box([-10.6, 20.4, -3.4, -3.4, 35, 3.4], COL.iron); g.box([-11, 24, 3.4, -3, 34, 4.5], COL.plate); g.box([-11.5, 22, -3, -10.6, 33, 3], COL.gold); },
  lshin: g => { g.box([3.4, 3.6, -3.6, 10.6, 20.6, 3.8], COL.iron); g.slope([3.2, 15, 3.8, 10.8, 22, 5.4], COL.plate, 1); g.box([3.8, 5, 3.8, 10.2, 14, 4.6], COL.plate); g.box([3.9, 6, -4.6, 10.1, 16, -3.6], COL.dark); },
  rshin: g => { g.box([-10.6, 3.6, -3.6, -3.4, 20.6, 3.8], COL.iron); g.slope([-10.8, 15, 3.8, -3.2, 22, 5.4], COL.plate, 1); g.box([-10.2, 5, 3.8, -3.8, 14, 4.6], COL.plate); g.box([-10.1, 6, -4.6, -3.9, 16, -3.6], COL.dark); },
  lfoot: g => { g.box([3.2, 0, -5, 10.8, 4.3, 8], COL.iron); g.slope([3.4, 0, 8, 10.6, 3.2, 10.5], COL.plate, 2); g.box([3.4, 4.2, -2, 10.6, 5, 5], COL.plate); g.box([5.8, 0.6, -5.15, 8.2, 3, -5], COL.gold); },
  rfoot: g => { g.box([-10.8, 0, -5, -3.2, 4.3, 8], COL.iron); g.slope([-10.6, 0, 8, -3.4, 3.2, 10.5], COL.plate, 2); g.box([-10.6, 4.2, -2, -3.4, 5, 5], COL.plate); g.box([-8.2, 0.6, -5.15, -5.8, 3, -5], COL.gold); }
};
const GLOW = {
  torso: g => { g.box([-3, 47, 7.25, 3, 53, 7.6], COL.glow, { flat: true }); g.box([-9, 57, 9.25, 9, 57.5, 9.5], COL.glow, { flat: true }); g.box([-6, 44, -11.6, -3, 45, -11.4], COL.glow, { flat: true }); g.box([3, 44, -11.6, 6, 45, -11.4], COL.glow, { flat: true }); },
  head: g => { g.box([-5.2, 65.4, 6.9, 5.2, 66.6, 7.1], COL.glow, { flat: true }); g.box([-2.6, 67.4, 6.9, -1, 68, 7.05], COL.glow, { flat: true }); g.box([1, 67.4, 6.9, 2.6, 68, 7.05], COL.glow, { flat: true }); },
  pelvis: g => { g.box([-10, 39, 5.85, 10, 39.5, 6], COL.glow, { flat: true }); },
  lsh: g => { g.box([19.3, 56, -3, 21.3, 56.6, 3], COL.glow, { flat: true }); }, rsh: g => { g.box([-21.3, 56, -3, -19.3, 56.6, 3], COL.glow, { flat: true }); },
  lfore: g => { g.box([18.35, 32, -2, 18.6, 41, -1.4], COL.glow, { flat: true }); g.box([13.6, 40.8, -4.7, 16.4, 42.4, -4.6], COL.glow, { flat: true }); },
  rfore: g => { g.box([-18.6, 32, -2, -18.35, 41, -1.4], COL.glow, { flat: true }); g.box([-16.4, 40.8, -4.7, -13.6, 42.4, -4.6], COL.glow, { flat: true }); },
  lthigh: g => { g.box([10.65, 24, -1, 10.9, 32, 1], COL.glow, { flat: true }); }, rthigh: g => { g.box([-10.9, 24, -1, -10.65, 32, 1], COL.glow, { flat: true }); },
  lshin: g => { g.box([6, 8, 4.65, 8, 12, 4.8], COL.glow, { flat: true }); }, rshin: g => { g.box([-8, 8, 4.65, -6, 12, 4.8], COL.glow, { flat: true }); },
  lfoot: g => { g.box([4, 1, 10.45, 10, 1.6, 10.6], COL.glow, { flat: true }); }, rfoot: g => { g.box([-10, 1, 10.45, -4, 1.6, 10.6], COL.glow, { flat: true }); }
};
function shifted(fn, pv){ const g = new Geo(); fn(g); return shiftGeo(g, pv); }
function shiftGeo(g, pv){ for(let i = 0; i < g.p.length; i += 3){ g.p[i] -= pv[0]; g.p[i + 1] -= pv[1]; g.p[i + 2] -= pv[2]; } return g; }

export function buildExterior(T, M0, paintId){
  const paint = PAINTS[paintId] || PAINTS[loadPaint()] || PAINTS.ronin;
  const root = new T.Group(); root.name = "colossus";
  const glowMat = new T.MeshBasicMaterial({ vertexColors: true, color: 0xffffff });
  const parts = {}; let tris = 0;
  for(const [id, def] of Object.entries(L.PARTS)){
    const g = new T.Group(); g.name = "cz_" + id; parts[id] = g;
    const par = def.parent ? L.PARTS[def.parent].pivot : [0, 0, 0];
    g.position.set(def.pivot[0] - par[0], def.pivot[1] - par[1], def.pivot[2] - par[2]);
    if(EXT[id]){ const pg = new PaintGeo(paint); EXT[id](pg); const ga = shiftGeo(pg.a, def.pivot), gb = shiftGeo(pg.b, def.pivot); tris += ga.tris + gb.tris;
      const m = ga.mesh(T, M0.armour || M0.toon); m.castShadow = false; g.add(m); g.userData.armour = m;
      if(gb.tris){ const t2 = gb.mesh(T, M0.metal || M0.toon); t2.castShadow = false; g.add(t2); g.userData.trim = t2; } }
    if(GLOW[id]){ const geo = shifted(GLOW[id], def.pivot); tris += geo.tris; const m = geo.mesh(T, glowMat); g.add(m); g.userData.glow = m; }
  }
  for(const [id, def] of Object.entries(L.PARTS)) if(def.parent) parts[def.parent].add(parts[id]);
  root.add(parts.root);
  // the reactor glow behind the chest window: one additive disc we can pulse
  const core = new T.Mesh(new T.CircleGeometry(2.6, 18), new T.MeshBasicMaterial({ color: COL.glow, transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false }));
  core.position.set(0, 50 - L.PARTS.torso.pivot[1], 7.7); parts.torso.add(core);
  // shoulder sockets (seen when an arm is gone): sparking glow
  const sockets = {};
  for(const s of ["L", "R"]){ const m = new T.Mesh(new T.CircleGeometry(3.2, 14), new T.MeshBasicMaterial({ color: 0xff7a2a, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
    m.rotation.y = s === "L" ? Math.PI / 2 : -Math.PI / 2; m.position.set((s === "L" ? 11.7 : -11.7), 57 - L.PARTS.torso.pivot[1], 0); m.visible = false; parts.torso.add(m); sockets[s] = m; }
  // shield bubble
  const shield = new T.Mesh(new T.SphereGeometry(48, 20, 14), new T.MeshBasicMaterial({ color: 0x7fd4ff, transparent: true, opacity: 0.16, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
  shield.position.y = 38; shield.visible = false; root.add(shield);
  // arm rigs: an arm leaves its shoulder and flies in one of these
  const rigs = {};
  for(const s of ["L", "R"]){ const rig = new T.Group(), inner = new T.Group(); inner.rotation.x = -Math.PI / 2; inner.position.set(0, 0, -15); rig.add(inner); rigs[s] = { rig, inner };
    const flame = new T.Mesh(new T.ConeGeometry(2.2, 12, 10, 1, true), new T.MeshBasicMaterial({ color: 0xffb44a, transparent: true, opacity: 0.8, blending: T.AdditiveBlending, depthWrite: false }));
    flame.rotation.x = -Math.PI / 2; flame.position.set(0, 0, -21); flame.visible = false; rig.add(flame); rigs[s].flame = flame; }
  return { root, parts, core, sockets, shield, rigs, glowMat, tris, paint: PAINTS[paintId] ? paintId : (PAINTS[loadPaint()] ? loadPaint() : "ronin"), glowTint: paint.glow };
}

/* pose the exterior from the sim state (M = mech, or a decoded remote state) */
export function pose(X, S, t){
  const P = X.parts, sp = Math.abs(S.vel || 0), ph = (S.gait || 0) * Math.PI * 2, walkA = Math.min(1, sp / 7) * 0.34;
  const st = S.state, lerp = (o, k, v, a) => { o[k] += (v - o[k]) * a; };
  const a = 0.25;
  let th = [Math.sin(ph) * walkA, -Math.sin(ph) * walkA], kn = [Math.max(0, -Math.cos(ph)) * walkA * 1.3, Math.max(0, Math.cos(ph)) * walkA * 1.3];
  let pel = -Math.abs(Math.cos(ph)) * walkA * 2.2, tor = 0, armL = [-Math.sin(ph) * walkA * 0.6, 0], armR = [Math.sin(ph) * walkA * 0.6, 0], rootTilt = 0, headY = 0;
  if(st === "kneel" || st === "dormant" || st === "shutdown"){ th = [-0.9, 0.25]; kn = [1.25, 1.55]; pel = -9.5; armL = [0.1, 0]; armR = [0.1, 0]; }
  if(st === "boot"){ th = [-0.3, -0.3]; kn = [0.55, 0.55]; pel = -3; }
  if(st === "guard" || S.guard){ armL = [-1.3, 0.6]; armR = [-1.3, -0.6]; }
  if(st === "fallen"){ rootTilt = -1.3; th = [-0.2, 0.1]; kn = [0.4, 0.2]; pel = -8; }
  if(st === "recover"){ rootTilt = -1.3 * Math.max(0, 1 - (S.stateT || 0) / 2.2); }
  const atk = S.atk || "";
  if(atk){ const side = atk.slice(1) || (atk[0] === "k" ? "" : "R"), k = atk[0]; const swing = Math.sin(t * 9) > 0 ? 1 : 0.6;
    if(k === "l" || k === "h"){ const v = k === "h" ? [-1.7, 0] : [-1.45, 0]; if(side === "L") armL = v; else armR = v; tor = side === "L" ? -0.25 : 0.25; void swing; }
    if(k === "k"){ th[0] = -1.0; kn[0] = 0.2; } }
  if(S.slam){ armL = [-2.6, 0.3]; armR = [-2.6, -0.3]; pel -= 2; }
  if(S.beam){ headY = 0; tor = 0; }
  lerp(P.lthigh.rotation, "x", th[0], a); lerp(P.rthigh.rotation, "x", th[1], a);
  lerp(P.lshin.rotation, "x", kn[0], a); lerp(P.rshin.rotation, "x", kn[1], a);
  P.lfoot.rotation.x = -(P.lthigh.rotation.x + P.lshin.rotation.x) * 0.8; P.rfoot.rotation.x = -(P.rthigh.rotation.x + P.rshin.rotation.x) * 0.8;
  // up49: the body bob / crouch moves the ROOT only; every part keeps its rest offset from its parent joint
  // (pelvis sits on its pivot, thighs on the hip joints, shins on the knees...), so nothing can slide apart
  for(const id in P){ const d = L.PARTS[id]; if(!d || !d.parent || P[id].parent !== P[d.parent]) continue; const q = L.PARTS[d.parent].pivot; P[id].position.set(d.pivot[0] - q[0], d.pivot[1] - q[1], d.pivot[2] - q[2]); }
  X.bob = (X.bob || 0) + (pel - (X.bob || 0)) * a;
  lerp(P.torso.rotation, "y", tor, a);
  lerp(P.lsh.rotation, "x", armL[0], a); lerp(P.lsh.rotation, "z", armL[1], a); lerp(P.rsh.rotation, "x", armR[0], a); lerp(P.rsh.rotation, "z", armR[1], a);
  lerp(P.lfore.rotation, "x", atk && atk.slice(1) === "L" ? 0 : -0.35, a); lerp(P.rfore.rotation, "x", atk && atk.slice(1) === "R" ? 0 : -0.35, a);
  lerp(P.head.rotation, "y", headY, a);
  lerp(P.root.rotation, "x", rootTilt, 0.08);
  P.root.position.set(0, X.bob + (st === "fallen" || st === "recover" ? -P.root.rotation.x * 4 : 0), 0);
  // glow + reactor core: power, heat, damage
  const on = S.on !== undefined ? S.on : S.reactorOn, heat = (S.heat || 0) / 100, pw = on ? 1 : (st === "boot" ? 0.4 + 0.6 * Math.abs(Math.sin(t * 6)) : 0.08);
  const gt = X.glowTint, base = S.od ? [1, 0.55, 0.2] : S.vuln ? [0.85, 0.2, 0.25] : gt ? [Math.min(1, gt[0] + heat * 0.3), gt[1] * (1 - heat * 0.3) + heat * 0.3, gt[2] * (1 - heat * 0.6)] : [0.18 + heat * 0.8, 0.91 - heat * 0.5, 0.78 - heat * 0.6];
  X.glowMat.color.setRGB(base[0] * pw, base[1] * pw, base[2] * pw);
  X.core.material.color.setRGB(base[0] * pw, base[1] * pw, base[2] * pw); X.core.scale.setScalar(0.85 + 0.15 * Math.sin(t * (S.od ? 14 : 4)) * pw + heat * 0.25);
  X.shield.visible = !!S.shield; if(S.shield) X.shield.material.opacity = 0.12 + 0.05 * Math.sin(t * 7);
}

/* ------------------------------------------------------------------ interior */
const ROOM_COL = { head: 0x313a46, chestLo: 0x2c3138, hip: 0x30343a, lfoot: 0x2f3338, rfoot: 0x2f3338, lknee: 0x30353b, rknee: 0x30353b, lshoulder: 0x2f343c, rshoulder: 0x2f343c, lfore: 0x30363e, rfore: 0x30363e };
/* holes in a room's walls: [face, u0, u1, v0, v1] */
function roomHoles(r){
  const b = r.box, holes = { px: [], nx: [], pz: [], nz: [], py: [], ny: [] };
  for(const d of L.DOORS){
    if(d.kind === "elev") continue;
    if(d.a !== r.id && d.b !== r.id && !(r.id === "chestLo" && (d.a === "chestUp" || d.b === "chestUp"))) continue;
    const c = d.box;
    if(c[0] < b[0] && c[3] > b[0]) holes.nx.push([c[2], c[5], c[1], c[4]]);
    if(c[0] < b[3] && c[3] > b[3]) holes.px.push([c[2], c[5], c[1], c[4]]);
    if(c[2] < b[2] && c[5] > b[2]) holes.nz.push([c[0], c[3], c[1], c[4]]);
    if(c[2] < b[5] && c[5] > b[5]) holes.pz.push([c[0], c[3], c[1], c[4]]);
  }
  for(const w of r.win){ const f = (w.axis === "x" ? (Math.abs(w.at - b[3]) < 0.01 ? "px" : "nx") : (Math.abs(w.at - b[5]) < 0.01 ? "pz" : "nz")); holes[f].push([w.u0, w.u1, w.v0, w.v1]); }
  // up51: lift shafts that run through this room's floor or ceiling cut a hole in it
  for(const e of L.ELEVS){
    const lo = e.stops[0].y - 0.4, hi = e.stops[e.stops.length - 1].y + 2.95, ex0 = e.x - e.w / 2, ex1 = e.x + e.w / 2, ez0 = e.z - e.d / 2, ez1 = e.z + e.d / 2;
    if(ex1 <= b[0] || ex0 >= b[3] || ez1 <= b[2] || ez0 >= b[5]) continue;
    if(lo < b[1] - 0.01 && hi > b[1] + 0.01) holes.ny.push([ex0, ex1, ez0, ez1]);
    if(lo < b[4] - 0.01 && hi > b[4] + 0.01) holes.py.push([ex0, ex1, ez0, ez1]);
  }
  return holes;
}
function shell(g, r, col){
  const [x0, y0, z0, x1, y1, z1] = r.box, H = roomHoles(r), wc = mul(col, 1), fc = COL.floor, cc = mul(col, 0.7);
  g.wall("x", x1, z0, z1, y0, y1, H.px, wc, true); g.wall("x", x0, z0, z1, y0, y1, H.nx, mul(wc, 0.92), false);
  g.wall("z", z1, x0, x1, y0, y1, H.pz, mul(wc, 0.96), true); g.wall("z", z0, x0, x1, y0, y1, H.nz, mul(wc, 0.9), false);
  g.wall("y", y0, x0, x1, z0, z1, H.ny, fc, false); g.wall("y", y1, x0, x1, z0, z1, H.py, cc, true);
  // trim lines at floor level + light strips at the ceiling
  g.box([x0 + 0.02, y0, z0 + 0.02, x1 - 0.02, y0 + 0.12, z0 + 0.08], COL.trim, { skip: { nz: true } });
}
function railing(g, x0, z0, x1, z1, y){ const c = COL.gold; g.box([x0, y + 1.0, z0, x1, y + 1.08, z1], c); }

export function buildInterior(T, opts = {}){
  const lite = !!opts.lite;
  const body = new T.Group(); body.name = "cz_interior";
  const arms = { L: new T.Group(), R: new T.Group() }; body.add(arms.L, arms.R);
  const roomMats = {}, roomMesh = {};
  for(const r of L.ROOMS){
    if(r.id === "chestUp") continue;
    const g = new Geo(); shell(g, r, ROOM_COL[r.id] || COL.wall);
    // furniture per room
    furnish(g, r, lite);
    const mat = new T.MeshBasicMaterial({ vertexColors: true, color: 0xffffff });
    roomMats[r.id] = mat; const m = g.mesh(T, mat); roomMesh[r.id] = m;
    const arm = L.armOfRoom(r.id); (arm ? arms[arm] : body).add(m);
  }
  roomMats.chestUp = roomMats.chestLo; let catwalk = null;
  // catwalks of the upper reactor deck
  { const g = new Geo(), r = L.ROOM.chestUp; for(const s of r.slabs){ g.box([s[0], s[4] - 0.3, s[1], s[2], s[4], s[3]], 0x4a4f58); }
    railing(g, -6.6, -3.2, 6.6, -3.1, 54); railing(g, -6.7, -3.2, -6.6, 4.8, 54); railing(g, 6.6, -3.2, 6.7, 4.8, 54); railing(g, -6.6, 4.8, 6.6, 4.9, 54);
    const m = g.mesh(T, roomMats.chestLo); body.add(m); catwalk = m; }
  // lift shafts (outer pillar with door openings, inner walls), cars and doors
  const lifts = {};
  for(const e of L.ELEVS){
    const lo = e.stops[0].y - 0.4, hi = e.stops[e.stops.length - 1].y + 2.95, x0 = e.x - e.w / 2, x1 = e.x + e.w / 2, z0 = e.z - e.d / 2, z1 = e.z + e.d / 2;
    const g = new Geo(), col = 0x3a4048, holes = e.stops.map(st => face2(e, st.y));
    const fh = f => holes.filter(h => h.f === f).map(h => h.r);
    g.wall("x", x1, z0, z1, lo, hi, fh("px"), col, false); g.wall("x", x0, z0, z1, lo, hi, fh("nx"), mul(col, 0.9), true);
    g.wall("z", z1, x0, x1, lo, hi, fh("pz"), mul(col, 0.95), false); g.wall("z", z0, x0, x1, lo, hi, fh("nz"), mul(col, 0.85), true);
    // the inside of the shaft (seen from the car)
    const ix0 = x0 + 0.05, ix1 = x1 - 0.05, iz0 = z0 + 0.05, iz1 = z1 - 0.05;
    g.wall("x", ix1, iz0, iz1, lo, hi, fh("px"), 0x262a30, true); g.wall("x", ix0, iz0, iz1, lo, hi, fh("nx"), 0x262a30, false);
    g.wall("z", iz1, ix0, ix1, lo, hi, fh("pz"), 0x24282e, true); g.wall("z", iz0, ix0, ix1, lo, hi, fh("nz"), 0x24282e, false);
    for(const st of e.stops) g.box([e.x - 0.6, st.y + 2.6, (e.face === "+z" ? z1 + 0.02 : e.z - 0.3), e.x + 0.6, st.y + 2.75, (e.face === "+z" ? z1 + 0.06 : e.z + 0.3)], COL.glow, { flat: true });
    const m = g.mesh(T, new T.MeshBasicMaterial({ vertexColors: true, color: 0xffffff }));
    const arm = L.armOf(e.part); (arm ? arms[arm] : body).add(m);
    // car
    const cg = new Geo(), cw = 0x4b525c; cg.box([x0 + 0.1, -0.1, z0 + 0.1, x1 - 0.1, 0, z1 - 0.1], 0x555c66, { skip: { ny: true } });
    cg.wall("y", 2.65, x0 + 0.1, x1 - 0.1, z0 + 0.1, z1 - 0.1, [], 0x6a737e, true);
    cg.box([x0 + 0.3, 2.55, e.z - 0.3, x1 - 0.3, 2.62, e.z + 0.3], 0xeef6ff, { flat: true });
    // car walls except the door face
    const side = (f, a) => { if(e.face !== f) a(); };
    side("+x", () => cg.wall("x", x1 - 0.12, z0 + 0.1, z1 - 0.1, 0, 2.65, [], cw, true)); side("-x", () => cg.wall("x", x0 + 0.12, z0 + 0.1, z1 - 0.1, 0, 2.65, [], cw, false));
    side("+z", () => cg.wall("z", z1 - 0.12, x0 + 0.1, x1 - 0.1, 0, 2.65, [], cw, true)); side("-z", () => cg.wall("z", z0 + 0.12, x0 + 0.1, x1 - 0.1, 0, 2.65, [], cw, false));
    const car = cg.mesh(T, new T.MeshBasicMaterial({ vertexColors: true, color: 0xffffff })); (arm ? arms[arm] : body).add(car);
    lifts[e.id] = { car, mesh: m };
  }
  // sliding doors (every door, lift doors included): two panels each
  const doors = {};
  for(const d of L.DOORS){
    const b = d.box, along = d.wall === "z" ? "x" : d.wall === "x" ? "z" : (b[3] - b[0]) > (b[5] - b[2]) ? "x" : "z", thin = d.kind === "elev" ? 0.08 : 0.25;
    let cx = (b[0] + b[3]) / 2, cz = (b[2] + b[5]) / 2;
    const h = Math.min(2.5, b[4] - b[1]), w = d.kind === "elev" ? 2.0 : (along === "x" ? b[3] - b[0] : b[5] - b[2]);
    if(d.kind === "elev"){ const e = L.ELEV[d.elev]; if(e.face === "+x") cx = e.x + e.w / 2 + 0.06; else if(e.face === "-x") cx = e.x - e.w / 2 - 0.06; else if(e.face === "+z") cz = e.z + e.d / 2 + 0.06; else cz = e.z - e.d / 2 - 0.06; }
    else if(d.kind === "hatch"){ cz = b[2] + 1.55; }
    const ax = d.kind === "elev" ? (L.ELEV[d.elev].face.endsWith("x") ? "z" : "x") : (d.kind === "hatch" ? "x" : (d.wall === "z" ? "x" : "z"));
    const mk = (sgn) => { const g = new Geo(), col = d.kind === "blast" ? 0x5a4a2a : d.kind === "hatch" ? 0x4a3f2a : 0x6b737d;
      const hw = w / 4; if(ax === "x") g.box([-hw, 0, -thin / 2, hw, h, thin / 2], col); else g.box([-thin / 2, 0, -hw, thin / 2, h, hw], col);
      if(ax === "x") g.box([-hw + 0.1, h * 0.55, thin / 2, hw - 0.1, h * 0.6, thin / 2 + 0.02], COL.gold, { flat: true }); else g.box([thin / 2, h * 0.55, -hw + 0.1, thin / 2 + 0.02, h * 0.6, hw - 0.1], COL.gold, { flat: true });
      const m = g.mesh(T, new T.MeshBasicMaterial({ vertexColors: true, color: 0xffffff })); m.userData.sgn = sgn; return m; };
    const grp = new T.Group(); grp.position.set(cx, b[1], cz); const p1 = mk(-1), p2 = mk(1); grp.add(p1, p2);
    grp.userData = { ax, w, p1, p2, kind: d.kind };
    const arm = L.armOf(d.part) || (d.kind === "elev" ? L.armOf(L.ELEV[d.elev].part) : null);
    (arm ? arms[arm] : body).add(grp); doors[d.id] = grp;
  }
  // service platform lifts (up49): an open shaft frame with rails, a moving deck with a glowing edge and handrails
  const plats = {};
  { const g = new Geo(), ga = { L: new Geo(), R: new Geo() };
    for(const P of L.PLATS){ const arm = L.armOf(P.part), gg = arm ? ga[arm] : g, x = P.x, z = P.z, h = P.hs + 0.12;
      // four corner guide rails, from the lower floor to above the upper one
      for(const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) gg.box([x + sx * h - 0.06, P.y0, z + sz * h - 0.06, x + sx * h + 0.06, P.y1 + 2.4, z + sz * h + 0.06], 0x8a6a2a);
      // the opening in the upper floor: a yellow-black hazard frame
      for(let i = 0; i < 8; i++){ const c = i % 2 ? 0x16181c : 0xe0b23a, u = -h + i * h / 4;
        gg.box([x + u, P.y1 - 0.01, z - h - 0.18, x + u + h / 4, P.y1 + 0.03, z - h], c, { flat: true }); gg.box([x + u, P.y1 - 0.01, z + h, x + u + h / 4, P.y1 + 0.03, z + h + 0.18], c, { flat: true }); }
      // a mesh tube between the floors so the hull between rooms stays out of sight
      gg.wall("x", x + h + 0.02, z - h, z + h, P.y0 + 2.6, P.y1 - 0.05, [], 0x23272d, true); gg.wall("x", x - h - 0.02, z - h, z + h, P.y0 + 2.6, P.y1 - 0.05, [], 0x23272d, false);
      gg.wall("z", z + h + 0.02, x - h, x + h, P.y0 + 2.6, P.y1 - 0.05, [], 0x202429, true); gg.wall("z", z - h - 0.02, x - h, x + h, P.y0 + 2.6, P.y1 - 0.05, [], 0x202429, false);
      // call buttons at both floors
      for(const y of [P.y0, P.y1]) gg.box([x + h + 0.05, y + 1.1, z - 0.12, x + h + 0.12, y + 1.35, z + 0.12], 0x2ee8c8, { flat: true });
      // the moving deck (its own mesh, raised and lowered each frame)
      const dg = new Geo(), hs = P.hs;
      dg.box([-hs, -0.12, -hs, hs, 0, hs], 0x5d646e);
      dg.box([-hs, 0, -hs, hs, 0.03, -hs + 0.08], 0x2ee8c8, { flat: true }); dg.box([-hs, 0, hs - 0.08, hs, 0.03, hs], 0x2ee8c8, { flat: true });
      dg.box([-hs, 0, -hs, -hs + 0.05, 1.0, -hs + 0.05], 0xc9a24a); dg.box([hs - 0.05, 0, -hs, hs, 1.0, -hs + 0.05], 0xc9a24a); dg.box([-hs, 0.95, -hs, hs, 1.0, -hs + 0.05], 0xc9a24a);
      const deck = dg.mesh(T, new T.MeshBasicMaterial({ vertexColors: true, color: 0xffffff })); deck.position.set(x, P.y0, z); deck.name = "cz_plat_" + P.id;
      (arm ? arms[arm] : body).add(deck); plats[P.id] = { deck, P };
    }
    const mt = new T.MeshBasicMaterial({ vertexColors: true, color: 0xffffff });
    body.add(g.mesh(T, mt)); arms.L.add(ga.L.mesh(T, mt)); arms.R.add(ga.R.mesh(T, mt)); }
  // stations (seats + consoles) and panels
  const seats = {};
  { const g = new Geo(), ga = { L: new Geo(), R: new Geo() };
    for(const s of L.STATIONS){ const gg = L.armOfRoom(s.room) ? ga[L.armOfRoom(s.room)] : g, [x, y, z] = s.seat, c = Math.cos(s.yaw), sn = Math.sin(s.yaw);
      const rot = (dx, dz) => [x + dx * c + dz * sn, z - dx * sn + dz * c];
      const [ax, az] = rot(0, -0.35); gg.box([ax - 0.45, y, az - 0.45, ax + 0.45, y + 0.55, az + 0.45], 0x2a2d33); gg.box([ax - 0.45, y + 0.55, az - 0.55, ax + 0.45, y + 1.5, az - 0.42], 0x3b3f47);
      const [cx2, cz2] = rot(0, 0.75); const col = parseInt(s.col.slice(1), 16);
      gg.box([cx2 - 0.8, y, cz2 - 0.25, cx2 + 0.8, y + 0.95, cz2 + 0.25], 0x23262c); gg.box([cx2 - 0.75, y + 0.95, cz2 - 0.2, cx2 + 0.75, y + 1.0, cz2 + 0.2], col, { flat: true });
      seats[s.id] = [x, y, z]; }
    for(const p of L.PANELS){ const gg = L.armOfRoom(p.room) ? ga[L.armOfRoom(p.room)] : g, [x, y, z] = p.at, r = L.ROOM[p.room].box;
      const col = { repair: 0xffb44a, emergency: 0xff4a4a, override: 0xffd36a, power: 0x7fd4ff, shutdown: 0xff6a5a, stabilizer: 0x8fffb0, eject: 0xff8a3a }[p.kind] || 0xffffff;
      // panels hang on the nearest wall
      const dx = Math.min(x - r[0], r[3] - x), dz = Math.min(z - r[2], r[5] - z);
      if(dx < dz){ const wx = x - r[0] < r[3] - x ? r[0] + 0.02 : r[3] - 0.22; gg.box([wx, y + 0.9, z - 0.5, wx + 0.2, y + 1.9, z + 0.5], 0x2a2e35); gg.box([wx + (wx < x ? 0.2 : -0.02), y + 1.05, z - 0.4, wx + (wx < x ? 0.22 : 0), y + 1.75, z + 0.4], col, { flat: true }); }
      else { const wz = z - r[2] < r[5] - z ? r[2] + 0.02 : r[5] - 0.22; gg.box([x - 0.5, y + 0.9, wz, x + 0.5, y + 1.9, wz + 0.2], 0x2a2e35); gg.box([x - 0.4, y + 1.05, wz + (wz < z ? 0.2 : -0.02), x + 0.4, y + 1.75, wz + (wz < z ? 0.22 : 0)], col, { flat: true }); } }
    const mt = new T.MeshBasicMaterial({ vertexColors: true, color: 0xffffff });
    body.add(g.mesh(T, mt)); arms.L.add(ga.L.mesh(T, mt)); arms.R.add(ga.R.mesh(T, mt)); }
  // the reactor core: a column you can watch from both decks
  const core = new T.Mesh(new T.CylinderGeometry(1.9, 1.9, 16.5, 14, 1, true), new T.MeshBasicMaterial({ color: COL.glow, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
  core.position.set(0, 50.8, 1.6); body.add(core);
  const cage = new Geo(); for(let i = 0; i < 6; i++){ const a = i / 6 * Math.PI * 2, x = Math.cos(a) * 2.6, z = 1.6 + Math.sin(a) * 2.6; cage.box([x - 0.15, 42, z - 0.15, x + 0.15, 59.5, z + 0.15], 0x5a6270); }
  for(const y of [42, 46.5, 51, 55.5, 59.3]) cage.box([-3.1, y, -1.2, 3.1, y + 0.2, 4.4], 0x4a515c);
  const cageM = cage.mesh(T, roomMats.chestLo); body.add(cageM);
  // screens in the command center: one canvas texture shared by three panels
  let screen = null;
  if(typeof document !== "undefined"){
    const cv = document.createElement("canvas"); cv.width = 512; cv.height = 256;
    const tex = new T.CanvasTexture(cv), sm = new T.MeshBasicMaterial({ map: tex, color: 0xffffff });
    const mk = (w, h, x, y, z, ry) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), sm); m.position.set(x, y, z); m.rotation.y = ry; body.add(m); return m; };
    mk(3.2, 1.6, 0, 64.6, -5.25, 0); mk(2.4, 1.2, -5.75, 64.2, -1.5, Math.PI / 2); mk(2.4, 1.2, 5.75, 64.2, -1.5, -Math.PI / 2);
    mk(1.6, 0.8, -6.38 + 0, 44.2, 6.55, Math.PI);     // reactor station screen
    screen = { cv, tex, ctx: cv.getContext("2d") };
  }
  const IN = { body, arms, roomMats, roomMesh, lifts, plats, doors, seats, core, screen, cage: cageM, catwalk };
  if(opts.decks !== false){ try{ DG.build(T, IN, Geo, { lite }); }catch(e){ IN.dkErr = String(e && e.message || e); } }   // up51: machinery, hologram, displays, signs
  return IN;
}
function face2(e, y){
  const f = e.face, r = f === "+x" || f === "-x" ? [e.z - 1, e.z + 1, y, y + 2.5] : [e.x - 1, e.x + 1, y, y + 2.5];
  return { f: f === "+x" ? "px" : f === "-x" ? "nx" : f === "+z" ? "pz" : "nz", r };
}
function furnish(g, r, lite){
  const b = r.box, y0 = b[1];
  // ceiling light strips
  const ly = b[4] - 0.06; g.box([b[0] + 1, ly, (b[2] + b[5]) / 2 - 0.15, b[3] - 1, ly + 0.05, (b[2] + b[5]) / 2 + 0.15], 0xeaf4ff, { flat: true, skip: { py: true } });
  // section stripe on the walls (colour coded)
  const sc = { head: 0x2ee8c8, chest: 0x7fd4ff, reactor: 0x7fd4ff, larm: 0x8fffb0, rarm: 0x8fffb0, lleg: 0xffd36a, rleg: 0xffd36a }[r.sec] || 0xffffff;
  g.box([b[0] + 0.03, y0 + 1.25, b[2] + 0.03, b[0] + 0.06, y0 + 1.35, b[5] - 0.03], sc, { flat: true });
  g.box([b[3] - 0.06, y0 + 1.25, b[2] + 0.03, b[3] - 0.03, y0 + 1.35, b[5] - 0.03], sc, { flat: true });
  for(const s of r.solids){ g.box(s, 0x3a3f48); g.box([s[0], s[4] - 0.08, s[2], s[3], s[4], s[5]], 0x555d68); }
  for(const s of r.slabs) g.box([s[0], s[4] - 0.2, s[1], s[2], s[4], s[3]], 0x4a4f58);
  DG.furnish(g, r, lite);   // up51: deck furniture per room kind
  if(lite) return;
  // machinery: pipes along the walls, hydraulic pistons in legs, coils in arms
  const n = Math.max(2, Math.floor((b[3] - b[0]) / 3));
  for(let i = 0; i < n; i++){ const x = b[0] + (i + 0.5) * (b[3] - b[0]) / n; g.box([x - 0.12, y0, b[2] + 0.05, x + 0.12, b[4], b[2] + 0.3], 0x4a505a); }
  if(r.sec === "lleg" || r.sec === "rleg"){ const x = (b[0] + b[3]) / 2; g.box([x - 2.6, y0, b[5] - 0.9, x - 2.0, b[4], b[5] - 0.3], 0x8a8f96); g.box([x + 2.0, y0, b[5] - 0.9, x + 2.6, b[4], b[5] - 0.3], 0x8a8f96); }
  if(r.id === "head"){ g.box([-5.7, y0, -5.2, -4.6, y0 + 1.1, -2.2], 0x23262c); g.box([4.6, y0, -1.5, 5.7, y0 + 1.1, 1.5], 0x23262c); }
}

/* ------------------------------------------------------------------ crew avatars */
export function buildAvatar(T, col){
  const g = new Geo(); g.box([-0.25, 0, -0.15, 0.25, 0.6, 0.15], col); g.box([-0.18, 0.63, -0.16, 0.18, 0.93, 0.16], 0xe8c9a0);
  g.box([-0.19, 0.75, 0.16, 0.19, 0.81, 0.18], 0x2ee8c8, { flat: true });
  const root = new T.Group(), mat = new T.MeshBasicMaterial({ vertexColors: true, color: 0xffffff });
  const upper = g.mesh(T, mat); upper.position.y = 0.85; root.add(upper);     // torso + head pivot at the hips: leans for brace/repair
  const leg = s => { const lg = new Geo(); lg.box([-0.09, -0.85, -0.12, 0.09, 0, 0.12], 0x22252b); const lm = lg.mesh(T, mat); lm.position.set(s * 0.13, 0.85, 0); root.add(lm); return lm; };
  const arm = s => { const ag = new Geo(); ag.box([-0.07, -0.6, -0.07, 0.07, 0, 0.07], col); const am = ag.mesh(T, mat); am.position.set(s * 0.32, 0.57, 0); upper.add(am); return am; };
  root.userData = { la: arm(-1), ra: arm(1), ll: leg(-1), rl: leg(1), upper };
  // up52: two small props, hidden until a pose needs them: a crate carried in both hands, a tool (wrench / ladle) in the right hand
  const cg = new Geo(); cg.box([-0.22, -0.18, 0.2, 0.22, 0.18, 0.62], 0x9a7a4a); cg.box([-0.23, 0.0, 0.19, 0.23, 0.04, 0.63], 0x6a5232, { flat: true });
  const crate = cg.mesh(T, mat); crate.position.set(0, 0.25, 0); crate.visible = false; upper.add(crate);
  const tg = new Geo(); tg.box([-0.03, -0.75, -0.03, 0.03, -0.5, 0.03], 0x9aa3ad); tg.box([-0.06, -0.8, -0.04, 0.06, -0.72, 0.04], 0x6c737c);
  const tool = tg.mesh(T, mat); tool.visible = false; root.userData.ra.add(tool);
  root.userData.crate = crate; root.userData.tool = tool;
  root.rotation.order = "YXZ";   // yaw first, then a tilt (lying in a bunk) stays upright to the deck
  return root;
}
/* pose a crew avatar: walk | seat | repair | panel | brace | idle, and (up52) the room work poses:
   type | gauge | wrench | stir | treat | stock | carry | sleep | eat | sitchat | spar | wash */
export function poseAvatar(a, anim, t, seed = 0){
  const u = a.userData; if(!u || !u.upper) return;
  let la = 0, ra = 0, ll = 0, rl = 0, lean = 0, dy = 0; let tilt = 0, side = 0, crate = false, tool = false;
  const w = Math.sin(t * 8 + seed);
  if(anim === "walk"){ la = w * 0.6; ra = -w * 0.6; ll = -w * 0.55; rl = w * 0.55; }
  else if(anim === "seat"){ ll = rl = -1.45; la = -1.1 + Math.sin(t * 6 + seed) * 0.2; ra = -1.1 + Math.cos(t * 5 + seed) * 0.2; dy = -0.35; }
  else if(anim === "repair"){ lean = 0.55; ll = rl = -0.5; dy = -0.25; la = -1.3 + Math.sin(t * 14 + seed) * 0.35; ra = -1.0 + Math.cos(t * 11 + seed) * 0.3; }
  else if(anim === "panel"){ la = -1.25 + Math.sin(t * 9 + seed) * 0.12; ra = -1.35 + Math.sin(t * 7 + seed + 1) * 0.15; lean = 0.12; }
  else if(anim === "brace"){ lean = 0.35; ll = -0.7; rl = -0.4; dy = -0.3; la = -2.2; ra = -2.2; }
  // up52: room work poses
  else if(anim === "type"){ la = -1.15 + Math.max(0, Math.sin(t * 16 + seed)) * 0.18; ra = -1.15 + Math.max(0, Math.sin(t * 16 + seed + 2)) * 0.18; lean = 0.18; }
  else if(anim === "gauge"){ la = -0.2; ra = -1.9 + Math.sin(t * 2 + seed) * 0.15; lean = -0.12 + Math.sin(t * 0.7 + seed) * 0.05; }
  else if(anim === "wrench"){ lean = 0.3; la = -1.0; ra = -1.1 + Math.sin(t * 7 + seed) * 0.45; ll = -0.2; dy = -0.08; tool = true; }
  else if(anim === "stir"){ la = -0.9; ra = -1.2 + Math.sin(t * 4 + seed) * 0.12; lean = 0.15; tool = true; side = Math.sin(t * 4 + seed) * 0.25; }
  else if(anim === "treat"){ lean = 0.5; la = -1.4 + Math.sin(t * 3 + seed) * 0.12; ra = -1.25 + Math.cos(t * 3 + seed) * 0.12; dy = -0.05; }
  else if(anim === "stock"){ la = -2.6 + Math.sin(t * 2.5 + seed) * 0.25; ra = -2.4 + Math.cos(t * 2.5 + seed) * 0.25; lean = -0.08; }
  else if(anim === "carry"){ la = ra = -1.25; lean = -0.05; ll = -w * 0.5; rl = w * 0.5; crate = true; }
  else if(anim === "sleep"){ la = ra = -0.05; ll = rl = 0; tilt = -Math.PI / 2; }
  else if(anim === "eat"){ ll = rl = -1.45; dy = -0.35; la = -0.9; ra = -1.3 + Math.max(0, Math.sin(t * 3 + seed)) * 0.9; }
  else if(anim === "sitchat"){ ll = rl = -1.45; dy = -0.35; la = -0.4; ra = -0.6 + Math.sin(t * 2.2 + seed) * 0.5; lean = -0.1; side = Math.sin(t * 0.8 + seed) * 0.12; }
  else if(anim === "spar"){ const k = Math.sin(t * 6 + seed); la = -1.5 + Math.max(0, k) * -0.2; ra = -1.5 + Math.max(0, -k) * -0.2; lean = 0.15; ll = -0.35; rl = 0.25; dy = -0.12; side = k * 0.18; }
  else if(anim === "wash"){ lean = 0.4; la = -1.1 + Math.sin(t * 8 + seed) * 0.3; ra = -1.1 - Math.sin(t * 8 + seed) * 0.3; }
  else { la = Math.sin(t * 1.3 + seed) * 0.06; ra = -la; }
  u.la.rotation.x = la; u.ra.rotation.x = ra; u.ll.rotation.x = ll; u.rl.rotation.x = rl; u.upper.rotation.x = lean; u.upper.rotation.y = side;
  u.upper.position.y = 0.85 + dy * 0.6; u.ll.position.y = u.rl.position.y = 0.85 + dy * 0.6;
  a.rotation.x = tilt;
  if(u.crate) u.crate.visible = crate; if(u.tool) u.tool.visible = tool;
  a.userData.anim = anim;
}

/* ------------------------------------------------------------------ hangar + seal stones */
export function buildHangar(T, M0, site, groundAt){
  const g = new Geo(), top = site.pad;
  // a pad of plates with a skirt down to the terrain, two blast doors over the pit, four pylons, terminal
  const hw = 46, hd = 38;
  g.box([-hw, top - 10, -hd, hw, top, hd], 0x4a4e55, { skip: { ny: true } });
  for(let x = -hw + 8; x < hw; x += 16) g.box([x - 0.25, top, -hd, x + 0.25, top + 0.06, hd], 0x3a3e45, { flat: true });
  g.box([-hw, top, -hd, -hw + 1.2, top + 0.4, hd], 0xc9a24a); g.box([hw - 1.2, top, -hd, hw, top + 0.4, hd], 0xc9a24a);
  for(const [x, z] of [[-hw + 3, -hd + 3], [hw - 3, -hd + 3], [-hw + 3, hd - 3], [hw - 3, hd - 3]]) g.box([x - 1.6, top, z - 1.6, x + 1.6, top + 14, z + 1.6], 0x33363c);
  // the pit walls (seen when the doors open)
  const pw = 26, pd = 22, pit = new Geo(); pit.wall("x", pw, -pd, pd, top - 90, top, [], 0x2a2d32, true); pit.wall("x", -pw, -pd, pd, top - 90, top, [], 0x2a2d32, false);
  pit.wall("z", pd, -pw, pw, top - 90, top, [], 0x26292e, true); pit.wall("z", -pd, -pw, pw, top - 90, top, [], 0x26292e, false);
  for(let y = top - 85; y < top; y += 12) pit.box([-pw + 0.1, y, -pd + 0.1, pw - 0.1, y + 0.3, -pd + 0.4], 0xffb44a, { flat: true });
  const root = new T.Group(); root.position.set(site.x, 0, site.z); root.rotation.y = site.yaw || 0;
  root.add(g.mesh(T, M0.toon)); const pm = pit.mesh(T, new T.MeshBasicMaterial({ vertexColors: true, color: 0xffffff })); root.add(pm);
  // the hatch (up49): two heavy split doors raised above the pad, yellow-black hazard bands along the seam, a raised rim
  // round the opening, a glow strip on the seam that lights up when they unlock. They slide apart over the pad.
  const rim = new Geo(); rim.box([-pw - 1.2, top, -pd - 1.2, pw + 1.2, top + 0.5, -pd], 0x2b2e33); rim.box([-pw - 1.2, top, pd, pw + 1.2, top + 0.5, pd + 1.2], 0x2b2e33);
  rim.box([-pw - 1.2, top, -pd, -pw, top + 0.5, pd], 0x2b2e33); rim.box([pw, top, -pd, pw + 1.2, top + 0.5, pd], 0x2b2e33);
  for(let i = 0; i < 26; i++){ const x = -pw + i * pw * 2 / 26; rim.box([x, top + 0.5, -pd - 1.2, x + pw / 26, top + 0.53, -pd], i % 2 ? 0x16181c : 0xe0b23a, { flat: true }); rim.box([x, top + 0.5, pd, x + pw / 26, top + 0.53, pd + 1.2], i % 2 ? 0x16181c : 0xe0b23a, { flat: true }); }
  root.add(rim.mesh(T, M0.toon));
  const door = (s) => { const d = new Geo(); d.box([0, -1.6, -pd, s * pw, 0, pd], 0x4c5057);
    for(let z = -pd; z < pd; z += 4){ const k = Math.round((z + pd) / 4) % 2; d.box([0, 0, z, s * 2.2, 0.06, z + 4], k ? 0x16181c : 0xe0b23a, { flat: true }); }   // hazard band on the seam
    d.box([s * 4, 0, -pd + 2, s * (pw - 2), 0.08, -pd + 3], 0xc9a24a, { flat: true }); d.box([s * 4, 0, pd - 3, s * (pw - 2), 0.08, pd - 2], 0xc9a24a, { flat: true });
    for(let z = -pd + 6; z < pd; z += 6) d.box([s * 3, 0, z - 0.3, s * pw, 0.12, z + 0.3], 0x34373d, { flat: true });
    d.box([s * (pw * 0.5 - 3), 0, -3, s * (pw * 0.5 + 3), 0.4, 3], 0x3a3d42);   // hinge housing
    const m = d.mesh(T, M0.toon); m.position.set(0, top + 0.55, 0); m.name = "cz_hatch_" + (s < 0 ? "L" : "R"); root.add(m); return m; };
  const dl = door(-1), dr = door(1);
  const seam = new T.Mesh(new T.BoxGeometry(0.5, 0.1, pd * 2), new T.MeshBasicMaterial({ color: 0x331a08 })); seam.position.set(0, top + 0.6, 0); root.add(seam);
  // lights down the pit walls, dark until the hatch opens
  const pitLights = new Geo(); for(let y = top - 78; y < top - 2; y += 9) for(const x of [-pw + 0.15, pw - 0.15]) pitLights.box([x - 0.1, y, -pd + 3, x + 0.1, y + 0.6, pd - 3], 0xffffff, { flat: true });
  const pitLightMat = new T.MeshBasicMaterial({ vertexColors: true, color: 0x222222 }); root.add(pitLights.mesh(T, pitLightMat));
  const plat = new Geo(); plat.box([-22, -1.5, -18, 22, 0, 18], 0x5b6068); plat.box([-22, 0, -18, 22, 0.08, -16.5], 0xffb44a, { flat: true });
  const platform = plat.mesh(T, M0.toon); platform.position.y = top - 80; root.add(platform);
  const term = new Geo(); term.box([-1.2, top, hd + 2, 1.2, top + 2.6, hd + 3.4], 0x2c3036); term.box([-0.9, top + 1.6, hd + 1.98, 0.9, top + 2.4, hd + 2.0], 0x2ee8c8, { flat: true });
  const tm = term.mesh(T, new T.MeshBasicMaterial({ vertexColors: true, color: 0xffffff })); root.add(tm);
  const lights = []; for(const [x, z] of [[-hw + 3, -hd + 3], [hw - 3, -hd + 3], [-hw + 3, hd - 3], [hw - 3, hd - 3]]){ const m = new T.Mesh(new T.SphereGeometry(1.1, 8, 6), new T.MeshBasicMaterial({ color: 0x552222 })); m.position.set(x, top + 14.8, z); root.add(m); lights.push(m); }
  return { root, dl, dr, seam, pitLightMat, platform, pit: pm, lights, terminal: tm, top, pw, pd, doorY: top + 0.55, termLocal: [0, top, hd + 2.7] };
}
export function buildSeal(T, glyph){
  const g = new Geo(); g.box([-1.2, 0, -1.2, 1.2, 3.6, 1.2], 0x50545a); g.box([-1.5, 0, -1.5, 1.5, 0.5, 1.5], 0x3a3d42);
  const root = new T.Group(); root.add(g.mesh(T, new T.MeshToonMaterial({ vertexColors: true })));
  const s = label(T, glyph, { size: 96, color: "#2ee8c8", bg: "rgba(0,0,0,0)", w: 128, h: 128 }); s.position.y = 5.4; s.scale.set(2.6, 2.6, 1); root.add(s);
  root.userData.glyph = s; return root;
}
/* a text sprite on a canvas */
export function label(T, text, o = {}){
  if(typeof document === "undefined") return new T.Group();
  const cv = document.createElement("canvas"), w = o.w || 512, h = o.h || 96; cv.width = w; cv.height = h;
  const c = cv.getContext("2d"); c.fillStyle = o.bg || "rgba(10,14,18,0.78)"; c.fillRect(0, 0, w, h);
  if(o.border !== false && !o.w){ c.strokeStyle = o.color || "#2ee8c8"; c.lineWidth = 4; c.strokeRect(2, 2, w - 4, h - 4); }
  c.fillStyle = o.color || "#2ee8c8"; c.font = "bold " + (o.size || 44) + "px system-ui,sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(text, w / 2, h / 2 + 2);
  const sp = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(cv), transparent: true, depthWrite: false }));
  sp.scale.set(w / h * (o.scale || 0.5), o.scale || 0.5, 1); return sp;
}

/* ------------------------------------------------------------------ effects pool */
export function buildFx(T, scene, lite){
  const rings = [], N = lite ? 6 : 12;
  for(let i = 0; i < N; i++){ const m = new T.Mesh(new T.RingGeometry(0.8, 1, 32), new T.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })); m.rotation.x = -Math.PI / 2; m.visible = false; scene.add(m); rings.push({ m, t: 1, life: 1, r: 10 }); }
  const NP = lite ? 120 : 320, pos = new Float32Array(NP * 3), parts = [];
  const pg = new T.BufferGeometry(); pg.setAttribute("position", new T.BufferAttribute(pos, 3));
  const pts = new T.Points(pg, new T.PointsMaterial({ color: 0xffc06a, size: lite ? 1.4 : 1.1, transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false }));
  pts.frustumCulled = false; scene.add(pts);
  const smokePos = new Float32Array(NP * 3), smoke = [], sg = new T.BufferGeometry(); sg.setAttribute("position", new T.BufferAttribute(smokePos, 3));
  const spts = new T.Points(sg, new T.PointsMaterial({ color: 0x55585e, size: lite ? 5 : 4, transparent: true, opacity: 0.45, depthWrite: false })); spts.frustumCulled = false; scene.add(spts);
  for(let i = 0; i < NP; i++){ parts.push({ life: 0 }); smoke.push({ life: 0 }); pos[i * 3 + 1] = -1e5; smokePos[i * 3 + 1] = -1e5; }
  const beam = new T.Mesh(new T.CylinderGeometry(2.2, 3.4, 1, 12, 1, true), new T.MeshBasicMaterial({ color: 0x7ff6ff, transparent: true, opacity: 0.8, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
  beam.visible = false; scene.add(beam);
  let pi = 0, si = 0;
  const api = {
    ring(x, y, z, r, col, life = 0.9){ const R = rings.find(o => o.t >= o.life) || rings[0]; R.t = 0; R.life = life; R.r = r; R.m.position.set(x, y + 0.6, z); R.m.material.color.setHex(col || 0xffe2a0); R.m.visible = true; },
    sparks(x, y, z, n = 12, spd = 14, col){ for(let i = 0; i < n; i++){ const p = parts[pi = (pi + 1) % NP]; p.life = 0.5 + Math.random() * 0.5; p.x = x; p.y = y; p.z = z; p.vx = (Math.random() - 0.5) * spd; p.vy = Math.random() * spd; p.vz = (Math.random() - 0.5) * spd; } if(col) pts.material.color.setHex(col); },
    smoke(x, y, z, n = 3){ for(let i = 0; i < n; i++){ const p = smoke[si = (si + 1) % NP]; p.life = 2 + Math.random() * 1.5; p.x = x + (Math.random() - 0.5) * 3; p.y = y; p.z = z + (Math.random() - 0.5) * 3; p.vy = 3 + Math.random() * 3; } },
    beam(from, dir, len, on){ beam.visible = !!on; if(!on) return; beam.position.set(from[0] + dir[0] * len / 2, from[1] + dir[1] * len / 2, from[2] + dir[2] * len / 2); beam.scale.set(1, len, 1);
      // point the cylinder (y axis) along dir
      const yaw = Math.atan2(dir[0], dir[2]), pitch = Math.acos(Math.max(-1, Math.min(1, dir[1]))); beam.rotation.set(0, 0, 0); beam.rotation.order = "YXZ"; beam.rotation.y = yaw; beam.rotation.x = pitch; },
    step(dt){
      for(const R of rings){ if(R.t >= R.life){ R.m.visible = false; continue; } R.t += dt; const k = R.t / R.life; R.m.scale.setScalar(1 + k * R.r); R.m.material.opacity = 0.75 * (1 - k); }
      for(let i = 0; i < NP; i++){ const p = parts[i]; if(p.life > 0){ p.life -= dt; p.vy -= 25 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; pos[i * 3] = p.x; pos[i * 3 + 1] = p.life > 0 ? p.y : -1e5; pos[i * 3 + 2] = p.z; }
        const s = smoke[i]; if(s.life > 0){ s.life -= dt; s.y += s.vy * dt; smokePos[i * 3] = s.x; smokePos[i * 3 + 1] = s.life > 0 ? s.y : -1e5; smokePos[i * 3 + 2] = s.z; } }
      pg.attributes.position.needsUpdate = true; sg.attributes.position.needsUpdate = true;
      beam.visible && (beam.material.opacity = 0.6 + 0.3 * Math.random());
    },
    show(on){ pts.visible = spts.visible = !!on; if(!on){ beam.visible = false; for(const R of rings){ R.m.visible = false; R.t = R.life; } } },
    dispose(){ for(const R of rings) scene.remove(R.m); scene.remove(pts, spts, beam); }
  };
  return api;
}
