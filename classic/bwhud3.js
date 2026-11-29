var pt={
  aggressive:{
    label:"Aggressive",likes:{
      bold:9,honest:3,humble:-6,defiant:6
    },voice:"a rough, growling voice"
  },calm:{
    label:"Calm",likes:{
      bold:-2,honest:9,humble:5,defiant:-6
    },voice:"a quiet, level voice"
  },arrogant:{
    label:"Arrogant",likes:{
      bold:6,honest:-2,humble:8,defiant:-8
    },voice:"a cold, amused voice"
  },wise:{
    label:"Wise",likes:{
      bold:-3,honest:8,humble:7,defiant:-4
    },voice:"an old, patient voice"
  },playful:{
    label:"Playful",likes:{
      bold:6,honest:2,humble:-3,defiant:8
    },voice:"a bright, teasing voice"
  },bloodthirsty:{
    label:"Bloodthirsty",likes:{
      bold:9,honest:-2,humble:-8,defiant:7
    },voice:"a hungry whisper"
  },mysterious:{
    label:"Mysterious",likes:{
      bold:2,honest:6,humble:6,defiant:3
    },voice:"a voice like it comes from far away"
  },protective:{
    label:"Protective",likes:{
      bold:2,honest:9,humble:4,defiant:-7
    },voice:"a warm, steady voice"
  },manipulative:{
    label:"Manipulative",likes:{
      bold:4,honest:-4,humble:3,defiant:8
    },voice:"a smooth, smiling voice"
  },silent:{
    label:"Silent",likes:{
      bold:4,honest:7,humble:5,defiant:-3
    },voice:"almost no voice at all"
  }
  
},Rt=Object.keys(pt),C={
  fire:{
    label:"Fire",col:16738847,col2:16765562,rar:0,verbs:["Burn","Scorch","Blaze"],kit:[{
      id:"f1",name:"Ember Arc",icon:"🔥",cost:14,cd:3,kind:"proj",dmg:34,r:1.1
    },{
      id:"f2",name:"Pyre Bloom",icon:"🌋",cost:26,cd:8,kind:"nova",dmg:52,r:6.5
    },{
      id:"f3",name:"Sunfall Cut",icon:"☀️",cost:38,cd:14,kind:"beam",dmg:78,r:18
    }]
  },water:{
    label:"Water",col:3123455,col2:12577023,rar:0,verbs:["Drown","Flow","Surge"],kit:[{
      id:"w1",name:"Tide Lash",icon:"🌊",cost:12,cd:2.5,kind:"proj",dmg:28,r:1.3
    },{
      id:"w2",name:"Whirlpool Ring",icon:"🌀",cost:26,cd:9,kind:"field",dmg:12,r:6
    },{
      id:"w3",name:"Deluge Wall",icon:"💧",cost:36,cd:14,kind:"nova",dmg:70,r:8
    }]
  },lightning:{
    label:"Lightning",col:10475775,col2:16777215,rar:0,verbs:["Strike","Thunder","Split"],kit:[{
      id:"l1",name:"Arc Needle",icon:"⚡",cost:12,cd:2,kind:"proj",dmg:30,r:.8
    },{
      id:"l2",name:"Thunder Step",icon:"🌩",cost:22,cd:6,kind:"dash",dmg:46,r:12
    },{
      id:"l3",name:"Heaven Splitter",icon:"🗲",cost:40,cd:15,kind:"beam",dmg:82,r:20
    }]
  },ice:{
    label:"Ice",col:10480383,col2:15400191,rar:0,verbs:["Freeze","Still","Frost"],kit:[{
      id:"i1",name:"Frost Fang",icon:"❄️",cost:12,cd:2.5,kind:"proj",dmg:26,r:1,slow:2
    },{
      id:"i2",name:"Glacier Bloom",icon:"🧊",cost:26,cd:9,kind:"nova",dmg:40,r:6,freeze:1.6
    },{
      id:"i3",name:"White Silence",icon:"🌨",cost:38,cd:15,kind:"field",dmg:18,r:9,slow:3
    }]
  },speed:{
    label:"Speed",col:14221162,col2:16777215,rar:0,verbs:["Run","Outpace","Vanish"],kit:[{
      id:"s1",name:"Thousand Cuts",icon:"💨",cost:14,cd:3,kind:"dash",dmg:36,r:9
    },{
      id:"s2",name:"Afterimage Rush",icon:"👥",cost:24,cd:8,kind:"clone",dmg:20,r:6
    },{
      id:"s3",name:"Zero Distance",icon:"⏩",cost:30,cd:12,kind:"buff",dmg:0,r:0,dur:6
    }]
  },gravity:{
    label:"Gravity",col:9071615,col2:2756704,rar:2,verbs:["Crush","Kneel","Fall"],kit:[{
      id:"g1",name:"Weight of Heaven",icon:"🪨",cost:16,cd:3.5,kind:"nova",dmg:30,r:5,pull:1
    },{
      id:"g2",name:"Singularity",icon:"🕳",cost:30,cd:10,kind:"field",dmg:14,r:7,pull:1
    },{
      id:"g3",name:"Collapse",icon:"🌑",cost:40,cd:16,kind:"beam",dmg:76,r:16
    }]
  },shadow:{
    label:"Shadow",col:3811925,col2:11832575,rar:2,verbs:["Swallow","Darken","Hide"],kit:[{
      id:"h1",name:"Shade Spikes",icon:"🌘",cost:14,cd:3,kind:"nova",dmg:32,r:4.5
    },{
      id:"h2",name:"Umbral Step",icon:"👤",cost:20,cd:6,kind:"warp",dmg:44,r:14
    },{
      id:"h3",name:"Night Tide",icon:"🌚",cost:36,cd:14,kind:"field",dmg:16,r:8
    }]
  },blood:{
    label:"Blood",col:13635626,col2:16747162,rar:2,verbs:["Bleed","Drink","Feed"],kit:[{
      id:"b1",name:"Crimson Thread",icon:"🩸",cost:10,cd:2.5,kind:"proj",dmg:26,r:1,drain:.4
    },{
      id:"b2",name:"Hemorrhage Bloom",icon:"🌹",cost:24,cd:9,kind:"nova",dmg:46,r:6,drain:.3
    },{
      id:"b3",name:"Scarlet Pact",icon:"🫀",cost:0,cd:16,kind:"buff",dmg:0,r:0,dur:8,hpCost:.12
    }]
  },illusion:{
    label:"Illusion",col:16751592,col2:12124148,rar:3,verbs:["Dream","Deceive","Mirror"],kit:[{
      id:"u1",name:"Mirror Petals",icon:"🌸",cost:14,cd:3,kind:"proj",dmg:24,r:1.2,confuse:1.5
    },{
      id:"u2",name:"False Self",icon:"🎭",cost:24,cd:9,kind:"clone",dmg:30,r:6
    },{
      id:"u3",name:"Waking Dream",icon:"💫",cost:38,cd:15,kind:"field",dmg:12,r:8,confuse:3
    }]
  },spatial:{
    label:"Spatial",col:7012312,col2:16777215,rar:3,verbs:["Fold","Sever","Open"],kit:[{
      id:"p1",name:"Rift Cut",icon:"✂️",cost:14,cd:3,kind:"beam",dmg:30,r:9
    },{
      id:"p2",name:"Fold Step",icon:"🔷",cost:18,cd:5,kind:"warp",dmg:40,r:16
    },{
      id:"p3",name:"World Seam",icon:"🌐",cost:40,cd:16,kind:"nova",dmg:72,r:8
    }]
  }
  
},zt=Object.keys(C),ft={
  rain_city:{
    label:"Endless Rainy City",sky:3819096,fog:4871784,floor:2764856,accent:10467544,fx:"rain",fit:["water","calm","silent","mysterious"]
  },burning:{
    label:"Burning Kingdom",sky:2755076,fog:5904904,floor:2757648,accent:16738847,fx:"embers",fit:["fire","aggressive","bloodthirsty","arrogant"]
  },islands:{
    label:"Floating Islands",sky:9423103,fog:13165823,floor:6261322,accent:16777215,fx:"motes",fit:["speed","lightning","playful","wise"]
  },frozen:{
    label:"Frozen Ocean",sky:12572911,fog:14675706,floor:14085366,accent:10480383,fx:"snow",fit:["ice","calm","silent","protective"]
  },inverted:{
    label:"Inverted City",sky:1709104,fog:2760776,floor:3814480,accent:7012312,fx:"motes",fit:["spatial","gravity","manipulative","mysterious"]
  },blood_sky:{
    label:"Blood-Red Sky",sky:4850704,fog:6949400,floor:1706508,accent:16719936,fx:"ash",fit:["blood","bloodthirsty","aggressive","manipulative"]
  },temple:{
    label:"Ancient Temple",sky:6969920,fog:9075288,floor:8022608,accent:16765562,fx:"motes",fit:["wise","protective","calm","gravity"]
  },desert:{
    label:"Endless Desert",sky:15251576,fog:15779984,floor:14198888,accent:16773312,fx:"sand",fit:["fire","speed","arrogant","silent"]
  },forest:{
    label:"Dark Forest",sky:660492,fog:1319962,floor:1714714,accent:9109402,fx:"fireflies",fit:["shadow","illusion","mysterious","playful"]
  },broken:{
    label:"Broken Dimension",sky:525327,fog:1706538,floor:2366004,accent:16751592,fx:"shards",fit:["spatial","illusion","shadow","manipulative"]
  }
  
},qt=Object.keys(ft);
var y=(()=>{
  let o=[{
    id:"academy",name:"Academy Student",req:{
      
    }
  },{
    id:"unseated",name:"Unseated Officer",req:{
      xp:120,quests:["sr_entrance"],trials:["academy_exam"]
    }
  }];for(let t=20;t>=3;t--){
    let a=20-t,e={
      xp:300+a*150+a*a*12
    };t===20&&(e.quests=["sr_first_hollow"]),t===17&&(e.zp={
      whisper:!0
    }),t===15&&(e.kills=12),t===12&&(e.zp={
      named:!0
    }),t===10&&(e.zp={
      shikai:!0
    }),t===6&&(e.kills=40,e.trials=["tq_parry","tq_shunpo","tq_kido"]),o.push({
      id:"seat"+t,seat:t,name:"Seated Officer · "+ut(t)+" Seat",req:e
    })
  }return o.push({
    id:"lieutenant",name:"Lieutenant",req:{
      xp:4600,zp:{
        shikai:!0,mastery:30
      },kills:60,quests:["sr_shikai"]
    }
  }),o.push({
    id:"captain",name:"Captain",req:{
      xp:7800,zp:{
        shikai:!0,mastery:70,rematch:1
      },kills:100
    }
  }),o.push({
    id:"master",name:"Captain · Mastery",req:{
      xp:12e3,zp:{
        mastery:100,rematch:2
      },kills:160
    }
  }),o
})();
function ut(o){
  return o+(o%10===1&&o!==11?"st":o%10===2&&o!==12?"nd":o%10===3&&o!==13?"rd":"th")
}
var bt=2;
function E(o,t=(o.rank|0)+1){
  let a=y[t];
  if(!a)return null;
  let e=a.req,r=[];
  e.xp&&o.xp<e.xp&&r.push({
    what:"Soul XP",have:o.xp|0,need:e.xp
  });
  for(let i of e.quests||[])o.quests[i]&&o.quests[i].done||r.push({
    what:"Quest: "+(L[i]?L[i].name:i),have:0,need:1
  });
  for(let i of e.trials||[])o.trials[i]||r.push({
    what:"Trial: "+(N[i]||i),have:0,need:1
  });
  e.kills&&o.kills<e.kills&&r.push({
    what:"Hollows purified",have:o.kills|0,need:e.kills
  });
  let n=e.zp||{
    
  };
  return n.whisper&&!o.flags.whisper&&r.push({
    what:"Hear your Zanpakuto",have:0,need:1
  }),n.named&&!o.named&&r.push({
    what:"Learn your Zanpakuto's name",have:0,need:1
  }),n.shikai&&!o.shikai&&r.push({
    what:"Awaken Shikai",have:0,need:1
  }),n.mastery&&(o.mastery|0)<n.mastery&&r.push({
    what:"Shikai mastery",have:o.mastery|0,need:n.mastery
  }),n.rematch&&(o.rematch|0)<n.rematch&&r.push({
    what:"Defeat your spirit again (rematch "+n.rematch+")",have:o.rematch|0,need:n.rematch
  }),r
}
function A(o){
  return Math.round(10+(o.rank|0)*4+(o.shikai?18:0)+(o.mastery|0)*.25)
}
var L={
  sr_entrance:{
    name:"Academy Entrance",main:1,steps:["Talk to Instructor Hayame at the Academy","Training dummies: land a 4-hit combo, a heavy, a perfect block and a Flash Step"],xp:80
  },sr_first_hollow:{
    name:"First Hollow",main:2,steps:["Purify 3 Hollows in the Outer Reaches, past the South Gate"],xp:120
  },sr_whisper:{
    name:"The Zanpakuto's First Whisper",main:3,steps:["Purify 2 more Hollows with your sword","Listen: the blade is speaking"],xp:60
  },sr_meditate:{
    name:"Meditation",main:4,steps:["Meditate in a safe place (R)","Walk up to your spirit and speak with it"],xp:80
  },sr_name:{
    name:"Learn Its Name",main:5,steps:["Earn its trust (talks + training): 60 trust","Reach the 20th Seat","Hear its name"],xp:150
  },sr_challenge:{
    name:"The Challenge",main:6,steps:["Accept your spirit's challenge","Defeat your Zanpakuto spirit"],xp:300
  },sr_shikai:{
    name:"Shikai",main:7,steps:["Release Shikai (Y) in the world","Purify a Hollow with a Shikai ability"],xp:200
  },tq_parry:{
    name:"Training: Perfect Guard",steps:["Perfect-block 5 attacks (block the moment a hit lands)"],xp:90,need:5,stat:"perfect"
  },tq_shunpo:{
    name:"Training: Flash Step",steps:["Flash Step 12 times"],xp:70,need:12,stat:"flash"
  },tq_kido:{
    name:"Training: Kido",steps:["Hit enemies with Kido 6 times"],xp:90,need:6,stat:"kido"},sr_cull:{     name:"Cull the Reach",main:8,steps:["Purify 12 Hollows anywhere in the Soul Society"],xp:220,need:12   },sr_kidocorp:{     name:"Kido Corps Recommendation",main:9,steps:["Land 15 Kido hits"],xp:260,need:15   },sr_boss:{     name:"The Rift Scar Menos",main:10,steps:["Find the Rift Scar, far south past the fields","Defeat the Abyssal Menos"],xp:500   }},xt=["sr_entrance","sr_first_hollow","sr_whisper","sr_meditate","sr_name","sr_challenge","sr_shikai","sr_cull","sr_kidocorp","sr_boss"],mt=["tq_parry","tq_shunpo","tq_kido"],N={
  academy_exam:"Academy combat exam",tq_parry:"Perfect Guard",tq_shunpo:"Flash Step",tq_kido:"Kido"
};
function B(o){
  if(!o||!o.race)return[];
  let t=o.quests||{
    
  },a=[],e=xt.find(n=>!(t[n]&&t[n].done));
  if(e&&!t[e]&&a.push(e),!!(t.sr_entrance&&t.sr_entrance.done)||!!(o.trials&&o.trials.academy_exam))for(let n of mt)t[n]||a.push(n);
  return a
}
var D=60;
function I(o){
  let t=[];
  return o.trust<D&&t.push("trust "+o.trust+"/"+D),(o.rank|0)<bt&&t.push("reach the 20th Seat"),o.flags.whisper||t.push("hear its whisper first"),t
}
var W={
  seireitei:"白蓮城",noble:"金台",rukongai:"外郷",quincy:"銀弓",crossroads:"帳門",karakura:"水原町",hueco:"蒼原",realm:"心象界"
},P={
  name:"Inner World",sub:"Your Zanpakutō’s world",col:"#e8d9a0"
};
function K(o,t,a,e,r,n,i=75){
  if(n)return{
    id:"realm",kanji:W.realm,title:P.name,sub:P.sub,col:P.col
  };
  let l=o[a];
  if(!l)return{
    id:"",kanji:"",title:"Bleach World",sub:"",col:"#fff"
  };
  let d=null,s=i;
  for(let h of t||[]){
    if(!h||!h.name||h.zone&&h.zone!==a)continue;
    let p=Math.hypot(h.x-e,h.z-r);
    p<s&&(s=p,d=h)
  }
  return{
    id:a,kanji:W[a]||"",title:l.name,sub:l.sub+(d?" · "+d.name:""),col:l.col
  }
  
}
function Z(o){
  let t=String(o||"").trim().toUpperCase();
  return/^[1-9]$/.test(t)?"jutsu"+t:t==="0"?"jutsu10":{
    Y:"formUp",F:"throw",V:"sage"
  }
  [t]||null
}
function _(o,t){
  return!o||typeof o!="string"?t||"":o.replace(/^Shift\+/,"⇧").replace(/^Digit/,"").replace(/^Key/,"").replace(/^Numpad/,"N").replace(/^(Shift|Control|Alt)(Left|Right)$/,"$1").replace(/^Space$/,"Space")
}
var G={
  
};
for(let[o,t]of Object.entries(C))for(let a of t.kit)G[a.name]={
  kind:a.kind,type:o
};
function V(o){
  let t=String(o||"");
  if(/Shakkaho/i.test(t))return{
    ic:"orb"
  };
  if(/Hainawa|Bakudo/i.test(t))return{
    ic:"rope"
  };
  if(/Byakurai/i.test(t))return{
    ic:"bolt"
  };
  if(/Flash Step|Shunpo/i.test(t))return{
    ic:"step"
  };
  if(/flare/i.test(t))return{
    ic:"flare"
  };
  if(/Release Shikai|^Seal$/i.test(t))return{
    ic:"blade"
  };
  let a=G[t];
  return a?{
    ic:a.kind,type:a.type
  }
  :{
    ic:"rune"
  }
  
}
var T=o=>o>0?o<1?o:1:0;
function Y(o){
  let t=o.rank|0,a=E(o),e=y[t]&&y[t].req.xp||0,r=y[t+1];
  if(!r)return{
    f:1,txt:"MAX"
  };
  let n=r.req.xp||e,i=o.xp|0,l=!a||!a.some(d=>d.what==="Soul XP");
  return{
    f:l?1:T((i-e)/Math.max(1,n-e)),txt:i+" / "+n,ready:l
  }
  
}
var gt=A({
  rank:y.length-1,shikai:1,mastery:100
});
function U(o,t){
  let a=Math.round(A(o)*(t?1.2:1));
  return{
    v:a,f:T(a/(gt*1.2))
  }
  
}
var wt=.8;
function X(o,t,a,e){
  return!o||!o.shikai?{
    has:!1,why:o?o.named?"Win your spirit’s challenge":"Learn your Zanpakutō’s name"+(I(o).length?" ("+I(o).join(", ")+")":""):""
  }
  :{
    has:!0,rel:!!t,mastery:Math.max(0,Math.min(100,o.mastery|0)),trust:o.trust|0,dur:t?Math.max(0,a)/wt:null,f:t?T(a/e):1
  }
  
}
function J(o){
  return o==null?"":(o=Math.round(o),Math.floor(o/60)+":"+String(o%60).padStart(2,"0"))
}
function tt(o){
  let t=[];
  for(let[a,e]of Object.entries(L)){
    let r=o&&o.quests&&o.quests[a];
    r&&t.push({
      id:a,name:e.name,done:!!r.done,step:r.step|0,steps:e.steps,n:r.n|0,need:r.need|0,main:e.main|0
    })
  }
  return t.sort((a,e)=>a.done-e.done||(a.main||99)-(e.main||99))
}
function $(o){
  let t=o.rank|0;
  return{
    cur:y[t],next:y[t+1]||null,needs:E(o)||[],idx:t,total:y.length
  }
  
}
function et(o){
  return Object.entries(N).map(([t,a])=>({
    id:t,name:a,done:!!(o.trials&&o.trials[t])
  }))
}
function ot(o,t,a,e,r){
  if(!o)return null;
  if(o.sr_boss&&!o.sr_boss.done&&o.sr_boss.step===0){let n=1e9,i=null;for(let l of a||[]){if(!l.boss)continue;let d=Math.hypot(l.x-e,l.z-r);d<n&&(n=d,i=l)}return i?{x:i.x,z:i.z,name:"Rift Scar"}:null}if(o.sr_entrance&&!o.sr_entrance.done)return t?{
    x:t.x,z:t.z,name:"Academy"
  }
  :null;
  if(o.sr_first_hollow&&!o.sr_first_hollow.done||o.sr_whisper&&!o.sr_whisper.done&&o.sr_whisper.step===0||o.sr_shikai&&!o.sr_shikai.done&&o.sr_shikai.step===1){
    let n=1e9,i=null;
    for(let l of a||[]){
      let d=Math.hypot(l.x-e,l.z-r);
      d<n&&(n=d,i=l)
    }
    return i?{
      x:i.x,z:i.z,name:i.name||"Hollow grounds"
    }
    :null
  }
  return null
}
var at=[{
  id:"travel",label:"Veil Gate · travel (world map)",act:"map",ui:"map"
},{
  id:"shikai",label:"Release / seal Shikai",act:"formUp"
},{
  id:"bankai",label:"Bankai · release / seal (in Shikai)",act:"formDown"
},{
  id:"realm",label:"Meditate · Inner World",act:"realm"
},{
  id:"flash",label:"Flash Step",act:"throw"
},{
  id:"kido",label:"Kidō spells",act:"jutsu1",range:["jutsu1","jutsu3"]
},{
  id:"skit",label:"Shikai moves",act:"jutsu4",range:["jutsu4","jutsu6"]
},{
  id:"flare",label:"Reiatsu flare",act:"sage"
},{
  id:"atk",label:"Attack / heavy",act:"light",pair:"heavy"
},{
  id:"block",label:"Block (hold)",act:"block"
},{
  id:"dash",label:"Dash · sprint",act:"dodge"
},{
  id:"talk",label:"Talk",act:"interact"
}];
function it(o,t,a){
  return o==="bankai"?t&&t.bankai?a?{
    on:!0
  }:{
    on:!1,why:"release Shikai first"
  }:{
    on:!1,why:"needs Lieutenant + 70 mastery"
  }
  :!t||!t.race?{
    on:o==="travel",why:"choose your path"
  }
  :o==="shikai"?t.shikai?{
    on:!0
  }
  :{
    on:!1,why:"locked"
  }
  :o==="skit"?t.shikai?a?{
    on:!0
  }
  :{
    on:!1,why:"release Shikai first"
  }
  :{
    on:!1,why:"locked"
  }
  :o==="realm"?t.flags&&t.flags.whisper?{
    on:!0
  }
  :{
    on:!1,why:"locked"
  }
  :{
    on:!0
  }
  
}
function nt(o,t){
  let a=e=>_(o&&o[e],kt[e]);
  return t.never?"":t.ui==="map"?a("map"):t.range?a(t.range[0])+"–"+a(t.range[1]):t.pair?a(t.act)+" / "+a(t.pair):a(t.act)
}
var kt={
  map:"M",formUp:"Y",formDown:"U",realm:"R",throw:"F",jutsu1:"1",jutsu3:"3",jutsu4:"4",jutsu6:"6",sage:"V",light:"J",heavy:"K",block:"Q",dodge:"Shift",interact:"E"
};
var g=o=>`<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${o}</svg>`,z=(o,t)=>`<defs><radialGradient id="${o}" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="${t}"/><stop offset="1" stop-color="${t}" stop-opacity="0"/></radialGradient></defs>`,F={
  orb:(o="#ff3b2f")=>g(z("go",o)+`<path d="M6 40 C14 34 18 30 22 26" stroke="${o}" stroke-width="5" stroke-linecap="round" fill="none" opacity=".55"/><path d="M9 44 C17 37 21 33 24 29" stroke="#ffb27a" stroke-width="2" stroke-linecap="round" fill="none" opacity=".7"/><circle cx="30" cy="20" r="15" fill="url(#go)"/><circle cx="30" cy="20" r="7" fill="#fff6e8"/>`),rope:(o="#ffd34a")=>g(`<g fill="none" stroke="${o}" stroke-width="3.2" stroke-linecap="round"><ellipse cx="24" cy="15" rx="15" ry="5"/><ellipse cx="24" cy="24" rx="15" ry="5"/><ellipse cx="24" cy="33" rx="15" ry="5"/></g><path d="M9 15 L9 33 M39 15 L39 33" stroke="#7a5a10" stroke-width="2"/><circle cx="24" cy="24" r="3" fill="#fff3c0"/>`),bolt:(o="#dfe9ff")=>g(z("gb","#9fc8ff")+`<circle cx="34" cy="14" r="12" fill="url(#gb)"/><path d="M36 6 L24 21 L30 22 L14 42 L20 26 L14 25 Z" fill="${o}" stroke="#6a8cff" stroke-width="1.6" stroke-linejoin="round"/>`),step:(o="#dff3ff")=>g(`<g stroke-linecap="round"><path d="M4 18 H22 M2 26 H18 M6 34 H20" stroke="${o}" stroke-width="2.6" opacity=".55"/></g><path d="M26 10 C34 10 38 16 36 22 C35 26 38 30 42 32 L36 38 C30 34 27 30 27 26 C27 22 22 18 20 14 Z" fill="${o}" opacity=".95"/><path d="M28 13 C33 14 35 18 33 22" stroke="#6aa9d8" stroke-width="2" fill="none"/>`),flare:(o="#b9a6ff")=>g(z("gf",o)+`<circle cx="24" cy="24" r="21" fill="url(#gf)"/><g fill="none" stroke="${o}" stroke-width="2.4"><circle cx="24" cy="24" r="9"/><circle cx="24" cy="24" r="15" stroke-dasharray="4 4"/></g><path d="M24 2 V9 M24 39 V46 M2 24 H9 M39 24 H46" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>`),blade:(o="#e8e8f0")=>g(`<path d="M41 5 L15 31 L12 30 L39 4 Z" fill="${o}" stroke="#20232e" stroke-width="1.2"/><path d="M38 6 L15 29" stroke="#fff" stroke-width="1" opacity=".8"/><rect x="9" y="29" width="11" height="4" rx="1.5" transform="rotate(-45 14.5 31)" fill="#c8a64a"/><path d="M13 33 L6 40" stroke="#1a1a1a" stroke-width="5" stroke-linecap="round"/><path d="M12 34 L7 39" stroke="#b02020" stroke-width="1.6" stroke-dasharray="2 2"/>`),proj:(o="#ff3b2f")=>g(`<path d="M8 40 C10 20 24 8 42 6 C30 12 22 22 20 40 Z" fill="${o}" opacity=".9"/><path d="M12 38 C15 22 26 12 38 9" stroke="#fff" stroke-width="2" fill="none" opacity=".85"/><path d="M4 44 C6 30 12 22 18 17" stroke="${o}" stroke-width="2" fill="none" opacity=".45"/>`),nova:(o="#ff6a1f")=>g(z("gn",o)+`<circle cx="24" cy="24" r="22" fill="url(#gn)"/><path d="M24 4 L27 18 L40 10 L31 22 L45 26 L30 28 L37 41 L24 32 L12 42 L18 28 L3 25 L17 21 L9 9 L21 18 Z" fill="${o}" opacity=".85"/><circle cx="24" cy="24" r="5" fill="#fff"/>`),dash:(o="#9fd8ff")=>g(`<path d="M6 16 H20 M3 24 H18 M6 32 H20" stroke="${o}" stroke-width="2.4" stroke-linecap="round" opacity=".6"/><path d="M20 10 L44 24 L20 38 L26 24 Z" fill="${o}"/><path d="M24 15 L38 24" stroke="#fff" stroke-width="1.6"/>`),beam:(o="#ffd27a")=>g(z("gm",o)+`<circle cx="10" cy="24" r="9" fill="url(#gm)"/><path d="M10 18 L46 13 L46 35 L10 30 Z" fill="${o}" opacity=".85"/><path d="M12 22 L46 21 L46 27 L12 26 Z" fill="#fff"/>`),field:(o="#2fa8ff")=>g(`<path d="M24 24 m0 -3 a3 3 0 1 1 -3 3 a7 7 0 0 1 7 -7 a11 11 0 0 1 11 11 a15 15 0 0 1 -15 15 a19 19 0 0 1 -19 -19" fill="none" stroke="${o}" stroke-width="3.2" stroke-linecap="round"/><circle cx="24" cy="24" r="2.5" fill="#fff"/>`),buff:(o="#ffd34a")=>g(`<path d="M24 4 L36 16 L30 16 L30 22 L18 22 L18 16 L12 16 Z" fill="${o}"/><path d="M10 30 L24 22 L38 30 M10 38 L24 30 L38 38" fill="none" stroke="${o}" stroke-width="3.2" stroke-linejoin="round" opacity=".8"/><path d="M8 46 H40" stroke="${o}" stroke-width="2" opacity=".5"/>`),clone:(o="#c8b6ff")=>g(`<g fill="${o}"><circle cx="17" cy="13" r="6" opacity=".45"/><path d="M8 42 C8 28 12 22 17 22 C22 22 26 28 26 42 Z" opacity=".45"/><circle cx="30" cy="13" r="6"/><path d="M21 42 C21 28 25 22 30 22 C35 22 39 28 39 42 Z"/></g>`),warp:(o="#7fe3ff")=>g(`<ellipse cx="24" cy="24" rx="12" ry="19" fill="none" stroke="${o}" stroke-width="3.2"/><ellipse cx="24" cy="24" rx="6" ry="12" fill="${o}" opacity=".35"/><path d="M4 24 H16 M32 24 H44" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="3 3"/>`),rune:(o="#ff3b2f")=>g(`<path d="M24 4 L42 24 L24 44 L6 24 Z" fill="none" stroke="${o}" stroke-width="3"/><path d="M24 13 V35 M15 24 H33" stroke="${o}" stroke-width="2.4"/>`)
},S=o=>g(`<g fill="none" stroke="#f2ece6" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${o}</g>`),v={
  menu:S('<path d="M10 14 C18 13 30 15 38 13 M9 24 C19 25 29 23 39 24 M10 34 C18 35 30 33 38 35"/>'),map:S('<path d="M8 12 L18 8 L30 13 L40 9 L40 36 L30 40 L18 35 L8 39 Z M18 8 V35 M30 13 V40"/><circle cx="34" cy="20" r="2.5" fill="#e0261d" stroke="none"/>'),stats:S('<path d="M10 40 V30 M20 40 V20 M30 40 V24 M40 40 V10"/><path d="M8 42 H42" stroke-width="2"/>'),quest:S('<path d="M13 8 H35 C38 8 38 12 35 12 V36 C35 40 38 40 38 40 H15 C11 40 11 36 13 36 Z"/><path d="M18 18 H30 M18 24 H30 M18 30 H26" stroke-width="2.2"/>'),world:S('<circle cx="24" cy="24" r="15"/><path d="M9 24 H39 M24 9 C17 16 17 32 24 39 C31 32 31 16 24 9"/>'),ranks:S('<path d="M24 6 L29 17 L41 18 L32 26 L35 38 L24 32 L13 38 L16 26 L7 18 L19 17 Z"/>'),zanpakuto:S('<path d="M38 8 L16 30 M14 26 L20 34 M17 31 L9 39"/>'),trials:S('<path d="M24 6 L38 12 V24 C38 33 31 39 24 42 C17 39 10 33 10 24 V12 Z"/><path d="M18 24 L22 28 L30 19"/>')
},rt=`<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><radialGradient id="pb" cx="50%" cy="38%" r="70%"><stop offset="0" stop-color="#3a0d10"/><stop offset=".7" stop-color="#120608"/><stop offset="1" stop-color="#050203"/></radialGradient></defs>
<rect width="120" height="120" fill="url(#pb)"/><path d="M8 20 C30 10 40 30 22 34 C12 36 4 28 8 20 Z M96 8 C108 12 112 24 102 26 C94 28 90 16 96 8 Z M100 88 C114 90 116 104 104 106 C94 106 92 92 100 88 Z" fill="#b3121a" opacity=".55"/>
<path d="M98 4 L30 96" stroke="#d9d9e2" stroke-width="5"/><path d="M96 6 L32 94" stroke="#fff" stroke-width="1.4"/><rect x="24" y="92" width="18" height="6" rx="2" transform="rotate(-54 33 95)" fill="#c8a64a"/>
<path d="M60 26 C46 26 38 38 39 52 C40 62 46 70 60 72 C74 70 80 62 81 52 C82 38 74 26 60 26 Z" fill="#0a0a0d"/><path d="M42 40 L36 30 L48 34 L50 22 L58 30 L64 18 L68 30 L78 22 L76 36 L86 34 L79 44 Z" fill="#0a0a0d"/>
<path d="M50 52 L57 54 M63 54 L70 52" stroke="#ff3b2f" stroke-width="2.6" stroke-linecap="round"/>
<path d="M18 120 C20 92 36 78 60 76 C84 78 100 92 102 120 Z" fill="#0b0b10"/><path d="M60 78 L46 120 M60 78 L74 120" stroke="#e8e8f0" stroke-width="3" opacity=".85"/><path d="M40 92 C50 96 70 96 80 92" stroke="#b3121a" stroke-width="2" fill="none" opacity=".6"/></svg>`;
function H(o,t,a,e,r="#a30f16",n=.5){
  let i=o>>>0,l=()=>(i=i*1664525+1013904223>>>0)/4294967296,d="";
  for(let s=0;s<e;s++){
    let h=l()*t,p=l()*a,f=2+l()*l()*(a*.22);
    if(d+=`<circle cx="${h.toFixed(1)}" cy="${p.toFixed(1)}" r="${f.toFixed(1)}"/>`,l()<.35){
      let c=(l()-.5)*f*5,u=(l()-.5)*f*3;
      d+=`<path d="M${h.toFixed(1)} ${p.toFixed(1)} q${(c/2).toFixed(1)} ${(-f).toFixed(1)} ${c.toFixed(1)} ${u.toFixed(1)}" stroke-width="${(f*.5).toFixed(1)}" stroke="${r}" fill="none" stroke-linecap="round"/>`
    }
    
  }
  return'url("data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${t}" height="${a}" viewBox="0 0 ${t} ${a}"><g fill="${r}" opacity="${n}">${d}</g></svg>`)+'")'
}
var st=`<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<filter id="bwhInk" x="-5%" y="-20%" width="110%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="0.035 0.09" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G"/></filter>
<filter id="bwhRough" x="-3%" y="-3%" width="106%" height="106%"><feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="2" seed="3" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3.5" xChannelSelector="R" yChannelSelector="G"/></filter>
</defs></svg>`;
function j(o,t,a,e="#9e0e15",r=.9){
  let n=o>>>0,i=()=>(n=n*1664525+1013904223>>>0)/4294967296,l=28,d=[],s=[];
  for(let c=0;c<=l;c++){
    let u=c/l,b=t*(.02+.96*u),x=Math.pow(Math.sin(Math.PI*Math.min(1,u*1.15)),.6),m=a*.36*x;
    d.push([b,a/2-m-(i()-.5)*a*.08]),s.push([b,a/2+m*(.8+i()*.3)])
  }
  let h="M"+d.map(c=>c[0].toFixed(1)+" "+c[1].toFixed(1)).join(" L")+" L"+s.reverse().map(c=>c[0].toFixed(1)+" "+c[1].toFixed(1)).join(" L")+"Z",p="";
  for(let c=0;c<9;c++){
    let u=a*(.3+i()*.4),b=t*(.05+i()*.3),x=b+t*(.3+i()*.5);
    p+=`<path d="M${b.toFixed(1)} ${u.toFixed(1)} L${x.toFixed(1)} ${(u+(i()-.5)*3).toFixed(1)}" stroke="#000" stroke-opacity="${(.15+i()*.25).toFixed(2)}" stroke-width="${(.6+i()*1.4).toFixed(1)}"/>`
  }
  let f="";
  for(let c=0;c<10;c++){
    let u=t*(i()<.5?i()*.18:.82+i()*.18),b=a*(.15+i()*.7),x=.8+i()*i()*a*.08;
    f+=`<circle cx="${u.toFixed(1)}" cy="${b.toFixed(1)}" r="${x.toFixed(1)}"/>`
  }
  return'url("data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${t}" height="${a}" viewBox="0 0 ${t} ${a}" preserveAspectRatio="none"><g fill="${e}" opacity="${r}"><path d="${h}"/>${f}</g>${p}</svg>`)+'")'
}
var M="body.bwOn.bwhOn ",q="'Kaushan Script','Yuji Syuku','Anton','Impact','Futura-CondensedExtraBold','Arial Black',sans-serif",O="'Yuji Syuku','Hiragino Mincho ProN','Yu Mincho','Noto Serif JP','IPAMincho','IPAGothic','WenQuanYi Zen Hei',serif";
function lt(){
  let o=j(11,600,90,"#8f0d14",.92),t=H(3,600,120,14,"#b3121a",.5),a=j(23,600,40,"#7a0b11",.85),e=H(5,360,200,22,"#7a0b11",.4),r=H(29,300,160,16,"#8f0d14",.35);
  return`
#bwhRoot{position:fixed;inset:0;pointer-events:none;z-index:36;color:#f2ece6;font:13px system-ui,-apple-system,'Segoe UI',sans-serif;display:none;text-shadow:0 1px 2px #000}
${M}#bwhRoot{display:block}
${M}#bwHud .bwChip,${M}#bwHud .bwBtns,${M}#bwMini,${M}#bwBanner,${M}#srHud,${M}#srBar,${M}#srTrack{display:none!important}
${M}#bwHint{bottom:calc(196px + env(safe-area-inset-bottom))}
body.bwOn.bwhOn.bwhQuiet #bwhRoot{opacity:0;transition:opacity .4s}
#bwhRoot button{pointer-events:auto;cursor:pointer;font:inherit;color:inherit;-webkit-tap-highlight-color:transparent}
#bwhRoot svg{display:block;width:100%;height:100%}
.bwhInk{filter:url(#bwhInk)}
/* top-left buttons */
#bwhLT,#bwhLB,#bwhRT{position:absolute;display:flex;flex-direction:column;gap:10px}
#bwhLT{left:calc(12px + env(safe-area-inset-left));top:calc(10px + env(safe-area-inset-top));align-items:flex-start}
#bwhLB{left:calc(12px + env(safe-area-inset-left));bottom:calc(10px + env(safe-area-inset-bottom));align-items:flex-start}
#bwhRT{right:calc(12px + env(safe-area-inset-right));top:calc(8px + env(safe-area-inset-top));align-items:flex-end}
#bwhTop{position:relative;display:flex;gap:6px}
#bwhTop button{width:56px;background:none;border:0;padding:0;display:flex;flex-direction:column;align-items:center;gap:7px}
#bwhTop button i{display:block;width:44px;height:44px;padding:9px;box-sizing:border-box;background:radial-gradient(circle at 50% 40%,#2a0b0d 0%,#0b0607 70%);border:2px solid #8f141a;transform:rotate(45deg) scale(.82);box-shadow:0 0 0 1px #000,0 3px 10px #000a,inset 0 0 10px #000}
#bwhTop button i svg{transform:rotate(-45deg) scale(1.15)}
#bwhTop button:hover i,#bwhTop button:focus-visible i{border-color:#ff3b2f;box-shadow:0 0 12px #e0261d88,0 0 0 1px #000}
#bwhTop button b{font:700 9.5px/1 system-ui;letter-spacing:.12em;text-transform:uppercase;opacity:.9}
/* location banner (top centre) */
#bwhLoc{position:absolute;left:50%;top:calc(4px + env(safe-area-inset-top));transform:translateX(-50%);width:min(560px,46vw);text-align:center;padding:6px 0 10px;background:${o} center 62%/100% 64% no-repeat,${t} center/100% 100% no-repeat}
#bwhLoc .in{transition:opacity .45s,transform .45s}#bwhLoc.chg .in{opacity:0;transform:translateY(-10px)}
#bwhLoc .kj{font:900 23px/1.1 ${O};letter-spacing:.6em;padding-left:.6em;color:#ff4a3d;text-shadow:0 0 6px #000,0 0 2px #000,0 2px 0 #000}
#bwhLoc .tt{font:400 clamp(26px,3.3vw,44px)/1.05 ${q};letter-spacing:.07em;text-transform:uppercase;color:#f6f1ea;-webkit-text-stroke:1px #5a0a0e;text-shadow:3px 3px 0 #a30f16,0 0 14px #000,0 2px 2px #000;transform:skewX(-6deg);display:inline-block}
#bwhLoc .sb{font:700 10.5px/1.2 system-ui;letter-spacing:.32em;text-transform:uppercase;opacity:.92;margin-top:2px}
#bwhLoc .st{display:block;height:7px;width:72%;margin:3px auto 0;background:linear-gradient(90deg,transparent,#c0141c 12%,#ff3b2f 50%,#c0141c 88%,transparent);clip-path:polygon(0 50%,8% 10%,50% 0,92% 15%,100% 55%,90% 90%,50% 100%,10% 85%)}
body.bwhBoss #bwhLoc{opacity:0}
/* minimap (top right) */
#bwhMap{position:relative;width:184px}
#bwhMap .hd{display:flex;justify-content:space-between;font:700 10px system-ui;letter-spacing:.12em;text-transform:uppercase;margin:0 2px 4px;opacity:.9}
#bwhMap .hd i{font-style:normal;color:#ff6a5f}
#bwhMap .fr{position:relative;width:184px;height:184px;border:3px solid #a3121a;box-shadow:0 0 0 2px #000,0 4px 16px #000c,inset 0 0 18px #000;background:#0b0708}
#bwhMap .fr::before,#bwhMap .fr::after{content:'';position:absolute;width:26px;height:26px;border:3px solid #ff3b2f;pointer-events:none}
#bwhMap .fr::before{left:-7px;top:-7px;border-right:0;border-bottom:0}#bwhMap .fr::after{right:-7px;bottom:-7px;border-left:0;border-top:0}
#bwhMap canvas{width:100%;height:100%;display:block}
#bwhMap .zn{font:800 11px system-ui;letter-spacing:.14em;text-transform:uppercase;text-align:center;margin-top:5px;color:#f2ece6}
#bwhMap .n{position:absolute;top:3px;left:50%;transform:translateX(-50%);font:900 11px system-ui;color:#ff3b2f;text-shadow:0 0 3px #000}
/* current quest (right) */
#bwhQuest{position:relative;width:292px;background:linear-gradient(90deg,#120607d9,#080405e6);border:1px solid #6d0f14;border-right:3px solid #c0141c;box-shadow:0 4px 18px #000b;padding:0 0 8px}
#bwhQuest button.hd{display:flex;align-items:center;gap:8px;width:100%;background:linear-gradient(90deg,#5a0a0e,#22070900);border:0;padding:6px 10px;text-align:left}
#bwhQuest .bang{width:20px;height:20px;flex:none;display:flex;align-items:center;justify-content:center;background:#e0261d;color:#fff;font:900 14px Georgia,serif;transform:rotate(45deg);box-shadow:0 0 8px #e0261d}
#bwhQuest .bang span{transform:rotate(-45deg)}
#bwhQuest .hd b{font:800 12px system-ui;letter-spacing:.2em;text-transform:uppercase;flex:1}#bwhQuest .hd em{font-style:normal;opacity:.7;font-size:11px}
#bwhQuest .bd{padding:6px 12px 0;font-size:12.5px;line-height:1.35;max-height:220px;overflow:hidden}
#bwhQuest .bd b{display:flex;align-items:center;gap:4px;color:#ffb3a8;font-size:13.5px;margin:4px 0 3px;letter-spacing:.02em}
#bwhQuest .bd .tr{opacity:.92;margin-top:3px;padding-left:2px;display:flex;align-items:center;gap:4px}#bwhQuest .bd .tr.d{opacity:.45;text-decoration:line-through}
#bwhQuest .srQx{pointer-events:auto;margin-left:auto;background:#a3121a;color:#fff;border:0;border-radius:3px;padding:1px 6px;font:700 11px system-ui;cursor:pointer;flex:none;min-width:22px;min-height:20px}#bwhQuest .srQx:hover{background:#e0261d}
body.touchUi #bwhQuest .srQx{padding:3px 7px;min-width:26px;min-height:24px;font-size:12px}
#bwhQuest.min .bd{display:none}#bwhQuest .none{opacity:.6;font-style:italic}
/* diamond list (right) */
#bwhSide{position:relative;margin-right:4px;display:flex;flex-direction:column;gap:8px;align-items:flex-end}
#bwhSide button{display:flex;align-items:center;gap:10px;background:none;border:0;padding:0}
#bwhSide button b{font:800 10.5px system-ui;letter-spacing:.16em;text-transform:uppercase;opacity:.92}
#bwhSide button i{width:36px;height:36px;padding:7px;box-sizing:border-box;transform:rotate(45deg);background:#0b0607;border:2px solid #a3121a;box-shadow:0 0 0 1px #000,0 2px 8px #000a}
#bwhSide button i svg{transform:rotate(-45deg)}#bwhSide button:hover i{border-color:#ff3b2f}
/* system log (bottom left, above the card) */
#bwhLog{position:relative;width:350px;background:#0a0506b8;border:1px solid #5a0a0e;border-left:3px solid #a3121a}
#bwhLog .tb{display:flex;gap:2px;border-bottom:1px solid #5a0a0e}#bwhLog .tb span{font:800 10px system-ui;letter-spacing:.14em;text-transform:uppercase;padding:4px 10px;background:#5a0a0e;color:#fff}
#bwhLog .ln{padding:4px 9px 6px;font-size:12px;line-height:1.35;min-height:16px}#bwhLog .ln div{opacity:.9;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#bwhLog .ln div:not(:last-child){opacity:.55}
#bwhLog .ln div::before{content:'[System] ';color:#ff6a5f;font-weight:700}
/* character card (bottom left) */
#bwhCard{position:relative;box-sizing:border-box;width:372px;display:flex;gap:10px;padding:10px 12px 10px 10px;background:${e} right/120% 140% no-repeat,linear-gradient(100deg,#160708f2,#0a0506e6 70%,#0a050680);border:1px solid #6d0f14;border-top:3px solid #c0141c;box-shadow:0 6px 20px #000c}
#bwhCard .pt{width:96px;height:96px;flex:none;border:2px solid #c0141c;box-shadow:0 0 0 2px #000,0 0 14px #a3121a66;overflow:hidden;align-self:center}
#bwhCard .rt{flex:1;min-width:0}
#bwhCard .nm{display:flex;align-items:baseline;gap:8px}#bwhCard .nm b{font:900 18px/1.1 system-ui;letter-spacing:.04em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#bwhCard .nm i{font:900 14px ${O};color:#ff3b2f;font-style:normal;letter-spacing:.1em}
#bwhCard .lv{font:700 11.5px system-ui;color:#ffb3a8;margin:2px 0 5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#bwhCard .br{display:grid;grid-template-columns:62px 1fr;align-items:center;gap:2px 6px;margin-top:3px}
#bwhCard .br small{font:800 9px system-ui;letter-spacing:.12em;opacity:.85}
#bwhCard .bar{position:relative;height:12px;background:#000c;border:1px solid #ffffff26;clip-path:polygon(0 0,100% 0,98.5% 100%,0 100%)}
#bwhCard .bar>i{position:absolute;left:0;top:0;bottom:0;transition:width .15s}#bwhCard .bar>em{position:absolute;right:6px;top:-1px;font:700 10px/14px system-ui;font-style:normal;text-shadow:0 0 3px #000,0 0 2px #000}
#bwhCard .hp>i{background:linear-gradient(90deg,#7a0b11,#e0261d 70%,#ff6a5f)}#bwhCard .ra>i{background:linear-gradient(90deg,#123a8a,#3a7aff 70%,#9fe0ff)}
#bwhCard .pz>i{background:linear-gradient(90deg,#3d1e6e,#a26bff 70%,#e3d4ff)}#bwhCard .xp{height:6px}#bwhCard .xp>i{background:linear-gradient(90deg,#8a6a1c,#e8d9a0)}#bwhCard .xp>em{top:-5px}
/* hotbar (bottom centre) */
#bwhBar{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(46px + env(safe-area-inset-bottom));display:flex;gap:6px;align-items:flex-end}
#bwhBar button{position:relative;width:56px;background:none;border:0;padding:0;display:flex;flex-direction:column;align-items:center;gap:3px}
#bwhBar .ic{position:relative;width:54px;height:54px;padding:7px;box-sizing:border-box;background:radial-gradient(circle at 50% 35%,#2b0d10,#0a0506 75%);border:2px solid #a3121a;box-shadow:0 0 0 1px #000,0 4px 12px #000b,inset 0 0 12px #000;overflow:hidden}
#bwhBar .ic .cd{position:absolute;left:0;right:0;bottom:0;background:#000b;display:flex;align-items:center;justify-content:center;font:800 15px system-ui}
#bwhBar .k{position:absolute;left:-5px;top:-7px;z-index:2;min-width:18px;height:18px;padding:0 3px;box-sizing:border-box;background:#e0261d;color:#fff;font:900 11px/18px system-ui;text-align:center;box-shadow:0 0 0 1px #000}
#bwhBar .nm{font:700 9.5px/1.15 system-ui;letter-spacing:.03em;text-align:center;max-width:64px;height:22px;overflow:hidden;opacity:.92}
#bwhBar button.off .ic{filter:grayscale(.75) brightness(.55)}#bwhBar button.lock .ic::after{content:'';position:absolute;inset:0;background:repeating-linear-gradient(45deg,#0000 0 6px,#0007 6px 9px)}
#bwhBar button.lock .k{background:#444}#bwhBar button.shk .ic{border-color:var(--c,#ff3b2f);box-shadow:0 0 12px var(--c,#ff3b2f),0 0 0 1px #000}
#bwhBar button:active .ic,#bwhBar button.hit .ic{transform:scale(.92);border-color:#fff}
/* shikai bar */
#bwhShk{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(8px + env(safe-area-inset-bottom));width:min(600px,calc(100vw - 720px));height:32px;display:flex;align-items:center;gap:12px;padding:0 14px;box-sizing:border-box;background:${a} 6% center/34% 120% no-repeat,linear-gradient(90deg,#0a0506e6,#1a0709f0 50%,#0a0506e6);border:1px solid #6d0f14;border-bottom:3px solid #c0141c}
#bwhShk .ttl{font:400 21px/1 ${q};letter-spacing:.08em;color:#fff;text-shadow:2px 2px 0 #a30f16,0 0 8px #000;transform:skewX(-6deg)}
#bwhShk .mt{flex:1;display:flex;flex-direction:column;gap:3px;min-width:0}#bwhShk .mt small{font:700 9.5px system-ui;letter-spacing:.1em;text-transform:uppercase;opacity:.9;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#bwhShk .mt .bar{height:5px;background:#000c;border:1px solid #ffffff22}#bwhShk .mt .bar i{display:block;height:100%;background:linear-gradient(90deg,#a3121a,#ff6a5f,#fff)}
#bwhShk .ky{font:800 11px system-ui;white-space:nowrap;opacity:.95}#bwhShk .ky b{display:inline-block;background:#e0261d;padding:1px 6px;margin-right:5px}
#bwhShk.on{border-bottom-color:var(--c,#ff3b2f);box-shadow:0 0 16px var(--c,#ff3b2f)}#bwhShk.no .ttl{opacity:.5}
/* watermark */
#bwhMark{position:absolute;right:calc(18px + env(safe-area-inset-right));bottom:calc(10px + env(safe-area-inset-bottom));text-align:right;opacity:.9}
#bwhMark b{display:block;font:400 54px/0.95 ${q};letter-spacing:.04em;color:#f6f1ea;-webkit-text-stroke:1px #000;text-shadow:4px 4px 0 #a30f16,0 0 18px #000;transform:skewX(-8deg) rotate(-3deg)}
#bwhMark small{display:block;font:800 10px system-ui;letter-spacing:.5em;color:#ff6a5f;margin-top:2px}
/* panels */
#bwhPanel{position:fixed;inset:0;z-index:60;background:#000a;display:flex;align-items:center;justify-content:center;pointer-events:auto}
#bwhPanel .bx{width:min(560px,92vw);max-height:84vh;overflow:auto;background:${e} right top/70% 60% no-repeat,linear-gradient(160deg,#170809,#070304);border:1px solid #6d0f14;border-top:4px solid #c0141c;padding:16px 18px;color:#f2ece6;font:14px system-ui;box-shadow:0 10px 40px #000}
#bwhPanel h2{margin:0 0 10px;font:400 30px/1 ${q};letter-spacing:.06em;text-transform:uppercase;text-shadow:3px 3px 0 #a30f16}
#bwhPanel h3{font:800 12px system-ui;letter-spacing:.18em;text-transform:uppercase;color:#ff6a5f;margin:14px 0 6px}
#bwhPanel .q{border-left:3px solid #a3121a;padding:6px 10px;margin:6px 0;background:#ffffff08}#bwhPanel .q.d{opacity:.5;border-color:#555}#bwhPanel .q .qh{display:flex;align-items:center;gap:8px}#bwhPanel .q .qh b{flex:1}#bwhPanel .q b{display:block}#bwhPanel .q small{display:block;opacity:.8;margin-top:2px}#bwhPanel .qb{background:#a3121a;color:#fff;border:0;border-radius:3px;padding:4px 9px;font:700 11px system-ui;cursor:pointer}#bwhPanel .qb.go{background:#2d6a4f}
#bwhPanel .row{display:flex;justify-content:space-between;gap:10px;padding:3px 0;border-bottom:1px solid #ffffff12}#bwhPanel .row span:last-child{opacity:.85;text-align:right}
#bwhPanel .x{float:right;position:relative;z-index:3;background:#a3121a;border:0;color:#fff;font:800 13px system-ui;padding:6px 12px;cursor:pointer}
/* mid-size screens */
@media (max-width:1380px){#bwhBar{gap:5px}#bwhBar button{width:47px}#bwhBar .ic{width:45px;height:45px;padding:6px}#bwhBar .nm{font-size:8px;max-width:50px}#bwhCard{width:300px;padding:8px 10px 8px 8px}#bwhCard .pt{width:72px;height:72px}#bwhCard .br{grid-template-columns:54px 1fr}#bwhLog{width:300px}#bwhMark b{font-size:38px}#bwhShk{width:min(560px,calc(100vw - 680px))}#bwhQuest{width:262px}}
@media (max-width:1180px){#bwhLog,#bwhMark{display:none}#bwhBar{left:auto;right:12px;transform:none}#bwhShk{left:auto;right:12px;transform:none;width:min(520px,52vw)}}
@media (max-height:760px){#bwhMark{display:none}#bwhQuest .bd{max-height:130px}#bwhLT,#bwhRT,#bwhLB{gap:7px}#bwhCtl .cr{padding:1px 0;font-size:11.5px}#bwhCtl kbd{line-height:15px}#bwhLog .ln div:not(:last-child){display:none}#bwhMap,#bwhMap .fr{width:160px}#bwhMap .fr{height:160px}}
/* touch / phones: keep the middle clear; the Soul Reaper touch buttons stay the controls */
body.bwOn.bwhOn.touchUi #bwhBar,body.bwOn.bwhOn.touchUi #bwhLog,body.bwOn.bwhOn.touchUi #bwhMark,body.bwOn.bwhOn.touchUi #bwhSide,body.bwOn.bwhOn.touchUi #bwhShk{display:none}
body.touchUi #bwhLT{top:calc(58px + env(safe-area-inset-top));left:calc(8px + env(safe-area-inset-left));gap:8px}body.touchUi #bwhRT{top:calc(58px + env(safe-area-inset-top));right:calc(8px + env(safe-area-inset-right));gap:8px}body.touchUi #bwhTop{gap:2px}
body.touchUi #bwhTop button{width:38px}body.touchUi #bwhTop button i{width:34px;height:34px;padding:7px}body.touchUi #bwhTop button b{display:none}
body.touchUi #bwhLoc{width:min(300px,74vw);padding:1px 0 3px;top:calc(2px + env(safe-area-inset-top))}body.touchUi #bwhLoc .kj{font-size:10px;letter-spacing:.4em}body.touchUi #bwhLoc .tt{font-size:19px;-webkit-text-stroke:.5px #5a0a0e;text-shadow:2px 2px 0 #a30f16,0 0 8px #000}body.touchUi #bwhLoc .sb{font-size:7.5px;letter-spacing:.16em;margin-top:0}body.touchUi #bwhLoc .st{height:4px;margin-top:1px}
body.touchUi #bwhMap{width:100px}body.touchUi #bwhMap .fr{width:100px;height:100px;border-width:2px}body.touchUi #bwhMap .hd{display:none}body.touchUi #bwhMap .zn{font-size:9px}
body.touchUi #bwhMap .fr::before,body.touchUi #bwhMap .fr::after{width:14px;height:14px;border-width:2px}
body.touchUi #bwhQuest{width:min(176px,44vw)}body.touchUi #bwhQuest .bd{font-size:10.5px;line-height:1.25;max-height:84px;padding:3px 8px 0}body.touchUi #bwhQuest .bd b{font-size:11px;margin:2px 0}body.touchUi #bwhQuest .bd .tr.d{display:none}body.touchUi #bwhQuest{padding-bottom:5px}body.touchUi #bwhQuest button.hd{padding:4px 8px}body.touchUi #bwhQuest .hd b{font-size:10px}
body.touchUi #bwhCard{width:min(176px,44vw);padding:6px 8px;gap:6px;border-top-width:2px}
body.touchUi #bwhCard .pt{width:40px;height:40px;align-self:flex-start}body.touchUi #bwhCard .nm b{font-size:13px}body.touchUi #bwhCard .nm i{display:none}body.touchUi #bwhCard .lv{font-size:9.5px;margin:1px 0 2px}
body.touchUi #bwhCard .br{grid-template-columns:1fr;gap:1px}body.touchUi #bwhCard .br small,body.touchUi #bwhCard .br .pz,body.touchUi #bwhCard .br .pzl{display:none}body.touchUi #bwhCard .bar{height:8px}body.touchUi #bwhCard .xp{height:4px}body.touchUi #bwhCard .xp>em{display:none}body.touchUi #bwhCard .bar>em{font-size:8px;line-height:9px}
@media (max-height:460px){body.touchUi #bwhQuest .bd{display:none}body.touchUi #bwhCard .xp,body.touchUi #bwhCard .xpl{display:none}}

/* controls card (left, where the mockup's party panel sits: this world is solo) */
#bwhCtl{position:relative;box-sizing:border-box;width:258px;background:linear-gradient(90deg,#120607e0,#08040580);border:1px solid #5a0a0e;border-left:3px solid #c0141c;box-shadow:0 4px 16px #0009}
#bwhCtl button.hd{display:flex;justify-content:space-between;align-items:center;width:100%;background:linear-gradient(90deg,#5a0a0e,#22070900);border:0;padding:5px 10px}
#bwhCtl .hd b{font:800 11.5px system-ui;letter-spacing:.2em;text-transform:uppercase}#bwhCtl .hd em{font:700 10px system-ui;font-style:normal;opacity:.75}
#bwhCtl .bd{padding:4px 8px 7px}#bwhCtl.min .bd{display:none}
#bwhCtl .cr{display:flex;align-items:center;gap:8px;padding:2.5px 0;font-size:12.5px}
#bwhCtl kbd{min-width:30px;padding:1px 5px;box-sizing:border-box;text-align:center;font:800 11.5px/17px system-ui;background:#e0261d;color:#fff;box-shadow:0 0 0 1px #000,inset 0 -2px 0 #7a0b11}
#bwhCtl .cr span{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#bwhCtl .cr i{font-style:normal;font-size:10px;opacity:.75;white-space:nowrap}
#bwhCtl .cr.lk{opacity:.5}#bwhCtl .cr.lk kbd{background:#3a3a3a;box-shadow:0 0 0 1px #000}
#bwhTq{display:none}
body.bwOn.bwhOn.touchUi #bwhCtl{display:none}
body.touchUi #bwhTq{display:flex;position:relative;flex-direction:column;gap:6px}
body.touchUi #bwhTq button{width:62px;height:40px;border:1px solid #6d0f14;border-left:3px solid #e0261d;background:#0a0506d9;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:0;touch-action:manipulation}
body.touchUi #bwhTq button b{font:800 11px system-ui;letter-spacing:.06em;text-transform:uppercase}body.touchUi #bwhTq button small{font-size:9px;opacity:.8}
body.touchUi #bwhTq button.lk{opacity:.5;border-left-color:#555}
/* ===== the Bleach menu theme: body.bwTheme (set while in the Bleach world, removed on the way out). Same menus and buttons, a Soul Society skin.
   Other Bleach UI can use the class and these vars: --bw-ink --bw-ink2 --bw-red --bw-red-hi --bw-red-lo --bw-line --bw-paper --bw-gold --bw-brush --bw-jp, and .bwhInk (brush edge filter). */
body.bwTheme{--bw-ink:#0a0506;--bw-ink2:#170809;--bw-red:#c0141c;--bw-red-hi:#ff3b2f;--bw-red-lo:#5a0a0e;--bw-line:#6d0f14;--bw-paper:#f2ece6;--bw-gold:#e8d9a0;--bw-brush:${q};--bw-jp:${O}}
body.bwTheme .modal,body.bwTheme .bwPanel,body.bwTheme #bwhPanel{background:radial-gradient(circle at 50% 30%,rgba(70,4,10,.45),rgba(0,0,0,.84))}
body.bwTheme .card,body.bwTheme .bwBox{background:${e} right top/70% 50% no-repeat,linear-gradient(160deg,#170809f8,#070304f8);border:1px solid var(--bw-line);border-top:4px solid var(--bw-red);border-radius:2px;box-shadow:0 0 0 1px #000,0 24px 70px #000d}
body.bwTheme .card header{background:linear-gradient(90deg,var(--bw-red-lo),transparent 75%);border-bottom:1px solid var(--bw-line)}
body.bwTheme .card header h2,body.bwTheme .bwBox h2{font:400 27px/1.05 var(--bw-brush);letter-spacing:.06em;text-transform:uppercase;color:var(--bw-paper);text-shadow:3px 3px 0 #a30f16,0 0 10px #000;filter:url(#bwhInk);margin:0 0 12px}
body.bwTheme .card header h2{margin:0}body.bwTheme .card header h2::before{display:none}
body.bwTheme .btn,body.bwTheme .bwBox button,body.bwTheme #bwHud button{border-radius:2px;background:linear-gradient(180deg,#1f0a0d,#0b0506);border:1px solid var(--bw-line);border-left:3px solid var(--bw-red);color:var(--bw-paper);letter-spacing:.04em}
body.bwTheme .btn:hover,body.bwTheme .bwBox button:hover,body.bwTheme .bwBox button:focus-visible{border-color:var(--bw-red-hi);background:linear-gradient(180deg,#3a0b10,#140608);box-shadow:0 0 12px #e0261d55}
body.bwTheme .btn.primary,body.bwTheme #bwResume{background:linear-gradient(180deg,#d0161f,#7a0b11);border-color:#ff6a5f;text-shadow:0 1px 0 #3a0006}
body.bwTheme .tabs{border-bottom-color:var(--bw-line)}body.bwTheme .tabs button{border-radius:2px}body.bwTheme .tabs button.on{background:var(--bw-red);color:#fff}
body.bwTheme .chip{border-radius:2px;border-color:var(--bw-line)}body.bwTheme .chip.on{background:var(--bw-red);border-color:var(--bw-red-hi)}
body.bwTheme .bwTrav b{font:800 12px system-ui;letter-spacing:.18em;text-transform:uppercase;color:var(--bw-red-hi)}
body.bwTheme #bwMapCv{border:3px solid #a3121a;box-shadow:0 0 0 2px #000;border-radius:0}
body.bwTheme #worldPick .wCard{border-radius:2px;border-color:var(--bw-line);background:radial-gradient(circle at 50% 35%,#5a0a0e,#0a0506 72%)}
body.bwTheme #worldPick .wCard:hover,body.bwTheme #worldPick .wCard.on{border-color:var(--bw-red-hi);box-shadow:0 0 22px #e0261d66}body.bwTheme #worldPick .wCard.on::after{color:var(--bw-red-hi)}
body.bwTheme #worldPick .wCard b{font:400 26px var(--bw-brush);letter-spacing:.05em;text-transform:uppercase}
body.bwTheme #srTalk{border-radius:2px;border:1px solid var(--bw-line);border-top:3px solid var(--bw-red);background:linear-gradient(180deg,#170809f2,#070304f7)}
body.bwTheme #srTalk .who{font:400 20px var(--bw-brush);letter-spacing:.06em;text-transform:uppercase;text-shadow:2px 2px 0 #a30f16}
body.bwTheme #srTalk button{border-radius:2px;border-left:3px solid var(--bw-red)}
body.bwTheme #toasts .toast,body.bwTheme #bwToast div{border-radius:2px;background:#0a0506e6;border:1px solid var(--bw-line);border-left:3px solid var(--bw-red)}
body.bwTheme #bwToast{top:calc(110px + env(safe-area-inset-top))}
`
}
var k=3200;
var Mt=560,MB=512,MW=600;
var dt=[-1380,1380];
var R=[-1640,-1640];
var It={
  ss_central:{
    zone:"seireitei",name:"Court of Dawn",x:0,z:-1250,kind:"hq"
  },ss_gate_s:{
    zone:"seireitei",name:"South Gate",x:0,z:-1250+Mt-12,kind:"poi"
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
    zone:"hueco",name:"Moonless Spire",x:dt[0],z:dt[1],kind:"hq"
  },hm_nest1:{
    zone:"hueco",name:"Hollow Nest",x:-700,z:700,kind:"spare"
  },hm_nest2:{
    zone:"hueco",name:"Hollow Nest",x:-1900,z:800,kind:"spare"
  },hm_menos:{
    zone:"hueco",name:"Glass Thorn Forest",x:-760,z:1800,kind:"poi"
  },hm_caves:{
    zone:"hueco",name:"Sinkhole Caves",x:-1950,z:1950,kind:"poi"
  },qc_hall:{
    zone:"quincy",name:"Hall of Silver",x:R[0],z:R[1],kind:"hq"
  },qc_training:{
    zone:"quincy",name:"Silverbow Archery Field",x:R[0]+230,z:R[1]+150,kind:"poi"
  },qc_archive:{
    zone:"quincy",name:"Ancient Archive",x:R[0]-190,z:R[1]+210,kind:"spare"
  },x_senkaimon:{
    zone:"crossroads",name:"Veil Gate",x:0,z:60,kind:"poi"
  },x_garganta:{
    zone:"crossroads",name:"Rift Pass",x:0,z:1160,kind:"poi"
  },x_inner:{
    zone:null,name:"Inner World (Zanpakuto spirit)",x:0,z:0,kind:"dimension"
  }
  
},St={
  crossroads:[0,128,0],seireitei:[0,-1100,0],noble:[0,-2090,0],rukongai:[0,-820,0],karakura:[900,760,-2.07],hueco:[-1100,900,2.62],quincy:[-1500,-1450,.64]
};
var Pt=Object.entries(St).map(([o,t])=>[o,t[0],t[1],t[2]]);
var Lt=12.5,Ut=Math.round(k*2/Lt)+1;
var Ct={
  seireitei:[92,96,112],noble:[124,108,74],rukongai:[104,88,62],quincy:[78,98,120],crossroads:[62,64,92],karakura:[112,76,60],hueco:[188,182,166]
},ht=o=>"#"+(o>>>0).toString(16).padStart(6,"0");
function Dt(o){
  let t=new Q(o);
  return typeof window<"u"&&(window.__bwhud=t),t.plugin()
}
var Q=class{
  constructor(t){
    this.host=t,this.app=t.app,this.on=!1,this.t=0,this.mT=0,this.log=[],this.loc=null,this.barK="",this.slots=[],this.qMin=!1,this.base=null,this.baseRow=0
  }
  plugin(){
    return{
      onEnter:()=>this.enter(),onExit:()=>this.exit(),update:t=>this.update(t),ui:t=>this.ui(t),hud:this
    }
    
  }
  sr(){
    return typeof window<"u"&&window.__sr?window.__sr:null
  }
  h(t,a={
    
  },...e){
    let r=document.createElement(t);
    for(let[n,i]of Object.entries(a))n==="onclick"?r.onclick=i:n==="html"?r.innerHTML=i:r.setAttribute(n,i);
    for(let n of e)n!=null&&r.append(n);
    return r
  }
  build(){
    if(this.root)return;
    let t=this.h.bind(this);
    if(!document.getElementById("bwhCss")){
      let i=t("style",{
        id:"bwhCss"
      });
      i.textContent=lt(),document.head.append(i)
    }
    if(!document.getElementById("bwhDefs")){
      let i=t("div",{
        id:"bwhDefs",html:st
      });
      i.style.cssText="position:absolute;width:0;height:0;overflow:hidden",document.body.append(i)
    }
    let a=()=>this.app.bw,e=(i,l,d,s)=>t("button",{
      id:i,"aria-label":l,onclick:h=>{
        h.stopPropagation(),s()
      }
    },t("i",{
      html:d
    }),t("b",{
      
    },l));
    this.top=t("div",{
      id:"bwhTop"
    },e("bwhMenu","Menu",v.menu,()=>a()&&a().openMenu()),e("bwhMapB","Map",v.map,()=>a()&&a().openMap()),e("bwhStats","Stats",v.stats,()=>this.panel("stats")),e("bwhQuests","Quests",v.quest,()=>this.panel("quests")),e("bwhWorld","World",v.world,()=>{
      let i=this.host.D;i&&i.pickWorld&&i.pickWorld(l=>{
        l!=="bleach"&&a()&&a().exit()
      })
    })),this.locEl=t("div",{
      id:"bwhLoc"
    },t("div",{
      class:"in"
    },t("div",{
      class:"kj"
    }),t("div",{
      class:"tt bwhInk"
    }),t("i",{
      class:"st bwhInk"
    }),t("div",{
      class:"sb"
    }))),this.cv=t("canvas",{
      width:184,height:184
    }),this.g=this.cv.getContext("2d"),this.mapEl=t("div",{
      id:"bwhMap"
    },t("div",{
      class:"hd"
    },t("span",{
      
    },"Bleach World"),t("i",{
      
    },"Solo")),t("div",{
      class:"fr bwhRoughF"
    },this.cv,t("span",{
      class:"n"
    },"N")),t("div",{
      class:"zn"
    })),this.mapEl.querySelector(".fr").onclick=()=>a()&&a().openMap(),this.mapEl.querySelector(".fr").style.pointerEvents="auto";
    let r=t("div",{
      class:"bd"
    });
    r.addEventListener("pointerdown",i=>{
      let l=i.target.closest("[data-bwcancel]");if(!l)return;i.preventDefault(),i.stopPropagation();let d=this.sr();if(d&&d.qCancel&&d.qCancel(l.dataset.bwcancel)){
        let s=d.sr;if(s&&s.hud)try{
          s.hud()
        }catch{
          
        }this.updQuest()
      }
    }),this.qEl=t("div",{
      id:"bwhQuest"
    },t("button",{
      class:"hd",onclick:()=>this.toggleQuest()
    },t("span",{
      class:"bang"
    },t("span",{
      
    },"!")),t("b",{
      
    },"Current Quest"),t("em",{
      
    },"▾")),r),this.side=t("div",{
      id:"bwhSide"
    },e("bwhRanks","Ranks",v.ranks,()=>this.panel("ranks")),e("bwhZp","Zanpakutō",v.zanpakuto,()=>this.panel("zp")),e("bwhTrials","Trials",v.trials,()=>this.panel("trials"))),this.logEl=t("div",{
      id:"bwhLog"
    },t("div",{
      class:"tb"
    },t("span",{
      
    },"System")),t("div",{
      class:"ln"
    })),this.card=t("div",{
      id:"bwhCard"
    },t("div",{
      class:"pt",html:rt
    }),t("div",{
      class:"rt"
    },t("div",{
      class:"nm"
    },t("b",{
      
    }),t("i",{
      
    },"死神")),t("div",{
      class:"lv"
    }),t("div",{
      class:"br"
    },t("small",{
      
    },"HP"),this.mkBar("hp"),t("small",{
      
    },"REIATSU"),this.mkBar("ra"),t("small",{
      class:"pzl"
    },"SPIRIT P."),this.mkBar("pz"),t("small",{
      class:"xpl"
    },"EXP"),this.mkBar("xp")))),this.bar=t("div",{
      id:"bwhBar"
    }),this.shk=t("div",{
      id:"bwhShk"
    },t("span",{
      class:"ttl bwhInk"
    },"SHIKAI"),t("div",{
      class:"mt"
    },t("small",{
      
    }),t("div",{
      class:"bar"
    },t("i"))),t("span",{
      class:"ky"
    })),this.mark=t("div",{
      id:"bwhMark"
    },t("b",{
      class:"bwhInk"
    },"BLEACH"),t("small",{
      
    },"World")),this.ctlMin=(()=>{
      try{
        return localStorage.getItem("bwhCtl")==="0"
      }catch{
        return!1
      }
    })(),this.ctl=t("div",{
      id:"bwhCtl",class:this.ctlMin?"min":""
    },t("button",{
      class:"hd",onclick:i=>{
        i.stopPropagation(),this.toggleCtl()
      }
    },t("b",{
      
    },"Controls"),t("em",{
      
    })),t("div",{
      class:"bd"
    })),this.tq=t("div",{
      id:"bwhTq"
    }),this.LT=t("div",{
      id:"bwhLT"
    },this.top,this.ctl,this.tq),this.LB=t("div",{
      id:"bwhLB"
    },this.logEl,this.card),this.RT=t("div",{
      id:"bwhRT"
    },this.mapEl,this.qEl,this.side),this.root=t("div",{
      id:"bwhRoot"
    },this.LT,this.locEl,this.RT,this.LB,this.bar,this.shk,this.mark),this.place(),this.keyH=i=>{
      if(!this.on||i.code!=="KeyH"||i.repeat||i.altKey||i.ctrlKey||i.metaKey)return;
      let l=i.target&&i.target.tagName||"";
      /INPUT|TEXTAREA|SELECT/.test(l)||this.toggleCtl()
    },addEventListener("keydown",this.keyH),document.body.append(this.root);
    let n=this.host.D&&this.host.D.bus;
    n&&n.on("toast",i=>{
      !this.on||!i||!i.text||(this.log.push(String(i.text)),this.log.length>3&&this.log.shift(),this.drawLog())
    }),this.drawLog()
  }
  place(){
    let t=document.body.classList.contains("touchUi");
    t!==this.placedT&&(this.placedT=t,t?this.LT.insertBefore(this.card,this.ctl):this.LB.append(this.card))
  }
  overlaps(){
    let t=["bwhTop","bwhCtl","bwhTq","bwhLoc","bwhMap","bwhQuest","bwhSide","bwhLog","bwhCard","bwhBar","bwhShk","bwhMark","srTouch"],a=[];
    for(let n of t){
      let i=document.getElementById(n);
      if(!i||!i.offsetParent||getComputedStyle(i).visibility==="hidden")continue;
      let l=i.getBoundingClientRect();
      l.width<2||l.height<2||a.push({
        id:n,l:l.left,t:l.top,r:l.right,b:l.bottom
      })
    }
    let e=[];
    for(let n=0;n<a.length;n++)for(let i=n+1;i<a.length;i++){
      let l=a[n],d=a[i];
      l.l<d.r-1&&d.l<l.r-1&&l.t<d.b-1&&d.t<l.b-1&&e.push(l.id+"×"+d.id)
    }
    let r=a.filter(n=>n.l<-1||n.t<-1||n.r>innerWidth+1||n.b>innerHeight+1).map(n=>n.id);
    return{
      hit:e,off:r,rects:a.map(n=>[n.id,Math.round(n.l),Math.round(n.t),Math.round(n.r),Math.round(n.b)])
    }
    
  }
  mkBar(t){
    return this.h("div",{
      class:"bar "+t
    },this.h("i"),this.h("em"))
  }
  setBar(t,a,e){
    let r=this.card.querySelector(".bar."+t);
    r&&(r.firstChild.style.width=(T(a)*100).toFixed(1)+"%",r.lastChild.textContent!==e&&(r.lastChild.textContent=e))
  }
  drawLog(){
    let t=this.logEl.querySelector(".ln");
    t.innerHTML="";
    let a=this.log.length?this.log:["Entered the Bleach World"];
    for(let e of a)t.append(this.h("div",{
      
    },e))
  }
  enter(){
    this.build(),this.on=!0,document.body.classList.add("bwhOn","bwTheme"),this.loc=null,this.barK="",this.update(1)
  }
  exit(){
    this.on=!1,document.body.classList.remove("bwhOn","bwTheme","bwhQuiet","bwhBoss"),this.closePanel()
  }
  ui(t){
    return this.pEl&&(t==="escape"||t==="menu")?(this.closePanel(),!0):!1
  }
  update(t){
    if(!this.on||!this.root||(this.t-=t,this.mT-=t,(this.base===null||this.baseRow<MB)&&this.buildBase(24),this.t>0))return;
    this.t=.1,this.place();
    let a=this.sr(),e=a&&a.sr,r=a&&a.b,n=!!document.querySelector("#srCine.on")||!!document.getElementById("srRace")||!!(e&&e.cine);
    document.body.classList.toggle("bwhQuiet",n);
    let i=document.getElementById("srBoss");
    document.body.classList.toggle("bwhBoss",!!(i&&i.offsetParent&&i.textContent.trim())),this.updLoc(e),this.updCard(e,r),this.updBar(),this.updShikai(e,r),this.updQuest(),this.updCtl(e,r),this.mT<=0&&(this.mT=.15,this.drawMini(e,r))
  }
  places(t){
    let a=[];
    for(let e of Object.values(this.host.SPOTS||{
      
    }))e&&e.kind!=="spare"&&a.push(e);
    if(t){
      let e=t.acad;
      e&&a.push({
        name:"Reishin Academy",x:e.x,z:e.z
      });
      for(let r of t.grounds||[])r&&r.name&&a.push({
        name:r.name,x:r.x,z:r.z
      })
    }
    return a
  }
  updLoc(t){
    let a=this.host.player;
    if(!a||!a.pos)return;
    let e=this.host.zoneAt(a.pos.x,a.pos.z),r=K(this.host.ZONES||{
      
    },this.places(t),e,a.pos.x,a.pos.z,!!(t&&t.inRealm)),n=r.id+"|"+r.title+"|"+r.sub;
    if(n===this.locK)return;
    let i=!this.locK;
    this.locK=n,this.loc=r;
    let l=()=>{
      let d=s=>this.locEl.querySelector(s);
      d(".kj").textContent=r.kanji,d(".kj").style.display=r.kanji?"":"none",d(".tt").textContent=r.title,d(".sb").textContent=r.sub,this.mapEl.querySelector(".zn").textContent=r.title,this.locEl.dataset.zone=r.id
    };
    if(i){
      l();
      return
    }
    this.locEl.classList.add("chg"),clearTimeout(this.locT),this.locT=setTimeout(()=>{
      l(),this.locEl.classList.remove("chg")
    },450)
  }
  updCard(t,a){
    let e=this.app.profile||{
      
    },r=this.card.querySelector(".nm b"),n=e.name||"Soul Reaper";
    r.textContent!==n&&(r.textContent=n);
    let i=this.card.querySelector(".lv");
    if(!t||!a||!a.race){
      let p="Choosing a path…";
      i.textContent!==p&&(i.textContent=p);
      for(let f of["hp","ra","pz","xp"])this.setBar(f,0,"");
      return
    }
    let l=$(a),d=`Rank ${l.idx+1} | ${l.cur?l.cur.name:""} · Soul Reaper`;
    i.textContent!==d&&(i.textContent=d),this.setBar("hp",t.hp/t.maxHp,`${Math.max(0,Math.round(t.hp))} / ${t.maxHp}`),this.setBar("ra",t.ra/t.raMax,`${Math.max(0,Math.round(t.ra))} / ${t.raMax}`);
    let s=U(a,t.rel);
    this.setBar("pz",s.f,String(s.v));
    let h=Y(a);
    this.setBar("xp",h.f,h.txt)
  }
  readSlots(){
    let t=document.getElementById("srBar");
    return t?[...t.children].map(a=>{
      let e=a.querySelector("em"),r=a.querySelector("small"),n="";for(let i of a.childNodes)i.nodeType===3&&(n+=i.textContent);return{
        label:a.getAttribute("title")||"",key:r?r.textContent:"",icon:n,cdF:e&&parseFloat(e.style.height)/100||0,cdT:e?e.textContent:"",off:a.classList.contains("off"),lock:a.classList.contains("lock"),shk:a.classList.contains("shk"),col:a.style.getPropertyValue("--c")||""
      }
    }):[]
  }
  updBar(){
    let t=this.readSlots();
    this.slots=t;
    let a=this.app.input&&this.app.input.getKeys&&this.app.input.getKeys()||{
      
    },e=t.map(r=>r.label+r.key+r.lock+r.shk+r.col).join("|");
    if(e!==this.barK){
      this.barK=e,this.bar.innerHTML="";
      for(let r of t){
        let n=Z(r.key),i=V(r.label),l=i.type&&C[i.type],d=r.col||(l?ht(l.col):void 0),s=this.h("button",{
          class:"sl","data-act":n||"",title:r.label,"aria-label":r.label
        },this.h("span",{
          class:"k"
        },_(a[n],r.key)),this.h("div",{
          class:"ic",html:(F[i.ic]||F.rune)(d)
        }),this.h("div",{
          class:"nm"
        },r.label.replace(/^(Hado|Bakudo) #\d+ · /,"")));
        s.firstChild.nextSibling.append(this.h("div",{
          class:"cd"
        })),d&&s.style.setProperty("--c",d),s.onclick=h=>{
          h.stopPropagation(),!(!n||!this.app.input)&&(this.app.input.tap(n),s.classList.add("hit"),setTimeout(()=>s.classList.remove("hit"),140),this.lastTap=n)
        },this.bar.append(s)
      }
      
    }
    [...this.bar.children].forEach((r,n)=>{
      let i=t[n];if(!i)return;r.classList.toggle("off",i.off&&!i.lock),r.classList.toggle("lock",i.lock),r.classList.toggle("shk",i.shk);let l=r.querySelector(".cd");l.style.height=(T(i.cdF)*100).toFixed(0)+"%",l.textContent!==i.cdT&&(l.textContent=i.cdT)
    })
  }
  updShikai(t,a){
    let e=X(a,t&&t.rel,t?t.ra:0,t?t.raMax:1),r=this.shk.querySelector("small"),n=this.shk.querySelector(".bar i"),i=this.shk.querySelector(".ky"),l=this.app.input&&this.app.input.getKeys&&this.app.input.getKeys()||{
      
    },d=_(l.formUp,"Y");
    this.shk.classList.toggle("no",!e.has),this.shk.classList.toggle("on",!!e.rel);
    let s,h;
    if(!a||!a.race)s="Choose your path first",h="",n.style.width="0%";
    else if(!e.has)s="Sealed · "+e.why,h="",n.style.width="0%";
    else{
      let p=Tt(t);
      s=`${p?p+" · ":""}Mastery ${e.mastery}% · Bond ${e.trust}%`+(e.rel?` · Duration ${J(e.dur)}`:""),h=`<b>${d}</b>${e.rel?"Seal":"Release"}`,n.style.width=(e.rel?e.f*100:e.mastery).toFixed(1)+"%";
      let f=t.zp&&C[t.zp.type];
      f&&this.shk.style.setProperty("--c",ht(f.col))
    }
    r.textContent!==s&&(r.textContent=s),i.innerHTML!==h&&(i.innerHTML=h)
  }
  updQuest(){
    let t=document.getElementById("srTrack"),a=t?t.innerHTML.replace(/📜\s*/g,""):"",e=this.qEl.querySelector(".bd"),r=a.trim()?a:'<div class="none">No quest tracked. Open Quests to see your log.</div>';
    e.dataset.h!==r&&(e.dataset.h=r,e.innerHTML=r)
  }
  toggleCtl(){
    this.ctlMin=!this.ctlMin,this.ctl.classList.toggle("min",this.ctlMin);
    try{
      localStorage.setItem("bwhCtl",this.ctlMin?"0":"1")
    }
    catch{
      
    }
    this.ctlK=""
  }
  fire(t){
    if(t.ui==="map"){
      this.app.bw&&this.app.bw.openMap();
      return
    }
    t.act&&this.app.input&&this.app.input.tap(t.act)
  }
  updCtl(t,a){
    let e=this.app.input&&this.app.input.getKeys&&this.app.input.getKeys()||{
      
    },r=!!(t&&t.rel),n=at.map(s=>({
      c:s,s:it(s.id,a,r),k:nt(e,s)
    })),i=n.map(s=>s.c.id+s.s.on+(s.s.why||"")+s.k).join()+this.ctlMin;
    if(i===this.ctlK)return;
    this.ctlK=i;
    let l=this.h.bind(this);
    this.ctl.querySelector(".hd em").textContent=this.ctlMin?"H · show":"H · hide";
    let d=this.ctl.querySelector(".bd");
    d.innerHTML="";
    for(let s of n)d.append(l("div",{
      class:"cr"+(s.s.on?"":" lk"),"data-c":s.c.id
    },l("kbd",{
      
    },(s.s.on||s.k)&&s.k||"—"),l("span",{
      
    },s.c.label),s.s.on?null:l("i",{
      
    },s.s.why)));
    this.tq.innerHTML="";
    for(let s of["travel","shikai","bankai","realm","talk"]){
      let h=n.find(c=>c.c.id===s),p={
        travel:"Travel",shikai:r?"Seal":"Shikai",bankai:"Bankai",realm:"Realm",talk:"Talk"
      }
      [s],f=l("button",{
        class:h.s.on?"":"lk","data-c":s,"aria-label":h.c.label+(h.s.on?"":" ("+h.s.why+")")
      },l("b",{
        
      },p),l("small",{
        
      },h.s.on?"":h.s.why==="not in the game yet"?"soon":"🔒"));
      f.onclick=c=>{
        c.stopPropagation(),h.s.on?this.fire(h.c):this.host.toast&&this.host.toast(h.c.label+": "+h.s.why)
      },this.tq.append(f)
    }
    
  }
  toggleQuest(){
    this.qMin=!this.qMin,this.qEl.classList.toggle("min",this.qMin),this.qEl.querySelector(".hd em").textContent=this.qMin?"▸":"▾"
  }
  buildBase(t){
    if(!this.base){
      let l=document.createElement("canvas");
      l.width=l.height=MB,this.base=l,this.bg=l.getContext("2d"),this.img=this.bg.createImageData(MB,MB),this.baseRow=0
    }
    let e=2*k/MB,r=this.host.terrain,n=this.host.zoneAt,i=this.img.data;
    for(let l=0;l<t*2&&this.baseRow<MB;l++,this.baseRow++){
      let d=this.baseRow;
      for(let s=0;s<MB;s++){
        let h=-k+(s+.5)*e,p=-k+(d+.5)*e,f=r(h,p),c=r(h+e,p),u=r(h,p+e),b=Math.max(.45,Math.min(1.3,1+(f-c+(f-u))*.05+(f-8)*.004)),x=Ct[n(h,p)]||[44,40,42],m=(d*MB+s)*4;
        i[m]=Math.min(255,x[0]*b*.82),i[m+1]=Math.min(255,x[1]*b*.78),i[m+2]=Math.min(255,x[2]*b*.8),i[m+3]=255
      }
      
    }
    if(this.baseRow>=MB){
      this.bg.putImageData(this.img,0,0);
      let l=this.host.kit,d=MB/(2*k),s=h=>(h+k)*d;
      this.bg.fillStyle="rgba(16,10,12,.75)";
      for(let h of l&&l.foot||[]){
        let[p,f,c,u,b]=h;
        u<0?(this.bg.beginPath(),this.bg.arc(s(p),s(f),Math.max(.6,c*d),0,6.283),this.bg.fill()):(this.bg.save(),this.bg.translate(s(p),s(f)),this.bg.rotate(-b),this.bg.fillRect(-c*d,-u*d,Math.max(.8,2*c*d),Math.max(.8,2*u*d)),this.bg.restore())
      }
      this.baseRow=1e9,this.baseOk=!0
    }
    
  }
  drawMini(t,a){
    let e=this.g,r=this.host.player;
    if(!r||!r.pos)return;
    let n=184;
    e.fillStyle="#0b0708",e.fillRect(0,0,n,n);
    let i=!!(t&&t.inRealm);
    if(this.baseOk&&!i){
      let h=MB/(2*k),p=MW*h,f=(r.pos.x+k)*h,c=(r.pos.z+k)*h;
      e.imageSmoothingEnabled=!0,e.drawImage(this.base,f-p/2,c-p/2,p,p,0,0,n,n);
      let u=n/MW,b=t&&a&&ot(a.quests,t.acad,t.grounds,r.pos.x,r.pos.z);
      if(b){
        let x=n/2+(b.x-r.pos.x)*u,m=n/2+(b.z-r.pos.z)*u,w=10,ct=x<w||x>n-w||m<w||m>n-w;
        x=Math.max(w,Math.min(n-w,x)),m=Math.max(w,Math.min(n-w,m)),e.save(),e.translate(x,m),e.rotate(Math.PI/4),e.fillStyle="#e0261d",e.strokeStyle="#000",e.lineWidth=2,e.fillRect(-6,-6,12,12),e.strokeRect(-6,-6,12,12),e.restore(),e.fillStyle="#fff",e.font="900 10px system-ui",e.textAlign="center",e.fillText("!",x,m+4),ct&&(e.globalAlpha=.6,e.strokeStyle="#e0261d",e.setLineDash([3,3]),e.beginPath(),e.moveTo(n/2,n/2),e.lineTo(x,m),e.stroke(),e.setLineDash([]),e.globalAlpha=1)
      }
      for(let x of t&&t.grounds||[]){
        let m=n/2+(x.x-r.pos.x)*u,w=n/2+(x.z-r.pos.z)*u;
        m<0||m>n||w<0||w>n||(e.strokeStyle="rgba(255,90,80,.55)",e.lineWidth=1.5,e.beginPath(),e.arc(m,w,14,0,6.283),e.stroke())
      }
      
    }
    else if(i){
      let s=e.createRadialGradient(n/2,n/2,10,n/2,n/2,n/1.4);
      s.addColorStop(0,"#3a2a10"),s.addColorStop(1,"#0b0708"),e.fillStyle=s,e.fillRect(0,0,n,n)
    }
    let l=e.createRadialGradient(n/2,n/2,n*.3,n/2,n/2,n*.75);
    l.addColorStop(0,"rgba(0,0,0,0)"),l.addColorStop(1,"rgba(40,0,4,.65)"),e.fillStyle=l,e.fillRect(0,0,n,n),e.strokeStyle="rgba(255,255,255,.06)",e.lineWidth=1;
    for(let s=46;s<n;s+=46)e.beginPath(),e.moveTo(s,0),e.lineTo(s,n),e.moveTo(0,s),e.lineTo(n,s),e.stroke();
    let d=i&&t.A?t.A.yaw||0:r.yaw;
    e.save(),e.translate(n/2,n/2),e.rotate(-d+Math.PI),e.fillStyle="#fff",e.strokeStyle="#a3121a",e.lineWidth=2.5,e.beginPath(),e.moveTo(0,-10),e.lineTo(7,8),e.lineTo(0,4),e.lineTo(-7,8),e.closePath(),e.stroke(),e.fill(),e.restore()
  }
  closePanel(){
    this.pEl&&(this.pEl.remove(),this.pEl=null,this.app.input&&(this.app.input.enabled=!0))
  }
  panel(t){
    this.closePanel();
    let a=this.h.bind(this),e=this.sr(),r=e&&e.b,n=e&&e.sr,i=a("div",{
      class:"bx"
    }),l=a("button",{
      class:"x",onclick:()=>this.closePanel()
    },"Close"),d=(s,h)=>a("div",{
      class:"row"
    },a("span",{
      
    },s),a("span",{
      
    },h));
    if(!r||!r.race)i.append(l,a("h2",{
      class:"bwhInk"
    },"Bleach World"),a("p",{
      
    },"Choose your path first."));
    else if(t==="quests"){
      i.append(l,a("h2",{
        class:"bwhInk"
      },"Quest Log"));
      let s=tt(r),h=s.filter(c=>!c.done),p=B?B(r):[];
      i.append(a("h3",{
        
      },"Active")),h.length||i.append(a("p",{
        
      },"No active quests."));
      for(let c of h)i.append(a("div",{
        class:"q","data-q":c.id
      },a("div",{
        class:"qh"
      },a("b",{
        
      },c.name),a("button",{
        class:"qb","data-bwcancel-panel":c.id,onclick:u=>{
          u.stopPropagation(),n&&n.qCancel&&(n.qCancel(c.id),this.panel("quests"))
        }
      },"✕ Cancel")),...c.steps.map((u,b)=>a("small",{
        
      },(b<c.step?"✓ ":b===c.step?"▸ ":"• ")+u+(b===c.step&&c.need?` (${c.n}/${c.need})`:"")))));
      if(p.length){
        i.append(a("h3",{
          
        },"Available / Restart"));
        for(let c of p){
          let u=L&&L[c];
          u&&i.append(a("div",{
            class:"q","data-q-avail":c
          },a("div",{
            class:"qh"
          },a("b",{
            
          },u.name),a("button",{
            class:"qb go","data-bwrestart":c,onclick:b=>{
              b.stopPropagation(),n&&n.qRestart&&(n.qRestart(c),this.panel("quests"))
            }
          },"▶ Start / Restart")),a("small",{
            
          },u.steps[0]||"")))
        }
        
      }
      let f=s.filter(c=>c.done);
      if(f.length){
        i.append(a("h3",{
          
        },"Completed"));
        for(let c of f)i.append(a("div",{
          class:"q d","data-q":c.id
        },a("b",{
          
        },"✓ "+c.name)))
      }
      
    }
    else if(t==="ranks"){
      let s=$(r);
      if(i.append(l,a("h2",{
        class:"bwhInk"
      },"Ranks"),d("Current",`${s.cur.name} (${s.idx+1} of ${s.total})`),d("Next",s.next?s.next.name:"Top rank")),s.next){
        i.append(a("h3",{
          
        },"To reach "+s.next.name)),s.needs.length||i.append(a("p",{
          
        },"Ready: the next rank comes with your next result."));
        for(let h of s.needs)i.append(d(h.what,h.need>1?`${h.have} / ${h.need}`:"—"))
      }
      
    }
    else if(t==="zp"){
      let s=n&&n.zp;
      if(i.append(l,a("h2",{
        class:"bwhInk"
      },"Zanpakutō")),!s)i.append(a("p",{
        
      },"Your blade has not spoken yet."));
      else{
        let h=C[s.type];
        if(i.append(d("Name",r.named?s.name:"??? (not learned yet)"),d("Element",h?h.label:s.type),d("Bond",(r.trust|0)+" / 100"),d("Shikai",r.shikai?"Awakened"+(n.rel?" · released":""):"Sealed"),d("Mastery",(r.mastery|0)+"%"),...(()=>{try{return window.__slLore!==false&&window.SLLore?window.SLLore.zpEls(a,s.type):[]}catch(e){return[]}})()),r.shikai&&h){
          i.append(a("h3",{
            
          },"Shikai kit"));
          for(let p of h.kit)i.append(d(p.name,`${p.cost} reiatsu · ${p.cd}s`))
        }
        
      }
      
    }
    else if(t==="trials"){
      i.append(l,a("h2",{
        class:"bwhInk"
      },"Trials"));
      for(let s of et(r))i.append(d(s.name,s.done?"✓ Passed":"Not yet"))
    }
    else{
      i.append(l,a("h2",{
        class:"bwhInk"
      },"Stats"));
      let s=$(r);
      i.append(d("Rank",s.cur.name),d("HP",`${Math.round(n.hp)} / ${n.maxHp}`),d("Reiatsu",`${Math.round(n.ra)} / ${n.raMax}`),d("Spiritual pressure",String(U(r,n.rel).v)),d("Soul XP",String(r.xp|0)),d("Hollows purified",String(r.kills|0)));
      let h=r.stats||{
        
      },p=Object.keys(h);
      if(p.length){
        i.append(a("h3",{
          
        },"Record"));
        for(let f of p)i.append(d(f.replace(/([A-Z])/g," $1").replace(/^./,c=>c.toUpperCase()),String(h[f])))
      }
      
    }
    return this.pEl=a("div",{
      id:"bwhPanel","data-kind":t,onclick:s=>{
        s.target===this.pEl&&this.closePanel()
      }
    },i),document.body.append(this.pEl),this.app.input&&(this.app.input.enabled=!1,this.app.input.releaseLock&&this.app.input.releaseLock()),this.pEl
  }
  
};
function Tt(o){
  let t=o&&o.zp,a=o&&o.b;
  return t&&a&&a.named?t.name:""
}
export{
  Dt as attach
};

