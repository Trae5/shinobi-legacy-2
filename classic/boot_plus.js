/* boot_plus.js (bp1): night village scene, wind-blown leaves, fireflies, clouds, shooting stars and a rolling shuriken for the
   loading screen. Decoration only: it never delays or blocks the game, stops itself when #loading goes away, and any error
   leaves the original screen exactly as it was.  Off: window.__slBootPlus = false */
(function(){
  try{
    var W=window,D=document;if(W.__slBootPlus===false)return;
    var L=D.getElementById('loading');if(!L||!L.classList.contains('slBoot'))return;
    var rm=false;try{rm=!!(W.matchMedia&&W.matchMedia('(prefers-reduced-motion: reduce)').matches)}catch(e){}
    var low=false;try{low=(W.matchMedia&&W.matchMedia('(pointer:coarse)').matches)||(navigator.hardwareConcurrency||8)<=4}catch(e){}
    var seed=7;function rnd(){seed=(seed*16807)%2147483647;return (seed-1)/2147483646}
    /* ---------- scene: sky glow + canvas + silhouettes ---------- */
    var S=D.createElement('div');S.className='bpScene';S.setAttribute('aria-hidden','true');
    function pagoda(x,y,s,tiers){var p='',w=34*s,h=14*s,wn='';
      for(var i=0;i<tiers;i++){var ww=w*(1-i*.17),yy=y-i*h*1.7;
        p+='<path d="M'+(x-ww)+' '+yy+' Q'+x+' '+(yy-h*1.25)+' '+(x+ww)+' '+yy+' L'+(x+ww*.78)+' '+(yy+h*.55)+' L'+(x-ww*.78)+' '+(yy+h*.55)+'Z"/>';
        p+='<rect x="'+(x-ww*.55)+'" y="'+(yy+h*.55)+'" width="'+(ww*1.1)+'" height="'+(h*1.15)+'"/>';
        if(i<tiers-1||tiers<2)wn+='<rect class="f '+'abc'[(i+Math.floor(x))%3]+'" x="'+(x-ww*.2)+'" y="'+(yy+h*.8)+'" width="'+(3.2*s)+'" height="'+(5*s)+'" fill="#ffd88a"/>';}
      p+='<rect x="'+(x-1.5*s)+'" y="'+(y-tiers*h*1.7-h*1.6)+'" width="'+(3*s)+'" height="'+(h*1.8)+'"/>';return p+wn}
    function ridge(base,amp,n,seed2,w){seed=seed2;var d='M0 400 L0 '+base,x=0,step=w/n;for(var i=0;i<=n;i++){x=i*step;d+=' L'+x.toFixed(0)+' '+(base-rnd()*amp-(i%3?0:amp*.35)).toFixed(0)}return d+' L'+w+' 400Z'}
    var svg='<svg class="bpHills" viewBox="0 0 1600 400" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg">'+
      '<path d="'+ridge(250,130,34,11,1600)+'" fill="#13224f" opacity=".75"/>'+
      '<path d="'+ridge(300,70,46,23,1600)+'" fill="#0e1a3f" opacity=".9"/>'+
      '<g fill="#0a132f">'+pagoda(300,330,1.5,4)+pagoda(520,345,1.1,3)+pagoda(1080,335,1.3,3)+pagoda(1330,342,1.6,5)+pagoda(820,352,.9,2)+'</g>'+
      '<path d="'+ridge(352,38,70,5,1600)+'" fill="#070d24"/>';
    seed=99;var trees='';for(var t=0;t<44;t++){var tx=rnd()*1600,ty=372+rnd()*20,ts=10+rnd()*16;trees+='<path d="M'+(tx-ts*.55)+' '+ty+' L'+tx+' '+(ty-ts*2.4)+' L'+(tx+ts*.55)+' '+ty+'Z"/>'}
    svg+='<g fill="#040818">'+trees+'<rect x="0" y="388" width="1600" height="14"/></g></svg>';
    S.innerHTML='<div class="bpSky"></div><canvas class="bpCv"></canvas>'+svg;
    L.insertBefore(S,L.firstChild);
    /* ---------- canvas: stars, clouds, wind leaves, fireflies, shooting stars ---------- */
    var cv=S.querySelector('canvas'),cx=cv.getContext('2d');if(!cx)return;
    var w=0,h=0,dpr=Math.min(W.devicePixelRatio||1,low?1:1.5);
    function size(){w=L.clientWidth||W.innerWidth;h=L.clientHeight||W.innerHeight;cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);cx.setTransform(dpr,0,0,dpr,0,0)}
    size();W.addEventListener('resize',size);
    function blobCv(){var c=D.createElement('canvas');c.width=220;c.height=80;var x=c.getContext('2d');
      for(var i=0;i<12;i++){var px=30+rnd()*160,py=44-Math.sin(px/220*3.1416)*14+rnd()*8,r=14+rnd()*16,g=x.createRadialGradient(px,py,0,px,py,r);g.addColorStop(0,'rgba(190,210,255,.9)');g.addColorStop(1,'rgba(190,210,255,0)');x.fillStyle=g;x.beginPath();x.arc(px,py,r,0,6.2832);x.fill()}return c}
    seed=31;var cloudArt=[blobCv(),blobCv(),blobCv()],clouds=[];for(var c0=0;c0<(low?3:5);c0++)clouds.push({x:rnd()*1.4-.2,y:.08+rnd()*.3,s:.9+rnd()*1.3,v:.004+rnd()*.007,a:.1+rnd()*.12,i:c0%3});
    var stars=[];for(var s0=0;s0<(low?60:110);s0++)stars.push({x:rnd(),y:rnd()*.62,r:.4+rnd()*1.1,p:rnd()*6.28,f:.6+rnd()*1.8});
    var NP=low?22:40,parts=[];
    function spawn(p,first){var k=rnd(),kind=k<.5?0:k<.82?1:2;p.k=kind;p.x=first?rnd()*w:-20-rnd()*80;p.y=first?rnd()*h*.95:h*(.15+rnd()*.8);p.s=kind===0?5+rnd()*5:kind===1?1.6+rnd()*1.6:1.2+rnd()*1.2;p.ph=rnd()*6.28;p.r=rnd()*6.28;p.vr=(rnd()-.5)*4;p.sp=.6+rnd()*.9;p.col=kind===0?(rnd()<.6?'#7fd6a0':'#f7b6d0'):kind===1?'#ffe9a0':'#7fc0ff';p.vy=kind===2?-(8+rnd()*14):0;return p}
    seed=5;for(var n=0;n<NP;n++)parts.push(spawn({},true));
    var shoot=null,nextShoot=3+rnd()*5,t0=performance.now(),last=t0,run=true,wind=0;
    function leaf(p){cx.save();cx.translate(p.x,p.y);cx.rotate(p.r);cx.scale(1,.55+.45*Math.cos(p.ph*2));cx.fillStyle=p.col;cx.globalAlpha=.78;cx.beginPath();
      cx.moveTo(-p.s,0);cx.quadraticCurveTo(0,-p.s*.8,p.s,0);cx.quadraticCurveTo(0,p.s*.8,-p.s,0);cx.fill();cx.restore();cx.globalAlpha=1}
    function frame(now){
      if(!run)return;
      if(!L.isConnected||L.classList.contains('slbOut')&&now-endT>600){stop();return}
      if(D.hidden){last=now;requestAnimationFrame(frame);return}
      var dt=Math.min(.05,(now-last)/1000);last=now;var tt=(now-t0)/1000;wind=60+38*Math.sin(tt*.35)+22*Math.sin(tt*1.1+1);
      cx.clearRect(0,0,w,h);
      for(var i=0;i<stars.length;i++){var st=stars[i];cx.globalAlpha=.25+.6*(.5+.5*Math.sin(tt*st.f+st.p));cx.fillStyle='#dbe8ff';cx.fillRect(st.x*w,st.y*h,st.r,st.r)}
      cx.globalAlpha=1;
      for(i=0;i<clouds.length;i++){var cl=clouds[i];cl.x+=cl.v*dt*(1+wind/90);if(cl.x>1.25)cl.x=-.35;var cw=cl.s*w*.32;cx.globalAlpha=cl.a;cx.drawImage(cloudArt[cl.i],cl.x*w,cl.y*h,cw,cw*.36)}
      cx.globalAlpha=1;
      for(i=0;i<parts.length;i++){var p=parts[i];p.ph+=dt*(p.k===1?1.4:2.2);
        if(p.k===0){p.x+=(wind*p.sp+Math.sin(p.ph)*18)*dt;p.y+=(10+Math.sin(p.ph*.7)*14)*dt;p.r+=p.vr*dt;if(p.x>w+30||p.y>h+20)spawn(p,false);leaf(p)}
        else if(p.k===1){p.x+=(wind*.18*p.sp+Math.sin(p.ph*.8)*14)*dt;p.y+=Math.cos(p.ph*.6)*10*dt;var fl=.3+.7*Math.max(0,Math.sin(p.ph*1.7));
          var g=cx.createRadialGradient(p.x,p.y,0,p.x,p.y,p.s*4);g.addColorStop(0,'rgba(255,236,150,'+(.9*fl)+')');g.addColorStop(1,'rgba(255,220,120,0)');cx.fillStyle=g;cx.fillRect(p.x-p.s*4,p.y-p.s*4,p.s*8,p.s*8);if(p.x>w+30)spawn(p,false)}
        else{p.x+=(wind*.25+Math.sin(p.ph)*10)*dt;p.y+=p.vy*dt;cx.globalAlpha=.55;cx.fillStyle=p.col;cx.beginPath();cx.arc(p.x,p.y,p.s,0,6.2832);cx.fill();cx.globalAlpha=1;if(p.y<-10||p.x>w+30){spawn(p,false);p.y=h+6}}}
      nextShoot-=dt;
      if(!shoot&&nextShoot<=0&&!rm){nextShoot=7+rnd()*10;shoot={x:w*(.2+rnd()*.6),y:h*(.04+rnd()*.2),t:0,vx:420+rnd()*160,vy:150+rnd()*90}}
      if(shoot){shoot.t+=dt;shoot.x+=shoot.vx*dt;shoot.y+=shoot.vy*dt;var a=Math.max(0,1-shoot.t/.8),len=90;
        var gr=cx.createLinearGradient(shoot.x,shoot.y,shoot.x-shoot.vx/700*len,shoot.y-shoot.vy/700*len);gr.addColorStop(0,'rgba(255,255,255,'+a+')');gr.addColorStop(1,'rgba(160,200,255,0)');
        cx.strokeStyle=gr;cx.lineWidth=2;cx.beginPath();cx.moveTo(shoot.x,shoot.y);cx.lineTo(shoot.x-shoot.vx/700*len,shoot.y-shoot.vy/700*len);cx.stroke();if(shoot.t>.8)shoot=null}
      if(rm){run=false;return}
      requestAnimationFrame(frame)}
    var endT=0;
    function stop(){run=false;W.removeEventListener('resize',size)}
    new MutationObserver(function(){if(L.classList.contains('slbOut')&&!endT)endT=performance.now()}).observe(L,{attributes:true,attributeFilter:['class']});
    requestAnimationFrame(frame);
    /* ---------- shuriken that rides the leading edge of the bar ---------- */
    var prog=L.querySelector('.slbProg'),track=L.querySelector('.slbTrack'),fill=L.querySelector('.slbFill');
    if(prog&&track&&fill){
      var star=D.createElement('i');star.className='bpStar';star.setAttribute('aria-hidden','true');
      star.innerHTML='<svg viewBox="0 0 32 32"><path d="M16 1 L19.4 12.6 L31 16 L19.4 19.4 L16 31 L12.6 19.4 L1 16 L12.6 12.6Z" fill="#cfe8ff" stroke="#6fb0ff" stroke-width="1.2"/><circle cx="16" cy="16" r="3.4" fill="#0a1740"/></svg>';
      prog.appendChild(star);
      (function follow(){
        if(!L.isConnected){return}
        var m=/scaleX\(([\d.]+)\)/.exec(fill.style.transform||''),p=m?Math.min(1,parseFloat(m[1])):0;
        star.style.setProperty('--w',track.clientWidth+'px');star.style.setProperty('--p',p.toFixed(4));
        if(p>0.004)star.classList.add('on');requestAnimationFrame(follow)})();
    }
  }catch(e){}
})();
