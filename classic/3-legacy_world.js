/* up106 - the 3D side of the Shinobi Legacy System.
   The Hall of Legends (a procedural building with display boards and statues), world event spawns, beacons, map pins,
   key points, commanders, legendary beasts (custom telegraphed AI), merchants, rare NPCs, ruins, and nemesis
   encounters. Everything reads the server's world view (legacy.js S.world) and reports back through legacy.js.
   Pure placement helpers (hallLocal/hallWorld/beastMoves/nemLook) are exported for the tests. */
import * as D from "./legacy_data.js";
import * as C from "./legacy_core.js";
import * as LM from "./legacy_models.js";

const W = typeof window !== "undefined" ? window : globalThis;
const hyp = Math.hypot, TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
let K = null;   /* the kernel handed over by legacy.js */
export const S = { scene: null, hall: null, hallBoards: [], hallStatues: [], hallRev: -1, hallAt: 0, hallCols: [], hallDeck: null, ev: {}, beacons: {}, nem: null, nemCheckAt: 0, danger: null, crimes: 0, localTag: null, localKey: "", tele: [], fx: [], t: 0, hidden: false, err: 0, made: { factionAsked: false } };
const H = D.HALL;

export function boot(k) { K = k; wrapPins(); }
const T3 = () => { const c = K && K.ctx(); return (c && c.T3) || null; };
const cx = () => (K && K.ctx()) || null;
function groundY(x, z) { try { if (W.__SL2groundFn) return W.__SL2groundFn(x, z); const c = cx(); return c && c.groundAt ? c.groundAt(x, z) : 0; } catch (e) { return 0; } }
function mat(T, color, o) { o = o || {}; try { const c = cx(); if (c && c.toon && !o.basic) { const m = c.toon(color); if (m) { if (o.emissive != null && m.emissive) m.emissive.setHex(o.emissive); return m; } } } catch (e) {} return o.basic ? new T.MeshBasicMaterial({ color, transparent: !!o.op, opacity: o.op == null ? 1 : o.op, depthWrite: o.op == null, side: o.side }) : new T.MeshToonMaterial({ color }); }
function box(T, w, h, d, color, o) { return new T.Mesh(new T.BoxGeometry(w, h, d), mat(T, color, o)); }
function cyl(T, rt, rb, h, color, seg, o) { return new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg || 12), mat(T, color, o)); }
const q = () => { try { const g = K && K.game && K.game(); return g && g.quality === "low" ? "low" : "high"; } catch (e) { return "high"; } };
const mo = () => ({ q: q(), toon: (c) => { const x = cx(); return x && x.toon ? x.toon(c) : null; } });
function label(text, color, size) { try { const c = cx(); return c && c.textSprite ? c.textSprite(text, { color: color || "#ffe7a8", size: size || 30, bg: "rgba(12,14,26,0.72)" }) : null; } catch (e) { return null; } }

/* ------------------------------------------------------------------ Hall placement (pure) */
export function hallWorld(lx, lz) { const c = Math.cos(H.yaw), s = Math.sin(H.yaw); return [H.x + lx * c + lz * s, H.z - lx * s + lz * c]; }
export function hallLocal(x, z) { const dx = x - H.x, dz = z - H.z, c = Math.cos(H.yaw), s = Math.sin(H.yaw); return [dx * c - dz * s, dx * s + dz * c]; }
export function inHall(x, z, pad) { const [lx, lz] = hallLocal(x, z); return Math.abs(lx) <= H.hw + (pad || 0) && Math.abs(lz) <= H.hd + (pad || 0); }
/* the hall's layout in local space: +z is the front (the door). Boards on the walls, statues in two rows. */
export const HALL_LAYOUT = (() => {
  const boards = D.HALL_CATS.map((c, i) => { const side = i < 3 ? -1 : 1, k = i % 3; return { id: c.id, name: c.name, lx: side * (H.hw - 1.2), lz: -H.hd + 7 + k * 11, yaw: side * -Math.PI / 2 }; });
  boards.push({ id: "history", name: "Seasons of Legend", lx: 0, lz: -H.hd + 1.2, yaw: 0 });
  boards.push({ id: "firsts", name: "First Hunters", lx: -9, lz: -H.hd + 1.2, yaw: 0 });
  boards.push({ id: "rules", name: "The Statue Oath", lx: 9, lz: -H.hd + 1.2, yaw: 0 });
  const statues = []; for (let i = 0; i < H.statues; i++) { const row = i < 4 ? 0 : 1, k = i % 4; statues.push({ i, lx: -9 + k * 6, lz: row ? 2 : -8 }); }
  return { boards, statues, keeper: { lx: 5, lz: H.hd - 5 }, door: { lx: 0, lz: H.hd, w: 8 } };
})();
/* wall boxes (local), the door gap in the front wall */
export function hallWalls() {
  const t = 1, hw = H.hw, hd = H.hd, g = HALL_LAYOUT.door.w / 2;
  return [{ lx: 0, lz: -hd, hw, hd: t }, { lx: -hw, lz: 0, hw: t, hd }, { lx: hw, lz: 0, hw: t, hd }, { lx: -(hw + g) / 2, lz: hd, hw: (hw - g) / 2, hd: t }, { lx: (hw + g) / 2, lz: hd, hw: (hw - g) / 2, hd: t }];
}

/* ------------------------------------------------------------------ the Hall building */
function buildHall(T, scene) {
  try { const g = new T.Group(); const y0 = groundY(H.x, H.z) + 0.05; g.position.set(H.x, y0, H.z); g.rotation.y = H.yaw; g.name = "lgHall";
    let tx = null; try { tx = plaqueTex(T, "HALL OF LEGENDS", "where the world remembers"); } catch (e) {}
    LM.hall(T, g, { ...mo(), hw: H.hw, hd: H.hd, layout: HALL_LAYOUT, walls: hallWalls(), plaque: tx }); scene.add(g); return g;
  } catch (e) { if (!S.err++) console.warn("legacy hall art", e); }
  return buildHallPlain(T, scene);
}
function buildHallPlain(T, scene) {
  const g = new T.Group(); const y0 = groundY(H.x, H.z) + 0.05; g.position.set(H.x, y0, H.z); g.rotation.y = H.yaw; g.name = "lgHall";
  const STONE = 0x6f6a66, STONE2 = 0x8c867f, DARK = 0x1c2233, NAVY = 0x18203a, GOLD = 0xd7a948, LACQ = 0x7d1f22, WOOD = 0x4a3324, TILE = 0x243150;
  const add = (m, x, y, z, ry) => { m.position.set(x, y, z); if (ry) m.rotation.y = ry; g.add(m); return m; };
  /* platform + steps */
  add(box(T, H.hw * 2 + 6, 1.2, H.hd * 2 + 6, STONE), 0, 0.6, 0);
  for (let i = 0; i < 3; i++) add(box(T, 12 - i * 1.4, 0.4, 1.4, STONE2), 0, 0.2 + i * 0.4, H.hd + 6.2 - i * 1.3);
  add(box(T, H.hw * 2, 0.2, H.hd * 2, 0x3a3f52), 0, 1.3, 0);   /* inner floor (dark slate) */
  add(box(T, 6, 0.06, H.hd * 2 - 4, 0x6b1c24), 0, 1.42, 0);    /* the long red carpet */
  /* walls */
  for (const w of hallWalls()) add(box(T, w.hw * 2, 9, w.hd * 2, w.lz === -H.hd ? NAVY : DARK), w.lx, 5.8, w.lz);
  /* gold trim lines along the top of the walls */
  add(box(T, H.hw * 2 + 0.4, 0.35, 0.3, GOLD), 0, 9.9, H.hd + 1.05); add(box(T, H.hw * 2 + 0.4, 0.35, 0.3, GOLD), 0, 9.9, -H.hd - 1.05);
  /* the front colonnade */
  for (let i = -3; i <= 3; i++) { if (i === 0) continue; const p = add(cyl(T, 0.7, 0.8, 9.4, LACQ, 14), i * 3.6, 5.9, H.hd + 3); add(box(T, 1.8, 0.5, 1.8, GOLD), i * 3.6, 10.7, H.hd + 3); void p; }
  add(box(T, H.hw * 2 + 6, 0.9, 5, WOOD), 0, 11.3, H.hd + 2.4);   /* porch beam */
  /* two-tier roof: hipped (4-sided cones), gold ridge finials */
  const roof = (w, d, h, y, col) => { const m = new T.Mesh(new T.ConeGeometry(1, 1, 4), mat(T, col)); m.rotation.y = Math.PI / 4; m.scale.set(w * 0.75, h, d * 0.75); m.position.set(0, y, 0); g.add(m); return m; };
  roof(H.hw * 2 + 10, H.hd * 2 + 12, 6, 14.3, TILE); add(box(T, H.hw * 1.1, 3.2, H.hd * 1.1, DARK), 0, 16.3, 0); roof(H.hw * 1.4, H.hd * 1.5, 5, 20.3, TILE);
  for (const sx of [-1, 1]) add(new T.Mesh(new T.OctahedronGeometry(0.9), mat(T, GOLD, { emissive: 0x3a2a08 })), sx * 2.2, 23.2, 0);
  add(cyl(T, 0.08, 0.3, 3.4, GOLD, 8), 0, 24.4, 0);
  /* the name plaque above the door */
  try { const tx = plaqueTex(T, "HALL OF LEGENDS", "where the world remembers"); const pl = new T.Mesh(new T.PlaneGeometry(14, 3.2), new T.MeshBasicMaterial({ map: tx })); add(pl, 0, 8.6, H.hd + 1.12); } catch (e) {}
  /* lanterns */
  for (const [x, z] of [[-7, H.hd + 6], [7, H.hd + 6], [-H.hw + 3, -H.hd + 3], [H.hw - 3, -H.hd + 3], [-H.hw + 3, H.hd - 3], [H.hw - 3, H.hd - 3]]) {
    add(cyl(T, 0.12, 0.12, 2.4, WOOD, 6), x, 2.6, z); add(new T.Mesh(new T.SphereGeometry(0.55, 10, 8), mat(T, 0xffc46a, { basic: true })), x, 4.1, z);
  }
  /* statue plinths */
  for (const s of HALL_LAYOUT.statues) { add(box(T, 3.2, 1.2, 3.2, STONE2), s.lx, 1.9, s.lz); add(box(T, 3.4, 0.2, 3.4, GOLD), s.lx, 2.6, s.lz); }
  /* the records keeper's desk */
  add(box(T, 3.4, 1.3, 1.4, WOOD), HALL_LAYOUT.keeper.lx, 2.05, HALL_LAYOUT.keeper.lz - 1.4);
  scene.add(g);
  return g;
}
function plaqueTex(T, title, sub) {
  const cv = W.document.createElement("canvas"); cv.width = 1024; cv.height = 232; const a = cv.getContext("2d");
  const gr = a.createLinearGradient(0, 0, 0, 232); gr.addColorStop(0, "#1b2442"); gr.addColorStop(1, "#0d1222"); a.fillStyle = gr; a.fillRect(0, 0, 1024, 232);
  a.strokeStyle = "#d7a948"; a.lineWidth = 8; a.strokeRect(10, 10, 1004, 212); a.lineWidth = 2; a.strokeRect(24, 24, 976, 184);
  a.fillStyle = "#f3d58a"; a.font = "bold 92px Georgia, serif"; a.textAlign = "center"; a.textBaseline = "middle"; a.fillText(title, 512, 100);
  a.fillStyle = "#9fb6e8"; a.font = "italic 38px Georgia, serif"; a.fillText(sub, 512, 172);
  const t = new T.CanvasTexture(cv); return t;
}
/* a display board: canvas texture redrawn from the Hall data */
export function boardLines(id, hall) {
  hall = hall || {}; const B = hall.boards || {};
  if (id === "history") return (hall.hist || []).slice(0, 7).map((h) => "Season " + h.n + ": " + ((h.champs && h.champs.season && h.champs.season.n) || (h.champs && h.champs.combat && h.champs.combat.n) || "none"));
  if (id === "firsts") return Object.entries(hall.firsts || {}).slice(0, 7).map(([b, f]) => (D.BEASTS[b] ? D.BEASTS[b].name.split(",")[0] : b) + ": " + (Array.isArray(f.n) ? f.n.slice(0, 3).join(", ") : f.n || ""));
  if (id === "rules") { const R = D.STATUE_RULES; return ["A statue needs all of:", R.minLegacy.toLocaleString("en-US") + " Legacy points", R.legendaryTitles + " legendary or mythic titles", "Legendary standing (" + R.rep + "+) somewhere", "a world-class deed: a beast, a", "Legendary Nemesis, or a last stand", "no sanctions; " + R.minDaysPlayed + "+ days of history"]; }
  const L = B[id] || []; return L.slice(0, 7).map((e, i) => (i + 1) + ". " + (e.n || e.name || "?") + (e.t ? " \u00ab" + e.t + "\u00bb" : "") + "  " + Math.round(e.v || e.score || 0).toLocaleString("en-US"));
}
function boardTex(T, title, lines, sub) {
  const cv = W.document.createElement("canvas"); cv.width = 512; cv.height = 640; const a = cv.getContext("2d");
  a.fillStyle = "#101629"; a.fillRect(0, 0, 512, 640); a.strokeStyle = "#c9a04a"; a.lineWidth = 6; a.strokeRect(8, 8, 496, 624);
  a.fillStyle = "#f3d58a"; a.font = "bold 40px Georgia, serif"; a.textAlign = "center"; a.fillText(title, 256, 70);
  a.fillStyle = "#7f95c8"; a.font = "22px system-ui, sans-serif"; a.fillText(sub || "", 256, 106);
  a.textAlign = "left"; a.font = "26px system-ui, sans-serif";
  const L = lines && lines.length ? lines : ["No legends yet.", "Will you be the first?"];
  L.slice(0, 8).forEach((l, i) => { a.fillStyle = i === 0 && lines && lines.length ? "#ffe7a8" : "#d6def0"; a.fillText(String(l).slice(0, 34), 30, 170 + i * 56); });
  return new T.CanvasTexture(cv);
}
function drawBoards(T) {
  const hall = K.S.hall || {}; const rev = hall.rev || 0; if (rev === S.hallRev && S.hallBoards.length) return; S.hallRev = rev;
  for (const b of S.hallBoards) { try { b.parent && b.parent.remove(b); } catch (e) {} } S.hallBoards = [];
  for (const B of HALL_LAYOUT.boards) {
    try {
      const cat = D.HALL_CATS.find((c) => c.id === B.id); const sub = cat ? (cat.dep && !(K.facts().__has || {})[cat.dep] ? "coming with Weapon Mastery" : cat.desc) : B.id === "history" ? "past season champions" : B.id === "firsts" ? "first to fell each beast" : "strict requirements";
      const m = new T.Mesh(new T.PlaneGeometry(5.2, 6.5), new T.MeshBasicMaterial({ map: boardTex(T, B.name, boardLines(B.id, hall), sub) }));
      m.position.set(B.lx + (B.yaw ? -Math.sign(B.lx) * -0.1 : 0), 5.4, B.lz + (B.yaw ? 0 : 1.15)); m.rotation.y = B.yaw; m.userData.lgBoard = B.id; S.hall.add(m); S.hallBoards.push(m);
    } catch (e) {}
  }
  drawStatues(T, hall.statues || []);
}
/* statues: the player's saved appearance through the game's own character builder, turned to stone or bronze */
export function statueMaterialColor(rarity) { return rarity === "mythic" ? 0xc9b6ff : rarity === "legendary" ? 0xc79a52 : 0xbdb6aa; }
function drawStatues(T, list) {
  for (const s of S.hallStatues) { try { s.parent && s.parent.remove(s); } catch (e) {} } S.hallStatues = [];
  const c = cx(); if (!c || !c.buildCharacter) return;
  list.slice(0, H.statues).forEach((st, i) => {
    const P = HALL_LAYOUT.statues[i]; let m = null;
    try { m = c.buildCharacter({ ...(st.ap || {}) }, { outline: false, npc: true, scale: 1.35 }); } catch (e) { m = null; }
    if (!m || !m.root) return;
    try { LM.gear(T, m, { kind: "statue", c1: 0x888888, c2: 0xcccccc, weapon: "katana", horns: false }, mo()); } catch (e) {}
    const col = statueMaterialColor(st.r); const stone = mat(T, col);
    try { m.root.traverse((o) => { if (o.isMesh || o.material) { o.material = stone; o.castShadow = false; } }); } catch (e) {}
    m.root.position.set(P.lx, 2.7, P.lz); m.root.rotation.y = 0; m.root.userData.lgStatue = st.pid; S.hall.add(m.root); S.hallStatues.push(m.root);
    const tag = label((st.n || "?") + (st.t ? "  \u00ab" + st.t + "\u00bb" : ""), "#ffe7a8", 26); if (tag) { tag.position.set(P.lx, 6.4, P.lz); S.hall.add(tag); S.hallStatues.push(tag); }
  });
}
function hallColliders(T) {
  const c = cx(), TER = c && c.TER; if (!TER) return;
  const y0 = groundY(H.x, H.z) + 1.4;
  try { if (TER.addDeck) S.hallDeck = TER.addDeck(H.x, H.z, H.hw + 3, H.hd + 3, H.yaw, y0, y0, 0); } catch (e) {}
  try { if (TER.removeTreesWhere) TER.removeTreesWhere((x, z) => inHall(x, z, 9)); } catch (e) {}
  try { if (TER.addWorldCollider) for (const w of hallWalls()) { const [x, z] = hallWorld(w.lx, w.lz); const o = TER.addWorldCollider({ x, z, hw: w.hw, hd: w.hd, yaw: H.yaw }); if (o) S.hallCols.push(o); } } catch (e) {}
  try { if (TER.addWorldCollider) for (const s of HALL_LAYOUT.statues) { const [x, z] = hallWorld(s.lx, s.lz); const o = TER.addWorldCollider({ x, z, r: 1.7 }); if (o) S.hallCols.push(o); } } catch (e) {}
  void T;
}
const W176 = typeof window !== "undefined" ? window : globalThis;
function ensureHall(g) {
  const T = T3(); if (!T || !g || !g.scene) return;
  const ow = !!(g.ow && g.ow.on); if (!ow) { if (S.hall) S.hall.visible = false; return; }
  const r176 = !(W176.__slSafe176 && W176.__slSafe176.off);
  if (r176 && S.hall === null && S.scene === g.scene && Date.now() < (S.retry176 || 0)) return;
  if (S.scene !== g.scene || !S.hall) { if (r176) S.retry176 = Date.now() + 15000; S.scene = g.scene; S.hall = null; S.hallBoards = []; S.hallStatues = []; S.hallRev = -1; try { S.hall = buildHall(T, g.scene); hallColliders(T); } catch (e) { if (!S.err++) console.warn("legacy hall", e); } }
  if (!S.hall) return; S.hall.visible = true;
  const pl = g.player; if (!pl) return; const d = hyp(pl.pos.x - H.x, pl.pos.z - H.z);
  if (d < 160 && Date.now() - S.hallAt > 60000) { S.hallAt = Date.now(); hallFetch(); }
  if (d < 220) drawBoards(T);
  if (inHall(pl.pos.x, pl.pos.z, 0)) { const p = K.profile(); if (p && p.lg && !p.lg.st.hallVisit) { p.lg.st.hallVisit = 1; K.toast("\ud83c\udfdb You enter the Hall of Legends. The world remembers its heroes here.", "info"); } }
}
function hallFetch() { try { hallDataRef(); } catch (e) {} }
let hallDataRef = () => {}; export function setHallFetcher(fn) { hallDataRef = fn; }

/* ------------------------------------------------------------------ map pins (the game's __SL2pins hook) */
export function myPins() {
  if (!K || K.blocked() === "bleach") return [];
  const out = [{ id: "lg_hall", name: "Hall of Legends", icon: "\ud83c\udfdb", cat: "landmark", at: [H.x, H.z], r: 8, sub: "Leaderboards, statues and past season champions" }];
  const w = K.S.world; if (w) for (const e of w.live || []) {
    const T = D.EVENT_TYPES[e.type]; if (!T || e.res) continue; const left = Math.max(0, Math.round((e.stEnd - Date.now()) / 60000));
    out.push({ id: "lg_ev_" + e.id, name: (T.tier === "major" ? "\u26a0 " : "") + T.name, icon: T.tier === "major" ? "\u2620" : "\u2605", cat: "boss", at: [e.at[0], e.at[1]], r: e.r || 40, sub: (e.stageName || "") + " \u00b7 " + (e.region || "") + " \u00b7 " + left + " min left" });
  }
  const p = K.profile(); if (p && p.lg) for (const n of p.lg.nem || []) {
    if (n.state !== "active" || !n.loc || !n.loc.at) continue;
    out.push({ id: "lg_nem_" + n.id, name: n.loc.kind === "lair" ? n.name + "'s lair" : "Search area: " + n.name, icon: n.loc.kind === "lair" ? "\u2694" : "?", cat: "quest", at: n.loc.at.slice(), r: n.loc.r || 20, sub: n.loc.kind === "lair" ? "Revenge mission available" : "Somewhere within ~" + n.loc.r + " m (" + n.clues + "/" + n.cluesNeed + " clues)" });
  }
  return out;
}
function wrapPins() {
  const f = W.__SL2pins; if (f && f.__lg) return;
  const w = function (p) { let a = []; try { a = f ? f.apply(this, arguments) || [] : []; } catch (e) {} try { a = a.concat(myPins(p)); } catch (e) {} return a; };
  if (f) for (const k of Object.keys(f)) if (k.startsWith("__")) w[k] = f[k];
  w.__lg = 1; W.__SL2pins = w;
}

/* ------------------------------------------------------------------ world events, locally */
export function worldChanged(w) { for (const e of (w && w.live) || []) evUpdate(e); for (const id of Object.keys(S.ev)) if (!((w && w.live) || []).some((e) => e.id === id)) endLocal(id, "gone"); wrapPins(); }
export function evUpdate(e) {
  if (!e || !e.id) return; let L = S.ev[e.id];
  if (!L) L = S.ev[e.id] = { id: e.id, ev: e, spawned: [], boss: null, pts: [], npc: null, dig: null, secAcc: 0, dug: false, bought: 0, talked: false, lastHp: 0, joined: false };
  const prevSt = L.ev.st; L.ev = e;
  if (e.res && L.boss && !L.boss.dead) { try { if (e.res === "won") { L.boss.hp = 0; L.boss.dead = true; L.boss.lgWon = 1; } } catch (x) {} }
  if (prevSt !== e.st) { clearSpawns(L, e.st > prevSt); }
}
function endLocal(id, why) { const L = S.ev[id]; if (!L) return; clearSpawns(L, true); for (const o of [L.npc && L.npc.root, L.dig, ...(L.pts || []).map((p) => p.m), L.beacon]) { try { o && o.parent && o.parent.remove(o); } catch (e) {} } delete S.ev[id]; void why; }
function clearSpawns(L, all) {
  for (const e of L.spawned) { try { if (!e.dead) { e.dead = true; e.hp = 0; e.model && e.model.root && e.model.root.parent && e.model.root.parent.remove(e.model.root); } } catch (x) {} }
  L.spawned = [];
  if (all && L.boss) { try { const b = L.boss; if (!b.dead) { b.dead = true; b.hp = 0; } b.model && b.model.root && b.model.root.parent && b.model.root.parent.remove(b.model.root); } catch (x) {} L.boss = null; }
  for (const p of L.pts || []) { try { p.m && p.m.parent && p.m.parent.remove(p.m); } catch (x) {} } L.pts = [];
}
const SPAWN_NAME = { invasion: "Ashen Covenant Raider", rogue: "Rogue Shinobi", clanwar: "Rival Clan Fighter", emergency: "Highway Bandit", forbidden: "Forbidden Wraith" };
function contentLevel() { const p = K.profile(); return clamp((p && p.level) || 10, 1, 160); }
/* up107 bestiary (window.SL.b107 / SLBestiary), optional: its models and AI for commanders, escorts, the Elder Rimefang
   and nemesis bases. Our numbers stay in charge: hp/dmg are reset from a plain reference enemy of the same level, so
   the caps (NEM_SCALE, event multipliers) hold whatever up107's own type multipliers are. */
export const __t = { spawnEnemy: (...a) => spawnEnemy(...a), bossB107: (e) => bossB107(e), bossModel: (c, T, e) => bossModel(c, T, e) };
export function b107() { const W = globalThis, r = (W.SL && W.SL.b107) || W.SLBestiary; return r && typeof r.spawn === "function" ? r : null; }
export function b107Has(id) { const r = b107(); if (!r || !id) return false; try { return (r.enemies() || []).some((m) => m.id === id); } catch (e) { return false; } }
function refStats(g, c, T, lvl) { try { const r = new c.Enemy(g, { kind: "rogue", home: new T.Vector3(0, -999, 0), level: lvl, outline: false }); const o = { hp: r.maxHp, dmg: r.dmg || 10 }; try { r.model && r.model.root && r.model.root.parent && r.model.root.parent.remove(r.model.root); r.dead = true; const i = g.enemies.indexOf(r); if (i >= 0) g.enemies.splice(i, 1); } catch (x) {} return o; } catch (e) { return null; } }
function spawnB107(g, c, T, x, z, o) {
  const R = b107(), B = o.b107; if (!R || !B || !b107Has(B.id)) return null; let e = null, esc = [];
  const tag = (o.boss ? "\u2726 " : "") + o.name + " \u00b7 Lv " + o.level, op = { name: o.name, level: o.level, tag, aggro: true };
  try {
    if (B.kind === "commander") { const r = R.commander(x, z, { ...op, id: B.id, escort: B.escort | 0 }); if (r) { e = r.e; esc = r.escort || []; } }
    else if (B.kind === "legendary") e = R.legendary(x, z, { ...op, id: B.id });
    else if (B.kind === "nemesis") e = R.nemesis(B.id, x, z, op);
    else e = R.spawn(B.id, x, z, { ...op, event: true });
  } catch (err) { e = null; }
  if (!e) return null;
  const ref = refStats(g, c, T, o.level) || { hp: e.maxHp, dmg: e.dmg || 10 };
  e.maxHp = e.hp = Math.max(30, Math.round(ref.hp * (o.hpMul || 1))); e.dmg = ref.dmg * (o.dmgMul || 1);
  e.name = o.name; e.level = o.level; e.lgEv = o.ev || null; e.aggro = true; e.lgB107 = B.id;
  for (const s of esc) { try { s.lgEv = o.ev || null; s.lgEsc = 1; s.aggro = true; } catch (x2) {} }
  e.lgEscort = esc; if (!g.enemies.includes(e)) try { g.enemies.push(e); } catch (x3) {}
  return e;
}
function spawnEnemy(g, c, T, x, z, o) {
  if (o.b107) { const b = spawnB107(g, c, T, x, z, o); if (b) return b; }
  let e = null; try { e = new c.Enemy(g, { kind: "rogue", home: new T.Vector3(x, 0, z), level: o.level, outline: g.quality === "high" }); } catch (err) { return null; }
  e.name = o.name; e.level = o.level; e.lgEv = o.ev || null; e.aggro = true; e.adminSpawn = true;
  if (o.hpMul) e.maxHp = e.hp = Math.max(30, Math.round(e.maxHp * o.hpMul)); if (o.dmgMul) e.dmg = (e.dmg || 10) * o.dmgMul;
  try { e.tag = c.textSprite ? c.textSprite((o.boss ? "\u2726 " : "") + o.name + " \u00b7 Lv " + o.level, { color: o.color || "#ff9a7a", size: 28 }) : null; if (e.tag && e.model && e.model.root) { e.tag.position.y = o.tagY || 2.5; e.model.root.add(e.tag); } } catch (err) {}
  try { g.enemies.push(e); } catch (err) {}
  return e;
}
function evLocalStep(L, g, c, T, pl, dt) {
  const e = L.ev, Ty = D.EVENT_TYPES[e.type]; if (!Ty) return; const St = Ty.stages[e.st] || {};
  const d = hyp(pl.pos.x - e.at[0], pl.pos.z - e.at[1]); const near = d < (e.r || 60) + 120, inside = d < (e.r || 60) + 30;
  beacon(L, g, T, e, Ty);
  if (!near || e.res) { if (L.spawned.length && d > (e.r || 60) + 300) clearSpawns(L, false); return; }
  if (!L.joined && inside) { L.joined = true; K.toast("\u2605 You joined: " + Ty.name + (e.region ? " \u00b7 " + e.region : ""), "info"); K.evContribute(e.id, {}); }
  L.spawned = L.spawned.filter((x) => !x.dead);
  const lvl = contentLevel();
  if ((St.goal === "kills" || St.goal === "escort" || St.goal === "score" || e.type === "forbidden") && L.spawned.length < (e.type === "invasion" ? 7 : 5) && (L.spawnT = (L.spawnT || 0) - dt) <= 0) {
    L.spawnT = 2.2; const a = Math.random() * TAU, r = 22 + Math.random() * 22; let x = pl.pos.x + Math.cos(a) * r, z = pl.pos.z + Math.sin(a) * r;
    const dc = hyp(x - e.at[0], z - e.at[1]); const lim = (e.r || 60) + 40; if (dc > lim) { x = e.at[0] + (x - e.at[0]) * lim / dc; z = e.at[1] + (z - e.at[1]) * lim / dc; }
    const en = spawnEnemy(g, c, T, x, z, { b107: D.B107_RAIDERS[e.type] ? { kind: "spawn", id: D.B107_RAIDERS[e.type][(L.spawnN = (L.spawnN | 0) + 1) % D.B107_RAIDERS[e.type].length] } : null, name: SPAWN_NAME[e.type] || "Raider", level: lvl + (e.type === "forbidden" ? 6 : 1), ev: e.id, hpMul: e.type === "forbidden" ? 1.6 : 1.1, dmgMul: e.type === "forbidden" ? 1.35 : 1.05 }); if (en) L.spawned.push(en);
  }
  if (St.goal === "points") pointsLocal(L, g, T, e);
  if (St.goal === "boss" && !L.boss) L.boss = spawnBoss(L, g, c, T, e, lvl);
  if (L.boss) bossStep(L, g, c, T, pl, dt);
  if (e.type === "forbidden" && inside) { L.secAcc += dt; if (L.secAcc >= 2) { K.evContribute(e.id, { sec: Math.floor(L.secAcc) }); L.secAcc -= Math.floor(L.secAcc); } }
  if (e.type === "merchant" && !L.npc) L.npc = npcAt(g, c, T, e, { body: "male", hair: 5, outfit: 3 }, "Wandering Merchant Okiro");
  if (e.type === "rarenpc" && !L.npc) L.npc = npcAt(g, c, T, e, { body: "female", hair: 9, outfit: 6 }, "The Pilgrim Sage Amane");
  if (e.type === "ruin" && !L.dig) L.dig = digSpot(g, T, e);
  /* hits taken inside the event (for the flawless counters) */
  if (inside) { if (L.plHp && pl.hp < L.plHp - 0.5) K.evContribute(e.id, { hit: 1 }); L.plHp = pl.hp; }
}
function beacon(L, g, T, e, Ty) {
  if (L.beacon && L.beacon.parent === g.scene) return; try { const col = Ty.tier === "major" ? 0xff5a3a : 0x5fb4ff; const m = new T.Mesh(new T.CylinderGeometry(2.4, 2.4, 140, 12, 1, true), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.18, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending })); m.position.set(e.at[0], groundY(e.at[0], e.at[1]) + 70, e.at[1]); g.scene.add(m); L.beacon = m; } catch (x) {}
}
function pointsLocal(L, g, T, e) {
  if (!e.pts) return;
  if (!L.pts.length) for (const p of e.pts) { try { const gr = new T.Group(); try { gr.add(LM.keyBanner(T, mo())); } catch (x0) { const pole = cyl(T, 0.12, 0.12, 6, 0x4a3324, 6); pole.position.y = 3; gr.add(pole); const fl = box(T, 2.2, 1.4, 0.06, 0x2f6fd0); fl.position.set(1.1, 5.2, 0); gr.add(fl); } const ring = new T.Mesh(new T.RingGeometry(26, 28, 48), new T.MeshBasicMaterial({ color: 0x5fb4ff, transparent: true, opacity: 0.35, side: T.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.2; gr.add(ring); gr.position.set(p.x, groundY(p.x, p.z), p.z); g.scene.add(gr); L.pts.push({ id: p.id, m: gr, tag: null, hp: -1 }); } catch (x) {} }
  for (const lp of L.pts) { const p = e.pts.find((q) => q.id === lp.id); if (!p || Math.round(p.hp) === lp.hp) continue; lp.hp = Math.round(p.hp); try { lp.tag && lp.m.remove(lp.tag); lp.tag = label((p.name || p.id) + "  " + lp.hp + "%", p.hp > 50 ? "#9fe0ff" : p.hp > 0 ? "#ffb46a" : "#ff6a6a", 26); if (lp.tag) { lp.tag.position.y = 7; lp.m.add(lp.tag); } } catch (x) {} }
}
function npcAt(g, c, T, e, ap, name) {
  let m = null; try { m = c.buildCharacter(ap, { outline: false, npc: true }); } catch (x) {} if (!m || !m.root) return null;
  m.root.position.set(e.at[0] + 3, groundY(e.at[0] + 3, e.at[1]), e.at[1]); g.scene.add(m.root); const t = label(name, "#ffe7a8", 26); if (t) { t.position.y = 2.4; m.root.add(t); } m.lgName = name; return m;
}
function digSpot(g, T, e) { try { const gr = new T.Group(); try { gr.add(LM.digMound(T, mo())); } catch (x0) { const mound = new T.Mesh(new T.SphereGeometry(2.2, 12, 8), mat(T, 0x6b5a3e)); mound.scale.y = 0.35; gr.add(mound); } const glow = new T.Mesh(new T.RingGeometry(2.4, 3, 32), new T.MeshBasicMaterial({ color: 0xffd36a, transparent: true, opacity: 0.55, side: T.DoubleSide, depthWrite: false })); glow.rotation.x = -Math.PI / 2; glow.position.y = 0.3; gr.add(glow); gr.position.set(e.at[0] - 4, groundY(e.at[0] - 4, e.at[1] + 2), e.at[1] + 2); g.scene.add(gr); return gr; } catch (x) { return null; } }

/* ------------------------------------------------------------------ commanders, world bosses, legendary beasts */
/* each beast's four moves as telegraph shapes: circle (under a player), ring (around the beast), line (a charge), cone */
export const BEAST_MOVES = {
  hoshikui: [{ n: 0, shape: "circle", r: 7, t: 1.1, frac: 0.12, slow: 1 }, { n: 1, shape: "line", len: 30, w: 5, t: 0.9, frac: 0.18, dash: 1 }, { n: 2, shape: "buff", t: 0.6, reflect: 4 }, { n: 3, shape: "ring", r0: 6, r1: 16, t: 1.3, frac: 0.16 }],
  gajumaru: [{ n: 0, shape: "circle", r: 5, t: 1.0, frac: 0.15, root: 1 }, { n: 1, shape: "line", len: 36, w: 6, t: 1.2, frac: 0.22, dash: 1 }, { n: 2, shape: "heal", r: 9, t: 0.8, heal: 0.02 }, { n: 3, shape: "ring", r0: 0, r1: 14, t: 1.0, frac: 0.14, enrage: 0.25 }],
  raikaku: [{ n: 0, shape: "chain", r: 6, t: 0.8, frac: 0.12 }, { n: 1, shape: "ring", r0: 4, r1: 12, t: 1.0, frac: 0.18 }, { n: 2, shape: "cone", len: 26, deg: 50, t: 1.0, frac: 0.2 }, { n: 3, shape: "circle", r: 9, t: 2.0, frac: 0.24, mark: 1 }],
  shinkiro: [{ n: 0, shape: "clones", k: 3, t: 0.7 }, { n: 1, shape: "circle", r: 3.5, t: 0.8, frac: 0.28 }, { n: 2, shape: "circle", r: 6, t: 1.4, frac: 0.2, burrow: 1 }, { n: 3, shape: "buff", t: 0.5, blur: 3 }],
};
export const BOSS_MOVES = [{ shape: "circle", r: 6, t: 1.0, frac: 0.12 }, { shape: "line", len: 22, w: 4, t: 0.8, frac: 0.15, dash: 1 }, { shape: "ring", r0: 3, r1: 10, t: 1.1, frac: 0.14 }, { shape: "cone", len: 16, deg: 60, t: 0.9, frac: 0.15 }];
export function beastMoves(id) { return BEAST_MOVES[id] || BOSS_MOVES; }
const GEAR_WPN = { vurok: "cleaver", seira: "sickle", dorran: "maul", thornknight: "cleaver", hellhorn: "maul", graveseam: "maul", tetsurai: "pike", kagekui: "sickle" };
function bossModel(c, T, e) {
  if (e.beast) return beastModel(T, D.BEASTS[e.beast]);
  const look = e.type === "worldboss" ? (D.WORLD_BOSSES.find((b) => b.id === e.wb) || D.WORLD_BOSSES[0]).look : (D.COMMANDERS.find((b) => b.id === e.cmd) || D.COMMANDERS[0]).look;
  let m = null; try { m = c.buildCharacter({ body: "male", hair: 11, outfit: 7, skin: 2, chakra: "#" + look.c2.toString(16).padStart(6, "0") }, { outline: true, npc: true, scale: e.type === "worldboss" ? 1.9 : 1.3, mask: true }); } catch (x) {}
  if (m && m.root) { try { const X = e.type === "worldboss" ? (D.WORLD_BOSSES.find((b) => b.id === e.wb) || D.WORLD_BOSSES[0]) : (D.COMMANDERS.find((b) => b.id === e.cmd) || D.COMMANDERS[0]); LM.gear(T, m, { kind: e.type === "worldboss" ? "worldboss" : "commander", c1: look.c1, c2: look.c2, weapon: GEAR_WPN[X.id] || "cleaver", twin: X.id === "seira" }, mo()); } catch (x) {} }
  if (m && m.root) { try { const aura = new T.Mesh(new T.SphereGeometry(1.6, 14, 10), new T.MeshBasicMaterial({ color: look.c2, transparent: true, opacity: 0.16, depthWrite: false, blending: T.AdditiveBlending })); aura.position.y = 1.2; m.root.add(aura); m.lgAura = aura; } catch (x) {} }
  return m;
}
/* original beast silhouettes from primitives (moth, stag, serpent, scorpion) */
export function beastModel(T, B) {
  if (!T || !B) return null;
  try { const r = LM.beast(T, B, mo()); if (r && r.root) return { root: r.root, lgParts: { wings: [], legs: [], seg: [], tail: [] }, lgBeast: 1, lgAnim: r.lgAnim }; } catch (e) { if (!S.err++) console.warn("legacy beast art", e); }
  return beastModelPlain(T, B);
}
function beastModelPlain(T, B) {
  if (!T || !B) return null; const root = new T.Group(), L = B.look, add = (m, x, y, z) => { m.position.set(x, y, z); root.add(m); return m; };
  const body = (col) => new T.MeshToonMaterial({ color: col }), glow = new T.MeshBasicMaterial({ color: L.glow, transparent: true, opacity: 0.85 });
  const parts = { wings: [], legs: [], seg: [], tail: [] };
  if (L.body === "moth") {
    add(new T.Mesh(new T.SphereGeometry(1.6, 14, 10), body(L.c1)), 0, 4.5, 0).scale.set(1, 1, 2.2);
    add(new T.Mesh(new T.SphereGeometry(1.1, 12, 10), body(L.c1)), 0, 4.8, 3);
    for (const s of [-1, 1]) { const w = new T.Mesh(new T.CircleGeometry(5.5, 18), new T.MeshToonMaterial({ color: L.c2, side: T.DoubleSide })); w.position.set(s * 5, 5, 0); w.rotation.set(-Math.PI / 2, 0, 0); w.scale.set(1, 0.7, 1); root.add(w); parts.wings.push([w, s]); const eye = new T.Mesh(new T.CircleGeometry(1.4, 14), new T.MeshBasicMaterial({ color: L.glow, side: T.DoubleSide })); eye.position.set(s * 5.5, 5.08, -0.5); eye.rotation.x = -Math.PI / 2; root.add(eye); parts.wings.push([eye, s]); }
    for (const s of [-1, 1]) add(new T.Mesh(new T.CylinderGeometry(0.05, 0.12, 3, 5), glow), s * 0.6, 6.3, 4.2).rotation.set(0.6, 0, s * 0.5);
  } else if (L.body === "stag") {
    add(new T.Mesh(new T.BoxGeometry(3, 2.6, 6), body(L.c1)), 0, 4.2, 0);
    add(new T.Mesh(new T.BoxGeometry(1.4, 1.6, 2.2), body(L.c1)), 0, 6, 3.6);
    for (const [x, z] of [[-1.1, 2.2], [1.1, 2.2], [-1.1, -2.2], [1.1, -2.2]]) parts.legs.push(add(new T.Mesh(new T.CylinderGeometry(0.35, 0.28, 3.2, 6), body(L.c1)), x, 1.6, z));
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) add(new T.Mesh(new T.CylinderGeometry(0.08, 0.16, 2.4, 5), body(L.c2)), s * (0.6 + i * 0.5), 7.6 + i * 0.35, 3.4 - i * 0.2).rotation.set(0.3, 0, -s * (0.5 + i * 0.15));
    for (let i = 0; i < 8; i++) add(new T.Mesh(new T.SphereGeometry(0.25, 6, 5), glow), (Math.random() - 0.5) * 3, 5.6 + Math.random(), (Math.random() - 0.5) * 5);
  } else if (L.body === "serpent") {
    for (let i = 0; i < 11; i++) { const s = add(new T.Mesh(new T.SphereGeometry(1.6 - i * 0.08, 12, 10), body(i % 2 ? L.c1 : L.c2)), 0, 2 + Math.sin(i * 0.7) * 0.8, -i * 2.2); parts.seg.push(s); }
    const head = add(new T.Mesh(new T.ConeGeometry(1.4, 3.4, 8), body(L.c1)), 0, 2.6, 2.6); head.rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) add(new T.Mesh(new T.ConeGeometry(0.3, 2.6, 6), glow), s * 0.8, 4.2, 1.6).rotation.z = -s * 0.4;
  } else if (L.body === "wolf") {
    add(new T.Mesh(new T.BoxGeometry(3.2, 2.8, 6.4), body(L.c1)), 0, 4, 0);
    add(new T.Mesh(new T.BoxGeometry(2.2, 2, 2.6), body(L.c1)), 0, 5.2, 4);
    add(new T.Mesh(new T.BoxGeometry(1.4, 1, 1.8), body(L.c2)), 0, 4.6, 5.8);
    for (const s2 of [-1, 1]) add(new T.Mesh(new T.ConeGeometry(0.45, 1.3, 5), body(L.c2)), s2 * 0.7, 6.7, 3.6);
    for (const [x, z] of [[-1.2, 2.4], [1.2, 2.4], [-1.2, -2.4], [1.2, -2.4]]) parts.legs.push(add(new T.Mesh(new T.CylinderGeometry(0.42, 0.32, 3, 6), body(L.c1)), x, 1.5, z));
    for (let i = 0; i < 7; i++) add(new T.Mesh(new T.ConeGeometry(0.35, 1.6 + (i % 3) * 0.4, 5), glow), (i - 3) * 0.4, 5.9 + Math.abs(i - 3) * -0.15, 2 - i * 0.7).rotation.x = -0.35;
    for (let i = 0; i < 4; i++) parts.tail.push(add(new T.Mesh(new T.SphereGeometry(0.6 - i * 0.1, 8, 6), body(L.c2)), 0, 4.6 + i * 0.3, -3.6 - i * 0.8));
    for (const s2 of [-1, 1]) add(new T.Mesh(new T.SphereGeometry(0.18, 6, 5), glow), s2 * 0.6, 5.6, 5.3);
  } else {
    add(new T.Mesh(new T.SphereGeometry(2.2, 14, 10), body(L.c1)), 0, 2.2, 0).scale.set(1.2, 0.55, 1.6);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) parts.legs.push(add(new T.Mesh(new T.CylinderGeometry(0.16, 0.12, 2.6, 5), body(L.c1)), s * 2.4, 1.1, 1.5 - i * 1.1));
    for (const s of [-1, 1]) add(new T.Mesh(new T.BoxGeometry(1, 0.6, 2.2), body(L.c2)), s * 2.2, 2.4, 3.4);
    for (let i = 0; i < 6; i++) { const t = add(new T.Mesh(new T.SphereGeometry(0.75 - i * 0.07, 10, 8), body(L.c2)), 0, 2.6 + i * 1.0, -3 - i * 0.55 + (i > 3 ? (i - 3) * 1.3 : 0)); parts.tail.push(t); }
    add(new T.Mesh(new T.ConeGeometry(0.4, 1.6, 6), glow), 0, 8.6, -4.2).rotation.x = Math.PI * 0.8;
  }
  return { root, lgParts: parts, lgBeast: 1 };
}
function animBeast(m, t) { if (m && m.lgAnim) { try { m.lgAnim(t); } catch (e) {} return; } const P = m && m.lgParts; if (!P) return; for (const [w, s] of P.wings) w.rotation.z = s * Math.sin(t * 5) * 0.45; P.legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 6 + i) * 0.3; }); P.seg.forEach((s, i) => { s.position.x = Math.sin(t * 2.4 - i * 0.6) * 1.4; }); P.tail.forEach((s, i) => { s.position.x = Math.sin(t * 1.6 + i * 0.4) * 0.2 * i; }); }
function bossB107(e) {
  if (e.beast) { const B = D.BEASTS[e.beast]; return B && B.b107 ? { kind: "legendary", id: B.b107 } : null; }
  const X = (e.type === "worldboss" ? D.WORLD_BOSSES : D.COMMANDERS).find((x) => x.id === (e.cmd || e.wb)); return X && X.b107 ? { kind: "commander", id: X.b107, escort: X.escort | 0 } : null;
}
function spawnBoss(L, g, c, T, e, lvl) {
  const a = Math.random() * TAU, x = e.at[0] + Math.cos(a) * 8, z = e.at[1] + Math.sin(a) * 8;
  const name = e.boss || "Commander", b7 = bossB107(e); const en = spawnEnemy(g, c, T, x, z, { b107: b7, name, level: lvl + 5, ev: e.id, boss: 1, hpMul: 40, dmgMul: e.beast ? 2.2 : 1.8, color: e.beast ? "#ffd36a" : "#ff7a6a", tagY: e.beast ? 9.5 : 3.2 });
  if (!en) return null;
  en.lgBoss = 1; en.isBoss = true; en.ckBoss = true; en.musicBoss = true; en.lgMoves = e.beast ? beastMoves(e.beast) : BOSS_MOVES; en.lgCd = 3; en.lgT = 0;
  const m = en.lgB107 ? null : bossModel(c, T, e);
  if (m && m.root) { try { const old = en.model; old && old.root && old.root.parent && old.root.parent.remove(old.root); en.tag && en.tag.parent && en.tag.parent.remove(en.tag); en.hpBar && en.hpBar.bg && en.hpBar.bg.parent && en.hpBar.bg.parent.remove(en.hpBar.bg); en.model = m; g.scene.add(m.root); if (en.tag) m.root.add(en.tag); if (en.hpBar && en.hpBar.bg) m.root.add(en.hpBar.bg); } catch (x2) {} }
  if (e.beast) { en.radius = 3; en.speed = (en.speed || 5) * 0.8; }
  L.lastHp = en.hp;
  const base = en.update.bind(en);
  en.update = function (dt) {
    if (this.lgCast) { this.t += dt; this.atkCD = Math.max(this.atkCD || 0, 0.5); }
    else { try { base(dt); } catch (x3) {} }
    try { if (m && m.lgBeast && m.root) { m.root.position.set(this.pos.x, this.pos.y, this.pos.z); m.root.rotation.y = this.yaw; animBeast(m, Date.now() / 1000); } } catch (x4) {}
  };
  try { c.bus && c.bus.emit("bossIntro", { name, title: D.EVENT_TYPES[e.type].name }); } catch (x5) {}
  K.toast("\u2726 " + name + " appears!", "warn");
  return en;
}
/* shared HP: local damage is reported; the bar shows the server's total. The local enemy never dies on its own. */
function bossStep(L, g, c, T, pl, dt) {
  const b = L.boss, e = L.ev; if (!b) return;
  if (b.dead && !b.lgWon && !e.res) { b.dead = false; b.hp = b.maxHp * 0.6; }   /* not yet beaten on the server */
  if (b.dead) return;
  const dealt = Math.max(0, (L.lastHp || b.hp) - b.hp); if (dealt > 0) K.evContribute(e.id, { d: Math.round(dealt * dmgScale(b)) });
  if (b.hp < b.maxHp * 0.3) b.hp = b.maxHp * 0.85; L.lastHp = b.hp;
  const left = Math.max(0, (e.need || 1) - (e.have || 0));
  try { if ((L.hudT = (L.hudT || 0) - dt) <= 0) { L.hudT = 0.5; W.SLHud && W.SLHud.target && W.SLHud.target.show({ name: e.boss, level: b.level, hp: left, maxHp: e.need || 1, title: D.EVENT_TYPES[e.type].name + " \u00b7 shared", kind: "boss" }, { ttl: 1.2 }); } } catch (x) {}
  try { if (b.model && b.model.lgParts) animBeast(b.model, Date.now() / 1000); if (b.model && b.model.lgAura) b.model.lgAura.scale.setScalar(1 + Math.sin(Date.now() / 300) * 0.08); } catch (x) {}
  /* custom AI: telegraphed specials between the base chase/attack */
  b.lgCd -= dt; const d = hyp(pl.pos.x - b.pos.x, pl.pos.z - b.pos.z);
  const enr = e.need && e.have / e.need > 0.75;
  if (!b.lgCast && b.lgCd <= 0 && d < 40) { const mv = b.lgMoves[Math.floor(Math.random() * b.lgMoves.length)]; cast(b, mv, pl, T, g); b.lgCd = (enr ? 2.6 : 3.8) + Math.random() * 1.5; }
}
/* server-side damage is a pooled number; one local hit on a beast scaled so 4 players at a fair level finish in ~6-10 min */
function dmgScale(b) { return clamp(30000 / Math.max(1, b.maxHp / 40), 0.5, 80); }
function cast(b, mv, pl, T, g) {
  const c = cx(); b.lgCast = true; const at = { x: pl.pos.x, z: pl.pos.z }, from = { x: b.pos.x, z: b.pos.z }, yaw = Math.atan2(pl.pos.x - b.pos.x, pl.pos.z - b.pos.z);
  if (mv.shape === "buff" || mv.shape === "heal" || mv.shape === "clones") { setTimeout(() => { b.lgCast = false; }, (mv.t || 0.6) * 1000); if (mv.reflect) { b.lgReflect = Date.now() + mv.reflect * 1000; K.toast("Its scales shimmer: jutsu bounce back for a few seconds!", "warn"); } if (mv.heal) { b.lgHealT = Date.now() + 5000; K.toast("A spore field blooms around it. Break it by pressing in!", "warn"); } if (mv.blur) K.toast("The air shimmers with heat...", "info"); if (mv.k) K.toast("Mirage copies scatter. Strike the real one!", "warn"); return; }
  const tele = drawTele(T, g, mv, mv.shape === "ring" || mv.shape === "cone" || mv.shape === "line" ? from : at, yaw);
  setTimeout(() => {
    try { tele && tele.parent && tele.parent.remove(tele); } catch (e) {}
    b.lgCast = false; if (b.dead) return;
    const px = pl.pos.x, pz = pl.pos.z; let hit = false;
    if (mv.shape === "circle" || mv.shape === "chain") hit = hyp(px - at.x, pz - at.z) < (mv.r || 5);
    else if (mv.shape === "ring") { const r = hyp(px - from.x, pz - from.z); hit = r >= (mv.r0 || 0) && r <= mv.r1; }
    else if (mv.shape === "line") { const dx = px - from.x, dz = pz - from.z, f = dx * Math.sin(yaw) + dz * Math.cos(yaw), s = Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw)); hit = f > 0 && f < mv.len && s < mv.w / 2; if (mv.dash) { b.pos.x = from.x + Math.sin(yaw) * mv.len * 0.8; b.pos.z = from.z + Math.cos(yaw) * mv.len * 0.8; } }
    else if (mv.shape === "cone") { const dx = px - from.x, dz = pz - from.z, r = hyp(dx, dz), ang = Math.abs(((Math.atan2(dx, dz) - yaw + Math.PI * 3) % TAU) - Math.PI); hit = r < mv.len && ang < (mv.deg * Math.PI / 180) / 2; }
    if (hit && !pl.dead) { try { const dmg = Math.round((pl.maxHp || 300) * (mv.frac || 0.12)); c && c.applyHit ? c.applyHit(g, pl, { dmg, from: b, kind: "jutsu", knock: 7 }) : (pl.hp = Math.max(0, pl.hp - dmg)); if (mv.slow && pl.slowT != null) pl.slowT = 2; } catch (e) {} }
  }, (mv.t || 1) * 1000);
}
function drawTele(T, g, mv, p, yaw) {
  try {
    const m0 = new T.MeshBasicMaterial({ color: 0xff3a2a, transparent: true, opacity: 0.38, side: T.DoubleSide, depthWrite: false }); let m;
    if (mv.shape === "ring") m = new T.Mesh(new T.RingGeometry(Math.max(0.1, mv.r0 || 0.1), mv.r1, 40), m0);
    else if (mv.shape === "line") { m = new T.Mesh(new T.PlaneGeometry(mv.w, mv.len), m0); }
    else if (mv.shape === "cone") m = new T.Mesh(new T.CircleGeometry(mv.len, 24, -mv.deg * Math.PI / 360 + Math.PI / 2, mv.deg * Math.PI / 180), m0);
    else m = new T.Mesh(new T.CircleGeometry(mv.r || 5, 32), m0);
    const gr = new T.Group(); m.rotation.x = -Math.PI / 2; if (mv.shape === "line") m.position.z = mv.len / 2; gr.add(m);
    gr.position.set(p.x, groundY(p.x, p.z) + 0.15, p.z); if (mv.shape === "line" || mv.shape === "cone") gr.rotation.y = yaw; g.scene.add(gr); return gr;
  } catch (e) { return null; }
}

/* ------------------------------------------------------------------ nemesis encounters */
export function nemLook(n) { const r = C.rng32((n.seed | 0) >>> 0 || 1); const hairs = [2, 4, 6, 8, 11, 13], cols = ["#7d1f22", "#2a3f6b", "#2f4a2a", "#4b2a5a", "#5a4a20", "#20484f"]; return { body: r() < 0.5 ? "male" : "female", hair: hairs[Math.floor(r() * hairs.length)], outfit: 1 + Math.floor(r() * 8), skin: Math.floor(r() * 4), chakra: cols[Math.floor(r() * cols.length)] }; }
/* nemesis gear grows with the rivalry stage: weapon (1), chest plate (1), pauldrons (2), cape + horned helm (3), spikes + aura ring (4) */
export function nemGear(T, m, n) { try { const lk = nemLook(n), hc = parseInt(String(lk.chakra).slice(1), 16) || 0xff3a5a; LM.gear(T, m, { kind: "nemesis", stage: n.stage | 0, c1: 0x1c1c22, c2: hc, glow: n.stage >= 4 ? 0xff3a5a : hc, weapon: ["cleaver", "sickle", "pike", "maul"][((n.seed | 0) >>> 3) % 4] }, mo()); } catch (x) {} return m; }
function nemActive() { const p = K.profile(); return ((p && p.lg && p.lg.nem) || []).filter((n) => n.state === "active"); }
async function nemStart(n, revenge) {
  if (S.nem) return; const g = K.game(), c = cx(), T = T3(), pl = g && g.player; if (!g || !c || !T || !pl) return;
  S.nem = { pending: true, n };
  const r = await K.nem({ a: "ticket", nid: n.id, revenge: !!revenge, lvl: contentLevel() });
  if (!r || !r.ticket) { S.nem = null; return; }
  const st = r.stats, P = D.PERSONALITIES[n.pers] || D.PERSONALITIES.hunter;
  const a = Math.random() * TAU, dist = P.stealth ? 7 : 18; const x = pl.pos.x + Math.cos(a) * dist, z = pl.pos.z + Math.sin(a) * dist;
  const base = C.nemBase(n); const en = spawnEnemy(g, c, T, x, z, { b107: base ? { kind: "nemesis", id: base } : null, name: n.name + " " + n.epi, level: st.lvl, hpMul: 4 * st.hpMul, dmgMul: 1.3 * st.dmgMul, color: "#ff5b6e", tagY: 2.7 }); if (!en) { S.nem = null; return; }
  en.lgNem = n.id; en.isBoss = true;
  if (!en.lgB107) try { const m = c.buildCharacter(nemLook(n), { outline: true, npc: true, mask: n.stage >= 3, scale: 1.05 + n.stage * 0.04 }); if (m && m.root) { nemGear(T, m, n); const old = en.model; old && old.root && old.root.parent && old.root.parent.remove(old.root); en.tag && en.tag.parent && en.tag.parent.remove(en.tag); en.hpBar && en.hpBar.bg && en.hpBar.bg.parent && en.hpBar.bg.parent.remove(en.hpBar.bg); en.model = m; g.scene.add(m.root); if (en.tag) m.root.add(en.tag); if (en.hpBar && en.hpBar.bg) m.root.add(en.hpBar.bg); if (n.stage >= 4) { const au = new T.Mesh(new T.SphereGeometry(1.3, 12, 8), new T.MeshBasicMaterial({ color: 0xff3a5a, transparent: true, opacity: 0.14, depthWrite: false, blending: T.AdditiveBlending })); au.position.y = 1.1; m.root.add(au); } } } catch (x2) {}
  if (P.stealth && en.model && en.model.root) en.model.root.visible = false;
  S.nem = { n, en, tk: r.ticket.tk, stats: st, P, t0: Date.now(), far: 0, vanished: false, enraged: false, hab0: { ...K.S.hab }, revenge: !!revenge, guardT: 0 };
  const lines = { hunter: "found you at last.", strategist: "I've studied every fight we had.", berserker: "No more running!", assassin: "...", guardian: "You came to my ground. Bold." };
  K.toast("\u2694 " + n.name + " " + n.epi + ": \"" + (n.enc && n.enc.length ? "We meet again. " : "") + lines[n.pers] + "\"", "warn");
  if (st.counters && st.counters.length) setTimeout(() => K.toast("Your rival has learned to counter you: " + st.counters.map((k) => D.HABITS[k] ? D.HABITS[k].counter : k).join(", ") + ".", "info"), 1800);
  try { W.SLHud && W.SLHud.target && W.SLHud.target.show({ name: n.name + " " + n.epi, level: st.lvl, hp: en.hp, maxHp: en.maxHp, title: (D.NEM_STAGES[n.stage] || {}).name + " \u00b7 " + P.name, kind: "boss" }, { ttl: 4 }); } catch (x) {}
}
function nemStep(dt, pl) {
  const F = S.nem; if (!F || F.pending || !F.en) return; const e = F.en;
  const d = hyp(pl.pos.x - e.pos.x, pl.pos.z - e.pos.z);
  if (F.P.stealth && e.model && e.model.root && !e.model.root.visible && d < 6) { e.model.root.visible = true; K.toast(F.n.name + " strikes from the shadows!", "warn"); }
  if (!F.vanished && F.P.stealth && e.hp < e.maxHp * 0.3) { F.vanished = true; e.pos.x += (Math.random() - 0.5) * 30; e.pos.z += (Math.random() - 0.5) * 30; K.toast(F.n.name + " vanishes in smoke...", "info"); }
  if (!F.enraged && F.P.enrage && e.hp < e.maxHp * 0.4) { F.enraged = true; e.dmg *= 1.2; e.speed = (e.speed || 5) * 1.15; K.toast(F.n.name + " flies into a rage!", "warn"); }
  /* counters (mitigation only): Iron Guard parries the first hit every 3 s; Shadow Step closes the gap */
  F.guardT -= dt; if ((F.stats.counters || []).includes("melee") && F.lastHp && e.hp < F.lastHp && F.guardT <= 0) { e.hp = F.lastHp; F.guardT = 3; }
  if ((F.stats.counters || []).includes("ranged") && d > 14 && Math.random() < dt * 0.25) { e.pos.x += (pl.pos.x - e.pos.x) * 0.6; e.pos.z += (pl.pos.z - e.pos.z) * 0.6; }
  if ((F.stats.counters || []).includes("jutsu") && K.S.hab.jutsu !== F.lastJ && F.lastHp && e.hp < F.lastHp) { e.hp += (F.lastHp - e.hp) * (F.stats.mitig || 0.25); }
  F.lastJ = K.S.hab.jutsu; F.lastHp = e.hp;
  if (d > 150) F.far += dt; else F.far = 0;
  if (F.far > 5) nemEnd(false, true);
  else if (pl.dead) nemEnd(false, false);
}
export function nemKilled(e) { if (S.nem && S.nem.en === e) nemEnd(true, false); }
async function nemEnd(won, esc) {
  const F = S.nem; if (!F || F.ending) return; F.ending = true;
  try { if (!won && F.en && !F.en.dead) { F.en.dead = true; F.en.hp = 0; F.en.model && F.en.model.root && F.en.model.root.parent && F.en.model.root.parent.remove(F.en.model.root); } } catch (x) {}
  const hab = {}; for (const k of Object.keys(D.HABITS)) hab[k] = Math.max(0, (K.S.hab[k] || 0) - (F.hab0[k] || 0)); hab.jutsu = Math.min(40, hab.jutsu);
  const r = await K.nem({ a: "result", tk: F.tk, won, esc, ms: Date.now() - F.t0, where: regionName(), hab, choice: F.revenge ? (W.confirm && F.n.stage >= 3 && !W.__lgAutoEnd ? (W.confirm("End the feud with " + F.n.name + " for good? (Cancel = offer a truce)") ? "end" : "truce") : "end") : "" });
  S.nem = null;
  if (r && r.r) {
    if (r.r.ended) K.toast(r.r.choice === "truce" ? "You offered a truce. " + F.n.name + " lowers the blade." : "The feud with " + F.n.name + " is over. For good.", "loot");
    else if (r.r.won) K.toast("You drove off " + F.n.name + "." + (r.r.up ? " It will return stronger: " + D.NEM_STAGES[r.r.stage].name + "." : "") + (r.r.reward ? "" : " (No more spoils from it today.)"), "loot");
    else if (esc) K.toast("You escaped " + F.n.name + ". It will remember.", "info");
    else K.toast(F.n.name + " beat you and vanished.", "warn");
    K.S.needHello = true;
  }
}
function regionName() { try { const g = K.game(); return (g && g.ow && g.ow.regionName && g.ow.regionName()) || (K.nearVillage() ? D.VILLAGES[K.nearVillage()].name : "the wilds"); } catch (e) { return "the wilds"; } }
/* special encounters that may create a nemesis (the server allows 1 a day, 3 at once) */
export function onPlayerDown() {
  const g = K.game(), pl = g && g.player; if (!pl) return;
  for (const L of Object.values(S.ev)) if (hyp(pl.pos.x - L.ev.at[0], pl.pos.z - L.ev.at[1]) < (L.ev.r || 60) + 40) K.evContribute(L.ev.id, { dn: 1 });
  if (S.nem || K.nearVillage()) return;
  let best = null; for (const e of g.enemies || []) { if (e.dead || e.lgEv || e.lgNem) continue; const d = hyp(e.pos.x - pl.pos.x, e.pos.z - pl.pos.z); if (d < 20 && (e.isBoss || e.elite || (e.level || 0) >= ((K.profile() || {}).level || 1) + 3)) { best = e; break; } }
  if (best && Math.random() < 0.3) createNem("defeat", best.name);
}
export function onKill(e) {
  if (e && (e.isBoss || e.elite) && !e.lgEv && !e.lgNem && Math.random() < 0.04) createNem("returned", e.name);
  if (e && !K.nearVillage() && (e.rogue || e.kind === "rogue")) { S.crimes++; if (S.crimes >= 25 && !S.made.factionAsked) { S.made.factionAsked = true; createNem("faction", "Lantern Syndicate"); } }
}
export function onMission() {}
async function createNem(origin, where) {
  const p = K.profile(); if (!p || !p.lg) return; if (nemActive().length >= D.NEM_CAPS.active) return;
  const r = await K.nem({ a: "create", origin, where: regionName() + (where ? " (" + String(where).slice(0, 20) + ")" : ""), lvl: contentLevel(), hab: K.S.hab });
  if (r && r.nem) { K.toast("\u2620 A new nemesis: " + r.nem.name + " " + r.nem.epi + ". " + (D.NEM_ORIGINS[origin] || ""), "warn"); K.S.needHello = true; }
}
function nemAmbushCheck(pl) {
  if (S.nem || K.nearVillage() || Object.values(S.ev).some((L) => hyp(pl.pos.x - L.ev.at[0], pl.pos.z - L.ev.at[1]) < (L.ev.r || 60) + 80)) return;
  for (const n of nemActive()) { const P = D.PERSONALITIES[n.pers]; if (!P || !P.ambush) continue; if (Date.now() - (n.last || 0) < 20 * 60e3) continue; if (Math.random() < P.ambush * 0.15) { nemStart(n, false); return; } }
}
function lairCheck(pl) {
  for (const n of nemActive()) { if (!n.loc || n.loc.kind !== "lair") continue; if (hyp(pl.pos.x - n.loc.at[0], pl.pos.z - n.loc.at[1]) < 30) return n; }
  return null;
}

/* ------------------------------------------------------------------ interact */
const mkIx = (label, act, extra) => ({ type: "lg", amb: 1, label, npc: { onTalk() { try { act(); } catch (e) { console.warn("legacy", e); } }, def: { id: "lg", name: label, lines: [""] }, lineIdx: 0, nextLine() { return ""; } }, lg: 1, ...(extra || {}) });
export function interact(pl) {
  if (!S.hall || !pl) return null; const x = pl.pos.x, z = pl.pos.z;
  if (inHall(x, z, 2)) {
    const [lx, lz] = hallLocal(x, z);
    for (const B of HALL_LAYOUT.boards) if (hyp(lx - B.lx, lz - B.lz) < 4.2) return mkIx("Read: " + B.name, () => K.open("hall:" + B.id));
    const hall = K.S.hall || {};
    for (const P of HALL_LAYOUT.statues) if (hyp(lx - P.lx, lz - P.lz) < 3.4) { const st = (hall.statues || [])[P.i]; if (st) return mkIx("Inspect the statue of " + st.n, () => K.open("inspect:" + st.pid)); return mkIx("An empty plinth", () => K.open("hall:rules")); }
    if (hyp(lx - HALL_LAYOUT.keeper.lx, lz - HALL_LAYOUT.keeper.lz) < 3.5) return mkIx("Talk to the Records Keeper", () => K.open("hall"));
  }
  for (const L of Object.values(S.ev)) {
    const e = L.ev; if (e.res) continue;
    if (L.npc && L.npc.root && hyp(x - L.npc.root.position.x, z - L.npc.root.position.z) < 3.5) {
      if (e.type === "merchant") return mkIx("Trade with " + L.npc.lgName, () => K.open("merchant:" + e.id));
      if (e.type === "rarenpc") return mkIx("Speak with " + L.npc.lgName, () => { if (!L.talked) { L.talked = true; K.evContribute(e.id, { talk: 1 }); K.toast("Amane: \"The world is wider than your village. Walk it, and it will remember you.\" (+World reputation)", "info"); if (Math.random() < 0.35) createNem("rivalry", "the Pilgrim's challenge"); } else K.toast("Amane smiles and says nothing more.", "info"); });
    }
    if (L.dig && hyp(x - L.dig.position.x, z - L.dig.position.z) < 4) return mkIx(L.dug ? "Already searched" : "Dig at the ruin", () => { if (L.dug) return; L.dug = true; K.evContribute(e.id, { dig: 1 }); K.toast("You uncover carved stones and an old seal. (+1 to the excavation)", "loot"); });
  }
  const n = lairCheck(pl); if (n && !S.nem) return mkIx("Challenge " + n.name + " (revenge)", () => nemStart(n, true));
  return null;
}

/* ------------------------------------------------------------------ titles above heads */
function titleSprite(info) { const R = D.RARITY[info.rarity] || D.RARITY.rare; return label("\u00ab " + info.name + " \u00bb", R.color, 26); }
export function localTitle(force) {
  const g = K.game(), pl = g && g.player, p = K.profile(); if (!pl || !pl.model || !pl.model.root) return;
  const key = p && p.lg && p.lg.eq && !K.blocked() ? p.lg.eq : ""; if (!force && key === S.localKey && S.localTag && S.localTag.parent === pl.model.root) return;
  try { S.localTag && S.localTag.parent && S.localTag.parent.remove(S.localTag); } catch (e) {} S.localTag = null; S.localKey = key;
  if (!key) return; const info = C.titleInfo(key); if (!info) return;
  const t = titleSprite(info); if (t) { t.position.y = 2.45; pl.model.root.add(t); S.localTag = t; }
}
export function remoteTag(R, e) {
  if (!R || !R.model || !R.model.root) return; const k = e && e.lt && e.lt.k ? e.lt.k + ":" + e.lt.n : "";
  if (R.lgKey === k) return; try { R.lgTag && R.lgTag.parent && R.lgTag.parent.remove(R.lgTag); } catch (x) {} R.lgTag = null; R.lgKey = k;
  if (!k || (K && K.blocked() === "bleach")) return;
  const info = { name: String(e.lt.n).slice(0, 36), rarity: D.RARITY[e.lt.r] ? e.lt.r : "rare" }; const t = titleSprite(info); if (t) { t.position.y = 2.66; R.model.root.add(t); R.lgTag = t; }
}

/* ------------------------------------------------------------------ the frame */
export function hideAll() { if (S.hidden) return; S.hidden = true; try { if (S.hall) S.hall.visible = false; for (const L of Object.values(S.ev)) { if (L.beacon) L.beacon.visible = false; } if (S.localTag) S.localTag.visible = false; } catch (e) {} }
export function update(dt, bl) {
  const g = K.game(), c = cx(), T = T3(), pl = g && g.player; if (!g || !pl || !T || !c) return;
  if (bl) { hideAll(); return; }
  if (S.hidden) { S.hidden = false; for (const L of Object.values(S.ev)) if (L.beacon) L.beacon.visible = true; if (S.localTag) S.localTag.visible = true; }
  S.t += dt;
  ensureHall(g);
  localTitle(false);
  const ow = !!(g.ow && g.ow.on);
  if (ow) for (const L of Object.values(S.ev)) { try { evLocalStep(L, g, c, T, pl, dt); } catch (e) { if (!S.err++) console.warn("legacy ev", e); } }
  for (const id of Object.keys(S.ev)) { const L = S.ev[id]; if (L.ev.res && Date.now() > (L.ev.stEnd || 0) + 5000) endLocal(id, "over"); }
  nemStep(dt, pl);
  if (ow && Date.now() > S.nemCheckAt) { S.nemCheckAt = Date.now() + 60000; try { nemAmbushCheck(pl); } catch (e) {} }
  /* escape detection: low HP near a strong enemy, then far away and alive */
  try {
    if (!S.nem && !S.danger && pl.hp < (pl.maxHp || 1) * 0.2) { for (const e of g.enemies || []) if (!e.dead && !e.lgEv && (e.isBoss || e.elite) && hyp(e.pos.x - pl.pos.x, e.pos.z - pl.pos.z) < 15) { S.danger = { e, t: Date.now() }; break; } }
    if (S.danger) { const e = S.danger.e; if (pl.dead || Date.now() - S.danger.t > 30000 || e.dead) S.danger = null; else if (hyp(e.pos.x - pl.pos.x, e.pos.z - pl.pos.z) > 80) { const nm = e.name; S.danger = null; if (Math.random() < 0.35) createNem("escape", nm); } }
  } catch (e) {}
}
