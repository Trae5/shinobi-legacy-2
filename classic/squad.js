/* ============================================================
   Shinobi Legacy: Remastered - AI Squad, D-S Missions, Chunin Exams
   Squad generation + persistence (2 teammates + sensei), bonding,
   the daily mission board (D through S), turn-based squad battles,
   the chunin exam and rank progression.
   Loaded from academy.js. Depends on phase1.js helpers + CSS.
   ============================================================ */
import { hh, $q, toast, pLv, pName, fmtN, clampN, rnd, pick, CSS } from "./phase1.js?v=p1135";

const C = () => window.__SL2academyCtx || null;
const prof = () => (window.SL && window.SL.profile) || null;

/* ---------- flavor pools ---------- */
const FIRST_M = ["Daichi","Kenji","Ryo","Haru","Takumi","Sora","Kaito","Renji","Genji","Izaru","Shinji","Toru","Yasuo","Kohei","Bandou"];
const FIRST_F = ["Aiko","Hana","Suzu","Kaede","Mio","Rina","Ayame","Nanami","Tsubaki","Mei","Kirie","Sana","Rika","Tsukino","Emi"];
const SURNAMES = ["Kurogane","Amagiri","Hoshino","Tsukikage","Aokaze","Ryuzaki","Kazama","Shirai","Uzuki","Kagami","Fubuki","Mizushima","Takeda","Iwasaki","Konoe"];
const CLANS = {
  leaf:   ["Sarutobi","Yamanaka","Akimichi","Nara","Inuzuka","Aburame","Shiroma"],
  sand:   ["Sabaku","Fuyutsuki","Kazamatsuri","Isamu"],
  mist:   ["Momochi","Hoshigaki","Kaguya","Shirogane"],
  cloud:  ["Yotsuki","Kaminari","Raiga","Amatori"],
  stone:  ["Kamizuru","Ishikawa","Tsuchi","Ganzo"]
};
const VILLAGE_CLAN_FALLBACK = ["Kurogane","Amagiri","Hoshino","Tsukikage"];

const ARCHETYPES = [
  { id:"brawler",   name:"Brawler",   blurb:"Front-line heavy hitter. Loves a scrap, never leaves your side." },
  { id:"duelist",   name:"Duelist",   blurb:"Precision strikes that occasionally land twice." },
  { id:"tracker",   name:"Tracker",   blurb:"Reads the field and calls out enemy openings." },
  { id:"medic",     name:"Medic",     blurb:"Keeps the squad standing with field medicine." },
  { id:"tactician", name:"Tactician", blurb:"Wears enemies down before they wear you down." },
  { id:"support",   name:"Support",   blurb:"Lifts the whole squad's resolve mid-fight." }
];
const SENSEI_LINES = [
  "Drills basics until they are reflexes. Accepts no shortcuts.",
  "Quiet, watchful, and always three steps ahead of the mission.",
  "Believes squads are built in the field, not in the classroom.",
  "Fierce about protecting the squad. Fiercer about the mission.",
  "Laughs easy, fights hard, and never wastes a ration.",
  "Old-school jonin. Every mistake is a lesson, every win a debt."
];
const HAIR_C = ["#16161c","#5a3a26","#7a5234","#2b2b33","#8a6a3a","#3a3a44","#a8352f","#e8e4da"];
const OUT_C  = ["#2b3a55","#3c4a63","#4a3a55","#3a4a55","#243a4a","#46324a","#33503f"];
const SKIN_C = ["#e8c7a6","#d9b08c","#c99b74","#f0d6bb"];

/* ---------- mission ranks ---------- */
const RANK_DEF = [
  { rank:"D", minBond:0,  minLv:1,  ryo:[60,110],   enemies:[1,2], lvOff:-1, xp:30,  tag:"Chores and errands with teeth" },
  { rank:"C", minBond:25, minLv:1,  ryo:[130,190],  enemies:[1,3], lvOff:0,  xp:60,  tag:"Real work outside the walls" },
  { rank:"B", minBond:45, minLv:4,  ryo:[260,360],  enemies:[2,3], lvOff:1,  xp:120, tag:"Confirmed hostile contacts" },
  { rank:"A", minBond:60, minLv:7,  ryo:[480,680],  enemies:[2,4], lvOff:2,  xp:220, tag:"Journeyman risk. Jonin sign-off" },
  { rank:"S", minBond:78, minLv:11, ryo:[950,1500], enemies:[3,4], lvOff:3,  xp:400, tag:"Village-secret. Do not die" }
];
const TITLES = {
  D: ["Find the merchant's missing cart","Clear cats from the granary","Weed the herb gardens of the hospital quarter","Deliver sealed letters to the gate watch","Repair the training dummies on the north field"],
  C: ["Escort a merchant caravan to the border post","Rogue genin sighting near the river","Pest control in the eastern farms","Guard the survey crew for a week","Retrieve a stolen ledger from the toll house"],
  B: ["Bandit camp at the old quarry","Ambush on the trade road","Hunt the deserter chunin","Raid on a frontier outpost","Track the smugglers' night convoy"],
  A: ["Missing-nin with a bounty on their head","Saboteurs inside the village walls","Escort a diplomat through contested land","Storm the rebel hideout at Kurogane Pass","Recover the stolen village scroll"],
  S: ["Assassination order on a rogue jonin","Coup attempt in a client village","The beast that emptied three towns","Infiltrate the enemy stronghold alone","Stop the forbidden ritual at the shrine"]
};
const ENEMY_KINDS = ["Rogue Genin","Bandit Scout","Missing-nin","Brigand Archer","Deserter Chunin","Mercenary Blade","Highway Ronin","Smuggler Enforcer"];
const ENEMY_LEADS = ["Vex the Cleaver","Dosu Maru","Kagemaru","The Red Sash","Ronin Gasho","Fang of the Marsh","Kuroba","The Ledger Thief"];

/* ---------- chunin written pool ---------- */
const CHUNIN_Q = [
  { q:"A squad is pinned by archers on high ground. Best call?", o:["Smoke, split, flank from two sides","Charge straight up the hill","All three hide behind one rock","Scream for reinforcements and wait"], a:0 },
  { q:"Your teammate panics mid-fight. You…", o:["Bark one clear order and cover them","Leave them and finish the job","Freeze and wait for the sensei","Throw them at the enemy"], a:0 },
  { q:"The mission says 'no witnesses'. You interpret that as…", o:["Avoid being seen at all","Silence everyone who looks at you","Only silence enemy shinobi","Ignore it, it's ceremonial"], a:0 },
  { q:"Best time to break off a losing fight?", o:["When the objective is no longer worth the cost","Never","When one squadmate falls","When you run out of shuriken"], a:0 },
  { q:"A chunin's first duty on a joint mission is…", o:["The mission's success and the squad's survival","Personal glory","Collecting the largest bounty","Proving the sensei wrong"], a:0 },
  { q:"Enemy numbers: four to your three, better ground. You…", o:["Deny them the ground advantage first","Spread out wide and thin","Send one to negotiate","All attack the strongest"], a:0 },
  { q:"Rations for three days, squad of four. You…", o:["Split evenly, sensei takes least","Sensei eats first, always","Fight for your share","Skip rations entirely"], a:0 },
  { q:"A genin under you freezes in real combat. Afterwards you…", o:["Debrief calmly and drill it again","Demote them on the spot","Never speak of it","Report them for cowardice immediately"], a:0 },
  { q:"Intel says the target is left-handed. You…", o:["Assume nothing, verify in the field","Tell everyone, always trust intel","Ignore intel entirely","Attack from the left only"], a:0 },
  { q:"The extraction window closes in ten minutes. Two objectives remain.", o:["Secure the primary, mark the rest","Split the squad to do both","Do neither and hide","Attempt both alone, in order"], a:0 }
];

/* ---------- rank display ---------- */
function rankText(a) {if(window.__SL2ex2&&window.__SL2ex2.on()&&window.SL&&window.SL.profile)return window.__SL2ex2.rankName(window.SL.profile);
  const lv = pLv();
  if (!a.exam.passed) return "Academy Student";
  if (!a.chunin.passed) return "Genin";
  const R = [["Chunin",6],["Jonin",10],["Special Jonin",14],["ANBU",18],["Kage-level",25]];
  let r = "Chunin";
  for (const [n,m] of R) if (lv >= m) r = n;
  return r;
}

/* ---------- squad generation ---------- */
function apFor(sex, headband) {
  return {
    body: sex ? "female" : "male",
    hairstyle: pick(["short","spiky","ponytail","messy"]),
    hair: pick(HAIR_C), eyes: "#2b2b33", outfit: pick(OUT_C),
    headband: headband || "forehead", skin: pick(SKIN_C),
    build: pick(["lean","slim","sturdy","athletic"])
  };
}
function genSquad(a) {
  if (a.squad.generated) return a.squad;
  const p = prof();
  const vid = (p && (p.at || p.village)) || "leaf";
  const pool = CLANS[vid] || VILLAGE_CLAN_FALLBACK;
  const lv = Math.max(1, pLv());
  const used = new Set();
  const mkName = () => { let n; do { n = pick(SURNAMES) + " " + pick(Math.random() < 0.5 ? FIRST_F : FIRST_M); } while (used.has(n)); used.add(n); return n; };
  const mkMember = () => {
    const female = Math.random() < 0.5;
    const arch = pick(ARCHETYPES);
    return {
      name: mkName(),
      ap: apFor(female, "forehead"),
      clan: pick(pool),
      nature: pick(C().NATURES),
      archetype: arch.name,
      blurb: arch.blurb,
      level: clampN(lv + ((Math.random()*3|0) - 1), 1, 99),
      xp: 0, bond: 15 + (Math.random()*11|0),
      memories: ["Day one - squad assigned by the " + (C().VILLAGE_FULL[vid] || vid) + " council."]
    };
  };
  const femaleS = Math.random() < 0.5;
  a.squad = {
    generated: true,
    number: "Squad " + (2 + (Math.random()*97|0)),
    members: [mkMember(), mkMember()],
    sensei: {
      name: mkName(),
      ap: apFor(femaleS, "forehead"),
      clan: pick(pool),
      nature: pick(C().NATURES),
      personality: pick(SENSEI_LINES),
      level: clampN(lv + 6, 3, 99), xp: 0, bond: 30,
      memories: ["Took the squad the day they graduated."]
    }
  };
  C().aSave();
  return a.squad;
}
function avgBond(a) {
  const s = a.squad;
  if (!s || !s.members || !s.members.length) return 0;
  let t = s.sensei ? (s.sensei.bond || 0) : 0, n = s.members.length + (s.sensei ? 1 : 0);
  for (const m of s.members) t += (m.bond || 0);
  return Math.round(t / Math.max(1, n));
}
function memberXpNeed(m) { return Math.max(60, (m.level || 1) * 100); }

/* ---------- mission board ---------- */
function buildBoard(a) {
  const b = avgBond(a), lv = pLv();
  const pool = RANK_DEF.filter(r => b >= r.minBond && lv >= r.minLv);
  const out = [];
  const ranks = [];
  ranks.push("D", "D", "C");
  if (pool.some(r => r.rank === "B")) ranks.push("B");
  if (pool.some(r => r.rank === "A")) ranks.push("A");
  if (pool.some(r => r.rank === "S") && Math.random() < 0.35) ranks.push("S");
  for (const rk of ranks) {
    const def = RANK_DEF.find(r => r.rank === rk);
    const nEn = def.enemies[0] + (Math.random() * (def.enemies[1] - def.enemies[0] + 1) | 0);
    const lv0 = Math.max(1, lv + def.lvOff);
    const enemies = [];
    const lead = def.rank !== "D" && Math.random() < 0.6;
    for (let i = 0; i < nEn; i++) enemies.push({ name: (i === 0 && lead) ? pick(ENEMY_LEADS) : pick(ENEMY_KINDS), lv: lv0 + (i === 0 && lead ? 1 : 0) });
    out.push({
      id: "m" + Date.now().toString(36) + (out.length),
      rank: rk, title: pick(TITLES[rk]), tag: def.tag,
      enemies, ryo: def.ryo[0] + (Math.random() * (def.ryo[1] - def.ryo[0]) | 0), xp: def.xp
    });
  }
  return out;
}
function ensureBoard(a) {
  const now = Date.now();
  if (!a.missions.board || !a.missions.board.length || now - (a.missions.refreshedAt || 0) > 20 * 3600 * 1000) {
    a.missions.board = buildBoard(a);
    a.missions.refreshedAt = now;
    C().aSave();
  }
}

/* ---------- battle engine (turn-based, overlay) ---------- */
let BTL = null;
function battleOverlay() {
  let ov = $q("#sqadOv");
  if (ov) ov.remove();
  ov = hh("div", { id: "sqadOv", class: "sqadOv", role: "dialog", "aria-label": "Squad battle" },
    hh("div", { class: "sqadCard" },
      hh("div", { class: "sqadHead" }, hh("b", { id: "sqadTitle" }, ""), hh("button", { class: "sqadX", "aria-label": "Close", onclick: () => closeBattle(true) }, "\u00d7")),
      hh("div", { id: "sqadBody" })));
  document.body.append(ov);
  return ov;
}
function closeBattle(force) {
  if (BTL && !force && !BTL.over) return;
  const ov = $q("#sqadOv"); if (ov) ov.remove();
  BTL = null;
}
function bar(label, cur, max, cls) {
  const pct = clampN(Math.round(100 * Math.max(0, cur) / Math.max(1, max)), 0, 100);
  return hh("div", { class: "sqadBar" },
    hh("span", { class: "sqadBarL" }, label),
    hh("div", { class: "sqadBarT" }, hh("div", { class: "sqadBarF " + (cls || ""), style: { width: pct + "%" } })),
    hh("span", { class: "sqadBarV" }, Math.max(0, Math.round(cur)) + " / " + Math.round(max)));
}
function logAdd(html, cls) { if (BTL) { BTL.log.push({ html, cls }); if (BTL.log.length > 60) BTL.log.shift(); } }
function aliveEnemies() { return BTL.enemies.filter(e => e.hp > 0); }
function pickEnemy() { const es = aliveEnemies(); return es.length ? es.reduce((a, b) => (a.hp <= b.hp ? a : b)) : null; }
function dmgOf(base) { return Math.max(1, Math.round(base * (0.85 + Math.random() * 0.3))); }

function closeMenusFor3D() {
  try { const ov = $q("#acadOv"); if (ov) ov.remove(); } catch {}
  try { const gm = $q("#gameMenu"); if (gm && typeof gm.close === "function") gm.close(); else if (gm) gm.remove(); } catch {}
  try { if (window.SL && typeof window.SL.closeMenu === "function") window.SL.closeMenu(); } catch {}
}

function finishWorldMission(won) {
  const wm = AI.mission;
  if (!wm) return;
  AI.mission = null;
  const g = getGame();
  if (!won && g && g.enemies) {
    for (const foe of wm.foes) {
      try {
        foe.dead = true;
        if (foe.model && foe.model.root && foe.model.root.parent) foe.model.root.parent.remove(foe.model.root);
        const idx = g.enemies.indexOf(foe);
        if (idx >= 0) g.enemies.splice(idx, 1);
      } catch {}
    }
    toast("Mission cancelled.");
    updateSquadHud();
    return;
  }
  const m = wm.mission, c = C(), a = (c && c.acdOf()) || wm.acd;
  const p = prof();
  if (p) p.ryo = (p.ryo || 0) + (m.ryo || 0);
  if (a && a.squad && a.squad.members) {
    for (const mm of a.squad.members) {
      mm.xp = (mm.xp || 0) + (m.xp || 30);
      const need = memberXpNeed(mm);
      if (mm.xp >= need) { mm.xp -= need; mm.level = (mm.level || 1) + 1; toast("⬆ " + mm.name + " reached Lv " + mm.level + "!"); }
      mm.bond = Math.min(100, (mm.bond || 0) + (m.bond || 4));
      mm.memories = mm.memories || [];
      mm.memories.push("Cleared " + m.rank + "-rank: " + m.title + " together.");
      if (mm.memories.length > 8) mm.memories.shift();
    }
    if (a.squad.sensei) a.squad.sensei.bond = Math.min(100, (a.squad.sensei.bond || 0) + Math.max(1, Math.floor((m.bond || 4) / 2)));
  }
  if (a && a.missions) {
    a.missions.done = (a.missions.done || 0) + 1;
    a.missions.board = (a.missions.board || []).filter(x => x.id !== m.id);
  }
  if (c) c.aSave();
  try { if (window.SL && window.SL.saveNow) window.SL.saveNow(); } catch {}
  toast("🏆 " + m.rank + "-rank cleared: " + m.title + "! +" + fmtN(m.ryo) + " ryo · +" + m.xp + " squad XP");
  updateSquadHud();
}

function startMission(m, a) {
  const g = getGame();
  const D = getDeps();
  if (!g || !D || !g.player || !g.scene || !D.Enemy) {
    toast("Enter the world first to deploy your 3D squad!");
    return;
  }
  // Cancel any previous active 3D squad mission cleanly
  if (AI.mission) finishWorldMission(false);

  // Close menus so player jumps straight into live 3D combat
  closeMenusFor3D();

  // Deploy 3D AI Squad right beside the player in Attack mode
  AI.mode = "attack";
  deployWorld();

  // Spawn real 3D mission enemies ahead of the player
  const pl = g.player;
  const yaw = pl.yaw || 0;
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  const rx = Math.cos(yaw), rz = -Math.sin(yaw);
  const foes = [];
  const defs = (m.enemies && m.enemies.length) ? m.enemies : [{ name: "Rogue Ninja", lv: Math.max(1, pLv()) }];

  defs.forEach((ed, idx) => {
    try {
      const spread = (idx - (defs.length - 1) / 2) * 3.6;
      const dist = 13 + (idx % 2) * 3.0;
      const sx = pl.pos.x + fx * dist + rx * spread;
      const sz = pl.pos.z + fz * dist + rz * spread;
      const sy = typeof D.groundAt === "function" ? D.groundAt(sx, sz) : (pl.pos.y || 0);
      const isBoss = m.rank === "S" && idx === 0;
      const foe = new D.Enemy(g, {
        kind: isBoss ? "boss" : "rogue",
        home: new D.T3.Vector3(sx, sy, sz),
        level: Math.max(1, ed.lv || pLv()),
        outline: false,
      });
      foe.name = ed.name || foe.name;
      foe.aggro = true;
      foe._sqMissionId = m.id;
      if (foe.model && foe.model.root && !foe.model.root.parent) g.scene.add(foe.model.root);
      if (g.enemies && !g.enemies.includes(foe)) g.enemies.push(foe);
      smokePuff(D, g.scene, sx, sy, sz, 0xff8080);
      foes.push(foe);
    } catch (e) { console.warn("[squad3d] mission foe spawn err", e); }
  });

  AI.mission = { mission: m, acd: a, foes, total: foes.length };
  renderSquadHud();
  toast("⚔️ 3D Squad Mission: " + m.title + " (" + foes.length + " enemies ahead!)");
}

function paint() {
  const body = $q("#sqadBody"); if (!body || !BTL) return;
  body.textContent = "";
  const t = $q("#sqadTitle");
  if (t) t.textContent = (BTL.kind === "chunin" ? BTL.stageName : "D-S Mission") + " - Turn " + BTL.turn;
  body.append(hh("div", { class: "sqadBars" },
    bar("You", BTL.php, BTL.pmax, "hp"), bar("Chakra", BTL.pc, BTL.pcmax, "ck")));
  for (const al of BTL.allies) body.append(bar(al.name + " (" + al.archetype + ")", al.hp, al.max, al.hp > 0 ? "hp" : "down"));
  body.append(hh("div", { class: "sqadSep" }));
  for (const en of BTL.enemies) if (en.hp > 0) body.append(bar(en.name + " (Lv " + en.lv + ")", en.hp, en.max, "en"));
  const logEl = hh("div", { class: "sqadLog" });
  logEl.innerHTML = BTL.log.map(l => '<div class="' + (l.cls || "") + '">' + l.html + "</div>").join("");
  body.append(logEl);
  const row = hh("div", { class: "sqadRow" });
  if (BTL.over) {
    row.append(hh("button", { class: "sqadBtn primary", onclick: () => closeBattle(true) }, "Close"));
  } else {
    row.append(hh("button", { class: "sqadBtn", onclick: actStrike }, "Strike"));
    row.append(hh("button", { class: "sqadBtn", onclick: actJutsu, disabled: BTL.pc < 14 ? true : null }, "Jutsu (14)"));
    row.append(hh("button", { class: "sqadBtn", onclick: actCommand, disabled: BTL.cmds <= 0 ? true : null }, "Coordinate (" + BTL.cmds + ")"));
    row.append(hh("button", { class: "sqadBtn", onclick: actPill, disabled: BTL.pills <= 0 ? true : null }, "Pill (" + BTL.pills + ")"));
    row.append(hh("button", { class: "sqadBtn ghost", onclick: actRetreat }, "Retreat"));
  }
  body.append(row);
}
function playerHit(base) {
  const e = pickEnemy(); if (!e) return;
  const d = dmgOf(base + (BTL.coord > 0 ? 4 : 0));
  e.hp = Math.max(0, e.hp - d);
  logAdd("You hit <b>" + e.name + "</b> for " + d + ".", "");
  if (e.hp <= 0) logAdd("<b>" + e.name + "</b> goes down.", "good");
}
function allyAct(al) {
  if (al.hp <= 0) return;
  const e = pickEnemy(); if (!e) return;
  let d = dmgOf(al.atk + (BTL.coord > 0 ? Math.round(al.atk * 0.5) : 0));
  let line = "";
  if (al.archetype === "Duelist" && Math.random() < 0.3) { const d2 = dmgOf(al.atk); d += d2; line = " A second cut lands for " + d2 + "!"; }
  if (al.archetype === "Tracker" && Math.random() < 0.35) { line = " Their opening is called out - bonus hit!"; d += dmgOf(Math.round(al.atk * 0.6)); }
  e.hp = Math.max(0, e.hp - d);
  logAdd(al.name + " strikes <b>" + e.name + "</b> for " + d + "." + line, "");
  if (e.hp <= 0) logAdd("<b>" + e.name + "</b> goes down.", "good");
  if (al.archetype === "Medic") {
    const hurt = [ { name: "You", hp: BTL.php, max: BTL.pmax, heal: (v) => { BTL.php = Math.min(BTL.pmax, v); } } ]
      .concat(BTL.allies.filter(x => x.hp > 0).map(x => ({ name: x.name, hp: x.hp, max: x.max, heal: (v) => { x.hp = Math.min(x.max, v); } })));
    const tgt = hurt.filter(h => h.hp < h.max).sort((a, b) => (a.hp / a.max) - (b.hp / b.max))[0];
    if (tgt) { const h = 10 + Math.round((al.ref.level || 1) * 2); tgt.heal(tgt.hp + h); logAdd(al.name + " patches up <b>" + tgt.name + "</b> for " + h + ".", "good"); }
  }
  if (al.archetype === "Support" && Math.random() < 0.4) { BTL.coord = Math.max(BTL.coord, 1); logAdd(al.name + " rallies the squad - coordination up!", "good"); }
  if (al.archetype === "Tactician" && Math.random() < 0.35) { e.atk = Math.max(3, e.atk - 1); logAdd(al.name + " wears <b>" + e.name + "</b> down (atk -1).", "dim"); }
}
function enemyTurn() {
  for (const e of aliveEnemies()) {
    const side = [{ name: "You", hp: () => BTL.php, hit: (d) => { BTL.php = Math.max(0, BTL.php - d); } }]
      .concat(BTL.allies.filter(x => x.hp > 0).map(x => ({ name: x.name, hp: () => x.hp, hit: (d) => { x.hp = Math.max(0, x.hp - d); } })));
    const t = side[Math.random() * side.length | 0];
    const d = dmgOf(e.atk);
    t.hit(d);
    logAdd("<b>" + e.name + "</b> hits " + t.name + " for " + d + ".", t.name === "You" ? "bad" : "");
  }
}
function checkEnd() {
  if (aliveEnemies().length === 0) { winBattle(); return true; }
  if (BTL.php <= 0) { loseBattle(); return true; }
  return false;
}
function winBattle() {
  BTL.over = true;
  if (BTL.kind === "chunin") { chuninBattleWon(); paint(); return; }
  const m = BTL.mission, a = BTL.acd;
  const p = prof();
  if (p) p.ryo = Math.max(0, Math.floor((p.ryo || 0) + m.ryo));
  const bondGain = { D: 2, C: 3, B: 4, A: 5, S: 6 }[m.rank] || 2;
  for (const al of BTL.allies) {
    const mm = al.ref;
    mm.bond = clampN((mm.bond || 0) + (al.hp > 0 ? bondGain : 1), 0, 100);
    mm.xp = (mm.xp || 0) + m.xp;
    while (mm.xp >= memberXpNeed(mm)) { mm.xp -= memberXpNeed(mm); mm.level = (mm.level || 1) + 1; logAdd("<b>" + mm.name + "</b> reached level " + mm.level + "!", "good"); }
  }
  if (a.squad.sensei) a.squad.sensei.bond = clampN((a.squad.sensei.bond || 0) + 2, 0, 100);
  a.missions.done = (a.missions.done || 0) + 1;
  const order = ["D", "C", "B", "A", "S"];
  if (order.indexOf(m.rank) > order.indexOf(a.missions.best || "D")) a.missions.best = m.rank;
  a.missions.board = (a.missions.board || []).filter(x => x.id !== m.id);
  if (a.missions.done % 5 === 0) for (const mm of a.squad.members) mm.memories.push("Cleared mission #" + a.missions.done + " together.");
  C().aSave();
  logAdd("<b>Mission complete!</b> +" + fmtN(m.ryo) + " ryo, squad bond up.", "good");
  toast("Mission complete: " + m.rank + "-rank. +" + fmtN(m.ryo) + " ryo.");
  try { window.SL.hud && window.SL.hud.banner && window.SL.hud.banner("Mission complete", m.rank + "-rank cleared", 2600); } catch (e) {}
  paint();
}
function loseBattle() {
  BTL.over = true;
  if (BTL.kind === "chunin") { chuninBattleLost(); paint(); return; }
  logAdd("<b>Mission failed.</b> The squad patches you up and pulls back. Bond takes a knock.", "bad");
  const a = BTL.acd;
  for (const mm of a.squad.members) mm.bond = clampN((mm.bond || 0) - 1, 0, 100);
  C().aSave();
  paint();
}
function afterPlayer(kind) {
  if (!BTL || BTL.over) return;
  for (const al of BTL.allies) allyAct(al);
  if (BTL.coord > 0) BTL.coord--;
  if (!checkEnd()) { enemyTurn(); if (!checkEnd()) { BTL.turn++; paint(); } }
  else paint();
}
function actStrike() { if (!BTL || BTL.over) return; playerHit(8 + pLv() * 2); afterPlayer(); }
function actJutsu() { if (!BTL || BTL.over || BTL.pc < 14) return; BTL.pc -= 14; const nat = BTL.acd.natures.primary; playerHit(15 + pLv() * 3); logAdd("Nature strike" + (nat ? " (" + (C().NATURE_NAME[nat] || nat) + ")" : "") + "!", "good"); afterPlayer(); }
function actCommand() { if (!BTL || BTL.over || BTL.cmds <= 0) return; BTL.cmds--; BTL.coord = 2; logAdd("<b>Coordinate!</b> The squad fights as one this round.", "good"); afterPlayer(); }
function actPill() { if (!BTL || BTL.over || BTL.pills <= 0) return; BTL.pills--; BTL.php = Math.min(BTL.pmax, BTL.php + 40); logAdd("Healing pill: +40 HP.", "good"); afterPlayer(); }
function actRetreat() { if (!BTL) return; BTL.over = true; logAdd("You signal a retreat. The squad covers the pull-back.", "dim"); paint(); }

/* ---------- chunin exam ---------- */
function chuninOpen() {if(window.__SL2ex2&&window.__SL2ex2.on()&&window.__SL2ex2.squadChunin())return;
  const a = C().acdOf();
  if (a.chunin.passed) { toast("You are already a chunin."); return; }
  const lv = pLv();
  if (lv < 6) { toast("The chunin exams open at level 6 (you are " + lv + ")."); return; }
  if (BTL) return;
  const ov = battleOverlay();
  BTL = { kind: "chunin", stage: a.chunin.stage || 0, acd: a, stageName: "Chunin Exams", log: [], over: false, turn: 1 };
  chuninPaint();
}
function chuninPaint() {
  const body = $q("#sqadBody"); if (!body || !BTL) return;
  const a = BTL.acd;
  const t = $q("#sqadTitle"); if (t) t.textContent = "Chunin Exams";
  body.textContent = "";
  const stage = BTL.stage;
  const names = ["Written gauntlet", "Survival round", "Final bout"];
  body.append(hh("div", { class: "sqadIntro" },
    hh("h4", {}, "🏆 Chunin Exams - " + (stage < 3 ? "Stage " + (stage + 1) + " of 3: " + names[stage] : "Complete")),
    hh("p", {}, stage === 0 ? "Three stages: the written gauntlet, a survival round against multiple opponents, and a final bout with the proctor. Pass all three to make chunin."
      : stage === 1 ? "Written gauntlet cleared. Next: the survival round. Hold your own until the proctor calls it."
      : stage === 2 ? "Survival cleared. One bout stands between you and the vest: the proctor."
      : "You passed. The vest is yours.")));
  const row = hh("div", { class: "sqadRow" });
  if (stage === 0) row.append(hh("button", { class: "sqadBtn primary", onclick: chuninWritten }, "Begin written gauntlet"));
  else if (stage === 1) row.append(hh("button", { class: "sqadBtn primary", onclick: chuninSurvival }, "Enter the survival round"));
  else if (stage === 2) row.append(hh("button", { class: "sqadBtn primary", onclick: chuninBout }, "Face the proctor"));
  else row.append(hh("button", { class: "sqadBtn primary", onclick: () => closeBattle(true) }, "Close"));
  body.append(row);
  if (stage > 0) body.append(hh("p", { class: "sqadMuted" }, "Previous stages: " + (a.chunin.scores || []).map(s => s + "/100").join(" · ")));
}
function chuninWritten() {
  const qs = []; const pool = CHUNIN_Q.slice();
  for (let i = 0; i < 5 && pool.length; i++) qs.push(pool.splice(Math.random() * pool.length | 0, 1)[0]);
  let i = 0, right = 0;
  const paintQ = () => {
    const body = $q("#sqadBody"); if (!body) return;
    body.textContent = "";
    const t = $q("#sqadTitle"); if (t) t.textContent = "Chunin Exams - Written " + (i + 1) + "/5";
    if (i >= 5) {
      const score = Math.round(100 * right / 5);
      const a = BTL.acd;
      a.chunin.scores = a.chunin.scores || []; a.chunin.scores[0] = score; C().aSave();
      if (right >= 3) { BTL.stage = 1; logAdd("Written gauntlet: " + right + "/5. You advance.", "good"); chuninPaint(); }
      else { BTL.over = true; logAdd("Written gauntlet: " + right + "/5. Not enough. Study and re-enter next time.", "bad"); paintChuninOver(); }
      return;
    }
    const q = qs[i];
    body.append(hh("div", { class: "sqadIntro" }, hh("h4", {}, "Q" + (i + 1) + ": " + q.q)));
    const opts = hh("div", { class: "sqadOpts" });
    q.o.forEach((o, oi) => opts.append(hh("button", { class: "sqadOpt", onclick: () => { if (oi === q.a) right++; i++; paintQ(); } }, o)));
    body.append(opts);
  };
  paintQ();
}
function paintChuninOver() {
  const body = $q("#sqadBody"); if (!body) return;
  body.textContent = "";
  const logEl = hh("div", { class: "sqadLog" });
  logEl.innerHTML = BTL.log.map(l => '<div class="' + (l.cls || "") + '">' + l.html + "</div>").join("");
  body.append(logEl, hh("div", { class: "sqadRow" }, hh("button", { class: "sqadBtn primary", onclick: () => closeBattle(true) }, "Close")));
}
function chuninSurvival() {
  const lv = pLv();
  BTL.pmax = Math.max(60, (prof() && prof().hp) || 120); BTL.php = BTL.pmax;
  BTL.pcmax = Math.max(40, (prof() && prof().chakra) || 92); BTL.pc = BTL.pcmax;
  BTL.allies = BTL.acd.squad.members.map(mm => ({ ref: mm, name: mm.name, hp: 70 + (mm.level || 1) * 12, max: 70 + (mm.level || 1) * 12, atk: 6 + (mm.level || 1) * 2, archetype: mm.archetype }));
  BTL.enemies = [0, 1, 2].map(i => ({ name: "Exam Opponent " + (i + 1), lv: lv + 2, hp: 55 + (lv + 2) * 14, max: 55 + (lv + 2) * 14, atk: 7 + (lv + 2) * 2 }));
  BTL.turn = 1; BTL.coord = 0; BTL.cmds = 2; BTL.pills = 2; BTL.stageName = "Survival Round";
  logAdd("Survival round: hold the field.", "dim");
  paint();
}
function chuninBout() {
  const lv = pLv();
  BTL.pmax = Math.max(60, (prof() && prof().hp) || 120); BTL.php = BTL.pmax;
  BTL.pcmax = Math.max(40, (prof() && prof().chakra) || 92); BTL.pc = BTL.pcmax;
  BTL.allies = []; // proctor bout: alone, as it should be
  BTL.enemies = [{ name: "Proctor Genzo", lv: lv + 4, hp: 90 + (lv + 4) * 16, max: 90 + (lv + 4) * 16, atk: 9 + (lv + 4) * 2 }];
  BTL.turn = 1; BTL.coord = 0; BTL.cmds = 2; BTL.pills = 3; BTL.stageName = "Final Bout";
  logAdd("The proctor takes his stance. Squad sits this one out.", "dim");
  paint();
}
function chuninBattleWon() {
  const a = BTL.acd;
  a.chunin.scores = a.chunin.scores || [];
  if (BTL.stageName === "Survival Round") { a.chunin.scores[1] = 100; a.chunin.stage = 2; C().aSave(); BTL.stage = 2; logAdd("Survival round cleared. The proctor awaits.", "good"); BTL.over = true; }
  else if (BTL.stageName === "Final Bout") {
    a.chunin.scores[2] = 100; a.chunin.passed = true; a.chunin.stage = 3; C().aSave(); BTL.over = true;
    logAdd("<b>You pass.</b> The vest is yours - chunin of the " + (C().VILLAGE_FULL[C().vid()] || "") + ".", "good");
    toast("Promoted: Chunin.");
    try { window.SL.hud && window.SL.hud.banner && window.SL.hud.banner("Chunin promoted", "The vest is yours", 3200); } catch (e) {}
  }
}
function chuninBattleLost() {
  const a = BTL.acd; a.chunin.scores = a.chunin.scores || [];
  if (BTL.stageName === "Survival Round") { a.chunin.scores[1] = 0; a.chunin.stage = 1; }
  else { a.chunin.scores[2] = 0; a.chunin.stage = 2; }
  C().aSave(); BTL.over = true;
  logAdd("You are pulled from the floor. The exam can be retaken.", "bad");
}

/* ---------- CSS ---------- */
const SQCSS = `
.sqadOv{position:fixed;inset:0;z-index:9100;display:flex;align-items:center;justify-content:center;background:rgba(2,5,12,.82);font-family:"Segoe UI",system-ui,sans-serif;color:#e8f2ff}
.sqadCard{width:min(760px,94vw);max-height:88vh;display:flex;flex-direction:column;background:linear-gradient(160deg,rgba(9,15,32,.98),rgba(6,10,24,.98));border:1px solid rgba(70,183,255,.45);border-radius:14px;box-shadow:0 18px 60px rgba(0,0,0,.6);overflow:hidden}
.sqadHead{display:flex;align-items:center;gap:12px;padding:13px 18px;border-bottom:1px solid rgba(70,183,255,.3);font-weight:900;letter-spacing:.1em;text-transform:uppercase;color:#a8e4ff}
.sqadX{all:unset;cursor:pointer;margin-left:auto;color:#a8e4ff;font-size:1.05rem;padding:2px 10px;border:1px solid rgba(70,183,255,.35);border-radius:8px}
.sqadBody{padding:14px 18px 18px;overflow:auto}
.sqadBars{display:flex;flex-direction:column;gap:5px;margin-bottom:8px}
.sqadBar{display:grid;grid-template-columns:150px 1fr 92px;gap:8px;align-items:center;font-size:.78rem}
.sqadBarL{color:#8fb8d8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sqadBarT{height:10px;border-radius:6px;background:rgba(255,255,255,.08);overflow:hidden}
.sqadBarF{height:100%;border-radius:6px;transition:width .25s}
.sqadBarF.hp{background:linear-gradient(90deg,#3ecf6f,#7ef29a)}
.sqadBarF.ck{background:linear-gradient(90deg,#46b7ff,#9fdcff)}
.sqadBarF.en{background:linear-gradient(90deg,#e05a5a,#f29a8a)}
.sqadBarF.down{background:#555}
.sqadBarV{color:#cfe6ff;text-align:right;font-variant-numeric:tabular-nums}
.sqadSep{height:1px;background:rgba(70,183,255,.18);margin:8px 0}
.sqadLog{max-height:190px;overflow:auto;margin:10px 0;font-size:.82rem;line-height:1.55;border:1px solid rgba(70,183,255,.2);border-radius:9px;padding:8px 10px;background:rgba(3,7,16,.6)}
.sqadLog .good{color:#8ef2b8}.sqadLog .bad{color:#ff9a9a}.sqadLog .dim{color:#8fb8d8}
.sqadRow{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}
.sqadBtn{all:unset;cursor:pointer;font-size:.74rem;font-weight:800;letter-spacing:.06em;text-transform:uppercase;padding:9px 14px;border-radius:9px;border:1px solid rgba(70,183,255,.5);background:rgba(70,183,255,.12);color:#cfeaff}
.sqadBtn:hover{background:rgba(70,183,255,.22)}
.sqadBtn.primary{background:#46b7ff;color:#04121f;border-color:#46b7ff}
.sqadBtn.primary:hover{filter:brightness(1.12)}
.sqadBtn.ghost{background:transparent;color:#8fb8d8}
.sqadBtn[disabled]{opacity:.4;cursor:default}
.sqadIntro h4{margin:0 0 6px;font-size:.95rem;color:#a8e4ff}
.sqadIntro p{margin:0 0 8px;font-size:.85rem;color:#cfe6ff;line-height:1.5}
.sqadMuted{color:#8fb8d8;font-size:.78rem}
.sqadOpts{display:flex;flex-direction:column;gap:7px}
.sqadOpt{all:unset;cursor:pointer;font-size:.85rem;padding:10px 12px;border:1px solid rgba(70,183,255,.35);border-radius:9px;background:rgba(70,183,255,.07)}
.sqadOpt:hover{background:rgba(70,183,255,.18)}
.sqadCard2{border:1px solid rgba(70,183,255,.3);border-radius:11px;padding:11px 13px;background:rgba(9,15,32,.55);margin-bottom:10px}
.sqadCard2 h4{margin:0 0 7px;font-size:.88rem;color:#a8e4ff;display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.sqadPill{font-size:.68rem;font-weight:800;letter-spacing:.05em;text-transform:uppercase;padding:3px 8px;border-radius:999px;border:1px solid rgba(70,183,255,.4);color:#a8e4ff}
.sqadPill.nat{border-color:rgba(255,255,255,.25)}
.sqadStat{display:flex;justify-content:space-between;font-size:.8rem;padding:2px 0;color:#cfe6ff}
.sqadStat b{color:#fff}
.sqadBond{height:8px;border-radius:5px;background:rgba(255,255,255,.08);overflow:hidden;margin:5px 0 2px}
.sqadBondF{height:100%;background:linear-gradient(90deg,#e0a23e,#f2cf7e)}
.sqadRank{display:inline-flex;align-items:center;justify-content:center;min-width:30px;height:30px;border-radius:9px;font-weight:900;border:1px solid rgba(70,183,255,.45);color:#a8e4ff;margin-right:8px}
.sqadRank.lock{opacity:.4}
.sqadMiss{display:flex;gap:10px;align-items:flex-start;justify-content:space-between}
.sqadMiss h5{margin:0 0 3px;font-size:.85rem;color:#fff}
.sqadMiss p{margin:0;font-size:.78rem;color:#8fb8d8;line-height:1.45}
.sqadMem{font-size:.75rem;color:#8fb8d8;font-style:italic;margin-top:6px}

.sqHud{position:fixed;left:12px;bottom:14px;z-index:85;width:196px;padding:8px 10px;border-radius:12px;background:rgba(12,15,26,.86);border:1px solid rgba(159,227,255,.26);color:#eef2ff;font:12px/1.25 system-ui,-apple-system,sans-serif;pointer-events:auto;box-shadow:0 8px 24px rgba(0,0,0,.45)}
.touchUi .sqHud{left:10px;bottom:auto;top:64px;width:176px}
.sqHudTop{display:flex;align-items:center;gap:4px;margin-bottom:6px}
.sqHudTop b{font-size:11px;letter-spacing:.04em;color:#ffd97a;flex:1}
.sqHudBtns{display:flex;gap:3px}
.sqHBtn{border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.07);color:#fff;border-radius:6px;padding:2px 5px;font-size:11px;cursor:pointer;line-height:1.2}
.sqHBtn.on{background:#2d6cdf;border-color:#7fb2ff}
.sqHBtn.red{background:rgba(195,46,56,.45);border-color:rgba(255,110,120,.5)}
.sqHudList{display:flex;flex-direction:column;gap:5px}
.sqHudRow{display:flex;flex-direction:column;gap:2px}
.sqHudName{display:flex;justify-content:space-between;font-size:11px}
.sqHudName i{font-style:normal;opacity:.7;font-size:10px}
.sqHudBar{height:5px;border-radius:4px;background:rgba(255,255,255,.12);overflow:hidden}
.sqHudBarF{height:100%;background:linear-gradient(90deg,#39c96e,#7ef7a8);transition:width .25s}
.sqHudBarF.dn{background:#e04850}
.sqHudMiss{display:flex;align-items:center;gap:4px;padding:4px 6px;margin-bottom:3px;border-radius:7px;background:rgba(255,190,90,.14);border:1px solid rgba(255,190,90,.35);font-size:10.5px;color:#ffe2a8}
.sqHudMiss span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
`;
function injectCss() {
  if (!$q("#sqadCss")) { const st = document.createElement("style"); st.id = "sqadCss"; st.textContent = SQCSS; document.head.append(st); }
}

/* ---------- squad tab render ---------- */
export function render(body) {
  injectCss();
  const c = C(); if (!c || !body) return;
  const a = c.acdOf();
  body.textContent = "";
  if (!a.exam.passed && !a.squad.generated) {
    body.append(hh("div", { class: "p1title" }, "🤝 Your squad"),
      hh("div", { class: "p1card" },
        hh("p", {}, "Graduate the academy exam to be assigned your three-man squad — or form your field squad right now to fight alongside you in 3D."),
        hh("div", { class: "sqadRow", style: { marginTop: "8px" } },
          hh("button", { class: "sqadBtn primary", onclick: () => { genSquad(a); c.aSave(); toast("🤝 " + a.squad.number + " formed!"); render(body); } }, "🤝 Form AI Squad Now"))));
    return;
  }
  if (!a.squad.generated) { genSquad(a); toast("🤝 " + a.squad.number + " assigned - meet your squad."); }
  a.missions = a.missions || { board: [], refreshedAt: 0, done: 0, best: "" };
  ensureBoard(a);
  const sq = a.squad;
  const refreshTab = () => { render(body); };
  body.append(hh("div", { class: "p1title" }, "🤝 " + sq.number + " · Live 3D Field Squad"));
  const topGrid = hh("div", { class: "sqadTopGrid" },
    hh("div", { class: "p1card" },
      hh("h4", {}, AI.deployed ? "🟢 Deployed in World (" + AI.units.length + " active)" : "⚪ Standing By at Village"),
      hh("p", {}, "Spawns your squad in 3D to follow in formation, fight with elemental jutsu, and heal you in combat."),
      hh("div", { class: "sqadRow", style: { marginTop: "8px", flexWrap: "wrap" } },
        AI.deployed
          ? hh("button", { class: "sqadBtn ghost", onclick: () => { recallWorld(); refreshTab(); } }, "🏠 Recall Squad")
          : hh("button", { class: "sqadBtn primary", onclick: () => { deployWorld(); closeMenusFor3D(); } }, "⚔️ Deploy Squad in 3D"),
        hh("button", { class: "sqadBtn", onclick: () => { AI.includeSensei = !AI.includeSensei; if (AI.deployed) deployWorld({ includeSensei: AI.includeSensei }); refreshTab(); } }, AI.includeSensei ? "🥷 Sensei: ON" : "🥷 Sensei: OFF"),
        hh("button", { class: "sqadBtn", onclick: () => {
          const order = ["auto", "blocky", "mesh"];
          AI.modelStyle = order[(order.indexOf(AI.modelStyle) + 1) % order.length];
          if (a && a.squad) { a.squad.modelStyle = AI.modelStyle; c.aSave(); }
          if (AI.deployed) deployWorld();
          refreshTab();
        } }, "🧍 Model: " + (AI.modelStyle === "mesh" ? "3D Mesh" : AI.modelStyle === "blocky" ? "Blocky" : "Match Me"))),
      AI.deployed ? hh("div", { class: "sqadRow", style: { marginTop: "6px" } },
        hh("button", { class: "sqadBtn" + (AI.mode === "attack" ? " primary" : ""), onclick: () => { setMode("attack"); refreshTab(); } }, "⚔️ Attack"),
        hh("button", { class: "sqadBtn" + (AI.mode === "guard" ? " primary" : ""), onclick: () => { setMode("guard"); refreshTab(); } }, "🛡 Guard"),
        hh("button", { class: "sqadBtn" + (AI.mode === "hold" ? " primary" : ""), onclick: () => { setMode("hold"); refreshTab(); } }, "✋ Hold")) : null),
    hh("div", { class: "p1card" },
      hh("h4", {}, "Squad Bond · " + avgBond(a) + " / 100"),
      hh("div", { class: "sqadBond" }, hh("div", { class: "sqadBondF", style: { width: avgBond(a) + "%" } })),
      hh("p", {}, "Bonds grow in live combat & missions, unlocking higher-rank postings and sharper teamwork.")));
  body.append(topGrid);

  body.append(hh("div", { class: "p1title" }, "👥 Roster"));
  const rosterGrid = hh("div", { class: "sqadGrid" });
  for (const m of sq.members) {
    const need = memberXpNeed(m);
    rosterGrid.append(hh("div", { class: "sqadCard2" },
      hh("h4", {}, m.name,
        hh("span", { class: "sqadPill" }, m.archetype),
        hh("span", { class: "sqadPill nat" }, (c.NATURE_ICON[m.nature] || "🌀") + " " + (c.NATURE_NAME[m.nature] || m.nature)),
        hh("span", { class: "sqadPill" }, "clan " + m.clan)),
      hh("div", { class: "sqadStat" }, hh("span", {}, "Level"), hh("b", {}, String(m.level || 1))),
      hh("div", { class: "sqadStat" }, hh("span", {}, "XP"), hh("b", {}, (m.xp || 0) + " / " + need)),
      hh("div", { class: "sqadStat" }, hh("span", {}, "Bond"), hh("b", {}, (m.bond || 0) + " / 100")),
      hh("div", { class: "sqadBond" }, hh("div", { class: "sqadBondF", style: { width: (m.bond || 0) + "%" } })),
      hh("p", {}, m.blurb || ""),
      m.memories && m.memories.length ? hh("p", { class: "sqadMem" }, "“" + m.memories[m.memories.length - 1] + "”") : null));
  }
  if (sq.sensei) rosterGrid.append(hh("div", { class: "sqadCard2" },
    hh("h4", {}, "🥷 " + sq.sensei.name + " (sensei)",
      hh("span", { class: "sqadPill nat" }, (c.NATURE_ICON[sq.sensei.nature] || "🌀") + " " + (c.NATURE_NAME[sq.sensei.nature] || ""))),
    hh("div", { class: "sqadStat" }, hh("span", {}, "Level"), hh("b", {}, String(sq.sensei.level || 1))),
    hh("div", { class: "sqadStat" }, hh("span", {}, "Bond"), hh("b", {}, (sq.sensei.bond || 0) + " / 100")),
    hh("p", {}, sq.sensei.personality || "")));
  body.append(rosterGrid);

  /* mission board */
  const b = avgBond(a), lv = pLv();
  body.append(hh("div", { class: "p1title" }, "📜 Mission Board"));
  const missGrid = hh("div", { class: "sqadMissGrid" });
  for (const def of RANK_DEF) {
    const open = b >= def.minBond && lv >= def.minLv;
    const list = (a.missions.board || []).filter(x => x.rank === def.rank);
    if (!open && !list.length) {
      missGrid.append(hh("div", { class: "sqadCard2" },
        hh("h4", {}, hh("span", { class: "sqadRank lock" }, def.rank), def.tag),
        hh("p", {}, "Locked — needs bond " + def.minBond + (def.minLv > 1 ? " and level " + def.minLv : "") + ".")));
      continue;
    }
    for (const m of list) {
      missGrid.append(hh("div", { class: "sqadCard2" },
        hh("div", { class: "sqadMiss" },
          hh("div", {},
            hh("h5", {}, hh("span", { class: "sqadRank" }, def.rank), m.title),
            hh("p", {}, def.tag + " · " + m.enemies.length + " foe" + (m.enemies.length > 1 ? "s" : "") + " · " + fmtN(m.ryo) + " ryo · +" + m.xp + " XP")),
          hh("button", { class: "sqadBtn primary", onclick: () => startMission(m, a) }, "Deploy"))));
    }
  }
  if (!(a.missions.board || []).length) missGrid.append(hh("div", { class: "sqadCard2" }, hh("p", {}, "Board is clear. New postings arrive in the morning."),
    hh("button", { class: "sqadBtn", style: { marginTop: "8px" }, onclick: () => { a.missions.refreshedAt = 0; ensureBoard(a); render(body); } }, "Request postings")));
  body.append(missGrid);

  /* chunin exams */
  body.append(hh("div", { class: "p1title" }, "🏆 Chunin exams"));
  body.append(hh("div", { class: "sqadCard2" },
    a.chunin.passed
      ? hh("div", {}, hh("h4", {}, "🏆 Chunin - passed"), hh("p", {}, "Vest earned " + new Date(a.chunin.passedAt || Date.now()).toLocaleDateString() + ". Jonin opens at level 10."))
      : hh("div", {},
          hh("h4", {}, pLv() >= 6 ? "🏆 Open to you" : "🏆 Opens at level 6"),
          hh("p", {}, pLv() >= 6 ? "Three stages: written gauntlet, survival round, and the proctor's bout. Pass all three and wear the vest." : "The chunin exams open at level 6. Keep taking missions."),
          pLv() >= 6 ? hh("button", { class: "sqadBtn primary", style: { marginTop: "8px" }, onclick: chuninOpen }, "Enter the exams") : null)));
}

/* ---------- diploma hook: meet your squad ---------- */
export function meetSquad() {
  injectCss();
  const c = C(); if (!c) return;
  const a = c.acdOf();
  if (!a.exam.passed) { toast("Finish the graduation exam first."); return; }
  if (!a.squad.generated) genSquad(a);
  const sq = a.squad;
  let ov = $q("#sqadMeet"); if (ov) ov.remove();
  ov = hh("div", { id: "sqadMeet", class: "sqadOv", role: "dialog", "aria-label": "Squad assignment" },
    hh("div", { class: "sqadCard" },
      hh("div", { class: "sqadHead" }, "🤝 " + sq.number, hh("span", { style: { marginLeft: "auto", fontSize: ".7rem", letterSpacing: ".08em" } }, "Squad assignment")),
      hh("div", { class: "sqadBody" },
        hh("div", { class: "sqadIntro" }, hh("h4", {}, "Your squad"), hh("p", {}, "The " + (c.VILLAGE_FULL[c.vid()] || "") + " council has placed you with two teammates and a sensei. Bonds grow on missions together.")),
        ...sq.members.map(m => hh("div", { class: "sqadCard2" },
          hh("h4", {}, m.name, hh("span", { class: "sqadPill" }, m.archetype), hh("span", { class: "sqadPill nat" }, (c.NATURE_ICON[m.nature] || "") + " " + (c.NATURE_NAME[m.nature] || ""))),
          hh("p", {}, m.blurb || ""))),
        sq.sensei ? hh("div", { class: "sqadCard2" }, hh("h4", {}, "🥷 " + sq.sensei.name + " (sensei)"), hh("p", {}, sq.sensei.personality || "")) : null,
        hh("div", { class: "sqadRow" }, hh("button", { class: "sqadBtn primary", onclick: () => { ov.remove(); } }, "Ready to work")))));
  document.body.append(ov);
}


/* ============================================================
   REAL-TIME 3D AI SQUAD ENGINE (Shinobi Legacy: Remastered)
   Optimized for locked 60 FPS: shared GPU geometries/materials,
   single RAF loop, zero per-shot allocations, throttled target
   scans, in-place HUD updates, and valid projectile hooks.
   ============================================================ */
const NAT_COLOR = {
  fire: 0xff5a20, wind: 0x58e0c8, lightning: 0x58b8ff, earth: 0xc29252, water: 0x3b8cff
};
const VILLAGE_VEST = {
  leaf: "#2d5a34", sand: "#9e8158", mist: "#314968", cloud: "#6b7384", stone: "#7c3f34"
};
const AI = {
  deployed: false,
  includeSensei: false,
  modelStyle: "auto", // "auto" | "blocky" | "mesh"
  mode: "attack", // "attack" | "guard" | "hold"
  units: [],
  fx: [],         // pooled/tracked lightweight puffs & rings driven by single loop
  raf: 0,
  lastT: 0,
  sceneRef: null,
  gameRef: null,
  killCredit: 0,
  hudEl: null,
  hudRows: [],
  hudMissEl: null,
  hudMissSpan: null,
  hudTick: 0,
  holdPos: null,
  mission: null,
  cache: null,    // shared geometries & materials (zero per-shot GPU alloc)
};

function getDeps() {
  try { return typeof globalThis.slCk === "function" ? globalThis.slCk() : null; } catch { return null; }
}
function getGame() {
  return AI.gameRef || (window.SL && window.SL.game) || window.__SL2game || null;
}

function getCache(D) {
  if (AI.cache || !D || !D.T3) return AI.cache;
  const T = D.T3;
  const natMat = {};
  for (const [k, col] of Object.entries(NAT_COLOR)) {
    natMat[k] = new T.MeshBasicMaterial({ color: col });
  }
  AI.cache = {
    projGeo: new T.SphereGeometry(0.28, 7, 5),
    puffGeo: new T.SphereGeometry(0.45, 6, 5),
    ringGeo: new T.RingGeometry(0.45, 0.75, 16),
    natMat,
  };
  return AI.cache;
}

function smokePuff(D, scene, x, y, z, col = 0xdce4ee) {
  try {
    const C3 = getCache(D);
    if (!C3 || !scene || AI.fx.length > 16) return;
    const mat = new D.T3.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.65, depthWrite: false });
    const m = new D.T3.Mesh(C3.puffGeo, mat);
    m.position.set(x, y + 0.7, z);
    scene.add(m);
    AI.fx.push({ kind: "puff", mesh: m, mat, scene, y0: y + 0.7, t: 0, dur: 0.38 });
  } catch {}
}

function healRing(D, scene, x, y, z) {
  try {
    const C3 = getCache(D);
    if (!C3 || !scene || AI.fx.length > 16) return;
    const mat = new D.T3.MeshBasicMaterial({ color: 0x4ef08a, transparent: true, opacity: 0.8, side: D.T3.DoubleSide, depthWrite: false });
    const ring = new D.T3.Mesh(C3.ringGeo, mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, y + 0.15, z);
    scene.add(ring);
    AI.fx.push({ kind: "ring", mesh: ring, mat, scene, y0: y + 0.15, t: 0, dur: 0.55 });
  } catch {}
}

function stepFx(dt) {
  for (let i = AI.fx.length - 1; i >= 0; i--) {
    const f = AI.fx[i];
    f.t += dt;
    const p = f.t / f.dur;
    if (p >= 1) {
      try { f.scene.remove(f.mesh); f.mat.dispose(); } catch {}
      AI.fx.splice(i, 1);
      continue;
    }
    if (f.kind === "puff") {
      f.mesh.scale.setScalar(1 + p * 1.5);
      f.mesh.position.y = f.y0 + p * 0.55;
      f.mat.opacity = 0.65 * (1 - p);
    } else {
      f.mesh.scale.setScalar(1 + p * 2.2);
      f.mesh.position.y = f.y0 + p * 1.0;
      f.mat.opacity = 0.8 * (1 - p);
    }
  }
}

function resolveModelStyle(game) {
  if (AI.modelStyle === "blocky" || AI.modelStyle === "mesh") return AI.modelStyle;
  const ps = game && game.profile && game.profile.ap && game.profile.ap.style;
  return ps === "mesh" ? "mesh" : "blocky";
}

function buildUnitAp(member, vid, isSensei, style) {
  const ap = (member && member.appearance) || {};
  const hairStyle = ap.sex === "F"
    ? (["long", "ponytail", "swept", "short"][(member.name.length) % 4])
    : (["spiky", "short", "swept", "bandana"][(member.name.length) % 4]);
  return {
    body: ap.sex === "F" ? "female" : "male",
    style: style || "blocky",
    build: isSensei ? "broad" : (member.archetype === "Brawler" ? "broad" : "normal"),
    hairstyle: hairStyle,
    hair: ap.hair || "#1b1b24",
    skin: ap.skin || "#e6c3a1",
    eyes: "#1d2230",
    outfit: isSensei ? (VILLAGE_VEST[vid] || "#2d5a34") : (member.archetype === "Medic" ? "#2d6a5a" : member.archetype === "Brawler" ? "#5a2b2b" : "#253048"),
    village: vid || "leaf",
    headband: ap.headband || "forehead",
  };
}

function spawnUnits(game) {
  clearUnits(false);
  const D = getDeps();
  const c = C();
  if (!D || !D.buildCharacter || !game || !game.scene || !game.player) return false;
  const a = c ? c.acdOf() : null;
  if (!a) return false;
  if (!a.squad || !a.squad.generated) genSquad(a);
  const vid = (c && c.vid()) || game.villageId || "leaf";
  const roster = [...(a.squad.members || [])];
  if (AI.includeSensei && a.squad.sensei) roster.push({ ...a.squad.sensei, _sensei: true, archetype: "Jonin" });
  if (!roster.length) return false;

  const pl = game.player;
  const yaw = pl.yaw || 0;
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  const rx = Math.cos(yaw), rz = -Math.sin(yaw);
  const slots = [
    { side: -2.4, back: -2.2 },
    { side: 2.4, back: -2.2 },
    { side: 0, back: -3.6 },
  ];

  AI.sceneRef = game.scene;
  AI.gameRef = game;

  roster.forEach((m, idx) => {
    const isSensei = !!m._sensei;
    const mStyle = resolveModelStyle(game);
    const ap = buildUnitAp(m, vid, isSensei, mStyle);
    // Use npc:true for blocky (enables blockyLite 60fps geometry); omit npc for mesh so g3d.applyBody loads 3D anime mesh
    const rig = D.buildCharacter(ap, { outline: false, npc: mStyle === "blocky", cloak: isSensei ? "#1e2430" : null, scale: isSensei ? 1.06 : 0.98 });
    const sl = slots[idx] || { side: (idx - 1) * 2.4, back: -2.8 };
    const sx = pl.pos.x + rx * sl.side + fx * sl.back;
    const sz = pl.pos.z + rz * sl.side + fz * sl.back;
    const sy = typeof D.groundAt === "function" ? D.groundAt(sx, sz) : (pl.pos.y || 0);
    rig.root.position.set(sx, sy, sz);
    rig.root.rotation.y = yaw;
    game.scene.add(rig.root);

    try {
      const icon = isSensei ? "🥷" : m.archetype === "Medic" ? "💚" : m.archetype === "Brawler" ? "👊" : m.archetype === "Duelist" ? "⚔️" : "🌀";
      const tag = D.textSprite(icon + " " + m.name.split(" ")[0] + " · Lv " + (m.level || 1), { color: isSensei ? "#ffd97a" : "#9fe3ff", size: 22 });
      tag.position.y = isSensei ? 2.25 : 2.1;
      rig.root.add(tag);
    } catch {}

    smokePuff(D, game.scene, sx, sy, sz);

    const lv = Math.max(1, m.level || pLv());
    const maxHp = Math.round((isSensei ? 180 : 120) + lv * (isSensei ? 22 : 16));
    AI.units.push({
      id: m.id || ("sq_" + idx),
      ref: m,
      isSensei,
      name: m.name,
      archetype: m.archetype || (isSensei ? "Jonin" : "Duelist"),
      nature: m.nature || "fire",
      lv,
      rig,
      pos: new D.T3.Vector3(sx, sy, sz),
      yaw,
      slot: sl,
      hp: maxHp,
      maxHp,
      downT: 0,
      atkCd: 0.4 + idx * 0.25,
      jutsuCd: 2.5 + idx * 1.1,
      healCd: 2.0,
      scanCd: idx * 0.08,
      swingT: 0,
      castT: 0,
      phase: idx * 2.1,
      speed: 0,
      state: "Following",
      target: null,
    });
  });

  if (AI.mode === "hold") AI.holdPos = { x: pl.pos.x, z: pl.pos.z };
  renderSquadHud();
  startLoop();
  return true;
}

function clearUnits(withSmoke = true) {
  const D = getDeps();
  for (const u of AI.units) {
    try {
      if (withSmoke && D && u.rig && u.rig.root && u.rig.root.parent) {
        smokePuff(D, u.rig.root.parent, u.pos.x, u.pos.y, u.pos.z);
      }
      if (u.rig && u.rig.root && u.rig.root.parent) u.rig.root.parent.remove(u.rig.root);
    } catch {}
  }
  AI.units = [];
  if (!AI.deployed) {
    if (AI.raf) { cancelAnimationFrame(AI.raf); AI.raf = 0; }
    for (const f of AI.fx) { try { f.scene.remove(f.mesh); f.mat.dispose(); } catch {} }
    AI.fx = [];
    if (AI.hudEl) { AI.hudEl.remove(); AI.hudEl = null; AI.hudRows = []; AI.hudMissEl = null; AI.hudMissSpan = null; }
  }
}

function pickWorldEnemy(u, game, pl) {
  const list = game.enemies;
  if (!list || !list.length) return null;
  const maxDist = AI.mode === "guard" ? 12 : AI.mode === "hold" ? 16 : 26;
  const anchor = AI.mode === "hold" && AI.holdPos ? AI.holdPos : pl.pos;
  let best = null, bestScore = 1e9;
  for (let i = 0; i < list.length; i++) {
    const e = list[i];
    if (!e || e.dead || e.isDummy || !e.pos || !(e.hp > 0)) continue;
    const dp = Math.hypot(e.pos.x - anchor.x, e.pos.z - anchor.z);
    if (dp > maxDist) continue;
    const du = Math.hypot(e.pos.x - u.pos.x, e.pos.z - u.pos.z);
    const hurtBonus = ((typeof e.maxHp === "number" && e.hp < e.maxHp) ? -6 : 0) + (e._sqMissionId ? -12 : 0);
    const score = dp * 0.65 + du * 0.35 + hurtBonus;
    if (score < bestScore) { bestScore = score; best = e; }
  }
  return best;
}

function fireSquadJutsu(D, game, u, target) {
  try {
    const C3 = getCache(D);
    if (!C3) return;
    const dir = new D.T3.Vector3(target.pos.x - u.pos.x, (target.pos.y + 1.0) - (u.pos.y + 1.3), target.pos.z - u.pos.z);
    if (dir.lengthSq() < 0.001) dir.set(Math.sin(u.yaw), 0, Math.cos(u.yaw));
    dir.normalize();
    const mat = C3.natMat[u.nature] || C3.natMat.fire;
    const orb = new D.T3.Mesh(C3.projGeo, mat);
    const startPos = new D.T3.Vector3(u.pos.x + dir.x * 0.7, u.pos.y + 1.3, u.pos.z + dir.z * 0.7);
    const baseDmg = Math.round((10 + u.lv * 2.8) * (u.isSensei ? 1.45 : u.archetype === "Tactician" ? 1.25 : 1.05));
    // IMPORTANT: never pass a non-function to `trail` (combat.js invokes pr.trail(pr, dt) if truthy!)
    D.spawnProjectile(game, {
      pos: startPos,
      vel: dir.clone().multiplyScalar(22),
      team: "player",
      dmg: baseDmg,
      radius: 0.55,
      life: 1.3,
      mesh: orb,
      from: game.player,
      knock: 5,
      onHit: (pr, e) => {
        pr.life = 0;
        if (e && !e.dead && D.applyHit) {
          D.applyHit(game, e, { dmg: baseDmg, from: game.player, kind: "jutsu", knock: 5 });
          if (e.dead || e.hp <= 0) onSquadAssistKill();
        }
      }
    });
    if (D.sfx && D.sfx.fire) try { D.sfx.fire(); } catch {}
  } catch {}
}

function onSquadAssistKill() {
  AI.killCredit++;
  if (AI.killCredit < 3) return;
  AI.killCredit = 0;
  try {
    const c = C(); if (!c) return;
    const a = c.acdOf(); if (!a || !a.squad || !a.squad.members) return;
    for (const m of a.squad.members) {
      m.xp = (m.xp || 0) + 18;
      const need = memberXpNeed(m);
      if (m.xp >= need) { m.xp -= need; m.level = (m.level || 1) + 1; toast("⬆ " + m.name + " reached Lv " + m.level + "!"); }
      m.bond = Math.min(100, (m.bond || 0) + 1);
    }
    if (a.squad.sensei && AI.includeSensei) a.squad.sensei.bond = Math.min(100, (a.squad.sensei.bond || 0) + 1);
    c.aSave();
  } catch {}
}

function animateUnit(u, dt, moving) {
  const pts = u.rig && u.rig.parts;
  const body = u.rig && u.rig.body;
  if (!pts) return;
  if (u.downT > 0) {
    if (body) { body.position.y = -0.35; body.rotation.x = 0.25; }
    if (pts.legL && pts.legL.hp) pts.legL.hp.rotation.x = -1.1;
    if (pts.legR && pts.legR.hp) pts.legR.hp.rotation.x = 0.5;
    if (pts.armL && pts.armL.sh) pts.armL.sh.rotation.x = -0.4;
    if (pts.armR && pts.armR.sh) pts.armR.sh.rotation.x = -0.4;
    if (pts.kunai) pts.kunai.visible = false;
    return;
  }
  u.phase += dt * (moving ? (u.speed > 7 ? 12 : 8.5) : 2.2);
  const sw = moving ? Math.sin(u.phase) : 0;
  const bob = moving ? Math.abs(Math.cos(u.phase)) * 0.08 : Math.sin(u.phase) * 0.025;
  if (pts.hairPhys) {
    const spN = moving ? Math.min(1, u.speed / 9) : 0;
    pts.hairPhys.rotation.x = -0.02 - spN * 0.14 + Math.sin(u.phase) * spN * 0.04;
    pts.hairPhys.rotation.z = Math.cos(u.phase * 0.6) * (0.02 + spN * 0.035);
  }
  if (pts.hairTail) {
    const spN = moving ? Math.min(1, u.speed / 9) : 0;
    pts.hairTail.rotation.x = 0.08 + spN * 0.42 + Math.sin(u.phase) * spN * 0.12;
    pts.hairTail.rotation.z = Math.sin(u.phase * 0.7) * (0.04 + spN * 0.14);
  }
  if (body) {
    body.position.y = bob;
    body.rotation.x = moving && u.speed > 7 ? 0.18 : 0;
    body.rotation.y = 0;
  }
  if (pts.legL && pts.legL.hp) {
    pts.legL.hp.rotation.x = sw * 0.72;
    if (pts.legL.kn) pts.legL.kn.rotation.x = Math.max(0, -sw) * 0.55;
  }
  if (pts.legR && pts.legR.hp) {
    pts.legR.hp.rotation.x = -sw * 0.72;
    if (pts.legR.kn) pts.legR.kn.rotation.x = Math.max(0, sw) * 0.55;
  }
  if (u.castT > 0) {
    if (pts.armL && pts.armL.sh) { pts.armL.sh.rotation.x = -1.25; pts.armL.sh.rotation.z = -0.25; }
    if (pts.armR && pts.armR.sh) { pts.armR.sh.rotation.x = -1.25; pts.armR.sh.rotation.z = 0.25; }
    if (pts.kunai) pts.kunai.visible = false;
  } else if (u.swingT > 0) {
    const p = 1 - Math.min(1, u.swingT / 0.28);
    if (pts.armR && pts.armR.sh) { pts.armR.sh.rotation.x = -2.0 + p * 2.4; pts.armR.sh.rotation.z = 0.2; }
    if (pts.armL && pts.armL.sh) { pts.armL.sh.rotation.x = 0.35; pts.armL.sh.rotation.z = -0.15; }
    if (body) body.rotation.y = (0.5 - p) * 0.55;
    if (pts.kunai) pts.kunai.visible = true;
  } else {
    if (pts.armL && pts.armL.sh) { pts.armL.sh.rotation.x = -sw * 0.65; pts.armL.sh.rotation.z = 0; }
    if (pts.armR && pts.armR.sh) { pts.armR.sh.rotation.x = sw * 0.65; pts.armR.sh.rotation.z = 0; }
    if (pts.kunai) pts.kunai.visible = false;
  }
}

function stepWorld(dt) {
  if (AI.fx.length) stepFx(dt);
  if (!AI.deployed) return;
  const game = getGame();
  const D = getDeps();
  if (!game || !D || !game.player || !game.scene) return;
  if (!(window.SL && window.SL.playing)) return;

  if (AI.sceneRef !== game.scene || !AI.units.length) {
    spawnUnits(game);
    return;
  }

  const pl = game.player;
  const pyaw = pl.yaw || 0;
  const fx = Math.sin(pyaw), fz = Math.cos(pyaw);
  const rx = Math.cos(pyaw), rz = -Math.sin(pyaw);

  for (let i = 0; i < AI.units.length; i++) {
    const u = AI.units[i];
    u.atkCd = Math.max(0, u.atkCd - dt);
    u.jutsuCd = Math.max(0, u.jutsuCd - dt);
    u.healCd = Math.max(0, u.healCd - dt);
    u.swingT = Math.max(0, u.swingT - dt);
    u.castT = Math.max(0, u.castT - dt);
    u.scanCd -= dt;

    if (u.downT > 0) {
      u.downT -= dt;
      u.state = "Recovering";
      if (u.downT <= 0) {
        u.hp = Math.round(u.maxHp * 0.65);
        smokePuff(D, game.scene, u.pos.x, u.pos.y, u.pos.z, 0x7df2a8);
      }
      animateUnit(u, dt, false);
      continue;
    }

    if (u.hp < u.maxHp) u.hp = Math.min(u.maxHp, u.hp + dt * 1.8);

    const base = AI.mode === "hold" && AI.holdPos ? AI.holdPos : pl.pos;
    const wantX = base.x + rx * u.slot.side + fx * u.slot.back;
    const wantZ = base.z + rz * u.slot.side + fz * u.slot.back;

    const distToPl = Math.hypot(pl.pos.x - u.pos.x, pl.pos.z - u.pos.z);
    if (AI.mode !== "hold" && distToPl > 38) {
      u.pos.x = wantX; u.pos.z = wantZ;
      u.pos.y = typeof D.groundAt === "function" ? D.groundAt(wantX, wantZ) : (pl.pos.y || 0);
      u.rig.root.position.copy(u.pos);
      smokePuff(D, game.scene, u.pos.x, u.pos.y, u.pos.z);
      continue;
    }

    if ((u.archetype === "Medic" || u.archetype === "Support") && u.healCd <= 0) {
      const pMax = pl.maxHp || 100;
      const pLow = typeof pl.hp === "number" && pl.hp > 0 && pl.hp < pMax * 0.82;
      const hurtMate = AI.units.find(o => o !== u && o.downT <= 0 && o.hp < o.maxHp * 0.72);
      if (pLow && distToPl < 18) {
        const amt = Math.round(14 + u.lv * 3.5);
        pl.hp = Math.min(pMax, pl.hp + amt);
        u.healCd = u.archetype === "Medic" ? 5.5 : 8.5;
        u.castT = 0.55;
        u.state = "Healing";
        healRing(D, game.scene, pl.pos.x, pl.pos.y, pl.pos.z);
      } else if (hurtMate) {
        const amt = Math.round(18 + u.lv * 4);
        hurtMate.hp = Math.min(hurtMate.maxHp, hurtMate.hp + amt);
        u.healCd = 6.0;
        u.castT = 0.5;
        u.state = "Healing";
        healRing(D, game.scene, hurtMate.pos.x, hurtMate.pos.y, hurtMate.pos.z);
      }
    }

    // Throttle enemy scan to 4 Hz (unless current target died)
    if (u.scanCd <= 0 || (u.target && (u.target.dead || !(u.target.hp > 0)))) {
      u.scanCd = 0.25;
      u.target = pickWorldEnemy(u, game, pl);
    }
    const enemy = u.target;

    let moveSpeed = distToPl > 9 ? 11.5 : 7.5;
    let moving = false;

    if (enemy && !enemy.dead && enemy.hp > 0) {
      const ex = enemy.pos.x, ez = enemy.pos.z;
      const dx = ex - u.pos.x, dz = ez - u.pos.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      const isRanged = u.archetype === "Tracker" || u.archetype === "Tactician" || u.archetype === "Medic";
      const desiredRange = isRanged ? 8.5 : 2.15;

      u.yaw = Math.atan2(dx, dz);
      u.state = "Fighting";

      if (dist < 2.5 && Math.random() < dt * 0.75) {
        const eDmg = Math.max(4, Math.round((enemy.level || 1) * 3.2));
        u.hp = Math.max(0, u.hp - eDmg);
        if (u.hp <= 0) { u.downT = 12; toast("⚠ " + u.name + " is down (recovering…)"); continue; }
      }

      if (dist > desiredRange + 0.5) {
        const sp = isRanged ? 7.8 : 9.6;
        u.pos.x += (dx / dist) * sp * dt;
        u.pos.z += (dz / dist) * sp * dt;
        u.speed = sp;
        moving = true;
      } else if (isRanged && dist < 4.2) {
        const sp = 5.0;
        u.pos.x -= (dx / dist) * sp * dt;
        u.pos.z -= (dz / dist) * sp * dt;
        u.speed = sp;
        moving = true;
      } else {
        u.speed = 0;
      }

      if (u.jutsuCd <= 0 && dist < 17) {
        u.jutsuCd = u.isSensei ? 4.2 : isRanged ? 4.5 : 6.2;
        u.castT = 0.42;
        fireSquadJutsu(D, game, u, enemy);
      } else if (u.atkCd <= 0 && dist <= (isRanged ? 9.5 : 2.85)) {
        u.atkCd = u.archetype === "Duelist" ? 0.85 : u.isSensei ? 0.9 : 1.15;
        u.swingT = 0.28;
        if (isRanged && dist > 3.2) {
          fireSquadJutsu(D, game, u, enemy);
        } else {
          const dmg = Math.round((7 + u.lv * 2.1) * (u.isSensei ? 1.4 : u.archetype === "Brawler" ? 1.3 : 1.0));
          const crit = u.archetype === "Duelist" && Math.random() < 0.28;
          if (D.applyHit) {
            D.applyHit(game, enemy, { dmg: crit ? Math.round(dmg * 1.45) : dmg, from: game.player, crit, kind: "melee", knock: u.archetype === "Brawler" ? 5 : 2.5 });
            if (enemy.dead || enemy.hp <= 0) onSquadAssistKill();
          }
          if (D.sfx && D.sfx.hit) try { D.sfx.hit(); } catch {}
        }
      }
    } else {
      u.state = AI.mode === "hold" ? "Holding" : "Following";
      const dx = wantX - u.pos.x, dz = wantZ - u.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.65) {
        const sp = Math.min(moveSpeed, Math.max(3.5, dist * 2.4));
        u.pos.x += (dx / dist) * sp * dt;
        u.pos.z += (dz / dist) * sp * dt;
        u.yaw = Math.atan2(dx, dz);
        u.speed = sp;
        moving = true;
      } else {
        u.speed = 0;
        u.yaw = pyaw;
      }
    }

    // Soft separation only while moving or crowded
    for (let j = 0; j < AI.units.length; j++) {
      if (i === j) continue;
      const o = AI.units[j];
      const sx = u.pos.x - o.pos.x, sz = u.pos.z - o.pos.z;
      const sd = Math.hypot(sx, sz);
      if (sd > 0.001 && sd < 1.35) {
        const push = (1.35 - sd) * 2.5 * dt;
        u.pos.x += (sx / sd) * push;
        u.pos.z += (sz / sd) * push;
        moving = true;
      }
    }
    const px = u.pos.x - pl.pos.x, pz = u.pos.z - pl.pos.z;
    const pd = Math.hypot(px, pz);
    if (pd > 0.001 && pd < 1.25) {
      const push = (1.25 - pd) * 2.5 * dt;
      u.pos.x += (px / pd) * push;
      u.pos.z += (pz / pd) * push;
      moving = true;
    }

    if (moving) {
      u.pos.y = typeof D.groundAt === "function" ? D.groundAt(u.pos.x, u.pos.z) : (pl.pos.y || 0);
      u.rig.root.position.copy(u.pos);
    }
    u.rig.root.rotation.y = u.yaw;
    animateUnit(u, dt, moving);
  }

  if (AI.mission && AI.mission.foes && AI.mission.foes.length) {
    let alive = 0;
    for (let k = 0; k < AI.mission.foes.length; k++) {
      const f = AI.mission.foes[k];
      if (f && !f.dead && f.hp > 0) alive++;
    }
    if (alive === 0) finishWorldMission(true);
  }
  AI.hudTick += dt;
  if (AI.hudTick >= 0.45) { AI.hudTick = 0; updateSquadHud(); }
}

function startLoop() {
  if (AI.raf) return;
  AI.lastT = performance.now();
  const loop = (now) => {
    if (!AI.deployed && !AI.fx.length) { AI.raf = 0; return; }
    const dt = Math.min(0.06, Math.max(0.001, (now - AI.lastT) / 1000));
    AI.lastT = now;
    try { stepWorld(dt); } catch (e) { console.warn("[squad3d]", e); }
    AI.raf = requestAnimationFrame(loop);
  };
  AI.raf = requestAnimationFrame(loop);
}

function renderSquadHud() {
  injectCss();
  if (AI.hudEl) AI.hudEl.remove();
  AI.hudRows = [];
  AI.hudMissEl = null;
  AI.hudMissSpan = null;
  if (!AI.deployed) return;

  const listEl = hh("div", { id: "sqHudList", class: "sqHudList" });
  const missSpan = hh("span", {});
  const missEl = hh("div", { class: "sqHudMiss", style: { display: "none" } },
    missSpan,
    hh("button", { class: "sqHBtn red", title: "Cancel squad mission", onclick: () => finishWorldMission(false) }, "✕"));
  listEl.append(missEl);
  AI.hudMissEl = missEl;
  AI.hudMissSpan = missSpan;

  for (const u of AI.units) {
    const stEl = hh("i", {}, u.state);
    const barF = hh("div", { class: "sqHudBarF", style: { width: "100%" } });
    const row = hh("div", { class: "sqHudRow" },
      hh("div", { class: "sqHudName" }, hh("span", {}, u.name.split(" ")[0]), stEl),
      hh("div", { class: "sqHudBar" }, barF));
    listEl.append(row);
    AI.hudRows.push({ u, stEl, barF, lastSt: "", lastPct: -1 });
  }

  const el = hh("div", { id: "sqHud", class: "sqHud" },
    hh("div", { class: "sqHudTop" },
      hh("b", {}, "🤝 AI Squad"),
      hh("div", { class: "sqHudBtns" },
        hh("button", { class: "sqHBtn" + (AI.mode === "attack" ? " on" : ""), title: "Attack nearby enemies", onclick: () => setMode("attack") }, "⚔️"),
        hh("button", { class: "sqHBtn" + (AI.mode === "guard" ? " on" : ""), title: "Guard close to you", onclick: () => setMode("guard") }, "🛡"),
        hh("button", { class: "sqHBtn" + (AI.mode === "hold" ? " on" : ""), title: "Hold position", onclick: () => setMode("hold") }, "✋"),
        hh("button", { class: "sqHBtn red", title: "Recall squad", onclick: () => recallWorld() }, "✕"))),
    listEl);
  document.body.append(el);
  AI.hudEl = el;
  updateSquadHud();
}

function updateSquadHud() {
  if (!AI.hudEl) return;
  if (AI.hudMissEl && AI.hudMissSpan) {
    if (AI.mission && AI.mission.mission) {
      let alive = 0;
      for (const f of (AI.mission.foes || [])) if (f && !f.dead && f.hp > 0) alive++;
      const done = Math.max(0, AI.mission.total - alive);
      const txt = "📜 " + AI.mission.mission.title + " (" + done + "/" + AI.mission.total + ")";
      if (AI.hudMissSpan.textContent !== txt) AI.hudMissSpan.textContent = txt;
      if (AI.hudMissEl.style.display !== "flex") AI.hudMissEl.style.display = "flex";
    } else if (AI.hudMissEl.style.display !== "none") {
      AI.hudMissEl.style.display = "none";
    }
  }
  for (const r of AI.hudRows) {
    const u = r.u;
    const st = u.downT > 0 ? "Down" : u.state;
    const pct = Math.max(0, Math.min(100, Math.round((u.hp / u.maxHp) * 100)));
    if (st !== r.lastSt) { r.stEl.textContent = st; r.lastSt = st; }
    if (pct !== r.lastPct) {
      r.barF.style.width = pct + "%";
      r.barF.className = "sqHudBarF" + (u.downT > 0 ? " dn" : "");
      r.lastPct = pct;
    }
  }
}

export function deployWorld(opts = {}) {
  const c = C();
  const a = c ? c.acdOf() : null;
  if (a) {
    if (!a.squad || !a.squad.generated) genSquad(a);
    if (typeof opts.includeSensei === "boolean") AI.includeSensei = opts.includeSensei;
    a.squad.deployed = true;
    a.squad.includeSensei = AI.includeSensei;
    a.squad.mode = AI.mode;
    c.aSave();
  }
  AI.deployed = true;
  if (typeof window !== "undefined") {
    window.SL = window.SL || {};
    window.SL.__squad = {
      deploy: deployWorld,
      recall: recallWorld,
      setMode,
      boot: bootWorld,
      step: stepWorld,
      state: () => ({ deployed: AI.deployed, mode: AI.mode, includeSensei: AI.includeSensei, mission: AI.mission ? AI.mission.mission.title : null, count: AI.units.length, units: AI.units.map(u => ({ name: u.name, archetype: u.archetype, hp: u.hp, maxHp: u.maxHp, state: u.state, x: +u.pos.x.toFixed(1), z: +u.pos.z.toFixed(1) })) })
    };
  }
  const g = getGame();
  const ok = spawnUnits(g);
  if (ok) toast("🤝 " + (a && a.squad ? a.squad.number : "Squad") + " deployed in the world! (" + AI.units.length + " allies)");
  else toast("🤝 Squad queued — will spawn once you're in the world.");
  return ok;
}

export function recallWorld() {
  AI.deployed = false;
  clearUnits(true);
  const c = C();
  const a = c ? c.acdOf() : null;
  if (a && a.squad) { a.squad.deployed = false; c.aSave(); }
  toast("🏠 Squad recalled.");
}

export function setMode(mode) {
  if (!["attack", "guard", "hold"].includes(mode)) return;
  AI.mode = mode;
  const g = getGame();
  if (mode === "hold" && g && g.player) AI.holdPos = { x: g.player.pos.x, z: g.player.pos.z };
  const c = C();
  const a = c ? c.acdOf() : null;
  if (a && a.squad) { a.squad.mode = mode; c.aSave(); }
  renderSquadHud();
  const label = mode === "attack" ? "⚔️ Attack" : mode === "guard" ? "🛡 Guard" : "✋ Hold";
  toast("🤝 Squad order: " + label);
}

export function bootWorld(game) {
  if (game) AI.gameRef = game;
  const c = C();
  const a = c ? c.acdOf() : null;
  if (!a || !a.squad || !a.squad.deployed) return false;
  AI.includeSensei = !!a.squad.includeSensei;
  if (a.squad.modelStyle) AI.modelStyle = a.squad.modelStyle;
  AI.mode = a.squad.mode || "attack";
  AI.deployed = true;
  setTimeout(() => { if (AI.deployed) spawnUnits(getGame()); }, 700);
  return true;
}

export { rankText, avgBond, genSquad, chuninOpen, battleOverlay };
