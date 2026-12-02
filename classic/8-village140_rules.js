// village140_rules.js - Shinobi Legacy: Remastered, up140 "Village System 3.0": the shared political rules.
// ONE source of truth used three ways:
//   - the server (up140/srv/worker.js inlines the block between the V140-RULES markers; build: up140/build_worker.py)
//   - the game client (village140.js imports this file only when the up140 switch is ON) for the offline view and
//     for the NPC schedules / dialogue
//   - the tests and the preview.
// Pure and deterministic: no DOM, no network, no storage, no Date.now() (time is always passed in), seeded PRNG.
// Every state object is plain JSON so it can live in Durable Object storage.
/* V140-RULES-BEGIN */
const V140 = (function () {
  "use strict";
  const VERSION = "up140";
  const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
  const STEP = 30 * MIN;            // one NPC-government step = 30 real minutes (lazy: evaluated on request)
  const MAX_CATCHUP = 96;           // at most 48 h of steps are simulated one by one; older gaps are fast-forwarded

  /* ---------------- villages (ids and centres from the game's region table; names kept, sand = Sunveil) ---------------- */
  const VIDS = ["leaf", "sand", "mist", "cloud", "stone"];
  const VILLAGES = {
    leaf: { id: "leaf", name: "Hidden Leaf Village", short: "Hidden Leaf", c: [0, 0], r: 360, biome: "forest", color: "#7fd36a" },
    sand: { id: "sand", name: "Hidden Sunveil Village", short: "Sunveil", c: [-1620, 1460], r: 285, biome: "desert", color: "#e8c27a" },
    mist: { id: "mist", name: "Hidden Mist Village", short: "Hidden Mist", c: [1660, 540], r: 250, biome: "lake", color: "#9ec7c9" },
    cloud: { id: "cloud", name: "Hidden Cloud Village", short: "Hidden Cloud", c: [260, -1880], r: 265, biome: "peaks", color: "#d8e6ff" },
    stone: { id: "stone", name: "Hidden Stone Village", short: "Hidden Stone", c: [-1760, -1120], r: 275, biome: "mesa", color: "#c9a77e" }
  };

  /* ---------------- original names (see up140/NAMES.md; owner approval pending) ---------------- */
  const N = {
    leader: "Warden", leaderOf: (vid) => VILLAGES[vid].short + " Warden",
    symbol: "Keystone Circlet",          // the ceremonial head-piece handed over at the inauguration
    council: "Village Council", commander: "Military Commander", veil: "Veil Corps Captain", veilCorps: "Veil Corps",
    medical: "Medical Director", mission: "Mission Director", treasurer: "Village Treasurer",
    trials: "Ascension Trials", currency: "Mon", crystals: "Aether Crystals",
    quest: "Trial of the Keystone", veilHQ: "Veil Corps Hall"
  };

  /* ---------------- System 1: the five permanent NPC leaders ---------------- */
  // personality weights 0..1: aggr (war), trade, caution, pride, loyalty (keeps alliances)
  const LEADERS = {
    leaf: { id: "morisawa", name: "Takumi Morisawa", vid: "leaf", title: "the Grove Keeper", age: 58,
      look: { skin: 0xe8c39e, hair: 0x9a9a92, robe: 0x2f6b3a, trim: 0xd8c27a, hat: "wide", cape: 0x1e4a28, staff: 1, beard: 0 },
      voice: "calm, patient, speaks in seasons and roots",
      pers: { aggr: 0.15, trade: 0.6, caution: 0.75, pride: 0.3, loyalty: 0.85 },
      lines: { greet: "The grove grows slowly, but it grows. What do you bring me?", war: "No tree survives a fire it started. Prepare the walls.", peace: "Let the saplings grow again.", hand: "I carried this circlet through many winters. Carry it further than I could." } },
    sand: { id: "hoshizuna", name: "Rena Hoshizuna", vid: "sand", title: "the Dune Broker", age: 44,
      look: { skin: 0xc98f5e, hair: 0x2a1a12, robe: 0xd9a441, trim: 0x8a2f1c, hat: "veil", cape: 0xf1d9a0, staff: 0, beard: 0 },
      voice: "quick, sharp, counts everything twice",
      pers: { aggr: 0.35, trade: 0.95, caution: 0.45, pride: 0.6, loyalty: 0.5 },
      lines: { greet: "Water, iron, favours. Everything has a price under the Sunveil.", war: "A war is a bad trade. If they want one, they will pay for it.", peace: "Open the routes. Gold moves faster than armies.", hand: "The desert remembers every promise. Keep yours." } },
    mist: { id: "shiratsuyu", name: "Mizue Shiratsuyu", vid: "mist", title: "the Quiet Tide", age: 39,
      look: { skin: 0xf0d6c4, hair: 0x2c3e5a, robe: 0x6f9fb0, trim: 0xe6f2f5, hat: "hood", cape: 0x3f6675, staff: 0, beard: 0 },
      voice: "soft, careful, never says more than she must",
      pers: { aggr: 0.3, trade: 0.45, caution: 0.85, pride: 0.45, loyalty: 0.7 },
      lines: { greet: "The lake is calm. That is when you should be most careful.", war: "Lower the fog. Nobody crosses the water tonight.", peace: "A calm surface, for now.", hand: "Hold it lightly. Tides turn." } },
    cloud: { id: "tenkawa", name: "Goro Tenkawa", vid: "cloud", title: "the Thunder Ridge", age: 51,
      look: { skin: 0x9c6b45, hair: 0xf2f2f2, robe: 0xf4f6fb, trim: 0x3a5bd9, hat: "crest", cape: 0x27314f, staff: 0, beard: 1 },
      voice: "loud, proud, laughs before a fight",
      pers: { aggr: 0.8, trade: 0.35, caution: 0.25, pride: 0.9, loyalty: 0.55 },
      lines: { greet: "Ha! Stand straight on my mountain, ninja.", war: "Sound the drums! Let them hear the ridge.", peace: "Fine. We stop. For now.", hand: "Wear it high where the storm can see it!" } },
    stone: { id: "kuroyama", name: "Masu Kuroyama", vid: "stone", title: "the Old Bedrock", age: 73,
      look: { skin: 0xd2a57c, hair: 0xcfcfcf, robe: 0x6b5a48, trim: 0xb0743a, hat: "brim", cape: 0x3b3129, staff: 1, beard: 1 },
      voice: "slow, stubborn, trusts walls more than words",
      pers: { aggr: 0.5, trade: 0.4, caution: 0.6, pride: 0.8, loyalty: 0.65 },
      lines: { greet: "Hmph. Speak plainly. Stone does not like riddles.", war: "Seal the passes. We have outlasted worse.", peace: "Walls can stand without fighting.", hand: "It is heavy. That is the point." } }
  };

  /* ---------------- System 2: government ---------------- */
  const ROLES = ["leader", "council", "commander", "veil", "medical", "mission", "treasurer"];
  const ROLE_NAME = { leader: N.leader, council: N.council, commander: N.commander, veil: N.veil, medical: N.medical, mission: N.mission, treasurer: N.treasurer };
  const APPOINTABLE = ["commander", "veil", "medical", "mission", "treasurer"];
  // building each official works from (System 8 kinds)
  const ROLE_SITE = { leader: "gov", council: "gov", commander: "barracks", veil: "veilhq", medical: "medical", mission: "missionhq", treasurer: "market" };
  // which ops each office may run (the leader may run every op except council votes)
  const PERMS = {
    commander: ["treasury.spend:military", "posture.set", "support.answer", "event.call:defense"],
    veil: ["treasury.spend:security", "rogue.respond", "event.call:rogue"],
    medical: ["treasury.spend:medicine"],
    mission: ["treasury.spend:missions", "trade.dispatch"],
    treasurer: ["treasury.spend:build", "treasury.spend:festival", "market.order", "trade.dispatch"],
    council: []
  };
  const LEADER_OPS = ["appoint", "dismiss", "war.declare", "peace.propose", "alliance.propose", "alliance.break", "trade.propose", "trade.cancel",
    "support.request", "support.answer", "border.set", "summit.call", "territory.propose", "rogue.respond", "posture.set", "envoy.send",
    "proposal.answer", "announce", "resign", "successor.set", "market.order", "trade.dispatch", "event.call:defense", "event.call:rogue", "event.call:festival"];
  const ACTING_BLOCKED = ["war.declare", "alliance.break", "appoint", "territory.propose"]; // an acting (succession) leader is a caretaker
  const SPEND_KINDS = ["military", "security", "medicine", "missions", "build", "festival"];
  // NPC names for the government seats (original, generated from these lists, stable per village)
  const GIVEN = ["Aoi", "Benjiro", "Chiyo", "Daigo", "Emiko", "Fumio", "Hana", "Isamu", "Junko", "Kenta", "Mika", "Noboru", "Osamu", "Reiko", "Saburo", "Tamaki", "Umeko", "Yasuo", "Kazue", "Ryota", "Shizu", "Tetsuo", "Wakana", "Gonta", "Hiyori", "Matsu", "Nanami", "Sora", "Tokio", "Yuzuki"];
  const FAMILY = { leaf: ["Kawabe", "Hayashi", "Komori", "Midorino", "Sugihara", "Takeshita"], sand: ["Sunagawa", "Akaishi", "Hidaka", "Karasuma", "Tsutsumi", "Oase"],
    mist: ["Minase", "Shimizu", "Kawakiri", "Ashino", "Isoda", "Namikawa"], cloud: ["Takane", "Ikazuchi", "Mineo", "Sorayama", "Fubuki", "Kumoi"],
    stone: ["Ishizaki", "Kanayama", "Iwamoto", "Tsuchiya", "Hagane", "Okabe"] };

  /* ---------------- System 7: economy ---------------- */
  const RES = ["mon", "food", "iron", "medicine", "crystals", "materials"];
  const RES_NAME = { mon: N.currency, food: "Food", iron: "Iron", medicine: "Medicine", crystals: N.crystals, materials: "Building Materials" };
  const PROD = { // per step
    forest: { mon: 30, food: 14, iron: 3, medicine: 6, crystals: 1, materials: 9 },
    desert: { mon: 42, food: 7, iron: 6, medicine: 3, crystals: 6, materials: 5 },
    lake: { mon: 30, food: 12, iron: 2, medicine: 8, crystals: 2, materials: 4 },
    peaks: { mon: 32, food: 8, iron: 10, medicine: 3, crystals: 5, materials: 6 },
    mesa: { mon: 30, food: 8, iron: 9, medicine: 2, crystals: 3, materials: 12 }
  };
  const TARGET = { mon: 6000, food: 800, iron: 400, medicine: 300, crystals: 200, materials: 500 };
  const BASE_PRICE = { mon: 1, food: 2, iron: 6, medicine: 8, crystals: 15, materials: 4 };
  const STOCK_CAP = 4; // stock never exceeds TARGET * STOCK_CAP

  /* ---------------- System 8: village sites (local offsets from the village centre, x/z in world units) ---------------- */
  const SITES = ["gov", "academy", "medical", "market", "training", "missionhq", "memorial", "barracks", "veilhq"];
  const SITE_NAME = { gov: "Government Hall", academy: "Ninja Academy", medical: "Medical Center", market: "Marketplace", training: "Training Grounds",
    missionhq: "Mission Headquarters", memorial: "Memorial Grounds", barracks: "Military Barracks", veilhq: N.veilHQ, plaza: "Village Plaza", home: "Homes", gate: "Village Gate" };
  function sitePos(vid, kind) { // deterministic ring around the centre; the client nudges each one to free ground
    const v = VILLAGES[vid]; if (!v) return [0, 0];
    if (kind === "plaza") return [v.c[0], v.c[1]];
    const i = SITES.indexOf(kind), ring = kind === "gate" ? 0.42 : kind === "home" ? 0.3 : 0.16 + (i % 3) * 0.045;
    const a = (i < 0 ? (kind === "gate" ? 4.2 : 2.6) : i * (Math.PI * 2 / SITES.length)) + VIDS.indexOf(vid) * 0.37;
    const R = Math.min(v.r * ring, kind === "gate" ? 120 : 62);
    return [Math.round((v.c[0] + Math.cos(a) * R) * 10) / 10, Math.round((v.c[1] + Math.sin(a) * R) * 10) / 10];
  }
  // border zones between villages (territory agreements)
  const ZONES = [
    { id: "ashford", name: "Ashen Ford", a: "leaf", b: "sand" }, { id: "reedgate", name: "Reedgate Shallows", a: "leaf", b: "mist" },
    { id: "highpass", name: "Highwind Pass", a: "leaf", b: "cloud" }, { id: "redmesa", name: "Red Mesa Steps", a: "sand", b: "stone" },
    { id: "frostvale", name: "Frostvale", a: "cloud", b: "stone" }
  ];

  /* ---------------- System 4: leadership rules ---------------- */
  const RULES = {
    term: 14 * DAY, reg: 24 * HOUR, vote: 48 * HOUR, council: 12 * HOUR, inaugDelay: 10 * MIN, ceremony: 75 * 1000,
    npcElectionEvery: 7 * DAY, firstElection: 1 * DAY,
    cooldown: 28 * DAY,            // after a term ends an account can't run again for 28 days (no consecutive terms)
    maxTermsWindow: 120 * DAY, maxTerms: 2,
    candMinLvl: 10, candMinRankI: 3, candMinRep: 300, candCitDays: 3,
    voterMinLvl: 5, voterAgeDays: 3, minVotes: 3, councilPass: 50,
    impeachMin: 3, impeachShare: 0.3, impeachApproval: 45, autoImpeachApproval: 20, autoImpeachSteps: 12,
    inactive: 72 * HOUR, appointCd: 12 * HOUR, appointMinLvl: 6, citizenChangeCd: 14 * DAY,
    warCdAfterPeace: 48 * HOUR, maxWars: 2, warMax: 7 * DAY, proposalTtl: 12 * HOUR, envoyCd: 6 * HOUR, envoyCost: 200,
    spendCapLeader: 0.25, spendCapOfficial: 0.1, donateMin: 10, donateMax: 5000,
    dayRep: 400, dayRyo: 1000, reqPerDay: 8, reqMinMs: 2 * MIN, evDoneMinMs: 3 * MIN,
    escortChecks: 2, escortGap: 5 * MIN, escortNear: 90, escortRyo: 150, escortRep: 25, escortPerDay: 3,
    keystoneDonate: 500
  };
  const REP_TIERS = [[0, "Stranger"], [50, "Known"], [150, "Respected"], [300, "Honored"], [700, "Hero of the Village"]];
  function repTier(n) { let t = REP_TIERS[0][1]; for (const r of REP_TIERS) if ((n || 0) >= r[0]) t = r[1]; return t; }

  /* ---------------- System 9: events ---------------- */
  const EVENTS = {
    trials: { name: N.trials, dur: 2 * HOUR, need: 0, rep: 40, ryo: 200, world: true, done: true },
    festival: { name: "Village Festival", dur: 3 * HOUR, need: 0, rep: 10, ryo: 40 },
    council: { name: "Emergency Council Meeting", dur: 1 * HOUR, need: 0, rep: 5, ryo: 0 },
    warprep: { name: "War Preparations", dur: 6 * HOUR, need: 2, rep: 20, ryo: 60, done: true },
    assassin: { name: "Assassination Threat", dur: 2 * HOUR, need: 3, rep: 50, ryo: 180, done: true },
    summit: { name: "Trade Summit", dur: 2 * HOUR, need: 0, rep: 10, ryo: 30 },
    defense: { name: "Village Defense", dur: 1 * HOUR, need: 3, rep: 40, ryo: 150, done: true },
    succession: { name: "Leadership Succession Ceremony", dur: 30 * MIN, need: 0, rep: 5, ryo: 20 },
    shortage: { name: "Supply Shortage", dur: 12 * HOUR, need: 3, rep: 15, ryo: 50, done: true },
    rogue: { name: "Rogue Shinobi Attack", dur: 1 * HOUR, need: 3, rep: 50, ryo: 180, done: true }
  };

  /* ---------------- helpers ---------------- */
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function hash(s) { let h = 2166136261 >>> 0; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
  function rng(seed) { let a = seed >>> 0; return function () { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function pairKey(a, b) { return a < b ? a + "|" + b : b + "|" + a; }
  function txt(s, n) { s = s == null ? "" : String(s).replace(/[\u0000-\u001f\u007f<>]/g, ""); return s.length > n ? s.slice(0, n) : s; }
  function nid(S, p) { S.seq = (S.seq || 0) + 1; return p + S.seq.toString(36); }
  function isVid(v) { return typeof v === "string" && Object.prototype.hasOwnProperty.call(VILLAGES, v); }
  function dist(a, b) { const A = VILLAGES[a].c, B = VILLAGES[b].c; return Math.hypot(A[0] - B[0], A[1] - B[1]); }

  function officialName(vid, role, k) {
    const r = rng(hash(vid + ":" + role + ":" + (k || 0)));
    return GIVEN[Math.floor(r() * GIVEN.length)] + " " + FAMILY[vid][Math.floor(r() * FAMILY[vid].length)];
  }
  function npcGov(vid) {
    const g = {};
    for (const role of APPOINTABLE) g[role] = { kind: "npc", name: officialName(vid, role), since: 0 };
    const council = []; for (let i = 0; i < 5; i++) council.push({ name: "Elder " + officialName(vid, "council", i).split(" ")[1] + (i ? "" : ""), bias: Math.round((rng(hash(vid + "cb" + i))() - 0.5) * 20) });
    // make council seat names unique within the village
    const seen = {}; council.forEach((c, i) => { if (seen[c.name]) c.name = "Elder " + officialName(vid, "council", i + 7).split(" ")[0] + " " + FAMILY[vid][i % 6]; seen[c.name] = 1; });
    return { off: g, council };
  }

  /* ---------------- world creation ---------------- */
  function newWorld(seed, now) {
    const S = { v: 1, ver: VERSION, seed: String(seed || "base"), t0: now, last: -1, seq: 0, vil: {}, rel: {}, props: [], trades: [], cars: [], ev: [], news: [], zones: {} };
    VIDS.forEach((vid, i) => {
      const p = PROD[VILLAGES[vid].biome], res = {};
      for (const k of RES) res[k] = Math.round(TARGET[k] * 0.8 + p[k] * 6);
      S.vil[vid] = {
        id: vid, res, pop: 1400 + i * 130, mil: 520 + (vid === "cloud" ? 120 : vid === "stone" ? 80 : 0), sec: 70, morale: 65, approval: 65, threat: 20,
        posture: "guarded", border: "open", gov: npcGov(vid),
        lead: { kind: "npc", name: LEADERS[vid].name, since: now, termEnd: 0, acting: false },
        el: null, nextEl: now + RULES.firstElection + i * HOUR, lowApp: 0, imp: null, cer: null, spent: { day: -1, by: {} }, warExh: 0, successor: null
      };
    });
    for (let i = 0; i < VIDS.length; i++) for (let j = i + 1; j < VIDS.length; j++) {
      const a = VIDS[i], b = VIDS[j];
      S.rel[pairKey(a, b)] = { st: "peace", since: now, peaceAt: 0, war: null };
    }
    S.op = {}; for (const a of VIDS) { S.op[a] = {}; for (const b of VIDS) if (a !== b) S.op[a][b] = Math.round((rng(hash(S.seed + a + b))() - 0.5) * 30); }
    for (const z of ZONES) S.zones[z.id] = "shared";
    news(S, now, null, "The five villages convene under one shared sky. Each Warden holds their seat.", "world");
    return S;
  }

  function news(S, t, vid, text, kind) { S.news.push({ t, vid: vid || null, text: txt(text, 220), k: kind || "info" }); if (S.news.length > 120) S.news.splice(0, S.news.length - 120); }

  /* ---------------- derived values ---------------- */
  function price(S, vid, res) { const st = S.vil[vid].res[res] || 0; return Math.round(BASE_PRICE[res] * clamp(Math.sqrt(TARGET[res] / (st + 1)), 0.4, 3) * 100) / 100; }
  function shortages(V) { const out = []; for (const k of RES) if ((V.res[k] || 0) < TARGET[k] * 0.15) out.push(k); return out; }
  function wars(S, vid) { const out = []; for (const k in S.rel) if (S.rel[k].st === "war" && k.split("|").indexOf(vid) >= 0) out.push(k.split("|").find((x) => x !== vid)); return out; }
  function allies(S, vid) { const out = []; for (const k in S.rel) if (S.rel[k].st === "alliance" && k.split("|").indexOf(vid) >= 0) out.push(k.split("|").find((x) => x !== vid)); return out; }
  function rel(S, a, b) { return S.rel[pairKey(a, b)]; }

  function dashboard(S, vid) { // System 5
    const V = S.vil[vid];
    return {
      vid, name: VILLAGES[vid].name, leader: V.lead.name, leaderKind: V.lead.kind, acting: !!V.lead.acting, termEnd: V.lead.termEnd || null,
      population: V.pop, military: Math.round(V.mil), funds: Math.round(V.res.mon), resources: Object.assign({}, V.res),
      missions: S.cars.filter((c) => c.st === "enroute" && (c.from === vid || c.to === vid)).length + S.ev.filter((e) => e.st === "live" && (e.vid === vid || !e.vid) && EVENTS[e.kind].done).length,
      wars: wars(S, vid), alliances: allies(S, vid),
      trades: S.trades.filter((t) => t.on && (t.a === vid || t.b === vid)).map((t) => t.id), security: Math.round(V.sec), reputation: Math.round(V.morale),
      approval: Math.round(V.approval), threat: Math.round(V.threat), border: V.border, posture: V.posture, shortages: shortages(V),
      prices: RES.reduce((o, k) => (o[k] = price(S, vid, k), o), {})
    };
  }

  /* ---------------- lazy tick (System 10: NPC leaders keep deciding with nobody online) ---------------- */
  function tick(S, now, hooks) {
    const cur = Math.floor((now - S.t0) / STEP);
    if (cur <= S.last) { phaseCheck(S, now, hooks); return 0; }
    let from = S.last + 1, n = 0;
    if (cur - from + 1 > MAX_CATCHUP) { fastForward(S, cur - MAX_CATCHUP - from + 1); from = cur - MAX_CATCHUP + 1; }
    for (let s = from; s <= cur; s++) { step(S, s, S.t0 + s * STEP, hooks); n++; }
    S.last = cur;
    phaseCheck(S, now, hooks);
    return n;
  }
  function fastForward(S, k) { // cheap bulk economy for long empty gaps: production only, clamped
    for (const vid of VIDS) { const V = S.vil[vid], p = PROD[VILLAGES[vid].biome]; for (const r of RES) V.res[r] = clamp(Math.round(V.res[r] + p[r] * k * 0.5), 0, TARGET[r] * STOCK_CAP); }
  }
  function step(S, s, t, hooks) {
    const R = rng(hash(S.seed + ":" + s));
    for (const vid of VIDS) economyStep(S, vid, t, R);
    caravanStep(S, t, R, hooks);
    tradeStep(S, t);
    warStep(S, t, R);
    for (const vid of VIDS) npcDecide(S, vid, t, R);
    eventStep(S, t, R, hooks);
    for (const vid of VIDS) politicsStep(S, vid, t, R, hooks);
    S.props = S.props.filter((p) => { if (p.st === "open" && t > p.exp) { p.st = "expired"; } return p.st === "open" || t - p.at < DAY; }).slice(-40);
  }
  function phaseCheck(S, now, hooks) { for (const vid of VIDS) electionPhase(S, vid, now, hooks); }

  function economyStep(S, vid, t, R) {
    const V = S.vil[vid], p = PROD[VILLAGES[vid].biome], atWar = wars(S, vid).length;
    let bonus = 1 + S.ev.filter((e) => e.st === "live" && e.kind === "festival" && e.vid === vid).length * 0.05;
    for (const z of ZONES) if (S.zones[z.id] === vid) bonus += 0.04;
    const short = shortages(V).length;
    for (const r of RES) {
      let prod = p[r] * bonus * (V.morale > 40 ? 1 : 0.8) * (short && r !== "mon" ? 1.05 : 1);
      if (r === "mon") prod = p.mon * bonus * 0.6 + V.pop / 400;
      V.res[r] += prod;
    }
    V.res.food -= V.pop / 260 + (atWar ? 3 : 0);
    V.res.medicine -= 1.5 + atWar * 2.5 + (V.threat > 60 ? 1 : 0);
    V.res.iron -= V.mil / 260 + atWar * 2;
    V.res.materials -= 2.5; V.res.crystals -= 0.8 + atWar * 0.6;
    V.res.mon -= V.mil / 90;
    for (const r of RES) V.res[r] = clamp(Math.round(V.res[r] * 10) / 10, 0, TARGET[r] * STOCK_CAP);
    const sh = shortages(V);
    V.morale = clamp(V.morale + (sh.length ? -0.6 * sh.length : 0.25) - atWar * 0.4, 0, 100);
    V.pop = Math.round(clamp(V.pop + (V.res.food > TARGET.food * 0.5 ? (R() < 0.5 ? 1 : 0) : V.res.food < TARGET.food * 0.15 ? -2 : 0), 600, 3000));
    V.threat = clamp(V.threat + (R() - 0.45) * 1.6 + (V.sec < 40 ? 0.5 : 0), 0, 100);
    V.sec = clamp(V.sec + (V.posture === "fortified" ? 0.3 : V.posture === "open" ? -0.2 : 0.05) - (V.threat > 70 ? 0.3 : 0), 0, 100);
    if (sh.length && !S.ev.some((e) => e.kind === "shortage" && e.vid === vid && e.st === "live")) startEvent(S, "shortage", vid, t, { res: sh[0] });
  }

  function tradeStep(S, t) {
    for (const T of S.trades) {
      if (!T.on) continue;
      if (t >= T.until) { T.on = false; continue; }
      const ra = rel(S, T.a, T.b); if (ra.st === "war") { T.on = false; continue; }
      if (t >= T.next) { T.next = t + T.every; dispatch(S, T.a, T.b, { [T.give.res]: T.give.n }, t, T.id); dispatch(S, T.b, T.a, { [T.get.res]: T.get.n }, t, T.id); }
    }
  }
  function dispatch(S, from, to, cargo, t, tid) {
    const V = S.vil[from]; const real = {};
    for (const r in cargo) { const n = Math.max(0, Math.min(cargo[r], Math.floor(V.res[r]))); if (n > 0) { V.res[r] -= n; real[r] = n; } }
    if (!Object.keys(real).length) return null;
    if (S.vil[to].border === "closed" && rel(S, from, to).st !== "alliance") { for (const r in real) V.res[r] += real[r]; news(S, t, from, VILLAGES[to].short + " closed its borders: a caravan from " + VILLAGES[from].short + " turned back.", "trade"); return null; }
    const C = { id: nid(S, "c"), from, to, cargo: real, dep: t, arr: t + HOUR + Math.round(dist(from, to) * 1000), st: "enroute", esc: {}, int: {}, tid: tid || null };
    S.cars.push(C); if (S.cars.length > 40) S.cars = S.cars.filter((c) => c.st === "enroute").concat(S.cars.filter((c) => c.st !== "enroute").slice(-10)).slice(-40);
    return C;
  }
  function caravanPos(C, t) { const A = VILLAGES[C.from].c, B = VILLAGES[C.to].c, f = clamp((t - C.dep) / (C.arr - C.dep), 0, 1); return [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, f]; }
  function caravanStep(S, t, R, hooks) {
    for (const C of S.cars) {
      if (C.st !== "enroute" || t < C.arr) continue;
      const ne = Object.values(C.esc).filter((e) => e.n >= RULES.escortChecks).length, ni = Object.values(C.int).filter((e) => e.n >= RULES.escortChecks).length;
      const thr = (S.vil[C.from].threat + S.vil[C.to].threat) / 2;
      let risk = 0.03 + thr / 700 + (wars(S, C.from).length || wars(S, C.to).length ? 0.08 : 0);
      risk = clamp(risk + 0.18 * ni - 0.12 * ne, 0.01, 0.9);
      const roll = rng(hash(S.seed + C.id))();
      if (roll < risk) {
        C.st = ni ? "intercepted" : "lost";
        if (ni) { const winners = {}; for (const k in C.int) if (C.int[k].n >= RULES.escortChecks) winners[C.int[k].vid] = 1; const w = Object.keys(winners)[0]; if (w) for (const r in C.cargo) S.vil[w].res[r] += Math.floor(C.cargo[r] / 2); }
        news(S, t, C.to, "A caravan from " + VILLAGES[C.from].short + " to " + VILLAGES[C.to].short + (ni ? " was intercepted." : " was lost to bandits."), "trade");
        S.vil[C.to].morale = clamp(S.vil[C.to].morale - 1, 0, 100);
      } else {
        C.st = "arrived"; for (const r in C.cargo) S.vil[C.to].res[r] = clamp(S.vil[C.to].res[r] + C.cargo[r], 0, TARGET[r] * STOCK_CAP);
        S.op[C.to][C.from] = clamp(S.op[C.to][C.from] + 1, -100, 100);
      }
      if (hooks && hooks.caravan) hooks.caravan(C, t);
    }
  }

  function warStep(S, t, R) {
    for (const k in S.rel) {
      const L = S.rel[k]; if (L.st !== "war") continue;
      const [a, b] = k.split("|"), A = S.vil[a], B = S.vil[b];
      const pa = A.mil * (0.8 + R() * 0.4) * (1 + allies(S, a).length * 0.1), pb = B.mil * (0.8 + R() * 0.4) * (1 + allies(S, b).length * 0.1);
      A.mil = Math.max(50, A.mil - pb * 0.006); B.mil = Math.max(50, B.mil - pa * 0.006);
      L.war.score += (pa - pb) / 100;
      A.warExh += 1; B.warExh += 1;
      if (R() < 0.08) startEvent(S, "defense", pa < pb ? a : b, t, { against: pa < pb ? b : a });
      if (t - L.since > RULES.warMax) makePeace(S, a, b, t, "The war between " + VILLAGES[a].short + " and " + VILLAGES[b].short + " burns out. A truce is signed.");
    }
  }
  function makePeace(S, a, b, t, msg) {
    const L = rel(S, a, b); const sc = L.war ? L.war.score : 0; L.st = "peace"; L.since = t; L.peaceAt = t; L.war = null;
    const win = sc > 3 ? a : sc < -3 ? b : null;
    if (win) { S.vil[win].morale = clamp(S.vil[win].morale + 8, 0, 100); startEvent(S, "festival", win, t, { why: "victory" }); }
    S.vil[a].warExh = 0; S.vil[b].warExh = 0;
    news(S, t, null, msg + (win ? " " + VILLAGES[win].short + " celebrates." : ""), "war");
  }

  /* ---------------- NPC leaders: autonomous decisions ---------------- */
  function npcLeads(S, vid) { return S.vil[vid].lead.kind === "npc"; }
  function utilityFor(S, vid, P) { // how much an NPC leader likes a proposal (> 0 = accept)
    const pe = LEADERS[vid].pers, V = S.vil[vid], op = S.op[vid][P.from] + (P.bias || 0);
    switch (P.kind) {
      case "peace": return 0.2 + pe.caution * 0.6 + V.warExh / 200 - pe.pride * 0.4 + op / 200 + (V.mil < S.vil[P.from].mil ? 0.3 : -0.1);
      case "alliance": return -0.25 + op / 80 + pe.loyalty * 0.3 - allies(S, vid).length * 0.15;
      case "trade": { const need = shortages(V).indexOf(P.terms.get.res) >= 0 ? 0.4 : 0; const giveV = P.terms.get.n * price(S, vid, P.terms.get.res), getV = P.terms.give.n * price(S, vid, P.terms.give.res); return -0.1 + pe.trade * 0.4 + need + (getV - giveV) / Math.max(1, giveV) * 0.5 + op / 200; }
      case "support": return -0.1 + pe.loyalty * 0.6 + op / 150 - (wars(S, vid).length ? 0.3 : 0);
      case "territory": return -0.3 + op / 120 + (P.terms.owner === "shared" ? 0.35 : P.terms.owner === vid ? 0.6 : -pe.pride * 0.5);
      case "summit": return 0.1 + pe.trade * 0.3 + op / 200;
      default: return -1;
    }
  }
  function npcDecide(S, vid, t, R) {
    const V = S.vil[vid], pe = LEADERS[vid].pers, npc = npcLeads(S, vid);
    // answer proposals addressed to an NPC-led village
    if (npc) for (const P of S.props) if (P.st === "open" && P.to === vid && t - P.at >= STEP) answerProposal(S, P, utilityFor(S, vid, P) > 0, t, "npc");
    if (!npc) return;
    const sh = shortages(V);
    // 1. shortages: propose a trade to the best partner with a surplus
    if (sh.length && R() < 0.35 && !S.props.some((p) => p.st === "open" && p.from === vid && p.kind === "trade")) {
      const need = sh[0]; let best = null, bs = -1e9;
      for (const o of VIDS) { if (o === vid || rel(S, vid, o).st === "war") continue; const s = S.vil[o].res[need] / TARGET[need] + S.op[vid][o] / 100; if (s > bs) { bs = s; best = o; } }
      let give = "mon", gv = 0; for (const r of RES) { const v = V.res[r] / TARGET[r]; if (r !== need && v > gv) { gv = v; give = r; } }
      if (best && S.vil[best].res[need] > TARGET[need] * 0.4) propose(S, { kind: "trade", from: vid, to: best, terms: { give: { res: give, n: Math.round(TARGET[give] * 0.05) }, get: { res: need, n: Math.round(TARGET[need] * 0.05) }, every: 8 * STEP, dur: 3 * DAY } }, t);
    }
    // 2. war: rare, only proud/aggressive leaders against a weak village they dislike, never against an ally
    if (R() < 0.012 * (0.4 + pe.aggr) && wars(S, vid).length < 1) {
      for (const o of VIDS) {
        if (o === vid) continue; const L = rel(S, vid, o);
        if (L.st !== "peace" || (L.peaceAt && t - L.peaceAt < RULES.warCdAfterPeace * 2)) continue;
        if (S.op[vid][o] < -25 && V.mil > S.vil[o].mil * (1.25 - pe.aggr * 0.3) && R() < pe.aggr) { declareWar(S, vid, o, t, LEADERS[vid].name); break; }
      }
    }
    // 3. at war and tired: propose peace
    for (const o of wars(S, vid)) if (V.warExh > 24 * (1 + pe.pride) && R() < 0.2 + pe.caution * 0.3 && !S.props.some((p) => p.st === "open" && p.kind === "peace" && p.from === vid && p.to === o)) propose(S, { kind: "peace", from: vid, to: o, terms: {} }, t);
    // 4. friendly neighbour: alliance
    if (R() < 0.01 * (0.5 + pe.loyalty)) for (const o of VIDS) if (o !== vid && rel(S, vid, o).st === "peace" && S.op[vid][o] > 35 && allies(S, vid).length < 2) { propose(S, { kind: "alliance", from: vid, to: o, terms: {} }, t); break; }
    // 5. rogue threat: spend on the Veil Corps
    if (V.threat > 55 && V.res.mon > 800 && R() < 0.4 + pe.caution * 0.4) { const c = Math.round(Math.min(V.res.mon * 0.08, 600)); V.res.mon -= c; V.threat = clamp(V.threat - c / 25, 0, 100); V.sec = clamp(V.sec + c / 60, 0, 100); if (R() < 0.3) news(S, t, vid, LEADERS[vid].name + " sends the " + N.veilCorps + " after rogue shinobi near " + VILLAGES[vid].short + ".", "rogue"); }
    // 6. budget: keep the military near what the personality wants
    const wantMil = 450 + pe.aggr * 400 + wars(S, vid).length * 250;
    if (V.mil < wantMil && V.res.mon > 1500 && V.res.iron > 60) { V.res.mon -= 120; V.res.iron -= 20; V.mil += 18; }
    // 7. posture & borders follow threat / war
    V.posture = wars(S, vid).length || V.threat > 70 ? "fortified" : pe.trade > 0.7 ? "open" : "guarded";
    const enemyNear = wars(S, vid).length > 0; V.border = enemyNear && pe.caution > 0.6 ? "restricted" : V.border === "closed" && !enemyNear ? "restricted" : V.border === "restricted" && !enemyNear && R() < 0.1 ? "open" : V.border;
    // 8. drift of opinions, festivals when the mood is high
    for (const o of VIDS) if (o !== vid) S.op[vid][o] = clamp(S.op[vid][o] + (R() - 0.5) * 1.2 + (rel(S, vid, o).st === "alliance" ? 0.2 : rel(S, vid, o).st === "war" ? -0.3 : 0), -100, 100);
    if (V.morale > 82 && R() < 0.03 && !S.ev.some((e) => e.kind === "festival" && e.vid === vid && t - e.t0 < 3 * DAY)) startEvent(S, "festival", vid, t, { why: "mood" });
    if (R() < 0.02) news(S, t, vid, LEADERS[vid].name + ": \"" + (wars(S, vid).length ? LEADERS[vid].lines.war : sh.length ? "We are short of " + RES_NAME[sh[0]] + ". Every caravan matters." : LEADERS[vid].lines.greet) + "\"", "announce");
  }

  function propose(S, P, t) {
    const o = Object.assign({ id: nid(S, "p"), at: t, exp: t + RULES.proposalTtl, st: "open" }, P);
    S.props.push(o); news(S, t, P.to, VILLAGES[P.from].short + " proposes " + (P.kind === "trade" ? "a trade agreement" : P.kind === "support" ? "a request for military support" : P.kind === "territory" ? "a territory agreement" : "a " + P.kind) + " to " + VILLAGES[P.to].short + ".", "diplo");
    return o;
  }
  function answerProposal(S, P, yes, t, by) {
    if (P.st !== "open") return { ok: false, err: "closed" };
    const a = P.from, b = P.to, L = rel(S, a, b);
    if (!yes) { P.st = "rejected"; S.op[a][b] = clamp(S.op[a][b] - 2, -100, 100); news(S, t, a, VILLAGES[b].short + " rejects the " + P.kind + " proposal from " + VILLAGES[a].short + ".", "diplo"); return { ok: true, st: P.st }; }
    if (P.kind === "peace") { if (L.st !== "war") { P.st = "void"; return { ok: false, err: "not at war" }; } makePeace(S, a, b, t, VILLAGES[a].short + " and " + VILLAGES[b].short + " sign a peace."); }
    else if (P.kind === "alliance") { if (L.st !== "peace") { P.st = "void"; return { ok: false, err: "not at peace" }; } L.st = "alliance"; L.since = t; news(S, t, null, VILLAGES[a].short + " and " + VILLAGES[b].short + " form an alliance.", "diplo"); }
    else if (P.kind === "trade") { if (L.st === "war") { P.st = "void"; return { ok: false, err: "at war" }; } const T = { id: nid(S, "t"), a, b, give: P.terms.give, get: P.terms.get, every: P.terms.every || 8 * STEP, next: t, until: t + (P.terms.dur || 3 * DAY), on: true }; S.trades.push(T); S.trades = S.trades.filter((x) => x.on || t - x.until < DAY).slice(-24); news(S, t, null, VILLAGES[a].short + " and " + VILLAGES[b].short + " agree on trade: " + T.give.n + " " + RES_NAME[T.give.res] + " for " + T.get.n + " " + RES_NAME[T.get.res] + ".", "trade"); }
    else if (P.kind === "support") { const n = Math.round(Math.min(S.vil[b].mil * 0.15, 150)); S.vil[b].mil -= n; S.vil[a].mil += n; news(S, t, a, VILLAGES[b].short + " sends " + n + " shinobi to support " + VILLAGES[a].short + ".", "war"); }
    else if (P.kind === "territory") { S.zones[P.terms.zone] = P.terms.owner; news(S, t, null, "Territory agreement: " + (ZONES.find((z) => z.id === P.terms.zone) || {}).name + " is now " + (P.terms.owner === "shared" ? "shared" : "held by " + VILLAGES[P.terms.owner].short) + ".", "diplo"); }
    else if (P.kind === "summit") { startEvent(S, "summit", null, t, { with: [a, b] }); }
    P.st = "accepted"; P.by = by; S.op[a][b] = clamp(S.op[a][b] + 4, -100, 100); S.op[b][a] = clamp(S.op[b][a] + 3, -100, 100);
    return { ok: true, st: P.st };
  }
  function declareWar(S, a, b, t, who) {
    const L = rel(S, a, b); L.st = "war"; L.since = t; L.war = { by: a, score: 0 };
    S.op[b][a] = clamp(S.op[b][a] - 25, -100, 100);
    news(S, t, null, (who || VILLAGES[a].short) + " of " + VILLAGES[a].short + " declares war on " + VILLAGES[b].short + "!", "war");
    for (const T of S.trades) if (T.on && ((T.a === a && T.b === b) || (T.a === b && T.b === a))) T.on = false;
    startEvent(S, "council", b, t, { why: "war" }); startEvent(S, "warprep", a, t, {}); startEvent(S, "warprep", b, t, {});
    for (const al of allies(S, b)) if (al !== a && S.vil[al].lead.kind === "npc" && LEADERS[al].pers.loyalty > 0.6) { const n = Math.round(Math.min(S.vil[al].mil * 0.1, 100)); S.vil[al].mil -= n; S.vil[b].mil += n; }
  }

  /* ---------------- events ---------------- */
  function startEvent(S, kind, vid, t, data) {
    if (S.ev.some((e) => e.st === "live" && e.kind === kind && e.vid === (vid || null))) return null;
    const D = EVENTS[kind]; const e = { id: nid(S, "e"), kind, vid: vid || null, t0: t, t1: t + D.dur, st: "live", part: {}, done: {}, n: 0, nd: 0, need: D.need, data: data || {} };
    S.ev.push(e); S.ev = S.ev.filter((x) => x.st === "live").concat(S.ev.filter((x) => x.st !== "live").slice(-15)).slice(-40);
    news(S, t, vid, D.name + (vid ? " in " + VILLAGES[vid].short : " across the five villages") + (kind === "shortage" && data && data.res ? ": " + RES_NAME[data.res] + " is running out." : "."), "event");
    return e;
  }
  function eventStep(S, t, R, hooks) {
    // scheduled / random triggers
    const week = Math.floor((t - S.t0) / (7 * DAY));
    if (!S.ev.some((e) => e.kind === "trials" && e.data.week === week)) { const off = 2 * DAY + 18 * HOUR; if (t - S.t0 - week * 7 * DAY >= off) startEvent(S, "trials", null, t, { week }); }
    for (const vid of VIDS) {
      const V = S.vil[vid];
      if ((V.approval < 35 || wars(S, vid).length) && R() < 0.01) startEvent(S, "assassin", vid, t, {});
      if (V.threat > 60 && R() < 0.03) startEvent(S, "rogue", vid, t, {});
      const shv = shortages(V); if (shv.length && R() < 0.1) startEvent(S, "shortage", vid, t, { res: shv[0] });
    }
    for (const e of S.ev) {
      if (e.st !== "live") continue;
      if (e.kind === "shortage" && e.data.res && S.vil[e.vid].res[e.data.res] >= TARGET[e.data.res] * 0.25) { resolveEvent(S, e, true, t, hooks); continue; }
      if (t >= e.t1) resolveEvent(S, e, (EVENTS[e.kind].done ? e.nd : e.n) >= e.need, t, hooks);
    }
  }
  function resolveEvent(S, e, ok, t, hooks) {
    e.st = ok ? "won" : "failed"; const V = e.vid ? S.vil[e.vid] : null, D = EVENTS[e.kind];
    switch (e.kind) {
      case "festival": if (V) { V.morale = clamp(V.morale + 6, 0, 100); V.res.food = Math.max(0, V.res.food - 60); } break;
      case "warprep": if (V) V.mil += 20 + e.nd * 8; break;
      case "assassin": if (V) { if (ok) V.approval = clamp(V.approval + 8, 0, 100); else { V.approval = clamp(V.approval - (V.lead.kind === "player" ? 15 : 5), 0, 100); V.morale = clamp(V.morale - 6, 0, 100); } } break;
      case "summit": for (const a of (e.data.with || VIDS)) for (const b of (e.data.with || VIDS)) if (a !== b) S.op[a][b] = clamp(S.op[a][b] + 8, -100, 100); break;
      case "defense": if (V) { if (ok) { V.mil += 25; V.morale = clamp(V.morale + 4, 0, 100); } else for (const r of RES) V.res[r] = Math.round(V.res[r] * 0.9); } break;
      case "shortage": if (V && !ok) V.morale = clamp(V.morale - 5, 0, 100); break;
      case "rogue": if (V) { if (ok) V.threat = clamp(V.threat - 30, 0, 100); else V.sec = clamp(V.sec - 10, 0, 100); } break;
      case "trials": for (const k in e.done) { const vid = e.done[k]; if (S.vil[vid]) S.vil[vid].morale = clamp(S.vil[vid].morale + 0.5, 0, 100); } break;
      default: break;
    }
    news(S, t, e.vid, D.name + (e.vid ? " in " + VILLAGES[e.vid].short : "") + (ok ? " ends well." : " ends badly."), "event");
    if (hooks && hooks.event) hooks.event(e, ok, t);
  }

  /* ---------------- politics: elections, impeachment, inactivity ---------------- */
  function politicsStep(S, vid, t, R, hooks) {
    const V = S.vil[vid], sh = shortages(V).length, w = wars(S, vid), losing = w.filter((o) => { const L = rel(S, vid, o); return L.war && ((L.war.score < 0) === (pairKey(vid, o).split("|")[0] === vid)); }).length;
    const target = clamp(0.6 * V.morale + 20 - 8 * sh + 6 * allies(S, vid).length - 12 * losing, 0, 100);
    V.approval = clamp(V.approval + (target - V.approval) * 0.05, 0, 100);
    if (V.lead.kind === "player") {
      V.lowApp = V.approval < RULES.autoImpeachApproval ? V.lowApp + 1 : 0;
      if (V.lowApp >= RULES.autoImpeachSteps) removeLeader(S, vid, t, "The " + N.council + " removes " + V.lead.name + " after a long loss of confidence.", "impeached", hooks);
      else if (V.lead.seen && t - V.lead.seen > RULES.inactive) removeLeader(S, vid, t, V.lead.name + " has not been seen for three days. The " + N.council + " names an emergency replacement.", "inactive", hooks);
      else if (V.imp && V.imp.st === "open" && V.imp.n >= impeachNeed(V)) { V.imp.st = V.approval < RULES.impeachApproval ? "passed" : "failed"; if (V.imp.st === "passed") removeLeader(S, vid, t, "The " + N.council + " upholds the citizens' petition. " + V.lead.name + " is impeached.", "impeached", hooks); else news(S, t, vid, "The " + N.council + " rejects the petition against " + V.lead.name + ".", "politics"); }
    }
  }
  function impeachNeed(V) { return Math.max(RULES.impeachMin, Math.ceil((V.lastTurnout || 0) * RULES.impeachShare)); }
  function removeLeader(S, vid, t, msg, why, hooks) {
    const V = S.vil[vid], old = V.lead; if (old.kind !== "player") return;
    if (hooks && hooks.termEnd) hooks.termEnd(old.key, vid, t, why);
    const succ = why === "resigned" && V.successor && V.successor.key && V.successor.key !== old.key ? V.successor : null;
    V.lead = succ ? { kind: "player", key: succ.key, name: succ.name, since: t, termEnd: t + RULES.reg + RULES.vote + RULES.council + RULES.inaugDelay, acting: true, seen: t }
      : { kind: "npc", name: LEADERS[vid].name, since: t, termEnd: 0, acting: true };
    if (succ) for (const r of APPOINTABLE) if (V.gov.off[r].key === succ.key) V.gov.off[r] = { kind: "npc", name: officialName(vid, r), since: t };
    // appointments end with the term (an acting successor keeps the other appointees until the election)
    if (!succ) for (const r of APPOINTABLE) if (V.gov.off[r].kind === "player") { if (hooks && hooks.officeEnd) hooks.officeEnd(V.gov.off[r].key, vid, r, t); V.gov.off[r] = { kind: "npc", name: officialName(vid, r), since: t }; }
    V.successor = null; V.imp = null; V.lowApp = 0;
    news(S, t, vid, msg + (succ ? " " + succ.name + " serves as acting " + N.leader + "." : " " + LEADERS[vid].name + " takes the seat as acting " + N.leader + "."), "politics");
    startEvent(S, "council", vid, t, { why });
    if (!V.el) openElection(S, vid, t);
  }
  function openElection(S, vid, t) {
    const V = S.vil[vid]; if (V.el) return V.el;
    V.el = { id: nid(S, "el"), ph: "reg", t0: t, t1: t + RULES.reg, cands: [], votes: {}, turnout: 0 };
    news(S, t, vid, VILLAGES[vid].short + " opens candidate registration for the next " + N.leader + ".", "politics");
    return V.el;
  }
  function councilScore(S, vid, c, share) {
    const V = S.vil[vid], bias = V.gov.council.reduce((a, x) => a + x.bias, 0) / V.gov.council.length;
    return Math.round(40 * clamp(c.rep / 1000, 0, 1) + 30 * share + 20 * clamp(c.lvl / 50, 0, 1) + bias * 0.5 + V.morale / 10);
  }
  function electionPhase(S, vid, now, hooks) {
    const V = S.vil[vid];
    if (!V.el) {
      if (V.lead.kind === "npc" && now >= V.nextEl) openElection(S, vid, now);
      else if (V.lead.kind === "player" && !V.lead.acting && V.lead.termEnd && now >= V.lead.termEnd - (RULES.reg + RULES.vote + RULES.council + RULES.inaugDelay)) openElection(S, vid, now);
    }
    // a player's term that ran out with no successor elected: the NPC leader takes the seat again
    if (V.lead.kind === "player" && V.lead.termEnd && now >= V.lead.termEnd && !(V.el && V.el.ph === "inaug")) {
      if (hooks && hooks.termEnd) hooks.termEnd(V.lead.key, vid, now, "term");
      for (const r of APPOINTABLE) if (V.gov.off[r].kind === "player") { if (hooks && hooks.officeEnd) hooks.officeEnd(V.gov.off[r].key, vid, r, now); V.gov.off[r] = { kind: "npc", name: officialName(vid, r), since: now }; }
      news(S, now, vid, V.lead.name + "'s term ends. " + LEADERS[vid].name + " returns to the seat until a new " + N.leader + " is chosen.", "politics");
      V.lead = { kind: "npc", name: LEADERS[vid].name, since: now, termEnd: 0, acting: false }; V.nextEl = now + RULES.npcElectionEvery; V.successor = null; V.imp = null;
    }
    const E = V.el; if (!E) return;
    if (E.ph === "reg" && now >= E.t1) {
      if (!E.cands.length) { V.el = null; V.nextEl = now + RULES.npcElectionEvery; if (V.lead.kind === "player" && !V.lead.acting) V.lead.termEnd = Math.max(V.lead.termEnd, now); news(S, now, vid, "No eligible candidate registered. " + V.lead.name + " keeps the seat.", "politics"); return; }
      E.ph = "vote"; E.t1 = now + RULES.vote; news(S, now, vid, "Voting is open in " + VILLAGES[vid].short + ": " + E.cands.map((c) => c.name).join(", ") + ".", "politics");
    }
    if (E.ph === "vote" && now >= E.t1) {
      E.ph = "council"; E.t1 = now + RULES.council;
      const tot = Object.values(E.votes).reduce((a, b) => a + b, 0); E.turnout = tot; V.lastTurnout = tot;
      const ranked = E.cands.slice().sort((a, b) => (E.votes[b.key] || 0) - (E.votes[a.key] || 0) || b.rep - a.rep || a.at - b.at);
      const top = ranked[0], share = tot ? (E.votes[top.key] || 0) / tot : 0;
      E.winner = top.key; E.score = councilScore(S, vid, top, tot >= RULES.minVotes ? share : 0);
      E.pass = (tot >= RULES.minVotes || E.score >= 60) && E.score >= RULES.councilPass && !top.blocked;
      news(S, now, vid, "Votes are counted (" + tot + "). The " + N.council + " now evaluates " + top.name + ".", "politics");
    }
    if (E.ph === "council" && now >= E.t1) {
      const top = E.cands.find((c) => c.key === E.winner);
      const ok = E.pass && top && !top.blocked && !(hooks && hooks.blocked && hooks.blocked(top.key, vid, now));
      if (!ok) { news(S, now, vid, "The " + N.council + " does not approve " + (top ? top.name : "the candidate") + ". " + V.lead.name + " keeps the seat.", "politics"); V.el = null; V.nextEl = now + RULES.npcElectionEvery; if (V.lead.kind === "player" && V.lead.acting) V.lead.termEnd = now + RULES.npcElectionEvery; if (V.lead.kind === "npc") V.lead.acting = false; return; }
      E.ph = "inaug"; E.t1 = now + RULES.inaugDelay;
      V.cer = { at: E.t1, who: top.name, key: top.key, from: V.lead.name, fromNpc: V.lead.kind === "npc", vid, title: N.leaderOf(vid), dur: RULES.ceremony };
      news(S, now, vid, "The " + N.council + " approves " + top.name + ". The inauguration begins soon at the " + SITE_NAME.gov + ".", "politics");
      startEvent(S, "succession", vid, now, { who: top.name });
    }
    if (E.ph === "inaug" && now >= E.t1) {
      const top = E.cands.find((c) => c.key === E.winner), old = V.lead;
      if (old.kind === "player" && old.key !== top.key) { if (hooks && hooks.termEnd) hooks.termEnd(old.key, vid, now, "term"); }
      for (const r of APPOINTABLE) if (V.gov.off[r].kind === "player") { if (hooks && hooks.officeEnd) hooks.officeEnd(V.gov.off[r].key, vid, r, now); V.gov.off[r] = { kind: "npc", name: officialName(vid, r), since: now }; }
      V.lead = { kind: "player", key: top.key, name: top.name, since: now, termEnd: now + RULES.term, acting: false, seen: now };
      V.approval = clamp(Math.max(V.approval, 55), 0, 100); V.lowApp = 0; V.imp = null; V.successor = null;
      if (hooks && hooks.termStart) hooks.termStart(top.key, vid, now);
      news(S, now, vid, top.name + " is inaugurated as " + N.leaderOf(vid) + ". " + LEADERS[vid].name + " stays on as Elder Advisor.", "politics");
      V.el = null; V.nextEl = 0;
    }
  }

  /* ---------------- accounts (server keeps one record per account key) ---------------- */
  function newAcct(key, now) { return { v: 1, key, first: now, cit: null, rep: {}, q: 0, f: {}, don: 0, votes: {}, cand: {}, sign: {}, terms: [], lastTermEnd: 0, office: null, avail: false, day: { d: -1, rep: 0, ryo: 0, req: 0, esc: 0 }, reqs: {}, ev: {}, seen: now }; }
  function dayRoll(A, now) { const d = Math.floor(now / DAY); if (A.day.d !== d) A.day = { d, rep: 0, ryo: 0, req: 0, esc: 0 }; }
  function addRep(A, vid, n, now) { dayRoll(A, now); n = Math.max(0, Math.min(n, RULES.dayRep - A.day.rep)); A.day.rep += n; A.rep[vid] = (A.rep[vid] || 0) + n; return n; }
  function addRyo(A, n, now) { dayRoll(A, now); n = Math.max(0, Math.min(n, RULES.dayRyo - A.day.ryo)); A.day.ryo += n; return n; }

  // account side-effects the host (server, tests, offline view) calls from the tick hooks
  function onTermStart(A, vid, t) { A.terms = (A.terms || []).filter((x) => t - x < RULES.maxTermsWindow); A.terms.push(t); A.office = { vid, role: "leader", since: t }; }
  function onTermEnd(A, vid, t) { A.lastTermEnd = t; if (A.office && A.office.role === "leader") A.office = null; }
  function onOfficeEnd(A) { A.office = null; }
  function escortReward(A, C, t) { // a caravan that arrived (escorts) or was intercepted (interceptors) pays the players who stayed with it
    const e = (C.st === "arrived" && C.esc[A.key]) || (C.st === "intercepted" && C.int[A.key]); if (!e || e.n < RULES.escortChecks || e.paid) return null;
    dayRoll(A, t); if (A.day.esc >= RULES.escortPerDay) return null; A.day.esc++; e.paid = 1; A.f.esc = 1;
    return { rep: addRep(A, e.vid || C.to, RULES.escortRep, t), ryo: addRyo(A, RULES.escortRyo, t) };
  }
  // facts: { lvl, rankI, rogue, banned, name } come from the server (eco wallet level guard, up139 rogue flag, bans), never from the request
  function leaderOf(S, key) { for (const vid of VIDS) if (S.vil[vid].lead.kind === "player" && S.vil[vid].lead.key === key) return vid; return null; }
  function officeOf(S, key) { for (const vid of VIDS) { for (const r of APPOINTABLE) if (S.vil[vid].gov.off[r].key === key) return { vid, role: r }; } const l = leaderOf(S, key); return l ? { vid: l, role: "leader" } : null; }
  function eligibility(S, A, facts, vid, now) { // System 4 eligibility, returns the list of unmet requirements
    const miss = []; const V = S.vil[vid];
    if (!A.cit || A.cit.vid !== vid) miss.push("citizen"); else if (now - A.cit.since < RULES.candCitDays * DAY) miss.push("citizen_days");
    if (!((facts.lvl || 0) >= RULES.candMinLvl || (facts.rankI || 0) >= RULES.candMinRankI)) miss.push("rank");
    if ((A.rep[vid] || 0) < RULES.candMinRep) miss.push("reputation");
    if ((A.q || 0) < 3) miss.push("quest");
    if (facts.rogue) miss.push("rogue");
    if (facts.banned) miss.push("banned");
    if (A.lastTermEnd && now - A.lastTermEnd < RULES.cooldown) miss.push("cooldown");
    if (A.terms.filter((x) => now - x < RULES.maxTermsWindow).length >= RULES.maxTerms) miss.push("term_limit");
    const lv = leaderOf(S, A.key); if (lv) miss.push("already_leader");
    if (V.el && V.el.cands.some((c) => c.key === A.key)) miss.push("registered");
    for (const o of VIDS) if (o !== vid && S.vil[o].el && S.vil[o].el.cands.some((c) => c.key === A.key)) miss.push("candidate_elsewhere");
    return miss;
  }
  function can(S, key, vid, op) { // System 10 permissions
    const V = S.vil[vid]; if (!V) return false;
    if (V.lead.kind === "player" && V.lead.key === key) return LEADER_OPS.indexOf(op) >= 0 && !(V.lead.acting && ACTING_BLOCKED.indexOf(op) >= 0);
    for (const r of APPOINTABLE) if (V.gov.off[r].key === key && PERMS[r].indexOf(op) >= 0) return true;
    return false;
  }
  function audit(S, t, key, name, vid, op, ok, detail) { S.audit = S.audit || []; S.audit.push({ t, k: key ? String(key).replace(/^c:SL-(\w{4})-\w{4}/, "c:SL-$1-****") : "-", n: txt(name, 24), vid: vid || null, op, ok: !!ok, d: txt(detail, 120) }); if (S.audit.length > 300) S.audit.splice(0, S.audit.length - 300); }

  /* ---------------- actions (every important action goes through here, server-side) ---------------- */
  // ctx: { key, facts, now, hooks } ; A = account record (mutated) ; returns { ok, err?, ... }
  function act(S, A, op, args, ctx) {
    const now = ctx.now, f = ctx.facts || {}, key = A.key, name = txt(f.name || A.name || "Shinobi", 24); A.name = name; A.seen = now;
    args = args || {};
    const lv = leaderOf(S, key); if (lv) S.vil[lv].lead.seen = now;
    const res = act0(S, A, op, args, now, f, key, name, ctx.hooks || {});
    const vid = args.vid || (A.cit && A.cit.vid) || lv || null;
    if (op !== "quest.step" || !res.ok) audit(S, now, key, name, vid, op, res.ok, res.ok ? JSON.stringify(args).slice(0, 100) : res.err);
    return res;
  }
  function E(err) { return { ok: false, err }; }
  function spendCap(S, vid, key, now) { const V = S.vil[vid], d = Math.floor(now / DAY); if (V.spent.day !== d) V.spent = { day: d, by: {} }; const isL = V.lead.key === key; return { left: Math.max(0, Math.floor(V.res.mon * (isL ? RULES.spendCapLeader : RULES.spendCapOfficial)) - (V.spent.by[key] || 0)), V }; }
  function act0(S, A, op, a, now, f, key, name, hooks) {
    if (f.banned) return E("banned");
    const cit = A.cit && A.cit.vid, my = leaderOf(S, key);
    switch (op) {
      /* --- citizenship --- */
      case "citizen.set": {
        if (!isVid(a.vid)) return E("bad village");
        if (A.cit && A.cit.vid === a.vid) return { ok: true, same: true };
        if (A.cit && now - A.cit.since < RULES.citizenChangeCd) return E("citizenship_cooldown");
        if (officeOf(S, key)) return E("holds_office");
        for (const vid of VIDS) if (S.vil[vid].el && S.vil[vid].el.cands.some((c) => c.key === key)) return E("is_candidate");
        A.cit = { vid: a.vid, since: now }; return { ok: true };
      }
      case "avail.set": A.avail = !!a.on; return { ok: true, avail: A.avail };
      /* --- leadership quest: Trial of the Keystone (server-checked steps) --- */
      case "quest.step": {
        if (!cit) return E("citizen");
        if (A.q === 0) { A.q = 1; return { ok: true, q: 1 }; }                      // spoke to the council elder
        if (A.q === 1) { if (!(A.f.esc || A.f.def)) return E("need_escort_or_defense"); A.q = 2; return { ok: true, q: 2 }; }
        if (A.q === 2) { if ((A.don || 0) < RULES.keystoneDonate) return E("need_donation"); A.q = 3; addRep(A, cit, 30, now); news(S, now, cit, name + " completes the " + N.quest + ".", "politics"); return { ok: true, q: 3 }; }
        return { ok: true, q: A.q };
      }
      /* --- elections --- */
      case "cand.register": {
        const vid = a.vid; if (!isVid(vid)) return E("bad village"); const V = S.vil[vid];
        if (!V.el || V.el.ph !== "reg") return E("registration_closed");
        const miss = eligibility(S, A, f, vid, now); if (miss.length) return Object.assign(E("not_eligible"), { miss });
        if (V.el.cands.length >= 8) return E("too_many_candidates");
        V.el.cands.push({ key, name, rep: A.rep[vid] || 0, lvl: f.lvl || 0, at: now }); A.cand[V.el.id] = 1;
        news(S, now, vid, name + " registers as a candidate for " + N.leaderOf(vid) + ".", "politics"); return { ok: true };
      }
      case "cand.withdraw": { const V = S.vil[a.vid]; if (!V || !V.el || V.el.ph !== "reg") return E("registration_closed"); const n = V.el.cands.length; V.el.cands = V.el.cands.filter((c) => c.key !== key); return n === V.el.cands.length ? E("not_candidate") : { ok: true }; }
      case "vote": {
        const vid = a.vid; if (!isVid(vid)) return E("bad village"); const V = S.vil[vid], El = V.el;
        if (!El || El.ph !== "vote") return E("voting_closed");
        if (!A.cit || A.cit.vid !== vid || A.cit.since >= El.t0 - 0) return E("not_citizen_before_election");
        if ((f.lvl || 0) < RULES.voterMinLvl) return E("level");
        if (now - A.first < RULES.voterAgeDays * DAY) return E("account_too_new");
        if (A.votes[El.id]) return E("already_voted");
        const ck = El.cands.find((c) => c.key === a.cand || candId(c.key) === a.cand); if (!ck) return E("bad candidate");
        A.votes[El.id] = 1; El.votes[ck.key] = (El.votes[ck.key] || 0) + 1; El.turnout = (El.turnout || 0) + 1;
        // keep the vote list small: forget elections older than 60 days on this account
        return { ok: true };
      }
      case "impeach.sign": {
        const vid = a.vid; if (!isVid(vid)) return E("bad village"); const V = S.vil[vid];
        if (V.lead.kind !== "player") return E("no_player_leader"); if (V.lead.key === key) return E("self");
        if (!A.cit || A.cit.vid !== vid || now - A.cit.since < RULES.candCitDays * DAY) return E("citizen");
        if ((f.lvl || 0) < RULES.voterMinLvl || now - A.first < RULES.voterAgeDays * DAY) return E("level");
        if (!V.imp || V.imp.st !== "open" || V.imp.lead !== V.lead.key) V.imp = { id: nid(S, "i"), lead: V.lead.key, st: "open", n: 0, at: now };
        if (A.sign[V.imp.id]) return E("already_signed");
        A.sign[V.imp.id] = 1; V.imp.n++;
        if (V.imp.n === 1) news(S, now, vid, "Citizens start a petition to impeach " + V.lead.name + ".", "politics");
        return { ok: true, n: V.imp.n, need: impeachNeed(V) };
      }
      /* --- economy --- */
      case "donate": { // hooks.debit(n) moves real wallet currency (server); returns n actually debited
        if (!cit) return E("citizen"); const n = Math.floor(+a.n || 0);
        if (!(n >= RULES.donateMin && n <= RULES.donateMax)) return E("amount");
        const got = hooks.debit ? hooks.debit(n) : 0; if (!got) return E("insufficient_funds");
        S.vil[cit].res.mon += got; A.don = (A.don || 0) + got; const r = addRep(A, cit, Math.floor(got / 25), now);
        return { ok: true, n: got, rep: r };
      }
      case "escort.join": case "intercept.join": {
        const C = S.cars.find((c) => c.id === a.id); if (!C || C.st !== "enroute") return E("no_caravan");
        if (now > C.arr - 5 * MIN) return E("too_late");
        if (op === "escort.join") { if (cit !== C.from && cit !== C.to) return E("not_your_caravan"); if (C.int[key]) return E("switching_sides"); C.esc[key] = C.esc[key] || { n: 0, last: 0, vid: cit }; }
        else { if (!cit || cit === C.from || cit === C.to || (rel(S, cit, C.from).st !== "war" && rel(S, cit, C.to).st !== "war")) return E("not_at_war"); if (C.esc[key]) return E("switching_sides"); C.int[key] = C.int[key] || { n: 0, last: 0, vid: cit }; }
        return { ok: true };
      }
      case "escort.check": { // the client reports where the player is; it must be near the caravan's position right now
        const C = S.cars.find((c) => c.id === a.id); if (!C || C.st !== "enroute") return E("no_caravan");
        const e = C.esc[key] || C.int[key]; if (!e) return E("not_joined");
        if (now - e.last < RULES.escortGap) return E("too_soon");
        const p = caravanPos(C, now), x = +a.x, z = +a.z; if (!isFinite(x) || !isFinite(z) || Math.hypot(p[0] - x, p[1] - z) > RULES.escortNear) return E("too_far");
        e.n++; e.last = now; return { ok: true, n: e.n };
      }
      case "req.claim": { // NPC side requests / government quests (time-gated, daily-capped)
        if (!cit) return E("citizen"); dayRoll(A, now);
        const id = txt(a.id, 40); const r = A.reqs[id]; if (!r) { A.reqs[id] = { at: now, kind: txt(a.kind, 16) }; pruneReqs(A, now); return { ok: true, started: true }; }
        if (r.done) return E("done"); if (now - r.at < RULES.reqMinMs) return E("too_soon"); if (A.day.req >= RULES.reqPerDay) return E("daily_limit");
        r.done = now; A.day.req++; const rp = addRep(A, cit, 10, now), ry = addRyo(A, 40, now); if (ry && hooks.credit) hooks.credit(ry, "village request");
        if (r.kind === "supply") { const ev = S.ev.find((e) => e.st === "live" && e.kind === "shortage" && e.vid === cit); if (ev) S.vil[cit].res[ev.data.res] += 20; }
        return { ok: true, rep: rp, ryo: ry };
      }
      case "ev.join": case "ev.done": {
        const e = S.ev.find((x) => x.id === a.id); if (!e || e.st !== "live") return E("no_event");
        if (e.vid && e.vid !== cit && !(e.kind === "defense" && cit && rel(S, cit, e.vid).st === "alliance")) return E("not_your_village");
        if (op === "ev.join") { if (e.part[key]) return E("already_joined"); e.part[key] = now; e.n++; const D = EVENTS[e.kind]; let rp = 0, ry = 0; if (!D.done) { rp = addRep(A, cit || "leaf", D.rep, now); ry = addRyo(A, D.ryo, now); if (ry && hooks.credit) hooks.credit(ry, D.name); } return { ok: true, rep: rp, ryo: ry }; }
        if (!EVENTS[e.kind].done) return E("nothing_to_finish"); if (!e.part[key]) return E("not_joined"); if (e.done[key]) return E("already_done");
        if (now - e.part[key] < RULES.evDoneMinMs) return E("too_soon");
        e.done[key] = cit || "leaf"; e.nd++; const D = EVENTS[e.kind]; const rp = addRep(A, cit || "leaf", D.rep, now), ry = addRyo(A, D.ryo, now); if (ry && hooks.credit) hooks.credit(ry, D.name);
        if (e.kind === "defense") A.f.def = 1;
        if (e.kind === "warprep" && cit) S.vil[cit].mil += 6;
        return { ok: true, rep: rp, ryo: ry };
      }
    }
    /* --- government ops: need an office in the village --- */
    const vid = a.vid || my || (officeOf(S, key) || {}).vid; if (!isVid(vid)) return E("no_office");
    const V = S.vil[vid];
    const need = op === "treasury.spend" ? "treasury.spend:" + a.kind : op === "event.call" ? "event.call:" + a.kind : op;
    if (op === "treasury.spend" || op === "event.call") { const L = V.lead.kind === "player" && V.lead.key === key && !V.lead.acting; if (!(L || can(S, key, vid, need))) return E("forbidden"); }
    else if (!can(S, key, vid, need)) return E("forbidden");
    switch (op) {
      case "appoint": {
        if (APPOINTABLE.indexOf(a.role) < 0) return E("bad role");
        const tk = String(a.key || ""), T = hooks.acct ? hooks.acct(tk) : null; if (!T) return E("unknown player");
        const tf = hooks.facts ? hooks.facts(tk) : {};
        if (!T.cit || T.cit.vid !== vid) return E("not_citizen"); if (!T.avail) return E("not_available");
        if (tf.rogue) return E("rogue"); if (tf.banned) return E("banned"); if ((tf.lvl || 0) < RULES.appointMinLvl) return E("level");
        if (officeOf(S, tk)) return E("holds_office");
        const cur = V.gov.off[a.role]; if (cur.since && now - cur.since < RULES.appointCd && cur.kind === "player") return E("cooldown");
        V.gov.off[a.role] = { kind: "player", key: tk, name: txt(T.name || "Shinobi", 24), since: now }; T.office = { vid, role: a.role, since: now };
        news(S, now, vid, V.lead.name + " appoints " + V.gov.off[a.role].name + " as " + ROLE_NAME[a.role] + ".", "politics"); return { ok: true };
      }
      case "dismiss": {
        if (APPOINTABLE.indexOf(a.role) < 0) return E("bad role"); const cur = V.gov.off[a.role]; if (cur.kind !== "player") return E("npc_seat");
        if (now - cur.since < RULES.appointCd) return E("cooldown");
        if (hooks.officeEnd) hooks.officeEnd(cur.key, vid, a.role, now);
        V.gov.off[a.role] = { kind: "npc", name: officialName(vid, a.role), since: now }; return { ok: true };
      }
      case "successor.set": { if (a.key == null) { V.successor = null; return { ok: true }; } const r = APPOINTABLE.find((x) => V.gov.off[x].key === a.key); if (!r) return E("must_be_official"); V.successor = { key: a.key, name: V.gov.off[r].name }; return { ok: true }; }
      case "resign": { removeLeader(S, vid, now, V.lead.name + " retires as " + N.leaderOf(vid) + ".", "resigned", hooks); return { ok: true }; }
      case "announce": { const m = txt(a.text, 160).trim(); if (m.length < 3) return E("text"); news(S, now, vid, V.lead.name + ": \"" + m + "\"", "announce"); return { ok: true }; }
      case "war.declare": {
        const o = a.to; if (!isVid(o) || o === vid) return E("bad village"); const L = rel(S, vid, o);
        if (L.st === "war") return E("already_at_war"); if (L.st === "alliance") return E("break_alliance_first");
        if (L.peaceAt && now - L.peaceAt < RULES.warCdAfterPeace) return E("peace_cooldown");
        if (wars(S, vid).length >= RULES.maxWars) return E("too_many_wars");
        if (V.approval < 40) return E("council_refuses");
        declareWar(S, vid, o, now, V.lead.name); return { ok: true };
      }
      case "alliance.break": { const L = rel(S, vid, a.to); if (!L || L.st !== "alliance") return E("no_alliance"); L.st = "peace"; L.since = now; L.peaceAt = now; V.morale = clamp(V.morale - 4, 0, 100); S.op[a.to][vid] = clamp(S.op[a.to][vid] - 20, -100, 100); news(S, now, null, VILLAGES[vid].short + " ends its alliance with " + VILLAGES[a.to].short + ".", "diplo"); return { ok: true }; }
      case "peace.propose": case "alliance.propose": case "support.request": case "summit.call": case "trade.propose": case "territory.propose": {
        const o = a.to; if (!isVid(o) || o === vid) return E("bad village"); const L = rel(S, vid, o);
        const kind = op === "support.request" ? "support" : op === "summit.call" ? "summit" : op.split(".")[0];
        if (kind === "peace" && L.st !== "war") return E("not_at_war");
        if (kind === "alliance" && L.st !== "peace") return E("not_at_peace");
        if (kind === "support" && L.st !== "alliance") return E("not_allied");
        if ((kind === "trade" || kind === "summit") && L.st === "war") return E("at_war");
        let terms = {};
        if (kind === "trade") { const g = a.give || {}, r = a.get || {}; if (RES.indexOf(g.res) < 0 || RES.indexOf(r.res) < 0) return E("bad resource"); const gn = Math.floor(+g.n || 0), rn = Math.floor(+r.n || 0); if (!(gn > 0 && gn <= TARGET[g.res] * 0.2 && rn > 0 && rn <= TARGET[r.res] * 0.2)) return E("amount"); terms = { give: { res: g.res, n: gn }, get: { res: r.res, n: rn }, every: 8 * STEP, dur: clamp(Math.floor(+a.days || 3), 1, 7) * DAY }; }
        if (kind === "territory") { const z = ZONES.find((x) => x.id === a.zone); if (!z || (z.a !== vid && z.b !== vid) || (z.a !== o && z.b !== o)) return E("bad zone"); if (["shared", vid, o].indexOf(a.owner) < 0) return E("bad owner"); terms = { zone: z.id, owner: a.owner }; }
        if (S.props.some((p) => p.st === "open" && p.from === vid && p.to === o && p.kind === kind)) return E("pending");
        const P = propose(S, { kind, from: vid, to: o, terms, bias: Math.min(15, Math.floor((A.rep[vid] || 0) / 100)) }, now); return { ok: true, id: P.id };
      }
      case "proposal.answer": { const P = S.props.find((p) => p.id === a.id); if (!P || P.to !== vid) return E("no_proposal"); return answerProposal(S, P, !!a.yes, now, "player"); }
      case "support.answer": { const P = S.props.find((p) => p.id === a.id && p.kind === "support"); if (!P || P.to !== vid) return E("no_proposal"); return answerProposal(S, P, !!a.yes, now, "player"); }
      case "trade.cancel": { const T = S.trades.find((t) => t.id === a.id && t.on && (t.a === vid || t.b === vid)); if (!T) return E("no_trade"); T.on = false; S.op[T.a === vid ? T.b : T.a][vid] -= 5; return { ok: true }; }
      case "trade.dispatch": { // a one-off caravan of goods (treasurer / mission director / leader), e.g. to an ally in a shortage
        const o = a.to; if (!isVid(o) || o === vid || rel(S, vid, o).st === "war") return E("bad village"); if (RES.indexOf(a.res) < 0) return E("bad resource");
        const n = Math.floor(+a.n || 0); if (!(n > 0 && n <= TARGET[a.res] * 0.2)) return E("amount");
        const C = dispatch(S, vid, o, { [a.res]: n }, now, null); return C ? { ok: true, id: C.id } : E("not_sent");
      }
      case "border.set": { if (["open", "restricted", "closed"].indexOf(a.state) < 0) return E("bad state"); V.border = a.state; news(S, now, vid, VILLAGES[vid].short + " sets its borders to " + a.state + ".", "diplo"); return { ok: true }; }
      case "posture.set": { if (["open", "guarded", "fortified"].indexOf(a.state) < 0) return E("bad state"); V.posture = a.state; return { ok: true }; }
      case "envoy.send": {
        const o = a.to; if (!isVid(o) || o === vid) return E("bad village"); V.envoy = V.envoy || {};
        if (now - (V.envoy[o] || 0) < RULES.envoyCd) return E("cooldown"); if (V.res.mon < RULES.envoyCost) return E("funds");
        V.res.mon -= RULES.envoyCost; V.envoy[o] = now; S.op[o][vid] = clamp(S.op[o][vid] + 8, -100, 100); return { ok: true, opinion: Math.round(S.op[o][vid]) };
      }
      case "rogue.respond": case "treasury.spend": case "market.order": {
        const cap = spendCap(S, vid, key, now), n = Math.floor(+a.n || 0);
        if (!(n > 0)) return E("amount"); if (n > cap.left) return E("over_daily_cap"); if (n > V.res.mon) return E("funds");
        if (op === "market.order") { if (RES.indexOf(a.res) < 1) return E("bad resource"); const pr = price(S, vid, a.res); const units = Math.floor(n / pr); if (!units) return E("amount"); V.res.mon -= n; V.res[a.res] += units; V.spent.by[key] = (V.spent.by[key] || 0) + n; return { ok: true, units }; }
        const kind = op === "rogue.respond" ? "security" : a.kind; if (SPEND_KINDS.indexOf(kind) < 0) return E("bad kind");
        V.res.mon -= n; V.spent.by[key] = (V.spent.by[key] || 0) + n;
        if (kind === "military") { const ir = Math.min(V.res.iron, Math.floor(n / 6)); V.res.iron -= ir; V.mil += n / 7 + ir / 4; }
        if (kind === "security") { V.threat = clamp(V.threat - n / 25, 0, 100); V.sec = clamp(V.sec + n / 60, 0, 100); }
        if (kind === "medicine") V.res.medicine += Math.floor(n / BASE_PRICE.medicine);
        if (kind === "missions") V.sec = clamp(V.sec + n / 200, 0, 100), V.morale = clamp(V.morale + n / 400, 0, 100);
        if (kind === "build") { const m = Math.min(V.res.materials, Math.floor(n / 4)); V.res.materials -= m; V.pop += Math.floor(m / 10); V.morale = clamp(V.morale + m / 200, 0, 100); }
        if (kind === "festival") { if (n < 300) { V.res.mon += n; V.spent.by[key] -= n; return E("amount"); } startEvent(S, "festival", vid, now, { why: "leader" }); }
        return { ok: true };
      }
      case "event.call": { if (["defense", "rogue", "festival"].indexOf(a.kind) < 0) return E("bad kind"); const e = startEvent(S, a.kind, vid, now, { by: name }); return e ? { ok: true, id: e.id } : E("already_live"); }
    }
    return E("unknown op");
  }
  function pruneReqs(A, now) { for (const k in A.reqs) if (now - A.reqs[k].at > 2 * DAY) delete A.reqs[k]; for (const k in A.votes) if (!A.votes[k]) delete A.votes[k]; }

  /* ---------------- invariants (tests + the server's after-write check) ---------------- */
  function invariants(S) {
    const bad = [], leaders = {}, offices = {};
    for (const vid of VIDS) {
      const V = S.vil[vid]; if (!V.lead || (V.lead.kind !== "npc" && V.lead.kind !== "player")) bad.push(vid + ": no leader");
      if (V.lead.kind === "player") { if (leaders[V.lead.key]) bad.push("duplicate leader " + V.lead.key); leaders[V.lead.key] = vid; }
      for (const r of APPOINTABLE) { const o = V.gov.off[r]; if (o.kind === "player") { if (offices[o.key] || leaders[o.key] === vid) bad.push("duplicate office " + o.key); offices[o.key] = vid + ":" + r; } }
      for (const r of RES) if (!(V.res[r] >= 0)) bad.push(vid + ": negative " + r);
    }
    for (const k in leaders) if (offices[k]) bad.push("leader holds office " + k);
    return bad;
  }

  /* ---------------- public view (no votes per voter, no keys) ---------------- */
  function publicView(S, now) {
    const vil = {};
    for (const vid of VIDS) {
      const V = S.vil[vid], el = V.el;
      vil[vid] = Object.assign(dashboard(S, vid), {
        lead: { kind: V.lead.kind, name: V.lead.name, since: V.lead.since, termEnd: V.lead.termEnd, acting: V.lead.acting, npc: LEADERS[vid].name },
        gov: { off: APPOINTABLE.reduce((o, r) => (o[r] = { kind: V.gov.off[r].kind, name: V.gov.off[r].name }, o), {}), council: V.gov.council.map((c) => c.name) },
        el: el ? { id: el.id, ph: el.ph, t1: el.t1, cands: el.cands.map((c) => ({ name: c.name, rep: c.rep, id: hash(c.key).toString(36), votes: el.ph === "vote" ? undefined : el.votes[c.key] || 0 })), turnout: el.turnout || 0 } : null,
        nextEl: V.nextEl, cer: V.cer && now - V.cer.at < 6 * HOUR ? { at: V.cer.at, who: V.cer.who, from: V.cer.from, fromNpc: V.cer.fromNpc, title: V.cer.title, dur: V.cer.dur } : null,
        imp: V.imp && V.imp.st === "open" ? { n: V.imp.n, need: impeachNeed(V) } : null
      });
    }
    return { ver: VERSION, now, vil, rel: S.rel, op: S.op, props: S.props.filter((p) => p.st === "open"), trades: S.trades.filter((t) => t.on),
      cars: S.cars.filter((c) => c.st === "enroute").map((c) => ({ id: c.id, from: c.from, to: c.to, cargo: c.cargo, dep: c.dep, arr: c.arr, esc: Object.keys(c.esc).length, int: Object.keys(c.int).length })),
      ev: S.ev.filter((e) => e.st === "live").map((e) => ({ id: e.id, kind: e.kind, name: EVENTS[e.kind].name, vid: e.vid, t0: e.t0, t1: e.t1, n: e.n, nd: e.nd, need: e.need, data: e.data })),
      news: S.news.slice(-40), zones: S.zones };
  }
  function candId(key) { return hash(key).toString(36); }

  /* ---------------- System 3: NPC population schedules, dialogue (client) ---------------- */
  const ARCH = ["villager", "merchant", "student", "medic", "guard", "elder", "kid", "worker"];
  const SCHED = { // [hour from, site]
    villager: [[0, "home"], [7, "market"], [10, "plaza"], [13, "market"], [16, "memorial"], [18, "plaza"], [21, "home"]],
    merchant: [[0, "home"], [6, "market"], [20, "plaza"], [22, "home"]],
    student: [[0, "home"], [7, "academy"], [12, "market"], [13, "training"], [17, "plaza"], [20, "home"]],
    medic: [[0, "medical"], [8, "medical"], [12, "market"], [13, "medical"], [19, "home"]],
    guard: [[0, "gate"], [6, "barracks"], [8, "gate"], [14, "training"], [16, "gate"], [22, "barracks"]],
    elder: [[0, "home"], [8, "memorial"], [10, "gov"], [13, "plaza"], [17, "home"]],
    kid: [[0, "home"], [8, "academy"], [14, "training"], [16, "plaza"], [19, "home"]],
    worker: [[0, "home"], [6, "missionhq"], [9, "market"], [12, "plaza"], [13, "barracks"], [18, "home"]]
  };
  function schedSite(arch, hour, mood) {
    if (mood === "flee") return arch === "guard" ? "gate" : "home";
    if (mood === "celebrate" || mood === "gather") return arch === "guard" ? "gov" : "plaza";
    const L = SCHED[arch] || SCHED.villager; let s = L[0][1]; for (const e of L) if (hour >= e[0]) s = e[1]; return s;
  }
  function moodFor(view, vid, now) { // invasion / attack -> flee, victory / festival -> celebrate, leadership change -> gather
    if (!view || !view.vil || !view.vil[vid]) return "normal";
    const live = (view.ev || []).filter((e) => e.vid === vid || (!e.vid && e.kind === "trials"));
    if (live.some((e) => e.kind === "defense" || e.kind === "rogue")) return "flee";
    const cer = view.vil[vid].cer; if (cer && now >= cer.at - 5 * MIN && now <= cer.at + cer.dur + 5 * MIN) return "gather";
    if (live.some((e) => e.kind === "festival" || e.kind === "succession")) return "celebrate";
    if (view.vil[vid].wars && view.vil[vid].wars.length) return "alert";
    return "normal";
  }
  const AMBIENT = {
    normal: ["Fresh {food} at the market today.", "The Academy bell rang early.", "Did you see the caravan from {other}?", "My knees hurt. Rain is coming.", "The {leader} walked past this morning!", "Training grounds are packed again."],
    alert: ["They say {enemy} is marching.", "Double guards at the gate tonight.", "My brother was called to the barracks.", "Keep your gear close."],
    flee: ["Get inside! Now!", "Run to the shelters!", "Where are the guards?!"],
    celebrate: ["Fireworks tonight!", "Long live the {leader}!", "First round's on me!", "What a day for {village}!"],
    gather: ["The ceremony is starting!", "Look, the {leader}'s circlet!", "Who do you think will speak first?"]
  };
  const GREET = { Stranger: "Haven't seen you around.", Known: "Oh, it's you again.", Respected: "Good to see you, friend.", Honored: "It's an honour, really!", "Hero of the Village": "Everyone! It's them!" };
  function ambientLine(view, vid, arch, seed, rep, isLeader) {
    const mood = moodFor(view, vid, view ? view.now : 0), L = AMBIENT[mood === "normal" || !AMBIENT[mood] ? "normal" : mood];
    const r = rng(hash(vid + arch + seed));
    if (isLeader) return "Our " + N.leader + "! Your orders?";
    if (r() < 0.35) return GREET[repTier(rep)];
    const V = view && view.vil && view.vil[vid], w = V && V.wars && V.wars[0];
    return L[Math.floor(r() * L.length)].replace("{food}", "fish").replace("{other}", VILLAGES[VIDS[(VIDS.indexOf(vid) + 1) % 5]].short)
      .replace("{leader}", N.leader).replace("{enemy}", w ? VILLAGES[w].short : "someone").replace("{village}", VILLAGES[vid].short);
  }
  // NPC side requests (System 3) and government quests (System 2 / 8): waypoint tasks, rewarded via req.claim
  const QUESTS = {
    commander: { title: "Perimeter Patrol", sites: ["gate", "training", "barracks"], kind: "patrol" },
    veil: { title: "Shadows at Dusk", sites: ["memorial", "gate"], kind: "hunt" },
    medical: { title: "Medicine Rounds", sites: ["market", "academy", "medical"], kind: "medicine" },
    mission: { title: "Courier Contract", sites: ["missionhq", "market"], kind: "courier" },
    treasurer: { title: "Market Audit", sites: ["market", "missionhq"], kind: "audit" },
    council: { title: N.quest, sites: ["gov"], kind: "keystone" },
    villager: { title: "Lost Satchel", sites: ["plaza", "market"], kind: "errand" },
    merchant: { title: "Supply Run", sites: ["missionhq", "market"], kind: "supply" },
    student: { title: "Sparring Partner", sites: ["training"], kind: "spar" },
    kid: { title: "Hide and Seek", sites: ["memorial", "plaza"], kind: "errand" }
  };
  const ROLE_LINES = {
    council: "The Council weighs every name. Prove yourself and we will listen.",
    commander: "Strength is a number. Keep it high.",
    veil: "We are the mask the village never sees.",
    medical: "Every wound that heals is a soldier that returns.",
    mission: "Contracts, escorts, caravans. The village runs on missions.",
    treasurer: "Every coin in, every coin out. It is all in the ledger."
  };

  // quality tiers Low..Ultra -> caps (System 3 / 10 performance)
  const CAPS = { pop: [6, 10, 16, 24], gov: [3, 6, 7, 7], guards: [0, 2, 2, 4], sites: [4, 6, 9, 9], fireworks: [12, 24, 40, 64], caravans: [1, 2, 3, 4], fullDist: [18, 26, 34, 44], simpleDist: [40, 60, 80, 100], updEvery: [3, 2, 1, 1] };
  function capsFor(t) { t = clamp(t | 0, 0, 3); const o = { tier: t }; for (const k in CAPS) o[k] = CAPS[k][t]; return o; }

  /* ---------------- inauguration storyboard (System 4: 75 s, 8 beats) ---------------- */
  const CEREMONY = [
    { t: 0, id: "announce", cap: "A bell rings across {village}. The {council} has chosen." },
    { t: 8, id: "crowd", cap: "Villagers gather at the {gov}." },
    { t: 18, id: "enter", cap: "{who} walks through the crowd." },
    { t: 28, id: "speech", cap: "{from}: \"{hand}\"" },
    { t: 42, id: "handover", cap: "The {symbol} passes to {who}." },
    { t: 50, id: "title", cap: "{title}" },
    { t: 56, id: "celebrate", cap: "Fireworks over {village}!" },
    { t: 68, id: "office", cap: "{who} takes the seat in the {gov}." }
  ];
  function ceremonyBeat(cer, sec) {
    let b = CEREMONY[0]; for (const x of CEREMONY) if (sec >= x.t) b = x;
    const vid = cer.vid || VIDS.find((v) => cer.title && cer.title.indexOf(VILLAGES[v].short) === 0) || "leaf";
    const cap = b.cap.replace(/\{village\}/g, VILLAGES[vid].short).replace("{council}", N.council).replace(/\{gov\}/g, SITE_NAME.gov).replace(/\{who\}/g, cer.who)
      .replace("{from}", cer.from).replace("{hand}", cer.fromNpc ? LEADERS[vid].lines.hand : "Lead them well.").replace("{symbol}", N.symbol).replace("{title}", cer.title);
    return { id: b.id, cap, t: b.t, end: sec >= 75 };
  }

  return {
    VERSION, MIN, HOUR, DAY, STEP, MAX_CATCHUP, VIDS, VILLAGES, N, LEADERS, ROLES, ROLE_NAME, APPOINTABLE, ROLE_SITE, PERMS, LEADER_OPS, ACTING_BLOCKED,
    RES, RES_NAME, PROD, TARGET, SITES, SITE_NAME, ZONES, RULES, EVENTS, ARCH, SCHED, QUESTS, ROLE_LINES, CAPS, CEREMONY, REP_TIERS,
    clamp, hash, rng, pairKey, sitePos, officialName, newWorld, tick, dashboard, price, shortages, wars, allies, rel, caravanPos, act, can, eligibility,
    newAcct, onTermStart, onTermEnd, onOfficeEnd, escortReward, leaderOf, officeOf, invariants, publicView, candId, schedSite, moodFor, ambientLine, repTier, capsFor, ceremonyBeat, startEvent, openElection, dispatch, propose
  };
})();
/* V140-RULES-END */
if (typeof globalThis !== "undefined") globalThis.__slVillage140Rules = V140;
