/* intro2.js (up39) - Shinobi Legacy: Remastered, remastered opening cinematic.
   An anime-style opening battle between the two brothers of the old intro, Crimson (host of the Nine-Tails)
   and Violet (wielder of the new five-stage Susanoo, susanoo2.js), built from the game's own newest assets:
     - characters: the game's character builder (ctx.buildCharacter = game.js Rn, blocky style, hair, clothes)
     - animation: anim.js a2.2 (combo chains, one-handed set, dodges, blocks, reactions) driven by game states
     - swords: eqm.js models (g3_katana on the hip, venuzdor greatsword on the back) with eqm's own draw/sheath
     - Nine-Tails: bx.js buildBx("ninetails") (the newer original fox model) and its own attack animations
     - Susanoo: susanoo2.js view (Ribcage -> Skeletal -> Armored -> Complete -> Full), never the old sux.js model
   Loaded by game.js Qw() instead of intro/cine.bin while window.__slIntro2 !== false (see edits_game.json);
   play(ctx, done) has exactly the cine.bin contract, so the black cover, the 9 s load guard, the main-loop
   pause (app.introActive), the menu hand-off and Settings > Replay all keep working unchanged.
   Flag off (window.__slIntro2 = false): game.js runs the old cine.bin path byte for byte.
   Nothing here touches saves, profile, progression or the network. Everything it builds is disposed at the end. */
const W = globalThis;
export const VERSION = "i2.1";
export const flagOn = () => W.__slIntro2 !== false;

/* ---------------------------------------------------------------- math */
const PI = Math.PI, TAU = PI * 2, D2R = PI / 180;
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const sm = x => (x = cl(x), x * x * (3 - 2 * x));
const sm2 = (a, b, x) => sm((x - a) / (b - a));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = x => (x = cl(x), 1 - (1 - x) * (1 - x));
const easeIn = x => (x = cl(x), x * x);
const wrapA = a => a - TAU * Math.round(a / TAU);
const EASE = { lin: x => cl(x), io: sm, out: easeOut, in: easeIn };
const now = () => { const f = globalThis.__i2now; if(f) return f(); return globalThis.performance ? performance.now() : Date.now(); };
const num = (v, d) => typeof v === "number" && isFinite(v) ? v : d;
const rng = s => () => { s |= 0; s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hexRgb = h => { const n = typeof h === "number" ? h : parseInt(String(h).replace("#", ""), 16) || 0; return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };

/* ---------------------------------------------------------------- terrain
   One deterministic height function shared by the ground mesh, foot placement, giants, debris and the camera
   collision solver, so nothing can disagree about where the ground is. */
export const LAYOUT = {
  cross: [0, 0],            // the Old Crossing: stone circle where the duel starts (scenes 1-3)
  wall: { x0: 25, x1: 47, z: 29, th: 3, h: 9 },   // cliff wall the chase runs along (scene 4)
  ravine: { x: 53.5, w: 3.4, z0: 6, z1: 44, d: 7 },
  plateau: [74, 20],        // scenes 5-6
  basin: [70, -84],         // giants (scenes 8-11)
  sus: [100, -84], fox: [40, -84]
};
const B = LAYOUT.basin;
export function ground(x, z){
  const db = Math.hypot(x - B[0], z - B[1]);
  const inBasin = 1 - sm2(62, 100, db);                         // 1 inside the basin floor, 0 outside
  let h = (.8 * Math.sin(x * .045 + 1) * Math.cos(z * .038) + .45 * Math.sin((x + z) * .09) + .2 * Math.sin(x * .21 - z * .17)) * (1 - .85 * inBasin);
  h += 4.2 * sm2(52, 64, x) * sm2(2, 12, z) * (1 - sm2(96, 112, x));   // plateau
  const R = LAYOUT.ravine; if(z > R.z0 - 6 && z < R.z1 + 6){ const k = Math.exp(-((x - R.x) * (x - R.x)) / (R.w * R.w)) * sm2(R.z0 - 6, R.z0, z) * (1 - sm2(R.z1, R.z1 + 6, z)); h -= R.d * k; }
  h -= 10 * inBasin;                                              // basin floor
  const de = Math.hypot(x - 40, z + 20); h += 46 * sm2(150, 205, de) + 6 * sm2(120, 150, de) * (.5 + .5 * Math.sin(Math.atan2(z + 20, x - 40) * 7));
  return h;
}
/* stone circle pillars (scene 1-3) and plateau pillars (scene 5-6): cylinders the camera and debris respect */
export const PILLARS = (() => { const P = [], r = rng(7);
  for(let i = 0; i < 6; i++){ const a = (i * 60 + 15) * D2R, R = 17 + r() * 1.5; P.push({ x: Math.sin(a) * R, z: Math.cos(a) * R, r: .9 + r() * .3, h: 4 + r() * 3.5, tilt: (r() - .5) * .12, id: "c" + i }); }
  for(const [x, z, h] of [[80, 27, 6.5], [66, 13, 5], [86, 15, 7.5]]) P.push({ x, z, r: 1.1, h, tilt: 0, id: "p" + P.length, breakable: true });
  return P; })();
export const DIST = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

/* ---------------------------------------------------------------- beat sync (up46)
   The intro's music is synthesized (f_audio.js), so its tempo is ours to set: one fixed tempo for the whole intro
   (BEAT.bpm) with an 8th-note grid. Every impact (fighter clash, unblocked hit, giant clash, shake beat, Susanoo
   stage, fox rise/roar) is an ANCHOR. compile() builds a monotone time map  timeline seconds -> music seconds  that
   puts each anchor exactly on a grid line, by easing the playback rate between anchors (never outside 0.8x to 1.25x,
   so nobody visibly speeds up or slows down). Slow-mo windows and hit-stop freezes are part of the same map. Every
   scene starts on a beat, so each music section change lands on a beat too. The map is solved one scene at a time
   from that scene's own start, so the fighters-only finale (degrade at scene 8) keeps scenes 1 to 7 identical.
   At runtime the picture follows the music clock (AudioContext.currentTime) and the impact sounds are scheduled on
   the audio clock ahead of time, so they stay on the beat even when frames drop. */
export const BEAT = { bpm: 167, sub: 2 };                 // 167 BPM, 8th-note grid (0.1796 s): every impact lands on a beat or an off-beat 8th
export const beatLen = () => 60 / BEAT.bpm;
export const gridLen = () => 60 / BEAT.bpm / BEAT.sub;
const RHO = [.8, 1.25];                                   // allowed playback-rate band between two anchors
const DRIFT = .5;                                         // an anchor may move at most this far (s) from where the plain cut has it
/* impact sound for a clash kind (shared by the director's impact and the audio pre-scheduler) */
export const SND_OF = { fist: "block", kick: "block", aerialKick: "block", draw: "iai", bind: "bind", blast: "boom", crater: "boom", shock: "clangHeavy", heavy: "clangHeavy", heavy2: "clangHeavy", guardBreak: "clangHeavy" };
export const hitSnd = kind => kind === "cut" ? "cut" : kind === "kick" ? "kick" : kind === "heavy" ? "impact" : "punch";
/* up46: the speed handed to anim.js for a ground speed v. anim.js's stride was tuned for the game's own walk/run
   (cadence 3 + 1.5 * speed, full stride from 6 m/s): fed the true speed of a 2 to 5 m/s walk the legs cycle about
   40% too fast and the planted foot skates. Up to 5 m/s it gets 0.7 v; from 5 to 9 m/s it blends back to v, so the
   sprint pose (from 5.8 m/s) still comes in for the fast ninja runs; capped at 14 as before. */
export const gaitSpeed = v => { v = Math.max(0, v); const k = v <= 5 ? 0 : v >= 9 ? 1 : (v - 5) / 4, s = k * k * (3 - 2 * k); return Math.min(14, .7 * v * (1 - s) + v * s); };
/* hit-stop: big clashes without a slow-mo window freeze for one grid step (an 8th note), starting on the beat */
export const HITSTOP_K = .08;
/* an unblocked hit lands on its event time (its beat); kept as a constant for the director and the tests */
export const HIT_DELAY = 0;

/* anchors in timeline seconds, from the compiled event list (prio 2 = must land on the grid, 1 = nice to have) */
export function anchorsOf(out){
  const A = [];
  for(const e of out.events){
    if(e.k === "clash") A.push({ t: e.t + strikeOf(out.events, e), id: e.id, kind: e.kind, snd: SND_OF[e.kind] || "clang", big: e.big, prio: 2, k: "clash", scene: e.scene });
    else if(e.k === "hit") A.push({ t: e.at != null ? e.at : e.t + HIT_DELAY, id: "hit@" + e.t.toFixed(2), kind: e.kind, snd: hitSnd(e.kind), prio: 2, k: "hit", scene: e.scene });
    else if(e.k === "gclash") A.push({ t: e.t, id: e.id, kind: e.kind, snd: e.kind === "final" ? "finalBoom" : "giantClash", big: 1, prio: 2, k: "gclash", scene: e.scene });
    else if(e.k === "shake" || (e.k === "sus" && e.cmd === "stage") || (e.k === "fox" && (e.cmd === "rise" || e.kind === "roar"))) A.push({ t: e.t, id: e.k + "@" + e.t.toFixed(2), prio: 1, k: e.k, scene: e.scene });
  }
  A.sort((a, b) => a.t - b.t || b.prio - a.prio);
  const M = []; for(const a of A){ const p = M[M.length - 1]; if(p && a.t - p.t < .03){ if(a.prio > p.prio) M[M.length - 1] = a; continue; } M.push(a); }   // same instant: one anchor
  return M;
}
/* r0: real seconds of the plain cut (slow-mo stretched, no beat warp) */
export function mkR0(slows){
  const W = slows.slice().sort((a, b) => a.t0 - b.t0);
  return t => { let r = t; for(const w of W){ if(t <= w.t0) break; r += (Math.min(t, w.t1) - w.t0) * (1 / w.s - 1); } return r; };
}
/* the map: knots [tau, m] (timeline, music seconds); linear in r0 between knots */
export function beatSync(out, opt = {}){
  const g = opt.grid || gridLen(), q = g * BEAT.sub, r0 = mkR0(out.slows);
  const anchors = anchorsOf(out), knots = [[0, 0]], placed = [], skipped = [];
  let m0 = 0;
  for(let si = 0; si < out.scenes.length; si++){
    const sc = out.scenes[si], last = si === out.scenes.length - 1, t0 = sc.t0, a0 = r0(t0);
    const As = anchors.filter(a => a.t > t0 + 1e-6 && a.t < sc.t1 - 1e-6);
    // candidates: grid points near where the plain cut has the anchor (relative to this scene's start, which is on a beat)
    const nodes = As.map(a => { const proj = m0 + r0(a.t) - a0, c = [];
      for(let k = Math.ceil((proj - DRIFT) / g); k * g <= proj + DRIFT; k++) if(k * g > m0 + 1e-6) c.push({ m: k * g, k, pen: (k % BEAT.sub ? .004 : 0) + .02 * Math.abs(k * g - proj) });
      return { a, r: r0(a.t), c }; });
    const endR = r0(sc.t1), endProj = m0 + endR - a0, endC = [];
    if(last) endC.push({ m: endProj, pen: 0 });
    else for(let k = Math.ceil((endProj - DRIFT) / q); k * q <= endProj + DRIFT; k++) endC.push({ m: k * q, pen: .02 * Math.abs(k * q - endProj) });
    const all = [{ a: null, r: a0, c: [{ m: m0, pen: 0 }] }, ...nodes, { a: null, r: endR, c: endC, end: 1 }];
    // DP over (node, candidate); an anchor may be skipped (prio 2 costs a lot, prio 1 a little)
    const best = all.map(n => n.c.map(() => ({ cost: 1e18, from: null })));
    best[0][0].cost = 0;
    const skipCost = n => n.a ? (n.a.prio > 1 ? 4 : .05) : 1e9;
    for(let i = 1; i < all.length; i++){ const ni = all[i], free = last && ni.end;
      for(let ci = 0; ci < ni.c.length; ci++){ const c = ni.c[ci];
        let sk = 0;
        for(let j = i - 1; j >= 0; j--){ const nj = all[j], dr = ni.r - nj.r;
          for(let cj = 0; cj < nj.c.length; cj++){ const b = best[j][cj]; if(b.cost >= 1e17) continue;
            const dm = c.m - nj.c[cj].m; if(dm <= 1e-6) continue;
            const rho = dr > 1e-6 ? dm / dr : 0; if(!free && (rho < RHO[0] || rho > RHO[1])) continue;
            const lr = Math.log(rho || 1), cost = b.cost + sk + lr * lr * (.3 + dr) * 6 + c.pen;
            if(cost < best[i][ci].cost) best[i][ci] = { cost, from: [j, cj] }; }
          if(j > 0) sk += skipCost(nj); if(sk > 50) break; }
      } }
    const E = all.length - 1; let ce = 0; for(let ci = 1; ci < all[E].c.length; ci++) if(best[E][ci].cost < best[E][ce].cost) ce = ci;
    if(best[E][ce].cost >= 1e17){ // never leave a hole: plain cut for this scene
      for(const n of nodes) skipped.push(n.a);
      const m1 = last ? endProj : Math.round(endProj / q) * q; knots.push([sc.t1, m1]); m0 = m1; continue; }
    const path = []; let cur = [E, ce]; while(cur){ path.push(cur); cur = best[cur[0]][cur[1]].from; }
    path.reverse(); const used = new Set(path.map(p => p[0]));
    for(const [i, ci] of path){ if(i === 0) continue; const n = all[i], m = n.c[ci].m;
      if(n.a){ knots.push([n.a.t, m]); placed.push(Object.assign({}, n.a, { m })); }
      else { knots.push([sc.t1, m]); m0 = m; } }
    for(let i = 1; i < all.length - 1; i++) if(!used.has(i)) skipped.push(all[i].a);
  }
  const K = []; for(const k of knots){ const p = K[K.length - 1]; if(p && Math.abs(p[0] - k[0]) < 1e-9){ p[1] = k[1]; continue; } K.push(k); }
  const R = K.map(k => r0(k[0]));
  const seg = t => { let lo = 1, hi = K.length - 1; while(lo < hi){ const mid = (lo + hi) >> 1; if(K[mid][0] < t) lo = mid + 1; else hi = mid; } return lo; };
  const toM = t => { if(t <= 0) return t; const i = Math.min(seg(t), K.length - 1), a = K[i - 1], b = K[i], ra = R[i - 1], rb = R[i];
    const u = rb > ra ? (r0(t) - ra) / (rb - ra) : 1; return a[1] + (b[1] - a[1]) * u; };
  // inverse: music seconds -> timeline seconds (bisection inside one knot interval of the monotone map)
  const toT = m => { if(m <= 0) return m; const L = K[K.length - 1]; if(m >= L[1]) return L[0] + (m - L[1]);
    let i = 1; while(i < K.length - 1 && K[i][1] < m) i++; let lo = K[i - 1][0], hi = K[i][0];
    for(let it = 0; it < 40; it++){ const mid = (lo + hi) / 2; if(toM(mid) < m) lo = mid; else hi = mid; } return (lo + hi) / 2; };
  const rhos = []; for(let i = 1; i < K.length; i++) if(R[i] - R[i - 1] > 1e-6) rhos.push({ t0: K[i - 1][0], t1: K[i][0], rho: (K[i][1] - K[i - 1][1]) / (R[i] - R[i - 1]), dr: R[i] - R[i - 1] });
  return { bpm: BEAT.bpm, grid: g, beat: q, knots: K, anchors: placed, skipped, toM, toT, rhos, r0, dur: toM(out.dur) };
}
/* talk schedule (music seconds): recordings never overlap each other; a subtitle-only line never covers a recording
   that is still playing (it waits up to 1.2 s, or is left out); a line that is still up when the next one is due is
   shortened (never below 0.9 s). Writes e.m (start), e.md (on screen) and e.ma (recording end) on every say event. */
export function scheduleTalk(out){
  const S = out.sync, L = out.events.filter(e => e.k === "say").sort((a, b) => a.t - b.t); let prev = null; out.talk = [];
  for(const e of L){ e.m = S.toM(e.t); e.md = e.d; e.ma = e.id ? e.m + (VOICE_LEN[e.id] || e.d) : e.m; e.drop = false;
    if(prev){
      const needAudio = prev.id ? prev.ma + .1 : -1e9;                          // never talk over a recording
      if(e.m < needAudio){ const late = needAudio - e.m; if(!e.id && late > 1.2){ e.drop = true; continue; } e.m += late; e.ma += late; }
      const minPrev = prev.m + Math.min(.9, prev.md);                           // the previous line stays up at least this long
      if(e.m < minPrev + .05){ const late = minPrev + .05 - e.m; if(!e.id && late > 1.2){ e.drop = true; continue; } e.m += late; e.ma += late; }
      if(prev.m + prev.md > e.m - .05) prev.md = Math.max(Math.min(.9, prev.md), e.m - .05 - prev.m);
    }
    out.talk.push(e); prev = e; }
  return out.talk;
}

/* ---------------------------------------------------------------- timeline
   Data-driven: every scene is a list of timed beats (scene-local seconds) written with a tiny builder.
   compile(profile) flattens them into one absolute, sorted event list plus per-actor motion segments and shots.
   Profiles: "full" (default), "lite" (low-end: each scene's marked cut window is removed and a hard camera cut
   joins the two halves, actors are placed where the full cut would have them), "core" (susanoo2 unavailable:
   scenes 8-11 are replaced by scene 11b, a fighters-only finale; the old Susanoo model is never used).
   Clash beats name the STATES each fighter enters; anim.js picks the actual clip from its own rules (chain,
   speed, air, draw time, one-handed). The director records the clip anim.js really played and fires the
   impact (sparks, sound, slow-mo) on the frame the attacker's clip crosses its own strike time. */
export const ACTORS = ["A", "B"];
export const LOOKS = {
  // Crimson: the Nine-Tails host. Ember eyes, dark red-black spiky hair, black and crimson gear, katana at the hip.
  A: { name: "Crimson", col: "#ff4a2a", ap: { style: "blocky", body: "male", build: "athletic", hairstyle: "spiky", hair: "#2a1014", eyes: "#d8201c", outfit: "#22161a", skin: "#e6bb98", headband: "forehead", village: "cloud", face: "sharp", height: 1.02 }, sword: "g3_katana" },
  // Violet: the Susanoo wielder. Long silver hair, deep indigo gear, violet ocular glow, venuzdor greatsword on the back.
  B: { name: "Violet", col: "#9a4cff", ap: { style: "blocky", body: "male", build: "slim", hairstyle: "long", hair: "#c9cde4", eyes: "#7a3cff", outfit: "#16203e", skin: "#e9c4a4", headband: "neck", village: "mist", armor: "anbu", face: "strong", height: 1.04 }, sword: "venuzdor" }
};
export const SUS_STYLE = { theme: "purple", variant: "sixpaths", scale: 1.5 };   // Violet's Susanoo: Six Paths crest, Violet theme
export const FOX_SCALE = 2;
const SUBS = {
  dl1b: ["c", "Violet, stop! Tearing down the whole shinobi world won\u2019t fix anything!"],
  dl2b: ["v", "Fix it? I\u2019m going to remake it."],
  dl5b: ["c", "You\u2019re my brother! I\u2019m not letting you go!"],
  dl6b: ["v", "Then you\u2019ll fall with the old world."],
  dl7b: ["v", "Come, then. Show me what your bonds are worth."],
  // up46: the old intro's other three recordings, back in (text = what the recording says)
  dl3b: ["c", "That\u2019s not what a Hokage is! A Hokage protects people!"],
  dl4b: ["v", "Shut up, Crimson. I\u2019ll be Hokage\u2026 and the world will bend to me."],
  dl8b: ["c", "I\u2019ve dreamed of being Hokage since I was a kid\u2026 to protect everyone. Even you!"]
};
/* length of each recording in seconds (measured from the mp3 frames in intro/, encoder padding included) */
export const VOICE_LEN = { dl1b: 4.62, dl2b: 2.51, dl3b: 3.79, dl4b: 4.99, dl5b: 3.27, dl6b: 2.17, dl7b: 2.90, dl8b: 5.77, b_call: 2.06, b_cry: 1.25, b_pain: .97 };
/* how long a text-only line stays up (real seconds): readable at a glance in the middle of a fight */
export const lineLen = text => Math.max(1.1, Math.min(3.2, .45 + text.length * .055));
export const SPEAKERS = { c: ["CRIMSON", "#ffa04a"], v: ["VIOLET", "#c497ff"] };

class SB {
  constructor(n, id, name, dur, o = {}){ this.n = n; this.id = id; this.name = name; this.dur = dur; this.ev = []; this.cutW = o.cut || null; this.tags = o.tags || []; this.light0 = o.light || null; }
  e(t, o){ o.t = t; this.ev.push(o); return this; }
  put(a, t, x, z, face){ return this.e(t, { k: "put", a, x, z, face }); }
  mv(a, t, d, x, z, o = {}){ return this.e(t, { k: "mv", a, d, x, z, ease: o.ease || "io", air: o.air || 0, wall: o.wall || 0, face: o.face }); }
  st(a, t, state, d){ return this.e(t, { k: "st", a, state, d }); }
  face(a, t, to){ return this.e(t, { k: "face", a, to }); }
  wpn(a, t, op){ return this.e(t, { k: "wpn", a, op }); }
  vis(a, t, on){ return this.e(t, { k: "vis", a, on }); }
  inj(a, t, v){ return this.e(t, { k: "inj", a, v }); }
  // a weapon (or fist) meeting: both fighters enter states at t; impact fires on the attacker's strike frame
  clash(t, id, o){
    const att = o.att || "A", def = att === "A" ? "B" : "A";
    this.st(att, t, o[att], o["d" + att] || (o[att] === "heavy" ? .62 : o[att] === "light3" ? .45 : .32));
    if(o[def]) this.st(def, t + (o.lag || 0), o[def], o["d" + def] || (o[def] === "block" ? .45 : o[def] === "heavy" ? .62 : o[def] === "light3" ? .45 : .32));
    return this.e(t, { k: "clash", id, att, def, kind: o.kind || "spark", slow: o.slow || null, shake: o.shake == null ? .14 : o.shake, push: o.push || null, hp: o.hp == null ? 4 : o.hp, big: !!o.big });
  }
  hit(a, t, o = {}){ return this.e(t, { k: "hit", a, by: a === "A" ? "B" : "A", react: o.react || "hurt", d: o.d || .4, kind: o.kind || "punch", shake: o.shake || .1 }); }
  cam(t, d, spec){ return this.e(t, { k: "cam", d, spec }); }
  fx(t, name, o = {}){ return this.e(t, Object.assign({ k: "fx", name }, o)); }
  sfx(t, name, o = {}){ return this.e(t, Object.assign({ k: "sfx", name }, o)); }
  say(t, id, d){ const s = SUBS[id]; return this.e(t, { k: "say", id, who: s[0], text: s[1], d: VOICE_LEN[id] ? VOICE_LEN[id] + .2 : d }); }   // d: real seconds on screen
  line(t, who, text){ return this.e(t, { k: "say", id: null, who, text, d: lineLen(text) }); }                                        // subtitle-only line (no recording)
  vox(t, id, a){ return this.e(t, { k: "sfx", name: "vox", id, a, vox: id }); }                                                     // a recorded shout, no subtitle
  slow(t, d, k){ return this.e(t, { k: "slow", d, s: k }); }
  light(t, preset, d = 1){ return this.e(t, { k: "light", preset, d }); }
  shake(t, amp){ return this.e(t, { k: "shake", amp }); }
  flash(t, v, d = .5, col){ return this.e(t, { k: "flash", v, d, col }); }
  music(t, sec){ return this.e(t, { k: "music", sec }); }
  sus(t, cmd, o = {}){ return this.e(t, Object.assign({ k: "sus", cmd }, o)); }
  fox(t, cmd, o = {}){ return this.e(t, Object.assign({ k: "fox", cmd }, o)); }
  title(t, d){ return this.e(t, { k: "title", d }); }
  end(t){ return this.e(t, { k: "end" }); }
}
const P = LAYOUT.plateau, SUSP = LAYOUT.sus, FOXP = LAYOUT.fox;

function scenes(){
  const S = [];
  /* ======================== 1. Opening: the Old Crossing at dusk, the brothers face off ======================== */
  let s = new SB(1, "opening", "Opening: the Old Crossing", 9, { light: "dusk" });
  s.put("A", 0, 0, 7.5, "B").put("B", 0, 0, -7.5, "A").light(0, "dusk", .01).music(0, "calm").sfx(0, "wind", { loop: 1 }).fx(0, "leaves", { on: 1 })
   .cam(0, 3.6, { type: "crane", p0: [-72, 44, 92], p1: [-34, 20, 46], at: [0, 2.2, 0], fov: 50 })
   .cam(3.6, 2, { type: "ots", from: "A", to: "B", side: .7, back: 2.1, up: .3, fov: 42 })
   .cam(5.6, 1.7, { type: "close", tgt: "B.head", dist: 1.25, az: 0, el: 4, fov: 32 })
   .cam(7.3, 1.7, { type: "low", tgt: "mid", az: 90, dist: 9, h: .45, fov: 46, w: 6 })
   .say(.9, "dl1b", 4.3).say(5.6, "dl2b", 2.6).fx(6, "eyes", { a: "B", on: 1 }).sfx(6.4, "heart").sfx(7.2, "heart")
   .st("A", 7.6, "block", 1.4).mv("A", 8.3, .5, 0, 7, { ease: "io" }).mv("B", 8.3, .5, 0, -7, { ease: "io" });
  S.push(s);
  /* ======================== 2. First engagement: iai draw-cut, exchanges, multiple clashes ===================== */
  s = new SB(2, "engage", "First engagement", 11, { cut: [5.6, 7.8] });
  s.music(0, "fight").sfx(0, "dash", { a: "A" })
   .cam(0, .75, { type: "track", tgt: "A", side: 3.2, back: -.6, up: 1.1, fov: 56 })
   .mv("A", 0, .9, 0, -5.6, { ease: "lin" })
   .clash(.8, "c1", { att: "A", A: "light1", B: "light1", lag: -.02, kind: "draw", shake: .2 })
   .cam(.75, .85, { type: "orbit", tgt: "mid", r: 3.4, h: 1.3, a0: 70, w: -40, fov: 45 })
   .clash(1.25, "c2", { att: "B", B: "light2", A: "block", kind: "parry" }).mv("A", 1.32, .25, 0, -4.9, { ease: "out" })
   .cam(1.6, .9, { type: "ots", from: "B", to: "A", side: -.65, back: 1.9, up: .25, fov: 48 })
   .st("B", 1.62, "light3", .45).st("A", 1.66, "dodge", .36).mv("A", 1.66, .3, 1.5, -4.6, { ease: "out", face: "B" })
   .mv("A", 2.05, .2, .8, -5.6, { ease: "io" })
   .clash(2.25, "c3", { att: "A", A: "light1", B: "block", kind: "spark" })
   .st("A", 2.6, "light2", .3).st("B", 2.58, "dodge", .36).mv("B", 2.58, .32, -.4, -8.2, { ease: "out", face: "A" })
   .mv("A", 2.88, .25, .1, -6.9, { ease: "out" })
   .clash(2.95, "c4", { att: "A", A: "light3", B: "block", dB: .5, kind: "heavy", shake: .18 }).mv("B", 3.1, .35, -.7, -9.3, { ease: "out", face: "A" }).fx(3.12, "dust", { a: "B", n: 14 })
   .cam(2.5, 1.1, { type: "low", tgt: "mid", az: 100, dist: 5.5, h: .35, fov: 50 })
   .mv("A", 3.6, 1, 3.6, -5.8, { ease: "io", face: "B" }).mv("B", 3.6, 1, -2.8, -9.6, { ease: "io", face: "A" })
   .cam(3.6, 1, { type: "orbit", tgt: "mid", r: 8, h: 2.4, a0: 20, w: 25, fov: 46 })
   .sfx(4.6, "dash", { a: "B" }).mv("B", 4.6, .45, 2.4, -6.4, { ease: "lin" })
   .clash(4.82, "c5", { att: "B", B: "light1", A: "light1", kind: "cross", shake: .16 })
   .cam(4.6, 1, { type: "close", tgt: "clash", dist: 1.7, az: 60, el: 8, fov: 38 })
   .clash(5.22, "c6", { att: "A", A: "heavy", B: "block", dB: .7, kind: "shock", shake: .24, big: 1 }).mv("B", 5.55, .4, .3, -7.7, { ease: "out", face: "A" }).fx(5.6, "dust", { a: "B", n: 22 }).fx(5.55, "crack", { a: "B", r: 1.6 })
   // ---- full-only: Violet walks his brother back, Crimson answers from the air
   .cam(5.6, 1.4, { type: "track", tgt: "B", side: -3.4, back: 1.2, up: 1.3, fov: 52 })
   .mv("B", 5.6, 1, 2.6, -6.6, { ease: "io", face: "A" }).st("B", 6.6, "light1", .32).st("A", 6.62, "dodge", .36).mv("A", 6.62, .32, 4.6, -4.6, { ease: "out", face: "B" })
   .st("B", 6.95, "light2", .3)
   .cam(7.0, .8, { type: "orbit", tgt: "mid", r: 4.2, h: 1.0, a0: 200, w: 70, fov: 46 })
   .mv("A", 7.0, .6, 3.2, -7.0, { ease: "io", air: 1.4, face: "B" }).clash(7.25, "c7", { att: "A", A: "light1", B: "block", kind: "aerial", shake: .16 }).fx(7.62, "land", { a: "A" })
   // ---- after the cut: they part, then Violet's charging heavy
   .cam(7.8, 1.1, { type: "orbit", tgt: "mid", r: 10, h: 4, a0: 140, w: -30, fov: 48 })
   .mv("A", 7.8, .6, 4.2, -3, { ease: "io", face: "B" }).mv("B", 7.8, .6, -1, -9.2, { ease: "io", face: "A" })
   .cam(8.9, 1, { type: "track", tgt: "B", side: 3.6, back: .6, up: 1.4, fov: 50 })
   .sfx(8.9, "dash", { a: "B" }).mv("B", 8.9, .55, 3.0, -4.4, { ease: "lin" })
   .clash(9.5, "c8", { att: "B", B: "heavy", A: "block", dA: .7, kind: "heavy2", shake: .22, big: 1 }).mv("A", 9.85, .45, 5.4, -1.3, { ease: "out", face: "B" }).fx(9.9, "dust", { a: "A", n: 20 }).fx(9.85, "crack", { a: "A", r: 1.3 })
   .cam(9.9, 1.1, { type: "ots", from: "A", to: "B", side: .7, back: 2.2, up: .35, fov: 46 });

  s.line(.25, "c", "Then I\u2019ll stop you myself!").say(2.6, "dl3b").line(6.3, "v", "Still swinging like a child.").say(8.0, "dl4b");  S.push(s);
  /* ======================== 3. Close combat: swords away, fists and kicks across the stone circle ============== */
  s = new SB(3, "close", "Close combat", 9, { cut: [4.4, 6.4] });
  s.wpn("A", 0, "sheathe").wpn("B", 0, "sheathe").sfx(.1, "sheath", { a: "A" }).sfx(.18, "sheath", { a: "B" })
   .cam(0, 1.4, { type: "orbit", tgt: "mid", r: 5, h: 1.5, a0: -40, w: 18, fov: 44 })
   .mv("B", .6, .4, 4.6, -2.4, { ease: "io", face: "A" })
   .clash(1.05, "c9", { att: "B", B: "light1", A: "block", kind: "fist", hp: 2 })
   .st("B", 1.37, "light2", .3).st("A", 1.39, "dodge", .36).mv("A", 1.39, .32, 6.3, -2.2, { ease: "out", face: "B" })
   .cam(1.4, 1.2, { type: "track", tgt: "A", side: 2.6, back: .4, up: 1.2, fov: 50 })
   .mv("A", 1.8, .2, 5.5, -3.0, { ease: "io", face: "B" })
   .st("A", 1.85, "light1", .32).hit("B", 1.94, { kind: "punch" }).st("A", 2.17, "light2", .32).hit("B", 2.27, { kind: "punch" })
   .st("A", 2.49, "light3", .45).hit("B", 2.6, { kind: "kick", react: "hurt", shake: .14 }).mv("B", 2.6, .42, 7.6, -5.4, { ease: "out", face: "A" }).fx(2.95, "dust", { a: "B", n: 10 })
   .cam(2.6, 1.0, { type: "low", tgt: "B", az: -70, dist: 4.2, h: .3, fov: 50 })
   .mv("A", 2.75, .5, 6.5, -4.3, { ease: "io", face: "B" })
   .st("B", 3.25, "light1", .32).st("A", 3.25, "dodge", .36).mv("A", 3.25, .32, 5.9, -3.6, { ease: "out", face: "B" })
   .st("B", 3.57, "light2", .32).hit("A", 3.66, { kind: "punch" })
   .clash(3.89, "c10", { att: "B", B: "light3", A: "block", kind: "kick", hp: 3 })
   .cam(3.6, .8, { type: "close", tgt: "mid", dist: 2.3, az: 120, el: 6, fov: 40 })
   .mv("A", 4.2, .15, 6.9, -4.6, { ease: "io", face: "B" }).st("A", 4.3, "heavy", .62).hit("B", 4.6, { kind: "heavy", react: "stunned", d: .7, shake: .3 })
   .mv("B", 4.6, .35, 11.2, -11.0, { ease: "out", face: "A" }).fx(4.95, "pillarHit", { pillar: "c2" }).sfx(4.95, "rock")
   // ---- full-only: Violet kicks off the pillar over his brother
   .cam(4.4, 1.0, { type: "wide", p: [3, 4.5, -2], at: "mid", fov: 50 })
   .mv("A", 5.0, .5, 9.9, -9.6, { ease: "io", face: "B" })
   .mv("B", 5.4, .7, 8.2, -7.6, { ease: "io", air: 2.2, face: "A" }).clash(5.65, "c11", { att: "B", B: "light1", A: "block", kind: "aerialKick", hp: 2 }).fx(6.1, "land", { a: "B" })
   .cam(5.4, 1.0, { type: "orbit", tgt: "mid", r: 4.6, h: 1.8, a0: 160, w: 60, fov: 48 })
   // ---- Violet throws and breaks away: the chase begins
   .cam(6.4, 1.3, { type: "ots", from: "B", to: "A", side: -.6, back: 2.0, up: .3, fov: 46 })
   .st("B", 6.5, "throw", .25).fx(6.56, "kunai", { from: "B", to: "A" }).st("A", 6.62, "dodge", .36).mv("A", 6.62, .34, 10.6, -8.1, { ease: "out", face: "B" })
   .wpn("A", 6.4, "draw").wpn("B", 6.4, "draw")
   .cam(7.7, 1.3, { type: "track", tgt: "B", side: 3.4, back: -1.5, up: 1.2, fov: 58 })
   .mv("B", 7.1, 1.9, 16, 4, { ease: "lin", face: "move" }).mv("A", 7.5, 1.5, 12, 0, { ease: "lin", face: "move" }).sfx(7.1, "dash", { a: "B" }).sfx(7.5, "dash", { a: "A" });

  s.line(2.8, "c", "I\u2019m not the kid you left behind!").line(6.5, "v", "Catch me, then.").line(7.95, "c", "Violet!");  S.push(s);
  /* ======================== 4. Chase: across the field, along the cliff wall, midair, over the ravine ========== */
  s = new SB(4, "chase", "Chase", 10, { cut: [4.0, 6.2] });
  s.music(0, "chase")
   .mv("B", 0, 1.1, 25.5, 19.7, { ease: "lin", face: "move" }).mv("A", 0, 1.4, 22, 12, { ease: "lin", face: "move" })
   .cam(0, 1.3, { type: "track", tgt: "B", side: -3.6, back: .3, up: 1.3, fov: 58 })
   .mv("B", 1.1, .45, 27.4, 26.9, { ease: "lin", face: "move" }).mv("B", 1.55, 1.6, 42.8, 27.0, { ease: "lin", wall: 1, face: "move" })
   .mv("A", 1.4, .9, 30, 21.5, { ease: "lin", face: "move" }).mv("A", 2.3, 1.0, 43.2, 22.6, { ease: "lin", face: "move" })
   .cam(1.3, 1.8, { type: "track", tgt: "A", side: -2.2, back: 4.2, up: 2.0, fov: 62, look: "B" })
   .mv("B", 3.15, .58, 45.6, 22.6, { ease: "io", air: 1.4, face: "A" }).mv("A", 3.3, .5, 45.0, 22.4, { ease: "io", air: 2.1, face: "B" })
   .clash(3.47, "c12", { att: "A", A: "light1", B: "light1", lag: .01, kind: "midair", shake: .18 })
   .cam(3.1, .9, { type: "orbit", tgt: "mid", r: 3.6, h: .2, a0: 250, w: 80, fov: 50 })
   .fx(3.75, "land", { a: "A" }).fx(3.73, "land", { a: "B" })
   .mv("B", 3.8, .25, 46.8, 22.2, { ease: "out", face: "A" }).mv("A", 3.8, .25, 44.6, 21.6, { ease: "out", face: "B" })
   // ---- full-only: zig-zag, thrown kunai deflected, a dash slash that only finds air
   .cam(4.0, 1.1, { type: "track", tgt: "B", side: 3.2, back: -.5, up: 1.1, fov: 56 })
   .mv("B", 4.0, .5, 48.6, 26, { ease: "lin", face: "move" }).mv("B", 4.5, .7, 48.4, 15.5, { ease: "lin", face: "move" }).mv("A", 4.1, 1.1, 46.5, 19.5, { ease: "lin", face: "B" })
   .st("B", 4.6, "throw", .22).fx(4.64, "kunai", { from: "B", to: "A" }).st("A", 4.76, "block", .4).fx(4.86, "deflect", { a: "A" }).sfx(4.86, "clang", { a: "A", v: .5 })
   .cam(5.1, 1.1, { type: "low", tgt: "A", az: 80, dist: 4, h: .3, fov: 52 })
   .mv("A", 5.3, .4, 48.0, 17.0, { ease: "lin" }).st("A", 5.45, "light1", .32).st("B", 5.45, "dodge", .36).mv("B", 5.45, .36, 49.0, 19.6, { ease: "out", face: "A" })
   .mv("B", 5.85, .35, 49.1, 22.0, { ease: "lin", face: "move" }).mv("A", 5.85, .35, 48.4, 20.8, { ease: "lin", face: "move" })
   // ---- over the ravine, up onto the plateau, caught
   .cam(6.2, 1.1, { type: "wide", p: [53.5, 3.5, 9], at: [54, 3, 21.5], fov: 54, track: "mid" })
   .mv("B", 6.2, .75, 58.4, 22.0, { ease: "lin", air: 3.4, face: "move" }).mv("A", 6.45, .75, 57.8, 20.6, { ease: "lin", air: 3.6, face: "move" })
   .fx(6.95, "land", { a: "B" }).fx(7.2, "land", { a: "A" })
   .cam(7.3, 1.3, { type: "track", tgt: "A", side: 3.0, back: 1.0, up: 1.2, fov: 54, look: "B" })
   .mv("B", 6.95, 1.6, 70.6, 20.9, { ease: "lin", face: "move" }).mv("A", 7.2, 1.45, 69.3, 20.2, { ease: "lin", face: "move" })
   .face("B", 8.45, "A")
   .clash(8.6, "c13", { att: "A", A: "light1", B: "block", lag: -.06, kind: "catch", shake: .22 })
   .cam(8.6, 1.4, { type: "orbit", tgt: "mid", r: 3.2, h: 1.1, a0: 30, w: -45, fov: 44 })
   .mv("A", 9.1, .45, 68.8, 19.5, { ease: "out", face: "B" }).mv("B", 9.1, .45, 73.6, 21.4, { ease: "out", face: "A" });

  s.line(1.2, "v", "You were always one step behind me.").line(3.5, "c", "Not anymore!").line(5.6, "v", "Missed.").line(6.4, "c", "You\u2019re not getting away!").line(8.7, "v", "Persistent.");  S.push(s);
  /* ======================== 5. Cinematic clashes: the bind, a six-cut exchange, the plunge ===================== */
  s = new SB(5, "clashes", "Cinematic clashes", 10, { cut: [5.9, 7.6] });
  s.music(0, "build")
   .cam(0, .5, { type: "close", tgt: "A.head", dist: .9, az: 0, el: 2, fov: 30 }).cam(.5, .5, { type: "close", tgt: "B.head", dist: .9, az: 0, el: 2, fov: 30 })
   .cam(1.0, .7, { type: "orbit", tgt: "mid", r: 2.4, h: 1.3, a0: 90, w: 60, fov: 44 })
   .mv("A", 1.0, .45, 70.5, 20.15, { ease: "lin" }).mv("B", 1.0, .45, 71.9, 20.7, { ease: "lin" })
   .clash(1.12, "c14", { att: "A", A: "heavy", B: "heavy", kind: "bind", slow: { d: .5, k: .3 }, shake: .28, big: 1 })
   .st("A", 1.74, "block", 1.2).st("B", 1.74, "block", 1.2).fx(1.42, "bind", { d: 1.5 }).fx(1.42, "ring", { at: "mid" }).fx(1.42, "dust", { at: "mid", n: 30, ring: 1 }).fx(1.7, "aura", { a: "A", d: 1.3 }).fx(1.7, "aura", { a: "B", d: 1.3 }).sfx(1.45, "scrape", { d: 1.4 })
   .mv("A", 1.76, .6, 70.25, 20.0, { ease: "io" }).mv("B", 1.76, .6, 71.65, 20.55, { ease: "io" }).mv("A", 2.36, .55, 70.55, 20.2, { ease: "io" }).mv("B", 2.36, .55, 71.95, 20.75, { ease: "io" })
   .cam(1.7, 1.25, { type: "close", tgt: "clash", dist: 1.0, az: 90, el: 10, fov: 30 })
   .mv("A", 2.95, .4, 67.6, 18.9, { ease: "out", face: "B" }).mv("B", 2.95, .4, 74.9, 22.0, { ease: "out", face: "A" }).fx(2.98, "dust", { a: "A", n: 16 }).fx(2.98, "dust", { a: "B", n: 16 }).sfx(2.96, "impact", { v: .6 })
   .cam(2.95, .9, { type: "wide", p: [71.2, 2.2, 12.5], at: "mid", fov: 52 })
   .sfx(3.35, "dash", { a: "B" }).mv("B", 3.35, .32, 69.1, 19.6, { ease: "lin" })
   .st("B", 3.5, "light1", .32).st("A", 3.52, "dodge", .36).mv("A", 3.52, .32, 66.9, 18.2, { ease: "out", face: "B" })
   .st("B", 3.82, "light2", .32).st("A", 3.9, "dodge", .36).mv("A", 3.9, .3, 67.2, 17.4, { ease: "out", face: "B" })
   .cam(3.85, .85, { type: "track", tgt: "A", side: 2.8, back: .2, up: 1.3, fov: 50, look: "B" })
   .mv("B", 4.0, .3, 68.4, 18.6, { ease: "io", face: "A" })
   .st("B", 4.14, "light3", .45).st("A", 4.2, "dodge", .36).mv("A", 4.2, .3, 67.1, 18.0, { ease: "out", face: "B" })
   .clash(4.62, "c15", { att: "B", B: "light1", A: "light1", kind: "thrust" })
   .clash(4.94, "c16", { att: "B", B: "light2", A: "light2", kind: "spin" })
   .clash(5.26, "c17", { att: "B", B: "light3", A: "light3", dB: .45, dA: .45, kind: "rising", shake: .2 })
   .cam(4.7, 1.2, { type: "orbit", tgt: "mid", r: 2.8, h: 1.0, a0: -30, w: 95, fov: 46 })
   .hit("A", 5.72, { kind: "cut", react: "hurt", d: .4 }).inj("A", 5.72, { armL: .86 }).mv("A", 5.72, .25, 66.7, 17.8, { ease: "out", face: "B" })
   // ---- full-only: Crimson, one arm hurt, leaps and plunges; Violet holds
   .cam(5.9, .6, { type: "low", tgt: "A", az: 130, dist: 5.5, h: .2, fov: 52 })
   .mv("A", 6.0, .72, 67.9, 19.0, { ease: "io", air: 3.6, face: "B" })
   .clash(6.42, "c18", { att: "A", A: "heavy", B: "block", dB: .75, kind: "crater", slow: { d: .45, k: .35 }, shake: .3, big: 1 })
   .cam(6.5, 1.1, { type: "wide", p: [64.5, 1.6, 23.5], at: "mid", fov: 50 })
   .fx(6.75, "crack", { a: "B", r: 3.2 }).fx(6.75, "debris", { a: "B", n: 14 }).fx(6.75, "ring", { a: "B" })
   // ---- they skid apart; Crimson favours the arm
   .cam(7.6, 1.2, { type: "orbit", tgt: "mid", r: 8, h: 2.2, a0: 60, w: 20, fov: 48 })
   .mv("A", 7.6, .5, 66.5, 18.4, { ease: "out", face: "B" }).mv("B", 7.6, .5, 71, 20.6, { ease: "out", face: "A" }).fx(7.62, "dust", { a: "A", n: 10 })
   .cam(8.8, 1.2, { type: "ots", from: "B", to: "A", side: -.7, back: 2.3, up: .35, fov: 44 });

  s.say(.1, "dl8b").line(5.75, "v", "That arm is finished.").line(7.7, "c", "I only need one.").line(9.1, "v", "Then I\u2019ll take that one too.");  S.push(s);
  /* ======================== 6. Escalation: faster, one-handed, the plateau breaking ============================ */
  s = new SB(6, "escalate", "Escalation", 8, { cut: [3.6, 5.4], light: "storm" });
  s.music(0, "peak").light(0, "storm", 1.5)
   .cam(0, .9, { type: "orbit", tgt: "mid", r: 4, h: 1.6, a0: 200, w: 110, fov: 50 })
   .mv("A", .15, .4, 68.3, 19.2, { ease: "lin" }).mv("B", .15, .4, 69.6, 19.8, { ease: "lin" })
   .clash(.42, "c19", { att: "A", A: "light1", B: "light1", kind: "rush", shake: .18 })
   .clash(.74, "c20", { att: "B", B: "light2", A: "light2", kind: "flurry" })
   .clash(1.06, "c21", { att: "A", A: "light3", B: "light3", dA: .45, dB: .45, kind: "sweep", shake: .22 }).fx(1.2, "crack", { at: "mid", r: 2.6, line: 1 })
   .cam(.9, .85, { type: "close", tgt: "clash", dist: 1.6, az: -70, el: 6, fov: 40 })
   .clash(1.62, "c22", { att: "B", B: "heavy", A: "block", dA: .7, kind: "guardBreak", hp: 9, shake: .26 }).mv("A", 1.95, .4, 67.1, 17.3, { ease: "out", face: "B" }).fx(1.98, "dust", { a: "A", n: 14 })
   .cam(1.75, .85, { type: "low", tgt: "A", az: -110, dist: 4.2, h: .25, fov: 50, look: "B" })
   .mv("B", 2.2, .3, 68.3, 18.1, { ease: "io", face: "A" })
   .clash(2.45, "c23", { att: "A", A: "light1", B: "block", kind: "counter", shake: .2 })
   .cam(2.6, 1.0, { type: "orbit", tgt: "mid", r: 6, h: 2.5, a0: 0, w: -60, fov: 48 })
   .mv("A", 2.95, .5, 66.8, 18.0, { ease: "out", face: "B" }).mv("B", 2.95, .5, 70.8, 20.0, { ease: "out", face: "A" })
   // ---- full-only: running exchange to the edge, both airborne
   .cam(3.6, 1.8, { type: "track", tgt: "A", side: -3.0, back: .5, up: 1.6, fov: 58, look: "B" })
   .mv("A", 3.6, .9, 72.6, 13.6, { ease: "lin", face: "move" }).mv("B", 3.6, .9, 75.0, 15.0, { ease: "lin", face: "move" })
   .mv("A", 4.5, .65, 74.0, 13.0, { ease: "io", air: 2.4, face: "B" }).mv("B", 4.5, .65, 75.3, 13.7, { ease: "io", air: 2.4, face: "A" })
   .clash(4.78, "c24", { att: "A", A: "light1", B: "light1", kind: "skyCross", shake: .18 }).fx(5.15, "land", { a: "A" }).fx(5.15, "land", { a: "B" })
   .mv("A", 5.2, .2, 73.2, 13.0, { ease: "out", face: "B" }).mv("B", 5.2, .2, 76.0, 14.6, { ease: "out", face: "A" })
   // ---- the blast that throws them off the plateau
   .put("A", 5.4, 66.8, 18.0, "B").put("B", 5.4, 70.8, 20.0, "A")
   .cam(5.4, .8, { type: "wide", p: [62.5, 2.4, 25.5], at: "mid", fov: 50 })
   .mv("A", 5.75, .42, 68.9, 18.9, { ease: "lin" }).mv("B", 5.75, .42, 70.2, 19.5, { ease: "lin" }).sfx(5.75, "dash", { a: "A" })
   .clash(6.0, "c25", { att: "A", A: "heavy", B: "heavy", kind: "blast", slow: { d: .5, k: .3 }, shake: .4, big: 1 })
   .cam(6.2, 1.8, { type: "wide", p: [69.5, 6, 36], at: "mid", fov: 56 })
   .fx(6.3, "ring", { at: "mid", r: 22 }).fx(6.3, "debris", { at: "mid", n: 30 }).fx(6.3, "pillarBreak", { pillar: "p6" }).fx(6.3, "pillarBreak", { pillar: "p7" }).flash(6.3, .6, .5)
   .mv("A", 6.45, 1.4, 52, 8, { ease: "out", air: 5, face: "B" }).mv("B", 6.45, 1.4, 88, 30, { ease: "out", air: 5, face: "A" });

  s.line(1.0, "c", "I\u2019m bringing you home, Violet!").line(3.0, "v", "There is no home left.").line(5.4, "c", "Enough!");  S.push(s);
  /* ======================== 7. Chakra and transformations: fire, flicker, eyes, the ember shroud =============== */
  s = new SB(7, "chakra", "Chakra and transformations", 8, { cut: [3.4, 5.2], light: "dusk2" });
  s.music(0, "chakra").light(0, "dusk2", .5).inj("A", 0, { armL: 0 })
   .put("A", 0, 34, -74, "B").put("B", 0, 106, -76, "A").mv("A", 0, .7, 40.5, -83, { ease: "out", air: 3, face: "B" }).mv("B", 0, .7, 99.5, -84, { ease: "out", air: 3, face: "A" })
   .fx(.7, "land", { a: "A", big: 1 }).fx(.7, "land", { a: "B", big: 1 })
   .cam(0, 1.2, { type: "wide", p: [70, 16, -42], at: [70, -5, -84], fov: 58 })
   .st("A", 1.2, "cast", 1.4).fx(1.2, "charge", { a: "A", col: "#ff7a2a", d: 1.4 }).sfx(1.2, "charge", { d: 1.4 })
   .cam(1.2, 1.4, { type: "orbit", tgt: "A", r: 3.2, h: 1.4, a0: -30, w: 40, fov: 44 })
   .fx(2.6, "fireball", { from: "A", to: "B", d: 1.3 }).sfx(2.6, "fire")
   .cam(2.6, .8, { type: "ots", from: "A", to: "B", side: .9, back: 2.4, up: .6, fov: 40 })
   // ---- full-only: Violet flickers out of the fire
   .cam(3.4, .9, { type: "wide", p: [86, 4, -70], at: [99.5, 1.5, -84], fov: 46 })
   .st("B", 3.6, "dodge", .36).fx(3.6, "flicker", { a: "B" }).put("B", 3.62, 99.5, -89, "A").fx(3.64, "flicker", { a: "B" })
   .cam(4.3, .9, { type: "close", tgt: "B.head", dist: 1.2, az: 10, el: 3, fov: 34 }).put("B", 4.3, 99.5, -84, "A")   // up46: back on her mark on the cut, not in shot
   // ---- the eyes awaken, the shroud ignites
   .fx(5.2, "eyes", { a: "B", on: 2 }).sfx(5.2, "eye")
   .cam(5.2, 1.3, { type: "close", tgt: "A.head", dist: 1.6, az: 20, el: 4, fov: 36 })
   .say(5.2, "dl5b").fx(5.4, "shroud", { a: "A" }).sfx(5.4, "charge", { d: 2 })
   .cam(6.5, 1.5, { type: "close", tgt: "B.head", dist: 1.4, az: -15, el: 3, fov: 34 })
   .fx(6.6, "charge", { a: "B", col: "#a060ff", d: 1.4 });

  s.line(.8, "v", "You never learn.").line(2.35, "c", "Crimson Inferno!").line(3.7, "v", "Too slow, brother.");  S.push(s);
  /* ======================== 8. Susanoo reveal: Ribcage, Skeletal, Armored, Complete, Full ====================== */
  s = new SB(8, "susanoo", "Susanoo reveal", 10, { cut: [4.6, 6.0], tags: ["sus"], light: "violet" });
  s.music(0, "rise").light(0, "violet", 2)
   .fx(0, "charge", { a: "B", col: "#a060ff", d: 1.3, big: 1 }).fx(.6, "crack", { a: "B", r: 6, ring: 1 }).fx(.8, "lift", { a: "B", d: 2.4 }).sfx(0, "susCharge")
   .cam(0, 1.2, { type: "low", tgt: "B", az: 35, dist: 6, h: .3, fov: 50 })
   .sus(1.2, "stage", { n: 1 }).sfx(1.2, "susStage", { n: 1 })
   .cam(1.2, 1.3, { type: "orbit", tgt: "B", r: 7, h: 2.2, a0: 40, w: 30, fov: 48 })
   .sus(2.5, "stage", { n: 2 }).sfx(2.5, "susStage", { n: 2 })
   .cam(2.5, 1.2, { type: "orbit", tgt: "sus", r: 13, h: 4.5, a0: 70, w: 22, fov: 50 })
   .sus(3.7, "stage", { n: 3 }).sfx(3.7, "susStage", { n: 3 })
   .cam(3.7, .9, { type: "low", tgt: "sus", az: 15, dist: 16, h: .4, fov: 52, lookY: .7 })
   // ---- full-only: armour and weapon close-ups, a test cut
   .cam(4.6, .7, { type: "close", tgt: "sus.head", dist: 7, az: 25, el: 5, fov: 40 })
   .sus(5.2, "play", { anim: "light", d: 1 }).cam(5.3, .7, { type: "orbit", tgt: "sus", r: 20, h: 7, a0: 140, w: -30, fov: 48 })
   // ---- Complete, then Full: the camera climbs the giant
   .sus(6.0, "stage", { n: 4 }).sfx(6.0, "susStage", { n: 4 })
   .cam(6.0, 1.6, { type: "rise", tgt: "sus", r: 30, az: 20, y0: .1, y1: .95, look0: .15, look1: .85, fov: 50 })
   .sus(7.6, "stage", { n: 5, grow: 1.8 }).sfx(7.6, "susStage", { n: 5 })
   .cam(7.6, 1.3, { type: "rise", tgt: "sus", r: 18, az: -10, y0: .05, y1: .45, look0: .5, look1: .58, fov: 62 })
   .fx(8.9, "ring", { at: "sus", r: 30 }).fx(8.9, "dust", { at: "sus", n: 40, ring: 1, big: 1 }).shake(8.9, .3).sfx(8.9, "giantStep", { v: 1 })
   .cam(8.9, 1.1, { type: "ots", from: "A", to: "sus", side: .9, back: 2.6, up: .2, fov: 42, lookY: .75 });

  s.say(.55, "dl6b").line(3.75, "v", "Look at it, Crimson. The power to remake the world.").vox(7.6, "b_call", "B").line(8.95, "c", "Then I\u2019ll answer with everything I have!");  S.push(s);
  /* ======================== 9. Nine-Tails reveal ================================================================ */
  s = new SB(9, "fox", "Nine-Tails reveal", 10, { cut: [5.0, 6.6], tags: ["sus"], light: "ember" });
  s.music(0, "rise2").light(0, "ember", 2)
   .fx(0, "pillar", { a: "A", d: 2.2 }).fx(.2, "crack", { a: "A", r: 7, ring: 1 }).fx(.3, "lift", { a: "A", d: 1.6 }).sfx(0, "foxCharge")
   .cam(0, 1.4, { type: "low", tgt: "A", az: -40, dist: 9, h: .3, fov: 54, lookY: 3 })
   .fox(1.4, "rise").vis("A", 1.5, 0).fx(1.4, "dust", { at: "fox", n: 40, ring: 1, big: 1 }).shake(1.5, .25)
   .cam(1.4, 1.8, { type: "rise", tgt: "fox", r: 30, az: -30, y0: .05, y1: .7, look0: .2, look1: .9, fov: 52 })
   .fox(3.2, "atk", { kind: "roar" }).sfx(3.3, "roar").fx(3.45, "ring", { at: "fox", r: 34 }).fx(3.45, "leavesBurst", { at: "fox" }).fx(3.5, "debris", { at: "fox", n: 18 }).shake(3.4, .4)
   .cam(3.2, 1.4, { type: "close", tgt: "fox.head", dist: 12, az: 25, el: -4, fov: 44 })
   .cam(4.6, 1.6, { type: "orbit", tgt: "fox.tails", r: 34, h: 12, a0: 170, w: 26, fov: 50 })
   // ---- full-only: the fox walks, each step shakes the basin
   .fox(5.0, "move", { to: [46, -84], d: 1.6, speed: .6 }).cam(5.0, 1.6, { type: "low", tgt: "fox", az: 70, dist: 44, h: .5, fov: 56, lookY: .55 })
   .fox(6.6, "atk", { kind: "claw" }).sus(6.6, "play", { anim: "move", d: 1.4, step: 4 })
   .cam(6.2, 1.2, { type: "scale", p: [70, 26, -30], at: [70, 6, -84], fov: 56 })
   .say(7.4, "dl7b", 2.6).light(7.4, "split", 1.5)
   .cam(7.4, 2.6, { type: "scale", p: [70, 3.5, -52], at: [70, 12, -84], fov: 64, w: -4 });

  s.line(4.7, "v", "So the beast finally shows itself.");  S.push(s);
  /* ======================== 10. Final battle: Susanoo vs Nine-Tails ============================================= */
  s = new SB(10, "giants", "Final battle", 11, { cut: [5.2, 7.4], tags: ["sus"] });
  s.music(0, "giants")
   .fox(0, "move", { to: [58, -82], d: 1.6, speed: 1.4 }).sus(0, "move", { to: [90, -84], d: 1.6 })
   .cam(0, 1.6, { type: "track", tgt: "fox", side: -34, back: 6, up: 9, fov: 54, look: "fox" })
   .fox(1.6, "atk", { kind: "claw" }).sus(1.55, "play", { anim: "light", d: 1.0 })
   .e(1.9, { k: "gclash", id: "g1", kind: "clawParry", at: "giants", slow: { d: .45, k: .35 }, shake: .35 })
   .cam(1.6, 1.0, { type: "orbit", tgt: "giants", r: 46, h: 20, a0: 190, w: -14, fov: 50 })
   .sus(2.25, "play", { anim: "hit", d: .8 }).fox(2.2, "move", { to: [54, -82], d: .5, speed: .4 })
   .sus(2.8, "play", { anim: "heavy", d: 1.4 }).fox(2.95, "move", { to: [60, -70], d: .8, air: 7 })
   .cam(2.7, 1.3, { type: "low", tgt: "giants", az: -60, dist: 55, h: .6, fov: 54, lookY: 10 })
   .e(3.95, { k: "gclash", id: "g2", kind: "slamMiss", at: [66, -80], shake: .3 })
   .fox(4.0, "move", { to: [74, -78], d: .5, speed: 1.2 }).fox(4.35, "atk", { kind: "sweep" })
   .e(4.7, { k: "gclash", id: "g3", kind: "tailHit", at: "sus", shake: .3 }).sus(4.72, "play", { anim: "hit", d: .8 })
   .cam(4.0, 1.2, { type: "orbit", tgt: "giants", r: 40, h: 14, a0: 100, w: 30, fov: 50 })
   // ---- full-only: arrow barrage, dodges, a slam ring
   .sus(5.2, "play", { anim: "barrage", d: 1.6 }).fx(5.5, "volley", { from: "sus", to: "fox", n: 6, d: .6 })
   .fox(5.3, "move", { to: [66, -94], d: .6, speed: 1.4 }).fox(5.9, "move", { to: [72, -74], d: .6, speed: 1.4 })
   .cam(5.2, 1.1, { type: "track", tgt: "fox", side: 30, back: -10, up: 12, fov: 56, look: "sus" })
   .sus(6.5, "play", { anim: "devast", d: 1.2 }).e(7.0, { k: "gclash", id: "g4", kind: "slamRing", at: "sus", shake: .3 }).fox(6.6, "move", { to: [60, -84], d: .6, air: 6 })
   .cam(6.3, 1.1, { type: "scale", p: [80, 30, -40], at: "giants", fov: 58 })
   // ---- reset, roar, the world-cleaving wave and the leap over it
   .put("fox", 7.4, 54, -84).fox(7.4, "move", { to: [52, -84], d: .9, speed: .6 }).sus(7.4, "move", { to: [92, -84], d: .9 })
   .cam(7.4, 1.0, { type: "close", tgt: "fox.head", dist: 14, az: -30, el: 0, fov: 44 })
   .fox(8.4, "atk", { kind: "roar" }).sfx(8.45, "roar", { v: .8 }).sus(8.4, "play", { anim: "strike", d: 1.6 })
   .fx(9.1, "wave", { from: "sus", to: "fox", d: .8 }).fox(9.25, "move", { to: [56, -84], d: .8, air: 9 })
   .cam(8.4, 1.4, { type: "scale", p: [70, 8, -40], at: "giants", fov: 60 })
   .e(10.05, { k: "gclash", id: "g5", kind: "landing", at: "fox", shake: .3 })
   .cam(9.8, .6, { type: "close", tgt: "fox.head", dist: 10, az: 10, el: 2, fov: 38 }).cam(10.4, .6, { type: "close", tgt: "sus.head", dist: 12, az: -10, el: 2, fov: 38 });

  s.line(.7, "c", "Everything I\u2019ve got!").line(2.9, "v", "Fall!").line(4.4, "c", "Not today!").line(6.5, "v", "Disappear!").line(8.5, "v", "One strike to end this!").line(10.1, "c", "Then come on!");  S.push(s);
  /* ======================== 11. Final moment: beast bomb against the heaven-falling blade ======================= */
  s = new SB(11, "finale", "Final moment", 8.6, { tags: ["sus"] });
  s.music(0, "final")
   .fox(0, "atk", { kind: "bomb" }).fx(0, "orb", { d: 2.6 }).sus(0, "play", { anim: "ultimate", d: 3.6 }).fx(.2, "charge", { at: "sus", col: "#b070ff", d: 2.4, big: 1 }).sfx(0, "bombCharge", { d: 2.6 })
   .cam(0, 1.4, { type: "scale", p: [70, 40, -16], at: "giants", fov: 56 })
   .cam(1.4, 1.2, { type: "close", tgt: "fox.head", dist: 13, az: 35, el: 0, fov: 42 })
   .cam(2.6, .7, { type: "low", tgt: "giants", az: 0, dist: 60, h: .5, fov: 58, lookY: 12 })
   .fx(2.6, "bomb", { d: .7 })
   .e(3.3, { k: "gclash", id: "g6", kind: "final", at: "giants", slow: { d: .5, k: .3 }, shake: .5 }).flash(3.3, 1, 1.6).music(3.3, "silence")
   .cam(3.3, 1.1, { type: "wide", p: [70, 28, -10], at: [70, 8, -84], fov: 62 })
   .e(4.4, { k: "giantsOff" }).put("A", 4.4, 62, -84, "B").put("B", 4.4, 78, -84, "A").vis("A", 4.4, 1).wpn("A", 4.4, "sheathe").wpn("B", 4.4, "sheathe").light(4.4, "after", 1.2)
   .cam(4.4, 4.2, { type: "crane", p0: [70, -7.6, -71], p1: [70, -4, -64], at: [70, -8.7, -84], fov: 50 })
   .title(5.2, 3.4).end(8.6);

  s.line(.2, "c", "VIOLET!").line(1.55, "v", "CRIMSON!").vox(1.55, "b_cry", "B").line(4.8, "c", "\u2026You\u2019re still my brother.").line(6.8, "v", "\u2026Then don\u2019t let go.");  S.push(s);
  /* ======================== 11b. Fighters-only finale (only when susanoo2.js could not load) =================== */
  s = new SB(12, "finale_core", "Final moment (fighters)", 7, { tags: ["core"], light: "dusk2" });
  s.music(0, "final")
   .put("A", 0, 52, -84, "B").put("B", 0, 88, -84, "A")
   .st("A", .2, "cast", 1.4).st("B", .2, "cast", 1.4).fx(.2, "charge", { a: "A", col: "#ff7a2a", d: 1.6, big: 1 }).fx(.2, "charge", { a: "B", col: "#a060ff", d: 1.6, big: 1 }).sfx(.2, "charge", { d: 1.6 })
   .cam(0, 1.8, { type: "wide", p: [70, 10, -60], at: [70, 1, -84], fov: 56 })
   .fx(1.8, "fireball", { from: "A", to: [70, 1.5, -84], d: .7 }).fx(1.8, "fireball", { from: "B", to: [70, 1.5, -84], d: .7, col: "#a060ff" })
   .cam(1.8, .7, { type: "low", tgt: [70, 1.5, -84], az: 90, dist: 22, h: .4, fov: 54 })
   .e(2.5, { k: "gclash", id: "g7", kind: "final", at: [70, 1.5, -84], slow: { d: .5, k: .25 }, shake: .4 }).flash(2.5, 1, 1.4).music(2.5, "silence")
   .cam(2.5, 4.5, { type: "crane", p0: [70, 4, -66], p1: [70, 11, -56], at: [70, .5, -84], fov: 52 })
   .title(3.4, 3.4).end(7);

  s.line(.3, "c", "VIOLET!").line(1.3, "v", "CRIMSON!").vox(1.3, "b_cry", "B").line(3.6, "c", "\u2026You\u2019re still my brother.").line(5.4, "v", "\u2026Then don\u2019t let go.");  S.push(s);
  return S;
}

/* ---------------------------------------------------------------- compile */
export const SCENE_DEFS = scenes();
export function compile(profile = "full", opt = {}){
  const lite = profile === "lite" || profile === "core-lite", core = profile === "core" || profile === "core-lite";
  const list = SCENE_DEFS.filter(s => core ? !s.tags.includes("sus") : !s.tags.includes("core"));
  const out = { profile, scenes: [], events: [], segs: { A: [], B: [] }, shots: [], dur: 0, slows: [] };
  let T0 = 0;
  for(const sc of list){
    let ev = sc.ev.slice().sort((a, b) => a.t - b.t || ord(a) - ord(b)), dur = sc.dur;
    if(lite && sc.cutW){
      const [c0, c1] = sc.cutW, gap = c1 - c0;
      // where the full version has each fighter at c1 (so the lite cut is a clean camera cut, not a drift)
      const at = { A: posAt(ev, "A", c1), B: posAt(ev, "B", c1) };
      ev = ev.filter(e => !(e.t >= c0 && e.t < c1)).map(e => e.t >= c1 ? Object.assign({}, e, { t: e.t - gap }) : e);
      for(const a of ACTORS) if(at[a]) ev.push({ k: "put", a, x: at[a].x, z: at[a].z, face: at[a].face, t: c0, lite: 1 });
      // a shot running into the window ends at c0; the first shot after the window starts at c0
      for(const e of ev) if(e.k === "cam" && e.t < c0 && e.t + e.d > c0) e.d = c0 - e.t;
      ev.sort((a, b) => a.t - b.t || ord(a) - ord(b));
      dur -= gap;
    }
    out.scenes.push({ n: sc.n, id: sc.id, name: sc.name, t0: T0, t1: T0 + dur, dur, light: sc.light0 });
    for(const e of ev){ const g = Object.assign({}, e, { t: e.t + T0, scene: sc.n }); out.events.push(g);
      if(g.k === "cam") out.shots.push({ t0: g.t, t1: g.t + g.d, spec: g.spec, scene: sc.n });
      if(g.k === "slow") out.slows.push({ t0: g.t, t1: g.t + g.d, s: g.s }); }
    T0 += dur;
  }
  out.dur = T0;
  out.events.sort((a, b) => a.t - b.t || ord(a) - ord(b));
  out.shots.sort((a, b) => a.t0 - b.t0);
  // fill any shot gap with the previous shot (no frame without a camera) and clamp overlaps (a new shot is a cut)
  for(let i = 0; i < out.shots.length - 1; i++){ const a = out.shots[i], b = out.shots[i + 1]; if(a.t1 > b.t0) a.t1 = b.t0; if(a.t1 < b.t0) a.t1 = b.t0; }
  if(out.shots.length) out.shots[out.shots.length - 1].t1 = Math.max(out.shots[out.shots.length - 1].t1, out.dur);
  // motion segments per fighter (absolute): mv segments chained from the previous end position
  for(const a of ACTORS) out.segs[a] = chainSegs(out.events, a);
  // slow-mo windows (timeline seconds); real duration = sum of each window stretched by 1/k
  out.slows.push(...out.events.filter(e => (e.k === "clash" || e.k === "gclash") && e.slow).map(e => { const st = e.k === "clash" ? strikeOf(out.events, e) : 0; return { t0: e.t + st, t1: e.t + st + e.slow.d, s: e.slow.k, from: e.id }; }));
  // hit-stop (up46): a big clash with no slow-mo window freezes for one grid step, starting on its beat
  for(const e of out.events) if(e.k === "clash") e.at = e.t + strikeOf(out.events, e); else if(e.k === "hit") e.at = e.t + HIT_DELAY;   // strike instant = the anchor
  for(const e of out.events) if(e.k === "clash" && e.big && !e.slow){ const t = e.t + strikeOf(out.events, e), d = gridLen() * HITSTOP_K; out.slows.push({ t0: t, t1: t + d, s: HITSTOP_K, from: e.id, stop: 1 }); }
  out.slows.sort((a, b) => a.t0 - b.t0);
  out.plainDur = out.dur + out.slows.reduce((n, w) => n + (w.t1 - w.t0) * (1 / w.s - 1), 0);
  out.sync = beatSync(out, opt);
  out.realDur = out.sync.dur;      // music seconds = what the viewer sees
  scheduleTalk(out);
  return out;
}
/* motion segments of one fighter (absolute), chained from where the fighter really is when each move starts.
   up46: a move that starts while the previous one is still running starts from the previous move's position at that
   instant (it used to start from the previous move's END point, which teleported the fighter by up to 1.9 m). */
export function segPos(s, t){ const k = s.t1 > s.t0 ? cl((t - s.t0) / (s.t1 - s.t0)) : 1, q = (EASE[s.ease] || sm)(k); return { x: lerp(s.x0, s.x1, q), z: lerp(s.z0, s.z1, q), k }; }
export function chainSegs(events, a){
  const segs = []; let cur = null, prev = null;
  for(const e of events){ if(e.a !== a) continue;
    if(e.k === "put"){ cur = { x: e.x, z: e.z }; prev = { t0: e.t, t1: e.t, x0: e.x, z0: e.z, x1: e.x, z1: e.z, put: 1, face: e.face, ease: "lin", air: 0, wall: 0 }; segs.push(prev); }
    else if(e.k === "mv" && cur){ let x0 = cur.x, z0 = cur.z;
      if(prev && !prev.put && e.t < prev.t1 - 1e-9){ const p = segPos(prev, e.t); x0 = p.x; z0 = p.z; prev.cut = e.t; }
      prev = { t0: e.t, t1: e.t + e.d, x0, z0, x1: e.x, z1: e.z, ease: e.ease, air: e.air, wall: e.wall, face: e.face }; segs.push(prev); cur = { x: e.x, z: e.z }; } }
  return segs;
}
/* nominal strike time of the attacker's state (anim.js sword/one-handed/unarmed sets share these to within a frame);
   slow-mo windows open here. The director fires the impact on the real clip's strike frame. */
export const STRIKE = { light1: .085, light2: .085, light3: .095, heavy: .3, throw: .1 };
function strikeOf(evs, c){ const s = evs.find(e => e.k === "st" && e.a === c.att && Math.abs(e.t - c.t) < 1e-6); return s ? (STRIKE[s.state] || .085) : .085; }
const ORD = { put: 0, mv: 1, face: 2, wpn: 3, vis: 3, inj: 3, st: 4, clash: 5, cam: 6 };
const ord = e => ORD[e.k] == null ? 7 : ORD[e.k];
function posAt(ev, a, t){ // full-version position of fighter a at scene time t (same chaining as the director)
  let face = null; const segs = chainSegs(ev.filter(e => e.t <= t + 1e-9), a); if(!segs.length) return null;
  for(const e of ev){ if(e.a !== a || e.t > t + 1e-9) continue; if(e.k === "put") face = e.face; else if(e.k === "mv" && e.face) face = e.face; }
  const s = segs[segs.length - 1], cur = segPos(s, t);
  return { x: cur.x, z: cur.z, face: face === "move" ? (a === "A" ? "B" : "A") : face || (a === "A" ? "B" : "A") };
}
/* the shot list, for DESIGN.md and the tests */
export function shotList(profile = "full"){
  const c = compile(profile);
  return c.scenes.map(s => ({ n: s.n, name: s.name, t0: +s.t0.toFixed(2), dur: +s.dur.toFixed(2),
    shots: c.shots.filter(x => x.scene === s.n).map(x => (x.t0 - s.t0).toFixed(1) + "-" + (x.t1 - s.t0).toFixed(1) + " " + x.spec.type + (x.spec.tgt ? ":" + (Array.isArray(x.spec.tgt) ? "pt" : x.spec.tgt) : "")),
    clashes: c.events.filter(e => e.scene === s.n && (e.k === "clash" || e.k === "gclash")).map(e => e.id + ":" + e.kind) }));
}

/* ---------------------------------------------------------------- up46: the original Susanoo (sux.js)
   With window.__slSusanoo2 === false (the remodel turned off) the intro builds the game's original Susanoo from
   sux.js, wrapped in the small interface the director uses for susanoo2 (build/update/play/info/crystalPos/dispose).
   sux.js places and sizes its own model per stage (1 to 4); here it sits at the origin of a holder group that the
   director moves, turns and scales like the susanoo2 root. If sux.js is missing the intro falls back to the
   fighters-only finale (Director.degrade), as it always did without susanoo2. */
export const SUX_COLOR = { id: "violet", name: "Violet", core: "#8a3cff", rim: "#dcc2ff" };
export const SUX_FIT = .55;            // holder scale: the stage-4 original stands as tall as the remodel's giant
export const sus2Off = W => !!W && W.__slSusanoo2 === false && !W.__slSus2Load;
export function suxAdapter(mod, T){
  if(!mod || typeof mod.build !== "function") return null;
  return { isSux: true, THEMES: { purple: SUX_COLOR }, ANIMS: {}, fit: SUX_FIT,
    build(scene, theme, fx, lite){
      const G = new T.Group(); G.name = "intro2_sux"; scene.add(G);
      const v = mod.build(G, theme && theme.core ? theme : SUX_COLOR, fx || (() => null), !!lite);
      const B = new T.Box3(), here = { pos: { x: 0, y: 0, z: 0 }, yaw: 0 }; let stage = 0, n = 0, box = null, side = 1;
      const A = { root: G, inner: v,
        update(dt, t, st, pl, mv){ const s = Math.max(1, Math.min(4, st | 0)); if(s !== stage){ stage = s; box = null; }
          if(pl){ G.position.set(pl.pos.x, pl.pos.y, pl.pos.z); G.rotation.y = pl.yaw || 0; }
          v.update(dt, t, s, here, mv ? 1 : 0, null); n++; },
        play(anim){ const a = String(anim || ""); if(/move|walk|idle|guard|rise|stand/i.test(a)) return;
          try{ v.swing(/heavy|strike|devast|ultimate|slam/i.test(a) ? "heavy" : "light", side = -side); }catch(e){} },
        info(){ // bounds in holder units (before the holder's own scale), refreshed while the model grows
          if(!box || n % 15 === 0){ G.updateMatrixWorld(true); const r = v.root || G; B.setFromObject(r); const s = G.scale.x || 1;
            const lo = [(B.min.x - G.position.x) / s, (B.min.y - G.position.y) / s, (B.min.z - G.position.z) / s], hi = [(B.max.x - G.position.x) / s, (B.max.y - G.position.y) / s, (B.max.z - G.position.z) / s];
            const h = Math.max(Math.abs(lo[0]), hi[0], Math.abs(lo[2]), hi[2]);   // the holder turns: use a symmetric footprint
            if(isFinite(h) && isFinite(lo[1]) && hi[1] > lo[1]) box = { lo: [-h, lo[1], -h], hi: [h, hi[1], h] }; else box = box || { lo: [-2, 0, -2], hi: [2, 6, 2] }; }
          return { bounds: box, stage }; },
        crystalPos(o){ return v.crystalPos(o); },
        dispose(){ try{ v.dispose(); }catch(e){} G.parent && G.parent.remove(G); } };
      return A; } };
}

/* ---------------------------------------------------------------- lighting presets (interpolated per scene) */
export const LIGHTS = {
  dusk:   { top: "#2b3a6e", bot: "#e88a5a", hor: "#f6b27a", fog: "#9c7b78", near: 60, far: 330, hs: "#9fb4ff", hg: "#5a3d2e", hi: .62, dc: "#ffc29a", di: 1.25, dp: [-60, 40, -50], ch: "#ff8a4a", ci: 0 },
  dusk2:  { top: "#1d2450", bot: "#b0604a", hor: "#d98a62", fog: "#6e5560", near: 50, far: 300, hs: "#8a9cff", hg: "#3e2a2a", hi: .55, dc: "#ffb088", di: 1.05, dp: [-60, 30, -40], ch: "#ff8a4a", ci: 0 },
  storm:  { top: "#151a30", bot: "#5e4a5a", hor: "#8a6a70", fog: "#4c4250", near: 40, far: 260, hs: "#8f96c8", hg: "#2c2428", hi: .5, dc: "#d8c8ff", di: .9, dp: [-40, 50, -30], ch: "#a070ff", ci: 0 },
  violet: { top: "#120a2a", bot: "#4a2a6a", hor: "#7a4aa0", fog: "#3c2a50", near: 50, far: 320, hs: "#a88cff", hg: "#241830", hi: .55, dc: "#c8a8ff", di: .8, dp: [40, 50, -40], ch: "#a060ff", ci: 2.4 },
  ember:  { top: "#2a0e10", bot: "#a0401c", hor: "#e07a30", fog: "#5a3428", near: 50, far: 320, hs: "#ffb080", hg: "#3a1a10", hi: .6, dc: "#ffa060", di: 1.0, dp: [-60, 40, -40], ch: "#ff7a2a", ci: 2.4 },
  split:  { top: "#1c0e2a", bot: "#80402c", hor: "#c0703a", fog: "#4a3040", near: 60, far: 340, hs: "#c0a0ff", hg: "#3a1a14", hi: .6, dc: "#ffa070", di: 1.0, dp: [-80, 40, -40], ch: "#b070ff", ci: 1.6 },
  after:  { top: "#3a3550", bot: "#c8a890", hor: "#e8c8a8", fog: "#a8968c", near: 20, far: 200, hs: "#e0d8ff", hg: "#6a5a50", hi: .8, dc: "#fff0e0", di: .9, dp: [-30, 60, -20], ch: "#ffffff", ci: 0 }
};

/* ---------------------------------------------------------------- world build */
export function buildWorld(T, R, lite, softDot){ const w = buildTerrain(T, R, lite); return buildProps(T, R, lite, softDot, w); }
/* step 1 (its own task): the height-field mesh. One ground() call per vertex; slope from the grid itself. */
/* terrain in two steps (each its own task in play): 1 the height field, 2 colours, normals and the mesh */
export function terrainHeights(T, R, lite){
  const seg = lite ? 72 : 112, SZ = 420, CX = 40, CZ = -20;
  const geo = R.geo(new T.PlaneGeometry(SZ, SZ, seg, seg)); geo.rotateX(-PI / 2);
  const pa = geo.attributes.position, H = new Float32Array(pa.count);
  for(let i = 0; i < pa.count; i++){ const x = pa.getX(i) + CX, z = pa.getZ(i) + CZ; H[i] = ground(x, z); pa.setX(i, x); pa.setZ(i, z); pa.setY(i, H[i]); }
  return { geo, H, seg, st: SZ / seg };
}
export function buildTerrain(T, R, lite, hf){
  const g = new T.Group(); g.name = "intro2world";
  const { geo, H, seg, st } = hf || terrainHeights(T, R, lite), N = seg + 1;
  const pa = geo.attributes.position, col = new Float32Array(pa.count * 3);
  const C = { grass: hexRgb("#4e6a34"), dry: hexRgb("#8a7a4a"), dirt: hexRgb("#6a523a"), rock: hexRgb("#6a6460"), scorch: hexRgb("#4a3a30"), stone: hexRgb("#8a8478") }, c = [0, 0, 0];
  const mix = (b, k) => { for(let j = 0; j < 3; j++) c[j] += (b[j] - c[j]) * k; };
  for(let i = 0; i < pa.count; i++){
    const x = pa.getX(i), z = pa.getZ(i), h = H[i], ix = i % N, iz = (i / N) | 0;
    const hx = H[iz * N + Math.min(N - 1, ix + 1)], hz = H[Math.min(N - 1, iz + 1) * N + ix];
    const sl = Math.min(1, (Math.abs(hx - h) + Math.abs(hz - h)) / st * .9), db = Math.hypot(x - LAYOUT.basin[0], z - LAYOUT.basin[1]);
    const k0 = .5 + .5 * Math.sin(x * .07 + z * .05); for(let j = 0; j < 3; j++) c[j] = C.grass[j] + (C.dry[j] - C.grass[j]) * k0;
    const dc = Math.hypot(x, z); if(dc < 15) mix(C.stone, .55 * (1 - dc / 15));
    if(db < 95) mix(C.scorch, .7 * (1 - sm2(60, 95, db)));
    mix(C.rock, sm2(.3, .8, sl));
    mix(C.dirt, .25 * sm2(52, 64, x) * sm2(2, 12, z) * (1 - sm2(96, 112, x)));
    const n = .9 + .1 * Math.sin(x * 1.7 + z * 2.3); col[i * 3] = c[0] * n; col[i * 3 + 1] = c[1] * n; col[i * 3 + 2] = c[2] * n;
  }
  geo.setAttribute("color", new T.BufferAttribute(col, 3)); geo.computeVertexNormals();
  const terrain = new T.Mesh(geo, R.mat(new T.MeshLambertMaterial({ vertexColors: true }))); terrain.receiveShadow = !lite; terrain.name = "terrain"; g.add(terrain);
  return { group: g, terrain };
}
/* step 2 (its own task): sky, stones, wall, trees, lights */
export function buildProps(T, R, lite, softDot, w){
  const g = w.group, terrain = w.terrain;
  // sky dome
  const skyU = { uTop: { value: new T.Color("#2b3a6e") }, uBot: { value: new T.Color("#e88a5a") }, uHor: { value: new T.Color("#f6b27a") } };
  const sky = new T.Mesh(R.geo(new T.SphereGeometry(700, 24, 12)), R.mat(new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: "varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: "uniform vec3 uTop,uBot,uHor;varying vec3 vP;void main(){float y=vP.y;vec3 c=y>0.?mix(uHor,uTop,smoothstep(0.,.55,y)):mix(uHor,uBot,smoothstep(0.,-.3,y));gl_FragColor=vec4(c,1.);}" })));
  sky.name = "sky"; sky.renderOrder = -10; g.add(sky);
  // moon
  if(T.Sprite && softDot){ const m = new T.Sprite(R.mat(new T.SpriteMaterial({ map: softDot(), color: "#fff2dc", transparent: true, opacity: .9, depthWrite: false, fog: false }))); m.position.set(-260, 210, -380); m.scale.setScalar(70); g.add(m); }
  // stone circle: pillars + ring stones; plateau pillars (breakable); the cliff wall
  const stoneM = R.mat(new T.MeshLambertMaterial({ color: "#8a847a" })), darkM = R.mat(new T.MeshLambertMaterial({ color: "#5e5a56" }));
  const pillars = {};
  for(const p of PILLARS){
    const pg = new T.Group(), gy = ground(p.x, p.z);
    const shaft = new T.Mesh(R.geo(new T.CylinderGeometry(p.r * .86, p.r, p.h, 8)), stoneM); shaft.position.y = p.h / 2; pg.add(shaft);
    const cap = new T.Mesh(R.geo(new T.BoxGeometry(p.r * 2.4, .45, p.r * 2.4)), darkM); cap.position.y = p.h + .2; cap.rotation.y = .4; pg.add(cap);
    const base = new T.Mesh(R.geo(new T.BoxGeometry(p.r * 2.6, .6, p.r * 2.6)), darkM); base.position.y = .1; pg.add(base);
    pg.position.set(p.x, gy - .2, p.z); pg.rotation.z = p.tilt; pg.userData.p = p; g.add(pg); pillars[p.id] = pg;
    shaft.castShadow = !lite;
  }
  const ringG = R.geo(new T.BoxGeometry(1.6, .3, .7)), ring = new T.InstancedMesh(ringG, stoneM, 24), M4 = new T.Matrix4(), Q = new T.Quaternion(), Vp = new T.Vector3(), Vs = new T.Vector3(1, 1, 1), E = new T.Euler();
  for(let i = 0; i < 24; i++){ const a = i / 24 * TAU, x = Math.sin(a) * 13.5, z = Math.cos(a) * 13.5; E.set(0, a, 0); Q.setFromEuler(E); Vp.set(x, ground(x, z) + .05, z); M4.compose(Vp, Q, Vs); ring.setMatrixAt(i, M4); }
  g.add(ring);
  const L = LAYOUT.wall, wallG = R.geo(new T.BoxGeometry(L.x1 - L.x0, L.h, L.th, 10, 4, 1)), wp = wallG.attributes.position, wr = rng(3);
  for(let i = 0; i < wp.count; i++){ if(wp.getY(i) > L.h / 2 - .01) wp.setY(i, wp.getY(i) + (wr() - .5) * 1.6); if(wp.getZ(i) > 0) wp.setZ(i, wp.getZ(i) + (wr() - .5) * .3); }
  wallG.computeVertexNormals();
  const wall = new T.Mesh(wallG, R.mat(new T.MeshLambertMaterial({ color: "#6e665e" }))); wall.position.set((L.x0 + L.x1) / 2, ground((L.x0 + L.x1) / 2, L.z) + L.h / 2 - .4, L.z); g.add(wall);
  // trees (instanced) and boulders, kept off the fight paths and out of the basin
  const path = [[0, 0], [16, 4], [24, 14], [27, 27], [43, 27], [47, 22], [58, 22], [70, 21], [74, 20], [74, 13]];
  const far = (x, z) => { for(const [px, pz] of path) if(Math.hypot(x - px, z - pz) < 13) return false;
    if(Math.hypot(x - LAYOUT.basin[0], z - LAYOUT.basin[1]) < 92) return false; if(Math.hypot(x, z) < 26) return false;
    if(Math.abs(x - LAYOUT.ravine.x) < 7 && z > 0 && z < 50) return false; if(x > L.x0 - 4 && x < L.x1 + 4 && Math.abs(z - L.z) < 6) return false; return Math.hypot(x - 40, z + 20) < 175; };
  const nT = lite ? 90 : 230, tr = rng(11), pts = [];
  for(let k = 0; pts.length < nT && k < nT * 12; k++){ const x = -150 + tr() * 380, z = -200 + tr() * 330; if(far(x, z)) pts.push([x, z, .8 + tr() * .7, tr() * TAU]); }
  const foliage = new T.InstancedMesh(R.geo(new T.ConeGeometry(2.2, 7, 7)), R.mat(new T.MeshLambertMaterial({ color: "#2c4a2a" })), pts.length);
  const trunks = new T.InstancedMesh(R.geo(new T.CylinderGeometry(.25, .35, 2.4, 5)), R.mat(new T.MeshLambertMaterial({ color: "#4a3426" })), pts.length);
  pts.forEach(([x, z, s, r], i) => { const y = ground(x, z); E.set(0, r, 0); Q.setFromEuler(E); Vs.set(s, s, s); Vp.set(x, y + 5.2 * s, z); M4.compose(Vp, Q, Vs); foliage.setMatrixAt(i, M4); Vp.set(x, y + 1.1 * s, z); M4.compose(Vp, Q, Vs); trunks.setMatrixAt(i, M4); });
  g.add(foliage, trunks);
  const nB = lite ? 26 : 60, br = rng(19), boulders = new T.InstancedMesh(R.geo(new T.DodecahedronGeometry(1, 0)), darkM, nB);
  for(let i = 0; i < nB; i++){ let x, z, k = 0; do { x = -80 + br() * 260; z = -170 + br() * 230; } while(!(far(x, z) || Math.hypot(x - LAYOUT.basin[0], z - LAYOUT.basin[1]) > 100) && ++k < 30);
    const s = .6 + br() * 2.2; E.set(br(), br() * 3, br()); Q.setFromEuler(E); Vs.set(s, s * .7, s); Vp.set(x, ground(x, z) + s * .3, z); M4.compose(Vp, Q, Vs); boulders.setMatrixAt(i, M4); }
  g.add(boulders);
  for(const m of [ring, foliage, trunks, boulders]) m.instanceMatrix.needsUpdate = true;
  // lights: a fixed set (no shader recompiles mid-intro): hemisphere, sun (shadow on full), flash, chakra glow
  const hemi = new T.HemisphereLight("#9fb4ff", "#5a3d2e", .62), sun = new T.DirectionalLight("#ffc29a", 1.25);
  sun.position.set(-60, 40, -50); g.add(hemi, sun, sun.target);
  if(!lite && sun.shadow){ sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); const c = sun.shadow.camera; c.left = c.bottom = -18; c.right = c.top = 18; c.near = 1; c.far = 160; }
  const flashL = new T.PointLight("#ffffff", 0, 90, 1.6), chakL = new T.PointLight("#ff8a4a", 0, 120, 1.4); g.add(flashL, chakL);
  return { group: g, terrain, sky, skyU, hemi, sun, flashL, chakL, pillars, wall, trees: foliage, tris: triCount(g) };
}
function triCount(root){ let n = 0; root.traverse(o => { if(!o.isMesh) return; const gg = o.geometry, k = gg.index ? gg.index.count / 3 : gg.attributes.position.count / 3; n += k * (o.isInstancedMesh ? o.count : 1); }); return Math.round(n); }

/* ---------------------------------------------------------------- particles (pooled, one draw call per pool) */
const PV = "attribute float psz;attribute float pal;attribute vec3 pcol;varying vec3 vC;varying float vA;uniform float uS,uMax;" +
  "void main(){vec4 mv=modelViewMatrix*vec4(position,1.);float d=-mv.z;vA=pal*smoothstep(.7,2.6,d);vC=pcol;gl_PointSize=min(uMax,psz*uS/max(d,.1));gl_Position=projectionMatrix*mv;}";
const PF_ADD = "varying vec3 vC;varying float vA;void main(){vec2 p=gl_PointCoord-.5;float r=dot(p,p)*4.;if(r>1.)discard;float a=(1.-r)*(1.-r)*vA;gl_FragColor=vec4(vC*a,a);}";
const PF_NRM = "varying vec3 vC;varying float vA;void main(){vec2 p=gl_PointCoord-.5;float r=dot(p,p)*4.;if(r>1.)discard;float a=(1.-r)*vA;gl_FragColor=vec4(vC,a*.85);}";
export class Pool {
  constructor(T, R, n, additive, name){
    this.n = n; this.P = new Float32Array(n * 3); this.C = new Float32Array(n * 3); this.S = new Float32Array(n); this.A = new Float32Array(n);
    this.v = new Float32Array(n * 3); this.age = new Float32Array(n); this.life = new Float32Array(n); this.s0 = new Float32Array(n); this.s1 = new Float32Array(n); this.a0 = new Float32Array(n);
    this.drag = new Float32Array(n); this.grav = new Float32Array(n); this.tgt = new Float32Array(n * 3); this.mode = new Uint8Array(n); this.next = 0; this.live = 0; this.emitted = 0; this.cap = 1;
    const g = R.geo(new T.BufferGeometry());
    this.aP = new T.BufferAttribute(this.P, 3); this.aC = new T.BufferAttribute(this.C, 3); this.aS = new T.BufferAttribute(this.S, 1); this.aA = new T.BufferAttribute(this.A, 1);
    for(const a of [this.aP, this.aC, this.aS, this.aA]) a.setUsage && T.DynamicDrawUsage && a.setUsage(T.DynamicDrawUsage);
    g.setAttribute("position", this.aP); g.setAttribute("pcol", this.aC); g.setAttribute("psz", this.aS); g.setAttribute("pal", this.aA);
    this.uni = { uS: { value: 400 }, uMax: { value: 72 } };
    const m = R.mat(new T.ShaderMaterial({ uniforms: this.uni, vertexShader: PV, fragmentShader: additive ? PF_ADD : PF_NRM, transparent: true, depthWrite: false, blending: additive ? T.AdditiveBlending : T.NormalBlending, fog: false }));
    this.pts = new T.Points(g, m); this.pts.frustumCulled = false; this.pts.name = name; this.pts.renderOrder = 5;
    for(let i = 0; i < n; i++) this.P[i * 3 + 1] = -9999;
  }
  emit(x, y, z, vx, vy, vz, o){
    if(this.cap < 1 && Math.random() > this.cap) return;
    const i = this.next; this.next = (this.next + 1) % this.n; this.emitted++;
    this.P[i * 3] = x; this.P[i * 3 + 1] = y; this.P[i * 3 + 2] = z; this.v[i * 3] = vx; this.v[i * 3 + 1] = vy; this.v[i * 3 + 2] = vz;
    const c = o.col; this.C[i * 3] = c[0]; this.C[i * 3 + 1] = c[1]; this.C[i * 3 + 2] = c[2];
    this.age[i] = 0; this.life[i] = o.life || .6; this.s0[i] = o.s0 || .3; this.s1[i] = o.s1 == null ? this.s0[i] * .2 : o.s1; this.a0[i] = o.a == null ? 1 : o.a;
    this.drag[i] = o.drag || 0; this.grav[i] = o.grav || 0; this.mode[i] = o.mode || 0;
    if(o.tgt){ this.tgt[i * 3] = o.tgt[0]; this.tgt[i * 3 + 1] = o.tgt[1]; this.tgt[i * 3 + 2] = o.tgt[2]; }
  }
  update(dt){
    let live = 0;
    for(let i = 0; i < this.n; i++){
      if(this.age[i] >= this.life[i]){ this.A[i] = 0; continue; }
      this.age[i] += dt; const k = this.age[i] / this.life[i];
      if(k >= 1){ this.A[i] = 0; this.P[i * 3 + 1] = -9999; continue; }
      live++;
      const j = i * 3;
      if(this.mode[i] === 1){ // converge on a point (chakra gathering)
        const f = Math.min(1, dt * (2 + 6 * k)); this.P[j] += (this.tgt[j] - this.P[j]) * f; this.P[j + 1] += (this.tgt[j + 1] - this.P[j + 1]) * f; this.P[j + 2] += (this.tgt[j + 2] - this.P[j + 2]) * f;
      } else {
        const dr = Math.max(0, 1 - this.drag[i] * dt); this.v[j] *= dr; this.v[j + 1] = this.v[j + 1] * dr - this.grav[i] * dt; this.v[j + 2] *= dr;
        this.P[j] += this.v[j] * dt; this.P[j + 1] += this.v[j + 1] * dt; this.P[j + 2] += this.v[j + 2] * dt;
        if(this.grav[i] > 0){ const gy = ground(this.P[j], this.P[j + 2]); if(this.P[j + 1] < gy){ this.P[j + 1] = gy; this.v[j + 1] *= -.3; this.v[j] *= .6; this.v[j + 2] *= .6; } }
      }
      this.S[i] = lerp(this.s0[i], this.s1[i], k); this.A[i] = this.a0[i] * (k < .1 ? k / .1 : 1 - sm2(.45, 1, k));
    }
    this.live = live;
    this.aP.needsUpdate = this.aC.needsUpdate = this.aS.needsUpdate = this.aA.needsUpdate = true;
  }
}

/* ---------------------------------------------------------------- resource registry (everything the intro creates) */
export class Registry {
  constructor(){ this.geos = new Set(); this.mats = new Set(); this.texs = new Set(); this.objs = new Set(); this.disposed = false; }
  geo(g){ this.geos.add(g); return g; }
  mat(m){ this.mats.add(m); if(m && m.map && !m.map.__shared) this.texs.add(m.map); return m; }
  tex(t){ this.texs.add(t); return t; }
  dispose(){ for(const s of [this.geos, this.mats, this.texs]) for(const o of s){ try{ o.dispose(); }catch(e){} } this.disposed = true; }
  counts(){ return { geos: this.geos.size, mats: this.mats.size, texs: this.texs.size }; }
}

/* ---------------------------------------------------------------- the director: one deterministic simulation step per frame */
const V = (T, x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const HEAD_Y = 1.62, CHEST_Y = 1.15;
export class Director {
  /* deps: { T, buildCharacter, anim (anim.js API or null), eqm (eqm module or null), bx (inited bx module or null),
             sus2 (susanoo2 module or null), softDot, lite, audio, profile, outline } */
  constructor(deps){
    const T = this.T = deps.T; this.d = deps; this.lite = !!deps.lite;
    this.R = deps.R || new Registry(); const pre = deps.pre || {};
    this.profile = deps.profile || (this.lite ? "lite" : "full");
    this.C = compile(this.profile);
    this.t = 0; this.mt = 0; this.frame = 0; this.ei = 0; this.realT = 0; this.done = false; this.sayQ = [];
    this.cues = []; this.impacts = []; this.clipLog = []; this.stateLog = []; this.errors = [];
    this.ui = { sub: null, title: 0, flash: 0, flashCol: "#ffffff", bars: 1, scene: 0, sceneName: "" };
    this.scene = new T.Scene(); this.scene.name = "intro2";
    this.cam = new T.PerspectiveCamera(50, 16 / 9, .1, 1500); this.camLook = V(T); this.shake = 0; this.shakeSeed = rng(5);
    this.world = pre.world || buildWorld(T, this.R, this.lite, deps.softDot); this.scene.add(this.world.group);
    this.scene.fog = new T.Fog("#9c7b78", 60, 330);
    this.light = { cur: Object.assign({}, LIGHTS.dusk), from: null, to: null, t0: 0, d: 1 };
    this.pools = { spark: new Pool(T, this.R, this.lite ? 220 : 420, true, "sparks"), dust: new Pool(T, this.R, this.lite ? 200 : 380, false, "dust"),
                   chakra: new Pool(T, this.R, this.lite ? 260 : 520, true, "chakra"), leaf: new Pool(T, this.R, this.lite ? 70 : 150, false, "leaves") };
    for(const k in this.pools) this.scene.add(this.pools[k].pts);
    this.fx = { leaves: 0, emit: [], movers: [], rings: [], cracks: [], debris: null, eyes: {}, shroud: null, auras: [], pillarFx: null, broken: {} };
    this._buildFxMeshes();
    this.actors = {}; for(const a of ACTORS) this.actors[a] = this._mkActor(a);
    this.fox = null; this.sus = null; this.susStage = 0; this.giantsOn = true;
    this.tasks = []; this._planPreload();
    this.vol = []; this.camLog = null; this.timeScale = 1;
    this.stats = { maxTask: 0, tasks: 0, peakParticles: 0, peakDraw: 0 };
    this._applyLight(LIGHTS.dusk);
  }
  /* ------------------------------------------------ actors */
  _mkActor(a){
    const T = this.T, L = LOOKS[a]; let model = null;
    try{ model = (this.d.pre && this.d.pre[a]) || this.d.buildCharacter(L.ap, { outline: !this.lite && this.d.outline !== false }); }catch(e){ this.errors.push("build " + a + ": " + e.message); }
    if(!model) model = { root: new T.Group(), parts: null, animate(){} };
    model.root.name = "intro2_" + L.name; this.scene.add(model.root);
    model.root.traverse(o => { if(o.isMesh){ o.castShadow = !this.lite; o.frustumCulled = true; } });
    const act = { id: a, L, model, x: 0, z: 0, y: 0, yaw: 0, state: "idle", st0: 0, until: 0, vis: true, speed: 0, grounded: true,
      ent: { hp: 100, maxHp: 100, dead: false, vy: 0, jumps: 0, blocking: false, d: { atkT: 1 }, isPlayer: false, name: L.name },
      wid: L.sword, stash: null, trail: null, face: null, clip: null, prevX: null, prevZ: null };
    if(this.d.eqm && L.sword && model.parts){
      try{ this.d.eqm.attach(model, { id: L.sword }, L.sword); }catch(e){ this.errors.push("eqm " + a + ": " + e.message); }
    }
    return act;
  }
  eqw(act){ const W = act.model.root.userData.eqw; return W && W[act.wid] || null; }
  _wpn(act, op){
    const u = act.model.root.userData;
    if(op === "sheathe"){
      const st = this.eqw(act); if(!st) return;
      if(st.mode !== "sheathed"){ st.mode = "sheathing"; st.t = 0; st.swap = false; }
      act.sheatheAt = this.t + .4;                       // let eqm finish its own sheath motion, then park the sword
    } else if(op === "draw"){ if(act.stash){ u.eqw = act.stash; act.stash = null; } act.sheatheAt = 0; }
  }
  _parkSword(act){ const u = act.model.root.userData; const st = this.eqw(act); if(!st) return;
    if(st.mode !== "sheathed"){ try{ this.d.eqm.state && 0; }catch(e){} } act.stash = u.eqw; u.eqw = undefined; }
  setState(act, state, d){ act.state = state; act.st0 = this.t; act.until = this.t + (d || .35); act.clip = null; act.ent.d.atkT = 0;
    act.ent.blocking = state === "block"; this.stateLog.push({ a: act.id, state, t: this.t, frame: this.frame }); }
  _rawPose(act, t){ // the authored path: piecewise moves, exact
    const segs = this.C.segs[act.id]; let i = -1;
    for(let j = segs.length - 1; j >= 0; j--) if(segs[j].t0 <= t + 1e-9){ i = j; break; }
    if(i < 0) return null; const s = segs[i];
    const k = s.t1 > s.t0 ? cl((t - s.t0) / (s.t1 - s.t0)) : 1, q = (EASE[s.ease] || sm)(k);
    let up = 0, wall = 0; if(s.air && k < 1) up = s.air * 4 * k * (1 - k); if(s.wall && k < 1){ wall = Math.sin(PI * k); up = Math.max(up, 1.1 * wall); }
    let p0 = segs[i].put ? segs[i].t0 : -1e9; for(let j = i; j >= 0; j--) if(segs[j].put){ p0 = segs[j].t0; break; }
    let p1 = 1e9; for(let j = i + 1; j < segs.length; j++) if(segs[j].put){ p1 = segs[j].t0; break; }
    return { x: lerp(s.x0, s.x1, q), z: lerp(s.z0, s.z1, q), up, wall, seg: s, k, p0, p1 };
  }
  /* up46: what the fighter shows. The authored path has corners (a run that turns instantly) and jumps in speed where
     two moves meet; a short triangle filter (+-0.07 s, never across a teleport) rounds them off, so the body
     accelerates and turns like a body. Speed and heading are measured on that path itself, not from last frame. */
  _actorPose(act, t){
    const c = this._rawPose(act, t); if(!c) return null;
    const H = .07, W = [1, 2, 3, 2, 1]; let x = 0, z = 0, up = 0, w = 0;
    for(let i = 0; i < 5; i++){ const tt = cl(t + (i - 2) * H / 2, c.p0, c.p1 - 1e-6), r = i === 2 ? c : this._rawPose(act, tt); if(!r) continue; x += r.x * W[i]; z += r.z * W[i]; up += r.up * W[i]; w += W[i]; }
    x /= w; z /= w; up /= w;
    const s = c.seg, moving = !s.put && c.k < 1 && Math.hypot(s.x1 - s.x0, s.z1 - s.z0) > .05;
    return { x, z, up, wall: c.wall, seg: s, moving, dir: Math.atan2(s.x1 - s.x0, s.z1 - s.z0), p0: c.p0, p1: c.p1 };
  }
  _velAt(act, t, p0, p1){ const e = 1 / 60, a = cl(t - e, p0, p1 - 1e-6), b = cl(t + e, p0, p1 - 1e-6); if(b - a < 1e-4) return { sp: 0, dir: null };
    const A = this._actorPose(act, a), B = this._actorPose(act, b); if(!A || !B) return { sp: 0, dir: null }; const dx = B.x - A.x, dz = B.z - A.z, d = Math.hypot(dx, dz);
    return { sp: d / (b - a), dir: d > 1e-3 ? Math.atan2(dx, dz) : null }; }
  _updActor(act, dt){
    const p = this._actorPose(act, this.t), m = act.model; act.roll = 0;
    if(p){
      act.x = p.x; act.z = p.z; act.y = ground(p.x, p.z) + p.up; act.grounded = p.up < .05 || p.wall > 0;   // a wall run is running, not flying
      const v = this._velAt(act, this.t, p.p0, p.p1), lead = this._velAt(act, this.t + .1, p.p0, p.p1);
      act.vNow = v.sp; act.vLead = Math.max(v.sp, lead.sp);       // anim.js eases its own speed in over ~0.12 s: give it the speed 0.1 s ahead
      const o = this.actors[act.id === "A" ? "B" : "A"];
      let want = null, f = act.face || p.seg.face;
      if(f === "move"){ if(v.dir != null && v.sp > .8){ want = v.dir; act.moveHold = this.t + .3; } else if(this.t < (act.moveHold || 0)) want = act.yaw; }
      if(want == null){ const F = f && f !== "move" && this.actors[f] ? this.actors[f] : o;
        // facing the other fighter; when they are on top of each other (a pass, a leap over) hold the heading instead of flipping
        if(F && Math.hypot(F.x - act.x, F.z - act.z) > .9) want = Math.atan2(F.x - act.x, F.z - act.z); else want = act.yaw; }
      if((p.seg.put && this.t - p.seg.t0 < 1e-6) || act.yawInit == null){ act.yaw = want; act.yawInit = 1; }
      else { const d = wrapA(want - act.yaw), k = 1 - Math.exp(-dt * 12), mx = 11 * dt; act.yaw += Math.max(-mx, Math.min(mx, d * k)); }   // smooth and at most 11 rad/s
      if(p.wall > 0){ const W = LAYOUT.wall, side = Math.sign(W.z - act.z) || 1, lx = -Math.sin(act.yaw) * side; act.roll = .42 * p.wall * Math.sign(lx || 1); }
    }
    // Violet rides in the Susanoo's crystal once it has formed past the ribcage
    if(act.id === "B" && this.sus && this.giantsOn && this.susStage >= 2){ const c = this.sus.crystalPos(this._v || (this._v = V(this.T))); act.x = c.x; act.z = c.z; act.y = c.y - .9; act.grounded = true; act.yaw = this.sus.root.rotation.y; }
    act.prevX = act.x; act.prevZ = act.z;
    act.speed = gaitSpeed(act.vLead != null ? act.vLead : 0);
    m.root.position.set(act.x, act.y, act.z); m.root.rotation.y = act.yaw; m.root.rotation.z = act.roll || 0; m.root.visible = act.vis;
    if(act.state !== "idle" && this.t >= act.until){ act.state = "idle"; act.ent.blocking = false; }
    if(act.sheatheAt && this.t >= act.sheatheAt){ act.sheatheAt = 0; this._parkSword(act); }
    act.ent.d.atkT += dt;
    if(!act.vis) return;
    const H = { state: act.state, t: this.t - act.st0, speed: act.speed, grounded: act.grounded, vx: Math.sin(act.yaw) * act.speed, ent: act.ent, intro: 1 };
    try{ m.animate(dt, H); }catch(e){ if(this.errors.length < 20) this.errors.push("animate " + act.id + ": " + e.message); }
    if(act.clip == null && act.state !== "idle" && this.d.anim){ const ins = this.d.anim.inspect(m); if(ins && ins.move){ act.clip = ins.move; this.clipLog.push({ a: act.id, state: act.state, clip: ins.move, t0: act.st0, frame: this.frame }); } }
  }
  strikeOf(act){ const A = this.d.anim, mv = A && act.clip && A.MOVES && A.MOVES[act.clip]; return mv && isFinite(mv.strike) ? mv.strike : (STRIKE[act.state] || .085); }
  bladePt(act, f, out){ const st = this.eqw(act); if(st && st.bladeG && st.mode === "drawn" && st.e){ st.bladeG.updateWorldMatrix(true, false); return st.bladeG.localToWorld(out.set(0, (st.e.L || 1) * f, 0)); }
    const h = act.model.parts && act.model.parts.armR && act.model.parts.armR.hand; if(h){ h.updateWorldMatrix(true, false); return h.getWorldPosition(out); }
    return out.set(act.x, act.y + CHEST_Y, act.z); }
  /* ------------------------------------------------ giants */
  _foxEnsure(){
    if(this.fox || !this.d.bx) return this.fox;
    const t0 = now();
    try{ const f = this.d.bx.buildBx("ninetails", { low: this.lite, scale: FOX_SCALE }); f.root.visible = false; f.root.name = "intro2_fox"; this.scene.add(f.root);
      f.root.position.set(LAYOUT.fox[0], ground(LAYOUT.fox[0], LAYOUT.fox[1]), LAYOUT.fox[1]); f.root.rotation.y = PI / 2;
      f.root.traverse(o => { if(o.isMesh) o.castShadow = !this.lite; });
      // local bounds (root space) for the camera solver
      const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], vv = V(this.T), inv = new this.T.Matrix4(); f.root.updateMatrixWorld(true); inv.copy(f.root.matrixWorld).invert();
      f.root.traverse(o => { if(!o.isMesh || !o.geometry) return; const pa = o.geometry.attributes.position, n = pa.count, step = Math.max(1, n >> 6);
        for(let i = 0; i < n; i += step){ vv.fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld).applyMatrix4(inv); for(let k = 0; k < 3; k++){ const c = k ? k > 1 ? vv.z : vv.y : vv.x; if(c < lo[k]) lo[k] = c; if(c > hi[k]) hi[k] = c; } } });
      this.fox = { f, root: f.root, lo, hi, H: (f.height ? f.height() : f.H) || 24, mv: null, speed: 0, rage: 0, t: 0, feet: [] };
      f.root.traverse(o => { if(/foot|paw|ft/i.test(o.name || "")) this.fox.feet.push(o); });
    }catch(e){ this.errors.push("fox: " + e.message); this.d.bx = null; }
    this._taskCost(now() - t0); return this.fox;
  }
  _susEnsure(stage){
    if(!this.d.sus2) return null;
    if(!this.sus){ const t0 = now();
      try{ const S = this.d.sus2, v = S.build(this.scene, S.THEMES[SUS_STYLE.theme] || S.THEMES.purple, () => null, this.lite, { stage, variant: SUS_STYLE.variant });
        this.sus = v; this.susMod = S; v.root.name = "intro2_susanoo"; this.susPos = { x: LAYOUT.sus[0], z: LAYOUT.sus[1] }; this.susYaw = -PI / 2; this.susMv = null; { const f0 = S.isSux ? S.fit || 1 : 1; this.susScale = { from: f0, to: f0, t0: 0, d: 1 }; v.root.scale.setScalar(f0); }
      }catch(e){ this.errors.push("sus2: " + e.message); this.d.sus2 = null; this.sus = null; }
      this._taskCost(now() - t0); }
    return this.sus;
  }
  _susPl(){ const s = this.sus, sc = s.root.scale.x || 1; let lift = 0; try{ const b = s.info().bounds; lift = Math.max(0, -b.lo[1]) * sc; }catch(e){}
    let gy = -1e9; for(const [dx, dz] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]]) gy = Math.max(gy, ground(this.susPos.x + dx * sc, this.susPos.z + dz * sc));
    return { pos: this._susV.set(this.susPos.x, gy + lift, this.susPos.z), yaw: this.susYaw }; }
  _updGiants(dt){
    const F = this.fox;
    if(F && F.root.visible){
      if(F.mv){ const m = F.mv, k = cl((this.t - m.t0) / m.d), q = sm(k); F.root.position.x = lerp(m.x0, m.x1, q); F.root.position.z = lerp(m.z0, m.z1, q); F.air = m.air ? m.air * 4 * k * (1 - k) : 0; F.speed = k < 1 ? m.speed : 0; if(k >= 1) F.mv = null; }
      else { F.air = 0; F.speed = Math.max(0, F.speed - dt * 2); }
      const x = F.root.position.x, z = F.root.position.z, s = FOX_SCALE; let gy = -1e9;
      for(const [dx, dz] of [[0, 0], [2.4, 0], [-2.4, 0], [0, 1.6], [0, -1.6]]) gy = Math.max(gy, ground(x + dx * s, z + dz * s));
      F.root.position.y = gy + (F.air || 0);
      if(this.sus){ const sp = this.susPos; F.root.rotation.y = Math.atan2(sp.x - x, sp.z - z); }
      try{ F.f.animate(dt, this.t, { speed: F.speed, rage: F.rage }); }catch(e){ if(this.errors.length < 20) this.errors.push("fox anim: " + e.message); }
      if(F.speed > .3){ F.stepT = (F.stepT || 0) + dt * (1 + F.speed); if(F.stepT > .55){ F.stepT = 0; this._dustAt(x, gy, z, 10, 3, true); this.cue("giantStep", { v: .5 }); this.shake = Math.max(this.shake, .08); } }
    }
    const S = this.sus;
    if(S && this.giantsOn && this.susStage){
      if(this.susMv){ const m = this.susMv, k = cl((this.t - m.t0) / m.d); this.susPos.x = lerp(m.x0, m.x1, sm(k)); this.susPos.z = lerp(m.z0, m.z1, sm(k)); if(k >= 1) this.susMv = null; }
      if(this.fox && this.fox.root.visible) this.susYaw = Math.atan2(this.fox.root.position.x - this.susPos.x, this.fox.root.position.z - this.susPos.z);
      const g = this.susScale, k = cl((this.t - g.t0) / g.d); S.root.scale.setScalar(lerp(g.from, g.to, sm(k)));
      this._susV = this._susV || V(this.T);
      try{ S.update(dt, this.t, this.susStage, this._susPl(), this.susMv ? 1 : 0, () => { this.cue("giantStep", { v: .4 }); this.shake = Math.max(this.shake, .06); }); }catch(e){ if(this.errors.length < 20) this.errors.push("sus update: " + e.message); }
      // the activation/rise animations change the bounds this frame: re-seat on the ground after the pose update
      try{ const b = S.info().bounds, sc = S.root.scale.x || 1, p = S.root.position; let gy = -1e9;
        for(const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) gy = Math.max(gy, ground(p.x + dx * b.hi[0] * sc, p.z + dz * b.hi[2] * sc));
        const need = gy - b.lo[1] * sc; if(p.y < need){ p.y = need; S.root.updateMatrixWorld(true); } }catch(e){}
      S.root.visible = true;
    } else if(S) S.root.visible = false;
  }
  /* ------------------------------------------------ preload plan: heavy builds are spread over early frames */
  _planPreload(){
    const sc = n => (this.C.scenes.find(s => s.n === n) || { t0: 1e9 }).t0;
    this.tasks.push({ at: 1.0, name: "fox", run: () => this._foxEnsure() });
    if(this.d.sus2 && this.d.sus2.rigData) for(let st = 1; st <= 5; st++) this.tasks.push({ at: 2 + st * .5, name: "susRig" + st, run: () => { try{ this.d.sus2.rigData(st, SUS_STYLE.variant, this.lite); }catch(e){} } });
    this.tasks.push({ at: Math.max(4, sc(7) - 6), name: "susBuild", run: () => { const v = this._susEnsure(1); if(v){ v.root.visible = false; } } });
    this.tasks.push({ at: Math.max(4.5, sc(7) - 5), name: "compile", run: () => { if(this.fox) this.fox.root.visible = true; if(this.sus) this.sus.root.visible = true; this.wantCompile = true; } });
    this.tasks.push({ at: Math.max(4.6, sc(7) - 4.9), name: "rehide", run: () => { if(this.fox) this.fox.root.visible = false; if(this.sus) this.sus.root.visible = false; } });
  }
  _taskCost(ms){ this.stats.maxTask = Math.max(this.stats.maxTask, ms); this.stats.tasks++; }
  _runTasks(){ // one task per frame, never inside a hard-cut-free action beat (tasks are cheap; the ~ms costs are measured)
    if(!this.tasks.length || this.tasks[0].at > this.t) return; const k = this.tasks.shift(); const t0 = now(); try{ k.run(); }catch(e){ this.errors.push("task " + k.name + ": " + e.message); } this._taskCost(now() - t0);
  }
  /* switch to the fighters-only finale when susanoo2/bx never arrived (scenes 1-7 are identical in both profiles) */
  degrade(){ if(this.profile.startsWith("core")) return; this.profile = this.lite ? "core-lite" : "core"; this.C = compile(this.profile); this.ei = this.C.events.findIndex(e => e.t > this.t + 1e-9); if(this.ei < 0) this.ei = this.C.events.length; this.sayQ = this.sayQ.filter(e => e.scene < 8); if(this.d.audio && this.d.audio.begin) try{ this.d.audio.begin(this); }catch(e){} }
  /* ------------------------------------------------ the step */
  scaleAt(t){ for(const w of this.C.slows) if(t >= w.t0 && t < w.t1) return w.s; return 1; }
  /* up46: the timeline follows the music clock. update(realDt) advances the music clock by realDt (tests, seek, the
     no-audio fallback); advanceTo(mt) is what play() calls with AudioContext time. A long frame is split into steps
     of at most 1/30 s of timeline so anim.js and the fx never see a huge dt, and the picture catches up with the
     music instead of falling behind it. */
  update(realDt){ return this.advanceTo(this.mt + Math.min(.1, Math.max(0, realDt || 0))); }
  advanceTo(mt){
    if(this.done) return;
    mt = Math.max(this.mt, Math.min(mt, this.mt + .5));
    const S = this.C.sync, tgt = Math.min(this.C.dur, S ? S.toT(mt) : this.t + (mt - this.mt));
    const m0 = this.mt, n = Math.max(1, Math.ceil(Math.max(tgt - this.t, mt - m0) / (1 / 40) - 1e-9));   // steps of at most 1/40 s of music (and of timeline)
    for(let i = 1; i <= n && !this.done; i++){ const m = m0 + (mt - m0) * i / n, t = i === n ? tgt : S ? Math.min(tgt, S.toT(m)) : this.t + (tgt - this.t) / (n - i + 1); this._step(m - this.mt, t); }
  }
  _step(realDt, tNext){
    const t0 = now();
    this.realT += realDt; this.mt += realDt;
    const prev = this.t; this.t = Math.max(prev, Math.min(this.C.dur, tNext)); const dt = this.t - prev; this.timeScale = realDt > 1e-6 ? dt / realDt : 1; this.frame++;
    // giants scenes need both giants: decide at the start of scene 8 at the latest
    const s8 = this.C.scenes.find(s => s.n === 8); if(s8 && this.t >= s8.t0 - .5 && (!this.d.sus2 || !this.d.bx)) this.degrade();
    // events in (prev, t]
    const E = this.C.events;
    while(this.ei < E.length && E[this.ei].t <= this.t + 1e-9){ const e = E[this.ei++]; try{ this._event(e); }catch(err){ this.errors.push("event " + e.k + ": " + err.message); } }
    const sc = this.C.scenes.find(s => this.t >= s.t0 && this.t < s.t1) || this.C.scenes[this.C.scenes.length - 1]; if(sc && sc.n !== this.ui.scene){ this.ui.scene = sc.n; this.ui.sceneName = sc.name; }
    for(const a of ACTORS) this._updActor(this.actors[a], dt);
    this._pending(dt);
    this._updGiants(dt);
    this._updFx(dt, realDt);
    this._updLight();
    this._camera(dt, realDt);
    this._runTasks();
    while(this.sayQ.length && this.sayQ[0].m <= this.mt + 1e-6) this._say(this.sayQ.shift());
    if(this.ui.sub && this.mt > this.ui.sub.m1) this.ui.sub = null;
    this.ui.flash = Math.max(0, this.ui.flash - realDt / (this.flashD || .5));
    this.stepMs = now() - t0;
    if(this.t >= this.C.dur - 1e-9) this.done = true;
  }
  /* ------------------------------------------------ events */
  _event(e){
    const A = e.a && this.actors[e.a];
    switch(e.k){
      case "put": if(A){ A.prevX = null; A.face = null; } else if(e.a === "fox" && this.fox){ this.fox.root.position.x = e.x; this.fox.root.position.z = e.z; this.fox.mv = null; } break;
      case "mv": if(A) A.face = null; break;
      case "st": if(A) this.setState(A, e.state, e.d); break;
      case "face": if(A) A.face = e.to; break;
      case "wpn": if(A) this._wpn(A, e.op); break;
      case "vis": if(A) A.vis = !!e.on; break;
      case "inj": if(A && this.d.anim && this.d.anim.setInjury) try{ this.d.anim.setInjury(A.model, e.v); }catch(err){} break;
      case "clash": { const att = this.actors[e.att]; this.pend.push({ e, att, def: this.actors[e.def], t0: e.t, at: e.at != null ? e.at : e.t + (STRIKE[att.state] || .085), fired: false }); break; }
      case "hit": this.pend.push({ e, att: this.actors[e.by], def: A, t0: e.t, at: e.at != null ? e.at : e.t + HIT_DELAY, fired: false, hit: 1 }); break;
      case "cam": break; // shots are evaluated from C.shots
      case "fx": this._fx(e); break;
      case "sfx": this.cue(e.name, e); break;
      case "say": if(!e.drop){ if(e.m != null && e.m > this.mt + 1e-6){ this.sayQ.push(e); this.sayQ.sort((a, b) => a.m - b.m); } else this._say(e); } break;
      case "slow": break;
      case "light": this.light.from = Object.assign({}, this.light.cur); this.light.to = LIGHTS[e.preset] || LIGHTS.dusk; this.light.t0 = e.t; this.light.d = Math.max(.01, e.d); break;
      case "shake": this.shake = Math.max(this.shake, e.amp); break;
      case "flash": this.ui.flash = e.v; this.flashD = e.d; this.ui.flashCol = e.col || "#ffffff"; this.world.flashL.intensity = 6 * e.v; break;
      case "music": this.cue("music", { sec: e.sec }); break;
      case "sus": this._susCmd(e); break;
      case "fox": this._foxCmd(e); break;
      case "gclash": this._gclash(e); break;
      case "giantsOff": this.giantsOn = false; if(this.fox) this.fox.root.visible = false; if(this.sus) this.sus.root.visible = false; this._shroud(false); this.fx.pillarFx && (this.fx.pillarFx.until = 0); break;
      case "title": this.ui.title = 1; this.ui.titleT1 = e.t + e.d; break;
      case "end": break;
    }
  }
  _say(e){ this.ui.sub = { who: e.who, text: e.text, t0: e.t, m0: this.mt, m1: this.mt + (e.md || e.d), id: e.id }; if(e.id) this.cue("voice", { id: e.id, d: e.d }); }
  get pend(){ return this._pend || (this._pend = []); }
  _pending(){
    for(const p of this.pend){ if(p.fired) continue; const a = p.att;
      // once anim.js has picked the clip, line its strike frame up with the anchor (a shift of a few ms: clips share strike times)
      if(!p.aligned && a && a.clip && a.state !== "idle" && this.t - a.st0 < .5){ const sh = p.at - (a.st0 + this.strikeOf(a)); if(Math.abs(sh) < .08){ a.st0 += sh; a.until += sh; } p.aligned = true; }
      if(this.t + 1e-9 >= p.at){ p.fired = true; p.fireT = this.t; p.fireFrame = this.frame; p.st0 = a ? a.st0 : p.t0; this._impact(p); } }
    if(this.pend.length > 8) this._pend = this.pend.filter(p => !p.fired);
  }
  _impact(p){
    const e = p.e, a = p.att, d = p.def, T = this.T, P = this._ip || (this._ip = V(T)), q = this._iq || (this._iq = V(T));
    if(p.hit){ // an unblocked strike lands
      this.bladePt(a, .7, P); d.model.parts && d.model.parts.torso ? d.model.parts.torso.getWorldPosition(q) : q.set(d.x, d.y + CHEST_Y, d.z); P.lerp(q, .6);
      d.ent.hp = Math.max(5, d.ent.hp - (e.kind === "heavy" ? 12 : 5)); this.setState(d, e.react, e.d);
      this._sparks(P, e.kind === "cut" ? 14 : 8, e.kind === "cut" ? [1, .35, .25] : [1, .85, .6], 4); this._dustAt(d.x, d.y, d.z, 5, 1.2);
      this.shake = Math.max(this.shake, e.shake); this.cue(hitSnd(e.kind), { id: "hit@" + e.t.toFixed(2) });
      this.impacts.push({ id: "hit@" + e.t.toFixed(2), t: this.t, mt: this.mt, frame: this.frame, kind: e.kind, att: a.id, clip: a.clip, t0: p.t0, st0: p.st0, at: p.at });
      this.cue("pain", { a: d.id }); return;
    }
    this.bladePt(a, .66, P); this.bladePt(d, .66, q); P.lerp(q, .5);
    this.impacts.push({ id: e.id, t: this.t, mt: this.mt, frame: this.frame, kind: e.kind, att: a.id, clip: a.clip, defClip: d.clip, t0: p.t0, st0: p.st0, at: p.at, pt: [P.x, P.y, P.z] });
    d.ent.hp = Math.max(10, d.ent.hp - e.hp);
    const big = e.big, hot = { draw: [1, .9, .6], parry: [1, .95, .8], heavy: [1, .7, .35], shock: [1, .6, .3], bind: [1, .75, .4], blast: [1, .55, .9], crater: [1, .5, .25] }[e.kind] || [1, .88, .55];
    this._sparks(P, big ? 46 : e.kind === "fist" || e.kind === "kick" || e.kind === "aerialKick" ? 6 : 20, hot, big ? 9 : 6);
    if(big){ this._ringAt(P.x, Math.max(ground(P.x, P.z) + .05, P.y - 1.2), P.z, 7, a.L.col); this.world.flashL.position.copy(P); this.world.flashL.color.set(a.L.col); this.world.flashL.intensity = 5; }
    this.shake = Math.max(this.shake, e.shake || .12);
    const snd = SND_OF[e.kind] || "clang";
    this.cue(snd, { id: e.id, v: big ? 1 : .8 }); this.cue("grunt", { a: a.id });
  }
  /* ------------------------------------------------ giant commands */
  _susCmd(e){
    if(e.cmd === "stage"){ const v = this._susEnsure(e.n); if(!v) return; this.susStage = e.n; this.giantsOn = true;
      if(e.grow){ this.susScale = { from: v.root.scale.x || 1, to: this.susMod && this.susMod.isSux ? (this.susMod.fit || 1) : SUS_STYLE.scale, t0: this.t, d: e.grow }; }
      this._ringAt(this.susPos.x, ground(this.susPos.x, this.susPos.z) + .1, this.susPos.z, 4 + e.n * 3, "#a060ff"); this._chakraBurst(this.actors.B, 30 + e.n * 12, [.66, .4, 1]);
      this.world.chakL.position.set(this.susPos.x, 6 + e.n * 2, this.susPos.z); }
    else if(e.cmd === "play" && this.sus){ const A = this.susMod.ANIMS[this.susStage] || {}; this.sus.play(A[e.anim] || e.anim, 1, e.d || 1); if(e.anim === "move") this.susMv = { t0: this.t, d: e.d || 1, x0: this.susPos.x, z0: this.susPos.z, x1: this.susPos.x - 4, z1: this.susPos.z }; }
    else if(e.cmd === "move" && this.sus){ this.susMv = { t0: this.t, d: e.d || 1, x0: this.susPos.x, z0: this.susPos.z, x1: e.to[0], z1: e.to[1] }; }
  }
  _foxCmd(e){
    const F = this._foxEnsure(); if(!F) return;
    if(e.cmd === "rise"){ F.root.visible = true; F.rage = 1; try{ F.f.attack("rise"); }catch(err){} this.cue("foxRise"); }
    else if(e.cmd === "atk"){ try{ F.f.attack(e.kind); }catch(err){} if(e.kind === "claw" || e.kind === "sweep") this.cue("whooshBig"); }
    else if(e.cmd === "move"){ F.mv = { t0: this.t, d: e.d || 1, x0: F.root.position.x, z0: F.root.position.z, x1: e.to[0], z1: e.to[1], air: e.air || 0, speed: e.speed == null ? 1 : e.speed }; if(e.air) this.cue("whooshBig"); }
  }
  _pt(at, out){ // a named point in the world
    const F = this.fox, S = this.sus;
    if(Array.isArray(at)) return at.length === 3 ? out.set(at[0], at[1], at[2]) : out.set(at[0], ground(at[0], at[1]) + 2, at[1]);
    if(at === "fox" && F) return out.set(F.root.position.x, F.root.position.y + F.H * .45, F.root.position.z);
    if(at === "sus" && S) return out.set(this.susPos.x, S.root.position.y + this._susH() * .5, this.susPos.z);
    if(at === "giants" && F && S) return out.set((F.root.position.x + this.susPos.x) / 2, Math.max(F.H * .55, this._susH() * .5), (F.root.position.z + this.susPos.z) / 2);
    if(at === "mid"){ const a = this.actors.A, b = this.actors.B; return out.set((a.x + b.x) / 2, (a.y + b.y) / 2 + 1.1, (a.z + b.z) / 2); }
    const A = this.actors[at]; if(A) return out.set(A.x, A.y + CHEST_Y, A.z);
    return out.set(LAYOUT.basin[0], ground(LAYOUT.basin[0], LAYOUT.basin[1]) + 6, LAYOUT.basin[1]);
  }
  _susH(){ if(!this.sus) return 10; try{ const b = this.sus.info().bounds; return (b.hi[1] - b.lo[1]) * (this.sus.root.scale.x || 1); }catch(e){ return 10; } }
  _gclash(e){
    const P = this._pt(e.at, this._gp || (this._gp = V(this.T))); if(e.at === "giants") P.y += 2;
    const big = e.kind === "final" || e.kind === "clawParry", n = big ? 90 : 50;
    this._sparks(P, n, e.kind === "final" ? [1, .8, 1] : [1, .7, .4], big ? 22 : 14);
    this._ringAt(P.x, ground(P.x, P.z) + .2, P.z, e.kind === "final" ? 80 : 36, e.kind === "final" ? "#ffd8ff" : "#ffb070");
    this._dustAt(P.x, ground(P.x, P.z), P.z, big ? 60 : 36, big ? 14 : 9, true); this._debris(P.x, ground(P.x, P.z) + 1, P.z, big ? 24 : 12, big ? 22 : 14);
    this.world.flashL.position.copy(P); this.world.flashL.color.set(e.kind === "final" ? "#ffffff" : "#ffb070"); this.world.flashL.intensity = big ? 9 : 5;
    this.shake = Math.max(this.shake, e.shake || .3);
    this.impacts.push({ id: e.id, t: this.t, mt: this.mt, frame: this.frame, kind: e.kind, giant: 1 });
    this.cue(e.kind === "final" ? "finalBoom" : "giantClash", { id: e.id, v: 1 });
    if(e.kind === "final"){ if(this.fx.orb) this.fx.orb.until = 0; this._shock(P); }
  }
  /* ------------------------------------------------ audio cues (logged for the tests; audio plays them when it can) */
  cue(name, o = {}){ const c = { name, t: this.t, mt: this.mt, frame: this.frame, id: o.id || null, a: o.a || null }; this.cues.push(c); if(this.d.audio) try{ this.d.audio.cue(name, o, this); }catch(e){} }
}

/* ---------------------------------------------------------------- FX (all pooled: built once, reused, disposed once) */
const CRACK_F = "uniform float uA,uSeed;varying vec2 vU;float h(float n){return fract(sin(n)*43758.5453);}" +
  "void main(){vec2 p=vU*2.-1.;float r=length(p);if(r>1.)discard;float a=atan(p.y,p.x)/6.2832+.5;float n=9.;float k=floor(a*n);float w=abs(fract(a*n)-.5-.25*sin(r*7.+k+uSeed));" +
  "float line=smoothstep(.06,.0,w*(1.+r*2.))*(1.-smoothstep(.55+.4*h(k+uSeed),1.,r));float ringL=smoothstep(.03,.0,abs(r-.35-.1*h(k)))*.6;float c=max(line,ringL)+(1.-r)*.25;gl_FragColor=vec4(.06,.04,.03,c*uA);}";
Object.assign(Director.prototype, {
  _buildFxMeshes(){
    const T = this.T, R = this.R, F = this.fx;
    // shockwave rings (flat, additive)
    const rg = R.geo(new T.RingGeometry(.86, 1, 48, 1)); rg.rotateX(-PI / 2);
    for(let i = 0; i < 6; i++){ const m = new T.Mesh(rg, R.mat(new T.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false })));
      m.visible = false; m.renderOrder = 4; this.scene.add(m); F.rings.push({ m, t: 0, d: 1, r: 1, on: false }); }
    // ground cracks (decal discs)
    const cg = R.geo(new T.CircleGeometry(1, 28)); cg.rotateX(-PI / 2); const uv = cg.attributes.uv;
    for(let i = 0; i < 8; i++){ const u = { uA: { value: 0 }, uSeed: { value: i * 3.7 } };
      const m = new T.Mesh(cg, R.mat(new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, fog: false,
        vertexShader: "varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: CRACK_F })));
      m.visible = false; m.renderOrder = 1; this.scene.add(m); F.cracks.push({ m, u, t: 0, on: false }); }
    void uv;
    // debris rocks (one instanced mesh)
    const n = this.lite ? 40 : 80, dm = new T.InstancedMesh(R.geo(new T.DodecahedronGeometry(.35, 0)), R.mat(new T.MeshLambertMaterial({ color: "#6a625a" })), n);
    dm.count = n; dm.frustumCulled = false; this.scene.add(dm);
    F.debris = { m: dm, n, P: new Float32Array(n * 3), Vl: new Float32Array(n * 3), life: new Float32Array(n), s: new Float32Array(n), mode: new Uint8Array(n), next: 0, M: new T.Matrix4(), Q: new T.Quaternion(), E: new T.Euler(), v: V(T), sc: V(T) };
    for(let i = 0; i < n; i++) F.debris.P[i * 3 + 1] = -9999;
    // projectiles: fireball / orb / bomb / volley bolts / crescent wave / kunai (each a pooled mesh)
    const glow = c => R.mat(new T.MeshBasicMaterial({ color: c, transparent: true, opacity: .9, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
    const sph = R.geo(new T.SphereGeometry(1, 16, 12));
    F.ball = []; for(let i = 0; i < 3; i++){ const m = new T.Mesh(sph, glow("#ff7a2a")); m.visible = false; this.scene.add(m); F.ball.push({ m, on: false }); }
    F.bolts = []; const bg = R.geo(new T.ConeGeometry(.5, 6, 6)); bg.rotateX(PI / 2);
    for(let i = 0; i < 8; i++){ const m = new T.Mesh(bg, glow("#c49aff")); m.visible = false; this.scene.add(m); F.bolts.push({ m, on: false }); }
    const wg = R.geo(new T.RingGeometry(.8, 1, 32, 1, -PI * .4, PI * .8)); F.wave = { m: new T.Mesh(wg, glow("#d8b8ff")), on: false }; F.wave.m.visible = false; this.scene.add(F.wave.m);
    const kg = R.geo(new T.ConeGeometry(.04, .32, 4)); kg.rotateX(PI / 2); F.kunai = { m: new T.Mesh(kg, R.mat(new T.MeshLambertMaterial({ color: "#3a3a44" }))), on: false }; F.kunai.m.visible = false; this.scene.add(F.kunai.m);
    // chakra pillar and the final shock dome
    const pg = R.geo(new T.CylinderGeometry(1, 1.4, 1, 20, 1, true)); F.pillar = { m: new T.Mesh(pg, glow("#ff6a1a")), on: false }; F.pillar.m.material.side = T.DoubleSide; F.pillar.m.material.opacity = 0; F.pillar.m.visible = false; this.scene.add(F.pillar.m);
    F.dome = { m: new T.Mesh(sph, glow("#fff0ff")), on: false }; F.dome.m.material.side = T.DoubleSide; F.dome.m.visible = false; this.scene.add(F.dome.m);
    // glow sprites: eyes (2 per fighter), shroud, auras
    this.glowSprites = [];
    if(T.Sprite && this.d.softDot){ const map = this.d.softDot(); if(map) map.__shared = 1;
      const mk = (c, s) => { const sp = new T.Sprite(R.mat(new T.SpriteMaterial({ map, color: c, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, fog: false }))); sp.scale.setScalar(s); sp.visible = false; this.glowSprites.push(sp); return sp; };
      for(const a of ACTORS){ const act = this.actors ? this.actors[a] : null; void act; F.eyes[a] = [mk(a === "A" ? "#ff3020" : "#a050ff", .1), mk(a === "A" ? "#ff3020" : "#a050ff", .1)]; }
      F.shroudS = mk("#ff7a2a", 3.2); this.scene.add(F.shroudS);
      for(let i = 0; i < 2; i++){ const s = mk("#ffffff", 2.4); this.scene.add(s); F.auras.push({ s, until: 0, a: null }); }
      F.orbS = mk("#ff4a1a", 6); this.scene.add(F.orbS);
    }
  },
  _attachEyes(){ // eye glows ride the head bone (added once the fighters exist)
    if(this._eyesOn) return; this._eyesOn = true;
    for(const a of ACTORS){ const h = this.actors[a].model.parts && this.actors[a].model.parts.head, E = this.fx.eyes[a]; if(!h || !E) continue;
      E[0].position.set(-.087, .064, .26); E[1].position.set(.087, .064, .26); h.add(E[0], E[1]); }
  },
  _sparks(P, n, col, sp){ const S = this.pools.spark, r = this.fxR || (this.fxR = rng(99));
    for(let i = 0; i < n; i++){ const u = r() * TAU, v = r() * 2 - 1, k = sp * (.4 + r() * .8), w = Math.sqrt(1 - v * v);
      S.emit(P.x, P.y, P.z, Math.cos(u) * w * k, v * k + sp * .3, Math.sin(u) * w * k, { col: [col[0], col[1] * (.8 + r() * .2), col[2]], life: .25 + r() * .35, s0: .09 + r() * .06, s1: .01, drag: 2, grav: 9 }); } },
  _dustAt(x, y, z, n, rad, big){ const D = this.pools.dust, r = this.fxR || (this.fxR = rng(99));
    for(let i = 0; i < n; i++){ const u = r() * TAU, k = rad * (.6 + r() * .8);
      D.emit(x + Math.cos(u) * rad * .2, y + .15, z + Math.sin(u) * rad * .2, Math.cos(u) * k, .3 + r() * (big ? 2.5 : .9), Math.sin(u) * k, { col: [.55, .48, .4], life: (big ? 1.6 : .9) + r() * .6, s0: big ? 1.6 : .45, s1: big ? 4.5 : 1.3, a: .55, drag: 2.6 }); } },
  _chakraBurst(act, n, col){ if(!act) return; const C = this.pools.chakra, r = this.fxR || (this.fxR = rng(99));
    for(let i = 0; i < n; i++){ const u = r() * TAU, k = 1 + r() * 3; C.emit(act.x, act.y + .2 + r() * 1.8, act.z, Math.cos(u) * k, 1 + r() * 3, Math.sin(u) * k, { col, life: .6 + r() * .6, s0: .25, s1: .02, drag: 1.5 }); } },
  _ringAt(x, y, z, r, col){ const o = this.fx.rings.find(q => !q.on) || this.fx.rings[0]; o.on = true; o.t = 0; o.d = .45 + r * .012; o.r = r; o.m.position.set(x, y, z); o.m.material.color.set(col || "#ffffff"); o.m.visible = true; },
  _crack(x, z, r){ const o = this.fx.cracks.find(q => !q.on) || this.fx.cracks.reduce((a, b) => a.t > b.t ? a : b); o.on = true; o.t = 0; o.m.position.set(x, ground(x, z) + .04, z); o.m.scale.setScalar(r); o.m.rotation.y = (this.fxR || rng(1))() * TAU; o.m.visible = true; },
  _debris(x, y, z, n, sp, lift){ const D = this.fx.debris, r = this.fxR || (this.fxR = rng(99));
    for(let k = 0; k < n; k++){ const i = D.next; D.next = (D.next + 1) % D.n; const u = r() * TAU, s = sp * (.3 + r() * .7);
      D.P[i * 3] = x + Math.cos(u) * .8; D.P[i * 3 + 1] = y; D.P[i * 3 + 2] = z + Math.sin(u) * .8; D.Vl[i * 3] = lift ? Math.cos(u) * .4 : Math.cos(u) * s; D.Vl[i * 3 + 1] = lift ? .6 + r() * .8 : s * (.6 + r()); D.Vl[i * 3 + 2] = lift ? Math.sin(u) * .4 : Math.sin(u) * s;
      D.life[i] = lift ? lift : 2.2 + r(); D.s[i] = (lift ? .6 : .5) + r() * (sp > 12 ? 2.4 : 1); D.mode[i] = lift ? 1 : 0; } },
  _shroud(on){ const S = this.fx.shroudS; this.fx.shroud = on ? { a: this.actors.A } : null; if(S) S.visible = !!on; },
  _shock(P){ const D = this.fx.dome; D.on = true; D.t0 = this.t; D.m.position.copy(P); D.m.visible = true; },
  _proj(o, from, to, d, col, s){ o.on = true; o.t0 = this.t; o.d = d; o.from = from.clone(); o.to = to.clone(); o.m.visible = true; o.m.material.color.set(col); o.s = s; },
  _fx(e){
    const A = e.a && this.actors[e.a], T = this.T, P = this._fp || (this._fp = V(T));
    const at = () => e.at ? this._pt(e.at, P) : A ? P.set(A.x, A.y + .1, A.z) : P.set(0, 0, 0);
    switch(e.name){
      case "leaves": this.fx.leaves = e.on ? 1 : 0; break;
      case "leavesBurst": { at(); const L = this.pools.leaf, r = this.fxR || rng(3); for(let i = 0; i < 60; i++){ const u = r() * TAU, k = 6 + r() * 18; L.emit(P.x + Math.cos(u) * 20, ground(P.x, P.z) + 2 + r() * 6, P.z + Math.sin(u) * 20, Math.cos(u) * k, 2 + r() * 5, Math.sin(u) * k, { col: [.42, .5, .2], life: 2 + r(), s0: .35, s1: .3, drag: 1.2, grav: 1.2 }); } break; }
      case "eyes": this._attachEyes(); for(const s of this.fx.eyes[e.a] || []){ s.visible = true; s.material.opacity = e.on > 1 ? 1 : .7; s.scale.setScalar(e.on > 1 ? .16 : .1); } break;
      case "dust": at(); if(e.at === "mid") P.y = ground(P.x, P.z); this._dustAt(P.x, e.at ? ground(P.x, P.z) : P.y, P.z, e.n || 12, e.ring ? (e.big ? 16 : 3.5) : 1.4, !!e.big); break;
      case "land": at(); this._dustAt(P.x, P.y, P.z, e.big ? 22 : 8, e.big ? 3 : 1.4); if(e.big){ this._crack(P.x, P.z, 2.4); this.shake = Math.max(this.shake, .12); } this.cue("land", { a: e.a }); break;
      case "crack": at(); this._crack(P.x, P.z, e.r || 2); if(e.ring) this._ringAt(P.x, ground(P.x, P.z) + .06, P.z, (e.r || 2) * 1.6, "#ffd0a0"); break;
      case "ring": at(); this._ringAt(P.x, (e.at ? ground(P.x, P.z) : P.y) + .08, P.z, e.r || 6, e.a ? this.actors[e.a].L.col : "#ffe0c0"); break;
      case "debris": at(); this._debris(P.x, ground(P.x, P.z) + .3, P.z, e.n || 10, e.at === "fox" ? 18 : 9); break;
      case "pillarHit": { const g = this.world.pillars[e.pillar]; if(g){ this._dustAt(g.position.x, g.position.y + 1, g.position.z, 12, 1.2); this._debris(g.position.x, g.position.y + 2, g.position.z, 6, 5); this.shake = Math.max(this.shake, .15); } break; }
      case "pillarBreak": { const g = this.world.pillars[e.pillar]; if(g){ this.fx.broken[e.pillar] = { g, t0: this.t, z0: g.rotation.z }; this._debris(g.position.x, g.position.y + 3, g.position.z, 10, 10); this._dustAt(g.position.x, g.position.y, g.position.z, 18, 3); this.cue("rock"); } break; }
      case "kunai": { const a = this.actors[e.from], b = this.actors[e.to]; this._proj(this.fx.kunai, V(T, a.x, a.y + 1.3, a.z), V(T, b.x, b.y + 1.2, b.z), .28, "#3a3a44"); this.cue("kunai"); break; }
      case "deflect": { this.bladePt(A, .5, P); this._sparks(P, 12, [1, .9, .7], 4); break; }
      case "bind": this.fx.emit.push({ kind: "bind", until: this.t + (e.d || 1) }); break;
      case "aura": { const o = this.fx.auras.find(q => q.until <= this.t) || this.fx.auras[0]; if(o){ o.until = this.t + (e.d || 1); o.a = A; o.s.material.color.set(A.L.col); o.s.visible = true; } this.fx.emit.push({ kind: "aura", a: A, until: this.t + (e.d || 1) }); break; }
      case "charge": { const tgt = e.at ? this._pt(e.at, V(T)) : V(T, A.x, A.y + 1.1, A.z); this.fx.emit.push({ kind: "charge", tgt, a: A, col: hexRgb(e.col || "#ffffff"), until: this.t + (e.d || 1), big: !!e.big }); break; }
      case "fireball": { const a = this.actors[e.from], to = Array.isArray(e.to) ? V(T, e.to[0], e.to[1], e.to[2]) : V(T, this.actors[e.to].x, this.actors[e.to].y + 1.2, this.actors[e.to].z);
        const o = this.fx.ball.find(q => !q.on) || this.fx.ball[0]; const fwd = V(T, Math.sin(a.yaw), 0, Math.cos(a.yaw)); this._proj(o, V(T, a.x, a.y + 1.4, a.z).addScaledVector(fwd, .9), to, e.d || 1, e.col || "#ff7a2a", 1.2); o.kind = "fire"; break; }
      case "flicker": this._dustAt(A.x, A.y, A.z, 10, 1.2); this._chakraBurst(A, 14, [.7, .5, 1]); this.cue("flicker"); break;
      case "shroud": this._shroud(true); this.cue("shroud"); break;
      case "lift": at(); this._debris(P.x, ground(P.x, P.z) + .2, P.z, this.lite ? 8 : 16, 6, e.d || 2); break;
      case "pillar": { const o = this.fx.pillar; o.on = true; o.t0 = this.t; o.until = this.t + (e.d || 2) + 30; o.a = A; o.m.visible = true; this.fx.pillarFx = o; break; }
      case "volley": { const from = this._pt("sus", V(T)), F = this.fox; let k = 0; for(const b of this.fx.bolts){ if(k >= (e.n || 6)) break; const to = this._pt("fox", V(T)).add(V(T, (k - 2.5) * 5, -6 + k % 2 * 4, (k % 3 - 1) * 6)); this._proj(b, from.clone().add(V(T, 0, k * .8, 0)), to, (e.d || .6) + k * .07, "#c49aff"); b.kind = "bolt"; k++; } void F; this.cue("volley"); break; }
      case "wave": { const from = this._pt("sus", V(T)), to = this._pt("fox", V(T)); from.y = to.y = ground(from.x, from.z) + 4; this._proj(this.fx.wave, from, to, e.d || .8, "#d8b8ff", 14); this.fx.wave.kind = "wave"; this.cue("waveSlash"); break; }
      case "orb": { const F = this.fox; if(F && this.fx.orbS){ this.fx.orb = { until: this.t + (e.d || 2.6), t0: this.t, d: e.d || 2.6 }; this.fx.orbS.visible = true; } break; }
      case "bomb": { const F = this.fox; if(F){ const mp = F.f.mouthPos ? F.f.mouthPos(V(T)) : this._pt("fox", V(T)); const o = this.fx.ball.find(q => !q.on) || this.fx.ball[0]; this._proj(o, mp, this._pt("giants", V(T)).add(V(T, 0, 2, 0)), e.d || .7, "#ff3a1a", 4); o.kind = "bomb"; if(this.fx.orb) this.fx.orb.until = this.t; this.cue("bombFire"); } break; }
    }
  },
  _updFx(dt, realDt){
    const T = this.T, F = this.fx, r = this.fxR || (this.fxR = rng(99)), P = this._up || (this._up = V(T));
    // continuous emitters
    if(F.leaves && this.pools.leaf.live < this.pools.leaf.n * .6 && r() < realDt * 30){ const c = this.cam.position, u = r() * TAU, k = 6 + r() * 14;
      this.pools.leaf.emit(c.x + Math.cos(u) * k, c.y + 3 + r() * 4, c.z + Math.sin(u) * k, 1.6 + r(), -.4, .6 + r() * .6, { col: r() < .5 ? [.55, .32, .14] : [.4, .48, .2], life: 4 + r() * 2, s0: .14, s1: .12, a: .9, drag: .2, grav: .25 }); }
    F.emit = F.emit.filter(em => {
      if(this.t > em.until) return false;
      if(em.kind === "bind"){ const a = this.actors.A, b = this.actors.B; this.bladePt(a, .7, P); const q = this.bladePt(b, .7, V(T)); P.lerp(q, .5); if(r() < .7) this._sparks(P, 2, [1, .8, .45], 3); }
      else if(em.kind === "aura" && em.a){ for(let i = 0; i < 2; i++){ const u = r() * TAU; this.pools.chakra.emit(em.a.x + Math.cos(u) * .5, em.a.y + r() * .4, em.a.z + Math.sin(u) * .5, 0, 1.6 + r() * 1.4, 0, { col: hexRgb(em.a.L.col), life: .7, s0: .2, s1: .03, drag: .5 }); } }
      else if(em.kind === "charge"){ const n = em.big ? 6 : 3; for(let i = 0; i < n; i++){ const u = r() * TAU, v = r() * PI, k = em.big ? 10 + r() * 14 : 2 + r() * 2.5;
        this.pools.chakra.emit(em.tgt.x + Math.cos(u) * Math.sin(v) * k, em.tgt.y + Math.cos(v) * k * .7, em.tgt.z + Math.sin(u) * Math.sin(v) * k, 0, 0, 0, { col: em.col, life: .7, s0: em.big ? .6 : .18, s1: .05, mode: 1, tgt: [em.tgt.x, em.tgt.y, em.tgt.z] }); } }
      return true; });
    if(F.shroud && F.shroudS){ const a = F.shroud.a; F.shroudS.position.set(a.x, a.y + 1, a.z); F.shroudS.material.opacity = .35 + .1 * Math.sin(this.t * 9); F.shroudS.visible = a.vis;
      if(a.vis && r() < .8){ const u = r() * TAU; this.pools.chakra.emit(a.x + Math.cos(u) * .45, a.y + .2 + r() * 1.5, a.z + Math.sin(u) * .45, 0, 1 + r(), 0, { col: [1, .45, .12], life: .55, s0: .22, s1: .02 }); } }
    for(const o of F.auras){ if(o.until > this.t && o.a){ o.s.position.set(o.a.x, o.a.y + 1, o.a.z); o.s.material.opacity = .4 * Math.min(1, (o.until - this.t) * 2); } else if(o.s.visible){ o.s.visible = false; o.s.material.opacity = 0; } }
    // projectiles
    for(const o of [...F.ball, ...F.bolts, F.wave, F.kunai]){ if(!o.on) continue; const k = (this.t - o.t0) / o.d;
      if(k >= 1){ o.on = false; o.m.visible = false; P.copy(o.to);
        if(o.kind === "fire"){ this._sparks(P, 26, [1, .55, .2], 7); this._dustAt(P.x, ground(P.x, P.z), P.z, 14, 2.5); this.world.flashL.position.copy(P); this.world.flashL.color.set("#ff7a2a"); this.world.flashL.intensity = 4; this.cue("explode"); }
        else if(o.kind === "bolt"){ this._sparks(P, 10, [.8, .6, 1], 8); this._dustAt(P.x, ground(P.x, P.z), P.z, 6, 4, true); this.cue("boltHit"); }
        else if(o.kind === "wave"){ this._dustAt(P.x, ground(P.x, P.z), P.z, 24, 10, true); this._crack(P.x, P.z, 10); }
        continue; }
      o.m.position.lerpVectors(o.from, o.to, k); if(o.kind === "fire") o.m.position.y += Math.sin(PI * k) * .6;
      o.m.lookAt(o.to); const s = o.s || 1; o.m.scale.setScalar(o.kind === "wave" ? s * (1 + k) : o.kind === "bolt" || !o.kind ? 1 : s * (.8 + .4 * Math.sin(this.t * 30)));
      if(o.kind === "fire" || o.kind === "bomb"){ const q = o.m.position; for(let i = 0; i < 2; i++) this.pools.spark.emit(q.x, q.y, q.z, (r() - .5) * 2, (r() - .2) * 2, (r() - .5) * 2, { col: o.kind === "bomb" ? [1, .3, .1] : [1, .5, .15], life: .4, s0: o.kind === "bomb" ? 1.4 : .45, s1: .05, drag: 2 }); } }
    // fox beast-bomb orb at the mouth
    if(F.orb && F.orbS){ const fo = this.fox; if(this.t >= F.orb.until || !fo){ F.orbS.visible = false; F.orb = null; } else { const mp = fo.f.mouthPos ? fo.f.mouthPos(P) : this._pt("fox", P); const k = cl((this.t - F.orb.t0) / F.orb.d); F.orbS.position.copy(mp); F.orbS.scale.setScalar(2 + 9 * k + Math.sin(this.t * 40) * .5); F.orbS.material.opacity = .9; F.orbS.material.color.set(k > .7 ? "#ff2a10" : "#ff6a2a"); } }
    // chakra pillar
    const pf = F.pillar; if(pf.on){ const a = pf.a, k = this.t - pf.t0, fo = this.fox; if(!this.giantsOn || this.t > pf.until){ pf.on = false; pf.m.visible = false; } else { const x = fo && fo.root.visible ? fo.root.position.x : a.x, z = fo && fo.root.visible ? fo.root.position.z : a.z, gy = ground(x, z); const h = Math.min(60, k * 40), rr = fo && fo.root.visible ? 9 : 1.5 + k; pf.m.position.set(x, gy + h / 2, z); pf.m.scale.set(rr, h, rr); pf.m.material.opacity = Math.max(0, .5 - Math.max(0, k - 2.5) * .25); if(pf.m.material.opacity <= 0){ pf.on = false; pf.m.visible = false; } } }
    // rings, cracks, debris, final dome
    for(const o of F.rings){ if(!o.on) continue; o.t += realDt; const k = o.t / o.d; if(k >= 1){ o.on = false; o.m.visible = false; continue; } const s = .3 + o.r * easeOut(k); o.m.scale.set(s, 1, s); o.m.material.opacity = .9 * (1 - k); }
    for(const o of F.cracks){ if(!o.on) continue; o.t += dt; o.u.uA.value = Math.min(1, o.t * 6) * (1 - sm2(5, 7, o.t)); if(o.t > 7){ o.on = false; o.m.visible = false; } }
    const D = F.debris; for(let i = 0; i < D.n; i++){ if(D.life[i] <= 0){ D.M.makeScale(0, 0, 0); D.m.setMatrixAt(i, D.M); continue; }
      D.life[i] -= dt; const j = i * 3; if(D.mode[i] === 1){ D.P[j + 1] += D.Vl[j + 1] * dt * .6; D.P[j] += Math.sin(this.t + i) * dt * .3; } else { D.Vl[j + 1] -= 16 * dt; D.P[j] += D.Vl[j] * dt; D.P[j + 1] += D.Vl[j + 1] * dt; D.P[j + 2] += D.Vl[j + 2] * dt;
        const gy = ground(D.P[j], D.P[j + 2]) + .2 * D.s[i]; if(D.P[j + 1] < gy){ D.P[j + 1] = gy; D.Vl[j + 1] *= -.25; D.Vl[j] *= .5; D.Vl[j + 2] *= .5; } }
      D.E.set(this.t * 2 + i, i, this.t + i * .3); D.Q.setFromEuler(D.E); const s = D.s[i] * Math.min(1, D.life[i] * 2); D.M.compose(D.v.set(D.P[j], D.P[j + 1], D.P[j + 2]), D.Q, D.sc.set(s, s, s)); D.m.setMatrixAt(i, D.M); }
    D.m.instanceMatrix.needsUpdate = true;
    const dm = F.dome; if(dm.on){ const k = (this.t - dm.t0) / .9; if(k >= 1 || !this.giantsOn){ dm.on = false; dm.m.visible = false; } else { dm.m.scale.setScalar(4 + 90 * easeOut(k)); dm.m.material.opacity = .8 * (1 - k); } }
    for(const [id, b] of Object.entries(F.broken)){ const k = cl((this.t - b.t0) / 1.2); b.g.rotation.z = b.z0 + (id === "p6" ? 1 : -1) * 1.35 * easeIn(k); b.g.position.y = ground(b.g.position.x, b.g.position.z) - .2 - 1.5 * easeIn(k); }
    this.world.flashL.intensity *= Math.max(0, 1 - realDt * 6);
    let live = 0; for(const k in this.pools){ this.pools[k].update(dt); live += this.pools[k].live; } this.stats.peakParticles = Math.max(this.stats.peakParticles, live);
  },
  /* ------------------------------------------------ lighting */
  _applyLight(L){ const W = this.world, T = this.T;
    W.skyU.uTop.value.set(L.top); W.skyU.uBot.value.set(L.bot); W.skyU.uHor.value.set(L.hor);
    this.scene.fog.color.set(L.fog); this.scene.fog.near = L.near; this.scene.fog.far = L.far;
    W.hemi.color.set(L.hs); W.hemi.groundColor.set(L.hg); W.hemi.intensity = L.hi; W.sun.color.set(L.dc); W.sun.intensity = L.di; W.chakL.color.set(L.ch); W.chakL.intensity = L.ci; void T; },
  _updLight(){ const L = this.light; if(!L.to) return; const k = cl((this.t - L.t0) / L.d), c = this._lc || (this._lc = new this.T.Color()), c2 = this._lc2 || (this._lc2 = new this.T.Color()), o = {};
    for(const key in L.to){ const a = L.from[key], b = L.to[key]; if(typeof b === "number") o[key] = lerp(a, b, k); else if(typeof b === "string") o[key] = "#" + c.set(a).lerp(c2.set(b), k).getHexString(); else o[key] = b; }
    L.cur = o; this._applyLight(o); if(k >= 1) L.to = null;
    // the sun follows the action so the fighters' shadows stay in the shadow camera
    const m = this._pt("mid", this._sp || (this._sp = V(this.T))), dp = o.dp || [-60, 40, -50]; this.world.sun.position.set(m.x + dp[0] * .5, m.y + dp[1] * .5, m.z + dp[2] * .5); this.world.sun.target.position.copy(m); },
  /* ------------------------------------------------ camera: shot evaluation + collision solver */
  shotAt(t){ const S = this.C.shots; let lo = 0, hi = S.length - 1, best = S[0]; while(lo <= hi){ const m = (lo + hi) >> 1; if(S[m].t0 <= t + 1e-9){ best = S[m]; lo = m + 1; } else hi = m - 1; } return best; },
  _tgt(name, out){ // {p: look point, base: ground point, yaw, h}
    const T = this.T, o = out || { p: V(T), base: V(T), yaw: 0, h: 1.8 };
    if(Array.isArray(name)){ o.p.set(name[0], name[1], name[2]); o.base.set(name[0], ground(name[0], name[2]), name[2]); o.yaw = 0; o.h = 2; return o; }
    const [n, part] = String(name).split(".");
    const A = this.actors[n];
    if(A){ o.base.set(A.x, A.y, A.z); o.yaw = A.yaw; o.h = 1.8; if(part === "head"){ const h = A.model.parts && A.model.parts.head; if(h){ h.updateWorldMatrix(true, false); h.getWorldPosition(o.p); o.p.y += .1; } else o.p.set(A.x, A.y + HEAD_Y, A.z); } else o.p.set(A.x, A.y + CHEST_Y, A.z); return o; }
    if(n === "mid" || n === "clash"){ const a = this.actors.A, b = this.actors.B; o.base.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); o.p.copy(o.base); o.p.y += n === "clash" ? 1.25 : 1.05; o.yaw = this._midYaw(Math.atan2(b.x - a.x, b.z - a.z) + PI / 2); o.h = 1.8;
      if(n === "clash"){ const q = this.bladePt(a, .7, this._cq || (this._cq = V(T))), q2 = this.bladePt(b, .7, this._cq2 || (this._cq2 = V(T))); o.p.copy(q).lerp(q2, .5); } return o; }
    const F = this.fox, S = this.sus;
    if(n === "fox" && F){ const r = F.root; o.base.copy(r.position); o.yaw = r.rotation.y; o.h = F.H; if(part === "head"){ const mp = F.f.mouthPos ? F.f.mouthPos(o.p) : o.p.copy(r.position).setY(r.position.y + F.H * .7); o.p.y += 1.5; } else if(part === "tails"){ o.p.set(r.position.x - Math.sin(r.rotation.y) * F.H * .45, r.position.y + F.H * .6, r.position.z - Math.cos(r.rotation.y) * F.H * .45); } else o.p.set(r.position.x, r.position.y + F.H * .5, r.position.z); return o; }
    if(n === "sus" && S){ const h = this._susH(); o.base.set(this.susPos.x, S.root.position.y, this.susPos.z); o.yaw = this.susYaw; o.h = h; o.p.set(this.susPos.x, S.root.position.y + h * (part === "head" ? .85 : .55), this.susPos.z); return o; }
    if(n === "giants" && F && S){ const h = Math.max(F.H, this._susH()); o.base.set((F.root.position.x + this.susPos.x) / 2, ground(70, -84), (F.root.position.z + this.susPos.z) / 2); o.p.copy(o.base); o.p.y += h * .45; o.yaw = Math.atan2(this.susPos.x - F.root.position.x, this.susPos.z - F.root.position.z) + PI / 2; o.h = h; return o; }
    // giant not built (lite/core or not yet): fall back to the basin / the fighter it came from
    const fb = n === "sus" ? this.actors.B : n === "fox" ? this.actors.A : null;
    if(fb){ return this._tgt(fb.id, o); }
    o.base.set(LAYOUT.basin[0], ground(LAYOUT.basin[0], LAYOUT.basin[1]), LAYOUT.basin[1]); o.p.copy(o.base); o.p.y += 8; o.yaw = 0; o.h = 16; return o;
  },
  /* up46: the pair's axis is a line, not a direction: when the fighters swap sides (a cross, a leap over) the raw
     angle flips by 180 degrees and every orbit/low/close shot on "mid" whipped round in one frame. Within a shot the
     axis is followed smoothly and the side never flips; a new shot (a cut) takes the authored side again. */
  _midYaw(raw){ const S = this._mid || (this._mid = { shot: null, y: raw, t: -1 });
    if(S.shot !== this._curShot){ S.shot = this._curShot; S.y = raw; S.t = this.t; return raw; }
    if(S.t === this.t) return S.y;
    let d = wrapA(raw - S.y); if(Math.abs(d) > PI / 2) d = wrapA(d - PI);   // nearest of raw and raw + 180
    const dt = Math.max(0, this.t - S.t); S.t = this.t; S.y += d * (1 - Math.exp(-dt * 6)); return S.y; },
  _evalShot(sh, out, look){ this._curShot = sh;
    const s = sh.spec, k = cl((this.t - sh.t0) / Math.max(.01, sh.t1 - sh.t0)), q = sm(k), T = this.T;
    const tg = this._tgt(s.tgt || "mid", this._tg || (this._tg = { p: V(T), base: V(T), yaw: 0, h: 1.8 }));
    const fov = s.fov || 50; let at = null;
    const dirAt = (yaw, dist, el) => out.set(tg.p.x + Math.sin(yaw) * dist * Math.cos(el), tg.p.y + Math.sin(el) * dist, tg.p.z + Math.cos(yaw) * dist * Math.cos(el));
    switch(s.type){
      case "crane": out.set(lerp(s.p0[0], s.p1[0], q), lerp(s.p0[1], s.p1[1], q), lerp(s.p0[2], s.p1[2], q)); look.set(s.at[0], s.at[1], s.at[2]); break;
      case "close": dirAt(tg.yaw + (s.az || 0) * D2R + (s.w || 0) * D2R * k, s.dist || 1.4, (s.el || 0) * D2R); look.copy(tg.p); break;
      case "low": { const yaw = tg.yaw + ((s.az || 0) + (s.w || 0) * k) * D2R, d = s.dist || 6; out.set(tg.base.x + Math.sin(yaw) * d, 0, tg.base.z + Math.cos(yaw) * d); out.y = ground(out.x, out.z) + (s.h || .4) * (tg.h > 4 ? 4 : 1); look.copy(tg.base); look.y += s.lookY != null ? (tg.h > 4 ? tg.h * s.lookY : s.lookY) : tg.h > 4 ? tg.h * .5 : 1.2; break; }
      case "ots": { const F = this._tgt(s.from, this._tf || (this._tf = { p: V(T), base: V(T), yaw: 0, h: 1.8 })); const G = this._tgt(s.to, this._tg2 || (this._tg2 = { p: V(T), base: V(T), yaw: 0, h: 1.8 }));
        const dx = G.base.x - F.base.x, dz = G.base.z - F.base.z, L = Math.hypot(dx, dz) || 1, fx = dx / L, fz = dz / L;
        out.set(F.base.x - fx * (s.back || 2) + fz * (s.side || .6), F.base.y + 1.6 + (s.up || .3), F.base.z - fz * (s.back || 2) - fx * (s.side || .6));
        look.copy(G.p); if(G.h > 4 && s.lookY != null) look.y = G.base.y + G.h * s.lookY; break; }
      case "track": { const yaw = tg.yaw, sd = s.side || 3, bk = s.back || 0; out.set(tg.base.x + Math.cos(yaw) * sd - Math.sin(yaw) * bk, tg.base.y + (s.up || 1.2), tg.base.z - Math.sin(yaw) * sd - Math.cos(yaw) * bk);
        if(s.look){ const L = this._tgt(s.look, this._tl || (this._tl = { p: V(T), base: V(T), yaw: 0, h: 1.8 })); look.copy(tg.p).lerp(L.p, .4); } else look.copy(tg.p); break; }
      case "orbit": { const a = (tg.yaw + ((s.a0 || 0) + (s.w || 0) * k) * D2R); out.set(tg.p.x + Math.sin(a) * (s.r || 4), tg.base.y + (s.h || 1.5), tg.p.z + Math.cos(a) * (s.r || 4)); look.copy(tg.p); break; }
      case "wide": out.set(s.p[0], s.p[1], s.p[2]); if(Array.isArray(s.at)) look.set(s.at[0], s.at[1], s.at[2]); else { look.copy(this._tgt(s.at || s.track || "mid").p); } if(s.track){ const L = this._tgt(s.track, this._tl || (this._tl = { p: V(T), base: V(T), yaw: 0, h: 1.8 })); look.lerp(L.p, .6); } break;
      case "rise": { const yaw = tg.yaw + (s.az || 0) * D2R, r = s.r || 20; out.set(tg.base.x + Math.sin(yaw) * r, tg.base.y + tg.h * lerp(s.y0, s.y1, q), tg.base.z + Math.cos(yaw) * r); look.set(tg.base.x, tg.base.y + tg.h * lerp(s.look0, s.look1, q), tg.base.z); break; }
      case "scale": out.set(s.p[0], s.p[1], s.p[2]); if(s.w){ const ang = s.w * D2R * k, dx = out.x - 70, dz = out.z + 84; out.x = 70 + dx * Math.cos(ang) - dz * Math.sin(ang); out.z = -84 + dx * Math.sin(ang) + dz * Math.cos(ang); }
        if(Array.isArray(s.at)) look.set(s.at[0], s.at[1], s.at[2]); else look.copy(this._tgt(s.at).p); break;
      default: dirAt(0, 6, .2); look.copy(tg.p);
    }
    void at; return fov;
  },
  /* collision volumes: fighter capsules, giant boxes, pillars, the wall. Terrain is a height field. */
  volumes(){
    const V2 = []; for(const a of ACTORS){ const A = this.actors[a]; if(A.vis) V2.push({ kind: "cap", id: a, x: A.x, z: A.z, y0: A.y - .05, y1: A.y + 1.95, r: .42 }); }
    const F = this.fox; if(F && F.root.visible) V2.push({ kind: "box", id: "fox", x: F.root.position.x, y: F.root.position.y, z: F.root.position.z, yaw: F.root.rotation.y, lo: F.lo, hi: F.hi, s: 1 });
    const S = this.sus; if(S && S.root.visible && this.giantsOn && this.susStage){ try{ const b = S.info().bounds, sc = S.root.scale.x || 1; V2.push({ kind: "box", id: "sus", x: S.root.position.x, y: S.root.position.y, z: S.root.position.z, yaw: S.root.rotation.y, lo: b.lo, hi: b.hi, s: sc }); }catch(e){} }
    for(const p of PILLARS){ const g = this.world.pillars[p.id]; if(this.fx.broken[p.id]) continue; V2.push({ kind: "cyl", id: p.id, x: p.x, z: p.z, r: p.r + .05, y0: g.position.y, y1: g.position.y + p.h + .5 }); }
    const W = LAYOUT.wall; V2.push({ kind: "box", id: "wall", x: (W.x0 + W.x1) / 2, y: ground((W.x0 + W.x1) / 2, W.z) - .4, z: W.z, yaw: 0, lo: [-(W.x1 - W.x0) / 2, 0, -W.th / 2], hi: [(W.x1 - W.x0) / 2, W.h + .8, W.th / 2], s: 1 });
    return V2;
  },
  inside(p, v, m = 0){ // is point p inside volume v (expanded by m)?
    if(v.kind === "cap" || v.kind === "cyl"){ if(p.y < v.y0 - m - (v.kind === "cap" ? v.r : 0) || p.y > v.y1 + m + (v.kind === "cap" ? v.r : 0)) return false;
      const yc = cl(p.y, v.y0, v.y1); const d = Math.hypot(p.x - v.x, p.z - v.z, v.kind === "cap" ? p.y - yc : 0); return d < v.r + m; }
    const c = Math.cos(-v.yaw), s = Math.sin(-v.yaw), dx = p.x - v.x, dz = p.z - v.z, lx = (dx * c + dz * s) / v.s, lz = (-dx * s + dz * c) / v.s, ly = (p.y - v.y) / v.s, mm = m / v.s;
    return lx > v.lo[0] - mm && lx < v.hi[0] + mm && ly > v.lo[1] - mm && ly < v.hi[1] + mm && lz > v.lo[2] - mm && lz < v.hi[2] + mm;
  },
  pushOut(p, v, m){
    if(v.kind === "cap" || v.kind === "cyl"){ const yc = cl(p.y, v.y0, v.y1); let dx = p.x - v.x, dy = v.kind === "cap" ? p.y - yc : 0, dz = p.z - v.z; let L = Math.hypot(dx, dy, dz);
      if(L < 1e-4){ dx = 1; dy = 0; dz = 0; L = 1; } const R = v.r + m; p.x = v.x + dx / L * R; p.z = v.z + dz / L * R; if(v.kind === "cap") p.y = yc + dy / L * R; return; }
    const c = Math.cos(-v.yaw), s = Math.sin(-v.yaw), dx = p.x - v.x, dz = p.z - v.z; let lx = (dx * c + dz * s) / v.s, lz = (-dx * s + dz * c) / v.s, ly = (p.y - v.y) / v.s; const mm = m / v.s;
    const d = [lx - (v.lo[0] - mm), (v.hi[0] + mm) - lx, ly - (v.lo[1] - mm), (v.hi[1] + mm) - ly, lz - (v.lo[2] - mm), (v.hi[2] + mm) - lz]; d[2] = 1e9; // never push down into the ground
    let k = 0; for(let i = 1; i < 6; i++) if(d[i] < d[k]) k = i;
    if(k === 0) lx = v.lo[0] - mm; else if(k === 1) lx = v.hi[0] + mm; else if(k === 3) ly = v.hi[1] + mm; else if(k === 4) lz = v.lo[2] - mm; else lz = v.hi[2] + mm;
    const cc = Math.cos(v.yaw), ss = Math.sin(v.yaw); lx *= v.s; lz *= v.s; p.x = v.x + lx * cc + lz * ss; p.z = v.z - lx * ss + lz * cc; p.y = v.y + ly * v.s;
  },
  solve(p, vols){ const m = .12;
    for(let it = 0; it < 6; it++){ let moved = false;
      const gy = ground(p.x, p.z) + .35; if(p.y < gy){ p.y = gy; moved = true; }
      for(const v of vols) if(this.inside(p, v, m * .5)){ this.pushOut(p, v, m); moved = true; }
      if(!moved) break; }
    const gy = ground(p.x, p.z) + .35; if(p.y < gy) p.y = gy; return p; },
  _camera(dt, realDt){
    const T = this.T, sh = this.shotAt(this.t); if(!sh) return;
    const p = this._cp || (this._cp = V(T)), look = this._cl || (this._cl = V(T));
    const fov = this._evalShot(sh, p, look);
    const vols = this.vol = this.volumes(); this.solve(p, vols);
    // shake: decaying, frame-rate independent; a touch of roll on big hits
    this.shake = Math.max(0, this.shake - realDt * 1.6); const s = this.shake * this.shake * (this.lite ? .6 : 1);
    const ox = (this.shakeSeed() - .5) * s * 1.2, oy = (this.shakeSeed() - .5) * s * .9;
    this.cam.position.copy(p); this.cam.lookAt(look); this.cam.rotateZ((this.shakeSeed() - .5) * s * .25); this.cam.translateX(ox); this.cam.translateY(oy);
    // the shake offset must not push the lens back into anything
    if(s > 0){ const q = this._cq3 || (this._cq3 = V(T)); q.copy(this.cam.position); this.solve(q, vols); this.cam.position.copy(q); }
    if(this.cam.fov !== fov){ this.cam.fov = fov; this.cam.updateProjectionMatrix(); }
    this.cam.updateMatrixWorld(true); this.camLook.copy(look); this.shot = sh;
  }
});

/* ---------------------------------------------------------------- audio: WebAudio synthesis + the old intro's recorded lines
   Every cue the director fires is synthesized on the spot (no downloads), so SFX land on the exact frame of the
   anim event that caused them. The recorded voice lines and a few recorded hits from intro/ are used when they
   decode; anything missing falls back to synthesis or silence. Volume follows Settings (muted / master / sfx). */
/* taiko pattern per music section: which 8th notes of a bar (8 steps from the section's first beat) get a drum */
const PATTERN = { calm: [], fight: [0, 3, 4], chase: [0, 2, 4, 6], build: [0, 3, 4, 6, 7], peak: [0, 2, 3, 4, 6, 7], chakra: [0], rise: [0, 4], rise2: [0, 2, 4, 6], giants: [0, 3, 4, 7], final: [0] };
export class I2Audio {
  constructor(settings, base){
    this.s = settings || {}; this.base = base; this.buf = {}; this.ok = false; this.music = null; this.nodes = new Set();
    try{ const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if(!AC) return;
      this.ac = new AC(); this.out = this.ac.createGain(); this.out.gain.value = this.vol(); this.out.connect(this.ac.destination);
      this.comp = this.ac.createDynamicsCompressor ? this.ac.createDynamicsCompressor() : null; if(this.comp){ this.comp.connect(this.out); this.bus = this.comp; } else this.bus = this.out;
      const n = this.ac.sampleRate * 1.5, b = this.ac.createBuffer(1, n, this.ac.sampleRate), d = b.getChannelData(0); let r = 7; for(let i = 0; i < n; i++){ r = r * 16807 % 2147483647; d[i] = r / 1073741823.5 - 1; } this.noise = b;
      this.ok = true; } catch(e){ this.ok = false; }
  }
  vol(){ const s = this.s; if(s.muted) return 0; const m = s.master == null ? 1 : +s.master, f = s.sfx == null ? 1 : +s.sfx; return Math.max(0, Math.min(1, (m > 1 ? m / 100 : m) * (f > 1 ? f / 100 : f))) * .8; }
  get running(){ return !!(this.ac && this.ac.state === "running"); }
  resume(){ try{ return this.ac && this.ac.resume(); }catch(e){} }
  load(names){ if(!this.ok || !this.base || typeof fetch !== "function") return Promise.resolve();
    return Promise.all(names.map(n => fetch(new URL(n + ".mp3", this.base).href).then(r => r.ok ? r.arrayBuffer() : null).then(a => a && this.ac.decodeAudioData(a)).then(b => { if(b) this.buf[n] = b; }).catch(() => {}))); }
  _t(){ return this.ac.currentTime + .005; }
  _env(g, t, a, peak, d){ g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0005, t + a + d); }
  _noise(t, d, f, q, peak, type = "bandpass", f2){ const s = this.ac.createBufferSource(), fl = this.ac.createBiquadFilter(), g = this.ac.createGain(); s.buffer = this.noise; fl.type = type; fl.frequency.setValueAtTime(f, t); if(f2) fl.frequency.exponentialRampToValueAtTime(f2, t + d); fl.Q.value = q; s.connect(fl); fl.connect(g); g.connect(this.bus); this._env(g, t, .004, peak, d); s.start(t, Math.random()); s.stop(t + d + .1); }
  _tone(t, d, f, peak, type = "sine", f2){ const o = this.ac.createOscillator(), g = this.ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if(f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); o.connect(g); g.connect(this.bus); this._env(g, t, .005, peak, d); o.start(t); o.stop(t + d + .1); }
  _buf(n, v = 1, rate = 1, at){ const b = this.buf[n]; if(!b) return false; const s = this.ac.createBufferSource(), g = this.ac.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = v; s.connect(g); g.connect(this.bus); s.start(at || this._t()); return true; }
  metal(t, v, base){ for(const [f, d] of [[base, .5], [base * 2.76, .35], [base * 5.4, .2], [base * 8.9, .12]]) this._tone(t, d, f, .12 * v, "triangle"); this._noise(t, .08, 4200, 1.2, .5 * v); }
  boom(t, v, f = 70){ this._tone(t, 1.2, f, .9 * v, "sine", 28); this._noise(t, 1.4, 900, .7, .6 * v, "lowpass", 90); }
  /* ---- up46: the music clock. t0 = AudioContext time of music second 0, set once the context runs. Impact sounds
     (the sync map's anchors) and the recorded lines (the talk schedule) are queued on the audio clock 0.25 s ahead,
     so they land on their beat whatever the frame rate; the director's own cue for the same impact is then skipped. */
  begin(dir){ this.dir = dir; this.sync = dir && dir.C && dir.C.sync; this.pre = this.pre || new Set();   // called again after Director.degrade (new timeline): what is already queued stays queued
    this.q = []; if(this.sync) for(const a of this.sync.anchors) if(a.snd) this.q.push({ m: a.m, key: a.id, name: a.snd, o: { id: a.id, v: a.big ? 1 : .8 } });
    if(dir && dir.C.talk) for(const e of dir.C.talk) if(e.id) this.q.push({ m: e.m, key: "voice:" + e.id, name: "voice", o: { id: e.id } });
    this.q = this.q.filter(c => !this.pre.has(c.key)); this.q.sort((a, b) => a.m - b.m); this.qi = 0; this.sync0(); }
  sync0(){ if(this.dir && this.t0 == null && this.running) this.t0 = this.ac.currentTime + .03 - this.dir.mt; }
  /* music seconds now, or null when the audio clock can't drive (blocked, missing, closed): the caller uses its timer */
  clock(){ if(!this.ok || !this.dir) return null; this.sync0(); return this.t0 != null && this.running ? Math.max(0, this.ac.currentTime - this.t0) : null; }
  keyOf(name, o){ return name === "voice" ? "voice:" + o.id : o.id; }
  cue(name, o = {}, dir, when){
    if(!this.ok) return; const k = this.keyOf(name, o); if(when == null && k && this.pre && this.pre.has(k)) return;   // already queued on the beat
    this.out.gain.value = this.vol(); if(!this.out.gain.value) return;
    const t = when != null ? Math.max(this._t(), when) : this._t(), v = o.v == null ? 1 : o.v, slow = dir && dir.timeScale < 1 ? .8 : 1;
    switch(name){
      case "clang": if(!this._buf(Math.random() < .5 ? "clang1" : "clang2", .9 * v, slow, t)) this.metal(t, v, 820 + Math.random() * 160); break;
      case "clangHeavy": this.metal(t, v, 560); this._noise(t, .25, 1200, .8, .4 * v); break;
      case "iai": this._noise(t, .18, 2800, 2, .3, "bandpass", 7000); this.metal(t + .02, v, 980); break;
      case "bind": this.metal(t, v, 640); this._noise(t, .5, 1800, 4, .25); break;
      case "block": case "punch": this._tone(t, .12, 130, .5 * v, "sine", 60); this._noise(t, .06, 1600, .9, .4 * v); break;
      case "kick": this._tone(t, .16, 110, .6 * v, "sine", 50); this._noise(t, .08, 1200, .8, .45 * v); break;
      case "cut": this._noise(t, .12, 3800, 3, .4 * v, "bandpass", 1500); break;
      case "impact": case "land": this._tone(t, .25, 90, (name === "land" ? .35 : .7) * v, "sine", 40); this._noise(t, .2, 500, .8, .3 * v, "lowpass"); break;
      case "boom": case "explode": if(!this._buf("boom", v, 1, t)) this.boom(t, v); break;
      case "giantStep": this.boom(t, .5 * v, 48); break;
      case "giantClash": this.boom(t, v, 60); this.metal(t, .6 * v, 300); break;
      case "finalBoom": this.boom(t, 1.2, 40); this._noise(t, 3, 300, .5, .7, "lowpass", 60); break;
      case "dash": if(!this._buf("dash", .7, 1, t)) this._noise(t, .3, 900, .9, .3, "bandpass", 2600); break;
      case "whooshBig": if(!this._buf("whoosh", .9, .7, t)) this._noise(t, .6, 300, .8, .5, "bandpass", 1200); break;
      case "sheath": this._noise(t, .2, 5000, 4, .15, "bandpass", 2400); this._tone(t + .18, .08, 1400, .08, "triangle"); break;
      case "kunai": this._noise(t, .15, 6000, 3, .15); break;
      case "rock": this._noise(t, .5, 400, .6, .5, "lowpass", 120); break;
      case "wind": this._noise(t, 6, 500, .4, .08, "lowpass", 700); break;
      case "heart": this._tone(t, .14, 55, .6, "sine", 40); this._tone(t + .2, .12, 52, .4, "sine", 38); break;
      case "eye": this._tone(t, .6, 1800, .08, "sine", 900); break;
      case "charge": case "susCharge": case "foxCharge": case "bombCharge": { const d = o.d || 1.6; this._tone(t, d, 70, .25, "sawtooth", 220); this._noise(t, d, 300, 2, .15, "bandpass", 2400); break; }
      case "susStage": this.boom(t, .5 + .1 * (o.n || 1), 55 - (o.n || 1) * 4); this._tone(t, .9, 440 * (1 + (o.n || 1) * .25), .06, "triangle"); break;
      case "foxRise": case "roar": this._tone(t, 1.6, 90, .5, "sawtooth", 50); this._noise(t, 1.8, 300, .6, .6, "lowpass", 120); break;
      case "fire": if(!this._buf("fire", .9, 1, t)) this._noise(t, 1.2, 600, .6, .5, "lowpass", 2000); break;
      case "flicker": this._noise(t, .1, 3000, 2, .2); break;
      case "shroud": if(!this._buf("crackle", .7, 1, t)) this._noise(t, 1.5, 1400, 1, .2); break;
      case "volley": for(let i = 0; i < 6; i++) this._noise(t + i * .07, .12, 2600, 3, .2, "bandpass", 900); break;
      case "boltHit": this._tone(t, .3, 120, .3, "sine", 50); break;
      case "waveSlash": this._noise(t, .9, 600, 1.4, .6, "bandpass", 3000); break;
      case "bombFire": this._tone(t, .7, 200, .5, "sawtooth", 40); break;
      case "scrape": this._noise(t, o.d || 1.2, 2400, 6, .12); break;
      case "grunt": case "pain": { const who = o.a === "B" ? "b_" : "a_"; this._buf(who + (name === "pain" ? "pain" : Math.random() < .5 ? "grunt1" : "grunt2"), .55); break; }
      case "voice": this._buf(o.id, 1, 1, t); break;
      case "music": this.setMusic(o.sec); break;
    }
  }
  /* music: a drone + taiko pattern per section; "silence" fades it out */
  setMusic(sec){
    if(!this.ok) return; const t = this._t();
    if(this.music){ const m = this.music; try{ m.g.gain.cancelScheduledValues(t); m.g.gain.setValueAtTime(m.g.gain.value, t); m.g.gain.linearRampToValueAtTime(0, t + 1.2); m.o.forEach(o => o.stop(t + 1.3)); }catch(e){} this.music = null; }
    if(sec === "silence") return;
    const P = { calm: [55, .05, 0], fight: [65.4, .07, 2], chase: [73.4, .07, 2.6], build: [61.7, .08, 2.2], peak: [58.3, .09, 3], chakra: [49, .08, 1.4], rise: [46.2, .09, 1.6], rise2: [43.7, .1, 1.8], giants: [41.2, .11, 2.4], final: [36.7, .12, 1] }[sec] || [55, .06, 1];
    const g = this.ac.createGain(), o = []; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(P[1], t + 1.5); g.connect(this.bus);
    for(const k of [1, 1.5, 2.01]){ const x = this.ac.createOscillator(); x.type = k === 1 ? "sawtooth" : "sine"; x.frequency.value = P[0] * k; const f = this.ac.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 600; x.connect(f); f.connect(g); x.start(t); o.push(x); }
    const pat = PATTERN[sec] || [0, 4], m0 = this.dir ? this.dir.mt : 0, q = this.sync ? this.sync.beat : .36;
    this.music = { g, o, lvl: P[1], rate: P[2], pat, start: Math.round(m0 / q) * q, k: null };
  }
  tick(){
    if(!this.ok) return; const now = this.clock(); if(now == null) return; const ahead = now + .6;   // queue 0.6 s ahead: a frame hitch shorter than that never makes an impact late
    while(this.q && this.qi < this.q.length && this.q[this.qi].m <= ahead){ const c = this.q[this.qi++]; if(c.m < now - .03) continue;   // past (a seek): the director plays it
      this.pre.add(c.key); this.cue(c.name, c.o, this.dir, this.t0 + c.m); }
    const m = this.music; if(!m || !m.rate || !this.sync) return; const g = this.sync.grid;
    if(m.k == null) m.k = Math.ceil((Math.max(now, m.start) - 1e-6) / g);
    for(; m.k * g <= ahead; m.k++){ const step = ((m.k - Math.round(m.start / g)) % 8 + 8) % 8; if(!m.pat.includes(step)) continue;
      const at = this.t0 + m.k * g, acc = step === 0 ? 1 : .7;
      this._tone(at, .35, step === 0 ? 62 : 74, .35 * acc * this.vol(), "sine", 38); this._noise(at, .12, 300, .8, .12 * acc * this.vol(), "lowpass"); }
  }
  close(){ try{ if(this.music) this.music.o.forEach(o => o.stop()); }catch(e){} try{ this.ac && this.ac.close(); }catch(e){} this.ok = false; }
}

/* ---------------------------------------------------------------- play(ctx, done): the cine.bin contract
   ctx = { T3, app, settings, isTouch, buildCharacter, softDot, SEEN, loadBx, loadG3, T3sus, ... } from game.js Qw().
   Returns a handle { end(), t, seek(t), LEN, ready } or null (then game.js calls done() itself). */
const LOAD_CAP = 2.5;   // seconds we wait for anim/eqm before starting (the giants keep streaming in afterwards)
export function lowEnd(ctx){
  try{ const s = ctx.settings || {}; if(s.gfx === "low" || s.quality === "low" || s.lowGfx) return true;
    const n = globalThis.navigator || {}; if((n.deviceMemory && n.deviceMemory <= 3) || (n.hardwareConcurrency && n.hardwareConcurrency <= 4 && ctx.isTouch)) return true;
    const q = new URLSearchParams((globalThis.location && location.search) || ""); if(q.get("introLite") === "1") return true; if(q.get("introLite") === "0") return false;
  }catch(e){} return false;
}
function el(tag, css, parent){ const d = document.createElement(tag); if(css) d.style.cssText = css; if(parent) parent.append(d); return d; }
const BTN = "position:absolute;z-index:3;padding:9px 16px;border-radius:999px;border:1px solid rgba(255,255,255,.35);background:rgba(10,8,16,.55);color:#fff;font:600 14px system-ui,sans-serif;letter-spacing:.04em;cursor:pointer;backdrop-filter:blur(4px)";
export function play(ctx, done){
  const T = Object.assign({}, ctx.T3 || {}, ctx.T3sus || {}, ctx.T3 || {}), D = globalThis.document, W = globalThis;
  const q = (() => { try{ return new URLSearchParams(location.search); }catch(e){ return { get(){ return null; } }; } })();
  const rec = !!q.get("introRec"), lite = lowEnd(ctx), base = (() => { try{ return new URL("intro/", import.meta.url); }catch(e){ return null; } })();
  // ---------------- DOM
  const root = el("div", "position:fixed;inset:0;z-index:90;background:#000;overflow:hidden;opacity:1;touch-action:none;user-select:none");
  root.id = "intro"; root.className = "intro intro2";
  const canvas = el("canvas", "position:absolute;inset:0;width:100%;height:100%;display:block", root);
  const barT = el("div", "position:absolute;left:0;right:0;top:0;height:0;background:#000;z-index:1;transition:height .6s", root), barB = el("div", "position:absolute;left:0;right:0;bottom:0;height:0;background:#000;z-index:1;transition:height .6s", root);
  const flash = el("div", "position:absolute;inset:0;z-index:2;pointer-events:none;opacity:0;background:#fff", root);
  const sub = el("div", "position:absolute;z-index:3;left:50%;bottom:9%;transform:translateX(-50%);max-width:min(86vw,760px);text-align:center;font:600 clamp(15px,2.3vw,22px)/1.35 system-ui,sans-serif;color:#fff;text-shadow:0 2px 6px #000,0 0 2px #000;opacity:0;transition:opacity .25s;pointer-events:none", root);
  sub.id = "introSubs";
  const title = el("div", "position:absolute;z-index:3;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;opacity:0;pointer-events:none;color:#fff;text-align:center;font-family:system-ui,sans-serif", root);
  title.innerHTML = "<div style=\"font:800 clamp(34px,7vw,84px)/1 system-ui,sans-serif;letter-spacing:.06em;text-shadow:0 4px 24px rgba(0,0,0,.8)\">SHINOBI LEGACY</div><div style=\"margin-top:10px;font:600 clamp(14px,2.2vw,22px) system-ui,sans-serif;letter-spacing:.5em;color:#ffcf8a\">REMASTERED</div>";
  const skip = el("button", BTN + ";right:22px;bottom:22px", root); skip.id = "introSkip"; skip.textContent = "Skip \u25B8"; skip.setAttribute("aria-label", "Skip intro (Esc)");
  const snd = el("button", BTN + ";left:22px;bottom:22px;display:none", root); snd.id = "introSound"; snd.textContent = "\uD83D\uDD0A Sound";
  if(rec) skip.style.display = "none";
  (D.querySelector("#ui") || D.body).append(root); D.body.classList.add("introOn");
  // ---------------- renderer
  let R;
  try{ R = new T.WebGLRenderer({ canvas, antialias: !lite, powerPreference: "high-performance", preserveDrawingBuffer: rec }); }
  catch(e){ root.remove(); D.body.classList.remove("introOn"); done && done(); return null; }
  try{ R.outputColorSpace = T.SRGBColorSpace; R.setPixelRatio(Math.min(W.devicePixelRatio || 1, lite ? 1 : 1.5)); if(!lite && R.shadowMap){ R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; } }catch(e){}
  // up55: declared before the Sound pill's state check, which reads `ended` (it threw a ReferenceError when the
  // AudioContext started suspended, i.e. an autoplayed intro with no gesture yet)
  let dir = null, raf = 0, last = 0, ended = false, finished = false, slowFrames = 0, quality = 1;
  const audio = new I2Audio(ctx.settings, base);
  // up55: spoken voices (h_voice.js). null when there is no speechSynthesis or voices are off: then nothing changes.
  let voice = null; const vMode = voiceMode(W);
  const st = () => { snd.style.display = (audio.ok ? audio.running : true) && !(voice && voice.blocked) || ended ? "none" : ""; };
  if(audio.ok){ audio.load(["clang1", "clang2", "boom", "dash", "whoosh", "fire", "crackle"].concat(vMode === "tts" && hasSpeech(W) ? [] : ["dl1b", "dl2b", "dl3b", "dl4b", "dl5b", "dl6b", "dl7b", "dl8b"])); try{ audio.ac.onstatechange = st; }catch(e){} st(); }
  snd.addEventListener("click", e => { e.stopPropagation(); audio.resume(); try{ voice && voice.unlock(); }catch(x){} st(); });
  // ---------------- modules: anim (already booted by game.js), swords, the fox, the Susanoo
  const mods = { anim: W.__slA2 || null, eqm: null, bx: null, sus2: null };
  const pG3 = Promise.resolve().then(() => ctx.loadG3 ? ctx.loadG3() : null).then(g => g && g.loadEqm ? g.loadEqm() : null).then(m => { mods.eqm = m; }).catch(e => console.warn("intro2 swords", e));
  const pBx = Promise.resolve().then(() => ctx.loadBx ? ctx.loadBx() : null).then(m => { mods.bx = m && m.buildBx ? m : null; }).catch(e => console.warn("intro2 fox", e));
  // up46: window.__slSusanoo2 === false turns the remodel off: the giant Susanoo is then the game's original (sux.js)
  const pSus = sus2Off(W) ? Promise.resolve().then(() => ctx.loadSux ? ctx.loadSux() : null).then(m => { mods.sus2 = suxAdapter(m, T); }).catch(e => console.warn("intro2 sux", e))
    : (ctx.loadSus2 ? Promise.resolve().then(() => ctx.loadSus2()) : import(new URL("susanoo2.js" + (() => { try{ return new URL(import.meta.url).search; }catch(e){ return ""; } })(), import.meta.url).href))
    .then(m => { if(m && m.build){ m.setDeps && m.setDeps({ T3: T, softDot: ctx.softDot }); mods.sus2 = m; } }).catch(e => console.warn("intro2 susanoo2", e));
  const wait = s => new Promise(r => setTimeout(r, s * 1000));
  const resize = () => { const w = W.innerWidth || 1280, h = W.innerHeight || 720; try{ R.setSize(w, h, false); }catch(e){} if(dir){ dir.cam.aspect = w / h; dir.cam.updateProjectionMatrix(); const pr = (R.getPixelRatio ? R.getPixelRatio() : 1); for(const k in dir.pools) dir.pools[k].uni.uS.value = h * pr * .5 / Math.tan(dir.cam.fov * D2R / 2); }
    const bar = Math.max(0, (h - w / 2.39) / 2); barT.style.height = barB.style.height = (dir && dir.ui.bars ? Math.min(bar, h * .12) : 0) + "px"; };
  const ui = () => { const u = dir.ui;
    if(u.sub){ const sp = SPEAKERS[u.sub.who] || ["", "#fff"]; if(sub.__t !== u.sub.text){ sub.__t = u.sub.text; sub.innerHTML = ""; const n = el("span", "color:" + sp[1] + ";font-weight:800;margin-right:.5em;letter-spacing:.08em", sub); n.textContent = sp[0]; const tx = el("span", "", sub); tx.textContent = u.sub.text; } sub.style.opacity = ctx.settings && (ctx.settings.introSubs === false || ctx.settings.introSubs === "off") ? "0" : "1"; } else sub.style.opacity = "0";
    flash.style.opacity = String(Math.min(1, u.flash)); flash.style.background = u.flashCol;
    title.style.opacity = u.title && dir.t < (u.titleT1 || 1e9) ? String(Math.min(1, (dir.t - (u.titleT1 - 3.6)) / .8)) : u.title ? String(Math.max(0, 1 - (dir.t - u.titleT1) / .6)) : "0"; };
  const frame = ts => {
    raf = 0; if(finished) return;
    const now2 = ts || (W.performance ? performance.now() : Date.now()); const realDt = last ? Math.min(.1, (now2 - last) / 1000) : 1 / 60; last = now2;
    try{ audio.tick(); const mc = audio.clock(); if(mc != null && Math.abs(mc - dir.mt) < 1.5) dir.advanceTo(mc); else { dir.update(realDt); if(mc != null) audio.t0 = audio.ac.currentTime - dir.mt; } if(dir.wantCompile && R.compile){ dir.wantCompile = false; try{ R.compile(dir.scene, dir.cam); }catch(e){} } R.render(dir.scene, dir.cam); ui(); }catch(e){ console.warn("intro2 frame", e); return end(true); }
    // runtime fallback: sustained slow frames drop resolution, then shadows and half the particles
    if(realDt > .05){ if(++slowFrames > 45 && quality > 0){ quality--; slowFrames = 0; degradeQuality(); } } else slowFrames = Math.max(0, slowFrames - 1);
    if(dir.done) return end(false);
    raf = requestAnimationFrame(frame);
  };
  const degradeQuality = () => { try{ R.setPixelRatio(.75); if(R.shadowMap) R.shadowMap.enabled = false; dir.world.sun.castShadow = false; for(const k in dir.pools) dir.pools[k].cap = .5; resize(); dir.degradedQ = true; }catch(e){} };
  const start = () => {
    if(ended) return;
    const prof = lite ? "lite" : "full";
    try{ dir = new Director({ R: Rg, pre, T, buildCharacter: ctx.buildCharacter, anim: mods.anim || W.__slA2 || null, eqm: mods.eqm, bx: mods.bx, sus2: mods.sus2, softDot: ctx.softDot, lite, audio, profile: prof });
      dir.modsLate = mods; }
    catch(e){ console.warn("intro2 init", e); return end(true); }
    // modules that arrive late are picked up before the scene that needs them
    pBx.then(() => { if(dir && !dir.d.bx && mods.bx) dir.d.bx = mods.bx; }); pSus.then(() => { if(dir && !dir.d.sus2 && mods.sus2) dir.d.sus2 = mods.sus2; });
    pG3.then(() => { if(dir && !dir.d.eqm && mods.eqm) for(const a of ACTORS){ const A = dir.actors[a]; dir.d.eqm = mods.eqm; try{ mods.eqm.attach(A.model, { id: A.wid }, A.wid); }catch(e){} } });
    resize(); handle.LEN = dir.C.realDur; audio.begin(dir);
    if(rec){ W.__intro2 = { dir, LEN: dir.C.realDur, go(t){ while(dir.t < t && !dir.done) dir.update(1 / 30); }, frame(dt){ dir.update(dt || 1 / 30); R.render(dir.scene, dir.cam); ui(); return canvas.toDataURL ? canvas.toDataURL("image/jpeg", .9) : null; } }; return; }
    const at = parseFloat(q.get("introAt")); if(at > 0) while(dir.t < at && !dir.done) dir.update(1 / 30);
    // up55: voice every subtitle from here on (after any introAt seek, so a seek doesn't speak 20 lines at once)
    voice = IntroVoice.create({ W, settings: ctx.settings, audio, dir, mode: vMode, onBlocked: st });
    if(voice){ const say0 = dir._say; dir._say = function(e){ say0.call(this, e); if(voice) voice.say(e); }; handle.voice = voice; }
    raf = requestAnimationFrame(frame);
  };
  // heavy first-frame work is split into separate tasks while the swords load: terrain, props, one fighter each
  const Rg = new Registry(), pre = {}, tick = () => new Promise(r => setTimeout(r, 0));
  const prebuild = async () => { try{
    await tick(); if(ended) return; const hf = terrainHeights(T, Rg, lite);
    await tick(); if(ended) return; const tw = buildTerrain(T, Rg, lite, hf);
    await tick(); if(ended) return; pre.world = buildProps(T, Rg, lite, ctx.softDot, tw);
    for(const a of ACTORS){ await tick(); if(ended) return; try{ pre[a] = ctx.buildCharacter(LOOKS[a].ap, { outline: !lite }); }catch(e){ console.warn("intro2 fighter", e); } }
    await tick(); // the director is set up in its own task, not tacked onto the last fighter build
  }catch(e){ console.warn("intro2 prebuild", e); } };
  const ready = Promise.all([prebuild(), Promise.race([Promise.all([pG3]), wait(LOAD_CAP)])]).then(start);
  // ---------------- end / skip: same hand-off as the old intro
  function reveal(fade){
    try{ sessionStorage.setItem(ctx.SEEN, "1"); }catch(e){}
    D.body.classList.remove("introOn"); if(ctx.app) ctx.app.introActive = false;
    const m = D.querySelector("#mainMenu"); if(m){ m.classList.remove("reveal"); void m.offsetWidth; m.classList.add("reveal"); }
    root.style.transition = "opacity " + fade + "s ease"; root.style.opacity = "0"; root.style.pointerEvents = "none"; skip.style.display = snd.style.display = "none";
  }
  function end(skipped){
    if(ended) return; ended = true; const fade = skipped ? .7 : .9;
    try{ voice && voice.stop(); }catch(e){}   // up55: speech stops the moment the intro ends or is skipped
    reveal(fade);
    if(audio.music) try{ const g = audio.music.g.gain, t = audio.ac.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + .6); }catch(e){}
    // keep animating under the fade (no frozen frame), then dispose everything and hand back to game.js
    if(dir && !raf && !finished){ const run = ts => { raf = 0; if(finished) return; const n = ts || performance.now(); const dt = last ? Math.min(.05, (n - last) / 1000) : .016; last = n; try{ if(!dir.done) dir.update(dt); R.render(dir.scene, dir.cam); }catch(e){} raf = requestAnimationFrame(run); }; raf = requestAnimationFrame(run); }
    setTimeout(() => { dispose(); done && done(); }, fade * 1000 + 120);
  }
  function dispose(){
    if(finished) return; finished = true; if(!dir) try{ Rg.dispose(); for(const a of ACTORS) if(pre[a]) pre[a].root.traverse(o => o.geometry && !(o.geometry.userData && o.geometry.userData.shared) && o.geometry.dispose()); }catch(e){} cancelAnimationFrame(raf); raf = 0;
    removeEventListener("keydown", onKey); removeEventListener("resize", resize);
    try{ voice && voice.stop(); }catch(e){} voice = null;
    try{ audio.close(); }catch(e){}
    try{ dir && dir.dispose(); }catch(e){ console.warn("intro2 dispose", e); }
    try{ R.dispose(); }catch(e){} try{ R.forceContextLoss(); }catch(e){}
    root.remove(); if(W.__intro2) try{ delete W.__intro2; }catch(e){}
    handle.disposed = true; dir = null;
  }
  const onKey = e => { if(e.repeat || e.altKey || e.ctrlKey || e.metaKey) return; if(["Shift", "Control", "Alt", "Meta", "Tab"].includes(e.key)) return; end(true); };
  if(!rec){ addEventListener("keydown", onKey); skip.addEventListener("click", e => { e.stopPropagation(); end(true); }); root.addEventListener("pointerdown", e => { if(e.target === snd || e.target === skip) return; end(true); }); }
  addEventListener("resize", resize);
  if(ctx.app) ctx.app.introActive = true;
  const handle = { end: () => end(true), get t(){ return dir ? dir.t : 0; }, seek(t){ if(dir) while(dir.t < t && !dir.done) dir.update(1 / 30); }, LEN: compile(lite ? "lite" : "full").realDur, ready, get dir(){ return dir; }, disposed: false, version: VERSION };
  return handle;
}
/* ---------------------------------------------------------------- disposal: back to the state before the intro */
Director.prototype.dispose = function(){
  const S = this.scene;
  for(const a of ACTORS){ const A = this.actors[a], m = A.model, u = m.root.userData;
    if(A.stash) u.eqw = A.stash;
    if(this.d.eqm && u.eqw) for(const id of Object.keys(u.eqw)) try{ this.d.eqm.detach(m, id); }catch(e){}
    for(const s of this.fx.eyes[a] || []) s.parent && s.parent.remove(s);
    m.root.traverse(o => { if(o.geometry && !(o.geometry.userData && o.geometry.userData.shared)) try{ o.geometry.dispose(); }catch(e){} });
    S.remove(m.root); }
  if(this.fox){ try{ this.fox.f.dispose ? this.fox.f.dispose() : this.fox.root.traverse(o => o.geometry && o.geometry.dispose()); }catch(e){} S.remove(this.fox.root); this.fox = null; }
  if(this.sus){ try{ this.sus.dispose(); }catch(e){} this.sus = null; }
  for(const sp of this.glowSprites) sp.parent && sp.parent.remove(sp);
  this.R.dispose();
  while(S.children.length) S.remove(S.children[0]);
  this._pend = []; this.fx.emit = []; this.cues.length = Math.min(this.cues.length, 100000); this.disposed = true;
};

/* ---------------------------------------------------------------- spoken voices (up55): Web Speech API
   Every dialogue line is spoken with the device's built-in text-to-speech (speechSynthesis) the moment its
   subtitle appears (Director._say), so the voice follows the existing talk schedule and the 167 BPM grid.
   Rules:
   - speak() never blocks: it is fire-and-forget. A line still talking when the next one is due is cancelled.
     The rate is raised (up to RATE_MAX x the character's own rate) so a line fits the gap to the next one.
   - The 8 lines that have a recording (dl1b..dl8b) keep the recording when it decoded and the audio clock runs;
     the speech only covers the other lines (and every line when the recordings can't play).
     window.__slIntroVoices = "tts" speaks all 40 lines with speech and never plays those recordings.
   - Off: window.__slIntroVoices === false, Settings > Intro voices = Off, Sound muted, or no speechSynthesis
     (then the intro runs exactly as before).
   - Voices load asynchronously (Chrome returns [] on the first getVoices()): profiles are re-picked on
     voiceschanged. Each brother gets his own voice when the device has several English ones; with one voice,
     pitch and rate keep them apart.
   - iOS / Chrome block speech until the page has had a user gesture. A blocked line ("not-allowed", or no
     onstart at all) shows the Sound pill; tapping it unlocks speech (an empty utterance inside the gesture)
     and continues with the line on screen.
   - Skip, the natural end, dispose and page hide all call speechSynthesis.cancel(). */
export const VOICE_PROFILES = {
  // Crimson: the younger brother, the hero. Brighter, quicker, US English first.
  c: { name: "Crimson", lang: "en-US", pitch: 1.18, rate: 1.06,
       prefer: ["Aaron", "Alex", "Google US English Male", "Microsoft Guy", "Microsoft Andrew", "Microsoft Christopher", "Microsoft Eric", "Microsoft Mark", "Tom", "Evan", "Nathan", "Fred", "Reed", "Eddy", "Rocko"] },
  // Violet: the older brother, cold and certain. Deep, slow, UK English first.
  v: { name: "Violet", lang: "en-GB", pitch: .72, rate: .9,
       prefer: ["Daniel", "Google UK English Male", "Arthur", "Microsoft Ryan", "Microsoft Thomas", "Microsoft George", "Microsoft David", "Oliver", "Rishi", "Gordon", "Lee", "Ralph", "Grandpa"] }
};
const MALE = /\b(male|man|guy|aaron|alex|arthur|daniel|david|fred|george|gordon|lee|mark|oliver|ralph|reed|rishi|ryan|thomas|tom|evan|nathan|eddy|rocko|andrew|christopher|eric|james|brian|grandpa)\b/i;
const FEMALE = /\b(female|woman|samantha|victoria|karen|moira|tessa|fiona|zira|susan|hazel|allison|ava|serena|kate|veena|catherine|libby|sonia|jenny|aria|michelle|nicky|kathy|vicki|princess|sandy|shelley|flo|grandma|martha|zoe|siri)\b/i;
export const RATE_MAX = 1.45;           // a line may be sped up to 1.45x the character's rate to fit its window
const RATE_CAP = 1.7, PITCH_CAP = 2;
/* rough length of a spoken line at rate 1 (seconds): about 14.5 characters a second plus a short pause per clause */
export const speechLen = (text, rate = 1) => (.2 + String(text).length / 14.5 + (String(text).match(/[,.!?;:\u2026]+(?=\s)/g) || []).length * .12) / Math.max(.1, rate);
/* the text the engine reads: no ellipses or curly quotes, ALL-CAPS shouts in normal case so nothing is spelled out */
export function speechText(t){
  return String(t).replace(/\u2026/g, ", ").replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, "\"")
    .replace(/\b([A-Z]{2,})\b/g, w => w[0] + w.slice(1).toLowerCase()).replace(/^[\s,]+/, "").replace(/\s+,/g, ",").replace(/\s{2,}/g, " ").trim();
}
export function voiceVol(s){ s = s || {}; if(s.muted === true || s.muted === "on") return 0;
  const n = (x, d) => { x = x == null ? d : +x; if(!isFinite(x)) x = d; return x > 1 ? x / 100 : x; };
  return Math.max(0, Math.min(1, n(s.master, 1) * n(s.sfx, 1))); }
export function hasSpeech(Wn = globalThis){ try{ return !!(Wn.speechSynthesis && typeof Wn.speechSynthesis.speak === "function" && typeof Wn.SpeechSynthesisUtterance === "function"); }catch(e){ return false; } }
export const voiceMode = (Wn = globalThis) => { const f = Wn.__slIntroVoices; return f === false || f === "off" ? "off" : f === "tts" ? "tts" : "on"; };
/* pick one voice per character from what the device has. Fallback order per character: its preferred names,
   then a male-sounding voice in its own lang, then any voice in its lang, then any en-*, then the default voice.
   The second character avoids the first one's voice whenever another English voice exists. */
export function pickVoices(list, P = VOICE_PROFILES){
  const en = (list || []).filter(v => v && /^en([-_]|$)/i.test(v.lang || ""));
  const score = (v, p) => { let s = 0; const nm = v.name || "";
    const i = p.prefer.findIndex(x => nm.toLowerCase().includes(x.toLowerCase())); if(i >= 0) s += 100 - i * 2;
    const L = (v.lang || "").replace("_", "-").toLowerCase(); if(L === p.lang.toLowerCase()) s += 20; else if(L.startsWith("en")) s += 10;
    if(MALE.test(nm)) s += 15; if(FEMALE.test(nm)) s -= 25; if(v.localService) s += 3; if(/novelty|bells|bubbles|whisper|boing|bad news|good news|cellos|organ|trinoids|zarvox|jester|superstar|wobble/i.test(nm)) s -= 60;
    return s; };
  const best = (p, avoid) => { let b = null, bs = -1e9; for(const v of en){ if(avoid && v === avoid) continue; const s = score(v, p); if(s > bs){ bs = s; b = v; } } return b; };
  const out = {}; const keys = Object.keys(P);
  for(const k of keys) out[k] = best(P[k], null);
  // distinct voices when possible: the character whose best voice is a weaker fit takes its next best
  if(keys.length === 2 && out[keys[0]] && out[keys[0]] === out[keys[1]] && en.length > 1){
    const [a, b] = keys, alt = { [a]: best(P[a], out[b]), [b]: best(P[b], out[a]) };
    const lossA = score(out[a], P[a]) - (alt[a] ? score(alt[a], P[a]) : -1e9), lossB = score(out[b], P[b]) - (alt[b] ? score(alt[b], P[b]) : -1e9);
    if(lossA < lossB) out[a] = alt[a]; else out[b] = alt[b]; }
  if(!en.length){ const d = (list || []).find(v => v && v.default) || null; for(const k of keys) out[k] = d && /^en/i.test(d.lang || "") ? d : null; }
  return out;
}
export class IntroVoice {
  constructor(o = {}){
    const Wn = this.W = o.W || globalThis; this.ss = Wn.speechSynthesis; this.U = Wn.SpeechSynthesisUtterance;
    this.settings = o.settings || {}; this.audio = o.audio || null; this.dir = o.dir || null; this.mode = o.mode || voiceMode(Wn);
    this.onBlocked = o.onBlocked || null; this.cur = null; this.stopped = false; this.blocked = false; this.everStarted = false; this.unlocked = false;
    this.spoken = []; this.voices = {}; this.lastVoices = 0; this.errors = 0;
    this._vc = () => this.loadVoices(); this._hide = () => this.cancel(); this._vis = () => { const d = this.W.document; if(d && d.visibilityState === "hidden") this.cancel(); };
    try{ if(this.ss.addEventListener) this.ss.addEventListener("voiceschanged", this._vc); else { this._prevVc = this.ss.onvoiceschanged; this.ss.onvoiceschanged = this._vc; } }catch(e){}
    try{ Wn.addEventListener && Wn.addEventListener("pagehide", this._hide); }catch(e){}
    try{ Wn.document && Wn.document.addEventListener && Wn.document.addEventListener("visibilitychange", this._vis); }catch(e){}
    this.loadVoices();
    try{ this.ss.cancel(); }catch(e){}   // nothing left over from another page / an earlier intro
  }
  static create(o = {}){ const Wn = o.W || globalThis; if(!hasSpeech(Wn) || voiceMode(Wn) === "off") return null; try{ return new IntroVoice(o); }catch(e){ return null; } }
  loadVoices(){ let L = []; try{ L = this.ss.getVoices() || []; }catch(e){} this.lastVoices = L.length; this.voices = pickVoices(L); return this.voices; }
  enabled(){ const s = this.settings || {}; return !this.stopped && voiceMode(this.W) !== "off" && s.introVoices !== "off" && s.introVoices !== false && voiceVol(s) > 0; }
  /* does this line's recording play instead (decoded buffer, running audio clock, not forced to speech)? */
  recorded(e){ const a = this.audio; return !!(e.id && this.mode !== "tts" && a && a.ok && a.buf && a.buf[e.id] && a.running); }
  profileOf(e){ return VOICE_PROFILES[e.who] || VOICE_PROFILES.c; }
  /* seconds this line has before the next line starts (music seconds of the talk schedule) */
  windowOf(e){ const d = this.dir, now = d ? d.mt : e.m || 0, T = d && d.C && d.C.talk || [];
    let nx = null, i = T.indexOf(e); if(i >= 0) nx = T[i + 1] || null; else nx = T.find(x => x.m > (e.m || now) + 1e-6) || null;
    const end = d && d.C && d.C.sync ? d.C.sync.dur : now + (e.md || e.d || 2) + 1;
    return Math.max(.4, (nx ? nx.m : Math.min(end, now + (e.md || e.d || 2) + 1.2)) - now - .08); }
  plan(e, win){ const p = this.profileOf(e), shout = /!\s*$/.test(e.text || "");
    const text = speechText(e.text || ""); let rate = p.rate * (shout ? 1.04 : 1);
    const need = speechLen(text, rate); if(win != null && need > win) rate = Math.min(p.rate * RATE_MAX, rate * need / win);
    return { text, rate: Math.min(RATE_CAP, rate), pitch: Math.min(PITCH_CAP, p.pitch + (shout ? .06 : 0)), voice: this.voices[e.who] || null, lang: (this.voices[e.who] && this.voices[e.who].lang) || p.lang, who: e.who, name: p.name, fits: win == null || speechLen(text, Math.min(RATE_CAP, rate)) <= win + 1e-9 }; }
  /* called by the director the frame a subtitle appears */
  say(e){
    try{
      if(!e || e.drop) return;
      if(this.cur && !this.cur.started && !this.everStarted && this.dir && this.dir.mt - this.cur.mt0 > 1.2) this._block();   // iOS: no error, it just never starts
      if(!this.enabled()){ this.cancel(); return; }
      if(this.recorded(e)){ this.cancel(); this.spoken.push({ e, recorded: true }); return; }
      this.speak(e, this.windowOf(e));
    }catch(err){ this.errors++; }
  }
  speak(e, win){
    const pl = this.plan(e, win); if(!pl.text) return null;
    if(!this.voices[e.who] && this.lastVoices === 0) this.loadVoices();
    const u = new this.U(pl.text); u.lang = pl.lang; if(pl.voice) u.voice = pl.voice; u.pitch = pl.pitch; u.rate = pl.rate; u.volume = voiceVol(this.settings);
    const rec = { e, u, plan: pl, win, mt0: this.dir ? this.dir.mt : 0, started: false, ended: false };
    u.onstart = () => { rec.started = true; this.everStarted = true; this.blocked = false; if(this.cur === rec && !this.stopped) this.duck(true); };
    u.onend = () => { rec.ended = true; if(this.cur === rec){ this.duck(false); } };
    u.onerror = ev => { rec.ended = true; const er = ev && ev.error; if(er === "not-allowed") this._block(); if(this.cur === rec) this.duck(false); };
    this.cancel(); this.cur = rec;
    try{ if(this.ss.paused) this.ss.resume(); }catch(x){}
    try{ this.ss.speak(u); }catch(x){ this.errors++; }
    this.spoken.push(rec); return rec;
  }
  _block(){ if(this.blocked || this.unlocked && this.everStarted) return; this.blocked = true; try{ this.onBlocked && this.onBlocked(); }catch(e){} }
  /* inside a user gesture (the Sound pill): unlock speech, then voice the line that is on screen now */
  unlock(){
    if(this.stopped) return; this.unlocked = true;
    const c = this.cur, d = this.dir; this.blocked = false;
    // the speak() call itself has to happen inside the gesture: the line on screen if there is one, else an empty one
    if(c && !c.started && d && d.ui && d.ui.sub && d.ui.sub.text === c.e.text && this.enabled()){ const rem = this.windowOf(c.e); if(rem > .5){ this.speak(c.e, rem); return; } }
    try{ this.ss.cancel(); const z = new this.U(" "); z.volume = 0; this.ss.speak(z); }catch(e){}
  }
  duck(on){ const a = this.audio, m = a && a.music; if(!a || !a.ok || !m || m.lvl == null || this.stopped && on) return;
    try{ const g = m.g.gain, t = a.ac.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(m.lvl * (on ? .55 : 1), t + (on ? .12 : .45)); m.ducked = !!on; }catch(e){} }
  cancel(){ try{ this.ss.cancel(); }catch(e){} }
  /* skip / end / dispose: silence now and drop every listener */
  stop(){
    if(this.stopped) return; this.stopped = true; this.cancel(); this.cur = null;
    try{ if(this.ss.removeEventListener) this.ss.removeEventListener("voiceschanged", this._vc); else if(this.ss.onvoiceschanged === this._vc) this.ss.onvoiceschanged = this._prevVc || null; }catch(e){}
    try{ this.W.removeEventListener && this.W.removeEventListener("pagehide", this._hide); }catch(e){}
    try{ this.W.document && this.W.document.removeEventListener && this.W.document.removeEventListener("visibilitychange", this._vis); }catch(e){}
  }
}
