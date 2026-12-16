/* clan188.js (c2) — SL2 clans PHASE 2 + 3: the Clan page (spec section 6) + the balance pass (P2). m243 = m242 + c2. DORMANT IN V1.
   Same gate and kill switch as qj182 / ctl185 / ctl186 / clan187: on only when localStorage.slQJ === "1", window.__slOwnerPass === 1
   or window.__SL2live === true. slQJ "0" / "off" = killed (beats the owner pass): window.__SLc2 is never defined, both c2 hooks in
   game.js short-circuit and the M menu gets no Clan entry. While merely off, __SLc2 exists but cap() hands the XP back unchanged,
   refs() only stores references, open() refuses and the M menu wrapper passes straight through: m242 behaviour exactly.

   Clan page = the planned "Clan" page of the sl2/hud_menu M menu (DESIGN.md table row "Clan"). That shell is not built yet, so the
   page is its own SL2 window (.sl2ui, blue / white / black, the qj182 look) opened from a "Clan" entry in the M menu System area
   (wraps ctl186's __SL186menu, no game.js change) or window.SLc2.open(). When the M menu shell lands it mounts SLc2.build(el).
   Tabs: Overview · Abilities · Trials · Awakening · Lore. Keyboard: the ctl185 focus ring (arrows / WASD move, Enter / Space press,
   Q / E switch tabs), Esc goes back (closes the ability detail, then the page, then back to the M menu when it came from there).
   Every focusable has a title, so ctl186 shows it as a tooltip on keyboard focus.
   Cost: closed = nothing (no DOM, no style tag, no listener, no timer, no rAF). DOM is built on open and removed on close; the only
   listeners are one click on the window root and keydown / keyup capture while open. Nothing runs per frame.
   Reads only: open / render never write the profile (awakening requirements are read through a shallow copy so the V1 catch-up in
   Yp does not run). The page never awakens, rolls or grants: those are phases 5 / 6.
   Balance (P2, only while on): a daily cap on clan mastery XP from play (casts / kills / bosses; one-time clan trial rewards are
   exempt), written to profile cp[clan].c2d = {d: UTC day, x: XP counted}. PvP multipliers for clan techniques are data only here
   (PVP, api.pvp(id)); the arena server applies them in phase 7. No localStorage keys, no save reset, epoch "base". */
(function () {
  "use strict";
  var W = window, D = document;
  function ls(k) { try { return W.localStorage.getItem(k); } catch (e) { return null; } }
  var flag = ls("slQJ");
  if (flag === "0" || flag === "off") { W.SLc2 = { on: function () { return false; }, killed: true }; return; }
  function on() { return flag === "1" || W.__slOwnerPass === 1 || W.__SL2live === true; }

  /* ---------------- data */
  // P2 balance: about 600 play XP a day reaches Paragon (3,200) in about 5 days of steady play, sooner with the one-time trials
  var CAP = { daily: 600 };
  // PvP multipliers for clan techniques (data only until the phase 7 arena stub): stronger slots trimmed most, rarity spread kept tiny
  var PVP = { slot: { 1: 0.95, 2: 0.92, 3: 0.9, s: 0.85, u: 0.7 }, rarity: { Common: 1, Uncommon: 1, Rare: 1, Legendary: 1.02, Mythical: 1.04, Secret: 1.04, Celestial: 1.04 },
    ccMaxSec: 1.5, note: "Clan techniques in PvP: ultimates 70%, L4 specials 85%; rarity adds at most 4%; holds and binds last at most 1.5 s." };
  var RAR = { Common: "#9fb0cc", Uncommon: "#7fd0a8", Rare: "#6fa8ff", Legendary: "#ffd27a", Mythical: "#c79bff", Secret: "#ff9a9a", Celestial: "#fff1a6" };
  var TIER = { light: "Light awakening: a 20 s surge that boosts your basic clan technique.", standard: "Standard awakening: a 25 s surge that boosts two clan techniques.",
    full: "Full awakening: a 30 s transformation that boosts your whole clan kit.", existing: "This bloodline keeps its own awakening path." };
  // clan chronicle chapters (phase 4 writes cp[clan].ch; until then the chapter gate is stubbed open)
  var CHAPTERS = [
    { n: 1, name: "The First Mark", desc: "Prove the blood is yours: a trial in your home village opens the chronicle." },
    { n: 2, name: "Ash and Oath", desc: "Recover a lost scroll of your line and swear on it before the clan elders." },
    { n: 3, name: "The Elder's Shadow", desc: "Face the clan's old guardian in a duel it does not let you win easily." },
    { n: 4, name: "Heir of the Line", desc: "Carry the clan crest into a battle that decides who leads the next generation." }
  ];
  // original lore, classic shinobi feel, no canon names (keys are the save ids; display names come from the game / clan187)
  var LORE = {
    kaze: "They were shepherds of the high passes before they were shinobi. A child of the line learns to read the wind before it learns to read words, and an elder can tell a stranger's mood by how the air moves around them.",
    mori: "The line began with a healer who slept a whole winter inside a hollow cedar and woke speaking to roots. Every clan home still keeps one old tree that no one may cut.",
    tetsu: "Miners who dug too deep and found that the stone listened. They are slow to anger and slower to move, and nothing short of a landslide moves them once they plant their feet.",
    hoshino: "Star-watchers who mapped chakra the way sailors map the sky. Their old observatory still stands on a cliff, its walls covered in charts no outsider can read.",
    nara: "A patient clan of strategists who would rather end a fight before it starts. Their elders say a shadow is only light that has been told where to stop.",
    akimichi: "A warm, loud clan whose kitchens never close. They turn what they eat into raw size and strength, and they have never once abandoned a comrade on the field.",
    inuzuka: "Hunters who are raised beside a hound from the day they are born. Clan and partner share one name, one meal and one fate.",
    aburame: "Quiet keepers of a living swarm that nests in their own chakra. They speak little, keep every promise and remember every slight.",
    raiko: "Born during storms, according to clan law, whatever the weather was that day. They close any distance in one crackling step and hate standing still.",
    kuro: "A clan that officially does not exist. Their doubles walk the streets while the real shinobi watch from the rooftops.",
    shirogane: "Silver-haired fighters from the frozen north who never raise their voice. Their ice is clear as glass and harder than steel.",
    hyuga: "A strict, proud house whose pale eyes see the paths chakra takes through a body. They fight by closing those paths one by one, palm after palm.",
    arashi: "Storm-callers who learned to ride the line where wind and lightning meet. Their festivals are held on the worst night of every year.",
    sarutobi: "A line of fire users who led their village through three wars. Each heir is given a staff and a promise: protect the young, even at the cost of your own flame.",
    hozuki: "Mist-born fighters whose bodies remember being water. They are hard to wound and harder to hold, and they carry a gourd everywhere.",
    yuki: "A rare clan born with winter in their chakra. They were hunted for it, so they learned to hide inside mirrors of their own ice.",
    tsukino: "Moon-blessed illusionists whose strength rises and falls with the night. Their oldest scrolls are written in ink that only shows under a full moon.",
    senju: "An ancient, versatile line with a vitality that refuses to quit. Where they settle, forests grow back within a generation.",
    uzumaki: "Sealing masters whose life force runs so deep it seems bottomless. The clan crest is a spiral of chain that is said to bind anything, even fate.",
    ryujin: "Descendants of a pact sworn with a river dragon in a drowned temple. Their scales show only when they are angry, and they are rarely angry twice.",
    amateru: "Sun priests who carry a flame that burns enemies and mends allies. Every dawn the clan lights a fire that has not gone out in four hundred years.",
    kaguya: "A fierce warrior line that shapes its own bones into armour and blades. They counted their history in battles, until one heir chose to count it in friends.",
    ketsuryu: "A feared bloodline that bends its own blood into weapons. They mend almost any wound and never forget the taste of a rival's chakra.",
    fuma: "Weapon masters and trap makers who build shrines to their best blades. A Fuma camp is the most dangerous place to take a careless step.",
    uchiha: "A proud clan of fire users whose crimson eyes read a move a heartbeat before it happens. Their power grows with what they lose, and the clan has paid that price many times.",
    otsutsuki: "Pale wanderers who say they came down from beyond the sky, carrying the first chakra with them. They speak of the world as a garden they once planted.",
    petal: "A mythical clan of blossom and stillness. Where they fight, a storm of petals hides the field, and when it settles the battle is already over.",
    karma: "A line marked at birth by a sigil that slowly rewrites the body. Each generation decides whether the mark is a gift or a sentence.",
    venture: "Rift-walkers who step between places as easily as others step through doors. The clan has no home village; every road is theirs."
  };
  var TABS = [["ov", "Overview"], ["ab", "Abilities"], ["qu", "Trials"], ["aw", "Awakening"], ["lo", "Lore"]];

  var X = null;   // game refs from the c2 hook in game.js (Ya, Yp, Kp, jp, kx, m2)
  var api = W.SLc2 = W.__SLc2 = {
    on: on, killed: false, ver: "c2",
    refresh: function () { flag = ls("slQJ"); },
    data: { CAP: CAP, PVP: PVP, CHAPTERS: CHAPTERS, LORE: LORE, TABS: TABS, TIER: TIER },
    cfg: { capOn: true, now: null },
    stats: { refs: 0, cap: 0, capped: 0, open: 0, close: 0, render: 0, menu: 0 },
    get X() { return X; }
  };
  function C1() { var c = W.__SLc1; return c && !c.killed ? c : null; }
  function R() { var c = C1(); return c && c.R; }
  function now() { return typeof api.cfg.now === "function" ? api.cfg.now() : Date.now(); }
  function day(t) { var d = new Date(t); return d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0") + "-" + String(d.getUTCDate()).padStart(2, "0"); }
  api.day = day;

  // game.js hook (after the c1 boot): stores refs only
  api.refs = function (x) { X = x; api.stats.refs++; return true; };

  // game.js Kp hook: e = mastery XP about to be added; quest = Kp was called with an explicit clan (the one-time trial reward)
  api.cap = function (n, e, t, quest) {
    if (!on() || !api.cfg.capOn || quest || !(e > 0) || !n) return e;
    var r = R(); if (!r || !r.Ho) return e;
    api.stats.cap++;
    var cp = r.Ho(n, t), d = day(now()), c = cp.c2d;
    if (!c || c.d !== d) c = cp.c2d = { d: d, x: 0 };
    var g = Math.max(0, Math.min(e, CAP.daily - (c.x | 0)));
    c.x = (c.x | 0) + g; if (g < e) api.stats.capped++;
    return g;
  };
  api.capLeft = function (n, t) { var r = R(); if (!r || !n) return CAP.daily; var cp = r.Ho(n, t || n.clan), c = cp.c2d; return c && c.d === day(now()) ? Math.max(0, CAP.daily - (c.x | 0)) : CAP.daily; };
  api.pvp = function (id) {
    var m = /^cl_(.+)_(1|2|3|s|u)$/.exec(String(id || "")); if (!m) return 1;
    var r = R(), c = r && r.me && r.me[m[1]], t = (c && c.rarity) || "Common";
    return +(PVP.slot[m[2]] * (PVP.rarity[t] || 1)).toFixed(4);
  };

  /* ---------------- model (pure reads) */
  function prof() { var s = W.SL; return s && (s.profile || (s.game && s.game.player && s.game.player.profile)) || null; }
  function lvXp(r, lvl) { return r.Ns[Math.max(0, lvl - 1)] || 0; }
  api.model = function (p, k) {
    var r = R(), c1 = C1(); p = p || prof(); if (!r || !c1 || !p) return null;
    k = k || p.clan; var c = r.me[k]; if (!c) return null;
    var tier = c.rarity || "Common", kit = r.Do[k] || null, LV = c1.data.LEVELS, un = p.unlocked || [];
    var m = { key: k, name: c.name, rarity: tier, color: c.color || "#4a8dff", rcol: RAR[tier] || "#9fb0cc", kit: !!kit, player: p.name || "", plv: p.level | 0 };
    m.lore = LORE[k] || ""; m.history = c.history || ""; m.abilText = c.abilities || "";
    m.passive = c.passive ? { name: c.passive.name || "", desc: c.passive.desc || "" } : null;
    if (!kit) return m;
    var cp = r.Ho(p, k), lv = c1.level(p, k), awake = !!(r.Vr && r.Vr(p, k)), maxXp = r.Ns[r.Ns.length - 1];
    var cur = lv.L ? lvXp(r, LV[lv.L - 1].lvl) : 0, nx = lv.next ? lv.next.xp : maxXp;
    m.mastery = { L: lv.L, name: awake ? "Awakened" : (lv.name || "Unranked"), base: lv.name, lvl: lv.lvl, xp: cp.xp | 0, from: cur, to: nx,
      pct: lv.next ? Math.max(0, Math.min(1, ((cp.xp | 0) - cur) / Math.max(1, nx - cur))) : 1,
      next: lv.next ? lv.next.name : (awake ? null : "Awakened"), awake: awake, max: maxXp, capLeft: api.capLeft(p, k), cap: CAP.daily,
      steps: LV.map(function (v) { return { L: v.L, name: v.name, xp: lvXp(r, v.lvl), got: lv.L >= v.L }; }).concat([{ L: 6, name: "Awakened", xp: maxXp, got: awake }]) };
    // abilities: one row per Clan Mastery grant + the ultimate
    var ab = [], live = c1.cfg.questsLive;
    LV.forEach(function (v) {
      var id = v.grant === "ult" ? kit.ult : c1.techFor(k, v.grant, kit); if (!id || !r.Ae[id]) return;
      var a = r.Ae[id], got = un.indexOf(id) >= 0, need = "Reach " + v.name + " (clan mastery Lv " + v.lvl + ", " + lvXp(r, v.lvl) + " XP)";
      if (live && v.ch) need += " and finish Chapter " + ["I", "II", "III", "IV"][v.ch - 1];
      if (v.grant === "ult") need = "Reach Paragon and complete the " + (kit.awakening || "clan") + " awakening";
      ab.push({ id: id, slot: v.grant, name: a.name || id, desc: a.desc || "", icon: a.icon || "", power: a.power, cd: a.cooldown, cost: a.cost, got: got, need: need, L: v.L, lvName: v.name,
        pvp: api.pvp(id), special: v.grant === "sp", ult: v.grant === "ult" });
    });
    m.abilities = ab;
    // trials: the stubbed chronicle chapters (ch) + the existing clan missions (Ya), read only
    var ch = cp.ch | 0;
    m.chapters = CHAPTERS.map(function (x) { return { n: x.n, name: x.name, desc: x.desc, done: ch >= x.n, open: !live || ch >= x.n - 1 }; });
    m.chLive = live; m.ch = ch;
    var ya = []; try { ya = X && X.Ya ? X.Ya(k) : []; } catch (e) { ya = []; }
    m.trials = ya.map(function (q) { var v = cp[q.key] | 0, d = (cp.done || []).indexOf(q.id) >= 0; return { id: q.id, name: q.name, desc: q.desc, n: q.n, v: Math.min(v, q.n), done: d, cxp: q.r && q.r.cxp | 0 }; });
    // awakening: tier from clan187, requirements from the game's own list (Yp) on a shallow copy so its V1 catch-up does not run
    var aw = c1.data.AWAKE[tier] || { tier: "existing" }, req = null;
    try { if (X && X.Yp) { var q = Object.assign({}, p); q.clan = "\u0000c2"; req = X.Yp(q, k); } } catch (e) { req = null; }
    m.awaken = { name: kit.awakening || "", tier: aw.tier, sec: aw.sec || 0, text: TIER[aw.tier] || "", awake: awake,
      req: (req || []).map(function (x) { return { label: String(x[0]), ok: !!x[1] }; }) };
    m.awaken.met = m.awaken.req.filter(function (x) { return x.ok; }).length;
    return m;
  };

  /* ---------------- UI */
  var CSS = [
    ".sl2ui.c2{position:fixed;inset:0;z-index:9300;display:flex;align-items:center;justify-content:center;background:rgba(2,4,10,.62);font-family:'Roboto Condensed','Arial Narrow',system-ui,sans-serif;color:#eef3ff;--ink:#05070d;--panel:rgba(10,16,30,.86);--line:rgba(120,170,255,.22);--blue:#4a8dff;--bhi:#8fc0ff;--white:#eef3ff;--muted:#9fb0cc}",
    ".c2 *{box-sizing:border-box}",
    ".c2 .c2Win{width:min(1000px,96vw);height:min(660px,92vh);display:grid;grid-template-rows:auto auto 1fr auto;background:rgba(8,11,20,.97);border:1px solid rgba(90,150,255,.45);border-radius:10px;overflow:hidden;box-shadow:0 18px 48px rgba(0,0,0,.6)}",
    ".c2 .c2Head{display:flex;align-items:center;gap:12px;padding:10px 14px;border-bottom:1px solid var(--line)}",
    ".c2 .c2Logo{font-weight:800;font-size:13px;letter-spacing:.12em;padding:3px 7px;border:1px solid var(--blue);border-radius:4px;color:var(--bhi)}",
    ".c2 .c2Title{font-size:20px;font-weight:700;text-transform:uppercase;letter-spacing:.08em}",
    ".c2 .c2Strip{margin-left:auto;margin-right:8px;font-size:13px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    ".c2 button{font:inherit;color:inherit;background:transparent;border:1px solid transparent;border-radius:6px;cursor:pointer;text-align:left}",
    ".c2 button:hover{background:rgba(90,150,255,.1)}.c2 button:focus-visible{outline:none;border-color:rgba(90,150,255,.9);box-shadow:0 0 12px rgba(74,141,255,.35)}",
    ".c2 .c2X{width:34px;height:34px;font-size:18px;text-align:center;border-color:rgba(238,243,255,.2)}",
    ".c2 .c2Tabs{display:flex;gap:4px;padding:8px 14px;border-bottom:1px solid var(--line);overflow-x:auto}",
    ".c2 .c2Tab{padding:6px 14px;text-transform:uppercase;letter-spacing:.06em;font-size:14px;color:var(--muted);white-space:nowrap}",
    ".c2 .c2Tab[aria-selected=true]{color:var(--white);background:rgba(90,150,255,.22);border-color:rgba(90,150,255,.55)}",
    ".c2 .c2Body{display:grid;grid-template-columns:1fr 320px;min-height:0}",
    ".c2 .c2Main{padding:14px;overflow:auto;display:flex;flex-direction:column;gap:12px;min-width:0}",
    ".c2 .c2Side{padding:14px;border-left:1px solid var(--line);overflow:auto;display:flex;flex-direction:column;gap:10px;background:rgba(10,16,30,.5)}",
    ".c2 .c2Card{background:var(--panel);border:1px solid var(--line);border-radius:6px;padding:12px}",
    ".c2 h3{margin:0 0 6px;font-size:13px;text-transform:uppercase;letter-spacing:.08em;color:var(--bhi)}.c2 p{margin:0;font-size:14px;line-height:1.45;color:#d6e0f5}",
    ".c2 .c2Hero{display:flex;align-items:center;gap:14px}",
    ".c2 .c2Crest{width:56px;height:56px;border-radius:50%;border:2px solid var(--blue);display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:800;background:radial-gradient(circle,rgba(74,141,255,.25),rgba(5,7,13,.9))}",
    ".c2 .c2Name{font-size:24px;font-weight:700;letter-spacing:.04em}.c2 .c2Rar{display:inline-block;font-size:12px;font-weight:700;padding:2px 8px;border-radius:4px;color:#05070d;margin-left:8px;vertical-align:middle}",
    ".c2 .c2Lv{font-size:14px;color:var(--muted)}.c2 .c2Lv b{color:var(--white)}",
    ".c2 .c2Bar{height:8px;margin-top:8px;background:rgba(238,243,255,.1);border-radius:4px;overflow:hidden}.c2 .c2Bar i{display:block;height:100%;background:linear-gradient(90deg,#4a8dff,#8fc0ff)}",
    ".c2 .c2Steps{display:flex;gap:4px;margin-top:10px}.c2 .c2Step{flex:1;font-size:11px;text-align:center;padding:4px 2px;border-radius:4px;border:1px solid var(--line);color:var(--muted)}.c2 .c2Step.got{color:var(--white);background:rgba(74,141,255,.2);border-color:rgba(74,141,255,.5)}",
    ".c2 .c2Row{display:flex;align-items:center;gap:10px;width:100%;padding:9px 10px;background:rgba(255,255,255,.03);border-color:rgba(238,243,255,.08);margin-bottom:6px}",
    ".c2 .c2Row b{flex:1;font-weight:600}.c2 .c2Row em{font-style:normal;font-size:12px;color:var(--muted)}",
    ".c2 .c2Row.sel{background:rgba(90,150,255,.16);border-color:rgba(90,150,255,.6)}.c2 .c2Row.lock{opacity:.78}.c2 .c2Row.lock b{color:#b9c6de}",
    ".c2 .c2Ic{width:28px;height:28px;border-radius:5px;display:flex;align-items:center;justify-content:center;background:rgba(74,141,255,.15);font-size:15px}",
    ".c2 .c2Tag{font-size:11px;font-weight:700;padding:1px 6px;border-radius:4px;background:rgba(74,141,255,.25)}.c2 .c2Tag.lk{background:rgba(238,243,255,.1);color:var(--muted)}",
    ".c2 .c2Ok{color:#8fc0ff}.c2 .c2No{color:var(--muted)}",
    ".c2 .c2Mini{height:4px;margin-top:6px;background:rgba(238,243,255,.1);border-radius:2px;overflow:hidden}.c2 .c2Mini i{display:block;height:100%;background:var(--blue)}",
    ".c2 .c2Kv{display:flex;justify-content:space-between;font-size:13px;padding:4px 0;border-bottom:1px solid rgba(238,243,255,.07)}.c2 .c2Kv span{color:var(--muted)}",
    ".c2 .c2Foot{display:flex;gap:16px;padding:7px 14px;border-top:1px solid var(--line);font-size:12px;color:var(--muted)}",
    ".c2 .c2Note{font-size:12px;color:var(--muted);line-height:1.4}",
    "@media (max-width:760px){.c2 .c2Win{width:100vw;height:100vh;border-radius:0}.c2 .c2Body{grid-template-columns:1fr}.c2 .c2Side{border-left:0;border-top:1px solid var(--line)}.c2 .c2Strip,.c2 .c2Foot{display:none}}",
    "@media (prefers-reduced-motion:no-preference){.c2 .c2Win{animation:c2In .14s ease-out}@keyframes c2In{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}}"
  ].join("\n");
  api.css = CSS;

  var root = null, win = null, st = { tab: "ov", sel: null, from: null }, onKeyRef = null, M = null;
  function el(tag, cls, txt, at) { var e = D.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (at) for (var k in at) e.setAttribute(k, at[k]); return e; }
  function btn(cls, act, tip, kids) { var b = el("button", cls, null, { type: "button", "data-c2": act, title: tip }); (kids || []).forEach(function (x) { b.appendChild(typeof x === "string" ? D.createTextNode(x) : x); }); return b; }
  function add(p) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.appendChild(arguments[i]); return p; }
  function card(title) { var c = el("div", "c2Card"); title && c.appendChild(el("h3", null, title)); return c; }
  function kv(k, v) { var r = el("div", "c2Kv"); add(r, el("span", null, k), el("b", null, v)); return r; }
  function mini(pct) { var b = el("div", "c2Mini"), i = el("i"); i.style.width = Math.round(pct * 100) + "%"; b.appendChild(i); return b; }

  // build one page into a container (used by the window, by the future M menu shell and by the preview page)
  api.build = function (box, m, s) {
    s = s || st; box.textContent = "";
    var tabs = el("div", "c2Tabs", null, { role: "tablist" });
    TABS.forEach(function (t) { tabs.appendChild(btn("c2Tab", "tab:" + t[0], t[1] + " (Q / E switch tabs)", [t[1]])).setAttribute("aria-selected", s.tab === t[0] ? "true" : "false"); });
    var body = el("div", "c2Body"), main = el("div", "c2Main"), side = el("div", "c2Side");
    add(body, main, side);
    if (!m) { main.appendChild(el("p", null, "No clan yet. Roll a clan from the Clan Spin in the Item Shop.")); add(box, tabs, body); return box; }
    var hero = card(null), h = el("div", "c2Hero"), crest = el("div", "c2Crest", (m.name || "?").charAt(0));
    crest.style.borderColor = m.color; crest.style.color = m.color;
    var nm = el("div"); var t1 = el("div", "c2Name", m.name), rb = el("span", "c2Rar", m.rarity); rb.style.background = m.rcol; t1.appendChild(rb);
    add(nm, t1, el("div", "c2Lv", m.mastery ? null : "This bloodline grows through its own trials."));
    if (m.mastery) { var lvd = nm.lastChild; add(lvd, D.createTextNode("Clan mastery "), el("b", null, m.mastery.name), D.createTextNode("  ·  " + m.mastery.xp + " / " + m.mastery.max + " XP")); }
    add(h, crest, nm); hero.appendChild(h);
    if (s.tab === "ov") ov(main, side, m, hero, s); else if (!m.kit) { main.appendChild(hero); main.appendChild(el("p", null, m.lore || m.history)); }
    else if (s.tab === "ab") abil(main, side, m, s); else if (s.tab === "qu") trials(main, side, m); else if (s.tab === "aw") awaken(main, side, m); else lore(main, side, m);
    if (!side.firstChild) side.appendChild(el("p", "c2Note", "Arrows / WASD move · Enter or Space select · Q / E tabs · Esc back"));
    add(box, tabs, body);
    return box;
  };
  function ov(main, side, m, hero, s) {
    main.appendChild(hero);
    if (!m.kit) { main.appendChild(el("p", null, m.history || m.lore)); return; }
    var x = m.mastery, mc = card("Clan Mastery");
    add(mc, el("div", "c2Lv", (x.next ? "Next: " + x.next + " at " + x.to + " XP" : "Fully awakened") + "  ·  today " + (x.cap - x.capLeft) + " / " + x.cap + " XP from play"));
    var bar = el("div", "c2Bar", null, { title: Math.round(x.pct * 100) + "% to " + (x.next || "max") }), bi = el("i"); bi.style.width = Math.round(x.pct * 100) + "%"; bar.appendChild(bi); mc.appendChild(bar);
    var steps = el("div", "c2Steps"); x.steps.forEach(function (v) { steps.appendChild(el("div", "c2Step" + (v.got ? " got" : ""), v.name)); }); mc.appendChild(steps);
    main.appendChild(mc);
    var got = m.abilities.filter(function (a) { return a.got; }).length, td = m.trials.filter(function (q) { return q.done; }).length;
    var sc = card("At a glance");
    add(sc, btn("c2Row", "tab:ab", "Open Abilities", [el("b", null, "Abilities"), el("em", null, got + " / " + m.abilities.length + " unlocked")]),
      btn("c2Row", "tab:qu", "Open Trials", [el("b", null, "Clan trials"), el("em", null, td + " / " + m.trials.length + " done · chapter " + m.ch + " / 4")]),
      btn("c2Row", "tab:aw", "Open Awakening", [el("b", null, "Awakening"), el("em", null, m.awaken.awake ? "Awakened" : m.awaken.met + " / " + m.awaken.req.length + " requirements")]),
      btn("c2Row", "tab:lo", "Open Lore", [el("b", null, "Lore"), el("em", null, "History of the " + m.name)]));
    main.appendChild(sc);
    var pc = card("Clan passive"); m.passive ? add(pc, el("p", null, m.passive.name + (m.passive.desc ? ": " + m.passive.desc : ""))) : pc.appendChild(el("p", null, "None"));
    side.appendChild(pc);
    var lc = card("The clan"); lc.appendChild(el("p", null, m.lore || m.history)); side.appendChild(lc);
  }
  function abil(main, side, m, s) {
    var c = card("Abilities");
    m.abilities.forEach(function (a) {
      var tag = a.got ? el("span", "c2Tag", a.ult ? "Ultimate" : a.special ? "Special" : "L" + a.L) : el("span", "c2Tag lk", "Locked");
      var r = btn("c2Row" + (a.got ? "" : " lock") + (s.sel === a.id ? " sel" : ""), "ab:" + a.id, a.got ? a.name + ": unlocked. Enter for details" : a.name + ": locked. " + a.need,
        [el("span", "c2Ic", a.got ? (a.icon || "\u2726") : "\ud83d\udd12"), el("b", null, a.name), el("em", null, a.got ? a.lvName : a.need), tag]);
      c.appendChild(r);
    });
    if (m.passive) c.appendChild(el("p", "c2Note", "Passive, always on: " + m.passive.name));
    main.appendChild(c);
    var a = null; for (var i = 0; i < m.abilities.length; i++) if (m.abilities[i].id === s.sel) a = m.abilities[i];
    var d = card(a ? a.name : "Ability details");
    if (!a) d.appendChild(el("p", "c2Note", "Pick an ability to see what it does and what unlocks it."));
    else {
      add(d, el("p", null, a.desc || ""), kv("Status", a.got ? "Unlocked" : "Locked"), kv("Unlocks at", a.ult ? "Paragon + awakening" : a.lvName));
      if (a.power != null) d.appendChild(kv("Power", String(a.power)));
      if (a.cd != null) d.appendChild(kv("Cooldown", a.cd + " s"));
      d.appendChild(kv("In PvP", Math.round(a.pvp * 100) + "%"));
      if (!a.got) d.appendChild(el("p", "c2Note", a.need + "."));
      d.appendChild(btn("c2Row", "back", "Back to the list (Esc)", [el("b", null, "Back"), el("em", null, "Esc")]));
    }
    side.appendChild(d);
  }
  function trials(main, side, m) {
    var cc = card("Clan chronicle");
    m.chapters.forEach(function (x) {
      cc.appendChild(btn("c2Row" + (x.done ? "" : " lock"), "ch:" + x.n, "Chapter " + x.n + ": " + x.name + ". " + x.desc + (m.chLive ? "" : " (opens with the clan chronicle update)"),
        [el("span", "c2Ic", x.done ? "\u2713" : String(x.n)), el("b", null, "Chapter " + ["I", "II", "III", "IV"][x.n - 1] + ": " + x.name), el("em", null, x.done ? "Done" : m.chLive ? (x.open ? "Open" : "Locked") : "Coming soon")]));
    });
    if (!m.chLive) cc.appendChild(el("p", "c2Note", "Chapters open with the clan chronicle update. Until then mastery levels unlock on XP alone."));
    main.appendChild(cc);
    var tc = card("Clan trials");
    m.trials.forEach(function (q) {
      var r = btn("c2Row" + (q.done ? "" : " lock"), "tr:" + q.id, q.name + ": " + q.desc + " Reward: " + q.cxp + " clan XP (one time, not capped)",
        [el("span", "c2Ic", q.done ? "\u2713" : "\u2694"), el("b", null, q.name), el("em", null, q.done ? "Done" : q.v + " / " + q.n)]);
      tc.appendChild(r); if (!q.done) tc.appendChild(mini(q.v / q.n));
    });
    main.appendChild(tc);
    var sc = card("Daily mastery"); add(sc, kv("From play today", (m.mastery.cap - m.mastery.capLeft) + " / " + m.mastery.cap + " XP"), el("p", "c2Note", "Casts, defeats and bosses give clan XP up to the daily limit. Trial rewards always count in full."));
    side.appendChild(sc);
  }
  function awaken(main, side, m) {
    var a = m.awaken, c = card(a.name ? a.name : "Awakening");
    c.appendChild(el("p", null, a.awake ? "Awakened. The clan ultimate is yours." : a.text));
    var rc = card("Requirements");
    a.req.forEach(function (x, i) { rc.appendChild(btn("c2Row" + (x.ok ? "" : " lock"), "rq:" + i, x.label + (x.ok ? ": done" : ": not yet"), [el("span", "c2Ic " + (x.ok ? "c2Ok" : "c2No"), x.ok ? "\u2713" : "\u25cb"), el("b", null, x.label), el("em", null, x.ok ? "Done" : "Not yet")])); });
    if (!a.req.length) rc.appendChild(el("p", "c2Note", "This bloodline awakens through its own trials."));
    add(main, c, rc);
    var sc = card("Progress"); add(sc, kv("Met", a.met + " / " + a.req.length), kv("Type", a.tier), a.sec ? kv("Duration", a.sec + " s") : null, el("p", "c2Note", "The awakening rite itself opens in a later update."));
    side.appendChild(sc);
  }
  function lore(main, side, m) {
    var c = card("The " + m.name); add(c, el("p", null, m.lore || ""), m.history ? el("p", "c2Note", m.history) : null);
    var k = card("Clan arts"); k.appendChild(el("p", null, m.abilText));
    add(main, c, k, btn("c2Row", "tab:ab", "Open Abilities", [el("b", null, "See the abilities"), el("em", null, "Abilities tab")]));
    var r = card("Bloodline"); add(r, kv("Rarity", m.rarity), m.awaken && m.awaken.name ? kv("Awakening", m.awaken.name) : null); side.appendChild(r);
  }

  function S() { return W.SL; }
  function render(keep) {
    if (!root) return;
    api.stats.render++;
    M = api.model();
    win.textContent = "";
    var head = el("div", "c2Head"), strip = M ? (M.player ? M.player + "  ·  Lv " + M.plv + "  ·  " : "") + M.name : "";
    add(head, el("span", "c2Logo", "SL2"), el("span", "c2Title", "Clan"), el("span", "c2Strip", strip), btn("c2X", "close", "Close (Esc)", ["\u00d7"]));
    var box = el("div"); box.style.display = "contents"; api.build(box, M, st);
    var foot = el("div", "c2Foot"); add(foot, el("span", null, "Arrows / WASD move"), el("span", null, "Enter / Space select"), el("span", null, "Q / E tabs"), el("span", null, "Esc back"));
    add(win, head, box, foot);
    if (keep) refocus(keep);
  }
  function mark(x) {
    if (!x) return;
    try { x.focus && x.focus(); } catch (e) {}
    var n = W.SL185; if (n && typeof n === "object") { var o = n.nav; o && o.el && o.el.classList && o.el.classList.remove("ctl185f"); x.classList.add("ctl185f"); n.nav = { root: root, el: x }; }
  }
  function refocus(key) { var c = root.querySelectorAll("[data-c2]"); for (var i = 0; i < c.length; i++) if (c[i].getAttribute("data-c2") === key) return mark(c[i]); }
  function curKey() { var n = W.SL185, x = n && n.nav && n.nav.el; if (!x || !root.contains(x)) x = D.activeElement; return x && root.contains(x) && x.getAttribute ? x.getAttribute("data-c2") : null; }
  function act(a, arg) {
    if (!root) return;
    if (a === "close") return close();
    if (a === "tab") { if (st.tab !== arg) { st.tab = arg; st.sel = null; render("tab:" + arg); } return; }
    if (a === "ab") { st.sel = st.sel === arg ? null : arg; return render(st.sel ? "back" : "ab:" + arg); }
    if (a === "back") { var s = st.sel; st.sel = null; return render(s ? "ab:" + s : null); }
  }
  api.act = act;
  function onClick(e) {
    var t = e.target; while (t && t !== root && !(t.getAttribute && t.getAttribute("data-c2"))) t = t.parentNode;
    if (!t || t === root) { if (e.target === root) close(); return; }
    var v = t.getAttribute("data-c2"), k = v.indexOf(":"); act(k < 0 ? v : v.slice(0, k), k < 0 ? "" : v.slice(k + 1));
  }
  function items() { var c = root.querySelectorAll("[data-c2]"), o = []; for (var i = 0; i < c.length; i++) if (!c[i].disabled) o.push(c[i]); return o; }
  // ctl185 handles arrows / WASD / Enter / Space / Q / E first (window capture, registered before this listener) and swallows them.
  // This listener: Esc back, a plain fallback for the same keys if the ring is not there, and it keeps every key away from the game.
  function onKey(e) {
    if (!root) return;
    var tg = e.target && e.target.tagName || ""; if (tg === "INPUT" || tg === "TEXTAREA") return;
    e.stopImmediatePropagation && e.stopImmediatePropagation(); e.preventDefault && e.preventDefault();
    if (e.type !== "keydown") return;
    var c = e.code;
    if (c === "Escape" || c === "Backspace") { if (e.repeat) return; if (st.sel) return act("back"); return close(true); }
    var l = items(), k = curKey(), i = -1; for (var j = 0; j < l.length; j++) if (l[j].getAttribute("data-c2") === k) i = j;
    if (/^(Arrow(Up|Down|Left|Right)|Key[WASD]|Tab)$/.test(c)) { var back = /Up|Left|KeyW|KeyA/.test(c) || (c === "Tab" && e.shiftKey); mark(l[i < 0 ? 0 : (i + (back ? -1 : 1) + l.length) % l.length]); return; }
    if ((c === "Enter" || c === "Space" || c === "NumpadEnter") && i >= 0 && !e.repeat) { l[i].click(); return; }
    if ((c === "KeyQ" || c === "KeyE") && !e.repeat) { var ti = 0; for (var t = 0; t < TABS.length; t++) if (TABS[t][0] === st.tab) ti = t; act("tab", TABS[(ti + (c === "KeyE" ? 1 : -1) + TABS.length) % TABS.length][0]); }
  }
  function open(o) {
    if (root || !on() || !R()) return false;
    o = o || {}; st = { tab: o.tab || "ov", sel: null, from: o.from || null };
    try { W.__SL185act && W.__SL185act("", {}); } catch (e) {}   // installs the ctl185 ring + ctl186 tooltips before our listener
    var css = el("style", null, CSS, { id: "c2Css" }); D.head.appendChild(css);
    root = el("div", "sl2ui c2 open", null, { id: "c2clan", role: "dialog", "aria-modal": "true", "aria-label": "Clan" });
    win = el("div", "c2Win"); root.appendChild(win);
    root.addEventListener("click", onClick); onKeyRef = onKey;
    W.addEventListener("keydown", onKeyRef, true); W.addEventListener("keyup", onKeyRef, true);
    (D.getElementById("ui") || D.body).appendChild(root);
    var s = S(); try { s.menuOpen = true; s.input.enabled = false; s.input.releaseLock && s.input.releaseLock(); } catch (e) {}
    api.stats.open++; render("tab:" + st.tab);
    return true;
  }
  function close(back) {
    if (!root) return false;
    W.removeEventListener("keydown", onKeyRef, true); W.removeEventListener("keyup", onKeyRef, true); root.removeEventListener("click", onClick);
    var n = W.SL185; if (n && n.nav && n.nav.root === root) n.nav = null;
    root.remove(); root = null; win = null; M = null; onKeyRef = null;
    var css = D.getElementById("c2Css"); css && css.remove();
    var tip = D.getElementById("ctl186Tip"); tip && tip.remove();
    try { if (D.activeElement && D.activeElement !== D.body && D.activeElement.blur) D.activeElement.blur(); } catch (e) {}
    var s = S(); try { s.menuOpen = false; s.input.enabled = true; } catch (e) {}
    api.stats.close++;
    if (back && st.from === "menu") { try { s.openMenu("menu"); } catch (e) {} }
    return true;
  }
  api.open = open; api.close = close; api.isOpen = function () { return !!root; }; api.state = function () { return st; };

  // M menu entry: wraps ctl186's System-area hook (game.js already calls it). Off / killed: passes straight through.
  var m186 = W.__SL186menu;
  if (typeof m186 === "function") W.__SL186menu = function (mk, h) {
    var r = m186.apply(this, arguments);
    if (!on() || typeof mk !== "function" || typeof h !== "function" || !R()) return r;
    var s = S(), p = prof(); if (!p || !p.clan) return r;
    api.stats.menu++;
    var b = mk("\ud83c\udfef", "Clan", function () { try { s && s.menuOpen && s.closeMenu && s.closeMenu(); } catch (e) {} open({ from: "menu" }); });
    return (r || []).concat([h("div", { class: "gm2Sec", "data-c2": "menu" }, h("div", { class: "gm2SecT" }, "Clan"), h("div", { class: "gm2Icons" }, b))]);
  };
})();
