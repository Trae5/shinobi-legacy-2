/* ============================================================
   Shinobi Legacy: Remastered — SHADOW CLONE JUTSU (canon)
   Shadow Clone: fork into chakra copies (1 per 18 chakra, cap 10).
   Multi Shadow Clone: forbidden version, no cap — unlocked with a
   purchase (Forbidden Scroll card in the Jutsu menu, Jonin required).
   Clones spawn as real bodies: your look, they fight, they tank,
   one clean hit dispels one. Zero touches to saves/progression
   beyond the unlock flag + jutsu slot assignment.
   ============================================================ */
import { toast } from "./phase1.js?v=p1135";

const CLONE_CHAKRA = 18;
const CAP_BASIC = 10;
const MAX_ALIVE = 30;      // engine guard; multi is otherwise chakra-limited
const LIFE_MS = 120000;    // clones poof after 2 minutes if never hit

const S = {
  attached:false, tries:0, timer:0, game:null,
  clones:[], bolts:[], lastProfile:null,
  V3:null, Color:null, Sphere:null, Mesh:null, MeshBasic:null
};

/* ---------- THREE harvest from the live scene ---------- */
function harvest(g){
  if(S.V3 && S.Mesh) return true;
  const sc = g && g.scene; if(!sc) return false;
  let meshC=null, grpC=null, sphC=null, matC=null, v3C=null, colC=null;
  sc.traverse(o=>{
    if(o.isMesh){
      if(!meshC) meshC=o.constructor;
      if(!sphC && o.geometry && o.geometry.type==="SphereGeometry") sphC=o.geometry.constructor;
      if(!matC && o.material){ const m=Array.isArray(o.material)?o.material[0]:o.material; if(!matC) matC=m.constructor; if(m.color&&!colC) colC=m.color.constructor; }
    }
    if(!grpC && o.isGroup && o!==sc) grpC=o.constructor;
    if(!v3C && o.position) v3C=o.position.constructor;
  });
  if(!v3C){ if(g.player && g.player.pos) v3C=g.player.pos.constructor; }
  if(!v3C || !grpC) return false;
  S.V3=v3C; S.grpC=grpC; S.Mesh=meshC; S.Sphere=sphC; S.MeshBasic=matC; S.Color=colC;
  return true;
}

function groundY(x, z, fallback){
  if(window.__SL2groundFn){ try{ return window.__SL2groundFn(x,z); }catch(e){} }
  return fallback;
}

/* ---------- profile grant: every shinobi gets Shadow Clone ---------- */
function grant(prof){
  if(!prof) return;
  prof.unlocked = prof.unlocked || [];
  let touched = false;
  if(!prof.unlocked.includes("shadowclone")){ prof.unlocked.push("shadowclone"); touched = true; }
  const s = prof.jutsuSlots;
  if(Array.isArray(s) && !s.includes("shadowclone")){
    const i = s.indexOf(null);
    if(i >= 0){ s[i] = "shadowclone"; touched = true; }
  }
  if(!touched) return;
}

/* ---------- model ---------- */
function playerRoot(player){
  const m = player && player.model;
  return (m && m.root) ? m.root : (player && player.mesh) || null;
}

function cloneModel(player){ const bm = buildModel(); if(bm) return bm; return cloneModelOld(player); } function buildModel(){ try{ const p = window.SL && window.SL.profile; const B = window.__SL2buildChar; if(!p || !B) return null; const m = B(Object.assign({}, p.appearance||{}, {village:p.village, rogue:p.rogue?1:0}), {outline:false}); if(!m || !m.root) return null; m.root.traverse(o=>{ if(o.isMesh && o.material && !Array.isArray(o.material) && o.material.clone){ const n = o.material.clone(); n.transparent = true; n.opacity = 0.92; o.material = n; } }); if(m.parts && m.parts.blob) m.parts.blob.visible = false; m.root.userData.slModel = m; return m.root; }catch(e){ return null; } } function cloneModelOld(player){
  const src = playerRoot(player);
  if(!src || typeof src.clone !== "function") return null;
  let root;
  try{ root = src.clone(true); }catch(e){ return null; }
  const white = S.Color ? new S.Color(0xffffff) : null;
  root.traverse(o=>{
    if(o.isMesh && o.material){
      const fix = m=>{
        if(!m) return;
        let n = m.clone ? m.clone() : m;
        if(n.color && white) n.color = n.color.clone().lerp(white, 0.22);
        n.transparent = true; n.opacity = 0.94;
        return n;
      };
      o.material = Array.isArray(o.material) ? o.material.map(fix) : fix(o.material);
    }
  });
  return root;
}

/* ---------- spawn / poof ---------- */
function spawnOne(game, player, prof, x, z, yaw, slot){
  const y = groundY(x, z, player.pos.y);
  const root = cloneModel(player);
  if(!root) return null;
  root.position.set(x, y, z);
  root.rotation.y = yaw;
  game.scene.add(root);
  const c = {
    pos: new S.V3(x, y, z), root, yaw,
    hp:1, maxHp:1, radius:.45,
    dead:false, invulnT:0, blocking:false, armor:0,
    decoy:true, team:"player",
    born:Date.now(), meleeCd:.9+Math.random()*.6, boltCd:1.6+Math.random(),
    lungeT:0, atkT:9, model:(root.userData && root.userData.slModel) || null, followAng:slot*0.8, bob:Math.random()*6.28
  };
  try{ game.fx.smoke(new S.V3(x, y+1, z), 14); }catch(e){}
  S.clones.push(c);
  return c;
}

function poof(c, quiet){
  if(c.dead) return;
  c.dead = true;
  const g = S.game;
  if(!quiet && g && g.fx){ try{ g.fx.smoke(new S.V3(c.pos.x, c.pos.y+1, c.pos.z), 12); }catch(e){} }
  if(c.root && c.root.parent){ try{ c.root.parent.remove(c.root); }catch(e){} }
}

function dmgOf(prof, mult){
  const lvl = (prof && prof.level) || 1;
  return Math.round((7 + lvl*1.3) * (mult||1));
}

/* ---------- cast (driven by the jutsu system) ---------- */
function cast(game, player, mul, id, multi){
  const prof = window.SL && window.SL.profile;
  if(!game || !player || player.dead || !prof) return;
  if(!harvest(game)) return;
  if(multi && !(prof.unlocked||[]).includes("multiclone")) return;

  let count = 1 + Math.floor(Math.max(0, player.chakra) / CLONE_CHAKRA);
  count = Math.min(count, multi ? 999 : CAP_BASIC);

  S.clones = S.clones.filter(c=>!c.dead);
  while(S.clones.length + count > MAX_ALIVE && S.clones.length){ poof(S.clones[0], true); S.clones.shift(); }
  S.clones = S.clones.filter(c=>!c.dead);
  if(S.clones.length + count > MAX_ALIVE){ toast("Too many clones already standing"); return; }

  player.chakra -= (count - 1) * CLONE_CHAKRA;

  const yaw = player.yaw || 0;
  let spawned = 0;
  for(let i=0;i<count;i++){
    let a, r;
    if(count <= 6){ a = yaw + Math.PI + (i - (count-1)/2) * 0.55; r = 2.1 + (i%3)*0.55; }
    else { a = yaw + (i/count)*Math.PI*2; r = 2.0 + (i%4)*0.5; }
    const x = player.pos.x + Math.sin(a)*r;
    const z = player.pos.z + Math.cos(a)*r;
    if(spawnOne(game, player, prof, x, z, yaw, i)) spawned++;
  }
  if(!spawned) toast("The clone fizzled");
  else toast(spawned + " shadow clone" + (spawned>1?"s":"") + " in the field");
}

/* ---------- enemies pick a clone to swing at ---------- */
function enemyTarget(game, enemy){
  if(!S.clones.length || !game || !game.player || game.player.dead) return null;
  const ep = enemy && enemy.pos; if(!ep) return null;
  let best = null, bd = 13;
  for(const c of S.clones){
    if(c.dead) continue;
    const d = Math.hypot(c.pos.x-ep.x, c.pos.z-ep.z);
    if(d < bd){ bd = d; best = c; }
  }
  if(!best) return null;
  const dp = Math.hypot(game.player.pos.x-ep.x, game.player.pos.z-ep.z);
  if(dp < bd - 1.5) return null;         // player much closer: keep aggro honest
  return best;                            // clone has .decoy=true: the swing poofs it, not you
}

/* ---------- per-frame update ---------- */
let lastT = 0;
function tick(now){ try{ tickBody(now); }catch(e){ console.warn("clone tick", e); requestAnimationFrame(tick); } } function tickBody(now){
  const dt = Math.min(0.05, (now - lastT)/1000 || 0.016); lastT = now;
  const g = window.SL && window.SL.game;
  if(!g || !(window.SL&&window.SL.playing) || !g.scene){ S.clones.forEach(c=>poof(c, true)); S.bolts.forEach(b=>b.mesh&&b.mesh.parent&&b.mesh.parent.remove(b.mesh)); S.bolts.length=0; }
  else {
    const prof = window.SL.profile;
    if(prof && prof !== S.lastProfile){ S.lastProfile = prof; grant(prof); }
    const pl = g.player;
    if(!pl || pl.dead){ S.clones.forEach(c=>poof(c, true)); S.clones.length = 0; }
    else {
      // drop clones orphaned by a scene swap (travel)
      for(const c of S.clones) if(c.root && c.root.parent !== g.scene) poof(c, true);

      const foes = (g.enemies||[]).filter(e=>e && !e.dead && !e.isDummy && !(e.veiled && !e.rinSeen) && e.pos && Math.hypot(e.pos.x-pl.pos.x, e.pos.z-pl.pos.z) < 40); const pickFoe = cc=>{ let b = null, bd = 1e9; for(const e of foes){ const d = Math.hypot(e.pos.x-cc.pos.x, e.pos.z-cc.pos.z); if(d < bd){ bd = d; b = e; } } return b; }; const alive = S.clones.filter(cc=>!cc.dead).length; if(alive){ pl.chakra = Math.max(0, (pl.chakra||0) - 0.8*alive*dt); if(pl.chakra <= 0){ S.clones.forEach(cc=>poof(cc)); toast("Out of chakra: your shadow clones vanished"); } }
      const t = now/1000;

      for(const c of S.clones){
        if(c.dead) continue;
        if(Date.now() - c.born > LIFE_MS){ poof(c); continue; } const enemy = pickFoe(c);
        let tx, tz, stop;
        if(enemy && !enemy.dead){
          tx = enemy.pos.x; tz = enemy.pos.z; stop = 1.9;
        } else {
          const a = (pl.yaw||0) + c.followAng + t*0.12;
          const r = 2.4;
          tx = pl.pos.x + Math.sin(a)*r; tz = pl.pos.z + Math.cos(a)*r; stop = 0.3;
        }
        const dx = tx - c.pos.x, dz = tz - c.pos.z;
        const d = Math.hypot(dx, dz);
        let moving = false;
        if(d > stop + 0.05){
          const sp = (enemy && !enemy.dead ? 7.5 : 5.4) * dt;
          c.pos.x += dx/d*sp; c.pos.z += dz/d*sp;
          c.yaw = Math.atan2(dx, dz);
          moving = true;
        } else if(enemy && !enemy.dead){
          c.yaw = Math.atan2(enemy.pos.x - c.pos.x, enemy.pos.z - c.pos.z);
        }
        // attacks
        if(enemy && !enemy.dead){
          const ed = Math.hypot(enemy.pos.x - c.pos.x, enemy.pos.z - c.pos.z);
          if(ed < 2.2){
            c.meleeCd -= dt;
            if(c.meleeCd <= 0){
              c.meleeCd = 1.05 + Math.random()*0.5;
              c.lungeT = 0.18; c.atkT = 0;
              window.SL.applyHit(enemy, {dmg: dmgOf(prof, 1), from:{pos:c.pos}, knock:4, kind:"melee"});
            }
          } else if(ed > 3 && ed < 14 && S.Mesh && S.MeshBasic && S.Sphere){
            c.boltCd -= dt;
            if(c.boltCd <= 0){
              c.boltCd = 2.2 + Math.random(); c.atkT = 0;
              const m = new S.Mesh(new S.Sphere(0.18, 10, 8), new S.MeshBasic({color:0x9fd8ff, transparent:true, opacity:0.85}));
              const from = new S.V3(c.pos.x, c.pos.y+1.2, c.pos.z);
              const to = new S.V3(enemy.pos.x, enemy.pos.y+1.1, enemy.pos.z);
              const dir = to.sub(from).normalize();
              m.position.copy(from);
              g.scene.add(m);
              S.bolts.push({pos:from, dir, speed:16, life:1.1, mesh:m, dmg:dmgOf(prof, 0.75)});
            }
          }
        }
        // visuals
        c.lungeT = Math.max(0, c.lungeT - dt);
        const gy = groundY(c.pos.x, c.pos.z, pl.pos.y);
        const bob = moving ? Math.abs(Math.sin(t*9 + c.bob))*0.05 : 0;
        let lx = 0, lz = 0;
        if(c.lungeT > 0){
          const k = Math.sin(Math.PI * (1 - c.lungeT/0.18)) * 0.4;
          lx = Math.sin(c.yaw)*k; lz = Math.cos(c.yaw)*k;
        }
        c.pos.y = gy;
        c.root.position.set(c.pos.x + lx, gy + bob, c.pos.z + lz);
        c.root.rotation.y = c.yaw; c.atkT += dt; if(c.model && c.model.animate){ try{ c.model.animate(dt, {speed: moving ? 6 : 0, state: c.atkT < 0.3 ? "light1" : "idle", t: c.atkT, grounded: true}); }catch(e){} }
      }
      S.clones = S.clones.filter(c=>!c.dead);

      // bolts
      for(const b of S.bolts){
        b.life -= dt;
        b.pos.x += b.dir.x*b.speed*dt; b.pos.y += b.dir.y*b.speed*dt; b.pos.z += b.dir.z*b.speed*dt;
        b.mesh.position.copy(b.pos);
        if(b.life <= 0){ b.dead = true; }
        else for(const e2 of g.enemies){
          if(e2.dead) continue;
          const dd = Math.hypot(e2.pos.x-b.pos.x, e2.pos.z-b.pos.z);
          if(dd < 0.9 + (e2.radius||0.45) && Math.abs(e2.pos.y-b.pos.y) < 2){
            window.SL.applyHit(e2, {dmg:b.dmg, from:{pos:b.pos}, knock:3, kind:"jutsu"});
            b.dead = true; break;
          }
        }
        if(b.dead && b.mesh && b.mesh.parent){ try{ g.fx.smoke(b.pos.clone(), 6); b.mesh.parent.remove(b.mesh); }catch(e){} }
      }
      S.bolts = S.bolts.filter(b=>!b.dead);

      // enemy swings that land on a clone dispel it
      for(const e of (g.enemies||[])){
        if(e.dead){ continue; }
        let tg = null;
        try{ tg = e.target ? e.target() : null; }catch(err){ tg = null; }
        if(tg && S.clones.indexOf(tg) >= 0){
          if(e.state === "attack" && e.t > 0.08 && Math.hypot(e.pos.x-tg.pos.x, e.pos.z-tg.pos.z) < 2.8){
            poof(tg);
          }
        }
      }
      injectCard();
    }
  }
  requestAnimationFrame(tick);
}

/* ---------- unlock card in the Jutsu menu ---------- */
const PRICE = 5000;
function buyMulti(){
  const prof = window.SL && window.SL.profile; if(!prof) return;
  if((prof.unlocked||[]).includes("multiclone")) return;
  if((prof.level||0) < 10){ toast("Multi Shadow Clone needs Jonin (Lv 10)"); return; }
  if((prof.ryo||0) < PRICE){ toast("The scroll costs 5,000 ryo"); return; }
  prof.ryo -= PRICE;
  prof.unlocked = prof.unlocked || [];
  prof.unlocked.push("multiclone");
  const s = prof.jutsuSlots;
  if(Array.isArray(s) && !s.includes("multiclone")){
    const i = s.indexOf(null); if(i >= 0) s[i] = "multiclone";
  }
  if(window.__SL2saveProfile) window.__SL2saveProfile();
  toast("🧧 Forbidden Scroll: Multi Shadow Clone unlocked — no cap, chakra is your limit");
}

function injectCard(){
  if(!(window.SL && window.SL.menuOpen)) return;
  const h3s = document.querySelectorAll("h3");
  let other = null;
  for(const h of h3s){ if(/Other jutsu you know/i.test(h.textContent||"")){ other = h; break; } }
  if(!other) return;
  const panel = other.parentElement;
  if(!panel || document.getElementById("scUnlockCard")) return;
  const prof = window.SL.profile;
  const card = document.createElement("div");
  card.id = "scUnlockCard";
  card.style.cssText = "margin:10px 0;padding:10px 12px;border:1px solid #3a4256;border-radius:10px;background:#141a26;color:#dfe6f2;font-size:13px;line-height:1.45";
  if((prof.unlocked||[]).includes("multiclone")){
    card.innerHTML = "<b>🧧 Forbidden Scroll · Multi Shadow Clone</b><br><span style=\"color:#8fd8a0\">Unlocked — assign it to a jutsu slot above.</span>";
  } else {
    const lvl = prof.level||1, ryo = prof.ryo||0, ok = lvl>=10 && ryo>=PRICE;
    card.innerHTML = "<b>🧧 Forbidden Scroll · Multi Shadow Clone</b><br><span style=\"color:#aab6cc\">The forbidden version: no clone cap, your chakra is the only limit. Costs <b>5,000 ryo</b> · requires <b>Jonin (Lv 10)</b>.</span>";
    const btn = document.createElement("button");
    btn.textContent = ok ? "Unseal the scroll" : (lvl>=10 ? "Need 5,000 ryo" : "Requires Jonin (Lv 10)");
    btn.disabled = !ok;
    btn.style.cssText = "margin-top:8px;padding:6px 14px;border-radius:8px;border:1px solid #55627e;background:#223049;color:#e8eef8;cursor:pointer";
    btn.addEventListener("click", buyMulti);
    card.appendChild(btn);
  }
  panel.appendChild(card);
}

/* ---------- cast gate chain: multi stays sealed until unlocked ---------- */
(function gate(){
  const prev = window.__SL2castGate;
  window.__SL2castGate = function(pl, id, t){
    if(id === "multiclone"){
      const p = window.SL && window.SL.profile;
      if(!p || !(p.unlocked||[]).includes("multiclone")){
        window.__SL2castMsg = "Sealed: read the Forbidden Scroll (Menu → Jutsu) to learn Multi Shadow Clone";
        return false;
      }
      if((p.level||0) < 10){
        window.__SL2castMsg = "Multi Shadow Clone requires Jonin (Lv 10)";
        return false;
      }
    }
    return prev ? prev(pl, id, t) : true;
  };
})();

/* ---------- attach ---------- */
function attach(){
  const g = window.SL && window.SL.game;
  if(g && g.scene && window.SL.playing && !S.attached){
    S.attached = true; S.game = g;
    harvest(g);
    lastT = performance.now();
    requestAnimationFrame(tick);
    return;
  }
  S.tries++; S.timer = setTimeout(attach, 1000);
}

export const boot = attach;
const poofAll = ()=>{ S.clones.forEach(c=>poof(c)); S.clones.length=0; };
export { cast, enemyTarget, poofAll };
attach();
