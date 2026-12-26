/* sl2world281.js: m281 SL2 map build-out for Shinobi Legacy 2 (build 1268). Replaces sl2world280.js when it loads first.
   Everything m280 did (SL2-only mode, terrain, bridges, Waygates, saves in profile.sl2pos) plus:
     - a baked road network (sl2roads281.js): main roads link every village, stone bridge and Waygate, paths run to
       landmarks, dungeons and points of interest; roads are graded into the terrain, cross rivers only on stone
       bridges, have worn borders or curbs, stone paving in villages and dirt / gravel outside, and signposts with
       place names at every junction.
     - eleven walkable villages (sl2town281.js), each in its own regional style, with houses, a leader's hall, shops,
       market stalls, a plaza, gardens, lamps, props, walls and gates; houses have colliders.
     - many more region trees in three detail bands, bushes, rocks, flowers and grass, kept off roads and village lots.
   Perf: roads, bridges, signposts and landmarks are merged per 256 m tile into one pooled buffer (2 draws), trees are
   12 InstancedMesh draws refilled per tile change under a per-tier triangle budget, villages are 3 merged meshes near
   and 1 box mesh far. No allocations in the per-frame path.
   Kill switches: localStorage.slM280 = "0" -> build 1265 (sl2world280.js sets the stub, nothing here runs);
                  localStorage.slM281 = "0" -> the m280 map (this file does nothing and sl2world280.js runs instead).
   Auto: 3 failed m281 builds in a row -> the m280 map (slM281crash). Saves are untouched. */
(function () {
  "use strict";
  var W = window;
  function ls(k) { try { return W.localStorage.getItem(k); } catch (e) { return null; } }
  function lset(k, v) { try { W.localStorage.setItem(k, v); } catch (e) {} }
  if (ls("slM280") === "0" || ls("slM281") === "0") return;
  if (W.SL280 && W.SL280.VERSION) return;
  if ((+ls("slM280crash") | 0) >= 3 || (+ls("slM281crash") | 0) >= 3) return;
  if (!W.__slTown281) return;
  var VERSION = "m281";

  /* ------------------------------------------------ gate */
  function owner() {
    try { if (W.__slOwnerPass === 1 || W.__slOwnerPass === true) return true; } catch (e) {}
    return ls("slSL2m2Owner") === "1";
  }
  var S = { off: false, game: null, world: null, built: 0, errs: {}, lastErr: null, ov: [], tier: -1, guarded: [] };
  function active() { return !S.off && owner(); }
  try { Object.defineProperty(W, "__SL280on", { get: active, configurable: true }); } catch (e) {}
  if (active()) { try { W.__SL2live = true; } catch (e) {} }   // every SL2 system on for the owner
  function fail(k, e) {
    S.errs[k] = (S.errs[k] | 0) + 1; S.lastErr = k + ": " + String(e && (e.stack || e.message) || e).slice(0, 300);
    try { console.warn("[m281]", S.lastErr); } catch (x) {}
  }
  function ok(k) { return (S.errs[k] | 0) < 3; }

  /* ------------------------------------------------ math helpers */
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function sst(a, b, t) { var x = clamp((t - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
  function mix(a, b, t) { return a + (b - a) * t; }
  function rng(seed) { var s = (seed >>> 0) || 1; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  function hash2(x, z) { var h = (x * 374761393 + z * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

  /* ------------------------------------------------ map layout (4x plan, svg units -> metres) */
  var U = 16, X0 = -7688, Z0 = -5162, MAPW = 800 * U, MAPH = 560 * U;
  function wx(s) { return s * U + X0; }
  function wz(s) { return s * U + Z0; }
  var SEA = -0.55, FLOOR = -9, CLIFF = 38, SHRINK = 5;
  var BOUND = { x0: X0 + 24, x1: X0 + MAPW - 24, z0: Z0 + 24, z1: Z0 + MAPH - 24 };
  /* id, name, village, bbox [sx0,sy0,sx1,sy1], plateau top (m), ground colour, relief kind, trees/bush/rock per 256 m tile, species, pin */
  var REG = [
    { id: "riftmouth", name: "The Riftmouth", vil: null, bb: [244, 37, 579, 161], top: 34, col: 0x7c8a6a, kind: "crater", dens: [160, 150, 120], sp: "cone", pin: [400, 112] },
    { id: "galecliff", name: "Galecliff Peaks", vil: "Skyforge", bb: [8, 51, 243, 192], top: 30, col: 0x7d9c7e, kind: "peaks", dens: [220, 90, 110], sp: "cone", pin: [125, 150] },
    { id: "duskdune", name: "Duskdune", vil: "Glasswind", bb: [562, 50, 796, 209], top: 22, col: 0xd5b278, kind: "mesa", dens: [25, 80, 60], sp: "dry", pin: [682, 135] },
    { id: "saltreach", name: "Saltreach", vil: "Wavecrest", bb: [5, 207, 182, 334], top: 20, col: 0x6aa687, kind: "hills", dens: [140, 160, 70], sp: "mist", pin: [98, 266] },
    { id: "cindervale", name: "Cindervale", vil: "Kindlehollow", bb: [257, 169, 534, 332], top: 12, col: 0x587f38, kind: "hills", dens: [450, 400, 40], sp: "autumn", pin: [360.5, 232] },
    { id: "firstlight", name: "Firstlight", vil: "Firstlight", bb: [561, 218, 783, 345], top: 14, col: 0x8cc46a, kind: "hills", dens: [60, 120, 15], sp: "town", pin: [668, 282] },
    { id: "ashmaw", name: "Ashmaw Citadel", vil: null, bb: [42, 342, 264, 499], top: 24, col: 0x4e3d37, kind: "volcano", dens: [80, 40, 140], sp: "dead", pin: [150, 436] },
    { id: "proving", name: "Proving Grounds", vil: null, bb: [288, 369, 444, 480], top: 10, col: 0x86b86a, kind: "hills", dens: [70, 80, 10], sp: "town", pin: [370.5, 444] },
    { id: "scrapgulch", name: "Scrapgulch", vil: "Scrapgulch", bb: [457, 423, 642, 540], top: 14, col: 0xa48a60, kind: "gulch", dens: [60, 110, 80], sp: "dead", pin: [552, 462] },
    { id: "redstone", name: "Redstone", vil: "Anvilrest", bb: [641, 349, 796, 513], top: 26, col: 0x8a4c38, kind: "hills", dens: [120, 90, 90], sp: "iron", pin: [722, 446] }
  ];
  var RI = {};
  REG.forEach(function (r, i) {
    r.i = i; RI[r.id] = r;
    r.cx = wx((r.bb[0] + r.bb[2]) / 2); r.cz = wz((r.bb[1] + r.bb[3]) / 2);
    r.hx = ((r.bb[2] - r.bb[0]) / 2 - SHRINK) * U; r.hz = ((r.bb[3] - r.bb[1]) / 2 - SHRINK) * U;
    r.rmin = Math.min(r.hx, r.hz);
    r.px = wx(r.pin[0]); r.pz = wz(r.pin[1]);
    r.x0 = r.cx - r.hx - 60; r.x1 = r.cx + r.hx + 60; r.z0 = r.cz - r.hz - 60; r.z1 = r.cz + r.hz + 60;
    r.colR = ((r.col >> 16) & 255) / 255; r.colG = ((r.col >> 8) & 255) / 255; r.colB = (r.col & 255) / 255;
  });
  /* full-detail areas (sl2map280.js): flattened to the plateau top */
  var AREAS = [
    { id: "F", name: "Firstlight", reg: "firstlight", x: 3000, z: -650, r0: 192, r1: 270 },
    { id: "CV", name: "Kindlehollow \u00b7 Cindervale", reg: "cindervale", x: -1928, z: -1450, r0: 200, r1: 280 },
    { id: "PG", name: "Proving Grounds", reg: "proving", x: -1768, z: 1942, r0: 125, r1: 190 }
  ];
  /* villages (sl2town281.js plans them): style, centre, radius; area villages ring the full-detail slice (rin = slice core) */
  var VILL = [
    { id: "firstlight", name: "Firstlight", sty: "town", reg: "firstlight", x: 3000, z: -650, r: 182, rin: 116, wall: 1, big: 1, area: "F", hallName: "Firstlight Hall", wg: "firstlight", maxHouses: 110,
      // m281d: Firstlight's core is a real town around the slice landmarks: the plaza (the slice's paved disc) with the
      // Lightfount, radial streets, two core rings, the main street south through the Waygate arch, farms past the south gate
      core: { inR: 27.2, plazaR: 26, plaza: "lightfount", radials: [-12, 28, 120, -125], radR: 150, rings: [52, 98], main: [80, 188], stalls: 10, shops: 6, fill: 46, decoR: 124, lampStep: 23,
        spawn: [0, 17], yaw: 0,
        farm: { lane: [0, 188, 0, 214, 98, 214], mill: [-26, 236, 0.5], barn: [18, 246, 3.14159],
          fields: [[-14, 199, 14, 9], [-32, 199, 14, 9], [-50, 201, 14, 9], [-14, 225, 14, 9], [-44, 222, 14, 9], [14, 199, 14, 9], [32, 199, 14, 9], [50, 201, 14, 9], [22, 228, 14, 9], [44, 230, 14, 9], [66, 232, 12, 8]],
          hay: [[6, 206], [-7, 232], [36, 216.5], [-30, 211]] } } },
    { id: "kindlehollow", name: "Kindlehollow", sty: "timber", reg: "cindervale", x: -1928, z: -1450, r: 190, rin: 124, big: 1, area: "CV", hallName: "Kindlehollow Lodge", wg: "kindlehollow" },
    { id: "proving", name: "Proving Grounds", sty: "arena", reg: "proving", x: -1768, z: 1942, r: 116, rin: 60, area: "PG", hallName: "Wardens' Hall", wg: "proving" },
    { id: "skyforge", name: "Skyforge", sty: "snow", reg: "galecliff", x: wx(125), z: wz(150), r: 106, wall: 1, hallName: "Skyforge Hold", wg: "skyforge" },
    { id: "wavecrest", name: "Wavecrest", sty: "stilt", reg: "saltreach", x: wx(91), z: wz(274), r: 106, hallName: "Tide Hall", wg: "wavecrest" },
    { id: "glasswind", name: "Glasswind", sty: "dome", reg: "duskdune", x: wx(682), z: wz(135), r: 106, wall: 1, hallName: "Glasswind Rotunda", wg: "glasswind" },
    { id: "anvilrest", name: "Anvilrest", sty: "iron", reg: "redstone", x: wx(722), z: wz(446), r: 106, wall: 1, hallName: "Anvil Hall", wg: "anvilrest" },
    { id: "scrapgulch", name: "Scrapgulch", sty: "shanty", reg: "scrapgulch", x: wx(552), z: wz(462), r: 96, hallName: "Boss's Shack", wg: "scrapgulch" },
    { id: "founders", name: "Founders' Rest", sty: "hamlet", reg: "riftmouth", x: wx(322), z: wz(96), r: 78, hallName: "Founders' Lodge", wg: "founders" },
    { id: "riftcamp", name: "Riftmouth Camp", sty: "camp", reg: "riftmouth", x: wx(400), z: wz(112) + 450, r: 72, wall: 1, hallName: "Camp Command", wg: "riftmouth" },
    { id: "citadel", name: "Ashmaw Citadel", sty: "fortress", reg: "ashmaw", x: -4807, z: 1455, r: 96, wall: 1, hallName: "Citadel Keep", wg: null },
    /* hamlets: farmsteads, fishing hooks, caravan stops and outposts on gentle ground between the big villages
       (spots picked by tools/pick_hamlets.js: flat, dry, away from rivers, landmarks and Waygates) */
    { id: "hollowstep", name: "Hollowstep", sty: "hamlet", reg: "riftmouth", x: -532, z: -4262, r: 52, hamlet: 1, maxHouses: 12, hallName: "Hollowstep Elder's House", wg: null },
    { id: "rimeholm", name: "Rimeholm", sty: "snow", reg: "galecliff", x: -7380, z: -3462, r: 52, hamlet: 1, maxHouses: 12, hallName: "Rimeholm Elder's House", wg: null },
    { id: "frostmere", name: "Frostmere", sty: "snow", reg: "galecliff", x: -6100, z: -4134, r: 52, hamlet: 1, maxHouses: 12, hallName: "Frostmere Elder's House", wg: null },
    { id: "sandreed", name: "Sandreed", sty: "dome", reg: "duskdune", x: 1516, z: -3094, r: 52, hamlet: 1, maxHouses: 12, hallName: "Sandreed Elder's House", wg: null },
    { id: "miragewell", name: "Mirage Well", sty: "dome", reg: "duskdune", x: 4236, z: -3990, r: 52, hamlet: 1, maxHouses: 12, hallName: "Mirage Well Elder's House", wg: null },
    { id: "brinehook", name: "Brinehook", sty: "stilt", reg: "saltreach", x: -5284, z: -1574, r: 52, hamlet: 1, maxHouses: 12, hallName: "Brinehook Elder's House", wg: null },
    { id: "gullsrest", name: "Gullsrest", sty: "stilt", reg: "saltreach", x: -7268, z: -1414, r: 52, hamlet: 1, maxHouses: 12, hallName: "Gullsrest Elder's House", wg: null },
    { id: "saltmere", name: "Saltmere", sty: "stilt", reg: "saltreach", x: -5092, z: -358, r: 52, hamlet: 1, maxHouses: 12, hallName: "Saltmere Elder's House", wg: null },
    { id: "embergrove", name: "Embergrove", sty: "timber", reg: "cindervale", x: -3332, z: -966, r: 52, hamlet: 1, maxHouses: 12, hallName: "Embergrove Elder's House", wg: null },
    { id: "ashenbrook", name: "Ashenbrook", sty: "timber", reg: "cindervale", x: -1540, z: -102, r: 52, hamlet: 1, maxHouses: 12, hallName: "Ashenbrook Elder's House", wg: null },
    { id: "hearthwood", name: "Hearthwood", sty: "timber", reg: "cindervale", x: -228, z: -1638, r: 52, hamlet: 1, maxHouses: 12, hallName: "Hearthwood Elder's House", wg: null },
    { id: "millbrook", name: "Millbrook", sty: "hamlet", reg: "firstlight", x: 1660, z: -1174, r: 52, hamlet: 1, maxHouses: 12, hallName: "Millbrook Elder's House", wg: null },
    { id: "larkfield", name: "Larkfield", sty: "hamlet", reg: "firstlight", x: 4252, z: -1302, r: 52, hamlet: 1, maxHouses: 12, hallName: "Larkfield Elder's House", wg: null },
    { id: "dawnmere", name: "Dawnmere", sty: "hamlet", reg: "firstlight", x: 4412, z: -22, r: 52, hamlet: 1, maxHouses: 12, hallName: "Dawnmere Elder's House", wg: null },
    { id: "blackpikepost", name: "Blackpike Post", sty: "camp", reg: "ashmaw", x: -6740, z: 906, r: 52, hamlet: 1, maxHouses: 12, hallName: "Blackpike Post Elder's House", wg: null },
    { id: "cinderwatch", name: "Cinder Watch", sty: "camp", reg: "ashmaw", x: -6580, z: 2314, r: 62, hamlet: 1, maxHouses: 12, hallName: "Cinder Watch Elder's House", wg: null },
    { id: "wardensford", name: "Wardensford", sty: "timber", reg: "proving", x: -948, z: 1018, r: 52, hamlet: 1, maxHouses: 12, hallName: "Wardensford Elder's House", wg: null },
    { id: "oakshield", name: "Oakshield", sty: "timber", reg: "proving", x: -2804, z: 1434, r: 52, hamlet: 1, maxHouses: 12, hallName: "Oakshield Elder's House", wg: null },
    { id: "tincanflats", name: "Tincan Flats", sty: "shanty", reg: "scrapgulch", x: -196, z: 2650, r: 52, hamlet: 1, maxHouses: 12, hallName: "Tincan Flats Elder's House", wg: null },
    { id: "rattlebone", name: "Rattlebone", sty: "shanty", reg: "scrapgulch", x: 2236, z: 3130, r: 52, hamlet: 1, maxHouses: 12, hallName: "Rattlebone Elder's House", wg: null },
    { id: "cinderforge", name: "Cinderforge", sty: "iron", reg: "redstone", x: 2908, z: 922, r: 52, hamlet: 1, maxHouses: 12, hallName: "Cinderforge Elder's House", wg: null },
    { id: "rustvale", name: "Rustvale", sty: "iron", reg: "redstone", x: 4764, z: 1146, r: 52, hamlet: 1, maxHouses: 12, hallName: "Rustvale Elder's House", wg: null }
  ];
  var VI = {};
  VILL.forEach(function (v, i) { v.i = i; VI[v.id] = v; v.rin = v.rin || 0; });
  /* low-detail landmarks and the pad villages: flattened pads (r0 flat, r1 blend) */
  var PADS = [];
  VILL.forEach(function (v) { if (!v.area) PADS.push({ reg: v.reg, name: v.name, x: v.x, z: v.z, r0: v.r + 16, r1: v.r + 90, vil: v.id }); });
  PADS.push({ reg: "riftmouth", name: "The Wellspring", x: wx(430), z: wz(64), r0: 44, r1: 90 });
  /* points of interest: dungeons, ruins, shrines, traders (svg pins; snapped to dry, gentle ground by the road baker) */
  var POI = [
    { id: "frostbite", name: "Frostbite Hollow", kind: "dungeon", reg: "galecliff", s: [190, 96] },
    { id: "glassworks", name: "Sunken Glassworks", kind: "dungeon", reg: "duskdune", s: [630, 150] },
    { id: "tidecaller", name: "Tidecaller Grotto", kind: "dungeon", reg: "saltreach", s: [40, 300] },
    { id: "emberroot", name: "Emberroot Warren", kind: "dungeon", reg: "cindervale", s: [430, 296] },
    { id: "slagvein", name: "Slagvein Mine", kind: "dungeon", reg: "redstone", s: [760, 410] },
    { id: "ashvault", name: "Ashvault Depths", kind: "dungeon", reg: "ashmaw", s: [96, 470] },
    { id: "wellspring", name: "The Wellspring", kind: "gate", reg: "riftmouth", s: [430, 64] },
    { id: "brokenring", name: "Broken Ring Ruins", kind: "ruin", reg: "riftmouth", s: [505, 128] },
    { id: "drowned", name: "Drowned Shrine", kind: "shrine", reg: "saltreach", s: [56, 236] },
    { id: "watchtower", name: "Old Watchtower", kind: "tower", reg: "firstlight", s: [612, 258] },
    { id: "hideout", name: "Outlaw Hideout", kind: "hideout", reg: "scrapgulch", s: [505, 500] },
    { id: "lumen", name: "Lumen Fountain", kind: "fountain", reg: "cindervale", s: [398, 268], dx: 0, dz: 26 },
    { id: "fountaintrader", name: "Fountain Road Trader", kind: "stall", reg: "cindervale", s: [440, 250] },
    { id: "eastfield", name: "Eastfield Trader", kind: "stall", reg: "firstlight", s: [742, 308] },
    { id: "trailtrader", name: "Skyforge Trail Trader", kind: "stall", reg: "galecliff", s: [96, 178] },
    { id: "caravan", name: "Glasswind Caravan", kind: "stall", reg: "duskdune", s: [724, 172] },
    { id: "anvilroad", name: "Anvil Road Trader", kind: "stall", reg: "redstone", s: [700, 470] },
    { id: "pillar", name: "Pillar of Ending", kind: "pillar", reg: "riftmouth", s: [400, 112], dz: 132 },
    { id: "wardens", name: "Wardens' Watch", kind: "wardens", reg: "riftmouth", s: [399, 46], dz: 70 },
    { id: "emberpeak", name: "Emberpeak Lookout", kind: "tower", reg: "ashmaw", s: [214, 470] },
    { id: "saltmarsh", name: "Saltmarsh Shrine", kind: "shrine", reg: "proving", s: [320, 400] },
    { id: "dunewatch", name: "Dunewatch Tower", kind: "tower", reg: "duskdune", s: [625, 80] },
    { id: "glassbone", name: "Glassbone Ruins", kind: "ruin", reg: "duskdune", s: [770, 170] },
    { id: "rimeshrine", name: "Rimebell Shrine", kind: "shrine", reg: "galecliff", s: [45, 180] },
    { id: "millroad", name: "Millroad Trader", kind: "stall", reg: "firstlight", s: [600, 330] },
    { id: "dawnshrine", name: "Hilltop Dawn Shrine", kind: "shrine", reg: "firstlight", s: [640, 300] },
    { id: "emberstone", name: "Emberstone Circle", kind: "ruin", reg: "cindervale", s: [330, 300] },
    { id: "cinderspire", name: "Cinderspire Lookout", kind: "tower", reg: "ashmaw", s: [150, 470] },
    { id: "hollowgate", name: "Hollowgate Ruins", kind: "ruin", reg: "riftmouth", s: [480, 130] },
    { id: "ironcairn", name: "Ironcairn Shrine", kind: "shrine", reg: "redstone", s: [760, 470] },
    { id: "tidewatch", name: "Tidewatch Tower", kind: "tower", reg: "saltreach", s: [60, 300] },
    { id: "reedmarket", name: "Reedside Trader", kind: "stall", reg: "proving", s: [340, 470] },
    { id: "orecart", name: "Old Orecart Ruins", kind: "ruin", reg: "scrapgulch", s: [590, 490] }
  ];
  var PO = {};
  POI.forEach(function (p, i) { p.i = i; PO[p.id] = p; p.x = wx(p.s[0]) + (p.dx || 0); p.z = wz(p.s[1]) + (p.dz || 0); });
  var CRATER = { x: wx(400), z: wz(112) }, VOLC = { x: wx(150), z: wz(436) };
  /* rivers (svg polylines, carved below sea level, run off the plateau edge as waterfalls) */
  var RIVERS = [
    [[160, 62], [152, 104], [146, 130], [158, 178], [150, 205]],
    [[60, 214], [74, 246], [122, 290], [150, 318], [176, 345]],
    [[700, 357], [688, 400], [676, 470], [662, 525]],
    [[470, 178], [452, 222], [462, 280], [488, 342]],
    [[700, 60], [712, 110], [742, 160], [768, 215]]
  ].map(function (p) {
    var pts = p.map(function (q) { return [wx(q[0]), wz(q[1])]; }), x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    pts.forEach(function (q) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); });
    return { pts: pts, x0: x0 - 40, x1: x1 + 40, z0: z0 - 40, z1: z1 + 40 };
  });
  function riverDist(x, z) {
    var best = 1e9;
    for (var r = 0; r < RIVERS.length; r++) {
      var R = RIVERS[r]; if (x < R.x0 || x > R.x1 || z < R.z0 || z > R.z1) continue;
      for (var i = 0; i + 1 < R.pts.length; i++) {
        var a = R.pts[i], b = R.pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz;
        var t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / L2, 0, 1), ex = x - a[0] - dx * t, ez = z - a[1] - dz * t, d = ex * ex + ez * ez;
        if (d < best) best = d;
      }
    }
    return Math.sqrt(best);
  }

  /* ------------------------------------------------ terrain height (analytic, cached on an 8 m grid) */
  function regEdge(r, x, z) {   // metres inside the plateau edge (negative = sea)
    var a = Math.abs(x - r.cx) / r.hx, b = Math.abs(z - r.cz) / r.hz, a2 = a * a, b2 = b * b;
    var d = Math.sqrt(Math.sqrt(a2 * a2 + b2 * b2));
    d += 0.05 * (Math.sin(x * 0.0021 + r.i) * Math.cos(z * 0.0017 - r.i) + 0.5 * Math.sin(x * 0.0063 + z * 0.0049));
    return (1 - d) * r.rmin;
  }
  function relief(r, x, z, e) {
    var k = sst(40, 240, e), n = 1.4 * Math.sin(x * 0.011 + r.i) * Math.cos(z * 0.009) + 0.8 * Math.sin(x * 0.023 + z * 0.017);
    var h = n * sst(10, 80, e);
    if (r.kind === "peaks") { var p = Math.sin(x * 0.0037 + 1) * Math.cos(z * 0.0043 + 0.4); h += k * 46 * Math.pow(Math.abs(p), 1.6) + k * 8 * Math.sin(x * 0.009) * Math.sin(z * 0.011); }
    else if (r.kind === "mesa") { var v = Math.sin(x * 0.0041) * Math.cos(z * 0.0036 + 0.7); h += k * (v > 0.42 ? 18 : v > 0.25 ? (v - 0.25) / 0.17 * 18 : 0); }
    else if (r.kind === "volcano") { var dv = Math.hypot(x - VOLC.x, z - VOLC.z); h += 74 * (1 - sst(70, 560, dv)) - 36 * (1 - sst(30, 95, dv)); }
    else if (r.kind === "crater") {
      var dc = Math.hypot(x - CRATER.x, z - CRATER.z); h += -15 * (1 - sst(140, 330, dc)) + 6 * sst(260, 420, dc) * (1 - sst(420, 600, dc));
      h += 96 * sst(wz(50), wz(26), z) * (x > wx(222) && x < wx(588) ? 1 : 0);   // the north cliff wall
    } else if (r.kind === "gulch") { var gq = Math.abs(Math.sin(x * 0.0029 + 0.8)); h -= k * 10 * (1 - sst(0.05, 0.25, gq)); }
    else h += k * 4 * Math.sin(x * 0.0051 + r.i) * Math.cos(z * 0.0047);
    return h;
  }
  function hCore(x, z) {
    var best = FLOOR, br = null, be = -1e9;
    for (var i = 0; i < REG.length; i++) {
      var r = REG[i]; if (x < r.x0 || x > r.x1 || z < r.z0 || z > r.z1) continue;
      var e = regEdge(r, x, z); if (e <= -12) continue;
      var s = sst(-10, CLIFF, e), h = FLOOR + (r.top + relief(r, x, z, e) - FLOOR) * s;
      if (h > best) { best = h; br = r; be = e; }
    }
    if (!br) return best;
    var top = br.top, w = 0, j;
    for (j = 0; j < AREAS.length; j++) { var A = AREAS[j], d = Math.hypot(x - A.x, z - A.z); if (d < A.r1) w = Math.max(w, 1 - sst(A.r0, A.r1, d)); }
    for (j = 0; j < PADS.length; j++) { var P = PADS[j], dp = Math.hypot(x - P.x, z - P.z); if (dp < P.r1) { w = Math.max(w, 1 - sst(P.r0, P.r1, dp)); if (P.reg !== br.id) top = RI[P.reg].top; } }
    if (w > 0 && be > 0) best = best + (top - best) * w * sst(0, CLIFF, be);
    return best;
  }
  function riverCut(x, z, h) { if (h > SEA) { var rd = riverDist(x, z); if (rd < 40) h = h + (SEA - 1.4 - h) * (1 - sst(7, 34, rd)); } return h; }
  function hRaw0(x, z) { return riverCut(x, z, hCore(x, z)); }   // terrain before road grading
  function hRaw(x, z) {   // terrain with roads graded in (smoothed profile, fully graded to 2.5 m beyond the edge, blended out by 9 m)
    var h0 = hCore(x, z), h = riverCut(x, z, h0);
    if (RD.ready && h0 > SEA + 1) { var d = roadQuery(x, z, 9, true); if (d < 9 && QR.graded && !QR.beyond && !(QR.nearHead && onBridge(x, z))) h += (QR.y - h) * (1 - sst(2.5, 9, d)); }   // the road bed is never carved by a river
    return h;
  }
  var GC = 8, GB = 32, GN = GB + 1, TILE = GC * GB, NTX = Math.ceil(MAPW / TILE), NTZ = Math.ceil(MAPH / TILE);
  var CACHE = new Map(), CACHE_MAX = 700;
  function block(bx, bz) {
    var key = bx * 1024 + bz, b = CACHE.get(key);
    if (b) return b;
    if (CACHE.size >= CACHE_MAX) CACHE.clear();
    b = new Float32Array(GN * GN);
    var ox = X0 + bx * TILE, oz = Z0 + bz * TILE;
    for (var j = 0; j < GN; j++) for (var i = 0; i < GN; i++) b[j * GN + i] = hRaw(ox + i * GC, oz + j * GC);
    CACHE.set(key, b); return b;
  }
  function hGrid(x, z) {   // terrain surface (sea floor included)
    var fx = (x - X0) / GC, fz = (z - Z0) / GC;
    if (fx < 0 || fz < 0 || fx >= NTX * GB || fz >= NTZ * GB) return FLOOR;
    var ix = Math.floor(fx), iz = Math.floor(fz), bx = (ix / GB) | 0, bz = (iz / GB) | 0, b = block(bx, bz);
    var lx = ix - bx * GB, lz = iz - bz * GB, tx = fx - ix, tz = fz - iz, k = lz * GN + lx;
    var a = b[k], c = b[k + 1], d = b[k + GN], e = b[k + GN + 1];
    return (a + (c - a) * tx) * (1 - tz) + (d + (e - d) * tx) * tz;
  }
  function ground(x, z) { var h = hGrid(x, z); return h < SEA - 0.35 ? SEA - 0.35 : h; }   // SL1 rule: shallow water is wadeable
  function regionAt(x, z) {
    var best = null, be = -1e9;
    for (var i = 0; i < REG.length; i++) { var r = REG[i]; if (x < r.x0 || x > r.x1 || z < r.z0 || z > r.z1) continue; var e = regEdge(r, x, z); if (e > be) { be = e; best = r; } }
    return be > -30 ? best : null;
  }
  function zone(x, z) {
    var j;
    for (j = 0; j < VILL.length; j++) { var V = VILL[j]; if (Math.abs(x - V.x) < V.r + 24 && Math.abs(z - V.z) < V.r + 24 && Math.hypot(x - V.x, z - V.z) < V.r + 24) return V.zname || V.name; }
    for (j = 0; j < POI.length; j++) { var Q = POI[j]; if (Math.abs(x - Q.x) < 45 && Math.abs(z - Q.z) < 45) return Q.name; }
    for (j = 0; j < AREAS.length; j++) if (Math.abs(x - AREAS[j].x) < AREAS[j].r0 && Math.abs(z - AREAS[j].z) < AREAS[j].r0) return AREAS[j].name;
    for (j = 0; j < PADS.length; j++) if (Math.abs(x - PADS[j].x) < PADS[j].r1 && Math.abs(z - PADS[j].z) < PADS[j].r1) return PADS[j].name;
    if (Math.abs(x - CRATER.x) < 330 && Math.abs(z - CRATER.z) < 330) return "Pillar of Ending \u00b7 The Riftmouth";
    var r = regionAt(x, z);
    if (r) { if (RD.ready && roadQuery(x, z, 1) < 1 && QR.e >= 0 && RD.E[QR.e].name) return RD.E[QR.e].name + " \u00b7 " + r.name; return r.name; }
    return onBridge(x, z) ? "Pilgrim Road" : "The Sea";
  }
  function clampPos(n) {
    if (n.x < BOUND.x0) n.x = BOUND.x0; else if (n.x > BOUND.x1) n.x = BOUND.x1;
    if (n.z < BOUND.z0) n.z = BOUND.z0; else if (n.z > BOUND.z1) n.z = BOUND.z1;
  }

  /* ------------------------------------------------ layout: bridges, Waygates, waterfalls (computed once) */
  var LINKS = [["cindervale", "riftmouth"], ["cindervale", "galecliff"], ["cindervale", "saltreach"], ["cindervale", "firstlight"],
    ["cindervale", "proving"], ["cindervale", "duskdune"], ["cindervale", "ashmaw"], ["cindervale", "scrapgulch"],
    ["galecliff", "riftmouth"], ["riftmouth", "duskdune"], ["duskdune", "firstlight"], ["firstlight", "redstone"],
    ["redstone", "scrapgulch"], ["scrapgulch", "proving"], ["proving", "ashmaw"], ["ashmaw", "saltreach"], ["saltreach", "galecliff"]];
  var WG = [   // Waygates: id, name, region, world x/z (the first three sit in the full-detail areas)
    { id: "firstlight", name: "Firstlight", reg: "firstlight", x: 3000, z: -578 },
    { id: "kindlehollow", name: "Kindlehollow", reg: "cindervale", x: -1832, z: -1460 },
    { id: "proving", name: "Proving Grounds", reg: "proving", x: 0, z: 0, pg: 1 },
    { id: "skyforge", name: "Skyforge", reg: "galecliff", x: wx(125), z: wz(150) + 70 },
    { id: "wavecrest", name: "Wavecrest", reg: "saltreach", x: wx(98) + 70, z: wz(266) },
    { id: "glasswind", name: "Glasswind", reg: "duskdune", x: wx(682), z: wz(135) + 70 },
    { id: "anvilrest", name: "Anvilrest", reg: "redstone", x: wx(722) - 70, z: wz(446) },
    { id: "scrapgulch", name: "Scrapgulch", reg: "scrapgulch", x: wx(552), z: wz(462) - 60 },
    { id: "ashmaw", name: "Ashmaw Outskirts", reg: "ashmaw", x: wx(205), z: wz(395) },
    { id: "riftmouth", name: "Riftmouth Crater Rim", reg: "riftmouth", x: wx(400), z: wz(112) + 400 },
    { id: "founders", name: "Founders' Rest", reg: "riftmouth", x: wx(430), z: wz(64) + 60 },
    { id: "fountain", name: "Lumen Fountain Road", reg: "cindervale", x: wx(398), z: wz(268) }
  ];
  var L = { done: false, bridges: [], falls: [] };
  function isLand(x, z) { return hRaw(x, z) > SEA + 2; }
  function shoreFrom(ax, az, bx, bz) {   // walk from a toward b, return the last land point before the water
    var dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len, lx = ax, lz = az;
    for (var t = 0; t < len; t += 8) { var x = ax + ux * t, z = az + uz * t; if (!(hCore(x, z) > SEA + 2)) return [lx, lz, t]; lx = x; lz = z; }
    return [lx, lz, len];
  }
  function layout() {
    if (L.done) return L;
    L.done = true;
    var core = W.__slMap280Core, pg = WG[2];
    if (core && core.PG) { var ix = core.PG[0], iz = core.PG[1], dx = core.F[0] - ix, dz = core.F[1] - iz, dl = Math.hypot(dx, dz); pg.x = ix + dx / dl * 90; pg.z = iz + dz / dl * 90; }
    else { pg.x = -1768 + 75; pg.z = 1942 - 50; }
    var WGI = {}; WG.forEach(function (g) { WGI[g.id] = g; });
    var ANAME = {}; AREAS.forEach(function (A) { ANAME[A.id] = A.name; });
    VILL.forEach(function (v) {
      v.zname = v.area ? ANAME[v.area] : v.name + " \u00b7 " + RI[v.reg].name;
      if (!v.area && v.wg && v.wg !== "riftmouth" && WGI[v.wg]) { WGI[v.wg].x = v.x; WGI[v.wg].z = v.z + Math.round(v.r * 0.62); }
    });
    var PV = VI.proving, gdx = pg.x - PV.x, gdz = pg.z - PV.z, gdl = Math.hypot(gdx, gdz) || 1; PV.gateDir = [gdx / gdl, gdz / gdl];
    PV.paths = [[PV.gateDir[0] * 50, PV.gateDir[1] * 50, PV.gateDir[0] * 94, PV.gateDir[1] * 94, 4]];
    LINKS.forEach(function (lk) {
      var A = RI[lk[0]], B = RI[lk[1]];
      var a = shoreFrom(A.px, A.pz, B.px, B.pz), b = shoreFrom(B.px, B.pz, A.px, A.pz);
      var dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz); if (len < 20) return;
      var ux = dx / len, uz = dz / len, ax = a[0] - ux * 14, az = a[1] - uz * 14, bx = b[0] + ux * 14, bz = b[1] + uz * 14;
      for (var ex = 0; ex < 60 && riverDist(ax, az) < 36 && isLand(ax - ux * 4, az - uz * 4); ex += 4) { ax -= ux * 4; az -= uz * 4; }
      for (ex = 0; ex < 60 && riverDist(bx, bz) < 36 && isLand(bx + ux * 4, bz + uz * 4); ex += 4) { bx += ux * 4; bz += uz * 4; }
      var y0 = ground(ax, az) + 0.15, y1 = ground(bx, bz) + 0.15;
      for (var ss = 2; ss <= 10; ss += 2) { y0 = Math.max(y0, ground(ax + ux * ss, az + uz * ss) + 0.15); y1 = Math.max(y1, ground(bx - ux * ss, bz - uz * ss) + 0.15); }   // the deck clears the bank it rests on
      var wetAny = false; for (var tt = 0; tt <= 1.0001; tt += 0.005) if (!(hCore(ax + (bx - ax) * tt, az + (bz - az) * tt) > SEA + 2)) { wetAny = true; break; }
      L.bridges.push({ a: lk[0], b: lk[1], ax: ax, az: az, bx: bx, bz: bz, y0: y0, y1: y1, len: Math.hypot(bx - ax, bz - az), hw: 3.2, land: wetAny ? 0 : 1 });
    });
    L.bridges.filter(function (b) { return !b.land; }).sort(function (p, q) { return q.len - p.len; }).slice(0, 3).forEach(function (b) { b.tower = true; });
    // waterfalls: where each river leaves its plateau, plus one cliff fall per region facing the sea
    RIVERS.forEach(function (R) {
      for (var i = R.pts.length - 2; i >= 0; i--) {
        var a = R.pts[i], b = R.pts[i + 1];
        for (var t = 0; t <= 1; t += 0.02) {
          var x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, r = regionAt(x, z);
          if (r && regEdge(r, x, z) < 6 && regEdge(r, x, z) > -4) { var nx = b[0] - a[0], nz = b[1] - a[1], nl = Math.hypot(nx, nz); L.falls.push({ x: x, z: z, ux: nx / nl, uz: nz / nl, top: r.top, w: 16 }); return; }
        }
      }
    });
    REG.forEach(function (r, i) {
      var ang = i * 2.4 + 0.6, ux = Math.cos(ang), uz = Math.sin(ang), s = shoreFrom(r.cx, r.cz, r.cx + ux * 6000, r.cz + uz * 6000);
      L.falls.push({ x: s[0], z: s[1], ux: ux, uz: uz, top: hRaw(s[0] - ux * 20, s[1] - uz * 20), w: 12 });
    });
    try { buildRoadNet(); } catch (e) { RD.ready = false; fail("roads", e); }
    return L;
  }
  function onBridge(x, z) {
    if (!L.done) return false;
    for (var i = 0; i < L.bridges.length; i++) {
      var b = L.bridges[i], dx = b.bx - b.ax, dz = b.bz - b.az, l2 = dx * dx + dz * dz, t = clamp(((x - b.ax) * dx + (z - b.az) * dz) / l2, 0, 1);
      if (b.land) continue; var ex = x - b.ax - dx * t, ez = z - b.az - dz * t; if (ex * ex + ez * ez < 36) return true;
    }
    return false;
  }
  function wgUnlocked(p) {
    var list = p && Array.isArray(p.sl2wg) ? p.sl2wg : null;
    if (!list) { try { list = JSON.parse(ls("slM280wg") || "[]"); } catch (e) { list = []; } }
    if (list.indexOf("firstlight") < 0) list = ["firstlight"].concat(list);
    return list;
  }
  function wgUnlock(p, id) {
    var list = wgUnlocked(p); if (list.indexOf(id) >= 0) return false;
    list.push(id); if (p) p.sl2wg = list.slice(); lset("slM280wg", JSON.stringify(list)); return true;
  }

  /* ------------------------------------------------ road network (baked by tools/bake_roads.js into sl2roads281.js) */
  /* RD.E: edges { pts [x,z,...], cum, len, cls (0 main, 1 path, 2 street), br (0 road, 1 island bridge, 2 river bridge,
     3 village street), hw, prof (graded heights every ps metres; streets and bridges have none), name, vil }.
     RD.S: segments (stride 6: ax, az, bx, bz, edge, point index) bucketed in RD.grid (32 m cells, padded by hw + 8). */
  var RD = { ready: false, E: [], S: [], grid: new Map(), nodes: [], signs: [], data: null, stats: { km: 0, mainKm: 0, pathKm: 0, streetKm: 0, junctions: 0, signposts: 0, riverBridges: 0, edges: 0 } };
  var QR = { d: 1e9, e: -1, y: 0, graded: false, cls: 0, br: 0, t: 0, k: 0 };
  var RC = 32, HWC = [3.0, 1.8, 2.3], PS = 6;
  function rkey(ix, iz) { return ix * 4096 + iz; }
  function addEdge(E) {
    var p = E.pts, n = p.length / 2, cum = new Float32Array(n), Lc = 0, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (var i = 0; i < n; i++) {
      if (i > 0) { Lc += Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]); cum[i] = Lc; }
      x0 = Math.min(x0, p[i * 2]); x1 = Math.max(x1, p[i * 2]); z0 = Math.min(z0, p[i * 2 + 1]); z1 = Math.max(z1, p[i * 2 + 1]);
    }
    E.cum = cum; E.len = Lc; E.id = RD.E.length; E.x0 = x0 - E.hw - 4; E.x1 = x1 + E.hw + 4; E.z0 = z0 - E.hw - 4; E.z1 = z1 + E.hw + 4;
    RD.E.push(E); return E;
  }
  function indexEdge(E) {
    var p = E.pts, pad = E.hw + 8, S = RD.S;
    for (var i = 0; i + 3 < p.length; i += 2) {
      var sid = S.length / 6; S.push(p[i], p[i + 1], p[i + 2], p[i + 3], E.id, i / 2);
      var ix0 = Math.floor((Math.min(p[i], p[i + 2]) - pad - X0) / RC), ix1 = Math.floor((Math.max(p[i], p[i + 2]) + pad - X0) / RC);
      var iz0 = Math.floor((Math.min(p[i + 1], p[i + 3]) - pad - Z0) / RC), iz1 = Math.floor((Math.max(p[i + 1], p[i + 3]) + pad - Z0) / RC);
      for (var iz = iz0; iz <= iz1; iz++) for (var ix = ix0; ix <= ix1; ix++) {
        var k = rkey(ix, iz), list = RD.grid.get(k); if (!list) { list = []; RD.grid.set(k, list); } list.push(sid);
      }
    }
  }
  /* distance from (x, z) to the nearest road edge (0 = on the road's edge line, negative = on the road), or 1e9 when none
     is within pad; fills QR (graded height, class) for the nearest road. Allocation free. */
  function roadQuery(x, z, pad, gOnly) {
    QR.d = 1e9; QR.e = -1;
    if (!RD.ready) return 1e9;
    var list = RD.grid.get(rkey(Math.floor((x - X0) / RC), Math.floor((z - Z0) / RC)));
    if (!list) return 1e9;
    var S = RD.S, best = 1e9, bi = -1, bt = 0;
    for (var q = 0; q < list.length; q++) {
      var o = list[q] * 6; if (gOnly && !RD.E[S[o + 4]].prof) continue;
      var ax = S[o], az = S[o + 1], dx = S[o + 2] - ax, dz = S[o + 3] - az, l2 = dx * dx + dz * dz;
      var t = l2 > 0 ? ((x - ax) * dx + (z - az) * dz) / l2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
      var ex = x - ax - dx * t, ez = z - az - dz * t, d = Math.sqrt(ex * ex + ez * ez) - RD.E[S[o + 4]].hw;
      if (d < best) { best = d; bi = o; bt = t; }
    }
    if (bi < 0 || best > pad) return 1e9;
    var E = RD.E[S[bi + 4]], k = S[bi + 5];
    QR.d = best; QR.e = E.id; QR.cls = E.cls; QR.br = E.br; QR.graded = !!E.prof; QR.t = bt; QR.k = k;
    // past the end of a road that starts at a bridge head (over the bridge side): the road bed does not grade there
    QR.beyond = (k === 0 && bt <= 0 && E.headA) || (k === E.pts.length / 2 - 2 && bt >= 1 && E.headB) ? true : false;
    var sAt = E.cum ? E.cum[k] + (E.cum[k + 1] - E.cum[k]) * bt : 0;
    QR.nearHead = (E.headA && sAt < 30) || (E.headB && E.len - sAt < 30) ? true : false;
    if (E.prof) QR.y = profAt(E, E.cum[k] + (E.cum[k + 1] - E.cum[k]) * bt);
    return best;
  }
  function profAt(E, s) {
    var pr = E.prof, f = s / E.ps, i = Math.floor(f); if (i < 0) return pr[0]; if (i >= pr.length - 1) return pr[pr.length - 1];
    return pr[i] + (pr[i + 1] - pr[i]) * (f - i);
  }
  /* point + unit tangent at arc length s along an edge (k = hint index, returned in out[4]) */
  function edgeAt(E, s, out, k) {
    var p = E.pts, cum = E.cum, n = cum.length; k = k || 0;
    if (s <= 0) k = 0; else { while (k < n - 2 && cum[k + 1] < s) k++; while (k > 0 && cum[k] > s) k--; }
    var l = cum[k + 1] - cum[k], t = l > 0 ? clamp((s - cum[k]) / l, 0, 1) : 0, dx = p[k * 2 + 2] - p[k * 2], dz = p[k * 2 + 3] - p[k * 2 + 1], dl = Math.hypot(dx, dz) || 1;
    out[0] = p[k * 2] + dx * t; out[1] = p[k * 2 + 1] + dz * t; out[2] = dx / dl; out[3] = dz / dl; out[4] = k;
    return out;
  }
  function nodeHeight(N) {
    if (N.by != null) return N.by;
    return Math.max(hRaw0(N.x, N.z), SEA + 0.6);
  }
  function gradeEdge(E, ha, hb) {   // smoothed terrain profile, pinned to its end heights (junctions match)
    var n = Math.max(2, Math.ceil(E.len / PS) + 1), pr = new Float32Array(n), tmp = new Float32Array(n), o = [0, 0, 0, 0, 0], k = 0, i, j, pass;
    E.ps = E.len / (n - 1);
    for (i = 0; i < n; i++) { edgeAt(E, i * E.ps, o, k); k = o[4]; pr[i] = Math.max(hRaw0(o[0], o[1]), SEA + 0.6); }
    for (pass = 0; pass < 3; pass++) {
      for (i = 0; i < n; i++) { var s = 0, c = 0; for (j = Math.max(0, i - 3); j <= Math.min(n - 1, i + 3); j++) { s += pr[j]; c++; } tmp[i] = s / c; }
      for (i = 0; i < n; i++) pr[i] = tmp[i];
    }
    var da = ha - pr[0], db = hb - pr[n - 1], fade = Math.min(E.len * 0.5, 60);   // pin the ends (junctions match), fading out over 60 m
    for (i = 0; i < n; i++) { var s0 = i * E.ps, s1 = E.len - s0; pr[i] += da * (1 - sst(0, fade, s0)) + db * (1 - sst(0, fade, s1)); }
    E.prof = pr;
  }
  /* roads into a pad village stop at the plaza's edge (the plaza is paved; its well and stalls stay off the road) */
  var PLAZA_TRIM0 = 13;
  function revPts(p) { var o = [], i; for (i = p.length - 2; i >= 0; i -= 2) o.push(p[i], p[i + 1]); return o; }
  function trimEnd(p, N, R) {   // cut the polyline where it comes within R (default PLAZA_TRIM) of node N (its last point)
    if (!N) return p;
    var PLAZA_TRIM = R || PLAZA_TRIM0;
    var n = p.length / 2, i;
    if (R) {   // a footprint: cut where the line first comes within R (a path that curls round it never cuts across)
      for (i = 0; i < n - 1; i++) {
        var sx = p[i * 2 + 2] - p[i * 2], sz = p[i * 2 + 3] - p[i * 2 + 1], sl2 = sx * sx + sz * sz, st = sl2 > 0 ? ((N.x - p[i * 2]) * sx + (N.z - p[i * 2 + 1]) * sz) / sl2 : 0; st = st < 0 ? 0 : st > 1 ? 1 : st;
        if (Math.hypot(p[i * 2] + sx * st - N.x, p[i * 2 + 1] + sz * st - N.z) < R) break;
      }
      if (i >= n - 1 || Math.hypot(p[i * 2] - N.x, p[i * 2 + 1] - N.z) < R) { if (i === 0) return p; i = Math.max(0, i - 1); }
      var cx0 = p[i * 2], cz0 = p[i * 2 + 1], dx0 = p[i * 2 + 2] - cx0, dz0 = p[i * 2 + 3] - cz0, l0 = 0, h0 = 1;
      for (var it0 = 0; it0 < 24; it0++) { var m0 = (l0 + h0) / 2, tt = m0; var ok = true;   // largest t with the line up to t outside R
        var qx = cx0 + dx0 * tt, qz = cz0 + dz0 * tt; if (Math.hypot(qx - N.x, qz - N.z) < R) ok = false; else { var l2b = dx0 * dx0 + dz0 * dz0, tc = l2b > 0 ? ((N.x - cx0) * dx0 + (N.z - cz0) * dz0) / l2b : 0; if (tc > 0 && tc < tt && Math.hypot(cx0 + dx0 * tc - N.x, cz0 + dz0 * tc - N.z) < R) ok = false; }
        if (ok) l0 = m0; else h0 = m0; }
      var o2 = p.slice(0, i * 2 + 2); o2.push(cx0 + dx0 * l0, cz0 + dz0 * l0);
      while (o2.length >= 6) {   // no stub segment at the end: fold it into the one before when that chord stays clear
        var m2 = o2.length, ex = o2[m2 - 2], ez = o2[m2 - 1], px2 = o2[m2 - 6], pz2 = o2[m2 - 5];
        if (Math.hypot(ex - o2[m2 - 4], ez - o2[m2 - 3]) >= 5) break;
        var gx = ex - px2, gz = ez - pz2, gl = gx * gx + gz * gz, gt = gl > 0 ? ((N.x - px2) * gx + (N.z - pz2) * gz) / gl : 0; gt = gt < 0 ? 0 : gt > 1 ? 1 : gt;
        if (Math.hypot(px2 + gx * gt - N.x, pz2 + gz * gt - N.z) < R) break;
        o2.splice(m2 - 4, 2);
      }
      return o2.length >= 4 ? o2 : p;
    }
    for (i = n - 2; i >= 0; i--) if (Math.hypot(p[i * 2] - N.x, p[i * 2 + 1] - N.z) >= PLAZA_TRIM) break;
    if (i < 0) return p;
    var ax = p[i * 2], az = p[i * 2 + 1], bx = p[i * 2 + 2], bz = p[i * 2 + 3], lo = 0, hi = 1;
    for (var it = 0; it < 20; it++) { var m = (lo + hi) / 2; if (Math.hypot(ax + (bx - ax) * m - N.x, az + (bz - az) * m - N.z) >= PLAZA_TRIM) lo = m; else hi = m; }
    var out = p.slice(0, i * 2 + 2); out.push(ax + (bx - ax) * lo, az + (bz - az) * lo);
    return out.length >= 4 ? out : p;
  }
  /* signposts: moved (at most 14 m) to the nearest spot whose whole footprint (posts and boards) is clear of every
     road, street, walkway and bridge with its verge, of other signs, Waygates and landmarks, and stands on level dry
     ground. A spot that is already clear is kept. */
  function signR(sg) { return sg.kind === 1 ? 1.75 : 1.7; }
  /* true when the rendered terrain of every tier rises at most up above its height at (x, z) within radius r */
  function levelAt(x, z, r, up) {
    for (var t = 0; t < TIERS.res.length; t++) {
      var st = TILE / TIERS.res[t], c = meshHT(x, z, st);
      for (var k = 0; k < 8; k++) { var a = k * 0.7854; if (meshHT(x + Math.cos(a) * r, z + Math.sin(a) * r, st) > c + up) return false; }
    }
    return true;
  }
  /* ground under a village object at every tier, relative to the village pad height y: [lowest, highest] */
  function padDev(y) {
    return function (x, z) {
      var lo = 1e9, hi = -1e9;
      for (var t = 0; t < TIERS.res.length; t++) { var h = meshHT(x, z, TILE / TIERS.res[t]); if (h < lo) lo = h; if (h > hi) hi = h; }
      return [lo - y, hi - y];
    };
  }
  function signClear(sg, x, z, relief) {
    var R = signR(sg), i, o, d;
    if (hRaw(x, z) < SEA + 0.8 || riverDist(x, z) < 12) return false;
    var hs = [hRaw(x + 0.9, z), hRaw(x - 0.9, z), hRaw(x, z + 0.9), hRaw(x, z - 0.9), hRaw(x, z)];
    if (Math.max.apply(null, hs) - Math.min.apply(null, hs) > (relief || 0.35)) return false;
    if (!levelAt(x, z, Math.min(R, 1.6), 0.4)) return false;   // posts never half-buried on the rendered ground of any tier
    var list = RD.grid.get(rkey(Math.floor((x - X0) / RC), Math.floor((z - Z0) / RC))), S = RD.S;
    if (list) for (i = 0; i < list.length; i++) {
      o = list[i] * 6; var E = RD.E[S[o + 4]], ax = S[o], az = S[o + 1], dx = S[o + 2] - ax, dz = S[o + 3] - az, l2 = dx * dx + dz * dz;
      var t = l2 > 0 ? ((x - ax) * dx + (z - az) * dz) / l2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
      d = Math.hypot(x - ax - dx * t, z - az - dz * t) - E.hw - (E.br === 1 || E.br === 2 ? 1.2 : 1.4);
      if (d < R + 0.3) return false;
    }
    for (i = 0; i < L.bridges.length; i++) {
      var b = L.bridges[i]; if (b.land) continue;
      var bx = b.bx - b.ax, bz = b.bz - b.az, bl2 = bx * bx + bz * bz, tb = bl2 > 0 ? ((x - b.ax) * bx + (z - b.az) * bz) / bl2 : 0; tb = tb < 0 ? 0 : tb > 1 ? 1 : tb;
      if (Math.hypot(x - b.ax - bx * tb, z - b.az - bz * tb) < b.hw + 1.6 + R) return false;
    }
    for (i = 0; i < RD.signs.length; i++) { o = RD.signs[i]; if (o !== sg && o.fit && Math.hypot(o.x - x, o.z - z) < R + signR(o) + 0.6) return false; }
    for (i = 0; i < WG.length; i++) if (Math.hypot(WG[i].x - x, WG[i].z - z) < 4.3 + R + 0.8) return false;
    for (i = 0; i < POI.length; i++) { var q = POI[i]; if (Math.abs(q.x - x) < 40 && Math.abs(q.z - z) < 40 && Math.hypot(q.x - x, q.z - z) < poiFootR(q) + R + 0.8) return false; }
    for (i = 0; i < VILL.length; i++) { var V = VILL[i]; if (Math.hypot(V.x - x, V.z - z) < V.r + (sg.kind === 1 ? 2 : 4)) return false; }
    return true;
  }
  function fitSign(sg) {
    var x0 = sg.x, z0 = sg.z, r, k, a0 = sg.yaw || 0;
    sg.fit = false;
    if (!signClear(sg, x0, z0)) {
      var found = false;
      for (var pass = 0; pass < 3 && !found; pass++) for (r = pass === 2 ? 24.5 : 0.5; r <= (pass === 2 ? 40 : pass ? 24 : 14) && !found; r += 0.5) for (k = 0; k < 16 && !found; k++) {
        var a = a0 + k * Math.PI / 8, x = x0 + Math.cos(a) * r, z = z0 + Math.sin(a) * r;
        if (signClear(sg, x, z, pass ? 0.9 : 0.35)) { sg.x = Math.round(x * 10) / 10; sg.z = Math.round(z * 10) / 10; sg.moved = r; found = true; }
      }
      if (!found) { sg.unfit = true; RD.stats.signUnfit = (RD.stats.signUnfit | 0) + 1; }
    }
    sg.fit = true;
    var key = rkey(Math.floor((sg.x - X0) / RC), Math.floor((sg.z - Z0) / RC)), cl = RD.signGrid.get(key); if (!cl) RD.signGrid.set(key, cl = []); cl.push(sg);
  }
  function nearSign(x, z, r) {   // a signpost within r (plants keep clear of them)
    if (!RD.signGrid) return false;
    var ix = Math.floor((x - X0) / RC), iz = Math.floor((z - Z0) / RC);
    for (var dz = -1; dz <= 1; dz++) for (var dx = -1; dx <= 1; dx++) { var cl = RD.signGrid.get(rkey(ix + dx, iz + dz)); if (cl) for (var i = 0; i < cl.length; i++) if (Math.hypot(cl[i].x - x, cl[i].z - z) < r + signR(cl[i])) return true; }
    return false;
  }
  function nodeFootR(N) {   // landmark / Waygate nodes: footprint radius (drawn geometry below head height) + 0.8 m approach
    if (!N || (N.kind !== 4 && N.kind !== 5)) return 0;
    if (N.footR != null) return N.footR;
    var r = 0, i;
    if (N.kind === 4) { for (i = 0; i < POI.length; i++) if (Math.abs(POI[i].x - N.x) < 1 && Math.abs(POI[i].z - N.z) < 1) { r = poiFootR(POI[i]); break; } }
    else { for (i = 0; i < WG.length; i++) if (Math.abs(WG[i].x - N.x) < 1.5 && Math.abs(WG[i].z - N.z) < 1.5) { r = 4.3; break; } }
    N.footR = r > 0 ? r + 0.8 : 0;
    return N.footR;
  }
  function buildRoadNet() {
    var D = W.__slRoads281; RD.data = D || null;
    if (!D || !D.e || !D.n) return;
    // POI positions from the baker (snapped to dry, gentle ground)
    if (D.p) POI.forEach(function (q) { var s = D.p[q.id]; if (s) { q.x = s[0]; q.z = s[1]; if (s[2] != null) q.yaw = s[2]; } });   // the door faces its path
    var nodes = D.n.map(function (a, i) { return { i: i, x: a[0], z: a[1], kind: a[2], name: a[3] || "", deg: 0 }; });
    RD.nodes = nodes;
    var isl = L.bridges.filter(function (b) { return !b.river; });
    D.e.forEach(function (a) {
      var E = { a: a[0], b: a[1], cls: a[2], br: a[3], lk: a[4], name: a[5] || "", pts: a[6].slice() };
      if (E.br === 0 && nodes[E.a].kind === 1) E.pts = revPts(trimEnd(revPts(E.pts), nodes[E.a]));
      if (E.br === 0 && nodes[E.b].kind === 1) E.pts = trimEnd(E.pts, nodes[E.b]);
      // paths stop at the landmark / Waygate footprint (its door side), never run into it
      if (E.br === 0) { var ra = nodeFootR(nodes[E.a]), rb = nodeFootR(nodes[E.b]); if (ra > 0) E.pts = revPts(trimEnd(revPts(E.pts), nodes[E.a], ra)); if (rb > 0) E.pts = trimEnd(E.pts, nodes[E.b], rb); }
      E.hw = E.br === 1 ? 3.2 : E.br === 2 ? 2.6 : HWC[E.cls];
      nodes[E.a].deg++; nodes[E.b].deg++;
      if (E.br === 0) { E.headA = nodes[E.a].kind === 2 || nodes[E.a].kind === 3; E.headB = nodes[E.b].kind === 2 || nodes[E.b].kind === 3; }
      if (E.br === 1) { var B = isl[E.lk]; if (B) { nodes[E.a].by = B.y0 - 0.15; nodes[E.b].by = B.y1 - 0.15; E.bridge = B; } }
      addEdge(E);
    });
    RD.E.forEach(function (E) {
      if (E.br === 2) {   // river bridge: a small stone arch between the two banks
        var ya = nodeHeight(nodes[E.a]), yb = nodeHeight(nodes[E.b]), p = E.pts, n2 = p.length;
        var B = { a: "river", b: "river", ax: p[0], az: p[1], bx: p[n2 - 2], bz: p[n2 - 1], y0: ya + 0.15, y1: yb + 0.15, len: E.len, hw: 2.6, river: 1, arch: Math.min(2.4, E.len * 0.03) };
        L.bridges.push(B); E.bridge = B; RD.stats.riverBridges++;
      }
    });
    RD.E.forEach(function (E) { if (E.br === 0) gradeEdge(E, nodeHeight(nodes[E.a]), nodeHeight(nodes[E.b])); indexEdge(E); });
    RD.signs = (D.s || []).map(function (s) { return { x: s[0], z: s[1], yaw: s[2], boards: s[3] || [], kind: s[4] || 0 }; });
    RD.stats.junctions = nodes.filter(function (N) { return N.kind === 0 && N.deg >= 3; }).length;
    RD.stats.signposts = RD.signs.length;
    RD.ready = true;
    RD.signGrid = new Map(); RD.signs.forEach(fitSign);   // needs the graded terrain
    roadStats();
    CACHE.clear();
  }
  function roadStats() {
    var st = RD.stats; st.km = 0; st.mainKm = 0; st.pathKm = 0; st.streetKm = 0; st.edges = RD.E.length; st.bridgeKm = 0; st.walkKm = 0; st.walks = 0;
    RD.E.forEach(function (E) { var k = E.len / 1000; st.km += k; if (E.br === 1 || E.br === 2) st.bridgeKm += k; else if (E.cls === 0) st.mainKm += k; else if (E.cls === 1) st.pathKm += k; else if (E.cls === 3) { st.walkKm += k; st.walks++; } else st.streetKm += k; });
    ["km", "mainKm", "pathKm", "streetKm", "bridgeKm", "walkKm"].forEach(function (k) { st[k] = Math.round(st[k] * 10) / 10; });
  }
  /* ------------------------------------------------ villages: plan (once, lazily), streets join the road index */
  function villageRoads(V) {   // baked road pieces within R + 40 of the centre
    var out = [], R = V.r + 40;
    RD.E.forEach(function (E) {
      if (E.br === 3 || E.x1 < V.x - R || E.x0 > V.x + R || E.z1 < V.z - R || E.z0 > V.z + R) return;
      var p = E.pts, cur = [];
      for (var i = 0; i < p.length; i += 2) {
        var inside = Math.hypot(p[i] - V.x, p[i + 1] - V.z) < R;
        if (inside) { if (!cur.length && i > 0) cur.push(p[i - 2], p[i - 1]); cur.push(p[i], p[i + 1]); }
        else if (cur.length) { cur.push(p[i], p[i + 1]); if (cur.length >= 4) out.push({ pts: cur, hw: E.hw, e: E.id }); cur = []; }
      }
      if (cur.length >= 4) out.push({ pts: cur, hw: E.hw, e: E.id });
    });
    return out;
  }
  function planVillage(V) {
    if (V.P || V.planFail) return V.P;
    var T = W.__slTown281; if (!T) { V.planFail = true; return null; }
    try {
      var t0 = Date.now();
      V.y = V.area ? RI[V.reg].top : RI[V.reg].top;
      V.excl = (V.exclBase || []).slice();
      var mc = W.__slMap280Core; if (V.core && mc && mc.townExcl) { mc.townExcl().forEach(function (e) { V.excl.push(e); }); V.paths = mc.townPaths(); }
      WG.forEach(function (g) { var d = Math.hypot(g.x - V.x, g.z - V.z); if (d < V.r + 10 && d > (V.rin || 0) - 2) V.excl.push([g.x - V.x, g.z - V.z, 10]); });
      POI.forEach(function (q) { var d = Math.hypot(q.x - V.x, q.z - V.z); if (d < V.r + 14) V.excl.push([q.x - V.x, q.z - V.z, 14]); });
      var P = T.plan(V, { roads: villageRoads(V), ground: padDev(V.y) });
      P.streets.forEach(function (s) { var E = addEdge({ a: -1, b: -1, cls: s.farm ? 1 : 2, br: 3, hw: s.hw, pts: s.pts.slice(), vil: s.farm ? null : V.id, name: s.farm ? "Mill Lane" : "" }); indexEdge(E); });
      // stone walkways from every door (houses, halls, shops, stalls, lookouts, gardens, Waygates) to the street network
      (P.walks || []).forEach(function (w) { var E = addEdge({ a: -1, b: -1, cls: 3, br: 3, hw: w.hw, pts: w.pts.slice(), vil: V.id, owner: w.wid, wk: w.kind, name: "" }); indexEdge(E); });
      V.P = P; V.planMs = Date.now() - t0;
      // welcome signs where roads enter
      (P.entries || []).forEach(function (a) { var rr = V.r + 7, x = V.x + Math.cos(a + 0.05) * rr, z = V.z + Math.sin(a + 0.05) * rr; var q = roadQuery(x, z, 4); if (q < 2.5) { x += Math.cos(a + 1.57) * (2.6 - q); z += Math.sin(a + 1.57) * (2.6 - q); } var sg = { x: x, z: z, yaw: a, boards: [[a + Math.PI, V.name, 0]], kind: 1, vil: V.id }; RD.signs.push(sg); fitSign(sg);
        if (sg.unfit) { RD.signs.pop(); var cl = RD.signGrid.get(rkey(Math.floor((sg.x - X0) / RC), Math.floor((sg.z - Z0) / RC))); if (cl) cl.splice(cl.indexOf(sg), 1); RD.stats.signUnfit--; RD.stats.welcomeDropped = (RD.stats.welcomeDropped | 0) + 1; } });   // no level spot by the road: no welcome sign there
      roadStats(); RD.stats.signposts = RD.signs.length;
      RD.rev = (RD.rev | 0) + 1;
    } catch (e) { V.planFail = true; fail("plan", e); }
    return V.P;
  }
  function planAll() { VILL.forEach(planVillage); return VILL.map(function (V) { return V.P; }); }
  /* ------------------------------------------------ tiers */
  var TIERS = {
    fog: [170, 210, 250, 280], res: [12, 16, 24, 28], pool: [16, 20, 24, 28],
    treeR: [170, 200, 240, 270], near: [26, 40, 52, 62], mid: [70, 105, 130, 155],
    // instance caps: near tree (per species), mid tree, far tree, bush, rock, flower
    icaps: [[120, 600, 1500, 360, 140, 0], [240, 950, 2300, 700, 260, 600], [380, 1400, 3200, 1150, 420, 1100], [500, 1800, 4000, 1500, 520, 1500]],
    treeTris: [24000, 38000, 54000, 60000],
    natureTris: [30000, 48000, 68000, 76000],
    densK: [0.6, 0.8, 1.0, 1.15], grass: [300, 1300, 2400, 3400], grassR: [15, 22, 28, 34], chunkR: [420, 520, 640, 760],
    vLod: [50, 80, 110, 140], vProps: [26, 40, 55, 70], vLoad: [320, 380, 450, 520],
    roadStep: [6, 5, 4, 4], sVerts: [36000, 54000, 72000, 90000], gVerts: [4000, 6000, 8000, 10000], signR: [24, 30, 36, 42]
  };
  var TNAME = { low: 0, medium: 1, high: 2, ultra: 3 };
  function tierNow(q) {
    try {
      var G = W.SL2Gfx269, t = G && G.tier ? G.tier() : "off";
      if (t in TNAME) {
        var fx = W.__slPerf127 && W.__slPerf127.eff && W.__slPerf127.eff.fx;
        return t === "high" && fx === 3 ? 3 : TNAME[t];
      }
      if (typeof q === "string" && q in TNAME && !(W.__slPerf127 && W.__slPerf127.eff)) return TNAME[q];
      var core = W.__slMap280Core; if (core && core.tierOf) return clamp(core.tierOf(W.SL, W.__slPerf127), 0, 3);
    } catch (e) {}
    return 1;
  }

  /* ------------------------------------------------ three helpers */
  function lin(c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function rgbL(hex, k) { k = k == null ? 1 : k; return [lin(((hex >> 16) & 255) / 255) * k, lin(((hex >> 8) & 255) / 255) * k, lin((hex & 255) / 255) * k]; }
  REG.forEach(function (r) { var c = rgbL(r.col); r.lR = c[0]; r.lG = c[1]; r.lB = c[2]; });
  var CS = { sand: rgbL(0xd8c9a0), deep: rgbL(0x2c4c58), rock: rgbL(0x8b857a), rock2: rgbL(0x6a645c), snow: rgbL(0xf1f4f6), leaf: rgbL(0xb0532b), lava: rgbL(0xff6a2a), path: rgbL(0xcdbf9b) };
  function classesOf(T) {
    var BG = T.BufferGeometry || (T.BoxGeometry && Object.getPrototypeOf(T.BoxGeometry.prototype).constructor);
    var BA = T.BufferAttribute || null, F32 = T.Float32BufferAttribute || null;
    if (!BA || !F32) {
      var tmp = new T.BoxGeometry(1, 1, 1), c = tmp.attributes.position.constructor;
      F32 = F32 || c; BA = BA || (Object.getPrototypeOf(c.prototype) && Object.getPrototypeOf(c.prototype).constructor !== Object ? Object.getPrototypeOf(c.prototype).constructor : c);
      if (tmp.dispose) tmp.dispose();
    }
    var M4 = T.Matrix4 || (T.Group ? new T.Group().matrix.constructor : null);
    return { BG: BG, BA: BA, F32: F32, M4: M4 };
  }
  function MBx() { this.p = []; this.c = []; }   // tiny mesh builder (same shape as sl2map280's MB)
  function mbOf() { var core = W.__slMap280Core; return core && core.MB ? new core.MB() : null; }
  function geoOf(K, mb) {
    if (!mb || !mb.p.length) return null;
    var g = new K.BG();
    g.setAttribute("position", new K.BA(new Float32Array(mb.p), 3));
    g.setAttribute("color", new K.BA(new Float32Array(mb.c), 3));
    if (g.computeVertexNormals) g.computeVertexNormals();
    if (g.computeBoundingSphere) g.computeBoundingSphere();
    return g;
  }

  /* ------------------------------------------------ the SL2 world (one per scene build) */
  function World(env) {
    this.env = env; this.T = env.T; this.K = classesOf(env.T); this.tier = clamp(env.tier | 0, 0, 3);
    this.res = []; this.tiles = new Map(); this.pool = []; this.empty = new Map(); this.queue = [];
    this.ptx = -999; this.ptz = -999; this.gx = 1e9; this.gz = 1e9; this.acc = 0; this.acc1 = 0; this.first = true;
    this.chunks = []; this.labels = []; this.region = null; this.decks = []; this.inst = []; this.instData = new Map();
    this.stats = { tier: this.tier, tiles: 0, tileTris: 0, tileBuilds: 0, trees: 0, treeTris: 0, grass: 0, grassTris: 0, chunkDraws: 0, chunkTris: 0,
      bridges: 0, waygates: WG.length, villagesBuilt: 0, roadTris: 0, villageTris: 0, villageDraws: 0, signDraws: 0, sliceDraws: 0, sliceTris: 0, staticTris: 0, buildMs: 0, unlocks: 0 };
    this.out = { night: 0 }; this.poiCols = []; this.instRev = -1;
  }
  var WP = World.prototype;
  WP.track = function (o) { if (o) this.res.push(o); return o; };
  WP.toonMat = function () {
    var T = this.T, e = this.env, m = null;
    try { var b = e.toon ? e.toon(0xffffff) : null; if (b && b.clone) m = b.clone(); } catch (x) {}
    if (!m) m = new (T.MeshToonMaterial || T.MeshLambertMaterial || T.MeshBasicMaterial)({ color: 0xffffff });
    if (m.color && m.color.setHex) m.color.setHex(0xffffff);
    m.vertexColors = true; return this.track(m);
  };
  WP.build = function () {
    var t0 = Date.now(), T = this.T, e = this.env, self = this;
    layout();
    var root = new T.Group(); root.name = "sl2world281"; this.root = root; e.scene.add(root);
    this.vg = new T.Group(); this.vg.name = "sl2world281_vg"; root.add(this.vg);
    this.mToon = this.toonMat();
    this.mGlow = this.track(new T.MeshBasicMaterial({ vertexColors: true }));
    this.mFall = this.track(new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.7, depthWrite: false, side: T.DoubleSide }));
    this.mSea = this.track(new (T.MeshToonMaterial || T.MeshBasicMaterial)({ color: 0x2f6fa8, transparent: true, opacity: 0.84, depthWrite: false }));
    this.buildSky();
    // sea: one plane that follows the player
    var sg = this.track(new T.PlaneGeometry(2600, 2600, 1, 1)); if (sg.rotateX) sg.rotateX(-Math.PI / 2);
    this.sea = new T.Mesh(sg, this.mSea); this.sea.position.y = SEA; this.sea.renderOrder = 1; this.sea.name = "sl2_sea"; root.add(this.sea);
    // terrain tile pool
    var res = TIERS.res[this.tier], n = res + 1, idx = [];
    for (var j = 0; j < res; j++) for (var i = 0; i < res; i++) { var a = j * n + i; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
    this.res_ = res; this.idx = idx; this.tileTris = res * res * 2;
    this.buildStatic(); this.buildChunks(); this.buildFoliage(); this.buildVillages();
    try { this.buildSlice(); } catch (x) { fail("slice", x); }
    this.stats.buildMs = Date.now() - t0;
    return this;
  };
  WP.newTile = function () {
    var T = this.T, K = this.K, n = this.res_ + 1, g = this.track(new K.BG());
    var pos = new Float32Array(n * n * 3), col = new Float32Array(n * n * 3), nor = new Float32Array(n * n * 3);
    g.setAttribute("position", new K.BA(pos, 3)); g.setAttribute("color", new K.BA(col, 3)); g.setAttribute("normal", new K.BA(nor, 3));
    if (this.idxAttr) g.setIndex(this.idxAttr); else { g.setIndex(this.idx); this.idxAttr = g.index; }
    var m = new T.Mesh(g, this.mToon); m.name = "sl2_tile"; m.receiveShadow = !!this.env.hi; m.matrixAutoUpdate = false;
    return { mesh: m, geo: g, pos: g.attributes.position.array, col: g.attributes.color.array, nor: g.attributes.normal.array, key: -1 };
  };
  WP.fillTile = function (o, tx, tz) {
    var res = this.res_, n = res + 1, step = TILE / res, ox = X0 + tx * TILE, oz = Z0 + tz * TILE, P = o.pos, C = o.col, N = o.nor, d = step;
    for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) {
      var x = ox + i * step, z = oz + j * step, h = hGrid(x, z), k = (j * n + i) * 3;
      P[k] = x; P[k + 1] = h; P[k + 2] = z;
      var gx = hGrid(x - d, z) - hGrid(x + d, z), gz = hGrid(x, z - d) - hGrid(x, z + d), ny = 2 * d, il = 1 / Math.sqrt(gx * gx + ny * ny + gz * gz);
      N[k] = gx * il; N[k + 1] = ny * il; N[k + 2] = gz * il;
      var slope = Math.sqrt(gx * gx + gz * gz) / (2 * d), r = regionAt(x, z), cr, cg, cb;
      if (r) { cr = r.lR; cg = r.lG; cb = r.lB; } else { cr = CS.sand[0]; cg = CS.sand[1]; cb = CS.sand[2]; }
      var v = 0.9 + 0.1 * Math.sin(x * 0.07 + Math.cos(z * 0.05) * 2) * Math.cos(z * 0.06), t;
      cr *= v; cg *= v; cb *= v;
      if (r && r.id === "cindervale") { t = 0.35 * sst(0.4, 0.9, Math.sin(x * 0.021) * Math.sin(z * 0.017)); cr += (CS.leaf[0] - cr) * t; cg += (CS.leaf[1] - cg) * t; cb += (CS.leaf[2] - cb) * t; }
      if (r && r.id === "galecliff") { t = sst(44, 60, h); cr += (CS.snow[0] - cr) * t; cg += (CS.snow[1] - cg) * t; cb += (CS.snow[2] - cb) * t; }
      if (r && r.id === "ashmaw") { var dv = Math.hypot(x - VOLC.x, z - VOLC.z); t = 1 - sst(40, 90, dv); cr += (CS.lava[0] - cr) * t; cg += (CS.lava[1] - cg) * t; cb += (CS.lava[2] - cb) * t; }
      t = sst(0.55, 1.25, slope); cr += (CS.rock[0] - cr) * t; cg += (CS.rock[1] - cg) * t; cb += (CS.rock[2] - cb) * t;
      if (h < SEA + 1.2) { t = 1 - sst(SEA - 0.2, SEA + 1.2, h); cr += (CS.sand[0] - cr) * t; cg += (CS.sand[1] - cg) * t; cb += (CS.sand[2] - cb) * t; }
      if (h < SEA - 0.6) { t = sst(SEA - 0.6, FLOOR + 2, h); cr += (CS.deep[0] - cr) * t; cg += (CS.deep[1] - cg) * t; cb += (CS.deep[2] - cb) * t; }
      C[k] = cr; C[k + 1] = cg; C[k + 2] = cb;
    }
    var g = o.geo;
    g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; g.attributes.normal.needsUpdate = true;
    if (g.computeBoundingSphere) g.computeBoundingSphere();
    if (g.computeBoundingBox && g.boundingBox !== undefined && g.boundingBox !== null) g.computeBoundingBox();
    o.mesh.updateMatrix && o.mesh.updateMatrix();
  };
  function tileEmpty(tx, tz) {   // all sea: no mesh (the sea plane covers it)
    var b = block(tx, tz), mx = -1e9;
    for (var i = 0; i < b.length; i++) if (b[i] > mx) mx = b[i];
    return mx < SEA - 1.5;
  }
  /* ring order of tile offsets (radius 3 tiles), sorted once */
  var RING = (function () { var o = []; for (var dz = -3; dz <= 3; dz++) for (var dx = -3; dx <= 3; dx++) o.push([dx, dz, dx * dx + dz * dz]); o.sort(function (a, b) { return a[2] - b[2]; }); return o; })();
  function tileNear(tx, tz, px, pz) {   // distance from player to the tile rectangle
    var x0 = X0 + tx * TILE, z0 = Z0 + tz * TILE, dx = px < x0 ? x0 - px : px > x0 + TILE ? px - x0 - TILE : 0, dz = pz < z0 ? z0 - pz : pz > z0 + TILE ? pz - z0 - TILE : 0;
    return Math.sqrt(dx * dx + dz * dz);
  }
  WP.fogR = function () { var dd = this.dd || 200; return Math.min(TIERS.fog[this.tier], Math.max(120, dd + 50)); };
  WP.stream = function (px, pz, budget) {
    var ptx = Math.floor((px - X0) / TILE), ptz = Math.floor((pz - Z0) / TILE), R = this.fogR() + 20, i, o;
    var moved = ptx !== this.ptx || ptz !== this.ptz;
    if (moved || this.first) {
      this.ptx = ptx; this.ptz = ptz; this.queue.length = 0;
      this.tiles.forEach(function (t) { t.want = false; });
      for (i = 0; i < RING.length; i++) {
        var tx = ptx + RING[i][0], tz = ptz + RING[i][1]; if (tx < 0 || tz < 0 || tx >= NTX || tz >= NTZ) continue;
        if (tileNear(tx, tz, px, pz) > R) continue;
        var key = tx * 1024 + tz, have = this.tiles.get(key);
        if (have) { have.want = true; continue; }
        var em = this.empty.get(key); if (em === undefined) { em = tileEmpty(tx, tz); this.empty.set(key, em); }
        if (!em) this.queue.push(key);
      }
      var self = this, drop = [];
      this.tiles.forEach(function (t, k) { if (!t.want) drop.push(k); });
      for (i = 0; i < drop.length; i++) { o = this.tiles.get(drop[i]); this.tiles.delete(drop[i]); o.mesh.visible = false; if (o.mesh.parent) o.mesh.parent.remove(o.mesh); this.pool.push(o); }
      this.refillTrees(px, pz);
      this.refillStatic(px, pz, this.first ? 99 : this.tier >= 2 ? 2 : 1);
    }
    var nb = this.first ? 99 : budget;
    while (this.queue.length && nb-- > 0) {
      var k2 = this.queue.shift(), t2 = this.pool.pop() || this.newTile();
      this.fillTile(t2, (k2 / 1024) | 0, k2 % 1024); t2.key = k2; t2.want = true; t2.mesh.visible = true; this.root.add(t2.mesh);
      this.tiles.set(k2, t2); this.stats.tileBuilds++;
    }
    this.first = false;
    this.stats.tiles = this.tiles.size; this.stats.tileTris = this.tiles.size * this.tileTris;
  };

  /* ------------------------------------------------ foliage: trees in 3 detail bands, bushes, rocks, flowers, grass */
  var SPECIES = {   // weights broad, cone, dead per region species; tints (hex)
    autumn: { w: [0.78, 0.1, 0.12], t: [0xc0532b, 0xe0a03a, 0xd8742c, 0x9a3a22, 0x7f9a3a, 0xb8642e] },
    cone: { w: [0.16, 0.74, 0.1], t: [0x2f5e3a, 0x3d6b45, 0x557a52, 0x46704a] },
    dry: { w: [0.24, 0.26, 0.5], t: [0x8d8a4a, 0xa89a62, 0x6f7a3a] },
    mist: { w: [0.52, 0.48, 0], t: [0x3f7a62, 0x4f8a70, 0x6a9a7a, 0x35705a] },
    town: { w: [0.64, 0.36, 0], t: [0x4f9a48, 0x5fae58, 0x2f5e3a, 0x6aa84e] },
    dead: { w: [0.06, 0.14, 0.8], t: [0x3a302c, 0x5a4a40, 0x4a3a30] },
    iron: { w: [0.06, 0.6, 0.34], t: [0x2c3a30, 0x3a4a3c, 0x4a3a34] }
  };
  /* per region: tree candidates per 256 m tile at density 1, bushes, rocks, flowers, roadside tree-line chance, river-line chance */
  var NATURE = {
    riftmouth: [1250, 300, 170, 110, 0.6, 0.65], galecliff: [1550, 200, 160, 80, 0.65, 0.65], duskdune: [170, 170, 110, 0, 0.18, 0.6],
    saltreach: [1150, 360, 90, 170, 0.55, 0.85], cindervale: [2100, 700, 70, 160, 0.9, 0.9], firstlight: [760, 300, 35, 340, 0.85, 0.7],
    ashmaw: [480, 90, 240, 0, 0.3, 0], proving: [560, 200, 25, 320, 0.85, 0.6], scrapgulch: [360, 230, 150, 30, 0.3, 0.45], redstone: [1100, 220, 170, 40, 0.55, 0.55]
  };
  var FLOWER = [0xffd84a, 0xff8ab0, 0xf4f4ff, 0xb48cff, 0xff6a4a, 0x8ad0ff];
  function trunk(mb, seg, h, r0, r1) { mb.cyl(0, -0.3, 0, r0, r1, h, seg, rgbL(0x6a6058)); }
  function pBroad0(mb) { trunk(mb, 6, 2.8, 0.36, 0.24); mb.ell(0, 3.4, 0, 2.3, 1.8, 2.3, 7, 3, rgbL(0xffffff), false, rgbL(0xcfcfcf)); mb.ell(0.8, 4.6, 0.3, 1.4, 1.1, 1.4, 5, 2, rgbL(0xf2f2f2), true); return mb; }
  function pBroad1(mb) { trunk(mb, 4, 2.6, 0.34, 0.24); mb.ell(0, 3.4, 0, 2.3, 1.9, 2.3, 5, 2, rgbL(0xffffff), false, rgbL(0xd4d4d4)); return mb; }
  function pBroad2(mb) { mb.cyl(0, -0.3, 0, 0.3, 0.2, 2.4, 3, rgbL(0x6a6058), false); mb.ell(0, 3.4, 0, 2.3, 1.9, 2.3, 4, 2, rgbL(0xf4f4f4), false, rgbL(0xd0d0d0)); return mb; }
  function pCone0(mb) { trunk(mb, 6, 1.6, 0.3, 0.22); mb.cyl(0, 1.0, 0, 2.3, 0, 3.4, 8, rgbL(0xe0e0e0)); mb.cyl(0, 2.7, 0, 1.9, 0, 3.0, 8, rgbL(0xeeeeee)); mb.cyl(0, 4.3, 0, 1.4, 0, 2.6, 8, rgbL(0xffffff)); return mb; }
  function pCone1(mb) { trunk(mb, 4, 1.5, 0.3, 0.22); mb.cyl(0, 1.1, 0, 2.2, 0, 3.8, 6, rgbL(0xe6e6e6)); mb.cyl(0, 3.4, 0, 1.5, 0, 3.0, 6, rgbL(0xffffff)); return mb; }
  function pCone2(mb) { mb.cyl(0, -0.3, 0, 0.3, 0.2, 1.6, 3, rgbL(0x6a6058), false); mb.cyl(0, 1.1, 0, 2.1, 0, 5.6, 4, rgbL(0xf0f0f0)); return mb; }
  function pDead0(mb) { var c = rgbL(0xd0c4b4); mb.cyl(0, -0.3, 0, 0.32, 0.14, 5.2, 5, c); mb.box(0.6, 2.6, 0, 1.6, 0.18, 0.18, 0.5, c); mb.box(-0.5, 3.3, 0.2, 1.3, 0.16, 0.16, 2.2, c); mb.box(0, 4.1, -0.4, 1.1, 0.14, 0.14, 1.2, c); return mb; }
  function pDead1(mb) { var c = rgbL(0xd0c4b4); mb.cyl(0, -0.3, 0, 0.32, 0.14, 5.2, 4, c, false); mb.box(0.3, 3.0, 0, 2.2, 0.2, 0.2, 0.5, c, true); return mb; }
  function pDead2(mb) { mb.cyl(0, -0.3, 0, 0.34, 0.1, 5.2, 3, rgbL(0xd0c4b4), false); return mb; }
  function pBush(mb) { mb.ell(0, 0, 0, 1.2, 0.9, 1.2, 6, 2, rgbL(0xffffff), true); return mb; }
  function pRock(mb) { mb.ell(0, -0.2, 0, 1.4, 0.95, 1.2, 5, 3, rgbL(0xd0d0d0), false, rgbL(0xa8a8a8)); return mb; }
  function pFlower(mb) {   // a clump of 3 blooms: stems + petal heads (instance colour tints the heads)
    var st = rgbL(0x6a8a50), hd = rgbL(0xffffff);
    for (var i = 0; i < 3; i++) {
      var a = i * 2.1 + 0.3, x = Math.cos(a) * 0.22, z = Math.sin(a) * 0.22, h = 0.32 + i * 0.07;
      mb.v(x - 0.03, 0, z, st); mb.v(x + 0.03, 0, z, st); mb.v(x, h, z, st);
      mb.v(x - 0.12, h, z - 0.07, hd); mb.v(x + 0.12, h, z - 0.07, hd); mb.v(x, h + 0.05, z + 0.12, hd);
    }
    return mb;
  }
  function protoGrass(mb) { var c = rgbL(0xffffff), c2 = rgbL(0x9a9a9a); for (var i = 0; i < 3; i++) { var a = i * 2.094, cx = Math.cos(a) * 0.08, sz = Math.sin(a) * 0.08, nx = -Math.sin(a) * 0.07, nz = Math.cos(a) * 0.07; mb.v(cx - nx, 0, sz - nz, c2); mb.v(cx + nx, 0, sz + nz, c2); mb.v(cx * 3, 0.62, sz * 3, c); } return mb; }
  /* instance kinds in tile data: 0 broad, 1 cone, 2 dead (trees: drawn in 3 bands), 3 bush, 4 rock, 5 flower
     meshes: tree kind k band b -> k * 3 + b (0..8), bush 9, rock 10, flower 11 */
  var PROTOS = [pBroad0, pBroad1, pBroad2, pCone0, pCone1, pCone2, pDead0, pDead1, pDead2, pBush, pRock, pFlower], NIM = 12;
  function villageAt(x, z, pad) {   // the village whose radius (+ pad) holds (x, z), or null
    for (var j = 0; j < VILL.length; j++) { var V = VILL[j], dx = x - V.x, dz = z - V.z, R = V.r + pad; if (dx > -R && dx < R && dz > -R && dz < R && dx * dx + dz * dz < R * R) return V; }
    return null;
  }
  var NB = { v: null }, FARMV;
  function farmAt(x, z) {   // m281d: the farms outside a town core's gate (fields, barn, windmill) keep nature off
    if (FARMV === undefined) { FARMV = null; for (var j = 0; j < VILL.length; j++) if (VILL[j].core && VILL[j].core.farm) FARMV = VILL[j]; }
    var V = FARMV; if (!V || !V.P || !V.P.farm) return false;
    var dx = x - V.x, dz = z - V.z, L = V.r + 84; if (dx < -L || dx > L || dz < -L || dz > L) return false;
    return W.__slTown281.occupied(V.P, x, z);
  }
  /* true when nature must not grow at (x, z): roads (+ pad), village lots and streets, Waygates, bridge heads, the crater, rivers, landmarks */
  function natureBlocked(x, z, pad) {
    var j;
    if (RD.ready && roadQuery(x, z, pad) < pad) return true;
    var V = villageAt(x, z, 8); NB.v = V;
    if (!V && farmAt(x, z)) return true;
    if (V) {
      var d = Math.hypot(x - V.x, z - V.z);
      if (d < V.rin + 4) return true;              // the full-detail slice core grows its own plants
      if (!V.P) return true;                       // not planned yet: keep the whole lot clear
      if (W.__slTown281.occupied(V.P, x, z)) return true;
    }
    for (j = 0; j < AREAS.length; j++) { var A = AREAS[j]; if (Math.abs(x - A.x) < 130 && Math.abs(z - A.z) < 130 && Math.hypot(x - A.x, z - A.z) < (A.id === "PG" ? 64 : 126)) return true; }
    if (nearSign(x, z, pad + 2.5)) return true;
    for (j = 0; j < WG.length; j++) if (Math.abs(x - WG[j].x) < 16 && Math.abs(z - WG[j].z) < 16) return true;
    for (j = 0; j < POI.length; j++) if (Math.abs(x - POI[j].x) < 22 && Math.abs(z - POI[j].z) < 22) return true;
    for (j = 0; j < L.bridges.length; j++) { var b = L.bridges[j]; if (b.land) continue; if (Math.abs(x - b.ax) < 26 && Math.abs(z - b.az) < 26 && Math.hypot(x - b.ax, z - b.az) < 26) return true; if (Math.abs(x - b.bx) < 26 && Math.abs(z - b.bz) < 26 && Math.hypot(x - b.bx, z - b.bz) < 26) return true; }
    if (Math.abs(x - CRATER.x) < 150 && Math.abs(z - CRATER.z) < 150 && Math.hypot(x - CRATER.x, z - CRATER.z) < 150) return true;
    return riverDist(x, z) < 14;
  }
  function excluded(x, z, pad) { return natureBlocked(x, z, pad); }
  function forestMask(x, z) {   // 0 open .. 1 dense; glades and clearings keep well over 25 % open ground
    var m = Math.sin(x * 0.012 + z * 0.004) + 0.8 * Math.sin(z * 0.0095 - x * 0.006) + 0.5 * Math.sin(x * 0.031) * Math.cos(z * 0.027);
    if (Math.sin(x * 0.0281 + 1.3) * Math.sin(z * 0.0263 + 0.4) > 0.8) return 0;   // a clearing every 150 to 250 m
    return sst(-0.45, 0.65, m);
  }
  function steep(x, z) { return Math.abs(hGrid(x + 4, z) - hGrid(x - 4, z)) + Math.abs(hGrid(x, z + 4) - hGrid(x, z - 4)) > 6; }
  function pushInst(out, n, x, h, z, s, yaw, kind, hex) {
    var c = rgbL(hex), k = n * 9;
    out[k] = x; out[k + 1] = h; out[k + 2] = z; out[k + 3] = s; out[k + 4] = yaw; out[k + 5] = kind; out[k + 6] = c[0]; out[k + 7] = c[1]; out[k + 8] = c[2];
  }
  /* footprint of each instance kind (scale 1): reach of the part below head height (crowns of small trees hang low),
     ground radius sampled for the fit, and the base offset of the mesh */
  var REACH = [2.3, 2.3, 1.5, 1.2, 1.4, 0.35], GR = [0.36, 0.3, 0.32, 0.84, 0.98, 0.22];
  var MHT = { step: 0 };
  function meshHT(x, z, step) {   // height of the rendered terrain mesh at this tier (same triangles as fillTile)
    var fx = (x - X0) / step, fz = (z - Z0) / step, ix = Math.floor(fx), iz = Math.floor(fz), tx = fx - ix, tz = fz - iz;
    var x0 = X0 + ix * step, z0 = Z0 + iz * step, h00 = hGrid(x0, z0), h10 = hGrid(x0 + step, z0), h01 = hGrid(x0, z0 + step), h11 = hGrid(x0 + step, z0 + step);
    return tx + tz <= 1 ? h00 + (h10 - h00) * tx + (h01 - h00) * tz : h11 + (h01 - h11) * (1 - tx) + (h10 - h11) * (1 - tz);
  }
  /* base height that sits the instance on the rendered ground all round its footprint (NaN: no fit, skip it) */
  function seatY(x, z, kind, s, step) {
    var rr = GR[kind] * s, lo = meshHT(x, z, step), hi = lo, g;
    g = meshHT(x + rr, z, step); if (g < lo) lo = g; if (g > hi) hi = g;
    g = meshHT(x - rr, z, step); if (g < lo) lo = g; if (g > hi) hi = g;
    g = meshHT(x, z + rr, step); if (g < lo) lo = g; if (g > hi) hi = g;
    g = meshHT(x, z - rr, step); if (g < lo) lo = g; if (g > hi) hi = g;
    if (lo < SEA + 1.2) return NaN;
    if (kind === 4) { var y = Math.max(lo + 0.3 * s, hi - 0.5 * s); return y - 0.88 * s <= lo + 0.02 ? y : NaN; }   // rock: sunk, never floating or buried
    if (kind === 3 || kind === 5) return hi - lo > 0.5 * s ? NaN : lo;                                                   // bush / flower: sit on the low side
    return hi - lo > 0.28 * s ? NaN : lo;                                                                                // trees: trunk base (-0.3 s) in the ground
  }
  /* nature must also keep its whole footprint clear: roads and their shoulders, landmarks, signs */
  function clearFor(x, z, kind, s) { var r = REACH[kind] * s; return natureBlocked(x, z, r * 1.42 + 1.6) || regionLandmark(x, z, r + 0.6) ? false : !poiHit(x, z, r + (kind < 3 ? 2.4 * s : 0.3)); }
  /* region landmarks drawn in buildChunks: the volcano's ring of 16 walls (radius 240) and the 4 Warden statues */
  var VOX = 150 * 16 - 7688, VOZ = 436 * 16 - 5162, WDZ = 46 * 16 - 5162 + 30;
  function regionLandmark(x, z, r) {
    if (Math.abs(x - VOX) < 250 + r && Math.abs(z - VOZ) < 250 + r) { var d = Math.hypot(x - VOX, z - VOZ); if (Math.abs(d - 240) < 6.3 + r) return true; /* walls 5 m thick, a 6 m tower on every 4th */ }
    if (Math.abs(z - WDZ) < 9 + r) for (var wi = 0; wi < 4; wi++) if (Math.abs(x - ((300 + wi * 66) * 16 - 7688)) < 9 + r) return true;
    return false;
  }
  function poiHit(x, z, r) {
    for (var j = 0; j < POI.length; j++) { var q = POI[j], R = (q.natR != null ? q.natR : poiNatR(q)) + r; if (Math.abs(x - q.x) < R && Math.abs(z - q.z) < R && Math.hypot(x - q.x, z - q.z) < R) return true; }
    return false;
  }
  function treeKind(r, pick) { var w = SPECIES[r.sp].w; return pick < w[0] ? 0 : pick < w[0] + w[1] ? 1 : 2; }
  function treeHex(r, kind, tp, h) { var tl = SPECIES[r.sp].t, hex = tl[(tp * tl.length) | 0]; if (r.id === "galecliff" && kind === 1 && h > 46) hex = 0xc9d8cf; return hex; }
  function tileInstances(tx, tz, tier) {   // [x, y, z, scale, yaw, kind, r, g, b] * n, deterministic for a given road / village state
    var ox = X0 + tx * TILE, oz = Z0 + tz * TILE, rc = regionAt(ox + TILE / 2, oz + TILE / 2) || regionAt(ox, oz) || regionAt(ox + TILE, oz + TILE) || regionAt(ox + TILE, oz) || regionAt(ox, oz + TILE);
    if (!rc) return new Float32Array(0);
    var step = TILE / TIERS.res[tier], K = TIERS.densK[tier], rnd = rng(tx * 7919 + tz * 104729 + 17), Nn = NATURE[rc.id] || [300, 150, 60, 60, 0.4, 0.4];
    var nT = Math.round(Nn[0] * K), nB = Math.round(Nn[1] * K), nR = Math.round(Nn[2] * K), nF = tier > 0 ? Math.round(Nn[3] * K) : 0;
    var lines = [], q, x, z, h, r, kind, sc;
    // tree lines along roads (both sides) and rivers: deterministic per edge so tiles agree at their borders
    if (RD.ready) {
      for (var ei = 0; ei < RD.E.length; ei++) {
        var E = RD.E[ei]; if (E.br !== 0 || E.x1 < ox - 12 || E.x0 > ox + TILE + 12 || E.z1 < oz - 12 || E.z0 > oz + TILE + 12) continue;
        var sp = E.cls === 0 ? 13 : 16, o = [0, 0, 0, 0, 0], kh = 0;
        for (var si = 1, s = sp; s < E.len - 6; si++, s = si * sp) {
          edgeAt(E, s, o, kh); kh = o[4];
          if (o[0] < ox - 10 || o[0] > ox + TILE + 10 || o[1] < oz - 10 || o[1] > oz + TILE + 10) continue;
          for (var side = -1; side <= 1; side += 2) {
            var hh = hash2(E.id * 977 + si, side + 5), rr = regionAt(o[0], o[1]); if (!rr) continue;
            var lp = (NATURE[rr.id] || Nn)[4] * (0.55 + 0.45 * forestMask(o[0], o[1])); if (hh > lp) continue;
            var off = E.hw + (E.cls === 0 ? 1.3 : 0.8) + 4 + hash2(si, E.id) * 3;
            x = o[0] - o[3] * off * side; z = o[1] + o[2] * off * side;
            if (x < ox || x >= ox + TILE || z < oz || z >= oz + TILE) continue;
            lines.push(x, z, hash2(E.id + 3, si * 2 + side));
          }
        }
      }
    }
    for (q = 0; q < RIVERS.length; q++) {
      var RV = RIVERS[q]; if (RV.x1 < ox || RV.x0 > ox + TILE || RV.z1 < oz || RV.z0 > oz + TILE) continue;
      for (var pi = 0; pi + 1 < RV.pts.length; pi++) {
        var a = RV.pts[pi], b = RV.pts[pi + 1], dl = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / dl, uz = (b[1] - a[1]) / dl;
        for (var rs = 7, ri2 = 0; rs < dl; rs += 12, ri2++) {
          for (var sd = -1; sd <= 1; sd += 2) {
            var hr = hash2(q * 131 + pi * 17 + ri2, sd + 9), rx = a[0] + ux * rs - uz * sd * (36 + hr * 9), rz = a[1] + uz * rs + ux * sd * (36 + hr * 9);
            if (rx < ox || rx >= ox + TILE || rz < oz || rz >= oz + TILE) continue;
            var rr2 = regionAt(rx, rz); if (!rr2 || hr > (NATURE[rr2.id] || Nn)[5]) continue;
            lines.push(rx, rz, hash2(rs | 0, q + sd));
          }
        }
      }
    }
    var total = nT + nB + nR + nF + lines.length / 3, out = new Float32Array(total * 9), n = 0;
    for (q = 0; q < lines.length; q += 3) {
      x = lines[q]; z = lines[q + 1]; var lh = lines[q + 2]; h = hGrid(x, z); if (h < SEA + 1.2) continue;
      r = regionAt(x, z); if (!r || steep(x, z)) continue;
      kind = treeKind(r, lh); sc = 0.95 + lh * 0.45;
      if (!clearFor(x, z, kind, sc) || NB.v) continue;   // no tree lines inside villages
      var yl = seatY(x, z, kind, sc, step); if (yl !== yl) continue;
      pushInst(out, n++, x, yl, z, sc, lh * 40, kind, treeHex(r, kind, (lh * 7) % 1, h));
    }
    for (q = 0; q < nT + nB + nR + nF; q++) {
      x = ox + rnd() * TILE; z = oz + rnd() * TILE; sc = rnd(); var yaw = rnd() * 6.283, pick = rnd(), tp = rnd(), acc = rnd();
      h = hGrid(x, z); if (h < SEA + 1.2) continue;
      r = regionAt(x, z); if (!r) continue;
      if (q < nT) { if (acc > forestMask(x, z)) continue; kind = treeKind(r, pick); }
      else kind = q < nT + nB ? 3 : q < nT + nB + nR ? 4 : 5;
      if (kind !== 4 && steep(x, z)) continue;
      var s2 = kind === 3 ? 0.7 + sc * 0.7 : kind === 4 ? 0.5 + sc * 1.5 : kind === 5 ? 0.8 + sc * 0.6 : 0.8 + sc * 0.75;
      if (!clearFor(x, z, kind, s2)) continue;
      if (NB.v) {   // inside a village: only a few garden trees and plenty of flowers
        var keep = kind < 3 ? 0.1 : kind === 3 ? 0.35 : kind === 4 ? 0.06 : 0.8; if (sc > keep && acc > keep) continue;
      }
      if (kind === 5 && (r.id === "duskdune" || r.id === "ashmaw")) continue;
      var hex = kind === 4 ? (r.id === "redstone" || r.id === "ashmaw" ? 0x8a5a4a : r.id === "galecliff" ? 0xb4b8bc : 0x9a958c) : kind === 3 ? r.col : kind === 5 ? FLOWER[(tp * FLOWER.length) | 0] : treeHex(r, kind, tp, h);
      var ys = seatY(x, z, kind, s2, step); if (ys !== ys) continue;
      pushInst(out, n++, x, ys, z, s2, yaw, kind, hex);
    }
    return out.subarray(0, n * 9);
  }
  WP.buildFoliage = function () {
    var T = this.T, K = this.K, e = this.env, IM = e.IM || T.InstancedMesh, core = W.__slMap280Core;
    this.instOk = !!(IM && core && core.MB && K.M4);
    if (!this.instOk) return;
    var caps = TIERS.icaps[this.tier], col = new T.Color(1, 1, 1);
    this.instTris = []; this.instCap = [];
    this.mFlower = this.track(new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }));
    for (var k = 0; k < NIM; k++) {
      var cap = k < 9 ? caps[k % 3] : caps[k - 6]; if (cap < 1) cap = 1;
      var mb = PROTOS[k](new core.MB()), g = this.track(geoOf(K, mb)), im = new IM(g, k === 11 ? this.mFlower : this.mToon, cap);
      if (im.setColorAt) im.setColorAt(0, col);
      im.count = 0; im.frustumCulled = false; im.name = "sl2_nature" + k; im.castShadow = !!e.hi && this.tier >= 2 && k < 9 && k % 3 === 0;
      this.root.add(im); this.inst.push(im); this.instTris.push(mb.tris()); this.instCap.push(k === 11 && caps[5] < 1 ? 0 : cap);
    }
    this.cnt = new Int32Array(NIM);
    var gc = TIERS.grass[this.tier];
    if (gc > 0) {
      var gmb = protoGrass(new core.MB()), gg = this.track(geoOf(K, gmb)), gm = this.track(new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }));
      var gi = new IM(gg, gm, gc); if (gi.setColorAt) gi.setColorAt(0, col);
      gi.count = 0; gi.frustumCulled = false; gi.name = "sl2_grass"; this.root.add(gi); this.grass = gi; this.grassTris = gmb.tris();
    }
  };
  function writeInst(im, i, x, y, z, s, yaw, r, g, b) {
    var a = im.instanceMatrix.array, o = i * 16, c = Math.cos(yaw) * s, sn = Math.sin(yaw) * s;
    a[o] = c; a[o + 1] = 0; a[o + 2] = -sn; a[o + 3] = 0; a[o + 4] = 0; a[o + 5] = s; a[o + 6] = 0; a[o + 7] = 0;
    a[o + 8] = sn; a[o + 9] = 0; a[o + 10] = c; a[o + 11] = 0; a[o + 12] = x; a[o + 13] = y; a[o + 14] = z; a[o + 15] = 1;
    if (im.instanceColor) { var ca = im.instanceColor.array, p = i * 3; ca[p] = r; ca[p + 1] = g; ca[p + 2] = b; }
  }
  /* nearest tiles first; trees go to the near / mid / far band by distance until the tier's triangle budget is spent */
  WP.refillTrees = function (px, pz) {
    if (!this.instOk || !ok("trees")) return;
    try {
      var tierI = this.tier, R = Math.min(TIERS.treeR[tierI], this.fogR()), R2 = R * R, n0 = TIERS.near[tierI], n02 = n0 * n0, m0 = TIERS.mid[tierI], m02 = m0 * m0;
      var cnt = this.cnt, cap = this.instCap, tt = this.instTris, budget = TIERS.treeTris[tierI], nbud = TIERS.natureTris[tierI], tris = 0, i, k, rr = 0.8 * R, rr2 = rr * rr;
      for (k = 0; k < NIM; k++) cnt[k] = 0;
      if (this.instRev !== RD.rev) { this.instData.clear(); this.instRev = RD.rev; }
      var ptx = Math.floor((px - X0) / TILE), ptz = Math.floor((pz - Z0) / TILE), fl = TIERS.vProps[tierI] * 1.3, fl2 = fl * fl;
      for (i = 0; i < RING.length; i++) {
        var tx = ptx + RING[i][0], tz = ptz + RING[i][1]; if (tx < 0 || tz < 0 || tx >= NTX || tz >= NTZ) continue;
        if (tileNear(tx, tz, px, pz) > R) continue;
        var key = tx * 1024 + tz, d = this.instData.get(key);
        if (!d) { if (this.instData.size > 260) this.instData.clear(); d = tileInstances(tx, tz, tierI); this.instData.set(key, d); }
        for (var j = 0; j < d.length; j += 9) {
          var dx = d[j] - px, dz = d[j + 2] - pz, dd = dx * dx + dz * dz; if (dd > R2) continue;
          k = d[j + 5];
          if (k < 3) {
            var band = dd < n02 ? 0 : dd < m02 ? 1 : 2, m = k * 3 + band;
            if (cnt[m] >= cap[m]) { if (band === 0 && cnt[m + 1] < cap[m + 1]) m++; else continue; }
            if (tris + tt[m] > budget) continue;
            tris += tt[m]; writeInst(this.inst[m], cnt[m], d[j], d[j + 1], d[j + 2], d[j + 3], d[j + 4], d[j + 6], d[j + 7], d[j + 8]); cnt[m]++;
          } else {
            var mm = k + 6; if (cnt[mm] >= cap[mm] || tris + tt[mm] > nbud) continue;
            if (mm === 10 && dd > rr2) continue;          // rocks to 80 % of the tree radius
            if (mm === 11 && dd > fl2) continue;          // flowers close by only
            tris += tt[mm]; writeInst(this.inst[mm], cnt[mm], d[j], d[j + 1], d[j + 2], d[j + 3], d[j + 4], d[j + 6], d[j + 7], d[j + 8]); cnt[mm]++;
          }
        }
      }
      var all = 0, trees = 0, allTris = 0;
      for (k = 0; k < NIM; k++) { var im = this.inst[k]; im.count = cnt[k]; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; all += cnt[k]; if (k < 9) trees += cnt[k]; allTris += cnt[k] * tt[k]; }
      this.stats.trees = trees; this.stats.nature = all; this.stats.treeTris = Math.round(allTris);
      this.stats.bands = [cnt[0] + cnt[3] + cnt[6], cnt[1] + cnt[4] + cnt[7], cnt[2] + cnt[5] + cnt[8]]; this.stats.bushes = cnt[9]; this.stats.rocks = cnt[10]; this.stats.flowers = cnt[11];
    } catch (x) { fail("trees", x); }
  };
  WP.refillGrass = function (px, pz) {
    var gi = this.grass; if (!gi || !ok("grass")) return;
    try {
      var N = TIERS.grass[this.tier], R = TIERS.grassR[this.tier], cs = Math.sqrt(Math.PI * R * R / N), n = 0, R2 = R * R;
      var ix0 = Math.floor((px - R) / cs), ix1 = Math.floor((px + R) / cs), iz0 = Math.floor((pz - R) / cs), iz1 = Math.floor((pz + R) / cs);
      for (var iz = iz0; iz <= iz1 && n < N; iz++) for (var ix = ix0; ix <= ix1 && n < N; ix++) {
        var hx = hash2(ix, iz), hz = hash2(iz + 7, ix - 3), x = (ix + hx) * cs, z = (iz + hz) * cs, dx = x - px, dz = z - pz;
        if (dx * dx + dz * dz > R2) continue;
        var h = hGrid(x, z); if (h < SEA + 0.5) continue;
        var r = regionAt(x, z); if (!r || r.id === "duskdune" || r.id === "ashmaw") continue;
        if (Math.hypot(x - 3000, z + 650) < 30) continue;   // Firstlight plaza stays paved
        if (RD.ready && roadQuery(x, z, 0.6) < 0.6) continue;
        var V = villageAt(x, z, 2); if (V && (!V.P || W.__slTown281.occupied(V.P, x, z))) continue;
        if (farmAt(x, z)) continue;
        if (onBridge(x, z) || riverDist(x, z) < 8) continue;
        var v = 0.75 + hx * 0.5;
        writeInst(gi, n, x, h, z, 0.8 + hz * 0.7, hx * 6.283, r.lR * v * 1.25, r.lG * v * 1.25, r.lB * v * 1.25); n++;
      }
      gi.count = n; gi.instanceMatrix.needsUpdate = true; if (gi.instanceColor) gi.instanceColor.needsUpdate = true;
      this.stats.grass = n; this.stats.grassTris = n * this.grassTris; this.gx = px; this.gz = pz;
    } catch (x) { fail("grass", x); }
  };
  /* ------------------------------------------------ static tile content: roads, bridges, signposts, landmarks (1 pooled buffer) */
  var RCOL = { gravel: 0xb3a487, dirt: 0x9a8461, edge: 0x7f6e52, rut: 0x8c7a5c };
  function mixC(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function shadeC(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }
  WP.meshH = function (x, z) {   // height of the rendered terrain mesh (same triangles as fillTile)
    var step = TILE / this.res_, fx = (x - X0) / step, fz = (z - Z0) / step, ix = Math.floor(fx), iz = Math.floor(fz), tx = fx - ix, tz = fz - iz;
    var x0 = X0 + ix * step, z0 = Z0 + iz * step, h00 = hGrid(x0, z0), h10 = hGrid(x0 + step, z0), h01 = hGrid(x0, z0 + step), h11 = hGrid(x0 + step, z0 + step);
    return tx + tz <= 1 ? h00 + (h10 - h00) * tx + (h01 - h00) * tz : h11 + (h01 - h11) * (1 - tx) + (h10 - h11) * (1 - tz);
  };
  function villageStyle(V) { var T = W.__slTown281; return T && T.STY[V.sty]; }
  /* one road edge's ribbon inside the tile [x0,x1) x [z0,z1) */
  WP.ribbon = function (mb, E, x0, z0, x1, z1) {
    if (E.br === 1 || E.br === 2 || E.x1 < x0 || E.x0 > x1 || E.z1 < z0 || E.z0 > z1) return;
    var self = this, step = TIERS.roadStep[this.tier], lowT = this.tier === 0, n = Math.max(1, Math.ceil(E.len / step)), ds = E.len / n;
    var a = this.rA || (this.rA = [0, 0, 0, 0, 0]), b = this.rB || (this.rB = [0, 0, 0, 0, 0]), k = 0, hw = E.hw;
    var r0 = regionAt((E.x0 + E.x1) / 2, (E.z0 + E.z1) / 2), gcol = r0 ? [r0.lR, r0.lG, r0.lB] : CS.sand;
    var Vs = E.vil ? VI[E.vil] : null;
    for (var i = 0; i < n; i++) {
      edgeAt(E, i * ds, a, k); k = a[4]; edgeAt(E, (i + 1) * ds, b, k);
      var mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; if (mx < x0 || mx >= x1 || mz < z0 || mz >= z1) continue;
      var V = Vs || villageAt(mx, mz, -2), st = V ? villageStyle(V) : null, paved = !!(st && V.P);
      if (V && V.P && V.P.plazaR > 0 && Math.hypot(mx - V.x, mz - V.z) < V.P.plazaR + 0.6) continue;   // the plaza disc is drawn instead
      var hv = hash2(E.id * 31 + i, 7), offs, lift, cols;
      if (paved && E.cls === 3) {   // a stone walkway: flagstones, no curbs, set 6 cm below the street it meets (no z-fighting)
        var fp = rgbL(st.pave, i & 1 ? 0.8 : 0.86); offs = [-hw, 0, hw]; lift = [0.05, 0.06, 0.05]; cols = [fp, fp];
      } else if (paved) {
        var pv = rgbL(st.pave, i & 1 ? 0.93 : 1), cb = rgbL(st.curb);
        if (lowT) { offs = [-hw, 0, hw]; lift = [0.1, 0.12, 0.1]; cols = [pv, pv]; }
        else { offs = [-hw - 0.4, -hw - 0.4, -hw, -hw, 0, hw, hw, hw + 0.4, hw + 0.4]; lift = [0.03, 0.22, 0.22, 0.1, 0.12, 0.1, 0.22, 0.22, 0.03]; cols = [cb, cb, cb, pv, pv, cb, cb, cb]; }
      } else {
        var base = rgbL(E.cls === 0 ? RCOL.gravel : RCOL.dirt, 0.94 + hv * 0.1), edge = mixC(rgbL(RCOL.edge), gcol, 0.25), rut = rgbL(RCOL.rut), sh = mixC(edge, gcol, 0.55), w = E.cls === 0 ? 1.4 : 0.9;
        if (r0) base = mixC(base, gcol, 0.12);
        if (lowT) { offs = [-hw - w, -hw, 0, hw, hw + w]; lift = [0.04, 0.1, 0.11, 0.1, 0.04]; cols = [sh, base, base, sh]; }
        else { var em = E.cls === 0 ? rut : mixC(edge, base, 0.5); offs = [-hw - w, -hw, -hw * 0.45, 0, hw * 0.45, hw, hw + w]; lift = [0.04, 0.1, 0.1, 0.11, 0.1, 0.1, 0.04]; cols = [sh, em, base, base, em, sh]; }
      }
      var m = offs.length, j, A = this.rPa || (this.rPa = []), B = this.rPb || (this.rPb = []);
      for (j = 0; j < m; j++) {
        var ax = a[0] - a[3] * offs[j], az = a[1] + a[2] * offs[j], bx = b[0] - b[3] * offs[j], bz = b[1] + b[2] * offs[j];
        var ya = paved && V ? V.y + lift[j] - 0.02 : self.meshH(ax, az) + lift[j], yb = paved && V ? V.y + lift[j] - 0.02 : self.meshH(bx, bz) + lift[j];
        if (paved && V && !V.area) { ya = Math.max(ya, self.meshH(ax, az) + lift[j]); yb = Math.max(yb, self.meshH(bx, bz) + lift[j]); }
        A[j * 3] = ax; A[j * 3 + 1] = ya; A[j * 3 + 2] = az; B[j * 3] = bx; B[j * 3 + 1] = yb; B[j * 3 + 2] = bz;
      }
      for (j = 0; j + 1 < m; j++) {
        if (offs[j] === offs[j + 1] && lift[j] === lift[j + 1]) continue;
        var p0 = [A[j * 3], A[j * 3 + 1], A[j * 3 + 2]], p1 = [A[j * 3 + 3], A[j * 3 + 4], A[j * 3 + 5]], q1 = [B[j * 3 + 3], B[j * 3 + 4], B[j * 3 + 5]], q0 = [B[j * 3], B[j * 3 + 1], B[j * 3 + 2]];
        mb.quad(p0, q0, q1, p1, cols[j]);
      }
    }
  };
  function bridgeYAt(b, t) { var arch = b.arch != null ? b.arch : Math.min(7, b.len * 0.012); return b.y0 + (b.y1 - b.y0) * t + arch * Math.sin(t * Math.PI); }
  WP.bridgeGeo = function (mb, glow, b, x0, z0, x1, z1) {
    var dx = b.bx - b.ax, dz = b.bz - b.az, len = b.len, ry = Math.atan2(dx, dz), seg = b.river ? 8 : 20, n = Math.max(2, Math.ceil(len / seg)), px = dz / len, pz = -dx / len;
    var stone = rgbL(b.river ? 0xbab1a0 : 0xb9b2a4), dark = rgbL(0x8a8276), lamp = rgbL(0xffe3a0), cap = rgbL(0xd2ccbe);
    function inT(x, z) { return x >= x0 && x < x1 && z >= z0 && z < z1; }
    for (var i = 0; i < n; i++) {
      var t0 = i / n, t1 = (i + 1) / n, cx = b.ax + dx * (t0 + t1) / 2, cz = b.az + dz * (t0 + t1) / 2; if (!inT(cx, cz)) continue;
      var y0 = bridgeYAt(b, t0), y1 = bridgeYAt(b, t1), ym = (y0 + y1) / 2, sl = len / n;
      mb.box(cx, ym - (b.river ? 0.9 : 1.2), cz, b.hw * 2, b.river ? 0.9 : 1.2, sl + 0.3, ry, i & 1 ? stone : dark);
      [-1, 1].forEach(function (s) {
        mb.box(cx + px * (b.hw - 0.2) * s, ym, cz + pz * (b.hw - 0.2) * s, 0.4, b.river ? 0.8 : 1.0, sl + 0.3, ry, stone, false);
        if (b.river) mb.box(cx + px * (b.hw - 0.2) * s, ym + 0.8, cz + pz * (b.hw - 0.2) * s, 0.5, 0.12, sl + 0.3, ry, cap);
      });
      if (b.river) { if (i > 0 && i < n - 1 && (i % 3 === 1)) mb.box(cx, SEA - 1.8, cz, b.hw * 1.7, ym - 0.9 - SEA + 1.8, 1.8, ry, dark, true); }
      else if (i % 4 === 2 && hGrid(cx, cz) < SEA) mb.box(cx, FLOOR, cz, b.hw * 1.6, ym - 1.2 - FLOOR, 3.2, ry, dark, true);
    }
    [[b.ax, b.az, b.y0], [b.bx, b.bz, b.y1]].forEach(function (q) {
      if (!inT(q[0], q[1])) return;
      [-1, 1].forEach(function (s) { var lx = q[0] + px * (b.hw + 0.6) * s, lz = q[1] + pz * (b.hw + 0.6) * s; mb.cyl(lx, q[2] - 0.4, lz, 0.25, 0.2, b.river ? 2.8 : 3.4, 5, dark); glow.box(lx, q[2] + (b.river ? 2.4 : 3), lz, 0.55, 0.55, 0.55, 0, lamp); });
    });
    if (b.tower) { var mx = (b.ax + b.bx) / 2, mz = (b.az + b.bz) / 2, my = bridgeYAt(b, 0.5); if (inT(mx, mz)) { mb.box(mx + px * (b.hw + 4), FLOOR, mz + pz * (b.hw + 4), 7, my - FLOOR + 12, 7, ry, stone); mb.cyl(mx + px * (b.hw + 4), my + 12, mz + pz * (b.hw + 4), 5.4, 0, 4, 4, rgbL(0x7fb6e0)); glow.box(mx + px * (b.hw + 4), my + 9, mz + pz * (b.hw + 4), 7.2, 1, 1, ry, lamp); } }
  };
  function boardRy(a) { return Math.atan2(Math.cos(a), Math.sin(a)); }
  WP.signGeo = function (mb, s) {
    var y = this.meshH(s.x, s.z), wood = rgbL(0x6a4a30), board = rgbL(0xd8c49a), dk = rgbL(0x4a3322);
    if (s.kind === 1) {   // village welcome sign: two posts and a wide board across the road side
      var a = s.yaw + Math.PI / 2, ux = Math.cos(a), uz = Math.sin(a);
      var ya = this.meshH(s.x - ux * 1.3, s.z - uz * 1.3), yb = this.meshH(s.x + ux * 1.3, s.z + uz * 1.3), yl = Math.min(ya, yb) - 0.5;   // posts set into the ground on a slope
      mb.cyl(s.x - ux * 1.3, yl, s.z - uz * 1.3, 0.13, 0.11, y + 2.8 - yl, 5, wood); mb.cyl(s.x + ux * 1.3, yl, s.z + uz * 1.3, 0.13, 0.11, y + 2.8 - yl, 5, wood);
      mb.box(s.x, y + 1.9, s.z, 0.1, 0.8, 3.0, boardRy(a), board); mb.box(s.x, y + 2.75, s.z, 0.14, 0.12, 3.2, boardRy(a), dk);
      return;
    }
    mb.cyl(s.x, y - 0.8, s.z, 0.13, 0.1, 3.8, 5, wood);   // set 0.8 m into the ground mb.cyl(s.x, y + 3.0, s.z, 0.17, 0, 0.35, 5, dk);
    for (var i = 0; i < s.boards.length && i < 4; i++) {
      var bd = s.boards[i], ba = bd[0], bx = Math.cos(ba), bz = Math.sin(ba), by = y + 2.55 - i * 0.42;
      mb.box(s.x + bx * 0.72, by, s.z + bz * 0.72, 0.07, 0.3, 1.3, boardRy(ba), board);
      mb.cyl(s.x + bx * 1.45, by, s.z + bz * 1.45, 0.17, 0, 0.3, 3, board);   // arrow tip
    }
  };
  function poiPad(q, self) {   // levelled pad under a landmark whose footprint is not level (null when it is)
    poiFootR(q);
    var px = q.padX || 2, pz = q.padZ || 2, ylo = 1e9, yhi = -1e9, gi, gj;
    for (gi = -2; gi <= 2; gi++) for (gj = -2; gj <= 2; gj++) { var gy = self.meshH(q.x + px * gi / 2, q.z + pz * gj / 2); if (gy < ylo) ylo = gy; if (gy > yhi) yhi = gy; }
    return yhi - ylo > 0.2 ? { ylo: ylo, yhi: yhi, px: px, pz: pz } : null;
  }
  function poiNatR(q) {   // horizontal reach of a landmark's geometry at any height (nature keeps clear of all of it)
    if (q.natR != null) return q.natR;
    poiFootR(q); q.natR = q.footR || 8;
    var core = W.__slMap280Core, mb = new core.MB(), gl = new core.MB(), r = 0;
    try { WP.poiGeo.call({ meshH: function () { return 0; } }, mb, gl, q); } catch (e) { return q.natR; }
    [mb.p, gl.p].forEach(function (p) { for (var i = 0; i + 2 < p.length; i += 3) { var d = Math.hypot(p[i] - q.x, p[i + 2] - q.z); if (d > r) r = d; } });
    return (q.natR = Math.max(r, q.natR));
  }
  function poiFootR(q) {   // horizontal reach of a landmark's geometry below head height (for path ends and clearances)
    if (q.footR != null) return q.footR;
    q.footR = 0;   // (guards the nested call from poiGeo)
    var core = W.__slMap280Core, mb = new core.MB(), gl = new core.MB(), r = 0;
    try { WP.poiGeo.call({ meshH: function () { return 0; } }, mb, gl, q); } catch (e) { return (q.footR = 8); }
    // per height band (below 0.3 m, 0.3 to 2.1 m) the half-diagonal of the band's bounding box around the landmark
    [[-1, 0.3], [0.3, 2.1]].forEach(function (bd) {
      var mx = 0, mz = 0;
      [mb.p, gl.p].forEach(function (p) { for (var i = 0; i + 8 < p.length; i += 9) {
        var y0 = Math.min(p[i + 1], p[i + 4], p[i + 7]), y1 = Math.max(p[i + 1], p[i + 4], p[i + 7]); if (y1 <= bd[0] || y0 >= bd[1]) continue;
        for (var k = 0; k < 9; k += 3) { mx = Math.max(mx, Math.abs(p[i + k] - q.x)); mz = Math.max(mz, Math.abs(p[i + k + 2] - q.z)); } } });
      r = Math.max(r, Math.hypot(mx, mz));
      if (bd[0] < 0) { q.padX = Math.max(1.5, mx); q.padZ = Math.max(1.5, mz); }   // ground footprint (for its levelled pad)
    });
    return (q.footR = r);
  }
  /* points of interest (low poly, merged into the tile) */
  WP.poiGeo = function (mb, glow, q) {
    var y = this.meshH(q.x, q.z), a = q.yaw || 0, fx = Math.cos(a), fz = Math.sin(a), sx = -fz, sz = fx, ry = boardRy(a);
    var stone = rgbL(0xa8a196), dark = rgbL(0x4a4440), wood = rgbL(0x6a4a30), lamp = rgbL(0xffd890), cy = rgbL(0x7fe8ff);
    // on a slope: stand on the highest ground under the footprint, on a levelled stone pad that reaches down to the lowest
    var pad = poiPad(q, this);
    if (pad) { y = pad.yhi; mb.box(q.x, pad.ylo - 0.6, q.z, pad.px * 2 + 0.6, pad.yhi - pad.ylo + 0.65, pad.pz * 2 + 0.6, 0, rgbL(0x9a948a)); }
    q.lastY = y;
    function P(f, s) { return [q.x + fx * f + sx * s, q.z + fz * f + sz * s]; }
    var p;
    switch (q.kind) {
      case "dungeon": {
        var rock = q.reg === "galecliff" ? rgbL(0xb4bcc4) : q.reg === "duskdune" ? rgbL(0xc8a874) : q.reg === "redstone" || q.reg === "ashmaw" ? rgbL(0x6a4a40) : rgbL(0x7d786e);
        p = P(-6, 0); mb.ell(p[0], y - 2.5, p[1], 11, 8, 9, 7, 3, rock, true, shadeC(rock, 0.85));
        [-1, 1].forEach(function (s) { var c = P(2, s * 2.6); mb.box(c[0], y - 0.4, c[1], 1.3, 5.2, 1.3, ry, stone); var t = P(3.2, s * 3.6); mb.cyl(t[0], y - 0.3, t[1], 0.1, 0.08, 2.2, 4, wood); glow.box(t[0], y + 1.9, t[1], 0.4, 0.5, 0.4, 0, rgbL(0xffa040)); });
        p = P(2, 0); mb.box(p[0], y + 4.8, p[1], 7.0, 1.1, 1.6, ry + Math.PI / 2, stone); glow.box(p[0], y - 0.2, p[1], 4.0, 4.4, 0.3, ry + Math.PI / 2, q.reg === "ashmaw" ? rgbL(0xff6a2a) : rgbL(0x5a3a8a));
        for (var r1 = 0; r1 < 6; r1++) { var rr = P(4 + (r1 % 3) * 2.2, (r1 - 2.5) * 2.2); mb.ell(rr[0], y - 0.2, rr[1], 0.7, 0.5, 0.6, 5, 2, stone, true); }
        break;
      }
      case "gate": {
        mb.box(q.x - 9 * sx, y - 1, q.z - 9 * sz, 3, 18, 3, ry, stone); mb.box(q.x + 9 * sx, y - 1, q.z + 9 * sz, 3, 18, 3, ry, stone);
        mb.box(q.x, y + 17, q.z, 3.4, 3, 22, ry, stone); glow.box(q.x, y, q.z, 0.4, 15, 14, ry, cy);
        for (var g1 = 0; g1 < 8; g1++) { var ga = g1 / 8 * 6.283, gx = q.x + Math.cos(ga) * 16, gz = q.z + Math.sin(ga) * 16; mb.box(gx, y - 0.5, gz, 1.2, 2.2 + (g1 % 3), 1.2, ga, stone); }
        break;
      }
      case "ruin": {
        for (var r2 = 0; r2 < 10; r2++) { var ra = r2 / 10 * 6.283, rx = q.x + Math.cos(ra) * 14, rz = q.z + Math.sin(ra) * 14, rh = 2 + hash2(r2, 3) * 7; mb.cyl(rx, y - 0.5, rz, 1.1, 0.9, rh, 6, stone); if (r2 % 3 === 0) mb.box(rx + 2, y - 0.3, rz + 1, 1.2, 1.0, 3.4, ra, shadeC(stone, 0.9)); }
        mb.cyl(q.x, y - 0.4, q.z, 5, 5, 0.5, 10, shadeC(stone, 0.92));
        break;
      }
      case "shrine": {
        mb.box(q.x, y - 0.6, q.z, 6.4, 0.9, 6.4, ry, stone);
        [[-2.4, -2.4], [2.4, -2.4], [2.4, 2.4], [-2.4, 2.4]].forEach(function (c) { var pp = P(c[0], c[1]); mb.cyl(pp[0], y + 0.3, pp[1], 0.22, 0.2, 3.2, 5, rgbL(0x8a3a2a)); });
        mb.cyl(q.x, y + 3.4, q.z, 4.6, 0, 2.4, 4, rgbL(0x4f5d6a)); mb.box(q.x, y + 0.3, q.z, 1.2, 1.0, 1.2, ry, stone);
        [-1, 1].forEach(function (s) { var l = P(4.6, s * 2.2); mb.box(l[0], y - 0.4, l[1], 0.7, 1.6, 0.7, ry, stone); glow.box(l[0], y + 1.3, l[1], 0.5, 0.45, 0.5, 0, lamp); });
        break;
      }
      case "tower": {
        mb.cyl(q.x, y - 0.6, q.z, 3.8, 3.4, 13, 8, stone); mb.cyl(q.x, y + 12.4, q.z, 4.3, 4.3, 1.2, 8, shadeC(stone, 0.9));
        for (var c1 = 0; c1 < 8; c1++) { var ca = c1 / 8 * 6.283 + 0.2; mb.box(q.x + Math.cos(ca) * 3.9, y + 13.6, q.z + Math.sin(ca) * 3.9, 1.1, 1.0, 0.7, -ca, stone); }
        p = P(3.5, 0); mb.box(p[0], y - 0.2, p[1], 0.3, 2.4, 1.4, ry + Math.PI / 2, rgbL(0x4a3322)); glow.box(q.x, y + 11, q.z, 0.8, 0.8, 0.8, 0, lamp);
        break;
      }
      case "hideout": {
        mb.box(q.x, y - 0.4, q.z, 7, 3.6, 5.5, ry, rgbL(0x8a6a45)); mb.box(q.x, y + 3.2, q.z, 7.8, 0.3, 6.4, ry + 0.06, rgbL(0x7d8a8f));
        for (var f1 = 0; f1 < 14; f1++) { var fa = f1 / 14 * 6.283; if (Math.abs(Math.cos(fa - a)) > 0.93 && Math.cos(fa - a) > 0) continue; mb.cyl(q.x + Math.cos(fa) * 11, y - 0.4, q.z + Math.sin(fa) * 11, 0.2, 0.15, 2.4 + (f1 & 1) * 0.5, 4, wood); }
        p = P(6, 3); mb.cyl(p[0], y - 0.2, p[1], 0.9, 0.9, 0.4, 6, dark); glow.cyl(p[0], y + 0.2, p[1], 0.5, 0, 1.1, 5, rgbL(0xff8a3a));
        break;
      }
      case "fountain": {
        mb.cyl(q.x, y - 0.4, q.z, 5.2, 5.4, 1.0, 12, stone); glow.gdisc(function () { return y + 0.45; }, q.x, q.z, 0, 4.6, 12, 1, rgbL(0x9fe8ff), 0);
        mb.cyl(q.x, y, q.z, 0.8, 0.6, 3.4, 8, stone); glow.ell(q.x, y + 3.8, q.z, 0.8, 0.8, 0.8, 6, 3, rgbL(0xfff2c0), false);
        break;
      }
      case "stall": {
        mb.box(q.x, y - 0.3, q.z, 3.6, 1.2, 2.0, ry + Math.PI / 2, wood);
        [[-1.6, -0.9], [1.6, -0.9], [1.6, 0.9], [-1.6, 0.9]].forEach(function (c) { var pp = P(c[1], c[0]); mb.cyl(pp[0], y - 0.3, pp[1], 0.08, 0.08, 2.9, 4, wood); });
        mb.box(q.x, y + 2.6, q.z, 4.2, 0.18, 2.6, ry + Math.PI / 2 + 0.05, rgbL([0xc0532b, 0x3f7fb0, 0x6aa84e][q.i % 3]));
        p = P(-1, 3.6); mb.box(p[0], y - 0.3, p[1], 1.6, 1.1, 2.6, ry, wood); mb.cyl(p[0] + sx * 0.0, y - 0.1, p[1], 0.5, 0.5, 0.25, 6, dark);
        for (var cr = 0; cr < 3; cr++) { var cp = P(-1.6 - cr * 0.3, -2.6 - cr * 0.9); mb.box(cp[0], y - 0.3, cp[1], 0.9, 0.9, 0.9, ry + cr, rgbL(0x9a7048)); }
        p = P(1.4, -2.2); mb.cyl(p[0], y - 0.3, p[1], 0.08, 0.08, 2.4, 4, dark); glow.box(p[0], y + 2.2, p[1], 0.35, 0.4, 0.35, 0, lamp);
        break;
      }
      default: {   // pillar / wardens: a marker stone and a lantern
        mb.box(q.x, y - 0.4, q.z, 1.4, 2.6, 0.6, ry, stone); p = P(1.6, 1.4); mb.cyl(p[0], y - 0.3, p[1], 0.1, 0.1, 1.8, 4, dark); glow.box(p[0], y + 1.5, p[1], 0.35, 0.4, 0.35, 0, lamp);
      }
    }
  };
  WP.staticTile = function (tx, tz) {
    var core = W.__slMap280Core, mb = new core.MB(), glow = new core.MB(), x0 = X0 + tx * TILE, z0 = Z0 + tz * TILE, x1 = x0 + TILE, z1 = z0 + TILE, i, self = this;
    if (RD.ready) for (i = 0; i < RD.E.length; i++) this.ribbon(mb, RD.E[i], x0, z0, x1, z1);
    for (i = 0; i < L.bridges.length; i++) { var b = L.bridges[i]; if (b.land) continue; if (Math.max(b.ax, b.bx) + 30 < x0 || Math.min(b.ax, b.bx) - 30 > x1 || Math.max(b.az, b.bz) + 30 < z0 || Math.min(b.az, b.bz) - 30 > z1) continue; this.bridgeGeo(mb, glow, b, x0, z0, x1, z1); }
    for (i = 0; i < RD.signs.length; i++) { var s = RD.signs[i]; if (s.x >= x0 && s.x < x1 && s.z >= z0 && s.z < z1) this.signGeo(mb, s); }
    for (i = 0; i < POI.length; i++) { var q = POI[i]; if (q.x >= x0 && q.x < x1 && q.z >= z0 && q.z < z1) this.poiGeo(mb, glow, q); }
    VILL.forEach(function (V) {   // paved plaza disc of the pad villages
      if (!V.P || !(V.P.plazaR > 0) || V.x < x0 || V.x >= x1 || V.z < z0 || V.z >= z1) return;
      var st = villageStyle(V); if (!st) return;
      mb.gdisc(function () { return V.y + 0.1; }, V.x, V.z, 0, V.P.plazaR + 1.2, self.tier ? 20 : 12, self.tier ? 3 : 2, rgbL(st.pave), 0);
      mb.gdisc(function () { return V.y + 0.14; }, V.x, V.z, V.P.plazaR - 1.5, V.P.plazaR - 0.7, self.tier ? 20 : 12, 1, rgbL(st.curb), 0);
      if (V.core) {   // m281d: Firstlight's paving pattern: two stone rings, a warm inner field and eight spokes of darker flags
        var sg = self.tier ? 24 : 16, cb = rgbL(st.curb), wm = rgbL(st.pave, 0.9);
        mb.gdisc(function () { return V.y + 0.12; }, V.x, V.z, 5.4, 9.4, sg, 1, wm, 0);
        mb.gdisc(function () { return V.y + 0.13; }, V.x, V.z, 9.4, 10.1, sg, 1, cb, 0);
        mb.gdisc(function () { return V.y + 0.13; }, V.x, V.z, 16.8, 17.5, sg, 1, cb, 0);
        for (var sk = 0; sk < 8; sk++) { var sa = sk * Math.PI / 4 + Math.PI / 8, c0 = Math.cos(sa), s0 = Math.sin(sa); mb.gstrip(function () { return V.y + 0.125; }, V.x + c0 * 10.1, V.z + s0 * 10.1, V.x + c0 * 16.8, V.z + s0 * 16.8, 1.1, wm, 0, 8); }
      }
    });
    return { key: tx * 1024 + tz, p: mb.p, c: mb.c, gp: glow.p, gc: glow.c, tris: mb.p.length / 9, gtris: glow.p.length / 9 };
  };
  WP.buildStatic = function () {
    var T = this.T, K = this.K, e = this.env, TER = e.TER || {}, self = this;
    var nv = TIERS.sVerts[this.tier], ng = TIERS.gVerts[this.tier];
    function dyn(n, nor) {
      var g = self.track(new K.BG()), o = { g: g, pos: new Float32Array(n * 3), col: new Float32Array(n * 3), nor: nor ? new Float32Array(n * 3) : null, cap: n, used: 0 };
      g.setAttribute("position", new K.BA(o.pos, 3)); g.setAttribute("color", new K.BA(o.col, 3)); if (nor) g.setAttribute("normal", new K.BA(o.nor, 3));
      if (g.setDrawRange) g.setDrawRange(0, 0);
      return o;
    }
    var m = this.toonMat(); m.side = T.DoubleSide; m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2;
    this.sBuf = dyn(nv, true); this.gBuf = dyn(ng, false);
    this.sMesh = new T.Mesh(this.sBuf.g, m); this.sMesh.name = "sl2_roads"; this.sMesh.frustumCulled = false; this.root.add(this.sMesh);
    this.gMesh = new T.Mesh(this.gBuf.g, this.mGlow); this.gMesh.name = "sl2_roadlamps"; this.gMesh.frustumCulled = false; this.root.add(this.gMesh);
    this.sCache = new Map(); this.sList = []; this.sSig = -1; this.sPending = true; this.sRev = -1;
    // bridge decks (walkable height) for every island and river bridge
    L.bridges.forEach(function (b) {
      if (b.land) return;
      var dx = b.bx - b.ax, dz = b.bz - b.az, ry = Math.atan2(dx, dz), n = Math.max(2, Math.ceil(b.len / (b.river ? 8 : 20)));
      for (var i = 0; i < n; i++) {
        var t0 = i / n, t1 = (i + 1) / n, cx = b.ax + dx * (t0 + t1) / 2, cz = b.az + dz * (t0 + t1) / 2;
        if (TER.addDeck) { try { self.decks.push(TER.addDeck(cx, cz, b.hw, b.len / n / 2 + 0.15, ry, bridgeYAt(b, t0), bridgeYAt(b, t1), 0)); } catch (x) {} }
      }
    });
    this.stats.bridges = L.bridges.filter(function (b) { return !b.river && !b.land; }).length; this.stats.landLinks = L.bridges.filter(function (b) { return b.land; }).length; this.stats.riverBridges = L.bridges.length - this.stats.bridges - this.stats.landLinks; this.stats.decks = this.decks.length;
    // landmark colliders
    if (TER.addWorldCollider) POI.forEach(function (q) {
      var fx = Math.cos(q.yaw || 0), fz = Math.sin(q.yaw || 0), c = null;
      try {
        if (q.kind === "dungeon") c = TER.addWorldCollider({ x: q.x - fx * 7, z: q.z - fz * 7, r: 7.5 });
        else if (q.kind === "tower") c = TER.addWorldCollider({ x: q.x, z: q.z, r: 4 });
        else if (q.kind === "shrine") c = TER.addWorldCollider({ x: q.x, z: q.z, r: 3.4 });
        else if (q.kind === "fountain") c = TER.addWorldCollider({ x: q.x, z: q.z, r: 5.4 });
        else if (q.kind === "hideout") c = TER.addWorldCollider({ x: q.x, z: q.z, hw: 3.6, hd: 2.9, rot: boardRy(q.yaw || 0) });
        else if (q.kind === "stall") c = TER.addWorldCollider({ x: q.x, z: q.z, hw: 1.1, hd: 1.9, rot: boardRy(q.yaw || 0) });
        else if (q.kind === "gate") { self.poiCols.push(TER.addWorldCollider({ x: q.x - 9 * -fz, z: q.z - 9 * fx, r: 1.8 })); c = TER.addWorldCollider({ x: q.x + 9 * -fz, z: q.z + 9 * fx, r: 1.8 }); }
      } catch (x) {}
      if (c) self.poiCols.push(c);
      var pd = poiPad(q, self);   // a landmark on a levelled pad: the pad top is walkable
      if (pd && TER.addDeck) { try { self.decks.push(TER.addDeck(q.x, q.z, pd.px + 0.3, pd.pz + 0.3, 0, pd.yhi + 0.05, pd.yhi + 0.05, 0)); } catch (x) {} }
    });
  };
  function putRange(attr, n) {
    if (!attr) return;
    if (attr.clearUpdateRanges && attr.addUpdateRange) { attr.clearUpdateRanges(); attr.addUpdateRange(0, n); }
    else if (attr.updateRange) { attr.updateRange.offset = 0; attr.updateRange.count = n; }
    attr.needsUpdate = true;
  }
  WP.refillStatic = function (px, pz, budget) {
    if (!this.sMesh || !ok("roads")) return;
    try {
      if (this.sRev !== (RD.rev | 0)) { this.sCache.clear(); this.sRev = RD.rev | 0; this.sSig = -1; }
      var R = this.fogR() + 30, ptx = Math.floor((px - X0) / TILE), ptz = Math.floor((pz - Z0) / TILE), list = this.sList, built = 0, pend = false, sig = 7, i;
      list.length = 0;
      for (i = 0; i < RING.length; i++) {
        var tx = ptx + RING[i][0], tz = ptz + RING[i][1]; if (tx < 0 || tz < 0 || tx >= NTX || tz >= NTZ) continue;
        if (tileNear(tx, tz, px, pz) > R) continue;
        var key = tx * 1024 + tz, c = this.sCache.get(key);
        if (!c) {
          if (built >= budget) { pend = true; continue; }
          c = this.staticTile(tx, tz); built++;
          if (this.sCache.size > 90) { var it = this.sCache.keys(); for (var d = 0; d < 20; d++) { var kk = it.next(); if (kk.done) break; this.sCache.delete(kk.value); } }
          this.sCache.set(key, c);
        }
        list.push(c); sig = (sig * 31 + key + 1) | 0;
      }
      this.sPending = pend;
      if (sig === this.sSig) return;
      this.sSig = sig;
      var S = this.sBuf, G = this.gBuf, nv = 0, ng = 0, tris = 0, gtris = 0;
      for (i = 0; i < list.length; i++) {
        var t = list[i], np = t.p.length / 3, ngp = t.gp.length / 3;
        if (nv + np <= S.cap) {
          var P = S.pos, C = S.col, N = S.nor, p = t.p, cc = t.c, o = nv * 3;
          for (var j = 0; j < p.length; j += 9) {
            var ax = p[j], ay = p[j + 1], az = p[j + 2], ux = p[j + 3] - ax, uy = p[j + 4] - ay, uz = p[j + 5] - az, vx = p[j + 6] - ax, vy = p[j + 7] - ay, vz = p[j + 8] - az;
            var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, il = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
            nx *= il; ny *= il; nz *= il;
            for (var q = 0; q < 9; q++) { P[o + j + q] = p[j + q]; C[o + j + q] = cc[j + q]; }
            N[o + j] = nx; N[o + j + 1] = ny; N[o + j + 2] = nz; N[o + j + 3] = nx; N[o + j + 4] = ny; N[o + j + 5] = nz; N[o + j + 6] = nx; N[o + j + 7] = ny; N[o + j + 8] = nz;
          }
          nv += np; tris += t.tris;
        }
        if (ng + ngp <= G.cap) { G.pos.set(t.gp, ng * 3); G.col.set(t.gc, ng * 3); ng += ngp; gtris += t.gtris; }
      }
      S.used = nv; G.used = ng;
      var ga = S.g.attributes; putRange(ga.position, nv * 3); putRange(ga.color, nv * 3); putRange(ga.normal, nv * 3);
      var gb = G.g.attributes; putRange(gb.position, ng * 3); putRange(gb.color, ng * 3);
      if (S.g.setDrawRange) S.g.setDrawRange(0, nv); if (G.g.setDrawRange) G.g.setDrawRange(0, ng);
      this.sMesh.visible = nv > 0; this.gMesh.visible = ng > 0;
      this.stats.roadTris = Math.round(tris); this.stats.roadGlowTris = Math.round(gtris); this.stats.staticTiles = list.length; this.stats.staticVerts = nv;
    } catch (x) { fail("roads", x); }
  };
  /* ------------------------------------------------ region chunks: villages, landmarks, Waygates, waterfalls (low detail) */
  function waygate(mb, glow, g) {
    var y = ground(g.x, g.z), st = rgbL(0xd6dde3), cy = rgbL(0x7fe8ff);
    mb.box(g.x, y - 0.4, g.z, 6, 0.6, 6, 0, rgbL(0xb9b2a4));
    mb.cyl(g.x - 2.4, y, g.z, 0.55, 0.45, 6, 6, st); mb.cyl(g.x + 2.4, y, g.z, 0.55, 0.45, 6, 6, st); mb.box(g.x, y + 6, g.z, 6.2, 0.8, 1.2, 0, st);
    glow.ell(g.x, y + 3.6, g.z, 0.9, 1.4, 0.9, 4, 2, cy, false);
  }
  function footSpan(x, z, ux, uz, hw, hd) {   // lowest and highest ground under an oriented footprint (5 x 3 samples)
    var lo = 1e9, hi = -1e9;
    for (var a = -2; a <= 2; a++) for (var b = -1; b <= 1; b++) { var px = x + ux * hw * a / 2 - uz * hd * b, pz = z + uz * hw * a / 2 + ux * hd * b, h = hRaw(px, pz); if (h < lo) lo = h; if (h > hi) hi = h; }
    return [lo, hi];
  }
  WP.buildChunks = function () {
    var T = this.T, K = this.K, core = W.__slMap280Core, self = this; if (!core || !core.MB) return;
    var tris = 0;
    REG.forEach(function (r) {
      var mb = new core.MB(), glow = new core.MB(), fall = new core.MB(), rnd = rng(r.i * 31 + 5), stone = rgbL(0xb9b2a4), dark = rgbL(0x6d757c);
      if (r.id === "riftmouth") {
        var cy = hRaw(CRATER.x, CRATER.z);
        mb.cyl(CRATER.x, cy - 1, CRATER.z, 7, 5, 72, 10, rgbL(0x4a4e58)); glow.cyl(CRATER.x, cy + 70, CRATER.z, 5.2, 4.2, 1.5, 10, rgbL(0xbfe8ff));
        for (var bi = 0; bi < 12; bi++) { var ba = bi / 12 * 6.283, bh = 6 + rnd() * 14; mb.cyl(CRATER.x + Math.cos(ba) * 120, hRaw(CRATER.x + Math.cos(ba) * 120, CRATER.z + Math.sin(ba) * 120) - 1, CRATER.z + Math.sin(ba) * 120, 2.2, 1.8, bh, 6, stone); }
        for (var wi = 0; wi < 4; wi++) {   // the four hooded Warden statues under the cliff wall
          var sx = wx(300 + wi * 66), sz = wz(46), fy = footSpan(sx, sz + 30, 1, 0, 6, 6), sy = fy[1];
          mb.box(sx, fy[0] - 0.6, sz + 30, 12, sy - fy[0] + 3.6, 12, 0, dark); mb.cyl(sx, sy + 3, sz + 30, 6, 3.2, 24, 8, rgbL(0x8f9aa3)); mb.ell(sx, sy + 29, sz + 30, 4, 5, 4, 8, 3, rgbL(0x6d757c), false);
        }
      }
      if (r.id === "ashmaw") {
        var vy = hRaw(VOLC.x, VOLC.z);
        glow.gdisc(function () { return vy + 0.4; }, VOLC.x, VOLC.z, 0, 34, 12, 1, rgbL(0xff5a1a), 0);
        for (var ci = 0; ci < 16; ci++) { var ca = ci / 16 * 6.283, cx = VOLC.x + Math.cos(ca) * 240, cz = VOLC.z + Math.sin(ca) * 240, cyy = hRaw(cx, cz), fw = footSpan(cx, cz, Math.sin(ca), -Math.cos(ca), 17, 2.5); mb.box(cx, fw[0] - 0.6, cz, 34, fw[1] - fw[0] + 10.6, 5, -ca + Math.PI / 2, rgbL(0x3a2624)); if (ci % 4 === 0) { mb.cyl(cx, cyy - 2, cz, 6, 5, 22, 6, rgbL(0x2c1e1c)); glow.box(cx, cyy + 18, cz, 3, 2, 3, 0, rgbL(0xff6a2a)); } }
      }
      if (r.id === "cindervale") { var fx = -1928 + 20, fz = -1450 + 30, fy = hRaw(fx, fz); glow.cyl(fx, fy + 3, fz, 1.1, 0.4, 90, 8, rgbL(0xffe3a0), false); }
      WG.forEach(function (g) { if (g.reg === r.id) waygate(mb, glow, g); });
      L.falls.forEach(function (f) {
        var fr2 = regionAt(f.x - f.ux * 30, f.z - f.uz * 30); if (fr2 !== r) return;
        var ox = f.x + f.ux * 5, oz = f.z + f.uz * 5, px = -f.uz * f.w / 2, pz = f.ux * f.w / 2, ty = Math.max(f.top, SEA + 4), wcol = rgbL(0xcfeaff), wb = rgbL(0x7fb6e0);
        fall.v(ox - px, ty, oz - pz, wcol); fall.v(ox + px, ty, oz + pz, wcol); fall.v(ox + px + f.ux * 4, SEA, oz + pz + f.uz * 4, wb);
        fall.v(ox - px, ty, oz - pz, wcol); fall.v(ox + px + f.ux * 4, SEA, oz + pz + f.uz * 4, wb); fall.v(ox - px + f.ux * 4, SEA, oz - pz + f.uz * 4, wb);
        glow.gdisc(function () { return SEA + 0.15; }, ox + f.ux * 6, oz + f.uz * 6, 0, f.w * 0.7, 8, 1, rgbL(0xeaf6ff), 0);
      });
      var ch = { r: r, meshes: [], tris: 0 };
      [[mb, self.mToon, "lm"], [glow, self.mGlow, "glow"], [fall, self.mFall, "falls"]].forEach(function (q) {
        var g = self.track(geoOf(K, q[0])); if (!g) return;
        var m = new T.Mesh(g, q[1]); m.name = "sl2_" + r.id + "_" + q[2]; m.visible = false; if (q[2] === "falls") m.renderOrder = 2;
        self.root.add(m); ch.meshes.push(m); ch.tris += q[0].tris();
      });
      tris += ch.tris; self.chunks.push(ch);
    });
    this.stats.staticTris = Math.round(tris);
    // labels: Waygates and villages (text sprites, shown near)
    var ts = this.env.textSprite; if (!ts) return;
    WG.concat(VILL.filter(function (V) { return !V.area; }).map(function (V) { return { name: V.name, x: V.x, z: V.z, big: true }; }),
      POI.map(function (q) { return { name: q.name, x: q.x, z: q.z, poi: true }; })).forEach(function (g) {
      try {
        var sp = ts(g.big || g.poi ? g.name : "Waygate \u00b7 " + g.name, { color: g.poi ? "#fff1d0" : "#e9fbff", size: g.big ? 40 : 30, bg: g.poi ? "rgba(70,46,24,0.72)" : "rgba(20,48,74,0.72)" }); if (!sp) return;
        sp.position.set(g.x, ground(g.x, g.z) + (g.big ? 26 : g.poi ? 13 : 9), g.z); sp.visible = false; sp.name = "sl2_label"; self.root.add(sp);
        if (sp.material) { self.track(sp.material); if (sp.material.map) self.track(sp.material.map); }
        self.labels.push({ sp: sp, x: g.x, z: g.z });
      } catch (x) {}
    });
  };
  WP.cull = function (px, pz) {
    var R = TIERS.chunkR[this.tier], d = 0, t = 0, i, j;
    for (i = 0; i < this.chunks.length; i++) {
      var c = this.chunks[i], r = c.r, dx = px < r.x0 ? r.x0 - px : px > r.x1 ? px - r.x1 : 0, dz = pz < r.z0 ? r.z0 - pz : pz > r.z1 ? pz - r.z1 : 0, vis = dx * dx + dz * dz < R * R;
      for (j = 0; j < c.meshes.length; j++) { if (c.meshes[j].visible !== vis) c.meshes[j].visible = vis; if (vis) d++; }
      if (vis) t += c.tris;
    }
    var lv = 0;
    for (i = 0; i < this.labels.length; i++) { var l = this.labels[i], v = Math.abs(px - l.x) < 200 && Math.abs(pz - l.z) < 200; if (l.sp.visible !== v) l.sp.visible = v; if (v) lv++; }
    this.stats.chunkDraws = d + lv; this.stats.chunkTris = Math.round(t);
  };
  /* ------------------------------------------------ villages: plan lazily, build near, drop far, full / box LOD by distance */
  WP.buildVillages = function () {
    this.vil = VILL.map(function (V) { return { V: V, m: null, cols: [], tris: [0, 0, 0, 0], d: 1e9 }; });
    this.signSp = new Map(); this.signList = []; this.stats.villagesBuilt = 0;
  };
  WP.villageMeshes = function (S) {
    var V = S.V, T = this.T, K = this.K, core = W.__slMap280Core, B = W.__slTown281.build(V.P, this.tier, core.MB), self = this, m = [];
    [[B.full, this.mToon, "full"], [B.lod, this.mToon, "lod"], [B.props, this.mToon, "props"], [B.glow, this.mGlow, "glow"]].forEach(function (q, i) {
      var g = geoOf(K, q[0]), mesh = null;
      if (g) { mesh = new T.Mesh(g, q[1]); mesh.name = "sl2_v_" + V.id + "_" + q[2]; mesh.visible = false; mesh.castShadow = i === 0 && !!self.env.hi && self.tier >= 2; self.root.add(mesh); }
      m.push(mesh); S.tris[i] = q[0].tris();
    });
    S.m = m; S.cols = [];
    var TER = this.env.TER || {};
    if (TER.addWorldCollider) V.P.cols.forEach(function (c) { try { var o = TER.addWorldCollider({ x: c.x, z: c.z, r: c.r, hw: c.hw, hd: c.hd, rot: c.rot }); if (o) S.cols.push(o); } catch (x) {} });
    this.stats.villagesBuilt++;
  };
  WP.dropVillage = function (S) {
    var TER = this.env.TER || {};
    (S.m || []).forEach(function (mesh) { if (!mesh) return; if (mesh.parent) mesh.parent.remove(mesh); try { mesh.geometry.dispose(); } catch (x) {} });
    if (TER.removeWorldCollider) S.cols.forEach(function (c) { try { TER.removeWorldCollider(c); } catch (x) {} });
    S.m = null; S.cols = [];
  };
  WP.villageStep = function (px, pz, sync) {
    if (!ok("villages")) return;
    try {
      var load = TIERS.vLoad[this.tier], did = 0, i, S, V, d;
      for (i = 0; i < this.vil.length; i++) {
        S = this.vil[i]; V = S.V; d = Math.hypot(px - V.x, pz - V.z); S.d = d;
        if (!V.P && !V.planFail && d < V.r + 1400 && (sync || did < 1)) { planVillage(V); did++; }
        if (V.P && !S.m && d < V.r + load && (sync || did < 1)) { this.villageMeshes(S); did++; }
        else if (S.m && d > V.r + load + 250) this.dropVillage(S);
      }
      this.villageVis(px, pz);
    } catch (x) { fail("villages", x); }
  };
  function setVis(m, v) { if (m && m.visible !== v) m.visible = v; }
  WP.villageVis = function (px, pz) {
    if (!this.vil) return;
    var lod = TIERS.vLod[this.tier], pr = TIERS.vProps[this.tier], fog = this.fogR(), dr = 0, t = 0, live = 0;
    for (var i = 0; i < this.vil.length; i++) {
      var S = this.vil[i]; if (!S.m) continue;
      var V = S.V, de = Math.hypot(px - V.x, pz - V.z) - V.r, full = de < lod, far = !full && de < fog + 30, props = de < pr;
      setVis(S.m[0], full); setVis(S.m[1], far); setVis(S.m[2], props); setVis(S.m[3], full);
      for (var j = 0; j < 4; j++) if (S.m[j] && S.m[j].visible) { dr++; t += S.tris[j]; }
      live++;
    }
    this.stats.villageDraws = dr; this.stats.villageTris = Math.round(t); this.stats.villagesLive = live;
  };
  /* signpost labels: one text sprite per post, made when first near, then only shown / hidden */
  WP.signLabels = function (px, pz) {
    var ts = this.env.textSprite; if (!ts || !RD.signs.length) { this.stats.signDraws = 0; return; }
    var R = TIERS.signR[this.tier], R2 = R * R, vis = 0;
    for (var h = 0; h < this.signList.length; h++) this.signList[h].visible = false;
    for (var i = 0; i < RD.signs.length; i++) {
      var s = RD.signs[i], dx = s.x - px, dz = s.z - pz; if (dx * dx + dz * dz > R2) continue;
      var sp = this.signSp.get(s);
      if (sp === undefined) {
        sp = null;
        try {
          var txt = s.boards.map(function (b) { return b[2] ? b[1] + " " + b[2] + " km" : b[1]; }).join("  \u00b7  ");
          sp = ts(txt, { color: "#fff6e0", size: 26, bg: "rgba(60,40,24,0.78)" });
          if (sp) { this.signList.push(sp); sp.position.set(s.x, this.meshH(s.x, s.z) + (s.kind === 1 ? 3.7 : 4.0), s.z); sp.name = "sl2_sign"; this.root.add(sp); if (sp.material) { this.track(sp.material); if (sp.material.map) this.track(sp.material.map); } }
        } catch (x) { sp = null; }
        this.signSp.set(s, sp);
      }
      if (sp && vis < 6) { sp.visible = true; vis++; }
    }
    this.stats.signDraws = vis;
  };
  /* ------------------------------------------------ sky (same day cycle as the SL1 world, its own objects) */
  WP.buildSky = function () {
    var T = this.T, e = this.env, sc = e.scene, Hemi = e.Hemi || T.HemisphereLight, Dir = e.Dir || T.DirectionalLight;
    this.cSky = new T.Color(0x9fd3ff); this.cNight = new T.Color(0x0b1530); this.cDusk = new T.Color(0xff9a6a); this.cFog = new T.Color(0xc4def0); this.cTmp = new T.Color();
    sc.background = new T.Color(0x9fd3ff);
    var Fog = e.Fog || T.Fog; sc.fog = new Fog(0xc4def0, 60, TIERS.fog[this.tier]);
    if (Hemi) { this.hemi = new Hemi(0xdff2ff, 0x5a6a40, 1.1); sc.add(this.hemi); }
    if (Dir) {
      var s = new Dir(0xfff1d8, 2.2); this.sun = s; sc.add(s); if (s.target) sc.add(s.target);
      if (e.hi && s.shadow) { s.castShadow = true; s.shadow.mapSize.set(1024, 1024); var c = s.shadow.camera; c.left = -40; c.right = 40; c.top = 40; c.bottom = -40; c.near = 1; c.far = 200; s.shadow.bias = -3e-4; s.shadow.normalBias = 0.045; }
    }
    this.skyG = new T.Group(); this.skyG.name = "sl2_sky"; sc.add(this.skyG);
    this.sunD = new T.Mesh(this.track(new T.CircleGeometry(9, 20)), this.track(new T.MeshBasicMaterial({ color: 0xfff6b0, fog: false }))); this.skyG.add(this.sunD);
    this.moonD = new T.Mesh(this.track(new T.CircleGeometry(6, 20)), this.track(new T.MeshBasicMaterial({ color: 0xe8eeff, fog: false }))); this.skyG.add(this.moonD);
    if (T.Points && T.PointsMaterial) {
      var K = this.K, pts = new Float32Array(600 * 3), rnd = rng(77);
      for (var i = 0; i < 600; i++) { var a = rnd() * 6.283, b = rnd() * 1.4; pts[i * 3] = Math.cos(a) * Math.sin(b) * 380; pts[i * 3 + 1] = Math.cos(b) * 380; pts[i * 3 + 2] = Math.sin(a) * Math.sin(b) * 380; }
      var g = this.track(new K.BG()); g.setAttribute("position", new K.BA(pts, 3));
      this.starM = this.track(new T.PointsMaterial({ color: 0xffffff, size: 1.8, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
      this.stars = new T.Points(g, this.starM); this.skyG.add(this.stars);
    }
  };
  WP.sky = function (tod, fx, fy, fz, far) {
    var sc = this.env.scene, G = (tod - 0.25) * Math.PI * 2, q = Math.sin(G), Y = Math.cos(G), mt = sst(-0.15, 0.25, q), dusk = Math.max(0, 1 - Math.abs(q) * 4) * 0.7;
    var c = this.cTmp.copy(this.cNight).lerp(this.cSky, mt).lerp(this.cDusk, dusk * (q > -0.1 ? 1 : 0.3));
    if (sc.background && sc.background.copy) sc.background.copy(c);
    if (sc.fog) { sc.fog.color.copy(c).lerp(this.cFog, mt * 0.5); sc.fog.far = far; sc.fog.near = far * 0.3; }
    if (this.sun) {
      this.sun.intensity = mix(0.12, 2.3, mt); if (this.sun.color.setHSL) this.sun.color.setHSL(0.1, 0.6, mix(0.75, 0.9, mt));
      var dx = q > -0.05 ? Y : -Y, dy = q > -0.05 ? Math.max(q, 0.15) : Math.max(-q, 0.2), dz = q > -0.05 ? 0.35 : -0.3, il = 80 / Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (q <= -0.05) { this.sun.intensity = 0.55; this.sun.color.setHex && this.sun.color.setHex(0x9ab0ff); }
      this.sun.position.set(fx + dx * il, fy + dy * il, fz + dz * il); if (this.sun.target) { this.sun.target.position.set(fx, fy, fz); this.sun.target.updateMatrixWorld && this.sun.target.updateMatrixWorld(); }
    }
    if (this.hemi) this.hemi.intensity = mix(0.45, 1.15, mt);
    this.skyG.position.set(fx, fy, fz);
    this.sunD.position.set(Y * 300, q * 300, 60); this.sunD.lookAt && this.sunD.lookAt(fx, fy, fz); this.sunD.visible = q > -0.1;
    this.moonD.position.set(-Y * 300, -q * 300, -60); this.moonD.lookAt && this.moonD.lookAt(fx, fy, fz); this.moonD.visible = q < 0.1;
    if (this.starM) this.starM.opacity = 1 - sst(-0.25, 0.05, q);
    return 1 - mt;
  };

  /* ------------------------------------------------ the full-detail slice (sl2map280.js) */
  WP.buildSlice = function () {
    var core = W.__slMap280Core, e = this.env; if (!core || !core.Region) return;
    var T = this.T, K = this.K, TER = e.TER || {};
    var T2 = {}; for (var k in T) T2[k] = T[k];
    T2.BufferGeometry = K.BG; T2.Float32BufferAttribute = K.BA; T2.Matrix4 = K.M4; if (e.IM) T2.InstancedMesh = e.IM;
    var env = { T: T2, scene: this.root, game: e.game, tier: this.tier, town: !!(W.__slTown281 && VI.firstlight && VI.firstlight.core), ground: function (x, z) { return hGrid(x, z); },
      addWorldCollider: TER.addWorldCollider, removeWorldCollider: TER.removeWorldCollider, addPad: TER.addPad, addDeck: TER.addDeck, removePad: TER.removePad,
      NPC: e.NPC || null, defs: e.defs || null, hiOutline: !!e.hi, textSprite: e.textSprite || null,
      toonBase: function () { try { return e.toon ? e.toon(0xffffff) : null; } catch (x) { return null; } }, disposeTree: W.__slDispose127 || null };
    var reg = new core.Region(env); reg.build(); this.region = reg;
    this.stats.sliceDraws = reg.stats.draws; this.stats.sliceTris = reg.stats.tris; this.stats.slice = reg.stats;
  };

  /* ------------------------------------------------ per frame (rides game.world.update; no allocations) */
  WP.update = function (tod, focus, dt, dd) {
    this.dd = dd || this.dd || 160;
    var g = this.env.game, p = g && g.player && g.player.pos, px = p ? p.x : focus ? focus.x : 3000, pz = p ? p.z : focus ? focus.z : -650;
    var fy = focus ? focus.y : p ? p.y : 0, far = this.fogR();
    var night = this.sky(tod, focus ? focus.x : px, fy, focus ? focus.z : pz, far);
    this.sea.position.x = Math.round(px / 32) * 32; this.sea.position.z = Math.round(pz / 32) * 32;
    this.acc += dt || 0; this.acc1 += dt || 0;
    if (this.first) { this.villageStep(px, pz, true); this.acc1 = 0; }
    if (this.acc >= 0.25 || this.first) {
      var first = this.first;
      this.acc = 0;
      if (ok("stream")) { try { this.stream(px, pz, this.tier >= 2 ? 2 : 1); } catch (x) { fail("stream", x); } }
      if (this.sPending || first) this.refillStatic(px, pz, first ? 99 : this.tier >= 2 ? 2 : 1);
      var gdx = px - this.gx, gdz = pz - this.gz; if (gdx * gdx + gdz * gdz > 30) this.refillGrass(px, pz);
      this.villageVis(px, pz);
    }
    if (this.acc1 >= 1) { this.acc1 = 0; this.tick1(px, pz); }
    if (typeof W.__slSky270 === "function") { try { return W.__slSky270(night, this.env.scene, this.sun); } catch (x) {} }
    this.out.night = night; return this.out;
  };
  WP.tick1 = function (px, pz) {
    if (!ok("tick")) return;
    try {
      this.cull(px, pz);
      this.villageStep(px, pz, false);
      if (this.instRev !== RD.rev) this.refillTrees(px, pz);
      if (this.sRev !== (RD.rev | 0)) this.refillStatic(px, pz, 2);
      this.signLabels(px, pz);
      if (this.region) { try { this.region.step(px, pz); } catch (x) { fail("slice", x); } }
      var g = this.env.game, prof = g && g.profile;
      if (prof) {
        guard(prof);
        for (var i = 0; i < WG.length; i++) {
          var w = WG[i]; if (Math.abs(px - w.x) > 14 || Math.abs(pz - w.z) > 14) continue;
          if (wgUnlock(prof, w.id)) { this.stats.unlocks++; toast("Waygate unlocked: " + w.name + ". Open the map to travel."); }
        }
      }
      if (g && g.player && g.player.profile && g.player.profile !== prof) guard(g.player.profile);
      if (g && ok("sweep")) sweepNpcs(g);
    } catch (x) { fail("tick", x); }
  };
  WP.draws = function () {   // estimate of this world's draw calls right now (tests + SL280.stats)
    var d = this.tiles.size + 1 + 2 + (this.stars ? 1 : 0), i;
    for (i = 0; i < this.inst.length; i++) if (this.inst[i].count > 0) d++;
    if (this.grass && this.grass.count > 0) d++;
    if (this.sMesh && this.sMesh.visible) d++;
    if (this.gMesh && this.gMesh.visible) d++;
    d += this.stats.chunkDraws + (this.stats.villageDraws | 0) + (this.stats.signDraws | 0);
    if (this.region) { var r = this.region; for (i = 0; i < r.chunks.length; i++) if (r.chunks[i].mesh.visible) d++; d += 2; for (i = 0; i < r.foliage.length; i++) if (r.foliage[i].visible) d++; for (i = 0; i < r.signs.length; i++) if (r.signs[i].sp.visible) d++; }
    return d;
  };
  WP.tris = function () {
    var s = this.stats, t = s.tileTris + s.treeTris + s.grassTris + s.chunkTris + (s.roadTris | 0) + (s.roadGlowTris | 0) + (s.villageTris | 0) + (s.signDraws | 0) * 2 + 600;
    if (this.region) t += this.region.stats.tris;
    return Math.round(t);
  };
  WP.dispose = function () {
    var sc = this.env.scene, self = this, TER = this.env.TER || {};
    if (this.region) { try { this.region.dispose(); } catch (x) {} this.region = null; }
    if (this.vil) this.vil.forEach(function (S) { if (S.m) self.dropVillage(S); });
    if (TER.removeWorldCollider) this.poiCols.forEach(function (c) { try { TER.removeWorldCollider(c); } catch (x) {} });
    this.poiCols = [];
    [this.root, this.skyG, this.hemi, this.sun, this.sun && this.sun.target].forEach(function (o) { if (o && o.parent) o.parent.remove(o); });
    this.res.forEach(function (r) { try { r.dispose(); } catch (x) {} });
    this.res = []; this.tiles.clear(); this.pool = []; this.instData.clear(); this.chunks = []; this.labels = []; this.inst = [];
    if (this.sCache) this.sCache.clear();
    if (S.world === this) S.world = null;
  };
  /* ------------------------------------------------ game glue */
  function cctx() { try { return W.__SL2cctx ? W.__SL2cctx() : null; } catch (e) { return null; } }
  function toast(text) { try { var c = cctx(); if (c && c.bus) c.bus.emit("toast", { text: text, kind: "good" }); } catch (e) {} }
  function spawnDefault() {   // m281d: on Firstlight's plaza, facing down the main street (falls back to the m280 spot)
    var V = VI.firstlight, c = V && V.core; if (c && c.spawn) return { x: V.x + c.spawn[0], z: V.z + c.spawn[1], yaw: c.yaw };
    return { x: 3000, z: -606, yaw: Math.PI };
  }
  function validPos(p) { return p && isFinite(p.x) && isFinite(p.z) && p.x > BOUND.x0 && p.x < BOUND.x1 && p.z > BOUND.z0 && p.z < BOUND.z1 && hGrid(p.x, p.z) > SEA + 0.4; }
  function charKey(p) { return "slM280pos:" + String((p && (p.id || p.name)) || "p").slice(0, 40); }
  /* profile.pos stays the SL1 position (read and saved as it was); writes while in SL2 mode go to profile.sl2pos */
  var lastBk = 0;
  function guard(p) {
    if (!p || typeof p !== "object") return p;
    var d = Object.getOwnPropertyDescriptor(p, "pos");
    if (d && d.get && d.get.__sl280) return p;
    if (!active()) return p;
    var sl1 = p.pos === undefined ? undefined : p.pos;
    if (!p.sl2pos) { try { var bk = JSON.parse(ls(charKey(p)) || "null"); if (bk && isFinite(bk.x)) p.sl2pos = bk; } catch (e) {} }
    var get = function () { return sl1; }; get.__sl280 = 1;
    var set = function (v) {
      if (!v || !isFinite(v.x) || !isFinite(v.z)) return;
      if (W.__SL281posFix) { var fx = W.__SL281posFix(v); if (fx) v = fx; }
      p.sl2pos = { x: Math.round(v.x * 100) / 100, z: Math.round(v.z * 100) / 100, yaw: isFinite(v.yaw) ? Math.round(v.yaw * 1000) / 1000 : 0 };
      var t = Date.now(); if (t - lastBk > 4000) { lastBk = t; lset(charKey(p), JSON.stringify(p.sl2pos)); }
    };
    set.__sl280 = 1;
    try { Object.defineProperty(p, "pos", { get: get, set: set, enumerable: true, configurable: true }); S.guarded.push(p); } catch (e) {}
    return p;
  }
  function unguard(p) {
    var d = Object.getOwnPropertyDescriptor(p, "pos"); if (!d || !d.get || !d.get.__sl280) return;
    var v = d.get(); try { Object.defineProperty(p, "pos", { value: v, writable: true, enumerable: true, configurable: true }); } catch (e) {}
  }
  function spawnFor(profile, kind) {
    if (!active() || !S.world) return null;
    guard(profile);
    var p = profile && profile.sl2pos;
    if (validPos(p)) return { x: p.x, z: p.z, yaw: isFinite(p.yaw) ? p.yaw : Math.PI };
    return spawnDefault();
  }
  function respawnAt(profile, at) {   // nearest unlocked Waygate (death respawn)
    var list = wgUnlocked(profile), best = null, bd = 1e18;
    for (var i = 0; i < WG.length; i++) { var w = WG[i]; if (list.indexOf(w.id) < 0) continue; var d = at ? (at.x - w.x) * (at.x - w.x) + (at.z - w.z) * (at.z - w.z) : 0; if (d < bd) { bd = d; best = w; } }
    return best ? { x: best.x, z: best.z + 6, yaw: Math.PI } : spawnDefault();
  }
  function travel(id) {
    var g = S.game, w = null; for (var i = 0; i < WG.length; i++) if (WG[i].id === id) w = WG[i];
    if (!g || !g.player || !w) return false;
    var prof = g.profile; if (wgUnlocked(prof).indexOf(id) < 0) { toast("Visit that Waygate first to unlock it."); return false; }
    var a = (Date.now() % 6283) / 1000, x = w.x + Math.cos(a) * 4, z = w.z + 7 + Math.sin(a) * 2;   // arrivals spread in a ring
    g.player.pos.set(x, ground(x, z) + 0.2, z); if (g.player.vel && g.player.vel.set) g.player.vel.set(0, 0, 0);
    if (g.cam) { g.cam.first = true; }
    if (prof) prof.pos = { x: x, z: z, yaw: g.player.yaw };
    toast("Waygate: " + w.name); return true;
  }
  /* game.js calls this from buildScene() in SL2 mode (anchor A8) */
  function buildHook(game, quality, hk) {
    hk = hk || {}; S.game = game;
    var C = cctx() || {}, T = null, k;
    if (C.T3 || hk.T3) { T = {}; if (C.T3) for (k in C.T3) T[k] = C.T3[k]; if (hk.T3) for (k in hk.T3) if (hk.T3[k]) T[k] = hk.T3[k]; }
    if (!T || !T.Group || !T.Mesh) T = W.THREE || T;
    if (!T || !T.Group) throw new Error("SL2 map: 3D library not ready");
    var TER = C.TER || hk.TER || {};
    try { if (TER.clearColliders) TER.clearColliders(); if (TER.clearTrees) TER.clearTrees(); } catch (e) {}
    try { if (TER.WATER_Y != null && isFinite(TER.WATER_Y)) SEA = +TER.WATER_Y; } catch (e) {}
    var tier = tierNow(quality);
    var w = new World({ T: T, scene: game.scene, game: game, tier: tier, hi: !!hk.hi, IM: C.IM || hk.IM || null, TER: TER, toon: C.toon || hk.toon, textSprite: C.textSprite || hk.textSprite,
      NPC: hk.NPC || null, defs: hk.defs || null, Hemi: hk.Hemi || null, Dir: hk.Dir || null, Fog: (T && T.Fog) || null });
    S.world = w; S.tier = tier;
    try { w.build(); } catch (e) {
      fail("build", e); lset("slM281crash", String(((+ls("slM281crash")) | 0) + 1));
      try { w.dispose(); } catch (x) {}
      S.world = null; var eg = null; try { eg = new T.Group(); game.scene.add(eg); } catch (x) {}
      return { update: function () { return { night: 0 }; }, dispose: function () { if (eg && eg.parent) eg.parent.remove(eg); }, root: eg, landmarks: [], houses: [], vg: null };
    }
    S.built++; lset("slM281crash", "0");
    W.__SL280g = ground; W.__SL280clamp = clampPos; W.__SL280zone = zone;
    S.sl1Ids = {}; (hk.defs || []).forEach(function (d) { if (d && d.id) S.sl1Ids[d.id] = 1; });
    // training dummies by the Practice Cave
    try { if (hk.Enemy && hk.V3) [[3052, -686], [3058, -678], [3046, -676]].forEach(function (q) { game.enemies.push(new hk.Enemy(game, { kind: "dummy", home: new hk.V3(q[0], 0, q[1]) })); }); } catch (e) { fail("dummies", e); }
    W.__SL2live = true;
    return { update: function (a, b, c, d) { return w.update(a, b, c, d); }, dispose: function () { w.dispose(); }, root: w.root, landmarks: [], houses: [], vg: w.vg, sl2: w };
  }
  /* after buildScene in SL2 mode: switch SL1-only systems off on this game object (own properties; SL280.off() removes them) */
  function own(obj, k, fn) { if (!obj || obj[k] === undefined) return; var had = Object.prototype.hasOwnProperty.call(obj, k); if (had && obj[k] && obj[k].__sl280) return; S.ov.push([obj, k, had, obj[k]]); obj[k] = fn; fn.__sl280 = 1; }
  function nul() { return null; }
  function builtHook(game) {
    try {
      if (game.ow) {
        own(game.ow, "update", function (dt) { this.t = (this.t || 0) + (dt || 0); });
        own(game.ow, "sceneBuilt", function () {}); own(game.ow, "spotNpcs", function () {});
        own(game.ow, "travel", function () { toast("SL2: travel by Waygate (open the map)."); return false; });
        own(game.ow, "mini", function (c, fx, fz, s) { return mini(c, fx, fz, s); });
        own(game.ow, "drawMap", function (sys, box, h) { return drawMap(box); });
      }
      if (game.vx) { own(game.vx, "update", function () {}); own(game.vx, "onPlayer", function () {}); own(game.vx, "sceneBuilt", function () {}); own(game.vx, "interactTarget", nul); }
      if (game.bd) { own(game.bd, "respawnAt", function (p, at) { return respawnAt(p, at); }); own(game.bd, "sceneBuilt", function () {}); own(game.bd, "interactTarget", nul); }
      ["rin", "cel", "sbt"].forEach(function (k) { if (game[k]) own(game[k], "interactTarget", nul); });
      if (game.cel) game.cel.altarAt = null;
      if (game.sbt) game.sbt.stoneAt = null;
      if (game.bounties) own(game.bounties, "spawnTarget", function () {});
      if (game.exams) own(game.exams, "spawnDuel", function () {});
      own(W, "__SL2academyBoot", function () {});   // SL1-village academy intro: not in SL2 mode (the slice has its own Academy spots)
      own(W, "__SL2academyScene", function () {});
      W.__SL280g = ground; W.__SL280clamp = clampPos; W.__SL280zone = zone;
      armSweep();
    } catch (e) { fail("built", e); }
  }
  function sweepNpcs(g) {
    var list = g.npcs; if (!list || !S.sl1Ids) return;
    for (var i = list.length - 1; i >= 0; i--) {
      var n = list[i]; if (!n || n.__sl280 || n.__map264) continue;
      var id = n.def && n.def.id; if (!id || !S.sl1Ids[id]) continue;
      try { if (n.remove) n.remove(); } catch (e) {}
      list.splice(i, 1);
    }
  }
  /* SL1 menu entries: hidden while in SL2 mode (buttons only, never our own) */
  var SL1_TEXT = ["Soul Society", "Hidden Leaf", "Hidden Sand", "Hidden Mist", "Hidden Cloud", "Hidden Stone", "Overworld", "Leaf Village", "Return to Village", "Village Travel", "World Terminated"];
  var swT = null;
  function sweepDom() {
    if (!active() || !ok("sweep")) return;
    try {
      var root = W.document && (W.document.getElementById("ui") || W.document.body); if (!root || !root.querySelectorAll) return;
      var els = root.querySelectorAll("button,.btn,[role=button]");
      for (var i = 0; i < els.length; i++) {
        var el = els[i]; if (el.closest && el.closest(".sl280")) continue;
        var t = el.textContent || ""; if (t.length > 80) continue;
        for (var j = 0; j < SL1_TEXT.length; j++) if (t.indexOf(SL1_TEXT[j]) >= 0) { if (el.style.display !== "none") { el.style.display = "none"; el.setAttribute("data-sl280", "hid"); } break; }
      }
    } catch (e) { fail("sweep", e); }
  }
  function armSweep() { if (swT || !W.setInterval) return; swT = W.setInterval(sweepDom, 2000); }

  /* ------------------------------------------------ minimap + world map */
  var MAPC = null;
  function mapCanvas() {
    if (MAPC || !W.document || !W.document.createElement) return MAPC;
    var c = W.document.createElement("canvas"); c.width = 400; c.height = 280;
    var x = c.getContext && c.getContext("2d"); if (!x) return null;
    var img = x.createImageData(400, 280), d = img.data;
    for (var j = 0; j < 280; j++) for (var i = 0; i < 400; i++) {
      var X = X0 + (i + 0.5) * 32, Z = Z0 + (j + 0.5) * 32, h = hRaw(X, Z), k = (j * 400 + i) * 4, r, g, b;
      if (h < SEA) { var t = sst(FLOOR, SEA, h); r = 30 + 20 * t; g = 70 + 40 * t; b = 120 + 40 * t; }
      else { var R = regionAt(X, Z), col = R ? R.col : 0xd8c9a0, sh = 0.75 + 0.25 * sst(0, 60, h); r = ((col >> 16) & 255) * sh; g = ((col >> 8) & 255) * sh; b = (col & 255) * sh; if (h < SEA + 1.5) { r = 216; g = 201; b = 160; } }
      d[k] = r; d[k + 1] = g; d[k + 2] = b; d[k + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    x.strokeStyle = "rgba(230,222,205,0.95)"; x.lineWidth = 1.5;
    layout().bridges.forEach(function (b) { if (b.land) return; x.beginPath(); x.moveTo((b.ax - X0) / 32, (b.az - Z0) / 32); x.lineTo((b.bx - X0) / 32, (b.bz - Z0) / 32); x.stroke(); });
    if (RD.ready) RD.E.forEach(function (E) {
      if (E.br === 3) return;
      x.strokeStyle = E.cls === 0 ? "rgba(240,228,198,0.95)" : "rgba(214,194,152,0.85)"; x.lineWidth = E.cls === 0 ? 1.6 : 0.9; x.beginPath();
      for (var i = 0; i < E.pts.length; i += 2) { var X = (E.pts[i] - X0) / 32, Y = (E.pts[i + 1] - Z0) / 32; if (i) x.lineTo(X, Y); else x.moveTo(X, Y); }
      x.stroke();
    });
    VILL.forEach(function (V) { x.fillStyle = "#ffd36b"; x.beginPath(); x.arc((V.x - X0) / 32, (V.z - Z0) / 32, 2.6, 0, 6.283); x.fill(); });
    POI.forEach(function (q) { x.fillStyle = q.kind === "dungeon" ? "#b07cff" : "#f5b82e"; x.fillRect((q.x - X0) / 32 - 1.5, (q.z - Z0) / 32 - 1.5, 3, 3); });
    MAPC = c; return c;
  }
  function mini(c, fx, fz, s) {
    if (!ok("map")) return false;
    try {
      var m = mapCanvas(); if (!m) return false;
      c.imageSmoothingEnabled = true; c.drawImage(m, fx(X0), fz(Z0), MAPW * s, MAPH * s);
      c.fillStyle = "#7fe8ff";
      var un = wgUnlocked(S.game && S.game.profile);
      for (var i = 0; i < WG.length; i++) { var w = WG[i], r = Math.max(2, 4 * s); c.globalAlpha = un.indexOf(w.id) >= 0 ? 1 : 0.45; c.fillRect(fx(w.x) - r, fz(w.z) - r, r * 2, r * 2); }
      c.globalAlpha = 1; return true;
    } catch (e) { fail("map", e); return false; }
  }
  function drawMap(box) {
    if (!ok("map") || !box || !W.document) return false;
    try {
      var D = W.document, wrap = D.createElement("div"); wrap.className = "sl280"; wrap.style.cssText = "display:flex;flex-direction:column;gap:8px;max-width:100%";
      var cv = D.createElement("canvas"); cv.width = 800; cv.height = 560; cv.setAttribute("aria-label", "SL2 world map"); cv.style.cssText = "width:100%;max-width:800px;height:auto;border-radius:10px;touch-action:none";
      var x = cv.getContext("2d"), m = mapCanvas(); if (m) x.drawImage(m, 0, 0, 800, 560);
      x.font = "bold 15px sans-serif"; x.textAlign = "center"; x.fillStyle = "#fff"; x.strokeStyle = "rgba(0,0,0,.6)"; x.lineWidth = 3;
      REG.forEach(function (r) { var lx = r.pin[0], ly = r.pin[1] - 18; x.strokeText(r.name, lx, ly); x.fillText(r.name, lx, ly); });
      x.font = "12px sans-serif"; VILL.forEach(function (V) { var lx = (V.x - X0) / 16, ly = (V.z - Z0) / 16 + 16; x.strokeText(V.name, lx, ly); x.fillText(V.name, lx, ly); }); x.font = "bold 15px sans-serif";
      var prof = S.game && S.game.profile, un = wgUnlocked(prof);
      WG.forEach(function (w) { var px = (w.x - X0) / 16, py = (w.z - Z0) / 16, on = un.indexOf(w.id) >= 0; x.fillStyle = on ? "#7fe8ff" : "rgba(127,232,255,.35)"; x.beginPath(); x.moveTo(px, py - 7); x.lineTo(px + 6, py); x.lineTo(px, py + 7); x.lineTo(px - 6, py); x.fill(); });
      var pl = S.game && S.game.player && S.game.player.pos; if (pl) { x.fillStyle = "#ff5a3a"; x.beginPath(); x.arc((pl.x - X0) / 16, (pl.z - Z0) / 16, 6, 0, 6.283); x.fill(); }
      wrap.appendChild(cv);
      var title = D.createElement("div"); title.textContent = "Waygates (" + un.length + " of " + WG.length + " unlocked). Visit a gate to unlock it."; title.style.cssText = "font-weight:700;opacity:.9"; wrap.appendChild(title);
      var list = D.createElement("div"); list.style.cssText = "display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px";
      WG.forEach(function (w) {
        var b = D.createElement("button"), on = un.indexOf(w.id) >= 0; b.type = "button"; b.className = "sl280wg"; b.textContent = (on ? "\u25c6 " : "\ud83d\udd12 ") + w.name; b.disabled = !on;
        b.style.cssText = "min-height:44px;padding:8px 10px;border-radius:10px;border:1px solid #7fe8ff55;background:" + (on ? "#123a52" : "#1b2430") + ";color:#e9fbff;font-size:15px;text-align:left";
        b.addEventListener("click", function () { if (travel(w.id)) { try { var mo = b.closest(".modal,.overlay,[role=dialog]"); var x2 = mo && mo.querySelector(".close,[aria-label=Close]"); if (x2) x2.click(); } catch (e) {} } });
        list.appendChild(b);
      });
      wrap.appendChild(list); box.appendChild(wrap); return true;
    } catch (e) { fail("map", e); return false; }
  }

  /* ------------------------------------------------ public */
  function off() {
    S.off = true;
    S.ov.forEach(function (q) { try { if (q[2]) q[0][q[1]] = q[3]; else delete q[0][q[1]]; } catch (e) {} }); S.ov = [];
    S.guarded.forEach(unguard); S.guarded = [];
    W.__SL280g = undefined; W.__SL280clamp = undefined; W.__SL280zone = undefined;
    if (swT && W.clearInterval) { W.clearInterval(swT); swT = null; }
    try { var hid = W.document && W.document.querySelectorAll && W.document.querySelectorAll("[data-sl280=hid]"); for (var i = 0; hid && i < hid.length; i++) { hid[i].style.display = ""; hid[i].removeAttribute("data-sl280"); } } catch (e) {}
  }
  W.__SL280build = buildHook; W.__SL280built = builtHook; W.__SL280spawn = spawnFor;
  var core = { VERSION: VERSION, U: U, X0: X0, Z0: Z0, MAPW: MAPW, MAPH: MAPH, SEA: function () { return SEA; }, REG: REG, AREAS: AREAS, PADS: PADS, WG: WG, LINKS: LINKS, RIVERS: RIVERS, VILL: VILL, VI: VI, POI: POI, RD: RD, QR: QR, roadQuery: roadQuery, edgeAt: edgeAt, planVillage: planVillage, planAll: planAll,
    hRaw0: hRaw0, hCore: hCore, riverDist: riverDist, natureBlocked: natureBlocked, villageAt: villageAt, NATURE: NATURE, tileInstances: tileInstances, NTX: NTX, NTZ: NTZ, bridgeYAt: bridgeYAt, onBridge: onBridge,
    TIERS: TIERS, hRaw: hRaw, hGrid: hGrid, ground: ground, zone: zone, regionAt: regionAt, layout: layout, World: World, tileInstances: tileInstances, clampPos: clampPos, BOUND: BOUND, guard: guard, spawnFor: spawnFor, respawnAt: respawnAt };
  W.SL280 = { VERSION: VERSION, on: active, owner: owner, core: core, off: off, travel: travel, unlocked: function () { return wgUnlocked(S.game && S.game.profile); },
    vills: function () { return VILL; },  /* m282: read-only list for the minimap names (sl2fix282.js) */
    wgs: function () { return WG; }, pois: function () { return POI; }, regs: function () { return REG; },  /* m283: read-only lists for the Shinobi Menu panels (sl2panels283.js) */
    stats: function () { var w = S.world; return { on: active(), built: S.built, tier: S.tier, errs: S.errs, lastErr: S.lastErr, world: w ? Object.assign({ draws: w.draws(), tris: w.tris() }, w.stats) : null, roads: RD.stats }; } };
})();
