/* polish.js (up110, from Ricky's pl1): richer combat SFX, eye-activation moment, active-eye edge glow.
   Additive and fully wrapped: any failure leaves the game exactly as it was.
   Switches (set before load or any time in the console):
     window.__slSfxPolish = false   -> original sounds
     window.__slEyePolish = false   -> no eye activation effects / edge glow
     window.__slPolishNoBoot = true -> do not auto-start (tests)
   Needs the one-line game.js hook (up110): globalThis.__slSfx (sound table V) and globalThis.__slSynth ({tone, noise}).
   game.js is an ES module, so its helpers (slEyeAct, Xi, yn, pt) are NOT global: the active-eye logic below
   mirrors them using the game's own eye table (keys, colours, implies, maxStage) copied from m134. */
const W = globalThis;
export const VER = "up110";
const R = () => 1 + (Math.random() - .5) * .07;            // tiny pitch variation so repeated hits do not machine-gun

/* ---------------------------------------------------------------- sound designs */
// tone(type, f0, f1, dur, gain, delay)    noise(dur, fFrom, fTo, Q, gain, filterType, delay)
export function designs(T){
  const t = (...a) => T.tone(...a), n = (...a) => T.noise(...a);
  const chime = (notes, step, len, g, over) => notes.forEach((f, i) => { t("sine", f, f, len, g, i * step); if(over) t("sine", f * 2, f * 2, len * .7, g * .3, i * step); });
  return {
    swing(){ const r = R(); n(.16, 2300 * r, 620, 1.2, .25); n(.12, 5200 * r, 1800, 3, .09, "bandpass", .02); t("sine", 320 * r, 140, .1, .06); },
    heavy(){ const r = R(); n(.34, 1500 * r, 220, 1, .24); n(.22, 600, 120, .8, .18, "lowpass", .04); t("sine", 150 * r, 48, .3, .26); t("triangle", 90, 40, .35, .1, .05); },
    hit(){ const r = R(); t("sine", 200 * r, 48, .14, .27); n(.07, 2800 * r, 500, 1.2, .25); t("square", 160, 70, .09, .09); n(.04, 7000, 3000, 2, .08, "highpass"); },
    crit(){ const r = R(); t("sine", 210 * r, 40, .18, .32); n(.08, 3200, 500, 1.2, .27); t("sawtooth", 420, 90, .18, .12); n(.2, 6000, 1200, 1, .16);
            t("sine", 1760 * r, 1650, .32, .07, .02); t("sine", 2637, 2500, .26, .05, .03); t("sine", 88, 34, .3, .24, .02); },
    block(){ const r = R(); [1, 2.76, 5.4, 8.9].forEach((m, i) => t(i ? "sine" : "triangle", 860 * m * r, 840 * m * r, .26 - i * .04, .12 / (1 + i * .8))); n(.03, 6000, 3000, 2, .18); },
    hurt(){ t("sawtooth", 240, 95, .2, .12); n(.12, 900, 250, 1, .15, "lowpass"); t("sine", 120, 60, .18, .2); },
    dodge(){ n(.22, 500, 4200, .9, .27); n(.16, 3000, 900, 2, .1, "bandpass", .04); t("sine", 260, 520, .14, .06); },
    jump(){ t("sine", 260, 620, .13, .12); n(.06, 1800, 3500, 1, .07); },
    land(){ n(.12, 500, 100, 1, .16, "lowpass"); t("sine", 110, 45, .12, .15); n(.05, 2500, 800, 1, .05); },
    fire(){ n(.8, 1000, 160, .7, .34, "lowpass"); n(.6, 3500, 500, 2, .07, "bandpass", .05); t("sawtooth", 110, 50, .65, .1);
            for(let i = 0; i < 7; i++) n(.03, 3800 + Math.random() * 2600, 1500, 3, .11, "bandpass", .06 + i * .08 + Math.random() * .05); },
    boom(){ n(.9, 700, 50, .6, .5, "lowpass"); t("sine", 85, 28, .7, .45); n(.15, 3000, 300, 1, .22); t("sine", 50, 25, 1, .28, .02); },
    wind(){ n(.6, 350, 3400, 4, .5); n(.5, 3400, 700, 6, .3, "bandpass", .12); n(.8, 200, 1200, .7, .14, "lowpass"); },
    poof(){ n(.4, 1800, 180, .6, .3, "lowpass"); t("sine", 520, 180, .2, .1); n(.1, 4000, 1500, 1, .11); },
    throwStar(){ n(.22, 4200, 2400, 8, .2); t("sine", 1900, 2300, .18, .05); },
    spiral(){ t("sawtooth", 180, 900, .8, .1); n(.9, 700, 4200, 3, .26); t("sine", 360, 1800, .7, .05); },
    shadow(){ t("sine", 120, 48, .95, .28); t("triangle", 240, 95, .9, .09); n(.7, 400, 80, .8, .1, "lowpass"); },
    heal(){ chime([523, 659, 784, 1046], .07, .45, .09, 1); },
    levelup(){ chime([392, 523, 659, 784, 1046], .09, .34, .13, 1); t("sine", 2093, 2093, .5, .04, .55); },
    ui(){ t("triangle", 760, 980, .045, .1); t("sine", 1520, 1960, .03, .03); },
    error(){ t("square", 210, 150, .12, .1); t("square", 160, 120, .14, .1, .09); },
    coin(){ t("square", 988, 988, .07, .09); t("square", 1319, 1319, .28, .09, .07); t("sine", 1976, 1976, .3, .04, .07); },
    pickup(){ t("sine", 660, 1320, .18, .17); t("sine", 1320, 1980, .14, .05, .06); },
    quest(){ chime([523, 784, 1046], .1, .24, .13, 1); },
    /* new: eye activation family (not used by the original game) */
    eyeOnSharingan(){ t("sine", 90, 50, .18, .22); t("sine", 90, 50, .18, .2, .16); t("sine", 880, 1760, .18, .1, .04); t("triangle", 1320, 2640, .22, .06, .08); n(.25, 2000, 7000, 3, .11, "bandpass", .05); },
    eyeOnMangekyo(){ t("sawtooth", 110, 112, .8, .09); t("sawtooth", 110, 105, .8, .07); t("sine", 55, 40, .5, .2); t("sine", 90, 50, .18, .2, .18); n(.7, 400, 3000, 2, .12, "bandpass", .05); t("sine", 1040, 2080, .4, .05, .2); },
    eyeOnByakugan(){ t("sine", 1568, 1568, .7, .07); t("sine", 2093, 2093, .6, .05, .04); t("sine", 2637, 2637, .5, .04, .08); n(.5, 1500, 9000, 5, .1, "bandpass"); t("sine", 200, 90, .3, .1); },
    eyeOnRinnegan(){ t("sine", 55, 110, .9, .2); t("sine", 220, 330, .8, .1, .05); n(.9, 300, 2600, 2, .13); [0, .18, .36].forEach(d => t("sine", 660, 660, .3, .05, d)); },
    eyeOnGeneric(){ t("sine", 440, 880, .25, .12); t("triangle", 660, 1320, .3, .07, .05); n(.3, 1500, 5000, 3, .1, "bandpass"); },
    eyeOff(){ t("sine", 660, 220, .3, .1); n(.25, 4000, 500, 2, .08); },
  };
}

export function upgradeSfx(V, T){
  if(!V || !T || typeof T.tone !== "function" || typeof T.noise !== "function" || V.__plOrig) return false;
  const neo = designs(T), orig = {};
  for(const k of Object.keys(neo)){
    const o = V[k];
    if(typeof o === "function"){ if(o.__pl) continue; orig[k] = o; }
    else if(o !== undefined) continue;                     // never replace a non-function entry
    const f = function(...a){
      const ok = orig[k];
      if(W.__slSfxPolish === false && ok) return ok.apply(this, a);
      try { return neo[k].apply(this, a); }
      catch(e){ try { return ok ? ok.apply(this, a) : undefined; } catch(e2){ return undefined; } }
    };
    f.__pl = 1;
    V[k] = f;                                              // keys we do not redesign (rin*, rollReveal, bone, ...) are left untouched
  }
  Object.defineProperty(V, "__plOrig", { value: orig, enumerable: false, configurable: true });
  return true;
}

/* ---------------------------------------------------------------- eye data (mirrors game.js `pt`, m134) */
// c: game colour, f: effect family, m: maxStage, i: implies (stage granted to other eyes)
export const EYES = {
  sharingan:      { c: "#e0141e", f: "sharingan", m: 3 },
  mangekyo:       { c: "#c4000c", f: "mangekyo",  m: 1, i: { sharingan: 3 } },
  eternal:        { c: "#d0001a", f: "mangekyo",  m: 1, i: { mangekyo: 1, sharingan: 3 } },
  rinnegan:       { c: "#b9a4ff", f: "rinnegan",  m: 1 },
  rinnesharingan: { c: "#d8c8ff", f: "rinnegan",  m: 1, i: { rinnegan: 1 } },
  rinshogan:      { c: "#e0102c", f: "rinnegan",  m: 4 },
  creation:       { c: "#fff1b8", f: "byakugan",  m: 2 },
  byakugan:       { c: "#f0eeff", f: "byakugan",  m: 3 },
  tenseigan:      { c: "#6ad8ff", f: "byakugan",  m: 1, i: { byakugan: 3 } },
  jougan:         { c: "#a8d8ff", f: "byakugan",  m: 2 },
  sixeyes:        { c: "#bff4ff", f: "byakugan",  m: 1 },
  ketsuryugan:    { c: "#ff1a3a", f: "generic",   m: 2 },
  customeye:      { c: "#ff7ad8", f: "generic",   m: 1 },
};
const PRIORITY = ["creation", "rinnesharingan", "rinnegan", "rinshogan", "eternal", "mangekyo", "tenseigan", "byakugan", "sixeyes", "jougan", "sharingan", "ketsuryugan", "customeye"];
const SOUND = { sharingan: "eyeOnSharingan", mangekyo: "eyeOnMangekyo", byakugan: "eyeOnByakugan", rinnegan: "eyeOnRinnegan", generic: "eyeOnGeneric" };
const DEF_COL = "#ff2030";
export const eyeColor = k => (EYES[k] && EYES[k].c) || DEF_COL;
export const eyeFamily = k => (EYES[k] && EYES[k].f) || "generic";

// same rules as game.js yn(): own stage or a stage implied by another owned eye, capped at maxStage; honours __SL2eyeGate
function stage(p, k){
  try { if(W.__SL2eyeGate && W.__SL2eyeGate(p, k)) return 0; } catch(e){}
  const own = (p && p.powers && p.powers.eyes) || {};
  let s = +own[k] || 0;
  for(const o in own){ const d = EYES[o]; if(own[o] > 0 && d && d.i && d.i[k]) s = Math.max(s, d.i[k]); }
  return EYES[k] ? Math.min(s, EYES[k].m) : 0;
}
function closure(k){ const a = new Set(), g = [k]; while(g.length){ const x = g.pop(); if(!x || a.has(x)) continue; a.add(x); const d = EYES[x]; if(d && d.i) for(const j in d.i) g.push(j); } return a; }
// mirrors slEyeAct(): awakened eyes, narrowed to what is equipped in the L/R eye slots when any slot is set
export function activeEyes(p){
  try { if(typeof W.slEyeAct === "function"){ const a = W.slEyeAct(p); if(Array.isArray(a)) return a; } } catch(e){}
  try {
    if(!p || p.clan === "toji") return [];
    const own = Object.keys(EYES).filter(k => stage(p, k) > 0);
    const q = p.eyeEq, f = x => typeof x === "string" && x ? x : null;
    const sl = typeof q === "string" ? { L: f(q), R: f(q) } : q && typeof q === "object" ? { L: f(q.L), R: f(q.R) } : { L: null, R: null };
    const L = own.includes(sl.L) ? sl.L : null, R = own.includes(sl.R) ? sl.R : null;
    if(!L && !R) return own;
    const set = new Set([...(L ? closure(L) : []), ...(R ? closure(R) : [])]);
    return own.filter(k => set.has(k));
  } catch(e){ return []; }
}
export function pickEye(list){ list = list || []; for(const k of PRIORITY) if(list.includes(k)) return k; return list[0] || null; }

/* ---------------------------------------------------------------- emblems (original sigils, up110) */
// 200x200, colour from currentColor. Shapes are MyCo/Shinobi Legacy originals, not anime designs:
//  sharingan family  -> "Ember Slit": vertical slit pupil, four thin compass spikes, notched inner ring
//  mangekyo family   -> "Dread Thorns": five angular thorns curling inward (pinwheel-ish), pentagon pupil
//  byakugan family   -> "Pale Crystal": faceted hexagon lens with a diamond pupil
//  rinnegan family   -> "Tide Bloom": eight-lobed wave ring, ring of twelve beads, hollow pupil
//  generic           -> "Star Lens": eight tick marks and a rotated square pupil
let _gid = 0;
const P = (x, y) => `${(+x).toFixed(1)} ${(+y).toFixed(1)}`;
const pol = (r, a) => [100 + r * Math.cos(a), 100 + r * Math.sin(a)];
export const FAMILIES = ["sharingan", "mangekyo", "byakugan", "rinnegan", "generic"];
export function emblem(fam){
  const gid = "plG" + (++_gid), INK = "#0a0507";
  const defs = `<defs><radialGradient id="${gid}"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset=".55" stop-color="currentColor" stop-opacity=".55"/><stop offset="1" stop-color="currentColor" stop-opacity=".95"/></radialGradient></defs>`;
  const iris = `<circle cx="100" cy="100" r="86" fill="none" stroke="currentColor" stroke-width="3" opacity=".9"/><circle cx="100" cy="100" r="78" fill="url(#${gid})"/>`;
  let art = "";
  if(fam === "sharingan"){
    const spikes = [0, 90, 180, 270].map(a => `<path transform="rotate(${a} 100 100)" d="M100 22 L104 52 L100 58 L96 52 Z" fill="${INK}" opacity=".85"/>`).join("");
    const notches = [45, 135, 225, 315].map(a => `<path transform="rotate(${a} 100 100)" d="M100 49 L104 54 L100 59 L96 54 Z" fill="${INK}"/>`).join("");
    art = `<circle cx="100" cy="100" r="46" fill="none" stroke="${INK}" stroke-width="2" opacity=".8"/>${spikes}${notches}<path d="M100 62 C 112 80, 112 120, 100 138 C 88 120, 88 80, 100 62 Z" fill="${INK}"/><path d="M100 78 C 104 90, 104 110, 100 122" stroke="currentColor" stroke-width="1.6" fill="none" opacity=".7"/>`;
  } else if(fam === "mangekyo"){
    const thorns = Array.from({ length: 5 }, (_, i) => {
      const a = -Math.PI / 2 + i * 2 * Math.PI / 5;
      const [x1, y1] = pol(74, a - .2), [x2, y2] = pol(74, a + .22), [tx, ty] = pol(26, a + .55), [cx, cy] = pol(52, a + .05);
      return `<path d="M${P(x1, y1)} L${P(x2, y2)} Q${P(cx, cy)} ${P(tx, ty)} Z" fill="${INK}"/>`;
    }).join("");
    const pent = Array.from({ length: 5 }, (_, i) => P(...pol(14, Math.PI / 2 + i * 2 * Math.PI / 5))).join(" L");
    art = `${thorns}<path d="M${pent} Z" fill="${INK}"/><circle cx="100" cy="100" r="30" fill="none" stroke="${INK}" stroke-width="1.5" opacity=".6"/>`;
  } else if(fam === "byakugan"){
    const hex = r => Array.from({ length: 6 }, (_, i) => pol(r, i * Math.PI / 3));
    const H = hex(58), h = hex(30);
    const facets = H.map(([x, y], i) => `<line x1="${h[i][0].toFixed(1)}" y1="${h[i][1].toFixed(1)}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#fff" stroke-width="1.4" opacity=".6"/>`).join("");
    art = `<path d="M${H.map(v => P(...v)).join(" L")} Z" fill="#fff" fill-opacity=".08" stroke="#fff" stroke-width="2" opacity=".75"/><path d="M${h.map(v => P(...v)).join(" L")} Z" fill="none" stroke="#fff" stroke-width="1.6" opacity=".8"/>${facets}<path d="M100 88 L108 100 L100 112 L92 100 Z" fill="#fff" opacity=".95"/>`;
  } else if(fam === "rinnegan"){
    const N = 96, wave = Array.from({ length: N }, (_, i) => { const a = i * 2 * Math.PI / N; return P(...pol(40 + 6 * Math.sin(a * 8), a)); }).join(" L");
    const beads = Array.from({ length: 12 }, (_, i) => { const [x, y] = pol(62, i * Math.PI / 6 + Math.PI / 12); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.4" fill="#0a0710" opacity=".8"/>`; }).join("");
    art = `<path d="M${wave} Z" fill="none" stroke="#0a0710" stroke-width="3" opacity=".85"/>${beads}<circle cx="100" cy="100" r="12" fill="none" stroke="#0a0710" stroke-width="4"/>`;
  } else {
    const ticks = Array.from({ length: 8 }, (_, i) => `<line transform="rotate(${i * 45} 100 100)" x1="100" y1="30" x2="100" y2="44" stroke="${INK}" stroke-width="3" stroke-linecap="round" opacity=".8"/>`).join("");
    art = `${ticks}<rect x="86" y="86" width="28" height="28" rx="4" transform="rotate(45 100 100)" fill="${INK}" opacity=".9"/><circle cx="100" cy="100" r="40" fill="none" stroke="${INK}" stroke-width="1.6" opacity=".55"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="100%" height="100%" aria-hidden="true">${defs}${iris}${art}</svg>`;
}

/* ---------------------------------------------------------------- eye activation */
function css(){
  if(document.getElementById("slEyePolishCss")) return;
  const s = document.createElement("style"); s.id = "slEyePolishCss";
  s.textContent = `
#slEyeFx{position:fixed;inset:0;z-index:70;pointer-events:none;display:flex;align-items:center;justify-content:center;opacity:0}
#slEyeFx .v{position:absolute;inset:0;background:radial-gradient(ellipse at center,transparent 38%,color-mix(in srgb,var(--eye) 42%,transparent) 100%)}
#slEyeFx .e{position:relative;width:min(34vmin,260px);height:min(34vmin,260px);color:var(--eye);filter:drop-shadow(0 0 22px var(--eye))}
#slEyeFx .r{position:absolute;width:min(34vmin,260px);height:min(34vmin,260px);border-radius:50%;border:2px solid var(--eye);opacity:0}
#slEyeFx.go{animation:slEyeIn 1.05s cubic-bezier(.2,.7,.2,1) forwards}
#slEyeFx.go .e{animation:slEyePop 1.05s cubic-bezier(.2,.8,.2,1) forwards}
#slEyeFx.go .r{animation:slEyeRing .9s ease-out forwards}
#slEyeFx.go .r2{animation-delay:.12s}
@keyframes slEyeIn{0%{opacity:0}12%{opacity:1}70%{opacity:1}100%{opacity:0}}
@keyframes slEyePop{0%{transform:scale(2.4) rotate(-14deg);opacity:0}20%{opacity:1}45%{transform:scale(1) rotate(0)}100%{transform:scale(.92) rotate(6deg);opacity:0}}
@keyframes slEyeRing{0%{transform:scale(.8);opacity:.9}100%{transform:scale(2.6);opacity:0}}
#slEyeEdge{position:fixed;inset:0;z-index:5;pointer-events:none;opacity:0;transition:opacity .6s;box-shadow:inset 0 0 min(14vmin,140px) color-mix(in srgb,var(--eye) 38%,transparent),inset 0 0 min(4vmin,40px) color-mix(in srgb,var(--eye) 22%,transparent)}
#slEyeEdge.on{opacity:1}
@media (prefers-reduced-motion:reduce){#slEyeFx.go,#slEyeFx.go .e,#slEyeFx.go .r{animation-duration:.01s!important}#slEyeFx .e,#slEyeFx .r{display:none}#slEyeEdge{transition:none}}`;
  (document.head || document.documentElement).appendChild(s);
}

let fx = null, edge = null, edgeKey = "";
const seen = { p: null, on: false };
function ensureDom(){
  css();
  if(!fx || !fx.isConnected){ fx = document.createElement("div"); fx.id = "slEyeFx"; fx.innerHTML = `<div class="v"></div><div class="e"></div><div class="r r1"></div><div class="r r2"></div>`; document.body.appendChild(fx); }
  if(!edge || !edge.isConnected){ edge = document.createElement("div"); edge.id = "slEyeEdge"; document.body.appendChild(edge); }
}
const curProfile = () => { const S = W.SL; return (S && ((S.game && S.game.profile) || S.profile)) || null; };

export function burst(eye, on){
  if(W.__slEyePolish === false) return false;
  const V = W.__slSfx, fam = eyeFamily(eye), col = eyeColor(eye);
  try { if(V){ const k = on ? SOUND[fam] : "eyeOff"; if(typeof V[k] === "function") V[k](); } } catch(e){}
  try {
    if(on && typeof document !== "undefined" && document.body){
      ensureDom();
      fx.style.setProperty("--eye", col);
      fx.querySelector(".e").innerHTML = emblem(fam);
      fx.classList.remove("go"); void fx.offsetWidth; fx.classList.add("go");
    }
  } catch(e){}
  try {
    const g = W.SL && W.SL.game, pl = g && g.player;
    if(on && g && g.fx && typeof g.fx.emit === "function" && pl && pl.pos && typeof pl.pos.clone === "function"){
      const c = parseInt(col.slice(1), 16), o = pl.pos.clone(); o.y += 1.7;
      g.fx.emit(o, { n: 36, color: c, color2: 0, speed: 5, life: .6, size: .42 });
      if(typeof g.shake === "function") g.shake(.22);
    }
  } catch(e){}
  return true;
}

// One place that notices eyesOn flipping, whatever flipped it (key press, rf eye module, collapse, admin panel).
// A new profile (load / respawn / slot switch) is only recorded, never celebrated.
export function observe(p){
  try {
    const on = !!(p && p.eyesOn === true);
    if(p !== seen.p){ seen.p = p; seen.on = on; return false; }
    if(on === seen.on) return false;
    seen.on = on;
    if(W.SL && W.SL.playing) burst(pickEye(activeEyes(p)), on);
    return true;
  } catch(e){ return false; }
}

// Edge glow: computes a tiny state key and touches the DOM only when that key changes.
export function syncEdge(){
  try {
    const S = W.SL, p = curProfile();
    const on = W.__slEyePolish !== false && !!(S && S.playing && p && p.eyesOn === true);
    const key = on ? eyeColor(pickEye(activeEyes(p))) : "";
    if(key === edgeKey) return false;
    edgeKey = key;
    if(typeof document === "undefined") return true;
    if(key){ if(!document.body) { edgeKey = ""; return false; } ensureDom(); edge.style.setProperty("--eye", key); edge.classList.add("on"); }
    else if(edge) edge.classList.remove("on");
    return true;
  } catch(e){ return false; }
}

export function hookPowers(){
  try {
    const S = W.SL, pw = S && S.game && S.game.powers;
    if(!pw || typeof pw.action !== "function" || pw.action.__pl) return false;
    const orig = pw.action;
    const wrapped = function(...a){
      const r = orig.apply(this, a);
      try { if(a[0] === "eyes"){ observe(curProfile() || (this && this.p) || null); syncEdge(); } } catch(err){}
      return r;
    };
    wrapped.__pl = 1; wrapped.__plOrig = orig; pw.action = wrapped;
    return true;
  } catch(e){ return false; }
}

/* ---------------------------------------------------------------- boot */
export function tick(){
  if(!W.__slSfxUp && W.__slSfx && W.__slSynth){ try { W.__slSfxUp = upgradeSfx(W.__slSfx, W.__slSynth); } catch(e){ W.__slSfxUp = true; } }
  hookPowers(); observe(curProfile()); syncEdge();
}
export function boot(){
  if(W.__slPolishIv) return W.__slPolishIv;
  const iv = setInterval(() => { try { tick(); } catch(e){} }, 700);
  W.__slPolishIv = iv;
  return iv;
}
export function _reset(){ fx = null; edge = null; edgeKey = ""; seen.p = null; seen.on = false; } // tests only
if(typeof document !== "undefined" && !W.__slPolishNoBoot){ try { boot(); } catch(e){} }
