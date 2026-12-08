// up168: static-object matrix freeze for Shinobi Legacy: Remastered.
//  Every frame three.js recomposed the local matrix (compose) and the world matrix (multiplyMatrices) of every object
//  in the scene (~6500 in a village), although only ~200 of them ever move. That was ~20-25% of the frame on weak
//  machines. This module freezes objects that are proven static and unfreezes them the moment anything moves them:
//  - Promotion: a budgeted pass (at most 1500 objects per frame) samples each scene object's position, quaternion
//    and scale. An object whose 10 numbers stay exactly the same on 3 samples spread over at least 2 s gets
//    matrixAutoUpdate = false. Its matrix is already the composed one, so nothing changes on screen.
//  - Exact, same-frame re-enable: Object3D.prototype.updateMatrixWorld / updateWorldMatrix are replaced by the same
//    three.js code plus one check: a frozen object compares its 10 numbers to its snapshot first; if anything
//    differs (moved, rotated, scaled by any code path) matrixAutoUpdate goes back to true before its matrix is used,
//    so a moved object is drawn exactly where the old code would draw it, in the same frame. An object that needed
//    unfreezing twice is never frozen again (no thrash for things that rest, then move).
//  - Object3D.prototype.add marks the added object's world matrix dirty (a frozen subtree re-parented or re-added
//    after its parent moved recomputes its world matrix once). copy()/clone() of a frozen object give a normal,
//    auto-updating object. Objects that leave the scene are unfrozen on the next rescan.
//  Objects that had matrixAutoUpdate = false from the game itself are never touched. Cameras are never frozen.
//  Gameplay, visuals and saves are unchanged.
// Kill switch: localStorage.slStatic168 = "0" (or window.__slStatic168 = false before load).
(function () {
  const W = typeof window !== "undefined" ? window : globalThis;
  if (W.__slStatic168) return;
  let off = false; try { off = W.localStorage && /^(0|off)$/i.test(W.localStorage.getItem("slStatic168") || ""); } catch (e) {}
  if (off || W.__slStatic168 === false) return;
  const now = () => (W.performance && W.performance.now ? W.performance.now() : Date.now());
  const BUDGET = 1500, STABLE_N = 3, STABLE_MS = 2000, RESCAN_MS = 3000, MAX_UNFREEZE = 2;
  const cand = new WeakMap();   // obj -> { s: Float64Array(10), n, t0 }
  const thaws = new WeakMap();  // obj -> times unfrozen
  const frozen = new Set();
  let list = [], cur = 0, lastScan = -1e9, gameScene = null, installed = false;
  const S = W.__slStatic168 = { v: "up168", frozen: 0, froze: 0, thawed: 0, banned: 0, scans: 0, errors: 0, on: true,
    status() { return { frozen: frozen.size, froze: S.froze, thawed: S.thawed, banned: S.banned, scans: S.scans, errors: S.errors, on: S.on }; } };

  function snap(o, s) {
    const p = o.position, q = o.quaternion, c = o.scale;
    s[0] = p.x; s[1] = p.y; s[2] = p.z; s[3] = q._x; s[4] = q._y; s[5] = q._z; s[6] = q._w; s[7] = c.x; s[8] = c.y; s[9] = c.z;
    return s;
  }
  function same(o, s) {
    const p = o.position, q = o.quaternion, c = o.scale;
    return s[0] === p.x && s[1] === p.y && s[2] === p.z && s[3] === q._x && s[4] === q._y && s[5] === q._z && s[6] === q._w && s[7] === c.x && s[8] === c.y && s[9] === c.z;
  }
  function thaw(o) {
    o.__sf168 = null; o.matrixAutoUpdate = true; frozen.delete(o); S.thawed++;
    const k = (thaws.get(o) || 0) + 1; thaws.set(o, k); if (k >= MAX_UNFREEZE) S.banned++;
    cand.delete(o);
  }
  function thawAll() { for (const o of Array.from(frozen)) { o.__sf168 = null; o.matrixAutoUpdate = true; } frozen.clear(); }

  function rescan(t) {
    lastScan = t; S.scans++;
    const seen = new Set(); const out = [];
    gameScene.traverse((o) => { out.push(o); seen.add(o); });
    for (const o of Array.from(frozen)) if (!seen.has(o)) { o.__sf168 = null; o.matrixAutoUpdate = true; frozen.delete(o); }
    list = out; cur = 0;
  }
  function promote() {
    const t = now();
    if (t - lastScan >= RESCAN_MS || cur >= list.length) { if (t - lastScan >= RESCAN_MS) rescan(t); else return; }
    const end = Math.min(list.length, cur + BUDGET);
    for (; cur < end; cur++) {
      const o = list[cur];
      if (!o.matrixAutoUpdate || o.isCamera || o.__sf168) continue;
      if ((thaws.get(o) || 0) >= MAX_UNFREEZE) continue;
      let c = cand.get(o);
      if (!c) { cand.set(o, { s: snap(o, new Float64Array(10)), n: 1, t0: t }); continue; }
      if (!same(o, c.s)) { snap(o, c.s); c.n = 1; c.t0 = t; continue; }
      c.n++;
      if (c.n >= STABLE_N && t - c.t0 >= STABLE_MS) {
        // freeze: the matrix was composed from these very numbers on the last update
        o.updateMatrix(); o.matrixAutoUpdate = false; o.__sf168 = c.s; frozen.add(o); cand.delete(o); S.froze++;
      }
    }
  }

  function install(sc) {
    const P = Object.getPrototypeOf(Object.getPrototypeOf(sc));
    if (!P || !sc.isObject3D || !Object.prototype.hasOwnProperty.call(P, "updateMatrixWorld") || typeof P.updateMatrixWorld !== "function" || typeof P.updateWorldMatrix !== "function") return false;
    if (P.__slStatic168) return true;
    const oAdd = P.add, oCopy = P.copy;
    P.__sf168 = null;
    P.__slStatic168 = { umw: P.updateMatrixWorld, uwm: P.updateWorldMatrix, add: oAdd, copy: oCopy };
    P.updateMatrixWorld = function (e) {
      if (this === gameScene && S.on) { try { promote(); } catch (er) { S.errors++; } }
      const z = this.__sf168; if (z && !same(this, z)) thaw(this);
      this.matrixAutoUpdate && this.updateMatrix();
      if (this.matrixWorldNeedsUpdate || e) {
        if (this.matrixWorldAutoUpdate === true) { if (this.parent === null) this.matrixWorld.copy(this.matrix); else this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix); }
        this.matrixWorldNeedsUpdate = false; e = true;
      }
      const ch = this.children;
      for (let i = 0, n = ch.length; i < n; i++) ch[i].updateMatrixWorld(e);
    };
    P.updateWorldMatrix = function (e, t) {
      const i = this.parent;
      if (e === true && i !== null) i.updateWorldMatrix(true, false);
      const z = this.__sf168; if (z && !same(this, z)) thaw(this);
      this.matrixAutoUpdate && this.updateMatrix();
      if (this.matrixWorldAutoUpdate === true) { if (this.parent === null) this.matrixWorld.copy(this.matrix); else this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix); }
      if (t === true) { const s = this.children; for (let o = 0, a = s.length; o < a; o++) s[o].updateWorldMatrix(false, true); }
    };
    if (typeof oAdd === "function") P.add = function () {
      const r = oAdd.apply(this, arguments);
      for (let i = 0; i < arguments.length; i++) { const o = arguments[i]; if (o && o.isObject3D) o.matrixWorldNeedsUpdate = true; }
      return r;
    };
    if (typeof oCopy === "function") P.copy = function (src) {
      const r = oCopy.apply(this, arguments);
      try { if (src && src.__sf168) { this.matrixAutoUpdate = true; this.__sf168 = null; } } catch (e) {}
      return r;
    };
    S.disable = function () { S.on = false; thawAll(); };
    S.enable = function () { S.on = true; };
    return true;
  }
  function tick() {
    try {
      const SL = W.SL, g = SL && SL.game, sc = g && g.scene; if (!sc || !sc.isObject3D) return;
      if (sc !== gameScene) { if (gameScene) thawAll(); gameScene = sc; list = []; cur = 0; lastScan = -1e9; }
      if (!installed) installed = install(sc);
      S.frozen = frozen.size;
    } catch (e) { S.errors++; }
  }
  setInterval(tick, 500); tick();
})();
