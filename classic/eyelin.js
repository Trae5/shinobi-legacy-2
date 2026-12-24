/* Shinobi Legacy: Remastered - Eye Lineage (up38): Native vs Acquired dojutsu.
   - A clan decides which eyes you awaken NATIVELY (clan awakening, clan evolutions, clan bonuses). Nothing about that changes.
   - Any clan can earn ACQUIRED eyes through real gameplay: Lantern Clinic leads (questlines), rogue squads, hidden research
     sites, special bosses, rotating world events with a pity timer, attunement trials, and Ocular Grafting at the Lantern Clinic.
   - Acquired eyes go in the L/R slots like any eye. They cost more (strain, chakra, eye upkeep, Susanoo), their pair is
     less compatible, and they evolve only with Attunement. Attunement (0-5) shrinks every penalty but never reaches native.
   - Susanoo: Uchiha with the Eternal Mangekyo (as before), or an ACQUIRED Eternal Mangekyo that is equipped (owner rule, 11:2x).
     Acquired EMS Susanoo pays the acquired penalties. Mangekyo without Eternal never raises Susanoo.
   - Saves: profile.eyl. Existing eyes: matching the clan = native, any other eye already owned = acquired (nothing removed,
     attunement seeded from that eye's XP). Clan changes re-classify the same way.
   Feature flag: window.__slEyeLin = false or localStorage slEyeLin = "0" -> exact m23 behaviour.
   Shinobi world only; neutral in the Bleach world. Multiplayer protocol untouched. */

const W = globalThis;
export const VER = "eyl-1";
export const SAVE_V = 1;

/* ------------------------------------------------------------------ tables ------------------------------------------------------------------ */
export const FALLBACK_NATIVE = {
  sharingan: ["uchiha"], mangekyo: ["uchiha"], eternal: ["uchiha"], rinnegan: ["otsutsuki"], rinnesharingan: ["otsutsuki"],
  byakugan: ["hyuga", "otsutsuki"], tenseigan: ["hyuga", "otsutsuki"], jougan: ["otsutsuki", "karma"], ketsuryugan: ["ketsuryu"],
  rinshogan: ["rin"], creation: ["celestial"], sixeyes: ["gojo"], customeye: ["owner"]
};
export const EYE_IDS = Object.keys(FALLBACK_NATIVE);
/* native routes the DOJUTSU table doesn't list: the Uchiha awaken the Rinnegan through their own Sage path (rn3.js) */
export const NATIVE_EXTRA = { rinnegan: ["uchiha"] };
export const CLAN_NAMES = { uchiha: "Hiiro", hyuga: "Shiroma", otsutsuki: "Otsutsuki", karma: "Karma", ketsuryu: "Ketsuryu", rin: "Rin", celestial: "Ryukami", gojo: "Gojo", owner: "Owner-made" };
export const ATT = [0, 300, 900, 2000, 3800, 6000];          // attunement XP for level 0..5
export const ATT_NAMES = ["Foreign", "Settling", "Accepted", "Bonded", "Harmonized", "Kindred"];
export const STAGE_ATT = { def: { 2: 1, 3: 2 }, sixeyes: { 2: 2, 3: 4 } };   // acquired stage evolutions need this attunement
export const ACQ_CAP = { rinshogan: 2, creation: 1 };        // acquired eyes never reach the clan-only stages
export const ATT_EVO = { rinshogan: { 2: 4 } };              // stages unlocked here (Lantern Clinic) by attunement
export const COMPAT_GATE = 55;                               // combo abilities need this much compatibility
export const XP = { kill: 10, boss: 100, cast: 6, combatSec: .6, nativeKillEyeXp: 1 };
export const UPKEEP = { a0: 1.2, per: .18 };                 // acquired eye upkeep (chakra/s while eyes are on)
export const PITY_SEC = 40 * 60;                              // play-seconds at an event step before the event can be called
export const EVENT_WIN = 20 * 60 * 1000;                      // each world event is live 20 min out of every 100 (fair rotation)

export const EVENTS = [
  { id: "eclipse", name: "Crimson Eclipse", txt: "The moon bleeds and an ashen twin walks the North Road" },
  { id: "rift", name: "Rift Bloom", txt: "Dimension tears open across the eastern plains" },
  { id: "tenmoon", name: "Ten-Moon Convergence", txt: "Ten pale moons align over the eastern road" },
  { id: "starless", name: "Starless Night", txt: "The stars go out and old watchers wake" },
  { id: "solar", name: "Solar Convergence", txt: "A second sun rises over the far east" }
];

// x,z are world metres (verified on terrain at spawn time). hidden sites are never named in the UI until found.
export const SITES = {
  clinic: { name: "Lantern Clinic", at: [-475, 33.9], region: "Leaf Village, beside the hospital" },   // at = fallback; live spot: clinicAt()
  veil: { name: "Veil Seer's Camp", at: [250, 62], region: "Emberwood, on the Lakeside Road" },
  ember: { name: "Ember Road", at: [15, -300], region: "Emberwood, on the North Road" },
  vow: { name: "Shrine of the Crimson Vow", at: [-350, -430], region: "Emberwood, on the Old Shrine Road" },
  riftfield: { name: "Rift Fields", at: [650, 190], region: "Emberwood, on the Lakeside Road" },
  sorrow1: { name: "Hall of Sorrow", at: [-640, -280], region: "Emberwood, on the Mesa Road", hidden: true },
  sorrow2: { name: "Drowned Lectern", at: [-470, -600], region: "Emberwood, on the Old Shrine Road", hidden: true },
  sorrow3: { name: "Ashen Reliquary", at: [-830, -350], region: "Emberwood, on the Mesa Road", hidden: true },
  moonwell: { name: "Moonwell Observatory", at: [-500, 440], region: "Emberwood, on the Sunscar Road", hidden: true },
  rip1: { name: "First Ripple Stone", at: [70, -640], region: "Emberwood, on the North Road", hidden: true },
  rip2: { name: "Second Ripple Stone", at: [434, 124], region: "Emberwood, on the Lakeside Road", hidden: true },
  rip3: { name: "Third Ripple Stone", at: [-433, -341], region: "Emberwood, off the Old Shrine Road", hidden: true },
  rip4: { name: "Fourth Ripple Stone", at: [-720, 640], region: "Emberwood, on the Sunscar Road", hidden: true },
  rip5: { name: "Fifth Ripple Stone", at: [880, 250], region: "Emberwood, on the Lakeside Road", hidden: true },
  rip6: { name: "Sixth Ripple Stone", at: [-1044, -554], region: "Red Mesa Badlands, on the Mesa Road", hidden: true },
  prophet: { name: "Prophet's Basin", at: [150, -860], region: "Emberwood, on the North Road", hidden: true },
  ashaltar: { name: "Ashen Altar", at: [175, -1020], region: "Emberwood, on the North Road", hidden: true },
  tenmoon: { name: "Ten-Moon Ridge", at: [1100, 330], region: "Emberwood, on the Lakeside Road", hidden: true },
  starless: { name: "Starless Hollow", at: [-1250, -760], region: "Red Mesa Badlands, on the Mesa Road", hidden: true },
  echo1: { name: "Ring Echo I", at: [-540, -205], region: "Emberwood, on the Mesa Road", hidden: true },
  echo2: { name: "Ring Echo II", at: [-385, 280], region: "Emberwood, on the Sunscar Road", hidden: true },
  echo3: { name: "Ring Echo III", at: [255, -59], region: "Emberwood, off the Lakeside Road", hidden: true },
  echo4: { name: "Ring Echo IV", at: [-86, -365], region: "Emberwood, off the North Road", hidden: true },
  seraph: { name: "Seraph's Rest", at: [1300, 420], region: "Wildlands, on the Lakeside Road", hidden: true }
};

const AP = (hair, eyes, outfit, extra) => ({ body: "male", hairstyle: "spiky", hair, eyes, outfit, headband: "none", skin: "#d9b896", build: "slim", ...(extra || {}) });
export const BOSSES = {
  shion: { name: "Shion Kazane", title: "The Veil Seer", lv: 16, hp: 5, dmg: 1.1, color: "#f0eeff", ap: AP("#e8e8f0", "#f0eeff", "#3a3a52", { hairstyle: "long" }),
    p2: "Shion: \u201cI see every step before you take it.\u201d", end: "Shion: \u201cTake my sight. Let it learn a new master.\u201d" },
  tatsuro: { name: "Tatsuro Hibana", title: "The Ember Deserter", lv: 21, hp: 6, dmg: 1.15, color: "#e0141e", ap: AP("#1a1418", "#e0141e", "#3a1c1c", { cloak: "travel" }),
    p2: "Tatsuro: \u201cThese eyes were stolen once already.\u201d", end: "Tatsuro: \u201cThen carry the ember. It burns whoever holds it.\u201d" },
  benika: { name: "Benika", title: "Matron of the Crimson Vow", lv: 26, hp: 6.5, dmg: 1.2, color: "#ff1a3a", ap: AP("#5a0a14", "#ff1a3a", "#2a0a10", { body: "female", hairstyle: "long" }),
    p2: "Benika: \u201cBlood remembers every wound.\u201d", end: "Benika: \u201cThe vow passes to you now.\u201d" },
  griefmirror: { name: "The Grief Mirror", title: "Hall of Sorrow", lv: 41, hp: 8, dmg: 1.3, color: "#c4000c", ap: AP("#101014", "#c4000c", "#141418"),
    p2: "The Mirror: \u201cYou never mourned. I will make you.\u201d", end: "The Mirror cracks. A pinwheel of light sinks into the shards." },
  sekka: { name: "Sekka", title: "Lunar Warden", lv: 46, hp: 8, dmg: 1.3, color: "#6ad8ff", ap: AP("#cfe8ff", "#6ad8ff", "#1c2a3a", { hairstyle: "long" }),
    p2: "Sekka: \u201cThe moon does not lend its light twice.\u201d", end: "Sekka: \u201cGo. The wheel turns for you.\u201d" },
  saiga: { name: "Saiga", title: "The Hollow Prophet", lv: 56, hp: 10, dmg: 1.35, color: "#b9a4ff", ap: AP("#8a8a96", "#b9a4ff", "#22202a", { hairstyle: "long", cloak: "travel" }),
    p2: "Saiga: \u201cSix paths, and you walked none of them.\u201d", end: "Saiga: \u201cThe ripple was never mine to keep.\u201d" },
  veyl: { name: "Veyl", title: "The Ashen Twin", lv: 61, hp: 13, dmg: 1.45, color: "#d0001a", ap: AP("#2a2a2e", "#d0001a", "#1a1012", { cloak: "travel" }),
    p2: "Veyl: \u201cMy brother's light never dimmed. Mine will not either.\u201d", end: "Veyl: \u201cTake both flames. Burn brighter than we did.\u201d" },
  kagerou: { name: "Kagerou", title: "Husk of the Ten Moons", lv: 71, hp: 14, dmg: 1.5, color: "#d8c8ff", ap: AP("#e8e0ff", "#d8c8ff", "#2a2438", { hairstyle: "long" }),
    p2: "Kagerou: \u201cTen moons. One dream. You are already asleep.\u201d", end: "The husk empties. Nine facets settle into the ripple." },
  sorahane: { name: "Sorahane", title: "The Azure Phantom", lv: 72, hp: 14, dmg: 1.5, color: "#bff4ff", ap: AP("#f4f8ff", "#bff4ff", "#18202e"),
    p2: "Sorahane: \u201cI see the chakra between your heartbeats.\u201d", end: "Sorahane: \u201cBoundless sight. Try not to drown in it.\u201d" },
  echowarden: { name: "The Echo Warden", title: "Keeper of the Ring", lv: 66, hp: 12, dmg: 1.4, color: "#e0102c", ap: AP("#2a0810", "#e0102c", "#1a0a20", { cloak: "travel" }),
    p2: "The Warden: \u201cThe cycle returns. So do I.\u201d", end: "The Warden fades into the ring of light." },
  orrin: { name: "Orrin", title: "The Hollow Seraph", lv: 81, hp: 16, dmg: 1.6, color: "#fff1b8", ap: AP("#fff6d8", "#ffc94a", "#f0e2b0", { hairstyle: "long" }),
    p2: "Orrin: \u201cHeaven rejected me. It will reject you too.\u201d", end: "Orrin: \u201cThen create something better than I was.\u201d" }
};

// One path per eye. req: level, own [eye, stage, origin?], att [eye, level], bossWith [eye, n], attAny n, xpAny n.
// steps: kills n | bosses n | squad {site,size,waves,ev?} | stones [sites] | go site | casts n | boss {boss,site,ev?}; graft is the last step.
export const PATHS = {
  byakugan: { eye: "byakugan", stage: 1, name: "The Veil Seer's Wager", lvl: 15, ryo: 4000,
    lead: "A deserter who sees through walls sells her sight to whoever can beat her acolytes.",
    steps: [{ k: "squad", site: "veil", size: 4, waves: 1, txt: "Defeat the Veil acolytes at the Veil Seer's Camp" },
      { k: "boss", boss: "shion", site: "veil", txt: "Defeat Shion Kazane, the Veil Seer" }] },
  sharingan: { eye: "sharingan", stage: 1, name: "Embers of the Deserter", lvl: 20, ryo: 6000,
    lead: "Rogues talk about a red-eyed deserter on the North Road. Earn their trust first.",
    steps: [{ k: "kills", n: 20, txt: "Defeat 20 enemies and listen for rumours" },
      { k: "boss", boss: "tatsuro", site: "ember", txt: "Find Tatsuro Hibana on the Ember Road and defeat him" }] },
  ketsuryugan: { eye: "ketsuryugan", stage: 1, name: "The Crimson Vow", lvl: 25, ryo: 7000,
    lead: "A blood cult guards a crimson eye. Break the cult, then its matron.",
    steps: [{ k: "squad", site: "vow", size: 5, waves: 1, txt: "Break the Crimson Vow cultists at their shrine" },
      { k: "kills", n: 15, txt: "Defeat 15 more enemies to draw the matron out" },
      { k: "boss", boss: "benika", site: "vow", txt: "Defeat Benika at the Shrine of the Crimson Vow" }] },
  jougan: { eye: "jougan", stage: 1, name: "Rift Bloom", lvl: 30, ryo: 9000,
    lead: "During a Rift Bloom, rifts open on the eastern plains. Close three and the eye inside is yours.",
    steps: [{ k: "go", site: "riftfield", txt: "Scout the Rift Fields on the eastern plains road" },
      { k: "squad", site: "riftfield", size: 4, waves: 3, ev: "rift", txt: "Close 3 rifts during a Rift Bloom (defeat what comes through)" }] },
  mangekyo: { eye: "mangekyo", stage: 1, name: "Hall of Sorrow", lvl: 40, ryo: 15000,
    req: { own: ["sharingan", 3, "acquired"], att: ["sharingan", 3] },
    lead: "A grafted Mirror Eye can turn, but only through grief. Find the journals of the Hall of Sorrow.",
    steps: [{ k: "stones", sites: ["sorrow1", "sorrow2", "sorrow3"], txt: "Find the three journals of the Hall of Sorrow" },
      { k: "boss", boss: "griefmirror", site: "sorrow1", txt: "Face the Grief Mirror in the Hall of Sorrow" }] },
  tenseigan: { eye: "tenseigan", stage: 1, name: "Moonwell Observatory", lvl: 45, ryo: 16000,
    req: { own: ["byakugan", 3, "acquired"], att: ["byakugan", 3] },
    lead: "An old observatory focuses moonlight into white eyes. Its warden still guards it.",
    steps: [{ k: "go", site: "moonwell", txt: "Find the Moonwell Observatory (south-west, along the Sunscar Road)" },
      { k: "casts", n: 15, txt: "Calibrate your eyes: use 15 eye techniques with your eyes on" },
      { k: "boss", boss: "sekka", site: "moonwell", txt: "Defeat Sekka, the Lunar Warden" }] },
  rinnegan: { eye: "rinnegan", stage: 1, name: "Six Ripples", lvl: 55, ryo: 25000,
    lead: "Six ripple stones are hidden across the land. Touch all six and the Hollow Prophet will meet you.",
    steps: [{ k: "stones", sites: ["rip1", "rip2", "rip3", "rip4", "rip5", "rip6"], txt: "Touch the six Ripple Stones (one is revealed at a time)" },
      { k: "bosses", n: 6, txt: "Defeat 6 bosses to prove the paths" },
      { k: "boss", boss: "saiga", site: "prophet", txt: "Defeat Saiga, the Hollow Prophet" }] },
  eternal: { eye: "eternal", stage: 1, name: "The Ashen Twin", lvl: 60, ryo: 40000,
    req: { own: ["mangekyo", 1, "acquired"], att: ["mangekyo", 5], bossWith: ["mangekyo", 8] },
    lead: "A grafted Shattered Eye goes dark unless a second flame joins it. Only an Ashen Twin carries one.",
    steps: [{ k: "go", site: "ashaltar", txt: "Find the Ashen Altar far up the North Road" },
      { k: "boss", boss: "veyl", site: "ashaltar", ev: "eclipse", txt: "During a Crimson Eclipse, defeat Veyl, the Ashen Twin" }] },
  rinnesharingan: { eye: "rinnesharingan", stage: 1, name: "Ten Moons", lvl: 70, ryo: 50000,
    req: { own: ["rinnegan", 1], att: ["rinnegan", 5], bossWith: ["rinnegan", 15] },
    lead: "When ten moons align, a husk wearing the nine-facet ripple walks the far east.",
    steps: [{ k: "boss", boss: "kagerou", site: "tenmoon", ev: "tenmoon", txt: "During a Ten-Moon Convergence, defeat Kagerou on Ten-Moon Ridge" }] },
  sixeyes: { eye: "sixeyes", stage: 1, name: "Starless Sky", lvl: 70, ryo: 60000,
    req: { attAny: 5, xpAny: 2000 },
    lead: "The Gojo bloodline never left the mountains. A phantom wearing its eyes appears on starless nights.",
    steps: [{ k: "casts", n: 40, txt: "Master your sight: use 40 eye techniques with your eyes on" },
      { k: "go", site: "starless", txt: "Find the Starless Hollow (far north-west, in the Red Mesa Badlands)" },
      { k: "boss", boss: "sorahane", site: "starless", ev: "starless", txt: "During a Starless Night, defeat Sorahane, the Azure Phantom" }] },
  rinshogan: { eye: "rinshogan", stage: 1, name: "Echoes of the Ring", lvl: 65, ryo: 45000,
    lead: "Four echoes of the Rin ring gate still hum. Gather them and its warden returns.",
    steps: [{ k: "stones", sites: ["echo1", "echo2", "echo3", "echo4"], txt: "Gather the four Ring Echoes" },
      { k: "boss", boss: "echowarden", site: "starless", ev: "starless", txt: "During a Starless Night, defeat the Echo Warden" }] },
  creation: { eye: "creation", stage: 1, name: "Heaven's Echo", lvl: 80, ryo: 80000,
    req: { attAny: 5 },
    lead: "A fallen seraph still carries a sliver of creation. It only descends under a second sun.",
    steps: [{ k: "kills", n: 30, ev: "solar", txt: "During a Solar Convergence, defeat 30 enemies" },
      { k: "boss", boss: "orrin", site: "seraph", ev: "solar", txt: "During a Solar Convergence, defeat Orrin at Seraph's Rest" }] }
};

/* ------------------------------------------------------------------ helpers ------------------------------------------------------------------ */
let D = {};
const num = (v, d) => (typeof v === "number" && isFinite(v) ? v : d);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const obj = v => v && typeof v === "object" && !Array.isArray(v);
export const S = { clock: 0, seen: null, cool: {}, g: null, pl: null, boss: null, squad: null, npc: null, beam: null, ui: null, lastT: 0, attached: false, err: 0, migKey: "", lastHurt: -1e9, lastAct: -1e9, lastHp: 0, nowFn: null };
function nowMs(){ try{ return S.nowFn ? S.nowFn() : Date.now(); }catch(e){ return Date.now(); } }
function game(){ return W.SL && W.SL.game || null; }
function profile(){ return W.SL && W.SL.profile || null; }
function ctx(){ try{ return W.__SL2cctx ? W.__SL2cctx() : null; }catch(e){ return null; } }
function bleachOn(){ try{ return !!(W.document && document.body && document.body.classList.contains("bwOn")); }catch(e){ return false; } }
function playing(){ try{ return !!(W.SL && W.SL.playing) && !W.SL.menuOpen && !W.SL.realmOpen && !bleachOn(); }catch(e){ return false; } }
function toast(text, kind){ try{ const c = ctx(); if(c && c.bus) c.bus.emit("toast", { text: String(text), kind: kind || "" }); else (W.__eylToasts ||= []).push(String(text)); }catch(e){} }
function save(){ try{ W.__SL2saveProfile && W.__SL2saveProfile(); }catch(e){} }
export function flagOn(){
  try{ if(W.__slEyeLin === false) return false; if(W.localStorage && W.localStorage.getItem("slEyeLin") === "0") return false; }catch(e){}
  return true;
}
const on = () => flagOn() && !bleachOn();
function DJ(){ return D.pt || {}; }
function rawEyes(p){ const e = p && p.powers && p.powers.eyes; return obj(e) ? e : {}; }
function stageOf(p, id){ try{ return D.yn ? num(D.yn(p, id), 0) : num(rawEyes(p)[id], 0); }catch(e){ return 0; } }
function ownedIds(p){ try{ return D.Xi ? D.Xi(p) || [] : Object.keys(rawEyes(p)).filter(k => rawEyes(p)[k] > 0); }catch(e){ return []; } }
function closure(id){ const P = DJ(), out = new Set(), go = x => { if(!x || out.has(x)) return; out.add(x); const d = P[x]; if(d && d.implies) for(const k of Object.keys(d.implies)) go(k); }; go(id); return out; }
function eyeXp(p, id){ const d = p && p.de && p.de[id]; return obj(d) ? num(d.xp, 0) : 0; }
function eyeBoss(p, id){ const d = p && p.de && p.de[id]; return obj(d) ? num(d.boss, 0) : 0; }
const nm = id => (DJ()[id] && DJ()[id].name) || id;

/* ------------------------------------------------------------------ native / acquired ------------------------------------------------------------------ */
export function nativeClans(id){
  const d = DJ()[id];
  const l = d && Array.isArray(d.clans) && d.clans.length ? d.clans : FALLBACK_NATIVE[id] || [];
  return [...new Set(l.map(c => (c === "any" ? "owner" : c)).concat(NATIVE_EXTRA[id] || []))];
}
export function nativeClanOf(id){ return nativeClans(id)[0] || null; }
export function isNative(id, p){
  p = p === undefined ? profile() : p;
  if(id === "customeye") return true;                 // the owner's own design
  if(!p || typeof p.clan !== "string" || p.clan === "toji") return false;
  return nativeClans(id).includes(p.clan);
}
export function eyl(p, write){
  if(!p) return blank();
  let o = p.eyl;
  if(!obj(o)){ o = blank(); if(write) p.eyl = o; return o; }
  if(o.v !== SAVE_V) o.v = SAVE_V;
  for(const k of ["acq", "q", "relic", "claim", "seen", "evt"]) if(!obj(o[k])) o[k] = {};
  for(const [id, r] of Object.entries(o.acq)){
    if(!EYE_IDS.includes(id) || !obj(r)){ delete o.acq[id]; continue; }
    r.ax = clamp(num(r.ax, 0), 0, ATT[ATT.length - 1]); if(typeof r.via !== "string") r.via = "legacy"; r.t = num(r.t, 0);
  }
  for(const [id, q] of Object.entries(o.q)){
    if(!PATHS[id] || !obj(q)){ delete o.q[id]; continue; }
    q.s = clamp(Math.floor(num(q.s, 0)), 0, PATHS[id].steps.length); q.n = Math.max(0, num(q.n, 0)); q.pity = Math.max(0, num(q.pity, 0));
    q.done = !!q.done; if(!Array.isArray(q.got)) q.got = [];
  }
  for(const k of Object.keys(o.relic)) if(!PATHS[k] || o.relic[k] !== 1) delete o.relic[k];
  if(typeof o.cur !== "string" || !PATHS[o.cur] || !o.q[o.cur] || o.q[o.cur].done) o.cur = "";
  return o;
}
function blank(){ return { v: SAVE_V, acq: {}, q: {}, relic: {}, claim: {}, seen: {}, evt: {}, cur: "", lc: "" }; }
/* which eye (raw key) makes this eye owned: itself, or an eye that includes it */
function sourceOf(p, id){
  const R = rawEyes(p);
  if(num(R[id], 0) > 0) return id;
  for(const k of Object.keys(R)) if(num(R[k], 0) > 0 && k !== id && closure(k).has(id)) return k;
  return null;
}
export function originOf(p, id){
  p = p === undefined ? profile() : p;
  if(!p || stageOf(p, id) < 1) return null;
  if(!flagOn()) return "native";
  if(isNative(id, p)) return "native";
  const src = sourceOf(p, id) || id;
  if(src !== id && isNative(src, p)) return "native";
  return "acquired";
}
/* migration: any owned eye that isn't native gets an acquired record (nothing is removed, nothing reset).
   Attunement is seeded from that eye's XP (max level 4: Kindred is always earned). Idempotent. Runs on load and on clan change. */
export function migrate(p){
  try{
    if(!p || !flagOn()) return p;
    const o = eyl(p, true), R = rawEyes(p);
    for(const id of Object.keys(R)){
      if(!(num(R[id], 0) > 0) || !EYE_IDS.includes(id) || isNative(id, p) || o.acq[id]) continue;
      o.acq[id] = { via: o.lc && o.lc !== p.clan ? "clan change" : "legacy", t: nowMs(), ax: clamp(eyeXp(p, id), 0, ATT[4]) };
    }
    o.lc = typeof p.clan === "string" ? p.clan : "";
  }catch(e){}
  return p;
}
export function attXp(p, id){
  if(!p) return 0;
  const o = eyl(p), r = o.acq[id];
  if(r) return r.ax;
  const src = sourceOf(p, id); const r2 = src && o.acq[src];
  if(r2) return r2.ax;
  const k = src || id;                                   // not migrated yet: what migration would seed
  return stageOf(p, k) > 0 && !isNative(k, p) ? clamp(eyeXp(p, k), 0, ATT[4]) : 0;
}
export function attLevel(p, id){
  p = p === undefined ? profile() : p;
  if(originOf(p, id) === "native") return 6;            // "Native bond": above every attunement level
  const x = attXp(p, id); let l = 0; for(let i = 0; i < ATT.length; i++) if(x >= ATT[i]) l = i; return l;
}
export function attInfo(p, id){
  const o = originOf(p, id);
  if(o !== "acquired") return { origin: o, level: o === "native" ? 6 : 0, name: o === "native" ? "Native bond" : "", pct: o === "native" ? 1 : 0, xp: 0, next: null };
  const xp = attXp(p, id), l = attLevel(p, id), nx = ATT[l + 1];
  return { origin: o, level: l, name: ATT_NAMES[l], xp: Math.floor(xp), next: nx == null ? null : nx, pct: nx == null ? 1 : (xp - ATT[l]) / (nx - ATT[l]) };
}
export function addAtt(p, id, x){
  if(!p || !(x > 0) || !on()) return 0;
  const o = eyl(p, true); let key = o.acq[id] ? id : sourceOf(p, id); const r = key && o.acq[key];
  if(!r) return 0;
  const before = attLevel(p, key);
  r.ax = clamp(r.ax + x, 0, ATT[ATT.length - 1]);
  const after = attLevel(p, key);
  if(after > before){ toast(`\u{1F441} ${nm(key)} attunement: ${ATT_NAMES[after]} (${after}/5)`, "good"); save(); }
  return x;
}

/* ------------------------------------------------------------------ penalties / compatibility ------------------------------------------------------------------ */
export const NATIVE_M = { strain: .92, chakra: 1, cd: 1, sus: 1, backlash: .9, recov: 1.05, ben: 1, steal: 1, upkeep: 0, compat: 5 };
export function originMods(p, id){
  if(!id) return null;
  if(!on() || originOf(p, id) !== "acquired") return NATIVE_M;
  const a = Math.min(5, attLevel(p, id)), t = a / 5;
  return { strain: 1.45 - .33 * t, chakra: 1.25 - .17 * t, cd: 1.12 - .08 * t, sus: 1.3 - .2 * t, backlash: 1.4 - .28 * t, recov: .75 + .17 * t,
    ben: .6 + .3 * t, steal: .7 + .2 * t, upkeep: UPKEEP.a0 - UPKEEP.per * a, compat: -18 + 3 * a, a };
}
export function upkeepOf(p, id){ const m = originMods(p, id); return m ? m.upkeep : 0; }
const BASE_COMPAT = [20, 50, 75, 95];
export function compatOf(p, c){
  if(!c) return null;
  const L = c.L || c.a || null, R = c.single ? null : (c.R || c.b || null);
  const ids = [L, R || L].filter(Boolean);
  const parts = [], base = c.single ? 40 : BASE_COMPAT[c.tier] || 50;
  parts.push([c.single ? "Single eye" : c.tierName, base]);
  let s = base;
  for(const [i, id] of ids.entries()){
    const m = originMods(p, id), side = i === 0 ? "Left" : "Right";
    s += m.compat; parts.push([`${side}: ${nm(id)} (${m === NATIVE_M ? "native" : "acquired, attunement " + m.a + "/5"})`, m.compat]);
    const d = DJ()[id], mx = (d && d.maxStage) || 1, st = Math.min(mx, stageOf(p, id));
    const ms = Math.round(st / mx * 3); s += ms; if(ms) parts.push([`${side} mastery`, ms]);
  }
  try{ const D2 = W.__SL2d2; if(D2 && !c.single){ const o = D2.ocu(p); const d = o && o.disc && o.disc[c.key]; if(d && d.d){ s += 3; parts.push(["Resonance discovered", 3]); } if(d && d.on){ s += 2; parts.push(["Combo ability unlocked", 2]); } } }catch(e){}
  s = clamp(Math.round(s), 0, 100);
  return { score: s, parts, ok: s >= COMPAT_GATE, label: s >= 85 ? "Exceptional" : s >= 70 ? "Strong" : s >= COMPAT_GATE ? "Workable" : s >= 35 ? "Strained" : "Rejecting" };
}
const LIM = { strain: [.3, 2.5], chakra: [.5, 1.6], cd: [.6, 1.6], susStart: [.4, 1.8], susStep: [.4, 1.8], susDrain: [.4, 1.8], susCd: [.5, 1.8], eyeDrain: [.3, 2],
  recov: [.4, 2.5], backlash: [.3, 2.5], passive: [0, 2], crit: [-.1, .15], iframes: [0, .2], jutsu: [.9, 1.2], regen: [.5, 1.3], sense: [0, 100], stab: [0, 15] };
const LMEMO = new Map();
/* layer(p, c): the dojutsu2 pair with this player's native/acquired penalties on top. Returns a copy; never mutates c. */
export function layer(p, c){
  try{
    if(!c || !p || !on()) return c;
    const L = c.L || c.a, R = c.single ? null : (c.R || c.b);
    const fa = originMods(p, L), fb = originMods(p, R || L);
    const comp = compatOf(p, c);
    const key = c.key + "|" + (c.L || "") + "|" + (c.R || "") + "|" + JSON.stringify([fa, fb]) + "|" + comp.score;
    if(LMEMO.has(key)) return { ...LMEMO.get(key), auto: c.auto };
    if(LMEMO.size > 400) LMEMO.clear();
    const avg = k => (fa[k] + fb[k]) / 2;
    const ems = [L, R].find(x => x && closure(x).has("eternal"));
    const fs = ems ? originMods(p, ems) : { sus: avg("sus"), ben: avg("ben") };
    const m = { ...c.mods }, ben = avg("ben");
    m.strain *= avg("strain"); m.chakra *= avg("chakra"); m.cd *= avg("cd");
    for(const k of ["susStart", "susStep", "susDrain", "susCd"]) m[k] *= fs.sus;
    m.backlash *= avg("backlash"); m.recov *= avg("recov");
    m.crit = m.crit > 0 ? m.crit * ben : m.crit; m.iframes *= ben; m.sense *= ben; m.stab *= fs.ben;
    m.jutsu = m.jutsu > 1 ? 1 + (m.jutsu - 1) * ben : m.jutsu; m.regen = m.regen > 1 ? 1 + (m.regen - 1) * ben : m.regen;
    for(const [k, [lo, hi]] of Object.entries(LIM)) m[k] = clamp(num(m[k], 1), lo, hi);
    m.steal = avg("steal");
    const out = { ...c, mods: m, compat: comp.score, compatInfo: comp, cok: comp.ok,
      origin: { L: L ? originOf(p, L) : null, R: R ? originOf(p, R) : (L ? originOf(p, L) : null) } };
    LMEMO.set(key, out);
    return out;
  }catch(e){ return c; }
}
/* Rx hook (game.js): may an acquired eye evolve to its next stage here? Only an eye you already own (acquired), with enough attunement.
   New eyes of a line (Mangekyo, Eternal, Tenseigan, Rinne Sharingan...) come from their acquisition paths, never from clan evolutions. */
export function lineOk(p, id){
  try{
    if(!p || !on() || !EYE_IDS.includes(id) || id === "customeye") return false;
    if(originOf(p, id) !== "acquired") return false;
    const d = DJ()[id], mx = (d && d.maxStage) || 1, st = stageOf(p, id), next = st + 1;
    if(next > mx || next > (ACQ_CAP[id] || 99)) return false;
    const need = (STAGE_ATT[id] || STAGE_ATT.def)[next];
    return need != null && attLevel(p, id) >= need;
  }catch(e){ return false; }
}
/* Susanoo (owner rule): Uchiha with the Eternal Mangekyo, or an ACQUIRED Eternal Mangekyo that is equipped. Mangekyo alone: never. */
export function emsEquipped(p){
  try{
    if(!ownedIds(p).includes("eternal")) return false;           // e.g. Toji: no eyes at all
    const s = D.slEyeOwn ? D.slEyeOwn(p) : { L: null, R: null };
    if(!s || (!s.L && !s.R)) return true;                        // nothing picked: every awakened eye is in play
    return [s.L, s.R].some(x => x && closure(x).has("eternal"));
  }catch(e){ return false; }
}
export function canSusanoo(p){
  p = p === undefined ? profile() : p;
  if(!p) return false;
  const ems = stageOf(p, "eternal") >= 1;
  if(!flagOn() || p.godmode) return ems;               // flag off or owner God Mode: exactly the m23 rule
  if(!ems) return false;
  if(p.clan === "uchiha") return true;
  return originOf(p, "eternal") === "acquired" && emsEquipped(p);
}
export function susanooWhy(p){
  p = p === undefined ? profile() : p;
  if(!p) return "No character";
  if(stageOf(p, "eternal") < 1) return "Requires the Undying Mirror Eye";
  if(canSusanoo(p)) return "";
  return "Spirit Colossus answers only Hiiro blood, or an acquired Undying Mirror Eye you have equipped";
}

/* ------------------------------------------------------------------ world events ------------------------------------------------------------------ */
export function eventIndexAt(t){ return Math.floor(num(t, nowMs()) / EVENT_WIN) % EVENTS.length; }
export function eventActive(id, t){ const i = EVENTS.findIndex(e => e.id === id); return i >= 0 && eventIndexAt(t) === i; }
export function eventInfo(id, t){
  t = num(t, nowMs()); const i = EVENTS.findIndex(e => e.id === id); if(i < 0) return null;
  const slot = Math.floor(t / EVENT_WIN), cur = slot % EVENTS.length;
  const active = cur === i, wait = active ? 0 : ((i - cur + EVENTS.length) % EVENTS.length);
  const startsAt = (slot + wait) * EVENT_WIN, endsAt = active ? (slot + 1) * EVENT_WIN : startsAt + EVENT_WIN;
  return { ...EVENTS[i], active, startsIn: Math.max(0, startsAt - t), endsIn: active ? endsAt - t : 0 };
}
function evOk(p, q, st){ if(!st.ev) return true; return eventActive(st.ev) || num(q.pity, 0) >= PITY_SEC; }

/* ------------------------------------------------------------------ paths ------------------------------------------------------------------ */
export function reqRows(p, id){
  const P = PATHS[id]; if(!P || !p) return [];
  const r = P.req || {}, rows = [[`Level ${P.lvl}`, num(p.level, 1) >= P.lvl]];
  rows.push([`Not native to your clan (${CLAN_NAMES[nativeClanOf(id)] || nativeClanOf(id)} eye)`, !isNative(id, p)]);
  if(r.own){ const [e, s, o] = r.own; rows.push([`${nm(e)}${s > 1 ? " stage " + s : ""}${o === "acquired" ? " (acquired)" : ""}`, stageOf(p, e) >= s && (!o || originOf(p, e) === o)]); }
  if(r.att){ const [e, l] = r.att; const nat = originOf(p, e) === "native"; rows.push([`${nm(e)} attunement ${ATT_NAMES[l]} (${l}/5)${nat ? " - native" : ""}`, nat || attLevel(p, e) >= l]); }
  if(r.bossWith){ const [e, n] = r.bossWith; rows.push([`${n} bosses with the ${nm(e)} (now ${eyeBoss(p, e)})`, eyeBoss(p, e) >= n]); }
  if(r.attAny || r.xpAny){
    const own = ownedIds(p).filter(x => x !== id);
    const okAny = own.some(x => (r.attAny && originOf(p, x) === "acquired" && attLevel(p, x) >= r.attAny) || (r.xpAny && originOf(p, x) === "native" && eyeXp(p, x) >= r.xpAny) || (r.attAny && !r.xpAny && originOf(p, x) === "native" && eyeXp(p, x) >= 2000));
    rows.push([`Another eye mastered (acquired at attunement ${r.attAny || 5}/5, or a native eye with 2000 eye XP)`, okAny]);
  }
  return rows;
}
export function pathState(p, id){
  const P = PATHS[id]; if(!P) return { state: "none" };
  if(!p) return { state: "none" };
  const o = eyl(p), q = o.q[id];
  if(stageOf(p, id) >= P.stage && !(q && !q.done && q.s >= P.steps.length)) return { state: q && q.done ? "done" : "owned" };
  if(q && q.done) return { state: "done" };
  if(isNative(id, p)) return { state: "native" };
  if(q){
    const st = P.steps[q.s];
    if(!st) return { state: "graft", relic: !!o.relic[id], ryo: P.ryo };
    return { state: "active", step: q.s, of: P.steps.length, txt: st.txt, n: q.n, need: stepNeed(st), ev: st.ev ? eventInfo(st.ev) : null, pity: st.ev ? Math.min(1, num(q.pity, 0) / PITY_SEC) : null };
  }
  const rows = reqRows(p, id);
  return { state: rows.every(r => r[1]) ? (o.cur ? "busy" : "open") : "locked", rows };
}
function stepNeed(st){ return st.k === "kills" || st.k === "bosses" || st.k === "casts" ? st.n : st.k === "squad" ? st.waves : st.k === "stones" ? st.sites.length : 1; }
export function accept(p, id){
  if(!on()) return { ok: false, msg: "Eye Lineage is turned off." };
  const ps = pathState(p, id);
  if(ps.state === "busy") return { ok: false, msg: "Finish or abandon your current lead first." };
  if(ps.state !== "open") return { ok: false, msg: ps.state === "locked" ? "Still needed: " + ps.rows.filter(r => !r[1]).map(r => r[0]).join(", ") : "Not available." };
  const o = eyl(p, true);
  o.q[id] = { s: 0, n: 0, pity: 0, done: false, got: [], t0: nowMs(), b0: 0 };
  o.cur = id; startStep(p, id);
  save(); toast(`\u{1F441} New lead: ${PATHS[id].name}`, "good");
  return { ok: true };
}
export function abandon(p, id){
  const o = eyl(p, true), q = o.q[id];
  if(!q || q.done) return { ok: false, msg: "No such lead." };
  if(o.relic[id]) return { ok: false, msg: "You already hold the relic. Graft it at the Lantern Clinic." };
  delete o.q[id]; if(o.cur === id) o.cur = ""; clearEncounter(); save();
  return { ok: true };
}
function startStep(p, id){
  const P = PATHS[id], o = eyl(p, true), q = o.q[id], st = P.steps[q.s];
  q.n = 0; q.got = []; clearEncounter();
  if(st && st.k === "bosses") q.b0 = num(p.bossKills, 0);
}
function advance(p, id, msg){
  const P = PATHS[id], o = eyl(p, true), q = o.q[id];
  q.s++; q.n = 0; q.got = []; q.pity = q.pity || 0;
  const nx = P.steps[q.s];
  if(nx) startStep(p, id);
  else if(!o.relic[id] && stageOf(p, P.eye) < P.stage) o.relic[id] = 1;   // the last step always yields the relic (once)
  toast(msg || (nx ? `\u{1F441} ${P.name}: ${nx.txt}` : `\u{1F441} ${P.name}: bring the relic to the Lantern Clinic`), "good");
  save();
}
/* graft at the Lantern Clinic: consumes the relic and ryo, grants the eye once (anti-dupe: relic, claim key and ownership checks). */
export function graft(p, id){
  if(!on()) return { ok: false, msg: "Eye Lineage is turned off." };
  const P = PATHS[id], o = eyl(p, true), q = o.q[id];
  if(!P || !q || q.done || q.s < P.steps.length) return { ok: false, msg: "Not ready to graft." };
  if(!o.relic[id]) return { ok: false, msg: "You need the relic first." };
  if(o.claim["graft_" + id]){ q.done = true; delete o.relic[id]; return { ok: false, msg: "Already grafted." }; }
  if(num(p.ryo, 0) < P.ryo) return { ok: false, msg: `Grafting costs ${P.ryo} ryo.` };
  if(stageOf(p, id) >= P.stage){ q.done = true; delete o.relic[id]; o.cur = ""; save(); return { ok: false, msg: "You already have this eye. The relic crumbles." }; }
  const rows = reqRows(p, id).filter(r => !/^Level|^Not native/.test(r[0]));
  if(rows.some(r => !r[1])) return { ok: false, msg: "Still needed: " + rows.filter(r => !r[1]).map(r => r[0]).join(", ") };
  p.ryo = num(p.ryo, 0) - P.ryo;
  delete o.relic[id]; o.claim["graft_" + id] = 1; q.done = true; o.cur = "";
  const eyes = p.powers && obj(p.powers.eyes) ? p.powers.eyes : ((p.powers ||= {}).eyes = {});
  eyes[id] = Math.max(num(eyes[id], 0), P.stage);
  o.acq[id] = { via: P.name, t: nowMs(), ax: 0 };
  try{ for(const t of (DJ()[id] && DJ()[id].grants) || []) D.Dh && D.Dh(p, t); }catch(e){}
  try{ const c = ctx(); c && c.bus && (c.bus.emit("eyeEvolve", { eye: id, stage: P.stage, name: nm(id) + " grafted" }), c.bus.emit("ryo"), c.bus.emit("stats")); }catch(e){}
  try{ D.Kt && D.Kt(p, 1000 + P.lvl * 60, "mission"); }catch(e){}
  toast(`\u{1F441} ${nm(id)} grafted (acquired). Equip it in a Left or Right slot and attune it in battle.`, "good");
  refreshStats(); save();
  return { ok: true };
}
/* attunement evolutions done at the clinic (Rinshogan stage 2 for non-Rin) */
export function attEvo(p, id){
  if(!on()) return { ok: false };
  const t = ATT_EVO[id]; if(!t || originOf(p, id) !== "acquired") return { ok: false, msg: "Not available." };
  const st = stageOf(p, id), next = st + 1, need = t[next];
  if(need == null || next > (ACQ_CAP[id] || 99)) return { ok: false, msg: "This eye cannot grow further outside its clan." };
  if(attLevel(p, id) < need) return { ok: false, msg: `Needs attunement ${ATT_NAMES[need]} (${need}/5).` };
  const o = eyl(p, true); if(o.claim[`att_${id}_${next}`]) return { ok: false, msg: "Already done." };
  o.claim[`att_${id}_${next}`] = 1; p.powers.eyes[id] = next; refreshStats(); save();
  toast(`\u{1F441} ${nm(id)} reaches stage ${next} through attunement`, "good");
  return { ok: true };
}
export function hintFor(id, p){
  p = p === undefined ? profile() : p;
  if(id === "customeye") return { native: "Owner-made", how: "Designed by the owner in God Mode. It has no acquisition path." };
  const P = PATHS[id], nc = nativeClans(id).map(c => CLAN_NAMES[c] || c).join(" or ");
  const out = { native: nc, how: "", req: [], steps: [] };
  if(!P) return out;
  out.how = `Acquired path: "${P.name}" (level ${P.lvl}). Ask the Lantern Surgeon beside the Leaf hospital. ${P.lead}`;
  out.req = reqRows(p, id);
  const q = p ? eyl(p).q[id] : null, o = p ? eyl(p) : null;
  out.steps = P.steps.map((s, i) => {
    let t = s.txt;
    const sites = s.k === "stones" ? s.sites : s.site ? [s.site] : [];
    const hid = sites.some(x => SITES[x] && SITES[x].hidden && !(o && o.seen[x]));
    if(hid && !(q && q.s >= i)) t = `${s.k === "boss" ? "Defeat a guardian" : "Find a hidden place"} somewhere in ${SITES[sites[0]].region}`;
    if(s.ev) t += ` (world event: ${EVENTS.find(e => e.id === s.ev).name})`;
    return { txt: t, done: !!(q && (q.done || q.s > i)), cur: !!(q && !q.done && q.s === i) };
  });
  out.steps.push({ txt: `Ocular Grafting at the Lantern Clinic (${P.ryo} ryo)`, done: !!(q && q.done), cur: !!(q && !q.done && q.s >= P.steps.length) });
  return out;
}

/* ------------------------------------------------------------------ the tick ------------------------------------------------------------------ */
function refreshStats(){ try{ const g = game(), pl = g && g.player; pl && typeof pl.refreshStats === "function" && !pl.dead && pl.refreshStats(false); }catch(e){} }
function eyeTech(id){ const j = (D.Ae || {})[id]; return !!(j && (j.type === "Dojutsu" || (j.extra && j.extra.eye))); }
function activeIds(p){
  try{
    const s = D.slEyeOwn ? D.slEyeOwn(p) : { L: null, R: null };
    if(s && (s.L || s.R)) return [...new Set([s.L, s.R].filter(Boolean))];
    const own = ownedIds(p); return own.filter(i => !own.some(x => x !== i && closure(x).has(i)));
  }catch(e){ return []; }
}
const isBossE = e => !!(e && (e.isBoss || e.ckBoss || e.rinBoss || e.celGuardian || e.eqBoss || e.eylBoss));
function inCombat(){ return S.clock - Math.max(S.lastHurt, S.lastAct) < 8; }
/* the Lantern Surgeon stands in front of the Leaf hospital, 4 m out from the door and 5 m to the side (real building record),
   never in the doorway or against a wall */
export function clinicAt(){
  try{ const b = D.bld && D.bld("leaf", "hospital");
    if(b && Array.isArray(b.out) && isFinite(b.out[0]) && isFinite(b.out[1])){ const y = num(b.yaw, 0); return [b.out[0] + Math.sin(y) * 2.5 + Math.cos(y) * 5, b.out[1] + Math.cos(y) * 2.5 - Math.sin(y) * 5]; } }catch(e){}
  return SITES.clinic.at;
}
export function siteAt(id){ return id === "clinic" ? clinicAt() : SITES[id] ? SITES[id].at : null; }
/* places wai.js (and anything else reading window.__SLquietZones) must leave alone: every encounter site, plus the clinic */
export const QUIET_R = 90;
export function quietZones(){ return Object.keys(SITES).filter(k => k !== "clinic").map(k => ({ x: SITES[k].at[0], z: SITES[k].at[1], r: QUIET_R, id: "eyelin:" + k })); }
export function publishQuiet(){
  try{ if(!flagOn()) return; W.__SLquietZones = (Array.isArray(W.__SLquietZones) ? W.__SLquietZones : []).filter(z => !String(z && z.id || "").startsWith("eyelin:")).concat(quietZones()); }catch(e){}
}
function distTo(pl, site){ const a = siteAt(site); if(!a || !pl || !pl.pos) return 1e9; return Math.hypot(pl.pos.x - a[0], pl.pos.z - a[1]); }
export function onKill(p, e){
  if(!p || !e || e.isDummy || e.tourney) return;
  const boss = isBossE(e), act = activeIds(p), eyesOn = p.eyesOn === true;
  if(eyesOn) for(const id of act){
    if(originOf(p, id) === "acquired") addAtt(p, id, boss ? XP.boss : XP.kill);
    else if(originOf(p, id) === "native"){ try{ const d = D.Os ? D.Os(p, id) : null; if(d) d.xp = Math.min(99999, num(d.xp, 0) + XP.nativeKillEyeXp * (boss ? 5 : 1)); }catch(err){} }
  }
  const o = eyl(p), id = o.cur; if(!id) return;
  const P = PATHS[id], q = o.q[id], st = P && q && P.steps[q.s]; if(!st) return;
  if(st.k === "kills" && evOk(p, q, st)){ q.n++; if(q.n >= st.n) advance(p, id); else if(q.n % 5 === 0) toast(`\u{1F441} ${P.name}: ${q.n}/${st.n}`); }
}
export function step(dt){
  const g = game(), p = profile();
  if(!g || !p || !playing() || !on() || !g.player){ hideUi(); return; }
  const pl = g.player;
  dt = clamp(num(dt, .016), 0, .1);
  S.clock += dt;
  const mk = (p.clan || "") + "|" + Object.keys(rawEyes(p)).join(",");
  if(mk !== S.migKey){ S.migKey = mk; migrate(p); }
  if(S.g !== g){ S.g = g; S.seen = new WeakSet(); S.cool = { ...(pl.cool || {}) }; S.lastHp = num(pl.hp, 0); clearEncounter(); S.npc = null; }
  if(pl.dead){ if(S.boss) failBoss("down"); return; }
  if(num(pl.hp, 0) < S.lastHp - .01) S.lastHurt = S.clock; S.lastHp = num(pl.hp, 0);
  // kills (enemies flip dead before they are removed)
  try{ for(const e of g.enemies || []) if(e && e.dead && !S.seen.has(e)){ S.seen.add(e); onKill(p, e); } }catch(e){}
  const act = activeIds(p), eyesOn = p.eyesOn === true, o = eyl(p, true);
  // eye technique casts
  try{ const cool = pl.cool || {}; for(const id of Object.keys(cool)){ const v = num(cool[id], 0), was = num(S.cool[id], 0);
    if(v > was + .5){ S.lastAct = S.clock; if(eyeTech(id) && eyesOn){ for(const a of act) if(originOf(p, a) === "acquired") addAtt(p, a, XP.cast);
      const cq = o.cur && o.q[o.cur], cs = cq && PATHS[o.cur].steps[cq.s]; if(cs && cs.k === "casts"){ cq.n++; if(cq.n >= cs.n) advance(p, o.cur); } } }
    S.cool[id] = v; } }catch(e){}
  // attunement in combat, upkeep for acquired eyes
  if(eyesOn){
    let up = 0;
    for(const a of act) if(originOf(p, a) === "acquired"){ if(inCombat()) addAtt(p, a, XP.combatSec * dt); up += upkeepOf(p, a); }
    if(up > 0 && !p.godmode){ let mul = 1; try{ const c = W.__SL2d2 && W.__SL2d2.pairFor(p); mul = c ? num(c.mods.eyeDrain, 1) : 1; }catch(e){} pl.chakra = Math.max(0, num(pl.chakra, 0) - up * Math.min(1.6, mul) * dt); }
  }
  // quest step
  questTick(p, g, pl, dt);
  npcTick(g, pl);
  uiTick(p, g, pl);
}
function questTick(p, g, pl, dt){
  const o = eyl(p, true), id = o.cur; if(!id){ setBeam(g, null); return; }
  const P = PATHS[id], q = o.q[id], st = P.steps[q.s];
  if(!st){ setBeam(g, "clinic"); return; }
  if(st.ev && !eventActive(st.ev)) q.pity = Math.min(PITY_SEC * 2, num(q.pity, 0) + dt);
  const ok = evOk(p, q, st);
  if(st.k === "go"){ setBeam(g, st.site); if(distTo(pl, st.site) < 14){ o.seen[st.site] = 1; advance(p, id, `\u{1F441} Found: ${SITES[st.site].name}`); } return; }
  if(st.k === "stones"){
    const nx = st.sites.find(x => !q.got.includes(x)); setBeam(g, nx);
    if(nx && distTo(pl, nx) < 10){ q.got.push(nx); o.seen[nx] = 1; q.n = q.got.length; toast(`\u{1F441} ${SITES[nx].name} (${q.got.length}/${st.sites.length})`, "good"); if(q.got.length >= st.sites.length) advance(p, id); else save(); }
    return;
  }
  if(st.k === "bosses"){ setBeam(g, null); q.n = Math.max(0, num(p.bossKills, 0) - num(q.b0, 0)); if(q.n >= st.n) advance(p, id); return; }
  if(st.k === "kills" || st.k === "casts"){ setBeam(g, null); return; }
  if(st.k === "squad"){
    setBeam(g, st.site);
    if(S.squad){ squadTick(p, g, pl, id, q, st); return; }
    if(ok && distTo(pl, st.site) < 40) spawnSquad(p, g, st);
    return;
  }
  if(st.k === "boss"){
    setBeam(g, st.site);
    if(S.boss){ bossTick(p, g, pl, id, q, st, dt); return; }
    if(ok && distTo(pl, st.site) < 30){ o.seen[st.site] = 1; spawnBoss(p, g, st); }
  }
}
/* ---------- encounters ---------- */
function groundY(x, z){ try{ const c = ctx(); return c && c.groundAt ? num(c.groundAt(x, z), 0) : 0; }catch(e){ return 0; } }
function vec(x, z){ const c = ctx(), T3 = c && c.T3; return T3 && T3.Vector3 ? new T3.Vector3(x, groundY(x, z), z) : { x, y: groundY(x, z), z }; }
function makeEnemy(g, p, x, z, lv, kind){
  const c = ctx(); if(!c || !c.Enemy) return null;
  const e = new c.Enemy(g, { kind: kind || "rogue", home: vec(x, z), level: lv, outline: g.quality === "high" });
  try{ if(e.pos && e.pos.set) e.pos.set(x, groundY(x, z), z); }catch(err){}
  return e;
}
function reskin(g, f, ap, tagName, color){
  const c = ctx(); if(!c || !c.buildCharacter || !f.model) return;
  try{
    g.scene && g.scene.remove(f.model.root);
    f.model = c.buildCharacter(ap, { outline: g.quality === "high", npc: true });
    f.tag && f.tag.parent && f.tag.parent.remove(f.tag);
    f.hpBar && f.hpBar.bg && (f.hpBar.bg.parent && f.hpBar.bg.parent.remove(f.hpBar.bg), f.model.root.add(f.hpBar.bg));
    if(c.textSprite){ f.tag = c.textSprite(tagName, { color, size: 30 }); f.tag.position.y = 2.4; f.model.root.add(f.tag); }
    g.scene && g.scene.add(f.model.root);
  }catch(err){}
}
function spawnSquad(p, g, st){
  const s = { at: siteAt(st.site) }, lv = Math.max(1, num(p.level, 1) + 1), list = [];
  for(let i = 0; i < st.size; i++){
    const a = i / st.size * Math.PI * 2, e = makeEnemy(g, p, s.at[0] + Math.cos(a) * 7, s.at[1] + Math.sin(a) * 7, lv);
    if(!e) continue; e.eylSquad = 1; e.aggro = true; e.name = "Rogue Shinobi"; (g.enemies ||= []).push(e); list.push(e);
  }
  if(!list.length){ toast("The encounter could not load. Try again in a moment.", "warn"); return; }
  S.squad = { list, site: st.site };
  toast(st.waves > 1 ? `\u{1F441} A rift tears open! (${(eyl(p).q[eyl(p).cur].n || 0) + 1}/${st.waves})` : "\u{1F441} Rogue shinobi ambush you!", "warn");
}
function squadTick(p, g, pl, id, q, st){
  const sq = S.squad;
  if(distTo(pl, sq.site) > 120){ clearEncounter(); return; }
  if(sq.list.every(e => e.dead || !(g.enemies || []).includes(e))){
    S.squad = null; q.n++;
    if(q.n >= st.waves) advance(p, id); else { toast(`\u{1F441} ${q.n}/${st.waves} closed`, "good"); save(); }
  }
}
function spawnBoss(p, g, st){
  const def = BOSSES[st.boss], s = { at: siteAt(st.site) }; if(!def) return;
  const lv = Math.max(def.lv, num(p.level, 1) + 2);
  const f = makeEnemy(g, p, s.at[0], s.at[1], lv); if(!f){ toast("The guardian could not load. Try again in a moment.", "warn"); return; }
  reskin(g, f, def.ap, def.name, def.color);
  f.name = def.name; f.isBoss = true; f.eylBoss = st.boss; f.aggro = true;
  f.maxHp = f.hp = Math.round(num(f.maxHp, 100) * def.hp); f.dmg = num(f.dmg, 10) * def.dmg;
  (g.enemies ||= []).push(f);
  S.boss = { f, id: st.boss, site: st.site, ph: 1 };
  try{ const c = ctx(); c && c.bus && c.bus.emit("bossIntro", { name: def.name, title: def.title }); }catch(e){}
  try{ g.shake && g.shake(.5); }catch(e){}
}
function bossTick(p, g, pl, id, q, st, dt){
  const b = S.boss, f = b.f, def = BOSSES[b.id];
  if(distTo(pl, b.site) > 120){ failBoss("left"); return; }
  if(b.ph === 1 && f.hp < f.maxHp * .5 && !f.dead){ b.ph = 2; f.dmg *= 1.25; f.speed = num(f.speed, 4) * 1.15; toast(def.p2, "warn"); }
  if(f.dead || f.hp <= 0){
    S.boss = null;
    toast(def.end); advance(p, id, `\u{1F441} Relic recovered. Bring it to the Lantern Surgeon for Ocular Grafting.`);
  }
}
function failBoss(why){
  const b = S.boss; if(!b) return;
  removeEnemy(b.f); S.boss = null;
  toast(why === "down" ? "The guardian withdraws. Come back when you are ready." : "You left the fight. The guardian withdraws.", "warn");
}
function removeEnemy(e){ try{ const g = game(); if(!g || !e) return; g.enemies = (g.enemies || []).filter(x => x !== e); e.model && e.model.root && g.scene && g.scene.remove(e.model.root); }catch(err){} }
function clearEncounter(){ if(S.boss){ removeEnemy(S.boss.f); S.boss = null; } if(S.squad){ for(const e of S.squad.list) if(!e.dead) removeEnemy(e); S.squad = null; } }
/* ---------- markers, the Lantern Surgeon, UI ---------- */
function setBeam(g, site){
  try{
    const c = ctx(), T3 = c && c.T3; if(!T3 || !g.scene) return;
    if(S.beam && S.beam.site === site) { S.beam.mesh.material.opacity = .45 + .15 * Math.sin(S.clock * 3); return; }
    if(S.beam){ g.scene.remove(S.beam.mesh); S.beam = null; }
    if(!site || !SITES[site]) return;
    const s = { at: siteAt(site) }, mesh = new T3.Mesh(new T3.CylinderGeometry(4, 6, 300, 10, 1, true), new T3.MeshBasicMaterial({ color: 0xb46bff, transparent: true, opacity: .5, depthWrite: false, side: T3.DoubleSide, fog: false }));
    mesh.position.set(s.at[0], groundY(s.at[0], s.at[1]) + 150, s.at[1]); mesh.frustumCulled = false; g.scene.add(mesh);
    S.beam = { site, mesh };
  }catch(e){}
}
export const SURGEON = { name: "Dr. Ise Amagase", title: "The Lantern Surgeon", ap: { body: "female", hairstyle: "long", hair: "#2a2a34", eyes: "#9ad0ff", outfit: "#e8e4dc", headband: "none", skin: "#e8c7a6", build: "slim" } };
function npcTick(g, pl){
  try{
    const s = { at: clinicAt() }, d = Math.hypot(pl.pos.x - s.at[0], pl.pos.z - s.at[1]);
    if(!S.npc && d < 160){
      const c = ctx(); if(!c || !c.buildCharacter || !g.scene) return;
      const m = c.buildCharacter(SURGEON.ap, { outline: g.quality === "high", npc: true });
      m.root.position.set(s.at[0], groundY(s.at[0], s.at[1]), s.at[1]);
      if(c.textSprite){ const t = c.textSprite(`${SURGEON.name} \u00b7 ${SURGEON.title}`, { color: "#9ad0ff", size: 26 }); t.position.y = 2.3; m.root.add(t); }
      g.scene.add(m.root); S.npc = { m, g };
    } else if(S.npc && d > 220){ g.scene.remove(S.npc.m.root); S.npc = null; }
    if(S.npc && S.npc.m && S.npc.m.root){ S.npc.m.root.rotation.y = Math.atan2(pl.pos.x - s.at[0], pl.pos.z - s.at[1]); }
    talkBtn(d < 4.5);
  }catch(e){}
}
const CSS = `#eylTalk{position:fixed;left:50%;bottom:calc(150px + var(--safe-b,0px));transform:translateX(-50%);z-index:45;background:#16161a;color:#f2f0ea;border:1px solid #9ad0ff;border-radius:10px;padding:.55rem 1rem;font:700 13px/1.2 system-ui,sans-serif;cursor:pointer}
#eylPan{position:fixed;inset:0;z-index:60;background:rgba(6,6,8,.72);display:flex;align-items:center;justify-content:center}
#eylPan .in{background:#141418;color:#ece8e0;border:1px solid #3a3a44;border-radius:14px;max-width:640px;width:calc(100% - 24px);max-height:86vh;overflow:auto;padding:1rem 1.1rem;font:13px/1.45 system-ui,sans-serif}
#eylPan h3{margin:.1rem 0 .3rem;font-size:16px}#eylPan .lead{border-top:1px solid #2a2a32;padding:.6rem 0}#eylPan .lead b{color:#fff}#eylPan .st{font-size:11px;color:#c9c3b8}
#eylPan .ok{color:#59d18a}#eylPan .no{color:#d65a5a}#eylPan button{background:#22222a;color:#f2f0ea;border:1px solid #4a4a56;border-radius:8px;padding:.35rem .7rem;margin:.25rem .3rem 0 0;cursor:pointer}
#eylPan button.p{border-color:#c4000c;background:#2a1012}#eylHud{position:fixed;right:calc(12px + var(--safe-r,0px));top:calc(120px + var(--safe-t,0px));z-index:39;max-width:240px;background:rgba(14,14,18,.78);color:#ece8e0;border-left:3px solid #b46bff;padding:.35rem .55rem;font:600 11px/1.35 system-ui,sans-serif;pointer-events:none;border-radius:6px}`;
function ensureCss(){ try{ if(!W.document || document.getElementById("eylCss")) return; const s = document.createElement("style"); s.id = "eylCss"; s.textContent = CSS; document.head.append(s); }catch(e){} }
function el(tag, attrs, ...kids){ const e = document.createElement(tag); for(const [k, v] of Object.entries(attrs || {})){ if(k === "onclick") e.addEventListener("click", v); else if(k === "class") e.className = v; else e.setAttribute(k, v); } for(const k of kids.flat()) if(k != null) e.append(typeof k === "string" ? document.createTextNode(k) : k); return e; }
function talkBtn(show){
  try{
    if(!W.document) return; ensureCss();
    let b = document.getElementById("eylTalk");
    if(show && !b && !document.getElementById("eylPan")){ b = el("button", { id: "eylTalk", type: "button", onclick: () => openClinic() }, `Talk: ${SURGEON.name}`); (document.getElementById("ui") || document.body).append(b); }
    else if(!show && b) b.remove();
  }catch(e){}
}
export function openClinic(){
  try{
    const p = profile(); if(!p || !W.document) return null; ensureCss();
    const old = document.getElementById("eylPan"); old && old.remove();
    const t = document.getElementById("eylTalk"); t && t.remove();
    const close = () => { const x = document.getElementById("eylPan"); x && x.remove(); };
    const inner = el("div", { class: "in" });
    const paint = () => {
      while(inner.firstChild) inner.removeChild(inner.firstChild);
      inner.append(el("h3", {}, `\u{1F3EE} ${SURGEON.name}, ${SURGEON.title}`),
        el("div", { class: "st" }, "\u201cClans are born with their eyes. Everyone else has to earn one. I graft what you bring me, and I never graft the same eye twice.\u201d"));
      for(const id of Object.keys(PATHS)){
        const P = PATHS[id], ps = pathState(p, id), row = el("div", { class: "lead", "data-lead": id });
        row.append(el("b", {}, `${nm(id)} \u00b7 ${P.name}`), " ", el("span", { class: "st" }, `level ${P.lvl} \u00b7 graft ${P.ryo} ryo`));
        if(ps.state === "native") row.append(el("div", { class: "st" }, "Native to your clan: it awakens through your clan, not here."));
        else if(ps.state === "owned" || ps.state === "done") row.append(el("div", { class: "st ok" }, "You carry this eye."));
        else if(ps.state === "active") row.append(el("div", { class: "st" }, `Step ${ps.step + 1}/${ps.of + 1}: ${ps.txt}${ps.need > 1 ? ` (${ps.n}/${ps.need})` : ""}${ps.ev ? ` \u00b7 ${ps.ev.name} ${ps.ev.active ? "is live now" : "in " + Math.ceil(ps.ev.startsIn / 60000) + " min"}${ps.pity >= 1 ? " \u00b7 you can call it now" : ` \u00b7 or call it yourself after ${Math.ceil((1 - ps.pity) * PITY_SEC / 60)} more min here`}` : ""}`),
          el("button", { type: "button", "data-abandon": id, onclick: () => { abandon(p, id); paint(); } }, "Abandon"));
        else if(ps.state === "graft") row.append(el("div", { class: "st" }, ps.relic ? "Relic in hand. Ready to graft." : "Relic missing."),
          el("button", { type: "button", class: "p", "data-graft": id, onclick: () => { const r = graft(p, id); if(!r.ok) toast(r.msg, "warn"); paint(); } }, `Graft (${P.ryo} ryo)`));
        else {
          row.append(el("div", { class: "st" }, P.lead));
          if(ps.rows) row.append(el("div", { class: "st" }, ...ps.rows.map(r => el("div", { class: r[1] ? "ok" : "no" }, (r[1] ? "\u2714 " : "\u2716 ") + r[0]))));
          if(ps.state === "open") row.append(el("button", { type: "button", class: "p", "data-accept": id, onclick: () => { const r = accept(p, id); if(!r.ok) toast(r.msg, "warn"); paint(); } }, "Take this lead"));
          if(ps.state === "busy") row.append(el("div", { class: "st" }, "Finish your current lead first."));
        }
        if(ATT_EVO[id] && originOf(p, id) === "acquired"){ const nx = stageOf(p, id) + 1, need = ATT_EVO[id][nx];
          if(need != null) row.append(el("button", { type: "button", "data-attevo": id, onclick: () => { const r = attEvo(p, id); if(!r.ok) toast(r.msg, "warn"); paint(); } }, `Attune to stage ${nx} (needs ${ATT_NAMES[need]})`)); }
        inner.append(row);
      }
      inner.append(el("button", { type: "button", onclick: close }, "Close"));
    };
    paint();
    const pan = el("div", { id: "eylPan", role: "dialog", "aria-modal": "true" }, inner);
    pan.addEventListener("click", ev => { if(ev.target === pan) close(); });
    (document.getElementById("ui") || document.body).append(pan);
    return pan;
  }catch(e){ return null; }
}
function uiTick(p, g, pl){
  try{
    if(!W.document) return; ensureCss();
    const o = eyl(p), id = o.cur; let h = document.getElementById("eylHud");
    if(!id){ h && h.remove(); return; }
    const ps = pathState(p, id); let txt = "";
    if(ps.state === "active") txt = `${ps.txt}${ps.need > 1 ? ` (${ps.n}/${ps.need})` : ""}${ps.ev ? (ps.ev.active ? ` \u00b7 ${ps.ev.name} live` : ps.pity >= 1 ? " \u00b7 call it at the site" : ` \u00b7 ${ps.ev.name} in ${Math.ceil(ps.ev.startsIn / 60000)} min`) : ""}`;
    else if(ps.state === "graft") txt = "Bring the relic to the Lantern Surgeon (beside the Leaf hospital)";
    else { h && h.remove(); return; }
    if(!h){ h = el("div", { id: "eylHud", "data-eylhud": "1" }); (document.getElementById("ui") || document.body).append(h); }
    const v = `\u{1F441} ${PATHS[id].name}: ${txt}`; if(h.textContent !== v) h.textContent = v;
  }catch(e){}
}
function hideUi(){ try{ if(!W.document) return; for(const i of ["eylHud", "eylTalk"]){ const x = document.getElementById(i); x && x.remove(); } }catch(e){} }

/* ------------------------------------------------------------------ boot ------------------------------------------------------------------ */
/* chain the game's death hook (phase6 assigns it more than once: re-wrap whenever it was replaced; S.seen stops double counting) */
/*hg153{ up153 hook guard: copy the other modules' "__" marks onto a new wrapper, skip when our own wrapper is already in the chain, depth cap 32 */function hg153on(k){try{var v=W.localStorage&&W.localStorage.getItem(k);return v!=="0"&&v!=="off";}catch(e){return true;}}function hg153has(f,t){for(var i=0;f&&i<64;i++,f=f._sl153in)if(f._sl153===t||f["__"+t])return true;return false;}function hg153cap(f,dk,t){if(f&&(f[dk]|0)>=32){if(!hg153cap[t]){hg153cap[t]=1;try{console.warn("up153: "+t+" hook chain at the depth cap, not wrapping again");}catch(e){}}return true;}return false;}function hg153mark(w,f,dk,t){if(f)for(var k of Object.keys(f))if(k.startsWith("__"))w[k]=f[k];w[dk]=(f?(f[dk]|0):0)+1;w._sl153=t;w._sl153in=f||null;return w;}function hg153dd(a){if(!Array.isArray(a))return a;var s=new Set();return a.filter(function(x){if(!x)return false;var k=x.id!=null?"i"+x.id:"n"+x.name+"@"+x.at;if(s.has(k))return false;s.add(k);return true;});}/*}hg153*/
function hookKill(){
  try{
    const f = W.__SL2kill; if(f && f.__eyl) return; const HG = hg153on("slWrapGuard"); if (HG && (hg153has(f, "eyl") || hg153cap(f, "__slDepth", "kill"))) return;
    const w = function(e){
      try{ if(typeof f === "function") return f.apply(this, arguments); }
      finally{ try{ if(e && S.seen && !S.seen.has(e)){ S.seen.add(e); const p = profile(); p && on() && playing() && onKill(p, e); } }catch(x){} }
    };
    if (HG) hg153mark(w, f, "__slDepth", "eyl"); w.__eyl = 1; W.__SL2kill = w;
  }catch(e){}
}
function tick(t){
  try{ hookKill(); const dt = Math.min(.05, (t - S.lastT) / 1000 || .016); S.lastT = t; step(dt); }catch(e){ if(!S.err){ S.err = 1; console.warn("eyelin tick", e); } }
  if(S.attached && W.requestAnimationFrame) requestAnimationFrame(tick);
}
function attach(){
  const g = game();
  if(g && g.scene && W.SL && W.SL.playing && !S.attached){ S.attached = true; publishQuiet(); S.lastT = W.performance ? performance.now() : Date.now(); if(W.requestAnimationFrame) requestAnimationFrame(tick); return; }
  setTimeout(attach, 1000);
}
export const api = { VER, SAVE_V, EYE_IDS, FALLBACK_NATIVE, NATIVE_EXTRA, CLAN_NAMES, ATT, ATT_NAMES, STAGE_ATT, ACQ_CAP, ATT_EVO, COMPAT_GATE, XP, UPKEEP, PITY_SEC, EVENT_WIN,
  EVENTS, SITES, BOSSES, PATHS, SURGEON, NATIVE_M, flagOn, nativeClans, nativeClanOf, isNative, originOf, migrate, eyl, attXp, attLevel, attInfo, addAtt, originMods, upkeepOf,
  compatOf, layer, lineOk, emsEquipped, canSusanoo, susanooWhy, eventIndexAt, eventActive, eventInfo, reqRows, pathState, accept, abandon, graft, attEvo, hintFor,
  onKill, step, openClinic, clinicAt, siteAt, quietZones, publishQuiet, QUIET_R, S };
export function boot(deps){
  try{
    D = deps || {};
    W.SLDojutsu = api;
    publishQuiet();
    try{ W.SL && (W.SL.eyeLineage = api); }catch(e){}
    if(W.document && W.setTimeout) setTimeout(attach, 600);
  }catch(e){}
  return api;
}
