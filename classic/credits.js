/* Shinobi Legacy: Remastered - Credits page (up20).
   Lazily loaded by game.js (__crOpen) as credits.js?v=<tn>, replacing the old Credits modal.
   open(ctx) -> true when the page opened. ctx = { tn, build, log(), old(), ui(), fallback }.
   The page sits on top of whatever menu opened it and removes itself on close, so Return lands on
   exactly that menu. It reads nothing but the update log copies it is handed and writes no state. */

// ---------- editable data ----------
export const STUDIO = {
  name: "SHINOBI SAGA",
  kind: "INDEPENDENT GAME DEVELOPMENT STUDIO",
  founderLabel: "Founder & Creator",
  founder: "Trae & Co.",
  game: "SHINOBI LEGACY: REMASTERED",
};

// The real team. Change roles here.
export const REAL_TEAM = [
  { name: "Trae", role: "Founder & Creator" },
  { name: "Co.", role: "AI Development Partner (MyCo)" },
  { name: "Fo", role: "Original Developer (AI)" },
  { name: "Tomo", role: "Contributor (AI)" },
];

// Presentation roster (fictional, see CREDITS_NOTE).
export const DEPARTMENTS = [
  ["EXECUTIVE & CREATIVE LEADERSHIP", [
    ["Trae", "Founder, Executive Producer & Creative Director"], ["Adrian Cross", "Game Director"],
    ["Julian Mercer", "Creative Producer"], ["Elias Rowan", "Lead Development Director"], ["Cameron Vale", "Production Manager"]]],
  ["GAME DESIGN DEPARTMENT", [
    ["Mason Cole", "Lead Game Designer"], ["Jordan Blake", "Combat & Gameplay Designer"], ["Avery Bennett", "Progression Systems Designer"],
    ["Nolan Pierce", "Mission & Quest Designer"], ["Kai Morgan", "Character Systems Designer"], ["Rowan Hayes", "World Design"],
    ["Blake Sullivan", "Game Balance Designer"], ["Devon Chase", "Gameplay Mechanics"]]],
  ["ENGINEERING & DEVELOPMENT", [
    ["Ethan Brooks", "Lead Software Engineer"], ["Lucas Reed", "Gameplay Programmer"], ["Miles Carter", "Systems Engineer"],
    ["Caleb Foster", "AI & NPC Programmer"], ["Logan Hayes", "Multiplayer & Networking"], ["Wesley Grant", "Save Systems & Data Persistence"],
    ["Tyler Quinn", "Performance & Optimization"], ["Nathan Ellis", "Technical Development"]]],
  ["WORLD & ENVIRONMENT DESIGN", [
    ["Sora Miyazaki", "Lead Environment Artist"], ["Kenji Watanabe", "World & Village Designer"], ["Akira Sato", "Environment Artist"],
    ["Ren Takahashi", "Landscape Designer"], ["Haru Nakamura", "Interior & Structure Design"], ["Yuki Mori", "World Atmosphere"],
    ["Daichi Kuroda", "Environmental Detailing"]]],
  ["CHARACTER & VISUAL DESIGN", [
    ["Rei Nakamura", "Lead Character Designer"], ["Akio Tanaka", "Character Art Direction"], ["Hana Kobayashi", "Outfit & Armor Design"],
    ["Riku Hayashi", "Clan Visual Design"], ["Emi Fujimoto", "Concept Artist"], ["Shin Arai", "Character Customization"],
    ["Kaito Shimizu", "Creature & Summon Design"]]],
  ["UI/UX & INTERFACE DESIGN", [
    ["Olivia Bennett", "Lead UI/UX Designer"], ["Noah Mitchell", "Interface Design"], ["Sophia Carter", "HUD & Gameplay Interface"],
    ["Mason Wright", "Menu & Navigation Design"], ["Chloe Parker", "Visual Interface Systems"], ["Daniel Hayes", "Interaction Design"]]],
  ["COMBAT, ANIMATION & VISUAL EFFECTS", [
    ["Renji Takeda", "Combat Animation Director"], ["Toshiro Akiyama", "Animation Designer"], ["Daiki Mori", "Melee Animation"],
    ["Yuna Shimizu", "Ability & Jutsu Visual Effects"], ["Haruto Sakamoto", "Transformation Effects"], ["Ryo Fujita", "Cinematic Effects"],
    ["Minato Kagawa", "Impact & Combat Effects"]]],
  ["AUDIO & ATMOSPHERE", [
    ["Kenji Ito", "Audio Direction"], ["Akira Mori", "Sound Design"], ["Yuto Saito", "Combat Audio"],
    ["Mei Tanaka", "Ambient Sound Design"], ["Takumi Endo", "Music & Atmosphere"]]],
  ["QUALITY ASSURANCE & TESTING", [
    ["Gabriel Stone", "QA Lead"], ["Isaac Turner", "Gameplay Testing"], ["Leon Parker", "Combat Testing"],
    ["Vincent Gray", "Systems Testing"], ["Aaron West", "Bug Tracking & Verification"], ["Dominic Price", "Compatibility & Performance Testing"]]],
  ["COMMUNITY & PLAYTESTING", [
    ["Alex Rivera", "Community Management"], ["Skylar James", "Community Feedback"], ["Riley Scott", "Early Playtesting"],
    ["Parker Lewis", "Player Experience Testing"], ["Jamie Taylor", "Community Support"]]],
];

export const SPECIAL_THANKS = {
  title: "SPECIAL THANKS TO",
  lines: [
    "Our early players, testers, supporters, and everyone who contributed feedback, ideas, and inspiration along the way.",
    "To everyone who explored the world before it was finished, reported bugs, tested new systems, and helped Shinobi Legacy continue evolving \u2014 thank you.",
    "Combat effects: VFX from PVFX Foundry by Pixel VFX Studio (CC0).",
    "Particle and smoke textures by Kenney (kenney.nl, CC0).",
    "This world would not be the same without you.",
  ],
};

export const CLOSING = {
  tagline: "ONE WORLD. COUNTLESS SHINOBI.",
  lines: ["Every legend begins somewhere.", "SHINOBI SAGA", "Founder & Creator", "Trae & Co.", "\u00a9 2026 Shinobi Saga Studios"],
  returnLabel: "RETURN TO GAME",
};

// Set to "" (or null) to remove the roster note from the closing.
export const CREDITS_NOTE = "Studio roster names are fictional and used for presentation.";

// ---------- development history (real update log only) ----------
export const MILESTONES = [
  ["early", "Early Development"],
  ["orig", "Original Shinobi Legacy"],
  ["major", "Major Systems Expansion"],
  ["world", "World Expansion"],
  ["combat", "Combat Overhaul"],
  ["rem", "Remastered Development"],
  ["cur", "Current Version"],
];
// Which real entry gives each milestone its one-line summary (falls back to the entry with the most items).
const ANCHORS = { early: "v1.1", orig: "v1.103", major: "v1.116", world: "v1.120.0", combat: "v1.120.11", rem: "v1.123.0" };

export function verParts(v) {
  const m = String(v || "").match(/(\d+)(?:\.(\d+))?(?:\.(\d+))?/);
  return m ? [+m[1], +(m[2] || 0), +(m[3] || 0)] : [0, 0, 0];
}
function verCmp(a, b) { const x = verParts(a), y = verParts(b); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2] || String(a).localeCompare(String(b)); }

// Version ranges follow the real log: v1.1 (first release), v1.101-v1.115 (menu, clans, missions, first multiplayer),
// v1.116-v1.119 (progression overhaul, events, Blocky avatars, tailed beasts), v1.120.0-v1.120.9 (open world),
// v1.120.10-v1.122.x (VFX, bosses fight back, eye abilities), v1.123+ (renamed Remastered), current = live tn.
export function milestoneOf(v, tn) {
  if (tn && v === tn) return "cur";
  const [, mi, pa] = verParts(v);
  if (mi < 100) return "early";
  if (mi <= 115) return "orig";
  if (mi <= 119) return "major";
  if (mi === 120 && pa <= 9) return "world";
  if (mi <= 122) return "combat";
  return "rem";
}

const EMOJI_RE = /[\p{Extended_Pictographic}\p{Emoji_Presentation}\u2190-\u21FF\u2300-\u23FF\u2460-\u24FF\u25A0-\u27BF\u2900-\u297F\u2B00-\u2BFF\u3030\u303D\u3297\u3299\uFE0E\uFE0F\u200D\u20E3]/gu;
export function stripEmoji(s) {
  return String(s == null ? "" : s).replace(EMOJI_RE, "").replace(/\s{2,}/g, " ").replace(/^[\s\u00b7:,\-]+/, "").trim();
}
export function summarize(s, max = 120) {
  let t = stripEmoji(s).split(" \u00b7 ")[0];
  const dot = t.search(/[.!?](\s|$)/);
  if (dot > 12) t = t.slice(0, dot);
  t = t.trim();
  if (t.length > max) { t = t.slice(0, max); t = t.slice(0, Math.max(t.lastIndexOf(" "), max - 20)).replace(/[,:;\s]+$/, "") + "\u2026"; }
  return t;
}
function dateRange(entries) {
  const ds = entries.map(e => ({ d: e.date, t: Date.parse(e.date) })).filter(x => x.d && !isNaN(x.t)).sort((a, b) => a.t - b.t);
  if (!ds.length) return "";
  const a = ds[0].d, b = ds[ds.length - 1].d;
  if (a === b) return a;
  const ya = a.match(/,\s*(\d{4})$/), yb = b.match(/,\s*(\d{4})$/);
  if (ya && yb && ya[1] === yb[1]) return a.replace(/,\s*\d{4}$/, "") + " to " + b;
  return a + " to " + b;
}

/* entries: real log entries (newest first or any order). Duplicates by version keep the first one seen.
   Returns only milestones that have real entries. */
export function groupHistory(entries, tn) {
  const seen = new Set(), list = [];
  for (const e of entries || []) {
    if (!e || !e.v || seen.has(e.v)) continue;
    seen.add(e.v); list.push({ v: String(e.v), date: String(e.date || ""), items: Array.isArray(e.items) ? e.items.map(String) : [] });
  }
  const out = [];
  for (const [key, title] of MILESTONES) {
    const g = list.filter(e => milestoneOf(e.v, tn) === key).sort((a, b) => verCmp(a.v, b.v));
    if (!g.length) continue;
    const anchor = g.find(e => e.v === ANCHORS[key]) || g.slice().sort((a, b) => b.items.length - a.items.length || verCmp(a.v, b.v))[0];
    const first = g[0].v, last = g[g.length - 1].v;
    out.push({
      key, title, count: g.length, versions: g.map(e => e.v), from: first, to: last,
      version: first === last ? first : first + " to " + last,
      date: dateRange(g),
      summary: anchor && anchor.items.length ? summarize(anchor.items[0]) : "",
      anchor: anchor ? anchor.v : "",
    });
  }
  return out;
}

// ---------- page ----------
const CSS = `
#crx{position:fixed;inset:0;z-index:9300;pointer-events:auto;color:#e6e6ea;background:#050405;overflow:hidden;
 font-family:"Segoe UI",system-ui,-apple-system,"Helvetica Neue",Arial,sans-serif;opacity:0;transition:opacity .9s ease;
 -webkit-user-select:none;user-select:none;touch-action:pan-y}
#crx h1,#crx h2,#crx p{text-shadow:none;border:0;background:none;text-transform:none;font-weight:400;padding:0}
#crx.in{opacity:1}#crx.out{opacity:0;transition:opacity .35s ease}
#crx .crxBg{position:absolute;inset:0;background-size:cover;background-position:center 40%;opacity:.42;filter:grayscale(.35) brightness(.55)}
#crx .crxShade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(5,4,6,.92) 0%,rgba(8,6,8,.72) 38%,rgba(8,6,8,.72) 62%,rgba(5,4,6,.94) 100%),radial-gradient(ellipse at 50% 45%,rgba(120,14,26,.10),rgba(0,0,0,0) 60%)}
#crx .crxFx{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
#crx .crxView{position:absolute;inset:0;overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;scrollbar-width:none;opacity:0;transition:opacity 1.6s ease}
#crx .crxView::-webkit-scrollbar{display:none}
#crx.rolling .crxView{opacity:1}
#crx .crxRoll{max-width:760px;margin:0 auto;padding:0 24px;text-align:center}
#crx .crxLead,#crx .crxTail{height:100vh}
#crx .crxTail{height:40vh}
#crx .crxSec{margin:0 auto 150px}
#crx .crxH{font-family:Georgia,"Times New Roman",serif;font-weight:400;font-size:13px;letter-spacing:.42em;color:#c8a0a6;margin:0 0 34px;text-transform:uppercase}
#crx .crxH:after{content:"";display:block;width:56px;height:1px;margin:16px auto 0;background:linear-gradient(90deg,rgba(170,24,40,0),rgba(170,24,40,.85),rgba(170,24,40,0))}
#crx .crxRow{margin:0 0 22px}
#crx .crxRole{display:block;font-size:11px;letter-spacing:.24em;text-transform:uppercase;color:#8f8f98;margin-bottom:5px}
#crx .crxName{display:block;font-family:Georgia,"Times New Roman",serif;font-size:21px;letter-spacing:.06em;color:#f1f1f4}
#crx .crxStudio{padding-top:10px}
#crx .crxStudio .crxEmb{width:112px;height:112px;margin:0 auto 22px}
#crx .crxTitle{font-family:Georgia,"Times New Roman",serif;font-size:40px;letter-spacing:.34em;margin:0 0 10px;padding-left:.34em;
 background:linear-gradient(180deg,#ffffff,#c9cbd2 55%,#8d9099);-webkit-background-clip:text;background-clip:text;color:transparent}
#crx .crxKind{font-size:11px;letter-spacing:.38em;color:#a2a3ab;margin:0 0 30px}
#crx .crxFounder .crxRole{color:#b5505e}
#crx .crxCore{border-top:1px solid rgba(190,40,56,.35);border-bottom:1px solid rgba(190,40,56,.35);padding:44px 0 26px;background:linear-gradient(180deg,rgba(90,10,20,.10),rgba(0,0,0,0))}
#crx .crxCore .crxH{color:#e4c9cc}
#crx .crxCore .crxName{font-size:25px}
#crx .crxCore .crxRole{color:#c9737f;text-transform:none;letter-spacing:.1em;font-size:13px}
#crx .crxCoreNote{font-size:10px;letter-spacing:.3em;color:#7d6f72;margin:4px 0 14px;text-transform:uppercase}
#crx .crxThanks{padding:40px 0}
#crx .crxThanks .crxH{color:#e9e9ee}
#crx .crxThanks p{font-family:Georgia,"Times New Roman",serif;font-style:italic;font-size:17px;line-height:1.75;color:#cfcfd5;max-width:560px;margin:0 auto 18px}
#crx .crxThanks p.crxLast{color:#e7c3c8;font-style:normal;letter-spacing:.06em;margin-top:30px}
#crx .crxHist{text-align:left;max-width:560px;margin:0 auto 150px;border-left:1px solid rgba(200,200,210,.18);padding-left:26px}
#crx .crxHist .crxH{text-align:center;margin-left:-26px}
#crx .crxMs{position:relative;margin:0 0 34px}
#crx .crxMs:before{content:"";position:absolute;left:-30px;top:6px;width:7px;height:7px;border-radius:50%;background:#7a1622;box-shadow:0 0 0 3px rgba(122,22,34,.22)}
#crx .crxMs.cur:before{background:#c62a3c}
#crx .crxMsT{display:block;font-family:Georgia,"Times New Roman",serif;font-size:17px;letter-spacing:.08em;color:#f0f0f3}
#crx .crxMsV{display:block;font-size:11px;letter-spacing:.16em;color:#b06a74;margin:4px 0 6px}
#crx .crxMsS{display:block;font-size:14px;line-height:1.55;color:#a9a9b2}
#crx .crxHistEmpty{font-size:13px;color:#8a8a92}
#crx .crxClose{min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:40px 0}
#crx .crxClose .crxTag{font-family:Georgia,"Times New Roman",serif;font-size:26px;letter-spacing:.3em;color:#f2f2f5;margin:0 0 46px;opacity:0;transition:opacity 2s ease}
#crx .crxClose .crxCl{margin:0 0 12px;opacity:0;transition:opacity 1.8s ease;color:#cdced5}
#crx .crxClose .crxCl0{font-family:Georgia,"Times New Roman",serif;font-style:italic;font-size:18px;margin-bottom:34px}
#crx .crxClose .crxCl1{font-family:Georgia,"Times New Roman",serif;font-size:24px;letter-spacing:.34em;padding-left:.34em;color:#fff}
#crx .crxClose .crxCl2{font-size:11px;letter-spacing:.24em;text-transform:uppercase;color:#b5505e;margin-top:10px}
#crx .crxClose .crxCl3{font-family:Georgia,"Times New Roman",serif;font-size:19px}
#crx .crxClose .crxCl4{font-size:12px;color:#8d8e96;margin-top:26px;letter-spacing:.08em}
#crx .crxNote{font-size:10px;color:#6c6d74;margin-top:6px;letter-spacing:.04em;opacity:0;transition:opacity 1.8s ease}
#crx .crxClose .on{opacity:1}
#crx .crxClose.gone .crxFade{opacity:0;transition:opacity 2.6s ease}
#crx .crxRet{margin-top:44px;opacity:0;pointer-events:none;transition:opacity 1.2s ease}
#crx .crxRet.on{opacity:1;pointer-events:auto}
#crx button.crxBtn{font:inherit;font-size:12px;letter-spacing:.28em;color:#ececf0;background:rgba(10,9,11,.55);border:1px solid rgba(210,210,220,.32);
 border-radius:2px;padding:12px 26px;cursor:pointer;min-height:44px;touch-action:manipulation;transition:border-color .2s,background .2s}
#crx button.crxBtn:hover,#crx button.crxBtn:focus-visible{border-color:rgba(200,40,58,.85);background:rgba(60,8,16,.55);outline:none}
#crx .crxBar{position:absolute;top:calc(12px + env(safe-area-inset-top,0px));right:calc(12px + env(safe-area-inset-right,0px));left:calc(12px + env(safe-area-inset-left,0px));display:flex;justify-content:space-between;gap:10px;z-index:3;pointer-events:none}
#crx .crxBar button{pointer-events:auto;font-size:10px;padding:10px 16px;min-height:40px}
#crx .crxOpen{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;z-index:2;background:#030203;transition:opacity 1.4s ease;cursor:pointer}
#crx .crxOpen.done{opacity:0;pointer-events:none}
#crx .crxLogo{position:relative;width:170px;height:170px;opacity:0;transform:scale(.97);transition:opacity 1.8s ease,transform 3.2s ease;overflow:hidden}
#crx .crxLogo.on{opacity:1;transform:none}
#crx .crxSweep{position:absolute;top:-20%;bottom:-20%;width:42%;left:-60%;background:linear-gradient(100deg,rgba(255,40,60,0),rgba(255,70,90,.28),rgba(255,235,238,.38),rgba(255,70,90,.28),rgba(255,40,60,0));mix-blend-mode:screen;pointer-events:none}
#crx .crxLogo.sweep .crxSweep{left:120%;transition:left 1.9s cubic-bezier(.45,.05,.35,1)}
#crx .crxOName{font-family:Georgia,"Times New Roman",serif;letter-spacing:.42em;padding-left:.42em;font-size:15px;color:#d9dae0;margin-top:22px;opacity:0;transition:opacity 1.6s ease}
#crx .crxOT{font-family:Georgia,"Times New Roman",serif;text-align:center;margin:0;opacity:0;transition:opacity 1.6s ease}
#crx .crxOT1{font-size:12px;letter-spacing:.5em;padding-left:.5em;color:#a7a8b0;margin-top:46px}
#crx .crxOT2{font-size:30px;letter-spacing:.24em;padding-left:.24em;margin-top:16px;background:linear-gradient(180deg,#fff,#b9bbc3);-webkit-background-clip:text;background-clip:text;color:transparent}
#crx .crxOpen .on{opacity:1}
#crx .crxHint{position:absolute;bottom:calc(14px + env(safe-area-inset-bottom,0px));left:0;right:0;text-align:center;font-size:10px;letter-spacing:.24em;color:#6f7077;z-index:3;pointer-events:none}
#crx.crxMob .crxRoll{padding:0 18px}
#crx.crxMob .crxTitle{font-size:27px;letter-spacing:.22em;padding-left:.22em}
#crx.crxMob .crxName{font-size:18px}
#crx.crxMob .crxCore .crxName{font-size:21px}
#crx.crxMob .crxSec{margin-bottom:110px}
#crx.crxMob .crxOT2{font-size:20px}
#crx.crxMob .crxLogo{width:130px;height:130px}
#crx.crxMob .crxClose .crxTag{font-size:18px;letter-spacing:.2em}
#crx.crxMob .crxClose .crxCl1{font-size:19px}
#crx.crxRm,#crx.crxRm *{transition:none!important;animation:none!important}
`;

let EMB_N = 0;
function emblemSvg() {
  const k = "crxE" + (++EMB_N);
  // Original emblem: silver ring, a four-blade seal crossed by a single vertical blade, crimson core.
  return `<svg viewBox="0 0 200 200" width="100%" height="100%" aria-hidden="true" focusable="false">
<defs><linearGradient id="${k}s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#c3c6ce"/><stop offset=".7" stop-color="#7f838d"/><stop offset="1" stop-color="#d8dae0"/></linearGradient>
<radialGradient id="${k}r" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ff3a4e" stop-opacity=".55"/><stop offset="1" stop-color="#7a0010" stop-opacity="0"/></radialGradient></defs>
<circle cx="100" cy="100" r="70" fill="url(#${k}r)"/>
<circle cx="100" cy="100" r="88" fill="none" stroke="url(#${k}s)" stroke-width="2.4"/>
<circle cx="100" cy="100" r="80" fill="none" stroke="url(#${k}s)" stroke-width=".8" opacity=".6"/>
<g fill="url(#${k}s)"><path d="M100 30 L110 90 L100 100 L90 90 Z"/><path d="M170 100 L110 110 L100 100 L110 90 Z" opacity=".85"/><path d="M100 170 L90 110 L100 100 L110 110 Z"/><path d="M30 100 L90 90 L100 100 L90 110 Z" opacity=".85"/></g>
<g fill="none" stroke="url(#${k}s)" stroke-width="1.2" opacity=".55" transform="rotate(45 100 100)"><rect x="62" y="62" width="76" height="76"/></g>
<path d="M100 14 L104 26 L104 174 L100 186 L96 174 L96 26 Z" fill="url(#${k}s)"/>
<rect x="86" y="140" width="28" height="4" fill="url(#${k}s)"/>
<circle cx="100" cy="100" r="9" fill="#0b0708" stroke="url(#${k}s)" stroke-width="1.6"/>
<circle cx="100" cy="100" r="4.2" fill="#c41e33"/>
</svg>`;
}

let S = null; // the one open page

function mk(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
function row(name, role, cls) {
  const r = mk("div", "crxRow" + (cls ? " " + cls : ""));
  r.append(mk("span", "crxRole", role), mk("span", "crxName", name));
  return r;
}
function mm(q) { try { return !!(window.matchMedia && window.matchMedia(q).matches); } catch (e) { return false; } }

export function isOpen() { return !!S; }

export function open(ctx) {
  try {
    if (S) close();
    return build(ctx || {});
  } catch (e) {
    try { console.warn("credits:", e); } catch (e2) {}
    try { teardown(); } catch (e3) {}
    return false;
  }
}

function build(ctx) {
  const st = S = {
    ctx, timers: new Set(), ls: [], raf: 0, phase: "opening", closed: false,
    reduced: mm("(prefers-reduced-motion: reduce)"),
    mobile: mm("(max-width: 700px)") || mm("(pointer: coarse)") || (typeof innerWidth === "number" && innerWidth > 0 && innerWidth <= 700),
    prevFocus: document.activeElement || null,
    pos: 0, pauseUntil: 0, hover: false, drag: null, last: 0,
  };
  const later = (fn, ms) => { const id = setTimeout(() => { st.timers.delete(id); if (S === st) safe(fn); }, ms); st.timers.add(id); return id; };
  const on = (t, ev, fn, opt) => { t.addEventListener(ev, fn, opt); st.ls.push([t, ev, fn, opt]); };
  st.later = later;

  if (!document.getElementById("crxCss")) { const css = mk("style"); css.id = "crxCss"; css.textContent = CSS; document.head.append(css); st.css = css; }

  const root = st.root = mk("div", "crx" + (st.mobile ? " crxMob" : "") + (st.reduced ? " crxRm" : ""));
  root.id = "crx";
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-label", "Credits");

  const bg = mk("div", "crxBg");
  try { bg.style.backgroundImage = "url(" + new URL("menu_bg.webp", import.meta.url).href + ")"; } catch (e) {}
  root.append(bg, mk("div", "crxShade"));

  // particles: one small canvas, light counts, off with reduced motion
  const nP = st.reduced ? 0 : st.mobile ? 8 : 24;
  if (nP > 0) {
    const cv = st.cv = mk("canvas", "crxFx");
    root.append(cv);
    try { st.g = cv.getContext && cv.getContext("2d"); } catch (e) { st.g = null; }
    st.parts = Array.from({ length: nP }, () => ({ x: Math.random(), y: Math.random(), s: .3 + Math.random() * .7, r: .6 + Math.random() * 1.4, c: Math.random() < .7 }));
  }

  // scrolling roll
  const view = st.view = mk("div", "crxView");
  const roll = st.roll = mk("div", "crxRoll");
  view.append(roll);
  roll.append(mk("div", "crxLead"));

  const studio = mk("section", "crxSec crxStudio");
  const emb = mk("div", "crxEmb"); emb.innerHTML = emblemSvg();
  studio.append(emb, mk("h1", "crxTitle", STUDIO.name), mk("p", "crxKind", STUDIO.kind), row(STUDIO.founder, STUDIO.founderLabel, "crxFounder"));
  roll.append(studio);

  const core = mk("section", "crxSec crxCore");
  core.setAttribute("data-sec", "core");
  core.append(mk("h2", "crxH", "CORE TEAM"), mk("p", "crxCoreNote", "The people and partners who build the game"));
  for (const p of REAL_TEAM) core.append(row(p.name, p.role, "crxReal"));
  roll.append(core);

  for (const [title, people] of DEPARTMENTS) {
    const sec = mk("section", "crxSec crxDept");
    sec.setAttribute("data-dept", title);
    sec.append(mk("h2", "crxH", title));
    for (const [n, r] of people) sec.append(row(n, r));
    roll.append(sec);
  }

  const th = mk("section", "crxSec crxThanks");
  th.append(mk("h2", "crxH", SPECIAL_THANKS.title));
  SPECIAL_THANKS.lines.forEach((t, i) => th.append(mk("p", i === SPECIAL_THANKS.lines.length - 1 ? "crxLast" : "", t)));
  roll.append(th);

  const hist = st.hist = mk("section", "crxHist");
  roll.append(hist);
  renderHistory(st, safeList(() => ctx.log && ctx.log()));

  const cl = st.closeSec = mk("section", "crxClose");
  const tag = mk("p", "crxTag crxFade", CLOSING.tagline);
  cl.append(tag);
  st.clLines = CLOSING.lines.map((t, i) => { const p = mk("p", "crxCl crxFade crxCl" + i, t); cl.append(p); return p; });
  if (CREDITS_NOTE) { st.note = mk("p", "crxNote crxFade", CREDITS_NOTE); cl.append(st.note); }
  const ret = st.ret = mk("button", "crxBtn crxRet", CLOSING.returnLabel);
  ret.type = "button";
  ret.setAttribute("data-act", "return");
  cl.append(ret);
  st.tag = tag;
  roll.append(cl, mk("div", "crxTail"));
  root.append(view);

  // opening
  const op = st.openEl = mk("div", "crxOpen");
  const logo = mk("div", "crxLogo");
  const lg = mk("div", "crxLogoSvg"); lg.innerHTML = emblemSvg();
  logo.append(lg, mk("div", "crxSweep"));
  const oname = mk("div", "crxOName", STUDIO.name);
  const ot1 = mk("p", "crxOT crxOT1", "SHINOBI SAGA PRESENTS");
  const ot2 = mk("p", "crxOT crxOT2", STUDIO.game);
  op.append(logo, oname, ot1, ot2);
  root.append(op);
  st.logo = logo;

  // top bar
  const bar = mk("div", "crxBar");
  const back = st.back = mk("button", "crxBtn crxBack", "RETURN"); back.type = "button"; back.setAttribute("aria-label", "Return"); back.setAttribute("data-act", "return");
  const skip = st.skip = mk("button", "crxBtn crxSkip", "SKIP"); skip.type = "button"; skip.setAttribute("data-act", "skip");
  bar.append(back, skip);
  root.append(bar);
  if (st.reduced) root.append(mk("div", "crxHint", "SCROLL TO READ"));

  document.body.append(root);

  // events
  const click = fn => e => { try { e && e.stopPropagation && e.stopPropagation(); } catch (x) {} sound(); safe(fn); };
  on(back, "click", click(close));
  on(ret, "click", click(close));
  on(skip, "click", click(skipToEnd));
  on(op, "click", () => safe(endOpening));
  on(window, "keydown", e => {
    if (S !== st) return;
    if (e.key === "Escape" || e.code === "Escape") { try { e.preventDefault(); e.stopImmediatePropagation(); } catch (x) {} safe(close); }
  }, true);
  on(document, "visibilitychange", () => { if (!document.hidden && S === st) { st.last = 0; kick(); } });
  const pause = ms => { st.pauseUntil = now() + ms; };
  on(view, "wheel", () => pause(2500), { passive: true });
  on(view, "touchstart", () => pause(3000), { passive: true });
  on(view, "pointerdown", e => {
    pause(3000);
    if (e.pointerType === "mouse" && e.button === 0) st.drag = { y: e.clientY, top: view.scrollTop };
  });
  on(view, "pointermove", e => {
    if (e.pointerType === "mouse") { st.hover = true; pause(1500); }
    if (st.drag) { view.scrollTop = st.drag.top - (e.clientY - st.drag.y); st.pos = view.scrollTop; pause(3000); }
  });
  on(window, "pointerup", () => { st.drag = null; });
  on(view, "pointerleave", () => { st.hover = false; st.drag = null; st.pauseUntil = 0; });
  on(view, "keydown", () => pause(3000));

  // sequence
  later(() => root.classList.add("in"), 20);
  try { skip.focus && skip.focus(); } catch (e) {}
  if (st.reduced) {
    logo.classList.add("on"); oname.classList.add("on"); ot1.classList.add("on"); ot2.classList.add("on");
    later(endOpening, 1200);
  } else {
    later(() => logo.classList.add("on"), 300);
    later(() => logo.classList.add("sweep"), 1100);
    later(() => oname.classList.add("on"), 1500);
    later(() => ot1.classList.add("on"), 3000);
    later(() => ot2.classList.add("on"), 4300);
    later(endOpening, 6900);
  }

  // the rest of the real log (ulog30 OLD_LOG) arrives lazily
  try {
    const p = ctx.old && ctx.old();
    if (p && p.then) p.then(old => { if (S === st) safe(() => renderHistory(st, safeList(() => ctx.log && ctx.log()).concat(safeList(() => old)))); }, () => {});
  } catch (e) {}

  kick();
  return true;
}

function safeList(f) { try { const v = f(); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
function safe(fn) { try { fn(); } catch (e) { try { console.warn("credits:", e); } catch (x) {} } }
function now() { return typeof performance !== "undefined" && performance.now ? performance.now() : Date.now(); }
function sound() { try { S && S.ctx.ui && S.ctx.ui(); } catch (e) {} }

function renderHistory(st, entries) {
  const tn = st.ctx.tn || "";
  const groups = groupHistory(entries, tn);
  st.groups = groups;
  const h = st.hist;
  h.textContent = "";
  h.append(mk("h2", "crxH", "DEVELOPMENT HISTORY"));
  if (!groups.length) { h.append(mk("p", "crxHistEmpty", tn ? "Current version " + tn : "")); return; }
  if (!groups.some(g => g.key === "cur") && tn) groups.push({ key: "cur", title: "Current Version", version: tn, date: "", summary: "", versions: [] });
  for (const g of groups) {
    const ms = mk("div", "crxMs " + g.key);
    ms.setAttribute("data-ms", g.key);
    let ver = g.version;
    if (g.key === "cur" && st.ctx.build) ver += " \u00b7 build " + st.ctx.build;
    ms.append(mk("span", "crxMsT", g.title), mk("span", "crxMsV", g.date ? ver + " \u00b7 " + g.date : ver));
    if (g.summary) ms.append(mk("span", "crxMsS", g.summary));
    h.append(ms);
  }
}

function endOpening() {
  const st = S; if (!st || st.phase !== "opening") return;
  st.phase = "roll";
  st.openEl.classList.add("done");
  st.root.classList.add("rolling");
  st.later(() => { if (st.openEl && st.openEl.parentNode) st.openEl.remove(); }, 1500);
  if (st.reduced) { st.pauseUntil = Infinity; }
  st.last = 0;
  kick();
}

export function skipToEnd() {
  const st = S; if (!st) return;
  if (st.phase === "opening") endOpening();
  try { st.view.scrollTop = st.closeSec.offsetTop || st.roll.scrollHeight || 0; st.pos = st.view.scrollTop; } catch (e) {}
  startClosing();
}

function startClosing() {
  const st = S; if (!st || st.phase === "closing" || st.phase === "end") return;
  st.phase = "closing";
  st.glide = true; kick();
  const L = st.later;
  if (st.reduced) {
    st.tag.classList.add("on"); st.clLines.forEach(p => p.classList.add("on")); st.note && st.note.classList.add("on");
    st.phase = "end"; st.ret.classList.add("on");
    return;
  }
  st.tag.classList.add("on");
  st.clLines.forEach((p, i) => L(() => p.classList.add("on"), 2200 + i * 900));
  const after = 2200 + st.clLines.length * 900;
  if (st.note) L(() => st.note.classList.add("on"), after);
  L(() => { st.closeSec.classList.add("gone"); }, after + 3200);
  L(() => { st.phase = "end"; st.ret.classList.add("on"); try { st.ret.focus && st.ret.focus(); } catch (e) {} }, after + 4400);
}

function kick() { const st = S; if (st && !st.raf && !st.closed) st.raf = requestAnimationFrame(tick); }

function tick(t) {
  const st = S; if (!st) return;
  st.raf = 0;
  if (typeof document !== "undefined" && document.hidden) return; // resumes on visibilitychange
  const dt = st.last ? Math.min(.05, (t - st.last) / 1000) : 0;
  st.last = t;
  try {
    if (st.g && st.cv) drawParts(st, dt, t);
    if (st.phase === "roll") {
      const v = st.view, vh = v.clientHeight || 0;
      if (now() < st.pauseUntil || st.hover) st.pos = v.scrollTop;
      else { st.pos += dt * (st.mobile ? 34 : 40); v.scrollTop = st.pos; }
      const top = st.closeSec.offsetTop || 0;
      if (vh && top && v.scrollTop + vh * .55 >= top) startClosing();
    } else if (st.phase === "closing" || st.phase === "end") {
      // glide the last bit so the closing sits centred, unless the user is holding or scrolling
      const v = st.view, top = st.closeSec.offsetTop || 0;
      if (!st.reduced && top && v.scrollTop < top && !(now() < st.pauseUntil || st.hover)) { st.pos = Math.min(top, Math.max(st.pos, v.scrollTop) + dt * 60); v.scrollTop = st.pos; st.glide = v.scrollTop < top; }
      else st.glide = false;
    }
  } catch (e) { try { console.warn("credits:", e); } catch (x) {} }
  if (st.phase === "roll" || st.glide || st.g) st.raf = requestAnimationFrame(tick);
}

function drawParts(st, dt, t) {
  const cv = st.cv, g = st.g, w = st.root.clientWidth || 0, h = st.root.clientHeight || 0;
  if (!w || !h) return;
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  g.clearRect(0, 0, w, h);
  for (const p of st.parts) {
    p.y -= dt * .018 * p.s;
    if (p.y < -.03) { p.y = 1.03; p.x = Math.random(); }
    g.fillStyle = p.c ? "rgba(200,40,58," + (.18 + .25 * p.s).toFixed(2) + ")" : "rgba(220,222,230," + (.12 + .18 * p.s).toFixed(2) + ")";
    g.beginPath();
    g.arc(p.x * w + Math.sin(t / 1400 + p.r * 3) * 6, p.y * h, p.r, 0, 6.283);
    g.fill();
  }
}

export function close() {
  const st = S; if (!st) return;
  teardown();
  try { const f = st.prevFocus; if (f && f.isConnected && f.focus) f.focus(); } catch (e) {}
}

function teardown() {
  const st = S; if (!st) return;
  S = null;
  st.closed = true;
  try { if (st.raf) cancelAnimationFrame(st.raf); } catch (e) {}
  st.raf = 0;
  for (const id of st.timers) { try { clearTimeout(id); } catch (e) {} }
  st.timers.clear();
  for (const [t, ev, fn, opt] of st.ls) { try { t.removeEventListener(ev, fn, opt); } catch (e) {} }
  st.ls.length = 0;
  try { if (st.cv) { st.cv.width = 0; st.cv.height = 0; } } catch (e) {}
  st.g = null; st.parts = null;
  try { st.root && st.root.remove(); } catch (e) {}
  try { const css = document.getElementById("crxCss"); css && css.remove(); } catch (e) {}
}

// test hook: read-only view of the open page's state
export function _state() { const st = S; return st ? { phase: st.phase, reduced: st.reduced, mobile: st.mobile, particles: st.parts ? st.parts.length : 0, timers: st.timers.size, listeners: st.ls.length, raf: !!st.raf, groups: st.groups } : null; }
