/* race274_data.js - SL2 m274: race picker + Heritage, data and pure rules. Classic script AND node module (UMD):
   browser sets window.SL2Race274Data, node gets module.exports. No DOM, no timers, no listeners, no state.
   Internal keys (never shown on screen): shinobi, visored, hollow, quincy (the same ids the Bleach-world race list in
   bw_sr3.js already uses). Every on-screen word lives in this file (NAMES / TEXT) so one banned-term check covers it.
   Save block: profile.sl2r274 = { v:1, race:"", at:0, chg:0, src:"" }  (new key; no existing save key is touched).
   Numbers marked CHOICE are first picks for Ricky to confirm (see NOTES.md). */
(function (root, f) { var d = f(); if (typeof module === "object" && module.exports) module.exports = d; else root.SL2Race274Data = d; })(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  var VERSION = "m274-1", SAVE_KEY = "sl2r274";

  // display text only (original names, for Ricky's approval)
  var RACES = [
    { id: "shinobi", letter: "s", name: "Shinobi", color: "#f0b93a", glyph: "S",
      tagline: "Chakra-born warriors of the five lands.",
      desc: "The path you already know: your clan, your nature and your jutsu, nothing added and nothing taken away.",
      kit: null },
    { id: "visored", letter: "v", name: "Veilborn", color: "#e0283c", glyph: "V",
      tagline: "Two souls, one body, and a mask between them.",
      desc: "A second, hungry spirit lives behind your face. Pull the Veil Mask down to borrow its strength, and learn to hold it longer with every rite.",
      kit: "visored" },
    { id: "hollow", letter: "h", name: "Paleborn", color: "#cfd6e6", glyph: "P",
      tagline: "A soul that learned to hunt, climbing from shade to sovereign.",
      desc: "You feed on battle. Hunger fills as you fight and pays for bone armour, a piercing lance and, at the end of the climb, your Sovereign Release.",
      kit: "hollow" },
    { id: "quincy", letter: "q", name: "Silverbow", color: "#9ad0ff", glyph: "B",
      tagline: "Archers who weave starlight into arrows.",
      desc: "Gather Lumen from the air around you and loose it as arrows of light. Rites shape a bigger bow, a falling volley and finally the Radiant Crown.",
      kit: "quincy" }
  ];
  var BY = {}; RACES.forEach(function (r) { BY[r.id] = r; });
  var LETTER = {}; RACES.forEach(function (r) { LETTER[r.letter] = r.id; });

  /* ------------------------------------------------------------------ Heritage (CHOICE numbers)
     Heritage = the race's Lineage Trait (always on) + Bloodline Echo ranks 0..3, inherited from your clan:
       rank from the clan's rarity (Rare 1, Legendary 2, Mythical or higher 2), +1 when the clan resonates with the race,
       capped at 3. Each rank adds the race's echo bonus once. Totals stay small: at most +6 % on one number. */
  var HERITAGE = {
    trait: {
      shinobi: { name: "Steady Lineage", desc: "+5% max chakra, +5% chakra recovery.", fx: { maxChakra: 1.05, chakraRegen: 1.05 } },
      visored: { name: "Split Soul", desc: "+4% close-range damage, -3% max chakra.", fx: { meleeMul: 1.04, maxChakra: 0.97 } },
      hollow: { name: "Hungry Frame", desc: "+6% max health, -3% technique damage.", fx: { maxHp: 1.06, jutsuMul: 0.97 } },
      quincy: { name: "Keen Sight", desc: "+3% critical chance, -3% max health.", fx: { critAdd: 0.03, maxHp: 0.97 } }
    },
    echo: {   // per Bloodline Echo rank
      shinobi: { key: "jutsuMul", per: 0.02, desc: "+2% technique damage per rank" },
      visored: { key: "meleeMul", per: 0.02, desc: "+2% close-range damage per rank" },
      hollow: { key: "maxHp", per: 0.02, desc: "+2% max health per rank" },
      quincy: { key: "jutsuMul", per: 0.02, desc: "+2% arrow and technique damage per rank" }
    },
    rarityRank: { Common: 0, Uncommon: 0, Rare: 1, Epic: 1, Legendary: 2, Mythical: 2, Secret: 2, Celestial: 2 },
    // clans (internal ids) whose blood answers a race: +1 Echo rank
    resonance: {
      shinobi: ["uzumaki", "senju", "sarutobi", "nara"],
      visored: ["kuro", "kurosaki", "ketsuryu", "kaguya"],
      hollow: ["kaguya", "karma", "otsutsuki", "kuro"],
      quincy: ["hyuga", "shirogane", "tsukino", "ishida"]
    },
    rankNames: ["None", "Faint", "Clear", "Strong"],
    cap: 3
  };

  var TEXT = {
    title: "Choose Your Path",
    titleVet: "A New Path Opens",
    sub: "Your path decides the powers you grow and the rites you walk. It is part of your shinobi for good.",
    subVet: "SL2 brings three new paths. Pick one for this character. Shinobi keeps everything exactly as it is.",
    subOwner: "Owner tools: change this character's path. Kit progress for each path is kept.",
    confirm: "Walk this path",
    confirmOwner: "Set path (owner)",
    later: "Decide later",
    close: "Close",
    heritage: "Heritage",
    trait: "Lineage Trait",
    echo: "Bloodline Echo",
    echoNone: "Your clan's blood is quiet on this path.",
    rankOf: "rank",
    resonant: "Your clan's blood answers this path (+1 rank).",
    chosen: "Path chosen",
    changed: "Path changed (owner)",
    locked: "Only the owner can change a path once it is chosen.",
    journalTitle: "Choose Your Path",
    journalDesc: "SL2 opens three new paths beside the Shinobi way. Choose the one this character walks.",
    journalStep: "Choose a path",
    journalSrc: "Open the path picker",
    keysHint: "Arrow keys to move, Enter to choose",
    picked: "You walk the path of the"
  };

  /* ------------------------------------------------------------------ pure rules */
  function isRace(id) { return typeof id === "string" && Object.prototype.hasOwnProperty.call(BY, id); }
  function fresh() { return { v: 1, race: "", at: 0, chg: 0, src: "" }; }
  // read or create the save block; never touches any other key; bad values are repaired, unknown fields kept
  function migrate(p) {
    if (!p || typeof p !== "object") return fresh();
    var s = p[SAVE_KEY];
    if (!s || typeof s !== "object" || Array.isArray(s)) { s = fresh(); p[SAVE_KEY] = s; }
    if (s.v !== 1) s.v = 1;
    if (!isRace(s.race)) s.race = s.race === "" || s.race == null ? "" : "";
    if (!(+s.at >= 0)) s.at = 0;
    s.chg = Math.max(0, +s.chg | 0);
    if (typeof s.src !== "string") s.src = "";
    return s;
  }
  function raceOf(p) { var s = p && p[SAVE_KEY]; return s && isRace(s.race) ? s.race : ""; }
  // pick rules: a first pick is free; a change needs the owner flag
  function canPick(s, race, owner) {
    if (!isRace(race)) return "bad";
    if (s.race && s.race !== race && !owner) return "locked";
    return "";
  }
  function pick(s, race, nowMs, src, owner) {
    var why = canPick(s, race, owner); if (why) return why;
    if (s.race && s.race !== race) s.chg = (s.chg | 0) + 1;
    s.race = race; s.at = Math.max(0, Math.round(+nowMs || 0)); s.src = String(src || "pick").slice(0, 12);
    return "";
  }
  function clanIds(p) {
    var out = [];
    if (p && typeof p.clan === "string" && p.clan) out.push(p.clan);
    try { var b = p && p.bleach; if (b && typeof b === "object" && typeof b.clan === "string" && b.clan && out.indexOf(b.clan) < 0) out.push(b.clan); } catch (e) {}
    return out;
  }
  // clans: map id -> { rarity } (the game's CLANS table, or a test stub)
  function heritage(p, race, clans) {
    race = isRace(race) ? race : raceOf(p) || "shinobi";
    var ids = clanIds(p), rank = 0, reso = false, i;
    for (i = 0; i < ids.length; i++) { var c = clans && clans[ids[i]], r = c && HERITAGE.rarityRank[c.rarity]; if (r > rank) rank = r | 0; }
    var R = HERITAGE.resonance[race] || [];
    for (i = 0; i < ids.length; i++) if (R.indexOf(ids[i]) >= 0) reso = true;
    if (reso) rank += 1;
    rank = Math.max(0, Math.min(HERITAGE.cap, rank));
    var tr = HERITAGE.trait[race], ec = HERITAGE.echo[race], fx = {};
    for (var k in tr.fx) fx[k] = tr.fx[k];
    if (rank > 0) {
      var cur = fx[ec.key] != null ? fx[ec.key] : 1;
      fx[ec.key] = Math.round(cur * (1 + ec.per * rank) * 10000) / 10000;
    }
    return { race: race, rank: rank, resonant: reso, rankName: HERITAGE.rankNames[rank], trait: tr, echo: ec, fx: fx };
  }
  // apply to the game's stat record (Oo in game.js): multipliers on the named fields, critAdd adds to crit
  function applyStats(r, h) {
    if (!r || !h || !h.fx) return r;
    var fx = h.fx;
    for (var k in fx) {
      if (k === "critAdd") { if (typeof r.crit === "number") r.crit = r.crit + fx[k]; continue; }
      if (typeof r[k] !== "number" || !isFinite(r[k])) continue;
      var v = r[k] * fx[k];
      r[k] = k === "maxHp" || k === "maxChakra" || k === "maxStamina" ? Math.round(v) : v;
    }
    return r;
  }
  function describe(h) {
    var lines = [h.trait.name + ": " + h.trait.desc];
    lines.push(TEXT.echo + " " + TEXT.rankOf + " " + h.rank + " (" + h.rankName + ")" + (h.rank ? ": " + h.echo.desc : ""));
    if (h.resonant) lines.push(TEXT.resonant);
    return lines;
  }

  return { VERSION: VERSION, SAVE_KEY: SAVE_KEY, RACES: RACES, BY: BY, LETTER: LETTER, HERITAGE: HERITAGE, TEXT: TEXT,
    isRace: isRace, fresh: fresh, migrate: migrate, raceOf: raceOf, canPick: canPick, pick: pick, clanIds: clanIds,
    heritage: heritage, applyStats: applyStats, describe: describe };
});
