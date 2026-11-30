// jfx.js (up92) - the jutsu VFX kit. Ricky: "they all look plain ... no real vfx".
// One small three.js effect engine for every technique: GPU-friendly additive / alpha sprite batches (procedural
// atlas: glow, flame flipbook, smoke, streak, star, rings, cracks, scorch, splash, seal), camera-facing ribbon trails
// and lightning arcs (one draw call), fresnel + noise shader cores and beams, a low-poly "solid" batch for rock / bone /
// ice spikes and debris, fake light glows (no real lights, so no shader recompiles), shockwaves, ground decals and a small
// camera shake that goes through game.shake (so the up78 Camera Shake setting applies) and halves for reduced motion.
// Every jutsu id maps to one of the archetypes below (by its shape, element, name and description), with element palettes,
// so future techniques are upgraded by default. Charge VFX at the hands follows the a2.5 cast pose and releases on the
// game's own .38 s fire time; travel VFX dresses the game's projectiles; impact VFX plays where they end.
// VISUAL ONLY: never changes damage, hitboxes, timings, cooldowns, costs, saves or network data. Soul Society untouched.
// Off switch: window.__slJfx = false or localStorage.slJfx = "0" (old visuals, including the older in-game dressing).
// Hooks (game.js): pT() publishes {game, THREE classes, JUTSU, bus} as __slJxA; the cast release calls rel(caster,id,0/1)
// around the jutsu function; Pn() asks proj() before the old dressing; the frame calls tick(). mpx.js: remote casts call
// remote(). Runtime wraps (no edits): game.fx.addMesh (to follow / soften the plain meshes a jutsu adds) and juice.hit.
const W = globalThis;
export const VER = "up92";
export const STATS = { boots: 0, casts: 0, charges: 0, rels: 0, projs: 0, impacts: 0, areas: 0, remotes: 0, captured: 0, dimmed: 0, hits: 0,
  steals: { spr: 0, sprN: 0, rib: 0, core: 0, dark: 0, beam: 0, sol: 0, fx: 0 }, peak: { spr: 0, sprN: 0, rib: 0, core: 0, dark: 0, beam: 0, sol: 0, fx: 0 },
  frames: 0, ms: 0, maxMs: 0, far: 0, cleared: 0, tier: 2, on: false };
// per tier (0 low, 1 medium, 2 high): active caps. Buffers are allocated once at the high size; Low = minimal.
export const CAP = { spr: [300, 850, 1700], sprN: [90, 240, 480], rib: [8, 20, 36], core: [8, 16, 24], dark: [3, 6, 8], beam: [2, 4, 6],
  sol: [24, 64, 120], fx: [28, 60, 96], k: [.35, .7, 1], dim: [.8, .55, .45] };
const MAX = { spr: 1700, sprN: 480, rib: 36, ribK: 24, core: 24, dark: 8, beam: 6, sol: 120, fx: 96 };
const TAU = Math.PI * 2, rnd = Math.random, cl = (v, a, b) => v < a ? a : v > b ? b : v;
const now = () => (W.performance && W.performance.now ? W.performance.now() : Date.now());

/* ------------------------------------------------------------------ palettes */
const H = c => [(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255];
// core (white-hot), mid (body), edge (outer), dark (smoke / decal), fx = particle family
export const PAL = {
  fire:      { core: 0xfff4c0, mid: 0xff8a2a, edge: 0xd8261a, dark: 0x2a1a14, fx: "flame", style: 0 },
  blackfire: { core: 0xe0b0ff, mid: 0x6a1a8a, edge: 0x2a0a3a, dark: 0x0a050c, fx: "flame", style: 0, darkCore: 1 },
  water:     { core: 0xe8fbff, mid: 0x4fb6ff, edge: 0x1a5fd0, dark: 0x0a2a4a, fx: "drop", style: 1 },
  ice:       { core: 0xffffff, mid: 0xaee8ff, edge: 0x5aa8e8, dark: 0x2a4a6a, fx: "frost", style: 1 },
  wind:      { core: 0xffffff, mid: 0xbff7e0, edge: 0x5fd6a8, dark: 0x2a4a3a, fx: "gust", style: 3 },
  earth:     { core: 0xffe0b0, mid: 0xb08050, edge: 0x6a4a2a, dark: 0x3a2a1a, fx: "rock", style: 7 },
  sand:      { core: 0xfff0c8, mid: 0xe0c080, edge: 0xb08a50, dark: 0x5a4628, fx: "rock", style: 7 },
  wood:      { core: 0xe8ffc0, mid: 0x7ac850, edge: 0x3a7a2a, dark: 0x2a3a18, fx: "leaf", style: 7 },
  lightning: { core: 0xffffff, mid: 0x9fd8ff, edge: 0x4a7aff, dark: 0x101830, fx: "spark", style: 2 },
  yin:       { core: 0xd8c0ff, mid: 0x7a4ad0, edge: 0x2a1050, dark: 0x0a0612, fx: "ink", style: 5, darkCore: 1 },
  void:      { core: 0xf0e0ff, mid: 0x9b6cff, edge: 0x3a1a8a, dark: 0x06030e, fx: "mote", style: 5, darkCore: 1 },
  light:     { core: 0xffffff, mid: 0xffe890, edge: 0xffb840, dark: 0x4a3a10, fx: "star", style: 6 },
  blood:     { core: 0xffd0d0, mid: 0xe0283c, edge: 0x7a0a14, dark: 0x1a0406, fx: "drop", style: 0 },
  beast:     { core: 0xfff0c0, mid: 0xff6a20, edge: 0xb0200a, dark: 0x2a0a06, fx: "flame", style: 0 },
  bone:      { core: 0xffffff, mid: 0xf0ead8, edge: 0xc8bca0, dark: 0x3a3428, fx: "shard", style: 6 },
  steel:     { core: 0xffffff, mid: 0xd8e4f0, edge: 0x8aa0c0, dark: 0x2a3040, fx: "shard", style: 6 },
  poison:    { core: 0xf0ffd0, mid: 0x9ad040, edge: 0x6a2a8a, dark: 0x1a2a0a, fx: "ink", style: 1 },
  chakra:    { core: 0xffffff, mid: 0x5ab8ff, edge: 0x2a6ad0, dark: 0x0a1a3a, fx: "mote", style: 4 },
  melee:     { core: 0xffffff, mid: 0xfff0d0, edge: 0xffc060, dark: 0x2a2a2a, fx: "shard", style: 6 },
};
for(const k in PAL){ const p = PAL[k]; p.name = k; p.C = H(p.core); p.M = H(p.mid); p.E = H(p.edge); p.D = H(p.dark); }
export const ELS = Object.keys(PAL);

/* ------------------------------------------------------------------ classifier: every id -> { arch, el } */
export const ARCH = ["orb", "fireball", "bullet", "blade", "bolt", "sphere", "handblade", "dragon", "breath", "beam", "wave", "vortex", "dome",
  "nova", "quake", "spikes", "wall", "bind", "rift", "blink", "domain", "holy", "rain", "strike", "blaze", "heal", "ward", "aura", "clone",
  "summon", "eye", "seal"];
// what each archetype looks like (README / report)
export const LOOK = {
  orb: "shader chakra core with a fresnel rim, ribbon trail and motes; flash + shock ring + burst on impact",
  fireball: "roiling flame core (noise shader), flame-flipbook trail, embers and smoke; fiery blast, scorch decal, camera kick",
  bullet: "small stretched core with a thin trail and droplets; splash ring and spray on impact",
  blade: "spinning crescent (ground-aligned sprite pair) with wind streaks; slash rings and gust on impact",
  bolt: "jagged lightning spear: bright core, regenerated arc ribbons, sparks; zap flash, arc burst, scorch",
  sphere: "rasengan-style swirl sphere grown in the hand, orbit ribbons; huge spiral blast, ground ring",
  handblade: "crackling element charge on the striking hand, arc ribbons, dash streak; flash and arc burst on each hit",
  dragon: "serpentine thick ribbon body with a glowing head core and spray, snaking along the flight; big element blast",
  breath: "expanding cone of flame / spray sprites from the mouth with a hot glow; ground scorch along the stream",
  beam: "shader beam cylinder with scrolling noise, helix ribbons, muzzle and end flares, arcs for lightning",
  wave: "a forward-rolling arc of spray sprites and foam rings, droplets, wet ground decal",
  vortex: "spiral column of ribbons, debris and element particles with a ground ring, collapsing into a blast",
  dome: "spinning hemisphere of chakra with ring sweeps around the caster, then an outward shock",
  nova: "flash, layered shock rings (air + ground), element burst and decal, sized to the game's own blast",
  quake: "ground cracks and scorch, rock chunks and dust ring, rising rock spikes at the edge",
  spikes: "low-poly rock / bone / ice / wood spikes erupting from the ground with debris and dust",
  wall: "a row of slabs rising in front of the caster with dust and a ground crack",
  bind: "shadow / chain decal spreading on the ground, tendril ribbons to every bound foe, binding rings",
  rift: "dark void core with a purple rim, inward motes, distortion rings, collapse flash",
  blink: "space-time tear flash at both ends with dark core and motes",
  domain: "giant rune circle on the ground, dome flash and drifting motes for the domain's life",
  holy: "a pillar of light from the sky, halo ring, sparkles and rays",
  rain: "meteors / bolts / lances falling (core + trail) onto each target, element impacts",
  strike: "body flare and streak afterimages on the striking arm, white impact stars and rings",
  blaze: "element flames latching on and burning on the target",
  heal: "rising green-gold motes, soft ground circle and glow",
  ward: "fresnel shield bubble around the caster for its duration, ripples",
  aura: "element flare and rising flames / glows around the body",
  clone: "smoke-puff burst with chakra motes",
  summon: "rune seal circle on the ground, big smoke puff and flash",
  eye: "eye glint flare at the head with a thin ring",
  seal: "rune circle, rising glyph glows and chain ribbons",
};
// hand-picked for the signature / handcrafted techniques (everything else is classified from data)
const OVR = { fireball: "fireball", windblade: "blade", substitution: "clone", phoenix: "fireball", rotation: "dome", spiral: "sphere",
  shadowbind: "bind", grove: "spikes", bonedance: "spikes", amaterasu: "blaze", push: "nova", pull: "rift", beastbomb: "sphere",
  rin_perception: "nova", rin_voidstep: "blink", rin_soulbind: "bind", rin_dominion: "rift", rin_reflect: "ward", rin_rift: "blink",
  rin_destruction: "sphere", rin_mirror: "orb", rin_judgment: "holy", vex_breaker: "rift", vex_dominion: "domain", vex_punish: "beam",
  vex_rupture: "rift", vex_erasure: "domain", vex_infinite: "domain", vex_collapse: "rift", vex_ascension: "aura", vex_end: "domain",
  cel_judgment: "holy", cel_chains: "bind", cel_godspeed: "aura", cel_authority: "ward", cel_rupture: "blink", cel_devourer: "ward",
  cel_dominion: "rift", cel_heavenly: "domain", gj_infinity: "ward", gj_blue: "rift", gj_red: "beam", gj_purple: "beam", tj_strike: "strike",
  tj_instinct: "aura", tj_arsenal: "strike", tj_zero: "aura", tj_exec: "strike", tj_pursuit: "strike", tj_annihil: "strike", tj_minstinct: "aura",
  jw_extract: "summon", jw_exchange: "blink", jw_authority: "bind", jw_army: "summon", an_venuz: "summon", an_eyes: "eye", an_regen: "aura",
  an_authority: "domain", rm_predator: "bind", rm_sage: "eye", rm_waterblade: "blade", rm_blackflame: "nova", shadowclone: "clone",
  multiclone: "clone", chakrablast: "orb", palmstrike: "strike", gk_ki: "orb" };
const OVR_EL = { amaterasu: "blackfire", rm_blackflame: "blackfire", rotation: "chakra", push: "void", pull: "void", grove: "wood",
  bonedance: "bone", gj_blue: "void", gj_red: "blood", gj_purple: "void", cel_godspeed: "light", tj_strike: "melee", tj_exec: "blood" };
const NAT = { "fire release": "fire", "water release": "water", "wind release": "wind", "earth release": "earth", "lightning release": "lightning",
  "yin release": "yin", yin: "yin", "yang": "light", "wood release": "wood", "ice release": "ice", "lava release": "fire", "storm release": "lightning",
  "dust release": "light", "magnet release": "earth", "boil release": "water", "scorch release": "fire", "crystal release": "ice", "sand": "sand",
  beast: "beast", bone: "bone", blood: "blood", taijutsu: "melee", basic: "chakra", chakra: "chakra", ninjutsu: "chakra" };
const ELKW = [[/black (fire|flame)|amaterasu|inferno of night/, "blackfire"], [/\b(ice|frost|snow|glacier|blizzard|crystal|freez|hail)/, "ice"],
  [/\b(lava|magma|volcan)/, "fire"], [/\b(sand|dune|desert)/, "sand"], [/\b(wood|root|tree|bramble|vine|petal|blossom|thorn)/, "wood"],
  [/\b(poison|venom|acid|toxic|insect|bug|hive|swarm)/, "poison"], [/flame|fire|blaze|ember|burn|inferno|phoenix|scorch|ash\b|cinder|heat/, "fire"],
  [/water|tide|wave|aqua|rain of|torrent|whirlpool|bubble|mist|steam|geyser|shark/, "water"], [/lightning|thunder|storm|volt|spark|chidori|raikiri|static|electric|kirin|raiju/, "lightning"],
  [/wind|gale|typhoon|\bair\b|cyclone|tempest|tornado|hurricane|vacuum|hawk|feather/, "wind"],
  [/stone|earth|rock|iron|quake|tectonic|mountain|magnet|boulder|golem|terra|komainu/, "earth"], [/shadow|dark|night|crow|ink|abyss|eclipse|nightmare|genjutsu|illusion/, "yin"],
  [/space|dimension|void|gravity|rift|absorption|erasure|collapse|infinite|warp|portal|singular|black hole|repulsion/, "void"],
  [/light|celestial|holy|yang|creation|ascension|dust|judg|divine|heaven|radiant|solar|sun\b|halo|sage/, "light"],
  [/blood|crimson|scarlet/, "blood"], [/beast|tail|fox|bijuu|cloak/, "beast"], [/bone|skeletal|rib/, "bone"],
  [/steel|blade|sword|spear|katana|weapon|arsenal|metal/, "steel"], [/fist|palm|kick|punch|taijutsu|body|gate|lotus|strike|slam/, "melee"]];
const FLAV = { fire: "fire", water: "water", wind: "wind", earth: "earth", lightning: "lightning", yin: "yin", void: "void", light: "light", blood: "blood",
  beast: "beast", bone: "bone", steel: "steel", chakra: "chakra", melee: "melee" };
export function hueEl(c){ // colour fallback, same bands as the old in-game dressing
  if(typeof c !== "number") return "chakra";
  const r = c >> 16 & 255, g = c >> 8 & 255, b = c & 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if(d < 28) return mx < 70 ? "yin" : "chakra";
  let h = mx === r ? (g - b) / d : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if(h < 0) h += 360;
  const sat = d / mx; if(h < 50 && sat < .66 && mx < 215) return "earth";
  return h < 50 || h >= 335 ? "fire" : h < 80 ? "lightning" : h < 178 ? "wind" : h < 252 ? "water" : "void";
}
function colNum(c){ if(typeof c === "number") return c; if(typeof c === "string" && /^#?[0-9a-f]{6}$/i.test(c)) return parseInt(c.replace("#", ""), 16); return null; }
const CACHE = new Map();
export function classify(id, def, flavor){
  id = String(id || ""); def = def || {};
  const ck = id + "|" + (def.shape || "") + "|" + (flavor || "") + "|" + (def.name || "");
  const hit = CACHE.get(ck); if(hit) return hit;
  const sh = String(def.shape || "").toLowerCase();
  const tx = (id.replace(/_/g, " ") + " " + (def.name || "") + " " + (def.oldName || "") + " " + (def.nature || "") + " " + (def.type || "") + " " + (def.desc || "")).toLowerCase();
  const nm = (id.replace(/_/g, " ") + " " + (def.name || "") + " " + (def.oldName || "")).toLowerCase();
  const nat = String(def.nature || "").toLowerCase();
  // element
  let el = OVR_EL[id] || null;
  if(!el){ for(const [re, e] of ELKW.slice(0, 6)) if(re.test(nm)){ el = e; break; } }
  if(!el && flavor && FLAV[flavor]) el = FLAV[flavor];
  if(!el && def.element && PAL[def.element]) el = def.element;
  const nn = nat.split(/[·\-]/)[0].trim(), ne = NAT[nat] || NAT[nn], weak = ne === "chakra" || ne === "melee";
  if(!el && ne && !weak) el = ne;
  if(!el){ for(const [re, e] of ELKW) if(re.test(nm)){ el = e; break; } }
  if(!el && ne) el = ne;
  if(!el){ for(const [re, e] of ELKW) if(re.test(tx)){ el = e; break; } }
  if(!el) el = hueEl(colNum(def.color));
  if(el === "chakra" && def.phys) el = "melee";
  // archetype
  let a = OVR[id] || null;
  const has = re => re.test(nm), hasT = re => re.test(tx);
  const earthy = el === "earth" || el === "wood" || el === "sand" || el === "ice" || el === "bone" || el === "steel";
  const SH = { bolt: 1, proj: 1, projectile: 1, beam: 1, nova: 1, aoe: 1, dash: 1, rain: 1, bind: 1, heal: 1, ward: 1, clone: 1, vortex: 1 };
  const projA = () => {
    if(has(/sphere|spiral|rasen|\bball\b|planet/) && (el === "chakra" || el === "wind" || el === "void")) return "orb";
    if(has(/dragon|serpent|snake|hydra|wyrm|leviathan|naga|shark/)) return "dragon";
    if(has(/blade|slash|crescent|cutter|sickle|scythe|\bcut\b|razor/) || el === "wind") return "blade";
    if(el === "fire" || el === "blackfire" || (el === "beast" && has(/flame|fire|burn|bomb/))) return "fireball";
    if(el === "lightning") return "bolt";
    if(el === "water" || el === "ice" || el === "blood" || el === "poison" || has(/bullet|needle|senbon|shot|dart|shard|arrow|spear|lance/)) return "bullet";
    return "orb"; };
  const novaA = () => {
    if(has(/spike|spear|pillar|forest|grove|thorn|crystal|bone|stake|spire|bramble|needle/) && earthy) return "spikes";
    if(earthy && has(/wall|dome|rampart|fortress/)) return "wall";
    if(el === "earth" || (el === "sand" && !has(/wave|surge|tsunami|flood/))) return "quake";
    if(el === "water" || el === "sand" || has(/wave|tide|tsunami|flood|surge|deluge/)) return "wave";
    if(el === "void") return "rift";
    if(el === "light" && has(/pillar|judg|heaven|divine|ray|light/)) return "holy";
    if(has(/domain|realm|field|world/)) return "domain";
    if(has(/rotation|spin|revolv|dome/)) return "dome";
    return "nova"; };
  if(!a && SH[sh]){
    if(sh === "bolt" || sh === "proj" || sh === "projectile") a = projA();
    else if(sh === "beam") a = el === "fire" || el === "water" || el === "ice" || el === "wind" || el === "poison" || el === "blackfire" || has(/breath|stream|flamethrower|torrent|spray|exhale|roar|jet|geyser/) ? "breath" : "beam";
    else if(sh === "nova" || sh === "aoe") a = novaA();
    else if(sh === "dash") a = has(/sphere|spiral|rasen|orb|\bball\b|planet|bomb/) ? "sphere" : (el === "lightning" || el === "wind" || el === "fire" || el === "ice" || el === "water" || has(/chidori|raikiri|thousand birds|blade|spear|lance|edge|fang|claw/)) ? "handblade" : el === "void" ? "blink" : "strike";
    else if(sh === "rain") a = "rain";
    else if(sh === "bind") a = earthy && el !== "steel" && el !== "bone" || (earthy && has(/spike|spear|root|thorn|pillar|forest|grove|bramble|crystal|lance|stake/)) ? "spikes" : el === "void" ? "rift" : has(/seal/) ? "seal" : "bind";
    else if(sh === "heal") a = "heal";
    else if(sh === "ward") a = earthy && has(/wall|dome|barrier|rampart|fortress|shield|armou?r|shell/) ? "wall" : "ward";
    else if(sh === "clone") a = "clone";
    else if(sh === "vortex") a = "vortex";
  }
  if(!a){
    if(/^summon_|^summon\b/.test(id) || /^summon:/.test(String(def.name || "").toLowerCase()) || has(/summoning art|summon:/)) a = "summon";
    else if(/^(eye|evo)_/.test(id) || /dojutsu|sharingan|byakugan|rinnegan|mangekyo|jougan|tenseigan|ketsuryugan/.test(tx) && !/technique/.test(tx)) a = "eye";
    else if(/^(cloak|power|sagetier|sus_stage|kurogami)_|^combo_|^sus_s2guard|^bxfuse_brace|^sage_(move|sense|counter|art)/.test(id)) a = /guard|brace|shield|barrier/.test(tx) ? "ward" : "aura";
    else if(/^mark_/.test(id) || (has(/\bseal(ing)?\b|fuin|\bmark\b|chains of|curse mark/) && !/sealed tailed/.test(tx))) a = has(/chain/) ? "bind" : "seal";
    else if(has(/clone|substitution|replacement|decoy/)) a = "clone";
    else if(has(/\bheal|mend|regenerat|recovery|medical|restor|slime/)) a = "heal";
    else if(has(/\bward\b|barrier|shield|aegis|guard|reflect|armou?r|mirror/)) a = earthy && has(/wall|dome|barrier|rampart|fortress|shield|armou?r/) ? "wall" : "ward";
    else if(has(/vortex|tornado|cyclone|whirl|typhoon|maelstrom|twister|hurricane/)) a = "vortex";
    else if(has(/\brain\b|meteor|barrage|storm of|volley|downpour|hail|starfall|arrow rain/)) a = "rain";
    else if(has(/\bbind|chain|shackle|restrain|paraly|imitation|grasp|\bhold\b|snare|entangle|prison|coffin/)) a = earthy ? "spikes" : el === "void" ? "rift" : "bind";
    else if(has(/domain|realm|field|world of|infinite/) && !has(/blast|shot|ball/)) a = "domain";
    else if(has(/teleport|blink|vanish|step|flash step|swap|exchange|warp/)) a = "blink";
    else if(def.phys || has(/fist|palm|kick|punch|slam|lariat|lotus|gate|strike|smash|combo|blow|cleave|sweep|impact|overhead|arm\b|weapon/)) a = "strike";
    else if(has(/mode|awaken|form\b|cloak|aura|instinct|presence|godspeed|ascension|transformation|unleash|boost|enhance|stage|avatar/)) a = "aura";
    else if(has(/pillar|judg|heaven/) && el === "light") a = "holy";
    else if(has(/wave|tsunami|repulsion|push|shockwave|blast wave|surge|roar/)) a = el === "water" ? "wave" : "nova";
    else if(has(/beam|ray|laser|cannon|purple|punish|line/)) a = "beam";
    else if(has(/spike|spear dance|forest|pillar|grove/) && earthy) a = "spikes";
    else if(has(/dragon|serpent|snake|hydra|wyrm|leviathan|naga/)) a = "dragon";
    else if(has(/sphere|spiral|rasen|\bball\b|bomb|planet/)) a = "sphere";
    else if(has(/devastation|explosion|burst|blast|quake|bomb/)) a = el === "earth" ? "quake" : "nova";
    else a = projA();
  }
  const r = { arch: a, el, ult: !!def.ult, col: colNum(def.color) };
  if(CACHE.size > 2000) CACHE.clear();
  CACHE.set(ck, r); return r;
}

/* ------------------------------------------------------------------ procedural atlas (no assets, no canvas: works in Node too) */
// 4 x 4 cells of 64 px. R = heat (white-hot profile), A = alpha.
export const CELL = { glow: 0, hot: 1, flame: 2, smoke: 6, smoke2: 7, streak: 8, star: 9, ring: 10, shock: 11, crack: 12, scorch: 13, burst: 14, seal: 15 };
function hash2(x, y, s){ let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function vnoise(x, y, s){ const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
function fbm(x, y, s){ return vnoise(x, y, s) * .55 + vnoise(x * 2.1, y * 2.1, s + 7) * .28 + vnoise(x * 4.3, y * 4.3, s + 13) * .17; }
const sm = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function atlasData(N = 256){
  const C = N / 4, out = new Uint8Array(N * N * 4);
  const put = (cell, fn) => { const cx = cell % 4, cy = Math.floor(cell / 4);
    for(let j = 0; j < C; j++) for(let i = 0; i < C; i++){
      const u = (i + .5) / C * 2 - 1, v = (j + .5) / C * 2 - 1; let [h, a] = fn(u, v, i, j);
      const e = Math.min(i, j, C - 1 - i, C - 1 - j); if(e < 2) a = 0;                     // keep a clear border: no bleeding
      const o = ((cy * C + j) * N + cx * C + i) * 4, hv = Math.round(cl(h, 0, 1) * 255);
      out[o] = hv; out[o + 1] = hv; out[o + 2] = hv; out[o + 3] = Math.round(cl(a, 0, 1) * 255); } };
  put(CELL.glow, (u, v) => { const r2 = u * u + v * v; const a = Math.exp(-r2 * 4.2) * (1 - sm(.85, 1, Math.sqrt(r2))); return [Math.exp(-r2 * 10), a]; });
  put(CELL.hot, (u, v) => { const r = Math.hypot(u, v); const core = 1 - sm(.12, .3, r), halo = Math.exp(-r * r * 6) * .7; return [core, Math.min(1, core + halo) * (1 - sm(.9, 1, r))]; });
  for(let f = 0; f < 4; f++) put(CELL.flame + f, (u, v) => { // teardrop flame, tip up (v < 0 is the top of the cell)
    const y = (v + 1) / 2, n = fbm(u * 2.6 + f * 1.7, y * 3.2 - f * .9, 11 + f), n2 = fbm(u * 5 + f, y * 6 - f * 2, 23 + f);
    const w = (.08 + .62 * Math.sin(Math.PI * Math.pow(y, 1.35) * .92)) * (.8 + .4 * n);
    const xo = u + (n - .5) * .55 * (1 - y), d = Math.abs(xo) / Math.max(.04, w);
    const body = (1 - sm(.35, 1, d)) * sm(.02, .3, y) * (1 - sm(.8, 1, y)) * (1 - sm(.7, 1, Math.hypot(u, v)));
    const heat = cl((1 - d * 1.2) * (.25 + y * .9) * (.6 + n * .5), 0, 1); return [heat, cl(body * (.45 + n2 * .8), 0, 1)]; });
  for(let f = 0; f < 2; f++) put(CELL.smoke + f, (u, v) => { const r = Math.hypot(u, v), n = fbm(u * 2.2 + f * 5, v * 2.2, 31 + f);
    return [.75 + n * .25, (1 - sm(.35, 1, r + (n - .5) * .55)) * (.45 + n * .55)]; });
  put(CELL.streak, (u, v) => { const t = 1 - Math.abs(v); return [Math.exp(-u * u * 40) * t, Math.exp(-u * u * 18) * Math.pow(t, .7)]; });
  put(CELL.star, (u, v) => { const r = Math.hypot(u, v), a = Math.exp(-u * u * 260) * (1 - Math.abs(v)) + Math.exp(-v * v * 260) * (1 - Math.abs(u)) + Math.exp(-r * r * 18);
    return [Math.min(1, Math.exp(-r * r * 30) + a * .5), Math.min(1, a) * (1 - sm(.9, 1, r))]; });
  put(CELL.ring, (u, v) => { const r = Math.hypot(u, v), d = Math.abs(r - .84); return [Math.exp(-d * d * 1800), Math.exp(-d * d * 700)]; });
  put(CELL.shock, (u, v) => { const r = Math.hypot(u, v); const a = sm(.45, .86, r) * (1 - sm(.88, .99, r)); return [sm(.7, .9, r) * (1 - sm(.9, .98, r)), a]; });
  put(CELL.crack, (u, v, i, j) => { const r = Math.hypot(u, v), an = Math.atan2(v, u); let a = 0;
    for(let k = 0; k < 9; k++){ const b = k / 9 * TAU + hash2(k, 3, 5) * .5, wig = Math.sin(r * 9 + k * 2.3) * .09 + (fbm(r * 4, k, 9) - .5) * .2;
      let d = an - b - wig; d = Math.atan2(Math.sin(d), Math.cos(d)); const wdt = .045 * (1 - r) + .008; a = Math.max(a, (1 - sm(wdt * .5, wdt, Math.abs(d) * r)) * (r < .95 * (.6 + hash2(k, 7, 1) * .4) ? 1 : 0)); }
    const ring = Math.exp(-Math.pow(r - .35, 2) * 300) * .5 * (fbm(an * 3, 1, 4) > .5 ? 1 : 0); return [.3, Math.min(1, a + ring) * (1 - sm(.85, .98, r))]; });
  put(CELL.scorch, (u, v) => { const r = Math.hypot(u, v), n = fbm(u * 3, v * 3, 41); return [.2, (1 - sm(.3, .95, r + (n - .5) * .45)) * (.6 + n * .4)]; });
  put(CELL.burst, (u, v) => { const r = Math.hypot(u, v), an = Math.atan2(v, u), sp = Math.pow(Math.abs(Math.cos(an * 6 + fbm(an, 2, 3) * 2)), 8), n = fbm(u * 4, v * 4, 51);
    const a = (sm(.1, .5, r) * (1 - sm(.55 + sp * .4, .62 + sp * .4, r))) * (.5 + n * .5) + (1 - sm(.05, .3, r)) * .4; return [sm(.3, .8, r) * .8, a]; });
  put(CELL.seal, (u, v) => { const r = Math.hypot(u, v), an = Math.atan2(v, u); let a = 0;
    a = Math.max(a, Math.exp(-Math.pow(r - .9, 2) * 2500), Math.exp(-Math.pow(r - .78, 2) * 2500), Math.exp(-Math.pow(r - .45, 2) * 2500));
    if(r > .79 && r < .89){ const g = (an / TAU * 24 + 24) % 1; a = Math.max(a, g < .35 && Math.abs(Math.sin(an * 48)) > .3 ? .85 : 0); }   // glyph band
    for(let k = 0; k < 6; k++){ const b = k / 6 * TAU, px = Math.cos(b) * .76, py = Math.sin(b) * .76, qx = Math.cos(b + TAU / 3) * .76, qy = Math.sin(b + TAU / 3) * .76; // hexagram
      const dx = qx - px, dy = qy - py, t = cl(((u - px) * dx + (v - py) * dy) / (dx * dx + dy * dy), 0, 1), d = Math.hypot(u - px - dx * t, v - py - dy * t); a = Math.max(a, Math.exp(-d * d * 3000)); }
    a = Math.max(a, (1 - sm(.06, .12, r)) * .9); return [a, a * (1 - sm(.93, .99, r))]; });
  return out;
}

/* ------------------------------------------------------------------ shaders (compiled once at boot, then only uniforms change) */
const SPR_VS = `attribute vec2 aQ; attribute vec4 aP; attribute vec4 aCol; attribute vec4 aV;
varying vec2 vUv; varying vec4 vCol; varying float vHot;
void main(){
  float mode = floor(aP.w + .001); vHot = fract(aP.w + .001) * 2.0; vCol = aCol;
  float cell = aV.w; vUv = (vec2(mod(cell, 4.0), floor(cell / 4.0 + .001)) + vec2(aQ.x * .5 + .5, .5 - aQ.y * .5)) * .25;
  vec4 mv;
  if(mode < 1.5){
    float cs = cos(aP.z), sn = sin(aP.z); vec2 q = vec2(aQ.x * cs - aQ.y * sn, aQ.x * sn + aQ.y * cs);
    if(mode < .5){ mv = viewMatrix * vec4(position, 1.0); mv.xy += q * aP.xy; }
    else { mv = viewMatrix * vec4(position + vec3(q.x * aP.x, 0.0, -q.y * aP.y), 1.0); }
  } else if(mode < 2.5){
    mv = viewMatrix * vec4(position, 1.0); vec2 d = (viewMatrix * vec4(aV.xyz, 0.0)).xy; float l = length(d);
    d = l > 1e-4 ? d / l : vec2(0.0, 1.0); vec2 n = vec2(-d.y, d.x); mv.xy += n * aQ.x * aP.x + d * aQ.y * aP.y * (1.0 + l * aP.z);
  } else {
    vec3 rt = normalize(vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]));
    mv = viewMatrix * vec4(position + rt * aQ.x * aP.x + vec3(0.0, aQ.y * aP.y, 0.0), 1.0);
  }
  gl_Position = projectionMatrix * mv;
}`;
const SPR_FS = `uniform sampler2D uMap; varying vec2 vUv; varying vec4 vCol; varying float vHot;
void main(){ vec4 t = texture2D(uMap, vUv); float a = t.a * vCol.a; if(a < .004) discard;
  vec3 c = mix(vCol.rgb * (.55 + .45 * t.r), vec3(1.0), clamp(t.r * vHot, 0.0, 1.0)); gl_FragColor = vec4(c, a); }`;
const RIB_VS = `attribute vec3 aNext; attribute float aSide; attribute float aW; attribute vec4 aCol;
varying float vS; varying vec4 vCol;
void main(){ vec4 a = viewMatrix * vec4(position, 1.0); vec4 b = viewMatrix * vec4(aNext, 1.0); vec2 d = b.xy - a.xy; float l = length(d);
  d = l > 1e-5 ? d / l : vec2(1.0, 0.0); a.xy += vec2(-d.y, d.x) * aSide * aW; gl_Position = projectionMatrix * a; vS = aSide; vCol = aCol; }`;
const RIB_FS = `varying float vS; varying vec4 vCol;
void main(){ float e = 1.0 - abs(vS); float a = e * e * vCol.a; if(a < .004) discard; gl_FragColor = vec4(mix(vCol.rgb, vec3(1.0), pow(e, 5.0) * .85), a); }`;
const NOISE = `float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fb(vec3 p){ return n3(p) * .55 + n3(p * 2.03 + 7.1) * .3 + n3(p * 4.1 + 3.3) * .15; }`;
const CORE_VS = `uniform float uT; uniform float uDisp; varying vec3 vN; varying vec3 vV; varying vec3 vP; varying vec2 vUv;
${NOISE}
void main(){ vec3 p = position; float n = fb(p * 2.2 + vec3(0.0, -uT * 2.5, uT)); p += normal * (n - .5) * uDisp;
  vP = position; vUv = uv; vec4 mv = modelViewMatrix * vec4(p, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
const CORE_FS = `uniform vec3 uC1; uniform vec3 uC2; uniform float uT; uniform float uA; uniform float uStyle; uniform float uBeam; uniform float uLen; uniform float uDark;
varying vec3 vN; varying vec3 vV; varying vec3 vP; varying vec2 vUv;
${NOISE}
void main(){
  float fr = 1.0 - abs(dot(normalize(vN), normalize(vV))); fr = clamp(fr, 0.0, 1.0);
  vec3 q = uBeam > .5 ? vec3(cos(vUv.x * 6.2832) * 1.3, sin(vUv.x * 6.2832) * 1.3, vUv.y * uLen * .45 - uT * 9.0) : vP * 2.6;
  float n = fb(q + vec3(0.0, -uT * 3.0, uT * .7)); vec3 col; float a;
  float st = floor(uStyle + .5);
  if(st < .5){ col = mix(uC2, uC1, smoothstep(.25, .85, n + (1.0 - fr) * .45)); a = (.35 + .75 * n) * (.65 + fr * .6); }
  else if(st < 1.5){ float bd = sin((q.y + n * 1.6) * 9.0 + uT * 7.0) * .5 + .5; col = mix(uC2, uC1, bd * .45 + (1.0 - fr) * .35 + fr * .3); a = .4 + fr * .75 + bd * .15; }
  else if(st < 2.5){ float r = abs(fb(q * 1.7 + uT * 4.0) - .5); float ck = 1.0 - smoothstep(0.0, .06, r); col = mix(uC2, uC1, fr * .5 + (1.0 - fr) * .5) + vec3(ck); a = .3 + fr * .7 + ck; }
  else if(st < 3.5){ float an = uBeam > .5 ? vUv.x * 6.2832 : atan(vP.z, vP.x); float s = sin(an * 5.0 + q.y * 3.0 + q.z * 2.0 - uT * 16.0 + n * 3.0);
    col = mix(uC2, uC1, s * .5 + .5); a = (.22 + .55 * smoothstep(.1, 1.0, s)) * (.45 + fr); }
  else if(st < 4.5){ float an = uBeam > .5 ? vUv.x * 6.2832 : atan(vP.z, vP.x); float sw = sin(an * 7.0 + q.y * 3.5 + q.z * 3.0 + uT * 30.0 + n * 5.0); float c0 = 1.0 - fr;
    col = mix(uC2, uC1, sw * .5 + .5) + vec3(c0 * c0 * .8); a = .3 + .45 * sw * sw + fr * .55 + c0 * .5; }
  else if(st < 5.5){ col = uC1 * (fr * fr * 1.6 + n * .3) + uC2 * .2; a = fr * fr * 1.1 + n * .15; }
  else if(st < 6.5){ col = mix(uC1, vec3(1.0), .45 + .55 * (1.0 - fr)) ; a = .45 + fr * .45 + n * .2; }
  else { col = mix(uC2 * .7, uC1, n); a = .55 + fr * .4; }
  if(uDark > .5){ col = mix(vec3(.01, .0, .02), uC1 * .9, pow(fr, 2.6)); a = .96; }
  if(uBeam > .5){ float e = smoothstep(0.0, .06, vUv.y) * (1.0 - smoothstep(.9, 1.0, vUv.y)); a *= e; }
  gl_FragColor = vec4(col, clamp(a, 0.0, 1.0) * uA); }`;
const SOL_VS = `attribute vec3 aCol; varying vec3 vCol; void main(){ vCol = aCol; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;
const SOL_FS = `varying vec3 vCol; void main(){ gl_FragColor = vec4(vCol, 1.0); }`;

/* ------------------------------------------------------------------ sprite batch (additive or alpha), handle-stable slots */
class Sprites {
  constructor(T, map, max, add, name){
    this.max = max; this.cap = max; this.n = 0; this.cur = 0; this.add = add; this.name = name;
    const F = () => new Float32Array(max);
    this.alive = new Uint8Array(max); this.gen = new Uint32Array(max);
    for(const k of ["x", "y", "z", "vx", "vy", "vz", "age", "life", "s0", "s1", "sy", "r", "g", "b", "a", "rot", "rv", "cell", "fr", "mode", "hot", "grav", "drag", "curve", "str"]) this[k] = F();
    const g = new T.BufferGeometry(), V = max * 4;
    this.aPos = new T.BufferAttribute(new Float32Array(V * 3), 3); this.aP = new T.BufferAttribute(new Float32Array(V * 4), 4);
    this.aCol = new T.BufferAttribute(new Float32Array(V * 4), 4); this.aV = new T.BufferAttribute(new Float32Array(V * 4), 4);
    const q = new Float32Array(V * 2), idx = new (V > 65535 ? Uint32Array : Uint16Array)(max * 6);
    for(let i = 0; i < max; i++){ q.set([-1, -1, 1, -1, 1, 1, -1, 1], i * 8); idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6); }
    this.attrs = [this.aPos, this.aP, this.aCol, this.aV]; for(const a of this.attrs) a.setUsage && a.setUsage(35048);
    g.setAttribute("position", this.aPos); g.setAttribute("aQ", new T.BufferAttribute(q, 2)); g.setAttribute("aP", this.aP);
    g.setAttribute("aCol", this.aCol); g.setAttribute("aV", this.aV); g.setIndex(new T.BufferAttribute(idx, 1)); g.setDrawRange(0, 0);
    this.mat = new T.ShaderMaterial({ uniforms: { uMap: { value: map } }, vertexShader: SPR_VS, fragmentShader: SPR_FS, transparent: true, depthWrite: false,
      blending: add ? T.AdditiveBlending : T.NormalBlending });
    this.mesh = new T.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = add ? 12 : 10; this.mesh.name = "jfx_" + name;
    this.geo = g;
  }
  // S = the shared spawn spec (no allocation per particle)
  spawn(S){
    let i = -1;
    for(let k = 0; k < this.cap; k++){ const j = (this.cur + k) % this.cap; if(!this.alive[j]){ i = j; break; } }
    if(i < 0){ i = this.cur % this.cap; STATS.steals[this.name]++; } else this.n++;
    this.cur = (i + 1) % this.cap; this.alive[i] = 1; this.gen[i]++;
    this.x[i] = S.x; this.y[i] = S.y; this.z[i] = S.z; this.vx[i] = S.vx; this.vy[i] = S.vy; this.vz[i] = S.vz; this.age[i] = 0; this.life[i] = S.life;
    this.s0[i] = S.s0; this.s1[i] = S.s1; this.sy[i] = S.sy; this.r[i] = S.r; this.g[i] = S.g; this.b[i] = S.b; this.a[i] = S.a; this.rot[i] = S.rot; this.rv[i] = S.rv;
    this.cell[i] = S.cell; this.fr[i] = S.fr; this.mode[i] = S.mode; this.hot[i] = S.hot; this.grav[i] = S.grav; this.drag[i] = S.drag; this.curve[i] = S.curve; this.str[i] = S.str;
    return i;
  }
  ok(i, g){ return i >= 0 && this.alive[i] && this.gen[i] === g; }
  kill(i){ if(i >= 0 && this.alive[i]){ this.alive[i] = 0; this.n--; } }
  clear(){ this.alive.fill(0); this.n = 0; this.geo.setDrawRange(0, 0); }
  update(dt){
    const P = this.aPos.array, Q = this.aP.array, C = this.aCol.array, V = this.aV.array; let w = 0, alive = 0;
    for(let i = 0; i < this.max; i++){
      if(!this.alive[i]) continue;
      const L = this.life[i]; let age = this.age[i] + dt;
      if(L > 0 && age >= L){ this.alive[i] = 0; this.n--; continue; }
      this.age[i] = age; alive++;
      const dr = this.drag[i]; if(dr > 0){ const k = Math.max(0, 1 - dr * dt); this.vx[i] *= k; this.vy[i] *= k; this.vz[i] *= k; }
      this.vy[i] -= this.grav[i] * dt; this.x[i] += this.vx[i] * dt; this.y[i] += this.vy[i] * dt; this.z[i] += this.vz[i] * dt; this.rot[i] += this.rv[i] * dt;
      const u = L > 0 ? age / L : 0, cv = this.curve[i];
      const al = cv === 0 ? 1 - u : cv === 1 ? Math.sin(Math.PI * u) : cv === 2 ? (1 - u) * (1 - u) : cv === 3 ? (u < .12 ? u / .12 : 1 - (u - .12) / .88) : cv === 5 ? (u < .5 ? 1 : 1 - (u - .5) * 2) : 1;
      const e = 1 - (1 - u) * (1 - u), s = this.s0[i] + (this.s1[i] - this.s0[i]) * e, fr = this.fr[i];
      const cell = fr > 1 ? this.cell[i] + Math.min(fr - 1, Math.floor(u * fr)) : this.cell[i], mode = this.mode[i];
      const sx = s, sy = s * this.sy[i], A = this.a[i] * al, hot = Math.min(.499, this.hot[i] * .5);
      for(let v = 0; v < 4; v++){ const o = w * 4 + v;
        P[o * 3] = this.x[i]; P[o * 3 + 1] = this.y[i]; P[o * 3 + 2] = this.z[i];
        Q[o * 4] = sx; Q[o * 4 + 1] = sy; Q[o * 4 + 2] = mode === 2 ? this.str[i] : this.rot[i]; Q[o * 4 + 3] = mode + hot;
        C[o * 4] = this.r[i]; C[o * 4 + 1] = this.g[i]; C[o * 4 + 2] = this.b[i]; C[o * 4 + 3] = A;
        V[o * 4] = this.vx[i]; V[o * 4 + 1] = this.vy[i]; V[o * 4 + 2] = this.vz[i]; V[o * 4 + 3] = cell; }
      w++;
    }
    for(let ai = 0; ai < 4; ai++){ const a = this.attrs[ai]; if(a.clearUpdateRanges){ a.clearUpdateRanges(); a.addUpdateRange(0, Math.max(1, w * 4) * a.itemSize); } a.needsUpdate = true; }
    this.geo.setDrawRange(0, w * 6); this.mesh.visible = w > 0; this.drawn = w;
    if(alive > STATS.peak[this.name]) STATS.peak[this.name] = alive;
  }
}

/* ------------------------------------------------------------------ ribbons: trails and lightning arcs, one draw call */
class Ribbons {
  constructor(T, max, K){
    this.max = max; this.K = K; this.cap = max; this.n = 0;
    this.alive = new Uint8Array(max); this.gen = new Uint32Array(max); this.dying = new Float32Array(max); this.dirty = new Uint8Array(max);
    this.pts = new Float32Array(max * K * 3); this.cnt = new Uint16Array(max); this.head = new Uint16Array(max);
    this.w = new Float32Array(max); this.col = new Float32Array(max * 3); this.a = new Float32Array(max); this.mode = new Uint8Array(max);
    this.minD = new Float32Array(max); this.taper = new Float32Array(max); this.fade = new Float32Array(max);
    const V = max * K * 2, g = new T.BufferGeometry();
    this.aPos = new T.BufferAttribute(new Float32Array(V * 3), 3); this.aNext = new T.BufferAttribute(new Float32Array(V * 3), 3);
    this.aW = new T.BufferAttribute(new Float32Array(V), 1); this.aCol = new T.BufferAttribute(new Float32Array(V * 4), 4);
    const side = new Float32Array(V); for(let i = 0; i < V; i++) side[i] = i % 2 ? 1 : -1;
    const idx = new Uint16Array(max * (K - 1) * 6); let o = 0;
    for(let r = 0; r < max; r++) for(let k = 0; k < K - 1; k++){ const b = (r * K + k) * 2; idx[o++] = b; idx[o++] = b + 1; idx[o++] = b + 2; idx[o++] = b + 1; idx[o++] = b + 3; idx[o++] = b + 2; }
    this.attrs = [this.aPos, this.aNext, this.aW, this.aCol]; for(const a of this.attrs) a.setUsage && a.setUsage(35048);
    g.setAttribute("position", this.aPos); g.setAttribute("aNext", this.aNext); g.setAttribute("aSide", new T.BufferAttribute(side, 1));
    g.setAttribute("aW", this.aW); g.setAttribute("aCol", this.aCol); g.setIndex(new T.BufferAttribute(idx, 1));
    this.mat = new T.ShaderMaterial({ vertexShader: RIB_VS, fragmentShader: RIB_FS, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
    this.mesh = new T.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 11; this.mesh.name = "jfx_ribbons"; this.geo = g;
  }
  alloc(rgb, w, a, mode, minD, taper){
    let i = -1, old = -1, oa = -1;
    for(let k = 0; k < this.cap; k++){ if(!this.alive[k]){ i = k; break; } if(this.dying[k] > oa){ oa = this.dying[k]; old = k; } }
    if(i < 0){ if(old < 0) old = 0; i = old; STATS.steals.rib++; } else this.n++;
    this.alive[i] = 1; this.gen[i]++; this.dying[i] = 0; this.cnt[i] = 0; this.head[i] = 0; this.w[i] = w; this.a[i] = a; this.mode[i] = mode;
    this.col[i * 3] = rgb[0]; this.col[i * 3 + 1] = rgb[1]; this.col[i * 3 + 2] = rgb[2]; this.minD[i] = minD || .12; this.taper[i] = taper == null ? 1 : taper; this.fade[i] = 1;
    if(this.n > STATS.peak.rib) STATS.peak.rib = this.n; return i;
  }
  ok(i, g){ return i >= 0 && this.alive[i] && this.gen[i] === g; }
  push(i, x, y, z){ // trail: newest point at the head
    const K = this.K, b = i * K * 3; let n = this.cnt[i], h = this.head[i];
    if(n > 0){ const o = b + h * 3, dx = x - this.pts[o], dy = y - this.pts[o + 1], dz = z - this.pts[o + 2];
      if(dx * dx + dy * dy + dz * dz < this.minD[i] * this.minD[i] && n > 1){ this.pts[o] = x; this.pts[o + 1] = y; this.pts[o + 2] = z; return; } }
    h = (h + 1) % K; this.head[i] = h; if(n < K) this.cnt[i] = n + 1; const o = b + h * 3; this.pts[o] = x; this.pts[o + 1] = y; this.pts[o + 2] = z;
  }
  setPt(i, k, x, y, z){ const o = (i * this.K + k) * 3; this.pts[o] = x; this.pts[o + 1] = y; this.pts[o + 2] = z; } // static polyline (bolts): k = 0 .. cnt-1
  setN(i, n){ this.cnt[i] = n; this.head[i] = n - 1; }
  release(i, t){ if(i >= 0 && this.alive[i] && !this.dying[i]) this.dying[i] = Math.max(.001, t || .25); }
  kill(i){ if(i >= 0 && this.alive[i]){ this.alive[i] = 0; this.n--; this.dirty[i] = 1; } }
  clear(){ for(let i = 0; i < this.max; i++) if(this.alive[i]) this.kill(i); }
  update(dt){
    const K = this.K, P = this.aPos.array, N = this.aNext.array, Wd = this.aW.array, C = this.aCol.array; let any = false;
    for(let i = 0; i < this.max; i++){
      if(!this.alive[i]){ if(this.dirty[i]){ this.dirty[i] = 0; Wd.fill(0, i * K * 2, (i + 1) * K * 2); any = true; } continue; }
      any = true;
      if(this.dying[i]){ this.fade[i] -= dt / this.dying[i]; if(this.mode[i] === 0 && this.cnt[i] > 1 && this.fade[i] < .7) this.cnt[i]--; if(this.fade[i] <= 0){ this.kill(i); Wd.fill(0, i * K * 2, (i + 1) * K * 2); continue; } }
      const n = this.cnt[i], h = this.head[i], b = i * K * 3, w0 = this.w[i], al = this.a[i] * Math.max(0, this.fade[i]), tp = this.taper[i];
      for(let k = 0; k < K; k++){
        const vo = (i * K + k) * 2;
        if(k >= n || n < 2){ Wd[vo] = 0; Wd[vo + 1] = 0; continue; }
        const idx = this.mode[i] === 0 ? (h - k + K) % K : k, nidx = this.mode[i] === 0 ? (h - Math.min(k + 1, n - 1) + K) % K : Math.min(k + 1, n - 1);
        const o = b + idx * 3, on = b + nidx * 3; let nx = this.pts[on], ny = this.pts[on + 1], nz = this.pts[on + 2];
        if(k === n - 1){ const pidx = this.mode[i] === 0 ? (h - (k - 1) + K) % K : k - 1, op = b + pidx * 3; nx = 2 * this.pts[o] - this.pts[op]; ny = 2 * this.pts[o + 1] - this.pts[op + 1]; nz = 2 * this.pts[o + 2] - this.pts[op + 2]; }
        const u = k / (n - 1), wd = w0 * (1 - u * tp * .92), A = al * (this.mode[i] === 0 ? (1 - u) : 1);
        for(let s = 0; s < 2; s++){ const v = vo + s;
          P[v * 3] = this.pts[o]; P[v * 3 + 1] = this.pts[o + 1]; P[v * 3 + 2] = this.pts[o + 2]; N[v * 3] = nx; N[v * 3 + 1] = ny; N[v * 3 + 2] = nz; Wd[v] = wd;
          C[v * 4] = this.col[i * 3]; C[v * 4 + 1] = this.col[i * 3 + 1]; C[v * 4 + 2] = this.col[i * 3 + 2]; C[v * 4 + 3] = A; }
      }
    }
    if(any) for(let ai = 0; ai < 4; ai++) this.attrs[ai].needsUpdate = true;
    this.mesh.visible = this.n > 0;
  }
}

/* ------------------------------------------------------------------ shader cores (spheres) and beams: small pools, one material each */
class Cores {
  constructor(T, max, geo, dark, beam){
    this.name = beam ? "beam" : dark ? "dark" : "core"; this.max = max; this.cap = max; this.items = []; this.n = 0;
    for(let i = 0; i < max; i++){
      const m = new T.ShaderMaterial({ uniforms: { uC1: { value: new T.Color(1, 1, 1) }, uC2: { value: new T.Color(.3, .5, 1) }, uT: { value: 0 }, uA: { value: 1 }, uStyle: { value: 0 },
        uDisp: { value: 0 }, uBeam: { value: beam ? 1 : 0 }, uLen: { value: 1 }, uDark: { value: dark ? 1 : 0 } }, vertexShader: CORE_VS, fragmentShader: CORE_FS, transparent: true,
        depthWrite: !!dark, blending: dark ? T.NormalBlending : T.AdditiveBlending, side: beam ? T.DoubleSide : (T.FrontSide || 0) });
      const mesh = new T.Mesh(geo, m); mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = dark ? 9 : 13; mesh.name = "jfx_core";
      this.items.push({ mesh, mat: m, alive: 0, gen: 0, t0: 0 });
    }
  }
  alloc(pal, style, disp){
    let it = null, idx = -1;
    for(let i = 0; i < this.cap; i++) if(!this.items[i].alive){ it = this.items[i]; idx = i; break; }
    if(!it){ let best = 0; for(let i = 1; i < this.cap; i++) if(this.items[i].t0 < this.items[best].t0) best = i; idx = best; it = this.items[best]; STATS.steals[this.name]++; } else this.n++;
    it.alive = 1; it.gen++; it.t0 = now(); const u = it.mat.uniforms;
    u.uC1.value.setRGB(pal.C2[0], pal.C2[1], pal.C2[2]); u.uC2.value.setRGB(pal.M2[0], pal.M2[1], pal.M2[2]); u.uStyle.value = style; u.uDisp.value = disp || 0; u.uA.value = 1;
    it.mesh.visible = true; it.mesh.scale.setScalar(.001); it.mesh.rotation.set(0, 0, 0);
    if(this.n > STATS.peak[this.name]) STATS.peak[this.name] = this.n; return idx;
  }
  get(i, g){ const it = this.items[i]; return it && it.alive && it.gen === g ? it : null; }
  free(i){ const it = this.items[i]; if(it && it.alive){ it.alive = 0; it.mesh.visible = false; this.n--; } }
  clear(){ for(let i = 0; i < this.max; i++) this.free(i); }
  tick(t){ for(let i = 0; i < this.max; i++){ const it = this.items[i]; if(it.alive) it.mat.uniforms.uT.value = t; } }
}

/* ------------------------------------------------------------------ solids: low-poly spikes, slabs, shards and rock debris (one draw call) */
function shapes(){ // unit shapes along +Y, base at y=0: [x,y,z,nx,ny,nz]*verts (non-indexed triangles)
  const out = {}, tri = (A, a, b, c) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    for(const p of [a, b, c]) A.push(p[0], p[1], p[2], nx, ny, nz); };
  const cone = (seg, top) => { const A = [], tp = [0, 1, 0]; for(let i = 0; i < seg; i++){ const a0 = i / seg * TAU, a1 = (i + 1) / seg * TAU;
    const p0 = [Math.cos(a0), 0, Math.sin(a0)], p1 = [Math.cos(a1), 0, Math.sin(a1)];
    if(top){ const q0 = [Math.cos(a0) * top, 1, Math.sin(a0) * top], q1 = [Math.cos(a1) * top, 1, Math.sin(a1) * top]; tri(A, p0, q1, p1); tri(A, p0, q0, q1); tri(A, q0, tp, q1); }
    else tri(A, p0, tp, p1); } return new Float32Array(A); };
  out.spike = cone(6, 0); out.slab = cone(4, .82);
  { const A = [], t = [0, 1, 0], m = .62, b = [0, 0, 0]; for(let i = 0; i < 4; i++){ const a0 = i / 4 * TAU + .4, a1 = (i + 1) / 4 * TAU + .4;
    const p0 = [Math.cos(a0) * .9, m, Math.sin(a0) * .9], p1 = [Math.cos(a1) * .9, m, Math.sin(a1) * .9]; tri(A, p0, t, p1); tri(A, p0, p1, b); } out.shard = new Float32Array(A); }
  { const A = [], P = [[1, .5, 0], [-1, .5, 0], [0, 1.1, 0], [0, -.1, 0], [0, .5, 1], [0, .5, -1]];
    for(const [a, b, c] of [[0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0], [0, 4, 3], [4, 1, 3], [1, 5, 3], [5, 0, 3]]) tri(A, P[a], P[b], P[c]); out.chunk = new Float32Array(A); }
  return out;
}
const SHAPES = shapes(), SHN = ["spike", "slab", "shard", "chunk"], MAXV = Math.max(...SHN.map(k => SHAPES[k].length / 6));
class Solids {
  constructor(T, max){
    this.max = max; this.cap = max; this.n = 0; const F = () => new Float32Array(max);
    this.alive = new Uint8Array(max); for(const k of ["x", "y", "z", "ax", "ay", "az", "rad", "h", "age", "life", "rise", "r", "g", "b", "sh", "vx", "vy", "vz", "spin", "grav"]) this[k] = F();
    const V = max * MAXV, g = new T.BufferGeometry(); this.aPos = new T.BufferAttribute(new Float32Array(V * 3), 3); this.aCol = new T.BufferAttribute(new Float32Array(V * 3), 3);
    this.attrs = [this.aPos, this.aCol]; for(const a of this.attrs) a.setUsage && a.setUsage(35048);
    g.setAttribute("position", this.aPos); g.setAttribute("aCol", this.aCol); g.setDrawRange(0, 0);
    this.mat = new T.ShaderMaterial({ vertexShader: SOL_VS, fragmentShader: SOL_FS }); this.mesh = new T.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.name = "jfx_solids"; this.geo = g; this.cur = 0;
  }
  spawn(x, y, z, ax, ay, az, rad, h, life, rise, rgb, sh, vx, vy, vz, spin, grav){
    let i = -1; for(let k = 0; k < this.cap; k++){ const j = (this.cur + k) % this.cap; if(!this.alive[j]){ i = j; break; } }
    if(i < 0){ i = this.cur % this.cap; STATS.steals.sol++; } else this.n++;
    this.cur = (i + 1) % this.cap; this.alive[i] = 1; const l = Math.hypot(ax, ay, az) || 1;
    this.x[i] = x; this.y[i] = y; this.z[i] = z; this.ax[i] = ax / l; this.ay[i] = ay / l; this.az[i] = az / l; this.rad[i] = rad; this.h[i] = h; this.age[i] = 0; this.life[i] = life; this.rise[i] = rise;
    this.r[i] = rgb[0]; this.g[i] = rgb[1]; this.b[i] = rgb[2]; this.sh[i] = sh; this.vx[i] = vx || 0; this.vy[i] = vy || 0; this.vz[i] = vz || 0; this.spin[i] = spin || 0; this.grav[i] = grav || 0;
    if(this.n > STATS.peak.sol) STATS.peak.sol = this.n; return i;
  }
  clear(){ this.alive.fill(0); this.n = 0; this.geo.setDrawRange(0, 0); }
  update(dt){
    const P = this.aPos.array, C = this.aCol.array; let w = 0; const Lx = -.42, Ly = .8, Lz = .43;
    for(let i = 0; i < this.max; i++){
      if(!this.alive[i]) continue; const age = this.age[i] + dt; if(age >= this.life[i]){ this.alive[i] = 0; this.n--; continue; } this.age[i] = age;
      if(this.grav[i] || this.vx[i] || this.vy[i] || this.vz[i]){ this.vy[i] -= this.grav[i] * dt; this.x[i] += this.vx[i] * dt; this.y[i] += this.vy[i] * dt; this.z[i] += this.vz[i] * dt;
        if(this.grav[i] && this.y[i] < this.gy0(i)){ this.y[i] = this.gy0(i); this.vy[i] *= -.25; this.vx[i] *= .6; this.vz[i] *= .6; } }
      let ax = this.ax[i], ay = this.ay[i], az = this.az[i];
      if(this.spin[i]){ const t = age * this.spin[i] + i; ax = Math.sin(t); ay = Math.cos(t * .7); az = Math.sin(t * 1.3 + 1); const l = Math.hypot(ax, ay, az) || 1; ax /= l; ay /= l; az /= l; }
      const L = this.life[i], u = age / L, grow = cl(age / Math.max(.01, this.rise[i]), 0, 1), out = u > .78 ? (1 - u) / .22 : 1, e = 1 - Math.pow(1 - grow, 3), hh = this.h[i] * e * out, rr = this.rad[i] * (.6 + .4 * e) * (u > .78 ? .5 + .5 * out : 1);
      let ux, uy, uz; if(Math.abs(ay) < .95){ ux = az; uy = 0; uz = -ax; } else { ux = 0; uy = -az; uz = ay; } let l2 = Math.hypot(ux, uy, uz) || 1; ux /= l2; uy /= l2; uz /= l2;
      const wx = ay * uz - az * uy, wy = az * ux - ax * uz, wz = ax * uy - ay * ux;
      const S = SHAPES[SHN[this.sh[i] | 0]], nv = S.length / 6;
      for(let v = 0; v < nv; v++){ const o = v * 6, px = S[o], py = S[o + 1], pz = S[o + 2], nx = S[o + 3], ny = S[o + 4], nz = S[o + 5], d = (w + v) * 3;
        P[d] = this.x[i] + ux * px * rr + ax * py * hh + wx * pz * rr; P[d + 1] = this.y[i] + uy * px * rr + ay * py * hh + wy * pz * rr; P[d + 2] = this.z[i] + uz * px * rr + az * py * hh + wz * pz * rr;
        const qx = ux * nx + ax * ny + wx * nz, qy = uy * nx + ay * ny + wy * nz, qz = uz * nx + az * ny + wz * nz, dl = qx * Lx + qy * Ly + qz * Lz;
        const band = dl > .5 ? 1 : dl > .1 ? .74 : .5, tip = .85 + .3 * py; C[d] = Math.min(1, this.r[i] * band * tip); C[d + 1] = Math.min(1, this.g[i] * band * tip); C[d + 2] = Math.min(1, this.b[i] * band * tip); }
      w += nv;
    }
    for(let ai = 0; ai < 2; ai++){ const a = this.attrs[ai]; if(a.clearUpdateRanges){ a.clearUpdateRanges(); a.addUpdateRange(0, Math.max(1, w) * 3); } a.needsUpdate = true; }
    this.geo.setDrawRange(0, w); this.mesh.visible = w > 0;
  }
  gy0(i){ return this.floor ? this.floor(this.x[i], this.z[i]) : 0; }
}

/* ------------------------------------------------------------------ engine state */
let A = null, T = null, G = null, ROOT = null, SCENE = null, TEX = null;
let ADD = null, NRM = null, RIB = null, CORE = null, DARK = null, BEAM = null, SOL = null;
let TIER = 2, K = 1, TIME = 0, lastTierAt = -9, lastOnAt = -9, ON_CACHE = true, lastPP = null;
const FX = [], CTX = { open: 0, caster: null, id: "", c: null, pal: null, t: 0 }, LAST = { caster: null, id: "", c: null, pal: null, t: -1e9 };
const PCH = { ent: null, t0: -1, id: "" };               // player charge bookkeeping
const S = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 1, s0: 1, s1: 1, sy: 1, r: 1, g: 1, b: 1, a: 1, rot: 0, rv: 0, cell: 0, fr: 1, mode: 0, hot: 0, grav: 0, drag: 0, curve: 0, str: 0 };
const V = { x: 0, y: 0, z: 0 }, V2 = { x: 0, y: 0, z: 0 };
let hitsThisFrame = 0;

const lsOff = () => { try { return W.localStorage && W.localStorage.getItem("slJfx") === "0"; } catch (e) { return false; } };
export function enabled(){
  if(W.__slJfx === false) return false;
  if(TIME - lastOnAt > 1 || lastOnAt < 0){ lastOnAt = TIME; ON_CACHE = !lsOff(); }
  return ON_CACHE;
}
const bleach = () => { try { return !!(W.document && W.document.body && W.document.body.classList && W.document.body.classList.contains("bwOn")); } catch (e) { return false; } };
function reduced(){ try { const s = W.SL && W.SL.settings || {}; if(s.reduceMotion || s.reducedMotion) return true;
  return !!(W.matchMedia && W.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { return false; } }
function tierOf(g){
  let t = 2; const q = g && g.quality || (W.SL && W.SL.settings && (W.SL.settings.quality || W.SL.settings.graphics));
  if(q === "low") t = 0; else if(q === "medium") t = 1;
  const pl = W.SL && W.SL.perfLevel; if(pl === "low") t = Math.min(t, 0); else if(pl === "medium") t = Math.min(t, 1);
  const pf = W.__slPerf; if(pf && pf.fps && pf.fps < 38) t = Math.max(0, Math.min(t, 1) - (pf.fps < 24 ? 1 : 0));
  if(typeof W.__slJfxTier === "number") t = cl(W.__slJfxTier | 0, 0, 2);
  return t;
}
function setTier(t){ TIER = t; K = CAP.k[t]; STATS.tier = t; if(!ADD) return;
  ADD.cap = CAP.spr[t]; NRM.cap = CAP.sprN[t]; RIB.cap = CAP.rib[t]; CORE.cap = CAP.core[t]; DARK.cap = CAP.dark[t]; BEAM.cap = CAP.beam[t]; SOL.cap = CAP.sol[t]; }

/* ------------------------------------------------------------------ colour: element palette + jutsu colour + chakra tint */
const hexRGB = h => { if(typeof h === "number") return H(h); if(typeof h !== "string") return null; const s = h.replace("#", ""); if(!/^[0-9a-f]{6}$/i.test(s)) return null; return H(parseInt(s, 16)); };
const mix = (a, b, t, o) => { o[0] = a[0] + (b[0] - a[0]) * t; o[1] = a[1] + (b[1] - a[1]) * t; o[2] = a[2] + (b[2] - a[2]) * t; return o; };
const lum = c => c[0] * .3 + c[1] * .59 + c[2] * .11;
export function chakraOf(ent){
  try {
    if(ent && ent.vx){ const v = ent.vx, s = typeof v.dkc === "string" ? v.dkc : typeof v.uxc === "string" ? v.uxc : null;
      if(s && /^[0-9a-f]{6}\.[0-9a-f]{6}$/i.test(s)){ const p = s.split("."); return [hexRGB(p[0]), hexRGB(p[1])]; } return null; }
    const U = W.__ux75; if(!U || typeof U.colourOf !== "function") return null;
    const id = U.CK && typeof U.CK.ck === "string" ? U.CK.ck : (W.SL && W.SL.profile && W.SL.profile.ux75 && W.SL.profile.ux75.ck) || "";
    const c = U.colourOf(id), a = c && hexRGB(c.c1); return a ? [a, hexRGB(c.c2) || a] : null;
  } catch (e) { return null; }
}
const PCACHE = new Map();
export function palette(el, col, ck){
  const key = el + "|" + (col == null ? "" : col) + "|" + (ck ? ck[0].join() + ck[1].join() : "");
  let p = PCACHE.get(key); if(p) return p;
  const b = PAL[el] || PAL.chakra; p = { el: b.name, fx: b.fx, style: b.style, darkCore: !!b.darkCore, C2: b.C.slice(), M2: b.M.slice(), E2: b.E.slice(), D2: b.D.slice() };
  const c = col == null ? null : H(col);
  if(c && el !== "melee" && el !== "bone" && el !== "steel" && lum(c) > .12){ const k = el === "lightning" ? .18 : .5; mix(b.M, c, k, p.M2); mix(b.E, c, k * .6, p.E2); }
  if(ck && (el === "chakra" || el === "melee")){ mix(p.M2, ck[0], .65, p.M2); mix(p.E2, ck[1], .6, p.E2); }
  else if(ck && el !== "blackfire" && el !== "yin" && el !== "void"){ mix(p.E2, ck[0], .2, p.E2); }
  if(PCACHE.size > 400) PCACHE.clear(); PCACHE.set(key, p); return p;
}
function info(id, ent){
  const J = A && A.J || {}, def = J[id] || null;
  const c = classify(id, def || { name: "" }, null);
  return { c, pal: palette(c.el, c.col, chakraOf(ent)) };
}

/* ------------------------------------------------------------------ spawn helpers (shared spec, no allocation) */
function sDef(){ S.vx = S.vy = S.vz = 0; S.sy = 1; S.rot = rnd() * TAU; S.rv = 0; S.fr = 1; S.mode = 0; S.hot = 0; S.grav = 0; S.drag = 0; S.curve = 0; S.str = 0; S.a = 1; }
function at(x, y, z){ S.x = x; S.y = y; S.z = z; }
function col(c, a){ S.r = c[0]; S.g = c[1]; S.b = c[2]; if(a != null) S.a = a; }
const put = (B) => B.spawn(S);
function glow(x, y, z, size, c, a, life, hot){ sDef(); at(x, y, z); col(c, a); S.life = life; S.s0 = size; S.s1 = size * 1.15; S.cell = CELL.glow; S.hot = hot || 0; S.curve = 2; put(ADD); }
function flash(x, y, z, size, p, life){ sDef(); at(x, y, z); col(p.M2, 1); S.life = life || .22; S.s0 = size * .4; S.s1 = size; S.cell = CELL.glow; S.hot = .6; S.curve = 2; put(ADD);
  sDef(); at(x, y, z); col(p.C2, 1); S.life = (life || .22) * .7; S.s0 = size * .5; S.s1 = size * .75; S.cell = CELL.star; S.hot = 1; S.curve = 2; S.rv = 2; put(ADD); }
function ring(x, y, z, r0, r1, c, a, life, ground){ sDef(); at(x, y, z); col(c, a); S.life = life; S.s0 = r0; S.s1 = r1; S.cell = ground ? CELL.ring : CELL.shock; S.mode = ground ? 1 : 0; S.curve = 0; S.rot = 0; put(ADD); }
function decal(x, y, z, size, c, a, life, cell){ sDef(); at(x, y, z); col(c, a); S.life = life; S.s0 = size * .7; S.s1 = size; S.cell = cell; S.mode = 1; S.curve = 5; put(NRM); }
function spark(x, y, z, vx, vy, vz, life, w, len, c, grav){ sDef(); at(x, y, z); col(c, 1); S.vx = vx; S.vy = vy; S.vz = vz; S.life = life; S.s0 = w; S.s1 = w * .6; S.sy = len; S.cell = CELL.streak; S.mode = 2; S.str = .05; S.hot = .8; S.grav = grav || 0; S.drag = 1.2; put(ADD); }
function mote(x, y, z, vx, vy, vz, life, s, c, hot){ sDef(); at(x, y, z); col(c, 1); S.vx = vx; S.vy = vy; S.vz = vz; S.life = life; S.s0 = s; S.s1 = s * .3; S.cell = CELL.glow; S.hot = hot || .4; S.curve = 1; S.drag = .8; put(ADD); }
function flame(x, y, z, vx, vy, vz, life, s, p){ sDef(); at(x, y, z); col(p.M2, .95); S.vx = vx; S.vy = vy; S.vz = vz; S.life = life; S.s0 = s * .6; S.s1 = s * 1.3; S.cell = CELL.flame; S.fr = 4; S.hot = .55; S.curve = 3; S.rot = (rnd() - .5) * .6; S.drag = 1.5; S.grav = -2.5; put(ADD); }
function smoke(x, y, z, vx, vy, vz, life, s, c, a){ sDef(); at(x, y, z); col(c, a); S.vx = vx; S.vy = vy; S.vz = vz; S.life = life; S.s0 = s * .5; S.s1 = s * 1.6; S.cell = rnd() < .5 ? CELL.smoke : CELL.smoke2; S.rv = (rnd() - .5) * 1.4; S.curve = 1; S.drag = 2; S.grav = -.6; put(NRM); }
function star(x, y, z, s, c, life){ sDef(); at(x, y, z); col(c, 1); S.life = life; S.s0 = s; S.s1 = s * .2; S.cell = CELL.star; S.hot = 1; S.curve = 0; S.rv = 3; put(ADD); }
function column(x, y, z, w, h, c, a, life){ sDef(); at(x, y, z); col(c, a); S.life = life; S.s0 = w; S.s1 = w * 1.1; S.sy = h / w; S.cell = CELL.streak; S.mode = 3; S.curve = 1; S.hot = .7; S.rot = 0; put(ADD); }
function gy(x, z){ try { return A && A.gy ? A.gy(x, z) : 0; } catch (e) { return 0; } }
const rs = () => rnd() * 2 - 1;
function dirRand(o){ let x, y, z, l; do { x = rs(); y = rs(); z = rs(); l = x * x + y * y + z * z; } while(l > 1 || l < .01); l = Math.sqrt(l); o.x = x / l; o.y = y / l; o.z = z / l; return o; }
const n = c => Math.max(0, Math.round(c * K));

/* ------------------------------------------------------------------ lightning arcs on the ribbon batch (regenerated polylines) */
function arc(x0, y0, z0, x1, y1, z1, segs, jag, w, c, life){
  const i = RIB.alloc(c, w, 1, 1, .01, .2); const g = RIB.gen[i]; segs = Math.min(segs, RIB.K);
  const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, L = Math.hypot(dx, dy, dz) || 1;
  for(let k = 0; k < segs; k++){ const u = k / (segs - 1), e = (k === 0 || k === segs - 1) ? 0 : jag * L * Math.sin(u * Math.PI);
    RIB.setPt(i, k, x0 + dx * u + rs() * e, y0 + dy * u + rs() * e, z0 + dz * u + rs() * e); }
  RIB.setN(i, segs); RIB.release(i, life || .09); return g; }

/* ------------------------------------------------------------------ element bursts / trails / charges */
function burst(p, x, y, z, R, k){
  const fx = p.fx; k = k * K;
  if(fx === "flame"){
    for(let i = 0, m = Math.round(16 * k); i < m; i++){ dirRand(V); const sp = R * (3 + rnd() * 4); flame(x, y, z, V.x * sp, Math.abs(V.y) * sp * .6 + 1, V.z * sp, .45 + rnd() * .35, R * (.8 + rnd() * .6), p); }
    for(let i = 0, m = Math.round(22 * k); i < m; i++){ dirRand(V); const sp = 5 + rnd() * 9; spark(x, y, z, V.x * sp, V.y * sp + 3, V.z * sp, .5 + rnd() * .5, .05, 1.5, p.C2, 9); }
    for(let i = 0, m = Math.round(7 * k); i < m; i++){ dirRand(V); smoke(x + V.x * R * .5, y + .3, z + V.z * R * .5, V.x * 1.5, 1.4 + rnd(), V.z * 1.5, 1.3 + rnd() * .7, R * 1.4, p.D2, .5); }
  } else if(fx === "drop"){
    for(let i = 0, m = Math.round(28 * k); i < m; i++){ dirRand(V); const sp = 3 + rnd() * 7; spark(x, y, z, V.x * sp, Math.abs(V.y) * sp + 2.5, V.z * sp, .55 + rnd() * .4, .07, 1.2, rnd() < .5 ? p.C2 : p.M2, 14); }
    for(let i = 0, m = Math.round(8 * k); i < m; i++){ dirRand(V); mote(x + V.x * R * .4, y, z + V.z * R * .4, V.x * 2, .8, V.z * 2, .7, R * 1.1, p.M2, .2); }
  } else if(fx === "frost"){
    for(let i = 0, m = Math.round(18 * k); i < m; i++){ dirRand(V); const sp = 3 + rnd() * 6; star(x + V.x * R * .3, y + V.y * R * .3, z + V.z * R * .3, .25 + rnd() * .25, p.C2, .5 + rnd() * .4); spark(x, y, z, V.x * sp, V.y * sp + 2, V.z * sp, .5, .06, 1, p.M2, 10); }
    for(let i = 0, m = Math.round(6 * k); i < m; i++){ dirRand(V); SOL.spawn(x, y, z, V.x, Math.abs(V.y) + .5, V.z, .08 + rnd() * .08, .3 + rnd() * .3, 1.2, .02, p.C2, 2, V.x * 5, 4 + rnd() * 3, V.z * 5, 6, 14); }
  } else if(fx === "gust"){
    for(let i = 0, m = Math.round(22 * k); i < m; i++){ const a = rnd() * TAU, sp = 7 + rnd() * 8, ca = Math.cos(a), sa = Math.sin(a); spark(x + ca * R * .4, y + rs() * .4, z + sa * R * .4, -sa * sp + ca * sp * .5, rs() * 1.5, ca * sp + sa * sp * .5, .35 + rnd() * .2, .05, 2.5, p.C2, 0); }
    ring(x, y, z, R * .5, R * 3, p.M2, .55, .35, false);
    for(let i = 0, m = Math.round(4 * k); i < m; i++) smoke(x + rs() * R, y, z + rs() * R, rs() * 3, .4, rs() * 3, .8, R * 1.2, p.M2, .22);
  } else if(fx === "rock"){
    const g0 = gy(x, z);
    for(let i = 0, m = Math.round(9 * k); i < m; i++){ dirRand(V); SOL.spawn(x, Math.max(y, g0 + .1), z, V.x, 1, V.z, .12 + rnd() * .16, .2 + rnd() * .2, 1.6 + rnd(), .01, rnd() < .5 ? p.M2 : p.E2, 3, V.x * (3 + rnd() * 5), 4 + rnd() * 5, V.z * (3 + rnd() * 5), 7, 16); }
    for(let i = 0, m = Math.round(10 * k); i < m; i++){ dirRand(V); smoke(x + V.x * R * .5, g0 + .3, z + V.z * R * .5, V.x * 4, .6 + rnd(), V.z * 4, 1.1 + rnd() * .6, R * 1.3, p.M2, .55); }
  } else if(fx === "leaf"){
    for(let i = 0, m = Math.round(14 * k); i < m; i++){ dirRand(V); SOL.spawn(x, y, z, V.x, V.y, V.z, .07, .14, 1.4, .01, rnd() < .5 ? p.M2 : p.E2, 2, V.x * 5, 3 + rnd() * 4, V.z * 5, 5, 6); }
    for(let i = 0, m = Math.round(12 * k); i < m; i++){ dirRand(V); mote(x, y, z, V.x * 4, V.y * 3 + 1, V.z * 4, .8, .3, p.C2, .5); }
  } else if(fx === "spark"){
    for(let i = 0, m = Math.round(26 * k); i < m; i++){ dirRand(V); const sp = 8 + rnd() * 12; spark(x, y, z, V.x * sp, V.y * sp + 2, V.z * sp, .25 + rnd() * .25, .05, 1.8, rnd() < .5 ? p.C2 : p.M2, 6); }
    for(let i = 0, m = Math.max(1, Math.round(5 * k)); i < m; i++){ dirRand(V); const L = R * (1.5 + rnd() * 2); arc(x, y, z, x + V.x * L, y + Math.abs(V.y) * L * .6, z + V.z * L, 9, .22, .07, p.M2, .12 + rnd() * .08); }
  } else if(fx === "ink"){
    for(let i = 0, m = Math.round(12 * k); i < m; i++){ dirRand(V); smoke(x + V.x * R * .3, y, z + V.z * R * .3, V.x * 3, V.y * 1.5 + .4, V.z * 3, 1 + rnd() * .5, R * 1.3, p.D2, .75); }
    for(let i = 0, m = Math.round(14 * k); i < m; i++){ dirRand(V); mote(x, y, z, V.x * 5, V.y * 4, V.z * 5, .6, .28, p.M2, .3); }
  } else if(fx === "star"){
    for(let i = 0, m = Math.round(14 * k); i < m; i++){ dirRand(V); star(x + V.x * R, y + Math.abs(V.y) * R, z + V.z * R, .3 + rnd() * .4, p.C2, .4 + rnd() * .4); }
    for(let i = 0, m = Math.round(10 * k); i < m; i++){ const a = rnd() * TAU; spark(x, y, z, Math.cos(a) * 2, 8 + rnd() * 6, Math.sin(a) * 2, .4, .08, 3, p.M2, 0); }
  } else if(fx === "shard"){
    for(let i = 0, m = Math.round(16 * k); i < m; i++){ dirRand(V); const sp = 6 + rnd() * 9; spark(x, y, z, V.x * sp, V.y * sp + 1, V.z * sp, .3 + rnd() * .2, .06, 2.2, p.C2, 4); }
    if(p.el === "bone" || p.el === "steel") for(let i = 0, m = Math.round(5 * k); i < m; i++){ dirRand(V); SOL.spawn(x, y, z, V.x, V.y, V.z, .06, .3, 1, .01, p.M2, 2, V.x * 6, 3 + rnd() * 3, V.z * 6, 9, 14); }
  } else { // mote / chakra
    for(let i = 0, m = Math.round(22 * k); i < m; i++){ dirRand(V); const sp = 4 + rnd() * 7; mote(x, y, z, V.x * sp, V.y * sp, V.z * sp, .45 + rnd() * .35, .25 + rnd() * .2, rnd() < .4 ? p.C2 : p.M2, .6); }
  }
}
function trailBits(p, x, y, z, vx, vy, vz, R, dist){
  const fx = p.fx, m = Math.min(6, dist * 3.2 * K); let c = Math.floor(m) + (rnd() < m % 1 ? 1 : 0);
  for(; c > 0; c--){ const ox = rs() * R * .4, oy = rs() * R * .4, oz = rs() * R * .4;
    if(fx === "flame"){ flame(x + ox, y + oy, z + oz, -vx * .08 + rs(), -vy * .08 + rnd(), -vz * .08 + rs(), .3 + rnd() * .2, R * (.9 + rnd() * .5), p); if(rnd() < .25) smoke(x, y, z, rs(), .8, rs(), .9, R * 1.1, p.D2, .35); if(rnd() < .4) mote(x + ox, y + oy, z + oz, rs() * 2, 1 + rnd() * 2, rs() * 2, .5, .1, p.C2, 1); }
    else if(fx === "drop" || fx === "frost"){ spark(x + ox, y + oy, z + oz, -vx * .1 + rs() * 2, rnd() * 2, -vz * .1 + rs() * 2, .4, .05, .9, p.C2, 12); if(rnd() < .35) mote(x, y, z, rs(), rs(), rs(), .45, R * 1.1, p.M2, .2); }
    else if(fx === "spark"){ spark(x + ox, y + oy, z + oz, rs() * 6, rs() * 6, rs() * 6, .14, .04, 1.2, p.C2, 0); }
    else if(fx === "gust"){ spark(x + ox * 2, y + oy, z + oz * 2, -vx * .2, 0, -vz * .2, .25, .04, 2.6, p.C2, 0); }
    else if(fx === "rock" || fx === "leaf"){ smoke(x + ox, y + oy, z + oz, rs(), .5, rs(), .7, R * .9, p.M2, .4); }
    else if(fx === "ink"){ smoke(x + ox, y + oy, z + oz, rs() * .5, .4, rs() * .5, .7, R * 1.2, p.D2, .6); }
    else mote(x + ox, y + oy, z + oz, rs(), rs(), rs(), .45, R * .7, rnd() < .5 ? p.M2 : p.C2, .5);
  }
}

/* ------------------------------------------------------------------ effect records (fixed pool, reused) */
const TY = { CH: 1, PR: 2, RM: 3, AR: 4, FL: 5, DS: 6, MF: 7 };
for(let i = 0; i < MAX.fx; i++) FX.push({ on: 0, type: 0, arch: "", t: 0, life: 0, p: null, ent: null, pr: null, mesh: null, hid: null, x: 0, y: 0, z: 0, dx: 0, dz: 1,
  R: 1, ci: -1, cg: 0, cp: null, ri: -1, rg: 0, r2: -1, r2g: 0, acc: 0, acc2: 0, f1: 0, f2: 0, n: 0, local: 0, big: 0, seed: 0, rel: 0, kind: "", tg: [], lx: 0, ly: 0, lz: 0, vx: 0, vy: 0, vz: 0, dl: 0, a: 0 });
const PRM = new WeakMap(), CHM = new WeakMap();
let nFx = 0;
function fxAlloc(type, prio){
  const cap = CAP.fx[TIER]; let f = null, old = null, oa = -1, live = 0;
  for(let i = 0; i < MAX.fx; i++){ const r = FX[i]; if(r.on){ live++; if(r.type !== TY.CH && r.t > oa){ oa = r.t; old = r; } } else if(!f) f = r; }
  let stole = 0; if(!f || live >= cap){ if(!prio || !old) { STATS.steals.fx++; return null; } fxEnd(old, true); f = old; stole = 1; STATS.steals.fx++; }
  f.on = 1; f.type = type; f.t = 0; f.life = 1; f.ent = null; f.pr = null; f.mesh = null; f.hid = null; f.ci = -1; f.cp = null; f.ri = -1; f.r2 = -1; f.acc = 0; f.acc2 = 0;
  f.f1 = 0; f.f2 = 0; f.n = 0; f.local = 0; f.big = 0; f.rel = 0; f.kind = ""; f.tg.length = 0; f.seed = rnd() * 100; f.dl = 0; f.a = 0; nFx = live + 1 - stole;
  if(nFx > STATS.peak.fx) STATS.peak.fx = nFx; return f;
}
function fxEnd(f, quiet){
  if(!f.on) return; f.on = 0;
  if(f.cp && f.ci >= 0){ const it = f.cp.get(f.ci, f.cg); if(it) f.cp.free(f.ci); }
  if(f.ri >= 0 && RIB.ok(f.ri, f.rg)) RIB.release(f.ri, quiet ? .05 : .3);
  if(f.r2 >= 0 && RIB.ok(f.r2, f.r2g)) RIB.release(f.r2, quiet ? .05 : .3);
  if(f.hid){ try { f.hid.visible = true; } catch (e) {} f.hid = null; }
  if(f.pr) PRM.delete(f.pr); if(f.ent && f.type === TY.CH) CHM.delete(f.ent);
  f.pr = null; f.ent = null; f.mesh = null; f.cp = null; f.ci = -1; f.ri = -1; f.r2 = -1;
}
function useCore(f, p, style, disp, dark, beam){
  const pool = beam ? BEAM : dark ? DARK : CORE; const i = pool.alloc(p, style, disp); f.cp = pool; f.ci = i; f.cg = pool.items[i].gen; return pool.items[i]; }
const coreOf = f => f.cp && f.ci >= 0 ? f.cp.get(f.ci, f.cg) : null;
function useRib(f, c, w, minD, taper, second){ const i = RIB.alloc(c, w, 1, 0, minD, taper); if(second){ f.r2 = i; f.r2g = RIB.gen[i]; } else { f.ri = i; f.rg = RIB.gen[i]; } return i; }

/* ------------------------------------------------------------------ geometry helpers */
let UPV = null, DV = null, QT = null;
function yawOf(e){ if(!e) return 0; if(typeof e.yaw === "number") return e.yaw; if(typeof e.tyaw === "number") return e.tyaw; return e.model && e.model.root ? e.model.root.rotation.y : 0; }
function wpos(o, out){ if(!o || !o.matrixWorld) return false; const m = o.matrixWorld.elements; if(!(m[12] || m[13] || m[14])) return false; out.x = m[12]; out.y = m[13]; out.z = m[14]; return true; }
function anchor(ent, arch, el, out){
  const y = yawOf(ent), fx = Math.sin(y), fz = Math.cos(y), P = ent.pos || V2, parts = ent.model && ent.model.parts;
  const head = arch === "eye" || arch === "breath" || (el === "fire" && arch === "fireball");
  if(parts){
    if(head && parts.head && wpos(parts.head, out)){ if(arch !== "eye"){ out.x += fx * .3; out.z += fz * .3; out.y -= .06; } else { out.x += fx * .14; out.z += fz * .14; out.y += .05; } return out; }
    const r = parts.armR && (parts.armR.hand || parts.armR.el), l = parts.armL && (parts.armL.hand || parts.armL.el);
    const one = arch === "sphere" || arch === "handblade" || arch === "bolt" || arch === "blade" || arch === "strike" || arch === "bullet";
    if(one && r && wpos(r, out)) return out;
    if(r && l && wpos(r, out)){ const x = out.x, yy = out.y, z = out.z; if(wpos(l, out)){ out.x = (out.x + x) / 2; out.y = (out.y + yy) / 2; out.z = (out.z + z) / 2; out.x += fx * .12; out.z += fz * .12; return out; } out.x = x; out.y = yy; out.z = z; return out; }
  }
  out.x = P.x + fx * .55; out.y = P.y + (head ? 1.55 : 1.2); out.z = P.z + fz * .55; return out;
}
function camDist(g, x, y, z){ const c = g && g.camera && g.camera.position; if(!c) return 0; const dx = c.x - x, dy = c.y - y, dz = c.z - z; return Math.sqrt(dx * dx + dy * dy + dz * dz); }
function teamOf(g, e){ return e && e.team ? e.team : g && e === g.player ? "player" : "enemy"; }
function foes(g, ent, R, max, out){
  out.length = 0; try { const L = g.fightersOf ? g.fightersOf(teamOf(g, ent) === "player" ? "enemy" : "player") : null; if(!L) return out; const P = ent.pos;
    for(const a of L){ if(!a || a.dead || !a.pos) continue; const d = Math.hypot(a.pos.x - P.x, a.pos.z - P.z); if(d < R){ out.push(a); if(out.length >= max) break; } } } catch (e) {} return out; }
function shake(g, amt, x, z){
  try { if(!g || typeof g.shake !== "function" || !g.player) return; const d = Math.hypot(g.player.pos.x - x, g.player.pos.z - z); if(d > 16) return;
    g.shake(amt * (1 - d / 16) * (reduced() ? .5 : 1)); } catch (e) {}
}

/* ------------------------------------------------------------------ impacts */
const IMPR = { orb: 1.5, fireball: 2.3, bullet: 1, blade: 1.4, bolt: 1.7, dragon: 3, sphere: 3.2, handblade: 1.6, strike: 1.3 };
export function impact(g, p, arch, x, y, z, R, local){
  STATS.impacts++; R = R || IMPR[arch] || 1.5; const g0 = gy(x, z), near = y - g0 < 1.8;
  flash(x, y, z, R * 2.4, p, .24);
  glow(x, y, z, R * 3.4, p.M2, .28, .4, 0);                      // fake light
  ring(x, y, z, R * .3, R * 2.4, p.C2, .8, .3, false);
  if(near){ ring(x, g0 + .06, z, R * .4, R * 3, p.M2, .8, .45, true);
    const dc = p.fx === "flame" || p.fx === "spark" ? CELL.scorch : p.fx === "rock" ? CELL.crack : p.fx === "drop" || p.fx === "frost" ? CELL.burst : p.fx === "ink" || p.fx === "mote" ? CELL.seal : CELL.scorch;
    const dcc = dc === CELL.scorch ? p.D2 : dc === CELL.crack ? p.D2 : p.E2;
    decal(x, g0 + .03, z, R * 2.2, dcc, dc === CELL.seal ? .45 : .7, dc === CELL.burst ? 1.6 : 4, dc); }
  burst(p, x, y, z, R * .5, 1 + R * .25);
  if(arch === "sphere"){ for(let i = 0; i < 3; i++) ring(x, y, z, R * .2, R * (2 + i), i % 2 ? p.C2 : p.M2, .6, .35 + i * .1, i === 2); }
  if(local && R >= 2) shake(g, R >= 3 ? .35 : .18, x, z);
}

/* ------------------------------------------------------------------ cast lifecycle */
function startCharge(g, ent, id){
  const { c, pal } = info(id, ent); if(c.arch === "clone" && false) return;
  const P = ent.pos; if(!P || camDist(g, P.x, P.y, P.z) > 70) return;
  const f = fxAlloc(TY.CH, true); if(!f) return; STATS.charges++;
  f.ent = ent; f.arch = c.arch; f.p = pal; f.life = .9; f.local = ent === g.player ? 1 : 0; f.kind = c.el; f.big = c.ult ? 1 : 0; CHM.set(ent, f);
  anchor(ent, c.arch, c.el, f); f.lx = f.x; f.ly = f.y; f.lz = f.z;
  if(c.arch === "sphere" || c.arch === "rift" || c.arch === "fireball"){ const it = useCore(f, pal, c.arch === "sphere" ? 4 : pal.style, .12, c.arch === "rift" && pal.darkCore); it.mesh.position.set(f.x, f.y, f.z); }
  if(c.arch === "summon" || c.arch === "seal" || c.arch === "domain" || c.arch === "holy" || c.arch === "bind"){ const y0 = gy(P.x, P.z); decal(P.x, y0 + .04, P.z, c.arch === "domain" ? 4 : 2.4, pal.M2, .55, .7, CELL.seal); }
  if(c.arch === "quake" || c.arch === "spikes" || c.arch === "wall") ring(P.x, gy(P.x, P.z) + .05, P.z, .3, 1.6, pal.M2, .5, .5, true);
}
function tickCharge(g, f, dt){
  const e = f.ent; if(!e || e.dead || !e.pos || (f.t > .08 && e.state !== "cast" && !f.rel) || f.t > f.life){ fxEnd(f); return; }
  anchor(e, f.arch, f.kind, f); const p = f.p, u = cl(f.t / .38, 0, 1), x = f.x, y = f.y, z = f.z, big = f.big ? 1.4 : 1;
  if(f.rel){ // release: one bright flash, then hand the hand-core to a dash follower
    flash(x, y, z, 1.6 * big, p, .2); ring(x, y, z, .2, 1.4 * big, p.C2, .7, .22, false); STATS.rels++;
    if(f.arch === "sphere" || f.arch === "handblade"){ const d = fxAlloc(TY.DS, true); if(d){ d.ent = e; d.arch = f.arch; d.p = p; d.life = .55; d.local = f.local; d.kind = f.kind;
      if(f.cp && f.ci >= 0){ d.cp = f.cp; d.ci = f.ci; d.cg = f.cg; f.cp = null; f.ci = -1; } } }
    fxEnd(f); return; }
  glow(x, y, z, (.35 + .7 * u) * big, p.M2, .55 + .4 * u, .05, .5 * u);
  f.acc += dt * (30 + 60 * u) * K;
  while(f.acc >= 1){ f.acc -= 1; dirRand(V); const r = .9 + rnd() * .5; mote(x + V.x * r, y + V.y * r, z + V.z * r, -V.x * r * 3, -V.y * r * 3, -V.z * r * 3, .3, .14 + .1 * u, rnd() < .5 ? p.C2 : p.M2, .6);
    if(p.fx === "flame" && rnd() < .6) flame(x + rs() * .1, y, z + rs() * .1, rs() * .5, .6, rs() * .5, .25, .22 + .3 * u, p);
    else if((p.fx === "drop" || p.fx === "frost") && rnd() < .5){ const a = f.t * 9 + rnd() * TAU; spark(x + Math.cos(a) * .35, y + rs() * .2, z + Math.sin(a) * .35, -Math.sin(a) * 3, .3, Math.cos(a) * 3, .25, .04, .8, p.C2, 0); }
    else if(p.fx === "gust" && rnd() < .5){ const a = f.t * 12 + rnd() * TAU; spark(x + Math.cos(a) * .5, y, z + Math.sin(a) * .5, -Math.sin(a) * 5, 0, Math.cos(a) * 5, .2, .03, 1.6, p.C2, 0); }
    else if(p.fx === "rock" && rnd() < .3){ const P = e.pos; smoke(P.x + rs() * 1.2, gy(P.x, P.z) + .2, P.z + rs() * 1.2, rs(), .5, rs(), .7, .7, p.M2, .4); }
    else if(p.fx === "star" && rnd() < .3) star(x + rs() * .5, y + rs() * .5, z + rs() * .5, .2, p.C2, .3);
    else if(p.fx === "ink" && rnd() < .3) smoke(x, y, z, rs() * .5, .3, rs() * .5, .5, .5, p.D2, .5);
  }
  if(p.fx === "spark" || f.arch === "handblade"){ f.acc2 += dt; if(f.acc2 > .045){ f.acc2 = 0; for(let i = 0, m = 1 + Math.round(2 * K * (.5 + u)); i < m; i++){ dirRand(V); const L = .35 + .5 * u; arc(x, y, z, x + V.x * L, y + V.y * L, z + V.z * L, 6, .3, .035 + .02 * u, rnd() < .5 ? p.M2 : p.C2, .06); } } }
  const it = coreOf(f); if(it){ it.mesh.position.set(x, y, z); it.mesh.scale.setScalar((f.arch === "sphere" ? .12 + .3 * u : .08 + .2 * u) * big); it.mesh.rotation.y += dt * 6; }
}
function tickDash(g, f, dt){
  const e = f.ent; if(!e || e.dead || f.t > f.life){ if(e && e.pos && f.t > f.life) { const P = e.pos, y = Math.sin(yawOf(e)), zz = Math.cos(yawOf(e)); impact(g, f.p, f.arch, P.x + y * .9, P.y + 1.1, P.z + zz * .9, f.arch === "sphere" ? 2.6 : 1.3, f.local); } fxEnd(f); return; }
  anchor(e, f.arch, f.kind, f); const p = f.p, x = f.x, y = f.y, z = f.z;
  glow(x, y, z, f.arch === "sphere" ? 1.4 : .9, p.M2, .8, .05, .5);
  const it = coreOf(f); if(it){ it.mesh.position.set(x, y, z); it.mesh.scale.setScalar(f.arch === "sphere" ? .42 : .22); it.mesh.rotation.y += dt * 9; }
  if(f.ri < 0) useRib(f, p.M2, f.arch === "sphere" ? .3 : .18, .1, 1); if(RIB.ok(f.ri, f.rg)) RIB.push(f.ri, x, y, z);
  f.acc2 += dt; if(f.acc2 > .04){ f.acc2 = 0; if(p.fx === "spark" || f.arch === "handblade") for(let i = 0, m = 1 + Math.round(2 * K); i < m; i++){ dirRand(V); arc(x, y, z, x + V.x * .7, y + V.y * .7, z + V.z * .7, 6, .3, .05, p.C2, .06); }
    if(f.arch === "sphere"){ const a = f.t * 20; ring(x, y, z, .3, .9, p.C2, .5, .12, false); spark(x + Math.cos(a) * .4, y, z + Math.sin(a) * .4, -Math.sin(a) * 6, 0, Math.cos(a) * 6, .15, .03, 1.5, p.C2, 0); } }
  trailBits(p, x, y, z, 0, 0, 0, .4, dt * 10);
}

/* ------------------------------------------------------------------ release: archetype-wide effects that aren't projectiles */
const PROJ_ARCH = { orb: 1, fireball: 1, bullet: 1, blade: 1, bolt: 1, dragon: 1 };
function release(g, ent, c, pal){
  const P = ent.pos; if(!P) return; const local = ent === g.player ? 1 : 0;
  if(camDist(g, P.x, P.y, P.z) > 90){ STATS.far++; return; }
  if(PROJ_ARCH[c.arch] || c.arch === "sphere" || c.arch === "handblade") return; // projectiles / dash followers cover these
  const f = fxAlloc(TY.AR, true); if(!f) return; STATS.areas++;
  const yw = yawOf(ent); f.ent = ent; f.arch = c.arch; f.p = pal; f.local = local; f.big = c.ult ? 1 : 0; f.kind = c.el;
  f.dx = Math.sin(yw); f.dz = Math.cos(yw); f.x = P.x; f.y = P.y; f.z = P.z; f.R = c.ult ? 1.5 : 1;
  const L = { breath: .75, beam: .6, nova: .5, quake: 1.1, spikes: 1.6, wall: 2, wave: 1, vortex: 1.5, dome: .9, rift: 1.1, blink: .4, domain: 2.6, holy: 1.1, rain: 1.6,
    strike: .35, blaze: 2.2, heal: 1.3, ward: 2.4, aura: 1.6, clone: .5, summon: 1.1, eye: .6, seal: 1.4, bind: 1.6 };
  f.life = L[c.arch] || .8;
  if(c.arch === "rain" || c.arch === "blaze" || c.arch === "bind" || c.arch === "holy") foes(g, ent, 18, c.arch === "rain" ? 6 : 4, f.tg);
  if(c.arch === "beam"){ const it = useCore(f, pal, pal.style === 0 ? 0 : pal.style, .05, false, true); it.mat.uniforms.uLen.value = 22; }
  if(c.arch === "ward" || c.arch === "dome"){ useCore(f, pal, c.arch === "ward" ? 5 : 3, .04); }
  if(c.arch === "rift"){ useCore(f, pal, 5, .1, true); }
}
function tickArea(g, f, dt){
  const p = f.p, e = f.ent, u = f.t / f.life, big = f.R; if(f.t > f.life){ areaEnd(g, f); fxEnd(f); return; }
  if(e && e.pos && (f.arch === "ward" || f.arch === "aura" || f.arch === "heal" || f.arch === "dome")){ f.x = e.pos.x; f.y = e.pos.y; f.z = e.pos.z; }
  const x = f.x, z = f.z, y0 = gy(x, z), dx = f.dx, dz = f.dz, first = !f.f1; f.f1 = 1;
  switch(f.arch){
    case "breath": { const hx = x + dx * .7, hy = f.y + 1.45, hz = z + dz * .7; glow(hx, hy, hz, 1.2 * big, p.M2, .8, .05, .6);
      f.acc += dt * 110 * K; while(f.acc >= 1){ f.acc -= 1; const sp = 13 + rnd() * 6, s1 = rs() * .2, s2 = rs() * .12, vx = (dx + -dz * s1) * sp, vz = (dz + dx * s1) * sp, vy = s2 * sp;
        if(p.fx === "flame") flame(hx, hy, hz, vx, vy, vz, .55 + rnd() * .2, .5 * big, p); else if(p.fx === "gust") spark(hx, hy, hz, vx, vy, vz, .5, .07, 3, p.C2, 0);
        else { spark(hx, hy, hz, vx, vy, vz, .55, .1, 2, rnd() < .5 ? p.C2 : p.M2, 4); if(rnd() < .3) mote(hx, hy, hz, vx * .8, vy, vz * .8, .6, .6, p.M2, .2); } }
      f.acc2 += dt; if(f.acc2 > .12){ f.acc2 = 0; const d = 3 + rnd() * 9; if(p.fx === "flame") decal(x + dx * d, gy(x + dx * d, z + dz * d) + .03, z + dz * d, 1.4, p.D2, .5, 3, CELL.scorch); } break; }
    case "beam": { const it = coreOf(f), sx = x + dx * .8, sy = f.y + 1.25, sz = z + dz * .8, Lb = 22, w = .45 * big * (u < .15 ? u / .15 : u > .8 ? (1 - u) / .2 : 1) * (1 + .08 * Math.sin(f.t * 60));
      if(it){ DV.set(dx, 0, dz); QT.setFromUnitVectors(UPV, DV); it.mesh.quaternion.copy(QT); it.mesh.position.set(sx, sy, sz); it.mesh.scale.set(w, Lb, w); }
      glow(sx, sy, sz, 2 * big, p.M2, .9, .05, .6); glow(sx + dx * Lb, sy, sz + dz * Lb, 2.4 * big, p.M2, .8, .05, .4);
      f.acc2 += dt; if(f.acc2 > .05){ f.acc2 = 0; if(p.fx === "spark") for(let i = 0; i < 2; i++) arc(sx, sy, sz, sx + dx * Lb, sy + rs() * .4, sz + dz * Lb, 22, .03, .06, p.C2, .07);
        const ex = sx + dx * Lb, ez = sz + dz * Lb; burst(p, ex, sy, ez, .5, .25); }
      if(first){ flash(sx, sy, sz, 3 * big, p, .25); if(f.local) shake(g, .16, x, z); } break; }
    case "nova": { if(first){ impact(g, p, "nova", x, f.y + 1, z, 3.2 * big, f.local); ring(x, y0 + .06, z, 1, 7 * big, p.C2, .7, .55, true); } break; }
    case "quake": { if(first){ decal(x, y0 + .03, z, 6 * big, p.D2, .85, 5, CELL.crack); ring(x, y0 + .08, z, 1, 6 * big, p.M2, .6, .6, true); burst(p, x, y0 + .3, z, 2, 2); if(f.local) shake(g, .3, x, z); }
      if(f.n < 10 && f.t > f.n * .05){ const a = f.n / 10 * TAU + f.seed, r = 3.6 * big; SOL.spawn(x + Math.cos(a) * r, y0 - .1, z + Math.sin(a) * r, rs() * .3, 1, rs() * .3, .45, 1.6 + rnd(), .9, .12, rnd() < .5 ? p.M2 : p.E2, 0); f.n++; } break; }
    case "spikes": { const around = f.kind === "wood" || f.kind === "bone" || /grove|bonedance/.test(f.arch);
      const N = Math.round(12 * (.6 + .4 * K)); while(f.n < N && f.t > f.n * .035){ const k = f.n; let px, pz;
        if(around){ const a = k / N * TAU * 2 + f.seed, r = 1.6 + (k % 3) * 1.3; px = x + Math.cos(a) * r; pz = z + Math.sin(a) * r; } else { const d = 1.6 + k * .75; px = x + dx * d + -dz * rs() * .8; pz = z + dz * d + dx * rs() * .8; }
        const py = gy(px, pz); SOL.spawn(px, py - .15, pz, rs() * .25, 1, rs() * .25, .28 + rnd() * .18, 1.4 + rnd() * 1.2, 1.3, .09, rnd() < .5 ? p.M2 : p.E2, 0);
        smoke(px, py + .2, pz, rs(), .6, rs(), .8, .9, p.fx === "rock" ? p.M2 : p.D2, .45); ring(px, py + .05, pz, .2, 1, p.M2, .5, .3, true); f.n++; } break; }
    case "wall": { if(first){ for(let i = -2; i <= 2; i++){ const px = x + dx * 3 + -dz * i * 1.1, pz = z + dz * 3 + dx * i * 1.1, py = gy(px, pz);
        SOL.spawn(px, py - .2, pz, 0, 1, 0, .8, 2.6, f.life, .25 + Math.abs(i) * .05, i % 2 ? p.M2 : p.E2, 1); smoke(px, py + .3, pz, rs(), .5, rs(), 1, 1.2, p.M2, .5); }
        decal(x + dx * 3, y0 + .03, z + dz * 3, 3.5, p.D2, .7, f.life, CELL.crack); if(f.local) shake(g, .14, x, z); } break; }
    case "wave": { const d = 1 + u * 10, cx = x + dx * d, cz = z + dz * d, cy = gy(cx, cz);
      f.acc += dt * 70 * K; while(f.acc >= 1){ f.acc -= 1; const s = rs() * 3.2 * big, px = cx + -dz * s, pz = cz + dx * s;
        spark(px, cy + .2 + rnd() * 1.2, pz, dx * 8 + rs(), 3 + rnd() * 3, dz * 8 + rs(), .5, .1, 1.4, rnd() < .5 ? p.C2 : p.M2, 12); if(rnd() < .25) mote(px, cy + .6, pz, dx * 4, .5, dz * 4, .5, 1, p.M2, .1); }
      f.acc2 += dt; if(f.acc2 > .1){ f.acc2 = 0; ring(cx, cy + .06, cz, 1, 3.5 * big, p.C2, .45, .4, true); decal(cx, cy + .03, cz, 3, p.E2, .35, 1.4, CELL.burst); } break; }
    case "vortex": { const cx = x + dx * 5, cz = z + dz * 5, cy = gy(cx, cz); if(first){ ring(cx, cy + .06, cz, 1, 4 * big, p.M2, .6, f.life, true); }
      f.acc += dt * 80 * K; while(f.acc >= 1){ f.acc -= 1; const a = rnd() * TAU, h = rnd() * 6 * big, r = .6 + h * .45, ca = Math.cos(a + f.t * 7), sa = Math.sin(a + f.t * 7);
        if(p.fx === "flame") flame(cx + ca * r, cy + h, cz + sa * r, -sa * r * 6, 2, ca * r * 6, .35, .5, p); else spark(cx + ca * r, cy + h, cz + sa * r, -sa * r * 7, 2.5, ca * r * 7, .3, .05, 2, rnd() < .5 ? p.C2 : p.M2, 0);
        if(rnd() < .15) smoke(cx + ca * r, cy + h * .3, cz + sa * r, -sa * 3, 1, ca * 3, .7, .9, p.fx === "rock" ? p.M2 : p.D2, .35); }
      if(u > .9 && !f.f2){ f.f2 = 1; impact(g, p, "nova", cx, cy + 1.5, cz, 2.4 * big, f.local); } break; }
    case "dome": { const it = coreOf(f); if(it){ it.mesh.position.set(x, f.y + .9, z); it.mesh.scale.set(2.6 * big, 2 * big, 2.6 * big); it.mesh.rotation.y += dt * 14; it.mat.uniforms.uA.value = u > .75 ? (1 - u) / .25 : 1; }
      f.acc2 += dt; if(f.acc2 > .09){ f.acc2 = 0; ring(x, y0 + .06, z, 1, 3.6 * big, p.C2, .55, .3, true); }
      if(u > .7 && !f.f2){ f.f2 = 1; ring(x, f.y + 1, z, 1, 5 * big, p.M2, .7, .35, false); burst(p, x, f.y + 1, z, 2, 1); } break; }
    case "rift": { const cx = x + dx * 6, cz = z + dz * 6, cy = f.y + 1.4, it = coreOf(f), s = (u < .7 ? u / .7 : 1 - (u - .7) / .3 * .9) * 1.4 * big;
      if(it){ it.mesh.position.set(cx, cy, cz); it.mesh.scale.setScalar(Math.max(.01, s)); }
      glow(cx, cy, cz, s * 3.4, p.M2, .6, .05, 0);
      f.acc += dt * 50 * K; while(f.acc >= 1){ f.acc -= 1; dirRand(V); const r = 3 + rnd() * 2; mote(cx + V.x * r, cy + V.y * r, cz + V.z * r, -V.x * r * 2.4, -V.y * r * 2.4, -V.z * r * 2.4, .4, .22, p.C2, .5); }
      f.acc2 += dt; if(f.acc2 > .15){ f.acc2 = 0; ring(cx, cy, cz, s * 4, s * 1.1, p.M2, .45, .22, false); }
      if(u > .95 && !f.f2){ f.f2 = 1; impact(g, p, "nova", cx, cy, cz, 2.6 * big, f.local); } break; }
    case "blink": { if(first){ flash(x, f.y + 1, z, 2.4, p, .25); const it = useCore(f, p, 5, .05, true); it.mesh.position.set(x, f.y + 1, z); for(let i = 0; i < 14 * K; i++){ dirRand(V); mote(x, f.y + 1, z, V.x * 6, V.y * 6, V.z * 6, .35, .2, p.C2, .6); } }
      { const it = coreOf(f); if(it) it.mesh.scale.setScalar(Math.max(.01, .9 * (1 - u))); } break; }
    case "domain": { if(first){ decal(x, y0 + .04, z, 12 * big, p.M2, .65, f.life, CELL.seal); ring(x, y0 + .08, z, 2, 13 * big, p.C2, .8, .7, true); ring(x, f.y + 2, z, 2, 14, p.M2, .5, .6, false); if(f.local) shake(g, .2, x, z); }
      f.acc += dt * 40 * K; while(f.acc >= 1){ f.acc -= 1; const a = rnd() * TAU, r = rnd() * 11 * big; mote(x + Math.cos(a) * r, y0 + .2, z + Math.sin(a) * r, 0, 1.5 + rnd() * 2, 0, 1.2, .25, rnd() < .5 ? p.C2 : p.M2, .5); } break; }
    case "holy": { const tg = f.tg[0], cx = tg && tg.pos ? tg.pos.x : x + dx * 5, cz = tg && tg.pos ? tg.pos.z : z + dz * 5, cy = gy(cx, cz);
      if(first){ flash(cx, cy + 1, cz, 4 * big, p, .3); if(f.local) shake(g, .22, cx, cz); }
      const w = 1.4 * big * (u < .15 ? u / .15 : u > .7 ? (1 - u) / .3 : 1); column(cx, cy + 9, cz, Math.max(.05, w), 18, p.M2, .85, .05); column(cx, cy + 9, cz, Math.max(.03, w * .45), 18, p.C2, 1, .05);
      f.acc2 += dt; if(f.acc2 > .08){ f.acc2 = 0; ring(cx, cy + .06, cz, 1, 3 * big, p.C2, .7, .3, true); star(cx + rs() * 1.5, cy + rnd() * 6, cz + rs() * 1.5, .4, p.C2, .4); } break; }
    case "rain": { const N = Math.max(3, f.tg.length * 2); while(f.n < N && f.t > f.n * .14){ const tg = f.tg[f.n % Math.max(1, f.tg.length)];
        const tx = tg && tg.pos ? tg.pos.x + rs() : x + dx * (4 + rnd() * 8) + rs() * 3, tz = tg && tg.pos ? tg.pos.z + rs() : z + dz * (4 + rnd() * 8) + rs() * 3; fall(g, p, tx, tz, f.local, f.kind); f.n++; } break; }
    case "strike": { if(e && e.pos){ anchor(e, "strike", f.kind, V2); glow(V2.x, V2.y, V2.z, 1, p.M2, .8, .05, .5); if(f.ri < 0) useRib(f, p.C2, .22, .06, 1); if(RIB.ok(f.ri, f.rg)) RIB.push(f.ri, V2.x, V2.y, V2.z); }
      if(f.t > .18 && !f.f2){ f.f2 = 1; const hx = x + dx * 1.1, hz = z + dz * 1.1; star(hx, f.y + 1.1, hz, 1.6, p.C2, .2); ring(hx, f.y + 1.1, hz, .2, 1.8, p.M2, .7, .2, false); burst(p, hx, f.y + 1.1, hz, .6, .6); } break; }
    case "blaze": { const tg = f.tg[0]; if(!tg || !tg.pos || tg.dead) break; const tx = tg.pos.x, ty = tg.pos.y, tz = tg.pos.z;
      f.acc += dt * 35 * K; while(f.acc >= 1){ f.acc -= 1; flame(tx + rs() * .4, ty + rnd() * 1.6, tz + rs() * .4, rs() * .3, 1.4, rs() * .3, .5, .55, p); if(rnd() < .2) smoke(tx, ty + 1.8, tz, rs() * .3, 1, rs() * .3, 1, .8, p.D2, .6); }
      glow(tx, ty + 1, tz, 2.2, p.M2, .5, .05, 0); break; }
    case "heal": { if(first) ring(x, y0 + .06, z, .5, 2.4, p.M2, .6, .8, true);
      f.acc += dt * 30 * K; while(f.acc >= 1){ f.acc -= 1; const a = rnd() * TAU, r = .3 + rnd() * .7; mote(x + Math.cos(a) * r, f.y + rnd() * .6, z + Math.sin(a) * r, 0, 1.6 + rnd(), 0, .9, .2, rnd() < .5 ? PAL.wood.C : PAL.light.M, .5); }
      glow(x, f.y + 1, z, 2.2, PAL.wood.M, .25, .05, 0); break; }
    case "ward": { const it = coreOf(f); if(it){ it.mesh.position.set(x, f.y + 1, z); it.mesh.scale.setScalar(1.7 * big * (u < .1 ? u / .1 : 1)); it.mat.uniforms.uA.value = u > .85 ? (1 - u) / .15 : .9; }
      f.acc2 += dt; if(f.acc2 > .35){ f.acc2 = 0; ring(x, f.y + 1, z, 1.6, 2.4, p.C2, .35, .3, false); } break; }
    case "aura": { f.acc += dt * 40 * K; while(f.acc >= 1){ f.acc -= 1; const a = rnd() * TAU, r = .35 + rnd() * .25;
        if(p.fx === "flame") flame(x + Math.cos(a) * r, f.y + rnd() * 1.6, z + Math.sin(a) * r, 0, 1.5, 0, .45, .4, p); else if(p.fx === "spark" && rnd() < .3) arc(x + Math.cos(a) * r, f.y + rnd() * 1.8, z + Math.sin(a) * r, x + Math.cos(a) * r * 2, f.y + rnd() * 1.8, z + Math.sin(a) * r * 2, 5, .4, .04, p.C2, .07);
        else mote(x + Math.cos(a) * r, f.y + rnd() * 1.2, z + Math.sin(a) * r, 0, 2 + rnd(), 0, .6, .25, rnd() < .5 ? p.C2 : p.M2, .5); }
      if(first){ flash(x, f.y + 1, z, 3, p, .3); ring(x, y0 + .06, z, .5, 3, p.M2, .6, .4, true); } break; }
    case "clone": { if(first){ for(let i = 0, m = Math.round(12 * K) + 3; i < m; i++){ dirRand(V); smoke(x + V.x * .6, f.y + .9 + V.y * .6, z + V.z * .6, V.x * 3, V.y * 2 + .5, V.z * 3, .7 + rnd() * .3, 1.2, PAL.melee.C, .85); }
        for(let i = 0; i < 10 * K; i++){ dirRand(V); mote(x, f.y + 1, z, V.x * 5, V.y * 4, V.z * 5, .4, .25, p.M2, .6); } flash(x, f.y + 1, z, 2.2, p, .18); } break; }
    case "summon": { if(first){ decal(x + dx * 2, gy(x + dx * 2, z + dz * 2) + .04, z + dz * 2, 4, p.M2, .7, 1.6, CELL.seal); }
      if(f.t > .2 && !f.f2){ f.f2 = 1; const sx = x + dx * 2, sz = z + dz * 2, sy = gy(sx, sz); for(let i = 0, m = Math.round(16 * K) + 4; i < m; i++){ dirRand(V); smoke(sx + V.x, sy + 1 + Math.abs(V.y) * 1.5, sz + V.z, V.x * 4, Math.abs(V.y) * 3 + .5, V.z * 4, 1 + rnd() * .5, 2.2, PAL.melee.C, .9); }
        flash(sx, sy + 1.2, sz, 4, p, .3); ring(sx, sy + .06, sz, 1, 5, p.C2, .7, .45, true); if(f.local) shake(g, .18, sx, sz); } break; }
    case "eye": { if(first && e){ anchor(e, "eye", f.kind, V2); star(V2.x, V2.y, V2.z, .9, p.C2, .35); glow(V2.x, V2.y, V2.z, .6, p.M2, 1, .4, .6); ring(V2.x, V2.y, V2.z, .1, 1.2, p.M2, .6, .3, false); } break; }
    case "seal": { if(first){ decal(x, y0 + .04, z, 3.5, p.M2, .75, f.life, CELL.seal); }
      f.acc += dt * 18 * K; while(f.acc >= 1){ f.acc -= 1; const a = rnd() * TAU; glow(x + Math.cos(a) * 1.5, y0 + .2, z + Math.sin(a) * 1.5, .3, p.C2, .9, .8, .5); }
      f.acc2 += dt; if(f.acc2 > .2 && f.n < 4){ f.acc2 = 0; const a = f.n / 4 * TAU; arc(x + Math.cos(a) * 1.6, y0 + .1, z + Math.sin(a) * 1.6, x, f.y + 1.4, z, 8, .12, .05, p.M2, .5); f.n++; } break; }
    case "bind": { if(first){ decal(x, y0 + .04, z, 3, p.D2, .8, f.life, CELL.scorch); }
      f.acc2 += dt; if(f.acc2 > .08){ f.acc2 = 0; for(const a of f.tg){ if(!a || !a.pos || a.dead) continue; arc(x + dx * .5, y0 + .1, z + dz * .5, a.pos.x, gy(a.pos.x, a.pos.z) + .2 + rnd() * .5, a.pos.z, 10, .06, .09, lum(p.D2) > .2 ? p.M2 : p.E2, .1);
        ring(a.pos.x, a.pos.y + .6, a.pos.z, .5, .9, p.M2, .5, .15, false); decal(a.pos.x, gy(a.pos.x, a.pos.z) + .04, a.pos.z, 1.6, p.D2, .6, .3, CELL.scorch); } } break; }
  }
}
function areaEnd(g, f){
  if(f.arch === "wall"){ const px = f.x + f.dx * 3, pz = f.z + f.dz * 3; burst(PAL[f.p.el] ? f.p : f.p, px, gy(px, pz) + .5, pz, 1.5, 1); }
}
function fall(g, p, tx, tz, local, el){
  const f = fxAlloc(TY.FL, false); if(!f) return; const ty = gy(tx, tz);
  f.p = p; f.local = local; f.kind = el; f.x = tx + 4; f.y = ty + 14; f.z = tz - 2; f.vx = tx; f.vy = ty; f.vz = tz; f.life = .45;
  if(p.fx !== "spark"){ useCore(f, p, p.style, .15); useRib(f, p.M2, .35, .12, 1); }
}
function tickFall(g, f, dt){
  const u = cl(f.t / f.life, 0, 1), x = f.x + (f.vx - f.x) * u, y = f.y + (f.vy - f.y) * u, z = f.z + (f.vz - f.z) * u, p = f.p;
  if(p.fx === "spark"){ if(!f.f1){ f.f1 = 1; arc(f.vx + rs(), f.vy + 16, f.vz + rs(), f.vx, f.vy, f.vz, 16, .08, .14, p.C2, .14); arc(f.vx + rs(), f.vy + 16, f.vz + rs(), f.vx, f.vy, f.vz, 14, .1, .07, p.M2, .12); f.t = f.life; } }
  else { const it = coreOf(f); if(it){ it.mesh.position.set(x, y, z); it.mesh.scale.setScalar(.55); } if(RIB.ok(f.ri, f.rg)) RIB.push(f.ri, x, y, z); trailBits(p, x, y, z, 0, -30, 0, .5, dt * 30); }
  if(f.t >= f.life){ impact(g, p, "fireball", f.vx, f.vy + .4, f.vz, 1.8, f.local); fxEnd(f); }
}

/* ------------------------------------------------------------------ projectiles (local, enemy and the fake remote ones) */
const ARCH_BY_EL = { fire: "fireball", blackfire: "fireball", lightning: "bolt", water: "bullet", ice: "bullet", blood: "bullet", poison: "bullet", wind: "blade" };
function dressFor(f, c, pal, R){
  f.arch = c.arch; f.p = pal; const a = c.arch;
  f.R = a === "fireball" ? cl(R * 1.25, .35, 1.4) : a === "bullet" ? cl(R * .7, .18, .6) : a === "dragon" ? cl(R * 1.3, .5, 1.6) : cl(R, .25, 1.2);
  if(a !== "blade") { const it = useCore(f, pal, a === "bolt" ? 2 : a === "dragon" ? (pal.fx === "flame" ? 0 : 1) : pal.style, a === "fireball" ? .3 : a === "orb" ? .12 : .06, pal.darkCore && a !== "dragon"); it.mesh.scale.setScalar(.01); }
  useRib(f, pal.M2, a === "dragon" ? f.R * 1.6 : a === "bullet" ? f.R * .8 : f.R * 1.1, a === "dragon" ? .2 : .12, 1);
  if(a === "dragon" || a === "fireball") useRib(f, pal.C2, f.R * (a === "dragon" ? .7 : .45), .12, 1, true);
}
function tickProjVis(g, f, dt, x, y, z, vx, vy, vz){
  const p = f.p, a = f.arch, R = f.R, sp = Math.hypot(vx, vy, vz) || 1, moved = Math.hypot(x - f.lx, y - f.ly, z - f.lz); f.lx = x; f.ly = y; f.lz = z;
  const it = coreOf(f), grow = cl(f.t / .08, .2, 1);
  if(it){ it.mesh.position.set(x, y, z);
    if(a === "bolt" || a === "bullet"){ DV.set(vx / sp, vy / sp, vz / sp); QT.setFromUnitVectors(UPV, DV); it.mesh.quaternion.copy(QT); it.mesh.scale.set(R * .6 * grow, R * (a === "bolt" ? 2.8 : 1.8) * grow, R * .6 * grow); }
    else { it.mesh.scale.setScalar(R * grow * (1 + .06 * Math.sin(f.t * 30 + f.seed))); it.mesh.rotation.y += dt * 4; } }
  let rx = x, ry = y, rz = z;
  if(a === "dragon"){ const w = Math.sin(f.t * 10 + f.seed) * .55, w2 = Math.cos(f.t * 7 + f.seed) * .35; rx = x + (-vz / sp) * w; rz = z + (vx / sp) * w; ry = y + w2; if(it) it.mesh.position.set(rx, ry, rz); }
  if(f.ri >= 0 && RIB.ok(f.ri, f.rg)) RIB.push(f.ri, rx, ry, rz); if(f.r2 >= 0 && RIB.ok(f.r2, f.r2g)) RIB.push(f.r2, rx, ry, rz);
  glow(rx, ry, rz, R * (a === "fireball" ? 4.5 : 3.4), p.M2, a === "fireball" ? .45 : .35, .05, 0);  // fake point light
  glow(rx, ry, rz, R * 1.6, p.C2, .8, .05, .8);
  if(a === "bolt" || p.fx === "spark"){ f.acc2 += dt; if(f.acc2 > .035){ f.acc2 = 0; for(let i = 0, m = 1 + Math.round(K * 2); i < m; i++){ const L = 1 + rnd() * 1.4; arc(x, y, z, x - vx / sp * L + rs() * .4, y - vy / sp * L + rs() * .4, z - vz / sp * L + rs() * .4, 7, .28, .05, rnd() < .5 ? p.C2 : p.M2, .06); } } }
  if(a === "blade"){ sDef(); at(x, y, z); col(p.C2, .9); S.life = .05; S.s0 = R * 2.8; S.s1 = R * 2.8; S.cell = CELL.shock; S.mode = 1; S.rot = f.t * 25; S.hot = .6; S.curve = 4; put(ADD);
    sDef(); at(x, y + .02, z); col(p.M2, .7); S.life = .05; S.s0 = R * 3.4; S.s1 = R * 3.4; S.cell = CELL.ring; S.mode = 1; S.rot = -f.t * 20; S.curve = 4; put(ADD); }
  trailBits(p, rx, ry, rz, vx, vy, vz, R, moved * (a === "dragon" ? 1.6 : 1));
}
export function proj(g, pr){
  try {
    if(!enabled() || !boot(g) || bleach() || !pr || !pr.pos) return false;
    if(pr.spin >= 20) return false;                             // kunai / shuriken keep their look
    const m = pr.mesh; if(m && m.userData && m.userData.jfx) return false;
    if(camDist(g, pr.pos.x, pr.pos.y, pr.pos.z) > 90){ STATS.far++; return false; }
    let c, pal; const local = pr.from && pr.from === g.player;
    if(CTX.open && CTX.caster === pr.from){ c = CTX.c; pal = CTX.pal; }
    else if(LAST.caster === pr.from && TIME - LAST.t < .8 && LAST.c){ c = LAST.c; pal = LAST.pal; }
    else { let hex = null; try { hex = m && m.material && m.material.color ? m.material.color.getHex() : null; } catch (e) {}
      const el = hueEl(hex); c = { arch: ARCH_BY_EL[el] || "orb", el, ult: false, col: hex }; pal = palette(el, hex, null);
      if(!local){ let k = 0; for(let i = 0; i < MAX.fx; i++) if(FX[i].on && FX[i].type === TY.PR && !FX[i].local) k++; if(k >= 4 + 8 * K) return false; } }
    if(!PROJ_ARCH[c.arch]){ c = { arch: c.arch === "sphere" ? "orb" : ARCH_BY_EL[c.el] || "orb", el: c.el, ult: c.ult, col: c.col }; }
    const f = fxAlloc(TY.PR, !!local); if(!f) return false; STATS.projs++;
    f.pr = pr; f.local = local ? 1 : 0; f.ent = null; f.lx = pr.pos.x; f.ly = pr.pos.y; f.lz = pr.pos.z; f.life = 1e9; dressFor(f, c, pal, pr.radius || .4);
    if(m){ f.hid = m; m.visible = false; } PRM.set(pr, f); return true;
  } catch (e) { return false; }
}
export function end(g, pr){
  try { const f = PRM.get(pr); if(!f || !f.on) return; const P = pr.pos; let y = P.y; const g0 = gy(P.x, P.z); if(y < g0 + .2) y = g0 + .2;
    if(enabled() && !bleach()) impact(g, f.p, f.arch, P.x, y, P.z, IMPR[f.arch] * (f.R > .9 ? 1.3 : 1), f.local); fxEnd(f); } catch (e) {}
}
function tickProj(g, f, dt){
  const pr = f.pr; if(!pr || !pr.pos){ fxEnd(f); return; }
  f.acc += dt; if(f.acc > .25){ f.acc = 0; if(g.projectiles && g.projectiles.indexOf(pr) < 0){ fxEnd(f); return; } }
  tickProjVis(g, f, dt, pr.pos.x, pr.pos.y, pr.pos.z, pr.vel ? pr.vel.x : 0, pr.vel ? pr.vel.y : 0, pr.vel ? pr.vel.z : 1);
}
// remote casts: mpx draws a plain sphere flying 24 m in .75 s. We draw the same flight with the kit (no new network data).
export function remote(g, rem, id, o, s){
  try {
    if(!enabled() || !boot(g) || bleach() || !o) return false;
    STATS.remotes++; const { c, pal } = info(id, rem);
    if(camDist(g, o.x, o.y, o.z) > 90){ STATS.far++; return false; }
    flash(o.x, o.y, o.z, 1.5, pal, .2);
    if(PROJ_ARCH[c.arch]){ const f = fxAlloc(TY.RM, false); if(!f) return false; f.x = o.x; f.y = o.y; f.z = o.z; f.vx = s.x * 32; f.vy = 0; f.vz = s.z * 32; f.life = .75;
      f.lx = o.x; f.ly = o.y; f.lz = o.z; f.local = 0; dressFor(f, c, pal, .4); return true; }
    if(c.arch === "sphere" || c.arch === "handblade"){ const d = fxAlloc(TY.DS, false); if(d){ d.ent = rem; d.arch = c.arch; d.p = pal; d.life = .5; d.kind = c.el; if(c.arch === "sphere") useCore(d, pal, 4, .12); } return true; }
    release(g, rem, c, pal); return true;
  } catch (e) { return false; }
}
function tickRemote(g, f, dt){
  if(f.t >= f.life){ const x = f.x + f.vx * f.life, z = f.z + f.vz * f.life; impact(g, f.p, f.arch, x, Math.max(f.y, gy(x, z) + .3), z, 1.2, 0); fxEnd(f); return; }
  tickProjVis(g, f, dt, f.x + f.vx * f.t, f.y, f.z + f.vz * f.t, f.vx, 0, f.vz);
}
// rel(caster, id, phase): called by the game right before (0) and after (1) the jutsu function runs at the .38 s release
export function rel(ent, id, ph){
  try {
    if(ph){ CTX.open = 0; return; }
    const g = A && A.game; if(!g || !enabled() || bleach() || !boot(g)) return; STATS.casts++;
    const { c, pal } = info(id, ent); CTX.open = 1; CTX.caster = ent; CTX.id = id; CTX.c = c; CTX.pal = pal; CTX.t = TIME; CTX.mf = 0;
    LAST.caster = ent; LAST.id = id; LAST.c = c; LAST.pal = pal; LAST.t = TIME;
    const ch = CHM.get(ent); if(ch && ch.on) ch.rel = 1; else if(ent && ent.pos){ anchor(ent, c.arch, c.el, V2); flash(V2.x, V2.y, V2.z, 1.4, pal, .18); }
    release(g, ent, c, pal);
  } catch (e) { CTX.open = 0; }
}

/* ------------------------------------------------------------------ the plain meshes a jutsu adds through game.fx.addMesh: follow them with the kit */
function geoKind(m){
  if(!m || !m.isMesh || !m.geometry) return ""; const t = m.geometry.type;
  return t === "SphereGeometry" ? "sphere" : t === "RingGeometry" ? "ring" : t === "CylinderGeometry" ? "pillar" : t === "TorusGeometry" ? "torus" : t === "ConeGeometry" ? "cone" : "";
}
function onAddMesh(m){
  if(!CTX.open || !ADD || !enabled() || CTX.mf >= 6) return;
  const k = geoKind(m); if(!k || (m.userData && m.userData.jfx)) return;
  const f = fxAlloc(TY.MF, false); if(!f) return; CTX.mf++; STATS.captured++;
  f.mesh = m; f.kind = k; f.p = CTX.pal; f.arch = CTX.c.arch; f.local = CTX.caster && A && CTX.caster === A.game.player ? 1 : 0; f.life = 6; f.f1 = 0;
}
function tickMesh(g, f, dt){
  const m = f.mesh; if(!m || (!m.parent && f.t > .03) || f.t > f.life){ if(f.kind === "cone" && m && f.f1) impact(g, f.p, "fireball", f.lx, Math.max(f.ly, gy(f.lx, f.lz) + .3), f.lz, 1.8, f.local); fxEnd(f); return; }
  if(!m.parent) return; const p = f.p, P = m.position, s = m.scale.x || 1, prm = m.geometry.parameters || {};
  let op = 1; try { op = m.material && m.material.opacity != null ? m.material.opacity : 1; } catch (e) {}
  const x = P.x, y = P.y, z = P.z; f.f1 = 1;
  if(f.kind === "ring"){ const R = (prm.outerRadius || 1) * s; sDef(); at(x, y + .03, z); col(p.M2, .85 * op); S.life = .05; S.s0 = R * 1.05; S.s1 = R * 1.05; S.cell = CELL.ring; S.mode = 1; S.rot = 0; S.curve = 4; S.hot = .5; put(ADD);
    f.acc += dt * 50 * K * Math.min(2, R / 3); while(f.acc >= 1){ f.acc -= 1; const a = rnd() * TAU; if(p.fx === "flame") flame(x + Math.cos(a) * R, y, z + Math.sin(a) * R, 0, 1, 0, .35, .45, p); else spark(x + Math.cos(a) * R, y + .1, z + Math.sin(a) * R, Math.cos(a) * 3, 2, Math.sin(a) * 3, .3, .05, 1.4, p.C2, 6); } }
  else if(f.kind === "sphere"){ const R = (prm.radius || 1) * s; if(R > .9){ sDef(); at(x, y, z); col(p.M2, .7 * op); S.life = .05; S.s0 = R * 2.1; S.s1 = R * 2.1; S.cell = CELL.shock; S.curve = 4; S.hot = .3; put(ADD); }
    else glow(x, y, z, R * 3, p.M2, .6 * op, .05, .4); }
  else if(f.kind === "pillar"){ const h = (prm.height || 2) * (m.scale.y || 1), w = Math.max(prm.radiusTop || .5, prm.radiusBottom || .5) * s * 2.2; column(x, y, z, w, h * 1.05, p.M2, .7 * op, .05);
    f.acc += dt * 25 * K; while(f.acc >= 1){ f.acc -= 1; mote(x + rs() * w * .4, y - h / 2 + rnd() * h, z + rs() * w * .4, 0, 3, 0, .5, .2, p.C2, .6); } }
  else if(f.kind === "torus"){ const R = (prm.radius || 1) * s; glow(x, y, z, R * 2.6, p.M2, .35 * op, .05, 0); f.acc += dt * 30 * K; while(f.acc >= 1){ f.acc -= 1; const a = rnd() * TAU; mote(x + Math.cos(a) * R, y, z + Math.sin(a) * R, -Math.sin(a) * 4, .5, Math.cos(a) * 4, .35, .18, p.C2, .6); } }
  else if(f.kind === "cone"){ const moved = Math.hypot(x - f.lx, y - f.ly, z - f.lz); glow(x, y, z, 2, p.M2, .5, .05, .5); trailBits(p, x, y, z, 0, -20, 0, .5, moved); }
  f.lx = x; f.ly = y; f.lz = z;
}
function onHit(g, e, t, r, s){
  if(!s || !t || hitsThisFrame > 6 || !ADD) return; if(!(t.kind === "jutsu" || t.kind === "proj" || t.kind === "melee" && t.from === g.player && TIME - LAST.t < .6)) return;
  if(!(t.from === g.player || (LAST.caster === t.from && TIME - LAST.t < 1.5))) return;
  const pal = LAST.caster === t.from && LAST.pal ? LAST.pal : PAL.chakra.C ? palette("chakra", null, null) : null; if(!pal) return;
  hitsThisFrame++; STATS.hits++; star(s.x, s.y, s.z, .9, pal.C2, .16); ring(s.x, s.y, s.z, .15, 1, pal.M2, .6, .16, false); burst(pal, s.x, s.y, s.z, .3, .35);
}

/* ------------------------------------------------------------------ boot / wraps / frame */
function wrap(g){
  const fx = g.fx; if(fx && typeof fx.addMesh === "function" && !fx.addMesh.__jfx){ const o = fx.addMesh, w = function(m){ try { onAddMesh(m); } catch (e) {} return o.apply(this, arguments); }; w.__jfx = o; fx.addMesh = w; }
  const j = g.juice; if(j && typeof j.hit === "function" && !j.hit.__jfx){ const o = j.hit, w = function(e, t, r, s){ const out = o.apply(this, arguments); try { if(enabled()) onHit(g, e, t, r, s); } catch (er) {} return out; }; w.__jfx = o; j.hit = w; }
}
function unwrap(g){ try { if(g && g.fx && g.fx.addMesh && g.fx.addMesh.__jfx) g.fx.addMesh = g.fx.addMesh.__jfx; if(g && g.juice && g.juice.hit && g.juice.hit.__jfx) g.juice.hit = g.juice.hit.__jfx; } catch (e) {} }
export function boot(g){
  if(ROOT) return true; A = W.__slJxA || A; if(!A || !A.T || !A.T.ShaderMaterial) return false; g = g || A.game; if(!g || !g.scene) return false;
  T = A.T; G = g; STATS.boots++;
  const data = atlasData(256); TEX = new T.DataTexture(data, 256, 256); TEX.magFilter = 1006; TEX.minFilter = 1006; TEX.flipY = false; TEX.needsUpdate = true;
  UPV = new T.Vector3(0, 1, 0); DV = new T.Vector3(); QT = new T.Quaternion();
  ROOT = new T.Group(); ROOT.name = "jfx_up92";
  ADD = new Sprites(T, TEX, MAX.spr, true, "spr"); NRM = new Sprites(T, TEX, MAX.sprN, false, "sprN"); RIB = new Ribbons(T, MAX.rib, MAX.ribK);
  const sg = new T.SphereGeometry(1, 22, 16), bg = new T.CylinderGeometry(1, 1, 1, 18, 10, true); bg.translate(0, .5, 0);
  CORE = new Cores(T, MAX.core, sg, false, false); DARK = new Cores(T, MAX.dark, sg, true, false); BEAM = new Cores(T, MAX.beam, bg, false, true); SOL = new Solids(T, MAX.sol);
  SOL.floor = (x, z) => gy(x, z); BEAM.isBeam = 1;
  ROOT.add(NRM.mesh, SOL.mesh, ADD.mesh, RIB.mesh); for(const it of CORE.items) ROOT.add(it.mesh); for(const it of DARK.items) ROOT.add(it.mesh); for(const it of BEAM.items) ROOT.add(it.mesh);
  SCENE = g.scene; SCENE.add(ROOT); setTier(tierOf(g)); return true;
}
export function clearAll(){
  STATS.cleared++; CTX.open = 0; LAST.caster = null; LAST.c = null; PCH.ent = null;
  for(let i = 0; i < MAX.fx; i++){ const f = FX[i]; if(f.on){ if(f.hid) { try { f.hid.visible = true; } catch (e) {} } fxEnd(f, true); } }
  if(ADD){ ADD.clear(); NRM.clear(); RIB.clear(); RIB.update(0); CORE.clear(); DARK.clear(); BEAM.clear(); SOL.clear(); }
}
let wasOn = true, wasBleach = false;
export function tick(g, dt){
  const t0 = now();
  try {
    TIME += dt; hitsThisFrame = 0; CTX.open = 0; if(!A) A = W.__slJxA || null; if(A && !A.game) A.game = g;
    const on = enabled(), bw = bleach();
    if(!on || bw){ if(ROOT && (wasOn || bw !== wasBleach)){ clearAll(); ROOT.visible = false; } wasOn = on; wasBleach = bw; if(!on) STATS.on = false; return; }
    if(!boot(g)) return; STATS.on = true; ROOT.visible = true; wasOn = true; wasBleach = false;
    if(g.scene !== SCENE){ clearAll(); if(SCENE) SCENE.remove(ROOT); SCENE = g.scene; SCENE.add(ROOT); }
    wrap(g);
    if(TIME - lastTierAt > 1){ lastTierAt = TIME; const t = tierOf(g); if(t !== TIER) setTier(t); }
    const pl = g.player;
    if(pl && pl.pos){ // world travel / teleport: a jump > 60 m in one frame drops everything in flight
      if(lastPP && Math.hypot(pl.pos.x - lastPP.x, pl.pos.z - lastPP.z) > 60) clearAll();
      if(!lastPP) lastPP = { x: 0, z: 0 }; lastPP.x = pl.pos.x; lastPP.z = pl.pos.z;
      if(pl.dead){ for(let i = 0; i < MAX.fx; i++){ const f = FX[i]; if(f.on && f.ent === pl) fxEnd(f, true); } }
      else if(pl.state === "cast" && pl.pendingJutsu){ if(PCH.ent !== pl || PCH.id !== pl.pendingJutsu || !CHM.get(pl)){ if(!CHM.get(pl)){ PCH.ent = pl; PCH.id = pl.pendingJutsu; startCharge(g, pl, pl.pendingJutsu); } } }
      else if(pl.state !== "cast"){ PCH.ent = null; PCH.id = ""; }
    }
    for(let i = 0; i < MAX.fx; i++){ const f = FX[i]; if(!f.on) continue; f.t += dt;
      switch(f.type){ case TY.CH: tickCharge(g, f, dt); break; case TY.PR: tickProj(g, f, dt); break; case TY.RM: tickRemote(g, f, dt); break; case TY.AR: tickArea(g, f, dt); break;
        case TY.FL: tickFall(g, f, dt); break; case TY.DS: tickDash(g, f, dt); break; case TY.MF: tickMesh(g, f, dt); break; default: fxEnd(f); } }
    ADD.update(dt); NRM.update(dt); RIB.update(dt); SOL.update(dt); CORE.tick(TIME); DARK.tick(TIME); BEAM.tick(TIME);
  } catch (e) { STATS.err = String(e && e.message || e); }
  const ms = now() - t0; STATS.frames++; STATS.ms += ms; if(ms > STATS.maxMs) STATS.maxMs = ms;
}
export function restoreHidden(){ for(let i = 0; i < MAX.fx; i++){ const f = FX[i]; if(f.on && f.hid){ try { f.hid.visible = true; } catch (e) {} } } }
export function dispose(){
  restoreHidden(); clearAll(); unwrap(G);
  if(ROOT){ if(ROOT.parent) ROOT.parent.remove(ROOT); for(const b of [ADD, NRM, RIB, SOL]){ b.geo.dispose(); b.mat.dispose(); }
    for(const P of [CORE, DARK, BEAM]) for(const it of P.items) it.mat.dispose(); CORE.items[0].mesh.geometry.dispose(); BEAM.items[0].mesh.geometry.dispose(); TEX.dispose(); }
  ROOT = null; ADD = NRM = RIB = CORE = DARK = BEAM = SOL = null; SCENE = null; lastPP = null;
}
export function counts(){
  let fx = 0; for(let i = 0; i < MAX.fx; i++) if(FX[i].on) fx++;
  return { fx, spr: ADD ? ADD.n : 0, sprN: NRM ? NRM.n : 0, rib: RIB ? RIB.n : 0, core: CORE ? CORE.n : 0, dark: DARK ? DARK.n : 0, beam: BEAM ? BEAM.n : 0, sol: SOL ? SOL.n : 0, tier: TIER,
    caps: { fx: CAP.fx[TIER], spr: CAP.spr[TIER], sprN: CAP.sprN[TIER], rib: CAP.rib[TIER], core: CAP.core[TIER], dark: CAP.dark[TIER], beam: CAP.beam[TIER], sol: CAP.sol[TIER] } };
}
export function _ctx(){ return { CTX, LAST, FX, ROOT, ADD, NRM, RIB, CORE, DARK, BEAM, SOL }; }
export function _time(t){ if(typeof t === "number") TIME = t; return TIME; }
// test / preview helpers: start a cast's VFX directly
export function demoCharge(g, ent, id){ if(!boot(g)) return; startCharge(g, ent, id); }
export function demoBoom(g, id, x, y, z){ if(!boot(g)) return; const { c, pal } = info(id, null); impact(g, pal, c.arch, x, y, z, 0, 0); }
const API = { VER, STATS, CAP, PAL, ARCH, LOOK, classify, palette, enabled, boot, tick, rel, proj, end, remote, impact, clearAll, dispose, counts, restoreHidden, demoCharge, demoBoom, _ctx, _time };
W.__slJfx2 = API;
export default API;
