/* ============================================================
   Shinobi Legacy: Remastered - THE SAGE PATH (up28, Phase 1)
   A hidden sanctuary, its keeper and the Sage save data.

   Phase 1 ships: the hidden entrance (a deep dive at one secret
   spot, with anti-exploit checks), the sanctuary as its own scene
   (performance budgeted, lite mode on phones), the Sage Master
   with entry requirements and first-meeting dialogue, versioned
   Sage save data, the Sage Scroll UI shell, the return mechanic
   for players who already found it, and a few hidden stones.
   Tiers, Sage Energy, trials and abilities are data here and are
   switched on in Phase 2 / 3.

   Integration (no new game systems):
   - the sanctuary runs through the game's own interior slot
     (SL.inside: the main loop hands it the input frame, skips the
     world update and lets it render), so the real player, enemies
     and world are frozen while you are inside;
   - the dive lowers the player's floor through one bounded field
     (player.slDiveY, read by the physics hook in game.js); without
     the hook the dive still works, only without the visible sink;
   - the pond is marked for everyone (owner's call): a "Jade Mist Pond"
     pin on the world map, minimap and places list (through one
     window.__SL2pins hook in game.js's place list), an arrival
     banner, and a faint jade rune over the water. The pin never
     explains how to get in;
   - discovery is signed like Mystic Marks (FNV over the entry and
     the profile's creation time). A modified client can still
     cheat locally; without a server that can't be prevented.
   Feature flag: window.__slSage = false turns all of it off.
   Shinobi world only (silent in Soul Society).
   ============================================================ */
const W = (typeof window !== "undefined") ? window : globalThis;
const now = () => (W.performance && W.performance.now) ? W.performance.now() : (globalThis.performance ? globalThis.performance.now() : Date.now());
const wall = () => Date.now();
const raf = f => { try{ if(typeof W.requestAnimationFrame === "function") return W.requestAnimationFrame(f); if(typeof requestAnimationFrame === "function") return requestAnimationFrame(f); }catch(e){} return setTimeout(() => f(now()), 16); };

/* ---------- configuration ---------- */
export const CFG = {
  saveVer: 1,
  // the way in: two int32 words (x*2, z*2 of the spot, masked) and the shore direction. Kept out of plain sight on purpose.
  ent: [-10543, -6782, 785],
  dive: {
    r: 3.2,            // horizontal radius of the spot (m)
    needDepth: 1.45,   // depth below the wading floor before the spot answers (m)
    dwell: 5.5,        // seconds held at depth on the spot
    settle: 2.0,       // seconds continuously in deep water before a dive counts
    jumpMax: 6,        // a position change bigger than this in one tick is a teleport
    deepH: -1.6,       // terrain under the water must be below this to dive at all
    maxDepth: 2.0,     // deepest dive anywhere (m below the wading floor)
    floorPad: .15,     // stay this far above the real lake bed
    down: .9, up: 1.8, // m/s
    foeR: 22,          // a living enemy this close blocks the dive
    hurtMs: 4000,      // losing HP blocks the dive this long
    glimR: 12          // the glimmer is only seen underwater, this close
  },
  wadeY: -.9,          // the game's wading floor (WATER_Y - .35)
  parkDy: -8,          // while inside, the real body waits this far below the ground (hidden from other players)
  ret: { channelMs: 6000, cdMs: 300000, moveTol: .7 },
  req: { level: 30, chakra: 350, missions: 25, bosses: 3, kills: 300 },
  vale: { R: 112, waterY: -.35, wade: -.85, grav: 24, speed: 6.2, jump: 8.6, camDist: 6.5, talkR: 3.4 },
  budget: { calls: 10, tris: 60000, trisLite: 30000 },
  fadeMs: 700
};

/* ---------- lore + data (original names; Shinobi world only) ---------- */
export const LORE = {
  vale: "Kasumidani", valeFull: "Kasumidani, the Vale of Jade Mist",
  master: "Elder Hisui",
  spring: "the Returning Spring",
  title5: "Grand Sage of the Jade Mist"
};
export const TIERS = [
  { n: 0, id: "seeker",    name: "Seeker",            desc: "You found the vale. Nothing more, yet." },
  { n: 1, id: "sense",     name: "Sage Sensitivity",  desc: "You feel natural energy around you. Slight chakra recovery and a faint aura." },
  { n: 2, id: "unstable",  name: "Unstable Sage",     desc: "A partial transformation: eye and face markings, small stat gains, short and imperfect." },
  { n: 3, id: "perfected", name: "Perfected Sage",    desc: "The full transformation. Your Sage Mode is earned here." },
  { n: 4, id: "mastered",  name: "Mastered Sage",     desc: "Refined control, longer duration, advanced techniques." },
  { n: 5, id: "grand",     name: "Grand Sage",        desc: "Legendary proficiency. Only the Master's final judgment grants it." }
];
export const TRIALS = [
  { n: 1, id: "aware",   name: "Natural Awareness", tier: 1, phase: 2, desc: "Sense the energy hidden around the vale." },
  { n: 2, id: "still",   name: "Stillness",         tier: 2, phase: 2, desc: "Meditate on the stones while the vale tries to move you." },
  { n: 3, id: "balance", name: "Balance",           tier: 3, phase: 2, desc: "Hold your own chakra against the pull of natural energy." },
  { n: 4, id: "control", name: "Control",           tier: 4, phase: 3, desc: "Keep sage energy flowing without losing yourself." },
  { n: 5, id: "body",    name: "Physical Mastery",  tier: 5, phase: 3, desc: "A combat and movement course run on sage power alone." },
  { n: 6, id: "recog",   name: "Sage Recognition",  tier: 5, phase: 3, desc: "The Master's final challenge." }
];
export const ABILITIES = [
  { id: "sense",  name: "Sage Sensory",          tier: 1, desc: "Feel nearby people and creatures through the ground." },
  { id: "move",   name: "Sage Enhanced Movement", tier: 2, desc: "Lighter steps, longer jumps." },
  { id: "strike", name: "Sage Strike",           tier: 2, desc: "A blow carried by natural energy." },
  { id: "burst",  name: "Natural Energy Burst",  tier: 3, desc: "A wave of energy around you." },
  { id: "counter",name: "Sage Counter",          tier: 3, desc: "Answer a hit the instant it lands." },
  { id: "tech",   name: "Sage Technique",        tier: 3, desc: "A technique that changes with your tier." },
  { id: "dash",   name: "Sage Dash",             tier: 4, desc: "Cross the field in a breath." },
  { id: "art",    name: "Grand Sage Art",        tier: 5, desc: "The Grand Sage's ultimate." }
];
try{ globalThis.__slJN && globalThis.__slJN.mod("sage", { TIERS, ABILITIES }); }catch(e){} export function reqs(prof, pl){
  const R = CFG.req, p = prof || {};
  const mx = (pl && (pl.maxChakra || (pl.d && pl.d.maxChakra))) || 0;
  return [
    { id: "lvl",  label: "Level " + R.level,                     have: p.level || 0, ok: (p.level || 0) >= R.level },
    { id: "chk",  label: "Chakra capacity " + R.chakra,         have: Math.round(mx), ok: mx >= R.chakra },
    { id: "mis",  label: R.missions + " missions completed",     have: (p.missions && Array.isArray(p.missions.done)) ? p.missions.done.length : 0, ok: ((p.missions && Array.isArray(p.missions.done)) ? p.missions.done.length : 0) >= R.missions },
    { id: "boss", label: R.bosses + " great foes defeated",      have: p.bossKills || 0, ok: (p.bossKills || 0) >= R.bosses },
    { id: "kill", label: R.kills + " foes defeated in battle",   have: p.kills || 0, ok: (p.kills || 0) >= R.kills },
    { id: "body", label: "A body that can hold chakra",          have: p.clan === "toji" ? 0 : 1, ok: p.clan !== "toji" }
  ];
}

/* ---------- state ---------- */
const S = {
  booted: false, attached: false, err: 0, frame: 0, lastT: 0,
  prof: null, game: null, player: null,
  // dive detector
  dv: { depth: 0, dwell: 0, wetT: 0, chain: false, last: null, lastHp: 0, hurtAt: -1e9, glim: null, trig: false, why: "" },
  tok: 0,                          // one-time entry token, minted only by the dive or the return channel
  // return channel
  rc: null,
  // inside
  inside: null, busy: false, fading: false,
  ui: {}, menuSig: "", test: false
};
const flagOff = () => W.__slSage === false;

/* ---------- small helpers ---------- */
function profile(){ return W.SL && W.SL.profile || null; }
function game(){ return W.SL && W.SL.game || null; }
function isMobile(){ try{ return !!(W.SL && W.SL.isTouch); }catch(e){ return false; } }
function lite(){ try{ const st = W.SL && W.SL.settings, g = game(); return isMobile() || !!(st && (st.quality === "low" || st.lowGfx)) || !!(g && g.quality === "low"); }catch(e){ return false; } }
let _c = null, _cT = -1e9;
function ctx(){ const t = now(); if(!_c || t - _cT > 2000){ try{ _c = W.__SL2sageCtx ? W.__SL2sageCtx() : (W.__SL2cctx ? W.__SL2cctx() : null); }catch(e){ try{ _c = W.__SL2cctx ? W.__SL2cctx() : null; }catch(e2){ _c = null; } } _cT = t; } return _c; }
function TER(){ const c = ctx(); return c && c.TER || null; }
function toast(text, kind){ try{ const c = ctx(); if(c && c.bus) c.bus.emit("toast", { text: String(text), kind: kind || "" }); else (W.__slvToasts ||= []).push(String(text)); }catch(e){} }
function save(){ try{ W.__SL2saveProfile && W.__SL2saveProfile(); }catch(e){} }
function bleachOn(){ try{ return !!(W.document && document.body && document.body.classList.contains("bwOn")); }catch(e){ return false; } }
export function isOwner(){ try{ return !!(W.SL && W.SL.admin && W.SL.admin.unlocked); }catch(e){ return false; } }
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const sm = (a, b, t) => { const x = clamp((t - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const lerp = (a, b, t) => a + (b - a) * t;
function el(tag, cls, txt){ const e = document.createElement(tag); if(cls) e.className = cls; if(txt != null) e.textContent = txt; return e; }

/* ---------- the way in (decoded on use) ---------- */
export function spot(){
  const e = CFG.ent;
  return { x: (e[0] ^ 0x3c5a) / 2, z: (e[1] ^ 0x1ee7) / 2, shore: e[2] / 1000 };
}

/* ---------- save data ---------- */
const SALT = "kd\u00b7sl\u00b7up28";
export function sig(prof, d){
  const s = ["vale", d && d.at, d && d.via, (prof && prof.created) || 0, SALT].join("|");
  let h = 0x811c9dc5;
  for(let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36);
}
export function migrate(prof){
  if(!prof || typeof prof !== "object") return null;
  let v = prof.sanct;
  if(!v || typeof v !== "object" || Array.isArray(v)) v = prof.sanct = {};
  if(typeof v.v !== "number") v.v = 0;
  if(v.d != null && (typeof v.d !== "object" || Array.isArray(v.d) || !isFinite(v.d.at))) v.d = null;
  if(v.d === undefined) v.d = null;
  v.met = v.met ? 1 : 0; v.vow = v.vow ? 1 : 0;
  if(!isFinite(v.vowAt)) v.vowAt = 0;
  v.tier = clamp(Math.floor(+v.tier || 0), 0, 5);
  if(!v.tr || typeof v.tr !== "object" || Array.isArray(v.tr)) v.tr = {};
  for(const k of Object.keys(v.tr)) if(!TRIALS.some(t => t.id === k)) delete v.tr[k];
  if(!isFinite(v.en)) v.en = 0; v.en = clamp(v.en, 0, 100);
  if(!Array.isArray(v.sec)) v.sec = [];
  v.sec = v.sec.filter(x => typeof x === "string").slice(0, 16);
  if(!isFinite(v.rcd)) v.rcd = 0;
  if(!isFinite(v.visits)) v.visits = 0;
  if(!Array.isArray(v.lines)) v.lines = [];
  v.lines = v.lines.filter(x => typeof x === "string").slice(-3);
  if(v.v < CFG.saveVer) v.v = CFG.saveVer;
  return v;
}
export function sd(prof){ prof = prof || profile(); return prof ? (prof.sanct && prof.sanct.v >= CFG.saveVer ? prof.sanct : migrate(prof)) : null; }
export function isDiscovered(prof){ prof = prof || profile(); const v = sd(prof); return !!(v && v.d && v.d.sig === sig(prof, v.d)); }
function discover(tok, via){
  if(!tok || tok !== S.tok) return false;
  const prof = profile(), v = sd(prof); if(!v) return false;
  if(isDiscovered(prof)) return true;
  const d = { at: wall(), via: via === "dive" ? "dive" : "owner" };
  d.sig = sig(prof, d); v.d = d; save();
  return true;
}

/* ---------- environment checks ---------- */
function envBlock(){
  const g = game(), pl = g && g.player, SL = W.SL;
  if(!g || !pl || !SL || !SL.playing) return "env";
  if(SL.menuOpen || SL.cineActive || SL.introActive || SL.realmOpen) return "busy";
  if(SL.inside && SL.inside.active) return "inside";
  if(SL.bw && SL.bw.active) return "world";
  if(bleachOn()) return "world";
  if(pl.dead) return "dead";
  return "";
}
function foeNear(g, pl, r){
  try{ for(const e of g.enemies || []){ if(!e || e.dead || e.isDummy || !e.pos) continue; const dx = e.pos.x - pl.pos.x, dz = e.pos.z - pl.pos.z; if(dx * dx + dz * dz < r * r) return true; } }catch(e){}
  return false;
}
function isDiving(pl){ return !!(pl && (pl.blocking || pl.state === "block")); }

/* ---------- the public mark: map pin, banner and a rune on the water ---------- */
export const PIN_INFO = { id: "lm_jademist", name: "Jade Mist Pond", icon: "\u{1F343}", cat: "landmark", r: 30, sub: "Something stirs beneath the water" };
let _pin = null;
function owOn(){ try{ const T = TER(); return !!(T && T.OW && T.OW.on); }catch(e){ return false; } }
export function pond(){ const sp = spot(); return { x: sp.x - 5.5, z: sp.z + 7.5 }; }
/* called by the game's place list (minimap, world map, places list) every frame: cheap, never throws */
export function pins(){
  try{
    if(flagOff() || bleachOn() || !owOn()) return [];
    if(!_pin){ const c = pond(); _pin = Object.freeze(Object.assign({}, PIN_INFO, { at: Object.freeze([c.x, c.z]), sage: 1 })); }
    return [_pin];
  }catch(e){ return []; }
}
const MK = { g: null, scene: null, near: false, bannerT: 0, inPond: false };
function markerStep(g, pl, t){
  const show = !!(g && g.scene && pl && owOn() && !bleachOn());
  const sp = spot(), d = show ? Math.hypot(pl.pos.x - sp.x, pl.pos.z - sp.z) : 1e9;
  if(MK.g && (MK.scene !== (g && g.scene) || !show)) markerOff();
  if(!show) return;
  // arrival banner, like the game's own landmarks
  if((MK.bannerT -= 1) <= 0){ MK.bannerT = 30; const c = pond(), inP = Math.hypot(pl.pos.x - c.x, pl.pos.z - c.z) < PIN_INFO.r;
    if(inP && !MK.inPond){ try{ W.SL && W.SL.hud && W.SL.hud.banner && W.SL.hud.banner(PIN_INFO.name, PIN_INFO.sub, 2600); }catch(e){} }
    MK.inPond = inP; }
  if(d > 170){ if(MK.g) MK.g.visible = false; return; }
  try{
    const c = ctx(); if(!c || !c.T3) return; const T3 = c.T3;
    if(!MK.g){
      const grp = new T3.Group(); grp.userData.slv = 1; grp.name = "slvRune";
      const mat = (o) => new T3.MeshBasicMaterial(Object.assign({ color: 0x7dffb0, transparent: true, depthWrite: false, blending: T3.AdditiveBlending, side: T3.DoubleSide }, o));
      const outer = new T3.Mesh(new T3.RingGeometry(2.6, 2.9, 40), mat({ opacity: .35 }));
      const inner = new T3.Mesh(new T3.RingGeometry(1.1, 1.3, 6), mat({ opacity: .45 }));     // a hexagon: the rune
      const mid = new T3.Mesh(new T3.RingGeometry(1.75, 1.85, 3), mat({ opacity: .3 }));      // a triangle inside it
      for(const m of [outer, inner, mid]){ m.rotation.x = -Math.PI / 2; grp.add(m); }
      const glow = new T3.Sprite(new T3.SpriteMaterial({ map: c.softDot ? c.softDot() : null, color: 0x9dffc4, transparent: true, depthWrite: false, blending: T3.AdditiveBlending, opacity: .22 }));
      glow.scale.set(3.4, 5, 1); glow.position.y = 1.6; grp.add(glow);
      grp.userData.parts = { outer, inner, mid, glow };
      const T = TER(), wy = T && isFinite(T.WATER_Y) ? T.WATER_Y : -.55;
      grp.position.set(sp.x, wy + .04, sp.z);
      g.scene.add(grp); MK.g = grp; MK.scene = g.scene;
    }
    const P = MK.g.userData.parts, k = t / 1000;
    MK.g.visible = true;
    P.inner.rotation.z = k * .35; P.mid.rotation.z = -k * .22;
    const pulse = .5 + .5 * Math.sin(k * 1.4), fadeFar = 1 - sm(110, 170, d);
    P.outer.material.opacity = (.18 + .2 * pulse) * fadeFar; P.inner.material.opacity = (.25 + .25 * pulse) * fadeFar;
    P.mid.material.opacity = (.15 + .15 * pulse) * fadeFar; P.glow.material.opacity = (.1 + .14 * pulse) * fadeFar;
  }catch(e){}
}
function markerOff(){
  const G = MK.g; MK.g = null; MK.scene = null;
  if(G){ try{ G.parent && G.parent.remove(G); G.traverse(o => { o.geometry && o.geometry.dispose(); o.material && o.material.dispose(); }); }catch(e){} }
}

/* ---------- dive detector (runs every frame in the open world) ---------- */
export function diveStep(dt, t){
  const D = S.dv, g = game(), pl = g && g.player, T = TER();
  const reset = soft => { D.dwell = 0; if(!soft){ D.wetT = 0; } if(pl){ D.depth = 0; pl.slDiveY = 0; pl.slDiving = false; } };
  if(!pl || !T || typeof T.height !== "function"){ D.last = null; reset(false); waterFx(0, 0); return; }
  const blk = envBlock();
  if(blk){ if(blk !== "inside"){ reset(false); waterFx(0, 0); D.chain = false; D.why = blk; } return; }   // a menu, cutscene or death always needs a fresh walk-in
  const x = pl.pos.x, z = pl.pos.z;
  // teleport guard: any jump bigger than jumpMax since the last tick breaks the chain
  if(D.last){ const j = Math.hypot(x - D.last.x, z - D.last.z); if(j > CFG.dive.jumpMax){ D.chain = false; D.wetT = 0; D.dwell = 0; D.why = "jump"; } }
  D.last = { x, z };
  if(pl.hp < D.lastHp - .01) D.hurtAt = t; D.lastHp = pl.hp;
  const h = T.height(x, z), wy = isFinite(T.WATER_Y) ? T.WATER_Y : -.55;
  const inW = !!pl.inWater || (typeof T.inRiver === "function" && T.inRiver(x, z));
  if(!inW && h > wy + .05){ D.chain = true; D.wetT = 0; }              // seen on dry land: a walk-in is possible from here
  const deep = inW && h < CFG.dive.deepH;
  if(!deep){ D.wetT = 0; } else D.wetT += dt;
  const can = deep && isDiving(pl) && !foeNear(g, pl, CFG.dive.foeR) && t - D.hurtAt > CFG.dive.hurtMs;
  const floor = Math.max(h, -2.75) + CFG.dive.floorPad;
  const maxD = clamp(CFG.wadeY - floor, 0, CFG.dive.maxDepth);
  const tgt = can ? maxD : 0;
  D.depth = D.depth < tgt ? Math.min(tgt, D.depth + CFG.dive.down * dt) : Math.max(tgt, D.depth - CFG.dive.up * dt);
  if(!inW) D.depth = 0;
  pl.slDiveY = D.depth; pl.slDiving = D.depth > .05;
  // the spot
  const sp = spot(), ds = Math.hypot(x - sp.x, z - sp.z);
  const spotDeep = T.height(sp.x, sp.z) < CFG.dive.deepH - .4;
  const on = spotDeep && ds < CFG.dive.r && can && D.chain && D.wetT >= CFG.dive.settle && D.depth >= CFG.dive.needDepth;
  D.dwell = on ? D.dwell + dt : Math.max(0, D.dwell - 2 * dt);
  waterFx(D.depth, spotDeep && ds < CFG.dive.glimR ? D.dwell / CFG.dive.dwell : 0);
  glimmer(g, sp, spotDeep && D.depth >= 1 && ds < CFG.dive.glimR, D.dwell / CFG.dive.dwell, t);
  if(D.dwell >= CFG.dive.dwell && !S.busy){
    D.dwell = 0; D.trig = true;
    S.tok = (Math.random() * 1e9 | 0) + 1;
    enter("dive", S.tok);
  }
}

/* ---------- underwater overlay + glimmer ---------- */
function waterFx(depth, call){
  if(!W.document || !document.body) return;
  let o = S.ui.water;
  if(depth <= .02 && !o) return;
  if(!o){ o = S.ui.water = el("div"); o.id = "slvWater"; document.body.appendChild(o); }
  const a = clamp(depth / 2, 0, .62), c = clamp(call, 0, 1);
  const k = (a * 100 | 0) + ":" + (c * 20 | 0);
  if(o.__k === k) return; o.__k = k;
  o.style.opacity = String(a);
  o.style.background = "radial-gradient(ellipse at 50% 60%, rgba(" + (40 + 50 * c | 0) + "," + (110 + 70 * c | 0) + "," + (110 - 20 * c | 0) + ",.35), rgba(8,38,44,.92))";
}
function glimmer(g, sp, show, k, t){
  const G = S.dv;
  if(!show){ if(G.glim){ G.glim.visible = false; } return; }
  try{
    const c = ctx(); if(!c || !c.T3 || !g.scene) return;
    if(!G.glim || G.glim.parent !== g.scene){
      const T3 = c.T3;
      G.glim = new T3.Sprite(new T3.SpriteMaterial({ map: c.softDot ? c.softDot() : null, color: 0x7dffb0, transparent: true, depthWrite: false, blending: T3.AdditiveBlending, opacity: .3 }));
      G.glim.scale.setScalar(2.2); G.glim.userData.slv = 1; g.scene.add(G.glim);
    }
    const T = TER(), y = (T ? Math.max(T.height(sp.x, sp.z), -2.75) : -2.75) + .25;
    G.glim.position.set(sp.x, y, sp.z); G.glim.visible = true;
    G.glim.material.opacity = .18 + .12 * Math.sin(t / 420) + .45 * clamp(k, 0, 1);
    G.glim.scale.setScalar(2 + 2.5 * clamp(k, 0, 1));
  }catch(e){}
}
function glimOff(){ const G = S.dv.glim; if(G){ try{ G.parent && G.parent.remove(G); G.material.dispose(); }catch(e){} S.dv.glim = null; } }

/* ---------- return mechanic: the Call of the Spring ---------- */
export function returnCooldown(prof){ const v = sd(prof); if(!v) return 0; let e = v.rcd || 0; const lim = wall() + CFG.ret.cdMs; if(e > lim) e = lim; return Math.max(0, e - wall()); }
export function startReturn(){
  const prof = profile();
  if(flagOff() || !isDiscovered(prof)) return msg("unknown");
  if(S.busy || S.rc) return msg("busy");
  const b = envBlock(); if(b){ return msg(b); }
  const g = game(), pl = g.player;
  if(returnCooldown(prof) > 0){ toast("The spring is quiet. Try again in " + Math.ceil(returnCooldown(prof) / 1000) + " s", "warn"); return msg("cooldown"); }
  if(foeNear(g, pl, CFG.dive.foeR)){ toast("You can't listen for the spring in battle", "warn"); return msg("combat"); }
  if(pl.inWater){ toast("Find solid ground first", "warn"); return msg("water"); }
  S.rc = { t0: now(), x: pl.pos.x, z: pl.pos.z, hp: pl.hp };
  toast("Be still. Listen for the spring\u2026");
  return true;
}
function msg(code){ W.__slvMsg = code; return false; }
function returnStep(t){
  const R = S.rc; if(!R) return;
  const g = game(), pl = g && g.player;
  const cancel = why => { S.rc = null; medUi(-1); if(why) toast(why, "warn"); };
  if(!pl || envBlock()) return cancel("");
  if(Math.hypot(pl.pos.x - R.x, pl.pos.z - R.z) > CFG.ret.moveTol) return cancel("You moved. The spring fades.");
  if(pl.hp < R.hp - .01) return cancel("Broken by pain. The spring fades.");
  const k = (t - R.t0) / CFG.ret.channelMs; medUi(k);
  if(k >= 1){ S.rc = null; medUi(-1); S.tok = (Math.random() * 1e9 | 0) + 1; enter("return", S.tok); }
}
function medUi(k){
  if(!W.document || !document.body) return;
  let m = S.ui.med;
  if(k < 0){ if(m) m.style.display = "none"; return; }
  if(!m){ m = S.ui.med = el("div"); m.id = "slvMed"; m.__bar = el("i"); m.appendChild(m.__bar); m.appendChild(el("b", "", "Listening")); document.body.appendChild(m); }
  m.style.display = ""; m.__bar.style.width = (clamp(k, 0, 1) * 100).toFixed(0) + "%";
}

/* ---------- entering / leaving ---------- */
function fade(on){
  if(!W.document || !document.body) return;
  let f = S.ui.fade;
  if(!f){ f = S.ui.fade = el("div"); f.id = "slvFade"; document.body.appendChild(f); }
  f.classList.toggle("on", !!on);
}
export function enter(via, tok){
  if(flagOff() || S.busy) return false;
  if(!tok || tok !== S.tok) return msg("token");         // only the dive and the return channel mint a token
  const prof = profile(); if(!prof) return false;
  if(via === "return" && !isDiscovered(prof)) return msg("unknown");
  const b = envBlock(); if(b) return msg(b);
  S.busy = true; css(); fade(true);
  try{ const c = ctx(); c && c.sfx && c.sfx.realmEnter && c.sfx.realmEnter(); }catch(e){}
  setTimeout(() => {
    let ok = false;
    try{ ok = open(via, tok); }catch(e){ console.warn("sage vale", e); ok = false; }
    S.tok = 0;
    if(!ok){ S.busy = false; fade(false); toast("The water stills. Nothing happens.", "warn"); return; }
    setTimeout(() => { fade(false); S.busy = false; arrival(); }, S.test ? 0 : 120);
  }, S.test ? 0 : CFG.fadeMs);
  return true;
}
function open(via, tok){
  const g = game(), pl = g && g.player, SL = W.SL; if(!g || !pl || !SL) return false;
  if(via === "dive" && !discover(tok, "dive")) return false;
  const v = sd(); v.visits++;
  const sp = spot();
  const snap = { via, x: pl.pos.x, y: pl.pos.y, z: pl.pos.z, yaw: pl.yaw, camYaw: g.cam ? g.cam.yaw : 0, camPitch: g.cam ? g.cam.pitch : .3,
    inter: SL.currentInteract || null, prevInside: SL.inside || null, inputOn: SL.input ? SL.input.enabled : true };
  if(via === "dive"){ const e = shorePoint(sp); snap.ex = e.x; snap.ez = e.z; snap.eyaw = e.yaw; }
  else { snap.ex = snap.x; snap.ez = snap.z; snap.eyaw = pl.yaw; }
  const V = buildVale(lite());
  if(!V) return false;
  S.inside = { snap, V };
  // park the real body under the ground at the same x/z, so other players see nothing and a save keeps x/z
  try{ const T = TER(); const gy = T && T.groundAt ? T.groundAt(pl.pos.x, pl.pos.z) : pl.pos.y; pl.pos.y = gy + CFG.parkDy; pl.vy = 0; }catch(e){}
  pl.slDiveY = 0; pl.slDiving = false; S.dv.depth = 0; S.dv.dwell = 0; waterFx(0, 0); glimOff();
  SL.inside = INSIDE; INSIDE.active = true;
  if(SL.input) SL.input.enabled = true;
  try{ document.body.classList.add("slVale"); }catch(e){}
  hudVale(true);
  save();
  return true;
}
export function leave(why){
  const I = S.inside; if(!I || S.fading) return false;
  S.fading = true; fade(true);
  setTimeout(() => { try{ close(why); }catch(e){ console.warn("sage leave", e); } S.fading = false; setTimeout(() => fade(false), 80); }, S.test || why === "force" ? 0 : CFG.fadeMs * .8);
  return true;
}
function close(why){
  const I = S.inside; if(!I) return;
  const SL = W.SL, g = game(), pl = g && g.player, s = I.snap;
  dlgClose(); scrollClose(); audio(false);
  INSIDE.active = false;
  if(SL && SL.inside === INSIDE) SL.inside = s.prevInside && s.prevInside !== INSIDE ? s.prevInside : null;
  if(pl){
    let y = s.y; try{ const T = TER(); if(T && T.groundAt) y = T.groundAt(s.ex, s.ez) + .1; }catch(e){}
    pl.pos.x = s.ex; pl.pos.z = s.ez; pl.pos.y = y; pl.vy = 0; pl.yaw = s.eyaw; pl.slDiveY = 0; pl.slDiving = false;
    if(pl.knock && pl.knock.set) pl.knock.set(0, 0, 0);
  }
  if(g && g.cam){ g.cam.yaw = (s.via === "dive" ? s.eyaw + Math.PI : s.camYaw); g.cam.pitch = s.camPitch; g.cam.first = true; }
  if(SL){ SL.currentInteract = null; if(SL.input) SL.input.enabled = !SL.menuOpen; }
  try{ document.body.classList.remove("slVale"); }catch(e){}
  hudVale(false);
  disposeVale(I.V);
  S.inside = null;
  S.dv.last = null; S.dv.chain = false; S.dv.wetT = 0;     // a fresh walk-in is needed for the next dive
  const v = sd(); if(v && why !== "force") v.rcd = wall() + CFG.ret.cdMs;
  save();
}
/* walk out from the spot along the shore heading until the ground is dry */
function shorePoint(sp){
  const T = TER(), a = sp.shore; let x = sp.x, z = sp.z;
  const wy = T && isFinite(T.WATER_Y) ? T.WATER_Y : -.55;
  for(let r = 2; r <= 60; r += 1){ x = sp.x + Math.cos(a) * r; z = sp.z + Math.sin(a) * r; if(!T || T.height(x, z) > wy + .6) break; }
  return { x, z, yaw: Math.atan2(Math.cos(a), Math.sin(a)) };
}

/* ---------- the vale scene ---------- */
const VALE = {
  spring: [0, 42], pond: [-24, -2, 13], island: [-24, -2, 3.4], temple: [0, -64, 16], master: [0, -52],
  train: [30, 12, 12], cave: [54, -36, 18],
  falls: [[-60, -56], [-82, -14], [50, -78]],
  path: [[0, 40], [0, 28], [6, 14], [8, 0], [4, -14], [0, -30], [0, -48]],
  side: [[8, 0], [20, 8], [30, 12]],
  bridge: { x0: -20.4, x1: -11, z: -2, w: 1.25 },
  stones: [ { id: "s1", x: -57, z: -50.5, line: "\u201cThe first keepers did not build this place. They only stopped the world from finding it.\u201d" },
            { id: "s2", x: 46.5, z: -29.5, line: "\u201cWhat rises from the deep spring is older than chakra. Chakra is only how we taste it.\u201d" },
            { id: "s3", x: 13, z: -78, line: "\u201cThree stones remember. The fourth voice waits for the one who stays.\u201d" } ],
  med: [[-10.5, 9], [-31, 12], [-37, -12], [-14, -15], [-24, -2]]
};
export { VALE };
function segD(px, pz, a, b){ const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz; let t = l ? ((px - a[0]) * dx + (pz - a[1]) * dz) / l : 0; t = clamp(t, 0, 1); return Math.hypot(px - a[0] - dx * t, pz - a[1] - dz * t); }
function lineD(px, pz, pts){ let d = 1e9; for(let i = 0; i + 1 < pts.length; i++) d = Math.min(d, segD(px, pz, pts[i], pts[i + 1])); return d; }
export function pathD(x, z){ return Math.min(lineD(x, z, VALE.path), lineD(x, z, VALE.side)); }
/* terrain height of the vale (analytic, shared by the mesh and the walker) */
export function terrH(x, z){
  const r = Math.hypot(x, z);
  let h = .35 * Math.sin(x * .08) * Math.cos(z * .07) + .25 * Math.sin(x * .19 + z * .13);
  h += sm(76, 118, r) * (24 + 6 * Math.sin(x * .05 + z * .03));
  const blend = (cx, cz, r0, r1, y) => { const k = sm(r0, r1, Math.hypot(x - cx, z - cz)); h = h * k + y * (1 - k); };
  const T = VALE.temple; blend(T[0], T[1], T[2], T[2] + 12, 3.4);
  const C = VALE.cave; h += 9 * (1 - sm(4, C[2], Math.hypot(x - C[0], z - C[1])));
  const P = VALE.pond; blend(P[0], P[1], P[2] - 4, P[2], -1.8);
  const I = VALE.island; { const k = sm(I[2] - 1, I[2] + .8, Math.hypot(x - I[0], z - I[1])); h = h * k + .45 * (1 - k); }
  const Sp = VALE.spring; blend(Sp[0], Sp[1], 3, 5.5, -1.2);
  const Tr = VALE.train; blend(Tr[0], Tr[1], Tr[2], Tr[2] + 6, .35);
  for(const f of VALE.falls){ const d = Math.hypot(x - f[0], z - f[1]); const k = sm(4, 8, d); h = h * k + (-1.4) * (1 - k); }
  const pd = pathD(x, z); if(pd < 3 && r < 70){ const k = sm(1.5, 3, pd); h = h * k + (h * .6 + .15) * (1 - k); }
  return h;
}
function onBridge(x, z){ const B = VALE.bridge; return Math.abs(z - B.z) < B.w && x > B.x0 - .4 && x < B.x1 + .4; }
function bridgeY(x){ const B = VALE.bridge, t = clamp((x - B.x0) / (B.x1 - B.x0), 0, 1); return .55 + .45 * Math.sin(Math.PI * t); }
export function groundH(x, z){
  let g = Math.max(terrH(x, z), CFG.vale.wade);
  if(onBridge(x, z)) g = Math.max(g, bridgeY(x));
  return g;
}

/* deterministic random */
function rng(seed){ let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* merges primitives into one vertex-coloured, non-indexed mesh with baked light (one draw call, no lights needed) */
function Merger(T3){
  const pos = [], col = [], L = [.42, .82, .38];
  const tmp = new T3.Group();
  function push(ax, ay, az, bx, by, bz, cx, cy, cz, c){
    const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    const sh = .6 + .36 * Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]) + .06 * ny;
    pos.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    for(let k = 0; k < 3; k++){ const cc = typeof c === "function" ? c(k === 0 ? ax : k === 1 ? bx : cx, k === 0 ? ay : k === 1 ? by : cy, k === 0 ? az : k === 1 ? bz : cz) : c; col.push(cc[0] * sh, cc[1] * sh, cc[2] * sh); }
  }
  return {
    push,
    add(geo, at, color, opt = {}){
      const m = tmp; m.position.set(at[0] || 0, at[1] || 0, at[2] || 0); m.rotation.set(opt.rx || 0, opt.ry || 0, opt.rz || 0);
      const s = opt.s || [1, 1, 1]; m.scale.set(s[0], s[1], s[2]); m.updateMatrix(); const e = m.matrix.elements;
      const P = geo.attributes.position.array, I = geo.index ? geo.index.array : null, n = I ? I.length : P.length / 3;
      const c = Array.isArray(color) ? color : hex(color);
      const tf = i => { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; return [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]]; };
      for(let t = 0; t + 2 < n; t += 3){
        const a = tf(I ? I[t] : t), b = tf(I ? I[t + 1] : t + 1), d = tf(I ? I[t + 2] : t + 2);
        push(a[0], a[1], a[2], b[0], b[1], b[2], d[0], d[1], d[2], opt.fn ? (x, y, z) => opt.fn(x, y, z, c) : c);
      }
      try{ geo.dispose && geo.dispose(); }catch(e){}
    },
    tris(){ return pos.length / 9; },
    geo(){
      const G = bufGeo(T3), B = attrCls(T3);
      G.setAttribute("position", new B(new Float32Array(pos), 3)); G.setAttribute("color", new B(new Float32Array(col), 3));
      G.computeBoundingSphere && G.computeBoundingSphere();
      return G;
    },
    build(mat){ return new T3.Mesh(this.geo(), mat); }
  };
}
function hex(h){ return [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255]; }
function bufGeo(T3){ const c = ctx(); const T5 = c && c.T5; if(T5 && T5.BufferGeometry) return new T5.BufferGeometry(); const BG = Object.getPrototypeOf(T3.BoxGeometry.prototype).constructor; return new BG(); }
function attrCls(T3){ const c = ctx(); const T5 = c && c.T5; if(T5 && T5.BufferAttribute) return T5.BufferAttribute; const g = new T3.BoxGeometry(1, 1, 1); const A = g.attributes.position.constructor; g.dispose(); return A; }
function sceneCls(){ const c = ctx(), T5 = c && c.T5, g = game(); if(T5 && T5.Scene) return T5.Scene; return g && g.scene ? g.scene.constructor : null; }
function camCls(){ const c = ctx(), T5 = c && c.T5, g = game(); if(T5 && T5.PerspectiveCamera) return T5.PerspectiveCamera; return g && g.camera ? g.camera.constructor : null; }
function lightsFrom(){
  const c = ctx(), T5 = c && c.T5, out = [];
  try{
    if(T5 && T5.HemisphereLight && T5.DirectionalLight){
      out.push(new T5.HemisphereLight(0xdff5e6, 0x3c5a3a, 1.05));
      const d = new T5.DirectionalLight(0xfff2d6, 1.25); d.position.set(30, 60, 20); out.push(d); return out;
    }
    const g = game(); if(!g || !g.scene) return out;
    g.scene.traverse(o => { if(out.length < 3 && (o.isHemisphereLight || o.isDirectionalLight || o.isAmbientLight)){ const l = o.clone(false); if(l.castShadow) l.castShadow = false; out.push(l); } });
  }catch(e){}
  return out;
}

export function buildVale(isLite){
  const c = ctx(); if(!c || !c.T3) return null;
  const T3 = c.T3, SC = sceneCls(), CC = camCls(); if(!SC || !CC) return null;
  const scene = new SC(), R = rng(0x5a6e), mats = [], texs = [], geos = [];
  const cam = new CC(60, (W.innerWidth || 1280) / (W.innerHeight || 720), .1, 520);
  scene.background = new T3.Color(0xbfd9cb);
  scene.fog = new T3.Fog(0xbfd9cb, isLite ? 24 : 34, isLite ? 170 : 230);
  const keep = o => { if(o.material){ mats.push(o.material); if(o.material.map) texs.push(o.material.map); } if(o.geometry) geos.push(o.geometry); return o; };
  const M = Merger(T3);
  /* terrain */
  const N = isLite ? 46 : 70, S0 = 190, st = (2 * S0) / N;
  const tCol = (x, y, z) => {
    const pd = pathD(x, z), r = Math.hypot(x, z);
    if(pd < 1.7 && r < 70) return [.58, .56, .5];
    if(y < -.5) return [.42, .45, .34];
    if(y > 14) return y > 22 ? [.82, .86, .84] : [.42, .46, .4];
    const n = .5 + .5 * Math.sin(x * .3 + z * .21) * Math.cos(z * .17);
    return [lerp(.25, .33, n), lerp(.46, .55, n), lerp(.22, .26, n)];
  };
  for(let i = 0; i < N; i++) for(let j = 0; j < N; j++){
    const x0 = -S0 + i * st, z0 = -S0 + j * st, x1 = x0 + st, z1 = z0 + st;
    if(Math.hypot(x0 + st / 2, z0 + st / 2) > 182) continue;
    const a = [x0, terrH(x0, z0), z0], b = [x1, terrH(x1, z0), z0], d = [x0, terrH(x0, z1), z1], e = [x1, terrH(x1, z1), z1];
    M.push(a[0], a[1], a[2], d[0], d[1], d[2], b[0], b[1], b[2], tCol);
    M.push(b[0], b[1], b[2], d[0], d[1], d[2], e[0], e[1], e[2], tCol);
  }
  const terrTris = M.tris();
  /* mountains ring */
  const nM = isLite ? 12 : 18;
  for(let i = 0; i < nM; i++){
    const a = i / nM * Math.PI * 2 + R() * .2, r = 150 + R() * 40, hgt = 70 + R() * 70, rad = 38 + R() * 26;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    M.add(new T3.ConeGeometry(rad, hgt, isLite ? 7 : 10, 1), [x, hgt / 2 + 10, z], [.34, .4, .37], { ry: R() * 3, fn: (px, py, pz, cc) => py > hgt * .78 + 10 ? [.9, .93, .92] : [cc[0] + py * .0015, cc[1] + py * .0012, cc[2] + py * .0016] });
  }
  /* giant trees + trees */
  const cols = [];      // walker colliders [x, z, r]
  const tree = (x, z, s, giant) => {
    const g0 = groundH(x, z), th = (giant ? 17 : 6.5) * s, tr = (giant ? 1.9 : .42) * s;
    M.add(new T3.CylinderGeometry(tr * .7, tr, th, giant ? 9 : 6, 1), [x, g0 + th / 2 - .2, z], [.36, .27, .2]);
    const blobs = giant ? 4 : 2;
    for(let k = 0; k < blobs; k++){
      const rr = (giant ? 6.5 : 2.4) * s * (.8 + R() * .4), oy = th * (.82 + k * .1), ox = (R() - .5) * rr * .9, oz = (R() - .5) * rr * .9;
      M.add(new T3.IcosahedronGeometry(rr, isLite ? 0 : 1), [x + ox, g0 + oy, z + oz], giant ? [.2, .42, .25] : [.24, .46, .26], { s: [1, .78, 1] });
    }
    cols.push([x, z, tr + .35]);
  };
  for(const [x, z, s] of [[-66, 30, 1.1], [62, 34, 1], [-40, -78, 1.2], [70, -10, .95], [-86, 8, 1.15], [28, -90, 1.05]]) tree(x, z, s, true);
  const nT = isLite ? 12 : 30;
  for(let i = 0, tries = 0; i < nT && tries < 400; tries++){
    const a = R() * Math.PI * 2, r = 40 + R() * 62, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if(pathD(x, z) < 6 || Math.hypot(x - VALE.temple[0], z - VALE.temple[1]) < 28 || Math.hypot(x - VALE.pond[0], z - VALE.pond[1]) < 18 || Math.hypot(x - VALE.train[0], z - VALE.train[1]) < 16 || Math.hypot(x - VALE.cave[0], z - VALE.cave[1]) < 16 || cols.some(c => Math.hypot(c[0] - x, c[1] - z) < 7)) continue;
    tree(x, z, .8 + R() * .6, false); i++;
  }
  /* the temple (round stone hall, moss roof, jade finial) */
  { const [tx, tz] = VALE.temple, y = 3.4;
    M.add(new T3.CylinderGeometry(9.5, 10, .8, isLite ? 14 : 22, 1), [tx, y + .2, tz], [.55, .55, .5]);
    for(let k = 0; k < 10; k++){ const a = k / 10 * Math.PI * 2 + Math.PI / 10; if(Math.abs(a - Math.PI / 2) < .3) continue; const px = tx + Math.cos(a) * 7.4, pz = tz + Math.sin(a) * 7.4; M.add(new T3.CylinderGeometry(.42, .5, 5.2, 7, 1), [px, y + 3.2, pz], [.62, .6, .54]); cols.push([px, pz, .8]); }
    M.add(new T3.CylinderGeometry(10.5, 10.5, .5, isLite ? 14 : 22, 1), [tx, y + 6, tz], [.5, .49, .45]);
    M.add(new T3.ConeGeometry(11.5, 3.6, isLite ? 12 : 20, 1), [tx, y + 8, tz], [.27, .4, .3]);
    M.add(new T3.ConeGeometry(6, 3, isLite ? 10 : 16, 1), [tx, y + 10.4, tz], [.25, .38, .28]);
    M.add(new T3.OctahedronGeometry(.8, 0), [tx, y + 12.6, tz], [.45, .85, .62]);
    M.add(new T3.CylinderGeometry(1.4, 1.6, 1, 10, 1), [tx, y + .9, tz], [.48, .62, .5]);   // altar
    for(let k = 0; k < 6; k++) M.add(new T3.BoxGeometry(4.6, .35, 1.1), [0, lerp(.3, 3.2, k / 5), -40 - k * 1.6], [.56, .55, .5]);   // stair
    M.add(new T3.BoxGeometry(3, .8, 3), [VALE.master[0], 3.75, VALE.master[1] - .4], [.5, .52, .46]);                         // the Master's stone
  }
  /* stone arch over the path near the spring (an original gate: two monoliths and a lintel) */
  for(const [x, z] of [[0, 30], [3.5, -26]]){
    const g0 = groundH(x, z);
    M.add(new T3.BoxGeometry(.9, 5.2, .9), [x - 2.6, g0 + 2.5, z], [.5, .5, .46]); M.add(new T3.BoxGeometry(.9, 5.2, .9), [x + 2.6, g0 + 2.5, z], [.5, .5, .46]);
    M.add(new T3.BoxGeometry(7.2, .7, 1.2), [x, g0 + 5.3, z], [.42, .44, .4]); M.add(new T3.BoxGeometry(5.4, .35, .9), [x, g0 + 4.4, z], [.3, .45, .33]);
    cols.push([x - 2.6, z, .75], [x + 2.6, z, .75]);
  }
  /* shrines */
  for(const [x, z, ry] of [[-14, 30, .4], [22, -40, -.6], [-46, -30, .9], [40, 40, -1.9]]){
    const g0 = groundH(x, z);
    M.add(new T3.BoxGeometry(2.2, .5, 2.2), [x, g0 + .25, z], [.5, .5, .46], { ry });
    M.add(new T3.BoxGeometry(1.3, 1.6, 1.3), [x, g0 + 1.3, z], [.56, .55, .5], { ry });
    M.add(new T3.ConeGeometry(1.4, 1.1, 4, 1), [x, g0 + 2.6, z], [.3, .42, .32], { ry: ry + Math.PI / 4 });
    cols.push([x, z, 1.4]);
  }
  /* pond island, bridge, meditation stones */
  { const B = VALE.bridge, n = 12;
    for(let k = 0; k < n; k++){ const x = lerp(B.x0, B.x1, (k + .5) / n); M.add(new T3.BoxGeometry((B.x1 - B.x0) / n + .05, .22, B.w * 2), [x, bridgeY(x) - .12, B.z], [.45, .36, .26]); }
    for(const s of [-1, 1]) for(let k = 0; k <= 4; k++){ const x = lerp(B.x0, B.x1, k / 4); M.add(new T3.CylinderGeometry(.09, .09, .9, 5, 1), [x, bridgeY(x) + .4, B.z + s * (B.w - .1)], [.38, .3, .22]); }
    for(const [x, z] of VALE.med){ const g0 = groundH(x, z); M.add(new T3.CylinderGeometry(1, 1.15, .45, isLite ? 8 : 12, 1), [x, g0 + .2, z], [.54, .55, .52]); }
  }
  /* training ground: stone ring and posts */
  { const [x0, z0, r0] = VALE.train;
    for(let k = 0; k < (isLite ? 14 : 22); k++){ const a = k / (isLite ? 14 : 22) * Math.PI * 2; const x = x0 + Math.cos(a) * r0, z = z0 + Math.sin(a) * r0; M.add(new T3.BoxGeometry(1.2, .5, .7), [x, groundH(x, z) + .2, z], [.5, .5, .47], { ry: -a }); }
    for(let k = 0; k < 6; k++){ const a = k / 6 * Math.PI * 2 + .3; const x = x0 + Math.cos(a) * 6, z = z0 + Math.sin(a) * 6; M.add(new T3.CylinderGeometry(.28, .32, 2.2, 6, 1), [x, groundH(x, z) + 1.1, z], [.47, .35, .24]); cols.push([x, z, .55]); }
  }
  /* cave mouth on the mound, and stone spires */
  { const [cx, cz] = VALE.cave, a = Math.atan2(-cz, -cx), mx = cx + Math.cos(a) * 9, mz = cz + Math.sin(a) * 9;
    M.add(new T3.CircleGeometry(3.4, isLite ? 8 : 14, 0, Math.PI), [mx, groundH(mx, mz) - .1, mz], [.06, .07, .07], { ry: Math.PI / 2 - a });
    for(let k = 0; k < 6; k++){ const b = a + (k - 2.5) * .35; const x = cx + Math.cos(b) * 10.5, z = cz + Math.sin(b) * 10.5; M.add(new T3.IcosahedronGeometry(1.4 + R(), 0), [x, groundH(x, z) + .6, z], [.42, .44, .4]); }
  }
  for(const [x, z, h] of [[-30, -50, 15], [36, -58, 19], [-70, -40, 22], [66, 14, 13], [-58, 46, 17], [16, -84, 12]]){
    const g0 = groundH(x, z); M.add(new T3.ConeGeometry(2.4, h, 6, 1), [x, g0 + h / 2 - .5, z], [.46, .47, .43], { ry: R() * 3 }); M.add(new T3.ConeGeometry(1.3, h * .45, 6, 1), [x + 1.6, g0 + h * .22, z + .8], [.4, .42, .38]); cols.push([x, z, 2.6]);
  }
  /* waterfall cliffs */
  for(const [x, z] of VALE.falls){ const a = Math.atan2(-z, -x); const bx = x - Math.cos(a) * 6, bz = z - Math.sin(a) * 6; M.add(new T3.BoxGeometry(14, 30, 6), [bx, 14, bz], [.4, .42, .38], { ry: Math.PI / 2 - a }); }
  /* spring ring + hidden stones */
  { const [sx, sz] = VALE.spring; for(let k = 0; k < 9; k++){ const a = k / 9 * Math.PI * 2; const x = sx + Math.cos(a) * 5.6, z = sz + Math.sin(a) * 5.6; M.add(new T3.IcosahedronGeometry(.75, 0), [x, groundH(x, z) + .3, z], [.5, .53, .48]); } }
  for(const s of VALE.stones){ M.add(new T3.IcosahedronGeometry(.6, 0), [s.x, groundH(s.x, s.z) + .4, s.z], [.36, .5, .38], { s: [1, 1.3, 1] }); }
  const envMat = new T3.MeshBasicMaterial({ vertexColors: true });
  const env = keep(M.build(envMat)); env.userData.slvEnv = 1; scene.add(env);
  /* water: pond, spring, fall pools (one draw call) */
  const MW = Merger(T3);
  const disc = (x, z, r, y) => MW.add(new T3.CircleGeometry(r, isLite ? 18 : 30), [x, y, z], [.42, .7, .66], { rx: -Math.PI / 2 });
  disc(VALE.pond[0], VALE.pond[1], VALE.pond[2] + .5, CFG.vale.waterY); disc(VALE.spring[0], VALE.spring[1], 5.2, CFG.vale.waterY + .02);
  for(const [x, z] of VALE.falls) disc(x, z, 7.4, CFG.vale.waterY + .01);
  const water = keep(MW.build(new T3.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .74, depthWrite: false })));
  water.userData.slvEnv = 1; scene.add(water);
  /* falling water (scrolling stripes) */
  const fallTex = stripeTex(T3); texs.push(fallTex);
  const MF = Merger(T3);
  for(const [x, z] of VALE.falls){ const a = Math.atan2(-z, -x); const fx = x - Math.cos(a) * 2.6, fz = z - Math.sin(a) * 2.6; MF.add(new T3.PlaneGeometry(4.2, 28, 1, 1), [fx, 13.6, fz], [1, 1, 1], { ry: Math.PI / 2 - a + Math.PI / 2 }); }
  const fg = MF.geo();
  // the merger drops uvs; add simple ones (u across, v down) per quad
  { const B = attrCls(T3), n = fg.attributes.position.count, uv = new Float32Array(n * 2), U = [0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 1, 1];
    for(let i = 0; i < n; i++){ uv[i * 2] = U[(i % 6) * 2]; uv[i * 2 + 1] = U[(i % 6) * 2 + 1] * 6; } fg.setAttribute("uv", new B(uv, 2)); }
  const falls = keep(new T3.Mesh(fg, new T3.MeshBasicMaterial({ map: fallTex, transparent: true, opacity: .86, depthWrite: false, side: T3.DoubleSide, color: 0xe6fff6 })));
  falls.userData.slvEnv = 1; scene.add(falls);
  /* floating stones over the vale (one group, slow turn) */
  const MS = Merger(T3);
  for(let k = 0; k < 7; k++){ const a = k / 7 * Math.PI * 2; MS.add(new T3.OctahedronGeometry(.8 + R() * 1.2, 0), [Math.cos(a) * (8 + R() * 6), 9 + R() * 7, Math.sin(a) * (8 + R() * 6)], [.5, .55, .5], { s: [1, .6, 1], ry: R() * 3 }); }
  const floaters = keep(MS.build(new T3.MeshBasicMaterial({ vertexColors: true })));
  floaters.position.set(VALE.temple[0], 0, VALE.temple[1] + 20); floaters.userData.slvEnv = 1; scene.add(floaters);
  /* sky dome */
  const sky = keep(skyDome(T3)); sky.userData.slvEnv = 1; scene.add(sky);
  /* mist + motes */
  const dot = c.softDot ? c.softDot() : null;
  const pts = (n, f, mat) => { const P = new Float32Array(n * 3); for(let i = 0; i < n; i++){ const p = f(i); P[i * 3] = p[0]; P[i * 3 + 1] = p[1]; P[i * 3 + 2] = p[2]; } const G = bufGeo(T3); G.setAttribute("position", new (attrCls(T3))(P, 3)); return keep(new T3.Points(G, mat)); };
  const mist = pts(isLite ? 16 : 34, () => { const a = R() * 6.283, r = 10 + R() * 85; return [Math.cos(a) * r, 1 + R() * 5, Math.sin(a) * r]; },
    new T3.PointsMaterial({ map: dot, size: isLite ? 26 : 30, transparent: true, opacity: .22, depthWrite: false, color: 0xe9f5ee }));
  mist.userData.slvEnv = 1; scene.add(mist);
  const motes = pts(isLite ? 40 : 90, () => { const a = R() * 6.283, r = 4 + R() * 70; return [Math.cos(a) * r, .6 + R() * 6, Math.sin(a) * r]; },
    new T3.PointsMaterial({ map: dot, size: .45, transparent: true, opacity: .8, depthWrite: false, blending: T3.AdditiveBlending, color: 0x9dffc4 }));
  motes.userData.slvEnv = 1; scene.add(motes);
  /* lights for the two characters */
  for(const l of lightsFrom()) scene.add(l);
  /* characters */
  const avatar = buildAvatar(), master = buildMaster();
  if(avatar) scene.add(avatar.root); if(master) scene.add(master.root);
  const mY = 3.4 + .55;
  if(master){ master.root.position.set(VALE.master[0], mY, VALE.master[1] - .4); master.root.rotation.y = 0; }
  cols.push([VALE.master[0], VALE.master[1] - .4, 1.6]);
  // name plates
  let plate = null; try{ if(c.textSprite){ plate = c.textSprite(LORE.master, { color: "#bff2cc", size: 30, bg: "rgba(20,40,28,0.6)" }); plate.position.set(VALE.master[0], mY + 2.6, VALE.master[1] - .4); scene.add(plate); keep(plate); } }catch(e){}
  const V = { scene, cam, env, water, falls, fallTex, floaters, mist, motes, sky, avatar, master, plate, cols, mats, texs, geos, lite: !!isLite,
    A: { x: VALE.spring[0], z: VALE.spring[1] - 1, y: CFG.vale.wade, vy: 0, yaw: Math.PI, spd: 0, t: 0, grounded: true, state: "idle" },
    C: { yaw: 0, pitch: .28, dist: CFG.vale.camDist, tx: 0, ty: 0, tz: 0, first: true },
    terrTris, t: 0, near: null };
  V.A.y = groundH(V.A.x, V.A.z);
  return V;
}
function stripeTex(T3){
  const cv = document.createElement("canvas"); cv.width = 32; cv.height = 64; const g = cv.getContext && cv.getContext("2d");
  if(g && g.fillRect){ g.fillStyle = "rgba(220,250,240,0.55)"; g.fillRect(0, 0, 32, 64); g.fillStyle = "rgba(255,255,255,0.95)"; for(let i = 0; i < 9; i++) g.fillRect((i * 7) % 30, (i * 13) % 60, 2, 10 + (i * 5) % 12); }
  const t = new T3.CanvasTexture(cv); t.wrapS = t.wrapT = 1000; return t;   // 1000 = RepeatWrapping
}
function skyDome(T3){
  const g = new T3.SphereGeometry(480, 20, 10), P = g.attributes.position, n = P.count, col = new Float32Array(n * 3);
  for(let i = 0; i < n; i++){ const y = P.getY ? P.getY(i) : P.array[i * 3 + 1]; const k = clamp(y / 480, -1, 1); const top = [.55, .74, .72], hor = [.86, .93, .88]; for(let j = 0; j < 3; j++) col[i * 3 + j] = lerp(hor[j], top[j], Math.max(0, k)); }
  g.setAttribute("color", new (attrCls(T3))(col, 3));
  return new T3.Mesh(g, new T3.MeshBasicMaterial({ vertexColors: true, side: T3.BackSide, fog: false, depthWrite: false }));
}
function buildAvatar(){
  try{
    const p = profile(), c = ctx(), B = (c && c.buildCharacter) || W.__SL2buildChar; if(!p || !B) return null;
    const m = B(Object.assign({}, p.appearance || {}, { village: p.village, rogue: p.rogue ? 1 : 0 }), { outline: false });
    if(!m || !m.root) return null; if(m.parts && m.parts.blob) m.parts.blob.visible = false; return m;
  }catch(e){ return null; }
}
function buildMaster(){
  try{
    const c = ctx(), B = (c && c.buildCharacter) || W.__SL2buildChar; if(!B) return null;
    const m = B({ style: "classic", body: "female", build: "slim", hairstyle: "long", hair: "#dfe9e2", skin: "#c9a27a", outfit: "#4b6a4e", eyes: "#3a8a5a", village: "leaf", headband: "none", height: 1.02 }, { outline: false });
    if(!m || !m.root) return null; if(m.parts && m.parts.blob) m.parts.blob.visible = false;
    const T3 = c.T3;
    const staff = new T3.Mesh(new T3.CylinderGeometry(.04, .05, 2.1, 6), new T3.MeshBasicMaterial({ color: 0x5a4632 })); staff.position.set(.55, 1.05, .15);
    const orb = new T3.Mesh(new T3.IcosahedronGeometry(.13, 1), new T3.MeshBasicMaterial({ color: 0x7dffb0 })); orb.position.set(.55, 2.18, .15);
    const shawl = new T3.Mesh(new T3.TorusGeometry(.3, .09, 6, 12), new T3.MeshBasicMaterial({ color: 0x3e6a3c })); shawl.rotation.x = Math.PI / 2; shawl.position.set(0, 1.42, 0);
    m.root.add(staff, orb, shawl); m.extra = [staff, orb, shawl];
    return m;
  }catch(e){ return null; }
}
export function disposeVale(V){
  if(!V) return;
  try{ for(const g of V.geos) g && g.dispose && g.dispose(); for(const m of V.mats) m && m.dispose && m.dispose(); for(const t of V.texs) t && t.dispose && t.dispose(); }catch(e){}
  try{ if(V.master && V.master.extra) for(const o of V.master.extra){ o.geometry.dispose(); o.material.dispose(); } }catch(e){}
  try{ V.scene.clear ? V.scene.clear() : (V.scene.children.length = 0); }catch(e){}
}
/* draw calls / triangles of the sanctuary scene (environment only; the two characters are budgeted by the game's own rig) */
export function valeStats(V){
  let calls = 0, tris = 0;
  V.scene.traverse(o => { if(!o.userData || !o.userData.slvEnv || !o.visible) return; if(o.isMesh || o.isPoints || o.isSprite){ calls++; const g = o.geometry; if(o.isMesh && g){ tris += g.index ? g.index.count / 3 : g.attributes.position.count / 3; } } });
  return { calls, tris: Math.round(tris) };
}

/* ---------- inside: the game's interior slot ---------- */
const INSIDE = {
  active: false,
  update(dt, P){ try{ valeUpdate(Math.min(.05, dt || .016), P || {}); }catch(e){ if(!S.err++) console.warn("sage vale update", e); if(S.err > 30) leave("force"); } },
  render(){ try{ valeRender(); }catch(e){ if(!S.err++) console.warn("sage vale render", e); } },
  esc(){ if(S.ui.dlgOpen) return dlgClose(); if(S.ui.scrollOpen) return scrollClose(); openScroll(); }
};
export { INSIDE };
function valeUpdate(dt, P){
  const I = S.inside; if(!I) return; const V = I.V, A = V.A, Cm = V.C, Cf = CFG.vale;
  if(flagOff()){ leave("force"); return; }
  V.t += dt;
  const sens = P.sens || 1, look = P.look || { x: 0, y: 0 }, mv = P.move || { x: 0, y: 0 }, pr = P.pressed || {};
  const frozen = !!(S.ui.dlgOpen || S.ui.scrollOpen || S.fading);
  Cm.yaw -= (look.x || 0) * .0042 * sens; Cm.pitch = clamp(Cm.pitch + (look.y || 0) * .0035 * sens, -.35, 1.2);
  // walk
  let vx = 0, vz = 0;
  if(!frozen){
    const fx = -Math.sin(Cm.yaw), fz = -Math.cos(Cm.yaw), rx = Math.cos(Cm.yaw), rz = -Math.sin(Cm.yaw);
    vx = fx * (mv.y || 0) + rx * (mv.x || 0); vz = fz * (mv.y || 0) + rz * (mv.x || 0);
    const l = Math.hypot(vx, vz); if(l > 1){ vx /= l; vz /= l; }
    vx *= Cf.speed; vz *= Cf.speed;
  }
  const inPond = groundH(A.x, A.z) <= Cf.wade + .02; if(inPond){ vx *= .6; vz *= .6; }
  A.x += vx * dt; A.z += vz * dt;
  for(const c of V.cols){ const dx = A.x - c[0], dz = A.z - c[1], d = Math.hypot(dx, dz); if(d < c[2] && d > 1e-4){ A.x = c[0] + dx / d * c[2]; A.z = c[1] + dz / d * c[2]; } }
  const r = Math.hypot(A.x, A.z); if(r > Cf.R){ A.x *= Cf.R / r; A.z *= Cf.R / r; }
  const g0 = groundH(A.x, A.z);
  if(!frozen && pr.jump && A.grounded){ A.vy = Cf.jump; A.grounded = false; }
  A.vy -= Cf.grav * dt; A.y += A.vy * dt;
  if(A.y <= g0){ A.y = g0; A.vy = 0; A.grounded = true; } else if(A.y > g0 + .08) A.grounded = false;
  A.spd = Math.hypot(vx, vz); if(A.spd > .2) A.yaw = Math.atan2(vx, vz);
  A.state = !A.grounded ? "jump" : A.spd > .2 ? "run" : "idle"; A.t += dt;
  if(V.avatar){ V.avatar.root.position.set(A.x, A.y, A.z); V.avatar.root.rotation.y = A.yaw; try{ V.avatar.animate && V.avatar.animate(dt, { speed: A.spd, state: A.state, t: A.t, grounded: A.grounded }); }catch(e){} }
  if(V.master){ const mx = VALE.master[0], mz = VALE.master[1] - .4, d = Math.hypot(A.x - mx, A.z - mz); const want = d < 14 ? Math.atan2(A.x - mx, A.z - mz) : 0; V.master.root.rotation.y += (want - V.master.root.rotation.y) * Math.min(1, dt * 3); try{ V.master.animate && V.master.animate(dt, { speed: 0, state: "idle", t: V.t, grounded: true }); }catch(e){} }
  // world motion
  if(V.fallTex && V.fallTex.offset) V.fallTex.offset.y = (V.fallTex.offset.y + dt * 1.6) % 1;
  if(V.floaters){ V.floaters.rotation.y += dt * .05; V.floaters.position.y = Math.sin(V.t * .6) * .4; }
  if(V.motes){ V.motes.rotation.y += dt * .02; V.motes.position.y = Math.sin(V.t * .4) * .3; }
  if(V.mist){ V.mist.rotation.y -= dt * .006; }
  // interactions
  const it = nearest(A);
  V.near = it;
  const SL = W.SL; if(SL) SL.currentInteract = it ? { type: "talk", label: it.label, touchLabel: it.label, icon: it.icon } : null;
  if(!frozen && it && pr.interact) it.run();
  else if(S.ui.dlgOpen && (pr.interact || pr.jump)) dlgNext();
  // camera
  if(Cm.first){ Cm.tx = A.x; Cm.ty = A.y; Cm.tz = A.z; Cm.first = false; }
  const k = Math.min(1, dt * 10); Cm.tx += (A.x - Cm.tx) * k; Cm.ty += (A.y - Cm.ty) * k; Cm.tz += (A.z - Cm.tz) * k;
  const ty = Cm.ty + 1.5, ca = Math.cos(Cm.pitch);
  let cx = Cm.tx + Math.sin(Cm.yaw) * ca * Cm.dist, cz = Cm.tz + Math.cos(Cm.yaw) * ca * Cm.dist, cy = ty + Math.sin(Cm.pitch) * Cm.dist;
  cy = Math.max(cy, groundH(cx, cz) + .5);
  V.cam.position.set(cx, cy, cz); V.cam.lookAt(Cm.tx, ty, Cm.tz);
  audioTick(dt);
  if(!(S.frame % 10)) hudVale(true);
}
function valeRender(){
  const I = S.inside, SL = W.SL; if(!I || !SL || !SL.renderer) return;
  const V = I.V, w = W.innerWidth || 1280, h = W.innerHeight || 720, a = w / h;
  if(Math.abs(V.cam.aspect - a) > 1e-3){ V.cam.aspect = a; V.cam.updateProjectionMatrix(); }
  SL.renderer.render(V.scene, V.cam);
}
function interactables(){
  const v = sd(), out = [];
  out.push({ id: "master", x: VALE.master[0], z: VALE.master[1] - .4, r: CFG.vale.talkR, label: "Talk", icon: "\ud83d\udcac", run: talkMaster });
  out.push({ id: "spring", x: VALE.spring[0], z: VALE.spring[1], r: 3.2, label: "Leave", icon: "\ud83c\udf0a", run: talkSpring });
  for(const s of VALE.stones) out.push({ id: s.id, x: s.x, z: s.z, r: 1.9, label: "Touch", icon: "\ud83e\udea8", run: () => touchStone(s) });
  for(const [x, z] of VALE.med) out.push({ id: "med", x, z, r: 1.6, label: "Meditate", icon: "\ud83e\uddd8", run: meditate });
  return out;
}
function nearest(A){ let best = null, bd = 1e9; for(const it of interactables()){ const d = Math.hypot(A.x - it.x, A.z - it.z); if(d < it.r && d < bd){ bd = d; best = it; } } return best; }

/* ---------- dialogue ---------- */
const FIRST = [
  "\u2026You came through the water. Few hear the spring calling, and fewer listen long enough to follow it.",
  "I am Hisui. I keep this vale, as others kept it before me. You stand in Kasumidani, the Vale of Jade Mist.",
  "Everything here breathes natural energy: the mist, the stone, the roots under your feet. Shinobi call it a gift. It is not. It is a weight.",
  "Draw in too little and nothing happens. Draw in too much and the vale takes you back. I have seen proud ninja turn to moss and stone, still reaching for more.",
  "A sage does not take power. A sage borrows balance and returns it. Those who forget this become a danger to every village at once.",
  "So I do not teach. I watch. When you are ready, the vale will test you, and I will decide."
];
const AGAIN = [ "The mist is thick today. Good. Thick mist hides impatience.", "Listen before you move. The water told you the way in; it will tell you more.",
  "You keep coming back. That is the first thing a sage learns: to return.", "Do not speak of the way in. The vale chooses who finds it, not you." ];
export function talkMaster(){
  const prof = profile(), v = sd(prof), pl = game() && game().player; if(!v) return;
  const R = reqs(prof, pl), okAll = R.every(r => r.ok), toji = prof.clan === "toji";
  const lines = [];
  if(!v.met){ lines.push(...FIRST); v.met = 1; save(); }
  else lines.push(AGAIN[(v.visits + (S.frame >> 6)) % AGAIN.length]);
  if(toji){ lines.push("Your body holds no chakra to balance. Natural energy would pass through you like wind through a cave. I am sorry, child. You may stay as long as you like."); return dialog(lines, null); }
  if(v.vow){ lines.push(v.tier >= 1 ? "Keep training. The next trial will come to you." : "The first trial waits for the vale to wake. Rest, and return to me soon."); return dialog(lines, null); }
  if(!okAll){ lines.push("You are not ready. Come back when the world has tested you more."); return dialog(lines, null, R); }
  lines.push("You have walked far enough to try. Will you take the Vow of Stillness? You will train only here, and you will never speak of the way in.");
  dialog(lines, [ ["Take the vow", () => { takeVow(); }], ["Not yet", () => { dialog(["Then rest. The vale is patient."], null); }] ], R);
}
export function takeVow(){
  const prof = profile(), v = sd(prof), pl = game() && game().player; if(!v || v.vow) return false;
  if(!isDiscovered(prof) || prof.clan === "toji" || !reqs(prof, pl).every(r => r.ok)) return false;
  v.vow = 1; v.vowAt = wall(); save();
  dialog(["Then it is spoken. From today you are a Sworn Seeker of the vale.", "Your first trial is Natural Awareness. It begins when the vale is ready for you."], null);
  toast("\ud83c\udf43 Vow of Stillness taken", "good");
  return true;
}
function talkSpring(){ dialog(["The Returning Spring will carry you back to where you entered."], [["Leave the vale", () => leave("spring")], ["Stay", () => {}]]); }
function touchStone(s){
  const v = sd(); if(!v) return;
  const fresh = v.sec.indexOf(s.id) < 0; if(fresh){ v.sec.push(s.id); save(); }
  const all = VALE.stones.every(x => v.sec.indexOf(x.id) >= 0);
  dialog([s.line, ...(fresh && all ? ["The three stones hum together for a moment, then fall silent."] : [])], null);
}
function meditate(){ const v = sd(); dialog([v && v.vow ? "You sit. The stone is cold, then warm. Your trial of Stillness will begin here." : "You sit. Nothing answers yet. The vale has not tested you."], null); }
function dialog(lines, choices, reqList){
  css(); dlgClose();
  const v = sd(); if(v){ v.lines = v.lines.concat(lines.slice(-2)).slice(-3); }
  const d = S.ui.dlg = el("div", "slvDlg"); d.id = "slvDlg";
  const who = el("div", "who", LORE.master), tx = el("p", "tx"), row = el("div", "row"), rq = el("div", "rq");
  d.appendChild(who); d.appendChild(tx); d.appendChild(rq); d.appendChild(row);
  S.ui.dlgOpen = { lines: lines.slice(), i: 0, choices, reqList, tx, row, rq, d };
  document.body.appendChild(d);
  paintDlg();
}
function paintDlg(){
  const D = S.ui.dlgOpen; if(!D) return;
  D.tx.textContent = D.lines[D.i] || "";
  D.row.textContent = ""; D.rq.textContent = "";
  const last = D.i >= D.lines.length - 1;
  if(last && D.reqList){ for(const r of D.reqList){ const li = el("div", r.ok ? "ok" : "no", (r.ok ? "\u2713 " : "\u2717 ") + r.label + (r.ok || r.id === "body" ? "" : " (" + r.have + ")")); D.rq.appendChild(li); } }
  const btn = (label, fn, cls) => { const b = el("button", "btn small" + (cls ? " " + cls : ""), label); b.type = "button"; b.addEventListener("click", ev => { ev.stopPropagation && ev.stopPropagation(); fn(); }); D.row.appendChild(b); return b; };
  if(!last) btn("Next", dlgNext, "primary");
  else if(D.choices) for(const [l, f] of D.choices) btn(l, () => { dlgClose(); f(); }, "primary");
  else btn("Close", dlgClose);
}
function dlgNext(){ const D = S.ui.dlgOpen; if(!D) return; if(D.i < D.lines.length - 1){ D.i++; paintDlg(); } else if(!D.choices) dlgClose(); }
function dlgClose(){ const D = S.ui.dlgOpen; if(D && D.d) D.d.remove(); S.ui.dlgOpen = null; }

/* ---------- Sage Scroll (the Sage UI) ---------- */
export function scrollModel(prof){
  prof = prof || profile(); const v = sd(prof), pl = game() && game().player;
  if(!v || !isDiscovered(prof)) return null;
  const tier = v.tier, T = TIERS[tier], next = TIERS[tier + 1] || null;
  const trials = TRIALS.map(t => ({ n: t.n, name: t.name, desc: t.desc, tier: t.tier, state: v.tr[t.id] && v.tr[t.id].done ? "done" : (v.vow && t.n === nextTrial(v) && t.phase <= 1) ? "open" : "locked", soon: t.phase > 1 }));
  return {
    vale: LORE.valeFull, rank: tier === 0 ? (v.vow ? "Sworn Seeker" : "Seeker") : T.name, tier, tierDesc: T.desc, pips: [1, 2, 3, 4, 5].map(n => n <= tier),
    energy: { on: tier >= 1, val: Math.round(v.en), max: 100 },
    trials, remaining: trials.filter(t => t.state !== "done").length,
    abilities: ABILITIES.map(a => ({ name: a.name, tier: a.tier, desc: a.desc, unlocked: tier >= a.tier })),
    lines: v.lines.slice(-3),
    next: next ? { name: next.name, needs: tier === 0 ? (v.vow ? ["Complete Trial 1: Natural Awareness"] : ["Meet " + LORE.master + "'s requirements", "Take the Vow of Stillness"]) : ["Complete " + (TRIALS.filter(t => t.tier === next.n).map(t => "Trial " + t.n + ": " + t.name).join(" and "))] } : null,
    reqs: reqs(prof, pl), vow: !!v.vow, inside: !!S.inside, returnCd: returnCooldown(prof)
  };
}
function nextTrial(v){ for(const t of TRIALS) if(!(v.tr[t.id] && v.tr[t.id].done)) return t.n; return 7; }
export function openScroll(){
  const m = scrollModel(); if(!m) return false;
  css(); scrollClose();
  const p = S.ui.scroll = el("div", "slvScroll"); p.id = "slvScroll"; S.ui.scrollOpen = true;
  const box = el("div", "box"); p.appendChild(box);
  const hd = el("div", "hd"); hd.appendChild(el("span", "glyph", "\ud83c\udf43")); const ht = el("div", "ht"); ht.appendChild(el("b", "", "Sage Scroll")); ht.appendChild(el("small", "", m.vale)); hd.appendChild(ht); box.appendChild(hd);
  const sec = (title) => { const s = el("div", "sec"); s.appendChild(el("h4", "", title)); box.appendChild(s); return s; };
  { const s = sec("Sage rank"); const r = el("div", "rank"); r.appendChild(el("b", "", m.rank)); const pips = el("span", "pips"); for(const on of m.pips) pips.appendChild(el("i", on ? "on" : "")); r.appendChild(pips); s.appendChild(r); s.appendChild(el("div", "muted", "Mastery tier " + m.tier + " of 5. " + m.tierDesc)); }
  { const s = sec("Natural energy"); const b = el("div", "bar" + (m.energy.on ? "" : " off")); const f = el("i"); f.style.width = (m.energy.on ? m.energy.val : 0) + "%"; b.appendChild(f); s.appendChild(b); s.appendChild(el("div", "muted", m.energy.on ? m.energy.val + " / " + m.energy.max : "Dormant. It wakes with Sage Sensitivity.")); }
  { const s = sec("Training"); for(const t of m.trials){ const r = el("div", "tr " + t.state); r.appendChild(el("span", "st", t.state === "done" ? "\u2713" : t.state === "open" ? "\u25cf" : "\u25cb")); r.appendChild(el("b", "", "Trial " + t.n + " \u00b7 " + t.name)); r.appendChild(el("small", "", t.desc + (t.state === "locked" && t.soon ? " (the vale is not ready)" : ""))); s.appendChild(r); } s.appendChild(el("div", "muted", m.remaining + " trial" + (m.remaining === 1 ? "" : "s") + " remaining")); }
  { const s = sec("Abilities"); const g = el("div", "ab"); for(const a of m.abilities){ const c = el("div", "abc" + (a.unlocked ? " on" : "")); c.appendChild(el("b", "", a.name)); c.appendChild(el("small", "", a.unlocked ? a.desc : "Unlocks at " + TIERS[a.tier].name)); g.appendChild(c); } s.appendChild(g); }
  if(m.next){ const s = sec("Next: " + m.next.name); for(const n of m.next.needs) s.appendChild(el("div", "nd", "\u2022 " + n)); if(!m.vow){ for(const r of m.reqs) s.appendChild(el("div", r.ok ? "rq ok" : "rq no", (r.ok ? "\u2713 " : "\u2717 ") + r.label)); } }
  if(m.lines.length){ const s = sec(LORE.master); for(const l of m.lines) s.appendChild(el("div", "ln", "\u201c" + l + "\u201d")); }
  const row = el("div", "row");
  const btn = (label, fn, cls) => { const b = el("button", "btn" + (cls ? " " + cls : ""), label); b.type = "button"; b.addEventListener("click", ev => { ev.stopPropagation && ev.stopPropagation(); fn(); }); row.appendChild(b); return b; };
  if(m.inside){ btn("Resume", scrollClose, "primary"); btn("Leave the vale", () => { scrollClose(); leave("menu"); }); }
  else { const b = btn(m.returnCd > 0 ? "Return to the vale (" + Math.ceil(m.returnCd / 1000) + " s)" : "Return to the vale", () => { scrollClose(); try{ W.SL && W.SL.closeMenu && W.SL.closeMenu(); }catch(e){} startReturn(); }, "primary"); b.id = "slvReturn"; btn("Close", scrollClose); }
  box.appendChild(row);
  document.body.appendChild(p);
  return true;
}
export function scrollClose(){ if(S.ui.scroll){ S.ui.scroll.remove(); S.ui.scroll = null; } S.ui.scrollOpen = false; }

/* ---------- HUD inside + arrival ---------- */
function hudVale(on){
  if(!W.document || !document.body) return;
  let h = S.ui.hud;
  if(!on){ if(h) h.style.display = "none"; return; }
  css();
  if(!h){ h = S.ui.hud = el("div"); h.id = "slvHud"; const p = el("div", "pl"); h.__n = el("b"); h.__r = el("small"); p.appendChild(h.__n); p.appendChild(h.__r); h.appendChild(p); const b = el("button", "btn small", "\ud83c\udf43 Scroll"); b.type = "button"; b.id = "slvHudBtn"; b.addEventListener("click", ev => { ev.stopPropagation && ev.stopPropagation(); S.ui.scrollOpen ? scrollClose() : openScroll(); }); h.appendChild(b); document.body.appendChild(h); }
  h.style.display = "";
  const v = sd(), t = v ? v.tier : 0;
  const k = LORE.vale + "|" + t + "|" + (v && v.vow);
  if(h.__k !== k){ h.__k = k; h.__n.textContent = LORE.vale; h.__r.textContent = t ? TIERS[t].name : (v && v.vow ? "Sworn Seeker" : "Seeker"); }
}
function arrival(){
  const I = S.inside; if(!I) return;
  const v = sd();
  const card = el("div", "slvTitle"); card.id = "slvTitle"; card.appendChild(el("b", "", LORE.vale)); card.appendChild(el("small", "", v && v.visits <= 1 ? "The Vale of Jade Mist" : "You have returned")); document.body.appendChild(card);
  setTimeout(() => card.remove(), S.test ? 10 : 4200);
  try{ const V = I.V, c = ctx(), T3 = c.T3; const ring = new T3.Mesh(new T3.RingGeometry(.4, .7, 28), new T3.MeshBasicMaterial({ color: 0x9dffc4, transparent: true, opacity: .8, depthWrite: false, blending: T3.AdditiveBlending, side: T3.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(V.A.x, CFG.vale.waterY + .05, V.A.z); V.scene.add(ring); V.mats.push(ring.material); V.geos.push(ring.geometry);
    let t = 0; const step = () => { if(!S.inside || S.inside.V !== V) return; t += .016; ring.scale.setScalar(1 + t * 9); ring.material.opacity = Math.max(0, .8 - t * .6); if(t < 1.4) raf(step); else ring.visible = false; }; raf(step); }catch(e){}
  audio(true);
  try{ const c = ctx(); c && c.synth && c.synth.tone && (c.synth.tone("sine", 392, 784, 1.6, .08), c.synth.tone("sine", 588, 1176, 2.2, .05, .25)); }catch(e){}
  if(v && !v.met) setTimeout(() => { if(S.inside && !S.ui.dlgOpen) toast("Someone is waiting at the temple."); }, S.test ? 0 : 2500);
}

/* ---------- ambient audio (through the game's own synth, so it follows the game's volume and mute) ---------- */
const AU = { on: false, bird: 2, water: 0 };
function audio(on){ AU.on = !!on; AU.bird = 2; AU.water = 0; }
function audioTick(dt){
  if(!AU.on) return;
  const c = ctx(), sy = c && c.synth; if(!sy) return;
  try{
    AU.water -= dt; if(AU.water <= 0){ AU.water = 2.4 + Math.random() * 1.6; sy.noise && sy.noise(2.2, 520, 380, .7, .035); }
    AU.bird -= dt; if(AU.bird <= 0){ AU.bird = 4 + Math.random() * 7; const f = 2100 + Math.random() * 1300; for(let k = 0; k < 3; k++) sy.tone && sy.tone("sine", f, f * 1.28, .09, .03, k * .13); }
  }catch(e){ AU.on = false; }
}

/* ---------- character menu: Sage Path section (discovered players only) ---------- */
function menu(){
  if(!(W.SL && W.SL.menuOpen) || !W.document) return;
  if(S.frame % 12) return;
  try{
    const card = document.getElementById("chCard"); if(!card || !card.parentNode) return;
    let sec = document.getElementById("slvSec");
    const prof = profile();
    if(!isDiscovered(prof) || bleachOn()){ if(sec) sec.remove(); return; }
    const v = sd(prof), sg = [v.tier, v.vow, Math.ceil(returnCooldown(prof) / 10000)].join("|");
    if(sec && sec.__k === sg && sec.parentNode === card.parentNode) return;
    const fresh = el("div", "slvSec"); fresh.id = "slvSec"; fresh.__k = sg;
    fresh.appendChild(el("h3", "", "Sage Path"));
    fresh.appendChild(el("div", "muted", (v.tier ? TIERS[v.tier].name : v.vow ? "Sworn Seeker" : "Seeker") + " \u00b7 tier " + v.tier + " of 5"));
    const row = el("div", "row");
    const b1 = el("button", "btn small", "Open Sage Scroll"); b1.type = "button"; b1.addEventListener("click", ev => { ev.stopPropagation && ev.stopPropagation(); openScroll(); }); row.appendChild(b1);
    const cd = returnCooldown(prof);
    const b2 = el("button", "btn small primary", cd > 0 ? "Return (" + Math.ceil(cd / 1000) + " s)" : "Return to the vale"); b2.type = "button"; b2.addEventListener("click", ev => { ev.stopPropagation && ev.stopPropagation(); try{ W.SL.closeMenu && W.SL.closeMenu(); }catch(e){} startReturn(); }); row.appendChild(b2);
    fresh.appendChild(row);
    const after = document.getElementById("mkSec") && document.getElementById("mkSec").parentNode === card.parentNode ? document.getElementById("mkSec") : card;
    if(sec) sec.remove();
    after.parentNode.insertBefore ? after.parentNode.insertBefore(fresh, after.nextSibling || null) : after.parentNode.appendChild(fresh);
  }catch(e){}
}

/* ---------- css ---------- */
const CSS = `
#slvWater{position:fixed;inset:0;pointer-events:none;z-index:28;opacity:0;transition:opacity .25s}
#slvFade{position:fixed;inset:0;pointer-events:none;z-index:100001;opacity:0;background:radial-gradient(circle at 50% 55%,#1f4d3a,#050c09 70%);transition:opacity .6s}
#slvFade.on{opacity:1;pointer-events:auto}
body.slVale #minimap,body.slVale #powersHud,body.slVale #pwBtns,body.slVale #modesPanel,body.slVale #tjutsu,body.slVale #mkHud{display:none!important}
#slvHud{position:fixed;top:calc(10px + env(safe-area-inset-top,0px));left:50%;transform:translateX(-50%);z-index:40;display:flex;gap:10px;align-items:center;pointer-events:auto}
#slvHud .pl{background:linear-gradient(180deg,rgba(64,72,62,.92),rgba(36,42,36,.92));border:1px solid rgba(159,211,165,.45);border-radius:10px;padding:5px 14px;text-align:center;color:#e8e2cf;font-family:Georgia,'Times New Roman',serif;box-shadow:0 4px 16px rgba(0,0,0,.4)}
#slvHud .pl b{display:block;letter-spacing:.14em;font-size:14px;color:#cfeed3}#slvHud .pl small{font-size:11px;color:#b9c7b4}
.slvDlg{position:fixed;left:50%;bottom:calc(24px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);width:min(640px,94vw);z-index:60;pointer-events:auto;color:#ece6d3;font:15px/1.5 Georgia,'Times New Roman',serif;
 background:radial-gradient(circle at 20% 10%,rgba(120,130,110,.18),transparent 40%),repeating-radial-gradient(circle at 70% 80%,rgba(255,255,255,.025) 0 2px,transparent 2px 7px),linear-gradient(180deg,#3d453c,#262c26);border:1px solid rgba(159,211,165,.5);border-radius:12px;padding:12px 16px;box-shadow:0 10px 34px rgba(0,0,0,.55)}
.slvDlg .who{color:#9fd3a5;font-weight:700;letter-spacing:.08em;font-size:13px;text-transform:uppercase}.slvDlg .tx{margin:6px 0 8px}.slvDlg .row{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap}
.slvDlg .rq div,.slvScroll .rq{font:13px system-ui,sans-serif}.slvDlg .ok,.slvScroll .rq.ok{color:#9fe3a8}.slvDlg .no,.slvScroll .rq.no{color:#e6b3a0}
.slvScroll{position:fixed;inset:0;z-index:70;display:flex;align-items:center;justify-content:center;background:rgba(6,12,8,.6);pointer-events:auto}
.slvScroll .box{width:min(560px,94vw);max-height:86vh;overflow:auto;color:#ece6d3;font:14px/1.45 system-ui,sans-serif;border-radius:14px;padding:14px 16px;border:1px solid rgba(159,211,165,.45);
 background:repeating-linear-gradient(115deg,rgba(255,255,255,.02) 0 3px,transparent 3px 9px),radial-gradient(circle at 0 0,rgba(110,150,110,.2),transparent 50%),linear-gradient(180deg,#434b41,#2a302a);box-shadow:0 14px 40px rgba(0,0,0,.6)}
.slvScroll .hd{display:flex;gap:10px;align-items:center;border-bottom:1px solid rgba(159,211,165,.25);padding-bottom:8px;margin-bottom:6px}.slvScroll .glyph{font-size:26px}
.slvScroll .ht b{display:block;font:700 18px Georgia,serif;color:#d8f0d8;letter-spacing:.06em}.slvScroll .ht small{color:#b9c7b4}
.slvScroll h4{margin:10px 0 4px;font:700 12px system-ui;letter-spacing:.12em;text-transform:uppercase;color:#9fd3a5}
.slvScroll .rank{display:flex;justify-content:space-between;align-items:center}.slvScroll .rank b{font:700 16px Georgia,serif}
.slvScroll .pips i{display:inline-block;width:12px;height:12px;margin-left:4px;border-radius:50%;border:1px solid #9fd3a5}.slvScroll .pips i.on{background:#7fd08f}
.slvScroll .bar{height:9px;border-radius:5px;background:rgba(0,0,0,.35);overflow:hidden}.slvScroll .bar i{display:block;height:100%;background:linear-gradient(90deg,#5fae74,#a9f0b8)}.slvScroll .bar.off{opacity:.5}
.slvScroll .tr{display:grid;grid-template-columns:18px 1fr;gap:0 6px;margin:3px 0}.slvScroll .tr small{grid-column:2;color:#b9c7b4}.slvScroll .tr.done b{color:#9fe3a8}.slvScroll .tr.locked{opacity:.75}
.slvScroll .ab{display:grid;grid-template-columns:repeat(2,1fr);gap:6px}.slvScroll .abc{border:1px solid rgba(255,255,255,.1);border-radius:8px;padding:5px 7px;background:rgba(0,0,0,.18)}.slvScroll .abc small{display:block;color:#a9b5a4}.slvScroll .abc.on{border-color:rgba(159,211,165,.6)}
.slvScroll .muted,.slvSec .muted{color:#b9c7b4;font-size:12px}.slvScroll .ln{font:italic 13px Georgia,serif;color:#dfe8d8;margin:2px 0}
.slvScroll .row{display:flex;gap:8px;justify-content:flex-end;margin-top:12px;flex-wrap:wrap}
.slvSec{margin-top:10px;padding:8px 10px;border-radius:10px;border:1px solid rgba(159,211,165,.35);background:linear-gradient(180deg,rgba(60,72,58,.5),rgba(30,36,30,.5))}.slvSec h3{margin:0 0 4px;color:#cfeed3}.slvSec .row{display:flex;gap:8px;margin-top:6px;flex-wrap:wrap}
#slvMed{position:fixed;left:50%;top:62%;transform:translateX(-50%);width:min(240px,60vw);z-index:45;pointer-events:none;text-align:center;color:#d8f0d8;font:600 13px Georgia,serif}
#slvMed i{display:block;height:6px;border-radius:3px;background:linear-gradient(90deg,#5fae74,#a9f0b8);width:0;margin-bottom:4px;box-shadow:0 0 10px rgba(130,230,160,.6)}
.slvTitle{position:fixed;left:50%;top:22%;transform:translateX(-50%);z-index:50;pointer-events:none;text-align:center;color:#e8f6e6;text-shadow:0 2px 14px rgba(0,0,0,.6);animation:slvT 4.2s ease forwards}
.slvTitle b{display:block;font:700 clamp(26px,7vw,46px) Georgia,serif;letter-spacing:.22em}.slvTitle small{font:italic 15px Georgia,serif;color:#bfe5c6}
@keyframes slvT{0%{opacity:0}15%{opacity:1}75%{opacity:1}100%{opacity:0}}
`;
function css(){ try{ if(!W.document || document.getElementById("slvCss")) return; const s = document.createElement("style"); s.id = "slvCss"; s.textContent = CSS; (document.head || document.body).appendChild(s); }catch(e){} }

/* ---------- per-frame ---------- */
function attachState(){
  const prof = profile(), g = game(), pl = g && g.player;
  if(prof !== S.prof){ if(S.inside) close("force"); S.prof = prof; if(prof) migrate(prof); S.dv.chain = false; S.dv.last = null; S.rc = null; }
  if(g !== S.game){ glimOff(); markerOff(); S.game = g; }
  if(pl !== S.player){ S.player = pl; S.dv.last = null; S.dv.chain = false; S.dv.lastHp = pl ? pl.hp : 0; }
}
export function tickBody(t){
  const dt = Math.min(.05, (t - S.lastT) / 1000 || .016); S.lastT = t; S.frame++;
  if(flagOff()){ if(S.inside) close("force"); const pl = game() && game().player; if(pl){ pl.slDiveY = 0; pl.slDiving = false; } waterFx(0, 0); glimOff(); markerOff(); return; }
  const SL = W.SL;
  if(!SL || !SL.playing || !profile()){ if(S.inside) close("force"); waterFx(0, 0); return; }
  attachState();
  if(S.inside){ if(SL.inside !== INSIDE && !S.fading && !S.busy) close("force"); return; }
  { const g = game(); markerStep(g, g && g.player, t); }
  diveStep(dt, t);
  returnStep(t);
  menu();
}
function tick(t){
  try{ tickBody(t); }catch(e){ if(!S.err++) console.warn("sage tick", e); }
  if(S.attached) raf(tick);
}
export const api = {
  CFG, LORE, TIERS, TRIALS, ABILITIES, isDiscovered: () => isDiscovered(), state: () => scrollModel(), openScroll, startReturn,
  get inVale(){ return !!S.inside; }, leave: () => leave("api"),
  ownerPreview(){ if(!isOwner()) return false; S.tok = (Math.random() * 1e9 | 0) + 1; const t = S.tok; const ok = enter("owner", t); return ok; }
};
function attach(){
  const g = game();
  if(g && g.scene && W.SL && W.SL.playing && !S.attached){ S.attached = true; publishQuiet(); S.lastT = now(); try{ W.SL.sage = api; }catch(e){} raf(tick); return; }
  S.timer = setTimeout(attach, 1000);
}
/* the pond is a quiet zone for anything reading window.__SLquietZones (wai.js encounters, Eye Lineage site checks):
   append one "sage:" entry and keep every other module's zones (summon2's, eyelin's) */
export const QUIET_R = 90;
export function quietZones(){ const c = pond(); return [{ id: "sage:pond", x: c.x, z: c.z, r: QUIET_R }]; }
export function publishQuiet(){
  try{ if(flagOff()) return; W.__SLquietZones = (Array.isArray(W.__SLquietZones) ? W.__SLquietZones : []).filter(z => !String(z && z.id || "").startsWith("sage:")).concat(quietZones()); }catch(e){}
}
export function boot(){
  if(S.booted || flagOff()) return;
  try{
    S.booted = true;
    try{ if(W.SL) W.SL.sage = api; }catch(e){}
    try{ W.__SL2pins = pins; }catch(e){}
    publishQuiet();
    if(W.addEventListener) W.addEventListener("pagehide", () => { try{ if(S.inside) close("force"); }catch(e){} });
    attach();
  }catch(e){ console.warn("sage boot", e); }
}
export const __test = { S, INSIDE, tick: tickBody, diveStep, enter, open, close, leave, buildVale, valeStats, migrate, sig, discover, shorePoint, interactables, talkMaster, takeVow, dialog, dlgNext, dlgClose, scrollModel, openScroll, returnStep, startReturn, menu, terrH, groundH, spot, pins, pond, quietZones, publishQuiet, markerStep, MK, set test(v){ S.test = !!v; } };
