/* ============================================================
   Shinobi Legacy: Remastered - Story Mode "The Living Shinobi Chronicles" (up62), engine core.
   Pure logic, no DOM, no three.js, no network: runs in the browser and in node tests.
   - campaign save (profile.story inside the STORY profile only), versioned schema, validation, migration,
     checkpoints, corrupted-save recovery, completed chapters never reset (monotonic union on every repair)
   - life model: age, era, chapter, village, clan, family, squad, sensei, memories, choices, relationships, timeline
   - data-driven content: eras -> chapters -> beats (cinematic / dialogue / mission) -> missions -> stages -> objectives
   - requirements gating, mission state machine, 17 objective trackers fed by plain events, rewards paid once,
     failure branches, dialogue graph with conditions and choice effects, name table substitution
   The runtime (story_rt.js) turns real game events into the plain events below; this file never touches the game.
   ============================================================ */
export const VERSION = "up62";
export const SCHEMA = 1;
export const OBJ_TYPES = ["defeat", "protect", "survive", "reach", "investigate", "find", "rescue", "track", "escort",
  "defend", "timed", "boss", "escape", "stealth", "team", "collect", "interact"];
export const CP_KEEP = 6;
const now = () => Date.now();
const isObj = o => !!o && typeof o === "object" && !Array.isArray(o);
const num = (x, d) => Number.isFinite(+x) ? +x : (d || 0);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const uniq = a => [...new Set((Array.isArray(a) ? a : []).filter(x => typeof x === "string" && x))];
const dist = (a, b) => Math.hypot((a[0] || 0) - (b[0] || 0), (a[1] || 0) - (b[1] || 0));
const clone = o => JSON.parse(JSON.stringify(o));

/* ---------- name table + text formatting ---------- */
let NAMES = {};
export function setNames(t){ NAMES = isObj(t) ? Object.assign({}, t.names || t) : {}; return NAMES; }
export function nameOf(k){ const v = NAMES[k]; return typeof v === "string" ? v : (isObj(v) && typeof v.display === "string" ? v.display : k); }
/* {n:key} name table, {player} {given} {surname} {mother} {father} {carrier} {village} {clan} {elder} ... from ctx.vars */
export function fmt(text, vars){
  const v = vars || {};
  return String(text == null ? "" : text).replace(/\{(n:)?([a-zA-Z0-9_]+)\}/g, (m, n, k) => n ? nameOf(k) : (v[k] != null ? String(v[k]) : m));
}
export function varsOf(st, extra){
  const L = (st && st.life) || {}, P = L.parents || {};
  const carrier = L.carrier === "father" ? (P.father && P.father.name) : (P.mother && P.mother.name);
  return Object.assign({
    player: [L.given, L.surname].filter(Boolean).join(" ") || "you", given: L.given || "you", surname: L.surname || "",
    mother: (P.mother && P.mother.name) || "your mother", father: (P.father && P.father.name) || "your father",
    carrier: carrier || "your parent", village: L.villageName || "the village", clan: L.clanName || "your family",
    age: L.age == null ? 0 : L.age
  }, extra || {});
}

/* ---------- schema ---------- */
export function fresh(o){
  o = o || {};
  return {
    v: SCHEMA, charKey: String(o.charKey || ""), created: o.created || now(), savedAt: 0,
    life: {
      given: String(o.given || "").slice(0, 16), surname: String(o.surname || "").slice(0, 20),
      age: 0, era: o.era || "e0_origins", chapter: null, village: o.village || "leaf", villageName: o.villageName || "",
      clan: o.clan || "", clanName: o.clanName || "", origin: o.origin || "standard", birth: o.birth || "dawn",
      family: o.family || "both", parents: isObj(o.parents) ? clone(o.parents) : {}, carrier: o.carrier || "mother",
      squad: null, sensei: null, home: null, seal: null, nature: null
    },
    done: { chapters: [], missions: [], beats: [] },
    failed: [], cur: null, flags: {}, memories: [], choices: [], rel: {}, timeline: [], paid: [], spots: {},
    cps: [], stats: { fails: 0, deaths: 0, played: 0 },
    settings: { skipSeen: false, textSpeed: 1, waypoint: true, tracker: true, music: true }
  };
}
const LIFE_KEYS = ["given", "surname", "age", "era", "chapter", "village", "villageName", "clan", "clanName", "origin", "birth", "family", "parents", "carrier", "squad", "sensei", "home", "seal", "nature"];
export function validate(st){
  const e = [];
  if(!isObj(st)) return { ok: false, errors: ["not an object"] };
  if(st.v !== SCHEMA) e.push("schema " + st.v);
  if(!isObj(st.life)) e.push("life");
  else { if(!Number.isFinite(st.life.age) || st.life.age < 0 || st.life.age > 80) e.push("age"); if(typeof st.life.era !== "string") e.push("era"); if(!isObj(st.life.parents)) e.push("parents"); }
  if(!isObj(st.done) || !Array.isArray(st.done.chapters) || !Array.isArray(st.done.missions) || !Array.isArray(st.done.beats)) e.push("done");
  for(const k of ["failed", "memories", "choices", "timeline", "paid", "cps"]) if(!Array.isArray(st[k])) e.push(k);
  for(const k of ["flags", "rel", "spots", "settings", "stats"]) if(!isObj(st[k])) e.push(k);
  if(st.cur != null && !(isObj(st.cur) && typeof st.cur.chapter === "string" && Number.isInteger(st.cur.beat) && st.cur.beat >= 0)) e.push("cur");
  if(isObj(st.rel)) for(const [id, r] of Object.entries(st.rel)) if(!isObj(r)) e.push("rel." + id);
  return { ok: !e.length, errors: e };
}
/* migrations: from 0 (unversioned / pre-release shapes) to SCHEMA. Each step is pure and idempotent. */
export const MIGRATIONS = {
  0(o){
    const f = fresh();
    const out = Object.assign(f, {});
    if(isObj(o)){
      out.charKey = String(o.charKey || o.char || ""); out.created = num(o.created, now());
      const L = isObj(o.life) ? o.life : o;
      for(const k of LIFE_KEYS) if(L[k] !== undefined) out.life[k] = L[k];
      if(Number.isFinite(+L.ageMonths) && L.age === undefined) out.life.age = Math.floor(+L.ageMonths / 12);
      out.life.age = clamp(Math.floor(num(out.life.age, 0)), 0, 80);
      if(!isObj(out.life.parents)) out.life.parents = {};
      const d = o.done;
      if(Array.isArray(d)) out.done.chapters = uniq(d);                  // old shape: done = [chapterIds]
      else if(isObj(d)){ for(const k of ["chapters", "missions", "beats"]) out.done[k] = isObj(d[k]) ? uniq(Object.keys(d[k]).filter(x => d[k][x])) : uniq(d[k]); }
      if(Array.isArray(o.completed)) out.done.chapters = uniq(out.done.chapters.concat(o.completed));
      out.flags = isObj(o.flags) ? o.flags : {};
      out.rel = isObj(o.rel) ? o.rel : isObj(o.rels) ? o.rels : {};
      for(const k of ["memories", "choices", "timeline", "failed", "paid"]) out[k] = Array.isArray(o[k]) ? o[k] : [];
      if(isObj(o.cur) && typeof o.cur.chapter === "string") out.cur = { chapter: o.cur.chapter, beat: Math.max(0, num(o.cur.beat, 0) | 0), m: null };
      if(isObj(o.settings)) Object.assign(out.settings, o.settings);
      if(isObj(o.spots)) out.spots = o.spots;
    }
    out.v = 1; return out;
  }
};
export function migrate(raw){
  let o = raw;
  if(typeof o === "string"){ try{ o = JSON.parse(o); }catch(e){ return null; } }
  if(!isObj(o)) return null;
  let v = Number.isInteger(o.v) ? o.v : 0, guard = 0;
  if(v > SCHEMA) return null;                                   // from a newer build: never downgrade-mangle it
  while(v < SCHEMA && guard++ < 20){ const m = MIGRATIONS[v]; if(!m) return null; o = m(o); v = o.v; }
  return repair(o);
}
/* fill anything missing without touching what is there (used after migration and on every load) */
export function repair(st){
  const f = fresh();
  if(!isObj(st)) return f;
  for(const k of Object.keys(f)) if(st[k] === undefined || st[k] === null && k !== "cur") st[k] = f[k];
  if(!isObj(st.life)) st.life = f.life;
  for(const k of LIFE_KEYS) if(st.life[k] === undefined) st.life[k] = f.life[k];
  st.life.age = clamp(Math.floor(num(st.life.age, 0)), 0, 80);
  if(!isObj(st.life.parents)) st.life.parents = {};
  if(!isObj(st.done)) st.done = f.done;
  for(const k of ["chapters", "missions", "beats"]) st.done[k] = uniq(st.done[k]);
  for(const k of ["failed", "memories", "choices", "timeline", "paid", "cps"]) if(!Array.isArray(st[k])) st[k] = [];
  for(const k of ["flags", "rel", "spots", "settings", "stats"]) if(!isObj(st[k])) st[k] = isObj(f[k]) ? f[k] : {};
  st.settings = Object.assign({}, f.settings, st.settings);
  for(const [id, r] of Object.entries(st.rel)) if(!isObj(r)) delete st.rel[id];
  if(st.cur != null && !(isObj(st.cur) && typeof st.cur.chapter === "string" && Number.isInteger(st.cur.beat) && st.cur.beat >= 0)) st.cur = null;
  st.v = SCHEMA;
  return st;
}

/* ---------- checkpoints + recovery ---------- */
function snap(st){ const c = Object.assign({}, st); delete c.cps; return JSON.stringify(c); }
export function checkpoint(st, kind, id){
  const cp = { id: String(id || kind), kind: String(kind || "manual"), at: now(), age: st.life.age, chapter: st.life.chapter, data: snap(st) };
  st.cps = (st.cps || []).filter(c => c && c.kind + ":" + c.id !== cp.kind + ":" + cp.id).concat(cp).slice(-CP_KEEP);
  return cp;
}
export function lastCheckpoint(st){ const a = (st && st.cps) || []; for(let i = a.length - 1; i >= 0; i--){ const s = cpState(a[i]); if(s) return { cp: a[i], st: s }; } return null; }
export function cpState(cp){ try{ const s = migrate(JSON.parse(cp.data)); return s && validate(s).ok ? s : null; }catch(e){ return null; } }
/* everything that is ever completed, from every copy we have, is kept: chapters are never reset */
export function unionDone(dst, ...srcs){
  for(const s of srcs){ if(!s || !s.done) continue; for(const k of ["chapters", "missions", "beats"]) dst.done[k] = uniq(dst.done[k].concat(s.done[k] || [])); dst.paid = uniq(dst.paid.concat(s.paid || [])); }
  return dst;
}
/* load the story block of a profile: validate, migrate, recover from the newest good checkpoint (in the block itself
   or in a shadow copy), never lose completed chapters. Returns { st, recovered, from } */
export function load(raw, shadow){
  let st = null, from = "save", recovered = false;
  const sh = (() => { try{ const s = typeof shadow === "string" ? JSON.parse(shadow) : shadow; return isObj(s) ? s : null; }catch(e){ return null; } })();
  /* a block written by this schema must be intact as written: repair() (inside migrate) would quietly replace a broken life */
  const intact = !(isObj(raw) && raw.v === SCHEMA) || validate(raw).ok;
  try{ st = migrate(raw); }catch(e){ st = null; }
  if(st && intact && validate(st).ok) return { st: unionDone(st, sh && cpState({ data: sh.data || "" })), recovered, from };
  recovered = true; st = null;
  const cands = [];
  if(isObj(raw) && Array.isArray(raw.cps)) for(const c of raw.cps) cands.push(c);
  if(sh) cands.push(sh);
  cands.sort((a, b) => num(b && b.at) - num(a && a.at));
  for(const c of cands){ const s = cpState(c); if(s){ st = s; from = "checkpoint:" + c.kind + ":" + c.id; break; } }
  if(!st){ st = fresh(); from = "fresh"; if(isObj(raw) && isObj(raw.life)) for(const k of LIFE_KEYS) if(raw.life[k] !== undefined) st.life[k] = raw.life[k]; repair(st); }
  for(const c of cands){ const s = cpState(c); if(s) unionDone(st, s); }
  try{ if(isObj(raw) && isObj(raw.done)) unionDone(st, { done: { chapters: uniq(raw.done.chapters), missions: uniq(raw.done.missions), beats: uniq(raw.done.beats) } }); }catch(e){}
  st.cps = isObj(raw) && Array.isArray(raw.cps) ? raw.cps.filter(c => cpState(c)) : [];
  return { st, recovered, from };
}

/* ---------- life model ---------- */
export function setFlag(st, k, v){ if(typeof k === "string" && k) st.flags[k] = v === undefined ? true : v; }
export function hasFlag(st, k){ return !!(st && st.flags && st.flags[k]); }
export function addMemory(st, m, vars){
  if(!m || !m.id || st.memories.some(x => x.id === m.id)) return false;
  st.memories.push({ id: m.id, title: fmt(m.title || "", vars), text: fmt(m.text || "", vars), age: st.life.age, era: st.life.era, chapter: st.life.chapter, at: now(), tone: m.tone || "warm" });
  return true;
}
export function addTimeline(st, e, vars){
  if(!e || !e.id || st.timeline.some(x => x.id === e.id)) return false;
  st.timeline.push({ id: e.id, title: fmt(e.title || "", vars), text: fmt(e.text || "", vars), age: e.age != null ? e.age : st.life.age, era: e.era || st.life.era, kind: e.kind || "life", at: now(), canon: !!e.canon });
  st.timeline.sort((a, b) => a.age - b.age || a.at - b.at);
  return true;
}
export const REL_KEYS = ["trust", "friendship", "rivalry", "respect"];
export function rel(st, id, meta){
  if(!st.rel[id]) st.rel[id] = { name: "", role: "", trust: 0, friendship: 0, rivalry: 0, respect: 0, flags: [], met: st.life.age };
  const r = st.rel[id]; for(const k of REL_KEYS) if(!Number.isFinite(r[k])) r[k] = 0; if(!Array.isArray(r.flags)) r.flags = [];
  if(meta){ if(meta.name) r.name = meta.name; if(meta.role) r.role = meta.role; if(meta.portrait) r.portrait = meta.portrait; }
  return r;
}
export function relChange(st, id, delta, meta){
  const r = rel(st, id, meta || (delta && (delta.name || delta.role) ? { name: delta.name, role: delta.role } : null));
  for(const k of REL_KEYS) if(delta && Number.isFinite(+delta[k])) r[k] = clamp(r[k] + +delta[k], -100, 100);
  if(delta && delta.flag && !r.flags.includes(delta.flag)) r.flags.push(delta.flag);
  return r;
}
/* "$carrier" -> the life field that names a relationship id (mother / father / guardian) */
export function relId(st, id){ return typeof id === "string" && id.charAt(0) === "$" ? (st.life[id.slice(1)] || null) : id; }
export function logChoice(st, id, choice, text){ st.choices.push({ id, choice, text: String(text || "").slice(0, 160), age: st.life.age, chapter: st.life.chapter, at: now() }); }

/* ---------- requirements ---------- */
/* ctx: { st, profile, rankIdx } ; req keys: ageMin ageMax era eras rankMin rankMax flags notFlags clan village origin done notDone memory rel */
export function reqOk(req, ctx){ return reqWhy(req, ctx) === ""; }
export function reqWhy(req, ctx){
  if(!req) return "";
  const st = ctx && ctx.st; if(!st) return "no story";
  const L = st.life, a = L.age;
  const arr = v => Array.isArray(v) ? v : v == null ? [] : [v];
  if(req.ageMin != null && a < req.ageMin) return "age " + req.ageMin + "+";
  if(req.ageMax != null && a > req.ageMax) return "age up to " + req.ageMax;
  if(req.era && L.era !== req.era) return "era";
  if(req.eras && !arr(req.eras).includes(L.era)) return "era";
  const ri = ctx.rankIdx != null ? ctx.rankIdx : 0;
  if(req.rankMin != null && ri < req.rankMin) return "rank";
  if(req.rankMax != null && ri > req.rankMax) return "rank";
  for(const f of arr(req.flags)) if(!hasFlag(st, f)) return "flag " + f;
  for(const f of arr(req.notFlags)) if(hasFlag(st, f)) return "flag !" + f;
  if(req.clan && !arr(req.clan).includes(L.clan)) return "clan";
  if(req.notClan && arr(req.notClan).includes(L.clan)) return "clan";
  if(req.village && !arr(req.village).includes(L.village)) return "village";
  if(req.origin && !arr(req.origin).includes(L.origin) && !arr(req.origin).includes(String(L.origin).charAt(0))) return "origin";
  if(req.family && !arr(req.family).includes(L.family)) return "family";
  for(const d of arr(req.done)) if(!st.done.chapters.includes(d) && !st.done.missions.includes(d)) return "needs " + d;
  for(const d of arr(req.notDone)) if(st.done.chapters.includes(d) || st.done.missions.includes(d)) return "done " + d;
  for(const m of arr(req.memory)) if(!st.memories.some(x => x.id === m)) return "memory";
  if(isObj(req.rel)) for(const [id, c] of Object.entries(req.rel)){ const r = st.rel[id] || {}; for(const [k, v] of Object.entries(c || {})){ const x = num(r[k]); if(typeof v === "number" ? x < v : !cmp(x, v)) return "rel " + id; } }
  if(req.any && !arr(req.any).some(q => reqOk(q, ctx))) return "any";
  return "";
}
function cmp(x, s){ const m = String(s).match(/^(>=|<=|>|<|==)\s*(-?\d+)$/); if(!m) return true; const y = +m[2]; return m[1] === ">=" ? x >= y : m[1] === "<=" ? x <= y : m[1] === ">" ? x > y : m[1] === "<" ? x < y : x === y; }

/* ---------- content ---------- */
export class Content {
  constructor(campaign, chapters){
    this.campaign = campaign || { eras: [], chapters: [] };
    this.chapters = {}; this.missions = {}; this.dialogues = {}; this.cines = {};
    for(const c of chapters || []) this.add(c);
    this.order = (this.campaign.chapters || []).map(c => c.id);
  }
  add(c){
    if(!c || !c.id) return;
    this.chapters[c.id] = c;
    for(const m of c.missions || []) this.missions[m.id] = Object.assign({ chapter: c.id }, m);
    for(const [id, d] of Object.entries(c.dialogues || {})) this.dialogues[id] = Object.assign({ id }, d);
    for(const [id, s] of Object.entries(c.cinematics || {})) this.cines[id] = Object.assign({ id }, s);
  }
  era(id){ return (this.campaign.eras || []).find(e => e.id === id) || null; }
  index(id){ return (this.campaign.chapters || []).find(c => c.id === id) || null; }
  chapter(id){ return this.chapters[id] || null; }
  mission(id){ return this.missions[id] || null; }
  /* chapters whose requirements pass and that are not done, in campaign order; built ones only */
  available(ctx){ return (this.campaign.chapters || []).filter(c => this.chapters[c.id] && !ctx.st.done.chapters.includes(c.id) && reqOk(c.req, ctx) && reqOk(this.chapters[c.id].req, ctx)); }
  next(ctx){ return this.available(ctx)[0] || null; }
  /* beats of a chapter that apply to this character */
  beats(id, ctx){ const c = this.chapter(id); return c ? (c.beats || []).map((b, i) => Object.assign({ i }, b)) : []; }
}

/* ---------- objectives ---------- */
const O = {};
const inR = (p, at, r) => !!(p && at) && dist(p, at) <= (r || 3);
O.reach = { init: () => ({}), on(s, e, d){ if(e.t === "pos" && inR([e.x, e.z], d.at, d.r)) s.st = "done"; }, text: (s, d) => d.text || "Reach the marked spot" };
O.timed = { init: d => ({ left: num(d.seconds, 30) }), on(s, e, d){ if(e.t === "tick"){ s.left -= e.dt; if(s.left <= 0) s.st = "failed"; } if(e.t === "pos" && inR([e.x, e.z], d.at, d.r)) s.st = "done"; }, text: (s, d) => (d.text || "Get there in time") + " · " + Math.max(0, Math.ceil(s.left)) + "s" };
O.escape = { init: d => ({ left: d.seconds ? +d.seconds : null }), on(s, e, d){ if(e.t === "tick" && s.left != null){ s.left -= e.dt; if(s.left <= 0) s.st = "failed"; } if(e.t === "pos" && dist([e.x, e.z], d.from) >= num(d.dist, 30)) s.st = "done"; }, text: (s, d) => (d.text || "Get clear") + (s.left != null ? " · " + Math.max(0, Math.ceil(s.left)) + "s" : "") };
O.survive = { init: d => ({ left: num(d.seconds, 30) }), on(s, e){ if(e.t === "dead") s.st = "failed"; if(e.t === "tick"){ s.left -= e.dt; if(s.left <= 0) s.st = "done"; } }, text: (s, d) => (d.text || "Hold on") + " · " + Math.max(0, Math.ceil(s.left)) + "s" };
O.defeat = { init: () => ({ n: 0 }), on(s, e, d){ if(e.t === "kill" && (!d.tag || e.tag === d.tag)){ s.n++; if(s.n >= num(d.count, 1)) s.st = "done"; } }, text: (s, d) => (d.text || "Defeat the enemies") + " " + Math.min(s.n, num(d.count, 1)) + "/" + num(d.count, 1) };
O.team = { init: () => ({ n: 0 }), on(s, e, d){ if(e.t === "allies" && e.alive <= 0) s.st = "failed"; if(e.t === "kill" && (!d.tag || e.tag === d.tag)){ s.n++; if(s.n >= num(d.count, 1)) s.st = "done"; } }, text: (s, d) => (d.text || "Fight beside your team") + " " + Math.min(s.n, num(d.count, 1)) + "/" + num(d.count, 1) };
O.boss = { init: () => ({ ph: 0 }), on(s, e, d, out){
    if(e.t === "boss" && (!d.tag || e.tag === d.tag)){ const ph = d.phases || []; while(s.ph < ph.length && e.pct <= ph[s.ph].at){ out.push({ k: "phase", obj: d.id, i: s.ph, say: ph[s.ph].say || null, fx: ph[s.ph].fx || null }); s.ph++; } }
    if(e.t === "kill" && (!d.tag || e.tag === d.tag)) s.st = "done"; },
  text: (s, d) => (d.text || "Defeat the boss") + ((d.phases || []).length ? " · phase " + (s.ph + 1) + "/" + ((d.phases || []).length + 1) : "") };
O.protect = { init: d => ({ left: d.seconds ? +d.seconds : null }), on(s, e, d){ if(e.t === "npc" && e.id === d.npc && e.hp <= 0) s.st = "failed"; if(e.t === "tick" && s.left != null){ s.left -= e.dt; if(s.left <= 0) s.st = "done"; } if(e.t === "stageReady" && s.left == null) s.st = "done"; }, text: (s, d) => (d.text || "Keep them safe") + (s.left != null ? " · " + Math.max(0, Math.ceil(s.left)) + "s" : "") };
O.interact = { init: () => ({}), on(s, e, d){ if(e.t === "interact" && e.id === d.target) s.st = "done"; }, text: (s, d) => d.text || "Talk" };
O.find = { init: () => ({}), on(s, e, d){ if((e.t === "interact" || e.t === "collect") && e.id === d.item) s.st = "done"; }, text: (s, d) => d.text || "Search the area" };
O.investigate = { init: () => ({ seen: [] }), on(s, e, d){ const ids = (d.points || []).map(p => p.id); if(e.t === "interact" && ids.includes(e.id) && !s.seen.includes(e.id)){ s.seen.push(e.id); if(s.seen.length >= (d.count || ids.length)) s.st = "done"; } }, text: (s, d) => (d.text || "Look into it") + " " + s.seen.length + "/" + (d.count || (d.points || []).length) };
O.collect = { init: () => ({ got: [] }), on(s, e, d){ const ids = (d.items || []).map(p => p.id); if((e.t === "collect" || e.t === "interact") && ids.includes(e.id) && !s.got.includes(e.id)){ s.got.push(e.id); if(s.got.length >= (d.count || ids.length)) s.st = "done"; } }, text: (s, d) => (d.text || "Collect") + " " + s.got.length + "/" + (d.count || (d.items || []).length) };
O.track = { init: () => ({ i: 0 }), on(s, e, d){ const tr = d.trail || []; if(e.t === "pos" && tr[s.i] && inR([e.x, e.z], tr[s.i].at, d.r || 2.5)){ s.i++; if(s.i >= tr.length) s.st = "done"; } }, text: (s, d) => (d.text || "Follow the trail") + " " + s.i + "/" + (d.trail || []).length };
O.escort = { init: () => ({ away: 0 }), on(s, e, d){
    if(e.t === "npc" && e.id === d.npc){ if(e.hp <= 0) s.st = "failed"; else if(inR([e.x, e.z], d.to, d.r || 4)) s.st = "done"; s.np = [e.x, e.z]; }
    if(e.t === "pos" && s.np){ s.pp = [e.x, e.z]; }
    if(e.t === "tick" && s.np && s.pp && d.leash){ if(dist(s.np, s.pp) > d.leash){ s.away += e.dt; if(s.away >= num(d.leashSec, 12)) s.st = "failed"; } else s.away = 0; } },
  text: (s, d) => (d.text || "Lead them to safety") + (s.away > 1 ? " · stay close!" : "") };
O.rescue = { init: () => ({ freed: false }), on(s, e, d, out){
    if(e.t === "interact" && e.id === d.npc && !s.freed){ s.freed = true; out.push({ k: "follow", npc: d.npc, obj: d.id }); }
    if(e.t === "npc" && e.id === d.npc){ if(e.hp <= 0) s.st = "failed"; else if(s.freed && inR([e.x, e.z], d.to, d.r || 4)) s.st = "done"; } },
  text: (s, d) => s.freed ? (d.text2 || "Bring them back") : (d.text || "Find them and free them") };
O.defend = { init: d => ({ left: num(d.seconds, 45), breach: 0 }), on(s, e, d){
    if(e.t === "enemyIn" && (!d.tag || e.tag === d.tag)) s.inside = e.n;
    if(e.t === "tick"){ s.left -= e.dt; if(s.inside > 0){ s.breach += e.dt; if(s.breach >= num(d.maxBreach, 8)) s.st = "failed"; } if(s.st === "active" && s.left <= 0) s.st = "done"; } },
  text: (s, d) => (d.text || "Hold the line") + " · " + Math.max(0, Math.ceil(s.left)) + "s" + (s.breach > 0 ? " · breach " + Math.ceil(s.breach) + "/" + num(d.maxBreach, 8) : "") };
O.stealth = { init: () => ({ seen: 0 }), on(s, e, d){ if(e.t === "seen"){ s.seen += e.dt || 0; if(s.seen >= num(d.detect, 1.2)) s.st = "failed"; } if(e.t === "tick" && !(e.seenNow) && s.seen > 0) s.seen = Math.max(0, s.seen - e.dt * .5); if(e.t === "pos" && inR([e.x, e.z], d.to, d.r || 3)) s.st = "done"; }, text: (s, d) => (d.text || "Stay out of sight") + (s.seen > 0 ? " · noticed " + Math.round(s.seen / num(d.detect, 1.2) * 100) + "%" : "") };
export const OBJ = O;
for(const t of OBJ_TYPES) if(!O[t]) throw new Error("objective type missing: " + t);

/* ---------- mission state machine ---------- */
/* st.cur.m = { id, stage, objs: { objId: { st, ...} }, t, status } ; outputs are returned for the runtime to show */
export function missionOk(m, ctx){ return !!m && reqOk(m.req, ctx); }
export function startMission(st, content, id, ctx){
  const m = content.mission(id); if(!m) throw new Error("unknown mission " + id);
  if(ctx && !missionOk(m, ctx)) return { ok: false, why: reqWhy(m.req, ctx) };
  if(!st.cur) st.cur = { chapter: m.chapter, beat: 0, m: null };
  st.cur.m = { id, stage: 0, objs: {}, t: 0, status: "active", started: now() };
  initStage(st.cur.m, m);
  return { ok: true, out: [{ k: "missionStart", id, title: m.title }, { k: "stage", i: 0, title: (m.stages[0] || {}).title || "" }] };
}
function initStage(ms, m){
  const sg = m.stages[ms.stage]; ms.objs = {};
  for(const d of (sg && sg.objectives) || []){ const T = O[d.type]; if(!T) throw new Error("objective type " + d.type); ms.objs[d.id] = Object.assign({ st: "active" }, T.init(d)); }
}
export function curMission(st, content){ const ms = st && st.cur && st.cur.m; return ms ? { ms, m: content.mission(ms.id) } : null; }
export function objectives(st, content){
  const c = curMission(st, content); if(!c || !c.m) return [];
  const sg = c.m.stages[c.ms.stage] || {};
  return (sg.objectives || []).map(d => { const s = c.ms.objs[d.id] || { st: "active" }; return { id: d.id, type: d.type, optional: !!d.optional, st: s.st, text: O[d.type].text(s, d), def: d }; });
}
/* feed one plain event; returns outputs: objDone, objFailed, stage, missionDone, missionFailed, phase, follow */
export function handle(st, content, ev){
  const out = [];
  const c = curMission(st, content); if(!c || !c.m || c.ms.status !== "active") return out;
  const { ms, m } = c; const sg = m.stages[ms.stage]; if(!sg) return out;
  if(ev.t === "tick") ms.t += ev.dt || 0;
  for(const d of sg.objectives || []){
    const s = ms.objs[d.id]; if(!s || s.st !== "active") continue;
    const was = s.st; O[d.type].on(s, ev, d, out);
    if(s.st !== was) out.push({ k: s.st === "done" ? "objDone" : "objFailed", id: d.id, optional: !!d.optional, text: O[d.type].text(s, d) });
  }
  if(ev.t === "dead" && m.failOnDeath !== false && !(sg.objectives || []).some(d => d.type === "survive")){
    for(const d of sg.objectives || []) if(!d.optional && ms.objs[d.id].st === "active"){ ms.objs[d.id].st = "failed"; out.push({ k: "objFailed", id: d.id, why: "dead" }); break; }
  }
  const req = (sg.objectives || []).filter(d => !d.optional);
  if(req.some(d => ms.objs[d.id].st === "failed")){ ms.status = "failed"; out.push({ k: "missionFailed", id: m.id }); return out; }
  /* protect objectives without a timer are done once everything else in the stage is done */
  const others = req.filter(d => !(d.type === "protect" && !d.seconds));
  if(others.every(d => ms.objs[d.id].st === "done") && req.some(d => d.type === "protect" && !d.seconds && ms.objs[d.id].st === "active")){
    for(const d of req) if(d.type === "protect" && ms.objs[d.id].st === "active"){ ms.objs[d.id].st = "done"; out.push({ k: "objDone", id: d.id }); }
  }
  if(req.every(d => ms.objs[d.id].st === "done")){
    for(const d of sg.objectives || []) if(d.optional && ms.objs[d.id].st === "active"){ ms.objs[d.id].st = "missed"; out.push({ k: "objMissed", id: d.id }); }
    const optDone = (sg.objectives || []).filter(d => d.optional && ms.objs[d.id].st === "done").map(d => d.id);
    ms.opt = uniq((ms.opt || []).concat(optDone));
    out.push({ k: "stageDone", i: ms.stage, onDone: sg.onDone || null });
    if(ms.stage + 1 < m.stages.length){ ms.stage++; initStage(ms, m); out.push({ k: "stage", i: ms.stage, title: m.stages[ms.stage].title || "", onEnter: m.stages[ms.stage].onEnter || null }); }
    else { ms.status = "done"; out.push({ k: "missionDone", id: m.id }); }
  }
  return out;
}

/* ---------- effects + rewards (paid once) ---------- */
/* adapter: { xp(n), ryo(n), item(id, n), jutsu(id), rank? } - the runtime binds these to the game's own systems */
export function applyEffects(st, eff, vars, adapter, payKey){
  if(!eff) return [];
  const notes = [];
  if(eff.flags) for(const [k, v] of Object.entries(eff.flags)) setFlag(st, k, v);
  if(Array.isArray(eff.setFlags)) for(const k of eff.setFlags) setFlag(st, k, true);
  if(eff.rel) for(const [id0, d] of Object.entries(eff.rel)){ const id = relId(st, id0); if(!id) continue; relChange(st, id, d && d.name ? Object.assign({}, d, { name: fmt(d.name, vars) }) : d); notes.push({ k: "rel", id, d, name: (st.rel[id] || {}).name || id }); }
  if(eff.memory){ for(const m of [].concat(eff.memory)) if(addMemory(st, m, vars)) notes.push({ k: "memory", title: fmt(m.title, vars) }); }
  if(eff.timeline){ for(const t of [].concat(eff.timeline)) if(addTimeline(st, t, vars)) notes.push({ k: "timeline", title: fmt(t.title, vars) }); }
  if(eff.life) for(const [k, v] of Object.entries(eff.life)) if(LIFE_KEYS.includes(k) && k !== "age") st.life[k] = v;
  const r = eff.rewards;
  if(r && !(payKey && st.paid.includes(payKey))){
    if(payKey) st.paid.push(payKey);
    try{ if(r.xp && adapter && adapter.xp) adapter.xp(+r.xp); if(r.xp) notes.push({ k: "xp", n: +r.xp }); }catch(e){}
    try{ if(r.ryo && adapter && adapter.ryo) adapter.ryo(+r.ryo); if(r.ryo) notes.push({ k: "ryo", n: +r.ryo }); }catch(e){}
    try{ if(r.items) for(const [id, n] of Object.entries(r.items)){ adapter && adapter.item && adapter.item(id, +n || 1); notes.push({ k: "item", id, n: +n || 1 }); } }catch(e){}
    try{ if(r.jutsu) for(const id of [].concat(r.jutsu)){ adapter && adapter.jutsu && adapter.jutsu(id); notes.push({ k: "jutsu", id }); } }catch(e){}
  }
  return notes;
}

/* ---------- dialogue ---------- */
/* def: { start, nodes: { id: { who, text, alt:[{if, text}], portrait, choices:[{text, if, effects, next, id}], next, effects, end } } } */
export function condOk(cond, st){ if(!cond) return true; return reqOk(cond, { st, rankIdx: 0 }); }
export class Dialogue {
  constructor(def, st, vars){ this.def = def || { nodes: {} }; this.st = st; this.vars = vars || varsOf(st); this.cur = null; this.done = false; this.trail = []; this.go(this.def.start || Object.keys(this.def.nodes || {})[0]); }
  go(id){
    let guard = 0;
    while(id && guard++ < 50){
      const n = (this.def.nodes || {})[id];
      if(!n){ break; }
      if(n.if && !condOk(n.if, this.st)){ id = n.else || n.next; continue; }
      this.cur = Object.assign({ id }, n); this.trail.push(id);
      return this.cur;
    }
    this.cur = null; this.done = true; return null;
  }
  line(){
    const n = this.cur; if(!n) return null;
    let text = n.text; for(const a of n.alt || []) if(condOk(a.if, this.st)){ text = a.text; break; }
    const choices = (n.choices || []).filter(c => condOk(c.if, this.st)).map((c, i) => ({ i, id: c.id || String(i), text: fmt(c.text, this.vars) }));
    return { id: n.id, who: n.who ? fmt(n.who, this.vars) : "", speaker: n.speaker || n.who || "", portrait: n.portrait || null, text: fmt(text, this.vars), choices, end: !!n.end };
  }
  /* advance; choice index refers to the filtered list from line() */
  next(choice, adapter){
    const n = this.cur; if(!n) return null;
    const notes = [];
    if(n.effects) notes.push(...applyEffects(this.st, n.effects, this.vars, adapter, n.effects.payKey));
    const vis = (n.choices || []).filter(c => condOk(c.if, this.st));
    if(vis.length){
      const c = vis[choice | 0] || vis[0];
      logChoice(this.st, (this.def.id || "dlg") + ":" + n.id, c.id || String(choice | 0), fmt(c.text, this.vars));
      if(c.effects) notes.push(...applyEffects(this.st, c.effects, this.vars, adapter, c.effects.payKey));
      this.lastChoice = c.id || String(choice | 0);
      if(n.end && !c.next){ this.cur = null; this.done = true; return { notes, choice: this.lastChoice }; }
      this.go(c.next); return { notes, choice: this.lastChoice };
    }
    if(n.end || !n.next){ this.cur = null; this.done = true; return { notes }; }
    this.go(n.next); return { notes };
  }
}

/* ---------- chapter flow (beats) ---------- */
/* beat: { id, cine | dialogue | mission | effects, if, checkpoint } ; the runtime plays a beat, then calls beatDone */
export function startChapter(st, content, id, ctx){
  const c = content.chapter(id); if(!c) throw new Error("unknown chapter " + id);
  if(ctx && (!reqOk(c.req, ctx) || !reqOk((content.index(id) || {}).req, ctx))) return { ok: false, why: reqWhy(c.req, ctx) || reqWhy((content.index(id) || {}).req, ctx) };
  if(st.done.chapters.includes(id)) return { ok: false, why: "done" };
  st.cur = { chapter: id, beat: 0, m: null };
  st.life.chapter = id; if(c.era) st.life.era = c.era;
  if(c.age != null && st.life.age < c.age) st.life.age = c.age;      // ages only go forward
  skipBeats(st, content);
  return { ok: true };
}
export function curBeat(st, content){ if(!st.cur) return null; const c = content.chapter(st.cur.chapter); const b = c && (c.beats || [])[st.cur.beat]; return b ? Object.assign({ i: st.cur.beat }, b) : null; }
function skipBeats(st, content){ const c = content.chapter(st.cur.chapter); while(c && st.cur.beat < (c.beats || []).length){ const b = c.beats[st.cur.beat]; if(b.if && !condOk(b.if, st)){ st.cur.beat++; continue; } break; } }
/* returns { chapterDone: bool, next: chapterId|null, notes } */
export function beatDone(st, content, adapter, ctx){
  const c = content.chapter(st.cur && st.cur.chapter); if(!c) return { chapterDone: false };
  const b = c.beats[st.cur.beat], vars = varsOf(st), notes = [];
  if(b){ const key = c.id + ":" + (b.id || st.cur.beat); if(!st.done.beats.includes(key)) st.done.beats.push(key); if(b.effects) notes.push(...applyEffects(st, b.effects, vars, adapter, "beat:" + key)); if(b.checkpoint !== false) checkpoint(st, "beat", key); }
  st.cur.beat++; st.cur.m = null; skipBeats(st, content);
  if(st.cur.beat >= (c.beats || []).length) return finishChapter(st, content, adapter, ctx, notes);
  return { chapterDone: false, notes };
}
export function finishChapter(st, content, adapter, ctx, notes){
  const c = content.chapter(st.cur.chapter); notes = notes || [];
  const end = c.onComplete || {};
  if(end.age != null && st.life.age < end.age) st.life.age = end.age;
  notes.push(...applyEffects(st, end, varsOf(st), adapter, "chapter:" + c.id));
  if(!st.done.chapters.includes(c.id)) st.done.chapters.push(c.id);
  st.cur = null;
  checkpoint(st, "chapter", c.id);
  const nx = content.next(Object.assign({}, ctx || {}, { st }));
  if(nx && nx.age != null && st.life.age < nx.age) st.life.age = nx.age;
  return { chapterDone: true, id: c.id, next: nx ? nx.id : null, notes };
}
/* a mission ended: done -> record + rewards; failed -> consequences + branch or retry. Returns what the runtime does next */
export function missionEnd(st, content, adapter){
  const c = curMission(st, content); if(!c) return { k: "none" };
  const { ms, m } = c, vars = varsOf(st), notes = [];
  if(ms.status === "done"){
    if(!st.done.missions.includes(m.id)) st.done.missions.push(m.id);
    notes.push(...applyEffects(st, Object.assign({}, m.consequences || {}, { rewards: m.rewards }), vars, adapter, "mission:" + m.id));
    for(const oid of ms.opt || []){ const od = findObj(m, oid); if(od && od.effects) notes.push(...applyEffects(st, od.effects, vars, adapter, "opt:" + m.id + ":" + oid)); }
    checkpoint(st, "mission", m.id);
    return { k: "done", outro: m.outro || null, notes };
  }
  if(ms.status === "failed"){
    st.stats.fails = (st.stats.fails || 0) + 1;
    st.failed.push({ id: m.id, at: now(), age: st.life.age, stage: ms.stage });
    const f = m.fail || {};
    notes.push(...applyEffects(st, f, vars, adapter, f.once ? "fail:" + m.id : null));
    if(f.branch && content.mission(f.branch)){ startMission(st, content, f.branch); return { k: "branch", to: f.branch, outro: f.outro || null, notes }; }
    return { k: "retry", notes, outro: f.outro || null };
  }
  return { k: "active" };
}
function findObj(m, id){ for(const s of m.stages || []) for(const d of s.objectives || []) if(d.id === id) return d; return null; }

/* ---------- location resolving: "@spot" strings in a mission become [x, z] ---------- */
export function resolveAt(def, fn){
  const d = clone(def), R = v => typeof v === "string" && v.charAt(0) === "@" ? fn(v.slice(1)) : v;
  const walk = o => { if(Array.isArray(o)) return o.forEach(walk); if(!isObj(o)) return; for(const k of Object.keys(o)){ if(["at", "to", "from", "face", "look"].includes(k) && typeof o[k] === "string") o[k] = R(o[k]); else walk(o[k]); } };
  walk(d); return d;
}
export function spotRefs(def){ const out = new Set(); JSON.stringify(def, (k, v) => { if(["at", "to", "from", "face", "look"].includes(k) && typeof v === "string" && v.charAt(0) === "@") out.add(v.slice(1)); return v; }); return [...out]; }

/* ---------- content check (used by tests and at boot: a broken file can never start) ---------- */
export function lint(content){
  const errs = [];
  for(const c of Object.values(content.chapters)){
    for(const [i, b] of (c.beats || []).entries()){
      if(b.cine && !content.cines[b.cine]) errs.push(c.id + " beat " + i + ": no cinematic " + b.cine);
      if(b.dialogue && !content.dialogues[b.dialogue]) errs.push(c.id + " beat " + i + ": no dialogue " + b.dialogue);
      if(b.mission && !content.missions[b.mission]) errs.push(c.id + " beat " + i + ": no mission " + b.mission);
    }
  }
  for(const m of Object.values(content.missions)){
    if(!m.title) errs.push(m.id + ": no title");
    if(!Array.isArray(m.stages) || !m.stages.length) errs.push(m.id + ": no stages");
    for(const s of m.stages || []) for(const d of s.objectives || []){ if(!O[d.type]) errs.push(m.id + ": bad objective " + d.type); if(!d.id) errs.push(m.id + ": objective without id"); }
    if(m.fail && m.fail.branch && !content.missions[m.fail.branch]) errs.push(m.id + ": no branch " + m.fail.branch);
    for(const k of ["intro", "outro"]) if(m[k] && !content.dialogues[m[k]] && !content.cines[m[k]]) errs.push(m.id + ": no " + k + " " + m[k]);
  }
  for(const d of Object.values(content.dialogues)){
    const N = d.nodes || {}; if(!N[d.start || Object.keys(N)[0]]) errs.push("dialogue " + d.id + ": no start");
    for(const [id, n] of Object.entries(N)){ for(const t of [n.next, n.else, ...(n.choices || []).map(c => c.next)]) if(t && !N[t]) errs.push("dialogue " + d.id + "." + id + " -> " + t); }
  }
  return errs;
}

/* ---------- read models for the UI ---------- */
export function summary(st, content, ctx){
  const L = st.life, ch = st.cur && content.chapter(st.cur.chapter), era = content.era(L.era);
  const nx = !st.cur ? content.next(Object.assign({}, ctx || {}, { st })) : null;
  return {
    name: [L.given, L.surname].filter(Boolean).join(" "), age: L.age, era: era ? era.name : L.era, eraId: L.era,
    chapter: ch ? ch.title : nx ? (content.chapter(nx.id) || {}).title : null, chapterId: ch ? ch.id : nx ? nx.id : null,
    inProgress: !!st.cur, objectives: objectives(st, content), done: st.done.chapters.length,
    mission: (curMission(st, content) || {}).m ? curMission(st, content).m.title : null
  };
}
/* restart the current stage of the active mission from its start (used on continue: world objects are respawned) */
export function restartStage(st, content){ const c = curMission(st, content); if(!c || !c.m) return false; c.ms.status = "active"; initStage(c.ms, c.m); return true; }
