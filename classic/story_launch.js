/* story_launch.js (up63) - Shinobi Legacy: Remastered, Story Mode launch plumbing.
   1. Main menu: a "STORY MODE · COMING SOON" card (bottom right, under the Update Log, above the online chip) with
      a red-moon accent while Story Mode is locked; "STORY MODE · OUT NOW" with a Play button once released.
   2. PLAY chooser: a click on #btnPlay (mouse, touch, Enter on the focused button) opens a small modal:
      Main World (re-clicks the real PLAY button, so the old path runs unchanged) or Story Mode (locked: coming soon
      + sneak peek; released: New Story / Continue through window.SLStory).
      Skipped entirely (old PLAY, untouched) in the Bleach / Soul Society world and when window.__slStoryChooser === false.
   3. Release switch: storyLive from /api/status. game.js's own 10 s status poll hands each status to
      window.__slStoryStatus (one edit); when that hook is quiet for 55 s this module polls /api/status itself, and
      again on focus. No answer from the server = locked. window.__slStoryForce = true unlocks locally for testing.
   4. Sneak peek: a ~58 s skippable Canvas 2D teaser with subtitles, browser voices and a small WebAudio score.
      Plays from the card / chooser / Settings, once automatically (first menu visit after this update, unless
      Settings > intro is off), and when the owner broadcasts it (WebSocket {t:"teaser"} via slnet.js, or the
      teaserAt stamp in /api/status within 2 min). In game the main loop is paused (app.introActive, the same pause
      the intro uses) and the player gets a few seconds of invulnerability afterwards; in a fight it waits.
   5. Owner panel: ownerCards() builds the "Story Launch" card for owner.js (Server > Story Launch).
   Nothing here reads or writes the Main World save. localStorage keys used: sl_story_teaser_seen, sl_story_teaser_bc. */
export const VERSION = "sl63.1";
const W = typeof window !== "undefined" ? window : globalThis;
const doc = () => W.document || globalThis.document;
const now = () => (globalThis.performance && performance.now ? performance.now() : Date.now());
const wall = () => Date.now();
const LS_SEEN = "sl_story_teaser_seen", LS_BC = "sl_story_teaser_bc";
const lsGet = k => { try { return (W.localStorage || globalThis.localStorage).getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { (W.localStorage || globalThis.localStorage).setItem(k, v); } catch (e) {} };
const q = s => { try { return doc().querySelector(s); } catch (e) { return null; } };
const SL = () => W.SL || null;
const qm = id => { const m = q("#mainMenu"); try { return m ? m.querySelector("#" + id) : null; } catch (e) { return null; } };

export const TEXT = {
  title: "THE LIVING SHINOBI CHRONICLES",
  soon: "STORY MODE · COMING SOON",
  out: "STORY MODE · OUT NOW",
  tagline: "Live a whole shinobi life, from your first breath to the Great War.",
  bullets: ["Start at birth", "Choose your origin", "Grow up through the Academy", "Form a squad with your sensei", "Live through the great eras, up to the Great War"],
  fresh: "Fresh start · separate save",
  notice: "Story Mode is a fresh start. Nothing from the Main World carries over. Your story saves when you quit."
};

/* ------------------------------------------------------------------ state */
export const S = { pendingBc: null, live: false, ann: "", status: null, hookAt: 0, fetchAt: 0, focusAt: 0, bypass: false, picker: null, teaser: null, timers: [], started: false, listeners: [] };
export const isLive = () => W.__slStoryForce === true || S.live === true;
const ownerUnlocked = () => { try { const a = W.SLOwnerAuth; return !!(a && a.unlocked && a.unlocked()); } catch (e) { return false; } };

export function applyStatus(s) {
  if (!s || typeof s !== "object") return;
  S.status = s;
  const live = s.storyLive === true, ann = typeof s.storyAnn === "string" ? s.storyAnn.slice(0, 140) : "";
  const changed = live !== S.live || ann !== S.ann;
  S.live = live; S.ann = ann;
  if (changed) refresh();
  if (typeof s.teaserAt === "number" && s.teaserAt > 0) {
    const age = (typeof s.now === "number" ? s.now : wall()) - s.teaserAt;
    if (age >= -60000 && age <= 120000) broadcastPlay(s.teaserAt);
  }
}
export function fetchStatus() {
  S.fetchAt = wall();
  const f = W.fetch || globalThis.fetch;
  if (typeof f !== "function") return Promise.resolve(null);
  let to = null, c = null;
  try { c = typeof AbortController === "function" ? new AbortController() : null; } catch (e) { c = null; }
  if (c) to = setTimeout(() => { try { c.abort(); } catch (e) {} }, 4000);
  let p; try { p = Promise.resolve(f.call(W, "/api/status?x=" + wall(), c ? { cache: "no-store", signal: c.signal } : { cache: "no-store" })); } catch (e) { p = Promise.reject(e); }
  return p.then(r => r && r.json ? r.json() : null).then(j => { to && clearTimeout(to); applyStatus(j); return j; })
    .catch(() => { to && clearTimeout(to); return null; });
}
function hook(s) { S.hookAt = wall(); applyStatus(s); }
function pollTick() { if (wall() - Math.max(S.hookAt, S.fetchAt) >= 55000) fetchStatus(); }
function onFocus() { const d = doc(); if (d && d.visibilityState === "hidden") return; if (wall() - S.focusAt < 5000) return; S.focusAt = wall(); fetchStatus(); }

/* ------------------------------------------------------------------ where are we */
export function inBleach() {
  try { const d = doc(); if (d.body && d.body.classList && d.body.classList.contains("bwOn")) return true; } catch (e) {}
  try { const s = SL(); if (s && s.bw && s.bw.active) return true; } catch (e) {}
  if (qm("bwm")) return true;
  const w = qm("btnWorld"); if (w && /Bleach/.test(w.textContent || "")) return true;
  return false;
}
const menuUp = () => { const m = q("#mainMenu"); const s = SL(); return !!m && !(s && s.playing); };
const shutDown = () => { const s = S.status || W.__slServer; return !!(s && s.shutdown && !W.__slOwnerPass); };

/* ------------------------------------------------------------------ styles */
const CSS = `
#slStoryCard{position:absolute;z-index:5;right:calc(16px + env(safe-area-inset-right));bottom:calc(54px + env(safe-area-inset-bottom));width:clamp(230px,22vw,330px);max-height:calc(34vh - 76px);min-height:0;overflow:hidden;box-sizing:border-box;padding:.6rem .85rem .7rem;border:1px solid rgba(255,96,96,.55);border-radius:4px;clip-path:polygon(12px 0,100% 0,100% calc(100% - 12px),calc(100% - 12px) 100%,0 100%,0 12px);background:linear-gradient(160deg,rgba(40,8,14,.86),rgba(9,10,22,.82) 60%);box-shadow:0 6px 24px #00000080,0 0 26px rgba(220,40,50,.22);color:#f3ede2;font-family:"Trebuchet MS","Segoe UI",system-ui,sans-serif;pointer-events:auto;display:flex;flex-direction:column;gap:.3rem}
#slStoryCard>*{flex-shrink:0}#slStoryCard>ul{flex-shrink:1}
#slStoryCard .sscTag{display:flex;align-items:center;gap:.45em;font:900 clamp(.56rem,1.35vh,.7rem)/1 system-ui,sans-serif;letter-spacing:.2em;color:#ff7a7a}
#slStoryCard .sscTag i{width:.75em;height:.75em;border-radius:50%;background:radial-gradient(circle at 40% 40%,#ff9a8a,#c3121f 70%);box-shadow:0 0 8px #ff3040}
#slStoryCard.live .sscTag{color:#7dffa0}#slStoryCard.live .sscTag i{background:radial-gradient(circle,#c8ffd6,#2a9d4a 70%);box-shadow:0 0 8px #4cff8a}
#slStoryCard h4{margin:0;font:italic 900 clamp(.82rem,2.1vh,1.08rem)/1.12 "Trebuchet MS","Segoe UI",sans-serif;letter-spacing:.06em;color:#ffdf94;text-shadow:0 0 12px rgba(255,80,60,.35)}
#slStoryCard p{margin:0;font-size:clamp(.58rem,1.4vh,.74rem);line-height:1.3;color:#e2dbe9}
#slStoryCard ul{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:.12rem;overflow:hidden;min-height:0}
#slStoryCard li{position:relative;padding-left:1em;font-size:clamp(.56rem,1.3vh,.7rem);line-height:1.25;color:#cfd3ef}
#slStoryCard li:before{content:"◆";position:absolute;left:0;top:.08em;font-size:.65em;color:#ff5a5a}
#slStoryCard .sscFresh{font-size:clamp(.54rem,1.25vh,.66rem);font-weight:800;letter-spacing:.06em;color:#9fa6d6}
#slStoryCard .sscAnn{font-weight:800;color:#7dffa0}
#slStoryCard .sscRow{display:flex;gap:.4rem;flex-wrap:wrap;margin-top:.15rem}
#slStoryCard button,#slStoryPick button,#slStoryTeaser button{cursor:pointer;font:800 clamp(.6rem,1.45vh,.78rem)/1 "Segoe UI",system-ui,sans-serif;letter-spacing:.06em;border-radius:8px;padding:.5em .85em;border:1px solid rgba(255,223,148,.6);background:rgba(10,10,22,.7);color:#ffdf94}
#slStoryCard button:hover,#slStoryPick button:hover{border-color:#ffdf94;box-shadow:0 0 14px rgba(255,200,90,.35)}
#slStoryCard button.go,#slStoryPick button.go{color:#2a1704;border-color:#ffe7a8;background:linear-gradient(180deg,#ffe49a,#e9b44c 55%,#b97d22)}
@media(max-height:620px){#slStoryCard ul{display:none}}
@media(max-height:520px) and (orientation:landscape){#slStoryCard{bottom:calc(40px + env(safe-area-inset-bottom));width:clamp(190px,25vw,260px);padding:.35rem .6rem .45rem;gap:.2rem;max-height:none}#slStoryCard p,#slStoryCard .sscFresh{display:none}}
@media(orientation:portrait) and (max-width:700px){#slStoryCard{right:calc(10px + env(safe-area-inset-right));top:calc(170px + env(safe-area-inset-top));bottom:auto;width:min(48vw,210px);padding:.4rem .55rem .5rem;gap:.2rem;max-height:none}#slStoryCard ul,#slStoryCard .sscFresh{display:none}#slStoryCard p{font-size:.6rem}}
body.classicMenu #slStoryCard{bottom:calc(64px + env(safe-area-inset-bottom))}
#slStoryMoon{position:absolute;z-index:1;pointer-events:none;left:62%;top:7%;width:clamp(70px,13vmin,160px);height:clamp(70px,13vmin,160px);border-radius:50%;background:radial-gradient(circle at 42% 40%,rgba(255,150,130,.55),rgba(200,24,36,.42) 55%,rgba(200,24,36,0) 72%);box-shadow:0 0 80px 30px rgba(190,20,30,.18);mix-blend-mode:screen;animation:slsMoon 6s ease-in-out infinite}
@keyframes slsMoon{0%,100%{opacity:.75}50%{opacity:1}}
@media(prefers-reduced-motion:reduce){#slStoryMoon{animation:none}}
#slStoryPick{position:fixed;inset:0;z-index:9000;display:flex;align-items:center;justify-content:center;padding:14px;background:rgba(4,4,10,.72);pointer-events:auto;font-family:"Trebuchet MS","Segoe UI",system-ui,sans-serif;color:#f3ede2}
#slStoryPick .sspCard{position:relative;width:min(640px,100%);max-height:100%;overflow:auto;box-sizing:border-box;padding:1rem 1.1rem 1.05rem;border:1px solid rgba(233,192,106,.55);border-radius:6px;background:linear-gradient(170deg,#141626f0,#0a0b16f5);box-shadow:0 14px 50px #000c}
#slStoryPick h2{margin:0 0 .7rem;font:italic 900 clamp(1rem,3vh,1.4rem)/1.1 "Trebuchet MS",sans-serif;letter-spacing:.12em;color:#ffdf94;text-align:center}
#slStoryPick .sspX{position:absolute;top:.5rem;right:.55rem;padding:.25em .55em;font-size:1rem}
#slStoryPick .sspTiles{display:grid;grid-template-columns:1fr 1fr;gap:.7rem}
@media(max-width:520px){#slStoryPick .sspTiles{grid-template-columns:1fr}}
#slStoryPick .sspTile{display:flex;flex-direction:column;gap:.35rem;min-height:9.5rem;padding:.8rem .85rem;border-radius:8px;border:1px solid rgba(233,192,106,.4);background:rgba(255,255,255,.035)}
#slStoryPick .sspTile.story{border-color:rgba(255,96,96,.5);background:linear-gradient(160deg,rgba(60,10,18,.55),rgba(255,255,255,.02))}
#slStoryPick .sspTile b{font:italic 900 clamp(.95rem,2.6vh,1.2rem)/1.1 "Trebuchet MS",sans-serif;letter-spacing:.1em}
#slStoryPick .sspTile small{color:#cfd3ef;font-size:.74rem;line-height:1.3}
#slStoryPick .sspTile .sspBadge{align-self:flex-start;font:900 .6rem/1 system-ui,sans-serif;letter-spacing:.18em;color:#ff7a7a;border:1px solid rgba(255,96,96,.6);border-radius:99px;padding:.3em .7em}
#slStoryPick .sspTile.story.live .sspBadge{color:#7dffa0;border-color:rgba(125,255,160,.6)}
#slStoryPick .sspTile .sspBtns{margin-top:auto;display:flex;gap:.4rem;flex-wrap:wrap}
#slStoryPick .sspTile button{font-size:.8rem;padding:.6em 1em}
#slStoryPick button.big{flex:1;min-height:2.6rem;font-size:.95rem}
#slStoryPick button:disabled{opacity:.45;cursor:default;box-shadow:none}
#slStoryPick .sspNote{margin:.75rem 0 0;font-size:.74rem;line-height:1.35;color:#d8d2e6;text-align:center}
#slStoryPick .sspMsg{min-height:1em;margin-top:.4rem;font-size:.74rem;font-weight:700;color:#ffb3b3;text-align:center}
#slStoryTeaser{position:fixed;inset:0;z-index:99990;background:#000;pointer-events:auto;overflow:hidden;font-family:"Trebuchet MS","Segoe UI",system-ui,sans-serif;user-select:none;-webkit-user-select:none}
#slStoryTeaser canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
#slStoryTeaser .sstSub{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(9vh + env(safe-area-inset-bottom));width:min(880px,92vw);text-align:center;color:#fff;font-size:clamp(14px,2.6vmin,22px);line-height:1.35;font-weight:700;text-shadow:0 2px 6px #000,0 0 2px #000;opacity:0;transition:opacity .25s}
#slStoryTeaser .sstSub.on{opacity:1}
#slStoryTeaser .sstSub em{display:block;font-style:normal;font-size:.68em;letter-spacing:.18em;color:#ffcf7a;margin-bottom:.15em}
#slStoryTeaser .sstSkip{position:absolute;right:calc(14px + env(safe-area-inset-right));bottom:calc(14px + env(safe-area-inset-bottom));opacity:.75}
#slStoryTeaser .sstSnd{position:absolute;left:calc(14px + env(safe-area-inset-left));bottom:calc(14px + env(safe-area-inset-bottom));opacity:.85}
`;
function ensureCss() {
  const d = doc(); if (!d || d.getElementById("slStoryCss")) return;
  const st = d.createElement("style"); st.id = "slStoryCss"; st.textContent = CSS; (d.head || d.body).appendChild(st);
}
function el(tag, attrs, ...kids) {
  const e = doc().createElement(tag);
  for (const k in attrs || {}) { const v = attrs[k]; if (v == null || v === false) continue; if (k === "onclick") e.addEventListener("click", v); else if (k === "class") e.className = v; else if (k === "text") e.textContent = v; else if (k === "disabled") { e.disabled = true; e.setAttribute("disabled", ""); } else e.setAttribute(k, v === true ? "" : String(v)); }
  for (const c of kids) if (c != null && c !== false) e.append(c);
  return e;
}
const uiSfx = () => { try { const s = SL(); s && s.sfx && s.sfx.ui && s.sfx.ui(); } catch (e) {} };

/* ------------------------------------------------------------------ menu card + moon */
export function decorate() {
  const m = q("#mainMenu"); const d = doc();
  const card = d && d.getElementById("slStoryCard"), moon = d && d.getElementById("slStoryMoon");
  if (!m || inBleach()) { card && card.remove(); moon && moon.remove(); return; }
  ensureCss();
  const live = isLive();
  if (!card || card.parentNode !== m || card.getAttribute("data-live") !== String(live) || card.getAttribute("data-ann") !== S.ann) { card && card.remove(); m.append(buildCard(live)); }
  if (!live && (!moon || moon.parentNode !== m)) { moon && moon.remove(); m.append(el("div", { id: "slStoryMoon", "aria-hidden": "true" })); }
  if (live && moon) moon.remove();
}
function buildCard(live) {
  const c = el("aside", { id: "slStoryCard", class: live ? "live" : "soon", "aria-label": "Story Mode" },
    el("div", { class: "sscTag" }, el("i"), live ? TEXT.out : TEXT.soon),
    el("h4", { text: TEXT.title }),
    live && S.ann ? el("p", { class: "sscAnn", text: S.ann }) : el("p", { text: TEXT.tagline }),
    live ? null : el("ul", {}, ...TEXT.bullets.map(b => el("li", { text: b }))),
    el("div", { class: "sscFresh", text: TEXT.fresh }),
    el("div", { class: "sscRow" },
      live ? el("button", { class: "go", id: "slStoryCardPlay", onclick: () => { uiSfx(); openPicker("story"); } }, "▶ Play Story") : null,
      el("button", { id: "slStoryCardPeek", class: live ? "" : "go", onclick: () => { uiSfx(); playTeaser("button"); } }, live ? "Sneak peek" : "▶ Watch sneak peek")));
  c.setAttribute("data-live", String(live)); c.setAttribute("data-ann", S.ann);
  return c;
}

/* ------------------------------------------------------------------ PLAY chooser */
function onClick(e) {
  if (S.bypass || W.__slStoryChooser === false) return;
  const t = e && e.target; const btn = t && t.closest ? t.closest("#btnPlay") : null;
  if (!btn || !btn.closest("#mainMenu") || inBleach()) return;
  try { e.stopImmediatePropagation ? e.stopImmediatePropagation() : e.stopPropagation(); e.preventDefault && e.preventDefault(); } catch (x) {}
  uiSfx(); openPicker();
}
function contLabel() {
  const b = qm("btnPlay"); if (!b) return "Your current slot";
  const sm = b.querySelector && b.querySelector(".mm3Cont"); const t = String((sm ? sm.textContent : b.textContent) || "").replace(/^[\s▶]*Play\s*[—-]?\s*/i, "").trim();
  return t || "Your current slot";
}
export function openPicker(focus) {
  closePicker(true); ensureCss();
  const live = isLive(), St = W.SLStory, has = (() => { try { return !!(St && St.hasSave && St.hasSave()); } catch (e) { return false; } })();
  const msg = el("div", { class: "sspMsg", id: "slStoryPickMsg", role: "status" });
  const mainBtn = el("button", { class: "go big", id: "slPickMain", onclick: () => pickMain() }, "▶ Play Main World");
  const storyBtns = [];
  if (live) {
    storyBtns.push(el("button", { class: "go big", id: "slPickContinue", disabled: has ? null : true, onclick: () => pickStory("continue") }, "▶ Continue"));
    storyBtns.push(el("button", { class: has ? "big" : "go big", id: "slPickNew", onclick: () => pickStory("new") }, "✦ New Story"));
  } else {
    storyBtns.push(el("button", { class: "big", id: "slPickPeek", onclick: () => { closePicker(); playTeaser("picker"); } }, "▶ Watch sneak peek"));
    if (ownerUnlocked()) storyBtns.push(el("button", { id: "slPickOwner", onclick: () => pickStory("owner") }, "🛡 Owner preview"));
    if (ownerUnlocked()) storyBtns.push(el("button", { id: "slPickIntro142", onclick: () => playStoryIntro142() }, "🎬 Story intro (owner)"));
  }
  const box = el("div", { id: "slStoryPick", role: "dialog", "aria-modal": "true", "aria-label": "Choose where to play" },
    el("div", { class: "sspCard" },
      el("button", { class: "sspX", id: "slPickClose", "aria-label": "Close", onclick: () => { uiSfx(); closePicker(); } }, "×"),
      el("h2", { text: "CHOOSE YOUR PATH" }),
      el("div", { class: "sspTiles" },
        el("div", { class: "sspTile main" }, el("b", { text: "🌍 MAIN WORLD" }), el("small", { text: contLabel() }), el("small", { text: "The open shinobi world, your clan, missions and multiplayer." }), el("div", { class: "sspBtns" }, mainBtn)),
        el("div", { class: "sspTile story" + (live ? " live" : "") }, el("span", { class: "sspBadge", text: live ? "OUT NOW" : "COMING SOON" }), el("b", { text: "📖 STORY MODE" }), el("small", { text: TEXT.title }),
          el("small", { text: live ? (S.ann || "Begin at birth and live a whole shinobi life.") : "Coming soon. Watch the sneak peek while you wait." }), el("div", { class: "sspBtns" }, ...storyBtns))),
      el("p", { class: "sspNote", text: TEXT.notice }), msg));
  box.addEventListener("click", e => { if (e.target === box) closePicker(); });
  (doc().body).append(box);
  S.picker = box;
  setTimeout(() => { try { (focus === "story" ? (storyBtns[0] && !storyBtns[0].disabled ? storyBtns[0] : storyBtns[1] || mainBtn) : mainBtn).focus(); } catch (e) {} }, 30);
  return box;
}
/* up142b: the new cinematic intro belongs to Story Mode. Owner-only test button in the Story picker; it plays intro142
   through the game's own SL.replayIntro (back to the menu afterwards). The main game's intro is unchanged. */
export function playStoryIntro142() {
  if (!ownerUnlocked()) return false;
  closePicker(true);
  const had = Object.prototype.hasOwnProperty.call(W, "__slIntro142"), prev = W.__slIntro142;
  W.__slIntro142 = true;
  try { W.SL && W.SL.replayIntro && W.SL.replayIntro(); }
  catch (e) { console.warn("story intro142", e); }
  finally { try { if (had) W.__slIntro142 = prev; else delete W.__slIntro142; } catch (e) { W.__slIntro142 = undefined; } }
  return true;
}
export function closePicker(quiet) { const p = S.picker || q("#slStoryPick"); if (p) p.remove(); S.picker = null; }
function pickMsg(t) { const m = q("#slStoryPickMsg"); if (m) m.textContent = t; }
function guardShutdown() {
  if (!shutDown()) return false;
  pickMsg("The game is down for maintenance right now.");
  setTimeout(() => { try { W.location && W.location.reload && W.location.reload(); } catch (e) {} }, 1500);
  return true;
}
export function pickMain() {
  if (guardShutdown()) return false;
  closePicker();
  const b = qm("btnPlay"); if (!b) return false;
  S.bypass = true; try { b.click(); } finally { S.bypass = false; }
  return true;
}
export function pickStory(kind) {
  if (guardShutdown()) return false;
  if (!isLive() && !(kind === "owner" && ownerUnlocked())) { pickMsg("Story Mode is coming soon."); return false; }
  let St = W.SLStory;
  if (!St) { try { W.__slStoryLoad && W.__slStoryLoad(); } catch (e) {} pickMsg("Story Mode is still loading. Try again in a moment."); return false; }
  try { if (St.available && !St.available()) { pickMsg("Story Mode isn't ready on this device yet."); return false; } } catch (e) {}
  try {
    if (kind === "continue") { if (!(St.hasSave && St.hasSave())) { pickMsg("No story saved yet. Start a new one."); return false; } St.continueGame(undefined); closePicker(); return true; }
    if (kind === "new") { if (St.hasSave && St.hasSave()) { const ok = typeof W.confirm === "function" ? W.confirm("Start a new story from birth? Your saved story may be replaced.") : true; if (!ok) return false; } St.newGame(); closePicker(); return true; }
    if (St.open) St.open(); else St.newGame(); closePicker(); return true;
  } catch (e) { pickMsg("Story Mode could not start: " + (e && e.message || e)); return false; }
}
function onKey(e) {
  if (S.teaser) { if (e.key === "Escape" || e.code === "Escape") { endTeaser("skip"); } e.stopPropagation && e.stopPropagation(); return; }
  if (!S.picker) return;
  if (e.key === "Escape" || e.code === "Escape") { closePicker(); e.preventDefault && e.preventDefault(); e.stopPropagation && e.stopPropagation(); return; }
  if (/^Arrow/.test(e.key || "")) {
    const bs = [...S.picker.querySelectorAll("button")].filter(b => !b.disabled && b.id !== "slPickClose");
    const i = bs.indexOf(doc().activeElement), n = bs.length; if (n) bs[(i + (/Right|Down/.test(e.key) ? 1 : n - 1)) % n].focus();
    e.preventDefault && e.preventDefault();
  }
  e.stopPropagation && e.stopPropagation();
}

/* ------------------------------------------------------------------ refresh + autoplay */
export function refresh() {
  try { decorate(); } catch (e) {}
  if (S.picker) { const f = doc().activeElement && doc().activeElement.id === "slPickMain" ? null : "story"; openPicker(f); }
}
let idleSince = 0;
function autoTick() {
  // up74: no intro / sneak peek plays by itself on the menu any more (window.SL_PEEK_AUTO = true brings the old first-visit
  // auto-play back). The Watch sneak peek buttons, the owner's "play for everyone" and the owner preview are unchanged.
  if (W.SL_PEEK_AUTO !== true) { idleSince = 0; return; }
  if (S.teaser || lsGet(LS_SEEN) === "1") { idleSince = 0; return; }
  const s = SL(); const nav = W.navigator || globalThis.navigator;
  const ok = menuUp() && !inBleach() && !(nav && nav.webdriver) && !(s && s.settings && s.settings.intro === "off") && !q("#intro") && !q("#rkCine") && !q(".modal.show") && !S.picker && !q("#slStoryPick") && !q(".adConfirm");
  if (!ok) { idleSince = 0; return; }
  if (!idleSince) { idleSince = wall(); return; }
  if (wall() - idleSince >= 2500) { idleSince = 0; playTeaser("auto"); }
}
function inFight() {
  const s = SL(); if (!s) return false;
  try { const mp = s.mp || (s.game && s.game.mp); const st = mp && mp.duel && mp.duel.state; if (st === "count" || st === "fight") return true; } catch (e) {}
  try { if (s.game && s.game.introActive) return true; } catch (e) {}
  return !!q("#intro") || !!q("#rkCine");
}
export function broadcastPlay(at) {
  const k = String(at); if (lsGet(LS_BC) === k) return false;
  if (S.pendingBc === k) return false;
  const tryPlay = (n) => {
    if (lsGet(LS_BC) === k) { S.pendingBc = null; return; }
    if (S.teaser || inFight()) { if (n < 120) { S.pendingBc = k; setTimeout(() => tryPlay(n + 1), 1000); } else S.pendingBc = null; return; }
    S.pendingBc = null; lsSet(LS_BC, k); playTeaser("broadcast");
  };
  tryPlay(0); return true;
}

/* ------------------------------------------------------------------ teaser: timeline */
export const BEAT = 0.6;   // 100 bpm; every cut lands on a beat
export const SCENES = [
  ["open", 0, 2.4], ["village", 2.4, 9.6], ["birth", 9.6, 15.0], ["beast", 15.0, 21.6], ["academy", 21.6, 28.8],
  ["squad", 28.8, 35.4], ["missions", 35.4, 40.8], ["exam", 40.8, 46.2], ["war", 46.2, 51.6], ["title", 51.6, 58.2]
];
export const DURATION = 58.2;
export const LINES = [
  [3.0, 8.8, "", "Long before anyone knew your name... a village slept beneath a red moon.", "narr"],
  [10.6, 14.6, "MIDWIFE", "Listen to that cry. This one is going to shake the mountains.", "old"],
  [15.6, 18.0, "WATCHTOWER", "Tailed beast on the ridge! Wake the village!", "shout"],
  [18.2, 21.2, "", "That night, a shadow with many tails crossed the moon. The village never forgot.", "narr"],
  [22.2, 25.4, "INSTRUCTOR HAGANE", "Again! A shinobi who misses twice doesn't get a third throw.", "old"],
  [25.8, 28.4, "YOU", "Then I just won't miss.", "kid"],
  [29.4, 32.2, "SENSEI ORIBE", "From today, the three of you are Squad Kestrel.", "calm"],
  [32.4, 35.0, "SENSEI ORIBE", "You come home together, or not at all.", "calm"],
  [35.8, 40.4, "", "Missions. Rivals. Secrets. Every choice becomes your story.", "narr"],
  [41.2, 44.2, "PROCTOR", "Chunin Exam, final round. Fighters... begin!", "shout"],
  [46.6, 48.9, "", "And when the Great War comes...", "narr"],
  [49.1, 51.4, "", "...where will you stand?", "narr"]
];
export const CUTS = (() => { const c = SCENES.slice(1).map(s => s[1]); for (let t = 36.6; t < 40.8; t += 1.2) c.push(+t.toFixed(2)); return c.sort((a, b) => a - b); })();
export const sceneAt = t => { for (const s of SCENES) if (t >= s[1] && t < s[2]) return s[0]; return t < 0 ? "open" : "end"; };
export const lineAt = t => LINES.find(l => t >= l[0] && t < l[1]) || null;

/* ------------------------------------------------------------------ teaser: drawing (virtual 1600x900, cover-fit) */
const VW = 1600, VH = 900;
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const ease = x => (x = clamp(x), x * x * (3 - 2 * x));
const rng = s => () => { s |= 0; s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function grad(c, x0, y0, x1, y1, stops) { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, col]) => g.addColorStop(o, col)); return g; }
function rgrad(c, x, y, r0, r1, stops) { const g = c.createRadialGradient(x, y, r0, x, y, r1); stops.forEach(([o, col]) => g.addColorStop(o, col)); return g; }
function sky(c, top, bot) { c.fillStyle = grad(c, 0, -400, 0, VH, [[0, top], [1, bot]]); c.fillRect(-900, -500, VW + 1800, VH + 1000); }
function moon(c, x, y, r, col, glow) { c.fillStyle = rgrad(c, x, y, r * .5, r * 4, [[0, glow], [1, "rgba(0,0,0,0)"]]); c.fillRect(x - r * 4, y - r * 4, r * 8, r * 8); c.fillStyle = rgrad(c, x - r * .3, y - r * .3, r * .1, r, [[0, "#ffd0b8"], [.6, col], [1, "#7a0a12"]]); c.beginPath(); c.arc(x, y, r, 0, 6.283); c.fill(); }
function hills(c, seed, base, amp, col) { const R = rng(seed); c.fillStyle = col; c.beginPath(); c.moveTo(-900, VH + 600); let y = base; for (let x = -900; x <= VW + 900; x += 60) { y = base - amp * (.5 + .5 * Math.sin(x * .004 + seed) * Math.cos(x * .0017 + seed * 2)) - R() * amp * .15; c.lineTo(x, y); } c.lineTo(VW + 900, VH + 600); c.closePath(); c.fill(); }
function roofs(c, seed, base, col, lit) {
  const R = rng(seed); c.fillStyle = col; let x = -900;
  while (x < VW + 900) {
    const w = 70 + R() * 110, h = 50 + R() * 90, y = base - h;
    c.beginPath(); c.moveTo(x - 14, y + 22); c.quadraticCurveTo(x + w / 2, y - 26 - R() * 18, x + w + 14, y + 22); c.lineTo(x + w, y + 22); c.lineTo(x + w, base + 400); c.lineTo(x, base + 400); c.lineTo(x, y + 22); c.closePath(); c.fill();
    if (lit && R() < .55) { c.fillStyle = lit; c.fillRect(x + w * .3, y + 40, 12, 14); if (R() < .5) c.fillRect(x + w * .62, y + 40, 12, 14); c.fillStyle = col; }
    x += w + 8 + R() * 30;
  }
}
function figure(c, x, y, s, col, o = {}) {
  c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = col;
  c.beginPath(); c.arc(0, -150, 22, 0, 6.283); c.fill();                       // head
  c.beginPath(); c.moveTo(-26, -125); c.lineTo(26, -125); c.lineTo(34, -40); c.lineTo(-34, -40); c.closePath(); c.fill(); // torso
  c.fillRect(-26, -42, 20, 42); c.fillRect(6, -42, 20, 42);                    // legs
  if (o.band) { c.fillStyle = o.band; c.fillRect(-23, -162, 46, 7); c.fillStyle = col; }
  if (o.scarf) { c.beginPath(); c.moveTo(18, -128); c.quadraticCurveTo(60, -130 + o.scarf * 8, 96, -118 + o.scarf * 14); c.lineTo(90, -108 + o.scarf * 12); c.quadraticCurveTo(56, -116, 16, -116); c.fill(); }
  if (o.vest) { c.fillStyle = o.vest; c.fillRect(-28, -118, 56, 40); c.fillStyle = col; }
  if (o.arm) { c.save(); c.translate(24, -115); c.rotate(o.arm); c.fillRect(0, -7, 62, 14); c.restore(); } else { c.fillRect(-36, -120, 12, 70); c.fillRect(24, -120, 12, 70); }
  c.restore();
}
function star(c, x, y, r, a, col) { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = col; c.beginPath(); for (let i = 0; i < 8; i++) { const rr = i % 2 ? r * .28 : r, an = i * Math.PI / 4; c.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); } c.closePath(); c.fill(); c.restore(); }
function embers(c, seed, t, n, col, spread = 1) { const R = rng(seed); c.fillStyle = col; for (let i = 0; i < n; i++) { const x0 = R() * (VW + 600) - 300, sp = 20 + R() * 50, ph = R() * 30, y = VH + 40 - ((t * sp + ph * 30) % (VH + 120)), x = x0 + Math.sin(t * .8 + i) * 30 * spread; c.globalAlpha = .35 + .5 * R(); c.fillRect(x, y, 3, 3); } c.globalAlpha = 1; }
function speed(c, t, col, n = 26) { const R = rng(9); c.strokeStyle = col; c.lineWidth = 3; for (let i = 0; i < n; i++) { const y = R() * VH, x = ((R() * 3000 - t * 2600) % 3000 + 3000) % 3000 - 700; c.globalAlpha = .25 + R() * .4; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 240 + R() * 260, y); c.stroke(); } c.globalAlpha = 1; }
function vignette(c, a = .65) { c.fillStyle = rgrad(c, VW / 2, VH / 2, VH * .35, VW * .75, [[0, "rgba(0,0,0,0)"], [1, "rgba(0,0,0," + a + ")"]]); c.fillRect(-900, -500, VW + 1800, VH + 1000); }
function bigText(c, txt, x, y, size, col, a = 1, spacing = 0) { c.save(); c.globalAlpha = a; c.fillStyle = col; c.textAlign = "center"; c.textBaseline = "middle"; c.font = `italic 900 ${size}px "Trebuchet MS","Segoe UI",sans-serif`; if (spacing && "letterSpacing" in c) c.letterSpacing = spacing + "px"; c.shadowColor = "rgba(255,60,40,.55)"; c.shadowBlur = size * .35; c.fillText(txt, x, y); c.restore(); }

export const DRAW = {
  open(c, t) { c.fillStyle = "#000"; c.fillRect(-900, -500, VW + 1800, VH + 1000); bigText(c, "A STORY OF THE SHINOBI WORLD", VW / 2, VH / 2, 34, "#d8b46a", ease(t / .8) * (1 - ease((t - 1.7) / .6)), 6); },
  village(c, t, k, img) {
    const z = 1 + k * .12; c.save(); c.translate(VW / 2, VH * .55); c.scale(z, z); c.translate(-VW / 2, -VH * .55);
    if (img) { const s = Math.max((VW + 400) / img.width, (VH + 300) / img.height); c.drawImage(img, VW / 2 - img.width * s / 2, VH / 2 - img.height * s / 2, img.width * s, img.height * s); c.fillStyle = "rgba(20,0,10,.62)"; c.fillRect(-900, -500, VW + 1800, VH + 1000); c.fillStyle = "rgba(120,10,20,.25)"; c.fillRect(-900, -500, VW + 1800, VH + 1000); }
    else { sky(c, "#12030a", "#3a0b14"); hills(c, 3, 560, 160, "#1a0610"); }
    moon(c, 1080, 210 - k * 30, 92, "#e0303c", "rgba(255,40,50,.35)");
    if (!img) { roofs(c, 7, 720, "#0a0306", "rgba(255,170,80,.75)"); roofs(c, 11, 840, "#050103", null); }
    embers(c, 5, t, 60, "#ff7a4a"); c.restore(); vignette(c);
  },
  birth(c, t, k) {
    const cry = t > .8 && t < 2.6, pulse = cry ? .5 + .5 * Math.sin(t * 22) : 0;
    c.fillStyle = "#0d0604"; c.fillRect(-900, -500, VW + 1800, VH + 1000);
    c.fillStyle = rgrad(c, 800, 470, 30, 620 + pulse * 40, [[0, "rgba(255,190,110,.95)"], [.4, "rgba(170,80,30,.45)"], [1, "rgba(0,0,0,0)"]]); c.fillRect(-900, -500, VW + 1800, VH + 1000);
    c.fillStyle = "#1c0e08"; for (let i = 0; i < 6; i++) c.fillRect(160 + i * 260, 0, 18, VH); c.fillRect(-900, 690, VW + 1800, 400);   // shoji frames, floor
    c.fillStyle = "#3b2416"; c.fillRect(620, 560, 360, 50);                                                                            // low crib
    c.fillStyle = "#f2e6d0"; c.beginPath(); c.ellipse(800, 540, 92, 46, 0, 0, 6.283); c.fill();                                          // swaddle
    c.fillStyle = "#e9c3a0"; c.beginPath(); c.arc(728 + pulse * 2, 524, 30, 0, 6.283); c.fill();                                          // baby head
    figure(c, 1080, 690, 1.25, "#120806", { arm: -2.6 + Math.sin(t) * .05 });                                                          // midwife leaning in
    c.fillStyle = "rgba(255,200,120," + (.25 + pulse * .35) + ")"; c.beginPath(); c.arc(1040, 220, 26, 0, 6.283); c.fill();               // lantern
    vignette(c, .75);
  },
  beast(c, t, k) {
    const sh = t > 2.6 && t < 4.4 ? (Math.random() - .5) * 14 : 0; c.save(); c.translate(sh, sh * .6);
    sky(c, "#14020a", "#46081a"); moon(c, 800, 300, 150, "#d0202e", "rgba(255,30,40,.45)");
    const rise = ease(k * 1.4), bx = 800, by = 760 - rise * 300;
    c.fillStyle = "#050104";
    for (let i = 0; i < 8; i++) { const a = -2.6 + i * .3 + Math.sin(t * 1.6 + i) * .12; c.save(); c.translate(bx, by - 60); c.rotate(a); c.beginPath(); c.ellipse(260, 0, 280, 46 - i * 2, 0, 0, 6.283); c.fill(); c.restore(); }
    c.beginPath(); c.ellipse(bx, by, 240, 200, 0, 0, 6.283); c.fill();                                       // body
    c.beginPath(); c.moveTo(bx - 120, by - 150); c.lineTo(bx - 170, by - 330); c.lineTo(bx - 40, by - 200); c.lineTo(bx + 40, by - 200); c.lineTo(bx + 170, by - 330); c.lineTo(bx + 120, by - 150); c.closePath(); c.fill(); // head + ears
    if (t > 3.0) { const o = ease((t - 3) / .5); c.fillStyle = "rgba(255,40,30," + o + ")"; c.shadowColor = "#ff2020"; c.shadowBlur = 30; c.beginPath(); c.ellipse(bx - 60, by - 170, 30, 9 * o, -.25, 0, 6.283); c.ellipse(bx + 60, by - 170, 30, 9 * o, .25, 0, 6.283); c.fill(); c.shadowBlur = 0; }
    roofs(c, 21, 820, "#020001", "rgba(255,120,60,.8)"); embers(c, 8, t, 90, "#ff5a3a", 2);
    c.restore(); vignette(c, .7);
  },
  academy(c, t, k) {
    sky(c, "#6fb4e8", "#f3e2b8"); hills(c, 4, 470, 90, "#7fa36a");
    c.fillStyle = "#c9a774"; c.fillRect(-900, 560, VW + 1800, 600);                                       // courtyard sand
    c.fillStyle = "#8a5a32"; c.fillRect(-900, 380, VW + 1800, 26); for (let x = -880; x < VW + 900; x += 140) c.fillRect(x, 380, 14, 190); // fence
    const tx = 1240, ty = 470; c.fillStyle = "#6b4426"; c.fillRect(tx - 8, ty, 16, 140); c.fillStyle = "#e8d8b0"; c.beginPath(); c.arc(tx, ty, 70, 0, 6.283); c.fill(); c.fillStyle = "#c0303a"; c.beginPath(); c.arc(tx, ty, 46, 0, 6.283); c.fill(); c.fillStyle = "#e8d8b0"; c.beginPath(); c.arc(tx, ty, 24, 0, 6.283); c.fill();
    const throws = [1.2, 2.4, 3.6, 4.8, 6.0];
    for (const t0 of throws) { const p = (t - t0) / BEAT; if (p < 0) continue; const f = clamp(p); const x = 420 + (tx - 420) * f, y = 520 - Math.sin(f * Math.PI) * 60 + (ty - 520) * f; star(c, x + (t0 % 1.2) * 6, y + (t0 * 7 % 20) - 10, 16, t * 18, "#2b2f3a"); }
    figure(c, 360, 690, .95, "#2a2420", { band: "#5a6b8c", arm: -.15 + (t % BEAT < .15 ? -.5 : 0) }); figure(c, 220, 700, .8, "#3a2c26", { band: "#5a6b8c" }); figure(c, 110, 705, .8, "#30262a", { band: "#5a6b8c" });
    figure(c, 760, 690, 1.25, "#24201c", { vest: "#4f6b3a" });                                            // instructor
    vignette(c, .35);
  },
  squad(c, t, k) {
    sky(c, "#2a1440", "#ff9a4a"); c.fillStyle = rgrad(c, 1150, 640, 20, 420, [[0, "rgba(255,230,150,.95)"], [1, "rgba(255,140,60,0)"]]); c.fillRect(-900, -500, VW + 1800, VH + 1000);
    hills(c, 6, 640, 120, "#3a1a2a"); c.fillStyle = "#14080c"; c.beginPath(); c.moveTo(-900, 900); c.lineTo(-900, 720); c.quadraticCurveTo(700, 610, VW + 900, 700); c.lineTo(VW + 900, 1400); c.lineTo(-900, 1400); c.fill(); // ridge
    const w = Math.sin(t * 3) ; const pan = -k * 60;
    c.save(); c.translate(pan, 0);
    figure(c, 560, 690, 1.0, "#0e0608", { band: "#8a96b8", scarf: w }); figure(c, 690, 684, 1.0, "#0e0608", { band: "#8a96b8", scarf: w * .8 }); figure(c, 820, 688, .95, "#0e0608", { band: "#8a96b8", scarf: w * .9 });
    figure(c, 1000, 680, 1.3, "#0a0406", { vest: "#1c1a14", scarf: w * 1.2 });
    c.restore(); embers(c, 12, t, 30, "rgba(255,230,180,.8)"); vignette(c, .55);
  },
  missions(c, t) {
    const i = Math.floor(t / 1.2), f = (t % 1.2) / 1.2, tags = ["D-RANK", "C-RANK", "B-RANK", "A-RANK", "S-RANK"];
    if (i === 0) { sky(c, "#0f2a18", "#3e6b3a"); for (let x = -800; x < VW + 800; x += 120) { c.fillStyle = "#08180c"; c.fillRect(x + ((t * 900) % 120), 0, 34, VH); } figure(c, 760, 700, 1.1, "#050a06", { band: "#8a96b8", scarf: 1.4, arm: -.4 }); speed(c, t, "#c8ffd0"); }
    else if (i === 1) { sky(c, "#151a2a", "#2a3448"); c.strokeStyle = "rgba(180,200,255,.35)"; c.lineWidth = 2; const R = rng(4); for (let n = 0; n < 120; n++) { const x = R() * (VW + 400) - 200, y = (R() * VH + t * 1400) % VH; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 10, y + 34); c.stroke(); } figure(c, 640, 700, 1.1, "#05060c", { band: "#8a96b8", arm: -.1 }); figure(c, 960, 700, 1.1, "#05060c", { arm: Math.PI + .1 }); c.fillStyle = "#e8d8b0"; c.fillRect(780, 570, 50, 18); }
    else if (i === 2) { c.fillStyle = "#08070c"; c.fillRect(-900, -500, VW + 1800, VH + 1000); const fl = 1 - f; c.fillStyle = rgrad(c, 800, 450, 4, 420 * fl + 40, [[0, "rgba(255,255,230,1)"], [.3, "rgba(255,180,60,.7)"], [1, "rgba(0,0,0,0)"]]); c.fillRect(-900, -500, VW + 1800, VH + 1000); figure(c, 640, 690, 1.25, "#000", { arm: -.6 }); figure(c, 960, 690, 1.25, "#000", { arm: Math.PI + .6 }); const R = rng(i + 3); c.fillStyle = "#ffd88a"; for (let n = 0; n < 30; n++) { const a = R() * 6.283, d = 30 + f * 380 * R(); c.fillRect(800 + Math.cos(a) * d, 450 + Math.sin(a) * d, 4, 4); } }
    else if (i === 3) { sky(c, "#0a0c1e", "#1a1d3a"); moon(c, 1200, 180, 60, "#c8ccff", "rgba(160,170,255,.25)"); roofs(c, 31, 760, "#03030a", null); figure(c, 700 + f * 300, 600, .9, "#000", { band: "#8a96b8", scarf: 2, arm: -.9 }); speed(c, t, "rgba(170,180,255,.7)", 14); }
    else { sky(c, "#2a1a10", "#a86a3a"); c.fillStyle = "#3a2414"; c.fillRect(-900, 620, VW + 1800, 40); for (let x = -900; x < VW + 900; x += 90) c.fillRect(x, 560, 10, 60); figure(c, 560, 620, 1, "#120a06", { band: "#8a96b8" }); figure(c, 700, 620, 1, "#120a06", { band: "#8a96b8" }); figure(c, 900, 620, 1.1, "#1e1208", {}); }
    const tg = tags[Math.min(i, 4)]; bigText(c, tg, 1330, 150, 64, "#ffdf94", ease(f / .25) * (1 - ease((f - .8) / .2)), 8);
    vignette(c, .6);
  },
  exam(c, t, k) {
    sky(c, "#3a5a8a", "#b8c8d8");
    c.fillStyle = "#6a6a78"; c.beginPath(); c.ellipse(800, 760, 1100, 420, 0, Math.PI, 0); c.fill();          // stands
    const R = rng(77); for (let n = 0; n < 420; n++) { const a = Math.PI + R() * Math.PI, rr = .62 + R() * .36; const x = 800 + Math.cos(a) * 1100 * rr, y = 760 + Math.sin(a) * 420 * rr + Math.sin(t * 9 + n) * 2; c.fillStyle = ["#2a2a34", "#3a2a24", "#24303a", "#40343a"][n % 4]; c.fillRect(x, y, 10, 14); }
    c.fillStyle = "#b9a684"; c.beginPath(); c.ellipse(800, 790, 760, 180, 0, 0, 6.283); c.fill();             // arena floor
    const go = t > 3.6 ? ease((t - 3.6) / .4) : 0;
    figure(c, 560 + go * 200, 800, 1.05, "#181418", { band: "#8a96b8", arm: go ? -.3 : 0 }); figure(c, 1040 - go * 200, 800, 1.05, "#20141a", { band: "#b88a6a", arm: go ? Math.PI + .3 : 0 });
    if (go < 1) figure(c, 800, 760, .9, "#26221e", { vest: "#4f6b3a", arm: t > 3.0 ? -1.4 : 0 });
    if (t > 3.9 && t < 4.5) { c.fillStyle = "rgba(255,255,240," + (1 - (t - 3.9) / .6) + ")"; c.fillRect(-900, -500, VW + 1800, VH + 1000); }
    vignette(c, .45);
  },
  war(c, t, k) {
    sky(c, "#120404", "#8a1a0a"); c.fillStyle = rgrad(c, 800, 760, 30, 900, [[0, "rgba(255,140,40,.6)"], [1, "rgba(0,0,0,0)"]]); c.fillRect(-900, -500, VW + 1800, VH + 1000);
    for (let n = 0; n < 7; n++) { const x = 120 + n * 230, h = 300 + (n * 53 % 160); c.fillStyle = "rgba(30,14,14,.75)"; c.beginPath(); c.moveTo(x - 50, 700); c.quadraticCurveTo(x + Math.sin(t + n) * 40, 700 - h, x + 60, 700 - h - 140); c.quadraticCurveTo(x + 120, 700 - h, x + 50, 700); c.fill(); }
    hills(c, 9, 720, 60, "#140606");
    const R = rng(55); c.fillStyle = "#050202"; for (let n = 0; n < 70; n++) { const x = -200 + n * 30 + R() * 20, s = .32 + R() * .12, y = 760 + R() * 40; figure(c, x, y, s, "#050202", {}); c.fillRect(x + 8 * s, y - 230 * s, 3, 180 * s); }
    const ex = [0.8, 2.1, 3.3, 4.4]; for (const e of ex) { const f = (t - e) / .8; if (f < 0 || f > 1) continue; const x = 300 + (e * 337 % 1000); c.fillStyle = rgrad(c, x, 640, 4, 40 + f * 220, [[0, "rgba(255,240,200," + (1 - f) + ")"], [1, "rgba(255,80,20,0)"]]); c.fillRect(x - 300, 340, 600, 600); }
    embers(c, 14, t, 110, "#ffb070", 2); vignette(c, .7);
  },
  title(c, t, k, img, live) {
    c.fillStyle = "#050307"; c.fillRect(-900, -500, VW + 1800, VH + 1000);
    moon(c, 800, 300, 120 + t * 4, "#c21c2a", "rgba(255,30,40," + (.2 + .1 * Math.sin(t * 2)) + ")");
    const br = ease(t / .9); c.fillStyle = "rgba(200,20,30,.85)"; c.beginPath(); c.moveTo(800 - 620 * br, 470); c.quadraticCurveTo(800, 430, 800 + 620 * br, 462); c.lineTo(800 + 600 * br, 500); c.quadraticCurveTo(800, 520, 800 - 600 * br, 506); c.closePath(); c.fill();
    bigText(c, TEXT.title, 800, 486, 62, "#fff4dc", ease((t - .5) / .8), 4);
    bigText(c, live ? TEXT.out : TEXT.soon, 800, 590, 36, live ? "#7dffa0" : "#ffdf94", ease((t - 1.6) / .6), 10);
    bigText(c, "Begin at birth · Choose your origin · Grow up · Live through the great eras", 800, 660, 20, "#cfd3ef", ease((t - 2.4) / .6) * .9, 2);
    bigText(c, "A fresh start with its own save", 800, 700, 18, "#9fa6d6", ease((t - 2.8) / .6) * .9, 2);
    c.fillStyle = "rgba(0,0,0," + ease((t - 6.0) / .6) + ")"; c.fillRect(-900, -500, VW + 1800, VH + 1000);
  }
};
export function drawFrame(c, w, h, t, o = {}) {
  const sc = Math.min(Math.max(w / VW, h / VH), w / 900), ox = (w - VW * sc) / 2, oy = (h - VH * sc) / 2;
  c.setTransform(sc, 0, 0, sc, ox, oy);
  const name = sceneAt(t), S0 = SCENES.find(s => s[0] === name);
  if (!S0) { c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = "#000"; c.fillRect(0, 0, w, h); return name; }
  const lt = t - S0[1], k = lt / (S0[2] - S0[1]);
  DRAW[name](c, lt, k, o.img || null, !!o.live);
  const cutAge = Math.min(...CUTS.map(x => t >= x ? t - x : 99));
  if (cutAge < .12 && name !== "title") { c.fillStyle = "rgba(255,255,255," + (.35 * (1 - cutAge / .12)) + ")"; c.fillRect(-900, -500, VW + 1800, VH + 1000); }
  c.setTransform(1, 0, 0, 1, 0, 0);
  const bar = Math.round(h * .07); c.fillStyle = "#000"; c.fillRect(0, 0, w, bar); c.fillRect(0, h - bar, w, bar);   // letterbox
  return name;
}

/* ------------------------------------------------------------------ teaser: sound (WebAudio score + browser voices) */
function settings() { const s = SL(); return (s && s.settings) || {}; }
function makeAudio() {
  const AC = W.AudioContext || W.webkitAudioContext; const st = settings();
  if (!AC || st.muted) return null;
  let ac; try { ac = new AC(); } catch (e) { return null; }
  const vol = Math.max(0, Math.min(1, (st.master ?? .8) * (st.music ?? .5) * 1.4));
  const out = ac.createGain(); out.gain.value = vol; out.connect(ac.destination);
  const A = { ac, out, t0: 0, nodes: [] };
  A.start = () => {
    A.t0 = ac.currentTime + .05;
    const drone = ac.createOscillator(), dg = ac.createGain(); drone.type = "sawtooth"; drone.frequency.value = 55; dg.gain.value = 0; drone.connect(dg); const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 220; dg.connect(lp); lp.connect(out);
    dg.gain.setValueAtTime(0, A.t0); dg.gain.linearRampToValueAtTime(.12, A.t0 + 3); dg.gain.setValueAtTime(.12, A.t0 + DURATION - 3); dg.gain.linearRampToValueAtTime(0, A.t0 + DURATION);
    drone.start(A.t0); drone.stop(A.t0 + DURATION + .1); A.nodes.push(drone);
    const hit = (at, big) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = "sine"; o.frequency.setValueAtTime(big ? 110 : 160, A.t0 + at); o.frequency.exponentialRampToValueAtTime(40, A.t0 + at + .35); g.gain.setValueAtTime(big ? .9 : .5, A.t0 + at); g.gain.exponentialRampToValueAtTime(.001, A.t0 + at + .45); o.connect(g); g.connect(out); o.start(A.t0 + at); o.stop(A.t0 + at + .5); A.nodes.push(o); };
    CUTS.forEach(x => hit(x, true)); for (let x = 21.6; x < 28.8; x += BEAT * 2) hit(x + BEAT, false); for (let x = 46.2; x < 51.6; x += BEAT) hit(x, false);
    const cry = ac.createOscillator(), cg = ac.createGain(); cry.type = "triangle"; cry.frequency.setValueAtTime(520, A.t0 + 10.4); for (let i = 0; i < 6; i++) cry.frequency.linearRampToValueAtTime(i % 2 ? 470 : 640, A.t0 + 10.5 + i * .3); cg.gain.setValueAtTime(0, A.t0 + 10.4); cg.gain.linearRampToValueAtTime(.08, A.t0 + 10.6); cg.gain.linearRampToValueAtTime(0, A.t0 + 12.2); cry.connect(cg); cg.connect(out); cry.start(A.t0 + 10.4); cry.stop(A.t0 + 12.3); A.nodes.push(cry);
  };
  A.stop = () => { try { out.gain.cancelScheduledValues(ac.currentTime); out.gain.setValueAtTime(out.gain.value, ac.currentTime); out.gain.linearRampToValueAtTime(0, ac.currentTime + .3); } catch (e) {} setTimeout(() => { try { ac.close(); } catch (e) {} }, 400); };
  return A;
}
export const VOICE = { narr: { pitch: .8, rate: .92 }, old: { pitch: .95, rate: .95 }, shout: { pitch: 1.0, rate: 1.12 }, kid: { pitch: 1.35, rate: 1.08 }, calm: { pitch: .78, rate: .9 } };
function speak(line) {
  const st = settings(); if (st.introVoices === "off" || st.muted || W.__slIntroVoices === false) return;
  const ss = W.speechSynthesis, U = W.SpeechSynthesisUtterance; if (!ss || typeof U !== "function") return;
  try {
    ss.cancel(); const u = new U(line[3]); const p = VOICE[line[4]] || VOICE.narr;
    const vs = (ss.getVoices && ss.getVoices()) || []; const v = vs.find(x => /^en/i.test(x.lang) && /Daniel|Google UK English Male|Mark|Alex|Fred|Guy|Arthur/i.test(x.name)) || vs.find(x => /^en/i.test(x.lang));
    if (v) u.voice = v; u.lang = (v && v.lang) || "en-US"; u.pitch = p.pitch; u.rate = Math.min(1.45, p.rate * Math.max(1, line[3].length / 14 / Math.max(1.2, line[1] - line[0]) * .9)); u.volume = Math.max(0, Math.min(1, (st.master ?? .8) * 1.1));
    ss.speak(u);
  } catch (e) {}
}

/* ------------------------------------------------------------------ teaser: player */
let bgImg = null;
function loadBg() { if (bgImg !== null) return; bgImg = false; try { if (typeof W.Image !== "function") return; const im = new W.Image(); im.onload = () => { bgImg = im; }; im.onerror = () => { bgImg = false; }; im.src = "menu_bg.webp"; } catch (e) {} }
export function playTeaser(why = "button", onDone) {
  if (S.teaser) return S.teaser;
  const d = doc(); if (!d || !d.body) return null;
  ensureCss(); loadBg(); closePicker();
  if (why === "auto") lsSet(LS_SEEN, "1");
  const s = SL(), game = s && s.game, inGame = !!(s && s.playing && game);
  const freeze = inGame ? { prev: !!game.introActive, inp: s.input ? s.input.enabled : null } : null;
  if (freeze) { try { game.introActive = true; s.input && (s.input.releaseLock && s.input.releaseLock(), s.input.enabled = false); } catch (e) {} }
  const cv = el("canvas", { "aria-hidden": "true" }), sub = el("div", { class: "sstSub", role: "status", "aria-live": "polite" });
  const skip = el("button", { class: "sstSkip", id: "slTeaserSkip", onclick: e => { e && e.stopPropagation && e.stopPropagation(); endTeaser("skip"); } }, "Skip ›");
  const box = el("div", { id: "slStoryTeaser", role: "dialog", "aria-label": "Story Mode sneak peek" }, cv, sub, skip);
  const T = { why, box, cv, sub, t0: now(), raf: 0, line: null, audio: null, done: onDone || null, freeze, live: isLive(), lite: !!(s && (s.isTouch || (s.settings && /low/.test(String(s.settings.quality))))) };
  S.teaser = T;
  const startAudio = () => { if (T.audio) return; T.audio = makeAudio(); if (!T.audio) return; try { T.audio.start(); } catch (e) {} if (T.audio.ac.state === "suspended") { const pill = el("button", { class: "sstSnd", id: "slTeaserSnd", onclick: ev => { ev && ev.stopPropagation && ev.stopPropagation(); try { T.audio.ac.resume(); } catch (x) {} pill.remove(); } }, "🔊 Tap for sound"); box.append(pill); } };
  try { startAudio(); } catch (e) {}
  d.body.append(box);
  const frame = () => {
    if (S.teaser !== T) return;
    const t = (now() - T.t0) / 1000;
    if (t >= DURATION) { endTeaser("end"); return; }
    const w = W.innerWidth || 1280, h = W.innerHeight || 720, dpr = Math.min(T.lite ? 1 : 1.5, W.devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const c = cv.getContext && cv.getContext("2d");
    if (c && c.setTransform) { try { drawFrame(c, cv.width, cv.height, t, { img: bgImg || null, live: T.live }); } catch (e) {} }
    const L = lineAt(t);
    if (L !== T.line) { T.line = L; if (L) { sub.textContent = ""; if (L[2]) sub.append(el("em", { text: L[2] })); sub.append(L[3]); sub.classList.add("on"); } else sub.classList.remove("on"); }
    T.raf = requestAnimationFrame(frame);
  };
  T.raf = requestAnimationFrame(frame);
  return T;
}
export function endTeaser(why = "end") {
  const T = S.teaser; if (!T) return false;
  S.teaser = null;
  try { cancelAnimationFrame(T.raf); } catch (e) {}
  try { T.audio && T.audio.stop(); } catch (e) {}
  try { W.speechSynthesis && W.speechSynthesis.cancel(); } catch (e) {}
  T.box.remove();
  if (T.freeze) {
    const s = SL(), game = s && s.game;
    try { if (game) { game.introActive = T.freeze.prev; if (game.player) game.player.invulnT = Math.max(game.player.invulnT || 0, 3); } if (s.input && T.freeze.inp !== null) s.input.enabled = !s.menuOpen && T.freeze.inp; } catch (e) {}
  }
  try { T.done && T.done(why); } catch (e) {}
  return true;
}

/* ------------------------------------------------------------------ owner panel card (owner.js Server > Story Launch) */
export function ownerCards(x) {
  const { apiCard, el: E, row, muted, confirmBox, apiAdmin, apiErr, numIn, stop, ops, kv } = x;
  return [apiCard("Story Launch", (c, on) => {
    const msg = E("div", { class: "adMsg", id: "slsOwnMsg" }), state = E("b", { id: "slsOwnState" }, "…"), game = E("b", { id: "slsOwnGame" }, "…"), peek = E("b", { id: "slsOwnPeekAt" }, "…");
    const ann = E("input", { type: "text", id: "slsOwnAnn", maxlength: "140", placeholder: "release message (optional), e.g. Story Mode is out now!" });
    const mins = numIn({ id: "slsOwnMins", min: "0", placeholder: "minutes (blank = until I reopen)" }), txt = E("input", { type: "text", id: "slsOwnText", maxlength: "140", placeholder: "shutdown message (optional)" });
    ann.addEventListener("keydown", stop); txt.addEventListener("keydown", stop);
    const paint = st => { if (!st) return; state.textContent = st.storyLive ? "📖 Released (OUT NOW)" : "🔒 Locked (coming soon)"; game.textContent = st.shutdown ? "🔴 DOWN" + (st.until ? " until " + new Date(st.until).toLocaleTimeString() : " until you reopen") : "🟢 Open"; peek.textContent = st.teaserAt ? new Date(st.teaserAt).toLocaleTimeString() : "not in the last 10 min"; };
    const run = async (action, extra, ok) => { msg.textContent = "Working…"; const j = await apiAdmin(action, extra || {}); msg.textContent = j.ok ? ok(j) : apiErr(j); if (j.ok) { j.status && (paint(j.status), applyStatus(j.status)); ops && ops.log && ops.log(action, Object.values(extra || {})); } return j; };
    const B = (id, cls, label, fn) => E("button", { class: "btn small " + cls, id, disabled: !on, onclick: fn }, label);
    c.append(muted("Everything for the Story Mode launch in one place. Releasing or locking reaches every player within about a minute, no new build needed. The sneak peek plays on every open game right away (players in a fight see it after the fight)."),
      kv(["Story Mode", state], ["Game", game], ["Last sneak peek sent", peek]),
      row(ann),
      row(B("slsOwnOn", "primary", "📖 Release Story Mode", () => confirmBox("Release Story Mode for every player now? The menu switches to OUT NOW and Story Mode opens within about a minute.", () => { run("story_on", ann.value.trim() ? { message: ann.value.trim() } : {}, () => "📖 Story Mode is released for everyone."); return ""; })),
        B("slsOwnOff", "danger", "🔒 Lock Story Mode", () => confirmBox("Lock Story Mode again? Players go back to COMING SOON. Story saves stay on their devices.", () => { run("story_off", {}, () => "🔒 Story Mode is locked again."); return ""; }))),
      row(B("slsOwnPeek", "primary", "🎬 Play sneak peek for everyone", () => confirmBox("Play the Story Mode sneak peek on every open game right now? It's about a minute and players can skip it.", () => { run("teaser_play", {}, j => "🎬 Sneak peek sent" + (typeof j.sent === "number" ? " to " + j.sent + " open game" + (j.sent === 1 ? "" : "s") : "") + ". Games that missed it play it within a minute."); return ""; })),
        E("button", { class: "btn small", id: "slsOwnPeekLocal", onclick: () => { playTeaser("owner"); } }, "▶ Preview here")),
      row(mins, txt),
      row(B("slsOwnDown", "danger", "⛔ Shut down", () => confirmBox(Number(mins.value) > 0 ? `Shut the game down for everyone for ${Number(mins.value)} min?` : "Shut the game down for everyone until you reopen it?", () => { run("shutdown", { minutes: Number(mins.value) > 0 ? Number(mins.value) : 0, message: txt.value }, () => "⛔ Game is shut down for everyone."); return ""; })),
        B("slsOwnOpen", "primary", "✅ Reopen now", () => confirmBox("Reopen the game for everyone now?", () => { run("open", {}, () => "✅ Game is open again."); return ""; }))),
      msg);
    const f = W.fetch || globalThis.fetch;
    try { Promise.resolve(f.call(W, "/api/status?x=" + wall(), { cache: "no-store" })).then(r => r.json()).then(paint).catch(() => { state.textContent = "unknown (offline)"; }); } catch (e) {}
  })];
}

/* ------------------------------------------------------------------ start */
export function start() {
  if (S.started) return api; S.started = true;
  W.__slStoryStatus = hook;
  W.__slTeaserPush = m => { if (m && typeof m.at === "number") broadcastPlay(m.at); };
  const add = (tgt, ev, fn, cap) => { try { tgt.addEventListener(ev, fn, cap); S.listeners.push([tgt, ev, fn, cap]); } catch (e) {} };
  add(W, "click", onClick, true);
  add(W, "keydown", onKey, true);
  add(W, "focus", onFocus, false);
  add(doc(), "visibilitychange", onFocus, false);
  if (W.__slServer) applyStatus(W.__slServer);
  S.timers.push(setInterval(() => { try { decorate(); autoTick(); } catch (e) {} }, 500));
  S.timers.push(setInterval(pollTick, 5000));
  S.timers.push(setTimeout(() => { if (!S.hookAt) fetchStatus(); }, 1500));
  try { const ui = doc().getElementById && doc().getElementById("ui"); if (ui && typeof W.MutationObserver === "function") { const mo = new W.MutationObserver(() => { try { decorate(); } catch (e) {} }); mo.observe(ui, { childList: true }); S.mo = mo; } } catch (e) {}
  try { decorate(); } catch (e) {}
  return api;
}
export function stopAll() { try { S.mo && S.mo.disconnect(); } catch (e) {} S.mo = null; S.timers.forEach(t => { clearInterval(t); clearTimeout(t); }); S.timers = []; S.listeners.forEach(([t, e, f, c]) => { try { t.removeEventListener(e, f, c); } catch (x) {} }); S.listeners = []; S.started = false; endTeaser("stop"); closePicker(); }
export const api = { VERSION, start, stop: stopAll, isLive, applyStatus, fetchStatus, openPicker, closePicker, pickMain, pickStory, playTeaser, endTeaser, broadcastPlay, decorate, ownerCards, inBleach, S, TEXT };
W.SLStoryLaunch = api;
if (W.__slStoryLaunchAuto !== false && (W.document || globalThis.document)) start();
