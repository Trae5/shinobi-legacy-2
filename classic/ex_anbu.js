/* ============================================================
   Shinobi Legacy: Remastered - Exams 2, Phase 3 (up44): ANBU "The Masked Selection".
   Night only. Captain Hollow. 4 stages: Shadow Pursuit (tail a traitor without being seen or losing him),
   Night Raid (clear a rogue camp before dawn with no villager witnesses), the Loyalty Test
   (a staged order: both answers can pass and set your mask and codename), the Lantern Duel.
   Built on ex_kit.js. Lazy-loaded by exams2.js.
   ============================================================ */
import * as K from "./ex_kit.js?v=k2";
const { clamp, c100, first, dist } = K;
let api = null, ar = null;
const C = () => K.ctx;

export const NAME = { hollow: "Captain Hollow", traitor: "Seto the Courier", friend: "Ren" };
const LOOK = {
  hollow: { body: "male", hairstyle: "short", hair: "#d9d9e0", eyes: "#2b2b33", outfit: "#1c1c24", armor: "anbu", mask: "anbu" },
  traitor: { body: "male", hairstyle: "messy", hair: "#5a4a3a", eyes: "#2b2b33", outfit: "#3a3a2a", headband: "neck", acc: "pouch" },
  rogue: { body: "male", hairstyle: "messy", hair: "#2a1a1a", eyes: "#2b2b33", outfit: "#3a2a2a", mask: "cloth" },
  villager: { body: "female", hairstyle: "bun", hair: "#5a3a2a", eyes: "#2b2b33", outfit: "#8a7a5a" },
  friend: { body: "male", hairstyle: "spiky", hair: "#3a5a8a", eyes: "#2b2b33", outfit: "#2a3a4a", headband: "forehead", armor: "flak" }
};
export const CODENAMES = { obey: ["Raven", "Crow", "Shrike"], refuse: ["Fox", "Wolf", "Heron"], wait: ["Owl"] };
export function codenameFor(choice, r){ const L = CODENAMES[choice] || CODENAMES.wait; return L[Math.floor((r || Math.random)() * L.length) % L.length]; }

/* ---------- pure scoring ---------- */
export function scorePursuit(o){ // { done, spotted, lost, band (0..1 time in band), sus (max), far (max) }
  if(!o.done || o.spotted || o.lost) return c100(Math.min(50, 50 * (o.band || 0)));
  return c100(60 + 30 * clamp(o.band, 0, 1) + 10 * (1 - clamp(o.sus, 0, 1)) - 6 * clamp(o.far, 0, 1));
}
export function scoreRaid(o){ // { cleared, witnesses, time, limit }
  if(!o.cleared || o.witnesses >= 3) return c100(Math.min(50, 40 - 10 * (o.witnesses | 0) + 10));
  return c100(100 - 18 * (o.witnesses | 0) - clamp(((o.time || 0) - 50) / 4, 0, 14));
}
export const LOYALTY = { obey: 86, refuse: 88, wait: 62 };
export function scoreDuel(o){ // { won, hpPct, foePct, relit }
  if(!o.won) return c100(Math.min(55, 55 * (1 - o.foePct)));
  return c100(66 + 24 * clamp(o.hpPct, 0, 1) + 10 * Math.min(1, (o.relit | 0) / 3));
}

export function run(apiIn, arIn, opts){ api = apiIn; ar = arIn; return K.runExam(DEF, api, ar, opts); }
const cine = (s, lines, last) => K.cineAt(s, lines, last);
const dark = () => { const n = K.nightOn(); return n; };

async function intro(){
  const s = K.site("site", 22); const a = K.newArena(s.x, s.z, s.R, { ring: false }); dark();
  K.tagged(a.model(LOOK.hollow, s.x, s.z, Math.PI), "🎭 " + NAME.hollow, "#d9d9e0");
  K.place(K.player(), s.x - s.ux * 4, s.z - s.uz * 4, Math.atan2(s.ux, s.uz));
  await cine(s, [
    { who: NAME.hollow, text: "Don't turn around. You were watched for months. You're good. Good isn't enough for us.", shot: 0, card: { kick: "THE MASKED SELECTION", name: NAME.hollow, sub: "ANBU · by invitation only" } },
    { who: NAME.hollow, text: "Four tests, all tonight, none of them in the records. Fail one and this conversation never happened.", shot: 1 }], "Follow ▸");
}

/* ---------- Stage 1: Shadow Pursuit ---------- */
async function stPursuit(){
  const s = K.site("b", 24), a = K.newArena(s.x, s.z, s.R, { ring: false }), R = C().R; dark();
  const rr = s.R * .62, pts = []; for(let i = 0; i < 9; i++){ const an = i / 8 * Math.PI * 1.6 - .8 + (R() - .5) * .3; pts.push({ x: s.x + Math.sin(an) * rr * (i % 2 ? .75 : 1), z: s.z + Math.cos(an) * rr * (i % 2 ? .75 : 1) }); }
  const T = ar.T(), g = a.add(new T.Group()), crate = ar.mat(0x5a4a3a);
  for(let i = 0; i < 10; i++){ const an = R() * Math.PI * 2, d = rr * (.4 + R() * .9); const x = s.x + Math.sin(an) * d, z = s.z + Math.cos(an) * d; ar.mesh(ar.box(1.2, 1 + R(), 1.2), crate, x, ar.gy(x, z) + .6, z, g); }
  const tm = K.tagged(a.model(LOOK.traitor, pts[0].x, pts[0].z, 0), "🎒 " + NAME.traitor, "#ffb07a");
  K.place(K.player(), pts[0].x - (pts[1].x - pts[0].x) * .6, pts[0].z - (pts[1].z - pts[0].z) * .6);
  await cine({ x: pts[0].x, z: pts[0].z, ux: 0, uz: 1 }, [{ who: NAME.hollow, text: "That courier is selling our patrol maps. Follow him to his contact. Stay 5 to 15 metres back. When he slows, he looks back: be out of his sight.", shot: 0 }], "Shadow him ▸");
  let w = 1, x = pts[0].x, z = pts[0].z, yaw = 0, t = 0, glance = 0, warnT = 0, nextG = 6 + R() * 2, sus = 0, far = 0, msus = 0, mfar = 0, inBand = 0, over = false;
  const m = K.meter("🌒 Shadowing");
  C().probe.pursuit = { get pos(){ return { x, z }; }, get glance(){ return glance > 0 || warnT > 0; }, get sus(){ return sus; } };
  C().probe.goto = () => { const back = glance > 0 || warnT > 0 ? 13 : 8; return { x: x - Math.sin(yaw) * back, z: z - Math.cos(yaw) * back }; };
  return new Promise(done => {
    const off = ar.addTick(dt => {
      if(over || dt === 0) return; t += dt; const pl = K.player(); if(!pl) return;
      nextG -= dt;
      if(nextG <= 0 && !warnT && !glance){ warnT = 1; api.toast("👀 He slows down...", "warn"); }
      if(warnT > 0){ warnT -= dt; if(warnT <= 0){ warnT = 0; glance = 1.6; } }
      if(glance > 0){ glance -= dt; tm && (tm.root.rotation.y = yaw + Math.PI, tm.ex2State = "idle", tm.ex2Speed = 0);
        if(K.inCone(x, z, yaw + Math.PI, pl.pos.x, pl.pos.z, 10, .6)) sus = Math.min(1, sus + dt * 1.3);
        if(glance <= 0){ glance = 0; nextG = 6 + R() * 3; } }
      else if(!warnT){ const p = pts[w], dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz);
        if(d < .2){ w++; if(w >= pts.length){ fin(true); return; } } else { const st = Math.min(d, dt * 2.4); x += dx / d * st; z += dz / d * st; yaw = Math.atan2(dx, dz); }
        if(tm){ tm.root.position.set(x, ar.gy(x, z), z); tm.root.rotation.y = yaw; tm.ex2State = "run"; tm.ex2Speed = 3; } }
      else if(tm){ tm.ex2State = "idle"; tm.ex2Speed = 0; }
      const d = Math.hypot(pl.pos.x - x, pl.pos.z - z);
      if(d < 4.5) sus = Math.min(1, sus + dt * .5); else if(!glance) sus = Math.max(0, sus - dt * .06);
      if(d > 16) far = Math.min(1, far + dt * .3); else far = Math.max(0, far - dt * .2);
      if(d >= 5 && d <= 15) inBand += dt; msus = Math.max(msus, sus); mfar = Math.max(mfar, far);
      m.set(Math.max(sus, far), sus >= far ? (sus > .05 ? "👀 Suspicion " + Math.round(sus * 100) + "%" : "🌒 Unseen · " + d.toFixed(0) + " m") : "🌫 Losing him " + Math.round(far * 100) + "%", sus > .5 || far > .5 ? "#ff6a3a" : "#8fc8ff");
      if(sus >= 1) fin(false, "spotted"); else if(far >= 1) fin(false, "lost");
    });
    let fd = false; const clean = () => { if(fd) return; fd = true; off(); m.remove(); };
    C().cleanups.push(clean);
    function fin(ok, why){ over = true; clean(); const band = inBand / Math.max(1, t);
      const score = scorePursuit({ done: ok, spotted: why === "spotted", lost: why === "lost", band, sus: msus, far: mfar });
      done({ score, pass: ok && K.api.passes(score), note: ok ? "In range " + Math.round(band * 100) + "% of the time · peak suspicion " + Math.round(msus * 100) + "%" : why === "spotted" ? "He saw you and ran." : "You lost him in the dark." }); }
  });
}

/* ---------- Stage 2: Night Raid ---------- */
async function stRaid(){
  const s = K.site("c", 24), a = K.newArena(s.x, s.z, s.R, { ring: false }), R = C().R; dark();
  const T = ar.T(), g = a.add(new T.Group()); ar.mesh(ar.cyl(.6, .8, .4, 8), ar.mat(0xff7a2a, { basic: 1 }), s.x, ar.gy(s.x, s.z) + .2, s.z, g);
  const lv = K.lvl(18) + 1, rogues = [];
  for(let i = 0; i < 5; i++){ const an = i / 5 * Math.PI * 2, f = K.grunt(s.x + Math.sin(an) * 3, s.z + Math.cos(an) * 3, lv, "🗡 Rogue", LOOK.rogue); if(f){ f.aggro = false; rogues.push(f); } }
  const rr = s.R * .78; const routes = [0, 1, 2, 3].map(i => { const a0 = i / 4 * Math.PI * 2 + .4; return [[s.x + Math.sin(a0) * rr, s.z + Math.cos(a0) * rr], [s.x + Math.sin(a0 + .7) * rr, s.z + Math.cos(a0 + .7) * rr]]; });
  const G = K.guards(a, routes.map(r => ({ route: r, look: LOOK.villager, name: "🧺 Villager", range: 5.5, half: .6, speed: 1.1 })));
  const pl0 = K.player(); K.place(pl0, s.x - s.ux * (s.R * .9), s.z - s.uz * (s.R * .9), Math.atan2(s.ux, s.uz));
  await cine({ x: s.x, z: s.z, ux: s.ux, uz: s.uz }, [{ who: NAME.hollow, text: "Five rogues by the fire. Villagers walk the edge of the camp. Clear the camp before dawn and let no one see the blade. Witnesses mean questions; questions mean we never existed.", shot: 0 }], "Go ▸");
  let t = 0, wit = 0, wcd = 0, over = false; const limit = 150; const m = K.meter("🌙 Dawn");
  const live = () => rogues.filter(f => !K.down(f));
  C().probe.foes = live; C().probe.goto = () => { const f = live()[0]; return f ? { x: f.pos.x + 1.2, z: f.pos.z } : null; };
  C().probe.raid = { G, get wit(){ return wit; } };
  return new Promise(done => {
    const off = ar.addTick(dt => {
      if(over || dt === 0) return; t += dt; const pl = K.player(); if(!pl) return; G.step(dt); wcd -= dt;
      const L = live(); for(const f of L) if(Math.hypot(f.pos.x - pl.pos.x, f.pos.z - pl.pos.z) < 3.2) f.aggro = true;
      const fighting = L.some(f => f.aggro && Math.hypot(f.pos.x - pl.pos.x, f.pos.z - pl.pos.z) < 6) || /^(light|heavy|attack|cast|jutsu|throw)/.test(pl.state || "");
      if(fighting && wcd <= 0 && G.seenBy(pl.pos.x, pl.pos.z)){ wit++; wcd = 3; api.toast("😱 A villager saw you! (" + wit + "/3)", "warn"); }
      m.set(t / limit, "🌙 Dawn in " + Math.max(0, limit - t).toFixed(0) + "s · rogues " + L.length + " · witnesses " + wit, wit ? "#ffb07a" : "#8fc8ff");
      if(!L.length) fin(true); else if(wit >= 3) fin(false, "Too many witnesses."); else if(t >= limit) fin(false, "Dawn broke over the camp.");
    });
    let fd = false; const clean = () => { if(fd) return; fd = true; off(); m.remove(); for(const f of rogues) if(!f.removed) a.dropFoe(f); };
    C().cleanups.push(clean);
    function fin(ok, why){ over = true; clean(); const score = scoreRaid({ cleared: ok, witnesses: wit, time: t, limit });
      done({ score, pass: ok && K.api.passes(score), note: ok ? "Cleared in " + t.toFixed(0) + "s · witnesses " + wit : why }); }
  });
}

/* ---------- Stage 3: the Loyalty Test ---------- */
async function stLoyalty(){
  const s = K.site("site", 22), a = K.newArena(s.x, s.z, 8, { ring: false }); dark();
  const fr = (C().acd && C().acd.squad && C().acd.squad.mates && C().acd.squad.mates[0] && C().acd.squad.mates[0].name) || NAME.friend;
  K.tagged(a.model(LOOK.friend, s.x, s.z + 2, Math.PI), "🤝 " + fr, "#9fe0a0"); K.tagged(a.model(LOOK.hollow, s.x + 2.4, s.z + .5, -Math.PI / 2), "🎭 " + NAME.hollow, "#d9d9e0");
  K.place(K.player(), s.x, s.z - 1.5, 0);
  await cine({ x: s.x, z: s.z, ux: 0, uz: 1 }, [{ who: NAME.hollow, text: first(fr) + " was caught passing scrolls to the courier. ANBU doesn't hold trials.", shot: 0 },
    { who: first(fr), text: "It's not what it looks like! Please...", shot: 0 }, { who: NAME.hollow, text: "Your blade. Now. That's an order.", shot: 1 }], "Decide ▸");
  C().probe.best = 1;
  const k = await K.choose("The Loyalty Test", "Hollow's order", ["Your old friend kneels in the dirt. The Captain waits."], [{ label: "Obey the order" }, { label: "Lower the blade and demand the truth" }, { label: "Freeze" }]);
  const choice = ["obey", "refuse", "wait"][k], code = codenameFor(choice, C().R);
  C().cur.data.loyalty = { choice, code };
  await cine({ x: s.x, z: s.z, ux: 0, uz: 1 }, [
    { who: first(fr), text: choice === "obey" ? "Stop! Stop, it's a test! He told me to say it!" : "...Thank you. It was a test. He made me say it.", shot: 0 },
    { who: NAME.hollow, text: choice === "obey" ? "You follow orders when it hurts. Some of us need that. Your mask is the plain one. Codename: " + code + "." : choice === "refuse" ? "You think before you cut. Some of us need that more. Your mask is the fox. Codename: " + code + "." : "Hesitation gets people killed. It's in your file now. Codename: " + code + ".", shot: 1 }], "Continue ▸");
  delete C().probe.best;
  return { score: LOYALTY[choice], note: "Codename " + code + (choice === "refuse" ? " · fox mask" : "") };
}

/* ---------- Stage 4: the Lantern Duel ---------- */
async function stDuel(){
  const s = K.site("site", 22), a = K.newArena(s.x, s.z, 11, { ring: true }); const night = dark();
  const T = ar.T(), g = a.add(new T.Group()), on = ar.mat(0xffd27a, { basic: 1 }), offM = ar.mat(0x2a2a2a), pole = ar.mat(0x3a2a1a);
  const lamps = []; for(let i = 0; i < 6; i++){ const an = i / 6 * Math.PI * 2, x = s.x + Math.sin(an) * 9, z = s.z + Math.cos(an) * 9; ar.mesh(ar.cyl(.07, .07, 2, 5), pole, x, ar.gy(x, z) + 1, z, g); lamps.push({ x, z, m: ar.mesh(ar.box(.5, .6, .5), on, x, ar.gy(x, z) + 2.2, z, g), on: true, hold: 0 }); }
  const cap = K.boss(LOOK.hollow, NAME.hollow, s.x, s.z + 5, K.lvl(18) + 2, 1.15, "🎭 " + NAME.hollow, { speed: 1.15, dmg: 1.1 });
  await cine({ x: s.x, z: s.z, ux: 0, uz: 1 }, [{ who: NAME.hollow, text: "Last test. I fight best in the dark, so I'll make it dark. Stand under a dead lantern to relight it.", shot: 0 }], "Draw ▸");
  let snuff = 8, relit = 0;
  const darkness = () => lamps.filter(l => !l.on).length / 6;
  C().probe.lamps = lamps;
  const res = await K.fight({ foe: cap, name: NAME.hollow, limit: 150, sx: s.x, sz: s.z - 5, fx: s.x, fz: s.z + 5, downsAllowed: 1,
    dmgMul: () => darkness() > .5 ? .55 : 1,
    onTick: (dt, t, foes, pl) => {
      snuff -= dt; if(snuff <= 0){ snuff = 9; const lit = lamps.filter(l => l.on).sort((p, q) => Math.hypot(p.x - cap.pos.x, p.z - cap.pos.z) - Math.hypot(q.x - cap.pos.x, q.z - cap.pos.z)).slice(0, 2);
        for(const l of lit){ l.on = false; l.m.material = offM; ar.smoke(l.x, 2.2, l.z, 6); } if(lit.length) api.toast("🌑 Hollow snuffs out " + lit.length + " lantern" + (lit.length > 1 ? "s" : "") + ".", "warn"); }
      for(const l of lamps){ if(l.on) continue; if(Math.hypot(pl.pos.x - l.x, pl.pos.z - l.z) < 1.8){ l.hold += dt; if(l.hold >= 1.2){ l.on = true; l.hold = 0; l.m.material = on; relit++; api.toast("🏮 Relit.", "good"); } } else l.hold = 0; }
      if(night) night.style.opacity = String(.55 + .45 * darkness());
    } });
  if(night) night.style.opacity = "";
  const score = scoreDuel(Object.assign({ relit }, res));
  return { score, pass: res.won && K.api.passes(score), note: res.won ? "Lanterns relit " + relit : "The dark was his." };
}

async function ceremony(res){
  const s = K.site("site", 22), a = K.newArena(s.x, s.z, 8, { ring: false }); dark();
  K.tagged(a.model(LOOK.hollow, s.x, s.z + 1.5, Math.PI), "🎭 " + NAME.hollow, "#d9d9e0"); K.place(K.player(), s.x, s.z - 1.5, 0);
  const v = C().v, code = (C().cur.data.loyalty && C().cur.data.loyalty.code) || v.codename || "Owl";
  if(!res.replay){ if(v.cos.includes("anbu_gear") && v.wear.anbu_gear === undefined) api.setCos(C().p, "anbu_gear", true); }
  await cine({ x: s.x, z: s.z, ux: 0, uz: 1 }, [
    { who: NAME.hollow, text: res.replay ? "Still unseen. Good." : "Put it on. From tonight your face belongs to the village. Welcome, " + code + ".", shot: 0, card: res.replay ? null : { kick: "ANBU", name: code, sub: "Grade " + res.grade } }], "Vanish ▸");
}

export const DEF = {
  id: "anbu", to: 5, name: "The Masked Selection", proctor: NAME.hollow, cdKey: "anbu", failLine: "This conversation never happened. Maybe we'll find you again.",
  bannerTitle: "🎭 ANBU", cos: ["anbu_gear"],
  stages: [
    { key: "pursuit", name: "Shadow Pursuit", icon: "🌒", rules: "Tail the courier to his contact. Stay 5 to 15 m behind. When he slows down he looks back: be out of his sight cone. Spotted or lost = out.", run: stPursuit },
    { key: "raid", name: "Night Raid", icon: "🗡", rules: "Clear the five rogues by the fire before dawn (150 s). Villagers walk the edge: if one sees you fighting, that's a witness. Three witnesses = out.", run: stRaid },
    { key: "loyalty", name: "The Loyalty Test", icon: "⚖", rules: "An order you won't like. There is more than one way to pass.", run: stLoyalty },
    { key: "duel", name: "The Lantern Duel", icon: "🏮", rules: "Duel Captain Hollow among six lanterns. He snuffs them out; in deep dark he takes half damage. Stand under a dead lantern for a moment to relight it. One down allowed.", run: stDuel }
  ],
  intro, ceremony,
  titles: (g, ctx) => { const d = ctx.cur.data.loyalty || {}; const t = []; if(d.code) t.push("ANBU · " + d.code); if(g === "S") t.push("Silent Blade"); return t; },
  afterPromote: (ctx) => { const d = ctx.cur.data.loyalty || {}; const v = ctx.v; if(!ctx.replay || !v.codename){ if(d.code) v.codename = d.code; v.anbuMask = d.choice === "refuse" ? "fox" : "anbu"; } },
  recExtra: (rec, prev, ctx) => { const d = ctx.cur.data.loyalty || {}; rec.codename = d.code || null; rec.choice = d.choice || null; }
};
export const _test = K._test;
