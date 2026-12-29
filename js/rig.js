// Spielerfiguren: alte Figuren (makeRig), Figur aus player.glb (makeGLBRig, Clips, IK, Füße, Hals), Haare, Gesicht, Comic-Kopf, Markierung des eigenen Spielers, Kontaktschatten, Ball-Modell.
// Teil des Spiels: Alle Dateien in js/ sind normale Skripte (kein Build), Reihenfolge wie in index.html.

// ================= Spieler-Modell =================
const GEO={thigh:new T3.CapsuleGeometry(.068,.3,4,10),shin:new T3.CapsuleGeometry(.056,.28,4,10),uarm:new T3.CapsuleGeometry(.05,.2,4,8),farm:new T3.CapsuleGeometry(.043,.19,4,8),hand:new T3.SphereGeometry(.053,10,8),
  chest:new T3.CylinderGeometry(.24,.2,.58,18),shorts:new T3.CylinderGeometry(.21,.25,.38,18),neck:new T3.CylinderGeometry(.055,.062,.12,10),head:new T3.SphereGeometry(.118,20,16),
  hair:new T3.SphereGeometry(.124,20,10,0,Math.PI*2,0,Math.PI*.5),afro:new T3.SphereGeometry(.158,20,12,0,Math.PI*2,0,Math.PI*.54),pony:new T3.CapsuleGeometry(.038,.13,4,8),bun:new T3.SphereGeometry(.062,12,10),
  long:new T3.SphereGeometry(.125,20,12,Math.PI,Math.PI,0,Math.PI*.78),plait:new T3.CapsuleGeometry(.03,.12,4,8),
  shoe:new T3.CapsuleGeometry(.062,.17,4,10),sole:new T3.BoxGeometry(.13,.035,.3),sock:new T3.CylinderGeometry(.06,.06,.13,10),num:new T3.PlaneGeometry(.26,.26),
  eye:new T3.SphereGeometry(.014,6,6),ear:new T3.SphereGeometry(.028,8,6),nose:new T3.SphereGeometry(.019,8,6),brow:new T3.BoxGeometry(.046,.011,.012),
  collar:new T3.TorusGeometry(.09,.018,6,18),band:new T3.CylinderGeometry(.22,.22,.05,18,1,true),hband:new T3.CylinderGeometry(.126,.126,.036,20,1,true),wband:new T3.CylinderGeometry(.05,.05,.07,10,1,true),
  delt:new T3.SphereGeometry(.066,10,8),tie:new T3.TorusGeometry(.03,.012,6,14),lash:new T3.BoxGeometry(.022,.006,.006),curtain:new T3.CapsuleGeometry(.05,.12,4,14),stripe:new T3.BoxGeometry(.02,.34,.16),side:new T3.BoxGeometry(.018,.46,.16)};
const MAT={},matC=(k,o)=>MAT[k]||(MAT[k]=new T3.MeshStandardMaterial(Object.assign({envMapIntensity:.55},o)));
const TEAM={
  home:{jersey:CLUB_WHITE,jerseyStripe:CLUB_NAVY,trim:CLUB_ORANGE,collar:CLUB_NAVY,number:CLUB_NAVY,shorts:NEU?CLUB_WHITE:CLUB_NAVY,shortsStripe:NEU?CLUB_NAVY:CLUB_WHITE,shoe:0xffffff,sole:CLUB_NAVY},
  away:{jersey:CLUB_NAVY,jerseyStripe:CLUB_ORANGE,trim:CLUB_ORANGE,collar:CLUB_ORANGE,number:'#fff3df',shorts:CLUB_NAVY,shortsStripe:CLUB_ORANGE,shoe:0x262626,sole:0xffffff}
};
const HAIRC=NEU?NEU_COL.hair:[0x161616,0x3a2414,0x6b4423,0xc9a15b,0xa8481c,0x0d0d0d];
const HAIRS=['Kurz','Locken','Zopf','Dutt','Stirnband','Zöpfe','Lang','Flechtzopf'];
// Mitspieler und Gegner: in der Mädchen-Version eher lange Haare (Zopf, Flechtzopf, Zöpfe, offen, Dutt), sonst wie bisher
const HAIR_W=[[2,3],[7,2],[5,1.5],[6,1.5],[3,1.5],[1,1]];
function randHair(r){if(!GIRL)return r()<.30?0:(r()*5)|0;let x=r()*HAIR_W.reduce((a,w)=>a+w[1],0);for(const[h,w]of HAIR_W){if((x-=w)<0)return h;}return 2;}
// Haare am Kopf-Anker (alte Figur und player.glb): Kopfmitte = 0, Gesicht nach +z.
// hsc = Skalierung des Kopf-Ankers (player.glb: schmaler Kopf). Zöpfe hängen an zwei Gruppen: außen hebt die Skalierung
// wieder auf, innen dreht swayHair() den Zopf (hängt nach unten, schwingt beim Laufen). Rückgabe: Liste der Zopf-Gelenke.
const TIES=[0xff5fa2,0xffd23d,0xffffff,0x9b6bff,0x2ec4b6];
function addHair(M,head,hs,hm,tm,cs,hsc,tie){
  const sw=[];
  // Zopf aus verjüngten Kugeln entlang -y (Meter, unverzerrt), Haargummi oben
  const tail=(x,y,z,len,r0,r1,n,th,side,braid,wide)=>{const o=new T3.Group();o.position.set(x,y,z);if(hsc)o.scale.set(1/hsc.x,1/hsc.y,1/hsc.z);head.add(o);
    const pv=new T3.Group();pv.rotation.set(th,0,side*.25);o.add(pv);
    if(tie&&!wide)M(GEO.tie,tie,pv,0,-.005,0).rotation.x=Math.PI/2;
    if(wide)M(GEO.curtain,hm,pv,0,-len*.5,0).scale.set(wide,len/.22,.5);
    else for(let i=0;i<n;i++){const u=i/(n-1),r=r0+(r1-r0)*u,b=M(GEO.bun,hm,pv,0,-.03-u*len,0);b.scale.set(r/.062,(braid?.75:1.6)*len/n/.062,r/.062*.9);}
    sw.push({pv,th,side});return pv;};
  if(hs===1){const a=M(GEO.afro,hm,head,0,.048,-.018);a.rotation.x=-.42;a.scale.set(1.13,1.08,1.06);return sw;}
  const hr=M(GEO.hair,hm,head,0,.02,-.004);hr.rotation.x=-.43;if(cs)hr.scale.setScalar(cs);
  if(hs===0){hr.rotation.z=.10;hr.scale.y*=.9;}
  // Zopf: hoch am Hinterkopf, bis zwischen die Schultern
  if(hs===2){M(GEO.bun,hm,head,0,.06,-.105).scale.setScalar(.7);tail(0,.07,-.13,.24,.042,.022,6,.55,0);}
  if(hs===3){M(GEO.bun,hm,head,0,.16,-.062).scale.set(1.12,1.35,1.15);if(tie){const t=M(GEO.tie,tie,head,0,.115,-.04);t.rotation.x=-.4;}}
  if(hs===4){const b=M(GEO.hband,tm,head,0,.045,-.005);b.rotation.x=-.39;}
  // Zöpfe: zwei Zöpfe links und rechts hinter den Ohren
  if(hs===5)for(const s of[-1,1]){M(GEO.bun,hm,head,s*.1,.02,-.06).scale.setScalar(.5);tail(s*.105,0,-.07,.17,.03,.018,5,.25,s,true);}
  // offen: lange Haare bis auf die Schultern
  if(hs===6){const l=M(GEO.long,hm,head,0,-.033,-.022);l.scale.set(1.04,1.4,1.05);tail(0,-.02,-.095,.2,0,0,0,.12,0,false,2.1);}
  // Flechtzopf: tief am Hinterkopf, lang und geflochten
  if(hs===7){M(GEO.bun,hm,head,0,.0,-.118).scale.setScalar(.62);tail(0,-.02,-.125,.3,.038,.02,8,.3,0,true);}
  return sw;}
// Gesicht: Mädchen mit Wimpern und etwas feineren, geschwungenen Augenbrauen
function addFace(M,head,km,em,bm,ze,zb,zn){
  // ?look=stil: große Augen mit Weiß, Pupille und Lichtpunkt (Gesichter auch auf dem Handy lesbar)
  if(STIL){const wm=matC('eyeW',{color:0xf4f1ea,roughness:.35}),hl=matC('eyeH',{color:0xffffff,emissive:0xffffff,emissiveIntensity:.8});
    for(const s of[-1,1]){M(GEO.eye,wm,head,s*.041,.017,ze-.007).scale.set(1.75,2.05,.75);
      M(GEO.eye,em,head,s*.04,.014,ze+.002).scale.set(1.05,1.25,.7);M(GEO.eye,hl,head,s*.04+.005,.022,ze+.009).scale.setScalar(.3);}
    // kleiner Mund (Bogen nach unten offen = Lächeln), sonst wirken die Gesichter leer
    const mo=M(GEO.mouth||(GEO.mouth=new T3.TorusGeometry(.019,.0042,5,12,Math.PI)),em,head,0,-.046,zn-.003);mo.rotation.z=Math.PI;mo.scale.set(1,.75,1.6);}
  else{M(GEO.eye,em,head,-.04,.015,ze);M(GEO.eye,em,head,.04,.015,ze);}
  if(GIRL){for(const s of[-1,1]){const l=M(GEO.lash,em,head,s*.056,.024,ze-.004);l.rotation.z=s*.55;const b=M(GEO.brow,bm,head,s*.042,.05,zb);b.scale.set(1.05,.7,1);b.rotation.z=-s*.22;}
    M(GEO.nose,km,head,0,-.014,zn-.002).scale.setScalar(.8);}
  else{M(GEO.brow,bm,head,-.042,.045,zb).rotation.z=.12;M(GEO.brow,bm,head,.042,.045,zb).rotation.z=-.12;M(GEO.nose,km,head,0,-.012,zn);}}
// Zöpfe schwingen: hängen nach unten (unabhängig von der Kopfhaltung), fliegen beim Laufen nach hinten,
// wippen im Schrittrhythmus und schwingen bei Drehungen zur Seite (gedämpfte Feder).
const _sq=new T3.Quaternion(),_se=new T3.Euler();
// Stoff: Der Saum läuft dem Körper an einer Feder hinterher (Hüfte bzw. Knie), Luftwiderstand zieht ihn beim Laufen nach
// hinten, beim Fallen hebt er sich. Feste Teilschritte, damit das Ergebnis nicht an der Bildrate hängt.
const CLOTH_K={k:230,c:14,air:2.2,max:.045};
const _cl=new T3.Vector3(),_cm=new T3.Matrix3();
function clothSway(p,dt){const r=p.rig,U=r.cloth,c=r.cur;if(!U||!r.root.visible)return;
  if(!(dt>1e-4))return;
  const S=c.cloth??=[r.B.hips,r.B.shinL,r.B.shinR].map(b=>({b,o:new T3.Vector3(),v:new T3.Vector3(),a:null,va:new T3.Vector3()}));
  const slow=G.phase==='approach'&&G.stopElapsed!==null;
  const resumed=G.phase==='outcome'&&G.t<=dt+1e-4;
  {const m=r.faceMesh||r.body;m.updateWorldMatrix(true,false);_cm.setFromMatrix4(m.matrixWorld).invert();}
  S.forEach((q,i)=>{const at=q.b.getWorldPosition(_cl);
    if(!q.a||q.a.distanceTo(at)>.6){(q.a??=new T3.Vector3()).copy(at);q.o.set(0,0,0);q.v.set(0,0,0);q.va.set(0,0,0);q.fresh=true;}
    // Tempo des Körpers in diesem Bild; bei winzigem dt (TAPE_STOP) und direkt nach decide→outcome keine 1/dt²-Spitzen
    const vx=(at.x-q.a.x)/dt,vy=(at.y-q.a.y)/dt,vz=(at.z-q.a.z)/dt;q.a.copy(at);
    if(q.fresh||resumed){q.va.set(vx,vy,vz);q.fresh=false;}
    const n=Math.max(1,Math.ceil(dt*120)),h=dt/n,accScale=slow?clamp(dt*120,0,1):1,den=Math.max(dt,1/120);
    const ax=(vx-q.va.x)/den*accScale,ay=(vy-q.va.y)/den*accScale,az=(vz-q.va.z)/den*accScale;
    const vk=1-Math.exp(-dt*24);q.va.x=lerp(q.va.x,vx,vk);q.va.y=lerp(q.va.y,vy,vk);q.va.z=lerp(q.va.z,vz,vk);
    const lim=v=>clamp(v,-22,22),w=i?.5:1,K=CLOTH_K;
    for(let j=0;j<n;j++){
      q.v.x+=(-lim(ax)*w-K.air*vx*w-K.k*q.o.x-K.c*q.v.x)*h;q.v.y+=(-lim(ay)*w-K.air*vy*w-K.k*q.o.y-K.c*q.v.y)*h;q.v.z+=(-lim(az)*w-K.air*vz*w-K.k*q.o.z-K.c*q.v.z)*h;
      q.o.addScaledVector(q.v,h);}
    const l=q.o.length(),soft=l>1e-5?CLOTH_K.max*Math.tanh(l/CLOTH_K.max)/l:1;
    const T=i===0?U.jersey.swayA.value:i===1?U.shorts.swayA.value:U.shorts.swayB.value;
    T.copy(q.o).multiplyScalar(soft).applyMatrix3(_cm);});
}
function swayHair(p,dt){const r=p.rig,H=r.sway;if(!H||!H.length||!r.root.visible)return;const c=r.cur;
  const a=r.root.rotation.y,lx=Math.cos(a),lz=Math.sin(a),fx=Math.sin(a),fz=-Math.cos(a),s=p.spd||0;
  if(dt>1e-4){
    const slow=G.phase==='approach'&&G.stopElapsed!==null;
    const vf=(p.vx||0)*fx+(p.vz||0)*fz,vl=(p.vx||0)*lx+(p.vz||0)*lz;
    const da=slow?0:wrapA(a-(c.sa0===undefined?a:c.sa0))/Math.max(dt,1/120);c.sa0=a;
    const ph=r.glb?r.ph:(p.ph||0)/(Math.PI*2),bob=Math.sin(ph*Math.PI*4)*.1*clamp(s/3,0,1);
    const tX=clamp(vf*.1,-.25,.55)+bob+(p.jy>.05?-.25:0),tZ=clamp(-vl*.07-da*.06,-.5,.5);
    // Semi-implizites Euler in 120-Hz-Teilschritten mit höherer Dämpfung verhindert Überschwinger bei TAPE_STOP & 20 Hz
    const n=Math.max(1,Math.ceil(dt*120)),h=dt/n;
    let px=c.px||0,sx=c.sx||0,pz=c.pz||0,sz=c.sz||0;
    for(let j=0;j<n;j++){
      sx+=((tX-px)*85-sx*15)*h;px+=sx*h;
      sz+=((tZ-pz)*70-sz*14)*h;pz+=sz*h;
    }
    c.px=px;c.sx=sx;c.pz=pz;c.sz=sz;
  }
  r.root.updateMatrixWorld(true);r.root.getWorldQuaternion(_q1);
  for(const h of H){const par=h.pv.parent;par.getWorldQuaternion(_q2);
    _se.set(h.th+(c.px||0)*(h.side?.7:1),0,h.side*.25+(c.pz||0));_sq.setFromEuler(_se);
    h.pv.quaternion.copy(_q2.invert().multiply(_q1).multiply(_sq));}}
const numMats={};
function numMat(team,n){const k=team+n;if(numMats[k])return numMats[k];const t=canvasTex(128,128,(g,w)=>{g.fillStyle=TEAM[team].number;g.font=`900 ${String(n).length>1?91:106}px Arial,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.strokeStyle=g.fillStyle;g.lineWidth=3;g.strokeText(n,w/2,w/2+6);g.fillText(n,w/2,w/2+6);});
  // Comic: keine Tiefe schreiben, sonst zeichnet die Linien-Erkennung den Rand der durchsichtigen Fläche als Rechteck
  return numMats[k]=new T3.MeshStandardMaterial({map:t,transparent:true,roughness:.6,depthWrite:!COMIC});}
function randLook(r=Math.random){const si=(r()*SKINC.length)|0;return{skin:si,hair:randHair(r),hairC:(si<1||si===4)?(r()<.7?0:1):(r()*HAIRC.length)|0,wrist:r()<.35};}
// ?look=comic: alle Standard-Materialien als Toon-Material (wenige weiche Lichtstufen, keine Spiegelungen, billiger als PBR).
// Farbe, Textur, Leuchten und eigene Shader-Teile (Trikotstreifen) bleiben; Deckkraft/Leuchtstärke folgen dem Original.
const TOON_G=(()=>{const t=new T3.DataTexture(new Uint8Array([54,100,164,213,244]),5,1,T3.RedFormat);t.minFilter=t.magFilter=T3.NearestFilter;t.generateMipmaps=false;t.needsUpdate=true;return t;})();
const toonC=new Map();
function toonMat(m){if(!m||!m.isMeshStandardMaterial)return m;let t=toonC.get(m);if(t)return t;
  t=new T3.MeshToonMaterial({gradientMap:TOON_G,normalMap:m.normalMap,normalScale:m.normalScale,map:m.map,emissiveMap:m.emissiveMap,alphaMap:m.alphaMap,transparent:m.transparent,alphaTest:m.alphaTest,
    side:m.side,depthWrite:m.depthWrite,toneMapped:m.toneMapped,vertexColors:m.vertexColors,fog:m.fog});
  t.name=m.name;t.color=m.color;t.emissive=m.emissive;t.polygonOffset=m.polygonOffset;t.polygonOffsetFactor=m.polygonOffsetFactor;t.polygonOffsetUnits=m.polygonOffsetUnits;
  for(const k of['opacity','emissiveIntensity','visible'])Object.defineProperty(t,k,{get:()=>m[k],set:v=>{m[k]=v;},configurable:true});
  if(m.onBeforeCompile!==T3.Material.prototype.onBeforeCompile)t.onBeforeCompile=m.onBeforeCompile;
  if(m.customProgramCacheKey!==T3.Material.prototype.customProgramCacheKey)t.customProgramCacheKey=m.customProgramCacheKey;
  toonC.set(m,t);return t;}
function toonify(o){
  if(NEU)return neuify(o);
  if(!COMIC)return o;o.traverse(x=>{if(x.material)x.material=Array.isArray(x.material)?x.material.map(toonMat):toonMat(x.material);});return o;}
function makeRig(team,num,look){
  const C=TEAM[team],L=look||randLook(),si=L.skin;
  const jm=matC('j'+team,{color:C.jersey,roughness:.55}),sm=matC('s'+team,{color:C.shorts,roughness:.6}),tm=matC('t',{color:0xffffff,roughness:.5}),trim=matC('trim'+team,{color:C.trim,roughness:.55}),
    km=matC('k'+si,{color:SKINC[si],roughness:.55}),shm=matC('sh'+team,{color:C.shoe,roughness:.4}),slm=matC('sl'+team,{color:C.sole,roughness:.5}),
    hm=matC('h'+L.hairC,{color:HAIRC[L.hairC],roughness:.9}),em=matC('eye',{color:0x111111}),bm=matC('b'+L.hairC,{color:new T3.Color(HAIRC[L.hairC]).multiplyScalar(.7),roughness:.9});
  const M=(g,m,parent,x=0,y=0,z=0)=>{const o=new T3.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;parent.add(o);return o;};
  const root=new T3.Group(),hips=new T3.Group();hips.position.y=.95;root.add(hips);
  const sh=M(GEO.shorts,sm,hips,0,-.06,0);sh.scale.z=.78;
  const bd=M(GEO.band,trim,hips,0,.11,0);bd.scale.z=.8;
  const shortsStripe=matC('shortsStripe'+team,{color:C.shortsStripe,roughness:.55});
  for(const s of[-1,1]){const st=M(GEO.stripe,shortsStripe,hips,s*.226,-.07,0);st.rotation.z=s*.1;}
  const torso=new T3.Group();torso.position.y=.06;hips.add(torso);
  const gs=GIRL?.86:1; // Mädchen: schmalere Schultern, dünnere Arme
  const ch=M(GEO.chest,jm,torso,0,.29,0);ch.scale.z=.64;ch.scale.x=GIRL?.9:1;
  const jerseyStripe=matC('jerseyStripe'+team,{color:C.jerseyStripe,roughness:.55});
  for(const s of[-1,1]){const sd=M(GEO.side,jerseyStripe,torso,s*.217*(GIRL?.9:1),.27,0);sd.rotation.z=s*.07;}
  const col=M(GEO.collar,matC('collar'+team,{color:C.collar,roughness:.55}),torso,0,.57,0);col.rotation.x=Math.PI/2;col.scale.y=.8;
  M(GEO.neck,km,torso,0,.62,0);
  const head=new T3.Group();head.position.y=.76;torso.add(head);
  const hd=M(GEO.head,km,head);hd.scale.set(1,1.1,1);
  M(GEO.ear,km,head,-.116,0,0).scale.set(.6,1,1);M(GEO.ear,km,head,.116,0,0).scale.set(.6,1,1);
  addFace(M,head,km,em,bm,.108,.108,.118);
  const sway=addHair(M,head,L.hair,hm,tm,0,null,matC('tie'+num%TIES.length,{color:TIES[num%TIES.length],roughness:.5}));
  const nf=new T3.Mesh(GEO.num,numMat(team,num));nf.position.set(0,.32,.158);torso.add(nf);nf.scale.setScalar(.75);
  const nb=new T3.Mesh(GEO.num,numMat(team,num));nb.position.set(0,.3,-.158);nb.rotation.y=Math.PI;torso.add(nb);
  const shL=[],elL=[],hipL=[],knL=[];
  for(const s of[-1,1]){
    const shg=new T3.Group();shg.position.set(s*(GIRL?.245:.27),.5,0);torso.add(shg);
    M(GEO.delt,km,shg,0,-.02,0).scale.setScalar(gs*.95);
    M(GEO.uarm,km,shg,0,-.15,0).scale.set(gs,1,gs);const el=new T3.Group();el.position.y=-.3;shg.add(el);M(GEO.farm,km,el,0,-.13,0).scale.set(gs,1,gs);M(GEO.hand,km,el,0,-.29,0);
    if(L.wrist&&s>0)M(GEO.wband,tm,el,0,-.23,0);
    shL.push(shg);elL.push(el);
    const hp=new T3.Group();hp.position.set(s*.105,-.09,0);hips.add(hp);
    M(GEO.thigh,km,hp,0,-.21,0);const kn=new T3.Group();kn.position.y=-.42;hp.add(kn);
    M(GEO.shin,km,kn,0,-.18,0);M(GEO.sock,tm,kn,0,-.3,0);
    const so=M(GEO.shoe,shm,kn,0,-.39,.05);so.rotation.x=Math.PI/2;so.scale.set(1.05,1,.85);M(GEO.sole,slm,kn,0,-.43,.05);
    hipL.push(hp);knL.push(kn);}
  toonify(root);
  return{root,hips,torso,head,sh:shL,el:elL,hip:hipL,kn:knL,cur:{},sway};
}

// ================= Figur aus player.glb =================
// Teenager-Figur aus Blender. Aufbau und Quellen stehen in CLAUDE.md.
// Einmal geladen über GLTFLoader (Modul am Ende der Seite), jeder Spieler bekommt einen Klon (SkeletonUtils.clone)
// mit eigenem AnimationMixer. Beine und Körper kommen aus den Clips, die Arme greifen per IK zum Ball,
// der Kopf schaut zum Ball. Ohne Datei/Netz oder mit ?rig=alt bleiben die alten Figuren (makeRig/poseP).
// GLB.s = Maßstab der Figur (Knoten „Rig“ im GLB, aus tools/blender_retarget.py MODEL_SCALE). Schrittlänge und Fußkontakte
// der Clips wurden an der alten, unskalierten Figur gemessen und werden damit umgerechnet.
const GLB={ok:false,s:1,want:!/[?&]rig=alt\b/.test(location.search)};
window.initGLB=function(GLTFLoader,skClone,unpack=null,url=unpack&&PLAYER_PACK||PLAYER_GLB,first=true){
  if(!GLB.want||GLB.ok){bootDone('player');bootDone('hoop');return;}
  const loader=new GLTFLoader();
  if(first)loadHoopKit(loader).finally(()=>bootDone('hoop'));
  if(url===PLAYER_PACK)loader.setMeshoptDecoder(unpack);
  const retry=u=>window.initGLB(GLTFLoader,skClone,null,u,false);
  loader.load(url,g=>{
    // Alter Offline-Cache (Service Worker vor v32) liefert noch die alte Figur: einmal am Cache vorbei neu laden
    if(!g.scene.getObjectByName('Near_jersey')){
      if(url===PLAYER_GLB)retry(PLAYER_GLB+'?neu='+Date.now());
      else{console.warn('player.glb veraltet, alte Figuren');bootDone('player');}
      return;}
    if(NEU_BIG!==1)g.scene.getObjectByName('Rig').scale.multiplyScalar(NEU_BIG);
    GLB.s=g.scene.getObjectByName('Rig')?.scale.y||1;
    preparePlayer(g.scene);GLB.src=g.scene;GLB.clips={};g.animations.forEach(a=>GLB.clips[a.name]=a);GLB.clone=skClone;GLB.ok=true;
    // Oberkörper-Fassungen von Pass und Fangen: Im Laufen laufen die Beine weiter
    // Dribbeln im Gehen: nur der Oberkörper aus dem Dribbel-Clip, die Beine laufen mit (sonst schleifen die Füße)
    ['pass','passO','catch','dribble','dribbleM'].forEach(n=>{const c=GLB.clips[n];if(c)GLB.clips[n+'U']=new T3.AnimationClip(n+'U',c.duration,c.tracks.filter(t=>UPPER.test(t.name)));});
    if(G.phase==='menu')demo();if(CARD.on)cardRig();bootDone('player');
  },e=>bootPart('player',e.loaded),e=>{if(url===PLAYER_PACK){console.warn('Gepackte Figur nicht lesbar, lade das Original',e);retry(PLAYER_GLB);return;}
    console.warn('player.glb nicht geladen, alte Figuren',e);bootDone('player');});};
const LOCO=[['idle',0],['walk',1.4],['jog',3.2],['sprint',5.8]],STRIDE={walk:1.4,jog:2.9,sprint:4.1,jogBack:1.75,runBack:1.85,sadWalk:1.1,backD:.8};
// Neuer Look: Beine 6,6 % länger (tools/proportions.py), also auch die Schritte; sprint und slide aus tools/mocap_neu.py
if(NEU){for(const k in STRIDE)STRIDE[k]*=1.066;STRIDE.sprint=3.21;}
const SLIDE_WAY=NEU?.875:.64;
// Zusätzliche Clips aus Mixamo (tools/add_mixamo.mjs): dribble/dribbleM (rechte/linke Hand), ready (Grundstellung),
// jogBack/runBack (rückwärts), cheer/clap (Jubel), sadWalk. Fehlen sie, laufen die alten Clips weiter.
const CHEERS=['cheer','pump','clap','salute','victory'];
const CHEER_CLIPS=[...CHEERS,'flex','threeUp','threeWide','dance'];
// Eigene Clips für Aktionen (tools/make_clips.mjs): Sprungwurf, Korbleger (layupM = linke Hand), Pass, Überkopfpass
// (lange Pässe), Fangen, Block. Der Knoten BALL zeigt, wo der Ball in den Händen liegt; das Spiel setzt den Ball
// dorthin, solange der Spieler ihn hält (Wurf bis zum Abwurf, Korbleger bis zum Abwurf, Fangen).
const ACTC={shoot:'shot',layup:'layup',block:'block',pass:'pass',catch:'catch'},ACT_ALL=['shot','layup','layupM','block','pass','passO','catch','passU','passOU','catchU'];
const UPPER=/spine|neck|head|shoulder|arm|hand|f_|thumb|BALL/,BL={x:0,y:0,z:0};
const _v1=new T3.Vector3(),_v2=new T3.Vector3(),_v3=new T3.Vector3(),_v4=new T3.Vector3(),_v5=new T3.Vector3(),
  _q1=new T3.Quaternion(),_q2=new T3.Quaternion(),_q3=new T3.Quaternion(),UPV=new T3.Vector3(0,1,0);
// Rest UVs carry the print. Vertex colors store binding/soles (red), AO (green) and side panels (blue).
const NUMP={width:.17,front:.25,back:.75,height:.66};
// Neuer Look: Nummer gerade von vorn bzw. hinten auf den Stoff projiziert (Lage in der Ruhepose), so bleiben die Ziffern
// auch gebückt und in der Fernstufe gerade; die UV-Felder waren leicht verzogen.
const NUM_UV=NEU?'vec2(mix(.250+.857*kitPos.x,.747-.857*kitPos.x,back),mix(1.884*kitPos.y-1.918,1.841*kitPos.y-1.857,back))':'kitUV';
const SIDE_PANEL='1.-smoothstep(.34,.41,vColor.b)';
const playerMats=new Map();
// Stoff (neuer Look): Trikotsaum und Hosenbeine hängen an Federn (clothSway) und werden im Vertex-Shader verschoben. Nur
// nach außen, also dort, wo der Stoff vom Körper weg schwingt; auf der anderen Seite liegt er an. So sticht nie ein Bein durch.
// Beim Fallen hebt sich das Trikot nur wenig und bläht sich kaum auf, sonst steht der Saum seitlich als Spitze ab.
// Außen folgt aus der Lage um Rumpf bzw. Bein: Die Normalen wechseln am Saum von Punkt zu Punkt und fransten ihn aus.
const CLOTH={jersey:'smoothstep(1.21,.99,position.y)',shorts:'smoothstep(.95,.575,position.y)'};
const clothVertex=part=>`#include <skinning_vertex>
  {vec3 cs=${part==='jersey'?'swayA-swayUp*max(0.,dot(swayA,swayUp))*.6':'position.x>0.?swayA:swayB'};float cw=${CLOTH[part]},cl=length(cs);
  if(cl>1e-4&&cw>0.){vec3 cn=normalize((skinMatrix*vec4(${part==='jersey'?'position.x*.7':'position.x-sign(position.x)*.1'},0.,position.z,0.)).xyz);transformed+=cw*(cs*smoothstep(-.2,.7,dot(cn,cs/cl))+cn*max(0.,dot(cs,swayUp))*${part==='jersey'?'.1':'.5'});}}`;
function playerMaterial(key,base,shade,uniforms={},map=null,cloth=''){
  if(playerMats.has(key))return playerMats.get(key);
  const m=new T3.MeshStandardMaterial({color:base,roughness:.8,vertexColors:true,map});
  m.name=key;m.customProgramCacheKey=()=>shade+cloth;
  m.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,uniforms);
    sh.vertexShader='varying vec2 kitUV;varying vec3 kitPos;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nkitUV=uv;kitPos=position;');
    if(cloth)sh.vertexShader='uniform vec3 swayA,swayB,swayUp;\n'+sh.vertexShader.replace('#include <skinning_vertex>',clothVertex(cloth));
    sh.fragmentShader='varying vec2 kitUV; varying vec3 kitPos; uniform vec3 numberInk, accent, kitBinding, sideInk, sole; uniform vec2 cell, gaze; uniform vec3 headC; uniform float mood, lid; uniform sampler2D digits;\n'+sh.fragmentShader
      .replace('#include <map_fragment>','').replace('#include <color_fragment>',shade+'\ndiffuseColor.rgb*=vColor.g;');
  };
  m.userData.uniforms=uniforms;playerMats.set(key,m);return m;
}
function jerseyNum(team,num,own='',sway={}){
  const c=TEAM[team];
  return playerMaterial('jersey'+team+num+own,c.jersey,`
    float back=step(.5,kitUV.x);
    vec2 printAt=${NUM_UV};
    vec2 printUV=vec2((printAt.x-mix(${NUMP.front},${NUMP.back},back))/${NUMP.width},(printAt.y-${NUMP.height})/.37)+.5;
    float edgeTrim=1.-${NEU?'smoothstep(.27,.33,vColor.r)':'smoothstep(.26,.86,vColor.r)'};
    diffuseColor.rgb=mix(diffuseColor.rgb,kitBinding,edgeTrim);
    diffuseColor.rgb=mix(diffuseColor.rgb,sideInk,(${SIDE_PANEL})*(1.-edgeTrim));
    // Lesen außerhalb der Abfrage: Sonst springt am Rand des Feldes die Mipmap-Stufe und eine gestrichelte Linie erscheint
    float coverage=texture2D(digits,clamp(printUV,.004,.996)).a;
    if(all(greaterThan(printUV,vec2(.01)))&&all(lessThan(printUV,vec2(.99)))){
      diffuseColor.rgb=mix(diffuseColor.rgb,numberInk,smoothstep(.08,.72,coverage));
    }`,{sideInk:{value:new T3.Color(c.jerseyStripe)},kitBinding:{value:new T3.Color(c.collar)},numberInk:{value:new T3.Color(c.number)},digits:{value:numMat(team,num).map},...sway},null,NEU?'jersey':'');
}
// Sock and shoe share one draw. Both have the same bind space and vertex layout.
function joinFootwear(shoe,sock){
  const g=new T3.BufferGeometry();
  for(const name of Object.keys(shoe.attributes)){
    const a=shoe.attributes[name],b=sock.attributes[name];
    const raw=new a.array.constructor(a.array.length+b.array.length);
    raw.set(a.array);raw.set(b.array,a.array.length);
    g.setAttribute(name,new T3.BufferAttribute(raw,a.itemSize,a.normalized));
  }
  const offset=shoe.attributes.position.count;
  const idx=Array.from(shoe.index.array).concat(Array.from(sock.index.array,i=>i+offset));
  g.setIndex(idx);return g;
}
// Kleidung für den neuen Look einmal beim Laden glätten: ruhigere Normalen geben glatte statt gezackter Schattenkanten,
// am Trikotsaum entfallen eingebackene Schattenflecken, und der Hosenbund liegt sicher unter dem Trikot (stach sonst durch).
function tidyKit(geo,jersey,rounds){
  const P=geo.attributes.position,N=geo.attributes.normal,C=geo.attributes.color,I=geo.index,n=P.count;
  const ids=new Map(),id=new Uint32Array(n),nb=[],q=new Float32Array(n*3);
  // Doppelte Punkte an Farb- und UV-Nähten zusammenfassen, aber Stoff außen und Futter innen getrennt lassen
  for(let i=0;i<n;i++){const k=[P.getX(i),P.getY(i),P.getZ(i)].map(v=>Math.round(v*5e3)).join()+(N.getX(i)*P.getX(i)+N.getZ(i)*P.getZ(i)>0);
    if(!ids.has(k)){ids.set(k,nb.length);nb.push(new Set());}const j=id[i]=ids.get(k);q[j*3]+=N.getX(i);q[j*3+1]+=N.getY(i);q[j*3+2]+=N.getZ(i);}
  for(let t=0;t<I.count;t+=3)for(let e=0;e<3;e++){const a=id[I.getX(t+e)],b=id[I.getX(t+(e+1)%3)];if(a!==b){nb[a].add(b);nb[b].add(a);}}
  const unit=()=>{for(let i=0;i<nb.length;i++){const l=Math.hypot(q[i*3],q[i*3+1],q[i*3+2])||1;q[i*3]/=l;q[i*3+1]/=l;q[i*3+2]/=l;}};
  unit();
  for(let k=0;k<rounds;k++){const o=q.slice();
    nb.forEach((s,i)=>{for(const j of s){const d=o[i*3]*o[j*3]+o[i*3+1]*o[j*3+1]+o[i*3+2]*o[j*3+2];if(d<.3)continue;
      for(let c=0;c<3;c++)q[i*3+c]+=o[j*3+c]*.6;}});unit();}
  const nn=new Float32Array(n*3);for(let i=0;i<n;i++)for(let c=0;c<3;c++)nn[i*3+c]=q[id[i]*3+c];
  for(let i=0;i<n;i++){const x=P.getX(i),y=P.getY(i),z=P.getZ(i),out=nn[i*3]*x+nn[i*3+2]*z>0;
    if(jersey){if(y<1.15&&out){C.setY(i,Math.max(C.getY(i),.6));const k=1+.03*smooth(clamp((1.12-y)/.06,0,1))-.075*smooth(clamp((1.07-y)/.08,0,1));P.setX(i,x*k);P.setZ(i,z*k);}
      // Taille seitlich auffüllen: Der Stoff fällt gerade von der Brust zur Hüfte, statt über der Hüfte auszustellen
      const w=clamp(1-Math.abs(y-1.19)/.13,0,1);P.setX(i,P.getX(i)*(1+.055*smooth(w)));}
    else if(y>.95){const k=1-.13*smooth(clamp((y-.95)/.05,0,1));P.setX(i,x*k);P.setZ(i,z*k);}}
  geo.setAttribute('normal',new T3.BufferAttribute(nn,3));
}
// Der Trikotrand unter der Achsel hing fast zur Hälfte am Oberarm: Beim Korbleger zog der Arm dort eine Ecke hoch, beim Sinken
// drückte er sie als Zacke nach außen. Unterhalb der Schulter gehört der Stoff an den Brustkorb.
const ARMPIT={y0:1.43,y1:1.53,keep:.12,in:.115};
function freeArmpit(mesh){
  const g=mesh.geometry,P=g.attributes.position,J=g.attributes.skinIndex,W=g.attributes.skinWeight,names=mesh.skeleton.bones.map(b=>b.name);
  const chest=names.findIndex(n=>/spine003$/.test(n)),ax=['X','Y','Z','W'];if(chest<0)return;
  for(let i=0;i<P.count;i++){
    // Der Schnitt ist dort für seitlich abstehende Arme gemacht: Rand näher an den Brustkorb holen, nach oben und unten auslaufend
    const x=P.getX(i),y=P.getY(i),pull=ARMPIT.in*smooth(clamp((y-1.24)/.13,0,1))*smooth(clamp((1.5-y)/.09,0,1))*smooth(clamp((Math.abs(x)-.13)/.07,0,1));
    P.setX(i,x*(1-pull));
    const k=lerp(ARMPIT.keep,1,smooth(clamp((P.getY(i)-ARMPIT.y0)/(ARMPIT.y1-ARMPIT.y0),0,1)));if(k>=1)continue;
    let moved=0,at=-1,arm=-1;
    ax.forEach((c,n)=>{const b=J['get'+c](i),w=W['get'+c](i);if(b===chest&&w>0)at=n;
      if(w>0&&/upper_arm|forearm/.test(names[b])){moved+=w*(1-k);W['set'+c](i,w*k);arm=n;}});
    if(!moved)continue;
    if(at>=0)W['set'+ax[at]](i,W['get'+ax[at]](i)+moved);else{J['set'+ax[arm]](i,chest);W['set'+ax[arm]](i,W['get'+ax[arm]](i)+moved);}
  }
  W.needsUpdate=J.needsUpdate=true;
}
function preparePlayer(src){
  // LOD shares the near mesh's skeleton and materials. Keep just one object per draw.
  const meshes=[];
  src.traverse(o=>{if(o.isSkinnedMesh)meshes.push(o);});
  for(const tier of ['Near','Far']){
    const shoe=src.getObjectByName(tier+'_shoe'),sock=src.getObjectByName(tier+'_sock');
    shoe.geometry=joinFootwear(shoe.geometry,sock.geometry);sock.removeFromParent();
  }
  if(NEU)for(const [tier,k] of [['Near',5],['Far',2]])for(const part of ['jersey','shorts']){const m=src.getObjectByName(tier+'_'+part);tidyKit(m.geometry,part==='jersey',k);if(part==='jersey')freeArmpit(m);}
  GLB.far=new Map();
  for(const o of meshes.filter(o=>o.name.startsWith('Far_')&&o.parent)){
    const near=src.getObjectByName(o.name.replace('Far_','Near_'));
    GLB.far.set(near.geometry,o.geometry);o.removeFromParent();
  }
}
// Grundgerüst einer Figur: Körper, Gelenke und alle Clips, unabhängig vom Aussehen. Zehn davon in einem Bild ließen das Spiel beim
// Rundenstart hängen (auf dem iPhone 0,2 bis 0,4 s). Deshalb baut stockRigs sie vorher, eine je Bild, solange die Szene stillsteht.
const RIG_POOL=[];
function rigBase(){
  const body=GLB.clone(GLB.src),bodyMx=new T3.AnimationMixer(body),handMx=new T3.AnimationMixer(body),A={},hands={};
  // Finger laufen in einem eigenen Mixer: Mehr als die Hälfte der Spuren bewegt nur sie, und aus der Ferne sieht man sie nicht.
  // mx.far schaltet sie ab (die Finger behalten ihre letzte Haltung).
  const start=(m,clip)=>{const a=m.clipAction(clip);a.play();a.timeScale=0;a.setEffectiveWeight(0);return a;};
  GLB.split??=Object.fromEntries(Object.entries(GLB.clips).map(([k,c])=>{const f=t=>/DEF-(f_|thumb)/.test(t.name);
    return[k,[false,true].map(h=>new T3.AnimationClip(c.name+(h?'-hand':''),c.duration,c.tracks.filter(t=>f(t)===h)))];}));
  for(const k in GLB.split){A[k]=start(bodyMx,GLB.split[k][0]);if(GLB.split[k][1].tracks.length)hands[k]=start(handMx,GLB.split[k][1]);}
  const mx={far:false,posed:false,update(d){bodyMx.update(d);if(this.far&&this.posed)return;this.posed=true;
    for(const k in hands){const h=hands[k],a=A[k];h.time=a.time;h.setEffectiveWeight(a.getEffectiveWeight());}handMx.update(d);}};
  return{body,A,mx};
}
function stockRigs(){if(GLB.ok&&RIG_POOL.length<10)RIG_POOL.push(rigBase());}
function makeGLBRig(team,num,look){
  const L=look||randLook(),c=TEAM[team],root=new T3.Group(),{body,A,mx}=RIG_POOL.pop()||rigBase();
  root.add(body);
  const B={},lod=[],omit=[],sway=[],hair='Near_Hair'+L.hair;
  const dye=(k,color)=>playerMaterial(k,color,'');
  const ink=new T3.Color(c.trim);
  // Stoff-Uniforms je Figur; die Karte hat eine eigene Figur mit gleicher Nummer
  const swayU=()=>({swayA:{value:new T3.Vector3()},swayB:{value:new T3.Vector3()},swayUp:{value:new T3.Vector3(0,1,0)}}),kit=NEU?(L.card?'k':''):'';
  const materials={
    jersey:jerseyNum(team,num,kit,swayU()),
    shorts:playerMaterial('shorts'+team+(NEU?num+kit:''),c.shorts,`
      diffuseColor.rgb=mix(diffuseColor.rgb,sideInk,${SIDE_PANEL});
      diffuseColor.rgb=mix(accent,diffuseColor.rgb,${NEU?'smoothstep(.42,.48,vColor.r)':'smoothstep(.32,.89,vColor.r)'});`,
      {sideInk:{value:new T3.Color(c.shortsStripe)},accent:{value:ink},...swayU()},null,NEU?'shorts':''),
    skin:dye('skin'+L.skin,SKINC[L.skin]),
    shoe:playerMaterial('shoes'+team,c.shoe,`if(kitUV.x>.5){diffuseColor.rgb=mix(accent,vec3(.97),smoothstep(.58,.93,vColor.r));}
      else{diffuseColor.rgb=mix(sole,diffuseColor.rgb,smoothstep(.22,.85,vColor.r));}`,{accent:{value:ink},sole:{value:new T3.Color(c.sole)}}),
    hair:playerMaterial('hair'+L.hairC+'_'+num%TIES.length,HAIRC[L.hairC],
      'diffuseColor.rgb=mix(diffuseColor.rgb,accent,smoothstep(.45,.55,kitUV.x));',{accent:{value:new T3.Color(TIES[num%TIES.length])}})
  };
  // Neuer Look: Blick, Lidschlag und Kopfmitte je Figur (setzt faceLife). Die Karte hat eine eigene Figur mit gleicher Nummer.
  const eyes={gaze:{value:new T3.Vector2()},lid:{value:0},headC:{value:new T3.Vector3()}},own=NEU?team+num+(L.card?'k':''):'';
  if(NEU)materials.skin.userData.neu='haut';
  let skeleton,expression,faceMesh;
  body.traverse(o=>{
    if(o.isBone){B[o.name.replace('DEF-','')]=o;return;}
    if(!o.isSkinnedMesh)return;
    if(o.name.startsWith('Near_Hair')&&o.name!==hair){omit.push(o);return;}
    const part=o.material.name;
    if(part==='face'){
      const cell=new T3.Vector2(num%2,GIRL?1:0);
      // Die vier Atlasfelder behalten Augen und Wimpern. Nur die Mundkurve
      // und die Höhe der Brauen ändern sich. Varianten zwischen Figuren teilen.
      const atlas=o.material.map;
      expression=mood=>{
        const material=playerMaterial('face'+L.skin+':'+cell.x+cell.y+':'+(NEU?own:mood),SKINC[L.skin],`
          ${NEU?`if(vColor.b<.25){ // Auge: Weiß, Iris, Pupille
            vec2 eye=(kitUV-.5)*2.,q=eye-gaze;float r=length(q);
            vec3 iris=mix(vec3(.045,.020,.011),vec3(.145,.066,.030),smoothstep(-.25,.45,q.y));
            diffuseColor.rgb=mix(vec3(.66,.60,.54),iris,smoothstep(.63,.57,r));
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.012,.006,.004),smoothstep(.07,.03,abs(r-.58))*.8);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.004),smoothstep(.29,.24,r));
            float shut=lid<.01?-2.:mix(-.46,.30,lid)-.22*eye.x*eye.x*lid; // Unterkante des Oberlids
            totalEmissiveRadiance+=vec3(.85)*smoothstep(.11,.07,length(eye-gaze*.4-vec2(-.20,-.13)))*step(shut,eye.y);
            diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*.86,smoothstep(.05,-.02,eye.y-shut));
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018,.010,.008),smoothstep(.10,.05,abs(eye.y-shut))*step(.01,lid));
            diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*.86,smoothstep(.02,.10,eye.y-shut)*smoothstep(.75,.95,lid));
          }else if(vColor.b<.75){diffuseColor.rgb=vec3(.018,.010,.008);}else{
            vec4 ink=texture2D(map,(clamp(kitUV,.002,.998)+cell)*.5);ink.a*=step(.0001,kitUV.x);
            diffuseColor.rgb=mix(diffuseColor.rgb,ink.rgb*mix(vec3(1.),diffuseColor.rgb*1.6,.5),ink.a);
          }`:`
          vec2 uvFace=kitUV;
          float mouthX=(kitUV.x-.5)/(.116+.018*cell.x);
          if(kitUV.y>.67&&kitUV.y<.89&&abs(mouthX)<1.1){
            float curve=.043*min(1.,mouthX*mouthX);
            uvFace.y+=(1.-mood)*(.021-curve);
          }
          if(kitUV.y>.33&&kitUV.y<.456)uvFace.y+=mood*.011;
          vec4 ink=texture2D(map,(uvFace+cell)*.5);
          diffuseColor.rgb=mix(diffuseColor.rgb,ink.rgb,ink.a);`}`,
          {cell:{value:cell},mood:{value:mood},...eyes},atlas);
        if(NEU){material.userData.neu='gesicht';Object.assign(eyes,material.userData.eyes??={...eyes});faceMesh=o;}
        o.material=NEU?neuMat(material,'figur'):COMIC?toonMat(material):material;
        if(NEU&&o.morphTargetDictionary.smile!==undefined)o.morphTargetInfluences[o.morphTargetDictionary.smile]=.3+mood*.6;
      };
      expression(0);
    }else o.material=materials[part];
    if(o.morphTargetDictionary?.girl!==undefined)o.morphTargetInfluences[o.morphTargetDictionary.girl]=GIRL?1:0;
    // Neuer Look: Gesichtsformen je Figur mischen, damit nicht alle gleich aussehen
    if(o.morphTargetDictionary?.formA!==undefined){const m=mulberry(num*31+L.skin*7+L.hair*3+1),w=[m(),m(),m()].map(v=>v*v),q=.85/(w[0]+w[1]+w[2]);
      ['formA','formB','formC'].forEach((k,i)=>{o.morphTargetInfluences[o.morphTargetDictionary[k]]=w[i]*q;});}
    o.skeleton=skeleton||(skeleton=o.skeleton);
    o.castShadow=true;o.frustumCulled=false;
    lod.push({mesh:o,near:o.geometry,far:GLB.far.get(o.geometry)});
  });
  for(const o of omit)o.removeFromParent();
  const caster=NEU?shadowBody(lod,skeleton):null;
  for(const [name,bone] of Object.entries(B))if(name.startsWith('HairPivot'+L.hair))
    sway.push({pv:bone,th:0,side:name.endsWith('L')?1:name.endsWith('R')?-1:0});
  root.updateMatrixWorld(true);
  function anchor(bone){
    const a=new T3.Group();bone.add(a);a.quaternion.copy(bone.getWorldQuaternion(_q1).invert());return a;
  }
  const head=anchor(B.head),chest=anchor(B.spine003),crown=new T3.Object3D();
  const hairstyle=body.getObjectByName(hair).geometry;
  if(!hairstyle.boundingBox)hairstyle.computeBoundingBox();
  crown.position.copy(head.worldToLocal(_v1.set(0,GLB.s*hairstyle.boundingBox.max.y,0)));
  head.add(crown);
  const arm=s=>{const k=s>0?'L':'R';return{s,up:B['upper_arm'+k],lo:B['forearm'+k],hand:B['hand'+k],palm:B['f_middle01'+k]||B['hand'+k]};};
  toonify(root);
  const r={glb:true,caster,expression,root,body,B,mx,A,headA:head,chestA:chest,arms:[arm(-1),arm(1)],ph:0,cur:{},ballN:body.getObjectByName('BALL'),sway,lod,skeleton,crown,eyes,faceMesh,cloth:NEU?{jersey:materials.jersey.userData.uniforms,shorts:materials.shorts.userData.uniforms}:null};
  if(NEU)r.fingers=[-1,1].map(s=>Object.keys(B).filter(n=>/^(f_|thumb)/.test(n)&&n.endsWith(s>0?'L':'R')).map(n=>({b:B[n],q:B[n].quaternion.clone(),n})));
  // Bezug für calmWrists: Hand zu Unterarm in der Bindepose, Drehachse ist der Unterarm selbst
  if(NEU)for(const a of r.arms){const i=skeleton.bones.indexOf(a.lo),j=skeleton.bones.indexOf(a.hand);
    a.rest=new T3.Quaternion().setFromRotationMatrix(new T3.Matrix4().multiplyMatrices(skeleton.boneInverses[i],skeleton.boneInverses[j].clone().invert())).invert();
    a.axis=a.hand.position.clone().normalize();}
  // Bezug für calmNeck aus der Grundstellung (die Ruhepose des Mannequins steht anders als alle Clips)
  const nc=A.ready||A.idle;if(nc&&B.head&&B.spine003){nc.setEffectiveWeight(1);nc.time=0;mx.update(0);root.updateMatrixWorld(true);r.nref=neckRef(r).o;nc.setEffectiveWeight(0);}
  // Angelegter Daumen aus dem Jubelclip: Im Clip flex steht der Daumen ab
  if(NEU&&A.cheer){A.cheer.setEffectiveWeight(1);A.cheer.time=.5;mx.update(0);for(const h of r.fingers)for(const f of h)if(f.n.startsWith('thumb'))f.fist=f.b.quaternion.clone();A.cheer.setEffectiveWeight(0);}
  root.rotation.order='YXZ';
  const build=(num*7+L.skin*3)%5-2;
  root.scale.set(1+.024*build,1+.019*((num+L.skin)%5-2),1+.018*build);
  if(!window.__slowBones)quickBones(root);
  return r;
}
// Schatten der Fernstufe: Haut, Trikot, Hose, Schuhe und Kopf als ein Netz, sonst sind es fünf Zeichenaufrufe je Figur. Die Haare
// fehlen, der Kopf wirft genug Schatten. Sichtbar ist das Netz nur, während die Schattenkarte entsteht.
const CASTERS=new Set();
function shadowBody(lod,skeleton){
  if(GLB.caster===undefined){const parts=lod.filter(l=>!l.mesh.name.startsWith('Near_Hair')),names=['girl','formA','formB','formC'];
    if(parts.some(l=>!l.far))GLB.caster=null;
    else{const n=parts.reduce((s,l)=>s+l.far.attributes.position.count,0),g=new T3.BufferGeometry(),pos=new Float32Array(n*3),si=new Uint8Array(n*4),sw=new Uint8Array(n*4),mo=names.map(()=>new Float32Array(n*3)),ix=[];let at=0;
      for(const {mesh,far} of parts){const a=far.attributes,D=mesh.morphTargetDictionary||{},M=far.morphAttributes.position||[];
        for(let i=0;i<a.position.count;i++){pos.set([a.position.getX(i),a.position.getY(i),a.position.getZ(i)],(at+i)*3);
          names.forEach((k,j)=>{const m=M[D[k]];if(m)mo[j].set([m.getX(i),m.getY(i),m.getZ(i)],(at+i)*3);});}
        si.set(a.skinIndex.array,at*4);sw.set(a.skinWeight.array,at*4);for(const v of far.index.array)ix.push(v+at);at+=a.position.count;}
      g.setAttribute('position',new T3.BufferAttribute(pos,3));g.setAttribute('skinIndex',new T3.BufferAttribute(si,4));g.setAttribute('skinWeight',new T3.BufferAttribute(sw,4,true));
      g.morphAttributes.position=mo.map(m=>new T3.BufferAttribute(m,3));g.morphTargetsRelative=true;g.setIndex(ix);
      GLB.caster={g,m:new T3.MeshBasicMaterial(),names};}}
  if(!GLB.caster)return null;
  const o=new T3.SkinnedMesh(GLB.caster.g,GLB.caster.m),src=lod.find(l=>l.mesh.name==='Near_skin').mesh;
  o.name='Schatten';o.bind(skeleton,src.bindMatrix);o.frustumCulled=false;o.castShadow=true;o.visible=false;o.userData.on=false;
  GLB.caster.names.forEach((k,j)=>{o.morphTargetInfluences[j]=src.morphTargetInfluences[src.morphTargetDictionary[k]]||0;});
  src.parent.add(o);return o;
}
// Clips mischen: Nachbarbilder und ähnliche Haltungen liegen nah beieinander, da genügt geradliniges Mischen mit anschließendem
// Normieren (unter etwa 23° Unterschied weniger als 0,02° Abweichung). Die genaue Rechnung mit Winkelfunktionen bleibt für große Winkel.
{const Q=T3.Quaternion,exact=Q.slerpFlat;
  Q.slerpFlat=function(d,i,a,j,b,k,t){
    const x=a[j],y=a[j+1],z=a[j+2],w=a[j+3],X=b[k],Y=b[k+1],Z=b[k+2],W=b[k+3];
    if(t>0&&t<1){const c=x*X+y*Y+z*Z+w*W;if(c<.98&&c>-.98){exact.call(Q,d,i,a,j,b,k,t);return;}
      const u=c<0?-t:t,v=1-t,p=v*x+u*X,q=v*y+u*Y,r=v*z+u*Z,s=v*w+u*W,n=1/Math.sqrt(p*p+q*q+r*r+s*s);d[i]=p*n;d[i+1]=q*n;d[i+2]=r*n;d[i+3]=s*n;return;}
    if(t<=0){d[i]=x;d[i+1]=y;d[i+2]=z;d[i+3]=w;}else{d[i]=X;d[i+1]=Y;d[i+2]=Z;d[i+3]=W;}};}
// Gelenkmatrizen nur neu rechnen, wenn sich etwas geändert hat. three.js rechnet bei jedem getWorldPosition die ganze Kette bis zur
// Halle neu, und poseGLB fragt pro Bild und Figur Dutzende Male (Bein- und Arm-IK, Hals, Handgelenke). Auf dem iPhone 16 kostete
// das gut 10 der 16 ms eines Bildes. Jeder Knoten merkt sich seine letzten Werte und einen Zählerstand der Weltmatrix.
// Während poseGLB zählt QUICK.e jede Änderung an einem Gelenk. Hat ein Knoten den aktuellen Stand schon, stimmt auch die ganze Kette
// über ihm, und die Abfrage kostet nichts (vorher rund 700 Prüfungen je Figur und Bild). Wer in dieser Zeit etwas anderes als die
// Drehung eines Knochens ändert (Wurzel, Position), ruft danach updateMatrixWorld auf, das zählt nur weiter.
const QUICK={pose:false,e:0};
function quickSync(o){
  const f=o._quick,P=o.parent,p=o.position,q=o.quaternion,s=o.scale,c=f.c;let fresh=false;
  if(c[0]!==p.x||c[1]!==p.y||c[2]!==p.z||c[3]!==q._x||c[4]!==q._y||c[5]!==q._z||c[6]!==q._w||c[7]!==s.x||c[8]!==s.y||c[9]!==s.z){
    c[0]=p.x;c[1]=p.y;c[2]=p.z;c[3]=q._x;c[4]=q._y;c[5]=q._z;c[6]=q._w;c[7]=s.x;c[8]=s.y;c[9]=s.z;
    o.matrix.compose(p,q,s);fresh=true;}
  const g=P&&P._quick;
  if(g){if(f.of!==g||f.seen!==g.ver){f.of=g;f.seen=g.ver;fresh=true;}}
  else if(P){const e=P.matrixWorld.elements,m=f.m??=new Float64Array(16).fill(NaN);for(let i=0;i<16;i++)if(m[i]!==e[i]){m[i]=e[i];fresh=true;}}
  if(fresh){if(P)o.matrixWorld.multiplyMatrices(P.matrixWorld,o.matrix);else o.matrixWorld.copy(o.matrix);f.ver++;}
  o.matrixWorldNeedsUpdate=false;return fresh;}
function quickWorld(up,down){
  if(QUICK.pose&&!down){const f=this._quick;if(f.at===QUICK.e)return;if(up&&this.parent?._quick)this.parent.updateWorldMatrix(true,false);quickSync(this);if(up)f.at=QUICK.e;return;}
  if(up&&this.parent)this.parent.updateWorldMatrix(true,false);quickSync(this);
  if(down)for(const c of this.children)c.updateWorldMatrix(false,true);}
function quickAll(force){if(QUICK.pose){QUICK.e++;return;}
  const fresh=quickSync(this),l=this.children;for(let i=0;i<l.length;i++){const c=l[i];
  if(c._quick&&!c.visible)continue;c.updateMatrixWorld(fresh||force);}}
function quickBones(root){root.traverse(o=>{if(o.isMesh)return;
  o._quick={at:-1,c:new Float64Array(10).fill(NaN),ver:0,seen:-1,of:null,m:null};o.updateWorldMatrix=quickWorld;o.updateMatrixWorld=quickAll;
  // Die Euler-Winkel der Knochen liest niemand, sie nach jeder Drehung nachzuführen kostet nur Zeit
  if(o.isBone)o.quaternion._onChange(()=>{QUICK.e++;});});}
function rotWorld(bone,q){const pq=bone.parent.getWorldQuaternion(_q3).normalize();bone.quaternion.premultiply(_q2.copy(pq).invert().multiply(q).multiply(pq)).normalize();bone.updateMatrixWorld(true);}
// wie rotWorld, aber ohne die Kinder sofort zu aktualisieren (danach einmal updateMatrixWorld)
// Die Figuren sind je Achse leicht verschieden gestreckt (root.scale). getWorldQuaternion liefert dann Drehungen, deren Länge nicht
// genau 1 ist. Ohne normalize() bricht slerp ab und nimmt die volle Drehung statt des Anteils: Der Arm zuckt.
function rotWorldN(bone,q){const pq=bone.parent.getWorldQuaternion(_q3).normalize();bone.quaternion.premultiply(_q2.copy(pq).invert().multiply(q).multiply(pq)).normalize();}
const ikUpper=new T3.Quaternion(),ikLower=new T3.Quaternion(),ikRotation=new T3.Quaternion();
const ikNormal=new T3.Vector3(),ikPole=new T3.Vector3();
function ik2(a,T,pole,w){
  if(w<.002)return;
  const {up,lo,hand}=a;
  ikUpper.copy(up.quaternion);ikLower.copy(lo.quaternion);
  const S=up.getWorldPosition(_v1),E=lo.getWorldPosition(_v2),H=hand.getWorldPosition(_v3);
  const la=S.distanceTo(E),lb=E.distanceTo(H),maxR=la+lb,kneeZone=maxR*.93,capR=maxR*.986;
  const rawD=S.distanceTo(T);
  // Soft-Reach ab 93 % Strecklänge verhindert 180°-Knie-Pop und Achsensprung bei gestreckten Armen
  const softD=rawD>kneeZone?kneeZone+(capR-kneeZone)*Math.tanh((rawD-kneeZone)/(capR-kneeZone)):rawD;
  const d=clamp(softD,Math.abs(la-lb)+.01,capR);
  const u=_v4.subVectors(S,E),v=_v5.subVectors(H,E),th0=u.angleTo(v),th1=Math.acos(clamp((la*la+lb*lb-d*d)/(2*la*lb),-1,1));
  ikNormal.crossVectors(u,v);
  // Nur bei fast gestrecktem/kollinearem Gelenk auf die Soll-Biegeebene (E-S)×(pole-S) ausweichen;
  // sonst das Vorzeichen von u×v nie umkehren, da th1-th0 fest an u×v gebunden ist.
  if(ikNormal.lengthSq()<1e-4){
    ikNormal.subVectors(E,S).cross(ikPole.subVectors(pole,S));
    if(ikNormal.lengthSq()<1e-8)ikNormal.subVectors(T,S).cross(ikPole.subVectors(pole,S));
  }
  // Die Weltabfragen aktualisieren die jeweilige Gelenkkette. Finger und Anbauteile
  // brauchen nur die fertige Pose.
  if(ikNormal.lengthSq()>1e-10)rotWorldN(lo,ikRotation.setFromAxisAngle(ikNormal.normalize(),th1-th0));
  hand.getWorldPosition(H);
  rotWorldN(up,ikRotation.setFromUnitVectors(_v4.subVectors(H,S).normalize(),_v5.subVectors(T,S).normalize()));
  lo.getWorldPosition(E);
  const ax=_v4.subVectors(T,S).normalize(),e=_v5.subVectors(E,S),pv=ikPole.subVectors(pole,S);
  e.addScaledVector(ax,-e.dot(ax));pv.addScaledVector(ax,-pv.dot(ax));
  const eSq=e.lengthSq(),pvSq=pv.lengthSq();
  if(eSq>1e-5&&pvSq>1e-5){
    // Bei fast gestrecktem Gelenk den Twist ausblenden, sonst springt atan2 um 180°
    const tw=smooth(clamp((Math.sqrt(eSq)-.015)/.04,0,1));
    if(tw>.001){
      const ang=Math.atan2(ax.dot(ikNormal.crossVectors(e,pv)),e.dot(pv));
      rotWorldN(up,ikRotation.setFromAxisAngle(ax,ang*tw));
    }
  }
  if(w<.999){up.quaternion.slerp(ikUpper,1-w);lo.quaternion.slerp(ikLower,1-w);}
}
// Post-Mixer-Inertialisierung: dämpft sprunghafte Pose-Wechsel zwischen den 32 heterogenen Clips (inkl. …U)
const INERT_NAMES=['hips','spine001','spine002','spine003','shoulderL','shoulderR','upper_armL','upper_armR','forearmL','forearmR','thighL','thighR','shinL','shinR'];
const _iqA=new T3.Quaternion(),_iqB=new T3.Quaternion(),_iqI=new T3.Quaternion();
function inertPose(r,c,dt,switched,skipArms=false){
  const list=r.inertBones||(r.inertBones=INERT_NAMES.map(n=>r.B[n]).filter(Boolean));
  const armMask=r.inertArmMask||(r.inertArmMask=list.map(b=>/upper_arm|forearm/.test(b.name)));
  if(!c.inertPrev){
    c.inertPrev=list.map(b=>b.quaternion.clone());
    c.inertRaw=list.map(b=>b.quaternion.clone());
    c.inertOff=list.map(()=>new T3.Quaternion());
    return;
  }
  const decay=dt>1e-4?1-Math.exp(-dt*18):0;
  for(let i=0;i<list.length;i++){
    const b=list[i],cur=b.quaternion,prev=c.inertPrev[i],raw=c.inertRaw[i],off=c.inertOff[i];
    // Sprung gegen die ungedämpfte Mixer-Pose des Vorframes messen (verhindert Rückkopplung bei schnellen Clips)
    const rawAng=2*Math.acos(Math.min(1,Math.abs(raw.dot(cur))));
    raw.copy(cur);
    if(skipArms&&armMask[i]){
      off.identity();
      prev.copy(cur);
      continue;
    }
    if(switched||rawAng>.38){
      // Residualen Offset so setzen, dass off * cur == prev (nahtlose Fortsetzung)
      _iqA.copy(cur).invert();
      off.copy(prev).multiply(_iqA);
      if(off.w<0)off.set(-off.x,-off.y,-off.z,-off.w);
    }
    if(decay>0&&off.w<.99999){
      off.slerp(_iqI,decay);
    }
    if(off.w<.99999){
      cur.premultiply(off).normalize();
    }
    prev.copy(cur);
  }
}
// Post-IK Winkelraten-Begrenzer für nicht ball-gekoppelte Gelenke: fängt unnatürliche >18°-Sprünge pro 60-Hz-Frame ab
// lockMask: Bit 1 = rechter Arm (i=5,7), Bit 2 = linker Arm (i=6,8), 3 = beide Arme
const RATE_BONES=['hips','thighL','thighR','shinL','shinR','upper_armR','upper_armL','forearmR','forearmL'];
function smoothJointPops(p,r,c,dt,lockMask){
  const list=r.rateBones||(r.rateBones=RATE_BONES.map(n=>r.B[n]));
  if(!c.finalQ){c.finalQ=list.map(b=>b?b.quaternion.clone():null);return;}
  if(!(dt>1e-4)){
    for(let i=0;i<list.length;i++)if(list[i]&&c.finalQ[i])c.finalQ[i].copy(list[i].quaternion);
    return;
  }
  // Schrittbegrenzung auch bei nachgeholten Culling-Frames (dt bis 0,1s) deckeln, damit beim Einblenden nichts springt
  const maxStep=clamp(dt*19.5,.28,.42);
  for(let i=0;i<list.length;i++){
    const b=list[i],pq=c.finalQ[i];
    if(!b||!pq)continue;
    if(i>=5){
      const isLeft=i===6||i===8;
      if(lockMask&(isLeft?2:1)){pq.copy(b.quaternion);continue;}
    }
    const dot=Math.min(1,Math.abs(pq.dot(b.quaternion)));
    const ang=2*Math.acos(dot);
    if(ang>maxStep){
      const frac=maxStep/ang;
      _iqA.copy(pq).slerp(b.quaternion,frac).normalize();
      b.quaternion.copy(_iqA);
    }
    pq.copy(b.quaternion);
  }
}
// Hüftdrehung beim Seitwärtslaufen, Überblenden). Steht ein Fuß im Clip auf dem Boden (Knöchel unten = flach,
// sonst Fußspitze unten), merkt sich der Fuß (ox, oz) den Abstand zwischen Clip-Fuß und dem Punkt, an dem er aufgesetzt hat;
// Zwei-Knochen-IK zieht das Bein dorthin, der Fuß behält die Drehung aus dem Clip. Wird der Abstand zu groß,
// entlastet ein kleiner Schritt den Fuß, während das andere Bein trägt.
// Nach dem Abheben baut sich der Abstand in einer S-Kurve ab (FOOT.rel Sekunden).
// flat/toe/ground/swing in Metern der unskalierten Clips, im Gebrauch mal GLB.s
const FOOT={flat:.135,toe:.05,groundF:.105,groundT:.025,swing:.104,drag:.17,cap:.3,step:.13,stepT:.2,lift:.07,rel:.22};
const _fA=new T3.Vector3(),_fT=new T3.Vector3(),_fK=new T3.Vector3(),_fH=new T3.Vector3(),_fP=new T3.Vector3(),_fPole=new T3.Vector3(),_fQ=new T3.Quaternion(),_fQ2=new T3.Quaternion();
function footIK(p,r,c,dt,s,busy,dip=0){
  if(!r.legs)r.legs=['L','R'].map(k=>({k,up:r.B['thigh'+k],lo:r.B['shin'+k],hand:r.B['foot'+k],toe:r.B['toe'+k]}));
  if(!r.legs[0].up||!r.legs[0].toe)return;
  const F=c.feet||(c.feet=r.legs.map(()=>({ox:0,oz:0,m:'',lx:0,lz:0,st:-1,ikW:0,gy:0})));
  // Sprung im Weg (neue Runde, Wiederholung): nichts festhalten
  const jump=c.fx!==undefined&&Math.hypot(p.x-c.fx,p.z-c.fz)>.6;c.fx=p.x;c.fz=p.z;
  if(jump){F.forEach(f=>{f.ox=f.oz=0;f.m='';f.st=-1;f.ikW=0;f.gy=0;});return;}
  const calm=s<.6&&!busy&&!(p.act&&/pass|catch/.test(p.act.k));
  // Laufrichtung im Körper-Koordinatensystem (Spiel: x, z → three: x, −z), mit der Drehung der Figur
  const ca=Math.cos(r.root.rotation.y),sa=Math.sin(r.root.rotation.y),wx=p.vx||0,wz=-(p.vz||0),bx=ca*wx-sa*wz,bz=sa*wx+ca*wz,bs=Math.hypot(bx,bz);
  const stopping=G.phase==='approach'&&G.stopElapsed!==null&&G.stopElapsed>TAPE_STOP-.3;
  // Seitliche Ausweich-/Kontaktkorrektur (steerStep/limitContact): Fuß setzt früher nach statt nachzuziehen
  const deflected=Math.abs(p.steer||0)>.12;
  const dragLim=(deflected?.135:FOOT.drag)*GLB.s,capLim=(deflected?.23:FOOT.cap)*GLB.s;
  // Bei Einbein-Korbleger (leapLegs) oder in der Luft Foot-IK weich ausblenden, damit beide Systeme nicht kämpfen
  const leapFade=p.act?.leap&&p.act.k==='layup'?1-smooth(clamp(p.act.t/.08,0,1)):1;
  const airFade=1-smooth(clamp(((p.jy||0)-.015)/.05,0,1));
  const legMaster=leapFade*airFade;
  // Vorwärtsrichtung des Beckens für stabilen Knie-Pole-Fallback
  const hipAng=r.root.rotation.y+(c.hyw||0),hfx=Math.sin(hipAng),hfz=Math.cos(hipAng);
  // Beide Standpunkte im selben Bild vergleichen. Sonst bekommt bei einer
  // Drehung immer das zuerst bearbeitete Bein den Ausgleichsschritt.
  let first=0;
  if(F[0].m&&F[1].m&&F[0].st<0&&F[1].st<0){
    for(let i=0;i<2;i++){
      const leg=r.legs[i],f=F[i];
      (f.m==='f'?leg.hand:leg.toe).getWorldPosition(_fA);
      f.error=Math.hypot(f.lx-_fA.x,f.lz-_fA.z);
    }
    if(F[1].error>F[0].error)first=1;
  }
  const scaleY=GLB.s*r.root.scale.y,gk=dt>1e-4?1-Math.exp(-dt*22):0,wk=dt>1e-4?1-Math.exp(-dt*24):0;
  for(let j=0;j<2;j++){const i=first^j,L=r.legs[i],f=F[i],o=F[1-i];
    L.hand.getWorldPosition(_fA);L.toe.getWorldPosition(_fT);
    // Schwungbein: Der Clip bewegt den Fuß (relativ zur Figur) in Laufrichtung bzw. im Stand überhaupt merklich
    const lo=r.root.worldToLocal(_fK.copy(_fA));
    if(f.px!==undefined&&dt>1e-4){const vx=(lo.x-f.px)/dt,vz=(lo.z-f.pz)/dt,q=1-Math.exp(-dt*30);f.vx=lerp(f.vx||0,vx,q);f.vz=lerp(f.vz||0,vz,q);}
    f.px=lo.x;f.pz=lo.z;
    const along=bs>.3?((f.vx||0)*bx+(f.vz||0)*bz)/bs:Math.hypot(f.vx||0,f.vz||0),swing=along>(bs>.3?.45:.6);
    const flat=!swing&&_fA.y<(FOOT.flat+dip)*GLB.s&&_fT.y<(FOOT.toe+dip)*GLB.s,toe=!swing&&!flat&&_fT.y<(FOOT.toe+dip)*GLB.s*.8,m=flat?'f':toe?'t':'';
    const P=flat?_fA:_fT;
    if(f.st>=0){ // kleiner Schritt: Abstand weich auf null, Fuß im Bogen
      // Beim Pivot und Sprint muss das Bein vor dem nächsten Bodenkontakt wieder frei sein.
      f.st+=dt/lerp(FOOT.stepT,.105,smooth(clamp(Math.max((s-1.4)/4,c.turn/6),0,1)));const u=Math.min(1,f.st),e=1-u*u*(3-2*u);f.ox=f.sx*e;f.oz=f.sz*e;
      if(u>=1){f.st=-1;f.m=m;f.lx=P.x;f.lz=P.z;f.ox=f.oz=0;
        // Nach dem Aufsetzen dürfen weder der alte Bodenpunkt noch ein
        // früherer Schwungversatz in den nächsten Schritt hineinwirken.
        f.rt=undefined;f.groundY=Math.min(P.y+dip,(flat?FOOT.groundF:FOOT.groundT)*scaleY);}}
    else if(m){
      if(m!==f.m){f.lx=P.x+f.ox;f.lz=P.z+f.oz;f.groundY=Math.min(P.y+dip,(flat?FOOT.groundF:FOOT.groundT)*scaleY);f.m=m;}
      f.ox=f.lx-P.x;f.oz=f.lz-P.z;const d=Math.hypot(f.ox,f.oz);
      if(!stopping&&calm&&d>FOOT.step&&o.st<0){f.st=0;f.sx=f.ox;f.sz=f.oz;}
      // Beim Antritt darf das hintere Bein abdrücken, sobald das
      // vordere wieder sinkt. Sonst zieht der Rumpf den Standfuß mit.
      else if(!stopping&&!calm&&d>dragLim&&(o.st<0||(s>1.4&&o.st>=.3))){f.st=0;f.sx=f.ox;f.sz=f.oz;}
      // Kann gerade kein Schritt starten (anderes Bein im Schritt), rutscht der Punkt ab capLim mit, statt das Bein zu überstrecken
      else if(d>capLim){const q=capLim/d;f.ox*=q;f.oz*=q;f.lx=P.x+f.ox;f.lz=P.z+f.oz;}}
    else{ // abgehoben: Abstand in einer weichen S-Kurve abbauen (sonst springt das Knie im ersten Bild nach vorn)
      if(f.m||f.rt===undefined){f.m='';f.rt=0;f.rx=f.ox;f.rz=f.oz;}
      f.rt=Math.min(1,f.rt+dt/FOOT.rel);const e=1-f.rt*f.rt*(3-2*f.rt);f.ox=f.rx*e;f.oz=f.rz*e;}
    // Schwungbein, das im Clip-Gemisch über den Boden schleift (Überblenden, flacher Seitschritt): etwas anheben
    f.h=lerp(f.h||0,swing?FOOT.lift*.8*clamp((along-.3)/1.2,0,1):0,1-Math.exp(-dt*18));
    const lift=(f.st>=0?FOOT.lift*Math.sin(Math.PI*Math.min(1,f.st)):0)+Math.max(0,f.h-Math.max(0,_fA.y-FOOT.swing*GLB.s));
    const wantG=m&&f.st<0&&(!busy||dip>.002)?clamp((f.groundY??P.y)-P.y,-.055,.055+dip):0;
    f.gy=gk>0?lerp(f.gy||0,wantG,gk):(f.gy||0);
    const active=Math.abs(f.ox)+Math.abs(f.oz)+lift+Math.abs(f.gy)>=.002;
    const wantW=active?legMaster:0;
    f.ikW=wk>0?lerp(f.ikW||0,wantW,wk):(wantW||f.ikW||0);
    if(f.ikW<.002)continue;
    // Ziel des Knöchels; Knie bleibt stabil in seiner Ebene (Fallback nach vorn bei gestrecktem Bein)
    L.hand.getWorldQuaternion(_fQ);
    const T=_fP.set(_fA.x+f.ox,_fA.y+lift+f.gy,_fA.z+f.oz);
    L.up.getWorldPosition(_fH);L.lo.getWorldPosition(_fK);
    _fPole.subVectors(_fK,_fH.add(_fA).multiplyScalar(.5));
    const bendL=_fPole.length();
    if(bendL<.06){
      const fw=1-bendL/.06;
      if(bendL>1e-4)_fPole.divideScalar(bendL);else _fPole.set(0,0,0);
      _fPole.x=lerp(_fPole.x,hfx,fw);_fPole.z=lerp(_fPole.z,hfz,fw);
    }
    const pole=_fPole.normalize().multiplyScalar(.6).add(_fK);
    ik2(L,T,pole,f.ikW);
    const targetQ=L.lo.getWorldQuaternion(_fQ2).normalize().invert().multiply(_fQ).normalize();
    L.hand.quaternion.slerp(targetQ,f.ikW).normalize();L.hand.updateMatrixWorld(true);}
}
// Neuer Look: Die Mocap-Daten des Sprungwurfs enthalten keine Handgelenke. Bis zum Abwurf die Finger hinter dem Ball
// aufrichten, danach die Hand nach vorn abklappen und halten, bis der Arm sinkt. Winkel der Finger gegen die Senkrechte
// (Bogenmaß, nach vorn positiv) über die Clip-Zeit; die Hand wird nur nach vorn gedreht, nie zurück.
const SNAP=[[.15,-.75],[.205,-.42],[.245,-.3],[.335,1.9],[1,1.9]];
function shotSnap(r,t,a){
  if(t<=SNAP[0][0]||t>=.68)return;
  const arm=r.arms[0],hand=arm.hand,i=SNAP.findIndex(k=>k[0]>=t),[t0,v0]=SNAP[i-1],[t1,v1]=SNAP[i];
  const finger=arm.palm.getWorldPosition(_fT).sub(hand.getWorldPosition(_fA));
  const tilt=Math.atan2(finger.x*Math.sin(a)+finger.z*Math.cos(a),finger.y);
  const w=smooth(clamp((t-.15)/.05,0,1))*smooth(clamp((.68-t)/.18,0,1));
  const turn=Math.max(0,lerp(v0,v1,smooth((t-t0)/(t1-t0)))-tilt)*w;
  if(turn>.001)rotWorld(hand,_fQ.setFromAxisAngle(_fH.set(Math.cos(a),0,-Math.sin(a)),turn));
}
// Der Wurfclip gibt die Handdrehung vor. Die tatsächliche Handfläche
// bis zur Freigabe an den Ball legen, auch bei anderer Körpergröße.
function shotGrip(r,t,a){
  if(t<=.12||t>=.29)return;
  const arm=r.arms[0],hand=arm.hand;
  hand.getWorldQuaternion(_fQ);
  hand.getWorldPosition(_fA);
  const finger=arm.palm.getWorldPosition(_fT).sub(_fA);
  if(finger.lengthSq()<1e-6)return;
  const normal=_fH.set(Math.cos(a),0,-Math.sin(a)).cross(finger).normalize();
  const target=r.ballN.getWorldPosition(_fP).addScaledVector(normal,-BALL_RADIUS-.014).sub(finger);
  arm.lo.getWorldPosition(_fPole);
  const w=smooth(clamp((t-.12)/.05,0,1))*smooth(clamp((.29-t)/.05,0,1));if(w<.002)return;
  ik2(arm,target,_fPole,w);
  hand.quaternion.copy(arm.lo.getWorldQuaternion(_fQ2).normalize().invert().multiply(_fQ)).normalize();
  hand.updateMatrixWorld(true);
}
// Neuer Look: Im Wurfclip kippt der Ellbogen nach dem Abwurf nach oben weg und springt dann zurück. Von der Lage beim
// Abwurf gleichmäßig zur gestreckten Haltung führen (r.elbow: Versatz zur Schulter, vorn/oben/seitlich); die Hand bleibt, wo sie ist.
const ELBOW_UP=[.13,.25,0];
function shotElbow(r,t,a){
  if(t<.15||t>=.5)return;
  const arm=r.arms[0],hand=arm.hand,sn=Math.sin(a),cs=Math.cos(a);
  const S=arm.up.getWorldPosition(_fH),E=arm.lo.getWorldPosition(_fPole).sub(S);
  if(t<=.24){r.elbow=[E.x*sn+E.z*cs,E.y,E.x*cs-E.z*sn];return;}
  if(!r.elbow)return;
  const u=smooth(clamp((t-.24)/.17,0,1)),[f,y,q]=r.elbow.map((v,i)=>lerp(v,ELBOW_UP[i],u));
  const w=smooth(clamp((t-.24)/.045,0,1))*smooth(clamp((.5-t)/.09,0,1));
  if(w<.002)return;
  hand.getWorldQuaternion(_fQ);
  ik2(arm,hand.getWorldPosition(_fP),_fPole.set(S.x+f*sn+q*cs,S.y+y,S.z+f*cs-q*sn),w);
  hand.quaternion.copy(arm.lo.getWorldQuaternion(_fQ2).normalize().invert().multiply(_fQ)).normalize();
  hand.updateMatrixWorld(true);
}
// Ballistische Sprunghöhe (konstante Erdbeschleunigung: 4*H*u*(1-u)) + Antizipation & Landing-Compression (~200 ms)
function actJY(p){const A=p.act;if(!A)return 0;const t=A.t;
  if(A.k==='shoot'){if(t<.14)return 0;const u=clamp((t-.14)/.48,0,1);return .34*4*u*(1-u);}
  if(A.k==='layup'){if(t<.06)return 0;const u=clamp((t-.06)/.56,0,1);return .56*4*u*(1-u);}
  if(A.k==='block'){if(t<.06)return 0;const u=clamp((t-.06)/.56,0,1);return .42*4*u*(1-u);}
  return 0;}
const LAND_D=.20;
function jumpDip(p,c,dt,jy){
  if(jy>.02)c.peakJy=Math.max(c.peakJy||0,jy);
  if((c.wasJy||0)>.05&&jy<=0){c.landT=0;c.landAmp=clamp((c.peakJy||.34)*.24,.055,.115);c.peakJy=0;}
  c.wasJy=jy;
  let dip=0;
  const A=p.act;
  if(jy<=0&&A){
    if(A.k==='shoot'&&A.t<.14)dip=.08*Math.sin(Math.PI*A.t/.14);
    else if((A.k==='layup'||A.k==='block')&&A.t<.06)dip=.06*Math.sin(Math.PI*A.t/.06);
  }
  if(c.landT!==undefined){
    if(jy>.02){c.landT=undefined;}
    else{
      c.landT+=dt;
      const u=c.landT/LAND_D;
      if(u>=1)c.landT=undefined;
      else{
        const peak=.28,env=(u/peak)*Math.exp(1-u/peak)*smooth(clamp((1-u)/.28,0,1));
        dip=Math.max(dip,(c.landAmp||.07)*env);
      }
    }
  }
  c.dip=dip;return dip;
}
// Hals ruhig halten: Der Mixamo-Jubel wirft den Kopf in den Nacken, Korbleger und Jubel ziehen die Schultern hoch. Beim Mannequin
// zieht das die Haut vom Schulterdach bis unters Kinn (breiter Keil statt Hals), der große Comic-Kopf kippt sichtbar nach hinten.
// Deshalb nach dem Mischen der Clips: Schulter höchstens NECK.sh (rad) höher als in der Grundstellung, Gesicht höchstens NECK.up
// weiter nach oben (gegen die Brust gemessen). Nach unten schauen (Dribbeln) und Schultern nach vorn bleiben unverändert.
const NECK={sh:.1,up:.12};
function neckRef(r){const c=r.chestA.getWorldQuaternion(_q1),cu=_v1.set(0,1,0).applyQuaternion(c).clone(),o={};
  for(const s of['L','R']){const sh=r.B['shoulder'+s],ua=r.B['upper_arm'+s];if(!sh||!ua)continue;
    const d=ua.getWorldPosition(_v2).sub(sh.getWorldPosition(_v3)).normalize();o['e'+s]=Math.asin(clamp(d.dot(cu),-1,1));}
  const hf=_v2.set(0,0,1).applyQuaternion(r.headA.getWorldQuaternion(_q1));o.h=Math.asin(clamp(hf.dot(cu),-1,1));return{cu,o};}
const _nv=new T3.Vector3(),_nt=new T3.Vector3(),_nc=new T3.Vector3(),_nq=new T3.Quaternion();
// Vektor d (normiert) so drehen, dass er gegen die Achse cu höchstens den Winkel lim hat
function capElev(bone,d,cu,lim){const e=Math.asin(clamp(d.dot(cu),-1,1));if(e<=lim)return;
  _nt.copy(d).addScaledVector(cu,-d.dot(cu));if(_nt.lengthSq()<1e-8)return;_nt.normalize().multiplyScalar(Math.cos(lim)).addScaledVector(cu,Math.sin(lim));
  rotWorld(bone,_nq.setFromUnitVectors(d,_nt));}
function calmNeck(r){if(!r.nref||window.__neckOff)return;r.root.updateMatrixWorld(true);
  const cu=_nc.set(0,1,0).applyQuaternion(r.chestA.getWorldQuaternion(_q1)),R=r.nref;
  for(const s of['L','R']){const sh=r.B['shoulder'+s],ua=r.B['upper_arm'+s];if(!sh||!ua)continue;
    // Neuer Look: Wer den Arm über die Schulter hebt, nimmt Schlüsselbein und Schulterblatt mit, sonst knickt die Achsel ein
    let up=0;if(NEU){const fo=r.B['forearm'+s];up=smooth(clamp((_nv.copy(fo.getWorldPosition(_v2)).sub(ua.getWorldPosition(_v3)).normalize().dot(cu)+.15)/.95,0,1));}
    capElev(sh,_nv.copy(ua.getWorldPosition(_v2)).sub(sh.getWorldPosition(_v3)).normalize(),cu,R['e'+s]+NECK.sh+.24*up);}
  capElev(r.B.head,_nv.set(0,0,1).applyQuaternion(r.headA.getWorldQuaternion(_q1)),cu,R.h+NECK.up);}
// Korbleger aus dem Lauf: dynamischer Einbein-Absprung mit kontinuierlicher Flugphase (Schwungknie zieht bis zum
// Scheitelpunkt hoch und öffnet weich zur Landung; Sprungbein streckt beim Abdruck und pendelt unter den Schwerpunkt).
function leapLegs(p,r,A,lx,lz,fx,fz,sb,jy){
  if(!A?.leap||A.k!=='layup'||!r.legs?.[0].up)return;
  const t=A.t,u=clamp((t-.06)/.56,0,1);
  const kneeW=smooth(clamp(t/.11,0,1))*(1-smooth(clamp((t-.46)/.18,0,1)));
  const trailW=smooth(clamp(t/.09,0,1))*(1-smooth(clamp((t-.48)/.16,0,1)));
  const k=GLB.s*r.root.scale.y;
  const driveLift=Math.sin(Math.PI*clamp(u/.92,0,1));
  const trailSwing=smooth(clamp((u-.22)/.68,0,1));
  for(const L of r.legs){const sd=L.k==='L'?-1:1,drive=sd===-sb,w=drive?kneeW:trailW;if(w<.002)continue;
    L.up.getWorldPosition(_fH);
    const f=drive?lerp(.09,.28,driveLift):lerp(-.24,-.03,trailSwing);
    const down=drive?lerp(.70,.44,driveLift):lerp(.81,.72,trailSwing);
    const out=drive?.02:.03;
    _fP.set(_fH.x+fx*f*k+lx*sd*out,_fH.y-down*k,_fH.z-(fz*f*k+lz*sd*out));
    _fPole.set(_fH.x+fx*1.2,_fH.y+(drive?lerp(-.05,.18,driveLift):lerp(-.45,-.18,trailSwing)),_fH.z-fz*1.2);
    L.hand.getWorldQuaternion(_fQ);ik2(L,_fP,_fPole,w);
    // Fußspitze: am Schwungknie locker angewinkelt, am Sprungbein beim Abdruck gestreckt und vor Landung entspannt
    const toeTilt=drive?lerp(.12,.26,driveLift):lerp(.78,.22,trailSwing);
    _fQ.premultiply(_fQ2.setFromAxisAngle(_fT.set(lx,0,-lz),toeTilt));
    const q=L.lo.getWorldQuaternion(_fQ2).invert().multiply(_fQ);L.hand.quaternion.slerp(q,w);L.hand.updateMatrixWorld(true);}
}
// Neuer Look: Die Clips ballen die Hände zur Faust, sobald der Ball weg ist. Finger zur offenen Ruhehaltung hin mischen:
// beim Dribbeln und Fangen weit offen, in der Abwehr offen, sonst locker. Jubel, Wurf und gehaltener Ball behalten den Clip.
function openHands(p,r,c,A,sb,guarding,k){
  const has=ball.owner===p,free=!A||A.k==='pass',coming=ball.pass?.receiver===p||ball.fl?.pass?.receiver===p||A?.k==='catch'&&!has;
  for(let i=0;i<2;i++){const dribbling=has&&!ball.hold&&(i?1:-1)===sb;
    const want=coming?.85:!free||has&&ball.hold?0:dribbling?.8:guarding?.7:.5,w=c['fo'+i]=lerp(c['fo'+i]||0,want,k);
    if(w>.01)for(const f of r.fingers[i])f.b.quaternion.slerp(f.q,w);}
}
// Handgelenke: Das Skelett hat keine Drehknochen im Unterarm. Dreht ein Clip die Hand stark (flex: 155°), sitzt die ganze
// Drehung im Handgelenk, und die Haut wringt sich dort zusammen. Deshalb übernimmt der Unterarm die Hälfte der Drehung um
// seine eigene Achse; Lage und Richtung der Hand bleiben dabei gleich (Ballkontakt). Freie Hände (free = 1: Jubel, Laufen,
// Abwehr) werden zusätzlich auf natürliche Winkel begrenzt.
const WRIST={bend:.16,twist:1.2};
function calmWrists(r,free){
  for(const a of r.arms){if(!a.rest)continue;
    const d=_q1.copy(a.hand.quaternion).multiply(a.rest),x=a.axis,dot=d.x*x.x+d.y*x.y+d.z*x.z;
    let t=2*Math.atan2(dot,d.w);t=Math.atan2(Math.sin(t),Math.cos(t));
    const sw=_q2.setFromAxisAngle(x,-t).multiply(d);if(sw.w<0)sw.set(-sw.x,-sw.y,-sw.z,-sw.w);
    const bend=2*Math.acos(Math.min(1,sw.w)),soft=(v,m)=>v>m?m+(v-m)*.2:v;
    if(free>0&&bend>WRIST.bend)sw.slerp(_q3.identity(),free*(1-soft(bend,WRIST.bend)/bend));
    const tt=lerp(t,Math.sign(t)*soft(Math.abs(t),WRIST.twist),free);
    // Anteil des Unterarms; gegen 180° läuft er auf null aus, damit er beim Vorzeichenwechsel nicht umspringt
    const u=tt*.5*clamp((Math.PI-Math.abs(tt))/1,0,1);
    a.lo.quaternion.multiply(_q3.setFromAxisAngle(x,u));
    a.hand.quaternion.setFromAxisAngle(x,tt-u).multiply(sw).multiply(_q3.copy(a.rest).invert());
  }
}
// Spielerkarte: offene Hände am Ball, Blick zum Betrachter, Lidschlag, leichtes Lächeln
function cardFace(r,cam){const e=r.eyes;for(const h of r.fingers)for(const f of h)f.b.quaternion.copy(f.q);
  r.root.updateMatrixWorld(true);r.headA.localToWorld(e.headC.value.set(0,.09,.01));
  const v=r.headA.worldToLocal(_v1.copy(cam.position));v.y-=.09;const d=v.length()||1;e.gaze.value.set(clamp(v.x/d,-.3,.3),clamp(-v.y/d,-.16,.2));
  const b=clock%3.7;e.lid.value=b<BLINK?Math.min(1,Math.sin(Math.PI*b/BLINK)*1.25):0;
  const m=r.faceMesh,s=m?.morphTargetDictionary?.smile;if(s!==undefined)m.morphTargetInfluences[s]=.9;}
// Neuer Look: Blick zum Ball (Ballführer: zum Korb), Lidschlag, Mundwinkel nach Stimmung. Je Figur anders getaktet.
const BLINK=.17;
function faceLife(p,r,c,A,dt){const e=r.eyes;
  r.headA.updateWorldMatrix(true,false);r.headA.localToWorld(e.headC.value.set(0,.09,.01));
  if(c.far){e.lid.value=0;return;} // sonst bleiben die Augen zu, wenn die Figur mitten im Blinzeln in die Ferne rückt
  const own=ball.owner===p,v=own?_v1.set(0,rimHeight(),0):_v1.set(ball.x,ball.y,-ball.z);
  r.headA.worldToLocal(v);v.y-=.09;const d=v.length()||1,q=1-Math.exp(-dt*14);
  // Der Kopf dreht mit; die Augen übernehmen nur den Rest und bleiben in einem natürlichen Bereich
  const back=v.z<0,gx=back?Math.sign(v.x)*.3:clamp(v.x/d,-.3,.3),gy=clamp(-v.y/d,-.16,.2);
  e.gaze.value.x=lerp(e.gaze.value.x,gx,q);e.gaze.value.y=lerp(e.gaze.value.y,gy,q);
  const n=c.it/3.4+c.off*7+p.num*.37,b=(n%1)*3.4,skip=((n|0)*7+p.num)%5===0;
  // Beim Abbremsen in den Entscheidungsmoment nicht blinzeln: Das Standbild zeigt sonst geschlossene Augen
  const still=G.phase==='approach'&&(G.stopElapsed!=null||G.sc&&G.t>G.sc.T-TAPE_STOP/2-BLINK);
  const blink=!still&&!skip&&b<BLINK?Math.sin(Math.PI*b/BLINK):0,focus=A?.k==='shoot'||A?.k==='layup'?.2:c.sad*.3;
  e.lid.value=Math.max(focus,Math.min(1,blink*1.25));
  const m=r.faceMesh,s=m?.morphTargetDictionary?.smile;
  if(s!==undefined){const cheer=A?.k==='cheer'&&A.t>=(A.dl||0),want=cheer?2.2:c.sad>.2?0:A&&/shoot|layup|block/.test(A.k)?.08:.3;
    m.morphTargetInfluences[s]=lerp(m.morphTargetInfluences[s],want,1-Math.exp(-dt*7));}
}
// Spielarten (neuer Look): Jede Figur dribbelt ein wenig anders, und Nachschwung beim Pass und Fanghöhe wechseln von Mal zu
// Mal. Über moodRoll statt Math.random, damit Wiederholungen gleich bleiben. Abwurf (PASS_SET) und Ballkontakt ändern sich nicht.
const DRIB_KIND=[{bow:.02,arm:[0,0,0],beat:.012,tall:1.07},{bow:.10,arm:[.03,.10,.10],beat:.020,tall:.92},{bow:.05,arm:[.10,.03,.02],beat:.028,tall:1}];
const dribKind=p=>p.dribKind??=DRIB_KIND[Math.floor(moodRoll(p,11)*3)%3];
// Nachschwung nach dem Abspiel: Ziel der Pass- und der anderen Hand (seitlich, Höhe, nach vorn), dazu Oberkörper vor
const PASS_KIND=[{a:[.17,1.24,.62],b:[.17,1.24,.62],bow:.07},{a:[.08,1.34,.66],b:[.26,1.06,.26],bow:.11},{a:[.20,1.42,.58],b:[.20,1.42,.58],bow:.03},{a:[.11,1.10,.62],b:[.21,1.02,.44],bow:.14}];
const CATCH_KIND=[{y:0,x:0,bow:.02},{y:.13,x:.05,bow:-.02},{y:-.13,x:-.04,bow:.10},{y:.04,x:-.10,bow:.05},{y:-.05,x:.10,bow:.05}];
// n-te Aktion dieser Art in der Runde; nie zweimal hintereinander dieselbe Fassung
function nextKind(p,key,list){const o=p.kinds??={},q=o[key]??={n:0,i:-1};let i=Math.floor(moodRoll(p,(key==='pass'?200:300)+q.n++)*list.length)%list.length;
  if(i===q.i)i=(i+1)%list.length;q.i=i;return list[i];}
function poseGLB(p,dt){
  const r=p.rig,c=r.cur,k=1-Math.exp(-dt*12),def=p.team==='def';
  const viewZ=-_v1.set(p.x,.8,-p.z).applyMatrix4(cam.matrixWorldInverse).z;
  const ppm=cam.projectionMatrix.elements[5]*H*.5/Math.max(.1,viewZ);
  // Neuer Look: nach echten Bildpunkten schalten, sonst sieht man auf Retina die grobe Stufe
  const far=NEU?1.68*ppm*renderer.getPixelRatio()<(c.far?165:148):1.68*ppm<(c.far?126:108);
  if(far!==c.far){for(const item of r.lod){item.mesh.geometry=far?item.far:item.near;if(NEU)item.mesh.castShadow=!far;}
    if(r.caster)r.caster.userData.on=far; // aus der Ferne wirft ein gemeinsames Netz den Schatten (shadowBody)
    c.far=far;}
  let A=p.act;if(A){A.t+=A.k==='shoot'?dt/SHOT_K:dt;if(A.t>=A.d){p.act=null;A=null;}}
  const jy=actJY(p);p.jy=jy;
  const dip=jumpDip(p,c,dt,jy);
  r.root.position.y=jy-dip;
  // Beine/Körper: Clips nach Tempo überblenden, gemeinsamer Schrittzyklus gegen Fußrutschen
  const s=p.spd,W={};LOCO.forEach(([n])=>W[n]=0);const has=n=>!!r.A[n];
  if(s<=0)W.idle=1;else{let i=0;while(i<LOCO.length-1&&s>LOCO[i+1][1])i++;
    if(i>=LOCO.length-1)W.sprint=1;else{const u=clamp((s-LOCO[i][1])/(LOCO[i+1][1]-LOCO[i][1]),0,1);W[LOCO[i][0]]=1-u;W[LOCO[i+1][0]]=u;}}
  // Laufrichtung relativ zur Blickrichtung (Verteidiger schauen immer zum Ball): rückwärts → Rückwärts-Clips,
  // seitlich → Hüfte in Laufrichtung drehen, Oberkörper dreht zurück
  // Beim Pivot darf der Blick den Füßen vorauseilen. Nur die Darstellung
  // begrenzen, damit Passziele, Ballführung und Entscheidungen gleich bleiben.
  const prev=c.facing??p.ang;
  const pivot=!A&&ball.owner!==p&&ball.pass?.receiver!==p&&ball.fl?.receiver!==p;
  const limit=(6+Math.max(0,s-.6)*6)*dt;
  const delta=wrapA(p.ang-prev);
  c.facing=pivot?prev+clamp(delta,-limit,limit):p.ang;
  const turnSigned=dt>1e-4?wrapA(c.facing-prev)/dt:0;
  c.turn=Math.abs(turnSigned);
  c.turnVel=lerp(c.turnVel||0,clamp(turnSigned,-8,8),1-Math.exp(-dt*12));
  r.root.rotation.y=c.facing;
  const a=c.facing,lx=Math.cos(a),lz=Math.sin(a),fx=Math.sin(a),fz=-Math.cos(a);
  const busy=A&&/shoot|layup|block|cheer|sad/.test(A.k);
  let yawT=0,slideWeight=0;
  // Haltung je nach Lage (neuer Look): Ist der Wurf in der Luft, richten sich alle auf und schauen zu. Wer nach vorn
  // läuft, läuft normal mit schwingenden Armen statt in der Hocke. Tief steht nur, wer verteidigt.
  const shotAge=ball.fl?.shot?ball.fl.t:ball.free||G.sc?.rimDone&&!ball.owner?9:0,watch=NEU&&shotAge>.12;
  const ahead=s>.35?(p.vx*fx+p.vz*fz)/s:0;
  c.runs=NEU&&ahead>.55&&s>(c.runs?.9:1.4);
  const sideways=p.vx*lx+p.vz*lz;
  if(s>.35&&!busy){const rel=Math.atan2(p.vx*lx+p.vz*lz,p.vx*fx+p.vz*fz),ar=Math.abs(rel);
    if(def&&!watch&&has('slide')&&has('slideM')){
      const across=Math.abs(Math.sin(rel));
      slideWeight=smooth(clamp((across-.48)/.32,0,1))*smooth(clamp((s-.15)/.45,0,1))*(1-smooth(clamp((s-2.8)/1.2,0,1)));
    }
    if(has('jogBack')){if(ar>1.9)c.bm=1;else if(ar<1.6)c.bm=0;}
    yawT=clamp(c.bm?wrapA(rel-Math.PI):rel,-1,1)*clamp((s-.35)/.6,0,1);}
  else if(busy)c.bm=0;
  yawT*=1-slideWeight;
  // Am Standbein entscheidet der zurückgelegte Seitenweg über die Clip-Phase.
  const sideTravel=(p.x-p.startX)*lx+(p.z-p.startZ)*lz;
  c.slidePhase=((c.slidePhase||0)+sideTravel/(SLIDE_WAY*GLB.s))%1;
  const phase=(c.slidePhase+1)%1;
  c.bk=lerp(c.bk||0,c.bm||0,1-Math.exp(-dt*8));
  const mv=W.walk+W.jog+W.sprint,ub=clamp((s-2.6)/1.4,0,1);
  W.jogBack=mv*c.bk*(1-ub);W.runBack=mv*c.bk*ub;W.walk*=1-c.bk;W.jog*=1-c.bk;W.sprint*=1-c.bk;
  // Verteidiger rückwärts: tief in Abwehrhaltung (eigener Clip backD), erst bei hohem Tempo aufrecht rückwärts laufen
  const bd=def&&!watch&&has('backD')?1-clamp((s-1.7)/.8,0,1):0;W.backD=(W.jogBack+W.runBack)*bd;W.jogBack*=1-bd;W.runBack*=1-bd;
  // traurig und unterwegs: sadWalk statt normalem Gehen
  const sadMv=A&&A.k==='sad'&&has('sadWalk')?clamp((s-.3)/.5,0,1):0;
  if(sadMv){W.sadWalk=(W.walk+W.jog+W.sprint+W.jogBack+W.runBack)*sadMv;for(const n of['walk','jog','sprint','jogBack','runBack'])W[n]*=1-sadMv;}
  let sw=0,sl=0;for(const n of['walk','jog','sprint','jogBack','runBack','sadWalk','backD'])if(W[n]){sw+=W[n]*STRIDE[n];sl+=W[n];}
  const driving=!oldKickPresentation()&&G.phase==='approach'&&ball.owner===p&&!ball.hold;
  // Beim langsamen Andribbeln mischt der Gehclip mit der Grundstellung:
  // Seine kürzeren Schritte brauchen entsprechend weniger Weg pro Zyklus.
  const stride=GLB.s*r.root.scale.y*(sl>.001?sw/sl:STRIDE.walk); // größere Figuren machen längere Schritte
  // Weg, den die Figur in diesem Bild wirklich zurücklegt (p.spd ist geglättet und hinkt hinterher)
  const distance=driving||p.path&&dt>0?(p.travel||0):dt*s;
  r.ph=(r.ph+distance/(driving?stride*Math.max(.35,sl):stride))%1;
  // Ballführer: Dribbel-Clip (Hand passend zur Ballseite), Takt an den Ball gekoppelt
  const sb=p.dside>0?1:-1;
  const drib=(!driving||p.travel===0)&&ball.owner===p&&!ball.hold&&has('dribble')&&!(A&&/shoot|layup|pass/.test(A.k))?1-clamp((s-.6)/1.6,0,1):0;
  const low=watch||ball.owner===p?.12:lerp(.82,.5,smooth(clamp((Math.hypot(ball.x-p.x,ball.z-p.z)-2.2)/3,0,1)));
  let cr=(def&&!(p.armsUp>0)?(NEU?low:.5)*(1-smooth(clamp(NEU&&ahead>.55?(s-.4)/1:(s-1.6)/2,0,1))):(p===Hd&&ball.owner===p&&!drib?.14:0))*(1-W.backD);
  // im Stand der ganze Dribbel-Clip, in Bewegung nur sein Oberkörper (dribbleU)
  const dmv=has('dribbleU')?clamp((s-.25)/.5,0,1):0,dF=drib*(1-dmv),dU=drib*dmv;if(A&&/shoot|layup|block|cheer/.test(A.k))cr=0;
  const air=clamp(jy/.12,0,1),cheer=A&&A.k==='cheer'&&A.t>=(A.dl||0)?1:0;
  if(cheer&&A!==c.cheerAction){
    const choices=CHEERS.filter(has);
    c.ck=A.gesture&&has(A.gesture)?A.gesture:choices[(players.indexOf(p)+(G.match?.count??G.round??0))%choices.length]||'dance';
    c.cheerAction=A;c.dt2=0;
  }
  const idleN=has('ready')?'ready':'idle';
  const tw={idle:0,ready:0,walk:W.walk,jog:W.jog,sprint:W.sprint,jogBack:W.jogBack,runBack:W.runBack,sadWalk:W.sadWalk||0,backD:W.backD,
    crouch:cr*(1-clamp(s/1.5,0,1)),crouchFwd:NEU?0:cr*clamp(s/1.5,0,1)*(1-c.bk),jump:air,dance:0,cheer:0,clap:0,pump:0,salute:0,victory:0,flex:0,threeUp:0,threeWide:0,dribble:0,dribbleM:0};
  tw[idleN]=W.idle;if(cheer)tw[c.ck]=1;if(dF)tw[sb>0?'dribbleM':'dribble']=dF;
  const keep=(1-air)*(1-cheer);
  for(const n of['idle','ready','walk','jog','sprint','jogBack','runBack','sadWalk'])tw[n]*=(1-cr)*(1-dF)*keep;
  tw.backD*=(1-dF)*keep;tw.crouch*=(1-dF)*keep;tw.crouchFwd*=(1-dF)*keep;tw.dribble*=keep;tw.dribbleM*=keep;tw.jump*=(1-cheer);
  for(const n in tw)tw[n]*=1-slideWeight;
  tw.slide=sideways>=0?slideWeight:0;
  tw.slideM=sideways<0?slideWeight:0;
  for(const n in tw){const w=c['w_'+n]===undefined?tw[n]:lerp(c['w_'+n],tw[n],k);c['w_'+n]=!tw[n]&&w<.004?0:w;} // sonst rechnet der Mixer ausgeklungene Clips ewig mit
  let sum=0;for(const n in tw)if(r.A[n])sum+=c['w_'+n];
  // Grundstellung und Hocke in Echtzeit, je Figur mit festem Versatz (p.ph wächst mit dem Tempo und ließ sie bis 8-mal zu schnell laufen)
  c.it=(c.it||0)+dt;c.off??=p.ph;c.dt2=cheer?(c.dt2||0)+dt:0;
  // Aktions-Clip: schnell einblenden, nach dem Ende kurz ausblenden (letztes Bild bleibt stehen).
  // Ganzkörper ersetzt die übrigen Clips; Pass/Fangen im Laufen nur als Oberkörper (Gewicht obendrauf).
  let cl=A&&ACTC[A.k];if(cl==='layup'&&sb>0)cl='layupM';
  if(cl==='pass'&&A.overhead)cl='passO';
  if(cl&&!has(cl))cl=null;
  // Die zuletzt sichtbare Armhaltung enthält bereits die Dribbel-IK.
  // Beim Aufnehmen des Balls von genau dieser Haltung in den Wurfclip überblenden.
  const layupClip=cl==='layup'||cl==='layupM';
  if(A!==c.la)c.layupStart=layupClip?r.arms.map(ar=>
    [ar.up,ar.lo,ar.hand].map(bone=>bone.quaternion.clone())):null;
  const prevAc=c.ac;
  let clipSwitched=false;
  if(A!==c.la){
    c.ab=0;c.la=A;clipSwitched=true;
    if(cl){
      const upper=/pass|catch/.test(cl)&&s>.7;
      const next=upper&&has(cl+'U')?cl+'U':cl;
      if(c.ac!==next){
        c.outgoing=c.ac&&c.aw>0?{name:c.ac,at:c.at,weight:smooth(c.aw)}:null;
        c.aw=0;c.ac=next;
      }
    }
  }
  // Im Stand gefangen und dann losgelaufen: Die Beine müssen mitlaufen, also auf die Oberkörper-Fassung wechseln.
  else if(NEU&&A&&/^(pass|passO|catch)$/.test(c.ac)&&s>1.4&&has(c.ac+'U')){
    c.outgoing={name:c.ac,at:c.at,weight:smooth(c.aw)};c.aw=0;c.ac+='U';clipSwitched=true;
  }
  if(c.ac!==prevAc)clipSwitched=true;
  if(cl)c.at=clamp(A.t/A.d,0,1);
  // Block und Ballannahme behalten ihr kurzes Fenster für Landung und Fußwechsel.
  const contact=/block|catch/.test(c.ac);
  c.aw=cl?Math.min(1,(c.aw||0)+dt/(contact?.06:NEU&&cl==='shot'?.14:.09)):Math.max(0,(c.aw||0)-dt/(contact?.15:.18));
  const actionWeight=contact?c.aw:smooth(c.aw),up=c.ac&&/U$/.test(c.ac);
  const leaving=c.outgoing;
  const prior=leaving?leaving.weight*(1-actionWeight):0;
  const priorUpper=leaving&&/U$/.test(leaving.name);
  const fa=(up?0:actionWeight)+(priorUpper?0:prior);
  const upperWeight=(up?actionWeight:0)+(priorUpper?prior:0);
  const ua=Math.min(.97,upperWeight);
  const upperScale=upperWeight?ua/(upperWeight*(1-ua)):0;
  if(c.aw===1||!cl)c.outgoing=null;
  const db=((p.drib||0)/Math.PI)%3;   // Ball oben bei ganzen Zahlen; der Clip enthält drei Dribblings
  // jump: feste Luftpose aus der Mitte des Clips (die Sprunghöhe kommt aus actJY), keine Schleife unabhängig vom Sprung
  for(const n in tw){const an=r.A[n];if(!an)continue;an.setEffectiveWeight(c['w_'+n]/Math.max(sum,.001)*(1-fa));const D=an.getClip().duration;
    if(n==='slide'||n==='slideM'){an.time=(n==='slide'?phase:1-phase)*D;continue;}
    an.time=n==='jump'?.42*D:n==='idle'||n==='ready'||n==='crouch'?(c.it+c.off)%D:CHEER_CLIPS.includes(n)?c.dt2%D:/dribble/.test(n)?db*D/3:r.ph*D;}
  for(const n of ACT_ALL){
    const an=r.A[n];if(!an)continue;
    const active=n===c.ac;
    let weight=active?actionWeight:n===leaving?.name?prior:0;
    // Oberkörper-Clips werden zusätzlich zur normalisierten Ganzkörperpose gemischt.
    if(/U$/.test(n))weight*=upperScale;
    an.setEffectiveWeight(weight);
    if(weight)an.time=((active?c.at:leaving.at)||0)*an.getClip().duration;
  }
  for(const n of['dribbleU','dribbleMU']){const an=r.A[n];if(!an)continue;const w=(n==='dribbleMU')===(sb>0)?dU*keep*(1-fa)*(1-ua):0;
    c['w_'+n]=lerp(c['w_'+n]||0,Math.min(w,.9),k);if(!w&&c['w_'+n]<.004)c['w_'+n]=0;an.setEffectiveWeight(c['w_'+n]/(1-c['w_'+n]));an.time=db*an.getClip().duration/3;}
  // Der Mixer schreibt einen Knochen nur neu, wenn sich der gemischte Clip-Wert geändert hat. Halten Aktions-Clips
  // ein Schlüsselbild (Korbleger, Wurf, Pass), blieben sonst die Korrekturen danach (Hüftdrehung, Bein- und Arm-IK,
  // Hals, Kopf) stehen und addierten sich Bild für Bild. Deshalb vor dem Update die letzte Clip-Pose aller Knochen
  // zurückschreiben und danach neu sichern.
  const bones=r.skeleton.bones;
  if(r.clipQ)for(let i=0;i<bones.length;i++)bones[i].quaternion.fromArray(r.clipQ,i*4);
  r.mx.far=!!c.far;r.mx.update(0);
  r.clipQ??=new Float64Array(bones.length*4);
  for(let i=0;i<bones.length;i++)bones[i].quaternion.toArray(r.clipQ,i*4);
  inertPose(r,c,dt,clipSwitched,layupClip);
  r.root.updateMatrixWorld(true);calmNeck(r);
  // seitlich laufen: Hüfte dreht in Laufrichtung, Wirbelsäule dreht zurück, damit die Brust zum Ball zeigt
  c.hyw=lerp(c.hyw||0,yawT,1-Math.exp(-dt*10));
  if(Math.abs(c.hyw)>.01){r.root.updateMatrixWorld(true);rotWorldN(r.B.hips,_q1.setFromAxisAngle(UPV,c.hyw));
    rotWorldN(r.B.spine001,_q1.setFromAxisAngle(UPV,-c.hyw*.4));rotWorldN(r.B.spine002,_q1.setFromAxisAngle(UPV,-c.hyw*.3));rotWorldN(r.B.spine003,_q1.setFromAxisAngle(UPV,-c.hyw*.3));}
  // Schritt aus der wirklichen Beinstellung: +1 = linkes Knie vorn, −1 = rechtes. Arme und Schultern richten sich danach,
  // damit immer der Arm gegenüber dem vorderen Bein nach vorn schwingt.
  if(NEU){const kl=r.B.shinL?.getWorldPosition(_v2),kr=r.B.shinR?.getWorldPosition(_v3);
    c.gait=kl&&kr?clamp(((kl.x-kr.x)*fx-(kl.z-kr.z)*fz)/(.5*GLB.s*r.root.scale.y),-1,1):0;}
  // Neuer Look: Wer läuft, neigt den Oberkörper nach vorn, mit Ball deutlich mehr (Aufnahmen echter Spieler: 17 bis 38°).
  // Die Schultern drehen gegen den Schritt, der Blick bleibt vorn.
  if(NEU){
    const carry=ball.owner===p&&!ball.hold,go=busy||watch||A&&A.k!=='pass'||c.bk>.5?0:carry?.11+.13*smooth(clamp(s/5,0,1)):c.runs?.12*smooth(clamp((s-1.5)/4,0,1)):0;
    // Dribbeln im Stand und im Gehen: Haltung je Figur, der Oberkörper federt mit dem Ball (nah am Gegner tiefer)
    const calm=carry&&!busy&&!watch?1-smooth(clamp((s-1.2)/2,0,1)):0,kind=calm>0?dribKind(p):null;
    const gave=A?.k==='pass'&&!ball.pass&&A.t>PASS_SET?(A.kind??=nextKind(p,'pass',PASS_KIND)).bow*smooth(clamp((A.t-PASS_SET)/.12,0,1)):0;
    const took=A?.k==='catch'&&p.catchKind?p.catchKind.bow*Math.sin(Math.PI*clamp(A.t/A.d,0,1)):0;
    // Athletische Abwehr-Vorlage (Slide, Crouch, BackD), dynamischer Layup-/Wurf-Gather & subtiles Ready-Atmen
    const defBow=def&&!busy&&!watch&&!c.runs&&!(p.armsUp>0)?.24*clamp(slideWeight+W.backD*.85+cr*.65,0,1):0;
    const layBow=A?.k==='layup'?lerp(.14,-.04,smooth(clamp((A.t-.04)/.26,0,1)))*(1-smooth(clamp((A.t-.48)/.18,0,1))):0;
    const shotGather=A?.k==='shoot'&&A.t<.16?.13*Math.sin(Math.PI*clamp(A.t/.16,0,1)):0;
    const breath=!busy&&s<.8&&!carry?.022*Math.sin(c.it*2.3+c.off*6):0;
    const targetBow=go+(kind?calm*(kind.bow+.07*(c.guard||0)+kind.beat*Math.cos((p.drib||0)*2)):0)+gave+took+defBow+layBow+shotGather+breath;
    c.bow=lerp(c.bow||0,targetBow,1-Math.exp(-dt*(kind||gave||took||layBow||shotGather?14:8)));
    const layTwist=A?.k==='layup'?-sb*.11*smooth(clamp((A.t-.06)/.18,0,1))*(1-smooth(clamp((A.t-.42)/.22,0,1))):0;
    c.twist=lerp(c.twist||0,(carry||c.runs)&&!busy&&!watch?.16*clamp(s/4,0,1):0,1-Math.exp(-dt*7));
    c.layTwist=lerp(c.layTwist||0,layTwist,1-Math.exp(-dt*14));
    const twSum=c.twist*c.gait+c.layTwist;
    if(Math.abs(c.bow)>.005||Math.abs(twSum)>.005){r.root.updateMatrixWorld(true);
      const side=new T3.Vector3(lx,0,-lz);
      rotWorldN(r.B.spine001,_q1.setFromAxisAngle(side,c.bow*.45));rotWorldN(r.B.spine002,_q1.setFromAxisAngle(side,c.bow*.3));
      rotWorldN(r.B.spine003,_q1.setFromAxisAngle(side,c.bow*.25));rotWorldN(r.B.spine003,_q1.setFromAxisAngle(UPV,twSum));
      rotWorldN(r.B.head,_q1.setFromAxisAngle(side,-c.bow*.75));rotWorldN(r.B.head,_q1.setFromAxisAngle(UPV,-twSum));}
  }
  // Beim Antritt nach vorne lehnen, beim Abbremsen/Schneiden gegenstemmen (inkl. Kurven-, Slide- & Ready-Banking).
  const forward=(p.ax||0)*fx+(p.az||0)*fz,lateral=(p.ax||0)*lx+(p.az||0)*lz;
  const lean=busy?0:1,bank=(c.turnVel||0)*Math.min(s,5.5)*.014;
  const slideBank=slideWeight>0.05?Math.sign(sideways)*slideWeight*(.065+.035*Math.sin(phase*Math.PI*2)):0;
  const idleSway=!busy&&s<.5&&!watch?.016*Math.sin(c.it*1.7+c.off*5):0;
  // Lastwechsel rasch aufnehmen, beim Auslaufen ruhiger aufrichten.
  const shift=1-Math.exp(-dt*(Math.hypot(forward,lateral)>4?15:9));
  // weich begrenzt (tanh): normaler Antritt ca. 4–6°, nur sehr harte Antritte nähern sich der Grenze (vorn 7,5°, hinten/seitlich 5,5°)
  const soft=(a,cap)=>cap*Math.tanh(a/cap);
  c.pitch=lerp(c.pitch||0,lean*soft(forward*.006,forward>0?.13:.095),shift);
  c.roll=lerp(c.roll||0,lean*soft(-lateral*.006-bank,.105)+slideBank+idleSway,shift);
  r.root.rotation.x=c.pitch;r.root.rotation.z=c.roll;
  if(dip>.002&&r.B.spine001&&r.B.spine002&&r.B.head){
    r.root.updateMatrixWorld(true);
    const side=_v4.set(lx,0,-lz),db=dip*1.45;
    rotWorldN(r.B.spine001,_q1.setFromAxisAngle(side,db*.55));
    rotWorldN(r.B.spine002,_q1.setFromAxisAngle(side,db*.45));
    rotWorldN(r.B.head,_q1.setFromAxisAngle(side,-db*.85));
  }
  r.root.updateMatrixWorld(true);
  footIK(p,r,c,dt,s,busy,dip);
  if(NEU)leapLegs(p,r,A,lx,lz,fx,fz,sb,jy);
  // Ball in den Händen: an den Knoten BALL des Aktions-Clips, weich vom zuletzt gezeigten Platz aus;
  // beim Fangen bleibt der Recoil-Versatz (p.recoilOff) erhalten, damit Ball und Hände gemeinsam abfedern.
  if(r.ballN&&c.aw>0&&A&&/shoot|layup|catch/.test(A.k)&&ball.owner===p&&(ball.hold||A.k==='catch')&&!ball.fl){
    if(!c.ab){c.ab=0;c.b0=[BL.x,BL.y,BL.z];}c.ab=Math.min(1,c.ab+dt/.08);
    const v=r.ballN.getWorldPosition(_v1),e=smooth(c.ab)*c.aw,ro=A.k==='catch'&&p.recoilOff?p.recoilOff:null;
    ball.x=lerp(c.b0[0],v.x,e)+(ro?ro[0]:0);ball.y=lerp(c.b0[1],v.y,e)+(ro?ro[1]:0);ball.z=lerp(c.b0[2],-v.z,e)+(ro?ro[2]:0);}
  else c.ab=0;
  // Arme: Ziele in Spielkoordinaten (x, y, z) relativ zur Blickrichtung
  const loc=(sx,y,f)=>[p.x+lx*sx+fx*f,y,p.z+lz*sx+fz*f];
  const T=[null,null];let track=false,swinging=false,dribArm=-1,defStance=false;
  // Laufarm (neuer Look), von der Schulter aus: athletisch gebeugter Ellbogen (~75–105° statt gestreckt oder zu eng)
  const armSwing=sd=>{const up=r.arms.find(q=>q.s===sd).up.getWorldPosition(_v1),k=GLB.s*r.root.scale.y;
    const u=.5+.5*clamp(-c.gait*sd*1.25,-1,1)*smooth(clamp(s/4,.35,1)),out=lerp(.08,.02,u)*sd*k,f=lerp(-.12,.29,u)*k;
    return[up.x+lx*out+fx*f,up.y-lerp(.31,.21,u)*k,-up.z+lz*out+fz*f];};
  const holdCatch=A?.k==='catch'&&ball.owner===p||ball.owner===p&&ball.hold;
  const wristReach=BALL_RADIUS+(holdCatch?.016:.030);
  // Berücksichtigt den Versatz Handgelenk→Handfläche beim Fangen/Halten, damit beide Handflächen bündig am Ball liegen
  const onBall=sd=>{
    const ar=r.arms[sd>0?1:0];
    if(holdCatch&&ar?.palm){
      const hp=ar.hand.getWorldPosition(_v1),pp=ar.palm.getWorldPosition(_v2);
      const dx=pp.x-hp.x,dy=pp.y-hp.y,dz=-(pp.z-hp.z);
      return[ball.x+lx*sd*BALL_RADIUS-dx,ball.y-dy,ball.z+lz*sd*BALL_RADIUS-dz];
    }
    return[ball.x+lx*sd*wristReach-fx*.025,ball.y-.015,ball.z+lz*sd*wristReach-fz*.025];
  };
  // armsUp über 3: den ganzen Anlauf lang eng am Ballführer. Ist der Ball weg, gehen die Hände wieder herunter.
  const handsUp=p.armsUp>0&&(def||!has('shot'))&&!(NEU&&p.armsUp>3&&G.phase==='outcome'&&(s>2.2||Math.hypot(ball.x-p.x,ball.z-p.z)>1.9));
  if(NEU&&handsUp&&!(A&&/block|catch/.test(A.k))&&ball.owner!==p&&shotAge<.55&&!(c.runs&&s>4.3)){
    if(p.armsUp>3){T[0]=loc(-.3,1.8,.3);T[1]=loc(.3,1.8,.3);} // eng am Ballführer: beide Hände hoch, Ellbogen locker
    else{ // Wurf stören: eine Hand hoch zum Ball, die andere hält das Gleichgewicht
      const hs=(ball.x-p.x)*lx+(ball.z-p.z)*lz>=0?1:-1;
      T[hs>0?1:0]=loc(hs*.14,1.98,.4);T[hs>0?0:1]=loc(-hs*.4,1.15,.28);
    }
  }
  else if(A&&A.k==='block'||!NEU&&handsUp){T[0]=loc(-.24,2.2+jy,.18);T[1]=loc(.24,2.2+jy,.18);}
  else if(A&&A.k==='shoot'){if(ball.owner===p){track=true;T[sb>0?1:0]=[ball.x-fx*.08,ball.y-.1,ball.z-fz*.08];T[sb>0?0:1]=onBall(-sb);}
    else if(NEU&&A.t>.56){} // Nachklappen zu Ende, Arme gehen vorn herunter
    else{T[sb>0?1:0]=loc(sb*.14,2.25+jy,.38);T[sb>0?0:1]=loc(-sb*.22,1.85+jy,.25);}}
  else if(NEU&&A?.k==='layup'){
    // Stützarm: nach dem Gather kompakt gebeugt auf Brusthöhe abschirmen, dann sanft vor dem Körper zur Landung sinken
    const offDrop=smooth(clamp((A.t-.28)/.28,0,1));
    T[sb>0?0:1]=loc(-sb*.24,lerp(1.30,.96,offDrop)+jy*lerp(.72,.22,offDrop),lerp(.34,.22,offDrop));
    // Wurfarm: ab A.t > 0.36 (nach kurzem Follow-Through) vor dem Körper herunternehmen (T bleibt null → lower-Pfad)
    if(A.t<=.36)T[sb>0?1:0]=ball.owner===p?(track=true,[ball.x,ball.y-.1,ball.z]):loc(sb*.14,2.3+jy,.3);
  }
  else if(A&&A.k==='layup'){T[sb>0?1:0]=ball.owner===p?(track=true,[ball.x,ball.y-.1,ball.z]):loc(sb*.14,2.3+jy,.3);}
  else if(A?.k==='pass'&&(A.side||A.bounce)){
    const rawU=clamp(A.t/PASS_SET,0,1),u=rawU*rawU;
    // Weiches Hochfahren der Tracking-Stärke bis zum Abwurf statt hartem Umschalten bei t=0,077 s
    track=smooth(clamp((A.t-.035)/.075,0,1));
    for(const sd of [-1,1]){
      const push=!A.side||sd===A.side;
      T[sd>0?1:0]=push?loc(sd*(A.side?.26:.14),lerp(1.2,A.bounce?.94:1.29,u),.22+.42*u):
        loc(sd*.32,1.05,.14);
    }
  }
  else if(NEU&&A?.k==='pass'&&ball.owner!==p){ // Nachschwung: Die Hände zeigen dem Ball hinterher
    const K=A.kind??=nextKind(p,'pass',PASS_KIND),m=p.dside>0?1:-1;
    for(const sd of[-1,1]){const q=sd===m?K.a:K.b;T[sd>0?1:0]=loc(sd*q[0],q[1]+(A.overhead?.22:0),q[2]);}
  }
  else if(A&&A.k==='pass'&&ball.owner!==p){T[0]=loc(-.16,1.3,.62);T[1]=loc(.16,1.3,.62);}
  else if(ball.pass?.receiver===p||ball.fl?.pass?.receiver===p){
    const pass=ball.pass||ball.fl.pass,f=ball.fl;
    // Lange Pässe kommen von oben: Hände höher, sonst fliegt der Ball erst ins Gesicht
    const y=pass.bounce?1.05:1.22+(f?clamp((f.h-.4)*.2,0,.34)*smooth(clamp((f.t/f.d-.45)/.35,0,1)):0);
    const K=NEU&&!pass.tip&&!pass.bounce?(pass.kind??=p.catchKind=nextKind(p,'catch',CATCH_KIND)):CATCH_KIND[0];
    // Beim Anflug erst kurz vor dem Fang hart tracken, sonst weich anheben (kein 1-Frame-Schultersprung)
    track=!!(f&&f.t/Math.max(f.d,.01)>.78);
    T[0]=loc(-.15+K.x,y+K.y,.43);T[1]=pass.tip?loc(.35,1.42,.58):loc(.15+K.x,y+K.y,.43);
  }
  else if(A&&A.k==='catch'){if(ball.owner===p){track=true;T[0]=onBall(-1);T[1]=onBall(1);}
    else{T[0]=loc(-.15,1.22,.45);T[1]=loc(.15,1.22,.45);}}
  else if(A&&(A.k==='cheer'||A.k==='sad')){}
  else if(ball.owner===p&&ball.hold){track=true;T[0]=onBall(-1);T[1]=onBall(1);}
  else if(ball.owner===p){
    track=true;const i=sb>0?1:0;dribArm=i;
    let nearest=2;
    for(const q of players)if(q.team!==p.team)nearest=Math.min(nearest,Math.hypot(q.x-p.x,q.z-p.z));
    const pressure=smooth(clamp((1.85-nearest)/1.08,0,1));
    c.guard=lerp(c.guard??pressure,pressure,k);
    // Athletische Dribble-Handhöhe relativ zur Schulter (3D-Abstand inkl. Vorlage bleibt ~0,43 m → ~115–130° Ellbogenbeuge)
    const shY=r.arms[i].up.getWorldPosition(_v1).y,handFloor=shY-(.35+.03*(c.guard||0))*GLB.s*r.root.scale.y;
    T[i]=[ball.x,Math.max(ball.y+wristReach,handFloor),ball.z];
    const pace=clamp(s/3,0,1),step=sb*Math.sin(r.ph*2*Math.PI);
    const swing=pace*step+(1-pace)*.24*Math.sin((p.drib||0)*2);
    T[1-i]=loc(-sb*(.20+.14*c.guard),.94+.12*c.guard+.05*swing,
      .14+.14*c.guard+.15*swing*(1-.65*c.guard));
    if(NEU){const q=dribKind(p).arm,n=(1-pace)*(1-.6*c.guard),g=loc(-sb*q[0],0,q[2]);
      T[1-i][0]+=(g[0]-p.x)*n;T[1-i][1]+=q[1]*n;T[1-i][2]+=(g[2]-p.z)*n;}
    // Neuer Look: Der freie Arm schwingt im Lauf angewinkelt mit, statt herunterzuhängen.
    if(NEU){const pump=smooth(clamp((s-.8)/1.6,0,1))*(1-.75*c.guard),g=armSwing(-sb);
      for(let j=0;j<3;j++)T[1-i][j]=lerp(T[1-i][j],g[j],pump);}
  }
  else if(def&&s<3.5&&!c.runs&&!watch){
    defStance=true;
    if(NEU){ // Athletische, aktiv gebeugte Verteidigerarme (~85–115°): eine Hand stört Passweg, zweite tief am Dribbling
      const side=clamp((ball.x-p.x)*lx+(ball.z-p.z)*lz,-1,1),sway=.035*Math.sin(c.it*2.8+c.off*6);
      const wide=lerp(.32,.41,smooth(clamp((low-.5)/.3,0,1)));
      T[0]=loc(-wide,1.04-.14*side+sway,.41);T[1]=loc(wide,1.04+.14*side-sway,.41);
    }else{T[0]=loc(-.48,1.08,.28);T[1]=loc(.48,1.08,.28);}}
  // Laufen ohne Ball: Ellbogen gebeugt, Hände nah am Körper. In der Aufnahme standen die Arme weit zur Seite ab.
  else if(c.runs&&s>1.3){swinging=true;T[0]=armSwing(-1);T[1]=armSwing(1);}
  else if(!def&&c.bk>.4&&!watch){
    // Rückwärtslaufen ohne Ball: lockere, gebeugte Bereit-Haltung statt steif hängender Arme
    const sway=.03*Math.sin(r.ph*Math.PI*2);
    T[0]=loc(-.25,1.08+sway,.28);T[1]=loc(.25,1.08-sway,.28);
  }
  else if(!def&&s<1.2&&p!==Hd&&!watch){
    const ready=(p.sel?.045:.022)*Math.sin(c.it*2.7+c.off*5);
    T[0]=loc(-.20,1.14+ready,.34);T[1]=loc(.20,1.14-ready,.34);
  }
  // Gemerkte Handziele laufen und drehen mit der Figur mit. Sonst bleiben sie beim Lossprinten in der Halle stehen
  // und die Arme greifen hinter den Rücken oder durch den Körper.
  if(NEU&&c.lr){const [ox,oz,oa]=c.lr,q=wrapA(a-oa),cs=Math.cos(q),sn=Math.sin(q);
    for(const t of[c.at0,c.at1])if(t){const x=t[0]-ox,z=t[2]-oz;t[0]=p.x+x*cs-z*sn;t[2]=p.z+x*sn+z*cs;}}
  c.lr=[p.x,p.z,a];
  // Der Wurfclip nimmt die Arme sonst seitlich ausgebreitet herunter. Nach dem Clip gilt der Wert weiter, bis er
  // ausgeblendet ist (c.aw): Sonst springt der Arm in einem Bild zurück in die letzte Clip-Pose.
  const lower=c.lower=!NEU||ball.owner===p?0:A?.k==='shoot'?smooth(clamp((A.t-.5)/.14,0,1)):
    A?.k==='layup'?smooth(clamp((A.t-.35)/.14,0,1)):!cl&&c.aw>0?c.lower||0:0;
  // Nach dem Abwurf übernimmt der Nachschwung weich vom Pass-Clip; passIK & catchIK blenden weich aus statt abzureißen
  c.follow=NEU?lerp(c.follow||0,A?.k==='pass'&&!ball.pass&&ball.owner!==p&&A.t>PASS_SET?.85:0,1-Math.exp(-dt*14)):0;
  const passIKNow=!!(A?.k==='pass'&&(A.side||A.bounce));
  c.passIKW=lerp(c.passIKW||0,passIKNow?1:0,1-Math.exp(-dt*(passIKNow?28:9)));
  const catchIKNow=!!(A?.k==='catch'&&ball.owner===p);
  c.catchIKW=catchIKNow?1:lerp(c.catchIKW||0,0,1-Math.exp(-dt*10));
  for(let i=0;i<2;i++){const ar=r.arms[i],sd=ar.s,t=T[i],wk='aw'+i,tk='at'+i,dk='dn'+i,pk='pl'+i,iwk='iw'+i;
    if(t)c[dk]=0; // dk: weiches Anlaufen beim Herunternehmen
    c[wk]=catchIKNow?1:lerp(c[wk]||0,t?1:0,1-Math.exp(-dt*(t?14:6)));
    const isOffLayup=NEU&&layupClip&&sd===-sb;
    const armOverride=isOffLayup?smooth(clamp((A.t-.13)/.12,0,1)):lower;
    if(layupClip){
      const blend=smooth(clamp(A.t/.14,0,1));
      if(blend<1)[ar.up,ar.lo,ar.hand].forEach((bone,j)=>
        bone.quaternion.slerp(c.layupStart[i][j],1-blend));
      if(armOverride<=0){
        // Während des aktiven Korbleger-Clips IK-Zustand an Clip-Hand/Ellbogen mitführen und iw auf 0 setzen,
        // damit beim Übergang ins Abschirmen/Absenken kein Gewichts- oder Positionssprung entsteht.
        ar.hand.getWorldPosition(_fA);c[tk]=[_fA.x,_fA.y,-_fA.z];
        ar.lo.getWorldPosition(_fPole);c[pk]=[_fPole.x,_fPole.y-jy,-_fPole.z];
        c[iwk]=0;c[dk]=0;
        continue;
      }
    }
    // Wenn IK inaktiv ist, Handziel an der echten Hand mitführen, damit beim Aktivieren kein Sprung entsteht
    if(!t&&c[wk]<.02){
      ar.hand.getWorldPosition(_fA);c[tk]=[_fA.x,_fA.y,-_fA.z];
    }
    if(t){
      const trW=typeof track==='number'?track:(track?1:0);
      const baseK=1-Math.exp(-dt*(isOffLayup?16:passIKNow?24:swinging?28:18));
      const kk=lerp(baseK,1,trW);
      if(!c[tk]){ar.hand.getWorldPosition(_fA);c[tk]=[_fA.x,_fA.y,-_fA.z];}
      for(let j=0;j<3;j++)c[tk][j]=lerp(c[tk][j],t[j],kk);
    }
    // Arme vor dem Körper herunternehmen, nicht im Bogen über die Seite
    else if(NEU&&c[tk]&&c[wk]>.02){
      const isLay=A?.k==='layup'||!cl&&/^layup/.test(c.ac||'');
      const g=isLay?loc(sd*.20,1.02+jy*.42,c[tk][1]>1.45+jy?.34:.24):loc(sd*.24,.9,c[tk][1]>1.25+jy?(A?.k==='shoot'?.62:.46):.17);
      const q=1-Math.exp(-dt*(isLay?14:9)*smooth(c[dk]=Math.min(1,(c[dk]||0)+dt/(A?.k==='shoot'?.11:.05))));
      for(let j=0;j<3;j++)c[tk][j]=lerp(c[tk][j],g[j],q);
    }
    if(armOverride>0)c[wk]=Math.max(c[wk],armOverride);
    const rawIw=c[wk]*Math.max(c.catchIKW,c.passIKW,armOverride,c.follow,1-(NEU?smooth(c.aw||0):c.aw||0));
    const trW=typeof track==='number'?track:(track?1:0);
    const iw=lerp(c[iwk]=lerp(c[iwk]??rawIw,rawIw,1-Math.exp(-dt*20)),rawIw,trW);
    if(trW>=.99)c[iwk]=iw;
    if(!c[tk]||iw<.002)continue;
    const loose=ball.owner===p&&!ball.hold&&!A&&sd===-sb?1-(c.guard??0):0;
    // Kontext-abhängiger Ellbogen-Pole: kompakt beim Korbleger/Dribbeln/Laufen/Verteidigen/Fangen (keine Vogelscheuchen-Arme!)
    const tt=c[tk],plGoal=isOffLayup?loc(sd*.38,.82,-.28)
      :(layupClip||lower>0)?loc(sd*.34,.74,-.36)
      :swinging?loc(sd*.30,.42,-.65)
      :i===dribArm?loc(sd*.36,.95,-.42)
      :catchIKNow||holdCatch?loc(sd*.42,.82,-.18)
      :defStance?loc(sd*.48,.76,-.30)
      :loc(sd*(.56-.30*loose),.65,-.32);
    if(!c[pk])c[pk]=plGoal.slice();
    else{const pkRate=1-Math.exp(-dt*18);for(let j=0;j<3;j++)c[pk][j]=lerp(c[pk][j],plGoal[j],pkRate);}
    const pl=c[pk];
    ik2(ar,_fP.set(tt[0],tt[1],-tt[2]),_fPole.set(pl[0],pl[1]+jy,-pl[2]),iw);}
  // Aktives Dribble-Handgelenk: klappt beim Runterdrücken des Balls leicht nach vorn/unten statt starr zu bleiben
  if(NEU&&dribArm>=0&&!A){
    const push=smooth(clamp(-Math.sin(p.drib||0),.0,.9))*.28;
    if(push>.01)rotWorld(r.arms[dribArm].hand,_q1.setFromAxisAngle(_v4.set(lx,0,-lz),push));
  }
  if(NEU&&cl==='shot')shotSnap(r,A.t,a);
  if(cl==='shot'&&r.ballN)shotGrip(r,A.t,a);
  if(NEU&&cl==='shot')shotElbow(r,A.t,a);
  if(NEU&&!c.far)openHands(p,r,c,A,sb,def&&!c.runs&&!watch,k);
  // Mit Ball und beim Abspielen, Werfen, Fangen, Blocken bestimmt der Ball die Hand, sonst ist sie frei
  if(NEU){const loose=ball.owner!==p&&ball.pass?.receiver!==p&&ball.fl?.receiver!==p&&!(A&&/shoot|layup|pass|catch|block/.test(A.k));
    c.loose=lerp(c.loose??(loose?1:0),loose?1:0,k);calmWrists(r,c.loose);
    if(c.w_flex>.01)for(const h of r.fingers)for(const f of h)if(f.fist)f.b.quaternion.slerp(f.fist,c.w_flex);}
  // Head-leads-body: Blickführung Richtung Passziel, Korb (mit Ball) oder Ball/Drehziel; Oberkörper folgt leicht mit
  let lookAng;
  if(p.targetLook&&(A?.k==='pass'||ball.pass?.from===p))lookAng=angTo(p.targetLook.x-p.x,p.targetLook.z-p.z);
  else if(ball.owner===p)lookAng=angTo(-p.x,-p.z);
  else lookAng=angTo(ball.x-p.x,ball.z-p.z);
  const rawHy=clamp(wrapA(lookAng-a),-.9,.9);
  const want=ball.owner===p&&!(p.targetLook&&(A?.k==='pass'||ball.pass?.from===p))?clamp(rawHy,-.55,.55):rawHy;
  c.hy=c.hy===undefined?want:lerp(c.hy,want,1-Math.exp(-dt*14));
  const leadScale=busy||A?.k==='shoot'||A?.k==='layup'||A?.k==='block'?0:1;
  c.chestLead=lerp(c.chestLead||0,leadScale*clamp(c.hy*.26,-.26,.26),1-Math.exp(-dt*10));
  if(Math.abs(c.chestLead)>.004&&r.B.spine002&&r.B.spine003){
    rotWorldN(r.B.spine002,_q1.setFromAxisAngle(UPV,c.chestLead*.45));
    rotWorldN(r.B.spine003,_q1.setFromAxisAngle(UPV,c.chestLead*.55));
    r.root.updateMatrixWorld(true);
  }
  rotWorld(r.B.head,_q1.setFromAxisAngle(UPV,c.hy-c.chestLead).clone());
  const sad=A&&A.k==='sad'?1:0;c.sad=lerp(c.sad||0,sad,k);
  if(c.sad>.01){const ax=new T3.Vector3(lx,0,-lz);rotWorld(r.B.spine003,_q1.setFromAxisAngle(ax,.24*c.sad).clone());rotWorld(r.B.head,_q1.setFromAxisAngle(ax,.38*c.sad).clone());}
  if(p.recoilEnv>.002&&r.B.spine001&&r.B.spine002&&r.B.head){
    // Subtiles Oberkörper-Nachgeben beim Fangen (proportional zur Passgeschwindigkeit)
    const rc=p.recoil,rx=rc.dx,rz=rc.dz,along=rx*fx+rz*fz,across=rx*lx+rz*lz,mag=p.recoilEnv;
    const pitchAxis=_v4.set(lx,0,-lz),recPitch=-along*.09*mag,recTwist=across*.11*mag;
    rotWorldN(r.B.spine001,_q1.setFromAxisAngle(pitchAxis,recPitch*.45));
    rotWorldN(r.B.spine002,_q1.setFromAxisAngle(pitchAxis,recPitch*.55));
    rotWorldN(r.B.spine002,_q1.setFromAxisAngle(UPV,recTwist*.5));
    rotWorldN(r.B.spine003,_q1.setFromAxisAngle(UPV,recTwist*.5));
    rotWorldN(r.B.head,_q1.setFromAxisAngle(pitchAxis,-recPitch*.8));
    r.root.updateMatrixWorld(true);
  }
  // Lock-Maske: Bit 1 = rechter Arm, Bit 2 = linker Arm (nur aktiv ball-gekoppelte Hände bleiben ungedämpft)
  let lockMask=0;
  if(ball.owner===p&&(ball.hold||A&&/shoot|layup|catch/.test(A.k)))lockMask=A?.k==='layup'&&A.t>.18?(sb>0?2:1):3;
  else if(ball.pass?.from===p&&ball.pass.t>=PASS_SET*.55)lockMask=ball.pass.side?(ball.pass.side>0?2:1):3;
  else if(ball.fl?.receiver===p&&ball.fl.t/Math.max(ball.fl.d,.01)>.78)lockMask=3;
  else if(ball.owner===p&&!ball.hold&&Math.abs(Math.cos(p.drib||0))>.88&&Math.abs(p.dside)>.7)lockMask=sb>0?2:1;
  smoothJointPops(p,r,c,dt,lockMask);
  r.root.updateMatrixWorld(true);
  // Korbleger Ball-Hand-Kopplung: während Gather (layupStart-Blend) und bis zum Scheitel-Release bleibt der Ball bündig
  // an der echten Wurfhandfläche (kein Schweben vor dem Gesicht und kein vorzeitiges Absinken vor dem Abwurf).
  if(layupClip&&r.ballN&&ball.owner===p&&ball.hold&&!ball.fl){
    const ar=r.arms[sb>0?1:0],palm=ar.palm.getWorldPosition(_v1),bn=r.ballN.getWorldPosition(_v2);
    _v3.subVectors(bn,palm);
    const dist=_v3.length();
    if(dist>1e-4)_v3.divideScalar(dist);else _v3.set(0,1,0);
    if(A.t>.24){const upMix=smooth(clamp((A.t-.24)/.08,0,1));_v3.y=Math.max(_v3.y,lerp(.45,.78,upMix));_v3.normalize();}
    const targetDist=BALL_RADIUS+.004;
    const lockW=1-smooth(clamp((A.t-.14)/.06,0,1))*smooth(clamp((.24-A.t)/.06,0,1));
    const useDist=dist>targetDist+.015?lerp(dist,targetDist,Math.max(lockW,.88)):lerp(dist,targetDist,lockW);
    ball.x=palm.x+_v3.x*useDist;ball.y=palm.y+_v3.y*useDist;ball.z=-(palm.z+_v3.z*useDist);
  }
  if(NEU)faceLife(p,r,c,A,dt);
}
// Markierung des eigenen Spielers: kontrastreicher Navy-Außenring + leuchtend goldener Kern + Rollen-Akzent
// (Blau im Angriff, Korallrot in der Abwehr), mit deutlichem Lock-on-Puls am Anlaufstart und im Entscheidungsmoment.
const ring=new T3.Group();ring.position.y=.012;scene.add(ring);
const ringM=(r0,r1,col,op,ro)=>{const m=new T3.Mesh(new T3.RingGeometry(r0,r1,56).rotateX(-Math.PI/2),new T3.MeshBasicMaterial({color:col,transparent:true,opacity:op,depthWrite:false,toneMapped:false}));m.renderOrder=ro;ring.add(m);return m;};
const ringFill=new T3.Mesh(new T3.CircleGeometry(.51,48).rotateX(-Math.PI/2),new T3.MeshBasicMaterial({color:0xffd43b,transparent:true,opacity:.22,depthWrite:false,toneMapped:false}));
ringFill.renderOrder=1;ring.add(ringFill);
const ringEdge=ringM(.43,.78,0x0b1428,.86,2),ringIn=ringM(.51,.67,0xffd43b,1,3),ringRole=ringM(.67,.74,0x3b82f6,.92,3),ringWave=ringM(.66,.76,0xffd43b,0,4);
ringRole.position.y=.001;ringWave.position.y=.002;
// Neuer Look: ein ruhiger, gemalter Ring ohne zweite Randfarbe
if(NEU){ringEdge.material.color.setHex(0x0b1640);ringEdge.material.opacity=.8;ringEdge.scale.setScalar(.955);ringIn.material.color.setHex(0xffc928);ringRole.visible=false;}
function updRing(){ring.position.x=Hd.x;ring.position.z=-Hd.z;
  const def=!!G.sc?.def,dec=G.phase==='decide',intro=G.phase==='approach'&&G.t<1.6;
  const accent=NEU?0xffc928:def?0xff4d4f:0x3b82f6;
  ringRole.material.color.setHex(accent);
  ringFill.material.color.setHex(NEU?0xffc928:def?0xff5a5f:0xffd43b);
  ringFill.material.opacity=NEU?.12:dec?.26:.18;
  const elapsed=dec?Math.max(0,(performance.now()-G.dStart)*.001):intro?G.t*1.25:0;
  ringIn.material.opacity=dec?.86+.14*Math.cos(elapsed*6.28):1;
  const w=elapsed%1,active=dec||intro;
  ringWave.material.color.setHex(NEU?accent:intro?accent:0xffd43b);
  ringWave.scale.setScalar(1+(intro?.95:.62)*smooth(w));
  ringWave.visible=active;ringWave.material.opacity=active?(intro?.82:.70)*(1-w)*(1-w):0;updPassRings();}
// Anspielbare Mitspieler im Entscheidungsmoment: weicher lila Leuchtkranz am Boden (statt der Pass-Schilder).
// Alle anspielbaren Mitspieler sehen gleich aus, der Kranz verrät also nicht die Lösung; er zeigt nur, wen man antippen kann.
// Bei der Lösung (Wiederholung, Training) wird der Kranz grün (hintPassRing).
const passRingTex=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),g=x.createRadialGradient(64,64,0,64,64,64);
  g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(.42,'rgba(255,255,255,0)');g.addColorStop(.52,'rgba(255,255,255,.95)');
  g.addColorStop(.6,'rgba(255,255,255,.8)');g.addColorStop(.8,'rgba(255,255,255,.35)');g.addColorStop(1,'rgba(255,255,255,0)');
  x.fillStyle=g;x.fillRect(0,0,128,128);const t=new T3.CanvasTexture(c);t.encoding=T3.sRGBEncoding;return t;})();
const passRingGeo=new T3.PlaneGeometry(1.9,1.9).rotateX(-Math.PI/2);
const passRingMat=new T3.MeshBasicMaterial({map:passRingTex,color:NEU?0x8a5cf0:0xb49cff,transparent:true,opacity:1,depthWrite:false,toneMapped:false});
const passRingHint=new T3.MeshBasicMaterial({map:passRingTex,color:NEU?0x35b872:0x34e08a,transparent:true,opacity:1,depthWrite:false,toneMapped:false});
const passRings=[];
function setPassRings(list){
  passRings.forEach(r=>scene.remove(r.m));passRings.length=0;
  list.forEach(p=>{const m=new T3.Mesh(passRingGeo,passRingMat);m.position.set(p.x,.01,-p.z);m.renderOrder=1;scene.add(m);passRings.push({p,m});});
}
function hintPassRing(r){passRings.forEach(o=>{if(o.p.role===r){o.m.material=passRingHint;o.m.scale.setScalar(1.12);}});}
function updPassRings(){if(!passRings.length)return;
  const e=G.phase==='decide'?(performance.now()-G.dStart)*.001:0;passRingMat.opacity=.8+.2*Math.cos(e*4.2);}
const OPPONENT_MARK_RADIUS=.73;
const opponentMark=new T3.Group();
opponentMark.visible=false;
{
  const outline=new T3.MeshBasicMaterial({color:NEU?0x14234f:0x102336,transparent:true,opacity:.8,depthWrite:false,toneMapped:false});
  const blue=new T3.MeshBasicMaterial({color:NEU?0x2fd6d2:0x6ee5ff,transparent:true,opacity:.95,depthWrite:false,toneMapped:false});
  // Zwei offene Bögen lassen die Füße sichtbar und unterscheiden den Gegenspieler vom DU-Ring.
  for(const angle of [0,Math.PI]){
    for(const [inner,outer,halfSpan,material,order] of [
      [.46,OPPONENT_MARK_RADIUS,1.04,outline,2],[.51,.68,.96,blue,3]
    ]){
      const geometry=new T3.RingGeometry(inner,outer,32,1,angle-halfSpan,halfSpan*2).rotateX(-Math.PI/2);
      const arc=new T3.Mesh(geometry,material);
      arc.renderOrder=order;
      opponentMark.add(arc);
    }
  }
  scene.add(opponentMark);
}

// ================= Kontaktschatten =================
// Weiche Flecken unter Körper und Füßen. Billig und auch dort sichtbar, wo die Sonne keine Schatten wirft
// (?lite, schwache Geräte über perfCheck). Fuß angehoben oder Sprung → Fleck kleiner und heller.
const blobTex=canvasTex(64,64,(g,w)=>{const r=g.createRadialGradient(w/2,w/2,0,w/2,w/2,w/2);r.addColorStop(0,'#fff');r.addColorStop(.45,'rgba(255,255,255,.6)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,w,w);});
blobTex.encoding=T3.LinearEncoding;
const blobGeo=new T3.PlaneGeometry(1,1).rotateX(-Math.PI/2);
// Alle Flecken stecken in einem Netz (ein Zeichenaufruf statt 30). blob() merkt sich nur Lage und Deckkraft, drawBlobs trägt sie ein.
function blob(){const m=new T3.Object3D();m.material={opacity:0,dispose(){}};return m;}
const BLOBS={max:60,mesh:null};
function drawBlobs(){let B=BLOBS.mesh;
  if(!B){const g=new T3.BufferGeometry(),n=BLOBS.max,uv=[],ix=[];for(let i=0;i<n;i++){uv.push(...blobGeo.attributes.uv.array);ix.push(...Array.from(blobGeo.index.array,v=>v+i*4));}
    g.setAttribute('position',new T3.BufferAttribute(new Float32Array(n*12),3).setUsage(T3.DynamicDrawUsage));g.setAttribute('color',new T3.BufferAttribute(new Float32Array(n*16),4).setUsage(T3.DynamicDrawUsage));
    g.setAttribute('uv',new T3.Float32BufferAttribute(uv,2));g.setIndex(ix);
    B=BLOBS.mesh=new T3.Mesh(g,new T3.MeshBasicMaterial({color:0x000000,map:blobTex,transparent:true,depthWrite:false,vertexColors:true}));B.renderOrder=1;B.frustumCulled=false;scene.add(B);}
  const P=B.geometry.attributes.position,C=B.geometry.attributes.color,q=blobGeo.attributes.position;let k=0;
  for(const p of players)for(const b of p.blobs){if(!b.visible||k>=BLOBS.max*4)continue;const cs=Math.cos(b.rotation.y),sn=Math.sin(b.rotation.y);
    for(let i=0;i<4;i++,k++){const x=q.getX(i)*b.scale.x,z=q.getZ(i)*b.scale.z;P.setXYZ(k,b.position.x+x*cs+z*sn,b.position.y,b.position.z-x*sn+z*cs);C.setW(k,b.material.opacity);}}
  B.geometry.setDrawRange(0,k/4*6);P.needsUpdate=C.needsUpdate=true;}
const _bh=new T3.Vector3(),_bt=new T3.Vector3();
function updBlobs(p){const r=p.rig,bl=p.blobs,vis=r.root.visible,sh=sun.castShadow;
  bl.forEach(b=>b.visible=vis);if(!vis)return;
  const h=p.jy||0,fade=1-clamp(h/.6,0,.75),b=bl[0];
  b.position.set(p.x,.005,-p.z);b.rotation.y=p.ang;b.scale.set(.94*(1+h),1,.72*(1+h));b.material.opacity=(sh?.34:.51)*fade; // weicher Verlauf aus dem Alphakanal von blobTex, deshalb höhere Deckkraft als früher mit alphaMap (harte Scheibe)
  if(!r.glb)r.root.updateMatrixWorld(true);
  for(let i=0;i<2;i++){let lift;
    if(r.glb){const k=r.arms[i].s>0?'L':'R';r.B['foot'+k].getWorldPosition(_bh);r.B['toe'+k].getWorldPosition(_bt);lift=Math.max(0,Math.min(_bh.y-.1,_bt.y-.015));}
    else{r.kn[i].localToWorld(_bh.set(0,-.43,-.07));r.kn[i].localToWorld(_bt.set(0,-.43,.17));lift=Math.max(0,Math.min(_bh.y,_bt.y)-.03);}
    const f=bl[1+i],g=1+lift*1.6;f.position.set((_bh.x+_bt.x)/2,.006,(_bh.z+_bt.z)/2);f.rotation.y=Math.atan2(_bt.x-_bh.x,_bt.z-_bh.z);
    f.scale.set(.235*g,1,.46*g);f.material.opacity=(sh?.82:1)*Math.exp(-lift*10);}
}

// ================= Ball =================
const ballTex=canvasTex(256,128,(g,w,h)=>{g.fillStyle='#e0661c';g.fillRect(0,0,w,h);for(let i=0;i<1400;i++){g.fillStyle=`rgba(0,0,0,${Math.random()*.12})`;g.fillRect(Math.random()*w,Math.random()*h,2,2);}
  g.strokeStyle='#1d0c02';g.lineWidth=5;g.beginPath();g.moveTo(0,h/2);g.lineTo(w,h/2);g.moveTo(w/4,0);g.lineTo(w/4,h);g.moveTo(w*3/4,0);g.lineTo(w*3/4,h);g.stroke();
  g.beginPath();for(let x=0;x<=w;x+=4)g.lineTo(x,h/2+Math.sin(x/w*Math.PI*2)*h*.38);g.stroke();});
const BALL_RADIUS=.122;
const ballMesh=new T3.Mesh(new T3.SphereGeometry(BALL_RADIUS,28,20),new T3.MeshStandardMaterial({map:ballTex,roughness:.65}));ballMesh.castShadow=true;scene.add(ballMesh);
const ball={x:0,y:1,z:0,owner:null,hold:false,fl:null,free:null,spin:0,lastSpin:0,spinAxis:new T3.Vector3(1,0,0)};

