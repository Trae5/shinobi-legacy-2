/* sl_shelve.js */
/* up112: the Soul Society (Bleach) world and the Colossus (TETSUGAMI) are SHELVED, not deleted. Classic script, loaded
   from <head> before every other game script, so it runs before index.html's SL_BLEACH_OPEN line and before colossus*.js.
   THE SWITCHES (each default OFF, the two constants below):
     SL_BLEACH_ENABLED   OFF: SL_BLEACH_OPEN is pinned to false for everyone (owner and test servers too), so the world
                         switch refuses, the clan roll and clan list stay on the shinobi clans (as game.js already does
                         while locked), and the world buttons, the world picker tile, the Soul Society cosmetics button,
                         the owner's Soul Society cards, the 7 Soul Society clans in the owner clan lists and the Mark
                         Catalog's Bleach line are hidden. A player whose save holds a Soul Society clan keeps it in the
                         save (game.js moves it to profile.bleach.clan, as before) and sees "held for later" with the
                         free clan re-spin that game.js already gives.
                         ON: nothing here runs; index.html's own SL_BLEACH_OPEN value applies exactly as before.
     SL_COLOSSUS_ENABLED OFF: window.__slColossus = false and window.__slColossusNoBoot = true before colossus.js and
                         colossus_hud.js load, so neither boots: no seal stones, drops, prompts, HUD, markers or mech.
                         profile.colossus and localStorage slColossus_v1 stay in the save untouched.
                         ON: both flags are left unset, exactly as before.
   To turn one back on: change its constant to true (or set window.SL_BLEACH_ENABLED / window.SL_COLOSSUS_ENABLED = true
   before this script runs, as the tests do). Nothing here changes saves, the server, versions or the update log. */
(function () {
  var SL_BLEACH_ENABLED_DEFAULT = false;
  var SL_COLOSSUS_ENABLED_DEFAULT = false;
  var W = typeof window !== "undefined" ? window : globalThis;
  var BL = typeof W.SL_BLEACH_ENABLED === "boolean" ? W.SL_BLEACH_ENABLED : SL_BLEACH_ENABLED_DEFAULT;
  var CZ = typeof W.SL_COLOSSUS_ENABLED === "boolean" ? W.SL_COLOSSUS_ENABLED : SL_COLOSSUS_ENABLED_DEFAULT;
  W.SL_BLEACH_ENABLED = BL; W.SL_COLOSSUS_ENABLED = CZ;
  var ST = W.__slShelve112 = { v: "up112", bleach: BL, colossus: CZ, openAsked: [], fixed: 0, hidden: 0, tidy: function () { return 0; } };
  if (!CZ) { W.__slColossus = false; W.__slColossusNoBoot = true; }
  if (BL) return;
  /* 1. the lock: SL_BLEACH_OPEN reads false whatever index.html or the owner panel's per-tab chips write */
  try {
    Object.defineProperty(W, "SL_BLEACH_OPEN", { configurable: true, enumerable: true,
      get: function () { return false; }, set: function (v) { ST.openAsked.push(v); } });
  } catch (e) { try { W.SL_BLEACH_OPEN = false; } catch (e2) {} }
  /* 2. what is hidden */
  var CLANS = ["shiba", "kuchiki", "shihoin", "shihoinroyal", "kurosaki", "ishida", "royalsoul"];
  var sel = ["[data-world=bleach]", "#btnWorld", "#gmWorld", "#ux98Btn", "li[data-k=bleach]", ".sl112off", "[data-bleach]"];
  for (var i = 0; i < CLANS.length; i++) sel.push("[data-clan-toggle=" + CLANS[i] + "]", "[data-force=" + CLANS[i] + "]");
  ST.css = sel.join(",") + "{display:none!important}";
  try {
    var d = W.document;
    if (d && d.createElement) {
      var s = d.createElement("style"); s.id = "slShelve112"; s.textContent = ST.css;
      (d.head || d.documentElement).appendChild(s);
    }
  } catch (e) {}
  /* 3. text: toasts and notes that would name the shelved world */
  var HELD = "\uD83C\uDF0D Your old clan is held for later and kept in your save. Free spin for a ninja clan";
  var LOCK = "\uD83D\uDD12 This world is held for later.";
  var RULES = [
    [/^.*moved to your Soul Society clan slot\. Free spin for a ninja clan.*$/, HELD],
    [/^.*is kept for its own world\. Free spin for a ninja clan.*$/, HELD],
    [/^.*The Bleach world is locked for now\. Coming soon!.*$/, LOCK],
    [/^.*Bleach world could not load.*$/, LOCK],
    [/, and every mark is silent in the Bleach world\./, "."]
  ];
  function fix(t) { var o = String(t); for (var i = 0; i < RULES.length; i++) o = o.replace(RULES[i][0], RULES[i][1]); return o; }
  function kidsOf(e) { var k = e.childNodes || e.children || []; var a = []; for (var i = 0; i < k.length; i++) a.push(k[i]); return a; }
  function fixEl(e) {
    var kids = kidsOf(e), did = false, hasEl = false;
    for (var i = 0; i < kids.length; i++) {
      var k = kids[i];
      if (k.nodeType === 1) hasEl = true;
      else if (k.nodeType === 3) { var t = k.textContent, n = fix(t); if (n !== t) { k.textContent = n; did = true; } }
    }
    if (!did && !hasEl) { var t2 = e.textContent, n2 = fix(t2); if (n2 !== t2) { e.textContent = n2; did = true; } }
    if (did) ST.fixed++;
    return did;
  }
  var BAD = /Soul Society|Bleach/;
  function tidy(root) {
    var n = 0;
    try {
      if (!root || !root.querySelectorAll) return 0;
      var list = root.querySelectorAll(".toast, .mcNote");
      if (root.classList && (root.classList.contains("toast") || root.classList.contains("mcNote"))) list = [root].concat([].slice.call(list));
      for (var i = 0; i < list.length; i++) if (fixEl(list[i])) n++;
      var cards = root.querySelectorAll(".adCard");
      if (root.classList && root.classList.contains("adCard")) cards = [root].concat([].slice.call(cards));
      for (var j = 0; j < cards.length; j++) {
        var c = cards[j], h = c.querySelector && c.querySelector("h3");
        if (h && BAD.test(String(h.textContent)) && !c.classList.contains("sl112off")) { c.classList.add("sl112off"); if (c.style) c.style.display = "none"; ST.hidden++; n++; }
      }
    } catch (e) {}
    return n;
  }
  ST.tidy = tidy; ST.fix = fix;
  try {
    var D = W.document;
    if (D && typeof W.MutationObserver === "function") {
      var mo = new W.MutationObserver(function (ms) {
        var seen = 0;
        for (var i = 0; ms && i < ms.length; i++) {
          var a = ms[i].addedNodes || [];
          for (var j = 0; j < a.length; j++) {
            var x = a[j]; if (!x) continue;
            if (x.nodeType === 1) { tidy(x); seen++; }
            else if (x.nodeType === 3 && x.parentNode && x.parentNode.nodeType === 1) { tidy(x.parentNode); seen++; }
          }
        }
        if (!seen && D.body) tidy(D.body);
      });
      var start = function () { if (D.body) { mo.observe(D.body, { childList: true, subtree: true }); tidy(D.body); } };
      D.body ? start() : D.addEventListener && D.addEventListener("DOMContentLoaded", start);
    }
  } catch (e) {}
})();

;
/* marks_gate.js */
/* up113: the Mystic Marks are SHELVED, not deleted. Classic script, loaded from <head> right after sl_shelve.js (up112),
   so it runs before game.js imports marks.js and before marks_body.js loads.
   THE SWITCH (default OFF, the constant below):
     SL_MARKS_ENABLED  OFF: window.__slMarksOff = true, so marks.js boot() returns at once (one guard line, up113):
                       no keybind, no HUD button, no tick, no mkx.js unlock encounters or discovery, no stat / jutsu /
                       control modifiers (__SL2statMod, __SL2jmod, __SL2markMod, __SL2mkix are never set), no body
                       mark, aura or sound, no multiplayer mark sync, Kurogami included.
                       window.__mbNoBoot = true, so marks_body.js (body marks, also on other players) never starts.
                       window.__slGmMarks = false, so the Shinobi Menu has no Marks tile and refuses mark equips.
                       window.__SL2marks reads null (the loaded module is kept aside in __slMarks113.mod), so the Mark
                       Catalog, lore cards, the owner panel and the main menu equip path see no marks module.
                       Hidden: the Mark Catalog buttons and modal, #mkHud / #mkBtn / #mkKgFlash, the owner panel's
                       Powers > Marks chip and its Mystic Marks card, and the "Mystic Mark" key binding row.
                       profile.mm (owned marks, equip state, signatures, cooldowns) is never read or written, so it
                       stays in the save byte for byte.
                       ON: nothing here runs; marks work exactly as before.
   To turn it back on: change the constant to true (or set window.SL_MARKS_ENABLED = true before this script runs, as
   the tests do). Nothing here changes saves, the server, versions or the update log. */
(function () {
  var SL_MARKS_ENABLED_DEFAULT = false;
  var W = typeof window !== "undefined" ? window : globalThis;
  var ON = typeof W.SL_MARKS_ENABLED === "boolean" ? W.SL_MARKS_ENABLED : SL_MARKS_ENABLED_DEFAULT;
  W.SL_MARKS_ENABLED = ON;
  var ST = W.__slMarks113 = { v: "up113", marks: ON, mod: null, blocked: 0, hidden: 0, tidy: function () { return 0; } };
  if (ON) return;
  /* 1. the gates the game already reads */
  W.__slMarksOff = true; W.__mbNoBoot = true; W.__slGmMarks = false;
  try {
    Object.defineProperty(W, "__SL2marks", { configurable: true, enumerable: true,
      get: function () { return null; }, set: function (v) { ST.mod = v || null; } });
  } catch (e) { try { W.__SL2marks = null; } catch (e2) {} }
  /* 2. what is hidden */
  var sel = ["#btnMarkCat", "#btnMarkCatC", "#mmMarkCatModal", "#mkHud", "#mkBtn", "#mkKgFlash", "#mkInfo",
    "[data-adsub=\"powers:marks\"]", "[data-fid=\"k:mark\"]", ".fsRow[aria-label^=\"Mystic Mark\"]", ".sl113off"];
  ST.css = sel.join(",") + "{display:none!important}";
  try {
    var d = W.document;
    if (d && d.createElement) {
      var s = d.createElement("style"); s.id = "slMarks113"; s.textContent = ST.css;
      (d.head || d.documentElement).appendChild(s);
    }
  } catch (e) {}
  /* 3. the Mark Catalog buttons do nothing even if something shows them */
  var CAT = { btnMarkCat: 1, btnMarkCatC: 1 };
  function onClick(ev) {
    try {
      var t = ev && ev.target, n = 0;
      while (t && n++ < 6) { if (t.id && CAT[t.id]) { ev.preventDefault && ev.preventDefault(); ev.stopImmediatePropagation && ev.stopImmediatePropagation(); ev.stopPropagation && ev.stopPropagation(); ST.blocked++; return; } t = t.parentNode; }
    } catch (e) {}
  }
  try { W.addEventListener && W.addEventListener("click", onClick, true); } catch (e) {}
  /* 4. owner panel card and the key binding row (for browsers without :has) */
  var BAD = /Mystic Mark/;
  function hide(e) { if (e && e.classList && !e.classList.contains("sl113off")) { e.classList.add("sl113off"); if (e.style) e.style.display = "none"; ST.hidden++; return 1; } return 0; }
  function tidy(root) {
    var n = 0;
    try {
      if (!root || !root.querySelectorAll) return 0;
      var cards = [].slice.call(root.querySelectorAll(".adCard"));
      if (root.classList && root.classList.contains("adCard")) cards.unshift(root);
      for (var j = 0; j < cards.length; j++) {
        var c = cards[j], h = c.querySelector && c.querySelector("h3");
        if (h && BAD.test(String(h.textContent))) n += hide(c);
      }
      var keys = [].slice.call(root.querySelectorAll("[data-action=mark]"));
      if (root.getAttribute && root.getAttribute("data-action") === "mark") keys.unshift(root);
      for (var k = 0; k < keys.length; k++) {
        var p = keys[k], up = 0;
        while (p && up++ < 4 && !(p.classList && (p.classList.contains("s2Card") || p.classList.contains("fsRow")))) p = p.parentNode;
        n += hide(p && p.classList && (p.classList.contains("s2Card") || p.classList.contains("fsRow")) ? p : keys[k]);
      }
    } catch (e) {}
    return n;
  }
  ST.tidy = tidy;
  try {
    var D = W.document;
    if (D && typeof W.MutationObserver === "function") {
      var mo = new W.MutationObserver(function (ms) {
        var seen = 0;
        for (var i = 0; ms && i < ms.length; i++) {
          var a = ms[i].addedNodes || [];
          for (var j = 0; j < a.length; j++) {
            var x = a[j]; if (!x) continue;
            if (x.nodeType === 1) { tidy(x); seen++; }
            else if (x.nodeType === 3 && x.parentNode && x.parentNode.nodeType === 1) { tidy(x.parentNode); seen++; }
          }
        }
        if (!seen && D.body) tidy(D.body);
      });
      var start = function () { if (D.body) { mo.observe(D.body, { childList: true, subtree: true }); tidy(D.body); } };
      D.body ? start() : D.addEventListener && D.addEventListener("DOMContentLoaded", start);
    }
  } catch (e) {}
})();

;
/* boot_logo.js */
/* up64: boot logo helper. game.js removes #loading at once; this shows a non-blocking 300 ms fade-out copy,
   pauses the loading animations while the tab is hidden, marks a picture failure (fallback text logo) and
   stops the progress bar when game.js writes an error into #loading .tag. Never delays or blocks the game.
   up74: when boot_progress.js held the screen for its minimum time and faded it out (.slbOut), no copy is shown. */
(function(){
  try{
    var L=document.getElementById('loading');if(!L)return;
    var img=L.querySelector('.slbLogo img');
    if(img&&img.complete&&!img.naturalWidth)L.classList.add('noimg');
    if(img)img.addEventListener('error',function(){L.classList.add('noimg')});
    var tag=L.querySelector('.tag'),tag0=tag?tag.textContent:'';
    if(tag&&window.MutationObserver)new MutationObserver(function(){if(tag.textContent!==tag0)L.classList.add('err')}).observe(tag,{childList:true,characterData:true,subtree:true});
    function vis(){L.classList.toggle('hid',!!document.hidden)}
    document.addEventListener('visibilitychange',vis);vis();
    var par=L.parentNode,done=false;
    if(!par||!window.MutationObserver)return;
    var mo=new MutationObserver(function(){
      if(done||L.isConnected)return;done=true;mo.disconnect();document.removeEventListener('visibilitychange',vis);
      if(L.classList.contains('slbOut'))return; /* up74: boot_progress.js already held and faded the screen out itself */
      try{
        var c=L.cloneNode(true);c.id='slBootFade';c.classList.remove('hid');c.setAttribute('aria-hidden','true');
        var n=c.querySelector('noscript');if(n)n.remove();
        document.body.appendChild(c);
        requestAnimationFrame(function(){requestAnimationFrame(function(){c.classList.add('out')})});
        var gone=function(){if(c.parentNode)c.parentNode.removeChild(c)};
        c.addEventListener('transitionend',gone);setTimeout(gone,700);
      }catch(e){}
    });
    mo.observe(par,{childList:true});
  }catch(e){}
})();

;
/* boot_progress.js */
/* up67: real loading progress for the boot screen (#loading). Never delays or blocks the game: it only watches.
   Progress = bytes of the files the page really has to load before game.js removes #loading (sizes measured from the
   build folder, replaced by the real size of each file as it finishes, seen through PerformanceObserver('resource')),
   plus a small share for game.js building the world. In-flight files are estimated from the measured download speed.
   The shown value only goes up, eases smoothly, stops at 97% at most and reaches 100% only when #loading is removed.
   Without PerformanceObserver it polls W.performance.getEntriesByType, and without that it runs on milestones only
   (page parsed, window load, game.js requested, #loading removed).
   up74: the screen stays up for a minimum time (MIN_MS, 7 s from the page opening; window.SL_BOOT_MIN_MS changes it).
   The bar fills smoothly over that time and never runs ahead of the real loading, so a slow load still waits for the
   game. game.js now hands the end of the screen to window.__slBootDone() instead of removing #loading itself: the bar
   eases from where it is to 100% at the minimum time (or right away when loading took longer), the screen fades out
   (.slbOut, 450 ms) and is then removed. While it holds, clicks and keys don't reach the menu behind it. Rotating tip
   lines sit under the bar. If this file never runs, game.js removes #loading at once exactly as before. */
(function(){
  'use strict';
  var W=window,D=document;
  /* BEGIN SIZES (generated by up67/tools/mkmanifest.py, bytes) */
  var SZ={"api:status":2000,"boot_logo.css":6321,"boot_logo.js":1768,"boot_progress.css":2000,"boot_progress.js":11900,"colossus.js":106281,"colossus_cam.js":17831,"colossus_cmd.js":14860,"colossus_core.js":66035,"colossus_crew.js":34744,"colossus_deckart.js":55266,"colossus_deckgfx.js":32040,"colossus_decks.js":17523,"colossus_gfx.js":50375,"colossus_hud.js":23037,"colossus_int.js":23700,"colossus_lay.js":39507,"colossus_lifts.js":25674,"colossus_nav.js":10348,"colossus_site.js":8926,"colossus_ui.js":31179,"game.js":1573387,"index.html":20688,"jutsu_names.js":114311,"logo.jpg":188089,"marks_body.js":32342,"menu3.js":24415,"slnet.js":15601,"story_boot.js":7796,"story_launch.js":56311,"styles.css":157432};
  var DEPS={"colossus.js":["colossus_cam.js","colossus_cmd.js","colossus_core.js","colossus_crew.js","colossus_deckart.js","colossus_deckgfx.js","colossus_decks.js","colossus_gfx.js","colossus_int.js","colossus_lay.js","colossus_lifts.js","colossus_nav.js","colossus_site.js","colossus_ui.js"]};
  /* END SIZES */
  var INIT_SHARE=0.1,CAP=97,DEF_W=20000;
  var cfg=W.__slBootProgCfg||{};
  var MIN_MS=(function(){var v=cfg.minMs!=null?cfg.minMs:W.SL_BOOT_MIN_MS;v=Number(v);return isFinite(v)&&v>=0?Math.min(20000,v):7000})();
  var OUT_MS=450,TIP_MS=2800;
  var TIPS=['Tip: new reward codes show up in the Update Log.','Tip: redeem codes with the \ud83c\udf81 button on the main menu.',
    'Five hidden villages. One legacy.','Train hard. Every mission makes you stronger.','Tip: link a cloud save to keep your shinobi safe.',
    'Your village. Your power. Your legacy.','Tip: clan scrolls and rerolls can change your destiny.','Stay sharp, shinobi. The world is almost ready.'];
  var readyAt=0,endAt=0,holdFrom=0,holding=false,faded=false,tipEl=null,tipI=-1,tipT=0;
  var now=cfg.now||function(){return (W.performance&&W.performance.now)?W.performance.now():Date.now()};
  var raf=cfg.raf||W.requestAnimationFrame||function(f){return setTimeout(function(){f(now())},50)};
  var items={},order=[],T0=now(),shown=0,stage='',finished=false,stopped=false,L=null,els=null,gameAsked=false,last=T0,initT=0,lastFl=-1;
  var rm=false;try{rm=!!(W.matchMedia&&W.matchMedia('(prefers-reduced-motion: reduce)').matches)}catch(e){}

  function keyOf(u){
    try{var p=String(u).split('#')[0].split('?')[0];if(/\/api\/status$/.test(p))return 'api:status';
      var o=String(u).match(/^https?:\/\/[^\/]+/);if(o&&W.location&&o[0]!==W.location.origin)return '';
      var b=p.slice(p.lastIndexOf('/')+1);return b||'index.html'}catch(e){return ''}
  }
  function add(k,started,opt){
    if(!k||items[k])return items[k];
    var it={k:k,w:SZ[k]||DEF_W,got:0,done:false,s:!!started,t0:started?now():0,opt:!!opt};items[k]=it;order.push(k);return it;
  }
  function start(k){var it=items[k]||add(k,false);if(it&&!it.s){it.s=true;it.t0=now()}return it}
  function finish(k,size,fromEntry){
    var it=items[k];if(!it){if(!fromEntry||!(size>0)||finished)return;it=add(k,true)}
    if(it.done)return;it.done=true;it.got=size>0?size:it.w;if(!it.s){it.s=true;it.t0=now()}
  }
  /* download speed, bytes per ms, measured from finished requests */
  var netB=0,netT=0,cacheN=0;
  function speed(){
    if(netB>20000&&netT>0)return Math.max(30,netB/netT);
    if(cacheN&&netB<20000)return 40000;
    var c=W.navigator&&W.navigator.connection;if(c&&c.downlink>0)return Math.max(30,c.downlink*125);
    return 600;
  }
  function latency(){if(cacheN&&netB<20000)return 10;var c=W.navigator&&W.navigator.connection;return c&&c.rtt>0?c.rtt*2:150}
  var seen={};
  function entry(e){
    if(!e||!e.name||finished)return;var id=e.name+'|'+e.startTime;if(seen[id])return;seen[id]=1;
    var k=keyOf(e.name);if(!k)return;
    var size=e.decodedBodySize||e.encodedBodySize||0,tr=e.transferSize;
    if(tr===0&&size>0)cacheN++;else if(e.encodedBodySize>0&&e.responseEnd>e.startTime){netB+=e.encodedBodySize;netT+=e.responseEnd-e.startTime}
    if(k==='game.js'){gameAsked=true;var gq=String(e.name).split('?')[1]||'';gv[gq]=size||1;var g0=gameScript();if(g0&&gq!==(String(g0.getAttribute('src')).split('?')[1]||''))return}
    var known=!!items[k];
    if(!known&&!(size>0))return; /* unknown and empty: nothing to count */
    if(!known&&/^(api:|version\.json)/.test(k))return;
    finish(k,size,true);
  }
  function poll(){try{var a=W.performance&&W.performance.getEntriesByType&&W.performance.getEntriesByType('resource');if(a)for(var i=0;i<a.length;i++)entry(a[i])}catch(e){}}
  var po=null,usePoll=false;
  function watchEntries(){
    var P=W.PerformanceObserver;
    if(P&&!cfg.noPO){
      try{po=new P(function(l){var a=l.getEntries();for(var i=0;i<a.length;i++)entry(a[i])});
        try{po.observe({type:'resource',buffered:true})}catch(e){po.observe({entryTypes:['resource']})}
        poll();return}catch(e){po=null}
    }
    usePoll=!!(W.performance&&W.performance.getEntriesByType);poll();
  }
  /* what the page loads: scripts, stylesheets, preloads, the logo, colossus module graph, the status check, game.js */
  function scan(){
    var i,n,k;
    var ss=D.querySelectorAll?D.querySelectorAll('script[src],link[rel~="stylesheet"][href],link[rel="preload"][href],#loading img[src]'):[];
    for(i=0;i<ss.length;i++){n=ss[i];k=keyOf(n.getAttribute('src')||n.getAttribute('href'));if(!k)continue;
      if(k==='game.js'){gameAsked=true;start(k);continue}
      if(!items[k]){add(k,true,false);if(DEPS[k])for(var j=0;j<DEPS[k].length;j++)add(DEPS[k][j],true,true)}}
  }
  function navSize(){try{var a=W.performance.getEntriesByType('navigation')[0];return a&&(a.decodedBodySize||a.encodedBodySize)||0}catch(e){return 0}}
  function onLoadEvt(){ /* window load: every static file of the page is in; drop the optional ones that never came */
    for(var i=0;i<order.length;i++){var it=items[order[i]];if(it.done||it.k==='game.js'||it.k==='api:status')continue;
      if(it.opt&&(po||usePoll))it.drop=true;else finish(it.k,0,false)}
  }
  function compute(t){
    var tot=0,got=0,sp=speed(),lat=latency(),gameDone=false;
    for(var i=0;i<order.length;i++){var it=items[order[i]];if(it.drop)continue;
      if(it.done){tot+=it.got;got+=it.got;if(it.k==='game.js')gameDone=true;continue}
      tot+=it.w;if(it.s){var eta=lat+it.w/sp,e=t-it.t0;got+=it.w*0.9*(1-Math.exp(-e/eta))}}
    var f=tot>0?got/tot:0,init=0;
    if(gameDone&&gameAsked){if(!initT)initT=t;init=0.5+0.4*(1-Math.exp(-(t-initT)/800))}
    var p=100*((1-INIT_SHARE)*f+INIT_SHARE*init);
    return {p:Math.min(CAP,p),gameDone:gameDone};
  }
  function pickStage(c){
    var st=items['api:status'],g=items['game.js'];
    if(shown>=95)return 'Almost ready\u2026';
    if(c.gameDone&&gameScript())return 'Building the world\u2026';
    if(g&&g.s&&!g.done)return 'Loading game code\u2026';
    if(st&&!st.done)return staticLeft()?'Loading game files\u2026':'Checking the server\u2026';
    return 'Loading game files\u2026';
  }
  function staticLeft(){for(var i=0;i<order.length;i++){var it=items[order[i]];if(!it.done&&!it.drop&&it.k!=='game.js'&&it.k!=='api:status')return true}return false}
  var gs=null;
  var gv={};
  function gameScript(){if(gs)return gs;try{var a=D.querySelectorAll('script[src]');for(var i=0;i<a.length;i++)if(keyOf(a[i].getAttribute('src'))==='game.js'&&a[i].type==='module'){gs=a[i];break}}catch(e){}
    if(gs){var q=String(gs.getAttribute('src')).split('?')[1]||'',g=items['game.js'];if(g&&g.done&&!gv[q]){g.done=false;g.got=0;g.s=true;g.t0=now()}else if(g&&!g.done&&gv[q])finish('game.js',gv[q],false)}
    return gs}
  function paint(root,v,txt){
    if(!root)return;var f=root.querySelector('.slbFill'),p=root.querySelector('.slbPct'),s=root.querySelector('.slbStage'),pb=root.querySelector('.slbProg');
    if(f)f.style.transform='scaleX('+(v/100).toFixed(4)+')';
    if(p)p.textContent=Math.floor(v)+'%';
    if(s&&txt!=null)s.textContent=txt;
    if(pb)pb.setAttribute('aria-valuenow',String(Math.floor(v)));
  }
  function tick(t){
    if(finished||stopped)return;
    if(typeof t!=='number')t=now();
    if(L&&!L.isConnected){done();return}
    if(L&&L.classList.contains('err')){stopped=true;return}
    if(usePoll)poll();
    if(!items['api:status'].done&&gameScript())finish('api:status',0,false);
    if(gameScript()){gameAsked=true;start('game.js')}
    var c=compute(t),dt=Math.max(0,Math.min(250,t-last));last=t;
    if(holding){holdTick(t);return}
    c.p=Math.min(c.p,timeCap(t));
    if(c.p>shown){var gap=c.p-shown,step=rm?gap:Math.max(gap*(1-Math.exp(-dt/90)),Math.min(gap,dt*0.15));shown=Math.min(CAP,shown+step)}
    var s=pickStage(c);
    var fl=Math.floor(shown);if(fl!==lastFl||s!==stage||!rm){paint(L,shown,s!==stage?s:null);stage=s;lastFl=fl}
    raf(tick);
  }
  /* up74: the bar may not run ahead of the minimum time; eases out so it still moves near the end */
  function timeCap(t){if(!(MIN_MS>0))return CAP;var x=Math.max(0,Math.min(1,t/MIN_MS));return CAP*(1-Math.pow(1-x,1.35))}
  function ease(k){k=Math.max(0,Math.min(1,k));return k*k*(3-2*k)}
  function holdTick(t){
    if(finished||stopped)return;
    var span=Math.max(1,endAt-readyAt),k=Math.min(1,(t-readyAt)/span);
    var v=rm?(k>=1?100:Math.max(shown,holdFrom)):holdFrom+(100-holdFrom)*ease(k);if(v>shown)shown=Math.min(100,v);
    var s=k>=1?'Ready':'Almost ready\u2026';paint(L,shown,s!==stage?s:null);stage=s;
    if(t>=endAt){finish2();return}
    raf(holdTick);
  }
  function blockKey(e){if(!holding||faded)return;try{if(e.key==='F5'||e.key==='F12'||e.ctrlKey||e.metaKey)return;e.preventDefault();e.stopImmediatePropagation();e.stopPropagation()}catch(x){}}
  function unhookKeys(){try{W.removeEventListener('keydown',blockKey,true);W.removeEventListener('keyup',blockKey,true)}catch(e){}}
  /* game.js calls this where it used to remove #loading. true = this script ends the screen; false = game.js removes it */
  function ready(){
    try{
      if(finished||stopped||holding||!L||!L.isConnected||!L.parentNode)return false;
      var t=now();readyAt=t;holdFrom=shown;holding=true;
      endAt=Math.max(MIN_MS,t+(rm?0:420));
      L.classList.add('slbHold');L.setAttribute('aria-busy','true');
      try{W.addEventListener('keydown',blockKey,true);W.addEventListener('keyup',blockKey,true)}catch(e){}
      setTimeout(function(){finish2()},Math.max(0,endAt-t)+30);   /* also when the tab is hidden and frames stop */
      setTimeout(function(){remove()},Math.max(0,endAt-t)+OUT_MS+4000);   /* never stays up for good */
      raf(holdTick);return true;
    }catch(e){holding=false;return false}
  }
  function finish2(){
    if(faded||finished)return;faded=true;shown=100;
    try{paint(L,100,'Ready');stage='Ready';L.classList.add('slbOut')}catch(e){}
    setTimeout(function(){remove()},rm?120:OUT_MS);
  }
  function remove(){unhookKeys();if(tipT)clearTimeout(tipT);try{if(L&&L.parentNode)L.parentNode.removeChild(L)}catch(e){}if(L&&!L.isConnected)done()}
  function tips(){
    try{
      if(!L||!D.createElement||!L.querySelector)return;var pb=L.querySelector('.slbProg');if(!pb||!pb.parentNode)return;
      tipEl=D.createElement('p');tipEl.className='slbTip';tipEl.setAttribute('aria-live','off');
      if(pb.nextSibling)pb.parentNode.insertBefore(tipEl,pb.nextSibling);else pb.parentNode.appendChild(tipEl);
      tipI=Math.floor(Math.random()*TIPS.length)-1;
      var next=function(){if(finished||stopped||!tipEl)return;tipI=(tipI+1)%TIPS.length;tipEl.textContent=TIPS[tipI];
        tipEl.classList.remove('on');void tipEl.offsetWidth;tipEl.classList.add('on');tipT=setTimeout(next,TIP_MS)};
      tipT=setTimeout(next,900);
    }catch(e){}
  }
  function done(){
    if(finished)return;finished=true;var from=shown;shown=100;holding=false;unhookKeys();if(tipT)clearTimeout(tipT);
    if(faded)return;   /* up74: this script already faded the screen out itself, no copy needed */
    try{if(po)po.disconnect()}catch(e){}
    paint(L,100,'Ready');
    /* boot_logo.js shows a 300 ms fade copy (#slBootFade): sweep its bar from where it was to 100% */
    setTimeout(function(){
      var c=D.getElementById&&D.getElementById('slBootFade');if(!c)return;
      if(rm){paint(c,100,'Ready');return}
      var f=c.querySelector('.slbFill');paint(c,from,'Ready');if(f){f.style.transition='none';void f.offsetWidth;f.style.transition=''}
      var t0=now();(function step(){var k=Math.min(1,(now()-t0)/200);paint(c,from+(100-from)*k,null);if(k<1&&c.isConnected!==false)raf(step)})();
    },0);
  }
  function preload(){
    /* boot speed: fetch game.js while the server check runs. modulepreload only downloads and parses, never runs,
       so load order is unchanged. Skipped when the game is gated, on phones that will see the mobile lock, or when
       game.js was already requested. Opt out with window.SL_BOOT_PRELOAD=false. */
    try{
      if(W.SL_BOOT_PRELOAD===false||gameScript()||!W.SL_BUILD)return;
      if(W.__SL_GATE&&W.__SL_GATE.on)return;
      var mob=false;try{mob=!!(W.__slIsMob&&W.__slIsMob())}catch(e){}
      if(mob){var oc='';try{oc=W.sessionStorage.getItem('shinobi_owner_code_session')||W.localStorage.getItem('shinobi_owner_login')||''}catch(e){}if(!oc)return}
      var r=D.createElement('link');if(!(r.relList&&r.relList.supports&&r.relList.supports('modulepreload')))return;
      r.rel='modulepreload';r.href='game.js?v='+W.SL_BUILD;r.id='slGamePre';D.head.appendChild(r);start('game.js');
    }catch(e){}
  }
  var booted=false;
  function boot(){
    if(booted)return;L=D.getElementById('loading');if(!L||!L.querySelector('.slbProg .slbPct'))return;booted=true;
    L.classList.add('slbP');
    add('index.html',true);finish('index.html',navSize(),false);
    add('api:status',true);add('game.js',false);
    scan();watchEntries();preload();
    if(D.readyState==='complete')onLoadEvt();else W.addEventListener('load',onLoadEvt);
    if(W.MutationObserver&&L.parentNode)new W.MutationObserver(function(){if(!L.isConnected)done()}).observe(L.parentNode,{childList:true});
    if(W.MutationObserver&&D.body)new W.MutationObserver(function(){if(gameScript()){gameAsked=true;start('game.js');if(!items['api:status'].done)finish('api:status',0,false)}}).observe(D.body,{childList:true});
    W.__slBootDone=ready;tips();
    paint(L,0,'Loading game files\u2026');stage='Loading game files\u2026';last=now();raf(tick);
  }
  W.__slBootProg={state:function(){return {shown:shown,stage:stage,finished:finished,stopped:stopped,items:items,speed:speed(),holding:holding,faded:faded,readyAt:readyAt,endAt:endAt,min:MIN_MS,tip:tipEl?tipEl.textContent:''}},tick:tick,done:done,ready:ready,timeCap:timeCap,TIPS:TIPS};
  /* start as soon as #loading and SL_BUILD exist (this file is async), scan again once the page is parsed */
  function tryBoot(){try{if(booted)return;var l=D.getElementById('loading');if(l&&l.querySelector('.slbProg .slbPct')&&(W.SL_BUILD||D.readyState!=='loading'))boot();else if(D.readyState==='loading')setTimeout(tryBoot,15)}catch(e){}}
  try{D.addEventListener('DOMContentLoaded',function(){if(!booted)boot();else if(!finished)scan()});tryBoot()}catch(e){}
})();

;
/* jutsu_names.js */
/* up59 jutsu_names.js: the owner's reworked names and descriptions for the 489 Shinobi-world techniques (rework.csv).
   Display text only. Ids, save keys, unlock logic, stats, hotkeys and network messages are untouched: every table is
   patched in place by id after it is built, so old saves (which store ids) load and simply show the new names.
   Loaded as a classic script from index.html before game.js; game.js and the modules call into window.__slJN:
     game({JUTSU,DOJUTSU,EVOS,BEASTS,POWERS,W2,CINE})   game.js, just before boot (all tables built)
     mod(name, tables)                                   end of dojutsu2.js, eyecat.js, sage.js, marks.js, summon2.js,
                                                         susanoo2.js, bx.js (each module's own tables)
     find(table, query, loose)                           owner commands (givejutsu, slot ...): old names still resolve
   Soul Society, test-server and Zord abilities are not in the table and are never touched.
   Generated by up59/src_gen.py from jutsu_list/rework.csv; edit the CSV and regenerate, not this file. */
(function(){
  var W = typeof window !== "undefined" ? window : globalThis;
  if(W.__slJN && W.__slJN.ver === "up59") return;
  // [id, where, key, new name, new description, old name]
  var ROWS = [["cel_chains","J","cel_chains","Astral Art \u2014 Celestial Bindings","Golden chains of divine energy burst from the ground and bind every enemy around your target for 3.5 s.","Celestial Chains"],["cel_authority","J","cel_authority","Astral Art \u2014 Creation Authority","Create six celestial blades that orbit you and fire at enemies, and a divine barrier that blocks 40% of damage for 6 s.","Creation Authority"],["cel_heavenly","J","cel_heavenly","Astral Art \u2014 Creation of the Heavenly Realm","ULTIMATE. Your complete celestial power creates a heavenly domain 30 m wide for 15 s: the world turns into a celestial dimension, your techniques deal double damage and cost no cooldown time, enemies inside are slowed, cannot use jutsu and are crushed by divine pressure.","Creation of the Heavenly Realm"],["cel_judgment","J","cel_judgment","Astral Art \u2014 Divine Judgement","A pillar of overwhelming celestial chakra crashes down on your target, then erupts in a ring of light.","Divine Judgment"],["cel_godspeed","J","cel_godspeed","Astral Art \u2014 Divine Speed","For 6 s you move at +80% speed, dodge freely and leave afterimages of light.","Godspeed"],["cel_devourer","J","cel_devourer","Astral Art \u2014 Heavenly Absorption","For 5 s every chakra technique that hits you is absorbed: no damage, and you gain its chakra.","Heavenly Devourer"],["cel_rupture","J","cel_rupture","Astral Art \u2014 Space-Time Riftbreak","Tear open a dimensional portal: you vanish, reappear behind your target and the rift collapses on everything nearby.","Space-Time Rupture"],["cel_dominion","J","cel_dominion","Astral Art \u2014 Universal Control","Seize gravity itself: every enemy within 16 m is lifted into the air, crushed together, then slammed into the ground.","Universal Dominion"],["tj_pursuit","J","tj_pursuit","Clan Technique \u2014 Absolute Chase","Heavenly Monster: dash up to 22 m to the enemy you face, untouchable for a moment, with a guaranteed follow-up strike.","Absolute Pursuit"],["cl_uzumaki_1","J","cl_uzumaki_1","Clan Technique \u2014 Adamantine Sealing Bindings","Unblockable: damages and stuns every enemy within 9 m (13 m ult) for 3.2 s (1.8 s on bosses).","Adamantine Sealing Chains"],["cb_hyuga_1","J","cb_hyuga_1","Clan Technique \u2014 Air Palm Shot","Fires a fast glowing orb (22 m/s) that explodes on impact for AoE damage in a 3.6 m radius (x1.6 for ultimates).","Air Palm Shot"],["cl_otsutsuki_3","J","cl_otsutsuki_3","Clan Technique \u2014 Amenominaka","Opens a vortex 7 m ahead that pulls non-boss enemies within 8 m (11 m ult) for 1.2 s, then detonates (unblockable).","Amenominaka"],["cb_tetsu_4","J","cb_tetsu_4","Clan Technique \u2014 Anvil Drop","Burst around the caster: unblockable AoE in 6.5 m (10 m ult), launches enemies, brief invulnerability.","Anvil Drop"],["cb_raiko_3","J","cb_raiko_3","Clan Technique \u2014 Arc Lance","A piercing wave that hits every enemy in a straight line 20 m long (30 m and unblockable for ultimates).","Arc Lance"],["tj_arsenal","J","tj_arsenal","Clan Technique \u2014 Arsenal Mastery","The Hoard Wyrm spits out your next stored weapon with a swap-strike.","Arsenal Mastery"],["cl_sarutobi_1","J","cl_sarutobi_1","Clan Technique \u2014 Ash Pile Burning","Burst around the caster: unblockable AoE in 6.5 m (10 m ult), launches enemies, brief invulnerability.","Ash Pile Burning"],["cl_uzumaki_2","J","cl_uzumaki_2","Clan Technique \u2014 Barrier Seal","Barrier for 6 s (9 s ult): -40% damage taken (-55% ult), destroys enemy projectiles within 9 m, pulses damage in 4 m (7 m ult).","Barrier Seal"],["cl_inuzuka_2","J","cl_inuzuka_2","Clan Technique \u2014 Beast Mimicry","Barrier for 6 s (9 s ult): -40% damage taken (-55% ult), destroys enemy projectiles within 9 m, pulses damage in 4 m (7 m ult).","Beast Mimicry"],["cb_aburame_1","J","cb_aburame_1","Clan Technique \u2014 Beetle Shot","Fires a fast glowing orb (22 m/s) that explodes on impact for AoE damage in a 3.6 m radius (x1.6 for ultimates).","Beetle Shot"],["rm_blackflame","J","rm_blackflame","Clan Technique \u2014 Black Flame","Black fire bursts in a 7 m area and burns 8 a second for 4 s.","Black Flame"],["cb_kuro_4","J","cb_kuro_4","Clan Technique \u2014 Black Mist","Opens a vortex 7 m ahead that pulls non-boss enemies within 8 m (11 m ult) for 1.2 s, then detonates (unblockable).","Black Mist"],["cb_fuma_2","J","cb_fuma_2","Clan Technique \u2014 Blade Wire","Unblockable: damages and stuns every enemy within 9 m (13 m ult) for 3.2 s (1.8 s on bosses).","Blade Wire"],["cb_yuki_3","J","cb_yuki_3","Clan Technique \u2014 Blizzard Ring","Opens a vortex 7 m ahead that pulls non-boss enemies within 8 m (11 m ult) for 1.2 s, then detonates (unblockable).","Blizzard Ring"],["cl_ketsuryu_1","J","cl_ketsuryu_1","Clan Technique \u2014 Blood Lance","A piercing wave that hits every enemy in a straight line 20 m long (30 m and unblockable for ultimates).","Blood Lance"],["cb_ketsuryu_1","J","cb_ketsuryu_1","Clan Technique \u2014 Blood Needle","Fires a fast glowing orb (22 m/s) that explodes on impact for AoE damage in a 3.6 m radius (x1.6 for ultimates).","Blood Needle"],["cl_petal_2","J","cl_petal_2","Clan Technique \u2014 Blossom Prison","Unblockable: damages and stuns every enemy within 9 m (13 m ult) for 3.2 s (1.8 s on bosses).","Blossom Prison"],["cl_kaguya_1","J","cl_kaguya_1","Clan Technique \u2014 Bone Bullets","Fires a fast glowing orb (22 m/s) that explodes on impact for AoE damage in a 3.6 m radius (x1.6 for ultimates).","Bone Bullets"],["cb_kaguya_4","J","cb_kaguya_4","Clan Technique \u2014 Bone Shell","Barrier for 6 s (9 s ult): -40% damage taken (-55% ult), destroys enemy projectiles within 9 m, pulses damage in 4 m (7 m ult).","Bone Shell"],["bonedance","J","bonedance","Clan Technique \u2014 Bone Spear Dance","Ring of bone spears erupts, then +40% melee damage for 8 s.","Bone Spear Dance"],["cb_aburame_2","J","cb_aburame_2","Clan Technique \u2014 Carapace","Barrier for 6 s (9 s ult): -40% damage taken (-55% ult), destroys enemy projectiles within 9 m, pulses damage in 4 m (7 m ult).","Carapace"],["cb_otsutsuki_4","J","cb_otsutsuki_4","Clan Technique \u2014 Celestial Palm","Burst around the caster: unblockable AoE in 6.5 m (10 m ult), launches enemies, brief invulnerability.","Celestial Palm"],["cb_celestial_3","J","cb_celestial_3","Clan Technique \u2014 Celestial Rain","Calls down up to 6 strikes (10 for ultimates) on enemies within 10 m (14 m ult), each a 2.6 m blast.","Celestial Rain"],["cb_tetsu_2","J","cb_tetsu_2","Clan Technique \u2014 Chain Hook","Unblockable: damages and stuns every enemy within 9 m (13 m ult) for 3.2 s (1.8 s on bosses).","Chain Hook"],["cl_otsutsuki_2","J","cl_otsutsuki_2","Clan Technique \u2014 Chakra Absorption","Barrier for 6 s (9 s ult): -40% damage taken (-55% ult), destroys enemy projectiles within 9 m, pulses damage in 4 m (7 m ult).","Chakra Absorption"],["cl_karma_1","J","cl_karma_1","Clan Technique \u2014 Chakra Absorption","Barrier for 6 s (9 s ult): -40% damage taken (-55% ult), destroys enemy projectiles within 9 m, pulses damage in 4 m (7 m ult).","Chakra Absorption"],["cl_aburame_2","J","cl_aburame_2","Clan Technique \u2014 Chakra Drain Bugs","Unblockable: damages and stuns every enemy within 9 m (13 m ult) for 3.2 s (1.8 s on bosses).","Chakra Drain Bugs"],["cl_hoshino_1","J","cl_hoshino_1","Clan Technique \u2014 Chakra Pulse","Burst around the caster: unblockable AoE in 6.5 m (10 m ult), launches enemies, brief invulnerability.","Chakra Pulse"],["cb_inuzuka_1","J","cb_inuzuka_1","Clan Technique \u2014 Claw Rush","Invulnerable dash forward (0.4 s, 0.55 s ult) hitting every enemy passed through.","Claw Rush"],["cb_hyuga_4","J","cb_hyuga_4","Clan Technique \u2014 Clear Sky Dome","Barrier for 6 s (9 s ult): -40% damage taken (-55% ult), destroys enemy projectiles within 9 m, pulses damage in 4 m (7 m ult).","Clear Sky Dome"],["cb_vex_4","J","cb_vex_4","Clan Technique \u2014 Collapse","Opens a vortex 7 m ahead that pulls non-boss enemies within 8 m (11 m ult) for 1.2 s, then detonates (unblockable).","Collapse"],["cb_hoshino_2","J","cb_hoshino_2","Clan Technique \u2014 Comet Dash","Invulnerable dash forward (0.4 s, 0.55 s ult) hitting every enemy passed through.","Comet Dash"],["cb_hoshino_3","J","cb_hoshino_3","Clan Technique \u2014 Constellation Rain","Calls down up to 6 strikes (10 for ultimates) on enemies within 10 m (14 m ult), each a 2.6 m blast.","Constellation Rain"],["cb_tsukino_4","J","cb_tsukino_4","Clan Technique \u2014 Crescent Rain","Calls down up to 6 strikes (10 for ultimates) on enemies within 10 m (14 m ult), each a 2.6 m blast.","Crescent Rain"],["cb_ketsuryu_2","J","cb_ketsuryu_2","Clan Technique \u2014 Crimson Chain","Unblockable: damages and stuns every enemy within 9 m (13 m ult) for 3.2 s (1.8 s on bosses).","Crimson Chain"],["cb_uchiha_2","J","cb_uchiha_2","Clan Technique \u2014 Crimson Gaze Lock","Unblockable: damages and stuns every enemy within 9 m (13 m ult) for 3.2 s (1.8 s on bosses).","Crimson Gaze Lock"],["cl_ketsuryu_2","J","cl_ketsuryu_2","Clan Technique \u2014 Crimson Regeneration","Heals 30% of max HP (50% ult) and damages enemies within 5 m.","Crimson Regeneration"],["cl_uchiha_2","J","cl_uchiha_2","Clan Technique \u2014 Crow Genjutsu","Unblockable: damages and stuns every enemy within 9 m (13 m ult) for 3.2 s (1.8 s on bosses).","Crow Genjutsu"],["cb_kaze_3","J","cb_kaze_3","Clan Technique \u2014 Cyclone Ring","Opens a vortex 7 m ahead that pulls non-boss enemies within 8 m (11 m ult) for 1.2 s, then detonates (unblockable).","Cyclone Ring"],["cl_arashi_2","J","cl_arashi_2","Clan Technique \u2014 Cyclone Strike","Opens a vortex 7 m ahead that pulls non-boss enemies within 8 m (11 m ult) for 1.2 s, then detonates (unblockable).","Cyclone Strike"],["cb_amateru_2","J","cb_amateru_2","Clan Technique \u2014 Dawn Mend","Heals 30% of max HP (50% ult) and damages enemies within 5 m.","Dawn Mend"],["an_authority","J","an_authority","Clan Technique \u2014 Demon King Authority","A seven-ring circle presses down on 9 m: knock-up, 40% slow for 3 s, and every cast inside is cancelled.","Demon King Authority"],["cl_venture_2","J","cl_venture_2","Clan Technique \u2014 Dimension Crush","Burst around the caster: unblockable AoE in 6.5 m (10 m ult), launches enemies, brief invulnerability.","Dimension Crush"],["cl_ryujin_2","J","cl_ryujin_2","Clan Technique \u2014 Dragon Breath","A piercing wave that hits every enemy in a straight line 20 m long (30 m and unblockable for ultimates).","Dragon Breath"],["cb_ryujin_2","J","cb_ryujin_2","Clan Technique \u2014 Dragon Claw","Invulnerable dash forward (0.4 s, 0.55 s ult) hitting every enemy passed through.","Dragon Claw"],["cl_ryujin_1","J","cl_ryujin_1","Clan Technique \u2014 Dragon Fang Rush","Invulnerable dash forward (0.4 s, 0.55 s ult) hitting every enemy passed through.","Dragon Fang"],["cb_celestial_4","J","cb_celestial_4","Clan Technique \u2014 Dragon Sun","Burst around the caster: unblockable AoE in 6.5 m (10 m ult), launches enemies, brief invulnerability.","Dragon Sun"],["cb_nara_2","J","cb_nara_2","Clan Technique \u2014 Dusk Snare","Unblockable: damages and stuns every enemy within 9 m (13 m ult) for 3.2 s (1.8 s on bosses).","Dusk Snare"],["cl_tetsu_1","J","cl_tetsu_1","Clan Technique \u2014 Earth Armor","Barrier for 6 s (9 s ult): -40% damage taken (-55% ult), destroys enemy projectiles within 9 m, pulses damage in 4 m (7 m ult).","Earth Armor"],["cb_uchiha_1","J","cb_uchiha_1","Clan Technique \u2014 Ember Talon","Fires a fast glowing orb (22 m/s) that explodes on impact for AoE damage in a 3.6 m radius (x1.6 for ultimates).","Ember Talon"],["cl_petal_3","J","cl_petal_3","Clan Technique \u2014 Eternal Bloom","Heals 30% of max HP (50% ult) and damages enemies within 5 m.","Eternal Bloom"],["cl_inuzuka_1","J","cl_inuzuka_1","Clan Technique \u2014 Fang Rush Over Fang Rush","Invulnerable dash forward (0.4 s, 0.55 s ult) hitting every enemy passed through.","Fang Over Fang"],["cb_akimichi_3","J","cb_akimichi_3","Clan Technique \u2014 Feast Recovery","Heals 30% of max HP (50% ult) and damages enemies within 5 m.","Feast Recovery"],["cl_sarutobi_2","J","cl_sarutobi_2","Clan Technique \u2014 Fire Dragon Bullet","Fires a fast glowing orb (22 m/s) that explodes on impact for AoE damage in a 3.6 m radius (x1.6 for ultimates).","Fire Dragon Bullet"],["cb_sarutobi_1","J","cb_sarutobi_1","Clan Technique \u2014 Flame Shuriken","Fires a fast glowing orb (22 m/s) that explodes on impact for AoE damage in a 3.6 m radius (x1.6 for ultimates).","Flame Shuriken"],["cb_venture_1","J","cb_venture_1","Clan Technique \u2014 Fold Shot","Fires a fast glowing orb (22 m/s) that explodes on impact for AoE damage in a 3.6 m radius (x1.6 for ultimates).","Fold Shot"],["cb_senju_4","J","cb_senju_4","Clan Technique \u2014 Forest Wall","Barrier for 6 s (9 s ult): -40% damage taken (-55% ult), destroys enemy projectiles within 9 m, pulses damage in 4 m (7 m ult).","Forest Wall"],["cl_shirogane_2","J","cl_shirogane_2","Clan Technique \u2014 Frost Lance","A piercing wave that hits every enemy in a straight line 20 m long (30 m and unblockable for ultimates).","Frost Lance"],["cb_shirogane_1","J","cb_shirogane_1","Clan Technique \u2014 Frost Shard","Fires a fast glowing orb (22 m/s) that explodes on impact for AoE damage in a 3.6 m radius (x1.6 for ultimates).","Frost Shard"],["cl_yuki_2","J","cl_yuki_2","Clan Technique \u2014 Frozen Prison","Unblockable: damages and stuns every enemy within 9 m (13 m ult) for 3.2 s (1.8 s on bosses).","Frozen Prison"],["cb_kaze_1","J","cb_kaze_1","Clan Technique \u2014 Gale Cutter","A piercing wave that hits every enemy in a straight line 20 m long (30 m and unblockable for ultimates).","Gale Cutter"],["cl_kaze_1","J","cl_kaze_1","Clan Technique \u2014 Gale Palm","A piercing wave that hits every enemy in a straight line 20 m long (30 m and unblockable for ultimates).","Gale Palm"],["cb_petal_4","J","cb_petal_4","Clan Technique \u2014 Garden Gale","Opens a vortex 7 m ahead that pulls non-boss enemies within 8 m (11 m ult) for 1.2 s, then detonates (unblockable).","Garden Gale"],["cb_akimichi_4","J","cb_akimichi_4","Clan Technique \u2014 Giant Palm","Burst around the caster: unblockable AoE in 6.5 m (10 m ult), launches enemies, brief invulnerability.","Giant Palm"],["cb_shirogane_4","J","cb_shirogane_4","Clan Technique \u2014 Glacier Heart","Barrier for 6 s (9 s ult): -40% damage taken (-55% ult), destroys enemy projectiles within 9 m, pulses damage in 4 m (7 m ult).","Glacier Heart"],["cb_venture_2","J","cb_venture_2","Clan Technique \u2014 Gravity Lock","Unblockable: damages and stuns every enemy within 9 m (13 m ult) for 3.2 s (1.8 s on bosses).","Gravity Lock"],["cl_uchiha_1","J","cl_uchiha_1","Clan Technique \u2014 Great Fireball Barrage","Fires a fast glowing orb (22 m/s) that explodes on impact for AoE damage in a 3.6 m radius (x1.6 for ultimates).","Great Fireball Barrage"],["rm_sage","J","rm_sage","Clan Technique \u2014 Great Sage: Analyze","Scan the target in a 20 m cone: 6 s of +12% damage taken, its element, weakness and resistance revealed.","Great Sage: Analyze"],["cb_mori_3","J","cb_mori_3","Clan Technique \u2014 Grove Bloom","Heals 30% of max HP (50% ult) and damages enemies within 5 m.","Grove Bloom"],["cb_arashi_2","J","cb_arashi_2","Clan Technique \u2014 Gust Shield","Barrier for 6 s (9 s ult): -40% damage taken (-55% ult), destroys enemy projectiles within 9 m, pulses damage in 4 m (7 m ult).","Gust Shield"],["grove","J","grove","Clan Technique \u2014 Healing Grove","Wooden pillars erupt around the user, hitting foes and healing 30% HP.","Healing Grove"],["cl_amateru_2","J","cl_amateru_2","Clan Technique \u2014 Healing Sunlight","Heals 30% of max HP (50% ult) and damages enemies within 5 m.","Healing Sunlight"],["cl_senju_2","J","cl_senju_2","Clan Technique \u2014 Healing Wood","Heals 30% of max HP (50% ult) and damages enemies within 5 m.","Healing Wood"],["cb_sarutobi_4","J","cb_sarutobi_4","Clan Technique \u2014 Hearth Fire","Heals 30% of max HP (50% ult) and damages enemies within 5 m.","Hearth Fire"],["cb_celestial_2","J","cb_celestial_2","Clan Technique \u2014 Heaven Ward","Barrier for 6 s (9 s ult): -40% damage taken (-55% ult), destroys enemy projectiles within 9 m, pulses damage in 4 m (7 m ult).","Heaven Ward"],["tj_exec","J","tj_exec","Clan Technique \u2014 Heavenly Execution","Heavenly Monster: three strikes (60 + 60 + 120).","Heavenly Execution"],["cb_otsutsuki_2","J","cb_otsutsuki_2","Clan Technique \u2014 Heavenly Seal","Unblockable: damages and stuns every enemy within 9 m (13 m ult) for 3.2 s (1.8 s on bosses).","Heavenly Seal"],["tj_strike","J","tj_strike","Clan Technique \u2014 Heavenly Strike","One blow from a body with no limits: ignores blocking, smashes guards (\u00d72.5 guard damage), staggers, cracks the ground.","Heavenly Strike"],["cb_aburame_4","J","cb_aburame_4","Clan Technique \u2014 Hive Cloud","Opens a vortex 7 m ahead that pulls non-boss enemies within 8 m (11 m ult) for 1.2 s, then detonates (unblockable).","Hive Cloud"],["cb_inuzuka_3","J","cb_inuzuka_3","Clan Technique \u2014 Hound Clones","Creates 3 clones (6 ult) in smoke that rush the nearest enemies within 22 m and strike.","Hound Clones"],["cl_akimichi_1","J","cl_akimichi_1","Clan Technique \u2014 Human Boulder","Invulnerable dash forward (0.4 s, 0.55 s ult) hitting every enemy passed through.","Human Boulder"],["cb_hyuga_3","J","cb_hyuga_3","Clan Technique \u2014 Hundred-Point Rush","Invulnerable dash forward (0.4 s, 0.55 s ult) hitting every enemy passed through.","Hundred-Point Rush"],["cb_arashi_4","J","cb_arashi_4","Clan Technique \u2014 Hurricane Eye","Opens a vortex 7 m ahead that pulls non-boss enemies within 8 m (11 m ult) for 1.2 s, then detonates (unblockable).","Hurricane Eye"],["cl_hozuki_2","J","cl_hozuki_2","Clan Technique \u2014 Hydrification","Barrier for 6 s (9 s ult): -40% damage taken (-55% ult), destroys enemy projectiles within 9 m, pulses damage in 4 m (7 m ult).","Hydrification"],["cb_yuki_4","J","cb_yuki_4","Clan Technique \u2014 Ice Bloom","Burst around the caster: unblockable AoE in 6.5 m (10 m ult), launches enemies, brief invulnerability.","Ice Bloom"],["cl_shirogane_1","J","cl_shirogane_1","Clan Technique \u2014 Ice Mirror","Barrier for 6 s (9 s ult): -40% damage taken (-55% ult), destroys enemy projectiles within 9 m, pulses damage in 4 m (7 m ult).","Ice Mirror"],["cl_yuki_1","J","cl_yuki_1","Clan Technique \u2014 Ice Needles","Calls down up to 6 strikes (10 for ultimates) on enemies within 10 m (14 m ult), each a 2.6 m blast.","Ice Needles"],["cb_uchiha_4","J","cb_uchiha_4","Clan Technique \u2014 Inferno Crown","Burst around the caster: unblockable AoE in 6.5 m (10 m ult), launches enemies, brief invulnerability.","Inferno Crown"],["gj_infinity","J","gj_infinity","Clan Technique \u2014 Infinity","A shell of stalled space for up to 4 s: hits on you \u221260%, projectiles stop in mid-air 2.5 m out and drop.","Infinity"],["cb_kuro_2","J","cb_kuro_2","Clan Technique \u2014 Ink Blade","Invulnerable dash forward (0.4 s, 0.55 s ult) hitting every enemy passed through.","Ink Blade"],["cl_aburame_1","J","cl_aburame_1","Clan Technique \u2014 Insect Swarm","Opens a vortex 7 m ahead that pulls non-boss enemies within 8 m (11 m ult) for 1.2 s, then detonates (unblockable).","Insect Swarm"],["cb_akimichi_2","J","cb_akimichi_2","Clan Technique \u2014 Iron Belly","Barrier for 6 s (9 s ult): -40% damage taken (-55% ult), destroys enemy projectiles within 9 m, pulses damage in 4 m (7 m ult).","Iron Belly"],["cb_tetsu_1","J","cb_tetsu_1","Clan Technique \u2014 Iron Fist Rush","Invulnerable dash forward (0.4 s, 0.55 s ult) hitting every enemy passed through.","Iron Fist Rush"],["cb_kaguya_3","J","cb_kaguya_3","Clan Technique \u2014 Ivory Thicket","Calls down up to 6 strikes (10 for ultimates) on enemies within 10 m (14 m ult), each a 2.6 m blast.","Ivory Thicket"],["cl_uchiha_3","J","cl_uchiha_3","Clan Technique \u2014 Izanagi Step","Invulnerable dash forward (0.4 s, 0.55 s ult) hitting every enemy passed through.","Izanagi Step"],["cb_karma_4","J","cb_karma_4","Clan Technique \u2014 Karma Flare","Burst around the caster: unblockable AoE in 6.5 m (10 m ult), launches enemies, brief invulnerability.","Karma Flare"],["cl_karma_3","J","cl_karma_3","Clan Technique \u2014 Karma Seal Pulse","Burst around the caster: unblockable AoE in 6.5 m (10 m ult), launches enemies, brief invulnerability.","Karma Seal Pulse"],["gk_ki","J","gk_ki","Clan Technique \u2014 Ki Blast","Fires a fast glowing orb (22 m/s) that explodes on impact for AoE damage in a 3.6 m radius (x1.6 for ultimates).","Ki Blast"],["cb_fuma_4","J","cb_fuma_4","Clan Technique \u2014 Kunai Rain","Calls down up to 6 strikes (10 for ultimates) on enemies within 10 m (14 m ult), each a 2.6 m blast.","Kunai Rain"],["gj_blue","J","gj_blue","Clan Technique \u2014 Lapse: Blue","A point of collapsing space up to 14 m ahead pulls every enemy within 5 m into its centre for 1.2 s (4 hits).","Lapse: Blue"],["cb_mori_1","J","cb_mori_1","Clan Technique \u2014 Leaf Dart","Fires a fast glowing orb (22 m/s) that explodes on impact for AoE damage in a 3.6 m radius (x1.6 for ultimates).","Leaf Dart"],["cl_raiko_1","J","cl_raiko_1","Clan Technique \u2014 Lightning Dash","Invulnerable dash forward (0.4 s, 0.55 s ult) hitting every enemy passed through.","Lightning Dash"],["cb_hozuki_2","J","cb_hozuki_2","Clan Technique \u2014 Liquid Body","Barrier for 6 s (9 s ult): -40% damage taken (-55% ult), destroys enemy projectiles within 9 m, pulses damage in 4 m (7 m ult).","Liquid Body"],["cb_nara_3","J","cb_nara_3","Clan Technique \u2014 Long Shadow Cut","A piercing wave that hits every enemy in a straight line 20 m long (30 m and unblockable for ultimates).","Long Shadow Cut"],["cl_tsukino_2","J","cl_tsukino_2","Clan Technique \u2014 Lunar Crescent","A piercing wave that hits every enemy in a straight line 20 m long (30 m and unblockable for ultimates).","Lunar Crescent"],["cb_tsukino_2","J","cb_tsukino_2","Clan Technique \u2014 Lunar Veil","Barrier for 6 s (9 s ult): -40% damage taken (-55% ult), destroys enemy projectiles within 9 m, pulses damage in 4 m (7 m ult).","Lunar Veil"],["an_eyes","J","an_eyes","Clan Technique \u2014 Magic Eyes of Destruction","Foes in a 25 m cone for 6 s: their next cast is disrupted once, they deal 15% less damage, and their element and resistance are shown.","Magic Eyes of Destruction"],["cb_karma_2","J","cb_karma_2","Clan Technique \u2014 Mark of Ruin","Unblockable: damages and stuns every enemy within 9 m (13 m ult) for 3.2 s (1.8 s on bosses).","Mark of Ruin"],["cb_kaguya_1","J","cb_kaguya_1","Clan Technique \u2014 Marrow Bullet","Fires a fast glowing orb (22 m/s) that explodes on impact for AoE damage in a 3.6 m radius (x1.6 for ultimates).","Marrow Bullet"],["cb_yuki_2","J","cb_yuki_2","Clan Technique \u2014 Mirror Twins","Creates 3 clones (6 ult) in smoke that rush the nearest enemies within 22 m and strike.","Mirror Twins"],["tj_minstinct","J","tj_minstinct","Clan Technique \u2014 Monster's Instinct","Heavenly Monster: 10 s of +20% melee, a longer dodge window, 30% chance to sidestep techniques and projectiles, and a wider Technique Breaker window.","Monster's Instinct"],["cl_tsukino_1","J","cl_tsukino_1","Clan Technique \u2014 Moon Illusion","Unblockable: damages and stuns every enemy within 9 m (13 m ult) for 3.2 s (1.8 s on bosses).","Moon Illusion"],["cb_otsutsuki_1","J","cb_otsutsuki_1","Clan Technique \u2014 Moon Orb","Fires a fast glowing orb (22 m/s) that explodes on impact for AoE damage in a 3.6 m radius (x1.6 for ultimates).","Moon Orb"],["cb_tsukino_1","J","cb_tsukino_1","Clan Technique \u2014 Moonbeam","A piercing wave that hits every enemy in a straight line 20 m long (30 m and unblockable for ultimates).","Moonbeam"],["cb_mori_2","J","cb_mori_2","Clan Technique \u2014 Moss Bind","Unblockable: damages and stuns every enemy within 9 m (13 m ult) for 3.2 s (1.8 s on bosses).","Moss Bind"],["cb_kuro_1","J","cb_kuro_1","Clan Technique \u2014 Night Fang Rush","Fires a fast glowing orb (22 m/s) that explodes on impact for AoE damage in a 3.6 m radius (x1.6 for ultimates).","Night Fang"],["cb_nara_4","J","cb_nara_4","Clan Technique \u2014 Nightfall Field","Opens a vortex 7 m ahead that pulls non-boss enemies within 8 m (11 m ult) for 1.2 s, then detonates (unblockable).","Nightfall Field"],["cb_amateru_4","J","cb_amateru_4","Clan Technique \u2014 Noon Blaze","Burst around the caster: unblockable AoE in 6.5 m (10 m ult), launches enemies, brief invulnerability.","Noon Blaze"],["cb_hoshino_4","J","cb_hoshino_4","Clan Technique \u2014 Nova Heart","Burst around the caster: unblockable AoE in 6.5 m (10 m ult), launches enemies, brief invulnerability.","Nova Heart"],["cb_vex_2","J","cb_vex_2","Clan Technique \u2014 Null Snare","Unblockable: damages and stuns every enemy within 9 m (13 m ult) for 3.2 s (1.8 s on bosses).","Null Snare"],["cb_mori_4","J","cb_mori_4","Clan Technique \u2014 Old Oak Guard","Barrier for 6 s (9 s ult): -40% damage taken (-55% ult), destroys enemy projectiles within 9 m, pulses damage in 4 m (7 m ult).","Old Oak Guard"],["cb_inuzuka_4","J","cb_inuzuka_4","Clan Technique \u2014 Pack Howl","Burst around the caster: unblockable AoE in 6.5 m (10 m ult), launches enemies, brief invulnerability.","Pack Howl"],["rotation","J","rotation","Clan Technique \u2014 Palm Rotation","Spinning chakra dome: knockback + blocks attacks while spinning.","Palm Rotation"],["cl_akimichi_2","J","cl_akimichi_2","Clan Technique \u2014 Partial Expansion","Burst around the caster: unblockable AoE in 6.5 m (10 m ult), launches enemies, brief invulnerability.","Partial Expansion"],["cl_petal_1","J","cl_petal_1","Clan Technique \u2014 Petal Tempest","Opens a vortex 7 m ahead that pulls non-boss enemies within 8 m (11 m ult) for 1.2 s, then detonates (unblockable).","Petal Storm"],["cb_petal_3","J","cb_petal_3","Clan Technique \u2014 Petal Twins","Creates 3 clones (6 ult) in smoke that rush the nearest enemies within 22 m and strike.","Petal Twins"],["cb_venture_3","J","cb_venture_3","Clan Technique \u2014 Phase Clones","Creates 3 clones (6 ult) in smoke that rush the nearest enemies within 22 m and strike.","Phase Clones"],["phoenix","J","phoenix","Clan Technique \u2014 Phoenix Flower","Five small homing fireballs spread and seek nearby enemies.","Phoenix Flower"],["cb_uchiha_3","J","cb_uchiha_3","Clan Technique \u2014 Phoenix Wing Sweep","A piercing wave that hits every enemy in a straight line 20 m long (30 m and unblockable for ultimates).","Phoenix Wing Sweep"],["cb_karma_3","J","cb_karma_3","Clan Technique \u2014 Portal Strike","Invulnerable dash forward (0.4 s, 0.55 s ult) hitting every enemy passed through.","Portal Strike"],["rm_predator","J","rm_predator","Clan Technique \u2014 Predator","Engulf a corpse (15 chakra) or a live non-boss foe under 15% health (30) within 5 m: materials, Evolution Points and analysis progress.","Predator"],["tj_instinct","J","tj_instinct","Clan Technique \u2014 Predator's Instinct","For 6 s: +10% speed, a longer dodge window, and your body sidesteps the first technique or projectile that would hit you.","Predator's Instinct"],["cb_ketsuryu_4","J","cb_ketsuryu_4","Clan Technique \u2014 Red Tide","Calls down up to 6 strikes (10 for ultimates) on enemies within 10 m (14 m ult), each a 2.6 m blast.","Red Tide"],["gj_red","J","gj_red","Clan Technique \u2014 Reversal: Red","Space pushed outward: a 12 m blast in a line that hurls enemies back and stuns them briefly.","Reversal: Red"],["cb_venture_4","J","cb_venture_4","Clan Technique \u2014 Rift Rain","Calls down up to 6 strikes (10 for ultimates) on enemies within 10 m (14 m ult), each a 2.6 m blast.","Rift Rain"],["cl_venture_1","J","cl_venture_1","Clan Technique \u2014 Rift Step","Invulnerable dash forward (0.4 s, 0.55 s ult) hitting every enemy passed through.","Rift Step"],["cb_shirogane_2","J","cb_shirogane_2","Clan Technique \u2014 Rime Snare","Unblockable: damages and stuns every enemy within 9 m (13 m ult) for 3.2 s (1.8 s on bosses).","Rime Snare"],["cb_hozuki_3","J","cb_hozuki_3","Clan Technique \u2014 Riptide","Opens a vortex 7 m ahead that pulls non-boss enemies within 8 m (11 m ult) for 1.2 s, then detonates (unblockable).","Riptide"],["cb_akimichi_1","J","cb_akimichi_1","Clan Technique \u2014 Rolling Boulder","Invulnerable dash forward (0.4 s, 0.55 s ult) hitting every enemy passed through.","Rolling Boulder"],["cl_mori_1","J","cl_mori_1","Clan Technique \u2014 Root Snare","Unblockable: damages and stuns every enemy within 9 m (13 m ult) for 3.2 s (1.8 s on bosses).","Root Snare"],["cb_senju_1","J","cb_senju_1","Clan Technique \u2014 Rootspear","Fires a fast glowing orb (22 m/s) that explodes on impact for AoE damage in a 3.6 m radius (x1.6 for ultimates).","Rootspear"],["cb_petal_2","J","cb_petal_2","Clan Technique \u2014 Rose Ward","Barrier for 6 s (9 s ult): -40% damage taken (-55% ult), destroys enemy projectiles within 9 m, pulses damage in 4 m (7 m ult).","Rose Ward"],["jw_authority","J","jw_authority","Clan Technique \u2014 Ruler's Authority","An unseen hand grips everything in a 12 m cone, lifts it for 1.2 s and slams it down.","Ruler's Authority"],["cb_ryujin_3","J","cb_ryujin_3","Clan Technique \u2014 Scale Guard","Barrier for 6 s (9 s ult): -40% damage taken (-55% ult), destroys enemy projectiles within 9 m, pulses damage in 4 m (7 m ult).","Scale Guard"],["cb_inuzuka_2","J","cb_inuzuka_2","Clan Technique \u2014 Scent Snare","Unblockable: damages and stuns every enemy within 9 m (13 m ult) for 3.2 s (1.8 s on bosses).","Scent Snare"],["cb_uzumaki_1","J","cb_uzumaki_1","Clan Technique \u2014 Seal Chain Lash","Unblockable: damages and stuns every enemy within 9 m (13 m ult) for 3.2 s (1.8 s on bosses).","Seal Chain Lash"],["cb_karma_1","J","cb_karma_1","Clan Technique \u2014 Seal Spike","Fires a fast glowing orb (22 m/s) that explodes on impact for AoE damage in a 3.6 m radius (x1.6 for ultimates).","Seal Spike"],["cb_kuro_3","J","cb_kuro_3","Clan Technique \u2014 Shade Clones","Creates 3 clones (6 ult) in smoke that rush the nearest enemies within 22 m and strike.","Shade Clones"],["cb_nara_1","J","cb_nara_1","Clan Technique \u2014 Shade Needle","Fires a fast glowing orb (22 m/s) that explodes on impact for AoE damage in a 3.6 m radius (x1.6 for ultimates).","Shade Needle"],["jw_army","J","jw_army","Clan Technique \u2014 Shadow Army","Call your roster up to the deploy cap (3; 5 awakened; 7 in Monarch Form).","Shadow Army"],["shadowbind","J","shadowbind","Clan Technique \u2014 Shadow Bind","Shadow spreads 9 m and freezes all enemies for 3.5 s.","Shadow Bind"],["cl_kuro_2","J","cl_kuro_2","Clan Technique \u2014 Shadow Binding","Unblockable: damages and stuns every enemy within 9 m (13 m ult) for 3.2 s (1.8 s on bosses).","Shadow Binding"],["cl_kuro_1","J","cl_kuro_1","Clan Technique \u2014 Shadow Clone Strike","Creates 3 clones (6 ult) in smoke that rush the nearest enemies within 22 m and strike.","Shadow Clone Strike"],["jw_exchange","J","jw_exchange","Clan Technique \u2014 Shadow Exchange","Swap places with a deployed soldier up to 40 m away: 0.3 s of i-frames and a slash where you land.","Shadow Exchange"],["jw_extract","J","jw_extract","Clan Technique \u2014 Shadow Extraction","Bind a fresh corpse (within 6 m, 8 s after the kill) to your army.","Shadow Extraction"],["cl_nara_2","J","cl_nara_2","Clan Technique \u2014 Shadow Neck Bind","Unblockable: damages and stuns every enemy within 9 m (13 m ult) for 3.2 s (1.8 s on bosses).","Shadow Neck Bind"],["cl_nara_1","J","cl_nara_1","Clan Technique \u2014 Shadow Sewing","A piercing wave that hits every enemy in a straight line 20 m long (30 m and unblockable for ultimates).","Shadow Sewing"],["cb_shirogane_3","J","cb_shirogane_3","Clan Technique \u2014 Silver Gale","A piercing wave that hits every enemy in a straight line 20 m long (30 m and unblockable for ultimates).","Silver Gale"],["cl_hyuga_2","J","cl_hyuga_2","Clan Technique \u2014 Sixty-Four Palms","Invulnerable dash forward (0.4 s, 0.55 s ult) hitting every enemy passed through.","Sixty-Four Palms"],["cb_ryujin_4","J","cb_ryujin_4","Clan Technique \u2014 Sky Dragon Roar","Burst around the caster: unblockable AoE in 6.5 m (10 m ult), launches enemies, brief invulnerability.","Sky Dragon Roar"],["cb_kaze_4","J","cb_kaze_4","Clan Technique \u2014 Sky Splitter","Calls down up to 6 strikes (10 for ultimates) on enemies within 10 m (14 m ult), each a 2.6 m blast.","Sky Splitter"],["cb_sarutobi_2","J","cb_sarutobi_2","Clan Technique \u2014 Smoke Ring","Unblockable: damages and stuns every enemy within 9 m (13 m ult) for 3.2 s (1.8 s on bosses).","Smoke Ring"],["cb_yuki_1","J","cb_yuki_1","Clan Technique \u2014 Snow Dart","Fires a fast glowing orb (22 m/s) that explodes on impact for AoE damage in a 3.6 m radius (x1.6 for ultimates).","Snow Dart"],["cl_amateru_1","J","cl_amateru_1","Clan Technique \u2014 Solar Flare","Burst around the caster: unblockable AoE in 6.5 m (10 m ult), launches enemies, brief invulnerability.","Solar Flare"],["cb_amateru_3","J","cb_amateru_3","Clan Technique \u2014 Solar Wheel","Opens a vortex 7 m ahead that pulls non-boss enemies within 8 m (11 m ult) for 1.2 s, then detonates (unblockable).","Solar Wheel"],["an_regen","J","an_regen","Clan Technique \u2014 Source Regeneration","Armed passive: a hit that would kill you leaves 1 HP and heals 35% over 3 s (180 s cooldown, once per duel).","Source Regeneration"],["cl_karma_2","J","cl_karma_2","Clan Technique \u2014 Space-Time Portal","Invulnerable dash forward (0.4 s, 0.55 s ult) hitting every enemy passed through.","Space-Time Portal"],["cb_raiko_1","J","cb_raiko_1","Clan Technique \u2014 Spark Bolt","Fires a fast glowing orb (22 m/s) that explodes on impact for AoE damage in a 3.6 m radius (x1.6 for ultimates).","Spark Bolt"],["cb_kaguya_2","J","cb_kaguya_2","Clan Technique \u2014 Spine Lance","Invulnerable dash forward (0.4 s, 0.55 s ult) hitting every enemy passed through.","Spine Lance"],["cb_fuma_1","J","cb_fuma_1","Clan Technique \u2014 Spinning Star","Fires a fast glowing orb (22 m/s) that explodes on impact for AoE damage in a 3.6 m radius (x1.6 for ultimates).","Spinning Star"],["cb_uzumaki_2","J","cb_uzumaki_2","Clan Technique \u2014 Spiral Lance","A piercing wave that hits every enemy in a straight line 20 m long (30 m and unblockable for ultimates).","Spiral Lance"],["spiral","J","spiral","Clan Technique \u2014 Spiral Sphere","Dash forward with a compressed chakra sphere in hand for a big single hit.","Spiral Sphere"],["cb_arashi_1","J","cb_arashi_1","Clan Technique \u2014 Squall Bolt","Fires a fast glowing orb (22 m/s) that explodes on impact for AoE damage in a 3.6 m radius (x1.6 for ultimates).","Squall Bolt"],["cb_sarutobi_3","J","cb_sarutobi_3","Clan Technique \u2014 Staff Sweep","A piercing wave that hits every enemy in a straight line 20 m long (30 m and unblockable for ultimates).","Staff Sweep"],["cb_celestial_1","J","cb_celestial_1","Clan Technique \u2014 Star Dragon Fang Rush","Invulnerable dash forward (0.4 s, 0.55 s ult) hitting every enemy passed through.","Star Dragon Fang"],["cl_hoshino_2","J","cl_hoshino_2","Clan Technique \u2014 Star Needle","Fires a fast glowing orb (22 m/s) that explodes on impact for AoE damage in a 3.6 m radius (x1.6 for ultimates).","Star Needle"],["cb_hoshino_1","J","cb_hoshino_1","Clan Technique \u2014 Star Shot","Fires a fast glowing orb (22 m/s) that explodes on impact for AoE damage in a 3.6 m radius (x1.6 for ultimates).","Star Shot"],["cb_raiko_2","J","cb_raiko_2","Clan Technique \u2014 Static Net","Unblockable: damages and stuns every enemy within 9 m (13 m ult) for 3.2 s (1.8 s on bosses).","Static Net"],["cb_tetsu_3","J","cb_tetsu_3","Clan Technique \u2014 Steel Skin","Barrier for 6 s (9 s ult): -40% damage taken (-55% ult), destroys enemy projectiles within 9 m, pulses damage in 4 m (7 m ult).","Steel Skin"],["cb_fuma_3","J","cb_fuma_3","Clan Technique \u2014 Steel Twins","Creates 3 clones (6 ult) in smoke that rush the nearest enemies within 22 m and strike.","Steel Twins"],["cl_tetsu_2","J","cl_tetsu_2","Clan Technique \u2014 Stone Fist Rush","Invulnerable dash forward (0.4 s, 0.55 s ult) hitting every enemy passed through.","Stone Fist Rush"],["cl_arashi_1","J","cl_arashi_1","Clan Technique \u2014 Tempest Lance","A piercing wave that hits every enemy in a straight line 20 m long (30 m and unblockable for ultimates).","Storm Lance"],["cb_amateru_1","J","cb_amateru_1","Clan Technique \u2014 Sunspear","A piercing wave that hits every enemy in a straight line 20 m long (30 m and unblockable for ultimates).","Sunspear"],["cb_aburame_3","J","cb_aburame_3","Clan Technique \u2014 Swarm Clones","Creates 3 clones (6 ult) in smoke that rush the nearest enemies within 22 m and strike.","Swarm Clones"],["cl_kaze_2","J","cl_kaze_2","Clan Technique \u2014 Tailwind Strike","Invulnerable dash forward (0.4 s, 0.55 s ult) hitting every enemy passed through.","Tailwind Strike"],["tj_annihil","J","tj_annihil","Clan Technique \u2014 Technique Annihilation","Heavenly Monster: a spear sweep in a 4 m cone that nullifies techniques and silences the target\u2019s last-used technique for 2.5 s.","Technique Annihilation"],["cb_arashi_3","J","cb_arashi_3","Clan Technique \u2014 Tempest Dash","Invulnerable dash forward (0.4 s, 0.55 s ult) hitting every enemy passed through.","Tempest Dash"],["cl_mori_2","J","cl_mori_2","Clan Technique \u2014 Thorn Bloom","Burst around the caster: unblockable AoE in 6.5 m (10 m ult), launches enemies, brief invulnerability.","Thorn Bloom"],["cb_senju_2","J","cb_senju_2","Clan Technique \u2014 Thorn Cage","Unblockable: damages and stuns every enemy within 9 m (13 m ult) for 3.2 s (1.8 s on bosses).","Thorn Cage"],["cb_petal_1","J","cb_petal_1","Clan Technique \u2014 Thorn Petal","Fires a fast glowing orb (22 m/s) that explodes on impact for AoE damage in a 3.6 m radius (x1.6 for ultimates).","Thorn Petal"],["cl_raiko_2","J","cl_raiko_2","Clan Technique \u2014 Thunder Shockwave","Burst around the caster: unblockable AoE in 6.5 m (10 m ult), launches enemies, brief invulnerability.","Thunder Shockwave"],["cb_raiko_4","J","cb_raiko_4","Clan Technique \u2014 Thunderhead","Calls down up to 6 strikes (10 for ultimates) on enemies within 10 m (14 m ult), each a 2.6 m blast.","Thunderhead"],["cb_hozuki_1","J","cb_hozuki_1","Clan Technique \u2014 Tide Bullet","Fires a fast glowing orb (22 m/s) that explodes on impact for AoE damage in a 3.6 m radius (x1.6 for ultimates).","Tide Bullet"],["cb_tsukino_3","J","cb_tsukino_3","Clan Technique \u2014 Tide Pull","Opens a vortex 7 m ahead that pulls non-boss enemies within 8 m (11 m ult) for 1.2 s, then detonates (unblockable).","Tide Pull"],["cl_otsutsuki_1","J","cl_otsutsuki_1","Clan Technique \u2014 Truth-Seeking Orb","Fires a fast glowing orb (22 m/s) that explodes on impact for AoE damage in a 3.6 m radius (x1.6 for ultimates).","Truth-Seeking Orb"],["cl_hyuga_1","J","cl_hyuga_1","Clan Technique \u2014 Vacuum Palm","A piercing wave that hits every enemy in a straight line 20 m long (30 m and unblockable for ultimates).","Vacuum Palm"],["cb_ketsuryu_3","J","cb_ketsuryu_3","Clan Technique \u2014 Vein Burst","Burst around the caster: unblockable AoE in 6.5 m (10 m ult), launches enemies, brief invulnerability.","Vein Burst"],["cb_hyuga_2","J","cb_hyuga_2","Clan Technique \u2014 Vein Seal","Unblockable: damages and stuns every enemy within 9 m (13 m ult) for 3.2 s (1.8 s on bosses).","Vein Seal"],["an_venuz","J","an_venuz","Clan Technique \u2014 Venuzdor","15 s: the black sword.","Venuzdor"],["cb_senju_3","J","cb_senju_3","Clan Technique \u2014 Verdant Mend","Heals 30% of max HP (50% ult) and damages enemies within 5 m.","Verdant Mend"],["cl_venture_3","J","cl_venture_3","Clan Technique \u2014 Void Barrier","Barrier for 6 s (9 s ult): -40% damage taken (-55% ult), destroys enemy projectiles within 9 m, pulses damage in 4 m (7 m ult).","Void Barrier"],["cb_otsutsuki_3","J","cb_otsutsuki_3","Clan Technique \u2014 Void Pull","Opens a vortex 7 m ahead that pulls non-boss enemies within 8 m (11 m ult) for 1.2 s, then detonates (unblockable).","Void Pull"],["cb_vex_1","J","cb_vex_1","Clan Technique \u2014 Void Shard","Fires a fast glowing orb (22 m/s) that explodes on impact for AoE damage in a 3.6 m radius (x1.6 for ultimates).","Void Shard"],["cb_vex_3","J","cb_vex_3","Clan Technique \u2014 Void Twins","Creates 3 clones (6 ult) in smoke that rush the nearest enemies within 22 m and strike.","Void Twins"],["rm_waterblade","J","rm_waterblade","Clan Technique \u2014 Water Blade","A thin high-pressure crescent that pierces up to 3 foes along 16 m.","Water Blade"],["cl_hozuki_1","J","cl_hozuki_1","Clan Technique \u2014 Water Gun","Fires a fast glowing orb (22 m/s) that explodes on impact for AoE damage in a 3.6 m radius (x1.6 for ultimates).","Water Gun"],["cb_hozuki_4","J","cb_hozuki_4","Clan Technique \u2014 Wave Crash","Calls down up to 6 strikes (10 for ultimates) on enemies within 10 m (14 m ult), each a 2.6 m blast.","Wave Crash"],["cb_uzumaki_3","J","cb_uzumaki_3","Clan Technique \u2014 Whirl Seal","Opens a vortex 7 m ahead that pulls non-boss enemies within 8 m (11 m ult) for 1.2 s, then detonates (unblockable).","Whirl Seal"],["cb_uzumaki_4","J","cb_uzumaki_4","Clan Technique \u2014 Whirlpool Heart","Heals 30% of max HP (50% ult) and damages enemies within 5 m.","Whirlpool Heart"],["cl_kaguya_2","J","cl_kaguya_2","Clan Technique \u2014 Willow Dance","Invulnerable dash forward (0.4 s, 0.55 s ult) hitting every enemy passed through.","Willow Dance"],["cb_kaze_2","J","cb_kaze_2","Clan Technique \u2014 Wind Step","Invulnerable dash forward (0.4 s, 0.55 s ult) hitting every enemy passed through.","Wind Step"],["cl_fuma_1","J","cl_fuma_1","Clan Technique \u2014 Windmill Shuriken","Fires a fast glowing orb (22 m/s) that explodes on impact for AoE damage in a 3.6 m radius (x1.6 for ultimates).","Windmill Shuriken"],["cl_fuma_2","J","cl_fuma_2","Clan Technique \u2014 Wire Trap","Unblockable: damages and stuns every enemy within 9 m (13 m ult) for 3.2 s (1.8 s on bosses).","Wire Trap"],["cl_senju_1","J","cl_senju_1","Clan Technique \u2014 Wood Spike Eruption","Calls down up to 6 strikes (10 for ultimates) on enemies within 10 m (14 m ult), each a 2.6 m blast.","Wood Spike Eruption"],["cb_ryujin_1","J","cb_ryujin_1","Clan Technique \u2014 Wyrm Fire","Fires a fast glowing orb (22 m/s) that explodes on impact for AoE damage in a 3.6 m radius (x1.6 for ultimates).","Wyrm Fire"],["tj_zero","J","tj_zero","Clan Technique \u2014 Zero Presence","For 8 s your presence vanishes: enemies more than 6 m away lose track of you and sensing techniques can\u2019t find you.","Zero Presence"],["combo_efficiency","G","efficiency","Eye Art \u2014 Ability Analysis","Analyze: When a foe hits you, you analyse it: 20% less damage from that foe for 6 s (every 12 s).","Ability Analysis"],["push","J","push","Eye Art \u2014 Almighty Push","Repulsion wave knocks back all enemies within 11 m and reflects projectiles.","Almighty Push"],["azurepulse","J","azurepulse","Eye Art \u2014 Azure Pulse","Burst around the caster: unblockable AoE in 6.5 m (10 m ult), launches enemies, brief invulnerability.","Azure Pulse"],["amaterasu","J","amaterasu","Eye Art \u2014 Black Flame","Black flames stick to the target and burn for 6 s (damage over time).","Black Flame"],["enton","J","enton","Eye Art \u2014 Blaze Release: Kagutsuchi","Burst around the caster: unblockable AoE in 6.5 m (10 m ult), launches enemies, brief invulnerability.","Blaze Release: Kagutsuchi"],["combo_crimson","G","crimson","Eye Art \u2014 Blood Mirror","Stunback: When hit, 20% chance to freeze the attacker for 1.2 s (every 8 s).","Blood Mirror"],["bloodstorm","J","bloodstorm","Eye Art \u2014 Blood Tempest","Calls down up to 6 strikes (10 for ultimates) on enemies within 10 m (14 m ult), each a 2.6 m blast.","Blood Storm"],["eye_byakugan","D","byakugan","Eye Art \u2014 Byakugan","Passive eye buffs while active: {\"xray\":true,\"drain\":10}.","Byakugan"],["evo_by2","E","by2","Eye Art \u2014 Byakugan \u00b7 Far Sight","Wider vision. Unlocks Eight Trigrams: 64 Palms. Grants: Eight Trigrams: 64 Palms.","Byakugan \u00b7 Far Sight"],["evo_by3","E","by3","Eye Art \u2014 Byakugan \u00b7 Perfect Sight","Full 360\u00b0 vision. Melee drains more chakra.","Byakugan \u00b7 Perfect Sight"],["combo_convergence","G","convergence","Eye Art \u2014 Clear Mind","Cleanse: When strain reaches Critical, 15 strain is healed at once (every 45 s).","Clear Mind"],["combo_genesis","G","genesis","Eye Art \u2014 Creation Mend","Cleanse: When strain reaches Critical, 25 strain is healed at once (every 60 s).","Creation Mend"],["eye_customeye","D","customeye","Eye Art \u2014 Custom dojutsu","Passive eye buffs while active: {\"crit\":0.05,\"jutsuMul\":1.1}.","Custom dojutsu"],["evo_cu2","E","cu2","Eye Art \u2014 Custom eye \u00b7 Tempered","The eye hardens: double crit. Unlocks Gaze Flare. Grants: Gaze Flare.","Custom eye \u00b7 Tempered"],["palms64","J","palms64","Eye Art \u2014 Eight Trigrams: 64 Palms","Invulnerable dash forward (0.4 s, 0.55 s ult) hitting every enemy passed through.","Eight Trigrams: 64 Palms"],["combo_eternalflame","G","eternalflame","Eye Art \u2014 Eternal Guard","SusGuard: Susanoo stage-ups cause no ocular strain.","Eternal Guard"],["eye_eternal","D","eternal","Eye Art \u2014 Eternal Mangekyo","Grants: Black Flame, Blaze Release: Kagutsuchi. Passive eye buffs while active: {\"crit\":0.08,\"iframes\":0.15,\"slowmo\":0.5,\"jutsuMul\":1.15}.","Eternal Mangekyo"],["evo_ems","E","ems","Eye Art \u2014 Eternal Mangekyo evolution","The Mangekyo never dims. Unlocks Blaze Release: Kagutsuchi.","Eternal Mangekyo evolution"],["eye_creation","D","creation","Eye Art \u2014 Eyes of Creation","Grants: Heavenly Devourer. Passive eye buffs while active: {\"xray\":true,\"crit\":0.08,\"iframes\":0.12,\"jutsuMul\":1.12}.","Eyes of Creation"],["evo_cr1","E","cr1","Eye Art \u2014 Eyes of Creation \u00b7 Awakened","See all foes through walls, predict attacks.","Eyes of Creation \u00b7 Awakened"],["evo_cr2","E","cr2","Eye Art \u2014 Eyes of Creation \u00b7 Divine","Stronger prediction, +20% Celestial techniques.","Eyes of Creation \u00b7 Divine"],["gazeflare","J","gazeflare","Eye Art \u2014 Gaze Flare","Opens a vortex 7 m ahead that pulls non-boss enemies within 8 m (11 m ult) for 1.2 s, then detonates (unblockable).","Gaze Flare"],["combo_divinesus","G","divinesus","Eye Art \u2014 Gentle Release","SoftRelease: Susanoo backlash is one level milder.","Gentle Release"],["tenseiorb","J","tenseiorb","Eye Art \u2014 Golden Wheel Rebirth Blast","Opens a vortex 7 m ahead that pulls non-boss enemies within 8 m (11 m ult) for 1.2 s, then detonates (unblockable).","Golden Wheel Rebirth Blast"],["combo_sunmoon","G","sunmoon","Eye Art \u2014 Gravity Well","Pin: When 3 or more foes are within 6 m, they are pinned for 1.2 s (every 18 s).","Gravity Well"],["combo_boundless","G","boundless","Eye Art \u2014 Infinite Read","Negate: 10% chance to slip an incoming hit (every 3 s). Shows the nearest foe's HP.","Infinite Read"],["tsukuyomi","J","tsukuyomi","Eye Art \u2014 Infinite Tsukuyomi","Unblockable: damages and stuns every enemy within 9 m (13 m ult) for 3.2 s (1.8 s on bosses).","Infinite Tsukuyomi"],["eye_jougan","D","jougan","Eye Art \u2014 Jougan","Grants: Jougan Rift Strike. Passive eye buffs while active: {\"xray\":true,\"crit\":0.04,\"iframes\":0.08}.","Jougan"],["jouganrift","J","jouganrift","Eye Art \u2014 Jougan Rift Strike","Invulnerable dash forward (0.4 s, 0.55 s ult) hitting every enemy passed through.","Jougan Rift Strike"],["evo_jg","E","jg","Eye Art \u2014 Jougan awakening","Pure eyes that see dimensions. Unlocks Jougan Rift Strike.","Jougan awakening"],["evo_jg2","E","jg2","Eye Art \u2014 Jougan \u00b7 Dimension Sight","Sees every hidden enemy; longer dodge window.","Jougan \u00b7 Dimension Sight"],["eye_ketsuryugan","D","ketsuryugan","Eye Art \u2014 Ketsuryugan","Grants: Blood Storm. Passive eye buffs while active: {\"drain\":6,\"crit\":0.05}.","Ketsuryugan"],["evo_kg2","E","kg2","Eye Art \u2014 Ketsuryugan \u00b7 Blood Bloom","Blood Storm hits harder; melee drains life.","Ketsuryugan \u00b7 Blood Bloom"],["combo_lunar","G","lunar","Eye Art \u2014 Lunar Gravity","Pin: When 3 or more foes are within 7 m, gravity pins them down for 1.5 s (every 20 s).","Lunar Gravity"],["eye_mangekyo","D","mangekyo","Eye Art \u2014 Mangekyo Sharingan","Grants: Black Flame. Passive eye buffs while active: {}.","Mangekyo Sharingan"],["evo_ms","E","ms","Eye Art \u2014 Mangekyo Sharingan awakening","Pinwheel eyes. Unlocks Black Flame.","Mangekyo Sharingan awakening"],["combo_foresight","G","foresight","Eye Art \u2014 Prediction","Negate: 18% chance to read and avoid an incoming hit completely (every 4 s at most). Shows the nearest foe's HP.","Prediction"],["combo_twinrin","G","twinrin","Eye Art \u2014 Preta Absorb","Absorb: 12% chance to absorb a hit: no damage and +6 chakra (every 5 s).","Preta Absorb"],["combo_rift","G","rift","Eye Art \u2014 Rift Step","Blink: Below 35% HP, the next hit makes you step 4 m away and dodge it (every 30 s).","Rift Step"],["eye_rinnesharingan","D","rinnesharingan","Eye Art \u2014 Rinne Sharingan","Grants: Almighty Push, Universal Pull, Infinite Tsukuyomi. Passive eye buffs while active: {\"jutsuMul\":1.2,\"slowmo\":0.6,\"crit\":0.05}.","Rinne Sharingan"],["evo_rs","E","rs","Eye Art \u2014 Rinne Sharingan evolution","The eye of the Ten-Tails. Unlocks Infinite Tsukuyomi.","Rinne Sharingan evolution"],["eye_rinnegan","D","rinnegan","Eye Art \u2014 Rinnegan","Grants: Almighty Push, Universal Pull. Passive eye buffs while active: {\"jutsuMul\":1.25}.","Rinnegan"],["evo_rg","E","rg","Eye Art \u2014 Rinnegan awakening","Ripple eyes. Almighty Push and Universal Pull.","Rinnegan awakening"],["eye_rinshogan","D","rinshogan","Eye Art \u2014 Rinsh\u014dgan","Grants: Divine Perception. Passive eye buffs while active: {\"crit\":0.03,\"iframes\":0.04}.","Rinsh\u014dgan"],["evo_rn2","E","rn2","Eye Art \u2014 Rinsh\u014dgan \u00b7 Ascended","Predicts attacks, halves stuns.","Rinsh\u014dgan \u00b7 Ascended"],["evo_rn1","E","rn1","Eye Art \u2014 Rinsh\u014dgan \u00b7 Awakening","Chakra vision, faster dodges.","Rinsh\u014dgan \u00b7 Awakening"],["evo_rn4","E","rn4","Eye Art \u2014 Rinsh\u014dgan \u00b7 Divine","+25% jutsu, Divine Origin.","Rinsh\u014dgan \u00b7 Divine"],["evo_rn3","E","rn3","Eye Art \u2014 Rinsh\u014dgan \u00b7 Perfect","Marks weak points, copies techniques.","Rinsh\u014dgan \u00b7 Perfect"],["combo_selfmade","G","selfmade","Eye Art \u2014 Self Tune","Cleanse: When strain reaches Critical, 20 strain is healed at once (every 60 s).","Self Tune"],["eye_sharingan","D","sharingan","Eye Art \u2014 Sharingan","Passive eye buffs while active: {\"crit\":0.05,\"iframes\":0.1,\"slowmo\":0.25}.","Sharingan"],["genjutsu","J","genjutsu","Eye Art \u2014 Sharingan Genjutsu","Unblockable: damages and stuns every enemy within 9 m (13 m ult) for 3.2 s (1.8 s on bosses).","Sharingan Genjutsu"],["evo_sh2","E","sh2","Eye Art \u2014 Sharingan \u00b7 2 tomoe","A second tomoe: more crit, longer evade slow-motion.","Sharingan \u00b7 2 tomoe"],["evo_sh3","E","sh3","Eye Art \u2014 Sharingan \u00b7 3 tomoe","Full Sharingan: unlocks Sharingan Genjutsu. Grants: Sharingan Genjutsu.","Sharingan \u00b7 3 tomoe"],["eye_sixeyes","D","sixeyes","Eye Art \u2014 Six Eyes","Passive eye buffs while active: {\"crit\":0.03,\"iframes\":0.04}.","Six Eyes"],["evo_sx2","E","sx2","Eye Art \u2014 Six Eyes \u00b7 Azure Clarity","Sharper sight: more crit, longer dodge window. Unlocks Azure Pulse. Grants: Azure Pulse.","Six Eyes \u00b7 Azure Clarity"],["evo_sx3","E","sx3","Eye Art \u2014 Six Eyes \u00b7 Boundless Horizon","Nothing escapes it: crit and dodge window up again.","Six Eyes \u00b7 Boundless Horizon"],["combo_sixpaths","G","sixpaths","Eye Art \u2014 Six Paths Susanoo","SusShell: Susanoo stage 3+: you take 15% less damage, and releasing it never blinds or locks your eyes.","Six Paths Susanoo"],["combo_dimension","G","dimension","Eye Art \u2014 Space-Time Step","Blink: Below 35% HP, the next hit makes you step 4 m out of reach and dodge it (every 25 s).","Space-Time Step"],["combo_tenten","G","tenten","Eye Art \u2014 Ten-Tails Resonance","Same effect as the Six Paths Resonance combo.","Ten-Tails Resonance"],["eye_tenseigan","D","tenseigan","Eye Art \u2014 Tenseigan","Grants: Golden Wheel Rebirth Blast. Passive eye buffs while active: {\"jutsuMul\":1.2,\"xray\":true,\"drain\":14}.","Tenseigan"],["evo_tg","E","tg","Eye Art \u2014 Tenseigan awakening","Blue reincarnation eyes. Unlocks Golden Wheel Rebirth Blast.","Tenseigan awakening"],["combo_otsutsuki","G","otsutsuki","Eye Art \u2014 Truth-Seeking Orbit","Orbit: Every 8 s in battle an orb charges and blocks the next hit.","Truth-Seeking Orbit"],["combo_twinmgk","G","twinmgk","Eye Art \u2014 Twin Flames","Mgk: Mangekyo techniques: 20% shorter cooldown and 30% less strain.","Twin Flames"],["pull","J","pull","Eye Art \u2014 Universal Pull","Yanks the nearest enemy within 25 m to you and stuns 1.5 s.","Universal Pull"],["kg_dust","J","kg_dust","Bloodline Art \u2014 Dust Particle Prism","Burst around the caster: unblockable AoE in 6.5 m (10 m ult), launches enemies, brief invulnerability.","Dust Particle Prism"],["kg_ice","J","kg_ice","Bloodline Art \u2014 Ice Spear Tempest","Calls down up to 6 strikes (10 for ultimates) on enemies within 10 m (14 m ult), each a 2.6 m blast.","Ice Spear Storm"],["kg_magnet","J","kg_magnet","Bloodline Art \u2014 Iron Sand Tempest","Opens a vortex 7 m ahead that pulls non-boss enemies within 8 m (11 m ult) for 1.2 s, then detonates (unblockable).","Iron Sand Tempest"],["kg_storm","J","kg_storm","Bloodline Art \u2014 Laser Circus","A piercing wave that hits every enemy in a straight line 20 m long (30 m and unblockable for ultimates).","Laser Circus"],["kg_lava","J","kg_lava","Bloodline Art \u2014 Lava Globs","Fires a fast glowing orb (22 m/s) that explodes on impact for AoE damage in a 3.6 m radius (x1.6 for ultimates).","Lava Globs"],["kg_wood","J","kg_wood","Bloodline Art \u2014 Wood Dragon","Unblockable: damages and stuns every enemy within 9 m (13 m ult) for 3.2 s (1.8 s on bosses).","Wood Dragon"],["rin_reflect","J","rin_reflect","Rin Bloodline Art \u2014 Absolute Reflection","A ring-shaped mirror of chakra for 3 s: enemy projectiles turn around and fly back at their owners, and melee attackers take their own blow (you take nothing).","Absolute Reflection"],["rin_judgment","J","rin_judgment","Rin Bloodline Art \u2014 Celestial Judgement","Ultimate. Rings open in the sky and pillars of divine chakra fall on every enemy within 32 m.","Celestial Judgment"],["rin_dominion","J","rin_dominion","Rin Bloodline Art \u2014 Chakra Control","Seize the chakra around you (9 m): enemies take damage, are slowed 45% for 4 s, and you drink 15 chakra from each of them.","Chakra Dominion"],["rin_mirror","J","rin_mirror","Rin Bloodline Art \u2014 Cycle Mirror","Cast back the last enemy technique your Rinsh\u014dgan copied (shuriken volley or fire blast), crimson and stronger.","Cycle Mirror"],["rin_destruction","J","rin_destruction","Rin Bloodline Art \u2014 Divine Destruction","Gather a sphere of crimson-violet chakra for a heartbeat, then release it: a 12 m blast that shatters everything around you.","Divine Destruction"],["rin_perception","J","rin_perception","Rin Bloodline Art \u2014 Divine Perception","A crimson pulse reads every chakra signature around you: all enemies (even veiled ones) are revealed and exposed for 8 s (+15% damage taken).","Divine Perception"],["rin_soulbind","J","rin_soulbind","Rin Bloodline Art \u2014 Soul Binding","Crimson chains of chakra seize the nearest enemy: rooted for 3 s and chakra-sealed for 6 s (no throws, no jutsu).","Soul Binding"],["rin_rift","J","rin_rift","Rin Bloodline Art \u2014 Space-Time Rift","Tear a portal and step through it to the enemy you face (or 22 m ahead).","Space-Time Rift"],["rin_voidstep","J","rin_voidstep","Rin Bloodline Art \u2014 Void Step","Instant dimensional blink: vanish and reappear behind the enemy you face (up to 14 m) with a slash, or 9 m forward.","Void Step"],["el_fire_3","J","el_fire_3","Ninjutsu Art \u2014 Blazing Meteor Rain","Calls down up to 6 strikes (10 for ultimates) on enemies within 10 m (14 m ult), each a 2.6 m blast.","Blazing Meteor Rain"],["chakrablast","J","chakrablast","Ninjutsu Art \u2014 Chakra Blast","Fires a fast glowing orb (22 m/s) that explodes on impact for AoE damage in a 3.6 m radius (x1.6 for ultimates).","Chakra Blast"],["el_earth_2","J","el_earth_2","Ninjutsu Art \u2014 Earth Dome Wall","Barrier for 6 s (9 s ult): -40% damage taken (-55% ult), destroys enemy projectiles within 9 m, pulses damage in 4 m (7 m ult).","Earth Dome Wall"],["el_earth_1","J","el_earth_1","Ninjutsu Art \u2014 Earth Spike Field","Calls down up to 6 strikes (10 for ultimates) on enemies within 10 m (14 m ult), each a 2.6 m blast.","Earth Spike Field"],["el_fire_1","J","el_fire_1","Ninjutsu Art \u2014 Fire Dragon Flame Bullet","A piercing wave that hits every enemy in a straight line 20 m long (30 m and unblockable for ultimates).","Fire Dragon Flame Bullet"],["fireball","J","fireball","Ninjutsu Art \u2014 Fireball","Fireball projectile that explodes and burns enemies around the impact.","Fireball"],["el_wind_2","J","el_wind_2","Ninjutsu Art \u2014 Great Breakthrough","Burst around the caster: unblockable AoE in 6.5 m (10 m ult), launches enemies, brief invulnerability.","Great Breakthrough"],["el_fire_2","J","el_fire_2","Ninjutsu Art \u2014 Great Fire Annihilation","Burst around the caster: unblockable AoE in 6.5 m (10 m ult), launches enemies, brief invulnerability.","Great Fire Annihilation"],["el_water_3","J","el_water_3","Ninjutsu Art \u2014 Great Waterfall Vortex","Opens a vortex 7 m ahead that pulls non-boss enemies within 8 m (11 m ult) for 1.2 s, then detonates (unblockable).","Great Waterfall Vortex"],["el_lightning_3","J","el_lightning_3","Ninjutsu Art \u2014 Kirin Strike","Calls down up to 6 strikes (10 for ultimates) on enemies within 10 m (14 m ult), each a 2.6 m blast.","Kirin Strike"],["el_lightning_1","J","el_lightning_1","Ninjutsu Art \u2014 Lightning Blade","Invulnerable dash forward (0.4 s, 0.55 s ult) hitting every enemy passed through.","Lightning Blade"],["el_yin_1","J","el_yin_1","Ninjutsu Art \u2014 Mind Bind","Unblockable: damages and stuns every enemy within 9 m (13 m ult) for 3.2 s (1.8 s on bosses).","Mind Bind"],["multiclone","J","multiclone","Ninjutsu Art \u2014 Multi Shadow Clone","Summons a squad of clones in waves (count depends on chakra and control); squad drains chakra.","Multi Shadow Clone"],["el_wind_1","J","el_wind_1","Ninjutsu Art \u2014 Pressure Blade","A piercing wave that hits every enemy in a straight line 20 m long (30 m and unblockable for ultimates).","Pressure Blade"],["shadowclone","J","shadowclone","Ninjutsu Art \u2014 Shadow Clone","Summons one chakra clone per cast (up to 10); each drains chakra; one hit dispels a clone.","Shadow Clone"],["el_yin_2","J","el_yin_2","Ninjutsu Art \u2014 Shadow Nightmare","Opens a vortex 7 m ahead that pulls non-boss enemies within 8 m (11 m ult) for 1.2 s, then detonates (unblockable).","Shadow Nightmare"],["substitution","J","substitution","Ninjutsu Art \u2014 Substitution","Teleport behind the target in smoke, leaving a log decoy that draws aggro; brief invulnerability.","Substitution"],["el_earth_3","J","el_earth_3","Ninjutsu Art \u2014 Tectonic Earth Dragon","A piercing wave that hits every enemy in a straight line 20 m long (30 m and unblockable for ultimates).","Tectonic Earth Dragon"],["el_lightning_2","J","el_lightning_2","Ninjutsu Art \u2014 Thunder Cage","Unblockable: damages and stuns every enemy within 9 m (13 m ult) for 3.2 s (1.8 s on bosses).","Thunder Cage"],["el_wind_3","J","el_wind_3","Ninjutsu Art \u2014 Vacuum Sphere Barrage","Calls down up to 6 strikes (10 for ultimates) on enemies within 10 m (14 m ult), each a 2.6 m blast.","Vacuum Sphere Barrage"],["el_water_2","J","el_water_2","Ninjutsu Art \u2014 Water Prison Wave","Unblockable: damages and stuns every enemy within 9 m (13 m ult) for 3.2 s (1.8 s on bosses).","Water Prison Wave"],["el_water_1","J","el_water_1","Ninjutsu Art \u2014 Water Shark Bomb","Fires a fast glowing orb (22 m/s) that explodes on impact for AoE damage in a 3.6 m radius (x1.6 for ultimates).","Water Shark Bomb"],["windblade","J","windblade","Ninjutsu Art \u2014 Wind Blade","Crescent wind blade that pierces every enemy in a line.","Wind Blade"],["el_yin_3","J","el_yin_3","Ninjutsu Art \u2014 Yin Seal: Void Mirage","Burst around the caster: unblockable AoE in 6.5 m (10 m ult), launches enemies, brief invulnerability.","Yin Seal: Void Mirage"],["power_tota","P","tota","Innate Trait \u2014 Kekkei Tota","Every Kekkei Genkai technique deals +25% damage and costs 20% less chakra.","Kekkei Tota"],["power_resurrection","P","resurrection","Innate Trait \u2014 Resurrection","Once every 10 minutes, when you would be knocked out you rise again with 50% health.","Resurrection"],["sagetier_grand","ST","grand","Sage Art \u2014 Grand Sage","Legendary proficiency. Only the Master's final judgment grants it.","Grand Sage"],["sage_art","SA","art","Sage Art \u2014 Grand Sage Art","The Grand Sage's ultimate.","Grand Sage Art"],["sagetier_mastered","ST","mastered","Sage Art \u2014 Mastered Sage","Refined control, longer duration, advanced techniques.","Mastered Sage"],["sage_burst","SA","burst","Sage Art \u2014 Natural Energy Burst","A wave of energy around you.","Natural Energy Burst"],["sagetier_perfected","ST","perfected","Sage Art \u2014 Perfected Sage","The full transformation. Your Sage Mode is earned here.","Perfected Sage"],["sage_counter","SA","counter","Sage Art \u2014 Sage Counter","Answer a hit the instant it lands.","Sage Counter"],["sage_dash","SA","dash","Sage Art \u2014 Sage Dash","Cross the field in a breath.","Sage Dash"],["sage_move","SA","move","Sage Art \u2014 Sage Enhanced Movement","Lighter steps, longer jumps.","Sage Enhanced Movement"],["sage_sense","SA","sense","Sage Art \u2014 Sage Sensory","Feel nearby people and creatures through the ground.","Sage Sensory"],["sage_strike","SA","strike","Sage Art \u2014 Sage Strike","A blow carried by natural energy.","Sage Strike"],["sage_tech","SA","tech","Sage Art \u2014 Sage Technique","A technique that changes with your tier.","Sage Technique"],["sagetier_unstable","ST","unstable","Sage Art \u2014 Unstable Sage","A partial transformation: eye and face markings, small stat gains, short and imperfect.","Unstable Sage"],["power_perfectsage","P","perfectsage","Sage Form \u2014 Perfect Sage Mode","Sage Mode lasts 60 s instead of 30 s and recharges in 5 s.","Perfect Sage Mode"],["power_sage","P","sage","Sage Form \u2014 Sage Mode","Press V (or the Sage button): 30 s of +50% damage, +8 HP/s and +10 chakra/s, orange eye marks. 15 s recharge.","Sage Mode"],["power_sixchakra","P","sixchakra","Sage Form \u2014 Six Paths Chakra","Truth-Seeking Orbs: 4 black orbs orbit you and fire at enemies; +10% damage, +10% defence.","Six Paths Chakra"],["power_sixpaths","P","sixpaths","Sage Form \u2014 Six Paths Sage Mode","Your Sage Mode becomes Six Paths Sage Mode: +90% damage, +25% speed, a golden aura and double orb fire.","Six Paths Sage Mode"],["mark_binding","M","binding","Seal Art \u2014 Binding Mark","Toggle: control +15%, cdr +10%, disruptRes +50%, pressureRes +30%.","Binding Mark"],["kurogami_p1","K","p1","Seal Art \u2014 Black Divine Authority","Black Divine Authority: your jutsu can't be broken by enemy chakra pressure or disruption.","Black Divine Authority"],["kurogami_p3","K","p3","Seal Art \u2014 Black Veil","Black Veil: when health falls to 25%, the veil lifts you to 35% and cuts damage taken by a further 50% for 3 s. Recharges in 3 min.","Black Veil"],["mark_crimson","M","crimson","Seal Art \u2014 Crimson Mark","Toggle: maxChakra +30%, chakraRegen +45%, chakraEff +12%.","Crimson Mark"],["mark_kurogami","M","kurogami","Seal Art \u2014 Kurogami","Toggle: maxChakraFlat +150, chakraRegen +100%, jutsuDmg +50%, maxHp +40%, maxStamina +50%, dmgRed +20%, cdr +25%, speed +30%, chakraEff +35%, crit +15%, control +90%.","Kurogami"],["kurogami_p4","K","p4","Seal Art \u2014 Kurogami Resonance","Kurogami Resonance: builds +12 per jutsu, +3 per hit taken, +1.5/s in combat; fades 3/s out of combat. When full, your next jutsu is free and +25% jutsu damage for 1.5 s, then it resets. Full resonance unused for 30 s settles back to 50%.","Kurogami Resonance"],["kurogami_p2","K","p2","Seal Art \u2014 Sovereign Flow","Sovereign Flow: cast while above 50% chakra and 20% of the cost flows back (up to 40).","Sovereign Flow"],["mark_verdant","M","verdant","Seal Art \u2014 Verdant Mark","Toggle: maxHp +25%, maxStamina +20%, staminaRegen +50%, defense +4%, recovery +0%, oocRecovery +2%.","Verdant Mark"],["mark_void","M","void","Seal Art \u2014 Void Mark","Toggle: jutsuDmg +22%, pressure +30%.","Void Mark"],["vex_erasure","J","vex_erasure","Vex Bloodline Art \u2014 Absolute Erasure","The Vex ultimate: the sky splits and overwhelming dimensional energy erases everything in front of you.","Absolute Erasure"],["vex_rupture","J","vex_rupture","Vex Bloodline Art \u2014 Celestial Riftbreak","A devastating dimensional shockwave in three expanding rings.","Celestial Rupture"],["vex_collapse","J","vex_collapse","Vex Bloodline Art \u2014 Divine Collapse","God of the Void only.","Divine Collapse"],["vex_punish","J","vex_punish","Vex Bloodline Art \u2014 Divine Punishment","Fires an enormous blast of concentrated black-crimson Vex chakra at your target.","Divine Punishment"],["vex_end","J","vex_end","Vex Bloodline Art \u2014 End of Existence","God of the Void ultimate.","End of Existence"],["vex_infinite","J","vex_infinite","Vex Bloodline Art \u2014 Infinite Void","God of the Void only.","Infinite Void"],["vex_breaker","J","vex_breaker","Vex Bloodline Art \u2014 Reality Breaker","Distorts the space around you: a crimson-violet shockwave that knocks enemies back and shatters incoming projectiles.","Reality Breaker"],["vex_ascension","J","vex_ascension","Vex Bloodline Art \u2014 Void Rising","God of the Void only.","Void Ascension"],["vex_dominion","J","vex_dominion","Vex Bloodline Art \u2014 Void Control","Creates a dimensional battlefield for 8 s: enemies inside are slowed and take +20% damage while it lasts.","Void Dominion"],["summonab_hawks","SB","hawks","Summoning Art \u2014 Dive Bomb","Dmg ability of the Hawks summon.","Dive Bomb"],["summonab_dragons","SB","dragons","Summoning Art \u2014 Elemental Breath","Dmg ability of the Dragons summon.","Elemental Breath"],["summonab_slugs","SB","slugs","Summoning Art \u2014 Healing Slime","Heal ability of the Slugs summon.","Healing Slime"],["summonab_foxes","SB","foxes","Summoning Art \u2014 Illusion Veil","Stun ability of the Foxes summon.","Illusion Veil"],["summonab_wolves","SB","wolves","Summoning Art \u2014 Pack Rush","Dmg ability of the Wolves summon.","Pack Rush"],["summonab_komainu","SB","komainu","Summoning Art \u2014 Stone Roar","Debuff ability of the Komainu summon.","Stone Roar"],["summon_dragons","SU","dragons","Summoning Art \u2014 Summon: Dragons","Hovers, bites and burns everything in front of it. Passive: Dragon Will \u2014 raw power.","Summon: Dragons"],["summon_foxes","SU","foxes","Summoning Art \u2014 Summon: Foxes","Blinks between foes, foxfire burns, illusions stun. Passive: Foxfire \u2014 burning tails.","Summon: Foxes"],["summon_hawks","SU","hawks","Summoning Art \u2014 Summon: Hawks","Circles overhead, dives on far foes, marks enemies. Passive: Sky Watch \u2014 read the next move.","Summon: Hawks"],["summon_komainu","SU","komainu","Summoning Art \u2014 Summon: Komainu","A stone guardian that taunts, slams and shields you. Passive: Aegis \u2014 legendary guard.","Summon: Komainu"],["summon_raiju","SU","raiju","Summoning Art \u2014 Summon: Raiju","Lightning dashes between foes, stuns and chains. Passive: Static Coat \u2014 retaliation.","Summon: Raiju"],["summon_slugs","SU","slugs","Summoning Art \u2014 Summon: Slugs","Stays by you, regenerates you and spits acid. Passive: Acid Coat \u2014 corrode armor.","Summon: Slugs"],["summon_snakes","SU","snakes","Summoning Art \u2014 Summon: Snakes","Lurks, bites the weakest foe and poisons. Passive: Shed Skin \u2014 mend wounds.","Summon: Snakes"],["summon_toads","SU","toads","Summoning Art \u2014 Summon: Toads","Stays close, taunts foes onto itself and spits water. Passive: Steady Stance \u2014 +guard.","Summon: Toads"],["summon_wolves","SU","wolves","Summoning Art \u2014 Summon: Wolves","Fast melee that flanks your target and pings foes nearby. Passive: Keen Senses \u2014 evade chance.","Summon: Wolves"],["summonab_raiju","SB","raiju","Summoning Art \u2014 Thunder Pounce","Dmg ability of the Raiju summon.","Thunder Pounce"],["summonab_snakes","SB","snakes","Summoning Art \u2014 Venom Fangs","Dmg ability of the Snakes summon.","Venom Fangs"],["summonab_toads","SB","toads","Summoning Art \u2014 Water Gun","Dmg ability of the Toads summon.","Water Gun"],["bxfuse_brace","BF","brace","Susanoo Technique \u2014 Armor Brace","Armor brace: 4 s, -60% damage, pushes enemies back.","Armor Brace"],["sus_s3cleave","SM","s3cleave","Susanoo Technique \u2014 Armored Cleave","Cone attack, radius/length 12 m.","Armored Cleave"],["bxfuse_quake","BF","quake","Susanoo Technique \u2014 Armored Roar","Armored roar: 34 m quake, 2 s stun.","Armored Roar"],["bxfuse_fsweep","BF","fsweep","Susanoo Technique \u2014 Armored Tail Sweep","Armored tail sweep around the body.","Armored Tail Sweep"],["bxfuse_rain","BF","rain","Susanoo Technique \u2014 Arrow Rain","Rain of chakra arrows.","Arrow Rain"],["sus_s2guard","SM","s2guard","Susanoo Technique \u2014 Bone Guard","Guard for 1.2 s, 55% less damage.","Bone Guard"],["sus_s2arm","SM","s2arm","Susanoo Technique \u2014 Chakra Arm","Line attack, radius/length 16 m, pulls.","Chakra Arm"],["sus_s5barrage","SM","s5barrage","Susanoo Technique \u2014 Chakra Barrage","Proj attack, radius/length 40 m.","Chakra Barrage"],["sus_s4proj","SM","s4proj","Susanoo Technique \u2014 Chakra Projectile","Proj attack, radius/length 40 m.","Chakra Projectile"],["sus_s1wave","SM","s1wave","Susanoo Technique \u2014 Chakra Shockwave","Circle attack, radius/length 7 m.","Chakra Shockwave"],["sus_s3weapon","SM","s3weapon","Susanoo Technique \u2014 Chakra Weapon","Proj attack, radius/length 26 m.","Chakra Weapon"],["sus_s4combo","SM","s4combo","Susanoo Technique \u2014 Complete Combo","Cone attack, radius/length 12 m.","Complete Combo"],["bxfuse_blade","BF","blade","Susanoo Technique \u2014 Crescent Blade","Susanoo-armored beast: crescent blade slash.","Crescent Blade"],["sus_s3armor","SM","s3armor","Susanoo Technique \u2014 Defensive Armor","Guard for 3 s, 50% less damage.","Defensive Armor"],["sus_s4slam","SM","s4slam","Susanoo Technique \u2014 Devastating Impact","Circle attack, radius/length 14 m, 1 s stun.","Devastating Slam"],["bxfuse_arrow","BF","arrow","Susanoo Technique \u2014 Flame Arrow","Susanoo-armored beast: flame arrow shot.","Flame Arrow"],["sus_s5dev","SM","s5dev","Susanoo Technique \u2014 Full Devastation","Circle attack, radius/length 18 m, 0.5 s stun.","Full Devastation"],["sus_s2slam","SM","s2slam","Susanoo Technique \u2014 Giant Ground Impact","Circle attack, radius/length 9 m, 0.6 s stun.","Giant Ground Slam"],["sus_heavy2","SH","2","Susanoo Technique \u2014 Hammer Fist","Heavy cone strike; light combo is 2 hits at x2.2.","Hammer Fist"],["sus_s5ult","SM","s5ult","Susanoo Technique \u2014 Heavenfall Severance","Cone attack, radius/length 22 m, 1.2 s stun.","Heavenfall Severance"],["sus_s3impact","SM","s3impact","Susanoo Technique \u2014 Heavy Impact","Circle attack, radius/length 11 m, 0.8 s stun.","Heavy Impact"],["sus_s5strike","SM","s5strike","Susanoo Technique \u2014 Massive Weapon Strike","Line attack, radius/length 30 m.","Massive Weapon Strike"],["sus_heavy3","SH","3","Susanoo Technique \u2014 Overhead Cleave","Heavy cone strike; light combo is 2 hits at x2.8.","Overhead Cleave"],["sus_s1guard","SM","s1guard","Susanoo Technique \u2014 Ribcage Guard","Guard for 1.6 s, 80% less damage.","Ribcage Guard"],["sus_heavy1","SH","1","Susanoo Technique \u2014 Ribcage Impact","Heavy circle strike; light combo is 2 hits at x1.6.","Ribcage Slam"],["sus_s2strike","SM","s2strike","Susanoo Technique \u2014 Skeletal Strike","Cone attack, radius/length 9 m.","Skeletal Strike"],["bxfuse_ult","BF","ult","Susanoo Technique \u2014 Skyrender Blade","Skyrender Blade: huge 72 m-long blade slash (1.3 s charge).","Skyrender Blade"],["sus_heavy5","SH","5","Susanoo Technique \u2014 Sovereign Overhead","Heavy cone strike; light combo is 2 hits at x4.5.","Sovereign Overhead"],["sus_s4dash","SM","s4dash","Susanoo Technique \u2014 Susanoo Dash","Dash attack, radius/length 14 m.","Susanoo Dash"],["sus_stage3","SS","3","Susanoo Technique \u2014 Susanoo: Armored (Iron Vow)","Summons the stage-3 chakra warrior around you.","Susanoo: Armored (Iron Vow)"],["sus_stage4","SS","4","Susanoo Technique \u2014 Susanoo: Complete (Warlord Ascendant)","Summons the stage-4 chakra warrior around you.","Susanoo: Complete (Warlord Ascendant)"],["sus_stage5","SS","5","Susanoo Technique \u2014 Susanoo: Full (Sovereign Colossus)","Summons the stage-5 chakra warrior around you.","Susanoo: Full (Sovereign Colossus)"],["sus_stage1","SS","1","Susanoo Technique \u2014 Susanoo: Ribcage (Kindled Cage)","Summons the stage-1 chakra warrior around you.","Susanoo: Ribcage (Kindled Cage)"],["sus_stage2","SS","2","Susanoo Technique \u2014 Susanoo: Skeletal (Hollow Titan)","Summons the stage-2 chakra warrior around you.","Susanoo: Skeletal (Hollow Titan)"],["bxfuse_fbomb","BF","fbomb","Susanoo Technique \u2014 Tailed Beast Bomb","Tailed Beast Bomb while fused.","Tailed Beast Bomb"],["bxfuse_dash","BF","dash","Susanoo Technique \u2014 Twin Blade Dash","Twin-blade dash through enemies.","Twin Blade Dash"],["sus_heavy4","SH","4","Susanoo Technique \u2014 Two-Hand Impact","Heavy cone strike; light combo is 3 hits at x3.2.","Two-Hand Slam"],["sus_s4sweep","SM","s4sweep","Susanoo Technique \u2014 Weapon Sweep","Circle attack, radius/length 13 m.","Weapon Sweep"],["palmstrike","J","palmstrike","Taijutsu Art \u2014 Palm Strike","Invulnerable dash forward (0.4 s, 0.55 s ult) hitting every enemy passed through.","Palm Strike"],["bxsig_eighttails","BS","eighttails","Beast Technique \u2014 Abyss Ink Lash","Spots attack, 5 hits/spots.","Abyss Ink Lash"],["bt_sixtails","J","bt_sixtails","Beast Technique \u2014 Acid Bubble Tempest","Opens a vortex 7 m ahead that pulls non-boss enemies within 8 m (11 m ult) for 1.2 s, then detonates (unblockable).","Acid Bubble Storm"],["bt_twotails","J","bt_twotails","Beast Technique \u2014 Blue Flame Cats","Creates 3 clones (6 ult) in smoke that rush the nearest enemies within 22 m and strike.","Blue Flame Cats"],["bt_fivetails","J","bt_fivetails","Beast Technique \u2014 Boil Release: Steam Charge","Invulnerable dash forward (0.4 s, 0.55 s ult) hitting every enemy passed through.","Boil Release: Steam Charge"],["bxform_roar","BF","roar","Beast Technique \u2014 Chakra Roar","Chakra roar shockwave.","Chakra Roar"],["bxform_whip","BF","whip","Beast Technique \u2014 Chakra Tail Grab","A chakra tail grabs a target up to 44 m away.","Chakra Tail Grab"],["bxsig_twotails","BS","twotails","Beast Technique \u2014 Cinder Halo","Ring attack, 3 pulses.","Cinder Halo"],["bxform_claws","BF","claws","Beast Technique \u2014 Claw Combo","3-hit claw combo in a 19 m arc.","Claw Combo"],["bt_threetails","J","bt_threetails","Beast Technique \u2014 Coral Palm Shell","Barrier for 6 s (9 s ult): -40% damage taken (-55% ult), destroys enemy projectiles within 9 m, pulses damage in 4 m (7 m ult).","Coral Palm Shell"],["bxsig_threetails","BS","threetails","Beast Technique \u2014 Coral Spire Field","Spots attack, 7 hits/spots.","Coral Spire Field"],["bxsig_onetail","BS","onetail","Beast Technique \u2014 Dune Surge","Line attack.","Dune Surge"],["bxsig_tentails","BS","tentails","Beast Technique \u2014 Eclipse Eye Beam","Beam attack.","Eclipse Eye Beam"],["cloak_eighttails","C","eighttails","Beast Technique \u2014 Eight-Tails Ox-Octopus Cloak","Cloak: x1.48 damage, x1.28 speed, 3 HP/s regen, 20% damage reduction.","Eight-Tails Ox-Octopus Cloak"],["cloak_fivetails","C","fivetails","Beast Technique \u2014 Five-Tails Steam Horse Cloak","Cloak: x1.36 damage, x1.4 speed, 3 HP/s regen, 8% damage reduction.","Five-Tails Steam Horse Cloak"],["cloak_fourtails","C","fourtails","Beast Technique \u2014 Four-Tails Lava Ape Cloak","Cloak: x1.46 damage, x1.22 speed, 2 HP/s regen, 15% damage reduction.","Four-Tails Lava Ape Cloak"],["bxsig_seventails","BS","seventails","Beast Technique \u2014 Gale Wingstorm","Cone attack.","Gale Wingstorm"],["bt_eighttails","J","bt_eighttails","Beast Technique \u2014 Ink Lariat","Invulnerable dash forward (0.4 s, 0.55 s ult) hitting every enemy passed through.","Ink Lariat"],["bt_fourtails","J","bt_fourtails","Beast Technique \u2014 Lava Release: Volcano","Calls down up to 6 strikes (10 for ultimates) on enemies within 10 m (14 m ult), each a 2.6 m blast.","Lava Release: Volcano"],["bxsig_fourtails","BS","fourtails","Beast Technique \u2014 Magma Spit","Lob attack, 3 hits/spots.","Magma Spit"],["cloak_ninetails","C","ninetails","Beast Technique \u2014 Nine-Tails Fox Cloak","Cloak: x1.5 damage, x1.35 speed, 6 HP/s regen, 0% damage reduction.","Nine-Tails Fox Cloak"],["bxsig_ninetails","BS","ninetails","Beast Technique \u2014 Ninefold Ember Fan","Fan attack, 9 hits/spots.","Ninefold Ember Fan"],["cloak_onetail","C","onetail","Beast Technique \u2014 One-Tail Sand Spirit Cloak","Cloak: x1.35 damage, x1.2 speed, 0 HP/s regen, 35% damage reduction.","One-Tail Sand Spirit Cloak"],["bxform_pounce","BF","pounce","Beast Technique \u2014 Pounce Smash","Leap onto a target and smash (14 m).","Pounce Smash"],["bt_onetail","J","bt_onetail","Beast Technique \u2014 Sand Coffin","Unblockable: damages and stuns every enemy within 9 m (13 m ult) for 3.2 s (1.8 s on bosses).","Sand Coffin"],["bxsig_fivetails","BS","fivetails","Beast Technique \u2014 Scalding Geyser","Burst attack.","Scalding Geyser"],["bt_seventails","J","bt_seventails","Beast Technique \u2014 Scale Powder Blind","Unblockable: damages and stuns every enemy within 9 m (13 m ult) for 3.2 s (1.8 s on bosses).","Scale Powder Blind"],["cloak_seventails","C","seventails","Beast Technique \u2014 Seven-Tails Beetle Cloak","Cloak: x1.38 damage, x1.45 speed, 1 HP/s regen, 5% damage reduction.","Seven-Tails Beetle Cloak"],["cloak_sixtails","C","sixtails","Beast Technique \u2014 Six-Tails Slug Cloak","Cloak: x1.32 damage, x1.18 speed, 6 HP/s regen, 15% damage reduction.","Six-Tails Slug Cloak"],["bxform_slam","BF","slam","Beast Technique \u2014 Tail Impact","Tail slam, 13 m blast, 1.2 s stun.","Tail Slam"],["bxform_sweep","BF","sweep","Beast Technique \u2014 Tail Sweep","Sweeping tail strikes around the beast.","Tail Sweep"],["beastbomb","J","beastbomb","Beast Technique \u2014 Tailed Beast Bomb","Charged beast-chakra sphere launched for a huge 10 m explosion; needs sealed beast + 30 sync.","Tailed Beast Bomb"],["bxform_bomb","BF","bomb","Beast Technique \u2014 Tailed Beast Bomb","Charge and fire a Tailed Beast Bomb from the giant form.","Tailed Beast Bomb"],["cloak_tentails","C","tentails","Beast Technique \u2014 Ten-Tails Cloak","Cloak: x1.7 damage, x1.4 speed, 8 HP/s regen, 30% damage reduction.","Ten-Tails Cloak"],["bt_tentails","J","bt_tentails","Beast Technique \u2014 Ten-Tails Tree Lances","Calls down up to 6 strikes (10 for ultimates) on enemies within 10 m (14 m ult), each a 2.6 m blast.","Ten-Tails Tree Lances"],["cloak_threetails","C","threetails","Beast Technique \u2014 Three-Tails Coral Turtle Cloak","Cloak: x1.3 damage, x1.12 speed, 1 HP/s regen, 40% damage reduction.","Three-Tails Coral Turtle Cloak"],["bxsig_sixtails","BS","sixtails","Beast Technique \u2014 Tidal Bubble Ward","Shield attack.","Tidal Bubble Ward"],["cloak_twotails","C","twotails","Beast Technique \u2014 Two-Tails Flame Cat Cloak","Cloak: x1.38 damage, x1.3 speed, 2 HP/s regen, 10% damage reduction.","Two-Tails Flame Cat Cloak"],["power_gates","P","gates","Combat Form \u2014 Eight Gates","Press B to open the next gate (1\u21928): each gate +6% speed and +10% damage, but drains your health faster. Press B at gate 8 to close them.","Eight Gates"],["cl_shirogane_u","J","cl_shirogane_u","Ultimate Technique \u2014 Absolute Zero","ULTIMATE version (bigger radius / longer). Burst around the caster: unblockable AoE in 6.5 m (10 m ult), launches enemies, brief invulnerability.","Absolute Zero"],["cl_yuki_u","J","cl_yuki_u","Ultimate Technique \u2014 Black Ice Dragon","ULTIMATE version (bigger radius / longer). A piercing wave that hits every enemy in a straight line 20 m long (30 m and unblockable for ultimates).","Black Ice Dragon"],["cl_karma_u","J","cl_karma_u","Ultimate Technique \u2014 Complete Karma Awakening","ULTIMATE version (bigger radius / longer). A piercing wave that hits every enemy in a straight line 20 m long (30 m and unblockable for ultimates).","Complete Karma Awakening"],["cl_kaguya_u","J","cl_kaguya_u","Ultimate Technique \u2014 Dance of the Seedling Fern","ULTIMATE version (bigger radius / longer). Calls down up to 6 strikes (10 for ultimates) on enemies within 10 m (14 m ult), each a 2.6 m blast.","Dance of the Seedling Fern"],["cl_senju_u","J","cl_senju_u","Ultimate Technique \u2014 Deep Forest Emergence","ULTIMATE version (bigger radius / longer). Calls down up to 6 strikes (10 for ultimates) on enemies within 10 m (14 m ult), each a 2.6 m blast.","Deep Forest Emergence"],["cl_tsukino_u","J","cl_tsukino_u","Ultimate Technique \u2014 Eclipse Dream","ULTIMATE version (bigger radius / longer). Opens a vortex 7 m ahead that pulls non-boss enemies within 8 m (11 m ult) for 1.2 s, then detonates (unblockable).","Eclipse Dream"],["cl_hyuga_u","J","cl_hyuga_u","Ultimate Technique \u2014 Eight Trigrams Mountain Crusher","ULTIMATE version (bigger radius / longer). Burst around the caster: unblockable AoE in 6.5 m (10 m ult), launches enemies, brief invulnerability.","Eight Trigrams Mountain Crusher"],["cl_hoshino_u","J","cl_hoshino_u","Ultimate Technique \u2014 Falling Stars","ULTIMATE version (bigger radius / longer). Calls down up to 6 strikes (10 for ultimates) on enemies within 10 m (14 m ult), each a 2.6 m blast.","Falling Stars"],["cl_hozuki_u","J","cl_hozuki_u","Ultimate Technique \u2014 Giant Water Wave","ULTIMATE version (bigger radius / longer). A piercing wave that hits every enemy in a straight line 20 m long (30 m and unblockable for ultimates).","Giant Water Wave"],["cl_mori_u","J","cl_mori_u","Ultimate Technique \u2014 Great Root Prison","ULTIMATE version (bigger radius / longer). Unblockable: damages and stuns every enemy within 9 m (13 m ult) for 3.2 s (1.8 s on bosses).","Great Root Prison"],["cl_otsutsuki_u","J","cl_otsutsuki_u","Ultimate Technique \u2014 Heavenly Dimension","ULTIMATE version (bigger radius / longer). Burst around the caster: unblockable AoE in 6.5 m (10 m ult), launches enemies, brief invulnerability.","Heavenly Dimension"],["cl_ryujin_u","J","cl_ryujin_u","Ultimate Technique \u2014 Heavenly Dragon Rising","ULTIMATE version (bigger radius / longer). Burst around the caster: unblockable AoE in 6.5 m (10 m ult), launches enemies, brief invulnerability.","Heavenly Dragon Ascension"],["gj_purple","J","gj_purple","Ultimate Technique \u2014 Hollow Purple","Blue and Red fused: a 0.9 s wind-up, then a 30 m beam that erases everything in its path and ignores blocking.","Hollow Purple"],["cl_kuro_u","J","cl_kuro_u","Ultimate Technique \u2014 Hundred Shadows","ULTIMATE version (bigger radius / longer). Creates 3 clones (6 ult) in smoke that rush the nearest enemies within 22 m and strike.","Hundred Shadows"],["cl_aburame_u","J","cl_aburame_u","Ultimate Technique \u2014 Insect Sphere","ULTIMATE version (bigger radius / longer). Burst around the caster: unblockable AoE in 6.5 m (10 m ult), launches enemies, brief invulnerability.","Insect Sphere"],["cl_sarutobi_u","J","cl_sarutobi_u","Ultimate Technique \u2014 Monkey King Staff Smash","ULTIMATE version (bigger radius / longer). Calls down up to 6 strikes (10 for ultimates) on enemies within 10 m (14 m ult), each a 2.6 m blast.","Monkey King Staff Smash"],["cl_raiko_u","J","cl_raiko_u","Ultimate Technique \u2014 Raijin's Judgement","ULTIMATE version (bigger radius / longer). Calls down up to 6 strikes (10 for ultimates) on enemies within 10 m (14 m ult), each a 2.6 m blast.","Raijin's Judgment"],["cl_ketsuryu_u","J","cl_ketsuryu_u","Ultimate Technique \u2014 Sea of Blood","ULTIMATE version (bigger radius / longer). Opens a vortex 7 m ahead that pulls non-boss enemies within 8 m (11 m ult) for 1.2 s, then detonates (unblockable).","Sea of Blood"],["cl_nara_u","J","cl_nara_u","Ultimate Technique \u2014 Shadow Imitation: Total Control","ULTIMATE version (bigger radius / longer). Unblockable: damages and stuns every enemy within 9 m (13 m ult) for 3.2 s (1.8 s on bosses).","Shadow Imitation: Total Control"],["cl_amateru_u","J","cl_amateru_u","Ultimate Technique \u2014 Sun Goddess's Fury","ULTIMATE version (bigger radius / longer). Calls down up to 6 strikes (10 for ultimates) on enemies within 10 m (14 m ult), each a 2.6 m blast.","Sun Goddess's Wrath"],["cl_akimichi_u","J","cl_akimichi_u","Ultimate Technique \u2014 Super Expansion Impact","ULTIMATE version (bigger radius / longer). Calls down up to 6 strikes (10 for ultimates) on enemies within 10 m (14 m ult), each a 2.6 m blast.","Super Expansion Slam"],["cl_uchiha_u","J","cl_uchiha_u","Ultimate Technique \u2014 Susanoo","ULTIMATE version (bigger radius / longer). Barrier for 6 s (9 s ult): -40% damage taken (-55% ult), destroys enemy projectiles within 9 m, pulses damage in 4 m (7 m ult).","Susanoo"],["cl_tetsu_u","J","cl_tetsu_u","Ultimate Technique \u2014 Tectonic Crush","ULTIMATE version (bigger radius / longer). Calls down up to 6 strikes (10 for ultimates) on enemies within 10 m (14 m ult), each a 2.6 m blast.","Tectonic Crush"],["cl_fuma_u","J","cl_fuma_u","Ultimate Technique \u2014 Thousand Blade Tempest","ULTIMATE version (bigger radius / longer). Calls down up to 6 strikes (10 for ultimates) on enemies within 10 m (14 m ult), each a 2.6 m blast.","Thousand Blade Storm"],["cl_uzumaki_u","J","cl_uzumaki_u","Ultimate Technique \u2014 Thousand Chain Seal","ULTIMATE version (bigger radius / longer). Unblockable: damages and stuns every enemy within 9 m (13 m ult) for 3.2 s (1.8 s on bosses).","Thousand Chain Seal"],["cl_petal_u","J","cl_petal_u","Ultimate Technique \u2014 Thousand Petal Calamity","ULTIMATE version (bigger radius / longer). Calls down up to 6 strikes (10 for ultimates) on enemies within 10 m (14 m ult), each a 2.6 m blast.","Thousand Petal Catastrophe"],["cl_arashi_u","J","cl_arashi_u","Ultimate Technique \u2014 Thunderstorm Cataclysm","ULTIMATE version (bigger radius / longer). Calls down up to 6 strikes (10 for ultimates) on enemies within 10 m (14 m ult), each a 2.6 m blast.","Thunderstorm Cataclysm"],["cl_inuzuka_u","J","cl_inuzuka_u","Ultimate Technique \u2014 Tunneling Fang Tempest","ULTIMATE version (bigger radius / longer). Creates 3 clones (6 ult) in smoke that rush the nearest enemies within 22 m and strike.","Tunneling Fang Storm"],["cl_kaze_u","J","cl_kaze_u","Ultimate Technique \u2014 Vacuum Cyclone","ULTIMATE version (bigger radius / longer). Opens a vortex 7 m ahead that pulls non-boss enemies within 8 m (11 m ult) for 1.2 s, then detonates (unblockable).","Vacuum Typhoon"],["cl_venture_u","J","cl_venture_u","Ultimate Technique \u2014 Worldbreaker","ULTIMATE version (bigger radius / longer). A piercing wave that hits every enemy in a straight line 20 m long (30 m and unblockable for ultimates).","Worldbreaker"]];
  // 18 of the owner's descriptions are raw stat dumps (eye buff JSON such as {"xray":true}, or "Toggle: control +15% ...").
  // They are held back by default (the in-game description stays, the new NAME still applies). Set true to use them as written.
  var RAW_DESCS = false;
  var EM = String.fromCharCode(8212);
  var BY = {}, LIST = [], applied = {};
  function rawDesc(d){ return /[{}]/.test(d) || /^Toggle:/.test(d); }
  function shortOf(n){ var i = n.indexOf(" " + EM + " "); return i > 0 ? n.slice(i + 3) : n; }
  for(var i = 0; i < ROWS.length; i++){
    var r = ROWS[i], o = { id: r[0], k: r[1], key: r[2], name: r[3], desc: r[4], old: r[5] };
    o.useDesc = !!o.desc && (RAW_DESCS || !rawDesc(o.desc)); o.short = shortOf(o.name);
    BY[o.id] = o; LIST.push(o);
  }
  function rows(k){ return LIST.filter(function(o){ return o.k === k; }); }
  function mark(o){ applied[o.id] = 1; }
  // object -> row id, for icons: every table entry renamed above is remembered, so a display site can pass the entry itself
  var OBJ = typeof WeakMap === "function" ? new WeakMap() : null;
  function reg(e, o){ try{ if(OBJ && e && typeof e === "object") OBJ.set(e, o.id); var em = Array.isArray(e) ? e[0] : e.icon; if(em && !EMO[o.id] && typeof em === "string") EMO[o.id] = em; }catch(x){} }
  function setND(e, o, descKey){ if(!e) return false; reg(e, o); e.name = o.name; if(o.useDesc) e[descKey || "desc"] = o.desc; mark(o); return true; }

  function game(R){
    R = R || {};
    var J = R.JUTSU || {}, D = R.DOJUTSU || {}, B = R.BEASTS || {}, P = R.POWERS || {}, W2 = R.W2 || {}, E = R.EVOS || [];
    rows("J").forEach(function(o){ setND(J[o.key], o); });
    rows("E").forEach(function(o){ for(var i = 0; i < E.length; i++) if(E[i] && E[i].id === o.key){ setND(E[i], o, "fx"); break; } });
    rows("D").forEach(function(o){ if(setND(D[o.key], o)) D[o.key].shortName = o.short; });
    rows("C").forEach(function(o){ var b = B[o.key]; if(!b) return; b.cloakName = o.name; if(o.useDesc) b.cloakDesc = o.desc; mark(o); });
    rows("P").forEach(function(o){ var p = P[o.key]; if(!p) return; p.name = o.name;
      if(o.useDesc){ if(W2[o.key]) W2[o.key].effect = o.desc; if(!W2[o.key] || p.desc != null) p.desc = o.desc; } mark(o); });
    // Ryukami awakening cinematic: a fixed [icon, name] list built at load time
    var C = R.CINE;
    if(Array.isArray(C)) C.forEach(function(c){ if(!Array.isArray(c)) return;
      for(var i = 0; i < LIST.length; i++){ var o = LIST[i]; if(o.k === "J" && /^cel_/.test(o.key) && o.old === c[1]){ reg(c, o); c[1] = o.name; break; } } });
    return api;
  }

  function mod(name, R){
    R = R || {};
    try{
      if(name === "dojutsu2"){
        var S = R.SIGS || [];
        rows("G").forEach(function(o){ var s = S.filter(function(x){ return x && x.id === o.key; })[0]; if(!s) return;
          if(s.ab) setND(s.ab, o); else setND(s, o); });
        if(R.NAMES) rows("D").forEach(function(o){ if(R.NAMES[o.key] != null) R.NAMES[o.key] = o.name; });
      } else if(name === "eyecat"){
        var T = R.STATIC || {};
        rows("D").forEach(function(o){ var e = T[o.key]; if(e){ e.name = o.name; if(o.useDesc && e.desc != null) e.desc = o.desc; } });
      } else if(name === "sage"){
        rows("ST").forEach(function(o){ (R.TIERS || []).forEach(function(t){ if(t && t.id === o.key) setND(t, o); }); });
        rows("SA").forEach(function(o){ (R.ABILITIES || []).forEach(function(a){ if(a && a.id === o.key) setND(a, o); }); });
      } else if(name === "marks"){
        rows("M").forEach(function(o){ (R.REGISTRY || []).forEach(function(m){ if(!m || m.id !== o.key) return;
          if(m.fullName && m.fullName.indexOf(m.name) === 0) m.fullName = o.name + m.fullName.slice(m.name.length);
          setND(m, o); }); });
        var K = R.KG_PASSIVE || [];
        rows("K").forEach(function(o){ for(var i = 0; i < K.length; i++){ if(typeof K[i] === "string" && K[i].indexOf(o.old + ":") === 0){
          var d = o.desc && o.desc.indexOf(o.old + ":") === 0 ? o.desc.slice(o.old.length + 1) : (o.desc ? " " + o.desc : K[i].slice(o.old.length + 1));
          K[i] = o.name + ":" + d; mark(o); break; } } });
      } else if(name === "summon2"){
        var RO = R.ROSTER || [];
        function fam(k){ return RO.filter(function(x){ return x && x.id === k; })[0]; }
        rows("SU").forEach(function(o){ var f = fam(o.key); if(!f) return; reg(f, o); f.title = o.name;
          if(o.useDesc){ var j = o.desc.indexOf(" Passive: ");
            if(j > 0){ f.roleText = o.desc.slice(0, j); f.passive = o.desc.slice(j + 10).replace(/\.$/, ""); } else f.roleText = o.desc; }
          mark(o); });
        rows("SB").forEach(function(o){ var f = fam(o.key); if(f && f.abil) setND(f.abil, o); });
      } else if(name === "susanoo2"){
        var ST = R.STAGES || [], MV = R.MOVES || {}, AT = R.ATK || [];
        rows("SS").forEach(function(o){ var s = ST[+o.key]; if(!s) return; s.full = o.name; if(o.useDesc) s.desc = o.desc; mark(o); });
        rows("SH").forEach(function(o){ var a = AT[+o.key]; if(a && a.heavy) setND(a.heavy, o); });
        rows("SM").forEach(function(o){ for(var k in MV){ (MV[k] || []).forEach(function(m){ if(m && m.id === o.key){ setND(m, o); m.short = o.short; } }); } });
      } else if(name === "bx"){
        var Y = R.Y || {}, OE = R.oe || {}, RT = R.Rt || {};
        rows("BF").forEach(function(o){ if(setND(Y[o.key], o)) Y[o.key].short = o.short; });  // .short: the 60px move buttons
        rows("BS").forEach(function(o){ setND(OE[o.key], o); });
        // the same moves under a second key: the partial-form Pounce and the full Nine-Tails form's Ember Fan
        var po = BY.bxform_pounce, em = BY.bxsig_ninetails;
        if(po && RT.pounce){ reg(RT.pounce, po); RT.pounce.name = po.name; if(po.useDesc) RT.pounce.desc = po.desc; }
        if(em && Y.ember){ reg(Y.ember, em); Y.ember.name = em.name; if(em.useDesc) Y.ember.desc = em.desc; }
      }
    }catch(e){ try{ console.warn("jutsu names (" + name + ")", e); }catch(x){} }
    return api;
  }

  // Owner command lookups (/givejutsu, slot, eye ...): the name loop in game.js now sees the new names; this makes the
  // old names (and new names typed without the dash or punctuation) resolve to the same id. Returns a key of `table`.
  function norm(s){ return String(s == null ? "" : s).toLowerCase().replace(/[^a-z0-9]/g, ""); }
  function find(table, q, loose){
    if(!table || q == null) return null;
    var n = norm(q); if(!n) return null;
    var hit = null;
    for(var i = 0; i < LIST.length && !hit; i++){
      var o = LIST[i]; if(o.k !== "J" && o.k !== "D" && o.k !== "P") continue;
      var e = table[o.key]; if(!e || e.name !== o.name) continue;
      if(loose ? norm(o.old).indexOf(n) >= 0 : (norm(o.old) === n || norm(o.name) === n)) hit = o.key;
    }
    return hit;
  }

  // ---- Icons (v1.156): the 489 icons ship as 4 sprite sheets, icons/jutsu_atlas_<n>.png (64 px cells on a 66 px pitch,
  // grouped by category: clan techniques, other jutsu, eyes/Susanoo/marks, beasts/summons/sage). An icon is a span the size
  // of the emoji box (1.25em) showing its cell as a CSS background, so it scales with the font and stays crisp at 24-48 px.
  // A sheet is fetched the first time one of its icons is shown; until it has loaded the span shows the old emoji, and if
  // the sheet fails to load the emoji simply stays (that sheet is not tried again this session). Map: id -> [sheet, cell].
  var ATLAS = {"at":{"amaterasu":[2,3],"an_authority":[0,42],"an_eyes":[0,107],"an_regen":[0,166],"an_venuz":[0,199],"azurepulse":[2,2],"beastbomb":[3,64],"bloodstorm":[2,6],"bonedance":[0,20],"bt_eighttails":[3,50],"bt_fivetails":[3,37],"bt_fourtails":[3,51],"bt_onetail":[3,57],"bt_seventails":[3,59],"bt_sixtails":[3,35],"bt_tentails":[3,67],"bt_threetails":[3,42],"bt_twotails":[3,36],"bxform_bomb":[3,65],"bxform_claws":[3,41],"bxform_pounce":[3,56],"bxform_roar":[3,38],"bxform_slam":[3,62],"bxform_sweep":[3,63],"bxform_whip":[3,39],"bxfuse_arrow":[2,88],"bxfuse_blade":[2,85],"bxfuse_brace":[2,73],"bxfuse_dash":[2,108],"bxfuse_fbomb":[2,107],"bxfuse_fsweep":[2,76],"bxfuse_quake":[2,75],"bxfuse_rain":[2,77],"bxfuse_ult":[2,99],"bxsig_eighttails":[3,34],"bxsig_fivetails":[3,58],"bxsig_fourtails":[3,52],"bxsig_ninetails":[3,54],"bxsig_onetail":[3,44],"bxsig_seventails":[3,49],"bxsig_sixtails":[3,69],"bxsig_tentails":[3,45],"bxsig_threetails":[3,43],"bxsig_twotails":[3,40],"cb_aburame_1":[0,10],"cb_aburame_2":[0,21],"cb_aburame_3":[0,184],"cb_aburame_4":[0,79],"cb_akimichi_1":[0,139],"cb_akimichi_2":[0,92],"cb_akimichi_3":[0,53],"cb_akimichi_4":[0,64],"cb_amateru_1":[0,183],"cb_amateru_2":[0,41],"cb_amateru_3":[0,165],"cb_amateru_4":[0,118],"cb_arashi_1":[0,173],"cb_arashi_2":[0,70],"cb_arashi_3":[0,187],"cb_arashi_4":[0,83],"cb_celestial_1":[0,175],"cb_celestial_2":[0,75],"cb_celestial_3":[0,23],"cb_celestial_4":[0,47],"cb_fuma_1":[0,170],"cb_fuma_2":[0,13],"cb_fuma_3":[0,180],"cb_fuma_4":[0,99],"cb_hoshino_1":[0,177],"cb_hoshino_2":[0,32],"cb_hoshino_3":[0,33],"cb_hoshino_4":[0,119],"cb_hozuki_1":[0,193],"cb_hozuki_2":[0,103],"cb_hozuki_3":[0,138],"cb_hozuki_4":[0,207],"cb_hyuga_1":[0,2],"cb_hyuga_2":[0,198],"cb_hyuga_3":[0,82],"cb_hyuga_4":[0,30],"cb_inuzuka_1":[0,29],"cb_inuzuka_2":[0,145],"cb_inuzuka_3":[0,80],"cb_inuzuka_4":[0,122],"cb_kaguya_1":[0,109],"cb_kaguya_2":[0,169],"cb_kaguya_3":[0,94],"cb_kaguya_4":[0,19],"cb_karma_1":[0,147],"cb_karma_2":[0,108],"cb_karma_3":[0,130],"cb_karma_4":[0,96],"cb_kaze_1":[0,61],"cb_kaze_2":[0,211],"cb_kaze_3":[0,39],"cb_kaze_4":[0,161],"cb_ketsuryu_1":[0,16],"cb_ketsuryu_2":[0,35],"cb_ketsuryu_3":[0,197],"cb_ketsuryu_4":[0,133],"cb_kuro_1":[0,116],"cb_kuro_2":[0,90],"cb_kuro_3":[0,148],"cb_kuro_4":[0,12],"cb_mori_1":[0,101],"cb_mori_2":[0,115],"cb_mori_3":[0,69],"cb_mori_4":[0,121],"cb_nara_1":[0,149],"cb_nara_2":[0,48],"cb_nara_3":[0,104],"cb_nara_4":[0,117],"cb_otsutsuki_1":[0,113],"cb_otsutsuki_2":[0,77],"cb_otsutsuki_3":[0,202],"cb_otsutsuki_4":[0,22],"cb_petal_1":[0,190],"cb_petal_2":[0,142],"cb_petal_3":[0,126],"cb_petal_4":[0,63],"cb_raiko_1":[0,168],"cb_raiko_2":[0,178],"cb_raiko_3":[0,5],"cb_raiko_4":[0,192],"cb_ryujin_1":[0,215],"cb_ryujin_2":[0,45],"cb_ryujin_3":[0,144],"cb_ryujin_4":[0,160],"cb_sarutobi_1":[0,55],"cb_sarutobi_2":[0,162],"cb_sarutobi_3":[0,174],"cb_sarutobi_4":[0,74],"cb_senju_1":[0,141],"cb_senju_2":[0,189],"cb_senju_3":[0,200],"cb_senju_4":[0,57],"cb_shirogane_1":[0,59],"cb_shirogane_2":[0,137],"cb_shirogane_3":[0,158],"cb_shirogane_4":[0,65],"cb_tetsu_1":[0,93],"cb_tetsu_2":[0,24],"cb_tetsu_3":[0,179],"cb_tetsu_4":[0,4],"cb_tsukino_1":[0,114],"cb_tsukino_2":[0,106],"cb_tsukino_3":[0,194],"cb_tsukino_4":[0,34],"cb_uchiha_1":[0,50],"cb_uchiha_2":[0,36],"cb_uchiha_3":[0,129],"cb_uchiha_4":[0,88],"cb_uzumaki_1":[0,146],"cb_uzumaki_2":[0,171],"cb_uzumaki_3":[0,208],"cb_uzumaki_4":[0,209],"cb_venture_1":[0,56],"cb_venture_2":[0,66],"cb_venture_3":[0,127],"cb_venture_4":[0,135],"cb_vex_1":[0,203],"cb_vex_2":[0,120],"cb_vex_3":[0,204],"cb_vex_4":[0,31],"cb_yuki_1":[0,163],"cb_yuki_2":[0,110],"cb_yuki_3":[0,14],"cb_yuki_4":[0,85],"cel_authority":[1,1],"cel_chains":[1,0],"cel_devourer":[1,5],"cel_dominion":[1,7],"cel_godspeed":[1,4],"cel_heavenly":[1,2],"cel_judgment":[1,3],"cel_rupture":[1,6],"chakrablast":[1,24],"cl_aburame_1":[0,91],"cl_aburame_2":[0,27],"cl_aburame_u":[1,74],"cl_akimichi_1":[0,81],"cl_akimichi_2":[0,124],"cl_akimichi_u":[1,80],"cl_amateru_1":[0,164],"cl_amateru_2":[0,72],"cl_amateru_u":[1,79],"cl_arashi_1":[0,182],"cl_arashi_2":[0,40],"cl_arashi_u":[1,86],"cl_fuma_1":[0,212],"cl_fuma_2":[0,213],"cl_fuma_u":[1,83],"cl_hoshino_1":[0,28],"cl_hoshino_2":[0,176],"cl_hoshino_u":[1,67],"cl_hozuki_1":[0,206],"cl_hozuki_2":[0,84],"cl_hozuki_u":[1,68],"cl_hyuga_1":[0,196],"cl_hyuga_2":[0,159],"cl_hyuga_u":[1,66],"cl_inuzuka_1":[0,52],"cl_inuzuka_2":[0,9],"cl_inuzuka_u":[1,87],"cl_kaguya_1":[0,18],"cl_kaguya_2":[0,210],"cl_kaguya_u":[1,63],"cl_karma_1":[0,26],"cl_karma_2":[0,167],"cl_karma_3":[0,97],"cl_karma_u":[1,62],"cl_kaze_1":[0,62],"cl_kaze_2":[0,185],"cl_kaze_u":[1,88],"cl_ketsuryu_1":[0,15],"cl_ketsuryu_2":[0,37],"cl_ketsuryu_u":[1,77],"cl_kuro_1":[0,153],"cl_kuro_2":[0,152],"cl_kuro_u":[1,73],"cl_mori_1":[0,140],"cl_mori_2":[0,188],"cl_mori_u":[1,69],"cl_nara_1":[0,157],"cl_nara_2":[0,156],"cl_nara_u":[1,78],"cl_otsutsuki_1":[0,195],"cl_otsutsuki_2":[0,25],"cl_otsutsuki_3":[0,3],"cl_otsutsuki_u":[1,70],"cl_petal_1":[0,125],"cl_petal_2":[0,17],"cl_petal_3":[0,51],"cl_petal_u":[1,85],"cl_raiko_1":[0,102],"cl_raiko_2":[0,191],"cl_raiko_u":[1,76],"cl_ryujin_1":[0,46],"cl_ryujin_2":[0,44],"cl_ryujin_u":[1,71],"cl_sarutobi_1":[0,7],"cl_sarutobi_2":[0,54],"cl_sarutobi_u":[1,75],"cl_senju_1":[0,214],"cl_senju_2":[0,73],"cl_senju_u":[1,64],"cl_shirogane_1":[0,86],"cl_shirogane_2":[0,58],"cl_shirogane_u":[1,60],"cl_tetsu_1":[0,49],"cl_tetsu_2":[0,181],"cl_tetsu_u":[1,82],"cl_tsukino_1":[0,112],"cl_tsukino_2":[0,105],"cl_tsukino_u":[1,65],"cl_uchiha_1":[0,67],"cl_uchiha_2":[0,38],"cl_uchiha_3":[0,95],"cl_uchiha_u":[1,81],"cl_uzumaki_1":[0,1],"cl_uzumaki_2":[0,8],"cl_uzumaki_u":[1,84],"cl_venture_1":[0,136],"cl_venture_2":[0,43],"cl_venture_3":[0,201],"cl_venture_u":[1,89],"cl_yuki_1":[0,87],"cl_yuki_2":[0,60],"cl_yuki_u":[1,61],"cloak_eighttails":[3,46],"cloak_fivetails":[3,47],"cloak_fourtails":[3,48],"cloak_ninetails":[3,53],"cloak_onetail":[3,55],"cloak_seventails":[3,60],"cloak_sixtails":[3,61],"cloak_tentails":[3,66],"cloak_threetails":[3,68],"cloak_twotails":[3,70],"combo_boundless":[2,25],"combo_convergence":[2,10],"combo_crimson":[2,5],"combo_dimension":[2,57],"combo_divinesus":[2,22],"combo_efficiency":[2,0],"combo_eternalflame":[2,15],"combo_foresight":[2,36],"combo_genesis":[2,11],"combo_lunar":[2,33],"combo_otsutsuki":[2,61],"combo_rift":[2,38],"combo_selfmade":[2,48],"combo_sixpaths":[2,56],"combo_sunmoon":[2,24],"combo_tenten":[2,58],"combo_twinmgk":[2,62],"combo_twinrin":[2,37],"el_earth_1":[1,26],"el_earth_2":[1,25],"el_earth_3":[1,40],"el_fire_1":[1,27],"el_fire_2":[1,30],"el_fire_3":[1,23],"el_lightning_1":[1,33],"el_lightning_2":[1,41],"el_lightning_3":[1,32],"el_water_1":[1,44],"el_water_2":[1,43],"el_water_3":[1,31],"el_wind_1":[1,36],"el_wind_2":[1,29],"el_wind_3":[1,42],"el_yin_1":[1,34],"el_yin_2":[1,38],"el_yin_3":[1,46],"enton":[2,4],"evo_by2":[2,8],"evo_by3":[2,9],"evo_cr1":[2,19],"evo_cr2":[2,20],"evo_cu2":[2,13],"evo_ems":[2,17],"evo_jg":[2,29],"evo_jg2":[2,30],"evo_kg2":[2,32],"evo_ms":[2,35],"evo_rg":[2,42],"evo_rn1":[2,45],"evo_rn2":[2,44],"evo_rn3":[2,47],"evo_rn4":[2,46],"evo_rs":[2,40],"evo_sh2":[2,51],"evo_sh3":[2,52],"evo_sx2":[2,54],"evo_sx3":[2,55],"evo_tg":[2,60],"eye_byakugan":[2,7],"eye_creation":[2,18],"eye_customeye":[2,12],"eye_eternal":[2,16],"eye_jougan":[2,27],"eye_ketsuryugan":[2,31],"eye_mangekyo":[2,34],"eye_rinnegan":[2,41],"eye_rinnesharingan":[2,39],"eye_rinshogan":[2,43],"eye_sharingan":[2,49],"eye_sixeyes":[2,53],"eye_tenseigan":[2,59],"fireball":[1,28],"gazeflare":[2,21],"genjutsu":[2,50],"gj_blue":[0,100],"gj_infinity":[0,89],"gj_purple":[1,72],"gj_red":[0,134],"gk_ki":[0,98],"grove":[0,71],"jouganrift":[2,28],"jw_army":[0,150],"jw_authority":[0,143],"jw_exchange":[0,154],"jw_extract":[0,155],"kg_dust":[1,8],"kg_ice":[1,9],"kg_lava":[1,12],"kg_magnet":[1,10],"kg_storm":[1,11],"kg_wood":[1,13],"kurogami_p1":[2,65],"kurogami_p2":[2,70],"kurogami_p3":[2,66],"kurogami_p4":[2,69],"mark_binding":[2,64],"mark_crimson":[2,67],"mark_kurogami":[2,68],"mark_verdant":[2,71],"mark_void":[2,72],"multiclone":[1,35],"palms64":[2,14],"palmstrike":[1,58],"phoenix":[0,128],"power_gates":[1,59],"power_perfectsage":[3,12],"power_resurrection":[1,48],"power_sage":[3,13],"power_sixchakra":[3,14],"power_sixpaths":[3,15],"power_tota":[1,47],"pull":[2,63],"push":[2,1],"rin_destruction":[1,18],"rin_dominion":[1,16],"rin_judgment":[1,15],"rin_mirror":[1,17],"rin_perception":[1,19],"rin_reflect":[1,14],"rin_rift":[1,21],"rin_soulbind":[1,20],"rin_voidstep":[1,22],"rm_blackflame":[0,11],"rm_predator":[0,131],"rm_sage":[0,68],"rm_waterblade":[0,205],"rotation":[0,123],"sage_art":[3,1],"sage_burst":[3,3],"sage_counter":[3,5],"sage_dash":[3,6],"sage_move":[3,7],"sage_sense":[3,8],"sage_strike":[3,9],"sage_tech":[3,10],"sagetier_grand":[3,0],"sagetier_mastered":[3,2],"sagetier_perfected":[3,4],"sagetier_unstable":[3,11],"shadowbind":[0,151],"shadowclone":[1,37],"spiral":[0,172],"substitution":[1,39],"summon_dragons":[3,22],"summon_foxes":[3,23],"summon_hawks":[3,24],"summon_komainu":[3,25],"summon_raiju":[3,26],"summon_slugs":[3,27],"summon_snakes":[3,28],"summon_toads":[3,29],"summon_wolves":[3,30],"summonab_dragons":[3,17],"summonab_foxes":[3,19],"summonab_hawks":[3,16],"summonab_komainu":[3,21],"summonab_raiju":[3,31],"summonab_slugs":[3,18],"summonab_snakes":[3,32],"summonab_toads":[3,33],"summonab_wolves":[3,20],"sus_heavy1":[2,97],"sus_heavy2":[2,91],"sus_heavy3":[2,95],"sus_heavy4":[2,109],"sus_heavy5":[2,100],"sus_s1guard":[2,96],"sus_s1wave":[2,82],"sus_s2arm":[2,79],"sus_s2guard":[2,78],"sus_s2slam":[2,90],"sus_s2strike":[2,98],"sus_s3armor":[2,86],"sus_s3cleave":[2,74],"sus_s3impact":[2,93],"sus_s3weapon":[2,83],"sus_s4combo":[2,84],"sus_s4dash":[2,101],"sus_s4proj":[2,81],"sus_s4slam":[2,87],"sus_s4sweep":[2,110],"sus_s5barrage":[2,80],"sus_s5dev":[2,89],"sus_s5strike":[2,94],"sus_s5ult":[2,92],"sus_stage1":[2,105],"sus_stage2":[2,106],"sus_stage3":[2,102],"sus_stage4":[2,103],"sus_stage5":[2,104],"tenseiorb":[2,23],"tj_annihil":[0,186],"tj_arsenal":[0,6],"tj_exec":[0,76],"tj_instinct":[0,132],"tj_minstinct":[0,111],"tj_pursuit":[0,0],"tj_strike":[0,78],"tj_zero":[0,216],"tsukuyomi":[2,26],"vex_ascension":[1,56],"vex_breaker":[1,55],"vex_collapse":[1,51],"vex_dominion":[1,57],"vex_end":[1,53],"vex_erasure":[1,49],"vex_infinite":[1,54],"vex_punish":[1,52],"vex_rupture":[1,50],"windblade":[1,45]},"cell":64,"pad":1,"pitch":66,"sheets":[{"cols":15,"f":"jutsu_atlas_0.png","h":990,"w":990},{"cols":10,"f":"jutsu_atlas_1.png","h":594,"w":660},{"cols":11,"f":"jutsu_atlas_2.png","h":726,"w":726},{"cols":9,"f":"jutsu_atlas_3.png","h":528,"w":594}]};
  var ICON_DIR = "icons/", ICON_V = "up59", iconsOn = !!ATLAS, cssDone = false, SH = [];   // SH[n]: 0 idle, 1 loading, 2 ready, 3 failed
  var EMS = 1.25;                                                                         // icon box, in em of the emoji's font
  var pending = [], RT = [];                                                               // up79c: RT[n] load retries                                                                       // [span, sheet] waiting for a sheet
  function idOf(x){
    if(x == null) return null;
    if(typeof x === "string") return BY[x] ? x : null;
    if(typeof x === "object" && OBJ){ try{ var v = OBJ.get(x); return v || null; }catch(e){ return null; } }
    return null;
  }
  function cellOf(x){ var id = idOf(x); var a = id && ATLAS && ATLAS.at[id]; if(!a) return null;
    var S = ATLAS.sheets[a[0]], c = a[1] % S.cols, r = (a[1] - c) / S.cols;
    return { id: id, sheet: a[0], file: S.f, x: c * ATLAS.pitch + ATLAS.pad, y: r * ATLAS.pitch + ATLAS.pad, w: S.w, h: S.h, size: ATLAS.cell }; }
  function sheetUrl(n){ return ICON_DIR + ATLAS.sheets[n].f + "?v=" + ICON_V; }
  function iconUrl(x){ var c = cellOf(x); return c ? sheetUrl(c.sheet) : null; }
  function em(v){ return +(v * EMS / ATLAS.cell).toFixed(4) + "em"; }
  function css(){
    if(cssDone || typeof document === "undefined" || !document.head || !document.createElement) return; cssDone = true;
    try{ var st = document.createElement("style"); st.id = "jnIcCss";
      var t = ".jnIc{display:inline-block;width:" + EMS + "em;height:" + EMS + "em;line-height:" + EMS + "em;vertical-align:-.28em;flex:none;" +
        "text-align:center;background-repeat:no-repeat;overflow:hidden;white-space:nowrap}.jnIc.jnF{width:auto;height:auto;line-height:inherit;vertical-align:baseline}";
      for(var n = 0; n < ATLAS.sheets.length; n++){ var S = ATLAS.sheets[n];
        t += ".jnIc.jnS" + n + "{background-image:url(" + sheetUrl(n) + ");background-size:" + em(S.w) + " " + em(S.h) + "}"; }
      st.textContent = t; document.head.appendChild(st); }catch(e){}
  }
  function paint(span, c){ try{ span.className = "jnIc jnS" + c.sheet; span.textContent = "";
    span.style.backgroundPosition = "-" + em(c.x) + " -" + em(c.y); }catch(e){} }
  function load(n){
    if(SH[n]) return;
    SH[n] = 1;
    try{
      if(typeof Image !== "function") throw 0;
      var im = new Image(); im.decoding = "async";
      im.onload = function(){ im.onload = im.onerror = null; SH[n] = 2;
        var keep = []; for(var i = 0; i < pending.length; i++){ var p = pending[i]; if(p[1].sheet === n){ if(p[0].getAttribute("data-jn") === p[1].id) paint(p[0], p[1]); } else keep.push(p); }
        pending = keep; };
      im.onerror = function(){ im.onload = im.onerror = null;
        RT[n] = (RT[n] || 0) + 1; if(RT[n] <= 3 && typeof setTimeout === "function"){ SH[n] = 0; setTimeout(function(){ load(n); }, 1500 * RT[n]); return; }   // up79c: retry
        SH[n] = 3;
        pending = pending.filter(function(p){ return p[1].sheet !== n; }); };
      im.src = sheetUrl(n);
    }catch(e){ SH[n] = 3; pending = pending.filter(function(p){ return p[1].sheet !== n; }); }
  }
  // ic(entry or id, emoji): an element to put where the emoji went, or the emoji itself (string) when there is no icon
  function ic(x, emoji){
    var c = iconsOn && cellOf(x), e = emoji == null ? "" : String(emoji);
    if(!c || SH[c.sheet] === 3 || typeof document === "undefined" || !document.createElement) return e;
    css();
    try{
      var span = document.createElement("span"); span.setAttribute("data-jn", c.id); span.setAttribute("role", "img");
      if(e) span.setAttribute("aria-label", e);
      if(SH[c.sheet] === 2){ paint(span, c); return span; }
      span.className = "jnIc jnF"; span.textContent = e;                  // the emoji until the sheet is there
      pending.push([span, c]); if(pending.length > 600){ pending = pending.filter(function(p){ return p[0].isConnected !== false; }); if(pending.length > 600) pending.splice(0, pending.length - 600); }   // up79c
      load(c.sheet);
      return span;
    }catch(err){ return e; }
  }
  // setIc(el, entry or id, emoji): for spots that did el.textContent = emoji (jutsu bar slots, beast and susanoo bars)
  function setIc(el, x, emoji){
    if(!el) return;
    var v = ic(x, emoji);
    if(typeof v === "string"){ el.textContent = v; return; }
    var kids = el.childNodes || el.children || [], cur = kids[0];
    if(kids.length === 1 && cur && cur.nodeType === 1 && cur.getAttribute && cur.getAttribute("data-jn") === v.getAttribute("data-jn") &&
       (cur.className || "").indexOf("jnF") < 0) return;
    el.textContent = ""; el.appendChild(v);
  }
  // icHTML(entry or id, emoji): the same as markup, for the one spot that builds innerHTML (Ryukami awakening captions);
  // a sheet that is not ready yet gives the emoji this time (and starts loading)
  function esc(t){ return String(t == null ? "" : t).replace(/[&<>"]/g, function(c){ return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function icHTML(x, emoji){
    var c = iconsOn && cellOf(x); if(!c || SH[c.sheet] === 3) return esc(emoji);
    css(); if(SH[c.sheet] !== 2){ load(c.sheet); return esc(emoji); }
    return '<span class="jnIc jnS' + c.sheet + '" data-jn="' + c.id + '" role="img" aria-label="' + esc(emoji) + '" style="background-position:-' + em(c.x) + ' -' + em(c.y) + '"></span>';
  }
  // toastIc(toast element): toasts are plain text ("Learned <emoji> <name>", "<emoji> New technique: <name>!"). When the
  // text holds a technique's emoji next to its (new) name, that emoji is swapped for the icon; anything else is left as is.
  var EMO = {};
  function emojiOf(id){ return EMO[id]; }
  function toastIc(el){
    try{
      if(!el || !iconsOn || (el.children && el.children.length)) return;
      var t = el.textContent; if(!t || t.length > 300) return;
      for(var i = 0; i < LIST.length; i++){
        var o = LIST[i], e = EMO[o.id]; if(!e || t.indexOf(o.name) < 0) continue;
        var p = t.indexOf(e + " " + o.name), q = p < 0 ? t.indexOf(e + " New technique: " + o.name) : -1, at = p >= 0 ? p : q;
        if(at < 0) continue;
        var v = ic(o.id, e); if(typeof v === "string") return;
        el.textContent = ""; el.appendChild(document.createTextNode(t.slice(0, at))); el.appendChild(v); el.appendChild(document.createTextNode(t.slice(at + e.length)));
        return;
      }
    }catch(x){}
  }

  var api = { ver: "up59", count: LIST.length, rows: LIST, byId: BY, raw: RAW_DESCS, game: game, mod: mod, find: find, applied: applied,
    nameOf: function(id){ return BY[id] ? BY[id].name : null; }, oldOf: function(id){ return BY[id] ? BY[id].old : null; },
    shortOf: shortOf, idOf: idOf, iconUrl: iconUrl, cellOf: cellOf, atlas: ATLAS, ic: ic, setIc: setIc, icHTML: icHTML, toastIc: toastIc, emojiOf: emojiOf,
    icons: { dir: ICON_DIR, v: ICON_V, on: function(){ return iconsOn; }, sheet: function(n){ return SH[n] || 0; }, pending: function(){ return pending.length; } } };
  W.__slJN = api;
})();

;
/* slnet.js */
/* slnet.js - Shinobi Legacy network shim (load as a plain script BEFORE everything else in index.html).
   1. window.SL_SERVER: the game server base. Change SL_DEFAULT_SERVER below once, after deploying.
      Overrides for testing: ?server=https://... in the page URL (remembered in localStorage "sl_server"),
      ?server=default to forget it.
   2. Relative "/api/..." fetches (index.html, game.js, set.js, gk2.js, bug.js) go to SL_SERVER instead of the page origin.
   3. SL_SERVER + "/mp/..." and "/api/status" calls ride one WebSocket when it is open (fewer billed requests);
      HTTP is the automatic fallback. /mp/cloud always uses HTTP.
   4. /api/status never breaks the game: if the server is down or answers with an error, a safe status is returned
      (last good status, or mobileLock:false / shutdown:false, epoch = the one this device already has), so the
      client never reloads, locks or wipes because the server is unreachable.
   5. up35 fast lane: while the socket is open and the server answered /mp/sync with fast:1, the player's position
      (and their shadow clones) goes out as small {"t":"p"} frames while something changes (10 a second, 15 in a duel or near a hostile player),
      and other players' frames arrive pushed by the server ({"t":"P"}) and go straight into mpx.js's interpolation
      buffer (100 ms behind). mpx.js then runs its full /mp/sync only every 0.5 s (0.15 s in a duel, at once after a
      jutsu or a hit). Old servers never say fast:1, so nothing changes there. Console: __SLnetStats().
   Every part is wrapped: if anything here throws, the original fetch is used. */
(function () {
  "use strict";
  var SL_DEFAULT_SERVER = "https://shinobi-legacy.sotrixy08.workers.dev";   // <- the one line to change after deploying
  var SL_TEST_SERVER = "";   // optional separate server for the shinobi-pubtest / shinobi-testserver hosts ("" = same server)
  var W = window, realFetch = W.fetch && W.fetch.bind(W);
  if (!realFetch || W.__slNet) return;
  W.__slNet = 1;
  function trimBase(u) { return String(u || "").replace(/\/+$/, ""); }
  try {
    var q = new URLSearchParams(location.search).get("server");
    if (q === "default") localStorage.removeItem("sl_server");
    else if (q && /^https?:\/\/[^\s"'<>]+$/.test(q)) localStorage.setItem("sl_server", trimBase(q));
  } catch (e) {}
  var base = "";
  try { base = W.SL_SERVER || localStorage.getItem("sl_server") || ""; } catch (e) { base = W.SL_SERVER || ""; }
  if (!base && SL_TEST_SERVER) { try { if (/shinobi-pubtest|shinobi-testserver/.test(location.hostname)) base = SL_TEST_SERVER; } catch (e) {} }
  base = trimBase(base || SL_DEFAULT_SERVER);
  W.SL_SERVER = base;

  var EPK = "shinobi_legacy_server_epoch", lastStatus = null;
  function safeStatus() {
    var ep = "base"; try { ep = localStorage.getItem(EPK) || "base"; } catch (e) {}
    var s = {};
    if (lastStatus) for (var k in lastStatus) if (Object.prototype.hasOwnProperty.call(lastStatus, k)) s[k] = lastStatus[k];
    s.offline = true; s.shutdown = false; s.until = null; s.mobileLock = false; s.epoch = ep; s.now = Date.now();
    delete s.build; delete s.gkAnn; delete s.error;
    return s;
  }
  function jsonResponse(status, obj) {
    if (!(status >= 200 && status <= 599)) status = 502;
    return new Response(JSON.stringify(obj == null ? {} : obj), { status: status, headers: { "content-type": "application/json" } });
  }
  function isStatus(path) { return /^\/api\/status(\?|$)/.test(path); }
  function finishStatus(p) {
    return p.then(function (r) {
      return r.clone().json().then(function (j) {
        if (r.ok && j && typeof j === "object" && !j.error && typeof j.epoch === "string") { lastStatus = j; return r; }
        return jsonResponse(200, safeStatus());
      }, function () { return jsonResponse(200, safeStatus()); });
    }, function () { return jsonResponse(200, safeStatus()); });
  }

  // ---------------------------------------------------------------- WebSocket rpc
  var ws = null, wsOpen = false, wsNext = 0, wsDelay = 2000, rid = 0, pend = {}, wsFails = 0;
  var NOW = function () { try { return W.performance.now(); } catch (e) { return Date.now(); } };
  // ---------------------------------------------------------------- stats (__SLnetStats)
  var ST = { rtt: null, rttWs: null, rttHttp: null, opens: 0, closes: 0, http: 0, wsRpc: 0, fastSrv: false, ev: {} };
  function mark(k) { var a = ST.ev[k] || (ST.ev[k] = []), t = NOW(); a.push(t); while (a.length && t - a[0] > 3000) a.shift(); }
  function hz(k) { var a = ST.ev[k] || [], t = NOW(); while (a.length && t - a[0] > 3000) a.shift(); return Math.round(a.length / 3 * 10) / 10; }
  function rttAdd(kind, ms) { if (!(ms >= 0) || ms > 10000) return; var k = kind === "ws" ? "rttWs" : "rttHttp"; ST[k] = ST[k] == null ? ms : ST[k] * 0.8 + ms * 0.2; ST.rtt = ST[k]; }
  function wsUrl() { return base.replace(/^http/i, "ws") + "/mp/ws"; }
  function wsStart() {
    if (ws || Date.now() < wsNext || typeof W.WebSocket !== "function" || !/^https?:/i.test(base)) return;
    try { ws = new W.WebSocket(wsUrl()); } catch (e) { ws = null; wsNext = Date.now() + wsDelay; return; }
    var me = ws;
    me.onopen = function () { if (ws !== me) return; wsOpen = true; wsDelay = 2000; wsFails = 0; ST.opens++; };
    me.onmessage = function (ev) {
      var m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m && m.t === "P") { fastRx(m); return; }
      if (m && m.t === "lg") { try { W.__SLlgPush && W.__SLlgPush(m); } catch (e) {} return; }
      if (m && m.t === "teaser") { try { W.__slTeaserPush && W.__slTeaserPush(m); } catch (e) {} return; }
      if (m && m.t === "shopcd") { try { W.__slShopCdPush && W.__slShopCdPush(m); } catch (e) {} return; }   // up122: Item Shop countdown
      if (m && m.t === "reload") { try { W.__slReloadPush && W.__slReloadPush(m); } catch (e) {} return; }
      var p = m && pend[m.i]; if (!p) return;
      delete pend[m.i]; clearTimeout(p.to);
      if (p.sync) { rttAdd("ws", NOW() - p.at); if (m.b && m.b.fast === 1) ST.fastSrv = true; }
      p.ok(jsonResponse(m.s, m.b));
    };
    me.onclose = me.onerror = function () {
      if (ws !== me) return;
      ST.closes++; ST.fastSrv = false;
      ws = null; wsOpen = false; wsNext = Date.now() + wsDelay; wsDelay = Math.min(15000, wsDelay * 2);
      for (var k in pend) { var p = pend[k]; delete pend[k]; clearTimeout(p.to); p.retry(); }
    };
  }
  function wsKill() { var s = ws; ws = null; wsOpen = false; ST.fastSrv = false; wsNext = Date.now() + wsDelay; try { s && s.close(); } catch (e) {} for (var k in pend) { var p = pend[k]; delete pend[k]; clearTimeout(p.to); p.retry(); } }
  function viaWs(path, method, bodyText, signal, http) {
    return new Promise(function (ok, bad) {
      var b = {}; if (bodyText) { try { b = JSON.parse(bodyText); } catch (e) { http().then(ok, bad); return; } }
      var i = ++rid, done = false;
      var p = { ok: function (r) { if (!done) { done = true; ok(r); } }, retry: function () { if (!done) { done = true; http().then(ok, bad); } }, at: NOW(), sync: /^\/mp\/sync(\?|$)/.test(path) };
      p.to = setTimeout(function () { if (pend[i]) { delete pend[i]; wsFails++; if (wsFails >= 2) wsKill(); p.retry(); } }, 5000);
      pend[i] = p;
      if (signal) { if (signal.aborted) { delete pend[i]; clearTimeout(p.to); done = true; bad(new DOMException("Aborted", "AbortError")); return; }
        signal.addEventListener("abort", function () { if (pend[i]) { delete pend[i]; clearTimeout(p.to); } if (!done) { done = true; bad(new DOMException("Aborted", "AbortError")); } }); }
      try { ws.send(JSON.stringify({ t: "rpc", i: i, m: method, p: path, b: b })); ST.wsRpc++; if (p.sync) mark("sync"); }
      catch (e) { delete pend[i]; clearTimeout(p.to); p.retry(); }
    });
  }

  // ---------------------------------------------------------------- fetch wrapper
  function slFetch(input, init) {
    try {
      var url = typeof input === "string" ? input : input instanceof URL ? input.href : null;
      if (url === null && input && typeof input.url === "string") {
        var u0 = new URL(input.url);
        if (u0.origin === location.origin && /^\/api\//.test(u0.pathname) && base) return realFetch(new Request(base + u0.pathname + u0.search, input), init);
        return realFetch(input, init);
      }
      if (url === null) return realFetch(input, init);
      var path = null;
      if (/^\/api\//.test(url)) path = url;
      else if (base && url.indexOf(base + "/") === 0) path = url.slice(base.length);
      if (path === null || !base) return realFetch(input, init);
      var full = base + path, method = (init && init.method || "GET").toUpperCase();
      var http = function () { return realFetch(full, init); };
      var wsOk = (/^\/mp\//.test(path) && !/^\/mp\/(cloud|ws)(\?|$)/.test(path)) || isStatus(path);
      var p;
      if (wsOk) { wsStart(); }
      if (wsOk && wsOpen && ws && ws.readyState === 1 && (method === "GET" || method === "POST") && (!init || !init.body || typeof init.body === "string")) p = viaWs(path, method, init && init.body, init && init.signal, http);
      else {
        p = http(); ST.http++;
        if (/^\/mp\/sync(\?|$)/.test(path)) { var t0 = NOW(); mark("sync"); p = p.then(function (r) { rttAdd("http", NOW() - t0); return r; }); }
      }
      if (isStatus(path)) return finishStatus(p);
      // a busy/failed sync must look like a network blip to mpx.js (it keeps the other players on screen),
      // not like an empty world
      if (/^\/mp\/sync(\?|$)/.test(path)) return p.then(function (r) { if (r.status === 413 || r.status === 429 || r.status >= 500) throw new TypeError("server busy " + r.status); return r; });
      return p;
    } catch (e) { return realFetch(input, init); }
  }
  W.fetch = slFetch;
  W.__slNetInfo = function () { return { server: base, ws: wsOpen, pending: Object.keys(pend).length }; };

  // ---------------------------------------------------------------- fast lane (up35)
  var F = { hz: 10, hzBase: 10, hzFight: 15, hostileM: 40, mode: "base", modeAt: -1e9, idleHz: 0, cloneHz: 15, delay: 100, mp: null, last: null, lastAt: -1e9, cloneAt: -1e9, sent: 0, got: 0, bad: 0 };
  function fastOk() { return !!(wsOpen && ws && ws.readyState === 1 && ST.fastSrv); }
  // 15/s in a duel (count or fight) or with a hostile player within hostileM metres; 10/s otherwise (free-tier budget).
  // Hostile = the duel foe, or a player on the other side of the rogue line (exactly one of you is a rogue).
  function isRogue(ap) { return !!(ap && ap.rogue); }
  function hostileNear(pl, mp) {
    var me = false; try { var P = W.SL && W.SL.profile; me = !!(P && P.rogue); } catch (e) {}
    var d = mp && mp.duel, foe = d && d.foe, m2 = F.hostileM * F.hostileM;
    if (!mp || !mp.remotes || typeof mp.remotes.values !== "function") return false;
    for (var r of mp.remotes.values()) {
      if (!r || !r.pos) continue;
      var h = (foe && r.id === foe) || (isRogue(r.s && r.s.ap) !== me);
      if (h && (r.pos.x - pl.pos.x) * (r.pos.x - pl.pos.x) + (r.pos.z - pl.pos.z) * (r.pos.z - pl.pos.z) <= m2) return true;
    }
    return false;
  }
  function pickHz(pl, mp, t) {
    if (t - F.modeAt < 250) return F.hz;
    F.modeAt = t;
    var d = mp && mp.duel, fight = !!(d && (d.state === "fight" || d.state === "count")), m = fight ? "duel" : hostileNear(pl, mp) ? "hostile" : "base";
    F.mode = m; F.hz = m === "base" ? F.hzBase : F.hzFight;
    return F.hz;
  }
  // receiver: render-behind per remote player, from how often its fast frames arrive (10/s -> 133 ms, 15/s -> 100 ms)
  function dly(r) { var iv = r && r.fiv; return iv ? Math.max(100, Math.min(150, Math.round(iv + 33))) : F.delay; }
  function r2(v, n) { var k = n === 1 ? 10 : n === 3 ? 1000 : 100; return Math.round((+v || 0) * k) / k; }
  function fastRx(m) {
    try {
      F.got++; mark("rx");
      var mp = F.mp, r = mp && mp.remotes && typeof m.id === "string" && mp.remotes.get(m.id);
      if (!r || typeof r.snap !== "function") return;   // not on screen yet: the next /mp/sync creates it
      var x = +m.x, y = +m.y, z = +m.z, yaw = +m.yaw;
      if (!isFinite(x) || !isFinite(y) || !isFinite(z)) { F.bad++; return; }
      if (!isFinite(yaw)) yaw = r.tyaw || 0;
      var g = +m.ts - (r.fTs || 0); if (g > 40 && g < 220) r.fiv = r.fiv ? r.fiv * 0.8 + g * 0.2 : g; r.fTs = +m.ts;
      r.fastT = NOW();
      r.snap({ x: x, y: y, z: z, yaw: yaw, ts: +m.ts });
      r.target && r.target.set && r.target.set(x, y, z);
      r.speed = +m.sp || 0;
      if (typeof m.st === "string" && m.st && m.st !== r.state) { r.state = m.st; r.t = 0; }
      if (typeof m.c === "string") r.fc = { c: m.c, p: Array.isArray(m.cp) ? m.cp : [], t: NOW() }; try { var X = W.__SLfastX; X && X.rx && X.rx(r, m); } catch (e) {}
    } catch (e) { F.bad++; }
  }
  // called by mpx.js every frame: send our state when it changed (10/s, 15/s when fighting), push a jutsu/hit out at once
  function fastTick(dt, pl, mp) {
    try {
      if (mp) F.mp = mp;
      if (!pl || !pl.pos || !fastOk()) return;
      if (mp && ((mp.ev && mp.ev.length) || (mp.hk && mp.hk.length)) && mp.timer > 0.08) mp.timer = 0.08;
      var t = NOW(), per = 1000 / pickHz(pl, mp || F.mp, t); if (t - F.lastAt < per - 1) return;
      var o = { t: "p", x: r2(pl.pos.x), y: r2(pl.pos.y), z: r2(pl.pos.z), yaw: r2(pl.yaw, 3), sp: r2(pl.speedNow || 0), st: String(pl.state || "") };
      var cs = null; try { var C = W.__SL2clone; cs = C && typeof C.netState === "function" ? C.netState() : null; } catch (e) { cs = null; }
      var L = F.last, ch = !L || Math.abs(o.x - L.x) > 0.02 || Math.abs(o.y - L.y) > 0.02 || Math.abs(o.z - L.z) > 0.02 || Math.abs(o.yaw - L.yaw) > 0.01 || o.st !== L.st || (o.sp === 0) !== (L.sp === 0);
      var cc = (cs ? cs.c : "") !== (L ? L.c : ""), cm = false;
      if (cs && cs.c && !cc && L && t - F.cloneAt >= 1000 / F.cloneHz) {
        var a = cs.p || [], b = L.cp || []; cm = a.length !== b.length;
        for (var i = 0; !cm && i < a.length; i++) if (Math.abs(a[i][0] - b[i][0]) > 0.35 || Math.abs(a[i][1] - b[i][1]) > 0.35) cm = true;
      }
      // after the last change, one more frame with the same values so receivers see the stop (no overshoot)
      if (!ch && !cc && !cm && !F.settle && !(F.idleHz && t - F.lastAt > 1000 / F.idleHz)) return;
      F.settle = ch || cc || cm;
      if (cc || cm || (cs && cs.c && ch)) { o.c = cs ? cs.c : ""; o.cp = cs && cs.c ? cs.p || [] : []; F.cloneAt = t; }
      try { var X = W.__SLfastX; X && X.tx && X.tx(o); } catch (e) {} ws.send(JSON.stringify(o));
      F.sent++; mark("tx"); F.lastAt = t - F.lastAt < 2 * per ? F.lastAt + per : t;   // keeps 10 or 15/s on a 60 fps frame grid
      F.last = { x: o.x, y: o.y, z: o.z, yaw: o.yaw, st: o.st, sp: o.sp, c: cs ? cs.c : "", cp: cs && cs.c ? cs.p || [] : (L && !cc ? L.cp : []) };
    } catch (e) {}
  }
  // full /mp/sync gap for mpx.js: 0.5 s with the fast lane on (0.15 s in a duel), 0.15 s without it
  function syncGap(mp) {
    if (!fastOk()) return 0.15;
    var d = mp && mp.duel; if (d && (d.state === "fight" || d.state === "count")) return 0.15;
    return 0.5;
  }
  W.__slFast = { ok: fastOk, tick: fastTick, gap: syncGap, rx: fastRx, cfg: F, dly: dly, get delay() { return F.delay; } };
  W.__SLnetStats = function () {
    var open = !!(wsOpen && ws && ws.readyState === 1);
    return { transport: open ? "ws" : "http", fastLane: fastOk(), server: base, rttMs: ST.rtt == null ? null : Math.round(ST.rtt),
      rttWsMs: ST.rttWs == null ? null : Math.round(ST.rttWs), rttHttpMs: ST.rttHttp == null ? null : Math.round(ST.rttHttp),
      sendHz: hz("tx"), fastMode: F.mode, fastHzTarget: F.hz, recvHz: hz("rx"), syncHz: hz("sync"), interpMs: F.delay, sent: F.sent, received: F.got,
      wsOpens: ST.opens, wsCloses: ST.closes, httpCalls: ST.http, wsCalls: ST.wsRpc, pending: Object.keys(pend).length };
  };
})();

;
/* story_boot.js */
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

;
/* eye134_data.js */
/* eye134_data.js (up134): data for the Scarlet Mirror Eye bloodline overhaul.
   Pure data, no DOM. Sets window.__SL134data. Every player-facing name lives in NAMES (one place);
   up134/NAMES.md lists each one next to the reference it replaces. */
(function () {
  "use strict";
  var W = typeof window !== "undefined" ? window : globalThis;

  /* ---------- the ONE names config. ref = what it stands in for (never shown to players). ---------- */
  var NAMES = {
    clan:     { ref: "Uchiha", name: "Hiiro", desc: "The scarlet-eyed clan whose eyes mirror and break the world." },
    eye:      { ref: "Sharingan", name: "Scarlet Mirror Eye", short: "Mirror Eye", desc: "A crimson eye that reads motion and mirrors technique." },
    ms:       { ref: "Mangekyo Sharingan", name: "Shattered Mirror Eye", short: "Shattered Eye", desc: "The mirror breaks under grief; each shard is a power." },
    ems:      { ref: "Eternal Mangekyo Sharingan", name: "Undying Mirror Eye", short: "Undying Eye", desc: "The shards fused again. It no longer darkens." },
    rinne:    { ref: "Rinne Sharingan", name: "Abyss Mirror Eye", short: "Abyss Eye", desc: "A ringed mirror eye of the old moon legends." },
    sus:      { ref: "Susanoo", name: "Spirit Colossus", desc: "A titan of chakra that forms around the user, bone first." },
    ash:      { ref: "Amaterasu", name: "Ashfire", desc: "Black-violet flame that clings until it burns out." },
    ashforge: { ref: "Enton (Amaterasu shaping)", name: "Ashfire Forge", desc: "Shapes Ashfire into walls and blades." },
    dream:    { ref: "Tsukuyomi", name: "Mirror Dream", desc: "Traps a mind in a dream that lasts a heartbeat outside." },
    hollow:   { ref: "Kamui", name: "Hollow Step", desc: "Slips the body through a fold in space." },
    decree:   { ref: "Kotoamatsukami", name: "Silent Decree", desc: "Writes one command into a mind." },
    colossus: { ref: "Susanoo (eye family)", name: "Warden Crest", desc: "The eye that calls the Spirit Colossus." },
    wayfarer: { ref: "Custom / original", name: "Wayfarer's Vow", desc: "A pattern born from the player's own path. Unique per save." },
    strain:   { ref: "Eye strain", name: "Ocular Strain", desc: "Every eye technique heats the eyes. Rest to recover." }
  };
  var STAGE_NAMES = { t1: "1 Tomoe", t2: "2 Tomoe", t3: "3 Tomoe", ms: NAMES.ms.name, ems: NAMES.ems.name };
  /* where the game's own tables get their player-facing names (applied at runtime, game.js strings untouched) */
  var GAME_RENAME = {
    pt: { sharingan: { name: NAMES.eye.name, desc: "Reads motion and mirrors technique. Grows from 1 to 3 tomoe." },
          mangekyo: { name: NAMES.ms.name, desc: "Awakened through loss. Each eye carries its own power. Unlocks " + NAMES.ash.name + "." },
          eternal: { name: NAMES.ems.name, desc: "Two shattered eyes fused. Stronger, steadier, never darkens. Unlocks " + NAMES.ashforge.name + "." },
          rinnesharingan: { name: NAMES.rinne.name, desc: "A ringed mirror eye of the old moon legends." } },
    sa: { sh2: NAMES.eye.short + " · 2 Tomoe", sh3: NAMES.eye.short + " · 3 Tomoe", ms: NAMES.ms.name + " awakening", ems: NAMES.ems.name + " evolution" },
    jutsu: { amaterasu: { name: NAMES.ash.name, desc: NAMES.ms.short + " technique: " + NAMES.ash.desc },
             enton: { name: NAMES.ashforge.name, desc: NAMES.ems.short + " technique: " + NAMES.ashforge.desc },
             tsukuyomi: { name: NAMES.dream.name, desc: "Genjutsu: " + NAMES.dream.desc },
             kamui: { name: NAMES.hollow.name, desc: "Space technique: " + NAMES.hollow.desc },
             kotoamatsukami: { name: NAMES.decree.name, desc: "Genjutsu: " + NAMES.decree.desc },
             susanoo: { name: NAMES.sus.name } },
    clan: { uchiha: { name: NAMES.clan.name, abilities: NAMES.eye.short + ", Fire Release, Genjutsu, Copy" } }
  };
  /* the "fx" line on the game's own evolution rows (same rewards, original words) */
  var EVO_FX = { sh2: "A second tomoe: more crit, longer evade slow-motion.", sh3: "Three tomoe: unlocks Genjutsu.",
    ms: "The mirror shatters into a new pattern. Unlocks " + NAMES.ash.name + ".", ems: "The shattered eyes fuse and never dim. Unlocks " + NAMES.ashforge.name + "." };
  /* words that must never reach a player (tests scan every string this module shows) */
  var BANNED = ["sharingan", "mangekyo", "rinnegan", "rinne sharingan", "susanoo", "amaterasu", "tsukuyomi", "kamui", "kotoamatsukami", "izanagi", "izanami", "uchiha", "kagutsuchi", "enton"];

  /* ---------- the evolution path. eye/st = the game's own save (profile.powers.eyes), never replaced ---------- */
  var STAGES = [
    { id: "t1", n: 1, eye: "sharingan", st: 1, evo: null, label: STAGE_NAMES.t1, desc: "The first comma. Movement slows in your sight.", passives: ["read"] },
    { id: "t2", n: 2, eye: "sharingan", st: 2, evo: "sh2", label: STAGE_NAMES.t2, desc: "Two commas. You see a strike before it lands.", passives: ["read", "foresight"] },
    { id: "t3", n: 3, eye: "sharingan", st: 3, evo: "sh3", label: STAGE_NAMES.t3, desc: "Three commas. Genjutsu and perfect reading.", passives: ["read", "foresight", "mirror"] },
    { id: "ms", n: 4, eye: "mangekyo", st: 1, evo: "ms", label: STAGE_NAMES.ms, desc: "Each eye awakens its own power. Strain bites harder.", passives: ["read", "foresight", "mirror", "shard"] },
    { id: "ems", n: 5, eye: "eternal", st: 1, evo: "ems", label: STAGE_NAMES.ems, desc: "The fused eye. Five eternal passives and its own mastery tree.", passives: ["read", "foresight", "mirror", "shard", "eVision", "eChakra", "eFocus", "eMastery", "eSync"] }
  ];
  /* extra requirements up134 adds on top of the game's own (sa) rows. Existing unlocks are never taken away. */
  var EXTRA_REQ = {
    sh2: [{ k: "m1", n: 40, txt: "1 Tomoe mastery 40 (fight with the eye active)" }, { k: "k1", n: 15, txt: "Challenge: defeat 15 foes with the 1 Tomoe active" }],
    sh3: [{ k: "m2", n: 80, txt: "2 Tomoe mastery 80" }, { k: "b2", n: 1, txt: "Final objective: beat a boss with the 2 Tomoe active" }],
    ms: [{ k: "m3", n: 120, txt: "3 Tomoe mastery 120" }],
    ems: [{ k: "msm", n: 150, txt: "Both shattered eyes at mastery 150" }, { k: "mat", n: 5, txt: "Echo Shards 5 (bosses beaten with the " + NAMES.ms.short + ")" },
          { k: "rite", n: 1, txt: "Eternal rite: push strain past 80, then rest to 0" }]
  };
  var MAT = { id: "echo", name: "Echo Shard", desc: "A sliver of a broken mirror. Drops from bosses beaten with the " + NAMES.ms.short + " active.", perBoss: 1, cap: 99 };

  /* ---------- passives (no hidden stats: each line says exactly what it does) ---------- */
  var PASSIVES = {
    read:      { name: "Motion Reading", desc: "While the eye is active, 2% of the hits you land strike again for +50% (a critical read).", stage: "t1" },
    foresight: { name: "Foresight", desc: "Longer dodge window and evade slow-motion (the eye's own per-tomoe bonus).", stage: "t2" },
    mirror:    { name: "Mirror Technique", desc: "Unlocks Genjutsu (the 3 Tomoe reward) and the red battle aura.", stage: "t3" },
    shard:     { name: "Shard Pair", desc: "Left and right eye each carry their own ability, cooldown and mastery.", stage: "ms" },
    eVision:   { name: "Eternal Vision", desc: "No blindness: eye-ability strain x0.6.", stage: "ems" },
    eChakra:   { name: "Chakra Efficiency", desc: "Eye techniques cost 15% less chakra.", stage: "ems" },
    eFocus:    { name: "Perfect Focus", desc: "Eye-ability cooldowns 10% shorter.", stage: "ems" },
    eMastery:  { name: "Eternal Mastery", desc: "Eye mastery grows 50% faster.", stage: "ems" },
    eSync:     { name: NAMES.sus.name + " Synchronization", desc: "While the " + NAMES.sus.name + " is up, 10% of the chakra it drains is refunded.", stage: "ems" }
  };

  /* ---------- MS / EMS families. pattern = procedural design id in eye134.js (original shapes) ---------- */
  var FAMILIES = [
    { id: "ash", name: NAMES.ash.name, color: "#ff3a2a", glow: "#ff6a3d", L: "ash_l", R: "ash_r", ems: true },
    { id: "dream", name: NAMES.dream.name, color: "#e0142e", glow: "#ff4d8a", L: "dream_l", R: "dream_r", ems: true },
    { id: "hollow", name: NAMES.hollow.name, color: "#d8102a", glow: "#b06bff", L: "hollow_l", R: "hollow_r", ems: true },
    { id: "decree", name: NAMES.decree.name, color: "#e81830", glow: "#ffd25a", L: "decree_l", R: "decree_r", ems: true },
    { id: "colossus", name: NAMES.colossus.name, color: "#d4121e", glow: "#ff5a3a", L: "col_l", R: "col_r", ems: true },
    { id: "wayfarer", name: NAMES.wayfarer.name, color: "#e41626", glow: "#ff8a5a", L: "way_l", R: "way_r", ems: true }
  ];
  /* the preview's 3rd row (same five as Ricky's reference; the dream family still evolves in game) */
  var PREVIEW_EMS = ["ash", "hollow", "decree", "colossus", "wayfarer"];

  /* ---------- dual-eye abilities (spec section 10 fields) ----------
     kind: burn | dream | phase | decree | guard | vow   cost = chakra   cd = seconds   strain = ocular strain per cast
     mreq = mastery on that eye needed to cast; lv = upgrade levels (mastery thresholds); per level +dmg / -cd  */
  function ab(id, fam, side, name, desc, kind, o) {
    return Object.assign({ id: id, fam: fam, side: side, name: name, desc: desc, kind: kind, stage: "ms", cost: 40, cd: 14, strain: 9, mreq: 0,
      dmg: 0, dur: 0, range: 16, vfx: kind, sfx: "eye_" + kind, server: true, gcd: 1.2,
      counter: "", controls: { pc: side === "L" ? "Semicolon (;)" : "Quote (')", touch: side === "L" ? "Left eye button" : "Right eye button" },
      lv: [0, 100, 250, 500, 1000], per: { dmg: .08, cd: .04 } }, o || {});
  }
  var ABILITIES = [
    ab("ash_l", "ash", "L", "Ashfire Gaze", "Sets the target ablaze. Burns for 5 s.", "burn", { cost: 45, cd: 12, strain: 10, dmg: 18, dur: 5, counter: "Break line of sight or dash out; water jutsu ends it." }),
    ab("ash_r", "ash", "R", NAMES.ashforge.name, "Shapes the flame into a burst that hits every foe near the target.", "burn", { cost: 55, cd: 18, strain: 12, dmg: 26, dur: 3, range: 14, aoe: 5, counter: "Spread out; it only burns near the target." }),
    ab("dream_l", "dream", "L", "Mirror Dream", "Traps the target's mind: stunned 2.5 s, then a mind strike.", "dream", { cost: 50, cd: 20, strain: 14, dmg: 30, dur: 2.5, counter: "Look away (turn the camera) or have an ally hit you awake." }),
    ab("dream_r", "dream", "R", "Dream Echo", "Short dream on everyone near you: stunned 1 s.", "dream", { cost: 40, cd: 16, strain: 10, dmg: 8, dur: 1, range: 8, aoe: 8, counter: "Stay out of close range." }),
    ab("hollow_l", "hollow", "L", "Hollow Step", "Your body folds away: untouchable for 1.2 s.", "phase", { cost: 35, cd: 14, strain: 9, dur: 1.2, counter: "Wait it out; it can't attack while folded." }),
    ab("hollow_r", "hollow", "R", "Hollow Pull", "Folds space around the target: heavy hit and a pull toward you.", "phase", { cost: 45, cd: 16, strain: 11, dmg: 24, dur: 0, pull: 1, counter: "Block on the pull; keep distance." }),
    ab("decree_l", "decree", "L", "Silent Decree", "One command: the target freezes (4 s on NPCs, 1.2 s on players).", "decree", { cost: 60, cd: 30, strain: 16, dur: 4, pvpDur: 1.2, counter: "Allies can break it with a hit. Bosses resist (half time)." }),
    ab("decree_r", "decree", "R", "Echo Decree", "A softer command on nearby foes: frozen for 2 s.", "decree", { cost: 40, cd: 18, strain: 10, dur: 2, range: 10, aoe: 10, counter: "Wait 2 s before attacking." }),
    ab("col_l", "colossus", "L", "Spirit Arm", "The first flicker of the " + NAMES.sus.name + ": a guarding arm makes you untouchable for 3 s.", "guard", { cost: 40, cd: 16, strain: 10, dur: 3, counter: "Grab or wait; it can't move fast." }),
    ab("col_r", "colossus", "R", "Warden Fist", "A colossus fist slams the target.", "burn", { cost: 50, cd: 15, strain: 11, dmg: 34, dur: 0, counter: "Dodge sideways when the arm rises." }),
    ab("way_l", "wayfarer", "L", "Wayfarer's Mark", "Marks the target: damage it takes is raised 15% for 6 s.", "vow", { cost: 35, cd: 18, strain: 8, dur: 6, counter: "Break line of sight to clear the mark." }),
    ab("way_r", "wayfarer", "R", "Wayfarer's Oath", "Restores 25% chakra and clears some strain. Long cooldown.", "vow", { cost: 0, cd: 45, strain: 0, dur: 0, heal: .25, counter: "None; it's a self buff." })
  ];
  var ABILITY_LIMITS = { gcd: 1.2, maxPerMin: 18, minCd: 4 };

  /* ---------- mastery ---------- */
  var MASTERY = { perCast: 10, perEyeXp: .1, cap: 2000, levels: [0, 100, 250, 500, 1000], seedFromXp: .1, seedCap: 300 };
  var EMS_TREE = [
    { id: "e1", name: "Fused Sight", need: 0, desc: "Swap which eye carries which ability (Abilities tab)." },
    { id: "e2", name: "Ember Memory", need: 200, desc: "Burn and flame abilities last 1 s longer." },
    { id: "e3", name: "Still Mind", need: 400, desc: "Strain from eye abilities -10% (stacks with Eternal Vision)." },
    { id: "e4", name: "Twin Reflex", need: 700, desc: "After one eye's ability, the other eye's cooldown ticks 20% faster for 3 s." },
    { id: "e5", name: "Colossus Bond", need: 1000, desc: "Guard and phase abilities last 0.5 s longer." },
    { id: "e6", name: "Undying Gaze", need: 1500, desc: "Awakening animation gains the eternal halo." }
  ];

  /* ---------- Spirit Colossus stages: READ-ONLY view of the existing colossus save (profile.sus2.u 0-5); up134 never grants a stage ---------- */
  var SUS_STAGES = [
    { id: "initial", u: 0, name: "Initial Manifestation", req: "ms", desc: "A flickering arm (the Spirit Arm ability). Needs the " + NAMES.ms.short + "." },
    { id: "ribcage", u: 1, name: "Ribcage", req: "ems", desc: "Bone cage around you. Needs the " + NAMES.ems.short + " (existing rule)." },
    { id: "skeletal", u: 2, name: "Skeletal", req: "ems", desc: "Full skeleton with arms." },
    { id: "armored", u: 3, name: "Armored", req: "ems", desc: "Armor plates and a blade." },
    { id: "complete", u: 4, name: "Complete", req: "ems", desc: "The full warrior." },
    { id: "perfected", u: 5, name: "Perfected", req: "ems", desc: "The towering sovereign form." }
  ];

  /* ---------- NPC reactions per stage (picked at random, at most once per NPC per 90 s, max 1 every 20 s) ---------- */
  var NPC_LINES = {
    t1: ["Your eyes just flashed red. Was that real?", "Huh, a red eye. Don't stare at me like that."],
    t2: ["Two commas... the old stories were true.", "Careful with those eyes, kid."],
    t3: ["Three commas. Even the jonin will be watching you now.", "I feel like you can see what I'll say before I say it."],
    ms: ["That pattern... something broke in you, didn't it?", "Those eyes are not a child's eyes anymore."],
    ems: ["Undying eyes. I never thought I'd see them.", "The legends said the shattered mirror could heal. You're proof."]
  };
  var NPC_RULES = { radius: 6, perNpc: 90, global: 20 };

  /* ---------- cosmetics: shop items, NO stats ever (tests check every entry) ---------- */
  var COSMETICS = [
    { id: "glow_ember", slot: "glow", name: "Ember Glow", price: 1500, color: "#ff6a3d", desc: "A warm orange glow around the iris." },
    { id: "glow_violet", slot: "glow", name: "Violet Glow", price: 2500, color: "#b06bff", desc: "A cold violet glow." },
    { id: "glow_gold", slot: "glow", name: "Dawn Gold Glow", price: 4000, color: "#ffd25a", desc: "A pale gold glow." },
    { id: "trail_ink", slot: "trail", name: "Ink Trail", price: 2000, color: "#111111", desc: "Ink-dark sparks when you use an eye ability." },
    { id: "trail_petal", slot: "trail", name: "Ash Petal Trail", price: 3000, color: "#ff3a5a", desc: "Rose-red sparks when you use an eye ability." },
    { id: "aw_ripple", slot: "awaken", name: "Ripple Awakening", price: 3500, color: "#ff2a2a", desc: "Awakening plays as a ring of ripples." },
    { id: "aw_shatter", slot: "awaken", name: "Shatter Awakening", price: 5000, color: "#ffffff", desc: "Awakening plays as breaking glass." },
    { id: "frame_crimson", slot: "frame", name: "Crimson Frame", price: 1200, color: "#c4000c", desc: "A red frame for your profile showcase." }
  ];

  /* ---------- visual quality tiers (Effects setting) ---------- */
  var FX = {
    low:    { id: "low", name: "Low", particles: 0, rings: 1, streaks: 24, glow: 0, maxLive: 2, awaken: .6 },
    medium: { id: "medium", name: "Medium", particles: 10, rings: 2, streaks: 48, glow: 1, maxLive: 4, awaken: 1 },
    high:   { id: "high", name: "High", particles: 24, rings: 3, streaks: 72, glow: 1, maxLive: 6, awaken: 1.4 },
    ultra:  { id: "ultra", name: "Ultra", particles: 48, rings: 4, streaks: 96, glow: 2, maxLive: 8, awaken: 1.8 }
  };
  var FX_ORDER = ["low", "medium", "high", "ultra"];

  var TABS = [["overview", "Overview"], ["evolution", "Evolution"], ["abilities", "Abilities"], ["passives", "Passives"], ["mastery", "Mastery"], ["colossus", NAMES.sus.name], ["cosmetics", "Cosmetics"]];

  W.__SL134data = { VER: "up134", NAMES: NAMES, STAGE_NAMES: STAGE_NAMES, GAME_RENAME: GAME_RENAME, EVO_FX: EVO_FX, BANNED: BANNED, STAGES: STAGES, EXTRA_REQ: EXTRA_REQ, MAT: MAT,
    PASSIVES: PASSIVES, FAMILIES: FAMILIES, PREVIEW_EMS: PREVIEW_EMS, ABILITIES: ABILITIES, ABILITY_LIMITS: ABILITY_LIMITS, MASTERY: MASTERY, EMS_TREE: EMS_TREE,
    SUS_STAGES: SUS_STAGES, NPC_LINES: NPC_LINES, NPC_RULES: NPC_RULES, COSMETICS: COSMETICS, FX: FX, FX_ORDER: FX_ORDER, TABS: TABS };
})();

;
/* eye134_draw.js */
/* eye134_draw.js (up134): procedural 2D eye designs for the Scarlet Mirror Eye line.
   Classic script, no DOM access of its own. Sets window.__SL134draw. Shared by the game UI (eye134.js) and up134/preview.html.
   Every shape here is original geometry (commas, flame tongues, crescents, spiral arms, hooked blades, crenels, seeded petals). */
(function () {
  "use strict";
  var W = typeof window !== "undefined" ? window : globalThis;
  var TAU = Math.PI * 2;

  function seedOf(str) { var h = 2166136261 >>> 0, s = String(str || "wayfarer"); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
  function rng(seed) { var a = seedOf(seed) || 1; return function () { a ^= a << 13; a >>>= 0; a ^= a >>> 17; a ^= a << 5; a >>>= 0; return (a >>> 0) / 4294967296; }; }
  /* the Wayfarer's Vow pattern: unique per save, stable for the same seed */
  function wayfarer(seed) {
    var r = rng(seed);
    return { petals: 3 + Math.floor(r() * 5), twist: .25 + r() * .9, width: .28 + r() * .3, ring: r() < .6, dots: Math.floor(r() * 4), hook: r() < .5, len: .7 + r() * .25 };
  }

  function disk(c, x, y, r, fill) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = fill; c.fill(); }
  function ring(c, x, y, r, w, col) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.lineWidth = w; c.strokeStyle = col; c.stroke(); }

  /* one comma (tomoe): round head + tapered tail that trails backwards along the ring */
  function comma(c, x, y, R, a, s, col) {
    var hx = x + Math.cos(a) * R, hy = y + Math.sin(a) * R;
    disk(c, hx, hy, s, col);
    var back = .85, ro = R + s * .95, ri = R - s * .15;
    c.beginPath();
    c.moveTo(x + Math.cos(a) * ro, y + Math.sin(a) * ro);
    c.arc(x, y, ro, a, a - back, true);
    c.quadraticCurveTo(x + Math.cos(a - back * .55) * (R + s * .2), y + Math.sin(a - back * .55) * (R + s * .2), x + Math.cos(a - .05) * ri, y + Math.sin(a - .05) * ri);
    c.closePath(); c.fillStyle = col; c.fill();
  }
  function tongue(c, x, y, a, r0, r1, w, curl, col) {
    var p0x = x + Math.cos(a - w) * r0, p0y = y + Math.sin(a - w) * r0, p1x = x + Math.cos(a + w) * r0, p1y = y + Math.sin(a + w) * r0;
    var tx = x + Math.cos(a + curl) * r1, ty = y + Math.sin(a + curl) * r1;
    var m = (r0 + r1) / 2;
    c.beginPath(); c.moveTo(p0x, p0y);
    c.quadraticCurveTo(x + Math.cos(a - w * .2 + curl * .3) * m, y + Math.sin(a - w * .2 + curl * .3) * m, tx, ty);
    c.quadraticCurveTo(x + Math.cos(a + w * 1.2 + curl * .2) * m, y + Math.sin(a + w * 1.2 + curl * .2) * m, p1x, p1y);
    c.closePath(); c.fillStyle = col; c.fill();
  }
  function crescent(c, x, y, r, a, iris, col) { disk(c, x, y, r, col); disk(c, x + Math.cos(a) * r * .45, y + Math.sin(a) * r * .45, r * .82, iris); }
  function spiralArm(c, x, y, a, r0, r1, turn, w, col) {
    var n = 14; c.beginPath();
    for (var i = 0; i <= n; i++) { var k = i / n, rr = r0 + (r1 - r0) * k, aa = a + turn * k, ww = w * (1 - k * .85); var px = x + Math.cos(aa) * rr, py = y + Math.sin(aa) * rr; if (!i) c.moveTo(px + Math.cos(aa + 1.57) * ww, py + Math.sin(aa + 1.57) * ww); else c.lineTo(px + Math.cos(aa + 1.57) * ww, py + Math.sin(aa + 1.57) * ww); }
    for (i = n; i >= 0; i--) { k = i / n; rr = r0 + (r1 - r0) * k; aa = a + turn * k; ww = w * (1 - k * .85); px = x + Math.cos(aa) * rr; py = y + Math.sin(aa) * rr; c.lineTo(px - Math.cos(aa + 1.57) * ww, py - Math.sin(aa + 1.57) * ww); }
    c.closePath(); c.fillStyle = col; c.fill();
  }
  function hookBlade(c, x, y, a, r0, r1, w, hook, col) {
    var tx = x + Math.cos(a) * r1, ty = y + Math.sin(a) * r1;
    c.beginPath();
    c.moveTo(x + Math.cos(a - w) * r0, y + Math.sin(a - w) * r0);
    c.lineTo(tx, ty);
    c.quadraticCurveTo(x + Math.cos(a + hook) * r1 * 1.02, y + Math.sin(a + hook) * r1 * 1.02, x + Math.cos(a + hook * 1.6) * r1 * .82, y + Math.sin(a + hook * 1.6) * r1 * .82);
    c.lineTo(x + Math.cos(a + w) * r0, y + Math.sin(a + w) * r0);
    c.closePath(); c.fillStyle = col; c.fill();
  }

  /* the family pattern, drawn on top of the iris. k = side variant (0 left, 1 right) */
  function pattern(c, x, y, r, fam, k, rot, iris, ink, seed) {
    var i, n;
    if (fam === "ash") {
      n = k ? 5 : 6;
      for (i = 0; i < n; i++) tongue(c, x, y, rot + i * TAU / n, r * .18, r * (i % 2 && !k ? .62 : .86), r * .0035 * 60 / n, .42, ink);
      if (k) ring(c, x, y, r * .3, r * .05, ink);
    } else if (fam === "dream") {
      n = 3;
      for (i = 0; i < n; i++) { var a = rot + i * TAU / n; crescent(c, x + Math.cos(a) * r * .5, y + Math.sin(a) * r * .5, r * .22, a + (k ? Math.PI : 0) + .6, iris, ink); }
      ring(c, x, y, r * .5, r * .035, ink);
      if (k) ring(c, x, y, r * .26, r * .05, ink);
    } else if (fam === "hollow") {
      n = k ? 3 : 4;
      for (i = 0; i < n; i++) spiralArm(c, x, y, rot + i * TAU / n, r * .16, r * .88, k ? -1.9 : 1.7, r * .13, ink);
      if (k) { c.save(); c.beginPath(); c.arc(x, y, r * .62, rot, rot + 1.1); c.lineWidth = r * .06; c.strokeStyle = iris; c.stroke(); c.restore(); }
    } else if (fam === "decree") {
      n = k ? 4 : 3;
      ring(c, x, y, r * .34, r * .07, ink);
      for (i = 0; i < n; i++) hookBlade(c, x, y, rot + i * TAU / n + (k ? Math.PI / 4 : 0), r * .3, r * .9, .32, k ? -.5 : .5, ink);
    } else if (fam === "colossus") {
      n = k ? 8 : 4;
      ring(c, x, y, r * .55, r * .12, ink);
      for (i = 0; i < n; i++) { c.save(); c.translate(x, y); c.rotate(rot + i * TAU / n); c.fillStyle = ink; c.fillRect(r * .5, -r * (k ? .07 : .1), r * .36, r * (k ? .14 : .2)); c.restore(); }
      c.save(); c.translate(x, y); c.rotate(rot + Math.PI / 4); c.fillStyle = ink; c.fillRect(-r * .04, -r * .48, r * .08, r * .96); c.fillRect(-r * .48, -r * .04, r * .96, r * .08); c.restore();
    } else if (fam === "wayfarer") {
      var w = wayfarer(seed + (k ? ":R" : ":L"));
      for (i = 0; i < w.petals; i++) {
        var aa = rot + i * TAU / w.petals;
        if (w.hook) hookBlade(c, x, y, aa, r * .2, r * w.len + r * .1, w.width * .9, w.twist, ink);
        else tongue(c, x, y, aa, r * .2, r * w.len + r * .1, w.width * .6, w.twist, ink);
      }
      if (w.ring) ring(c, x, y, r * .3, r * .05, ink);
      for (i = 0; i < w.dots; i++) { var da = rot * -1 + i * TAU / Math.max(1, w.dots); disk(c, x + Math.cos(da) * r * .72, y + Math.sin(da) * r * .72, r * .06, ink); }
    }
  }

  var IRIS = { t1: "#d81a24", t2: "#dc1822", t3: "#e01420", ms: "#d0101e", ems: "#d8101c" };
  var FAMCOL = { ash: "#ff3a2a", dream: "#e0142e", hollow: "#d8102a", decree: "#e81830", colossus: "#d4121e", wayfarer: "#e41626" };

  /* spec: { stage, fam, side, seed, glow, halo }  o: { spin, strain (0..1), lid (0..1 open), quality } */
  function drawEye(c, x, y, r, spec, t, o) {
    spec = spec || {}; o = o || {}; t = +t || 0;
    var st = spec.stage || "t1", fam = spec.fam || "ash", k = spec.side === "R" ? 1 : 0;
    var strain = Math.max(0, Math.min(1, +o.strain || 0));
    var jit = strain > .6 ? (Math.sin(t * 37) * .5 + Math.sin(t * 53) * .5) * r * .015 * (strain - .6) * 2.5 : 0;
    x += jit; y -= jit * .6;
    var irisCol = st === "ms" || st === "ems" ? (FAMCOL[fam] || IRIS[st]) : IRIS[st] || IRIS.t1;
    var rot = (o.spin === false ? 0 : t * (st === "ems" ? .5 : st === "ms" ? .7 : 1.1)) * (k ? -1 : 1);
    c.save();
    if (o.lid != null && o.lid < 1) { c.beginPath(); c.ellipse(x, y, r * 1.15, r * 1.15 * Math.max(.02, o.lid), 0, 0, TAU); c.clip(); }
    var glow = spec.glow || (st === "t3" || st === "ms" || st === "ems" ? "#ff2a2a" : null);
    if (glow && o.quality !== "low") { c.shadowColor = glow; c.shadowBlur = r * (st === "ems" ? .55 : .35); }
    disk(c, x, y, r * 1.02, "#140306");
    c.shadowBlur = 0;
    var g = c.createRadialGradient(x - r * .2, y - r * .25, r * .1, x, y, r);
    g.addColorStop(0, "#ff5a4a"); g.addColorStop(.55, irisCol); g.addColorStop(1, "#5a0008");
    disk(c, x, y, r * .95, g);
    var ink = "#0b0204";
    if (st === "t1" || st === "t2" || st === "t3") {
      var n = st === "t1" ? 1 : st === "t2" ? 2 : 3;
      ring(c, x, y, r * .58, r * .045, "rgba(20,0,4,.85)");
      for (var i = 0; i < n; i++) comma(c, x, y, r * .58, rot + i * TAU / n + (n === 1 ? .2 : 0), r * .13, ink);
      disk(c, x, y, r * .2, ink);
    } else {
      pattern(c, x, y, r * .95, fam, k, rot, irisCol, ink, spec.seed || "save");
      if (st === "ems") {
        /* fused: a second, finer copy of the pattern turning the other way, inside a pale ring */
        c.save(); c.globalAlpha = .55; pattern(c, x, y, r * .5, fam, 1 - k, -rot * 1.4, irisCol, "#2a0006", spec.seed || "save"); c.restore();
        ring(c, x, y, r * .78, r * .03, "rgba(255,200,190,.55)");
      }
      disk(c, x, y, r * .14, ink);
      disk(c, x, y, r * .06, irisCol);
    }
    if (strain > .25) {
      c.globalAlpha = Math.min(.9, (strain - .25) * 1.2); c.strokeStyle = "#3a0006"; c.lineWidth = r * .02;
      for (var v = 0; v < 7; v++) { var va = v * 0.9 + 0.3; c.beginPath(); c.moveTo(x + Math.cos(va) * r * .95, y + Math.sin(va) * r * .95); c.lineTo(x + Math.cos(va + .12) * r * .72, y + Math.sin(va + .12) * r * .72); c.lineTo(x + Math.cos(va - .05) * r * .6, y + Math.sin(va - .05) * r * .6); c.stroke(); }
      c.globalAlpha = 1;
    }
    var hl = c.createRadialGradient(x - r * .35, y - r * .4, 0, x - r * .35, y - r * .4, r * .4);
    hl.addColorStop(0, "rgba(255,255,255,.35)"); hl.addColorStop(1, "rgba(255,255,255,0)");
    disk(c, x, y, r * .95, hl);
    ring(c, x, y, r * .98, r * .05, "#1a0206");
    if (spec.halo) { c.globalAlpha = .6 + .3 * Math.sin(t * 2); ring(c, x, y, r * 1.18, r * .04, "#ffd2a0"); c.globalAlpha = 1; }
    c.restore();
  }

  /* awakening burst: rings and streaks around an eye, p = 0..1 progress, n* = quality caps */
  function drawBurst(c, x, y, r, p, col, q) {
    q = q || { rings: 3, streaks: 48 };
    c.save();
    for (var i = 0; i < q.rings; i++) { var k = (p * 1.2 - i * .15); if (k <= 0 || k > 1) continue; c.globalAlpha = (1 - k) * .8; ring(c, x, y, r * (1 + k * 3), r * .06 * (1 - k), col || "#ff2a2a"); }
    c.globalAlpha = Math.max(0, 1 - p) * .7; c.strokeStyle = col || "#ff2a2a"; c.lineWidth = Math.max(1, r * .02);
    for (var s = 0; s < q.streaks; s++) { var a = s * 2.399, d0 = r * (1.2 + p * 2), d1 = d0 + r * (.3 + (s % 5) * .12); c.beginPath(); c.moveTo(x + Math.cos(a) * d0, y + Math.sin(a) * d0); c.lineTo(x + Math.cos(a) * d1, y + Math.sin(a) * d1); c.stroke(); }
    c.restore();
  }

  W.__SL134draw = { VER: "up134", drawEye: drawEye, drawBurst: drawBurst, wayfarer: wayfarer, seedOf: seedOf };
})();

;
/* eye134_hook.js */
/* eye134_hook.js (up134): loads at the end of <body> (classic), before game.js (a module the page adds after its status check).
   1) The ONE switch, OFF by default: on with window.__slEye134 = true or localStorage.slEye134 = "1";
      window.__slEye134 = false or localStorage.slEye134 = "0" forces it off and wins over everything.
   2) Wraps __slJN.game / __slJN.mod so the game's own tables get the original up134 names after jutsu_names ran.
      Every rename is recorded and undone by __SL134hook.restore() (game.js strings are never edited). */
(function () {
  "use strict";
  var W = typeof window !== "undefined" ? window : globalThis;
  if (W.__SL134hook) return;
  function on() {
    var ls = null;
    try { ls = W.localStorage ? W.localStorage.getItem("slEye134") : null; } catch (e) {}
    if (W.__slEye134 === false || ls === "0") return false;      /* off always wins */
    return W.__slEye134 === true || ls === "1";
  }
  var undo = [], R = null, mods = {};
  function set(o, k, v) { if (!o || typeof o !== "object" || v == null) return; if (o[k] === v) return; undo.push([o, k, Object.prototype.hasOwnProperty.call(o, k), o[k]]); o[k] = v; }
  function applyGame(T) {
    var D = W.__SL134data; if (!D || !T) return;
    var G = D.GAME_RENAME, pt = T.DOJUTSU || {}, sa = T.EVOS || [], J = T.JUTSU || {}, C = T.CLANS || null;
    Object.keys(G.pt).forEach(function (k) { var e = pt[k], r = G.pt[k]; if (!e) return; set(e, "name", r.name); set(e, "desc", r.desc); if (e.shortName != null) set(e, "shortName", r.name); });
    var FX = D.EVO_FX || {};
    sa.forEach(function (e) { if (e && G.sa[e.id]) { set(e, "name", G.sa[e.id]); if (FX[e.id]) set(e, "fx", FX[e.id]); } });
    Object.keys(G.jutsu).forEach(function (k) { var e = J[k], r = G.jutsu[k]; if (!e) return; set(e, "name", r.name); if (r.desc && e.desc != null) set(e, "desc", r.desc); });
    if (C) Object.keys(G.clan).forEach(function (k) { var e = C[k], r = G.clan[k]; if (!e) return; set(e, "name", r.name); if (typeof e.abilities === "string") set(e, "abilities", r.abilities); });
  }
  function applyMod(name, T) {
    var D = W.__SL134data; if (!D || !T) return;
    var G = D.GAME_RENAME.pt;
    if (name === "dojutsu2" && T.NAMES) Object.keys(G).forEach(function (k) { if (T.NAMES[k] != null) set(T.NAMES, k, G[k].name); });
    if (name === "eyecat" && T.STATIC) Object.keys(G).forEach(function (k) { var e = T.STATIC[k]; if (e) { set(e, "name", G[k].name); if (e.desc != null) set(e, "desc", G[k].desc); } });
  }
  function wrap() {
    var JN = W.__slJN; if (!JN || JN.__e134) return !!JN;
    var g0 = JN.game, m0 = JN.mod;
    JN.game = function (T) { var r = g0.apply(this, arguments); try { R = T; if (on()) applyGame(T); } catch (e) { try { console.warn("eye134 names", e); } catch (x) {} } return r; };
    JN.mod = function (name, T) { var r = m0.apply(this, arguments); try { mods[name] = T; if (on()) applyMod(name, T); } catch (e) {} return r; };
    JN.__e134 = true; return true;
  }
  wrap();
  W.__SL134hook = {
    on: on, tables: function () { return R; }, mods: mods, count: function () { return undo.length; },
    /* used by __SL134.off(): put every renamed field back exactly as it was */
    restore: function () { for (var i = undo.length - 1; i >= 0; i--) { var u = undo[i]; if (u[2]) u[0][u[1]] = u[3]; else delete u[0][u[1]]; } undo.length = 0; },
    reapply: function () { if (R) applyGame(R); Object.keys(mods).forEach(function (k) { applyMod(k, mods[k]); }); },
    _wrap: wrap
  };
})();

;
/* eye134.js */
/* eye134.js (up134): Scarlet Mirror Eye runtime. Classic script, loads after eye134_data.js, eye134_draw.js, eye134_hook.js.
   OFF by default (switch lives in eye134_hook.js: window.__slEye134 = true or localStorage.slEye134 = "1";
   false or "0" forces it off and wins). API object: window.__SL134.
   No double effects: eyeawk.js (up116) owns every eye toggle (3D forming, sound, camera); polish.js (up110) is already
   handed over to eyeawk. eye134 never reacts to toggles. It only listens to the game's own "eyeEvolve" bus event (a real
   stage-up) and draws a small, silent 2D eye animation INTO the game's own evolution card (.pgCard). Only if that card
   never appears does it show one small card of its own. No 3D, no sound, no camera, no edge glow, no save writes.
   Never touches Susanoo, weapons, combat136, armory138, village140 or shelved systems. */
(function () {
  "use strict";
  var W = typeof window !== "undefined" ? window : globalThis;
  if (W.__SL134) return;
  var D = W.__SL134data, DR = W.__SL134draw, H = W.__SL134hook;
  var EYE_TO_STAGE = { sharingan: { 1: "t1", 2: "t2", 3: "t3" }, mangekyo: { 1: "ms" }, eternal: { 1: "ems" } };
  var st = { bound: false, tries: 0, timer: null, live: [], cards: 0, last: null };

  function on() { return !!(H && H.on && H.on()); }
  function doc() { return typeof document !== "undefined" ? document : null; }
  function reduced() { try { return !!(W.matchMedia && W.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { return false; } }
  function quality() { var q = "medium"; try { var s = W.localStorage && W.localStorage.getItem("slEye134fx"); if (s && D.FX[s]) q = s; } catch (e) {} return D.FX[q] || D.FX.medium; }

  /* {eye, stage} from the game's event -> up134 stage id (null for eyes up134 doesn't cover, e.g. the ringed eye) */
  function stageId(eye, stage) { var m = EYE_TO_STAGE[eye]; if (!m) return null; return m[stage | 0] || (eye === "sharingan" ? (stage > 3 ? "t3" : null) : m[1]); }
  /* read-only: highest up134 stage from the game's own save (profile.powers.eyes) */
  function stageOf(profile) {
    var e = profile && profile.powers && profile.powers.eyes || {};
    if ((e.eternal | 0) > 0) return "ems";
    if ((e.mangekyo | 0) > 0) return "ms";
    var s = e.sharingan | 0; return s >= 3 ? "t3" : s === 2 ? "t2" : s === 1 ? "t1" : null;
  }
  function stageRow(id) { for (var i = 0; i < D.STAGES.length; i++) if (D.STAGES[i].id === id) return D.STAGES[i]; return null; }
  function profile() { try { return W.SL && W.SL.game && W.SL.game.profile || null; } catch (e) { return null; } }
  function specFor(id) {
    var p = profile(), seed = "save", fam = "ash";
    try { if (p && p.name) seed = String(p.name); } catch (e) {}
    try { var x = p && p.sl134; if (x && x.fam) fam = String(x.fam); } catch (e) {}
    var ok = false; D.FAMILIES.forEach(function (f) { if (f.id === fam) ok = true; }); if (!ok) fam = "ash";
    return { stage: id, fam: fam, side: "L", seed: seed, halo: id === "ems" };
  }

  /* ---------- the animation (one canvas, one rAF loop, stops itself) ---------- */
  function animate(cv, id, dur) {
    var c = cv.getContext && cv.getContext("2d"); if (!c) return null;
    var q = quality(), still = reduced(), t0 = null, spec = specFor(id), job = { stop: false };
    var raf = W.requestAnimationFrame || function (f) { return setTimeout(function () { f(Date.now()); }, 16); };
    var size = cv.width, r = size * .3;
    function frame(now) {
      if (job.stop) return;
      if (t0 == null) t0 = now;
      var t = (now - t0) / 1000, p = Math.min(1, t / dur);
      c.clearRect(0, 0, size, size);
      var lid = still ? 1 : Math.min(1, .05 + p * 3);
      if (!still && q.rings) DR.drawBurst(c, size / 2, size / 2, r, Math.min(1, p * 1.4), "#ff2a2a", { rings: q.rings, streaks: Math.min(q.streaks, 48) });
      DR.drawEye(c, size / 2, size / 2, r, spec, still ? 0 : t, { lid: lid, spin: !still, quality: q.id });
      if (p < 1) raf(frame); else end(job);
    }
    st.live.push(job);
    while (st.live.length > q.maxLive) { var o = st.live.shift(); o.stop = true; }
    raf(frame);
    return job;
  }
  function end(job) { job.stop = true; var i = st.live.indexOf(job); if (i >= 0) st.live.splice(i, 1); }

  function mkCanvas(px) {
    var d = doc(), cv = d.createElement("canvas"), dpr = Math.min(2, W.devicePixelRatio || 1);
    cv.width = Math.round(px * dpr); cv.height = cv.width; cv.className = "sl134eye";
    cv.style.cssText = "width:" + px + "px;height:" + px + "px;display:block;margin:4px auto 0;pointer-events:none";
    cv.setAttribute("aria-hidden", "true"); return cv;
  }
  /* the game's own card first; our own card only as a fallback (never both) */
  function newestCard(after) {
    var d = doc(); if (!d || !d.querySelectorAll) return null;
    var all = d.querySelectorAll(".pgCard"); for (var i = all.length - 1; i >= 0; i--) { var el = all[i]; if (!el.__sl134seen && !el.querySelector(".sl134eye")) return el; }
    return null;
  }
  function ownCard(row) {
    var d = doc(); if (!d || !d.body) return null;
    var old = d.getElementById("sl134card"); if (old && old.parentNode) old.parentNode.removeChild(old);
    var box = d.createElement("div"); box.id = "sl134card"; box.setAttribute("role", "status"); box.setAttribute("aria-live", "polite");
    box.style.cssText = "position:fixed;left:50%;top:18%;transform:translateX(-50%);z-index:9998;pointer-events:none;background:rgba(12,4,8,.92);" +
      "border:1px solid rgba(220,30,40,.55);border-radius:14px;padding:10px 18px 12px;color:#ffd9d4;font:600 13px system-ui,sans-serif;text-align:center;" +
      "box-shadow:0 8px 28px rgba(0,0,0,.6);max-width:86vw;transition:opacity .4s";
    var k = d.createElement("div"); k.style.cssText = "font-size:10px;letter-spacing:.18em;color:#ff6a5a"; k.textContent = "EYE EVOLUTION";
    var tt = d.createElement("div"); tt.style.cssText = "font-size:15px;margin-top:2px"; tt.textContent = row.label;
    var ds = d.createElement("div"); ds.style.cssText = "font-weight:400;font-size:12px;opacity:.85;margin-top:2px"; ds.textContent = row.desc;
    box.appendChild(k); box.appendChild(tt); d.body.appendChild(box);
    var cv = mkCanvas(72); box.appendChild(cv); box.appendChild(ds);
    setTimeout(function () { box.style.opacity = "0"; setTimeout(function () { if (box.parentNode) box.parentNode.removeChild(box); }, 450); }, 3600);
    return { box: box, cv: cv };
  }

  function onEvolve(ev) {
    if (!on() || !D || !DR) return false;
    ev = ev || {};
    var id = stageId(ev.eye, ev.stage); if (!id) return false;
    var row = stageRow(id); if (!row) return false;
    st.last = { id: id, eye: ev.eye, stage: ev.stage, at: Date.now() };
    if (!doc()) return true;
    var t0 = Date.now();
    (function look() {
      if (!on()) return;
      var el = newestCard();
      if (el) { el.__sl134seen = true; var cv = mkCanvas(64); try { el.appendChild(cv); animate(cv, id, 2.4); st.cards++; } catch (e) {} return; }
      if (Date.now() - t0 > 1500) { var oc = ownCard(row); if (oc) { animate(oc.cv, id, 2.4); st.cards++; } return; }
      setTimeout(look, 120);
    })();
    return true;
  }

  /* ---------- binding to the game's bus (game.js is a module the page adds later) ---------- */
  function bind() {
    if (st.bound) return true;
    var f = W.__SL2cctx, ctx = null;
    try { if (typeof f === "function") ctx = f(); } catch (e) {}
    var bus = ctx && ctx.bus;
    if (!bus || typeof bus.on !== "function") return false;
    bus.on("eyeEvolve", function (e) { try { onEvolve(e); } catch (x) { try { console.warn("eye134", x); } catch (y) {} } });
    st.bound = true; return true;
  }
  function boot() {
    if (st.timer || st.bound) return;
    if (bind()) return;
    st.timer = setInterval(function () { if (bind() || ++st.tries > 180) { clearInterval(st.timer); st.timer = null; } }, 1000);
  }

  function setLS(v) { try { if (W.localStorage) { if (v == null) W.localStorage.removeItem("slEye134"); else W.localStorage.setItem("slEye134", v); } } catch (e) {} }
  W.__SL134 = {
    VER: "up134",
    on: on,
    /* opt in: names come back at once, cards on the next real stage-up */
    enable: function () { W.__slEye134 = true; setLS("1"); if (H) H.reapply(); boot(); return on(); },
    /* opt out: every renamed field is restored exactly, any live animation stops */
    disable: function () { W.__slEye134 = false; setLS("0"); if (H) H.restore(); st.live.slice().forEach(end); var d = doc(), b = d && d.getElementById && d.getElementById("sl134card"); if (b && b.parentNode) b.parentNode.removeChild(b); return on(); },
    off: function () { return W.__SL134.disable(); },
    stageId: stageId, stageOf: stageOf, stageRow: stageRow, specFor: specFor,
    data: D, draw: DR, hook: H,
    state: function () { return { on: on(), bound: st.bound, live: st.live.length, cards: st.cards, last: st.last, renamed: H ? H.count() : 0 }; },
    _onEvolve: onEvolve, _bind: bind
  };
  if (!W.__slEye134NoBoot) boot();
})();
