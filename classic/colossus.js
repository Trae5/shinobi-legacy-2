/* colossus.js (up41b, up49: chakra-powered frame, command bar, chase cam, service platforms, deck hands, paint schemes,
   a hangar floor you can't fall through, cleared trees, a hatch you see open and close): SECRET COLOSSUS PROJECT, the TETSUGAMI (鉄神, "iron god"). Non-canon giant mech for the SHINOBI open world.
   It is absent from Soul Society: hidden, paused and unreachable there and while the game is entering it (same test as game.js slBwMB).
   Entry point, loaded by index.html (<script type="module" src="colossus.js?v=...">). No game.js edits: it hooks the game from outside,
   the way summon2.js does, on the live objects window.SL exposes:
     - SL.input.frame   wrapped: sees each frame's input first (only in the normal Shinobi branch) and takes it while you are aboard;
     - SL.game.render   wrapped: last word before the frame is drawn (mech models, interior, cockpit camera, hiding the pilot's body);
     - SL.game.powers.preHit  wrapped: hits on the hidden pilot land on the Colossus instead;
     - SL.game.onEnemyKilled  wrapped: a mech kill gives no XP / ryo / loot / quest credit (respawns still queue);
     - SL.game.ck.vx    wrapped: the Colossus rides along in the existing multiplayer vx field (no mpx.js or server change);
     - the game's toast bus, its menu header (a "Colossus" button) and its touch input (all its buttons feed the mech).
   Pieces:  colossus_lay.js  interior layout + walker      colossus_core.js  the simulation (mech, crew, AI, arms, damage, net)
            colossus_nav.js  AI crew walking               colossus_gfx.js   models, interior, hangar, effects
            colossus_ui.js   HUD, touch buttons, sound, command bar
            colossus_site.js the hangar in the world (tree clearing, floors, aboard HUD)   colossus_cmd.js  command bar parser
   Off switch: window.__slColossus = false, or localStorage slColossus = "0".
   Saves only under profile.colossus (and a localStorage mirror "slColossus_v1"); never touches anything else. */
import * as L from "./colossus_lay.js?v=up61";
import * as C from "./colossus_core.js?v=up61";
import * as N from "./colossus_nav.js?v=up61";
import * as G from "./colossus_gfx.js?v=up61";
import * as U from "./colossus_ui.js?v=up61";
import * as ST from "./colossus_site.js?v=up61";
import * as K from "./colossus_cmd.js?v=up61";
import * as X from "./colossus_int.js?v=up61";
import * as DG from "./colossus_deckgfx.js?v=up61";
import * as KR from "./colossus_crew.js?v=up61";
import * as CM from "./colossus_cam.js?v=up61";   // up61: the third-person walking camera aboard (collides with walls)

export const BUILD = "up51";
/* the hidden hangar, on real Shinobi terrain, checked by up41/test/site_check.mjs (villages, Leaf wall, exam arenas, map spots,
   camps, summon quiet zones, Eye Lineage sites, sage pond, wai sites, lore mission spots, flat dry apron, road access) */
export const SITE = { x: 2850, z: -2450, yaw: 0, world: "shinobi", r: 140, region: "Duskpine Forest" };
export const SEAL_A0 = 0.098;
export const SEAL_GLYPHS = ["鉄", "巨", "神", "兵"];
export const SEAL_POS = [230, 250, 240, 260].map((r, i) => [SEAL_A0 + i * Math.PI / 2, r]).map(([a, r], i) => ({ id: "seal" + i, glyph: SEAL_GLYPHS[i], x: SITE.x + Math.sin(a) * r, z: SITE.z + Math.cos(a) * r }));
const SAVE_KEY = "colossus", LS_KEY = "slColossus_v1";
/* the end of the Duskpine Trail: the hangar's entrance path is kept clear from the terminal side of the pad to here */
export const TRAIL_END = [2560, -2580];
export const ZONE = ST.makeZone(SITE, SEAL_POS, TRAIL_END);
/* the hangar hatch timeline (seconds): unlock, doors slide, the lift rises, settle */
export const SEQ = { unlock: 1, doors: 3, rise: 6, settle: 2 };
SEQ.open = SEQ.unlock + SEQ.doors; SEQ.top = SEQ.open + SEQ.rise; SEQ.len = SEQ.top + SEQ.settle;
/* up58: stowing, the deploy timeline run backwards (seconds): line up on the lift and kneel (the hatch unlocks in the last
   second of it), the doors slide apart, the lift sinks with the Colossus, the doors close. r: how close to the pad centre the
   frame must stand (the lift is 44 x 36 m), level: how far off the pad height, foeR: no hostiles this close. */
export const STOW = { align: 2.5, doors: 3, lower: 6, close: 2.5, r: 14, level: 3, foeR: 180, arm: 3 };
STOW.open = STOW.align + STOW.doors; STOW.down = STOW.open + STOW.lower; STOW.len = STOW.down + STOW.close;
/* where people step off when the Colossus is stowed: on the pad deck, beside the pit, by the terminal path (local u, v) */
export const STOW_SPOT = [8, 31];

export function enabled(){
  try{ if(typeof window !== "undefined" && window.__slColossus === false) return false; }catch(e){}
  try{ if(typeof localStorage !== "undefined" && localStorage.getItem("slColossus") === "0") return false; }catch(e){}
  return true;
}
/* the hangar keeps other world features (wai, summons...) from spawning on it: append, never replace */
export function registerQuietZone(){
  try{ const g = typeof window !== "undefined" ? window : globalThis; const z = g.__SLquietZones = Array.isArray(g.__SLquietZones) ? g.__SLquietZones : [];
    if(!z.some(q => q && q.id === "colossus:hangar")) z.push({ id: "colossus:hangar", x: SITE.x, z: SITE.z, r: SITE.r, world: "shinobi" }); return z; }catch(e){ return null; }
}

/* Soul Society, or on the way in: the same test game.js uses for its menus (slBwMB: bw active, bwPending or bw.state.entering
   less than 20 s ago), plus the body class the Bleach world sets */
export function inSoulSociety(SL){
  try{
    if(!SL) return false; const b = SL.bw, now = Date.now();
    if(b && b.active) return true;
    if(SL.bwPending && now - SL.bwPending < 2e4) return true;
    if(b && b.state && b.state.entering && now - b.state.entering < 2e4) return true;
    const d = typeof document !== "undefined" ? document : null;
    return !!(d && d.body && d.body.classList && d.body.classList.contains("bwOn"));
  }catch(e){ return false; }
}
/* what the game is doing this frame: "off" (no game / not playing), "away" (Soul Society), "busy" (paused: menu, cinematic,
   a building interior, the realm, an exam, the intro), "on" (the normal Shinobi open world) */
export function mode(SL){
  if(!SL || !SL.game || !SL.playing || !SL.profile) return "off";
  if(inSoulSociety(SL)) return "away";
  try{ const ex = typeof window !== "undefined" && window.__SL2ex2; if(ex && ex.ST && ex.ST.busy) return "exam"; }catch(e){}
  if(SL.cineActive || SL.introActive || (SL.inside && SL.inside.active) || (SL.realm && SL.realm.active)) return "busy";
  if(SL.menuOpen) return "menu";
  return "on";
}
/* the game hands modules three.js classes (hr().T3); BufferGeometry / BufferAttribute are not in that list, so take them from it */
export function three(T3){
  const T = Object.assign({}, T3);
  try{ if(!T.BufferGeometry) T.BufferGeometry = Object.getPrototypeOf(T.BoxGeometry.prototype).constructor; }catch(e){}
  try{ if(!T.BufferAttribute){ const a = new T.BoxGeometry(1, 1, 1).attributes.position; let c = a.constructor; const up = Object.getPrototypeOf(c.prototype); if(up && up.constructor && up.constructor !== Object && up.constructor.name !== "Object") c = up.constructor; T.BufferAttribute = c; } }catch(e){}
  return T;
}
/* an enemy the Colossus may kill: an ordinary open-world rogue or the world boss. Anything a quest, exam, trial, summon,
   village mission or event owns is never killed by the mech (it stays at 1 HP for you to finish), so no quest can break. */
export function plainFoe(e, game){
  if(!e || e.dead) return false;
  const special = ["isDummy", "rinKind", "examDuel", "tourney", "sbBeast", "adminSpawn", "vxKind", "celSeal", "celGuardian", "celWave", "eqBoss", "ckNoDie", "sm2", "ex2", "slLore", "summonFoe", "squadFoe"];
  for(const k of special) if(e[k]) return false;
  return (game && e === game.boss) || typeof e.slot === "number";
}
/* the Shinobi host: what create() needs, from the live game */
export function shinobiHost(SL, ctx){
  const g = SL.game, T = three(ctx.T3);
  return {
    world: "shinobi", T3: T, scene: g.scene, camera: g.camera, MAP_HALF: 3500, lite: !!SL.isTouch,
    terrain: (x, z) => { try{ return ctx.height(x, z); }catch(e){ return ctx.groundAt(x, z); } },
    ground: (x, z) => ctx.groundAt(x, z),
    get player(){ return g.player || null; },
    showPlayer(on){ try{ const p = g.player; if(p && p.model && p.model.root) p.model.root.visible = !!on; }catch(e){} },
    toast(text){ try{ ctx.bus.emit("toast", { text: "🤖 " + text, quiet: true }); }catch(e){ try{ U.msg(text); }catch(e2){} } },
    save(){ try{ window.__SL2saveProfile && window.__SL2saveProfile(); }catch(e){} },
    enemies: () => g.enemies || [], game: () => g, applyHit: (e, t) => (SL.applyHit ? SL.applyHit(e, t) : ctx.applyHit(g, e, t)),
    state: { active: false, camOv: null }, app: { get profile(){ return SL.profile; } }, TER: ctx.TER || null
  };
}

/* the chase camera (pure): well behind and above the frame so the whole Colossus is on screen, pushed up out of the
   terrain (camera point and the line to the target), farther in a portrait phone screen. Returns { pos, look, d }. */
export const CHASE = { d: 150, h: 64, armD: 46, armH: 16, portrait: 1.3, clear: 6 };
export function chaseCam(tx, ty, tz, yaw, arm, ground, portrait){
  const d = (arm ? CHASE.armD : CHASE.d) * (portrait ? CHASE.portrait : 1), hgt = (arm ? CHASE.armH : CHASE.h) * (portrait ? 1.15 : 1);
  const px = tx - Math.sin(yaw) * d, pz = tz - Math.cos(yaw) * d; let py = ty + hgt;
  const look = [tx + Math.sin(yaw) * 30, ty + (arm ? 0 : -10), tz + Math.cos(yaw) * 30];
  if(ground){ for(let i = 1; i <= 6; i++){ const k = i / 6, x = tx + (px - tx) * k, z = tz + (pz - tz) * k, y = ty + (py - ty) * k, g = ground(x, z) + CHASE.clear;
      if(Number.isFinite(g) && y < g) py += (g - y) / k; } const g0 = ground(px, pz) + CHASE.clear; if(Number.isFinite(g0) && py < g0) py = g0; }
  return { pos: [px, py, pz], look, d };
}

/* ------------------------------------------------------------------ the runtime (one per page) */
export function create(api, env = {}){
  if(api && !api.state && env.state) api = Object.create(api, { state: { value: env.state } });   // a host api without its own state can borrow one
  const T = api.T3, R = {
    api, env, M: null, X: null, I: null, H: null, seals: [], fx: null, hud: null, touch: null, snd: new U.Sound(), mats: null,
    me: { where: "out", W: null, on: null, focus: null, view: "cock", yaw: 0, pitch: -0.15, holdE: 0, req: null, repair: null, shake: 0, cmdSeq: 0, q: [], call: null, callSeq: 0 },
    sys: X.makeSys(), map: null,
    save: null, seq: null, built: false, hatch: { open: 0, plat: 0, closing: 0 }, F: null, sweepT: 0, swept: 0, paint: G.loadPaint(), cmd: null, bubbles: new Map(), camS: null, inBuilt: false, remotes: new Map(), seen: {}, evN: 0, t: 0, saveT: 0, hintT: 0, lastSync: 0, crewAv: new Map(), foeW: new WeakMap(), foeN: 0, pad: null, hooks: false
  };
  const prof = () => (env.profile ? env.profile() : api.app && api.app.profile) || null;
  const myId = () => { try{ const mp = env.mp ? env.mp() : (window.SL && window.SL.game && window.SL.game.mp); return mp && mp.real ? mp.real.id : mp && mp.id || "solo"; }catch(e){ return "solo"; } };
  const myName = () => { const p = prof(); return (p && (p.name || p.ninjaName)) || "You"; };
  const toast = (t, k) => { try{ if(api.toast) api.toast(t); else U.msg(t); }catch(e){} void k; };
  const terrain = (x, z) => api.terrain ? api.terrain(x, z) : api.ground(x, z);
  R.ground = (x, z) => { let g = terrain(x, z); if(R.pad){ const lx = x - SITE.x, lz = z - SITE.z, c = Math.cos(SITE.yaw), s = Math.sin(SITE.yaw), u = lx * c - lz * s, v = lx * s + lz * c; if(Math.abs(u) < 46 && Math.abs(v) < 38) g = Math.max(g, R.pad); } return g; };

  /* ---------------------------------------------------------------- save */
  R.load = () => {
    const p = prof(); let d = p && p[SAVE_KEY];
    if(!d){ try{ d = JSON.parse(localStorage.getItem(LS_KEY) || "null"); }catch(e){ d = null; } }
    R.save = C.sanitizeSave(d); R.save.back = !!(d && d.back); R.me.view = R.save.view; return R.save;   // up58: back = it has left the pad since it was last woken
  };
  R.persist = () => {
    if(!R.save) return; const p = prof();
    const out = { ...R.save, ...(R.M && R.save.deployed ? C.saveData(R.M) : {}), view: R.me.view };
    if(p) p[SAVE_KEY] = out;
    try{ localStorage.setItem(LS_KEY, JSON.stringify(out)); }catch(e){}
    try{ (env.save || api.save)(); }catch(e){}
  };

  /* ---------------------------------------------------------------- world: hangar, seals */
  R.buildWorld = () => {
    if(R.built) return; R.built = true;
    R.mats = G.mats(T);
    let top = -1e9; for(let a = 0; a < 16; a++) for(const r of [0, 20, 40]){ const x = SITE.x + Math.sin(a / 16 * Math.PI * 2) * r, z = SITE.z + Math.cos(a / 16 * Math.PI * 2) * r; top = Math.max(top, terrain(x, z)); }
    R.pad = top + 0.4;
    R.H = G.buildHangar(T, R.mats, { x: SITE.x, z: SITE.z, yaw: SITE.yaw, pad: R.pad }, terrain); api.scene.add(R.H.root);
    R.hatch = { open: 0, plat: 0, closing: 0, unlock: 0 };
    R.seals = SEAL_POS.map(s => { const m = G.buildSeal(T, s.glyph); m.position.set(s.x, terrain(s.x, s.z), s.z); api.scene.add(m); return { ...s, m }; });
    R.fx = G.buildFx(T, api.scene, !!api.lite);
    // up49: a solid floor over the whole pad (the game's own ground now stands on it), solid pylons / terminal / seal stones,
    // and the trees, bushes and rocks cleared off the pad, its entrance path and round the seals
    R.TER = api.TER || env.TER || null;
    R.F = ST.addFloors(R.TER, ZONE, R.pad, ST.solidsFor(ZONE, SEAL_POS));
    R.sweep(true);
  };
  R.sweep = (force) => {
    const root = api.sceneRoot ? api.sceneRoot() : api.scene; let n = 0;
    try{ n += ST.sweepInstances(root, ZONE, { force: !!force }); }catch(e){}
    try{ n += ST.sweepColliders(R.TER, ZONE, R.F ? new Set(R.F.cols) : null); }catch(e){}
    R.swept += n; return n;
  };
  R.termWorld = () => { const c = Math.cos(SITE.yaw), s = Math.sin(SITE.yaw), p = R.H.termLocal; return [SITE.x + p[0] * c + p[2] * s, R.pad, SITE.z - p[0] * s + p[2] * c]; };
  R.ensureMech = () => {
    if(R.M) return R.M;
    R.M = C.makeMech({ owner: myId(), x: SITE.x, z: SITE.z, yaw: SITE.yaw + Math.PI, state: "dormant" });
    C.applySave(R.M, R.save); R.M.y = R.ground(R.M.x, R.M.z);
    if(!R.save.deployed){ R.M.x = SITE.x; R.M.z = SITE.z; R.M.yaw = SITE.yaw + Math.PI; }
    R.mats = R.mats || G.mats(T); R.X = G.buildExterior(T, R.mats, R.paint); api.scene.add(R.X.root);
    for(const s of ["L", "R"]) api.scene.add(R.X.rigs[s].rig);
    R.X.root.visible = !!R.save.deployed;
    return R.M;
  };
  /* paint schemes: rebuild the exterior (arms re-dock to it on the next frame) */
  R.setPaint = (id) => {
    if(!G.PAINTS[id]) return false; R.paint = id; G.savePaint(id);
    if(R.X){ const vis = R.X.root.visible; api.scene.remove(R.X.root); for(const s of ["L", "R"]) api.scene.remove(R.X.rigs[s].rig);
      R.X = G.buildExterior(T, R.mats || (R.mats = G.mats(T)), id); api.scene.add(R.X.root); for(const s of ["L", "R"]) api.scene.add(R.X.rigs[s].rig); R.X.root.visible = vis; }
    toast("Paint: " + G.PAINTS[id].name); return true;
  };
  R.buildInside = () => {
    if(R.inBuilt) return; R.inBuilt = true;
    R.IN = G.buildInterior(T, { lite: !!api.lite });
    R.anchor = new T.Group(); R.anchor.add(R.IN.body); api.scene.add(R.anchor); R.anchor.visible = false;
  };

  /* ---------------------------------------------------------------- combat bridge (Shinobi world: game.enemies + applyHit) */
  R.W = {
    ground: R.ground, bounds: api.MAP_HALF || 3500,
    foes: () => {
      if(!api.enemies) return env.foes ? env.foes() : [];
      const out = [], M = R.M;
      for(const f of api.enemies()){
        if(!f || f.dead || !f.pos) continue;
        if(M && (Math.abs(f.pos.x - M.x) > 420 || Math.abs(f.pos.z - M.z) > 420)) continue;
        let w = R.foeW.get(f); if(!w){ w = { id: "f" + (++R.foeN), ref: f, pos: f.pos, radius: Math.max(0.8, (f.scale || 1) * 0.9) }; R.foeW.set(f, w); }
        w.hp = f.hp; w.dead = f.dead; out.push(w);
      }
      return out;
    },
    hit: (w, dmg, o) => {
      const f = w.ref; if(!api.applyHit || !f){ if(env.hit) env.hit(w, dmg, o); return; }
      if(f.dead) return;
      const g = api.game ? api.game() : null, plain = plainFoe(f, g);
      const from = { pos: { x: o.from ? o.from.x : R.M.x, y: R.M.y, z: o.from ? o.from.z : R.M.z }, yaw: R.M.yaw, isPlayer: false, mech: true };
      const W0 = typeof window !== "undefined" ? window : globalThis, killHook = W0.__SL2kill, noDie = f.ckNoDie;
      // mech kills give no XP / ryo / loot / quest credit (the Colossus is non-canon and stays out of progression):
      // ordinary foes are tagged so the onEnemyKilled wrapper only queues their respawn; anything else cannot die to the mech
      if(plain){ f.__czHit = 1; W0.__SL2kill = null; } else f.ckNoDie = true;
      try{ api.applyHit(f, { dmg: Math.max(1, Math.round(dmg)), kind: "mech", knock: Math.min(o.knock || 6, 16), from, ignoreBlock: true }); }catch(e){}
      finally{ if(plain){ W0.__SL2kill = killHook; delete f.__czHit; } else f.ckNoDie = noDie; }
      if(plain && f.dead && R.M) R.M.stats.kills++;
    },
    push: (w, vx, vy, vz) => { const f = w.ref; if(f && f.knock && !f.dead){ f.knock.x += vx; f.knock.z += vz; if(vy > 0){ f.vy = vy; f.grounded = false; } } },
    hold: w => { const f = w.ref; if(f) f.stunT = Math.max(f.stunT || 0, 0.4); }
  };
  /* the game hooks, put on the live objects once each (they stay put if a module re-wraps them later: each wrapper calls on) */
  R.hooked = typeof WeakSet !== "undefined" ? new WeakSet() : new Set();
  R.hookCombat = () => {
    const g = api.game ? api.game() : null; if(!g) return;
    const pw = g.powers;
    if(pw && typeof pw.preHit === "function" && !R.hooked.has(pw)){ R.hooked.add(pw); const orig = pw.preHit;
      // foes that hit the hidden pilot hit the Colossus instead (the section nearest the attacker)
      pw.preHit = function(t, e){
        try{ if(t && t === g.player && R.me.where === "in" && enabled()){
          if(R.M && R.me.on === "own" && e && e.dmg > 0){ const fp = e.from && e.from.pos; const at = fp ? [fp.x, fp.y + 1 + (e.from.scale || 1) * 2, fp.z] : [R.M.x, R.M.y + 5, R.M.z]; C.damage(R.M, C.sectionAt(R.M, at), e.dmg * 1.5, { from: fp ? { x: fp.x, z: fp.z } : null, at, knock: e.knock }); }
          return "Armor"; } }catch(err){}
        return orig.apply(this, arguments);
      };
    }
    if(typeof g.onEnemyKilled === "function" && !R.hooked.has(g)){ R.hooked.add(g); const orig = g.onEnemyKilled;
      g.onEnemyKilled = function(e){
        if(e && e.__czHit){ // a mech kill: no XP, ryo, loot or quest credit; keep the world's respawns going
          try{ if(e.isBoss){ this.bossEngaged = false; if(!e.adminSpawn && Array.isArray(this.respawns)) this.respawns.push({ kind: "boss", t: 60 }); }
            else if(!e.adminSpawn && e.slot !== void 0 && Array.isArray(this.respawns)) this.respawns.push({ kind: "rogue", slot: e.slot, t: 14 }); }catch(err){}
          return;
        }
        return orig.apply(this, arguments);
      };
    }
    const ck = g.ck;
    if(ck && typeof ck.vx === "function" && !R.hooked.has(ck)){ R.hooked.add(ck); const orig = ck.vx;
      ck.vx = function(){ const o = orig.apply(this, arguments); try{ const s = {}; R.vx(s); if(s.cz || s.cr) return Object.assign({}, o || {}, s); }catch(err){} return o; };
    }
  };

  /* ---------------------------------------------------------------- the local person */
  R.mechPose = () => { // the mech the local player is around or inside: own, or a remote one
    if(R.me.on && R.me.on !== "own"){ const r = R.remotes.get(R.me.on); return r ? r.P : null; }
    return R.M ? { x: R.M.x, y: R.M.y + R.M.lift + R.M.hopY, z: R.M.z, yaw: R.M.yaw } : null;
  };
  R.interior = () => R.me.on && R.me.on !== "own" ? (R.remotes.get(R.me.on) || {}).I : R.M && R.M.I;
  const hatchWorld = (P, side) => { const p = C.HATCH_OUT[side], c = Math.cos(P.yaw), s = Math.sin(P.yaw); return [P.x + p[0] * c + p[2] * s, P.y, P.z - p[0] * s + p[2] * c]; };
  R.showPlayer = on => { if(api.showPlayer) api.showPlayer(on); else { const P = api.player; if(P && P.model) P.model.visible = !!on; } };
  R.board = (on, side) => {
    R.buildInside();
    R.me.where = "in"; R.me.on = on; R.me.W = L.makeWalker(side === "L" ? "lfoot" : "rfoot", { yaw: Math.PI }); R.me.W.yaw = 0; R.me.yaw = 0; R.me.pitch = -0.1;
    R.me.focus = null; R.anchor.visible = true; R.hud.show(true); R.touchShow(); R.aboard(true);
    const P = api.player; if(P){ P.__czLock = true; P.vy = 0; } R.showPlayer(false);
    R.snd.door(); toast("Aboard the TETSUGAMI · walk to the Command Center (spine lift, hip deck) · H for help");
    if(!R.save.ever){ R.save.ever = true; R.persist(); }
  };
  R.leave = (why) => {
    const P = api.player, MP = R.mechPose(); const side = R.me.W && R.me.W.room && R.me.W.room[0] === "r" ? "R" : "L";
    if(R.me.on === "own" && R.M){ C.leaveStation(R.M, myId()); }
    try{ if(R.sys.lock && R.M) X.endLock(R.sys, R.M.I, "everyone out"); R.sys.job = null; R.sys.drill = null; R.sys.med = 0; R.sys.say.length = 0; R.me.seatAnim = null; }catch(e){}
    let out = MP ? hatchWorld(MP, side) : null;
    // leaving a detached arm: step out next to it
    const arm = R.me.W && L.armOfRoom(R.me.W.room);
    if(arm && R.me.on === "own" && R.M && R.M.arms[arm].state !== "docked"){ const A = R.M.arms[arm]; out = [A.x + 6, R.ground(A.x + 6, A.z), A.z]; }
    R.me.where = "out"; R.me.on = null; R.me.W = null; R.me.req = null; R.me.focus = null; R.me.repair = null;
    if(R.anchor) R.anchor.visible = false; R.hud && R.hud.show(false); R.touch && R.touch.show(false); R.aboard(false); R.stowBtn(false); R.me.stowHere = false;
    if(R.M && R.me.wasOwn){ R.M.ck = null; } R.me.wasOwn = false;
    R.showPlayer(true);
    if(P){ P.__czLock = false; P.vy = 0; if(out && P.pos){ P.pos.x = out[0]; P.pos.z = out[2]; P.pos.y = R.ground(out[0], out[2]) + 0.2; } }
    api.state && (api.state.camOv = null); R.restoreNear(); R.restoreFog(); R.snd.stopHum(); if(why) toast(why);
    R.persist();
  };
  /* aboard: the game's jutsu bar, powers bar and combat buttons hide; the command bar shows */
  R.aboard = (on) => {
    on = !!on && !R.domGated;
    try{ ST.aboard(on, env.doc || null); }catch(e){}
    if(on && !R.cmd && typeof document !== "undefined"){ try{ R.cmd = new U.CmdBar(t => R.command(t)); }catch(e){} }
    if(R.cmd) R.cmd.show(!!on);
    if(on && !R.map && typeof document !== "undefined"){ try{ R.map = new U.DeckMap(id => R.mapPick(id)); R.map.toggle = () => R.toggleMap(); }catch(e){} }
    if(R.map){ if(on) R.map.showBtn(true); else R.map.hide(); }
    if(on) R.keys();
  };
  /* Enter (outside the box) opens the command bar while you are aboard; while it has focus no key reaches the game */
  R.keys = () => {
    if(R.keysOn || typeof window === "undefined" || !window.addEventListener) return; R.keysOn = true;
    const onKey = e => {
      if(R.me.where === "in" && !R.domGated && (e.code === "KeyM" || e.key === "m" || e.key === "M") && !(R.cmd && R.cmd.focused && R.cmd.focused()) && !(e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName || ""))){
        e.preventDefault && e.preventDefault(); e.stopPropagation && e.stopPropagation(); e.stopImmediatePropagation && e.stopImmediatePropagation();   // up51: the deck map, not the world map
        if(e.type === "keydown" && !e.repeat) R.toggleMap(); return; }
      if(R.me.where !== "in" || !R.cmd || !R.cmd.on) return;
      if(R.cmd.focused()){ if(e.target !== R.cmd.inp){ e.stopPropagation(); e.stopImmediatePropagation && e.stopImmediatePropagation(); } return; }
      if(e.type === "keydown" && (e.key === "Enter" || e.key === "/") && !(e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName || ""))){ e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation && e.stopImmediatePropagation(); R.cmd.focus(); }
    };
    R.onKey = onKey; window.addEventListener("keydown", onKey, true); window.addEventListener("keyup", onKey, true);
  };
  /* a typed command: the frame (or the crew) answers in the log */
  R.command = (text) => {
    const hud = R.hud; hud && hud.say("You", text);
    if(R.me.where !== "in"){ return null; }
    const own = R.me.on === "own" ? R.M : null;
    const P = K.parse(text);
    if(!own){ const r = { who: "TETSUGAMI", text: "Only the owner's crew can give me orders. Ask " + ((R.remotes.get(R.me.on) || {}).name || "the owner") + ".", ok: false }; hud && hud.say(r.who, r.text); return r; }
    const pp = api.player && api.player.pos;
    const r = K.exec(own, P.intent, P.arg, { W: R.W, ownerPos: R.me.where === "in" ? null : pp ? [pp.x, pp.y, pp.z] : null, site: [SITE.x, SITE.z], leave: () => R.leave("You step out through the heel hatch."), stow: () => R.stowCmd() });
    if(r && r.text) hud && hud.say(r.who, r.text);
    if(r && r.ok) R.snd.beep();
    R.lastCmd = { text, intent: P.intent, reply: r };
    return r;
  };
  R.touchShow = () => { if(!R.touch) return; const touch = !!(window.SL && window.SL.isTouch) || env.touch; R.touch.show(touch && R.me.where === "in" && !R.domGated); };

  /* ---------------------------------------------------------------- frame: update (from the input wrapper, before the game moves) */
  R.update = (dt, m) => {
    if(!enabled()) return; R.t += dt;
    R.buildWorld(); R.hookCombat();
    if(!R.hud && typeof document !== "undefined"){ R.hud = new U.HUD(); R.touch = new U.Touch(); }
    if(R.save.deployed || R.seq) R.ensureMech();
    const P = api.player, pp = P && P.pos;
    if(R.M && R.save.deployed && !R.seq && Math.hypot(R.M.x - SITE.x, R.M.z - SITE.z) > ST.PAD.hd && !R.save.back){ R.save.back = true; R.persist(); }   // up58: it has been out (and may come back to be stowed)
    if(!R.save.deployed && !R.seq && R.save.unlocked) R.stowedCare(dt);
    // multiplayer: keep syncing while a Colossus matters here
    R.net(dt);
    // the pilot's chakra powers your own frame while you are aboard (read fresh every frame: the game's own regen flows in)
    R.ckIn(P);
    // knocked out while aboard (a scripted death, a debug kill): out you go, the HUD comes back
    if(R.me.where === "in" && P && (P.dead || (Number.isFinite(P.hp) && P.hp <= 0))) R.leave("You were thrown from the Colossus.");
    // the hangar: never under the floor, trees kept off it as the forest streams back in
    if(pp && R.me.where !== "in" && R.pad != null){ if(ST.catchFall(ZONE, R.pad, P)) R.caught = (R.caught || 0) + 1; }
    if(pp && (R.sweepT -= dt) <= 0){ R.sweepT = 1.5; if(Math.hypot(pp.x - SITE.x, pp.z - SITE.z) < 900) R.sweep(false); }
    R.stepHatch(dt);
    if(R.me.where === "in"){
      const t = (R.touch && R.touch.take()) || { pressed: {}, held: {} };
      const inp = { move: { ...m.move }, look: { ...m.look }, pressed: { ...(m.pressed || {}), ...t.pressed }, held: { ...(m.held || {}), ...t.held }, dt, zoom: m.zoom || 0 };
      // the game must not act on this input (no attacks / movement of the hidden body)
      m.move = { x: 0, y: 0 }; m.pressed = {}; m.held = {}; m.look = { x: 0, y: 0 }; m.zoom = 0;
      R.inside(dt, inp, m.sens || 1);
      const MP = R.mechPose();
      if(R.me.where === "in" && MP && P && pp){ const hw = hatchWorld(MP, "L"); pp.x = hw[0]; pp.z = hw[2]; pp.y = R.ground(hw[0], hw[2]); P.vy = 0; P.__czLock = true; R.showPlayer(false); }
      R.hookCombat();   // hits on the hidden body are absorbed by the Colossus (see hookCombat)
      if(R.me.where === "in" && !MP) R.leave("The Colossus is gone. You are back outside.");
    } else if(pp){
      R.outside(dt, m, pp);
    }
    // the simulation
    if(R.M && (R.save.deployed || R.seq)){
      const ctx = { ownerOutside: R.me.where !== "in", ownerPos: pp ? [pp.x, pp.y, pp.z] : null, pilotOverride: !!(R.M.st.pilot.who && R.M.st.pilot.who.k !== "ai") };
      C.crewFill(R.M); C.step(R.M, dt, R.W); C.stepCrew(R.M, dt, R.W, ctx);
      const aboardOwn = R.me.where === "in" && R.me.on === "own";   // up52: the crew live on the decks (routine, battle stations, lockdowns)
      KR.step(R.M, dt, R.W, { ...ctx, S: aboardOwn ? R.sys : null, vis: aboardOwn && R.visRooms ? R.visRooms : null, lite: !!api.lite });
      const near = L.nearDoorFn([...(R.me.on === "own" && R.me.W ? [R.me.W] : []), ...R.M.crew.map(c => c.W), ...(R.M.hands || []).map(c => c.W), ...(R.M.staff || []).map(c => c.W), ...R.remoteCrewWalkers()]);
      L.stepInterior(R.M.I, dt, near);
      R.events();
      R.saveT -= dt; if(R.saveT <= 0){ R.saveT = 20; R.persist(); }
    }
    if(R.seq) R.stepSeq(dt);
    R.ckOut(P);
  };
  R.ckIn = (P) => {
    const M = R.M; if(!M) return;
    if(R.me.where === "in" && R.me.on === "own" && P && Number.isFinite(P.maxChakra) && P.maxChakra > 0){
      const cur = Number.isFinite(P.chakra) ? P.chakra : P.maxChakra; M.ck = { cur, max: P.maxChakra, in: cur }; R.me.wasOwn = true;
    } else if(M.ck && R.me.where !== "in"){ M.ck = null; }
  };
  R.ckOut = (P) => {
    const M = R.M; if(!M || !M.ck || !P || !Number.isFinite(M.ck.in)) return;
    const spent = M.ck.in - M.ck.cur; if(spent > 0 && Number.isFinite(P.chakra)) P.chakra = Math.max(0, P.chakra - spent);
    M.ck.in = M.ck.cur;
  };
  R.remoteCrewWalkers = () => { const out = []; for(const r of R.crewIn()) out.push(r.W); return out; };
  R.crewIn = () => { const out = []; const mp = R.mp(); if(!mp || !R.M) return out; for(const [id, r] of mp.remotes){ const c = r.vx && r.vx.cr && C.decodeCrew(r.vx.cr); if(c && c.m === R.M.owner && c.w && c.w.length >= 3) out.push({ id, name: r.s && r.s.name || "Player", W: { p: c.w.slice(0, 3), yaw: c.w[3] || 0, mode: c.st && R.M.st[c.st] && R.M.st[c.st].who && R.M.st[c.st].who.id === id ? "seat" : "walk", room: c.rm } }); } return out; };

  /* ---------------------------------------------------------------- outside: hatch, seals, terminal */
  R.outside = (dt, m, pp) => {
    let prompt = "";
    const dS = Math.hypot(pp.x - SITE.x, pp.z - SITE.z), pressed = m.pressed || {};
    if(R.seq && R.seq.cine && R.seq.t > 1 && (pressed.interact || pressed.jump)){ R.seq.cine = false; R.camS = null; api.state && (api.state.camOv = null); }
    if(dS < 170 && !R.save.unlocked && (R.hintT -= dt) <= 0){ R.hintT = 1e9; toast("A low mechanical hum rises from beneath the ground…", 5000); R.snd.tone("sine", 55, 50, 3, 0.08); }
    // seals
    for(const s of R.seals){
      const d = Math.hypot(pp.x - s.x, pp.z - s.z); const got = R.save.seals.includes(s.id);
      s.m.userData.glyph && (s.m.userData.glyph.visible = d < 60 || got); s.m.userData.glyph && (s.m.userData.glyph.material.opacity = got ? 1 : 0.5 + 0.5 * Math.sin(R.t * 3));
      if(d < 5 && !got){ prompt = "E · Touch the iron seal " + s.glyph; if(pressed.interact){ delete m.pressed.interact; R.save.seals.push(s.id); R.snd.announce(); toast(`Iron seal ${s.glyph} awakened (${R.save.seals.length}/4)`); if(R.save.seals.length >= 4 && !R.save.unlocked){ R.save.unlocked = true; toast("All four iron seals answer. Something vast stirs beneath " + (SITE.region || "the valley") + "…", 6000); } R.persist(); } }
    }
    // terminal
    const tw = R.termWorld(), dT = Math.hypot(pp.x - tw[0], pp.z - tw[2]);
    if(dT < 5){
      const dM = R.M ? Math.hypot(R.M.x - SITE.x, R.M.z - SITE.z) : 1e9, stowing = !!(R.seq && R.seq.kind === "stow"), onLift = !!(R.save.deployed && !R.seq && R.M && dM <= STOW.r);
      const stowWhy = onLift ? R.stowBlock() : "", canStow = onLift && R.save.back;
      if(!R.save.unlocked) prompt = `Ancient seal · ${R.save.seals.length}/4 iron seals awakened. Seek the stones around this valley.`;
      else if(stowing) prompt = "Hangar terminal · stowing the Colossus…";
      else if(!R.save.deployed && !R.seq) prompt = "E · Wake the Colossus (open the hangar)";
      else if(canStow) prompt = stowWhy ? "Hangar terminal · can't stow: " + stowWhy : "E · Stow the Colossus (lower it into the hangar)";
      else if(R.save.deployed && R.M && dM > 30) prompt = "E · Recall the Colossus to the hangar (safe reset)";
      else if(R.save.deployed && R.M && !R.seq && !onLift) prompt = "Hangar terminal · walk the Colossus onto the lift to stow it";
      else prompt = "Hangar terminal · the Colossus stands ready";
      if(pressed.interact && R.save.unlocked){ delete m.pressed.interact;
        if(!R.save.deployed && !R.seq) R.deploy();
        else if(canStow){ const why = R.stow("terminal"); if(why) toast("Can't stow: " + why); }
        else if(R.M && !R.seq && dM > 30){ const why = C.safeReset(R.M, [SITE.x, SITE.z, SITE.yaw + Math.PI]); toast(why || "Colossus recalled to the hangar."); } }
    }
    // own mech: hatch + keep the player out of its feet
    const mechs = [];
    if(R.M && R.save.deployed && !R.seq) mechs.push({ on: "own", P: { x: R.M.x, y: R.M.y, z: R.M.z, yaw: R.M.yaw }, ok: true });
    for(const [id, r] of R.remotes) if(r.S) mechs.push({ on: id, P: r.P, ok: true, name: r.name });
    for(const mm of mechs){
      for(const side of ["L", "R"]){
        const hw = hatchWorld(mm.P, side), d = Math.hypot(pp.x - hw[0], pp.z - hw[2]);
        if(d < 4.5 && Math.abs(pp.y - hw[1]) < 6){ prompt = "E · Board the Colossus" + (mm.name ? " (" + mm.name + ")" : "") + " · " + (side === "L" ? "left" : "right") + " heel hatch"; if(pressed.interact){ delete m.pressed.interact; R.board(mm.on, side); return; } }
        // feet are solid
        const fc = C.toWorld({ x: mm.P.x, z: mm.P.z, y: mm.P.y, yaw: mm.P.yaw, lift: 0, hopY: 0 }, [side === "L" ? 7 : -7, 0, 1.5]);
        const dx = pp.x - fc[0], dz = pp.z - fc[2], dd = Math.hypot(dx, dz);
        if(dd < 6.2 && pp.y < mm.P.y + 6 && dd > 0.01){ pp.x = fc[0] + dx / dd * 6.2; pp.z = fc[2] + dz / dd * 6.2; }
      }
    }
    // detached arms on the ground are solid too
    if(R.M) for(const l of C.worldLimbs(R.M)){ const dx = pp.x - l.x, dz = pp.z - l.z, dd = Math.hypot(dx, dz); if(dd < 4 && dd > 0.01 && pp.y < l.y + 30){ pp.x = l.x + dx / dd * 4; pp.z = l.z + dz / dd * 4; } }
    R.outPrompt = prompt;
    if(R.hud && !R.domGated){ R.hud.show(!!prompt); if(prompt) R.hud.render({ mode: "out", M: R.M, prompt }); }
  };

  /* ---------------------------------------------------------------- deployment sequence (hangar doors, lift) */
  R.deploy = () => {
    R.ensureMech(); const M = R.M; R.save.back = false;
    M.x = SITE.x; M.z = SITE.z; M.yaw = SITE.yaw + Math.PI; M.state = "dormant"; M.lift = -80; M.y = R.pad;
    R.X.root.visible = true; R.seq = { t: 0, len: SEQ.len, door: 0, cine: true, log: [] }; R.snd.alarm(); toast("HANGAR OPENING", 3000);
    // nobody stands on the hatch while it opens: step them back to the terminal
    const P = api.player, pp = P && P.pos; if(pp && R.H && R.inPit(pp.x, pp.z, 3)){ const tw = R.termWorld(); pp.x = tw[0]; pp.z = tw[2] + 3; pp.y = R.pad + 0.1; }
  };
  R.inPit = (x, z, m = 0) => { if(!R.H) return false; const lx = x - SITE.x, lz = z - SITE.z, c = Math.cos(SITE.yaw), s = Math.sin(SITE.yaw), u = lx * c - lz * s, v = lx * s + lz * c; return Math.abs(u) < R.H.pw + m && Math.abs(v) < R.H.pd + m; };
  /* the hatch meshes follow R.hatch: open (0 closed .. 1 fully apart), plat (0 down in the pit .. 1 at the pad) */
  R.applyHatch = () => {
    const H = R.H, h = R.hatch; if(!H) return;
    const crack = h.unlock ? Math.min(1, h.unlock) * 0.35 : 0;
    H.dl.position.x = -h.open * (H.pw + 1); H.dr.position.x = h.open * (H.pw + 1);
    H.dl.position.y = H.dr.position.y = crack * (1 - h.open);
    H.platform.position.y = H.top - 80 * (1 - h.plat) - 0.02;
    const lit = h.open > 0.01 || h.unlock > 0;
    H.seam && H.seam.material.color.setHex(lit ? (Math.sin(R.t * 10) > 0 ? 0xffa030 : 0x803808) : 0x331a08);
    H.pitLightMat && H.pitLightMat.color.setHex(h.open > 0.05 ? 0xffd890 : 0x222222);
  };
  R.stepSeq = (dt) => {
    if(R.seq.kind === "stow") return R.stepStow(dt);
    const S = R.seq, M = R.M, H = R.H, h = R.hatch; S.t += dt;
    const sm = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
    h.unlock = Math.min(1, S.t / SEQ.unlock);
    const was = h.open; h.open = sm((S.t - SEQ.unlock) / SEQ.doors); S.door = h.open;
    if(was <= 0 && h.open > 0){ R.snd.hydraulic(); R.snd.tone("sawtooth", 46, 38, SEQ.doors, 0.06); }
    const e = sm((S.t - SEQ.open) / SEQ.rise);
    M.lift = -80 * (1 - e); h.plat = e;
    S.log.push([S.t, h.open, M.lift]); if(S.log.length > 2000) S.log.shift();
    for(const l of H.lights) l.material.color.setHex(Math.sin(S.t * 8) > 0 ? 0xff2a2a : 0x551111);
    if(Math.floor(S.t * 2) !== Math.floor((S.t - dt) * 2) && S.t < SEQ.top) R.snd.alarm();
    if(R.fx){
      // dust blown out of the seam while the doors part, then smoke round the rising lift
      if(h.open > 0 && h.open < 1 && Math.random() < dt * 30){ const c = Math.cos(SITE.yaw), s = Math.sin(SITE.yaw), u = (Math.random() < 0.5 ? -1 : 1) * (h.open * (H.pw + 1)), v = (Math.random() - 0.5) * H.pd * 2;
        R.fx.smoke(SITE.x + u * c + v * s, R.pad + 0.6, SITE.z - u * s + v * c, 2); }
      if(S.t > SEQ.open && S.t < SEQ.top && Math.random() < dt * 10) R.fx.smoke(SITE.x + (Math.random() - 0.5) * 50, R.pad, SITE.z + (Math.random() - 0.5) * 40, 2);
    }
    if(S.t >= S.len){ R.seq = null; M.lift = 0; h.plat = 1; h.open = 1; h.unlock = 0; R.save.deployed = true; M.x = SITE.x; M.z = SITE.z; R.persist(); for(const l of H.lights) l.material.color.setHex(0x22aa55); api.state && (api.state.camOv = null); toast("The TETSUGAMI stands in the open. Board it through a heel hatch.", 5000); }
    R.applyHatch();
  };
  /* after the launch: once the Colossus walks off the lift, the platform sinks and the doors close behind it */
  R.stepHatch = (dt) => {
    if(R.seq || !R.H) return; const h = R.hatch, M = R.M;
    for(const [, o] of R.remotes) if(o.sw && o.P && Math.hypot(o.P.x - SITE.x, o.P.z - SITE.z) < 30){   // up58: another player's Colossus going down our lift
      h.open = Math.min(1, h.open + dt / 1.5); h.plat = Math.max(0, Math.min(1, 1 + (o.lf || 0) / 80)); h.closing = 0; R.applyHatch(); return; }
    const away = !M || !R.save.deployed || Math.hypot(M.x - SITE.x, M.z - SITE.z) > ST.PAD.hd - 4;
    if(away && (h.open > 0 || h.plat > 0)){
      if(!h.closing){ h.closing = 1; R.snd.hydraulic(); R.snd.alarm(); }
      if(h.plat > 0) h.plat = Math.max(0, h.plat - dt / 2);              // the lift goes back down first
      else { h.open = Math.max(0, h.open - dt / 2.5); if(R.fx && h.open > 0 && Math.random() < dt * 20) R.fx.smoke(SITE.x, R.pad + 0.6, SITE.z + (Math.random() - 0.5) * R.H.pd * 2, 1); }
      for(const l of R.H.lights) l.material.color.setHex(h.open > 0 && Math.sin(R.t * 8) > 0 ? 0xffa020 : 0x22aa55);
      if(h.open <= 0 && h.plat <= 0){ h.closing = 0; R.snd.door(); }
      R.applyHatch();
    }
  };
  /* the launch camera: from above the terminal, so you watch the hatch split and the Colossus rise through it */
  R.seqCamera = (cam) => {
    const S = R.seq, P = api.player && api.player.pos; if(!S || !S.cine || !P || R.me.where === "in" || !R.H) return false;
    if(Math.hypot(P.x - SITE.x, P.z - SITE.z) > 320) return false;
    const c = Math.cos(SITE.yaw), s = Math.sin(SITE.yaw), W = (u, y, v) => [SITE.x + u * c + v * s, y, SITE.z - u * s + v * c];
    const k = S.kind === "stow" ? Math.max(0, Math.min(1, 1 + R.M.lift / 80)) : Math.max(0, Math.min(1, (S.t - SEQ.open) / SEQ.rise)), top = R.pad;
    const pos = W(10 * k, top + 34 - 6 * k, ST.PAD.hd + 46 + 20 * k), look = W(0, top + Math.max(0, 40 + R.M.lift) * (k > 0 ? 1 : 0), -4 * (1 - k));
    const prev = R.camS || pos.concat(look), a = 0.12;
    const cur = prev.map((v, i) => v + ((pos.concat(look))[i] - v) * a); R.camS = cur;
    cam.position.set(cur[0], cur[1], cur[2]); cam.lookAt(cur[3], cur[4], cur[5]);
    api.state && (api.state.camOv = [[cur[0], cur[1], cur[2]], [cur[3], cur[4], cur[5]]]);
    return true;
  };

  /* ---------------------------------------------------------------- up58: stowing (put the Colossus back down its lift) */
  R.isTouch = () => { try{ return !!(typeof window !== "undefined" && window.SL && window.SL.isTouch) || !!env.touch; }catch(e){ return !!env.touch; } };
  R.padDist = () => R.M ? Math.hypot(R.M.x - SITE.x, R.M.z - SITE.z) : 1e9;
  R.padWorld = (u, v) => { const c = Math.cos(SITE.yaw), s = Math.sin(SITE.yaw); return [SITE.x + u * c + v * s, SITE.z - u * s + v * c]; };
  /* why the Colossus can't be stowed right now ("" = it can) */
  R.stowBlock = () => {
    const M = R.M; if(!M || !R.save || !R.save.deployed || R.seq) return "the Colossus isn't out";
    const d = R.padDist(); if(d > STOW.r) return "walk it onto the hangar lift first (" + Math.round(d) + " m out)";
    if(R.pad != null && Math.abs(M.y - R.pad) > STOW.level) return "it isn't standing level on the lift";
    if(M.state === "fallen" || M.state === "recover") return "stand the frame up first";
    if(M.hopY > 0.5 || M.dodge) return "land first";
    for(const s of ["L", "R"]) if(M.arms[s].state !== "docked") return "dock both arms first (recall them, or retrieve a downed arm)";
    if(M.recentDmg > 5 || M.atk || M.beam || (M.slam && !M.slam.done)) return "it's in combat";
    let n = 0; try{ for(const f of R.W.foes()){ if(f && f.pos && Math.hypot(f.pos.x - M.x, f.pos.z - M.z) < STOW.foeR) n++; } }catch(e){}
    if(n) return n + " hostile" + (n > 1 ? "s" : "") + " within " + STOW.foeR + " m";
    return "";
  };
  /* someone stepping off: on the pad deck beside the pit, by the terminal path, never in the hole or the trees */
  R.toSpot = (P) => { P = P || api.player; const pp = P && P.pos; if(!pp) return null; const w = R.padWorld(STOW_SPOT[0], STOW_SPOT[1]);
    pp.x = w[0]; pp.z = w[1]; pp.y = R.ground(w[0], w[1]) + 0.2; if("vy" in P) P.vy = 0; return w; };
  /* start it: everyone off, the save says stowed from now on (a reload mid-way lands in the hangar), then the timeline */
  R.stow = (src) => {
    const why = R.stowBlock(); if(why) return why;
    const M = R.M;
    if(R.me.where === "in") R.leave(R.me.on === "own" ? "You climb down and step off beside the hangar lift." : "");
    R.toSpot();
    for(const id of L.ST_IDS){ const w = M.st[id].who; if(w && w.k === "pl") C.leaveStation(M, w.id); }   // other players' seats freed (their side steps off on the flag)
    M.auto = null; M.order = "hold"; M._orderLock = true; M.drive = { mx: 0, my: 0, run: false }; M.target = null; M.guard = false; M.vel = 0; M.turnV = 0;
    Object.assign(R.save, C.saveData(M), { deployed: false });
    const h = R.hatch; h.closing = 0;
    R.seq = { kind: "stow", t: 0, len: STOW.len, door: 0, cine: true, log: [], from: [M.x, M.z, M.yaw], open0: h.open || 0, plat0: h.plat || 0, src: src || "" };
    R.me.stowArm = 0; R.stowBtn(false);
    R.snd.alarm(); toast("HANGAR LIFT · STOWING THE TETSUGAMI", 3000);
    R.persist();
    return "";
  };
  /* the command bar's "stow": only from the cockpit seats; away from the lift it sends the autopilot home first */
  R.stowCmd = () => {
    const W = R.me.W; if(!W || W.mode !== "seat" || (W.seat !== "pilot" && W.seat !== "commander")) return "take the pilot's or commander's seat first";
    if(R.save.deployed && !R.seq && R.padDist() > STOW.r) return "far";
    return R.stow("command");
  };
  /* in the cockpit (pilot / commander seat) once the frame has been out and come back onto the lift: E arms, E again stows
     (one press right after the "go to hangar" autopilot docks), U stands up; on a touch screen the STOW button does it */
  R.cockpitStow = (st, M, inp) => {
    const me = R.me, pr = inp.pressed || {}, dt = inp.dt || 1 / 60;
    me.stowArm = Math.max(0, (me.stowArm || 0) - dt);
    const tap = !!me.stowTap; me.stowTap = false;
    const here = !!(M && (st === "pilot" || st === "commander") && R.save.back && R.save.deployed && !R.seq && R.padDist() <= STOW.r);
    me.stowHere = here; if(!here){ me.stowArm = 0; me.stowWhy = ""; return ""; }
    me.stowWhy = R.stowBlock();
    if(me.stowWhy){ me.stowArm = 0; if(tap){ R.hud && R.hud.say("TETSUGAMI", "Can't stow: " + me.stowWhy + "."); toast("Can't stow: " + me.stowWhy); } return ""; }
    if(pr.formDown) return "stand";
    const ask = tap || (pr.interact && !R.isTouch() && me.holdE < 0.3);
    if(!ask) return "";
    if(me.stowArm > 0){ const why = R.stow("cockpit"); if(why){ toast("Can't stow: " + why); return "held"; } return "stowed"; }
    me.stowArm = STOW.arm; R.snd.beep(); R.hud && R.hud.say("TETSUGAMI", "Stow in the hangar? Press E again to confirm.");
    return "held";
  };
  /* the touch STOW button (its own element, shown only in the cockpit on the lift) */
  R.stowBtn = (on, armed) => {
    if(!on && !R.sbtn) return;
    try{
      if(on && !R.sbtn && typeof document !== "undefined" && document.createElement && document.body){
        const b = document.createElement("button"); b.id = "czStowBtn";
        b.style.cssText = "position:fixed;left:50%;bottom:34%;transform:translateX(-50%);z-index:60;padding:12px 22px;font:bold 16px system-ui,sans-serif;color:#04110f;background:#2ee8c8;border:0;border-radius:10px;box-shadow:0 2px 10px rgba(0,0,0,.5);touch-action:none";
        const dn = e => { try{ e.preventDefault && e.preventDefault(); e.stopPropagation && e.stopPropagation(); }catch(err){} R.me.stowTap = true; };
        b.addEventListener && b.addEventListener("pointerdown", dn); (document.body.appendChild || document.body.append).call(document.body, b); R.sbtn = b;
      }
      if(R.sbtn){ R.sbtn.style.display = on && !R.domGated ? "" : "none"; const t = armed ? "TAP AGAIN · STOW" : "📦 STOW"; if(R.sbtn.textContent !== t) R.sbtn.textContent = t; }
    }catch(e){}
  };
  /* the timeline */
  R.stepStow = (dt) => {
    const S = R.seq, M = R.M, H = R.H, h = R.hatch; S.t += dt;
    const sm = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
    // line up on the lift (centre, facing the way it came out) and kneel
    const a = sm(S.t / STOW.align), f = S.from, ty = SITE.yaw + Math.PI;
    M.x = f[0] + (SITE.x - f[0]) * a; M.z = f[1] + (SITE.z - f[1]) * a; M.yaw = f[2] + wrap(ty - f[2]) * a; M.y = R.pad;
    M.vel = 0; M.turnV = 0; M.drive = { mx: 0, my: 0, run: false }; M.auto = null; M.dodge = null; M.hopY = 0; M.hopV = 0; M.guard = false;
    if(S.t > STOW.align * 0.5 && M.state !== "kneel" && M.state !== "dormant"){ M.state = "kneel"; M.stateT = 0; }
    // the hatch: unlock, doors apart (the lift is up under them), the lift sinks with the frame, doors close
    h.unlock = Math.max(0, Math.min(1, (S.t - (STOW.align - 1)) / 1));
    const wasOpen = h.open;
    h.open = S.t < STOW.down ? Math.max(S.open0, sm((S.t - STOW.align) / STOW.doors)) : 1 - sm((S.t - STOW.down) / STOW.close); S.door = h.open;
    const e = sm((S.t - STOW.open) / STOW.lower);
    M.lift = -80 * e;
    h.plat = S.t < STOW.open ? (S.t >= STOW.align || S.open0 > 0 ? Math.max(S.plat0, S.open0 > 0 ? a : 1) : S.plat0) : 1 - e;
    if(!S.s1 && S.t >= STOW.align){ S.s1 = 1; R.snd.hydraulic(); R.snd.tone("sawtooth", 46, 38, STOW.doors, 0.06); }
    if(!S.s2 && S.t >= STOW.open){ S.s2 = 1; R.snd.tone("sawtooth", 60, 30, STOW.lower, 0.05); R.snd.hydraulic(); }
    if(!S.s3 && S.t >= STOW.down){ S.s3 = 1; R.snd.hydraulic(); }
    S.log.push([S.t, h.open, M.lift, h.plat]); if(S.log.length > 2000) S.log.shift();
    if(H) for(const l of H.lights) l.material.color.setHex(Math.sin(S.t * 8) > 0 ? 0xff2a2a : 0x551111);
    if(Math.floor(S.t * 2) !== Math.floor((S.t - dt) * 2) && S.t < STOW.down) R.snd.alarm();
    if(R.fx && H){
      const c = Math.cos(SITE.yaw), s = Math.sin(SITE.yaw);
      if(h.open > 0 && h.open < 1 && h.open !== wasOpen && Math.random() < dt * 30){ const u = (Math.random() < 0.5 ? -1 : 1) * (h.open * (H.pw + 1)), v = (Math.random() - 0.5) * H.pd * 2; R.fx.smoke(SITE.x + u * c + v * s, R.pad + 0.6, SITE.z - u * s + v * c, 2); }
      if(S.t > STOW.open && S.t < STOW.down && Math.random() < dt * 10) R.fx.smoke(SITE.x + (Math.random() - 0.5) * 50, R.pad, SITE.z + (Math.random() - 0.5) * 40, 2);
    }
    // nobody stands over the open pit: out to the nearest rim
    const P = api.player, pp = P && P.pos;
    if(pp && R.me.where !== "in" && H && h.open > 0.02 && R.inPit(pp.x, pp.z, 1.5)){
      const c = Math.cos(SITE.yaw), s = Math.sin(SITE.yaw), lx = pp.x - SITE.x, lz = pp.z - SITE.z; let u = lx * c - lz * s, v = lx * s + lz * c;
      if(H.pw - Math.abs(u) < H.pd - Math.abs(v)) u = (u < 0 ? -1 : 1) * (H.pw + 3); else v = (v < 0 ? -1 : 1) * (H.pd + 3);
      const w = R.padWorld(u, v); pp.x = w[0]; pp.z = w[1]; pp.y = R.ground(w[0], w[1]) + 0.1; R.pitPush = (R.pitPush || 0) + 1; }
    if(S.t >= S.len) R.finishStow();
    R.applyHatch();
  };
  R.finishStow = () => {
    const M = R.M, h = R.hatch; R.seq = null;
    Object.assign(M, { x: SITE.x, z: SITE.z, yaw: SITE.yaw + Math.PI, y: R.pad, lift: -80, state: "dormant", stateT: 0, reactorOn: false, boot: null, vel: 0, turnV: 0, atk: null, beam: null, slam: null,
      heat: 0, overheatT: 0, odT: 0, vulnT: 0, shieldT: 0, guard: false, auto: null, ck: null, drive: { mx: 0, my: 0, run: false } });
    h.open = 0; h.plat = 0; h.unlock = 0; h.closing = 0;
    if(typeof R.sys.cargo === "number") R.sys.cargo = 6;   // the cargo bay restocks at the hangar
    Object.assign(R.save, C.saveData(M), { deployed: false, back: false }); R.persist();
    if(R.X) R.X.root.visible = false;
    if(R.H) for(const l of R.H.lights) l.material.color.setHex(0x22aa55);
    api.state && (api.state.camOv = null); R.camS = null; R.snd.door();
    toast("The TETSUGAMI is stowed. Wake it again at the hangar terminal.", 5000);
  };
  /* stowed: the hangar crews patch it up (full strength in about 5 minutes of play) and restock its cargo */
  R.stowedCare = (dt) => {
    const hp = R.save.hp; if(!hp) return; let ch = false;
    for(const s of C.SEC){ const v = Number.isFinite(hp[s]) ? hp[s] : 1; if(v < 1){ hp[s] = Math.min(1, v + dt / 300); ch = true; if(R.M) R.M.hp[s] = Math.max(R.M.hp[s], hp[s] * C.SEC_MAX[s]); } }
    if(typeof R.sys.cargo === "number" && R.sys.cargo < 6) R.sys.cargo = 6;
    if(ch && (R.careT = (R.careT || 0) - dt) <= 0){ R.careT = 20; R.persist(); }
  };

  /* ---------------------------------------------------------------- inside */
  R.inside = (dt, inp, sens) => {
    const me = R.me, W = me.W, I = R.interior(); if(!W || !I) return;
    const own = me.on === "own", M = own ? R.M : null, rem = own ? null : R.remotes.get(me.on);
    const pr = inp.pressed, hd = inp.held;
    if(pr.pill){ R.panel(); }
    if(pr.czmap) R.toggleMap();
    // hold E: emergency exit from anywhere
    if(hd.interact) me.holdE += dt; else me.holdE = 0;
    if(me.holdE > 1.0 || pr.exit){ me.holdE = 0; R.leave("Emergency exit · you drop out through the heel hatch."); return; }
    if(W.mode === "seat"){
      R.seated(dt, inp, sens, M, rem);
    } else {
      me.yaw -= inp.look.x * 0.0042 * sens; me.pitch = Math.max(-1.3, Math.min(1.3, me.pitch - inp.look.y * 0.0035 * sens));
      const run = !!hd.dodge;
      L.walk(W, I, dt, { mx: inp.move.x, my: inp.move.y, yaw: me.yaw, run });
      W.yaw = me.yaw;
      if(inp.zoom){ me.camD = CM.zoomDist(me.camD == null ? CM.loadDist() : me.camD, inp.zoom); CM.saveDist(me.camD); }   // up61: wheel / pinch: first person .. 4 m
      L.rescue(W, I);
      // the lift car: number keys pick a floor
      const car = L.carOf(W, I); if(car){ for(let i = 0; i < car.stops.length; i++) if(pr["jutsu" + (i + 1)]) R.callLift(car.id, i); }
      // interact
      const near = L.nearby(W, I)[0]; me.near = near;
      if(me.repair){ me.repair.t -= dt; if(me.repair.t <= 0){ if(M){ const got = C.repair(M, me.repair.sec, C.SEC_MAX[me.repair.sec] * 0.35); R.hud.say("You", "Repaired " + L.SEC_NAME[me.repair.sec] + " +" + Math.round(got / C.SEC_MAX[me.repair.sec] * 100) + "%"); } else R.queue("repair", me.repair.sec); me.repair = null; R.snd.beep(); } }
      if(pr.interact && near) R.use(near, M, rem, I);
    }
    R.deckTick(dt);
    if(me.req && rem){ const st = rem.S && rem.S.st[me.req]; if(st === myId()){ L.sit(W, me.req); me.req = null; R.snd.beep(); } else if(rem.reqT && R.t - rem.reqT > 3){ toast("That station is taken."); me.req = null; } }
  };
  /* ---------------------------------------------------------------- up51: the decks (colossus_int.js does the logic) */
  R.deckCtx = () => {
    const me = R.me, W = me.W, own = me.on === "own", M = own ? R.M : null, MP = R.mechPose();
    const foes = []; try{ for(const f of R.W.foes()){ if(f && f.pos) foes.push({ x: f.pos.x, z: f.pos.z, boss: !!(api.game && api.game() && f === api.game().boss) }); } }catch(e){}
    return { P: api.player, W, prof: prof(), I: R.interior(), foes, pose: MP ? { x: MP.x, z: MP.z, yaw: MP.yaw } : null, site: [SITE.x, SITE.z],
      atHangar: !!(R.M && Math.hypot(R.M.x - SITE.x, R.M.z - SITE.z) < 70), crewNear: M && W ? KR.helpers(M, W.room).length : 0, boost: M && W ? KR.bonus(M, W.room) : null,
      crew: M ? KR.rollCall(M) : [], allies: R.remotes ? R.remotes.size : 0 };
  };
  R.gearText = () => {
    const p = prof() || {}, eq = p.equipment || {}, inv = p.inventory || {}, nm = v => v ? String(v).replace(/^g\d_/, "").replace(/_/g, " ") : "none";
    const P = api.player || {}, items = Object.keys(inv).filter(k => inv[k] > 0).slice(0, 8).map(k => nm(k) + " ×" + inv[k]).join(", ");
    return "Weapon " + nm(eq.weapon) + " · armor " + nm(eq.armor) + " · head " + nm(eq.head) + " · feet " + nm(eq.feet) + (Number.isFinite(P.maxHp) ? " · HP " + Math.round(P.hp) + "/" + Math.round(P.maxHp) : "") + (items ? " · pack: " + items : "");
  };
  R.deckResult = (r, p) => {
    const me = R.me, M = me.on === "own" ? R.M : null;
    if(r.act === "map"){ R.toggleMap(true); }
    else if(r.act === "paint"){ R.panel(true); }
    else if(r.act === "leave"){ R.leave("Escape pod launched · you land beside the Colossus."); return; }
    else if(r.act === "gear"){ R.hud && R.hud.say("Armory", R.gearText()); }
    else if(r.act === "record"){ const st = M ? M.stats : null; R.hud && R.hud.say("Lounge", st ? "Service record · " + st.kills + " defeated · " + Math.round(st.dmgDealt) + " damage dealt · " + Math.round(st.dmgTaken) + " taken" : "Service record unavailable"); }
    else if(r.act === "diag"){ R.hud && R.hud.say("Diagnostics", r.text); }
    toast(r.text); if(r.ok){ R.snd.beep(); if(p.kind === "boiler" || p.kind === "coolant") R.snd.steam(); if(p.kind === "transform" || p.kind === "engine") R.snd.hydraulic(); } else R.snd.tone && R.snd.tone("square", 220, 180, 0.12, 0.03);
  };
  R.deckTick = (dt) => {
    const me = R.me, W = me.W; if(!W || me.where !== "in") return;
    const own = me.on === "own", M = own ? R.M : null, I = R.interior(); if(!I) return;
    const S = R.sys; X.step(S, M, dt, { P: api.player, W, I, aboard: true, room: W.room, crewNear: M ? KR.helpers(M, W.room).length : 0, boost: M ? KR.bonus(M, W.room) : null });
    while(S.say.length){ const m = S.say.shift(); R.hud && R.hud.say(m.who, m.text); if(/LOCKDOWN|DESTROYED|critical/.test(m.text)){ R.snd.siren(); me.shake = Math.max(me.shake, 0.6); } else R.snd.announce(); }
    // footsteps on the deck plates
    if(W.mode === "walk"){ const lf = me.lastFoot || W.p; R.footD = (R.footD || 0) + Math.hypot(W.p[0] - lf[0], W.p[2] - lf[2]); me.lastFoot = [...W.p]; if(R.footD > 0.75){ R.footD = 0; R.snd.foot(W.room.startsWith("dk_") ? 1 : 1.3); } }
    if(S.lock && X.deckOf(W.room) === S.lock.deck) R.snd.siren();
    if(S.music && W.room === "dk_lounge" && (R.musT = (R.musT || 0) - dt) <= 0){ R.musT = 0.55; R.musN = (R.musN || 0) + 1; R.snd.note([0, 2, 4, 3, 1, 5, 4, 2][R.musN % 8]); }
    if(S.drill && W.room === "dk_train" && S.drill.score !== R.drillShown){ R.drillShown = S.drill.score; if(S.drill.score) R.snd.chime(); }
    if(R.map && R.map.on && (R.mapT = (R.mapT || 0) - dt) <= 0){ R.mapT = 0.5; R.mapRender(); }
  };
  R.toggleMap = (on) => { if(!R.map || R.domGated) return; R.map.show(on == null ? !R.map.on : !!on); if(R.map.on) R.mapRender(); R.snd.beep(); };
  R.mapRender = (info) => {
    const me = R.me, W = me.W, I = R.interior(); if(!R.map || !W || !I) return;
    const own = me.on === "own", h = own && R.M ? C.ratios(R.M) : ((R.remotes.get(me.on) || {}).S || {}).h || null;
    let txt = info; if(txt == null && R.map.goal){ const g = R.map.goal, inf = X.infoOf(g) || {}, st = X.directions(W.room, g); txt = (L.ROOM[g] ? L.ROOM[g].name : g) + (inf.func ? " · " + inf.func : "") + (st.length ? " · Route: " + st.join(" → ") : g === W.room ? " · you are here" : ""); }
    R.map.render({ decks: X.mapData(R.sys, I, h, W), info: txt || "" });
  };
  R.mapPick = (id) => { R.mapRender(); };
  R.deckMini = (W) => {
    const S = R.sys, out = [], MP = R.mechPose();
    if(W){ const dk = X.deckOf(W.room); if(dk && W.mode !== "seat") out.push("Deck: " + (dk === "limbs" ? "Arms & Legs" : ({ cmd: "Command", ops: "Operations", eng: "Engineering", crew: "Crew", lower: "Lower" }[dk] || dk))); }
    if(S.lock) out.push(`<span class="lk">LOCKDOWN · ${Math.max(0, X.LOCK.max - Math.floor(S.lock.t))} s · override at a sealed door${S.lock.help ? " · " + S.lock.help + " on the seal" : ""}</span>`);
    const M = R.me.on === "own" ? R.M : null;   // up52: who is here with you, and what their help is worth
    if(M && W && W.mode !== "seat"){ const here = KR.present(M, W.room); if(here.length){ const b = KR.bonus(M, W.room); out.push("Crew here: " + here.slice(0, 3).map(c => c.name).join(", ") + (here.length > 3 ? " +" + (here.length - 3) : "") + (b.n && b.text ? ` · <span style="color:#8fffb0">${b.text}</span>` : "")); } }
    if(M && M.rt && M.rt.cond === "battle" && M.rt.lastTrig && M.aiOn) out.push(`<span style="color:#ff8a6a">Crew: battle stations</span>`);
    if(S.job) out.push(`${S.job.name}<div class="jb"><i style="width:${Math.min(100, S.job.t / S.job.len * 100).toFixed(0)}%"></i></div>`);
    if(S.wp && MP) out.push("Waypoint: " + S.wp.name + " · " + Math.round(Math.hypot(S.wp.x - MP.x, S.wp.z - MP.z)) + " m " + X.bearing(MP, S.wp.x, S.wp.z));
    if(S.scan) out.push("Scan: " + S.scan.foes.length + " contacts" + (S.scan.foes[0] ? " · nearest " + S.scan.foes[0].d + " m " + S.scan.foes[0].dir : ""));
    if(S.drill) out.push("Drill: " + S.drill.score + " pads · " + Math.ceil(S.drill.t) + " s");
    if(S.med > 0) out.push("Medbay: healing"); if(S.fed > 0) out.push("Fed: healing");
    if(S.parts || S.kits || S.rations) out.push("Parts " + S.parts + " · kits " + S.kits + " · rations " + S.rations);
    if(S.stance !== "balanced") out.push("Frame mode: " + X.STANCES[S.stance].name);
    return out.length ? `<div class="czMini">${out.map(l => `<div>${l}</div>`).join("")}</div>` : "";
  };
  R.deckRender = (I, t, h, on, heat) => {
    const me = R.me, W = me.W, IN = R.IN; if(!IN || !W) return;
    const vis = X.visibleRooms(W); DG.cull(IN, vis); R.visRooms = vis;
    const S = R.sys, su = S.startup;
    DG.animate(IN, t, 1 / 60, { on, heat, h, aux: S.aux, drill: S.drill, padVisible: vis.has("dk_train"), boot: su ? Math.min(1, su.t / 5) : null });
    // lockdown: the sealed deck strobes red; the start-up sequence lights the decks one after another, bottom to top
    if(S.lock){ const lv = X.deckRooms(S.lock.deck); for(const id of lv){ const m = IN.roomMats[id]; if(m && vis.has(id)) m.color.setRGB(0.75 + 0.25 * Math.sin(t * 9), 0.18, 0.15); } }
    if(su){ const order = ["lower", "crew", "eng", "ops", "cmd"]; for(const id of vis){ const dk = X.deckOf(id), i = order.indexOf(dk), m = IN.roomMats[id]; if(!m) continue; const k = Math.max(0.12, Math.min(1, (su.t - (i < 0 ? 0 : i * 0.8)) / 0.6)); m.color.multiplyScalar(k); }
      if(su.t < 4 && W.mode === "seat") me.shake = Math.max(me.shake, 0.15); }
    // steam when the frame runs hot
    if(R.fx && on && heat > 60 && IN.dk && Math.random() < 0.08 * (heat / 100)){ const e = IN.dk.steam[Math.floor(Math.random() * IN.dk.steam.length)]; if(vis.has(e.room)){ const w = IN.body.localToWorld(new T.Vector3(e.p[0], e.p[1], e.p[2])); R.fx.smoke(w.x, w.y, w.z, 1); if(Math.random() < 0.3) R.snd.steam(); } }
    // deck displays, twice a second, only when one is in sight
    if((R._dispT = (R._dispT || 0) - 1 / 60) <= 0 && DG.displaysInView(IN)){ R._dispT = 0.5; DG.drawDisplays(IN, R.dispData(h, on, heat, t)); }
  };
  R.dispData = (h, on, heat, t) => {
    const M = R.M, MP = R.mechPose(), S = R.sys, k = 110 / 240, V = { t, on, heat: (heat || 0) / 100, h, stance: X.STANCES[S.stance] ? X.STANCES[S.stance].name : "", foes: [], allies: [] };
    const toUV = (x, z) => { const dx = x - MP.x, dz = z - MP.z, cs = Math.cos(-MP.yaw), sn = Math.sin(-MP.yaw), u = dx * cs + dz * sn, v = -dx * sn + dz * cs; return Math.hypot(u, v) < 240 ? { u: -u * k, v: -v * k } : null; };
    if(MP){ try{ for(const f of R.W.foes()){ const p = toUV(f.pos.x, f.pos.z); if(p) V.foes.push({ ...p, boss: !!(api.game && api.game() && f === api.game().boss) }); } }catch(e){}
      for(const [, r] of R.remotes) if(r.P){ const p = toUV(r.P.x, r.P.z); if(p) V.allies.push(p); }
      if(S.wp){ const p = toUV(S.wp.x, S.wp.z); if(p) V.wp = p; V.wpText = S.wp.name + " · " + Math.round(Math.hypot(S.wp.x - MP.x, S.wp.z - MP.z)) + " m " + X.bearing(MP, S.wp.x, S.wp.z); }
      V.yaw = MP.yaw; }
    if(M){ V.armor = C.integrity(M); V.energy = M.energy / C.SPEC.eMax; V.power = M.power; V.auto = !!M.auto; V.weapons = Object.values(M.cd).some(v => v > 0) ? "cycling" : "ready"; }
    else { V.armor = h ? C.SEC.reduce((a, s) => a + (h[s] || 0), 0) / C.SEC.length : 1; V.energy = 1; }
    V.secs = C.SEC.map(s => [L.SEC_NAME[s].split(" ·")[0], h && h[s] != null ? h[s] : 1]);
    const bad = V.secs.filter(x => x[1] < 0.5).length; V.systems = bad ? bad + " sections damaged" : "nominal"; V.lock = S.lock ? S.lock.deck.toUpperCase() : ""; V.scan = S.scan ? S.scan.foes.length + " contacts" : "";
    return V;
  };
  R.callLift = (id, stop) => { const own = R.me.on === "own"; if(own) L.callElev(R.M.I, id, stop); else { R.me.call = [id, stop, ++R.me.callSeq]; } R.snd.beep(); };
  R.queue = (cmd, arg) => { R.me.q.push([++R.me.cmdSeq, cmd, arg || ""]); if(R.me.q.length > 4) R.me.q.shift(); };
  R.use = (near, M, rem, I) => {
    const W = R.me.W, me = R.me;
    if(near.kind === "station"){
      if(M){ const r = C.takeStation(M, near.id, { k: "me", id: myId(), name: myName() }); if(r.ok){ me.seatAnim = { t: 0, from: [W.p[0], W.p[1] + L.BODY.eye, W.p[2]] }; L.sit(W, near.id); R.snd.beep(); me.focus = near.id; if(near.id === "pilot" && M.state === "dormant"){ C.startBoot(M); R.snd.startup(); R.sys.startup = { t: 0 }; } } else toast("Station " + L.STATION[near.id].short + ": " + r.why); }
      else if(rem){ me.req = near.id; rem.reqT = R.t; toast("Requesting " + L.STATION[near.id].name + "…", 1500); }
    } else if(near.kind === "plat"){ const r = L.boardPlat(W, I, near.id); if(r === "ride"){ R.snd.hydraulic(); } else if(r === "called"){ R.snd.beep(); toast("Service lift called · " + L.PLAT[near.id].name, 1400); } }
    else if(near.kind === "hatch"){ R.leave(); }
    else if(near.kind === "call"){ R.callLift(near.id, near.stop); }
    else if(near.kind === "car"){ const s = I.elevs[near.id], e = L.ELEV[near.id]; R.callLift(near.id, (s.at + 1) % e.stops.length); toast("Lift → " + e.stops[(s.at + 1) % e.stops.length].name, 1200); }
    else if(near.kind === "door" && I.doors[near.id].lock === "LOCKDOWN"){ const why = X.startJob(R.sys, "lockdown", "Lockdown override", W); toast(why || "Overriding the lockdown… (" + X.LOCK.override + " s)", 2000); if(!why) R.snd.hydraulic(); }
    else if(near.kind === "door"){ const ds = I.doors[near.id]; if(ds.lock) toast("Locked: " + ds.lock); else if(ds.jam){ if(M){ ds.forced = 1; toast("You force the jammed door open."); R.snd.door(); } else R.queue("force", near.id); } }
    else if(near.kind === "panel"){
      const p = L.PANEL[near.id];
      const dr = X.use(R.sys, M, p, R.deckCtx());   // up51: the deck terminals
      if(dr){ R.deckResult(dr, p); return; }
      if(!M){ toast("Only the owner's crew can use this panel from your side right now."); return; }
      if(p.kind === "repair"){ if(C.ratio(M, p.sec) >= 1) toast(L.SEC_NAME[p.sec] + " is at full strength."); else { me.repair = { t: 3, sec: p.sec }; toast("Repairing " + L.SEC_NAME[p.sec] + "… (3 s)", 2500); R.snd.hydraulic(); } }
      else if(p.kind === "power"){ const modes = Object.keys(C.POWER_MODES), nx = modes[(modes.indexOf(M.power) + 1) % modes.length]; C.setPower(M, nx); M._powerLock = true; toast("Power distribution: " + nx.toUpperCase()); }
      else if(p.kind === "shutdown"){ if(M.reactorOn){ C.shutdown(M, "manual"); R.snd.shutdown(); } else { if(C.restart(M)) R.snd.startup(); else toast("Reactor can't restart: repair it first (above 15%)."); } }
      else if(p.kind === "emergency"){ for(const id in M.I.doors) if(M.I.doors[id].jam) M.I.doors[id].forced = 1; C.vent(M); if(M.state === "fallen") M.fallT = Math.min(M.fallT, 0.3); toast("Emergency controls: jammed doors forced, heat vented."); R.snd.alarm(); }
      else if(p.kind === "override"){ M.aiOn = !M.aiOn; if(!M.aiOn) C.crewOff(M); toast("Manual override · AI crew " + (M.aiOn ? "ON" : "OFF")); }
      else if(p.kind === "stabilizer"){ if(M.state === "fallen"){ M.fallT = Math.min(M.fallT, 0.3); toast("Stabilizers reset · standing up"); } else toast("Stabilizers calibrated."); M.alerts = M.alerts.filter(a => a.key !== "fall"); }
      else if(p.kind === "eject"){ R.leave("Arm emergency hatch · you climb out."); }
    }
  };
  R.seated = (dt, inp, sens, M, rem) => {
    const me = R.me, W = me.W, st = W.seat, pr = inp.pressed, hd = inp.held, pid = myId();
    // look around a little (more in the outside view)
    me.yaw = Math.max(-1.4, Math.min(1.4, me.yaw - inp.look.x * 0.0035 * sens)); me.pitch = Math.max(-0.9, Math.min(0.7, me.pitch - inp.look.y * 0.003 * sens));
    const sw = R.cockpitStow(st, M, inp);   // up58: back on the hangar lift: E (twice) stows, U stands
    if(sw === "stowed" || sw === "held") return;
    if((pr.interact && me.holdE < 0.3) || sw === "stand"){ // stand up
      if(M){ C.leaveStation(M, pid); if(M.arms.L.ctrl === pid) M.arms.L.ctrl = ""; if(M.arms.R.ctrl === pid) M.arms.R.ctrl = ""; }
      L.stand(W); me.focus = null; me.yaw = W.yaw; me.pitch = -0.1; R.snd.beep(); return;
    }
    if(pr.sage) me.view = me.view === "ext" ? "cock" : "ext";
    if(pr.realm && (st === "pilot" || st === "commander")){ const order = ["pilot", "larm", "rarm"]; me.focus = order[(order.indexOf(me.focus || "pilot") + 1) % 3]; toast("Controlling: " + (me.focus === "pilot" ? "MOVEMENT" : me.focus === "larm" ? "LEFT ARM" : "RIGHT ARM"), 1400); }
    if(st === "larm" || st === "rarm") me.focus = st;
    const focus = me.focus || st;
    const run = (cmd, arg) => { if(M){ const why = C.runCommand(M, pid, cmd, arg, R.W); if(why && why !== "busy") R.hud && R.hud.say("TETSUGAMI", why); return why; } R.queue(cmd, arg); return ""; };
    const D = { mx: inp.move.x, my: inp.move.y, run: !!hd.dodge, up: hd.jump ? 1 : hd.dodge ? -1 : 0 };
    me.drive = D;
    if(focus === "larm" || focus === "rarm"){
      const side = focus === "larm" ? "L" : "R";
      if(M){ if(C.mayRun(M, pid, focus)){ C.armDrive(M, side, D); M.arms[side].ctrl = pid; } if(st === "pilot") M.drive = { mx: 0, my: 0, run: false }; }
      if(pr.light) run("punch", side); if(pr.heavy) run("grab", side); if(pr.jutsu10) run(M && M.arms[side].state === "dead" || M && M.arms[side].state === "wreck" ? "retrieve" : "recall", side);
      if(pr.jutsu1) run("rocket", side); if(pr.jutsu6) run("launch", side); if(pr.formSkill) run("detach", side);
      if(M){ const other = side === "L" ? "R" : "L"; if(M.arms[other].ctrl === pid) M.arms[other].ctrl = ""; }
    } else if(st === "pilot"){
      if(M){ if(M.arms.L.ctrl === pid) M.arms.L.ctrl = ""; if(M.arms.R.ctrl === pid) M.arms.R.ctrl = ""; M.drive = { mx: D.mx, my: D.my, run: D.run };
        if(hd.block && !M.guard){ M.guard = true; me.guardHold = true; } else if(!hd.block && me.guardHold){ M.guard = false; me.guardHold = false; } }
      if(pr.light) run("light"); if(pr.heavy) run("heavy"); if(pr.throw) run("kick"); if(pr.jump) run("hop"); if(pr.baryon) run("dodge", D.mx >= 0 ? 1 : -1); if(pr.formUp) run("kneel");
    }
    // abilities by number (any station: the core decides who may run what)
    const AK = { jutsu1: "rocket", jutsu2: "slam", jutsu3: "cannon", jutsu4: "shield", jutsu5: "burst", jutsu6: "launch", jutsu7: "guard", jutsu8: "overdrive" };
    if(focus === "pilot" || focus === "commander" || st === "weapons" || st === "defense" || st === "reactor"){
      if(st === "reactor" && (pr.jutsu1 || pr.jutsu2 || pr.jutsu3 || pr.jutsu4)){ const mode = pr.jutsu1 ? "balanced" : pr.jutsu2 ? "mobility" : pr.jutsu3 ? "weapons" : "defense"; run("power", mode); if(M) M._powerLock = true; }
      else for(const k in AK) if(pr[k]) run(AK[k]);
      if(pr.jutsu9) run("vent"); if(pr.jutsu10){ run("recall", "L"); run("recall", "R"); if(M) for(const s of ["L", "R"]) if(M.arms[s].state === "dead" || M.arms[s].state === "wreck") C.retrieveArm(M, s); }
      if(st === "weapons" && pr.light) run("cannon"); if(st === "defense" && pr.block) run("guard");
      if(st === "reactor" && pr.realm) run("restart");
    }
    if(pr.origin) run("target", "next"); if(pr.gates) run("order"); if(pr.fullbeast) run("ai");
  };

  /* ---------------------------------------------------------------- events -> sound, effects, HUD log, camera shake */
  R.events = () => {
    const M = R.M, list = C.eventsSince(M, R.evN); if(!list.length) return; R.evN = list[list.length - 1].n;
    const me = R.me, inside = me.where === "in" && me.on === "own", P = api.player && api.player.pos;
    const dist = (x, z) => P ? Math.hypot(x - P.x, z - P.z) : 0, near = (x, z) => inside ? 1 : Math.max(0, 1 - dist(x, z) / 600);
    for(const e of list){
      switch(e.k){
        case "step": { const n = near(e.x, e.z); if(n > 0.02) R.snd.step(e.pw, n); R.fx && R.fx.ring(e.x, e.y, e.z, 10 + e.pw * 10, 0xd8c8a0, 0.8); if(inside) me.shake = Math.max(me.shake, 0.25 * e.pw + 0.1); if(R.fx && e.pw > 0.4) R.fx.smoke(e.x, e.y, e.z, 2); break; }
        case "impact": R.snd.impact(e.kind === "heavy" || e.kind === "rocket"); if(R.fx && e.x != null) R.fx.sparks(e.x, e.y, e.z, 26, 22); else if(R.fx){ const f = C.toWorld(M, [0, 30, 26]); R.fx.sparks(f[0], f[1], f[2], 18, 18); } break;
        case "aoe": if(R.fx) R.fx.ring(e.x, e.y, e.z, e.r, e.kind === "burst" ? 0x7ff6ff : 0xffd8a0, 1.1); R.snd.impact(true); break;
        case "shake": me.shake = Math.max(me.shake, e.amp * (inside ? 1 : near(M.x, M.z))); break;
        case "hit": if(R.fx && e.x != null) R.fx.sparks(e.x, e.y, e.z, 10, 12); if(inside) me.shake = Math.max(me.shake, 0.2); break;
        case "abil": if(e.id === "cannon") R.snd.charge(); if(e.id === "rocket" || e.id === "launch") R.snd.launch(); if(e.id === "shield" || e.id === "overdrive") R.snd.announce(); R.hud && R.hud.say("TETSUGAMI", C.ABIL[e.id].name); break;
        case "deny": break;
        case "alert": if(e.lvl >= 2) R.snd.alarm(); break;
        case "say": { let tx = e.text; if(tx === "Docked at the hangar."){ const why = R.stowBlock(); tx = why ? "Docked at the hangar. Can't stow yet: " + why + "." : R.isTouch() ? "Docked. Tap STOW to stow it." : "Docked. Press E to stow it."; }
          R.hud && R.hud.say(e.who, tx); R.bubbles.set(e.who, { text: tx, t: R.t }); break; }
        case "arrive": if(e.why === "hangar"){ R.save.back = true; R.me.stowArm = 8; } break;
        case "chat": R.bubbles.set(e.who, { text: e.text, t: R.t }); break;   // up52: crew chatter, a bubble only (no log line)
        case "boot": R.snd.announce(); break;
        case "online": R.snd.announce(); R.hud && R.hud.say("TETSUGAMI", "All systems online. Crew, to your stations."); break;
        case "shutdown": R.snd.shutdown(); break;
        case "fall": R.snd.impact(true); me.shake = 2; break;
        case "armLaunch": R.snd.launch(); break;
        case "armDock": R.snd.hydraulic(); break;
        case "secDown": R.snd.alarm(); break;
        case "station": if(e.kind === "ai" || e.kind === "") break; R.hud && e.who && R.hud.say("TETSUGAMI", e.who + " took " + L.STATION[e.id].short); break;
      }
    }
  };

  /* ---------------------------------------------------------------- render: models, interior, camera (last word before the frame) */
  R.render = () => {
    if(!enabled() || !R.built) return false;
    const t = R.t, M = R.M, X = R.X, me = R.me, cam = api.camera;
    if(R.fx) R.fx.step(1 / 60);
    if(M && X){
      X.root.visible = !!(R.save.deployed || R.seq);
      X.root.position.set(M.x, M.y + M.lift + M.hopY, M.z); X.root.rotation.y = M.yaw;
      G.pose(X, { ...M, atk: M.atk ? M.atk.kind[0] + (M.atk.arm || "") : "", od: M.odT > 0, vuln: M.vulnT > 0, shield: M.shieldT > 0, slam: !!M.slam, beam: !!M.beam }, t);
      R.placeArms(X, M.arms, (s) => C.ratio(M, s === "L" ? "larm" : "rarm"));
      const B = M.beam; if(R.fx){ const on = B && B.t > B.charge && M.beamDir; R.fx.beam(M.beamFrom || [0, 0, 0], M.beamDir || [0, 0, 1], 230, on); }
      if(R.fx && Math.random() < 0.3) for(const s of C.SEC){ const r = C.ratio(M, s); if(r < 0.5 && Math.random() < (0.5 - r)){ const off = { head: [0, 66, 0], chest: [0, 50, 6], reactor: [0, 50, 8], larm: [15, 45, 0], rarm: [-15, 45, 0], lleg: [7, 20, 0], rleg: [-7, 20, 0] }[s]; const w = C.toWorld(M, off); R.fx.sparks(w[0], w[1], w[2], 4, 10); if(r < 0.25) R.fx.smoke(w[0], w[1], w[2], 1); } }
    }
    for(const [, r] of R.remotes) R.renderRemote(r, t);
    if(R.seq) R.seqCamera(cam); else R.camS = null;
    // interior
    if(me.where === "in" && R.IN){
      const MP = R.mechPose(); const I = R.interior();
      if(MP && I){
        R.anchor.position.set(MP.x, MP.y, MP.z); R.anchor.rotation.y = MP.yaw;
        const armsState = me.on === "own" ? M.arms : (R.remotes.get(me.on).S || {}).arms || {};
        const rigs = me.on === "own" ? X.rigs : R.remotes.get(me.on).X.rigs;
        for(const s of ["L", "R"]){ const g = R.IN.arms[s], docked = !armsState[s] || armsState[s].state === "docked";
          if(docked){ if(g.parent !== R.IN.body){ R.IN.body.add(g); g.position.set(0, 0, 0); } }
          else if(g.parent !== rigs[s].inner){ rigs[s].inner.add(g); const pv = C.SHOULDER[s]; g.position.set(-pv[0], -pv[1], -pv[2]); } }
        R.animInterior(I, t, me.on === "own" ? C.ratios(M) : R.remotes.get(me.on).S.h, me.on === "own" ? M.reactorOn : R.remotes.get(me.on).S.on, me.on === "own" ? M.heat : R.remotes.get(me.on).S.heat);
        R.deckRender(I, t, me.on === "own" ? C.ratios(M) : R.remotes.get(me.on).S.h, me.on === "own" ? M.reactorOn : R.remotes.get(me.on).S.on, me.on === "own" ? M.heat : R.remotes.get(me.on).S.heat);
        R.renderCrew(t);
        R.camera(cam, MP, t);
      }
      R.renderHud();
    }
    return false;
  };
  R.placeArms = (X, arms, alive) => {
    for(const s of ["L", "R"]){
      const A = arms[s], rig = X.rigs[s], part = X.parts[s === "L" ? "lsh" : "rsh"], docked = !A || A.state === "docked";
      X.sockets[s].visible = !docked;
      if(docked){ if(part.parent !== X.parts.torso){ X.parts.torso.add(part); const pv = L.PARTS[s === "L" ? "lsh" : "rsh"].pivot, tp = L.PARTS.torso.pivot; part.position.set(pv[0] - tp[0], pv[1] - tp[1], pv[2] - tp[2]); } rig.rig.visible = false; rig.flame.visible = false; part.visible = alive(s) > 0 || true; continue; }
      if(part.parent !== rig.inner){ rig.inner.add(part); part.position.set(0, 0, 0); part.rotation.set(0, 0, 0); }
      rig.rig.visible = true; rig.rig.position.set(A.x, A.y, A.z); rig.rig.rotation.y = A.yaw;
      const flying = A.state === "flying" || A.state === "remote" || A.state === "returning";
      if(flying){ rig.inner.rotation.x = -Math.PI / 2; rig.inner.position.set(0, 0, -15); rig.rig.rotation.z = 0; }
      else { rig.inner.rotation.x = 0; rig.inner.position.set(0, 33.1, 0); rig.rig.rotation.z = A.state === "wreck" ? 0.35 : 0; }
      rig.flame.visible = flying && A.energy > 0; if(rig.flame.visible) rig.flame.scale.set(1, 0.7 + Math.random() * 0.6, 1);
      if(R.fx && flying && Math.random() < 0.5) R.fx.smoke(A.x - Math.sin(A.yaw) * 20, A.y, A.z - Math.cos(A.yaw) * 20, 1);
    }
  };
  R.animInterior = (I, t, h, on, heat) => {
    const IN = R.IN;
    // doors
    for(const id in IN.doors){ const g = IN.doors[id], s = I.doors[id], u = g.userData, o = s ? s.open : 0, sl = u.w / 4 + o * u.w / 2;
      if(u.ax === "x"){ u.p1.position.x = -sl; u.p2.position.x = sl; } else { u.p1.position.z = -sl; u.p2.position.z = sl; }
      if(s && (s.jam || s.lock)){ u.p1.material.color.setRGB(1, 0.55, 0.45); } else u.p1.material.color.setRGB(1, 1, 1); }
    for(const id in IN.lifts){ IN.lifts[id].car.position.y = I.elevs[id].y; }
    if(IN.plats && I.plats) for(const id in IN.plats){ const s = I.plats[id]; if(s) IN.plats[id].deck.position.y = s.y; }
    // section lighting: power, damage, emergency red
    const pw = on ? 1 : 0.35;
    for(const r of L.ROOMS){ const mat = IN.roomMats[r.id]; if(!mat) continue; const v = h[r.sec] == null ? 1 : h[r.sec];
      if(v <= 0) mat.color.setRGB(0.55 + 0.25 * Math.sin(t * 7), 0.12, 0.1);
      else if(v < 0.25) mat.color.setRGB(0.8 + 0.2 * Math.sin(t * 5), 0.3, 0.3);
      else mat.color.setRGB(pw * (0.9 + 0.1 * (v < 0.5 && Math.random() < 0.05 ? -3 : 1)), pw, pw * (1 + 0.05)); }
    // the reactor core reacts to power, heat and damage
    const rc = h.reactor == null ? 1 : h.reactor, k = heat / 100;
    IN.core.material.color.setRGB(on ? 0.18 + k * 0.8 : 0.05, on ? 0.9 - k * 0.5 : 0.05, on ? 0.78 - k * 0.6 : 0.08);
    IN.core.material.opacity = on ? 0.6 + 0.3 * Math.sin(t * (3 + k * 10)) * (rc < 0.4 && Math.random() < 0.2 ? 0 : 1) : 0.15;
    IN.core.scale.set(1 + k * 0.2, 1, 1 + k * 0.2);
    if(R.fx && Math.random() < 0.15) for(const r of L.ROOMS){ const v = h[r.sec]; if(v != null && v < 0.5 && Math.random() < 0.3){ const p = [r.box[0] + Math.random() * (r.box[3] - r.box[0]), r.box[4] - 0.3, r.box[2] + Math.random() * (r.box[5] - r.box[2])]; const g = L.armOfRoom(r.id) ? R.IN.arms[L.armOfRoom(r.id)] : R.IN.body; const w = g.localToWorld(new T.Vector3(...p)); R.fx.sparks(w.x, w.y, w.z, 5, 4, 0xffd36a); if(v < 0.25) R.fx.smoke(w.x, w.y - 1, w.z, 1); } }
    // command center screens, twice a second
    if(IN.screen && (R._scrT = (R._scrT || 0) - 1 / 60) <= 0){ R._scrT = 0.5; R.drawScreen(IN.screen, h); }
  };
  R.drawScreen = (S, h) => {
    const c = S.ctx, M = R.M; if(!c) return; c.fillStyle = "#04110f"; c.fillRect(0, 0, 512, 256);
    c.strokeStyle = "#2ee8c8"; c.lineWidth = 2; c.beginPath(); c.arc(128, 128, 110, 0, Math.PI * 2); c.stroke(); c.beginPath(); c.arc(128, 128, 55, 0, Math.PI * 2); c.stroke();
    const MP = R.mechPose(); if(MP){ c.fillStyle = "#ff5a5a"; for(const f of R.W.foes()){ const dx = f.pos.x - MP.x, dz = f.pos.z - MP.z, cs = Math.cos(-MP.yaw), sn = Math.sin(-MP.yaw), u = dx * cs + dz * sn, v = -dx * sn + dz * cs; const k = 110 / 240; if(Math.hypot(u, v) < 240){ c.fillRect(128 - u * k - 3, 128 - v * k - 3, 6, 6); } } }
    if(M) for(const l of C.worldLimbs(M)){ const dx = l.x - MP.x, dz = l.z - MP.z, cs = Math.cos(-MP.yaw), sn = Math.sin(-MP.yaw), u = dx * cs + dz * sn, v = -dx * sn + dz * cs, k = 110 / 240; c.fillStyle = "#8fffb0"; c.fillRect(128 - u * k - 4, 128 - v * k - 4, 8, 8); }
    c.fillStyle = "#2ee8c8"; c.font = "bold 18px monospace"; c.fillText("TETSUGAMI", 270, 30);
    let y = 58; for(const s of C.SEC){ const v = h[s] == null ? 1 : h[s]; c.fillStyle = v <= 0 ? "#ff3a3a" : v < 0.5 ? "#ffd36a" : "#2ee8c8"; c.fillText((L.SEC_NAME[s].split(" ·")[0] + "          ").slice(0, 10) + " " + String(Math.round(v * 100)).padStart(3) + "%", 260, y); y += 24; }
    S.tex.needsUpdate = true;
  };
  R.renderCrew = (t) => {
    const want = new Map();
    const M = R.M, me = R.me;
    if(me.on === "own" && M){ for(const c of M.crew){ want.set(c.id, { W: c.W, col: c.station ? parseInt(L.STATION[c.station].col.slice(1), 16) : 0x9aa3ad, seat: c.W.mode === "seat", anim: KR.anim(c), name: c.name, pose: KR.posePoint(c) }); }
      for(const c of M.hands || []) want.set(c.id, { W: c.W, col: 0xff9a3a, seat: false, anim: KR.anim(c), name: c.name, pose: KR.posePoint(c) });
      for(const c of M.staff || []) want.set(c.id, { W: c.W, col: c.col || 0xdddddd, seat: false, anim: KR.anim(c), name: c.name, pose: KR.posePoint(c) });
      for(const r of R.crewIn()) want.set("pl:" + r.id, { W: r.W, col: 0xffffff, seat: r.W.mode === "seat" }); }
    else if(me.on){ const r = R.remotes.get(me.on); if(r && r.S) L.ST_IDS.forEach(id => { const v = r.S.st[id]; if(v && v[0] === "@"){ const s = L.STATION[id]; want.set("ai:" + id, { W: { p: [...s.seat], yaw: s.yaw, room: s.room, mode: "seat" }, col: parseInt(s.col.slice(1), 16), seat: true }); } }); }
    // up61: yourself, while the walking camera is behind you (not in first person, not seated)
    if(me.W && me.where === "in" && R.camFP === false && me.W.mode !== "seat"){ const W = me.W, mv = W.moved - (me.avMoved == null ? W.moved : me.avMoved); me.avMoved = W.moved;
      me.avWalk = mv > 0.004 ? 0.15 : Math.max(0, (me.avWalk || 0) - 1 / 60);
      want.set("me", { W, col: 0xdfe6ee, seat: false, anim: W.mode === "ride" ? "idle" : me.avWalk > 0 ? "walk" : "idle" }); }
    for(const [id, a] of R.crewAv) if(!want.has(id)){ a.parent && a.parent.remove(a); R.crewAv.delete(id); }
    for(const [id, o] of want){
      let a = R.crewAv.get(id); if(!a){ a = G.buildAvatar(T, o.col); a.userData.czAv = 1; R.crewAv.set(id, a); }
      const arm = L.armOfRoom(o.W.room), g = arm ? R.IN.arms[arm] : R.IN.body; if(a.parent !== g) g.add(a);
      // up52: crew in rooms you can't see cost nothing to draw (no pose, no move)
      const shown = !R.visRooms || R.visRooms.has(o.W.room); a.visible = shown; if(!shown){ a.userData.anim = o.anim || (o.seat ? "seat" : o.W.nav ? "walk" : "idle"); continue; }
      if(o.pose){ a.position.set(o.pose[0], o.pose[1], o.pose[2]); a.rotation.y = o.pose[3] || 0; }
      else { a.position.set(o.W.p[0], o.W.p[1], o.W.p[2]); a.rotation.y = o.W.yaw || 0; }
      G.poseAvatar(a, o.anim || (o.seat ? "seat" : o.W.nav ? "walk" : "idle"), t, o.W.p[0] * 3.1);
      // chatter: a speech bubble over whoever spoke in the last 3.5 s
      const b = o.name && R.bubbles.get(o.name), u = a.userData;
      if(b && R.t - b.t < 3.5){ if(!u.bub || u.bubT !== b.t){ if(u.bub) a.remove(u.bub); u.bub = G.label(T, b.text.length > 38 ? b.text.slice(0, 36) + "…" : b.text, { size: 30, scale: 0.32 }); u.bub.position.set(0, 2.25, 0); a.add(u.bub); u.bubT = b.t; } }
      else if(u.bub){ a.remove(u.bub); u.bub = null; }
    }
  };
  R.showInside = on => { if(R.anchor) R.anchor.visible = on; if(R.IN) for(const s of ["L", "R"]) if(R.IN.arms[s]) R.IN.arms[s].visible = on; R.insideShown = on; };
  R.camera = (cam, MP, t) => {
    const me = R.me, W = me.W; if(!W) return;
    const V = T.Vector3, M = R.M, own = me.on === "own";
    const arm = L.armOfRoom(W.room), g = arm ? R.IN.arms[arm] : R.IN.body;
    R.anchor.updateMatrixWorld && R.anchor.updateMatrixWorld(true);
    me.shake = Math.max(0, me.shake - 1 / 60 * 2.2);
    const sh = me.shake * 0.12, jx = (Math.random() - 0.5) * sh, jy = (Math.random() - 0.5) * sh;
    const st = W.mode === "seat" ? W.seat : null, focus = me.focus || st;
    const armsS = own ? M.arms : (R.remotes.get(me.on).S || {}).arms || {};
    const armFocus = (focus === "larm" || focus === "rarm") && armsS[focus === "larm" ? "L" : "R"] && armsS[focus === "larm" ? "L" : "R"].state !== "docked";
    if(st && (me.view === "ext" || armFocus)){
      let tx, ty, tz, yaw;
      if(armFocus){ const A = armsS[focus === "larm" ? "L" : "R"]; tx = A.x; ty = A.y; tz = A.z; yaw = A.yaw; }
      else { tx = MP.x; ty = MP.y + 40; tz = MP.z; yaw = MP.yaw; }
      R.showInside(false);   // up49: outside view: the rest-pose interior must not show through the walking armour
      const yy = yaw + me.yaw, cp = chaseCam(tx, ty, tz, yy, armFocus, R.ground, R.portrait());
      cam.position.set(cp.pos[0] + jx * 20, cp.pos[1] + jy * 20, cp.pos[2]);
      cam.lookAt(cp.look[0], cp.look[1], cp.look[2]);
      R.restoreNear(); R.fogFor(cp.d);
      api.state && (api.state.camOv = [[cam.position.x, cam.position.y, cam.position.z], [tx, ty, tz]]);
      R.lastCam = cp; return;
    }
    R.showInside(true);
    let eye, dirYaw, pitch = me.pitch;
    if(st){ const s = L.STATION[st]; eye = [s.seat[0], s.seat[1] + 1.25, s.seat[2] + 0.1]; dirYaw = s.yaw + me.yaw;
      const A = me.seatAnim; if(A){ A.t += 1 / 60; const k = Math.min(1, A.t / 0.6), e2 = k * k * (3 - 2 * k); eye = eye.map((v, i) => A.from[i] + (v - A.from[i]) * e2); if(k >= 1) me.seatAnim = null; } }
    else { eye = [W.p[0], W.p[1] + L.BODY.eye, W.p[2]]; dirYaw = me.yaw; }
    const f = [Math.sin(dirYaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(dirYaw) * Math.cos(pitch)];
    let lk = [eye[0] + f[0] * 10, eye[1] + f[1] * 10, eye[2] + f[2] * 10];
    // up61: walking, the camera sits behind you and never goes through a wall (first person only where nothing else fits)
    if(!st){ const c = R.walkCam(W, g); eye = c.eye; lk = c.look; R.camFP = !!c.fp; } else R.camFP = null;
    const e = g.localToWorld(new V(eye[0] + jx, eye[1] + jy, eye[2]));
    const l = g.localToWorld(new V(lk[0], lk[1], lk[2]));
    cam.position.copy ? cam.position.copy(e) : cam.position.set(e.x, e.y, e.z); cam.lookAt(l.x, l.y, l.z); R.restoreFog();
    if(cam.near !== 0.08 && cam.updateProjectionMatrix){ R._near = R._near || cam.near; cam.near = 0.08; cam.updateProjectionMatrix(); }
    api.state && (api.state.camOv = [[e.x, e.y, e.z], [l.x, l.y, l.z]]);
    void t;
  };
  /* up61: the walking camera (colossus_cam.js): the boom from your head, walked through the layout's air and cast against what is drawn */
  R.walkCam = (W, g) => {
    const me = R.me, I = R.interior(); if(me.camD == null) me.camD = CM.loadDist();
    let ms = null; try{ ms = CM.solidMeshes(g, o => !!(o.userData && o.userData.czAv)); }catch(e){ ms = null; }
    let c; try{ c = CM.solve(W, I, me.yaw, me.pitch, me.camD, ms); }catch(e){ c = null; }
    if(!c || !c.eye.every(Number.isFinite)){ const f = [Math.sin(me.yaw) * Math.cos(me.pitch), Math.sin(me.pitch), Math.cos(me.yaw) * Math.cos(me.pitch)], e = [W.p[0], W.p[1] + L.BODY.eye, W.p[2]]; return { eye: e, look: [e[0] + f[0] * 10, e[1] + f[1] * 10, e[2] + f[2] * 10], fp: true }; }
    return CM.follow(R.camSt || (R.camSt = { d: 0 }), c, 1 / 60);
  };
  R.restoreNear = () => { const cam = api.camera; if(R._near && cam && cam.updateProjectionMatrix){ cam.near = R._near; cam.updateProjectionMatrix(); R._near = 0; } };
  R.portrait = () => { try{ return typeof window !== "undefined" && window.innerHeight > window.innerWidth; }catch(e){ return false; } };
  /* the chase view needs the whole frame inside the fog: push the fog out while it's on, put it back after */
  R.fogFor = (d) => { const f = api.scene && api.scene.fog; if(!f || !Number.isFinite(f.far)) return; const need = d + 320; if(f.far < need){ if(R._fog == null) R._fog = [f.near, f.far]; f.far = need; f.near = Math.min(f.near, need * 0.5); } };
  R.restoreFog = () => { const f = api.scene && api.scene.fog; if(f && R._fog){ f.near = R._fog[0]; f.far = R._fog[1]; } R._fog = null; };
  R.renderHud = () => {
    const me = R.me, W = me.W, hud = R.hud; if(!hud || !W || R.domGated) return;
    const own = me.on === "own", M = own ? R.M : null, rem = own ? null : R.remotes.get(me.on), S = own ? null : rem && rem.S;
    const I = R.interior(), room = L.ROOM[W.room], st = W.mode === "seat" ? W.seat : null;
    let prompt = "";
    if(!st && me.near){ const n = me.near;
      prompt = n.kind === "station" ? "E · Take the " + L.STATION[n.id].name + " station" + (M ? " (" + C.stationStatus(M, n.id) + ")" : "")
        : n.kind === "plat" ? (n.here ? "E · Ride the " + L.PLAT[n.id].name + (n.end ? " down" : " up") : "E · Call the " + L.PLAT[n.id].name) : n.kind === "hatch" ? "E · Leave through the hatch" : n.kind === "call" ? "E · Call the " + L.ELEV[n.id].name + " to " + L.ELEV[n.id].stops[n.stop].name
        : n.kind === "car" ? "E · Next floor · " + L.ELEV[n.id].stops.map((s, i) => (i + 1) + " " + s.name).join(" · ")
        : n.kind === "door" ? (I.doors[n.id].lock === "LOCKDOWN" ? "E · Override the lockdown (" + X.LOCK.override + " s)" : I.doors[n.id].lock ? "Locked · " + I.doors[n.id].lock : "E · Force the jammed door") : n.kind === "panel" ? "E · " + L.PANEL[n.id].name : ""; }
    if(me.repair) prompt = "Repairing… " + me.repair.t.toFixed(1) + " s";
    if(R.sys.job) prompt = R.sys.job.name + "… " + Math.max(0, R.sys.job.len - R.sys.job.t).toFixed(1) + " s";
    if(me.req) prompt = "Requesting station…";
    const tch = R.isTouch();
    if(st && me.stowHere){ prompt = me.stowWhy ? "Hangar lift · can't stow: " + me.stowWhy : me.stowArm > 0 ? (tch ? "Tap STOW again to put the TETSUGAMI in the hangar" : "Press E again to stow the TETSUGAMI · U · stand up") : (tch ? "STOW · put it back in the hangar" : "E · Stow in hangar · U · stand up"); }
    R.stowBtn(!!(st && me.stowHere && tch && !me.stowWhy), me.stowArm > 0);
    const sec = room ? room.sec : "head", hv = M ? C.ratio(M, sec) : S ? S.h[sec] : 1;
    const V = { ck: M ? C.chakraState(M) : null, mode: st ? "seat" : W.mode, station: st, focus: me.focus, M, S, roomName: room ? room.name : "", sign: signFor(W.room), prompt, view: me.view,
      boot: M ? C.bootLines(M) : null, red: hv < 0.25 || (M && M.alerts.some(a => a.lvl >= 3)), static: M && C.ratio(M, "head") < 0.3 && st ? (0.3 - C.ratio(M, "head")) * 2.5 : 0,
      solo: M ? L.ST_IDS.filter(id => M.st[id].who && M.st[id].who.k !== "ai").length === 1 : false,
      target: M && M._tpos ? "locked · " + Math.round(Math.hypot(M._tpos[0] - M.x, M._tpos[2] - M.z)) + " m" : "",
      mini: R.deckMini(W),
      can: id => M ? C.mayRun(M, myId(), C.abilityStation(id, "R")) || C.mayRun(M, myId(), C.abilityStation(id, "L")) : false, names: {} };
    if(!M && S){ V.S = { ...S, arms: S.arms }; }
    hud.render(V);
    if(R.touch){ R.touch.layout(!st ? "walk" : (me.focus === "larm" || me.focus === "rarm") ? "arm" : st === "pilot" ? "pilot" : "station"); R.touchShow(); }
    if(M && M.reactorOn) R.snd.humOn(0.7 + M.heat / 200), R.snd.humPitch(1 + M.heat / 250 + (M.odT > 0 ? 0.3 : 0)); else if(S && S.on) R.snd.humOn(0.6); else R.snd.humOn(0);
  };
  const SIGNS = { rfoot: "↑ Right leg lift / service lift → Knee → Hip Deck", lfoot: "↑ Left leg lift / service lift → Knee → Hip Deck", rknee: "↑ Hip Deck · ↓ Right Foot (hatch)", lknee: "↑ Hip Deck · ↓ Left Foot (hatch)",
    hip: "Spine lift → Reactor Hall · Command Center · Leg lifts ↓ feet", chestLo: "Reactor Operator ⟶ front · Spine lift ↑ Command Center · Service lifts ↑ Upper Deck", chestUp: "Defense ⟶ front right · Blast doors ⟷ shoulders · Service lift ↑ Command Center",
    rshoulder: "↓ Right arm lift → Forearm weapon station", lshoulder: "↓ Left arm lift → Forearm weapon station", rfore: "Right Arm Operator · ↑ Shoulder", lfore: "Left Arm Operator · ↑ Shoulder", head: "Pilot (front) · Commander (dais) · Weapons (left)" };
  const signFor = id => SIGNS[id] || "";

  /* ---------------------------------------------------------------- multiplayer */
  R.mp = () => { try{ const mp = env.mp ? env.mp() : window.SL && window.SL.game && window.SL.game.mp; return mp && mp.real ? mp.real : mp && mp.remotes ? mp : null; }catch(e){ return null; } };
  R.vx = (s) => {
    if(!enabled() || !api.state || !api.state.active && !env.forceNet) return;
    const stowing = !!(R.seq && R.seq.kind === "stow");
    if(R.M && R.save && (R.save.deployed || stowing)){ R.M.owner !== myId() && R.rekey(); s.cz = C.encode(R.M);
      if(stowing){ s.cz.sw = 1; s.cz.lf = Math.round(R.M.lift * 10) / 10; s.cz.p[1] = Math.round((s.cz.p[1] + R.M.lift) * 10) / 10; } }
    if(R.me.where === "in" && R.me.on && R.me.on !== "own" && R.me.W){ const W = R.me.W, d = R.me.drive || { mx: 0, my: 0, run: false, up: 0 };
      s.cr = C.encodeCrew({ m: R.me.on, st: W.mode === "seat" ? W.seat : (R.me.req || ""), w: [W.p[0], W.p[1], W.p[2], W.yaw || 0], rm: W.room, d: W.mode === "seat" ? d : null, q: R.me.q, call: R.me.call }); }
  };
  R.rekey = () => { const id = myId(), M = R.M; M.owner = id; M.arms.L.id = id + ":L"; M.arms.R.id = id + ":R"; };
  R.net = (dt) => {
    const mp = R.mp(); if(!mp) return;
    const P = api.player && api.player.pos, MP = R.M && R.save.deployed ? R.M : null;
    const near = (MP && P && Math.hypot(MP.x - P.x, MP.z - P.z) < 1500) || (P && Math.hypot(P.x - SITE.x, P.z - SITE.z) < 900) || R.remotes.size > 0 || R.me.where === "in";
    void near;   // the Shinobi world already runs multiplayer every frame (game.update -> mp.update)
    // remote mechs
    const seen = new Set();
    for(const [id, r] of mp.remotes || []){
      const cz = r.vx && r.vx.cz; const S = cz && C.decode(cz); if(!S) continue; seen.add(id);
      let o = R.remotes.get(id); if(!o){ o = { id, S, P: { x: S.x, y: S.y, z: S.z, yaw: S.yaw }, X: null, I: L.makeInterior(), name: r.s && r.s.name || "Player", at: R.t }; R.remotes.set(id, o); }
      o.S = S; o.at = R.t; o.name = r.s && r.s.name || o.name; o.sw = !!cz.sw; o.lf = Number.isFinite(+cz.lf) ? +cz.lf : 0;
      if(o.sw && R.me.where === "in" && R.me.on === id){ R.leave("The owner is stowing the Colossus · you step off beside the hangar lift."); R.toSpot(); }   // up58: visitors off
    }
    for(const [id, o] of R.remotes){
      if(!seen.has(id) && (R.t - o.at > 5 || (o.sw && o.lf <= -60))){ if(o.X){ api.scene.remove(o.X.root); for(const s of ["L", "R"]) api.scene.remove(o.X.rigs[s].rig); } R.remotes.delete(id); if(R.me.on === id) R.leave("Lost the link to that Colossus."); continue; }
      // follow smoothly
      const S = o.S, k = Math.min(1, dt * 6); o.P.x += (S.x - o.P.x) * k; o.P.y += (S.y - o.P.y) * k; o.P.z += (S.z - o.P.z) * k; o.P.yaw += Math.atan2(Math.sin(S.yaw - o.P.yaw), Math.cos(S.yaw - o.P.yaw)) * k;
      // a local mirror of its interior (lifts follow the owner, doors open for us)
      L.ELEVS.forEach((e, i) => { const s = o.I.elevs[e.id], ty = Number.isFinite(S.el[i]) ? S.el[i] : s.y; s.moving = Math.abs(ty - s.y) > 0.02; s.y += (ty - s.y) * Math.min(1, dt * 8); const at = L.elevStopAt(e.id, s.y); if(at >= 0 && !s.moving){ s.at = at; s.to = at; } });
      L.applyDamage(o.I, S.h, { L: S.arms.L.state === "docked", R: S.arms.R.state === "docked" });
      L.stepInterior(o.I, dt, L.nearDoorFn(R.me.on === id && R.me.W ? [R.me.W] : []));
      for(const s of ["L", "R"]) o.I.elevs && 0;
    }
    // owner: crew members from other players
    if(R.M && R.save.deployed){ const live = new Set();
      for(const [id, r] of mp.remotes || []){ const c = r.vx && r.vx.cr && C.decodeCrew(r.vx.cr); if(!c || c.m !== R.M.owner){ if(C.stationOf(R.M, id)) C.leaveStation(R.M, id); continue; } live.add(id); C.applyCrew(R.M, id, r.s && r.s.name || "Player", c, R.seen, R.W); }
      for(const id of L.ST_IDS){ const w = R.M.st[id].who; if(w && w.k === "pl" && !live.has(w.id) && !(mp.remotes && mp.remotes.has(w.id))) { /* the core drops it after 12 s of silence */ } } }
  };
  R.renderRemote = (o, t) => {
    if(!o.X){ o.X = G.buildExterior(T, R.mats || (R.mats = G.mats(T))); api.scene.add(o.X.root); for(const s of ["L", "R"]) api.scene.add(o.X.rigs[s].rig); }
    const S = o.S; o.X.root.position.set(o.P.x, o.P.y, o.P.z); o.X.root.rotation.y = o.P.yaw;
    o.gait = (o.gait || 0) + Math.abs(S.vel) * (1 / 60) / C.SPEC.stride;
    G.pose(o.X, { ...S, gait: o.gait, heat: S.heat, slam: false, beam: S.beam }, t);
    R.placeArms(o.X, S.arms, () => 1);
    for(const e of S.ev || []){ if(e.n <= (o.evN || 0)) continue; o.evN = e.n; if(e.k === "step" && e.x != null && R.fx){ R.fx.ring(e.x, o.P.y, e.z, 14, 0xd8c8a0, 0.8); const P = api.player && api.player.pos; const n = P ? Math.max(0, 1 - Math.hypot(e.x - P.x, e.z - P.z) / 600) : 0; if(n > 0.02) R.snd.step(0.6, n); } if(e.k === "aoe" && R.fx && e.x != null) R.fx.ring(e.x, o.P.y, e.z, e.r || 20, 0xffd8a0, 1); if(e.k === "impact") R.snd.impact(false); }
  };

  /* ---------------------------------------------------------------- the Shinobi driver: before the game moves (input), before the frame is drawn */
  R.lastMode = "off"; R.hidden = false; R.profRef = prof();
  R.pre = (P) => {
    const SL = env.SL ? env.SL() : (typeof window !== "undefined" ? window.SL : null);
    const md = enabled() ? mode(SL) : "off";
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    const dt = Math.min(0.05, Math.max(0, (now - (R.lastT || now)) / 1000)); R.lastT = now;
    if(md !== R.lastMode){ const was = R.lastMode; R.lastMode = md; R.modeChange(was, md); }
    R.gateDom(md);
    api.state.active = md === "on" || md === "menu";
    if(md === "off" || md === "away" || md === "exam"){ R.hide(true); return md; }
    if(!R.save) R.load();
    R.hide(false);
    if(md !== "on") return md;               // menu / cinematic / building / realm: the world is paused, so is the Colossus
    try{ R.update(dt, P); }catch(e){ R.err || (R.err = 1, console.warn("colossus", e)); }
    return md;
  };
  /* up51: every piece of Colossus DOM (HUD, roster, hints, command bar, deck map, prompts, touch buttons) shows only while you
     are actually playing in the Shinobi world: the main menu, the game menu, a cinematic, loading, Soul Society or the gate
     being off hide it, and it comes back as it was once you are playing again (still aboard). The input wrapper only runs
     while playing, so the render wrapper and a small timer check this too. */
  R.domGated = false;
  R.gateDom = (md) => {
    const show = md === "on";
    if(!show){
      if(!R.domGated){ R.domGated = true; try{ U.help(false); }catch(e){} }
      R.domHide();
    } else if(R.domGated){
      R.domGated = false;
      if(R.me.where === "in" && !R.hidden){ R.hud && R.hud.show(true); R.touchShow(); R.aboard(true); }
    }
    return show;
  };
  R.domHide = () => {
    try{ R.hud && R.hud.on !== false && R.hud.show(false); }catch(e){}
    try{ R.touch && R.touch.show(false); }catch(e){}
    try{ if(R.cmd) R.cmd.show(false); }catch(e){}
    try{ R.map && R.map.hide(); }catch(e){}
    try{ R.sbtn && (R.sbtn.style.display = "none"); }catch(e){}
    try{ const m = typeof document !== "undefined" && document.getElementById("czMsg"); if(m) m.style.opacity = "0"; }catch(e){}
    try{ ST.aboard(false, env.doc || null); }catch(e){}
  };
  R.watch = () => {
    try{ const SL = env.SL ? env.SL() : (typeof window !== "undefined" ? window.SL : null); R.gateDom(enabled() ? mode(SL) : "off"); }catch(e){}
  };
  R.modeChange = (was, md) => {
    if(md === "on" || md === "menu") return;
    // Soul Society (or on the way in), an exam, a cinematic, a building, the realm: step out first, then disappear / pause
    if(R.me.where === "in") R.leave(md === "away" ? "The Colossus stays behind in the Shinobi world." : "You step out of the Colossus.");
    if(md !== "busy") R.persist();
    void was;
  };
  /* everything the Colossus shows: gone in Soul Society (and during an exam, whose arenas have their own camera and scene) */
  R.hide = (h) => {
    if(R.hidden === h) return; R.hidden = h;
    const vis = !h, set = (o, v) => { if(o) o.visible = v; };
    set(R.H && R.H.root, vis); for(const s of R.seals) set(s.m, vis);
    if(R.X){ set(R.X.root, vis && !!(R.save && (R.save.deployed || R.seq))); for(const k of ["L", "R"]) set(R.X.rigs[k].rig, false); }
    for(const [, o] of R.remotes) if(o.X){ set(o.X.root, vis); for(const k of ["L", "R"]) set(o.X.rigs[k].rig, false); }
    if(h){ set(R.anchor, false); R.fx && R.fx.show && R.fx.show(false); R.hud && R.hud.show(false); R.touch && R.touch.show(false); R.snd.stopHum(); try{ U.help(false); }catch(e){} api.state.camOv = null; R.aboard(false); R.restoreFog(); }
    else { R.fx && R.fx.show && R.fx.show(true); if(R.me && R.me.where === "in"){ R.aboard(true); R.hud && R.hud.show(true); } }
  };
  R.late = () => {
    R.watch();
    if(!enabled() || R.hidden || !R.built) return;
    R.hookCombat();
    try{ R.render(); }catch(e){ R.err2 || (R.err2 = 1, console.warn("colossus render", e)); }
    if(R.me.where === "in") R.showPlayer(false);   // the game shows the body again every update
    R.menuButton();
  };
  /* the actions for the controls panel and the menu button */
  R.acts = () => {
    const out = [];
    if(R.M && R.save && R.save.deployed) out.push(["🛠 Safe reset", () => { const why = C.safeReset(R.M, R.me.where === "in" ? null : [SITE.x, SITE.z, SITE.yaw + Math.PI]); if(R.me.where === "in" && R.me.W){ L.rescue(R.me.W, R.M.I); if(R.me.W.mode !== "seat"){ R.me.W = L.makeWalker(R.me.W.room); } } toast(why || "Colossus reset: arms docked, systems restored, everyone safe."); }]);
    if(R.M && R.save && R.save.deployed && !R.seq && Math.hypot(R.M.x - SITE.x, R.M.z - SITE.z) <= STOW.r && (R.me.where !== "in" || (R.me.on === "own" && R.me.W && R.me.W.mode === "seat" && (R.me.W.seat === "pilot" || R.me.W.seat === "commander"))))
      out.push(["📦 Stow in hangar", () => { const why = R.stow("panel"); if(why) toast("Can't stow: " + why); }]);   // up58
    if(R.me.where === "in") out.push(["🚪 Leave the Colossus", () => R.leave("You step outside.")]);
    return out;
  };
  R.panel = (on) => U.help(on, R.acts(), { ids: G.PAINT_IDS, names: Object.fromEntries(G.PAINT_IDS.map(id => [id, G.PAINTS[id].name])), cur: R.paint, set: id => R.setPaint(id) });
  /* a "Colossus" button in the game menu's header (next to Switch World), once the seals are found */
  R.menuButton = () => {
    try{
      const SL = env.SL ? env.SL() : window.SL; if(!SL || !SL.menuOpen || !R.save || !R.save.unlocked || typeof document === "undefined") return;
      const hd = document.querySelector("#gameMenu header"); if(!hd || hd.querySelector("#czMenuBtn")) return;
      const x = hd.querySelector(".x"), b = document.createElement("button");
      b.id = "czMenuBtn"; b.className = "gmExit gmWorld"; b.title = "TETSUGAMI Colossus"; b.innerHTML = "<i>🤖</i><span>Colossus</span>";
      b.addEventListener("click", () => { try{ SL.closeMenu && SL.closeMenu(); }catch(e){} R.panel(true); });
      if(x && x.parentNode === hd) hd.insertBefore(b, x); else hd.append(b);
    }catch(e){}
  };
  /* a profile switch (or leaving the game) drops this runtime: models out of the scene, pilot body back */
  R.dispose = () => {
    try{ if(R.me.where === "in") R.leave(); }catch(e){}
    const rm = o => { try{ o && o.parent && o.parent.remove(o); }catch(e){} };
    rm(R.H && R.H.root); for(const s of R.seals) rm(s.m); if(R.X){ rm(R.X.root); for(const k of ["L", "R"]) rm(R.X.rigs[k].rig); } rm(R.anchor);
    for(const [, o] of R.remotes) if(o.X){ rm(o.X.root); for(const k of ["L", "R"]) rm(o.X.rigs[k].rig); }
    try{ R.fx && R.fx.dispose(); }catch(e){} try{ R.hud && R.hud.root && R.hud.root.remove(); R.touch && R.touch.remove(); U.help(false); }catch(e){} R.snd.stopHum();
    try{ ST.aboard(false, env.doc || null); R.cmd && R.cmd.remove(); R.cmd = null; R.map && R.map.remove(); R.map = null; if(typeof window !== "undefined" && window.__czWatch){ window.clearInterval && window.clearInterval(window.__czWatch); window.__czWatch = null; } if(R.onKey && typeof window !== "undefined"){ window.removeEventListener("keydown", R.onKey, true); window.removeEventListener("keyup", R.onKey, true); } }catch(e){}
    try{ ST.removeFloors(R.TER, R.F); }catch(e){} R.restoreFog();
    try{ R.sbtn && R.sbtn.remove && R.sbtn.remove(); R.sbtn = null; }catch(e){}
  };
  return R;
}

/* ------------------------------------------------------------------ boot: wait for the Shinobi game, then hook in */
let RT = null;
export function runtime(){ return RT; }
const W_ = () => (typeof window !== "undefined" ? window : globalThis);
/* hook the live game (each wrapper once; all of them call through, so other modules' wrappers keep working) */
export function install(SL, ctx, envX = {}){
  if(RT && SL.input && SL.input.frame && SL.input.frame.__cz && SL.game && SL.game.render && SL.game.render.__cz) return RT;   // already in
  const W = W_(), host = shinobiHost(SL, ctx);
  const make = () => create(host, { SL: () => W.SL, profile: () => W.SL && W.SL.profile, mp: () => W.SL && W.SL.game && W.SL.game.mp, ...envX });
  RT = make(); W.__SLcolossus = RT;
  const inp = SL.input, g = SL.game;
  if(!inp.frame.__cz){ const of = inp.frame;
    const nf = function(){ const P = of.apply(this, arguments);
      try{ const pf = W.SL && W.SL.profile; if(RT && pf && RT.profRef !== pf){ RT.dispose(); RT = make(); W.__SLcolossus = RT; } RT && P && RT.pre(P); }catch(e){ nf.err || (nf.err = 1, console.warn("colossus input", e)); }
      return P; };
    nf.__cz = 1; inp.frame = nf; }
  if(!g.render.__cz){ const orr = g.render;
    const nr = function(){ try{ RT && RT.late(); }catch(e){ nr.err || (nr.err = 1, console.warn("colossus late", e)); } return orr.apply(this, arguments); };
    nr.__cz = 1; g.render = nr; }
  if(!W.__czWatch && !W.__slColossusNoBoot && typeof W.setInterval === "function"){ W.__czWatch = W.setInterval(() => { try{ RT && RT.watch(); }catch(e){} }, 250); if(W.__czWatch && W.__czWatch.unref) W.__czWatch.unref(); }   // up51: the main menu draws no game frame
  return RT;
}
export function boot(){
  if(!enabled() || typeof window === "undefined") return null;
  registerQuietZone();
  let tries = 0;
  const tick = () => {
    tries++;
    try{
      const SL = window.SL, g = SL && SL.game;
      if(enabled() && g && g.scene && g.camera && SL.input && typeof SL.input.frame === "function" && typeof g.render === "function" && window.__SL2cctx){
        const ctx = window.__SL2cctx(); if(ctx && ctx.T3 && ctx.groundAt){ install(SL, ctx); return; }
      }
    }catch(e){ console.warn("colossus boot", e); }
    setTimeout(tick, tries < 120 ? 500 : 2000);
  };
  tick();
  return true;
}
if(typeof window !== "undefined" && !window.__slColossusNoBoot) boot();
