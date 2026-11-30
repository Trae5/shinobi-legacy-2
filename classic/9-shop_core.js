/* shop_core.js (up70) - Shinobi Legacy: Remastered, Item Shop & Shinobi Token rules shared by the game and the server.
   The same text runs in two places:
     - the game imports it (shop2.js, tokens.js) to draw the shop, countdowns, rewards and previews;
     - build_catalog.py pastes it (with "export" removed) and catalog.json into srv/worker.js between the
       ECO_CORE markers, so the server computes exactly the same rotation, prices and reward amounts.
   The server is the one that counts: balances, prices, claims and purchases are only ever decided there.
   Pure functions only (no DOM, no storage, no Date.now() unless passed in). */
export const ECO = (() => {
  const DAY = 86400000;
  const RAR = ["common", "uncommon", "rare", "epic", "legendary", "mythic"];
  const RAR_NAME = { common: "Common", uncommon: "Uncommon", rare: "Rare", epic: "Epic", legendary: "Legendary", mythic: "Mythic" };
  const BANDS = { common: [1000, 2500], uncommon: [2500, 6000], rare: [6500, 13000], epic: [16000, 30000], legendary: [35000, 50000], mythic: [52000, 60000] };   // economy v2: ~6.25x the first bands (same days of play); legendary/mythic capped so one item never costs as much as a 65,000 Mythic pack
  const PRICE_MAX = 500000;   // owner custom prices (items + limited jutsu)
  const CATS = [["featured", "Featured"], ["cosmetics", "Cosmetics"], ["weapons", "Weapon Skins"], ["appearance", "Appearance"], ["utility", "Utility"], ["limited", "Limited"], ["collection", "My Collection"]];
  const TYPE_NAME = { aura: "Aura", chakra: "Chakra Colour", trail: "Walking Effect", cloak: "Cloak", mask: "Mask", headband: "Headband", acc: "Accessory", title: "Title", emote: "Emote", transform: "Transformation", wskin: "Weapon Skin", wtrail: "Weapon Trail", weffect: "Weapon Effect", display: "Back Display", hair: "Hairstyle", haircolor: "Hair Colour", eyes: "Eyes", marking: "Face Markings", outfit: "Outfit Colour", clanspin: "Clan Spin", elementspin: "Element Spin", namechange: "Name Change", slot: "Extra Slot", ljutsu: "Limited Jutsu" };
  // equip slots: one item per slot, except acc (1 + extra slots, max 3)
  const SLOT_OF = { aura: "aura", chakra: "chakra", trail: "trail", cloak: "cloak", mask: "mask", headband: "headband", acc: "acc", title: "title", wskin: "wskin", wtrail: "wtrail", weffect: "weffect", display: "display", hair: "hair", haircolor: "haircolor", eyes: "eyes", marking: "marking", outfit: "outfit" };
  const USABLE = { emote: 1, transform: 1 };

  // ------------------------------------------------------------ time
  const dayIdx = (t) => Math.floor(t / DAY);
  const pad = (n) => (n < 10 ? "0" : "") + n;
  const dayKeyOf = (d) => { const x = new Date(d * DAY); return x.getUTCFullYear() + "-" + pad(x.getUTCMonth() + 1) + "-" + pad(x.getUTCDate()); };
  const dayOfKey = (k) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(k || "")); if (!m) return -1; const t = Date.UTC(+m[1], +m[2] - 1, +m[3]); return Number.isFinite(t) && dayKeyOf(t / DAY) === k ? t / DAY : -1; };
  const weekIdx = (t) => Math.floor((dayIdx(t) - 4) / 7);            // weeks start Monday 00:00 UTC (day 4 was a Monday)
  const weekStartDay = (w) => 4 + 7 * w;
  const nextDayAt = (t) => (dayIdx(t) + 1) * DAY;
  const nextWeekAt = (t) => weekStartDay(weekIdx(t) + 1) * DAY;
  const hms = (ms) => { ms = Math.max(0, ms); const s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (d ? d + "d " : "") + pad(h) + ":" + pad(m) + ":" + pad(x); };

  // ------------------------------------------------------------ deterministic random
  function hash(s) { let h = 2166136261 >>> 0; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
  function rng(seed) { let a = hash(seed) || 1; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function pickN(pool, n, r, avoid) {
    const a = pool.filter((x) => !(avoid && avoid.has(x.id))); const b = a.length >= n ? a : pool.slice();
    const out = [], used = new Set();
    for (let k = 0; k < 400 && out.length < n && used.size < b.length; k++) {
      const tot = b.reduce((s, x) => s + (used.has(x.id) ? 0 : (x.w || 1)), 0); if (tot <= 0) break;
      let v = r() * tot; for (const x of b) { if (used.has(x.id)) continue; v -= (x.w || 1); if (v <= 0) { used.add(x.id); out.push(x.id); break; } }
    }
    return out;
  }

  // ------------------------------------------------------------ catalog
  function index(cat, ov) {
    const m = new Map();
    for (const it of (cat && cat.items) || []) m.set(it.id, it);
    const lj = (ov && ov.lj) || {};
    for (const id of Object.keys(lj)) { const d = lj[id]; if (d && /^lj_[a-z0-9_]{2,40}$/.test(id)) m.set(id, ljItem(id, d)); }
    return m;
  }
  function ljItem(id, d) {
    const b = d.base || {};
    return { id, name: String(d.name || id), cat: "limited", type: "ljutsu", rarity: RAR.includes(d.rarity) ? d.rarity : "mythic", price: clampPrice(d.price, 30000), desc: String(d.desc || ""), rot: "limited", look: { c1: b.color || "#e0283c", icon: b.icon || "✨", shape: b.shape, element: b.element }, lj: 1, enabled: !!d.enabled, from: d.from || "", to: d.to || "", limit1: d.limit1 !== false, minLevel: Math.max(0, Math.min(9999, (d.minLevel | 0))), base: b };
  }
  const clampPrice = (p, d) => { p = Math.round(+p); return Number.isFinite(p) && p >= 1 && p <= PRICE_MAX ? p : d; };
  const inBand = (rarity, p) => { const b = BANDS[rarity]; return !!b && p >= b[0] && p <= b[1]; };
  function priceOf(it, ov) { if (!it) return null; const o = ov && ov.prices && ov.prices[it.id]; return clampPrice(o, clampPrice(it.price, 1)); }
  // seasonal window "MM-DD".."MM-DD", wraps over new year
  function inSeason(it, t) {
    const s = it.season; if (!Array.isArray(s) || s.length !== 2) return false;
    const d = new Date(t), md = pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate());
    return s[0] <= s[1] ? (md >= s[0] && md <= s[1]) : (md >= s[0] || md <= s[1]);
  }
  // owner date window "YYYY-MM-DD" inclusive (either side may be blank)
  function inWindow(from, to, t) { const k = dayKeyOf(dayIdx(t)); if (from && k < from) return false; if (to && k > to) return false; return true; }

  const DAILY_N = 8, FEAT_RARE = 3, FEAT_LEG = 1;
  function autoDaily(cat, ov, d) {
    const ex = new Set((ov && ov.ex) || []);
    const pool = ((cat && cat.items) || []).filter((x) => x.rot === "daily" && !ex.has(x.id) && x.rarity !== "legendary" && x.rarity !== "mythic").map((x) => ({ id: x.id, w: x.cat === "utility" ? 1.4 : x.rarity === "common" ? 1.3 : x.rarity === "epic" ? 0.7 : 1 }));
    return pool;
  }
  // The daily pool is shuffled once per block of days and dealt out 8 at a time, so an item does not come back
  // until most of the pool has been shown (old items do return in later blocks). This week's Featured items are skipped.
  function dailyAuto(cat, ov, d) {
    const feat = new Set(featuredAuto(cat, ov, Math.floor((d - 4) / 7))), C = index(cat, null);
    const pool = autoDaily(cat, ov, d).map((x) => x.id).sort();
    if (!pool.length) return [];
    const K = Math.max(1, Math.floor(pool.length / DAILY_N)), blk = Math.floor(d / K), i = ((d % K) + K) % K, r = rng("sl-dblk|" + blk), perm = pool.slice();
    for (let k = perm.length - 1; k > 0; k--) { const j = Math.floor(r() * (k + 1)); const t = perm[k]; perm[k] = perm[j]; perm[j] = t; }
    const out = []; let u = 0;
    const take = (id) => { if (out.length >= DAILY_N || out.includes(id) || feat.has(id)) return; const isU = (C.get(id) || {}).cat === "utility"; if (isU && u >= 2) return; if (isU) u++; out.push(id); };
    for (const id of perm.slice(i * DAILY_N, i * DAILY_N + DAILY_N)) take(id);
    for (let k = 0; k < perm.length && out.length < DAILY_N; k++) take(perm[(K * DAILY_N + i * 3 + k) % perm.length]);
    return out;
  }
  function featuredAuto(cat, ov, w) {
    const ex = new Set((ov && ov.ex) || []), items = ((cat && cat.items) || []).filter((x) => (x.rot === "daily" || x.rot === "featured") && x.cat !== "utility" && !ex.has(x.id));
    const rare = items.filter((x) => x.rarity === "rare").map((x) => ({ id: x.id, w: x.rot === "featured" ? 2 : 1 }));
    const leg = items.filter((x) => x.rarity === "legendary").map((x) => ({ id: x.id, w: 1 }));   // Featured = 3 rare + 1 legendary
    const pr = new Set([...pickN(rare, FEAT_RARE, rng("sl-feat|" + (w - 1)), null), ...pickN(leg, FEAT_LEG, rng("sl-featL|" + (w - 1)), null)]);
    return [...pickN(rare, FEAT_RARE, rng("sl-feat|" + w), pr), ...pickN(leg, FEAT_LEG, rng("sl-featL|" + w), pr)];
  }
  // the whole shop at time t: what every player sees
  function rotation(cat, ov, t) {
    const d = dayIdx(t), w = weekIdx(t), key = dayKeyOf(d), C = index(cat, ov), ok = (id) => C.has(id);
    const cust = ov && ov.days && ov.days[key];
    let daily = cust && Array.isArray(cust.daily) && cust.daily.length ? cust.daily.filter(ok).slice(0, 12) : dailyAuto(cat, ov, d);
    let featured = cust && Array.isArray(cust.featured) && cust.featured.length ? cust.featured.filter(ok).slice(0, 6) : featuredAuto(cat, ov, w);
    const ex = new Set((ov && ov.ex) || []);
    const seasonal = ((cat && cat.items) || []).filter((x) => x.rot === "seasonal" && !ex.has(x.id) && inSeason(x, t)).map((x) => x.id);
    const limited = [];
    for (const l of (ov && ov.lim) || []) if (l && ok(l.id) && inWindow(l.from, l.to, t)) limited.push({ id: l.id, to: l.to || "" });
    for (const [id, it] of C) if (it.lj && it.enabled && inWindow(it.from, it.to, t) && !limited.some((x) => x.id === id)) limited.push({ id, to: it.to || "" });
    const always = ((cat && cat.items) || []).filter((x) => x.rot === "always" && !ex.has(x.id)).map((x) => x.id);
    const all = new Set([...daily, ...featured, ...seasonal, ...limited.map((x) => x.id), ...always]);
    const prices = {}; for (const id of all) prices[id] = priceOf(C.get(id), ov);
    return { day: d, dayKey: key, week: w, daily, featured, seasonal, limited, always, ids: [...all], prices, custom: !!(cust && ((cust.daily && cust.daily.length) || (cust.featured && cust.featured.length))), dailyEnds: nextDayAt(t), weekEnds: nextWeekAt(t), rev: (ov && ov.rev) || 0 };
  }

  // ------------------------------------------------------------ earning
  // up70 economy v2 (Ricky: a full week of play ~ 100,000 ST): every source is about 6.25x the first table
  const LEVELS = [[10, 625], [25, 1250], [50, 2200], [100, 3750], [150, 4700], [250, 6250], [500, 9400], [750, 12500], [1000, 18750]];
  const MB = { D: [60, 125], C: [125, 220], B: [220, 375], A: [375, 625], S: [625, 1100] };
  const RANKS = ["D", "C", "B", "A", "S"];
  // village Mission Desk missions (game.js MISSIONS): [id, rank, xp, repeatable]. Amount scales inside the rank band with the mission's size (xp).
  const MISSIONS = /*MISSIONS*/[["errand","D",120,0],["herbs","D",180,0],["sweep","C",480,0],["jonin","C",1400,0],["sealedbeast","S",7500,0],["ren_race","D",130,0],["mika_supplies","D",130,0],["gen_lesson","D",150,0],["drills","D",150,0],["first_jutsu","D",180,0],["herbs2","D",230,0],["thin_ranks","C",780,0],["drills2","C",540,0],["jutsu_drill","C",660,0],["pill_run","C",600,0],["shuriken_run","C",600,0],["forest_purge","B",2100,0],["kurogane2","B",3200,0],["jutsu_master","B",1950,0],["elder_mori","B",1200,0],["rogue_war","A",6300,0],["severed_blade","A",8800,0],["sage_training","A",4900,0],["kage_trial","S",20000,0],["kage_trial2","S",24000,0],["daily_patrol","D",300,1],["daily_herbs","D",200,1],["daily_drills","D",180,1]]/*END*/;
  const MT = (() => { const m = {}, mm = {}; for (const [, r, xp] of MISSIONS) { mm[r] = mm[r] || [Infinity, 0]; mm[r][0] = Math.min(mm[r][0], xp); mm[r][1] = Math.max(mm[r][1], xp); }
    for (const [id, r, xp, rep] of MISSIONS) { const [lo, hi] = MB[r], [a, b] = mm[r]; const f = b > a ? (Math.log(xp) - Math.log(a)) / (Math.log(b) - Math.log(a)) : 0.5; m[id] = { r, rep: !!rep, st: Math.round((lo + (hi - lo) * f) / 5) * 5 }; } return m; })();
  const mid = (r) => Math.round((MB[r][0] + MB[r][1]) / 2 / 5) * 5;
  // repeatable missions per rank per UTC day: full pay, then half pay, then nothing (stops easy-mission farming)
  const REP_FULL = { D: 6, C: 6, B: 5, A: 4, S: 3 };
  const CAP = { missionsDay: 5600, earnDay: 10000, gapMs: 40000, xpEvent: 5e6 };   // earnDay: missions + bosses + tournament wins per UTC day
  function missionPay(rank, nToday) { const f = REP_FULL[rank] || 4; return nToday < f ? 1 : nToday < 2 * f ? 0.5 : 0; }

  const DAILY = [
    { id: "d_mis3", name: "Complete 3 missions", stat: "mis", need: 3, st: 375 },
    { id: "d_mis6", name: "Complete 6 missions", stat: "mis", need: 6, st: 700 },
    { id: "d_kill15", name: "Defeat 15 enemies", stat: "kill", need: 15, st: 375 },
    { id: "d_kill40", name: "Defeat 40 enemies", stat: "kill", need: 40, st: 625 },
    { id: "d_train", name: "Land 60 hits on training dummies", stat: "train", need: 60, st: 300 },
    { id: "d_boss", name: "Defeat a boss", stat: "boss", need: 1, st: 800 },
    { id: "d_clean", name: "Complete 2 missions without being knocked down", stat: "clean", need: 2, st: 500 },
    { id: "d_ranks", name: "Complete missions of 2 different ranks", stat: "ranks", need: 2, st: 450 },
    { id: "d_event", name: "Take part in an event or tournament", stat: "event", need: 1, st: 750 },
    { id: "d_visit", name: "Visit 2 named places in the world", stat: "spot", need: 2, st: 300 },
  ];
  const WEEKLY = [
    { id: "w_mis25", name: "Complete 25 missions", stat: "mis", need: 25, st: 3750 },
    { id: "w_boss3", name: "Defeat 3 bosses", stat: "boss", need: 3, st: 3375 },
    { id: "w_xp", name: "Earn 60,000 XP", stat: "xp", need: 60000, st: 2250 },
    { id: "w_daily10", name: "Complete 10 daily challenges", stat: "dailies", need: 10, st: 4500 },
    { id: "w_tour", name: "Win 3 tournament matches", stat: "twin", need: 3, st: 3375 },
    { id: "w_high", name: "Complete 8 missions of B-rank or higher", stat: "high", need: 8, st: 5625 },
  ];
  const dailyFor = (d) => pickN(DAILY.map((x) => ({ id: x.id })), 4, rng("sl-dch|" + d), null).map((id) => DAILY.find((x) => x.id === id));
  const weeklyFor = (w) => pickN(WEEKLY.map((x) => ({ id: x.id })), 4, rng("sl-wch|" + w), null).map((id) => WEEKLY.find((x) => x.id === id));
  // achievements: stat comes from server-counted progress (plus the one-time snapshot of the save taken when the account was made)
  const ACH = [
    { id: "a_mis1", name: "First Mission", desc: "Complete your first mission", stat: "mis", need: 1, st: 625 },
    { id: "a_mis100", name: "100 Missions", desc: "Complete 100 missions", stat: "mis", need: 100, st: 3750 },
    { id: "a_mis500", name: "500 Missions", desc: "Complete 500 missions", stat: "mis", need: 500, st: 9375 },
    { id: "a_boss1", name: "First Boss", desc: "Defeat your first boss", stat: "boss", need: 1, st: 950 },
    { id: "a_boss25", name: "25 Bosses", desc: "Defeat 25 bosses", stat: "boss", need: 25, st: 5000 },
    { id: "a_tour1", name: "First Tournament Win", desc: "Win a tournament match", stat: "twin", need: 1, st: 2500 },
    { id: "a_lv100", name: "Level 100", desc: "Reach level 100", stat: "lvl", need: 100, st: 3125 },
    { id: "a_lv500", name: "Level 500", desc: "Reach level 500", stat: "lvl", need: 500, st: 7500 },
    { id: "a_lv1000", name: "Level 1000", desc: "Reach level 1000", stat: "lvl", need: 1000, st: 12500 },
    { id: "a_elem", name: "Master of the Elements", desc: "Clear 10 element challenges", stat: "elch", need: 10, st: 5625 },
    { id: "a_hero", name: "Village Hero", desc: "Complete 50 missions and 10 bounties", stat: "hero", need: 1, st: 6250 },
    { id: "a_elite", name: "Elite Shinobi", desc: "Reach Jonin rank and defeat 10 bosses", stat: "elite", need: 1, st: 7500 },
    { id: "a_legend", name: "Legendary Shinobi", desc: "Reach Kage-level rank and rebirth once", stat: "legend", need: 1, st: 12500 },
  ];
  const achDone = (a, P) => { const s = P || {};
    if (a.stat === "hero") return (s.mis || 0) >= 50 && (s.bounty || 0) >= 10 ? 1 : 0;
    if (a.stat === "elite") return (s.rankI || 0) >= 3 && (s.boss || 0) >= 10 ? 1 : 0;
    if (a.stat === "legend") return (s.rankI || 0) >= 6 && (s.reb || 0) >= 1 ? 1 : 0;
    return s[a.stat] || 0; };
  const achProg = (a, P) => { const s = P || {};
    if (a.stat === "hero") return [Math.min(50, s.mis || 0) + Math.min(10, s.bounty || 0), 60];
    if (a.stat === "elite") return [Math.min(3, s.rankI || 0) + Math.min(10, s.boss || 0), 13];
    if (a.stat === "legend") return [Math.min(6, s.rankI || 0) + Math.min(1, s.reb || 0), 7];
    return [Math.min(a.need, s[a.stat] || 0), a.need]; };


  // ---------------------------------------------------------------- up72: The Mythic Collection Drop (bundle packs)
  // One drop, two packs, ONE shared window (release + expiry) set by the owner. Packs are bundles only: their items are
  // never sold one by one. The item ids here are the source of truth for what a pack grants (server and client).
  const PSLOT = { jt: "jutsu", sw: "sword", aura: "aura", title: "title", elim: "elim", awaken: "awaken" };
  const pslotOf = (id) => PSLOT[String(id).split("_")[0]] || "other";
  const PACKS = {
    ruined_god: { id: "ruined_god", drop: "mythic1", name: "Blood of the Ruined God", price: 65000, rarity: "mythic", theme: "crimson",
      quote: "Power was never meant to be inherited. It was meant to be feared.",
      items: [["jt_crimson_cataclysm", "Crimson Cataclysm"], ["jt_heavenfall", "Ruination: Heavenfall"], ["sw_kurogane", "Kurogane, Blade of the Fallen"], ["aura_crimson_ruin", "Crimson Ruin Aura"], ["title_ruined_god", "Ruined God"], ["elim_ruin", "Ruin Elimination Effect"], ["awaken_ruin", "Ruin Awakening"]] },
    voidwalker: { id: "voidwalker", drop: "mythic1", name: "The Voidwalker Collection", price: 80000, rarity: "mythic", theme: "void",
      quote: "You saw the beginning of my movement. You will never see the end.",
      items: [["jt_voidstep", "Voidstep: Phantom Crossing"], ["jt_thousandfold", "Void Judgment: Thousandfold Rupture"], ["sw_shinkai", "Shinkai, The Hollow Edge"], ["aura_voidwalker", "Voidwalker Aura"], ["title_voidwalker", "Voidwalker"], ["elim_void", "Void Elimination Effect"], ["awaken_void", "Void Awakening"]] },
  };
  const DROPS = { mythic1: { id: "mythic1", name: "The Mythic Collection", packs: ["ruined_god", "voidwalker"] } };
  const PACK_OF = {}; for (const P of Object.values(PACKS)) for (const [id] of P.items) PACK_OF[id] = P.id;
  const PACK_SLOTS = ["sword", "aura", "title", "elim", "awaken"];
  // where a drop stands: none (no window set) / upcoming / active / archived; wins = [{from, to, kind}] sorted by from
  function dropState(cfg, now) {
    const wins = ((cfg && cfg.wins) || []).filter((w) => w && w.to > w.from).slice().sort((a, b) => a.from - b.from);
    const cur = wins.find((w) => now >= w.from && now < w.to) || null, next = wins.find((w) => w.from > now) || null, past = wins.filter((w) => w.to <= now);
    const status = cur ? "active" : past.length ? "archived" : next ? "upcoming" : "none";
    return { status, active: !!cur, from: cur ? cur.from : next ? next.from : past.length ? past[past.length - 1].from : 0, to: cur ? cur.to : next ? next.to : past.length ? past[past.length - 1].to : 0,
      next: next && cur !== next ? { from: next.from, to: next.to, kind: next.kind } : null, rerun: !!(cur && cur.kind === "rerun"), wins };
  }
  return { PACKS, DROPS, PACK_OF, PACK_SLOTS, pslotOf, dropState, DAY, RAR, RAR_NAME, BANDS, PRICE_MAX, CATS, TYPE_NAME, SLOT_OF, USABLE, dayIdx, dayKeyOf, dayOfKey, weekIdx, weekStartDay, nextDayAt, nextWeekAt, hms, hash, rng, pickN, index, ljItem, clampPrice, inBand, priceOf, inSeason, inWindow, dailyAuto, featuredAuto, rotation, DAILY_N, LEVELS, MB, RANKS, MISSIONS, MT, mid, REP_FULL, CAP, missionPay, DAILY, WEEKLY, dailyFor, weeklyFor, ACH, achDone, achProg };
})();
