/* ============================================================
   Shinobi Legacy: Remastered - THE PATH OF THE SAGE (up81b)
   Six Paths Sage Mode questline for every tailed-beast holder.

   NPC      The Wandering Sage, on the Forgotten Summit (a rock mesa
            with a spiral stair path and a shrine, on a level pad in
            the Frostcrown Range). Pale robes, blue-white chakra aura,
            floating blue quest icon, [E] Speak to Sage. Remembers
            every finished objective (and can replay its teachings).
   Quests   1 The Forgotten Sage       find and speak to the Sage
            2 Control Within           hold Tailed Beast Mode 60 s, survive   -> KCM 1
            3 The Six Sacred Seals     activate six glowing blue altars
            4 The Beast Within         Spirit Gate -> private Spirit Realm,
                                       defeat your Inner Beast, come back    -> KCM 2 (+ Sage+KCM 2)
            5 The Sage's Final Trial   three waves, then the Summit Guardian
            6 Awakening of the Six Paths  back to the Sage, final words,
                                       awakening sequence (skippable)        -> SO6P
            Achievement: SIX PATHS AWAKENED.
   Unlocks  per account, for every beast (formLock asks lock() here).
            Owner overrides (godmode, formGrant) still unlock everything.
            Baryon stays Nine-Tails only (old rules).
            Existing Nine-Tails players who already met the old KCM /
            SO6P requirements (trust 100 / unsealed / Sage Mode / level)
            are grandfathered: those quests are marked complete once,
            and the Sage can replay their dialogue.
   Markers  only the current objective: a blue beam, a blue glowing
            ground ring, a floating icon with the distance, a minimap /
            world map pin (blue "Path of the Sage" category) and the
            game's own waypoint; boss markers on the Inner Beast and the
            Guardian; interaction rings pulse when you are close.
   Quest UI QUEST: THE PATH OF THE SAGE panel, placed right under the
            game's quest tracker (top right under the minimap with the
            up79 HUD); localStorage slSqAnchor = "tracker" | "right" |
            "left" moves it. Phone layout is compact.
   Realm    private: other players are hidden while you are inside and
            only you are moved. You go back to the exact spot you left
            from on a win, a death, quitting, a reload or a disconnect
            (the boss stays unbeaten unless you won).
   Camera   never touched.
   Save     profile.sageq (v1), additive; saved through the game's own
            profile save (local + cloud).
   Off      window.__slSageQuest = false or localStorage slSageQuest = "0"
            (formLock then uses the old rules).
   Loaded from index.html as <script type="module" src="sagequest.js?v=up81b">.
   ============================================================ */
import { scaleForm, palFor } from "./kbeast.js?v=up81b";
const W = typeof window !== "undefined" ? window : globalThis;
export const VER = "up81b";
const now = () => (W.performance && W.performance.now ? W.performance.now() : Date.now());
const wall = () => Date.now();
const hyp = Math.hypot, TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/* ---------- config ---------- */
export const CFG = {
  summit: { at: [-1650, -3050], R: 9.6, H: 21, rampR: 12.4, rise: .4, ang: .165, stepW: 3.4, build: 520, drop: 600 },
  trial: { at: [-1650, -2975], R: 22, leave: 80 },
  realm: { at: [-3330, -3330], R: 24 },
  seals: [[262, -418], [-618, 262], [982, 418], [-302, 982], [1352, -902], [-1302, -2402]],
  sealBuild: 320, sealDrop: 380, hold: 60, talkR: 3.2, useR: 2.8, stepUp: .45,
  waves: [3, 4, 5], saveDebounceMs: 4000, uiMs: 250,
};
export const QUESTS = [
  { n: 1, id: "sage", title: "The Forgotten Sage", obj: "Find and speak to the Wandering Sage." },
  { n: 2, id: "control", title: "Control Within", obj: "Activate Tailed Beast Mode and hold it for 60 seconds. Survive.", unlocks: "KCM 1" },
  { n: 3, id: "seals", title: "The Six Sacred Seals", obj: "Find and activate the ancient seals." },
  { n: 4, id: "beast", title: "The Beast Within", obj: "Pass the Spirit Gate and defeat your Inner Beast.", unlocks: "KCM 2" },
  { n: 5, id: "trial", title: "The Sage's Final Trial", obj: "Defeat three waves at the Trial Grounds, then the Guardian." },
  { n: 6, id: "awaken", title: "Awakening of the Six Paths", obj: "Return to the Wandering Sage.", unlocks: "Six Paths Sage Mode" },
];
export const NEED = { kcm1: 2, kcm2: 4, sagekcm: 4, so6p: 6 };
export const SAGE = "The Wandering Sage";
const DLG = {
  nobeast: ["...You climbed all this way, and yet I feel no second heartbeat in you.", "The Path of the Sage is walked by those who carry a tailed beast. Come back when one is sealed within you."],
  1: ["So. Someone finally found the Forgotten Summit.", "I am the Wandering Sage. I have watched beast-holders burn themselves out for a hundred years.", "Your beast's chakra and your own still pull in two directions. The Path of the Sage teaches them to move as one.", "First: call your beast's power out and hold it. One full minute. Do not fall."],
  2: ["The cloak is fire on your skin. Breathe with it, not against it.", "Hold your Tailed Beast Mode for sixty seconds, and stay standing."],
  3: ["You held it. Your beast's chakra now answers you: the first chakra mode is yours.", "Six Sacred Seals sleep across these lands, each on a blue altar. Wake all six. They are marked for you, one at a time."],
  4: ["The seals are awake, and the Spirit Gate behind me is open.", "Inside waits the part of your beast that still hates you. Defeat it in the Spirit Realm, then come back to this world."],
  5: ["You faced the beast within and came back. Your link mode is unlocked.", "One trial remains: three waves at the Trial Grounds below, and then the Guardian of this summit."],
  6: ["The Guardian kneels. The summit has judged you.", "Close your eyes. Let the six paths open."],
  done: ["Six Paths. You carry what few ever have. Use it gently.", "I will be here, if you ever want to hear the old teachings again."],
  nobeast152: ["...You climbed all this way, and yet I feel no second heartbeat in you.", "The Path of the Sage needs a tailed beast sealed within you. I can only teach one who carries a beast.", "Seal a tailed beast within you first, then climb back up to me. The summit will wait."],
  hint4: ["The Spirit Gate stands at the edge of the shrine. Step through when you are ready."],
  hint5: ["The Trial Grounds are at the foot of the summit, to the south. Touch the trial stone to begin."],
};

/* ---------- small context helpers ---------- */
let _c = null, _cT = -1e9;
export function ctx() { const t = now(); if (!_c || t - _cT > 2000) { try { _c = W.__SL2cctx ? W.__SL2cctx() : null; } catch (e) { _c = null; } _cT = t; } return _c; }
const ex = () => W.__SL2ex2k || null;
export const profile = () => (W.SL && W.SL.profile) || null;
export const game = () => (W.SL && W.SL.game) || null;
let _on = true, _onT = -1e9;
export function on() {
  if (W.__slSageQuest === false) return false;
  const t = now(); if (t - _onT < 1000 && !S.test) return _on; _onT = t;
  try { _on = !(W.localStorage && W.localStorage.getItem("slSageQuest") === "0"); } catch (e) { _on = true; }
  return _on;
}
export function ground(x, z) {
  try { const c = ctx(); if (c && c.groundAt) return c.groundAt(x, z); const E = ex(); if (E && E.gy) return E.gy(x, z); } catch (e) {}
  return 0;
}
function wet(x, z) { try { const E = ex(); return !!(E && E.wet && E.wet(x, z)); } catch (e) { return false; } }
function T3() { const c = ctx(); return c && c.T3 || null; }
function bus() { const c = ctx(); return c && c.bus || null; }
function toast(text, kind) { try { const b = bus(); b && b.emit("toast", { text, kind: kind || "good" }); } catch (e) {} }
function sfx(n) { try { const c = ctx(); c && c.sfx && c.sfx[n] && c.sfx[n](); } catch (e) {} }
function isMobile() { try { return !!(W.SL && W.SL.isTouch); } catch (e) { return false; } }
function lowFx() { try { const s = W.SL; return !!(s && (s.isTouch || (s.settings && s.settings.quality === "low") || s.perfLevel === "low")); } catch (e) { return false; } }

/* up152: Wandering Sage guidance fix. Kill switch: window.__slSage152 = false or localStorage slSage152 = "0" */
let _f152 = true, _f152T = -1e9;
export function on152() {
  if (W.__slSage152 === false) return false;
  const t = now(); if (t - _f152T < 1000 && !S.test) return _f152; _f152T = t;
  try { _f152 = !(W.localStorage && W.localStorage.getItem("slSage152") === "0"); } catch (e) { _f152 = true; }
  return _f152;
}

/* ---------- state ---------- */
export const S = {
  booted: false, attached: false, test: false, prof: null, game: null, player: null, frame: 0, lastT: 0, lastSave: 0, dirty: false, err: 0,
  spots: {}, built: {}, marker: null, foes: [], teles: [], run: null, realm: null, pendingReturn: null, awaken: null, dlg: null,
  hold: 0, uiSig: "", hid: new Set(), wpKey: "", notes: [], stats: { built: 0, disposed: 0, geo: 0, geoFreed: 0, mat: 0, matFreed: 0 },
};
let KM = null;   // kmode.js (buildShroud, activation)
export function setKmode(m) { KM = m; }

/* ---------- save model ---------- */
export function blank() { return { v: 1, c: 0, at: {}, seals: [0, 0, 0, 0, 0, 0], met: 0, realm: null, ach: 0, achShown: 0, gf: null, gfDone: 0, rp: 0 }; }
export function st(prof) {
  prof = prof || profile(); if (!prof) return null;
  let q = prof.sageq;
  if (!q || q.v !== 1 || typeof q !== "object") q = prof.sageq = blank();
  if (!Array.isArray(q.seals) || q.seals.length !== 6) q.seals = [0, 1, 2, 3, 4, 5].map((i) => (q.seals && q.seals[i] ? 1 : 0));
  if (!q.at || typeof q.at !== "object") q.at = {};
  q.c = clamp(q.c | 0, 0, 6);
  return q;
}
export function save(force) {
  S.dirty = true; const t = wall();
  if (force || S.test || t - S.lastSave > CFG.saveDebounceMs) { S.lastSave = t; S.dirty = false; try { W.__SL2saveProfile && W.__SL2saveProfile(); } catch (e) {} }
}
export const done = (n, prof) => { const q = st(prof); return !!q && q.c >= n; };
export const current = (prof) => { const q = st(prof); return q ? (q.c >= 6 ? 0 : q.c + 1) : 0; };

/* grandfathering: once per profile, read the old Nine-Tails requirements */
export function grandfather(prof) {
  const q = st(prof); if (!q || q.gfDone) return q ? q.gf : null;
  q.gfDone = 1;
  const pw = prof.powers || {}, lv = Number(prof.level) || 1;
  const tr = (pw.trust && pw.trust.ninetails) || 0, uns = !!(pw.unsealed && pw.unsealed.ninetails), nine = pw.beast === "ninetails" || tr > 0 || uns;
  if (!nine) return null;
  let c = 0;
  if ((tr >= 100 || uns) && lv >= 10) c = 2;
  if (uns && lv >= 14) c = 4;
  if (uns && pw.sage && lv >= 25) c = 6;
  if (c > q.c) {
    const t = wall(); for (let n = q.c + 1; n <= c; n++) q.at[n] = q.at[n] || t;
    if (c >= 3) q.seals = [1, 1, 1, 1, 1, 1];
    q.c = c; q.met = 1; if (c >= 6) { q.ach = 1; q.achShown = 1; }
    q.gf = { c, at: t };
    save(true);
  }
  return q.gf;
}

/* ---------- unlocks (formLock) and stats (formStat) ---------- */
const SHORT = { kcm1: "KCM 1", kcm2: "KCM 2", sagekcm: "Sage+KCM2", so6p: "SO6P" };
export function lockMsg(form) {
  const n = NEED[form];
  return n === 6 ? `${SHORT[form]}: complete all six quests of The Path of the Sage` : `${SHORT[form]}: complete "${QUESTS[n - 1].title}" (The Path of the Sage)`;
}
export function lock(self, form) {
  if (!on() || !(form in NEED)) return undefined;
  const p = self && self.p, s = self && self.pw; if (!p) return undefined;
  if (p.godmode || (s && s.formGrant)) return null;
  const q = st(p); if (!q) return undefined;
  if (!q.gfDone) grandfather(p);
  return q.c >= NEED[form] ? null : lockMsg(form);
}
export function stat(d, beast, beastId, form) {
  if (!on() || !d) return d;
  return scaleForm(d, beast, beastId);
}

/* ---------- places ---------- */
export function resolveSpot(key, x, z) {
  const k = key + ":" + x + "," + z; if (S.spots[k]) return S.spots[k];
  let out = [x, z];
  if (wet(x, z)) { outer: for (let r = 6; r <= 120; r += 6) for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, px = Math.round(x + Math.cos(a) * r), pz = Math.round(z + Math.sin(a) * r); if (!wet(px, pz)) { out = [px, pz]; break outer; } } }
  return (S.spots[k] = out);
}
/* the summit: a rock mesa on the flat pad, a spiral stair path, the shrine on top */
let SUM = null;
export function summitGeo() {
  if (SUM) return SUM;
  const c = CFG.summit, [cx, cz] = c.at;
  let gMin = 1e9, gMax = -1e9;
  for (let r = 0; r <= c.rampR + 2; r += 3) for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, g = ground(cx + Math.cos(a) * r, cz + Math.sin(a) * r); if (g < gMin) gMin = g; if (g > gMax) gMax = g; }
  const top = gMax + c.H, a0 = Math.PI / 2;   // the path starts on the south side (+z, towards the Trial Grounds)
  const steps = []; const y0 = ground(cx + Math.cos(a0) * c.rampR, cz + Math.sin(a0) * c.rampR);
  const n = Math.ceil((top - y0) / c.rise);
  for (let i = 1; i <= n; i++) { const a = a0 + i * c.ang; steps.push({ k: "c", x: cx + Math.cos(a) * c.rampR, z: cz + Math.sin(a) * c.rampR, r: c.stepW / 2, top: Math.min(top, y0 + i * c.rise), a }); }
  const core = { k: "c", x: cx, z: cz, r: c.R, top }, ready = !!((ctx() && ctx().groundAt) || (ex() && ex().gy));
  const out = { cx, cz, top, gMin, gMax, y0, steps, core, box: [cx - c.rampR - 6, cx + c.rampR + 6, cz - c.rampR - 6, cz + c.rampR + 6],
    sage: { x: cx - 2.2, y: top, z: cz - 1.4 }, gate: { x: cx + 5.6, y: top, z: cz - 3.2 }, foot: { x: cx + Math.cos(a0) * (c.rampR + 4), z: cz + Math.sin(a0) * (c.rampR + 4) } };
  if (ready) SUM = out;   // never cache heights read before the terrain exists
  return out;
}
export const sagePos = () => summitGeo().sage;
export const gatePos = () => summitGeo().gate;
export function trialPos() { const [x, z] = CFG.trial.at; return { x, y: ground(x, z), z }; }
export function sealPos(i) { const [x, z] = resolveSpot("seal" + i, CFG.seals[i][0], CFG.seals[i][1]); return { x, y: ground(x, z), z }; }
export function realmPos() { const [x, z] = CFG.realm.at; return { x, y: ground(x, z), z }; }
const PR = .45;
export function floorHook(pos, g) {
  if (!pos || !on()) return g;
  let f = g;
  if (S.realm && S.realm.active) {   // the realm's edge: an invisible wall
    const R = realmPos(), dx = pos.x - R.x, dz = pos.z - R.z, d = hyp(dx, dz), m = CFG.realm.R - 1.2;
    if (d > m) { pos.x = R.x + dx / d * m; pos.z = R.z + dz / d * m; }
    return f;
  }
  if (!SUM) return f;
  const b = SUM.box; if (pos.x < b[0] || pos.x > b[1] || pos.z < b[2] || pos.z > b[3]) return f;
  const s = SUM.core, dx = pos.x - s.x, dz = pos.z - s.z, d = hyp(dx, dz);
  if (d < s.r + PR) {
    if (pos.y >= s.top - CFG.stepUp) { if (s.top > f) f = s.top; }
    else { const k = d || 1e-3, R = s.r + PR; pos.x = s.x + (d ? dx / k : 1) * R; pos.z = s.z + (d ? dz / k : 0) * R; }
  }
  for (const t of SUM.steps) { const ex_ = pos.x - t.x, ez = pos.z - t.z; if (ex_ * ex_ + ez * ez < t.r * t.r && pos.y >= t.top - CFG.stepUp && t.top > f) f = t.top; }
  return f;
}

/* ---------- three.js pieces ---------- */
function mkMat(T, col, op, add, side) {
  const m = new T.MeshBasicMaterial({ color: col, transparent: op < 1, opacity: op, depthWrite: !(op < 1), blending: add ? T.AdditiveBlending : T.NormalBlending, side: side || 0, fog: !add });
  S.stats.mat++; return m;
}
function solidMat(T, col) { const m = T.MeshToonMaterial ? new T.MeshToonMaterial({ color: col }) : new T.MeshBasicMaterial({ color: col }); S.stats.mat++; return m; }
// frees what this module made; a subtree flagged userData.sqShared (a game character) is only detached
function freeTree(root) {
  if (!root) return;
  root.parent && root.parent.remove(root);
  const seen = new Set();   // a geometry or material shared by several meshes is freed (and counted) once
  const walk = (o) => {
    if (o.userData && o.userData.sqShared) return;
    if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); S.stats.geoFreed++; }
    const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of ms) { if (seen.has(m)) continue; seen.add(m); if (m.map && m.map.dispose) m.map.dispose(); m.dispose(); S.stats.matFreed++; }
    for (const c of o.children) walk(c);
  };
  walk(root);
}
// one geometry for many boxes turned about Y (the stair path): one draw call
function mergeBoxes(T, w, h, d, list) {
  const box = new T.BoxGeometry(w, h, d), P = box.getAttribute("position"), N = box.getAttribute("normal"), I = box.index, nv = P.count;
  const BG = Object.getPrototypeOf(T.SphereGeometry), BA = P.constructor;
  const pos = new Float32Array(nv * 3 * list.length), nor = new Float32Array(nv * 3 * list.length), idx = [];
  list.forEach((b, k) => {
    const c = Math.cos(b.ry), s_ = Math.sin(b.ry), o = k * nv;
    for (let i = 0; i < nv; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i), j = (o + i) * 3;
      pos[j] = b.x + x * c + z * s_; pos[j + 1] = b.y + y; pos[j + 2] = b.z - x * s_ + z * c;
      nor[j] = nx * c + nz * s_; nor[j + 1] = ny; nor[j + 2] = -nx * s_ + nz * c;
    }
    for (let j = 0; j < I.count; j++) idx.push(I.getX(j) + o);
  });
  box.dispose();
  const g = new BG(); g.setAttribute("position", new BA(pos, 3)); g.setAttribute("normal", new BA(nor, 3)); g.setIndex(idx); g.computeBoundingSphere && g.computeBoundingSphere();
  S.stats.geo++; return g;
}
function geo(g) { S.stats.geo++; return g; }
function label(text, color, size) { try { const c = ctx(); if (!c || !c.textSprite) return null; return c.textSprite(text, { color: color || "#bfe6ff", size: size || 30 }); } catch (e) { return null; } }
function scene() { const g = game(); return g && g.scene || null; }

/* the Wandering Sage: pale robes, long white hair, blue-white aura, floating blue icon */
function buildSage(T) {
  const c = ctx(), G = new T.Group(); G.name = "sqSage";
  let body = null;
  try { const ch = c && c.buildCharacter && c.buildCharacter({ body: "male", hairstyle: "long", hair: "#eef4ff", eyes: "#7fd0ff", outfit: "#dfe8f4", headband: "none" }, { npc: true, cloak: "#2c4a7a", scale: 1.04 }); body = ch && ch.root; } catch (e) { body = null; }
  if (!body) { body = new T.Group(); const m = new T.Mesh(geo(new T.CylinderGeometry(.32, .42, 1.7, 10)), solidMat(T, 0xdfe8f4)); m.position.y = .85; body.add(m); }
  if (body.userData) body.userData.sqShared = !!(ctx() && ctx().buildCharacter); G.add(body); G.userData.body = body;
  const aura = new T.Mesh(geo(new T.SphereGeometry(1, 16, 12)), mkMat(T, 0x7fd0ff, .16, true, T.BackSide)); aura.scale.set(.75, 1.15, .75); aura.position.y = 1; G.add(aura); G.userData.aura = aura;
  const ring = new T.Mesh(geo(new T.RingGeometry(.9, 1.25, 40)), mkMat(T, 0xbfe8ff, .55, true, T.DoubleSide)); ring.rotation.x = -Math.PI / 2; ring.position.y = .05; G.add(ring); G.userData.ring = ring;
  const icon = new T.Mesh(geo(new T.OctahedronGeometry(.26, 0)), mkMat(T, 0x3fb8ff, .95, true)); icon.position.y = 2.75; icon.scale.set(1, 1.6, 1); G.add(icon); G.userData.icon = icon;
  const tg = label(SAGE, "#bfe6ff", 28); if (tg) { tg.position.y = 2.35; G.add(tg); }
  S.stats.built++;
  return G;
}
function buildSummit(T) {
  const g = summitGeo(), root = new T.Group(); root.name = "sqSummit";
  const rock = solidMat(T, 0x596170), stone = solidMat(T, 0x8d96a6), dark = solidMat(T, 0x2b3240);
  const h = g.top - g.gMin + 2, mesa = new T.Mesh(geo(new T.CylinderGeometry(CFG.summit.R - .3, CFG.summit.R + .9, h, 18, 3)), rock); mesa.position.set(g.cx, g.gMin - 2 + h / 2, g.cz); root.add(mesa);
  const cap = new T.Mesh(geo(new T.CylinderGeometry(CFG.summit.R + .15, CFG.summit.R - .3, .5, 18)), stone); cap.position.set(g.cx, g.top - .25, g.cz); root.add(cap);
  // the stair path: one instanced mesh, each step a solid block down to the pad
  const stairs = new T.Mesh(mergeBoxes(T, 2.05, 3, CFG.summit.stepW, g.steps.map((s) => ({ x: s.x, y: s.top - 1.5, z: s.z, ry: -s.a }))), stone); stairs.name = "sqStairs"; root.add(stairs);
  // shrine: a stone gate, four lanterns, an altar and the Spirit Gate
  const post = geo(new T.CylinderGeometry(.22, .26, 3.4, 8)), beam = geo(new T.BoxGeometry(3.6, .3, .38));
  for (const sx of [-1.5, 1.5]) { const p = new T.Mesh(post, dark); p.position.set(g.cx + sx, g.top + 1.7, g.cz + 5.2); root.add(p); }
  const b1 = new T.Mesh(beam, dark); b1.position.set(g.cx, g.top + 3.35, g.cz + 5.2); root.add(b1); const b2 = new T.Mesh(beam, dark); b2.scale.set(.85, .8, .9); b2.position.set(g.cx, g.top + 2.8, g.cz + 5.2); root.add(b2);
  const lan = geo(new T.BoxGeometry(.5, 1.1, .5)), glow = mkMat(T, 0x8fdcff, .9, true), lg = geo(new T.BoxGeometry(.3, .26, .3));
  for (const [lx, lz] of [[-4.5, 2.5], [4.5, 2.5], [-4.5, -4.5], [4.5, -4.5]]) { const L = new T.Mesh(lan, stone); L.position.set(g.cx + lx, g.top + .55, g.cz + lz); root.add(L); const lgM = new T.Mesh(lg, glow); lgM.position.set(g.cx + lx, g.top + 1.2, g.cz + lz); root.add(lgM); }
  const alt = new T.Mesh(geo(new T.BoxGeometry(1.6, .9, 1)), stone); alt.position.set(g.cx - 2.2, g.top + .45, g.cz - 3.6); root.add(alt);
  const gate = new T.Group(); gate.position.set(g.gate.x, g.gate.y, g.gate.z); gate.rotation.y = -Math.PI / 2.6;
  const gr = new T.Mesh(geo(new T.TorusGeometry(1.5, .12, 8, 40)), mkMat(T, 0x7fd0ff, .95, true)); gr.position.y = 1.7; gate.add(gr);
  const gd = new T.Mesh(geo(new T.CircleGeometry(1.45, 40)), mkMat(T, 0x1a3a7a, .7, true, T.DoubleSide)); gd.position.y = 1.7; gate.add(gd);
  root.add(gate); root.userData.gate = { gr, gd, group: gate };
  const sage = buildSage(T); sage.position.set(g.sage.x, g.sage.y, g.sage.z); sage.rotation.y = Math.PI * .85; root.add(sage); root.userData.sage = sage;
  if (on152()) { const ss = buildStairSign(T, g); root.add(ss); root.userData.stairSign = ss; }   // up152
  S.stats.built++;
  return root;
}
// up152: a sign at the foot of the south spiral stairs (part of the summit tree, freed with it)
function buildStairSign(T, g) {
  const f = g.foot, G = new T.Group(); G.name = "sqStairSign"; G.position.set(f.x, ground(f.x, f.z), f.z);
  const wood = solidMat(T, 0x6b4a2e), post = new T.Mesh(geo(new T.CylinderGeometry(.12, .14, 2.6, 6)), wood); post.position.y = 1.3; G.add(post);
  const board = new T.Mesh(geo(new T.BoxGeometry(1.7, .7, .12)), solidMat(T, 0x9a7650)); board.position.y = 2.2; G.add(board);
  const arrow = new T.Mesh(geo(new T.ConeGeometry(.32, .6, 4)), mkMat(T, 0x8fdcff, .95, true)); arrow.position.y = 3.05; G.add(arrow);
  const ring = new T.Mesh(geo(new T.RingGeometry(1.6, 2, 32)), mkMat(T, 0x5fc8ff, .55, true, T.DoubleSide)); ring.rotation.x = -Math.PI / 2; ring.position.y = .06; G.add(ring);
  G.userData.arrow = arrow; G.userData.ring = ring;
  return G;
}
// up152: a tall, cheap light beam over the summit, seen from about 1500 m (two open cylinders, no fog, no depth write)
export const B152 = { show: 1600, drop: 1750, near: 45, H: 320, R: 2.6 };
function buildBeacon(T) {
  const G = new T.Group(); G.name = "sqBeacon152";
  const beam = new T.Mesh(geo(new T.CylinderGeometry(B152.R, B152.R * 1.6, B152.H, 10, 1, true)), mkMat(T, 0x8fdcff, .3, true, T.DoubleSide)); beam.position.y = B152.H / 2; G.add(beam);
  const core = new T.Mesh(geo(new T.CylinderGeometry(B152.R * .35, B152.R * .5, B152.H, 6, 1, true)), mkMat(T, 0xe8f8ff, .5, true, T.DoubleSide)); core.position.y = B152.H / 2; G.add(core);
  for (const m of [beam, core]) { m.material.depthWrite = false; m.renderOrder = 5; m.frustumCulled = false; }
  G.userData.beam = beam; G.userData.core = core; S.stats.built++;
  return G;
}
function beaconFree() { if (!S.beacon152) return; try { freeTree(S.beacon152); } catch (e) {} S.beacon152 = null; S.stats.disposed++; }
export function beaconStep(pl, dt) {
  const q = st(), s = summitGeo(), d = pl ? hyp(pl.pos.x - s.cx, pl.pos.z - s.cz) : 1e9;
  if (!(q && q.c < 6 && on152()) || (S.realm && S.realm.active) || d > B152.drop) { beaconFree(); return null; }
  let B = S.beacon152;
  if (!B) { if (d > B152.show) return null; const T = T3(), sc = scene(); if (!T || !sc) return null; B = S.beacon152 = buildBeacon(T); }
  const sc = scene(); if (sc && B.parent !== sc) sc.add(B);
  if (d < B152.near) { B.visible = false; return B; }
  B.visible = true;
  // the camera's far plane is often much nearer than 1500 m: past it, draw the beam on the same line of sight, scaled to look the same
  const g = game(), cam = g && g.camera, cp = (cam && cam.position) || pl.pos, far = cam && cam.far > 0 ? cam.far : 1e9;
  const by = s.gMin, ey = cp.y || 0, D = Math.hypot(s.cx - cp.x, by - ey, s.cz - cp.z) || 1, lim = far * .85, Dm = Math.hypot(D, B152.H);
  const k = Dm > lim ? lim / Dm : 1;
  B.position.set(cp.x + (s.cx - cp.x) * k, ey + (by - ey) * k, cp.z + (s.cz - cp.z) * k); B.scale.set(k, k, k); B.userData.k = k;
  const t = now() / 1000, fade = clamp((d - B152.near) / 60, 0, 1) * clamp((B152.show - d) / 100 + 1, 0, 1);
  B.userData.beam.material.opacity = (.24 + .08 * Math.sin(t * 1.6)) * fade; B.userData.core.material.opacity = (.42 + .1 * Math.sin(t * 2.3)) * fade;
  return B;
}
// up152: one toast, the first time The Path of the Sage's first step is active (flag in the profile, plus a localStorage copy)
export const TOAST152 = "The Forgotten Summit is marked on your map (far north-west)";
function lsKey152() { const p = profile(); return "slSage152Toast:" + String((p && (p.name || p.id)) || "_").slice(0, 40); }
export function toastStep152(q, pl) {
  if (!q || q.t152 || !on152()) return false;
  let seen = false; try { seen = !!(W.localStorage && W.localStorage.getItem(lsKey152()) === "1"); } catch (e) {}
  q.t152 = 1; try { W.localStorage && W.localStorage.setItem(lsKey152(), "1"); } catch (e) {}
  save(true);
  if (seen) return false;
  const s = summitGeo(); if (pl && hyp(pl.pos.x - s.cx, pl.pos.z - s.cz) < 150) return false;   // already there: no need
  S.toast152 = (S.toast152 | 0) + 1; toast(TOAST152, "good");
  return true;
}
function buildTrialStone(T) {
  const p = trialPos(), root = new T.Group(); root.name = "sqTrial"; root.position.set(p.x, p.y, p.z);
  const ob = new T.Mesh(geo(new T.CylinderGeometry(.5, .8, 3.2, 6)), solidMat(T, 0x6c7486)); ob.position.y = 1.6; root.add(ob);
  const rn = new T.Mesh(geo(new T.TorusGeometry(.95, .06, 6, 30)), mkMat(T, 0x5fc8ff, .9, true)); rn.position.y = 1.7; rn.rotation.x = Math.PI / 2; root.add(rn); root.userData.rune = rn;
  const ar = new T.Mesh(geo(new T.RingGeometry(CFG.trial.R - .5, CFG.trial.R, 64)), mkMat(T, 0x3fb8ff, .0, true, T.DoubleSide)); ar.rotation.x = -Math.PI / 2; ar.position.y = .08; root.add(ar); root.userData.arena = ar;
  S.stats.built++;
  return root;
}
function buildSeal(T, i) {
  const p = sealPos(i), root = new T.Group(); root.name = "sqSeal" + i; root.position.set(p.x, p.y, p.z);
  const ped = new T.Mesh(geo(new T.CylinderGeometry(1.1, 1.4, 1, 8)), solidMat(T, 0x737c8c)); ped.position.y = .5; root.add(ped);
  const top = new T.Mesh(geo(new T.CircleGeometry(.95, 32)), mkMat(T, 0x2f9cff, .85, true, T.DoubleSide)); top.rotation.x = -Math.PI / 2; top.position.y = 1.02; root.add(top);
  const glyph = new T.Mesh(geo(new T.TorusGeometry(.55, .05, 6, 6)), mkMat(T, 0xbfe8ff, .9, true)); glyph.position.y = 1.9; root.add(glyph);
  const glyph2 = new T.Mesh(geo(new T.TorusGeometry(.38, .04, 6, 24)), mkMat(T, 0x7fd0ff, .9, true)); glyph2.position.y = 1.9; root.add(glyph2);
  root.userData = { top, glyph, glyph2, i };
  S.stats.built++;
  return root;
}

/* ---------- the objective marker (only one) ---------- */
function buildMarker(T) {
  const G = new T.Group(); G.name = "sqMarker";
  const beam = new T.Mesh(geo(new T.CylinderGeometry(.9, .9, 140, 12, 1, true)), mkMat(T, 0x3fb8ff, .28, true, T.DoubleSide)); beam.position.y = 70; beam.renderOrder = 3; G.add(beam);
  const ring = new T.Mesh(geo(new T.RingGeometry(1.6, 2.1, 48)), mkMat(T, 0x5fc8ff, .85, true, T.DoubleSide)); ring.rotation.x = -Math.PI / 2; ring.position.y = .08; G.add(ring);
  const disc = new T.Mesh(geo(new T.CircleGeometry(1.6, 40)), mkMat(T, 0x1f6aff, .25, true, T.DoubleSide)); disc.rotation.x = -Math.PI / 2; disc.position.y = .06; G.add(disc);
  const icon = new T.Mesh(geo(new T.OctahedronGeometry(.45, 0)), mkMat(T, 0x7fd0ff, .95, true)); icon.position.y = 5; icon.scale.set(1, 1.5, 1); G.add(icon);
  const boss = new T.Mesh(geo(new T.TorusGeometry(.5, .1, 6, 3)), mkMat(T, 0xc06aff, .95, true)); boss.position.y = 5; boss.visible = false; G.add(boss);
  S.stats.built++;
  return { G, beam, ring, disc, icon, boss, tag: null, tagTxt: "", key: "" };
}
function setTag(M, text) {
  if (M.tagTxt === text) return; M.tagTxt = text;
  if (M.tag) { freeTree(M.tag); M.tag = null; }
  const t = text ? label(text, "#cfeeff", 26) : null; if (t) { t.position.y = 6.3; M.G.add(t); M.tag = t; }
}

/* ---------- foes (waves, Guardian, Inner Beast) ---------- */
const v3 = (x, y, z) => { const T = T3(); return T ? new T.Vector3(x, y, z) : { x, y, z, clone() { return v3(this.x, this.y, this.z); }, set(a, b, c) { this.x = a; this.y = b; this.z = c; return this; } }; };
export function spawnFoe(spec, x, z) {
  const g = game(), c = ctx(); if (!g || !c || !c.Enemy) return null;
  let e = null;
  try { e = new c.Enemy(g, { kind: "rogue", home: v3(x, 0, z), level: spec.lvl || 1, outline: g.quality === "high" }); } catch (err) { return null; }
  e.adminSpawn = true; e.sq = { spec, t: 1.5 + Math.random() * 2 };
  e.name = spec.name; e.maxHp = e.hp = Math.round(e.maxHp * (spec.hp || 1)); e.dmg = (e.dmg || 10) * (spec.dmg || 1); e.aggro = true;
  if (spec.boss) e.isQuestBoss = true;
  try {
    if (e.tag && e.tag.parent) e.tag.parent.remove(e.tag);
    e.tag = c.textSprite ? c.textSprite((spec.boss ? "\u2726 " : "") + spec.name + " \u00b7 Lv " + spec.lvl, { color: spec.boss ? "#c9a8ff" : "#bfe0ff", size: 30 }) : null;
    if (e.tag && e.model && e.model.root) { e.tag.position.y = 2.5; e.model.root.add(e.tag); }
    if (spec.look && e.model && e.model.root) spec.look(e);
  } catch (err) {}
  try { g.enemies.push(e); } catch (err) {}
  try { g.fx && g.fx.smoke && g.fx.smoke(v3(x, ground(x, z) + 1, z), 18); } catch (err) {}
  if (spec.boss) { try { c.bus && c.bus.emit("bossIntro", { name: spec.name, title: spec.title || "" }); } catch (err) {} try { W.SLHud && W.SLHud.target && W.SLHud.target.show({ name: spec.name, level: spec.lvl, hp: e.hp, maxHp: e.maxHp, title: spec.title, kind: "boss" }, { ttl: 4 }); } catch (err) {} }
  S.foes.push(e);
  return e;
}
export function despawnFoes() {
  const g = game();
  for (const e of S.foes.splice(0)) {
    try { e.sq && e.sq.shroud && e.sq.shroud.dispose(); } catch (x) {}
    try { if (!e.dead) { e.dead = true; e.sqGone = true; e.remove && e.remove(); } } catch (x) {}
    try { if (g && g.enemies) { const k = g.enemies.indexOf(e); if (k >= 0) g.enemies.splice(k, 1); } } catch (x) {}
    try { e.model && e.model.root && e.model.root.parent && e.model.root.parent.remove(e.model.root); } catch (x) {}
    try { e.model && e.model.root && e.model.root.traverse((o) => { const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; for (const m of ms) if (m.userData && m.userData.sqClone) { m.dispose(); S.stats.matFreed++; } }); } catch (x) {}
    try { e.sq && e.sq.aura && (e.sq.aura.geometry.dispose(), e.sq.aura.material.dispose(), S.stats.geoFreed++, S.stats.matFreed++); } catch (x) {}
  }
  clearTeles();
}
function tint(e, col, k) {
  try { e.model.root.traverse((o) => { if (!o.isMesh || !o.material || o.isSprite) return; const ms = Array.isArray(o.material) ? o.material : [o.material]; o.material = ms.map((m) => { const n = m.clone(); n.userData = { ...(n.userData || {}), sqClone: 1 }; S.stats.mat++; if (n.color) n.color.lerp(new (T3().Color)(col), k); return n; }); if (o.material.length === 1) o.material = o.material[0]; }); } catch (x) {}
}
function plLevel() { const p = profile(); return Math.max(1, Number(p && p.level) || 1); }
function beastOf() { try { const g = game(), pw = g && g.powers; const r = pw && pw.beast ? pw.beast() : null; const id = profile() && profile().powers && profile().powers.beast; return r ? { r, id } : null; } catch (e) { return null; } }
const hurtFrac = (frac, from) => { const g = game(), pl = g && g.player; if (!pl || pl.dead) return; const dmg = Math.max(1, (pl.maxHp || 100) * frac); try { const c = ctx(); if (c && c.applyHit) { c.applyHit(g, pl, { dmg, from: { pos: from || pl.pos, team: "enemy" }, kind: "jutsu" }); return; } } catch (e) {} pl.hp = Math.max(0, (pl.hp || 0) - dmg); };
/* telegraphed area attacks: a ring on the ground, then the hit */
export function tele(x, z, r, delay, frac, col) {
  const T = T3(), sc = scene(); let m = null;
  if (T && sc) { m = new T.Mesh(geo(new T.RingGeometry(Math.max(.1, r - .35), r, 40)), mkMat(T, col || 0xb05aff, .8, true, T.DoubleSide)); m.rotation.x = -Math.PI / 2; m.position.set(x, ground(x, z) + .1, z); sc.add(m); }
  const t = { x, z, r, t: 0, delay, frac, m }; S.teles.push(t); return t;
}
function teleStep(dt) {
  const g = game(), pl = g && g.player;
  for (let i = S.teles.length - 1; i >= 0; i--) {
    const t = S.teles[i]; t.t += dt;
    if (t.m) { t.m.material.opacity = .35 + .5 * Math.abs(Math.sin(t.t * 9)); }
    if (t.t >= t.delay) { if (pl && !pl.dead && hyp(pl.pos.x - t.x, pl.pos.z - t.z) < t.r) hurtFrac(t.frac, { x: t.x, y: pl.pos.y, z: t.z }); if (t.m) freeTree(t.m); S.teles.splice(i, 1); }
  }
}
function clearTeles() { for (const t of S.teles) if (t.m) freeTree(t.m); S.teles.length = 0; }
function specials(dt, pl) {
  for (const e of S.foes) {
    if (e.dead || !e.sq || !e.sq.spec.boss) continue;
    e.sq.t -= dt; if (e.sq.t > 0) continue;
    const d = hyp(pl.pos.x - e.pos.x, pl.pos.z - e.pos.z), kind = e.sq.spec.kind;
    if (kind === "inner") {
      if (d < 6) { tele(e.pos.x, e.pos.z, 5.2, 1, .12, 0x8a3aff); e.sq.t = 3.6; }                     // Tail Sweep
      else { tele(pl.pos.x, pl.pos.z, 3.6, 1.25, .16, 0xff3a8a); e.sq.t = 4.2; }                    // Dark Beast Bomb
    } else {
      if (d < 6) { tele(e.pos.x, e.pos.z, 5.6, 1.1, .13, 0x5fc8ff); e.sq.t = 3.4; }                     // Summit Slam
      else { for (let k = 0; k < 3; k++) { const a = Math.random() * TAU, r = k ? 2.6 : 0; tele(pl.pos.x + Math.cos(a) * r, pl.pos.z + Math.sin(a) * r, 2.4, 1 + k * .25, .1, 0x7fd0ff); } e.sq.t = 4.6; }   // Six-Seal Lances
    }
  }
}

/* ---------- the Spirit Realm ---------- */
function remotes() { try { const F = W.__slFast, mp = F && F.cfg && F.cfg.mp; if (mp && mp.remotes && typeof mp.remotes.values === "function") return [...mp.remotes.values()]; } catch (e) {} return []; }
function hideRemotes() { for (const r of remotes()) { const root = r && r.model && r.model.root; if (root && root.visible !== false) { root.visible = false; S.hid.add(root); } } }
function showRemotes() { for (const root of S.hid) { try { root.visible = true; } catch (e) {} } S.hid.clear(); }
function teleport(pl, p) {
  pl.pos.set(p.x, p.y, p.z);
  try { pl.knock && pl.knock.set && pl.knock.set(0, 0, 0); pl.vel && pl.vel.set && pl.vel.set(0, 0, 0); } catch (e) {}
  if (p.yaw != null) { try { if (typeof pl.yaw === "number") pl.yaw = p.yaw; if (pl.model && pl.model.root) pl.model.root.rotation.y = p.yaw; } catch (e) {} }
}
function yawOf(pl) { try { return typeof pl.yaw === "number" ? pl.yaw : pl.model && pl.model.root ? pl.model.root.rotation.y : 0; } catch (e) { return 0; } }
function buildRealm(T, bid, beast) {
  const R = realmPos(), root = new T.Group(); root.name = "sqRealm"; root.position.set(R.x, R.y, R.z);
  const col = (beast && beast.color) || "#ff6a10", tintC = new T.Color(col).lerp(new T.Color(0x05030a), .78).getHex();
  const dome = new T.Mesh(geo(new T.SphereGeometry(CFG.realm.R + 8, 28, 18)), mkMat(T, tintC, .96, false, T.BackSide)); dome.material.depthWrite = false; dome.material.fog = false; dome.renderOrder = -1; root.add(dome);
  const floor = new T.Mesh(geo(new T.CircleGeometry(CFG.realm.R + 2, 56)), mkMat(T, 0x0a0812, .9, false, T.DoubleSide)); floor.rotation.x = -Math.PI / 2; floor.position.y = .04; root.add(floor);
  const edge = new T.Mesh(geo(new T.RingGeometry(CFG.realm.R - 1.4, CFG.realm.R - .8, 64)), mkMat(T, new T.Color(col).getHex(), .7, true, T.DoubleSide)); edge.rotation.x = -Math.PI / 2; edge.position.y = .07; root.add(edge);
  const exitR = new T.Mesh(geo(new T.TorusGeometry(1.2, .1, 6, 32)), mkMat(T, 0x7fd0ff, .9, true)); exitR.position.set(0, 1.5, CFG.realm.R - 4); root.add(exitR); root.userData.exit = exitR;
  S.stats.built++;
  return root;
}
export function realmExitPos() { const R = realmPos(); return { x: R.x, y: R.y, z: R.z + CFG.realm.R - 4 }; }
export function enterRealm() {
  const g = game(), pl = g && g.player, q = st(); if (!pl || !q || S.realm || current() !== 4) return false;
  const T = T3(), b = beastOf(), R = realmPos();
  const from = { x: pl.pos.x, y: pl.pos.y, z: pl.pos.z, yaw: yawOf(pl) };
  q.realm = { from: [from.x, from.y, from.z, from.yaw], t: wall() }; save(true);
  S.realm = { active: true, from, t: 0, boss: null, won: false, wonT: 0, root: null };
  if (T && scene()) { S.realm.root = buildRealm(T, b && b.id, b && b.r); scene().add(S.realm.root); }
  despawnFoes(); S.run = null;
  teleport(pl, { x: R.x, y: R.y + .3, z: R.z + 8, yaw: Math.PI });
  hideRemotes();
  note("Spirit Realm", "Your Inner Beast is waiting.");
  return true;
}
function spawnInner() {
  const R = realmPos(), b = beastOf(), lv = plLevel(), name = "Inner " + ((b && b.r && b.r.name) || "Beast");
  const e = spawnFoe({ name, lvl: lv + 2, hp: 9, dmg: 1.4, boss: 1, kind: "inner", title: "The Beast Within", look: (en) => {
    tint(en, 0x08060c, .85);
    try {
      if (KM && KM.buildShroud && en.model && en.model.parts) {
        const pal = palFor("kcm2", b && b.id, b && b.r) || (KM.themeFor ? KM.themeFor("kcm2", b && b.id, b && b.r) : null);
        const dark = pal ? Object.fromEntries(Object.entries(pal).map(([k, v]) => [k, k === "seal" ? 0xff2a4a : mixHex(v, 0x10041a, k === "rim" || k === "edge" ? .35 : .62)])) : null;
        const C = KM.buildShroud(T3(), { mode: "kcm2", beastId: b && b.id, beast: b && b.r, model: en.model, low: lowFx(), pal: dark });
        en.model.root.add(C.group); en.sq.shroud = C;
      }
    } catch (x) {}
  } }, R.x, R.z - 8);
  if (S.realm) S.realm.boss = e;
  return e;
}
const mixHex = (a, b, f) => { const r = ((a >> 16 & 255) * (1 - f) + (b >> 16 & 255) * f) | 0, g = ((a >> 8 & 255) * (1 - f) + (b >> 8 & 255) * f) | 0, l = ((a & 255) * (1 - f) + (b & 255) * f) | 0; return (r << 16) | (g << 8) | l; };
// why: win | death | quit | left | disconnect (a reload with q.realm still set)
export function exitRealm(why) {
  const g = game(), pl = g && g.player, q = st(), R = S.realm;
  if (!R) return false;
  S.realm = null;
  despawnFoes();
  if (R.root) freeTree(R.root);
  showRemotes();
  if (why === "win") complete(4);
  if (pl && !pl.dead) teleport(pl, R.from);
  // q.realm stays saved until a live frame sees you back at the spot: a death (after the respawn), quitting
  // before that frame, a reload or a disconnect all end at R.from
  S.pendingReturn = R.from; if (q) save(true);
  if (why !== "win") note("Spirit Realm", why === "death" ? "You fell inside the realm. Your Inner Beast still waits." : "You left the Spirit Realm. Your Inner Beast still waits.");
  return true;
}
function realmStep(dt, pl) {
  const R = S.realm; R.t += dt;
  if (pl.dead) { exitRealm("death"); return; }
  hideRemotes();
  if (!R.boss && !R.won && R.t > 1.5) spawnInner();
  if (R.boss && R.boss.dead && !R.won) { R.won = true; R.wonT = 2.5; note("The Beast Within", "Your Inner Beast is defeated."); }
  if (R.won) { R.wonT -= dt; if (R.wonT <= 0) exitRealm("win"); }
  if (R.root && R.root.userData.exit) R.root.userData.exit.rotation.y += dt * 1.5;
  if (R.boss && !R.boss.dead) { const C = realmPos(), dx = R.boss.pos.x - C.x, dz = R.boss.pos.z - C.z, d = hyp(dx, dz), m = CFG.realm.R - 2; if (d > m) { R.boss.pos.x = C.x + dx / d * m; R.boss.pos.z = C.z + dz / d * m; } }
}

/* ---------- the trial ---------- */
export function beginTrial() {
  if (S.run || current() !== 5) return false;
  S.run = { wave: 0, t: 0, guardian: null, gap: 1 };
  note("The Sage's Final Trial", "Wave 1 of 3");
  return true;
}
function guardianLook(e) {
  tint(e, 0xd8e6f4, .55);
  try { const T = T3(), a = new T.Mesh(geo(new T.SphereGeometry(1, 14, 10)), mkMat(T, 0x5fc8ff, .16, true, T.BackSide)); a.scale.set(.8, 1.25, .8); a.position.y = 1; e.model.root.add(a); e.sq.aura = a; } catch (x) {}
}
export function failTrial(why) { if (!S.run) return; S.run = null; despawnFoes(); note("The Sage's Final Trial", why || "The trial resets."); }
function trialStep(dt, pl) {
  const r = S.run, T = trialPos();
  if (pl.dead) { failTrial("You fell. The trial resets."); return; }
  if (hyp(pl.pos.x - T.x, pl.pos.z - T.z) > CFG.trial.leave) { failTrial("You left the Trial Grounds. The trial resets."); return; }
  const alive = S.foes.filter((e) => !e.dead).length;
  if (alive) return;
  r.gap -= dt; if (r.gap > 0) return;
  const lv = plLevel();
  if (r.wave < CFG.waves.length) {
    const n = CFG.waves[r.wave]; r.wave++;
    for (let i = 0; i < n; i++) { const a = i / n * TAU + r.wave, rr = 11; spawnFoe({ name: "Summit Shade", lvl: Math.max(1, lv - 1 + r.wave - 1), hp: 1.2 + r.wave * .25, dmg: 1 + r.wave * .1 }, T.x + Math.cos(a) * rr, T.z + Math.sin(a) * rr); }
    if (r.wave > 1) note("The Sage's Final Trial", "Wave " + r.wave + " of 3");
    r.gap = 2; return;
  }
  if (!r.guardian) { r.guardian = spawnFoe({ name: "Seiran, Warden of the Summit", lvl: lv + 4, hp: 14, dmg: 1.6, boss: 1, kind: "guardian", title: "Summit Guardian", look: guardianLook }, T.x, T.z - 10); note("The Sage's Final Trial", "The Guardian descends."); r.gap = 2; return; }
  if (r.guardian.dead) { S.run = null; despawnFoes(); complete(5); }
}

/* ---------- progression ---------- */
export function complete(n) {
  const q = st(); if (!q || q.c >= n || q.c !== n - 1) return false;
  q.c = n; q.at[n] = wall(); if (n === 1) q.met = 1;
  save(true);
  const Q = QUESTS[n - 1];
  note("Quest complete", "\u2713 " + Q.title);
  if (Q.unlocks) note("Unlocked", Q.unlocks + (n === 2 ? " (KCM 1) for your beast" : n === 4 ? " (KCM 2, and Sage + KCM 2 with Sage Mode)" : ""));
  if (n < 6) note("New quest", QUESTS[n].title);
  sfx("levelup");
  S.wpKey = "";
  return true;
}
export function activateSeal(i) {
  const q = st(); if (!q || current() !== 3 || q.seals[i]) return false;
  q.seals[i] = 1; save(true); sfx("chime");
  const k = q.seals.filter(Boolean).length; note("The Six Sacred Seals", "Seals activated: " + k + "/6");
  if (k >= 6) complete(3);
  S.wpKey = "";
  return true;
}
function note(title, text) {
  S.notes.push({ title, text, t: wall() }); if (S.notes.length > 200) S.notes.shift();
  if (S.test) return;
  try { if (W.SLHud && typeof W.SLHud.notify === "function") { W.SLHud.notify({ type: "quest", title, text, icon: "\u25c6", ttl: 4 }); return; } } catch (e) {}
  toast(title + ": " + text, "good");
}

/* ---------- dialogue ---------- */
export function dialog(lines, onDone) { S.dlg = { lines: lines.slice(), i: 0, onDone: onDone || null }; ui(); }
export function dlgNext() {
  const D = S.dlg; if (!D) return false; D.i++;
  if (D.i >= D.lines.length) { S.dlg = null; ui(); try { D.onDone && D.onDone(); } catch (e) {} return true; }
  ui(); return true;
}
export function talk() {
  if (S.dlg) return dlgNext();
  const q = st(); if (!q) return false;
  const b = beastOf();
  if (!b) { dialog(on152() ? DLG.nobeast152 : DLG.nobeast); return true; }
  const cur = current();
  if (cur === 1) { dialog(DLG[1], () => complete(1)); return true; }
  if (cur === 2) { dialog(DLG[2]); return true; }
  if (cur === 3) { dialog(q.c >= 2 && !q.seals.some(Boolean) ? DLG[3] : ["Seals activated: " + q.seals.filter(Boolean).length + "/6. Keep going."]); return true; }
  if (cur === 4) { dialog(q.gf ? DLG[4] : DLG[4].concat(DLG.hint4)); return true; }
  if (cur === 5) { dialog(DLG[5].concat(DLG.hint5)); return true; }
  if (cur === 6) { dialog(DLG[6], () => awaken()); return true; }
  // all done: the Sage remembers, and replays an old teaching
  const order = [DLG[1], DLG[3], DLG[4], DLG[5], DLG[6]]; const k = (q.rp | 0) % (order.length + 1); q.rp = (q.rp | 0) + 1;
  dialog(k === order.length ? DLG.done : ["(An old teaching)"].concat(order[k])); save();
  return true;
}

/* ---------- awakening (character + VFX, the normal camera, skippable) ---------- */
export function awaken() {
  const q = st(), g = game(), pl = g && g.player; if (!q || current() !== 6) return false;
  complete(6); q.ach = 1; q.achShown = 0; save(true);   // unlocked first: skipping or a reload never loses it
  const T = T3(), root = pl && pl.model && pl.model.root, A = { t: 0, dur: 7, parts: [], bursts: [], root: null, skipped: false };
  if (T && root) {
    const G = new T.Group(); G.name = "sqAwaken"; root.add(G); A.root = G;
    for (let i = 0; i < 6; i++) { const r = new T.Mesh(geo(new T.TorusGeometry(.42, .05, 6, 6)), mkMat(T, 0x7fd0ff, 0, true)); const a = i / 6 * TAU; r.position.set(Math.cos(a) * 2.6, 1, Math.sin(a) * 2.6); r.userData.a = a; G.add(r); A.parts.push(r); }
    for (let i = 0; i < 9; i++) { const o = new T.Mesh(geo(new T.SphereGeometry(.16, 10, 8)), mkMat(T, 0x07070a, 0, false)); o.userData.a = i / 9 * TAU; o.userData.orb = 1; G.add(o); A.parts.push(o); }
    const pil = new T.Mesh(geo(new T.CylinderGeometry(.9, .9, 14, 16, 1, true)), mkMat(T, 0xfff2c8, 0, true, T.DoubleSide)); pil.position.y = 7; pil.userData.pillar = 1; G.add(pil); A.parts.push(pil);
  }
  S.awaken = A; ui();
  return true;
}
export function skipAwaken() { if (!S.awaken) return false; S.awaken.skipped = true; endAwaken(); return true; }
function endAwaken() {
  const A = S.awaken; if (!A) return; S.awaken = null;
  for (const b of A.bursts) try { b.dispose(); } catch (e) {}
  if (A.root) freeTree(A.root);
  showAchievement();
  ui();
}
function awakenStep(dt) {
  const A = S.awaken; A.t += dt; const t = A.t;
  for (const p of A.parts) {
    const m = p.material;
    if (p.userData.pillar) { m.opacity = t < 4 ? Math.min(.5, t * .15) : Math.max(0, .5 - (t - 4) * .3); p.scale.x = p.scale.z = 1 + Math.max(0, t - 4.5) * .8; continue; }
    if (p.userData.orb) { const k = clamp((t - 2) / 2.5, 0, 1), r = 4 - k * 3.3, a = p.userData.a + t * (1.2 + k * 2); p.position.set(Math.cos(a) * r, 1.2 + Math.sin(t * 2 + p.userData.a) * .2 + k * .6, Math.sin(a) * r); m.opacity = clamp(t - 1.8, 0, 1) * (t > 5.5 ? Math.max(0, 1 - (t - 5.5)) : 1); continue; }
    const idx = Math.round(p.userData.a / TAU * 6), on_ = clamp((t - idx * .4) * 2, 0, 1), rise = clamp((t - 3) / 1.5, 0, 1);
    p.position.y = 1 + rise * 1.6; const r = 2.6 * (1 - rise * .8), a = p.userData.a + t * .8; p.position.x = Math.cos(a) * r; p.position.z = Math.sin(a) * r; p.rotation.y = t * 3;
    m.opacity = on_ * (t > 4.6 ? Math.max(0, 1 - (t - 4.6) * 2) : .95);
  }
  if (!A.fired && t >= 4.5) {
    A.fired = true;
    try { const g = game(), pl = g && g.player, b = beastOf(); if (KM && KM.activation && pl && pl.model && pl.model.root) A.bursts.push(KM.activation(T3(), pl.model.root, "so6p", palFor("so6p", b && b.id, b && b.r) || KM.themeFor("so6p"))); g && g.shake && g.shake(.8); } catch (e) {}
    sfx("levelup");
  }
  for (let i = A.bursts.length - 1; i >= 0; i--) if (A.bursts[i].tick(dt)) A.bursts.splice(i, 1);
  if (t >= A.dur) endAwaken();
}
function showAchievement() {
  const q = st(); if (!q || !q.ach || q.achShown) return; q.achShown = 1; save(true);
  note("Achievement", "SIX PATHS AWAKENED");
  if (S.test) return;
  try {
    const d = document; if (!d || !d.body) return; css();
    const el = d.createElement("div"); el.id = "sqAch"; el.innerHTML = "<small>ACHIEVEMENT</small><b>SIX PATHS AWAKENED</b><i>Six Paths Sage Mode is yours, with its own awakening, aura and effects.</i>";
    d.body.appendChild(el); setTimeout(() => { try { el.parentNode && el.parentNode.removeChild(el); } catch (e) {} }, 6500);
  } catch (e) {}
}

/* ---------- objective + markers ---------- */
export function objective(pl) {
  const q = st(); if (!q || q.c >= 6) return null;
  const cur = q.c + 1, Q = QUESTS[cur - 1], o = { n: cur, title: Q.title, text: Q.obj, kind: "none", pt: null, prog: null, key: "q" + cur };
  if (cur === 1 || cur === 6) { o.kind = "npc"; o.pt = sagePos(); o.key += "npc"; }
  else if (cur === 2) { o.prog = "HELD: " + Math.floor(S.hold) + "/" + CFG.hold + " s"; o.where = "Anywhere"; }
  else if (cur === 3) {
    const k = q.seals.filter(Boolean).length; o.prog = "SEALS ACTIVATED: " + k + "/6";
    let best = -1, bd = 1e12; for (let i = 0; i < 6; i++) if (!q.seals[i]) { const p = sealPos(i), d = pl ? hyp(pl.pos.x - p.x, pl.pos.z - p.z) : i; if (d < bd) { bd = d; best = i; } }
    if (best >= 0) { o.kind = "seal"; o.pt = sealPos(best); o.key += "seal" + best; }
  } else if (cur === 4) {
    if (S.realm && S.realm.boss && !S.realm.boss.dead) { o.kind = "boss"; o.pt = S.realm.boss.pos; o.key += "boss"; o.text = "Defeat your Inner Beast."; o.prog = "INNER BEAST: " + Math.max(0, Math.ceil(S.realm.boss.hp / S.realm.boss.maxHp * 100)) + "%"; }
    else if (S.realm) { o.kind = "none"; o.text = S.realm.won ? "Returning to the world..." : "Your Inner Beast is coming."; }
    else { o.kind = "gate"; o.pt = gatePos(); o.key += "gate"; }
  } else if (cur === 5) {
    if (S.run) {
      const g = S.run.guardian; o.prog = g ? "GUARDIAN: " + Math.max(0, Math.ceil(g.hp / g.maxHp * 100)) + "%" : "WAVE: " + Math.max(1, S.run.wave) + "/3";
      const foes = S.foes.filter((e) => !e.dead);
      if (g && !g.dead) { o.kind = "boss"; o.pt = g.pos; o.key += "guardian"; }
      else if (foes.length && pl) { let b = foes[0], bd = 1e12; for (const e of foes) { const d = hyp(pl.pos.x - e.pos.x, pl.pos.z - e.pos.z); if (d < bd) { bd = d; b = e; } } o.kind = "foe"; o.pt = b.pos; o.key += "wave"; }
      else { o.kind = "trial"; o.pt = trialPos(); o.key += "trialrun"; }
    } else { o.kind = "trial"; o.pt = trialPos(); o.key += "trial"; }
  }
  if (o.pt && pl) { o.dist = Math.round(hyp(pl.pos.x - o.pt.x, pl.pos.z - o.pt.z)); o.dir = dirWord(pl, o.pt); }
  return o;
}
function dirWord(pl, pt) { const ang = Math.atan2(pt.x - pl.pos.x, -(pt.z - pl.pos.z)); const D = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"]; return D[((Math.round(ang / (Math.PI / 4)) % 8) + 8) % 8]; }
export function markerStep(dt, pl, O) {
  const T = T3(), sc = scene();
  const want = !!(O && O.pt && !S.awaken);
  if (!want) { if (S.marker) S.marker.G.visible = false; return; }
  if (!S.marker) { if (!T || !sc) return; S.marker = buildMarker(T); }
  const M = S.marker; if (M.G.parent !== sc && sc) sc.add(M.G);
  M.G.visible = true;
  const boss = O.kind === "boss", foe = O.kind === "foe", y = boss || foe ? O.pt.y : O.pt.y != null ? O.pt.y : ground(O.pt.x, O.pt.z);
  M.G.position.set(O.pt.x, (boss || foe) ? (O.pt.y || 0) : y, O.pt.z);
  M.beam.visible = !boss && !foe; M.disc.visible = !boss && !foe;
  M.icon.visible = !boss; M.boss.visible = boss;
  M.icon.position.y = boss || foe ? 3.1 : 5; M.boss.position.y = 3.3;
  const t = now() / 1000, near = O.dist != null && O.dist < (O.kind === "trial" ? 6 : 4);
  M.ring.material.opacity = (near ? .95 : .6) + .25 * Math.sin(t * (near ? 9 : 3));
  const s = (near ? 1.25 : 1) + .08 * Math.sin(t * 3), rs = O.kind === "trial" ? 2.2 : boss ? 1.6 : 1; M.ring.scale.set(s * rs, s * rs, 1);
  M.icon.rotation.y += dt * 1.6; M.boss.rotation.z += dt * 2;
  M.beam.material.opacity = .18 + .1 * Math.sin(t * 2.4);
  const dk = O.dist != null ? Math.round(O.dist / 5) * 5 : null;
  setTag(M, boss ? "" : dk != null && dk > 8 ? dk + " m" : "");
  M.key = O.key;
}
/* minimap / world map pins (the game's __SL2pins hook) and the game's own waypoint */
export function myPins(prof) {
  if (!on()) return [];
  const g = game(), pl = g && g.player, O = objective(pl), out = [], s = summitGeo();
  const objNear = O && O.pt && hyp(O.pt.x - s.cx, O.pt.z - s.cz) < 30;
  const f152 = on152(), nb152 = f152 && !beastOf();   // up152: the summit pin says where it is and what it needs (it already shows whenever the objective pin is elsewhere)
  if (!objNear) out.push({ id: "sq_summit_map", name: "Forgotten Summit", icon: "\u26f0", cat: "sage", at: [Math.round(s.cx), Math.round(s.cz)], r: 20, sub: nb152 ? "Needs a tailed beast sealed within you" : f152 ? "The Path of the Sage (far north-west)" : "The Path of the Sage" });
  if (O && O.pt && !(S.realm && S.realm.active)) out.push({ id: "sq_obj", name: O.kind === "npc" ? SAGE : O.kind === "seal" ? "Sacred Seal" : O.kind === "gate" ? "Spirit Gate" : O.kind === "boss" ? "Guardian" : "Trial Grounds", icon: O.kind === "boss" ? "\u2620" : "\u25c6", cat: "sage", at: [Math.round(O.pt.x), Math.round(O.pt.z)], r: 4, sub: "QUEST: " + O.title });
  return out;
}
/*hg153{ up153 hook guard: copy the other modules' "__" marks onto a new wrapper, skip when our own wrapper is already in the chain, depth cap 32 */function hg153on(k){try{var v=W.localStorage&&W.localStorage.getItem(k);return v!=="0"&&v!=="off";}catch(e){return true;}}function hg153has(f,t){for(var i=0;f&&i<64;i++,f=f._sl153in)if(f._sl153===t||f["__"+t])return true;return false;}function hg153cap(f,dk,t){if(f&&(f[dk]|0)>=32){if(!hg153cap[t]){hg153cap[t]=1;try{console.warn("up153: "+t+" hook chain at the depth cap, not wrapping again");}catch(e){}}return true;}return false;}function hg153mark(w,f,dk,t){if(f)for(var k of Object.keys(f))if(k.startsWith("__"))w[k]=f[k];w[dk]=(f?(f[dk]|0):0)+1;w._sl153=t;w._sl153in=f||null;return w;}function hg153dd(a){if(!Array.isArray(a))return a;var s=new Set();return a.filter(function(x){if(!x)return false;var k=x.id!=null?"i"+x.id:"n"+x.name+"@"+x.at;if(s.has(k))return false;s.add(k);return true;});}/*}hg153*/
function wrapPins() {
  const f = W.__SL2pins; if (f && f.__sq) return;
  const HG = hg153on("slPinsGuard"); if (HG && (hg153has(f, "sq") || hg153cap(f, "__slPinDepth", "pins"))) return;
  const w = function (p) { let a = []; try { a = f ? f.apply(this, arguments) || [] : []; } catch (e) {} try { a = a.concat(myPins(p)); } catch (e) {} if (HG) try { a = hg153dd(a); } catch (e) {} return a; };
  if (HG) hg153mark(w, f, "__slPinDepth", "sq");
  w.__sq = 1; W.__SL2pins = w;
}
export const WPID = "sq_obj";
// up152: a leftover boss mark (b100_ / b107_) for a boss you already beat may be replaced; any other waypoint is the player's
export function replaceableMark(prof) {
  const ow = prof && prof.ow; if (!ow || !ow.wp) return true;
  const id = ow.wpId == null ? "" : String(ow.wpId);
  if (id === WPID) return true;
  try {
    if (id.startsWith("b100_")) { const r = prof.ck && prof.ck.rimuru && prof.ck.rimuru.b100; return !!r && (r.won | 0) > 0; }
    if (id.startsWith("b107_")) { const r = prof.ck && prof.ck.b107 && prof.ck.b107.bosses && prof.ck.b107.bosses[id.slice(5)]; return !!r && ((r.won | 0) > 0 || (r.wins | 0) > 0); }
  } catch (e) {}
  return false;
}
// up152: the key is latched only once the Sage waypoint is really placed; a player waypoint unlatches it, so it is placed again once that is gone
function waypointStep152(prof, O, pl) {
  if (!prof || !O) { if (prof && prof.ow && prof.ow.wpId === WPID) { prof.ow.wp = null; prof.ow.wpId = null; } S.wpKey = ""; return; }
  const ow = prof.ow || (prof.ow = { v: 1 });
  if (ow.wp && ow.wpId !== WPID && !replaceableMark(prof)) { S.wpKey = ""; return; }   // the player set their own waypoint: leave it
  if (!O.pt || O.kind === "boss" || O.kind === "foe" || (S.realm && S.realm.active) || (pl && hyp(pl.pos.x - O.pt.x, pl.pos.z - O.pt.z) < 16)) {
    if (ow.wpId === WPID) { ow.wp = null; ow.wpId = null; S.wpKey = ""; }   // we took it down: put it back once you walk away
    return;
  }
  if (O.key === S.wpKey) return;   // already placed for this step (cleared on the map by the player: stays cleared)
  ow.wp = [Math.round(O.pt.x), Math.round(O.pt.z)]; ow.wpId = WPID; S.wpKey = O.key;
}
export function waypointStep(prof, O, pl) { return on152() ? waypointStep152(prof, O, pl) : waypointStepOld(prof, O, pl); }
function waypointStepOld(prof, O, pl) {
  if (!prof || !O) { if (prof && prof.ow && prof.ow.wpId === WPID) { prof.ow.wp = null; prof.ow.wpId = null; } S.wpKey = ""; return; }
  if (O.key === S.wpKey) return;
  S.wpKey = O.key;
  const ow = prof.ow || (prof.ow = { v: 1 });
  if (ow.wp && ow.wpId !== WPID) return;   // the player set their own waypoint: leave it
  if (!O.pt || O.kind === "boss" || O.kind === "foe" || (S.realm && S.realm.active) || (pl && hyp(pl.pos.x - O.pt.x, pl.pos.z - O.pt.z) < 16)) { if (ow.wpId === WPID) { ow.wp = null; ow.wpId = null; } return; }
  ow.wp = [Math.round(O.pt.x), Math.round(O.pt.z)]; ow.wpId = WPID;
}

/* ---------- site building (by distance) ---------- */
function siteStep(pl) {
  const T = T3(), sc = scene(); if (!T || !sc) return;
  const s = summitGeo(), d = hyp(pl.pos.x - s.cx, pl.pos.z - s.cz);
  if (d < CFG.summit.build && !S.built.summit) { S.built.summit = buildSummit(T); sc.add(S.built.summit); S.built.trial = buildTrialStone(T); sc.add(S.built.trial); }
  else if (d > CFG.summit.drop && S.built.summit) { freeTree(S.built.summit); freeTree(S.built.trial); S.built.summit = S.built.trial = null; S.stats.disposed += 2; }
  for (let i = 0; i < 6; i++) {
    const k = "seal" + i, p = CFG.seals[i], ds = hyp(pl.pos.x - p[0], pl.pos.z - p[1]);
    if (ds < CFG.sealBuild && !S.built[k]) { S.built[k] = buildSeal(T, i); sc.add(S.built[k]); }
    else if (ds > CFG.sealDrop && S.built[k]) { freeTree(S.built[k]); S.built[k] = null; S.stats.disposed++; }
  }
}
function siteAnim(dt) {
  const q = st(), t = now() / 1000;
  const sum = S.built.summit;
  if (sum) {
    const sg = sum.userData.sage; if (sg) { const u = sg.userData; u.icon.position.y = 2.75 + Math.sin(t * 2) * .12; u.icon.rotation.y += dt * 1.8; u.icon.visible = !!q && (q.c >= 6 ? false : true); u.aura.material.opacity = .12 + .06 * Math.sin(t * 1.7); u.ring.rotation.z += dt * .4; }
    const ss = sum.userData.stairSign; if (ss) { ss.visible = on152(); ss.userData.arrow.position.y = 3.05 + Math.sin(t * 2.5) * .15; ss.userData.arrow.rotation.y += dt * 1.5; ss.userData.ring.material.opacity = .35 + .2 * Math.sin(t * 3); }
    const ga = sum.userData.gate; if (ga) { const open = q && q.c >= 3; ga.gr.material.opacity = open ? .95 : .25; ga.gd.material.opacity = open ? .5 + .2 * Math.sin(t * 3) : .15; ga.gr.rotation.z += dt * (open ? 1.2 : .2); }
  }
  const tr = S.built.trial; if (tr) { tr.userData.rune.rotation.z += dt; tr.userData.arena.material.opacity = S.run ? .55 + .2 * Math.sin(t * 4) : 0; }
  for (let i = 0; i < 6; i++) {
    const s = S.built["seal" + i]; if (!s) continue; const lit = q && q.seals[i], u = s.userData;
    u.top.material.opacity = lit ? .95 : .35 + .25 * Math.sin(t * 2 + i); u.glyph.rotation.y += dt * (lit ? 2.5 : .6); u.glyph2.rotation.x += dt * (lit ? 2 : .4);
    u.glyph.material.color.setHex(lit ? 0xe8f8ff : 0x7fbfff);
  }
}

/* ---------- interact hook ---------- */
export function ixHook(pl) {
  if (!on() || !pl || S.awaken) return null;
  const q = st(); if (!q) return null;
  const mk = (label, act) => ({ type: "npc", amb: 1, label, npc: { onTalk() { try { act(); } catch (e) { console.warn("sagequest", e); } } }, sq: 1 });
  const d3 = (p, r, dy) => hyp(pl.pos.x - p.x, pl.pos.z - p.z) < r && Math.abs(pl.pos.y - p.y) < (dy || 2.6);
  if (S.realm && S.realm.active) { const e = realmExitPos(); return d3(e, CFG.useR + .4) ? mk("Leave the Spirit Realm", () => exitRealm("quit")) : null; }
  if (SUM || S.built.summit) {
    if (d3(sagePos(), CFG.talkR)) return mk(S.dlg ? "Continue" : "Speak to Sage", talk);
    if (d3(gatePos(), CFG.useR + .4)) return current() === 4 ? mk("Enter the Spirit Realm", enterRealm) : mk("Spirit Gate", () => toast(q.c >= 4 ? "The gate is quiet now." : "The Spirit Gate is sealed.", "warn"));
  }
  if (current() === 5 && !S.run) { const t = trialPos(); if (d3(t, CFG.useR + 1, 4)) return mk("Begin the Sage's Trial", beginTrial); }
  if (current() === 3) for (let i = 0; i < 6; i++) { if (q.seals[i]) continue; const p = sealPos(i); if (d3(p, CFG.useR + .6, 3.5)) return mk("Activate Seal", () => activateSeal(i)); }
  return null;
}

/* ---------- quest UI ---------- */
const CSS = `
#sqTrk{pointer-events:none;box-sizing:border-box;width:min(270px,44vw);margin-top:6px;padding:.45rem .65rem .5rem;color:#dcefff;font:600 12px/1.35 system-ui,sans-serif;
  background:linear-gradient(160deg,var(--h2bg2,rgba(12,26,52,.86)),var(--h2bg,rgba(5,12,28,.82)));border:1px solid var(--h2line,rgba(90,190,255,.55));border-radius:3px 16px 3px 16px;
  box-shadow:var(--h2glow,0 0 12px rgba(60,170,255,.35));text-align:left}
.hudTR>#sqTrk{grid-column:1/-1;justify-self:end}
#sqTrk.sqFixed{position:fixed;top:calc(250px + env(safe-area-inset-top,0px));right:calc(12px + env(safe-area-inset-right,0px));z-index:30}
#sqTrk.sqLeft{position:fixed;top:calc(170px + env(safe-area-inset-top,0px));left:calc(12px + env(safe-area-inset-left,0px));right:auto;z-index:30}
#sqTrk .sqH{font:900 10.5px/1.2 system-ui,sans-serif;letter-spacing:.12em;color:#7fd0ff;text-shadow:0 0 8px rgba(80,200,255,.7);margin-bottom:3px}
#sqTrk .sqQ{display:block;font:800 12.5px/1.25 system-ui,sans-serif;color:#fff;text-transform:uppercase;letter-spacing:.03em}
#sqTrk .sqO{display:block;color:#cfe6ff;margin-top:1px}
#sqTrk .sqP{display:flex;justify-content:space-between;gap:8px;margin-top:3px;font:800 11px/1.3 system-ui,sans-serif;color:#9fe0ff;letter-spacing:.04em}
#sqTrk .sqD{color:#e6f6ff;white-space:nowrap}
#sqTrk .sqC{margin-top:4px;border-top:1px solid rgba(90,190,255,.25);padding-top:3px;color:#8fb8d8;font-size:10.5px}
#sqTrk .sqC i{display:block;font-style:normal}
#sqTrk .sqC i:before{content:"\\2713 ";color:#5fe07a}
#sqTrk.sqTouch{width:min(220px,46vw);font-size:10.5px;padding:.35rem .5rem .4rem}
#sqTrk.sqTouch .sqQ{font-size:11px}
#sqTrk.sqTouch .sqC i{display:none}
#sqTrk.sqTouch .sqC:before{content:attr(data-n)}
#sqDlg{position:fixed;left:50%;bottom:calc(150px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);width:min(560px,92vw);z-index:60;cursor:pointer;
  background:linear-gradient(160deg,rgba(12,26,52,.95),rgba(5,12,28,.94));border:1px solid rgba(90,190,255,.6);border-radius:3px 18px 3px 18px;box-shadow:0 0 18px rgba(60,170,255,.35);
  color:#e8f4ff;padding:.7rem 1rem .6rem;font:500 14px/1.45 system-ui,sans-serif}
#sqDlg b{display:block;color:#7fd0ff;font:900 12px/1.2 system-ui,sans-serif;letter-spacing:.1em;margin-bottom:4px}
#sqDlg small{display:block;margin-top:6px;color:#8fb8d8;font-size:11px}
#sqSkip{position:fixed;right:calc(18px + env(safe-area-inset-right,0px));bottom:calc(150px + env(safe-area-inset-bottom,0px));z-index:61;padding:.45rem .9rem;color:#dff4ff;font:800 12px system-ui,sans-serif;
  background:rgba(5,12,28,.9);border:1px solid rgba(90,190,255,.6);border-radius:3px 12px 3px 12px;cursor:pointer}
#sqAch{position:fixed;left:50%;top:18%;transform:translateX(-50%);z-index:62;text-align:center;padding:.8rem 1.4rem;min-width:min(360px,86vw);pointer-events:none;
  background:linear-gradient(160deg,rgba(14,30,60,.96),rgba(5,12,28,.95));border:1px solid rgba(255,230,160,.8);border-radius:3px 20px 3px 20px;box-shadow:0 0 26px rgba(255,220,140,.45);color:#fff}
#sqAch small{display:block;color:#ffe6a0;font:900 11px system-ui,sans-serif;letter-spacing:.2em}
#sqAch b{display:block;font:900 22px/1.3 system-ui,sans-serif;letter-spacing:.08em;color:#fff6dc;text-shadow:0 0 12px rgba(255,220,140,.8)}
#sqAch i{display:block;font-style:normal;color:#cfe6ff;font-size:12px;margin-top:3px}
`;
function css() { try { const d = document; if (!d || d.getElementById("sqCss")) return; const s = d.createElement("style"); s.id = "sqCss"; s.textContent = CSS; (d.head || d.body).appendChild(s); } catch (e) {} }
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
export function anchorMode() { try { const v = W.localStorage && W.localStorage.getItem("slSqAnchor"); return v === "right" || v === "left" ? v : "tracker"; } catch (e) { return "tracker"; } }
export function panelModel(pl) {
  const q = st(); if (!q || q.c >= 6 || !on()) return null;
  const O = objective(pl); if (!O) return null;
  const doneList = QUESTS.filter((Q) => q.c >= Q.n).map((Q) => Q.title);
  const dist = O.dist != null ? (O.dir ? O.dir + " " : "") + O.dist + " m" : O.where || "";
  const M = { head: "QUEST: THE PATH OF THE SAGE", quest: O.title, obj: O.text, prog: O.prog || "", dist, done: doneList };
  if (on152()) panel152(M, q, O, pl);
  return M;
}
// up152: say plainly when a tailed beast is needed (the distance and direction still show), and point to the stairs at the foot
function panel152(M, q, O, pl) {
  if (!beastOf()) { M.obj = "Needs a tailed beast sealed within you. " + (q.c < 1 ? "The Wandering Sage waits at the Forgotten Summit (far north-west)." : "Seal one, then return to the Sage."); M.prog = "TAILED BEAST REQUIRED"; M.need = "beast"; return; }
  if (O.kind === "npc" && pl && SUM && hyp(pl.pos.x - SUM.cx, pl.pos.z - SUM.cz) < 60 && pl.pos.y < SUM.top - 3) M.obj = "Climb the spiral stairs on the south side of the summit.";
}
export function ui() {
  if (S.test) return;
  const d = typeof document !== "undefined" ? document : null; if (!d || !d.body) return;
  css();
  // dialogue
  let dl = d.getElementById("sqDlg");
  if (S.dlg) { if (!dl) { dl = d.createElement("div"); dl.id = "sqDlg"; dl.onclick = () => dlgNext(); d.body.appendChild(dl); } dl.innerHTML = "<b>" + esc(SAGE.toUpperCase()) + "</b>" + esc(S.dlg.lines[S.dlg.i]) + "<small>" + (S.dlg.i + 1) + "/" + S.dlg.lines.length + " \u00b7 " + (isMobile() ? "tap" : "click or press interact") + " to continue</small>"; }
  else if (dl) dl.parentNode.removeChild(dl);
  // skip button during the awakening
  let sk = d.getElementById("sqSkip");
  if (S.awaken) { if (!sk) { sk = d.createElement("button"); sk.id = "sqSkip"; sk.textContent = "Skip \u25b8"; sk.onclick = () => skipAwaken(); d.body.appendChild(sk); } }
  else if (sk) sk.parentNode.removeChild(sk);
}
export function panelStep(pl) {
  if (S.test) return panelModel(pl);
  const d = typeof document !== "undefined" ? document : null; if (!d || !d.body) return null;
  const M = S.awaken ? null : panelModel(pl);
  let box = d.getElementById("sqTrk");
  if (!M) { if (box) box.parentNode.removeChild(box); S.uiSig = ""; return null; }
  css();
  const mode = anchorMode(), host = mode === "tracker" ? d.querySelector("#hud .tracker") : null;
  if (!box) { box = d.createElement("div"); box.id = "sqTrk"; }
  if (host && host.parentNode) { if (box.previousSibling !== host || box.parentNode !== host.parentNode) host.parentNode.insertBefore(box, host.nextSibling); box.classList.remove("sqFixed", "sqLeft"); }
  else { if (box.parentNode !== d.body) d.body.appendChild(box); box.classList.toggle("sqFixed", mode !== "left"); box.classList.toggle("sqLeft", mode === "left"); }
  box.classList.toggle("sqTouch", isMobile());
  const sig = JSON.stringify(M); if (sig === S.uiSig) return M; S.uiSig = sig;
  box.innerHTML = "<div class=sqH>" + esc(M.head) + "</div><span class=sqQ>" + esc(M.quest) + "</span><span class=sqO>" + esc(M.obj) + "</span>"
    + (M.prog || M.dist ? "<div class=sqP><span>" + esc(M.prog) + "</span><span class=sqD>" + esc(M.dist) + "</span></div>" : "")
    + (M.done.length ? "<div class=sqC data-n=\"\u2713 " + M.done.length + "/6 done\">" + M.done.map((t) => "<i>" + esc(t) + "</i>").join("") + "</div>" : "");
  return M;
}

/* ---------- per frame ---------- */
export function envBlock() {
  const g = game(), pl = g && g.player, SL = W.SL;
  if (!g || !pl || !SL || !SL.playing) return "env";
  try { if (SL.bw && SL.bw.active) return "world"; if (W.document && document.body && document.body.classList && document.body.classList.contains("bwOn")) return "world"; } catch (e) {}
  if (SL.inside && SL.inside.active) return "inside";
  if (pl.dead) return "dead";
  if (SL.menuOpen || SL.cineActive || SL.introActive || SL.realmOpen) return "busy";
  return "";
}
function attachState() {
  const prof = profile(), g = game();
  if (prof !== S.prof) {
    if (S.realm) exitRealm("quit"); resetTransient(); S.prof = prof;
    if (prof) { const q = st(prof); grandfather(prof); if (q.realm && q.realm.from) { const f = q.realm.from; S.pendingReturn = { x: f[0], y: f[1], z: f[2], yaw: f[3] }; } if (q.ach && !q.achShown) S.achPending = true; }
  }
  if (g !== S.game) { if (S.realm) { const from = S.realm.from; if (S.realm.root) freeTree(S.realm.root); S.realm = null; showRemotes(); S.pendingReturn = from; } resetTransient(true); S.game = g; }
}
export function resetTransient(keepPending) {
  despawnFoes(); S.run = null; S.hold = 0; S.dlg = null;
  if (S.awaken) endAwaken();
  for (const k of Object.keys(S.built)) { if (S.built[k]) { try { freeTree(S.built[k]); } catch (e) {} S.stats.disposed++; } delete S.built[k]; }
  if (S.marker) { try { freeTree(S.marker.G); } catch (e) {} S.marker = null; }
  beaconFree();
  SUM = null; S.wpKey = ""; S.uiSig = "";
  if (!keepPending) S.pendingReturn = S.pendingReturn || null;
}
let _uiT = 0, _pinT = 0;
export function tickBody(t) {
  const dt = Math.min(.05, (t - S.lastT) / 1000 || .016); S.lastT = t; S.frame++;
  if (!on()) { beaconFree(); if (S.realm) exitRealm("quit"); if (S.run) failTrial("off"); return; }
  const SL = W.SL;
  if (!SL || !SL.playing || !profile()) { if (S.beacon152) S.beacon152.visible = false; if (S.realm) exitRealm("quit"); if (S.run) failTrial(); return; }
  attachState();
  const g = game(), pl = g && g.player, blk = envBlock(); if (!pl || blk === "env") return;
  if (t - _pinT > 1000) { _pinT = t; wrapPins(); }
  // a pending return (death in the realm, a reload or a disconnect): once you are alive and in the world
  if (S.pendingReturn && !pl.dead && blk !== "world" && blk !== "inside") { teleport(pl, S.pendingReturn); S.pendingReturn = null; const q = st(); if (q) { q.realm = null; save(true); } }
  if (blk === "world" || blk === "inside") { if (S.beacon152) S.beacon152.visible = false; if (S.realm) exitRealm("left"); if (S.run) failTrial("You left."); markerStep(dt, pl, null); panelStep(null); return; }
  if (S.achPending && !S.awaken) { S.achPending = false; showAchievement(); }
  const q = st(), cur = current();
  if (cur === 1) toastStep152(q, pl);   // up152
  if (S.frame % 15 === 1) siteStep(pl);
  siteAnim(dt);
  if (S.beacon152 || S.frame % 15 === 1) beaconStep(pl, dt);   // up152
  teleStep(dt); specials(dt, pl);
  if (S.realm) realmStep(dt, pl);
  if (S.run) trialStep(dt, pl);
  if (S.awaken) awakenStep(dt);
  if (cur === 2) {
    const pw = g.powers;
    if (pl.dead || !(pw && pw.cloak)) S.hold = 0; else S.hold += dt;
    if (S.hold >= CFG.hold) { S.hold = 0; complete(2); }
  } else S.hold = 0;
  if (blk === "dead" && S.dlg) { S.dlg = null; ui(); }
  for (const e of S.foes) if (e.sq && e.sq.shroud && !e.dead) { try { e.sq.shroud.tick(dt, t / 1000, 9); } catch (x) {} }
  const O = objective(pl);
  markerStep(dt, pl, O);
  waypointStep(profile(), O, pl);
  if (t - _uiT > CFG.uiMs) { _uiT = t; panelStep(pl); }
  if (S.dirty && wall() - S.lastSave > CFG.saveDebounceMs) save(true);
}
const raf = (f) => { try { if (typeof W.requestAnimationFrame === "function") return W.requestAnimationFrame(f); } catch (e) {} return setTimeout(() => f(now()), 16); };
function tick(t) { try { tickBody(t); } catch (e) { if (!S.err++) console.warn("sagequest tick", e); } if (S.attached) raf(tick); }
export const api = {
  VER, QUESTS, state: () => st(), objective: () => objective(game() && game().player), skip: skipAwaken, leaveRealm: () => exitRealm("quit"),
  setAnchor(v) { try { W.localStorage.setItem("slSqAnchor", v); } catch (e) {} S.uiSig = ""; },
  grant(n) { const p = profile(); if (!p || !p.godmode) return false; const q = st(p); q.c = clamp(n | 0, 0, 6); if (q.c >= 3) q.seals = [1, 1, 1, 1, 1, 1]; save(true); return true; },   // owner only
};
export function hooks() {
  W.__SLsq = { lock: (self, f) => { try { return lock(self, f); } catch (e) { return undefined; } }, stat: (d, b, id, f) => { try { return stat(d, b, id, f); } catch (e) { return d; } }, VER };
  W.__SLsqix = (pl) => { try { return ixHook(pl); } catch (e) { return null; } };
  W.__SLsqfloor = (pos, gr) => { try { return floorHook(pos, gr); } catch (e) { return gr; } };
  try { const q = Array.isArray(W.__SLquietZones) ? W.__SLquietZones : []; W.__SLquietZones = q.filter((z) => !String(z && z.id || "").startsWith("sageq:")).concat([{ x: CFG.summit.at[0], z: CFG.summit.at[1], r: 120, id: "sageq:summit" }, { x: CFG.realm.at[0], z: CFG.realm.at[1], r: 80, id: "sageq:realm" }]); } catch (e) {}
  wrapPins();
  if (W.SL) W.SL.sageQuest = api; W.SLSageQuest = api;
}
function onKey(ev) {
  try {
    if (S.awaken && (ev.code === "Escape" || ev.code === "KeyE" || ev.code === "Space")) { ev.preventDefault && ev.preventDefault(); skipAwaken(); }
    else if (S.dlg && ev.code === "Escape") { S.dlg = null; ui(); }
  } catch (e) {}
}
function attach() {
  const g = game();
  if (g && g.scene && W.SL && W.SL.playing && !S.attached) { S.attached = true; S.lastT = now(); raf(tick); return; }
  S.timer = setTimeout(attach, 1000);
}
export function boot() {
  if (S.booted) return; S.booted = true;
  hooks();
  try { import(new URL("./kmode.js?v=up81a", import.meta.url).href).then((m) => setKmode(m)).catch(() => {}); } catch (e) {}
  try { W.addEventListener && W.addEventListener("keydown", onKey, true); W.addEventListener && W.addEventListener("pagehide", () => { try { save(true); } catch (e) {} }); } catch (e) {}
  attach();
}
export const __test = { S, CFG, reset() { if (S.realm && S.realm.root) freeTree(S.realm.root); resetTransient(); S.prof = null; S.game = null; S.realm = null; S.pendingReturn = null; S.notes.length = 0; S.lastT = 0; SUM = null; for (const k in S.spots) delete S.spots[k]; }, summit: () => SUM };
if (!W.__up81NoBoot && typeof document !== "undefined") boot();
