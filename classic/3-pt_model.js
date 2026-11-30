// pt_model.js - up105: procedural models for Living Weapon partners, built from the game's own three.js classes.
//   weapon(T3, P, opts)   the partner's weapon form (blade / pole / scythe / pair), pointing down -Y from the grip
//                         (like the game's hand weapons), so it hangs from the hand bone and swings with the arm
//   dress(T3, model, P)   the partner's own pieces on top of the game's character rig (buildCharacter): scarf, sash,
//                         pauldron, hood, glasses, lantern, glowing forearm seams (the mark of a living weapon), a
//                         floating sigil of the weapon behind the shoulders and glowing eyes
// No textures, no files: boxes, cylinders, cones and tori with the partner's colours. Shared by pt.js and the previews.
const hex = c => typeof c === "number" ? c : parseInt(String(c || "#888888").replace("#", ""), 16);

/* ------------------------------------------------------------------ weapon forms (readability pass)
   Real sizes (the character is ~2.1 tall): katana ~1.4, cleaver ~1.75, pike ~2.4, scythe ~2.0 with a ~0.8 blade,
   staff ~2.1, twin blades ~0.8 each. Blades are extruded silhouettes (Shape + ExtrudeGeometry, bevelled so the edge
   catches light), with a glowing edge seam in the partner colour, a soft additive aura shell and an eye: the mark of a
   living weapon (it blinks and looks around, and the aura breathes, in animate()). Only classes the game's three.js
   namespace (ctx.T3) has: Group, Mesh, Box/Cylinder/Cone/Sphere/Torus/Octahedron geometry, Shape, ExtrudeGeometry,
   MeshToonMaterial, MeshBasicMaterial, Quaternion, Vector3, Euler.
   Axis: the right hand at the origin, the business end along -Y; pole weapons run on behind the hand along +Y.
   userData.hold = { rx, ry, rz, y, z }: how the weapon sits in the forearm; userData.grip2 = where the left hand goes
   (two-handed: cleaver, pike, scythe, staff). */
const PI = Math.PI;
function shape(T3, pts){ const S = new T3.Shape(); S.moveTo(pts[0][0], pts[0][1]); for(let i = 1; i < pts.length; i++) S.lineTo(pts[i][0], pts[i][1]); S.closePath(); return S; }
function slab(T3, pts, t, m, par, bev = .35){
  const geo = new T3.ExtrudeGeometry(shape(T3, pts), { depth: t, bevelEnabled: bev > 0, bevelThickness: t * bev, bevelSize: t * bev * .9, bevelSegments: 1, curveSegments: 3, steps: 1 });
  geo.translate(0, 0, -t / 2); const o = new T3.Mesh(geo, m); par && par.add(o); return o;
}
// a flat glowing strip along a polyline (both faces of a blade of thickness t): w wide, offset toward +n by off
function seam(T3, path, w, t, m, par){
  const L = [], R = [];
  for(let i = 0; i < path.length; i++){
    const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
    L.push([path[i][0] + nx * w / 2, path[i][1] + ny * w / 2]); R.push([path[i][0] - nx * w / 2, path[i][1] - ny * w / 2]);
  }
  const pts = L.concat(R.reverse()), g = new T3.Group(); par && par.add(g);
  for(const sd of [-1, 1]){ const o = slab(T3, pts, .004, m, g, 0); o.position.z = sd * (t * .5 + t * .36 + .003); }
  return g;
}
// the living eye: an almond of light with an iris and a slit pupil, on both faces at (x, y), facing +-Z
function eye(T3, par, m, x, y, z, r){
  const g = new T3.Group(); g.position.set(x, y, 0); par.add(g); g.name = "ptEye";
  for(const sd of [-1, 1]){
    const f = new T3.Group(); f.position.z = sd * z; f.rotation.y = sd < 0 ? PI : 0; g.add(f);
    const lid = new T3.Mesh(new T3.SphereGeometry(r, 10, 6), m.dark); lid.scale.set(1.35, .7, .25); f.add(lid);
    const w = new T3.Mesh(new T3.SphereGeometry(r * .9, 10, 6), m.white); w.scale.set(1.25, .58, .3); w.position.z = r * .05; f.add(w);
    const ir = new T3.Mesh(new T3.SphereGeometry(r * .42, 8, 6), m.iris); ir.scale.set(1, 1, .45); ir.position.z = r * .2; f.add(ir); ir.name = "ptIris";
    const pu = new T3.Mesh(new T3.BoxGeometry(r * .12, r * .6, r * .05), m.dark); pu.position.z = r * .36; ir.add(pu);
  }
  return g;
}
function mats(T3, P){
  const W = P.weapon, M = (c, o = {}) => T3.MeshToonMaterial ? new T3.MeshToonMaterial({ color: hex(c), ...o }) : new T3.MeshBasicMaterial({ color: hex(c), ...o });
  const G = (c, op = .9) => { const m = new T3.MeshBasicMaterial({ color: hex(c), transparent: true, opacity: op, depthWrite: false }); m.blending = T3.AdditiveBlending; m.userData.op = op; return m; };
  const aura = G(P.col, .16); aura.userData.pulse = 1;
  return { blade: M(W.blade), edge: G(W.edge, .95), grip: M(W.grip), wrap: M(W.wrapc || W.guard), guard: M(W.guard), glow: G(P.glow, .9), col: M(P.col),
    aura, dark: new T3.MeshBasicMaterial({ color: 0x0b0b12 }), white: G(P.glow, 1), iris: new T3.MeshBasicMaterial({ color: hex(P.col) }) };
}
function box(T3, w, h, d, m, x = 0, y = 0, z = 0, par){ const o = new T3.Mesh(new T3.BoxGeometry(w, h, d), m); o.position.set(x, y, z); par && par.add(o); return o; }
function cyl(T3, r1, r2, h, m, x = 0, y = 0, z = 0, par, seg = 10){ const o = new T3.Mesh(new T3.CylinderGeometry(r1, r2, h, seg), m); o.position.set(x, y, z); par && par.add(o); return o; }
function cone(T3, r, h, m, x = 0, y = 0, z = 0, par, seg = 8){ const o = new T3.Mesh(new T3.ConeGeometry(r, h, seg), m); o.position.set(x, y, z); par && par.add(o); return o; }
function ring(T3, R, r, m, x, y, z, par, seg = 14, arc = PI * 2){ const o = new T3.Mesh(new T3.TorusGeometry(R, r, 5, seg, arc), m); o.position.set(x, y, z); par && par.add(o); return o; }
// a wrapped grip from y0 down to y1 (y0 > y1): core + crossing diamond wraps
function grip(T3, g, m, y0, y1, r, n){
  cyl(T3, r, r, y0 - y1, m.grip, 0, (y0 + y1) / 2, 0, g, 8);
  for(let i = 0; i < n; i++){ const y = y0 - (i + .5) * (y0 - y1) / n; for(const s of [-1, 1]){ const b = box(T3, r * 2.3, r * .5, r * 2.3, m.wrap, 0, y, 0, g); b.rotation.set(0, PI / 4, s * .5); } }
}
// a pole from y0 to y1 with collars every so often
function pole(T3, g, m, y0, y1, r, bands){
  cyl(T3, r, r * 1.05, y0 - y1, m.grip, 0, (y0 + y1) / 2, 0, g, 10);
  for(const y of bands) cyl(T3, r * 1.45, r * 1.45, .035, m.guard, 0, y, 0, g, 10);
}
// a curved single-edged blade outline: from the guard (y = y0) down len, width w0 -> w1, curving toward the spine (-x)
function curvedBlade(y0, len, w0, w1, curve, tip, n = 10){
  const E = [], Sp = [];
  for(let i = 0; i <= n; i++){ const k = i / n, y = y0 - len * k, cx = -curve * k * k, w = w0 + (w1 - w0) * k; E.push([cx + w * .5, y]); Sp.push([cx - w * .5, y]); }
  const cx = -curve, yt = y0 - len - tip;
  return { pts: E.concat([[cx - w1 * .2, yt]], Sp.reverse()), edge: E.map(([x, y]) => [x - .006, y]) };
}
export function weapon(T3, P, opts = {}){
  const W = P.weapon, m = mats(T3, P), g = new T3.Group(), s = opts.scale || 1; g.name = "pt:" + W.id; g.userData.ptWeapon = P.id;
  const ud = g.userData; ud.pulse = [m.aura, m.edge, m.glow]; ud.eyes = []; ud.hold = { rx: -1.25, ry: 0, rz: 0, y: -.29, z: .02 }; ud.spin = 0; ud.stance = { sx: -.35, sz: -.1, ex: -.55 }; // spin 0: the flat of the katana faces out, so it reads from the front
  const addEye = (par, x, y, z, r) => ud.eyes.push(eye(T3, par, m, x, y, z, r));
  if(W.model === "katana"){            // Hibari Edge: ember katana, flame-petal guard, ember eye in the guard
    grip(T3, g, m, .2, -.1, .024, 6); cyl(T3, .03, .022, .05, m.guard, 0, .225, 0, g, 8);                  // pommel cap
    const gd = new T3.Group(); gd.position.y = -.125; g.add(gd); cyl(T3, .075, .075, .022, m.guard, 0, 0, 0, gd, 14); gd.children[0].rotation.x = PI / 2;
    for(let i = 0; i < 4; i++){ const p = new T3.Mesh(new T3.OctahedronGeometry(.035), m.edge); const a = i * PI / 2 + PI / 4; p.position.set(Math.cos(a) * .08, Math.sin(a) * .08, 0); p.scale.set(.7, 1.3, .4); p.rotation.z = a - PI / 2; gd.add(p); }
    addEye(gd, 0, 0, .014, .028);
    cyl(T3, .03, .03, .04, m.guard, 0, -.155, 0, g, 8);                                                          // collar
    const B = curvedBlade(-.17, 1.02, .085, .066, .09, .11), t = .018; slab(T3, B.pts, t, m.blade, g);
    seam(T3, B.edge, .012, t, m.edge, g);
    const au = slab(T3, B.pts, t, m.aura, g, 0); au.scale.set(1.25, 1.02, 3.5); au.position.y = .01;
    ud.tip = [0, -1.27, 0];
  } else if(W.model === "great"){      // Bulwark Cleaver: slab blade with a notched spine, stone-capped guard, amber eye
    ud.hold = { rx: -1.48, ry: 0, rz: .62, y: -.29, z: .02 }; ud.spin = PI / 2; ud.grip2 = [0, .19, 0]; ud.seg = [.02, .3]; ud.stance = { sx: -.65, sz: -.8, sy: -.45, ex: -.71 };
    grip(T3, g, m, .32, -.1, .03, 8); box(T3, .09, .07, .07, m.guard, 0, .36, 0, g);
    const gd = new T3.Group(); gd.position.y = -.14; g.add(gd);
    box(T3, .5, .07, .1, m.guard, 0, 0, 0, gd); for(const x of [-.27, .27]) box(T3, .09, .12, .12, m.col, x, 0, 0, gd);
    addEye(gd, 0, -.005, .052, .034);
    const L = 1.3, y0 = -.18, w = .28, pts = [[w / 2, y0], [w / 2, y0 - L + .14], [w * .1, y0 - L], [-w / 2, y0 - L + .05]];
    for(let i = 5; i >= 0; i--){ const y = y0 - .18 - i * .17; pts.push([-w / 2, y - .05], [-w / 2 + .045, y - .025], [-w / 2 + .045, y + .025], [-w / 2, y + .05]); }
    pts.push([-w / 2, y0]); const t = .045; slab(T3, pts, t, m.blade, g, .25);
    seam(T3, [[w / 2 - .012, y0 - .02], [w / 2 - .012, y0 - L + .15], [w * .1, y0 - L + .02]], .016, t, m.edge, g);
    seam(T3, [[0, y0 - .1], [0, y0 - L + .25]], .022, t, m.glow, g);                                          // fuller
    for(let i = 0; i < 3; i++){ const d = new T3.Mesh(new T3.OctahedronGeometry(.03), m.edge); d.position.set(0, y0 - .3 - i * .3, 0); d.scale.set(1, 1.4, 1.4); g.add(d); }
    const au = slab(T3, pts, t, m.aura, g, 0); au.scale.set(1.12, 1.02, 2.4);
    ud.tip = [0, y0 - L, 0];
  } else if(W.model === "spear"){      // Tidecaller Pike: leaf head, two wave fins, tide-ring collar with an eye, tassels
    ud.hold = { rx: -.73, ry: 0, rz: .25, y: -.29, z: .02 }; ud.spin = PI / 2; ud.grip2 = [0, -.42, 0]; ud.seg = [-.12, -.8]; ud.stance = { sx: -.55, sz: -.8, sy: -.7, ex: -.99 };
    pole(T3, g, m, .7, -1.2, .03, [.68, .2, -.3, -.8]);
    for(let i = 0; i < 8; i++){ const b = cyl(T3, .034, .034, .02, m.wrap, 0, -.35 - i * .055, 0, g, 8); b.rotation.z = .35; }  // spiral wrap at the forward hand
    cone(T3, .045, .1, m.guard, 0, .76, 0, g, 8);                                                                  // butt
    const hd = new T3.Group(); hd.position.y = -1.22; g.add(hd);
    cyl(T3, .05, .04, .1, m.guard, 0, 0, 0, hd, 10); ring(T3, .07, .014, m.edge, 0, -.02, 0, hd, 16).rotation.x = PI / 2;
    addEye(hd, 0, 0, .045, .026);
    const leaf = [[0, -.05], [.07, -.14], [.065, -.3], [0, -.52], [-.065, -.3], [-.07, -.14]], t = .022;
    slab(T3, leaf, t, m.blade, hd); seam(T3, [[0, -.1], [0, -.45]], .014, t, m.edge, hd);
    for(const sd of [-1, 1]){ const fin = [[0, -.04], [.08 * sd, -.02], [.17 * sd, .06], [.15 * sd, -.04], [.06 * sd, -.1]]; const f = slab(T3, sd < 0 ? fin.slice().reverse() : fin, .016, m.guard, hd); f.position.y = -.02; }
    for(const x of [-.03, 0, .03]) { const ta = box(T3, .012, .16, .012, m.glow, x, .04, 0, hd); ta.position.y = -.0; ta.rotation.z = x * 4; ta.position.set(x, .1, .02); }
    const au = slab(T3, leaf, t, m.aura, hd, 0); au.scale.set(1.35, 1.08, 3);
    ud.tip = [0, -1.74, 0];
  } else if(W.model === "scythe"){     // Gloamwake: dusk scythe, crescent blade with a violet seam, moon cap with an eye
    ud.hold = { rx: -.73, ry: 0, rz: .25, y: -.29, z: .02 }; ud.grip2 = [0, -.42, 0]; ud.seg = [-.12, -.8]; ud.stance = { sx: -.55, sz: -.8, sy: -.7, ex: -.99 };
    pole(T3, g, m, .55, -1.12, .028, [.53, .1, -.3, -.8, -1.05]);
    for(const [a, c] of [[.08, -.12], [-.45, -.65]]) for(let i = 0; i < 5; i++){ const b = cyl(T3, .033, .033, .022, m.wrap, 0, a - (i + .5) * (a - c) / 5, 0, g, 8); b.rotation.z = (i % 2 ? 1 : -1) * .3; }
    cone(T3, .04, .12, m.guard, 0, .62, 0, g, 8);
    const hd = new T3.Group(); hd.position.y = -1.16; g.add(hd);
    cyl(T3, .05, .04, .12, m.guard, 0, 0, 0, hd, 10); const mo = ring(T3, .06, .016, m.guard, 0, -.08, 0, hd, 14, PI * 1.5); mo.rotation.z = PI * .25;
    addEye(hd, 0, -.08, .03, .024);
    cone(T3, .025, .16, m.guard, -.1, -.03, 0, hd, 6).rotation.z = PI / 2;                                         // back spike
    // crescent: leaves the head at +X, sweeps out ~0.8 and curls back toward the wielder (+Y), edge on the inner side
    const outer = [], inner = [], N = 12;
    for(let i = 0; i <= N; i++){ const k = i / N, a = -.15 + k * 1.35; outer.push([.04 + .78 * Math.sin(a * .95) * (1 - .1 * k), -.06 - .3 * Math.cos(a) + .3 + k * .16]);
      const wd = .17 * Math.pow(1 - k, .9) + .006; inner.push([outer[i][0] - wd * .25, outer[i][1] + wd]); }
    const pts = outer.concat(inner.slice().reverse()), t = .02; const bl = slab(T3, pts, t, m.blade, hd); bl.rotation.x = 0;
    seam(T3, inner.slice(1, N).map(([x, y]) => [x + .004, y - .012]), .012, t, m.edge, hd);
    const au = slab(T3, pts, t, m.aura, hd, 0); au.scale.set(1.1, 1.12, 3);
    ud.tip = [.82, -1.0, 0];
  } else if(W.model === "dual"){       // Galewisp Pair: leaf-curved short blades, wind-curl guards, a small eye on each pommel
    const one = (gg) => {
      grip(T3, gg, m, .13, -.07, .02, 4); ring(T3, .028, .009, m.guard, 0, .16, 0, gg, 10);
      const gc = ring(T3, .06, .012, m.guard, 0, -.1, 0, gg, 12, PI * 1.4); gc.rotation.set(0, 0, PI * .3);
      addEye(gg, 0, -.1, .016, .02);
      const B = curvedBlade(-.12, .62, .058, .085, -.06, .12, 8), t = .016; slab(T3, B.pts, t, m.blade, gg);
      seam(T3, B.edge, .011, t, m.edge, gg); const au = slab(T3, B.pts, t, m.aura, gg, 0); au.scale.set(1.3, 1.03, 3.4);
      gg.userData.pulse = ud.pulse; gg.userData.eyes = ud.eyes; gg.userData.hold = { rx: -.75, ry: 0, rz: .55, y: -.29, z: .02 }; gg.userData.stance = { sx: -.5, sz: .08, ex: -.85 }; gg.userData.spin = PI / 2; gg.userData.ptWeapon = P.id; return gg; };
    one(g); const g2 = one(new T3.Group()); g2.name = "pt:" + W.id + ":off"; g2.userData.arm = "L"; ud.off = g2; ud.tip = [0, -.8, 0];
    ud.spin = PI / 2; ud.stance = g.userData.stance;
    { const inner = new T3.Group(); inner.name = "ptSpin"; for(const c of g2.children.slice()) inner.add(c); inner.rotation.y = -PI / 2; g2.add(inner); }
  } else if(W.model === "staff"){      // Vigil Lantern Staff: lantern cage with a living flame-eye core, ringed halo, charms
    ud.hold = { rx: -.73, ry: 0, rz: .25, y: -.29, z: .02 }; ud.grip2 = [0, -.42, 0]; ud.seg = [-.12, -.8]; ud.stance = { sx: -.55, sz: -.8, sy: -.7, ex: -.99 };
    pole(T3, g, m, .62, -1.15, .033, [.6, .25, -.25, -.75, -1.13]);
    for(let i = 0; i < 6; i++){ const b = cyl(T3, .038, .038, .02, m.wrap, 0, -.38 - i * .05, 0, g, 8); b.rotation.z = .3; }
    cyl(T3, .045, .03, .08, m.guard, 0, .67, 0, g, 8);
    const lt = new T3.Group(); lt.position.y = -1.33; g.add(lt);
    cyl(T3, .08, .06, .05, m.guard, 0, .15, 0, lt, 12); cyl(T3, .06, .085, .05, m.guard, 0, -.15, 0, lt, 12); cone(T3, .05, .1, m.guard, 0, -.22, 0, lt, 10).rotation.x = PI;
    for(let i = 0; i < 4; i++){ const a = i * PI / 2 + PI / 4, r = ring(T3, .16, .012, m.guard, 0, 0, 0, lt, 10, PI * .62); r.rotation.set(0, a, PI * .69); r.position.set(Math.cos(a) * -.09, 0, Math.sin(a) * .09); }
    const core = new T3.Mesh(new T3.SphereGeometry(.075, 12, 8), m.white); lt.add(core); ud.orb = core;
    const halo = new T3.Mesh(new T3.SphereGeometry(.14, 12, 8), m.aura); lt.add(halo);
    ring(T3, .2, .008, m.edge, 0, 0, 0, lt, 24).rotation.x = PI / 2;
    addEye(lt, 0, 0, .06, .032);
    for(const sd of [-1, 1]){ const ch = new T3.Group(); ch.position.set(.085 * sd, .13, 0); lt.add(ch); box(T3, .006, .1, .006, m.guard, 0, -.05, 0, ch); const c = new T3.Mesh(new T3.OctahedronGeometry(.022), m.edge); c.position.y = -.11; ch.add(c); }
    ud.tip = [0, -1.55, 0];
  }
  if(ud.spin){ const inner = new T3.Group(); inner.name = "ptSpin"; for(const c of g.children.slice()) inner.add(c); inner.rotation.y = ud.spin; g.add(inner); }
  g.scale.setScalar(s);
  g.traverse(o => { if(o.isMesh){ o.castShadow = !o.material.transparent; o.userData.bake = false; } });
  return g;
}
// triangles in a weapon (tests / budget)
export function tris(root){ let n = 0; root.traverse(o => { if(o.isMesh && o.geometry){ const G = o.geometry; n += (G.index ? G.index.count : G.attributes.position.count) / 3; } }); return n | 0; }
// Where a weapon sits in the forearm bone (the game's arm.el group): in the fist (the hand is ~0.29 down the forearm),
// pointing forward (+Z of a hanging arm) and a little down for blades; pole weapons level, ready for the second hand.
export function holdIn(T3, el, g, side = 1){
  const H = g.userData.hold || { rx: -1.35, ry: 0, rz: 0, y: -.29, z: .02 };
  g.position.set(0, H.y, H.z); g.rotation.set(H.rx, H.ry * side, H.rz * side); el.add(g); return g;
}
// The live parts of a weapon: the aura breathes, the edge flickers, the eye looks around and blinks. t in seconds.
export function animate(g, t){
  const U = g && g.userData; if(!U || !U.pulse) return;
  const b = .78 + .22 * Math.sin(t * 2.4);
  for(const m of U.pulse){ if(m && m.userData) m.opacity = (m.userData.op != null ? m.userData.op : .9) * (m.userData.pulse ? b * 1.3 : .85 + .15 * Math.sin(t * 7.3 + 1)); }
  const look = Math.sin(t * .7) * .6 + Math.sin(t * 1.9) * .25, blink = (t % 4.3) < .12 ? .12 : 1;
  for(const e of U.eyes || []) for(const f of e.children){ const ir = f.children.find(o => o.name === "ptIris"); if(ir) ir.position.x = look * .008; f.scale.y = blink; }
  if(U.orb) U.orb.scale.setScalar(.9 + .12 * Math.sin(t * 3.1));
}
/* Two-handed hold + the living parts, on top of the rig's own animation: wraps model.animate once, and after it runs
   reaches the left hand to the weapon's grip2 (a small two-bone CCD on armL.sh / armL.el, the elbow bending only
   one way), and animates every weapon attached with attach(). Nothing happens for weapons no longer in the model. */
export function attach(T3, model, g){
  if(!model || !g) return g;
  const L = model.__ptW || (model.__ptW = []); if(!L.includes(g)) L.push(g);
  if(typeof model.animate === "function" && !model.animate.__ptW){
    const f = model.animate, w = function(){ const r = f.apply(this, arguments); try { afterAnim(T3, model, arguments[1]); } catch (e) {} return r; };
    w.__ptW = 1; w.__inner = f; model.animate = w;
  }
  return g;
}
let clock0 = 0;
function inModel(o, root){ for(let p = o; p; p = p.parent) if(p === root) return true; return false; }
export function afterAnim(T3, model, H){
  const L = model.__ptW; if(!L || !L.length) return;
  for(let i = L.length - 1; i >= 0; i--) if(!inModel(L[i], model.root)) L.splice(i, 1);
  const t = (typeof performance !== "undefined" ? performance.now() / 1000 : (clock0 += .016));
  const st = String(H && H.state || "idle"), swing = /light|heavy|attack|cast|throw|spin|slam|fin|combo|kick|punch|strike|art|duo/i.test(st);
  for(const g of L){ animate(g, t); if(!g.visible) continue;
    const S = g.userData.stance, sd = g.userData.arm === "L" ? -1 : 1, A = model.parts && (sd < 0 ? model.parts.armL : model.parts.armR);
    if(S && A && A.sh && A.el && !swing){ const k = .85; A.sh.rotation.x += (S.sx - A.sh.rotation.x) * k; A.sh.rotation.z += (S.sz * sd - A.sh.rotation.z) * k; A.sh.rotation.y += ((S.sy || 0) * sd - A.sh.rotation.y) * k; A.el.rotation.x += (S.ex - A.el.rotation.x) * k; }
    if(g.userData.grip2 && model.parts && model.parts.armL) reach(T3, model, g); }
}
const _v = [];
function V(T3, i){ return _v[i] || (_v[i] = new T3.Vector3()); }
export function reach(T3, model, g){
  const A = model.parts.armL; if(!A || !A.sh || !A.el) return false;
  model.root.updateMatrixWorld(true);
  const T = V(T3, 0), sg = g.userData.seg;
  if(sg){ // the left hand takes the nearest point of the grip / pole to the left shoulder
    const a = V(T3, 5).set(0, sg[0], 0), c = V(T3, 6).set(0, sg[1], 0); g.localToWorld(a); g.localToWorld(c); const S = V(T3, 7); A.sh.getWorldPosition(S);
    const ab = V(T3, 8).subVectors(c, a), k = Math.max(0, Math.min(1, V(T3, 9).subVectors(S, a).dot(ab) / Math.max(1e-6, ab.lengthSq()))); T.copy(a).addScaledVector(ab, k);
  } else { T.set(g.userData.grip2[0], g.userData.grip2[1], g.userData.grip2[2]); g.localToWorld(T); }
  const hl = A.hand && A.hand.position ? A.hand.position.y : -.29;
  const Q = new T3.Quaternion(), Qp = new T3.Quaternion(), Qj = new T3.Quaternion();
  for(let it = 0; it < 6; it++){
    for(const j of [A.el, A.sh]){
      const H = V(T3, 1).set(0, hl, 0); A.el.localToWorld(H);
      const J = V(T3, 2); j.getWorldPosition(J);
      const a = V(T3, 3).subVectors(H, J).normalize(), b = V(T3, 4).subVectors(T, J).normalize();
      if(a.lengthSq() < 1e-8 || b.lengthSq() < 1e-8) continue;
      Q.setFromUnitVectors(a, b); j.getWorldQuaternion(Qj); j.parent.getWorldQuaternion(Qp);
      j.quaternion.copy(Qp.invert().multiply(Q.multiply(Qj)));
      if(j === A.el){ const x = j.rotation.x; j.rotation.set(Math.max(-2.6, Math.min(0, x)), 0, 0); }
      j.updateMatrixWorld(true);
    }
  }
  const H = V(T3, 1).set(0, hl, 0); A.el.localToWorld(H); return H.distanceTo(T);
}
// A flat, light (~40 to 120 tris) silhouette of the weapon form: the back emblem and the floating sigil. sc ~ its height.
export function icon(T3, P, mat, sc = .3){
  const g = new T3.Group(), t = .01, mdl = P.weapon.model; g.name = "ptIcon";
  if(mdl === "katana" || mdl === "dual"){ const B = curvedBlade(.25, .75, .12, .1, .12, .15, 5); slab(T3, B.pts, t, mat, g, 0); slab(T3, [[-.13, .24], [.13, .24], [.13, .2], [-.13, .2]], t, mat, g, 0); slab(T3, [[-.035, .5], [.035, .5], [.035, .25], [-.035, .25]], t, mat, g, 0);
    if(mdl === "dual") g.children.forEach(c => c.rotation.z = .25), g.add(g.clone().children[0]) && (g.children[g.children.length - 1].rotation.z = -.25); }
  else if(mdl === "great") slab(T3, [[-.04, .5], [.04, .5], [.04, .3], [.22, .3], [.22, .24], [.13, .24], [.13, -.4], [0, -.5], [-.13, -.42], [-.13, .24], [-.22, .24], [-.22, .3], [-.04, .3]], t, mat, g, 0);
  else if(mdl === "spear") slab(T3, [[-.02, .5], [.02, .5], [.02, -.2], [.12, -.22], [.05, -.28], [0, -.55], [-.05, -.28], [-.12, -.22], [-.02, -.2]], t, mat, g, 0);
  else if(mdl === "scythe"){ slab(T3, [[-.02, .5], [.02, .5], [.02, -.5], [-.02, -.5]], t, mat, g, 0); const o = [], n = 8; for(let i = 0; i <= n; i++){ const a = i / n; o.push([.02 + .5 * Math.sin(a * 1.4), -.42 + .28 * a * a]); } for(let i = n; i >= 0; i--){ const a = i / n; o.push([.02 + .42 * Math.sin(a * 1.4), -.36 + .2 * a * a]); } slab(T3, o, t, mat, g, 0); }
  else { slab(T3, [[-.02, .5], [.02, .5], [.02, -.25], [-.02, -.25]], t, mat, g, 0); const r = new T3.Mesh(new T3.TorusGeometry(.12, .025, 4, 12), mat); r.position.y = -.38; g.add(r); const c = new T3.Mesh(new T3.OctahedronGeometry(.07), mat); c.position.y = -.38; g.add(c); }
  g.scale.setScalar(sc / .5); return g;
}
export function dress(T3, model, P){
  const A = P.acc || {}, parts = model && model.parts || {}, out = [];
  const M = c => new (T3.MeshToonMaterial || T3.MeshBasicMaterial)({ color: hex(c) });
  const G = (c, op = .9) => { const m = new T3.MeshBasicMaterial({ color: hex(c), transparent: true, opacity: op, depthWrite: false }); m.blending = T3.AdditiveBlending; return m; };
  const add = (par, o) => { if(par && o){ o.userData.bake = false; o.userData.ptAcc = 1; par.add(o); out.push(o); } return o; };
  const T = parts.torso, H = parts.head;
  if(T && A.scarf){ const s = new T3.Mesh(new T3.TorusGeometry(.17, .05, 6, 14), M(A.scarf)); s.rotation.x = Math.PI / 2; s.position.set(0, .54, 0); add(T, s);
    const tail = box(T3, .1, .34, .03, M(A.scarf), .1, .38, -.18); tail.rotation.set(.25, 0, -.18); add(T, tail); }
  if(T && A.sash){ const s = box(T3, .07, .62, .29, M(A.sash), 0, .3, 0); s.rotation.z = .72; s.scale.set(1, 1, 1.02); add(T, s); }
  if(parts.armR && parts.armR.sh && A.pauldron){ const pd = box(T3, .2, .09, .22, M(A.pauldron), .02, .05, 0); pd.rotation.z = -.3; add(parts.armR.sh, pd); }
  if(A.bracers) for(const a of [parts.armL, parts.armR]) if(a && a.el) add(a.el, cyl(T3, .075, .075, .16, M(A.bracers), 0, -.2, 0));
  if(H && A.hood){ const hd = new T3.Mesh(new T3.SphereGeometry(.29, 12, 8, 0, Math.PI * 2, 0, Math.PI * .55), M(A.hood)); hd.position.set(0, .12, -.03); hd.scale.set(1, 1.1, 1.06); add(H, hd); }
  if(H && A.glasses){ for(const x of [-.09, .09]) add(H, box(T3, .085, .05, .01, G(A.glasses, .55), x, .1, .245)); add(H, box(T3, .06, .012, .01, M("#222222"), 0, .11, .25)); }
  if(H && A.eye){ for(const x of [-.085, .085]) add(H, box(T3, .05, .016, .008, G(A.eye, .95), x, .1, .262)); }
  // the living-weapon seams: thin glowing lines down both forearms, in the partner colour
  for(const a of [parts.armL, parts.armR]) if(a && a.el){ add(a.el, box(T3, .018, .3, .018, G(P.col, .85), .062, -.2, .04)); add(a.el, box(T3, .018, .22, .018, G(P.glow, .7), -.062, -.22, .04)); }
  if(T && A.lantern){ const ln = new T3.Group(); ln.position.set(-.27, .02, .05); add(T, ln); cyl(T3, .05, .05, .1, G(A.lantern, .9), 0, -.08, 0, ln); cyl(T3, .06, .06, .02, M("#3a2a1a"), 0, -.02, 0, ln); }
  // ---- readability pass: outfit trims fitted to the measured torso / hips, brows, a hair piece, an emblem
  const meas = (o) => { if(!o) return null; let b = null; for(const c of o.children) if(c.isMesh && c.geometry){ c.geometry.computeBoundingBox && c.geometry.computeBoundingBox(); const B = c.geometry.boundingBox; if(!B) continue;
      if(!b) b = { x0: B.min.x, x1: B.max.x, y0: B.min.y, y1: B.max.y, z0: B.min.z, z1: B.max.z }; else { b.x0 = Math.min(b.x0, B.min.x); b.x1 = Math.max(b.x1, B.max.x); b.y0 = Math.min(b.y0, B.min.y); b.y1 = Math.max(b.y1, B.max.y); b.z0 = Math.min(b.z0, B.min.z); b.z1 = Math.max(b.z1, B.max.z); } } return b; };
  const tb = meas(T), trim = A.trim ? M(A.trim) : null, e = .012;
  if(T && tb && trim){
    const w = tb.x1 - tb.x0, d = tb.z1 - tb.z0, cx = (tb.x0 + tb.x1) / 2, cz = (tb.z0 + tb.z1) / 2;
    // the emblem on the back: the partner's weapon sigil as a flat glowing plate
    const em = icon(T3, P, G(P.col, .9), .2); em.position.set(cx, tb.y0 + (tb.y1 - tb.y0) * .6, tb.z0 - .012); em.rotation.set(0, PI, PI * .85); add(T, em);
  }
  if(T && tb && A.plate){ // Gonta: a stone chest plate with two straps
    const w = tb.x1 - tb.x0; add(T, box(T3, w * .78, (tb.y1 - tb.y0) * .5, .04, M(A.plate), 0, tb.y0 + (tb.y1 - tb.y0) * .62, tb.z1 + .02));
    for(const sx of [-1, 1]) add(T, box(T3, .05, .05, .05, M(A.trim || "#333333"), sx * w * .36, tb.y0 + (tb.y1 - tb.y0) * .85, tb.z1 + .035));
    add(T, box(T3, .07, .07, .02, G(P.glow, .9), 0, tb.y0 + (tb.y1 - tb.y0) * .62, tb.z1 + .045));
  }
  if(T && tb && A.mantle){ // Yoru: a short layered capelet over the shoulders (fits any build: sized from the torso)
    const w = tb.x1 - tb.x0, d = tb.z1 - tb.z0, mm = M(A.mantle);
    for(const [k, y] of [[1.18, tb.y1 - .06], [1.06, tb.y1 - .16]]){ const c = new T3.Mesh(new T3.CylinderGeometry(w * .5 * k, w * .62 * k, .14, 8, 1, true), mm); c.scale.z = d / w * 1.25; c.position.set(0, y, 0); mm.side = T3.DoubleSide; add(T, c); }
    add(T, ring(T3, w * .55, .012, trim || M(P.glow), 0, tb.y1 - .24, 0, null, 16)).rotation.x = PI / 2;
    out[out.length - 1].scale.set(1.12, d / w * 1.3, 1);
  }
  const hb = meas(H);
  if(hb && hb.y1 > hb.y0 + .2){
    const fz = hb.z1, hairC = M((P.ap && P.ap.hair) || "#222222"), pe = P.pers;
    // brows: the personality in two strokes
    const tilt = pe === "aggressive" ? .32 : pe === "defensive" ? .05 : pe === "tactical" ? .15 : -.08, thick = pe === "defensive" ? .03 : .02;
    for(const sx of [-1, 1]){ const b = box(T3, .1, thick, .02, hairC, sx * .1, .165, fz - .004); b.rotation.z = -sx * tilt; add(H, b); }
    const pin = A.pin; if(pin){ const pm = M(pin[1]), pg = G(pin[1], .9), hy = hb.y1 - .08;
      if(pin[0] === "ribbon"){ const r = ring(T3, .055, .02, pm, 0, hy - .12, hb.z0 + .05, null, 10); add(H, r); for(const sx of [-1, 1]){ const t = box(T3, .05, .16, .015, pm, sx * .04, hy - .22, hb.z0 + .04); t.rotation.z = sx * .35; add(H, t); } }
      if(pin[0] === "wave"){ const r = ring(T3, .05, .014, pg, hb.x1 - .03, hy - .05, .08, null, 10, PI * 1.3); r.rotation.y = PI / 2; add(H, r); }
      if(pin[0] === "crescent"){ const r = ring(T3, .06, .016, pg, hb.x0 + .04, hy - .02, .06, null, 12, PI * 1.25); r.rotation.set(0, PI / 2, .6); add(H, r); }
      if(pin[0] === "pins") for(const sx of [-1, 1]){ const c = cyl(T3, .008, .008, .22, pm, sx * .05, hb.y1 - .02, hb.z0 + .12, null, 6); c.rotation.z = sx * .6; add(H, c); add(H, cone(T3, .02, .04, pg, sx * .12, hb.y1 + .04, hb.z0 + .12, null, 6)); }
      if(pin[0] === "charm"){ const c = new T3.Mesh(new T3.OctahedronGeometry(.03), pg); c.position.set(hb.x1 - .02, .05, .12); add(H, c); add(H, box(T3, .006, .06, .006, pm, hb.x1 - .02, .1, .12)); }
    }
  }
  if(T && tb && trim){ // belt round the bottom of the torso (sized from the torso, so a skirt or wide hips never push it out) + a glowing buckle
    const w = tb.x1 - tb.x0, d = tb.z1 - tb.z0, cz = (tb.z0 + tb.z1) / 2;
    add(T, box(T3, w + .012, .05, d + .012, M(A.trim), 0, tb.y0 + .07, cz));
    const bk = new T3.Mesh(new T3.OctahedronGeometry(.035), G(P.glow, .95)); bk.scale.set(1.2, 1, .5); bk.position.set(0, tb.y0 + .07, tb.z1 + .014); add(T, bk); }
  // a floating sigil of the weapon form behind the shoulders (small, glowing; spins slowly in pt.js)
  if(T){ const sg = icon(T3, P, G(P.glow, .55), .22); sg.position.set(0, .62, -.3); sg.rotation.z = Math.PI; sg.name = "ptSigil"; add(T, sg); model.parts.ptSigil = sg; }
  return out;
}
// A see-through copy of a model's look for the spectral echo (Final Synchronization, Ultimate Synchronization).
export function ghostify(T3, root, col){
  const m = new T3.MeshBasicMaterial({ color: hex(col), transparent: true, opacity: .35, depthWrite: false }); m.blending = T3.AdditiveBlending;
  root.traverse(o => { if(o.isMesh){ o.material = m; o.castShadow = false; } }); return root;
}
