/* story_boot.js (up62) - Shinobi Legacy: Remastered, Story Mode "The Living Shinobi Chronicles": boot shim.
   A plain script loaded right after slnet.js in index.html (before game.js can start).
   Story Mode is a separate game: one page load is either the Main World or Story Mode, never both.
   - window.SLStory: the API the PLAY chooser calls (available, hasSave, slots, newGame, continueGame, open, quit, active).
   - newGame / continueGame write sessionStorage "slStoryBoot" and reload the page into Story Mode.
   - In Story Mode, every localStorage key that holds character state (the game's save slots and their backups, the
     current-slot key, pending-create / starter / roll keys, and the modules' per-character stores) is redirected to
     its own "slStory1:" copy, so the game's own save code writes the STORY character there and the Main World save is
     never read or written. Device settings, owner login, server and epoch keys stay shared.
   - Story Mode is offline / single-player: every /mp/* call and every /api/* call except /api/status is refused, and
     game.js (edits_game.json) never boots the multiplayer runtime, so a Story character can never reach the server,
     the cloud save or another player.
   Main World page loads (no "slStoryBoot") install nothing but window.SLStory. */
(function(){
  "use strict";
  var W = window, NS = "slStory1:", BOOT = "slStoryBoot", VER = "up62", SLOTS = 3;
  var RX = /^(shinobi_legacy_(save_v1|slot$|pending_create|force_roll|starter_)|sl2_|slColossus|slEyeLin|slSummon2|slOw$|slKgCd|slWorld$|shinobi_luck_me|shinobi_vex_speech|shinobi_ryukami_intro|shinobi_cloud_v1|shinobi_log_seen|shinobi_ka_code|shinobi_mp_id)/;
  var SP = W.Storage && W.Storage.prototype, raw = SP ? { get: SP.getItem, set: SP.setItem, del: SP.removeItem } : null;
  function ls(){ try{ return W.localStorage; }catch(e){ return null; } }
  function rget(k){ try{ var l = ls(); return l && raw ? raw.get.call(l, k) : null; }catch(e){ return null; } }
  function rset(k, v){ try{ var l = ls(); if(l && raw) raw.set.call(l, k, v); return true; }catch(e){ return false; } }
  function rdel(k){ try{ var l = ls(); if(l && raw) raw.del.call(l, k); }catch(e){} }
  function slotKey(i){ return i === 0 ? "shinobi_legacy_save_v1" : "shinobi_legacy_save_v1_s" + (i + 1); }
  function boot(){ try{ var b = JSON.parse(W.sessionStorage.getItem(BOOT) || "null"); return b && typeof b === "object" && b.slot >= 0 && b.slot < SLOTS ? b : null; }catch(e){ return null; } }
  function setBoot(b){ try{ if(b) W.sessionStorage.setItem(BOOT, JSON.stringify(b)); else W.sessionStorage.removeItem(BOOT); return true; }catch(e){ return false; } }
  function readSlot(i){
    var s = rget(NS + slotKey(i)); if(!s) return null;
    try{ var p = JSON.parse(s); if(!p || p.version !== 1) return null; var st = p.story || {}, L = st.life || {};
      return { slot: i, name: p.name || "", level: p.level || 1, age: L.age || 0, chapter: L.chapter || (st.cur && st.cur.chapter) || null, done: (st.done && st.done.chapters || []).length, savedAt: p.savedAt || 0, village: p.village, clan: p.clan };
    }catch(e){ return { slot: i, broken: true }; }
  }
  function slots(){ var out = []; for(var i = 0; i < SLOTS; i++) out.push(readSlot(i)); return out; }
  function hasSave(){ return slots().some(function(s){ return s && !s.broken; }); }
  function wipeSlot(i){ var k = slotKey(i); rdel(NS + k); rdel(NS + k + "_bak"); rdel(NS + "story_cp_" + i); }
  function go(b){ if(!setBoot(b)) return false; try{ W.__slNoSave || (W.SL && W.SL.playing && W.SL.autosave && W.SL.autosave()); }catch(e){} try{ W.location.reload(); }catch(e){} return true; }

  var on = !!boot();
  var api = W.SLStory = {
    version: VER, slotsMax: SLOTS, NS: NS,
    active: function(){ return on; },
    available: function(){ return !!(raw && ls() && W.sessionStorage && !W.__slStoryDisabled); },
    hasSave: hasSave, slots: slots, slotKey: slotKey,
    /* start a brand-new story character at birth: slot = 0..2 (default: first empty); overwrite = wipe that story slot */
    newGame: function(slot, overwrite){
      var s = slots(), i = slot == null ? s.findIndex(function(x){ return !x; }) : slot | 0;
      if(i < 0 || i >= SLOTS) return false;
      if(s[i] && !overwrite) return false;
      return go({ slot: i, mode: "new", wipe: !!s[i], t: Date.now() });
    },
    continueGame: function(slot){
      var i = slot == null ? slots().reduce(function(b, x){ return x && !x.broken && (!b || x.savedAt > b.savedAt) ? x : b; }, null) : readSlot(slot | 0);
      if(!i || i.broken) return false;
      return go({ slot: i.slot, mode: "continue", t: Date.now() });
    },
    /* the story slot picker (continue / new / delete); onBack runs when the player closes it */
    open: function(onBack){ return import(new URL("story_ui.js?v=" + VER, document.baseURI).href).then(function(m){ return m.openPicker(api, onBack); }); },
    deleteSlot: function(i){ if(on) return false; wipeSlot(i | 0); return true; },
    /* leave Story Mode: save the story character, back to the Main World menu */
    quit: function(){ try{ W.SL && W.SL.playing && W.SL.saveNow && W.SL.saveNow(false); }catch(e){} setBoot(null); try{ W.location.reload(); }catch(e){} return true; },
    _rx: RX
  };
  if(!on || !raw) return;

  /* ---------- Story Mode page ---------- */
  var b = boot();
  W.__slStoryOn = true; W.__slStoryBoot = b; W.__slStorySlot = b.slot;
  if(b.mode === "new" && b.wipe){ wipeSlot(b.slot); b.wipe = false; setBoot(b); }
  rset(NS + "shinobi_legacy_slot", String(b.slot));
  /* the redirect arms when index.html starts game.js: index.html's own pre-game epoch / test-server wipe still
     clears the real Main World keys exactly as before, and never touches the story copies */
  var armed = false;
  var red = function(k){ return armed && typeof k === "string" && RX.test(k) ? NS + k : k; };
  var isLs = function(t){ try{ return t === W.localStorage; }catch(e){ return false; } };
  SP.getItem = function(k){ return raw.get.call(this, isLs(this) ? red(String(k)) : k); };
  SP.setItem = function(k, v){ return raw.set.call(this, isLs(this) ? red(String(k)) : k, v); };
  SP.removeItem = function(k){
    if(isLs(this)){ var n = red(String(k)); if(n !== k && W.__slNoSave) raw.del.call(this, k);   // a server save reset (epoch) in game still clears the Main World copy
      return raw.del.call(this, n); }
    return raw.del.call(this, k);
  };
  var arm = function(){ if(armed) return; armed = true; W.__slStoryArmed = true; };
  api._arm = arm;
  try{
    var mo = new MutationObserver(function(){ var g = document.querySelector('script[src*="game.js"]'); if(g){ arm(); mo.disconnect(); } });
    mo.observe(document.documentElement, { childList: true, subtree: true });
  }catch(e){ arm(); }
  /* offline: no multiplayer, no cloud, no server writes */
  var rf = W.fetch;
  if(rf){ W.fetch = function(u, o){ try{ var s = typeof u === "string" ? u : (u && u.url) || ""; if(/\/mp\//.test(s) || /\/api\//.test(s) && !/\/api\/status/.test(s)) return Promise.reject(new TypeError("Story Mode is offline")); }catch(e){} return rf.apply(this, arguments); }; }
  var css = document.createElement("style"); css.id = "slStoryBootCss";
  css.textContent = "body.slStoryMode #mainMenu,body.slStoryMode #mpBoard,body.slStoryMode #mpPeople,body.slStoryMode .mpxChat{display:none!important}";
  (document.head || document.documentElement).appendChild(css);
  var mark = function(){ if(document.body){ document.body.classList.add("slStoryMode"); return true; } return false; };
  if(!mark()) document.addEventListener("DOMContentLoaded", mark);
  var s = document.createElement("script"); s.type = "module"; s.src = "story_rt.js?v=" + VER; (document.head || document.documentElement).appendChild(s);
})();
