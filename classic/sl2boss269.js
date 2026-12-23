/* sl2boss269.js - SL2 m269: higher-quality procedural boss and major-enemy models.
   Classic script. Pure three.js (whatever THREE the game hands over through __SL2cctx().T3, or window.THREE).
   Every design here is ORIGINAL to Shinobi Legacy 2: names, lore and colours come from the repo (boss100.js,
   boss107.js, b107_models.js, sl2m2_data.js); silhouettes, armour, weapons and effects are new and deliberately do
   not copy any existing anime/manga/game character, mask, weapon or creature.

   What a model gives you (SL2Boss269.build(T, id, opts)):
     { id, root, bones, update(dt, st), play(clip), hit(), die(), setHp(frac), pulse(kind), setQuality(q), dispose(),
       stats: { meshes, tris } }
     st = { speed, state } (state uses the game's pose names: idle/run/light1/light2/heavy/cast/throw/dodge/block/stunned)
   Look: toon shading (3-step ramp) + a rim light injected with onBeforeCompile, emissive glow parts, additive aura,
   pooled orbiting motes (one Points object, positions updated in place, no per-frame allocation), ability pulse rings,
   health phases (1: >66 %, 2: 33-66 %, 3: <33 %) that light up extra parts and brighten the glow.
   Animation: hierarchical pivots used as bones (no skinning, so no bind-pose cost) driven by procedural clips:
   idle, walk, attack, cast, hit, death. Static parts are merged per bone and material, so a boss costs about 1 draw
   call per (bone x material) instead of one per box.

   In-game wiring (only when the SL2 switch is open, see sl2gfx269.js gate): every 0.5 s it looks for live bosses
   and major enemies in SL.game.enemies and, when graphics are Medium or High, hides the old mesh parts under the
   unit's model root and adds the new model there (tag and HP bar stay). Low graphics, the SL2 switch closed, the kill
   switch or 3 errors put the old mesh back. Nothing here reads or writes saves, the server or the network.
   Kill switch: localStorage.slM269Boss = "0" or window.__slM269Boss = false. */
(function (G) {
  "use strict";
  if (G.SL2Boss269) return;
  var VERSION = "m269-boss-2+m270", TAU = Math.PI * 2;

  /* ------------------------------------------------------------------ designs (data) */
  // col: [main, accent, dark, glow] as hex numbers. Names, colours and lore from the repo.
  var DESIGNS = {
    azure: { name: "The Azure Sovereign", kind: "humanoid", from: "boss100.js", h: 2.25, col: [0x1fb8b0, 0xe6b84a, 0x14161c, 0x6ff7ee],
      lore: "Rimuru clan awakening boss. Sovereign's Seal, Seven Pools Grotto." },
    regent: { name: "The Vermilion Regent", kind: "humanoid", from: "boss107.js", h: 2.35, col: [0xff4a1a, 0xffc24a, 0x2a0c0a, 0xff8a3a],
      lore: "Crimson Throne Rift. Answers only a proven Predator." },
    varek: { name: "Varek, Lord of the Hollow Gate", kind: "humanoid", from: "boss107.js", h: 2.3, col: [0x6a5cff, 0x9fb4ff, 0x101020, 0x8f7bff],
      lore: "Hollow Gate Ruins. Raises shadow soldiers as a veil." },
    seryth: { name: "Seryth, the Pale Archon", kind: "humanoid", from: "boss107.js", h: 2.3, col: [0x7ac8ff, 0xffd56a, 0x1c1e26, 0xbfe8ff], fem: true,
      lore: "Throne of Ash. Wields the Solmourn Crescent." },
    shuraen: { name: "Shuraen, the Ancestral Warlord", kind: "humanoid", from: "boss107.js", h: 2.4, col: [0xff3a1a, 0xff8a5a, 0x1e1c24, 0xff5a2a],
      lore: "Ashen Warlord's Shrine by the Cinder Kilns. The Ancestral Gaze." },
    origin: { name: "THE ORIGIN", kind: "floater", from: "sl2m2_data.js", h: 3.0, col: [0xc9a0ff, 0xffe3a8, 0x120a1c, 0xe2c8ff],
      lore: "The first to touch chakra. The Last Shinobi event." },
    construct: { name: "Origin Construct", kind: "construct", from: "sl2m2.js", h: 2.1, col: [0xc9a0ff, 0x8a6cff, 0x2a2430, 0xd8b8ff],
      lore: "The Origin's constructs; capped, never respawn." },
    rimefang: { name: "Rimefang", kind: "beast", from: "boss107.js", h: 1.5, col: [0xe8eef4, 0x8ad8ff, 0x5a78a8, 0xff2a2a],
      lore: "Frost beast of the far north." },
    rimefang_elder: { name: "Elder Rimefang, the Frozen Maw", kind: "beast", from: "boss107.js", h: 2.6, col: [0xd8e4f0, 0x6ac8ff, 0x3a5a90, 0xff1010], elder: true,
      lore: "Legendary; rare in the north at night." },
    hellhorn: { name: "Hellhorn Brute", kind: "humanoid", from: "boss107.js", h: 2.7, col: [0xc42a22, 0xffd040, 0x2a1214, 0xff7a2a], bulk: 1.45,
      lore: "Rare elite." },
    thornknight: { name: "Crimson Thornknight", kind: "humanoid", from: "boss107.js", h: 2.45, col: [0xb8323a, 0xf0d0c0, 0x3a1418, 0x3aa8ff], bulk: 1.2,
      lore: "Rare elite and event commander." },
    // m270: the six regular enemies from boss107.js (TYPES ronin ... graveseam), same names and colours, new original
    // designs. minor = no aura shell and only a few motes, so a crowd of them stays cheap. Low keeps the old models.
    ronin: { name: "Crimson Band Ronin", kind: "humanoid", from: "boss107.js", h: 2.0, col: [0xb01c1c, 0xe0b040, 0x2a1210, 0xffb0a0], minor: true, enemy: true,
      lore: "Sell-sword of the Crimson Band, the wilds. Two-hit combo with a lunge." },
    skirmisher: { name: "Ember-Tail Skirmisher", kind: "humanoid", from: "boss107.js", h: 1.9, col: [0xd02a3a, 0xe0b04a, 0x2a1418, 0xffb8a8], minor: true, enemy: true, fem: true,
      lore: "Quick raider of the wilds. Fires dart volleys." },
    duelist: { name: "Blackcoat Duelist", kind: "humanoid", from: "boss107.js", h: 2.05, col: [0x2c3040, 0xbfd0ff, 0x5a6070, 0xc8d4ff], minor: true, enemy: true,
      lore: "Far-region swordsman. One long lunging thrust." },
    drifter: { name: "Galehilt Drifter", kind: "humanoid", from: "boss107.js", h: 1.95, col: [0x3aa83a, 0xe8ffe0, 0x1c3a1e, 0xb8f0b0], minor: true, enemy: true,
      lore: "Wanderer of the wilds. Cuts a line of wind blades along the ground." },
    sentinel: { name: "Nightveil Sentinel", kind: "humanoid", from: "boss107.js", h: 2.15, col: [0x9a7aff, 0xd2a640, 0x1e1630, 0xd0c0ff], minor: true, enemy: true,
      lore: "Far-region guard. Opens pools of night under its target." },
    graveseam: { name: "Graveseam Hulk", kind: "humanoid", from: "boss107.js", h: 2.8, col: [0x9ab87a, 0xd8e0a0, 0x34402a, 0xd8f0b0], bulk: 1.6, minor: "elite", enemy: true,
      lore: "Elite brute found anywhere. Sends a crushing ground wave." }
  };
  var IDS = Object.keys(DESIGNS);

  // which in-game unit gets which design (name match first, then flags)
  function designFor(e) {
    if (!e) return null;
    var n = String(e.name || "");
    if (e.b107boss && DESIGNS[e.b107boss]) return e.b107boss;
    if (e.b107type && DESIGNS[e.b107type] && DESIGNS[e.b107type].enemy && lsg("slM270Enemy") !== "0") return e.b107type;
    if (/azure sovereign/i.test(n)) return "azure";
    if (/vermilion regent/i.test(n)) return "regent";
    if (/varek/i.test(n)) return "varek";
    if (/seryth/i.test(n)) return "seryth";
    if (/shuraen/i.test(n)) return "shuraen";
    if (/^the origin$/i.test(n)) return "origin";
    if (e.sl2m2 || /origin construct/i.test(n)) return "construct";
    if (/elder rimefang|frozen maw/i.test(n)) return "rimefang_elder";
    if (/rimefang/i.test(n)) return "rimefang";
    if (/hellhorn/i.test(n)) return "hellhorn";
    if (/thornknight/i.test(n)) return "thornknight";
    if (lsg("slM270Enemy") !== "0") {
      if (/crimson band ronin/i.test(n)) return "ronin";
      if (/ember-?tail skirmisher/i.test(n)) return "skirmisher";
      if (/blackcoat duelist/i.test(n)) return "duelist";
      if (/galehilt drifter/i.test(n)) return "drifter";
      if (/nightveil sentinel/i.test(n)) return "sentinel";
      if (/graveseam hulk/i.test(n)) return "graveseam";
    }
    return null;
  }

  /* ------------------------------------------------------------------ shared resources (per THREE instance) */
  var CACHE = { T: null, geo: {}, mat: {}, ramp: null, n: { geo: 0, mat: 0 } };
  function cacheFor(T) { if (CACHE.T !== T) { CACHE = { T: T, geo: {}, mat: {}, ramp: null, n: { geo: 0, mat: 0 } }; } return CACHE; }
  function shared(x) { if (x) { x.userData = x.userData || {}; x.userData.shared = true; x.userData.keep = true; } return x; }
  function ramp(T) {
    var C = cacheFor(T); if (C.ramp) return C.ramp;
    try {
      var d = new Uint8Array([70, 70, 70, 255, 150, 150, 150, 255, 255, 255, 255, 255]);
      var fmt = T.RGBAFormat, tx = new T.DataTexture(d, 3, 1, fmt);
      tx.minFilter = tx.magFilter = T.NearestFilter; tx.generateMipmaps = false; tx.needsUpdate = true; C.ramp = shared(tx);
    } catch (e) { C.ramp = null; }
    return C.ramp;
  }
  var RIM_KEY = "sl2rim269";
  function addRim(m, color, power, k) {
    m.userData.rim = { c: color, p: power, k: k };
    m.onBeforeCompile = function (sh) {
      sh.uniforms.uRimC = { value: new m.color.constructor(color) }; sh.uniforms.uRimP = { value: power }; sh.uniforms.uRimK = { value: k };
      m.userData.rimU = sh.uniforms;
      sh.fragmentShader = "uniform vec3 uRimC; uniform float uRimP; uniform float uRimK;\n" + sh.fragmentShader.replace("#include <dithering_fragment>",
        "{ vec3 rvV = normalize(vViewPosition); float rimF = pow(1.0 - clamp(abs(dot(normalize(normal), rvV)), 0.0, 1.0), uRimP); gl_FragColor.rgb += uRimC * rimF * uRimK; }\n#include <dithering_fragment>");
    };
    m.customProgramCacheKey = function () { return RIM_KEY; };
  }
  // q: "high" | "medium". kind: toon | glow | metal | dark
  function mat(T, key, color, kind, q, extra) {
    var C = cacheFor(T), k = key + "|" + color + "|" + kind + "|" + q + (extra ? "|" + JSON.stringify(extra) : "");
    if (C.mat[k]) return C.mat[k];
    var m;
    if (kind === "glow") {
      m = new T.MeshBasicMaterial({ color: color, transparent: true, opacity: extra && extra.op != null ? extra.op : .9, blending: T.AdditiveBlending, depthWrite: false, side: extra && extra.ds ? T.DoubleSide : T.FrontSide });
    } else {
      var o = { color: color };
      var r = ramp(T); if (r) o.gradientMap = r;
      m = T.MeshToonMaterial ? new T.MeshToonMaterial(o) : new T.MeshLambertMaterial({ color: color });
      if (extra && extra.em) { m.emissive = new T.Color(extra.em); m.emissiveIntensity = extra.ei || 1; }
      if (extra && extra.ds) m.side = T.DoubleSide;
      if (q === "high") addRim(m, extra && extra.rim != null ? extra.rim : 0xffffff, kind === "metal" ? 2.2 : 3.0, kind === "metal" ? .55 : kind === "dark" ? .45 : .35);
    }
    m.name = "sl2b269:" + key; C.mat[k] = shared(m); C.n.mat++;
    return m;
  }
  function segs(n, q) { return Math.max(3, Math.round(n * (q === "high" ? 1 : .6))); }
  function geo(T, spec, q) {
    var C = cacheFor(T), k = spec.join(",") + "|" + q;
    if (C.geo[k]) return C.geo[k];
    var g, t = spec[0];
    if (t === "box") g = new T.BoxGeometry(spec[1], spec[2], spec[3]);
    else if (t === "sph") g = new T.SphereGeometry(spec[1], segs(spec[2] || 14, q), segs(spec[3] || 10, q));
    else if (t === "cone") g = new T.ConeGeometry(spec[1], spec[2], segs(spec[3] || 8, q));
    else if (t === "cyl") g = new T.CylinderGeometry(spec[1], spec[2], spec[3], segs(spec[4] || 12, q), 1, !!spec[5]);
    else if (t === "tor") g = new T.TorusGeometry(spec[1], spec[2], segs(spec[3] || 6, q), segs(spec[4] || 24, q), spec[5] || TAU);
    else if (t === "ico") g = new T.IcosahedronGeometry(spec[1], q === "high" ? (spec[2] || 0) : 0);
    else if (t === "oct") g = new T.OctahedronGeometry(spec[1], 0);
    else if (t === "ring") g = new T.RingGeometry(spec[1], spec[2], segs(spec[3] || 32, q));
    else if (t === "lathe") { var P = []; for (var i = 0; i < spec[1].length; i += 2) P.push(new T.Vector2(spec[1][i], spec[1][i + 1])); g = new T.LatheGeometry(P, segs(spec[2] || 12, q)); }
    else g = new T.BoxGeometry(.1, .1, .1);
    C.geo[k] = shared(g); C.n.geo++;
    return g;
  }

  /* ------------------------------------------------------------------ merge static parts per (bone, material) */
  function mergeInto(T, bone, parts, key) {
    // parts: [{ g, m, p:[x,y,z], r:[x,y,z], s:[x,y,z] }] all in bone space; returns meshes added
    var byMat = new Map(), out = [], dummy = new T.Object3D();
    for (var i = 0; i < parts.length; i++) { var a = parts[i], L = byMat.get(a.m); if (!L) byMat.set(a.m, L = []); L.push(a); }
    byMat.forEach(function (L, m) {
      if (L.length === 1) { out.push(place(T, bone, L[0])); return; }
      var ck = key ? key + "|" + bone.name + "|" + (m.name || m.uuid) : null, C0 = cacheFor(T);
      if (ck && C0.geo[ck]) { var me0 = new T.Mesh(C0.geo[ck], m); me0.castShadow = true; me0.userData.sl2b269 = 1; bone.add(me0); out.push(me0); return; }
      var pos = [], nor = [], tot = 0, chunks = [];
      for (var j = 0; j < L.length; j++) {
        var a = L[j], gg = a.g.index ? a.g.toNonIndexed() : a.g.clone();
        dummy.position.set(a.p[0], a.p[1], a.p[2]); dummy.rotation.set(a.r[0], a.r[1], a.r[2]); dummy.scale.set(a.s[0], a.s[1], a.s[2]); dummy.updateMatrix();
        gg.applyMatrix4(dummy.matrix);
        if (!gg.attributes.normal) gg.computeVertexNormals();
        chunks.push(gg); tot += gg.attributes.position.array.length;
      }
      var P = new Float32Array(tot), N = new Float32Array(tot), o = 0;
      for (var c = 0; c < chunks.length; c++) { var pa = chunks[c].attributes.position.array, na = chunks[c].attributes.normal.array; P.set(pa, o); N.set(na, o); o += pa.length; chunks[c].dispose && chunks[c].dispose(); }
      var bg = new T.BufferGeometry(); bg.setAttribute("position", new T.BufferAttribute(P, 3)); bg.setAttribute("normal", new T.BufferAttribute(N, 3));
      bg.computeBoundingSphere && bg.computeBoundingSphere(); if (ck) { C0.geo[ck] = shared(bg); C0.n.geo++; } else bg.userData = { own269: true };
      var me = new T.Mesh(bg, m); me.castShadow = true; me.userData.sl2b269 = 1; bone.add(me); out.push(me);
    });
    return out;
  }
  function place(T, parent, a) {
    var me = new T.Mesh(a.g, a.m); me.position.set(a.p[0], a.p[1], a.p[2]); me.rotation.set(a.r[0], a.r[1], a.r[2]); me.scale.set(a.s[0], a.s[1], a.s[2]);
    me.castShadow = true; me.userData.sl2b269 = 1; parent.add(me); return me;
  }

  /* ------------------------------------------------------------------ builder context */
  function Builder(T, q, D) {
    this.T = T; this.q = q; this.D = D; this.parts = new Map(); this.bones = {}; this.live = []; this.glow = []; this.phaseParts = [[], [], [], []];
    this.root = new T.Group(); this.root.name = "sl2b269:" + D.name; this.root.userData.sl2b269 = 1;
  }
  Builder.prototype.bone = function (name, parent, x, y, z) {
    var b = new this.T.Group(); b.name = name; b.position.set(x || 0, y || 0, z || 0); (parent ? this.bones[parent] : this.root).add(b);
    b.userData.base = { x: 0, y: 0, z: 0, py: b.position.y }; this.bones[name] = b; return b;
  };
  // static part (merged later)
  Builder.prototype.p = function (bone, m, spec, x, y, z, rx, ry, rz, sx, sy, sz) {
    var L = this.parts.get(bone); if (!L) this.parts.set(bone, L = []);
    L.push({ g: geo(this.T, spec, this.q), m: m, p: [x || 0, y || 0, z || 0], r: [rx || 0, ry || 0, rz || 0], s: [sx == null ? 1 : sx, sy == null ? (sx == null ? 1 : sx) : sy, sz == null ? (sx == null ? 1 : sx) : sz] });
  };
  // live part (own mesh, animated or phase-toggled)
  Builder.prototype.l = function (bone, m, spec, x, y, z, rx, ry, rz, sx, sy, sz) {
    var a = { g: geo(this.T, spec, this.q), m: m, p: [x || 0, y || 0, z || 0], r: [rx || 0, ry || 0, rz || 0], s: [sx == null ? 1 : sx, sy == null ? (sx == null ? 1 : sx) : sy, sz == null ? (sx == null ? 1 : sx) : sz] };
    var me = place(this.T, typeof bone === "string" ? this.bones[bone] : bone, a); this.live.push(me); return me;
  };
  Builder.prototype.grp = function (bone, x, y, z) { var g = new this.T.Group(); g.position.set(x || 0, y || 0, z || 0); (typeof bone === "string" ? this.bones[bone] : bone).add(g); return g; };
  Builder.prototype.phase = function (n, o) { this.phaseParts[n].push(o); o.visible = false; return o; };
  Builder.prototype.finish = function () {
    var T = this.T, self = this;
    this.parts.forEach(function (L, bn) { mergeInto(T, self.bones[bn], L, self.D.enemy ? "m270:" + self.D.name + "|" + self.q : null); });
    this.parts.clear();
  };

  /* ------------------------------------------------------------------ rigs */
  function humanRig(B, h, bulk, fem) {
    var s = h / 2.0, w = (fem ? .9 : 1) * (bulk || 1);
    B.bone("hips", null, 0, 1.0 * s, 0);
    B.bone("spine", "hips", 0, .12 * s, 0); B.bone("chest", "spine", 0, .3 * s, 0); B.bone("neck", "chest", 0, .34 * s, 0); B.bone("head", "neck", 0, .1 * s, 0);
    for (var k = -1; k <= 1; k += 2) {
      var sd = k < 0 ? "L" : "R";
      B.bone("sh" + sd, "chest", k * .27 * s * w, .26 * s, 0); B.bone("el" + sd, "sh" + sd, 0, -.34 * s, 0); B.bone("hd" + sd, "el" + sd, 0, -.32 * s, 0);
      B.bone("th" + sd, "hips", k * .12 * s * w, -.02 * s, 0); B.bone("kn" + sd, "th" + sd, 0, -.47 * s, 0); B.bone("ft" + sd, "kn" + sd, 0, -.46 * s, 0);
    }
    return s;
  }
  // a plain body every humanoid design dresses over (limbs tapered, joints rounded)
  function humanBody(B, s, skin, cloth, bulk, fem) {
    var w = (fem ? .88 : 1) * (bulk || 1);
    B.p("hips", cloth, ["cyl", .17 * w, .15 * w, .22, 12], 0, 0, 0, 0, 0, 0, s, s, s * .8);
    B.p("spine", cloth, ["cyl", .19 * w, .16 * w, .3, 12], 0, .15 * s, 0, 0, 0, 0, s, s, s * .75);
    B.p("chest", cloth, ["lathe", [.0, -.02, .2 * w, 0, .25 * w, .16, .22 * w, .3, .1, .36], 14], 0, 0, 0, 0, 0, 0, s, s, s * .72);
    B.p("neck", skin, ["cyl", .06, .07, .12, 8], 0, .02 * s, 0, 0, 0, 0, s);
    B.p("head", skin, ["sph", .13, 16, 12], 0, .13 * s, .01, 0, 0, 0, s * .95, s * 1.08, s);
    for (var k = -1; k <= 1; k += 2) {
      var sd = k < 0 ? "L" : "R";
      B.p("sh" + sd, cloth, ["sph", .085 * w, 10, 8], 0, 0, 0, 0, 0, 0, s);
      B.p("sh" + sd, cloth, ["cyl", .075 * w, .06 * w, .32, 10], 0, -.17 * s, 0, 0, 0, 0, s);
      B.p("el" + sd, cloth, ["cyl", .06 * w, .048 * w, .3, 10], 0, -.15 * s, 0, 0, 0, 0, s);
      B.p("hd" + sd, skin, ["box", .08, .1, .05], 0, -.05 * s, 0, 0, 0, 0, s * w);
      B.p("th" + sd, cloth, ["cyl", .095 * w, .07 * w, .46, 10], 0, -.23 * s, 0, 0, 0, 0, s);
      B.p("kn" + sd, cloth, ["cyl", .07 * w, .055 * w, .44, 10], 0, -.22 * s, 0, 0, 0, 0, s);
      B.p("ft" + sd, cloth, ["box", .1, .07, .22], 0, -.02 * s, .05 * s, 0, 0, 0, s * w);
    }
  }

  /* ------------------------------------------------------------------ the designs (dress) */
  var DRESS = {};
  // The Azure Sovereign: a tide-robed monarch. A tall layered robe that falls like water into a flared hem, a gold
  // circlet that holds a slowly orbiting crown of seven droplets (the Seven Pools), and a seal-disc sceptre.
  DRESS.azure = function (B, D, M, s) {
    var c = D.col;
    humanBody(B, s, M.skin, M.dark);
    B.p("chest", M.dark, ["box", .44, .4, .28], 0, .18 * s, 0, 0, 0, 0, s);
    B.p("chest", M.main, ["box", .1, .42, .02], 0, .18 * s, .145 * s, 0, 0, 0, s);
    for (var k = -1; k <= 1; k += 2) {
      B.p("chest", M.acc, ["tor", .14, .018, 6, 18, Math.PI], k * .2 * s, .34 * s, 0, 0, k * Math.PI / 2, 0, s); // shoulder arcs
      B.p("sh" + (k < 0 ? "L" : "R"), M.main, ["sph", .12, 12, 8], 0, .02 * s, 0, 0, 0, 0, s * 1.1, s * .8, s * 1.1);
      B.p("el" + (k < 0 ? "L" : "R"), M.main, ["cone", .13, .34, 10], 0, -.3 * s, 0, 0, 0, 0, s); // flared sleeves
    }
    // the robe: three stacked flared skirts (wave tiers)
    B.p("hips", M.dark, ["cyl", .22, .42, .7, 18, 1], 0, -.38 * s, 0, 0, 0, 0, s);
    B.p("hips", M.main, ["cyl", .3, .52, .5, 18, 1], 0, -.66 * s, 0, 0, 0, 0, s);
    B.p("hips", M.glowS, ["tor", .52, .012, 4, 32], 0, -.91 * s, 0, Math.PI / 2, 0, 0, s);
    B.p("hips", M.acc, ["tor", .3, .02, 4, 24], 0, -.12 * s, 0, Math.PI / 2, 0, 0, s);
    // hair: swept-back teal plates
    for (var i = 0; i < 7; i++) { var a = -1.2 + i * .4; B.p("head", M.main, ["cone", .05, .3, 5], Math.sin(a) * .1 * s, .2 * s, -.08 * s, -1.9, 0, a * .4, s); }
    B.p("head", M.acc, ["tor", .14, .014, 4, 24], 0, .2 * s, 0, Math.PI / 2 - .2, 0, 0, s); // circlet
    B.p("head", M.eye, ["sph", .018, 8, 6], -.045 * s, .14 * s, .115 * s); B.p("head", M.eye, ["sph", .018, 8, 6], .045 * s, .14 * s, .115 * s);
    // crown of seven droplets (live, orbiting)
    var crown = B.grp("head", 0, .36 * s, 0); B.H.crown = crown;
    for (var j = 0; j < 7; j++) { var d = B.l(crown, M.glow, ["sph", .045, 10, 8], Math.cos(j / 7 * TAU) * .2 * s, 0, Math.sin(j / 7 * TAU) * .2 * s, 0, 0, 0, s, s * 1.4, s); if (j >= 5) B.phase(2, d); }
    // sceptre: a staff topped by a flat seal disc (Sovereign's Seal)
    var st = B.grp("hdR", 0, -.08 * s, .02); st.rotation.x = Math.PI / 2; B.H.weapon = st;
    B.l(st, M.acc, ["cyl", .02, .022, 1.5, 8], 0, .2 * s, 0, 0, 0, 0, s);
    B.l(st, M.main, ["cyl", .16, .16, .03, 20], 0, .98 * s, 0, Math.PI / 2, 0, 0, s);
    B.H.seal = B.l(st, M.glow, ["ring", .07, .14, 24], 0, .98 * s, .02, 0, 0, 0, s);
    // phase 3: water wings (two arcs of droplets behind the back)
    var wing = B.phase(3, B.grp("chest", 0, .2 * s, -.2 * s)); B.H.wing = wing;
    for (var w = 0; w < 10; w++) { var kk = w < 5 ? -1 : 1, t = (w % 5) / 4; B.l(wing, M.glow, ["sph", .05, 8, 6], kk * (.2 + t * .5) * s, (.25 * Math.sin(t * Math.PI) + t * .2) * s, -t * .1 * s, 0, 0, 0, s); }
  };
  // The Vermilion Regent: a brazier king. Tall crimson tabard over dark plate, cage gauntlets with live embers inside,
  // a furnace ring standing behind the shoulders with ember petals, and a crown of floating shards.
  DRESS.regent = function (B, D, M, s) {
    humanBody(B, s, M.skin, M.dark);
    B.p("chest", M.dark, ["box", .48, .42, .3], 0, .18 * s, 0, 0, 0, 0, s);
    B.p("chest", M.main, ["box", .3, .74, .03], 0, -.05 * s, .16 * s, 0, 0, 0, s); // tabard front
    B.p("hips", M.main, ["box", .3, .7, .03], 0, -.35 * s, .17 * s, -.05, 0, 0, s);
    B.p("hips", M.main, ["box", .36, .8, .03], 0, -.38 * s, -.17 * s, .08, 0, 0, s);
    B.p("chest", M.acc, ["box", .5, .04, .32], 0, -.02 * s, 0, 0, 0, 0, s);
    for (var k = -1; k <= 1; k += 2) {
      var sd = k < 0 ? "L" : "R";
      B.p("sh" + sd, M.dark, ["sph", .14, 12, 8], 0, .03 * s, 0, 0, 0, 0, s * 1.2, s * .8, s * 1.2);
      for (var i = 0; i < 3; i++) B.p("sh" + sd, M.acc, ["cone", .03, .16, 4], k * (.08 + i * .03) * s, .1 * s, (-.06 + i * .06) * s, 0, 0, -k * .6, s);
      // brazier cage gauntlet: four bars around a glowing core
      for (var b = 0; b < 4; b++) { var a = b / 4 * TAU; B.p("el" + sd, M.acc, ["box", .015, .2, .015], Math.cos(a) * .075 * s, -.22 * s, Math.sin(a) * .075 * s, 0, 0, 0, s); }
      B.p("el" + sd, M.acc, ["tor", .075, .012, 4, 16], 0, -.12 * s, 0, Math.PI / 2, 0, 0, s);
      B.H["ember" + sd] = B.l("el" + sd, M.glow, ["ico", .05, 1], 0, -.22 * s, 0, 0, 0, 0, s);
    }
    for (var h = 0; h < 6; h++) { var aa = -1 + h * .4; B.p("head", M.dark, ["cone", .05, .22, 5], Math.sin(aa) * .1 * s, .19 * s, -.05 * s, -1.4, 0, aa * .5, s); }
    B.p("head", M.eye, ["sph", .02, 8, 6], -.045 * s, .14 * s, .115 * s); B.p("head", M.eye, ["sph", .02, 8, 6], .045 * s, .14 * s, .115 * s);
    // furnace ring behind the shoulders with ember petals (live: spins)
    var ring = B.grp("chest", 0, .32 * s, -.26 * s); B.H.halo = ring;
    B.l(ring, M.acc, ["tor", .42, .025, 6, 36], 0, 0, 0, 0, 0, 0, s);
    for (var p = 0; p < 10; p++) { var pa = p / 10 * TAU, pe = B.l(ring, M.glow, ["cone", .045, .16, 4], Math.cos(pa) * .48 * s, Math.sin(pa) * .48 * s, 0, 0, 0, pa - Math.PI / 2, s); if (p % 2) B.phase(2, pe); }
    // floating crown shards
    var cr = B.grp("head", 0, .34 * s, 0); B.H.crown = cr;
    for (var c = 0; c < 5; c++) { var ca = c / 5 * TAU; B.l(cr, M.acc, ["oct", .05], Math.cos(ca) * .16 * s, 0, Math.sin(ca) * .16 * s, 0, 0, 0, s * .7, s * 1.6, s * .7); }
    B.phase(3, B.l("chest", M.aura, ["sph", .7, 16, 12], 0, 0, 0, 0, 0, 0, s * 1.2, s * 1.6, s * 1.2));
  };
  // Varek: the keeper of a gate he carries. A tall hooded figure in layered night-plate; on his back an upright arch
  // frame with a violet void that swirls brighter each phase; chain sashes; two short hooked blades.
  DRESS.varek = function (B, D, M, s) {
    humanBody(B, s, M.skin, M.dark);
    B.p("chest", M.dark, ["box", .46, .44, .3], 0, .17 * s, 0, 0, 0, 0, s);
    for (var i = 0; i < 4; i++) B.p("chest", i % 2 ? M.main : M.dark, ["box", .48, .03, .31], 0, (.02 + i * .1) * s, 0, 0, 0, 0, s);
    B.p("hips", M.dark, ["cyl", .2, .38, .7, 16, 1], 0, -.37 * s, 0, 0, 0, 0, s);
    // hood (open cone) and a faceless dark visor with two violet slits
    B.p("head", M.dark, ["cone", .2, .42, 12, 1], 0, .2 * s, -.03 * s, -.15, 0, 0, s);
    B.p("head", M.black, ["box", .2, .12, .04], 0, .13 * s, .11 * s, 0, 0, 0, s);
    B.p("head", M.eye, ["box", .05, .012, .01], -.045 * s, .145 * s, .133 * s); B.p("head", M.eye, ["box", .05, .012, .01], .045 * s, .145 * s, .133 * s);
    for (var k = -1; k <= 1; k += 2) {
      var sd = k < 0 ? "L" : "R";
      B.p("sh" + sd, M.dark, ["box", .2, .1, .24], k * .02 * s, .06 * s, 0, 0, 0, -k * .25, s);
      B.p("sh" + sd, M.main, ["box", .21, .02, .25], k * .02 * s, .1 * s, 0, 0, 0, -k * .25, s);
      // chain sash links
      for (var c = 0; c < 5; c++) B.p("chest", M.acc, ["tor", .025, .006, 4, 10], k * (.15 - c * .04) * s, (.32 - c * .08) * s, .16 * s, 0, c % 2 ? Math.PI / 2 : 0, 0, s);
      // hooked short blade
      var bl = B.grp("hd" + sd, 0, -.06 * s, .02); bl.rotation.x = Math.PI / 2;
      B.l(bl, M.black, ["box", .03, .1, .03], 0, 0, 0, 0, 0, 0, s);
      B.l(bl, M.dark, ["box", .012, .42, .06], 0, .26 * s, 0, 0, 0, 0, s);
      B.l(bl, M.glowS, ["box", .006, .4, .012], .008, .26 * s, .03 * s, 0, 0, 0, s);
      B.l(bl, M.dark, ["cone", .03, .12, 4], 0, .48 * s, .04 * s, -.9, 0, 0, s);
      if (k > 0) B.H.weapon = bl;
    }
    // the gate on his back
    var gate = B.grp("chest", 0, .32 * s, -.22 * s); B.H.gate = gate;
    B.l(gate, M.dark, ["box", .06, .9, .06], -.28 * s, 0, 0, 0, 0, 0, s); B.l(gate, M.dark, ["box", .06, .9, .06], .28 * s, 0, 0, 0, 0, 0, s);
    B.l(gate, M.dark, ["tor", .28, .035, 6, 20, Math.PI], 0, .45 * s, 0, 0, 0, 0, s);
    B.l(gate, M.main, ["box", .7, .05, .08], 0, -.45 * s, 0, 0, 0, 0, s);
    B.H.void = B.l(gate, M.void, ["cyl", .26, .26, .01, 24], 0, .12 * s, -.01, Math.PI / 2, 0, 0, s, s * 1.75, s);
    B.H.swirl = B.l(gate, M.glow, ["ring", .05, .22, 24], 0, .12 * s, .01, 0, 0, 0, s, s * 1.7, s);
    B.phase(2, B.l(gate, M.glowS, ["tor", .34, .01, 4, 30], 0, .12 * s, .02, 0, 0, 0, s, s * 1.5, s));
    B.phase(3, B.l("chest", M.aura, ["sph", .7, 16, 12], 0, 0, 0, 0, 0, 0, s * 1.2, s * 1.6, s * 1.2));
  };
  // Seryth: a pale archon in ash-grey and black with gold filigree; a halo broken into three crescent arcs that turn
  // independently, a long split mantle, and the Solmourn Crescent (her repo weapon) as a gold sun-halberd.
  DRESS.seryth = function (B, D, M, s) {
    humanBody(B, s, M.skin, M.dark, 1, true);
    B.p("chest", M.dark, ["box", .38, .4, .26], 0, .18 * s, 0, 0, 0, 0, s);
    B.p("chest", M.acc, ["cone", .07, .2, 3], 0, .2 * s, .14 * s, Math.PI, 0, 0, s);
    for (var k = -1; k <= 1; k += 2) {
      var sd = k < 0 ? "L" : "R";
      B.p("sh" + sd, M.ash, ["sph", .12, 12, 8], 0, .03 * s, 0, 0, 0, 0, s * 1.1, s * .7, s * 1.2);
      B.p("sh" + sd, M.acc, ["tor", .1, .01, 4, 16, Math.PI], 0, .05 * s, 0, 0, Math.PI / 2, 0, s);
      // split mantle panels (front open), gold edge
      B.p("chest", M.ash, ["box", .2, 1.2, .025], k * .14 * s, -.35 * s, -.17 * s, .1, 0, k * .08, s);
      B.p("chest", M.acc, ["box", .02, 1.2, .03], k * .24 * s, -.35 * s, -.17 * s, .1, 0, k * .08, s);
    }
    B.p("hips", M.dark, ["cyl", .18, .3, .66, 16, 1], 0, -.35 * s, 0, 0, 0, 0, s);
    // pale swept hair: long back plates
    for (var i = 0; i < 6; i++) B.p("head", M.main, ["box", .05, .46, .03], (-.1 + i * .04) * s, -.02 * s, -.11 * s, .12, 0, 0, s);
    B.p("head", M.main, ["sph", .14, 12, 8], 0, .17 * s, -.02 * s, 0, 0, 0, s, s * .7, s);
    B.p("head", M.eye, ["sph", .016, 8, 6], -.045 * s, .14 * s, .115 * s); B.p("head", M.eye, ["sph", .016, 8, 6], .045 * s, .14 * s, .115 * s);
    // broken halo: three arcs
    var halo = B.grp("head", 0, .2 * s, -.2 * s); B.H.halo = halo; B.H.arcs = [];
    for (var a = 0; a < 3; a++) { var g = B.grp(halo, 0, 0, 0); g.rotation.z = a / 3 * TAU; B.H.arcs.push(g); var arc = B.l(g, M.glow, ["tor", .3, .016, 4, 20, TAU / 3 - .25], 0, 0, 0, 0, 0, 0, s); if (a === 2) B.phase(2, g); }
    // Solmourn Crescent: gold haft, sun disc, steel crescent (flattened torus arc), leaf spear tip
    var w = B.grp("hdR", 0, -.08 * s, .02); w.rotation.x = Math.PI / 2; B.H.weapon = w;
    B.l(w, M.acc, ["cyl", .022, .022, 1.9, 8], 0, .3 * s, 0, 0, 0, 0, s);
    B.l(w, M.acc, ["cyl", .1, .1, .04, 18], 0, 1.2 * s, 0, Math.PI / 2, 0, 0, s);
    B.l(w, M.steel, ["tor", .3, .04, 4, 18, Math.PI * .9], .08 * s, 1.2 * s, 0, 0, 0, -Math.PI * .45, s, s, s * .3);
    B.l(w, M.steel, ["cone", .045, .3, 4], 0, 1.42 * s, 0, 0, 0, 0, s, s, s * .3);
    B.H.sun = B.l(w, M.glow, ["ring", .02, .08, 18], 0, 1.2 * s, .025, 0, 0, 0, s);
    B.phase(3, B.l("chest", M.aura, ["sph", .7, 16, 12], 0, 0, 0, 0, 0, 0, s * 1.2, s * 1.6, s * 1.2));
  };
  // Shuraen: an ancestral warlord in dark iron lamellar with ember-lit seams; a broad crested helm with swept wings,
  // a hexagonal gaze sigil that opens on his brow, ember banner-poles on his back that light up per phase, and a long
  // straight-backed glaive (not a katana).
  DRESS.shuraen = function (B, D, M, s) {
    humanBody(B, s, M.skin, M.dark, 1.12);
    // lamellar: rows of small plates with ember seam lines
    for (var r = 0; r < 5; r++) { B.p("chest", M.dark, ["box", .52, .07, .32], 0, (-.02 + r * .085) * s, 0, 0, 0, 0, s); B.p("chest", M.seam, ["box", .53, .01, .325], 0, (.015 + r * .085) * s, 0, 0, 0, 0, s); }
    for (var t = 0; t < 7; t++) { var a = (t - 3) / 7 * 2.6; B.p("hips", t % 2 ? M.dark : M.main, ["box", .17, .38, .03], Math.sin(a) * .26 * s, -.24 * s, Math.cos(a) * .2 * s, .15 * Math.cos(a), a, 0, s); }
    for (var k = -1; k <= 1; k += 2) {
      var sd = k < 0 ? "L" : "R";
      for (var l = 0; l < 3; l++) B.p("sh" + sd, l === 1 ? M.main : M.dark, ["box", .26, .06, .3], k * .05 * s, (.08 - l * .07) * s, 0, 0, 0, -k * (.35 + l * .08), s);
      B.p("el" + sd, M.dark, ["cyl", .07, .065, .2, 8], 0, -.18 * s, 0, 0, 0, 0, s);
    }
    // helm: rounded bowl, wide neck flare, two swept side wings and a flat crest plate (no horns, no mask)
    B.p("head", M.dark, ["sph", .16, 14, 10], 0, .17 * s, -.01, 0, 0, 0, s, s * .8, s);
    B.p("head", M.dark, ["cyl", .16, .26, .1, 14, 1], 0, .08 * s, -.03 * s, .25, 0, 0, s);
    for (var k2 = -1; k2 <= 1; k2 += 2) B.p("head", M.main, ["box", .22, .03, .08], k2 * .2 * s, .23 * s, -.02 * s, 0, 0, k2 * .5, s);
    B.p("head", M.acc, ["box", .12, .1, .015], 0, .27 * s, .12 * s, -.2, 0, 0, s);
    // gaze sigil (hexagon with six radial slits), hidden until he casts the Gaze
    var gz = B.grp("head", 0, .2 * s, .145 * s); B.H.gaze = gz; gz.visible = false;
    B.l(gz, M.glow, ["ring", .03, .05, 6], 0, 0, 0, 0, 0, 0, s);
    for (var g2 = 0; g2 < 6; g2++) { var ga = g2 / 6 * TAU; B.l(gz, M.glowS, ["box", .006, .03, .004], Math.cos(ga) * .065 * s, Math.sin(ga) * .065 * s, 0, 0, 0, ga + Math.PI / 2, s); }
    B.p("head", M.eye, ["box", .04, .01, .01], -.045 * s, .13 * s, .125 * s); B.p("head", M.eye, ["box", .04, .01, .01], .045 * s, .13 * s, .125 * s);
    // banner poles (three; 2nd and 3rd appear with the phases)
    var bp = B.grp("chest", 0, .3 * s, -.2 * s); B.H.banners = [];
    for (var b = 0; b < 3; b++) { var pg = B.grp(bp, (b - 1) * .2 * s, 0, 0); pg.rotation.z = (b - 1) * -.2; B.l(pg, M.dark, ["cyl", .015, .015, 1.0, 6], 0, .4 * s, 0, 0, 0, 0, s); var fl = B.l(pg, M.glow, ["box", .2, .32, .01], .11 * s, .7 * s, 0, 0, 0, 0, s); B.H.banners.push(fl); if (b === 0) B.phase(2, pg); if (b === 2) B.phase(3, pg); }
    // glaive: long haft, a straight single-edged head with a notch
    var w = B.grp("hdR", 0, -.08 * s, .02); w.rotation.x = Math.PI / 2; B.H.weapon = w;
    B.l(w, M.dark, ["cyl", .022, .022, 1.6, 8], 0, .25 * s, 0, 0, 0, 0, s);
    B.l(w, M.main, ["box", .07, .05, .07], 0, 1.05 * s, 0, 0, 0, 0, s);
    B.l(w, M.steel, ["box", .012, .5, .09], 0, 1.33 * s, .02 * s, 0, 0, 0, s);
    B.l(w, M.glowS, ["box", .014, .48, .012], 0, 1.33 * s, .065 * s, 0, 0, 0, s);
    B.phase(3, B.l("chest", M.aura, ["sph", .7, 16, 12], 0, 0, 0, 0, 0, 0, s * 1.25, s * 1.6, s * 1.25));
  };
  // Hellhorn Brute: hunched crimson elite with a ridge of short back plates, a single forward-curved brow ridge with two
  // small swept horns, stone knuckle-guards and glowing cracks that open as it weakens.
  DRESS.hellhorn = function (B, D, M, s) {
    humanBody(B, s, M.main, M.main, 1.45);
    B.bones.chest.rotation.x = .25; B.bones.chest.userData.base.x = .25;
    B.p("chest", M.main, ["sph", .32, 14, 10], 0, .2 * s, 0, 0, 0, 0, s * 1.1, s * .9, s * .85);
    for (var i = 0; i < 5; i++) B.p("chest", M.dark, ["cone", .07, .2, 4], 0, (.42 - i * .1) * s, -.24 * s, -1.2, 0, 0, s);
    B.p("head", M.dark, ["box", .28, .06, .1], 0, .18 * s, .08 * s, -.3, 0, 0, s);
    for (var k = -1; k <= 1; k += 2) {
      B.p("head", M.horn, ["cone", .035, .2, 5], k * .12 * s, .24 * s, .02 * s, -.6, 0, -k * .9, s);
      B.p("hd" + (k < 0 ? "L" : "R"), M.dark, ["ico", .09, 0], 0, -.06 * s, 0, 0, 0, 0, s);
      B.p("sh" + (k < 0 ? "L" : "R"), M.main, ["sph", .14, 10, 8], 0, 0, 0, 0, 0, 0, s);
    }
    B.p("hips", M.dark, ["box", .44, .22, .3], 0, -.12 * s, 0, 0, 0, 0, s);
    B.p("head", M.eye, ["sph", .022, 8, 6], -.045 * s, .14 * s, .12 * s); B.p("head", M.eye, ["sph", .022, 8, 6], .045 * s, .14 * s, .12 * s);
    var cr = B.grp("chest", 0, .2 * s, .2 * s); for (var c = 0; c < 4; c++) B.phase(c < 2 ? 2 : 3, B.l(cr, M.glow, ["box", .012, .2, .01], (-.12 + c * .08) * s, 0, 0, 0, 0, (c - 1.5) * .4, s));
  };
  // Crimson Thornknight: a commander in rose-red plate with bone-white trims; a tall closed helm with a single vertical
  // light slit and a fan crest; a kite shield and a heavy straight blade; a cloak of layered petal plates.
  DRESS.thornknight = function (B, D, M, s) {
    humanBody(B, s, M.dark, M.main, 1.2);
    B.p("chest", M.main, ["box", .5, .44, .32], 0, .18 * s, 0, 0, 0, 0, s);
    for (var i = 0; i < 3; i++) B.p("chest", M.acc, ["box", .52, .02, .33], 0, (.02 + i * .14) * s, 0, 0, 0, 0, s);
    B.p("head", M.main, ["cyl", .14, .15, .32, 12], 0, .16 * s, 0, 0, 0, 0, s);
    B.p("head", M.eye, ["box", .012, .14, .01], 0, .16 * s, .15 * s, 0, 0, 0, s);
    for (var f = 0; f < 5; f++) B.p("head", M.acc, ["box", .015, .2, .1], 0, .36 * s, (-.1 + f * .05) * s, (f - 2) * .3, 0, 0, s);
    for (var k = -1; k <= 1; k += 2) { var sd = k < 0 ? "L" : "R"; B.p("sh" + sd, M.main, ["sph", .15, 12, 8], 0, .03 * s, 0, 0, 0, 0, s * 1.2, s * .8, s * 1.2); B.p("sh" + sd, M.acc, ["tor", .13, .012, 4, 16, Math.PI], 0, .05 * s, 0, 0, Math.PI / 2, 0, s); }
    for (var p = 0; p < 6; p++) B.p("chest", M.cape, ["box", .14, .9, .02], (-.25 + p * .1) * s, -.3 * s, -.19 * s, .12, 0, (p - 2.5) * .05, s);
    var sh = B.grp("hdL", 0, -.05 * s, .06 * s); B.l(sh, M.main, ["cyl", .22, .22, .03, 4], 0, 0, 0, Math.PI / 2, Math.PI / 4, 0, s, s * 1.4, s); B.l(sh, M.acc, ["oct", .05], 0, 0, .03 * s, 0, 0, 0, s);
    var w = B.grp("hdR", 0, -.08 * s, .02); w.rotation.x = Math.PI / 2; B.H.weapon = w;
    B.l(w, M.dark, ["cyl", .02, .02, .22, 8], 0, 0, 0, 0, 0, 0, s); B.l(w, M.acc, ["box", .22, .03, .04], 0, .12 * s, 0, 0, 0, 0, s);
    B.l(w, M.steel, ["box", .02, .9, .08], 0, .58 * s, 0, 0, 0, 0, s); B.phase(2, B.l(w, M.glowS, ["box", .022, .86, .01], 0, .58 * s, .04 * s, 0, 0, 0, s));
    B.phase(3, B.l("chest", M.aura, ["sph", .7, 16, 12], 0, 0, 0, 0, 0, 0, s * 1.25, s * 1.6, s * 1.25));
  };

  /* ---- m270: the six regular enemies. All original shapes: no existing anime / manga / game outfit, mask or weapon. */
  // Crimson Band Ronin: a sell-sword of a mercenary band. Two crimson bands cross the chest and knot at the back into
  // long tails; a low wide hat with a crimson band and a cut brim; a cloth half-mask with two gold eye glints; ochre arm
  // wraps; a heavy hook-tipped cleaver with a gold ring guard.
  DRESS.ronin = function (B, D, M, s) {
    humanBody(B, s, M.skin, M.dark, 1.05);
    B.p("chest", M.dark, ["box", .44, .4, .28], 0, .17 * s, 0, 0, 0, 0, s);
    for (var k = -1; k <= 1; k += 2) B.p("chest", M.main, ["box", .07, .62, .3], 0, .17 * s, .005 * s, 0, 0, k * .62, s);
    var tl = B.grp("chest", 0, .1 * s, -.16 * s); for (var t = 0; t < 2; t++) B.l(tl, M.main, ["box", .06, .5, .015], (t ? .05 : -.05) * s, -.25 * s, 0, .15, 0, (t ? -.12 : .12), s); B.H.tails = tl;
    B.p("hips", M.main, ["cyl", .2, .2, .08, 12], 0, .05 * s, 0, 0, 0, 0, s, s, s * .8);
    B.p("head", M.acc, ["cone", .36, .14, 9], 0, .3 * s, 0, 0, 0, 0, s, s, s);
    B.p("head", M.main, ["cyl", .2, .2, .04, 12], 0, .25 * s, 0, 0, 0, 0, s);
    B.p("head", M.black, ["box", .24, .09, .05], 0, .1 * s, .11 * s, 0, 0, 0, s);
    B.p("head", M.eye, ["box", .035, .012, .01], -.045 * s, .155 * s, .125 * s, 0, 0, .15, s); B.p("head", M.eye, ["box", .035, .012, .01], .045 * s, .155 * s, .125 * s, 0, 0, -.15, s);
    for (var a = -1; a <= 1; a += 2) { var sd = a < 0 ? "L" : "R"; for (var r = 0; r < 3; r++) B.p("el" + sd, M.acc, ["tor", .055, .012, 4, 12], 0, (-.05 - r * .07) * s, 0, Math.PI / 2, 0, 0, s); B.p("sh" + sd, M.main, ["box", .17, .05, .17], 0, .06 * s, 0, 0, 0, a * .3, s); }
    var w = B.grp("hdR", 0, -.08 * s, .02); w.rotation.x = Math.PI / 2; B.H.weapon = w;
    B.l(w, M.black, ["cyl", .022, .022, .24, 8], 0, 0, 0, 0, 0, 0, s); B.l(w, M.acc, ["tor", .05, .012, 4, 14], 0, .13 * s, 0, Math.PI / 2, 0, 0, s);
    B.l(w, M.steel, ["box", .1, .6, .02], .03 * s, .46 * s, 0, 0, 0, 0, s); B.l(w, M.steel, ["box", .12, .1, .02], .07 * s, .78 * s, 0, 0, 0, .5, s);
    B.phase(2, B.l(w, M.glowS, ["box", .012, .56, .025], -.02 * s, .46 * s, 0, 0, 0, 0, s));
  };
  // Ember-Tail Skirmisher: a quick raider in a short hooded tunic. A long ember scarf streams from the neck in jointed
  // segments that glow hotter toward the tip; a dart sheaf on the back with glowing points; a compact dart launcher
  // strapped to the left forearm; split leg wraps.
  DRESS.skirmisher = function (B, D, M, s) {
    humanBody(B, s, M.skin, M.dark, .92, true);
    B.p("chest", M.main, ["lathe", [.0, -.05, .2, -.02, .23, .14, .2, .3, .08, .36], 12], 0, 0, 0, 0, 0, 0, s, s, s * .78);
    B.p("hips", M.main, ["cone", .26, .28, 8, 1], 0, -.08 * s, 0, Math.PI, 0, 0, s, s, s * .8);
    B.p("head", M.main, ["sph", .16, 12, 10, 0], 0, .15 * s, -.02 * s, 0, 0, 0, s * 1.05, s * 1.1, s * 1.1);
    B.p("head", M.black, ["box", .2, .1, .05], 0, .12 * s, .11 * s, 0, 0, 0, s); B.p("head", M.eye, ["box", .1, .014, .01], 0, .14 * s, .14 * s, 0, 0, 0, s);
    var tail = B.grp("neck", 0, .02 * s, -.08 * s); B.H.tail = []; var prev = tail;
    for (var i = 0; i < 6; i++) { var g = B.grp(prev, 0, i ? -.16 * s : 0, 0); g.rotation.x = i ? .25 : .9; B.l(g, i > 3 ? M.glowS : M.acc, ["box", .1 - i * .01, .17, .02], 0, -.08 * s, 0, 0, 0, 0, s); B.H.tail.push(g); prev = g; }
    var q = B.grp("chest", .08 * s, .2 * s, -.17 * s); q.rotation.z = -.35; B.l(q, M.dark, ["cyl", .05, .045, .34, 8], 0, 0, 0, 0, 0, 0, s);
    for (var d = 0; d < 4; d++) { B.l(q, M.steel, ["cyl", .006, .006, .34, 4], (-.02 + d * .013) * s, .08 * s, 0, 0, 0, 0, s); B.phase(d < 2 ? 1 : 2, B.l(q, M.glowS, ["cone", .012, .04, 4], (-.02 + d * .013) * s, .27 * s, 0, 0, 0, 0, s)); }
    var lc = B.grp("elL", 0, -.18 * s, .03 * s); B.l(lc, M.acc, ["box", .07, .2, .08], 0, 0, 0, 0, 0, 0, s); B.l(lc, M.dark, ["box", .2, .025, .03], 0, -.06 * s, .05 * s, 0, 0, 0, s);
    for (var k = -1; k <= 1; k += 2) { var sd = k < 0 ? "L" : "R"; for (var r = 0; r < 3; r++) B.p("kn" + sd, M.acc, ["tor", .058, .01, 4, 12], 0, (-.08 - r * .1) * s, 0, Math.PI / 2, 0, 0, s); }
  };
  // Blackcoat Duelist: a long dark coat with a tall stiff collar and a split tail in four panels; pale-blue trims and
  // buttons; a round glass eye-lens on one side that glows; one arm held behind the back; a long slender single-edged
  // blade with a closed ring guard and a pale edge light.
  DRESS.duelist = function (B, D, M, s) {
    humanBody(B, s, M.skin, M.main, 1);
    B.p("chest", M.main, ["box", .42, .44, .27], 0, .17 * s, 0, 0, 0, 0, s);
    B.p("chest", M.acc, ["box", .02, .44, .275], 0, .17 * s, .002 * s, 0, 0, 0, s);
    for (var b = 0; b < 4; b++) B.p("chest", M.acc, ["sph", .018, 6, 4], .06 * s, (.04 + b * .09) * s, .14 * s, 0, 0, 0, s);
    B.p("chest", M.main, ["cyl", .16, .2, .2, 10, true], 0, .44 * s, -.01 * s, 0, 0, 0, s, s, s * .9);
    for (var p = 0; p < 4; p++) B.p("hips", M.main, ["box", .11, .7, .02], (-.17 + p * .113) * s, -.3 * s, -.14 * s + (p % 3 ? 0 : .01 * s), .08, 0, (p - 1.5) * .06, s);
    B.p("hips", M.dark, ["box", .44, .05, .29], 0, .05 * s, 0, 0, 0, 0, s);
    B.p("head", M.black, ["sph", .14, 12, 10], 0, .19 * s, -.02 * s, 0, 0, 0, s, s * .7, s);
    B.p("head", M.acc, ["tor", .035, .008, 4, 14], .05 * s, .14 * s, .12 * s, 0, 0, 0, s); B.p("head", M.eye, ["sph", .03, 8, 6], .05 * s, .14 * s, .12 * s, 0, 0, 0, s, s, s * .3);
    B.bones.shL.rotation.x = .5; B.bones.shL.userData.base.x = .5; B.bones.elL.rotation.x = -1.4; B.bones.elL.userData.base.x = -1.4;
    var w = B.grp("hdR", 0, -.08 * s, .02); w.rotation.x = Math.PI / 2; B.H.weapon = w;
    B.l(w, M.dark, ["cyl", .018, .018, .2, 8], 0, 0, 0, 0, 0, 0, s); B.l(w, M.acc, ["tor", .07, .01, 4, 16, Math.PI * 1.4], 0, .06 * s, 0, 0, Math.PI / 2, 0, s);
    B.l(w, M.steel, ["box", .016, 1.0, .035], 0, .62 * s, 0, 0, 0, 0, s); B.phase(1, B.l(w, M.glowS, ["box", .006, .96, .04], .01 * s, .62 * s, 0, 0, 0, 0, s));
  };
  // Galehilt Drifter: a wanderer in a layered poncho cut into wind-torn points; wrapped shins and sandal straps; a
  // broad short blade worn on the back whose hilt trails two long ribbons; a ring of moving air behind the shoulders.
  DRESS.drifter = function (B, D, M, s) {
    humanBody(B, s, M.skin, M.dark, .98);
    for (var l = 0; l < 2; l++) for (var i = 0; i < 8; i++) { var a = i / 8 * TAU + l * .4; B.p("chest", l ? M.acc : M.main, ["cone", .1, .34 - l * .08, 3], Math.sin(a) * .22 * s, (.18 - l * .14) * s, Math.cos(a) * .17 * s, Math.PI + Math.cos(a) * .25, a, -Math.sin(a) * .25, s); }
    B.p("chest", M.main, ["cone", .3, .28, 10, 1], 0, .3 * s, 0, 0, 0, 0, s, s, s * .8);
    B.p("head", M.acc, ["cyl", .15, .16, .07, 12], 0, .12 * s, 0, 0, 0, 0, s); B.p("head", M.main, ["box", .3, .02, .05], .14 * s, .12 * s, -.1 * s, 0, .6, .2, s);
    B.p("head", M.eye, ["box", .1, .012, .01], 0, .15 * s, .13 * s, 0, 0, 0, s);
    for (var k = -1; k <= 1; k += 2) { var sd = k < 0 ? "L" : "R"; for (var r = 0; r < 4; r++) B.p("kn" + sd, M.acc, ["box", .13, .02, .13], 0, (-.06 - r * .08) * s, 0, 0, 0, (r % 2 ? .25 : -.25), s); }
    var bk = B.grp("chest", 0, .2 * s, -.17 * s); bk.rotation.z = .5;
    B.l(bk, M.dark, ["cyl", .02, .02, .2, 8], 0, .32 * s, 0, 0, 0, 0, s); B.l(bk, M.steel, ["box", .13, .5, .02], 0, 0, 0, 0, 0, 0, s);
    B.H.ribbons = [B.l(bk, M.main, ["box", .03, .5, .006], -.03 * s, .2 * s, -.02 * s, 0, 0, .3, s), B.l(bk, M.acc, ["box", .03, .45, .006], .03 * s, .2 * s, -.02 * s, 0, 0, -.25, s)];
    var ring = B.grp("chest", 0, .28 * s, -.22 * s); B.H.spin = ring;
    for (var w = 0; w < 3; w++) B.phase(w ? 2 : 1, B.l(ring, M.glow, ["tor", .3 + w * .05, .006, 3, 28, Math.PI * .7], 0, 0, 0, 0, 0, w * 2.1, s));
  };
  // Nightveil Sentinel: a tall guard under a flat disc headpiece from which a veil of hanging strands covers the face;
  // stepped tower shoulder plates with gold edges; a long staff topped with an open cage that holds a violet orb.
  DRESS.sentinel = function (B, D, M, s) {
    humanBody(B, s, M.dark, M.dark, 1.08);
    B.p("chest", M.main, ["box", .46, .46, .28], 0, .17 * s, 0, 0, 0, 0, s);
    B.p("hips", M.main, ["cyl", .22, .3, .55, 10, true], 0, -.25 * s, 0, 0, 0, 0, s, s, s * .85);
    B.p("head", M.acc, ["cyl", .26, .26, .025, 16], 0, .28 * s, 0, 0, 0, 0, s);
    B.p("head", M.main, ["cyl", .1, .14, .14, 10], 0, .34 * s, 0, 0, 0, 0, s);
    for (var v = 0; v < 12; v++) { var a = v / 12 * TAU; B.p("head", M.black, ["box", .03, .32, .006], Math.sin(a) * .2 * s, .12 * s, Math.cos(a) * .2 * s, 0, a, 0, s); }
    B.p("head", M.eye, ["box", .09, .015, .01], 0, .16 * s, .14 * s, 0, 0, 0, s);
    for (var k = -1; k <= 1; k += 2) { var sd = k < 0 ? "L" : "R"; for (var t = 0; t < 3; t++) { B.p("sh" + sd, M.main, ["box", .2 - t * .03, .07, .2 - t * .03], k * .02 * s, (.04 + t * .06) * s, 0, 0, 0, 0, s); B.p("sh" + sd, M.acc, ["box", .21 - t * .03, .012, .21 - t * .03], k * .02 * s, (.075 + t * .06) * s, 0, 0, 0, 0, s); } }
    var st = B.grp("hdR", 0, -.06 * s, .02); B.H.weapon = st;
    B.l(st, M.dark, ["cyl", .02, .02, 2.0, 8], 0, .3 * s, 0, 0, 0, 0, s);
    var cg = B.grp(st, 0, 1.36 * s, 0); for (var c = 0; c < 4; c++) B.l(cg, M.acc, ["tor", .1, .008, 3, 16, Math.PI], 0, 0, 0, 0, c * Math.PI / 4, 0, s);
    B.H.orb = B.l(cg, M.glow, ["ico", .06, 1], 0, 0, 0, 0, 0, 0, s); B.phase(2, B.l(cg, M.aura, ["sph", .16, 10, 8], 0, 0, 0, 0, 0, 0, s));
  };
  // Graveseam Hulk: a hunched brute of moss-green stone plates held together by glowing seams. One arm ends in a slab
  // gauntlet; a lantern-like light burns in the chest seam; a short mossy mantle; heavy pillar legs.
  DRESS.graveseam = function (B, D, M, s) {
    humanBody(B, s, M.main, M.main, 1.6);
    B.bones.chest.rotation.x = .35; B.bones.chest.userData.base.x = .35;
    B.p("chest", M.main, ["ico", .36, 1], 0, .22 * s, 0, 0, 0, 0, s * 1.1, s * .95, s * .9);
    for (var i = 0; i < 4; i++) B.p("chest", M.seam, ["box", .5, .018, .02], 0, (.06 + i * .1) * s, .2 * s + (i % 2) * .01 * s, 0, 0, (i % 2 ? .18 : -.15), s);
    B.p("chest", M.seam, ["box", .018, .46, .02], .05 * s, .22 * s, .3 * s, 0, 0, .1, s);
    B.H.core = B.l("chest", M.glow, ["oct", .07], .05 * s, .25 * s, .3 * s, 0, 0, 0, s);
    for (var m = 0; m < 7; m++) { var a = (m / 6 - .5) * 2.6; B.p("chest", M.dark, ["cone", .1, .22, 4], Math.sin(a) * .3 * s, .44 * s, Math.cos(a) * .16 * s - .05 * s, -.5 + Math.cos(a) * .3, a, 0, s); }
    B.p("head", M.main, ["box", .22, .2, .22], 0, .1 * s, .04 * s, 0, 0, 0, s); B.p("head", M.seam, ["box", .2, .018, .02], 0, .12 * s, .16 * s, 0, 0, 0, s);
    B.p("head", M.eye, ["sph", .02, 6, 4], -.05 * s, .14 * s, .155 * s); B.p("head", M.eye, ["sph", .02, 6, 4], .05 * s, .14 * s, .155 * s);
    for (var k = -1; k <= 1; k += 2) { var sd = k < 0 ? "L" : "R"; B.p("sh" + sd, M.main, ["ico", .16, 0], 0, .02 * s, 0, 0, 0, 0, s); B.p("el" + sd, M.seam, ["tor", .07, .01, 4, 12], 0, -.02 * s, 0, Math.PI / 2, 0, 0, s); B.p("th" + sd, M.main, ["cyl", .13, .12, .3, 8], 0, -.2 * s, 0, 0, 0, 0, s); }
    var sl = B.grp("hdR", 0, -.12 * s, 0); B.l(sl, M.ash, ["box", .26, .36, .16], 0, 0, 0, 0, 0, .1, s); B.phase(2, B.l(sl, M.seam, ["box", .02, .34, .17], 0, 0, 0, 0, 0, .1, s));
    B.l("hdL", M.main, ["ico", .1, 0], 0, -.06 * s, 0, 0, 0, 0, s);
  };

  // THE ORIGIN: faceless, tall, made of nested rings around a lantern core; the lower body is a fan of light ribbons
  // instead of legs; two long hands of stacked plates. Floats.
  function buildOrigin(B, D, M, s) {
    B.bone("core", null, 0, 1.9 * s, 0); B.bone("head", "core", 0, .7 * s, 0);
    B.bone("shL", "core", -.45 * s, .35 * s, 0); B.bone("elL", "shL", 0, -.45 * s, 0); B.bone("hdL", "elL", 0, -.42 * s, 0);
    B.bone("shR", "core", .45 * s, .35 * s, 0); B.bone("elR", "shR", 0, -.45 * s, 0); B.bone("hdR", "elR", 0, -.42 * s, 0);
    B.bone("skirt", "core", 0, -.3 * s, 0);
    B.p("core", M.dark, ["lathe", [0, -.5, .22, -.4, .3, 0, .26, .3, .14, .5, 0, .55], 16], 0, 0, 0, 0, 0, 0, s);
    B.p("head", M.dark, ["sph", .2, 16, 12], 0, 0, 0, 0, 0, 0, s * .85, s * 1.2, s * .85);
    B.p("head", M.glowS, ["box", .2, .008, .01], 0, 0, .17 * s, 0, 0, 0, s);
    B.H.lantern = B.l("core", M.glow, ["ico", .14, 1], 0, .05 * s, 0, 0, 0, 0, s);
    for (var k = -1; k <= 1; k += 2) {
      var sd = k < 0 ? "L" : "R";
      B.p("sh" + sd, M.main, ["sph", .1, 10, 8], 0, 0, 0, 0, 0, 0, s);
      for (var i = 0; i < 4; i++) B.p("el" + sd, i % 2 ? M.dark : M.main, ["box", .12 - i * .01, .1, .1 - i * .01], 0, (-.05 - i * .1) * s, 0, 0, 0, 0, s);
      for (var j = 0; j < 4; j++) B.p("hd" + sd, M.main, ["box", .02, .22, .02], (j - 1.5) * .03 * s, -.11 * s, 0, 0, 0, (j - 1.5) * .08, s);
      B.p("sh" + sd, M.dark, ["cyl", .05, .04, .45, 8], 0, -.22 * s, 0, 0, 0, 0, s);
    }
    var rings = B.grp("core", 0, 0, 0); B.H.rings = [];
    for (var r = 0; r < 3; r++) { var g = B.grp(rings, 0, 0, 0); B.H.rings.push(g); B.l(g, r === 1 ? M.glow : M.acc, ["tor", (.55 + r * .18), .015, 4, 40], 0, 0, 0, 0, 0, 0, s); if (r === 2) B.phase(2, g); }
    B.H.ribbons = [];
    for (var b = 0; b < 8; b++) { var a = b / 8 * TAU, rb = B.l("skirt", b % 2 ? M.glowS : M.main, ["box", .08, 1.3, .01], Math.cos(a) * .2 * s, -.65 * s, Math.sin(a) * .2 * s, Math.sin(a) * .25, -a, -Math.cos(a) * .25, s); B.H.ribbons.push(rb); }
    var halo = B.phase(3, B.grp("head", 0, .1 * s, -.25 * s)); B.H.halo = halo;
    for (var h = 0; h < 12; h++) { var ha = h / 12 * TAU; B.l(halo, M.glow, ["box", .015, .16, .01], Math.cos(ha) * .42 * s, Math.sin(ha) * .42 * s, 0, 0, 0, ha + Math.PI / 2, s); }
  }
  // Origin Construct: a floating geometric sentinel, four stone segments held around a violet lens by light struts,
  // two blade-arms of stacked wedges. Segments drift apart as it is damaged.
  function buildConstruct(B, D, M, s) {
    B.bone("core", null, 0, 1.3 * s, 0); B.bone("head", "core", 0, .5 * s, 0);
    B.bone("shL", "core", -.42 * s, .1 * s, 0); B.bone("elL", "shL", 0, -.3 * s, 0); B.bone("hdL", "elL", 0, -.3 * s, 0);
    B.bone("shR", "core", .42 * s, .1 * s, 0); B.bone("elR", "shR", 0, -.3 * s, 0); B.bone("hdR", "elR", 0, -.3 * s, 0);
    B.H.lens = B.l("core", M.glow, ["sph", .12, 14, 10], 0, 0, 0, 0, 0, 0, s);
    B.H.segs = [];
    for (var i = 0; i < 4; i++) { var a = i / 4 * TAU + Math.PI / 4, g = B.grp("core", Math.cos(a) * .2 * s, 0, Math.sin(a) * .2 * s); g.userData.dir = [Math.cos(a), Math.sin(a)]; B.l(g, i % 2 ? M.main : M.dark, ["box", .2, .55, .16], 0, 0, 0, 0, -a, 0, s); B.l(g, M.glowS, ["box", .01, .5, .01], 0, 0, .08 * s, 0, -a, 0, s); B.H.segs.push(g); }
    B.p("head", M.dark, ["oct", .16], 0, 0, 0, 0, 0, 0, s, s * 1.3, s);
    B.p("head", M.eye, ["box", .14, .015, .01], 0, 0, .12 * s, 0, 0, 0, s);
    for (var k = -1; k <= 1; k += 2) {
      var sd = k < 0 ? "L" : "R";
      B.p("sh" + sd, M.dark, ["oct", .1], 0, 0, 0, 0, 0, 0, s);
      B.p("el" + sd, M.main, ["box", .1, .3, .1], 0, -.15 * s, 0, 0, 0, 0, s);
      for (var w = 0; w < 3; w++) B.p("hd" + sd, w ? M.main : M.dark, ["cone", .06 - w * .012, .2, 4], 0, (-.08 - w * .14) * s, 0, Math.PI, 0, 0, s);
    }
    B.phase(3, B.l("core", M.aura, ["sph", .6, 14, 10], 0, 0, 0, 0, 0, 0, s, s * 1.4, s));
  }
  // Rimefang: a lean frost hunter. Long-legged, low head, a crystalline ridge of ice blades along the spine, two swept
  // antler-horns of ice, a single long tail ending in ice fronds. The elder is larger with a frozen jaw plate and mist.
  function buildBeast(B, D, M, s) {
    var e = D.elder ? 1 : 0;
    B.bone("body", null, 0, 1.0 * s, 0); B.bone("chest", "body", 0, .05 * s, .45 * s); B.bone("neck", "chest", 0, .1 * s, .3 * s); B.bone("head", "neck", 0, .05 * s, .25 * s); B.bone("jaw", "head", 0, -.06 * s, .05 * s);
    B.bone("tail1", "body", 0, .05 * s, -.55 * s); B.bone("tail2", "tail1", 0, 0, -.35 * s); B.bone("tail3", "tail2", 0, 0, -.35 * s);
    var L = [["fl", -.2, .45], ["fr", .2, .45], ["bl", -.2, -.45], ["br", .2, -.45]];
    for (var i = 0; i < 4; i++) { var n = L[i][0]; B.bone("hip" + n, "body", L[i][1] * s, -.05 * s, L[i][2] * s); B.bone("knee" + n, "hip" + n, 0, -.45 * s, 0); B.bone("paw" + n, "knee" + n, 0, -.45 * s, 0); }
    B.p("body", M.main, ["sph", .34, 16, 12], 0, 0, 0, 0, 0, 0, s, s * .8, s * 1.7);
    B.p("body", M.dark, ["sph", .28, 12, 8], 0, -.12 * s, 0, 0, 0, 0, s * 1.1, s * .6, s * 1.6);
    B.p("chest", M.main, ["sph", .32, 14, 10], 0, 0, 0, 0, 0, 0, s, s * .95, s * 1.1);
    B.p("neck", M.main, ["cyl", .16, .22, .4, 12], 0, 0, 0, 1.0, 0, 0, s);
    B.p("head", M.main, ["sph", .17, 14, 10], 0, 0, 0, 0, 0, 0, s, s * .85, s * 1.2);
    B.p("head", M.main, ["box", .16, .1, .26], 0, -.03 * s, .2 * s, 0, 0, 0, s);
    B.p("jaw", M.dark, ["box", .14, .05, .24], 0, 0, .15 * s, 0, 0, 0, s);
    for (var t = 0; t < 3; t++) B.p("jaw", M.ice, ["cone", .012, .05, 3], (t - 1) * .04 * s, .03 * s, .25 * s, Math.PI, 0, 0, s);
    if (e) B.p("jaw", M.ice, ["box", .16, .03, .26], 0, -.03 * s, .15 * s, 0, 0, 0, s);
    for (var k = -1; k <= 1; k += 2) {
      B.p("head", M.eye, ["sph", .025, 8, 6], k * .08 * s, .04 * s, .14 * s, 0, 0, 0, s * 1.3, s * .7, s);
      B.p("head", M.ice, ["cone", .03, .38, 5], k * .1 * s, .14 * s, -.06 * s, -1.0, 0, -k * .5, s);
      B.p("head", M.ice, ["cone", .02, .18, 5], k * .16 * s, .24 * s, -.12 * s, -.4, 0, -k * 1.1, s);
    }
    for (var r = 0; r < 7; r++) { var h = (.18 + (r === 2 ? .14 : 0) + (r % 2) * .05) * (1 + e * .4); B.p("body", M.ice, ["cone", .045, h, 4], 0, (.22 + h / 2) * s, (.45 - r * .15) * s, -.35, 0, (r % 2 - .5) * .3, s); }
    for (var j = 0; j < 4; j++) { var n2 = L[j][0]; B.p("hip" + n2, M.main, ["cyl", .1, .07, .45, 10], 0, -.22 * s, 0, 0, 0, 0, s); B.p("knee" + n2, M.dark, ["cyl", .065, .05, .45, 8], 0, -.22 * s, 0, 0, 0, 0, s); B.p("paw" + n2, M.main, ["box", .13, .06, .18], 0, 0, .04 * s, 0, 0, 0, s); for (var c = 0; c < 3; c++) B.p("paw" + n2, M.ice, ["cone", .01, .05, 3], (c - 1) * .04 * s, -.01 * s, .14 * s, Math.PI / 2, 0, 0, s); }
    B.p("tail1", M.main, ["cyl", .08, .06, .38, 8], 0, 0, -.17 * s, Math.PI / 2, 0, 0, s);
    B.p("tail2", M.dark, ["cyl", .06, .045, .38, 8], 0, 0, -.17 * s, Math.PI / 2, 0, 0, s);
    for (var f = 0; f < 4; f++) B.p("tail3", M.ice, ["cone", .04, .3, 4], (f - 1.5) * .05 * s, 0, -.15 * s, Math.PI / 2 + (f - 1.5) * .25, 0, 0, s);
    var breath = B.grp("jaw", 0, 0, .3 * s); breath.visible = false; B.H.breath = breath;
    B.l(breath, M.glowS, ["cone", .3, .9, 12, 1], 0, 0, .45 * s, -Math.PI / 2, 0, 0, s);
    if (e) B.H.mist = B.l("body", M.aura, ["sph", .7, 14, 10], 0, 0, 0, 0, 0, 0, s * 1.3, s * .9, s * 1.8);
    B.phase(3, B.l("chest", M.glow, ["ico", .06, 1], 0, .1 * s, .25 * s, 0, 0, 0, s));
  }

  /* ------------------------------------------------------------------ materials per design */
  function materials(T, id, D, q) {
    var c = D.col, kk = id + ":";
    return {
      main: mat(T, kk + "main", c[0], "toon", q, { rim: c[3] }),
      acc: mat(T, kk + "acc", c[1], "metal", q, { rim: 0xffffff, em: c[1], ei: .12 }),
      dark: mat(T, kk + "dark", c[2], "dark", q, { rim: c[3] }),
      black: mat(T, kk + "black", 0x08080c, "dark", q, { rim: c[3] }),
      skin: mat(T, kk + "skin", id === "hellhorn" ? c[0] : 0xe6c6ae, "toon", q, { rim: c[3] }),
      ash: mat(T, kk + "ash", 0xc8ccd4, "toon", q, { rim: c[3] }),
      steel: mat(T, kk + "steel", 0xc8d0dc, "metal", q, { rim: 0xffffff }),
      seam: mat(T, kk + "seam", c[3], "toon", q, { em: c[3], ei: .9 }),
      horn: mat(T, kk + "horn", 0x2a2226, "dark", q, { rim: c[1] }),
      cape: mat(T, kk + "cape", 0x8a2a14, "toon", q, { rim: c[3], ds: 1 }),
      ice: mat(T, kk + "ice", c[1], "metal", q, { em: c[1], ei: .35, rim: 0xffffff }),
      eye: mat(T, kk + "eye", c[3], "glow", q, { op: 1 }),
      glow: mat(T, kk + "glow", c[3], "glow", q, { op: .85, ds: 1 }),
      glowS: mat(T, kk + "glowS", c[1], "glow", q, { op: .75, ds: 1 }),
      void: mat(T, kk + "void", 0x05030c, "toon", q),
      aura: mat(T, kk + "aura", c[3], "glow", q, { op: .1, ds: 0 })
    };
  }

  /* ------------------------------------------------------------------ build */
  function build(T, id, opts) {
    opts = opts || {}; var D = DESIGNS[id]; if (!D || !T) return null;
    var q = opts.quality === "medium" ? "medium" : "high";
    var B = new Builder(T, q, D); B.H = {};
    var M = materials(T, id, D, q);
    // per-instance glow materials (so one boss's phase glow does not light every copy)
    M.glow = M.glow.clone(); M.glowS = M.glowS.clone(); M.aura = M.aura.clone(); M.eye = M.eye.clone();
    var own = [M.glow, M.glowS, M.aura, M.eye];
    var s;
    if (D.kind === "humanoid") { s = humanRig(B, D.h, D.bulk, D.fem); DRESS[id](B, D, M, s); }
    else if (D.kind === "floater") { s = D.h / 3; buildOrigin(B, D, M, s); }
    else if (D.kind === "construct") { s = D.h / 2; buildConstruct(B, D, M, s); }
    else { s = D.h / 1.5; buildBeast(B, D, M, s); }
    B.finish();
    // shared FX: aura shell, motes (one Points), pulse ring
    var fx = { aura: null, motes: null, mp: null, mv: null, ring: null, ringT: 1, pulseK: "", n: 0 };
    var auraM = own[2];
    if (D.minor !== true) { fx.aura = new T.Mesh(geo(T, ["sph", 1, 18, 12], q), auraM); fx.aura.scale.set(.55 * D.h, .6 * D.h, .55 * D.h); fx.aura.position.y = D.h * .5; fx.aura.userData.sl2b269 = 1; B.root.add(fx.aura); }
    var N = D.minor ? (q === "high" ? (D.minor === "elite" ? 16 : 8) : 0) : q === "high" ? 48 : 20; fx.n = N;
    if (N > 0) try {
      var pg = new T.BufferGeometry(), arr = new Float32Array(N * 3), seed = new Float32Array(N * 3);
      for (var i = 0; i < N; i++) { seed[i * 3] = Math.random() * TAU; seed[i * 3 + 1] = Math.random(); seed[i * 3 + 2] = .6 + Math.random() * .6; }
      pg.setAttribute("position", new T.BufferAttribute(arr, 3)); pg.userData = { own269: true };
      var pm = new T.PointsMaterial({ color: D.col[3], size: q === "high" ? .09 : .12, transparent: true, opacity: .85, depthWrite: false, blending: T.AdditiveBlending });
      fx.motes = new T.Points(pg, pm); fx.motes.frustumCulled = false; fx.mp = arr; fx.mv = seed; fx.motes.userData.sl2b269 = 1; B.root.add(fx.motes); own.push(pm); fx.pg = pg;
    } catch (er) { fx.motes = null; }
    var ringM = M.glow.clone(); own.push(ringM);
    fx.ring = new T.Mesh(geo(T, ["tor", 1, .03, 4, 40], q), ringM); fx.ring.rotation.x = Math.PI / 2; fx.ring.position.y = .08; fx.ring.visible = false; fx.ring.userData.sl2b269 = 1; B.root.add(fx.ring);
    var bones = B.bones, H = B.H, D0 = D;
    // capture bone rest poses
    for (var bn in bones) { var b = bones[bn]; b.userData.base = { x: b.rotation.x, y: b.rotation.y, z: b.rotation.z, py: b.position.y }; }

    var A = { clip: "idle", t: 0, k: 0, hitT: 0, deadT: -1, phase: 1, hp: 1, time: 0, speed: 0, castT: 0, atkT: 0, gaze: 0 };
    function rb(n, x, y, z) { var b = bones[n]; if (!b) return; var u = b.userData.base; b.rotation.set(u.x + (x || 0), u.y + (y || 0), u.z + (z || 0)); }
    function ease(x) { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }
    function poseHuman(dt) {
      var t = A.time, sp = Math.min(1.4, A.speed / 5), w = Math.sin(t * (6 + sp * 4)) * sp, br = Math.sin(t * 1.6) * .03;
      rb("hips", 0, Math.sin(t * .7) * .05, 0); rb("spine", br, 0, 0); rb("chest", br * .5 + sp * .1, 0, 0); rb("neck", 0, 0, 0); rb("head", -br, Math.sin(t * .5) * .1, 0);
      rb("thL", w * .7, 0, 0); rb("thR", -w * .7, 0, 0); rb("knL", Math.max(0, -w) * .9, 0, 0); rb("knR", Math.max(0, w) * .9, 0, 0); rb("ftL", 0, 0, 0); rb("ftR", 0, 0, 0);
      rb("shL", -w * .5 + .05, 0, .12 + br); rb("shR", w * .5 + .05, 0, -.12 - br); rb("elL", -.25, 0, 0); rb("elR", -.25, 0, 0); rb("hdL", 0, 0, 0); rb("hdR", 0, 0, 0);
      if (bones.hips) bones.hips.position.y = bones.hips.userData.base.py + Math.abs(w) * .04 * D0.h - (A.clip === "attack" ? .05 : 0);
      if (A.atkT > 0) { // wind-up 0-.4, strike .4-.6, recover .6-1
        var k = 1 - A.atkT / .75, wu = ease(k / .4), st = ease((k - .4) / .2), rc = ease((k - .6) / .4);
        var a = wu * (1 - st) * -2.2 + st * (1 - rc) * 1.2;
        rb("shR", a, -wu * .4 + st * .8 * (1 - rc), -.3 * wu); rb("elR", -.6 * wu * (1 - st), 0, 0); rb("chest", .1 * st * (1 - rc), (-wu * .5 + st * .9) * (1 - rc), 0); rb("spine", 0, (-wu * .3 + st * .4) * (1 - rc), 0);
        rb("shL", -.5 * wu * (1 - rc), 0, .4 * wu * (1 - rc)); rb("thL", -.3 * st * (1 - rc), 0, 0); rb("knL", .3 * st * (1 - rc), 0, 0);
      }
      if (A.castT > 0) { var c2 = ease(Math.min(1, (1 - A.castT / 1.2) * 3)); rb("shL", -2.4 * c2, 0, .3 * c2); rb("shR", -2.4 * c2, 0, -.3 * c2); rb("elL", -.3 * c2, 0, 0); rb("elR", -.3 * c2, 0, 0); rb("head", -.25 * c2, 0, 0); rb("chest", -.12 * c2, 0, 0); }
      if (A.hitT > 0) { var h = A.hitT / .35; rb("chest", -.35 * h, 0, .1 * h); rb("head", -.3 * h, 0, 0); rb("spine", -.15 * h, 0, 0); }
      if (A.deadT >= 0) { var d = ease(A.deadT / 1.4); rb("spine", .5 * d, 0, 0); rb("chest", .3 * d, 0, 0); rb("head", .5 * d, 0, 0); rb("thL", -1.4 * d, 0, 0); rb("thR", -1.4 * d, 0, 0); rb("knL", 2.2 * d, 0, 0); rb("knR", 2.2 * d, 0, 0); rb("shL", .8 * d, 0, .5 * d); rb("shR", .8 * d, 0, -.5 * d);
        if (bones.hips) { bones.hips.position.y = bones.hips.userData.base.py * (1 - .62 * d); bones.hips.rotation.x = 1.25 * ease((A.deadT - .6) / .8); } }
      poseExtra(A.time, sp);
    }
    // m270 enemy parts: scarf / sash tails, ribbons, air ring, staff orb, chest core
    function poseExtra(t, sp) {
      if (H.tail) for (var i = 0; i < H.tail.length; i++) H.tail[i].rotation.z = Math.sin(t * 5 - i * .7) * (.12 + i * .04) * (1 + sp);
      if (H.tails) H.tails.rotation.x = .15 + Math.sin(t * 3) * .1 + sp * .35;
      if (H.ribbons && D0.kind === "humanoid") for (var r = 0; r < H.ribbons.length; r++) H.ribbons[r].rotation.x = Math.sin(t * 4 + r) * .25 + sp * .4;
      if (H.spin) H.spin.rotation.z = t * 2.2;
      if (H.orb) H.orb.position.y = Math.sin(t * 2) * .03;
      if (H.core) { var k = .9 + Math.sin(t * 3) * .15; H.core.scale.set(k, k, k); }
    }
    function poseFloat(dt) {
      var t = A.time, core = bones.core; if (!core) return;
      core.position.y = core.userData.base.py + Math.sin(t * 1.4) * .08 * D0.h / 2;
      rb("core", 0, Math.sin(t * .4) * .15, 0); rb("head", Math.sin(t * .9) * .05, 0, 0);
      rb("shL", .1 + Math.sin(t * 1.1) * .1, 0, .3); rb("shR", .1 + Math.sin(t * 1.1 + 1) * .1, 0, -.3); rb("elL", -.3, 0, 0); rb("elR", -.3, 0, 0);
      if (A.atkT > 0) { var k = 1 - A.atkT / .75, a = Math.sin(k * Math.PI); rb("shR", -1.8 * a, 0, -.6 * a); rb("elR", -.2, 0, 0); rb("core", .2 * a, -.4 * a, 0); }
      if (A.castT > 0) { var c2 = ease(Math.min(1, (1 - A.castT / 1.2) * 3)); rb("shL", -2.2 * c2, 0, .5); rb("shR", -2.2 * c2, 0, -.5); }
      if (A.hitT > 0) rb("core", -.3 * A.hitT / .35, 0, 0);
      if (A.deadT >= 0) { var d = ease(A.deadT / 1.6); core.position.y = core.userData.base.py * (1 - .7 * d); rb("core", .6 * d, 0, .3 * d); }
      if (H.ribbons) for (var i = 0; i < H.ribbons.length; i++) H.ribbons[i].rotation.x = Math.sin(t * 2 + i) * .12;
      if (H.segs) for (var j = 0; j < H.segs.length; j++) { var g = H.segs[j], sp = .2 * D0.h / 2 * (1 + (1 - A.hp) * .5 + (A.deadT >= 0 ? A.deadT : 0)); g.position.x = g.userData.dir[0] * sp; g.position.z = g.userData.dir[1] * sp; g.rotation.y = Math.sin(t + j) * .1; }
    }
    function poseBeast(dt) {
      var t = A.time, sp = Math.min(1.5, A.speed / 5), ph = t * (4 + sp * 5), L = ["fl", "fr", "bl", "br"], off = [0, Math.PI, Math.PI, 0];
      for (var i = 0; i < 4; i++) { rb("hip" + L[i], Math.sin(ph + off[i]) * .55 * sp, 0, 0); rb("knee" + L[i], Math.max(0, -Math.sin(ph + off[i])) * .7 * sp, 0, 0); }
      if (bones.body) bones.body.position.y = bones.body.userData.base.py + Math.abs(Math.sin(ph)) * .04 * sp;
      rb("body", 0, 0, 0); rb("neck", Math.sin(t * 1.3) * .05, 0, 0); rb("head", 0, Math.sin(t * .6) * .15, 0); rb("jaw", 0, 0, 0);
      rb("tail1", .2 + Math.sin(t * 2) * .1, Math.sin(t * 2.5) * .35, 0); rb("tail2", .1, Math.sin(t * 2.5 - .6) * .35, 0); rb("tail3", .1, Math.sin(t * 2.5 - 1.2) * .35, 0);
      if (A.atkT > 0) { var k = 1 - A.atkT / .75, a = Math.sin(Math.min(1, k * 1.4) * Math.PI); rb("body", -.35 * a, 0, 0); rb("hipfl", -1.1 * a, 0, 0); rb("hipfr", -1.1 * a, 0, 0); rb("jaw", .5 * a, 0, 0); rb("neck", .3 * a, 0, 0); }
      if (A.castT > 0) { var c2 = ease(Math.min(1, (1 - A.castT / 1.2) * 3)); rb("neck", -.5 * c2, 0, 0); rb("jaw", .6 * c2, 0, 0); if (H.breath) H.breath.visible = A.castT < .8; } else if (H.breath) H.breath.visible = false;
      if (A.hitT > 0) rb("body", .2 * A.hitT / .35, 0, .15 * A.hitT / .35);
      if (A.deadT >= 0) { var d = ease(A.deadT / 1.4); rb("body", 0, 0, 1.4 * d); if (bones.body) bones.body.position.y = bones.body.userData.base.py * (1 - .55 * d); for (var j = 0; j < 4; j++) rb("hip" + L[j], 0, 0, .6 * d); }
    }
    function extras(dt) {
      var t = A.time, P = A.phase;
      if (H.crown) H.crown.rotation.y = t * (.6 + P * .4);
      if (H.halo && !H.arcs) H.halo.rotation.z = t * (.3 + P * .3);
      if (H.arcs) for (var i = 0; i < H.arcs.length; i++) H.arcs[i].rotation.z = i / 3 * TAU + t * (.4 + i * .25) * (i % 2 ? -1 : 1);
      if (H.rings) for (var r = 0; r < H.rings.length; r++) { var g = H.rings[r]; g.rotation.x = t * (.3 + r * .2); g.rotation.y = t * (.5 - r * .15); }
      if (H.swirl) H.swirl.rotation.z = -t * (1.2 + P);
      if (H.seal) H.seal.rotation.z = t * 1.5;
      if (H.sun) H.sun.rotation.z = t * 2;
      if (H.lantern) { var k = 1 + .12 * Math.sin(t * 4) + (P - 1) * .15; H.lantern.scale.set(k, k, k); }
      if (H.lens) { var k2 = 1 + .1 * Math.sin(t * 5) + (P - 1) * .12; H.lens.scale.set(k2, k2, k2); }
      if (H.emberL) H.emberL.rotation.y = t * 3; if (H.emberR) H.emberR.rotation.y = -t * 3;
      if (H.banners) for (var b = 0; b < H.banners.length; b++) H.banners[b].rotation.y = Math.sin(t * 3 + b) * .25;
      if (H.gaze) { H.gaze.visible = A.gaze > 0; if (A.gaze > 0) H.gaze.rotation.z = t * 2; }
      if (H.mist) H.mist.rotation.y = t * .2;
    }
    function motes(dt) {
      if (!fx.motes) return; var arr = fx.mp, sd = fx.mv, n = fx.n, t = A.time, h = D0.h, P = A.phase, spd = (A.castT > 0 ? 3 : 1) * (.5 + P * .25);
      var lim = Math.round(n * (P === 1 ? .45 : P === 2 ? .75 : 1));
      for (var i = 0; i < n; i++) {
        var j = i * 3; if (i >= lim || A.deadT > 1.2) { arr[j + 1] = -999; continue; }
        var a = sd[j] + t * spd * sd[j + 2], u = (sd[j + 1] + t * .12 * spd) % 1, r = (.35 + .25 * Math.sin(a * 2)) * h * .45;
        arr[j] = Math.cos(a) * r; arr[j + 1] = u * h * 1.1; arr[j + 2] = Math.sin(a) * r;
      }
      var pa = fx.pg.attributes.position; pa.needsUpdate = true;
    }
    var api = {
      id: id, name: D.name, root: B.root, bones: bones, H: H, fx: fx, quality: q, design: D, anim: A,
      update: function (dt, st) {
        if (!(dt > 0)) dt = 0; if (dt > .1) dt = .1; A.time += dt;
        if (st) { A.speed = st.speed || 0; var s2 = st.state;
          if (s2 && s2 !== A.lastState) { A.lastState = s2; if (/light|heavy|melee|throw|attack/.test(s2) && A.atkT <= 0) api.play("attack"); else if (/cast/.test(s2) && A.castT <= 0) api.play("cast"); } }
        if (A.atkT > 0) A.atkT = Math.max(0, A.atkT - dt); if (A.castT > 0) A.castT = Math.max(0, A.castT - dt); if (A.hitT > 0) A.hitT = Math.max(0, A.hitT - dt);
        if (A.gaze > 0) A.gaze = Math.max(0, A.gaze - dt); if (A.deadT >= 0) A.deadT += dt;
        if (D0.kind === "humanoid") poseHuman(dt); else if (D0.kind === "beast") poseBeast(dt); else poseFloat(dt);
        extras(dt); motes(dt);
        // aura and glow by phase
        var P = A.phase, pulse = .5 + .5 * Math.sin(A.time * 3);
        auraM.opacity = A.deadT >= 0 ? Math.max(0, .1 - A.deadT * .08) : (P === 1 ? .04 : P === 2 ? .08 : .13) + pulse * .03 * P + (A.castT > 0 ? .06 : 0);
        own[1].opacity = .55 + .15 * P + .1 * pulse;
        own[3].opacity = 1;
        if (fx.ring.visible) { fx.ringT += dt / .55; var rk = Math.min(1, fx.ringT); fx.ring.scale.set(.3 + rk * D0.h * 1.6, .3 + rk * D0.h * 1.6, 1); ringM.opacity = .9 * (1 - rk); if (rk >= 1) { fx.ring.visible = false; ringM.opacity = .85; } }
        if (A.deadT > 1.4) { var f = Math.max(0, 1 - (A.deadT - 1.4) / 1.2); B.root.scale.set(f, f, f); }
      },
      play: function (clip) {
        if (A.deadT >= 0 && clip !== "idle") return;
        if (clip === "attack") { A.atkT = .75; api.pulse("attack"); } else if (clip === "cast") { A.castT = 1.2; api.pulse("cast"); if (id === "shuraen") A.gaze = 1.6; }
        else if (clip === "hit") api.hit(); else if (clip === "death") api.die();
        else if (clip === "idle") { A.atkT = A.castT = A.hitT = 0; A.deadT = -1; A.gaze = 0; B.root.scale.set(1, 1, 1); }
        A.clip = clip;
      },
      hit: function () { if (A.deadT < 0) A.hitT = .35; },
      die: function () { if (A.deadT < 0) { A.deadT = 0; A.atkT = A.castT = 0; api.pulse("death"); } },
      setHp: function (f) {
        f = +f; if (!(f >= 0)) return; A.hp = f; var P = f > .66 ? 1 : f > .33 ? 2 : 3;
        if (P !== A.phase) { var up = P > A.phase; A.phase = P; if (up) api.pulse("phase"); }
        for (var n = 2; n <= 3; n++) for (var i = 0; i < B.phaseParts[n].length; i++) B.phaseParts[n][i].visible = A.phase >= n;
      },
      pulse: function (kind) { fx.ring.visible = true; fx.ringT = 0; fx.ring.scale.set(.3, .3, 1); fx.pulseK = kind; ringM.opacity = .9; },
      dispose: function () {
        try { B.root.parent && B.root.parent.remove(B.root); } catch (e) {}
        B.root.traverse(function (o) { if (o.geometry && o.geometry.userData && o.geometry.userData.own269) { try { o.geometry.dispose(); } catch (e) {} } });
        for (var i = 0; i < own.length; i++) { try { own[i].dispose(); } catch (e) {} }
      },
      stats: null
    };
    api.setHp(1);
    var meshes = 0, tris = 0; B.root.traverse(function (o) { if (o.isMesh || o.isPoints) { meshes++; tris += triCount(o.geometry); } });
    api.stats = { meshes: meshes, tris: tris, bones: Object.keys(bones).length };
    return api;
  }
  function triCount(g) {
    if (!g) return 0; if (g._tris != null) return g._tris;
    if (g.index) return g.index.count / 3; var p = g.attributes && g.attributes.position; return p ? Math.floor(p.count / 3) : 0;
  }

  /* ------------------------------------------------------------------ the old (simple) mesh, for Low / the preview toggle
     A faithful stand-in for the current in-game look: the blocky NPC rig in the design's colours plus a few boxes. */
  function buildOld(T, id) {
    var D = DESIGNS[id]; if (!D) return null; var g = new T.Group(), c = D.col;
    var mm = function (col) { return T.MeshToonMaterial ? new T.MeshToonMaterial({ color: col }) : new T.MeshLambertMaterial({ color: col }); };
    var mats = [mm(c[0]), mm(c[1]), mm(c[2]), mm(0xe6c6ae)], s = D.h / 2;
    function bx(w, h, d, m, x, y, z) { var o = new T.Mesh(new T.BoxGeometry(w, h, d), mats[m]); o.position.set(x, y, z); g.add(o); return o; }
    if (D.kind === "beast") { s = D.h / 1.5; bx(.6 * s, .5 * s, 1.3 * s, 0, 0, 1 * s, 0); bx(.35 * s, .3 * s, .4 * s, 0, 0, 1.15 * s, .8 * s); for (var i = 0; i < 4; i++) bx(.15 * s, .8 * s, .15 * s, 2, (i % 2 ? .2 : -.2) * s, .45 * s, (i < 2 ? .45 : -.45) * s); bx(.08 * s, .08 * s, .5 * s, 1, 0, 1.1 * s, -.8 * s); }
    else { bx(.48 * s, .6 * s, .3 * s, 0, 0, 1.4 * s, 0); bx(.36 * s, .36 * s, .36 * s, 3, 0, 1.92 * s, 0); bx(.44 * s, .2 * s, .28 * s, 2, 0, 1.05 * s, 0);
      for (var k = -1; k <= 1; k += 2) { bx(.15 * s, .62 * s, .15 * s, 0, k * .33 * s, 1.35 * s, 0); bx(.17 * s, .9 * s, .17 * s, 2, k * .12 * s, .45 * s, 0); }
      bx(.5 * s, .06 * s, .32 * s, 1, 0, 1.18 * s, 0); if (D.kind !== "humanoid") bx(.9 * s, .05 * s, .9 * s, 1, 0, 1.4 * s, 0); }
    g.userData.oldMats = mats; return g;
  }

  /* ------------------------------------------------------------------ in-game wiring */
  var RT = { on: false, errs: 0, swaps: 0, restores: 0, live: [], iv: 0, lastErr: null, disabled: false };
  function lsg(k) { try { return G.localStorage ? G.localStorage.getItem(k) : null; } catch (e) { return null; } }
  function killed() { return G.__slM269Boss === false || lsg("slM269Boss") === "0"; }
  function gfx() { return G.SL2Gfx269 || null; }
  // m270b: the player-rig models (sl2rig270b.js) take over when loaded and on; they also cover the Low tier
  function rig() { var R = G.SL2Rig270b; return R && R.active() ? R : null; }
  function qOf(X) { var t = X.tier(); return t === "high" ? "high" : t === "low" ? "low" : "medium"; }
  function allowed() { var X = gfx(); return !killed() && !RT.disabled && !!X && X.open() && (X.tier() !== "low" || !!rig()); }
  function T3() { try { var c = typeof G.__SL2cctx === "function" ? G.__SL2cctx() : null; if (c && c.T3) return c.T3; } catch (e) {} return G.THREE || null; }
  function hideOld(root) {
    var hid = [];
    root.traverse(function (o) {
      if (o === root || o.userData.sl2b269) return;
      if (o.isSprite || (o.parent && o.parent.isSprite)) return; // name tag
      if ((o.isMesh || o.isPoints || o.isLine) && o.visible) { var p = o, keep = false; while (p && p !== root) { if (p.userData && (p.userData.hpBar || p.isSprite)) { keep = true; break; } p = p.parent; } if (!keep) { o.visible = false; hid.push(o); } }
    });
    return hid;
  }
  function attach(e, id) {
    var T = T3(), m = e && e.model; if (!T || !m || !m.root) return false;
    var X = gfx(), q = X ? qOf(X) : "medium", R = rig(), nb = null;
    if (R) nb = R.build(T, id, { quality: q });
    if (!nb && q === "low") return false;
    if (!nb) nb = build(T, id, { quality: q }); if (!nb) return false;
    try { if (e.hpBar && e.hpBar.bg) { e.hpBar.bg.userData.hpBar = 1; } } catch (x) {}
    var hid = hideOld(m.root);
    m.root.add(nb.root);
    var base = m.animate, rec = { e: e, id: id, nb: nb, hid: hid, base: base, m: m, hp: e.hp, q: q, gone: 0 };
    if (typeof base === "function") m.animate = function (dt, st) { try { base.apply(m, arguments); } catch (x) {} if (RT.on) { try { stepOne(rec, dt, st); } catch (x) { if (nb.__rig) dropRig(rec); else fail(x); } } };
    rec.rig = !!nb.__rig; e.__m269 = rec; RT.live.push(rec); RT.swaps++;
    return true;
  }
  function stepOne(rec, dt, st) {
    var e = rec.e, nb = rec.nb;
    if (e.maxHp > 0) nb.setHp(Math.max(0, e.hp / e.maxHp));
    if (rec.hp != null && e.hp < rec.hp) nb.hit(); rec.hp = e.hp;
    if (e.dead || e.hp <= 0) nb.die();
    nb.update(dt, { speed: e.speedNow != null ? e.speedNow : (st && st.speed) || 0, state: e.state || (st && st.state) });
  }
  function detach(rec, dispose) {
    try { for (var i = 0; i < rec.hid.length; i++) rec.hid[i].visible = true; } catch (x) {}
    try { if (rec.m.animate !== rec.base && rec.base) rec.m.animate = rec.base; } catch (x) {}
    try { rec.nb.dispose(); } catch (x) {}
    try { delete rec.e.__m269; } catch (x) {}
    RT.restores++;
  }
  function fail(x) { RT.errs++; RT.lastErr = String(x && x.message || x).slice(0, 160); if (RT.errs >= 3) { RT.disabled = true; restoreAll(); try { console.warn("[m269 boss] 3 errors, old models restored", RT.lastErr); } catch (y) {} } }
  // a rig model that throws is dropped (the rig counts its own errors; at 3 it turns itself off) and the next scan
  // puts the m270 model back on that unit
  function dropRig(rec) { var i = RT.live.indexOf(rec); if (i >= 0) RT.live.splice(i, 1); detach(rec, true); }
  function restoreAll() { var L = RT.live; RT.live = []; for (var i = 0; i < L.length; i++) detach(L[i], true); }
  function scan() {
    try {
      var ok = allowed(); RT.on = ok;
      if (!ok) { if (RT.live.length) restoreAll(); return; }
      var g = G.SL && G.SL.game, en = g && g.enemies; if (!en) return;
      var X = gfx(), q = qOf(X), R = rig();
      for (var i = RT.live.length - 1; i >= 0; i--) { var r = RT.live[i];
        if (en.indexOf(r.e) < 0 || !r.m.root.parent) { if (++r.gone > 6) { RT.live.splice(i, 1); detach(r, true); } continue; } r.gone = 0;
        if (r.q !== q || r.rig !== !!R) { RT.live.splice(i, 1); detach(r, true); } }
      for (var j = 0; j < en.length; j++) { var e = en[j]; if (!e || e.__m269 || e.__m269no) continue; var id = designFor(e); if (!id) { e.__m269no = 1; continue; } if (!attach(e, id) && q !== "low") e.__m269no = 1; }
    } catch (x) { fail(x); }
  }
  function start() { if (RT.iv || typeof setInterval !== "function" || G.__slM269Test) return; RT.iv = setInterval(scan, 500); }

  G.SL2Boss269 = { VERSION: VERSION, DESIGNS: DESIGNS, IDS: IDS, build: build, buildOld: buildOld, designFor: designFor, triCount: triCount,
    rt: RT, scan: scan, restoreAll: restoreAll, _cache: function () { return CACHE; } };
  start();
})(typeof window !== "undefined" ? window : globalThis);
