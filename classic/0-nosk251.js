/* nosk251.js (qj251): SL2 stats rework, step 1. Tiny classic script, loaded right after sl2m2_lock.js and before
   every module tag. When the SL2 gate is on it sets globalThis.__SLnoSkills = 1, and skilltree.js (marker qj251)
   then skips its install tail: no window.SLSkills, no UI bind, no stylesheet, no sync. game.js and every other module
   already guard on globalThis.SLSkills, so they fall back to the pre-tree paths. The save keeps profile.skills as is.
   Gate (same as qj182 / hm249): localStorage.slQJ "1", window.__slOwnerPass === 1 or window.__SL2live === true.
   Kill switch: slQJ "0" / "off" always wins (V1 tree stays). Evaluated once at page load (an owner pass verified
   later in the session cannot remove an installed tree; reload). V1 default: nothing happens at all. */
(function () {
  var W = window, q = null;
  try { q = W.localStorage && W.localStorage.getItem("slQJ"); } catch (e) {}
  var kill = q === "0" || q === "off";
  var on = !kill && (q === "1" || W.__slOwnerPass === 1 || W.__SL2live === true);
  W.SL251 = { VERSION: "qj251", on: on, killed: kill };
  if (on) W.__SLnoSkills = 1;
})();
