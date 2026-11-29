/* Shinobi Legacy: Remastered - weathered cairn (up11).
   Loaded on demand by clone.js only when the player is close to it.
   No marker, label, quest, log entry or minimap hint anywhere. */
const W = (typeof window !== "undefined") ? window : globalThis;

export const TCFG = {
  buildR: 150, dropR: 230,        // props exist only near the spot
  foundR: 10,                     // stepping into the hollow counts as finding it
  talkR: 2.3,                     // reach for the cairn
  ringR: 8,                       // stay inside during the trial
  startFrac: 0.9,                 // chakra must be this full to begin
  floorFrac: 0.2,                 // fall below this share of max chakra and the seal breaks
  sealDrain: 0.012,               // seal pulls this share of max chakra per second
  waves: [3, 5, 8],               // clones needed at once, per wave
  firstAt: 3, windowS: 9, gapS: 3,
  retryMs: 45000
};

let A = null;            // clone.js api
const st = { built:false, root:null, cairn:null, echo:[], ring:null, trial:null, retryAt:0, lastToast:0, ui:null };

function prof(){ return A.profile(); }
function rec(p){ p = p || prof(); if(!p) return null; if(!p.cl2 || typeof p.cl2 !== "object") p.cl2 = {}; return p.cl2; }
function known(p){ return !!(p && (p.unlocked||[]).includes("multiclone")); }
function say(m){ const t = A.now(); if(t - st.lastToast < 1200) return; st.lastToast = t; A.toast(m); }
function center(){ const [x, z] = A.anchor(); return { x, z, y: A.groundY(x, z, 0) }; }

/* which requirement is missing, in order; "" means the trial may begin */
export function check(p, pl, t){
  if(!p || !pl || pl.dead) return "player";
  if(known(p) || (p.cl2 && p.cl2.mu)) return "done";
  const c = center();
  if(Math.hypot(pl.pos.x - c.x, pl.pos.z - c.z) > TCFG.foundR) return "place";
  if(!(p.cl2 && p.cl2.f)) return "place";
  if(A.maxChakraOf(pl) < A.CFG.unlock.maxChakra) return "maxChakra";
  if(t < st.retryAt) return "retry";
  if((pl.chakra||0) < (pl.maxChakra||A.maxChakraOf(pl))*TCFG.startFrac) return "chakra";
  if(st.trial) return "busy";
  return "";
}

function build(){
  const C = A.ctx(); const g = A.game();
  if(!C || !C.T3 || !g || !g.scene) return false;
  const T = C.T3, c = center();
  const root = new T.Group(); root.name = "slCairn";
  const stone = new T.MeshToonMaterial({ color: 0x7c4630 }), stone2 = new T.MeshToonMaterial({ color: 0x8e5638 });
  const sizes = [[0.62, 0.34], [0.46, 0.28], [0.3, 0.22]];
  let y = 0;
  sizes.forEach(([r, h], i) => {
    const m = new T.Mesh(new T.IcosahedronGeometry(r, 0), i % 2 ? stone2 : stone);
    m.scale.set(1, h / r, 1); y += h * (i ? 0.95 : 0.6); m.position.set((i - 1) * 0.05, y, (i % 2) * 0.04); m.rotation.y = i * 1.3;
    root.add(m); y += h * 0.35;
  });
  const scroll = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 0.34, 8), new T.MeshToonMaterial({ color: 0xcdbb92 }));
  scroll.rotation.z = Math.PI / 2; scroll.position.set(0.12, y + 0.05, -0.08); root.add(scroll);
  const tie = new T.Mesh(new T.CylinderGeometry(0.056, 0.056, 0.04, 8), new T.MeshToonMaterial({ color: 0x5a2230 }));
  tie.rotation.z = Math.PI / 2; tie.position.copy(scroll.position); root.add(tie);
  for(let i = 0; i < 4; i++){   // loose rubble so the cairn reads as a rockfall from a distance
    const r = new T.Mesh(new T.IcosahedronGeometry(0.18 + (i % 2) * 0.1, 0), stone);
    const a = i * 1.7 + 0.4; r.position.set(Math.sin(a) * 1.1, 0.08, Math.cos(a) * 1.1); r.scale.y = 0.6; root.add(r);
  }
  root.position.set(c.x, c.y, c.z);
  g.scene.add(root);
  st.root = root; st.scene = g.scene; st.cairn = { x: c.x, z: c.z }; st.built = true; st.scroll = scroll;
  W.__SL2ix = interactTarget;
  return true;
}
function unbuild(){
  if(st.trial) end("exit");
  try{
    if(st.root){ st.root.traverse(o => { if(o.isMesh){ o.geometry && o.geometry.dispose(); o.material && o.material.dispose && o.material.dispose(); } }); st.root.parent && st.root.parent.remove(st.root); }
  }catch(e){}
  st.root = null; st.built = false; st.cairn = null; st.scene = null;
  if(W.__SL2ix === interactTarget) W.__SL2ix = null;
}

const TARGET = { type: "npc", amb: 1, label: "Examine the weathered stones", touchLabel: "Examine", npc: { onTalk: () => { try{ talk(); }catch(e){ console.warn(e); } } } };
export function interactTarget(pl){
  if(!st.built || !st.cairn || !pl || pl.dead) return null;
  return Math.hypot(pl.pos.x - st.cairn.x, pl.pos.z - st.cairn.z) < TCFG.talkR ? TARGET : null;
}

export function talk(){
  const p = prof(), g = A.game(), pl = g && g.player;
  const why = check(p, pl, A.now());
  if(why === "done"){ say("The stones are silent now."); return why; }
  if(why === "busy") return why;
  if(why === "place"){ return why; }
  if(why === "maxChakra"){ say("Faded ink. It stays blank, as if your chakra is too shallow to wake it."); return why; }
  if(why === "retry"){ say("The ink is still settling."); return why; }
  if(why === "chakra"){ say("The ink stirs, then waits. It wants a full well of chakra."); return why; }
  if(why) return why;
  start(pl);
  return "";
}

/* ---------- the trial: answer the echoes ---------- */
function start(pl){
  const c = center();
  st.trial = { t: 0, pre: pl.chakra, max: pl.maxChakra || A.maxChakraOf(pl), wave: -1, next: TCFG.firstAt, deadline: 0, need: 0, c };
  A.dismissAll(false);
  A.setTrial(true, (x, z) => Math.hypot(x - c.x, z - c.z) < TCFG.ringR - 0.8);
  ringFx(true);
  A.smoke(c.x, c.y + 1, c.z, 20);
  say("The seal wakes. Hold your chakra and answer every echo.");
  ui("Stay in the circle");
}
export function tickTrial(dt){
  const T = st.trial; if(!T) return;
  const g = A.game(), pl = g && g.player;
  if(!pl || pl.dead) return end("fail", "Your focus broke.");
  T.t += dt;
  if(Math.hypot(pl.pos.x - T.c.x, pl.pos.z - T.c.z) > TCFG.ringR) return end("exit", "You stepped out of the circle. The seal goes quiet.");
  pl.chakra = Math.max(0, (pl.chakra||0) - T.max * TCFG.sealDrain * dt);
  if(pl.chakra < T.max * TCFG.floorFrac) return end("fail", "Your chakra ran too low and the seal broke.");
  if(T.wave < 0 || T.need === 0){
    if(T.t >= T.next){
      T.wave++;
      if(T.wave >= TCFG.waves.length) return end("ok");
      T.need = TCFG.waves[T.wave]; T.deadline = T.t + TCFG.windowS;
      echoFx(T.need);
    }
    ui(T.wave < 0 ? "Steady..." : "The echoes fade");
    return;
  }
  const have = A.count6();
  const left = Math.max(0, Math.ceil(T.deadline - T.t));
  ui("Echoes " + Math.min(have, T.need) + "/" + T.need + " \u00b7 " + left + "s");
  litEcho(have);
  if(have >= T.need){
    A.dismissAll(false);          // the echoes take the clones that answered them
    echoFx(0);
    T.need = 0; T.next = T.t + TCFG.gapS;
    return;
  }
  if(T.t > T.deadline) return end("fail", "The echoes faded before you could answer them.");
}
function end(kind, msg){
  const T = st.trial; if(!T) return;
  st.trial = null;
  const g = A.game(), pl = g && g.player;
  A.setTrial(false);
  A.dismissAll(kind !== "exit");
  ringFx(false); echoFx(0); ui(null);
  if(kind === "ok"){
    const won = A.unlockSealed();
    A.smoke(T.c.x, T.c.y + 1.5, T.c.z, 40);
    try{ g && g.shake && g.shake(0.5); }catch(e){}
    if(st.scroll) st.scroll.visible = false;
    st.lastToast = 0;
    say(won ? "The seal accepts you. Slot 7 awakens." : "The stones are silent now.");
    return;
  }
  // a failed or abandoned trial leaves nothing behind and hands back what the seal took
  if(pl && !pl.dead) pl.chakra = Math.min(pl.maxChakra || T.pre, Math.max(pl.chakra||0, T.pre));
  st.retryAt = A.now() + (kind === "fail" ? TCFG.retryMs : TCFG.retryMs / 3);
  st.lastToast = 0;
  if(msg) say(msg);
}

/* ---------- light visuals ---------- */
function ringFx(on){
  try{
    if(st.ring){ st.ring.parent && st.ring.parent.remove(st.ring); st.ring.geometry.dispose(); st.ring.material.dispose(); st.ring = null; }
    if(!on) return;
    const C = A.ctx(), g = A.game(); if(!C || !g) return;
    const T = C.T3, c = center();
    const m = new T.Mesh(new T.RingGeometry(TCFG.ringR - 0.25, TCFG.ringR, 48), new T.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.35, side: T.DoubleSide, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(c.x, c.y + 0.08, c.z); g.scene.add(m); st.ring = m;
  }catch(e){}
}
function echoFx(n){
  try{
    for(const e of st.echo){ e.parent && e.parent.remove(e); e.geometry.dispose(); e.material.dispose(); }
    st.echo = [];
    if(!n) return;
    const C = A.ctx(), g = A.game(); if(!C || !g) return;
    const T = C.T3, c = center();
    for(let i = 0; i < n; i++){
      const a = (i / n) * Math.PI * 2;
      const m = new T.Mesh(new T.SphereGeometry(0.28, 10, 8), new T.MeshBasicMaterial({ color: 0x6f7f9a, transparent: true, opacity: 0.55, depthWrite: false }));
      const x = c.x + Math.sin(a) * (TCFG.ringR - 1), z = c.z + Math.cos(a) * (TCFG.ringR - 1);
      m.position.set(x, A.groundY(x, z, c.y) + 1.4, z); g.scene.add(m); st.echo.push(m);
      A.smoke(x, m.position.y - 0.4, z, 4);
    }
  }catch(e){}
}
function litEcho(k){ st.echo.forEach((m, i) => { try{ m.material.color.setHex(i < k ? 0x9fd8ff : 0x6f7f9a); m.material.opacity = i < k ? 0.9 : 0.55; }catch(e){} }); }
function ui(text){
  try{
    if(!W.document || !document.body) return;
    if(!st.ui){ if(text == null) return; st.ui = document.createElement("div"); st.ui.style.cssText = "position:fixed;left:50%;top:22%;transform:translateX(-50%);z-index:31;pointer-events:none;color:#dff1ff;font:700 15px system-ui,sans-serif;text-shadow:0 2px 6px #000;letter-spacing:.04em"; document.body.appendChild(st.ui); }
    if(text == null){ st.ui.remove(); st.ui = null; return; }
    if(st.ui.textContent !== text) st.ui.textContent = text;
  }catch(e){}
}

/* ---------- per frame, driven by clone.js ---------- */
function tick(dt, t){
  try{
    const g = A.game(), pl = g && g.player;
    const playing = !!(W.SL && W.SL.playing) && !(W.SL && W.SL.realmOpen);
    if(st.built && g && g.scene !== st.scene) unbuild();   // world switched under us
    if(!g || !playing || !A.openWorldOn() || A.bleachOn()){ if(st.built) unbuild(); return; }
    if(!pl) return;
    const c = center(), d = Math.hypot(pl.pos.x - c.x, pl.pos.z - c.z);
    if(!st.built && d < TCFG.buildR) build();
    else if(st.built && d > TCFG.dropR) unbuild();
    if(d < TCFG.foundR){ const r = rec(); if(r && !r.f){ r.f = Date.now(); try{ W.__SL2saveProfile && W.__SL2saveProfile(); }catch(e){} } }
    if(st.built && st.scroll) st.scroll.visible = !known(prof());
    if(st.trial) tickTrial(dt);
  }catch(e){ console.warn("cairn", e); }
}
function away(){ if(st.built) unbuild(); }

export function init(api){
  A = api;
  const site = { tick, away, inside: null };
  try{ W.addEventListener && W.addEventListener("pagehide", () => { try{ if(st.trial) end("exit"); }catch(e){} }); }catch(e){}
  return site;
}
export const __test = { st, start, end, build, unbuild, tick, center };
