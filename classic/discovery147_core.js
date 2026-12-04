// up147 discovery147_core.js: the core147 text below is byte-identical to the block in srv197/worker.js.
// -- core147 begin --
// World Time & Discovery core (up147). Pure, deterministic, no DOM, no storage, no imports.
// The SAME text is embedded in srv197/worker.js (server, authoritative) and in discovery147_core.js (client:
// tracker labels, countdowns, offline preview). up147/test/run.mjs checks that both copies are identical.
const D147_VERSION = "d147.1";
const D147_RARITIES = ["common", "uncommon", "rare", "epic", "legendary", "mythical", "secret"];
// spawn chance in % for one roll (one entry, one scheduler slot); editable by the owner (disc147_rates)
const D147_RATES = { common: 85, uncommon: 65, rare: 35, epic: 20, legendary: 10, mythical: 3, secret: 1 };
const D147_RCOL = { common: "#c8c8c8", uncommon: "#4fd16a", rare: "#4fa3ff", epic: "#b46bff", legendary: "#ffb547", mythical: "#ff5c7a", secret: "#7ff7e8" };
const D147_RNAME = { common: "Common", uncommon: "Uncommon", rare: "Rare", epic: "Epic", legendary: "Legendary", mythical: "Mythical", secret: "Secret" };
const D147_CATS = ["technique", "transformation", "companion", "relic", "material", "cosmetic", "secret", "limited"];
const D147_CATN = { technique: "Techniques", transformation: "Transformations", companion: "Companions", relic: "Relics", material: "Crafting materials", cosmetic: "Cosmetics", secret: "Secret discoveries", limited: "Limited-time" };
const D147_CONDS = ["day", "night", "rain", "storm", "event", "region", "secret"];
const D147_CONDN = { day: "Daytime", night: "Night", rain: "Rain", storm: "Storm", event: "World event", region: "Outside the villages", secret: "Veiled Moon" };
const D147_ZONES = ["any", "village", "outskirts", "wilds"];
// village ids and centres from the game's region table (village140_rules.js VILLAGES)
const D147_VIL = {
  leaf: { name: "Hidden Leaf Village", short: "Hidden Leaf", c: [0, 0], r: 360 },
  sand: { name: "Hidden Sunveil Village", short: "Sunveil", c: [-1620, 1460], r: 285 },
  mist: { name: "Hidden Mist Village", short: "Hidden Mist", c: [1660, 540], r: 250 },
  cloud: { name: "Hidden Cloud Village", short: "Hidden Cloud", c: [260, -1880], r: 265 },
  stone: { name: "Hidden Stone Village", short: "Hidden Stone", c: [-1760, -1120], r: 275 },
};
const D147_VIDS = ["leaf", "sand", "mist", "cloud", "stone"];
// spawn points: 2 inside each village, 2 on its outskirts, 2 in the wilds around it (30 points, real coordinates)
const D147_PT_NAMES = {
  leaf: ["Cedar Shrine", "Old Training Post", "Mossy Gate Stones", "River Bend", "Hollow Cedar Glade", "Fox Run Ridge"],
  sand: ["Sun Dial Plaza", "Wind Well", "Dune Gate", "Bleached Arch", "Glass Flats", "Red Mesa Wash"],
  mist: ["Pier Lanterns", "Rain Shrine", "Reed Bank", "Fog Causeway", "Drowned Grove", "Heron Shallows"],
  cloud: ["Bell Terrace", "Thunder Steps", "Cliff Path", "Eagle Ledge", "Frost Pass", "Lightning Scar"],
  stone: ["Quarry Shrine", "Anvil Yard", "Boulder Gate", "Cracked Bridge", "Rust Canyon", "Echo Pillars"],
};
const D147_POINTS = (() => {
  const out = [], zones = [["village", 0.45], ["village", 0.45], ["outskirts", 1.15], ["outskirts", 1.2], ["wilds", 1.75], ["wilds", 1.85]];
  D147_VIDS.forEach((v, vi) => {
    const V = D147_VIL[v];
    zones.forEach((z, i) => {
      const a = (vi * 0.9 + i * 1.31) % (Math.PI * 2);
      out.push({ id: v + "_" + i, v, zone: z[0], name: D147_PT_NAMES[v][i], x: Math.round(V.c[0] + Math.cos(a) * V.r * z[1]), z: Math.round(V.c[1] + Math.sin(a) * V.r * z[1]) });
    });
  });
  return out;
})();
const D147_SETTINGS = {
  dayMin: 48,          // real minutes per world day (speed = 1440 / dayMin; 48 = 30x)
  offMin: 480,         // world minute at the anchor (8:00 AM)
  anchor: 1796083200000, // epoch ms the clock is anchored to (re-anchored when dayMin changes, so time never jumps)
  slotMin: 10,         // a scheduler slot: every entry may roll once per slot
  despawn: [15, 25],   // default despawn window in real minutes
  tol: 14,             // collect: max distance (world units) between the reported position and the spawn
  near: 150,           // a secret spawn's position is only sent to players within this distance
  maxActive: 24,       // most spawns alive at once in the whole world
  rainPct: 22, stormPct: 7, weather: "auto", // weather: auto | clear | rain | storm
  event: false, eventName: "",
  sky: true,           // the client follows the world clock with the game's own sky (game.time), unless frozen
  logMax: 150,
};
const D147_ENTRIES = [
  // id, name, rarity, cat, loc (village ids or ["any"]), zone, time ("any" or "H:MM"), ampm, winH (window length, world hours), max, cond, reward
  ["d_gale_scroll", "Gale Step Scroll", "common", "technique", ["any"], "any", "any", "", 0, 2, [], { xp: 120, ryo: 40 }],
  ["d_ember_scroll", "Ember Coil Scroll", "uncommon", "technique", ["leaf", "stone"], "any", "any", "", 0, 1, [], { item: "scrollxp", n: 1 }],
  ["d_tide_scroll", "Tidecaller Scroll", "rare", "technique", ["mist"], "any", "any", "", 0, 1, ["rain"], { item: "scrollpts", n: 1 }],
  ["d_stone_scroll", "Bedrock Seal Scroll", "rare", "technique", ["stone"], "outskirts", "any", "", 0, 1, [], { item: "scrollpts", n: 1 }],
  ["d_thread_scroll", "Stormthread Scroll", "epic", "technique", ["cloud"], "any", "any", "", 0, 1, ["storm"], { item: "scrollpts", n: 2 }],
  ["d_ironbark", "Ironbark Form", "rare", "transformation", ["leaf"], "wilds", "any", "", 0, 1, [], { item: "scrollpts", n: 1, xp: 200 }],
  ["d_ashen_mantra", "Ashen Mantra", "epic", "transformation", ["any"], "wilds", "any", "", 0, 1, ["night"], { item: "scrollpts", n: 2, xp: 300 }],
  ["d_sunveil_trance", "Sunveil Trance", "legendary", "transformation", ["sand"], "any", "12:00", "PM", 3, 1, ["day"], { item: "forbidden", n: 1 }],
  ["d_moonwake_rite", "Moonwake Rite", "mythical", "transformation", ["any"], "wilds", "11:00", "PM", 4, 1, ["night"], { item: "forbidden", n: 2, title: "Moonwake Adept" }],
  ["d_lantern_fox", "Lantern Fox Kit", "uncommon", "companion", ["leaf"], "any", "8:00", "PM", 4, 1, [], { item: "herb", n: 2, title: "Fox Friend" }],
  ["d_mist_heron", "Mist Heron Feather", "rare", "companion", ["mist"], "outskirts", "any", "", 0, 1, ["rain"], { title: "Heron Caller", xp: 250 }],
  ["d_dune_tortoise", "Dune Tortoise Shell", "rare", "companion", ["sand"], "any", "any", "", 0, 1, [], { item: "chakraore", n: 1, title: "Tortoise Keeper" }],
  ["d_thunder_hawk", "Thunderwing Hawk Egg", "epic", "companion", ["cloud"], "any", "any", "", 0, 1, ["storm"], { item: "beastfang", n: 1, title: "Hawk Keeper" }],
  ["d_grove_sprite", "Grove Sprite Lantern", "legendary", "companion", ["leaf"], "wilds", "11:00", "PM", 3, 1, ["night"], { title: "Sprite Warden", item: "chakraore", n: 3 }],
  ["d_wayfarer_kunai", "Rusted Wayfarer Kunai", "common", "relic", ["any"], "outskirts", "any", "", 0, 2, [], { item: "scrap", n: 3, ryo: 30 }],
  ["d_jade_charm", "Jade Ward Charm", "uncommon", "relic", ["any"], "village", "any", "", 0, 1, [], { item: "chakrapill", n: 2 }],
  ["d_sun_disc", "Sunstone Disc", "rare", "relic", ["sand"], "wilds", "any", "", 0, 1, ["day"], { item: "chakraore", n: 2 }],
  ["d_founder_seal", "Old Founder's Seal", "epic", "relic", ["any"], "village", "any", "", 0, 1, [], { item: "scrollxp", n: 2 }],
  ["d_star_compass", "Starfall Compass", "legendary", "relic", ["any"], "wilds", "any", "", 0, 1, ["night"], { item: "forbidden", n: 1, title: "Starfall Seeker" }],
  ["d_eclipse_mirror", "Eclipse Mirror", "mythical", "relic", ["any"], "any", "any", "", 0, 1, ["event"], { item: "forbidden", n: 1, title: "Eclipse Bearer" }],
  ["d_moonleaf_patch", "Moonleaf Patch", "common", "material", ["leaf", "mist"], "any", "any", "", 0, 2, [], { item: "herb", n: 3 }],
  ["d_shuriken_cache", "Lost Shuriken Cache", "common", "material", ["any"], "any", "any", "", 0, 2, [], { item: "shuriken", n: 10 }],
  ["d_steel_heap", "Rogue Steel Heap", "common", "material", ["stone", "cloud"], "any", "any", "", 0, 2, [], { item: "scrap", n: 4 }],
  ["d_spring_stones", "Healing Spring Stones", "common", "material", ["any"], "village", "any", "", 0, 2, [], { item: "healpill", n: 2 }],
  ["d_ore_vein", "Chakra Ore Vein", "uncommon", "material", ["stone", "cloud"], "outskirts", "any", "", 0, 1, [], { item: "chakraore", n: 1 }],
  ["d_deepwell", "Deepwell Crystal", "rare", "material", ["any"], "wilds", "any", "", 0, 1, ["night"], { item: "chakraore", n: 3 }],
  ["d_storm_glass", "Storm Glass", "epic", "material", ["any"], "wilds", "any", "", 0, 1, ["storm"], { item: "chakraore", n: 4 }],
  ["d_petal_ribbon", "Cherry Petal Ribbon", "uncommon", "cosmetic", ["leaf"], "village", "any", "", 0, 1, ["day"], { title: "Petal Wanderer" }],
  ["d_tide_shell", "Tideglass Shell", "rare", "cosmetic", ["mist"], "any", "any", "", 0, 1, [], { title: "Tideglass Collector" }],
  ["d_ember_mask", "Ember Fox Mask", "epic", "cosmetic", ["any"], "outskirts", "any", "", 0, 1, ["night"], { title: "Ember Masked" }],
  ["d_aurora_scarf", "Aurora Silk Scarf", "legendary", "cosmetic", ["cloud"], "any", "2:00", "AM", 3, 1, ["night"], { title: "Aurora Bearer" }],
  ["d_hollow_bell", "Hollow Bell", "secret", "secret", ["any"], "wilds", "12:00", "AM", 2, 1, ["secret", "night"], { item: "forbidden", n: 1, title: "Bell Ringer" }],
  ["d_founder_letter", "Buried Founder's Letter", "secret", "secret", ["any"], "outskirts", "any", "", 0, 1, ["secret"], { item: "scrollxp", n: 3, title: "Keeper of Letters" }],
  ["d_waystone", "Whispering Waystone", "mythical", "secret", ["any"], "wilds", "any", "", 0, 1, ["region", "secret", "night"], { item: "scrollpts", n: 3, title: "Waystone Listener" }],
  ["d_festival_lantern", "Festival Lantern", "uncommon", "limited", ["any"], "village", "any", "", 0, 2, ["event"], { item: "healpill", n: 3, ryo: 150, title: "Festival Goer" }],
  ["d_frostbloom", "Frostbloom", "rare", "limited", ["cloud", "stone"], "any", "any", "", 0, 1, ["event"], { item: "herb", n: 4, title: "Frostbloom Finder" }],
  ["d_starlit_kite", "Starlit Kite", "epic", "limited", ["any"], "outskirts", "any", "", 0, 1, ["event", "night"], { title: "Kite Chaser", xp: 400 }],
].map((a) => ({ id: a[0], name: a[1], rarity: a[2], cat: a[3], loc: a[4], zone: a[5], time: a[6], ampm: a[7], winH: a[8], max: a[9], cond: a[10], reward: a[11], prob: null, despawn: null, on: true }));
const D147_ITEMS = ["healpill", "chakrapill", "shuriken", "herb", "scrollxp", "scrollpts", "forbidden", "chakraore", "scrap", "beastfang"];
const D147_RE_ID = /^d_[a-z0-9_]{2,30}$/;

// ---- hashing / rolls (32-bit, identical on every engine)
function D147_hash(s) {
  s = String(s); let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return h >>> 0;
}
function D147_roll(seed, ...parts) { return D147_hash(seed + "|" + parts.join("|")) / 4294967296; }

// ---- world clock (server epoch ms -> world time)
function D147_worldMin(now, C) { return C.offMin + ((now - C.anchor) / (C.dayMin * 60000)) * 1440; }
function D147_clock(now, C) {
  const t = D147_worldMin(now, C), day = Math.floor(t / 1440), m = ((t % 1440) + 1440) % 1440;
  const hour = Math.floor(m / 60), minute = Math.floor(m % 60);
  return { day, min: m, hour, minute, frac: m / 1440, label: D147_fmt(hour, minute), ampm: hour < 12 ? "AM" : "PM", night: hour < 6 || hour >= 19, veiled: ((day % 7) + 7) % 7 === 6, speed: 1440 / C.dayMin };
}
function D147_fmt(h, m) { const ap = h < 12 ? "AM" : "PM", hh = h % 12 === 0 ? 12 : h % 12; return hh + ":" + (m < 10 ? "0" : "") + m + " " + ap; }
// "7:30" + "PM" -> world minute of day (or -1 for "any")
function D147_parseTime(time, ampm) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(time || "")); if (!m) return -1;
  let h = +m[1]; const mi = +m[2]; if (h < 1 || h > 12 || mi > 59) return -1;
  if (ampm === "AM") h = h % 12; else if (ampm === "PM") h = (h % 12) + 12; else return -1;
  return h * 60 + mi;
}
function D147_window(e) { const s = D147_parseTime(e.time, e.ampm); if (s < 0 || !(e.winH > 0)) return null; return { start: s, len: Math.min(1440, e.winH * 60) }; }
function D147_inWindow(e, clk) { const w = D147_window(e); if (!w) return true; return ((clk.min - w.start + 1440) % 1440) < w.len; }
// weather: one roll per 30 real minutes, unless the owner forces it
function D147_weather(now, C, seed) {
  if (C.weather === "clear" || C.weather === "rain" || C.weather === "storm") return C.weather;
  const r = D147_roll(seed, "w", Math.floor(now / 1800000)) * 100;
  return r < C.stormPct ? "storm" : r < C.stormPct + C.rainPct ? "rain" : "clear";
}
function D147_condOk(e, clk, wx, C, pt) {
  for (const c of e.cond || []) {
    if (c === "day" && clk.night) return false;
    if (c === "night" && !clk.night) return false;
    if (c === "rain" && wx !== "rain" && wx !== "storm") return false;
    if (c === "storm" && wx !== "storm") return false;
    if (c === "event" && C.event !== true) return false;
    if (c === "secret" && !clk.veiled) return false;
    if (c === "region" && pt && pt.zone === "village") return false;
  }
  return D147_inWindow(e, clk);
}
function D147_points(e, P) {
  const any = !e.loc || !e.loc.length || e.loc.includes("any");
  return (P || D147_POINTS).filter((p) => (any || e.loc.includes(p.v)) && (!e.zone || e.zone === "any" || e.zone === p.zone) && !((e.cond || []).includes("region") && p.zone === "village"));
}
const D147_prob = (e, R) => (e.prob != null && Number.isFinite(+e.prob) ? Math.max(0, Math.min(100, +e.prob)) : +((R || D147_RATES)[e.rarity]) || 0);
const D147_slotMs = (C) => Math.max(1, C.slotMin) * 60000;
const D147_live = (S, now) => S.active.filter((a) => a.exp > now);

// make one spawn instance (used by the scheduler and by the owner's force-spawn)
function D147_make(S, e, C, k, t, pt, tag) {
  const seed = S.seed, dsp = e.despawn || C.despawn, lo = Math.max(1, dsp[0] | 0), hi = Math.max(lo, dsp[1] | 0);
  const mins = lo + Math.floor(D147_roll(seed, "d", k, e.id, tag) * (hi - lo + 1));
  const jx = (D147_roll(seed, "jx", k, e.id, tag) - 0.5) * 10, jz = (D147_roll(seed, "jz", k, e.id, tag) - 0.5) * 10;
  return { sid: k.toString(36) + "_" + e.id + (tag ? "_" + tag : ""), id: e.id, r: e.rarity, v: pt.v, p: pt.id, zone: pt.zone, x: Math.round((pt.x + jx) * 10) / 10, z: Math.round((pt.z + jz) * 10) / 10, t, exp: t + mins * 60000, cl: [] };
}
// one scheduler slot k: expire, then every entry rolls independently (spawn roll; the reward is fixed per entry)
function D147_step(S, E, C, R, k) {
  const t = k * D147_slotMs(C), clk = D147_clock(t, C), wx = D147_weather(t, C, S.seed), born = [];
  S.active = S.active.filter((a) => a.exp > t);
  const list = E.slice().sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  for (const e of list) {
    if (e.on === false) continue;
    if (S.active.length >= C.maxActive) break;
    const pts = D147_points(e, S.points).filter((p) => D147_condOk(e, clk, wx, C, p));
    if (!pts.length) continue;
    if (S.active.filter((a) => a.id === e.id).length >= Math.max(1, e.max | 0)) continue;
    if (D147_roll(S.seed, "s", k, e.id) * 100 >= D147_prob(e, R)) continue; // a failed roll creates nothing
    const used = new Set(S.active.map((a) => a.p)), free = pts.filter((p) => !used.has(p.id)), pool = free.length ? free : pts;
    const pt = pool[Math.floor(D147_roll(S.seed, "p", k, e.id) * pool.length)];
    const inst = D147_make(S, e, C, k, t, pt, "");
    S.active.push(inst); born.push(inst);
  }
  return born;
}
// lazy catch-up: runs every slot between the last one and now (at most maxSteps; an older gap is skipped, not simulated)
function D147_advance(S, E, C, R, now, maxSteps) {
  const kNow = Math.floor(now / D147_slotMs(C)), cap = maxSteps || 288, born = [];
  if (!(S.last >= 0)) S.last = kNow - 1;
  if (kNow - S.last > cap) S.last = kNow - cap;
  while (S.last < kNow) { S.last++; for (const b of D147_step(S, E, C, R, S.last)) born.push(b); }
  return born;
}
function D147_newState(seed) { return { v: 1, seed: seed || "base147", last: -1, active: [], log: [], n: 0 }; }
function D147_dist(ax, az, bx, bz) { const dx = ax - bx, dz = az - bz; return Math.sqrt(dx * dx + dz * dz); }
// next start of an entry's time window, in real ms from now (null when it has no window)
function D147_nextWindowMs(e, now, C) {
  const w = D147_window(e); if (!w) return null; const clk = D147_clock(now, C);
  const dm = ((w.start - clk.min) + 1440) % 1440; return Math.round((dm / 1440) * C.dayMin * 60000);
}
function D147_rewardText(rw, itemName) {
  const o = []; rw = rw || {};
  if (rw.item) o.push((rw.n || 1) + "x " + (itemName ? itemName(rw.item) : rw.item));
  if (rw.xp) o.push("+" + rw.xp + " XP"); if (rw.ryo) o.push("+" + rw.ryo + " ryo"); if (rw.title) o.push("title: " + rw.title);
  return o.join(", ");
}
// -- core147 end --
export { D147_VERSION, D147_RARITIES, D147_RATES, D147_RCOL, D147_RNAME, D147_CATS, D147_CATN, D147_CONDS, D147_CONDN, D147_ZONES, D147_VIL, D147_VIDS, D147_PT_NAMES, D147_POINTS, D147_SETTINGS, D147_ENTRIES, D147_ITEMS, D147_RE_ID, D147_hash, D147_roll, D147_worldMin, D147_clock, D147_fmt, D147_parseTime, D147_window, D147_inWindow, D147_weather, D147_condOk, D147_points, D147_prob, D147_slotMs, D147_live, D147_make, D147_step, D147_advance, D147_newState, D147_dist, D147_nextWindowMs, D147_rewardText };
