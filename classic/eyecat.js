// up15 Eye Catalog: a read-only collector page for every dojutsu in the game.
// Loaded lazily by game.js (slEcOpen) with the same ?v= query as the other modules.
// It never writes to the profile: it only reads profile.powers.eyes / eyesOn / de and the
// live tables passed in (DOJUTSU, CLANS, JUTSU, EVOS, tier colours). The static table below is
// display text only (hints, how-to-obtain, art choice) and is used when live data is missing.

const VER = "up15-1";
const RES_VER = "up33-1";

// ---------------------------------------------------------------- static display text
// art: which drawing to use. hint: one line for undiscovered eyes. how: how it is obtained.
// notes: extra real effects that are not in fx (each confirmed in game.js / rn3.js, see the audit).
// fam: techniques that belong to the eye's family (Rin / Celestial techniques in JUTSU).
const STATIC = {
  byakugan: { art: "veins", name: "White Sight", color: "#f0eeff", clans: ["hyuga", "otsutsuki"], maxStage: 3,
    hint: "Pale eyes said to open for the Shiroma as their clan mastery grows.",
    how: "Shiroma: opens at clan mastery 2. Otsutsuki: opens at clan mastery 3." },
  tenseigan: { art: "tensei", name: "Tenseigan", color: "#6ad8ff", clans: ["hyuga", "otsutsuki"],
    hint: "Whispers say it blooms from a White Sight that has seen everything.",
    how: "Evolve the White Sight to Perfect Sight (stage 3) after your clan is awakened." },
  sixeyes: { art: "sixeyes", name: "Six Eyes", color: "#bff4ff", clans: ["gojo"], maxStage: 3, unobtainable: true,
    desc: "The eyes of the Gojo clan. The clan has not arrived in the Shinobi world yet.",
    hint: "A legend from a clan that has not arrived yet.",
    how: "Unobtainable right now: the Gojo clan cannot be rolled yet." },
  ketsuryugan: { art: "blood", name: "Ketsuryugan", color: "#ff1a3a", clans: ["ketsuryu"], maxStage: 2,
    hint: "Blood remembers. Ketsuryu masters are said to see red.",
    how: "Ketsuryu: opens at clan mastery 4." },
  sharingan: { art: "tomoe", name: "Mirror Eye", color: "#e0141e", clans: ["uchiha"], maxStage: 3,
    hint: "Awakens in Hiiro eyes as their clan mastery grows.",
    how: "Hiiro: opens at clan mastery 2, then gains facets through eye XP." },
  mangekyo: { art: "pinwheel", name: "Shattered Mirror Eye", color: "#c4000c", clans: ["uchiha"],
    hint: "Born from loss, or from a Mirror Eye pushed to its limit.",
    how: "Evolve a Triple Facet Mirror Eye, or finish the Hiiro quest Bond of Loss." },
  eternal: { art: "ems", name: "Undying Mirror Eye", color: "#d0001a", clans: ["uchiha"],
    hint: "A Shattered Eye that never dims. Someone in the Hollow Ruins knows the way.",
    how: "Evolve the Shattered Eye, or finish the Hiiro quest Borrowed Light.",
    notes: [(globalThis.__slSusanoo2 === false ? "Unlocks Spirit Colossus (4 stages)." : "Unlocks Spirit Colossus (5 stages: Ribcage, Skeletal, Armored, Complete, Full).") + (globalThis.__slSusUchiha === false ? "" : " Hiiro or Undying Mirror Eye only: the Hiiro clan, or anyone with this eye equipped (acquired eyes strain and drain more).") + " Spirit Colossus strains your eyes until you have 600 Undying Mirror Eye XP or a Ripple Eye."] },
  rinnegan: { art: "rings", name: "Ripple Eye", color: "#b9a4ff", clans: ["otsutsuki"],
    hint: "Ripples for the Otsutsuki, or for a Hiiro who receives the Sage's gift.",
    how: "Otsutsuki: awaken it at clan mastery 8 (level 35). Hiiro with the Undying Mirror Eye: finish The Sage's Gift.",
    notes: ["Removes Spirit Colossus eye strain."],
    acts: [{ name: "Rinne Swap", icon: "⟲", cost: 22, cooldown: 10, key: "Shift+Digit9", setting: "rnswap",
      desc: "Swap places with the enemy you face within 24 m (needs your eyes on)." }] },
  rinnesharingan: { art: "rinnesh", name: "Abyss Mirror Eye", color: "#d8c8ff", clans: ["otsutsuki"],
    hint: "Only the mightiest Ripple Eye can open the eye of the Ten-Tails.",
    how: "Evolve the Ripple Eye (Otsutsuki only)." },
  jougan: { art: "jougan", name: "Jougan", color: "#a8d8ff", clans: ["otsutsuki", "karma"], maxStage: 2,
    hint: "Pure eyes that see across dimensions, for the Otsutsuki and Karma.",
    how: "Otsutsuki or Karma: awaken it at clan mastery 6 (level 25)." },
  rinshogan: { art: "cycle", name: "Rinshōgan", color: "#e0102c", color2: "#4a1080", clans: ["rin"], maxStage: 4, fam: "rin",
    hint: "An old hermit speaks of blood that remembers the Cycle.",
    how: "Rin clan: the Rin mission chain (Blood That Remembers to The Divine Cycle) raises it stage by stage.",
    stageFx: [["Chakra vision: enemies and veiled foes through walls", "Faster dodges"],
      ["Predicts attacks (auto-evade chance)", "Stuns and knockback on you halved"],
      ["Your hits mark weak points (+30% damage)", "Copies the last enemy technique"],
      ["+25% jutsu damage", "Divine Origin transformation"]],
    keys: [["origin", "KeyT", "Divine Origin (stage 4)"]] },
  creation: { art: "creation", name: "Eyes of Creation", color: "#fff1b8", color2: "#ffc94a", clans: ["celestial"], maxStage: 2, fam: "cel",
    hint: "A forgotten shrine waits for the Ryukami.",
    how: "Ryukami clan: the Celestial Shrine path. The Celestial Guardian awakens it, Heavenly Ascension makes it Divine.",
    notes: ["Foreseen: 18% chance to predict a hit (30% at Divine).", "Divine: +20% damage on Celestial techniques."],
    keys: [["origin", "KeyT", "God of the Celestial Realm"]] },
  customeye: { art: "custom", name: "Custom dojutsu", color: "#ff7ad8", clans: ["any"], maxStage: 2, owner: true,
    hint: "Only the owner can forge this eye.",
    how: "Owner only: designed in God Mode, Progression." }
};
const ORDER = ["creation", "rinshogan", "eternal", "jougan", "mangekyo", "rinnegan", "rinnesharingan", "sharingan",
  "ketsuryugan", "byakugan", "sixeyes", "tenseigan", "customeye"];
const TIER_COL = { Common: "#c8c8c8", Uncommon: "#4fd16a", Rare: "#4fa3ff", Epic: "#b46bff", Legendary: "#ff9f2e",
  Mythical: "#ff5fd0", Secret: "#ffcf4a", Celestial: "#fff1b8", Owner: "#ff7ad8" };
const TIER_RANK = { Common: 1, Uncommon: 1.05, Rare: 1.1, Legendary: 1.2, Mythical: 1.35, Secret: 1.5, Celestial: 1.8 };
const CLAN_NAME = { hyuga: "Shiroma", otsutsuki: "Otsutsuki", uchiha: "Hiiro", ketsuryu: "Ketsuryu", karma: "Karma",
  rin: "Rin", celestial: "Ryukami", gojo: "Gojo", any: "Any clan" };

// ---------------------------------------------------------------- helpers (pure)
const num = v => (typeof v === "number" && isFinite(v) ? v : 0);
const pct = v => Math.round(v * 1000) / 10 + "%";
const sec = v => (Math.round(v * 100) / 100).toFixed(2).replace(/0$/, "") + " s";
function keyLabel(code, fmt){
  if(!code) return "";
  try{ if(typeof fmt === "function"){ const r = fmt(code); if(r) return String(r); } }catch(e){}
  const s = String(code);
  return s.startsWith("Shift+") ? "Shift+" + keyLabel(s.slice(6)) : s.replace(/^Key/, "").replace(/^Digit/, "");
}
function profEyes(p){ try{ const e = p && p.powers && p.powers.eyes; return e && typeof e === "object" ? e : {}; }catch(e){ return {}; } }

// stage the game would use (eyeStage = yn: implies + injury gate). Falls back to a local copy of yn.
function stageOf(deps, p, id){
  try{ if(deps.S && typeof deps.S.eyeStage === "function") return num(deps.S.eyeStage(p, id)); }catch(e){}
  const D = deps.DOJUTSU || {}, eyes = profEyes(p); let st = num(eyes[id]);
  for(const [o, v] of Object.entries(eyes)){ const r = D[o]; if(v > 0 && r && r.implies && r.implies[id]) st = Math.max(st, r.implies[id]); }
  const d = D[id]; return d && d.wave === 1 ? Math.min(st, d.maxStage || 1) : 0;
}
function eyesOnOf(deps, p){
  try{ if(deps.S && typeof deps.S.eyesOn === "function") return !!deps.S.eyesOn(p); }catch(e){}
  return !!p && p.eyesOn === true;
}
function isOwner(app){ try{ return !!(app && app.admin && app.admin.unlocked); }catch(e){ return false; } }
function inBleach(app){
  try{ if(app && app.bw && app.bw.active) return true; }catch(e){}
  try{ return !!(typeof document !== "undefined" && document.body && document.body.classList && document.body.classList.contains("bwOn")); }catch(e){ return false; }
}

function tierOf(deps, id, d, st){
  const clans = (d && d.clans) || (st && st.clans) || [];
  if(clans.includes("any") || (st && st.owner)) return { tier: "Owner", rank: 0, list: [] };
  const C = deps.CLANS || {}, mul = (deps.PG && deps.PG.TIER_MUL) || deps.TIER_MUL || TIER_RANK;
  const list = clans.map(c => ({ clan: c, name: (C[c] && C[c].name) || CLAN_NAME[c] || c, tier: (C[c] && C[c].rarity) || null }));
  const prim = list.find(x => x.tier) || null; // eye rarity = tier of its first (home) clan that has one
  const tier = prim ? prim.tier : "Rare";
  return { tier, rank: num(mul[tier]) || num(TIER_RANK[tier]) || 1, list };
}
function tierColor(deps, tier){ const T = deps.TIERS, v = T && typeof T === "object" ? T[tier] : null; return (typeof v === "string" && /^#[0-9a-f]{3,8}$/i.test(v) ? v : null) || TIER_COL[tier] || "#c8c8c8"; }

// passives from the live fx table. stage-scaled values follow Yr(): crit/iframes/slowmo x stage, the rest flat.
function passivesOf(fx, stage, maxStage){
  const out = [], s = Math.max(1, stage || 0), per = (maxStage || 1) > 1;
  if(!fx) return out;
  const scaled = (v, f) => per ? `${f(v)} per stage` + (stage > 0 ? ` (now ${f(v * s)})` : ` (max ${f(v * maxStage)})`) : f(v);
  if(fx.crit) out.push({ k: "crit", short: "+" + pct(fx.crit) + " crit" + (per ? "/st" : ""), text: scaled(fx.crit, v => "+" + pct(v)) + " critical chance" });
  if(fx.iframes) out.push({ k: "iframes", short: "+" + sec(fx.iframes) + " dodge" + (per ? "/st" : ""), text: scaled(fx.iframes, v => "+" + sec(v)) + " dodge invulnerability" });
  if(fx.slowmo) out.push({ k: "slowmo", short: "Slow-mo", text: "Evade slow-motion when you dodge an attack in time: " + scaled(fx.slowmo, v => sec(v)) });
  if(fx.jutsuMul && fx.jutsuMul !== 1) out.push({ k: "jutsu", short: "+" + Math.round((fx.jutsuMul - 1) * 100) + "% jutsu", text: "+" + Math.round((fx.jutsuMul - 1) * 100) + "% jutsu damage" });
  if(fx.drain) out.push({ k: "drain", short: "Drain " + fx.drain, text: `Melee hits drain ${fx.drain} chakra into you and slow the enemy's next attack` });
  if(fx.xray) out.push({ k: "xray", short: "X-ray", text: "See enemies through walls (markers up to 90 m, wider minimap)" });
  return out;
}

function techRow(deps, tid, from){
  const J = deps.JUTSU || {}, j = J[tid];
  if(!j) return null;
  return { id: tid, name: j.name || tid, icon: j.icon || "✦", color: j.color || "#fff", power: num(j.power), cost: num(j.cost),
    cooldown: num(j.cooldown), desc: String(j.desc || "").replace(/^[^:]{2,40} technique: /, ""), from: from || "" };
}
function techsOf(deps, id, d, st){
  const out = [], seen = new Set(), add = (tid, from) => { if(seen.has(tid)) return; const r = techRow(deps, tid, from); if(r){ seen.add(tid); out.push(r); } };
  for(const t of (d && d.grants) || []) add(t, "");
  const evos = (deps.PG && deps.PG.EVOS) || deps.EVOS || [];
  for(const e of evos) if(e && e.eye === id) for(const t of e.grant || []) add(t, (d && d.stageNames && d.stageNames[e.st - 1]) || ("Stage " + e.st));
  const J = deps.JUTSU || {};
  if(st && st.fam === "rin") Object.values(J).filter(j => j && j.rin).sort((a, b) => num(a.rinStage) - num(b.rinStage))
    .forEach(j => add(j.id, j.rinStage ? ((d && d.stageNames && d.stageNames[j.rinStage - 1]) || "Stage " + j.rinStage) : ""));
  if(st && st.fam === "cel") Object.values(J).filter(j => j && j.cel).sort((a, b) => num(a.celStep) - num(b.celStep))
    .forEach(j => add(j.id, j.learn ? String(j.learn) : (j.celStep ? "Celestial step " + j.celStep : "")));
  return out;
}
function evoRows(deps, id, d){
  const evos = (deps.PG && deps.PG.EVOS) || deps.EVOS || [], D = deps.DOJUTSU || {}, out = [];
  for(const e of evos){
    if(!e || e.eye !== id) continue;
    const r = e.req || {}, bits = [];
    if(r.own && D[r.own[0]]) bits.push(D[r.own[0]].name + ((D[r.own[0]].maxStage || 1) > 1 ? " stage " + r.own[1] : ""));
    if(r.cm) bits.push("clan mastery " + r.cm);
    if(r.awake) bits.push("clan awakened");
    if(r.lvl) bits.push("level " + r.lvl);
    if(r.xp && e.on && D[e.on]) bits.push(r.xp + " " + D[e.on].name + " XP");
    if(r.boss && e.on && D[e.on]) bits.push(r.boss + " bosses with the " + D[e.on].name);
    if(e.ext) bits.push(String(e.ext));
    out.push({ id: e.id, st: e.st, name: e.name || id, need: bits.join(", "), fx: e.fx || "" });
  }
  return out;
}

// ---------------------------------------------------------------- entries (pure, read-only)
// up31: eye slots + the Eternal Mangekyo / Rinnegan synergy (same rules as game.js slEyeOwn / slEyeSyn)
export function slotsOf(p, owned){
  const q = p && p.eyeEq, f = x => typeof x === "string" && x ? x : null;
  const s = typeof q === "string" ? { L: f(q), R: f(q) } : q && typeof q === "object" ? { L: f(q.L), R: f(q.R) } : { L: null, R: null };
  const has = i => !!i && (!owned || owned.includes(i));
  return { L: has(s.L) ? s.L : null, R: has(s.R) ? s.R : null };
}
export function closureOf(D, id){
  const a = new Set(), g = [id];
  while(g.length){ const k = g.pop(); if(!k || a.has(k)) continue; a.add(k); const d = D && D[k]; if(d && d.implies) for(const j of Object.keys(d.implies)) g.push(j); }
  return a;
}
export function synergyOf(D, sl){
  if(!sl || !sl.L || !sl.R) return false;
  const a = closureOf(D, sl.L), b = closureOf(D, sl.R);
  return (a.has("eternal") && b.has("rinnegan")) || (a.has("rinnegan") && b.has("eternal"));
}
export const SYNERGY_TEXT = "Synergy: Spirit Colossus without backlash";
export function buildEntries(deps, app){
  const D = deps.DOJUTSU || {}, p = (app && app.profile) || null, eyes = profEyes(p), owner = isOwner(app);
  const live = Object.keys(D).filter(id => D[id] && (D[id].wave === undefined || D[id].wave === 1));
  const ids = live.length ? live : ORDER.slice();
  const on = eyesOnOf(deps, p);
  let allowed = null; // ownedEyes() is the game's own list (e.g. the Toji clan has none)
  try{ if(deps.S && typeof deps.S.ownedEyes === "function") allowed = new Set(deps.S.ownedEyes(p) || []); }catch(e){ allowed = null; }
  const has = id => stageOf(deps, p, id) > 0 && (!allowed || allowed.has(id));
  const owned = ids.filter(has);
  const top = owned.filter(i => !owned.some(s => s !== i && D[s] && D[s].implies && D[s].implies[i]));
  // up26: the equipped eye (profile.eyeEq). Only an owned eye counts; none picked = every awakened eye works together (the old behaviour).
  // up31: two eye slots, profile.eyeEq = {L, R} (an old single id counts for both). Only owned eyes count; none = every awakened eye.
  const sl = slotsOf(p, owned);
  const worn = sl.L || sl.R ? [...new Set([sl.L, sl.R].filter(Boolean))] : top;
  const ckey = (app && app.settings && app.settings.keys) || {}, dkeys = (deps.S && deps.S.DEFAULT_KEYS) || {};
  const out = [];
  for(const id of ids){
    const d = D[id] || null, st = STATIC[id] || {};
    const stage = stageOf(deps, p, id), raw = num(eyes[id]);
    const custom = id === "customeye" && p && p.customEye ? p.customEye : null;
    const maxStage = (d && d.maxStage) || st.maxStage || 1;
    const t = tierOf(deps, id, d, st);
    const discovered = stage > 0 || raw > 0;
    const hidden = id === "customeye" && !owner && !discovered;
    const e = {
      id, name: custom && custom.name ? String(custom.name).slice(0, 24) : (d && d.name) || st.name || id,
      jp: (d && d.jp) || "", color: (custom && custom.color) || (d && d.color) || st.color || "#cccccc",
      color2: (d && d.color2) || st.color2 || null,
      art: id === "customeye" ? "custom:" + ((custom && custom.pattern) || (d && d.pattern) || "tomoe") : st.art || (d && d.pattern) || "plain",
      tier: t.tier, tierRank: t.rank, tierColor: tierColor(deps, t.tier), clans: t.list,
      stage, maxStage, stageNames: (d && d.stageNames) || null,
      discovered, owned: has(id), sealed: discovered && !has(id), locked: hidden,
      equipped: worn.includes(id), active: on && worn.includes(id), picked: id === sl.L || id === sl.R, inL: id === sl.L, inR: id === sl.R,
      unobtainable: !!st.unobtainable && !discovered, ownerOnly: !!st.owner,
      hint: st.hint || "A dojutsu not yet seen.", how: st.how || (d && d.desc) || "",
      desc: st.desc || (d && d.desc) || "",
      implies: d && d.implies ? Object.entries(d.implies).map(([k, v]) => ({ id: k, stage: v, name: (D[k] && D[k].name) || k,
        stageName: D[k] && D[k].stageNames ? D[k].stageNames[v - 1] : null })) : [],
      passives: passivesOf(d && d.fx, stage, maxStage), notes: (st.notes || []).slice(),
      stageFx: null, techs: techsOf(deps, id, d, st), evos: evoRows(deps, id, d),
      key: keyLabel(ckey.eyes || dkeys.eyes || "KeyO", deps.fmtKey),
      extraKeys: [], acts: (st.acts || []).map(a => ({ ...a, keyLabel: keyLabel(a.setting in ckey ? ckey[a.setting] : a.key, deps.fmtKey) || "no key set" }))
    };
    { const LN = globalThis.SLDojutsu; if(LN && LN.flagOn && LN.flagOn()) try{ e.origin = LN.originOf(p, id); e.att = LN.attInfo(p, id); e.lin = LN.hintFor(id, p); if(e.lin && e.lin.how && id !== "customeye"){ e.unobtainable = false; e.how = (st.how ? st.how + " " : "") + e.lin.how; } }catch(err){} }
    if(id === "eternal" && (!globalThis.__SLsusOk || globalThis.__SLsusOk(p))) e.extraKeys.push({ label: "Spirit Colossus", key: keyLabel(ckey.susanoo || dkeys.susanoo || "KeyP", deps.fmtKey) });
    for(const [k, def, label] of st.keys || []) e.extraKeys.push({ label, key: keyLabel(ckey[k] || dkeys[k] || def, deps.fmtKey) || "no key set" });
    if(id === "rinshogan"){
      const W = deps.RIN_STAGES;
      e.stageFx = [];
      for(let s = 1; s <= maxStage; s++){
        const w = W && W[s];
        e.stageFx.push({ stage: s, name: (w && w.name) || (e.stageNames && e.stageNames[s - 1]) || "Stage " + s,
          fx: w && Array.isArray(w.fx) ? w.fx.slice() : (st.stageFx && st.stageFx[s - 1]) || [] });
      }
    }
    const xp = p && p.de && p.de[id] && typeof p.de[id] === "object" ? p.de[id] : null;
    e.xp = xp ? num(xp.xp) : 0; e.bosses = xp ? num(xp.boss) : 0;
    out.push(e);
  }
  return sortEntries(out);
}
export function sortEntries(list){
  return list.slice().sort((a, b) => (b.tierRank - a.tierRank) || String(a.name).localeCompare(String(b.name)));
}
export function filterEntries(list, f){
  if(f === "owned") return list.filter(e => e.owned);
  if(f === "undiscovered") return list.filter(e => !e.discovered);
  return list;
}

// ---------------------------------------------------------------- art (original drawings, canvas 2D)
function alpha(hex, a){
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ""));
  if(!m) return `rgba(200,200,200,${a})`;
  const n = parseInt(m[1], 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`;
}
function tomoe(c, x, y, r, ang, col){
  c.save(); c.translate(x, y); c.rotate(ang); c.fillStyle = col;
  c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.moveTo(r * .2, -r * .95); c.quadraticCurveTo(r * 2.4, -r * 1.2, r * 2.1, r * 1.3); c.quadraticCurveTo(r * 1.6, -r * .1, r * .9, r * .5); c.closePath(); c.fill();
  c.restore();
}
function rays(c, n, r0, r1, w, col, rot){
  c.save(); c.strokeStyle = col; c.lineWidth = w; c.lineCap = "round";
  for(let i = 0; i < n; i++){ const a = rot + i * Math.PI * 2 / n; c.beginPath(); c.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); c.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); c.stroke(); }
  c.restore();
}
function ring(c, r, w, col){ c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.lineWidth = w; c.strokeStyle = col; c.stroke(); }
function dot(c, r, col, x = 0, y = 0){ c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = col; c.fill(); }
function star(c, n, ro, ri, col, rot = -Math.PI / 2){
  c.beginPath();
  for(let i = 0; i < n * 2; i++){ const a = rot + i * Math.PI / n, r = i % 2 ? ri : ro; i ? c.lineTo(Math.cos(a) * r, Math.sin(a) * r) : c.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  c.closePath(); c.fillStyle = col; c.fill();
}
const ART = {
  plain(c, R, k){ dot(c, R * .3, k.ink); },
  veins(c, R, k, e){ // pupil-less pale eye, veins radiating from the rim, stage marks as inner arcs
    dot(c, R, k.col); const g = k.c.createRadialGradient ? k.c.createRadialGradient(0, 0, R * .1, 0, 0, R) : null;
    if(g){ g.addColorStop(0, "rgba(255,255,255,.9)"); g.addColorStop(1, alpha(k.col, .2)); dot(c, R * .98, g); }
    ring(c, R * .55, R * .05, k.dim ? k.ink : "rgba(150,140,190,.55)");
    c.save(); c.strokeStyle = k.dim ? k.ink : "rgba(120,110,170,.8)"; c.lineWidth = R * .06; c.lineCap = "round";
    for(let i = 0; i < 2 + 2 * Math.max(1, e.stage || 1); i++){ const a = -2.4 + i * .55, x = Math.cos(a), y = Math.sin(a);
      c.beginPath(); c.moveTo(x * R * 1.02, y * R * 1.02); c.quadraticCurveTo(x * R * 1.4 + y * R * .2, y * R * 1.4, x * R * 1.75, y * R * 1.62); c.stroke(); }
    c.restore();
  },
  tensei(c, R, k){ dot(c, R, k.col); ring(c, R * .82, R * .07, k.ink); star(c, 6, R * .66, R * .3, k.dim ? k.ink : "#ffffff");
    rays(c, 6, R * .3, R * .82, R * .06, k.ink, 0); dot(c, R * .16, k.dim ? k.ink : "#0a2a40"); },
  sixeyes(c, R, k){ // crystal starburst: twelve fine shards around a bright six-point core
    dot(c, R, k.col); rays(c, 12, R * .2, R * .95, R * .035, k.dim ? k.ink : "rgba(255,255,255,.85)", Math.PI / 12);
    star(c, 6, R * .62, R * .18, k.dim ? k.ink : "#e8ffff", 0); ring(c, R * .96, R * .05, k.dim ? k.ink : "#ffffff");
    dot(c, R * .12, k.dim ? k.ink : "#1d5f88"); },
  blood(c, R, k, e){ dot(c, R, k.col); ring(c, R * .78, R * .06, k.ink); const n = (e.stage || 1) >= 2 ? 6 : 4;
    for(let i = 0; i < n; i++){ c.save(); c.rotate(i * Math.PI * 2 / n); c.beginPath(); c.moveTo(0, -R * .12); c.lineTo(R * .14, -R * .7); c.lineTo(-R * .14, -R * .7); c.closePath(); c.fillStyle = k.ink; c.fill(); c.restore(); }
    dot(c, R * .14, k.ink); },
  tomoe(c, R, k, e){ dot(c, R, k.col); ring(c, R * .55, R * .05, k.ink); dot(c, R * .2, k.ink);
    const n = Math.max(1, Math.min(3, e.stage || 3)); for(let i = 0; i < n; i++){ const a = -Math.PI / 2 + i * Math.PI * 2 / n; tomoe(c, Math.cos(a) * R * .55, Math.sin(a) * R * .55, R * .13, a + Math.PI / 2, k.ink); } },
  pinwheel(c, R, k){ dot(c, R, k.col);
    for(let i = 0; i < 3; i++){ c.save(); c.rotate(i * Math.PI * 2 / 3); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(R * .75, -R * .2, R * .92, -R * .62); c.quadraticCurveTo(R * .35, -R * .55, 0, 0); c.fillStyle = k.ink; c.fill(); c.restore(); }
    dot(c, R * .18, k.ink); ring(c, R * .96, R * .04, k.ink); },
  ems(c, R, k){ dot(c, R, k.col); ring(c, R * .9, R * .05, k.ink);
    for(let i = 0; i < 6; i++){ const L = i % 2 ? R * .5 : R * .86; c.save(); c.rotate(i * Math.PI / 3); c.beginPath(); c.moveTo(-R * .06, 0); c.quadraticCurveTo(R * .1, -L * .55, L * .25, -L); c.quadraticCurveTo(R * .2, -L * .4, R * .06, 0); c.fillStyle = k.ink; c.fill(); c.restore(); }
    dot(c, R * .2, k.ink); dot(c, R * .08, k.col); },
  rings(c, R, k){ dot(c, R, k.col); for(const f of [.25, .45, .65, .85]) ring(c, R * f, R * .06, k.ink); dot(c, R * .1, k.ink); },
  rinnesh(c, R, k){ dot(c, R, k.col); for(const f of [.3, .55, .8]) ring(c, R * f, R * .05, k.ink);
    [.3, .55, .8].forEach((f, j) => { for(let i = 0; i < 3; i++){ const a = -Math.PI / 2 + i * Math.PI * 2 / 3 + j * .35; tomoe(c, Math.cos(a) * R * f, Math.sin(a) * R * f, R * .07, a + Math.PI / 2, k.ink); } });
    dot(c, R * .1, k.ink); },
  jougan(c, R, k){ dot(c, R, k.col); c.beginPath(); c.arc(0, 0, R * .7, Math.PI * 1.1, Math.PI * 1.9); c.lineWidth = R * .06; c.strokeStyle = k.ink; c.stroke();
    c.beginPath(); c.arc(0, 0, R * .7, Math.PI * .1, Math.PI * .9); c.stroke();
    c.beginPath(); c.moveTo(0, -R * .42); c.lineTo(R * .22, 0); c.lineTo(0, R * .42); c.lineTo(-R * .22, 0); c.closePath(); c.fillStyle = k.ink; c.fill();
    rays(c, 2, R * .3, R * .92, R * .05, k.ink, 0); dot(c, R * .07, k.dim ? k.ink : "#e9f6ff"); },
  cycle(c, R, k, e){ dot(c, R, k.col); const s = Math.max(1, e.stage || 4);
    if(!k.dim && k.col2){ dot(c, R * .42, k.col2); }
    for(let i = 0; i < Math.min(3, s); i++) ring(c, R * (.35 + i * .22), R * .055, k.ink);
    const n = s >= 4 ? 6 : 3; for(let i = 0; i < n; i++){ const a = -Math.PI / 2 + i * Math.PI * 2 / n; dot(c, R * .07, k.ink, Math.cos(a) * R * .79, Math.sin(a) * R * .79); }
    dot(c, R * .12, k.dim ? k.ink : "#14000a"); },
  creation(c, R, k){ // white-gold radiant star with a halo
    dot(c, R, k.col2 || k.col); rays(c, 12, R * .35, R * .95, R * .06, k.dim ? k.ink : "#fffbe6", 0);
    star(c, 4, R * .7, R * .2, k.dim ? k.ink : "#fff6cc", 0); star(c, 4, R * .5, R * .16, k.dim ? k.ink : "#ffffff", Math.PI / 4);
    ring(c, R * 1.18, R * .04, k.dim ? k.ink : alpha("#ffe9a0", .7)); dot(c, R * .14, k.dim ? k.ink : "#b8860b"); },
  custom(c, R, k){ dot(c, R, k.col); star(c, 4, R * .8, R * .22, k.ink); ring(c, R * .55, R * .05, k.ink); dot(c, R * .14, k.ink); }
};
const PATTERN_ART = { tomoe: "tomoe", pinwheel: "pinwheel", rings: "rings", cycle: "cycle", ems: "ems", rinnesh: "rinnesh", tensei: "tensei",
  jougan: "jougan", blood: "blood", custom: "custom", veins: "veins", creation: "creation", slit: "custom" };

// draws one eye: almond lids, sclera, the iris art, glow. dim = undiscovered silhouette.
export function drawEye(c, e, size, dim){
  if(!c) return false;
  let artKey = String(e.art || "plain");
  if(artKey.startsWith("custom:")){ artKey = PATTERN_ART[artKey.slice(7)] || "custom"; }
  const fn = ART[artKey] || ART[PATTERN_ART[artKey]] || ART.plain;
  const W = size, H = size, cx = W / 2, cy = H / 2, R = size * .2;
  c.save();
  c.clearRect && c.clearRect(0, 0, W, H);
  // almond eye shape
  const lid = () => { c.beginPath(); c.moveTo(W * .06, cy); c.quadraticCurveTo(cx, H * .12, W * .94, cy); c.quadraticCurveTo(cx, H * .88, W * .06, cy); c.closePath(); };
  if(!dim){ c.shadowColor = alpha(e.color, .8); c.shadowBlur = size * .12; }
  lid(); c.fillStyle = dim ? "#0b0b0f" : "#f4f1ea"; c.fill();
  c.shadowBlur = 0;
  c.save(); lid(); c.clip && c.clip();
  c.translate(cx, cy);
  fn(c, R * 1.25, { c, col: dim ? "#16161c" : e.color, col2: dim ? null : e.color2, ink: dim ? "#060608" : "#120006", dim }, e);
  c.restore();
  lid(); c.lineWidth = size * .035; c.strokeStyle = dim ? alpha(e.tierColor || "#888", .45) : "#1a0f14"; c.stroke();
  c.restore();
  return true;
}

// ---------------------------------------------------------------- styles
const CSS = `
.ecWrap{padding:.6rem .7rem 1rem;position:relative}
.ecTop{display:flex;flex-wrap:wrap;gap:.5rem;align-items:center;justify-content:space-between;margin-bottom:.55rem}
.ecTop h3{margin:0;font-size:1.05rem;letter-spacing:.02em}
.ecSum{font-size:.82rem;opacity:.8}
.ecFil{display:flex;gap:.35rem;flex-wrap:wrap}
.ecFil button{min-height:34px;padding:.3rem .75rem;border-radius:999px;border:1px solid rgba(255,255,255,.18);background:rgba(20,20,26,.9);color:#eee;font:inherit;font-size:.82rem;cursor:pointer}
.ecFil button.on{background:#e8c66a;color:#1a1408;border-color:#e8c66a;font-weight:700}
.ecGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(158px,1fr));gap:.6rem}
.ecCard{--rc:#888;position:relative;display:flex;flex-direction:column;align-items:center;gap:.25rem;padding:.6rem .5rem .55rem;border-radius:14px;cursor:pointer;text-align:center;color:#eee;font:inherit;
 background:radial-gradient(120% 80% at 50% 0%,color-mix(in srgb,var(--rc) 22%,transparent),rgba(14,14,18,.95) 70%);border:2px solid color-mix(in srgb,var(--rc) 70%,transparent);
 box-shadow:0 0 0 1px rgba(0,0,0,.6) inset,0 6px 18px -10px var(--rc);transition:transform .12s ease,box-shadow .12s ease}
.ecCard:hover,.ecCard:focus-visible{transform:translateY(-2px);box-shadow:0 0 0 1px rgba(0,0,0,.6) inset,0 10px 24px -8px var(--rc);outline:none}
.ecCard.dk{background:radial-gradient(120% 80% at 50% 0%,color-mix(in srgb,var(--rc) 10%,transparent),rgba(8,8,10,.97) 70%);color:#8a8a94}
.ecCard.lk{border-style:dashed}
.ecCard canvas,.ecArt{width:112px;height:112px;display:block}
.ecRar{position:absolute;top:6px;left:8px;font-size:.62rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--rc)}
.ecBadge{position:absolute;top:5px;right:6px;font-size:.6rem;font-weight:800;padding:.1rem .4rem;border-radius:999px;background:#2ad07a;color:#04140a}
.ecBadge.eq{background:#e8c66a;color:#1a1408}.ecBadge.un{background:#555;color:#eee}.ecBadge.sl{background:#7a2030;color:#fff}
.ecName{font-weight:800;font-size:.95rem;color:var(--rc);line-height:1.1}
.ecCard.dk .ecName{color:#9a9aa6;letter-spacing:.2em}
.ecLine{font-size:.72rem;opacity:.85;line-height:1.25}
.ecChips{display:flex;flex-wrap:wrap;gap:3px;justify-content:center}
.ecChips span{font-size:.62rem;padding:.08rem .35rem;border-radius:6px;background:rgba(255,255,255,.08)}
.ecStage{display:flex;gap:3px;justify-content:center}
.ecStage i{width:8px;height:8px;border-radius:50%;background:rgba(255,255,255,.15)}.ecStage i.on{background:var(--rc)}
.ecEmpty{padding:1rem;text-align:center;opacity:.75}
.ecDet{position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.62);padding:12px}
.ecPan{--rc:#888;position:relative;width:min(560px,100%);max-height:calc(100% - 8px);overflow:auto;-webkit-overflow-scrolling:touch;border-radius:16px;padding:1rem 1rem 1.1rem;color:#eee;outline:none;
 background:linear-gradient(180deg,color-mix(in srgb,var(--rc) 18%,#101014),#0d0d11 40%);border:2px solid color-mix(in srgb,var(--rc) 75%,transparent)}
.ecPan header{display:flex;gap:.8rem;align-items:center}
.ecPan header canvas,.ecPan header .ecArt{width:150px;height:150px;flex:0 0 150px}
.ecPan h2{margin:0;color:var(--rc);font-size:1.3rem}
.ecPan h4{margin:.85rem 0 .3rem;font-size:.8rem;letter-spacing:.08em;text-transform:uppercase;opacity:.8}
.ecPan p{margin:.25rem 0;font-size:.86rem;line-height:1.35}
.ecPan ul{margin:.2rem 0;padding-left:1.1rem}.ecPan li{font-size:.85rem;margin:.18rem 0;line-height:1.3}
.ecTech{display:flex;gap:.5rem;padding:.4rem .5rem;margin:.3rem 0;border-radius:10px;background:rgba(255,255,255,.05);border-left:3px solid var(--tc,#888)}
.ecTech b{display:block}.ecTech small{opacity:.8}
.ecX{position:absolute;top:8px;right:10px;width:38px;height:38px;border-radius:50%;border:0;background:rgba(255,255,255,.1);color:#fff;font-size:1.3rem;cursor:pointer}
.ecNav{display:flex;justify-content:space-between;gap:.5rem;margin-top:1rem}
.ecNav button{flex:1;min-height:40px;border-radius:10px;border:1px solid rgba(255,255,255,.18);background:rgba(20,20,26,.9);color:#eee;font:inherit;cursor:pointer}
.ecNote{font-size:.78rem;opacity:.75;font-style:italic}
.ecWrap.ecNarrow .ecGrid{grid-template-columns:repeat(2,minmax(0,1fr));gap:.45rem}
.ecWrap.ecNarrow .ecCard canvas,.ecWrap.ecNarrow .ecCard .ecArt{width:84px;height:84px}
.ecDet.ecSheet{align-items:flex-end;padding:0}
.ecDet.ecSheet .ecPan{width:100%;max-height:92%;border-radius:16px 16px 0 0}
.ecDet.ecSheet .ecPan header canvas,.ecDet.ecSheet .ecPan header .ecArt{width:104px;height:104px;flex-basis:104px}
@media (max-width:520px){.ecGrid{grid-template-columns:repeat(2,minmax(0,1fr));gap:.45rem}.ecCard canvas,.ecArt{width:84px;height:84px}
 .ecDet{align-items:flex-end;padding:0}.ecPan{width:100%;max-height:92%;border-radius:16px 16px 0 0}.ecPan header canvas,.ecPan header .ecArt{width:104px;height:104px;flex-basis:104px}}
.ecEqBar{font-size:.82rem;margin:0 0 .5rem;padding:.4rem .6rem;border-radius:10px;background:rgba(232,198,106,.1);border:1px solid rgba(232,198,106,.3)}
.ecCell{display:flex;flex-direction:column;gap:.3rem;min-width:0}.ecCell>.ecCard{flex:1}
.ecEq{display:flex;gap:.35rem;justify-content:center;align-items:center;flex-wrap:wrap}
.ecEqB{min-height:32px;padding:.25rem .8rem;border-radius:999px;border:1px solid #e8c66a;background:rgba(20,20,26,.9);color:#e8c66a;font:inherit;font-size:.8rem;font-weight:700;cursor:pointer}
.ecEqd{font-size:.78rem;font-weight:800;color:#e8c66a}
.ecEq .ecEqB{min-height:34px;padding:.25rem .6rem;flex:1 1 0;min-width:0}.ecEqB.on{background:#e8c66a;color:#1a1408}
.ecSide{font-size:.66rem;font-weight:800;letter-spacing:.04em;color:#1a1408;background:#e8c66a;border-radius:999px;padding:.05rem .45rem}
.ecEqBar{display:flex;flex-wrap:wrap;gap:.4rem;align-items:center}.ecEqBar .ecEqTxt{flex:1 1 220px}
.ecSyn,.ecSynNote{font-weight:800;color:#e8c66a}.ecSyn{flex-basis:100%}
.ecRes{margin:0 0 .7rem;padding:.7rem .8rem;border-radius:14px;background:rgba(18,18,22,.78);border:1px solid rgba(255,255,255,.1);color:#ececec}
.ecRes h4{margin:0 0 .45rem;font-size:.95rem;letter-spacing:.04em}.ecRes .muted{opacity:.7}
.ecResSlots{display:flex;align-items:center;justify-content:center;gap:.6rem}.ecResSlot{display:flex;flex-direction:column;align-items:center;gap:.25rem;min-width:96px}
.ecResSlot b{font-size:.72rem;letter-spacing:.08em;opacity:.75}.ecResSlot span{font-size:.8rem;font-weight:700;text-align:center}
.ecResEmpty{width:84px;height:84px;border-radius:50%;border:2px dashed rgba(255,255,255,.25);display:flex;align-items:center;justify-content:center;font-size:.75rem;opacity:.6}
.ecResMid{display:flex;flex-direction:column;align-items:center;gap:.2rem;min-width:110px;text-align:center}.ecResMid i{font-style:normal;font-size:.95rem;letter-spacing:.2em}
.ecResMid b{font-size:.78rem}.ecResMid[data-tier="0"] b{color:#d8433a}.ecResMid[data-tier="2"] b{color:#f2f2f2}.ecResMid[data-tier="3"] b{color:#fff;text-shadow:0 0 8px rgba(200,40,58,.7)}
.ecResName{font-weight:800;font-size:1rem;margin:.5rem 0 .15rem;text-align:center}.ecResDesc{font-size:.82rem;opacity:.85;text-align:center;margin:0 0 .4rem}
.ecResCols{display:grid;grid-template-columns:1fr 1fr;gap:.4rem .8rem;font-size:.78rem}.ecResCols ul{margin:.1rem 0;padding-left:1rem}.ecResCols .bad li{color:#e7a0a0}
.ecResAb{margin:.45rem 0;padding:.4rem .55rem;border-radius:10px;background:rgba(255,255,255,.05);font-size:.8rem}.ecResAb.lk{opacity:.75}
.ecResMeter{height:7px;border-radius:4px;background:rgba(255,255,255,.12);overflow:hidden;margin:.25rem 0}.ecResMeter i{display:block;height:100%;background:#e8e8e8}
.ecResMeter[data-t="1"] i{background:#e8c66a}.ecResMeter[data-t="2"] i,.ecResMeter[data-t="3"] i{background:#c8283a}
.ecResLine{font-size:.78rem;opacity:.9}.ecResBtns{display:flex;flex-wrap:wrap;gap:.35rem;margin-top:.45rem}.ecResBtns .ecEqB{border-color:rgba(255,255,255,.35);color:#eee}
.ecResCmp{display:flex;flex-wrap:wrap;gap:.35rem;align-items:center;margin-top:.45rem;font-size:.8rem}.ecResCmp select{background:#1b1b20;color:#eee;border:1px solid rgba(255,255,255,.25);border-radius:8px;min-height:30px}
.ecNarrow .ecResCols{grid-template-columns:1fr}.ecNarrow .ecResSlot{min-width:76px}.ecNarrow .ecResEmpty{width:64px;height:64px}
`;
function ensureCss(){
  if(typeof document === "undefined" || document.getElementById("ecCss")) return;
  const s = document.createElement("style"); s.id = "ecCss"; s.textContent = CSS; (document.head || document.body).append(s);
}

// ---------------------------------------------------------------- UI
function mkH(deps){
  if(typeof deps.h === "function") return deps.h;
  return function h(tag, attrs = {}, ...kids){
    const el = document.createElement(tag);
    for(const [k, v] of Object.entries(attrs || {})){
      if(v == null || v === false) continue;
      if(k === "class") el.className = v;
      else if(k === "style" && typeof v === "object") for(const [a, b] of Object.entries(v)) a.startsWith("--") ? el.style.setProperty(a, b) : el.style[a] = b;
      else if(k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? "" : v);
    }
    for(const c of kids.flat()) if(c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(String(c)));
    return el;
  };
}
function eyeCanvas(h, e, px, dim){
  const cv = h("canvas", { class: "ecCv", width: String(px * 2), height: String(px * 2), "aria-hidden": "true" });
  let ok = false;
  try{ const c = cv.getContext && cv.getContext("2d"); if(c){ c.scale && c.scale(2, 2); ok = drawEye(c, e, px, dim); } }catch(err){ ok = false; }
  if(ok) return cv;
  return h("div", { class: "ecArt", style: { background: dim ? "#0b0b0f" : e.color, borderRadius: "50%" } }); // no canvas: plain disc
}

export function eyeCatalog(deps, app, root, go){
  deps = deps || {};
  const h = mkH(deps);
  try{
    if(!root) return null;
    if(inBleach(app)){ root.append(h("p", { class: "muted ecBleach" }, "The Eye Catalog belongs to the Shinobi world.")); return null; }
    ensureCss();
    const narrow = (() => { try{ return (typeof innerWidth === "number" && innerWidth <= 560) || !!(app && app.isTouch && typeof innerWidth === "number" && innerWidth <= 900); }catch(e){ return false; } })();
    const cardPx = narrow ? 84 : 112, bigPx = narrow ? 104 : 150;
    const sfx = () => { try{ deps.ui && deps.ui(); }catch(e){} };
    let filter = "all", detail = null;
    const wrap = h("div", { class: "ecWrap" + (narrow ? " ecNarrow" : "") + (app && app.isTouch ? " ecTouch" : ""), "data-ec": VER });
    const sum = h("div", { class: "ecSum" }), fil = h("div", { class: "ecFil", role: "tablist" }), grid = h("div", { class: "ecGrid" });
    wrap.append(h("div", { class: "ecTop" }, h("div", {}, h("h3", {}, "👁 Eye Catalog"), sum), fil), grid,
      h("p", { class: "ecNote" }, "Passives only work while your eyes are active. Techniques work like normal jutsu once learned."));
    // up26: Equip / Unequip, only when the opener gives a save-backed equip function (main menu)
    const canEq = !!(app && typeof app.equip === "function");
    const eqBar = h("div", { class: "ecEqBar", "data-eqbar": "eye", style: canEq ? {} : { display: "none" } });
    let eqMsg = "";
    wrap.insertBefore(eqBar, grid);
    // up33: Eye Resonance (needs dojutsu2.js; deps.D2 in tests, the booted module in the game)
    const D2 = deps.D2 || (typeof globalThis !== "undefined" && globalThis.__SL2d2) || null;
    const res = h("div", { class: "ecRes", "data-res": "1" });
    let cmp = null;
    if(D2) wrap.insertBefore(res, eqBar);
    root.append(wrap);
    let list = [];
    const SIDE = { L: "left eye", R: "right eye", B: "both eyes" };
    function doEq(id, side, nm){
      sfx();
      let r = null;
      try{ r = app.equip("eye", id, side); }catch(err){ r = { ok: false, msg: "Could not save. Try again." }; }
      if(r && r.ok){ if(r.profile) app.profile = r.profile;
        eqMsg = side === "A" ? "All your awakened eyes work together again." : id ? `Equipped ${nm} in the ${SIDE[side] || SIDE.B}.` : `Cleared the ${SIDE[side] || SIDE.B}.`; }
      else eqMsg = (r && r.msg) || "Could not equip that eye.";
      const was = detail && detail.getAttribute && detail.getAttribute("data-ecdet");
      paint(); if(was) open(was);
    }
    function eqRow(e){
      if(!canEq || !(app && app.profile) || !e.owned) return null;
      const stop = ev => { try{ ev && ev.stopPropagation && ev.stopPropagation(); }catch(err){} };
      const btn = (side, lb, on) => h("button", { type: "button", class: "ecEqB" + (on ? " on" : ""), "data-equip": e.id, "data-side": side, "aria-pressed": String(on),
        "aria-label": `${on ? "Unequip" : "Equip"} ${e.name} ${on ? "from" : "in"} the ${SIDE[side]}`, onclick: ev => { stop(ev); doEq(on ? null : e.id, side, e.name); } }, lb);
      return h("div", { class: "ecEq" }, btn("L", "Left", !!e.inL), btn("R", "Right", !!e.inR), btn("B", "Both", !!(e.inL && e.inR)));
    }
    const data = () => { list = buildEntries(deps, app); return list; };
    function swapEq(sl){
      sfx();
      try{
        const L = sl.L, R = sl.R;
        let r1 = app.equip("eye", R || null, "L"); if(r1 && r1.profile) app.profile = r1.profile;
        let r2 = app.equip("eye", L || null, "R"); if(r2 && r2.profile) app.profile = r2.profile;
        eqMsg = r1 && r1.ok && r2 && r2.ok ? "Swapped your left and right eyes." : ((r2 && r2.msg) || (r1 && r1.msg) || "Could not swap.");
      }catch(err){ eqMsg = "Could not swap. Try again."; }
      paint();
    }
    function resPaint(){
      if(!D2) return;
      while(res.firstChild) res.removeChild(res.firstChild);
      const p = app && app.profile;
      res.append(h("h4", {}, "\u25c9 Eye Resonance"));
      if(!p){ res.append(h("p", { class: "muted" }, "Load or create a character to see your eye pair.")); return; }
      const own = list.filter(x => x.owned).map(x => x.id), ent = i => list.find(x => x.id === i);
      let sl = slotsOf(p, own), auto = false;
      if(!sl.L && !sl.R && own.length){
        auto = true;
        const rank = own.filter(i => D2.EYES.includes(i)).sort((x, y) => (D2.POWER[y] || 0) - (D2.POWER[x] || 0));
        const L = rank[0], cl = closureOf(deps.DOJUTSU, L);
        sl = { L, R: rank.find(x => x !== L && !cl.has(x)) || L };
      }
      const c = (sl.L || sl.R) ? (D2.forP ? D2.forP(D2.combo(sl.L, sl.R), p) : D2.combo(sl.L, sl.R)) : null;
      const st = D2.state ? (() => { try{ return D2.state(p); }catch(e){ return null; } })() : null;
      const o = D2.ocu(p), strain = Math.round(o.s), ti = D2.tierIdx(o.s);
      const disc = c ? (c.single || !!(o.disc[c.key] && o.disc[c.key].d)) : false;
      const slot = (side, id) => { const e = id && ent(id);
        return h("div", { class: "ecResSlot", "data-resslot": side }, h("b", {}, side === "L" ? "LEFT" : "RIGHT"),
          e ? eyeCanvas(h, e, narrow ? 64 : 84, false) : h("div", { class: "ecResEmpty" }, "Empty"), h("span", {}, e ? e.name : "No eye")); };
      res.append(h("div", { class: "ecResSlots" }, slot("L", sl.L),
        h("div", { class: "ecResMid", "data-tier": c ? String(c.tier) : "", "data-restier": c ? c.tierName : "" },
          h("i", {}, c ? "\u25c6".repeat(c.tier + 1) + "\u25c7".repeat(3 - c.tier) : "\u25c7\u25c7\u25c7\u25c7"),
          h("b", {}, c ? (c.single ? "Single eye" : c.tierName) : "No pair"), auto ? h("small", { class: "muted" }, "Auto pair (nothing equipped)") : null),
        slot("R", sl.R)));
      if(!c){ res.append(h("p", { class: "muted" }, "Awaken an eye to start building resonance.")); }
      else {
        res.append(h("div", { class: "ecResName", "data-resname": disc ? c.name : "???" }, disc ? c.name : "Unknown resonance"),
          h("p", { class: "ecResDesc" }, disc ? c.desc : `Fight with this pair (eyes on) for ${D2.CFG.discoverSec} s to learn what it does. Its numbers already apply.`));
        res.append(h("div", { class: "ecResCols" },
          h("div", {}, h("b", {}, "Combo passives"), c.passives.length ? h("ul", {}, c.passives.map(t => h("li", {}, t))) : h("p", { class: "muted" }, "None")),
          h("div", {}, h("b", {}, "Drawbacks"), c.drawbacks.length ? h("ul", { class: "bad" }, c.drawbacks.map(t => h("li", {}, t))) : h("p", { class: "muted" }, "None"))));
        if(c.ability){
          const d = o.disc[c.key] || {}, on = !!d.on;
          res.append(h("div", { class: "ecResAb" + (on ? "" : " lk"), "data-resab": on ? "on" : "locked" }, h("b", {}, (on ? "\u2726 " : "\u25cb ") + (disc ? c.ability.name : "Hidden combo ability")),
            h("div", {}, disc ? c.ability.desc : "Discover this pair first."),
            !on && disc && c.trial ? h("small", { class: "muted" }, `To unlock: ${c.trial.txt} (${Math.min(c.trial.n, Math.floor(d.u || 0))} / ${c.trial.n})`) : null));
        } else if(!c.single) res.append(h("div", { class: "ecResAb lk" }, "No combo ability for this pair: its passives are its strength."));
        const eyeT = [sl.L, sl.R].filter((x, i, a) => x && a.indexOf(x) === i).map(ent).filter(Boolean);
        const techs = eyeT.flatMap(e => e.techs.map(t => t.name));
        if(techs.length) res.append(h("p", { class: "ecResLine" }, "Eye abilities: " + techs.join(" \u00b7 ")));
      }
      res.append(h("div", { class: "ecResLine", "data-resstrain": String(strain) }, `Ocular strain: ${D2.CFG.tiers[ti][1]} ${strain}%` + (o.lk > 0 ? ` \u00b7 eyes locked ${Math.ceil(o.lk)} s` : "")),
        h("div", { class: "ecResMeter", "data-t": String(ti) }, h("i", { style: { width: strain + "%" } })),
        h("div", { class: "ecResLine", "data-resrisk": "1" }, "Backlash risk: " + D2.backlashRisk(o.s, c)));
      const btns = h("div", { class: "ecResBtns" });
      if(canEq && !auto){
        if(sl.L) btns.append(h("button", { type: "button", class: "ecEqB", "data-resun": "L", onclick: () => doEq(null, "L", "") }, "Unequip left"));
        if(sl.R) btns.append(h("button", { type: "button", class: "ecEqB", "data-resun": "R", onclick: () => doEq(null, "R", "") }, "Unequip right"));
        if(sl.L !== sl.R) btns.append(h("button", { type: "button", class: "ecEqB", "data-resswap": "1", onclick: () => swapEq(sl) }, "Swap"));
      }
      btns.append(h("button", { type: "button", class: "ecEqB", "data-rescmp": "1", onclick: () => { sfx(); cmp = cmp ? null : { a: sl.L || own[0] || "", b: sl.R || "" }; resPaint(); } }, cmp ? "Close compare" : "Compare"));
      res.append(btns);
      if(cmp){
        const opts = list.filter(x => x.discovered && D2.EYES.includes(x.id));
        const sel = (k) => { const el = h("select", { "data-rescmpsel": k, onchange: ev => { cmp[k] = ev.target.value; resPaint(); } },
          h("option", { value: "" }, k === "b" ? "(no second eye)" : "Pick an eye"), ...opts.map(x => h("option", { value: x.id }, x.name)));
          try{ el.value = cmp[k] || ""; }catch(e){} return el; };
        const cc = cmp.a || cmp.b ? D2.combo(cmp.a || null, cmp.b || null) : null;
        const cd = cc && (cc.single || !!(o.disc[cc.key] && o.disc[cc.key].d));
        res.append(h("div", { class: "ecResCmp", "data-rescmpout": cc ? cc.key : "" }, sel("a"), "+", sel("b"),
          cc ? h("span", {}, `${cc.single ? "Single eye" : cc.tierName} \u00b7 ${cd ? cc.name : "unknown resonance"} \u00b7 ${cc.passives.slice(0, 3).join(", ") || "no bonuses"}${cc.drawbacks.length ? " \u00b7 " + cc.drawbacks[0] : ""}`) : null));
      }
    }
    function card(e){
      const dim = !e.discovered;
      const badge = e.active ? h("span", { class: "ecBadge" }, "ACTIVE") : e.equipped ? h("span", { class: "ecBadge eq" }, "EQUIPPED")
        : e.sealed ? h("span", { class: "ecBadge sl" }, "SEALED") : e.unobtainable ? h("span", { class: "ecBadge un" }, "UNOBTAINABLE") : null;
      const pips = e.discovered && e.maxStage > 1 ? h("div", { class: "ecStage", "aria-label": `Stage ${e.stage} of ${e.maxStage}` },
        Array.from({ length: e.maxStage }, (_, i) => h("i", { class: i < e.stage ? "on" : "" }))) : null;
      const chips = dim ? null : h("div", { class: "ecChips" }, e.passives.slice(0, 3).map(p => h("span", {}, p.short)),
        e.techs.length ? h("span", {}, `${e.techs.length} tech${e.techs.length > 1 ? "s" : ""}`) : null);
      const b = h("button", { class: "ecCard" + (dim ? " dk" : " own") + (e.locked ? " lk" : "") + (e.active ? " act" : ""), type: "button",
        "data-eye": e.id, "data-state": e.owned ? "owned" : e.discovered ? "seen" : "undiscovered", style: { "--rc": e.tierColor },
        "aria-label": dim ? `Undiscovered ${e.tier} eye` : `${e.name}, ${e.tier}`, onclick: () => { sfx(); open(e.id); } },
        h("span", { class: "ecRar" }, e.tier), badge, eyeCanvas(h, e, cardPx, dim),
        h("div", { class: "ecName" }, dim ? "???" : e.name), pips,
        e.picked ? h("div", { class: "ecSide", "data-sides": (e.inL ? "L" : "") + (e.inR ? "R" : "") }, e.inL && e.inR ? "L + R" : e.inL ? "L" : "R") : null,
        h("div", { class: "ecLine" }, dim ? e.hint : e.unobtainable ? "Unobtainable right now" : e.owned ? (e.maxStage > 1 ? (e.stageNames && e.stageNames[e.stage - 1]) || "Stage " + e.stage : "Owned") : e.sealed ? "Sealed: cannot be used right now" : "Seen"),
        dim ? null : h("div", { class: "ecLine ecKey" }, `Key ${e.key} · no chakra upkeep`), chips);
      return canEq ? h("div", { class: "ecCell", "data-eyecell": e.id }, b, eqRow(e)) : b;
    }
    function paint(){
      data();
      const own = list.filter(e => e.owned).length, und = list.filter(e => !e.discovered).length;
      sum.textContent = `${list.length - und} of ${list.length} discovered · eyes ${eyesOnOf(deps, app && app.profile) ? "active" : "off"}`;
      if(canEq){
        while(eqBar.firstChild) eqBar.removeChild(eqBar.firstChild);
        const sl = slotsOf(app && app.profile, list.filter(x => x.owned).map(x => x.id)), nmOf = i => { const x = list.find(y => y.id === i); return x ? x.name : i; };
        if(!(app && app.profile)) eqBar.append(h("span", { class: "ecEqTxt" }, "Load or create a character to equip eyes."));
        else {
          eqBar.append(h("span", { class: "ecEqTxt" }, (eqMsg ? eqMsg + " " : "") + (sl.L || sl.R
            ? `Left eye: ${sl.L ? nmOf(sl.L) : D2 ? "empty" : "same as right"} \u00b7 Right eye: ${sl.R ? nmOf(sl.R) : D2 ? "empty" : "same as left"}. Only these (and the eyes they include) work in battle.`
            : own ? "No eye picked: all your awakened eyes work together. Equip one per eye, or the same eye in both." : "Awaken an eye to equip it.")));
          if(sl.L || sl.R) eqBar.append(h("button", { type: "button", class: "ecEqB", "data-eqreset": "1", onclick: () => doEq(null, "A", "") }, "All awakened"));
          if(synergyOf(deps.DOJUTSU, sl) && (!globalThis.__SLsusOk || globalThis.__SLsusOk(app && app.profile))) eqBar.append(h("div", { class: "ecSyn", "data-syn": "1" }, SYNERGY_TEXT));
        }
      }
      try{ resPaint(); }catch(err){ try{ console.warn("eye resonance", err); }catch(e){} }
      while(fil.firstChild) fil.removeChild(fil.firstChild);
      for(const [k, lb, n] of [["all", "All", list.length], ["owned", "Owned", own], ["undiscovered", "Undiscovered", und]])
        fil.append(h("button", { type: "button", role: "tab", "aria-selected": String(filter === k), class: filter === k ? "on" : "", "data-ecf": k,
          onclick: () => { sfx(); filter = k; paint(); } }, `${lb} ${n}`));
      while(grid.firstChild) grid.removeChild(grid.firstChild);
      const shown = filterEntries(list, filter);
      if(!shown.length) grid.append(h("div", { class: "ecEmpty" }, filter === "owned" ? "You have not awakened any eyes yet." : "Every eye has been discovered."));
      for(const e of shown) grid.append(card(e));
    }
    function close(){ if(detail){ detail.remove(); detail = null; } }
    function open(id){
      close();
      const shown = filterEntries(list, filter), idx = shown.findIndex(x => x.id === id), e = shown[idx] || list.find(x => x.id === id);
      if(!e) return;
      const dim = !e.discovered, blk = (t, ...kids) => [h("h4", {}, t), ...kids];
      const body = [];
      if(dim){
        body.push(...blk("How to find it", h("p", {}, e.hint)));
        body.push(...blk("Powers", h("p", { class: "ecNote" }, "Hidden until you discover this eye.")));
      } else {
        if(e.desc) body.push(h("p", { class: "ecNote" }, e.desc));
        body.push(...blk("How to obtain", h("p", {}, e.how),
          e.evos.length ? h("ul", {}, e.evos.map(v => h("li", { "data-evo": v.id }, h("b", {}, v.name), v.need ? ` (${v.need})` : "", v.fx ? `: ${v.fx}` : ""))) : null));
        body.push(...blk("Activation", h("p", {}, `Press ${e.key}${app && app.isTouch ? " or tap the 👁 button" : ""} to switch your eyes on or off. Keeping them on costs no chakra; techniques cost chakra when cast.`),
          e.extraKeys.length ? h("ul", {}, e.extraKeys.map(k => h("li", {}, `${k.label}: ${k.key}`))) : null));
        const pas = [...e.passives.map(p => p.text)];
        for(const im of e.implies) pas.push(`Includes the ${im.name}${im.stageName ? " (" + im.stageName + ")" : ""}: its passives apply too`);
        pas.push(...e.notes);
        body.push(...blk("Passives (only while active)", pas.length ? h("ul", { class: "ecPas" }, pas.map(t => h("li", {}, t))) : h("p", {}, "No passives of its own.")));
        if(e.stageFx) body.push(...blk("Stages", h("ul", {}, e.stageFx.map(s => h("li", { class: e.stage >= s.stage ? "on" : "" }, h("b", {}, `${e.stage >= s.stage ? "✔" : "·"} ${s.stage} ${s.name}: `), s.fx.join(" · "))))));
        body.push(...blk("Techniques", e.techs.length ? h("div", {}, e.techs.map(t => h("div", { class: "ecTech", "data-tech": t.id, style: { "--tc": t.color } },
          h("span", {}, t.icon), h("div", {}, h("b", {}, t.name + (t.from ? ` · ${t.from}` : "")),
            h("small", {}, `${t.power ? t.power + " power · " : ""}${t.cost} chakra · ${t.cooldown} s cooldown`), h("div", { class: "ecLine" }, t.desc)))),
          ...e.acts.map(a => h("div", { class: "ecTech", "data-tech": "act-" + a.name, style: { "--tc": e.color } }, h("span", {}, a.icon),
            h("div", {}, h("b", {}, `${a.name} · ${a.keyLabel}`), h("small", {}, `${a.cost} chakra · ${a.cooldown} s cooldown`), h("div", { class: "ecLine" }, a.desc)))))
          : h("p", {}, "No techniques of its own.")));
        if(e.owned && (e.xp || e.bosses)) body.push(h("p", { class: "ecLine" }, `Eye XP ${e.xp} · bosses ${e.bosses}`));
      }
      const clanTxt = e.clans.length ? e.clans.map(c => c.name + (c.tier ? ` (${c.tier})` : "")).join(" · ") : e.ownerOnly ? "Owner only" : "";
      const pan = h("div", { class: "ecPan", role: "dialog", "aria-modal": "true", "aria-label": dim ? "Undiscovered eye" : e.name, tabindex: "-1", style: { "--rc": e.tierColor }, "data-eye": e.id },
        h("button", { class: "ecX", type: "button", "aria-label": "Close", onclick: () => { sfx(); close(); } }, "×"),
        h("header", {}, eyeCanvas(h, e, bigPx, dim), h("div", {},
          h("h2", {}, dim ? "???" : e.name + (e.jp ? " " + e.jp : "")),
          h("div", { class: "ecLine", style: { color: e.tierColor, fontWeight: "800" } }, e.tier + (e.unobtainable ? " · Unobtainable" : "")),
          clanTxt ? h("div", { class: "ecLine" }, (e.lin ? "Native to: " : "") + clanTxt) : null,
          !dim && e.origin ? h("div", { class: "ecLine", "data-origin": e.origin, style: { color: e.origin === "native" ? "#59d18a" : "#b46bff", fontWeight: "700" } }, e.origin === "native" ? "Native eye: your clan's own (better compatibility, less strain)" : `Acquired eye \u00b7 Attunement ${e.att.name} (${e.att.level}/5)${e.att.next != null ? ` \u00b7 ${e.att.xp}/${e.att.next}` : " \u00b7 max"}`) : null,
          e.lin && e.lin.steps && e.lin.steps.length && !e.owned ? h("div", { class: "ecLine ecAcq", "data-acq": e.id }, h("b", {}, "Acquire it: "), e.lin.how, ...e.lin.steps.map((s, i) => h("div", { class: "ecLine", style: { opacity: s.done ? ".6" : "1" } }, `${s.done ? "\u2714" : s.cur ? "\u25b6" : (i + 1) + "."} ${s.txt}`))) : null,
          !dim && e.maxStage > 1 ? h("div", { class: "ecLine" }, e.owned ? `Stage ${e.stage} / ${e.maxStage}` : `${e.maxStage} stages`) : null,
          e.active ? h("div", { class: "ecLine", style: { color: "#2ad07a" } }, "Active now") : e.equipped ? h("div", { class: "ecLine", style: { color: "#e8c66a" } }, "Equipped (eyes off)") : null, eqRow(e),
          !dim && (e.id === "eternal" || closureOf(deps.DOJUTSU, e.id).has("rinnegan")) ? h("div", { class: "ecLine ecSynNote" }, synergyOf(deps.DOJUTSU, slotsOf(app && app.profile, list.filter(x => x.owned).map(x => x.id))) ? SYNERGY_TEXT + " (active)" : `Pair it with ${e.id === "eternal" ? "a Ripple Eye" : "the Undying Mirror Eye"} in your other eye: Spirit Colossus without backlash.`) : null)),
        ...body,
        shown.length > 1 && idx >= 0 ? h("div", { class: "ecNav" },
          h("button", { type: "button", "data-ecnav": "-1", onclick: () => { sfx(); open(shown[(idx - 1 + shown.length) % shown.length].id); } }, "‹ Previous"),
          h("button", { type: "button", "data-ecnav": "1", onclick: () => { sfx(); open(shown[(idx + 1) % shown.length].id); } }, "Next ›")) : null);
      pan.addEventListener("keydown", ev => {
        if(ev.key === "Escape" || ev.code === "Escape"){ ev.preventDefault && ev.preventDefault(); ev.stopPropagation && ev.stopPropagation(); close(); }
        else if(ev.key === "ArrowRight" || ev.key === "ArrowLeft"){ ev.stopPropagation && ev.stopPropagation(); const b = pan.querySelector(`[data-ecnav="${ev.key === "ArrowRight" ? 1 : -1}"]`); b && b.click(); }
      });
      detail = h("div", { class: "ecDet" + (narrow ? " ecSheet" : ""), "data-ecdet": e.id, onclick: ev => { if(ev.target === detail){ sfx(); close(); } } }, pan);
      wrap.append(detail);
      try{ pan.focus && pan.focus(); }catch(err){}
    }
    paint();
    return { refresh: paint, open, close, get entries(){ return list.slice(); }, get filter(){ return filter; }, setFilter(f){ filter = f; paint(); }, root: wrap };
  }catch(err){
    try{ console.warn("eye catalog", err); root.append(h("p", { class: "muted" }, "The Eye Catalog could not open. Reopen it in a moment.")); }catch(e){}
    return null;
  }
}
try{ globalThis.__slJN && globalThis.__slJN.mod("eyecat", { STATIC }); }catch(e){} export { STATIC, ORDER, VER };
