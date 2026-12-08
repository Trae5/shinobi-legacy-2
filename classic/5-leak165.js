// up165: GPU/JS geometry leak guard for Shinobi Legacy: Remastered.
//  Objects taken out of the game scene (killed enemies, rebuilt village pieces after travel, ...) were removed with
//  scene.remove() but their geometries were never disposed, so three.js kept every one (its geometry map holds them
//  and their GPU buffers): ~20 per enemy killed and ~65 per village visit, for the whole session.
//  This wraps the game scene's own remove() (instance only, the prototype is untouched). A removed object waits
//  30 s; if it is still out of every scene by then, its geometries are disposed, except any geometry, or any
//  attribute, that something still in the scene uses. A disposed geometry that is used again simply re-uploads
//  (three.js does that by itself), so nothing can vanish. Materials and textures are never touched.
//  At most 150 geometries per second; the scene is walked only when something is due.
// Kill switch: localStorage.slLeak165 = "0" (or window.__slLeak165 = false before load).
(function () {
  const W = typeof window !== "undefined" ? window : globalThis;
  if (W.__slLeak165) return;
  let off = false; try { off = W.localStorage && /^(0|off)$/i.test(W.localStorage.getItem("slLeak165") || ""); } catch (e) {}
  if (off || W.__slLeak165 === false) return;
  const now = () => (W.performance && W.performance.now ? W.performance.now() : Date.now());
  const HOLD = 30000, PER_TICK = 150;
  const Q = new Map();   // root -> time it left the scene
  const L = W.__slLeak165 = { v: "up165", queued: 0, disposed: 0, keptShared: 0, back: 0, walks: 0, errors: 0, hold: HOLD,
    status() { return { pending: Q.size, queued: L.queued, disposed: L.disposed, keptShared: L.keptShared, back: L.back, walks: L.walks, errors: L.errors }; } };
  const attached = (o) => { let p = o; for (let i = 0; i < 64 && p; i++) { if (p.isScene) return true; p = p.parent; } return false; };
  function hook(sc) {
    if (!sc || sc.__slLeak165 || typeof sc.remove !== "function") return;
    const orig = sc.remove;
    sc.__slLeak165 = true;
    sc.remove = function () {
      const r = orig.apply(this, arguments);
      try { const t = now(); for (let i = 0; i < arguments.length; i++) { const o = arguments[i]; if (o && o.isObject3D && !o.parent && !(o.userData && o.userData.slKeep)) { if (!Q.has(o)) L.queued++; Q.set(o, t); } } } catch (e) { L.errors++; }
      return r;
    };
  }
  function geosOf(root, out) { root.traverse((o) => { const g = o.geometry; if (g && g.isBufferGeometry && typeof g.dispose === "function") out.add(g); }); }
  function tick() {
    try {
      const SL = W.SL, g = SL && SL.game, sc = g && g.scene; if (!sc) return;
      hook(sc);
      if (!Q.size) return;
      const t = now(); const due = [];
      for (const [o, at] of Q) { if (o.parent || attached(o)) { Q.delete(o); L.back++; continue; } if (t - at >= HOLD) due.push(o); }
      if (!due.length) return;
      // what is still in use: every geometry and attribute reachable from the game scene
      const liveG = new Set(), liveA = new Set(); L.walks++;
      sc.traverse((o) => { const gg = o.geometry; if (gg) { liveG.add(gg); const at = gg.attributes; if (at) for (const k in at) liveA.add(at[k]); if (gg.index) liveA.add(gg.index); } });
      let n = 0;
      for (const o of due) {
        if (n >= PER_TICK) break;
        Q.delete(o);
        const set = new Set(); geosOf(o, set);
        for (const gg of set) {
          if (liveG.has(gg)) { L.keptShared++; continue; }
          let shared = false; const at = gg.attributes; if (at) for (const k in at) if (liveA.has(at[k])) { shared = true; break; }
          if (!shared && gg.index && liveA.has(gg.index)) shared = true;
          if (shared) { L.keptShared++; continue; }
          try { gg.dispose(); L.disposed++; n++; } catch (e) { L.errors++; }
        }
      }
    } catch (e) { L.errors++; }
  }
  setInterval(tick, 1000);
})();
