/* up150 - No Academy start exam (noacad150.js)
   The Academy "Headband Trials" (ex_academy.js) and the old Genin exam (academyExam.js / game.js Dp to:1) are retired.
   Every character is a Genin from the start, with the Genin headband, as if they had graduated.
   - New characters: game.js ji() (ensureExams) calls SL150ji -> exams.passed >= 1 before anything reads the rank.
   - Brand-new characters (game.js zu() -> SL150new, or a fresh level-1 profile with no progress): Genin, no reward
     (they never had the exam): r1 guard {k:"r1", src:"noacad150", paid:0, fresh:1}.
   - Old Academy Student / mid-trial saves: bumped once (idempotent), the active trial (v2.cur "academy" or the old
     game.js exams.active to:1) is cleared, and the old Genin reward (game.js Dp to:1: 150 ryo + 300 XP) is paid ONCE,
     recorded as {k:"r1", src:"noacad150", paid:1, ryo, xp}. A save that already has any r1 entry gets nothing.
     A toast says "Promoted to Genin: +150 ryo, +300 XP".
   - Academy text that talked about the exam is reworded (academy.js t150 -> SL150t), original text with the kill switch.
   - The academy save (sl2_academy_v1) gets exam.passed = true (honorary) through academy.js acdOf() -> SL150acd,
     so the academy spawn, the exam intro cinematic, Hayate's exam button and squad gates all treat the player as graduated.
   - Hidden: the Exams-menu Headband Trials row, the Headband Trials summons, Hayate's exam buttons; startAcademy /
     startExam / showRecord just say the exam is retired.
   Chunin and higher: untouched (they only need exams.passed >= 1 + level). Chakra nature: untouched (up148 rolls it at
   creation; saves without an element still get the up148 reveal from game.js o_(), which never looked at the academy).
   Kill switch: window.__slNoAcad150 = false, or localStorage slNoAcad150 = "0" -> every hook is a no-op (old behaviour).
   Saves already bumped stay Genin (ranks never drop). */
const W = globalThis;
export const VERSION = "up150";
const MARK = "noacad150";
export const ST = { bumps: 0, saveQ: 0, inBump: 0, paid: 0, fresh: 0, lastToast: "" };

export function on(){
  try{ if(W.__slNoAcad150 === false) return false; }catch(e){}
  try{ if(W.localStorage && W.localStorage.getItem("slNoAcad150") === "0") return false; }catch(e){}
  return true;
}
const now = () => Date.now();
const hasLog = (ex, to) => !!(ex && Array.isArray(ex.log) && ex.log.some(o => o && o.k === "r" + to));
function ex2(){ try{ const a = W.__SL2ex2; return a && typeof a.on === "function" && a.on() ? a : null; }catch(e){ return null; } }

function v2Of(p, ex){
  const a = ex2();
  if(a && a.ensureV2){ try{ const v = a.ensureV2(p); if(v) return v; }catch(e){} }
  let v = ex.v2;
  if(!v || typeof v !== "object" || Array.isArray(v)) v = ex.v2 = { cur: null, rec: {}, cd: {}, migrated: {}, cos: [], wear: {} };
  for(const [k, d] of [["rec", {}], ["cd", {}], ["migrated", {}], ["wear", {}]]) if(!v[k] || typeof v[k] !== "object" || Array.isArray(v[k])) v[k] = d;
  if(!Array.isArray(v.cos)) v.cos = [];
  return v;
}

/* the bump, on the profile. Returns a list of what changed ([] = nothing to do). Safe to call every frame. */
export function bump(p, ex){
  const out = [];
  if(!on() || !p || typeof p !== "object" || ST.inBump) return out;      // exams2 ensureV2 -> ensureLegacy -> game ji -> here again
  ST.inBump = 1;
  try{ return bump0(p, ex, out); } finally { ST.inBump = 0; }
}
function bump0(p, ex, out){
  ex = ex || p.exams;
  if(!ex || typeof ex !== "object") return out;
  if(!Array.isArray(ex.log)) ex.log = [];
  const v0 = ex.v2;
  const quick = (ex.passed | 0) >= 1 && !(ex.active && ex.active.to === 1) && v0 && v0.migrated && v0.migrated[MARK] &&
    !(v0.cur && v0.cur.id === "academy");
  if(quick) return out;
  const promote = (ex.passed | 0) < 1;
  const fresh = !!ST.fresh || isFresh(p, ex);
  if(promote){ ex.passed = 1; out.push("genin"); }
  if(!hasLog(ex, 1)){
    if(promote && !fresh) pay(p, ex, out);
    else { ex.log.push(fresh ? { k: "r1", at: now(), src: MARK, paid: 0, fresh: 1 } : { k: "r1", at: now(), src: MARK, paid: 0 }); out.push("r1guard"); }
  }
  if(ex.active && ex.active.to === 1){ ex.active = null; out.push("oldExamCleared"); }
  const v = v2Of(p, ex);
  if(v){
    if(v.cur && v.cur.id === "academy"){ v.cur = null; out.push("trialCleared"); }
    if(v.cd && v.cd.academy) delete v.cd.academy;
    if(!v.rec.genin){ v.rec.genin = { grade: null, at: now(), honorary: 1, src: MARK }; out.push("diploma"); }
    if(!v.cos.includes("genin_headband")){
      v.cos.push("genin_headband"); out.push("headband");
      if(v.wear.headband !== 0){                       // same as exams2 setHeadband(p, true), without the respawn
        p.appearance = p.appearance && typeof p.appearance === "object" ? p.appearance : {};
        const cur = p.appearance.headband;
        if(!cur || cur === "none"){ v.wear.prevHb = cur || "none"; p.appearance.headband = "forehead"; }
        v.wear.headband = 1;
      }
    }
    if(!v.migrated[MARK]){ v.migrated[MARK] = 1; out.push("mark"); }
  }
  if(out.length && out.some(k => k !== "mark")) ST.bumps++;
  return out;
}

/* a brand-new character: level 1, no xp, nothing logged, no exam state (zu() marks it explicitly through SL150new) */
export function isFresh(p, ex){
  if(!p || !ex) return false;
  if(ex.fresh150) return true;
  const v = ex.v2, blank = !v || typeof v !== "object" || (!v.cur && !(v.rec && typeof v.rec === "object" && Object.keys(v.rec).length));
  return (p.level | 0) <= 1 && !(+p.xp > 0) && (!Array.isArray(ex.log) || !ex.log.length) && !ex.active && blank;
}
/* the old Genin reward, once: the r1 entry is written first, so a second call can never pay */
export function reward(){
  try{ const k = W.__SL2ex2k; const d = k && k.Dp && k.Dp(); const e = Array.isArray(d) && d.find(x => x && x.to === 1);
    if(e && +e.ryo >= 0 && +e.xp >= 0) return { ryo: +e.ryo | 0, xp: +e.xp | 0 }; }catch(e){}
  return { ryo: 150, xp: 300 };
}
function pay(p, ex, out){
  const r = reward();
  ex.log.push({ k: "r1", at: now(), src: MARK, paid: 1, ryo: r.ryo, xp: r.xp });
  out.push("r1paid");
  p.ryo = (+p.ryo || 0) + r.ryo;
  let k = null; try{ k = W.__SL2ex2k; }catch(e){}
  try{ k && k.B && k.B.emit && k.B.emit("ryo"); }catch(e){}
  let done = false;
  const x0 = p.xp, l0 = p.level;
  try{ if(k && typeof k.Kt === "function"){ k.Kt(p, r.xp, "exam"); done = true; } }catch(e){ done = p.xp !== x0 || p.level !== l0; }   // never add the XP twice
  if(!done) p.xp = (+p.xp || 0) + r.xp;
  ST.paid++;
  const t = "🎖 Promoted to Genin: +" + r.ryo + " ryo, +" + r.xp + " XP";
  ST.lastToast = t;
  try{ setTimeout(() => toast(t), 2500); }catch(e){ toast(t); }
}

/* academy save (academy.js acdOf): graduated, honorary. true = changed, academy.js saves it */
export function bumpAcd(a){
  if(!on() || !a || typeof a !== "object") return false;
  const e = a.exam = a.exam && typeof a.exam === "object" ? a.exam : { stage: 0, attempts: 0, passed: false, scores: {}, graduatedAt: 0 };
  if(e.passed) return false;
  e.passed = true; e.honorary = 1; e.noacad150 = 1; e.graduatedAt = e.graduatedAt || now(); e.stage = Math.max(e.stage | 0, 5);
  return true;
}

function saveSoon(){
  if(ST.saveQ) return; ST.saveQ = 1;
  try{ setTimeout(() => { ST.saveQ = 0; try{ W.__SL2saveProfile && W.__SL2saveProfile(); }catch(e){} }, 0); }catch(e){ ST.saveQ = 0; }
}
const RETIRED = "🎓 The Academy exam has been retired. You're already a Genin: open Menu → Exams for the Chunin Selection.";
function toast(t){
  try{ const a = ex2(); if(a && a.toast){ a.toast(t, "good"); return; } }catch(e){}
  try{ const s = W.SL; if(s && s.hud && s.hud.toast){ s.hud.toast(t); return; } }catch(e){}
  try{ console.log("[noacad150]", t); }catch(e){}
}

/* ---------- hooks (each is called inside try/catch; false/undefined = old behaviour) ---------- */
/* game.js zu(): a brand-new profile. Genin from day one, never paid. */
export function markNew(p){
  if(!on() || !p || typeof p !== "object") return [];
  if(!p.exams || typeof p.exams !== "object") p.exams = { passed: 0, active: null, log: [] };
  if(!Array.isArray(p.exams.log)) p.exams.log = [];
  ST.fresh = 1;
  try{ return bump(p, p.exams); } finally { ST.fresh = 0; }
}

/* academy.js wording: neutral, original lines (no exam). Unknown key or kill switch -> original text. */
export const TEXT = {
  hay1: "Every recruit who walks through these doors leaves a Genin, headband and all.",
  hay2: "You'll be placed with a squad and a sensei of your own. Train hard and listen to them.",
  hay3: "Open the Academy panel in your menu any time to see your record, your natures and your squad.",
  ren1: "First week out of the academy? Don't worry, everyone's nervous at first.",
  ren2: "The log bridge on the training course is still the worst part, though.",
  mina1: "My clone technique took weeks to click. Keep practising and you'll get it.",
  mina2: "Watch your chakra meter when you train — don't push it into the red.",
  goro1: "Sensei says everyone's chakra nature shows itself sooner or later.",
  goro2: "Two natures, they say. Check the Natures tab in the Academy panel to see yours.",
  intro3: "You already wear your headband. This village trusts its recruits from the first day.",
  intro4: "Out there you'll train, take missions and learn what kind of chakra runs through you.",
  intro5: "You leave here a Genin, with your own squad and a sensei of your own. Ready when you are.",
  natP: "Your chakra natures reveal themselves as you train — no scrolls, no spins.",
  natPill: "Not revealed yet",
  foot1: "Academy · Chakra Discovery · Squads",
  foot2: "Every shinobi leaves here a Genin",
  statLbl: "Graduation",
  welcome: (s, name) => "🎓 Welcome, " + (name || "Shinobi") + " — you're a Genin, headband and all.",
  statVal: (s, ex) => (ex && ex.passed) ? "Genin 🎓" : s
};
export function text(k, s, ...x){
  if(!on()) return s;
  const t = Object.prototype.hasOwnProperty.call(TEXT, k) ? TEXT[k] : null;
  if(typeof t === "function"){ try{ const r = t(s, ...x); return typeof r === "string" ? r : s; }catch(e){ return s; } }
  return typeof t === "string" ? t : s;
}

W.SL150new = function(p){ markNew(p); return false; };
W.SL150t = function(k, s, ...x){ return text(k, s, ...x); };
W.SL150ji = function(n){ const r = bump(n, n && n.exams); if(r.length && r.some(k => k !== "mark")) saveSoon(); return false; };
W.SL150mig = function(p, ex){ bump(p, ex); return false; };
W.SL150acd = function(a){ return bumpAcd(a); };
W.SL150hide = function(){ return on(); };
W.SL150block = function(){ if(!on()) return false; toast(RETIRED); return true; };
W.__SL150 = { VERSION, on, bump, bumpAcd, markNew, isFresh, reward, text, TEXT, ST, RETIRED };
