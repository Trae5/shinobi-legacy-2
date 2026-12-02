/* up142: the cinematic's score and sound, composed in code with WebAudio. No audio files, no voices.
   ONE AudioContext for the whole module: a new intro142 run stops and closes the previous one first, so a replay
   (or a double-tapped Replay button) can never stack two scores. stopAll() silences everything at once on skip/end;
   close() frees the context. Volume follows Settings (muted / master / music / sfx). */
let ACTIVE = null;                       // the one live Score (module-wide)
export function activeScore(){ return ACTIVE; }
export function contextsOpen(){ return ACTIVE && ACTIVE.ac && ACTIVE.ac.state !== "closed" ? 1 : 0; }

/* chords for each music section: root Hz + intervals (semitones). D minor / modal colours, no borrowed melodies. */
const SECTIONS = {
  dawn:    { root: 146.8, chord: [0, 7, 12, 15], pad: .05, str: .03, drum: null, bpm: 60 },
  village: { root: 174.6, chord: [0, 4, 7, 11], pad: .05, str: .04, drum: "soft", bpm: 84, flute: [12, 14, 16, 19, 16, 14] },
  train:   { root: 164.8, chord: [0, 3, 7, 10], pad: .045, str: .045, drum: "march", bpm: 96, flute: [12, 15, 17, 19, 17] },
  rift:    { root: 138.6, chord: [0, 3, 8, 12], pad: .055, str: .05, drum: null, bpm: 60 },
  storm:   { root: 110.0, chord: [0, 3, 7, 13], pad: .06, str: .06, drum: "taiko", bpm: 108 },
  dread:   { root: 73.4,  chord: [0, 1, 6, 12], pad: .07, str: .03, drum: null, bpm: 50 },
  clash:   { root: 98.0,  chord: [0, 3, 7, 10], pad: .07, str: .07, drum: "war", bpm: 132 },
  anthem:  { root: 130.8, chord: [0, 7, 12, 16, 19], pad: .07, str: .08, drum: "anthem", bpm: 72 }
};
const DRUMS = { soft: [0, 6], march: [0, 3, 4, 6], taiko: [0, 3, 4, 7], war: [0, 2, 3, 4, 6, 7], anthem: [0, 4] };
export const SECTION_NAMES = Object.keys(SECTIONS);

export class Score {
  constructor(settings, W = globalThis){
    this.s = settings || {}; this.ok = false; this.nodes = new Set(); this.music = null; this.bedNode = null; this.stopped = false;
    if(ACTIVE && ACTIVE !== this) try{ ACTIVE.close(); }catch(e){}       // never two contexts
    ACTIVE = this;
    try{ const AC = W.AudioContext || W.webkitAudioContext; if(!AC) return;
      this.ac = new AC(); this.out = this.ac.createGain(); this.out.gain.value = this.vol(); this.out.connect(this.ac.destination);
      this.comp = this.ac.createDynamicsCompressor ? this.ac.createDynamicsCompressor() : null; if(this.comp){ this.comp.connect(this.out); this.bus = this.comp; } else this.bus = this.out;
      // a short synthetic room: two feedback delays give the strings and drums some hall without a convolver file
      this.rev = this.ac.createGain(); this.rev.gain.value = .22;
      for(const [dt, fb] of [[.083, .45], [.131, .4]]){ const d = this.ac.createDelay(1), g = this.ac.createGain(), f = this.ac.createBiquadFilter(); d.delayTime.value = dt; g.gain.value = fb; f.type = "lowpass"; f.frequency.value = 2400; this.rev.connect(d); d.connect(f); f.connect(g); g.connect(d); f.connect(this.bus); }
      const n = this.ac.sampleRate * 2, b = this.ac.createBuffer(1, n, this.ac.sampleRate), dd = b.getChannelData(0); let r = 11; for(let i = 0; i < n; i++){ r = r * 16807 % 2147483647; dd[i] = r / 1073741823.5 - 1; } this.noise = b;
      this.ok = true; } catch(e){ this.ok = false; }
  }
  vol(){ const s = this.s; if(s.muted) return 0; const p = v => v == null ? 1 : (+v > 1 ? +v / 100 : +v); return Math.max(0, Math.min(1, p(s.master) * Math.max(p(s.music), p(s.sfx)))) * .85; }
  get running(){ return !!(this.ok && this.ac && this.ac.state === "running"); }
  resume(){ try{ return this.ok && this.ac.resume(); }catch(e){} }
  now(){ return this.ac ? this.ac.currentTime : 0; }
  _track(n, until){ this.nodes.add(n); try{ n.onended = () => this.nodes.delete(n); }catch(e){} return n; }
  _env(g, t, a, peak, d, rel = "exp"){ g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); if(rel === "exp") g.gain.exponentialRampToValueAtTime(.0004, t + a + d); else g.gain.linearRampToValueAtTime(0, t + a + d); }
  _osc(t, d, f, peak, type = "sine", f2, a = .005, dest){ const o = this.ac.createOscillator(), g = this.ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if(f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); o.connect(g); g.connect(dest || this.bus); this._env(g, t, a, peak, d); o.start(t); o.stop(t + a + d + .05); this._track(o); return o; }
  _noise(t, d, f, q, peak, type = "bandpass", f2, a = .004, dest){ const s = this.ac.createBufferSource(), fl = this.ac.createBiquadFilter(), g = this.ac.createGain(); s.buffer = this.noise; s.loop = d > 1.9; fl.type = type; fl.frequency.setValueAtTime(f, t); if(f2) fl.frequency.exponentialRampToValueAtTime(f2, t + d); fl.Q.value = q; s.connect(fl); fl.connect(g); g.connect(dest || this.bus); this._env(g, t, a, peak, d); s.start(t, Math.random()); s.stop(t + a + d + .05); this._track(s); return s; }

  /* ---- music: a section = sustained pad + bowed strings (slow-attack detuned saws) + a drum loop + an optional flute line */
  setMusic(sec, at){
    if(!this.ok || this.stopped) return; const t = at || this.now() + .01; this._fadeMusic(t, 1.1);
    const S = SECTIONS[sec]; if(!S) return;
    const g = this.ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + (sec === "anthem" ? .4 : 1.4)); g.connect(this.bus); g.connect(this.rev);
    const osc = [], lp = this.ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.setValueAtTime(sec === "dread" ? 380 : 900, t); lp.Q.value = .7; lp.connect(g);
    if(sec === "anthem") lp.frequency.linearRampToValueAtTime(2600, t + 6);
    for(const st of S.chord){ const f = S.root * Math.pow(2, st / 12);
      for(const det of [-6, 5]){ const o = this.ac.createOscillator(), og = this.ac.createGain(); o.type = "sawtooth"; o.frequency.value = f; o.detune.value = det; og.gain.value = S.str / S.chord.length; o.connect(og); og.connect(lp); o.start(t); osc.push(o); this._track(o); }
      const p = this.ac.createOscillator(), pg = this.ac.createGain(); p.type = "triangle"; p.frequency.value = f / 2; pg.gain.value = S.pad / S.chord.length; p.connect(pg); pg.connect(g); p.start(t); osc.push(p); this._track(p); }
    // slow bow swell on the strings
    const lfo = this.ac.createOscillator(), lg = this.ac.createGain(); lfo.frequency.value = .18; lg.gain.value = 260; lfo.connect(lg); lg.connect(lp.frequency); lfo.start(t); osc.push(lfo); this._track(lfo);
    this.music = { sec, g, osc, t0: t, S, next: t, step: 0, mel: 0 };
  }
  _fadeMusic(t, d){ const m = this.music; if(!m) return; try{ m.g.gain.cancelScheduledValues(t); m.g.gain.setValueAtTime(m.g.gain.value, t); m.g.gain.linearRampToValueAtTime(0, t + d); for(const o of m.osc) o.stop(t + d + .05); }catch(e){} this.music = null; }
  /* schedules the drum/flute steps a little ahead on the audio clock (called every frame) */
  tick(){
    if(!this.running || this.stopped) return; const m = this.music; if(!m) return; const ahead = this.now() + .25, step = 60 / m.S.bpm / 2;
    while(m.next < ahead){ const t = Math.max(m.next, this.now()), i = m.step % 8, pat = DRUMS[m.S.drum];
      if(pat && pat.includes(i)) this.taiko(t, i === 0 ? 1 : .65, m.S.drum === "soft" ? .45 : 1);
      if(m.S.drum === "war" && i % 2 === 1) this._noise(t, .05, 6000, 1, .05, "highpass");
      if(m.S.flute && i % 4 === 0){ const st = m.S.flute[m.mel++ % m.S.flute.length]; this.flute(t, step * 3.6, m.S.root * Math.pow(2, st / 12)); }
      m.next += step; m.step++; }
  }
  taiko(t, v, k = 1){ this._osc(t, .5, 92, .5 * v * k, "sine", 42); this._noise(t, .18, 420, .9, .18 * v * k, "lowpass"); }
  flute(t, d, f){ const o = this.ac.createOscillator(), g = this.ac.createGain(), vib = this.ac.createOscillator(), vg = this.ac.createGain(); o.type = "sine"; o.frequency.value = f; vib.frequency.value = 5.2; vg.gain.value = f * .006; vib.connect(vg); vg.connect(o.frequency);
    o.connect(g); g.connect(this.bus); g.connect(this.rev); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.045, t + .12); g.gain.linearRampToValueAtTime(.03, t + d * .7); g.gain.linearRampToValueAtTime(0, t + d);
    o.start(t); vib.start(t); o.stop(t + d + .05); vib.stop(t + d + .05); this._track(o); this._track(vib); this._noise(t, .08, 2400, 2, .015); }

  /* ---- ambience beds: wind (gusting filtered noise), village (murmur + wood + far bell), night (crickets), storm (rain + rumble), embers */
  setBed(bed, v = .5, at){
    if(!this.ok || this.stopped) return; const t = at || this.now() + .01;
    if(this.bedNode){ const b = this.bedNode; try{ b.g.gain.cancelScheduledValues(t); b.g.gain.setValueAtTime(b.g.gain.value, t); b.g.gain.linearRampToValueAtTime(0, t + 1.5); for(const s of b.src) s.stop(t + 1.6); }catch(e){} this.bedNode = null; }
    if(bed === "none") return;
    const g = this.ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * .5, t + 2); g.connect(this.bus); const src = [];
    const loopNoise = (type, f, q, lvl, lfoHz, lfoAmt) => { const s = this.ac.createBufferSource(), fl = this.ac.createBiquadFilter(), sg = this.ac.createGain(); s.buffer = this.noise; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; sg.gain.value = lvl; s.connect(fl); fl.connect(sg); sg.connect(g); s.start(t, Math.random()); src.push(s); this._track(s);
      if(lfoHz){ const l = this.ac.createOscillator(), lg = this.ac.createGain(); l.frequency.value = lfoHz; lg.gain.value = lfoAmt; l.connect(lg); lg.connect(fl.frequency); l.start(t); src.push(l); this._track(l); } };
    if(bed === "wind" || bed === "storm" || bed === "village") loopNoise("bandpass", 520, .6, bed === "village" ? .25 : .7, .13, 300);
    if(bed === "village") loopNoise("bandpass", 900, 1.4, .18, .4, 120);           // distant crowd murmur
    if(bed === "night") { loopNoise("lowpass", 300, .5, .35, .1, 80); loopNoise("bandpass", 4600, 18, .12, 7.5, 900); }   // crickets
    if(bed === "storm") { loopNoise("highpass", 3000, .5, .25, 0, 0); loopNoise("lowpass", 120, .7, .8, .07, 40); }        // rain + rumble
    if(bed === "embers") loopNoise("bandpass", 2600, 3, .12, 3.3, 1200);
    this.bedNode = { bed, g, src };
  }

  /* ---- one-shot sounds */
  cue(c, at){
    if(!this.ok || this.stopped) return; const t = Math.max(this.now() + .005, at || 0), v = c.v == null ? 1 : c.v;
    this.out.gain.value = this.vol();
    switch(c.k){
      case "music": this.setMusic(c.sec, t); break;
      case "bed": this.setBed(c.bed, c.v, t); break;
      case "whoosh": this._noise(t, .7, 300, .8, .35, "bandpass", 2400, .2); break;
      case "hit": this._osc(t, 1.4, 70, .8 * v, "sine", 30); this._noise(t, 1.2, 1800, .6, .45 * v, "lowpass", 120); break;
      case "titleHit": this.taiko(t, v); this._osc(t, 2.2, 293.7, .05, "triangle", null, .01, this.rev); break;
      case "clang": case "clangHeavy": { const b = c.k === "clang" ? 880 : 620; for(const [k, d] of [[1, .7], [2.76, .5], [5.4, .3], [8.9, .18]]) this._osc(t, d, b * k, .1 * v, "triangle", null, .002, this.rev); this._noise(t, .12, 4200, 1.2, .45 * v); if(c.k === "clangHeavy") this.taiko(t, 1.2); break; }
      case "mega": this._osc(t, 3, 48, 1, "sine", 22); this._noise(t, 3.5, 2400, .5, .8, "lowpass", 60); this._osc(t, 2.5, 220, .1, "sawtooth", 55, .01, this.rev); break;
      case "boom": this._osc(t, 2.6, 55, .9 * v, "sine", 26); this._noise(t, 2.8, 900, .6, .4 * v, "lowpass", 70); break;
      case "riser": { const d = c.d || 3; this._noise(t, d, 300, 2, .25, "bandpass", 5200, d * .9); this._osc(t, d, 110, .08, "sawtooth", 440, d * .9); break; }
      case "heart": for(let i = 0; i < (c.n || 4); i++){ const tt = t + i * (c.gap || 1); this._osc(tt, .16, 58, .7, "sine", 38); this._osc(tt + .22, .14, 54, .45, "sine", 36); } break;
      case "eye": this._osc(t, 1.4, 1900, .06, "sine", 700, .3, this.rev); this._noise(t, 1.2, 5200, 8, .05, "bandpass", 1800, .3); break;
      case "growl": this._osc(t, 3, 46, .45, "sawtooth", 38, .8); this._noise(t, 3.2, 180, 1.2, .5, "lowpass", 90, .8); break;
      case "thock": this._osc(t, .09, 320, .25, "square", 180); this._noise(t, .05, 1400, 2, .2); break;
      case "bell": for(const [k, d] of [[1, 3.2], [2.0, 2.4], [2.9, 1.6]]) this._osc(t, d, 392 * k, .035, "sine", null, .003, this.rev); break;
      case "chime": for(let i = 0; i < 4; i++) this._osc(t + i * .11, 2, 523.3 * Math.pow(2, [0, 7, 12, 16][i] / 12), .04, "sine", null, .003, this.rev); break;
      case "thunder": this._noise(t, 3.4, 260, .5, .55, "lowpass", 50, .05); this._osc(t, 2.6, 40, .35, "sine", 25, .1); break;
    }
  }
  /* skip / end: everything silent now (a short ramp so nothing clicks), no further scheduling */
  stopAll(fade = .25){
    if(!this.ok) return; this.stopped = true; const t = this.now();
    try{ this.out.gain.cancelScheduledValues(t); this.out.gain.setValueAtTime(this.out.gain.value, t); this.out.gain.linearRampToValueAtTime(0, t + fade); }catch(e){}
    for(const n of this.nodes) try{ n.stop(t + fade + .02); }catch(e){}
    this.music = null; this.bedNode = null;
  }
  close(){
    if(!this.ac) { if(ACTIVE === this) ACTIVE = null; return; }
    try{ if(!this.stopped) this.stopAll(.01); }catch(e){} this.nodes.clear();
    try{ this.ac.close(); }catch(e){} this.ok = false; if(ACTIVE === this) ACTIVE = null;
  }
}
