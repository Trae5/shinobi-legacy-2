/* colossus_deckgfx.js (up51): how the decks look. Original designs, all built from boxes and two canvas textures.
   - furnish(g, r, lite): extra furniture per room kind, merged into the room's own mesh (so its lighting and damage tint
     apply). On a phone (lite) only the pieces you would bump into or read are built.
   - build(T, IN, Geo, opts): the moving machinery (flywheel, pistons, generator rotor, radar sweep), the cockpit hologram,
     the deck displays (one 512x512 canvas: radar, status, course, diagnostics), room signs (one atlas canvas, one mesh
     per deck) and the drill pad marker. Everything is parented per room so the culling can switch it off.
   - cull(IN, vis): only the rooms around you are drawn (shells, furniture, doors, lift shafts, platforms, machinery, signs).
   - animate(IN, t, dt, ctx): spins and pumps the machinery, colours the hologram by section damage, strobes lockdowns.
   - drawDisplays(IN, d): repaints the deck displays (twice a second, only when one is in view).
   up53 (art pass, visual only): the rooms are dressed by colossus_deckart.js (hull ribs, colour-coded pipe runs through the
   bulkheads, layered deck lighting, textured armour skins, glowing reactor conduits); furnish keeps only the functional
   props, decluttered and grounded; the flywheel and boiler pistons are real round machinery. */
import * as L from "./colossus_lay.js?v=up59";
import * as D from "./colossus_decks.js?v=up59";
import * as ART from "./colossus_deckart.js?v=up59";

const K = { metal: 0x4a515c, dark: 0x262a31, steel: 0x6b737d, brass: 0xb08a3a, glow: 0x2ee8c8, red: 0xff4a4a, amber: 0xffb44a, white: 0xeaf4ff,
  wood: 0x6a4a32, cloth: 0x37505e, green: 0x8fffb0, blue: 0x7fd4ff, pipe: 0x59606a, hazard: 0xe0b23a, black: 0x16181c };
const hex = s => parseInt(String(s).slice(1), 16);
const deckCol = room => { const d = D.ROOM_DECK[room]; return d && D.LEVEL[d] ? hex(D.LEVEL[d].col) : K.glow; };

/* ------------------------------------------------------------------ furniture (static, merged into the room mesh)
   up53: the art pass (colossus_deckart.js) dresses the room first (ribs, pipes, beams, accent lights, cladding); the props
   below are the functional pieces only (consoles, tanks, beds, tables, racks...), with cleaner shapes. Nothing floats:
   every prop stands on the floor or a solid, or is mounted on a wall or the ceiling. */
export const ART_VERSION = ART.ART_VERSION;
export function furnish(g, r, lite){
  const inf = D.INFO[r.id], n0 = g.p.length; if(!inf) return 0;
  try{ ART.dress(g, r, lite); ART.conduits(r, lite, g); }catch(e){ furnish.err = String(e && e.message || e); }
  const b = r.box, [x0, y0, z0, x1, y1, z1] = b, col = deckCol(r.id);
  const back = (u0, u1, v0, v1, c, d = 0.25) => g.box([u0, v0, z0 + 0.02, u1, v1, z0 + 0.02 + d], c);         // on the back wall
  const glow = (bx, c) => g.box(bx, c, { flat: true });
  const tube = (pts, rad, c, sides = 8, o = {}) => ART.sweep(g, ART.rounded(pts, rad * 2.5, lite ? 2 : 3), rad, c, lite ? Math.min(sides, 6) : sides, o);
  const pipe = (pts, kind) => ART.pipeRun(g, r, pts, kind, lite);
  const k = inf.kind;
  if(k === "corridor"){
    // door status lights: a small lamp over every door on the corridor side, in the deck colour
    for(const d of L.DOORS){ if(d.kind !== "door" || (d.a !== r.id && d.b !== r.id) || d.wall !== "z") continue;
      const cx = (d.box[0] + d.box[3]) / 2, back0 = d.box[2] < z0 && d.box[5] > z0, zz = back0 ? z0 : z1 - 0.06, dz = back0 ? 0.06 : -0.06;
      g.box([cx - 0.2, y0 + 2.44, Math.min(zz, zz + dz), cx + 0.2, y0 + 2.5, Math.max(zz, zz + dz)], K.dark); glow([cx - 0.14, y0 + 2.43, Math.min(zz, zz + dz) + 0.005, cx + 0.14, y0 + 2.44, Math.max(zz, zz + dz) - 0.005], col); }
  }
  else if(k === "cockpit"){
    // switch banks on both side walls, an overhead panel, window struts, a floor ring under the hologram
    for(const sx of [-1, 1]){ const x = sx < 0 ? x0 + 0.02 : x1 - 0.3; g.box([x, y0 + 0.9, -4.2, x + 0.28, y0 + 1.5, 1.2], K.dark); g.box([x, y0, -4.1, x + 0.22, y0 + 0.9, 1.1], 0x1e2227);
      for(let i = 0; i < 10; i++) glow([sx < 0 ? x + 0.28 : x - 0.01, y0 + 1.1 + (i % 2) * 0.18, -4.0 + i * 0.5, sx < 0 ? x + 0.29 : x, y0 + 1.18 + (i % 2) * 0.18, -3.8 + i * 0.5], [K.glow, K.amber, K.red, K.green][i % 4]); }
    g.box([-2.6, y1 - 0.35, -3.6, 2.6, y1 - 0.05, -0.6], K.dark); if(!lite) for(let i = 0; i < 12; i++) glow([-2.4 + (i % 6) * 0.8, y1 - 0.37, -3.3 + Math.floor(i / 6) * 1.6, -2.0 + (i % 6) * 0.8, y1 - 0.35, -3.0 + Math.floor(i / 6) * 1.6], i % 3 ? K.glow : K.amber);
    for(const xx of [-2.4, 2.4]) g.box([xx - 0.06, y1 - 0.05, -3.4, xx + 0.06, y1, -0.8], K.steel);   // the overhead panel's hangers
    for(const u of [-2.5, 0, 2.5]) g.box([u - 0.05, 62.7, z1 - 0.06, u + 0.05, 68.4, z1 + 0.02], K.dark);
    g.box([-5.0, 65.5, z1 - 0.06, 5.0, 65.6, z1 + 0.02], K.dark);
    glow([-0.9, 62.81, 1.2, 0.9, 62.83, 1.32], K.glow); glow([-0.9, 62.81, 2.2, 0.9, 62.83, 2.32], K.glow);
    if(!lite) for(let i = 0; i < 8; i++) glow([-1.0 + i * 0.26, 63.01, 5.0, -0.86 + i * 0.26, 63.03, 5.2], [K.glow, K.red, K.amber, K.green][i % 4]);
  }
  else if(k === "cmd"){ // the mission table's holo top, and the screen wall behind it
    glow([-7.9, 54.96, -13.7, -5.7, 54.98, -12.3], 0x0d3a33); for(let i = 0; i < 5; i++) glow([-7.8 + i * 0.5, 54.99, -13.5, -7.6 + i * 0.5, 55.0, -12.5], K.glow);
    back(-9.4, -4.2, 55.4, 57.6, K.dark, 0.12); glow([-9.2, 55.6, z0 + 0.15, -4.4, 57.4, z0 + 0.16], 0x0b2a26); back(-9.4, -4.2, 54, 55.4, 0x22262c, 0.3); glow([-9.3, 55.2, z0 + 0.33, -4.3, 55.26, z0 + 0.34], K.glow); }
  else if(k === "comms"){ back(-3.2, 0.2, 54, 55.1, K.dark, 0.7); for(let i = 0; i < 6; i++) glow([-3.0 + i * 0.55, 55.11, z0 + 0.2, -2.7 + i * 0.55, 55.13, z0 + 0.5], i % 2 ? K.glow : K.amber);
    back(-2.6, -0.4, 55.6, 57.2, 0x0b2a26, 0.1); }
  else if(k === "radar"){ glow([2.05, 54.91, -13.75, 3.55, 54.92, -12.25], 0x062a24); back(1.0, 4.6, 55.4, 57.4, K.dark, 0.12);
    if(!lite){ const ring = []; for(let i = 0; i <= 16; i++){ const a = i / 16 * Math.PI * 2; ring.push([2.8 + Math.cos(a) * 0.78, 54.93, -13.0 + Math.sin(a) * 0.78]); } ART.sweep(g, ring, 0.03, K.steel, 4); } }
  else if(k === "nav"){ glow([6.45, 54.96, -13.55, 8.55, 54.97, -12.45], 0x07261f); for(let i = 0; i < 6; i++) glow([6.5 + i * 0.36, 54.975, -13.5, 6.52 + i * 0.36, 54.98, -12.5], 0x1f8f7a);
    back(5.4, 9.6, 55.4, 57.4, K.dark, 0.12); }
  else if(k === "heavy"){ g.box([-9.5, 37.4, -16.1, -7.5, 38.4, -14.7], K.steel); back(-6.8, -3.8, 35, 37.6, K.dark, 0.4); for(let i = 0; i < 4; i++) glow([-6.6 + i * 0.75, 36.8, z0 + 0.42, -6.2 + i * 0.75, 37.2, z0 + 0.43], i % 2 ? K.amber : K.glow);
    for(let i = 0; i < 6; i++) glow([-9.9 + i * 0.4, 35, -9.95, -9.7 + i * 0.4, 35.02, -9.85], i % 2 ? K.black : K.hazard);
    if(!lite) for(const xx of [-9.75, -7.25]) tube([[xx, 37.4, -14.85], [xx, y1, -14.85]], 0.05, 0x2a2f36, 6); }   // hydraulic lines from the actuator to the ceiling
  else if(k === "aux"){ g.box([-2.8, 36.8, -16.1, -1.2, 37.0, -14.9], K.brass); back(-0.6, 1.2, 35, 37.8, K.dark, 0.35); glow([-0.4, 36.6, z0 + 0.37, 1.0, 37.4, z0 + 0.38], 0x2a5a20); }
  else if(k === "fuel"){ // two upright tanks either side of the purge valve, each fed up into the coolant main
    for(const [x, c] of [[1.8, K.amber], [3.5, K.blue]]){ const zc = z0 + 0.42; tube([[x, 35, zc], [x, 37.55, zc]], 0.34, K.steel, 10, { capB: true });
      for(const yy of [35.5, 37.2]) tube([[x, yy, zc], [x, yy + 0.08, zc]], 0.36, K.dark, 10, { capA: true, capB: true });
      glow([x - 0.06, 36.0, zc + 0.335, x + 0.06, 36.9, zc + 0.345], c); tube([[x, 37.55, zc], [x, y1 - 0.33, zc]], 0.055, ART.PIPE.coolant, 6); } }
  else if(k === "escape"){ // the pod hatch: a round rim and door plate round the hatch control, hazard band, beacon
    const cx = 7.4, cy = 36.4, ring = []; for(let i = 0; i <= 12; i++){ const a = i / 12 * Math.PI * 2; ring.push([cx + Math.cos(a) * 0.95, cy + Math.sin(a) * 0.95, z0 + 0.1]); }
    ART.sweep(g, ring, 0.07, 0x5a4a32, 6); g.box([cx - 0.75, cy - 0.75, z0 + 0.02, cx + 0.75, cy + 0.75, z0 + 0.05], 0x4c3a2a);
    for(let i = 0; i < 8; i++) glow([6.6 + i * 0.35, 37.6, z0 + 0.02, 6.78 + i * 0.35, 37.75, z0 + 0.04], i % 2 ? K.black : K.hazard); glow([cx - 0.15, 37.82, z0 + 0.02, cx + 0.15, 37.98, z0 + 0.1], K.red); }
  else if(k === "bath"){ for(let i = 0; i < 2; i++){ const x = -9.8 + i * 1.2; g.box([x, 38.6, z0 + 0.02, x + 0.06, 40.6, z0 + 1.6], K.steel); }
    g.box([-9.9, 39.4, -13.6, -9.4, 39.5, -12.0], K.white); g.box([-9.9, 38.6, -13.4, -9.5, 39.4, -12.2], 0x3a4048); g.box([-9.9, 39.9, -13.6, -9.85, 40.6, -12.0], 0x9fb8c8); }
  else if(k === "quarters"){ g.box([-7.25, 39.2, -16.1, -6.45, 39.35, -14.2], K.cloth); g.box([-7.25, 39.35, -16.1, -6.75, 39.5, -15.6], K.white);
    back(-5.6, -3.8, 38.6, 40.9, 0x3a4652, 0.5); for(let i = 0; i < 3; i++) g.box([-5.5 + i * 0.6, 39.6, z0 + 0.52, -5.0 + i * 0.6, 39.7, z0 + 0.53], K.steel); }
  else if(k === "sleep"){ for(const x of [-3.5, -1.0]){ g.box([x + 0.05, 39.2, -16.1, x + 0.85, 39.35, -14.2], K.cloth); g.box([x, 40.3, -16.2, x + 0.9, 40.45, -14.1], K.metal); g.box([x + 0.05, 40.45, -16.1, x + 0.85, 40.6, -14.2], K.cloth);
    g.box([x, 38.6, -14.2, x + 0.06, 40.45, -14.1], K.steel); g.box([x + 0.84, 38.6, -14.2, x + 0.9, 40.45, -14.1], K.steel); } }
  else if(k === "kitchen"){ g.box([0.1, 39.55, -16.2, 2.9, 39.62, -15.5], K.steel); glow([0.4, 39.63, -16.0, 0.9, 39.64, -15.7], 0xff5a2a); glow([1.2, 39.63, -16.0, 1.7, 39.64, -15.7], 0xff5a2a);
    back(0.2, 2.8, 40.3, 41.2, 0x3a4652, 0.35); if(!lite) tube([[1.5, 41.2, z0 + 0.2], [1.5, y1, z0 + 0.2]], 0.09, 0x3a4048, 6); }   // the hood's flue
  else if(k === "mess"){ g.box([3.8, 39.38, -13.6, 5.2, 39.44, -12.2], K.wood); for(const zz of [-14.2, -11.6]) g.box([3.9, 38.6, zz - 0.2, 5.1, 39.05, zz + 0.2], K.metal); }
  else if(k === "lounge"){ g.box([8.6, 39.1, -15.6, 9.7, 39.25, -12.4], K.cloth); g.box([9.5, 39.25, -15.6, 9.7, 39.9, -12.4], K.cloth); back(6.4, 8.4, 39.6, 41.0, 0x0b2a26, 0.1); }
  else if(k === "boiler"){ g.box([-9.3, 46.8, -15.3, -7.3, 47.2, -13.1], K.brass); for(let i = 0; i < 4; i++) g.box([-9.4, 43 + i * 0.9, -15.45, -7.2, 43.1 + i * 0.9, -12.95], K.brass);
    tube([[-8.3, 47.2, -14.2], [-8.3, 47.42, -14.2]], 0.16, 0x3a4048, 8, { capB: false }); tube([[-8.3, 47.38, -14.2], [-8.3, 47.44, -14.2]], 0.24, K.dark, 8, { capA: true, capB: true });   // stack + vent cap (steam puffs here)
    pipe([[-5.4, 46.6, z0], [-5.4, 46.6, -14.4]], "steam"); tube([[-5.4, 46.6, -14.42], [-5.4, 46.6, -14.3]], 0.12, K.dark, 8, { capA: true });           // relief line, open end
    pipe([[-7.2, 43.0, -14.0], [x1, 43.0, -14.0]], "steam");                                                                                               // steam out to the engine room
    for(let i = 0; i < 3; i++){ const x = -6.6 + i * 0.6; g.box([x, 44.8, z0 + 0.04, x + 0.4, 45.2, z0 + 0.14], K.dark); glow([x + 0.06, 44.86, z0 + 0.15, x + 0.34, 45.14, z0 + 0.16], i === 2 ? K.red : K.amber); } }
  else if(k === "engine"){ g.box([-3.1, 43.6, -14.5, -0.7, 43.8, -12.7], K.steel); back(-4.4, 0.6, 42, 44.0, K.dark, 0.3);
    for(let i = 0; i < 5; i++) glow([-4.2 + i * 0.9, 43.3, z0 + 0.32, -3.7 + i * 0.9, 43.6, z0 + 0.33], i % 2 ? K.glow : K.amber);
    pipe([[x0, 43.0, -14.0], [-3.2, 43.0, -14.0]], "steam");                                                                                               // steam in from the boiler room
    for(const xx of [-2.95, -0.85]) g.box([xx - 0.1, 43.8, -13.78, xx + 0.1, 44.62, -13.42], K.dark);                                                     // bearing pedestals on the block
    tube([[-3.05, 44.7, -13.6], [-0.75, 44.7, -13.6]], 0.08, K.steel, 8, { capA: true, capB: true }); }                                                   // the drive shaft
  else if(k === "power"){ for(let i = 0; i < 4; i++){ const x = 1.0 + i * 1.0; g.box([x, 42, z0 + 0.02, x + 0.8, 44.6, z0 + 0.62], K.dark); glow([x + 0.1, 43.6, z0 + 0.63, x + 0.7, 44.4, z0 + 0.64], 0x0d3040);
    for(let j = 0; j < 3; j++) glow([x + 0.12 + j * 0.22, 43.0, z0 + 0.63, x + 0.24 + j * 0.22, 43.2, z0 + 0.64], j === 0 ? K.green : K.amber); } }
  else if(k === "shop"){ g.box([7.6, 42.9, -13.4, 9.4, 43.0, -12.4], K.wood); back(5.4, 9.6, 43.2, 45.2, 0x3a3f48, 0.08);
    if(!lite) for(let i = 0; i < 7; i++) g.box([5.7 + i * 0.55, 43.6, z0 + 0.1, 5.85 + i * 0.55, 44.6 - (i % 3) * 0.2, z0 + 0.16], K.steel);
    g.box([x0 + 0.02, 47.2, -13.0, x1 - 0.02, 47.4, -12.8], K.hazard); g.box([7.2, 46.4, -13.2, 7.6, 47.2, -12.6], K.dark);
    if(!lite){ tube([[7.4, 46.4, -12.9], [7.4, 45.6, -12.9]], 0.012, 0x1e2226, 3); g.box([7.3, 45.45, -12.95, 7.5, 45.6, -12.85], K.steel); } }
  else if(k === "med"){ g.box([-9.45, 48.7, -13.95, -8.65, 48.85, -11.95], K.white); glow([-9.95, 49.6, -12.9, -9.9, 50.6, -11.9], 0x0b2a26);
    back(-7.6, -5.8, 48, 50.2, 0xd8dde2, 0.45); glow([-6.95, 49.4, z0 + 0.47, -6.45, 49.6, z0 + 0.48], K.red); glow([-6.8, 49.25, z0 + 0.47, -6.6, 49.75, z0 + 0.48], K.red); }
  else if(k === "armory"){ for(let i = 0; i < 6; i++){ const x = -5.1 + i * 0.55; g.box([x, 48.3, -15.64, x + 0.08, 49.8, -15.56], K.steel); g.box([x - 0.1, 49.5, -15.64, x + 0.18, 49.6, -15.56], K.dark); }
    glow([-5.3, 50.0, -16.15, -1.9, 50.05, -15.65], K.red); }
  else if(k === "train"){ back(-1.6, 3.4, 48.6, 51.6, 0x2a2e35, 0.08); for(let i = 0; i < 3; i++){ const x = -0.8 + i * 1.6; glow([x, 49.6, z0 + 0.1, x + 0.8, 50.4, z0 + 0.11], i === 1 ? K.red : K.amber); }
    for(const p of drillPadsLocal()) glow([p[0] - 0.4, 48.005, p[2] - 0.4, p[0] + 0.4, 48.02, p[2] + 0.4], 0x1a3a36); }
  else if(k === "equip"){ // open shelving on the store's front face: a dark back, three shelf lips, kit crates on them
    const zf = -15.4; g.box([3.75, 48.1, zf, 5.85, 50.1, zf + 0.012], 0x1a1d21, { flat: true });
    for(let i = 0; i < 3; i++){ const yy = 48.55 + i * 0.6; g.box([3.72, yy, zf, 5.88, yy + 0.05, zf + 0.1], K.metal); for(let j = 0; j < 4; j++) g.box([3.85 + j * 0.5, yy + 0.05, zf + 0.01, 4.25 + j * 0.5, yy + 0.33, zf + 0.06], (i + j) % 2 ? K.amber : K.green); } }
  else if(k === "repair"){ g.box([8.0, 49.0, -14.8, 9.6, 49.2, -12.8], K.hazard); g.box([8.6, 49.2, -14.2, 9.0, 51.6, -13.4], K.steel); back(6.4, 9.6, 50.4, 52.6, K.dark, 0.2); glow([6.6, 51.6, z0 + 0.21, 9.4, 51.8, z0 + 0.22], K.green);
    g.box([8.55, 51.6, -14.25, 9.05, y1, -13.35], K.dark); }   // the arm's column runs up into the ceiling
  else if(k === "cargo"){ for(const s of r.solids){ glow([s[0] + 0.05, s[4] - 0.25, s[5], s[3] - 0.05, s[4] - 0.15, s[5] + 0.01], K.hazard); }
    g.box([x0 + 0.02, y1 - 0.5, -0.2, x1 - 0.02, y1 - 0.3, 0.2], K.hazard); for(let i = 0; i < 6; i++) glow([x0 + 0.4 + i * 1.5, y0, z1 - 0.12, x0 + 1.0 + i * 1.5, y0 + 0.012, z1 - 0.02], i % 2 ? K.black : K.hazard); }
  return (g.p.length - n0) / 9;
}
function drillPadsLocal(){ const b = L.ROOM.dk_train.box, out = [];
  for(const [u, v] of [[0.18, 0.2], [0.5, 0.15], [0.82, 0.2], [0.2, 0.62], [0.55, 0.55], [0.84, 0.66]]) out.push([b[0] + (b[3] - b[0]) * u, b[1], b[2] + (b[5] - b[2]) * v]);
  return out; }

/* ------------------------------------------------------------------ moving parts, hologram, displays, signs */
export function build(T, IN, Geo, opts = {}){
  const lite = !!opts.lite, body = IN.body, mat = () => new T.MeshBasicMaterial({ vertexColors: true, color: 0xffffff });
  const dk = { anim: [], byRoom: {}, signs: {}, holo: null, disp: null, pad: null, steam: [], tris: 0 };
  const put = (room, obj, kind, extra) => { obj.userData.room = room; body.add(obj); const a = { obj, kind, room, ...extra }; dk.anim.push(a); (dk.byRoom[room] = dk.byRoom[room] || []).push(obj); return a; };
  const mesh = (fill) => { const g = new Geo(); fill(g); dk.tris += g.p.length / 9; return g.mesh(T, mat()); };
  // engine room flywheel: spokes + rim, spinning about x
  { const grp = new T.Group(); grp.position.set(-1.9, 44.7, -13.6);
    grp.add(mesh(g => { const ring = []; for(let i = 0; i <= 16; i++){ const a = i / 16 * Math.PI * 2; ring.push([0, Math.sin(a) * 0.8, Math.cos(a) * 0.8]); } ART.sweep(g, ring, 0.11, K.steel, lite ? 4 : 6);
      for(let i = 0; i < 4; i++){ const a = i / 4 * Math.PI; ART.sweep(g, [[0, -Math.sin(a) * 0.74, -Math.cos(a) * 0.74], [0, Math.sin(a) * 0.74, Math.cos(a) * 0.74]], 0.045, K.brass, 4); }
      ART.sweep(g, [[-0.16, 0, 0], [0.16, 0, 0]], 0.2, K.dark, 8, { capA: true, capB: true }); }));
    put("dk_engine", grp, "spinX", { k: 4 }); }
  // boiler pistons on the back wall (pump up and down)
  for(let i = 0; i < 2; i++){ const m = mesh(g => { ART.sweep(g, [[0, 0, 0], [0, 1.4, 0]], 0.09, K.steel, lite ? 5 : 8); ART.sweep(g, [[0, 1.4, 0], [0, 1.62, 0]], 0.2, K.dark, lite ? 6 : 8, { capA: true, capB: true }); });
    m.position.set(-6.2 + i * 0.9, 42.3, -15.85); put("dk_boiler", m, "pump", { base: 42.3, amp: 0.6, ph: i * Math.PI, k: 3.2 }); }
  // heavy machinery: a ram that presses down onto the actuator block
  { const m = mesh(g => { g.box([-0.25, 0, -0.25, 0.25, 0.9, 0.25], K.steel); g.box([-0.5, -0.12, -0.5, 0.5, 0, 0.5], K.dark); }); m.position.set(-8.5, 37.5, -15.4); put("dk_heavy", m, "pump", { base: 37.5, amp: 0.35, ph: 0, k: 1.4 }); }
  // auxiliary generator rotor (spins only when the generator runs)
  { const m = mesh(g => { g.box([-0.7, 0, -0.08, 0.7, 0.5, 0.08], K.brass); g.box([-0.08, 0, -0.7, 0.08, 0.5, 0.7], K.brass); g.box([-0.2, 0, -0.2, 0.2, 0.55, 0.2], K.dark); }); m.position.set(-2.0, 37.0, -15.5); put("dk_aux", m, "rotor", { k: 9 }); }
  // radar sweep over the scope table
  { const m = mesh(g => { g.box([0, 0, -0.025, 0.72, 0.012, 0.025], K.glow, { flat: true }); }); m.position.set(2.8, 54.93, -13.0); put("dk_radar", m, "spinY", { k: 2.2 }); }
  // the drill pad marker
  { const m = mesh(g => { g.box([-0.42, 0, -0.42, 0.42, 0.04, 0.42], K.amber, { flat: true }); g.box([-0.06, 0.04, -0.06, 0.06, 1.6, 0.06], K.amber, { flat: true }); }); m.visible = false; put("dk_train", m, "pad", {}); dk.pad = m; }
  // the cockpit hologram: the frame in miniature, one piece per section, coloured by its damage, slowly turning
  { const grp = new T.Group(); grp.position.set(0, 65.0, 2.25); const parts = {};
    const H = (sec, bx) => { const g = new Geo(); g.box(bx, 0xffffff, { flat: true }); dk.tris += g.p.length / 9;
      const m = g.mesh(T, new T.MeshBasicMaterial({ vertexColors: true, color: 0x2ee8c8, transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false })); grp.add(m); parts[sec] = m; };
    H("head", [-0.08, 0.62, -0.07, 0.08, 0.76, 0.07]); H("chest", [-0.2, 0.32, -0.12, 0.2, 0.62, 0.12]); H("reactor", [-0.08, 0.4, 0.12, 0.08, 0.54, 0.16]);
    H("larm", [0.2, 0.28, -0.07, 0.32, 0.6, 0.07]); H("rarm", [-0.32, 0.28, -0.07, -0.2, 0.6, 0.07]); H("lleg", [0.03, 0, -0.07, 0.17, 0.32, 0.07]); H("rleg", [-0.17, 0, -0.07, -0.03, 0.32, 0.07]);
    const base = mesh(g => { g.box([-0.45, -0.25, -0.45, 0.45, -0.2, 0.45], K.dark); g.box([-0.4, -0.2, -0.4, 0.4, -0.19, 0.4], K.glow, { flat: true }); }); grp.add(base);
    dk.holo = { grp, parts }; put("head", grp, "holo", {}); }
  // steam emitters (local points; colossus.js puffs smoke there when the heat is high)
  dk.steam = [{ room: "dk_boiler", p: [-8.3, 47.4, -14.2] }, { room: "dk_boiler", p: [-5.4, 46.6, -14.3] }, { room: "dk_engine", p: [-1.9, 46.2, -13.6] }, { room: "chestLo", p: [0, 58.8, 1.6] }];
  // deck displays: one canvas, four quadrants (0 radar, 1 status, 2 course/allies, 3 diagnostics)
  if(typeof document !== "undefined"){
    try{
      const cv = document.createElement("canvas"); cv.width = 512; cv.height = 512; const ctx = cv.getContext && cv.getContext("2d");
      if(ctx){ const tex = new T.CanvasTexture(cv), sm = new T.MeshBasicMaterial({ map: tex, color: 0xffffff }), screens = [];
        const scr = (room, q, w, h, x, y, z, ry, rx) => { const geo = new T.PlaneGeometry(w, h), uv = geo.attributes.uv, c = q % 2, rw = Math.floor(q / 2), u0 = c * 0.5, v1 = 1 - rw * 0.5, v0 = v1 - 0.5;
          for(let i = 0; i < uv.count; i++){ uv.setXY(i, uv.getX(i) ? u0 + 0.5 : u0, uv.getY(i) ? v1 : v0); } uv.needsUpdate = true;
          const m = new T.Mesh(geo, sm); m.position.set(x, y, z); m.rotation.y = ry || 0; if(rx) m.rotation.x = rx; m.userData.room = room; body.add(m); screens.push(m); (dk.byRoom[room] = dk.byRoom[room] || []).push(m); dk.tris += 2; };
        // cockpit: radar left of the pilot console, status right, course + diagnostics overhead
        scr("head", 0, 0.9, 0.9, -1.75, 63.55, 5.3, Math.PI, -0.3); scr("head", 1, 0.9, 0.9, 1.75, 63.55, 5.3, Math.PI, -0.3);
        scr("head", 2, 1.2, 0.6, -1.6, 68.6, 5.6, Math.PI, 0.35); scr("head", 3, 1.2, 0.6, 1.6, 68.6, 5.6, Math.PI, 0.35);
        // command center wall (status + course), radar room, navigation room, power control, reactor monitor
        scr("dk_cmd", 1, 2.2, 2.2, -8.0, 56.5, -16.0, 0); scr("dk_cmd", 2, 2.2, 2.2, -5.6, 56.5, -16.0, 0);
        scr("dk_radar", 0, 2.4, 2.4, 2.8, 56.4, -16.0, 0); scr("dk_nav", 2, 2.6, 2.6, 7.5, 56.4, -16.0, 0); scr("dk_nav", 3, 1.4, 1.4, 9.5, 56.0, -13.0, -Math.PI / 2);
        scr("dk_power", 1, 1.6, 1.6, 2.9, 45.6, -16.0, 0); scr("dk_comms", 2, 1.6, 1.6, -1.5, 56.4, -16.0, 0); scr("dk_lounge", 3, 1.8, 1.8, 7.4, 40.3, -16.05, 0);
        dk.disp = { cv, ctx, tex, screens };
      }
    }catch(e){ dk.disp = null; }
    // room signs: one atlas, merged per deck, over each door on the corridor side
    try{ buildSigns(T, dk, body, lite); }catch(e){ /* no canvas: no signs */ }
  }
  IN.dk = dk;
  // up53: the art pass: per room a textured skin (armoured panels, floors, hazard frames, stencils) and the glowing conduits
  try{ ART.build(T, IN, dk, lite); if(!lite) dk.pruned = ART.prune(IN); }catch(e){ dk.artErr = String(e && e.message || e); }
  return dk;
}
function buildSigns(T, dk, body){
  const cv = document.createElement("canvas"); cv.width = 1024; cv.height = 1024; const c = cv.getContext && cv.getContext("2d"); if(!c) return;
  const CW = 256, CH = 64, cells = []; let n = 0;
  const cell = (text, color) => { const i = n++, cx = (i % 4) * CW, cy = Math.floor(i / 4) * CH; c.fillStyle = "rgba(10,14,18,0.92)"; c.fillRect(cx, cy, CW, CH); c.strokeStyle = color; c.lineWidth = 3; c.strokeRect(cx + 2, cy + 2, CW - 4, CH - 4);
    c.fillStyle = color; c.font = "bold 26px system-ui,sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(text.length > 24 ? text.slice(0, 23) + "…" : text, cx + CW / 2, cy + CH / 2 + 1, CW - 14);   // up56: long names squeeze to fit
    return [cx / 1024, 1 - (cy + CH) / 1024, (cx + CW) / 1024, 1 - cy / 1024]; };
  const byDeck = {};
  const quad = (deck, uv, x0, y0, x1, y1, z, face) => { const a = byDeck[deck] = byDeck[deck] || { p: [], u: [] }; const [u0, v0, u1, v1] = uv;
    const P = face > 0 ? [[x0, y0], [x1, y0], [x1, y1], [x0, y0], [x1, y1], [x0, y1]] : [[x1, y0], [x0, y0], [x0, y1], [x1, y0], [x0, y1], [x1, y1]];
    const U = face > 0 ? [[u0, v0], [u1, v0], [u1, v1], [u0, v0], [u1, v1], [u0, v1]] : [[u0, v0], [u1, v0], [u1, v1], [u0, v0], [u1, v1], [u0, v1]];
    for(let i = 0; i < 6; i++){ a.p.push(P[i][0], P[i][1], z); a.u.push(U[i][0], U[i][1]); } };
  for(const d of L.DOORS){ if(d.kind !== "door" || !d.id.startsWith("dkd_") || d.wall !== "z") continue;
    const room = d.a.endsWith("C") ? d.b : d.a, cor = room === d.a ? d.b : d.a, R = L.ROOM[room], dc = D.ROOM_DECK[cor]; if(!R || !dc || !cor.endsWith("C")) continue;
    const back = d.box[2] < -9.8 && d.box[5] > -9.8, uv = cell(R.name.replace(/ Room$/, "").toUpperCase(), D.LEVEL[dc].col), cx = (d.box[0] + d.box[3]) / 2, y = d.box[1] + 2.75;
    if(back) quad(dc, uv, cx - 0.8, y, cx + 0.8, y + 0.4, -9.8 + 0.035, 1); else quad(dc, uv, cx - 0.8, y, cx + 0.8, y + 0.4, -6.8 - 0.035, -1); }
  // the deck's own name, on the corridor's outer wall, facing in
  for(const lv of D.LEVELS){ const uv = cell(lv.name.toUpperCase() + " · " + Math.round(lv.y), lv.col); for(const x of [-6, 6]) quad(lv.id, uv, x - 1.2, lv.y + 1.9, x + 1.2, lv.y + 2.5, -6.8 - 0.035, -1); }
  // up56: the way from the Main Cockpit to the Command Deck reads at a glance: the deck and arrows where you arrive
  { const cmd = D.LEVEL.cmd, col = cmd.col, y = cmd.y, deck = cell("COMMAND DECK · " + Math.round(y), col), left = cell("◄ COMMAND CENTER", col), right = cell("COMMS · RADAR · NAV ►", col);
    // reactor gallery side of the hall door (the spine lift and the service lifts land on this gallery)
    quad("room:chestUp", deck, -4.3, y + 2.62, -2.7, y + 3.02, -6.6 + 0.035, 1);
    quad("room:chestUp", cell("◄ COMMAND DECK · " + Math.round(y), col), 2.0, y + 1.9, 4.0, y + 2.4, -6.6 + 0.035, 1);
    // inside the Command Deck corridor, over the hall door: which way to each room
    quad(cmd.id, left, -6.1, y + 2.55, -4.6, y + 2.9, -6.8 - 0.035, -1); quad(cmd.id, right, -2.4, y + 2.55, -0.9, y + 2.9, -6.8 - 0.035, -1);
    // the Main Cockpit's neck access bay: on the lintel, and inside the bay looking back
    quad("room:head", cell("▼ COMMAND DECK · " + Math.round(y), col), 2.75, 65.4, 4.65, 65.85, -1.15 + 0.02, 1);
    quad("room:head", cell("▲ MAIN COCKPIT", col), 2.85, 65.4, 4.55, 65.85, -1.55 - 0.02, -1); }
  const tex = new T.CanvasTexture(cv), m = new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
  for(const deck in byDeck){ const a = byDeck[deck], geo = new T.BufferGeometry(); geo.setAttribute("position", new T.BufferAttribute(new Float32Array(a.p), 3)); geo.setAttribute("uv", new T.BufferAttribute(new Float32Array(a.u), 2));
    const me = new T.Mesh(geo, m); body.add(me); dk.tris += a.p.length / 9;
    if(deck.startsWith("room:")){ const room = deck.slice(5); me.userData.room = room; (dk.byRoom[room] = dk.byRoom[room] || []).push(me); continue; }   // up56: signs that belong to one room
    me.userData.deck = deck; dk.signs[deck] = me; }
}

/* ------------------------------------------------------------------ culling: only the rooms around you */
export function cull(IN, vis){
  if(!IN) return 0; let on = 0;
  for(const id in IN.roomMesh){ const v = vis.has(id); IN.roomMesh[id].visible = v; if(v) on++; }
  for(const id in IN.doors){ const d = L.DOOR[id]; let v;
    if(!d) v = true; else if(d.kind === "elev") v = vis.has(id.split(":")[2]); else v = vis.has(d.a) || vis.has(d.b) || (d.a === "chestUp" && vis.has("chestLo")) || (d.b === "chestUp" && vis.has("chestLo"));
    IN.doors[id].visible = v; }
  for(const id in IN.lifts){ const e = L.ELEV[id], v = !!e && e.stops.some(s => vis.has(s.room)); const o = IN.lifts[id]; if(o.mesh) o.mesh.visible = v; if(o.car) o.car.visible = v; }
  if(IN.plats) for(const id in IN.plats){ const P = L.PLAT[id]; IN.plats[id].deck.visible = !P || vis.has(P.a) || vis.has(P.b); }
  const dk = IN.dk; if(dk){ for(const room in dk.byRoom){ const v = vis.has(room); for(const o of dk.byRoom[room]) if(o !== dk.pad) o.visible = v; }
    for(const deck in dk.signs){ const lv = D.DECKS.find(d => d.id === deck); dk.signs[deck].visible = !!lv && lv.rooms.some(r => vis.has(r) && r.endsWith("C")); } }
  if(IN.core) IN.core.visible = vis.has("chestLo");
  if(IN.cage) IN.cage.visible = vis.has("chestLo");
  if(IN.catwalk) IN.catwalk.visible = vis.has("chestLo") || vis.has("chestUp");
  return on;
}

/* ------------------------------------------------------------------ animation */
export function animate(IN, t, dt, ctx = {}){
  const dk = IN && IN.dk; if(!dk) return;
  try{ ART.animate(IN, t, dt, ctx); }catch(e){ dk.artErr = String(e && e.message || e); }
  const on = !!ctx.on, heat = (ctx.heat || 0) / 100, h = ctx.h || {};
  for(const a of dk.anim){ const o = a.obj; if(!o.visible && a.kind !== "pad") continue;
    if(a.kind === "spinX") o.rotation.x += dt * (on ? a.k * (1 + heat) : 0.2);
    else if(a.kind === "spinY") o.rotation.y -= dt * (on ? a.k : 0.4);
    else if(a.kind === "rotor") o.rotation.y += dt * (ctx.aux || on ? a.k : 0);
    else if(a.kind === "pump") o.position.y = a.base + (on ? (0.5 + 0.5 * Math.sin(t * a.k + a.ph)) * a.amp : 0);
    else if(a.kind === "holo"){ o.rotation.y += dt * 0.5; const show = ctx.boot == null ? on : ctx.boot > 0.35; o.visible = o.visible && (show || Math.sin(t * 20) > 0.6);
      for(const s in dk.holo.parts){ const v = h[s] == null ? 1 : h[s], m = dk.holo.parts[s].material; if(v <= 0) m.color.setRGB(0.6 + 0.4 * Math.sin(t * 8), 0.05, 0.05); else if(v < 0.5) m.color.setRGB(1, 0.75 * v + 0.3, 0.15); else m.color.setRGB(0.18, 0.9, 0.78); m.opacity = 0.35 + 0.25 * (0.5 + 0.5 * Math.sin(t * 3)); } }
    else if(a.kind === "pad"){ const D2 = ctx.drill; o.visible = !!D2 && !!ctx.padVisible; if(D2){ const p = D2.pads[D2.cur]; o.position.set(p[0], p[1], p[2]); o.scale.y = 0.8 + 0.2 * Math.sin(t * 10); } } }
}

/* ------------------------------------------------------------------ the deck displays */
export function displaysInView(IN){ const d = IN && IN.dk && IN.dk.disp; return !!d && d.screens.some(m => m.visible); }
export function drawDisplays(IN, V){
  const d = IN && IN.dk && IN.dk.disp; if(!d) return false; const c = d.ctx;
  c.fillStyle = "#04110f"; c.fillRect(0, 0, 512, 512);
  // 0: radar
  c.save(); c.translate(128, 128); c.strokeStyle = "#2ee8c8"; c.lineWidth = 2; for(const r of [110, 70, 30]){ c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.stroke(); }
  const sw = (V.t || 0) * 2.2; c.strokeStyle = "rgba(46,232,200,0.6)"; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.sin(sw) * 110, -Math.cos(sw) * 110); c.stroke();
  for(const f of V.foes || []){ c.fillStyle = f.boss ? "#ff3aff" : "#ff5a5a"; c.fillRect(f.u - 3, f.v - 3, 6, 6); }
  for(const a of V.allies || []){ c.fillStyle = "#8fffb0"; c.fillRect(a.u - 3, a.v - 3, 6, 6); }
  if(V.wp){ c.strokeStyle = "#ffd36a"; c.strokeRect(V.wp.u - 5, V.wp.v - 5, 10, 10); }
  c.fillStyle = "#2ee8c8"; c.beginPath(); c.moveTo(0, -8); c.lineTo(6, 6); c.lineTo(-6, 6); c.fill(); c.restore();
  c.fillStyle = "#2ee8c8"; c.font = "bold 14px monospace"; c.fillText("RADAR " + (V.scan ? "· SCAN " + V.scan : ""), 8, 18);
  // 1: status
  c.font = "bold 16px monospace"; c.fillStyle = "#2ee8c8"; c.fillText("TETSUGAMI · " + (V.stance || "").toUpperCase(), 266, 24);
  let y = 50; for(const [k, v] of [["ARMOR", V.armor], ["POWER", V.energy], ["HEAT", V.heat]]){ c.fillStyle = "#123"; c.fillRect(266, y - 12, 230, 14); c.fillStyle = k === "HEAT" ? (v > 0.7 ? "#ff5a3a" : "#ffb44a") : v < 0.25 ? "#ff3a3a" : "#2ee8c8"; c.fillRect(266, y - 12, 230 * Math.max(0, Math.min(1, v || 0)), 14); c.fillStyle = "#cfe"; c.fillText(k + " " + Math.round((v || 0) * 100) + "%", 270, y); y += 26; }
  c.fillStyle = "#cfe"; c.font = "13px monospace"; c.fillText("REACTOR " + (V.on ? "ONLINE" : "OFFLINE") + " · " + (V.power || "").toUpperCase(), 266, y + 4); c.fillText("WEAPONS " + (V.weapons || "ready"), 266, y + 24);
  c.fillText("SYSTEMS " + (V.systems || "nominal"), 266, y + 44); if(V.lock) { c.fillStyle = "#ff3a3a"; c.fillText("LOCKDOWN · " + V.lock, 266, y + 64); }
  // 2: course / allies
  c.fillStyle = "#2ee8c8"; c.font = "bold 16px monospace"; c.fillText("COURSE", 10, 282); c.font = "13px monospace"; c.fillStyle = "#cfe";
  c.fillText(V.wpText || "no waypoint", 10, 306); c.fillText(V.auto ? "AUTOPILOT ENGAGED" : "manual", 10, 326); c.fillText("ENEMIES " + (V.foes ? V.foes.length : 0) + " · ALLIES " + (V.allies ? V.allies.length : 0), 10, 346);
  c.fillText("HEADING " + Math.round(((V.yaw || 0) * 180 / Math.PI % 360 + 360) % 360) + "°", 10, 366);
  // 3: diagnostics
  c.fillStyle = "#2ee8c8"; c.font = "bold 16px monospace"; c.fillText("DAMAGE DIAGNOSTICS", 266, 282); c.font = "13px monospace"; y = 306;
  for(const [n, v] of V.secs || []){ c.fillStyle = v <= 0 ? "#ff3a3a" : v < 0.5 ? "#ffd36a" : "#2ee8c8"; c.fillText((n + "          ").slice(0, 10) + " " + String(Math.round(v * 100)).padStart(3) + "%", 266, y); y += 20; }
  c.strokeStyle = "#0e3a33"; c.beginPath(); c.moveTo(256, 0); c.lineTo(256, 512); c.moveTo(0, 256); c.lineTo(512, 256); c.stroke();
  d.tex.needsUpdate = true; return true;
}
