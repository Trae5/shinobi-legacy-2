/* ============================================================
   Shinobi Legacy: Remastered - BEAST MODE VISUALS (up81a)

   Redraws the three top beast modes (original designs):
     KCM 1  bright flame-like chakra shroud over the whole body,
            flowing flame licks (hair, shoulders, back plume,
            forearms, calves) and dark seal lines (torso rings,
            neck ring with magatama, belly seal, arm and leg bands,
            cheek marks)
     KCM 2  coat-style shroud: a flowing chakra coat (open front,
            dark seal stripes and hem band) with a high collar
            topped by flame tips, a fringe of nine tail-shaped
            flames at the hem, and a stronger aura (body glow +
            turning ground ring)
     Sage + KCM 2 uses the KCM 2 coat with the sage palette and
            nature-chakra motes
     SO6P   golden-white shroud with black markings, a short coat
            with a black jagged hem, a ring of nine floating dark
            orbs behind the back (the game's Truth-Seeking Orbs:
            spent orbs disappear, exactly as before) and a floating
            staff of light at the right side
   Each mode has its own activation sequence: a ground shockwave,
   a vertical ring around the body, a light pillar and a slow
   fading flash dome, plus a particle kick. No camera is touched.
   Each mode has its own particles (rising flames, spiral flares,
   nature motes, drifting light motes) and a fade-out when it ends.

   Gameplay is untouched: like up76 (beast.js) this only wraps the
   Powers prototype's buildAura and updateVisuals. Stats, ladder,
   unlocks and timers stay in game.js. The up75 mode coats (KCM 2,
   Sage+KCM 2, SO6P) still come from the game's coat path; the
   chakra coat here is a translucent layer over them.

   Reusable per beast (up81b): every build takes a palette
   (themeFor(mode, beastId, beast)) and an optional `extra(C, api)`
   callback that can add a beast's own features.

   Efficiency: every static geometry is shared (built once), static
   pieces are merged per bone and material, one dynamic mesh for
   the KCM 2 tail fringe, one Points cloud per shroud (capped, 22 on
   phones / low quality), no allocation per frame, every per-shroud
   geometry and material disposed when it ends.
   Loaded from index.html as <script type="module" src="kmode.js?v=up81a">.
   ============================================================ */
const W = typeof window !== "undefined" ? window : globalThis;
export const VER = "up81a";
export const STATS = { built: 0, disposed: 0, live: 0, geo: 0, geoFreed: 0, mat: 0, matFreed: 0, bursts: 0, ghosts: 0, errors: 0 };
const nowMs = () => (W.performance && W.performance.now ? W.performance.now() : Date.now());
const lowFx = () => { try { const s = W.SL; return !!(s && (s.isTouch || (s.settings && s.settings.quality === "low") || s.perfLevel === "low")); } catch (e) { return false; } };

/* ---------- the modes this module draws ---------- */
// pal: shell, rim, flame, tip, seal, aura, coat, edge, extra
export const MODES = {
  kcm1: { name: "KCM 1", look: "shroud", fx: "flame", pal: { shell: 0xffc63a, rim: 0xfff1a0, flame: 0xffe07a, flame2: 0xff8c1a, tip: 0xffffff, seal: 0x140904, aura: 0xffd24a } },
  kcm2: { name: "KCM 2", look: "coat", fx: "spiral", pal: { shell: 0xffb020, rim: 0xffe68a, flame: 0xffd860, flame2: 0xff9a10, tip: 0xfff8d0, seal: 0x150a02, aura: 0xffb830, coat: 0xffc64a, edge: 0xfff4c0 } },
  sagekcm: { name: "Sage + KCM 2", look: "coat", fx: "nature", pal: { shell: 0xff9a10, rim: 0xffd070, flame: 0xffc040, flame2: 0xff6a10, tip: 0xfff0b0, seal: 0x1a0802, aura: 0xff8a10, coat: 0xff9a24, edge: 0xffe0a0, extra: 0x9ae05a } },
  so6p: { name: "SO6P", look: "six", fx: "motes", pal: { shell: 0xfff6dc, rim: 0xffe28a, flame: 0xfffbe8, flame2: 0xffe8a0, tip: 0xffffff, seal: 0x0a0a0c, aura: 0xfff0b0, coat: 0xfff2c8, edge: 0xffe08a, orb: 0x060608, staff: 0xfff0b0 } },
};
export const MODE_IDS = Object.keys(MODES);
const mix = (a, b, f) => { const r = ((a >> 16 & 255) * (1 - f) + (b >> 16 & 255) * f) | 0, g = ((a >> 8 & 255) * (1 - f) + (b >> 8 & 255) * f) | 0, l = ((a & 255) * (1 - f) + (b & 255) * f) | 0; return (r << 16) | (g << 8) | l; };
const hexOf = (c, d) => { if (typeof c === "number") return c; const n = parseInt(String(c || "").replace("#", ""), 16); return isFinite(n) ? n : d; };
// palette for a mode on a beast. The Nine-Tails gets the mode's own palette; other beasts are tinted with their colour
// (up81b refines this per beast). Seal colour stays dark; SO6P stays mostly white-gold.
export function themeFor(mode, beastId, beast) {
  const m = MODES[mode] || MODES.kcm1, p = { ...m.pal };
  if (!beastId || beastId === "ninetails") return p;
  const c = hexOf(beast && beast.color, 0xff6a10), k = mode === "so6p" ? .22 : .55;
  for (const key of ["shell", "rim", "flame", "flame2", "aura", "coat", "edge"]) if (p[key] != null) p[key] = mix(p[key], key === "rim" || key === "edge" ? mix(c, 0xffffff, .55) : c, k);
  return p;
}

/* ---------- body shell on the rig: [bone, center, half-size] (same rig as up76) ---------- */
export const SHELL = [["hips", [0, 0, 0], [.29, .17, .21]], ["torso", [0, .3, 0], [.34, .35, .24]], ["head", [0, .1, .02], [.32, .34, .32]],
  ["armL.sh", [0, -.15, 0], [.12, .23, .12]], ["armR.sh", [0, -.15, 0], [.12, .23, .12]], ["armL.el", [0, -.19, 0], [.11, .26, .11]], ["armR.el", [0, -.19, 0], [.11, .26, .11]],
  ["legL.hp", [0, -.2, 0], [.13, .27, .14]], ["legR.hp", [0, -.2, 0], [.13, .27, .14]], ["legL.kn", [0, -.22, 0], [.12, .29, .13]], ["legR.kn", [0, -.22, 0], [.12, .29, .13]]];
const RIM_LOW = new Set(["torso", "head", "hips"]);
// flame licks: [bone, pos, rot, scale, mirror, lowKeep, mat]   (mat f = flame, f2 = deep flame)
const L_KCM1 = [
  ["head", [0, .36, -.06], [-.55, 0, 0], [.1, .4, .1], 0, 1, "f"], ["head", [.12, .32, -.06], [-.5, 0, -.45], [.08, .32, .08], 1, 1, "f"], ["head", [.07, .4, .05], [-.25, 0, -.2], [.055, .22, .055], 1, 0, "f2"],
  ["torso", [.26, .56, -.04], [-.4, 0, -.7], [.07, .25, .07], 1, 1, "f"], ["torso", [0, .5, -.2], [-.95, 0, 0], [.11, .42, .11], 0, 1, "f2"], ["torso", [.12, .3, -.22], [-1.1, 0, -.3], [.07, .3, .07], 1, 0, "f"],
  ["arm.el", [0, -.22, -.08], [-1.9, 0, 0], [.05, .23, .05], 0, 1, "f"], ["arm.el", [0, 0, -.08], [-1.6, 0, 0], [.045, .16, .045], 0, 0, "f2"],
  ["legL.kn", [0, -.2, -.1], [-1.7, 0, 0], [.05, .19, .05], 0, 0, "f"], ["legR.kn", [0, -.2, -.1], [-1.7, 0, 0], [.05, .19, .05], 0, 0, "f"], ["hips", [.25, 0, -.05], [-.4, 0, -1], [.06, .2, .06], 1, 0, "f2"]];
const L_COAT = [
  ["head", [.1, .34, -.06], [-.75, 0, -.35], [.07, .3, .07], 1, 1, "f"], ["head", [0, .38, -.09], [-.8, 0, 0], [.06, .22, .06], 0, 0, "f2"],
  ["arm.el", [0, -.22, -.08], [-1.9, 0, 0], [.05, .22, .05], 0, 1, "f"], ["arm.sh", [0, -.05, -.08], [-1.2, 0, 0], [.05, .18, .05], 0, 0, "f2"]];
const L_SIX = [["head", [0, .37, -.08], [-.7, 0, 0], [.06, .24, .06], 0, 1, "f"], ["head", [.11, .33, -.07], [-.6, 0, -.4], [.05, .2, .05], 1, 0, "f"], ["arm.el", [0, -.22, -.07], [-1.9, 0, 0], [.04, .17, .04], 0, 0, "f2"]];
const TR = Math.PI / 2;
// dark seal lines: [bone, geo, pos, rot, scale, mirror]  (all merged per bone)
const SEAL_KCM1 = [
  ["torso", "tline", [0, .12, 0], [TR, 0, 0], [.255, .17, .255], 0], ["torso", "tline", [0, .42, 0], [TR, 0, 0], [.255, .17, .255], 0], ["torso", "tline", [0, .6, 0], [TR, 0, 0], [.19, .15, .19], 0],
  ["torso", "tline", [0, .22, .143], [0, 0, 0], [.08, .08, .08], 0], ["torso", "tline", [0, .22, .145], [0, 0, 0], [.04, .04, .04], 0],
  ["torso", "box", [.13, .22, .145], [0, 0, 0], [.07, .012, .01], 1], ["torso", "box", [0, .34, .145], [0, 0, 0], [.012, .07, .01], 0], ["torso", "box", [0, .1, .145], [0, 0, 0], [.012, .06, .01], 0],
  ["torso", "box", [.11, .34, .143], [0, 0, 0], [.012, .3, .01], 1], ["torso", "box", [0, .3, -.143], [0, 0, 0], [.014, .42, .01], 0],
  ["arm.el", "tline", [0, -.1, 0], [TR, 0, 0], [.115, .115, .115], 0], ["arm.el", "tline", [0, -.3, 0], [TR, 0, 0], [.11, .11, .11], 0], ["arm.sh", "tline", [0, -.22, 0], [TR, 0, 0], [.125, .125, .125], 0],
  ["legL.kn", "tline", [0, -.06, 0], [TR, 0, 0], [.13, .13, .13], 0], ["legR.kn", "tline", [0, -.06, 0], [TR, 0, 0], [.13, .13, .13], 0], ["legL.hp", "tline", [0, -.12, 0], [TR, 0, 0], [.14, .14, .14], 0], ["legR.hp", "tline", [0, -.12, 0], [TR, 0, 0], [.14, .14, .14], 0],
  ["head", "box", [.13, .035, .238], [0, 0, .18], [.075, .012, .01], 1], ["head", "box", [.135, -.005, .243], [0, 0, 0], [.075, .012, .01], 1], ["head", "box", [.13, -.045, .238], [0, 0, -.18], [.075, .012, .01], 1]];
const SEAL_SIX = [
  ["torso", "box", [.09, .3, .143], [0, 0, 0], [.014, .44, .01], 1], ["torso", "box", [0, .3, -.143], [0, 0, 0], [.016, .46, .01], 0], ["torso", "tline", [0, .22, .145], [0, 0, 0], [.06, .06, .06], 0],
  ["arm.el", "tline", [0, -.28, 0], [TR, 0, 0], [.11, .11, .11], 0], ["arm.el", "box", [0, -.15, .105], [0, 0, 0], [.012, .2, .01], 0], ["arm.sh", "tline", [0, -.25, 0], [TR, 0, 0], [.125, .125, .125], 0],
  ["legL.kn", "tline", [0, -.3, 0], [TR, 0, 0], [.12, .12, .12], 0], ["legR.kn", "tline", [0, -.3, 0], [TR, 0, 0], [.12, .12, .12], 0]];

/* ---------- shared geometries (once per three.js namespace, never disposed) ---------- */
let K = null;
function kit(T) {
  if (K && K.T === T) return K;
  const probe = new T.SphereGeometry(1, 3, 2), BA = probe.getAttribute("position").constructor; probe.dispose();
  const geo = { sphere: new T.SphereGeometry(1, 12, 9), lsphere: new T.SphereGeometry(1, 8, 6), cone: new T.ConeGeometry(1, 1, 7), box: new T.BoxGeometry(1, 1, 1), cylinder: new T.CylinderGeometry(1, 1, 1, 8),
    tline: new T.TorusGeometry(1, .06, 4, 28), torus: new T.TorusGeometry(1, .16, 6, 32), ring: new T.RingGeometry(.86, 1, 40), collar: new T.CylinderGeometry(.215, .165, .2, 16, 1, true),
    coat: new T.CylinderGeometry(.3, .5, 1.28, 22, 8, true, .32, Math.PI * 2 - .64), coatLow: new T.CylinderGeometry(.3, .5, 1.28, 14, 5, true, .32, Math.PI * 2 - .64),
    coatS: new T.CylinderGeometry(.3, .44, .95, 22, 6, true, .3, Math.PI * 2 - .6), coatSLow: new T.CylinderGeometry(.3, .44, .95, 14, 4, true, .3, Math.PI * 2 - .6) };
  geo.cone.translate(0, .5, 0); geo.cylinder.translate(0, .5, 0);
  K = { T, BG: Object.getPrototypeOf(T.SphereGeometry), BA, geo, v: [0, 1, 2, 3, 4, 5].map(() => new T.Vector3()), c: new T.Color(), c2: new T.Color() };
  return K;
}
export const sharedGeoCount = () => (K ? Object.keys(K.geo).length : 0);
const boneOf = (parts, key, side) => {
  if (!parts) return null;
  const k = key.replace("arm.", side < 0 ? "armL." : "armR."), [a, b] = k.split(".");
  const p = parts[a]; if (!p) return null;
  return b ? (p[b] && p[b].isObject3D ? p[b] : null) : (p.isObject3D ? p : null);
};
const rnd = (a, b) => a + Math.random() * (b - a);

/* ============================================================ the shroud ============================================================ */
export function buildShroud(T, o) {
  const k = kit(T), mode = MODES[o.mode] ? o.mode : "kcm1", spec = MODES[mode], low = !!o.low;
  const pal = o.pal || themeFor(mode, o.beastId, o.beast), parts = o.model && o.model.parts;
  const C = { mode, beastId: o.beastId || null, low, pal, group: new T.Group(), mats: [], geos: [], pieces: [], anim: [], licks: [], orbs: [], dead: false, fade: 1, fading: false, kickT: 0, t: 0 };
  C.group.name = "up81shroud"; C.group.userData.up81 = C;
  // what game.js's updateVisuals pokes every frame on an aura: stand-ins it can scale and fade (never drawn)
  C.group.userData.shell = { scale: { set() {} }, material: { opacity: 0 } }; C.group.userData.op = 0;
  const mat = (col, op, add, side, extra) => { const m = new T.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false, blending: add ? T.AdditiveBlending : T.NormalBlending, side: side || 0, ...(extra || {}) }); m.userData.o0 = op; C.mats.push(m); STATS.mat++; return m; };
  const six = mode === "so6p", coat = spec.look === "coat";
  const M = C.M = {
    shell: mat(pal.shell, coat ? .3 : six ? .5 : .55, false), rim: mat(pal.rim, six ? .6 : .8, true, T.BackSide),
    f: mat(pal.flame, .8, true, T.DoubleSide), f2: mat(pal.flame2, .7, true, T.DoubleSide), seal: mat(pal.seal, .92, false, T.DoubleSide),
    aura: mat(pal.aura, coat ? .2 : .13, true, T.BackSide), ground: mat(pal.aura, coat ? .55 : .35, true, T.DoubleSide),
  };
  const attach = (bone, obj) => { bone.add(obj); C.pieces.push(obj); return obj; };
  const root = C.group;
  // 1) body shell + glowing outline, one piece per bone
  const fs = coat ? .97 : 1.04;
  for (let i = 0; i < SHELL.length; i++) {
    const [bk, c, h] = SHELL[i], bone = boneOf(parts, bk, 0); if (!bone) continue;
    const m = new T.Mesh(k.geo.sphere, M.shell); m.position.set(c[0], c[1], c[2]); m.scale.set(h[0] * fs, h[1] * fs, h[2] * fs); m.renderOrder = 5; attach(bone, m);
    C.anim.push({ o: m, kind: "bub", s0: [m.scale.x, m.scale.y, m.scale.z], ph: i * 1.7 });
    if (!low || RIM_LOW.has(bk)) { const r = new T.Mesh(k.geo.sphere, M.rim); r.position.copy(m.position); r.scale.set(h[0] * fs * 1.15, h[1] * fs * 1.1, h[2] * fs * 1.15); r.renderOrder = 4; attach(bone, r);
      C.anim.push({ o: r, kind: "bub", s0: [r.scale.x, r.scale.y, r.scale.z], ph: i * 1.7 + .4 }); }
  }
  // 2) flame licks
  for (const [bk, p, r, s, mirror, keep, mk] of (six ? L_SIX : coat ? L_COAT : L_KCM1)) {
    if (low && !keep) continue;
    const isArm = bk.startsWith("arm."), sides = isArm ? [-1, 1] : mirror ? [1, -1] : [1];
    for (const sd of sides) {
      const bone = boneOf(parts, bk, sd); if (!bone) continue; const mx = isArm ? 1 : sd;
      const m = new T.Mesh(k.geo.cone, M[mk] || M.f); m.position.set(p[0] * mx, p[1], p[2]); m.rotation.set(r[0], r[1] * mx, r[2] * mx); m.scale.set(s[0], s[1], s[2]); m.renderOrder = 6; attach(bone, m);
      C.licks.push({ o: m, s0: [s[0], s[1], s[2]], r0: [m.rotation.x, m.rotation.z], ph: C.licks.length * 2.3 + sd });
    }
  }
  // 3) static marks, merged per bone + material
  const buckets = new Map();
  const mark = (bk, gk, p, r, s, mirror, mt) => {
    const isArm = bk.startsWith("arm."), sides = isArm ? [-1, 1] : mirror ? [1, -1] : [1];
    for (const sd of sides) {
      const bone = boneOf(parts, bk, sd); if (!bone) continue; const mx = isArm ? 1 : sd;
      const m = new T.Mesh(k.geo[gk] || k.geo.box, mt); m.position.set(p[0] * mx, p[1], p[2]); m.rotation.set(r[0], r[1] * mx, r[2] * mx); m.scale.set(s[0], s[1], s[2]);
      const key = bone.uuid + "|" + mt.uuid; let b = buckets.get(key); if (!b) buckets.set(key, b = { bone, mat: mt, list: [] }); b.list.push(m);
    }
  };
  const magatama = (n, y, r, sc) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, x = Math.sin(a) * r, z = Math.cos(a) * r * .8;
    mark("torso", "lsphere", [x, y, z], [0, 0, 0], [sc, sc, sc], 0, M.seal); mark("torso", "cone", [x + Math.cos(a) * sc * .6, y - sc * .3, z - Math.sin(a) * sc * .6], [0, a, 2.3], [sc * .5, sc * 1.6, sc * .5], 0, M.seal); } };
  if (mode === "kcm1") { for (const f of SEAL_KCM1) mark(f[0], f[1], f[2], f[3], f[4], f[5], M.seal); magatama(6, .6, .205, .03); }
  if (six) { for (const f of SEAL_SIX) mark(f[0], f[1], f[2], f[3], f[4], f[5], M.seal); magatama(9, .58, .215, .026); }
  // 4) coats (KCM 2 / Sage+KCM 2: long flowing coat; SO6P: shorter coat with a jagged black hem)
  const torso = boneOf(parts, "torso", 0);
  if ((coat || six) && torso) {
    const src = six ? (low ? k.geo.coatSLow : k.geo.coatS) : (low ? k.geo.coatLow : k.geo.coat), g = src.clone(); C.geos.push(g); STATS.geo++;
    const P = g.attributes.position, n = P.count, h = six ? .95 : 1.28, col = new Float32Array(n * 3), base = new Float32Array(n * 3), meta = new Float32Array(n * 2);
    const cTop = k.c.setHex(pal.coat), cBot = k.c2.setHex(six ? pal.coat : pal.flame2), dark = [(pal.seal >> 16 & 255) / 255, (pal.seal >> 8 & 255) / 255, (pal.seal & 255) / 255];
    for (let i = 0; i < n; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), v = .5 - y / h, th = Math.atan2(x, z);   // v: 0 top .. 1 hem; th: 0 = front
      base[i * 3] = x; base[i * 3 + 1] = y; base[i * 3 + 2] = z * .74; meta[i * 2] = v; meta[i * 2 + 1] = th;
      let r = cTop.r + (cBot.r - cTop.r) * v, gg = cTop.g + (cBot.g - cTop.g) * v, b = cTop.b + (cBot.b - cTop.b) * v;
      const hem = six ? v > .8 - .08 * Math.abs(Math.sin(th * 9)) : v > .9;   // SO6P: jagged hem; KCM 2: straight band
      const stripe = !six && Math.abs(Math.sin(th * 3 + v * .8)) < .09 && v > .12 && v < .86;   // KCM 2: flame-like dark seal stripes
      const ringB = six && v > .02 && v < .09;
      if (hem || stripe || ringB) { r = dark[0]; gg = dark[1]; b = dark[2]; }
      col[i * 3] = r; col[i * 3 + 1] = gg; col[i * 3 + 2] = b;
    }
    g.setAttribute("color", new k.BA(col, 3));
    const cm = mat(0xffffff, six ? .7 : .55, false, T.DoubleSide); cm.vertexColors = true;
    const cg = new T.Mesh(g, cm); cg.position.y = .56 - h / 2; cg.renderOrder = 6; cg.frustumCulled = false; attach(torso, cg);
    C.coat = { g, pos: P.array, base, meta, n, len: h, mesh: cg };
    // high collar with flame tips on the back half
    const cl = new T.Mesh(k.geo.collar, mat(pal.coat, .75, false, T.DoubleSide)); cl.position.y = .66; cl.scale.z = .86; cl.renderOrder = 6; attach(torso, cl);
    const ce = new T.Mesh(k.geo.tline, mat(six ? pal.edge : pal.seal, .95, six, T.DoubleSide)); ce.position.y = .76; ce.rotation.x = TR; ce.scale.set(.215, .185, .215); ce.renderOrder = 6; attach(torso, ce);
    const nTip = low ? 4 : 7;
    for (let i = 0; i < nTip; i++) { const a = Math.PI - 1.25 + i / (nTip - 1) * 2.5, m = new T.Mesh(k.geo.cone, M.f);
      m.position.set(Math.sin(a) * .2, .74, Math.cos(a) * .18); m.rotation.set(-Math.cos(a) * .5, 0, Math.sin(a) * .5); m.scale.set(.04, .16 + (i % 2) * .05, .04); m.renderOrder = 6; attach(torso, m);
      C.licks.push({ o: m, s0: [m.scale.x, m.scale.y, m.scale.z], r0: [m.rotation.x, m.rotation.z], ph: i * 1.9 }); }
    if (coat) magatama(6, .55, .24, .03);
  }
  // 5) KCM 2 fringe: nine tail-shaped flames at the hem (one dynamic tube mesh)
  if (coat && torso) {
    const nT = 9, S = low ? 5 : 7, R = low ? 5 : 6, perT = S * R + 1, nV = nT * perT, pos = new Float32Array(nV * 3), col = new Float32Array(nV * 3), idx = [];
    for (let t = 0; t < nT; t++) { const b0 = t * perT;
      for (let j = 0; j < S - 1; j++) for (let q = 0; q < R; q++) { const a = b0 + j * R + q, b = b0 + j * R + (q + 1) % R, c = b0 + (j + 1) * R + q, d = b0 + (j + 1) * R + (q + 1) % R; idx.push(a, b, c, b, d, c); }
      const tip = b0 + S * R; for (let q = 0; q < R; q++) idx.push(b0 + (S - 1) * R + q, b0 + (S - 1) * R + (q + 1) % R, tip);
      const c0 = k.c.setHex(pal.flame2), c1 = k.c2.setHex(pal.tip);
      for (let v = 0; v <= S * R; v++) { const s = Math.min(1, Math.floor(v / R) / (S - 1)); col[(b0 + v) * 3] = c0.r + (c1.r - c0.r) * s; col[(b0 + v) * 3 + 1] = c0.g + (c1.g - c0.g) * s; col[(b0 + v) * 3 + 2] = c0.b + (c1.b - c0.b) * s; } }
    const g = new k.BG(); g.setAttribute("position", new k.BA(pos, 3)); g.setAttribute("color", new k.BA(col, 3)); g.setIndex(idx); C.geos.push(g); STATS.geo++;
    const tm = mat(0xffffff, .85, true, T.DoubleSide); tm.vertexColors = true;
    const tube = new T.Mesh(g, tm); tube.frustumCulled = false; tube.renderOrder = 7; attach(torso, tube);
    C.fringe = { n: nT, S, R, perT, pos: g.attributes.position.array, g, y0: .56 - 1.28 };
  }
  // 6) aura: body glow + turning ground ring
  { const a = new T.Mesh(k.geo.sphere, M.aura); a.position.y = 1.05; a.scale.set(.72, 1.22, .56); a.renderOrder = 3; root.add(a); C.anim.push({ o: a, kind: "aura", s0: [.72, 1.22, .56], ph: 0 });
    const gr = new T.Mesh(k.geo.ring, M.ground); gr.rotation.x = -TR; gr.position.y = .04; gr.scale.setScalar(coat ? 1.15 : .95); gr.renderOrder = 3; root.add(gr); C.anim.push({ o: gr, kind: "spin", s0: [gr.scale.x, 1, 1], ph: 0 });
    if (coat && !low) { const g2 = new T.Mesh(k.geo.ring, M.ground); g2.rotation.x = -TR; g2.position.y = .05; g2.scale.setScalar(.7); g2.renderOrder = 3; root.add(g2); C.anim.push({ o: g2, kind: "spin", s0: [.7, -1.6, 1], ph: 1 }); } }
  // 7) SO6P: nine floating dark orbs on a ring behind the back + a floating staff of light
  if (six) {
    const om = mat(pal.orb, .96, false), hm = mat(pal.edge, .5, true, T.BackSide);
    for (let i = 0; i < 9; i++) { const orb = new T.Mesh(k.geo.sphere, om); orb.scale.setScalar(.1); orb.renderOrder = 7; root.add(orb);
      const halo = new T.Mesh(k.geo.lsphere, hm); halo.scale.setScalar(1.45); orb.add(halo); C.orbs.push(orb); }
    const ring = new T.Mesh(k.geo.tline, mat(pal.edge, .55, true, T.DoubleSide)); ring.position.set(0, 1.5, -.5); ring.scale.setScalar(.62); ring.renderOrder = 6; root.add(ring); C.orbRing = ring;
    const st = new T.Group(); st.position.set(.66, 1.02, .08); st.rotation.z = -.08; root.add(st); C.staff = st;
    const core = new T.Mesh(k.geo.cylinder, mat(pal.tip, .95, true)); core.position.y = -.85; core.scale.set(.022, 1.75, .022); st.add(core);
    const glow = new T.Mesh(k.geo.cylinder, mat(pal.staff, .3, true, T.BackSide)); glow.position.y = -.88; glow.scale.set(.07, 1.82, .07); st.add(glow);
    const top = new T.Mesh(k.geo.tline, mat(pal.edge, .9, true, T.DoubleSide)); top.position.y = .98; top.scale.setScalar(.13); st.add(top);
    const gem = new T.Mesh(k.geo.lsphere, mat(pal.tip, .9, true)); gem.position.y = .98; gem.scale.setScalar(.05); st.add(gem);
    C.staffTop = top; C.pieces.push(st);
  }
  for (const { bone, mat: fm, list } of buckets.values()) {
    if (list.length === 1) { list[0].renderOrder = 6; attach(bone, list[0]); continue; }
    let nv = 0; for (const m of list) nv += m.geometry.attributes.position.count;
    const fp = new Float32Array(nv * 3), fi = [], V = k.v[5]; let off = 0;
    for (const m of list) { m.updateMatrix(); const P = m.geometry.attributes.position, I = m.geometry.index;
      for (let i = 0; i < P.count; i++) { V.fromBufferAttribute(P, i).applyMatrix4(m.matrix); fp[(off + i) * 3] = V.x; fp[(off + i) * 3 + 1] = V.y; fp[(off + i) * 3 + 2] = V.z; }
      if (I) for (let j = 0; j < I.count; j++) fi.push(I.getX(j) + off); else for (let j = 0; j < P.count; j++) fi.push(j + off); off += P.count; }
    const g = new k.BG(); g.setAttribute("position", new k.BA(fp, 3)); g.setIndex(fi); C.geos.push(g); STATS.geo++;
    const mm = new T.Mesh(g, fm); mm.renderOrder = 6; mm.userData.merged = list.length; attach(bone, mm);
  }
  // 8) a beast's own features (up81b)
  if (typeof o.extra === "function") { try { o.extra(C, { T, k, mat, attach, boneOf: (key, sd) => boneOf(parts, key, sd), parts }); } catch (e) { STATS.errors++; } }
  // 9) particles: one Points cloud
  const nP = low ? 22 : 54, fx = spec.fx, pp = new Float32Array(nP * 3).fill(-999), pc = new Float32Array(nP * 3);
  const pg = new k.BG(); pg.setAttribute("position", new k.BA(pp, 3)); pg.setAttribute("color", new k.BA(pc, 3)); C.geos.push(pg); STATS.geo++;
  const pmo = { size: { flame: .17, spiral: .13, nature: .14, motes: .12 }[fx] || .15, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: true, opacity: 1 };
  if (o.dot) pmo.map = o.dot;
  const pm = new T.PointsMaterial(pmo); pm.userData.o0 = 1; C.mats.push(pm); STATS.mat++;
  const pts = new T.Points(pg, pm); pts.frustumCulled = false; pts.renderOrder = 8; root.add(pts);
  const cv = (h) => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];
  C.pts = { n: nP, pp: pg.attributes.position.array, pc: pg.attributes.color.array, pg, pts, vel: new Float32Array(nP * 3), life: new Float32Array(nP), max: new Float32Array(nP).fill(1), ang: new Float32Array(nP), rad: new Float32Array(nP), base: new Float32Array(nP * 3), fx,
    cols: [cv(pal.flame), cv(pal.tip), cv(pal.flame2), cv(pal.extra != null ? pal.extra : pal.aura)], acc: 0, rate: (low ? 18 : 42) * (fx === "motes" ? .6 : 1) };
  for (let i = 0; i < nP; i++) C.pts.life[i] = -Math.random();
  STATS.built++; STATS.live++;
  C.tick = (dt, t, orbsShown) => tickShroud(C, dt, t, orbsShown);
  C.dispose = () => disposeShroud(C);
  C.kick = (pow) => { C.kickT = Math.max(C.kickT, pow || 1); for (let i = 0; i < C.pts.n; i++) spawn(C.pts, i, pow || 1); };
  tickShroud(C, 0, o.t || 0, 9);
  return C;
}

/* ---------- per frame (no allocations) ---------- */
function tickShroud(C, dt, t, orbsShown) {
  if (C.dead) return; C.t = t;
  if (C.kickT > 0) C.kickT = Math.max(0, C.kickT - dt * 1.3);
  const M = C.M, kick = C.kickT, fade = C.fade, pulse = 1 + Math.sin(t * 7) * .08;
  M.shell.opacity = M.shell.userData.o0 * fade * (1 + Math.sin(t * 6.3) * .14 + kick * .5);
  M.rim.opacity = M.rim.userData.o0 * fade * pulse * (1 + kick * .6);
  M.f.opacity = M.f.userData.o0 * fade * (.82 + Math.sin(t * 13) * .18); M.f2.opacity = M.f2.userData.o0 * fade * (.8 + Math.sin(t * 9 + 1) * .2);
  M.aura.opacity = M.aura.userData.o0 * fade * (1 + Math.sin(t * 4) * .25 + kick);
  for (const m of C.mats) if (m !== M.shell && m !== M.rim && m !== M.f && m !== M.f2 && m !== M.aura) m.opacity = m.userData.o0 * fade;
  for (let i = 0; i < C.anim.length; i++) {
    const a = C.anim[i], o = a.o, s0 = a.s0, ph = a.ph;
    if (a.kind === "bub") { const w = 1 + kick * .25; o.scale.set(s0[0] * w * (1 + .07 * Math.sin(t * 7.1 + ph)), s0[1] * w * (1 + .05 * Math.sin(t * 5.3 + ph * 1.3)), s0[2] * w * (1 + .07 * Math.sin(t * 6.4 + ph * .7))); }
    else if (a.kind === "aura") { const w = 1 + .05 * Math.sin(t * 3) + kick * .35; o.scale.set(s0[0] * w, s0[1] * w, s0[2] * w); }
    else if (a.kind === "spin") { o.rotation.z = t * .9 * (s0[1] || 1) + ph; const w = s0[0] * (1 + .04 * Math.sin(t * 5 + ph) + kick * .5); o.scale.set(w, w, w); }
  }
  for (let i = 0; i < C.licks.length; i++) {
    const L = C.licks[i], o = L.o, s0 = L.s0, f = 1 + .42 * Math.sin(t * 12.5 + L.ph) + .15 * Math.sin(t * 21 + L.ph * 2);
    o.scale.set(s0[0] * (1.9 - f) * .9 + s0[0] * .1, s0[1] * f * (1 + kick * .4), s0[2] * (1.9 - f) * .9 + s0[2] * .1);
    o.rotation.x = L.r0[0] + Math.sin(t * 6 + L.ph) * .12; o.rotation.z = L.r0[1] + Math.sin(t * 5 + L.ph * 1.3) * .08;
  }
  if (C.coat) writeCoat(C, t);
  if (C.fringe) writeFringe(C, t);
  if (C.orbs.length) {
    const n = Math.max(0, Math.min(9, orbsShown == null ? 9 : orbsShown | 0)), R = .62;
    for (let i = 0; i < 9; i++) { const o = C.orbs[i], a = t * .55 + i / 9 * Math.PI * 2; o.visible = i < n;
      o.position.set(Math.cos(a) * R, 1.5 + Math.sin(a) * R, -.5 + Math.sin(t * 2 + i) * .03); const s = .1 * (1 + .06 * Math.sin(t * 5 + i) + kick * .3); o.scale.set(s, s, s); }
    C.orbRing.rotation.z = -t * .3;
    C.staff.position.y = 1.02 + Math.sin(t * 1.8) * .05; C.staff.rotation.y = t * .6; C.staffTop.rotation.z = t * 1.4;
  }
  stepParticles(C, dt);
}
function writeCoat(C, t) {
  const A = C.coat, p = A.pos, b = A.base, m = A.meta;
  for (let i = 0; i < A.n; i++) {
    const v = m[i * 2], th = m[i * 2 + 1], j = i * 3, back = Math.cos(th) < 0 ? 1 : .45;
    const w = Math.sin(t * 3.2 + th * 3 + v * 4) * .035 * v + Math.sin(t * 5.1 + th * 7) * .012 * v, out = 1 + w / Math.max(.2, Math.hypot(b[j], b[j + 2]));
    p[j] = b[j] * out; p[j + 2] = b[j + 2] * out - v * v * .09 * back * (1 + .3 * Math.sin(t * 2.2)); p[j + 1] = b[j + 1] + v * v * .02 * Math.sin(t * 2.6 + th * 2);
  }
  A.g.attributes.position.needsUpdate = true;
}
function writeFringe(C, t) {
  const F = C.fringe, { n, S, R, perT, pos } = F, P = K.v[0], D = K.v[1], A = K.v[2], B = K.v[3];
  for (let i = 0; i < n; i++) {
    const u = n > 1 ? i / (n - 1) * 2 - 1 : 0, th = Math.PI + u * 1.55, b0 = i * perT;   // around the back half of the hem
    const ox = Math.sin(th), oz = Math.cos(th) * .74, ph = i * 1.37;
    P.set(ox * .49, F.y0 + .04, oz * .49);
    const len = (.5 + .12 * (1 - Math.abs(u))) * (1 + C.kickT * .4), seg = len / (S - 1), r0 = .075 * (1 - .25 * Math.abs(u));
    for (let j = 0; j < S; j++) {
      const s = j / (S - 1), sw = Math.sin(t * 3.4 - j * .7 + ph) * .35 * s;
      // flows down and out, then curls back up like a tail
      D.set(ox * (.5 + s * 1.1) + Math.cos(th) * sw, -1 + s * 2.1, oz * (.5 + s * 1.1) - Math.sin(th) * sw - s * .5).normalize();
      if (j === 0) A.set(0, 0, 1);
      A.addScaledVector(D, -A.dot(D)); if (A.lengthSq() < 1e-8) A.set(1, 0, 0).addScaledVector(D, -D.x);
      A.normalize(); B.crossVectors(D, A);
      const r = r0 * Math.max(.08, (1 - s * .9) * (1 + .1 * Math.sin(t * 9 + j + i)));
      for (let q = 0; q < R; q++) { const al = q / R * Math.PI * 2, ca = Math.cos(al), sa = Math.sin(al), v = (b0 + j * R + q) * 3;
        pos[v] = P.x + (A.x * ca + B.x * sa) * r; pos[v + 1] = P.y + (A.y * ca + B.y * sa) * r; pos[v + 2] = P.z + (A.z * ca + B.z * sa) * r; }
      if (j < S - 1) P.addScaledVector(D, seg);
      else { const v = (b0 + S * R) * 3, tl = r * 2 + .06; pos[v] = P.x + D.x * tl; pos[v + 1] = P.y + D.y * tl; pos[v + 2] = P.z + D.z * tl; }
    }
  }
  F.g.attributes.position.needsUpdate = true;
}
function spawn(Pt, i, kick) {
  const p = Pt.pp, v = Pt.vel, c = Pt.base, j = i * 3, a = Math.random() * Math.PI * 2;
  let r = rnd(.12, .36), y = rnd(.3, 1.9), life = rnd(.4, .75), col = Pt.cols[Math.random() < .55 ? 0 : 1], vx = Math.cos(a) * .25, vy = rnd(1.6, 3), vz = Math.sin(a) * .25, orb = 0;
  switch (Pt.fx) {
    case "spiral": r = rnd(.5, .8); y = rnd(.05, .5); vx = rnd(3, 4.5); vy = rnd(.9, 1.5); vz = 0; life = rnd(1, 1.5); orb = 1; col = Pt.cols[Math.random() < .5 ? 0 : 2]; break;
    case "nature": r = rnd(.5, .85); y = rnd(.05, .6); vx = rnd(2, 3.2); vy = rnd(.6, 1.1); vz = 0; life = rnd(1.2, 1.8); orb = 1; col = Pt.cols[Math.random() < .45 ? 3 : 0]; break;
    case "motes": r = rnd(.4, .95); y = rnd(.2, 2.1); vx = Math.cos(a) * .12; vy = rnd(.15, .35); vz = Math.sin(a) * .12; life = rnd(1.5, 2.4); col = Pt.cols[Math.random() < .6 ? 1 : 0]; break;
  }
  if (kick) { const s = rnd(2.8, 5) * kick; r = .2; y = rnd(.5, 1.6); vx = Math.cos(a) * s; vz = Math.sin(a) * s; vy = rnd(.4, 2.4); life = rnd(.35, .7); orb = 0; col = Pt.cols[1]; }
  p[j] = Math.cos(a) * r; p[j + 1] = y; p[j + 2] = Math.sin(a) * r; v[j] = vx; v[j + 1] = vy; v[j + 2] = vz;
  c[j] = col[0]; c[j + 1] = col[1]; c[j + 2] = col[2]; Pt.life[i] = life; Pt.max[i] = life; Pt.ang[i] = orb ? a : -99; Pt.rad[i] = r;
}
function stepParticles(C, dt) {
  const Pt = C.pts, p = Pt.pp, v = Pt.vel, c = Pt.pc, b = Pt.base, fade = C.fade;
  Pt.acc += dt * Pt.rate * (C.fading ? 0 : 1);
  for (let i = 0; i < Pt.n; i++) {
    const j = i * 3;
    if (Pt.life[i] <= 0) {
      if (Pt.life[i] < 0) { Pt.life[i] += dt; if (Pt.life[i] < 0) { p[j + 1] = -999; c[j] = c[j + 1] = c[j + 2] = 0; continue; } Pt.life[i] = 0; }
      if (Pt.acc >= 1) { Pt.acc -= 1; spawn(Pt, i, 0); } else { p[j + 1] = -999; c[j] = c[j + 1] = c[j + 2] = 0; continue; }
    }
    Pt.life[i] -= dt;
    if (Pt.ang[i] > -90) { Pt.ang[i] += v[j] * dt; const r = Pt.rad[i] * (1 - .35 * (1 - Pt.life[i] / Pt.max[i])); p[j] = Math.cos(Pt.ang[i]) * r; p[j + 2] = Math.sin(Pt.ang[i]) * r; p[j + 1] += v[j + 1] * dt; }
    else { p[j] += v[j] * dt; p[j + 1] += v[j + 1] * dt; p[j + 2] += v[j + 2] * dt; if (Pt.fx === "flame") { v[j] *= 1 - dt * 2; v[j + 2] *= 1 - dt * 2; } }
    if (Pt.life[i] <= 0) { Pt.life[i] = 0; p[j + 1] = -999; c[j] = c[j + 1] = c[j + 2] = 0; continue; }
    const f = Math.sin(Math.PI * (1 - Pt.life[i] / Pt.max[i])) * fade; c[j] = b[j] * f; c[j + 1] = b[j + 1] * f; c[j + 2] = b[j + 2] * f;
  }
  Pt.pts.material.opacity = fade;
  Pt.pg.attributes.position.needsUpdate = true; Pt.pg.attributes.color.needsUpdate = true;
}
function disposeShroud(C) {
  if (C.dead) return; C.dead = true;
  for (const o of C.pieces) o.parent && o.parent.remove(o);
  C.group.parent && C.group.parent.remove(C.group);
  for (const g of C.geos) { g.dispose(); STATS.geoFreed++; }
  for (const m of C.mats) { m.dispose(); STATS.matFreed++; }
  C.pieces.length = 0; C.anim.length = 0; C.licks.length = 0; C.geos.length = 0; C.mats.length = 0; C.orbs.length = 0;
  STATS.disposed++; STATS.live--;
}

/* ============================================================ activation sequence ============================================================ */
// ground shockwave + vertical ring(s) around the body + light pillar + slow fading flash dome. Visual only, no camera.
export function activation(T, parent, mode, pal) {
  const k = kit(T), six = mode === "so6p", coat = MODES[mode] && MODES[mode].look === "coat";
  const B = { mode, mats: [], meshes: [], t: 0, dur: six ? 1.5 : coat ? 1.3 : 1.15, dead: false };
  const mat = (c, op, add) => { const m = new T.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthWrite: false, blending: add === false ? T.NormalBlending : T.AdditiveBlending, side: T.DoubleSide }); m.userData.o0 = op; B.mats.push(m); STATS.mat++; return m; };
  const add = (geo, m, kind, d) => { const o = new T.Mesh(geo, m); o.userData.k = kind; o.userData.d = d || 0; o.renderOrder = 9; o.frustumCulled = false; parent.add(o); B.meshes.push(o); return o; };
  const g1 = add(k.geo.ring, mat(pal.aura, .95), "ground"); g1.rotation.x = -TR; g1.position.y = .06;
  const g2 = add(k.geo.ring, mat(pal.tip, .8), "ground", .18); g2.rotation.x = -TR; g2.position.y = .07;
  const v1 = add(k.geo.torus, mat(pal.flame, .85), "vring"); v1.position.y = 1.05;
  if (coat || six) { const v2 = add(k.geo.torus, mat(pal.rim, .75), "vring", .12); v2.position.y = 1.05; v2.rotation.y = TR; }
  add(k.geo.cylinder, mat(pal.aura, .6), "pillar");
  add(k.geo.sphere, mat(pal.tip, .75), "flash").position.y = 1.05;
  if (six) { const dr = add(k.geo.tline, mat(pal.seal, .9, false), "ground", .3); dr.rotation.x = -TR; dr.position.y = .08; }
  B.tick = (dt) => {
    if (B.dead) return true; B.t += dt; const u0 = B.t / B.dur;
    for (const m of B.meshes) {
      const kk = m.userData.k, d = m.userData.d, mt = m.material, u = Math.max(0, Math.min(1, (u0 - d) / (1 - d))), e = 1 - Math.pow(1 - u, 3);
      if (kk === "ground") { const s = .3 + e * (six ? 4.6 : 3.8); m.scale.set(s, s, s); mt.opacity = mt.userData.o0 * (1 - u); }
      else if (kk === "vring") { const s = .25 + Math.min(1, u * 1.8) * (six ? 1.5 : 1.25); m.scale.set(s, s, s * .4); m.rotation.z = u * 4; mt.opacity = mt.userData.o0 * Math.max(0, 1 - u * 1.3); }
      else if (kk === "pillar") { const s = .5 * (1 - u) + .05; m.scale.set(s, (six ? 4.6 : 3.6) * Math.min(1, u * 3), s); mt.opacity = mt.userData.o0 * (1 - u); }
      else if (kk === "flash") { const s = .4 + Math.sqrt(u) * (six ? 2.1 : 1.6); m.scale.set(s, s * 1.15, s); mt.opacity = mt.userData.o0 * Math.pow(1 - u, 1.6); }   // the slow flash
    }
    if (u0 >= 1) { B.dispose(); return true; } return false;
  };
  B.dispose = () => { if (B.dead) return; B.dead = true; for (const m of B.meshes) m.parent && m.parent.remove(m); for (const m of B.mats) { m.dispose(); STATS.matFreed++; } B.meshes.length = 0; B.mats.length = 0; };
  STATS.bursts++;
  return B;
}

/* ============================================================ hooks on the game's Powers prototype ============================================================ */
const LIVE = new Set();
const FADE_S = .45;
function stateOf(self) { return self.__u81 || (self.__u81 = { sh: null, ghosts: [], bursts: [], mode: null, last: nowMs(), err: 0 }); }
function beastIdOf(self) { try { const pw = self.pw; return pw && pw.beast ? String(pw.beast) : null; } catch (e) { return null; } }
export function wantsMode(self, r) { const f = self.cloak && r ? self.form : null; return f && MODES[f] && !W.__SLup81off ? f : null; }

export function auraHook(self, r, orig, T, opt = {}) {
  const st = stateOf(self); st.last = nowMs(); LIVE.add(st);
  const mode = wantsMode(self, r), prev = st.sh; st.sh = null;
  const model = self.pl && self.pl.model, root = model && model.root;
  let C = null;
  if (mode && root && st.err < 3) {
    const bid = beastIdOf(self);
    try { C = buildShroud(T, { mode, beastId: bid, beast: r, model, low: opt.low ? opt.low() : lowFx(), dot: opt.dot ? opt.dot() : null, t: self.t || 0, pal: opt.pal ? opt.pal(mode, bid, r) : null, extra: opt.extra ? opt.extra(mode, bid, r) : null }); }
    catch (e) { STATS.errors++; st.err++; C = null; try { console.warn("up81 beast mode:", e && e.message); } catch (x) {} }
  }
  let out;
  if (C) { self.tails = []; self.orbMesh = C.orbs.slice(); out = C.group; st.sh = C; C.root = root; }
  else out = orig.call(self, r);
  if (prev) {
    // a different look (or none): fade the old one out; the same mode rebuilt (unrelated visual change): swap at once
    if ((!C || prev.mode !== C.mode) && prev.root === root && root && !prev.dead) { prev.fading = true; prev.fadeT = FADE_S; root.add(prev.group); st.ghosts.push(prev); STATS.ghosts++; }
    else prev.dispose();
  }
  if (C && st.mode !== C.mode) { st.bursts.push(activation(T, root, C.mode, C.pal)); C.kick(C.mode === "so6p" ? 1.3 : 1); }
  st.mode = C ? C.mode : null;
  return out;
}
export function tickHook(self, e) {
  const st = self.__u81; if (!st) return;
  st.last = nowMs();
  const dt = Math.max(0, Math.min(.1, +e || 0)), t = self.t || 0, C = st.sh;
  if (C) { if (self.aura !== C.group && !C.dead) { C.dispose(); st.sh = null; st.mode = null; } else C.tick(dt, t, Math.floor(self.orbs || 0)); }
  for (let i = st.ghosts.length - 1; i >= 0; i--) { const g = st.ghosts[i]; g.fadeT -= dt; g.fade = Math.max(0, g.fadeT / FADE_S); g.tick(dt, t, 9); if (g.fadeT <= 0) { g.dispose(); st.ghosts.splice(i, 1); } }
  for (let i = st.bursts.length - 1; i >= 0; i--) if (st.bursts[i].tick(dt)) st.bursts.splice(i, 1);
}
export function disposeState(st) {
  if (!st) return; st.sh && st.sh.dispose(); st.sh = null;
  for (const g of st.ghosts) g.dispose(); st.ghosts.length = 0;
  for (const b of st.bursts) b.dispose(); st.bursts.length = 0; st.mode = null; LIVE.delete(st);
}
export function sweep(maxIdleMs = 4000) { const n = nowMs(); let k = 0; for (const st of [...LIVE]) if (n - st.last > maxIdleMs) { disposeState(st); k++; } return k; }
export function install(proto, T, opt = {}) {
  if (!proto || !T) return false;
  if (proto.__u81hook) return true;
  const ob = proto.buildAura, ov = proto.updateVisuals;
  if (typeof ob !== "function" || typeof ov !== "function") return false;
  Object.defineProperty(proto, "__u81hook", { value: { ob, ov, opt }, configurable: true });
  proto.buildAura = function (r) { return auraHook(this, r, ob, T, opt); };
  proto.updateVisuals = function (e) { const res = ov.call(this, e); try { tickHook(this, e); } catch (x) { STATS.errors++; STATS.lastError = String(x && x.message || x); try { disposeState(this.__u81); } catch (y) {} this.__u81 = null; } return res; };
  return true;
}
export function uninstall(proto) { const h = proto && proto.__u81hook; if (!h) return false; proto.buildAura = h.ob; proto.updateVisuals = h.ov; delete proto.__u81hook; return true; }

function boot() {
  let tries = 0;
  const go = () => {
    tries++;
    try {
      const g = W.SL && W.SL.game, pw = g && g.powers, ctx = W.__SL2cctx ? W.__SL2cctx() : null;
      if (pw && ctx && ctx.T3) {
        const proto = Object.getPrototypeOf(pw);
        if (install(proto, ctx.T3, { dot: ctx.softDot ? () => ctx.softDot() : null, low: lowFx })) {
          W.SLModeFx = { VER, STATS, MODES, sweep, off: (v) => { W.__SLup81off = !!v; } };
          if (W.setInterval) W.setInterval(() => { try { sweep(); } catch (e) {} }, 2500);
          return;
        }
      }
    } catch (e) {}
    if (tries < 600 && W.setTimeout) W.setTimeout(go, 500);
  };
  go();
}
if (!W.__up81NoBoot && typeof document !== "undefined") boot();
