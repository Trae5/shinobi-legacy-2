/* clan187.js (c1) — SL2 clans PHASE 1: data layer + unlock rules (m242 = m241 + c1). DORMANT IN V1.
   Same gate and kill switch as qj182 / ctl185 / ctl186: on only when localStorage.slQJ === "1", window.__slOwnerPass === 1
   or window.__SL2live === true. slQJ "0" / "off" = killed (beats the owner pass): window.__SLc1 is never defined and every
   c1 hook in game.js / mastery154.js short-circuits to the m241 path. While merely off, __SLc1 exists but every hook
   returns "not handled", so the m241 code runs unchanged.
   Ricky's decisions (sl2/clans/SPEC_from_Ricky.md, Dec 14): canon clan + ability names get original DISPLAY names (ids and
   save keys unchanged), Clan Mastery is the one clan progression (Shinobi Mastery Bloodlines = prestige / cosmetics only),
   current players keep every tech / awakening (grandfathered), full awakenings Legendary+ and lighter Common / Rare,
   about 2 extra rolls a week + one-time quest rewards (Clan Spin stays in the Item Shop).
   Cost: no DOM, no listeners, no timers, no rAF, no storage. Work happens once at game init (or on the first clan grant
   after a late owner login) plus a few lookups inside Bh / Nh / ia, which already run only on mastery events and stat
   refreshes, never per frame. Profile writes (only while on): cp[clan].gf (grandfather flag, once), and c1r (extra-roll
   counter) only when grantRoll is called (nothing calls it yet: phase 3). */
(function () {
  "use strict";
  var W = window;
  function ls(k) { try { return W.localStorage.getItem(k); } catch (e) { return null; } }
  var flag = ls("slQJ");
  if (flag === "0" || flag === "off") { W.SLc1 = { on: function () { return false; }, killed: true }; return; }
  function on() { return flag === "1" || W.__slOwnerPass === 1 || W.__SL2live === true; }

  /* ---------------- data */
  // 5 named Clan Mastery levels on the existing per-clan XP curve Ns (game levels 1..10). No reset: the level is read from cp.xp.
  // ch = quest chapters needed (phase 4 writes cp[clan].ch). While QUESTS_LIVE is false the chapter gate is stubbed open.
  var LEVELS = [
    { L: 1, name: "Initiate", lvl: 1, ch: 0, grant: "t1" },
    { L: 2, name: "Adept", lvl: 3, ch: 1, grant: "t2" },
    { L: 3, name: "Veteran", lvl: 5, ch: 2, grant: "t3" },
    { L: 4, name: "Master", lvl: 8, ch: 3, grant: "sp" },
    { L: 5, name: "Paragon", lvl: 10, ch: 4, grant: "ult" }   // the ultimate still needs the awakening (Vr), as in m241
  ];
  // rarity power flattening (replaces Fr only for clan mastery stats (Nh), the clan panel (ia) and cl_ tech power)
  var FLAT = { Common: 1, Uncommon: 1.025, Rare: 1.05, Legendary: 1.1, Mythical: 1.15, Secret: 1.2, Celestial: 1.25 };
  var AWAKE = { Common: { tier: "light", sec: 20, boosted: 1 }, Uncommon: { tier: "light", sec: 20, boosted: 1 }, Rare: { tier: "standard", sec: 25, boosted: 2 },
    Legendary: { tier: "full", sec: 30, boosted: 9 }, Mythical: { tier: "full", sec: 30, boosted: 9 }, Secret: { tier: "existing" }, Celestial: { tier: "existing" } };
  var ROLLS = { cap: 2 };
  var SLOT_MUL = { 1: 1, 2: 1.15, 3: 1.3, s: 1.45, u: 2.1 };
  // 14 canon clans: original display names (id / save key unchanged)
  var CLAN = { uchiha: "Kagaribi", hyuga: "Shiroma", uzumaki: "Kusari", nara: "Kageno", akimichi: "Daikaku", inuzuka: "Garou", aburame: "Mushizu",
    sarutobi: "Enkou", hozuki: "Mizuchi", yuki: "Shimoyuki", senju: "Kiyama", kaguya: "Honebi", fuma: "Kazaguruma", otsutsuki: "Tenkyu" };
  // clan card text that names canon arts (display only)
  var TEXT = {
    uchiha: { abilities: "Crimson Eye, Fire Release, Illusions, Copy Technique. Progression: three-mark Crimson Eye, Pinwheel Eye, Eternal Pinwheel Eye. Ultimate: Flame Guardian." },
    hyuga: { abilities: "White Sight, Soft Palm, Trigram Arts.", passive: "White Sight Precision" },
    uzumaki: { abilities: "Seal Chains, Chakra Chains, Barrier Seals.", passive: "Kusari Reserves" },
    nara: { abilities: "Shade Hold, Shade Stitch, Shade Control.", passive: "Shade Strategist" },
    senju: { abilities: "Timber Release potential, chakra enhancement, healing.", passive: "Kiyama Vitality" },
    kaguya: { abilities: "Bone Shaping, Bone Bullets, Bone Dance." },
    akimichi: { abilities: "Giant Body, Rolling Boulder, Giant Arm." },
    inuzuka: { abilities: "Beast Sense, Twin Fang Rush, Keen Nose." },
    sarutobi: { abilities: "Fire Release, Ember Ash Cloud, Monkey Partner.", passive: "Will of Embers" },
    hozuki: { abilities: "Liquid Body, Water Bullet, Water Clone.", passive: "Liquid Body" },
    yuki: { abilities: "Ice Release, Crystal Mirrors, Frozen Prison." },
    otsutsuki: { abilities: "White Sight, chakra absorption, sky-rift techniques. Progression: Ringed Eye and special eye unlocks. Ultimate: Heavenly Dimension." }
  };
  // canon ability names -> original display names, per clan and slot (1 / 2 / 3 / u = ultimate, aw = awakening)
  var ABIL = {
    uchiha: { 1: "Fireball Barrage", 2: "Crow Illusion", 3: "Phantom Step", u: "Flame Guardian", aw: "Will of the Kagaribi" },
    hyuga: { 1: "Air Palm", 2: "Rapid Palms", u: "Mountain Breaker Palm", aw: "All-Seeing White Sight" },
    uzumaki: { 1: "Seal Chains", aw: "Kusari Life Force" },
    nara: { 1: "Shade Stitch", 2: "Shade Bind", u: "Total Shade Hold", aw: "Shade Strategist" },
    senju: { 1: "Timber Spikes", 2: "Healing Grove", u: "Deep Forest Rising", aw: "Kiyama Lineage" },
    kaguya: { 2: "Bone Dance", u: "Fern of Bones", aw: "Marrow Awakening" },
    akimichi: { 1: "Rolling Boulder", 2: "Giant Arm", u: "Titan Slam", aw: "Giant Heart" },
    inuzuka: { 1: "Twin Fang Rush", 2: "Beast Sense", u: "Fang Storm" },
    aburame: { 2: "Drain Bugs", u: "Hive Sphere" },
    sarutobi: { 1: "Ember Ash Cloud", 2: "Flame Bullet", u: "King Staff Smash", aw: "Ember Heart" },
    hozuki: { 1: "Water Bullet", 2: "Liquid Body", u: "Giant Wave", aw: "Mizuchi Tide" },
    yuki: { aw: "Crystal Mirrors" },
    otsutsuki: { 1: "Seeking Orb", 3: "Sky Rift" },
    raiko: { u: "Thunder Judgment" },
    amateru: { u: "Sun Wrath" }
  };
  // the 53 missing kit entries: 24 L3 techs (cl_<clan>_3) + 29 L4 specials (cl_<clan>_s), existing shapes only
  var T3 = { kaze: "Crosswind Cutter:beam", mori: "Bark Skin:ward", tetsu: "Quake Step:dash", hoshino: "Constellation Mark:bind", nara: "Shade Field:vortex",
    akimichi: "Iron Belly:ward", inuzuka: "Pack Howl:nova", aburame: "Hive Scout:clone", raiko: "Static Field:nova", kuro: "Night Step:dash",
    shirogane: "Hailstorm:rain", hyuga: "Rotation Guard:ward", arashi: "Squall Dash:dash", sarutobi: "Monkey Staff:dash", hozuki: "Tide Arm:beam",
    yuki: "Mirror Step:dash", tsukino: "Tide of Night:vortex", senju: "Wood Clone:clone", uzumaki: "Seal Mark:bind", ryujin: "Scale Guard:ward",
    amateru: "Sun Ray:beam", kaguya: "Bone Plating:ward", ketsuryu: "Blood Mark:bind", fuma: "Blade Rain:rain" };
  var SP = { kaze: "Eye of the Storm Stance:ward", mori: "Verdant Pulse:heal", tetsu: "Iron Mountain Guard:ward", hoshino: "Star Sense:nova",
    nara: "Strategist's Snare:bind", akimichi: "Calorie Burn:nova", inuzuka: "Hound Partner:clone", aburame: "Swarm Cloak:ward", raiko: "Storm Body:dash",
    kuro: "Night Walker Veil:clone", shirogane: "Silver Winter:nova", hyuga: "White Sight Pulse:nova", arashi: "Tempest Born:vortex",
    sarutobi: "Will of Embers:nova", hozuki: "Torrent Arm:beam", yuki: "Crystal Mirror Dome:ward", tsukino: "Full Moon:nova", senju: "Lineage Vitality:heal",
    uzumaki: "Life Force:heal", ryujin: "Dragon Heart:nova", amateru: "Radiant Sun:heal", kaguya: "Bone Pulse:nova", ketsuryu: "Blood Moon:vortex",
    fuma: "Weapon Master Stance:ward", uchiha: "Crimson Eye Stage Three:bind", otsutsuki: "Divine Chakra:ward", petal: "Divine Blossom:heal",
    karma: "Karma Seal:bind", venture: "Infinite Rift:vortex" };
  // Shinobi Mastery Bloodlines tab while on: prestige / cosmetics only (techs and the awakening come from Clan Mastery)
  var BL_NAME = { 1: "Awakened Blood", 50: "Clan Crest I", 125: "Inherited Vigor", 250: "Clan Crest II", 400: "Hidden Clan Crest", 600: "Bloodline Aura", 800: "Ancestral Body", 1000: "Bloodline Paragon" };
  var BL_KIND = { tech: "Prestige: clan crest cosmetic (techniques come from Clan Mastery)", transform: "Cosmetic: bloodline aura (the awakening comes from Clan Mastery)" };

  var R = null, applied = false, orig = null;
  var api = W.SLc1 = W.__SLc1 = {
    on: on, killed: false, ver: "c1",
    refresh: function () { flag = ls("slQJ"); },
    data: { LEVELS: LEVELS, FLAT: FLAT, AWAKE: AWAKE, ROLLS: ROLLS, CLAN: CLAN, ABIL: ABIL, T3: T3, SP: SP, TEXT: TEXT },
    cfg: { questsLive: false },
    stats: { boot: 0, apply: 0, grant: 0, made: 0 },
    get R() { return R; }, get applied() { return applied; }, get orig() { return orig; }
  };

  function split(d) { var i = d.lastIndexOf(":"); return [d.slice(0, i), d.slice(i + 1)]; }
  function rar(k) { return (R.me[k] && R.me[k].rarity) || "Common"; }
  function flat(t) { return FLAT[t] || 1; }

  // called once from game.js right after the clan kit table (Do) is built
  api.boot = function (refs) { R = refs; api.stats.boot++; if (on()) api.apply(); };

  // display renames, flattened cl_ power, the 53 new kit entries. Idempotent. Runtime only: nothing here is saved.
  // jutsu_names.js (__slJN.game, called by game.js after this boot) rewrites kit names / descriptions by id, so the
  // display pass (paint) runs once here and once more right after __slJN.game (wrapped only while on, outermost, so it
  // also runs after the up134 eye hook). New kit entries are not in that table and are made once.
  var P0 = {};   // id -> [m241 power, flattened power] for the desc figure
  function paint() {
    var me = R.me, Ae = R.Ae, Do = R.Do;
    Object.keys(Do).forEach(function (k) {
      var c = me[k]; if (!c) return;
      var oldName = orig.clan[k] || c.name, newName = CLAN[k] || oldName, ab = ABIL[k] || {}, d = Do[k];
      ["1", "2", "3", "u"].forEach(function (sl) {
        var id = "cl_" + k + "_" + sl, a = Ae[id]; if (!a || a.c1) return;
        if (!(id in orig.abil)) orig.abil[id] = a.name;
        if (ab[sl]) { var cur = String(a.name), at = cur.lastIndexOf(" \u2014 "), tail = at >= 0 ? cur.slice(at + 3) : cur;
          if (tail !== ab[sl]) { if (a.desc) a.desc = a.desc.split(tail).join(ab[sl]); a.name = at >= 0 ? cur.slice(0, at + 3) + ab[sl] : ab[sl]; } }
        var pw = P0[id]; if (pw && a.desc) a.desc = a.desc.replace("(" + pw[0] + " power)", "(" + pw[1] + " power)");
        if (newName !== oldName && a.desc) a.desc = a.desc.split(oldName + " ").join(newName + " ");
        if (sl === "u" && ab.aw && a.desc && orig.aw[k]) a.desc = a.desc.replace("the " + orig.aw[k] + " awakening", "the " + ab.aw + " awakening");
      });
      if (ab.aw) d.awakening = ab.aw;
      if (newName !== oldName) { orig.clan[k] = oldName; c.name = newName; }
      var tx = TEXT[k]; if (tx) { if (tx.abilities) c.abilities = tx.abilities; if (tx.passive && c.passive && c.passive.name !== tx.passive) c.passive = Object.assign({}, c.passive, { name: tx.passive }); }
    });
  }
  function wrapJN() {
    var JN = W.__slJN; if (!JN || JN.__c1 || typeof JN.game !== "function") return;
    var g0 = JN.game;
    JN.game = function () { var r = g0.apply(this, arguments); try { if (applied && on()) paint(); } catch (e) {} return r; };
    JN.__c1 = true;
  }
  api.apply = function () {
    if (applied || !R || !on()) return applied;
    applied = true; api.stats.apply++;
    var me = R.me, Ae = R.Ae, Do = R.Do; orig = { clan: {}, abil: {}, aw: {} };
    Object.keys(Do).forEach(function (k) {
      var c = me[k]; if (!c) return; var f = flat(rar(k));
      orig.aw[k] = Do[k].awakening;
      ["1", "2", "3", "u"].forEach(function (sl) {
        var id = "cl_" + k + "_" + sl, a = Ae[id], p = a && R.TP[a.shape]; if (!p) return;
        var np = Math.round(p[0] * f * SLOT_MUL[sl]); P0[id] = [a.power, np]; a.power = np;
      });
    });
    paint(); wrapJN();
    Object.keys(Do).forEach(function (k) {
      var c = me[k]; if (!c) return;
      var f = flat(rar(k)), newName = c.name, row = R._P && R._P[k] || [], el = row[5] || null, ic = row[6];
      var mk = function (sl, def, tail, cd) {
        var id = "cl_" + k + "_" + sl; if (!def || Ae[id]) return;
        var nm = split(def), x = { clan: k, c1: sl }; if (sl === "s") x.special = !0;
        R.zs(id, nm[0], nm[1], c.color, { mul: f * SLOT_MUL[sl], element: el, icon: ic, clan: k, lead: newName + " technique:", tail: tail, cdMul: cd || 1, extra: x });
        api.stats.made++;
      };
      mk("3", T3[k], "Clan Mastery L3.");
      mk("s", SP[k], "Clan Mastery L4 special.", 1.4);
    });
    return applied;
  };
  api.paint = function () { if (applied && on()) paint(); };

  api.levelOf = function (lvl) { var r = 0; for (var i = 0; i < LEVELS.length; i++) if (lvl >= LEVELS[i].lvl) r = i + 1; return r; };
  api.level = function (n, k) {
    if (!R) return null; k = k || n.clan; var cp = R.Ho(n, k), lvl = R.aa(n, k), L = api.levelOf(lvl), nx = LEVELS[L] || null;
    return { L: L, name: L ? LEVELS[L - 1].name : "", lvl: lvl, xp: cp.xp, next: nx ? { L: nx.L, name: nx.name, xp: R.Ns[nx.lvl - 1], ch: nx.ch } : null, ch: cp.ch | 0, gf: cp.gf | 0, awake: AWAKE[rar(k)] };
  };
  api.chOk = function (cp, need) { return !api.cfg.questsLive || (cp.ch | 0) >= need; };
  api.setChapter = function (n, k, c) { if (!on() || !R) return false; var cp = R.Ho(n, k); if ((cp.ch | 0) < c) cp.ch = c; return true; }; // phase 4 calls this
  api.techFor = function (k, g, t) { if (g === "t1") return t.techs[0]; if (g === "t2") return t.techs[1]; if (g === "t3") return t.techs[2] || (R.Ae["cl_" + k + "_3"] ? "cl_" + k + "_3" : null); if (g === "sp") return R.Ae["cl_" + k + "_s"] ? "cl_" + k + "_s" : null; return null; };

  // Bh hook: returns true when it handled the tech grants (the ultimate line after it still runs). Never removes anything.
  api.grant = function (n, k, lvl, t) {
    if (!on() || !R || !t) return false;
    api.apply(); api.stats.grant++;
    var cp = R.Ho(n, k), un = n.unlocked || [];
    if (cp.gf === undefined) cp.gf = (cp.awake || lvl >= R.Xp[0] || un.some(function (id) { return typeof id === "string" && id.indexOf("cl_" + k + "_") === 0; })) ? 1 : 0;
    for (var i = 0; i < LEVELS.length; i++) {
      var V = LEVELS[i]; if (V.grant === "ult") continue;
      if (lvl >= V.lvl && api.chOk(cp, V.ch)) { var id = api.techFor(k, V.grant, t); id && R.Dh(n, id); }
    }
    if (cp.gf) t.techs.forEach(function (s, o) { lvl >= R.Xp[o] && R.Dh(n, s); }); // grandfathered: the m241 thresholds still grant too
    return true;
  };

  // Nh / ia hook: flattened rarity multiplier while on (0 = not handled -> Fr)
  api.mul = function (tier) { return on() && R ? flat(tier) : 0; };

  // extra rolls stub (phase 3 wires the sources; Clan Spin stays in the Item Shop). ~2 a week from play + one-time quest rewards.
  function wk(d) { d = new Date(d); var t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); var dn = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - dn); var y = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return t.getUTCFullYear() + "-W" + String(Math.ceil(((t - y) / 864e5 + 1) / 7)).padStart(2, "0"); }
  api.week = wk;
  api.rolls = function (n, now) { var r = n && n.c1r, w = wk(now || Date.now()); return { week: w, earned: r && r.wk === w ? r.n | 0 : 0, cap: ROLLS.cap, bank: r ? r.bank | 0 : 0 }; };
  api.grantRoll = function (n, src, now) {
    if (!on() || !n) return false;
    var w = wk(now || Date.now()), r = n.c1r = n.c1r || { wk: w, n: 0, bank: 0, once: [] };
    if (r.wk !== w) { r.wk = w; r.n = 0; }
    if (src && /^quest:/.test(src)) { if (r.once.indexOf(src) >= 0) return false; r.once.push(src); r.bank++; return true; } // one-time quest reward, not capped
    if (r.n >= ROLLS.cap) return false; r.n++; r.bank++; return true;
  };

  // mastery154 Bloodlines tab (track "bl:<clan>") relabel while on: prestige / cosmetics only
  api.blName = function (t, L) { return on() && /^bl:/.test(String(t)) ? BL_NAME[L] || null : null; };
  api.blKind = function (t, k) { return on() && /^bl:/.test(String(t)) ? BL_KIND[k] || null : null; };
})();
