/* up142 "THE LIVING SHINOBI CHRONICLES": the cinematic intro's director (DOM, renderer, clock, input, hand-off).
   Same contract as intro2.js: play(ctx, done) -> handle | null, ctx from game.js Qw() ({T3, app, settings, isTouch,
   buildCharacter, applyPose, SEEN, ...}). game.js only imports this file when the switch is on
   (window.__slIntro142 / localStorage slIntro142, "0"/false wins); otherwise intro2 plays exactly as before.
   - One clock: master time t is read from the AudioContext while sound runs, else from the frame timer. Every
     camera key, actor pose, light, subtitle and title letter is sampled from t, and every music cue is scheduled on
     the audio clock at the same t, so picture and sound cannot drift apart.
   - One AudioContext (intro142_audio.js): a second play() closes the first run before it starts.
   - Skip: the Skip button (always visible), Esc / Enter, or press-and-hold anywhere for 0.6 s.
   - End or skip: all sound stops, the menu is revealed (same hand-off as intro2), then every geometry, material,
     texture, the renderer and the context are disposed and done() is called (game.js goes on to character creation).
   Names and designs are original. No voices: the narration is the animated subtitles. */
import { VERSION, TITLE, LEN, SCENES, sceneAt, camAt, actorAt, poseAt, lightAt, dofAt, subsAt, cutAt, audioCues, pickTier, LOOKS, SPEAKERS, TITLE_AT, creatureAt, clamp, EASE } from "./intro142_data.js";
import { Score, activeScore } from "./intro142_audio.js";
import { World } from "./intro142_world.js";

export { VERSION };
const HOLD_MS = 600, FADE_SKIP = .7, FADE_END = 1.0;
let RUN = null;                                   // the one live run (module-wide)
export function activeRun(){ return RUN; }

function mk(D, tag, cls, parent, text){ const e = D.createElement(tag); if(cls) e.className = cls; if(text != null) e.textContent = text; if(parent) parent.appendChild(e); return e; }

export function play(ctx, done, opts = {}){
  ctx = ctx || {};
  const W = opts.W || ctx.W || globalThis, D = W.document;
  if(!D) { done && done(); return null; }
  // never two runs, never two scores
  if(RUN) try{ RUN.abort(); }catch(e){}
  try{ const a = activeScore(); a && a.close(); }catch(e){}
  const T = ctx.T3 || {}, settings = ctx.settings || {};
  const query = (() => { try{ return W.location ? W.location.search || "" : ""; }catch(e){ return ""; } })();
  const nav = W.navigator || {};
  const tier = Object.assign({}, pickTier({ settings, query, mem: nav.deviceMemory, cores: nav.hardwareConcurrency, touch: !!ctx.isTouch }));
  const calm = (() => { try{ return !!(W.matchMedia && W.matchMedia("(prefers-reduced-motion: reduce)").matches); }catch(e){ return false; } })();
  const perf = () => (W.performance && W.performance.now ? W.performance.now() : Date.now());
  const raf = f => (W.requestAnimationFrame ? W.requestAnimationFrame(f) : W.setTimeout(() => f(perf()), 16));
  const caf = id => { try{ W.cancelAnimationFrame ? W.cancelAnimationFrame(id) : W.clearTimeout(id); }catch(e){} };

  // ---------------- stylesheet (index.html links it; this covers a page that doesn't)
  try{ if(!D.getElementById("intro142css") && D.head){ const l = D.createElement("link"); l.id = "intro142css"; l.rel = "stylesheet"; l.href = new URL("intro142.css", import.meta.url).href; D.head.appendChild(l); } }catch(e){}

  // ---------------- DOM
  const root = mk(D, "div", "intro intro142"); root.id = "intro";
  root.setAttribute("role", "dialog"); root.setAttribute("aria-label", TITLE);
  const canvas = mk(D, "canvas", "i142-cv", root);
  const vign = mk(D, "div", "i142-vign", root);
  const barT = mk(D, "div", "i142-bar i142-top", root), barB = mk(D, "div", "i142-bar i142-bot", root);
  const cut = mk(D, "div", "i142-cut", root);
  const card = mk(D, "div", "i142-card", root), cardA = mk(D, "div", "i142-cardA", card), cardB = mk(D, "div", "i142-cardB", card);
  const subs = mk(D, "div", "i142-subs", root); subs.id = "introSubs"; subs.setAttribute("aria-live", "polite");
  const title = mk(D, "div", "i142-title", root), tMain = mk(D, "div", "i142-tMain", title), tRule = mk(D, "div", "i142-tRule", title), tSub = mk(D, "div", "i142-tSub", title, "SHINOBI LEGACY \u00B7 REMASTERED");
  const letters = [...TITLE].map(ch => { const s = mk(D, "span", "i142-l", tMain, ch === " " ? "\u00A0" : ch); return s; });
  const load = mk(D, "div", "i142-load", root), loadTxt = mk(D, "div", "i142-loadTxt", load, "\u2726"), loadBar = mk(D, "div", "i142-loadBar", load), loadFill = mk(D, "div", "i142-loadFill", loadBar);
  const skip = mk(D, "button", "i142-btn i142-skip", root, "Skip \u25B8"); skip.id = "introSkip"; skip.type = "button"; skip.setAttribute("aria-label", "Skip intro (Esc)");
  const ring = mk(D, "div", "i142-hold", root), ringTxt = mk(D, "div", "i142-holdTxt", ring, ctx.isTouch ? "Hold to skip" : "Hold to skip \u00B7 Esc");
  const snd = mk(D, "button", "i142-btn i142-snd", root, "\uD83D\uDD0A Tap for sound"); snd.id = "introSound"; snd.type = "button"; snd.style.display = "none";
  (D.querySelector("#ui") || D.body).appendChild(root); D.body.classList.add("introOn");
  if(ctx.app) ctx.app.introActive = true;

  // ---------------- renderer
  let R;
  try{ R = new T.WebGLRenderer({ canvas, antialias: tier.name !== "low", powerPreference: "high-performance" }); }
  catch(e){ console.warn("intro142 renderer", e); root.remove(); D.body.classList.remove("introOn"); done && done(); return null; }
  try{ R.outputColorSpace = T.SRGBColorSpace; R.setPixelRatio(Math.min(W.devicePixelRatio || 1, tier.pr)); if(tier.shadows && R.shadowMap){ R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; } }catch(e){}
  const cam = new T.PerspectiveCamera(50, 16 / 9, .1, 1600);
  const world = new World(T, tier, { W });
  const score = new Score(settings, W);
  const actors = {};
  let rafId = 0, ended = false, finished = false, started = false, aborted = false;
  // clock: t is continuous across source switches (frame timer <-> audio clock)
  let tNow = 0, src = "none", anchor = 0, lastFrame = 0, hidden = false, hold = 0, slow = 0, frames = 0, seekTo = -1;
  const cues = audioCues(), cueDone = new Uint8Array(cues.length);
  const state = { tier: tier.name, frames: 0, cuesScheduled: 0, src: "none", ended: false, skipped: false, reason: "" };

  const resize = () => { const w = W.innerWidth || 1280, h = W.innerHeight || 720; try{ R.setSize(w, h, false); }catch(e){} cam.aspect = w / Math.max(1, h); try{ cam.updateProjectionMatrix(); }catch(e){} };
  resize();

  // ---------------- build: world + the two brothers, in small tasks so no frame stalls
  const tick = () => new Promise(r => W.setTimeout(r, 0));
  const steps = 9; let stepN = 0; const progress = () => { stepN++; try{ loadFill.style.width = Math.round(stepN / steps * 100) + "%"; }catch(e){} };
  const ready = (async () => {
    try{
      await tick(); if(aborted) return false;
      const ok = await world.build(() => { progress(); return aborted ? Promise.resolve() : tick(); });
      if(!ok || aborted) return false;
      for(const id of ["A", "B"]){ await tick(); if(aborted) return false; progress();
        try{ const m = ctx.buildCharacter ? ctx.buildCharacter(LOOKS[id].ap, { outline: !!tier.outline }) : null;
          if(m && m.root){ const p = m.parts || {}; const sh0 = [p.armL && p.armL.sh ? p.armL.sh.position.clone() : null, p.armR && p.armR.sh ? p.armR.sh.position.clone() : null];
            m.root.traverse && m.root.traverse(o => { if(o.isMesh){ o.castShadow = !!tier.shadows; } });
            world.scene.add(m.root); actors[id] = { m, sh0, seed: id === "A" ? 0 : 1.7 };
            // an ember aura that wakes on Crimson in the creature scene (original effect, registered for dispose)
            if(id === "A"){ const s = world._sprite(world.tBlob, 0xff5a1e, true, 0); s.scale.set(3.2, 4.2, 1); world.scene.add(s); actors[id].aura = s; } } }
        catch(e){ console.warn("intro142 fighter", e); } }
      return true;
    }catch(e){ console.warn("intro142 build", e); return false; }
  })().then(ok => { if(aborted || ended) return false; if(!ok){ end(true, "build"); return false; } start(); return true; });

  function start(){
    started = true; load.classList.add("gone");
    score.resume(); lastFrame = perf(); setSrc(); syncAudio(tNow);
    rafId = raf(frame);
  }
  // ---------------- clock
  function audioOn(){ return !!(score.ok && score.running && !score.stopped); }
  function setSrc(){ const want = audioOn() ? "audio" : "timer"; if(want === src) return false;
    src = want; anchor = want === "audio" ? score.now() - tNow : perf() / 1000 - tNow; state.src = src; return true; }
  function clock(){
    if(seekTo >= 0){ tNow = seekTo; seekTo = -1; src = "none"; setSrc(); syncAudio(tNow); return tNow; }
    if(hidden) { lastFrame = perf(); return tNow; }
    if(setSrc() && src === "audio") syncAudio(tNow);
    const t = src === "audio" ? score.now() - anchor : perf() / 1000 - anchor;
    tNow = Math.max(tNow, Math.min(LEN, t)); return tNow;
  }
  /* (re)start the music and bed that belong at t, and drop every cue already in the past (no burst on unlock) */
  function syncAudio(t){
    for(let i = 0; i < cues.length; i++) if(cues[i].t < t - .05) cueDone[i] = 1;
    if(!audioOn()) return; const S = sceneAt(t); score.setMusic(S.music);
    let bed = null; for(const c of cues) if(c.k === "bed" && c.t <= t) bed = c; if(bed) score.setBed(bed.bed, bed.v);
  }
  function scheduleCues(t){
    const on = audioOn();
    for(let i = 0; i < cues.length; i++){ if(cueDone[i]) continue; const c = cues[i]; if(c.t > t + .3) break;
      cueDone[i] = 1; if(on){ score.cue(c, anchor + c.t); state.cuesScheduled++; } }
    if(on) score.tick();
  }
  // ---------------- per frame
  function frame(ts){
    rafId = 0; if(finished) return;
    const n = perf(), dt = Math.min(.1, (n - lastFrame) / 1000); lastFrame = n; frames++; state.frames = frames;
    if(!ended){ slow = dt > .045 ? slow + 1 : Math.max(0, slow - 2); if(slow > 75) degrade(); }
    const t = ended ? tNow : clock();
    if(!ended) scheduleCues(t);
    try{ render(t); }catch(e){ console.warn("intro142 frame", e); if(!ended) end(true, "error"); }
    // hold-to-skip
    if(hold && !ended){ const k = clamp((n - hold) / HOLD_MS); ring.style.setProperty && ring.style.setProperty("--k", k.toFixed(3)); ring.classList.add("on"); if(k >= 1){ state.reason = "hold"; end(true, "hold"); } }
    else ring.classList.remove("on");
    snd.style.display = !ended && score.ok && !score.running ? "" : "none";
    if(!ended && t >= LEN - 1e-3){ end(false, "end"); }
    if(!finished) rafId = raf(frame);
  }
  function degrade(){ slow = 0; try{ if(R.getPixelRatio && R.getPixelRatio() > 1) R.setPixelRatio(1); else if(R.shadowMap && R.shadowMap.enabled){ R.shadowMap.enabled = false; } state.degraded = (state.degraded || 0) + 1; }catch(e){} }

  function render(t){
    const c = camAt(t, { calm });
    cam.position.set(c.pos[0], c.pos[1], c.pos[2]); cam.lookAt(c.look[0], c.look[1], c.look[2]); if(c.roll && cam.rotateZ) cam.rotateZ(c.roll);
    if(Math.abs(cam.fov - c.fov) > 1e-3){ cam.fov = c.fov; try{ cam.updateProjectionMatrix(); }catch(e){} }
    const L = lightAt(t), dof = dofAt(t); world.update(t, cam, L, dof);
    const C = creatureAt(t);
    for(const id in actors){ const a = actors[id], s = actorAt(id, t), r = a.m.root; r.visible = s.visible; if(!s.visible) continue;
      r.position.set(s.x, s.y, s.z); r.rotation.y = s.face;
      // dt = 1 snaps the pose fully: the pose is a pure function of t (no smoothing state to drift or desync)
      if(ctx.applyPose) try{ ctx.applyPose(a.m, poseAt(s.pose, s.local, a.seed), a.sh0, 1); }catch(e){}
      if(a.aura){ const k = sceneAt(t).id === "creature" ? C.glow : sceneAt(t).id === "clash" ? .8 : 0; a.aura.position.set(s.x, s.y + 1.1, s.z); a.aura.material.opacity = k * (.35 + C.breathe * .15); a.aura.visible = k > .01; } }
    R.render(world.scene, cam);
    overlay(t);
  }
  // ---------------- DOM layers (all pure in t)
  let subKey = "";
  const subEls = new Map();
  function overlay(t){
    // letterbox: cinematic bars during the story, opening up for the title
    const bars = t < 70 ? EASE.io(clamp((t - .4) / 1.6)) : 1 - EASE.io(clamp((t - 70) / 1.2));
    barT.style.height = barB.style.height = (bars * 9).toFixed(2) + "vh";
    const L = lightAt(t); vign.style.opacity = (.55 + (t > 50 && t < 62 ? .3 : 0) + L.flash * -.2).toFixed(3);
    // cuts
    const k = cutAt(t);
    if(k && k.k > .002){ cut.className = "i142-cut k-" + k.kind; let o = k.k;
      if(k.kind === "ink"){ cut.style.setProperty && cut.style.setProperty("--r", ((1 - k.k) * 110).toFixed(1) + "%"); o = 1; }
      cut.style.opacity = o.toFixed(3); }
    else cut.style.opacity = "0";
    // scene title cards (location names): ink-wipe in, hold, drift out
    const S = sceneAt(t), lt = t - S.t0;
    if(S.title && lt > .5 && lt < 4.6){ if(card.dataset.id !== S.id){ card.dataset.id = S.id; cardA.textContent = S.title[0]; cardB.textContent = S.title[1]; }
      const kin = EASE.out(clamp((lt - .5) / .9)), kout = EASE.io(clamp((lt - 3.8) / .8));
      card.style.opacity = (kin * (1 - kout)).toFixed(3); cardA.style.clipPath = "inset(0 " + ((1 - kin) * 100).toFixed(1) + "% 0 0)";
      card.style.transform = "translateY(" + ((1 - kin) * 10 - kout * 8).toFixed(1) + "px)"; cardB.style.opacity = clamp((lt - 1.1) / .6).toFixed(3); }
    else card.style.opacity = "0";
    // subtitles: words rise in one by one, the line breathes out at the end
    const act = subsAt(t), key = act.map(s => s.i).join(",");
    if(key !== subKey){ subKey = key; for(const [i, e] of subEls) if(!act.some(s => s.i === i)){ e.el.remove(); subEls.delete(i); }
      for(const s of act) if(!subEls.has(s.i)){ const sp = SPEAKERS[s.who] || SPEAKERS.n, line = mk(D, "div", "i142-line w-" + s.who, subs);
        if(sp[0]){ const nm = mk(D, "div", "i142-who", line, sp[0]); nm.style.color = sp[1]; }
        const tx = mk(D, "div", "i142-txt", line); const words = s.text.split(" ").map((w, j) => { const e = mk(D, "span", "i142-w", tx, w + " "); return e; });
        subEls.set(s.i, { el: line, words, s }); } }
    for(const s of act){ const e = subEls.get(s.i); if(!e) continue; const lt2 = t - s.t, out = clamp((s.t + s.d - t) / .45);
      e.el.style.opacity = out.toFixed(3);
      const per = Math.min(.09, (s.d * .45) / Math.max(1, e.words.length));
      e.words.forEach((w, j) => { const k2 = EASE.out(clamp((lt2 - j * per) / .32)); w.style.opacity = k2.toFixed(3); w.style.transform = "translateY(" + ((1 - k2) * .5).toFixed(2) + "em)"; w.style.filter = k2 < .99 ? "blur(" + ((1 - k2) * 4).toFixed(1) + "px)" : ""; }); }
    // the title reveal: letters strike in one by one, a gold rule draws, the game name follows
    if(t >= TITLE_AT.lettersIn - .2){ title.style.opacity = (1 - EASE.io(clamp((t - TITLE_AT.out) / .8))).toFixed(3);
      letters.forEach((l, i) => { const k2 = clamp((t - TITLE_AT.lettersIn - i * TITLE_AT.perLetter) / .5), e = EASE.out(k2);
        l.style.opacity = e.toFixed(3); l.style.transform = "scale(" + (1.8 - .8 * e).toFixed(3) + ")"; l.style.filter = k2 < 1 ? "blur(" + ((1 - e) * 10).toFixed(1) + "px)" : "";
        l.style.textShadow = "0 0 " + (6 + (1 - e) * 30).toFixed(0) + "px rgba(255,170,80," + (.5 + (1 - e) * .5).toFixed(2) + ")"; });
      const rk = EASE.io(clamp((t - (TITLE_AT.lettersIn + letters.length * TITLE_AT.perLetter)) / 1.2)); tRule.style.transform = "scaleX(" + rk.toFixed(3) + ")";
      const sk = EASE.out(clamp((t - TITLE_AT.subIn) / 1)); tSub.style.opacity = sk.toFixed(3); tSub.style.letterSpacing = (1.1 - sk * .55).toFixed(3) + "em"; }
    else title.style.opacity = "0";
  }

  // ---------------- end / skip: same hand-off as intro2 (menu reveal, SEEN flag, introActive off)
  function reveal(fade){
    try{ W.sessionStorage && W.sessionStorage.setItem(ctx.SEEN || "slIntroSeen", "1"); }catch(e){}
    D.body.classList.remove("introOn"); if(ctx.app) ctx.app.introActive = false;
    const m = D.querySelector("#mainMenu"); if(m){ m.classList.remove("reveal"); void m.offsetWidth; m.classList.add("reveal"); }
    root.style.transition = "opacity " + fade + "s ease"; root.style.opacity = "0"; root.style.pointerEvents = "none";
    skip.style.display = snd.style.display = "none"; ring.classList.remove("on");
  }
  function end(skipped, why){
    if(ended || finished) return; ended = true; state.ended = true; state.skipped = !!skipped; state.reason = why || (skipped ? "skip" : "end");
    hold = 0; const fade = skipped ? FADE_SKIP : FADE_END;
    try{ score.stopAll(skipped ? .2 : .6); }catch(e){}            // every voice of the score stops now
    reveal(fade);
    if(!rafId && started) rafId = raf(frame);                     // keep the last frame alive under the fade
    W.setTimeout(() => { dispose(); done && done(); }, fade * 1000 + 120);
  }
  function dispose(){
    if(finished) return; finished = true; aborted = true; caf(rafId); rafId = 0;
    W.removeEventListener("keydown", onKey); W.removeEventListener("resize", resize); W.removeEventListener("pointerup", onUp); W.removeEventListener("pointercancel", onUp); W.removeEventListener("blur", onUp);
    if(D.removeEventListener) D.removeEventListener("visibilitychange", onVis);
    try{ score.close(); }catch(e){}
    for(const id in actors){ const a = actors[id]; try{ a.m.root.traverse(o => { if(o.geometry && !(o.geometry.userData && o.geometry.userData.shared)) try{ o.geometry.dispose(); }catch(e){} }); }catch(e){} try{ a.m.root.parent && a.m.root.parent.remove(a.m.root); }catch(e){} delete actors[id]; }
    try{ world.dispose(); }catch(e){ console.warn("intro142 dispose", e); }
    try{ R.renderLists && R.renderLists.dispose(); }catch(e){} try{ R.dispose(); }catch(e){} try{ R.forceContextLoss(); }catch(e){}
    try{ root.remove(); }catch(e){} subEls.clear();
    if(D.body.classList.contains("introOn") && !ended) D.body.classList.remove("introOn");
    if(RUN === handle) RUN = null; if(W.__intro142 === handle) try{ delete W.__intro142; }catch(e){ W.__intro142 = null; }
    handle.disposed = true;
  }
  /* a newer play() replaced this one: free everything at once and still hand control back */
  function abort(){ if(finished) return; aborted = true; if(!ended){ ended = true; state.ended = true; state.reason = "replaced"; try{ score.stopAll(.01); }catch(e){} D.body.classList.remove("introOn"); if(ctx.app) ctx.app.introActive = false; }
    dispose(); done && done(); }

  // ---------------- input
  const onKey = e => { if(e.repeat || e.altKey || e.ctrlKey || e.metaKey) return; if(e.key === "Escape" || e.key === "Esc" || e.key === "Enter"){ try{ e.preventDefault && e.preventDefault(); }catch(x){} state.reason = "key"; end(true, "key"); } };
  const onUp = () => { hold = 0; };
  const onVis = () => { const h = D.visibilityState === "hidden"; if(h === hidden) return; hidden = h;
    try{ if(h){ score.ok && score.ac.suspend && score.ac.suspend(); } else { score.resume(); lastFrame = perf(); src = "none"; setSrc(); } }catch(e){} };
  skip.addEventListener("click", e => { e.stopPropagation && e.stopPropagation(); end(true, "button"); });
  skip.addEventListener("pointerdown", e => { e.stopPropagation && e.stopPropagation(); });
  snd.addEventListener("click", e => { e.stopPropagation && e.stopPropagation(); score.resume(); });
  snd.addEventListener("pointerdown", e => { e.stopPropagation && e.stopPropagation(); });
  // a tap unlocks sound (browsers need a gesture); holding it skips
  root.addEventListener("pointerdown", e => { if(ended) return; if(e.target === skip || e.target === snd) return; score.resume(); hold = perf(); });
  W.addEventListener("keydown", onKey); W.addEventListener("resize", resize); W.addEventListener("pointerup", onUp); W.addEventListener("pointercancel", onUp); W.addEventListener("blur", onUp);
  if(D.addEventListener) D.addEventListener("visibilitychange", onVis);
  try{ canvas.addEventListener && canvas.addEventListener("webglcontextlost", e => { try{ e.preventDefault(); }catch(x){} end(true, "contextlost"); }); }catch(e){}

  const handle = {
    version: VERSION, LEN, ready, tier: tier.name, disposed: false, state,
    end: () => end(true, "api"), abort, dispose: () => { if(!ended) end(true, "api"); else dispose(); },
    get t(){ return tNow; }, get ended(){ return ended; },
    seek(t){ seekTo = clamp(+t || 0, 0, LEN); },
    hold(on){ hold = on ? perf() : 0; },
    counts(){ const c = world.disposed ? { geos: 0, mats: 0, texs: 0, particles: 0 } : world.counts(); c.actors = Object.keys(actors).length; c.audio = score.ac && score.ac.state !== "closed" ? 1 : 0; c.nodes = score.nodes ? score.nodes.size : 0; return c; },
    score, world
  };
  RUN = handle; try{ W.__intro142 = handle; }catch(e){}
  return handle;
}
