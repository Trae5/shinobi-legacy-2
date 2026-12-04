/* ============================================================
   Shinobi Legacy: Remastered - Exams 2 (up42 Phase 1 + up43 Phase 2): the shared exam system.
   - one rank ladder everywhere (profile.exams.passed, never lowered)
   - profile.exams.v2 (additive save data) + one-time, idempotent migration
   - grades S-F, retake cooldowns, checkpoints, rewards paid once (exams.log rN guard)
   - 3 persistent rivals (exams2_rivals.js), arena / cinematics / crowd (exams2_arena.js)
   - Exams menu tab, in-world summons, results card, HUD line
   - the Academy "Headband Trials" (ex_academy.js) replaces the old Genin exam + academy popups
   Flag: window.__slExams2 === false -> this module is never loaded and every hook in game.js /
   academy.js / academyExam.js / squad.js falls straight through to the old code.
   Shinobi world only: nothing here runs in the Soul Society world.
   ============================================================ */
import { ensureRivals, recordResult, line as rivalLine, first as rivalFirst, STYLES, PERS, VILLAGE_NAME } from "./exams2_rivals.js?v=ex1";

const W = globalThis;
export const VERSION = 1;
export const on = () => W.__slExams2 !== false;
const K = () => W.__SL2ex2k || null;
const SL = () => W.SL || null;
const now = () => Date.now();

/* ---------- ranks (one ladder) ---------- */
export const RANKS = [
  { name: "Academy Student", minLevel: 1 }, { name: "Genin", minLevel: 3 }, { name: "Chunin", minLevel: 6 },
  { name: "Jonin", minLevel: 10 }, { name: "Special Jonin", minLevel: 14 }, { name: "ANBU", minLevel: 18 }, { name: "Kage-level", minLevel: 25 }
];
function ranks(){ try{ const k = K(); const x = k && k.xn && k.xn(); if(Array.isArray(x) && x.length === 7) return x; }catch(e){} return RANKS; }
export function levelRank(lv){ let r = 0; ranks().forEach((t, i) => { if((lv || 1) >= t.minLevel) r = i; }); return r; }
/* the legacy exams object, created exactly like game.js ensureExams (ji) */
export function ensureLegacy(p){
  if(!p) return null;
  try{ const k = K(); if(k && k.ji) return k.ji(p); }catch(e){}
  if(!p.exams || typeof p.exams !== "object") p.exams = { passed: levelRank(p.level || 1), active: null, log: [] };
  if(!Array.isArray(p.exams.log)) p.exams.log = [];
  return p.exams;
}
/* gated rank index. Genin comes from graduating (any level, as the academy always showed);
   Chunin and up still need the level as well as the exam. */
export function gatedIdx(p, ex){
  ex = ex || ensureLegacy(p); if(!ex) return 0;
  const passed = Math.max(0, Math.min(6, ex.passed | 0));
  return Math.max(Math.min(levelRank((p && p.level) || 1), passed), passed >= 1 ? 1 : 0);
}
export function rankIdx(p){ return gatedIdx(p); }
export function rankName(p){
  if(!p) return ranks()[0].name;
  if(p.rankOverride && ranks().some(r => r.name === p.rankOverride)) return p.rankOverride;
  return ranks()[gatedIdx(p)].name;
}

/* ---------- v2 save block (additive) ---------- */
export function freshV2(){ return { ver: VERSION, cur: null, rec: {}, rivals: [], cd: {}, spec: null, migrated: {}, cos: [], wear: {} }; }
export function ensureV2(p){
  const ex = ensureLegacy(p); if(!ex) return null;
  let v = ex.v2;
  if(!v || typeof v !== "object" || Array.isArray(v)) v = ex.v2 = freshV2();
  const f = freshV2();
  for(const k of Object.keys(f)) if(v[k] === undefined || v[k] === null && k !== "cur" && k !== "spec") v[k] = f[k];
  if(typeof v.rec !== "object" || Array.isArray(v.rec)) v.rec = {};
  if(typeof v.cd !== "object" || Array.isArray(v.cd)) v.cd = {};
  if(typeof v.migrated !== "object" || Array.isArray(v.migrated)) v.migrated = {};
  if(!Array.isArray(v.cos)) v.cos = [];
  if(typeof v.wear !== "object" || Array.isArray(v.wear)) v.wear = {};
  if(v.cur && (typeof v.cur !== "object" || typeof v.cur.id !== "string")) v.cur = null;
  ensureRivals(p, v);
  return v;
}

/* ---------- grades ---------- */
export const GRADES = ["S", "A", "B", "C", "F"];
export function gradeOf(score){ const s = +score || 0; return s >= 92 ? "S" : s >= 82 ? "A" : s >= 72 ? "B" : s >= 60 ? "C" : "F"; }
export const PASS = 60;
export const passes = s => (+s || 0) >= PASS;
export const MULT = { S: 1.5, A: 1.3, B: 1.15, C: 1, F: 0 };
export function overall(scores, keys){ const v = keys.map(k => Math.max(0, Math.min(100, +scores[k] || 0))); return Math.round(v.reduce((a, b) => a + b, 0) / (v.length || 1)); }
export const clamp100 = x => Math.max(0, Math.min(100, Math.round(+x || 0)));

/* ---------- cooldowns ---------- */
export const COOLDOWN_MS = { academy: 10 * 60e3, chunin: 20 * 60e3, jonin: 30 * 60e3 };
export function cdLeft(p, id, t){ const v = ensureV2(p); const u = v && +v.cd[id] || 0; return Math.max(0, u - (t || now())); }
export function setCd(p, id, ms, t){ const v = ensureV2(p); if(v) v.cd[id] = (t || now()) + Math.max(0, ms); }
export function clearCd(p){ const v = ensureV2(p); if(v) v.cd = {}; }
export const fmtCd = ms => { const s = Math.ceil(ms / 1000), m = Math.floor(s / 60), x = s % 60; return m + ":" + (x < 10 ? "0" : "") + x; };

/* ---------- rewards, paid once ---------- */
const BASE = { 1: { ryo: 150, xp: 300, title: null }, 2: { ryo: 400, xp: 780, title: "Chunin Graduate" }, 3: { ryo: 800, xp: 1500, title: null },
  4: { ryo: 1200, xp: 2800, title: null }, 5: { ryo: 1800, xp: 4200, title: "Masked Blade" }, 6: { ryo: 4000, xp: 10000, title: "Kage Candidate" } };
export function baseReward(to){ try{ const k = K(); const d = k && k.Dp && k.Dp(); const e = Array.isArray(d) && d.find(x => x.to === to); if(e) return { ryo: e.ryo, xp: e.xp, title: e.title || null }; }catch(e){} return BASE[to] || { ryo: 0, xp: 0, title: null }; }
export const hasLog = (ex, to) => !!(ex && Array.isArray(ex.log) && ex.log.some(o => o && o.k === "r" + to));
function emit(n, d){ try{ const k = K(); k && k.B && k.B.emit(n, d); }catch(e){} }
function addTitle(p, t){ if(!t) return false; p.titlesOwned = Array.isArray(p.titlesOwned) ? p.titlesOwned : []; if(p.titlesOwned.includes(t)) return false; p.titlesOwned.push(t); return true; }
/* raise the rank to `to` and pay its reward, unless that rank was already held or already paid.
   Returns { paid, ryo, xp, titles[] } - paid:false means nothing was given (replay / legacy / double). */
export function grant(p, to, opt){
  opt = opt || {}; const ex = ensureLegacy(p); if(!ex) return { paid: false };
  const held = (ex.passed | 0) >= to, logged = hasLog(ex, to);
  const titles = [];
  if(held || logged){
    ex.passed = Math.max(ex.passed | 0, to);               // never lower, never pay twice
    for(const t of opt.cosmeticTitles || []) if(addTitle(p, t)) titles.push(t);   // titles only (cosmetic) on a replay
    return { paid: false, ryo: 0, xp: 0, titles, already: true };
  }
  const b = baseReward(to), m = opt.mult > 0 ? opt.mult : 1;
  const ryo = Math.round(b.ryo * m), xp = Math.round(b.xp * m);
  ex.log.push({ k: "r" + to, at: now(), v2: 1, g: opt.grade || null, src: opt.src || "exam2" });
  ex.passed = Math.max(ex.passed | 0, to);
  if(ex.active && ex.active.to <= to) ex.active = null;
  p.ryo = (+p.ryo || 0) + ryo; emit("ryo");
  let xpDone = false; try{ const k = K(); if(k && k.Kt){ k.Kt(p, xp, "exam"); xpDone = true; } }catch(e){}
  if(!xpDone) p.xp = (+p.xp || 0) + xp;
  for(const t of [b.title, ...(opt.titles || []), ...(opt.cosmeticTitles || [])]) if(addTitle(p, t)) titles.push(t);
  emit("rankup", { rank: ranks()[to].name });
  try{ if(on()){ refreshStats(); const pt = perkText(rankPerk(to, perkTrack(p))); setTimeout(() => toast("🎖 New rank perk (" + ranks()[to].name + "): " + pt, "good"), 2500); } }catch(e){}
  return { paid: true, ryo, xp, titles };
}

/* ---------- academy save (sl2_academy_v1, owned by academy.js) ---------- */
export function acdOf(p){ try{ const c = W.__SL2academyCtx; if(c && c.acdOf) return c.acdOf(p); }catch(e){} return null; }
export function acdSave(){ try{ const c = W.__SL2academyCtx; c && c.aSave && c.aSave(); }catch(e){} }

/* ---------- one-time migration (idempotent; safe to run on every load) ---------- */
export const ACAD_KEYS = ["written", "chakra", "clone", "course", "instructor"];      // old academy stage keys
export const TRIAL_KEYS = ["classroom", "tree", "basics", "yard", "spar"];           // Headband Trials stage keys
export function migrate(p, acd){
  const out = []; if(!p) return out;
  const ex = ensureLegacy(p), v = ensureV2(p); if(!ex || !v) return out;
  acd = acd === undefined ? acdOf(p) : acd;
  const ae = acd && acd.exam;
  try{ if(globalThis.SL150mig) globalThis.SL150mig(p, ex, v, acd); }catch(_e){}
  // 1. academy diploma -> Genin (paid once, it never was)
  if(ae && ae.passed){
    if((ex.passed | 0) < 1){ const r = grant(p, 1, { src: "migrate:academy" }); out.push({ k: "academy", paid: r.paid }); }
    if(!v.rec.genin){ const sc = ae.scores || {}; const avg = overall(sc, ACAD_KEYS); v.rec.genin = { grade: avg ? gradeOf(Math.max(avg, PASS)) : "C", at: ae.graduatedAt || now(), legacy: 1, src: "academy" }; }
    v.migrated.academy = 1;
  }
  // 2. rank already held without a diploma: honorary diploma, never sent back to the academy
  if((ex.passed | 0) >= 1 && !(ae && ae.passed)){
    if(!v.rec.genin) v.rec.genin = { grade: null, at: now(), legacy: 1, honorary: 1 };
    if(acd && ae && !ae.passed){ ae.passed = true; ae.honorary = 1; ae.graduatedAt = ae.graduatedAt || now(); ae.stage = Math.max(ae.stage | 0, 5); acdSave(); out.push({ k: "honorary" }); }
    v.migrated.legacy = 1;
  }
  // 3. old academy exam half done -> its cleared stages become the Trials checkpoint
  if(ae && !ae.passed && (ae.stage | 0) > 0 && !v.cur && !v.migrated.acadStage){
    const sc = {}; for(let i = 0; i < Math.min(5, ae.stage | 0); i++) sc[TRIAL_KEYS[i]] = Math.max(PASS, (ae.scores && ae.scores[ACAD_KEYS[i]]) | 0);
    v.cur = { id: "academy", stage: Math.min(4, ae.stage | 0), scores: sc, seed: (now() & 0xffffff), startedAt: now(), drills: {}, legacyStages: ae.stage | 0 };
    v.migrated.acadStage = 1; out.push({ k: "acadStage", stage: v.cur.stage });
  }
  // 4. squad.js Chunin Exams pass -> Chunin, once the level allows it
  const ch = acd && acd.chunin;
  if(ch && ch.passed && !v.migrated.squadChunin){
    if((ex.passed | 0) >= 2){ v.migrated.squadChunin = 1; }
    else if((ex.passed | 0) >= 1 && levelRank(p.level || 1) >= 2){ const r = grant(p, 2, { src: "migrate:squadChunin" }); v.migrated.squadChunin = 1; out.push({ k: "squadChunin", paid: r.paid }); if(!v.rec.chunin) v.rec.chunin = { grade: null, at: now(), legacy: 1, src: "squad" }; }
    else v.migrated.squadChunin = 0;                    // waits for level 6
  }
  // 5. every rank already held shows as a legacy pass
  for(let to = 2; to <= (ex.passed | 0); to++){ const id = EXAM_IDS[to]; if(id && !v.rec[id]) v.rec[id] = { grade: null, at: now(), legacy: 1 }; }
  return out;
}
export const EXAM_IDS = { 1: "genin", 2: "chunin", 3: "jonin", 4: "special", 5: "anbu", 6: "kage" };

/* ---------- shared UI ---------- */
export function el(tag, attrs, ...kids){
  const e = document.createElement(tag);
  for(const [k, v] of Object.entries(attrs || {})){
    if(v == null || v === false) continue;
    if(k === "class") e.className = v; else if(k === "style" && typeof v === "object") Object.assign(e.style, v);
    else if(k.startsWith("on") && typeof v === "function") e.addEventListener(k.slice(2), v);
    else if(k === "text") e.textContent = v; else e.setAttribute(k, v === true ? "" : String(v));
  }
  for(const c of kids.flat()) if(c != null && c !== false) e.append(c.nodeType ? c : String(c));
  return e;
}
export function toast(text, kind){ try{ const k = K(); if(k && k.B){ k.B.emit("toast", { text, kind: kind || "good" }); return; } }catch(e){} try{ console.log("[exams2]", text); }catch(e){} }
export function banner(a, b, ms){ try{ const h = SL() && SL().hud; h && h.banner && h.banner(a, b, ms || 2800); }catch(e){} }
export function sfx(n){ try{ const k = K(); const v = k && k.V && k.V(); v && v[n] && v[n](); }catch(e){} }
export function save(){ try{ if(W.__SL2saveProfile && W.__SL2saveProfile()) return true; }catch(e){} try{ SL() && SL().autosave && SL().autosave(); return true; }catch(e){} return false; }
export const profile = () => { try{ return SL() && SL().profile || null; }catch(e){ return null; } };
export const inBleach = () => { try{ const s = SL(); return !!(s && s.bw && s.bw.active); }catch(e){ return false; } };

export const CSS = `
.ex2Ov{position:fixed;inset:0;z-index:9650;display:flex;align-items:center;justify-content:center;background:radial-gradient(120% 100% at 50% 35%,rgba(10,8,4,.55),rgba(4,3,2,.9));font-family:"Segoe UI",system-ui,sans-serif;color:#f4ecdc}
.ex2Ov.hud{background:transparent;pointer-events:none;align-items:flex-end}
.ex2Ov.hud .ex2Card{pointer-events:auto;margin-bottom:12vh;background:rgba(14,10,6,.9)}
.ex2Card{width:min(660px,94vw);max-height:88vh;overflow:auto;border:1px solid rgba(233,192,106,.5);border-radius:14px;background:linear-gradient(160deg,rgba(26,19,10,.97),rgba(12,9,6,.97));box-shadow:0 18px 60px rgba(0,0,0,.65),0 0 40px rgba(233,160,60,.1);padding:16px 18px 14px;clip-path:polygon(0 0,calc(100% - 16px) 0,100% 16px,100% 100%,16px 100%,0 calc(100% - 16px))}
.ex2Kick{font-size:.7rem;font-weight:900;letter-spacing:.18em;text-transform:uppercase;color:#e9c06a}
.ex2H{font-size:1.35rem;font-weight:900;margin:2px 0 8px;color:#fff;letter-spacing:.02em}
.ex2P{font-size:.93rem;line-height:1.6;color:#e6dcc8;margin:6px 0}
.ex2P.mut{color:#a99c84;font-size:.82rem}
.ex2Row{display:flex;gap:10px;justify-content:flex-end;margin-top:14px;flex-wrap:wrap}
.ex2Btn{all:unset;cursor:pointer;font-size:.78rem;font-weight:800;letter-spacing:.06em;text-transform:uppercase;padding:10px 16px;border-radius:9px;border:1px solid #e9c06a;color:#1a1206;background:#e9c06a;touch-action:manipulation}
.ex2Btn:hover{filter:brightness(1.1)}.ex2Btn.ghost{background:transparent;color:#e9c06a;border-color:rgba(233,192,106,.45)}
.ex2Btn.big{padding:16px 22px;font-size:.9rem}.ex2Btn[disabled]{opacity:.4;pointer-events:none}
.ex2Grade{display:inline-flex;align-items:center;justify-content:center;width:1.9em;height:1.9em;border-radius:8px;font-weight:900;font-size:1rem;color:#1a1206;background:#e9c06a}
.ex2Grade.S{background:linear-gradient(135deg,#fff2a8,#ffb820);box-shadow:0 0 14px rgba(255,200,60,.7)}.ex2Grade.A{background:#8fe38f}.ex2Grade.B{background:#8fc8ff}.ex2Grade.C{background:#d8c8a8}.ex2Grade.F{background:#ff7a7a}
.ex2Grade.huge{width:2.4em;height:2.4em;font-size:3rem;border-radius:16px}
.ex2Tbl{display:grid;grid-template-columns:1fr auto;gap:6px 12px;margin:10px 0;padding:10px;border:1px solid rgba(233,192,106,.25);border-radius:10px;background:rgba(10,7,4,.6);align-items:center}
.ex2Tbl>div{font-size:.78rem;letter-spacing:.06em;color:#cbb994}.ex2Tbl b{color:#fff;text-align:right}
.ex2Opts{display:flex;flex-direction:column;gap:8px;margin-top:8px}
.ex2Opt{all:unset;cursor:pointer;padding:11px 14px;border-radius:10px;border:1px solid rgba(233,192,106,.35);background:rgba(30,22,12,.8);color:#f0e6d0;font-size:.93rem;touch-action:manipulation}
.ex2Opt:hover{border-color:#e9c06a}.ex2Opt.good{border-color:#3ad17a;background:rgba(20,80,50,.7)}.ex2Opt.bad{border-color:#e05555;background:rgba(90,20,20,.6)}
.ex2Bars .bar{position:fixed;left:0;right:0;height:11vh;background:#000;z-index:9640;pointer-events:none;transition:transform .5s ease}
.ex2Bars .bar.t{top:0;transform:translateY(-100%)}.ex2Bars .bar.b{bottom:0;transform:translateY(100%)}.ex2Bars.on .bar{transform:none}
.ex2Name{position:fixed;left:6vw;top:16vh;z-index:9645;pointer-events:none;opacity:0;transform:translateX(-30px);transition:all .6s ease}
.ex2Name.on{opacity:1;transform:none}.ex2Name small{display:block;font-size:.72rem;letter-spacing:.3em;color:#e9c06a;font-weight:900}
.ex2Name b{display:block;font-size:clamp(22px,4vw,40px);font-weight:900;color:#fff;text-shadow:0 2px 12px rgba(0,0,0,.8)}
.ex2Name i{display:block;font-size:.85rem;color:#e6dcc8;font-style:normal;opacity:.85}
.ex2Say{position:fixed;left:50%;bottom:13vh;transform:translateX(-50%);z-index:9646;width:min(700px,92vw);border:1px solid rgba(233,192,106,.5);border-radius:12px;background:rgba(14,10,6,.92);padding:12px 16px;font-family:"Segoe UI",system-ui,sans-serif;color:#f4ecdc}
.ex2Say .who{font-size:.72rem;font-weight:900;letter-spacing:.14em;text-transform:uppercase;color:#e9c06a;margin-bottom:4px}
.ex2Say .txt{font-size:.98rem;line-height:1.55;min-height:3em}.ex2Say .row{display:flex;gap:8px;justify-content:flex-end;margin-top:8px}
.ex2Hud{position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:9630;display:flex;gap:10px;align-items:center;padding:8px 14px;border-radius:999px;border:1px solid rgba(233,192,106,.55);background:rgba(14,10,6,.88);font:700 .86rem "Segoe UI",system-ui,sans-serif;color:#f4ecdc;pointer-events:none;max-width:94vw;white-space:nowrap;overflow:hidden}
.ex2Hud .k{color:#e9c06a;letter-spacing:.12em;font-size:.7rem;text-transform:uppercase}
.ex2Meter{position:fixed;right:5vw;top:22vh;width:46px;height:52vh;z-index:9631;border-radius:12px;border:1px solid rgba(233,192,106,.5);background:linear-gradient(0deg,rgba(20,14,6,.9),rgba(40,30,14,.9));overflow:hidden;pointer-events:none}
.ex2Meter .band{position:absolute;left:0;right:0;background:rgba(80,200,255,.3);border-top:2px solid #50c8ff;border-bottom:2px solid #50c8ff}
.ex2Meter .ndl{position:absolute;left:-2px;right:-2px;height:7px;background:#ffd23a;box-shadow:0 0 12px rgba(255,210,58,.9)}
.ex2Touch{position:fixed;z-index:9632;bottom:6vh;right:5vw;width:110px;height:110px;border-radius:50%;border:2px solid #e9c06a;background:rgba(40,28,10,.75);color:#ffe7b0;font:900 .9rem "Segoe UI",system-ui,sans-serif;display:flex;align-items:center;justify-content:center;text-align:center;touch-action:none;user-select:none;-webkit-user-select:none}
.ex2Touch.on{background:#e9c06a;color:#1a1206}
.ex2Pick{position:fixed;left:50%;bottom:7vh;transform:translateX(-50%);z-index:9632;display:flex;gap:10px}
.ex2Pick .ex2Btn{min-width:56px;text-align:center;font-size:1.1rem}
.ex2Paper{width:120px;height:150px;margin:10px auto;border-radius:6px;background:#f3ead2;box-shadow:0 6px 20px rgba(0,0,0,.5);position:relative;overflow:hidden;transition:all 1.4s ease}
.ex2Paper.fire{background:#2a1508;box-shadow:0 0 30px #ff6a2a}.ex2Paper.water{background:#b9d8ff;transform:scale(.95)}.ex2Paper.wind{clip-path:polygon(0 0,48% 0,50% 100%,0 100%,0 0,52% 0,100% 0,100% 100%,54% 100%)}
.ex2Paper.earth{transform:scale(.7) rotate(8deg);border-radius:30% 40% 20% 35%;background:#b89c6a}.ex2Paper.lightning{background:#fffbe0;transform:scale(.85,1.05);box-shadow:0 0 30px #fff27a}
.ex2Flash{position:fixed;inset:0;z-index:9660;background:#fff;pointer-events:none;opacity:0;transition:opacity .5s}
.ex2Flash.on{opacity:1;transition:none}
.ex2Riv{display:flex;gap:10px;align-items:center;padding:8px 10px;border:1px solid rgba(233,192,106,.22);border-radius:10px;margin:6px 0;background:rgba(20,14,8,.5)}
.ex2Riv .rn{font-weight:800;color:#fff}.ex2Riv .rs{font-size:.78rem;color:#cbb994}.ex2Riv .rr{margin-left:auto;font-weight:900;color:#e9c06a}
@media (max-width:640px){.ex2Card{padding:12px}.ex2H{font-size:1.1rem}.ex2Meter{right:3vw;width:38px}}
`;
export function css(){ if(typeof document === "undefined") return; if(document.getElementById("ex2Css")) return; const s = document.createElement("style"); s.id = "ex2Css"; s.textContent = CSS; (document.head || document.body).append(s); }
export function overlay(cls){ css(); const o = el("div", { class: "ex2Ov" + (cls ? " " + cls : ""), id: "ex2Ov", role: "dialog" }); const c = el("div", { class: "ex2Card" }); o.append(c); document.body.append(o); return { o, c, close(){ o.remove(); } }; }
export function closeOverlays(){ try{ document.querySelectorAll("#ex2Ov").forEach(n => n.remove()); }catch(e){} }
export function gradeChip(g, huge){ return el("span", { class: "ex2Grade " + (g || "C") + (huge ? " huge" : "") }, g || "-"); }
/* card with a title, a body and buttons. buttons: [{label, ghost, fn, close:true}] */
export function card(kick, title, body, buttons, cls){
  closeOverlays();
  const { o, c } = overlay(cls);
  c.append(el("div", { class: "ex2Kick" }, kick || ""), el("div", { class: "ex2H" }, title || ""));
  for(const b of [].concat(body || [])) c.append(typeof b === "string" ? el("p", { class: "ex2P" }, b) : b);
  const row = el("div", { class: "ex2Row" });
  for(const b of buttons || []) row.append(el("button", { class: "ex2Btn" + (b.ghost ? " ghost" : ""), "data-ex2": b.id || null, onclick: () => { sfx("ui"); if(b.close !== false) o.remove(); try{ b.fn && b.fn(); }catch(e){ console.warn("[exams2]", e); } } }, b.label));
  c.append(row);
  return o;
}

/* ---------- exam catalogue (the Trials and the Chunin Selection are new; Jonin and up still run the classic exams) ---------- */
export const TRIALS = {
  id: "academy", to: 1, name: "The Headband Trials", proctors: ["Instructor Hayate", "Assistant Mirei"],
  stages: [
    { key: "classroom", name: "Classroom Test", icon: "📝" }, { key: "tree", name: "Chakra Focus: Tree Walk", icon: "🌳" },
    { key: "basics", name: "The Three Basics", icon: "🌀" }, { key: "yard", name: "Academy Yard Run", icon: "🏃" },
    { key: "spar", name: "Graduation Spar", icon: "🥋" }
  ]
};
/* Phase 2: the Chunin Selection (ex_chunin.js) */
export const CHUNIN = {
  id: "chunin", to: 2, name: "The Chunin Selection", proctors: ["Kanna of the Ash Veil", "Daigo \"Thornwood\" Hara", "Arbiter Seiren"],
  stages: [
    { key: "hall", name: "The Silent Hall", icon: "📝" }, { key: "forest", name: "Thornwood Survival", icon: "🌲" },
    { key: "prelim", name: "Tower Preliminaries", icon: "🗼" }, { key: "training", name: "One Month of Training", icon: "🏋", optional: 1 },
    { key: "finals", name: "The Finals Stadium", icon: "🏟" }
  ]
};
export const CH_KEYS = ["hall", "forest", "prelim", "finals"];
export const LEGACY_NAMES = { 2: "Chunin Exam", 3: "Jonin Exam", 4: "Special Jonin Trial", 5: "ANBU Selection", 6: "Kage Trial" };
export const NEXT_NAMES = { 2: "The Chunin Selection", 3: "The Field Evaluation", 4: "The Specialist Trials", 5: "The Masked Selection", 6: "The Ascension Rite" };

/* ---------- state + module loading ---------- */
export const ST = { busy: false, mod: null, arena: null, booted: false, summonedAt: 0, laterUntil: 0, lastPlayer: null };
const modUrl = n => { try{ return new URL(n + new URL(import.meta.url).search, import.meta.url).href; }catch(e){ return "./" + n; } };
let _ac = null, _ar = null, _ch = null;
export function loadArena(){ return _ar || (_ar = import(modUrl("exams2_arena.js")).then(m => { ST.arMod = m; return m; }).catch(e => { _ar = null; throw e; })); }
export function loadChunin(){ return _ch || (_ch = import(modUrl("ex_chunin.js")).catch(e => { _ch = null; throw e; })); }
export function loadAcademy(){ return _ac || (_ac = import(modUrl("ex_academy.js")).catch(e => { _ac = null; throw e; })); }

/* ---------- entry points ---------- */
export function canRunHere(){
  const s = SL(); if(!s || !s.playing || !s.game || !s.game.player) return "Start the game first.";
  if(inBleach()) return "The shinobi exams are held in the shinobi world.";
  if(s.game.player.dead) return "Get back on your feet first.";
  return null;
}
export function trialsState(p){
  const ex = ensureLegacy(p), v = ensureV2(p), a = acdOf(p);
  const passed = (ex && (ex.passed | 0) >= 1) || !!(a && a.exam && a.exam.passed);
  const rec = v && v.rec.genin;
  return { passed, rec, cur: v && v.cur && v.cur.id === "academy" ? v.cur : null, cd: cdLeft(p, "academy"), legacyActive: !!(ex && ex.active && ex.active.to === 1) };
}
/* Hayate's dialog, the Academy panel, the old startExam() and the Exams tab all land here */
export function startAcademy(stageIdx, opts){
  opts = opts || {};
  if(!on()) return false;
  try{ if(globalThis.SL150block && globalThis.SL150block("startAcademy")) return true; }catch(_e){}
  const why = canRunHere(); if(why){ toast("🎓 " + why, "warn"); return true; }
  const p = profile(); if(!p) return true;
  if(ST.busy){ toast("🎓 You're already in the middle of the Trials.", "warn"); return true; }
  migrate(p); const t = trialsState(p);
  if(t.legacyActive && !opts.force){
    card("Exams", "Your old Genin Exam is still open", ["You started the old Genin Exam before the Academy was rebuilt. You can finish it the old way, or switch to the new Headband Trials. Switching costs nothing."],
      [{ label: "Switch to the Headband Trials", fn: () => { const ex = ensureLegacy(p); ex.active = null; try{ SL().game.exams && SL().game.exams.despawn && SL().game.exams.despawn(); }catch(e){} save(); startAcademy(stageIdx, { force: 1 }); } },
       { label: "Finish the old exam", ghost: 1, fn: () => { const v = ensureV2(p); v.legacyView = 1; try{ SL().openMenu("exams"); }catch(e){} } }]);
    return true;
  }
  if(t.passed && !opts.replay){ showRecord(p); return true; }
  if(t.cd > 0 && !opts.replay){ card("The Headband Trials", "Come back in " + fmtCd(t.cd), ["Hayate: \"You're out for this sitting. Rest, train, and come back when the bell rings again.\"", el("p", { class: "ex2P mut" }, "Stages you already cleared are kept.")], [{ label: "Okay" }]); return true; }
  ST.busy = true;
  Promise.all([loadArena(), loadAcademy()]).then(([ar, ac]) => { ST.mod = ac; ac.run(api, ar, { replay: !!opts.replay || t.passed, stage: stageIdx }); })
    .catch(e => { ST.busy = false; console.warn("[exams2] load", e); toast("🎓 The academy doors are stuck. Reload the page and try again.", "warn"); });
  return true;
}
export function showRecord(p){
  try{ if(globalThis.SL150block && globalThis.SL150block("showRecord")) return; }catch(_e){}
  const v = ensureV2(p), rec = v.rec.genin || {}, a = acdOf(p);
  const rows = el("div", { class: "ex2Tbl" });
  if(rec.stages) for(const s of TRIALS.stages){ rows.append(el("div", {}, s.icon + " " + s.name), el("b", {}, gradeChip(rec.stages[s.key] && rec.stages[s.key].g))); }
  rows.append(el("div", {}, "Overall"), el("b", {}, rec.grade ? gradeChip(rec.grade) : (rec.honorary ? "Honorary" : "Legacy pass")));
  const nat = a && a.natures && a.natures.primary ? a.natures.primary + (a.natures.secondary ? " + " + a.natures.secondary : "") : null;
  if(nat) rows.append(el("div", {}, "Chakra nature"), el("b", {}, nat));
  card("Academy diploma", rec.honorary ? "Honorary graduate" : "Graduated", [rows, el("p", { class: "ex2P mut" }, "Replays never change your rank or pay rewards again. An S on a replay still unlocks the \"Top of the Class\" title.")],
    [{ label: "Replay the Trials", fn: () => startAcademy(null, { replay: 1 }) }, { label: "Close", ghost: 1 }]);
}
export function chuninState(p){
  const ex = ensureLegacy(p), v = ensureV2(p), lv = p.level || 1;
  const passed = (ex.passed | 0) >= 2, rec = v && v.rec.chunin;
  return { passed, rec, genin: (ex.passed | 0) >= 1, level: lv >= ranks()[2].minLevel, cur: v && v.cur && v.cur.id === "chunin" ? v.cur : null, cd: cdLeft(p, "chunin"), legacyActive: !!(ex.active && ex.active.to === 2) };
}
/* the Exams tab, the old game.js Chunin start, squad.js Chunin Exams and the summons all land here */
export function startChunin(opts){
  opts = opts || {};
  if(!on()) return false;
  const why = canRunHere(); if(why){ toast("🏆 " + why, "warn"); return true; }
  const p = profile(); if(!p) return true;
  if(ST.busy){ toast("🏆 You're already in the middle of an exam.", "warn"); return true; }
  migrate(p); const t = chuninState(p);
  if(!t.genin){ card("The Chunin Selection", "Genin first", ["Only Genin can enter the Chunin Selection. Pass the Headband Trials at your academy first."], [{ label: "Okay" }]); return true; }
  if(t.legacyActive && !opts.force){
    card("Exams", "Your old Chunin Exam is still open", ["You started the old Chunin Exam before the Selection opened. Finish it the old way, or switch to the new Chunin Selection. Switching costs nothing."],
      [{ label: "Switch to the Chunin Selection", id: "chSwitch", fn: () => { const ex = ensureLegacy(p); ex.active = null; try{ SL().game.exams && SL().game.exams.despawn && SL().game.exams.despawn(); }catch(e){} save(); startChunin({ force: 1 }); } },
       { label: "Finish the old exam", ghost: 1, fn: () => { const v = ensureV2(p); v.legacyView = 1; try{ SL().openMenu("exams"); }catch(e){} } }]);
    return true;
  }
  if(t.passed && !opts.replay){ showChuninRecord(p); return true; }
  if(!t.level && !t.passed){ card("The Chunin Selection", "Reach level " + ranks()[2].minLevel + " first", ["Arbiter Seiren only admits Genin of level " + ranks()[2].minLevel + " or higher. Train, take missions, and come back."], [{ label: "Okay" }]); return true; }
  if(t.cd > 0 && !opts.replay){ card("The Chunin Selection", "Come back in " + fmtCd(t.cd), ["Seiren: \"That's the end of this sitting for you. Come back stronger.\"", el("p", { class: "ex2P mut" }, "Stages you already cleared are kept.")], [{ label: "Okay" }]); return true; }
  ST.busy = true;
  Promise.all([loadArena(), loadChunin()]).then(([ar, ch]) => { ST.mod = ch; ch.run(api, ar, { replay: !!opts.replay || t.passed }); })
    .catch(e => { ST.busy = false; console.warn("[exams2] load", e); toast("🏆 The exam grounds are closed right now. Reload the page and try again.", "warn"); });
  return true;
}
export function showChuninRecord(p){
  const v = ensureV2(p), rec = v.rec.chunin || {};
  const rows = el("div", { class: "ex2Tbl" });
  if(rec.stages) for(const s of CHUNIN.stages){ if(s.optional) continue; rows.append(el("div", {}, s.icon + " " + s.name), el("b", {}, gradeChip(rec.stages[s.key] && rec.stages[s.key].g))); }
  rows.append(el("div", {}, "Overall"), el("b", {}, rec.grade ? gradeChip(rec.grade) : "Legacy pass"));
  if(rec.champion) rows.append(el("div", {}, "🏆 Bracket"), el("b", {}, "Champion"));
  card("Chunin record", rec.grade ? "Promoted to Chunin" : "Chunin (legacy)", [rows, el("p", { class: "ex2P mut" }, "Replays never change your rank or pay rewards again. Winning the bracket on a replay still unlocks the \"Selection Champion\" title.")],
    [{ label: "Replay the Selection", id: "chReplay", fn: () => startChunin({ replay: 1 }) }, { label: "Close", ghost: 1 }]);
}
export function squadChunin(){ toast("🏆 The Chunin Selection runs from Menu → Exams. Your squad enters with you.", "good"); try{ SL().openMenu("exams"); }catch(e){} return true; }
/* level-up toast (game.js "examready"): null = old text, "" = say nothing */
export function readyText(name){
  if(!on()) return null; const p = profile(); if(!p) return null; const ex = ensureLegacy(p);
  if(ex.active) return null;
  if((ex.passed | 0) < 1){ const t = trialsState(p); return t.passed ? "" : "🎓 Ready for your headband? The Headband Trials are open: talk to Instructor Hayate."; }
  if((ex.passed | 0) === 1) return (p.level || 1) >= ranks()[2].minLevel ? "🏆 You're ready for the Chunin Selection! Menu → Exams" : "";
  { const to = (ex.passed | 0) + 1, E = RANK_EXAMS[to]; if(E){ if((p.level || 1) < ranks()[to].minLevel) return ""; return to === 5 ? "🌙 You're ready for the Masked Selection. It only happens after dark: Menu → Exams" : to === 6 ? "👑 You're ready for the Ascension Rite if the Council votes for you: Menu → Exams" : E.icon + " You're ready for " + E.name + "! Menu → Exams"; } }
  return null;
}
/* old game.js startExam(): the Genin exam is the Academy now */
export function blockLegacyStart(p){
  if(!on() || !p) return null; const ex = ensureLegacy(p);
  if((ex.passed | 0) < 1 && !ex.active) return "The Genin exam is the Academy's Headband Trials now. Talk to Instructor Hayate.";
  if((ex.passed | 0) === 1 && !ex.active)return "The Chunin exam is the Chunin Selection now: open Menu → Exams.";
  { const to = (ex.passed | 0) + 1; if(RANK_EXAMS[to] && !ex.active) return "The " + LEGACY_NAMES[to] + " is " + RANK_EXAMS[to].name + " now: open Menu → Exams."; }
  return null;
}
/* HUD objective line (game.js gx). null = let the old line show */
export function hudLine(p){
  if(!on() || !p) return null;
  const ex = ensureLegacy(p);
  if(ex.active) return null;
  if(ST.busy) return "";
  if((ex.passed | 0) < 1){ const v = ensureV2(p); const c = v.cur && v.cur.id === "academy" ? v.cur : null; const cd = cdLeft(p, "academy");
    return cd > 0 ? "🎓 Headband Trials: retake in " + fmtCd(cd) : c ? "🎓 Headband Trials: stage " + (c.stage + 1) + "/5 (" + TRIALS.stages[c.stage].name + "). Talk to Instructor Hayate" : "🎓 The Headband Trials are open: talk to Instructor Hayate"; }
  if((ex.passed | 0) === 1){ const v = ensureV2(p); const c = v.cur && v.cur.id === "chunin" ? v.cur : null; const cd = cdLeft(p, "chunin");
    if(cd > 0) return "🏆 Chunin Selection: retake in " + fmtCd(cd);
    if(c) return "🏆 Chunin Selection: " + CHUNIN.stages[Math.min(4, c.stage)].name + " next (Menu → Exams)";
    if((p.level || 1) >= ranks()[2].minLevel) return "🏆 The Chunin Selection is open (Menu → Exams)";
    return null; }
  { const to = (ex.passed | 0) + 1, E = RANK_EXAMS[to]; if(E){ const v = ensureV2(p); const c = v.cur && v.cur.id === E.id ? v.cur : null; const cd = cdLeft(p, E.id);
    if(cd > 0) return E.icon + " " + E.name + ": retake in " + fmtCd(cd);
    if(c) return E.icon + " " + E.name + ": stage " + Math.min(E.stages.length, c.stage + 1) + "/" + E.stages.length + " next (Menu → Exams)";
    if((p.level || 1) >= ranks()[to].minLevel) return to === 5 ? (isNight() ? "🎭 The Masked Selection: a figure waits in the dark (Menu → Exams)" : "") : E.icon + " " + E.name + " is open (Menu → Exams)";
    return null; } }
  return null;
}

/* ---------- Phase 3 (up44): Jonin, Special Jonin, ANBU, Kage ---------- */
export const RANK_EXAMS = {
  3: { id: "jonin", to: 3, name: "The Field Evaluation", file: "ex_jonin.js", icon: "🎯", proctor: "Commander Rokuro", proctors: "Commander Rokuro & Strategist Yae",
    blurb: "Command a caravan escort, infiltrate a hill fort unseen, the Crisis Board, then a tag-team fight against both evaluators.",
    reward: "Jonin flak jacket · S: \"Field Commander\"",
    stages: [{ key: "command", name: "Command: The Caravan", icon: "🛒" }, { key: "infil", name: "Infiltration: The Hill Fort", icon: "🏯" }, { key: "board", name: "The Crisis Board", icon: "♟" }, { key: "tag", name: "Tag-Team Evaluation", icon: "⚔" }] },
  4: { id: "special", to: 4, name: "The Specialist Trials", file: "ex_spec.js", icon: "🔏", proctor: "Master Ibuki", proctors: "Master Ibuki & the Track Masters",
    blurb: "Pick a track (Sealing, Sensor, Weapons, Medical or Intel) and pass its three trials. Earn more credentials later.",
    reward: "Specialist sash · your track's title",
    stages: [{ key: "s1", name: "First Trial", icon: "①" }, { key: "s2", name: "Second Trial", icon: "②" }, { key: "s3", name: "Final Trial", icon: "③" }] },
  5: { id: "anbu", to: 5, name: "The Masked Selection", file: "ex_anbu.js", icon: "🎭", proctor: "Captain Hollow", proctors: "Captain Hollow",
    blurb: "Night only. A masked figure finds you: shadow a traitor, a silent night raid, a loyalty test, a duel among the lanterns.",
    reward: "ANBU armor & mask · a codename",
    stages: [{ key: "pursuit", name: "Shadow Pursuit", icon: "🌒" }, { key: "raid", name: "Night Raid", icon: "🗡" }, { key: "loyalty", name: "The Loyalty Test", icon: "⚖" }, { key: "duel", name: "The Lantern Duel", icon: "🏮" }] },
  6: { id: "kage", to: 6, name: "The Ascension Rite", file: "ex_kage.js", icon: "👑", proctor: "Elder Mori", proctors: "The Council of Elders",
    blurb: "Win the Council's vote, hold the walls, keep the Five-Kage Summit alive, face the Founder's Shade, then the inauguration.",
    reward: "Kage robe · your Kage title",
    stages: [{ key: "walls", name: "Hold the Walls", icon: "🏯" }, { key: "summit", name: "The Summit", icon: "🤝" }, { key: "shade", name: "The Founder's Shade", icon: "👻" }] }
};
export const SPEC_TRACKS = {
  sealing: { name: "Sealing", icon: "🔏", title: "Seal Master", master: "Master Ibuki", blurb: "Seal sequences, sealing a raging summon, holding a shrine seal." },
  weapons: { name: "Weapons", icon: "🗡", title: "Weapons Master", master: "Master Kazane", blurb: "A moving target gauntlet, a weapons-only arena, a parry duel with a blade master." },
  sensor: { name: "Sensor", icon: "📡", title: "Sensor Specialist", master: "Master Shion", blurb: "Find chakra in the fog, spot the target in a crowd, sense an ambush." },
  medical: { name: "Medical", icon: "🩺", title: "Field Medic", master: "Master Tsuru", blurb: "Battlefield triage, keep a wounded ally alive, brew the right antidote." },
  intel: { name: "Intel", icon: "🕵", title: "Interrogator", master: "Master Noh", blurb: "Catch the liar, break a cipher, survive a meeting as a double agent." }
};
COOLDOWN_MS.special = 30 * 60e3; COOLDOWN_MS.anbu = 30 * 60e3; COOLDOWN_MS.kage = 45 * 60e3;
export const COS = {
  genin_headband: { name: "Genin headband" }, chunin_vest: { name: "Chunin vest" },
  jonin_flak: { name: "Jonin flak jacket", icon: "🦺", set: { armor: "flak", headband: "arm" }, d: "Handed over by Commander Rokuro after the Field Evaluation." },
  special_sash: { name: "Specialist sash", icon: "🎗", set: { acc: "scarf" }, d: "Tied by your track master." },
  anbu_gear: { name: "ANBU armor & mask", icon: "🎭", set: { armor: "anbu", mask: "anbu" }, d: "Given in the dark by Captain Hollow." },
  kage_robe: { name: "Kage robe", icon: "👑", set: { cloak: "kage" }, d: "Laid on your shoulders at the inauguration." }
};
export function setCos(p, id, wear){
  const v = ensureV2(p), c = COS[id]; if(!v || !p || !c || !c.set) return false;
  p.appearance = p.appearance && typeof p.appearance === "object" ? p.appearance : {};
  const prev = v.wear["prev_" + id] = v.wear["prev_" + id] || {};
  const set = Object.assign({}, c.set); if(id === "anbu_gear" && v.anbuMask) set.mask = v.anbuMask;
  for(const slot of Object.keys(set)){ const val = set[slot], cur = p.appearance[slot];
    if(wear){ if(cur !== val){ prev[slot] = cur === undefined ? "none" : cur; p.appearance[slot] = val; } }
    else if(prev[slot] !== undefined && p.appearance[slot] === val){ if(prev[slot] === "none" && slot !== "cloak" && slot !== "mask" && slot !== "headband") delete p.appearance[slot]; else p.appearance[slot] = prev[slot]; } }
  if(!wear) delete v.wear["prev_" + id];
  v.wear[id] = wear ? 1 : 0; respawnModel(); save(); return true;
}
export const isNight = () => { try{ const s = SL(); if(s && s.admin && s.admin.unlocked && W.__slExamsForceNight) return true; return +(s && s.game && s.game.night) > .5; }catch(e){ return false; } };
/* the Council of seven: four "yes" votes open the Ascension Rite */
export function councilVotes(p){
  const st = (p && p.stats) || {}, v = ensureV2(p), recs = Object.values((v && v.rec) || {}).filter(r => r && (r.grade || r.legacy));
  const gs = recs.map(r => r.grade ? "SABCF".indexOf(r.grade) : 2), avg = gs.length ? gs.reduce((a, b) => a + b, 0) / gs.length : 3;
  const n = x => +x || 0;
  const votes = [
    { name: "Elder Mori", want: "an exam record of B or better", yes: avg <= 2.01 },
    { name: "Elder Hanae", want: "15 missions done", yes: Math.max(n(st.missionsDone), (p.missions && Array.isArray(p.missions.done) ? p.missions.done.length : 0)) >= 15 },
    { name: "Elder Tetsu", want: "2 bosses defeated", yes: n(p.bossKills || st.bossKills) >= 2 },
    { name: "Elder Saya", want: "200 enemies defeated", yes: n(p.kills || st.kills) >= 200 },
    { name: "Elder Gin", want: "level 28", yes: n(p.level) >= 28 },
    { name: "Elder Kuro", want: "5 hours on the road", yes: n(p.playSeconds || st.playSeconds) >= 5 * 3600 },
    { name: "Elder Asuka", want: "4 titles earned", yes: (Array.isArray(p.titlesOwned) ? p.titlesOwned.length : 0) >= 4 }
  ];
  return { votes, yes: votes.filter(x => x.yes).length, need: 4 };
}
export function rankState(p, to){
  const ex = ensureLegacy(p), v = ensureV2(p), E = RANK_EXAMS[to], lv = p.level || 1;
  return { passed: (ex.passed | 0) >= to, prev: (ex.passed | 0) >= to - 1, level: lv >= ranks()[to].minLevel, rec: v.rec[E.id], cur: v.cur && v.cur.id === E.id ? v.cur : null,
    cd: cdLeft(p, E.id), legacyActive: !!(ex.active && ex.active.to === to), otherCur: v.cur && v.cur.id !== E.id ? v.cur.id : null };
}
const _rk = {};
export function loadRank(file){ return _rk[file] || (_rk[file] = import(modUrl(file)).catch(e => { delete _rk[file]; throw e; })); }
export function startRank(to, opts){
  opts = opts || {}; to = +to; const E = RANK_EXAMS[to]; if(!E || !on()) return false;
  const why = canRunHere(); if(why){ toast(E.icon + " " + why, "warn"); return true; }
  const p = profile(); if(!p) return true;
  if(ST.busy){ toast(E.icon + " You're already in the middle of an exam.", "warn"); return true; }
  migrate(p); const t = rankState(p, to), R = ranks();
  if(!t.prev && !t.passed){ card(E.name, R[to - 1].name + " first", ["Only a " + R[to - 1].name + " can sit " + E.name + "."], [{ label: "Okay" }]); return true; }
  if(t.legacyActive && !opts.force){
    card("Exams", "Your old " + LEGACY_NAMES[to] + " is still open", ["You started the classic exam before " + E.name + " opened. Finish it the old way, or switch. Switching costs nothing."],
      [{ label: "Switch to " + E.name, id: "rkSwitch", fn: () => { const ex = ensureLegacy(p); ex.active = null; try{ SL().game.exams && SL().game.exams.despawn && SL().game.exams.despawn(); }catch(e){} save(); startRank(to, Object.assign({}, opts, { force: 1 })); } },
       { label: "Finish the old exam", ghost: 1, fn: () => { const v = ensureV2(p); v.legacyView = 1; try{ SL().openMenu("exams"); }catch(e){} } }]);
    return true;
  }
  if(t.passed && !opts.replay){ showRankRecord(p, to); return true; }
  if(!t.level && !t.passed){ card(E.name, "Reach level " + R[to].minLevel + " first", [E.proctor + " only sees candidates of level " + R[to].minLevel + " or higher."], [{ label: "Okay" }]); return true; }
  if(t.cd > 0 && !opts.replay){ card(E.name, "Come back in " + fmtCd(t.cd), [E.proctor + ": \"Not this sitting. Come back stronger.\"", el("p", { class: "ex2P mut" }, "Stages you already cleared are kept.")], [{ label: "Okay" }]); return true; }
  if(to === 5 && !isNight()){ card(E.name, "Only after dark", ["The masked figure never shows in daylight. Come back when the moon is up (🌙 on your HUD).", el("p", { class: "ex2P mut" }, t.cur ? "Your progress is kept." : "")], [{ label: "Okay" }]); return true; }
  if(to === 6 && !t.passed && !t.cur){ const cv = councilVotes(p);
    if(cv.yes < cv.need){ const box = el("div", { class: "ex2kVote" }); for(const x of cv.votes) box.append(el("span", { class: x.yes ? "y" : "n", title: x.want }, (x.yes ? "✔ " : "✖ ") + x.name.replace("Elder ", "")));
      card(E.name, "The Council votes: " + cv.yes + " of 7", [box, "You need " + cv.need + " votes. Still against you:", el("p", { class: "ex2P mut" }, cv.votes.filter(x => !x.yes).map(x => x.name + " wants " + x.want).join(" · "))], [{ label: "Okay" }]); return true; } }
  if(t.otherCur && !opts.replay && t.otherCur !== "academy" && t.otherCur !== "chunin"){ const v = ensureV2(p); v.cur = null; }
  ST.busy = true;
  Promise.all([loadArena(), loadRank(E.file)]).then(([ar, m]) => { ST.mod = m; m.run(api, ar, { replay: !!opts.replay || t.passed, track: opts.track || null }); })
    .catch(e => { ST.busy = false; console.warn("[exams2] load", e); toast(E.icon + " The exam grounds are closed right now. Reload the page and try again.", "warn"); });
  return true;
}
export function showRankRecord(p, to){
  const E = RANK_EXAMS[to], v = ensureV2(p), rec = v.rec[E.id] || {};
  const rows = el("div", { class: "ex2Tbl" });
  const st = to === 4 && rec.track && W.__SL2ex2spec ? W.__SL2ex2spec(rec.track) : E.stages;
  if(rec.stages) for(const s of st){ const r = rec.stages[s.key]; if(r) rows.append(el("div", {}, s.icon + " " + s.name), el("b", {}, gradeChip(r.g))); }
  rows.append(el("div", {}, "Overall"), el("b", {}, rec.grade ? gradeChip(rec.grade) : "Legacy pass"));
  if(to === 4){ const cr = Array.isArray(v.creds) ? v.creds : []; if(cr.length) rows.append(el("div", {}, "Credentials"), el("b", {}, cr.map(c => SPEC_TRACKS[c] ? SPEC_TRACKS[c].icon + " " + SPEC_TRACKS[c].name : c).join(", "))); }
  if(to === 5 && v.codename) rows.append(el("div", {}, "Codename"), el("b", {}, v.codename));
  if(to === 6 && v.kageTitle) rows.append(el("div", {}, "Title"), el("b", {}, v.kageTitle));
  const btns = [{ label: "Replay", id: "rkReplay", fn: () => startRank(to, { replay: 1 }) }];
  if(to === 4){ const cr = Array.isArray(v.creds) ? v.creds : []; const left = Object.keys(SPEC_TRACKS).filter(k => !cr.includes(k)); if(left.length) btns.unshift({ label: "Earn another credential", id: "rkCred", fn: () => startRank(4, { replay: 1, track: "pick" }) }); }
  btns.push({ label: "Close", ghost: 1 });
  card(E.name + " record", rec.grade ? "Promoted to " + ranks()[to].name : ranks()[to].name + " (legacy)", [rows, el("p", { class: "ex2P mut" }, "Replays never change your rank or pay rewards again.")], btns);
}
export function rankDue(p, t){
  if(!on() || !p || ST.busy || inBleach()) return 0;
  t = t || now(); const ex = ensureLegacy(p), to = (ex.passed | 0) + 1; if(to < 3 || to > 6 || ex.active) return 0;
  const E = RANK_EXAMS[to]; if((p.level || 1) < ranks()[to].minLevel) return 0;
  if(cdLeft(p, E.id, t) > 0 || t < ST.laterUntil) return 0;
  const v = ensureV2(p); if(v.cur && v.cur.id === E.id) return 0;
  if(v.migrated && v.migrated[E.id + "Summoned"]) return 0;
  if(to === 5 && !isNight()) return 0;
  if(to === 6 && councilVotes(p).yes < 4) return 0;
  return to;
}
const SUMMONS = {
  jonin: { toast: "🔔 A messenger hawk circles overhead with the Commander's seal…", kick: "📜 Summons · The Field Evaluation", title: "The Field Evaluation", text: "Report for evaluation. You will lead, you will sneak, you will decide and you will fight. Bring your judgement.", by: "Commander Rokuro" },
  special: { toast: "🔔 A hawk brings a scroll tied with five coloured cords…", kick: "📜 Summons · The Specialist Trials", title: "The Specialist Trials", text: "A Jonin who does everything is a Jonin who masters nothing. Choose your craft and prove it.", by: "Master Ibuki" },
  anbu: { toast: "🌙 A figure in a white mask drops from a rooftop beside you…", kick: "🎭 After dark", title: "The Masked Selection", text: "You were watched. You were chosen. Follow me, now, or never.", by: "Captain Hollow" },
  kage: { toast: "🔔 The great bell of the Council tower rings for you…", kick: "📜 The Council has voted", title: "The Ascension Rite", text: "Four elders or more stand behind you. The village asks if you will carry it. Come to the walls.", by: "The Council of Elders" }
};
export function rankSummons(kind){
  const s = SUMMONS[kind]; if(!s) return null; const to = +Object.keys(RANK_EXAMS).find(k => RANK_EXAMS[k].id === kind);
  return { toast: s.toast, kick: s.kick, title: s.title, body: [el("p", { class: "ex2P" }, "\u201c" + s.text + "\u201d"), el("p", { class: "ex2P mut" }, "\u2014 " + s.by)], go: kind === "anbu" ? "Follow the mask" : "Answer the summons", start: () => startRank(to) };
}

/* ---------- rank perks (up45): small, permanent, cumulative up to the highest rank passed ---------- */
export const PERKS = { 1: { hp: 2 }, 2: { chakra: 2, stamRegen: 3 }, 3: { dmg: 2 }, 4: null, 5: { dmg: 2, crit: 1 }, 6: { hp: 3, chakra: 3, regen: 5 } };
export const TRACK_PERKS = { sealing: { chakra: 3, chakraRegen: 5 }, weapons: { melee: 3, crit: 1 }, sensor: { crit: 2, speed: 2 }, medical: { hp: 3, hpRegenFlat: .4 }, intel: { jutsu: 2, armor: 2 }, general: { hp: 1, chakra: 1, dmg: 1 } };
export const PERK_LABEL = { hp: "max HP", chakra: "max chakra", dmg: "damage", melee: "melee damage", jutsu: "jutsu damage", crit: "crit chance", speed: "move speed", regen: "HP & chakra regen", chakraRegen: "chakra regen", stamRegen: "stamina regen", armor: "damage reduction", hpRegenFlat: "HP regen" };
const perkV2 = p => (p && p.exams && p.exams.v2 && typeof p.exams.v2 === "object") ? p.exams.v2 : {};      // read-only: never creates save data while stats are computed
export function perkTrack(p){ const v = perkV2(p), cr = Array.isArray(v.creds) ? v.creds : []; if(v.perkTrack && cr.includes(v.perkTrack) && TRACK_PERKS[v.perkTrack]) return v.perkTrack; if(v.spec && TRACK_PERKS[v.spec]) return v.spec; return cr.find(t => TRACK_PERKS[t]) || "general"; }
export function rankPerk(to, track){ return to === 4 ? Object.assign({}, TRACK_PERKS[track] || TRACK_PERKS.general) : Object.assign({}, PERKS[to] || {}); }
export function perkPassed(p){ const ex = p && p.exams; return Math.max(0, Math.min(6, (ex && ex.passed) | 0)); }
export function perkTotals(p, upTo){ const n = upTo === undefined ? perkPassed(p) : upTo, tr = perkTrack(p), m = {}; for(let i = 1; i <= n; i++){ const r = rankPerk(i, tr); for(const k in r) m[k] = Math.round(((m[k] || 0) + r[k]) * 100) / 100; } return m; }
export function perkText(m){ const out = []; for(const k of Object.keys(PERK_LABEL)) if(m && m[k]) out.push(k === "hpRegenFlat" ? "+" + m[k] + " " + PERK_LABEL[k] + "/s" : "+" + m[k] + "% " + PERK_LABEL[k]); return out.join(" · ") || "none"; }
export function perkLine(to, p){ return "🎖 " + ranks()[to].name + " perk: " + perkText(rankPerk(to, perkTrack(p))); }
export function applyPerks(r, prof){
  if(!r || !prof || !on() || inBleach()) return r;
  const n = perkPassed(prof); if(!n) return r;
  const m = perkTotals(prof, n), over = prof.over || {};
  const mul = (key, pct, round) => { if(!pct || over[key] != null || !isFinite(r[key])) return; const v = r[key] * (1 + pct / 100); r[key] = round ? Math.round(v) : v; };
  mul("maxHp", m.hp, true); mul("maxChakra", m.chakra, true);
  mul("meleeMul", (m.dmg || 0) + (m.melee || 0)); mul("jutsuMul", (m.dmg || 0) + (m.jutsu || 0));
  mul("hpRegen", m.regen); mul("chakraRegen", (m.regen || 0) + (m.chakraRegen || 0)); mul("staminaRegen", m.stamRegen); mul("speed", m.speed);
  if(m.hpRegenFlat && over.hpRegen == null && isFinite(r.hpRegen)) r.hpRegen += m.hpRegenFlat;
  if(m.crit && isFinite(r.crit)) r.crit += m.crit / 100;
  if(m.armor && isFinite(r.armor)) r.armor = Math.min(.9, r.armor + m.armor / 100);
  return r;
}
/* chain onto window.__SL2statMod (game.js calls it from the stat builder; marks.js assigns it). An accessor keeps
   whatever marks.js (or anyone) assigns and always runs the perks after it, whatever the load order. */
export function installStatHook(){
  try{
    const d = Object.getOwnPropertyDescriptor(W, "__SL2statMod"); if(d && d.get && d.get.__ex2) return true;
    if(d && d.configurable === false) return false;
    let inner = d ? (d.get ? d.get.call(W) : d.value) : undefined;
    const wrapped = function(r, n){ let out; try{ if(typeof inner === "function") out = inner.apply(this, arguments); }catch(e){} try{ applyPerks(r, n); }catch(e){} return out; };
    const get = () => wrapped; get.__ex2 = 1;
    Object.defineProperty(W, "__SL2statMod", { configurable: true, enumerable: true, get, set: v => { if(v !== wrapped) inner = v; } });
    return true;
  }catch(e){ return false; }
}
export function refreshStats(){ try{ const s = SL(), pl = s && s.game && s.game.player; pl && pl.refreshStats && pl.refreshStats(false); }catch(e){} }
export function setPerkTrack(p, t){ const v = ensureV2(p); if(!v || !(Array.isArray(v.creds) && v.creds.includes(t))) return false; v.perkTrack = t; save(); refreshStats(); return true; }

/* ---------- Exams menu tab ---------- */
export function menu(n, e, rerender){
  if(!on()) return false;
  const p = n && n.profile; if(!p || !e) return false;
  const v = ensureV2(p); if(v.legacyView){ v.legacyView = 0; return false; }
  migrate(p); css();
  const ex = ensureLegacy(p), cur = rankName(p), ri = gatedIdx(p), R = ranks();
  const nextTo = (ex.passed | 0) + 1;
  const head = el("div", { class: "achHead" }, el("div", {}, el("b", {}, "Rank: " + cur),
    el("div", { class: "muted" }, nextTo > 6 ? "You hold the highest rank." : nextTo === 1 ? "Next: Genin, by passing the Headband Trials at your village academy." : nextTo === 2 ? "Next: Chunin (needs level " + R[2].minLevel + " + the Chunin Selection)" : "Next: " + R[nextTo].name + " (needs level " + R[nextTo].minLevel + " + the " + NEXT_NAMES[nextTo] + ")")));
  e.append(head);
  if(p.rankOverride) e.append(el("div", { class: "muted" }, "Your rank is set by the owner panel right now."));
  // legacy exam in progress (started before the rebuild; finish it or switch)
  const act = ex.active;
  if(act){
    const k = K(), np = k && k.Np && k.Np(); const d = np && np.examFor && np.examFor(act.to);
    const sec = el("div", { class: "achSec", "data-exam-active": String(act.to) }, el("h3", {}, "📝 " + (d ? d.name : "Exam") + " · in progress"));
    if(d && np.STEPS) np.STEPS.forEach((st, i) => { const m = st === "kills" ? d.kills : st === "task" ? d.task.n : 0;
      sec.append(el("div", { class: "achRow" + (i < act.step ? " done" : "") }, el("span", { class: "achIco" }, i < act.step ? "✅" : i === act.step ? "▶" : "·"), el("div", { class: "achMid" }, el("b", {}, np.stepLabel(d, st)), i === act.step && m ? el("div", { class: "d" }, act.n + "/" + m) : null))); });
    if(act.to === 2) sec.append(el("button", { class: "btn small primary", "data-ex2-switch": "2", onclick: () => { ex.active = null; try{ n.game && n.game.exams && n.game.exams.despawn(); }catch(_){} try{ n.autosave(); }catch(_){} rerender && rerender(); } }, "Switch to the Chunin Selection (no penalty)"));
    if(act.to >= 3 && RANK_EXAMS[act.to]) sec.append(el("button", { class: "btn small primary", "data-ex2-switch": String(act.to), onclick: () => { ex.active = null; try{ n.game && n.game.exams && n.game.exams.despawn(); }catch(_){} try{ n.autosave(); }catch(_){} rerender && rerender(); } }, "Switch to " + RANK_EXAMS[act.to].name + " (no penalty)"));
    if(act.to === 1) sec.append(el("button", { class: "btn small primary", onclick: () => { ex.active = null; try{ n.game && n.game.exams && n.game.exams.despawn(); }catch(_){} try{ n.autosave(); }catch(_){} rerender && rerender(); } }, "Switch to the Headband Trials (no penalty)"));
    sec.append(el("button", { class: "btn small danger", "data-exam-quit": "1", onclick: () => { try{ np.quitExam(p); n.autosave(); }catch(_){} rerender && rerender(); } }, "Quit exam (retake any time)"));
    e.append(sec);
  }
  // the ladder
  const lad = el("div", { class: "achSec" }, el("h3", {}, "🪜 The rank ladder"));
  const tg = trialsState(p), rec = v.rec;
  if(!(globalThis.SL150hide && globalThis.SL150hide()))
  {
    const c = tg.cur, cd = tg.cd, g = rec.genin;
    const status = tg.passed ? (g && g.grade ? "Passed · grade " + g.grade : g && g.honorary ? "Passed (honorary)" : "Passed (legacy)") : cd > 0 ? "Retake in " + fmtCd(cd) : c ? "Stage " + (c.stage + 1) + "/5 · " + TRIALS.stages[c.stage].name : "Open now";
    const btnL = tg.passed ? "Replay" : c ? "Resume" : "Begin";
    lad.append(el("div", { class: "achRow bnRow" + (tg.passed ? " done" : ""), "data-exam": "1" },
      el("span", { class: "achIco" }, tg.passed ? "✅" : "🎓"),
      el("div", { class: "achMid" }, el("div", { class: "jmTop" }, el("b", {}, "The Headband Trials → Genin"), el("span", {}, status)),
        el("div", { class: "d" }, "Instructor Hayate & Assistant Mirei · 5 stages: Classroom Test, Tree Walk, The Three Basics, Yard Run, Graduation Spar"),
        el("div", { class: "achRw" }, "Reward: 💰 " + baseReward(1).ryo + "+ · " + baseReward(1).xp + "+ XP (grade bonus) · Genin headband · S: \"Top of the Class\"")),
      el("button", { class: "btn small" + (tg.passed ? "" : " primary"), "data-ex2-start": "academy", disabled: !tg.passed && cd > 0 ? "disabled" : null,
        onclick: () => { try{ n.closeMenu ? n.closeMenu() : SL().closeMenu(); }catch(_){} setTimeout(() => startAcademy(null, { replay: tg.passed ? 1 : 0 }), 60); } }, btnL)));
  }
  const k = K(), np = k && k.Np && k.Np();
  {
    const c = chuninState(p), g = rec.chunin, cd = c.cd, cc = c.cur;
    const status = c.passed ? (g && g.grade ? "Passed · grade " + g.grade + (g.champion ? " · 🏆" : "") : "Passed (legacy)") : !c.genin ? "Genin first" : !c.level ? "Lv " + R[2].minLevel : cd > 0 ? "Retake in " + fmtCd(cd) : cc ? "Next: " + CHUNIN.stages[Math.min(4, cc.stage)].name : "Open now";
    const can = c.passed || (c.genin && c.level && cd <= 0 && !(act && act.to === 2));
    lad.append(el("div", { class: "achRow bnRow" + (c.passed ? " done" : ""), "data-exam": "2" },
      el("span", { class: "achIco" }, c.passed ? "✅" : c.genin && c.level ? "🏆" : "🔒"),
      el("div", { class: "achMid" }, el("div", { class: "jmTop" }, el("b", {}, "The Chunin Selection → Chunin"), el("span", {}, status)),
        el("div", { class: "d" }, "Kanna, Daigo & Arbiter Seiren · The Silent Hall, Thornwood Survival, Tower Preliminaries, a month of training, the Finals Stadium. Promotion is judged."),
        el("div", { class: "achRw" }, "Reward: 💰 " + baseReward(2).ryo + "+ · " + baseReward(2).xp + "+ XP (grade bonus) · Chunin vest · win the bracket: \"Selection Champion\" + bonus ryo")),
      el("button", { class: "btn small" + (c.passed ? "" : " primary"), "data-ex2-start": "chunin", disabled: can ? null : "disabled",
        onclick: () => { try{ n.closeMenu ? n.closeMenu() : SL().closeMenu(); }catch(_){} setTimeout(() => startChunin({ replay: c.passed ? 1 : 0 }), 60); } }, c.passed ? "Replay" : cc ? "Resume" : "Begin")));
  }
  for(let to = 3; to <= 6; to++){
    const E = RANK_EXAMS[to], c = rankState(p, to), g = rec[E.id], cd = c.cd, cc = c.cur, lv = R[to].minLevel;
    const gate = to === 5 && !c.passed && !isNight() ? "After dark 🌙" : to === 6 && !c.passed && !cc ? "Council " + councilVotes(p).yes + "/7" : null;
    const status = c.passed ? (g && g.grade ? "Passed · grade " + g.grade : "Passed (legacy)") : !c.prev ? R[to - 1].name + " first" : !c.level ? "Lv " + lv : cd > 0 ? "Retake in " + fmtCd(cd) : cc ? "Next: stage " + Math.min(E.stages.length, cc.stage + 1) + "/" + E.stages.length : gate || "Open now";
    const can = c.passed || (c.prev && c.level && cd <= 0 && !(act && act.to === to));
    lad.append(el("div", { class: "achRow bnRow" + (c.passed ? " done" : ""), "data-exam": String(to) },
      el("span", { class: "achIco" }, c.passed ? "✅" : c.prev && c.level ? E.icon : "🔒"),
      el("div", { class: "achMid" }, el("div", { class: "jmTop" }, el("b", {}, E.name + " → " + R[to].name), el("span", {}, status)),
        el("div", { class: "d" }, E.proctors + " · " + E.blurb),
        el("div", { class: "achRw" }, "Reward: 💰 " + baseReward(to).ryo + "+ · " + baseReward(to).xp + "+ XP (grade bonus) · " + E.reward)),
      el("button", { class: "btn small" + (c.passed ? "" : " primary"), "data-ex2-start": E.id, disabled: can ? null : "disabled",
        onclick: () => { try{ n.closeMenu ? n.closeMenu() : SL().closeMenu(); }catch(_){} setTimeout(() => startRank(to), 60); } }, c.passed ? "Record" : cc ? "Resume" : "Begin")));
  }
  e.append(lad);
  // rank perks
  { const pn = perkPassed(p), sec = el("div", { class: "achSec", "data-ex2-perks": String(pn) }, el("h3", {}, "🎖 Rank perks"));
    sec.append(el("div", { class: "achRow bnRow" + (pn ? " done" : "") }, el("span", { class: "achIco" }, "💪"), el("div", { class: "achMid" }, el("b", {}, pn ? "Now (" + R[pn].name + "): " + perkText(perkTotals(p, pn)) : "No rank perks yet"),
      el("div", { class: "d" }, inBleach() ? "Perks rest while you're in Soul Society." : "Permanent and always on in the shinobi world. Each rank adds its own small boost."))));
    if(pn < 6){ const nx = pn + 1; sec.append(el("div", { class: "achRow bnRow", "data-ex2-perk-next": String(nx) }, el("span", { class: "achIco" }, "⬆"), el("div", { class: "achMid" }, el("b", {}, "Next (" + R[nx].name + "): " + (nx === 4 ? "depends on your track" : perkText(rankPerk(nx)))),
      nx === 4 ? el("div", { class: "d" }, Object.keys(SPEC_TRACKS).map(t => SPEC_TRACKS[t].icon + " " + SPEC_TRACKS[t].name + ": " + perkText(TRACK_PERKS[t])).join(" · ")) : null))); }
    const cr = Array.isArray(v.creds) ? v.creds.filter(t => TRACK_PERKS[t]) : [];
    if(pn >= 4 && cr.length > 1){ const cur = perkTrack(p), row = el("div", { class: "ex2Row" });
      for(const t of cr) row.append(el("button", { class: "btn small" + (t === cur ? " primary" : ""), "data-ex2-perk": t, onclick: () => { setPerkTrack(p, t); rerender && rerender(); } }, SPEC_TRACKS[t].icon + " " + SPEC_TRACKS[t].name));
      sec.append(el("div", { class: "d" }, "Active specialty (sets your Special Jonin perk):"), row); }
    e.append(sec); }
  // rivals
  const rs = el("div", { class: "achSec" }, el("h3", {}, "⚔ Your rivals"));
  for(const rv of v.rivals){ const st = STYLES[rv.style], pe = PERS[rv.pers];
    rs.append(el("div", { class: "ex2Riv" }, el("span", { style: { fontSize: "1.4rem" } }, st.icon),
      el("div", {}, el("div", { class: "rn" }, rv.name + (rv.role === "classmate" ? " · classmate" : "")), el("div", { class: "rs" }, (VILLAGE_NAME[rv.village] || rv.village) + " · " + st.name + " · " + pe.name + (rv.met ? "" : " · not met yet"))),
      el("span", { class: "rr" }, rv.record.w + "W " + rv.record.l + "L"))); }
  e.append(rs);
  // cosmetics
  if(v.cos.includes("genin_headband")){
    const worn = v.wear.headband !== 0;
    e.append(el("div", { class: "achSec" }, el("h3", {}, "🎖 Rank cosmetics"),
      el("div", { class: "achRow bnRow done" }, el("span", { class: "achIco" }, "🎗"), el("div", { class: "achMid" }, el("b", {}, "Genin headband"), el("div", { class: "d" }, "Tied by Instructor Hayate at your graduation.")),
        el("button", { class: "btn small", "data-ex2-wear": "headband", onclick: () => { setHeadband(p, !worn); rerender && rerender(); } }, worn ? "Take off" : "Wear"))));
  }
  if(v.cos.includes("chunin_vest")){
    const worn = v.wear.vest !== 0;
    e.append(el("div", { class: "achSec" }, el("h3", {}, "🦺 Chunin vest"),
      el("div", { class: "achRow bnRow done" }, el("span", { class: "achIco" }, "🦺"), el("div", { class: "achMid" }, el("b", {}, "Chunin vest"), el("div", { class: "d" }, "Handed over on the rooftop after the Chunin Selection.")),
        el("button", { class: "btn small", "data-ex2-wear": "vest", onclick: () => { setVest(p, !worn); rerender && rerender(); } }, worn ? "Take off" : "Wear"))));
  }
  for(const id of ["jonin_flak", "special_sash", "anbu_gear", "kage_robe"]) if(v.cos.includes(id)){ const c = COS[id], worn = v.wear[id] === 1;
    e.append(el("div", { class: "achSec" }, el("h3", {}, c.icon + " " + c.name),
      el("div", { class: "achRow bnRow done" }, el("span", { class: "achIco" }, c.icon), el("div", { class: "achMid" }, el("b", {}, c.name), el("div", { class: "d" }, c.d)),
        el("button", { class: "btn small", "data-ex2-wear": id, onclick: () => { setCos(p, id, !worn); rerender && rerender(); } }, worn ? "Take off" : "Wear")))); }
  // owner tools
  try{ if(SL() && SL().admin && SL().admin.unlocked) e.append(el("div", { class: "achSec" }, el("h3", {}, "🛡 Owner"), el("button", { class: "btn small", "data-ex2-clearcd": "1", onclick: () => { clearCd(p); save(); toast("Exam cooldowns cleared"); rerender && rerender(); } }, "Clear exam cooldowns"))); }catch(_){}
  return true;
}

/* ---------- headband cosmetic ---------- */
export function setHeadband(p, wear){
  const v = ensureV2(p); if(!v || !p) return false;
  p.appearance = p.appearance && typeof p.appearance === "object" ? p.appearance : {};
  const cur = p.appearance.headband;
  if(wear){ if(!cur || cur === "none"){ v.wear.prevHb = cur || "none"; p.appearance.headband = "forehead"; } v.wear.headband = 1; }
  else { if(v.wear.prevHb !== undefined && p.appearance.headband === "forehead"){ p.appearance.headband = v.wear.prevHb; } delete v.wear.prevHb; v.wear.headband = 0; }
  respawnModel(); save(); return true;
}
export function setVest(p, wear){
  const v = ensureV2(p); if(!v || !p) return false;
  p.appearance = p.appearance && typeof p.appearance === "object" ? p.appearance : {};
  const cur = p.appearance.armor;
  if(wear){ if(cur !== "flak"){ v.wear.prevArmor = cur || "none"; p.appearance.armor = "flak"; } v.wear.vest = 1; }
  else { if(v.wear.prevArmor !== undefined && p.appearance.armor === "flak"){ if(v.wear.prevArmor === "none") delete p.appearance.armor; else p.appearance.armor = v.wear.prevArmor; } delete v.wear.prevArmor; v.wear.vest = 0; }
  respawnModel(); save(); return true;
}
export function respawnModel(){
  try{ const s = SL(), g = s && s.game, pl = g && g.player, p = s && s.profile; if(!g || !pl || !p || !g.spawnPlayer) return false;
    const keep = { hp: pl.hp, chakra: pl.chakra, stamina: pl.stamina, cool: pl.cool }; p.pos = { x: pl.pos.x, z: pl.pos.z, yaw: pl.yaw };
    g.spawnPlayer(p); Object.assign(g.player, keep); g.player.refreshStats && g.player.refreshStats(false); return true; }catch(e){ console.warn("[exams2] respawn", e); return false; }
}

/* ---------- in-world summons ---------- */
export function summonsDue(p, t){
  if(!on() || !p || ST.busy || inBleach()) return false;
  try{ if(globalThis.SL150hide && globalThis.SL150hide()) return false; }catch(_e){}
  t = t || now();
  const ex = ensureLegacy(p); if((ex.passed | 0) >= 1 || ex.active) return false;
  if(cdLeft(p, "academy", t) > 0) return false;
  if(t < ST.laterUntil) return false;
  const a = acdOf(p); if(a && a.exam && a.exam.passed) return false;
  if(a && a.spawned === false && !(p.pos)) return false;       // brand-new player: Hayate's academy intro comes first
  return true;
}
export function chuninDue(p, t){
  if(!on() || !p || ST.busy || inBleach()) return false;
  t = t || now();
  const ex = ensureLegacy(p); if((ex.passed | 0) !== 1 || ex.active) return false;
  if((p.level || 1) < ranks()[2].minLevel) return false;
  if(cdLeft(p, "chunin", t) > 0 || t < ST.laterUntil) return false;
  const v = ensureV2(p); if(v.cur && v.cur.id === "chunin") return false;
  if(v.migrated && v.migrated.chuninSummoned) return false;            // the hawk comes once; the Exams tab is always open
  return true;
}
function trySummons(){
  try{
    const p = profile(), s = SL(); if(!p || !s || !s.playing || s.menuOpen || s.cineActive) return;
    const rto = summonsDue(p) || chuninDue(p) ? 0 : rankDue(p);
    const kind = summonsDue(p) ? "academy" : chuninDue(p) ? "chunin" : rto ? RANK_EXAMS[rto].id : null; if(!kind) return;
    if(rto){ const v = ensureV2(p); v.migrated[kind + "Summoned"] = 1; save(); }
    if(ST.summonedAt && now() - ST.summonedAt < 60e3) return;
    try{ if(typeof document !== "undefined" && document.getElementById("ex2Ov")) return; }catch(e){}
    ST.summonedAt = now(); ST.laterUntil = Math.max(ST.laterUntil, now() + 15 * 60e3);
    if(kind === "chunin"){ const v = ensureV2(p); v.migrated.chuninSummoned = 1; save(); }
    loadArena().then(ar => ar.summons(api, p, kind)).catch(() => {});
  }catch(e){}
}

/* ---------- lethal guard: nobody dies (or loses an eye or an arm) inside an exam arena ---------- */
/*hg153{ up153 hook guard: copy the other modules' "__" marks onto a new wrapper, skip when our own wrapper is already in the chain, depth cap 32 */function hg153on(k){try{var v=W.localStorage&&W.localStorage.getItem(k);return v!=="0"&&v!=="off";}catch(e){return true;}}function hg153has(f,t){for(var i=0;f&&i<64;i++,f=f._sl153in)if(f._sl153===t||f["__"+t])return true;return false;}function hg153cap(f,dk,t){if(f&&(f[dk]|0)>=32){if(!hg153cap[t]){hg153cap[t]=1;try{console.warn("up153: "+t+" hook chain at the depth cap, not wrapping again");}catch(e){}}return true;}return false;}function hg153mark(w,f,dk,t){if(f)for(var k of Object.keys(f))if(k.startsWith("__"))w[k]=f[k];w[dk]=(f?(f[dk]|0):0)+1;w._sl153=t;w._sl153in=f||null;return w;}function hg153dd(a){if(!Array.isArray(a))return a;var s=new Set();return a.filter(function(x){if(!x)return false;var k=x.id!=null?"i"+x.id:"n"+x.name+"@"+x.at;if(s.has(k))return false;s.add(k);return true;});}/*}hg153*/
function wrapLethal(){
  const f = W.__SL2lethal; if(f && f.__ex2) return; const HG = hg153on("slWrapGuard"); if (HG && (hg153has(f, "ex2") || hg153cap(f, "__slDepth", "lethal"))) return;
  const w = function(pl){ try{ if(ST.busy && ST.arena && ST.arena.onLethal && ST.arena.onLethal(pl)) return true; }catch(e){} return f ? f.apply(this, arguments) : false; };
  if (HG) hg153mark(w, f, "__slDepth", "ex2"); w.__ex2 = 1; W.__SL2lethal = w;
}

/* ---------- input locks + safety net (up45) ----------
   Exams freeze the player only through lockInput/unlockInput (one owner per running exam). Unlocking gives control back
   unless something else (menu, intro, a game cinematic, Vex speaking, a dialog) holds it: then that system's own exit
   restores it, and the safety net below re-checks every 3 s. The net only touches what the exams themselves left
   behind (exam camera holds, exam keys, exam ticks, exam overlays, a lock the exams made), and only when no exam runs. */
export const LOCK = { owners: new Set(), mine: false, pending: 0, hid: false, heals: 0 };
export function otherLock(){
  const s = SL(); if(!s) return true;
  if(!s.playing || s.menuOpen || s.introActive || s.vexSpeaking || s.wheelOpen || s.realmOpen || s.bdPanel) return true;
  if(s.cineActive && s.cine && !s.cine.__ex2) return true;
  if(s.hud && s.hud.dialogOpen) return true; if(s.inside && s.inside.active) return true;
  try{ if(typeof document !== "undefined" && document.querySelector(".modal.show, #creator, #adminGate, #acadIntro, body.realmTalk, body.introOn")) return true; }catch(e){}
  return false;
}
export function lockInput(owner){ const s = SL(); if(!s || !s.input) return; LOCK.owners.add(owner || "x"); s.input.enabled = false; LOCK.mine = true; try{ s.input.releaseLock && s.input.releaseLock(); }catch(e){} }
export function unlockInput(owner){
  LOCK.owners.delete(owner || "x"); if(LOCK.owners.size) return;
  const s = SL(); if(!s || !s.input) return;
  if(!LOCK.mine && !LOCK.pending) return;
  if(otherLock()){ LOCK.pending = now(); return; }
  s.input.enabled = true; LOCK.mine = false; LOCK.pending = 0;
}
/* called by every exam's end(): whatever happened during the exam, control must come back */
export function afterExam(owner){
  if(owner) LOCK.owners.delete(owner);
  const s = SL(); if(s && s.input && s.input.enabled === false) LOCK.pending = LOCK.pending || now();
  unlockInput("__end");
  try{ setTimeout(healLocks, 600); }catch(e){}
}
const ORPHANS = ".ex2Meter,.ex2Touch,.ex2Pick,#ex2Hud,#ex2kVs,#ex2kAlly,#ex2kMeter,#ex2kNight,.ex2kOrders,.ex2cNight,.ex2Bars,#ex2Say,.ex2Name,.ex2Ov.hud";
export function healLocks(){
  const s = SL(); if(!s || ST.busy) return 0;
  let n = 0; const A = ST.arMod;
  try{ if(A){ if((A.holdCount && A.holdCount()) || (s.cine && s.cine.__ex2)){ A.releaseCams(); n++; }
      if(A.KEYS && (A.KEYS.grab || A.KEYS.held.size)){ A.resetKeys(); n++; }
      if(A.clearTicks) n += A.clearTicks();
      if(A.followGuarded && A.followGuarded() && !(ST.arena && !ST.arena.dead)){ A.unguardAll(); n++; } }
    else if(s.cine && s.cine.__ex2){ s.cineActive = false; s.cine = null; n++; } }catch(e){}
  try{ if(ST.arena && !ST.arena.dead){ ST.arena.dispose(); n++; } }catch(e){}
  if(LOCK.owners.size){ LOCK.owners.clear(); n++; }
  if((LOCK.mine || LOCK.pending) && s.input){ if(!otherLock()){ if(s.input.enabled === false){ s.input.enabled = true; n++; } LOCK.mine = false; LOCK.pending = 0; } }
  if(LOCK.hid){ try{ const pl = s.game && s.game.player; if(pl && pl.model && pl.model.root && pl.model.root.visible === false){ pl.model.root.visible = true; n++; } }catch(e){} LOCK.hid = false; }
  try{ if(typeof document !== "undefined"){ const o = document.querySelectorAll(ORPHANS); o.forEach(x => x.remove()); n += o.length; } }catch(e){}
  if(n) LOCK.heals++;
  return n;
}

/* ---------- boot ---------- */
export const api = {
  VERSION, on, rankName, rankIdx, gatedIdx, levelRank, ensureV2, ensureLegacy, migrate, grant, gradeOf, overall, passes, PASS, MULT, clamp100,
  cdLeft, setCd, clearCd, fmtCd, COOLDOWN_MS, acdOf, acdSave, card, overlay, closeOverlays, gradeChip, el, css, toast, banner, sfx, save, profile,
  inBleach, TRIALS, TRIAL_KEYS, ACAD_KEYS, startAcademy, showRecord, menu, hudLine, blockLegacyStart, squadChunin, setHeadband, respawnModel,
  rivalLine, rivalFirst, recordResult, STYLES, PERS, VILLAGE_NAME, ST, kit: K, summonsDue, wrapLethal,
  CHUNIN, CH_KEYS, startChunin, showChuninRecord, chuninState, chuninDue, readyText, setVest, baseReward, loadChunin,
  RANK_EXAMS, SPEC_TRACKS, COS, setCos, isNight, councilVotes, rankState, startRank, showRankRecord, rankDue, rankSummons, loadRank, ranks,
  PERKS, TRACK_PERKS, perkTrack, rankPerk, perkTotals, perkText, perkLine, applyPerks, installStatHook, refreshStats, setPerkTrack,
  LOCK, lockInput, unlockInput, afterExam, healLocks, otherLock
};
export function boot(){
  if(ST.booted || !on()) return api;
  ST.booted = true; W.__SL2ex2 = api;
  try{ const k = K(); if(k && k.B){
    k.B.on("playerReady", () => { try{ const p = profile(); if(p){ migrate(p); save(); } }catch(e){} ST.summonedAt = 0; setTimeout(trySummons, 14000); });
    k.B.on("levelup", () => { try{ const p = profile(); if(p){ const r = migrate(p); if(r.length) save(); } }catch(e){} });
  } }catch(e){}
  wrapLethal(); if(installStatHook()) refreshStats();
  setInterval(() => { try{ wrapLethal(); trySummons(); }catch(e){} }, 20000);
  healLocks(); setInterval(() => { try{ healLocks(); }catch(e){} }, 3000);
  loadArena().catch(() => {});
  return api;
}
