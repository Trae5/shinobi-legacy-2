var slBwLk=()=>{
  try{
    return typeof globalThis.slBlLocked=="function"?!!globalThis.slBlLocked():!0
  }
  catch(e){
    return!0
  }
  
};
var Y=3200,Mt=[0,-1250],ft=560,ho=26,Gt=1150,U={
  x0:520,x1:2500,z0:420,z1:2400,h:3
},oo=[-1380,1380],xt=260,xo=[0,60],Dt=1160,It=[-1640,-1640],Rt=420,po=34,qt=t=>1260+70*Math.sin(t/260),Ut={
  seireitei:{
    name:"Hakuren Citadel",sub:"The White Court",col:"#f2efe6"
  },noble:{
    name:"Gilded Terrace",sub:"Estates of the noble houses",col:"#f4dca0"
  },rukongai:{
    name:"The Outer Reaches",sub:"Villages beyond the white walls",col:"#d8b98a"
  },quincy:{
    name:"Silverbow Enclave",sub:"The hidden archers' city",col:"#cfe6ff"
  },crossroads:{
    name:"Veilgate Crossing",sub:"Between the worlds",col:"#c9d6ff"
  },karakura:{
    name:"Mizuhara Town",sub:"World of the Living",col:"#ffb46a"
  },hueco:{
    name:"The Pale Expanse",sub:"World of Hollows · endless night",col:"#b9c6ff"
  }
  
},mt={
  ss_central:{
    zone:"seireitei",name:"Court of Dawn",x:0,z:-1250,kind:"hq"
  },ss_gate_s:{
    zone:"seireitei",name:"South Gate",x:0,z:-1250+ft-12,kind:"poi"
  },ss_sokyoku:{
    zone:"seireitei",name:"Execution Hill",x:190,z:-1490,kind:"poi"
  },ss_training:{
    zone:"seireitei",name:"Kiseki Training Grounds",x:-300,z:-1020,kind:"spare"
  },ss_academy:{
    zone:"seireitei",name:"Reishin Academy",x:330,z:-1e3,kind:"spare"
  },ss_prison:{
    zone:"seireitei",name:"Hollowstone Undervault",x:-200,z:-1560,kind:"spare"
  },rk_west1:{
    zone:"rukongai",name:"West Reach · Village 1",x:-700,z:-1250,kind:"poi"
  },rk_south1:{
    zone:"rukongai",name:"South Reach · Village 1",x:0,z:-580,kind:"poi"
  },rk_east1:{
    zone:"rukongai",name:"East Reach · Village 1",x:700,z:-1250,kind:"poi"
  },rk_far:{
    zone:"rukongai",name:"Far Reach · Village 80",x:-900,z:-480,kind:"spare"
  },kk_school:{
    zone:"karakura",name:"Mizuhara High School",x:1500,z:640,kind:"poi"
  },kk_clinic:{
    zone:"karakura",name:"Hoshino Clinic",x:980,z:1e3,kind:"poi"
  },kk_shop:{
    zone:"karakura",name:"Odd Corner Shop",x:1680,z:1500,kind:"poi"
  },kk_downtown:{
    zone:"karakura",name:"Downtown",x:1560,z:1120,kind:"poi"
  },kk_river:{
    zone:"karakura",name:"Riverside",x:1260,z:1300,kind:"poi"
  },kk_abandoned:{
    zone:"karakura",name:"Abandoned Block",x:760,z:1760,kind:"poi"
  },kk_hot1:{
    zone:"karakura",name:"Park (Hollow hotspot)",x:840,z:1360,kind:"spare"
  },kk_hot2:{
    zone:"karakura",name:"Freight Yard (Hollow hotspot)",x:2280,z:2330,kind:"spare"
  },hm_lasnoches:{
    zone:"hueco",name:"Moonless Spire",x:oo[0],z:oo[1],kind:"hq"
  },hm_nest1:{
    zone:"hueco",name:"Hollow Nest",x:-700,z:700,kind:"spare"
  },hm_nest2:{
    zone:"hueco",name:"Hollow Nest",x:-1900,z:800,kind:"spare"
  },hm_menos:{
    zone:"hueco",name:"Glass Thorn Forest",x:-760,z:1800,kind:"poi",r:260
  },hm_caves:{
    zone:"hueco",name:"Sinkhole Caves",x:-1950,z:1950,kind:"poi"
  },qc_hall:{
    zone:"quincy",name:"Hall of Silver",x:It[0],z:It[1],kind:"hq"
  },qc_training:{
    zone:"quincy",name:"Silverbow Archery Field",x:It[0]+230,z:It[1]+150,kind:"poi"
  },qc_archive:{
    zone:"quincy",name:"Ancient Archive",x:It[0]-190,z:It[1]+210,kind:"spare"
  },x_senkaimon:{
    zone:"crossroads",name:"Veil Gate",x:0,z:60,kind:"poi"
  },x_garganta:{
    zone:"crossroads",name:"Rift Pass",x:0,z:1160,kind:"poi"
  },nb_terrace:{
    zone:"noble",name:"Gilded Terrace",x:0,z:-2360,kind:"hq",r:330
  },nb_pavilion:{
    zone:"noble",name:"Moonview Pavilion",x:0,z:-2575,kind:"poi",r:70
  },kw_woods:{
    zone:"rukongai",name:"Kagerou Woods",x:-2350,z:-450,kind:"poi",r:440
  },kw_shrine:{
    zone:"rukongai",name:"Kagerou Shrine",x:-2350,z:-450,kind:"spare"
  },ml_lake:{
    zone:"rukongai",name:"Mirror Lake",x:2350,z:-700,kind:"poi",r:270
  },v_ashibe:{
    zone:"rukongai",name:"Ashibe Village",x:-1150,z:-2330,kind:"poi",r:110
  },v_komorebi:{
    zone:"rukongai",name:"Komorebi Village",x:1200,z:-2380,kind:"poi",r:110
  },v_hotaru:{
    zone:"rukongai",name:"Hotaru Fields",x:1900,z:-1650,kind:"poi",r:160
  },v_sabimura:{
    zone:"rukongai",name:"Sabimura",x:-2550,z:-1350,kind:"poi",r:100
  },v_toge:{
    zone:"rukongai",name:"Touge Hamlet",x:2450,z:-2450,kind:"poi",r:90
  },v_kawabe:{
    zone:"rukongai",name:"Kawabe Landing",x:2050,z:-1050,kind:"poi",r:100
  },hm_bones:{
    zone:"hueco",name:"Bone Dunes",x:-2500,z:900,kind:"poi",r:330
  },hm_ribs:{
    zone:"hueco",name:"Ribcage Hollows",x:-2350,z:2550,kind:"poi",r:280
  },kk_station:{
    zone:"karakura",name:"Station Square",x:2150,z:2444,kind:"poi",r:70
  },x_inner:{
    zone:null,name:"Inner World (Zanpakuto spirit)",x:0,z:0,kind:"dimension"
  }
  
},io={
  crossroads:[0,128,0],seireitei:[0,-1100,0],noble:[0,-2090,0],rukongai:[0,-820,0],karakura:[900,760,-2.07],hueco:[-1100,900,2.62],quincy:[-1500,-1450,.64]
},Co={
  soulreaper:"seireitei",hollow:"hueco",quincy:"quincy",human:"karakura"
},Po=Object.entries(io).map(([t,n])=>[t,n[0],n[1],n[2]]),Lt=(t,n,h)=>{
  let i=Math.min(1,Math.max(0,(h-t)/(n-t)));
  return i*i*(3-2*i)
};
var NW={x0:-520,x1:520,z0:-2660,z1:-2060,h:30},PV=[0,-2575,48],KW={x:-2350,z:-450,r:430},ML={x:2350,z:-700,r:200,w:7.5},BD=[-2500,900],RH=[-2350,2550],SQ=[2150,2444],
VIL=[{name:"Ashibe Village",x:-1150,z:-2330,r:90,poor:.3},{name:"Komorebi Village",x:1200,z:-2380,r:95,poor:.2},{name:"Hotaru Fields",x:1900,z:-1650,r:100,poor:.4,farm:1},{name:"Sabimura",x:-2550,z:-1350,r:85,poor:.9},{name:"Touge Hamlet",x:2450,z:-2450,r:70,poor:.6},{name:"Kawabe Landing",x:2050,z:-1050,r:80,poor:.5}],
inNW=(t,n,m=0)=>t>NW.x0-m&&t<NW.x1+m&&n>NW.z0-m&&n<NW.z1+m,
XCL=(t,n,r=0)=>inNW(t,n,r+12)||Math.hypot(t-ML.x,n-ML.z)<ML.r+34+r||Math.hypot(t-SQ[0],n-SQ[1])<60+r||Math.hypot(t-xo[0],n-xo[1])<44+r,
WK=null,WALK=[],ROADS=[];
var jt=(t,n)=>Math.hypot(t-Mt[0],n-Mt[1]),Nt=(t,n)=>Math.hypot(t-It[0],n-It[1]);
function Ct(t,n){
  return jt(t,n)<ft?"seireitei":inNW(t,n,4)?"noble":Nt(t,n)<Rt+40?"quincy":n<-260?"rukongai":n>260&&t>160?"karakura":n>260&&t<-160?"hueco":"crossroads"
}
function uo(t,n){
  let h=Lt(-120,-420,n),i=1-h,p=Lt(120,-260,t)*Lt(120,420,n),P=i*p,B=i*(1-p),S=h*(1-Lt(Rt-40,Rt+260,Nt(t,n)));
  return{
    s:h-S,k:B,h:P,q:S
  }
  
}
function fo(t,n){
  let h=t*374761393+n*668265263|0;
  return h=(h^h>>>13)*1274126177|0,((h^h>>>16)>>>0)/4294967295
}
function bo(t,n){
  let h=Math.floor(t),i=Math.floor(n),p=t-h,P=n-i,B=p*p*(3-2*p),S=P*P*(3-2*P),R=fo(h,i),G=fo(h+1,i),L=fo(h,i+1),C=fo(h+1,i+1);
  return R+(G-R)*B+(L-R)*S+(R-G-L+C)*B*S
}
function mo(t,n){
  return bo(t/260,n/260)*.6+bo(t/90+7,n/90+3)*.3+bo(t/30+1,n/30+9)*.1
}
function Mo(t,n,h,i){
  let p=Math.max(h.x0-t,0,t-h.x1),P=Math.max(h.z0-n,0,n-h.z1);
  return 1-Lt(0,i,Math.hypot(p,P))
}
function jo(t,n){
  let h=mo(t,n),i=uo(t,n),p=6+(h-.5)*22,P=7+8*Math.sin(t*.0105+n*.0042)*Math.cos(n*.0083-t*.002)+(h-.5)*10;
  p+=(P-p)*i.h;
  let B=Lt(-300,-520,n)*(1-Lt(Gt,Gt+300,jt(t,n)));
  p+=(10+(h-.5)*12-p)*B*.8;
  let S=Mo(t,n,U,140);
  if(S>0){
    let L=U.h,C=Math.abs(t-qt(n));
    n>U.z0-60&&n<U.z1+60&&(L-=6*(1-Lt(16,30,C))),p+=(L-p)*S
  }
  let R=jt(t,n);
  p+=(ho-p)*(1-Lt(ft+8,ft+130,R));
  {
    let L=Math.hypot(t-190,n+1490);
    L<70&&(p=Math.max(p,ho+46*(1-Lt(48,70,L))))
  }
  if(p+=(8-p)*(1-Lt(xt+40,xt+180,Math.hypot(t-oo[0],n-oo[1]))),n>240){
    let L=Math.abs(t);
    if(L<190){
      let C=(1-Lt(40,190,L))*Lt(240,520,n)*Lt(60,150,Math.abs(n-Dt));
      p+=C*(70+h*40)
    }
    
  }
  p+=(7-p)*(1-Lt(70,160,Math.hypot(t-xo[0],n-xo[1])));
  let G=Math.max(Math.abs(t),Math.abs(n));
  p+=Lt(Y-330,Y-40,G)*(170+h*120);
  {
    let L=Nt(t,n);
    p+=(po-p)*(1-Lt(Rt,Rt+90,L))
  }
  p+=(NW.h-p)*Mo(t,n,NW,110);
  {
    let L=Math.hypot(t-PV[0],n-PV[1]);
    L<PV[2]+10&&(p-=2.4*(1-Lt(PV[2]-14,PV[2]+4,L)))
  }
  {
    let L=Math.hypot(t-ML.x,n-ML.z);
    L<ML.r+260&&(p+=(9.4-p)*(1-Lt(ML.r+40,ML.r+240,L)),p-=5.6*(1-Lt(ML.r-40,ML.r+12,L)))
  }
  {
    let L=Math.hypot(t-KW.x,n-KW.z);
    L<KW.r+100&&(p+=(bo(t/70+3,n/70+5)-.5)*9*(1-Lt(KW.r-60,KW.r+100,L)))
  }
  return p
}
var Wt=12.5,_t=Math.round(Y*2/Wt)+1;
function Bo(){
  let t=new Float32Array(_t*_t);
  for(let n=0;n<_t;n++)for(let h=0;h<_t;h++)t[n*_t+h]=jo(-Y+h*Wt,-Y+n*Wt);
  return t
}
function _o(t,n,h){
  let i=(n+Y)/Wt,p=(h+Y)/Wt;
  i=Math.max(0,Math.min(_t-1.001,i)),p=Math.max(0,Math.min(_t-1.001,p));
  let P=Math.floor(i),B=Math.floor(p),S=i-P,R=p-B,G=t[B*_t+P],L=t[B*_t+P+1],C=t[(B+1)*_t+P],g=t[(B+1)*_t+P+1];
  return S+R<1?G+(L-G)*S+(C-G)*R:g+(C-g)*(1-S)+(L-g)*(1-R)
}
function wo(t){
  if(!t)return null;
  (!t.bw||typeof t.bw!="object")&&(t.bw={
    v:1
  });
  let n=t.bw;
  return(!n.seen||typeof n.seen!="object")&&(n.seen={
    
  }),n.pos&&!(isFinite(n.pos.x)&&isFinite(n.pos.z)&&Math.abs(n.pos.x)<Y-60&&Math.abs(n.pos.z)<Y-60)&&(n.pos=null),n
}
function To(t){
  let n=wo(t);
  return n&&n.pos?{
    x:n.pos.x,z:n.pos.z,yaw:isFinite(n.pos.yaw)?n.pos.yaw:Math.PI
  }
  :{
    x:io.crossroads[0],z:io.crossroads[1],yaw:0
  }
  
}
function yo(t,n,h,i){
  let p=wo(t);
  p&&Math.abs(n)<Y-60&&Math.abs(h)<Y-60&&(p.pos={
    x:Math.round(n*10)/10,z:Math.round(h*10)/10,yaw:Math.round(i*100)/100
  })
}
function Io(t,n){
  let h=wo(t);
  return!h||h.seen[n]?!1:(h.seen[n]=1,!0)
}
var LZG=null;
var co=class{
  constructor(){
    this.b=new Map,this.cols=[],this.hash=new Map,this.foot=[]
  }
  bucket(n,h,i){
    if(this.lite&&this.layer==="d"&&!i)return Sink;
    let p=i||(this.layer||"")+Math.floor(n/400)+","+Math.floor(h/400),P=this.b.get(p);
    return P||this.b.set(p,P={
      p:[],c:[],x:0,z:0,n:0
    }),P.x+=n,P.z+=h,P.n++,P
  }
  tris(n,h,i){
    for(let p of h)n.p.push(p[0],p[1],p[2]),n.c.push(i[0],i[1],i[2])
  }
  quad(n,h,i,p,P,B){
    this.tris(n,[h,i,p,h,p,P],B)
  }
  box(n,h,i,p,P,B,S,R=0,G){
    let L=this.bucket(n,i,G),C=Xt(S),g=Math.cos(R),Z=Math.sin(R),q=p/2,Q=B/2,X=(rt,e,c)=>[n+rt*g+c*Z,e,i-rt*Z+c*g],ot=h+P,V=[X(-q,h,-Q),X(q,h,-Q),X(q,h,Q),X(-q,h,Q),X(-q,ot,-Q),X(q,ot,-Q),X(q,ot,Q),X(-q,ot,Q)],st=rt=>[C[0]*rt,C[1]*rt,C[2]*rt];
    return this.quad(L,V[4],V[7],V[6],V[5],C),this.quad(L,V[3],V[2],V[6],V[7],st(.92)),this.quad(L,V[1],V[0],V[4],V[5],st(.92)),this.quad(L,V[2],V[1],V[5],V[6],st(.84)),this.quad(L,V[0],V[3],V[7],V[4],st(.84)),this
  }
  gable(n,h,i,p,P,B,S,R=0,G){
    let L=this.bucket(n,i,G),C=Xt(S),g=Math.cos(R),Z=Math.sin(R),q=p/2,Q=B/2,X=(x,M,f)=>[n+x*g+f*Z,M,i-x*Z+f*g],ot=h+P,V=X(-q,h,-Q),st=X(q,h,-Q),rt=X(q,h,Q),e=X(-q,h,Q),c=X(-q,ot,0),o=X(q,ot,0),a=[C[0]*.8,C[1]*.8,C[2]*.8];
    return this.quad(L,e,rt,o,c,C),this.quad(L,st,V,c,o,a),this.tris(L,[V,e,c,rt,st,o],a),this
  }
  hip(n,h,i,p,P,B,S,R=0,G){
    let L=this.bucket(n,i,G),C=Xt(S),g=Math.cos(R),Z=Math.sin(R),q=p/2,Q=B/2,X=Math.max(0,q-Q),ot=(f,u,r)=>[n+f*g+r*Z,u,i-f*Z+r*g],V=h+P,st=ot(-q,h,-Q),rt=ot(q,h,-Q),e=ot(q,h,Q),c=ot(-q,h,Q),o=ot(-X,V,0),a=ot(X,V,0),x=[C[0]*.78,C[1]*.78,C[2]*.78],M=[C[0]*.9,C[1]*.9,C[2]*.9];
    return this.quad(L,c,e,a,o,C),this.quad(L,rt,st,o,a,x),this.tris(L,[st,c,o,e,rt,a],M),this
  }
  cyl(n,h,i,p,P,B,S,R=8,G=!0,L){
    let C=this.bucket(n,i,L),g=Xt(S),Z=h+B;
    for(let q=0;q<R;q++){
      let Q=q/R*Math.PI*2,X=(q+1)/R*Math.PI*2,ot=.82+.18*Math.cos((Q+X)/2-.8),V=[g[0]*ot,g[1]*ot,g[2]*ot],st=[n+Math.cos(Q)*p,h,i+Math.sin(Q)*p],rt=[n+Math.cos(X)*p,h,i+Math.sin(X)*p],e=[n+Math.cos(Q)*P,Z,i+Math.sin(Q)*P],c=[n+Math.cos(X)*P,Z,i+Math.sin(X)*P];
      this.tris(C,[st,c,rt,st,e,c],V),G&&P>0&&this.tris(C,[[n,Z,i],c,e],g)
    }
    return this
  }
  spike(n,h,i,p,P){
    let B=this.bucket(n[0],n[2],P),S=Xt(p),R=h[0]-n[0],G=h[1]-n[1],L=h[2]-n[2],C=Math.hypot(R,G,L)||1,g=-L,Z=0,q=R,Q=Math.hypot(g,q);
    Q<.001&&(g=1,q=0,Q=1),g/=Q,q/=Q;
    let X=(G*q-L*Z)/C,ot=(L*g-R*q)/C,V=(R*Z-G*g)/C;
    for(let st=0;st<5;st++){
      let rt=st/5*Math.PI*2,e=(st+1)/5*Math.PI*2,c=.78+.22*Math.cos(rt),o=a=>[n[0]+(g*Math.cos(a)+X*Math.sin(a))*i,n[1]+(Z*Math.cos(a)+ot*Math.sin(a))*i,n[2]+(q*Math.cos(a)+V*Math.sin(a))*i];
      this.tris(B,[o(rt),h,o(e)],[S[0]*c,S[1]*c,S[2]*c])
    }
    return this
  }
  dome(n,h,i,p,P,B=Math.PI/2,S=24,R=10,G){
    let L=this.bucket(n,i,G),C=Xt(P),g=(Z,q)=>[n+Math.sin(Z)*Math.cos(q)*p,h+Math.cos(Z)*p,i+Math.sin(Z)*Math.sin(q)*p];
    for(let Z=0;Z<R;Z++){
      let q=Z/R*B,Q=(Z+1)/R*B;
      for(let X=0;X<S;X++){
        let ot=X/S*Math.PI*2,V=(X+1)/S*Math.PI*2,st=.8+.2*Math.cos(q)+.06*Math.cos(ot-.8),rt=[Math.min(1,C[0]*st),Math.min(1,C[1]*st),Math.min(1,C[2]*st)];
        this.quad(L,g(q,ot),g(q,V),g(Q,V),g(Q,ot),rt)
      }
      
    }
    return this
  }
  ribbon(n,h,i,p,P=.06,B){
    let S=Xt(i);
    for(let R=0;R<n.length-1;R++){
      let[G,L]=n[R],[C,g]=n[R+1],Z=C-G,q=g-L,Q=Math.hypot(Z,q)||1,X=-q/Q*h/2,ot=Z/Q*h/2,V=this.bucket((G+C)/2,(L+g)/2,B),st=(rt,e)=>[rt,p(rt,e)+P,e];
      this.quad(V,st(G+X,L+ot),st(C+X,g+ot),st(C-X,g-ot),st(G-X,L-ot),S)
    }
    return this
  }
  colBox(n,h,i,p,P,B,S,R){
    let G={
      t:0,x:n,z:h,hx:i,hz:p,cr:Math.cos(P),sr:Math.sin(P),y0:B,y1:S,R:Math.hypot(i,p)
    };
    return this.addCol(G),R&&this.foot.push([n,h,i,p,P,R]),G
  }
  colCirc(n,h,i,p,P,B){
    let S={
      t:1,x:n,z:h,rad:i,y0:p,y1:P,R:i
    };
    return this.addCol(S),B&&this.foot.push([n,h,i,-1,0,B]),S
  }
  addCol(n){
    this.cols.push(n);
    let h=Math.floor((n.x-n.R)/50),i=Math.floor((n.x+n.R)/50),p=Math.floor((n.z-n.R)/50),P=Math.floor((n.z+n.R)/50);
    for(let B=h;B<=i;B++)for(let S=p;S<=P;S++){
      let R=B*4096+S,G=this.hash.get(R);
      G||this.hash.set(R,G=[]),G.push(n)
    }
    
  }
  near(n,h){
    return this.hash.get(Math.floor(n/50)*4096+Math.floor(h/50))||Uo
  }
  
},Uo=[],Sink={p:{push(){}},c:{push(){}},x:0,z:0,n:1};
function ko(t,n,h,i=0){
  let p=n-t.x,P=h-t.z,B=p*t.cr-P*t.sr,S=p*t.sr+P*t.cr;
  return Math.abs(B)<t.hx+i&&Math.abs(S)<t.hz+i
}
function Ao(t,n,h,i){
  if(t.t===1){
    let L=n-t.x,C=h-t.z,g=Math.hypot(L,C),Z=t.rad+i;
    if(g>=Z)return null;
    let q=g>1e-4?Z/g:0;
    return g>1e-4?[t.x+L*q,t.z+C*q]:[t.x+Z,t.z]
  }
  let p=n-t.x,P=h-t.z,B=p*t.cr-P*t.sr,S=p*t.sr+P*t.cr,R=t.hx+i-Math.abs(B),G=t.hz+i-Math.abs(S);
  return R<=0||G<=0?null:(R<G?B=Math.sign(B||1)*(t.hx+i):S=Math.sign(S||1)*(t.hz+i),[t.x+B*t.cr+S*t.sr,t.z-B*t.sr+S*t.cr])
}
var Wo=new Map;
function Xt(t){
  let n=Wo.get(t);
  return n||(n=[(t>>16&255)/255,(t>>8&255)/255,(t&255)/255],Wo.set(t,n)),n
}
function Eo(t){
  let n=t>>>0||1;
  return()=>(n^=n<<13,n^=n>>>17,n^=n<<5,(n>>>0)/4294967296)
}
var A={
  white:15987178,cap:3291728,slate:3817810,wood:8018490,dwood:4862756,straw:12756072,stone:14275782,pink:15902659,pine:4156218,pine2:5209408,trunk:5914672,asph:3882307,dash:15262932,concrete:11118497,quartz:15199733,quartz2:13490664,qstone:14673388,qblue:9418984,dirt:10191192
},Ro=[15722194,14279914,15782594,15263976,14209208,13228228,15917744],Oo=[3951206,8010547,5593182,3103570,7031354];
function Ho(t,n,h){
  let i=Eo(20261112),p=(e,c=8,o=A.dirt)=>{
    let a=[];
    for(let x=0;x<e.length-1;x++){
      let[M,f]=e[x],[u,r]=e[x+1],b=Math.max(1,Math.ceil(Math.hypot(u-M,r-f)/10));
      for(let s=0;s<b;s++)a.push([M+(u-M)*s/b,f+(r-f)*s/b])
    }
    a.push(e[e.length-1]),t.ribbon(a,c,o,n,.12),ROADS.push(e.map(q=>[q[0],q[1]]))
  },P=[[[0,Mt[1]+ft+4],[0,20]],[[0,100],[300,320],[U.x0,560]],[[0,100],[-300,330],[-620,620],[-900,860]],[[U.x0,Dt],[190,Dt],[-190,Dt],[-520,1120],[-900,1050]],[[-ft-4,Mt[1]],[-Gt,Mt[1]],[-1300,-1400],[-1420,-1500]]];
  for(let e of P)p(e);
  let B=[];
  for(let e=0;e<8;e++){
    let c=e/8*Math.PI*2;
    if(Math.sin(c)>.6){
      B.push(null);
      continue
    }
    let o=[];
    for(let a=ft+6;a<=Gt;a+=12){
      let x=Mt[0]+Math.cos(c)*a,M=Mt[1]+Math.sin(c)*a;
      if(Math.abs(x)>Y-340||Math.abs(M)>Y-340||inNW(x,M,30))break;
      o.push([x,M])
    }
    B.push(c),o.length>1&&p(o,9)
  }
  let S=(e,c,o=1)=>{
    let a=n(e,c);
    t.cyl(e,a-.5,c,.45*o,.35*o,3.5*o,A.trunk,4,!1),t.cyl(e,a+2.4*o,c,3.2*o,0,6*o,i()<.5?A.pine:A.pine2,6,!1),t.cyl(e,a+5.6*o,c,2.3*o,0,4.6*o,A.pine2,6,!1),t.colCirc(e,c,.6*o,a-1,a+12*o)
  },R=(e,c,o=1)=>{
    let a=n(e,c);
    t.cyl(e,a-.3,c,.4*o,.3*o,3.6*o,A.dwood,5,!1),t.dome(e,a+2.6*o,c,3.1*o,i()<.5?A.pink:16170962,2.2,7,4),t.colCirc(e,c,.5*o,a-1,a+7*o)
  },G=(e,c,o=1)=>{
    let a=n(e,c),x=(7+i()*7)*o,M=[e+(i()-.5)*1.5*o,a+x,c+(i()-.5)*1.5*o];
    t.spike([e,a-.5,c],M,.55*o,A.quartz);
    let f=3+Math.floor(i()*3);
    for(let u=0;u<f;u++){
      let r=i()*6.28,b=.45+i()*.45,s=[e+(M[0]-e)*b,a+x*b,c+(M[2]-c)*b],l=(3+i()*4)*o,y=[s[0]+Math.cos(r)*l,s[1]+l*(.4+i()*.6),s[2]+Math.sin(r)*l];
      t.spike(s,y,.28*o,u%2?A.quartz2:A.quartz),t.spike(y,[y[0]+Math.cos(r)*1.2*o,y[1]+1.6*o,y[2]+Math.sin(r)*1.2*o],.32*o,16251903)
    }
    t.colCirc(e,c,.7*o,a-1,a+x)
  },[L,C]=Mt,g=ho;
  {
    let c=[0,Math.PI/2,Math.PI,-Math.PI/2];
    for(let o=0;o<128;o++){
      let a=(o+.5)/128*Math.PI*2;
      if(c.some(r=>Math.abs(Math.atan2(Math.sin(a-r),Math.cos(a-r)))<.035))continue;
      let x=L+Math.cos(a)*ft,M=C+Math.sin(a)*ft,f=-a-Math.PI/2,u=2*Math.PI*ft/128+.6;
      t.box(x,g-6,M,u,46,6,A.white,f).box(x,g+40,M,u+.2,1.6,8,A.cap,f),t.colBox(x,M,u/2,3,f,g-8,g+42,1)
    }
    c.forEach((o,a)=>{
      let x=L+Math.cos(o)*ft,M=C+Math.sin(o)*ft,f=-o-Math.PI/2;for(let u of[-1,1]){
        let r=x+Math.cos(f)*17*u,b=M-Math.sin(f)*17*u;t.box(r,g-4,b,6,52,9,15328730,f,"L"),t.colBox(r,b,3,4.5,f,g-6,g+48,1)
      }t.box(x,g+34,M,40,6,10,A.dwood,f,"L").hip(x,g+40,M,46,7,16,A.slate,f,"L"),h(["East Gate · Dawn","South Gate · Lotus","West Gate · Dusk","North Gate · Crown"][a]+" · Hakuren Citadel",x,g+52,M,"#f2efe6")
    })
  }
  for(let e=0;e<16;e++){
    let c=(e+.5)/16*Math.PI*2;
    if([0,Math.PI/2,Math.PI,-Math.PI/2].some(M=>Math.abs(Math.atan2(Math.sin(c-M),Math.cos(c-M)))<.2))continue;
    let o=L+Math.cos(c)*(ft-13),a=C+Math.sin(c)*(ft-13),x=-c-Math.PI/2;
    t.box(o,g-2,a,12,42,12,15328730,x).box(o,g+40,a,16,1.2,16,A.dwood,x).box(o,g+41.2,a,14,4.2,14,15987178,x).box(o,g+42.4,a,14.2,1.6,14.2,2764602,x).hip(o,g+45.4,a,19,6,19,A.slate,x);
    for(let M=0;M<3;M++)t.box(o,g+8+M*11,a,12.3,1.1,12.3,A.cap,x);
    t.colBox(o,a,6,6,x,g-3,g+51)
  }
  let Z=(e,c,o,a)=>{
    let x=[],M=Math.ceil(Math.hypot(o-e,a-c)/12);
    for(let f=0;f<=M;f++)x.push([e+(o-e)*f/M,c+(a-c)*f/M]);
    t.ribbon(x,22,15130573,n,.08)
  };
  Z(L,C-ft,L,C+ft),Z(L-ft,C,L+ft,C),t.cyl(L,g-1,C,100,100,1.15,13617334,40),t.box(L,g,C,64,6,64,15196886,0,"L").box(L,g+6,C,50,4,50,A.cap,0,"L"),t.colBox(L,C,32,32,0,g-2,g+6.05,1),t.cyl(L,g+6,C,16,12,40,A.white,12,!0,"L").cyl(L,g+46,C,13.5,13.5,3,A.cap,12,!0,"L").cyl(L,g+49,C,11,8,92,A.white,12,!0,"L").cyl(L,g+141,C,10,10,3,A.cap,12,!0,"L").cyl(L,g+144,C,8.5,0,26,15262938,12,!1,"L"),t.colCirc(L,C,16.5,g,g+170);
  for(let[e,c]of[[-48,0],[48,0],[0,-48],[0,48]])t.cyl(L+e,g,C+c,2,2,14,15328730,8).box(L+e,g+14,C+c,6,1.2,6,A.cap),t.colCirc(L+e,C+c,2.2,g-1,g+16);
  h("Spire of First Light",L,g+70,C+18,"#f2efe6");
  {
    let e=mt.ss_sokyoku.x,c=mt.ss_sokyoku.z,o=n(e,c);
    for(let a of[-1,1])t.box(e+16*a,o-1,c,4.5,58,4.5,3811872,0,"L"),t.colBox(e+16*a,c,2.3,2.3,0,o-2,o+58,1);
    t.box(e,o+50,c,42,4,5,3811872,0,"L").box(e,o+38,c,34,2.5,3.5,6965808,0,"L"),h("Execution Hill",e,o+64,c,"#f2efe6")
  }
  let q=["1st","2nd","3rd","4th","5th","6th","7th","8th","9th","10th","11th","12th","13th"],Q=[];
  for(let e=0;e<13;e++){
    let c=-Math.PI/2+(e+.5)/13*Math.PI*2;
    Q.push([L+Math.cos(c)*330,C+Math.sin(c)*330])
  }
  let X=["ss_training","ss_academy","ss_prison"].map(e=>mt[e]),ot=(e,c,o,a,x,M)=>{
    let f=g,u=3.2,r=1,b=Math.abs(e-L)>Math.abs(c-C)?e>L?"w":"e":c>C?"n":"s",s=(T,I,H,$,w)=>{
      if(w===b){
        let z=H>$,W=(z?H:$)/2-4;
        for(let j of[-1,1]){
          let ct=z?j*(W/2+4):0,wt=z?0:j*(W/2+4);
          t.box(T+ct,f-1,I+wt,z?W:r,u+1,z?r:W,A.white).box(T+ct,f+u,I+wt,z?W+.4:r+.8,.5,z?r+.8:W+.4,A.cap),t.colBox(T+ct,I+wt,(z?W:r)/2,(z?r:W)/2,0,f-2,f+u+.5)
        }
        return
      }
      t.box(T,f-1,I,H,u+1,$,A.white).box(T,f+u,I,H+.8,.5,$+.8,A.cap),t.colBox(T,I,H/2,$/2,0,f-2,f+u+.5)
    };
    s(e,c-a/2,o,r,"n"),s(e,c+a/2,o,r,"s"),s(e-o/2,c,r,a,"w"),s(e+o/2,c,r,a,"e");
    let l=o*(x?.62:.5),y=a*(x?.42:.36),O=x?9:6.5,k=i()<.5?A.white:15525590;
    if(t.box(e,f-.5,c,l,O+.5,y,k).box(e,f+O,c,l+3,.5,y+3,A.dwood).hip(e,f+O+.5,c,l+3.4,x?5:4,y+3.4,A.slate),x&&t.box(e,f+O+2.6,c,l*.7,3,y*.6,k).hip(e,f+O+5.6,c,l*.7+2.4,3.6,y*.6+2.4,A.slate),t.colBox(e,c,l/2,y/2,0,f-1,f+O+6,1),!x&&i()<.7){
      let T=(i()<.5?-1:1)*o*.3,I=a*.3;
      t.box(e+T,f-.5,c+I,9,4.5,6,k).hip(e+T,f+4,c+I,11,2.6,8,A.slate),t.colBox(e+T,c+I,4.5,3,0,f-1,f+7)
    }
    x&&(t.cyl(e+o/2-4,f,c+a/2-4,.25,.25,12,2763306,4,!1),h(M,e,f+O+13,c,"#ffffff"))
  },V=[10103595,2040880,10134448,5221994,13658666,6965914,9071162,14846640,3824266,8376552,12623936,5913210,3112863],st=(e,c,o)=>{
    let a=g,x=V[e],M=54,f=54,u=Math.abs(c-L)>Math.abs(o-C)?c>L?"w":"e":o>C?"n":"s",r={
      n:[0,-1],s:[0,1],w:[-1,0],e:[1,0]
    }
    [u],b=[-r[1],r[0]],s=Math.atan2(r[0],r[1]),l=(w,z)=>[c+r[0]*w+b[0]*z,o+r[1]*w+b[1]*z];
    {
      let[w,z]=l(f/2,0);
      for(let ct of[-1,1]){
        let[wt,gt]=l(f/2,ct*4.6);
        t.box(wt,a-1,gt,1.4,7.2,1.4,A.dwood),t.colBox(wt,gt,.7,.7,0,a-1,a+6);
        let[St,Pt]=l(f/2+2.2,ct*6);
        t.cyl(St,a-.5,Pt,.18,.18,2.4,2763306,4,!1).box(St,a+1.9,Pt,.9,1.1,.9,x)
      }
      t.box(w,a+6.2,z,11.5,.9,1.6,A.dwood,s).hip(w,a+7.1,z,13,2.2,4.4,A.slate,s).box(w,a+4.4,z,4.4,1.4,.3,x,s);
      let[W,j]=l(f/2+.25,0);
      t.box(W,a+4.7,j,2.4,.8,.12,16052712,s)
    }
    for(let w of[-1,1]){
      let[z,W]=l(f/2-3,w*(M/2-3));
      t.cyl(z,a-.5,W,.16,.16,11,2763306,4,!1);
      let[j,ct]=l(f/2-3,w*(M/2-3)-w*1.1);
      t.box(j,a+6.2,ct,.12,4.4,2,x,s+Math.PI/2)
    }
    t.box(c,a+9+5.6+3.6-.25,o,10.4,.55,.7,x,0);
    {
      let[w,z]=l(f/2,0),[W,j]=l(11.5,0);
      t.ribbon([[w,z],[W,j]],4,14209212,n,.1);
      for(let ct of[-1,1])for(let wt of[.3,.7]){
        let[gt,St]=l(11.5+(f/2-11.5)*wt,ct*3.2);
        t.box(gt,a-.4,St,.5,1.2,.5,12104356).box(gt,a+.8,St,.8,.7,.8,16181184)
      }
      
    }
    let y=(w,z)=>l(-19+w,z),O=(w,z,W,j,ct)=>{
      let[wt,gt]=y(w,z),St=j,Pt=a-.5;
      for(let Et=0;Et<W;Et++)t.box(wt,Pt,gt,St,4.2,St,Et?15525590:A.white).hip(wt,Pt+4.2,gt,St+3,1.8,St+3,ct||A.slate),Pt+=5.6,St*=.8;
      t.cyl(wt,Pt,gt,.3,0,4,13215050,6,!1),t.colBox(wt,gt,j/2,j/2,0,a-1,Pt+2)
    },k=(w,z,W)=>{
      let[j,ct]=y(w,z);
      t.box(j,a-.4,ct,7,.8,7,12104356).box(j,a+.4,ct,5,3.6,5,15525590).hip(j,a+4,ct,7.4,2.4,7.4,W),t.colBox(j,ct,3.5,3.5,0,a-1,a+6)
    },T=(w,z,W)=>{
      let[j,ct]=y(w,z);
      t.cyl(j,a-.55,ct,W+.8,W+.8,.5,12104356,16).cyl(j,a-.45,ct,W,W,.52,4161454,16),t.colCirc(j,ct,W,a-1,a+.2)
    },I=(w,z)=>{
      let[W,j]=y(w,z);
      R(W,j,.8)
    },H=(w,z,W)=>{
      let[j,ct]=y(w,z);
      t.cyl(j,a-.5,ct,2.6,2.6,W,12172484,10).cyl(j,a+W-.5,ct,2.6,0,1.6,6975096,10),t.colCirc(j,ct,2.7,a-1,a+W+1)
    },$=(w,z,W,j)=>{
      let[ct,wt]=y(w,z);
      t.cyl(ct,a-.58,wt,W,W,.6,10191192,18);
      for(let gt=0;gt<j;gt++){
        let St=gt/j*6.28;
        t.cyl(ct+Math.cos(St)*W,a-.5,wt+Math.sin(St)*W,.22,.22,1.8,A.dwood,4,!1)
      }
      
    };
    switch(e){
      case 0:O(-1,0,5,9,5906978),I(0,16),I(0,-16);
      break;
      case 1:for(let w=-2;w<=2;w++){
        let[z,W]=y(0,w*8);
        t.box(z,a-.5,W,5,5,6,2764602).hip(z,a+4.5,W,6.6,2,7.6,1382431),t.colBox(z,W,2.5,3,0,a-1,a+6.5)
      }
      break;
      case 2:k(0,-9,6976128),k(0,9,6976128),I(0,0);
      break;
      case 3:{
        let[w,z]=y(0,0);
        t.box(w,a-.5,z,26,6,10,16250866,s+Math.PI/2).hip(w,a+5.5,z,28.4,2.6,12.4,4165466,s+Math.PI/2),t.box(w,a+2.8,z,1,3,10.2,5221994,s+Math.PI/2),t.colBox(w,z,13,5,s+Math.PI/2,a-1,a+8,1),h("Relief Station",w,a+12,z,"#bff0cc");
        break
      }
      case 4:I(0,-14),I(-2,-5),I(-2,5),I(0,14),k(2,0,10506271);
      break;
      case 5:T(0,-6,6.5);
      {
        let[w,z]=y(0,-6);
        t.box(w,a+.2,z,1.6,.4,14,11546672,s)
      }
      k(0,12,4863088);
      break;
      case 6:{
        let[w,z]=y(0,0);
        t.box(w,a-.5,z,6,9,6,A.dwood).hip(w,a+8.5,z,8.6,3,8.6,5914656),t.cyl(w,a+5.2,z,1.4,1.8,2.4,11569722,10),t.colBox(w,z,3,3,0,a-1,a+12)
      }
      I(0,14),I(0,-14);
      break;
      case 7:for(let w=0;w<9;w++){
        let[z,W]=y((w%3-1)*4,(Math.floor(w/3)-1)*9);
        t.dome(z,a-.4,W,1.8,w%2?15902659:16175328,1.6,8,3)
      }
      k(0,16,11554938);
      break;
      case 8:{
        let[w,z]=y(0,0);
        t.box(w,a-.5,z,18,7,9,15262416,s+Math.PI/2).gable(w,a+6.5,z,19.4,3,10.4,2767450,s+Math.PI/2),t.colBox(w,z,9,4.5,s+Math.PI/2,a-1,a+10,1),h("Citadel Press",w,a+13,z,"#c8d8ff");
        break
      }
      case 9:for(let w=0;w<7;w++){
        let[z,W]=y(w%2?2:-2,-15+w*5);
        t.spike([z,a-.4,W],[z,a+2+w%3,W],1.1,12576501)
      }
      T(0,0,3);
      break;
      case 10:$(0,0,11,22),h("Sparring Ring",y(0,0)[0],a+6,y(0,0)[1],"#ffe6a0");
      break;
      case 11:H(-2,-12,12),H(-2,-4,16),H(-2,4,10);
      {
        let[w,z]=y(2,12);
        t.box(w,a-.5,z,8,8,8,9080726).cyl(w,a+7.5,z,.8,.8,14,5593182,8),t.colBox(w,z,4,4,0,a-1,a+22);
        let[W,j]=y(0,0);
        h("Research Institute",W,a+22,j,"#d8c0ff")
      }
      break;
      case 12:T(0,0,9);
      {
        let[w,z]=y(0,0);
        t.cyl(w,a-.5,z,3.4,3.4,.6,14209212,8).box(w,a,z,.4,3.4,.4,A.dwood).hip(w,a+3.3,z,6,1.8,6,2051951)
      }
      I(0,16),I(0,-16);
      break
    }
    
  },rt=[];
  for(let e=-8;e<=8;e++)for(let c=-8;c<=8;c++){
    let o=L+e*64,a=C+c*64,x=Math.hypot(o-L,a-C);
    x>ft-50||x<115||Math.abs(o-L)<40||Math.abs(a-C)<40||Math.hypot(o-mt.ss_sokyoku.x,a-mt.ss_sokyoku.z)<95||X.some(M=>Math.hypot(o-M.x,a-M.z)<40)||rt.push({
      cx:o,cz:a,div:-1
    })
  }
  for(let e=0;e<13;e++){
    let c=null,o=1e9;
    for(let a of rt){
      if(a.div>=0)continue;
      let x=Math.hypot(a.cx-Q[e][0],a.cz-Q[e][1]);
      x<o&&(o=x,c=a)
    }
    c&&(c.div=e)
  }
  for(let e of rt){
    let{
      cx:c,cz:o
    }
    =e;
    if(e.div>=0){
      ot(c,o,54,54,!0,"⚔ "+q[e.div]+" Company"),st(e.div,c,o);
      continue
    }
    ot(c+(i()-.5)*4,o+(i()-.5)*4,44+i()*8,40+i()*10,!1)
  }
  {
    let e=mt.ss_training;
    for(let a=0;a<16;a++){
      let x=a/16*6.28;
      t.cyl(e.x+Math.cos(x)*26,g-.5,e.z+Math.sin(x)*26,.35,.35,2.4,A.dwood,4,!1)
    }
    h("Kiseki Training Grounds",e.x,g+10,e.z,"#f2efe6");
    let c=mt.ss_prison;
    t.box(c.x,g-.5,c.z,14,5,10,6975096).hip(c.x,g+4.5,c.z,17,3,13,A.slate),t.colBox(c.x,c.z,7,5,0,g-1,g+8,1),h("Hollowstone Undervault",c.x,g+14,c.z,"#c8ccd8");
    let o=mt.ss_academy;
    h("Reishin Academy",o.x,g+10,o.z,"#f2efe6")
  }
  for(let e=130;e<ft-30;e+=34)for(let[c,o]of[[0,1],[0,-1],[1,0],[-1,0]])for(let a of[-1,1])R(L+c*e+o*15*a,C+o*e+c*15*a,.9+i()*.3);
  B.forEach((e,c)=>{
    if(e===null)return;let o=Math.cos(e),a=Math.sin(e);for(let u=ft+40;u<Gt-10;u+=22){
      let r=(u-ft)/(Gt-ft);for(let b of[-1,1]){
        if(i()<.2+r*.3)continue;let s=13+i()*10,l=Mt[0]+o*u-a*s*b,y=Mt[1]+a*u+o*s*b;if(Ct(l,y)!=="rukongai"||Math.abs(l)>Y-360||Math.abs(y)>Y-360)continue;let O=n(l,y),k=6+i()*3-r*1.5,T=5+i()*2,I=3-r*.6,H=-e+(i()-.5)*.2,$=[A.wood,9071174,7230008,10124117][Math.floor(i()*4)];t.box(l,O-1,y,k,I+1,T,$,H);let w=r>.6&&i()<.35;t.gable(l,O+I-(w?.6:0),y,k+1.6,2.2-r*.4,T+1.6,r>.45?A.straw:4934741,H+(w?.12:0)),t.colBox(l,y,k/2,T/2,H,O-2,O+I+2.4,1)
      }
    }let x=720,M=Mt[0]+o*x,f=Mt[1]+a*x;if(Ct(M,f)==="rukongai"){
      let u=n(M+a*6,f-o*6);t.cyl(M+a*6,u-.5,f-o*6,1.4,1.4,1.3,9079430,8).box(M+a*6,u+1,f-o*6,3,.3,.3,A.dwood);let r=["East","South-East","South","South-West","West","North-West","North","North-East"][c];h(r+" Reach · Village 1",M,u+9,f,"#ffe2b0")
    }
  });
  {
    let e=(o,a,x,M)=>{
      let f=n(o,a),u=5.5+i()*3,r=4.5+i()*2,b=2.8-M*.5,s=[A.wood,9071174,7230008,10124117][Math.floor(i()*4)];
      t.box(o,f-1,a,u,b+1,r,s,x).gable(o,f+b,a,u+1.5,2,r+1.5,M>.4?A.straw:4934741,x),t.colBox(o,a,u/2,r/2,x,f-2,f+b+2.2,1)
    },c=0;
    for(let o=0;o<40&&c<12;o++){
      let a=Math.PI*(.95+i()*1.1)+(o%2?0:Math.PI*.5)*0,x=680+i()*400,M=Mt[0]+Math.cos(a)*x,f=Mt[1]+Math.sin(a)*x;
      if(Ct(M,f)!=="rukongai"||Math.abs(M)>Y-420||Math.abs(f)>Y-420||Nt(M,f)<Rt+160)continue;
      let u=Math.atan2(f-Mt[1],M-Mt[0]);
      if(B.some(s=>s!==null&&Math.abs(Math.atan2(Math.sin(u-s),Math.cos(u-s)))*x<70))continue;
      let r=(x-ft)/(Gt-ft);
      c++;
      let b=n(M,f);
      t.cyl(M,b-.4,f,1.5,1.5,1.2,9079430,8).box(M,b+2.6,f,3.4,.3,.3,A.dwood).cyl(M-1.5,b,f,.15,.15,2.7,A.dwood,4,!1).cyl(M+1.5,b,f,.15,.15,2.7,A.dwood,4,!1),t.colCirc(M,f,1.6,b-1,b+1.2);
      for(let[s,l]of[[16,7],[28,11],[41,15]])for(let y=0;y<l;y++){
        if(i()<.15+r*.2)continue;
        let O=y/l*6.283+s;
        e(M+Math.cos(O)*s,f+Math.sin(O)*s,-O+Math.PI/2,r)
      }
      for(let s=0;s<3;s++){
        let l=i()*6.283,y=M+Math.cos(l)*75,O=f+Math.sin(l)*75;
        for(let k=-5;k<=5;k++){
          let T=-Math.sin(l)*k*3.2,I=Math.cos(l)*k*3.2;
          t.ribbon([[y+T-Math.cos(l)*18,O+I-Math.sin(l)*18],[y+T,O+I],[y+T+Math.cos(l)*18,O+I+Math.sin(l)*18]],1.8,k%2?8231486:9072200,n,.1)
        }
        
      }
      h("Outer Reach · Village "+(10+Math.round(r*60)+c),M,b+9,f,"#ffe2b0")
    }
    
  }
  {
    let[e,c]=It,o=po;
    t.cyl(e,o-1,c,200,200,1.12,13094870,36);
    let a=Math.PI/4,x=Math.cos(a),M=Math.sin(a);
    t.box(e,o,c,44,30,90,A.qstone,-a+Math.PI/2,"L").gable(e,o+30,c,48,18,94,10135736,-a+Math.PI/2,"L"),t.colBox(e,c,22,45,-a+Math.PI/2,o-1,o+48,1);
    for(let u of[-1,1]){
      let r=e+x*48-M*18*u,b=c+M*48+x*18*u;
      t.box(r,o,b,13,62,13,15133681,a,"L").cyl(r,o+62,b,9.2,0,26,10135736,4,!1,"L"),t.colBox(r,b,6.5,6.5,a,o-1,o+88,1)
    }
    for(let u=0;u<5;u++){
      let r=-Math.PI/2+u/5*Math.PI*2,b=r+4/5*Math.PI*2,s=e+x*46.5,l=c+M*46.5,y=7;
      t.spike([s+Math.cos(r)*y*-M,o+40+Math.sin(r)*y,l+Math.cos(r)*y*x],[s+Math.cos(b)*y*-M,o+40+Math.sin(b)*y,l+Math.cos(b)*y*x],.6,A.qblue,"L")
    }
    h("Hall of Silver",e+x*60,o+72,c+M*60,"#cfe6ff");
    for(let u=0;u<28;u++){
      let r=u/28*Math.PI*2,b=e+Math.cos(r)*150,s=c+Math.sin(r)*150;
      if(!(Math.abs(Math.atan2(Math.sin(r-a),Math.cos(r-a)))<.12)&&(t.cyl(b,o-.5,s,2.2,1.9,15,A.qstone,8).box(b,o+14.5,s,5.5,1.5,5.5,12897494),t.colCirc(b,s,2.3,o-1,o+16),u%2===0)){
        let l=(u+1)/28*Math.PI*2;
        t.box((b+e+Math.cos(l)*150)/2,o+16,(s+c+Math.sin(l)*150)/2,2.4,2,36,13818337,-r-Math.PI/28)
      }
      
    }
    for(let u=0;u<26;u++){
      let r=i()*6.28,b=200+i()*170,s=e+Math.cos(r)*b,l=c+Math.sin(r)*b;
      if(Nt(s,l)>Rt-20||Math.abs(s)>Y-330||Math.abs(l)>Y-330)continue;
      let y=n(s,l),O=12+i()*10,k=10+i()*8,T=7+i()*6,I=-r;
      t.box(s,y-1,l,O,T+1,k,i()<.5?A.qstone:13884387,I).box(s,y+T,l,O+1.2,1.2,k+1.2,12174287,I),i()<.4&&t.gable(s,y+T+1.2,l,O+1.2,4,k+1.2,10135736,I),t.colBox(s,l,O/2,k/2,I,y-2,y+T+3,1)
    }
    let f=mt.qc_training;
    for(let u=0;u<6;u++){
      let r=f.x+(u-2.5)*12,b=f.z-20,s=n(r,b);
      t.cyl(r,s-.5,b,.3,.3,3,A.dwood,4,!1).cyl(r,s+2.5,b,1.4,1.4,.3,15266559,12).cyl(r,s+2.8,b,.7,.7,.05,4886496,10)
    }
    h("Silverbow Archery Field",f.x,n(f.x,f.z)+10,f.z,"#cfe6ff")
  }
  {
    let e=U.h,c=70,o=10,a=(r,b,s)=>Math.abs(r-qt(b))<s,x=(r,b)=>{
      let[s,l]=r[0],[y,O]=r[1],k=Math.hypot(y-s,O-l);
      for(let T=4;T<k-4;T+=14){
        let I=T/k,H=(T+5)/k;
        t.ribbon([[s+(y-s)*I,l+(O-l)*I],[s+(y-s)*H,l+(O-l)*H]],.35,A.dash,n,.16)
      }
      
    };
    for(let r=U.z0;r<=U.z1+1;r+=c){
      let b=qt(r),s=[[U.x0,b-24],[b+24,U.x1]];
      for(let[l,y]of s)t.ribbon([[l,r],[y,r]],o,A.asph,n,.1),t.ribbon([[l,r-o/2-1.2],[y,r-o/2-1.2]],2.4,A.concrete,n,.12),t.ribbon([[l,r+o/2+1.2],[y,r+o/2+1.2]],2.4,A.concrete,n,.12),x([[l,r],[y,r]]);
      t.box(b,e-.9,r,52,1.1,13,10131600).box(b,e+.2,r-6.2,52,1.1,.4,14210768).box(b,e+.2,r+6.2,52,1.1,.4,14210768),t.colBox(b,r,26,6.5,0,e-.9,e+.25);
      for(let l of[-1,1])t.colBox(b,r+6.2*l,26,.25,0,e,e+1.3);
      t.cyl(b-12,-5,r,1.2,1.2,7.2,9078912,6).cyl(b+12,-5,r,1.2,1.2,7.2,9078912,6)
    }
    for(let r=U.x0;r<=U.x1+1;r+=c){
      let b=[],s=[];
      for(let l=U.z0;l<=U.z1;l+=10)a(r,l,40)?(s.length>1&&b.push(s),s=[]):s.push([r,l]);
      s.length>1&&b.push(s);
      for(let l of b)t.ribbon(l,o,A.asph,n,.1),x([l[0],l[l.length-1]])
    }
    for(let r of[-1,1]){
      let b=[];
      for(let s=U.z0-40;s<=U.z1+40;s+=10)b.push([qt(s)+r*33,s]);
      t.ribbon(b,7,11906456,n,.1)
    }
    for(let r=U.x0;r<=U.x1+1;r+=c)for(let b=U.z0;b<=U.z1+1;b+=c){
      if(a(r,b,36))continue;
      let s=r+7,l=b+7;
      t.cyl(s,e,l,.22,.18,9,7038560,4,!1).box(s,e+8,l,2.6,.25,.25,5920080),t.colCirc(s,l,.3,e-1,e+9)
    }
    let M=(r,b,s)=>{
      let l=9+i()*3,y=8+i()*2.5,O=i()<.8?2:1,k=O*3.1,T=Ro[Math.floor(i()*Ro.length)],I=Oo[Math.floor(i()*Oo.length)];
      t.box(r,e-.5,b,l,k+.5,y,T,s).gable(r,e+k,b,l+1.2,2.4,y+1.4,I,s);
      let H=Math.cos(s),$=Math.sin(s);
      for(let w=0;w<O;w++)for(let z of[-1,1]){
        let W=z*l*.25,j=y/2+.08;
        t.box(r+W*H+j*$,e+.9+w*3.1,b-W*$+j*H,1.8,1.3,.12,3096919,s)
      }
      t.box(r+(y/2+.1)*$,e,b+(y/2+.1)*H,1.1,2.1,.14,5913642,s),t.colBox(r,b,l/2,y/2,s,e-1,e+k+2.5,1)
    },f=(r,b,s,l,y,O)=>{
      t.box(r,e-.5,b,s,y+.5,l,O,0,y>40?"L":void 0);
      for(let k=3;k<y-2;k+=4)t.box(r,e+k,b,s+.3,1.2,l+.3,2833234,0,y>40?"L":void 0);
      t.box(r,e+y,b,s*.4,2.5,l*.4,9080726),t.colBox(r,b,s/2,l/2,0,e-1,e+y+2.5,1)
    },u=mt;
    for(let r=U.x0;r<U.x1-1;r+=c)for(let b=U.z0;b<U.z1-1;b+=c){
      let s=r+c/2,l=b+c/2,y=(c-o)/2-3.5;
      if(a(s,l,72))continue;
      let O=k=>Math.hypot(s-k.x,l-k.z);
      if(O(u.kk_school)<50&&s<u.kk_school.x){
        let k=s-6,T=l-12,I=12.6;
        t.box(k,e-.5,T,46,I,15,15525852).box(k,e+I-.5,T,46.6,.7,15.6,9080726).box(s+20,e-.5,l+4,12,I,30,15525852).box(s+20,e+I-.5,l+4,12.6,.7,30.6,9080726);
        for(let H=0;H<3;H++){
          let $=e+1.3+H*4;
          for(let w of[-1,1])t.box(k,$,T+w*7.55,43,1.8,.15,4745354);
          t.box(s+13.9,$,l+4,.15,1.8,27,4745354),t.box(k,$+2.4,T-7.6,46,.25,.2,14209732)
        }
        t.box(k-18,e-.5,T,7,I+4,7,14867920).box(k-18,e+I+3.5,T,7.6,.6,7.6,9080726);
        for(let H of[-1,1])t.box(k,e+I+.2,T+H*7.3,46,1.4,.12,10473664);
        for(let H of[-1,1])t.box(k+H*22.9,e+I+.2,T,.12,1.4,15,10473664);
        t.cyl(k,e+I-3,T+7.7,1.6,1.6,.4,16053488,14).box(k,e-.5,T+9,8,.4,3.5,9080726).box(k-3.6,e-.5,T+10.4,.4,3.4,.4,9080726).box(k+3.6,e-.5,T+10.4,.4,3.4,.4,9080726).box(k,e+2.9,T+9.2,8.4,.35,4,6975608),t.colBox(k,T,23,7.5,0,e-1,e+I+1.5,1),t.colBox(s+20,l+4,6,15,0,e-1,e+I,1),t.colBox(k-18,T,3.5,3.5,0,e-1,e+I+4.5,1),t.ribbon([[s-26,l+12],[s+8,l+12]],18,12159580,n,.12);
        for(let H=0;H<4;H++)R(s-24+H*10,l+23,.7);
        t.box(s-26,e-.5,l+25.5,1.2,2.4,1.2,14209732).box(s-26,e+1,l+26.2,3.4,.9,.15,2767450),h("Mizuhara High School",s,e+24,l-14,"#ffd9a8");
        continue
      }
      if(O(u.kk_school)<50){
        t.box(s+14,e-.5,l-8,22,9,30,14473420).cyl(s+14,e+8.5,l-8,1,1,.1,9080726,4,!1),t.gable(s+14,e+8.5,l-8,23,3.4,31,4876938,Math.PI/2),t.colBox(s+14,l-8,11,15,0,e-1,e+12,1);
        let k=[];
        for(let T=0;T<=32;T++){
          let I=T/32*6.283;
          k.push([s-10+Math.cos(I)*14,l+4+Math.sin(I)*20])
        }
        t.ribbon(k,3.2,12083274,n,.13),t.ribbon([[s-10,l-13],[s-10,l+21]],18,7315534,n,.11);
        for(let T of[-1,1])t.box(s-10,e-.5,l+4+T*15,6,2.2,.15,16053488);
        h("School Gym · Sports Field",s,e+15,l,"#ffd9a8");
        continue
      }
      if(O(u.kk_clinic)<50){
        M(s-15,l+14,0),t.box(s,e-.5,l-12,18,9.6,12,16119282).gable(s,e+9.1,l-12,19.4,2.8,13.6,3951206);
        for(let k of[1.5,5.6])t.box(s,e+k,l-5.9,15,1.6,.15,5798042);
        t.box(s,e-.5,l-5.2,5,.3,2.2,9080726).box(s,e+2.7,l-4.8,5.4,.3,3,6975608),t.box(s+7,e+7.4,l-5.8,3,1.4,.3,16777215).box(s+7,e+7.5,l-5.6,.45,1.1,.2,13774896).box(s+7,e+7.85,l-5.6,1.4,.4,.2,13774896),t.ribbon([[s+6,l+6],[s+24,l+6]],12,A.asph,n,.13);
        for(let k=0;k<4;k++)t.ribbon([[s+8+k*4.5,l+1.5],[s+8+k*4.5,l+10.5]],.25,16053488,n,.15);
        t.colBox(s,l-12,9,6,0,e-1,e+12,1),h("Hoshino Clinic",s,e+17,l-12,"#ffd9a8");
        continue
      }
      if(O(u.kk_shop)<50){
        t.box(s,e-.5,l,16,5,10,9071174).gable(s,e+4.5,l,18,3.2,12,4211274).box(s,e+2.8,l+5.4,17,.3,2.4,7047770),t.box(s,e+5.6,l+6.2,9,1.6,.25,15326400).box(s,e+5.6,l+6.35,8.2,1.1,.1,2763306);
        for(let k=-2;k<=2;k++)t.box(s+k*1.7,e+1.6,l+5.15,1.5,1.4,.08,k%2?3824266:2771578);
        t.box(s-5.5,e-.4,l+7.2,3.6,.5,1,A.dwood).box(s-5.5,e-.5,l+7.2,.3,.6,.8,A.dwood),t.box(s,e-.5,l-9,18,1.8,.4,6967352),t.ribbon([[s-9,l-6],[s+9,l-6]],8,10191192,n,.12),t.colBox(s,l,8,5,0,e-1,e+8,1),h("Odd Corner Shop",s,e+12,l,"#ffd9a8"),M(s-16,l-16,0),M(s+16,l-16,0);
        continue
      }
      if(O(u.kk_hot1)<50){
        for(let k=0;k<9;k++)S(s+(i()-.5)*50,l+(i()-.5)*50,.8);
        t.box(s,e-.4,l,3,.9,.8,A.dwood),h("Riverside Park",s,e+9,l,"#ffd9a8");
        continue
      }
      if(O(u.kk_abandoned)<50){
        for(let[k,T]of[[-14,-14],[14,-12],[-12,14],[15,15]]){
          let I=6+i()*10,H=12+i()*4;
          t.box(s+k,e-.5,l+T,H,I,10,7828332,(i()-.5)*.08).box(s+k+2,e+I-.5,l+T,H*.5,2,6,6249301,.2),t.colBox(s+k,l+T,H/2,5,0,e-1,e+I,1)
        }
        h("Abandoned Block",s,e+20,l,"#c8c0b0");
        continue
      }
      if(O(u.kk_downtown)<260){
        let k=2+Math.floor(i()*2);
        for(let T=0;T<k;T++){
          let I=16+i()*8,H=16+i()*8,$=22+i()*48*(1-O(u.kk_downtown)/300),w=(T%2?1:-1)*(y-I/2),z=(T<2?-1:1)*(y-H/2)*(k>2?1:0);
          f(s+w,l+z,I,H,$,[10465472,12106946,9083560,13157048][Math.floor(i()*4)])
        }
        continue
      }
      if(i()<.16){
        f(s,l,34,14,12+Math.floor(i()*3)*3,[15262420,14081248,15259848][Math.floor(i()*3)]);
        continue
      }
      for(let k of[-1,1])M(s-13,l+k*17,k>0?0:Math.PI),M(s+13,l+k*17,k>0?0:Math.PI);
      i()<.5&&S(s,l,.6)
    }
    t.ribbon([[U.x0-60,U.z1+26],[U.x1+80,U.z1+26]],7,9143418,n,.12);
    for(let r of[-1,1])t.ribbon([[U.x0-60,U.z1+26+r*.9],[U.x1+80,U.z1+26+r*.9]],.25,4868686,n,.22);
    h("Mizuhara Town",U.x0+10,e+14,U.z0+140,"#ffd9a8")
  }
  {
    let[e,c]=oo,o=8;
    t.cyl(e,o-4,c,xt,xt,74,16052974,48,!1,"L").cyl(e,o+69,c,xt+3,xt+3,3,14210768,48,!1,"L").dome(e,o+70,c,xt,16184559,Math.PI/2,32,10,"L"),t.colCirc(e,c,xt+1,o-10,o+400);
    for(let f=0;f<6;f++){
      let u=f/6*Math.PI*2+.3,r=e+Math.cos(u)*(xt+40),b=c+Math.sin(u)*(xt+40),s=170+f%3*50;
      t.cyl(r,o-2,b,8,6,s,15921386,8,!0,"L").cyl(r,o+s-2,b,6,0,18,14737112,8,!1,"L"),t.colCirc(r,b,8.3,o-4,o+s)
    }
    t.cyl(e,o+70+xt-4,c,10,6,60,15921386,8,!0,"L");
    {
      let f=mt.hm_lasnoches.x- -1100,u=mt.hm_lasnoches.z-900,r=Math.hypot(f,u),b=-f/r,s=-u/r,l=e+b*(xt+1.5),y=c+s*(xt+1.5),O=Math.atan2(b,s);
      t.box(l,o-2,y,46,62,3,2303534,O,"L").box(l,o+60,y,54,5,5,14210768,O,"L"),h("Moonless Spire",l+b*30,o+80,y+s*30,"#d8deff")
    }
    let a=(()=>{
      let f=mt.hm_lasnoches.x- -1100,u=mt.hm_lasnoches.z-900,r=Math.hypot(f,u);return[-f/r,-u/r]
    })();
    {
      let f=mt.hm_lasnoches.x- -1100,u=mt.hm_lasnoches.z-900,r=Math.hypot(f,u),b=-f/r,s=-u/r,l=-s,y=b,O=Math.atan2(b,s);
      for(let H=0;H<14;H++){
        let $=xt+30+H*16;
        for(let w of[-1,1]){
          let z=e+b*$+l*14*w,W=c+s*$+y*14*w,j=n(z,W);
          t.cyl(z,j-1,W,1.8,1.6,24,15921386,8).box(z,j+23,W,4.6,1.4,4.6,14210768),t.colCirc(z,W,1.9,j-2,j+24)
        }
        if(H%3===0){
          let w=e+b*$,z=c+s*$,W=n(w,z);
          t.box(w,W+24.4,z,4,1.2,32,15131612,O)
        }
        
      }
      {
        let H=[];
        for(let $=0;$<=16;$++)H.push([e+b*(xt+10+$*15),c+s*(xt+10+$*15)]);
        t.ribbon(H,16,15328988,n,.12)
      }
      let k=e+b*(xt+260),T=c+s*(xt+260),I=n(k,T);
      t.cyl(k,I-.6,T,46,46,.8,14605008,32);
      for(let H=0;H<6;H++){
        let $=H/6*6.283,w=k+Math.cos($)*38,z=T+Math.sin($)*38,W=n(w,z);
        for(let j of[-1,1])t.box(w+Math.cos($+1.57)*5*j,W-1,z+Math.sin($+1.57)*5*j,2.4,16-H%2*7,2.4,15525592),t.colCirc(w+Math.cos($+1.57)*5*j,z+Math.sin($+1.57)*5*j,1.7,W-2,W+16);
        H%2===0&&t.box(w,W+15,z,13,1.6,2.6,15525592,-$)
      }
      h("Palace Approach",k,I+26,T,"#d8deff")
    }
    for(let f=0;f<10;f++){
      let u=f/10*Math.PI*2+.95,r=e+Math.cos(u)*(xt+95),b=c+Math.sin(u)*(xt+95),s=n(r,b),l=120+(9-f)*9;
      if(Math.abs(r)>Y-60||Math.abs(b)>Y-60)continue;
      t.box(r,s-2,b,22,l,22,16052974,u).box(r,s+l-2,b,26,3,26,2303534,u).box(r,s+l+1,b,16,12,16,16052974,u).cyl(r,s+l+13,b,8,0,14,14737112,4,!1);
      for(let k=1;k<5;k++)t.box(r,s+k*l/5,b,22.4,1.2,22.4,14210768,u);
      let y=e+Math.cos(u)*(xt+42),O=c+Math.sin(u)*(xt+42);
      t.box(y,s+l*.6,O,8,2,80,15131612,-u+Math.PI/2),t.colBox(r,b,11,11,-u,s-3,s+l+30,1),h("Watchtower "+["I","II","III","IV","V","VI","VII","VIII","IX","X"][f],r,s+l+36,b,"#d8deff")
    }
    let x=(f,u)=>Ct(f,u)==="hueco"&&Math.hypot(f-e,u-c)>xt+130&&!(Math.hypot(f-(e+a[0]*(xt+260)),u-(c+a[1]*(xt+260)))<70)&&Math.abs(f)<Y-300&&Math.abs(u)<Y-300&&Math.abs(f)>230,M=0;
    for(let f=0;f<5e3&&M<760;f++){
      let u=-160-i()*2100,r=260+i()*2100;
      if(!x(u,r))continue;
      let b=mt.hm_menos;
      Math.hypot(u-b.x,r-b.z)<260||(G(u,r,.8+i()*.6),M++)
    }
    {
      let f=mt.hm_menos;
      for(let u=0;u<46;u++){
        let r=i()*6.28,b=60+i()*190,s=f.x+Math.cos(r)*b,l=f.z+Math.sin(r)*b;
        Math.abs(l)>Y-290||G(s,l,2.4+i()*1.6)
      }
      h("Glass Thorn Forest",f.x,n(f.x,f.z)+48,f.z,"#d8deff")
    }
    for(let f=0;f<14;f++){
      let u=-400-i()*1700,r=450+i()*1700;
      if(!x(u,r))continue;
      let b=n(u,r),s=i()*6.28,l=Math.cos(s),y=Math.sin(s);
      for(let O=-3;O<=3;O++){
        let k=u+l*O*5,T=r+y*O*5;
        for(let I of[-1,1])t.spike([k-y*6*I,b-1,T+l*6*I],[k-y*2*I,b+13-Math.abs(O),T+l*2*I],.7,15525592)
      }
      t.colCirc(u,r,7,b-2,b+12)
    }
    for(let f=0;f<40;f++){
      let u=-300-i()*1900,r=400+i()*1900;
      if(!x(u,r))continue;
      let b=n(u,r),s=10+i()*30;
      t.cyl(u,b-2,r,2.5+i()*2,1+i()*1.5,s,15328988,6),t.colCirc(u,r,3.5,b-2,b+s)
    }
    {
      let f=mt.hm_caves,u=n(f.x,f.z);
      t.dome(f.x,u-6,f.z,34,13617851,Math.PI/2,12,5),t.box(f.x+24,u-1,f.z-24,16,13,4,1381916,Math.PI/4),t.colCirc(f.x,f.z,32,u-8,u+30),h("Sinkhole Caves",f.x+30,u+26,f.z-30,"#d8deff")
    }
    h("The Pale Expanse",-1100,n(-1100,860)+16,860,"#d8deff")
  }
  {
    let[e,c]=xo,o=n(e,c);
    for(let M of[-1,1]){
      t.box(e+10*M,o-1,c,3.2,25,3.2,2892832,0,"L"),t.colBox(e+10*M,c,1.6,1.6,0,o-2,o+24,1),t.box(e+4.3*M,o,c,8.2,19,.5,15920866,0,"L");
      for(let f=1;f<5;f++)t.box(e+4.3*M,o+f*3.8,c,8.3,.25,.6,3812386,0,"L");
      t.box(e+8.3*M,o,c,.4,19,.6,3812386,0,"L")
    }
    t.colBox(e,c,8.6,.4,0,o-1,o+19),t.box(e,o+19,c,24,2.2,3,2892832,0,"L").box(e,o+23,c,27,1.6,3.4,2892832,0,"L").hip(e,o+24.5,c,30,4,7,A.slate,0,"L"),h("Veil Gate",e,o+33,c,"#ffffff");
    let a=(M,f,u)=>{
      let r=n(M,f);
      t.cyl(M,r-.5,f,.25,.25,3.4,A.dwood,4,!1),t.colCirc(M,f,.3,r-1,r+3.4),h(u,M,r+4.4,f,"#ffe9c0",.55)
    };
    a(-12,112,"↑ Hakuren Citadel (north)"),a(12,112,"↘ Mizuhara Town"),a(-20,125,"↙ The Pale Expanse"),a(20,125,"↖ Silverbow Enclave");
    let x=0;
    for(let M=0;M<9e3&&x<1500;M++){
      let f=(i()-.5)*2*(Y-340),u=-2060+i()*2400,r=Ct(f,u);
      if(!(r!=="crossroads"&&r!=="rukongai")&&!XCL(f,u,2)&&!(jt(f,u)<ft+30||Math.hypot(f-e,u-c)<150||Nt(f,u)<Rt+60)&&!(Math.abs(f)<16&&u>-700&&u<40)){
        if(r==="rukongai"){
          let b=Math.atan2(u-Mt[1],f-Mt[0]);
          if(B.some(s=>s!==null&&Math.abs(Math.atan2(Math.sin(b-s),Math.cos(b-s)))*jt(f,u)<40)||i()<.45)continue
        }
        r==="crossroads"&&u>260&&Math.abs(f)>150||(S(f,u,.8+i()*.7),x++)
      }
      
    }
    {
      let M=Dt-58,f=n(0,Dt);
      t.box(0,f,M,26,34,2,460300,0,"L");
      for(let u of[-1,1])t.box(13.5*u,f,M,1.4,34,2.4,8081360,0,"L");
      t.box(0,f+33.5,M,28,1.4,2.4,8081360,0,"L"),t.colBox(0,M,14,1.4,0,f-1,f+35),h("Rift Pass",0,f+42,Dt,"#c9b8ff")
    }
    
  }
  // ===== p7 expansion: the outer ring of the bigger map (noble ward, villages, forest, lake, wasteland and
  // town extensions) plus extra decoration for the existing areas. Runs inside Ho, so it shares its kit (t),
  // ground (n), label (h), rng (i), road helper (p) and tree builders (S pine, R blossom, G quartz).
  try{
    let gw=n,lab=h,rnd=i,di=Eo(77031),pick=a=>a[Math.floor(rnd()*a.length)],
    free=(x,z,r,y0=-1e9,y1=1e9)=>{
      for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)for(let c of t.near(x+dx*r,z+dz*r)){
        if(c.y1<y0||c.y0>y1)continue;
        if(c.t===1?Math.hypot(x-c.x,z-c.z)<c.rad+r:ko(c,x,z,r))return!1
      }
      return!XCL(x,z,r)
    },
    det=f=>{let o=t.layer;t.layer="d";try{f()}finally{t.layer=o}},
    // ---- props (detail layer: hidden at mid range, skipped on the lite path)
    toro=(x,z,s=1)=>det(()=>{let y=gw(x,z);t.box(x,y-.3,z,1.1*s,.5*s,1.1*s,10131600).box(x,y+.2*s,z,.42*s,1.5*s,.42*s,11250603).box(x,y+1.7*s,z,1*s,.8*s,1*s,15259824).hip(x,y+2.5*s,z,1.5*s,.7*s,1.5*s,7895160)}),
    lamp=(x,z,col=16757317)=>det(()=>{let y=gw(x,z);t.cyl(x,y-.4,z,.12,.12,3.4,A.dwood,4,!1).box(x,y+2.6,z,.9,.08,.12,A.dwood).box(x+.38,y+1.9,z,.5,.75,.5,col)}),
    banner=(x,z,col,rot=0,hgt=6)=>det(()=>{let y=gw(x,z);t.cyl(x,y-.4,z,.1,.1,hgt,2763306,4,!1).box(x+Math.cos(rot)*.6,y+hgt*.45,z-Math.sin(rot)*.6,.06,hgt*.45,1.1,col,rot+Math.PI/2)}),
    crate=(x,z,r=0)=>det(()=>{let y=gw(x,z),s=.8+di()*.5;t.box(x,y-.2,z,s,s,s,9071174,r);di()<.5&&t.box(x+.2,y+s-.2,z,s*.7,s*.7,s*.7,8018490,r+.4)}),
    barrel=(x,z)=>det(()=>{let y=gw(x,z);t.cyl(x,y-.2,z,.45,.42,1.1,7230008,6).cyl(x,y+.9,z,.44,.44,.05,3815994,6)}),
    bush=(x,z,s=1,col)=>det(()=>{let y=gw(x,z);t.dome(x,y-.4,z,1.4*s,col||pick([4156218,5209408,4885057,6000700]),1.7,6,3)}),
    rock=(x,z,s=1,col=9079434)=>det(()=>{let y=gw(x,z);t.dome(x,y-.5*s,z,1.3*s,col,1.6,6,3)}),
    bamboo=(x,z)=>det(()=>{let y=gw(x,z);for(let k=0;k<5;k++){let a=di()*6.28,r=di()*1.2;t.cyl(x+Math.cos(a)*r,y-.3,z+Math.sin(a)*r,.12,.1,6+di()*4,8236106,4,!1)}}),
    fence=(ax,az,bx,bz,col=A.wood)=>det(()=>{let L=Math.hypot(bx-ax,bz-az),k=Math.max(1,Math.round(L/2.5)),r=Math.atan2(bx-ax,bz-az)+Math.PI/2;for(let q=0;q<=k;q++){let x=ax+(bx-ax)*q/k,z=az+(bz-az)*q/k,y=gw(x,z);t.box(x,y-.3,z,.18,1.4,.18,col)}let mx=(ax+bx)/2,mz=(az+bz)/2;t.box(mx,gw(mx,mz)+.6,mz,L,.12,.1,col,r)}),
    maple=(x,z,s=1)=>{let y=gw(x,z);t.cyl(x,y-.3,z,.35*s,.25*s,3.4*s,A.dwood,5,!1).dome(x,y+2.4*s,z,2.9*s,pick([13647412,14896442,11546672,14191934]),2,7,4).dome(x+.9*s,y+3.6*s,z-.4*s,1.8*s,pick([15301700,12603697]),2,6,3),t.colCirc(x,z,.45*s,y-1,y+6*s)},
    pool=(x,z,r,y)=>{WK.cyl(x,y,z,r,r,.02,4884148,Math.max(10,Math.round(r*1.4)),!0);t.cyl(x,y-.35,z,r+.9,r+.9,.42,11316396,Math.max(10,Math.round(r*1.4)),!1)},
    walk=(pts,kind,w=4)=>{WALK.push({pts,kind,w})},
    road=(pts,w=8,col=A.dirt)=>{p(pts,w,col)},
    house=(x,z,rot,poor,big)=>{
      let y=gw(x,z),w=(big?8:5.5)+rnd()*3,d=(big?6:4.5)+rnd()*2,hh=2.6+rnd()*.8-poor*.5,col=pick([A.wood,9071174,7230008,10124117,12360331]);
      t.box(x,y-1,z,w,hh+1,d,col,rot).gable(x,y+hh,z,w+1.4,2.1-poor*.3,d+1.4,poor>.5?A.straw:pick([4934741,5921370,A.straw]),rot);
      let c=Math.cos(rot),s=Math.sin(rot),fx=x+(d/2+.05)*s,fz=z+(d/2+.05)*c;
      t.box(fx,y,fz,1.1,1.9,.12,3816746,rot);
      det(()=>{t.box(fx+c*w*.28,y+1,fz-s*w*.28,1,.7,.1,poor>.6?6973008:14209212,rot);if(!poor||rnd()<.6)t.box(x+(d/2+.9)*s,y-.2,z+(d/2+.9)*c,w*.7,.25,1.6,A.dwood,rot)});
      t.colBox(x,z,w/2,d/2,rot,y-2,y+hh+2.2,1);
      if(rnd()<.35)crate(x+(d/2+1.4)*s+c*(w/2-.6),z+(d/2+1.4)*c-s*(w/2-.6),rot);
      if(rnd()<.25)barrel(x-(d/2+1.2)*s,z-(d/2+1.2)*c);
      if(!poor&&rnd()<.3)lamp(x+(d/2+1.6)*s-c*(w/2+.6),z+(d/2+1.6)*c+s*(w/2+.6))
    },
    gateway=(x,z,rot,col=13643826,w=7,hh=5.5)=>{ // a plain two-post gate with a double lintel
      let y=gw(x,z),c=Math.cos(rot),s=Math.sin(rot);
      for(let q of[-1,1]){let px=x+c*w/2*q,pz=z-s*w/2*q;t.cyl(px,y-.5,pz,.32,.3,hh+.5,col,6),t.colCirc(px,pz,.36,y-1,y+hh)}
      t.box(x,y+hh-.2,z,w+2.4,.5,.6,col,rot).box(x,y+hh-1.4,z,w+.6,.3,.4,col,rot).box(x,y+hh+.3,z,w+3,.22,.8,2763306,rot)
    };
    // ---------- the noble ward: Gilded Terrace
    {
      let{x0,x1,z0,z1,h:g2}=NW,ac=14209212;
      let seg=(ax,az,bx,bz,gate)=>{
        let L=Math.hypot(bx-ax,bz-az),rot=Math.atan2(-(bz-az),bx-ax),k=Math.ceil(L/18),ux=(bx-ax)/L,uz=(bz-az)/L;
        for(let q=0;q<k;q++){
          let a=q*L/k,b=(q+1)*L/k,m=(a+b)/2;
          if(gate&&Math.abs(m-L/2)<10)continue;
          let ln=b-a+.3,mx=ax+ux*m,mz=az+uz*m;
          t.box(mx,g2-3,mz,ln,10,2.4,A.white,rot).box(mx,g2+7,mz,ln+.2,.8,3.2,A.cap,rot).hip(mx,g2+7.8,mz,ln+.4,1.3,4,A.slate,rot),t.colBox(mx,mz,ln/2,1.2,rot,g2-4,g2+8,1)
        }
        if(gate){
          let mx=(ax+bx)/2,mz=(az+bz)/2;
          for(let q of[-1,1]){let px=mx+ux*10*q,pz=mz+uz*10*q;t.box(px,g2-2,pz,4,13,4,15328730,rot),t.colBox(px,pz,2,2,rot,g2-3,g2+11,1)}
          t.box(mx,g2+9,mz,24,2.2,6,A.dwood,rot).hip(mx,g2+11.2,mz,27,4,9,A.slate,rot)
        }
      };
      seg(x0,z1,x1,z1,1),seg(x0,z0,x1,z0,0),seg(x0,z0,x0,z1,1),seg(x1,z0,x1,z1,1);
      lab("Gilded Terrace · South Gate",0,g2+18,z1+4,"#f4dca0");
      // avenues and lanes
      let cz=-2360;
      t.ribbon([[0,z1+8],[0,z0+80]],16,ac,gw,.1),t.ribbon([[x0+4,cz],[x1-4,cz]],12,ac,gw,.1);
      for(let lz of[-2210,-2510])t.ribbon([[x0+4,lz],[x1-4,lz]],8,13156528,gw,.1);
      walk([[0,z1-6],[0,cz],[0,z0+90]],"noble",8),walk([[x0+14,cz],[x1-14,cz]],"noble",6);
      for(let lz of[-2210,-2510])walk([[x0+14,lz],[x1-14,lz]],"noble",4);
      for(let z=z1-20;z>z0+90;z-=26)for(let q of[-1,1])toro(q*11,z,.9);
      for(let x=x0+30;x<x1-20;x+=34)if(Math.abs(x)>14)for(let q of[-1,1])toro(x,cz+q*8.5,.8);
      // estates
      let houses=["Tsukishiro","Kagurazaka","Hanabishi","Shiramine","Amagiri","Kurogane","Yorunami","Suzukake","Hoshizora","Asagiri","Kirigaya","Mikazuki","Shinonome","Takamura"],hi=0,
      crest=[12597547,2245205,6036538,13151283,4802952,14329120,7484829,10046764,2771514,13659442,5263440,9055202,15103008,3829135];
      let estate=(cx,cz2,face)=>{
        let W=186,D=112,fx=face[0],fz=face[1],lx=-fz,lz=fx,P2=(u,v)=>[cx+fx*u+lx*v,cz2+fz*u+lz*v],rot=Math.atan2(fx,fz),nm=houses[hi%houses.length],cc=crest[hi%crest.length];hi++;
        let half=fx!==0?[D/2,W/2]:[D/2,W/2];
        // perimeter wall: front (u=+D/2) with a gate, back and sides
        let wall=(u0,v0,u1,v1,gate)=>{
          let[a0,b0]=P2(u0,v0),[a1,b1]=P2(u1,v1),L=Math.hypot(a1-a0,b1-b0),ux=(a1-a0)/L,uz=(b1-b0)/L,r=Math.atan2(-uz,ux),k=Math.ceil(L/16);
          for(let q=0;q<k;q++){let a=q*L/k,b=(q+1)*L/k,m=(a+b)/2;if(gate&&Math.abs(m-L/2)<6)continue;let mx=a0+ux*m,mz=b0+uz*m,ln=b-a+.2;t.box(mx,g2-.6,mz,ln,4,1.2,15527148,r).box(mx,g2+3.4,mz,ln+.2,.35,1.9,A.slate,r),t.colBox(mx,mz,ln/2,.6,r,g2-1,g2+3.8,1)}
          if(gate){let[mx,mz]=P2((u0+u1)/2,(v0+v1)/2);for(let q of[-1,1]){let px=mx+ux*6*q,pz=mz+uz*6*q;t.box(px,g2-.5,pz,1.2,5.6,1.2,A.dwood),t.colBox(px,pz,.6,.6,0,g2-1,g2+5)}t.box(mx,g2+5,mz,14,.6,2.4,A.dwood,r).hip(mx,g2+5.6,mz,15,1.8,3.6,A.slate,r),det(()=>t.box(mx+fx*.7,g2+3.4,mz+fz*.7,2.2,2.2,.15,cc,r))}
        };
        wall(D/2,-W/2,D/2,W/2,1),wall(-D/2,-W/2,-D/2,W/2,0),wall(-D/2,-W/2,D/2,-W/2,0),wall(-D/2,W/2,D/2,W/2,0);
        // main hall at the back, two tiers
        let[hx,hz]=P2(-D/2+26,0),hw=48,hd=22;
        t.box(hx,g2-.4,hz,hw+6,1.2,hd+6,11316396,rot+Math.PI/2).box(hx,g2+.8,hz,hw,7,hd,15592941,rot+Math.PI/2).box(hx,g2+7.8,hz,hw+4,.5,hd+4,A.dwood,rot+Math.PI/2).hip(hx,g2+8.3,hz,hw+5,4.2,hd+5,A.slate,rot+Math.PI/2).box(hx,g2+11.5,hz,hw*.55,3,hd*.55,15592941,rot+Math.PI/2).hip(hx,g2+14.5,hz,hw*.55+3.5,3.4,hd*.55+3.5,A.slate,rot+Math.PI/2),t.colBox(hx,hz,hw/2+3,hd/2+3,rot+Math.PI/2,g2-1,g2+16,1);
        det(()=>{for(let q=-4;q<=4;q++){let[px,pz]=P2(-D/2+26+hd/2+2.4,q*hw/9);t.cyl(px,g2+.8,pz,.25,.25,7,A.dwood,5,!1)}});
        // side hall and storehouse
        {let sv=(rnd()<.5?-1:1),[sx,sz]=P2(-6,sv*(W/2-22));t.box(sx,g2-.4,sz,16,5.2,12,15000804,rot).hip(sx,g2+4.8,sz,18.4,2.6,14.4,A.slate,rot),t.colBox(sx,sz,8,6,rot,g2-1,g2+7.5,1);
          let[kx,kz]=P2(14,-sv*(W/2-16));t.box(kx,g2-.4,kz,9,6,9,16053488,rot).box(kx,g2+5.6,kz,9.6,.6,9.6,2763306,rot).gable(kx,g2+6.2,kz,10.4,2.6,10.4,A.slate,rot),t.colBox(kx,kz,4.5,4.5,rot,g2-1,g2+9,1)}
        // garden: pond with a stone bridge, pines, blossoms, lanterns and stepping stones
        {let[px,pz]=P2(14,(rnd()<.5?-1:1)*22),pr=9+rnd()*4;pool(px,pz,pr,g2+.14);det(()=>t.box(px,g2+.2,pz,pr*2+3,.5,2.2,11316396,rot+Math.PI/2));
          for(let q=0;q<3;q++){let a=rnd()*6.28;S(px+Math.cos(a)*(pr+5),pz+Math.sin(a)*(pr+5),.8+rnd()*.3)}
          for(let q=0;q<3;q++){let a=rnd()*6.28;toro(px+Math.cos(a)*(pr+2.2),pz+Math.sin(a)*(pr+2.2),.8)}
          det(()=>{for(let q=0;q<6;q++){let a=di()*6.28,r=pr+1+di()*2;t.dome(px+Math.cos(a)*r,g2-.3,pz+Math.sin(a)*r,.9+di()*.6,9079434,1.6,6,3)}})}
        for(let q=0;q<4;q++){let[bx,bz]=P2(-D/2+8+rnd()*(D-16),(rnd()-.5)*(W-20));free(bx,bz,3,g2-1,g2+10)&&R(bx,bz,.75+rnd()*.3)}
        det(()=>{for(let u=D/2-4;u>-D/2+42;u-=3.4){let[sx,sz]=P2(u,(di()-.5)*.8);t.box(sx,g2-.35,sz,1.6,.45,1,12632256,rot+di())}});
        {let[gx,gz]=P2(D/2+3,0);lab("House "+nm,gx,g2+9,gz,"#f4dca0",.6,260);for(let q of[-1,1]){let[lx2,lz2]=P2(D/2+2.2,q*8.4);toro(lx2,lz2,.9)}}
        let[ex,ez]=P2(D/2+6,0),[ix,iz]=P2(D/2-30,0);walk([[ex,ez],[ix,iz]],"noble",2)
      };
      let rows=[[-2135,[0,-1]],[-2285,[0,1]],[-2435,[0,-1]],[-2585,[0,1]]];
      for(let[rz,ff]of rows)for(let cx of[-380,-150,150,380]){
        if(rz===-2585&&Math.abs(cx)<200)continue;
        let face=Math.abs(cx)<200?[cx<0?1:-1,0]:ff;
        estate(cx,rz,face)
      }
      // Moonview Pavilion on a carved pond at the north end
      {
        let px=PV[0],pz=PV[1],r=PV[2],wy=g2-.55;
        WK.cyl(px,wy,pz,r+6,r+6,.02,4884148,40,!0);
        t.cyl(px,g2-.6,pz,15,15,1.5,13618382,20).cyl(px,g2+.9,pz,13,13,.3,A.dwood,20),t.colCirc(px,pz,15,g2-2,g2+1.2);
        for(let q=0;q<8;q++){let a=q/8*6.283;t.cyl(px+Math.cos(a)*10.5,g2+1,pz+Math.sin(a)*10.5,.35,.35,7,A.dwood,5,!1)}
        t.cyl(px,g2+8,pz,14,14,.6,A.dwood,8).cyl(px,g2+8.6,pz,15.5,6,4.2,A.slate,8).cyl(px,g2+12.8,pz,6.5,6.5,2.2,15592941,8).cyl(px,g2+15,pz,8,0,4,A.slate,8).cyl(px,g2+19,pz,.3,0,3.4,13215050,6,!1),t.colCirc(px,pz,11.5,g2+8,g2+19);
        // bridge from the south
        let bz0=pz+r+8,bz1=pz+15;
        for(let z=bz1;z<bz0;z+=4){t.box(px,g2+.4,z+2,4.6,.5,4.2,A.dwood);t.colBox(px,z+2,2.3,2.1,0,g2-3,g2+.9)}
        det(()=>{for(let z=bz1;z<bz0;z+=4)for(let q of[-1,1])t.box(px+q*2.3,g2+.9,z+2,.15,1,4.1,13643826)});
        for(let q=0;q<10;q++){let a=q/10*6.283+.3;toro(px+Math.cos(a)*(r+10),pz+Math.sin(a)*(r+10),1)}
        for(let q=0;q<12;q++){let a=q/12*6.283;R(px+Math.cos(a)*(r+18),pz+Math.sin(a)*(r+18),.9+rnd()*.3)}
        lab("Moonview Pavilion",px,g2+26,pz,"#f4dca0",.75,520);
        walk([[0,cz],[px,bz0+4],[px,pz+13]],"noble",3)
      }
      lab("Gilded Terrace",0,g2+30,cz,"#f4dca0",.9,1100);
      road([[0,-1250-ft-4],[0,z1+2]],12,ac),walk([[0,-1250-ft-14],[0,z1+10]],"city",5);
      road([[x0-2,cz],[-900,-2380],[VIL[0].x+60,VIL[0].z]],8),road([[x1+2,cz],[900,-2380],[VIL[1].x-60,VIL[1].z],[1800,-2420],[VIL[4].x-50,VIL[4].z]],8)
    }
    // ---------- extra decoration in the White Citadel: slender towers around the court, lantern rows, banners
    {
      let[L2,C2]=Mt,g3=ho;
      for(let q=0;q<4;q++){let a=q/4*6.283+.785,x=L2+Math.cos(a)*78,z=C2+Math.sin(a)*78,hh=62+q%2*18;t.cyl(x,g3-1,z,4.2,3.4,hh,A.white,10,!0,"L").cyl(x,g3+hh-1,z,4.6,4.6,1.6,A.cap,10,!0,"L").cyl(x,g3+hh+.6,z,3.6,0,9,15262938,10,!1,"L"),t.colCirc(x,z,4.4,g3-2,g3+hh+8)}
      for(let r2=120;r2<ft-30;r2+=24)for(let[dx,dz]of[[0,1],[0,-1],[1,0],[-1,0]])for(let q of[-1,1]){let x=L2+dx*r2+dz*12.5*q,z=C2+dz*r2+dx*12.5*q;toro(x,z,.9)}
      for(let q=0;q<12;q++){let a=q/12*6.283,x=L2+Math.cos(a)*104,z=C2+Math.sin(a)*104;banner(x,z,q%2?12597547:2763306,-a,9)}
      lab("Court of Dawn",L2,g3+12,C2+60,"#f2efe6",.7,500),lab("Barracks Quarter",L2+330,g3+14,C2,"#f2efe6",.7,700),lab("Barracks Quarter",L2-330,g3+14,C2,"#f2efe6",.7,700);
      for(let[a0,a1]of[[[L2,C2+120],[L2,C2+ft-20]],[[L2,C2-120],[L2,C2-ft+20]],[[L2+120,C2],[L2+ft-20,C2]],[[L2-120,C2],[L2-ft+20,C2]]])walk([a0,a1],"city",8);
      let rg=[];for(let q=0;q<=40;q++){let a=q/40*6.283;rg.push([L2+Math.cos(a)*112,C2+Math.sin(a)*112])}walk(rg,"city",5)
    }
    // ---------- outer villages
    for(let v of VIL){
      let y0=gw(v.x,v.z);
      t.cyl(v.x,y0-.4,v.z,1.6,1.6,1.2,9079430,8).box(v.x,y0+2.6,v.z,3.6,.3,.3,A.dwood).cyl(v.x-1.6,y0,v.z,.15,.15,2.8,A.dwood,4,!1).cyl(v.x+1.6,y0,v.z,.15,.15,2.8,A.dwood,4,!1),t.colCirc(v.x,v.z,1.7,y0-1,y0+1.2);
      t.ribbon([[v.x-16,v.z],[v.x+16,v.z]],9,10191192,gw,.1),t.ribbon([[v.x,v.z-16],[v.x,v.z+16]],9,10191192,gw,.1);
      let sc=v.r/90,rings=[[22,Math.round(8*sc)],[36,Math.round(12*sc)],[52,Math.round(16*sc)],[70,Math.round(18*sc)]];
      for(let[rr,cnt]of rings)for(let q=0;q<cnt;q++){
        let a=q/cnt*6.283+rr*.37,x=v.x+Math.cos(a)*rr,z=v.z+Math.sin(a)*rr;
        if(Math.abs(Math.cos(a))>.97||Math.abs(Math.sin(a))>.97)continue;
        if(rnd()<.12+v.poor*.15||!free(x,z,5))continue;
        house(x,z,-a+Math.PI/2,v.poor,rr<30&&rnd()<.5)
      }
      // small shrine, gate toward the road, lanterns, laundry poles, trees and crops
      {let a=rnd()*6.28,x=v.x+Math.cos(a)*88*sc,z=v.z+Math.sin(a)*88*sc;if(free(x,z,6)){let y=gw(x,z);t.box(x,y-.5,z,5,3.4,4,A.wood,-a).gable(x,y+2.9,z,6.4,2,5.4,v.poor>.5?A.straw:4934741,-a),t.colBox(x,z,2.5,2,-a,y-1,y+5,1);gateway(x+Math.cos(a)*-7,z+Math.sin(a)*-7,-a+Math.PI/2,13643826,4.4,4)}}
      gateway(v.x,v.z+86*sc,0,v.poor>.6?7230008:13643826,7,5.2);
      for(let q=0;q<8;q++){let a=q/8*6.283+.2;lamp(v.x+Math.cos(a)*12,v.z+Math.sin(a)*12)}
      for(let q=0;q<10;q++){let a=rnd()*6.28,r2=80+rnd()*40;let x=v.x+Math.cos(a)*r2*sc,z=v.z+Math.sin(a)*r2*sc;if(free(x,z,3))(rnd()<.5?S:rnd()<.5?R:maple)(x,z,.8+rnd()*.5)}
      for(let q=0;q<14;q++){let a=rnd()*6.28,r2=(20+rnd()*55)*sc;bush(v.x+Math.cos(a)*r2,v.z+Math.sin(a)*r2,.7+di()*.5)}
      if(v.farm)for(let q=0;q<5;q++){let a=-1.2+q*.62,bx=v.x+Math.cos(a)*130,bz=v.z+Math.sin(a)*130,ca=Math.cos(a),sa=Math.sin(a);for(let k=-6;k<=6;k++){let ox=-sa*k*3.4,oz=ca*k*3.4;t.ribbon([[bx+ox-ca*22,bz+oz-sa*22],[bx+ox+ca*22,bz+oz+sa*22]],2.6,k%2?6728290:8236106,gw,.1)}det(()=>{t.box(bx,gw(bx,bz)+.2,bz,1,2.2,.3,A.straw,a)})}
      let rg=[];for(let q=0;q<=24;q++){let a=q/24*6.283;rg.push([v.x+Math.cos(a)*29*sc,v.z+Math.sin(a)*29*sc])}walk(rg,"village",3),walk([[v.x,v.z+10],[v.x,v.z+84*sc]],"village",3);
      lab(v.name,v.x,y0+11,v.z,"#ffe2b0",.75,600)
    }
    // ---------- Kagerou Woods (forest) with a shrine clearing
    {
      let{x:fx,z:fz,r:fr}=KW,path=[[-1900,-260],[-2050,-330],[-2180,-300],[-2290,-390],[fx,fz+28]],path2=[[fx,fz-28],[-2420,-560],[-2520,-700],[-2560,-820]];
      road([[0,40],[-600,-20],[-1200,-80],[-1700,-200],path[0]],9),road(path,5,9733699),road(path2,4,9733699);
      walk(path,"forest",2);
      let dP=(x,z)=>{let m=1e9;for(let pp of[path,path2])for(let k=0;k<pp.length-1;k++){let[ax,az]=pp[k],[bx,bz]=pp[k+1],vx=bx-ax,vz=bz-az,l2=vx*vx+vz*vz,u=Math.max(0,Math.min(1,((x-ax)*vx+(z-az)*vz)/l2));m=Math.min(m,Math.hypot(x-ax-vx*u,z-az-vz*u))}return m};
      let placed=0;
      for(let k=0;k<4200&&placed<820;k++){
        let a=rnd()*6.283,r2=Math.sqrt(rnd())*fr,x=fx+Math.cos(a)*r2,z=fz+Math.sin(a)*r2;
        if(Math.hypot(x-fx,z-fz)<34||dP(x,z)<7||!free(x,z,1.4))continue;
        let q=rnd();q<.58?S(x,z,1+rnd()*.7):q<.84?maple(x,z,.9+rnd()*.6):R(x,z,.8+rnd()*.5);placed++
      }
      for(let k=0;k<360;k++){let a=di()*6.283,r2=Math.sqrt(di())*fr,x=fx+Math.cos(a)*r2,z=fz+Math.sin(a)*r2;if(dP(x,z)<4)continue;di()<.7?bush(x,z,.6+di()*.7):rock(x,z,.6+di()*1.2,di()<.5?8026746:7039851)}
      for(let k=0;k<60;k++){let a=di()*6.283,r2=Math.sqrt(di())*fr,x=fx+Math.cos(a)*r2,z=fz+Math.sin(a)*r2;dP(x,z)>5&&bamboo(x,z)}
      for(let pp of[path,path2])for(let k=0;k<pp.length-1;k++){let[ax,az]=pp[k],[bx,bz]=pp[k+1];for(let u=.25;u<1;u+=.5){let x=ax+(bx-ax)*u,z=az+(bz-az)*u,nx=-(bz-az),nz=bx-ax,nl=Math.hypot(nx,nz)||1;toro(x+nx/nl*4,z+nz/nl*4,.8)}}
      {let y=gw(fx,fz);t.cyl(fx,y-.6,fz,30,30,.6,10191192,24);t.box(fx,y-.4,fz-8,10,1,8,11316396).box(fx,y+.6,fz-8,8,4.6,6,A.dwood).gable(fx,y+5.2,fz-8,10,2.8,8,4211274),t.colBox(fx,fz-8,5,4,0,y-1,y+8,1);for(let k=0;k<3;k++)gateway(fx,fz+8+k*7,0,13643826,5.4,5.2-k*.3);det(()=>{t.box(fx,y+.1,fz-3.6,2.4,1,1.2,7230008),t.box(fx,y+4.4,fz-4.9,5.6,.25,.25,15263976)});for(let q of[-1,1])toro(fx+q*6,fz+2,1);lab("Kagerou Shrine",fx,y+13,fz,"#d9f2c4",.65,320)}
      lab("Kagerou Woods",fx,gw(fx,fz)+30,fz+80,"#d9f2c4",.9,1100)
    }
    // ---------- Mirror Lake and the lakeside shrine
    {
      let{x:lx,z:lz,r:lr,w:lw}=ML;
      WK.cyl(lx,lw,lz,lr+28,lr+28,.02,4884148,48,!0);
      for(let k=0;k<70;k++){let a=k/70*6.283+di()*.05,x=lx+Math.cos(a)*(lr+6+di()*10),z=lz+Math.sin(a)*(lr+6+di()*10);rock(x,z,.8+di()*1.4,9737364)}
      for(let k=0;k<40;k++){let a=rnd()*6.283,x=lx+Math.cos(a)*(lr+30+rnd()*50),z=lz+Math.sin(a)*(lr+30+rnd()*50);free(x,z,3)&&(rnd()<.6?R:S)(x,z,.9+rnd()*.5)}
      // pier on the west shore
      let px0=lx-lr-30,px1=lx-lr+36,dy=lw+.7;
      for(let x=px0;x<px1;x+=4){t.box(x+2,dy-.4,lz,4.2,.4,4,A.dwood),t.colBox(x+2,lz,2.1,2,0,lw-6,dy)}
      det(()=>{for(let x=px0;x<px1;x+=6)for(let q of[-1,1])t.cyl(x,lw-3,lz+q*2.1,.18,.18,4.4,A.dwood,4,!1);t.box(px1-3,lw+.15,lz+4,1.6,.6,4.6,A.wood,.3)});
      road([[1150,-1250],[1600,-1150],[VIL[5].x,VIL[5].z+70],[px0-20,lz-40],[px0+2,lz]],8);
      walk([[px0-10,lz],[px1-2,lz]],"village",2);
      // lakeside shrine on the east shore
      {let sx=lx+lr+44,sz=lz,y=gw(sx,sz);t.box(sx,y-.6,sz,18,1.6,14,11316396).box(sx,y+1,sz,14,5.4,10,15592941).hip(sx,y+6.4,sz,17,3.2,13,4211274),t.colBox(sx,sz,9,7,0,y-1,y+10,1);gateway(sx-17,sz,Math.PI/2,13643826,6,5.6);for(let q of[-1,1])toro(sx-12,sz+q*5,1);lab("Lakeside Shrine",sx,y+14,sz,"#cfe6ff",.65,320)}
      for(let k=0;k<5;k++){let a=rnd()*6.283,r2=rnd()*lr*.7;det(()=>t.box(lx+Math.cos(a)*r2,lw+.05,lz+Math.sin(a)*r2,1.4,.5,4.4,A.wood,a))}
      lab("Mirror Lake",lx,lw+24,lz,"#cfe6ff",.9,1100)
    }
    // ---------- outer reaches roads: east and west spokes on to the new villages
    road([[-1150,-1250],[-1900,-1150],[VIL[3].x+60,VIL[3].z]],8),road([[1150,-1250],[1550,-1450],[VIL[2].x-40,VIL[2].z+30]],8);
    // scatter: pines and blossoms across the new outer ring (outside the old 4.8 km square)
    {
      let n2=0;
      for(let k=0;k<9000&&n2<1500;k++){
        let x=(rnd()-.5)*2*(Y-340),z=-2850+rnd()*3100;
        if(Math.max(Math.abs(x),Math.abs(z+300))<2250&&z>-2300)continue;
        let zn=Ct(x,z);
        if(zn!=="rukongai"&&zn!=="crossroads"||!free(x,z,2))continue;
        if(zn==="crossroads"&&z>260)continue;
        (rnd()<.75?S:rnd()<.5?R:maple)(x,z,.8+rnd()*.7),n2++
      }
      for(let k=0;k<700;k++){let x=(di()-.5)*2*(Y-360),z=-2850+di()*3100,zn=Ct(x,z);(zn==="rukongai"||zn==="crossroads"&&z<200)&&!XCL(x,z,3)&&bush(x,z,.6+di()*.8)}
    }
    // ---------- the Pale Expanse: more quartz woods, the Bone Dunes and the Ribcage Hollows
    {
      let ok=(x,z)=>Ct(x,z)==="hueco"&&Math.abs(x)<Y-300&&Math.abs(z)<Y-300&&Math.abs(x)>230&&Math.hypot(x-oo[0],z-oo[1])>xt+140&&!XCL(x,z,4),m2=0;
      for(let k=0;k<6000&&m2<520;k++){let x=-160-rnd()*2720,z=260+rnd()*2620;if(x>-2260&&z<2360)continue;ok(x,z)&&free(x,z,1.5)&&(G(x,z,.8+rnd()*.7),m2++)}
      let bone=15721948,ribs=(cx,cz,len,sz,rot)=>{
        let c=Math.cos(rot),s=Math.sin(rot),y=gw(cx,cz);
        for(let k=0;k<=len;k++){let u=(k-len/2)*9*sz,x=cx+c*u,z=cz-s*u,hh=(22+12*Math.sin(k/len*Math.PI))*sz;
          for(let q of[-1,1]){let bx=x+s*q*16*sz,bz=z+c*q*16*sz,by=gw(bx,bz),mx=x+s*q*9*sz,mz=z+c*q*9*sz;t.spike([bx,by-1,bz],[mx,y+hh*.8,mz],1.4*sz,bone),t.spike([mx,y+hh*.8,mz],[x+s*q*2*sz,y+hh,z+c*q*2*sz],1*sz,bone),t.colCirc(bx,bz,1.6*sz,by-2,by+hh*.5)}
          t.box(x,y+hh-.6,z,3*sz,2.4*sz,8*sz,bone,rot)}
        let hx=cx+c*(len/2+1.6)*9*sz,hz=cz-s*(len/2+1.6)*9*sz,hy=gw(hx,hz);t.dome(hx,hy-4*sz,hz,12*sz,bone,Math.PI*.62,14,6),t.colCirc(hx,hz,11*sz,hy-4,hy+8*sz);for(let q of[-1,1])t.spike([hx+s*q*7*sz,hy+5*sz,hz+c*q*7*sz],[hx+s*q*14*sz+c*6*sz,hy+20*sz,hz+c*q*14*sz-s*6*sz],1.8*sz,bone)
      };
      ribs(BD[0],BD[1],9,1.25,.6),ribs(BD[0]+260,BD[1]-180,6,.8,-.9),ribs(BD[0]-150,BD[1]+260,5,.7,2.1);
      for(let k=0;k<40;k++){let a=rnd()*6.283,r2=40+rnd()*300,x=BD[0]+Math.cos(a)*r2,z=BD[1]+Math.sin(a)*r2;if(!ok(x,z)||!free(x,z,2))continue;let y=gw(x,z);t.spike([x,y-1,z],[x+(rnd()-.5)*4,y+6+rnd()*10,z+(rnd()-.5)*4],1+rnd(),bone),t.colCirc(x,z,1.2,y-1,y+8)}
      lab("Bone Dunes",BD[0],gw(BD[0],BD[1])+44,BD[1],"#d8deff",.9,1100);
      ribs(RH[0],RH[1],12,1.7,-.4);
      for(let k=0;k<26;k++){let a=rnd()*6.283,r2=60+rnd()*200,x=RH[0]+Math.cos(a)*r2,z=RH[1]+Math.sin(a)*r2;ok(x,z)&&free(x,z,2)&&G(x,z,1.6+rnd()*1.4)}
      lab("Ribcage Hollows",RH[0],gw(RH[0],RH[1])+60,RH[1],"#d8deff",.9,1100);
      for(let k=0;k<30;k++){let x=-300-rnd()*2550,z=300+rnd()*2550;if(!ok(x,z)||!free(x,z,4))continue;let y=gw(x,z);for(let q=0;q<4;q++){let a=rnd()*6.283;t.spike([x+Math.cos(a)*2,y-1,z+Math.sin(a)*2],[x+Math.cos(a)*5,y+8+rnd()*14,z+Math.sin(a)*5],1.1,q%2?A.qblue:16251903)}t.colCirc(x,z,4,y-1,y+10)}
    }
    // ---------- Mizuhara Town extras: the station square by the rail line
    {
      let sx=SQ[0],sz=SQ[1],e=U.h;
      t.box(sx,e-.5,sz,46,8,16,15259848).gable(sx,e+7.5,sz,48,3,18,4211274),t.colBox(sx,sz,23,8,0,e-1,e+10,1);
      t.box(sx-30,e-.5,sz,6,22,6,14473420).box(sx-30,e+21.5,sz,7,1,7,9080726),t.cyl(sx-30,e+16,sz+3.05,1.8,1.8,.12,16053488,14),t.colBox(sx-30,sz,3,3,0,e-1,e+22,1);
      t.box(sx,e-.5,U.z1+18,90,1.4,6,11118497),t.colBox(sx,U.z1+18,45,3,0,e-1,e+.9);
      det(()=>{for(let q=-3;q<=3;q++)t.cyl(sx+q*13,e+.9,U.z1+18,.2,.2,4,6975096,4,!1);t.box(sx,e+4.9,U.z1+18,90,.3,6.4,6975096);t.box(sx+20,e-.5,sz-14,9,3,3,4745354).box(sx+20,e+2.5,sz-14,10,.3,4,9080726)});
      lab("Station Square",sx,e+16,sz,"#ffd9a8",.7,420)
    }
    // town sidewalks for the crowd
    for(let r=U.z0;r<=U.z1+1;r+=70){let b=qt(r);for(let q of[-1,1]){walk([[U.x0+4,r+q*6.2],[b-28,r+q*6.2]],"town",1.2),walk([[b+28,r+q*6.2],[U.x1-4,r+q*6.2]],"town",1.2)}}
    // ---------- the Veil Gate crossing: waystones and lanterns on the plaza
    {let[e,c]=xo;for(let q=0;q<12;q++){let a=q/12*6.283;toro(e+Math.cos(a)*34,c+Math.sin(a)*34,1.1)}}
  }catch(err){console.warn("bleach world: expansion build",err)}

}
var ut=null,at=null;
function Zo(t,n){
  let h=t.game,i={
    ...n.T3
  },p=null,P=null;
  h.scene.traverse(S=>{
    S.isHemisphereLight&&(p=S),S.isDirectionalLight&&(P=S)
  });
  let B=new i.BoxGeometry(1,1,1);
  return i.BufferGeometry=Object.getPrototypeOf(i.BoxGeometry.prototype).constructor,i.BufferAttribute=B.attributes.position.constructor,B.dispose(),i.Scene=h.scene.constructor,i.PerspectiveCamera=h.camera.constructor,i.HemisphereLight=p.constructor,i.DirectionalLight=P.constructor,i
}
var Qo=[["naruto","🍥","Naruto","Shinobi World"],["bleach","⚔️","Bleach","Soul Society"]],Xo=`.wPick{position:fixed;inset:0;z-index:210;display:grid;place-items:center;background:rgba(4,4,8,.74);font-family:system-ui,sans-serif}
.wPickB{background:linear-gradient(#1c1a16,#100f0c);border:1px solid #e9c06a;border-radius:16px;padding:18px 20px 14px;text-align:center;max-width:94vw;box-shadow:0 12px 40px #000a}
.wPickB h2{margin:0 0 14px;font:italic 800 clamp(20px,3.4vw,30px) Georgia,serif;letter-spacing:.08em;color:#f3d48a}
.wCards{display:flex;gap:14px;flex-wrap:wrap;justify-content:center;margin-bottom:12px}
.wCard{width:clamp(130px,30vw,210px);aspect-ratio:3/4;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;border-radius:14px;border:2px solid #ffffff2e;color:#f4efe4;cursor:pointer;background:radial-gradient(circle at 50% 35%,#ff8a3c55,#1a1410 70%);transition:transform .15s,box-shadow .15s}
.wCard[data-world=bleach]{background:radial-gradient(circle at 50% 35%,#7fa6ff55,#0d1020 70%)} .wCard.locked{filter:grayscale(1) brightness(.6);cursor:not-allowed;pointer-events:none;transform:none} .wCard.locked small{color:#f3d48a;opacity:1}
.wCard i{font-style:normal;font-size:clamp(42px,9vw,70px)}
.wCard b{font:italic 800 clamp(18px,3vw,26px) Georgia,serif}
.wCard small{opacity:.8;letter-spacing:.12em;text-transform:uppercase;font-size:11px}
.wCard:hover,.wCard.on{border-color:#f3d48a;box-shadow:0 0 22px #f3d48a66;transform:translateY(-3px)}
.wCard.on::after{content:'✓ Selected';font-size:12px;color:#f3d48a}
.wPickB .wX{font:600 13px system-ui;color:#f4efe4;background:#ffffff14;border:1px solid #ffffff33;border-radius:10px;padding:7px 18px;cursor:pointer}`,Ot=(t,n,...h)=>{
  let i=document.createElement(t);
  for(let p in n||{
    
  })p.startsWith("on")?i[p]=n[p]:i.setAttribute(p,n[p]);
  for(let p of h)i.append(p);
  return i
};
function ae(t){
  document.getElementById("wPickCss")||document.head.append(Ot("style",{
    id:"wPickCss"
  },Xo));
  let n=document.getElementById("worldPick");
  n&&n.remove();
  let h="naruto";
  try{
    h=localStorage.getItem("slWorld")==="bleach"&&!slBwLk()?"bleach":"naruto"
  }
  catch{
    
  }
  let i=()=>{
    P.remove(),removeEventListener("keydown",p,!0)
  },p=B=>{
    B.key==="Escape"&&(B.stopPropagation(),i())
  },P=Ot("div",{
    class:"wPick",id:"worldPick",role:"dialog","aria-label":"Choose World",onpointerdown:B=>{
      B.target===P&&i()
    }
  },Ot("div",{
    class:"wPickB"
  },Ot("h2",{
    
  },"Choose World"),Ot("div",{
    class:"wCards"
  },...Qo.map(([B,S,R,G])=>Ot("button",{
    class:"wCard"+(B===h?" on":"")+(B==="bleach"&&slBwLk()?" locked":""),"data-world":B,"aria-disabled":String(B==="bleach"&&slBwLk()),onclick:()=>{
      if(B==="bleach"&&slBwLk())return;try{
        localStorage.setItem("slWorld",B)
      }catch{
        
      }i(),t&&t(B)
    }
  },Ot("i",{
    
  },S),Ot("b",{
    
  },R),Ot("small",{
    
  },B==="bleach"&&slBwLk()?String.fromCodePoint(128274)+" Coming Soon":G)))),Ot("button",{
    class:"wX",onclick:i
  },"Close")));
  return addEventListener("keydown",p,!0),document.body.append(P),P
}
var ro={
  s:[5214168,13821682,12572648,1800,16774108,1.55,13821183,6973008,1,[.35,.85,.4]],k:[3098240,16163676,15115644,1300,16757623,1.3,16763554,5917250,.85,[-.9,.22,.25]],h:[132107,1120307,856872,1550,11123199,.8,5662620,1843248,.62,[.3,.7,-.6]],q:[6717348,14082282,12766939,1300,15266047,1.15,14477301,5133920,.95,[-.4,.8,.45]]
},Vo=`
.bwCs{width:min(640px,92vw)}.bwCs .bwCsI{margin:4px 0 8px;opacity:.85;font-size:13px}#bwCsInfo{color:#f3d48a;opacity:1;font-weight:600}
body.bwOn #tjutsu,body.bwOn #s-attack,body.bwOn #s-heavy,body.bwOn #s-block,body.bwOn #s-throw,body.bwOn #s-pill,body.bwOn #touchInteract,body.bwOn #btnEyes,body.bwOn #powersHud,body.bwOn #modesPanel,body.bwOn .wpLayer,body.bwOn #wheelBtnTouch,body.bwOn #wheel,body.bwOn #bdGuide,body.bwOn .bdGuide,body.bwOn #rinBar,body.bwOn #rinOrigin,body.bwOn #mpUi,body.bwOn #mpParty,body.bwOn #mpDuel,body.bwOn #mpInv,body.bwOn #qtPanel{display:none!important}
#bwToast{position:absolute;left:50%;top:calc(30% + 40px);transform:translateX(-50%);display:flex;flex-direction:column;gap:6px;align-items:center}
#bwToast div{background:rgba(12,14,24,.8);border:1px solid rgba(255,255,255,.2);border-radius:10px;padding:7px 14px;font-size:14px;animation:bwT 3.6s forwards}
@keyframes bwT{0%{opacity:0}8%{opacity:1}85%{opacity:1}100%{opacity:0}}
#bwHud{position:fixed;inset:0;pointer-events:none;z-index:40;font-family:system-ui,sans-serif;color:#f4f1ea;display:none}
body.bwOn #bwHud{display:block}
#bwHud .bwChip{position:absolute;left:calc(14px + env(safe-area-inset-left));top:calc(12px + env(safe-area-inset-top));background:rgba(12,14,24,.62);border:1px solid rgba(255,255,255,.18);border-radius:12px;padding:8px 14px;}
#bwHud .bwChip b{display:block;font-size:15px;letter-spacing:.06em;text-transform:uppercase}
#bwHud .bwChip small{opacity:.8;font-size:12px}
#bwHud .bwBtns{position:absolute;left:calc(14px + env(safe-area-inset-left));top:calc(70px + env(safe-area-inset-top));display:flex;gap:8px;pointer-events:auto}
#bwHud button,.bwPanel button{font:600 13px system-ui,sans-serif;color:#f4f1ea;background:rgba(12,14,24,.7);border:1px solid rgba(255,255,255,.22);border-radius:10px;padding:8px 12px;cursor:pointer}
#bwHud button:hover,.bwPanel button:hover{border-color:#e9c06a}
#bwMini{position:absolute;right:calc(14px + env(safe-area-inset-right));top:calc(12px + env(safe-area-inset-top));width:150px;height:150px;border-radius:50%;border:2px solid rgba(255,255,255,.35);box-shadow:0 2px 12px rgba(0,0,0,.5);background:#111}
#bwBanner{position:absolute;left:50%;top:16%;transform:translateX(-50%);text-align:center;opacity:0;transition:opacity .8s;text-shadow:0 2px 10px rgba(0,0,0,.8)}
#bwBanner.show{opacity:1}
#bwBanner b{display:block;font:italic 800 clamp(26px,5vw,52px)/1.1 Georgia,serif;letter-spacing:.08em}
#bwBanner small{font-size:clamp(12px,1.8vw,17px);letter-spacing:.3em;text-transform:uppercase;opacity:.85}
#bwHint{position:absolute;left:50%;bottom:calc(18px + env(safe-area-inset-bottom));transform:translateX(-50%);background:rgba(12,14,24,.6);border-radius:10px;padding:7px 14px;font-size:13px;opacity:.95;transition:opacity 1s;white-space:nowrap}
body.touchUi #bwHint{bottom:auto;top:calc(118px + env(safe-area-inset-top))}
.bwPanel{position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;background:rgba(4,6,12,.72);font-family:system-ui,sans-serif;color:#f4f1ea}
.bwPanel .bwBox{background:linear-gradient(#1b1e2b,#11131c);border:1px solid rgba(233,192,106,.45);border-radius:16px;padding:18px;box-shadow:0 10px 40px rgba(0,0,0,.6);max-width:96vw;max-height:94vh;overflow:auto}
.bwPanel h2{margin:0 0 10px;font:italic 800 22px Georgia,serif;letter-spacing:.06em;color:#f3d48a}
.bwPanel .bwCol{display:flex;flex-direction:column;gap:10px;min-width:240px}
.bwPanel .bwCol button{padding:12px 16px;font-size:15px}
.bwMapW{display:flex;gap:14px;flex-wrap:wrap;justify-content:center}
.bwMapW canvas{width:min(78vh,86vw);height:min(78vh,86vw);border-radius:10px;border:1px solid rgba(255,255,255,.2)}
.bwTrav{display:flex;flex-direction:column;gap:7px;min-width:190px}
.bwTrav button{text-align:left}
#bwFade{position:fixed;inset:0;z-index:70;pointer-events:none;display:flex;align-items:center;justify-content:center;opacity:0;transition:opacity .45s}
#bwFade.on{opacity:1;pointer-events:auto}
#bwFade i{position:absolute;top:0;bottom:0;width:50.5%;background:repeating-linear-gradient(90deg,#f2eee2 0 22%,#3a2c22 22% 23.2%),#f2eee2;background-size:100% 25%;transition:transform .9s cubic-bezier(.6,0,.3,1)}
#bwFade i:first-child{left:0;border-right:6px solid #2c2420}
#bwFade i:last-of-type{right:0;border-left:6px solid #2c2420}
#bwFade.open i:first-child{transform:translateX(-100%)}
#bwFade.open i:last-of-type{transform:translateX(100%)}
#bwFade b{position:relative;z-index:2;font:italic 800 clamp(20px,4vw,38px) Georgia,serif;color:#1d1712;background:rgba(242,238,226,.92);padding:10px 22px;border-radius:12px;letter-spacing:.06em;transition:opacity .3s}
#bwFade.open b{opacity:0}
`,At=(t,n,h)=>[t[0]+(n[0]-t[0])*h,t[1]+(n[1]-t[1])*h,t[2]+(n[2]-t[2])*h],vt=t=>[(t>>16&255)/255,(t>>8&255)/255,(t&255)/255];
function qo(t,n,h,i){
  let p=Ct(t,n),P=uo(t,n),B=mo(t*3.1,n*3.1),S=At(vt(6262597),vt(8036430),B);
  S=At(S,At(vt(14210507),vt(15329248),B),P.h),p==="rukongai"&&(S=At(S,vt(9214552),.45));
  let R=Mo(t,n,U,30);
  R>0&&(S=At(S,vt(7774288),R*.6)),p==="karakura"&&Math.abs(t-qt(n))<30&&n>U.z0-60&&n<U.z1+60&&(S=At(vt(10325872),S,Math.min(1,h/3))),jt(t,n)<ft+6&&(S=At(vt(12166530),vt(13351317),B)),Nt(t,n)<Rt+20&&(S=At(S,At(vt(12108232),vt(13226198),B),.85));
  let L=Math.min(1,Math.max(0,(i-.45)*2.2));
  return S=At(S,P.h>.5?vt(12565168):vt(8353900),L),h>150&&(S=At(S,P.h>.5?vt(14276302):vt(15922422),Math.min(1,(h-150)/50))),S
}
var LITE=!1;
function se(t,n){
  ut=n,at=Zo(t,n);
  try{
    LITE=!!(t.isTouch||t.settings&&(t.settings.quality==="low"||t.settings.lowGfx)||t.lowGfx)
  }catch(e){
    LITE=!1
  }
  let h=!1,i,p,P,B,S=null,R,G,L,C,g,Z,q,Q,X=[],ot=[],V,st,rt,e=null,c=null,o={
    pos:null,yaw:0,vy:0,grounded:!0,speed:0,model:null,lock:!1,jumps:0,dashT:0,dashX:0,dashZ:0,t:0
  },a={
    yaw:0,pitch:.3,dist:7,cur:7
  },x={
    active:!1,zone:"",zT:0,saveT:0,hudT:0,labT:0,skyKey:"",plugins:[],tried:{
      
    },t:0
  },M=(d,m)=>_o(P,d,m),f=.4;
  function u(d,m,v=1e9){
    let _=M(d,m);
    _<f-1.1&&Ct(d,m)==="karakura"&&(_=f-1.1);
    for(let J of B.near(d,m))J.y1>_&&J.y1<=v+.6&&(J.t===1?Math.hypot(d-J.x,m-J.z)<J.rad:ko(J,d,m,.05))&&(_=J.y1);
    return _
  }
  function r(d,m=.45){
    let v=!1;
    for(let _=0;_<2;_++)for(let J of B.near(d.x,d.z)){
      if(d.y+1.7<J.y0||d.y>J.y1-.45)continue;
      let N=Ao(J,d.x,d.z,m);
      N&&(d.x=N[0],d.z=N[1],v=!0)
    }
    return v
  }
  let b=(d,m)=>ut.bus.emit("toast",{
    text:d,kind:m
  });
  function s(){
    let d=performance.now();
    LZG=LZG||new at.BufferGeometry,P=Bo(),B=new co,i=new at.Scene,q=i.fog={
      isFog:!0,name:"",color:new at.Color(12572648),near:200,far:1800,clone(){
        return this
      },toJSON(){
        return{
          
        }
        
      }
      
    },i.background=new at.Color(10471662),p=new at.PerspectiveCamera(60,innerWidth/innerHeight,.3,3200),g=new at.HemisphereLight(13821183,6973008,1),i.add(g),Z=new at.DirectionalLight(16774108,1.5),i.add(Z),i.add(Z.target);
    let m=_t,v=32,_=ut.toon(16777215,{
      vertexColors:!0
    });
    for(let K=0;K<(m-1)/v;K++)for(let F=0;F<(m-1)/v;F++){let zt=new at.Mesh(LZG,_);zt.matrixAutoUpdate=!1,zt.userData.c=[-Y+(F+.5)*v*Wt,-Y+(K+.5)*v*Wt],zt.userData.ter=1,zt.visible=!1,zt.userData.lz=()=>{
      let et=v+1,E=new Float32Array(et*et*3),D=new Float32Array(et*et*3),nt=new Float32Array(et*et*3),tt=[];
      for(let dt=0;dt<et;dt++)for(let it=0;it<et;it++){
        let bt=F*v+it,lt=K*v+dt,kt=(dt*et+it)*3,Yt=-Y+bt*Wt,lo=-Y+lt*Wt,Zt=P[lt*m+bt],Jt=P[lt*m+Math.max(0,bt-1)],eo=P[lt*m+Math.min(m-1,bt+1)],no=P[Math.max(0,lt-1)*m+bt],ao=P[Math.min(m-1,lt+1)*m+bt],$t=Jt-eo,Ht=2*Wt,Kt=no-ao,to=Math.hypot($t,Ht,Kt);
        $t/=to,Ht/=to,Kt/=to,E[kt]=Yt,E[kt+1]=Zt,E[kt+2]=lo,D[kt]=$t,D[kt+1]=Ht,D[kt+2]=Kt;
        let Ft=qo(Yt,lo,Zt,Math.sqrt(1-Ht*Ht)/Ht);
        nt[kt]=Ft[0],nt[kt+1]=Ft[1],nt[kt+2]=Ft[2]
      }
      for(let dt=0;dt<v;dt++)for(let it=0;it<v;it++){
        let bt=dt*et+it,lt=bt+1,kt=bt+et,Yt=kt+1;
        tt.push(bt,kt,lt,lt,kt,Yt)
      }
      let yt=new at.BufferGeometry;
      yt.setAttribute("position",new at.BufferAttribute(E,3)),yt.setAttribute("normal",new at.BufferAttribute(D,3)),yt.setAttribute("color",new at.BufferAttribute(nt,3)),yt.setIndex(tt),yt.computeBoundingSphere();
      return yt};i.add(zt),ot.push(zt)
    }
    {
      let K=[];
      for(let tt=U.z0-80;tt<=U.z1+80;tt+=12)K.push([qt(tt),tt]);
      let F=new co;
      F.ribbon(K,44,4161454,()=>f,0);
      let et=F.b.values(),E=[],D=[];
      for(let tt of et)E.push(...tt.p),D.push(...tt.c);
      let nt=new at.BufferGeometry;
      nt.setAttribute("position",new at.BufferAttribute(new Float32Array(E),3)),nt.computeVertexNormals(),Q=new at.Mesh(nt,new at.MeshBasicMaterial({
        color:4884148,transparent:!0,opacity:.82
      })),i.add(Q)
    }
    B.lite=LITE,WK=new co,WALK.length=0,ROADS.length=0,Ho(B,(K,F)=>M(K,F),(K,F,et,E,D,nt=.8,fr)=>{
      let tt=ut.textSprite(K,{
        color:D,size:34,scale:nt
      });tt.position.set(F,et,E),tt.userData.far=(fr||(/Hakuren|Moonless|Veil Gate|Spire|Hall of Silver|Mizuhara Town|Pale Expanse|Glass Thorn/.test(K)?900:320))*(LITE?.7:1),i.add(tt),X.push(tt)
    });
    {
      let wm=new at.MeshBasicMaterial({
        vertexColors:!0,transparent:!0,opacity:.8,depthWrite:!1
      });
      for(let[K,F]of WK.b){
        if(!F.p.length)continue;
        let et=new at.BufferGeometry;
        et.setAttribute("position",new at.BufferAttribute(new Float32Array(F.p),3)),et.setAttribute("color",new at.BufferAttribute(new Float32Array(F.c),3)),et.computeBoundingSphere();
        let E=new at.Mesh(et,wm);
        E.matrixAutoUpdate=!1,E.renderOrder=1,E.userData.c=[F.x/F.n,F.z/F.n],E.userData.water=1,i.add(E),ot.push(E),F.p=F.c=null
      }
    }
    let ht=ut.toon(16777215,{
      vertexColors:!0
    });
    for(let[K,F]of B.b){
      if(!F.p.length)continue;
      let fp=new Float32Array(F.p),fc=new Float32Array(F.c),mk=()=>{let et=new at.BufferGeometry;
      et.setAttribute("position",new at.BufferAttribute(fp,3)),et.setAttribute("color",new at.BufferAttribute(fc,3)),et.computeVertexNormals(),et.computeBoundingSphere();return et};
      let E=new at.Mesh(K==="L"?mk():LZG,ht);
      E.matrixAutoUpdate=!1,E.userData.c=[F.x/F.n,F.z/F.n],E.userData.always=K==="L",E.userData.det=K[0]==="d",E.userData.nv=fp.length/3,K!=="L"&&(E.userData.lz=mk,E.visible=!1),i.add(E),ot.push(E),F.p=F.c=null
    }
    {
      let K=new at.SphereGeometry(2600,32,16),F=K.attributes.position.count;
      K.setAttribute("color",new at.BufferAttribute(new Float32Array(F*3),3)),R=new at.Mesh(K,new at.MeshBasicMaterial({
        vertexColors:!0,side:at.BackSide,fog:!1,depthWrite:!1
      })),R.renderOrder=-2,i.add(R);
      {
        let E=document.createElement("canvas");
        E.width=2048,E.height=1024;
        let D=E.getContext("2d");
        for(let nt=0;nt<1400;nt++){
          let tt=Math.random()*500,yt=Math.random();
          D.fillStyle=`rgba(255,255,255,${.35+Math.random()*.65})`;
          let zt=Math.random()<.08?1.6:.9;
          D.fillRect(yt*2048,tt,zt,zt)
        }
        G=new at.Mesh(new at.SphereGeometry(2500,32,16),new at.MeshBasicMaterial({
          map:new at.CanvasTexture(E),side:at.BackSide,transparent:!0,opacity:0,fog:!1,depthWrite:!1
        })),G.renderOrder=-1,i.add(G)
      }
      let et=E=>{
        let D=document.createElement("canvas");
        D.width=D.height=256;
        let nt=D.getContext("2d");
        E(nt);
        let tt=new at.CanvasTexture(D);
        return new at.Sprite(new at.SpriteMaterial({
          map:tt,transparent:!0,fog:!1,depthWrite:!1
        }))
      };
      L=et(E=>{
        let D=E.createRadialGradient(128,128,40,128,128,128);D.addColorStop(0,"rgba(200,215,255,.35)"),D.addColorStop(1,"rgba(200,215,255,0)"),E.fillStyle=D,E.fillRect(0,0,256,256),E.fillStyle="#f4f6ff",E.beginPath(),E.arc(128,128,70,0,6.283),E.fill(),E.globalCompositeOperation="destination-out",E.beginPath(),E.arc(158,112,62,0,6.283),E.fill()
      }),C=et(E=>{
        let D=E.createRadialGradient(128,128,10,128,128,128);D.addColorStop(0,"rgba(255,250,235,1)"),D.addColorStop(.25,"rgba(255,230,180,.9)"),D.addColorStop(1,"rgba(255,190,120,0)"),E.fillStyle=D,E.fillRect(0,0,256,256)
      }),L.renderOrder=C.renderOrder=-1,i.add(L,C)
    }
    h=!0,x.buildMs=Math.round(performance.now()-d)
  }
  function l(){
    S&&i.remove(S.root);
    let d=t.profile;
    S=o.model=ut.buildCharacter({
      ...d.appearance,village:d.village,rogue:d.rogue?1:0
    },{
      outline:!1
    }),i.add(S.root)
  }
  function y(d){
    let m=uo(o.pos.x,o.pos.z),v=[m.s,m.k,m.h,m.q].map(dt=>dt.toFixed(2)).join();
    if(!d&&v===x.skyKey)return;
    x.skyKey=v;
    let _=[["s",m.s],["k",m.k],["h",m.h],["q",m.q]],J=dt=>{
      let it=[0,0,0];
      for(let[bt,lt]of _){
        let kt=vt(ro[bt][dt]);
        it=[it[0]+kt[0]*lt,it[1]+kt[1]*lt,it[2]+kt[2]*lt]
      }
      return it
    },N=dt=>_.reduce((it,[bt,lt])=>it+ro[bt][dt]*lt,0),ht=J(0),K=J(1),F=J(2);
    q.color.setRGB(F[0],F[1],F[2]),q.far=N(3),q.near=q.far*.12,i.background.setRGB(K[0],K[1],K[2]);
    let et=J(4);
    Z.color.setRGB(et[0],et[1],et[2]),Z.intensity=N(5);
    let E=J(6),D=J(7);
    g.color.setRGB(E[0],E[1],E[2]),g.groundColor.setRGB(D[0],D[1],D[2]),g.intensity=N(8);
    let nt=[0,0,0];
    for(let[dt,it]of _)nt=[nt[0]+ro[dt][9][0]*it,nt[1]+ro[dt][9][1]*it,nt[2]+ro[dt][9][2]*it];
    let tt=Math.hypot(...nt)||1;
    x.sunDir=[nt[0]/tt,nt[1]/tt,nt[2]/tt];
    let yt=R.geometry.attributes.position,zt=R.geometry.attributes.color;
    for(let dt=0;dt<yt.count;dt++){
      let it=yt.getY(dt)/2600,bt=it<0?0:Math.pow(it,.55),lt=it<0?At(K,F,Math.min(1,-it*4)):At(K,ht,bt);
      zt.setXYZ(dt,lt[0],lt[1],lt[2])
    }
    zt.needsUpdate=!0,G.material.opacity=Math.min(1,m.h*1.2),L.material.opacity=Math.min(1,m.h*1.3),C.material.opacity=Math.min(1,m.k+m.s*.7+m.q*.2),x.w=m
  }
  function O(){
    R.position.copy(p.position),G.position.copy(p.position);
    let d=[-.45,.42,.78],m=Math.hypot(...d);
    L.position.set(p.position.x+d[0]/m*2e3,p.position.y+d[1]/m*2e3,p.position.z+d[2]/m*2e3),L.scale.setScalar(380);
    let v=x.sunDir||[0,1,0];
    C.position.set(p.position.x+v[0]*2e3,p.position.y+v[1]*2e3,p.position.z+v[2]*2e3),C.scale.setScalar(x.w&&x.w.k>.5?420:260),Z.position.set(o.pos.x+v[0]*200,o.pos.y+v[1]*200,o.pos.z+v[2]*200),Z.target.position.copy(o.pos)
  }
  function k(){
    if(!document.getElementById("bwCss")){
      let m=document.createElement("style");
      m.id="bwCss",m.textContent=Vo,document.head.append(m)
    }
    if(V)return;
    let d=ut.h;
    st=d("canvas",{
      id:"bwMini",width:150,height:150
    }),rt=st.getContext("2d"),V=d("div",{
      id:"bwHud"
    },d("div",{
      class:"bwChip",id:"bwZone"
    },d("b",{
      
    },"Bleach"),d("small",{
      
    },"")),d("div",{
      class:"bwBtns"
    },d("button",{
      id:"bwMapBtn",onclick:()=>W()
    },"🗺 Map"),d("button",{
      id:"bwWorldBtn",onclick:()=>ut.pickWorld&&ut.pickWorld(m=>{
        m!=="bleach"&&Pt()
      })
    },"🌍 Switch World"),d("button",{
      id:"bwClanBtn",onclick:()=>ct()
    },"🎲 Clan"),d("button",{
      id:"bwMenuBtn",onclick:()=>wt()
    },"☰")),st,d("div",{
      id:"bwToast"
    }),d("div",{
      id:"bwBanner"
    },d("b",{
      
    },""),d("small",{
      
    },"")),d("div",{
      id:"bwHint"
    },t.isTouch?"Joystick to move · 💨 dash + sprint · ⤒ jump twice":"WASD move · Shift dash + sprint · Space jump ×2 · M map · Esc menu")),document.body.append(V),ut.bus.on("toast",m=>{
      if(!x.active||!m||!m.text)return;let v=document.getElementById("bwToast"),_=d("div",{
        
      },m.text);for(v.append(_);v.children.length>3;)v.firstChild.remove();setTimeout(()=>_.remove(),3700)
    }),document.getElementById("bwFade")||document.body.append(d("div",{
      id:"bwFade"
    },d("i"),d("i"),d("b",{
      
    },"")))
  }
  function T(d){
    let m=Ut[d];
    if(!m)return;
    let v=document.getElementById("bwBanner");
    v.firstChild.textContent=m.name,v.firstChild.style.color=m.col,v.lastChild.textContent=m.sub,v.classList.add("show"),clearTimeout(x.bT),x.bT=setTimeout(()=>v.classList.remove("show"),3200);
    let _=document.getElementById("bwZone");
    _.firstChild.textContent="⚔️ "+m.name,_.lastChild.textContent="Bleach World · "+m.sub
  }
  function I(d,m,v){
    let _=document.getElementById("bwFade");
    _.lastChild.textContent=d,_.classList.remove("open"),_.classList.add("on"),setTimeout(()=>{
      try{
        m&&m()
      }catch(J){
        console.warn("bleach world",J)
      }requestAnimationFrame(()=>{
        _.classList.add("open"),setTimeout(()=>{
          _.classList.remove("on"),setTimeout(()=>_.classList.remove("open"),450),v&&v()
        },950)
      })
    },520)
  }
  function H(){
    if(e)return e;
    let d=_t,m=document.createElement("canvas");
    m.width=m.height=d;
    let v=m.getContext("2d"),_=v.createImageData(d,d);
    for(let E=0;E<d;E++)for(let D=0;D<d;D++){
      let nt=-Y+D*Wt,tt=-Y+E*Wt,yt=P[E*d+D],zt=P[E*d+Math.max(0,D-1)],dt=P[Math.max(0,E-1)*d+D],it=qo(nt,tt,yt,0),bt=Math.max(.55,Math.min(1.25,1+(zt-yt+(dt-yt))*.04));
      Ct(nt,tt)==="karakura"&&Math.abs(nt-qt(tt))<20&&tt>U.z0-80&&tt<U.z1+80&&(it=vt(4884148));
      let lt=(E*d+D)*4;
      _.data[lt]=Math.min(255,it[0]*255*bt),_.data[lt+1]=Math.min(255,it[1]*255*bt),_.data[lt+2]=Math.min(255,it[2]*255*bt),_.data[lt+3]=255
    }
    v.putImageData(_,0,0);
    let J=1024,N=document.createElement("canvas");
    N.width=N.height=J;
    let ht=N.getContext("2d");
    ht.imageSmoothingEnabled=!0,ht.drawImage(m,0,0,J,J);
    let K=J/(2*Y),F=E=>(E+Y)*K,et={
      1:"rgba(60,62,72,.75)"
    };
    for(let[E,D,nt,tt,yt,zt]of B.foot)ht.fillStyle=Ct(E,D)==="seireitei"?"rgba(90,96,112,.8)":Ct(E,D)==="karakura"?"rgba(110,90,80,.8)":Ct(E,D)==="hueco"?"rgba(250,250,250,.9)":et[zt]||et[1],tt<0?(ht.beginPath(),ht.arc(F(E),F(D),Math.max(1,nt*K),0,6.283),ht.fill()):(ht.save(),ht.translate(F(E),F(D)),ht.rotate(-yt),ht.fillRect(-nt*K,-tt*K,Math.max(1,2*nt*K),Math.max(1,2*tt*K)),ht.restore());
    return e=N
  }
  function $(){
    let d=H(),m=d.width/(2*Y),v=520*m,_=(o.pos.x+Y)*m,J=(o.pos.z+Y)*m,N=rt;
    N.save(),N.clearRect(0,0,150,150),N.beginPath(),N.arc(75,75,74,0,6.283),N.clip(),N.fillStyle="#111",N.fillRect(0,0,150,150),N.drawImage(d,_-v/2,J-v/2,v,v,0,0,150,150),N.translate(75,75),N.rotate(-o.yaw+Math.PI),N.fillStyle="#ffd34a",N.strokeStyle="#1a1a1a",N.lineWidth=2,N.beginPath(),N.moveTo(0,-9),N.lineTo(6,7),N.lineTo(0,3),N.lineTo(-6,7),N.closePath(),N.stroke(),N.fill(),N.restore()
  }
  function w(){
    c&&(c.remove(),c=null),t.input.enabled=!0
  }
  function z(d,m){
    w();
    let v=ut.h;
    return t.input.enabled=!1,t.input.releaseLock&&t.input.releaseLock(),c=v("div",{
      class:"bwPanel",onpointerdown:_=>{
        _.target===c&&w()
      }
    },v("div",{
      class:"bwBox"
    },v("h2",{
      
    },d),m)),document.body.append(c),c
  }
  function W(){
    let d=ut.h,m=H(),v=d("canvas",{
      id:"bwMapCv",width:1024,height:1024
    }),_=v.getContext("2d");
    _.drawImage(m,0,0);
    let J=1024/(2*Y),N=F=>(F+Y)*J;
    _.font="bold 15px system-ui",_.textAlign="center";
    for(let F of Object.values(mt))!F.zone||F.kind==="spare"||(_.fillStyle="rgba(0,0,0,.55)",_.beginPath(),_.arc(N(F.x),N(F.z),4,0,6.283),_.fill(),_.fillStyle="#fff",_.beginPath(),_.arc(N(F.x),N(F.z),2.5,0,6.283),_.fill());
    let ht=[["seireitei",Mt[0],Mt[1]-30],["noble",0,-2720],["rukongai",-820,-700],["karakura",1500,360],["hueco",-1300,640],["quincy",It[0]+60,It[1]+470],["crossroads",0,260]];
    _.font="italic 700 15px Georgia";
    for(let F of Object.values(mt))!F.r||!F.zone||(_.lineWidth=4,_.strokeStyle="rgba(0,0,0,.7)",_.strokeText(F.name,N(F.x),N(F.z)+16),_.fillStyle="#f4ecd8",_.fillText(F.name,N(F.x),N(F.z)+16));
    _.font="italic 800 26px Georgia";
    for(let[F,et,E]of ht)_.lineWidth=5,_.strokeStyle="rgba(0,0,0,.75)",_.strokeText(Ut[F].name,N(et),N(E)),_.fillStyle=Ut[F].col,_.fillText(Ut[F].name,N(et),N(E));
    _.save(),_.translate(N(o.pos.x),N(o.pos.z)),_.rotate(-o.yaw+Math.PI),_.fillStyle="#ffd34a",_.strokeStyle="#000",_.lineWidth=3,_.beginPath(),_.moveTo(0,-16),_.lineTo(11,12),_.lineTo(0,5),_.lineTo(-11,12),_.closePath(),_.stroke(),_.fill(),_.restore();
    let K=d("div",{
      class:"bwTrav"
    },d("b",{
      
    },"Travel to"),...Po.map(([F,et,E,D])=>d("button",{
      "data-zone":F,onclick:()=>{
        w(),I(Ut[F].name,()=>gt(et,E,D))
      }
    },Ut[F].name)),d("small",{
      style:{
        opacity:.7,marginTop:"6px"
      }
    },(Y*2/1e3).toFixed(1)+" km × "+(Y*2/1e3).toFixed(1)+" km · M closes"),d("button",{
      onclick:w
    },"Close"));
    z("Soul Society Map",d("div",{
      class:"bwMapW"
    },v,K)).id="bwMapP"
  }
  function j(d){
    return d.csG||(d.csG=1,d.cs=(d.cs|0)+(d.clan?3:4)),d.cs
  }
  function ct(){
    if(globalThis.__bwc&&globalThis.__bwc.open("roll"))return;
    let d=ut.h,m=t.profile,v=m.bleach||(m.bleach={
      
    });
    if(j(v),!ut.rollWidget)return b("🎲 Clan Spin is not in this build","warn");
    let _=d("p",{
      class:"bwCsI",id:"bwCsInfo"
    }),J=()=>{
      let ht=v.clan&&ut.CLANS[v.clan];
      _.textContent=(ht?"Your Bleach clan: "+ht.name:"No Bleach clan yet")+" · Bleach Clan Spins: "+v.cs
    },N=ut.rollWidget({
      spins:0,firstFree:!0,label:"🎲 Use 1 Bleach Clan Spin",canRoll:()=>v.cs>0,current:()=>v.clan,beforeRoll:()=>(v.cs--,J(),!0),onTake:ht=>{
        (!ut.CLANS||!ut.CLANS[ht]||ut.CLANS[ht].world==="bleach")&&(v.clan=ht),t.saveNow&&t.saveNow(!1)
      },onResult:()=>{
        N.state.first=!0,N.paint(),J()
      }
    });
    J(),z("⚔️ Bleach Clan Spin",d("div",{
      class:"bwCs"
    },d("p",{
      class:"bwCsI"
    },"Only Bleach-world clans spin here. Your ninja clan stays in the ninja world, and this clan only works in the Bleach world."),_,N.el,d("button",{
      onclick:w
    },"Close"))).id="bwClanP"
  }
  function wt(){
    let d=ut.h;
    z("Bleach World",d("div",{
      class:"bwCol"
    },d("button",{
      id:"bwResume",onclick:w
    },"▶ Resume"),d("button",{
      onclick:()=>W()
    },"🗺 World Map"),...x.plugins.flatMap(m=>m.menu&&Et(()=>m.menu(d,w))||[]),d("button",{
      id:"bwClanMenu",onclick:()=>ct()
    },"🎲 Bleach Clan Spin"),d("button",{
      id:"bwToNaruto",onclick:()=>{
        w(),ut.pickWorld?ut.pickWorld(m=>{
          m!=="bleach"&&Pt()
        }):Pt()
      }
    },"🌍 Switch World"),d("button",{
      onclick:()=>{
        w(),Pt(!0),t.quitToMenu&&t.quitToMenu()
      }
    },"⏏ Exit to Main Menu"))).id="bwMenuP"
  }
  function Qs(d,m){
    let ok=(X1,Z1)=>{
      if(!isFinite(X1)||!isFinite(Z1)||Math.abs(X1)>Y-80||Math.abs(Z1)>Y-80)return!1;
      let gy=M(X1,Z1),uy=u(X1,Z1,gy+2);
      if(uy>gy+.7)return!1;
      for(let J of B.near(X1,Z1))if(gy+1<J.y1&&gy+1.7>J.y0&&(J.t===1?Math.hypot(X1-J.x,Z1-J.z)<J.rad+.5:ko(J,X1,Z1,.5)))return!1;
      return!0
    };
    if(ok(d,m))return[d,m];
    for(let r=3;r<80;r+=3)for(let k=0;k<12;k++){
      let a=k/12*6.283,X1=d+Math.cos(a)*r,Z1=m+Math.sin(a)*r;
      if(ok(X1,Z1))return[X1,Z1]
    }
    return[io.crossroads[0],io.crossroads[1]]
  }
  function gt(d,m,v){
    (!isFinite(d)||!isFinite(m))&&(d=io.crossroads[0],m=io.crossroads[1]),d=Math.max(-Y+80,Math.min(Y-80,d)),m=Math.max(-Y+80,Math.min(Y-80,m)),o.pos.set(d,u(d,m)+.05,m),o.vy=0,v!==void 0&&isFinite(v)&&(a.yaw=v,o.yaw=v+Math.PI),x.zone="",x.labT=0
  }
  function St(){
    if(slBwLk()){
      try{
        b("Soul Society is coming soon","warn")
      }
      catch(e){
        
      }
      return
    }
    x.active||(x.entering=Date.now(),k(),t.input.enabled=!1,I("Opening the Veil Gate…",()=>{
      try{
        h||s()
      }catch(v){
        console.warn("bleach world",v),x.entering=0,t.input.enabled=!0,b("⚔️ The Bleach world could not start on this device","warn");return
      }x.entering=0;l();let d=To(t.profile);o.pos||(o.pos=new at.Vector3),o.lock=!1,o.vy=0,x.camOv=null;let sp=Qs(d.x,d.z);gt(sp[0],sp[1],d.yaw),a.pitch=.28,a.dist=7,x.zone="",x.t=0,x.active=!0,SLbwGuard(t),n.WORLD&&(n.WORLD.id="bleach"),document.body.classList.add("bwOn"),t.hud&&t.hud.show(!1),t.touchUi&&t.touchUi.show(!!t.isTouch),t.input.enabled=!0;let m=document.getElementById("bwHint");m.style.opacity=.95,setTimeout(()=>{
        m.style.opacity=0
      },9e3),y(!0);for(let v of x.plugins)v.onEnter&&Et(()=>v.onEnter());x.tried["bw_sr3.js"]||Vt("bw_sr3.js"),x.tried["bwhud3.js"]||Vt("bwhud3.js"),x.tried["bwmenu.js"]||Vt("bwmenu.js"),x.tried["bwcrowd.js"]||Vt("bwcrowd.js"),x.tried["bwanim259.js"]||!(function(){try{return globalThis.SL_BWANIM===!0||globalThis.localStorage&&localStorage.getItem("slBwAnim")==="1"}catch(e){return!1}})()||Vt("bwanim259.js")
    }))
  }
  function Pt(d){
    if(!x.active)return;
    yo(t.profile,o.pos.x,o.pos.z,a.yaw),w();
    for(let v of x.plugins)v.onExit&&Et(()=>v.onExit());
    x.camOv=null,o.lock=!1,o.vy=0;
    let m=()=>{
      x.active=!1,n.WORLD&&(n.WORLD.id="naruto"),document.body.classList.remove("bwOn"),SLbwClean(t),t.playing&&(t.hud&&t.hud.show(!0),t.touchUi&&t.touchUi.show(!!t.isTouch)),t.input.enabled=!0,t.saveNow&&t.saveNow(!1)
    };
    if(d){
      m();
      return
    }
    I("Returning to the Shinobi World…",m)
  }
  function Js(d,m){
    let best="",br=1e9;
    for(let F of Object.values(mt))if(F.r){
      let dd=Math.hypot(F.x-d,F.z-m);
      dd<F.r&&F.r<br&&(br=F.r,best=F.name)
    }
    return best
  }
  let Et=d=>{
    try{
      return d()
    }
    catch(m){
      x.perr||(x.perr=1,console.warn("bleach plugin",m))
    }
    
  };
  function Vt(d){
    return x.tried[d]=1,import(new URL(d+new URL(import.meta.url).search,import.meta.url).href).then(v=>{
      let _=v.attach&&v.attach(Lo)||v;return x.plugins.push(_),x.active&&_.onEnter&&Et(()=>_.onEnter()),_
    }).catch(v=>(console.info("bleach world: no plugin "+d),null))
  }
  function go(d,m){
    if(!x.active)return;
    d=Math.min(d,.05),x.t+=d,o.t+=d;
    for(let pt of x.plugins)pt.update&&Et(()=>pt.update(d,m));
    let v=m.sens||1,_=t.settings&&t.settings.invertY?-1:1;
    a.yaw-=m.look.x*.0042*v,a.pitch=Math.max(-.3,Math.min(1.2,a.pitch+m.look.y*.0035*v*_)),m.zoom&&(a.dist=Math.max(3,Math.min(18,a.dist+m.zoom*(Math.abs(m.zoom)>5?.01:1))));
    let J=o.lock,N=J?0:m.move.x,ht=J?0:m.move.y,K=Math.min(1,Math.hypot(N,ht)),F=-Math.sin(a.yaw),et=-Math.cos(a.yaw),E=Math.cos(a.yaw),D=-Math.sin(a.yaw),nt=F*ht+E*N,tt=et*ht+D*N,yt=Math.hypot(nt,tt)||1;
    nt/=yt,tt/=yt;
    let zt=m.pressed||{
      
    },dt=m.held||{
      
    };
    if(!J&&zt.dodge&&o.dashT<=-.25){
      o.dashT=.22;
      let pt=K>.05?nt:Math.sin(o.yaw),Tt=K>.05?tt:Math.cos(o.yaw);
      o.dashX=pt,o.dashZ=Tt,o.sprint=!0,ut.sfx.dodge&&ut.sfx.dodge()
    }
    o.dashT-=d,K<.1&&o.dashT<0&&(o.sprint=!1);
    let it=(dt.dodge||o.sprint)&&o.dashT<0,bt=0,lt=0,kt=(it?17:9)*K*(o.spd||1);
    if(K>.05){
      bt=nt*kt,lt=tt*kt;
      let Tt=Math.atan2(nt,tt)-o.yaw;
      Tt=Math.atan2(Math.sin(Tt),Math.cos(Tt)),o.yaw+=Tt*Math.min(1,d*14)
    }
    o.dashT>0&&(bt=o.dashX*30,lt=o.dashZ*30,o.yaw=Math.atan2(o.dashX,o.dashZ)),!J&&zt.jump&&o.jumps<2&&(o.vy=o.jumps?9.5:11,o.jumps++,o.grounded=!1,ut.sfx.jump&&ut.sfx.jump()),o.vy-=28*d;
    let Yt=o.pos.x+bt*d,lo=o.pos.z+lt*d,Zt=Y-70;
    o.pos.x=Math.max(-Zt,Math.min(Zt,Yt)),o.pos.z=Math.max(-Zt,Math.min(Zt,lo)),o.pos.y+=o.vy*d,r(o.pos,.45);
    let Jt=u(o.pos.x,o.pos.z,o.pos.y);
    o.pos.y<=Jt?(!o.grounded&&o.vy<-12&&ut.sfx.land&&ut.sfx.land(),o.pos.y=Jt,o.vy=0,o.grounded=!0,o.jumps=0):o.pos.y>Jt+.35?o.grounded=!1:o.vy<=0&&(o.pos.y=Jt,o.vy=0,o.grounded=!0,o.jumps=0),o.speed=Math.hypot(bt,lt),S.root.position.copy(o.pos),S.root.rotation.y=o.yaw,S.animate(d,{
      speed:o.speed,state:o.dashT>0?"dodge":"idle",t:o.t,grounded:o.grounded
    });
    if(!isFinite(o.pos.x+o.pos.y+o.pos.z)||o.pos.y<M(o.pos.x,o.pos.z)-6){
      let sp=isFinite(o.pos.x+o.pos.z)?Qs(o.pos.x,o.pos.z):[io.crossroads[0],io.crossroads[1]];gt(sp[0],sp[1]),o.vy=0,o.speed=0
    }
    isFinite(a.yaw)||(a.yaw=0),isFinite(a.pitch)||(a.pitch=.28),isFinite(o.yaw)||(o.yaw=0),S.root.position.copy(o.pos);
    let eo=o.pos.x,no=o.pos.y+1.6,ao=o.pos.z,$t=Math.cos(a.pitch),Ht=Math.sin(a.yaw)*$t,Kt=Math.sin(a.pitch),to=Math.cos(a.yaw)*$t,Ft=a.dist;
    for(let pt=.15;pt<=1.0001;pt+=.1){
      let Tt=eo+Ht*a.dist*pt,so=no+Kt*a.dist*pt,Bt=ao+to*a.dist*pt,So=!1;
      for(let Qt of B.near(Tt,Bt))if(!(so<Qt.y0||so>Qt.y1+.3)&&(Qt.t===1?Math.hypot(Tt-Qt.x,Bt-Qt.z)<Qt.rad+.3:ko(Qt,Tt,Bt,.3))){
        So=!0;
        break
      }
      if(So){
        Ft=Math.max(1.6,a.dist*(pt-.1));
        break
      }
      
    }
    a.cur=Ft<a.cur?Ft:a.cur+(Ft-a.cur)*Math.min(1,d*4),p.position.set(eo+Ht*a.cur,no+Kt*a.cur,ao+to*a.cur);
    let vo=M(p.position.x,p.position.z)+.6;
    p.position.y<vo&&(p.position.y=vo),p.lookAt(eo,no+.3,ao),x.camOv&&(p.position.set(...x.camOv[0]),p.lookAt(...x.camOv[1])),p.aspect!==innerWidth/innerHeight&&(p.aspect=innerWidth/innerHeight,p.updateProjectionMatrix()),y(!1),O();
    for(let pt of x.plugins)pt.late&&Et(()=>pt.late(d));
    if(x.zT-=d,x.zT<=0){
      x.zT=.5;
      let pt=Ct(o.pos.x,o.pos.z);
      pt!==x.zone&&(x.zone=pt,T(pt),Io(t.profile,pt));
      let ar=Js(o.pos.x,o.pos.z),zc=document.getElementById("bwZone");
      ar!==x.area&&zc&&Ut[pt]&&(x.area=ar,zc.lastChild.textContent=Ut[pt].sub+(ar?" · "+ar:""))
    }
    if(x.labT-=d,x.labT<=0){
      x.labT=.3,x.lzi=0;
      let pt=p.position.x,Tt=p.position.z;
      for(let Bt of X)Bt.visible=Math.hypot(Bt.position.x-pt,Bt.position.z-Tt)<Bt.userData.far;
      let so=LITE?Math.min(q.far+400,1700):q.far+400,mr=Math.min(so,LITE?850:1500),dr=LITE?320:700,cand=[];
      let lq=[];
      for(let Bt of ot){
        let dd=Math.hypot(Bt.userData.c[0]-pt,Bt.userData.c[1]-Tt);
        Bt.visible=Bt.userData.always||dd<(Bt.userData.ter?so:Bt.userData.det?dr:Bt.userData.water?900:mr);
        if(Bt.userData.lz){Bt.visible&&lq.push([dd,Bt]),Bt.visible=!1;continue}
        Bt.visible&&!Bt.userData.always&&!Bt.userData.ter&&cand.push([dd,Bt])
      }
      x.lzq=lq.sort((A2,B2)=>A2[0]-B2[0]);
      let cap=LITE?60:150;
      if(cand.length>cap){
        cand.sort((A2,B2)=>A2[0]-B2[0]);
        for(let k=cap;k<cand.length;k++)cand[k][1].visible=!1
      }
      x.drawn=cand.length
    }
    LZstep();
    x.hudT-=d,x.hudT<=0&&(x.hudT=.12,$()),x.saveT-=d,x.saveT<=0&&(x.saveT=2,yo(t.profile,o.pos.x,o.pos.z,a.yaw))
  }
  function zo(){
    x.active&&i&&!x.plugins.some(d=>d.render&&Et(()=>d.render()))&&t.renderer.render(i,p)
  }
  function LZstep(){
    let q=x.lzq;if(!q||(x.lzi|0)>=q.length)return;
    let t0=performance.now(),bud=LITE?3:5,nr=LITE?200:260;
    while((x.lzi|0)<q.length){
      let[dd,Bt]=q[x.lzi|0];if(dd>nr&&performance.now()-t0>bud)break;x.lzi=(x.lzi|0)+1;
      if(Bt.userData.lz){let f=Bt.userData.lz;Bt.userData.lz=null;try{Bt.geometry=f(),x.lzBuilt=(x.lzBuilt|0)+1}catch(e){Bt.geometry=LZG,x.err||(x.err=1,console.warn("bleach lazy",e))}}
      Bt.geometry!==LZG&&(Bt.visible=!0)
    }
  }
  function No(d){
    let m=t.input.frame();
    m.sens=t.settings.sensitivity;
    try{
      go(d,m)
    }
    catch(v){
      x.err||(x.err=1,console.warn("bleach world",v))
    }
    zo(),t.touchUi&&t.touchUi.update()
  }
  function Fo(d){
    for(let m of x.plugins)if(m.ui&&Et(()=>m.ui(d)))return;
    if(d==="map"){
      c&&c.id==="bwMapP"?w():W();
      return
    }
    (d==="escape"||d==="menu"||d==="inventory"||d==="stats")&&(c?w():SLbwRoute(t,d,null)||wt())
  }
  let Lo={
    get world(){
      return n.WORLD?n.WORLD.id:null
    },canUse:d=>!!(x.active&&d&&(d.world||(typeof d=="string"?d:"naruto"))==="bleach"&&(!n.inWorld||n.inWorld("bleach"))),get T3(){
      return at
    },get D(){
      return ut
    },get scene(){
      return i
    },get camera(){
      return p
    },get renderer(){
      return t.renderer
    },app:t,player:o,get rig(){
      return a
    },ground:(d,m)=>u(d,m),terrain:M,collide:r,toast:b,save:()=>t.saveNow&&t.saveNow(!1),teleport:gt,get hud(){
      return V
    },get kit(){
      return B
    },SPOTS:mt,SPAWNS:io,RACE_ZONE:Co,ZONES:Ut,zoneAt:Ct,areaAt:(d,m)=>Js(d,m),safeSpot:(d,m)=>Qs(d,m),MAP_HALF:Y,WALK,ROADS,get lite(){
      return LITE
    }
  };
  return{
    get active(){
      return x.active
    },enter:St,exit:Pt,update:go,render:zo,frame:No,ui:Fo,view:(d,m,v)=>{
      a.yaw=d,m!==void 0&&(a.pitch=m),v&&(a.dist=a.cur=v)
    },aerial:(d,m)=>{
      x.camOv=d?[d,m]:null
    },plugin:Vt,api:Lo,state:x,openMap:W,openMenu:wt,teleport:gt,get stats(){
      return h?{
        buildMs:x.buildMs,lite:LITE,drawn:x.drawn,tiles:ot.length,cols:B.cols.length,labels:X.length,tris:ot.reduce((d,m)=>d+(m.userData.ter?2048:m.userData.nv!=null?m.userData.nv/3:m.geometry.attributes.position?m.geometry.attributes.position.count/3:0),0),lazyLeft:ot.filter(m=>m.userData.lz).length,lazyBuilt:x.lzBuilt|0
      }
      :null
    }
    
  }
  
}
// ===== up10: keep the Shinobi menus out of the Bleach world =====
// Every Shinobi menu route (Esc, the menu wheel, Tab, the mobile menu button, interact panels) calls
// app.openMenu. While the Bleach world is active that call is routed to the Soul Society pause menu
// or the matching Bleach panel instead, and quitting to the title always leaves the Bleach world first.
function SLbwAct(t){
  return!!(t&&t.bw&&t.bw.active)
}
function SLbwBusy(){
  try{
    let h=globalThis.__sr,s=h&&h.sr;
    return!!(s&&(s.inRealm||s.cine||s.raceOpen))||!!document.querySelector("#srCine.on,#bwFade.on,#srRace")
  }catch(e){
    return!1
  }
}
function SLbwTrim(){
  try{
    let g=document.getElementById("gameMenu");
    if(!g)return;
    g.classList.add("bwGM");
    for(let b of g.querySelectorAll("header button"))b.classList.contains("x")||b.remove();
    for(let b of g.querySelectorAll(".gmBack"))b.remove()
  }catch(e){
    
  }
}
function SLbwRoute(t,tab,opt){
  try{
    if(!SLbwAct(t))return!1;
    let B=t.bw,k=String(tab||"menu").toLowerCase(),H=globalThis.__bwhud&&globalThis.__bwhud.on&&globalThis.__bwhud.panel?globalThis.__bwhud:null,M=globalThis.__bwMenu;
    if(SLbwBusy())return!0;
    k==="settings"||k==="options"||k==="controls"||SLbwKillGM(t);
    if(k==="map"||k==="worldmap")return B.openMap&&B.openMap(),!0;
    if(k==="settings"||k==="options"||k==="controls"){
      if(t.__slOM){
        t.__slOM.call(t,"settings",Object.assign({},opt||{},{solo:!0})),SLbwTrim();return!0
      }
    }
    if(H&&/^(stats|profile|character|me|player)$/.test(k))return H.panel("stats"),!0;
    if(H&&/^(quests?|missions?|journal)$/.test(k))return H.panel("quests"),!0;
    if(H&&/^(ranks?)$/.test(k))return H.panel("ranks"),!0;
    if(H&&/^(trials?)$/.test(k))return H.panel("trials"),!0;
    if(H&&/^(zp|zanpakuto|sword|jutsu)$/.test(k))return H.panel("zp"),!0;
    if(/^(clans?|bloodline|clan_spin|spin)$/.test(k)){
      let c=globalThis.__bwClans;if(c&&c.open)return c.open(),!0
    }
    if(M&&M.open){
      if(M.isOpen&&M.isOpen()){
        (k==="menu"||k==="escape"||k==="inventory")&&M.close();return!0
      }
      return M.open(),!0
    }
    return B.openMenu?(B.openMenu(),!0):!1
  }catch(e){
    console.warn("bleach menu route",e);return!1
  }
}
function SLbwWrap(t){
  let om=t.openMenu;
  if(typeof om=="function"&&!om.__slw){
    t.__slOM=om;
    let f=function(tab,opt){
      try{
        if(SLbwAct(t)&&SLbwRoute(t,tab,opt))return
      }catch(e){
        console.warn("bleach menu guard",e)
      }
      return om.apply(this,arguments)
    };
    f.__slw=1,t.openMenu=f
  }
  let hs=t.hud&&t.hud.show;
  if(typeof hs=="function"&&!hs.__slw){
    let f=function(on){
      return hs.call(this,SLbwAct(t)?!1:on)
    };
    f.__slw=1,t.hud.show=f
  }
  let qm=t.quitToMenu;
  if(typeof qm=="function"&&!qm.__slw){
    let f=function(){
      try{
        SLbwAct(t)&&t.bw.exit(!0)
      }catch(e){
        console.warn("bleach quit",e)
      }
      return qm.apply(this,arguments)
    };
    f.__slw=1,t.quitToMenu=f
  }
}
function SLbwGuard(t){
  try{
    if(!t)return;
    SLbwWrap(t);
    if(!document.getElementById("bwGuardCss")){
      let s=document.createElement("style");
      s.id="bwGuardCss",s.textContent="body.bwOn.bwModal #bwhRoot,body.bwOn.bwModal #srHud,body.bwOn.bwModal #srHint{visibility:hidden}body.bwOn #wheel{display:none!important}"+SLbwHide.map(q=>"body.bwOn "+q).join(",")+"{display:none!important}",document.head.append(s)
    }
    try{
      for(let id of["gameMenu","shopModal","slotModal"]){let g=document.getElementById(id);g&&(t.closeMenu&&t.closeMenu(),g.remove())}t.menuOpen=!1,t.input&&(t.input.enabled=!0,t.input.relock&&t.input.relock())
    }catch(e){
      
    }
    try{
      t.hud&&t.hud.dialogOpen&&t.hud.closeDialog&&t.hud.closeDialog()
    }catch(e){
      
    }
    SLbwSweep(t);
    try{
      if(!t.__slMO&&typeof MutationObserver=="function"){
        t.__slMO=new MutationObserver(()=>SLbwAct(t)&&SLbwSweep(t));
        for(let r of[document.getElementById("ui"),document.body])r&&t.__slMO.observe(r,{childList:!0})
      }
    }catch(e){
      
    }
    t.__slNP=0,t.__slWd||(t.__slWd=setInterval(()=>SLbwWatch(t),300))
  }catch(e){
    console.warn("bleach guard",e)
  }
}
function SLbwWatch(t){
  try{
    if(!SLbwAct(t)){
      document.body.classList.remove("bwModal");return
    }
    SLbwWrap(t);
    if(document.getElementById("mainMenu")||t.playing===!1&&++t.__slNP>3){
      t.__slNP=0,t.bw.exit(!0);return
    }
    t.playing!==!1&&(t.__slNP=0);
    SLbwSweep(t);
    document.body.classList.toggle("bwModal",!!document.querySelector("#gameMenu,#shopModal,#slotModal,.modal.show"))
  }catch(e){
    
  }
}
// up13: every Shinobi menu or modal that reaches the screen while the Bleach world is active is
// closed at once (a MutationObserver sees it before the next frame) and the Bleach pause menu opens
// instead. The only Shinobi window allowed is the trimmed Settings page the Bleach menu asks for.
var SLbwHide=["#hud .hudBtns","#wheelBtn","#wheelBtnTouch","#touch .tmenu [data-sys=\"inventory\"]","#scInd","#menuPeek",".sqHud",".gkHud",".colHud"],
SLbwBad=["slotModal","slotEdModal","menuPeekModal","menuSpinModal","rerollModal","elRollModal","rinRecordModal","storeModal","updateLog"];
function SLbwGMok(g){
  try{
    if(!g.classList.contains("bwGM"))return!1;
    if(g.querySelector(".gm2Icons,.tabs button,.gmBack"))return!1;
    let l=g.querySelector(".gmTtl");
    return!l||/settings/i.test(l.textContent||"")
  }catch(e){
    return!1
  }
}
function SLbwKillGM(t){
  let g=document.getElementById("gameMenu");
  if(!g)return!1;
  g.style.display="none",g.classList.remove("show"),g.id="gameMenuGone",g.remove();
  try{
    t.menuOpen=!1,t.input&&(t.input.enabled=!0)
  }catch(e){
    
  }
  return!0
}
function SLbwSweep(t){
  try{
    if(!SLbwAct(t))return;
    let hit=!1,g=document.getElementById("gameMenu");
    g&&!SLbwGMok(g)&&(SLbwKillGM(t),hit=!0);
    for(let id of SLbwBad){
      let m=document.getElementById(id);
      m&&(m.style.display="none",m.classList.remove("show"),m.remove(),hit=!0)
    }
    try{
      t.wheelOpen&&t.wheel&&t.wheel.close&&(t.wheel.close(),hit=!0)
    }catch(e){
      
    }
    try{
      t.hud&&t.hud.dialogOpen&&t.hud.closeDialog&&t.hud.closeDialog()
    }catch(e){
      
    }
    if(hit){
      t.__slSw=(t.__slSw||0)+1;
      let M=globalThis.__bwMenu;
      M&&M.isOpen&&M.isOpen()||setTimeout(()=>SLbwAct(t)&&SLbwRoute(t,"menu"),0)
    }
  }catch(e){
    
  }
}
function SLbwClean(t){
  try{
    let M=globalThis.__bwMenu;M&&M.close&&M.close()
  }catch(e){
    
  }
  try{
    for(let s of["#bwm.pause","#bwmFull",".bwPanel","#bwhPanel","#srTalk"])for(let e of document.querySelectorAll(s))e.remove();
    for(let s of["#srHint","#srFlash"]){
      let e=document.querySelector(s);e&&(e.style.opacity=0,s==="#srHint"&&(e.style.display="none"))
    }
    document.body.classList.remove("bwModal","bwhQuiet","bwhBoss","cineOn");
    let c=document.getElementById("srCine");c&&c.classList.remove("on");
    t&&(t.menuOpen=!1);
    let g=document.getElementById("gameMenu");g&&g.classList.contains("bwGM")&&g.remove()
  }catch(e){
    console.warn("bleach clean",e)
  }
}

export{
  se as create,ae as picker,SLbwGuard as __guard,SLbwSweep as __guardSweep,SLbwWrap as __guardWrap,SLbwRoute as __guardRoute,SLbwHide as __guardHide
};

