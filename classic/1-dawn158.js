/* up158 Project: Second Dawn (client): the Tailed Beast resurrection questline.
   Six quests in order (The Empty Vessel, Forgotten Chakra, The Ancient Relics, The Beast's Echo, The Resurrection Ritual,
   The Reunion), 40 objectives: NPC talks, site readings, hidden relics, guardian encounters (timed, strike answering),
   environmental puzzles (seal order, the true reflection, sun dials, bell songs, stone rings), three randomised memory
   echoes per run and the reunion cinematic (a local 2D canvas overlay, unique lines for each of the 10 beasts).
   The server (srv204, /api/d158/*) owns the truth: the objective order, where each one must be done, puzzle answers,
   the minimum time of every guardian encounter, the up157 stage hand-off (s157Dawn one stage at a time), the restore
   (s157Restore), the saved up154 mastery and the rewards. This file only shows, guides and asks.
   Reused systems: up157 (SLSac157.refresh applies + acks the restore; drawBeast / drawPlayer / LOOK from sac157.js draw the
   reunion), the intro2.js I2Audio synth (through the same lazy import as up157), the game bus toasts, titlesOwned, the
   achievements list (__SL2ach), __SL2saveProfile, map pins (__SL2pins, hg158 guard), the game waypoint (profile.ow.wp, the
   tracker151 save / restore pattern with wpId "d158_*"), buildCharacter + textSprite for NPCs, SL.input.enabled,
   SL.cineActive / SL.cine (local only: nobody else is frozen).
   Switches: localStorage.slDawn158 = "0" / "off" or window.__slDawn158 = false turns all of it off on this device. */
const W = typeof window !== "undefined" ? window : globalThis;
export const VER = "up158.1";
/*hg158{ wrap guard: copy of hg157 with 158 tags */function hg158on(k){try{var v=W.localStorage&&W.localStorage.getItem(k);return v!=="0"&&v!=="off";}catch(e){return true;}}function hg158has(f,t){for(var i=0;f&&i<64;i++,f=f._sl158in)if(f._sl158===t||f["__"+t])return true;return false;}function hg158cap(f,dk,t){if(f&&(f[dk]|0)>=32){if(!hg158cap[t]){hg158cap[t]=1;try{console.warn("up158: "+t+" hook chain at the depth cap, not wrapping again");}catch(e){}}return true;}return false;}function hg158mark(w,f,dk,t){if(f)for(var k of Object.keys(f))if(k.startsWith("__"))w[k]=f[k];w[dk]=(f?(f[dk]|0):0)+1;w._sl158=t;w._sl158in=f||null;return w;}function hg158dd(a){if(!Array.isArray(a))return a;var s=new Set();return a.filter(function(x){if(!x)return false;var k=x.id!=null?"i"+x.id:"n"+x.name+"@"+x.at;if(s.has(k))return false;s.add(k);return true;});}/*}hg158*/
export const HG = { on: hg158on, has: hg158has, cap: hg158cap, mark: hg158mark, dd: hg158dd };

// -- core157 begin --
// up157 Final Sacrifice core: the same text runs in the client (m215/sac157.js) and the server (srv203). Rules only, no I/O.
const S157_VERSION = "s157.1";
const S157_FORM = "baryon";
// The game's own beast ids and names (game.js table dt). Original names, no canon names.
const S157_BEASTS = {
  ninetails: { name: "Nine-Tails Fox", tails: 9, rig: "fox" },
  onetail: { name: "One-Tail Sand Spirit", tails: 1, rig: "tan" },
  twotails: { name: "Two-Tails Flame Cat", tails: 2, rig: "cat" },
  threetails: { name: "Three-Tails Coral Turtle", tails: 3, rig: "turtle" },
  fourtails: { name: "Four-Tails Lava Ape", tails: 4, rig: "ape" },
  fivetails: { name: "Five-Tails Steam Horse", tails: 5, rig: "horse" },
  sixtails: { name: "Six-Tails Slug", tails: 6, rig: "slug" },
  seventails: { name: "Seven-Tails Beetle", tails: 7, rig: "beetle" },
  eighttails: { name: "Eight-Tails Ox-Octopus", tails: 8, rig: "ox" },
  tentails: { name: "Ten-Tails", tails: 10, rig: "ten" },
};
const S157_CONFIRM = "I UNDERSTAND";          // the confirm dialog sends this exact phrase with the commit
const S157_MAX_MS = 75000;                    // a pending sacrifice settles on its own this long after the commit
const S157_DESIGNATION = "Former Jinchuriki"; // profile designation (spec §7)
const S157_TITLE = "Final Sacrifice";         // the optional exclusive title (spec §7)
// up158 Project: Second Dawn stages. 0 = eligible, 6 = reunion done. up158 moves one stage at a time (no skipping).
const S157_DAWN = ["Eligible", "The Empty Vessel", "Forgotten Chakra", "The Ancient Relics", "The Beast's Echo", "Resurrection Ritual", "Reunion"];
const S157_DAWN_FINAL = 6;
const S157_HIST_MAX = 40, S157_TX_MAX = 40;
function S157_beastOk(b) { return typeof b === "string" && Object.prototype.hasOwnProperty.call(S157_BEASTS, b); }
function S157_n(v, lo, hi, d) { v = +v; if (!isFinite(v)) return d; return v < lo ? lo : v > hi ? hi : v; }
function S157_txt(v, max) { if (v == null) return ""; v = String(v).replace(/[\u0000-\u001f\u007f<>]/g, ""); return v.length > max ? v.slice(0, max) : v; }
// what the client reports about the beast at the moment of the commit (sanitized; the server never trusts more than this)
function S157_snap(s) {
  s = s && typeof s === "object" ? s : {};
  return { sync: Math.round(S157_n(s.sync, 0, 100, 0)), trust: Math.round(S157_n(s.trust, 0, 100, 0)), unsealed: s.unsealed === true,
    tails: Math.round(S157_n(s.tails, 0, 10, 0)), level: Math.round(S157_n(s.level, 1, 999, 1)), name: S157_txt(s.name, 24) };
}
function S157_newRec() {
  return { v: 1, state: "none", pend: null, former: null, restore: null, history: [], dawn: { eligible: false, stage: 0, at: 0, log: [] },
    cine: { seen: true, at: 0 }, n: { commits: 0, sacrifices: 0, restores: 0 }, tx: {}, txo: [] };
}
function S157_fix(r) {
  const N = S157_newRec();
  if (!r || typeof r !== "object") return N;
  for (const k of Object.keys(N)) if (r[k] === undefined || (N[k] !== null && (typeof r[k] !== typeof N[k] || Array.isArray(r[k]) !== Array.isArray(N[k])))) r[k] = N[k];
  if (!["none", "pending", "sacrificed", "restored"].includes(r.state)) r.state = "none";
  if (r.state === "pending" && !(r.pend && S157_beastOk(r.pend.beast))) { r.state = "none"; r.pend = null; }
  if (r.state === "sacrificed" && !(r.former && S157_beastOk(r.former.beast))) r.state = "none";
  if (r.former && !S157_beastOk(r.former.beast)) r.former = null;
  r.dawn.stage = Math.round(S157_n(r.dawn.stage, 0, S157_DAWN_FINAL, 0)); r.dawn.eligible = r.dawn.eligible === true;
  if (!Array.isArray(r.dawn.log)) r.dawn.log = [];
  if (r.history.length > S157_HIST_MAX) r.history.splice(0, r.history.length - S157_HIST_MAX);
  if (!r.tx || typeof r.tx !== "object" || Array.isArray(r.tx)) r.tx = {};
  return r;
}
// the public view every answer carries as `me`
function S157_view(r) {
  r = S157_fix(r);
  const f = r.former, sac = r.state === "sacrificed";
  return {
    state: r.state,
    beast: r.state === "pending" ? r.pend.beast : null,
    until: r.state === "pending" ? r.pend.at + S157_MAX_MS : 0,
    former: f ? { beast: f.beast, name: (S157_BEASTS[f.beast] || {}).name || f.beast, at: f.at } : null,
    vessel: sac,                                        // true: the vessel is empty, no beast may be sealed
    designation: sac ? S157_DESIGNATION : "",
    title: f ? S157_TITLE : "",
    dawn: { eligible: r.dawn.eligible, stage: r.dawn.stage, name: S157_DAWN[r.dawn.stage] },
    cine: sac && !r.cine.seen ? { beast: f.beast, snap: f.snap } : null, // the farewell still owed (disconnect / reload)
    restore: r.restore && !r.restore.acked ? { beast: r.restore.beast, snap: r.restore.snap, by: r.restore.by } : null,
    sacrifices: r.n.sacrifices | 0,
  };
}
// -- core157 end --
// -- core158 begin --
// up158 Project: Second Dawn core: the same text runs in the client (m216/dawn158.js) and the server (srv204). Rules only, no I/O.
// It builds on the up157 core (S157_BEASTS, S157_DAWN, S157_DAWN_FINAL), which sits before it on both sides.
const D158_VERSION = "d158.1";
const D158_TITLE = "Second Dawn";                 // the title (spec §9)
const D158_ACH = "Beast Reborn";                  // the resurrection achievement
const D158_EMBLEM = { s: "sun", g: "dawn", c: ["#ffcf6a", "#3a1a2a"] }; // profile emblem: a rising sun over two joined hands
const D158_AURA = "dawnflare";                    // the exclusive cosmetic aura
const D158_R = 24;                                // how close (world units) a site objective must be done
const D158_RH = 14;                               // a hidden relic spot needs you closer
const D158_SLACK = 0.9;                           // timed objectives: the server accepts 90% of the minimum (clock jitter)
// Sites: real world coordinates (village centres from village140_rules / discovery147: leaf 0,0 · sand -1620,1460 ·
// mist 1660,540 · cloud 260,-1880 · stone -1760,-1120). Original names only.
const D158_SITES = {
  lantern: { n: "Ashen Lantern Teahouse", v: "leaf", x: 60, z: 40 },
  archive: { n: "Sealed Archive Vault", v: "leaf", x: -120, z: 150 },
  rainstudy: { n: "Rain Shrine Study", v: "mist", x: 1750, z: 480 },
  quarry: { n: "Quarry Shrine Workshop", v: "stone", x: -1680, z: -1050 },
  crater_a: { n: "Hollow Crater: scorched ring", v: "leaf", x: 420, z: -300 },
  crater_b: { n: "Hollow Crater: broken seal stones", v: "leaf", x: 452, z: -262 },
  crater_c: { n: "Hollow Crater: the still pool", v: "leaf", x: 392, z: -258 },
  glade_1: { n: "Hollow Cedar Glade: first wisp", v: "leaf", x: -480, z: 330 },
  glade_2: { n: "Hollow Cedar Glade: second wisp", v: "leaf", x: -540, z: 390 },
  glade_3: { n: "Hollow Cedar Glade: the old stump", v: "leaf", x: -470, z: 430 },
  flats: { n: "Glass Flats", v: "sand", x: -2000, z: 1580 },
  grove: { n: "Drowned Grove", v: "mist", x: 1980, z: 800 },
  scar: { n: "Lightning Scar", v: "cloud", x: 590, z: -2030 },
  fault: { n: "Sleeping Fault", v: "stone", x: -2060, z: -1380 },
  tower: { n: "Ruined Watchtower", v: "leaf", x: 830, z: 270, hide: { x: 868, z: 232 } },
  pier: { n: "Sunken Bell Pier", v: "mist", x: 1600, z: 840, hide: { x: 1572, z: 884 } },
  roots: { n: "Old Root Hollow", v: "stone", x: -880, z: -560, hide: { x: -918, z: -530 } },
  peak: { n: "Mirror Peak", v: "cloud", x: 0, z: -1680, hide: { x: 36, z: -1712 } },
  shrine: { n: "Shrine of the Second Dawn", v: "leaf", x: -700, z: 700 },
};
// Echo pool (Q4): three of these are picked per player and per run from the seed (randomised memory encounters).
const D158_ECHO = [[-260, -220], [300, 380], [-1400, 1200], [-1850, 1700], [1450, 300], [1900, 650], [500, -1650], [100, -2100], [-1500, -900], [-1950, -1250], [-300, 900], [1100, -600]];
// Objectives in order. k: talk (be there), site (be there), hidden (be at the hidden spot), puzzle (be there + the right
// answer), timed (begin, then done after ms), echo (be at your echo point), choice (any answer from the list), reunion.
// p: puzzle type for the answer generator. s: site. ms: minimum time between begin and done.
const D158_Q = [
  null,
  { id: "q1", name: "The Empty Vessel", o: [
    { id: "q1_keeper", k: "talk", s: "lantern" },
    { id: "q1_records", k: "puzzle", s: "archive", p: "order3" },
    { id: "q1_scholar", k: "talk", s: "rainstudy" },
    { id: "q1_stonereader", k: "talk", s: "quarry" },
    { id: "q1_ring", k: "site", s: "crater_a" },
    { id: "q1_stones", k: "site", s: "crater_b" },
    { id: "q1_pool", k: "puzzle", s: "crater_c", p: "pick3" },
    { id: "q1_possible", k: "talk", s: "lantern" } ] },
  { id: "q2", name: "Forgotten Chakra", o: [
    { id: "q2_wisp1", k: "site", s: "glade_1" },
    { id: "q2_wisp2", k: "site", s: "glade_2" },
    { id: "q2_stump", k: "puzzle", s: "glade_3", p: "pick3" },
    { id: "q2_mirage", k: "puzzle", s: "flats", p: "dial12" },
    { id: "q2_song", k: "puzzle", s: "grove", p: "notes5" },
    { id: "q2_storm", k: "timed", s: "scar", ms: 20000 },
    { id: "q2_fault", k: "puzzle", s: "fault", p: "rings3" } ] },
  { id: "q3", name: "The Ancient Relics", o: [
    { id: "q3_lantern_find", k: "hidden", s: "tower" },
    { id: "q3_lantern_guard", k: "timed", s: "tower", ms: 20000 },
    { id: "q3_lantern_take", k: "puzzle", s: "tower", p: "rings3" },
    { id: "q3_bell_find", k: "hidden", s: "pier" },
    { id: "q3_bell_guard", k: "timed", s: "pier", ms: 20000 },
    { id: "q3_bell_take", k: "puzzle", s: "pier", p: "notes5" },
    { id: "q3_seal_find", k: "hidden", s: "roots" },
    { id: "q3_seal_guard", k: "timed", s: "roots", ms: 20000 },
    { id: "q3_seal_take", k: "puzzle", s: "roots", p: "order3" },
    { id: "q3_mirror_find", k: "hidden", s: "peak" },
    { id: "q3_mirror_guard", k: "timed", s: "peak", ms: 20000 },
    { id: "q3_mirror_take", k: "puzzle", s: "peak", p: "dial12" } ] },
  { id: "q4", name: "The Beast's Echo", o: [
    { id: "q4_echo1", k: "echo", e: 0 }, { id: "q4_mem1", k: "puzzle", e: 0, p: "pick3" },
    { id: "q4_echo2", k: "echo", e: 1 }, { id: "q4_mem2", k: "puzzle", e: 1, p: "pick3" },
    { id: "q4_echo3", k: "echo", e: 2 }, { id: "q4_mem3", k: "puzzle", e: 2, p: "pick3" } ] },
  { id: "q5", name: "The Resurrection Ritual", o: [
    { id: "q5_unlock", k: "puzzle", s: "shrine", p: "order4" },
    { id: "q5_realm", k: "talk", s: "shrine" },
    { id: "q5_nodes", k: "timed", s: "shrine", ms: 20000 },
    { id: "q5_relics", k: "timed", s: "shrine", ms: 12000 },
    { id: "q5_trial", k: "timed", s: "shrine", ms: 45000 } ] },
  { id: "q6", name: "The Reunion", o: [
    { id: "q6_call", k: "talk", s: "shrine" },
    { id: "q6_reunion", k: "reunion", s: "shrine" } ] },
];
const D158_KINDS_AT = ["talk", "site", "hidden", "puzzle", "timed", "echo", "reunion"];
function D158_hash(s) { let h = 2166136261 >>> 0; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
function D158_rng(seed) { let s = (seed >>> 0) || 1; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
function D158_perm(seed, id, n) { const R = D158_rng(D158_hash(seed + ":" + id)), a = []; for (let i = 0; i < n; i++) a.push(i); for (let i = n - 1; i > 0; i--) { const j = (R() * (i + 1)) | 0; const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
// the right answer of a puzzle for this player's run (the client draws the clue from the same numbers)
function D158_answer(seed, id) {
  const o = D158_obj(id); if (!o || o.k !== "puzzle") return null; const R = D158_rng(D158_hash(seed + "#" + id));
  if (o.p === "order3" || o.p === "order4") return D158_perm(seed, id, o.p === "order3" ? 3 : 4).join("");
  if (o.p === "pick3") return String((R() * 3) | 0);
  if (o.p === "dial12") return String(1 + ((R() * 12) | 0));
  if (o.p === "notes5") { let s = ""; for (let i = 0; i < 5; i++) s += (R() * 4) | 0; return s; }
  if (o.p === "rings3") { let s = ""; for (let i = 0; i < 3; i++) s += (R() * 6) | 0; return s; }
  return null;
}
function D158_obj(id) { for (let q = 1; q < D158_Q.length; q++) for (const o of D158_Q[q].o) if (o.id === id) return o; return null; }
function D158_qOf(id) { for (let q = 1; q < D158_Q.length; q++) for (const o of D158_Q[q].o) if (o.id === id) return q; return 0; }
// the three echo points of this run
function D158_echoes(seed) { return D158_perm(seed, "echo", D158_ECHO.length).slice(0, 3).map((i) => ({ x: D158_ECHO[i][0], z: D158_ECHO[i][1] })); }
// where an objective must be done: { x, z, r } or null (choice-only objectives)
function D158_where(seed, o) {
  if (!o) return null;
  if (o.k === "echo" || (o.e != null)) { const e = D158_echoes(seed)[o.e | 0]; return { x: e.x, z: e.z, r: D158_R }; }
  const s = D158_SITES[o.s]; if (!s) return null;
  if (o.k === "hidden") return { x: s.hide.x, z: s.hide.z, r: D158_RH };
  if (s.hide && /_take$|_guard$/.test(o.id)) return { x: s.hide.x, z: s.hide.z, r: D158_R };
  return { x: s.x, z: s.z, r: D158_R };
}
function D158_near(w, x, z) { if (!w) return true; x = +x; z = +z; if (!isFinite(x) || !isFinite(z)) return false; return Math.hypot(x - w.x, z - w.z) <= w.r; }
// the next objective of the current quest (stage s = quests finished, 0..5), or null when the quest is complete
function D158_next(stage, done) { const Q = D158_Q[stage + 1]; if (!Q) return null; for (const o of Q.o) if (!done.includes(o.id)) return o; return null; }
// how close the bond was when the beast was given up (from the up157 snapshot): 0 distant, 1 steady, 2 deep
function D158_bond(snap) { snap = snap || {}; const v = (+snap.trust || 0) * 0.6 + (+snap.sync || 0) * 0.4; return v >= 70 ? 2 : v >= 35 ? 1 : 0; }
// -- core158 end --
/* ---------------- content: NPCs, places, lines (original names and text only; client side, not security relevant) */
export const NPC = {
  keeper: { n: "Old Keeper Hoshibe", r: "Ashen Lantern Teahouse" },
  archivist: { n: "Archivist Tamaru", r: "Sealed Archive Vault" },
  scholar: { n: "Rain Scholar Ishiko", r: "Rain Shrine Study" },
  stone: { n: "Stone Reader Gendo", r: "Quarry Shrine Workshop" },
  warden: { n: "Shrine Warden Asahi", r: "Shrine of the Second Dawn" },
};
// per objective: title, where-hint, and what happens there. who = speaker key; lines = [speaker, text]; "P" = you, "N" = narration
export const OBJ = {
  q1_keeper: { t: "Speak with the lantern keeper", h: "Ashen Lantern Teahouse, the Leaf", who: "keeper", lines: [
    ["keeper", "You walk like someone carrying an empty jar. Sit. The tea is old, like me."],
    ["P", "My partner gave everything in Baryon Mode. There is nothing left inside me."],
    ["keeper", "Nothing? Hm. When a lantern goes out, the wick still remembers the flame. People forget that."],
    ["keeper", "My grandmother kept records of vessels who lost their beasts. They sealed them in the Archive Vault under the Leaf. Go and read them."]] },
  q1_records: { t: "Open the sealed records", h: "Sealed Archive Vault, the Leaf", pz: { title: "The Record Seals", intro: "Three record tablets lie in a locked case. The case opens only if you press their seals in the order they were written.", sym: ["Ember Tablet", "Tide Tablet", "Stone Tablet"] },
    after: [["N", "The case sighs open. Inside: names of vessels, dates, and one line repeated in three hands: \"the chakra is not gone, only scattered.\""]] },
  q1_scholar: { t: "Consult the rain scholar", h: "Rain Shrine Study, the Mist", who: "scholar", lines: [
    ["scholar", "Scattered, yes. A beast's chakra is too large to vanish. When the bond breaks it falls apart like rain on a lake."],
    ["scholar", "Each drop sinks where it was strongest. Old battlefields. Places of storms. The roots of the world."],
    ["P", "Then it can be gathered?"],
    ["scholar", "Gathered, perhaps. Called back, I do not know. Ask the stone reader in the Stone village. He reads what the earth remembers."]] },
  q1_stonereader: { t: "Ask the stone reader", h: "Quarry Shrine Workshop, the Stone", who: "stone", lines: [
    ["stone", "Sit on that slab. No, the other one. That one bites."],
    ["stone", "The earth felt your beast leave. There is a crater east of the Leaf where the old seal broke long ago. The ground there still hums."],
    ["stone", "Read the crater: the scorched ring, the broken seal stones, the still pool. If the pool answers you, there is a road back."]] },
  q1_ring: { t: "Read the scorched ring", h: "Hollow Crater, east of the Leaf", site: [["N", "The scorch marks spiral inward, not outward. Something was pulled into this place, not thrown out of it."]] },
  q1_stones: { t: "Read the broken seal stones", h: "Hollow Crater, east of the Leaf", site: [["N", "The seal stones are cracked from the inside. Whatever slept here broke free, and the stones still hold its warmth."]] },
  q1_pool: { t: "Ask the still pool", h: "Hollow Crater, east of the Leaf", pz: { title: "The Still Pool", intro: "The pool shows three reflections. Only one of them is true.", opts: ["A reflection with a cold, empty sky", "A reflection where you stand alone in shallow water", "A reflection where a great shadow stands behind you"],
      clue: ["The keeper said the wick remembers. Look for the reflection that has forgotten nothing, not even the dark.", "The scholar said the chakra sank where the bond was strongest. Look for where you once met your partner.", "The stone reader said the earth remembers what left it. Look for what is still standing behind you."] },
    after: [["N", "The true reflection ripples, and for a heartbeat you hear breathing that is not yours."]] },
  q1_possible: { t: "Return to the lantern keeper", h: "Ashen Lantern Teahouse, the Leaf", who: "keeper", lines: [
    ["P", "The pool answered. Something is still out there."],
    ["keeper", "Then the wick remembers. Good. It will not be easy, and it will not be quick."],
    ["keeper", "Find the chakra where it fell. In the cedar glade west of here the air glows at night. Start there."]] },
  q2_wisp1: { t: "Follow the first wisp", h: "Hollow Cedar Glade, west of the Leaf", site: [["N", "A wisp of warm light drifts between the cedars and settles into your palm. It feels like a voice you almost remember."]] },
  q2_wisp2: { t: "Follow the second wisp", h: "Hollow Cedar Glade, west of the Leaf", site: [["N", "The second wisp circles you twice, then leads deeper into the glade toward an old stump."]] },
  q2_stump: { t: "Wake the old stump", h: "Hollow Cedar Glade, west of the Leaf", pz: { title: "The Old Stump", intro: "Three hollows in the stump. The wisps hover over one of them.", opts: ["The hollow facing the rising sun", "The hollow under the oldest root", "The hollow filled with rainwater"],
      clue: ["The wisps lean toward the east, where morning comes.", "The wisps sink low, toward the deepest root.", "The wisps flicker over something that reflects them."] },
    after: [["N", "A thread of chakra rises from the hollow. It points far away: toward the desert, the mist, the storm and the stone."]] },
  q2_mirage: { t: "Still the mirage on the Glass Flats", h: "Glass Flats, beyond the Sand village", pz: { title: "The Sun Dial of the Flats", intro: "A sun dial of fused glass, marked 1 to 12. The heat mirage only stops at the right hour.", dial: 1 },
    after: [["N", "The mirage freezes into a shape of glass. Inside, a spark of chakra glows. It slides into you."]] },
  q2_song: { t: "Sing back the Drowned Grove", h: "Drowned Grove, beyond the Mist village", pz: { title: "The Drowned Bells", intro: "Four bells hang from the drowned trees. The grove hums a melody once. Ring it back.", bells: 1 },
    after: [["N", "The water stills. Chakra rises from the roots like mist and wraps around your wrist."]] },
  q2_storm: { t: "Catch the strikes at the Lightning Scar", h: "Lightning Scar, beyond the Cloud village", g: { name: "The Storm Above the Scar", verb: "Catch the strikes", sub: "Stay inside the scar. Answer each strike with the sigil it shows." },
    after: [["N", "The last strike does not burn. It sinks into you, and your chest feels a little less empty."]] },
  q2_fault: { t: "Turn the Sleeping Fault", h: "Sleeping Fault, beyond the Stone village", pz: { title: "The Fault Rings", intro: "Three stone rings around a crack in the earth. Notches carved beside them show how far each must turn.", rings: 1 },
    after: [["N", "The ground breathes out. The last of the scattered chakra comes home to you. It is enough to call with, but not enough to carry."]] },
  q3_lantern_find: { t: "Find the Ember Lantern", h: "Ruined Watchtower, east of the Leaf", hid: "The relic is hidden near the watchtower. Feel for its warmth.", site: [["N", "Under a fallen beam: a lantern with no wick, burning anyway."]] },
  q3_lantern_guard: { t: "Defeat the Watchtower Sentinel", h: "Ruined Watchtower", g: { name: "Watchtower Sentinel", verb: "Hold the tower", sub: "The sentinel wakes when the lantern moves. Answer its strikes." } },
  q3_lantern_take: { t: "Unlock the lantern's cage", h: "Ruined Watchtower", pz: { title: "The Lantern Cage", intro: "The cage has three turning rings. Notches on the beams show their marks.", rings: 1 }, after: [["N", "The Ember Lantern is yours. It warms your hands like an old friend."]] },
  q3_bell_find: { t: "Find the Tide Bell", h: "Sunken Bell Pier, the Mist", hid: "The bell is under the pier somewhere. Listen for it.", site: [["N", "A bell green with age, wedged between two pilings, ringing on its own."]] },
  q3_bell_guard: { t: "Defeat the Bell Warden", h: "Sunken Bell Pier", g: { name: "Bell Warden of the Deep", verb: "Hold the pier", sub: "The warden rises from the water. Answer its strikes." } },
  q3_bell_take: { t: "Quiet the Tide Bell", h: "Sunken Bell Pier", pz: { title: "The Tide Bell", intro: "The bell will only come loose if you ring its four voices in its own song.", bells: 1 }, after: [["N", "The bell falls silent and comes free. It hums against your palm."]] },
  q3_seal_find: { t: "Find the Root Seal", h: "Old Root Hollow, toward the Stone", hid: "The seal is buried among the roots. The ground is warmer near it.", site: [["N", "Between the roots: a stone disc carved with a closed eye."]] },
  q3_seal_guard: { t: "Defeat the Root Golem", h: "Old Root Hollow", g: { name: "Root Golem", verb: "Hold the hollow", sub: "The roots stand up. Answer the golem's strikes." } },
  q3_seal_take: { t: "Break the Root Seal free", h: "Old Root Hollow", pz: { title: "The Root Seal", intro: "Three roots hold the seal. Cut their bindings in the order they grew.", sym: ["Thick Root", "Twisted Root", "Young Root"] }, after: [["N", "The Root Seal is yours. Its carved eye opens a crack."]] },
  q3_mirror_find: { t: "Find the Dawn Mirror", h: "Mirror Peak, the Cloud", hid: "The mirror is somewhere on the peak. Look for where the light bends.", site: [["N", "A round mirror set into the rock, facing east, showing a sunrise that has not happened yet."]] },
  q3_mirror_guard: { t: "Defeat the Mirror Wraith", h: "Mirror Peak", g: { name: "Mirror Wraith", verb: "Hold the peak", sub: "Your own reflection steps out and attacks. Answer its strikes." } },
  q3_mirror_take: { t: "Align the Dawn Mirror", h: "Mirror Peak", pz: { title: "The Dawn Mirror", intro: "The mirror turns on a dial marked 1 to 12. Point it at the right hour.", dial: 1 }, after: [["N", "All four relics are yours: lantern, bell, seal and mirror. Something is listening now."]] },
  q4_echo1: { t: "Reach the first echo", h: "Somewhere in the world (follow the compass)", echo: 0 },
  q4_mem1: { t: "Remember truly (first echo)", h: "At the first echo", mem: 0 },
  q4_echo2: { t: "Reach the second echo", h: "Somewhere in the world (follow the compass)", echo: 1 },
  q4_mem2: { t: "Remember truly (second echo)", h: "At the second echo", mem: 1 },
  q4_echo3: { t: "Reach the third echo", h: "Somewhere in the world (follow the compass)", echo: 2 },
  q4_mem3: { t: "Remember truly (third echo)", h: "At the third echo", mem: 2 },
  q5_unlock: { t: "Open the Shrine of the Second Dawn", h: "Shrine of the Second Dawn, northwest of the Leaf", pz: { title: "The Four Relic Doors", intro: "Four doors, four relic marks. Set the relics in the order the warden's inscription gives.", sym: ["Ember Lantern", "Tide Bell", "Root Seal", "Dawn Mirror"] },
    after: [["warden", "You carry all four. Then you are the one I was told to wait for. I am Asahi. Come in."]] },
  q5_realm: { t: "Enter the beast realm", h: "Shrine of the Second Dawn", who: "warden", lines: [
    ["warden", "The shrine stands where the beast realm is thinnest. Close your eyes. Walk into the water."],
    ["N", "Cold, shallow water. A sky with no sun. Far off, something enormous turns its head."],
    ["warden", "Your partner is there, but only as an echo of an echo. The ritual will give it a body again, if you can hold it open."]] },
  q5_nodes: { t: "Light the ritual nodes", h: "Shrine of the Second Dawn", g: { name: "The Ritual Nodes", verb: "Light the nodes", sub: "Feed chakra into each node as it flickers. Do not let them go dark." } },
  q5_relics: { t: "Set the relics into the circle", h: "Shrine of the Second Dawn", g: { name: "The Relic Circle", verb: "Hold the circle", sub: "The relics pull against each other. Keep them steady." } },
  q5_trial: { t: "Survive the Trial of the Dawn Guardian", h: "Shrine of the Second Dawn", g: { name: "Guardian of the Second Dawn", verb: "Endure the trial", sub: "The guardian tests whether you deserve your partner back. Do not falter.", hard: 1 },
    after: [["warden", "It is done. The door is open. Go. Call your partner by name, and see if it answers."]] },
  q6_call: { t: "Call your partner", h: "Shrine of the Second Dawn", call: 1 },
  q6_reunion: { t: "The Reunion", h: "Shrine of the Second Dawn", reunion: 1 },
};
// the twelve hour names of the dials (traditional hour animals)
export const HOURS = ["Rat", "Ox", "Tiger", "Hare", "Dragon", "Snake", "Horse", "Goat", "Monkey", "Rooster", "Dog", "Boar"];
export const BELLS = ["low", "deep", "bright", "high"];
// per beast: three true memories (the echoes), the call, the reunion lines. Every line is original. B = the beast, P = you.
export const BEAST = {
  ninetails: { mem: ["The first time you screamed at the cage, and the cage screamed back.", "The night you shared your last rice ball with the bars, just to be stubborn.", "The fire that answered when you finally asked instead of demanding."],
    call: ["B", "...you again. I told you to keep walking forward."], callBond: ["B", "Of course it is you. Who else would chase a fox through death?"],
    re: [["B", "You walked all the way to the edge of the world for a beast who told you to let go."], ["P", "You told me to keep walking forward. This was forward."],
      ["B", "Ha. You twisted my own words. You always did."], ["B", "I felt every relic you lifted. Every bell. Every storm. I felt you looking for me."],
      ["P", "Come back. Not as a prisoner. As my partner."], ["B", "Then hold out your fist, and this time I will not let go first."]] },
  onetail: { mem: ["The long nights on the dunes, arguing until the sun came up.", "The sandstorm you walked through backwards so I could see the stars.", "The time you fell asleep mid-sentence and I finished the argument alone."],
    call: ["B", "Is that you? It's too quiet here without you shouting."], callBond: ["B", "I knew it. I knew you would not let the desert forget."],
    re: [["B", "You came. Through all that quiet, you came."], ["P", "I said I wouldn't argue. I didn't say I wouldn't come back for you."],
      ["B", "Clever. I taught you that."], ["B", "The sand kept your footsteps. I counted every one."],
      ["P", "Shelter me again. I'll shelter you."], ["B", "Then let the desert remember this too. Fist, partner."]] },
  twotails: { mem: ["The first flame I threw to frighten you, and how you did not step back.", "The rooftop chase at midnight, both of us laughing.", "The way you warmed your hands on my fire on the coldest night."],
    call: ["B", "Little spark? You found your way into the dark?"], callBond: ["B", "I would know that stubborn heartbeat anywhere."],
    re: [["B", "I landed on my feet after all. Because you caught me."], ["P", "You caught me every time. My turn."],
      ["B", "You are brighter than when I left you. Did you burn for both of us?"], ["B", "I watched you through every storm. Very reckless. Very proud of you."],
      ["P", "Burn with me again."], ["B", "Paw to hand, little spark. Let us be dangerous together."]] },
  threetails: { mem: ["The deep water I carried you through when you did not even notice.", "The storm you charged into while I pulled my shell over us.", "The quiet morning you finally said thank you, years too late."],
    call: ["B", "Slowly... slowly. Is that you, swimming toward me?"], callBond: ["B", "The tide told me you were coming. It never lies."],
    re: [["B", "You did not rush this. For once, you did not rush."], ["P", "You told me to slow down. I listened, finally."],
      ["B", "Then I have taught you everything a turtle can."], ["B", "Every relic was heavy. You carried them anyway. Now I can carry you again."],
      ["P", "Swim with me."], ["B", "Rest your hand against mine. This time we both swim on."]] },
  fourtails: { mem: ["Every time you were knocked down and the lava in your chest rose up again.", "The mountain we hit together until it finally moved.", "The shouting lessons on the ridge, until your voice was louder than mine."],
    call: ["B", "Who's that knocking? Hit harder, I can barely hear you."], callBond: ["B", "Ha! I knew you'd get back up. You always get back up."],
    re: [["B", "Look at you. Knocked down to nothing, and still standing at my door."], ["P", "You trained it into me."],
      ["B", "I trained the getting up. The coming back, that was all you."], ["B", "Mountains don't move unless something hits them hard enough. You hit death hard enough."],
      ["P", "Then stand with me again."], ["B", "Fist. Now. A proper one. Like I taught you."]] },
  fivetails: { mem: ["The thousand roads we ran without once slowing our stride.", "The night I lent you steam, and you lent me your stubbornness.", "The finish line in the rain that neither of us wanted to cross first."],
    call: ["B", "I hear running. Are those your feet?"], callBond: ["B", "You ran all the way here. Of course you did."],
    re: [["B", "You kept your promise. You kept running."], ["P", "I ran toward the only thing worth it."],
      ["B", "Then the race is not over. It was only resting."], ["B", "Glass flats, drowned groves, storm and stone. You ran every road for me."],
      ["P", "Run with me again."], ["B", "Raise your hand. We finish this race together, and then we start another."]] },
  sixtails: { mem: ["The summer you believed bubbles pop if you cry on them.", "The cuts I healed, and the thing in me you healed without knowing.", "The soft rain on the lake, when you said nothing gentle ever ends."],
    call: ["B", "Don't cry. Bubbles pop, remember?"], callBond: ["B", "You remembered me so gently that I could find my way back."],
    re: [["B", "I told you nothing gentle ever truly ends."], ["P", "I didn't believe you. I came to check."],
      ["B", "So sweet. You believed me about the bubbles for a whole summer."], ["B", "I felt you carry me all this way, softly, like I asked."],
      ["P", "Stay. Please."], ["B", "Touch my hand, softly. There. This time I stay."]] },
  seventails: { mem: ["The first time I lifted you off the ground and you laughed instead of screaming.", "The day we flew so high the clouds were below us.", "The way you always looked up first and worried later."],
    call: ["B", "Is somebody looking up? I can feel somebody looking up."], callBond: ["B", "You! You flew all the way up here without me?"],
    re: [["B", "You learned to fly without me. I said you would."], ["P", "I only flew to come and get you."],
      ["B", "Ha! The best reason there is."], ["B", "I watched you climb Mirror Peak. Very high. Not quite as high as me."],
      ["P", "Fly with me again."], ["B", "Wing to hand, little friend. Higher than ever."]] },
  eighttails: { mem: ["The terrible drumming on my horns when you could not sleep.", "The storm we kept time through, your heart and mine.", "The tide that matched our rhythm one long, slow night."],
    call: ["B", "Listen... a rhythm. Faint. Is that your heart?"], callBond: ["B", "That beat. Still terrible. Still the best song I know."],
    re: [["B", "The song did not end. You kept the beat, like you promised."], ["P", "I didn't forget a single note."],
      ["B", "I heard you ringing the bells across the world. Out of tune, but loud."], ["B", "A song only ends when the last one listening forgets. You never did."],
      ["P", "Play it with me again."], ["B", "Fist to fist, strong and steady. That is the first note of the next song."]] },
  tentails: { mem: ["The hunger and memory I was before you gave me a name I could stand.", "The whole world seen through your eyes, smaller and kinder than I recalled.", "The puddle you called ours, when I thought I was only ending."],
    call: ["B", "Vessel. You call the oldest chakra back. Do you know what you ask?"], callBond: ["B", "You. The youngest heart. You came back for the oldest one."],
    re: [["B", "I am older than every mountain. No one has ever come back for me."], ["P", "Then I'm the first."],
      ["B", "You are. I will remember it longer than the mountains last."], ["B", "Four relics, three echoes, one ritual. You built a road through death with your own hands."],
      ["P", "Keep watching the world with me."], ["B", "Your hand, vessel. Let the oldest chakra and the youngest heart begin again."]] },
};
// one extra line from the beast by how close the bond was when it was given up (0 distant, 1 steady, 2 deep)
export const BOND_LINE = ["We were not close, you and I. And still you came. That means more than you know.",
  "We were good together. I think we can be better.", "We were one heartbeat. Now it beats again."];
export const ECHO_TXT = ["The world blurs. For a moment you stand somewhere you once stood with your partner.", "The air smells of a day you lived together. A memory waits for you to choose it.", "The last echo is faint. If you choose wrong, it will fade."];

/* ---------------- state */
export const stats = { calls: 0, errors: 0, lastErr: "", srvNo: {}, done: 0, wrong: 0, begins: 0, fails: 0, cines: 0, skips: 0, rewards: 0, wraps: {}, npcs: 0, runs: 0 };
export const S = { ok: false, live: false, owner: false, v: "", nextFetch: 0, busy: null, me: null };
export const L = { ui: null, cine: null, enc: null, inPrev: null, lock: 0, track: null, aura: null, npc: {}, guard: null, near: null, sent: false, told: {}, padA: false, padB: false, skew: 0, hudT: 0, lastBan: "" };
function err(e) { stats.errors++; try { stats.lastErr = String(e && e.message || e).slice(0, 200); } catch (x) {} }
function ls(k) { try { return W.localStorage ? W.localStorage.getItem(k) : null; } catch (e) { return null; } }
export function killed() { if (W.__slDawn158 === false) return true; const v = ls("slDawn158"); return v === "0" || v === "off"; }
const F173 = (function () { try { return W.__slFreeze173 !== false && !(W.localStorage && W.localStorage.getItem("slFreeze173") === "0"); } catch (e) { return true; } })(); // up173f freeze fix
const Z173 = { f: F173, idle: 0, busy: 0, probes: 0 }; stats.f173 = Z173; let kc173 = null, kcT173 = 0, pinsHit173 = false; const PS173 = new WeakSet();
function killedC() { if (!F173) return killed(); if (W.__slDawn158 === false) return true; const t = Date.now(); if (kc173 === null || t - kcT173 > 1000 || t < kcT173) { kcT173 = t; kc173 = killed(); } return kc173; }
function pinsHas173(f) { // our wrapper is somewhere under f? (wrappers above that don't keep the hg chain hide it)
  if (PS173.has(f)) return true; Z173.probes++; pinsHit173 = false; try { f(); } catch (e) {} if (pinsHit173) { PS173.add(f); return true; } return false; }
export function active() { return !killed() && S.ok && (S.live || S.owner); }
const SLg = () => W.SL || null;
const game = () => { const s = SLg(); return (s && s.game) || W.__SL2game || null; };
const player = () => { const g = game(); return (g && g.player) || null; };
const ctx = () => { try { return W.__SL2cctx ? W.__SL2cctx() : null; } catch (e) { return null; } };
const now = () => Date.now();
const d = () => (typeof document !== "undefined" ? document : null);
function toast(text, kind) { try { const c = ctx(); if (c && c.bus && c.bus.emit) { c.bus.emit("toast", { text, kind: kind || "info" }); return; } if (W.SL && W.SL.hud && W.SL.hud.toast) W.SL.hud.toast(text); } catch (e) {} }
function profile() { const g = game(); return (g && g.powers && g.powers.p) || (W.SL && W.SL.profile) || null; }
function save() { try { if (typeof W.__SL2saveProfile === "function") W.__SL2saveProfile(); else if (W.SL && typeof W.SL.saveNow === "function") W.SL.saveNow(!1); } catch (e) { err(e); } }
function pos() { const p = player(); return p && p.pos ? { x: +p.pos.x || 0, z: +p.pos.z || 0 } : null; }
const beastName = (b) => (S157_BEASTS[b] || {}).name || "your partner";

/* ---------------- server */
function base() { const b = W.SL_SERVER; return typeof b === "string" && /^https?:\/\//.test(b) ? b.replace(/\/+$/, "") : ""; }
export function rid() { let s = ""; const a = "abcdefghijklmnopqrstuvwxyz0123456789"; for (let i = 0; i < 16; i++) s += a[(Math.random() * 36) | 0]; return s; }
function jget(k) { try { return JSON.parse(ls(k) || "null"); } catch (e) { return null; } }
function creds() {
  const c = jget("shinobi_cloud_v1"); if (c && typeof c.code === "string" && typeof c.dev === "string") { const dd = jget("sl_eco_w"); return { cc: c.code, dev: c.dev, ...(dd && dd.wid ? { wid: dd.wid } : {}) }; }
  const dd = jget("sl_eco_w"); return dd && dd.wid && dd.wsec ? { wid: dd.wid, wsec: dd.wsec } : null;
}
function tok() { try { const s = W.sessionStorage; return s && (s.getItem("sl_m154_tok") || s.getItem("sl_l149_tok") || s.getItem("sl_l148_tok")); } catch (e) { return null; } }
export async function call(method, path, body) {
  const f = W.fetch || globalThis.fetch; if (typeof f !== "function" || !base()) return { s: 0, j: {} };
  const t = tok(), qs = t ? "?token=" + encodeURIComponent(t) : ""; stats.calls++;
  try { const r = await f.call(W, base() + path + qs, { method, headers: method === "POST" ? { "content-type": "application/json" } : undefined, body: method === "POST" ? JSON.stringify(body || {}) : undefined, cache: "no-store" });
    let j = null; try { j = await r.json(); } catch (e) {} return { s: r.status, j: j || {} }; } catch (e) { return { s: 0, j: {} }; }
}
export function take(j, s) {
  if (s !== 200 || !j || j.ok !== true || typeof j.v !== "string" || !/^d158\./.test(j.v)) { if (s !== 0 && s !== 429) { S.ok = false; S.live = false; S.owner = false; } return false; }
  S.ok = true; S.live = j.live === true; S.owner = j.owner === true; S.v = j.v;
  if (typeof j.now === "number") L.skew = j.now - now();
  if (j.me && typeof j.me === "object") S.me = j.me; else if (!S.live && !S.owner) S.me = null;
  return true;
}
export async function send(act, extra) {
  const c = creds(); if (!c) return { s: 0, j: {} };
  const r = await call("POST", "/api/d158/" + act, { ...c, ...(extra || {}), tx: (extra && extra.tx) || rid() });
  take(r.j, r.s); if (r.j && r.j.no) stats.srvNo[r.j.no] = (stats.srvNo[r.j.no] | 0) + 1; return r;
}
export async function refresh() {
  if (S.busy) await S.busy;
  const go = (async () => { const c = creds(); const r = c ? await call("POST", "/api/d158/state", { ...c }) : await call("GET", "/api/d158/state"); if (JSON.stringify(creds() || null) !== JSON.stringify(c || null)) return r; take(r.j, r.s); reconcile(); return r; })();
  S.busy = go; try { return await go; } finally { if (S.busy === go) S.busy = null; }
}
export const NO_TXT = { far: "You need to be right there", skip: "That comes later. Follow the current objective", wrong: "That isn't right. The seal resists you for a moment",
  cool: "The seal is still settling. Wait a moment", early: "The guardian isn't finished with you yet", begin: "The encounter was interrupted. Start it again",
  state: "Second Dawn isn't open for you", obj: "Unknown objective", kind: "That objective works another way", rate: "Too many requests, wait a moment", none: "Second Dawn isn't open for you",
  stage: "The ritual isn't ready", restore: "Your partner is returning, give it a moment", dawn: "The ritual faltered. Try again", reward: "Finish the questline first" };

/* ---------------- what is next */
export function curObj(me) {
  me = me || S.me; if (!me || !me.eligible) return null;
  if ((me.stage | 0) >= S157_DAWN_FINAL) return D158_obj("q6_reunion");
  return me.next ? D158_obj(me.next) : null;
}
// where the guide points: the site itself for a hidden relic (you search for the exact spot), else the place to be
export function guideAt(me, o) {
  if (!o) return null; const w = D158_where(me.seed, o); if (!w) return null;
  if (o.k === "hidden") { const s = D158_SITES[o.s]; return { x: s.x, z: s.z, r: w.r, hidden: true, exact: w }; }
  return w;
}
export function heat(dist) { return dist < 18 ? "burning hot" : dist < 30 ? "hot" : dist < 55 ? "warm" : dist < 90 ? "cool" : "cold"; }
export function placeName(o, me) { if (!o) return ""; if (o.s && D158_SITES[o.s]) return D158_SITES[o.s].n; if (o.e != null) return "Echo " + ((o.e | 0) + 1); return ""; }

/* ---------------- input lock (local only) */
function lockInput(on) {
  const s = SLg(), I = s && s.input; if (!I) return;
  if (on) { if (L.inPrev === null) L.inPrev = I.enabled !== false; I.enabled = false; }
  else if (L.inPrev !== null && !L.ui && !L.cine && !L.enc) { const back = L.inPrev; L.inPrev = null; I.enabled = back; } // still locked by another overlay: keep the saved value
}
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function padBtns() { const o = { a: false, b: false, x: false, y: false, up: false, down: false, left: false, right: false };
  try { const n = W.navigator, ps = n && n.getGamepads ? n.getGamepads() : []; for (const p of ps || []) if (p && p.connected !== false && p.buttons) { const B = (i) => !!(p.buttons[i] && p.buttons[i].pressed);
    o.a = B(0); o.b = B(1); o.x = B(2); o.y = B(3); o.up = B(12); o.down = B(13); o.left = B(14); o.right = B(15); return o; } } catch (e) {} return o; }

/* ---------------- modal UI: one at a time (dialogue, puzzle, panel) */
function closeUi() { const U = L.ui; if (!U) return; L.ui = null; try { U.el.remove(); } catch (e) {} try { U.onClose && U.onClose(); } catch (e) { err(e); } lockInput(false); }
function openUi(kind, html, o) {
  const D = d(); if (!D || !D.body) return null; if (L.ui) closeUi();
  const el = D.createElement("div"); el.className = "d158modal d158" + kind; el.setAttribute("role", "dialog"); el.innerHTML = html; D.body.appendChild(el);
  L.ui = { kind, el, ...(o || {}) }; if (kind !== "panel") lockInput(true); return L.ui;
}
// lines: [[speaker, text], ...]; speaker: an NPC key, "P" (you), "B" (the beast), "N" (narration)
export function speaker(k, beast) { if (k === "P") return (profile() || {}).name || "You"; if (k === "B") return beastName(beast); if (k === "N") return ""; return (NPC[k] || {}).n || ""; }
export function dialog(lines, beast, then) {
  lines = (lines || []).filter(Boolean); if (!lines.length) { then && then(); return null; }
  const U = openUi("dlg", `<div class="d158box"><b class="d158who"></b><p class="d158txt"></p><button type="button" class="d158next">Next</button></div>`);
  if (!U) { then && then(); return null; } U.i = -1; U.then = then;
  const show = () => { U.i++; if (U.i >= lines.length) { const t = U.then; U.then = null; closeUi(); t && t(); return; }
    const [k, t] = lines[U.i], nm = speaker(k, beast); U.el.querySelector(".d158who").textContent = nm; U.el.querySelector(".d158txt").textContent = t;
    U.el.classList.toggle("d158narr", k === "N"); U.el.querySelector(".d158next").textContent = U.i === lines.length - 1 ? "Continue" : "Next"; };
  U.next = show; U.el.querySelector(".d158next").addEventListener("click", show); show(); return U;
}

/* ---------------- puzzles (the clue comes from the same seeded numbers the server checks) */
function rng(seed, id) { return D158_rng(D158_hash(seed + "~" + id)); }
// order puzzles: each symbol carries a year in the twelve-animal cycle; press them oldest first
export function orderClue(seed, id, n) {
  const a = D158_answer(seed, id).split("").map(Number), R = rng(seed, id), ys = []; let y = (R() * 3) | 0;
  for (let k = 0; k < n; k++) { ys.push(y); y += 1 + ((R() * 3) | 0); } const out = []; for (let k = 0; k < n; k++) out[a[k]] = ys[k]; return out;   // year index per symbol
}
export function memHint(text) { const w = String(text).replace(/[.,!?]/g, "").split(/\s+/).filter((x) => x.length > 3); const R = D158_rng(D158_hash(text)); const i = (R() * Math.max(1, w.length - 2)) | 0; return w.slice(i, i + 2).join(" ").toLowerCase(); }
export function puzzleSpec(me, o) {
  const id = o.id, T = OBJ[id] || {}, pz = T.pz || {}, ans = D158_answer(me.seed, id);
  if (o.p === "order3" || o.p === "order4") { const n = o.p === "order3" ? 3 : 4, ys = orderClue(me.seed, id, n), sym = (pz.sym || []).slice(0, n);
    return { type: "order", n, sym, years: ys.map((y) => HOURS[y % 12] + (y >= 12 ? " (second cycle)" : "")), note: "The old cycle runs Rat, Ox, Tiger, Hare, Dragon, Snake, Horse, Goat, Monkey, Rooster, Dog, Boar. Press the seals oldest first." }; }
  if (o.p === "pick3") {
    if (o.e != null) { const b = me.beast, mem = (BEAST[b] || BEAST.ninetails).mem; return { type: "pick", opts: mem.slice(), clue: `The echo carries two words from that day: "${memHint(mem[+ans])}".`, intro: ECHO_TXT[o.e | 0] }; }
    return { type: "pick", opts: (pz.opts || []).slice(), clue: (pz.clue || [])[+ans] || "", intro: pz.intro };
  }
  if (o.p === "dial12") { const h = +ans; return { type: "dial", clue: `A carving at the base reads: "at the hour of the ${HOURS[h - 1]}". The dial is numbered from the Rat at 1.` }; }
  if (o.p === "notes5") return { type: "bells", song: ans.split("").map(Number) };
  if (o.p === "rings3") return { type: "rings", marks: ans.split("").map(Number) };
  return { type: "none" };
}
export function openPuzzle(me, o, submit) {
  const T = OBJ[o.id] || {}, pz = T.pz || {}, P = puzzleSpec(me, o); let body = "", val = [];
  if (P.type === "order") body = `<div class="d158grid">${P.sym.map((s, i) => `<button type="button" class="d158opt" data-i="${i}"><b>${esc(s)}</b><small>Sealed in the year of the ${esc(P.years[i])}</small></button>`).join("")}</div><p class="d158note">${esc(P.note)}</p><p class="d158got"></p>`;
  if (P.type === "pick") body = `${P.intro ? `<p>${esc(P.intro)}</p>` : ""}<p class="d158clue">${esc(P.clue)}</p><div class="d158list">${P.opts.map((s, i) => `<button type="button" class="d158opt" data-i="${i}">${esc(s)}</button>`).join("")}</div>`;
  if (P.type === "dial") body = `<p class="d158clue">${esc(P.clue)}</p><div class="d158dial">${Array.from({ length: 12 }, (_, i) => `<button type="button" class="d158opt" data-i="${i + 1}" style="--a:${i * 30}deg">${i + 1}</button>`).join("")}</div>`;
  if (P.type === "bells") body = `<p class="d158clue">Watch and listen. Then ring the five notes back.</p><div class="d158grid">${BELLS.map((b, i) => `<button type="button" class="d158opt d158bell" data-i="${i}">${esc(b)} bell</button>`).join("")}</div><button type="button" class="d158again">Hear it again</button><p class="d158got"></p>`;
  if (P.type === "rings") body = `<p class="d158clue">Carved notches beside each ring: ${P.marks.map((m, i) => `ring ${i + 1}: ${"●".repeat(m) || "none"}`).join(", ")}.</p><div class="d158rings">${[0, 1, 2].map((i) => `<button type="button" class="d158ring" data-i="${i}"><span>0</span></button>`).join("")}</div><button type="button" class="d158ok">Set the rings</button>`;
  const U = openUi("pz", `<div class="d158card"><div class="d158kick">${esc(OBJ[o.id] ? OBJ[o.id].t : "")}</div><h2>${esc(pz.title || "Puzzle")}</h2>${pz.intro && P.type !== "pick" ? `<p>${esc(pz.intro)}</p>` : ""}${body}<div class="d158row"><button type="button" class="d158no">Step back</button></div></div>`);
  if (!U) return null; U.P = P; U.val = val; U.fin = (a) => { closeUi(); submit(a); };
  U.el.querySelector(".d158no").addEventListener("click", () => closeUi());
  const got = U.el.querySelector(".d158got");
  if (P.type === "order" || P.type === "bells") {
    const need = P.type === "order" ? P.n : 5;
    U.el.querySelectorAll(".d158opt").forEach((b) => b.addEventListener("click", () => { const i = +b.dataset.i; if (P.type === "order" && val.includes(i)) return; val.push(i); if (P.type === "bells") ring(i, b);
      if (got) got.textContent = P.type === "order" ? val.map((k) => P.sym[k]).join(" → ") : val.map((k) => BELLS[k]).join(" · "); if (val.length >= need) U.fin(val.join("")); }));
    if (P.type === "bells") { const again = U.el.querySelector(".d158again"); const playSong = () => { val.length = 0; if (got) got.textContent = ""; P.song.forEach((k, j) => setTimeout(() => { if (L.ui === U) ring(k, U.el.querySelectorAll(".d158bell")[k]); }, 500 + j * 650)); }; again.addEventListener("click", playSong); playSong(); }
  }
  if (P.type === "pick" || P.type === "dial") U.el.querySelectorAll(".d158opt").forEach((b) => b.addEventListener("click", () => U.fin(String(b.dataset.i))));
  if (P.type === "rings") { const r = [0, 0, 0]; U.el.querySelectorAll(".d158ring").forEach((b) => b.addEventListener("click", () => { const i = +b.dataset.i; r[i] = (r[i] + 1) % 6; b.querySelector("span").textContent = r[i]; b.style.setProperty("--r", r[i] * 60 + "deg"); }));
    U.el.querySelector(".d158ok").addEventListener("click", () => U.fin(r.join(""))); }
  return U;
}
let AC = null;
function ring(i, el) { try { if (el) { el.classList.add("on"); setTimeout(() => el.classList.remove("on"), 420); } const C = W.AudioContext || W.webkitAudioContext; if (!C) return; AC = AC || new C(); const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
  o.type = "sine"; o.frequency.value = [262, 330, 392, 523][i] || 262; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9); o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + 1); } catch (e) {} }

/* ---------------- guardian encounters (timed on the server): answer each strike with the sigil it shows */
export const SIGILS = ["▲", "▶", "▼", "◀"];
export function encPlan(o) { const hard = !!((OBJ[o.id] || {}).g || {}).hard; return { ms: o.ms + 800, gap: hard ? 1050 : 1400, win: hard ? 900 : 1150, focus: hard ? 4 : 5 }; }
export function startEnc(o, at) {
  const D = d(), G = (OBJ[o.id] || {}).g || { name: "Guardian", verb: "Hold", sub: "" }, P = encPlan(o);
  const E = L.enc = { o, P, t0: now(), at: at || now(), focus: P.focus, next: now() + 900, strike: null, hits: 0, miss: 0, el: null, done: false, last: {} };
  lockInput(true); spawnGuard(o); keys();
  if (D && D.body) { const el = E.el = D.createElement("div"); el.id = "d158enc"; el.className = "d158modal";
    el.innerHTML = `<div class="d158card d158encc"><div class="d158kick">GUARDIAN ENCOUNTER</div><h2>${esc(G.name)}</h2><p>${esc(G.sub)}</p><div class="d158bar"><i></i></div><div class="d158focus"></div><div class="d158sig">·</div>
<div class="d158pad">${SIGILS.map((s, i) => `<button type="button" data-i="${i}" class="d158sb">${s}</button>`).join("")}</div><div class="d158hint">Keys: arrows or 1 to 4 · Controller: D-pad · Esc retreats</div></div>`;
    D.body.appendChild(el); el.querySelectorAll(".d158sb").forEach((b) => b.addEventListener("pointerdown", (e) => { e.preventDefault(); answer(+b.dataset.i); })); }
  paintEnc(); return E;
}
export function answer(i) { const E = L.enc; if (!E || E.done || !E.strike) return; if (E.strike.k === i) { E.hits++; E.strike = null; try { const g = game(), p = player(); g && g.fx && g.fx.emit && p && g.fx.emit(p.pos, { n: 8, color: 0xffcf6a, speed: 3, life: 0.5 }); } catch (e) {} } else { E.miss++; E.focus--; E.strike = null; } paintEnc(); }
function paintEnc() { const E = L.enc; if (!E || !E.el) return; const k = Math.min(1, (now() - E.t0) / E.P.ms);
  E.el.querySelector(".d158bar i").style.width = (k * 100).toFixed(1) + "%"; E.el.querySelector(".d158focus").textContent = "Focus " + "◆".repeat(Math.max(0, E.focus)) + "◇".repeat(Math.max(0, E.P.focus - E.focus));
  E.el.querySelector(".d158sig").textContent = E.strike ? SIGILS[E.strike.k] : "·"; E.el.querySelector(".d158sig").classList.toggle("on", !!E.strike); }
export function encTick(t) {
  const E = L.enc; if (!E || E.done) return; t = t || now();
  const g = padBtns(), map = [g.up, g.right, g.down, g.left]; for (let i = 0; i < 4; i++) { if (map[i] && !E.last[i]) answer(i); E.last[i] = map[i]; } if (g.b && !E.last.b) return endEnc("retreat"); E.last.b = g.b;
  if (E.strike && t > E.strike.until) { E.miss++; E.focus--; E.strike = null; }
  if (E.focus <= 0) return endEnc("fail");
  if (!E.strike && t >= E.next && t - E.t0 < E.P.ms - 600) { const R = D158_rng(D158_hash(E.o.id + ":" + E.hits + ":" + E.miss + ":" + (t >> 8))); E.strike = { k: (R() * 4) | 0, until: t + E.P.win }; E.next = t + E.P.gap; }
  if (t - E.t0 >= E.P.ms) return endEnc("win");
  paintEnc();
}
function endEnc(why) {
  const E = L.enc; if (!E || E.done) return; E.done = true; L.enc = null; try { E.el && E.el.remove(); } catch (e) {} unspawnGuard(); lockInput(false);
  if (why === "win") { doneObj(E.o, {}).catch(err); return; }
  stats.fails++; toast(why === "retreat" ? "You step back. The guardian waits for you" : "The guardian throws you back. Steady yourself and try again", "warn");
}

/* ---------------- objectives: the one action key (E, the prompt button, controller A) */
async function doneObj(o, extra) {
  const p = pos() || { x: 0, z: 0 }, r = await send(o.k === "reunion" ? "reunion" : "done", { id: o.id, x: p.x, z: p.z, ...(extra || {}) });
  const j = r.j || {};
  if (j.done) { stats.done++; const T = OBJ[o.id] || {}; const fin = () => { if (j.quest) questBanner(j.quest); afterDone(); };
    if (T.after) dialog(T.after, S.me && S.me.beast, fin); else fin(); return true; }
  if (j.again) { afterDone(); return true; }
  if (j.reunion) { reunionDone(j).catch(err); return true; }
  if (j.no === "wrong") stats.wrong++;
  if (j.no === "early" && j.left > 0) { setTimeout(() => doneObj(o, extra).catch(err), Math.min(5000, j.left + 300)); return false; }
  toast(NO_TXT[j.no] || (r.s ? "Something went wrong. Try again" : "Couldn't reach the server. Try again"), "warn"); return false;
}
function afterDone() { L.near = null; S.nextFetch = 0; updateTrack(); }
export function questBanner(q) {
  const Q = D158_Q[q]; if (!Q) return; const D = d(); toast(`Quest complete: ${Q.name}`, "good");
  if (D && D.body) { const el = D.createElement("div"); el.className = "d158ban"; el.innerHTML = `<small>PROJECT: SECOND DAWN</small><b>${esc(Q.name)}</b><span>Quest ${q} of 6 complete</span>`; D.body.appendChild(el); setTimeout(() => { try { el.remove(); } catch (e) {} }, 4200); }
}
export async function act(o) {
  const me = S.me; if (!me || !o || L.ui || L.cine || L.enc) return false; const T = OBJ[o.id] || {}, b = me.beast;
  if (o.id === "q6_call") { const B = BEAST[b] || BEAST.ninetails; dialog([["N", "You stand in the shallow water and call your partner's name."], me.bond >= 2 ? B.callBond : B.call], b, () => doneObj(o).catch(err)); return true; }
  if (o.k === "talk") { dialog(T.lines, b, () => doneObj(o).catch(err)); return true; }
  if (o.k === "site" || o.k === "hidden") { dialog(T.site || [["N", T.t]], b, () => doneObj(o).catch(err)); return true; }
  if (o.k === "echo") { dialog([["N", ECHO_TXT[o.e | 0]]], b, () => doneObj(o).catch(err)); return true; }
  if (o.k === "puzzle") { openPuzzle(me, o, (a) => doneObj(o, { a }).catch(err)); return true; }
  if (o.k === "timed") { const p = pos() || { x: 0, z: 0 }; stats.begins++; const r = await send("begin", { id: o.id, x: p.x, z: p.z }); if (!(r.j && r.j.begun)) { toast(NO_TXT[r.j && r.j.no] || "Couldn't reach the server. Try again", "warn"); return false; } startEnc(o, r.j.at); return true; }
  if (o.k === "reunion") { const p = pos() || { x: 0, z: 0 }; const r = await send("reunion", { id: o.id, x: p.x, z: p.z }); if (r.j && r.j.reunion) { await reunionDone(r.j); return true; } toast(NO_TXT[r.j && r.j.no] || "Couldn't reach the server. Try again", "warn"); return false; }
  return false;
}
export function verb(o) { if (!o) return ""; return { talk: "Talk", site: "Examine", hidden: "Search here", puzzle: "Examine", timed: "Face the guardian", echo: "Touch the echo", reunion: "Begin the reunion" }[o.k] || "Interact"; }

/* ---------------- the reunion: server done, then up157 applies the beast (SLSac157.refresh acks it), rewards, cinematic */
async function reunionDone(j) {
  try { W.SLSac157 && W.SLSac157.refresh && (await W.SLSac157.refresh()); } catch (e) { err(e); }
  try { W.SLMastery154 && W.SLMastery154.refresh && W.SLMastery154.refresh(); } catch (e) {}
  await refresh(); const me = S.me || {}; startReunion(j.beast || me.beast, { at: me.lostAt, bond: me.bond });
}
export function applyReward(me) {
  const pr = profile(); if (!pr || !me || !me.reward) return false; let fresh = false;
  const o = pr.d158 && typeof pr.d158 === "object" ? pr.d158 : (fresh = true, pr.d158 = {});
  o.v = VER; o.title = D158_TITLE; o.ach = D158_ACH; o.emblem = D158_EMBLEM; o.reward = { at: me.reward.at, run: me.reward.run }; o.aura = me.aura === true; o.record = (me.record || []).slice(-20);
  pr.titlesOwned = Array.isArray(pr.titlesOwned) ? pr.titlesOwned : []; if (!pr.titlesOwned.includes(D158_TITLE)) { pr.titlesOwned.push(D158_TITLE); toast(`🏷 New title: "${D158_TITLE}" (pick it in Stats)`, "good"); fresh = true; }
  pr.ach = pr.ach && typeof pr.ach === "object" ? pr.ach : {}; if (!pr.ach.d158_reborn) { pr.ach.d158_reborn = me.reward.at || now(); toast(`🏆 Achievement: ${D158_ACH}`, "good"); fresh = true; }
  if (fresh) { stats.rewards++; save(); } return fresh;
}
export function addAch() {
  const A = W.__SL2ach; if (!Array.isArray(A) || A.some((x) => x && x.id === "d158_reborn")) return false;
  A.push({ id: "d158_reborn", cat: "beast", name: D158_ACH, desc: "Bring your tailed beast back through Project: Second Dawn", test: (n) => [n && n.d158 && n.d158.reward ? 1 : 0, 1], reward: { title: D158_TITLE } }); return true;
}

/* ---- the reunion cinematic: the realm at dawn, the beast gathers itself from light, its own lines, the fist bump, sunrise */
let K = null; async function kit() { if (K !== null) return K; K = false; try { const q = "?v=up157"; K = await import(new URL("sac157.js" + q, import.meta.url).href); } catch (e) { K = false; } return K; }
export const lineDur = (s) => Math.max(3.4, Math.min(8, 2.4 + 0.05 * String(s).length));
export function reunionLines(beast, bond) { const B = BEAST[beast] || BEAST.ninetails, a = B.re.slice(); a.splice(a.length - 1, 0, ["B", BOND_LINE[Math.max(0, Math.min(2, bond | 0))]]); return a; }
export function rtimeline(beast, bond) {
  const T = {}; let t = 0; const seg = (k, n) => { T[k] = [t, t + n]; t += n; };
  seg("dark", 4); seg("gather", 9); const L0 = t, lines = []; for (const [who, text] of reunionLines(beast, bond)) { const n = lineDur(text); lines.push({ who, text, t0: t, t1: t + n }); t += n + 0.5; } T.talk = [L0, t];
  seg("bump", 7); seg("dawn", 9); seg("back", 6); T.total = t; T.lines = lines; return T;
}
export function rphase(T, t) { for (const k of ["dark", "gather", "talk", "bump", "dawn", "back"]) if (t < T[k][1]) return k; return "end"; }
const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x)); const s01 = (t, a) => ease((t - a[0]) / (a[1] - a[0]));
export function rdraw(g, w, h, beast, t, T, kitM) {
  const ph = rphase(T, t), Lk = (kitM && kitM.LOOK && kitM.LOOK[beast]) || { sky: ["#0a0a12", "#3a2a40"], water: "#0b0b12", glow: "#ffcf6a", fur: "#e8c08a" };
  const out = { ph, lineIx: -1, beastA: 0, sun: 0 }; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.shadowBlur = 0;
  const sc = Math.min(w / 1000, h / 562); g.fillStyle = "#000"; g.fillRect(0, 0, w, h); g.setTransform(sc, 0, 0, sc, w / 2 - 500 * sc, h / 2 - 281 * sc);
  const sun = ph === "dawn" || ph === "back" ? s01(t, T.dawn) : ph === "bump" ? 0.15 * s01(t, T.bump) : 0; out.sun = sun;
  const sky = g.createLinearGradient(0, -200, 0, 320); sky.addColorStop(0, Lk.sky[0]); sky.addColorStop(1, sun > 0 ? `rgba(255,${150 + 60 * sun | 0},90,${0.4 + 0.6 * sun})` : Lk.sky[1]); g.fillStyle = sky; g.fillRect(-1000, -1000, 3000, 1320);
  if (sun > 0) { g.fillStyle = `rgba(255,214,120,${0.9 * sun})`; g.beginPath(); g.arc(500, 320 - 120 * sun, 70 + 30 * sun, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = Lk.water; g.fillRect(-1000, 300, 3000, 1000);
  const ga = ph === "dark" ? 0 : ph === "gather" ? s01(t, T.gather) : 1; out.beastA = ga;
  if (ph === "gather" || ph === "dark") { const n = 70; for (let i = 0; i < n; i++) { const R = D158_rng(i * 977 + 3), a0 = R() * 6.283, r0 = 380 * (1 - ga) + 40, px = 640 + Math.cos(a0 + t * 0.4) * r0, py = 230 + Math.sin(a0 + t * 0.4) * r0 * 0.5;
    g.fillStyle = Lk.glow; g.globalAlpha = 0.25 + 0.6 * (ph === "dark" ? s01(t, T.dark) * 0.4 : 1 - ga * 0.6); g.beginPath(); g.arc(px, py, 2 + R() * 3, 0, Math.PI * 2); g.fill(); } g.globalAlpha = 1; }
  const bump = ph === "bump" ? s01(t, [T.bump[0], T.bump[0] + 3]) : ph === "dawn" || ph === "back" ? 1 : 0, pose = ph === "bump" || ph === "dawn" ? "fist" : "stand";
  try { if (kitM && kitM.drawBeast) kitM.drawBeast(g, beast, 640, 380, 0.95, ga, t, ga < 1 ? 1 - ga : 0); else if (ga > 0) { g.globalAlpha = ga; g.fillStyle = Lk.fur; g.beginPath(); g.ellipse(640, 280, 90, 120, 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; }
    if (kitM && kitM.drawPlayer) kitM.drawPlayer(g, 340, 380, 1.15, pose, bump, Lk.glow); else { g.fillStyle = "#15121a"; g.fillRect(325, 260, 30, 120); } } catch (e) {}
  if (bump > 0.9 && (ph === "bump" || ph === "dawn")) { const p = Math.max(0, Math.sin((t - T.bump[0]) * 2)); g.fillStyle = `rgba(255,214,120,${0.3 + 0.5 * p})`; g.beginPath(); g.arc(400, 255, 20 + 30 * p, 0, Math.PI * 2); g.fill(); }
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (ph === "talk") out.lineIx = T.lines.findIndex((l) => t >= l.t0 && t < l.t1 + 0.5);
  const fadeIn = 1 - s01(t, [0, 2]), fadeOut = ph === "back" ? s01(t, T.back) : 0; if (fadeIn > 0 || fadeOut > 0) { g.fillStyle = `rgba(0,0,0,${Math.max(fadeIn, fadeOut)})`; g.fillRect(0, 0, w, h); }
  out.card = ph === "dawn" && t > T.dawn[0] + 2; return out;
}
export const SKIP_MS = 2000, SKIP_AFTER = 2;
export function startReunion(beast, o) {
  o = o || {}; if (L.cine || !S157_beastOk(beast)) return false; const T = rtimeline(beast, o.bond), D = d();
  const C = L.cine = { beast, T, t: 0, o, done: false, skipT0: 0, skipSrc: "", el: null, cv: null, g: null, sub: null, own: false, kit: null, wait: true };
  stats.cines++; lockInput(true); kit().then((m) => { C.kit = m || null; });
  if (D && D.body) { const el = C.el = D.createElement("div"); el.id = "d158cine";
    el.innerHTML = `<canvas></canvas><div class="d158title"><small>${esc(beastName(beast))} has returned</small><b>${esc(D158_TITLE)}</b></div><div class="d158sub"><b></b><span></span></div><button class="d158skip" type="button"><i></i><span>Hold to skip</span></button>`;
    D.body.appendChild(el); C.cv = el.querySelector("canvas"); C.g = C.cv.getContext ? C.cv.getContext("2d") : null; C.sub = el.querySelector(".d158sub"); C.chip = el.querySelector(".d158skip"); C.card = el.querySelector(".d158title");
    const st = (src) => { if (!C.skipT0 && C.t > SKIP_AFTER) { C.skipT0 = now(); C.skipSrc = src; } }, sp = (src) => { if (C.skipSrc === src) { C.skipT0 = 0; C.skipSrc = ""; } };
    C.chip.addEventListener("pointerdown", (e) => { e.preventDefault(); st("ptr"); }); ["pointerup", "pointerleave", "pointercancel"].forEach((k) => C.chip.addEventListener(k, () => sp("ptr")));
    C.key = (e) => { if (e.code === "Escape" || e.code === "Space") { e.preventDefault(); e.stopPropagation(); if (e.type === "keydown") st("key"); else sp("key"); } };
    D.addEventListener("keydown", C.key, true); D.addEventListener("keyup", C.key, true); C.st = st; C.sp = sp; }
  return true;
}
export function cineTick(dt) {
  const C = L.cine; if (!C || C.done) return; const s = SLg();
  if (C.wait) { if (s && s.cineActive && s.cine && !s.cine.__d158) return; C.wait = false; if (s) { C.own = true; s.cineActive = true; s.cine = { __d158: 1, update() {}, end() { finishReunion(true); }, get t() { return C.t; }, seek(k) { C.t = k; } }; } }
  C.t += Math.min(0.1, Math.max(0, dt)); const g = padBtns(); if (C.st) { if (g.b) C.st("pad"); else C.sp("pad"); }
  if (C.skipT0) { const k = Math.min(1, (now() - C.skipT0) / SKIP_MS); if (C.chip) C.chip.style.setProperty("--k", k.toFixed(3)); if (k >= 1) { stats.skips++; return finishReunion(true); } } else if (C.chip) C.chip.style.setProperty("--k", "0");
  if (C.g && C.cv) { const dpr = Math.min(2, W.devicePixelRatio || 1), cw = Math.round((C.cv.clientWidth || W.innerWidth || 800) * dpr), ch = Math.round((C.cv.clientHeight || W.innerHeight || 450) * dpr);
    if (C.cv.width !== cw || C.cv.height !== ch) { C.cv.width = cw; C.cv.height = ch; } const r = rdraw(C.g, cw, ch, C.beast, C.t, C.T, b3kit173(C)); b3up173(C, r, cw, ch);
    if (C.card) C.card.classList.toggle("on", !!r.card); paintSub(C, r.lineIx); }
  if (C.t >= C.T.total) finishReunion(false);
}
/* up173: the reunion with the real models (BEAST173.cine3d); the 2D figures step aside while they draw */
function b3kit173(C) { if (!C.b3 && !C.b3no && C.kit) { C.b3no = 1; try { C.b3 = W.BEAST173 && W.BEAST173.cine3d ? W.BEAST173.cine3d(C.cv, C.beast, { glow: ((C.kit.LOOK || {})[C.beast] || {}).glow || "#ffcf6a" }) : null; } catch (e) { C.b3 = null; } }
  if (!C.b3) return C.kit; if (!C.kitX || C.kitX.__k !== C.kit) C.kitX = Object.assign({}, C.kit || {}, { __k: C.kit, drawBeast() {}, drawPlayer() {} }); return C.kitX; }
function b3up173(C, r, cw, ch) { if (!C.b3) return; let ok = false; try { ok = C.b3.update(W.BEAST173.reunionArgs(r, C.T, C.t, cw, ch)); } catch (e) { ok = false; } if (!ok) { try { C.b3.dispose(); } catch (e) {} C.b3 = null; C.kitX = null; } }
function paintSub(C, ix) { if (!C.sub || C.subIx === ix) return; C.subIx = ix; if (ix < 0) { C.sub.classList.remove("on"); return; } const l = C.T.lines[ix];
  C.sub.querySelector("b").textContent = speaker(l.who, C.beast); C.sub.querySelector("span").textContent = l.text; C.sub.classList.add("on"); }
export function finishReunion(skipped) {
  const C = L.cine; if (!C || C.done) return; C.done = true; L.cine = null;
  try { C.b3 && C.b3.dispose(); } catch (e) {} C.b3 = null;   // up173
  try { const D = d(); if (C.key) { D.removeEventListener("keydown", C.key, true); D.removeEventListener("keyup", C.key, true); } C.el && C.el.remove(); } catch (e) {}
  const s = SLg(); if (C.own && s && s.cine && s.cine.__d158) { s.cineActive = false; s.cine = null; } lockInput(false);
  const pr = profile(); if (pr && C.o.at != null && C.o.why !== "replay") { pr.d158 = pr.d158 && typeof pr.d158 === "object" ? pr.d158 : {}; pr.d158.cine = C.o.at; save(); }
  if (C.o.why !== "replay") { applyReward(S.me); toast(`${beastName(C.beast)} is with you again. A second dawn.`, "good"); updateTrack(); }
}
export function replay(beast, bond) { return startReunion(beast || "ninetails", { why: "replay", bond: bond == null ? 2 : bond }); }

/* ---------------- reconcile (also the reconnect path) */
export function reconcile() {
  if (killed() || !S.ok) return; const me = S.me; if (!me || me.none) return; const pr = profile();
  if (me.eligible && !L.told[me.lostAt] && active() && (me.stage | 0) === 0 && !(me.done || []).length) { L.told[me.lostAt] = 1; toast("Someone at the Ashen Lantern Teahouse in the Leaf has asked to see you. (Second Dawn)", "info"); }
  if (me.complete && me.reward) { applyReward(me); if (pr && !L.cine && !(pr.d158 && pr.d158.cine === me.lostAt) && !L.told["c" + me.lostAt]) { L.told["c" + me.lostAt] = 1; startReunion(me.beast, { at: me.lostAt, bond: me.bond }); } }
  else if (me.reward) applyReward(me);
  addAch(); updateTrack();
}

/* ---------------- world: NPCs, the guardian, the aura (three.js through the game's own ctx) */
const NPC_AT = { keeper: "lantern", archivist: "archive", scholar: "rainstudy", stone: "quarry", warden: "shrine" };
const LOOKS = { keeper: { body: "male", hair: "#d8d2c8", outfit: "#5a4632" }, archivist: { body: "female", hair: "#2a2a30", outfit: "#3a4a6a" }, scholar: { body: "female", hair: "#9ab0c8", outfit: "#2f5a6a" }, stone: { body: "male", hair: "#5a5048", outfit: "#6a5a3a" }, warden: { body: "female", hair: "#f0e0c0", outfit: "#8a3a2a" } };
const T3 = () => { const c = ctx(); return c && c.T3; }; const scene = () => { const g = game(); return g && g.scene; };
function ground(x, z) { try { return typeof W.__SL2groundFn === "function" ? +W.__SL2groundFn(x, z) || 0 : 0; } catch (e) { return 0; } }
function dispose(o) { try { o.parent && o.parent.remove(o); o.traverse && o.traverse((m) => { try { m.geometry && m.geometry.dispose(); const ms = Array.isArray(m.material) ? m.material : m.material ? [m.material] : []; ms.forEach((x) => x.dispose && x.dispose()); } catch (e) {} }); } catch (e) {} }
function spawnNpc(k) {
  const c = ctx(), sc = scene(), B = (c && c.buildCharacter) || W.__SL2buildChar, s = D158_SITES[NPC_AT[k]]; if (!sc || !B || !s) return null;
  try { const lk = LOOKS[k], m = B({ style: "classic", body: lk.body, build: "slim", hairstyle: "short", hair: lk.hair, skin: "#c9a27a", outfit: lk.outfit, eyes: "#3a3a3a", village: s.v, headband: "none", height: 1 }, { outline: false });
    if (!m || !m.root) return null; if (m.parts && m.parts.blob) m.parts.blob.visible = false; const y = ground(s.x + 3, s.z + 3); m.root.position.set(s.x + 3, y, s.z + 3); sc.add(m.root);
    let plate = null; if (c.textSprite) { plate = c.textSprite(NPC[k].n, { color: "#ffe3a8", size: 28, bg: "rgba(40,20,30,0.6)" }); plate.position.set(s.x + 3, y + 2.6, s.z + 3); sc.add(plate); }
    stats.npcs++; return { m, plate };
  } catch (e) { err(e); return null; }
}
function npcStep() {
  const p = pos(), on = active() && S.me && S.me.eligible; for (const k of Object.keys(NPC_AT)) { const s = D158_SITES[NPC_AT[k]], want = on && p && Math.hypot(p.x - s.x, p.z - s.z) < 140;
    if (want && !L.npc[k]) L.npc[k] = spawnNpc(k) || false; else if (!want && L.npc[k]) { dispose(L.npc[k].m.root); L.npc[k].plate && dispose(L.npc[k].plate); delete L.npc[k]; } else if (!want && L.npc[k] === false) delete L.npc[k]; }
}
function spawnGuard(o) { const t = T3(), sc = scene(), w = S.me && D158_where(S.me.seed, o); if (!t || !sc || !w) return; try { const m = new t.Mesh(new t.IcosahedronGeometry(1.6, 1), new t.MeshBasicMaterial({ color: 0xff6a3a, wireframe: true })); m.position.set(w.x + 4, ground(w.x + 4, w.z) + 2.2, w.z); sc.add(m); L.guard = m; } catch (e) { err(e); } }
function unspawnGuard() { if (L.guard) { dispose(L.guard); L.guard = null; } }
function auraOn() { const pr = profile(); return !killedC() && !!(pr && pr.d158 && pr.d158.reward && pr.d158.aura); }
function auraStep(t) {
  const want = auraOn(), p = player(); if (!want || !p || !p.pos) { if (L.aura) { dispose(L.aura); L.aura = null; } return; }
  const T = T3(), sc = scene(); if (!T || !sc) return;
  if (!L.aura) { try { const g = new T.Group(); const r1 = new T.Mesh(new T.TorusGeometry(0.9, 0.04, 6, 32), new T.MeshBasicMaterial({ color: 0xffcf6a, transparent: true, opacity: 0.7, depthWrite: false }));
    const r2 = new T.Mesh(new T.TorusGeometry(1.15, 0.025, 6, 32), new T.MeshBasicMaterial({ color: 0xff8a5a, transparent: true, opacity: 0.45, depthWrite: false })); r1.rotation.x = r2.rotation.x = Math.PI / 2; g.add(r1, g.r2 = r2); g.r1 = r1; sc.add(g); L.aura = g; } catch (e) { err(e); return; } }
  const g = L.aura, k = (t || now()) / 1000; g.position.set(p.pos.x, (p.pos.y || ground(p.pos.x, p.pos.z)) + 0.08 + 0.05 * Math.sin(k * 2), p.pos.z); g.r1.rotation.z = k * 0.8; g.r2.rotation.z = -k * 0.5; g.r1.material.opacity = 0.5 + 0.25 * Math.sin(k * 1.7);
}
export async function setAura(on) { const r = await send("aura", { on: !!on }); if (r.j && "aura" in r.j) { const pr = profile(); if (pr && pr.d158) { pr.d158.aura = r.j.aura === true; save(); } return true; } toast(NO_TXT[r.j && r.j.no] || "Couldn't reach the server. Try again", "warn"); return false; }

/* ---------------- guide: map pin, waypoint (tracker151 pattern, wpId d158_*), the HUD chip with compass */
export function pinList() { if (!active()) return []; const me = S.me, o = curObj(me), w = me && o && guideAt(me, o); if (!w) return [];
  return [{ id: "d158_goal", name: (OBJ[o.id] || {}).t || "Second Dawn", icon: "🌅", cat: "story", at: [w.x, w.z], r: 3, sub: "Second Dawn: " + D158_Q[D158_qOf(o.id)].name }]; }
export function wrapPins() {
  const f = W.__SL2pins; if (f && f.__d158) return true; if (F173 && typeof f === "function" && pinsHas173(f)) return true; const on = hg158on("slPinsGuard"); if (on && (hg158has(f, "d158") || hg158cap(f, "__slPinDepth", "pins"))) return true;
  const w = function () { pinsHit173 = true; let a = []; try { a = f ? f.apply(this, arguments) || [] : []; } catch (e) {} try { a = a.concat(pinList()); } catch (e) {} if (on) try { a = hg158dd(a); } catch (e) {} return a; };
  if (on) hg158mark(w, f, "__slPinDepth", "d158"); else if (f) for (const k of Object.keys(f)) if (k.startsWith("__")) w[k] = f[k]; w.__d158 = 1; W.__SL2pins = w; stats.wraps.pins = (stats.wraps.pins | 0) + 1; return true;
}
const WP = "d158_";
export function track(on) {
  const pr = profile(); if (!pr) return false; const ow = pr.ow || (pr.ow = { v: 1 }), ours = !!(ow.wpId && String(ow.wpId).indexOf(WP) === 0);
  if (on) { const me = S.me, o = curObj(me), w = me && o && guideAt(me, o); if (!w) return false; if (!ours) L.track = { prev: ow.wp ? { wp: ow.wp.slice ? ow.wp.slice() : ow.wp, wpId: ow.wpId || null } : null };
    else if (!L.track) L.track = { prev: null }; ow.wp = [Math.round(w.x), Math.round(w.z)]; ow.wpId = WP + o.id; save(); return true; }
  if (ours) { const pv = L.track && L.track.prev; ow.wp = pv ? pv.wp : null; ow.wpId = pv ? pv.wpId : null; save(); } L.track = null; return true;
}
function updateTrack() { const pr = profile(), ow = pr && pr.ow; if (!ow || !ow.wpId || String(ow.wpId).indexOf(WP) !== 0) { if (L.track && ow && ow.wpId && String(ow.wpId).indexOf(WP) !== 0) L.track = null; return; }
  const o = active() && curObj(S.me); if (!o) { track(false); return; } if (ow.wpId !== WP + o.id) track(true); }
function hudStep() {
  const D = d(); if (!D || !D.body) return; const me = S.me, show = active() && me && !me.none && (me.eligible || me.complete || me.reward);
  let btn = D.getElementById("d158btn"); if (!show) { if (btn) btn.remove(); const ch = D.getElementById("d158chip"); if (ch) ch.remove(); return; }
  if (!btn) { btn = D.createElement("button"); btn.id = "d158btn"; btn.type = "button"; btn.title = "Project: Second Dawn"; btn.innerHTML = "🌅<span>Second Dawn</span>"; btn.addEventListener("click", () => openPanel()); D.body.appendChild(btn); }
  const o = curObj(me), p = pos(); let chip = D.getElementById("d158chip");
  if (!o || !p) { if (chip) chip.remove(); L.near = null; return; }
  if (!chip) { chip = D.createElement("div"); chip.id = "d158chip"; chip.innerHTML = `<b></b><span></span><i class="d158arr">➤</i><button type="button" class="d158go"></button>`; chip.querySelector(".d158go").addEventListener("click", () => { if (L.near) act(L.near).catch(err); }); D.body.appendChild(chip); }
  const w = guideAt(me, o), dist = Math.hypot(w.x - p.x, w.z - p.z), exact = w.hidden ? w.exact : w, near = Math.hypot(exact.x - p.x, exact.z - p.z) <= exact.r - 1;
  L.near = near ? o : null; const txt = (OBJ[o.id] || {}).t || o.id;
  const sub = w.hidden && dist < 120 ? `${(OBJ[o.id] || {}).hid || "Search the area"} It feels ${heat(Math.hypot(exact.x - p.x, exact.z - p.z))}.` : `${(OBJ[o.id] || {}).h || placeName(o, me)} · ${Math.round(dist)} m`;
  const key = txt + "|" + sub + "|" + near; if (chip.dataset.k !== key) { chip.dataset.k = key; chip.querySelector("b").textContent = txt; chip.querySelector("span").textContent = sub; const go = chip.querySelector(".d158go"); go.textContent = verb(o) + " (E / A)"; go.style.display = near ? "" : "none"; }
  const g = game(), yaw = g && g.cam && typeof g.cam.yaw === "number" ? g.cam.yaw : 0, ang = Math.atan2(w.x - p.x, -(w.z - p.z)) + yaw; chip.querySelector(".d158arr").style.transform = `rotate(${(ang - Math.PI / 2).toFixed(2)}rad)`;
}
export function emblemSvg(sz) { const [a, b] = D158_EMBLEM.c; return `<svg viewBox="0 0 64 64" width="${sz || 56}" height="${sz || 56}" aria-label="Second Dawn emblem"><circle cx="32" cy="32" r="30" fill="${b}"/><path d="M8 40h48" stroke="${a}" stroke-width="2"/><circle cx="32" cy="40" r="14" fill="${a}" opacity=".95"/><rect x="4" y="40" width="56" height="20" fill="${b}"/><path d="M14 52q9-8 18-2q9-6 18 2" stroke="${a}" stroke-width="3" fill="none" stroke-linecap="round"/>${[0, 1, 2, 3, 4].map((i) => `<path d="M32 22 L${32 + 20 * Math.cos(Math.PI * (1 + i / 4))} ${40 + 20 * Math.sin(Math.PI * (1 + i / 4))}" stroke="${a}" stroke-width="1.5" opacity=".7"/>`).join("")}</svg>`; }
export function panelHtml(me) {
  me = me || S.me || {}; const st = me.stage | 0, o = curObj(me), Q = o ? D158_Q[D158_qOf(o.id)] : null;
  const steps = D158_Q.slice(1).map((q, i) => `<li class="${i < st || me.complete ? "ok" : i === st && me.eligible ? "cur" : ""}">${esc(q.name)}</li>`).join("");
  const doneHere = Q ? Q.o.filter((x) => (me.done || []).includes(x.id)).map((x) => `<li class="ok">${esc((OBJ[x.id] || {}).t || x.id)}</li>`).join("") : "";
  const goal = o ? `<div class="d158goal"><small>${esc(Q.name)} · objective ${Q.o.indexOf(o) + 1} of ${Q.o.length}</small><b>${esc((OBJ[o.id] || {}).t)}</b><span>${esc((OBJ[o.id] || {}).h || placeName(o, me))}</span><button type="button" class="d158trk">${L.track ? "Stop tracking" : "Track on map"}</button></div>` : "";
  const rew = me.reward ? `<div class="d158rew">${emblemSvg(56)}<div><b>Title: ${esc(D158_TITLE)}</b><span>Achievement: ${esc(D158_ACH)}</span><label><input type="checkbox" class="d158aura" ${me.aura ? "checked" : ""}> Dawnflare aura</label></div></div>` :
    `<div class="d158rew dim">${emblemSvg(40)}<div><b>Rewards waiting</b><span>Title "${esc(D158_TITLE)}", achievement, emblem, the Dawnflare aura and a permanent record.</span></div></div>`;
  const rec = (me.record || []).length ? `<h3>Permanent record</h3><ul class="d158rec">${me.record.slice().reverse().map((r) => `<li>${esc(beastName(r.beast))} returned ${new Date(r.at).toLocaleDateString()} after ${r.days} day${r.days === 1 ? "" : "s"}</li>`).join("")}</ul>` : "";
  const head = me.complete ? `<p>${esc(beastName(me.beast))} walked back out of the beast realm with you.</p>` : me.eligible ? `<p>Your vessel is empty since ${esc(beastName(me.beast))} gave everything. Somewhere, the chakra is only scattered.</p>` : `<p>Second Dawn opens once a partner has been lost to the Final Sacrifice.</p>`;
  return `<div class="d158card d158pan"><div class="d158kick">PROJECT</div><h2>Second Dawn</h2>${head}<ol class="d158steps">${steps}</ol>${goal}${doneHere ? `<ul class="d158done">${doneHere}</ul>` : ""}${rew}${rec}<div class="d158row"><button type="button" class="d158no">Close</button></div></div>`;
}
export function openPanel() {
  const U = openUi("panel", panelHtml()); if (!U) return null;
  U.el.querySelector(".d158no").addEventListener("click", () => closeUi()); const t = U.el.querySelector(".d158trk"); if (t) t.addEventListener("click", () => { track(!L.track); closeUi(); openPanel(); });
  const a = U.el.querySelector(".d158aura"); if (a) a.addEventListener("change", () => setAura(a.checked).then(() => refresh()).catch(err)); return U;
}

/* ---------------- keys (capture phase, only for our own UI or when a prompt is up) */
function onKey(e) {
  if (killed()) return; const U = L.ui, E = L.enc, c = e.code;
  if (E && !E.done) { const m = { ArrowUp: 0, Digit1: 0, ArrowRight: 1, Digit2: 1, ArrowDown: 2, Digit3: 2, ArrowLeft: 3, Digit4: 3 }; if (c in m) { e.preventDefault(); e.stopPropagation(); answer(m[c]); } else if (c === "Escape") { e.preventDefault(); e.stopPropagation(); endEnc("retreat"); } return; }
  if (U) { if (c === "Escape") { e.preventDefault(); e.stopPropagation(); closeUi(); } else if (U.kind === "dlg" && (c === "Enter" || c === "Space" || c === "KeyE")) { e.preventDefault(); e.stopPropagation(); U.next(); } return; }
  if (c === "KeyE" && L.near && !L.cine && active()) { const t = e.target, tag = t && t.tagName; if (tag === "INPUT" || tag === "TEXTAREA") return; e.preventDefault(); e.stopPropagation(); act(L.near).catch(err); }
}
function padStep() { const g = padBtns(), U = L.ui;
  if (g.a && !L.padA) { if (U && U.kind === "dlg") U.next(); else if (!U && L.near && !L.cine && !L.enc) act(L.near).catch(err); }
  if (g.b && !L.padB && U && !L.enc) closeUi(); L.padA = g.a; L.padB = g.b; }

/* ---------------- loop */
let lastT = 0, slowT = 0, keyOn = false;
function keys() { if (!keyOn && d()) { keyOn = true; d().addEventListener("keydown", onKey, true); } }
export function tick(t) {
  t = t || now(); const dt = lastT ? (t - lastT) / 1000 : 0; lastT = t;
  if (killedC()) { if (L.cine) finishReunion(true); if (L.enc) endEnc("retreat"); if (L.ui) closeUi(); hudStep(); auraStep(t); npcStep(); return; }
  if (t >= S.nextFetch) { S.nextFetch = t + (S.me && S.me.eligible ? 30000 : 90000); refresh().catch(err); }
  keys();
  if (L.cine) cineTick(dt); if (L.enc) encTick(t); padStep();
  if (t - slowT > 250) { slowT = t; wrapPins(); hudStep(); npcStep(); }
  auraStep(t);
}
function idle173() { return !L.cine && !L.enc && !L.ui && !L.aura && !L.near && !L.padA && !L.padB && L.inPrev === null; }
function loop() { try { tick(); } catch (e) { err(e); } if (F173 && idle173()) { Z173.idle++; setTimeout(loop, 250); return; } Z173.busy++; W.requestAnimationFrame ? W.requestAnimationFrame(loop) : setTimeout(loop, 50); }
export const API = { VERSION: VER, CORE: { D158_VERSION, D158_TITLE, D158_ACH, D158_EMBLEM, D158_AURA, D158_SITES, D158_Q, D158_answer, D158_where, D158_next, D158_bond, D158_echoes }, S, L, stats, NPC, OBJ, BEAST,
  active, killed, refresh, replay, openPanel, track, act, curObj, rtimeline, rdraw, reunionLines, state: () => (S.me ? JSON.parse(JSON.stringify(S.me)) : null) };
export function boot() { if (W.__d158Booted) return; W.__d158Booted = true; W.SLDawn158 = API; addAch(); loop(); }
if (typeof window !== "undefined" && !W.__d158NoBoot) boot();
