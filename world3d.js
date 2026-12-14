// 3D-camping Le Castelet: lopen, zwemmen en wegdrijven, met hoogteverschillen van rivier tot weg.
import * as THREE from './three.module.min.js';

export function create(G, host){
  const W=(x,y)=>[(x-850)/25,(y-1000)/25];      // plan -> world
  const P=(X,Z)=>[X*25+850,Z*25+1000];          // world -> plan
  const busy=()=>!!document.getElementById('layer').firstElementChild;
  const sat=v=>v<0?0:v>1?1:v, lerp=(a,b,t)=>a+(b-a)*t;
  const ss=(a,b,v)=>{const t=sat((v-a)/(b-a));return t*t*(3-2*t)};
  const angD=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
  const rnd=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x)};

  /* ---------- DOM ---------- */
  const root=document.createElement('div');root.id='w3';
  root.innerHTML=`<canvas aria-label="3D-camping"></canvas>
   <div class="joy" id="joy" aria-label="Joystick"><div class="knob"></div></div>
   <div class="w3b"><button id="w3cam"></button></div>
   <button class="w3act" id="w3act" hidden></button>
   <button class="talk" id="w3talk" hidden></button>
   <div class="w3load" id="w3load">De camping wordt gebouwd…</div>`;
  host.appendChild(root);
  const canvas=root.querySelector('canvas'),talk=root.querySelector('#w3talk'),actB=root.querySelector('#w3act'),camB=root.querySelector('#w3cam');

  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  const scene=new THREE.Scene();const HAZE=new THREE.Color('#cfe6f5');scene.fog=new THREE.Fog(HAZE,55,240);
  const cam=new THREE.PerspectiveCamera(55,1,.1,700);
  scene.add(new THREE.HemisphereLight('#ffffff','#6f8f4f',2.1));
  const sun=new THREE.DirectionalLight('#fff1d6',2.7);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-18,right:18,top:18,bottom:-18,near:1,far:80});sun.shadow.bias=-0.0006;
  scene.add(sun,sun.target);
  // sky dome
  {const g=new THREE.SphereGeometry(600,24,12);const col=[];const p=g.attributes.position;const top=new THREE.Color('#5fa8e8'),hor=new THREE.Color('#d7ecf8');
   for(let i=0;i<p.count;i++){const c=hor.clone().lerp(top,sat(p.getY(i)/350));col.push(c.r,c.g,c.b)}
   g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
   scene.add(new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide,fog:false,depthWrite:false})))}

  /* ---------- helpers ---------- */
  const mats={};const M=c=>mats[c]||(mats[c]=new THREE.MeshLambertMaterial({color:c}));
  const add=(o,parent=scene)=>{parent.add(o);return o};
  const shade=m=>{m.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});return m};
  function mesh(geo,c,x=0,y=0,z=0){const m=new THREE.Mesh(geo,typeof c==='string'?M(c):c);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;return m}
  const boxG=(w,h,d)=>new THREE.BoxGeometry(w,h,d);
  // unit geometries with their base at y=0 (for instancing)
  const UB=new THREE.BoxGeometry(1,1,1).translate(0,.5,0),UCy=new THREE.CylinderGeometry(1,1,1,8).translate(0,.5,0),
        UCo=new THREE.ConeGeometry(1,1,8).translate(0,.5,0),UCo4=new THREE.ConeGeometry(.7071,1,4).rotateY(Math.PI/4).translate(0,.5,0),
        USp=new THREE.IcosahedronGeometry(1,1),USp0=new THREE.IcosahedronGeometry(1,0),UHalf=new THREE.SphereGeometry(1,10,5,0,Math.PI*2,0,Math.PI/2);
  const IG={},dummy=new THREE.Object3D();
  function inst(g,c,x,y,z,sx=1,sy=1,sz=1,ry=0,rx=0,rz=0){const k=g.uuid+c;(IG[k]||(IG[k]={g,c,a:[]})).a.push([x,y,z,sx,sy,sz,ry,rx,rz])}
  function flushInst(){for(const k in IG){const {g,c,a}=IG[k];const m=new THREE.InstancedMesh(g,M(c),a.length);
    a.forEach((v,i)=>{dummy.position.set(v[0],v[1],v[2]);dummy.scale.set(v[3],v[4],v[5]);dummy.rotation.set(v[7],v[6],v[8]);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix)});
    m.castShadow=m.receiveShadow=true;m.computeBoundingSphere();add(m);if(BLOCKC.has(c)&&(g===USp||g===UCo||g===UCy))camBlock.push(m);delete IG[k]}}
  const camBlock=[],BLOCKC=new Set(['#4a8f34','#5aa03c','#3f7d2c','#6aa844','#356f2a','#2f5f26','#6e4a2a','#c9bc9c','#8b6a43','#c8a063','#e2231a','#ffffff','#2d4a3a']);
  // merge a static group into one mesh per colour (far fewer draw calls on phones)
  function bake(group){group.updateMatrixWorld(true);const by={};
    group.traverse(o=>{if(!o.isMesh||o.isInstancedMesh||o.isSprite)return;if(!o.material.isMeshLambertMaterial||o.material.transparent)return;const c=o.material.color.getHexString();
      const g=(o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone());g.applyMatrix4(o.matrixWorld);(by[c]||(by[c]=[])).push(g)});
    const out=new THREE.Group();
    for(const c in by){let n=0;by[c].forEach(g=>n+=g.attributes.position.count);const pos=new Float32Array(n*3),nor=new Float32Array(n*3);let o=0;
      by[c].forEach(g=>{pos.set(g.attributes.position.array,o*3);nor.set(g.attributes.normal.array,o*3);o+=g.attributes.position.count;g.dispose()});
      const bg=new THREE.BufferGeometry();bg.setAttribute('position',new THREE.BufferAttribute(pos,3));bg.setAttribute('normal',new THREE.BufferAttribute(nor,3));bg.computeBoundingSphere();
      const m=new THREE.Mesh(bg,M('#'+c));m.castShadow=m.receiveShadow=true;out.add(m)}
    return out}
  function sprite(draw,w,h,sw,sh){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthWrite:false}));s.scale.set(sw,sh,1);return s}
  function rr(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()}
  const FONT='Fredoka, Nunito, system-ui, sans-serif';
  const label=(text,bg='rgba(27,36,64,.88)',fg='#fff',s=1)=>sprite((g,w,h)=>{g.font=`600 56px ${FONT}`;const tw=Math.min(w-20,g.measureText(text).width+60);rr(g,(w-tw)/2,14,tw,h-28,(h-28)/2);g.fillStyle=bg;g.fill();g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';g.fillText(text,w/2,h/2+3)},640,128,4.2*s,.84*s);

  /* ---------- the land: river valley, meadow, embankment, sloping camp, railway, road, hills ---------- */
  const poly=(pts,y)=>{if(y<=pts[0][1])return pts[0][0];for(let i=1;i<pts.length;i++){const [x1,y1]=pts[i-1],[x2,y2]=pts[i];if(y<=y2)return x1+(x2-x1)*(y-y1)/(y2-y1)}return pts[pts.length-1][0]};
  const EB=[[760,-1500],[680,-300],[655,80],[600,420],[560,720],[505,1000],[470,1200],[380,1450],[330,1700],[320,1910],[300,2400],[280,3600]];
  const WB=[[560,-1500],[500,-300],[505,80],[450,420],[390,720],[340,960],[300,1150],[140,1380],[60,1700],[40,2400],[0,3600]];
  const RAILP=[[1000,-1500],[1040,-300],[1090,80],[1255,380],[1300,560],[1310,900],[1270,1200],[1240,1600],[1225,1910],[1215,2400],[1210,3600]];
  const ROADP=[[1060,-1500],[1110,-300]];{for(let i=0;i<=20;i++){const t=i/20,u=1-t;ROADP.push([u*u*1170+2*u*t*1330+t*t*1420,u*u*80+2*u*t*330+t*t*640])}
    for(let i=1;i<=20;i++){const t=i/20,u=1-t;ROADP.push([u*u*1420+2*u*t*1500+t*t*1500,u*u*640+2*u*t*900+t*t*1910])}ROADP.push([1500,2400],[1500,3600])}
  const xE=y=>poly(EB,y),xW=y=>poly(WB,y),railX=y=>poly(RAILP,y),roadX=y=>poly(ROADP,y);
  const EMB=y=>y<1380?738:y>1480?792:738+(y-1380)*.54;           // foot of the camp, above the river meadow
  const inRiver=(x,y)=>x>xW(y)&&x<xE(y);
  const riverD=(x,y)=>x-xE(y);                                     // >0: east of the river
  const CANAL=[565,545,1270,395];
  const segD=(x,y,[ax,ay,bx,by])=>{const dx=bx-ax,dy=by-ay,t=sat(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy));return Math.hypot(x-ax-dx*t,y-ay-dy*t)};
  // where paths climb the embankment there is a ramp, elsewhere a stone wall
  const GAPS=[508];
  {const N=G.NODES;for(const [a,b] of G.EDGES){const [x1,y1]=N[a],[x2,y2]=N[b];let prev=null;
    for(let i=0;i<=40;i++){const x=x1+(x2-x1)*i/40,y=y1+(y2-y1)*i/40,s=Math.sign(x-EMB(y));if(prev!==null&&s!==prev)GAPS.push(y);prev=s}}}
  const gapP=y=>{let g=0;for(const c of GAPS)g=Math.max(g,ss(50,24,Math.abs(y-c)));return g};
  function hRaw(x,y){
    const xe=xE(y),xw=xW(y);
    if(x>xw&&x<xe){const dd=Math.min(x-xw,xe-x);return -.3-.55*ss(0,50,dd)}
    if(x<=xw){const d=xw-x;return lerp(-.3,.3,ss(0,20,d))+14*ss(60,950,d)}
    const d=x-xe;let h=lerp(-.3,.15+.75*ss(0,240,d),ss(0,18,d));
    const e=EMB(y),rx=railX(y),w=lerp(5,46,gapP(y));
    h=lerp(h,1.7+2.0*sat((x-e)/Math.max(120,rx-e)),ss(e-w,e,x));
    h=lerp(h,3.9,ss(rx-4,rx+30,x));
    const rd=roadX(y);h+=16*ss(rd+50,rd+950,x);
    return h}
  const ZONES=[[1085,705,1310,890],[1040,918,1298,1000],[1115,500,1275,700],[1090,505,1130,655],[1160,420,1280,520],[996,815,1056,877],[948,1462,1016,1516],[595,625,720,855],[608,1085,692,1237],[1320,1200,1430,1360]];
  ZONES.forEach(z=>z.h=hRaw((z[0]+z[2])/2,(z[1]+z[3])/2));
  function hP(x,y){let h=hRaw(x,y);
    for(const z of ZONES){const dx=Math.max(z[0]-x,0,x-z[2]),dy=Math.max(z[1]-y,0,y-z[3]);if(dx<24&&dy<24){const d=Math.hypot(dx,dy);if(d<24)h=lerp(h,z.h,ss(24,0,d))}}
    const dc=segD(x,y,CANAL);if(dc<16)h-=.4*ss(16,3,dc);
    return h}
  const hW=(X,Z)=>hP(...P(X,Z));
  const POOLZ=ZONES[0].h,PR=[1132,718,1224,834],WATER_P=POOLZ+.03,WATER_R=-.12;
  const inRect=(r,x,y,m=0)=>x>r[0]-m&&x<r[2]+m&&y>r[1]-m&&y<r[3]+m;
  // pitches are levelled terraces with a little stone wall on the low side
  const PADS=G.PITCHES.map(([n,x,y])=>({n,x,y,top:hP(x,y)+.16}));
  function gh(X,Z){const [x,y]=P(X,Z);let h=hP(x,y);for(const p of PADS)if(Math.abs(x-p.x)<33&&Math.abs(y-p.y)<38){h=Math.max(h,p.top);break}return h}

  // ground mesh: fine inside the camp, coarse further away
  const axis=(lo,a,b,hi,f,c)=>{const r=[];for(let v=lo;v<a;v+=c)r.push(v);for(let v=a;v<b;v+=f)r.push(v);for(let v=b;v<=hi;v+=c)r.push(v);return r};
  const AX=axis(-1500,140,1560,3200,8,80),AY=axis(-1500,80,1910,3600,8,80);
  const groundMat=new THREE.MeshLambertMaterial({color:'#a9cf7a',vertexColors:true});
  const ground=(()=>{const nx=AX.length,ny=AY.length,pos=new Float32Array(nx*ny*3),uv=new Float32Array(nx*ny*2),col=new Float32Array(nx*ny*3),idx=[];
    let k=0;for(let j=0;j<ny;j++)for(let i=0;i<nx;i++,k++){const x=AX[i],y=AY[j],[X,Z]=W(x,y),h=hP(x,y);pos.set([X,h,Z],k*3);uv.set([sat((x-140)/1420),1-sat((y-80)/1830)],k*2);
      const out=x<140||x>1560||y<80||y>1910,c=out?Math.max(.55,.92-h*.02):1;col.set([c,c,c],k*3)}
    for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){const a=j*nx+i,b=a+1,c=a+nx,d=c+1;idx.push(a,c,b,b,c,d)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setAttribute('color',new THREE.BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();
    const m=new THREE.Mesh(g,groundMat);m.receiveShadow=true;return add(m)})();
  async function paintGround(){
    let svg=G.campMap('ground');svg=svg.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="2640" ');
    const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));
    try{
      const img=new Image();await new Promise((ok,no)=>{img.onload=ok;img.onerror=no;img.src=url});
      const c=document.createElement('canvas');c.width=2048;c.height=2640;const g=c.getContext('2d');g.drawImage(img,0,0,2048,2640);
      g.fillStyle='#5d8f3c';g.fillRect(0,0,3,2640);                 // west edge: forest, so the hills beyond are green
      const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
      if(groundMat.map)groundMat.map.dispose();groundMat.map=t;groundMat.color.set('#ffffff');groundMat.needsUpdate=true;
    }catch(e){}
    URL.revokeObjectURL(url);
  }

  /* ---------- water ---------- */
  const waterMat=new THREE.MeshLambertMaterial({color:'#3f9fca',transparent:true,opacity:.72});
  {const pts=[...EB,...WB.slice().reverse()].map(([x,y])=>{const [X,Z]=W(x,y);return new THREE.Vector2(X,-Z)});
   const w=new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts)),waterMat);w.rotation.x=-Math.PI/2;w.position.y=WATER_R;add(w)}
  // canal (little stream from the camp down to the Doux)
  {const n=40,pos=[],idx=[];const [ax,ay,bx,by]=CANAL;const L=Math.hypot(bx-ax,by-ay),nx=-(by-ay)/L*9,ny=(bx-ax)/L*9;
   for(let i=0;i<=n;i++){const x=ax+(bx-ax)*i/n,y=ay+(by-ay)*i/n,h=hP(x,y)+.22;[[x+nx,y+ny],[x-nx,y-ny]].forEach(([u,v])=>{const [X,Z]=W(u,v);pos.push(X,h,Z)});if(i<n)idx.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2)}
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
   const m=new THREE.Mesh(g,new THREE.MeshLambertMaterial({color:'#5ec2e6',transparent:true,opacity:.8,side:THREE.DoubleSide}));add(m)}
  // footbridge over the canal on the north path
  {const [X,Z]=W(840,485),h=hP(840,470);inst(UB,'#9a6b3f',X,h+.05,Z,1.6,.12,1.8);[-.75,.75].forEach(dx=>inst(UB,'#7a5230',X+dx,h+.1,Z,.08,.6,1.8))}
  // stones, ducks and the old stone bridge over the Doux (as on the photos)
  [[470,1095,1],[455,1135,.6],[520,880,.7],[430,1300,.8],[395,1460,.6],[540,700,.5],[300,1680,.7]].forEach(([x,y,s])=>{const [X,Z]=W(x,y);inst(USp0,'#a9a59a',X,-.25,Z,.6*s,.4*s,.6*s,rnd(x)*3)});
  const ducks=[];[[540,620],[420,1500],[380,1650]].forEach(([x,y],i)=>{const d=new THREE.Group();d.add(mesh(new THREE.SphereGeometry(.28,10,8),'#fff',0,.15,0),mesh(new THREE.SphereGeometry(.16,10,8),'#2f7d32',0,.42,.18),mesh(boxG(.1,.05,.14),'#ffb400',0,.4,.35));d.scale.setScalar(.9);const [X,Z]=W(x,y);d.position.set(X,WATER_R,Z);d.userData={x:X,z:Z,p:i*2};ducks.push(add(d))});
  {const y=20,[x1]=W(380,y),[x2,Z]=W(760,y),h1=hP(380,y),h2=hP(760,y),top=Math.max(h1,h2)+3.6,L=x2-x1,cx=(x1+x2)/2,st='#b9ab92';
   inst(UB,st,cx,top,Z,L,.5,2.2);inst(UB,'#a89a80',cx,top+.5,Z+1,L,.45,.2);inst(UB,'#a89a80',cx,top+.5,Z-1,L,.45,.2);
   const arch=new THREE.Mesh(new THREE.TorusGeometry(3.4,.75,6,18,Math.PI),M(st));arch.position.set(cx-.5,top-3.4+.2,Z);arch.scale.set(1.2,1,1.4);add(arch);
   [[cx-5.4,h1],[cx+4.4,h2]].forEach(([x,h])=>inst(UB,st,x,Math.min(h,-.6),Z,1.6,top-Math.min(h,-.6),2.2))}

  /* ---------- railway and road ---------- */
  function ribbon(pts,w,y,c,step=1){const pos=[],idx=[];let k=0;
    for(let i=0;i<pts.length;i++){const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)],dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)||1,nx=-dy/L*w/2,ny=dx/L*w/2;const [x,yy]=pts[i];
      [[x+nx,yy+ny],[x-nx,yy-ny]].forEach(([u,v])=>{const [X,Z]=W(u,v);pos.push(X,hP(x,yy)+y,Z)});if(i<pts.length-1)idx.push(k,k+1,k+2,k+1,k+3,k+2);k+=2}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();const m=new THREE.Mesh(g,M(c));m.receiveShadow=true;return add(m)}
  const dense=(pts,d)=>{const r=[];for(let i=1;i<pts.length;i++){const [x1,y1]=pts[i-1],[x2,y2]=pts[i],n=Math.max(1,Math.ceil(Math.hypot(x2-x1,y2-y1)/d));for(let k=0;k<n;k++)r.push([x1+(x2-x1)*k/n,y1+(y2-y1)*k/n])}r.push(pts[pts.length-1]);return r};
  const RD=dense(ROADP,25),RL=dense(RAILP,25);
  ribbon(RD,60,.04,'#6c7079');ribbon(RD,68,.02,'#a59c88');ribbon(RL,34,.05,'#8a7c6a');
  {for(let i=0;i<RD.length-1;i+=2){const [x1,y1]=RD[i],[x2,y2]=RD[i+1],[X,Z]=W((x1+x2)/2,(y1+y2)/2);inst(UB,'#ffffff',X,hP(x1,y1)+.05,Z,.12,.02,.55,Math.atan2(x2-x1,y2-y1))}}
  const RAIL=RL.map(([x,y])=>{const [X,Z]=W(x,y);return [X,Z,hP(x,y)+.1]});
  const railLen=[0];for(let i=1;i<RAIL.length;i++)railLen.push(railLen[i-1]+Math.hypot(RAIL[i][0]-RAIL[i-1][0],RAIL[i][1]-RAIL[i-1][1]));
  const LEN=railLen[railLen.length-1];
  const railAt=s=>{s=Math.max(0,Math.min(LEN,s));let i=1;while(i<RAIL.length-1&&railLen[i]<s)i++;const a=RAIL[i-1],b=RAIL[i],t=(s-railLen[i-1])/(railLen[i]-railLen[i-1]||1);return[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,Math.atan2(b[0]-a[0],b[1]-a[1]),a[2]+(b[2]-a[2])*t]};
  for(let s=0;s<LEN;s+=.75){const [x,z,r,y]=railAt(s);inst(UB,'#6b4a2e',x,y,z,1.25,.08,.22,r);[-.36,.36].forEach(o=>inst(UB,'#5b5f6b',x+Math.cos(r)*o,y+.08,z-Math.sin(r)*o,.07,.09,.78,r))}
  // the entrance: driveway from the road, level crossing, barrier, parking
  const DRIVE=[[roadX(955),955],[1300,955]];ribbon(dense(DRIVE,20),50,.06,'#6c7079');ribbon(dense([[1380,960],[1378,1200]],20),36,.06,'#6c7079');
  {const [X,Z]=W(1375,1280),h=ZONES[9].h;inst(UB,'#7a7f88',X,h,Z,4.4,.06,6.4);for(let i=0;i<5;i++){inst(UB,'#ffffff',X-1.3,h+.06,Z-2.4+i*1.2,1.6,.01,.06);inst(UB,'#ffffff',X+1.3,h+.06,Z-2.4+i*1.2,1.6,.01,.06)}}
  {const [X,Z]=W(1322,920),h=hP(1322,920);inst(UCy,'#ffffff',X,h,Z,.05,2,.05);[.7,-.7].forEach(r=>inst(UB,'#e2231a',X,h+1.8,Z,.9,.14,.04,0,0,r))}
  const barrier=new THREE.Group();{const [X,Z]=W(1352,935),h=hP(1352,935);barrier.position.set(X,h,Z);barrier.add(mesh(boxG(.3,1,.3),'#f2f2f2',0,.5,0));
    const arm=new THREE.Group();arm.position.set(0,.9,0);for(let i=0;i<6;i++)arm.add(mesh(boxG(.1,.1,.4),i%2?'#ffffff':'#e2231a',0,0,.25+i*.4));barrier.userData.arm=arm;barrier.add(arm);add(barrier)}

  /* ---------- trees ---------- */
  const LEAF=['#4a8f34','#5aa03c','#3f7d2c','#6aa844'];
  function tree(x,y,s=1,kind='round'){const [X,Z]=W(x,y),h=hP(x,y);if(h<-.2)return;const r=rnd(x*3.1+y);
    if(kind==='cone'){inst(UCy,'#6e4a2a',X,h,Z,.13*s,.9*s,.13*s);inst(UCo,'#356f2a',X,h+.7*s,Z,.85*s,2.3*s,.85*s)}
    else if(kind==='cypress'){inst(UCy,'#6e4a2a',X,h,Z,.1*s,.5*s,.1*s);inst(USp,'#2f5f26',X,h+1.7*s,Z,.42*s,1.5*s,.42*s)}
    else if(kind==='plane'){inst(UCy,'#c9bc9c',X,h,Z,.16*s,3.5*s,.16*s);inst(USp,LEAF[1],X,h+4*s,Z,2*s,.7*s,2*s,r*3);inst(USp,LEAF[3],X+.6*s,h+4.2*s,Z-.4*s,1.3*s,.5*s,1.3*s)}
    else if(kind==='palm'){inst(UCy,'#8b6a43',X,h,Z,.13*s,2.6*s,.13*s);for(let i=0;i<6;i++){const a=i/6*Math.PI*2;inst(UB,'#3f8f3a',X+Math.sin(a)*.6*s,h+2.55*s,Z+Math.cos(a)*.6*s,.25*s,.06*s,1.4*s,a,-.35)}}
    else{inst(UCy,'#6e4a2a',X,h,Z,.14*s,1*s,.14*s);inst(USp,LEAF[Math.floor(r*3)],X,h+1.7*s,Z,1.05*s,1.15*s,1.05*s,r*4)}}
  // forest on the far bank and the hills
  for(let i=0;i<420;i++){const y=-700+rnd(i)*3200,d=30+Math.pow(rnd(i+.5),1.4)*900,x=xW(y)-d;tree(x,y,1.1+rnd(i+2)*.9,rnd(i+7)<.35?'cone':'round')}
  for(let i=0;i<300;i++){const y=-700+rnd(i+40)*3200,x=roadX(y)+60+Math.pow(rnd(i+41),1.3)*900;tree(x,y,1.1+rnd(i+3)*.8,rnd(i+9)<.4?'cone':'round')}
  for(let i=0;i<60;i++){const y=-600+rnd(i+80)*700,x=xE(y)+30+rnd(i+81)*350;if(y<60)tree(x,y,1.1+rnd(i)*.5)}
  for(let i=0;i<40;i++){const y=1930+rnd(i+90)*500,x=xE(y)+30+rnd(i+91)*700;tree(x,y,1.1+rnd(i)*.5,i%3?'round':'cone')}
  // trees along the river and in the meadow
  for(let i=0;i<46;i++){const y=100+i*40,x=xE(y)+14+rnd(i+11)*40;tree(x,y,1+rnd(i+9)*.5,i%5===0?'cone':'round')}
  [[600,900],[580,1300],[690,1320],[540,1560],[760,1560],[520,1700],[700,1880],[600,1000],[740,620],[560,1180],[520,1450],[650,560],[700,1000],[620,1600],[700,1500]].forEach(([x,y],i)=>tree(x,y,1.2+rnd(i)*.4,i%4===0?'cypress':'round'));
  // shade trees in the camp (plane trees, as on the photos)
  [[1000,560],[900,560],[1280,700],[1020,1080],[1120,1220],[960,1140],[1110,1300],[960,1330],[1000,1600],[1150,1540],[900,1700],[1090,1790],[960,1880],[800,600],[880,250],[990,470],[1060,450],[800,1000],[805,1450],[920,1420]].forEach(([x,y],i)=>tree(x,y,.85+rnd(i)*.2,'plane'));
  for(let i=0;i<14;i++)tree(1270+rnd(i)*25,80+i*130,.9,'cypress');

  /* ---------- embankment walls, terraced pitches, hedges, lamps ---------- */
  for(let y=110;y<1880;y+=14){if(gapP(y)>.15)continue;const x=EMB(y)-3,[X,Z]=W(x,y),lo=hRaw(EMB(y)-50,y)-.3,hi=hRaw(EMB(y)+6,y)+.08;
    inst(UB,rnd(y)<.5?'#b8a78a':'#a8977a',X,lo,Z,.35,hi-lo,.6);inst(UB,'#cdbd9f',X,hi,Z,.42,.08,.6)}
  for(const p of PADS){const [X,Z]=W(p.x,p.y),lo=hP(p.x-33,p.y)-.25;
    inst(UB,'#b9a88a',X,lo,Z,2.64,p.top-lo-.04,3.04);inst(UB,'#9cc966',X,p.top-.04,Z,2.6,.04,3);
    inst(UB,'#3f7d2c',X+.1,p.top,Z-1.48,2.2,.62,.32);if(rnd(p.n)<.5)inst(UB,'#4a8f34',X-1.25,p.top,Z,.3,.55,2.2);
    if(rnd(p.n*7)<.3){const [bx,bz]=W(p.x+30,p.y+34);inst(UCy,'#8a9099',bx,p.top,bz,.07,.55,.07);inst(UB,'#e2231a',bx,p.top+.5,bz,.16,.12,.16)}}
  {const N=G.NODES,meadow=new Set(['w1','jeux','m3','ms','fit','riv','m2','pump']);let k=0;
   for(const [a,b] of G.EDGES){if(meadow.has(a)||meadow.has(b))continue;const [x1,y1]=N[a],[x2,y2]=N[b],L=Math.hypot(x2-x1,y2-y1);
     for(let s=40;s<L-20;s+=150){const t=s/L,x=x1+(x2-x1)*t+(y2-y1)/L*32,y=y1+(y2-y1)*t-(x2-x1)/L*32;if(inRect([1085,705,1310,890],x,y)||inRect([1040,918,1298,1000],x,y))continue;const [X,Z]=W(x,y),h=hP(x,y);
       inst(UCy,'#2d4a3a',X,h,Z,.05,2.2,.05);inst(UB,'#2d4a3a',X,h+2.15,Z,.3,.14,.3);inst(UB,'#ffe9a8',X,h+2.05,Z,.22,.1,.22);k++}}}
  // picnic tables in the meadow
  [[650,930],[620,1300],[690,600],[640,1520]].forEach(([x,y],i)=>{const [X,Z]=W(x,y),h=hP(x,y),r=i*.7;inst(UB,'#9a6b3f',X,h+.62,Z,1.6,.08,.7,r);[-.55,.55].forEach(o=>inst(UB,'#7a5230',X+Math.sin(r+Math.PI/2)*0+Math.cos(r)*0,h+.32,Z+o*Math.cos(r),1.6,.06,.28,r));[-.6,.6].forEach(o=>inst(UB,'#7a5230',X+o*Math.cos(r),h,Z-o*Math.sin(r),.1,.62,.6,r))});

  /* ---------- buildings (after the photos: warm stone, terracotta roofs) ---------- */
  const blocks=[],occl=[];
  const own=m=>{m.material=m.material.clone();m.material.transparent=true;occl.push(m);return m};
  function bld(x1,y1,x2,y2,h,wall,roof,base){
    const [a,b]=W(x1,y1),[c,d]=W(x2,y2),w=c-a,dp=d-b,cx=(a+c)/2,cz=(b+d)/2,y0=base-.4;
    own(add(mesh(boxG(w,h+.4,dp),wall,cx,y0+(h+.4)/2,cz)));
    if(roof){const g=new THREE.ConeGeometry(.7071,1,4,1);g.rotateY(Math.PI/4);const r=mesh(g,roof,cx,base+h+h*.16,cz);r.scale.set(w*1.12,h*.32,dp*1.12);own(add(r))}
    else own(add(mesh(boxG(w+.2,.15,dp+.2),'#9aa0a8',cx,base+h+.07,cz)));
    blocks.push([x1-8,y1-8,x2+8,y2+8]);return {cx,cz,w,dp,base,h}}
  // windows with shutters, as on Provençal houses
  function windows(b,side,n,y,shut='#6f9a8a'){const g=new THREE.Group();
    for(let i=0;i<n;i++){const t=(i+.5)/n-.5;let x=b.cx,z=b.cz,ry=0;
      if(side==='n'){x+=t*b.w;z-=b.dp/2+.02}else if(side==='s'){x+=t*b.w;z+=b.dp/2+.02}else if(side==='w'){z+=t*b.dp;x-=b.w/2+.02;ry=Math.PI/2}else{z+=t*b.dp;x+=b.w/2+.02;ry=Math.PI/2}
      const wd=mesh(boxG(.55,.7,.05),'#3d4f63',x,b.base+y,z);wd.rotation.y=ry;g.add(wd);
      [-.42,.42].forEach(o=>{const s=mesh(boxG(.26,.72,.06),shut,x+(ry?0:o),b.base+y,z+(ry?o:0));s.rotation.y=ry;g.add(s)})}
    g.traverse(o=>{if(o.isMesh)own(o)});add(g)}
  const ZH=i=>ZONES[i].h;
  const recep=bld(1040,925,1195,995,2.0,'#ecdcbf','#c4643c',ZH(1));windows(recep,'n',4,1.15,'#8fb0c8');
  {const [X,Z]=W(1070,925);own(add(mesh(boxG(.9,1.4,.06),'#8a5a3b',X,ZH(1)+.7,Z-.05)))}
  // bar with a pergola and terrace under plane trees
  {const h=ZH(1),[X,Z]=W(1205,960);own(add(mesh(boxG(.5,1.05,2.4),'#a8702f',X,h+.52,Z)));own(add(mesh(boxG(.7,.08,2.6),'#d9c29a',X,h+1.08,Z)));
   const [a,b]=W(1200,928),[c,d]=W(1298,1000);inst(UB,'#d8c4a4',(a+c)/2,h,(b+d)/2,c-a,.04,d-b);
   [[1222,988,'#e2231a'],[1258,992,'#ffffff']].forEach(([x,y,c],i)=>{const [X2,Z2]=W(x,y);inst(UCy,'#f2f2f2',X2,h,Z2,.32,.7,.32);inst(UCy,'#888888',X2,h,Z2,.03,1.9,.03);inst(UCo,c,X2,h+1.75,Z2,.95,.35,.95);
     for(let k=0;k<3;k++){const a2=k*2.1+i;inst(UB,['#ffc83d','#2a9d8f','#e2231a'][k],X2+Math.sin(a2)*.6,h,Z2+Math.cos(a2)*.6,.32,.42,.32,a2);inst(UB,['#ffc83d','#2a9d8f','#e2231a'][k],X2+Math.sin(a2)*.75,h+.42,Z2+Math.cos(a2)*.75,.32,.38,.05,a2)}});
   [[1060,1010],[1135,1012],[1215,995],[1272,1000]].forEach(([x,y])=>tree(x,y,.95,'plane'));
   [[1205,932],[1298,975],[1200,998]].forEach(([x,y],i)=>{const [X2,Z2]=W(x,y);inst(UCy,'#a8653a',X2,h,Z2,.28,.45,.28);inst(USp,'#3f7d2c',X2,h+.55,Z2,.3,.25,.3);inst(USp,['#ff5fa2','#e2231a','#ffffff'][i],X2+.1,h+.7,Z2,.14,.1,.14)})}
  const sA=label('Accueil · Bar','#c4643c');{const [X,Z]=W(1110,920);sA.position.set(X,ZH(1)+3.1,Z);add(sA)}
  // the "castelet": mini-club building with two round towers
  const club=bld(1160,520,1275,700,3.6,'#e8d5b5','#c4643c',ZH(2));windows(club,'w',4,1.1);windows(club,'w',4,2.6);windows(club,'s',3,2.6);
  const wing=bld(1118,550,1160,612,2.3,'#e2cdac','#b8593a',ZH(3));windows(wing,'w',2,1.15);
  bld(1165,425,1278,505,2.4,'#e2cdac','#b8593a',ZH(4));
  [[1110,527],[1110,632]].forEach(([x,y])=>{const [X,Z]=W(x,y),h=ZH(3);own(add(mesh(new THREE.CylinderGeometry(.95,1,4.6,14),'#dcc4a0',X,h+2.1,Z)));own(add(mesh(new THREE.ConeGeometry(1.2,1.6,14),'#b5563a',X,h+5.2,Z)));
    const w2=mesh(boxG(.4,.6,.05),'#3d4f63',X-.98,h+3,Z);w2.rotation.y=Math.PI/2;own(add(w2));blocks.push([x-28,y-28,x+28,y+28])});
  const sC=label('Mini-club Casteloun','#b5563a');{const [X,Z]=W(1150,590);sC.position.set(X,ZH(2)+5,Z);add(sC)}
  // sanitary blocks: white with a yellow band
  [[996,815,1056,877,5],[948,1462,1016,1516,6]].forEach(([x1,y1,x2,y2,zi])=>{const b=bld(x1,y1,x2,y2,1.7,'#f5f1e8',null,ZH(zi));own(add(mesh(boxG(b.w+.04,.22,b.dp+.04),'#f2c230',b.cx,b.base+1.35,b.cz)));
    const [X,Z]=W((x1+x2)/2,y1);own(add(mesh(boxG(.8,1.3,.06),'#5f86a8',X,b.base+.65,Z-.03)))});

  /* ---------- swimming pool ---------- */
  {const h=POOLZ,[a,b]=W(PR[0],PR[1]),[c,d]=W(PR[2],PR[3]),w=c-a,dp=d-b,cx=(a+c)/2,cz=(b+d)/2;
   [[w+.6,.3,cx,b-.15],[w+.6,.3,cx,d+.15],[.3,dp,a-.15,cz],[.3,dp,c+.15,cz]].forEach(([bw,bd,x,z])=>inst(UB,'#f4f1ea',x,h,z,bw,.08,bd));
   const water=new THREE.Mesh(new THREE.PlaneGeometry(w,dp),new THREE.MeshLambertMaterial({color:'#36c3ee',transparent:true,opacity:.7}));water.rotation.x=-Math.PI/2;water.position.set(cx,WATER_P,cz);add(water);
   // ladder
   {const [X,Z]=W(1150,PR[1]);[-.25,.25].forEach(o=>{const r=new THREE.Mesh(new THREE.TorusGeometry(.25,.035,6,10,Math.PI),M('#c9ccd6'));r.position.set(X+o,h+.02,Z+.05);r.rotation.y=Math.PI/2;add(r)})}
   // paddling pool with slide and mushroom fountain, the round spa pool
   {const [x1,z1]=W(1095,812),[x2,z2]=W(1135,878);const pw=new THREE.Mesh(new THREE.PlaneGeometry(x2-x1,z2-z1),new THREE.MeshLambertMaterial({color:'#9fe3f6',transparent:true,opacity:.85}));pw.rotation.x=-Math.PI/2;pw.position.set((x1+x2)/2,h+.03,(z1+z2)/2);add(pw);
    const [sx,sz]=W(1112,825);inst(UB,'#ffc83d',sx,h,sz,.5,.9,.5);inst(UB,'#ff7a29',sx,h+.45,sz+.75,.35,.06,1.2,0,-.6);const [mx,mz]=W(1120,860);inst(UCy,'#2463eb',mx,h,mz,.07,.8,.07);inst(UHalf,'#e2231a',mx,h+.75,mz,.45,.25,.45)}
   {const [X,Z]=W(1170,868);const r=new THREE.Mesh(new THREE.CircleGeometry(.68,20),new THREE.MeshLambertMaterial({color:'#9fe3f6',transparent:true,opacity:.85}));r.rotation.x=-Math.PI/2;r.position.set(X,h+.03,Z);add(r);inst(UCy,'#f4f1ea',X,h,Z,.75,.05,.75)}
   // straw parasols, pink loungers, palm trees (as on the photos)
   [[1103,735],[1103,790],[1205,862],[1238,846],[1150,880]].forEach(([x,y])=>{const [X,Z]=W(x,y);inst(UCy,'#8b6a43',X,h,Z,.05,2,.05);inst(UCo,'#c8a063',X,h+1.85,Z,1.05,.5,1.05)});
   [[1097,722],[1097,748],[1097,775],[1097,800],[1232,770],[1232,795],[1232,820]].forEach(([x,y],i)=>{const [X,Z]=W(x,y);const c=i%3?'#ff5fa2':'#ffffff';inst(UB,c,X,h+.15,Z,.55,.1,1.2);inst(UB,c,X,h+.2,Z-.55,.55,.08,.45,0,-.7);inst(UB,'#dddddd',X,h,Z,.5,.15,1)});
   ['#ffffff'].forEach(()=>{});[[1092,712],[1240,712],[1125,886],[1300,712]].forEach(([x,y])=>tree(x,y,.95,'palm'));
   // white fence around the pool area, open on the south side
   const F=[[1088,708],[1244,708],[1244,888],[1195,888]],F2=[[1165,888],[1088,888],[1088,708]];
   [F,F2].forEach(L=>{for(let i=1;i<L.length;i++){const [x1,y1]=L[i-1],[x2,y2]=L[i],[X1,Z1]=W(x1,y1),[X2,Z2]=W(x2,y2),len=Math.hypot(X2-X1,Z2-Z1),r=Math.atan2(X2-X1,Z2-Z1);
     inst(UB,'#ffffff',(X1+X2)/2,h+.9,(Z1+Z2)/2,.05,.05,len,r);inst(UB,'#ffffff',(X1+X2)/2,h+.45,(Z1+Z2)/2,.04,.04,len,r);for(let s=0;s<=len;s+=.9)inst(UB,'#ffffff',X1+(X2-X1)*s/len,h,Z1+(Z2-Z1)*s/len,.06,.95,.06)}});
   const sP=label('Piscine','#2463eb');sP.position.set(cx,h+3.2,cz);add(sP)}
  // pétanque ground
  {const h=POOLZ,[a,b]=W(1250,760),[c,d]=W(1302,862);inst(UB,'#e2cf9e',(a+c)/2,h,(b+d)/2,c-a,.05,d-b);[[a,(b+d)/2,.2,d-b],[c,(b+d)/2,.2,d-b],[(a+c)/2,b,c-a,.2],[(a+c)/2,d,c-a,.2]].forEach(([x,z,w,dd])=>inst(UB,'#b8a78a',x,h,z,w,.22,dd));
   [[1268,790],[1282,805],[1272,830],[1290,815]].forEach(([x,y],i)=>{const [X,Z]=W(x,y);inst(USp,i===3?'#ff7a29':'#c9ccd6',X,h+.12,Z,.12,.12,.12)})}

  /* ---------- playground, multisport, fitness, pumptrack ---------- */
  {const h=ZH(7),[a,b]=W(598,628),[c,d]=W(717,852);inst(UB,'#ded0b4',(a+c)/2,h,(b+d)/2,c-a,.04,d-b);
   const tower=(x,y,roof)=>{const [X,Z]=W(x,y);[[-.55,-.55],[.55,-.55],[-.55,.55],[.55,.55]].forEach(([dx,dz])=>inst(UB,'#2463eb',X+dx,h,Z+dz,.1,2.1,.1));inst(UB,'#c58a3a',X,h+1,Z,1.25,.1,1.25);[[0,-.6],[0,.6]].forEach(([dx,dz])=>inst(UB,'#8fd14f',X+dx,h+1.1,Z+dz,1.2,.45,.05));inst(UCo4,roof,X,h+2.1,Z,1.6,.8,1.6)};
   tower(640,680,'#ff5fa2');tower(690,690,'#2a9dd8');{const [X,Z]=W(665,685);inst(UB,'#c58a3a',X,h+1,Z,1.3,.08,.5)}
   {const [X,Z]=W(640,712);inst(UB,'#ffc83d',X,h+.55,Z+1.05,.6,.06,2.3,0,.5)}
   {const [X,Z]=W(700,725);for(let i=0;i<5;i++)inst(UCy,'#e2231a',X-.4+i*.2,h,Z,.03,.8+i*.18,.03)}
   {const [sx,sz]=W(650,800);[-1.3,1.3].forEach(dx=>{inst(UCy,'#2463eb',sx+dx,h,sz-.45,.07,2.2,.07,0,.22);inst(UCy,'#2463eb',sx+dx,h,sz+.45,.07,2.2,.07,0,-.22)});inst(UB,'#2463eb',sx,h+2.1,sz,2.7,.12,.12);
     [-.6,.6].forEach(dx=>{inst(UB,'#555555',sx+dx-.15,h+.65,sz,.02,1.45,.02);inst(UB,'#555555',sx+dx+.15,h+.65,sz,.02,1.45,.02);inst(UB,'#ff7a29',sx+dx,h+.58,sz,.42,.06,.26)})}
   {const [X,Z]=W(690,825);inst(UCy,'#e2231a',X,h+.2,Z,.9,.08,.9);for(let i=0;i<4;i++){const a2=i*Math.PI/2;inst(UB,'#ffc83d',X+Math.sin(a2)*.6,h+.28,Z+Math.cos(a2)*.6,.06,.6,.06)}inst(UCy,'#ffc83d',X,h+.82,Z,.62,.05,.62);inst(UCy,'#aaaaaa',X,h,Z,.1,.25,.1)}
   [[612,840,'#8fd14f'],[625,760,'#ff7a29']].forEach(([x,y,c])=>{const [X,Z]=W(x,y);inst(UCy,'#666666',X,h,Z,.06,.35,.06);inst(USp,c,X,h+.55,Z,.3,.22,.45)});
   {const [X,Z]=W(585,700),hh=hP(585,700);inst(UB,'#a8702f',X,hh,Z,.9,1.6,.4);inst(UCo4,'#8a5a2b',X,hh+1.6,Z,1.2,.5,.7)}}
  {const h=ZH(8),[a,b]=W(610,1087),[c,d]=W(690,1235),w=c-a,dp=d-b,cx=(a+c)/2,cz=(b+d)/2;inst(UB,'#7d8590',cx,h,cz,w,.05,dp);
   for(let i=0;i<=4;i++)inst(UB,'#ffffff',cx,h+.05,b+dp*i/4,w-.1,.01,.05);
   [[cx,b,w,.06],[cx,d,w,.06],[a,cz,.06,dp],[c,cz,.06,dp]].forEach(([x,z,ww,dd])=>{inst(UB,'#2e6b2a',x,h,z,ww,.6,dd);inst(UB,'#9fb0a0',x,h+1.6,z,ww,.04,dd)});
   [[a,b],[c,b],[a,d],[c,d],[cx,b],[cx,d],[a,cz],[c,cz]].forEach(([x,z])=>inst(UCy,'#2e6b2a',x,h,z,.06,1.65,.06));
   [b+.25,d-.25].forEach((z,i)=>{inst(UB,'#ffffff',cx-1,h,z,.08,1,.08);inst(UB,'#ffffff',cx+1,h,z,.08,1,.08);inst(UB,'#ffffff',cx,h+1,z,2.08,.08,.08);const zz=i?z+.2:z-.2;inst(UB,'#ff7a29',cx,h+2.4,zz,.9,.6,.05);inst(UCy,'#555555',cx,h,i?z+.3:z-.3,.05,2.4,.05)})}
  [[580,1385],[615,1385],[570,1420],[640,1428],[590,1455],[625,1458]].forEach(([x,y],i)=>{const [X,Z]=W(x,y),h=hP(x,y);inst(UCy,'#f4f4f0',X,h,Z,.55,.06,.55);inst(UCy,'#7c848c',X,h,Z,.07,1.1,.07);inst(UB,i%2?'#2fa84f':'#1b2440',X,h+.55,Z+.25,.45,.08,.4);inst(UB,'#7c848c',X,h+1.05,Z,.7,.06,.06)});
  for(let i=0;i<14;i++){const a=i/14*Math.PI*2,ex=Math.cos(a)*62,ey=Math.sin(a)*24,r=38*Math.PI/180;const x=620+ex*Math.cos(r)-ey*Math.sin(r),y=1767+ex*Math.sin(r)+ey*Math.cos(r);const [X,Z]=W(x,y);inst(UHalf,'#c9ccd0',X,hP(x,y)-.05,Z,.7,i%2?.28:.18,.7)}

  /* ---------- hills on the horizon ---------- */
  [[-140,-60,70,40],[-150,60,80,46],[-120,170,70,36],[150,-120,90,50],[170,30,80,42],[140,160,80,40],[0,-230,110,48],[30,250,110,44]].forEach(([X,Z,r,h],i)=>{const m=new THREE.Mesh(new THREE.ConeGeometry(r,h,9,1),M(i%2?'#55803f':'#4c7a34'));m.position.set(X,h/2-4,Z);m.scale.z=1.3;add(m)});

  /* ---------- people ---------- */
  function figure(c){
    const g=new THREE.Group(),body=new THREE.Group();g.add(body);
    if(c.frog){body.add(mesh(new THREE.SphereGeometry(.55,14,10),'#4fb24a',0,.5,0));body.children[0].scale.set(1,.8,1);
      [-.25,.25].forEach(x=>{body.add(mesh(new THREE.SphereGeometry(.2,12,8),'#4fb24a',x,.9,.15),mesh(new THREE.SphereGeometry(.13,12,8),'#fff',x,.95,.27),mesh(new THREE.SphereGeometry(.07,8,6),'#1b2440',x,.96,.37))});
      const b=mesh(new THREE.CylinderGeometry(.35,.38,.1,14),'#1b2440',0,1.1,0);b.rotation.x=-.25;body.add(b);
      g.userData.legs=[];g.userData.arms=[];return shade(g)}
    const legs=[-.1,.1].map(x=>{const l=mesh(new THREE.CylinderGeometry(.07,.07,.38,6),c.legs||'#2b3a67',x,.19,0);l.geometry.translate(0,-.19,0);l.position.y=.38;body.add(l);return l});
    body.add(mesh(new THREE.CylinderGeometry(.2,.27,.55,10),c.shirt,0,.65,0));
    body.add(mesh(new THREE.SphereGeometry(.25,14,10),c.skin,0,1.15,0));
    const hair=mesh(new THREE.SphereGeometry(.27,14,8,0,Math.PI*2,0,Math.PI/2),c.hair,0,1.17,-.02);if(c.st==='bald')hair.scale.set(1,.25,1);body.add(hair);
    if(c.st==='long')body.add(mesh(boxG(.46,.45,.12),c.hair,0,1.02,-.17));
    if(c.st==='bun')body.add(mesh(new THREE.SphereGeometry(.12,10,8),c.hair,0,1.45,-.08));
    if(c.st==='pony')body.add(mesh(new THREE.SphereGeometry(.1,10,8),c.hair,0,1.2,-.3));
    if(c.acc==='cap'||c.acc==='kepi')body.add(mesh(boxG(.3,.04,.25),c.acc==='kepi'?'#1d3b8f':c.shirt,0,1.32,.2));
    if(c.acc==='apron')body.add(mesh(boxG(.32,.4,.04),'#fff',0,.6,.25));
    [-.09,.09].forEach(x=>body.add(mesh(new THREE.SphereGeometry(.035,6,6),'#1b2440',x,1.18,.23)));
    const arms=[-.3,.3].map(x=>{const a=mesh(new THREE.CylinderGeometry(.06,.06,.45,6),c.shirt,0,0,0);a.geometry.translate(0,-.2,0);const p=new THREE.Group();p.position.set(x,.88,0);p.rotation.z=x>0?.25:-.25;p.add(a);body.add(p);return p});
    g.userData.legs=legs;g.userData.arms=arms;return shade(g);
  }

  /* ---------- interactive spots ---------- */
  const SPOTS={accueil:[1080,885],bar:[1220,968],piscine:[1105,770],petanque:[1270,850],club:[1062,610],jeux:[705,700],foot:[700,1160],fitness:[660,1400],pump:[700,1730],riviere:[470,1095],sanitaire:[925,1490],sortie:[1400,985],tresor:[560,990]};
  const npcs=[];const hit=[];
  const mark=(t,bg)=>sprite((g,w,h)=>{g.beginPath();g.arc(w/2,h/2,w/2-6,0,Math.PI*2);g.fillStyle=bg;g.fill();g.lineWidth=8;g.strokeStyle='#fff';g.stroke();g.fillStyle=bg==='#ffd23f'?'#1b2440':'#fff';g.font=`700 80px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText(t,w/2,h/2+4)},128,128,.75,.75);
  function car(c,caravan){const g=new THREE.Group();g.add(mesh(boxG(1,.45,2),c,0,.38,0),mesh(boxG(.9,.4,1.1),c,0,.8,-.1),mesh(boxG(.85,.32,1.05),'#bfe6ff',0,.82,-.1),mesh(boxG(.9,.1,.05),'#fff6b0',0,.5,1.01));
    [[-.5,.6],[.5,.6],[-.5,-.6],[.5,-.6]].forEach(([x,z])=>{const w=mesh(new THREE.CylinderGeometry(.2,.2,.15,10),'#222',x,.2,z);w.rotation.z=Math.PI/2;g.add(w)});
    if(caravan){g.add(mesh(boxG(1.05,1,2.1),'#fafafa',0,.75,-2.45),mesh(boxG(1.07,.14,2.12),'#2a9d8f',0,.55,-2.45),mesh(boxG(1.07,.28,.6),'#9fdcff',0,.95,-2.2),mesh(boxG(.08,.08,.5),'#555',0,.3,-1.2));const w=mesh(new THREE.CylinderGeometry(.2,.2,1.15,10),'#222',0,.2,-2.5);w.rotation.z=Math.PI/2;g.add(w)}
    return shade(g)}
  for(const l of G.LOCS){
    const [x,y]=SPOTS[l.id]||[l.x,l.y];const [X,Z]=W(x,y);let obj,name,yy=gh(X,Z);
    if(l.id==='sortie'){obj=car('#2463eb');obj.rotation.y=Math.PI/2;name='Naar het dorp';}
    else{const who=G.ACTS[l.acts[0]].who;const c=G.CH[who];obj=figure(c);name=c.n;
      if(l.id==='riviere')yy=WATER_R+.25;}
    obj.position.set(X,yy,Z);add(obj);
    const lb=label(l.id==='sortie'?'🚗 Naar het dorp':name);lb.position.set(X,yy+1.95,Z);add(lb);
    const mk=mark('!','#ff4b3e');mk.position.set(X,yy+2.65,Z);add(mk);
    obj.userData.spot=l.id;hit.push(obj);npcs.push({id:l.id,loc:l,obj,mk,lb,X,Z,y:yy,name:l.id==='sortie'?'🚗 Naar het dorp':'💬 '+name,r:l.id==='riviere'?3.2:2.3});
  }
  {const [X,Z]=W(470,1095);inst(USp0,'#a9a59a',X,WATER_R-.1,Z,.75,.45,.75)}
  const chest=new THREE.Group();chest.add(mesh(boxG(1.1,.6,.7),'#8a5a2b',0,.3,0),mesh(boxG(1.15,.25,.75),'#a8702f',0,.72,0),mesh(boxG(.2,.25,.06),'#ffd23f',0,.5,.38));shade(chest);
  {const [X,Z]=W(...SPOTS.tresor),y=gh(X,Z);chest.position.set(X,y,Z);chest.userData.spot='tresor';chest.visible=false;add(chest);hit.push(chest);
   const mk=mark('★','#ffd23f');mk.position.set(X,y+1.7,Z);add(mk);npcs.push({id:'tresor',loc:G.TREASURE,obj:chest,mk,X,Z,y,name:'🧰 Le trésor !',r:2.3})}
  // parked cars
  [[1350,1230,'#e2231a'],[1400,1265,'#ffffff'],[1350,1320,'#2463eb'],[1400,1330,'#3d3d3d']].forEach(([x,y,c])=>{const k=car(c);const [X,Z]=W(x,y);k.position.set(X,gh(X,Z),Z);k.rotation.y=Math.PI/2;add(k)});
  const sE=label('ENTRÉE','#ffffff','#1b2440',.8);{const [X,Z]=W(1335,925);sE.position.set(X,hP(1335,925)+2.2,Z);add(sE)}

  flushInst();

  /* ---------- campers, pitch numbers, home ---------- */
  const camp=new THREE.Group();add(camp);let campBaked=null;
  function tentM(c){const g=new THREE.Group();const t=mesh(new THREE.ConeGeometry(.95,1.15,4),c,0,.575,0);t.rotation.y=Math.PI/4;g.add(t);const d=mesh(new THREE.ConeGeometry(.42,.7,3),'#3a1d10',0,.35,.36);d.rotation.y=Math.PI;g.add(d);return g}
  function bigTentM(c){const g=new THREE.Group();const b=mesh(new THREE.CylinderGeometry(.9,.9,2.2,10,1,false,0,Math.PI),'#c9b48a',0,0,0);b.rotation.z=Math.PI/2;b.rotation.y=Math.PI/2;b.position.y=.05;g.add(b,mesh(boxG(1.8,.8,.05),c,0,.4,1.08));return g}
  function caravanM(c){const g=new THREE.Group();g.add(mesh(boxG(1,.95,1.9),'#fafafa',0,.6,0),mesh(boxG(1.02,.14,1.92),c,0,.45,0),mesh(boxG(1.02,.28,.5),'#9fdcff',0,.82,.3));const w=mesh(new THREE.CylinderGeometry(.2,.2,1.1,10),'#222',0,.2,0);w.rotation.z=Math.PI/2;g.add(w,mesh(boxG(.08,.08,.6),'#555',0,.25,1.2),mesh(boxG(1.2,.04,1.2),'#e8e2d0',.95,.9,0));return g}
  function camperM(c){const g=new THREE.Group();g.add(mesh(boxG(1.05,1.1,2),'#fafafa',0,.75,-.15),mesh(boxG(1.05,.6,.6),'#fafafa',0,.55,1.1),mesh(boxG(1,.28,.05),'#9fdcff',0,.75,1.41),mesh(boxG(1.07,.14,2.6),c,0,.62,.1));
    [[-.5,.8],[.5,.8],[-.5,-.8],[.5,-.8]].forEach(([x,z])=>{const w=mesh(new THREE.CylinderGeometry(.2,.2,.14,10),'#222',x,.2,z);w.rotation.z=Math.PI/2;g.add(w)});return g}
  // mobile homes as on the photos: light siding, dark roof, wooden terrace with railing
  function mobilM(c){const g=new THREE.Group();g.add(mesh(boxG(1.4,1.05,2.4),'#e9e4da',0,.7,-.2),mesh(boxG(1.5,.1,2.5),'#5d636b',0,1.27,-.2),mesh(boxG(.05,.38,.6),'#4a5a6a',.71,.85,-.6),mesh(boxG(.05,.38,.4),'#4a5a6a',-.71,.85,-.2),mesh(boxG(.05,.75,.35),c,.71,.6,.4));
    g.add(mesh(boxG(1.5,.12,1),'#a8763f',0,.3,1.45));[[-.72,1.45,.05,1],[.72,1.45,.05,1],[0,1.93,1.5,.05]].forEach(([x,z,w,d])=>g.add(mesh(boxG(w,.45,d),'#9a6b3f',x,.6,z)));
    g.add(mesh(boxG(1.6,.06,1.1),'#c9a46a',0,1.2,1.45));[[-.72,1.9],[.72,1.9]].forEach(([x,z])=>g.add(mesh(boxG(.06,.9,.06),'#9a6b3f',x,.75,z)));return g}
  function flag(){const g=new THREE.Group();g.add(mesh(new THREE.CylinderGeometry(.03,.03,1.6,6),'#6b4226',0,.8,0));['#2463eb','#ffffff','#e2231a'].forEach((c,i)=>g.add(mesh(boxG(.18,.35,.02),c,.11+i*.18,1.4,0)));return g}
  function numSprite(n,mine){return sprite((g,w,h)=>{rr(g,6,6,w-12,h-12,18);g.fillStyle=mine?'#ffd23f':'#ffffff';g.fill();g.lineWidth=6;g.strokeStyle=mine?'#ff4b3e':'#4d7a2c';g.stroke();g.fillStyle='#1b2440';g.font=`700 64px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText(String(n),w/2,h/2+3)},128,96,.62,.46)}
  let homeObj=null,sig='',homeHit=null;
  function buildCamp(){
    const S=G.S;const s=[S.pitch,S.kind,S.color].join('|');if(s===sig)return;sig=s;
    if(campBaked){scene.remove(campBaked);campBaked.traverse(o=>o.geometry&&o.geometry.dispose())}
    while(camp.children.length)camp.remove(camp.children[0]);
    const tmp=new THREE.Group();const pal=['#ff7a29','#2a9d8f','#8e5cf2','#ffc83d','#e2231a','#2463eb','#2fa84f'];
    for(const p of PADS){const n=p.n,[X,Z]=W(p.x,p.y),mine=n===S.pitch,mh=G.MH.includes(n);
      tmp.add(mesh(new THREE.CylinderGeometry(.04,.04,.8,6),'#6b4226',X-.95,p.top+.4,Z+1.15));
      const sp=numSprite(n,mine);sp.position.set(X-.95,p.top+1,Z+1.15);camp.add(sp);
      let o=null;const r=rnd(n*3.7);
      if(mine){o=S.kind==='tente'?tentM(S.color):S.kind==='caravane'?caravanM(S.color):S.kind==='campingcar'?camperM(S.color):mobilM(S.color);
        const f=flag();f.position.set(.8,0,-.6);o.add(f);homeObj=o;o.userData.spot='home';o.position.set(X+.1,p.top,Z-.2);o.rotation.y=(rnd(n)-.5)*.3;camp.add(shade(o));continue}
      else if(mh)o=mobilM(['#e05a3f','#2a9d8f','#ff7a29'][n%3]);
      else if(r<.3)o=tentM(pal[n%pal.length]);else if(r<.42)o=bigTentM(pal[(n+1)%pal.length]);else if(r<.64)o=caravanM(pal[(n+2)%pal.length]);else if(r<.74)o=camperM(pal[(n+4)%pal.length]);
      if(o){o.position.set(X+.1,p.top,Z-.2);o.rotation.y=(rnd(n)-.5)*.3;tmp.add(o)}
    }
    campBaked=bake(tmp);add(campBaked);
    const hi=hit.indexOf(homeHit);if(hi>=0)hit.splice(hi,1);homeHit=homeObj;if(homeObj)hit.push(homeObj);
    const old=M(player.userData.col||'#ff4b3e');player.traverse(o=>{if(o.isMesh&&o.material===old)o.material=M(S.color)});player.userData.col=S.color;
    paintGround();
  }

  /* ---------- player, swim ring, splash ---------- */
  const player=figure({skin:'#f3c9a8',hair:'#7a4321',st:'short',shirt:G.S.color});add(player);
  player.userData.col=G.S.color;
  const buoy=mesh(new THREE.TorusGeometry(.38,.13,8,18),'#ff7a29',0,.62,0);buoy.rotation.x=Math.PI/2;buoy.visible=false;player.add(buoy);
  const ring=mesh(new THREE.RingGeometry(.35,.5,24),'#ffffff',0,.05,0);ring.rotation.x=-Math.PI/2;ring.material=new THREE.MeshBasicMaterial({color:'#fff',transparent:true,opacity:.8});ring.castShadow=false;ring.visible=false;add(ring);
  const wake=new THREE.Mesh(new THREE.RingGeometry(.5,.62,24),new THREE.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.6}));wake.rotation.x=-Math.PI/2;wake.visible=false;add(wake);
  const drops=[];{const g=new THREE.SphereGeometry(.09,6,4),m=new THREE.MeshBasicMaterial({color:'#e8f8ff'});for(let i=0;i<18;i++){const d=new THREE.Mesh(g,m);d.visible=false;d.userData={v:new THREE.Vector3(),t:0};drops.push(add(d))}}
  function splash(X,y,Z){drops.forEach((d,i)=>{const a=i/drops.length*Math.PI*2;d.position.set(X,y,Z);d.userData.v.set(Math.cos(a)*(1.2+rnd(i)*1.5),3+rnd(i+3)*3,Math.sin(a)*(1.2+rnd(i)*1.5));d.userData.t=1;d.visible=true})}

  // a few other campers strolling around
  const walkers=[];{const keys=Object.keys(G.NODES).filter(k=>!['riv','pump','fit'].includes(k));
    [{skin:'#e0b08a',hair:'#3b2a1a',st:'short',shirt:'#ffffff',legs:'#4a6fa5'},{skin:'#f6d2b8',hair:'#d9b36c',st:'long',shirt:'#ff5fa2',legs:'#ffffff'},{skin:'#9a6a46',hair:'#1b1b1b',st:'bald',shirt:'#2fa84f',legs:'#3d3d3d'}].forEach((c,i)=>{
      const f=figure(c);add(f);const k=keys[(i*7)%keys.length];const [X,Z]=W(...G.NODES[k]);f.position.set(X,gh(X,Z),Z);walkers.push({f,path:[],wait:i*2,keys})})}

  // a car with a caravan arriving at the campsite
  const arr={g:car('#e2231a',true),s:-1,wait:6,said:false};add(arr.g);arr.g.visible=false;
  const ARR=(()=>{const pts=[];for(const p of ROADP){if(p[1]>930)break;if(p[1]>-200)pts.push(p)}pts.push([roadX(945),945],[1370,945],[1300,945],[1150,905],[1020,905],[960,1000],[1037,1000],[1037,1180],[1037,1440],[1025,1650],[1025,1860]);
    const w=pts.map(([x,y])=>{const [X,Z]=W(x,y);return [X,Z,x,y]});const L=[0];for(let i=1;i<w.length;i++)L.push(L[i-1]+Math.hypot(w[i][0]-w[i-1][0],w[i][1]-w[i-1][1]));return{w,L,total:L[L.length-1],stop:L[w.findIndex(p=>p[2]===1370)]}})();
  const arrAt=s=>{let i=1;while(i<ARR.w.length-1&&ARR.L[i]<s)i++;const a=ARR.w[i-1],b=ARR.w[i],t=sat((s-ARR.L[i-1])/(ARR.L[i]-ARR.L[i-1]||1));return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,Math.atan2(b[0]-a[0],b[1]-a[1])]};
  // traffic on the road
  const RDW=RD.map(([x,y])=>{const [X,Z]=W(x,y);return [X,Z,hP(x,y)]});const RDL=[0];for(let i=1;i<RDW.length;i++)RDL.push(RDL[i-1]+Math.hypot(RDW[i][0]-RDW[i-1][0],RDW[i][1]-RDW[i-1][1]));
  const rdAt=s=>{const T=RDL[RDL.length-1];s=((s%T)+T)%T;let i=1;while(i<RDW.length-1&&RDL[i]<s)i++;const a=RDW[i-1],b=RDW[i],t=(s-RDL[i-1])/(RDL[i]-RDL[i-1]||1);return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t,Math.atan2(b[0]-a[0],b[1]-a[1])]};
  const traffic=[['#ffffff',0,8,.55],['#2a9d8f',60,-7,-.55],['#ffc83d',140,9,.55]].map(([c,s,v,o])=>{const g=car(c);add(g);return{g,s,v,o}});

  // the little steam train
  const train=new THREE.Group();const cars=[];
  {const loco=new THREE.Group();loco.add(mesh(boxG(1,.5,1.6),'#1b2440',0,.45,0),mesh(new THREE.CylinderGeometry(.38,.38,1.1,12),'#e2231a',0,.95,.25),mesh(boxG(.95,.8,.6),'#1b2440',0,1.05,-.5),mesh(new THREE.CylinderGeometry(.12,.18,.5,8),'#222',0,1.5,.6));
   loco.children[1].rotation.x=Math.PI/2;cars.push(loco);
   for(let i=0;i<3;i++){const w=new THREE.Group();w.add(mesh(boxG(1,.9,1.5),['#2f7d32','#c58a12','#2463eb'][i],0,.75,0),mesh(boxG(1.15,.1,1.65),'#f4e4c8',0,1.25,0));cars.push(w)}
   cars.forEach(c=>train.add(shade(c)));add(train)}
  let trainS=-30,trainWait=8,trainSaid=false;

  /* ---------- state ---------- */
  let occT=0,px=0,py=0,pz=0,face=0,camYaw=0,path=null,goal=null,moving=false,lastPitch=0,lastSay=0,saveT=0,t0=performance.now(),running=false,raf=0;
  let blkT=0,camWant=5.2,camD=5.2,mode='walk',jump=null,camMode=G.S.cam==='pov'?'pov':'back',dist=5.2,fovPov=70,said={};
  function setFromState(){const S=G.S;let p=S.pos&&!S.pos.out?S.pos.p:null;if(!p){const q=G.pitchXY(S.pitch);p=[q[0]+40,q[1]+50]}
    if(blocked(...W(...p))||inRect(PR,...p,10)||riverD(...p)<5)p=[1150,905];[px,pz]=W(...p);py=gh(px,pz);mode='walk';jump=null;
    if(S.pos&&typeof S.pos.f==='number')face=S.pos.f;camYaw=face;setMode('walk')}

  /* ---------- collision ---------- */
  function blocked(X,Z){const [x,y]=P(X,Z);
    if(x<150||y<95||y>1900)return true;
    if(x>railX(y)-22&&!(y>915&&y<1000&&x<1430))return true;
    if(x>EMB(y)-12&&x<EMB(y)+2&&gapP(y)<.5)return true;
    for(const b of blocks)if(x>b[0]&&x<b[2]&&y>b[1]&&y<b[3])return true;
    return false}

  /* ---------- input: joystick (forward/back + turn) ---------- */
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
    if(mode==='drift'||mode==='jump')return;
    const r=canvas.getBoundingClientRect();v2.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(v2,cam);
    const h=ray.intersectObjects(hit.filter(o=>o.visible),true)[0];
    if(h&&mode==='walk'){let o=h.object;while(o&&!o.userData.spot)o=o.parent;if(o){goTo(o.userData.spot);return}}
    const g=ray.intersectObject(ground)[0];if(!g)return;const [x,y]=P(g.point.x,g.point.z);
    if(mode==='swim'){if(inRect(PR,x,y)){swimTo=[g.point.x,g.point.z];return}climbOut(g.point.x,g.point.z);return}
    if(inRect(PR,x,y)){const e=poolEdge(x,y);walkTo(...W(...e),'jump');return}
    if(riverD(x,y)<0&&x>xW(y)){const yy=Math.max(120,Math.min(1880,y));walkTo(...W(xE(yy)+14,yy),'jump');return}
    if(blocked(g.point.x,g.point.z)){ring.position.set(g.point.x,g.point.y+.05,g.point.z);ring.material.color.set('#ff4b3e');ring.visible=true;setTimeout(()=>ring.visible=false,500);return}
    walkTo(g.point.x,g.point.z,null)});
  let swimTo=null,swimT=0;
  function poolEdge(x,y){const c=[[PR[0]-14,Math.max(PR[1],Math.min(PR[3],y)),x-PR[0]],[PR[2]+14,Math.max(PR[1],Math.min(PR[3],y)),PR[2]-x],[Math.max(PR[0],Math.min(PR[2],x)),PR[1]-14,y-PR[1]],[Math.max(PR[0],Math.min(PR[2],x)),PR[3]+14,PR[3]-y]];c.sort((a,b)=>a[2]-b[2]);return [c[0][0],c[0][1]]}
  function walkTo(X,Z,spot){
    const rt=G.route(P(px,pz),P(X,Z)).map(p=>W(...p));rt.shift();
    path=rt;goal=spot;ring.material.color.set('#ffffff');ring.position.set(X,gh(X,Z)+.05,Z);ring.visible=!spot||spot==='jump';
  }
  function goTo(id){
    if(mode!=='walk')return;
    if(id==='home'){const q=G.pitchXY(G.S.pitch);const [X,Z]=W(q[0]+40,q[1]+50);walkTo(X,Z,'home');return}
    const n=npcs.find(n=>n.id===id);if(!n)return;
    const [x,y]=SPOTS[id];const ap=id==='riviere'?[505,1085]:id==='sortie'?[1350,975]:id==='bar'?[1240,962]:[x+(id==='jeux'||id==='foot'||id==='fitness'||id==='pump'?50:0),y+(id==='accueil'?25:id==='club'?0:35)];
    const [X,Z]=W(...ap);walkTo(X,Z,id);
  }
  function trigger(id){
    stopMove();
    if(id==='jump')return startJump();
    if(id==='home')return G.openAct('home');
    if(id==='sortie')return G.goOut();
    if(id==='tresor')return G.openAct('tresor');
    const n=npcs.find(n=>n.id===id);if(n)G.openLoc(n.loc);
  }
  const stopMove=()=>{path=null;goal=null;ring.visible=false;J.x=J.y=0;J.on=false;knob.style.transform=''};
  talk.onclick=()=>{if(talk.dataset.id)trigger(talk.dataset.id)};

  /* ---------- water: jump, swim, drift ---------- */
  function waterNear(){const [x,y]=P(px,pz);
    const dp=Math.max(PR[0]-x,0,x-PR[2])+Math.max(PR[1]-y,0,y-PR[3]);if(!inRect(PR,x,y)&&dp<30)return 'pool';
    const dr=riverD(x,y);if(dr>0&&dr<40&&y>110&&y<1890)return 'river';return null}
  function startJump(kind){kind=kind||waterNear();if(!kind)return;stopMove();
    const [x,y]=P(px,pz);let tx,ty;
    if(kind==='pool'){tx=Math.max(PR[0]+20,Math.min(PR[2]-20,x));ty=Math.max(PR[1]+20,Math.min(PR[3]-20,y));if(Math.abs(tx-x)+Math.abs(ty-y)<30){tx=(tx+(PR[0]+PR[2])/2)/2;ty=(ty+(PR[1]+PR[3])/2)/2}}
    else{ty=Math.max(130,Math.min(1880,y));tx=xE(ty)-45}
    const [TX,TZ]=W(tx,ty);face=Math.atan2(TX-px,TZ-pz);
    jump={kind,t:0,dur:.8,sx:px,sz:pz,sy:py,tx:TX,tz:TZ,ty:(kind==='pool'?WATER_P:WATER_R)-.78};setMode('jump')}
  function landed(){const k=jump.kind;splash(jump.tx,(k==='pool'?WATER_P:WATER_R)+.05,jump.tz);jump=null;
    if(k==='pool'){setMode('swim');G.say(said.pool?[['Plouf !','fr',1.2]]:[['Je saute ! Plouf !','fr',1.15],['Je saute betekent: ik spring!','nl']]);said.pool=1}
    else{setMode('drift');G.say([['Au secours ! Le courant !','fr',1.1],...(said.river?[]:[['Oei, de stroming neemt je mee! Au secours betekent: help! In het echt ga je nooit alleen de rivier in.','nl']])]);said.river=1}}
  function climbOut(X,Z){const [x,y]=P(px,pz);const e=poolEdge(x,y);const [EX,EZ]=W(...e);px=EX;pz=EZ;py=gh(px,pz);swimTo=null;setMode('walk');G.say([['Je sors de l’eau.','fr',1.1]]);
    if(X!==undefined&&!inRect(PR,...P(X,Z)))walkTo(X,Z,null)}
  function backToPlay(){const [X,Z]=W(690,760);px=X+1.2;pz=Z+1;py=gh(px,pz);face=Math.PI*.5;camYaw=face;setMode('walk');G.say([['Ouf ! Me revoilà à l’aire de jeux.','fr',1.1]])}
  function setMode(m){mode=m;swimT=0;buoy.visible=m==='drift';wake.visible=m==='swim'||m==='drift';
    const arms=player.userData.arms;if(m!=='swim'&&m!=='drift'){arms.forEach((a,i)=>{a.rotation.x=0;a.rotation.z=i?.25:-.25})}
    updAct()}
  function updAct(){let t='',fn=null;
    if(mode==='swim'){t='🪜 Uit het water';fn=()=>climbOut()}
    else if(mode==='drift'){t='🛝 Terug naar de speeltuin';fn=backToPlay}
    else if(mode==='walk'&&!path){const w=waterNear();if(w){t=w==='pool'?'💦 Spring in het zwembad':'💦 Spring in de rivier';fn=()=>startJump(w)}}
    if(actB.textContent!==t)actB.textContent=t;actB.hidden=!t;actB.onclick=fn}

  /* ---------- camera modes ---------- */
  function setCam(m){camMode=m;G.S.cam=m;G.save&&G.save();camB.textContent=m==='pov'?'🧍':'👀';
    camB.setAttribute('aria-label',m==='pov'?'Kijk van achter het kind':'Kijk door de ogen van het kind');cam.fov=m==='pov'?fovPov:55;cam.updateProjectionMatrix()}
  camB.onclick=()=>setCam(camMode==='pov'?'back':'pov');setCam(camMode);

  /* ---------- loop ---------- */
  function nearest(){let b=null,bd=1e9;
    for(const n of npcs){if(n.id==='tresor'&&!chest.visible)continue;const d=Math.hypot(n.X-px,n.Z-pz);if(d<n.r&&d<bd){b=n;bd=d}}
    if(homeObj){const hp=new THREE.Vector3();homeObj.getWorldPosition(hp);const d=Math.hypot(hp.x-px,hp.z-pz);if(d<2.2&&d<bd)b={id:'home',name:'🏠 Chez moi'}}
    return b}
  const tmpV=new THREE.Vector3();
  function step(dt,t){
    let mx=0,mz=0,turning=false;
    let jx=J.x,jy=J.y;if(keys.ArrowUp||keys.w)jy=-1;if(keys.ArrowDown||keys.s)jy=1;if(keys.ArrowLeft||keys.a)jx=-1;if(keys.ArrowRight||keys.d)jx=1;
    const stick=Math.hypot(jx,jy)>.2;
    if(mode==='jump'){jump.t+=dt;const k=sat(jump.t/jump.dur);px=lerp(jump.sx,jump.tx,k);pz=lerp(jump.sz,jump.tz,k);py=lerp(jump.sy,jump.ty,k)+Math.sin(k*Math.PI)*1.4;
      player.children[0].rotation.x=k*.9;if(k>=1){player.children[0].rotation.x=0;landed()}}
    else if(mode==='drift'){const [x,y]=P(px,pz);const ny=Math.min(1895,y+48*dt),cx=(xE(ny)+xW(ny))/2;const tx=lerp(x,cx,Math.min(1,dt*.25)),[NX,NZ]=W(tx,ny);mx=NX-px;mz=NZ-pz;px=NX;pz=NZ;
      face+=angD(Math.sin(t*.6)*.35,face)*Math.min(1,dt*1.5);py=WATER_R-.62+Math.sin(t*2.4)*.06;
      const a=player.userData.arms;a[0].rotation.z=-2.4+Math.sin(t*6)*.4;a[1].rotation.z=2.4-Math.sin(t*6)*.4}
    else if(mode==='swim'){swimT+=dt;
      if(stick){face-=jx*2.2*dt;const f=-jy;if(Math.abs(f)>.15){const sp=2.1*f*dt;mx=Math.sin(face)*sp;mz=Math.cos(face)*sp;swimTo=null}}
      else if(swimTo){const dx=swimTo[0]-px,dz=swimTo[1]-pz,d=Math.hypot(dx,dz);if(d<.2)swimTo=null;else{const sp=Math.min(d,2.1*dt);mx=dx/d*sp;mz=dz/d*sp;face+=angD(Math.atan2(dx,dz),face)*Math.min(1,dt*6)}}
      const [nx,ny]=P(px+mx,pz+mz);
      if(!inRect(PR,nx,ny,-6)){if(stick&&-jy>.5&&swimT>1.2){climbOut();return}mx=mz=0}
      px+=mx;pz+=mz;py=WATER_P-.8+Math.sin(t*3)*.04;
      const a=player.userData.arms,sw=Math.hypot(mx,mz)>1e-4;a[0].rotation.x=sw?Math.sin(t*6)*2.6:Math.sin(t*2)*.4;a[1].rotation.x=sw?-Math.sin(t*6)*2.6:-Math.sin(t*2)*.4;a[0].rotation.z=-.3;a[1].rotation.z=.3}
    else{
      if(stick){path=null;goal=null;
        if(camMode==='back'||camMode==='pov'){face-=jx*2.4*dt;turning=Math.abs(jx)>.2;const f=-jy;if(Math.abs(f)>.15){const sp=(f>0?4.6:2.4)*f*Math.min(1,Math.hypot(jx,jy))*dt;mx=Math.sin(face)*sp;mz=Math.cos(face)*sp}}
        const [nx,ny]=P(px+mx,pz+mz);
        if(mx||mz){if(inRect(PR,nx,ny)){startJump('pool');return}if(riverD(nx,ny)<-6&&ny>110&&ny<1890){startJump('river');return}}
        if(!blocked(px+mx,pz))px+=mx;else mx=0;if(!blocked(px,pz+mz))pz+=mz;else mz=0;
      }else if(path&&path.length){
        const [tx,tz]=path[0],dx=tx-px,dz=tz-pz,d=Math.hypot(dx,dz),sp=5*dt;
        if(d<=sp){px=tx;pz=tz;path.shift()}else{px+=dx/d*sp;pz+=dz/d*sp}mx=dx;mz=dz;
        if(goal&&goal!=='jump'){const n=goal==='home'?null:npcs.find(n=>n.id===goal);if(n&&Math.hypot(n.X-px,n.Z-pz)<(goal==='riviere'?3:1.5)){const g=goal;stopMove();face=Math.atan2(n.X-px,n.Z-pz);trigger(g);return}}
        if(!path.length){path=null;ring.visible=false;if(goal){const g=goal;goal=null;trigger(g);return}}
      }
      const gy=gh(px,pz);py+=(gy-py)*Math.min(1,dt*14);
    }
    moving=Math.hypot(mx,mz)>1e-4;
    if(moving&&mode==='walk'&&!stick){const want=Math.atan2(mx,mz);face+=angD(want,face)*Math.min(1,dt*10)}
    player.position.set(px,py,pz);player.rotation.y=face;
    const legs=player.userData.legs,walkA=mode==='walk'&&(moving||turning);const sw=walkA?Math.sin(t*12)*.6:mode==='swim'&&moving?Math.sin(t*9)*.5:0;legs[0].rotation.x=sw;legs[1].rotation.x=-sw;
    player.children[0].position.y=walkA&&moving?Math.abs(Math.sin(t*12))*.06:0;
    if(mode==='walk'){const a=player.userData.arms;a[0].rotation.x=-sw*.7;a[1].rotation.x=sw*.7}
    if(wake.visible){wake.position.set(px,(mode==='swim'?WATER_P:WATER_R)+.02,pz);const s=1+Math.sin(t*3)*.12;wake.scale.set(s,s,s)}
    // camera: behind the child (turns with the child) or through the child's eyes
    camYaw+=angD(face,camYaw)*Math.min(1,dt*(mode==='drift'?1.5:3.2));
    const fx=Math.sin(camYaw),fz=Math.cos(camYaw),low=mode==='swim'||mode==='drift';
    if(camMode==='pov'){player.visible=false;const eye=py+(low?1.15:1.2);
      cam.position.set(px+fx*.15,eye,pz+fz*.15);cam.lookAt(px+fx*6,eye-.55,pz+fz*6)}
    else{player.visible=true;
      blkT+=dt;if(blkT>.1){blkT=0;const head=tmpV.set(px,py+1.1,pz),dir=new THREE.Vector3(-fx*dist,dist*.24,-fz*dist);const L=dir.length();ray.set(head,dir.normalize());ray.far=L;const h=ray.intersectObjects(camBlock,false)[0];ray.far=Infinity;camWant=h?Math.max(1.6,h.distance-.4):dist;
        for(let k=.8;k<camWant;k+=.4){const [bx,by]=P(px-fx*k,pz-fz*k);if(blocks.some(b=>bx>b[0]+6&&bx<b[2]-6&&by>b[1]+6&&by<b[3]-6)){camWant=Math.max(1.6,k-.5);break}}}
      camD+=(camWant-camD)*Math.min(1,dt*(camWant<camD?10:2.5));const d=camD;let cx=px-fx*d,cz=pz-fz*d,cy=py+1.1+d*.24+(dist-d)*.3;cy=Math.max(cy,gh(cx,cz)+.6);
      cam.position.set(cx,cy,cz);cam.lookAt(px+fx*1.6,py+1,pz+fz*1.6)}
    occT+=dt;if(occT>.12){occT=0;if(camMode==='back'){const head=tmpV.set(px,py+1,pz),dir=head.clone().sub(cam.position);const L=dir.length();ray.set(cam.position,dir.normalize());ray.far=L;
      const hits=new Set(ray.intersectObjects(occl,false).map(h=>h.object));ray.far=Infinity;
      for(const m of occl){const want=hits.has(m)?.25:1;m.material.opacity+=(want-m.material.opacity)*.6;m.material.depthWrite=m.material.opacity>.9}}
      else for(const m of occl){m.material.opacity=1;m.material.depthWrite=true}}
    sun.position.set(px+10,py+22,pz+6);sun.target.position.set(px,py,pz);
    // splash drops
    for(const d of drops){if(!d.visible)continue;const u=d.userData;u.t-=dt*1.3;u.v.y-=9.8*dt;d.position.addScaledVector(u.v,dt);d.scale.setScalar(Math.max(.1,u.t));if(u.t<=0)d.visible=false}
    // NPC idle + markers
    for(const n of npcs){{const cd=cam.position.distanceTo(n.mk.position)>4.2;if(n.lb)n.lb.visible=cd;n.mk.visible=cd&&n.mk.userData.on!==false}n.mk.position.y=n.y+(n.id==='tresor'?1.7:2.65)+Math.sin(t*3+n.X)*.08;if(n.id!=='sortie'&&n.id!=='tresor'){const d=Math.hypot(px-n.X,pz-n.Z);if(d<6)n.obj.rotation.y=Math.atan2(px-n.X,pz-n.Z)}}
    ducks.forEach(d=>{const u=d.userData;d.position.x=u.x+Math.sin(t*.3+u.p)*1.2;d.position.z=u.z+Math.cos(t*.25+u.p)*1.5;d.rotation.y=t*.3+u.p+Math.PI/2;d.position.y=WATER_R+Math.sin(t*2+u.p)*.03});
    // walkers
    for(const w of walkers){if(w.wait>0){w.wait-=dt;continue}
      if(!w.path.length){const k=w.keys[Math.floor(Math.random()*w.keys.length)];w.path=G.route(P(w.f.position.x,w.f.position.z),G.NODES[k]).map(p=>W(...p));w.wait=1+Math.random()*3;continue}
      const [tx,tz]=w.path[0],dx=tx-w.f.position.x,dz=tz-w.f.position.z,d=Math.hypot(dx,dz),sp=1.6*dt;
      if(d<=sp){w.path.shift()}else{w.f.position.x+=dx/d*sp;w.f.position.z+=dz/d*sp;w.f.rotation.y=Math.atan2(dx,dz)}
      w.f.position.y=gh(w.f.position.x,w.f.position.z);const l=w.f.userData.legs,s=Math.sin(t*9+w.wait)*.5;l[0].rotation.x=s;l[1].rotation.x=-s}
    // traffic and the arriving caravan
    for(const c of traffic){c.s+=c.v*dt;const [x,z,y,r]=rdAt(c.s);c.g.position.set(x+Math.cos(r)*c.o,y+.04,z-Math.sin(r)*c.o);c.g.rotation.y=c.v>0?r:r+Math.PI}
    {const A=arr;if(A.s<0){A.wait-=dt;if(A.wait<=0){A.s=0;A.said=false;A.pause=0;A.g.visible=true}}
     else{let v=A.s<ARR.stop-30?9:A.s<ARR.stop?3:1.8;
       if(A.s>=ARR.stop-1&&A.s<ARR.stop+.5&&(A.pause||0)<1.8){A.pause=(A.pause||0)+dt;v=0}
       const [x,z,r]=arrAt(A.s),fx2=Math.sin(r),fz2=Math.cos(r),dxp=px-x,dzp=pz-z,ahead=dxp*fx2+dzp*fz2,side=Math.abs(dxp*fz2-dzp*fx2);
       if(mode==='walk'&&ahead>0&&ahead<3.2&&side<1.3&&A.s>ARR.stop-5){v=0;if(!A.said&&!busy()){A.said=true;G.say([['Attention, une voiture !','fr',1.1]])}}
       A.s+=v*dt;A.g.position.set(x,gh(x,z)+.02,z);A.g.rotation.y=r;
       if(A.s>=ARR.total){A.s=-1;A.wait=50+Math.random()*30;A.g.visible=false}}
     const near=A.s>0&&Math.abs(A.s-ARR.stop)<6;const arm=barrier.userData.arm;arm.rotation.x+=((near?-1.35:0)-arm.rotation.x)*Math.min(1,dt*3)}
    // train
    if(trainS<0){trainWait-=dt;if(trainWait<=0){trainS=0;trainSaid=false}}else{trainS+=7*dt;if(trainS-cars.length*1.9>LEN){trainS=-1;trainWait=45+Math.random()*30}}
    train.visible=trainS>=0;
    if(train.visible){cars.forEach((c,i)=>{const s=trainS-i*1.9;c.visible=s>0&&s<LEN;if(c.visible){const [x,z,r,y]=railAt(s);c.position.set(x,y+.05,z);c.rotation.y=r}});
      const [tx,tz]=railAt(trainS);if(!trainSaid&&Math.hypot(tx-px,tz-pz)<14&&!busy()){trainSaid=true;G.say([['Tchou tchou ! Le train de l’Ardèche !','fr',1]])}}
    // pitch numbers out loud
    if(mode==='walk'&&moving&&t-lastSay>1.1){const [x,y]=P(px,pz);for(const [n,qx,qy] of G.PITCHES){if(Math.abs(qx-x)<30&&Math.abs(qy-y)<36){if(n!==lastPitch){lastPitch=n;lastSay=t;G.say([[n===G.S.pitch?'Numéro '+G.numFR(n)+' ! Chez moi !':G.numFR(n)+' !','fr',1.2]])}break}}}
    // buttons
    const nb=mode!=='walk'||(moving&&!path&&!turning)?null:nearest();
    if(nb&&!path){if(talk.dataset.id!==nb.id){talk.dataset.id=nb.id;talk.textContent=nb.name}talk.hidden=false}else{talk.hidden=true;talk.dataset.id=''}
    updAct();
    // save position
    saveT+=dt;if(saveT>1&&moving&&mode==='walk'){saveT=0;G.S.pos={out:0,p:P(px,pz),f:+face.toFixed(2)};G.save()}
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
      if(n.id==='sortie'){n.mk.visible=false;n.mk.userData.on=false;continue}
      if(n.id==='tresor'){n.mk.visible=n.mk.userData.on=chest.visible&&!G.S.treasure;continue}
      const acts=n.loc.acts,all=acts.every(a=>done[a]);
      n.mk.userData.on=true;n.mk.visible=true;const want=all?'★':'!';
      if(n.mk.userData.t!==want){const nm=mark(want,all?'#e0a526':'#ff4b3e');n.mk.material=nm.material;n.mk.userData.t=want}
    }
  }
  refresh();
  const loadEl=root.querySelector('#w3load');setTimeout(()=>loadEl.remove(),600);

  return{
    show(){root.hidden=false;setFromState();refresh();lastPitch=0;if(!running){running=true;frame.last=0;raf=requestAnimationFrame(frame)}},
    hide(){root.hidden=true;running=false;cancelAnimationFrame(raf);stopMove()},
    refresh,
    zoom(f){if(camMode==='pov'){fovPov=Math.max(45,Math.min(85,fovPov/f));cam.fov=fovPov;cam.updateProjectionMatrix()}else dist=Math.max(3,Math.min(11,dist/f))},
    goTo(id){goTo(id)},
    setCam(m){setCam(m)},
    jump(k){startJump(k)},
    debug(){return {arr:+arr.s.toFixed(1),p:P(px,pz),y:+py.toFixed(2),mode,cam:camMode,face:+face.toFixed(2),occ:occl.filter(m=>m.material.opacity<.9).length,act:actB.hidden?'':actB.textContent,talk:talk.hidden?'':talk.textContent,info:renderer.info.render}},
    teleport(x,y,f){[px,pz]=W(x,y);py=gh(px,pz);if(f!==undefined){face=f;camYaw=f}path=null;setMode('walk')},
    get active(){return running}
  };
}
