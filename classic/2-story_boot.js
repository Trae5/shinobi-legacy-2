/* story_boot.js (up82; was up62) - Shinobi Legacy: Remastered, Story Mode boot shim + Main World save guard.
   A plain script loaded right after slnet.js in index.html (before game.js can start).
   Story Mode is a separate game: one page load is either the Main World or Story Mode, never both.
   - window.SLStory: the API the PLAY chooser calls (available, hasSave, slots, newGame, continueGame, open, quit, active).
   - newGame / continueGame write sessionStorage "slStoryBoot", snapshot the Main World save and reload into Story Mode.
   - Story Mode page: every localStorage key that holds character state is read and written under its own "slStory1:"
     copy from the very first line (up82: reads and writes are redirected at once; only deletes wait for game.js, so
     index.html's epoch / test-server wipe still clears the real keys). Offline: /mp/* and /api/* (except /api/status)
     are refused for fetch (string, URL or Request), XMLHttpRequest and sendBeacon. A "STORY MODE" badge with an
     "Exit to Main World" button is always on screen, and the title starts with [STORY MODE].
   - up82: leaving a Story Mode page in ANY way (quit, reload, closing or navigating the tab, an update reload) clears
     "slStoryBoot", so the next load of the tab is the Main World with the real save.
   - up82 Main World save guard (every page): the real Main World slot keys (shinobi_legacy_save_v1, _s2.._s5 and
     their _bak) refuse a Story Mode profile (profile.storyMode / profile.story) from any writer: the game's save, a cloud
     download, a module, the console. A Main World page that finds a Story profile in a main slot moves it to
     "slStory1:quarantine:*" and puts back the last Main World copy (pre-story snapshot, then the slot's _bak).
   - up82 rolling backups of the Main World save: "slMainSnap:<slot>:<0..2>" (gzip), the previous save, at most one
     every 10 minutes, and at once before a risky change (a different character or an older save replacing it, a
     slot delete, entering Story Mode); "slMainSnap:<slot>:pre" is the snapshot taken when entering Story Mode.
     Each snapshot is tagged with the server epoch; only the current epoch's are offered back. Snapshots are dropped
     first when storage is full, so they never cost the real save. Settings > Account > Backups restores one.
   Console: SLSaveGuard.backups(), SLSaveGuard.restore(key), SLSaveGuard.stats. */
(function(){
  "use strict";
  var W = window, NS = "slStory1:", BOOT = "slStoryBoot", VER = "up82", SLOTS = 3, MAIN_SLOTS = 5;
  var RX = /^(shinobi_legacy_(save_v1|slot$|pending_create|force_roll|starter_)|sl2_|slColossus|slEyeLin|slSummon2|slOw$|slKgCd|slWorld$|shinobi_luck_me|shinobi_vex_speech|shinobi_ryukami_intro|shinobi_cloud_v1|shinobi_log_seen|shinobi_ka_code|shinobi_mp_id)/;
  var MK = /^shinobi_legacy_save_v1(?:_s([2-5]))?(_bak)?$/;     // the real Main World slot keys
  var SNAP = "slMainSnap:", SNAP_IX = "slMainSnapIx", RING = 3, EVERY = 10 * 60 * 1000;
  var SP = W.Storage && W.Storage.prototype, raw = SP ? { get: SP.getItem, set: SP.setItem, del: SP.removeItem } : null;
  var stats = { refused: 0, snaps: 0, repaired: [], lastErr: "" };
  function ls(){ try{ return W.localStorage; }catch(e){ return null; } }
  function rget(k){ try{ var l = ls(); return l && raw ? raw.get.call(l, k) : null; }catch(e){ return null; } }
  function rset(k, v){ try{ var l = ls(); if(l && raw) raw.set.call(l, k, v); return true; }catch(e){ stats.lastErr = String(e); return false; } }
  function rdel(k){ try{ var l = ls(); if(l && raw) raw.del.call(l, k); }catch(e){} }
  function slotKey(i){ return i === 0 ? "shinobi_legacy_save_v1" : "shinobi_legacy_save_v1_s" + (i + 1); }
  function slotOfKey(k){ var m = MK.exec(k); return m ? (m[1] ? (m[1] | 0) - 1 : 0) : -1; }
  function boot(){ try{ var b = JSON.parse(W.sessionStorage.getItem(BOOT) || "null"); return b && typeof b === "object" && b.slot >= 0 && b.slot < SLOTS ? b : null; }catch(e){ return null; } }
  function setBoot(b){ try{ if(b) W.sessionStorage.setItem(BOOT, JSON.stringify(b)); else W.sessionStorage.removeItem(BOOT); return true; }catch(e){ return false; } }
  function parse(v){ try{ var p = JSON.parse(v); return p && typeof p === "object" ? p : null; }catch(e){ return null; } }
  function isProfile(p){ return !!(p && p.version === 1 && p.clan); }
  /* a Story Mode character: the story engine always sets profile.storyMode and profile.story (the Main World never does) */
  function isStoryVal(v){
    if(typeof v !== "string" || (v.indexOf("\"storyMode\"") < 0 && v.indexOf("\"story\"") < 0)) return false;
    var p = parse(v); return !!(p && (p.storyMode || (p.story && typeof p.story === "object")));
  }
  function later(f, ms){ try{ (W.setTimeout || setTimeout)(f, ms); }catch(e){ f(); } }
  function epoch(){ return rget("shinobi_legacy_server_epoch") || "base"; }
  function mainPtr(){ var n = parseInt(rget("shinobi_legacy_slot") || "0", 10); return n >= 0 && n < MAIN_SLOTS ? n : 0; }

  /* ---------- snapshots ---------- */
  function b64(u8){ var s = ""; for(var i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); return W.btoa(s); }
  function pack(v){
    try{ if(W.CompressionStream && W.Response && W.Blob) return new W.Response(new W.Blob([v]).stream().pipeThrough(new W.CompressionStream("gzip"))).arrayBuffer().then(function(b){ return "gz:" + b64(new Uint8Array(b)); }, function(){ return "js:" + v; }); }catch(e){}
    return Promise.resolve("js:" + v);
  }
  function unpack(s){
    if(typeof s !== "string") return Promise.reject(new Error("no data"));
    if(s.indexOf("js:") === 0) return Promise.resolve(s.slice(3));
    if(s.indexOf("gz:") !== 0) return Promise.reject(new Error("bad data"));
    try{ var b = W.atob(s.slice(3)), u = new Uint8Array(b.length); for(var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
      return new W.Response(new W.Blob([u]).stream().pipeThrough(new W.DecompressionStream("gzip"))).text(); }catch(e){ return Promise.reject(e); }
  }
  function readIx(){ var x = parse(rget(SNAP_IX)); return x && typeof x === "object" ? x : {}; }
  function snapKeys(slot){ var a = []; for(var i = 0; i < RING; i++) a.push(SNAP + slot + ":" + i); a.push(SNAP + slot + ":pre"); return a; }
  function entry(k){ var e = parse(rget(k)); return e && e.kind === "slMainSnap" && typeof e.data === "string" ? e : null; }
  function mkEntry(slot, v, reason, data, ep){ var p = parse(v) || {}; return { kind: "slMainSnap", v: 1, slot: slot, at: Date.now(), epoch: ep || epoch(), reason: reason, name: String(p.name || ""), level: p.level | 0, clan: String(p.clan || ""), savedAt: p.savedAt || 0, data: data }; }
  /* drop this guard's own snapshots, oldest first (never the real saves): returns true when something was freed */
  function freeSnaps(keep){
    var all = [];
    for(var s = 0; s < MAIN_SLOTS; s++) snapKeys(s).forEach(function(k){ if(k === keep) return; var e = entry(k); if(e) all.push([e.at, k]); else if(rget(k) !== null) all.push([0, k]); });
    if(!all.length) return false; all.sort(function(a, b){ return a[0] - b[0]; }); rdel(all[0][1]); return true;
  }
  function putSnap(k, val){ for(var i = 0; i < 6; i++){ if(rset(k, val)) return true; if(!freeSnaps(k)) return false; } return false; }
  /* async: the previous Main World save of a slot into its ring of 3 */
  function snapshot(slot, v, reason){
    if(typeof v !== "string" || !isProfile(parse(v)) || isStoryVal(v)) return Promise.resolve(false);
    var ep = epoch();   // the epoch NOW: a snapshot taken during a server reset wipe stays tagged with the old epoch
    return pack(v).then(function(data){
      var ix = readIx(), s = ix[slot] || { next: 0, at: 0 }, e = mkEntry(slot, v, reason, data, ep);
      for(var i = 0; i < RING; i++){ var o = entry(SNAP + slot + ":" + i); if(o && o.savedAt === e.savedAt && o.name === e.name && o.epoch === e.epoch) { s.at = e.at; ix[slot] = s; rset(SNAP_IX, JSON.stringify(ix)); return false; } }
      if(!putSnap(SNAP + slot + ":" + s.next, JSON.stringify(e))) return false;
      s.next = (s.next + 1) % RING; s.at = e.at; ix[slot] = s; rset(SNAP_IX, JSON.stringify(ix)); stats.snaps++; return true;
    }).catch(function(e){ stats.lastErr = String(e); return false; });
  }
  /* sync: the snapshot taken when entering Story Mode (plain, so a Main World page can repair from it at once) */
  function preSnapshot(slot){
    var v = rget(slotKey(slot)); if(!v || isStoryVal(v) || !isProfile(parse(v))) return false;
    return putSnap(SNAP + slot + ":pre", JSON.stringify(mkEntry(slot, v, "before Story Mode", "js:" + v)));
  }
  function lastSnapAt(slot){ var s = readIx()[slot]; return s && s.at || 0; }
  function risky(prev, v){
    var a = parse(prev), b = parse(v); if(!isProfile(a)) return false; if(!isProfile(b)) return true;
    return a.name !== b.name || a.clan !== b.clan || (b.savedAt || 0) < (a.savedAt || 0);
  }
  function afterWrite(slot, prev, v){
    try{ var f = risky(prev, v); if(f || Date.now() - lastSnapAt(slot) >= EVERY) snapshot(slot, prev, f ? "before a different save replaced it" : "auto"); }catch(e){}
  }
  /* backups the player can restore: current epoch, Main World profiles only, newest first */
  function backups(slot){
    slot = slot == null ? mainPtr() : slot | 0;
    var ep = epoch(), out = [];
    snapKeys(slot).forEach(function(k){ var e = entry(k); if(e && e.epoch === ep) out.push({ key: k, at: e.at, savedAt: e.savedAt, name: e.name, level: e.level, reason: e.reason, slot: slot }); });
    var bk = rget(slotKey(slot) + "_bak"), bp = parse(bk);
    if(isProfile(bp) && !isStoryVal(bk)) out.push({ key: slotKey(slot) + "_bak", at: bp.savedAt || 0, savedAt: bp.savedAt || 0, name: String(bp.name || ""), level: bp.level | 0, reason: "last save backup", slot: slot });
    out.sort(function(a, b){ return (b.savedAt || b.at) - (a.savedAt || a.at); });
    return out;
  }
  var locked = false;
  /* restore one backup into its slot, keep what was there as a snapshot first, then reload */
  function restore(key, opts){
    opts = opts || {};
    var isBak = /_bak$/.test(key), e = isBak ? null : entry(key);
    var slot = isBak ? slotOfKey(key) : e ? e.slot | 0 : -1;
    if(slot < 0) return Promise.resolve({ ok: false, error: "No such backup" });
    if(e && e.epoch !== epoch()) return Promise.resolve({ ok: false, error: "That backup is from before a server reset" });
    return (isBak ? Promise.resolve(rget(key)) : unpack(e.data)).then(function(v){
      if(!v || !isProfile(parse(v))) return { ok: false, error: "That backup could not be read" };
      if(isStoryVal(v)) return { ok: false, error: "That backup is a Story Mode character" };
      var k = slotKey(slot), cur = rget(k);
      return (cur && cur !== v ? snapshot(slot, cur, "before a restore") : Promise.resolve(true)).then(function(){
        locked = true;   // nothing in this page saves over the restore before the reload
        if(!rset(k, v) || rget(k) !== v) { locked = false; return { ok: false, error: "Could not write the save (storage full?)" }; }
        rset("shinobi_legacy_slot", String(slot)); W.__slNoSave = true;
        if(opts.reload !== false) later(function(){ try{ W.location.reload(); }catch(x){} }, 60);
        return { ok: true, slot: slot };
      });
    }).catch(function(x){ return { ok: false, error: String(x && x.message || x) }; });
  }
  /* a Main World page that finds a Story character in a real slot: quarantine it, put the Main World copy back */
  function repair(){
    for(var i = 0; i < MAIN_SLOTS; i++){
      var k = slotKey(i), v = rget(k);
      if(isStoryVal(rget(k + "_bak"))) { rset(NS + "quarantine:" + k + "_bak:" + Date.now(), rget(k + "_bak")); rdel(k + "_bak"); }
      if(!isStoryVal(v)) continue;
      rset(NS + "quarantine:" + k + ":" + Date.now(), v);
      var best = null, pe = entry(SNAP + i + ":pre");
      if(pe && pe.epoch === epoch() && pe.data.indexOf("js:") === 0 && !isStoryVal(pe.data.slice(3)) && isProfile(parse(pe.data.slice(3)))) best = pe.data.slice(3);
      var bk = rget(k + "_bak"); if(bk && isProfile(parse(bk)) && (!best || (parse(bk).savedAt || 0) > (parse(best).savedAt || 0))) best = bk;
      if(best) rset(k, best); else rdel(k);
      stats.repaired.push({ slot: i, restored: !!best });
      try{ console.warn("[save guard] a Story Mode character was in Main World slot " + (i + 1) + (best ? "; the Main World save was put back" : "; it was moved out (no Main World copy on this device)")); }catch(x){}
      if(!best) (function(slot){ var bs = backups(slot).filter(function(b){ return !/_bak$/.test(b.key); }); if(bs.length) restore(bs[0].key, { reload: false }).then(function(r){ if(r.ok) stats.repaired.push({ slot: slot, restored: true, late: true }); }); })(i);
    }
  }

  function readSlot(i){
    var s = rget(NS + slotKey(i)); if(!s) return null;
    try{ var p = JSON.parse(s); if(!p || p.version !== 1) return null; var st = p.story || {}, L = st.life || {};
      return { slot: i, name: p.name || "", level: p.level || 1, age: L.age || 0, chapter: L.chapter || (st.cur && st.cur.chapter) || null, done: (st.done && st.done.chapters || []).length, savedAt: p.savedAt || 0, village: p.village, clan: p.clan };
    }catch(e){ return { slot: i, broken: true }; }
  }
  function slots(){ var out = []; for(var i = 0; i < SLOTS; i++) out.push(readSlot(i)); return out; }
  function hasSave(){ return slots().some(function(s){ return s && !s.broken; }); }
  function wipeSlot(i){ var k = slotKey(i); rdel(NS + k); rdel(NS + k + "_bak"); rdel(NS + "story_cp_" + i); }
  var leaving = false;
  /* Main World page -> Story Mode: save, snapshot the Main World slot, then reload */
  function go(b){
    if(!setBoot(b)) return false;
    try{ W.__slNoSave || (W.SL && W.SL.playing && W.SL.autosave && W.SL.autosave()); }catch(e){}
    var slot = mainPtr(); try{ preSnapshot(slot); }catch(e){}
    var done = false, fin = function(){ if(done) return; done = true; leaving = true; try{ W.location.reload(); }catch(e){} };
    try{ snapshot(slot, rget(slotKey(slot)), "before Story Mode").then(fin, fin); }catch(e){ fin(); }
    later(fin, 1500);
    return true;
  }

  var on = !!boot();
  var api = W.SLStory = {
    version: VER, slotsMax: SLOTS, NS: NS,
    active: function(){ return on; },
    available: function(){ return !!(raw && ls() && W.sessionStorage && !W.__slStoryDisabled); },
    hasSave: hasSave, slots: slots, slotKey: slotKey,
    newGame: function(slot, overwrite){
      if(on) return false;
      var s = slots(), i = slot == null ? s.findIndex(function(x){ return !x; }) : slot | 0;
      if(i < 0 || i >= SLOTS) return false;
      if(s[i] && !overwrite) return false;
      return go({ slot: i, mode: "new", wipe: !!s[i], t: Date.now() });
    },
    continueGame: function(slot){
      if(on) return false;
      var i = slot == null ? slots().reduce(function(b, x){ return x && !x.broken && (!b || x.savedAt > b.savedAt) ? x : b; }, null) : readSlot(slot | 0);
      if(!i || i.broken) return false;
      return go({ slot: i.slot, mode: "continue", t: Date.now() });
    },
    open: function(onBack){ return import(new URL("story_ui.js?v=up62", document.baseURI).href).then(function(m){ return m.openPicker(api, onBack); }); },
    deleteSlot: function(i){ if(on) return false; wipeSlot(i | 0); return true; },
    /* leave Story Mode: save the story character, clear the flag, reload into the Main World */
    quit: function(){
      try{ W.SL && W.SL.playing && W.SL.saveNow && W.SL.saveNow(false); }catch(e){}
      setBoot(null); leaving = true; try{ W.location.reload(); }catch(e){} return true;
    },
    _rx: RX
  };
  W.SLSaveGuard = { version: VER, backups: backups, restore: restore, snapshot: function(slot, reason){ slot = slot == null ? mainPtr() : slot | 0; return snapshot(slot, rget(slotKey(slot)), reason || "manual"); }, isStory: isStoryVal, stats: stats, _repair: repair, _free: freeSnaps };
  /* Settings > Account > Backups (Main World pages) */
  function settingsRow(A){
    if(on || !A || typeof A.row !== "function") return null;
    var mk = function(t){ return document.createElement(t); };
    var sel = mk("select"), btn = mk("button"), ctl = mk("span");
    sel.id = "slBackupSel"; sel.setAttribute("aria-label", "Backup to restore");
    sel.style.cssText = "max-width:min(380px,52vw);min-width:0;background:rgba(5,14,44,.9);color:#eaf2ff;border:1px solid rgba(84,156,255,.62);border-radius:6px;padding:4px 6px;font:600 12px system-ui,sans-serif";
    btn.type = "button"; btn.id = "slBackupGo"; btn.className = "fsBtn"; btn.textContent = "Restore";
    ctl.className = "fsBk"; ctl.style.cssText = "display:flex;gap:6px;align-items:center;min-width:0";
    var fill = function(){
      sel.textContent = ""; var bs = backups();
      if(!bs.length){ var o = mk("option"); o.value = ""; o.textContent = "No backups yet"; sel.appendChild(o); btn.disabled = true; return; }
      bs.forEach(function(b){ var o = mk("option"); o.value = b.key; o.textContent = (b.name || "?") + " · Lv " + b.level + " · " + new Date(b.savedAt || b.at).toLocaleString() + " (" + b.reason + ")"; sel.appendChild(o); });
      btn.disabled = false;
    };
    fill();
    btn.onclick = function(){
      var k = sel.value; if(!k) return;
      if(W.confirm && !W.confirm("Put this backup back into Main World slot " + (mainPtr() + 1) + "? What the slot holds now is backed up first. The game reloads.")) return;
      btn.disabled = true; btn.textContent = "Restoring…";
      restore(k).then(function(r){ if(!r.ok){ btn.disabled = false; btn.textContent = "Restore"; try{ W.alert && W.alert(r.error); }catch(e){} fill(); } });
    };
    ctl.appendChild(sel); ctl.appendChild(btn);
    var out = []; if(typeof A.sec === "function") out.push(A.sec("Backups"));
    out.push(A.row("Restore backup", "Your Main World save is backed up on this device: at most every 10 minutes (last 3 kept), before risky changes and when you enter Story Mode. Pick one to put it back into your current slot; what is there now is backed up first.", ctl));
    return out;
  }
  if(!raw) return;

  if(!on){
    /* ---------- Main World page: the save guard ---------- */
    var isLs0 = function(t){ try{ return t === W.localStorage; }catch(e){ return false; } };
    SP.setItem = function(k, v){
      if(!isLs0(this)) return raw.set.call(this, k, v);
      var ks = String(k);
      if(!MK.test(ks)) return raw.set.call(this, k, v);
      var vs = String(v);
      if(isStoryVal(vs)){ stats.refused++; try{ console.warn("[save guard] refused a Story Mode character for " + ks); }catch(e){} throw new Error("A Story Mode character can't be saved into a Main World slot"); }
      if(locked){ stats.refused++; throw new Error("Saving is paused for a restore"); }
      var bak = /_bak$/.test(ks), prev = bak ? null : raw.get.call(this, ks);
      try{ raw.set.call(this, ks, vs); }
      catch(e){ var err = e; while(freeSnaps()){ try{ raw.set.call(this, ks, vs); err = null; break; }catch(e2){ err = e2; } } if(err) throw err; }
      if(!bak && prev && prev !== vs) afterWrite(slotOfKey(ks), prev, vs);
    };
    SP.removeItem = function(k){
      if(isLs0(this)){ var ks = String(k); if(MK.test(ks) && !/_bak$/.test(ks) && !W.__slNoSave){ var prev = raw.get.call(this, ks); if(prev) snapshot(slotOfKey(ks), prev, "before the slot was deleted"); } }
      return raw.del.call(this, k);
    };
    try{ repair(); }catch(e){}
    /* Settings > Account > Backups (set.js extension rows; game.js creates window.slSettingsRows when Settings opens) */
    var rowsObj = W.slSettingsRows;
    var addRow = function(x){ try{ if(x && typeof x.add === "function" && !x.__up82){ Object.defineProperty(x, "__up82", { value: 1 }); x.add("account", settingsRow); } }catch(e){} };
    try{ Object.defineProperty(W, "slSettingsRows", { configurable: true, enumerable: true, get: function(){ return rowsObj; }, set: function(x){ rowsObj = x; addRow(x); } }); addRow(rowsObj); }catch(e){}
    return;
  }

  /* ---------- Story Mode page ---------- */
  var b = boot();
  W.__slStoryOn = true; W.__slStoryBoot = b; W.__slStorySlot = b.slot;
  if(b.mode === "new" && b.wipe){ wipeSlot(b.slot); b.wipe = false; setBoot(b); }
  rset(NS + "shinobi_legacy_slot", String(b.slot));
  /* reads and writes are redirected from the first line; deletes only once game.js starts, so index.html's own
     pre-game epoch / test-server wipe still clears the real Main World keys exactly as before */
  var armed = false;
  var red = function(k){ return typeof k === "string" && RX.test(k) ? NS + k : k; };
  var isLs = function(t){ try{ return t === W.localStorage; }catch(e){ return false; } };
  SP.getItem = function(k){ return raw.get.call(this, isLs(this) ? red(String(k)) : k); };
  SP.setItem = function(k, v){
    if(!isLs(this)) return raw.set.call(this, k, v);
    var n = red(String(k));
    if(MK.test(n)) { stats.refused++; throw new Error("Story Mode never writes the Main World save"); }   // belt and braces: never reached through red()
    return raw.set.call(this, n, v);
  };
  SP.removeItem = function(k){
    if(isLs(this)){ var ks = String(k), n = armed ? red(ks) : ks;
      if(n !== ks && W.__slNoSave) raw.del.call(this, ks);   // a server save reset (epoch) in game still clears the Main World copy
      return raw.del.call(this, n); }
    return raw.del.call(this, k);
  };
  var arm = function(){ if(armed) return; armed = true; W.__slStoryArmed = true; };
  api._arm = arm;
  try{
    var mo = new MutationObserver(function(){ var g = document.querySelector('script[src*="game.js"]'); if(g){ arm(); mo.disconnect(); } });
    mo.observe(document.documentElement, { childList: true, subtree: true });
  }catch(e){ arm(); }
  /* leaving the page in any way ends Story Mode for this tab: the next load is the Main World */
  try{
    W.addEventListener("pagehide", function(){ setBoot(null); });
    W.addEventListener("pageshow", function(ev){ if(ev && ev.persisted && !leaving) setBoot(W.__slStoryBoot); });   // back to a frozen story page (back button): still Story Mode
  }catch(e){}
  /* offline: no multiplayer, no cloud, no server writes */
  var blocked = function(u){ try{ var s = typeof u === "string" ? u : u && (u.url || u.href) || String(u || ""); return /\/mp\//.test(s) || /\/api\//.test(s) && !/\/api\/status/.test(s); }catch(e){ return false; } };
  var rf = W.fetch;
  if(rf){ W.fetch = function(u, o){ if(blocked(u)) return Promise.reject(new TypeError("Story Mode is offline")); return rf.apply(this, arguments); }; }
  try{ var XO = W.XMLHttpRequest && W.XMLHttpRequest.prototype.open; if(XO) W.XMLHttpRequest.prototype.open = function(m, u){ if(blocked(u)) throw new TypeError("Story Mode is offline"); return XO.apply(this, arguments); }; }catch(e){}
  try{ var SB = W.navigator && W.navigator.sendBeacon; if(SB) W.navigator.sendBeacon = function(u){ if(blocked(u)) return false; return SB.apply(W.navigator, arguments); }; }catch(e){}
  var css = document.createElement("style"); css.id = "slStoryBootCss";
  css.textContent = "body.slStoryMode #mainMenu,body.slStoryMode #mpBoard,body.slStoryMode #mpPeople,body.slStoryMode .mpxChat{display:none!important}" +
    "#slStoryBadge{position:fixed;z-index:2147483000;left:calc(10px + env(safe-area-inset-left));top:calc(10px + env(safe-area-inset-top));display:flex;align-items:center;gap:8px;padding:5px 6px 5px 10px;border-radius:8px;border:1px solid rgba(255,90,90,.75);background:rgba(30,6,10,.86);color:#ffdf94;font:900 12px/1 system-ui,sans-serif;letter-spacing:.14em;box-shadow:0 0 14px rgba(255,60,60,.35);pointer-events:none}" +
    "#slStoryBadge small{font:700 10px/1 system-ui,sans-serif;letter-spacing:.04em;color:#e9c9c9}" +
    "#slStoryBadge button{pointer-events:auto;cursor:pointer;font:800 11px/1 system-ui,sans-serif;letter-spacing:.03em;border-radius:6px;padding:5px 8px;border:1px solid rgba(255,223,148,.6);background:rgba(10,10,22,.75);color:#ffdf94}" +
    "body.slStoryMode #mainMenu~#slStoryBadge,body.slStoryMode #slStoryBadge.menu{font-size:16px}";
  (document.head || document.documentElement).appendChild(css);
  var badge = function(){
    if(!document.body || document.getElementById("slStoryBadge")) return !!document.body;
    var d = document.createElement("div"); d.id = "slStoryBadge"; d.setAttribute("role", "status");
    var t = document.createElement("span"); t.textContent = "📖 STORY MODE";
    var s = document.createElement("small"); s.textContent = "separate save · not the Main World";
    var x = document.createElement("button"); x.type = "button"; x.id = "slStoryExit"; x.textContent = "Exit to Main World";
    x.onclick = function(){ if(!W.confirm || W.confirm("Leave Story Mode? Your story is saved and the Main World loads with your own character.")) api.quit(); };
    d.appendChild(t); d.appendChild(s); d.appendChild(x); document.body.appendChild(d); return true;
  };
  var mark = function(){ if(document.body){ try{ document.body.classList.add("slStoryMode"); badge(); }catch(e){} return true; } return false; };
  if(!mark()) document.addEventListener("DOMContentLoaded", mark);
  try{ if(!/^\[STORY MODE\]/.test(document.title || "")) document.title = "[STORY MODE] " + (document.title || "Shinobi Legacy"); }catch(e){}
  var s = document.createElement("script"); s.type = "module"; s.src = "story_rt.js?v=up62"; (document.head || document.documentElement).appendChild(s);
})();
