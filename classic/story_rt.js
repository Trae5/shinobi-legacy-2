/* ============================================================
   Shinobi Legacy: Remastered - Story Mode (up62): the runtime.
   Loaded only on a Story Mode page (story_boot.js injects it). It drives the story with the game's own systems:
   the character creator and builder, the world and its terrain, enemies, the camera, the save code and the HUD's
   quest-tracker line. Everything it adds is removed when a mission or chapter ends. Nothing here runs on a Main
   World page, and every hook is wrapped so a broken mission can never stop the game or the save.
   ============================================================ */
import * as C from "./story_core.js?v=up62";
import * as U from "./story_ui.js?v=up62";
const W = globalThis;
const Q = (() => { try{ return new URL(import.meta.url).search; }catch(e){ return "?v=up62"; } })();
const dataUrl = n => { try{ return new URL("story_data/" + n + Q, import.meta.url).href; }catch(e){ return "story_data/" + n; } };
const log = (...a) => { try{ console.log("[story]", ...a); }catch(e){} };
const warn = (...a) => { try{ console.warn("[story]", ...a); }catch(e){} };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const D2R = Math.PI / 180;

export const R = { on: false, ct: null, cfg: null, names: null, st: null, p: null, slot: 0, busy: false, m: null, cine: false, dlg: false, t: 0, held: [] };
const SL = () => W.SL || null, G = () => (W.SL && W.SL.game) || null, K = () => W.__SL2ex2k || null, SK = () => W.__SL2story || null;
const T = () => { const k = K(); return k && k.T; };
const PL = () => { const g = G(); return g && g.player; };
const gy = (x, z) => { try{ return K().gy(x, z) || 0; }catch(e){ return 0; } };
const wet = (x, z) => { try{ return !!(K().wet && K().wet(x, z)); }catch(e){ return false; } };

/* ---------- data ---------- */
async function getJson(n){ const r = await fetch(dataUrl(n), { cache: "no-cache" }); if(!r.ok) throw new Error(n + " " + r.status); return r.json(); }
export async function loadData(get){
  get = get || getJson;
  const [cfg, names, camp] = await Promise.all([get("config.json"), get("names.json"), get("campaign.json")]);
  C.setNames(names);
  const files = [...new Set((camp.chapters || []).map(c => c.file).filter(Boolean))];
  const chs = [];
  for(const f of files){ try{ chs.push(await get(f)); }catch(e){ warn("chapter", f, e); } }
  const ct = new C.Content(camp, chs);
  const errs = C.lint(ct);
  if(errs.length){ warn("content problems", errs); for(const e of errs){ const id = e.split(/[ :]/)[0]; if(ct.chapters[id]) delete ct.chapters[id]; } }   // a broken chapter never starts
  return { cfg, names, ct, errs };
}

/* ---------- a new story character ---------- */
const HAIR = ["#1d1a1a", "#3a2a1e", "#6a4a2a", "#9a9aa2", "#2a2a3a", "#7a3a22"], OUT = ["#3a4a5a", "#5b5040", "#4a3a50", "#2f4a3a", "#6a4a3a"];
const STYLES_F = ["long", "bun", "ponytail"], STYLES_M = ["short", "spiky", "short"];
export function parentLook(body, rnd){ rnd = rnd || Math.random; const f = body === "female"; const p = a => a[Math.floor(rnd() * a.length)]; return { style: "blocky", body, hairstyle: p(f ? STYLES_F : STYLES_M), hair: p(HAIR), eyes: "#2a2018", outfit: p(OUT), headband: "forehead" }; }
export function lifeFrom(o){
  const fam = o.family || "both", P = {};
  if(fam !== "father") P.mother = { name: o.mother, look: parentLook("female"), status: "alive" };
  if(fam !== "mother") P.father = { name: o.father, look: parentLook("male"), status: "alive" };
  if(fam === "orphan") P.guardian = { name: o.guardian, look: Object.assign(parentLook("female"), { hair: "#c9c6c0" }), status: "alive" };
  const carrier = fam === "father" ? "father" : "mother";
  const st = C.fresh({ given: o.given, surname: o.surname, village: o.village, villageName: o.villageName, clan: o.clan, clanName: o.clanName, origin: o.origin, birth: o.birth, family: fam, parents: P, carrier, charKey: "st" + Date.now().toString(36) });
  for(const f of ["birth_" + o.birth, "origin_" + o.origin, "family_" + fam, "body_" + (o.body || "male")]) C.setFlag(st, f);
  for(const [k, label] of [["mother", "mother"], ["father", "father"], ["guardian", "grandmother"]]) if(P[k]) C.rel(st, k, { name: P[k].name, role: label });
  st.rel[carrier].trust = 10; st.rel[carrier].friendship = 10;
  return st;
}
export function storyClans(me, cfg){
  const deny = new Set((cfg && cfg.clanDeny) || []), rar = new Set(((cfg && cfg.clanDenyRarity) || ["Mythical"]).concat(["Celestial", "Secret"]));
  const bleach = /^(shiba|kuchiki|shihoin(royal)?|kurosaki|ishida|royalsoul)$/;
  return Object.values(me || {}).filter(c => c && c.id && c.name && !deny.has(c.id) && !rar.has(c.rarity) && !bleach.test(c.id) && c.world !== "bleach").map(c => ({ id: c.id, name: c.name }));
}
function nameError(n){ if(n.length < 2) return "use at least 2 letters"; if(n.length > 16) return "16 letters at most"; if(!/^[A-Za-z][A-Za-z' -]*$/.test(n)) return "letters only"; return ""; }

/* ---------- spots: "@name" places, resolved once per character and kept in the save ---------- */
export function spot(st, ch, name, here, env, depth){
  env = env || { gy, wet }; depth = depth || 0;
  const L = st.life;
  if(name === "spawn"){ if(!L.spawn) L.spawn = here ? [here[0], here[1]] : [0, 8]; return L.spawn; }
  if(name === "home" && L.home) return L.home;
  const cache = st.spots[ch.id] || (st.spots[ch.id] = {});
  if(cache[name]) return cache[name];
  const def = (ch.spots || {})[name];
  if(!def || depth > 12) return L.home || spot(st, ch, "spawn", here, env, depth + 1);
  const b = spot(st, ch, def.from || "home", here, env, depth + 1);
  let a;
  if(def.toward){ const t = spot(st, ch, def.toward, here, env, depth + 1); a = Math.atan2(t[0] - b[0], t[1] - b[1]); }
  else if(def.away){ const t = spot(st, ch, def.away, here, env, depth + 1); a = Math.atan2(b[0] - t[0], b[1] - t[1]) + rand(-.5, .5); }
  else a = Math.random() * Math.PI * 2;
  a += (+def.ang || 0) * D2R;
  const d0 = Array.isArray(def.d) ? rand(def.d[0], def.d[1]) : (+def.d || 8);
  const by = env.gy(b[0], b[1]);
  let best = null;
  for(let i = 0; i < 16; i++){
    const aa = a + (i ? (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .33 : 0), x = b[0] + Math.sin(aa) * d0, z = b[1] + Math.cos(aa) * d0;
    if(def.noClear){ best = [x, z]; break; }
    if(!env.wet(x, z) && Math.abs(env.gy(x, z) - by) < 5){ best = [x, z]; break; }
    if(!best) best = [x, z];
  }
  best = [Math.round(best[0] * 10) / 10, Math.round(best[1] * 10) / 10];
  cache[name] = best; if(name === "home") L.home = best;
  return best;
}
/* the engine reads missions from the content, so the content holds this character's resolved copy (the
   original, with its "@places", is kept to resolve again for another life) */
export function resolveMission(st, ct, ch, id, here, env){
  const orig = (ct._orig || (ct._orig = {}))[id] || (ct._orig[id] = ct.mission(id));
  if(!orig) return null;
  const m = C.resolveAt(orig, n => spot(st, ch, n, here, env));
  ct.missions[id] = m; return m;
}

/* ---------- save ---------- */
const cpKey = () => (W.SLStory ? W.SLStory.NS : "slStory1:") + "story_cp_" + R.slot;
function shadowSave(){ try{ const c = (R.st.cps || [])[R.st.cps.length - 1]; if(c) localStorage.setItem(cpKey(), JSON.stringify(c)); }catch(e){} }
export function save(){
  try{
    if(!R.p || !R.st) return false;
    R.st.savedAt = Date.now(); R.p.story = R.st; R.p.savedAt = Date.now();
    const s = SL(); let ok = false;
    if(s && s.playing && s.saveNow){ try{ s.saveNow(false); ok = true; }catch(e){} }
    if(!ok && SK()) { SK().Qn(R.p); ok = true; }
    shadowSave(); return ok;
  }catch(e){ warn("save", e); return false; }
}
const adapter = {
  xp(n){ try{ const k = K(); k && k.Kt && R.p && k.Kt(R.p, n, "story"); }catch(e){} },
  ryo(n){ if(R.p) R.p.ryo = (R.p.ryo || 0) + n; },
  item(){},
  jutsu(id){ if(R.p){ R.p.unlocked = R.p.unlocked || []; if(!R.p.unlocked.includes(id)) R.p.unlocked.push(id); } }
};
function showNotes(notes){
  for(const n of notes || []){
    if(n.k === "memory") U.toast("✦ Memory · " + n.title);
    else if(n.k === "timeline") U.toast("◆ Timeline · " + n.title);
    else if(n.k === "xp") U.toast("+" + n.n + " XP");
    else if(n.k === "rel" && n.d){ const parts = C.REL_KEYS.filter(k => +n.d[k]).map(k => k + " " + (n.d[k] > 0 ? "+" : "") + n.d[k]); if(parts.length) U.toast(n.name + " · " + parts.join(", ")); }
  }
  U.refreshArchive();
}
const vars = () => C.varsOf(R.st);
const fmt = t => C.fmt(t, vars());

/* ---------- three.js bits (all optional: missing parts just mean no visual) ---------- */
const MAT = {};
function mat(col, o){ const t = T(); const key = col + JSON.stringify(o || {}); if(MAT[key]) return MAT[key]; const Mt = t.MeshLambertMaterial || t.MeshBasicMaterial; return MAT[key] = new Mt(Object.assign({ color: col }, o || {})); }
function addObj(o){ const g = G(); if(g && g.scene && o){ g.scene.add(o); R.held.push(o); } return o; }
function dropObj(o){ try{ o && o.parent && o.parent.remove(o); }catch(e){} const i = R.held.indexOf(o); if(i >= 0) R.held.splice(i, 1); }
function label(text, color, size){ try{ return K().qt(text, { color: color || "#ffe7b0", size: size || 30 }); }catch(e){ return null; } }
function ring(r, col, op){ const t = T(); const m = new t.Mesh(new t.RingGeometry(r * .82, r, 40), new t.MeshBasicMaterial({ color: col, transparent: true, opacity: op == null ? .7 : op, depthWrite: false, side: t.DoubleSide })); m.rotation.x = -Math.PI / 2; return m; }
function marker(kind, x, z, name){
  try{
    const t = T(), g = new t.Group(); g.position.set(x, gy(x, z) + .02, z);
    const col = kind === "item" ? 0xffd36a : kind === "point" ? 0x9fd0ff : kind === "print" ? 0x2a2018 : 0xffffff;
    if(kind === "print"){ for(const [dx, dz, s] of [[-.12, 0, .1], [.12, .05, .1], [0, -.18, .16]]){ const m = new t.Mesh(new t.CircleGeometry ? new t.CircleGeometry(s, 10) : new t.RingGeometry(0, s, 10), new t.MeshBasicMaterial({ color: col, transparent: true, opacity: .8, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(dx, .03, dz); g.add(m); } g.add(ring(.55, 0xd9b46a, .35)); }
    else { const r0 = ring(.6, col, .75); g.add(r0); g.userData.spin = r0; const o = new t.Mesh(t.SphereGeometry ? new t.SphereGeometry(.16, 10, 8) : new t.BoxGeometry(.25, .25, .25), new t.MeshBasicMaterial({ color: col })); o.position.y = .5; g.add(o); g.userData.bob = o;
      if(name){ const l = label(name, kind === "point" ? "#cfe6ff" : "#ffe7b0", 26); if(l){ l.position.y = 1.25; g.add(l); } } }
    return addObj(g);
  }catch(e){ return null; }
}
function catModel(){
  const t = T(), g = new t.Group(), c = mat(0xd8d2c8), d = mat(0x8a8478);
  const box = (w, h, l, m, x, y, z) => { const o = new t.Mesh(new t.BoxGeometry(w, h, l), m); o.position.set(x, y, z); g.add(o); return o; };
  box(.26, .22, .5, c, 0, .22, 0); box(.24, .22, .22, c, 0, .38, .3); box(.06, .09, .04, d, -.07, .52, .3); box(.06, .09, .04, d, .07, .52, .3);
  const tail = box(.06, .06, .36, d, 0, .32, -.38); tail.rotation.x = .7; g.userData.tail = tail;
  for(const [x, z] of [[-.09, .17], [.09, .17], [-.09, -.17], [.09, -.17]]) box(.06, .14, .06, d, x, .07, z);
  return { root: g, cat: true, animate(dt, o){ g.userData._t = (g.userData._t || 0) + dt; tail.rotation.y = Math.sin(g.userData._t * (o && o.speed ? 9 : 3)) * .4; } };
}
function animModel(m, dt, speed){ if(!m || m._noAnim) return; try{ if(m.cat){ m.animate(dt, { speed }); return; } m.animate(dt, { speed: speed || 0, state: speed > .3 ? "run" : "idle", t: (m._t = (m._t || 0) + dt), grounded: true, ent: { pos: m.root.position, yaw: m.root.rotation.y, state: speed > .3 ? "run" : "idle", t: m._t, buffs: {}, profile: null } }); }catch(e){ m._noAnim = 1; } }

/* ---------- story NPCs (own models; never added to the game's NPC list, so no shop / mission prompts) ---------- */
function lookOf(def){
  if(def.look === "$carrier"){ const P = R.st.life.parents[R.st.life.carrier]; return (P && P.look) || parentLook("female"); }
  if(typeof def.look === "string" && def.look.charAt(0) === "$"){ const P = R.st.life.parents[def.look.slice(1)]; return (P && P.look) || parentLook("female"); }
  return Object.assign({ style: "blocky" }, def.look || {});
}
function spawnNpc(def){
  try{
    let m;
    if(def.kind === "cat") m = catModel();
    else { const k = K(); m = k.Rn(lookOf(def), { outline: G().quality === "high", npc: true, scale: def.scale || 1 }); }
    const [x, z] = def.at || [0, 0];
    m.root.position.set(x, gy(x, z), z);
    if(def.face) m.root.rotation.y = Math.atan2(def.face[0] - x, def.face[1] - z);
    const nm = fmt(def.name || "");
    if(nm && !m.cat){ const l = label(nm, "#ffe7b0", 28); if(l){ l.position.y = 2.25 * (def.scale || 1); m.root.add(l); } }
    if(def.pose === "sit" && !m.cat) m.root.position.y -= .35;
    addObj(m.root);
    return { id: def.id, def, m, name: nm, hp: +def.hp || 100, maxHp: +def.hp || 100, follow: false, pos: () => [m.root.position.x, m.root.position.z], speed: def.kind === "cat" ? 6 : +def.speed || 4.2 };
  }catch(e){ warn("npc", def && def.id, e); return null; }
}
function moveNpc(n, tx, tz, dt){
  const p = n.m.root.position, dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
  if(d < .05){ animModel(n.m, dt, 0); return; }
  const v = Math.min(d, n.speed * (d > 6 ? 1.3 : 1) * dt);
  p.x += dx / d * v; p.z += dz / d * v; p.y = gy(p.x, p.z);
  n.m.root.rotation.y = Math.atan2(dx, dz);
  animModel(n.m, dt, v / dt);
}

/* ---------- the night: embers, red sky, the beast on the horizon ---------- */
const FX = { embers: [], beast: null, beastAt: null, rage: 0 };
function embers(on){
  try{
    const t = T();
    if(on && !FX.embers.length){ for(let i = 0; i < 46; i++){ const o = new t.Mesh(new t.BoxGeometry(.07, .07, .07), new t.MeshBasicMaterial({ color: i % 3 ? 0xff7a1a : 0xffd27a })); o.userData.v = rand(.8, 2.2); addObj(o); FX.embers.push(o); } }
    if(!on && FX.embers.length){ for(const o of FX.embers) dropObj(o); FX.embers = []; }
  }catch(e){}
}
function emberTick(dt){
  if(!FX.embers.length) return; const g = G(); if(!g || !g.camera) return; const c = g.camera.position;
  for(const o of FX.embers){ const p = o.position; p.y -= o.userData.v * dt; p.x += Math.sin(R.t * 1.3 + o.id) * dt * .6;
    if(p.y < gy(p.x, p.z) || Math.hypot(p.x - c.x, p.z - c.z) > 26){ p.set(c.x + rand(-18, 18), c.y + rand(4, 14), c.z + rand(-18, 18)); } }
}
async function beast(at){
  try{
    if(FX.beast || !at || !SK() || !SK().bx) return;
    FX.beastAt = at;
    const mod = await SK().bx(); if(!R.on || !FX.beastAt || FX.beast) return;
    const b = mod.buildBx("ninetails", { low: true, scale: 5.5 });
    const y = gy(at[0], at[1]) - 2;
    b.root.position.set(at[0], y, at[1]);
    const h = R.st.life.home || at; b.root.rotation.y = Math.atan2(h[0] - at[0], h[1] - at[1]);
    addObj(b.root); FX.beast = b;
  }catch(e){ warn("beast", e); }
}
function beastOff(){ if(FX.beast){ dropObj(FX.beast.root); FX.beast = null; } FX.beastAt = null; }
function beastTick(dt){ if(!FX.beast) return; try{ FX.beast.animate(dt, R.t, { speed: 0, rage: FX.rage }); }catch(e){} }
const MOOD = { cur: null };
function applyMood(ch){
  const md = (ch && ch.mood) || {};
  MOOD.cur = md; MOOD.ch = ch && ch.id;
  U.sky(!!md.redsky); embers(!!md.redsky);
  if(md.beast) beast(spot(R.st, ch, String(md.beast).replace(/^@/, ""), here())); else beastOff();
  if(R.st.settings.music !== false) U.music(md.music || "calm", .5); else U.music(null);
  quiet(true);
}
function clearMood(){ MOOD.cur = null; MOOD.ch = null; U.sky(false); embers(false); beastOff(); U.music(null); }
function moodTick(){ const g = G(), md = MOOD.cur; if(!g || !md) return; if(md.night) g.time = .02; else if(md.day) g.time = .42; }
function quiet(on){ try{ const z = W.__SLquietZones || (W.__SLquietZones = []); const i = z.findIndex(q => q.id === "story"); if(i >= 0) z.splice(i, 1); const h = R.st && R.st.life.home; if(on && h) z.push({ id: "story", x: h[0], z: h[1], r: 90 }); }catch(e){} }
const here = () => { const p = PL(); return p ? [p.pos.x, p.pos.z] : null; };

/* ---------- body size: a toddler is a toddler ---------- */
export function bodyScale(age, adult){ if(adult) return 1; if(age <= 0) return .42; if(age <= 5) return .45 + age * .05; if(age <= 12) return .72 + (age - 6) * .035; return Math.min(1, .93 + (age - 13) * .02); }
function bodyTick(){ const p = PL(); if(!p || !p.model || !p.model.root) return; const s = bodyScale(R.st.life.age, R.m && R.m.def.body === "adult" || R.cine); const r = p.model.root.scale; if(Math.abs(r.x - s) > .001) r.setScalar(s); }

/* ---------- input locks ---------- */
let lockN = 0;
function lock(){ const s = SL(); lockN++; try{ if(s && s.input){ s.input.enabled = false; s.input.releaseLock && s.input.releaseLock(); } }catch(e){} }
function unlock(){ const s = SL(); lockN = Math.max(0, lockN - 1); if(lockN) return; try{ if(s && s.input && s.playing) s.input.enabled = true; }catch(e){} }

/* ---------- cinematics ---------- */
async function playCine(id, ch){
  const def = R.ct.cines[id]; if(!def) return;
  if(R.st.settings.skipSeen && R.st.done.beats.includes(ch.id + ":cine:" + id)){ return; }
  const p = PL(), g = G(), back = p ? { x: p.pos.x, z: p.pos.z, yaw: p.yaw } : null;
  const cam = g && g.cam, keep = cam ? { yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist } : null;
  R.cine = true; lock(); document.body.classList.add("cineOn");
  const actors = []; let shot = null, lastAt = null, orbit = 0;
  const S = s => typeof s === "string" && s.charAt(0) === "@" ? spot(R.st, ch, s.slice(1), here()) : s;
  if(def.music && R.st.settings.music !== false) U.music(def.music, .5);
  const npcDef = aid => { for(const m of ch.missions || []) for(const n of m.npcs || []) if(n.id === aid) return n; return { id: aid, name: "" }; };
  const tick = setInterval(() => {
    try{
      if(!shot || !cam || !p) return;
      const c = shot.cam; if(!c) return;
      cam.yaw += orbit * .05; if(c.dist != null) cam.dist = c.dist;
      if(p.model && p.model.root) p.model.root.visible = !!c.showPlayer;
      FX.rage = shot.fx && shot.fx.rage != null ? shot.fx.rage : FX.rage;
    }catch(e){}
  }, 50);
  try{
    await U.playCine(def, {
      fmt, cond: s => !s.if || C.condOk(s.if, R.st),
      onShot: s => {
        shot = s; orbit = (s.cam && s.cam.orbit) || 0;
        for(const a of actors.splice(0)) dropObj(a.m.root);
        if(s.cam && p && cam){
          const at = S(s.cam.at) || [p.pos.x, p.pos.z]; lastAt = at;
          p.pos.x = at[0]; p.pos.z = at[1]; p.pos.y = gy(at[0], at[1]);
          const lk = S(s.cam.look);
          if(lk) cam.yaw = Math.atan2(at[0] - lk[0], at[1] - lk[1]);
          if(s.cam.pitch != null) cam.pitch = s.cam.pitch;
          if(s.cam.dist != null) cam.dist = s.cam.dist;
        }
        for(const a of s.actors || []){ const d = Object.assign({}, npcDef(a.id), { at: S(a.at) }); if(lastAt && d.at) d.face = [lastAt[0] + Math.sin(cam ? cam.yaw : 0) * 4, lastAt[1] + Math.cos(cam ? cam.yaw : 0) * 4]; const n = spawnNpc(d); if(n) actors.push(n); }
        if(s.fx){ if(s.fx.shake && cam && cam.shake) cam.shake(s.fx.shake); if(s.fx.embers) embers(true); if(s.fx.redsky) U.sky(true); }
      }
    });
  }finally{
    clearInterval(tick);
    for(const a of actors) dropObj(a.m.root);
    if(p){ if(p.model && p.model.root) p.model.root.visible = true; const to = lastAt || (back && [back.x, back.z]); if(to){ p.pos.x = to[0]; p.pos.z = to[1]; p.pos.y = gy(to[0], to[1]); } }
    if(cam && keep){ cam.pitch = .3; cam.dist = keep.dist; }
    document.body.classList.remove("cineOn"); R.cine = false; unlock();
    if(MOOD.cur && R.st.settings.music !== false) U.music(MOOD.cur.music || "calm", .5);
    const k = ch.id + ":cine:" + id; if(!R.st.done.beats.includes(k)) R.st.done.beats.push(k);
  }
}

/* ---------- dialogue ---------- */
async function playDialogue(id){
  const def = R.ct.dialogues[id]; if(!def) return;
  R.dlg = true; lock();
  try{ await U.runDialogue(new C.Dialogue(def, R.st, vars()), { speed: R.st.settings.textSpeed, adapter, onNotes: showNotes }); }
  finally{ R.dlg = false; unlock(); }
}
function say(s){ if(!s) return; const who = fmt(s.who || ""), text = fmt(s.text || ""); U.toast((who ? who + ": " : "") + text); }

/* ---------- missions ---------- */
function teardownMission(){
  const M = R.m; if(!M) return; R.m = null;
  for(const o of M.objs3d) dropObj(o);
  for(const n of Object.values(M.npcs)) if(n) dropObj(n.m.root);
  for(const f of M.foes) dropFoe(f);
  for(const h of M.hz) dropObj(h.o);
  U.prompt(null); W.__kaCh = "";
  try{ const p = R.p; if(p && p.ow && String(p.ow.wpId || "").startsWith("story")){ p.ow.wp = null; p.ow.wpId = null; } }catch(e){}
}
function dropFoe(f){ const g = G(); try{ f.remove(); }catch(e){} if(g){ const i = g.enemies.indexOf(f); if(i >= 0) g.enemies.splice(i, 1); } }
function spawnFoes(M, list){
  const k = K(), g = G(), t = T(); if(!k || !k.foe || !g || !t) return;
  for(const e of list || []){
    const at = e.at || here() || [0, 0];
    for(let i = 0; i < (e.count || 1); i++){
      try{ const a = Math.random() * 6.28, r = (e.spread || 3) * Math.random(); const f = k.foe(g, { kind: "rogue", home: new t.Vector3(at[0] + Math.sin(a) * r, 0, at[1] + Math.cos(a) * r), level: Math.max(1, e.level | 0 || 1), outline: g.quality === "high" });
        f.slStoryTag = e.tag || "foe"; f.slStoryBoss = !!e.boss; f.adminSpawn = !0; if(e.hp) f.maxHp = f.hp = +e.hp; if(e.name) f.name = fmt(e.name);
        g.enemies.push(f); M.foes.push(f); }catch(err){ warn("foe", err); }
    }
  }
}
function setupMission(id, ch){
  teardownMission();
  const def = resolveMission(R.st, R.ct, ch, id, here());
  if(!def) throw new Error("no mission " + id);
  const M = R.m = { id, def, ch, npcs: {}, foes: [], objs3d: [], marks: {}, hz: [], hzT: 1.5, stage: -1, done: null, seenNow: false, guards: [] };
  for(const n of def.npcs || []){ const s = spawnNpc(n); if(s) M.npcs[n.id] = s; }
  spawnFoes(M, def.enemies);
  U.banner("MISSION", fmt(def.title), fmt(def.briefing || ""));
  return new Promise(res => { M.done = res; });
}
function stageDef(M){ const ms = R.st.cur && R.st.cur.m; return ms && M.def.stages[ms.stage]; }
function buildStage(M){
  const ms = R.st.cur.m; M.stage = ms.stage;
  for(const o of M.objs3d) dropObj(o); M.objs3d = []; M.marks = {}; M.guards = [];
  const sg = stageDef(M) || {};
  for(const d of sg.objectives || []){
    if(d.type === "collect") for(const it of d.items || []){ const o = marker("item", it.at[0], it.at[1], fmt(it.name || "")); if(o){ M.objs3d.push(o); M.marks[it.id] = o; } }
    if(d.type === "investigate") for(const it of d.points || []){ const o = marker("point", it.at[0], it.at[1], ""); if(o){ M.objs3d.push(o); M.marks[it.id] = o; } }
    if(d.type === "find" && d.at){ const o = marker("item", d.at[0], d.at[1], ""); if(o){ o.scale.setScalar(.6); M.objs3d.push(o); M.marks[d.item] = o; } }
    if(d.type === "track") (d.trail || []).forEach((tp, i) => { const o = marker("print", tp.at[0], tp.at[1]); if(o){ const nx = (d.trail[i + 1] || {}).at; if(nx) o.rotation.y = Math.atan2(nx[0] - tp.at[0], nx[1] - tp.at[1]); o.visible = i < 2; M.objs3d.push(o); M.marks["tr" + i] = o; } });
    if(d.type === "stealth") for(const gd of d.guards || []){
      const n = M.npcs[gd.npc]; const base = gd.face && gd.at ? Math.atan2(gd.face[0] - gd.at[0], gd.face[1] - gd.at[1]) : 0;
      let cone = null; try{ const t = T(); cone = new t.Mesh(new t.RingGeometry(.6, gd.range || 8, 24, 1, -((gd.fov || 60) * D2R) / 2, (gd.fov || 60) * D2R), new t.MeshBasicMaterial({ color: 0xff4040, transparent: true, opacity: .22, depthWrite: false, side: t.DoubleSide })); cone.rotation.x = -Math.PI / 2; const g2 = new t.Group(); g2.add(cone); g2.position.set(gd.at[0], gy(gd.at[0], gd.at[1]) + .05, gd.at[1]); addObj(g2); M.objs3d.push(g2); cone = g2; }catch(e){}
      const zz = label("z z z", "#cfe6ff", 30); if(zz && n){ zz.position.y = 2.1; zz.visible = false; n.m.root.add(zz); }
      M.guards.push({ gd, n, base, cone, zz, obj: d.id });
    }
    if(d.type === "escort" || d.type === "protect"){ const n = M.npcs[d.npc]; if(n) n.follow = d.type === "escort"; if(n && d.type === "protect") n.follow = false; }
    if(d.type === "rescue"){ const n = M.npcs[d.npc]; if(n) n.follow = !!(ms.objs[d.id] && ms.objs[d.id].freed); }
  }
  if(sg.enemies) spawnFoes(M, sg.enemies);
}
/* where an objective wants the player to go (for the waypoint and the map pin) */
function objTarget(M, d, s){
  const np = id => M.npcs[id] && M.npcs[id].pos();
  switch(d.type){
    case "reach": case "timed": return d.at;
    case "interact": return np(d.target) || d.at;
    case "find": return d.at;
    case "investigate": { const p = (d.points || []).find(x => !(s.seen || []).includes(x.id)); return p && p.at; }
    case "collect": { const p = (d.items || []).find(x => !(s.got || []).includes(x.id)); return p && p.at; }
    case "track": return ((d.trail || [])[s.i] || {}).at;
    case "escort": return d.to;
    case "rescue": return s.freed ? d.to : np(d.npc);
    case "stealth": return d.to;
    case "escape": return null;
    case "defend": return d.at;
    default: return null;
  }
}
/* the closest thing the player can use right now */
function interactables(M){
  const ms = R.st.cur.m, sg = stageDef(M) || {}, out = [];
  for(const d of sg.objectives || []){
    const s = ms.objs[d.id]; if(!s || s.st !== "active") continue;
    const np = id => M.npcs[id] && M.npcs[id].pos();
    if(d.type === "interact"){ const at = np(d.target) || d.at; if(at) out.push({ id: d.target, at, r: 2.6, label: d.label ? fmt(d.label) : "Talk to " + ((M.npcs[d.target] || {}).name || "them"), t: "interact" }); }
    if(d.type === "find" && d.at) out.push({ id: d.item, at: d.at, r: d.r || 1.8, label: d.label ? fmt(d.label) : "Search here", t: "interact" });
    if(d.type === "investigate") for(const p of d.points || []) if(!(s.seen || []).includes(p.id)) out.push({ id: p.id, at: p.at, r: 2, label: "Look: " + fmt(p.name || "something"), t: "interact" });
    if(d.type === "collect") for(const p of d.items || []) if(!(s.got || []).includes(p.id)) out.push({ id: p.id, at: p.at, r: 1.9, label: "Pick up: " + fmt(p.name || "it"), t: "collect" });
    if(d.type === "rescue" && !s.freed){ const at = np(d.npc); if(at) out.push({ id: d.npc, at, r: 2.4, label: d.label ? fmt(d.label) : "Help " + ((M.npcs[d.npc] || {}).name || "them"), t: "interact" }); }
  }
  return out;
}
function feed(ev){
  const M = R.m; if(!M || !R.st.cur || !R.st.cur.m) return;
  let out;
  try{ out = C.handle(R.st, R.ct, ev); }catch(e){ warn("handle", e); return; }
  for(const o of out){
    if(o.k === "objDone" && !o.optional && o.text){ /* quiet: the tracker shows progress */ }
    if(o.k === "objDone" && o.optional) U.toast("✓ " + String(o.text || "").replace(/^Optional:\s*/i, ""));
    if(o.k === "follow"){ const n = M.npcs[o.npc]; if(n){ n.follow = true; U.toast(n.name + " follows you"); } }
    if(o.k === "phase" && o.say) say(o.say);
    if(o.k === "stageDone" && o.onDone && o.onDone.say) say(o.onDone.say);
    if(o.k === "stage"){ buildStage(M); if(o.onEnter && o.onEnter.say) say(o.onEnter.say); save(); }
    if(o.k === "missionDone" || o.k === "missionFailed"){ const res = M.done; M.done = null; res && res(o.k); }
  }
  if(out.length) U.refreshArchive();
}
function missionTick(dt){
  const M = R.m; if(!M || !M.done || R.dlg || R.cine) return;
  const p = PL(); if(!p) return;
  const ms = R.st.cur && R.st.cur.m; if(!ms || ms.status !== "active") return;
  if(M.stage !== ms.stage) buildStage(M);
  const px = p.pos.x, pz = p.pos.z, sg = stageDef(M) || {};
  /* npcs */
  for(const n of Object.values(M.npcs)){
    if(!n) continue;
    if(n.follow){ const back = [px - Math.sin(p.yaw || 0) * 1.8, pz - Math.cos(p.yaw || 0) * 1.8], q = n.pos(); if(Math.hypot(q[0] - px, q[1] - pz) > 2.2) moveNpc(n, back[0], back[1], dt); else animModel(n.m, dt, 0); }
    else animModel(n.m, dt, 0);
    const q = n.pos(); feed({ t: "npc", id: n.id, x: q[0], z: q[1], hp: n.hp });
  }
  /* guards */
  M.seenNow = false;
  for(const G0 of M.guards){
    const { gd } = G0, per = gd.period || 7, ph = (R.t / per) % 1, dozing = ph < (gd.doze || 0);
    const yaw = G0.base + Math.sin(R.t * Math.PI * 2 / per) * (gd.sweep || 0) * D2R / 2;
    if(G0.cone){ G0.cone.rotation.y = yaw; G0.cone.visible = !dozing; }
    if(G0.zz) G0.zz.visible = dozing;
    if(G0.n) G0.n.m.root.rotation.y = yaw;
    const s = ms.objs[G0.obj]; if(!s || s.st !== "active" || dozing) continue;
    const dx = px - gd.at[0], dz = pz - gd.at[1], d = Math.hypot(dx, dz);
    if(d < (gd.range || 8)){ let da = Math.atan2(dx, dz) - yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); if(Math.abs(da) < (gd.fov || 60) * D2R / 2){ M.seenNow = true; feed({ t: "seen", dt }); } }
  }
  /* hazards */
  const hz = M.def.hazard;
  if(hz && (hz.stages || []).includes(ms.stage)){
    M.hzT -= dt;
    if(M.hzT <= 0){ M.hzT = (hz.every || 2) * rand(.75, 1.25);
      const tgtN = Object.values(M.npcs)[0], useN = tgtN && Math.random() < .4, base = useN ? tgtN.pos() : [px, pz];
      const a = Math.random() * 6.28, r = rand(0, 2.6), x = base[0] + Math.sin(a) * r, z = base[1] + Math.cos(a) * r;
      try{ const o = ring(hz.r || 2, 0xff6a1a, .55); o.position.set(x, gy(x, z) + .06, z); o.scale.setScalar(.2); addObj(o); M.hz.push({ o, x, z, t: 1.15 }); }catch(e){}
    }
    for(const h of M.hz.slice()){
      h.t -= dt; try{ const k = 1 - Math.max(0, h.t) / 1.15; h.o.scale.setScalar(.2 + k * .8); h.o.material.opacity = .35 + k * .5; }catch(e){}
      if(h.t <= 0){
        dropObj(h.o); M.hz.splice(M.hz.indexOf(h), 1);
        if(Math.hypot(px - h.x, pz - h.z) < (hz.r || 2)) hurt(+hz.dmg || 6);
        for(const n of Object.values(M.npcs)) if(n){ const q = n.pos(); if(Math.hypot(q[0] - h.x, q[1] - h.z) < (hz.r || 2)){ n.hp = Math.max(0, n.hp - (+hz.dmg || 6) * 1.6); U.toast(n.name + " is hit!"); } }
        try{ const k = K(); k && k.V && k.V().hit && k.V().hit(); }catch(e){}
      }
    }
  } else if(M.hz.length){ for(const h of M.hz) dropObj(h.o); M.hz = []; }
  /* foes */
  let alive = 0, inside = 0;
  for(const f of M.foes.slice()){
    if(f.dead || f.hp <= 0){ if(!f._stDead){ f._stDead = 1; feed({ t: "kill", tag: f.slStoryTag }); } continue; }
    alive++;
    if(f.slStoryBoss) feed({ t: "boss", tag: f.slStoryTag, pct: f.hp / (f.maxHp || 1) });
    for(const d of sg.objectives || []) if(d.type === "defend" && d.at && Math.hypot(f.pos.x - d.at[0], f.pos.z - d.at[1]) < (d.r || 6)) inside++;
  }
  if((sg.objectives || []).some(d => d.type === "defend")) feed({ t: "enemyIn", n: inside });
  if(!R.m) return;
  /* markers */
  for(const o of M.objs3d){ const u = o.userData; if(u.spin) u.spin.rotation.z += dt; if(u.bob) u.bob.position.y = .5 + Math.sin(R.t * 3) * .08; }
  for(const d of sg.objectives || []){
    const s = ms.objs[d.id]; if(!s) continue;
    if(d.type === "collect") for(const it of d.items || []) if((s.got || []).includes(it.id) && M.marks[it.id]) M.marks[it.id].visible = false;
    if(d.type === "investigate") for(const it of d.points || []) if((s.seen || []).includes(it.id) && M.marks[it.id]) M.marks[it.id].visible = false;
    if(d.type === "find" && s.st !== "active" && M.marks[d.item]) M.marks[d.item].visible = false;
    if(d.type === "track") (d.trail || []).forEach((tp, i) => { const o = M.marks["tr" + i]; if(o) o.visible = i >= s.i && i < s.i + 2; });
  }
  /* time + position */
  feed({ t: "tick", dt, seenNow: M.seenNow });
  if(!R.m) return;
  feed({ t: "pos", x: px, z: pz });
  if(!R.m) return;
  /* prompt */
  let best = null, bd = 99;
  for(const it of interactables(M)){ const d = Math.hypot(px - it.at[0], pz - it.at[1]); if(d < it.r && d < bd){ bd = d; best = it; } }
  M.prompt = best;
  if(best && !(SL() && SL().currentInteract)) U.prompt(best.label, "E", () => useTarget(best)); else U.prompt(null);
  guide(M);
}
function useTarget(it){ if(!R.m || !it) return; feed({ t: it.t, id: it.id }); U.prompt(null); }
function hurt(n){
  const p = PL(); if(!p) return;
  try{ const k = K(); k && k.B && k.B.emit && k.B.emit("dmg", { pos: p.pos, n: Math.round(n), kind: "fire" }); }catch(e){}
  if(p.hp - n <= 0){ dead(); return; }
  p.hp -= n;
}
function dead(){ const p = PL(); if(p){ p.hp = Math.max(1, Math.round((p.maxHp || 100) * .4)); p.invulnT = Math.max(p.invulnT || 0, 1.5); p.dead = false; } R.st.stats.deaths = (R.st.stats.deaths || 0) + 1; feed({ t: "dead" }); }
/* quest tracker line + waypoint + map pin for the current objective */
function guide(M){
  const ms = R.st.cur && R.st.cur.m; if(!ms) return;
  const objs = C.objectives(R.st, R.ct).filter(o => o.st === "active");
  const main = objs.find(o => !o.optional) || objs[0];
  W.__kaCh = R.st.settings.tracker !== false && main ? fmt(main.text) : "";
  let at = null; if(main){ const s = ms.objs[main.id] || {}; const d = (stageDef(M).objectives || []).find(x => x.id === main.id); at = d && objTarget(M, d, s); }
  M.goal = at ? { at, text: main ? fmt(main.text) : "" } : null;
  try{ const p = R.p; if(p && p.ow && R.st.settings.waypoint !== false){ if(at){ p.ow.wp = [at[0], at[1]]; p.ow.wpId = "story"; } else if(p.ow.wpId === "story"){ p.ow.wp = null; p.ow.wpId = null; } } }catch(e){}
}
async function runMission(id, ch, resume){
  let mid = id;
  for(let guard = 0; guard < 40 && R.on; guard++){
    if(!resume || !R.st.cur.m || R.st.cur.m.id !== mid){ const r = C.startMission(R.st, R.ct, mid, ctx()); if(!r.ok){ warn("mission gated", mid, r.why); return; } }
    resume = false;
    save();
    const wait = setupMission(mid, ch);
    const intro = R.ct.mission(mid).intro; if(intro && R.ct.dialogues[intro]) await playDialogue(intro);
    const k = await wait;
    teardownMission();
    const r = C.missionEnd(R.st, R.ct, adapter);
    showNotes(r.notes);
    if(r.outro){ if(R.ct.dialogues[r.outro]) await playDialogue(r.outro); else if(R.ct.cines[r.outro]) await playCine(r.outro, ch); }
    if(r.k === "done"){ U.banner("MISSION COMPLETE", fmt(R.ct.mission(mid).title), ""); save(); return; }
    if(r.k === "branch"){ U.banner("THINGS CHANGE", fmt(R.ct.mission(r.to).title), ""); mid = r.to; resume = true; save(); continue; }
    U.banner("MISSION FAILED", fmt(R.ct.mission(mid).title), "Starting the mission again."); save();
    await sleep(2500);
    void k;
  }
}

/* ---------- the director: chapters, beats ---------- */
const ctx = () => ({ st: R.st, profile: R.p, rankIdx: 0 });
function chapterBanner(ch){ const era = R.ct.era(ch.era); U.banner((era ? era.name : "").toUpperCase(), fmt(ch.title), R.st.life.age === 0 ? "Newborn" : "Age " + R.st.life.age); }
function toHome(ch){ const p = PL(); if(!p) return; const h = spot(R.st, ch, "home", here()); p.pos.x = h[0]; p.pos.z = h[1]; p.pos.y = gy(h[0], h[1]); }
export async function direct(){
  if(R.busy || !R.on) return; R.busy = true;
  try{
    for(let guard = 0; guard < 60 && R.on; guard++){
      if(!R.st.cur){
        const nx = R.ct.next(ctx());
        if(!nx){ upToDate(); break; }
        const r = C.startChapter(R.st, R.ct, nx.id, ctx()); if(!r.ok){ warn("chapter gated", nx.id, r.why); break; }
        const ch = R.ct.chapter(nx.id);
        spot(R.st, ch, "spawn", here()); toHome(ch); applyMood(ch); C.checkpoint(R.st, "chapter-start", ch.id); save();
        chapterBanner(ch); await sleep(2600);
      }
      const ch = R.ct.chapter(R.st.cur.chapter);
      if(!ch){ R.st.cur = null; continue; }
      if(MOOD.ch !== ch.id) applyMood(ch);
      const b = C.curBeat(R.st, R.ct);
      if(b){
        try{
          if(b.cine) await playCine(b.cine, ch);
          else if(b.dialogue) await playDialogue(b.dialogue);
          else if(b.mission) await runMission(b.mission, ch, false);   // a mission always restarts from its start on continue
        }catch(e){ warn("beat", ch.id, b.id, e); teardownMission(); unlock(); }
        if(!R.on) break;
      }
      const r = C.beatDone(R.st, R.ct, adapter, ctx());
      showNotes(r.notes); save();
      if(r.chapterDone){
        clearMood();
        U.banner("CHAPTER COMPLETE", fmt(ch.title), r.next ? "" : "");
        await sleep(3400);
        if(!r.next){ upToDate(); break; }
        const nch = R.ct.chapter(r.next);
        U.toast("Next: " + fmt(nch.title) + (nch.age ? " · age " + nch.age : ""));
        await sleep(1500);
      }
    }
  }catch(e){ warn("director", e); }
  finally{ R.busy = false; U.refreshArchive(); }
}
function upToDate(){ quiet(true); W.__kaCh = ""; U.banner("TO BE CONTINUED", "Your chronicle is up to date", "Open the archive (" + (R.cfg.hotkeyLabel || ";") + ") to look back on your life so far."); }

/* ---------- archive ---------- */
function archiveModel(){ return U.model(C, R.ct, R.st, { level: R.p && R.p.level, rankIdx: 0, hotkeyLabel: R.cfg.hotkeyLabel || ";" }); }
export function openArchive(tab){
  if(R.cine) return;
  lock();
  U.openArchive(archiveModel, {
    resume: () => { U.closeArchive(); direct(); },
    setSetting: (k, v) => { R.st.settings[k] = v; if(k === "music"){ if(v && MOOD.cur) U.music(MOOD.cur.music || "calm", .5); else U.music(null); } save(); },
    save: () => { U.toast(save() ? "Story saved" : "Could not save just now"); },
    restore: () => restoreCheckpoint(),
    quit: () => quit(),
    onClose: () => unlock()
  }, tab);
}
function restoreCheckpoint(){
  const c = C.lastCheckpoint(R.st); if(!c){ U.toast("No checkpoint yet"); return; }
  if(W.confirm && !W.confirm("Go back to your last checkpoint? Chapters you finished stay finished.")) return;
  teardownMission(); const keepCps = R.st.cps, keepSet = R.st.settings;
  const st = C.unionDone(c.st, R.st); st.cps = keepCps; st.settings = keepSet; R.st = st; R.p.story = st; save();
  U.closeArchive(); U.toast("Back to your last checkpoint"); direct();
}
function quit(){ try{ teardownMission(); save(); }catch(e){} try{ W.SLStory.quit(); }catch(e){ try{ location.reload(); }catch(_){} } }

/* ---------- hooks into the page ---------- */
function hooks(){
  /* keys: the archive hotkey, and E for story prompts (only when the game itself has nothing to interact with) */
  const hk = R.cfg.hotkey || "Semicolon";
  W.addEventListener("keydown", e => {
    if(!R.on || e.repeat) return;
    const tg = e.target && e.target.tagName; if(tg && /INPUT|TEXTAREA|SELECT/.test(tg)) return;
    if(e.code === hk){ e.preventDefault(); if(U.archiveOpen()) U.closeArchive(); else openArchive(); return; }
    if(e.code === "KeyE" && R.m && R.m.prompt && !R.dlg && !R.cine && !(SL() && SL().currentInteract)){ e.preventDefault(); e.stopImmediatePropagation(); useTarget(R.m.prompt); }
  }, true);
  /* a touch / mouse button for the archive */
  try{ const b = U.h("button", { id: "slStBtn", "aria-label": "Story archive", onclick: () => openArchive(), style: { position: "fixed", right: "12px", top: "calc(50% - 22px)", zIndex: 9200, width: "44px", height: "44px", borderRadius: "50%", border: "1px solid rgba(217,180,106,.6)", background: "rgba(10,11,15,.82)", color: "#d9b46a", font: "700 18px serif", cursor: "pointer" } }, "記"); document.body.append(b); }catch(e){}
  /*hg153{ up153 hook guard: copy the other modules' "__" marks onto a new wrapper, skip when our own wrapper is already in the chain, depth cap 32 */function hg153on(k){try{var v=W.localStorage&&W.localStorage.getItem(k);return v!=="0"&&v!=="off";}catch(e){return true;}}function hg153has(f,t){for(var i=0;f&&i<64;i++,f=f._sl153in)if(f._sl153===t||f["__"+t])return true;return false;}function hg153cap(f,dk,t){if(f&&(f[dk]|0)>=32){if(!hg153cap[t]){hg153cap[t]=1;try{console.warn("up153: "+t+" hook chain at the depth cap, not wrapping again");}catch(e){}}return true;}return false;}function hg153mark(w,f,dk,t){if(f)for(var k of Object.keys(f))if(k.startsWith("__"))w[k]=f[k];w[dk]=(f?(f[dk]|0):0)+1;w._sl153=t;w._sl153in=f||null;return w;}function hg153dd(a){if(!Array.isArray(a))return a;var s=new Set();return a.filter(function(x){if(!x)return false;var k=x.id!=null?"i"+x.id:"n"+x.name+"@"+x.at;if(s.has(k))return false;s.add(k);return true;});}/*}hg153*/
  /* death never ends a story life: it fails the mission step (and the mission retries) */
  const wrapLethal = () => { const f = W.__SL2lethal; if(f && f.__story) return; const HG = hg153on("slWrapGuard"); if (HG && (hg153has(f, "story") || hg153cap(f, "__slDepth", "lethal"))) return; const w = function(pl){ try{ if(R.on && R.m && R.m.done){ dead(); return true; } }catch(e){} return f ? f.apply(this, arguments) : false; }; if (HG) hg153mark(w, f, "__slDepth", "story"); w.__story = 1; W.__SL2lethal = w; };
  /* map pins: chain whatever is there (sage.js replaces it without chaining, so re-check) */
  const wrapPins = () => { const f = W.__SL2pins; if(f && f.__story) return; const HG = hg153on("slPinsGuard"); if (HG && (hg153has(f, "story") || hg153cap(f, "__slPinDepth", "pins"))) return; const w = function(p){ let a = []; try{ a = f ? f.apply(this, arguments) || [] : []; }catch(e){} try{ if(R.m && R.m.goal) a = a.concat([{ id: "story_goal", name: R.m.goal.text || "Story", icon: "📜", cat: "story", at: R.m.goal.at, r: 3, sub: fmt(R.m.def.title) }]); }catch(e){} if (HG) try{ a = hg153dd(a); }catch(e){} return a; }; if (HG) hg153mark(w, f, "__slPinDepth", "story"); w.__story = 1; W.__SL2pins = w; };
  /* the in-game "quit to menu" saves the story and goes back to the Main World menu */
  const wrapQuit = () => { const s = SL(); if(!s || !s.quitToMenu || s.quitToMenu.__story) return; const q = () => quit(); q.__story = 1; s.quitToMenu = q; };
  /* the tracker line opens the archive */
  const tracker = () => { try{ const el = document.querySelector(".bnTrack.exTrack"); if(el && !el.__st){ el.__st = 1; el.classList.add("slStTrk"); el.addEventListener("click", () => openArchive("story")); } }catch(e){} };
  const every = () => { try{ wrapLethal(); wrapPins(); wrapQuit(); tracker(); }catch(e){} };
  every(); setInterval(every, 1000);
  W.addEventListener("beforeunload", () => { try{ if(R.on && !W.__slNoSave){ R.p.story = R.st; shadowSave(); } }catch(e){} });
  /* the frame loop */
  let last = performance.now();
  const loop = now => {
    const dt = Math.min(.1, Math.max(0, (now - last) / 1000)); last = now; R.t += dt;
    try{
      if(R.on && SL() && SL().playing && PL()){
        moodTick(); bodyTick(); beastTick(dt); emberTick(dt);
        if(!(SL().menuOpen) && !U.archiveOpen()) missionTick(dt);
      }
    }catch(e){ if(!R._loopWarn){ R._loopWarn = 1; warn("tick", e); } }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

/* ---------- boot ---------- */
function waitFor(fn, ms){ return new Promise((res, rej) => { const t0 = Date.now(); const i = setInterval(() => { let v = null; try{ v = fn(); }catch(e){} if(v){ clearInterval(i); res(v); } else if(Date.now() - t0 > ms){ clearInterval(i); rej(new Error("timeout")); } }, 150); }); }
function fatal(msg){ U.css(); const d = U.h("div", { id: "slStPick" }, U.h("div", { class: "wrap" }, U.h("h1", {}, "STORY MODE"), U.h("h2", {}, "Story Mode could not start"), U.h("p", { style: { color: "#cfc8bb" } }, msg), U.h("button", { class: "btn pri", onclick: () => W.SLStory.quit() }, "Back to the main menu"))); document.body.append(d); }
function defaultAp(o){ return { style: "blocky", body: o.body === "female" ? "female" : "male", hairstyle: o.body === "female" ? "long" : "spiky", hair: "#1d1a1a", eyes: "#2b2b33", outfit: "#3a4a5a", headband: "none" }; }
function newFlow(){
  const sk = SK(), cl = storyClans(sk.me(), R.cfg), vil = Object.values(sk.Et() || {}).filter(v => v && v.id && v.name && !/soul|bleach/i.test(v.id)).map(v => ({ id: v.id, name: v.name }));
  U.openOrigin({ cfg: R.cfg, clans: cl, villages: vil.length ? vil : [{ id: "leaf", name: "Hidden Leaf" }], nameError }, o => {
    try{
      sk.cc({ mode: "edit", initial: { name: o.given, clan: o.clan, village: o.village, appearance: defaultAp(o) }, onBack: () => newFlow(),
        onDone: H => create(o, (H && H.appearance) || defaultAp(o)) });
    }catch(e){ warn("creator", e); create(o, defaultAp(o)); }
  }, () => W.SLStory.quit());
}
function create(o, ap){
  const sk = SK();
  const p = sk.zu({ name: o.given, appearance: ap, clan: o.clan, village: o.village });
  p.story = lifeFrom(o); p.storyMode = { v: 1, slot: R.slot, created: Date.now() }; p.time = .32;
  sk.Qn(p);
  try{ const b = W.__slStoryBoot; if(b){ b.mode = "continue"; sessionStorage.setItem("slStoryBoot", JSON.stringify(b)); } }catch(e){}
  start(p, true);
}
async function start(p, isNew){
  let shadow = null; try{ shadow = localStorage.getItem(cpKey()); }catch(e){}
  const L = C.load(p.story, shadow);
  R.st = L.st; R.p = p; p.story = R.st;
  if(L.recovered) setTimeout(() => U.toast("Your story save was repaired from a checkpoint"), 2500);
  try{ SL().startGame(p); }catch(e){ warn("startGame", e); fatal("The world could not be loaded."); return; }
  await waitFor(() => PL(), 30000).catch(() => null);
  R.on = true; W.__slStory = true;
  quiet(true);
  if(!R.hooked){ R.hooked = true; hooks(); }
  if(isNew) save();
  setTimeout(() => direct(), isNew ? 400 : 1200);
}
export async function boot(){
  const b = W.__slStoryBoot; if(!b) return;
  R.slot = b.slot | 0; W.__slStory = true;
  U.css();
  try{ const d = await loadData(); R.cfg = d.cfg; R.names = d.names; R.ct = d.ct; }catch(e){ warn("data", e); fatal("The story files could not be loaded. Check your connection and try again."); return; }
  try{ await waitFor(() => SL() && SL().startGame && SK() && K() && document.getElementById("mainMenu"), 90000); }catch(e){ fatal("The game took too long to load."); return; }
  W.SLStory.archive = t => openArchive(t);
  W.SLStory.state = () => R.st;
  let p = null;
  if(b.mode === "continue"){ try{ p = SK().co(); }catch(e){ p = null; } }
  if(p && p.story) start(p, false);
  else newFlow();
}
if(W.__slStoryOn && !W.__slStoryRtTest) boot();
/* test hooks (node tests drive missions with a stub world; unused in the game) */
export const _t = { setupMission, missionTick, buildStage, feed, teardownMission, runMission, playDialogue, useTarget, interactables, FX, MOOD };
