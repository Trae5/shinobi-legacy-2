/* b107_drops.js (up107) - Shinobi Legacy: Remastered, the boss gear drop rules, shared by the game and the server.
   The same text runs in two places: the game imports it (boss107.js: what to show, when to report a win) and
   up107/srv/apply_srv.py pastes it (with "export" removed) into srv/worker.js, where the roll is made. The server is
   the one that decides: the game only reports "I beat <boss>" after a real win, the server rolls and grants.
   Rules (per wallet):
     - each boss has its own drops; one drop at most per win; an item you own never drops again (no duplicates)
     - a win counts for a roll only after the boss's rematch cooldown (gap) since the last counted win
     - the first `cap` counted wins (the boss trial cap) use the full chance: `first` on the first win, `again` after;
       the `pity` item is guaranteed by counted win `cap` if it has not dropped yet
     - after the cap only the small `late` chance is left (still never a duplicate)
     - at most DAY rolls a day across every boss, `day` per day for one boss when it has its own limit
   Pure functions only (no storage, no Date.now() unless passed in). */
export const B7D = (() => {
  const MIN = 60000, DAYMS = 86400000, DAY = 8, BACK = 3 * DAYMS;
  const T = {
    sovereign: { name: "Azure Sovereign", cap: 3, gap: 20 * MIN, items: [{ id: "cl_b7_sovereign", first: .4, again: .25, late: .05, pity: 1 }] },
    regent: { name: "The Vermilion Regent", cap: 3, gap: 20 * MIN, items: [{ id: "cl_b7_regentsuit", first: .35, again: .25, late: .05, pity: 1 }, { id: "cl_b7_demoncoat", first: .2, again: .15, late: .03 }] },
    varek: { name: "Varek, Lord of the Hollow Gate", cap: 2, gap: 20 * MIN, items: [{ id: "cl_b7_hollowgate", first: .4, again: .3, late: .05, pity: 1 }, { id: "dw_hollowfang", first: .25, again: .2, late: .04 }] },
    seryth: { name: "Seryth, the Pale Archon", cap: 3, gap: 20 * MIN, items: [{ id: "cl_b7_archon", first: .35, again: .25, late: .05, pity: 1 }] },
    shuraen: { name: "Shuraen, the Ancestral Warlord", cap: 3, gap: 20 * MIN, items: [{ id: "cl_b7_warlord", first: .35, again: .25, late: .05, pity: 1 }, { id: "sw_ashenbrand", first: .25, again: .15, late: .04 }] },
    thornknight: { name: "Crimson Thornknight", elite: 1, cap: 0, gap: 10 * MIN, day: 3, items: [{ id: "cl_b7_thornplate", first: .006, again: .006, late: .006 }] },
  };
  const IDS = [...new Set(Object.values(T).flatMap((b) => b.items.map((x) => x.id)))];
  const dayKey = (t) => Math.floor(t / DAYMS);
  const blank = () => ({ n: {}, last: {}, miss: {}, d: -1, dn: 0, db: {} });
  function norm(R) { R = R && typeof R === "object" ? R : blank(); for (const k of ["n", "last", "miss", "db"]) if (!R[k] || typeof R[k] !== "object") R[k] = {}; if (typeof R.d !== "number") R.d = -1; R.dn = R.dn | 0; return R; }
  // when the win happened: the reported time, never in the future, never more than 3 days back
  const winAt = (at, now) => { at = Math.floor(+at || 0); return at > 0 ? Math.min(now, Math.max(now - BACK, at)) : now; };
  // can this win roll? { ok, why }
  function canRoll(R, boss, at, now) {
    const B = T[boss]; if (!B) return { ok: false, why: "unknown" };
    R = norm(R); const dk = dayKey(now); const dn = R.d === dk ? R.dn : 0, db = R.d === dk ? (R.db[boss] | 0) : 0;
    if (dn >= DAY) return { ok: false, why: "day" };
    if (B.day && db >= B.day) return { ok: false, why: "day" };
    const last = R.last[boss] || 0; if (last && at - last < B.gap) return { ok: false, why: "cooldown", wait: B.gap - (at - last) };
    return { ok: true };
  }
  // roll one counted win. own(id) -> true when the wallet already has it. rnd() in [0, 1).
  // Returns { drop: id | null, n, cap, why } and updates R (the caller writes it with the grant in one write).
  function roll(R, boss, at, now, own, rnd) {
    R = norm(R); const B = T[boss], c = canRoll(R, boss, at, now); if (!c.ok) return { drop: null, why: c.why, wait: c.wait || 0, n: B ? R.n[boss] | 0 : 0, cap: B ? B.cap : 0 };
    const dk = dayKey(now); if (R.d !== dk) { R.d = dk; R.dn = 0; R.db = {}; }
    R.dn++; R.db[boss] = (R.db[boss] | 0) + 1; R.last[boss] = at;
    const n = (R.n[boss] | 0) + 1; R.n[boss] = n; const inCap = n <= B.cap;
    const left = B.items.filter((x) => !own(x.id)); let drop = null;
    // the pity item, on the last counted win of the cap
    const pity = left.find((x) => x.pity && inCap && n >= B.cap); if (pity) drop = pity.id;
    for (const x of left) { if (drop) break; const p = !inCap ? x.late : n === 1 ? x.first : x.again; if (rnd() < p) drop = x.id; }
    for (const x of left) if (x.id !== drop) R.miss[x.id] = (R.miss[x.id] | 0) + 1;
    if (drop) delete R.miss[drop];
    return { drop, n, cap: B.cap, why: drop ? "drop" : "miss" };
  }
  const bossOf = (id) => Object.keys(T).find((b) => T[b].items.some((x) => x.id === id)) || null;
  return { T, IDS, DAY, BACK, blank, norm, winAt, canRoll, roll, bossOf, dayKey };
})();
