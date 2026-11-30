/* ============================================================
   Shinobi Legacy: Remastered - THE AZURE SOVEREIGN (up100)
   A boss fight for the Rimuru clan's awakening line ("The Great Evolution").

   Boss     The Azure Sovereign, a slime-born demon-lord shinobi (original
            design): long pale-teal hair with one gold-ringed braid, a thin
            gold circlet with a crescent and a teal gem, glowing amber eyes,
            a high-collared black long coat with gold trim and filigree and a
            red lining, a white wrap shirt, a deep-teal sash, a blue gem
            brooch, slime droplets orbiting the shoulders, a glowing slime
            core in the chest, and Tidewyrm, a long dark sword with a gold
            crescent guard and a blue orb pommel. Phase 2 grows azure-black
            wings and a slime aura.
   Where    The Seven Pools Grotto (the rimuru clan site, far south): a
            Sovereign's Seal stands at its centre, ringed by seven pools.
   Gate     Rimuru clan, and any of: quest stage 2 (Great Sage) or later,
            evo >= 1, 300 Evolution Points, Demon Lord form / awakened,
            or level 25 (the Mythical awakening level). [E] at the seal.
   Moves    P1  Sovereign's Edge (Void Step teleport + 3-slash combo),
                Azure Slime Wave (jump it), Devour Vortex (pull, then bite;
                heals the boss if it lands), Mimicry (copies your last
                jutsu as a fan of bolts), Analysis Shell (adapts: -30% dmg
                for 6 s after a burst).
            P2  (50% HP, "Sovereign Ascendant": wings + aura) faster and
                harder, 4-slash combo, double waves, Seven Pools Deluge,
                Abyssal Feast (big vortex + radial slime bolts).
            Every special is telegraphed (>= .42 s) and ends in an attack
            window (the boss stands open, rim glow).
   Win      ck.rimuru.boss +1 per win until it reaches 3 (the Mythical
            awakening needs boss >= 3, so the Sovereign is the clan's boss
            trial). First win: ck.rimuru.ep +500, ryo, XP, clan XP, title
            "Heir of the Azure Throne", chakra ore and healing pills
            (claimed once). Rematches: a small EP / ryo / XP reward
            (20 min cooldown); past 3 the boss count stays put.
   Kill     window.__SLb100kill(e) is called first in onEnemyKilled, so the
            Sovereign never drops the generic rogue loot.
   Save     profile.ck.rimuru.b100 (additive); the game's own profile save.
   Off      window.__slB100 = false or localStorage slB100 = "0".
   Loaded from index.html as <script type="module" src="boss100.js?v=up100">.
   ============================================================ */
const W = typeof window !== "undefined" ? window : globalThis;
export const VER = "up100";
const now = () => (W.performance && W.performance.now ? W.performance.now() : Date.now());
const wall = () => Date.now();
const hyp = Math.hypot, TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const rnd = () => (S.rng ? S.rng() : Math.random());

/* ---------- config ---------- */
export const CFG = {
  name: "The Azure Sovereign", title: "Slime-born Demon Lord \u00b7 Seven Pools Grotto",
  site: [3, 159], R: 28, leave: 40, leaveT: 3, talkR: 3.2, build: 320, drop: 380,
  gate: { st: 2, evo: 1, ep: 300, lvl: 25 },
  hpMul: 10, dmgMul: 1.3, p2: .5, intro: 2.8, trans: 2.8,
  gcd: [3.4, 2.5], recover: { edge: [1.6, 1.1], wave: [1.2, .9], vortex: [1.8, 1.3], mimic: [1, .8], deluge: [1.4, 1.1], feast: [1.6, 1.2] },
  frac: { slash: [.09, .1], wave: [.13, .15], bite: [.18, .2], bolt: [.1, .11], pool: [.1, .1], step: [.12, .14] },
  first: { ryo: 1500, xp: 3500, cxp: 300, ep: 500, title: "Heir of the Azure Throne", items: [["chakraore", 3], ["healpill", 3]] },
  again: { ryo: 250, xp: 600, ep: 60, cd: 20 * 60 * 1000 },
  defJutsu: "rm_waterblade", bossCap: 3,
};
export const MOVES = {
  edge: "Sovereign's Edge", step: "Void Step", wave: "Azure Slime Wave", vortex: "Devour Vortex", mimic: "Mimicry",
  shell: "Analysis Shell", deluge: "Seven Pools Deluge", feast: "Abyssal Feast", ascend: "Sovereign Ascendant",
};
export const COL = { teal: 0x5fe3d6, azure: 0x3a9cff, deep: 0x0c1b33, gold: 0xe2b84a, amber: 0xffb02e, red: 0xa3162a, coat: 0x111218, shirt: 0xf2f0ea, sash: 0x1d6f73, gem: 0x2f7dff, blade: 0x1b1d26 };
const LINES = {
  intro: "\u201cSomething tasty walked into my pools. Let me find out what you are made of.\u201d",
  ascend: "\u201cYou taste... interesting. Let me show you what I have eaten.\u201d",
  win: "\u201cHa... so this is what it feels like to be devoured. Carry my crown well.\u201d",
  lose: "The Azure Sovereign sinks back into the pools.",
  left: "The Azure Sovereign loses interest and sinks back into the pools.",
};

/* ---------- context helpers (the game's own kit, through __SL2cctx) ---------- */
let _c = null, _cT = -1e9;
export function ctx() { const t = now(); if (!_c || t - _cT > 2000 || S.test) { try { _c = W.__SL2cctx ? W.__SL2cctx() : null; } catch (e) { _c = null; } _cT = t; } return _c; }
export const profile = () => (W.SL && W.SL.profile) || null;
export const game = () => (W.SL && W.SL.game) || null;
let _on = true, _onT = -1e9;
export function on() {
  if (W.__slB100 === false) return false;
  const t = now(); if (t - _onT < 1000 && !S.test) return _on; _onT = t;
  try { _on = !(W.localStorage && W.localStorage.getItem("slB100") === "0"); } catch (e) { _on = true; }
  return _on;
}
const T3 = () => { const c = ctx(); return (c && c.T3) || null; };
const bus = () => { const c = ctx(); return (c && c.bus) || null; };
const scene = () => { const g = game(); return (g && g.scene) || null; };
export function ground(x, z) { try { const c = ctx(); if (c && c.groundAt) return c.groundAt(x, z); } catch (e) {} return 0; }
function toast(text, kind) { try { const b = bus(); b && b.emit("toast", { text, kind: kind || "good" }); } catch (e) {} }
function sfx(n) { try { const c = ctx(); c && c.sfx && c.sfx[n] && c.sfx[n](); } catch (e) {} }
function shake(a) { try { const g = game(); g && g.shake && g.shake(a); } catch (e) {} }
function emit(x, y, z, o) { try { const g = game(), T = T3(); if (g && g.fx && g.fx.emit && T) g.fx.emit(new T.Vector3(x, y, z), o); } catch (e) {} }
function jfx() { const j = W.__slJfx2; try { return j && j.enabled && j.enabled() ? j : null; } catch (e) { return null; } }
function lowFx() { try { const s = W.SL; return !!(s && (s.isTouch || (s.settings && s.settings.quality === "low") || s.perfLevel === "low")); } catch (e) { return false; } }

/* ---------- state ---------- */
export const S = {
  booted: false, attached: false, test: false, rng: null, prof: null, game: null, frame: 0, lastT: 0, err: 0,
  site: null, fight: null, fx: [], lastJ: null, offBus: null, notifiedSig: "", stats: { fights: 0, wins: 0, losses: 0, built: 0, freed: 0, moves: {} },
};

/* ---------- save model (profile.ck.rimuru.b100, additive) ---------- */
export function blank() { return { v: 1, won: 0, wins: 0, tries: 0, firstAt: 0, lastWin: 0, best: 0, seen: 0 }; }
export function rim(prof) { prof = prof || profile(); return prof && prof.ck && prof.ck.rimuru && typeof prof.ck.rimuru === "object" ? prof.ck.rimuru : null; }
export function st(prof) {
  const r = rim(prof); if (!r) return null;
  let b = r.b100; if (!b || typeof b !== "object" || b.v !== 1) b = r.b100 = blank();
  for (const k of ["won", "wins", "tries", "firstAt", "lastWin", "best", "seen"]) b[k] = Number(b[k]) || 0;
  return b;
}
function save() { try { W.__SL2saveProfile && W.__SL2saveProfile(); } catch (e) {} }

/* ---------- gate: where the boss sits in the awakening line ---------- */
export function gate(prof) {
  prof = prof || profile();
  if (!prof || prof.clan !== "rimuru") return { ok: false, clan: false, why: "Only a Rimuru-blooded shinobi can wake the Sovereign." };
  const r = rim(prof); if (!r) return { ok: false, clan: true, why: "Your clan record is still loading." };
  const G = CFG.gate, lvl = Number(prof.level) || 1;
  const ok = !!prof.godmode || (r.st | 0) >= G.st || (r.evo | 0) >= G.evo || (r.ep | 0) >= G.ep || !!r.dl || !!r.awake || lvl >= G.lvl;
  return { ok, clan: true, why: ok ? "" : `The seal will not answer yet: finish the Great Sage quest, gather ${G.ep} Evolution Points (now ${r.ep | 0}) or reach level ${G.lvl}.` };
}

/* ---------- site: the Sovereign's Seal in the Seven Pools Grotto ---------- */
export function sitePos() {
  const c = ctx(); let p = CFG.site;
  try { if (c && c.rel) p = c.rel("rimuru", CFG.site[0], CFG.site[1]) || p; } catch (e) {}
  return { x: p[0], z: p[1], y: ground(p[0], p[1]) };
}
const GEO = {};
function geo(k, mk) { const T = T3(); if (!GEO[k] || GEO[k].T !== T) { GEO[k] = { g: mk(T), T }; } return GEO[k].g; }
function toon(T, c, o) { return new T.MeshToonMaterial(Object.assign({ color: c }, o || {})); }
function glowM(T, c, op, side) { return new T.MeshBasicMaterial({ color: c, transparent: true, opacity: op == null ? .8 : op, blending: T.AdditiveBlending, depthWrite: false, side: side || T.FrontSide }); }
function plainM(T, c, op, side) { return new T.MeshBasicMaterial({ color: c, transparent: true, opacity: op == null ? .8 : op, depthWrite: false, side: side || T.FrontSide }); }
function mesh(T, g, m, p, x, y, z) { const o = new T.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); if (p) p.add(o); return o; }
/* dispose what this module made (shared GEO geometries stay cached) */
function freeTree(o) {
  if (!o) return; try { o.parent && o.parent.remove(o); } catch (e) {}
  try { o.traverse((n) => { const ms = n.material ? (Array.isArray(n.material) ? n.material : [n.material]) : []; for (const m of ms) if (m && m.userData && m.userData.b100) { m.map && m.map.dispose && m.map.dispose(); m.dispose && m.dispose(); } if (n.geometry && n.geometry.userData && n.geometry.userData.b100own) n.geometry.dispose(); }); } catch (e) {}
  S.stats.freed++;
}
function tag(m) { m.userData = Object.assign(m.userData || {}, { b100: 1 }); return m; }
export function buildSite(T) {
  const G = new T.Group(); G.name = "b100Site";
  const stone = tag(toon(T, 0x3a4652)), crest = tag(glowM(T, COL.teal, .85)), pool = tag(plainM(T, 0x2bb7c4, .55, T.DoubleSide)), poolRim = tag(toon(T, 0x55626e));
  mesh(T, geo("plinth", (T) => new T.CylinderGeometry(1.1, 1.35, .5, 8)), stone, G, 0, .25, 0);
  mesh(T, geo("pillar", (T) => new T.CylinderGeometry(.42, .55, 1.6, 6)), stone, G, 0, 1.3, 0);
  const cr = mesh(T, geo("crest", (T) => new T.TorusGeometry(.38, .06, 6, 24)), crest, G, 0, 2.35, 0);
  const gem = mesh(T, geo("gem", (T) => new T.OctahedronGeometry(.22, 0)), tag(glowM(T, COL.azure, .95)), G, 0, 2.35, 0);
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * TAU, r = 7.5 + (i % 2) * 1.2;
    const p = mesh(T, geo("pool", (T) => new T.CircleGeometry(1, 20)), pool, G, Math.cos(a) * r, .07, Math.sin(a) * r); p.rotation.x = -Math.PI / 2; p.scale.setScalar(1.3 + (i % 3) * .3);
    const rr = mesh(T, geo("poolRim", (T) => new T.TorusGeometry(1, .09, 4, 20)), poolRim, G, Math.cos(a) * r, .08, Math.sin(a) * r); rr.rotation.x = -Math.PI / 2; rr.scale.setScalar(1.3 + (i % 3) * .3);
  }
  const ring = mesh(T, geo("siteRing", (T) => new T.RingGeometry(2.4, 2.7, 48)), tag(glowM(T, COL.teal, .5, T.DoubleSide)), G, 0, .08, 0); ring.rotation.x = -Math.PI / 2;
  const beam = mesh(T, geo("beam", (T) => new T.CylinderGeometry(.35, .6, 60, 10, 1, true)), tag(glowM(T, COL.teal, .22, T.DoubleSide)), G, 0, 30, 0);
  S.stats.built++;
  return { G, cr, gem, ring, beam };
}
function siteStep(pl, prof) {
  const T = T3(), sc = scene(); if (!T || !sc) return;
  const s = sitePos(), d = hyp(pl.pos.x - s.x, pl.pos.z - s.z), want = !!prof && prof.clan === "rimuru";
  if (want && d < CFG.build && !S.site) { S.site = buildSite(T); S.site.G.position.set(s.x, s.y, s.z); sc.add(S.site.G); }
  else if (S.site && (!want || d > CFG.drop)) { freeTree(S.site.G); S.site = null; }
  if (S.site) { const b = st(prof), g = gate(prof); S.site.beam.visible = !!g.ok && !(b && b.won) && !S.fight; S.site.ring.visible = !!g.ok && !S.fight; }
}
function siteAnim(t) { const s = S.site; if (!s) return; s.cr.rotation.y = t * .8; s.cr.rotation.x = Math.sin(t * .6) * .3; s.gem.rotation.y = -t * 1.3; s.gem.position.y = 2.35 + Math.sin(t * 2) * .08; s.ring.material.opacity = .35 + .2 * Math.sin(t * 3); }

/* ---------- the model: the game's character rig + an original costume ---------- */
export const LOOK = { body: "male", build: "athletic", face: "sharp", hairstyle: "long", hair: "#a6e8df", eyes: "#ffb02e", skin: "#f1dccb", outfit: "#f2f0ea", headband: "none" };
export function dress(T, m, opt) {
  opt = opt || {}; const P = m.parts || {}, add = [], keep = [];
  const M = {
    coat: tag(toon(T, COL.coat)), red: tag(toon(T, COL.red, { side: T.BackSide })), redF: tag(toon(T, COL.red)), gold: tag(toon(T, COL.gold, { emissive: 0x3a2a08 })),
    shirt: tag(toon(T, 0xe2e0d8)), sash: tag(toon(T, COL.sash)), gem: tag(glowM(T, COL.gem, .95)), blade: tag(toon(T, COL.blade)), edge: tag(glowM(T, COL.teal, .7)),
    grip: tag(toon(T, 0x241a2a)), orb: tag(glowM(T, 0x4aa6ff, .95)), amber: tag(glowM(T, COL.amber, .95)), hair: tag(toon(T, 0xa6e8df)), slime: tag(glowM(T, COL.teal, .55)), core: tag(glowM(T, COL.teal, .8)),
    wing: tag(toon(T, COL.deep, { side: T.DoubleSide })), wingE: tag(glowM(T, COL.teal, .45, T.DoubleSide)), aura: tag(glowM(T, COL.teal, .12)), sleeve: tag(toon(T, COL.coat)),
  };
  const box = (k, w, h, d) => geo("bx_" + k, (T) => new T.BoxGeometry(w, h, d));
  const to = P.torso, hips = P.hips, head = P.head;
  if (to) {
    mesh(T, box("back", .64, .72, .05), M.coat, to, 0, .34, -.18);                                 // coat back panel
    for (const s of [-1, 1]) {
      mesh(T, box("side", .13, .72, .36), M.coat, to, s * .265, .34, 0);                           // coat side panels (open front shows the shirt)
      mesh(T, box("lapel", .1, .5, .03), M.coat, to, s * .2, .42, .175).rotation.z = s * -.18;     // lapels
      mesh(T, box("trim", .02, .72, .02), M.gold, to, s * .155, .34, .19);                          // gold front trim
      mesh(T, box("shoulder", .2, .08, .4), M.coat, to, s * .29, .67, 0);                          // shoulders
      mesh(T, box("epaulet", .2, .02, .02), M.gold, to, s * .29, .71, .2);
    }
    mesh(T, box("wrap", .03, .44, .015), M.shirt, to, .02, .42, .168).rotation.z = .55;             // wrap-shirt fold
    mesh(T, box("sash", .62, .1, .35), M.sash, to, 0, .05, 0);                                       // deep-teal sash
    mesh(T, box("sashKnot", .1, .16, .05), M.sash, to, -.14, .0, .18);
    const colG = geo("collar", (T) => new T.CylinderGeometry(.2, .23, .26, 14, 1, true, Math.PI * .28, Math.PI * 1.44));
    const col = mesh(T, colG, M.coat, to, 0, .8, -.02); mesh(T, colG, M.red, col, 0, 0, 0).scale.setScalar(.97);   // high collar, red inside
    mesh(T, geo("collarRim", (T) => new T.CylinderGeometry(.205, .205, .03, 14, 1, true, Math.PI * .28, Math.PI * 1.44)), M.gold, col, 0, .13, 0);   // gold collar rim
    const br = mesh(T, geo("brooch", (T) => new T.OctahedronGeometry(.05, 0)), M.gem, to, 0, .64, .2); br.scale.set(1, 1.3, .6);
    mesh(T, geo("broochRing", (T) => new T.TorusGeometry(.06, .012, 4, 14)), M.gold, to, 0, .64, .195);
    const core = mesh(T, geo("core", (T) => new T.SphereGeometry(.05, 10, 8)), M.core, to, 0, .3, .17); keep.push(["core", core]);
    for (let i = 0; i < 4; i++) { const f = mesh(T, geo("filig", (T) => new T.TorusGeometry(.05, .008, 4, 10)), M.gold, to, (i % 2 ? -.12 : .12), .2 + (i >> 1) * .3, -.21); f.rotation.y = Math.PI; }
    const fd = mesh(T, geo("filigD", (T) => new T.OctahedronGeometry(.04, 0)), M.gold, to, 0, .35, -.21); fd.scale.set(1, 1.6, .3);
  }
  if (hips) {
    const skG = geo("skirt", (T) => new T.CylinderGeometry(.31, .5, .86, 18, 1, true, Math.PI * .3, Math.PI * 1.4));
    const sk = mesh(T, skG, M.coat, hips, 0, -.4, 0); mesh(T, skG, M.red, sk, 0, 0, 0).scale.set(.97, 1, .97);  // long coat tails, red lining
    mesh(T, geo("hem", (T) => new T.CylinderGeometry(.497, .503, .045, 18, 1, true, Math.PI * .3, Math.PI * 1.4)), M.gold, sk, 0, -.41, 0);   // gold hem band
    for (const s of [-1, 1]) { const tr = mesh(T, box("skTrim", .02, .86, .02), M.gold, sk, 0, 0, 0); const a = Math.PI * .3 + (s > 0 ? 0 : Math.PI * 1.4); tr.position.set(Math.sin(a) * .41, 0, Math.cos(a) * .41); tr.rotation.z = Math.sin(a) * .2; }
    for (let i = 0; i < 3; i++) { const a = Math.PI * (.8 + i * .2); const f = mesh(T, geo("filigS", (T) => new T.OctahedronGeometry(.045, 0)), M.gold, sk, Math.sin(a) * .47, -.3, Math.cos(a) * .47); f.scale.set(1, 1.8, .3); f.lookAt(0, -.3, 0); }
  }
  for (const k of ["armL", "armR"]) {
    const a = P[k]; if (!a) continue;
    a.sh && mesh(T, box("slvU", .27, .36, .27), M.sleeve, a.sh, 0, -.12, 0);
    if (a.el) { mesh(T, box("slvL", .25, .28, .25), M.sleeve, a.el, 0, -.13, 0); const cf = mesh(T, geo("cuff", (T) => new T.TorusGeometry(.13, .02, 4, 14)), M.gold, a.el, 0, -.27, 0); cf.rotation.x = Math.PI / 2; mesh(T, box("cuffR", .24, .03, .24), M.redF, a.el, 0, -.29, 0); }
  }
  if (head) {
    const ci = mesh(T, geo("circlet", (T) => new T.TorusGeometry(.262, .012, 4, 28)), M.gold, head, 0, .19, .0); ci.rotation.x = Math.PI / 2 - .12;
    const cres = mesh(T, geo("crescent", (T) => new T.TorusGeometry(.055, .012, 4, 12, Math.PI)), M.gold, head, 0, .23, .262); cres.rotation.z = 0;
    const cg = mesh(T, geo("cgem", (T) => new T.OctahedronGeometry(.028, 0)), M.gem, head, 0, .205, .27); cg.scale.set(1, 1.4, .6);
    for (const s of [-1, 1]) { const e = mesh(T, geo("eyeGlow", (T) => new T.SphereGeometry(.03, 8, 6)), M.amber, head, s * .09, .07, .245); e.scale.set(1.2, 1.4, .5); keep.push(["eye", e]); }
    let prev = head, y = -.02, z = -.24;                                                                // the gold-ringed braid
    const braid = new T.Group(); braid.position.set(0, .0, -.2); head.add(braid);
    for (let i = 0; i < 7; i++) { const r = .07 - i * .006; const b = mesh(T, geo("braid" + i, (T) => new T.SphereGeometry(r, 8, 6)), M.hair, braid, 0, -i * .12, -i * .02); b.scale.set(1, 1.3, 1); if (i === 2 || i === 4 || i === 6) { const rg = mesh(T, geo("braidRing", (T) => new T.TorusGeometry(.055, .012, 4, 12)), M.gold, braid, 0, -i * .12 - .06, -i * .02); rg.rotation.x = Math.PI / 2; } }
    keep.push(["braid", braid]); void prev; void y; void z;
  }
  const hand = P.armR && (P.armR.el || P.armR.sh);
  if (hand) {                                                                                          // Tidewyrm: dark blade, gold crescent guard, blue orb
    const sw = new T.Group(); sw.position.set(0, -.34, .03); sw.rotation.x = -1.25; hand.add(sw);
    mesh(T, geo("grip", (T) => new T.CylinderGeometry(.024, .026, .24, 8)), M.grip, sw, 0, 0, 0);
    mesh(T, geo("orb", (T) => new T.SphereGeometry(.045, 10, 8)), M.orb, sw, 0, -.15, 0);
    const gd = mesh(T, geo("guard", (T) => new T.TorusGeometry(.11, .022, 6, 18, Math.PI)), M.gold, sw, 0, .13, 0); gd.rotation.z = Math.PI;
    mesh(T, box("blade", .055, 1.2, .014), M.blade, sw, 0, .74, 0);
    mesh(T, box("bladeEdge", .008, 1.16, .016), M.edge, sw, .03, .74, 0);
    const tip = mesh(T, geo("tip", (T) => new T.ConeGeometry(.039, .14, 4)), M.blade, sw, 0, 1.41, 0); tip.scale.set(1, 1, .26);
    keep.push(["sword", sw]);
  }
  const slime = new T.Group(); slime.position.y = 1.62; m.root.add(slime);                            // slime droplets orbiting the shoulders
  for (let i = 0; i < 5; i++) { const d = mesh(T, geo("drop", (T) => new T.SphereGeometry(.06, 8, 6)), M.slime, slime, 0, 0, 0); d.userData.k = i; }
  keep.push(["slime", slime]);
  const wings = new T.Group(); wings.visible = false; if (to) { wings.position.set(0, .55, -.22); to.add(wings); } else m.root.add(wings);
  const wshape = (() => { const s = new T.Shape(); s.moveTo(0, 0); s.lineTo(.5, .45); s.lineTo(1.2, .95); s.lineTo(1.55, .7); s.lineTo(1.3, .35); s.lineTo(1.5, .05); s.lineTo(1.1, -.15); s.lineTo(1.2, -.5); s.lineTo(.7, -.35); s.lineTo(.55, -.75); s.lineTo(.25, -.3); s.lineTo(0, -.12); s.lineTo(0, 0); return s; })();
  const wg = geo("wing", (T) => new T.ExtrudeGeometry(wshape, { depth: .02, bevelEnabled: false }));
  for (const s of [-1, 1]) { const w = mesh(T, wg, M.wing, wings, s * .08, 0, 0); w.scale.set(s, 1, 1); w.rotation.y = s * -.35; const e = mesh(T, wg, M.wingE, w, 0, 0, -.03); e.scale.setScalar(1.05); }
  keep.push(["wings", wings]);
  const aura = mesh(T, geo("aura", (T) => new T.SphereGeometry(1, 16, 12)), M.aura, m.root, 0, 1.15, 0); aura.scale.set(1.15, 1.45, 1.15); aura.visible = false; keep.push(["aura", aura]);
  const K = {}; for (const [k, o] of keep) { if (k === "eye") (K.eyes = K.eyes || []).push(o); else K[k] = o; }
  K.mats = M; void add; void opt;
  return K;
}
export function buildModel(T, c, outline) {
  let m = null;
  try { m = c.buildCharacter(LOOK, { outline: !!outline, npc: true, mask: false, scale: 1.14 }); } catch (e) { m = null; }
  if (!m || !m.root) return null;
  m.b100 = dress(T, m);
  return m;
}
/* per-frame costume animation (droplets orbit, core pulses, wings flap, aura) */
export function animModel(K, t, F) {
  if (!K) return;
  try {
    const p2 = F && F.phase === 2, open = F && F.openT > 0;
    if (K.slime) { K.slime.rotation.y = t * (p2 ? 2.2 : 1.4); for (const d of K.slime.children) { const k = d.userData.k || 0, a = k / 5 * TAU; d.position.set(Math.cos(a) * .55, Math.sin(t * 3 + k) * .08, Math.sin(a) * .55); d.scale.setScalar(.85 + .25 * Math.sin(t * 4 + k * 1.7)); } }
    if (K.core) { K.core.scale.setScalar(1 + .3 * Math.sin(t * 5)); K.core.material.opacity = open ? .35 : .8; }
    if (K.braid) K.braid.rotation.x = Math.sin(t * 2.1) * .12 + .15;
    if (K.eyes) for (const e of K.eyes) e.material.opacity = p2 ? 1 : .85;
    if (K.wings) { const g = F ? clamp(F.wingK || 0, 0, 1) : 0; K.wings.visible = g > .01; K.wings.scale.setScalar(Math.max(.01, g)); for (const w of K.wings.children) w.rotation.z = Math.sin(t * 3.4) * .18 * g; }
    if (K.aura) { const g = F ? clamp(F.wingK || 0, 0, 1) : 0; K.aura.visible = g > .01; K.aura.material.opacity = (.08 + .06 * Math.sin(t * 6)) * g; }
    if (K.mats && K.mats.edge) K.mats.edge.opacity = open ? .25 : (p2 ? .95 : .7);
  } catch (e) {}
}

/* ---------- transient fx (owned + disposed here) ---------- */
function fxAdd(o, life, upd) { const sc = scene(); if (!o) return null; if (sc) sc.add(o); const f = { o, life, t: 0, upd }; S.fx.push(f); return f; }
function fxStep(dt) { for (let i = S.fx.length - 1; i >= 0; i--) { const f = S.fx[i]; f.t += dt; try { f.upd && f.upd(f.o, f.t, dt); } catch (e) {} if (f.t >= f.life) { freeTree(f.o); S.fx.splice(i, 1); } } }
function fxClear() { for (const f of S.fx) freeTree(f.o); S.fx.length = 0; }
function ringFx(x, z, r0, r1, col, life, op) {
  const T = T3(); if (!T) return null; const m = new T.Mesh(geo("ringU", (T) => new T.RingGeometry(.86, 1, 48)), tag(glowM(T, col, op == null ? .8 : op, T.DoubleSide)));
  m.rotation.x = -Math.PI / 2; m.position.set(x, ground(x, z) + .1, z); m.scale.setScalar(r0);
  return fxAdd(m, life, (o, t) => { const k = t / life; o.scale.setScalar(r0 + (r1 - r0) * k); o.material.opacity = (op == null ? .8 : op) * (1 - k); });
}

/* telegraphed hazards: circles (and wedges) that fill up, then hit */
function hurt(frac, from, kind, knock) {
  const g = game(), pl = g && g.player; if (!pl || pl.dead) return false;
  const F = S.fight, mul = F && F.phase === 2 ? 1.1 : 1, dmg = Math.max(1, (pl.maxHp || 100) * frac * mul);
  const src = from && from.pos ? from : { pos: from || pl.pos, team: "enemy" };
  const hp0 = pl.hp;
  try { const c = ctx(); if (c && c.applyHit) { c.applyHit(g, pl, { dmg, from: src, kind: kind || "jutsu", knock: knock == null ? 5 : knock }); } else pl.hp = Math.max(0, (pl.hp || 0) - dmg); } catch (e) { pl.hp = Math.max(0, (pl.hp || 0) - dmg); }
  if (F) { F.hits = (F.hits || 0) + 1; F.dealt = (F.dealt || 0) + Math.max(0, hp0 - pl.hp); }
  return true;
}
export function tele(x, z, r, delay, frac, col, opt) {
  opt = opt || {}; const T = T3(); let m = null, fill = null;
  if (T && scene()) {
    m = new T.Mesh(geo("teleRing", (T) => new T.RingGeometry(.9, 1, 40)), tag(glowM(T, col || COL.teal, .85, T.DoubleSide))); m.rotation.x = -Math.PI / 2; m.position.set(x, ground(x, z) + .1, z); m.scale.setScalar(r);
    fill = new T.Mesh(geo("teleFill", (T) => new T.CircleGeometry(1, 32)), tag(plainM(T, col || COL.teal, .22, T.DoubleSide))); fill.position.z = .01; fill.scale.setScalar(.05); m.add(fill);
    scene().add(m);
  }
  const t = { x, z, r, t: 0, delay, frac, m, fill, cb: opt.cb || null, jump: !!opt.jump, kind: opt.kind || "pool" };
  S.fight && S.fight.teles.push(t); return t;
}
function teleStep(F, dt, pl) {
  for (let i = F.teles.length - 1; i >= 0; i--) {
    const t = F.teles[i]; t.t += dt; const k = clamp(t.t / t.delay, 0, 1);
    if (t.m) { t.m.material.opacity = .45 + .45 * Math.abs(Math.sin(t.t * 10)); if (t.fill) t.fill.scale.setScalar(Math.max(.05, k)); }
    if (t.t >= t.delay) {
      const inside = pl && !pl.dead && hyp(pl.pos.x - t.x, pl.pos.z - t.z) < t.r;
      if (inside) hurt(t.frac, { x: t.x, y: pl.pos.y, z: t.z }, "jutsu", 6);
      emit(t.x, ground(t.x, t.z) + .4, t.z, { n: lowFx() ? 8 : 18, color: COL.teal, color2: COL.azure, speed: 5, up: 3, life: .6, size: .6 });
      ringFx(t.x, t.z, t.r * .4, t.r * 1.2, COL.teal, .35, .7);
      try { t.cb && t.cb(inside); } catch (e) {}
      if (t.m) freeTree(t.m); F.teles.splice(i, 1);
    }
  }
}
function wedge(e, r, ang, delay, col) {
  const T = T3(); if (!T || !scene()) return null;
  const g = new T.CircleGeometry(r, 18, -ang / 2, ang); g.userData.b100own = 1;
  const m = new T.Mesh(g, tag(plainM(T, col || COL.amber, .45, T.DoubleSide))); m.rotation.x = -Math.PI / 2;
  const holder = new T.Group(); holder.add(m); m.rotation.z = -Math.PI / 2;
  holder.position.set(e.pos.x, ground(e.pos.x, e.pos.z) + .09, e.pos.z); holder.rotation.y = e.yaw;
  return fxAdd(holder, delay, (o, t) => { m.material.opacity = .25 + .45 * (t / delay); });
}

/* ---------- the fight ---------- */
export function plLevel(prof) { return Math.max(1, Number((prof || profile() || {}).level) || 1); }
export function bossLevel(prof) { return Math.max(25, plLevel(prof) + 2); }
function inArena(F, x, z, pad) { return hyp(x - F.cx, z - F.cz) < CFG.R - (pad || 0); }
function clampArena(F, p, pad) { const dx = p.x - F.cx, dz = p.z - F.cz, d = hyp(dx, dz), R = CFG.R - (pad || 1); if (d > R) { p.x = F.cx + dx / d * R; p.z = F.cz + dz / d * R; } }

export function start(force) {
  const g = game(), c = ctx(), prof = profile(), pl = g && g.player, T = T3();
  if (!g || !c || !c.Enemy || !pl || !prof || !T) return "not ready";
  if (S.fight) return "already fighting";
  const G = gate(prof); if (!G.ok && !force) { toast(G.why, "warn"); return G.why; }
  const s = sitePos(), lvl = bossLevel(prof);
  let dx = s.x - pl.pos.x, dz = s.z - pl.pos.z, d = hyp(dx, dz) || 1; dx /= d; dz /= d;
  const sx = s.x + dx * 5, sz = s.z + dz * 5;
  let e = null;
  try { e = new c.Enemy(g, { kind: "rogue", home: new T.Vector3(sx, 0, sz), level: lvl, outline: g.quality === "high" }); } catch (err) { return "could not spawn"; }
  const m = buildModel(T, c, g.quality === "high");
  if (m) {                                                                                         // swap in the Sovereign's model (keeps tag + bar)
    try { const old = e.model; old && old.root && old.root.parent && old.root.parent.remove(old.root);
      e.tag && e.tag.parent && e.tag.parent.remove(e.tag); e.hpBar && e.hpBar.bg && e.hpBar.bg.parent && e.hpBar.bg.parent.remove(e.hpBar.bg);
      e.model = m; g.scene.add(m.root); e.hpBar && m.root.add(e.hpBar.bg); } catch (err) {}
  }
  e.adminSpawn = true; e.ckBoss = true; e.isQuestBoss = true; e.b100 = true; e.musicBoss = true;
  e.name = CFG.name; e.level = lvl;
  const testMul = prof.ck && prof.ck.bossTest ? .1 : 1;
  e.maxHp = e.hp = Math.max(50, Math.round(e.maxHp * CFG.hpMul * testMul));
  e.dmg = (e.dmg || 10) * CFG.dmgMul; e.speed = (e.speed || 5.2) * 1.08; e.radius = .55; e.aggro = true;
  e.yaw = Math.atan2(pl.pos.x - sx, pl.pos.z - sz);
  try { e.tag = c.textSprite ? c.textSprite("\u2726 " + CFG.name + " \u00b7 Lv " + lvl, { color: "#7ff0e4", size: 30 }) : null; if (e.tag && e.model && e.model.root) { e.tag.position.y = 2.75; e.model.root.add(e.tag); } if (e.hpBar && e.hpBar.bg) e.hpBar.bg.position.y = 2.43; } catch (err) {}
  const F = S.fight = {
    e, prof, cx: s.x, cz: s.z, t: 0, phase: 1, introT: CFG.intro, transT: 0, wingK: 0, openT: 0, gcd: 1.2, busy: null, last: "", used: {}, teles: [],
    hpLog: [], hits: 0, dealt: 0, outT: 0, ended: null, won: false, startedAt: wall(), shellT: 0, vortex: null, wave: [], bolts: [], seenJ: [],
  };
  e.introT = 0; e.invulnT = CFG.intro;
  if (e.model && e.model.root) e.model.root.scale.setScalar(.01);
  hook(e, F);
  try { g.enemies.push(e); } catch (err) {}
  const b = st(prof); if (b) { b.tries++; b.seen = 1; }
  S.stats.fights++;
  try { c.bus && c.bus.emit("bossIntro", { name: CFG.name, title: CFG.title }); } catch (err) {}
  sfx("boss"); shake(.6); toast(LINES.intro, "info");
  try { W.SLHud && W.SLHud.target && W.SLHud.target.show({ name: CFG.name, level: lvl, hp: e.hp, maxHp: e.maxHp, title: CFG.title, kind: "boss" }, { ttl: 4 }); } catch (err) {}
  emit(sx, ground(sx, sz) + .5, sz, { n: 70, color: COL.teal, color2: COL.azure, speed: 6, up: 4, life: 1.2, size: 1 });
  ringFx(sx, sz, .5, 7, COL.teal, 1.2, .8);
  return "ok";
}

/* the boss drives its own fight: per-instance update, in step with the game's enemy loop */
function hook(e, F) {
  const base = e.update.bind(e);
  e.b100base = base;
  e.update = function (dt) {
    if (S.fight !== F || F.ended) { try { base(dt); } catch (x) {} return; }
    try { step(F, dt); } catch (x) { if (!S.err++) console.warn("boss100", x); }
    if (e.dead) { try { base(dt); } catch (x) {} return; }
    if (F.busy || F.introT > 0 || F.transT > 0 || F.openT > 0) busyUpdate(e, F, dt);
    else { try { base(dt); } catch (x) {} }
    clampArena(F, e.pos, 1.2);
  };
}
function busyUpdate(e, F, dt) {
  e.t += dt; e.invulnT = Math.max(0, (e.invulnT || 0) - dt); e.stunT = 0; e.atkCD = Math.max(e.atkCD || 0, .6);
  try { const r = Math.max(0, e.hp / e.maxHp), hb = e.hpBar; if (hb) { hb.fg.scale.x = Math.max(.001, r); hb.fg.position.x = -(1 - r) / 2; e.game && e.game.camera && hb.bg.quaternion.copy(e.game.camera.quaternion); hb.bg.visible = !e.dead; } } catch (x) {}
  const v = F.mv || { x: 0, z: 0 }; e.speedNow = hyp(v.x, v.z);
  try { e.physics(dt, v.x, v.z); } catch (x) { e.pos.x += v.x * dt; e.pos.z += v.z * dt; }
  F.mv = null;
}
function pose(e, state, t) { if (e.state !== state) { e.state = state; e.hitDone = false; } if (t != null) e.t = t; }

export function step(F, dt) {
  const g = game(), pl = g && g.player, e = F.e; if (!pl || !e) return;
  F.t += dt; fxStep(dt); teleStep(F, dt, pl); boltStep(F, dt, pl);
  animModel(e.model && e.model.b100, F.t, F);
  if (e.dead) { if (!F.won) victory(F); return; }
  // hp log for the Analysis Shell trigger
  F.hpLog.push([F.t, e.hp]); while (F.hpLog.length && F.hpLog[0][0] < F.t - 6) F.hpLog.shift();
  if (F.introT > 0) {
    F.introT -= dt; const k = clamp(1 - F.introT / CFG.intro, 0, 1);
    if (e.model && e.model.root) e.model.root.scale.setScalar(Math.max(.01, Math.min(1, k * 1.25)));
    e.faceTo(pl.pos.x, pl.pos.z, dt * 5); pose(e, "cast", F.t);
    if (F.introT <= 0 && e.model && e.model.root) e.model.root.scale.setScalar(1);
    return;
  }
  if (F.phase === 1 && e.hp <= e.maxHp * CFG.p2) { ascend(F, pl); }
  if (F.transT > 0) {
    F.transT -= dt; F.wingK = clamp(1 - F.transT / CFG.trans, 0, 1); e.invulnT = Math.max(e.invulnT, .2);
    pose(e, "block", .2); e.faceTo(pl.pos.x, pl.pos.z, dt * 4);
    if (F.transT <= 0) { F.wingK = 1; F.gcd = .8; }
    return;
  }
  if (F.shellT > 0) { F.shellT -= dt; e.armor = .3; if (F.shell) F.shell.rotation.y += dt * 1.6; if (F.shellT <= 0) shellOff(F); }
  if (F.openT > 0) { F.openT -= dt; pose(e, "stunned", F.t); return; }
  if (F.busy) { const b = F.busy; b.t += dt; let fin = false; try { fin = b.run(b, dt, pl, F, e); } catch (x) { fin = true; } if (fin) { F.busy = null; F.openT = b.recover || 0; F.gcd = CFG.gcd[F.phase - 1] * (.85 + rnd() * .3); } return; }
  F.gcd -= dt;
  if (F.shellT <= 0 && burst(F) && !(F.used.shell > F.t - 14)) { shellOn(F); }
  if (F.gcd <= 0) { const id = pick(F, pl, e); if (id) begin(F, id, pl, e); }
}
function burst(F) { if (F.hpLog.length < 2) return false; return (F.hpLog[0][1] - F.e.hp) > F.e.maxHp * .12; }

/* ---------- move picker ---------- */
export function pick(F, pl, e) {
  const d = hyp(pl.pos.x - e.pos.x, pl.pos.z - e.pos.z), p2 = F.phase === 2, W8 = [];
  const add = (id, w) => { if (w > 0 && id !== F.last) W8.push([id, w]); };
  add("edge", d < 8 ? 3 : 1.6);
  add("wave", d < 12 ? 2 : 1.2);
  add("vortex", !p2 && d < 15 ? (d < 3 ? 1.4 : 2) : 0);
  add("mimic", d >= 5 ? 2.2 : .8);
  if (p2) { add("deluge", 2.2); add("feast", d < 16 ? 2 : .6); }
  // never let one move go unused for too long (all moves are seen in a fight)
  for (const x of W8) if (!F.used[x[0]]) x[1] *= 1.6;
  let sum = 0; for (const x of W8) sum += x[1]; let r = rnd() * sum;
  for (const x of W8) { r -= x[1]; if (r <= 0) return x[0]; }
  return W8.length ? W8[W8.length - 1][0] : "edge";
}
export function begin(F, id, pl, e) {
  const p = F.phase - 1, R = CFG.recover[id] ? CFG.recover[id][p] : 1;
  const B = { id, t: 0, k: 0, recover: R, run: RUN[id] };
  F.busy = B; F.last = id; F.used[id] = F.t; S.stats.moves[id] = (S.stats.moves[id] || 0) + 1;
  if (B.run && B.run.init) B.run.init(B, pl, F, e);
  return B;
}
const facing = (e, pl, k) => { const fx = Math.sin(e.yaw), fz = Math.cos(e.yaw), dx = pl.pos.x - e.pos.x, dz = pl.pos.z - e.pos.z, d = hyp(dx, dz) || 1; return (dx * fx + dz * fz) / d > (k == null ? .35 : k); };
const airborne = (pl) => { const gy = ground(pl.pos.x, pl.pos.z); return (pl.pos.y - gy) > .55 || pl.grounded === false; };
export const RUN = {
  /* Sovereign's Edge: Void Step behind you when far, then a 3 (4) slash combo. Telegraph: amber wedge. */
  edge: Object.assign(function (B, dt, pl, F, e) {
    const p2 = F.phase === 2, tele_ = p2 ? .42 : .55, n = p2 ? 4 : 3, frac = CFG.frac.slash[F.phase - 1];
    if (B.stage === "vanish") {
      pose(e, "dodge", B.t); if (e.model) e.model.root.visible = B.t < .2;
      if (B.t >= .45) {
        const a = (pl.yaw != null ? pl.yaw : 0) + Math.PI, x = pl.pos.x + Math.sin(a) * 2.6, z = pl.pos.z + Math.cos(a) * 2.6;
        B.to = { x, z }; clampArena(F, B.to, 2); B.stage = "mark"; B.t = 0;
        B.mark = tele(B.to.x, B.to.z, 1.6, .5, CFG.frac.step[F.phase - 1], COL.azure, { kind: "step" });
      }
      return false;
    }
    if (B.stage === "mark") { if (B.t >= .5) { e.pos.x = B.to.x; e.pos.z = B.to.z; e.yaw = Math.atan2(pl.pos.x - e.pos.x, pl.pos.z - e.pos.z); if (e.model) e.model.root.visible = true; emit(e.pos.x, e.pos.y + 1, e.pos.z, { n: 30, color: COL.teal, color2: 0x101820, speed: 5, life: .5, size: .7 }); B.stage = "combo"; B.t = 0; B.i = 0; } return false; }
    // combo
    if (B.i >= n) return true;
    if (!B.wOn) { B.wOn = 1; e.faceTo(pl.pos.x, pl.pos.z, 1); wedge(e, 3.4, Math.PI * .6, tele_, COL.amber); B.wT = 0; }
    B.wT += dt;
    if (B.hit && B.wT < tele_ + .15) F.mv = { x: Math.sin(e.yaw) * 12, z: Math.cos(e.yaw) * 12 };   // the lunge
    if (B.wT < tele_) { pose(e, "heavy", Math.min(.29, B.wT)); e.faceTo(pl.pos.x, pl.pos.z, dt * 2.5); return false; }
    if (!B.hit) {
      B.hit = 1; pose(e, B.i % 2 ? "light2" : "light1", 0); sfx("swing");
      const d = hyp(pl.pos.x - e.pos.x, pl.pos.z - e.pos.z);
      if (d < 3.4 + 1.2 && facing(e, pl, .3)) hurt(frac, e, "melee", 7);
      emit(e.pos.x + Math.sin(e.yaw) * 1.6, e.pos.y + 1.1, e.pos.z + Math.cos(e.yaw) * 1.6, { n: 14, color: COL.teal, color2: COL.amber, speed: 6, life: .3, size: .5 });
      try { const j = jfx(); j && j.impact && j.impact(game(), j.palette ? j.palette("rm_waterblade") : null, "blade", e.pos.x + Math.sin(e.yaw) * 1.8, e.pos.y + 1.1, e.pos.z + Math.cos(e.yaw) * 1.8, 1.2, 0); } catch (x) {}
      return false;
    }
    if (B.wT > tele_ + .2) { B.i++; B.wOn = 0; B.hit = 0; }
    return false;
  }, { init(B, pl, F, e) { const d = hyp(pl.pos.x - e.pos.x, pl.pos.z - e.pos.z); B.stage = d > 4.2 ? "vanish" : "combo"; B.i = 0; if (B.stage === "vanish") { emit(e.pos.x, e.pos.y + 1, e.pos.z, { n: 26, color: 0x101820, color2: COL.teal, speed: 4, life: .5, size: .7 }); sfx("poof"); } } }),

  /* Azure Slime Wave: a ground ring wave rolls out from the boss. Jump over it. P2: two waves. */
  wave: Object.assign(function (B, dt, pl, F, e) {
    const p2 = F.phase === 2, wind = p2 ? .75 : .9;
    if (B.t < wind) { pose(e, "heavy", Math.min(.29, B.t)); if (!B.tel) { B.tel = ringFx(e.pos.x, e.pos.z, 3, 1.2, COL.teal, wind, .9); } return false; }
    if (!B.n) { B.n = 1; pose(e, "heavy", .32); sfx("boom"); shake(.4); spawnWave(F, e); }
    if (p2 && B.n === 1 && B.t > wind + .7) { B.n = 2; spawnWave(F, e); sfx("boom"); }
    return B.t > wind + (p2 ? 1.1 : .5);
  }, { init() {} }),

  /* Devour Vortex: pull toward the boss for 1.8 s, then a bite at the core (heals the boss on a hit). */
  vortex: Object.assign(function (B, dt, pl, F, e) { return vortexRun(B, dt, pl, F, e, false); }, { init(B, pl, F, e) { vortexInit(B, F, e, false); } }),
  feast: Object.assign(function (B, dt, pl, F, e) { return vortexRun(B, dt, pl, F, e, true); }, { init(B, pl, F, e) { vortexInit(B, F, e, true); } }),

  /* Mimicry: the boss tastes your last jutsu and throws it back as a fan of bolts. */
  mimic: Object.assign(function (B, dt, pl, F, e) {
    const p2 = F.phase === 2;
    if (B.t < .8) { pose(e, "cast", B.t); e.faceTo(pl.pos.x, pl.pos.z, dt * 4); return false; }
    if (!B.fired) {
      B.fired = 1; pose(e, "throw", 0);
      const n = p2 ? 5 : 3, spread = p2 ? .5 : .32, base = Math.atan2(pl.pos.x - e.pos.x, pl.pos.z - e.pos.z);
      const vol = volley(); for (let i = 0; i < n; i++) { const a = base + (i - (n - 1) / 2) * (spread / Math.max(1, (n - 1) / 2)); fireBolt(F, e, a, B.jid, CFG.frac.bolt[F.phase - 1], 17, null, vol); }
      sfx("fire");
    }
    return B.t > 1.1;
  }, { init(B, pl, F, e) {
    const c = ctx(), J = (c && c.JUTSU) || {}; let id = S.lastJ && J[S.lastJ] && !J[S.lastJ].phys ? S.lastJ : CFG.defJutsu;
    if (!J[id]) id = CFG.defJutsu; B.jid = id; const nm = (J[id] && J[id].name) || "Water Blade";
    if (F.seenJ.indexOf(id) < 0) F.seenJ.push(id);
    showSay(F, "Mimic \u00b7 " + nm, "#9ff0ff"); toast("\ud83d\udd0d The Sovereign tastes your technique: " + nm, "warn");
  } }),

  /* Seven Pools Deluge (P2): seven pools open under and around you, one after another. */
  deluge: Object.assign(function (B, dt, pl, F, e) {
    pose(e, "cast", B.t); e.faceTo(pl.pos.x, pl.pos.z, dt * 3);
    if (!B.done) {
      B.done = 1; const cx = pl.pos.x, cz = pl.pos.z;
      for (let i = 0; i < 7; i++) {
        const a = i === 0 ? 0 : (i - 1) / 6 * TAU + rnd() * .4, r = i === 0 ? 0 : 3.4 + rnd() * 2.6;
        const p = { x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r }; clampArena(F, p, 2);
        tele(p.x, p.z, 2.4, .95 + i * .16, CFG.frac.pool[F.phase - 1], COL.azure, { kind: "pool" });
      }
      sfx("spiral");
    }
    return B.t > 2.2;
  }, { init() {} }),
};
function spawnWave(F, e) {
  const T = T3(); const w = { x: e.pos.x, z: e.pos.z, r: 1, v: F.phase === 2 ? 11 : 10, max: 18, hit: false, m: null };
  if (T && scene()) { w.m = new T.Mesh(geo("waveRing", (T) => new T.RingGeometry(.88, 1, 64)), tag(glowM(T, COL.teal, .75, T.DoubleSide))); w.m.rotation.x = -Math.PI / 2; w.m.position.set(w.x, ground(w.x, w.z) + .25, w.z); scene().add(w.m);
    const crest = new T.Mesh(geo("waveCrest", (T) => new T.TorusGeometry(1, .035, 4, 64)), tag(glowM(T, 0xdffcff, .7))); crest.rotation.x = 0; w.m.add(crest); }
  F.wave.push(w);
}
function waveStep(F, dt, pl) {
  for (let i = F.wave.length - 1; i >= 0; i--) {
    const w = F.wave[i]; w.r += w.v * dt;
    if (w.m) { w.m.scale.setScalar(w.r); w.m.material.opacity = .75 * (1 - w.r / w.max) + .15; }
    if (!w.hit && pl && !pl.dead) { const d = hyp(pl.pos.x - w.x, pl.pos.z - w.z); if (Math.abs(d - w.r) < .9 && !airborne(pl)) { w.hit = true; hurt(CFG.frac.wave[F.phase - 1], { x: w.x, y: pl.pos.y, z: w.z }, "jutsu", 9); } }
    if (w.r >= w.max) { if (w.m) freeTree(w.m); F.wave.splice(i, 1); }
  }
}
function vortexInit(B, F, e, big) {
  const T = T3(); B.big = big; B.R = big ? 11 : 9; B.core = big ? 3.2 : 2.8; B.pull = big ? 5.5 : (F.phase === 2 ? 5.2 : 4.2); B.dur = big ? 2 : 1.8;
  B.x = e.pos.x; B.z = e.pos.z; showSay(F, big ? MOVES.feast : MOVES.vortex, "#7ff0e4");
  if (T && scene()) {
    const G = new T.Group(); G.position.set(B.x, ground(B.x, B.z) + .12, B.z);
    const disk = new T.Mesh(geo("vDisk", (T) => new T.CircleGeometry(1, 40)), tag(plainM(T, 0x0d3b46, .35, T.DoubleSide))); disk.rotation.x = -Math.PI / 2; disk.scale.setScalar(B.R); G.add(disk);
    const edge = new T.Mesh(geo("vEdge", (T) => new T.RingGeometry(.95, 1, 48)), tag(glowM(T, COL.teal, .7, T.DoubleSide))); edge.rotation.x = -Math.PI / 2; edge.scale.setScalar(B.R); G.add(edge);
    const core = new T.Mesh(geo("vCore", (T) => new T.RingGeometry(.8, 1, 32)), tag(glowM(T, 0xff5a7a, .85, T.DoubleSide))); core.rotation.x = -Math.PI / 2; core.position.y = .02; core.scale.setScalar(B.core); G.add(core);
    for (let i = 0; i < 3; i++) { const arm = new T.Mesh(geo("vArm", (T) => new T.TorusGeometry(1, .05, 4, 32, Math.PI * .9)), tag(glowM(T, i % 2 ? COL.azure : COL.teal, .6))); arm.rotation.x = -Math.PI / 2; arm.rotation.z = i / 3 * TAU; arm.position.y = .05 + i * .03; arm.scale.setScalar(B.R * (.45 + i * .18)); G.add(arm); }
    const funnel = new T.Mesh(geo("vFun", (T) => new T.ConeGeometry(1, 2.4, 18, 1, true)), tag(glowM(T, COL.teal, .25, T.DoubleSide))); funnel.rotation.x = Math.PI; funnel.position.y = 1.4; funnel.scale.set(B.core, 1, B.core); G.add(funnel);
    B.fxo = fxAdd(G, B.dur + .4, (o, t) => { o.rotation.y = -t * (big ? 4 : 3); const k = clamp(t / B.dur, 0, 1); disk.material.opacity = .25 + .2 * k; core.material.opacity = .5 + .45 * Math.abs(Math.sin(t * 12)); funnel.scale.set(B.core * (1 - .5 * k), 1 + k, B.core * (1 - .5 * k)); });
  }
  sfx("wind");
}
function vortexRun(B, dt, pl, F, e, big) {
  pose(e, "cast", B.t); e.faceTo(pl.pos.x, pl.pos.z, dt * 3);
  if (B.t < B.dur) {
    const dx = B.x - pl.pos.x, dz = B.z - pl.pos.z, d = hyp(dx, dz);
    if (!pl.dead && d < B.R && d > .4) { const k = B.pull * (.6 + .4 * (1 - d / B.R)) * dt; pl.pos.x += dx / d * Math.min(k, d - .3); pl.pos.z += dz / d * Math.min(k, d - .3); }
    if ((F.frame = (F.frame || 0) + 1) % 4 === 0) { const a = rnd() * TAU, r = B.R * (.5 + rnd() * .5); emit(B.x + Math.cos(a) * r, ground(B.x, B.z) + .4, B.z + Math.sin(a) * r, { n: 2, color: COL.teal, color2: COL.azure, speed: 1, life: .5, size: .5 }); }
    return false;
  }
  if (!B.bit) {
    B.bit = 1; pose(e, "heavy", .32); shake(.5); sfx("heavy");
    const d = hyp(pl.pos.x - B.x, pl.pos.z - B.z);
    if (!pl.dead && d < B.core) { const hp0 = pl.hp; hurt(CFG.frac.bite[F.phase - 1], { x: B.x, y: pl.pos.y, z: B.z }, "jutsu", 10); if (pl.hp < hp0) { const h = Math.round(e.maxHp * .025); e.hp = Math.min(e.maxHp, e.hp + h); F.healed = (F.healed || 0) + h; showSay(F, "Devoured! +" + h, "#ff9aa8"); } }
    ringFx(B.x, B.z, B.core, B.core * 2.4, COL.teal, .4, .9);
    emit(B.x, ground(B.x, B.z) + 1, B.z, { n: lowFx() ? 16 : 40, color: COL.teal, color2: 0x0d3b46, speed: 7, up: 3, life: .7, size: .8 });
    if (big) { const vol = volley(); for (let i = 0; i < 8; i++) fireBolt(F, e, i / 8 * TAU, "rm_waterblade", CFG.frac.bolt[F.phase - 1], 13, { x: B.x, z: B.z }, vol); }
  }
  return B.t > B.dur + .35;
}
const BMAT = new Map();
function boltMat(T, col) { const k = col + ":" + (T && T.REVISION || ""); let m = BMAT.get(k); if (!m || m.T !== T) { m = { m: glowM(T, col, .9), T }; BMAT.set(k, m); } return m.m; }
/* slime bolts: the game's own projectiles (team enemy) when it has them; the module's fallback otherwise */
/* one bolt per volley can hit you: a fan or ring is a dodge test, never a shotgun */
export function volley() { return { hit: false }; }
function fireBolt(F, e, ang, jid, frac, speed, from, vol) {
  const c = ctx(), g = game(), T = T3(), pl = g && g.player; if (!g || !T) return null;
  const J = (c && c.JUTSU) || {}, col = J[jid] && J[jid].color ? new T.Color(J[jid].color).getHex() : COL.teal;
  const ox = from ? from.x : e.pos.x + Math.sin(ang) * .8, oz = from ? from.z : e.pos.z + Math.cos(ang) * .8, oy = (from ? ground(ox, oz) : e.pos.y) + 1.15;
  const dmg = Math.max(1, ((pl && pl.maxHp) || 100) * frac * (F.phase === 2 ? 1.1 : 1));
  const vel = new T.Vector3(Math.sin(ang) * speed, 0, Math.cos(ang) * speed);
  const meshB = new T.Mesh(geo("bolt", (T) => new T.SphereGeometry(.32, 10, 8)), boltMat(T, col));
  if (c && c.spawnProjectile) {
    try {
      const onHit = vol ? (s, a) => { if (vol.hit || a !== pl) return; vol.hit = true; try { c.applyHit(g, a, { dmg, from: e, knock: 6, kind: "proj" }); } catch (x) {} } : undefined;
      const pr = c.spawnProjectile(g, { pos: new T.Vector3(ox, oy, oz), vel, team: "enemy", dmg, radius: .5, life: 1.6, mesh: meshB, from: e, knock: 6, onHit,
        onEnd: (s) => { try { const j = jfx(); j && j.demoBoom && j.demoBoom(g, jid, s.pos.x, s.pos.y, s.pos.z); } catch (x) {} } });
      F.bolts.push({ pr, t: 0, life: 1.8, game: true }); return pr;
    } catch (x) {}
  }
  const b = { pos: { x: ox, y: oy, z: oz }, vel: { x: vel.x, z: vel.z }, t: 0, life: 1.6, dmg, m: meshB, game: false, vol };
  meshB.position.set(ox, oy, oz); scene() && scene().add(meshB); F.bolts.push(b); return b;
}
function boltStep(F, dt, pl) {
  for (let i = F.bolts.length - 1; i >= 0; i--) {
    const b = F.bolts[i]; b.t += dt;
    if (b.game) { if (b.t > b.life) F.bolts.splice(i, 1); continue; }
    b.pos.x += b.vel.x * dt; b.pos.z += b.vel.z * dt; b.m && b.m.position.set(b.pos.x, b.pos.y, b.pos.z);
    if (pl && !pl.dead && hyp(pl.pos.x - b.pos.x, pl.pos.z - b.pos.z) < .9 && Math.abs(pl.pos.y + 1 - b.pos.y) < 1.6) { if (!(b.vol && b.vol.hit)) { if (b.vol) b.vol.hit = true; hurt(b.dmg / Math.max(1, pl.maxHp || 100), { x: b.pos.x, y: b.pos.y, z: b.pos.z }, "proj", 5); } b.t = b.life; }
    if (b.t >= b.life) { try { b.m && b.m.parent && b.m.parent.remove(b.m); } catch (x) {} F.bolts.splice(i, 1); }
  }
  waveStep(F, dt, pl);
}
function shellOn(F) {
  const T = T3(), e = F.e; F.shellT = 6; F.used.shell = F.t; S.stats.moves.shell = (S.stats.moves.shell || 0) + 1; e.armor = .3;
  showSay(F, MOVES.shell, "#bff6ff"); toast("\ud83e\udde0 The Sovereign analyzes your attacks: it hardens for 6 s.", "warn");
  if (T && e.model && e.model.root) { const s = new T.Mesh(geo("shell", (T) => new T.IcosahedronGeometry(1, 1)), tag(new T.MeshBasicMaterial({ color: 0xbff6ff, wireframe: true, transparent: true, opacity: .35, blending: T.AdditiveBlending, depthWrite: false }))); s.position.y = 1.15; s.scale.set(1.05, 1.35, 1.05); e.model.root.add(s); F.shell = s; }
}
function shellOff(F) { F.shellT = 0; if (F.e) F.e.armor = 0; if (F.shell) { freeTree(F.shell); F.shell = null; } }
function ascend(F, pl) {
  const e = F.e; F.phase = 2; F.transT = CFG.trans; F.busy = null; F.openT = 0; e.invulnT = CFG.trans;
  for (const t of F.teles) if (t.m) freeTree(t.m); F.teles.length = 0; shellOff(F);
  e.speed *= 1.15; e.dmg *= 1.2;
  showSay(F, MOVES.ascend, "#ffd27a"); toast(LINES.ascend, "info"); sfx("boss"); shake(.9);
  try { const b = bus(); b && b.emit("bossIntro", { name: CFG.name, title: "Phase 2 \u00b7 Sovereign Ascendant" }); } catch (x) {}
  const dx = pl.pos.x - e.pos.x, dz = pl.pos.z - e.pos.z, d = hyp(dx, dz) || 1;
  if (d < 6 && pl.knock && pl.knock.add) { try { const T = T3(); pl.knock.add(new T.Vector3(dx / d * 14, 0, dz / d * 14)); } catch (x) {} }   // shockwave pushes you out, no damage
  ringFx(e.pos.x, e.pos.z, 1, 12, COL.teal, 1, .9); emit(e.pos.x, e.pos.y + 1.2, e.pos.z, { n: 80, color: COL.teal, color2: 0x0c1b33, speed: 8, up: 2, life: 1.2, size: 1 });
}
function showSay(F, text, color) {
  const c = ctx(), e = F.e; if (!c || !c.textSprite || !e.model || !e.model.root) return;
  try { if (F.say) freeTree(F.say); const s = c.textSprite(text, { color: color || "#ffffff", size: 28 }); s.position.y = 3.2; e.model.root.add(s); F.say = s; F.sayT = F.t; setTimeout(() => { if (F.say === s) { freeTree(s); F.say = null; } }, 1800); } catch (x) {}
}

/* ---------- end states ---------- */
export function victory(F) {
  if (F.won) return; F.won = true;
  const prof = F.prof || profile(), c = ctx(), b = st(prof), r = rim(prof), secs = Math.max(1, Math.round((wall() - F.startedAt) / 1000));
  const first = !!b && !b.won, out = { first, rewards: [] };
  if (b && r) {
    b.wins++; b.best = b.best ? Math.min(b.best, secs) : secs;
    const PG = c && c.PG, SS = c && c.S;
    if (first) {
      b.won = 1; b.firstAt = wall(); b.lastWin = wall();
      r.ep = (r.ep | 0) + CFG.first.ep;                                                              // Evolution Points
      const give = () => {
        const R = CFG.first; prof.ryo = (prof.ryo || 0) + R.ryo;
        try { SS && SS.addXp && SS.addXp(prof, R.xp, "mission"); } catch (x) {}
        try { PG && PG.addClanXp && PG.addClanXp(prof, R.cxp, "rimuru"); } catch (x) {}
        try { PG && PG.giveTitle && PG.giveTitle(prof, R.title); } catch (x) {}
        for (const [id, n] of R.items) { try { SS && SS.addItem && SS.addItem(prof, id, n); } catch (x) {} }
        out.rewards.push(`+${R.ryo} ryo`, `+${R.xp} XP`, `+${R.cxp} clan XP`, `title: ${R.title}`, "3 Chakra Ore", "3 Healing Pills");
      };
      if (PG && PG.claim) PG.claim(prof, "ck_rimuru_b100", give); else give();
      out.rewards.unshift(`+${CFG.first.ep} Evolution Points`);
    } else if (wall() - b.lastWin > CFG.again.cd) {
      b.lastWin = wall(); const A = CFG.again; r.ep = (r.ep | 0) + A.ep; prof.ryo = (prof.ryo || 0) + A.ryo;
      try { SS && SS.addXp && SS.addXp(prof, A.xp, "mission"); } catch (x) {}
      out.rewards.push(`+${A.ep} Evolution Points`, `+${A.ryo} ryo`, `+${A.xp} XP`);
    } else out.rewards.push("No rematch reward yet (the pools need time to refill)");
    if ((r.boss | 0) < CFG.bossCap) {                                                                  // the clan boss counter the awakening reads (Yp: ck.boss >= 3)
      r.boss = (r.boss | 0) + 1; b.counted = (b.counted | 0) + 1; out.boss = r.boss;
      out.rewards.unshift("Boss trial " + r.boss + "/" + CFG.bossCap + (r.boss >= CFG.bossCap ? " (awakening boss trial complete)" : ""));
    }
    try { const B = bus(); B && B.emit("ryo"); B && B.emit("stats"); B && B.emit("inventory"); } catch (x) {}
  }
  S.stats.wins++; F.result = out;
  try { const B = bus(); B && B.emit("bossIntro", { name: first ? "SOVEREIGN DEVOURED" : "SOVEREIGN DEFEATED", title: out.rewards.slice(0, 3).join(" \u00b7 ") }); } catch (x) {}
  toast(LINES.win, "good"); toast("\ud83d\udc51 " + out.rewards.join(" \u00b7 "), "loot"); sfx("levelup");
  const e = F.e; emit(e.pos.x, e.pos.y + 1, e.pos.z, { n: 90, color: COL.teal, color2: COL.gold, speed: 6, up: 4, life: 1.6, size: 1 });
  save();
  F.dissolve = 0; F.ended = "won";
  const sinkT = 2.4; let t = 0; const root = e.model && e.model.root;
  const tick = () => { t += .05; if (root) { root.scale.setScalar(Math.max(.01, 1 - t / sinkT)); } if (t < sinkT && !S.test) setTimeout(tick, 50); else end("won"); };
  if (S.test) end("won"); else setTimeout(tick, 50);
  return out;
}
export function end(why) {
  const F = S.fight; if (!F) return;
  const g = game(), e = F.e;
  if (why !== "won" && !F.won) {
    S.stats.losses++;
    toast(why === "left" ? LINES.left : LINES.lose, "warn");
    save();
  }
  F.ended = why || "end";
  for (const t of F.teles) if (t.m) freeTree(t.m); F.teles.length = 0;
  for (const w of F.wave) if (w.m) freeTree(w.m); F.wave.length = 0;
  for (const b of F.bolts) { try { if (!b.game && b.m && b.m.parent) b.m.parent.remove(b.m); } catch (x) {} } F.bolts.length = 0;
  shellOff(F); if (F.say) { freeTree(F.say); F.say = null; }
  try { if (!e.dead) { e.dead = true; e.b100Gone = true; } } catch (x) {}
  try { if (g && g.enemies) { const k = g.enemies.indexOf(e); if (k >= 0) g.enemies.splice(k, 1); } } catch (x) {}
  try { e.model && e.model.root && freeTree(e.model.root); } catch (x) {}
  if (e.b100base) e.update = e.b100base;
  fxClear();
  S.fight = null;
}

/* ---------- hooks: interact, boss bar, map pin ---------- */
export function ixHook(pl) {
  if (!on() || !pl || S.fight) return null;
  const prof = profile(); if (!prof || prof.clan !== "rimuru") return null;
  const s = sitePos(); if (hyp(pl.pos.x - s.x, pl.pos.z - s.z) > CFG.talkR || Math.abs(pl.pos.y - s.y) > 3) return null;
  const G = gate(prof), b = st(prof);
  const mk = (label, act) => ({ type: "npc", amb: 1, label, npc: { onTalk() { try { act(); } catch (e) { console.warn("boss100", e); } } }, b100: 1 });
  if (!G.ok) return mk("Sovereign's Seal (sealed)", () => toast(G.why, "warn"));
  return mk(b && b.won ? "Rematch the Azure Sovereign" : "Challenge the Azure Sovereign", () => start());
}
/* onEnemyKilled: true = handled here (no generic rogue loot; the win is paid in victory()) */
export function killHook(e) { if (!e || !e.b100) return false; const F = S.fight; if (F && F.e === e && !F.won) { try { victory(F); } catch (x) {} } return true; }
export function barHook() {
  const F = S.fight; if (!F || F.ended || !F.e || F.e.dead || F.introT > 0) return null;
  const e = F.e, tag = F.phase === 2 ? (F.transT > 0 ? " \u00b7 ASCENDING" : " \u00b7 SOVEREIGN ASCENDANT") : F.shellT > 0 ? " \u00b7 ANALYSIS SHELL" : " \u00b7 SLIME-BORN DEMON LORD";
  return { name: CFG.name.toUpperCase() + tag, hp: Math.max(0, e.hp), maxHp: e.maxHp || 1, e };
}
export function myPins(prof) {
  if (!on() || !prof || prof.clan !== "rimuru") return [];
  const G = gate(prof), b = st(prof); if (!G.ok) return [];
  const s = sitePos();
  return [{ id: "b100_seal", name: "Sovereign's Seal", icon: "\ud83d\udc51", cat: "clan", at: [Math.round(s.x), Math.round(s.z)], r: 4, sub: b && b.won ? "The Azure Sovereign \u00b7 rematch" : "Boss: The Azure Sovereign \u00b7 The Great Evolution" }];
}
function wrapPins() {
  const f = W.__SL2pins; if (f && f.__b100) return;
  const w = function (p) { let a = []; try { a = f ? f.apply(this, arguments) || [] : []; } catch (e) {} try { a = a.concat(myPins(p || profile())); } catch (e) {} return a; };
  if (f) for (const k of Object.keys(f)) if (k.startsWith("__")) w[k] = f[k];   // keep the other modules' wrap marks, so nobody re-wraps in a loop
  w.__b100 = 1; W.__SL2pins = w;
}
/* the first time the seal opens for this shinobi: tell them and point the waypoint (if they have none) */
function notify(prof, pl) {
  const b = st(prof), G = gate(prof); if (!b || !G.ok || b.won || b.seen) return;
  const sig = (prof.name || "") + ":" + (prof.created || ""); if (S.notifiedSig === sig) return; S.notifiedSig = sig;
  b.seen = 1; const s = sitePos();
  toast("\ud83d\udca7 The Seven Pools stir. A sovereign waits at the Seven Pools Grotto (far south).", "info");
  try { const ow = prof.ow || (prof.ow = { v: 1 }); if (!ow.wp && pl && hyp(pl.pos.x - s.x, pl.pos.z - s.z) > 30) { ow.wp = [Math.round(s.x), Math.round(s.z)]; ow.wpId = "b100_seal"; } } catch (e) {}
  save();
}
function onJutsu(ev) { try { if (ev && ev.id) S.lastJ = ev.id; } catch (e) {} }

/* ---------- per frame (site, gate, cleanup); the fight itself runs in the boss's update ---------- */
export function envBlock() {
  const g = game(), pl = g && g.player, SL = W.SL;
  if (!g || !pl || !SL || !SL.playing) return "env";
  try { if (SL.bw && SL.bw.active) return "world"; if (W.document && document.body && document.body.classList && document.body.classList.contains("bwOn")) return "world"; } catch (e) {}
  if (SL.inside && SL.inside.active) return "inside";
  if (pl.dead) return "dead";
  return "";
}
let _pinT = 0;
export function tickBody(t) {
  let dt = (t - S.lastT) / 1000; dt = dt > 0 ? Math.min(.05, dt) : .016; S.lastT = t; S.frame++;
  if (!S.offBus) { const b = bus(); if (b && b.on) { try { S.offBus = b.on("jutsu", onJutsu) || (() => {}); } catch (e) {} } }
  const prof = profile(), g = game();
  if (!on()) { if (S.fight) end("off"); return; }
  if (prof !== S.prof) { if (S.fight && S.fight.prof !== prof) end("left"); if (S.site) { freeTree(S.site.G); S.site = null; } S.prof = prof; S.notifiedSig = ""; }
  if (g !== S.game) { if (S.fight && S.fight.e && S.fight.e.game !== g) end("left"); S.site = null; S.game = g; }
  const blk = envBlock(); if (blk === "env") return;
  const pl = g.player;
  if (t - _pinT > 1000) { _pinT = t; wrapPins(); }
  if (S.fight) {
    const F = S.fight;
    if (F.ended) return;
    if (pl.dead || blk === "dead") { end("dead"); return; }
    if (blk === "world" || blk === "inside") { end("left"); return; }
    if (F.e && !F.e.dead && g.enemies && g.enemies.indexOf(F.e) < 0) { end("left"); return; }   // removed by the game (zone reset)
    const d = hyp(pl.pos.x - F.cx, pl.pos.z - F.cz);
    if (d > CFG.leave) { F.outT += dt; if (F.outT > CFG.leaveT) { end("left"); return; } } else F.outT = 0;
  }
  if (blk === "world" || blk === "inside") return;
  if (S.frame % 20 === 1) { siteStep(pl, prof); notify(prof, pl); }
  siteAnim(t / 1000);
}
const raf = (f) => { try { if (typeof W.requestAnimationFrame === "function") return W.requestAnimationFrame(f); } catch (e) {} return setTimeout(() => f(now()), 16); };
function tick(t) { try { tickBody(t); } catch (e) { if (!S.err++) console.warn("boss100 tick", e); } if (S.attached) raf(tick); }
export const api = {
  VER, CFG, MOVES, state: () => st(), gate: () => gate(), start: () => start(), stop: () => end("left"),
  fight: () => { const F = S.fight; return F ? { phase: F.phase, hp: F.e.hp, maxHp: F.e.maxHp, busy: F.busy && F.busy.id, t: F.t } : null; },
  grant: () => { const p = profile(); if (!p || !p.godmode) return false; return start(true); },   // owner only
};
export function hooks() {
  W.__SLb100ix = (pl) => { try { return ixHook(pl); } catch (e) { return null; } };
  W.__SLb100bar = () => { try { return barHook(); } catch (e) { return null; } };
  W.__SLb100kill = (e) => { try { return killHook(e); } catch (x) { return !!(e && e.b100); } };
  wrapPins();
  if (W.SL) W.SL.azureSovereign = api; W.SLAzureSovereign = api;
}
function attach() {
  const g = game();
  if (g && g.scene && W.SL && W.SL.playing && !S.attached) { S.attached = true; S.lastT = now(); raf(tick); return; }
  S.timer = setTimeout(attach, 1000);
}
export function boot() {
  if (S.booted) return; S.booted = true;
  hooks(); attach();
}
if (!W.__up100NoBoot) { try { boot(); } catch (e) { console.warn("boss100 boot", e); } }
