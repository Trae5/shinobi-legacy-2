/* owk.js - Shinobi Legacy owner login core (up23).
   Plain script: works as <script src> (index.html) and as import() (game.js / owner.js).
   Defines window.SLOwnerAuth. The password itself is never stored anywhere: this file holds
   only a salt and two one-way verifiers. A device that unlocks keeps a random-looking token
   derived from the password (not the password), and the token is checked against its own hash.
   Honest limit: this is a client-side check on a public static site. Anyone who edits the
   game's code in their own browser can skip it. It keeps the panel away from players, it does
   not protect a server. Server actions are checked by the servers themselves.

   Swap point for a future server login (Cloudflare Worker): SLOwnerAuth.setVerifier(fn, check)
     fn(password) -> Promise<{ok:boolean, token?:string, error?:string}>
     check(token) -> boolean   (is a stored token still good on this device)
   verifyOwner(password) always returns a Promise, so callers never change. */
(function(){
  "use strict";
  var G = typeof window !== "undefined" ? window : globalThis;
  if(G.SLOwnerAuth && G.SLOwnerAuth.v >= 3) return;

  /* ---------------- SHA-256 (pure JS, sync; same bytes as crypto.subtle) ---------------- */
  var K256 = new Int32Array([0x428a2f98,0x71374491,-0x4a3f0431,-0x164a245b,0x3956c25b,0x59f111f1,-0x6dc07d5c,-0x54e3a12b,-0x27f85568,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,-0x7f214e02,-0x6423f959,-0x3e640e8c,-0x1b64963f,-0x1041b87a,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,-0x67c1aeae,-0x57ce3993,-0x4ffcd838,-0x40a68039,-0x391ff40d,-0x2a586eb9,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,-0x7e3d36d2,-0x6d8dd37b,-0x5d40175f,-0x57e599b5,-0x3db47490,-0x3893ae5d,-0x2e6d17e7,-0x2966f9dc,-0xbf1ca7b,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,-0x7b3787ec,-0x7338fdf8,-0x6f410006,-0x5baf9315,-0x41065c09,-0x398e870e]);
  var W = new Int32Array(64);
  function sha256(msg){ /* msg: Uint8Array -> Uint8Array(32) */
    var len = msg.length, nb = ((len + 9 + 63) >> 6) << 6, b = new Uint8Array(nb);
    b.set(msg); b[len] = 0x80;
    var bits = len * 8, hi = Math.floor(bits / 4294967296), lo = bits >>> 0;
    b[nb-8] = hi >>> 24; b[nb-7] = hi >>> 16; b[nb-6] = hi >>> 8; b[nb-5] = hi;
    b[nb-4] = lo >>> 24; b[nb-3] = lo >>> 16; b[nb-2] = lo >>> 8; b[nb-1] = lo;
    var h0=0x6a09e667,h1=-0x4498517b,h2=0x3c6ef372,h3=-0x5ab00ac6,h4=0x510e527f,h5=-0x64fa9774,h6=0x1f83d9ab,h7=0x5be0cd19;
    for(var off = 0; off < nb; off += 64){
      var i, t1, t2;
      for(i = 0; i < 16; i++){ var j = off + i * 4; W[i] = (b[j] << 24) | (b[j+1] << 16) | (b[j+2] << 8) | b[j+3]; }
      for(i = 16; i < 64; i++){
        var x = W[i-15], y = W[i-2];
        var s0 = ((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3);
        var s1 = ((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10);
        W[i] = (W[i-16] + s0 + W[i-7] + s1) | 0;
      }
      var a=h0,c=h2,d=h3,e=h4,f=h5,g=h6,hh=h7,bb=h1;
      for(i = 0; i < 64; i++){
        var S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        var ch = (e & f) ^ (~e & g);
        t1 = (hh + S1 + ch + K256[i] + W[i]) | 0;
        var S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        var mj = (a & bb) ^ (a & c) ^ (bb & c);
        t2 = (S0 + mj) | 0;
        hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
      }
      h0=(h0+a)|0; h1=(h1+bb)|0; h2=(h2+c)|0; h3=(h3+d)|0; h4=(h4+e)|0; h5=(h5+f)|0; h6=(h6+g)|0; h7=(h7+hh)|0;
    }
    var out = new Uint8Array(32), hs = [h0,h1,h2,h3,h4,h5,h6,h7];
    for(var k = 0; k < 8; k++){ out[k*4] = hs[k] >>> 24; out[k*4+1] = hs[k] >>> 16; out[k*4+2] = hs[k] >>> 8; out[k*4+3] = hs[k]; }
    return out;
  }
  function utf8(s){
    s = String(s);
    if(typeof TextEncoder !== "undefined") return new TextEncoder().encode(s);
    var u = unescape(encodeURIComponent(s)), r = new Uint8Array(u.length);
    for(var i = 0; i < u.length; i++) r[i] = u.charCodeAt(i);
    return r;
  }
  function cat(a, b){ var r = new Uint8Array(a.length + b.length); r.set(a); r.set(b, a.length); return r; }
  function hex(u){ var s = ""; for(var i = 0; i < u.length; i++) s += (u[i] < 16 ? "0" : "") + u[i].toString(16); return s; }
  function unhex(s){ var r = new Uint8Array(s.length >> 1); for(var i = 0; i < r.length; i++) r[i] = parseInt(s.substr(i*2, 2), 16); return r; }
  function same(a, b){ /* constant-ish time compare of two strings */
    a = String(a || ""); b = String(b || "");
    var d = a.length ^ b.length, n = Math.max(a.length, b.length);
    for(var i = 0; i < n; i++) d |= (a.charCodeAt(i) | 0) ^ (b.charCodeAt(i) | 0);
    return d === 0;
  }
  function hmac(keyBytes, msgBytes){
    if(keyBytes.length > 64) keyBytes = sha256(keyBytes);
    var k = new Uint8Array(64); k.set(keyBytes);
    var ip = new Uint8Array(64), op = new Uint8Array(64);
    for(var i = 0; i < 64; i++){ ip[i] = k[i] ^ 0x36; op[i] = k[i] ^ 0x5c; }
    return sha256(cat(op, sha256(cat(ip, msgBytes))));
  }

  /* ---------------- owner secret: salt + verifiers only (never the password) ---------------- */
  var SALT = unhex("eb47c29ed17dbfca687bbec1614609c5"), ITER = 100000;
  var VER  = "b4a462cd4b3fa9a5acd3893423187696557c21fe54f4c1b31397c1b740560f2b";   // sha256(K | "v")
  var TOKV = "f196075f3446f0ab9859e688b9905046dcaea517d4efd5224c2431af5f8a29b1";   // sha256(token)
  function stretch(pw){ /* K = sha256^ITER(salt | pw), ~100k rounds so guessing is slow */
    var h = sha256(cat(SALT, utf8(pw))), buf = new Uint8Array(32 + SALT.length);
    buf.set(SALT, 32);
    for(var i = 0; i < ITER; i++){ buf.set(h, 0); h = sha256(buf); }
    return h;
  }
  function localCheck(pw){
    var k = stretch(pw);
    if(!same(hex(sha256(cat(k, utf8("v")))), VER)) return null;
    return hex(sha256(cat(k, utf8("t"))));     // the device token
  }
  function localToken(tok){ return !!tok && /^[0-9a-f]{64}$/.test(tok) && same(hex(sha256(utf8(tok))), TOKV); }

  /* ---------------- storage ---------------- */
  var KEY = "shinobi_owner_v3", RL = "shinobi_owner_rl";
  var SRV_S = "shinobi_owner_code_session", SRV_L = "shinobi_owner_login";   // the code the SERVERS check (legacy keys, read by mpx/evx/gk2)
  function sg(st, k){ try{ return G[st] ? G[st].getItem(k) : null; }catch(e){ return null; } }
  function ss(st, k, v){ try{ if(!G[st]) return; v == null ? G[st].removeItem(k) : G[st].setItem(k, v); }catch(e){} }
  // the old client unlock (hash of the old owner code) stops working: drop its markers
  ["shinobi_legacy_owner_v2", "shinobi_legacy_owner_v1"].forEach(function(k){ ss("localStorage", k, null); ss("sessionStorage", k, null); });

  var verifier = function(pw){ return Promise.resolve(localCheck(pw)).then(function(t){ return t ? { ok: true, token: t } : { ok: false }; }); };
  var tokenCheck = localToken;
  var cache = { tok: null, ok: false };
  var listeners = [];
  function storedToken(){ return sg("sessionStorage", KEY) || sg("localStorage", KEY) || ""; }
  function unlocked(){
    var t = storedToken();
    if(t !== cache.tok){ cache.tok = t; var ok = false; try{ ok = !!t && !!tokenCheck(t); }catch(e){ ok = false; } cache.ok = ok; }
    return cache.ok;
  }
  function emit(){ cache.tok = null; var u = unlocked(); listeners.slice().forEach(function(f){ try{ f(u); }catch(e){} }); try{ G.dispatchEvent && typeof CustomEvent === "function" && G.dispatchEvent(new CustomEvent("sl-owner", { detail: { unlocked: u } })); }catch(e){} }

  /* ---------------- rate limit: 5 tries, then 30 s, 60 s, 120 s ... up to 15 min ---------------- */
  var MAX_TRIES = 5, BASE_WAIT = 30000, MAX_WAIT = 900000;
  var now = function(){ return Date.now(); };
  function rl(){ var r = null; try{ r = JSON.parse(sg("localStorage", RL) || "null"); }catch(e){} r = r && typeof r === "object" ? r : {}; return { n: r.n | 0, lv: r.lv | 0, until: +r.until || 0 }; }
  function rlSave(r){ ss("localStorage", RL, JSON.stringify(r)); }
  var mem = null;   // in-memory copy so clearing storage mid-lockout does not reset it in this tab
  function rlGet(){ var r = rl(); if(mem && (mem.until > r.until || (mem.until === r.until && (mem.n > r.n || mem.lv > r.lv)))) r = { n: mem.n, lv: mem.lv, until: mem.until }; return r; }
  function waitLeft(){ var r = rlGet(), w = r.until - now(); return w > 0 ? w : 0; }
  function fail(){
    var r = rlGet(); r.n++;
    if(r.n >= MAX_TRIES){ r.until = now() + Math.min(MAX_WAIT, BASE_WAIT * Math.pow(2, r.lv)); r.lv = Math.min(r.lv + 1, 10); r.n = 0; }
    mem = r; rlSave(r); return r;
  }

  var busy = null;
  function verifyOwner(password){
    var pw = String(password == null ? "" : password).trim();
    if(!pw) return Promise.resolve({ ok: false, error: "empty" });
    return Promise.resolve().then(function(){ return verifier(pw); }).then(function(r){ return r && r.ok ? { ok: true, token: String(r.token || "") } : { ok: false, error: (r && r.error) || "wrong" }; },
      function(e){ return { ok: false, error: "check failed: " + (e && e.message || e) }; });
  }
  /* login: rate limit + verifyOwner + store the token. Resolves {ok, msg, wait} */
  function login(password, remember){
    var w = waitLeft();
    if(w > 0) return Promise.resolve({ ok: false, locked: true, wait: Math.ceil(w / 1000), msg: "Too many tries. Wait " + Math.ceil(w / 1000) + "s." });
    if(busy) return busy;
    var pw = String(password == null ? "" : password).trim();
    if(!pw) return Promise.resolve({ ok: false, msg: "Type the owner password." });
    busy = verifyOwner(pw).then(function(r){
      busy = null;
      if(r.ok && r.token){
        rlSave({ n: 0, lv: 0, until: 0 }); mem = null;
        ss("sessionStorage", KEY, r.token);
        ss("localStorage", KEY, remember ? r.token : null);
        emit();
        return { ok: unlocked(), msg: "Unlocked" };
      }
      if(r.error && /^check failed/.test(r.error)) return { ok: false, msg: "Could not check the password here: " + r.error };
      var f = fail(), wl = waitLeft();
      return wl > 0 ? { ok: false, locked: true, wait: Math.ceil(wl / 1000), msg: "Wrong password. Locked for " + Math.ceil(wl / 1000) + " seconds." }
                    : { ok: false, left: MAX_TRIES - f.n, msg: "Wrong password. " + (MAX_TRIES - f.n) + " tr" + (MAX_TRIES - f.n === 1 ? "y" : "ies") + " left." };
    }, function(e){ busy = null; return { ok: false, msg: "Could not check the password: " + (e && e.message || e) }; });
    return busy;
  }
  function lock(all){
    ss("sessionStorage", KEY, null); ss("localStorage", KEY, null);
    if(all !== false){ ss("sessionStorage", SRV_S, null); ss("localStorage", SRV_L, null); }
    emit();
  }
  function remembered(){ return !!sg("localStorage", KEY) && unlocked(); }
  function forgetDevice(){ ss("localStorage", KEY, null); emit(); }

  /* ---------------- the servers' own owner code (they check it, we only carry it) ---------------- */
  function serverCode(){ return sg("sessionStorage", SRV_S) || sg("localStorage", SRV_L) || ""; }
  function setServerCode(code, remember){
    code = String(code || "").trim();
    ss("sessionStorage", SRV_S, code || null);
    ss("localStorage", SRV_L, code && remember ? code : null);
  }
  function serverCodeRemembered(){ return !!sg("localStorage", SRV_L); }

  /* ---------------- future server proof (no plaintext on the wire) ----------------
     serverKey() = sha256(token | "srv"): paste it once into the server's config.
     proof(msg)  = { ts, proof: HMAC-SHA256(serverKey, ts + "|" + msg) }  -> the server recomputes it.
     Off by default (sendProof=false) because today's servers do not know it. */
  function serverKey(){ var t = storedToken(); return unlocked() && t ? hex(sha256(utf8(t + "|srv"))) : ""; }
  function proof(msg, ts){ var k = serverKey(); if(!k) return null; ts = ts || now(); return { ts: ts, proof: hex(hmac(unhex(k), utf8(ts + "|" + String(msg || "")))) }; }
  var A = {
    v: 3,
    verifyOwner: verifyOwner,
    login: login,
    lock: lock,
    unlocked: unlocked,
    remembered: remembered,
    forgetDevice: forgetDevice,
    waitLeft: waitLeft,
    tries: function(){ var r = rlGet(); return { failed: r.n, left: MAX_TRIES - r.n, level: r.lv, waitMs: waitLeft() }; },
    on: function(f){ listeners.push(f); return function(){ var i = listeners.indexOf(f); i >= 0 && listeners.splice(i, 1); }; },
    serverCode: serverCode, setServerCode: setServerCode, serverCodeRemembered: serverCodeRemembered,
    serverKey: serverKey, proof: proof, sendProof: false,
    withAuth: function(body, action){ var b = Object.assign({}, body || {}); if(A.sendProof){ var p = proof(action || b.action || b.op || ""); if(p){ b.ownerTs = p.ts; b.ownerProof = p.proof; } } return b; },
    setVerifier: function(fn, check){ if(typeof fn === "function") verifier = fn; if(typeof check === "function") tokenCheck = check; emit(); },
    _: { sha256: function(s){ return hex(sha256(typeof s === "string" ? utf8(s) : s)); }, hmac: function(k, m){ return hex(hmac(utf8(k), utf8(m))); }, setNow: function(f){ now = f; }, KEY: KEY, RL: RL }
  };
  G.SLOwnerAuth = A;
})();
