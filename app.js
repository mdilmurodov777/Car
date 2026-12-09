'use strict';
const $=s=>document.querySelector(s),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),rnd=(a,b)=>a+Math.random()*(b-a);
/* ---------- SAVE ---------- */
let SAVE;try{SAVE=JSON.parse(localStorage.getItem('ucs3d')||'{}')}catch(e){SAVE={}}
SAVE.tune=SAVE.tune||{};SAVE.set=Object.assign({q:'high',fps:60,vol:.7,mus:.25,sens:1,ctl:'key'},SAVE.set);
const S=SAVE.set,save=()=>{try{localStorage.setItem('ucs3d',JSON.stringify(SAVE))}catch(e){}};
/* ---------- DATA ---------- */
// brand,name,color,topSpeed m/s,accel,type,lengthScale
const CARS=[['BMW','M5 F90',0x1d4ed8,78,15,'sedan',1],['BMW','M5 F10',0x6b7280,72,13,'sedan',1],['BMW','M4',0xf59e0b,75,14,'coupe',.96],['BMW','M3',0x10b981,74,14,'sedan',.95],['BMW','M8',0xdc2626,80,16,'coupe',1.03],
['Mercedes-Benz','E63 AMG',0x9ca3af,80,15,'sedan',1.02],['Mercedes-Benz','C63 AMG',0x111827,77,14.5,'sedan',.97],['Mercedes-Benz','S-Class',0x0f172a,70,11,'sedan',1.12],['Mercedes-Benz','G63 AMG',0x374151,65,12,'suv',.93],['Mercedes-Benz','AMG GT',0xfacc15,85,16,'coupe',1.0],
['Chevrolet','Malibu Premier 2',0xe5e7eb,58,8,'sedan',1],['Chevrolet','Camaro',0xf97316,72,14,'coupe',1.02],['Chevrolet','Corvette',0x2563eb,82,16,'coupe',.98],['Chevrolet','Tahoe',0x1f2937,56,9,'suv',1.1],
['Dodge','Charger SRT',0x7c3aed,76,15,'sedan',1.05],['Dodge','Challenger',0xbe123c,75,15,'coupe',1.08],['Dodge','Durango',0x4b5563,62,11,'suv',1.02]];
const TYPES={sedan:{l:4.9,w:1.9,h:.5,ch:.5,lift:0},coupe:{l:4.6,w:1.95,h:.46,ch:.4,lift:0},suv:{l:4.9,w:2.05,h:.8,ch:.7,lift:.2}};
const SIL={sedan:'M4 36V28L24 24 38 12H78L96 24 116 28V36Z',coupe:'M4 36V29L30 24 48 14H76L98 25 116 29V36Z',suv:'M4 36V22L16 10H94L108 22 116 26V36Z'};
const NEON=['#000000','#00e5ff','#ff2bd6','#39ff14','#ff2020'];
const defT=i=>({color:'#'+CARS[i][2].toString(16).padStart(6,'0'),rim:'#c9ced6',wheel:0,tire:0,spoiler:0,bumper:0,hood:0,neon:0,tint:.7,int:'#2a2a2a',engine:0,turbo:0,brakes:0,susp:0,exhaust:0});
const WX={sunny:{n:'Sunny',i:'☀️',sky:[0x2f7fd6,0xbcdcf5],fog:.0005,sun:3,hemi:.7,grip:1,rain:0,snow:0,cloud:.2,wet:0,fl:0},
cloudy:{n:'Cloudy',i:'🌤️',sky:[0x7d8fa3,0xb9c3cc],fog:.0008,sun:1.3,hemi:.8,grip:1,rain:0,snow:0,cloud:.9,wet:0,fl:0},
rain:{n:'Rain',i:'🌧️',sky:[0x4d5966,0x7d8791],fog:.0015,sun:.7,hemi:.7,grip:.78,rain:1,snow:0,cloud:1,wet:1,fl:0},
storm:{n:'Storm',i:'⛈️',sky:[0x262d36,0x4a525c],fog:.0021,sun:.4,hemi:.5,grip:.66,rain:2,snow:0,cloud:1,wet:1,fl:1},
snow:{n:'Snow',i:'❄️',sky:[0x9aa8b6,0xdfe6ec],fog:.002,sun:1,hemi:.9,grip:.5,rain:0,snow:1,cloud:1,wet:0,fl:0},
fog:{n:'Fog',i:'🌫️',sky:[0x9ea6ac,0xc3c9cd],fog:.0095,sun:.9,hemi:.8,grip:.92,rain:0,snow:0,cloud:.6,wet:0,fl:0}};
const WK=Object.keys(WX);
/* ---------- RENDERER / SCENE ---------- */
const R=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.05;R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;
$('#game').appendChild(R.domElement);
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(65,1,.1,1800);
scene.fog=new THREE.FogExp2(0xbcdcf5,.0005);
const hemi=new THREE.HemisphereLight(0xffffff,0x556644,.7),sun=new THREE.DirectionalLight(0xfff0d8,3);
sun.castShadow=true;const sc=sun.shadow.camera;sc.left=sc.bottom=-50;sc.right=sc.top=50;sc.near=1;sc.far=260;
scene.add(hemi,sun,sun.target);
const skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{top:{value:new THREE.Color()},bot:{value:new THREE.Color()}},
vertexShader:'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
fragmentShader:'uniform vec3 top,bot;varying vec3 p;void main(){float h=clamp(normalize(p).y*1.6+.1,0.,1.);gl_FragColor=vec4(mix(bot,top,pow(h,.6)),1.);}'});
const sky=new THREE.Mesh(new THREE.SphereGeometry(1400,24,16),skyMat);sky.renderOrder=-1;scene.add(sky);
const envScene=new THREE.Scene();envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50,16,12),skyMat));
const pmrem=new THREE.PMREMGenerator(R);let envRT=null;
function ctex(w,h,fn,rx=1,ry=1){const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx,ry);t.anisotropy=8;return t}
const noise=(x,w,h,base,n,a=.12)=>{x.fillStyle=base;x.fillRect(0,0,w,h);for(let i=0;i<n;i++){x.fillStyle=Math.random()<.5?`rgba(255,255,255,${Math.random()*a})`:`rgba(0,0,0,${Math.random()*a})`;x.fillRect(Math.random()*w,Math.random()*h,1+Math.random()*2,1+Math.random()*2)}};
const glowTex=ctex(64,64,x=>{const g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64)});
/* clouds + sun */
const clouds=[];for(let i=0;i<22;i++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,transparent:true,depthWrite:false,fog:false,opacity:.5}));s.scale.set(rnd(250,500),rnd(80,160),1);s.userData.p=[rnd(-900,900),rnd(180,320),rnd(-900,900)];scene.add(s);clouds.push(s)}
const sunSpr=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:0xfff2b0,transparent:true,depthWrite:false,fog:false}));sunSpr.scale.set(260,260,1);scene.add(sunSpr);
/* particles: sprite pool (smoke/dust/spray) */
const PP=[];for(let i=0;i<140;i++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,transparent:true,depthWrite:false,opacity:0}));s.visible=false;s.userData={l:0,m:1,vx:0,vy:0,vz:0,sz:1};scene.add(s);PP.push(s)}
let pi=0;const puff=(x,y,z,vx,vy,vz,sz,col,life)=>{const s=PP[pi++%PP.length],u=s.userData;s.position.set(x,y,z);s.material.color.set(col);Object.assign(u,{l:life,m:life,vx,vy,vz,sz});s.visible=true};
function pUpd(dt){for(const s of PP){const u=s.userData;if(u.l<=0){s.visible=false;continue}u.l-=dt;s.position.x+=u.vx*dt;s.position.y+=u.vy*dt;s.position.z+=u.vz*dt;const k=1-u.l/u.m;s.scale.setScalar(u.sz*(1+k*2));s.material.opacity=.45*(1-k)}}
/* rain & snow */
const NR=2400,rainPos=new Float32Array(NR*6),rainG=new THREE.BufferGeometry();rainG.setAttribute('position',new THREE.BufferAttribute(rainPos,3));
const rainL=new THREE.LineSegments(rainG,new THREE.LineBasicMaterial({color:0xbfd0e0,transparent:true,opacity:.5,fog:false}));rainL.frustumCulled=false;rainL.visible=false;scene.add(rainL);
const rw=[];for(let i=0;i<NR;i++)rw.push([rnd(-30,30),rnd(-12,22),rnd(-30,30)]);
const NS=2200,snowPos=new Float32Array(NS*3),snowG=new THREE.BufferGeometry();snowG.setAttribute('position',new THREE.BufferAttribute(snowPos,3));
const snowP=new THREE.Points(snowG,new THREE.PointsMaterial({color:0xffffff,size:.18,transparent:true,opacity:.9}));snowP.frustumCulled=false;snowP.visible=false;scene.add(snowP);
const sw=[];for(let i=0;i<NS;i++)sw.push([rnd(-35,35),rnd(-12,22),rnd(-35,35)]);
/* ---------- MATERIAL REGISTRY (weather tint) ---------- */
let M={},BM=[];const whiteC=new THREE.Color(1,1,1);
function stdm(k,c,r,ud={},o={}){const m=new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:r},o));m.userData=Object.assign({base:new THREE.Color(c)},ud);M[k]=m;return m}
/* ---------- WORLD ---------- */
let world=null,OB=[],ST=[],mapName='city',BND=560,SURF=()=>1;
const fx=z=>70*Math.sin(z/180);
const mk=(g,m,x,y,z,p,sh=true)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=sh;o.receiveShadow=true;if(p)p.add(o);return o};
const BXG=(w,h,l)=>new THREE.BoxGeometry(w,h,l);
function ob(x,z,hw,hd){OB.push([x-hw,z-hd,x+hw,z+hd])}
function station(x,z,p){const w=new THREE.Group();w.position.set(x,0,z);p.add(w);const wh=stdm('stw'+ST.length,0xeeeeee,.5),rd=stdm('str'+ST.length,0xd62828,.5);
mk(BXG(16,.6,10),wh,0,5.5,0,w);mk(BXG(16.2,.3,10.2),rd,0,5.1,0,w);
for(const[a,b]of[[-7,-4],[7,-4],[-7,4],[7,4]]){mk(BXG(.5,5.5,.5),wh,a,2.75,b,w)}
for(const a of[-4,0,4]){mk(BXG(.9,1.7,.6),rd,a,.85,0,w);ob(x+a,z,.7,.5)}
const t=ctex(256,96,(c,W,H)=>{c.fillStyle='#0a7d3a';c.fillRect(0,0,W,H);c.fillStyle='#fff';c.font='bold 56px sans-serif';c.textAlign='center';c.fillText('FUEL',W/2,66)});
mk(BXG(.4,10,.4),wh,-9,5,0,w);mk(new THREE.PlaneGeometry(5,1.9),new THREE.MeshBasicMaterial({map:t}),-9,9.5,.25,w,false);
ST.push([x,z]);for(const[a,b]of[[-7,-4],[7,-4],[-7,4],[7,4]])ob(x+a,z+b,.4,.4)}
function forest(p,n,rej,leaf=0x2f7d32){const tg=new THREE.CylinderGeometry(.25,.35,2.4,6),cg=new THREE.ConeGeometry(2,6,7);
const tm=stdm('trunk'+Math.random(),0x5a3d24,.9),lm=stdm('leaf'+Math.random(),leaf,.85,{snow:.6});
const ti=new THREE.InstancedMesh(tg,tm,n),ci=new THREE.InstancedMesh(cg,lm,n);ti.castShadow=ci.castShadow=true;let k=0;const m4=new THREE.Matrix4(),q=new THREE.Quaternion(),sc=new THREE.Vector3(),ps=new THREE.Vector3();
for(let i=0;i<n*3&&k<n;i++){const x=rnd(-BND,BND),z=rnd(-BND,BND);if(rej(x,z))continue;const s=rnd(.8,1.7);sc.set(s,s,s);ps.set(x,1.2*s,z);ti.setMatrixAt(k,m4.compose(ps,q,sc));ps.set(x,4.2*s,z);ci.setMatrixAt(k,m4.compose(ps,q,sc));ob(x,z,.5,.5);k++}
ti.count=ci.count=k;p.add(ti,ci)}
function flowers(p,n,rej){const g=new THREE.SphereGeometry(.2,6,4),im=new THREE.InstancedMesh(g,new THREE.MeshStandardMaterial({roughness:.7}),n),m4=new THREE.Matrix4();const cols=[0xff4d6d,0xffd23f,0xffffff,0xb388ff,0xff9f1c];let k=0;
for(let i=0;i<n*2&&k<n;i++){const x=rnd(-BND,BND),z=rnd(-BND,BND);if(rej(x,z))continue;im.setMatrixAt(k,m4.makeTranslation(x,.2,z));im.setColorAt(k,new THREE.Color(cols[k%5]));k++}im.count=k;p.add(im);
const gg=new THREE.ConeGeometry(.25,.9,4),gi=new THREE.InstancedMesh(gg,new THREE.MeshStandardMaterial({color:0x4c9a2a}),n);k=0;
for(let i=0;i<n*2&&k<n;i++){const x=rnd(-BND,BND),z=rnd(-BND,BND);if(rej(x,z))continue;gi.setMatrixAt(k++,m4.makeTranslation(x,.45,z))}gi.count=k;p.add(gi)}
function groundPlane(p,color,tx,rep,size=2600){const t=ctex(256,256,(c,w,h)=>noise(c,w,h,tx,3500,.18),rep,rep);const m=stdm('ground',color,.95,{wet:1,snow:.95},{map:t});const g=mk(new THREE.PlaneGeometry(size,size),m,0,0,0,p,false);g.rotation.x=-Math.PI/2;return g}
function mountains(p,n,r0,col=0x6b6f73){const m=stdm('rock',col,.95,{snow:.85});for(let i=0;i<n;i++){const a=i/n*6.283+rnd(-.1,.1),d=rnd(r0,r0+160),h=rnd(160,380),r=rnd(140,260);mk(new THREE.ConeGeometry(r,h,8),m,Math.cos(a)*d,h/2-10,Math.sin(a)*d,p)}}
function buildMap(name){
 if(world){scene.remove(world);world.traverse(o=>{if(o.geometry)o.geometry.dispose()})}
 world=new THREE.Group();scene.add(world);OB=[];ST=[];M={};BM=[];mapName=name;
 if(name==='city'){BND=330;SURF=()=>1;
  groundPlane(world,0x555a5e,'#4a4e52',200);
  const rt=ctex(256,256,(c,w,h)=>{noise(c,w,h,'#3a3d40',5000,.15);c.fillStyle='#e8e8e8';for(let y=0;y<256;y+=32){if(Math.abs(y+8-128)>48){c.fillRect(126,y,4,16)}if(Math.abs(y+8-128)>48){c.fillRect(y,126,16,4)}}},9,9);rt.offset.set(.5,.5);
  const rm=stdm('road',0x888888,.9,{wet:1,snow:.9},{map:rt});const rp=mk(new THREE.PlaneGeometry(720,720),rm,0,.03,0,world,false);rp.rotation.x=-Math.PI/2;
  const wt=ctex(256,256,(c,w,h)=>{c.fillStyle='#b9bdc2';c.fillRect(0,0,w,h);for(let a=0;a<4;a++)for(let b=0;b<4;b++){c.fillStyle='#1b2a3a';c.fillRect(a*64+12,b*64+14,40,36)}});
  const et=ctex(256,256,(c,w,h)=>{c.fillStyle='#000';c.fillRect(0,0,w,h);for(let a=0;a<4;a++)for(let b=0;b<4;b++)if(Math.random()<.45){c.fillStyle=Math.random()<.8?'#ffd98a':'#9fd8ff';c.fillRect(a*64+12,b*64+14,40,36)}});
  const bms=[0xffffff,0xd8dde3,0xc7b9a6,0x9fb4c8,0xe4ccb0].map((c,i)=>{const m=stdm('bld'+i,c,.55,{},{map:wt,emissive:0xffffff,emissiveMap:et,emissiveIntensity:.03,metalness:.2});BM.push(m);return m});
  const conc=stdm('conc',0x8f9397,.9,{wet:1,snow:.8}),tree=[stdm('lf',0x3b8a3e,.8,{snow:.6}),stdm('tk',0x5a3d24,.9)];
  const stations=[[1,0],[-2,-1]];
  for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){const cx=i*80,cz=j*80;mk(BXG(56,.3,56),conc,cx,.15,cz,world,false);
   if(stations.some(s=>s[0]===i&&s[1]===j)){station(cx,cz,world);continue}
   const d=Math.hypot(i,j),n=Math.random()<.5?1:2;
   for(let k=0;k<n;k++){const w=n==1?rnd(30,44):rnd(18,24),dd=n==1?rnd(30,44):rnd(20,24),h=(Math.random()<.18?rnd(8,14):rnd(18,95))*(1.3-d*.12),ox=n==1?0:(k?-14:14),oz=n==1?0:rnd(-6,6),x=cx+ox,z=cz+oz;
    const g=BXG(w,h,dd),uv=g.attributes.uv;for(let f=0;f<6;f++){const sx=f<2?dd/10:w/10,sy=h/14;if(f>=2&&f<4)continue;for(let v=0;v<4;v++){const ix=f*4+v;uv.setXY(ix,uv.getX(ix)*sx,uv.getY(ix)*sy)}}
    mk(g,bms[(Math.random()*5)|0],x,h/2+.3,z,world);ob(x,z,w/2,dd/2)}
   if(Math.random()<.5){for(let t=0;t<3;t++){const x=cx+rnd(-26,26),z=cz+(Math.random()<.5?-27:27);mk(new THREE.CylinderGeometry(.2,.3,2.2,6),tree[1],x,1.2,z,world);mk(new THREE.SphereGeometry(1.6,8,6),tree[0],x,3.4,z,world)}}}
  const lm=new THREE.MeshBasicMaterial({color:0xff2222}),gm=new THREE.MeshBasicMaterial({color:0x22ff66});
  for(let i=-3;i<=2;i++)for(let j=-3;j<=2;j++){const x=i*80+40+13,z=j*80+40+13;mk(new THREE.CylinderGeometry(.15,.15,6.5,6),conc,x,3.25,z,world);const hd=mk(BXG(.5,1.3,.4),new THREE.MeshStandardMaterial({color:0x111111}),x,6.3,z,world);mk(new THREE.SphereGeometry(.17,8,6),(i+j)%2?lm:gm,x,6.65,z-.22,world,false);ob(x,z,.3,.3)}
  hemi.groundColor.set(0x666666)
 }else if(name==='out'){BND=560;SURF=(x,z)=>Math.abs(x-fx(z))<7.5?1:.62;
  groundPlane(world,0x4f8a3a,'#4a7d34',360);
  const rt=ctex(128,128,(c,w,h)=>{noise(c,w,h,'#3c3f42',2500,.15);c.fillStyle='#e6e6e6';c.fillRect(2,0,3,h);c.fillRect(w-5,0,3,h);c.fillStyle='#f5c518';c.fillRect(62,0,4,64)});
  const rm=stdm('road',0x999999,.9,{wet:1,snow:.9},{map:rt});
  for(let z=-570;z<570;z+=12){const a=fx(z),b=fx(z+12),s=mk(BXG(13,.12,12.6),rm,(a+b)/2,.06,z+6,world,false);s.rotation.y=Math.atan2(b-a,12);s.castShadow=false}
  // river + bridge
  const wm=new THREE.MeshStandardMaterial({color:0x2a6f9e,roughness:.15,metalness:.4,transparent:true,opacity:.9});mk(new THREE.PlaneGeometry(1200,32),wm,0,.04,275,world,false).rotation.x=-Math.PI/2;
  const cx=fx(275);const rail=stdm('rail',0xaaaaaa,.6);mk(BXG(16,.5,34),stdm('deck',0x777777,.8),cx,.2,275,world);for(const s of[-1,1])mk(BXG(.4,1.1,34),rail,cx+s*7.6,.9,275,world);
  OB.push([-700,259,cx-8,291],[cx+8,259,700,291]);
  // tunnel
  const tz=-300,tx=fx(tz);const mound=mk(new THREE.SphereGeometry(40,16,10,0,6.283,0,1.57),stdm('mound',0x58634f,.95,{snow:.85}),tx,0,tz,world);mound.scale.set(1.1,.8,1.6);
  const tun=mk(new THREE.CylinderGeometry(9,9,64,16,1,true,0,3.1416),new THREE.MeshStandardMaterial({color:0x2c2c2c,side:THREE.DoubleSide,roughness:.9}),tx,.1,tz,world,false);tun.rotation.set(Math.PI/2,0,0);tun.rotation.order='YXZ';tun.rotation.y=Math.PI/2*0;
  tun.rotation.set(Math.PI/2,Math.PI/2,0);tun.rotation.x=Math.PI/2;
  OB.push([tx-26,tz-32,tx-8,tz+32],[tx+8,tz-32,tx+26,tz+32]);
  mountains(world,16,650);
  for(const[a,b]of[[-250,-100],[300,-380],[-320,120],[260,180],[-200,420],[330,420],[-380,-300],[150,-480]]){mk(new THREE.ConeGeometry(70,110,8),stdm('hill'+a,0x5d7a4a,.95,{snow:.85}),a,55,b,world);ob(a,b,36,36)}
  const rj=(x,z)=>Math.abs(x-fx(z))<12||(z>255&&z<295)||(Math.abs(z+300)<45&&Math.abs(x-tx)<40);
  forest(world,380,rj);flowers(world,500,rj);
  station(fx(-150)+16,-150,world);station(fx(420)-16,420,world);
 }else{BND=520;SURF=(x,z)=>(Math.abs(x)<6||Math.abs(z)<6)?.86:.6;
  groundPlane(world,0x5f9a45,'#5b9440',300);
  const dt=ctex(128,128,(c,w,h)=>noise(c,w,h,'#8a6b45',2500,.2),6,100);const dm=stdm('dirt',0xb09070,.98,{wet:1,snow:.9},{map:dt});
  mk(BXG(11,.1,1200),dm,0,.05,0,world,false);mk(BXG(1200,.1,11),dm,0,.06,0,world,false);
  const hm=[0xe9d8b5,0xd9b8a0,0xc9d6c0,0xf0e0d0],rf=stdm('roof',0x8b3a2b,.8,{snow:.9});
  for(let i=0;i<34;i++){const alongZ=i%2,s=Math.random()<.5?-1:1,d=rnd(-300,300);if(Math.abs(d)<14)continue;const x=alongZ?s*rnd(13,20):d,z=alongZ?d:s*rnd(13,20),w=rnd(7,10),l=rnd(6,9),h=rnd(3.5,4.5);
   mk(BXG(w,h,l),stdm('hs'+i,hm[i%4],.9),x,h/2,z,world);const r=mk(new THREE.ConeGeometry(Math.max(w,l)*.78,2.6,4),rf,x,h+1.3,z,world);r.rotation.y=Math.PI/4;ob(x,z,w/2,l/2);
   mk(BXG(.3,1.1,12),stdm('fn'+i,0x8a6a45,.9),x+(alongZ?-s*(-6):0),.55,z,world);}
  for(let i=0;i<8;i++){const x=(i%2?1:-1)*rnd(90,300),z=rnd(-400,400),t=ctex(64,64,(c,w,h)=>{c.fillStyle=i%2?'#c9b24a':'#3f8f2f';c.fillRect(0,0,w,h);c.fillStyle='rgba(0,0,0,.2)';for(let y=0;y<h;y+=8)c.fillRect(0,y,w,3)},4,4);const f=mk(new THREE.PlaneGeometry(rnd(60,120),rnd(60,120)),new THREE.MeshStandardMaterial({map:t,roughness:.95}),x,.04,z,world,false);f.rotation.x=-Math.PI/2}
  mountains(world,12,640,0x76806f);
  const rj=(x,z)=>Math.abs(x)<10||Math.abs(z)<10||(Math.abs(x)<26&&Math.abs(z)<340&&Math.random()<.6);
  forest(world,150,rj,0x4a9a3a);flowers(world,700,rj);station(-24,-36,world);station(60,30,world);
 }
 applyWx();
}
/* ---------- CAR MODEL ---------- */
const car={idx:0,t:null,x:0,z:0,h:0,vx:0,vz:0,v:0,fuel:1,gear:1,rpm:900,auto:true,steer:0,ind:0,lights:0,door:0,trunk:0,hood:0,win:0,wip:0,ax:0,yaw:0,m:null,slip:0,th:0,br:0};
const A={door:0,trunk:0,hood:0,win:0};
function buildCar(i,t){
 const d=CARS[i],T=TYPES[d[5]],L=T.l*d[6],W=T.w,root=new THREE.Group(),ch=new THREE.Group();root.add(ch);const o={root,ch,front:[],spin:[],doors:[],panes:[],tails:[],heads:[],indL:[],indR:[],spots:[]};
 const paint=new THREE.MeshStandardMaterial({color:t.color,metalness:.9,roughness:.2}),dark=new THREE.MeshStandardMaterial({color:0x0b0b0b,roughness:.6,metalness:.3});
 const glass=new THREE.MeshStandardMaterial({color:0x0d1a24,metalness:1,roughness:.05,transparent:true,opacity:.3+.65*t.tint});
 const gy=.3+T.lift-.025*t.susp,bt=gy+T.h,rr=.34+(T.lift?.07:0)+.02*t.tire;
 mk(BXG(W,T.h,L),paint,0,gy+T.h/2,0,ch);
 mk(BXG(W*.9,T.ch,L*.45),glass,0,bt+T.ch/2,-L*.055,ch);mk(BXG(W*.92,.06,L*.4),paint,0,bt+T.ch+.03,-L*.07,ch);
 const hp=new THREE.Group();hp.position.set(0,bt,L*.17);ch.add(hp);mk(BXG(W*.96,.05,L*.33),paint,0,.025,L*.165,hp);o.hood=hp;
 if(t.hood==1)mk(BXG(.5,.1,.6),dark,0,.1,L*.2,hp);if(t.hood==2){mk(BXG(.18,.055,L*.33),dark,-.3,.04,L*.165,hp);mk(BXG(.18,.055,L*.33),dark,.3,.04,L*.165,hp)}
 const tp=new THREE.Group();tp.position.set(0,bt,-L*.28);ch.add(tp);mk(BXG(W*.96,.05,L*.22),paint,0,.025,-L*.11,tp);o.trunk=tp;
 for(const s of[1,-1]){const dp=new THREE.Group();dp.position.set(s*W/2,0,L*.12);ch.add(dp);mk(BXG(.06,T.h*.92,L*.3),paint,0,gy+T.h/2,-L*.15,dp);
  const pn=mk(BXG(.04,T.ch*.9,L*.28),glass,0,bt+T.ch/2,-L*.15,dp,false);pn.userData={y0:pn.position.y,h:T.ch*.9};o.doors.push(dp);o.panes.push(pn)}
 for(const sx of[1,-1])for(const sz of[1,-1]){const wp=new THREE.Group();wp.position.set(sx*(W/2-.1),rr,sz*L*.31);root.add(wp);const sp=new THREE.Group();wp.add(sp);
  const tg=new THREE.CylinderGeometry(rr,rr,.28,24);tg.rotateZ(Math.PI/2);mk(tg,new THREE.MeshStandardMaterial({color:t.tire==1?0x151515:0x1c1c1c,roughness:.9}),0,0,0,sp);
  const rg=new THREE.CylinderGeometry(rr*.65,rr*.65,.3,[5,6,12][t.wheel]);rg.rotateZ(Math.PI/2);mk(rg,new THREE.MeshStandardMaterial({color:t.rim,metalness:1,roughness:.2}),0,0,0,sp);
  if(sz>0)o.front.push(wp);o.spin.push([sp,rr])}
 const hm=new THREE.MeshStandardMaterial({color:0xffffff,emissive:0xfff2cc,emissiveIntensity:.3}),tm=new THREE.MeshStandardMaterial({color:0x550000,emissive:0xff0000,emissiveIntensity:.4}),im=()=>new THREE.MeshStandardMaterial({color:0x553300,emissive:0xff9900,emissiveIntensity:0});
 for(const s of[1,-1]){o.heads.push(mk(BXG(.4,.12,.06),hm,s*W*.33,gy+T.h*.72,L/2,ch,false));o.tails.push(mk(BXG(.45,.1,.06),tm,s*W*.33,gy+T.h*.72,-L/2,ch,false));
  const f=mk(BXG(.18,.08,.06),im(),s*W*.45,gy+T.h*.5,L/2,ch,false),b=mk(BXG(.18,.08,.06),im(),s*W*.45,gy+T.h*.5,-L/2,ch,false);(s>0?o.indL:o.indR).push(f,b);
  const sp=new THREE.SpotLight(0xfff4d6,0,70,.5,.5);sp.position.set(s*W*.33,gy+T.h*.7,L/2);const tg=new THREE.Object3D();tg.position.set(s*W*.33,.6,L/2+20);ch.add(sp,tg);sp.target=tg;o.spots.push(sp)}
 if(t.spoiler==1)mk(BXG(W*.8,.06,.4),paint,0,bt+.1,-L*.46,ch);
 if(t.spoiler==2){mk(BXG(W*.95,.06,.5),dark,0,bt+.55,-L*.47,ch);for(const s of[-1,1])mk(BXG(.06,.5,.3),dark,s*W*.3,bt+.28,-L*.47,ch)}
 if(t.bumper>=1)mk(BXG(W*.95,.07,.4),dark,0,gy-.02,L/2+.05,ch);if(t.bumper==2){mk(BXG(W*.7,.12,.35),dark,0,gy,-L/2-.02,ch)}
 for(let k=0;k<2+t.exhaust;k++){const e=new THREE.CylinderGeometry(.05,.05,.3,8);e.rotateX(Math.PI/2);mk(e,new THREE.MeshStandardMaterial({color:0xbbbbbb,metalness:1,roughness:.2}),(k-(1+t.exhaust)/2)*.3,gy+.05,-L/2-.05,ch)}
 mk(BXG(W*.88,.2,.5),new THREE.MeshStandardMaterial({color:t.int,roughness:.7}),0,bt+.15,L*.14,ch,false);
 for(const s of[-1,1])mk(BXG(.45,.5,.5),new THREE.MeshStandardMaterial({color:t.int,roughness:.8}),s*W*.22,bt+.15,-L*.08,ch,false);
 const sw=new THREE.Mesh(new THREE.TorusGeometry(.17,.02,8,18),new THREE.MeshStandardMaterial({color:0x111111}));sw.position.set(W*.22,bt+.34,L*.07);sw.rotation.x=-1.1;const sg=new THREE.Group();sg.position.copy(sw.position);sw.position.set(0,0,0);sg.add(sw);ch.add(sg);o.sw=sg;
 const wps=new THREE.Group();wps.position.set(0,bt+.03,L*.17);ch.add(wps);mk(BXG(.55,.02,.03),dark,.3,0,0,wps,false);mk(BXG(.55,.02,.03),dark,-.3,0,0,wps,false);o.wip=wps;
 if(t.neon){const nc=NEON[t.neon];o.neon=new THREE.PointLight(nc,2.5,7);o.neon.position.set(0,.2,0);root.add(o.neon);const gm=new THREE.Mesh(new THREE.PlaneGeometry(W+.6,L+.6),new THREE.MeshBasicMaterial({color:nc,transparent:true,opacity:.4,blending:THREE.AdditiveBlending,depthWrite:false}));gm.rotation.x=-Math.PI/2;gm.position.y=.06;root.add(gm)}
 o.eye=new THREE.Vector3(W*.22,bt+T.ch*.62,-L*.04);o.seat=new THREE.Vector3(W*.22,bt+T.ch*.42,-L*.12);o.hoodC=new THREE.Vector3(0,bt+.35,L*.3);o.L=L;o.W=W;o.bt=bt;o.exh=new THREE.Vector3(0,gy+.05,-L/2-.2);
 return o}
function setCar(i,keep){const was=car.m;if(was){scene.remove(was.root)}car.idx=i;car.t=Object.assign(defT(i),SAVE.tune[i]||{});car.m=buildCar(i,car.t);scene.add(car.m.root);if(!keep){car.vx=car.vz=car.v=0}SAVE.car=i;save()}
function tune(k,v){car.t[k]=(k=='color'||k=='rim'||k=='int')?v:Number(v);SAVE.tune[car.idx]=car.t;save();setCar(car.idx,true)}
/* ---------- WEATHER ---------- */
let wx='sunny',NIGHT=false,flashT=0,nextFl=5;
function applyWx(){const W=WX[wx],dk=NIGHT?.07:1;
 const top=new THREE.Color(W.sky[0]).multiplyScalar(dk),bot=new THREE.Color(W.sky[1]).multiplyScalar(dk);if(NIGHT){top.add(new THREE.Color(.005,.01,.04));bot.add(new THREE.Color(.01,.015,.05))}
 skyMat.uniforms.top.value.copy(top);skyMat.uniforms.bot.value.copy(bot);scene.fog.color.copy(bot);scene.fog.density=W.fog*(NIGHT?1.4:1);
 sun.intensity=W.sun*(NIGHT?.05:1);hemi.intensity=W.hemi*(NIGHT?.2:1);sun.color.set(NIGHT?0x8899ff:0xfff0d8);
 for(const k in M){const m=M[k],u=m.userData;m.color.copy(u.base).multiplyScalar(1-.4*(u.wet?W.wet:0)).lerp(whiteC,(u.snow||0)*W.snow);if(u.wet)m.roughness=.95-.7*W.wet}
 for(const m of BM)m.emissiveIntensity=NIGHT?1.6:.03;
 clouds.forEach(c=>{c.material.opacity=W.cloud*.55;c.material.color.copy(bot).multiplyScalar(wx=='storm'?.5:1.1).lerp(whiteC,wx=='storm'?0:.5)});
 sunSpr.visible=!NIGHT&&W.cloud<.7;rainL.visible=W.rain>0;snowP.visible=W.snow>0;
 if(envRT)envRT.dispose();envRT=pmrem.fromScene(envScene);scene.environment=envRT.texture;
 if(car.m&&(NIGHT||wx=='fog'||wx=='storm'))car.lights=Math.max(car.lights,1);
 document.querySelectorAll('[data-w]').forEach(b=>b.style.outline=b.dataset.w===wx?'2px solid #37d6ff':'none')}
function setWx(k){wx=k;applyWx();msg(WX[k].i+' '+WX[k].n)}
function wxFx(dt){const W=WX[wx],c=cam.position;
 if(W.rain){const sp=W.rain>1?42:34,a=rainPos;for(let i=0;i<NR;i++){const p=rw[i];p[1]-=sp*dt;if(p[1]<-12)p[1]+=34;p[0]=c.x+(((p[0]-c.x+30)%60)+60)%60-30;p[2]=c.z+(((p[2]-c.z+30)%60)+60)%60-30;const y=c.y+p[1];a[i*6]=p[0];a[i*6+1]=y;a[i*6+2]=p[2];a[i*6+3]=p[0]+.1;a[i*6+4]=y-.8;a[i*6+5]=p[2]}rainG.attributes.position.needsUpdate=true}
 if(W.snow){const a=snowPos,t=perf*.001;for(let i=0;i<NS;i++){const p=sw[i];p[1]-=2.2*dt;if(p[1]<-12)p[1]+=34;p[0]=c.x+(((p[0]-c.x+35+Math.sin(t+i)*.01)%70)+70)%70-35;p[2]=c.z+(((p[2]-c.z+35)%70)+70)%70-35;a[i*3]=p[0];a[i*3+1]=c.y+p[1];a[i*3+2]=p[2]}snowG.attributes.position.needsUpdate=true}
 if(W.fl&&!NIGHT){nextFl-=dt;if(nextFl<0){flashT=.18;nextFl=rnd(4,11);setTimeout(thunder,rnd(400,1500))}}
 if(flashT>0){flashT-=dt;hemi.intensity=W.hemi+4*Math.max(0,flashT/.18)}else if(W.fl)hemi.intensity=W.hemi*(NIGHT?.2:1);
 const cp=cam.position,sd=new THREE.Vector3(.5,.7,.4).normalize();sunSpr.position.copy(cp).addScaledVector(sd,1100);clouds.forEach(s=>s.position.set(cp.x+s.userData.p[0],s.userData.p[1],cp.z+s.userData.p[2]));sky.position.copy(cp)}
/* ---------- AUDIO ---------- */
let AC=null;const AU={};
function audioInit(){if(AC)return;try{AC=new(window.AudioContext||window.webkitAudioContext)()}catch(e){return}
 const mg=AC.createGain();mg.connect(AC.destination);AU.m=mg;
 AU.o1=AC.createOscillator();AU.o1.type='sawtooth';AU.o2=AC.createOscillator();AU.o2.type='square';AU.ef=AC.createBiquadFilter();AU.ef.type='lowpass';AU.eg=AC.createGain();AU.eg.gain.value=0;
 AU.o1.connect(AU.ef);AU.o2.connect(AU.ef);AU.ef.connect(AU.eg);AU.eg.connect(mg);AU.o1.start();AU.o2.start();
 AU.ot=AC.createOscillator();AU.tg=AC.createGain();AU.tg.gain.value=0;AU.ot.connect(AU.tg);AU.tg.connect(mg);AU.ot.start();
 const nb=AC.createBuffer(1,AC.sampleRate*2,AC.sampleRate),nd=nb.getChannelData(0);for(let i=0;i<nd.length;i++)nd[i]=Math.random()*2-1;AU.nb=nb;
 const nz=(f,ty)=>{const s=AC.createBufferSource();s.buffer=nb;s.loop=true;const fl=AC.createBiquadFilter();fl.type=ty;fl.frequency.value=f;const g=AC.createGain();g.gain.value=0;s.connect(fl);fl.connect(g);g.connect(mg);s.start();return g};
 AU.sk=nz(1800,'bandpass');AU.rn=nz(3500,'highpass');AU.wd=nz(500,'lowpass');
 AU.mu=AC.createGain();AU.mu.connect(AC.destination);[220,277.2,329.6,440].forEach(f=>{const o=AC.createOscillator();o.frequency.value=f;o.connect(AU.mu);o.start()})}
function thunder(){if(!AC)return;const s=AC.createBufferSource();s.buffer=AU.nb;const f=AC.createBiquadFilter();f.type='lowpass';f.frequency.value=220;const g=AC.createGain();g.gain.setValueAtTime(.9*S.vol,AC.currentTime);g.gain.exponentialRampToValueAtTime(.001,AC.currentTime+2.5);s.connect(f);f.connect(g);g.connect(AC.destination);s.start();s.stop(AC.currentTime+2.6)}
let hornO=null;function horn(on){if(!AC)return;if(on&&!hornO){hornO=[420,530].map(f=>{const o=AC.createOscillator();o.type='square';o.frequency.value=f;const g=AC.createGain();g.gain.value=.08*S.vol;o.connect(g);g.connect(AC.destination);o.start();return o})}else if(!on&&hornO){hornO.forEach(o=>o.stop());hornO=null}}
let birdT=3;function chirp(){const o=AC.createOscillator(),g=AC.createGain();o.frequency.setValueAtTime(2600,AC.currentTime);o.frequency.linearRampToValueAtTime(3600,AC.currentTime+.12);g.gain.setValueAtTime(.03*S.vol,AC.currentTime);g.gain.exponentialRampToValueAtTime(.001,AC.currentTime+.15);o.connect(g);g.connect(AC.destination);o.start();o.stop(AC.currentTime+.2)}
function audioUpd(dt){if(!AC)return;const T=AC.currentTime,p=.8+((car.idx*7)%5)*.08,run=state!=='pause'&&car.fuel>0;AU.m.gain.value=S.vol;AU.mu.gain.value=S.mus*.03;
 const f=(car.rpm/60)*2*p;AU.o1.frequency.setTargetAtTime(f,T,.04);AU.o2.frequency.setTargetAtTime(f/2,T,.04);AU.ef.frequency.setTargetAtTime(250+car.rpm*.45,T,.05);
 AU.eg.gain.setTargetAtTime(run&&state==='play'||state==='menu'?(.05+.1*car.th)*(1+.25*car.t.exhaust):0,T,.05);
 AU.ot.frequency.setTargetAtTime(2500+car.rpm*.4,T,.05);AU.tg.gain.setTargetAtTime(car.t.turbo&&state==='play'?car.th*.025*car.rpm/8000:0,T,.08);
 AU.sk.gain.setTargetAtTime(Math.min(.2,car.slip*.025),T,.05);AU.rn.gain.setTargetAtTime(WX[wx].rain?.06*WX[wx].rain:0,T,.3);AU.wd.gain.setTargetAtTime(Math.abs(car.v)*.0018,T,.2);
 if(mapName!=='city'&&WX[wx].cloud<.8&&!NIGHT){birdT-=dt;if(birdT<0){chirp();birdT=rnd(1.5,6)}}}
/* ---------- INPUT ---------- */
const K={},TC={};let state='menu',camMode=0,perf=0,gearTxt='N';
addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(K[k])return;K[k]=1;audioInit();if(k==='escape'||k==='p'){if(state==='play')pause();else if(state==='pause')resume();return}if(state!=='play')return;
 if(k===' ')e.preventDefault();
 const c=car;({c:()=>{camMode=(camMode+1)%5;msg(['Third Person','First Person','Driver Seat','Hood','Cinematic'][camMode])},h:()=>horn(1),l:()=>{c.lights=(c.lights+1)%3;msg(['Lights OFF','Low beam','High beam'][c.lights])},q:()=>c.ind=c.ind==1?0:1,e:()=>c.ind=c.ind==2?0:2,f:()=>c.door^=1,g:()=>c.trunk^=1,r:()=>c.hood^=1,t:()=>c.win^=1,j:()=>c.wip^=1,m:()=>{c.auto=!c.auto;msg(c.auto?'Automatic':'Manual')},z:()=>{if(!c.auto)c.gear=Math.max(1,c.gear-1)},x:()=>{if(!c.auto)c.gear=Math.min(6,c.gear+1)},n:()=>{NIGHT=!NIGHT;applyWx()},y:()=>spawn(),'1':()=>setWx(WK[0]),'2':()=>setWx(WK[1]),'3':()=>setWx(WK[2]),'4':()=>setWx(WK[3]),'5':()=>setWx(WK[4]),'6':()=>setWx(WK[5])})[k]?.()});
addEventListener('keyup',e=>{const k=e.key.toLowerCase();K[k]=0;if(k==='h')horn(0)});
document.querySelectorAll('#touch button').forEach(b=>{const k=b.dataset.k;b.addEventListener('pointerdown',e=>{TC[k]=1;audioInit();e.preventDefault()});['pointerup','pointerleave','pointercancel'].forEach(ev=>b.addEventListener(ev,()=>TC[k]=0))});
/* ---------- PHYSICS ---------- */
function spawn(){const sp={city:[40,-10,0],out:[fx(-520),-520,Math.atan2(70/180*Math.cos(-520/180),1)],village:[0,-60,0]}[mapName];car.x=sp[0];car.z=sp[1];car.h=sp[2];car.vx=car.vz=car.v=0;car.rpm=900}
function phys(dt){const d=CARS[car.idx],t=car.t,W=WX[wx];
 const L=K.a||K.arrowleft||TC.l,Rr=K.d||K.arrowright||TC.r;let th=(K.w||K.arrowup||TC.th)?1:0,br=(K.s||K.arrowdown||TC.br)?1:0;const hand=!!K[' '];
 if(car.fuel<=0)th=0;car.th=th;car.br=br;
 const sn=Math.sin(car.h),cs=Math.cos(car.h);let vf=car.vx*sn+car.vz*cs,vl=car.vx*cs-car.vz*sn;
 let g=SURF(car.x,car.z);if(t.tire==2&&g<.9)g=Math.min(1,g*1.3);g*=W.grip*(1+.03*t.susp)*(t.tire==1?1.06:1);
 const top=d[3]*(1+.04*t.engine+.06*t.turbo),ng=6,acc=d[4]*(1+.1*t.engine+.12*t.turbo)*(g<.7?.85:1);
 if(car.auto)car.gear=clamp(Math.ceil(Math.abs(vf)/top*ng*.97+.001),1,ng);
 const gt=top*car.gear/ng*1.04;let a=0;
 if(th){if(vf>=-.5)a=acc*Math.max(0,1-Math.pow(Math.max(0,vf)/gt,2))*(1.55-.1*car.gear)*(.5+.5*Math.min(1,g*1.2));}
 if(br){if(vf>.6)a-=(24+4*t.brakes)*Math.min(1,g+.2);else if(vf>-14&&car.fuel>0)a-=acc*.5}
 if(hand&&vf>0)a-=9;a-=Math.sign(vf)*(.4+.0022*vf*vf);
 const nv=vf+a*dt;vf=(vf*nv<0&&!th&&!br)?0:nv;if(!th&&!br&&Math.abs(vf)<.3)vf=0;
 const tgt=(L?1:0)-(Rr?1:0);car.steer+=(tgt-car.steer)*Math.min(1,dt*6*S.sens);
 const delta=car.steer*.52/(1+Math.abs(vf)*.035*(2-g));let yaw=vf*Math.tan(delta)/2.9;if(hand&&Math.abs(vf)>5)yaw*=1.4;car.h+=yaw*dt;
 vl*=Math.exp(-(hand?1.3:9*g*g)*dt);car.slip=Math.abs(vl)+(br&&vf>12?2.5:0)+(hand&&Math.abs(vf)>8?3:0);
 const sn2=Math.sin(car.h),cs2=Math.cos(car.h);car.vx=vf*sn2+vl*cs2;car.vz=vf*cs2-vl*sn2;car.x+=car.vx*dt;car.z+=car.vz*dt;car.ax+=(a-car.ax)*Math.min(1,dt*6);car.yaw=yaw;
 const R2=1.3;for(const o of OB){const cx=clamp(car.x,o[0],o[2]),cz=clamp(car.z,o[1],o[3]);let dx=car.x-cx,dz=car.z-cz,dd=dx*dx+dz*dz;if(dd>R2*R2)continue;if(dd<1e-6){const m=[car.x-o[0],o[2]-car.x,car.z-o[1],o[3]-car.z],mi=m.indexOf(Math.min(...m));dx=mi==0?-1:mi==1?1:0;dz=mi==2?-1:mi==3?1:0;dd=1;car.x+=dx*(m[mi]+R2);car.z+=dz*(m[mi]+R2)}else{dd=Math.sqrt(dd);dx/=dd;dz/=dd;car.x+=dx*(R2-dd);car.z+=dz*(R2-dd)}
  const vn=car.vx*dx+car.vz*dz;if(vn<0){car.vx-=vn*dx*1.35;car.vz-=vn*dz*1.35;car.vx*=.9;car.vz*=.9;if(vn<-6)msg('💥 Crash!',700)}}
 car.x=clamp(car.x,-BND,BND);car.z=clamp(car.z,-BND,BND);
 car.v=car.vx*sn2+car.vz*cs2;const ratio=Math.min(1.1,Math.abs(car.v)/(top*car.gear/ng));car.rpm+=((car.fuel>0?900+6200*ratio+th*900:0)-car.rpm)*Math.min(1,dt*8);
 car.fuel=Math.max(0,car.fuel-dt*(.0004+.0016*th*(Math.abs(car.v)/top+.3)+.00003*Math.abs(car.v)));
 gearTxt=car.fuel<=0?'—':car.v<-.5?'R':Math.abs(car.v)<.4&&!th?'N':String(car.gear);if(car.fuel<=0&&Math.abs(car.v)>1)msg('⛽ Benzin tugadi!',1500);
 for(const s of ST){const dd=Math.hypot(car.x-s[0],car.z-s[1]);if(dd<13){if(Math.abs(car.v)<4){car.fuel=Math.min(1,car.fuel+dt*.25);msg('⛽ FUEL STATION — bepul to‘ldirilmoqda',400)}else msg('⛽ Sekinlang — zapravka',400)}}
 // fx
 const m=car.m,L2=m.L;if(Math.random()<dt*30){const wet=W.wet&&Math.abs(car.v)>10,skid=car.slip>3&&Math.abs(car.v)>5,dirt=g<.9&&Math.abs(car.v)>8;if(wet||skid||dirt)for(const s of[-1,1]){const px=car.x-sn2*L2*.31+cs2*s*.9,pz=car.z-cs2*L2*.31-sn2*s*.9;puff(px,.3,pz,rnd(-1,1),wet?rnd(1,2):.8,rnd(-1,1),wet?.8:1.6,dirt?0x8b7355:wet?0xcfe3f2:0xdddddd,wet?.7:1.1)}}
 if(th&&Math.random()<dt*10)puff(car.x-sn2*(L2/2+.3),.4,car.z-cs2*(L2/2+.3),-sn2*2,.4,-cs2*2,.4,0x999999,.8)}
/* ---------- ANIM / CAMERA ---------- */
function anim(dt){const m=car.m,c=car,k=Math.min(1,dt*5),T=perf*.001;
 for(const n of['door','trunk','hood','win'])A[n]+=(c[n]-A[n])*k;
 m.doors[0].rotation.y=-A.door;m.doors[1].rotation.y=A.door;m.hood.rotation.x=-A.hood*.9;m.trunk.rotation.x=A.trunk*.9;
 m.panes.forEach(p=>{const s=1-A.win*.92;p.scale.y=s;p.position.y=p.userData.y0+(s-1)*p.userData.h/2});
 m.root.position.set(c.x,0,c.z);m.root.rotation.y=c.h;
 const sf=1/(1+.5*c.t.susp);m.ch.rotation.x+=(-c.ax*.004*sf-m.ch.rotation.x)*k;m.ch.rotation.z+=(clamp(c.yaw*c.v*.0016,-.08,.08)*sf-m.ch.rotation.z)*k;
 m.front.forEach(w=>w.rotation.y=c.steer*.45);m.spin.forEach(([s,r])=>s.rotation.x+=c.v*dt/r);m.sw.rotation.z=-c.steer*2;
 m.wip.rotation.y=c.wip?Math.sin(T*6)*.8:0;
 const bl=Math.floor(T*2.5)%2==0;m.indL.forEach(x=>x.material.emissiveIntensity=c.ind==1&&bl?4:0);m.indR.forEach(x=>x.material.emissiveIntensity=c.ind==2&&bl?4:0);
 m.tails.forEach(x=>x.material.emissiveIntensity=c.br?4:c.lights?1.3:.3);m.heads.forEach(x=>x.material.emissiveIntensity=c.lights?3:.3);
 m.spots.forEach(s=>{s.intensity=c.lights==0?0:c.lights==1?3:6;s.distance=c.lights==2?95:60});
 $('#iL').classList.toggle('on',c.ind==1&&bl);$('#iR').classList.toggle('on',c.ind==2&&bl);$('#lt').classList.toggle('on',c.lights>0);
 sun.position.set(c.x+60,c.z*0+90,c.z+40);sun.target.position.set(c.x,0,c.z)}
const tv=new THREE.Vector3(),tl=new THREE.Vector3();
function camUpd(dt){const m=car.m,sn=Math.sin(car.h),cs=Math.cos(car.h),k=1-Math.exp(-dt*6);let mode=state==='play'||state==='pause'?camMode:4,fov=65;m.root.updateMatrixWorld(true);
 if(mode==0){tv.set(car.x-sn*7.5,3.2,car.z-cs*7.5);cam.position.lerp(tv,k);tl.set(car.x+sn*3,1.3,car.z+cs*3);cam.lookAt(tl);fov=65+Math.abs(car.v)*.2}
 else if(mode<4){const p=mode==1?m.eye:mode==2?m.seat:m.hoodC;cam.position.copy(m.ch.localToWorld(tv.copy(p)));cam.lookAt(m.ch.localToWorld(tl.set(p.x-car.steer*1.2,p.y-.05,p.z+10)));fov=mode==2?85:mode==3?72:78}
 else{const a=perf*.00022*(state==='play'?2.2:1),r=state==='play'?10:8.5;tv.set(car.x+Math.cos(a)*r,1.6+Math.sin(a*1.7)*.8+(state==='play'?1.2:0),car.z+Math.sin(a)*r);cam.position.lerp(tv,state==='play'?k:1);cam.lookAt(car.x,1,car.z)}
 if(Math.abs(cam.fov-fov)>.1){cam.fov+=(fov-cam.fov)*.1;cam.updateProjectionMatrix()}
 const rainy=WX[wx].rain>0&&mode>0&&mode<4&&state!=='menu';$('#drops').className=rainy?(car.wip?'on wipe':'on'):''}
/* ---------- HUD ---------- */
const dctx=$('#dial').getContext('2d');
function hud(){const c=dctx;c.clearRect(0,0,240,240);c.lineWidth=14;c.lineCap='round';const a0=Math.PI*.75,sp=Math.PI*1.5;
 c.strokeStyle='rgba(255,255,255,.14)';c.beginPath();c.arc(120,120,100,a0,a0+sp);c.stroke();const f=Math.min(1,car.rpm/8000);c.strokeStyle=f>.85?'#ff3b3b':'#37d6ff';c.beginPath();c.arc(120,120,100,a0,a0+sp*f);c.stroke();
 c.fillStyle='#fff';c.textAlign='center';c.font='700 56px sans-serif';c.fillText(Math.round(Math.abs(car.v)*3.6),120,125);c.font='14px sans-serif';c.fillText('km/h  ·  '+Math.round(car.rpm)+' rpm',120,148);c.font='700 28px sans-serif';c.fillStyle=car.auto?'#37d6ff':'#ffb300';c.fillText(gearTxt+(car.auto?' A':' M'),120,188);
 $('#fuel i').style.height=(car.fuel*100)+'%'}
let msgT=0;function msg(t,ms=1200){const e=$('#msg');e.textContent=t;e.style.opacity=1;clearTimeout(msgT);msgT=setTimeout(()=>e.style.opacity=0,ms)}
/* ---------- UI ---------- */
const UI=$('#ui');
const sil=i=>`<svg viewBox="0 0 120 46"><path d="${SIL[CARS[i][5]]}" fill="#${(SAVE.tune[i]?.color||'#'+CARS[i][2].toString(16).padStart(6,'0')).replace('#','')}"/><circle cx="30" cy="37" r="8" fill="#111" stroke="#bbb"/><circle cx="92" cy="37" r="8" fill="#111" stroke="#bbb"/></svg>`;
const TUNE=[['color','Body color','c'],['rim','Rim color','c'],['wheel','Wheels','s',['5-spoke','6-spoke','Multi-spoke']],['tire','Tires','s',['Street','Sport','Off-road']],['spoiler','Spoiler','s',['None','Ducktail','GT wing']],['bumper','Bumpers','s',['Stock','Sport','Race']],['hood','Hood design','s',['Stock','Scoop','Stripes']],['neon','Neon','s',['Off','Cyan','Pink','Green','Red']],['tint','Window tint','r'],['int','Interior color','c'],['engine','Engine','s',['Stock','Stage 1','Stage 2','Stage 3']],['turbo','Turbo','s',['Off','On']],['brakes','Brakes','s',['Stock','Sport','Race','Carbon']],['susp','Suspension','s',['Stock','Sport','Race','Drift']],['exhaust','Exhaust sound','s',['Stock','Sport','Loud']]];
const PN={
main:()=>`<h1>ULTIMATE<br>CAR SIMULATOR</h1><button class="b pri" data-a="play">▶ PLAY GAME</button><button class="b" data-a="p:garage">CAR GARAGE</button><button class="b" data-a="p:maps">MAP SELECTION</button><button class="b" data-a="p:tune">TUNING</button><button class="b" data-a="p:weather">WEATHER</button><button class="b" data-a="p:set">SETTINGS</button>`,
garage:()=>{let h='<h2>CAR GARAGE</h2>',b='';CARS.forEach((c,i)=>{if(c[0]!==b){b=c[0];h+=`<h3>${b.toUpperCase()}</h3><div class="grid">`.replace(/^/,i?'</div>':'')}h+=`<button class="card ${i===car.idx?'on':''}" data-a="car:${i}">${sil(i)}<b>${c[1]}</b>${Math.round(c[3]*3.6)} km/h</button>`});return h+'</div><button class="b" data-a="p:main">← BACK</button>'},
maps:()=>`<h2>MAP SELECTION</h2>${[['city','CITY','Katta zamonaviy shahar, osmono‘par binolar, svetoforlar'],['out','OUT OF CITY','Magistral yo‘l, tog‘lar, o‘rmon, ko‘prik va tunnel'],['village','VILLAGE','Qishloq uylari, tuproq yo‘l, bog‘lar va dalalar']].map(m=>`<button class="b ${mapName===m[0]?'pri':''}" data-a="map:${m[0]}">${m[1]}<br><small style="font-weight:400;letter-spacing:0">${m[2]}</small></button>`).join('')}<button class="b" data-a="p:main">← BACK</button>`,
tune:()=>`<h2>TUNING — ${CARS[car.idx][1]}</h2>`+TUNE.map(([k,n,ty,o])=>`<div class="row"><span>${n}</span>${ty=='c'?`<input type="color" data-t="${k}" value="${car.t[k]}">`:ty=='r'?`<input type="range" min="0" max="1" step=".05" data-t="${k}" value="${car.t[k]}">`:`<select data-t="${k}">${o.map((x,i)=>`<option value="${i}" ${car.t[k]==i?'selected':''}>${x}</option>`).join('')}</select>`}</div>`).join('')+`<button class="b" data-a="treset">RESET</button><button class="b" data-a="p:main">← BACK (avto-saqlanadi)</button>`,
weather:()=>`<h2>WEATHER</h2><div class="grid">${WK.map(k=>`<button class="card" data-w="${k}" data-a="wx:${k}" style="font-size:16px;padding:14px">${WX[k].i}<b>${WX[k].n}</b></button>`).join('')}</div><button class="b" data-a="night">🌙 DAY / NIGHT</button><button class="b" data-a="p:main">← BACK</button>`,
set:()=>{const o=(a,v)=>a.map(x=>`<option ${String(x)==String(v)?'selected':''}>${x}</option>`).join('');return `<h2>SETTINGS</h2><div class="row"><span>Graphics</span><select data-s="q">${['low','medium','high','ultra'].map(x=>`<option ${S.q==x?'selected':''}>${x}</option>`).join('')}</select></div><div class="row"><span>FPS limit</span><select data-s="fps">${o([30,60,0],S.fps)}</select></div><div class="row"><span>Volume</span><input type="range" min="0" max="1" step=".05" data-s="vol" value="${S.vol}"></div><div class="row"><span>Music</span><input type="range" min="0" max="1" step=".05" data-s="mus" value="${S.mus}"></div><div class="row"><span>Steering sens.</span><input type="range" min=".4" max="2" step=".1" data-s="sens" value="${S.sens}"></div><div class="row"><span>Controls</span><select data-s="ctl">${['key','touch'].map(x=>`<option ${S.ctl==x?'selected':''}>${x}</option>`).join('')}</select></div><button class="b" data-a="fs">FULLSCREEN</button><button class="b" data-a="${state==='pause'?'p:pause':'p:main'}">← BACK</button>`},
pause:()=>`<h2>PAUSE</h2><button class="b pri" data-a="resume">RESUME</button><button class="b" data-a="p:set">SETTINGS</button><button class="b" data-a="p:garage">GARAGE (restart)</button><button class="b" data-a="menu">MAIN MENU</button>`};
function panel(n){UI.innerHTML=`<div class="pn">${PN[n]()}</div>`;if(n==='weather')applyWx()}
function play(){UI.innerHTML='';state='play';$('#hud').hidden=false;$('#touch').hidden=!(S.ctl==='touch'||matchMedia('(pointer:coarse)').matches);audioInit();if(AC&&AC.state==='suspended')AC.resume();msg('W/A/S/D — haydash · C — kamera',2500)}
function pause(){state='pause';panel('pause')}function resume(){UI.innerHTML='';state='play'}
function menu(){state='menu';$('#hud').hidden=true;$('#drops').className='';horn(0);panel('main')}
function applyQ(){const q=S.q,pr=window.devicePixelRatio||1;R.setPixelRatio({low:.7,medium:Math.min(pr,1),high:Math.min(pr,1.5),ultra:pr}[q]);R.shadowMap.enabled=q!=='low';const ss={low:512,medium:1024,high:2048,ultra:4096}[q];if(sun.shadow.mapSize.x!==ss){sun.shadow.mapSize.set(ss,ss);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}}
 cam.far=q==='low'?800:1800;cam.updateProjectionMatrix();R.setSize(innerWidth,innerHeight);scene.traverse(o=>{if(o.material)o.material.needsUpdate=true})}
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;const[a,v]=b.dataset.a.split(':');audioInit();
 ({play,resume,menu,p:()=>panel(v),car:()=>{setCar(+v);spawn();panel('garage')},map:()=>{buildMap(v);spawn();panel('maps')},treset:()=>{delete SAVE.tune[car.idx];setCar(car.idx,true);panel('tune')},wx:()=>setWx(v),night:()=>{NIGHT=!NIGHT;applyWx()},fs:()=>{document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.()},
 cam:()=>{camMode=(camMode+1)%5;msg(['Third Person','First Person','Driver Seat','Hood','Cinematic'][camMode])},pause:()=>{if(state==='play')pause()},
 wxbar:()=>{}})[a]?.();
 if(a==='wx'&&$('#wxp').contains(b))return});
$('#top [data-a=wx]').addEventListener('click',e=>{e.stopPropagation();const p=$('#wxp');p.hidden=!p.hidden});
$('#wxp').innerHTML=WK.map(k=>`<button data-w="${k}" data-a="wx:${k}">${WX[k].i}</button>`).join('')+'<button data-a="night">🌙</button>';
UI.addEventListener('input',e=>{const t=e.target;if(t.dataset.t)tune(t.dataset.t,t.value);if(t.dataset.s){S[t.dataset.s]=t.type=='range'?+t.value:(t.dataset.s=='q'||t.dataset.s=='ctl')?t.value:+t.value;save();if(t.dataset.s=='q')applyQ()}});
/* ---------- LOOP ---------- */
let last=performance.now();
function loop(now){requestAnimationFrame(loop);if(S.fps&&now-last<1000/S.fps-3)return;const dt=Math.min(.05,(now-last)/1000);last=now;perf=now;
 if(state==='play')phys(dt);else car.th=0;anim(dt);pUpd(dt);wxFx(dt);camUpd(dt);audioUpd(dt);if(state!=='menu')hud();R.render(scene,cam)}
addEventListener('resize',()=>{cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();R.setSize(innerWidth,innerHeight)});
/* ---------- INIT ---------- */
cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();
setCar(SAVE.car??0);buildMap('city');spawn();applyQ();panel('main');requestAnimationFrame(loop);
