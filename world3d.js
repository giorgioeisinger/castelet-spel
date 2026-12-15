// 3D-camping Le Castelet, op ware grootte: 1 eenheid = 1 meter (1 kaartpunt = 0,13 m).
import * as THREE from './three.module.min.js';

export function create(G, host){
  const SC=0.13;
  const W=(x,y)=>[(x-850)*SC,(y-1000)*SC];       // plan -> world (m)
  const P=(X,Z)=>[X/SC+850,Z/SC+1000];            // world -> plan
  const busy=()=>!!document.getElementById('layer').firstElementChild;
  const sat=v=>v<0?0:v>1?1:v, lerp=(a,b,t)=>a+(b-a)*t;
  const ss=(a,b,v)=>{const t=sat((v-a)/(b-a));return t*t*(3-2*t)};
  const angD=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
  const rnd=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x)};
  const pick=(a,n)=>a[Math.floor(rnd(n)*a.length)%a.length];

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
  const scene=new THREE.Scene();scene.fog=new THREE.Fog(new THREE.Color('#cfe2ee'),90,700);
  const cam=new THREE.PerspectiveCamera(55,1,.05,2500);
  scene.add(new THREE.HemisphereLight('#ffffff','#6f8a52',1.9));
  const sun=new THREE.DirectionalLight('#fff0d8',2.8);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-24,right:24,top:24,bottom:-24,near:1,far:120});sun.shadow.bias=-0.0004;sun.shadow.normalBias=.03;
  scene.add(sun,sun.target);
  {const g=new THREE.SphereGeometry(1800,24,12);const col=[];const p=g.attributes.position;const top=new THREE.Color('#5fa6e6'),hor=new THREE.Color('#dcecf6');
   for(let i=0;i<p.count;i++){const c=hor.clone().lerp(top,sat(p.getY(i)/900));col.push(c.r,c.g,c.b)}
   g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
   scene.add(new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide,fog:false,depthWrite:false})))}

  /* ---------- procedural textures (stone, roof tiles, pavers, ...) ---------- */
  function ctex(size,draw,rep=true){const c=document.createElement('canvas');c.width=c.height=size;const g=c.getContext('2d');let s=1;const R=()=>{s=(s*16807)%2147483647;return s/2147483647};draw(g,size,R);
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;if(rep){t.wrapS=t.wrapT=THREE.RepeatWrapping}t.anisotropy=4;return t}
  const noise=(g,n,R,cols,a=.35,sz=3)=>{for(let i=0;i<n;i++){g.globalAlpha=a*R();g.fillStyle=cols[Math.floor(R()*cols.length)];const r=1+R()*sz;g.fillRect(R()*512,R()*512,r,r)}g.globalAlpha=1};
  const TX={
    stone:ctex(512,(g,S,R)=>{g.fillStyle='#a3967f';g.fillRect(0,0,S,S);const cols=['#cbbd9f','#b8a888','#d6c8aa','#a99a7e','#c2b090','#bfae8c','#d2c19c'];
      for(let y=0;y<S;y+=34+R()*8){let x=-R()*40;const h=30+R()*10;while(x<S){const w=36+R()*60;g.fillStyle=cols[Math.floor(R()*cols.length)];g.beginPath();const p=4;g.moveTo(x+p+R()*4,y+p);g.lineTo(x+w-p,y+p+R()*4);g.lineTo(x+w-p-R()*4,y+h-p);g.lineTo(x+p,y+h-p-R()*4);g.closePath();g.fill();x+=w}}
      noise(g,9000,R,['#000','#fff','#8a7a60'],.18)}),
    plaster:ctex(256,(g,S,R)=>{g.fillStyle='#e6d6b8';g.fillRect(0,0,S,S);noise(g,6000,R,['#cdb895','#f3e7d0','#d9c6a2'],.35,4)}),
    white:ctex(256,(g,S,R)=>{g.fillStyle='#f4f1ea';g.fillRect(0,0,S,S);noise(g,4000,R,['#e3ddd0','#ffffff'],.4,3)}),
    roof:ctex(256,(g,S,R)=>{g.fillStyle='#8f3f24';g.fillRect(0,0,S,S);const n=8,w=S/n;
      for(let r=0;r<10;r++)for(let i=0;i<n;i++){const y=r*S/10,x=i*w+(r%2?w/2:0);const gr=g.createLinearGradient(x,0,x+w,0);const b=['#c4643c','#b8583a','#cf7448','#b25234','#c96a40'][Math.floor(R()*5)];gr.addColorStop(0,'#7e3820');gr.addColorStop(.5,b);gr.addColorStop(1,'#7e3820');g.fillStyle=gr;g.fillRect(x%S,y,w-1,S/10+2)}
      noise(g,3000,R,['#000','#f0b080'],.15)}),
    pave:ctex(256,(g,S,R)=>{g.fillStyle='#a48c80';g.fillRect(0,0,S,S);const cols=['#c9a99a','#bfa093','#d3b6a6','#c4a596','#b99a8b'];
      for(let y=0;y<S;y+=16)for(let x=(y/16)%2?-16:0;x<S;x+=32){g.fillStyle=cols[Math.floor(R()*5)];g.fillRect(x+1,y+1,30,14)}noise(g,3000,R,['#000','#fff'],.12)}),
    deck:ctex(256,(g,S,R)=>{g.fillStyle='#d6c7aa';g.fillRect(0,0,S,S);for(let y=0;y<S;y+=64)for(let x=0;x<S;x+=64){g.fillStyle=['#eadfc8','#e6d9bf','#efe4ce'][Math.floor(R()*3)];g.fillRect(x+1,y+1,62,62)}noise(g,3000,R,['#c9b99a','#fff'],.25)}),
    wood:ctex(256,(g,S,R)=>{for(let y=0;y<S;y+=32){g.fillStyle=['#a8763f','#9a6b3f','#b07d45'][Math.floor(R()*3)];g.fillRect(0,y,S,31);g.fillStyle='#6e4a2a';g.fillRect(0,y+31,S,1)}noise(g,4000,R,['#6e4a2a','#c99a5c'],.25,2)}),
    siding:ctex(256,(g,S,R)=>{g.fillStyle='#ecebe6';g.fillRect(0,0,S,S);for(let y=0;y<S;y+=16){g.fillStyle='#d4d2ca';g.fillRect(0,y+14,S,2)}noise(g,2000,R,['#ffffff','#d8d6cf'],.3)}),
    gravel:ctex(256,(g,S,R)=>{g.fillStyle='#d8cbb0';g.fillRect(0,0,S,S);noise(g,9000,R,['#b8a888','#f2e9d8','#9c8f78','#e2d6bd'],.8,3)}),
    asphalt:ctex(256,(g,S,R)=>{g.fillStyle='#5d6168';g.fillRect(0,0,S,S);noise(g,9000,R,['#4a4d53','#777b82','#3f4247'],.6,2)}),
    sand:ctex(256,(g,S,R)=>{g.fillStyle='#d9c38f';g.fillRect(0,0,S,S);noise(g,9000,R,['#c4ad78','#ecd9a8','#b39b66'],.6,2)}),
    hedge:ctex(256,(g,S,R)=>{g.fillStyle='#35652a';g.fillRect(0,0,S,S);noise(g,6000,R,['#4a8236','#2a5221','#5d9a40'],.8,6)}),
    court:ctex(256,(g,S,R)=>{g.fillStyle='#7f8791';g.fillRect(0,0,S,S);noise(g,6000,R,['#6f7680','#8f97a1'],.5,2)}),
  };
  const TM={};const tmat=(k)=>TM[k]||(TM[k]=new THREE.MeshLambertMaterial({map:TX[k]}));
  const TILE={stone:2.4,plaster:2,white:2,roof:1.6,pave:1.6,deck:2,wood:1.2,siding:1.2,gravel:2,asphalt:3,sand:2,hedge:1.5,court:3};
  function tbox(w,h,d,key){const g=new THREE.BoxGeometry(w,h,d),uv=g.attributes.uv,t=TILE[key]||1;
    const dims=[[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]];for(let f=0;f<6;f++)for(let i=0;i<4;i++){const k=f*4+i;uv.setXY(k,uv.getX(k)*dims[f][0]/t,uv.getY(k)*dims[f][1]/t)}return g}

  /* ---------- helpers ---------- */
  const mats={};const M=c=>mats[c]||(mats[c]=new THREE.MeshLambertMaterial({color:c}));
  const add=(o,parent=scene)=>{parent.add(o);return o};
  function mesh(geo,c,x=0,y=0,z=0){const m=new THREE.Mesh(geo,typeof c==='string'?M(c):c);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;return m}
  const boxG=(w,h,d)=>new THREE.BoxGeometry(w,h,d);
  const UB=new THREE.BoxGeometry(1,1,1).translate(0,.5,0),UCy=new THREE.CylinderGeometry(1,1,1,10).translate(0,.5,0),UCo=new THREE.ConeGeometry(1,1,10).translate(0,.5,0),
        USp=new THREE.IcosahedronGeometry(1,1),USp0=new THREE.IcosahedronGeometry(1,0),
        TTrunk=new THREE.CylinderGeometry(.75,1,1,7).translate(0,.5,0),TBall=new THREE.IcosahedronGeometry(1,1),TBallLo=new THREE.IcosahedronGeometry(1,0),TCone=new THREE.ConeGeometry(1,1,8).translate(0,.5,0),TPara=new THREE.ConeGeometry(1,1,10).translate(0,.5,0),
        UPost=new THREE.CylinderGeometry(1,1,1,6).translate(0,.5,0);
  const IG=new Map(),IM=new THREE.MeshLambertMaterial({color:'#ffffff'}),dummy=new THREE.Object3D(),tmpC=new THREE.Color();
  function inst(g,c,x,y,z,sx=1,sy=1,sz=1,ry=0,rx=0,rz=0){let e=IG.get(g);if(!e)IG.set(g,e=[]);e.push([x,y,z,sx,sy,sz,ry,rx,rz,c])}
  const camBlock=[];
  function flushInst(){for(const [g,a] of IG){const m=new THREE.InstancedMesh(g,IM,a.length);
    a.forEach((v,i)=>{dummy.position.set(v[0],v[1],v[2]);dummy.scale.set(v[3],v[4],v[5]);dummy.rotation.set(v[7],v[6],v[8]);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);m.setColorAt(i,tmpC.set(v[9]))});
    m.castShadow=m.receiveShadow=true;m.computeBoundingSphere();add(m);if(g===TTrunk||g===TBall||g===TCone||g===TPara)camBlock.push(m)}IG.clear()}
  const VCM=new THREE.MeshLambertMaterial({vertexColors:true});
  function mergeGeos(list,attrs){let n=0;list.forEach(g=>n+=g.attributes.position.count);const bg=new THREE.BufferGeometry();
    attrs.forEach(([a,s])=>{const arr=new Float32Array(n*s);let o=0;list.forEach(g=>{arr.set(g.attributes[a].array,o);o+=g.attributes[a].count*s});bg.setAttribute(a,new THREE.BufferAttribute(arr,s))});
    list.forEach(g=>g.dispose());bg.computeBoundingSphere();return bg}
  function bake(group){group.updateMatrixWorld(true);const plain=[],tex=new Map();
    group.traverse(o=>{if(!o.isMesh||o.isInstancedMesh)return;const mat=o.material;if(Array.isArray(mat)||mat.transparent)return;
      const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(o.matrixWorld);
      if(mat.map){if(!g.attributes.uv)return;if(!tex.has(mat))tex.set(mat,[]);tex.get(mat).push(g)}
      else if(mat.vertexColors){if(g.attributes.color)plain.push(g)}
      else{const c=mat.color,n=g.attributes.position.count,col=new Float32Array(n*3);for(let i=0;i<n;i++){col[i*3]=c.r;col[i*3+1]=c.g;col[i*3+2]=c.b}g.setAttribute('color',new THREE.BufferAttribute(col,3));plain.push(g)}});
    const out=new THREE.Group();
    const mk=(g,m)=>{const x=new THREE.Mesh(g,m);x.castShadow=x.receiveShadow=true;out.add(x)};
    const keep=(gs,ks)=>gs.forEach(g=>{for(const k of Object.keys(g.attributes))if(!ks.includes(k))g.deleteAttribute(k)});
    if(plain.length){keep(plain,['position','normal','color']);mk(mergeGeos(plain,[['position',3],['normal',3],['color',3]]),VCM)}
    for(const [m,gs] of tex){keep(gs,['position','normal','uv']);mk(mergeGeos(gs,[['position',3],['normal',3],['uv',2]]),m)}
    return out}
  function sprite(draw,w,h,sw,sh){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthWrite:false}));s.scale.set(sw,sh,1);return s}
  function rr(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()}
  const FONT='Fredoka, Nunito, system-ui, sans-serif';
  const label=(text,bg='rgba(27,36,64,.88)',fg='#fff',s=1)=>sprite((g,w,h)=>{g.font=`600 56px ${FONT}`;const tw=Math.min(w-20,g.measureText(text).width+60);rr(g,(w-tw)/2,14,tw,h-28,(h-28)/2);g.fillStyle=bg;g.fill();g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';g.fillText(text,w/2,h/2+3)},640,128,2.3*s,.46*s);
  const ST=new THREE.Group();
  const sm=(geo,c,x,y,z,ry=0)=>{const m=mesh(geo,c,x,y,z);m.rotation.y=ry;ST.add(m);return m};

  /* ---------- the land ---------- */
  const poly=(pts,y)=>{if(y<=pts[0][1])return pts[0][0];for(let i=1;i<pts.length;i++){const [x1,y1]=pts[i-1],[x2,y2]=pts[i];if(y<=y2)return x1+(x2-x1)*(y-y1)/(y2-y1)}return pts[pts.length-1][0]};
  const EB=[[760,-1500],[680,-300],[655,80],[600,420],[560,720],[505,1000],[470,1200],[380,1450],[330,1700],[320,1910],[300,2400],[280,3600]];
  const WB=[[560,-1500],[500,-300],[505,80],[450,420],[390,720],[340,960],[300,1150],[140,1380],[60,1700],[40,2400],[0,3600]];
  const RAILP=[[1000,-1500],[1040,-300],[1090,80],[1255,380],[1300,560],[1310,900],[1270,1200],[1240,1600],[1225,1910],[1215,2400],[1210,3600]];
  const ROADP=[[1060,-1500],[1110,-300]];{for(let i=0;i<=20;i++){const t=i/20,u=1-t;ROADP.push([u*u*1170+2*u*t*1330+t*t*1420,u*u*80+2*u*t*330+t*t*640])}
    for(let i=1;i<=20;i++){const t=i/20,u=1-t;ROADP.push([u*u*1420+2*u*t*1500+t*t*1500,u*u*640+2*u*t*900+t*t*1910])}ROADP.push([1500,2400],[1500,3600])}
  const xE=y=>poly(EB,y),xW=y=>poly(WB,y),railX=y=>poly(RAILP,y),roadX=y=>poly(ROADP,y);
  const EMB=y=>y<1380?738:y>1480?792:738+(y-1380)*.54;
  const riverD=(x,y)=>x-xE(y);
  const CANAL=[565,545,1270,395];
  const segD=(x,y,[ax,ay,bx,by])=>{const dx=bx-ax,dy=by-ay,t=sat(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy));return Math.hypot(x-ax-dx*t,y-ay-dy*t)};
  const GAPS=[508];
  {const N=G.NODES;for(const [a,b] of G.EDGES){const [x1,y1]=N[a],[x2,y2]=N[b];let prev=null;
    for(let i=0;i<=40;i++){const x=x1+(x2-x1)*i/40,y=y1+(y2-y1)*i/40,s=Math.sign(x-EMB(y));if(prev!==null&&s!==prev)GAPS.push(y);prev=s}}}
  const gapP=y=>{let g=0;for(const c of GAPS)g=Math.max(g,ss(50,24,Math.abs(y-c)));return g};
  function hRaw(x,y){
    const xe=xE(y),xw=xW(y);
    if(x>xw&&x<xe){const dd=Math.min(x-xw,xe-x);return -.5-1.1*ss(0,50,dd)}
    if(x<=xw){const d=xw-x;return lerp(-.5,.8,ss(0,20,d))+48*ss(60,950,d)}
    const d=x-xe;let h=lerp(-.5,.6+2*ss(0,240,d),ss(0,18,d));
    const e=EMB(y),rx=railX(y),w=lerp(5,46,gapP(y));
    h=lerp(h,4.6+4.4*sat((x-e)/Math.max(120,rx-e)),ss(e-w,e,x));
    h=lerp(h,9.6,ss(rx-4,rx+30,x));
    const rd=roadX(y);h+=55*ss(rd+50,rd+950,x);
    return h}
  const ZONES=[[1085,705,1310,890],[1040,918,1298,1042],[1115,500,1275,700],[1090,505,1130,655],[1160,420,1280,520],[996,815,1056,877],[948,1462,1016,1516],[595,625,720,855],[608,1085,692,1237],[1320,1200,1430,1360]];
  ZONES.forEach(z=>z.h=hRaw((z[0]+z[2])/2,(z[1]+z[3])/2));
  function hP(x,y){let h=hRaw(x,y);
    for(const z of ZONES){const dx=Math.max(z[0]-x,0,x-z[2]),dy=Math.max(z[1]-y,0,y-z[3]);if(dx<24&&dy<24){const d=Math.hypot(dx,dy);if(d<24)h=lerp(h,z.h,ss(24,0,d))}}
    const dc=segD(x,y,CANAL);if(dc<16)h-=.9*ss(16,3,dc);
    return h}
  const ZH=i=>ZONES[i].h;
  const POOLZ=ZH(0),PR=[1132,718,1224,834],WATER_P=POOLZ-.12,WATER_R=0;
  const inRect=(r,x,y,m=0)=>x>r[0]-m&&x<r[2]+m&&y>r[1]-m&&y<r[3]+m;
  const PADS=G.PITCHES.map(([n,x,y])=>({n,x,y,top:hP(x,y)+.25}));
  function gh(X,Z){const [x,y]=P(X,Z);let h=hP(x,y);for(const p of PADS)if(Math.abs(x-p.x)<33&&Math.abs(y-p.y)<38){h=Math.max(h,p.top);break}return h}
  function occH(X,Z){const [x,y]=P(X,Z);let h=gh(X,Z);const e=EMB(y);if(Math.abs(x-e+3)<7&&gapP(y)<=.15)h=Math.max(h,hRaw(e+6,y)+.2);return h}
  const at=(x,y)=>{const [X,Z]=W(x,y);return [X,hP(x,y),Z]};

  const axis=(lo,a,b,hi,f,c)=>{const r=[];for(let v=lo;v<a;v+=c)r.push(v);for(let v=a;v<b;v+=f)r.push(v);for(let v=b;v<=hi;v+=c)r.push(v);return r};
  const AX=axis(-1500,140,1560,3200,8,80),AY=axis(-1500,80,1910,3600,8,80);
  const detail=ctex(256,(g,S,R)=>{g.fillStyle='#9e9e9e';g.fillRect(0,0,S,S);for(let i=0;i<14000;i++){const v=110+Math.floor(R()*120);g.fillStyle=`rgb(${v},${v},${v})`;g.globalAlpha=.5;g.fillRect(R()*S,R()*S,1+R()*2,2+R()*4)}g.globalAlpha=1});
  detail.colorSpace=THREE.NoColorSpace;
  const groundMat=new THREE.MeshLambertMaterial({color:'#9cc46c',vertexColors:true});
  groundMat.onBeforeCompile=sh=>{sh.uniforms.detailMap={value:detail};sh.fragmentShader='uniform sampler2D detailMap;\n'+sh.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n#ifdef USE_MAP\n diffuseColor.rgb*=texture2D(detailMap,vMapUv*vec2(92.,119.)).rgb*1.62;\n#endif')};
  const ground=(()=>{const nx=AX.length,ny=AY.length,pos=new Float32Array(nx*ny*3),uv=new Float32Array(nx*ny*2),col=new Float32Array(nx*ny*3),idx=[];
    let k=0;for(let j=0;j<ny;j++)for(let i=0;i<nx;i++,k++){const x=AX[i],y=AY[j],[X,Z]=W(x,y),h=hP(x,y);pos.set([X,h,Z],k*3);uv.set([sat((x-140)/1420),1-sat((y-80)/1830)],k*2);
      const out=x<140||x>1560||y<80||y>1910,c=out?Math.max(.5,.85-h*.006):1;col.set([c,c,c],k*3)}
    for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){const a=j*nx+i,b=a+1,c=a+nx,d=c+1;idx.push(a,c,b,b,c,d)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setAttribute('color',new THREE.BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();
    const m=new THREE.Mesh(g,groundMat);m.receiveShadow=true;return add(m)})();
  async function paintGround(){
    let svg=G.campMap('ground');svg=svg.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="2640" ');
    const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));
    try{
      const img=new Image();await new Promise((ok,no)=>{img.onload=ok;img.onerror=no;img.src=url});
      const c=document.createElement('canvas');c.width=2048;c.height=2640;const g=c.getContext('2d');g.filter='saturate(.8) brightness(.9)';g.drawImage(img,0,0,2048,2640);g.filter='none';
      g.fillStyle='#577f3a';g.fillRect(0,0,3,2640);
      const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
      if(groundMat.map)groundMat.map.dispose();groundMat.map=t;groundMat.color.set('#ffffff');groundMat.needsUpdate=true;
    }catch(e){}
    URL.revokeObjectURL(url);
  }

  /* ---------- water ---------- */
  {const pts=[...EB,...WB.slice().reverse()].map(([x,y])=>{const [X,Z]=W(x,y);return new THREE.Vector2(X,-Z)});
   const w=new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts)),new THREE.MeshLambertMaterial({color:'#4f93a6',transparent:true,opacity:.8}));w.rotation.x=-Math.PI/2;w.position.y=WATER_R;add(w)}
  {const n=60,pos=[],idx=[];const [ax,ay,bx,by]=CANAL;const L=Math.hypot(bx-ax,by-ay),nx=-(by-ay)/L*8,ny=(bx-ax)/L*8;
   for(let i=0;i<=n;i++){const x=ax+(bx-ax)*i/n,y=ay+(by-ay)*i/n,h=hP(x,y)+.5;[[x+nx,y+ny],[x-nx,y-ny]].forEach(([u,v])=>{const [X,Z]=W(u,v);pos.push(X,h,Z)});if(i<n)idx.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2)}
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
   add(new THREE.Mesh(g,new THREE.MeshLambertMaterial({color:'#5aa8c2',transparent:true,opacity:.85,side:THREE.DoubleSide})))}
  {const [X,h,Z]=at(840,470);sm(tbox(2.2,.15,3.4,'wood'),tmat('wood'),X,h+.35,Z);[-1.05,1.05].forEach(dx=>sm(boxG(.08,1,3.4),'#7a5230',X+dx,h+.8,Z))}
  [[470,1095,1.6],[455,1135,1],[520,880,1.2],[430,1300,1.3],[395,1460,1],[540,700,.9],[300,1680,1.2],[480,1010,.8],[505,950,.7],[440,1240,.9]].forEach(([x,y,s])=>{const [X,Z]=W(x,y);inst(USp0,'#a9a59a',X,-.35,Z,1.1*s,.55*s,1.1*s,rnd(x)*3)});
  const ducks=[];[[540,620],[420,1500],[380,1650]].forEach(([x,y],i)=>{const d=new THREE.Group();d.add(mesh(new THREE.SphereGeometry(.14,10,8),'#f4f4f0',0,.06,0),mesh(new THREE.SphereGeometry(.07,10,8),'#2f6d32',0,.2,.11),mesh(boxG(.04,.02,.07),'#e0a000',0,.19,.19));d.children[0].scale.set(1,.7,1.4);const [X,Z]=W(x,y);d.position.set(X,WATER_R,Z);d.userData={x:X,z:Z,p:i*2};ducks.push(add(d))});
  {const y=20,[x1,,Z]=at(380,y),[x2]=at(760,y),top=16,L=x2-x1,cx=(x1+x2)/2;
   sm(tbox(L+6,1.4,6,'stone'),tmat('stone'),cx,top,Z);[-2.9,2.9].forEach(o=>sm(tbox(L+6,.9,.4,'stone'),tmat('stone'),cx,top+1.1,Z+o));
   const a=new THREE.Mesh(new THREE.TorusGeometry(16,2.2,8,24,Math.PI),tmat('stone'));a.position.set(cx-1,top-16+.4,Z);a.scale.set(1.05,1,2.6);ST.add(a);
   [cx-18,cx+16].forEach(x=>sm(tbox(5,top+3,6,'stone'),tmat('stone'),x,(top-3)/2,Z))}

  /* ---------- road, railway, entrance ---------- */
  function ribbon(pts,w,y,mat,tile=3){const pos=[],uv=[],idx=[];let k=0,len=0;
    for(let i=0;i<pts.length;i++){const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)],dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)||1,nx=-dy/L*w/2,ny=dx/L*w/2;const [x,yy]=pts[i];
      if(i)len+=Math.hypot(x-pts[i-1][0],yy-pts[i-1][1])*SC;
      [[x+nx,yy+ny,0],[x-nx,yy-ny,1]].forEach(([u,v,s])=>{const [X,Z]=W(u,v);pos.push(X,hP(x,yy)+y,Z);uv.push(s*w*SC/tile,len/tile)});if(i<pts.length-1)idx.push(k,k+1,k+2,k+1,k+3,k+2);k+=2}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();const m=new THREE.Mesh(g,mat);m.receiveShadow=true;return add(m)}
  const dense=(pts,d)=>{const r=[];for(let i=1;i<pts.length;i++){const [x1,y1]=pts[i-1],[x2,y2]=pts[i],n=Math.max(1,Math.ceil(Math.hypot(x2-x1,y2-y1)/d));for(let k=0;k<n;k++)r.push([x1+(x2-x1)*k/n,y1+(y2-y1)*k/n])}r.push(pts[pts.length-1]);return r};
  const RD=dense(ROADP,20),RL=dense(RAILP,20);
  ribbon(RD,52,.06,tmat('asphalt'));ribbon(RD,64,.03,M('#a59c88'));ribbon(RL,34,.08,tmat('gravel'));
  for(let i=0;i<RD.length-1;i++){const [x1,y1]=RD[i],[x2,y2]=RD[i+1],[X,Z]=W((x1+x2)/2,(y1+y2)/2),r=Math.atan2(x2-x1,y2-y1);if(i%2)inst(UB,'#f2f2f2',X,hP(x1,y1)+.07,Z,.12,.02,2.6,r);
    [-24,24].forEach(o=>{const [ex,ez]=W((x1+x2)/2+Math.cos(r)*o,(y1+y2)/2-Math.sin(r)*o);inst(UB,'#f2f2f2',ex,hP(x1,y1)+.07,ez,.12,.02,2.6,r)})}
  const RAIL=RL.map(([x,y])=>{const [X,Z]=W(x,y);return [X,Z,hP(x,y)+.2]});
  const railLen=[0];for(let i=1;i<RAIL.length;i++)railLen.push(railLen[i-1]+Math.hypot(RAIL[i][0]-RAIL[i-1][0],RAIL[i][1]-RAIL[i-1][1]));
  const LEN=railLen[railLen.length-1];
  const railAt=s=>{s=Math.max(0,Math.min(LEN,s));let i=1;while(i<RAIL.length-1&&railLen[i]<s)i++;const a=RAIL[i-1],b=RAIL[i],t=(s-railLen[i-1])/(railLen[i]-railLen[i-1]||1);return[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,Math.atan2(b[0]-a[0],b[1]-a[1]),a[2]+(b[2]-a[2])*t]};
  for(let s=0;s<LEN;s+=.65){const [x,z,r,y]=railAt(s);inst(UB,'#5e4630',x,y-.1,z,1.9,.14,.22,r);[-.5,.5].forEach(o=>inst(UB,'#62656d',x+Math.cos(r)*o,y+.04,z-Math.sin(r)*o,.07,.12,.7,r))}
  {const pts=dense([[1090,120],[1255,400],[1290,560],[1290,900]],12).concat(dense([[1290,1010],[1250,1200],[1222,1600],[1205,1890]],12));
   for(let i=0;i<pts.length-1;i++){const [x1,y1]=pts[i],[x2,y2]=pts[i+1];if(Math.abs(y1-955)<60||Math.abs(y2-y1)>40)continue;const [X1,h1,Z1]=at(x1,y1),[X2,,Z2]=at(x2,y2),L=Math.hypot(X2-X1,Z2-Z1),r=Math.atan2(X2-X1,Z2-Z1);
     inst(UPost,'#7a8a7a',X1,h1,Z1,.03,1.6,.03);inst(UB,'#7a8a7a',(X1+X2)/2,h1+1.55,(Z1+Z2)/2,.03,.03,L,r);inst(UB,'#8fa08f',(X1+X2)/2,h1+.8,(Z1+Z2)/2,.02,.02,L,r)}}
  const DRIVE=[[roadX(955),955],[1300,955]];ribbon(dense(DRIVE,15),50,.08,tmat('asphalt'));ribbon(dense([[1380,960],[1378,1200]],15),36,.08,tmat('asphalt'));
  {const [X,h,Z]=at(1375,1280);sm(tbox(14.3,.06,20.8,'asphalt'),tmat('asphalt'),X,h+.03,Z);for(let i=0;i<7;i++){sm(boxG(5,.01,.1),'#f2f2f2',X-4.2,h+.07,Z-9+i*3);sm(boxG(5,.01,.1),'#f2f2f2',X+4.2,h+.07,Z-9+i*3)}}
  {const [X,h,Z]=at(1325,918);sm(new THREE.CylinderGeometry(.05,.05,2.6,8),'#f2f2f2',X,h+1.3,Z);[.7,-.7].forEach(r=>{const b=sm(boxG(1.1,.16,.04),'#e2231a',X,h+2.3,Z);b.rotation.z=r})}
  const barrier=new THREE.Group();{const [X,h,Z]=at(1352,932);barrier.position.set(X,h,Z);barrier.add(mesh(boxG(.35,1,.35),'#f2f2f2',0,.5,0));
    const arm=new THREE.Group();arm.position.set(0,.85,0);for(let i=0;i<8;i++)arm.add(mesh(boxG(.08,.08,.5),i%2?'#ffffff':'#e2231a',0,0,.3+i*.5));barrier.userData.arm=arm;barrier.add(arm);add(barrier)}
  {const [X,h,Z]=at(1345,885),t=ctex(256,(g,S)=>{g.fillStyle='#d8261c';g.fillRect(0,0,S,S);g.fillStyle='#fff';g.font=`700 40px ${FONT}`;g.textAlign='center';g.fillText('LE CASTELET',128,110);g.font=`600 30px ${FONT}`;g.fillText('BAR · ACCUEIL',128,165)},false);
   const fm=new THREE.MeshLambertMaterial({map:t}),b=new THREE.Mesh(boxG(4.6,1.6,.12),[M('#b81f17'),M('#b81f17'),M('#b81f17'),M('#b81f17'),fm,fm]);b.position.set(X,h+4.6,Z);b.rotation.y=-.9;b.castShadow=true;add(b);
   [-1.9,1.9].forEach(o=>sm(new THREE.CylinderGeometry(.07,.07,5.4,8),'#cfcfcf',X+Math.cos(-.9)*o,h+2.7,Z-Math.sin(-.9)*o))}

  /* ---------- trees ---------- */
  const LEAF=['#4f8a35','#5a9a3c','#43782e','#6aa844'];
  function tree(x,y,s=1,kind='round'){const [X,Z]=W(x,y),h=hP(x,y);if(h<-.3)return;const r=rnd(x*3.1+y);
    if(kind==='cone'){inst(TTrunk,'#6e4a2a',X,h,Z,.25*s,2*s,.25*s);inst(TCone,'#2f5f26',X,h+1.6*s,Z,2.6*s,8*s,2.6*s)}
    else if(kind==='cypress'){inst(TTrunk,'#6e4a2a',X,h,Z,.18*s,1*s,.18*s);inst(TBall,'#2f5a24',X,h+4.2*s,Z,.85*s,4*s,.85*s)}
    else if(kind==='plane'){inst(TTrunk,'#b7ab8a',X,h,Z,.3*s,3.4*s,.3*s);[[0,0,4.2,1.5],[1.8,.6,2.6,1.2],[-1.7,-.8,2.6,1.1],[.5,-1.9,2.4,1.1],[-.6,1.9,2.4,1.1]].forEach(([dx,dz,rad,hh],i)=>inst(TBall,LEAF[(i+Math.floor(r*4))%4],X+dx*s,h+(4.6+i*.15)*s,Z+dz*s,rad*s,hh*s,rad*s,r*6+i))}
    else if(kind==='palm'){inst(TTrunk,'#8b6a43',X,h,Z,.2*s,4.6*s,.2*s);for(let i=0;i<7;i++){const a=i/7*Math.PI*2;inst(UB,'#3f8f3a',X+Math.sin(a)*1.1*s,h+4.5*s,Z+Math.cos(a)*1.1*s,.4*s,.05*s,2.4*s,a,-.45)}}
    else if(kind==='bush'){inst(TBall,'#3f7d2c',X,h+.6*s,Z,1*s,.8*s,1*s,r*4);for(let i=0;i<6;i++)inst(USp0,pick(['#ff5fa2','#e2231a','#ffffff','#f07aa8'],x+i),X+(rnd(i+x)-.5)*1.4*s,h+(.9+rnd(i+y)*.4)*s,Z+(rnd(i*3+y)-.5)*1.4*s,.12,.12,.12)}
    else{const H=(.85+r*.4)*s,far=y<60||y>1930||x<xW(y)-20||x>roadX(y)+40,TB=far?TBallLo:TBall;inst(TTrunk,'#6e4a2a',X,h,Z,.28*H,3.2*H,.28*H);inst(TB,LEAF[Math.floor(r*3)],X,h+5.6*H,Z,3.2*H,3.4*H,3.2*H,r*4);if(!far)inst(TBall,LEAF[(Math.floor(r*3)+1)%4],X+1.2*H,h+4.6*H,Z+.6*H,2.2*H,2.2*H,2.2*H)}}
  for(let i=0;i<460;i++){const y=-800+rnd(i)*3400,d=30+Math.pow(rnd(i+.5),1.4)*950,x=xW(y)-d;tree(x,y,1+rnd(i+2)*.5,rnd(i+7)<.35?'cone':'round')}
  for(let i=0;i<320;i++){const y=-800+rnd(i+40)*3400,x=roadX(y)+60+Math.pow(rnd(i+41),1.3)*950;tree(x,y,1+rnd(i+3)*.5,rnd(i+9)<.4?'cone':'round')}
  for(let i=0;i<70;i++){const y=-700+rnd(i+80)*760,x=xE(y)+30+rnd(i+81)*380;if(y<60)tree(x,y,1+rnd(i)*.3)}
  for(let i=0;i<50;i++){const y=1930+rnd(i+90)*600,x=xE(y)+30+rnd(i+91)*700;tree(x,y,1+rnd(i)*.3,i%3?'round':'cone')}
  for(let i=0;i<50;i++){const y=100+i*36,x=xE(y)+10+rnd(i+11)*35;tree(x,y,.9+rnd(i+9)*.3,i%6===0?'cone':'round')}
  [[600,900],[580,1300],[690,1320],[540,1560],[760,1560],[520,1700],[700,1880],[600,1000],[740,620],[560,1180],[520,1450],[650,560],[700,1000],[620,1600],[700,1500]].forEach(([x,y],i)=>tree(x,y,1,i%4===0?'cypress':'round'));
  [[1000,560],[900,560],[1280,700],[1020,1080],[1120,1220],[960,1140],[1110,1300],[960,1330],[1000,1600],[1150,1540],[900,1700],[1090,1790],[960,1880],[800,600],[880,250],[990,470],[1060,450],[800,1000],[805,1450],[920,1420]].forEach(([x,y],i)=>tree(x,y,.9+rnd(i)*.15,'plane'));
  for(let i=0;i<14;i++)tree(1270+rnd(i)*20,90+i*130,1,'cypress');

  /* ---------- embankment wall, terraced pitches, hedges, lamps ---------- */
  for(let y=110;y<1880;y+=10){if(gapP(y)>.15)continue;const [X,,Z]=at(EMB(y)-3,y),lo=hRaw(EMB(y)-50,y)-.4,hi=hRaw(EMB(y)+6,y)+.15;
    sm(tbox(.6,hi-lo,1.32,'stone'),tmat('stone'),X,(lo+hi)/2,Z);sm(boxG(.7,.12,1.32),'#cdbd9f',X,hi+.06,Z)}
  for(const p of PADS){const [X,Z]=W(p.x,p.y),lo=hP(p.x-33,p.y)-.4,H=p.top-lo;
    sm(tbox(8.6,H-.05,9.9,'stone'),tmat('stone'),X,lo+(H-.05)/2,Z);sm(boxG(8.5,.06,9.8),'#86b457',X,p.top-.03,Z);
    sm(tbox(7,1.3,.7,'hedge'),tmat('hedge'),X+.4,p.top+.65,Z-4.6);if(rnd(p.n)<.55)sm(tbox(.7,1.1,6,'hedge'),tmat('hedge'),X-3.9,p.top+.55,Z-.5);
    if(rnd(p.n*7)<.4){const [bx,bz]=W(p.x+30,p.y+34);inst(UPost,'#8a9099',bx,p.top,bz,.09,.9,.09);inst(UB,'#2f8f4f',bx,p.top+.85,bz,.2,.16,.2)}
    if(rnd(p.n*3.3)<.6&&!G.MH.includes(p.n)){const [tx,tz]=W(p.x-24+rnd(p.n)*48,p.y+30);tree(...P(tx,tz),.55+rnd(p.n)*.2,'round')}}
  function lamp(x,y,dbl){const [X,h,Z]=at(x,y);inst(UPost,'#1f2326',X,h,Z,.06,3.4,.06);inst(UPost,'#1f2326',X,h,Z,.13,.5,.13);
    (dbl?[-.35,.35]:[0]).forEach(o=>{if(dbl)inst(UB,'#1f2326',X+o/2,h+3.25,Z,.7,.05,.05);inst(UB,'#f7e8b5',X+o,h+3.35,Z,.24,.34,.24);inst(UCo,'#1f2326',X+o,h+3.68,Z,.2,.22,.2)})}
  {const N=G.NODES,meadow=new Set(['w1','jeux','m3','ms','fit','riv','m2','pump']);
   for(const [a,b] of G.EDGES){if(meadow.has(a)||meadow.has(b))continue;const [x1,y1]=N[a],[x2,y2]=N[b],L=Math.hypot(x2-x1,y2-y1);
     for(let s=40;s<L-20;s+=140){const t=s/L,x=x1+(x2-x1)*t+(y2-y1)/L*30,y=y1+(y2-y1)*t-(x2-x1)/L*30;if(inRect([1085,705,1310,890],x,y)||inRect([1040,918,1298,1042],x,y))continue;lamp(x,y)}}}
  [[650,930],[620,1300],[690,600],[640,1520]].forEach(([x,y],i)=>{const [X,h,Z]=at(x,y),r=i*.7;const t=new THREE.Group();t.position.set(X,h,Z);t.rotation.y=r;
    t.add(mesh(tbox(2,.06,.8,'wood'),tmat('wood'),0,.75,0));[-.65,.65].forEach(o=>t.add(mesh(tbox(2,.05,.3,'wood'),tmat('wood'),0,.45,o)));[-.8,.8].forEach(o=>t.add(mesh(boxG(.08,.75,1.5),'#6e4a2a',o,.37,0)));ST.add(t)});

  /* ---------- buildings, after the photos ---------- */
  const blocks=[];
  function hipRoof(w,d,h,o=.5){const W2=w/2+o,D2=d/2+o,ins=Math.min(W2,D2),R1=[-W2+ins,h,0],R2=[W2-ins,h,0];
    const A=[-W2,0,-D2],B=[W2,0,-D2],C=[W2,0,D2],Dd=[-W2,0,D2];const tris=[[Dd,C,R2],[Dd,R2,R1],[B,A,R1],[B,R1,R2],[C,B,R2],[A,Dd,R1]];
    const pos=[],uv=[];tris.forEach((t,i)=>t.forEach(v=>{pos.push(...v);const side=i>=4;uv.push((side?v[2]:v[0])/1.6,(side?v[0]:v[2])/1.6)}));
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g}
  function house(x1,y1,x2,y2,h,wallKey,opt={}){const [a,b]=W(x1,y1),[c,d]=W(x2,y2),w=c-a,dp=d-b,cx=(a+c)/2,cz=(b+d)/2,base=opt.base,g=new THREE.Group();g.position.set(cx,base,cz);
    g.add(mesh(tbox(w,h+1,dp,wallKey),tmat(wallKey),0,(h-1)/2,0));
    if(opt.flat){g.add(mesh(boxG(w+.3,.25,dp+.3),'#a0a5ab',0,h+.12,0))}
    else{const r=new THREE.Mesh(hipRoof(w,dp,opt.pitch||Math.min(w,dp)*.22,.55),tmat('roof'));r.position.y=h;r.castShadow=r.receiveShadow=true;g.add(r);g.add(mesh(boxG(w+1.1,.12,dp+1.1),'#efe7da',0,h-.02,0))}
    ST.add(g);blocks.push([x1-4,y1-4,x2+4,y2+4]);return {g,w,dp,cx,cz,base,h}}
  function win(b,side,t,y,ww=1,wh=1.3,shut='#7a9a8a',glass='#3d4f63'){const o={n:[t*b.w,-b.dp/2,0],s:[t*b.w,b.dp/2,0],w:[-b.w/2,t*b.dp,Math.PI/2],e:[b.w/2,t*b.dp,Math.PI/2]}[side];
    const k=new THREE.Group();k.position.set(o[0],y,o[1]);k.rotation.y=o[2];k.add(mesh(boxG(ww+.16,wh+.16,.08),'#f2efe8',0,0,0),mesh(boxG(ww,wh,.1),glass,0,0,0));
    if(shut)[-1,1].forEach(s=>k.add(mesh(boxG(ww/2,wh,.06),shut,s*(ww*.75+.1),0,0)));b.g.add(k)}
  const door=(b,side,t,col='#6b4a32',w=1,h=2.1)=>win(b,side,t,h/2,w,h,null,col);
  const recep=house(1040,925,1097,985,3,'white',{base:ZH(1)});[-.3,.25].forEach(t=>win(recep,'n',t,1.6,1.6,1.4,null,'#5a7690'));door(recep,'n',0,'#4f6f8f',1.2,2.2);[-.25,.25].forEach(t=>win(recep,'s',t,1.6,2.2,1.6,null,'#5a7690'));win(recep,'w',0,1.6,1.4,1.2,null,'#5a7690');
  const bar=house(1097,925,1190,985,3.2,'stone',{base:ZH(1)});win(bar,'n',-.3,1.7,1,1);win(bar,'n',.3,1.7,1,1);door(bar,'s',.3);win(bar,'s',-.15,1.7,1,1);
  {const B=bar,L=B.dp,c=new THREE.Group();c.position.set(B.w/2,0,0);c.rotation.y=Math.PI/2;B.g.add(c);
   c.add(mesh(boxG(5.2,1.9,.1),'#2b2622',0,1.95,.01),mesh(tbox(5.6,1.05,.45,'wood'),tmat('wood'),0,.53,1),mesh(boxG(5.9,.08,.65),'#d9c29a',0,1.09,1),mesh(boxG(5.4,.06,.35),'#7a5230',0,2.1,.25));
   for(let k=0;k<7;k++)c.add(mesh(boxG(.09,.25,.09),pick(['#2fa84f','#e2231a','#ffc83d','#f2f2f2','#7a3f1f'],k),-1.8+k*.55,2.26,.25));
   c.add(mesh(boxG(.5,.45,.4),'#e8e8e8',-1.9,1.35,1),mesh(boxG(.42,.05,.32),'#ff9ec4',-1.9,1.6,1),mesh(boxG(.7,.35,.35),'#3d4f63',1.6,1.3,1));
   const porch=new THREE.Mesh(tbox(L+.6,.12,3.6,'roof'),tmat('roof'));porch.position.set(0,3.05,1.7);porch.rotation.x=.2;porch.castShadow=true;c.add(porch);
   [-L/2+.4,-2.6,2.6,L/2-.4].forEach(x=>c.add(mesh(tbox(.18,2.75,.18,'wood'),tmat('wood'),x,1.37,3.3)));c.add(mesh(tbox(L,.2,.2,'wood'),tmat('wood'),0,2.72,3.3));
   [[-3.4,'#ffc83d'],[3.4,'#e2231a']].forEach(([x,cc])=>c.add(mesh(boxG(.6,.85,.03),cc,x,1.4,.03)));
   const menu=ctex(256,(g,S2)=>{g.fillStyle='#1d2a22';g.fillRect(0,0,S2,S2);g.fillStyle='#fff';g.font=`700 34px ${FONT}`;g.textAlign='center';g.fillText('GLACES',128,50);g.font=`500 24px ${FONT}`;['fraise · vanille','chocolat · citron','crêpes · frites','pain : avant 20h'].forEach((t,k)=>g.fillText(t,128,100+k*40))},false);
   const mb=new THREE.Mesh(boxG(1.1,1.1,.05),[M('#5a3d22'),M('#5a3d22'),M('#5a3d22'),M('#5a3d22'),new THREE.MeshLambertMaterial({map:menu}),M('#5a3d22')]);mb.position.set(-3.4,2.45,.05);c.add(mb);
   [-2.2,2.2].forEach(x=>{c.add(mesh(boxG(.2,.35,.2),'#1f2326',x,2.55,.15));c.add(mesh(boxG(.14,.22,.14),'#f7e8b5',x,2.5,.2))});
   [-1.2,0,1.2].forEach(x=>{c.add(mesh(new THREE.CylinderGeometry(.2,.2,.06,12),'#c9302c',x,.78,1.55));c.add(mesh(new THREE.CylinderGeometry(.03,.03,.78,6),'#9aa0a8',x,.39,1.55))})}
  {const h=ZH(1);[[1097,985,1298,1042],[1192,918,1298,985]].forEach(([x1,y1,x2,y2])=>{const [a,b]=W(x1,y1),[c,d]=W(x2,y2);sm(tbox(c-a,.06,d-b,'pave'),tmat('pave'),(a+c)/2,h+.03,(b+d)/2)});
   [[1112,1026],[1162,1030],[1212,1026],[1262,1028],[1270,925],[1282,972]].forEach(([x,y])=>tree(x,y,.85,'plane'));
   const CC=['#e2231a','#ffc83d','#2463eb','#2fa84f','#ff7a29','#14b8a6'];
   [[1130,1008],[1175,1016],[1218,1006],[1250,1020],[1286,1006],[1236,986],[1268,985],[1252,935]].forEach(([x,y],i)=>{const [X,Z]=W(x,y);
     inst(UPost,'#d9d9d9',X,h,Z,.04,.72,.04);inst(UCy,'#e8e8e8',X,h+.72,Z,.4,.03,.4);inst(UCy,'#b0b0b0',X,h,Z,.25,.03,.25);
     for(let k=0;k<4;k++){const a=k*Math.PI/2+i,cx=X+Math.sin(a)*.65,cz=Z+Math.cos(a)*.65,c=CC[(i+k)%6];inst(UB,c,cx,h+.42,cz,.42,.04,.42,a);inst(UB,c,cx+Math.sin(a)*.2,h+.44,cz+Math.cos(a)*.2,.42,.45,.04,a);
       [[-.18,-.18],[.18,-.18],[-.18,.18],[.18,.18]].forEach(([dx,dz])=>inst(UPost,c,cx+dx,h,cz+dz,.02,.42,.02))}
     if(i%2){inst(UPost,'#cccccc',X,h+.72,Z,.025,1.9,.025);inst(TPara,'#d8261c',X,h+1.9,Z,1.5,.5,1.5)}else{inst(UPost,'#cccccc',X,h+.72,Z,.025,1.3,.025);inst(UCo,'#d8261c',X,h+1.3,Z,.18,1.2,.18)}});
   [[1100,1036],[1292,1036],[1200,930],[1295,925]].forEach(([x,y],i)=>{const [X,Z]=W(x,y);inst(UB,'#6b4a32',X,h,Z,.9,.4,.6);inst(UCy,'#8a5a32',X,h+.4,Z,.38,.55,.38);inst(TBall,'#3f7d2c',X,h+1.05,Z,.45,.3,.45);
     for(let k=0;k<5;k++)inst(USp0,pick(['#e2231a','#ff5fa2','#ffffff'],i*9+k),X+(rnd(k+i)-.5)*.6,h+1.2+rnd(k)*.15,Z+(rnd(k*2+i)-.5)*.6,.09,.09,.09)});
   [[1140,1041],[1240,1041],[1185,1041]].forEach(([x,y])=>{const [X,Z]=W(x,y);inst(USp0,'#b8b2a4',X+.8,h,Z,.8,.5,.6);tree(x,y,1.1,'bush')});
   [[1112,1040],[1290,990]].forEach(([x,y])=>lamp(x,y,true))}
  const sA=label('Bar · Accueil','#c4643c','#fff',1.4);{const [X,Z]=W(1115,955);sA.position.set(X,ZH(1)+5.6,Z);add(sA)}
  const club=house(1160,520,1275,700,6.4,'plaster',{base:ZH(2)});for(const t of [-.35,-.1,.15,.38]){win(club,'w',t,1.7);win(club,'w',t,4.6)}for(const t of [-.25,.25]){win(club,'s',t,1.7);win(club,'s',t,4.6)}door(club,'w',.03,'#6b4a32',1.3,2.3);
  const wing=house(1120,550,1160,612,3,'stone',{base:ZH(3)});win(wing,'w',-.2,1.6,.9,1.1);door(wing,'w',.25,'#a8432a');
  const annex=house(1165,425,1278,505,3,'plaster',{base:ZH(4)});win(annex,'w',0,1.6);win(annex,'s',-.3,1.6);win(annex,'s',.3,1.6);
  [[1108,527],[1108,632]].forEach(([x,y])=>{const [X,Z]=W(x,y),h=ZH(3);const t=new THREE.CylinderGeometry(2.6,2.75,9,16);const uv=t.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*16.3/2.4,uv.getY(i)*9/2.4);
    sm(t,tmat('stone'),X,h+4.4,Z);const rf=new THREE.ConeGeometry(3.2,3.4,16);const u2=rf.attributes.uv;for(let i=0;i<u2.count;i++)u2.setXY(i,u2.getX(i)*12,u2.getY(i)*2.4);sm(rf,tmat('roof'),X,h+10.6,Z);
    for(const a of [Math.PI,Math.PI*.6,Math.PI*1.4]){const k=sm(boxG(.7,1.1,.2),'#3d4f63',X+Math.sin(a)*2.62,h+5.5,Z+Math.cos(a)*2.62);k.rotation.y=a}blocks.push([x-24,y-24,x+24,y+24])});
  const sC=label('Mini-club Casteloun','#b5563a','#fff',1.4);{const [X,Z]=W(1150,590);sC.position.set(X,ZH(2)+9.5,Z);add(sC)}
  [[996,815,1056,877,5],[948,1462,1016,1516,6]].forEach(([x1,y1,x2,y2,zi])=>{const b=house(x1,y1,x2,y2,2.9,'white',{base:ZH(zi),flat:1});door(b,'n',-.2,'#5f86a8',1,2.1);door(b,'n',.25,'#5f86a8',1,2.1);[-.3,0,.3].forEach(t=>win(b,'e',t,2.3,.9,.4,null,'#9fb5c8'));
    b.g.add(mesh(boxG(b.w+.02,.25,b.dp+.02),'#f2c230',0,1.1,0))});
  [[1060,860,ZH(5)],[1022,1520,ZH(6)],[1300,940,ZH(1)]].forEach(([x,y,h])=>{const [X,Z]=W(x,y);['#2f8f4f','#ffc83d','#2a6fb0'].forEach((c,k)=>{inst(UB,c,X+k*.85,h,Z,.75,1.1,.7);inst(UB,'#2b2b2b',X+k*.85,h+1.1,Z,.78,.06,.73)})});
  [[1045,920],[1060,920],[1085,920]].forEach(([x,y],k)=>{const [X,Z]=W(x,y),h=ZH(1);inst(UCy,'#b8583a',X,h,Z,.3,.45,.3);inst(TBall,'#3f7d2c',X,h+.6,Z,.35,.3,.35);for(let i=0;i<4;i++)inst(USp0,pick(['#e2231a','#ff5fa2','#ffc83d'],k*4+i),X+(rnd(i+k)-.5)*.4,h+.8,Z+(rnd(i*3+k)-.5)*.4,.07,.07,.07)});
  {const s=label('Sanitaires','#5f86a8','#fff',1);const [X,Z]=W(1026,846);s.position.set(X,ZH(5)+3.8,Z);add(s)}

  /* ---------- swimming pool ---------- */
  {const h=POOLZ,[a,b]=W(PR[0],PR[1]),[c,d]=W(PR[2],PR[3]),w=c-a,dp=d-b,cx=(a+c)/2,cz=(b+d)/2,[fa,fb]=W(1086,706),[fc,fd]=W(1246,890);
   [[fa,fb,fc,b],[fa,d,fc,fd],[fa,b,a,d],[c,b,fc,d]].forEach(([x1,z1,x2,z2])=>sm(tbox(x2-x1,.1,z2-z1,'deck'),tmat('deck'),(x1+x2)/2,h+.05,(z1+z2)/2));
   [[w+.8,.4,cx,b-.2],[w+.8,.4,cx,d+.2],[.4,dp,a-.2,cz],[.4,dp,c+.2,cz]].forEach(([bw,bd,x,z])=>sm(boxG(bw,.14,bd),'#d9cdb5',x,h+.12,z));
   [[w,1.4,.1,cx,cz-dp/2],[w,1.4,.1,cx,cz+dp/2],[.1,1.4,dp,cx-w/2,cz],[.1,1.4,dp,cx+w/2,cz]].forEach(([bw,bh,bd,x,z])=>sm(boxG(bw,bh,bd),'#9fe0ee',x,h-.62,z));
   sm(boxG(w,.1,dp),'#7fd3e6',cx,h-1.35,cz);
   const water=new THREE.Mesh(new THREE.PlaneGeometry(w,dp),new THREE.MeshLambertMaterial({color:'#38bfe0',transparent:true,opacity:.62}));water.rotation.x=-Math.PI/2;water.position.set(cx,WATER_P,cz);add(water);
   {const [X,Z]=W(1150,PR[1]);[-.3,.3].forEach(o=>{const r=new THREE.Mesh(new THREE.TorusGeometry(.3,.025,6,12,Math.PI),M('#c9ccd6'));r.position.set(X+o,h+.1,Z+.12);r.rotation.y=Math.PI/2;ST.add(r);sm(boxG(.05,1.3,.05),'#c9ccd6',X+o,h-.5,Z+.4)})}
   {const [x1,z1]=W(1095,812),[x2,z2]=W(1135,878);const pw=new THREE.Mesh(new THREE.PlaneGeometry(x2-x1,z2-z1),new THREE.MeshLambertMaterial({color:'#8fe0f2',transparent:true,opacity:.85}));pw.rotation.x=-Math.PI/2;pw.position.set((x1+x2)/2,h+.12,(z1+z2)/2);add(pw);
    sm(boxG(x2-x1+.3,.2,z2-z1+.3),'#d9cdb5',(x1+x2)/2,h+.02,(z1+z2)/2);
    const [sx,,sz]=at(1112,826);sm(boxG(.8,1.3,.8),'#ffc83d',sx,h+.65,sz);const sl=sm(boxG(.6,.06,2.2),'#ff7a29',sx,h+.75,sz+1.3);sl.rotation.x=.5;
    const [mx,,mz]=at(1122,860);sm(new THREE.CylinderGeometry(.08,.1,1.3,8),'#2463eb',mx,h+.65,mz);sm(new THREE.SphereGeometry(.8,14,6,0,Math.PI*2,0,Math.PI/2),'#e2231a',mx,h+1.25,mz)}
   {const [X,Z]=W(1170,868);sm(new THREE.CylinderGeometry(2.4,2.4,.2,24),'#d9cdb5',X,h+.05,Z);const r=new THREE.Mesh(new THREE.CircleGeometry(2.1,24),new THREE.MeshLambertMaterial({color:'#8fe0f2',transparent:true,opacity:.85}));r.rotation.x=-Math.PI/2;r.position.set(X,h+.16,Z);add(r)}
   [[1103,735],[1103,790],[1205,862],[1238,846],[1150,882],[1235,725]].forEach(([x,y])=>{const [X,Z]=W(x,y);inst(UPost,'#8b6a43',X,h,Z,.05,2.6,.05);inst(TPara,'#c8a063',X,h+2.3,Z,1.6,.7,1.6)});
   [[1095,722],[1095,742],[1095,762],[1095,782],[1095,802],[1234,765],[1234,790],[1234,815]].forEach(([x,y],i)=>{const [X,Z]=W(x,y);const r=i<5?Math.PI/2:-Math.PI/2;
     if(i%3===1){const c='#ff4f9a';inst(UB,c,X,h+.35,Z,.6,.06,.55,r);inst(UB,c,X-Math.sin(r)*.3,h+.4,Z-Math.cos(r)*.3,.6,.7,.06,r)}
     else{inst(UB,'#f6f6f6',X,h+.28,Z,1.9,.08,.65,r);inst(UB,'#f6f6f6',X+Math.sin(r)*.75,h+.3,Z,.55,.06,.6,r,0,.6)}});
   [[1092,712],[1240,712],[1125,886],[1300,712]].forEach(([x,y])=>tree(x,y,1,'palm'));
   const F=[[1086,706],[1246,706],[1246,890],[1195,890]],F2=[[1165,890],[1086,890],[1086,706]];
   [F,F2].forEach(L=>{for(let i=1;i<L.length;i++){const [x1,y1]=L[i-1],[x2,y2]=L[i],[X1,Z1]=W(x1,y1),[X2,Z2]=W(x2,y2),len=Math.hypot(X2-X1,Z2-Z1),r=Math.atan2(X2-X1,Z2-Z1);
     inst(UB,'#ffffff',(X1+X2)/2,h+1.05,(Z1+Z2)/2,.05,.05,len,r);inst(UB,'#ffffff',(X1+X2)/2,h+.15,(Z1+Z2)/2,.04,.04,len,r);for(let s=0;s<=len;s+=.13)inst(UPost,'#ffffff',X1+(X2-X1)*s/len,h+.1,Z1+(Z2-Z1)*s/len,.012,1,.012)}});
   [[1172,896],[1188,896]].forEach(([x,y])=>{const [X,Z]=W(x,y);inst(UPost,'#c9ccd6',X,h,Z,.04,2.2,.04);inst(UB,'#c9ccd6',X,h+2.15,Z-.15,.12,.05,.35)});
   const sP=label('Piscine','#2463eb','#fff',1.2);sP.position.set(cx,h+4.5,cz);add(sP)}
  {const h=POOLZ,[a,b]=W(1250,760),[c,d]=W(1302,862);sm(tbox(c-a,.06,d-b,'sand'),tmat('sand'),(a+c)/2,h+.03,(b+d)/2);
   [[a,(b+d)/2,.15,d-b],[(a+c)/2,b,c-a,.15],[(a+c)/2,d,c-a,.15]].forEach(([x,z,w,dd])=>sm(boxG(w,.18,dd),'#8a6a42',x,h+.09,z));sm(tbox(.6,1.4,d-b,'stone'),tmat('stone'),c+.3,h+.7,(b+d)/2);
   [[1268,790],[1282,805],[1272,830],[1290,815],[1276,812]].forEach(([x,y],i)=>{const [X,Z]=W(x,y),r=i===3?.03:.04;inst(USp,i===3?'#e0a020':'#b9bdc6',X,h+.1,Z,r,r,r)})}

  /* ---------- playground, multisport, fitness, pumptrack ---------- */
  {const h=ZH(7),[a,b]=W(598,628),[c,d]=W(717,852);sm(tbox(c-a,.05,d-b,'gravel'),tmat('gravel'),(a+c)/2,h+.03,(b+d)/2);
   const tower=(x,y,roof)=>{const [X,Z]=W(x,y);[[-.7,-.7],[.7,-.7],[-.7,.7],[.7,.7]].forEach(([dx,dz])=>inst(UB,'#2463eb',X+dx,h,Z+dz,.1,2.6,.1));inst(UB,'#c58a3a',X,h+1.2,Z,1.5,.08,1.5);
     [[0,-.72],[0,.72]].forEach(([dx,dz])=>inst(UB,'#8fd14f',X+dx,h+1.3,Z+dz,1.4,.5,.04));inst(UCo,roof,X,h+2.55,Z,1.15,1,1.15,Math.PI/4)};
   tower(640,690,'#ff5fa2');tower(668,670,'#2a9dd8');{const [X,Z]=W(654,680);inst(UB,'#c58a3a',X,h+1.2,Z,1.6,.08,.6,.6)}
   {const [X,Z]=W(640,712);inst(UB,'#ffc83d',X,h+.6,Z+1.6,.5,.05,2.8,0,.42);[-.27,.27].forEach(o=>inst(UB,'#ffc83d',X+o,h+.65,Z+1.6,.04,.18,2.8,0,.42))}
   {const [X,Z]=W(700,722);for(let i=0;i<5;i++)inst(UPost,'#e2231a',X-.6+i*.3,h,Z,.04,.8+i*.25,.04)}
   {const [sx,sz]=W(650,800);[-1.6,1.6].forEach(dx=>{inst(UPost,'#2463eb',sx+dx,h,sz-.6,.06,2.4,.06,0,.24);inst(UPost,'#2463eb',sx+dx,h,sz+.6,.06,2.4,.06,0,-.24)});inst(UB,'#2463eb',sx,h+2.3,sz,3.3,.1,.1);
     [-.75,.75].forEach(dx=>{inst(UB,'#555555',sx+dx-.2,h+.5,sz,.015,1.8,.015);inst(UB,'#555555',sx+dx+.2,h+.5,sz,.015,1.8,.015);inst(UB,'#ff7a29',sx+dx,h+.45,sz,.48,.05,.2)})}
   {const [X,Z]=W(690,825);inst(UCy,'#e2231a',X,h+.2,Z,.8,.06,.8);for(let i=0;i<4;i++){const a2=i*Math.PI/2;inst(UPost,'#ffc83d',X+Math.sin(a2)*.55,h+.26,Z+Math.cos(a2)*.55,.03,.55,.03)}inst(UCy,'#ffc83d',X,h+.78,Z,.6,.04,.6);inst(UCy,'#aaaaaa',X,h,Z,.1,.22,.1)}
   [[612,840,'#8fd14f'],[625,760,'#ff7a29'],[705,650,'#ffc83d']].forEach(([x,y,c])=>{const [X,Z]=W(x,y);inst(UPost,'#666666',X,h,Z,.04,.35,.04);inst(USp,c,X,h+.5,Z,.18,.15,.32)});
   {const [X,hh,Z]=at(585,700);inst(UB,'#a8702f',X,hh,Z,1.2,1.5,.35);inst(UCo,'#8a5a2b',X,hh+1.5,Z,.95,.5,.5,Math.PI/4);for(let k=0;k<12;k++)inst(UB,pick(['#c9a46a','#8a5a2b','#d9c29a'],k),X-.45+(k%4)*.3,hh+.2+Math.floor(k/4)*.42,Z+.15,.24,.34,.1)}
   [[630,860],[700,860]].forEach(([x,y])=>{const [X,hh,Z]=at(x,y);inst(UB,'#6b4a32',X,hh+.4,Z,1.6,.06,.38);[-.6,.6].forEach(o=>inst(UB,'#444444',X+o,hh,Z,.06,.42,.38))})}
  {const h=ZH(8),[a,b]=W(610,1087),[c,d]=W(690,1235),w=c-a,dp=d-b,cx=(a+c)/2,cz=(b+d)/2;sm(tbox(w,.06,dp,'court'),tmat('court'),cx,h+.03,cz);
   [[cx,b+.5,w-1,.08],[cx,d-.5,w-1,.08],[cx,cz,w-1,.08],[a+.5,cz,.08,dp-1],[c-.5,cz,.08,dp-1]].forEach(([x,z,ww,dd])=>sm(boxG(ww,.01,dd),'#f2f2f2',x,h+.065,z));
   [[cx,b,w,.04],[cx,d,w,.04],[a,cz,.04,dp],[c,cz,.04,dp]].forEach(([x,z,ww,dd])=>{inst(UB,'#9aa4ad',x,h+1.05,z,ww,.04,dd);if(dd===.04)inst(UB,'#9aa4ad',x,h+4,z,ww,.05,dd)});
   for(let s=0;s<=1.001;s+=1/8){[[a+w*s,b],[a+w*s,d]].forEach(([x,z])=>inst(UPost,'#9aa4ad',x,h,z,.04,4,.04))}for(let s=1/10;s<1;s+=1/10){[[a,b+dp*s],[c,b+dp*s]].forEach(([x,z])=>inst(UPost,'#9aa4ad',x,h,z,.035,1.05,.035))}
   [b+.15,d-.15].forEach((z,i)=>{inst(UB,'#f2f2f2',cx-1.5,h,z,.08,2,.08);inst(UB,'#f2f2f2',cx+1.5,h,z,.08,2,.08);inst(UB,'#f2f2f2',cx,h+2,z,3.08,.08,.08);inst(UB,'#f2f2f2',cx,h+3,i?z-.25:z+.25,1.05,.75,.04);inst(UCy,'#ff7a29',cx,h+3.05,i?z-.6:z+.6,.23,.02,.23)})}
  [[580,1385],[615,1385],[570,1420],[640,1428],[590,1455],[625,1458]].forEach(([x,y],i)=>{const [X,h,Z]=at(x,y);inst(UCy,'#f4f4f0',X,h,Z,.65,.08,.65);inst(UPost,'#7c848c',X,h,Z,.06,1.5,.06);
    inst(UB,i%2?'#2fa84f':'#1b2440',X,h+.55,Z+.35,.45,.06,.4);inst(UB,'#7c848c',X,h+1.4,Z,.7,.05,.05);inst(UB,'#7c848c',X,h+.1,Z+.35,.05,.5,.05)});
  {const pts=[];for(let i=0;i<=72;i++){const a=i/72*Math.PI*2,ex=Math.cos(a)*62,ey=Math.sin(a)*26,r=38*Math.PI/180;pts.push([620+ex*Math.cos(r)-ey*Math.sin(r),1767+ex*Math.sin(r)+ey*Math.cos(r)])}
   for(let i=0;i<72;i++){const [x1,y1]=pts[i],[x2,y2]=pts[i+1],[X1,h1,Z1]=at(x1,y1),[X2,,Z2]=at(x2,y2),L=Math.hypot(X2-X1,Z2-Z1),hump=.12+.35*Math.max(0,Math.sin(i/72*Math.PI*12));
     inst(UB,'#cfd2d4',(X1+X2)/2,h1-.1,(Z1+Z2)/2,1.5,.1+hump,L+.05,Math.atan2(X2-X1,Z2-Z1))}}

  [[-480,-200,240,170],[-500,220,260,190],[-430,600,220,150],[520,-380,280,200],[560,120,260,180],[480,560,240,160],[0,-780,360,190],[80,820,360,180],[-260,-640,240,150],[300,-700,260,160]].forEach(([X,Z,r,h],i)=>{const m=new THREE.Mesh(new THREE.ConeGeometry(r,h,11,1),M(i%2?'#587f43':'#4d7638'));m.position.set(X,h/2-10,Z);m.scale.z=1.25;add(m)});

  /* ---------- people with real proportions (child 1.17 m, adults 1.6-1.85 m) ---------- */
  const SKIN={a:'#f3c9a8',b:'#e6b48d',c:'#c98d64',d:'#8d5a3b'};
  function person(o){
    const H=o.h,kid=H<1.4,g=new THREE.Group(),body=new THREE.Group();g.add(body);
    const head=H*(kid?.165:.125),hr=head*.5,legL=H*(kid?.45:.48),neck=H*.03,sh=H-head-neck,torsoR=H*(kid?.085:.075)*(o.f?.95:1.05),limbR=H*(kid?.032:.028);
    const parts=new THREE.Group();
    const cap=(r,l,c,x,y,z,parent=parts)=>{const m=mesh(new THREE.CapsuleGeometry(r,Math.max(.01,l),4,8),c,x,y,z);parent.add(m);return m};
    cap(torsoR,sh-legL-torsoR*1.6,o.top,0,(legL+sh)/2,0).scale.z=.7;
    if(o.dress){const d=mesh(new THREE.CylinderGeometry(torsoR*1.05,torsoR*1.9,legL*.62,12),o.top,0,legL*.72,0);d.scale.z=.8;parts.add(d)}
    else parts.add(mesh(new THREE.CylinderGeometry(torsoR*1.02,torsoR*1.08,H*.08,12),o.bottom,0,legL+H*.02,0));
    if(o.apron)parts.add(mesh(boxG(torsoR*1.8,legL*.75,.02),'#ffffff',0,legL*.85,torsoR*.75));
    if(o.badge)parts.add(mesh(boxG(.06,.04,.01),'#ffffff',torsoR*.5,sh-.18,torsoR*.7));
    if(o.whistle)parts.add(mesh(new THREE.SphereGeometry(.025,6,5),'#e2c040',0,sh-.22,torsoR*.75));
    parts.add(mesh(new THREE.CylinderGeometry(hr*.38,hr*.42,neck*2,8),o.skin,0,sh+neck*.4,0));
    const hy=sh+neck+hr*.95,hd=mesh(new THREE.SphereGeometry(hr,16,12),o.skin,0,hy,0);hd.scale.set(.92,1.05,1);parts.add(hd);
    [-1,1].forEach(s=>{parts.add(mesh(new THREE.SphereGeometry(hr*.11,6,5),'#2a2320',s*hr*.33,hy+hr*.08,hr*.86));parts.add(mesh(new THREE.SphereGeometry(hr*.16,6,5),o.skin,s*hr*.9,hy,0))});
    parts.add(mesh(new THREE.SphereGeometry(hr*.12,6,5),o.skin,0,hy-hr*.1,hr*.95));
    parts.add(mesh(boxG(hr*.4,hr*.05,hr*.05),'#b5675a',0,hy-hr*.4,hr*.86));
    const hs=o.hs;if(hs!=='bald'){parts.add(mesh(new THREE.SphereGeometry(hr*1.06,16,10,0,Math.PI*2,0,Math.PI*.55),o.hair,0,hy+hr*.02,-hr*.04));
      const back=mesh(new THREE.SphereGeometry(hr*1.04,14,10,0,Math.PI*2,Math.PI*.4,Math.PI*.35),o.hair,0,hy,-hr*.08);back.rotation.x=-.5;parts.add(back)}
    else parts.add(mesh(new THREE.SphereGeometry(hr*1.03,14,8,0,Math.PI*2,Math.PI*.5,Math.PI*.2),o.hair,0,hy,-hr*.05));
    if(hs==='long'){const l=mesh(new THREE.CapsuleGeometry(hr*.8,hr*1.2,4,8),o.hair,0,hy-hr*.9,-hr*.45);l.scale.z=.45;parts.add(l)}
    if(hs==='pony'){parts.add(mesh(new THREE.SphereGeometry(hr*.2,8,6),o.hair,0,hy+hr*.5,-hr*.95));const l=mesh(new THREE.CapsuleGeometry(hr*.22,hr*.9,4,6),o.hair,0,hy-hr*.15,-hr*1.12);l.rotation.x=.3;parts.add(l)}
    if(hs==='bun')parts.add(mesh(new THREE.SphereGeometry(hr*.38,10,8),o.hair,0,hy+hr*.75,-hr*.55));
    if(o.cap||o.kepi){parts.add(mesh(new THREE.CylinderGeometry(hr*1.08,hr*1.08,hr*.45,14),o.kepi?'#1d3b8f':o.cap,0,hy+hr*.6,0));parts.add(mesh(boxG(hr*1.3,hr*.06,hr*.9),o.kepi?'#111111':o.cap,0,hy+hr*.4,hr*.95))}
    if(o.moustache)parts.add(mesh(boxG(hr*.55,hr*.12,hr*.1),o.hair==='#d8d8d8'?'#bbbbbb':o.hair,0,hy-hr*.28,hr*.9));
    if(o.goggles){const gg=mesh(new THREE.TorusGeometry(hr*1.02,hr*.06,4,16),'#2a9dd8',0,hy+hr*.45,0);gg.rotation.x=Math.PI/2;parts.add(gg)}
    body.add(bake(parts));
    const hip=H*(kid?.05:.045),legs=[-1,1].map(s=>{const p=new THREE.Group();p.position.set(s*hip,legL,0);const q=new THREE.Group();
      const thigh=o.dress?o.skin:o.bottom,shin=o.long?o.bottom:o.skin;cap(limbR*1.15,legL*.42,thigh,0,-legL*.27,0,q);cap(limbR,legL*.42,shin,0,-legL*.72,0,q);
      q.add(mesh(boxG(limbR*2.6,limbR*1.6,limbR*4.6),o.shoes,0,-legL+limbR*.8,limbR*1));p.add(bake(q));body.add(p);return p});
    const arms=[-1,1].map(s=>{const p=new THREE.Group();p.position.set(s*(torsoR+limbR*.9),sh-limbR,0);p.rotation.z=s*.12;const q=new THREE.Group(),al=sh-legL-.02;
      cap(limbR*1.1,al*.3,o.top,0,-al*.2,0,q);cap(limbR*.95,al*.45,o.skin,0,-al*.62,0,q);q.add(mesh(new THREE.SphereGeometry(limbR*1.25,8,6),o.skin,0,-al*.95,0));p.add(bake(q));body.add(p);return p});
    g.userData={legs,arms,H};return g}
  function frog(){const g=new THREE.Group(),p=new THREE.Group();const b=mesh(new THREE.SphereGeometry(.32,14,10),'#4fb24a',0,.28,0);b.scale.set(1,.75,1.1);p.add(b);
    [-.14,.14].forEach(x=>p.add(mesh(new THREE.SphereGeometry(.11,10,8),'#4fb24a',x,.5,.12),mesh(new THREE.SphereGeometry(.07,10,8),'#fff',x,.53,.18),mesh(new THREE.SphereGeometry(.035,8,6),'#1b2440',x,.54,.24)));
    p.add(mesh(new THREE.CylinderGeometry(.2,.22,.06,14),'#1b2440',0,.64,0),mesh(new THREE.CylinderGeometry(.13,.13,.12,14),'#1b2440',0,.7,0));g.add(bake(p));g.userData={legs:[],arms:[],H:.7};return g}
  const NPCSTYLE={camille:{f:1,bottom:'#33415c',badge:1},hugo:{bottom:'#3b3b3b',apron:1},ines:{f:1,bottom:'#1b2440',goggles:1},tim:{h:1.72,bottom:'#2a4f8f',cap:'#ffc83d'},lea:{h:1.28,f:1,dress:1},nathan:{h:1.32,bottom:'#1b2440'},
    pierre:{bottom:'#c9b48a',moustache:1},coach:{f:1,bottom:'#1b2440',whistle:1},rose:{f:1,bottom:'#5a4a6a',apron:1},caisse:{f:1,bottom:'#1b2440',badge:1},paul:{bottom:'#6b5a3a',moustache:1},serveur:{bottom:'#111111'},train:{bottom:'#1d3b8f',kepi:1}};
  function npcFigure(id){const c=G.CH[id];if(c.frog)return frog();const s=NPCSTYLE[id]||{};const f=!!s.f;
    return person({h:s.h||(f?1.66:1.78),f,skin:c.skin,hair:c.hair,hs:c.st,top:c.shirt,bottom:s.bottom||'#33415c',shoes:'#3a3a3a',long:!s.h&&!['ines','coach'].includes(id),...s})}

  /* ---------- interactive spots ---------- */
  const SPOTS={accueil:[1070,903],bar:[1193,955],piscine:[1105,770],petanque:[1268,850],club:[1062,610],jeux:[705,700],foot:[700,1160],fitness:[660,1400],pump:[700,1730],riviere:[470,1095],sanitaire:[925,1490],sortie:[1400,985],tresor:[560,990]};
  const APPROACH={jeux:[692,742],foot:[722,1168],fitness:[656,1424],pump:[672,1752],accueil:[1075,912],bar:[1210,957],riviere:[505,1085],sortie:[1350,975],club:[1075,610]};
  const npcs=[];const hit=[];
  const mark=(t,bg)=>sprite((g,w,h)=>{g.beginPath();g.arc(w/2,h/2,w/2-6,0,Math.PI*2);g.fillStyle=bg;g.fill();g.lineWidth=8;g.strokeStyle='#fff';g.stroke();g.fillStyle=bg==='#ffd23f'?'#1b2440':'#fff';g.font=`700 80px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText(t,w/2,h/2+4)},128,128,.5,.5);
  function car(c,caravan){const g=new THREE.Group(),p=new THREE.Group();
    p.add(mesh(boxG(1.78,.65,4.2),c,0,.62,0),mesh(boxG(1.6,.55,2.2),c,0,1.2,-.25),mesh(boxG(1.62,.42,2),'#2c3a48',0,1.2,-.25),mesh(boxG(1.5,.42,.05),'#2c3a48',0,1.12,.87),mesh(boxG(1.7,.15,.05),'#e8e8e8',0,.6,2.11),mesh(boxG(1.7,.15,.05),'#b81f17',0,.75,-2.11));
    [[-.82,1.35],[.82,1.35],[-.82,-1.35],[.82,-1.35]].forEach(([x,z])=>{const w=mesh(new THREE.CylinderGeometry(.33,.33,.24,14),'#1a1a1a',x,.33,z);w.rotation.z=Math.PI/2;p.add(w)});
    if(caravan){p.add(mesh(tbox(2.25,2,5,'white'),tmat('white'),0,1.45,-5.4),mesh(boxG(2.27,.18,5.02),'#2a9d8f',0,.9,-5.4),mesh(boxG(2.27,.5,1.2),'#2c3a48',0,1.75,-4.6),mesh(boxG(.08,.08,1.2),'#555555',0,.45,-2.6));const w=mesh(new THREE.CylinderGeometry(.3,.3,2.3,12),'#1a1a1a',0,.3,-5.6);w.rotation.z=Math.PI/2;p.add(w)}
    g.add(bake(p));return g}
  for(const l of G.LOCS){
    const [x,y]=SPOTS[l.id]||[l.x,l.y];const [X,Z]=W(x,y);let obj,name,yy=gh(X,Z);
    if(l.id==='sortie'){obj=car('#2463eb');obj.rotation.y=Math.PI/2;name='Naar het dorp';}
    else{const who=G.ACTS[l.acts[0]].who;obj=npcFigure(who);name=G.CH[who].n;if(l.id==='riviere')yy=WATER_R+.25}
    obj.position.set(X,yy,Z);add(obj);
    const top=l.id==='sortie'?1.9:obj.userData.H;
    const lb=label(l.id==='sortie'?'🚗 Naar het dorp':name);lb.position.set(X,yy+top+.35,Z);add(lb);
    const mk=mark('!','#ff4b3e');mk.position.set(X,yy+top+.85,Z);add(mk);
    obj.userData.spot=l.id;hit.push(obj);npcs.push({id:l.id,loc:l,obj,mk,lb,X,Z,y:yy,top,name:l.id==='sortie'?'🚗 Naar het dorp':'💬 '+name,r:l.id==='riviere'?5:3.2});
  }
  {const [X,Z]=W(470,1095);inst(USp0,'#a9a59a',X,WATER_R-.2,Z,1,.45,1)}
  const chest=new THREE.Group();{const p=new THREE.Group();p.add(mesh(tbox(.8,.45,.5,'wood'),tmat('wood'),0,.22,0),mesh(boxG(.84,.2,.54),'#a8702f',0,.52,0),mesh(boxG(.14,.18,.04),'#ffd23f',0,.4,.27));chest.add(bake(p))}
  {const [X,Z]=W(...SPOTS.tresor),y=gh(X,Z);chest.position.set(X,y,Z);chest.userData.spot='tresor';chest.visible=false;add(chest);hit.push(chest);
   const mk=mark('★','#ffd23f');mk.position.set(X,y+1.2,Z);add(mk);npcs.push({id:'tresor',loc:G.TREASURE,obj:chest,mk,lb:null,X,Z,y,top:.7,name:'🧰 Le trésor !',r:3})}
  [[1350,1230,'#e2231a'],[1400,1262,'#ffffff'],[1350,1320,'#2463eb'],[1400,1325,'#3d3d3d'],[1350,1290,'#9aa0a8']].forEach(([x,y,c])=>{const k=car(c);const [X,Z]=W(x,y);k.position.set(X,gh(X,Z),Z);k.rotation.y=Math.PI/2;add(k)});
  const sE=label('ENTRÉE','#ffffff','#1b2440',.9);{const [X,h,Z]=at(1335,925);sE.position.set(X,h+2.8,Z);add(sE)}

  add(bake(ST));
  flushInst();

  /* ---------- campers, pitch numbers, home ---------- */
  const camp=new THREE.Group();add(camp);let campBaked=null;
  function tentM(c,big){const g=new THREE.Group();
    if(big){const half=(col,r,len)=>{const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,len,14,1,true,0,Math.PI),M(col));m.material.side=THREE.DoubleSide;m.rotation.x=Math.PI/2;m.rotation.y=Math.PI/2;m.rotation.order='YXZ';return m};
      const a=half('#d9c7a0',1.1,4.4);a.rotation.set(Math.PI/2,0,Math.PI/2);a.position.y=0;g.add(a);const b2=half(c,1.13,1.4);b2.rotation.set(Math.PI/2,0,Math.PI/2);b2.position.z=-1.2;g.add(b2);
      g.add(mesh(new THREE.CircleGeometry(1.1,14,0,Math.PI),'#d9c7a0',0,0,2.2));g.add(mesh(new THREE.CircleGeometry(1.1,14,0,Math.PI),'#d9c7a0',0,0,-2.2));g.add(mesh(boxG(1.1,1.2,.03),'#2c3a48',0,.6,2.22))}
    else{const t=mesh(new THREE.ConeGeometry(1.45,1.35,4),c,0,.67,0);t.rotation.y=Math.PI/4;t.scale.z=1.3;g.add(t);const d=mesh(new THREE.ConeGeometry(.5,.9,3),'#2c2018',0,.45,.95);d.rotation.y=Math.PI;g.add(d)}return g}
  function caravanM(c){const g=new THREE.Group();g.add(mesh(tbox(2.25,2,5,'white'),tmat('white'),0,1.35,0),mesh(boxG(2.27,.18,5.02),c,0,.8,0),mesh(boxG(2.27,.5,1.2),'#2c3a48',0,1.65,.9),mesh(boxG(.05,1.8,.7),'#e8e4da',1.14,1.2,-.8),mesh(boxG(.08,.08,1.2),'#555555',0,.35,3));
    const w=mesh(new THREE.CylinderGeometry(.3,.3,2.3,12),'#1a1a1a',0,.3,0);w.rotation.z=Math.PI/2;g.add(w,mesh(boxG(2.6,.04,3.6),'#d9d2c0',2.4,2.2,-.3),mesh(boxG(.04,2.2,.04),'#999999',3.65,1.1,1.4),mesh(boxG(.04,2.2,.04),'#999999',3.65,1.1,-2));
    g.add(mesh(boxG(.8,.05,.8),'#f2f2f2',2.4,.7,-.3));[-.5,.5].forEach(dx=>g.add(mesh(boxG(.5,.05,.5),'#2a6fb0',2.4+dx,.45,.5)));return g}
  function camperM(c){const g=new THREE.Group();g.add(mesh(tbox(2.3,2.6,5.6,'white'),tmat('white'),0,1.75,-.5),mesh(boxG(2.1,1.3,1.6),'#f2f2f2',0,1.05,2.9),mesh(boxG(2,.6,.05),'#2c3a48',0,1.5,3.71),mesh(boxG(2.32,.2,7.2),c,0,1.1,.3),mesh(boxG(2.3,.6,1),'#f2f2f2',0,3.05,1.9));
    [[-1.05,2.5],[1.05,2.5],[-1.05,-1.9],[1.05,-1.9]].forEach(([x,z])=>{const w=mesh(new THREE.CylinderGeometry(.38,.38,.25,14),'#1a1a1a',x,.38,z);w.rotation.z=Math.PI/2;g.add(w)});return g}
  function mobilM(c){const g=new THREE.Group();g.add(mesh(tbox(3.9,2.5,8.4,'siding'),tmat('siding'),0,1.65,-1.2),mesh(boxG(4.1,.12,8.6),'#4f555c',0,2.95,-1.2),mesh(boxG(3.6,.4,8.2),'#7a7f86',0,.25,-1.2));
    [[1.96,-3.2,1.2],[1.96,-.4,.8],[-1.96,-2,1.2],[-1.96,1.2,.9]].forEach(([x,z,w])=>g.add(mesh(boxG(.05,.9,w),'#3d4f63',x,1.95,z)));g.add(mesh(boxG(.05,1.9,.9),c,1.96,1.4,1.6));
    g.add(mesh(tbox(3.9,.12,3.6,'wood'),tmat('wood'),0,.62,4.8));
    [[-1.95,4.8,'z'],[1.95,4.8,'z'],[0,6.6,'x']].forEach(([x,z,ax])=>{g.add(mesh(ax==='x'?boxG(3.9,.08,.08):boxG(.08,.08,3.6),'#9a6b3f',x,1.6,z));for(let s=-1;s<=1.001;s+=.25)g.add(mesh(boxG(.05,.9,.05),'#a8763f',ax==='x'?x+s*1.9:x,1.12,ax==='x'?z:z+s*1.75))});
    [[-1.9,6.55],[1.9,6.55]].forEach(([x,z])=>g.add(mesh(boxG(.12,2.6,.12),'#8a5a32',x,1.9,z)));g.add(mesh(tbox(4.2,.1,4,'wood'),tmat('wood'),0,3.2,4.9));
    g.add(mesh(boxG(1,.05,1),'#f2f2f2',.5,1.4,4.6));return g}
  function flag(){const g=new THREE.Group();g.add(mesh(new THREE.CylinderGeometry(.025,.025,2.4,6),'#6b4226',0,1.2,0));['#2463eb','#ffffff','#e2231a'].forEach((c,i)=>g.add(mesh(boxG(.2,.4,.02),c,.12+i*.2,2.1,0)));return g}
  function numSprite(n,mine){return sprite((g,w,h)=>{rr(g,6,6,w-12,h-12,18);g.fillStyle=mine?'#ffd23f':'#ffffff';g.fill();g.lineWidth=6;g.strokeStyle=mine?'#ff4b3e':'#4d7a2c';g.stroke();g.fillStyle='#1b2440';g.font=`700 64px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText(String(n),w/2,h/2+3)},128,96,.48,.36)}
  function props(t,X,Z,y,n,caravan){const q=(c,w,h,d,x,yy,z,ry=0)=>{const m=mesh(boxG(w,h,d),c,X+x,y+yy,Z+z);m.rotation.y=ry;t.add(m)};
    const cc=pick(['#2a6fb0','#3f8f4f','#c0392b','#3d3d3d','#d9a93d'],n*5);
    if(!caravan){q('#f2f2f2',.9,.04,.7,2.7,.72,2.4);[[-.4,-.35],[.4,-.35],[-.4,.35],[.4,.35]].forEach(([a,b])=>q('#bfc3c8',.03,.72,.03,2.7+a,.36,2.4+b));
      [[2.0,2.4,Math.PI/2],[3.4,2.4,-Math.PI/2],[2.7,3.15,Math.PI]].forEach(([x,z,ry],k)=>{if(k===2&&rnd(n*4)<.5)return;q(cc,.5,.05,.45,x,.42,z,ry);const b=mesh(boxG(.5,.55,.05),cc,X+x-Math.sin(ry)*.22,y+.7,Z+z-Math.cos(ry)*.22);b.rotation.y=ry;t.add(b)})}
    if(rnd(n*6.1)<.55){q('#9aa0a8',.04,1.6,.04,1.3,.8,-3.7);q('#9aa0a8',.04,1.6,.04,3.9,.8,-3.7);q('#dddddd',2.6,.015,.015,2.6,1.55,-3.7);
      for(let k=0;k<3;k++)q(pick(['#ff7ab6','#2a9dd8','#ffc83d','#ffffff','#e2231a','#8fd14f'],n+k*3),.5,.7,.02,1.8+k*.75,1.2,-3.7)}
    if(rnd(n*2.3)<.45){const bx=X+3.6,bz=Z+3.6,bc=pick(['#e2231a','#2463eb','#ff7ab6','#2fa84f'],n);
      [-.5,.5].forEach(o=>{const w=mesh(new THREE.TorusGeometry(.28,.03,5,14),'#222222',bx,y+.3,bz+o);w.rotation.y=Math.PI/2;t.add(w)});
      const f=mesh(boxG(.04,.04,.95),bc,bx,y+.48,bz);f.rotation.x=.12;t.add(f);t.add(mesh(boxG(.04,.4,.04),bc,bx,y+.5,bz-.2),mesh(boxG(.2,.04,.1),'#222',bx,y+.72,bz-.22),mesh(boxG(.45,.04,.04),'#555',bx,y+.82,bz+.45))}}
  let homeObj=null,sig='',homeHit=null;
  function buildCamp(){
    const S=G.S;const s=[S.pitch,S.kind,S.color,S.gender].join('|');if(s===sig)return;sig=s;
    if(campBaked){scene.remove(campBaked);campBaked.traverse(o=>o.geometry&&o.geometry.dispose())}
    while(camp.children.length)camp.remove(camp.children[0]);
    const tmp=new THREE.Group();const pal=['#e07a3a','#2a7d8f','#6a5cc2','#d9a93d','#c0392b','#2b5fbf','#3f8f4f'];
    for(const p of PADS){const n=p.n,[X,Z]=W(p.x,p.y),mine=n===S.pitch,mh=G.MH.includes(n);
      tmp.add(mesh(new THREE.CylinderGeometry(.04,.04,1.1,6),'#6b4226',X-3.6,p.top+.55,Z+4.2));
      const sp=numSprite(n,mine);sp.position.set(X-3.6,p.top+1.25,Z+4.2);camp.add(sp);
      let o=null;const r=rnd(n*3.7);
      if(mine){o=S.kind==='tente'?tentM(S.color,true):S.kind==='caravane'?caravanM(S.color):S.kind==='campingcar'?camperM(S.color):mobilM(S.color);
        const f=flag();f.position.set(-2.2,0,2.6);o.add(f);homeObj=o;o.userData.spot='home';o.position.set(X,p.top,Z-.6);o.rotation.y=(rnd(n)-.5)*.2;camp.add(o);o.traverse(m=>{if(m.isMesh)m.castShadow=m.receiveShadow=true});continue}
      else if(mh)o=mobilM(['#a8432a','#2a7d8f','#6b4a32'][n%3]);
      else if(r<.25)o=tentM(pal[n%pal.length]);else if(r<.42)o=tentM(pal[(n+1)%pal.length],true);else if(r<.64)o=caravanM(pal[(n+2)%pal.length]);else if(r<.74)o=camperM(pal[(n+4)%pal.length]);
      if(o){o.position.set(X,p.top,Z-.6);o.rotation.y=(rnd(n)-.5)*.2;tmp.add(o);
        if(!mh)props(tmp,X,Z,p.top,n,r>=.42&&r<.64);
        if(!mh&&rnd(n*9)<.6){const k=car(pick(['#9aa0a8','#2b2b2b','#f2f2f2','#7a1f1f','#284a7a'],n));k.position.set(X-2.6,p.top,Z+1.6);k.rotation.y=Math.PI;tmp.add(k)}}
    }
    campBaked=bake(tmp);add(campBaked);
    const hi=hit.indexOf(homeHit);if(hi>=0)hit.splice(hi,1);homeHit=homeObj;if(homeObj)hit.push(homeObj);
    makePlayer();paintGround();
  }

  /* ---------- player (boy or girl), swim ring, splash ---------- */
  const player=new THREE.Group();add(player);let model=null,mSig='';
  const buoy=mesh(new THREE.TorusGeometry(.26,.09,8,18),'#ff7a29',0,.68,0);buoy.rotation.x=Math.PI/2;buoy.visible=false;player.add(buoy);
  function makePlayer(){const S=G.S,girl=S.gender==='f',s=[girl,S.color].join();if(s===mSig)return;mSig=s;if(model)player.remove(model);
    model=girl?person({h:1.17,f:1,skin:'#f3c9a8',hair:'#8a5228',hs:'pony',top:S.color,dress:1,bottom:S.color,shoes:'#e8e8e8'})
              :person({h:1.17,skin:'#f3c9a8',hair:'#6e3f1f',hs:'short',top:S.color,bottom:'#2b3a67',shoes:'#e8e8e8'});
    player.add(model);player.userData=model.userData}
  const beacon=new THREE.Mesh(new THREE.CylinderGeometry(.55,.55,40,16,1,true),new THREE.MeshBasicMaterial({color:'#ffd23f',transparent:true,opacity:.28,depthWrite:false,side:THREE.DoubleSide}));beacon.visible=false;add(beacon);
  const guide=new THREE.Group();{const sh=new THREE.Shape();sh.moveTo(0,.55);sh.lineTo(.32,.12);sh.lineTo(.12,.12);sh.lineTo(.12,-.3);sh.lineTo(-.12,-.3);sh.lineTo(-.12,.12);sh.lineTo(-.32,.12);sh.closePath();
    const m=new THREE.Mesh(new THREE.ShapeGeometry(sh),new THREE.MeshBasicMaterial({color:'#ffd23f',transparent:true,opacity:.95,side:THREE.DoubleSide,depthWrite:false}));m.rotation.x=Math.PI/2;m.position.z=1.25;guide.add(m)}
  guide.visible=false;add(guide);let questN=null;
  const ring=new THREE.Mesh(new THREE.RingGeometry(.25,.36,24),new THREE.MeshBasicMaterial({color:'#fff',transparent:true,opacity:.85}));ring.rotation.x=-Math.PI/2;ring.visible=false;add(ring);
  const wake=new THREE.Mesh(new THREE.RingGeometry(.35,.44,24),new THREE.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.6}));wake.rotation.x=-Math.PI/2;wake.visible=false;add(wake);
  const drops=[];{const g=new THREE.SphereGeometry(.05,6,4),m=new THREE.MeshBasicMaterial({color:'#e8f8ff'});for(let i=0;i<20;i++){const d=new THREE.Mesh(g,m);d.visible=false;d.userData={v:new THREE.Vector3(),t:0};drops.push(add(d))}}
  function splash(X,y,Z){drops.forEach((d,i)=>{const a=i/drops.length*Math.PI*2;d.position.set(X,y,Z);d.userData.v.set(Math.cos(a)*(.6+rnd(i)*.9),2+rnd(i+3)*2,Math.sin(a)*(.6+rnd(i)*.9));d.userData.t=1;d.visible=true})}

  const walkers=[];{const keys=Object.keys(G.NODES).filter(k=>!['riv','pump','fit'].includes(k));
    [{h:1.8,skin:SKIN.b,hair:'#3b2a1a',hs:'short',top:'#ffffff',bottom:'#4a6fa5',shoes:'#333'},{h:1.65,f:1,skin:SKIN.a,hair:'#d9b36c',hs:'long',top:'#ff5fa2',bottom:'#f2f2f2',shoes:'#c9a46a'},
     {h:1.76,skin:SKIN.d,hair:'#1b1b1b',hs:'bald',top:'#2fa84f',bottom:'#3d3d3d',shoes:'#222'},{h:1.25,f:1,skin:SKIN.a,hair:'#e8c27a',hs:'pony',top:'#ffc83d',dress:1,shoes:'#e8e8e8'},
     {h:1.35,skin:SKIN.c,hair:'#2b1d14',hs:'short',top:'#e2231a',bottom:'#1b2440',shoes:'#fff'},{h:1.7,f:1,skin:SKIN.c,hair:'#2b1d14',hs:'bun',top:'#14b8a6',bottom:'#1b2440',shoes:'#333'}].forEach((c,i)=>{
      const f=person(c);add(f);const k=keys[(i*7)%keys.length];const [X,Z]=W(...G.NODES[k]);f.position.set(X,gh(X,Z),Z);walkers.push({f,path:[],wait:i*2,keys,sp:c.h<1.4?1.6:1.25})})}

  const arr={g:car('#c0392b',true),s:-1,wait:6,said:false};add(arr.g);arr.g.visible=false;
  const ARR=(()=>{const pts=[];for(const p of ROADP){if(p[1]>930)break;if(p[1]>-300)pts.push(p)}pts.push([roadX(945),945],[1370,945],[1300,945],[1150,905],[1020,905],[960,1000],[1037,1000],[1037,1180],[1037,1440],[1025,1650],[1025,1860]);
    const w=pts.map(([x,y])=>{const [X,Z]=W(x,y);return [X,Z,x,y]});const L=[0];for(let i=1;i<w.length;i++)L.push(L[i-1]+Math.hypot(w[i][0]-w[i-1][0],w[i][1]-w[i-1][1]));return{w,L,total:L[L.length-1],stop:L[w.findIndex(p=>p[2]===1370)]}})();
  const arrAt=s=>{let i=1;while(i<ARR.w.length-1&&ARR.L[i]<s)i++;const a=ARR.w[i-1],b=ARR.w[i],t=sat((s-ARR.L[i-1])/(ARR.L[i]-ARR.L[i-1]||1));return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,Math.atan2(b[0]-a[0],b[1]-a[1])]};
  const RDW=RD.map(([x,y])=>{const [X,Z]=W(x,y);return [X,Z,hP(x,y)]});const RDL=[0];for(let i=1;i<RDW.length;i++)RDL.push(RDL[i-1]+Math.hypot(RDW[i][0]-RDW[i-1][0],RDW[i][1]-RDW[i-1][1]));
  const rdAt=s=>{const T=RDL[RDL.length-1];s=((s%T)+T)%T;let i=1;while(i<RDW.length-1&&RDL[i]<s)i++;const a=RDW[i-1],b=RDW[i],t=(s-RDL[i-1])/(RDL[i]-RDL[i-1]||1);return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t,Math.atan2(b[0]-a[0],b[1]-a[1])]};
  const traffic=[['#f2f2f2',0,13,1.7],['#2a7d8f',200,-12,-1.7],['#d9a93d',420,14,1.7],['#3d3d3d',600,-13,-1.7]].map(([c,s,v,o])=>{const g=car(c);add(g);return{g,s,v,o}});

  const train=new THREE.Group();const cars=[];
  {const L=new THREE.Group(),p=new THREE.Group();const boiler=mesh(new THREE.CylinderGeometry(.75,.75,4.6,16),'#1b1b1b',0,2.1,1.2);boiler.rotation.x=Math.PI/2;
   p.add(mesh(boxG(2.1,.9,8),'#1b1b1b',0,1,0),boiler,mesh(boxG(2.4,2.4,2.6),'#1b1b1b',0,2.6,-2.4),mesh(boxG(2.5,.15,2.8),'#7a1f1f',0,3.85,-2.4),
     mesh(new THREE.CylinderGeometry(.25,.35,1.1,10),'#111111',0,3.2,3),mesh(new THREE.SphereGeometry(.45,10,6,0,Math.PI*2,0,Math.PI/2),'#c9a227',0,2.85,.8),mesh(boxG(2.12,.2,8),'#b81f17',0,.6,0));
   [-2.5,-.8,.9,2.6].forEach(z=>[-1,1].forEach(s=>{const w=mesh(new THREE.CylinderGeometry(.55,.55,.15,14),'#b81f17',s*.9,.55,z);w.rotation.z=Math.PI/2;p.add(w)}));L.add(bake(p));cars.push(L);
   for(let i=0;i<3;i++){const w=new THREE.Group(),q=new THREE.Group();q.add(mesh(tbox(2.3,.9,9,'wood'),tmat('wood'),0,1.1,0),mesh(boxG(2.4,.12,9.4),['#2f6d3a','#7a1f1f','#2b4f8f'][i],0,3.3,0));
     [-4.3,-1.5,1.5,4.3].forEach(z=>[-1.1,1.1].forEach(x=>q.add(mesh(boxG(.1,1.8,.1),'#3a2a1a',x,2.4,z))));[-3,3].forEach(z=>[-1,1].forEach(s=>{const k=mesh(new THREE.CylinderGeometry(.4,.4,.15,12),'#1b1b1b',s*.85,.42,z);k.rotation.z=Math.PI/2;q.add(k)}));
     w.add(bake(q));cars.push(w)}
   cars.forEach(c=>train.add(c));add(train)}
  let trainS=-30,trainWait=8,trainSaid=false;const CARL=9.8;

  /* ---------- state ---------- */
  const WALK=3.9,TAPW=3.5;
  let px=0,py=0,pz=0,face=0,camYaw=0,path=null,goal=null,moving=false,lastPitch=0,lastSay=0,saveT=0,t0=performance.now(),running=false,raf=0;
  let camLift=0,camLiftS=0,blkT=0,dist=4.6,camWant=4.6,camD=4.6,mode='walk',jump=null,camMode=G.S.cam==='pov'?'pov':'back',fovPov=72,said={},swimTo=null,swimT=0;
  function setFromState(){const S=G.S;let p=S.pos&&!S.pos.out?S.pos.p:null;if(!p){const q=G.pitchXY(S.pitch);p=[q[0]+40,q[1]+50]}
    if(blocked(...W(...p))||inRect(PR,...p,10)||riverD(...p)<5)p=[1150,905];[px,pz]=W(...p);py=gh(px,pz);jump=null;
    if(S.pos&&typeof S.pos.f==='number')face=S.pos.f;camYaw=face;setMode('walk')}
  function blocked(X,Z){const [x,y]=P(X,Z);
    if(x<150||y<95||y>1900)return true;
    if(x>railX(y)-22&&!(y>915&&y<1000&&x<1430))return true;
    if(x>EMB(y)-12&&x<EMB(y)+2&&gapP(y)<.5)return true;
    for(const b of blocks)if(x>b[0]&&x<b[2]&&y>b[1]&&y<b[3])return true;
    return false}

  /* ---------- input ---------- */
  const joy=root.querySelector('#joy'),knob=joy.firstElementChild;const J={x:0,y:0,on:false,id:null};
  joy.addEventListener('pointerdown',e=>{J.on=true;J.id=e.pointerId;joy.setPointerCapture(e.pointerId);jmove(e);e.preventDefault()});
  joy.addEventListener('pointermove',e=>{if(J.on&&e.pointerId===J.id)jmove(e)});
  const jend=()=>{J.on=false;J.x=J.y=0;knob.style.transform=''};joy.addEventListener('pointerup',jend);joy.addEventListener('pointercancel',jend);
  function jmove(e){const r=joy.getBoundingClientRect(),R=r.width/2;let x=(e.clientX-r.left-R)/R,y=(e.clientY-r.top-R)/R;const l=Math.hypot(x,y);if(l>1){x/=l;y/=l}J.x=x;J.y=y;knob.style.transform=`translate(${x*R*.6}px,${y*R*.6}px)`;if(l>.2){path=null;goal=null;ring.visible=false}}
  const keys={};addEventListener('keydown',e=>{if(running&&!busy())keys[e.key]=true});addEventListener('keyup',e=>{keys[e.key]=false});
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
  function poolEdge(x,y){const c=[[PR[0]-12,Math.max(PR[1],Math.min(PR[3],y)),x-PR[0]],[PR[2]+12,Math.max(PR[1],Math.min(PR[3],y)),PR[2]-x],[Math.max(PR[0],Math.min(PR[2],x)),PR[1]-12,y-PR[1]],[Math.max(PR[0],Math.min(PR[2],x)),PR[3]+12,PR[3]-y]];c.sort((a,b)=>a[2]-b[2]);return [c[0][0],c[0][1]]}
  function walkTo(X,Z,spot){const rt=G.route(P(px,pz),P(X,Z)).map(p=>W(...p));rt.shift();path=rt;goal=spot;ring.material.color.set('#ffffff');ring.position.set(X,gh(X,Z)+.05,Z);ring.visible=!spot||spot==='jump'}
  function goTo(id){
    if(mode!=='walk')return;
    if(id==='home'){const q=G.pitchXY(G.S.pitch);const [X,Z]=W(q[0]+40,q[1]+50);walkTo(X,Z,'home');return}
    const n=npcs.find(n=>n.id===id);if(!n)return;
    const [x,y]=SPOTS[id];const ap=APPROACH[id]||[x+(id==='jeux'||id==='foot'||id==='fitness'||id==='pump'?40:0),y+30];
    walkTo(...W(...ap),id)}
  function trigger(id){stopMove();
    if(id==='jump')return startJump();if(id==='home')return G.openAct('home');if(id==='sortie')return G.goOut();if(id==='tresor')return G.openAct('tresor');
    const n=npcs.find(n=>n.id===id);if(n)G.openLoc(n.loc)}
  const stopMove=()=>{path=null;goal=null;ring.visible=false;J.x=J.y=0;J.on=false;knob.style.transform=''};
  talk.onclick=()=>{if(talk.dataset.id)trigger(talk.dataset.id)};

  /* ---------- water ---------- */
  function waterNear(){const [x,y]=P(px,pz);
    const dp=Math.max(PR[0]-x,0,x-PR[2])+Math.max(PR[1]-y,0,y-PR[3]);if(!inRect(PR,x,y)&&dp<18)return 'pool';
    const dr=riverD(x,y);if(dr>0&&dr<30&&y>110&&y<1890)return 'river';return null}
  function startJump(kind){kind=kind||waterNear();if(!kind)return;stopMove();
    const [x,y]=P(px,pz);let tx,ty;
    if(kind==='pool'){tx=Math.max(PR[0]+16,Math.min(PR[2]-16,x));ty=Math.max(PR[1]+16,Math.min(PR[3]-16,y))}
    else{ty=Math.max(130,Math.min(1880,y));tx=xE(ty)-30}
    const [TX,TZ]=W(tx,ty);face=Math.atan2(TX-px,TZ-pz);
    jump={kind,t:0,dur:.75,sx:px,sz:pz,sy:py,tx:TX,tz:TZ,ty:(kind==='pool'?WATER_P:WATER_R)-.75};setMode('jump')}
  function landed(){const k=jump.kind;splash(jump.tx,(k==='pool'?WATER_P:WATER_R)+.03,jump.tz);jump=null;
    if(k==='pool'){setMode('swim');G.say(said.pool?[['Plouf !','fr',1.2]]:[['Je saute ! Plouf !','fr',1.15],['Je saute betekent: ik spring!','nl']]);said.pool=1}
    else{setMode('drift');G.say([['Au secours ! Le courant !','fr',1.1],...(said.river?[]:[['Oei, de stroming neemt je mee! Au secours betekent: help! In het echt ga je nooit alleen de rivier in.','nl']])]);said.river=1}}
  function climbOut(X,Z){const [x,y]=P(px,pz);const e=poolEdge(x,y);const [EX,EZ]=W(...e);px=EX;pz=EZ;py=gh(px,pz);swimTo=null;setMode('walk');G.say([['Je sors de l’eau.','fr',1.1]]);
    if(X!==undefined&&!inRect(PR,...P(X,Z)))walkTo(X,Z,null)}
  function backToPlay(){const [X,Z]=W(705,770);px=X;pz=Z;py=gh(px,pz);face=Math.PI*.5;camYaw=face;setMode('walk');G.say([['Ouf ! Me revoilà à l’aire de jeux.','fr',1.1]])}
  function setMode(m){mode=m;swimT=0;buoy.visible=m==='drift';wake.visible=m==='swim'||m==='drift';
    const arms=(player.userData&&player.userData.arms)||[];if(m!=='swim'&&m!=='drift')arms.forEach((a,i)=>{a.rotation.x=0;a.rotation.z=i?.12:-.12});updAct()}
  function updAct(){let t='',fn=null;
    if(mode==='swim'){t='🪜 Uit het water';fn=()=>climbOut()}
    else if(mode==='drift'){t='🛝 Terug naar de speeltuin';fn=backToPlay}
    else if(mode==='walk'&&!path){const w=waterNear();if(w){t=w==='pool'?'💦 Spring in het zwembad':'💦 Spring in de rivier';fn=()=>startJump(w)}}
    if(actB.textContent!==t)actB.textContent=t;actB.hidden=!t;actB.onclick=fn}
  function setCam(m){camMode=m;G.S.cam=m;G.save&&G.save();camB.textContent=m==='pov'?'🧍':'👀';
    camB.setAttribute('aria-label',m==='pov'?'Kijk van achter het kind':'Kijk door de ogen van het kind');cam.fov=m==='pov'?fovPov:55;cam.updateProjectionMatrix()}
  camB.onclick=()=>setCam(camMode==='pov'?'back':'pov');setCam(camMode);

  /* ---------- loop ---------- */
  function nearest(){let b=null,bd=1e9;
    for(const n of npcs){if(n.id==='tresor'&&!chest.visible)continue;const d=Math.hypot(n.X-px,n.Z-pz);if(d<n.r&&d<bd){b=n;bd=d}}
    if(homeObj){const hp=new THREE.Vector3();homeObj.getWorldPosition(hp);const d=Math.hypot(hp.x-px,hp.z-pz);if(d<6&&d<bd)b={id:'home',name:'🏠 Chez moi'}}
    return b}
  const tmpV=new THREE.Vector3(),tmpD=new THREE.Vector3();
  function animLimbs(u,t,walkA,speed=1){if(!u||!u.legs||!u.legs.length)return;const sw=walkA?Math.sin(t*9*speed)*.55:0;u.legs.forEach((l,i)=>l.rotation.x=i?-sw:sw);u.arms.forEach((a,i)=>a.rotation.x=i?sw*.7:-sw*.7)}
  function step(dt,t){
    let mx=0,mz=0,turning=false;
    let jx=J.x,jy=J.y;if(keys.ArrowUp||keys.w)jy=-1;if(keys.ArrowDown||keys.s)jy=1;if(keys.ArrowLeft||keys.a)jx=-1;if(keys.ArrowRight||keys.d)jx=1;
    const stick=Math.hypot(jx,jy)>.2,u=player.userData;
    if(mode==='jump'){jump.t+=dt;const k=sat(jump.t/jump.dur);px=lerp(jump.sx,jump.tx,k);pz=lerp(jump.sz,jump.tz,k);py=lerp(jump.sy,jump.ty,k)+Math.sin(k*Math.PI)*.9;
      model.rotation.x=k*.8;if(k>=1){model.rotation.x=0;landed()}}
    else if(mode==='drift'){const [x,y]=P(px,pz);const ny=Math.min(1895,y+12*dt),cx=(xE(ny)+xW(ny))/2;const tx=lerp(x,cx,Math.min(1,dt*.25)),[NX,NZ]=W(tx,ny);mx=NX-px;mz=NZ-pz;px=NX;pz=NZ;
      face+=angD(Math.sin(t*.6)*.35,face)*Math.min(1,dt*1.5);py=WATER_R-.7+Math.sin(t*2.4)*.04;
      u.arms[0].rotation.z=-2.4+Math.sin(t*6)*.4;u.arms[1].rotation.z=2.4-Math.sin(t*6)*.4}
    else if(mode==='swim'){swimT+=dt;
      if(stick){face-=jx*2.2*dt;const f=-jy;if(Math.abs(f)>.15){const sp=1.6*f*dt;mx=Math.sin(face)*sp;mz=Math.cos(face)*sp;swimTo=null}}
      else if(swimTo){const dx=swimTo[0]-px,dz=swimTo[1]-pz,d=Math.hypot(dx,dz);if(d<.15)swimTo=null;else{const sp=Math.min(d,1.3*dt);mx=dx/d*sp;mz=dz/d*sp;face+=angD(Math.atan2(dx,dz),face)*Math.min(1,dt*6)}}
      const [nx,ny]=P(px+mx,pz+mz);
      if(!inRect(PR,nx,ny,-4)){if(stick&&-jy>.5&&swimT>1.2){climbOut();return}mx=mz=0}
      px+=mx;pz+=mz;py=WATER_P-.72+Math.sin(t*3)*.03;
      const sw=Math.hypot(mx,mz)>1e-4;u.arms[0].rotation.x=sw?Math.sin(t*6)*2.6:Math.sin(t*2)*.4;u.arms[1].rotation.x=sw?-Math.sin(t*6)*2.6:-Math.sin(t*2)*.4}
    else{
      if(stick){path=null;goal=null;const ax=Math.abs(jx);face-=Math.sign(jx)*ss(.1,1,ax)*(1.4+2.6*ax)*dt;turning=ax>.2;let f=-jy;if(f>-.35)f=Math.max(f,ax*.7);
        if(Math.abs(f)>.12){const sp=(f>0?WALK:WALK*.55)*Math.sign(f)*ss(.12,.8,Math.abs(f))*dt;mx=Math.sin(face)*sp;mz=Math.cos(face)*sp}
        const [nx,ny]=P(px+mx,pz+mz);
        if(mx||mz){if(inRect(PR,nx,ny)){startJump('pool');return}if(riverD(nx,ny)<-6&&ny>110&&ny<1890){startJump('river');return}}
        if(!blocked(px+mx,pz))px+=mx;else mx=0;if(!blocked(px,pz+mz))pz+=mz;else mz=0}
      else if(path&&path.length){
        const [tx,tz]=path[0],dx=tx-px,dz=tz-pz,d=Math.hypot(dx,dz),sp=TAPW*dt;
        if(d<=sp){px=tx;pz=tz;path.shift()}else{px+=dx/d*sp;pz+=dz/d*sp}mx=dx;mz=dz;
        if(goal&&goal!=='jump'){const n=goal==='home'?null:npcs.find(n=>n.id===goal);if(n&&Math.hypot(n.X-px,n.Z-pz)<(goal==='riviere'?4.5:1.6)){const g=goal;stopMove();face=Math.atan2(n.X-px,n.Z-pz);trigger(g);return}}
        if(!path.length){path=null;ring.visible=false;if(goal){const g=goal;goal=null;trigger(g);return}}}
      const gy=gh(px,pz);py+=(gy-py)*Math.min(1,dt*14)}
    moving=Math.hypot(mx,mz)>1e-5;
    if(moving&&mode==='walk'&&!stick){face+=angD(Math.atan2(mx,mz),face)*Math.min(1,dt*10)}
    player.position.set(px,py,pz);player.rotation.y=face;
    if(questN){const dx=questN.X-px,dz=questN.Z-pz,d=Math.hypot(dx,dz),a=Math.atan2(dx,dz);guide.visible=mode==='walk'&&d>6&&!busy();guide.position.set(px,py+.07,pz);guide.rotation.y=a;
      const gs=1+Math.sin(t*5)*.08;guide.scale.set(gs,1,gs);beacon.visible=d>9;beacon.position.set(questN.X,questN.y+20,questN.Z)}else{guide.visible=beacon.visible=false}
    if(mode==='walk')animLimbs(u,t,moving||turning,1.15);else if(mode==='swim'){const s=moving?Math.sin(t*9)*.4:0;u.legs[0].rotation.x=s;u.legs[1].rotation.x=-s}
    model.position.y=mode==='walk'&&moving?Math.abs(Math.sin(t*10.35))*.03:0;
    if(wake.visible){wake.position.set(px,(mode==='swim'?WATER_P:WATER_R)+.02,pz);const s=1+Math.sin(t*3)*.12;wake.scale.set(s,s,s)}
    camYaw+=angD(face,camYaw)*Math.min(1,dt*(mode==='drift'?1.5:3));
    const fx=Math.sin(camYaw),fz=Math.cos(camYaw),low=mode==='swim'||mode==='drift';
    if(camMode==='pov'){player.visible=false;const eye=py+(low?1.02:1.06);cam.position.set(px+fx*.12,eye,pz+fz*.12);cam.lookAt(px+fx*6,eye-.45,pz+fz*6)}
    else{player.visible=true;
      blkT+=dt;if(blkT>.1){blkT=0;const head=tmpV.set(px,py+.95,pz);tmpD.set(-fx*dist,dist*.38,-fz*dist);const L=tmpD.length();ray.set(head,tmpD.normalize());ray.far=L;const h=ray.intersectObjects(camBlock,false)[0];ray.far=Infinity;camWant=h?Math.max(1.4,h.distance-.3):dist;
        for(let k=.6;k<camWant;k+=.3){const [bx,by]=P(px-fx*k,pz-fz*k);if(blocks.some(b=>bx>b[0]+4&&bx<b[2]-4&&by>b[1]+4&&by<b[3]-4)){camWant=Math.max(1.4,k-.4);break}}let L2=0;for(let k=.5;k<camWant;k+=.25){const g=occH(px-fx*k,pz-fz*k)+.35-(py+.95);if(g>0)L2=Math.max(L2,g*camWant/k)}camLift=L2}
      camD+=(camWant-camD)*Math.min(1,dt*(camWant<camD?10:2.5));const d=camD;let cx=px-fx*d,cz=pz-fz*d,cy=Math.max(py+.95+d*.38+(dist-d)*.25,py+.95+camLiftS);camLiftS+=(camLift-camLiftS)*Math.min(1,dt*4);cy=Math.max(cy,gh(cx,cz)+.5);
      cam.position.set(cx,cy,cz);cam.lookAt(px+fx*1.5,py+.85,pz+fz*1.5)}
    sun.position.set(px+18,py+40,pz+10);sun.target.position.set(px,py,pz);
    for(const d of drops){if(!d.visible)continue;const v=d.userData;v.t-=dt*1.3;v.v.y-=9.8*dt;d.position.addScaledVector(v.v,dt);d.scale.setScalar(Math.max(.1,v.t));if(v.t<=0)d.visible=false}
    for(const n of npcs){const cd=cam.position.distanceTo(n.mk.position)>2.6;if(n.lb)n.lb.visible=cd;n.mk.visible=cd&&n.mk.userData.on!==false;n.mk.position.y=n.y+n.top+.85+Math.sin(t*3+n.X)*.05;
      if(n.id!=='sortie'&&n.id!=='tresor'){const d=Math.hypot(px-n.X,pz-n.Z);if(d<8)n.obj.rotation.y+=angD(Math.atan2(px-n.X,pz-n.Z),n.obj.rotation.y)*Math.min(1,dt*4)}}
    ducks.forEach(d=>{const v=d.userData;d.position.x=v.x+Math.sin(t*.3+v.p)*2;d.position.z=v.z+Math.cos(t*.25+v.p)*2.5;d.rotation.y=t*.3+v.p+Math.PI/2;d.position.y=WATER_R+Math.sin(t*2+v.p)*.02});
    for(const w of walkers){if(w.wait>0){w.wait-=dt;animLimbs(w.f.userData,t,false);continue}
      if(!w.path.length){const k=w.keys[Math.floor(Math.random()*w.keys.length)];w.path=G.route(P(w.f.position.x,w.f.position.z),G.NODES[k]).map(p=>W(...p));w.wait=1+Math.random()*4;continue}
      const [tx,tz]=w.path[0],dx=tx-w.f.position.x,dz=tz-w.f.position.z,d=Math.hypot(dx,dz),sp=w.sp*dt;
      if(d<=sp)w.path.shift();else{w.f.position.x+=dx/d*sp;w.f.position.z+=dz/d*sp;w.f.rotation.y+=angD(Math.atan2(dx,dz),w.f.rotation.y)*Math.min(1,dt*8)}
      w.f.position.y=gh(w.f.position.x,w.f.position.z);animLimbs(w.f.userData,t+w.sp,true,w.sp/1.6)}
    for(const c of traffic){c.s+=c.v*dt;const [x,z,y,r]=rdAt(c.s);c.g.position.set(x+Math.cos(r)*c.o,y+.06,z-Math.sin(r)*c.o);c.g.rotation.y=c.v>0?r:r+Math.PI}
    {const A=arr;if(A.s<0){A.wait-=dt;if(A.wait<=0){A.s=0;A.said=false;A.pause=0;A.g.visible=true}}
     else{let v=A.s<ARR.stop-30?12:A.s<ARR.stop?4:2.2;
       if(A.s>=ARR.stop-1&&A.s<ARR.stop+.5&&(A.pause||0)<2){A.pause=(A.pause||0)+dt;v=0}
       const [x,z,r]=arrAt(A.s),fx2=Math.sin(r),fz2=Math.cos(r),dxp=px-x,dzp=pz-z,ahead=dxp*fx2+dzp*fz2,side=Math.abs(dxp*fz2-dzp*fx2);
       if(mode==='walk'&&ahead>0&&ahead<6&&side<2.2&&A.s>ARR.stop-5){v=0;if(!A.said&&!busy()){A.said=true;G.say([['Attention, une voiture !','fr',1.1]])}}
       A.s+=v*dt;A.g.position.set(x,gh(x,z)+.02,z);A.g.rotation.y=r;
       if(A.s>=ARR.total){A.s=-1;A.wait=50+Math.random()*30;A.g.visible=false}}
     const near=A.s>0&&Math.abs(A.s-ARR.stop)<10;const arm=barrier.userData.arm;arm.rotation.x+=((near?-1.35:0)-arm.rotation.x)*Math.min(1,dt*3)}
    if(trainS<0){trainWait-=dt;if(trainWait<=0){trainS=0;trainSaid=false}}else{trainS+=7*dt;if(trainS-cars.length*CARL>LEN){trainS=-1;trainWait=45+Math.random()*30}}
    train.visible=trainS>=0;
    if(train.visible){cars.forEach((c,i)=>{const s=trainS-i*CARL;c.visible=s>0&&s<LEN;if(c.visible){const [x,z,r,y]=railAt(s);c.position.set(x,y,z);c.rotation.y=r}});
      const [tx,tz]=railAt(trainS);if(!trainSaid&&Math.hypot(tx-px,tz-pz)<45&&!busy()){trainSaid=true;G.say([['Tchou tchou ! Le train de l’Ardèche !','fr',1]])}}
    if(mode==='walk'&&moving&&t-lastSay>1.1){const [x,y]=P(px,pz);for(const [n,qx,qy] of G.PITCHES){if(Math.abs(qx-x)<30&&Math.abs(qy-y)<36){if(n!==lastPitch){lastPitch=n;lastSay=t;G.say([[n===G.S.pitch?'Numéro '+G.numFR(n)+' ! Chez moi !':G.numFR(n)+' !','fr',1.2]])}break}}}
    const nb=mode!=='walk'||(moving&&!path&&!turning)?null:nearest();
    if(nb&&!path){if(talk.dataset.id!==nb.id){talk.dataset.id=nb.id;talk.textContent=nb.name}talk.hidden=false}else{talk.hidden=true;talk.dataset.id=''}
    updAct();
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
    const done=G.S.done,pc=G.pieceCount();chest.visible=pc>=9;const qc=G.questCur&&G.questCur();
    for(const n of npcs){
      if(n.id==='sortie'){n.mk.userData.on=false;continue}
      if(n.id==='tresor'){n.mk.userData.on=chest.visible&&!G.S.treasure;continue}
      const all=(G.visActs?G.visActs(n.loc):n.loc.acts).every(a=>done[a]);n.mk.userData.on=true;const isQ=qc&&qc.loc===n.id;const want=isQ?'?':all?'★':'!';
      if(n.mk.userData.t!==want){const nm=mark(want,isQ?'#ffd23f':all?'#e0a526':'#ff4b3e');n.mk.material=nm.material;n.mk.userData.t=want}
      n.mk.scale.setScalar(isQ?.8:.5);
    }
    questN=qc?npcs.find(n=>n.id===qc.loc)||null:null;
  }
  refresh();
  const loadEl=root.querySelector('#w3load');setTimeout(()=>loadEl.remove(),600);

  return{
    show(){root.hidden=false;setFromState();refresh();lastPitch=0;if(!running){running=true;frame.last=0;raf=requestAnimationFrame(frame)}},
    hide(){root.hidden=true;running=false;cancelAnimationFrame(raf);stopMove()},
    refresh,
    zoom(f){if(camMode==='pov'){fovPov=Math.max(45,Math.min(85,fovPov/f));cam.fov=fovPov;cam.updateProjectionMatrix()}else dist=Math.max(2.4,Math.min(10,dist/f))},
    goTo(id){goTo(id)},
    setCam(m){setCam(m)},
    jump(k){startJump(k)},
    debug(){return {arr:+arr.s.toFixed(1),p:P(px,pz),y:+py.toFixed(2),mode,cam:camMode,face:+face.toFixed(2),act:actB.hidden?'':actB.textContent,talk:talk.hidden?'':talk.textContent,info:renderer.info.render}},
    teleport(x,y,f){[px,pz]=W(x,y);py=gh(px,pz);if(f!==undefined){face=f;camYaw=f}path=null;setMode('walk')},
    get active(){return running}
  };
}
