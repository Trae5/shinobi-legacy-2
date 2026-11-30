/* ============================================================
   Shinobi Legacy: Remastered - MARKS ON THE BODY (up66)
   Every Mystic Mark is drawn on the character's body at its own
   spot (marks.js REGISTRY[].part): a conformal decal projected
   onto the body (and any gear worn there), parented to that bone,
   so it follows every animation and fits every body style/build.

   States (same timing as marks.js CFG.animInMs / animOutMs):
     equipped, asleep  -> faint dark ink
     waking (in)       -> ink brightens to the mark's colour and a
                          glowing copy spreads out from the centre
     awake (on)        -> bright, pulsing glow in the mark's colour
                          (marks.js keeps its aura ring + halo)
     sleeping (out)    -> the glow fades back to ink
   Kurogami (owner head seal) keeps marks.js's own projected seal,
   which already shows dormant ink / awakened glow, only while the
   owner session is unlocked.

   Standalone module: hooks marks.js from outside through
   window.__SL2marks (the module game.js loaded) and its api.S.
   No marks.js / g3d.js / game.js edits, no save writes.

   Multiplayer: reuses marks.js's own "mk:" ck event. marks.js sends
   "mk:<code>a" while waking/awake and "mk:0" otherwise; this module
   also sends "mk:<code>" (no "a") while a mark is equipped and
   asleep. Older clients already parse "mk:<code>" as "not active"
   (their regex is /^mk:[0-9][a]?$/), so they simply show nothing.

   Draw calls: at most 2 per player (ink layer + glow layer; the
   glow mesh is hidden while asleep). One 256x128 texture per mark
   (left half crisp sigil, right half soft glow), shared by every
   player wearing that mark.
   ============================================================ */
const W = (typeof window !== "undefined") ? window : globalThis;
const now = () => (W.performance && performance.now) ? performance.now() : Date.now();
export const VER = "up74";

/* ---------- where each mark sits ---------- */
// bone: which rig bone carries it. axis/out: the side of that bone it faces (out "side" = away from the body's centre line).
// fy: height of the mark's centre, as a fraction of the bone's body box from the top. w/h: size as a fraction of the box
// across the projection plane (ref "x" = box width, "z" = box depth), clamped to [min,max] metres.
export const SPOTS = {
  torso:     { label: "Chest", bone: "torso", axis: "z", out: 1, fy: .34, w: .44, h: .44, ref: "x", min: .12, max: .26 },
  back:      { label: "Across the back", bone: "torso", axis: "z", out: -1, fy: .42, w: .62, h: .8, ref: "x", min: .16, max: .38 },
  armL:      { label: "Left upper arm", bone: "armL.sh", axis: "x", out: "side", fy: .5, w: .82, h: 1.15, ref: "z", min: .06, max: .2 },
  armR:      { label: "Right forearm", bone: "armR.el", axis: "x", out: "side", fy: .45, w: .82, h: 1.15, ref: "z", min: .06, max: .2 },
  // spare spots for future marks (no registry mark uses them today; each is tested on every body)
  shoulderL: { label: "Left shoulder", bone: "armL.sh", axis: "x", out: "side", fy: .2, w: .8, h: .8, ref: "z", min: .06, max: .16 },
  shoulderR: { label: "Right shoulder", bone: "armR.sh", axis: "x", out: "side", fy: .2, w: .8, h: .8, ref: "z", min: .06, max: .16 },
  neck:      { label: "Base of the neck", bone: "torso", axis: "z", out: -1, fy: .1, w: .26, h: .2, ref: "x", min: .07, max: .14 },
  face:      { label: "Cheek, below the eye", bone: "head", axis: "z", out: 1, fy: .6, w: .3, h: .3, ref: "x", min: .06, max: .14, dx: -.22 }
};
// marks with no part in the registry get a spot from their lore (none today: every registry entry has one)
export const LORE_SPOT = { crimson: "armL", void: "torso", verdant: "back", binding: "armR", kurogami: "head" };
export const GRID = 9;            // vertices per side of the projected patch
const EPS = .004, EPS2 = .007;    // lift off the surface (ink, glow), metres
const INK = 0x16101c, INK_OP = .82, ON_OP = .94;
// up74: asleep marks were a faint dark ink (0x16101c at 36%) that vanished on dark outfits and skin. Asleep is now the
// mark's own colour, darkened by INK_MIX toward the ink, at INK_OP: clearly visible, still plainly "not active".
const INK_MIX = .45;
function inkOf(T, color){ const c = new T.Color(color); return c.lerp(new T.Color(INK), INK_MIX); }

export function spotOf(r){ const p = r && (r.part || LORE_SPOT[r.id]); return p || "torso"; }

/* ---------- sigils: one original design per mark ---------- */
// draws one sigil centred in a 128x128 cell at the current transform; glow = soft pass for the glow layer
export function paintSigil(g, id, glow, glyph){
  const w = glow ? 9 : 5.5, s = 1;
  g.save(); g.translate(64, 64); g.lineCap = "round"; g.lineJoin = "round";
  g.strokeStyle = "#fff"; g.fillStyle = "#fff";
  if(glow){ g.shadowColor = "#fff"; g.shadowBlur = 10; }
  const ring = (r, a0 = 0, a1 = Math.PI * 2, lw = w) => { g.lineWidth = lw; g.beginPath(); g.arc(0, 0, r * s, a0, a1); g.stroke(); };
  const text = (t, px, y = 2) => { if(!t || !g.fillText) return; g.font = "bold " + px + "px serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, 0, y); };
  if(id === "crimson"){
    // chakra reservoir: an outer ring, eight teardrops flowing inward, the heart glyph in the well
    ring(52, 0, Math.PI * 2, w * .8);
    for(let i = 0; i < 8; i++){
      const a = i / 8 * Math.PI * 2; g.save(); g.rotate(a);
      g.beginPath(); g.moveTo(0, -47); g.quadraticCurveTo(9, -36, 0, -27); g.quadraticCurveTo(-9, -36, 0, -47); g.fill();
      g.restore();
    }
    ring(22, 0, Math.PI * 2, w * .6); text(glyph, glow ? 30 : 26, 1);
  } else if(id === "void"){
    // power surge: a dark core rimmed in light, three spiral arms and six orbiting shards
    g.beginPath(); g.arc(0, 0, 16, 0, Math.PI * 2); g.fill();
    ring(24, 0, Math.PI * 2, w * .7);
    for(let k = 0; k < 3; k++){ g.lineWidth = w * .8; g.beginPath(); for(let st = 0; st <= 26; st++){ const a = k * 2.094 + st * .12, rr = 26 + st * .95; st ? g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.stroke(); }
    for(let i = 0; i < 6; i++){ const a = i / 6 * Math.PI * 2 + .3; g.save(); g.rotate(a); g.beginPath(); g.moveTo(54, 0); g.lineTo(46, -5); g.lineTo(40, 0); g.lineTo(46, 5); g.closePath(); g.fill(); g.restore(); }
  } else if(id === "verdant"){
    // vitality: a living spine of chakra with leaf pairs and curling tendrils, the green glyph at the crown
    g.lineWidth = w; g.beginPath(); g.moveTo(0, 58); g.bezierCurveTo(-6, 30, 6, 0, 0, -36); g.stroke();
    for(let i = 0; i < 4; i++){ const y = 46 - i * 21, sp = 34 - i * 4;
      for(const sd of [-1, 1]){ g.lineWidth = w * .75; g.beginPath(); g.moveTo(0, y); g.quadraticCurveTo(sd * sp * .6, y - 12, sd * sp, y - 6); g.stroke();
        g.beginPath(); g.ellipse ? g.ellipse(sd * sp, y - 6, 8, 4.5, sd * .45, 0, Math.PI * 2) : g.arc(sd * sp, y - 6, 6, 0, Math.PI * 2); g.fill();
        g.lineWidth = w * .5; g.beginPath(); g.arc(sd * (sp * .55), y + 4, 5, sd > 0 ? Math.PI : 0, sd > 0 ? Math.PI * 2.4 : Math.PI * 1.4); g.stroke(); } }
    ring(13, 0, Math.PI * 2, w * .6); g.save(); g.translate(0, -48); text(glyph, glow ? 20 : 17, 0); g.restore();
  } else if(id === "binding"){
    // focus: seal-script bands top and bottom, the ring of nine stones, a diamond seal with the binding glyph
    for(const y of [-50, 50]){ g.lineWidth = w * .7; g.beginPath(); g.moveTo(-40, y); g.lineTo(40, y); g.stroke(); for(let i = -3; i <= 3; i++){ g.beginPath(); g.moveTo(i * 11, y - 6); g.lineTo(i * 11 + 3, y + 6); g.stroke(); } }
    for(let i = 0; i < 9; i++){ const a = i / 9 * Math.PI * 2 - Math.PI / 2; g.beginPath(); g.arc(Math.cos(a) * 36, Math.sin(a) * 36, glow ? 5 : 3.6, 0, Math.PI * 2); g.fill(); }
    g.lineWidth = w * .8; g.beginPath(); g.moveTo(0, -25); g.lineTo(25, 0); g.lineTo(0, 25); g.lineTo(-25, 0); g.closePath(); g.stroke();
    text(glyph, glow ? 24 : 20, 1);
  } else {
    // any future mark without its own design: a plain seal ring with its glyph
    ring(46); ring(30, 0, Math.PI * 2, w * .6); text(glyph, 30, 1);
  }
  g.restore();
}
// the shared texture canvas for one mark: 256x128, left half crisp, right half glow (transparent 8 px margins)
export function paintAtlas(g, r){
  g.clearRect && g.clearRect(0, 0, 256, 128);
  g.save(); g.translate(8, 8); g.scale(112 / 128, 112 / 128); paintSigil(g, r.id, false, r.glyph); g.restore();
  g.save(); g.translate(136, 8); g.scale(112 / 128, 112 / 128); paintSigil(g, r.id, true, r.glyph); g.restore();
}

/* ---------- state ---------- */
const S = {
  booted: false, timer: 0, raf: false, lastT: 0, M: null,
  local: null,               // { V, id, model }
  remote: new Map(),         // rp -> { id, active, k, target, t, gone, V }
  tex: {},                   // mark id -> CanvasTexture (shared)
  sent: "", sentT: 0, mkLast: null, ck: null,
  stats: { builds: 0, refits: 0, sends: 0, kitFills: 0, rays: 0 },
  prev: null,                // { V, id, model } on the character card preview (window.__SL2chPrev)
  kitErr: 0
};
/* ---------- up74: a full enough three.js kit ----------
   The game hands modules a SMALL three.js kit (__SL2cctx().T3: Group, Mesh, Vector3, Color, a few geometries and
   materials). It has no Box3, Matrix4, BufferGeometry, BufferAttribute, Raycaster or FrontSide, so up66's projection
   threw on its first "new T.Box3()" every frame and no mark was ever drawn on a body in the real game (the tests gave
   the module the whole of three.js, so they never saw it). kit() returns a copy of the game's kit with the missing
   classes taken from objects the small kit can already make, plus a small ray caster. The game's own kit object is
   never changed. marks.js's Kurogami seal uses it too (window.__SL2mkit). */
const KITS = new WeakMap();
const parentCtor = o => { const p = Object.getPrototypeOf(Object.getPrototypeOf(o)); return p && p.constructor; };
function makeCaster(K){
  const V3 = K.Vector3, M4 = K.Matrix4;
  return class MarkCaster {
    constructor(){ this.o = new V3(); this.d = new V3(); this.near = 0; this.far = Infinity; this.inv = new M4(); this.lo = new V3(); this.ld = new V3(); this.e = new V3(); this.a = new V3(); this.b = new V3(); this.c = new V3(); this.p = new V3(); }
    set(o, d){ this.o.copy(o); this.d.copy(d).normalize(); }
    intersectObjects(list, rec){ const out = []; for(const m of list || []) this.one(m, out, !!rec); out.sort((x, y) => x.distance - y.distance); return out; }
    intersectObject(m, rec){ return this.intersectObjects([m], rec); }
    one(m, out, rec){
      if(rec && m && m.children) for(const c of m.children) this.one(c, out, true);
      const g = m && m.isMesh && m.geometry, P = g && g.attributes && g.attributes.position; if(!P) return;
      m.updateWorldMatrix && m.updateWorldMatrix(true, false);
      this.inv.copy(m.matrixWorld).invert();
      const lo = this.lo.copy(this.o).applyMatrix4(this.inv);
      const ld = this.e.copy(this.o).add(this.d).applyMatrix4(this.inv).sub(lo);   // not normalised: t stays world distance
      if(!g.boundingBox && g.computeBoundingBox) g.computeBoundingBox();
      const bb = g.boundingBox; if(bb && !slab(lo, ld, bb, this.far)) return;
      const mat = Array.isArray(m.material) ? m.material[0] : m.material, side = mat && mat.side != null ? mat.side : 0;
      const I = g.index, n = I ? I.count : P.count; let best = Infinity;
      const A = this.a, B = this.b, C = this.c;
      for(let k = 0; k + 2 < n; k += 3){
        const ia = I ? I.getX(k) : k, ib = I ? I.getX(k + 1) : k + 1, ic = I ? I.getX(k + 2) : k + 2;
        A.set(P.getX(ia), P.getY(ia), P.getZ(ia)); B.set(P.getX(ib), P.getY(ib), P.getZ(ib)); C.set(P.getX(ic), P.getY(ic), P.getZ(ic));
        const t = tri(lo, ld, A, B, C, side); if(t < best) best = t;
      }
      S.stats.rays++;
      if(best < Infinity && best >= this.near && best <= this.far){ const pt = new V3().copy(lo).addScaledVector(ld, best).applyMatrix4(m.matrixWorld); out.push({ distance: best, point: pt, object: m }); }
    }
  };
}
function slab(o, d, b, far){
  let t0 = 0, t1 = far;
  for(const ax of ["x", "y", "z"]){
    const lo = b.min[ax], hi = b.max[ax], oo = o[ax], dd = d[ax];
    if(Math.abs(dd) < 1e-12){ if(oo < lo - 1e-6 || oo > hi + 1e-6) return false; continue; }
    let a = (lo - oo) / dd, c = (hi - oo) / dd; if(a > c){ const s = a; a = c; c = s; }
    if(a > t0) t0 = a; if(c < t1) t1 = c; if(t0 > t1 + 1e-9) return false;
  }
  return true;
}
// Moller-Trumbore; side 0 front faces only, 1 back faces only, 2 both (same as three.js's Raycaster)
function tri(o, d, a, b, c, side){
  const e1x = b.x - a.x, e1y = b.y - a.y, e1z = b.z - a.z, e2x = c.x - a.x, e2y = c.y - a.y, e2z = c.z - a.z;
  const nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
  const dn = d.x * nx + d.y * ny + d.z * nz;
  if(Math.abs(dn) < 1e-14) return Infinity;
  if(side === 0 && dn > 0) return Infinity; if(side === 1 && dn < 0) return Infinity;
  const px = d.y * e2z - d.z * e2y, py = d.z * e2x - d.x * e2z, pz = d.x * e2y - d.y * e2x;
  const det = e1x * px + e1y * py + e1z * pz, inv = 1 / det;
  const tx = o.x - a.x, ty = o.y - a.y, tz = o.z - a.z;
  const u = (tx * px + ty * py + tz * pz) * inv; if(u < -1e-7 || u > 1 + 1e-7) return Infinity;
  const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
  const v = (d.x * qx + d.y * qy + d.z * qz) * inv; if(v < -1e-7 || u + v > 1 + 1e-7) return Infinity;
  const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
  return t > 1e-9 ? t : Infinity;
}
export function kit(T){
  if(!T || typeof T !== "object") return null;
  if(T.Box3 && T.Matrix4 && T.BufferGeometry && T.BufferAttribute && T.Raycaster && T.FrontSide != null) return T;
  const had = KITS.get(T); if(had) return had;
  const K = Object.assign({}, T);
  try{
    if(!K.Matrix4 && K.Group) K.Matrix4 = new K.Group().matrixWorld.constructor;
    const bg = K.BoxGeometry ? new K.BoxGeometry(1, 1, 1) : null;
    if(bg){
      if(!K.Box3){ bg.computeBoundingBox(); K.Box3 = bg.boundingBox.constructor; }
      if(!K.BufferGeometry){ const C = parentCtor(bg); if(C && new C().isBufferGeometry) K.BufferGeometry = C; }
      if(!K.BufferAttribute){ const C = parentCtor(bg.attributes.position); if(C && new C(new Uint16Array(3), 1).isBufferAttribute) K.BufferAttribute = C; }
      bg.dispose && bg.dispose();
    }
    if(K.FrontSide == null) K.FrontSide = 0;
    if(K.BackSide == null) K.BackSide = 1;
    if(!K.Raycaster && K.Vector3 && K.Matrix4) K.Raycaster = makeCaster(K);
    S.stats.kitFills++;
  }catch(e){ if(!S.kitErr){ S.kitErr = 1; console.warn("marks kit", e); } }
  if(!(K.Box3 && K.Matrix4 && K.BufferGeometry && K.BufferAttribute)) return null;
  KITS.set(T, K); return K;
}
try{ W.__SL2mkit = kit; }catch(e){}
function SL(){ return W.SL || null; }
function marks(){ const M = S.M || W.__SL2marks || null; return M && M.api ? M : null; }
function T3(){ try{ const c = W.__SL2cctx && W.__SL2cctx(); return kit(c && c.T3 || null); }catch(e){ return null; } }
function bus(){ try{ const c = W.__SL2cctx && W.__SL2cctx(); return c && c.bus || null; }catch(e){ return null; } }
function lite(){ try{ const s = SL(), st = s && s.settings, g = s && s.game; return !!(s && s.isTouch) || !!(st && (st.quality === "low" || st.lowGfx)) || !!(g && g.quality === "low"); }catch(e){ return false; } }
function bleach(){ try{ return !!(W.document && document.body && document.body.classList && document.body.classList.contains("bwOn")); }catch(e){ return false; } }
function regOf(M){ return (M && (M.REGISTRY || (M.api && M.api.REG && Object.values(M.api.REG)))) || []; }
function byId(M, id){ return regOf(M).find(r => r.id === id) || null; }
function byCode(M, c){ return regOf(M).find(r => r.code === c) || null; }

/* ---------- the bones and what can carry a mark ---------- */
export function boneOf(model, path){
  const p = model && model.parts; if(!p) return null;
  const [a, b] = path.split("."); let o = p[a]; if(o && b) o = o[b];
  return o && o.add ? o : null;
}
const visUp = (o, stop) => { for(let p = o; p && p !== stop; p = p.parent) if(p.visible === false) return false; return true; };
function okMesh(c, T){
  return c && c.isMesh && c.geometry && !/^m[kb]/.test(c.name || "") && !(c.material && c.material.side === T.BackSide) && !(c.userData && c.userData.mbSkip);
}
// body meshes directly on the bone (the box the spot is measured on) + gear meshes on that bone (projected onto too)
export function surfaces(bone, model, T, spot){
  const body = [], all = [];
  if(!bone) return { body, all };
  for(const c of bone.children){ if(okMesh(c, T) && visUp(c, bone)) body.push(c); }
  // a head carries hair, hats and the headband as meshes too: only its skull (largest direct mesh) counts as the body
  if(spot && spot.bone === "head" && body.length > 1){ let best = null, bv = -1; for(const c of body){ const v = vol(c); if(v > bv){ bv = v; best = c; } } body.length = 0; body.push(best); }
  all.push(...body);
  const g3 = model && model.root && model.root.userData && model.root.userData.g3;
  if(g3 && g3.on && spot && spot.bone !== "head") for(const arr of g3.on.values()) for(const o of arr || []){
    if(!o || o.parent !== bone || o.visible === false) continue;
    o.traverse && o.traverse(m => { if(okMesh(m, T) && visUp(m, bone)) all.push(m); });
  }
  return { body, all };
}
function vol(m){ if(!m.geometry.boundingBox) m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox, s = m.scale; return Math.abs((b.max.x - b.min.x) * s.x * (b.max.y - b.min.y) * s.y * (b.max.z - b.min.z) * s.z); }
function sigOf(list){ let s = ""; for(const m of list){ s += m.geometry.uuid.slice(0, 8) + m.position.x.toFixed(3) + m.position.y.toFixed(3) + m.position.z.toFixed(3) + m.scale.x.toFixed(3) + m.scale.y.toFixed(3) + "|"; } return s || "none"; }
// the body box in bone space: the torso uses its largest body mesh (the trunk, not the neck), limbs use all of them
function boxOf(bone, list, T, spot){
  const b = new T.Box3(), inv = new T.Matrix4().copy(bone.matrixWorld).invert(), mt = new T.Matrix4();
  let use = list;
  if(spot.bone === "torso" && list.length > 1){ let best = null, bv = -1; for(const m of list){ const v = vol(m); if(v > bv){ bv = v; best = m; } } use = [best]; }
  for(const m of use){ if(!m.geometry.boundingBox) m.geometry.computeBoundingBox(); mt.multiplyMatrices(inv, m.matrixWorld); b.union(m.geometry.boundingBox.clone().applyMatrix4(mt)); }
  return b;
}
function sideSign(model, spot){
  if(spot.out !== "side") return spot.out;
  const arm = spot.bone.split(".")[0], sh = boneOf(model, arm + ".sh");
  const x = sh ? sh.position.x : (arm === "armL" ? -1 : 1);
  return x < 0 ? -1 : 1;
}

/* ---------- project the patch onto the body ---------- */
// returns bone-local positions for the ink and glow layers, the patch frame and hit stats
export function project(model, spotKey){
  const T = T3(), spot = SPOTS[spotKey] || SPOTS.torso, N = GRID;
  const bone = boneOf(model, spot.bone) || boneOf(model, "torso") || (model && model.root);
  if(!T || !bone) return null;
  (model.root || bone).updateWorldMatrix(true, true);
  const sf = surfaces(bone, model, T, spot);
  const box = sf.body.length ? boxOf(bone, sf.body, T, spot) : new T.Box3(new T.Vector3(-.2, 0, -.15), new T.Vector3(.2, .6, .15));
  const ctr = box.getCenter(new T.Vector3()), size = box.getSize(new T.Vector3());
  const out = sideSign(model, spot);
  const A = spot.axis === "x" ? new T.Vector3(out, 0, 0) : new T.Vector3(0, 0, out);   // outward normal (bone space)
  const up = new T.Vector3(0, 1, 0), right = new T.Vector3().crossVectors(A.clone().negate(), up).normalize();   // a viewer facing the spot reads it unmirrored
  const ref = spot.ref === "z" ? size.z : size.x;
  const clamp = v => Math.max(spot.min, Math.min(spot.max, v));
  const pw = clamp(ref * spot.w), ph = clamp(ref * spot.h);
  const c = new T.Vector3(ctr.x, box.max.y - spot.fy * size.y, ctr.z);
  if(spot.dx) c.addScaledVector(right, spot.dx * size.x);
  const far = Math.max(size.x, size.y, size.z) * 2 + .5;
  const pos = new Float32Array(N * N * 3), pos2 = new Float32Array(N * N * 3), uv = new Float32Array(N * N * 2), hitA = new Uint8Array(N * N), depth = new Float32Array(N * N);
  const rc = sf.all.length && T.Raycaster ? new T.Raycaster() : null;
  const o = new T.Vector3(), dw = new T.Vector3(), p = new T.Vector3(), base = new T.Vector3();
  const aComp = v => A.x ? v.x * A.x : v.z * A.z;     // how far out along the normal
  const faceD = A.x ? (A.x > 0 ? box.max.x : -box.min.x) : (A.z > 0 ? box.max.z : -box.min.z);
  dw.copy(A).negate().transformDirection(bone.matrixWorld);
  let hits = 0;
  for(let i = 0; i < N; i++) for(let j = 0; j < N; j++){
    const u = i / (N - 1), v = j / (N - 1), q = i * N + j;
    base.copy(c).addScaledVector(right, (u - .5) * pw).addScaledVector(up, (v - .5) * ph);
    let d = NaN;
    if(rc){
      o.copy(base).addScaledVector(A, far - aComp(base)); bone.localToWorld(o);
      rc.set(o, dw); rc.far = far * 3;
      const h = rc.intersectObjects(sf.all, false);
      if(h.length){ p.copy(h[0].point); bone.worldToLocal(p); d = aComp(p); hits++; hitA[q] = 1; }
    }
    depth[q] = d;
    uv[q * 2] = u; uv[q * 2 + 1] = v;
  }
  // rays that slid past a rounded edge take their nearest neighbour's depth (never the far box face), so nothing floats
  for(let q = 0; q < N * N; q++) if(!hitA[q]){
    let best = NaN, bd = 1e9; const qi = (q / N) | 0, qj = q % N;
    for(let r = 0; r < N * N; r++) if(hitA[r]){ const di = Math.abs(((r / N) | 0) - qi) + Math.abs(r % N - qj); if(di < bd){ bd = di; best = depth[r]; } }
    depth[q] = isNaN(best) ? faceD : best;
  }
  for(let i = 0; i < N; i++) for(let j = 0; j < N; j++){
    const u = i / (N - 1), v = j / (N - 1), q = i * N + j;
    base.copy(c).addScaledVector(right, (u - .5) * pw).addScaledVector(up, (v - .5) * ph);
    const off = depth[q] - aComp(base);
    p.copy(base).addScaledVector(A, off + EPS); pos[q * 3] = p.x; pos[q * 3 + 1] = p.y; pos[q * 3 + 2] = p.z;
    p.copy(base).addScaledVector(A, off + EPS2); pos2[q * 3] = p.x; pos2[q * 3 + 1] = p.y; pos2[q * 3 + 2] = p.z;
  }
  const index = new Uint16Array((N - 1) * (N - 1) * 6); let n = 0;
  for(let i = 0; i < N - 1; i++) for(let j = 0; j < N - 1; j++){ const a = i * N + j, b = (i + 1) * N + j; index[n++] = a; index[n++] = b; index[n++] = a + 1; index[n++] = b; index[n++] = b + 1; index[n++] = a + 1; }
  return { bone, pos, pos2, uv, index, hits, rays: N * N, hit: hitA, box, center: c, normal: A, right, w: pw, h: ph, sig: sigOf(sf.all), spot: spotKey };
}

/* ---------- texture + meshes ---------- */
function texFor(r){
  if(S.tex[r.id] !== undefined) return S.tex[r.id];
  const T = T3(); let tx = null;
  try{
    if(W.document && document.createElement && T && T.CanvasTexture){
      const cv = document.createElement("canvas"); cv.width = 256; cv.height = 128;
      const g = cv.getContext && cv.getContext("2d");
      if(g && g.arc){ paintAtlas(g, r); tx = new T.CanvasTexture(cv); tx.needsUpdate = true; }
    }
  }catch(e){ tx = null; }
  S.tex[r.id] = tx; return tx;
}
const M8 = 3 / 128;    // keep samples inside a half, away from its neighbour
function uvHalf(arr, src, half, s){
  for(let q = 0; q < src.length; q += 2){
    let u = .5 + (src[q] - .5) / s, v = .5 + (src[q + 1] - .5) / s;
    u = Math.max(M8, Math.min(1 - M8, u)); v = Math.max(M8, Math.min(1 - M8, v));
    arr[q] = half * .5 + u * .5; arr[q + 1] = v;
  }
}
export function build(r, model){
  const T = T3(); if(!T || !r || !model || r.owner) return null;
  const spotKey = spotOf(r);
  const pr = project(model, spotKey); if(!pr) return null;
  const V = { r, model, spot: spotKey, bone: pr.bone, sig: pr.sig, hits: pr.hits, rays: pr.rays, pr, k: 0, s: -1, t: 0, fitT: .5, objs: [], lite: lite() };
  try{
    const tx = texFor(r);
    const geo = (arr, half) => { const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(arr, 3)); const u = new Float32Array(pr.uv.length); uvHalf(u, pr.uv, half, 1); g.setAttribute("uv", new T.BufferAttribute(u, 2)); g.setIndex(new T.BufferAttribute(pr.index.slice(), 1)); g.computeBoundingSphere(); return g; };
    const mo = { transparent: true, depthWrite: false, opacity: INK_OP, color: inkOf(T, r.color), side: T.FrontSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 };
    if(tx) mo.map = tx;
    const ink = new T.Mesh(geo(pr.pos, 0), new T.MeshBasicMaterial(mo)); ink.name = "mbInk"; ink.renderOrder = 3; ink.frustumCulled = false;
    const go = { transparent: true, depthWrite: false, opacity: 0, color: r.color, side: T.FrontSide, blending: T.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 };
    if(tx) go.map = tx;
    const glow = new T.Mesh(geo(pr.pos2, 1), new T.MeshBasicMaterial(go)); glow.name = "mbGlow"; glow.renderOrder = 4; glow.frustumCulled = false; glow.visible = false;
    pr.bone.add(ink); pr.bone.add(glow); V.ink = ink; V.glow = glow; V.objs.push(ink, glow);
    V.uvSrc = pr.uv; V.inkC = inkOf(T, r.color); V.onC = new T.Color(r.color); V.tmpC = new T.Color();
    S.stats.builds++;
  }catch(e){ console.warn("mark body", e); dispose(V); return null; }
  return V;
}
export function dispose(V){
  if(!V) return;
  for(const o of V.objs){ try{ o.parent && o.parent.remove(o); o.geometry && o.geometry.dispose(); o.material && o.material.dispose(); }catch(e){} }
  V.objs.length = 0; V.ink = V.glow = null;
}
// gear or a g3d mesh body arriving later changes the bone: re-project in place (same buffers)
export function refit(V){
  const T = T3(); if(!T || !V || !V.ink) return false;
  const spot = SPOTS[V.spot] || SPOTS.torso, bone = boneOf(V.model, spot.bone) || V.bone;
  const s = sigOf(surfaces(bone, V.model, T, spot).all); if(s === V.sig && bone === V.bone) return false;
  const pr = project(V.model, V.spot); if(!pr) return false;
  V.sig = pr.sig; V.hits = pr.hits; V.pr = pr;
  for(const [m, arr] of [[V.ink, pr.pos], [V.glow, pr.pos2]]){ const a = m.geometry.attributes.position; a.array.set(arr); a.needsUpdate = true; m.geometry.computeBoundingSphere(); if(m.parent !== pr.bone) pr.bone.add(m); }
  V.bone = pr.bone; S.stats.refits++;
  return true;
}
/* k: 0 asleep .. 1 awake. phase: "idle" | "in" | "on" | "out" (drives the spread: in grows, out only fades) */
export function step(V, dt, k, phase){
  if(!V || !V.ink) return;
  V.t += dt; if(V.t > 1e4) V.t -= 1e4;
  V.fitT -= dt; if(V.fitT <= 0){ V.fitT = .5; try{ refit(V); }catch(e){} }
  V.k = Math.max(0, Math.min(1, k));
  const e = V.k * V.k * (3 - 2 * V.k);
  const pulse = .78 + .22 * Math.sin(V.t * 3.4);
  const im = V.ink.material, gm = V.glow.material;
  V.tmpC.copy(V.inkC).lerp(V.onC, e); im.color.copy(V.tmpC);
  im.opacity = INK_OP + (ON_OP - INK_OP) * e;
  // the glow spreads from the centre while waking, stays full size while awake and fading
  const s = phase === "in" ? .2 + .8 * Math.min(1, V.k * 1.15) : 1;
  const sq = Math.round(s * 40) / 40;
  if(sq !== V.s){ V.s = sq; const a = V.glow.geometry.attributes.uv; uvHalf(a.array, V.uvSrc, 1, Math.max(.05, sq)); a.needsUpdate = true; }
  const gk = (V.lite ? .55 : .8) * e * (phase === "on" ? pulse : 1);
  gm.opacity = gk; V.glow.visible = gk > .01;
}

/* ---------- local player ---------- */
function shownLocal(M){
  const S0 = M.api.S, prof = S0.prof || (SL() && SL().profile), pl = S0.player;
  if(!pl || !pl.model || pl.dead) return null;
  let id = null, phase = "idle", k = 0;
  if(S0.phase !== "idle" && S0.activeId){ id = S0.activeId; phase = S0.phase; }
  else { try{ id = M.equipped ? M.equipped(prof) : null; }catch(e){ id = null; } }
  const r = id && byId(M, id); if(!r || r.owner) return null;
  const C = M.CFG || {}, t = now(), inMs = r.animInMs || C.animInMs || 650, outMs = r.animOutMs || C.animOutMs || 550;
  if(phase === "in") k = Math.min(1, (t - S0.phaseT) / inMs);
  else if(phase === "on") k = 1;
  else if(phase === "out") k = Math.max(0, 1 - (t - S0.phaseT) / outMs);
  return { r, model: pl.model, phase, k };
}
function tickLocal(M, dt){
  const want = shownLocal(M), L = S.local;
  if(!want){ if(L){ dispose(L.V); S.local = null; } return; }
  if(L && (L.id !== want.r.id || L.model !== want.model || !L.V || !L.V.ink)){ dispose(L.V); S.local = null; }
  if(!S.local){ const V = build(want.r, want.model); if(!V) return; S.local = { V, id: want.r.id, model: want.model }; }
  step(S.local.V, dt, want.k, want.phase);
}
// marks.js's own flat activation decal is replaced by the body mark (its aura ring + halo stay)
function hideFlat(M){
  const S0 = M.api.S;
  try{ if(S0.vis && !S0.vis.kg && S0.vis.decal) S0.vis.decal.visible = false; }catch(e){}
  try{ for(const R of S0.remote.values()) if(R && R.V && !R.V.kg && R.V.decal) R.V.decal.visible = false; }catch(e){}
}

/* ---------- multiplayer ---------- */
// what this client says about itself, on top of marks.js's "mk:<code>a" / "mk:0"
function wantSend(M){
  const S0 = M.api.S, prof = S0.prof;
  if(S0.phase !== "idle" || !prof || !S0.player) return null;    // marks.js speaks while waking / awake / fading
  let id = null; try{ id = M.equipped(prof); }catch(e){}
  const r = id && byId(M, id); if(!r || r.owner) return null;   // the owner seal stays private while asleep
  return String(r.code);
}
function emit(code){ const b = bus(); if(!b || !b.emit) return; b.emit("ckev", { k: "ck", id: "mk:" + code }); S.sent = code; S.sentT = now(); S.stats.sends++; }
function tickSend(M){
  const S0 = M.api.S, code = wantSend(M), t = now();
  const ml = S0.mpLast;
  if(code){
    const refresh = ((M.CFG && M.CFG.remote && M.CFG.remote.refreshMs) || 10000);
    if(S.sent !== code || ml !== S.mkLast || t - S.sentT > refresh) emit(code);
  } else if(S.sent && S.sent !== "0" && S0.phase === "idle"){ emit("0"); }     // unequipped: clear it for everyone
  else if(S0.phase !== "idle") S.sent = "";     // marks.js has the floor; speak again once it goes quiet
  S.mkLast = ml;
}
// stay the outermost listener: see every "mk:" event, then hand it to marks.js (aura) and the game
function wrapRemote(M){
  try{
    const g = SL() && SL().game, ck = g && g.ck, S0 = M.api.S;
    if(!ck || typeof ck.remoteEv !== "function") return;
    if(ck.remoteEv.__mkb) return;
    if(!(S0.mpWrapped === ck && ck.remoteEv.__mk)) return;       // wait for marks.js to wrap first
    const inner = ck.remoteEv;
    const f = function(rp, e){
      try{ if(e && typeof e.id === "string" && /^mk:[0-9][a]?$/.test(e.id)) onRemote(rp, e.id.slice(3)); }catch(err){}
      return inner.call(ck, rp, e);
    };
    f.__mk = 1; f.__mkb = 1; ck.remoteEv = f; S.ck = ck;
  }catch(e){}
}
export function onRemote(rp, code){
  const M = marks(); if(!M || !rp) return;
  const n = parseInt(code, 10), active = /a$/.test(code), r = byCode(M, n), t = now();
  let R = S.remote.get(rp);
  if(!r || r.owner){ if(R){ R.gone = t; R.active = false; } return; }   // off, or the owner seal (marks.js shows it while awake)
  if(R && R.id !== r.id){ dispose(R.V); S.remote.delete(rp); R = null; }
  if(!R){ if(S.remote.size >= ((M.CFG && M.CFG.remote && M.CFG.remote.max) || 12)) return; R = { id: r.id, r, active: false, k: 0, phase: "idle", t, gone: 0, V: null }; S.remote.set(rp, R); }
  R.t = t; R.gone = 0;
  if(active && !R.active){ R.phase = R.k >= 1 ? "on" : "in"; }
  if(!active && R.active){ R.phase = "out"; }
  R.active = active;
}
function tickRemote(M, dt){
  const C = M.CFG || {}, life = (C.remote && C.remote.lifeMs) || 26000, t = now();
  for(const [rp, R] of S.remote){
    const md = rp.model, dead = !md || !md.root || !md.root.parent || t - R.t > life || (R.gone && t - R.gone > ((C.animOutMs || 550) + 1200));
    if(dead){ dispose(R.V); S.remote.delete(rp); continue; }
    const inMs = R.r.animInMs || C.animInMs || 650, outMs = R.r.animOutMs || C.animOutMs || 550;
    const tgt = R.active && !R.gone ? 1 : 0;
    if(R.k < tgt){ R.k = Math.min(1, R.k + dt * 1000 / inMs); R.phase = R.k >= 1 ? "on" : "in"; }
    else if(R.k > tgt){ R.k = Math.max(0, R.k - dt * 1000 / outMs); R.phase = R.k <= 0 ? "idle" : "out"; }
    if(R.V && R.V.model !== md){ dispose(R.V); R.V = null; }
    if(!R.V){ R.V = build(R.r, md); if(!R.V) continue; }
    step(R.V, dt, R.k, R.phase);
    if(R.gone && R.V){ const f = Math.max(0, 1 - (t - R.gone) / (C.animOutMs || 550)); R.V.ink.material.opacity *= f; if(f <= 0) R.V.ink.visible = false; }
    else if(R.V) R.V.ink.visible = true;
  }
}
function clearAll(){ if(S.local){ dispose(S.local.V); S.local = null; } for(const R of S.remote.values()) dispose(R.V); S.remote.clear(); }

/* ---------- up74: the character card preview (game.js exposes it as window.__SL2chPrev) ---------- */
// the 3D character on the menu / pause character card shows the equipped mark too (asleep ink, same spot)
function prevWant(M){
  const P = W.__SL2chPrev, m = P && P.m;
  if(!m || !m.root || !m.parts || (P.cv && P.cv.isConnected === false) || bleach()) return null;
  let id = null; try{ const prof = SL() && SL().profile; id = prof && M.equipped ? M.equipped(prof) : null; }catch(e){ id = null; }
  const r = id && byId(M, id); return r && !r.owner ? { r, model: m } : null;
}
function tickPreview(M, dt){
  let want = null; try{ want = prevWant(M); }catch(e){ want = null; }
  const L = S.prev;
  if(!want){ if(L){ dispose(L.V); S.prev = null; } return; }
  if(L && (L.id !== want.r.id || L.model !== want.model || !L.V || !L.V.ink)){ dispose(L.V); S.prev = null; }
  if(!S.prev){ const V = build(want.r, want.model); if(!V) return; S.prev = { V, id: want.r.id, model: want.model }; }
  step(S.prev.V, dt, 0, "idle");
}

/* ---------- per frame ---------- */
export function tick(t){
  const dt = Math.min(.05, (t - S.lastT) / 1000 || .016); S.lastT = t;
  const M = marks(), s = SL();
  if(M) tickPreview(M, dt);
  if(!M || !s || !s.playing || !s.game || !s.game.scene || bleach() || s.realmOpen){ clearAll(); return; }
  hideFlat(M);
  tickLocal(M, dt);
  wrapRemote(M); tickSend(M); tickRemote(M, dt);
}
function loop(t){ try{ tick(t); }catch(e){ if(!S.err){ S.err = 1; console.warn("marks body", e); } } if(W.requestAnimationFrame) requestAnimationFrame(loop); }

/* ---------- Mark Catalog: a small body diagram with the spot lit on each owned mark ---------- */
// figure drawn in a 40x72 cell, front (face line) or back; spot positions in that cell
// as you see your character from the front: armL (the rig's -x side) on the left of the front figure
const DOT = { torso: [20, 27, 0], back: [20, 28, 1], armL: [9, 29, 0], armR: [31.5, 37, 0], head: [16, 10, 0], shoulderL: [10, 21, 0], shoulderR: [30, 21, 0], neck: [20, 18, 1], face: [16.5, 13, 0] };
function figure(g, x0, back){
  g.save(); g.translate(x0, 0); g.fillStyle = back ? "#2b2a36" : "#34333f"; g.strokeStyle = "rgba(255,255,255,.18)"; g.lineWidth = 1;
  g.beginPath(); g.arc(20, 10, 7, 0, Math.PI * 2); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(11, 19); g.lineTo(29, 19); g.lineTo(27, 44); g.lineTo(13, 44); g.closePath(); g.fill(); g.stroke();
  for(const [a, b] of [[[11, 20], [6, 42]], [[29, 20], [34, 42]], [[15, 44], [14, 68]], [[25, 44], [26, 68]]]){ g.lineCap = "round"; g.lineWidth = 5; g.strokeStyle = back ? "#2b2a36" : "#34333f"; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
  if(!back){ g.strokeStyle = "rgba(255,255,255,.25)"; g.lineWidth = 1; g.beginPath(); g.moveTo(17, 11); g.lineTo(23, 11); g.stroke(); }
  g.restore();
}
// draws the diagram into a 2D context (size 80x72 at scale 1): front figure left, back figure right, the spot lit
export function paintDiagram(g, part, css){
  const d = DOT[part] || DOT.torso;
  g.clearRect && g.clearRect(0, 0, 80, 72);
  figure(g, 0, false); figure(g, 40, true);
  const x = d[0] + (d[2] ? 40 : 0), y = d[1];
  g.save(); g.fillStyle = css || "#fff"; g.shadowColor = css || "#fff"; g.shadowBlur = 8;
  g.beginPath(); g.arc(x, y, 4.2, 0, Math.PI * 2); g.fill();
  g.strokeStyle = css || "#fff"; g.lineWidth = 1.2; g.beginPath(); g.arc(x, y, 7, 0, Math.PI * 2); g.stroke(); g.restore();
  return { x, y, back: !!d[2] };
}
const PART_TEXT = { armL: "Left upper arm", armR: "Right forearm", torso: "Chest", back: "Across the back", head: "Forehead, at the corner of the brow" };
export function partLabel(part){ return (SPOTS[part] && SPOTS[part].label) || PART_TEXT[part] || part; }
function diagramEl(r, big){
  const px = big ? 2 : 1.5, cv = document.createElement("canvas");
  cv.width = Math.round(80 * px * 2); cv.height = Math.round(72 * px * 2);
  cv.className = "mbSil"; cv.setAttribute && cv.setAttribute("aria-hidden", "true");
  cv.setAttribute && cv.setAttribute("data-mbspot", spotOf(r));
  if(cv.style){ cv.style.width = Math.round(80 * px) + "px"; cv.style.height = Math.round(72 * px) + "px"; }
  try{ const g = cv.getContext && cv.getContext("2d"); if(g && g.arc){ g.scale && g.scale(px * 2, px * 2); paintDiagram(g, spotOf(r), r.css); } }catch(e){}
  return cv;
}
function cssOnce(){
  if(!W.document || !document.head || (document.getElementById && document.getElementById("mbCss"))) return;
  const st = document.createElement("style"); st.id = "mbCss";
  st.textContent = ".mbSil{display:block;margin:.15rem auto 0;opacity:.95}.mcPan header .mbSil{margin:.3rem 0 0}";
  document.head.appendChild(st);
}
// adds the diagram to every owned mark card and the open detail panel under root (idempotent)
export function decorateCatalog(root){
  const M = marks(); if(!M || !root || !root.querySelectorAll && !root.all) return 0;
  const els = root.querySelectorAll ? [...root.querySelectorAll(".mcLoc")] : root.all().filter(e => String(e.className).split(" ").includes("mcLoc"));
  let n = 0;
  for(const loc of els){
    let host = loc.parentNode, id = null;
    for(let p = loc; p; p = p.parentNode){ const k = p.getAttribute ? p.getAttribute("data-mark") : p["data-mark"]; if(k){ id = k; host = p; break; } }
    const r = id && byId(M, id); if(!r) continue;
    const prev = loc.nextSibling;
    if(prev && String(prev.className || "").split(" ").includes("mbSil")) continue;
    cssOnce();
    const big = !!(host && String(host.className || "").split(" ").includes("mcPan"));
    const el = diagramEl(r, big);
    loc.parentNode.insertBefore(el, prev || null); n++;
  }
  return n;
}
function watchCatalog(){
  if(!W.document || !document.body) return;
  const run = () => { try{ const ws = document.querySelectorAll ? document.querySelectorAll(".mcWrap") : []; for(const w of ws) decorateCatalog(w); }catch(e){} };
  if(W.MutationObserver){ try{ let q = 0; new MutationObserver(() => { if(q) return; q = 1; Promise.resolve().then(() => { q = 0; run(); }); }).observe(document.body, { childList: true, subtree: true }); return; }catch(e){} }
  setInterval(run, 800);
}

/* ---------- boot ---------- */
export function boot(){
  if(S.booted) return; S.booted = true;
  const wait = () => {
    const M = marks();
    if(!M){ S.timer = setTimeout(wait, 1000); return; }
    S.M = M;
    try{ W.SL && (W.SL.marksBody = api); }catch(e){}
    try{ watchCatalog(); }catch(e){}
    if(!S.raf && W.requestAnimationFrame){ S.raf = true; requestAnimationFrame(loop); }
  };
  wait();
}
export const api = { VER, SPOTS, spotOf, partLabel, decorateCatalog, S };
export const __test = { S, kit, tickPreview, project, build, step, refit, dispose, onRemote, tickSend, wrapRemote, tick, shownLocal, surfaces, boneOf, uvHalf, paintDiagram, paintAtlas, texFor, setM(M){ S.M = M; }, reset(){ clearAll(); if(S.prev){ dispose(S.prev.V); S.prev = null; } S.sent = ""; S.sentT = 0; S.mkLast = null; S.tex = {}; } };
if(typeof window !== "undefined" && !W.__mbNoBoot) boot();
