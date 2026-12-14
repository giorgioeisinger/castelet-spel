// 3D-camping: een speelgoedwereld op basis van de plattegrond van Le Castelet.
import * as THREE from './three.module.min.js';

export function create(G, host){
  const W=(x,y)=>[(x-850)/25,(y-1000)/25];      // plan -> world
  const P=(X,Z)=>[X*25+850,Z*25+1000];          // world -> plan
  const busy=()=>!!document.getElementById('layer').firstElementChild;

  /* ---------- DOM ---------- */
  const root=document.createElement('div');root.id='w3';
  root.innerHTML=`<canvas aria-label="3D-camping"></canvas>
   <div class="joy" id="joy" aria-label="Joystick"><div class="knob"></div></div>
   <div class="w3b"><button id="w3l" aria-label="Draai naar links">⟲</button><button id="w3r" aria-label="Draai naar rechts">⟳</button></div>
   <button class="talk" id="w3talk" hidden></button>
   <div class="w3load" id="w3load">De camping wordt gebouwd…</div>`;
  host.appendChild(root);
  const canvas=root.querySelector('canvas'),talk=root.querySelector('#w3talk');

  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.75));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  const scene=new THREE.Scene();const SKY=new THREE.Color('#a8dcff');scene.background=SKY;scene.fog=new THREE.Fog(SKY,40,90);
  const cam=new THREE.PerspectiveCamera(48,1,.1,250);
  scene.add(new THREE.HemisphereLight('#ffffff','#6f8f4f',2.2));
  const sun=new THREE.DirectionalLight('#fff1d6',2.6);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-20,right:20,top:20,bottom:-20,near:1,far:90});sun.shadow.bias=-0.0006;
  scene.add(sun,sun.target);

  /* ---------- helpers ---------- */
  const mats={};const M=c=>mats[c]||(mats[c]=new THREE.MeshLambertMaterial({color:c}));
  const add=(o,parent=scene)=>{parent.add(o);return o};
  const shade=m=>{m.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});return m};
  function mesh(geo,c,x=0,y=0,z=0){const m=new THREE.Mesh(geo,M(c));m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;return m}
  const boxG=(w,h,d)=>new THREE.BoxGeometry(w,h,d);
  function box(w,h,d,c,x,y,z,parent=scene){return add(mesh(boxG(w,h,d),c,x,y+h/2,z),parent)}
  const blocks=[],occl=[];
  const own=m=>{m.material=m.material.clone();m.material.transparent=true;occl.push(m);return m};
  function bld(x1,y1,x2,y2,h,wall,roof){
    const [a,b]=W(x1,y1),[c,d]=W(x2,y2),w=c-a,dp=d-b,cx=(a+c)/2,cz=(b+d)/2;
    const wm=box(w,h,dp,wall,cx,0,cz);own(wm);
    if(roof){const g=new THREE.ConeGeometry(.7071,1,4,1);g.rotateY(Math.PI/4);const r=mesh(g,roof,cx,h+h*.25,cz);r.scale.set(w*1.08,h*.5,dp*1.08);own(add(r))}
    blocks.push([x1-10,y1-10,x2+10,y2+10]);
  }
  function sprite(draw,w,h,sw,sh){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthWrite:false}));s.scale.set(sw,sh,1);return s}
  function rr(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()}
  const FONT='Fredoka, Nunito, system-ui, sans-serif';
  const label=(text,bg='rgba(27,36,64,.88)',fg='#fff')=>sprite((g,w,h)=>{g.font=`600 56px ${FONT}`;const tw=Math.min(w-20,g.measureText(text).width+60);rr(g,(w-tw)/2,14,tw,h-28,(h-28)/2);g.fillStyle=bg;g.fill();g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';g.fillText(text,w/2,h/2+3)},640,128,4.2,.84);
  const rnd=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x)};

  /* ---------- ground (drawn from the 2D plan) ---------- */
  const big=mesh(new THREE.PlaneGeometry(400,400),'#5d8f3c',0,-.02,0);big.rotation.x=-Math.PI/2;big.castShadow=false;add(big);
  const [gx1,gz1]=W(140,80),[gx2,gz2]=W(1560,1910);
  const groundMat=new THREE.MeshLambertMaterial({color:'#ffffff'});
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(gx2-gx1,gz2-gz1),groundMat);ground.rotation.x=-Math.PI/2;ground.position.set((gx1+gx2)/2,0,(gz1+gz2)/2);ground.receiveShadow=true;add(ground);
  async function paintGround(){
    let svg=G.campMap('ground');svg=svg.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="2640" ');
    const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));
    try{
      const img=new Image();await new Promise((ok,no)=>{img.onload=ok;img.onerror=no;img.src=url});
      const c=document.createElement('canvas');c.width=2048;c.height=2640;c.getContext('2d').drawImage(img,0,0,2048,2640);
      const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=renderer.capabilities.getMaxAnisotropy();
      if(groundMat.map)groundMat.map.dispose();groundMat.map=t;groundMat.needsUpdate=true;
    }catch(e){groundMat.color.set('#cfe7a6')}
    URL.revokeObjectURL(url);
  }

  /* ---------- static world ---------- */
  // water shimmer on the river
  const RIVER=[[505,80],[655,80],[600,420],[560,720],[505,1000],[470,1200],[380,1450],[330,1700],[320,1910],[140,1910],[140,1380],[300,1150],[340,960],[390,720],[450,420]];
  const rshape=new THREE.Shape(RIVER.map(([x,y])=>{const [X,Z]=W(x,y);return new THREE.Vector2(X,-Z)}));
  const water=new THREE.Mesh(new THREE.ShapeGeometry(rshape),new THREE.MeshLambertMaterial({color:'#4fb6e8',transparent:true,opacity:.55}));
  water.rotation.x=-Math.PI/2;water.position.y=.04;add(water);
  // stones + ducks in the river
  [[470,1095,1],[455,1135,.6],[520,880,.7],[430,1300,.8]].forEach(([x,y,s])=>{const [X,Z]=W(x,y);const st=mesh(new THREE.DodecahedronGeometry(.55*s),'#9a9a92',X,.15,Z);st.scale.y=.5;add(st)});
  const ducks=[];[[540,620],[420,1500],[380,1650]].forEach(([x,y],i)=>{const d=new THREE.Group();d.add(mesh(new THREE.SphereGeometry(.28,10,8),'#fff',0,.15,0),mesh(new THREE.SphereGeometry(.16,10,8),'#2f7d32',0,.42,.18),mesh(boxG(.1,.05,.14),'#ffb400',0,.4,.35));d.scale.setScalar(.9);const [X,Z]=W(x,y);d.position.set(X,0,Z);d.userData={x:X,z:Z,p:i*2};ducks.push(add(d))});

  // trees
  const trunkG=new THREE.CylinderGeometry(.12,.16,.9,6),coneG=new THREE.ConeGeometry(.9,2,7),ballG=new THREE.IcosahedronGeometry(1,0);
  function tree(x,y,s=1,kind=0){const [X,Z]=W(x,y);const t=new THREE.Group();t.add(mesh(trunkG,'#7a5230',0,.45,0));
    const top=kind?mesh(coneG,'#3f7d2c',0,1.7,0):mesh(ballG,['#4a8f34','#5aa03c','#3f7d2c'][Math.floor(rnd(x+y)*3)],0,1.6,0);if(!kind)top.scale.set(1,1.1,1);t.add(top);
    t.scale.setScalar(s);t.position.set(X,0,Z);t.rotation.y=rnd(x*y)*6;return add(shade(t))}
  for(let i=0;i<70;i++){const y=90+i*26,x=150+rnd(i)*((y<1300?300:150))*(1-y/2600);tree(x+(y>1350?-20:0),y,1+rnd(i+9)*.5,i%3===0?1:0)}
  for(let i=0;i<34;i++){const y=100+i*55;tree(1360+rnd(i+3)*170,y,1+rnd(i)*.4,i%2)}
  [[600,900],[580,1300],[690,1320],[540,1560],[760,1560],[520,1700],[700,1880],[420,1880],[600,1000],[740,620],[560,1180],[520,1450],[760,1980],[900,1900],[1100,1895]].forEach(([x,y],i)=>tree(x,y,1.1+rnd(i)*.4,i%4===0?1:0));
  [[1000,560],[900,560],[1280,700],[1020,1080],[1120,1220]].forEach(([x,y],i)=>tree(x,y,.75,0));

  // buildings
  bld(1040,918,1260,998,2.2,'#f4e4c8','#d9774b');                     // accueil + bar
  bld(1135,500,1275,700,2.4,'#ead6b8','#b5563a');                     // mini-club
  [[1110,527],[1110,632]].forEach(([x,y])=>{const [X,Z]=W(x,y);own(add(mesh(new THREE.CylinderGeometry(.9,.95,3.4,12),'#e2c9a6',X,1.7,Z)));own(add(mesh(new THREE.ConeGeometry(1.1,1.4,12),'#b5563a',X,4.1,Z)));blocks.push([x-28,y-28,x+28,y+28])});
  bld(996,815,1056,877,1.5,'#eef1f6','#7f97b2');bld(948,1462,1016,1516,1.5,'#eef1f6','#7f97b2'); // sanitaires
  const signA=label('Accueil · Bar','#e07a4b');const [sax,saz]=W(1150,915);signA.position.set(sax,3.3,saz);add(signA);
  const signC=label('Mini-club','#b5563a');const [scx,scz]=W(1200,600);signC.position.set(scx,4,scz);add(signC);
  // pool
  {const [a,b]=W(1132,718),[c,d]=W(1224,834),w=c-a,dp=d-b,cx=(a+c)/2,cz=(b+d)/2;
   [[w+.4,.18,.2,cx,cz-dp/2],[w+.4,.18,.2,cx,cz+dp/2],[.2,.18,dp,cx-w/2,cz],[.2,.18,dp,cx+w/2,cz]].forEach(([bw,bh,bd,x,z])=>box(bw,bh,bd,'#ffffff',x,0,z));
   const wtr=mesh(boxG(w,.08,dp),'#38b6ef',cx,.04,cz);wtr.material=new THREE.MeshLambertMaterial({color:'#38b6ef',transparent:true,opacity:.85});add(wtr);
   blocks.push([1132,718,1224,834]);
   for(let i=0;i<4;i++){const [x,z]=W(1100,735+i*22);box(.5,.12,.9,'#fff',x,.15,z);box(.5,.3,.12,'#2463eb',x,.27,z-.4)}
   [[1270,880],[1105,880],[1240,700]].forEach(([x,y],i)=>{const [X,Z]=W(x,y);add(mesh(new THREE.CylinderGeometry(.05,.05,2,6),'#fff',X,1,Z));add(mesh(new THREE.ConeGeometry(1.1,.5,8),['#ff4b3e','#ffc83d','#2463eb'][i],X,2.1,Z))});
  }
  // pétanque balls
  [[1268,790],[1282,805],[1272,830]].forEach(([x,y])=>{const [X,Z]=W(x,y);add(mesh(new THREE.SphereGeometry(.14,10,8),'#c9ccd6',X,.14,Z))});
  // playground
  {const [x,z]=W(650,690);const g=new THREE.Group();g.position.set(x,0,z);
   g.add(mesh(boxG(.9,1.6,.9),'#ffc83d',0,.8,0));const sl=mesh(boxG(.7,.08,2.4),'#ff4b3e',0,.85,1.5);sl.rotation.x=.55;g.add(sl);add(shade(g));
   const [sx,sz]=W(650,800);const s=new THREE.Group();s.position.set(sx,0,sz);
   [-1.2,1.2].forEach(dx=>{const l1=mesh(new THREE.CylinderGeometry(.07,.07,2.2,6),'#2463eb',dx,1.05,-.4);l1.rotation.x=.25;const l2=mesh(new THREE.CylinderGeometry(.07,.07,2.2,6),'#2463eb',dx,1.05,.4);l2.rotation.x=-.25;s.add(l1,l2)});
   const bar=mesh(new THREE.CylinderGeometry(.07,.07,2.6,6),'#2463eb',0,2.1,0);bar.rotation.z=Math.PI/2;s.add(bar);
   [-.5,.5].forEach(dx=>{s.add(mesh(boxG(.02,1.4,.02),'#555',dx-.15,1.35,0),mesh(boxG(.02,1.4,.02),'#555',dx+.15,1.35,0),mesh(boxG(.4,.06,.25),'#ff7a29',dx,.62,0))});add(shade(s))}
  {const [x,z]=W(1200,1024);const g=new THREE.Group();g.position.set(x,0,z);g.add(mesh(boxG(.7,1.1,.7),'#8e5cf2',0,.55,0));const sl=mesh(boxG(.5,.06,1.6),'#ffc83d',0,.6,1);sl.rotation.x=.55;g.add(sl);add(shade(g))}
  // football court goals
  [[650,1093],[650,1229]].forEach(([x,y])=>{const [X,Z]=W(x,y);const g=new THREE.Group();g.position.set(X,0,Z);g.add(mesh(boxG(.08,1,.08),'#fff',-1,.5,0),mesh(boxG(.08,1,.08),'#fff',1,.5,0),mesh(boxG(2.08,.08,.08),'#fff',0,1,0));add(shade(g))});
  // fitness posts
  [[580,1385],[615,1385],[570,1420],[640,1428],[590,1455],[625,1458]].forEach(([x,y],i)=>{const [X,Z]=W(x,y);add(mesh(new THREE.CylinderGeometry(.1,.1,1.3,6),'#7a5230',X,.65,Z));if(i%2)add(mesh(boxG(.9,.08,.08),'#e2231a',X,1.2,Z))});
  // pumptrack humps
  for(let i=0;i<10;i++){const a=i/10*Math.PI*2,cx=620,cy=1767,ex=Math.cos(a)*60,ey=Math.sin(a)*22,r=38*Math.PI/180;const x=cx+ex*Math.cos(r)-ey*Math.sin(r),y=cy+ex*Math.sin(r)+ey*Math.cos(r);const [X,Z]=W(x,y);const h=mesh(new THREE.SphereGeometry(.45,10,6,0,Math.PI*2,0,Math.PI/2),'#8b6b4a',X,0,Z);h.scale.y=.5;add(h)}
  // railway
  const RAIL=[[1090,80],[1255,380],[1300,560],[1310,900],[1270,1200],[1240,1600],[1225,1910]].map(([x,y])=>W(x,y));
  const railLen=[0];for(let i=1;i<RAIL.length;i++)railLen.push(railLen[i-1]+Math.hypot(RAIL[i][0]-RAIL[i-1][0],RAIL[i][1]-RAIL[i-1][1]));
  const LEN=railLen[railLen.length-1];
  const railAt=s=>{s=Math.max(0,Math.min(LEN,s));let i=1;while(i<RAIL.length-1&&railLen[i]<s)i++;const a=RAIL[i-1],b=RAIL[i],t=(s-railLen[i-1])/(railLen[i]-railLen[i-1]);return[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,Math.atan2(b[0]-a[0],b[1]-a[1])]};
  {const sl=new THREE.InstancedMesh(boxG(1.2,.08,.22),M('#6b4a2e'),Math.ceil(LEN/.7));const o=new THREE.Object3D();let k=0;
   for(let s=0;s<LEN;s+=.7){const [x,z,r]=railAt(s);o.position.set(x,.04,z);o.rotation.set(0,r,0);o.updateMatrix();sl.setMatrixAt(k++,o.matrix)}sl.count=k;add(sl);
   for(let i=1;i<RAIL.length;i++){const a=RAIL[i-1],b=RAIL[i],L=Math.hypot(b[0]-a[0],b[1]-a[1]),r=Math.atan2(b[0]-a[0],b[1]-a[1]);
     [-.35,.35].forEach(off=>{const m=mesh(boxG(.07,.1,L),'#5b5f6b',(a[0]+b[0])/2+Math.cos(r)*off,.1,(a[1]+b[1])/2-Math.sin(r)*off);m.rotation.y=r;add(m)})}}
  // the little steam train
  const train=new THREE.Group();const cars=[];
  {const loco=new THREE.Group();loco.add(mesh(boxG(1,.5,1.6),'#1b2440',0,.45,0),mesh(new THREE.CylinderGeometry(.38,.38,1.1,12),'#e2231a',0,.95,.25),mesh(boxG(.95,.8,.6),'#1b2440',0,1.05,-.5),mesh(new THREE.CylinderGeometry(.12,.18,.5,8),'#222',0,1.5,.6));
   loco.children[1].rotation.x=Math.PI/2;cars.push(loco);
   for(let i=0;i<3;i++){const w=new THREE.Group();w.add(mesh(boxG(1,.9,1.5),['#2f7d32','#c58a12','#2463eb'][i],0,.75,0),mesh(boxG(1.15,.1,1.65),'#f4e4c8',0,1.25,0));cars.push(w)}
   cars.forEach(c=>train.add(shade(c)));add(train)}
  let trainS=-30,trainWait=8,trainSaid=false;
  // road + parked cars + gate
  function car(c){const g=new THREE.Group();g.add(mesh(boxG(1,.45,2),c,0,.38,0),mesh(boxG(.9,.4,1.1),c,0,.8,-.1),mesh(boxG(.85,.32,1.05),'#bfe6ff',0,.82,-.1));
    [[-.5,.6],[.5,.6],[-.5,-.6],[.5,-.6]].forEach(([x,z])=>{const w=mesh(new THREE.CylinderGeometry(.2,.2,.15,10),'#222',x,.2,z);w.rotation.z=Math.PI/2;g.add(w)});return shade(g)}
  [[1350,1230,'#e2231a'],[1395,1270,'#ffffff'],[1350,1320,'#2463eb']].forEach(([x,y,c])=>{const k=add(car(c));const [X,Z]=W(x,y);k.position.set(X,0,Z)});
  {const [x,z]=W(1305,935);add(mesh(boxG(.25,1.1,.25),'#fff',x,.55,z));const pole=mesh(boxG(.12,.12,2.2),'#e2231a',x,1,z+1.1);add(pole);
   const sg=label('ENTRÉE','#ffffff','#1b2440');sg.position.set(x+1.2,2,z-.6);add(sg)}

  /* ---------- people ---------- */
  function figure(c){
    const g=new THREE.Group(),body=new THREE.Group();g.add(body);
    if(c.frog){body.add(mesh(new THREE.SphereGeometry(.55,14,10),'#4fb24a',0,.5,0));body.children[0].scale.set(1,.8,1);
      [-.25,.25].forEach(x=>{body.add(mesh(new THREE.SphereGeometry(.2,12,8),'#4fb24a',x,.9,.15),mesh(new THREE.SphereGeometry(.13,12,8),'#fff',x,.95,.27),mesh(new THREE.SphereGeometry(.07,8,6),'#1b2440',x,.96,.37))});
      const b=mesh(new THREE.CylinderGeometry(.35,.38,.1,14),'#1b2440',0,1.1,0);b.rotation.x=-.25;body.add(b);
      g.userData.legs=[];return shade(g)}
    const legs=[-.1,.1].map(x=>{const l=mesh(new THREE.CylinderGeometry(.07,.07,.38,6),'#2b3a67',x,.19,0);l.geometry.translate(0,-.19,0);l.position.y=.38;body.add(l);return l});
    body.add(mesh(new THREE.CylinderGeometry(.2,.27,.55,10),c.shirt,0,.65,0));
    body.add(mesh(new THREE.SphereGeometry(.25,14,10),c.skin,0,1.15,0));
    const hair=mesh(new THREE.SphereGeometry(.27,14,8,0,Math.PI*2,0,Math.PI/2),c.hair,0,1.17,-.02);if(c.st==='bald')hair.scale.set(1,.25,1);body.add(hair);
    if(c.st==='long')body.add(mesh(boxG(.46,.45,.12),c.hair,0,1.02,-.17));
    if(c.st==='bun')body.add(mesh(new THREE.SphereGeometry(.12,10,8),c.hair,0,1.45,-.08));
    if(c.st==='pony')body.add(mesh(new THREE.SphereGeometry(.1,10,8),c.hair,0,1.2,-.3));
    if(c.acc==='cap'||c.acc==='kepi')body.add(mesh(boxG(.3,.04,.25),c.acc==='kepi'?'#1d3b8f':c.shirt,0,1.32,.2));
    if(c.acc==='apron')body.add(mesh(boxG(.32,.4,.04),'#fff',0,.6,.25));
    [-.09,.09].forEach(x=>body.add(mesh(new THREE.SphereGeometry(.035,6,6),'#1b2440',x,1.18,.23)));
    [-.3,.3].forEach(x=>{const a=mesh(new THREE.CylinderGeometry(.06,.06,.45,6),c.shirt,x,.68,0);a.rotation.z=x>0?.25:-.25;body.add(a)});
    g.userData.legs=legs;return shade(g);
  }

  /* ---------- interactive spots ---------- */
  const SPOTS={accueil:[1080,885],bar:[1225,885],piscine:[1105,770],petanque:[1270,850],club:[1062,610],jeux:[705,700],foot:[700,1160],fitness:[660,1400],pump:[700,1730],riviere:[470,1095],sanitaire:[925,1490],sortie:[1385,960],tresor:[560,990]};
  const npcs=[];const hit=[];
  const markTex={};const markG=new THREE.PlaneGeometry(.8,.8);
  const mark=(t,bg)=>{const s=sprite((g,w,h)=>{g.beginPath();g.arc(w/2,h/2,w/2-6,0,Math.PI*2);g.fillStyle=bg;g.fill();g.lineWidth=8;g.strokeStyle='#fff';g.stroke();g.fillStyle=bg==='#ffd23f'?'#1b2440':'#fff';g.font=`700 80px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText(t,w/2,h/2+4)},128,128,.75,.75);return s};
  for(const l of G.LOCS){
    const [x,y]=SPOTS[l.id]||[l.x,l.y];const [X,Z]=W(x,y);let obj,name;
    if(l.id==='sortie'){obj=car('#2463eb');obj.rotation.y=Math.PI;name='Naar het dorp';}
    else{const who=G.ACTS[l.acts[0]].who;const c=G.CH[who];obj=figure(c);name=c.n;
      if(l.id==='riviere')obj.position.y=.25;}
    obj.position.x=X;obj.position.z=Z;obj.rotation.y=obj.rotation.y||Math.atan2(-X,-Z)*0;add(obj);
    const lb=label(l.id==='sortie'?'🚗 Naar het dorp':name);lb.position.set(X,l.id==='riviere'?2:1.95,Z);add(lb);
    const mk=mark('!','#ff4b3e');mk.position.set(X,2.65,Z);add(mk);
    obj.userData.spot=l.id;hit.push(obj);npcs.push({id:l.id,loc:l,obj,mk,X,Z,name:l.id==='sortie'?'🚗 Naar het dorp':'💬 '+name,r:l.id==='riviere'?3.2:2.3});
  }
  // treasure chest
  const chest=new THREE.Group();chest.add(mesh(boxG(1.1,.6,.7),'#8a5a2b',0,.3,0),mesh(boxG(1.15,.25,.75),'#a8702f',0,.72,0),mesh(boxG(.2,.25,.06),'#ffd23f',0,.5,.38));shade(chest);
  {const [X,Z]=W(...SPOTS.tresor);chest.position.set(X,0,Z);chest.userData.spot='tresor';chest.visible=false;add(chest);hit.push(chest);
   const mk=mark('★','#ffd23f');mk.position.set(X,1.7,Z);add(mk);npcs.push({id:'tresor',loc:G.TREASURE,obj:chest,mk,X,Z,name:'🧰 Le trésor !',r:2.3})}

  /* ---------- campers, pitch numbers, home ---------- */
  const camp=new THREE.Group();add(camp);
  function tentM(c){const g=new THREE.Group();const t=mesh(new THREE.ConeGeometry(.95,1.15,4),c,0,.575,0);t.rotation.y=Math.PI/4;g.add(t);const d=mesh(new THREE.ConeGeometry(.42,.7,3),'#3a1d10',0,.35,.36);d.rotation.y=Math.PI;g.add(d);return g}
  function caravanM(c){const g=new THREE.Group();g.add(mesh(boxG(1,.95,1.9),'#fafafa',0,.6,0),mesh(boxG(1.02,.14,1.92),c,0,.45,0),mesh(boxG(1.02,.28,.5),'#9fdcff',0,.82,.3));const w=mesh(new THREE.CylinderGeometry(.2,.2,1.1,10),'#222',0,.2,0);w.rotation.z=Math.PI/2;g.add(w,mesh(boxG(.08,.08,.6),'#555',0,.25,1.2));return g}
  function camperM(c){const g=new THREE.Group();g.add(mesh(boxG(1.05,1.1,2),'#fafafa',0,.75,-.15),mesh(boxG(1.05,.6,.6),'#fafafa',0,.55,1.1),mesh(boxG(1,.28,.05),'#9fdcff',0,.75,1.41),mesh(boxG(1.07,.14,2.6),c,0,.62,.1));
    [[-.5,.8],[.5,.8],[-.5,-.8],[.5,-.8]].forEach(([x,z])=>{const w=mesh(new THREE.CylinderGeometry(.2,.2,.14,10),'#222',x,.2,z);w.rotation.z=Math.PI/2;g.add(w)});return g}
  function mobilM(c){const g=new THREE.Group();g.add(mesh(boxG(1.4,1,2.5),'#fdf8ef',0,.62,0));const r=mesh(new THREE.ConeGeometry(.7071,1,4),c,0,1.35,0);r.geometry.rotateY(Math.PI/4);r.scale.set(1.6,.5,2.7);g.add(r,mesh(boxG(1.5,.1,.9),'#a8702f',0,.1,1.6),mesh(boxG(.05,.4,.5),'#9fdcff',.71,.75,-.3),mesh(boxG(.05,.6,.3),'#8a5a3b',.71,.42,.5));return g}
  function flag(){const g=new THREE.Group();g.add(mesh(new THREE.CylinderGeometry(.03,.03,1.6,6),'#6b4226',0,.8,0));['#2463eb','#ffffff','#e2231a'].forEach((c,i)=>g.add(mesh(boxG(.18,.35,.02),c,.11+i*.18,1.4,0)));return g}
  const numCache={};
  function numSprite(n,mine){return sprite((g,w,h)=>{rr(g,6,6,w-12,h-12,18);g.fillStyle=mine?'#ffd23f':'#ffffff';g.fill();g.lineWidth=6;g.strokeStyle=mine?'#ff4b3e':'#4d7a2c';g.stroke();g.fillStyle='#1b2440';g.font=`700 64px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText(String(n),w/2,h/2+3)},128,96,.62,.46)}
  let homeObj=null,sig='';
  function buildCamp(){
    const S=G.S;const s=[S.pitch,S.kind,S.color].join('|');if(s===sig)return;sig=s;
    while(camp.children.length)camp.remove(camp.children[0]);
    const pal=['#ff7a29','#2a9d8f','#8e5cf2','#ffc83d','#e2231a','#2463eb','#2fa84f'];
    for(const [n,x,y] of G.PITCHES){
      const [X,Z]=W(x,y),mine=n===S.pitch,mh=G.MH.includes(n);
      const post=mesh(new THREE.CylinderGeometry(.04,.04,.8,6),'#6b4226',X-.95,.4,Z+1.15);camp.add(post);
      const sp=numSprite(n,mine);sp.position.set(X-.95,1,Z+1.15);camp.add(sp);
      let o=null;const r=rnd(n*3.7);
      if(mine){o=S.kind==='tente'?tentM(S.color):S.kind==='caravane'?caravanM(S.color):S.kind==='campingcar'?camperM(S.color):mobilM(S.color);
        const f=flag();f.position.set(.8,0,-.6);o.add(f);homeObj=o;o.userData.spot='home'}
      else if(mh)o=mobilM(['#e05a3f','#2a9d8f','#ff7a29'][n%3]);
      else if(r<.4)o=tentM(pal[n%pal.length]);else if(r<.62)o=caravanM(pal[(n+2)%pal.length]);else if(r<.72)o=camperM(pal[(n+4)%pal.length]);
      if(o){o.position.set(X+.1,0,Z-.2);o.rotation.y=(rnd(n)-.5)*.3;camp.add(shade(o))}
    }
    const hi=hit.indexOf(homeHit);if(hi>=0)hit.splice(hi,1);homeHit=homeObj;if(homeObj)hit.push(homeObj);
    const old=M(player.userData.col||'#ff4b3e');player.traverse(o=>{if(o.isMesh&&o.material===old)o.material=M(S.color)});player.userData.col=S.color;
    paintGround();
  }
  let homeHit=null;

  /* ---------- player ---------- */
  const player=figure({skin:'#f3c9a8',hair:'#7a4321',st:'short',shirt:G.S.color});add(player);
  player.userData.col=G.S.color;
  const ring=mesh(new THREE.RingGeometry(.35,.5,24),'#ffffff',0,.05,0);ring.rotation.x=-Math.PI/2;ring.material=new THREE.MeshBasicMaterial({color:'#fff',transparent:true,opacity:.8});ring.visible=false;add(ring);

  let occT=0,px=0,pz=0,face=0,camYaw=0,yawT=0,dist=14.5,path=null,goal=null,moving=false,lastPitch=0,lastSay=0,saveT=0,t0=performance.now(),running=false,raf=0;
  function setFromState(){const S=G.S;let p=S.pos&&!S.pos.out?S.pos.p:null;if(!p){const q=G.pitchXY(S.pitch);p=[q[0]+40,q[1]+50]}if(blocked(...W(...p)))p=[1150,905];[px,pz]=W(...p)}

  /* ---------- collision ---------- */
  function inPoly(x,y,poly){let c=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [xi,yi]=poly[i],[xj,yj]=poly[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)c=!c}return c}
  const RAILP=[[1090,80],[1255,380],[1300,560],[1310,900],[1270,1200],[1240,1600],[1225,1910]];
  const railX=y=>{for(let i=1;i<RAILP.length;i++){const [x1,y1]=RAILP[i-1],[x2,y2]=RAILP[i];if(y>=y1&&y<=y2)return x1+(x2-x1)*(y-y1)/(y2-y1)}return 1300};
  function blocked(X,Z){const [x,y]=P(X,Z);
    if(x<150||y<95||y>1900)return true;
    if(inPoly(x,y,RIVER))return true;
    if(x>railX(y)-22&&!(y>915&&y<1000&&x<1430))return true;
    for(const b of blocks)if(x>b[0]&&x<b[2]&&y>b[1]&&y<b[3])return true;
    return false}

  /* ---------- input: joystick ---------- */
  const joy=root.querySelector('#joy'),knob=joy.firstElementChild;const J={x:0,y:0,on:false,id:null};
  joy.addEventListener('pointerdown',e=>{J.on=true;J.id=e.pointerId;joy.setPointerCapture(e.pointerId);jmove(e);e.preventDefault()});
  joy.addEventListener('pointermove',e=>{if(J.on&&e.pointerId===J.id)jmove(e)});
  const jend=()=>{J.on=false;J.x=J.y=0;knob.style.transform=''};joy.addEventListener('pointerup',jend);joy.addEventListener('pointercancel',jend);
  function jmove(e){const r=joy.getBoundingClientRect(),R=r.width/2;let x=(e.clientX-r.left-R)/R,y=(e.clientY-r.top-R)/R;const l=Math.hypot(x,y);if(l>1){x/=l;y/=l}J.x=x;J.y=y;knob.style.transform=`translate(${x*R*.6}px,${y*R*.6}px)`;if(l>.2){path=null;goal=null;ring.visible=false}}
  const keys={};addEventListener('keydown',e=>{if(running&&!busy())keys[e.key]=true});addEventListener('keyup',e=>{keys[e.key]=false});

  /* ---------- input: tap to walk ---------- */
  const ray=new THREE.Raycaster(),v2=new THREE.Vector2();let down=null;
  canvas.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY]});
  canvas.addEventListener('pointerup',e=>{if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>12){down=null;return}down=null;
    const r=canvas.getBoundingClientRect();v2.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(v2,cam);
    const h=ray.intersectObjects(hit.filter(o=>o.visible),true)[0];
    if(h){let o=h.object;while(o&&!o.userData.spot)o=o.parent;if(o){goTo(o.userData.spot);return}}
    const g=ray.intersectObject(ground)[0]||ray.intersectObject(big)[0];if(!g)return;
    if(blocked(g.point.x,g.point.z)){ring.position.set(g.point.x,.05,g.point.z);ring.material.color.set('#ff4b3e');ring.visible=true;setTimeout(()=>ring.visible=false,500);return}
    walkTo(g.point.x,g.point.z,null)});
  function walkTo(X,Z,spot){
    const rt=G.route(P(px,pz),P(X,Z)).map(p=>W(...p));rt.shift();
    path=rt;goal=spot;ring.material.color.set('#ffffff');ring.position.set(X,.05,Z);ring.visible=!spot;
  }
  function goTo(id){
    if(id==='home'){const q=G.pitchXY(G.S.pitch);const [X,Z]=W(q[0]+40,q[1]+50);walkTo(X,Z,'home');return}
    const n=npcs.find(n=>n.id===id);if(!n)return;
    const [x,y]=SPOTS[id];const ap=id==='riviere'?[505,1085]:id==='sortie'?[1340,955]:[x+(id==='jeux'||id==='foot'||id==='fitness'||id==='pump'?50:0),y+(id==='accueil'||id==='bar'?25:id==='club'?0:35)];
    const [X,Z]=W(...ap);walkTo(X,Z,id);
  }
  function trigger(id){
    stopMove();
    if(id==='home')return G.openAct('home');
    if(id==='sortie')return G.goOut();
    if(id==='tresor')return G.openAct('tresor');
    const n=npcs.find(n=>n.id===id);if(n)G.openLoc(n.loc);
  }
  const stopMove=()=>{path=null;goal=null;ring.visible=false;J.x=J.y=0;J.on=false;knob.style.transform=''};
  talk.onclick=()=>{if(talk.dataset.id)trigger(talk.dataset.id)};
  root.querySelector('#w3l').onclick=()=>{yawT+=Math.PI/4};root.querySelector('#w3r').onclick=()=>{yawT-=Math.PI/4};

  /* ---------- loop ---------- */
  function nearest(){let b=null,bd=1e9;
    for(const n of npcs){if(n.id==='tresor'&&!chest.visible)continue;const d=Math.hypot(n.X-px,n.Z-pz);if(d<n.r&&d<bd){b=n;bd=d}}
    if(homeObj){const hp=new THREE.Vector3();homeObj.getWorldPosition(hp);const d=Math.hypot(hp.x-px,hp.z-pz);if(d<2.2&&d<bd)b={id:'home',name:'🏠 Chez moi'}}
    return b}
  function step(dt,t){
    let mx=0,mz=0;
    let jx=J.x,jy=J.y;if(keys.ArrowUp||keys.w)jy=-1;if(keys.ArrowDown||keys.s)jy=1;if(keys.ArrowLeft||keys.a)jx=-1;if(keys.ArrowRight||keys.d)jx=1;
    if(Math.hypot(jx,jy)>.2){path=null;goal=null;
      const dx=jx*Math.cos(camYaw)+jy*Math.sin(camYaw),dz=-jx*Math.sin(camYaw)+jy*Math.cos(camYaw),l=Math.hypot(dx,dz),sp=4.6*Math.min(1,Math.hypot(jx,jy))*dt;
      mx=dx/l*sp;mz=dz/l*sp;
      if(!blocked(px+mx,pz))px+=mx;if(!blocked(px,pz+mz))pz+=mz;
    }else if(path&&path.length){
      const [tx,tz]=path[0],dx=tx-px,dz=tz-pz,d=Math.hypot(dx,dz),sp=5.2*dt;
      if(d<=sp){px=tx;pz=tz;path.shift()}else{px+=dx/d*sp;pz+=dz/d*sp}mx=dx;mz=dz;
      if(goal){const n=goal==='home'?null:npcs.find(n=>n.id===goal);const gx=n?n.X:null;if(n&&Math.hypot(gx-px,n.Z-pz)<(goal==='riviere'?3:1.5)){const g=goal;stopMove();face=Math.atan2(n.X-px,n.Z-pz);trigger(g);return}}
      if(!path.length){path=null;ring.visible=false;if(goal){const g=goal;goal=null;trigger(g);return}}
    }
    moving=Math.hypot(mx,mz)>1e-4;
    if(moving){const want=Math.atan2(mx,mz);let d=want-face;d=Math.atan2(Math.sin(d),Math.cos(d));face+=d*Math.min(1,dt*12)}
    player.position.set(px,0,pz);player.rotation.y=face;
    const legs=player.userData.legs;const sw=moving?Math.sin(t*12)*.6:0;legs[0].rotation.x=sw;legs[1].rotation.x=-sw;player.children[0].position.y=moving?Math.abs(Math.sin(t*12))*.06:0;
    // camera
    let dy=yawT-camYaw;camYaw+=dy*Math.min(1,dt*6);
    cam.position.set(px+Math.sin(camYaw)*dist,dist*.78,pz+Math.cos(camYaw)*dist);cam.lookAt(px,.8,pz);
    occT+=dt;if(occT>.12){occT=0;const head=new THREE.Vector3(px,1,pz),dir=head.clone().sub(cam.position);const L=dir.length();ray.set(cam.position,dir.normalize());ray.far=L;
      const hits=new Set(ray.intersectObjects(occl,false).map(h=>h.object));ray.far=Infinity;
      for(const m of occl){const want=hits.has(m)?.28:1;m.material.opacity+=(want-m.material.opacity)*.6;m.material.depthWrite=m.material.opacity>.9}}
    sun.position.set(px+10,22,pz+6);sun.target.position.set(px,0,pz);
    // NPC idle + markers
    for(const n of npcs){n.mk.position.y=(n.id==='tresor'?1.7:2.65)+Math.sin(t*3+n.X)*.08;if(n.id!=='sortie'&&n.id!=='tresor'){const d=Math.hypot(px-n.X,pz-n.Z);if(d<6)n.obj.rotation.y=Math.atan2(px-n.X,pz-n.Z)}}
    ducks.forEach(d=>{const u=d.userData;d.position.x=u.x+Math.sin(t*.3+u.p)*1.2;d.position.z=u.z+Math.cos(t*.25+u.p)*1.5;d.rotation.y=t*.3+u.p+Math.PI/2;d.position.y=.05+Math.sin(t*2+u.p)*.03});
    // train
    if(trainS<0){trainWait-=dt;if(trainWait<=0){trainS=0;trainSaid=false}}else{trainS+=7*dt;if(trainS-cars.length*1.9>LEN){trainS=-1;trainWait=45+Math.random()*30}}
    train.visible=trainS>=0;
    if(train.visible){cars.forEach((c,i)=>{const s=trainS-i*1.9;c.visible=s>0&&s<LEN;if(c.visible){const [x,z,r]=railAt(s);c.position.set(x,.1,z);c.rotation.y=r}});
      const [tx,tz]=railAt(trainS);if(!trainSaid&&Math.hypot(tx-px,tz-pz)<14&&!busy()){trainSaid=true;G.say([['Tchou tchou ! Le train de l’Ardèche !','fr',1]])}}
    // pitch numbers out loud
    if(moving&&t-lastSay>1.1){const [x,y]=P(px,pz);for(const [n,qx,qy] of G.PITCHES){if(Math.abs(qx-x)<30&&Math.abs(qy-y)<36){if(n!==lastPitch){lastPitch=n;lastSay=t;G.say([[n===G.S.pitch?'Numéro '+G.numFR(n)+' ! Chez moi !':G.numFR(n)+' !','fr',1.2]])}break}}}
    // talk button
    const nb=moving&&!path?null:nearest();
    if(nb&&!path){if(talk.dataset.id!==nb.id){talk.dataset.id=nb.id;talk.textContent=nb.name}talk.hidden=false}else{talk.hidden=true;talk.dataset.id=''}
    // save position
    saveT+=dt;if(saveT>1&&moving){saveT=0;G.S.pos={out:0,p:P(px,pz)};G.save()}
  }
  function frame(now){
    if(!running)return;raf=requestAnimationFrame(frame);
    const t=(now-t0)/1000,dt=Math.min(.05,(now-(frame.last||now))/1000);frame.last=now;
    if(busy())return;
    step(dt,t);renderer.render(scene,cam);
  }
  const ro=new ResizeObserver(()=>{const w=root.clientWidth,h=root.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()});ro.observe(root);

  function refresh(){
    buildCamp();
    const done=G.S.done,pc=G.pieceCount();chest.visible=pc>=9;
    for(const n of npcs){
      if(n.id==='sortie'){n.mk.visible=false;continue}
      if(n.id==='tresor'){n.mk.visible=chest.visible&&!G.S.treasure;continue}
      const acts=n.loc.acts,all=acts.every(a=>done[a]);
      n.mk.visible=true;const want=all?'★':'!';
      if(n.mk.userData.t!==want){const nm=mark(want,all?'#e0a526':'#ff4b3e');n.mk.material=nm.material;n.mk.userData.t=want}
    }
  }
  refresh();
  const loadEl=root.querySelector('#w3load');setTimeout(()=>loadEl.remove(),600);

  return{
    show(){root.hidden=false;setFromState();refresh();lastPitch=0;if(!running){running=true;frame.last=0;raf=requestAnimationFrame(frame)}},
    hide(){root.hidden=true;running=false;cancelAnimationFrame(raf);stopMove()},
    refresh,
    zoom(f){dist=Math.max(6,Math.min(22,dist/f))},
    goTo(id){goTo(id)},
    debug(){return {p:P(px,pz),occ:occl.map(m=>+m.material.opacity.toFixed(2))}},
    get active(){return running}
  };
}
