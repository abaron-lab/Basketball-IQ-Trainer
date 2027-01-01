// Renderer, Szene, Licht, Spielfeld, Halle (Tribünen, Publikum, Banden, Lichter) und Korb mit Netz.
// Teil des Spiels: Alle Dateien in js/ sind normale Skripte (kein Build), Reihenfolge wie in index.html.

// ================= Renderer, Szene =================
const cv=$('c');
const LITE=/[?&]lite\b/.test(location.search);
const HALL_MODE=new URLSearchParams(location.search).get('halle');
const HALL_COMPARE=HALL_MODE==='vergleich';
// Standard: gemalter Zwei-Ton-Look (NEU in js/neu.js). ?look=stil: frühere helle Sporthalle mit PBR.
// ?look=comic nutzt Toon-Licht und Tuschelinien.
// ?look=klassisch behält die klassische Darstellung.
const LOOK=(new URLSearchParams(location.search).get('look')||'neu').toLowerCase(),COMIC=LOOK==='comic',SPORT=LOOK==='stil'||NEU,STIL=COMIC||SPORT;
// Handy/Tablet: weniger Pixel (DPR höchstens 1,5), kleinere Schattenkarte, keine Tiefenunschärfe
const MOBILE=(()=>{try{return matchMedia('(pointer:coarse)').matches;}catch(e){return false;}})();
// Im neuen Look kommt das Bild schon geglättet aus dem Szenenziel (initFX), die Leinwand selbst braucht dann keine Glättung
const renderer=new T3.WebGLRenderer({canvas:cv,antialias:!LITE&&!(NEU&&window.WebGL2RenderingContext&&!/[?&]fx=0\b/.test(location.search)),powerPreference:'high-performance'});
// Pixel-Budget: Große Retina-Fenster (z. B. 2230×1220 bei DPR 2 = 10,9 Mio. Pixel) schafft die GPU mit Bildeffekten nicht in
// 16 ms, die Wurfkamera ruckelte. Höchstens PX_MAX echte Pixel; PR_CAP ist die Obergrenze (perfAdapt senkt sie). fitPR() in computeFit().
let PR_CAP=LITE?1:Math.min(MOBILE&&!NEU?1.5:2,window.devicePixelRatio||1);const PX_MAX=4.2e6;
renderer.setPixelRatio(PR_CAP);
function fitPR(){const pr=Math.max(1,Math.min(PR_CAP,Math.sqrt(PX_MAX/Math.max(1,W*H))));if(Math.abs(pr-renderer.getPixelRatio())>.01)renderer.setPixelRatio(pr);}
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T3.PCFSoftShadowMap;
renderer.outputEncoding=T3.sRGBEncoding;renderer.toneMapping=NEU?T3.NoToneMapping:T3.ACESFilmicToneMapping;renderer.toneMappingExposure=SPORT?1.05:1.08;
const scene=new T3.Scene();
scene.background=new T3.Color(0x13203b);scene.fog=new T3.Fog(0x13203b,28,66);
if(NEU)scene.background.setHex(NEU_COL.hall);
const cam=new T3.PerspectiveCamera(50,1,.1,200);
// H = Höhe des Canvas (100lvh, reicht in Safari unter die Leisten), VH = sichtbare Höhe (innerHeight).
// Tasten, Schilder und Kamera-Ausschnitt richten sich nach VH, sonst landet das Feld unter der Steuerung.
let W=innerWidth,H=cv.clientHeight||innerHeight,VH=Math.min(H,innerHeight||H);

// Licht
scene.add(new T3.HemisphereLight(SPORT?0xe4efff:0xc9d8ed,SPORT?0xae8b68:0x624633,SPORT?.76:.55));
const sun=new T3.DirectionalLight(0xffeddb,SPORT?1.23:1.25);
sun.position.copy(V(SPORT?-6:-10,16,-15));sun.target.position.copy(V(0,0,-9));scene.add(sun,sun.target);
sun.castShadow=!LITE&&!COMIC; // Comic: keine Schattenkarte, die weichen Flecken unter den Füßen reichen
const shadowSize=NEU?(MOBILE?1536:2048):MOBILE||SPORT?1024:2048;
sun.shadow.mapSize.set(shadowSize,shadowSize);
sun.shadow.autoUpdate=false;sun.shadow.needsUpdate=true;
Object.assign(sun.shadow.camera,{left:-15,right:15,top:22,bottom:-22,near:2,far:70});sun.shadow.bias=-.0004;sun.shadow.normalBias=.025;
const spots=[];(SPORT?[[0,-5]]:[[-6,-3],[6,-3],[0,-16]]).forEach(([x,z])=>{const s=new T3.SpotLight(0xffe7c4,SPORT?.18:.55,40,.7,.6,1.2);s.position.copy(V(x,16,z));s.target.position.copy(V(x*.5,0,z+2));scene.add(s,s.target);spots.push(s);});
{const rim=new T3.DirectionalLight(0xbfd4ff,SPORT?.82:STIL?.7:.45);rim.position.copy(V(0,7,9));rim.target.position.copy(V(0,1,-6));scene.add(rim,rim.target);
  // Neuer Look: genau eine Lichtquelle, alles andere macht der Zwei-Ton-Shader (js/neu.js)
  if(NEU){scene.traverse(o=>{if(o.isLight&&o!==sun)o.visible=false;});sun.color.setHex(0xffffff);sun.intensity=1;
    Object.assign(sun.shadow.camera,{left:-10,right:10,top:10,bottom:-10,near:1,far:40});sun.shadow.bias=-.0006;sun.shadow.normalBias=.02;}}

// ================= Spielfeld =================
const CLUB_WHITE=NEU?NEU_COL.cream:'#f5f3ee',CLUB_ORANGE=NEU?NEU_COL.orange:SPORT?'#ff7a2f':'#ff6600',CLUB_NAVY=NEU?NEU_COL.navy:SPORT?'#13203b':'#19274a',COURT_ZONE=NEU?NEU_COL.zone:'#77818a',CLUB_LINE=NEU?'#fff':'#fff';
const BASE=1.575,HW=7.5,R3=6.75,TC=6.6,TA=Math.asin(TC/R3);
const XMIN=-9.5,XMAX=9.5,ZMIN=-27.8,ZMAX=3.4,PPM=NEU?84:56;
function courtTexture(featured=false){
  const w=Math.round((XMAX-XMIN)*PPM),h=Math.round((ZMAX-ZMIN)*PPM);
  const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');
  const X=x=>(x-XMIN)*PPM,Y=z=>(ZMAX-z)*PPM,r=mulberry(11);
  g.fillStyle=NEU?NEU_COL.floor:SPORT?'#a27650':'#8a8a80';g.fillRect(0,0,w,h);
  const x0=X(-HW),x1=X(HW),y0=Y(BASE),y1=Y(-26.425),pw=.19*PPM;
  for(let x=x0;x<x1&&!NEU;x+=pw){let y=y0+r()*-60;while(y<y1){const len=(1.4+r()*2.6)*PPM;const yy=Math.max(y,y0),hh=Math.min(y+len,y1)-yy;
    if(hh>0){g.fillStyle=`hsl(${30+r()*4},${62+r()*9}%,${SPORT?61+r()*7:57+r()*9}%)`;g.fillRect(x,yy,pw-.65,hh-.7);}y+=len;}}
  // Feine Maserung unter dem Lack und den Linien, unabhängig vom Spielzug.
  if(featured&&!NEU){
    const grain=mulberry(122);
    g.fillStyle='rgba(104,54,24,.065)';
    for(let i=0;i<6200;i++){
      const x=x0+grain()*(x1-x0),y=y0+grain()*(y1-y0);
      g.fillRect(x,y,1,Math.min(y1-y,8+grain()*65));
    }
  }
  const sh=g.createLinearGradient(0,y0,0,y1);sh.addColorStop(0,'rgba(255,240,220,.10)');sh.addColorStop(.5,'rgba(0,0,0,0)');sh.addColorStop(1,'rgba(255,240,220,.08)');g.fillStyle=sh;g.fillRect(x0,y0,x1-x0,y1-y0);
  if(featured){
    // Warmes Parkett im Licht der Oberlichter, mit kühlem Rand außerhalb des Felds.
    g.fillStyle=NEU?NEU_COL.floorOut:SPORT?'#145e68':'#183845';
    g.fillRect(0,0,x0,h);g.fillRect(x1,0,w-x1,h);
    g.fillRect(x0,0,x1-x0,y0);g.fillRect(x0,y1,x1-x0,h-y1);
    g.save();g.beginPath();g.rect(x0,y0,x1-x0,y1-y0);g.clip();
    for(let z=0;z>-28&&!NEU;z-=5){
      const light=g.createLinearGradient(0,Y(z),PPM,Y(z-2));
      light.addColorStop(0,'rgba(255,237,191,0)');
      light.addColorStop(.5,'rgba(255,237,191,.15)');
      light.addColorStop(1,'rgba(255,237,191,0)');
      g.fillStyle=light;g.fillRect(x0,Y(z+6),x1-x0,16*PPM);
    }
    g.restore();
  }
  const half=(hz,d)=>{const bz=hz+BASE*d;
    g.beginPath();g.moveTo(X(-TC),Y(bz));for(let i=0;i<=48;i++){const a=lerp(-TA,TA,i/48);g.lineTo(X(Math.sin(a)*R3),Y(hz-d*Math.cos(a)*R3));}g.lineTo(X(TC),Y(bz));g.closePath();
    g.fillStyle=NEU?'rgba(150,60,20,.10)':'rgba(150,80,25,.18)';g.fill();
    g.fillStyle=NEU?NEU_COL.zone:featured?'rgba(20,94,104,.92)':COURT_ZONE;g.fillRect(X(-2.45),Math.min(Y(bz),Y(bz-5.8*d)),4.9*PPM,5.8*PPM);
    g.strokeStyle=CLUB_LINE;g.lineWidth=.05*PPM;
    g.beginPath();g.moveTo(X(-TC),Y(bz));for(let i=0;i<=48;i++){const a=lerp(-TA,TA,i/48);g.lineTo(X(Math.sin(a)*R3),Y(hz-d*Math.cos(a)*R3));}g.lineTo(X(TC),Y(bz));g.stroke();
    g.strokeRect(X(-2.45),Math.min(Y(bz),Y(bz-5.8*d)),4.9*PPM,5.8*PPM);
    const fz=bz-5.8*d;g.beginPath();g.arc(X(0),Y(fz),1.8*PPM,0,Math.PI*2);g.stroke();
    g.beginPath();g.arc(X(0),Y(hz),1.25*PPM,d>0?Math.PI:0,d>0?Math.PI*2:Math.PI);g.stroke();
    for(const s of[-1,1])for(const k of[1.75,2.85,3.7,4.55])g.fillRect(X(s*2.45)-(s>0?0:.1*PPM),Y(bz-k*d)-2,.1*PPM,4);};
  half(0,1);half(-24.85,-1);
  g.strokeStyle=CLUB_LINE;g.lineWidth=.05*PPM;g.strokeRect(x0,y0,x1-x0,y1-y0);
  g.beginPath();g.moveTo(x0,Y(-12.425));g.lineTo(x1,Y(-12.425));g.stroke();
  g.fillStyle=NEU?NEU_COL.zone:'rgba(255,122,47,.85)';g.beginPath();g.arc(X(0),Y(-12.425),1.8*PPM,0,Math.PI*2);g.fill();g.stroke();
  g.fillStyle='#fff';g.font=`900 ${.95*PPM}px Nunito,Arial,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText('PG',X(0),Y(-12.425));
  g.save();g.font=`900 ${.55*PPM}px Arial,sans-serif`;g.fillStyle='rgba(255,255,255,.75)';
  g.translate(X(-8.5),Y(-6));g.rotate(-Math.PI/2);g.fillText('BASKETBALL IQ TRAINER',0,0);g.restore();
  g.save();g.font=`900 ${.55*PPM}px Arial,sans-serif`;g.fillStyle='rgba(255,255,255,.75)';
  g.translate(X(8.5),Y(-6));g.rotate(Math.PI/2);g.fillText('BASKETBALL IQ TRAINER',0,0);g.restore();
  const t=new T3.CanvasTexture(c);t.encoding=T3.sRGBEncoding;t.anisotropy=renderer.capabilities.getMaxAnisotropy();
  if(featured&&typeof Image!=='undefined'){
    const crest=new Image();
    crest.onload=()=>{
      const cx=X(0),cy=Y(-12.425),cr=1.8*PPM;
      g.save();g.beginPath();g.arc(cx,cy,cr,0,Math.PI*2);g.clip();
      if(NEU)g.globalAlpha=.28;
      g.drawImage(crest,cx-cr,cy-cr,cr*2,cr*2);
      g.restore();
      g.strokeStyle=CLUB_LINE;g.lineWidth=.05*PPM;g.beginPath();g.arc(cx,cy,cr,0,Math.PI*2);g.stroke();
      t.needsUpdate=true;
    };
    crest.src='assets/textures/court_center.webp';
  }
  return t;
}
const trainingFloor=courtTexture(true);
let comparisonFloor;
// ?look=stil: matterer Boden, sonst spiegelt sich ein Hallenlicht als großer weißer Fleck mitten im Bild (Bloom)
const floorMaterial=new T3.MeshStandardMaterial({map:trainingFloor,roughness:SPORT?.62:STIL?.48:.26,metalness:SPORT?0:.05,envMapIntensity:SPORT?.36:1.1});
// Spiegelbild zweier diffuser Deckenlichtreihen auf der Bodenebene.
// Die weißen Markierungen und die Zone bleiben von den Glanzlichtern frei.
const gloss={value:LITE?0:MOBILE?.045:.077};
if(NEU)floorMaterial.userData.neu='boden';
else if(!LITE)floorMaterial.onBeforeCompile=shader=>{
  shader.uniforms.gloss=gloss;
  shader.vertexShader='varying vec3 floorPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nfloorPoint=(modelMatrix*vec4(position,1.)).xyz;');
  shader.fragmentShader='varying vec3 floorPoint; uniform float gloss;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
    #include <map_fragment>
    vec3 ray=floorPoint-cameraPosition;
    vec2 ceiling=floorPoint.xz+ray.xz*(7./max(.5,-ray.y));
    vec2 delta=vec2(abs(ceiling.x)-4.,mod(ceiling.y+2.5,5.)-2.5);
    float wood=smoothstep(.04,.25,diffuseColor.r-diffuseColor.b);
    diffuseColor.rgb+=vec3(1.,.92,.76)*gloss*wood*exp(-dot(delta*vec2(.55,1.4),delta));
  `);
};
{const m=new T3.Mesh(new T3.PlaneGeometry(XMAX-XMIN,ZMAX-ZMIN),floorMaterial);
  m.rotation.x=-Math.PI/2;m.position.copy(V((XMIN+XMAX)/2,0,(ZMIN+ZMAX)/2));m.receiveShadow=true;scene.add(m);
  const f=new T3.Mesh(new T3.PlaneGeometry(90,110),new T3.MeshStandardMaterial({color:NEU?0x14234f:0x13203b,roughness:.9}));f.rotation.x=-Math.PI/2;f.position.copy(V(0,-.04,-10));f.receiveShadow=true;scene.add(f);}

// ================= Halle =================
function canvasTex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T3.CanvasTexture(c);t.encoding=T3.sRGBEncoding;t.userData.canvas=c;return t;}
const arenaDecor=new T3.Group();
// Alles, was nur zur Arena gehört (Tribünen, Banden, Videowand, Lichter). Die Vereinshalle ersetzt es ganz.
arenaDecor.name='Arena-Ausstattung';
scene.add(arenaDecor);
{
  const walls=new T3.Mesh(new T3.BoxGeometry(54,24,70),new T3.MeshBasicMaterial({color:0x283955,side:T3.BackSide}));
  walls.position.copy(V(0,11,-10));arenaDecor.add(walls);
  const structure=new T3.MeshBasicMaterial({color:0x18263f});
  const light=new T3.MeshBasicMaterial({color:0x6588af});
  // Querbinder und Lichtbänder teilen sich jeweils einen Zeichenaufruf.
  const beams=new T3.InstancedMesh(new T3.BoxGeometry(53,.52,.7),structure,7);
  const strips=new T3.InstancedMesh(new T3.BoxGeometry(51,.07,.29),light,7);
  const matrix=new T3.Matrix4();
  for(let i=0;i<7;i++){
    const z=-19+i*9;
    beams.setMatrixAt(i,matrix.makeTranslation(0,17.4,z));
    strips.setMatrixAt(i,matrix.makeTranslation(0,17.1,z));
  }
  arenaDecor.add(beams,strips);
  const ringMat=new T3.MeshBasicMaterial({color:0x426486});
  for(const x of[-26.7,26.7]){
    const rail=new T3.Mesh(new T3.BoxGeometry(.24,.18,69),ringMat);
    rail.position.copy(V(x,10.4,-10));arenaDecor.add(rail);
  }
  for(const z of[-44.7,24.7]){
    const rail=new T3.Mesh(new T3.BoxGeometry(54,.18,.24),ringMat);
    rail.position.copy(V(0,10.4,z));arenaDecor.add(rail);
  }
}
let clubHall=null,clubCrowd=null,clubHallVisible=false,clubHallPending=null;
let venue=NEU&&store.get('pgt_venue')!=='arena'||HALL_MODE==='neu'||store.get('pgt_venue')==='club'?'club':'arena';
let resolveClubLoader;
const clubLoader=new Promise(resolve=>{resolveClubLoader=resolve;});
// Sitzplätze der Vereinshalle für js/fans.js; hallReady löst auf, sobald die Halle da oder gescheitert ist
let clubSeats=[],resolveHallReady;
const hallReady=new Promise(resolve=>{resolveHallReady=resolve;});
const fanVisible=f=>f.club?clubHallVisible:!clubHallVisible;

function setClubHall(show){
  clubHallVisible=show&&!!clubHall;
  arenaDecor.visible=!clubHallVisible;
  if(clubHall)clubHall.visible=clubHallVisible;
  signs.forEach(({m,f})=>{m.visible=fanVisible(f);});
  flashes.forEach(({sp,fan})=>{if(sp.visible&&!fanVisible(fan))sp.visible=false;});
  fanTime=-Infinity;updFans(gclock,G.excite);
}

function venueStatus(message){
  const status=$('venueStatus'),text=venue==='club'?message:'';
  status.textContent=text;
  status.classList.toggle('hidden',!text);
}

function initClubHall(module){
  module.then(resolveClubLoader,()=>resolveClubLoader(null));
  if(HALL_COMPARE)loadClubHall();
}

function loadClubHall(){
  if(clubHall)return;
  venueStatus('Vereinshalle lädt …');
  if(clubHallPending)return;
  clubHallPending=clubLoader.then(module=>{
    if(!module)throw new Error('GLTFLoader nicht verfügbar');
    return new module.GLTFLoader().loadAsync('vereinshalle.glb',e=>bootPart('hall',e.loaded));
  }).then(installClubHall).catch(error=>{
    const message='Vereinshalle konnte nicht geladen werden. Die Arena ist spielbar.';
    venueStatus(message);
    if(HALL_COMPARE)$('hallStatus').textContent=message;
    console.warn('vereinshalle.glb nicht geladen',error);
  }).finally(()=>{clubHallPending=null;bootDone('hall');resolveHallReady();});
}

function installClubHall({scene:hall}){
  clubHall=hall;
  clubHall.name='Vereinshallen-Stirnseite';
  const seats=[];
  if(NEU)neuHall(clubHall);
  const position=new T3.Vector3();
  clubHall.traverse(node=>{
    if(SPORT&&!NEU&&node.isMesh){
      const mat=node.material;
      if(mat.name.startsWith('Kühlweiß'))mat.emissiveIntensity=1.3;
      if(mat.name.startsWith('Honigholz'))mat.roughness=.74;
    }
    const {clubSeatRow,clubSeatBlock}=node.userData;
    if(clubSeatRow===undefined)return;
    clubHall.worldToLocal(node.getWorldPosition(position));
    // Die Unterkante des Kapselkörpers liegt 11 cm über ihrem Ursprung.
    seats.push({x:position.x,y:position.y-.11,z:-position.z,row:clubSeatRow,section:clubSeatBlock+1,club:true});
  });
  clubSeats=seats;
  if(seats.length&&!NEU)clubCrowd=makeCrowd(seats,clubHall,mulberry(37));
  scene.add(toonify(clubHall));
  // Nicht mitten im Spielzug umschalten: Kommt die Halle zu spät, gilt sie ab dem nächsten Spiel.
  setClubHall(HALL_COMPARE&&kickComparison?kickComparison.version==='after':venue==='club'&&G.phase==='menu');
  venueStatus('');
  if(HALL_COMPARE){
    $('kickAfter').disabled=false;
    $('hallStatus').hidden=true;
    if(G.phase==='decide')showKickSwitch();
  }
  warmGL();
}

// Tribünen + Publikum
const fans=[];
const seatMat=new T3.MeshStandardMaterial({color:0x1a2340,roughness:.85});
function stand(axis,from,to,startD,sign){ // axis 'z': Reihe läuft entlang x, hinter Grundlinie; 'x': Seitentribüne
  const rows=11;
  for(let i=0;i<rows;i++){const h=.5+i*.55,d=startD+i*.9;
    let geo,pos;
    const zz=sign>0?d+.45:-24.85-(d+.45); // hinter dem eigenen Korb bzw. hinter dem anderen
    if(axis==='z'){geo=new T3.BoxGeometry(to-from,h,.9);pos=V((from+to)/2,h/2,zz);}
    else{geo=new T3.BoxGeometry(.9,h,to-from);pos=V(sign*(d+.45),h/2,(from+to)/2);}
    const m=new T3.Mesh(geo,seatMat);m.position.copy(pos);m.receiveShadow=true;arenaDecor.add(m);
    for(let s=from+.3;s<to-.3;s+=.62){if(Math.random()<.18)continue;const j=(Math.random()-.5)*.15;
      const x=axis==='z'?s+j:sign*(d+.45), z=axis==='z'?zz:s+j;
      fans.push({x,y:h,z,row:i,stand:axis+sign+Math.floor((s-from)/12.1),section:Math.floor((s-from)/6)});}}
}
stand('z',-17,17,5.2,1);stand('z',-17,17,5.2,-1);
stand('x',-31,4.8,10.4,-1);stand('x',-31,4.8,10.4,1);
// Trikotfarben nach Sitzblock. Das Oberranglicht wird einmal in die Instanzfarben eingerechnet.
const fanSections=[
  [0x26394c,0x405569,0x1e3048],
  [0x46404a,0x674c43,0x34424f],
  [0x243c43,0x41565d,0x304652],
  [0x293950,0x45506a,0x36465b]
];
const SKINC=NEU?NEU_COL.skin:[0x8d5524,0xc68642,0xe0ac69,0xf1c27d,0x5c3a1e,0xffdbac];
function mergeGeo(list){let pos=[],nor=[],idx=[],off=0;
  list.forEach(([g,m])=>{const q=g.clone().applyMatrix4(m),p=q.attributes.position.array,n=q.attributes.normal.array;pos.push(...p);nor.push(...n);
    (q.index?Array.from(q.index.array):[...Array(p.length/3).keys()]).forEach(i=>idx.push(i+off));off+=p.length/3;});
  const o=new T3.BufferGeometry();o.setAttribute('position',new T3.Float32BufferAttribute(pos,3));o.setAttribute('normal',new T3.Float32BufferAttribute(nor,3));o.setIndex(idx);return o;}
// Feste Teile einer Gruppe je Material zu einem Netz zusammenfassen: gleiches Bild, aber ein Zeichenbefehl statt vieler.
function bakeParts(group){const by=new Map();
  for(const m of group.children.slice()){m.updateMatrix();const l=by.get(m.material);if(l)l.push([m.geometry,m.matrix]);else by.set(m.material,[[m.geometry,m.matrix]]);group.remove(m);}
  for(const [mat,list] of by){const m=new T3.Mesh(mergeGeo(list),mat);m.castShadow=true;group.add(m);}
  return group;}
const armGeo=(()=>{const c=new T3.CylinderGeometry(.03,.05,.39,3,1,true),M4=()=>new T3.Matrix4();
  return mergeGeo([-1,1].map(s=>[c,M4().makeTranslation(s*.13,0,0).multiply(M4().makeRotationZ(-s*.38)).multiply(M4().makeTranslation(0,.2,0))]));})();
const fanMat=new T3.MeshStandardMaterial({roughness:.8});
const fanHeadMat=new T3.MeshStandardMaterial({roughness:.7});
// Bei rund 2.000 Zuschauern zählt jedes Dreieck: zusammen unter 100 je Figur
const fanBodyGeo=new T3.LatheGeometry([[0,-.31],[.15,-.24],[.175,.10],[.08,.27],[0,.31]].map(([x,y])=>new T3.Vector2(x,y)),6),fanHeadGeo=new T3.SphereGeometry(.11,6,4);
function makeCrowd(people,parent,random=Math.random){
  // three.js r149 kennt die Ausdehnung von Instanzen nicht und zeichnet sie immer. Mit einer Hülle um alle Plätze lässt sich
  // das Aussortieren einschalten: Gezeichnet wird nur, was im Bild ist.
  const hull=new T3.Sphere().setFromPoints(people.map(f=>V(f.x,f.y+.7,f.z)));hull.radius+=1.2;
  const mesh=(geo,mat)=>{const g=geo.clone();g.boundingSphere=hull;const m=new T3.InstancedMesh(g,mat,people.length);m.frustumCulled=true;return m;};
  const body=mesh(fanBodyGeo,fanMat),arms=mesh(armGeo,fanMat),head=mesh(fanHeadGeo,fanHeadMat);
  const col=new T3.Color();
  people.forEach((f,i)=>{
    f.ph=random()*6;f.sp=1+random()*2;f.fan=random();f.ang=Math.atan2(f.x,f.z+8);
    const shirts=fanSections[f.section%fanSections.length];
    const shirt=shirts[Math.floor(random()*shirts.length)];
    const skin=SKINC[Math.floor(random()*SKINC.length)];
    const shade=.53-.023*f.row;
    body.setColorAt(i,col.setHex(shirt).multiplyScalar(shade));
    col.setHex(skin).multiplyScalar(shade*.65);
    arms.setColorAt(i,col);head.setColorAt(i,col);
  });
  parent.add(body,arms,head);
  return {people,body,arms,head};
}
// Zwei Bänke außerhalb der Seitenlinien. Eine Instanzgruppe für alle Glieder,
// eine für die Sitzflächen. Die Darstellung kennt keine Spielerkollisionen.
let hallDetail=LITE?0:MOBILE?1:2, hallEvent=null, fanTime=-Infinity;
function hallReaction(winner){
  if(hallEvent&&hallEvent.winner===winner&&gclock>=hallEvent.at&&gclock-hallEvent.at<.35)return;
  hallEvent={winner,at:gclock};
  if(winner==='def'&&typeof HTEAM!=='undefined'&&HTEAM==='off'){
    G.excite=Math.max(G.excite||0,.48);
    // Kein „Oooh“ bei Fehlwurf, Block oder abgefangenem Pass. Wer noch läuft, läuft erst aus (react), statt stehen zu bleiben
    for(const p of players)if(p.team==='off'&&!p.act)react(p,'sad',1.1);
  }
  for(const p of players)p.rig.expression?.(p.team===winner?1:-1);
}
function makeBenches(){
  const seats=new T3.InstancedMesh(new T3.BoxGeometry(1,1,1),fanMat,6);
  const people=new T3.InstancedMesh(new T3.SphereGeometry(1,8,6),fanMat,150);
  people.frustumCulled=seats.frustumCulled=false;
  scene.add(seats,people);
  const obj=new T3.Object3D(),color=new T3.Color();
  let n=0,paint=true;
  function part(x,y,z,w,h,d,c,angle=0){
    obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.z=angle;obj.updateMatrix();
    people.setMatrixAt(n,obj.matrix);
    if(paint)people.setColorAt(n,color.set(c).multiplyScalar(.69));
    n++;
  }
  for(const side of [-1,1]){
    for(let i=0;i<3;i++){
      obj.position.set(side*8.92,i?.21:.44,2.4+(i?i*2-3:0));
      obj.scale.set(.44,i?.42:.08,i?.10:2.9);obj.updateMatrix();
      const j=(side+1)*1.5+i;
      seats.setMatrixAt(j,obj.matrix);seats.setColorAt(j,color.set(i?0x344259:0xb28057));
    }
  }
  function update(t){
    n=0;
    for(const side of [-1,1])for(let i=0;i<5;i++){
      const coach=i===4,z=coach?4.5:1.32+i*.72,x=side*(coach?8.42:8.92);
      const age=hallEvent?t-hallEvent.at-.09-.05*((i*3)%5):-1;
      const pulse=age>0&&age<1.3?Math.sin(Math.PI*Math.sqrt(age/1.3)):0;
      const win=hallEvent&&(hallEvent.winner===HTEAM)===(side<0);
      const raise=win?pulse:0,lean=win?0:pulse;
      const skin=SKINC[(i+side+2)%SKINC.length],shirt=coach?0x314453:side<0?0xc0ccd6:0x293751;
      const hip=coach?.91:.58,shoulder=hip+.43-.07*lean+.035*raise;
      const sx=x-side*(coach?.025:.09+.08*lean);
      part((x+sx)/2,(hip+shoulder)/2,z,.165,.33,.222,shirt,side*(coach?.06:.22+.18*lean));
      part(sx,shoulder+.065,z,.078,.115,.08,skin);
      part(sx-side*.04,shoulder+.20,z,.115,.143,.12,skin);
      part(sx-side*.02,shoulder+.27,z,.12,.086,.128,i%2?0x39271f:0x171820);
      part(x,hip,z,.17,.13,.20,CLUB_NAVY);
      for(const s of [-1,1]){
        const leg=z+s*.105,kx=x-side*(coach?.04:.36);
        part((x+kx)/2,coach?.69:hip,leg,.092,coach?.28:.25,.091,CLUB_NAVY,coach?-.08*side:Math.PI/2);
        part(kx,.31,leg,.07,.26,.067,coach?CLUB_NAVY:skin);
        part(kx-side*.055,.064,leg,.144,.064,.084,0x8996a3);
        const arm=z+s*.235,a=.32+raise*(coach&&s<0?.45:2.32)+lean*.28;
        const ex=sx-side*.29*Math.sin(a),ey=shoulder-.29*Math.cos(a);
        part((sx+ex)/2,(shoulder+ey)/2,arm,.066,.186,.067,shirt,-side*a);
        const b=a+.83+lean*.52;
        part(ex-side*.144*Math.sin(b),ey-.144*Math.cos(b),arm,.053,.18,.055,skin,-side*b);
      }
    }
    people.count=n;if(NEU)people.visible=seats.visible=false;people.instanceMatrix.needsUpdate=true;paint=false;
  }
  update(0);
  return update;
}
const updateBenches=makeBenches();
// Tribünen in Abschnitten von etwa 12 m: Was hinter der Kamera liegt, wird nicht gezeichnet
const arenaCrowds=[...new Set(fans.map(f=>f.stand))].map(k=>makeCrowd(fans.filter(f=>f.stand===k),scene));
// Schilder im Publikum
const signs=[];
{const TX=[['SUPER!','#ffc83d','#1a1300'],['LOS!','#2f6fe4','#fff'],['IQ!','#ffffff','#1f5fe0'],['TOP!','#ff7a2f','#fff'],['DEFENSE','#e2453b','#fff'],['GO TEAM','#2ecc71','#fff'],['★★★','#1b2a55','#ffc83d']];
  const mats=TX.map(([t,bg,fg])=>new T3.MeshStandardMaterial({color:0x91949a,map:canvasTex(256,150,(g,w,h)=>{g.fillStyle=bg;g.fillRect(0,0,w,h);g.strokeStyle='rgba(0,0,0,.25)';g.lineWidth=10;g.strokeRect(5,5,w-10,h-10);
    g.fillStyle=fg;g.font=`900 ${t.length>5?52:78}px Arial,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(t,w/2,h/2+4);}),roughness:.7,emissive:0xffffff,emissiveIntensity:.08,side:T3.DoubleSide}));
  const geo=new T3.PlaneGeometry(.78,.46),pool=fans.filter(f=>f.y<5.6),pk=mulberry(5);
  for(let i=0;i<22;i++){const f=pool[(pk()*pool.length)|0];if(f.sign)continue;f.sign=1;const m=new T3.Mesh(geo,mats[i%mats.length]);m.position.set(f.x,f.y+1.1,-f.z);m.rotation.order='YXZ';m.rotation.y=Math.atan2(-f.x,f.z-(f.z<-12.425?-18.6:-6));m.rotation.x=.12;scene.add(m);signs.push({m,f,ph:pk()*6});}}
const tmpM=new T3.Matrix4(),tmpS=new T3.Matrix4();
function updateCrowd({people,body,arms,head},t,ex,w){
  people.forEach((f,i)=>{
    if(!fanVisible(f)){
      tmpM.makeScale(0,0,0);
      body.setMatrixAt(i,tmpM);head.setMatrixAt(i,tmpM);arms.setMatrixAt(i,tmpM);
      return;
    }
    let b=Math.max(0,Math.sin(t*f.sp*(1+ex*1.6)+f.ph))*(.03+ex*.3*(.4+f.fan)),raise=ex*f.fan>.32?Math.min(1,ex*1.6):f.fan>.93?.35+.2*Math.sin(t*9+f.ph):0;
    const d=Math.abs(f.ang-w);
    if(d<.45){const k=1-d/.45;b+=.32*k;raise=Math.max(raise,k);}
    tmpM.makeTranslation(f.x,f.y+.42+b,-f.z);body.setMatrixAt(i,tmpM);
    tmpM.makeTranslation(f.x,f.y+.78+b,-f.z);head.setMatrixAt(i,tmpM);
    tmpM.makeTranslation(f.x,f.y+.6+b,-f.z).multiply(tmpS.makeScale(1,Math.max(.02,raise),1));arms.setMatrixAt(i,tmpM);
    f.b=b;
  });
  body.instanceMatrix.needsUpdate=true;head.instanceMatrix.needsUpdate=true;arms.instanceMatrix.needsUpdate=true;
}
function updFans(t,ex){
  if(t>=fanTime&&t-fanTime<1/[8,16,30][hallDetail])return;
  fanTime=t;
  updateBenches(t);
  if(hallEvent&&hallEvent.winner!==HTEAM)ex*=.53;
  const wv=t-G.wave,w=wv>=0&&wv<3.4?-3.3+wv*2.2:Infinity;
  for(const c of arenaCrowds){
    if(!clubHallVisible||c.body.visible)updateCrowd(c,t,ex,w);
    c.body.visible=c.arms.visible=c.head.visible=!clubHallVisible;
  }
  if(clubHallVisible&&clubCrowd)updateCrowd(clubCrowd,t,ex,w);
  signs.forEach(s=>{const up=ex>.25?.35:0;s.m.position.y=s.f.y+1.0+(s.f.b||0)+up+Math.sin(t*(2+ex*6)+s.ph)*(.03+ex*.08);s.m.rotation.z=Math.sin(t*1.7+s.ph)*(.05+ex*.2);});
}
// LED-Banden
const ledTex=canvasTex(4096,96,(g,w,h)=>{g.fillStyle='#13203b';g.fillRect(0,0,w,h);
  g.fillStyle='#35818b';g.fillRect(0,0,w,5);g.fillRect(0,h-4,w,4);
  g.font='800 52px Arial,sans-serif';g.textBaseline='middle';const items=['BASKETBALL IQ TRAINER','LIES DIE VERTEIDIGUNG','WER HILFT, LÄSST JEMANDEN FREI'];
  const tw=items.reduce((a,s)=>a+g.measureText(s).width,0),gap=(w-tw)/items.length;let x=gap/2;
  items.forEach(s=>{g.fillStyle='#d2e8ef';g.fillText(s,x,h/2+3);x+=g.measureText(s).width+gap;});});
ledTex.wrapS=T3.RepeatWrapping;ledTex.repeat.set(1,1);
const ledMat=new T3.MeshStandardMaterial({map:ledTex,emissive:0xffffff,emissiveMap:ledTex,emissiveIntensity:.12,roughness:1});
[[V(0,.45,4.2),new T3.BoxGeometry(19,.9,.15),arenaDecor],[V(0,.45,-29.05),new T3.BoxGeometry(19,.9,.15),arenaDecor],[V(-9.4,.45,-11),new T3.BoxGeometry(.15,.9,30),arenaDecor],[V(9.4,.45,-11),new T3.BoxGeometry(.15,.9,30),arenaDecor]].forEach(([p,g,group])=>{const m=new T3.Mesh(g,ledMat);m.position.copy(p);group.add(m);});
// Videowand
const vbTex=canvasTex(1024,440,()=>{});
function drawBoard(){const c=vbTex.userData.canvas,g=c.getContext('2d'),w=c.width,h=c.height;
  const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,NEU?'#22366f':'#213453');gr.addColorStop(NEU?0:1,NEU?'#1a2a58':'#0d1528');g.fillStyle=gr;g.fillRect(0,0,w,h);
  g.fillStyle=NEU?'#ff8434':'#ffc83d';g.fillRect(0,0,w,8);
  g.fillStyle=NEU?'#1f7d8c':'#145e68';g.fillRect(26,303,w-52,92);
  g.textAlign='center';g.fillStyle=NEU?'#ff8434':'#ffc83d';g.font='800 48px Arial,sans-serif';g.fillText('BASKETBALL IQ TRAINER',w/2,85);
  g.fillStyle='#fff';g.font='900 150px Arial,sans-serif';g.fillText(G.match?matchScore():String(G.score),w/2,268);
  g.fillStyle='#ecf7ff';g.font='800 40px Arial,sans-serif';g.fillText(G.match?matchStatus():G.phase==='menu'?'BEREIT?':`${POS[G.pos].short.toUpperCase()}  ·  ${G.mode===5?'5 GEGEN 5':'4 GEGEN 4'}  ·  SPIELZUG ${Math.max(1,Math.min(G.round,G.rounds))}/${G.rounds}  ·  SERIE ${G.streak}`,w/2,363,w-92);
  vbTex.needsUpdate=true;}
{const fr=new T3.Mesh(new T3.BoxGeometry(9.4,4.3,.3),new T3.MeshStandardMaterial({color:0x13203b,roughness:.5}));fr.position.copy(V(0,10.5,14.6));arenaDecor.add(fr);
  const sc=new T3.Mesh(new T3.PlaneGeometry(9,3.9),new T3.MeshBasicMaterial({map:vbTex,toneMapped:false}));sc.position.copy(V(0,10.5,14.44));arenaDecor.add(sc);}
// Deckenlichter
{const gt=canvasTex(128,128,(g,w)=>{const r=g.createRadialGradient(w/2,w/2,0,w/2,w/2,w/2);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.25,'rgba(255,236,200,.55)');r.addColorStop(1,'rgba(255,220,160,0)');g.fillStyle=r;g.fillRect(0,0,w,w);});
  const sm=new T3.SpriteMaterial({map:gt,blending:T3.AdditiveBlending,depthWrite:false,transparent:true,fog:false,toneMapped:false});
  const fx=new T3.MeshBasicMaterial({color:0xfff6e0,toneMapped:false}); // nicht tonemappen: hell genug für den Bloom
  for(const x of[-8,-2.7,2.7,8])for(const z of[2,-6,-14,-22]){const s=new T3.Sprite(sm);s.scale.set(3.2,3.2,1);s.position.copy(V(x,16,z));const group=arenaDecor;group.add(s);
    const b=new T3.Mesh(new T3.BoxGeometry(1.2,.2,.6),fx);b.position.copy(V(x,16.2,z));group.add(b);}}

// Wimpel, LED-Ring oben, Lichtkegel, Fotoblitze
{const BN=[['FAIR','PLAY'],['TEAM','GEIST'],['LIES','DAS','SPIEL'],['IQ','100']];
  BN.forEach((ln,i)=>{const t=canvasTex(256,480,(g,w,h)=>{g.beginPath();g.moveTo(0,0);g.lineTo(w,0);g.lineTo(w,h);g.lineTo(w/2,h-70);g.lineTo(0,h);g.closePath();
      const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,i%2?'#c2410c':'#173a8a');gr.addColorStop(1,i%2?'#7c2d12':'#0b1f55');g.fillStyle=gr;g.fill();
      g.fillStyle='#ffc83d';g.fillRect(0,18,w,10);g.fillRect(0,h-130,w,8);g.fillStyle='#fff';g.font='900 64px Arial,sans-serif';g.textAlign='center';
      ln.forEach((l,j)=>g.fillText(l,w/2,120+j*76-(ln.length-2)*30));});
    const m=new T3.Mesh(new T3.PlaneGeometry(1.5,2.8),new T3.MeshStandardMaterial({map:t,alphaTest:.5,side:T3.DoubleSide,roughness:.8,emissive:0xffffff,emissiveMap:t,emissiveIntensity:.25}));
    const x=[-8.4,-6.2,6.2,8.4][i];m.position.copy(V(x,12.6,14.1));arenaDecor.add(m);});
  [[V(0,6.7,15.3),new T3.BoxGeometry(34,.7,.15),arenaDecor],[V(-20.6,6.7,-13),new T3.BoxGeometry(.15,.7,36),arenaDecor],[V(20.6,6.7,-13),new T3.BoxGeometry(.15,.7,36),arenaDecor]].forEach(([p,g,group])=>{const m=new T3.Mesh(g,ledMat);m.position.copy(p);group.add(m);});}
const beams=[];
{const bt=canvasTex(8,128,(g,w,h)=>{const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'rgba(255,240,210,.9)');gr.addColorStop(1,'rgba(255,240,210,0)');g.fillStyle=gr;g.fillRect(0,0,w,h);});
  const geo=new T3.CylinderGeometry(.35,2.6,15,24,1,true);geo.translate(0,-7.5,0);
  [[-8,2],[8,2],[-8,-14],[8,-14],[-2.7,-22],[2.7,-22]].forEach(([x,z],i)=>{const m=new T3.Mesh(geo,new T3.MeshBasicMaterial({map:bt,color:0xffe6b8,transparent:true,opacity:.05,blending:T3.AdditiveBlending,depthWrite:false,side:T3.DoubleSide,fog:false}));
    m.position.copy(V(x,16,z));arenaDecor.add(m);beams.push({m,x,ph:i*1.3});});}
const flashes=[];
{const ft=canvasTex(64,64,(g,w)=>{const r=g.createRadialGradient(w/2,w/2,0,w/2,w/2,w/2);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.2,'rgba(220,235,255,.8)');r.addColorStop(1,'rgba(200,220,255,0)');g.fillStyle=r;g.fillRect(0,0,w,w);});
  for(let i=0;i<24;i++){const sp=new T3.Sprite(new T3.SpriteMaterial({map:ft,blending:T3.AdditiveBlending,depthWrite:false,transparent:true,fog:false,toneMapped:false}));sp.visible=false;sp.scale.setScalar(.9);scene.add(sp);flashes.push({sp,t:0});}}
let flashT=0,showT=0;
function camFlash(){flashT=1.6;showT=2.2;}
function updHall(dt,rdt){
  if(flashT>0&&hallDetail===2){
    flashT-=dt;
    const fl=Math.random()<.55&&flashes.find(q=>!q.sp.visible);
    const people=clubHallVisible?clubCrowd?.people||[]:fans;
    if(fl&&people.length){
      const f=people[Math.floor(Math.random()*people.length)];
      fl.fan=f;
      fl.sp.position.copy(V(f.x,f.y+1.1,f.z));fl.sp.visible=true;fl.t=.07;
    }
  }
  if(hallDetail<2)flashT=0;
  flashes.forEach(q=>{if(q.sp.visible){q.t-=rdt;if(q.t<=0)q.sp.visible=false;}});
  showT=Math.max(0,showT-dt);const on=hallDetail*.25*Math.min(1,showT*1.5);
  beams.forEach(b=>{b.m.visible=!SPORT||on>0;b.m.material.opacity=SPORT?on*.085:.045+on*.11;b.m.material.color.setHSL(.11-on*.04*Math.sin(gclock*3+b.ph),.9,.5+.25*(1-on));
    b.m.rotation.z=on*.35*Math.sin(gclock*2.4+b.ph);b.m.rotation.x=on*.25*Math.cos(gclock*2+b.ph);});
  spots.forEach((s,i)=>s.intensity=(SPORT?.18:.55)+on*.5*(.5+.5*Math.sin(gclock*8+i*2)));}
// ================= Korb =================
let cordNet=null;
const NR=6,NS=20,netGeo=new T3.BufferGeometry();
{const pos=new Float32Array((NR+1)*(NS+1)*3),uv=new Float32Array((NR+1)*(NS+1)*2),idx=[];
  for(let r=0;r<=NR;r++)for(let i=0;i<=NS;i++){const k=r*(NS+1)+i;uv[k*2]=i/NS*7;uv[k*2+1]=1-r/NR*1.6;
    if(r<NR&&i<NS){const a=k,b=k+1,c=k+NS+1,d=k+NS+2;idx.push(a,c,b,b,c,d);}}
  netGeo.setAttribute('position',new T3.BufferAttribute(pos,3));netGeo.setAttribute('uv',new T3.BufferAttribute(uv,2));netGeo.setIndex(idx);}
const RIM_BASE_Y=3.05,RIM_HINGE_Z=.268;
const NET={st:0,stV:0,bu:0,buV:0,ox:0,oxV:0,oz:0,ozV:0,wob:0,rim:0,rimA:0,rimV:0};
function netKick(vx,vz){if(cordNet){cordNet.kick(vx,-vz,.11);return;}NET.stV+=3.2;NET.buV+=4.5;NET.oxV+=vx*.5;NET.ozV-=vz*.5;NET.wob=1;}
function rimHit(impactSpeed){
  NET.rim=1;
  const v=ball.fl?.motion||ball.free;
  // Impulsabhängiges Breakaway-Nachgeben nach unten (monoton proportional zur Aufprallgeschwindigkeit vor dem Abprall)
  let imp;
  if(typeof impactSpeed==='number'&&Number.isFinite(impactSpeed)&&impactSpeed>0){
    imp=clamp(.45+impactSpeed*.28,.55,2.65);
  }else{
    const sp=v?Math.max(Math.abs(v.vy),Math.hypot(v.vx,v.vz)*.5):2.5;
    imp=clamp(.45+sp*.28,.55,2.4);
  }
  NET.rimV=clamp(NET.rimV+imp,-2.5,2.8);
  if(cordNet){
    // Die Richtung des Abprallers bestimmt die Bewegung des Netzes im Replay.
    if(v)cordNet.kick(clamp(v.vx*.12,-.55,.55),clamp(-v.vz*.12,-.4,.4),.15);
    else cordNet.kick(0,0,.15);
    return;
  }NET.oxV+=rand(-1.5,1.5);NET.ozV+=rand(-1,1);NET.stV+=.8;NET.wob=.6;}
function stepRimHinge(dt){
  const N=NET;
  N.rim=Math.max(0,N.rim-dt*2.2);
  if(dt>1e-4&&(Math.abs(N.rimA)>1e-5||Math.abs(N.rimV)>1e-5)){
    // Gedämpfter Stahl-Feder-Dämpfer am Scharnier (120-Hz-Teilschritte, kein Durchdringen der Glasscheibe)
    const n=Math.max(1,Math.ceil(dt*120)),h=dt/n;
    for(let i=0;i<n;i++){
      N.rimV+=(-480*N.rimA-18*N.rimV)*h;
      N.rimA=clamp(N.rimA+N.rimV*h,-.016,.135);
    }
    if(Math.abs(N.rimA)<1e-4&&Math.abs(N.rimV)<1e-3){N.rimA=0;N.rimV=0;}
  }
  if(rimG){
    // Exakte Drehung um den Scharnierbolzen (0, RIM_BASE_Y, -RIM_HINGE_Z): Bolzen bleibt ortsfest, Ring kippt vorn nach unten
    rimG.rotation.set(N.rimA,0,0);
    rimG.position.set(0,RIM_BASE_Y-RIM_HINGE_Z*Math.sin(N.rimA),-RIM_HINGE_Z*(1-Math.cos(N.rimA)));
  }
}
function updNet(dt,t){const N=NET;
  stepRimHinge(dt);
  if(cordNet){cordNet.update(dt);return;}
  if(dt>0){for(const[x,v,k,c]of[['st','stV',140,7],['bu','buV',170,9],['ox','oxV',90,5],['oz','ozV',90,5]]){N[v]+=(-k*N[x]-c*N[v])*dt;N[x]+=N[v]*dt;}
    N.wob=Math.max(0,N.wob-dt*1.2);}
  const p=netGeo.attributes.position.array;let k=0;
  for(let r=0;r<=NR;r++){const f=r/NR,y=-f*.44*(1+N.st*f*.9),rad=lerp(.222,.128,f)*(1+N.bu*.55*Math.sin(Math.PI*f*.9))+.012*Math.sin(f*7+t*3)*f,
      ox=N.ox*f*f*.5,oz=N.oz*f*f*.5;
    for(let i=0;i<=NS;i++){const a=i/NS*Math.PI*2+(r%2)*.0,w=N.wob*.025*f*Math.sin(a*3+t*16);
      p[k++]=Math.cos(a)*(rad+w)+ox;p[k++]=y;p[k++]=Math.sin(a)*(rad+w)+oz;}}
  netGeo.attributes.position.needsUpdate=true;netGeo.computeVertexNormals();}
const netTex=canvasTex(128,128,(g,w)=>{g.clearRect(0,0,w,w);g.strokeStyle=CLUB_LINE;g.lineWidth=7;g.lineCap='round';
  g.beginPath();g.moveTo(0,0);g.lineTo(w,w);g.moveTo(w,0);g.lineTo(0,w);g.moveTo(-w/2,w/2);g.lineTo(w/2,w*1.5);g.moveTo(w/2,-w/2);g.lineTo(w*1.5,w/2);g.moveTo(w/2,w*1.5);g.lineTo(w*1.5,w/2);g.moveTo(-w/2,w/2);g.lineTo(w/2,-w/2);g.stroke();});
netTex.wrapS=netTex.wrapT=T3.RepeatWrapping;
const basketMount=new T3.Group();
let rimG=null,basketPost=null,basketBase=null,farHoop=null;
function rimHeight(){return RIM_BASE_Y+basketMount.position.y;}
// Konstruktiv korrekte Korb-/Brett-Befestigung: feste FIBA-Montageplatte unterhalb der Ringlinie, Federgehäuse mit
// Scharnierbolzen und rückseitiger Stahl-H-Rahmen (Gegenplatte + Diagonalstreben + Eckklammern + Auslegerkragen).
function addHoopHardware(mount,rimMat,steelMat,boltMat){
  const hw=new T3.Group();hw.name='HoopHardware';
  const part=(geo,mat,x,y,z,rx=0,ry=0,rz=0)=>{
    const m=new T3.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.set(rx,ry,rz);m.castShadow=true;hw.add(m);return m;
  };
  const strut=(a,b,w,h,mat)=>{
    const va=new T3.Vector3(...a),vb=new T3.Vector3(...b),dir=vb.clone().sub(va),len=dir.length();
    const m=new T3.Mesh(new T3.BoxGeometry(w,h,len),mat);
    m.position.copy(va).add(vb).multiplyScalar(.5);
    m.quaternion.setFromUnitVectors(new T3.Vector3(0,0,1),dir.normalize());
    m.castShadow=true;hw.add(m);return m;
  };
  // 1. Vordere Montageplatte (FIBA: unterhalb der Ringlinie y=3,05, bündig auf Glasvorderseite z=-0,360, kein Clipping ins Zielfeld)
  part(new T3.BoxGeometry(.156,.122,.012),rimMat,0,RIM_BASE_Y-.056,-.354);
  // 4 sichtbare Montagebolzen (schrauben Platte durchs Glas an die rückseitige Gegenplatte)
  const boltGeo=new T3.CylinderGeometry(.0065,.0065,.012,8);
  for(const sx of[-.054,.054])for(const sy of[-.018,-.084]){
    part(boltGeo,boltMat,sx,RIM_BASE_Y+sy,-.346,Math.PI/2);
  }
  // Breakaway-Federgehäuse (fest an der Platte) + Scharnier-Ohren & Stahlbolzen bei z = -0,268
  part(new T3.BoxGeometry(.126,.070,.082),rimMat,0,RIM_BASE_Y-.040,-.310);
  for(const sx of[-.066,.066])part(new T3.BoxGeometry(.012,.038,.032),rimMat,sx,RIM_BASE_Y-.012,-.276);
  part(new T3.CylinderGeometry(.0075,.0075,.148,10),boltMat,0,RIM_BASE_Y-.006,-RIM_HINGE_Z,0,0,Math.PI/2);

  // 2. Rückseitiger Stahl-H-Rahmen & Kraftableitung hinter dem Glas (z <= -0,390: schließt 10-mm-Luftspalt!)
  // Massive Gegenplatte exakt hinter den Ringbolzen (übernimmt die Ringlast durch die Scheibe)
  part(new T3.BoxGeometry(.21,.18,.024),steelMat,0,RIM_BASE_Y-.048,-.402);
  // Zentrale vertikale Stahl-Wirbelsäule von Ring-Gegenplatte (y=2,95) hoch zum Ausleger-Kopf (y=3,65)
  part(new T3.BoxGeometry(.13,.76,.068),steelMat,0,3.31,-.430);
  // Ausleger-Kopfkragen schließt bündig an Ausleger (z=-0,40) und Wirbelsäule an
  part(new T3.BoxGeometry(.24,.24,.20),steelMat,0,3.55,-.485);
  // Zwei schräge Druck-/Zugstreben vom Ausleger direkt auf die Ring-Gegenplatte (unverkennbarer Lastpfad)
  for(const sx of[-.055,.055])strut([sx,3.01,-.425],[sx*.8,3.53,-.82],.042,.042,steelMat);
  // H-Rahmen hinter der Glasscheibe (oberer/unterer Querträger + linke/rechte Pfosten + 4 Eckklammern)
  part(new T3.BoxGeometry(1.78,.044,.034),steelMat,0,3.92,-.409);
  part(new T3.BoxGeometry(1.78,.044,.034),steelMat,0,2.93,-.409);
  for(const sx of[-.868,.868])part(new T3.BoxGeometry(.044,1.03,.034),steelMat,sx,3.425,-.409);
  // 4 diagonale Spider-Arme vom Auslegerkopf zu den vier Rahmenecken
  for(const sx of[-1,1]){
    strut([sx*.09,3.57,-.54],[sx*.84,3.91,-.415],.038,.038,steelMat);
    strut([sx*.09,3.49,-.54],[sx*.84,2.94,-.415],.038,.038,steelMat);
  }
  // Stabiler Anschlusskragen zwischen Ausleger und Ständer (basketPost bei z = -3,50)
  part(new T3.BoxGeometry(.32,.28,.34),steelMat,0,3.55,-3.50);
  mount.add(bakeParts(hw)); // 23 Teile, sonst 23 Zeichenbefehle (iPhone SE)
  return hw;
}
{const g=basketMount;
  const dark=new T3.MeshStandardMaterial({color:NEU?0x1a2547:0x1d2433,roughness:.5,metalness:.4});
  const pad=new T3.MeshStandardMaterial({color:NEU?0x22366f:'#646e68',roughness:.85});
  const bolt=new T3.MeshStandardMaterial({color:0x323a4a,roughness:.4,metalness:.6});
  const base=new T3.Mesh(new T3.BoxGeometry(1.5,1.1,2.2),pad);base.position.copy(V(0,.55,3.9));base.castShadow=true;scene.add(base);basketBase=base;
  const post=new T3.Mesh(new T3.BoxGeometry(.28,3.4,.28),dark);post.position.copy(V(0,2.6,3.5));post.castShadow=true;scene.add(post);basketPost=post;
  const arm=new T3.Mesh(new T3.BoxGeometry(.2,.2,3.1),dark);arm.position.copy(V(0,3.55,1.95));arm.castShadow=true;g.add(arm);
  const glass=new T3.Mesh(new T3.BoxGeometry(1.8,1.05,.03),new T3.MeshStandardMaterial({color:0xe8f4ff,transparent:true,opacity:.18,depthWrite:false,roughness:.05,metalness:.1}));glass.position.copy(V(0,3.425,.375));g.add(glass);
  const wm=new T3.MeshStandardMaterial({color:0xffffff,roughness:.4}),om=new T3.MeshStandardMaterial({color:0xff5a1a,roughness:.4,emissive:0x331000});
  const bar=(w,h,x,y,m)=>{const b=new T3.Mesh(new T3.BoxGeometry(w,h,.02),m);b.position.copy(V(x,y,.358));g.add(b);};
  bar(1.84,.05,0,3.95,wm);bar(1.84,.05,0,2.9,wm);bar(.05,1.1,-.9,3.425,wm);bar(.05,1.1,.9,3.425,wm);
  bar(.59,.04,0,3.5,om);bar(.59,.04,0,3.07,om);bar(.04,.45,-.295,3.29,om);bar(.04,.45,.295,3.29,om);
  const bp=new T3.Mesh(new T3.BoxGeometry(1.84,.12,.08),pad);bp.position.copy(V(0,2.86,.39));g.add(bp);
  rimG=new T3.Group();rimG.position.set(0,RIM_BASE_Y,0);g.add(rimG);
  const rim=new T3.Mesh(new T3.TorusGeometry(.225,.018,8,32),om);rim.rotation.x=Math.PI/2;rim.castShadow=true;rimG.add(rim);
  addHoopHardware(g,om,dark,bolt);
  const net=new T3.Mesh(netGeo,new T3.MeshStandardMaterial({map:netTex,alphaTest:.45,side:T3.DoubleSide,roughness:.9,emissive:0x333333}));rimG.add(net);
  scene.add(g);updNet(0,0);}
// Zweiter Korb am anderen Ende (Grundlinie z = -26,425), nur zum Ansehen: Spielzüge über das ganze Feld
// (Rebound am anderen Korb, z. B. „Ballgewinn: Lauf los!“) schauen dorthin. Gespiegelte Kopie von Korb,
// Ausleger und Ständer; Ring und Netz bekommen eigene Geometrie, damit sie das Federnetz nicht mitbewegt.
function buildFarHoop(){
  if(farHoop)scene.remove(farHoop);
  const g=new T3.Group();g.name='Ferner Korb';g.rotation.y=Math.PI;g.position.copy(V(0,0,-24.85));
  const mount=basketMount.clone(true),rim=mount.children[basketMount.children.indexOf(rimG)];
  rim.position.set(0,RIM_BASE_Y,0);rim.rotation.set(0,0,0);rim.traverse(o=>{if(o.isMesh)o.geometry=o.geometry.clone();});
  const post=basketPost.clone(),base=basketBase.clone();
  g.add(mount,post,base);g.userData={mount,post};
  farHoop=g;scene.add(g);syncFarHoop();
}
function syncFarHoop(){if(!farHoop)return;const {mount,post}=farHoop.userData;
  mount.position.y=basketMount.position.y;post.scale.y=basketPost.scale.y;post.position.y=basketPost.position.y;}
buildFarHoop();
if(NEU)neuArena(arenaDecor);
