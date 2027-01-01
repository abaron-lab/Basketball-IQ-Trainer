// Kamera, Ablauf einer Runde (startRound bis resolve), Wurfkamera, Feedback mit Frage und Mini-Karte, Ergebnis.
// Teil des Spiels: Alle Dateien in js/ sind normale Skripte (kein Build), Reihenfolge wie in index.html.

// ================= Kamera =================
const cameraChoice=new URLSearchParams(location.search).get('cam');
const stillCam=matchMedia('(prefers-reduced-motion: reduce)').matches||cameraChoice==='still';
let replayAngle=0;
const orbitTest=new URLSearchParams(location.search).has('orbit');
// Optionaler Replay-Versuch am eingefrorenen Entscheidungsbild.
function inspectReplay(){
  const controls=document.createElement('div');
  controls.id='orbitControls';
  controls.innerHTML='<input aria-label="Ansicht drehen" type="range" min="-180" max="180" value="0"><button>Zurück</button><button>Weiter</button>';
  $('bottom').append(controls);
  const [slider,reset,next]=controls.children;
  const start=camPos;
  function rotate(){
    replayAngle=Number(slider.value)*Math.PI/180;
    computeFit();
    if(replayAngle)updCam(0,true);
    else{
      camPos=start;
      cam.position.copy(V(...start.p));cam.lookAt(V(...start.l));
      camDir={...G.sc.dir};
    }
    cam.updateMatrixWorld();posMe();posBubbles(true);drawGuide();
  }
  slider.oninput=rotate;
  reset.onclick=()=>{slider.value=0;rotate();};
  next.onclick=()=>{reset.onclick();resolve(G.sc.ans);};
}
function endInspection(){
  replayAngle=0;
  $('orbitControls')?.remove();
}
// Nur den aktuellen Anlauf aufzeichnen. Die Schrittweite beeinflusst Ausweichwege
// und Ballübergaben. Beim Abspielen bleiben die Simulationsschritte unverändert.
let guide=null,approachSteps=[],outcomeSteps=[];
function playGuide(practice=false){
  hush();
  const {sc,snap,choice,quiz}=guide?.original||G;
  const original={sc,snap,choice,quiz};
  guide={original,practice,index:0,budget:0,paused:false};
  $('feedback').classList.add('hidden');
  $('banner').classList.remove('show');
  $('flash').classList.remove('go');
  $('ptsPop').classList.remove('go');
  G.quiz=null;
  G.sc=sc.chainOf?replayFollow(sc):buildScenario(sc.seed,sc.play,sc.variant);
  G.replay=!practice;
  beginApproach();
  guidePlayback();
  // Den letzten Teil des Anlaufs zeigen. Vorlauf ohne zusätzliche Renderframes.
  const wasMuted=muted;
  try{
    muted=true;
    while(G.phase==='approach'&&G.t<G.sc.T-1.25&&guide.index<approachSteps.length)
      advanceSimulation(...approachSteps[guide.index++]);
  }finally{muted=wasMuted;}
}
function guidePlayback(){
  $('guideSkip').textContent='Überspringen';
  const bar=$('guideBar');
  bar.classList.remove('finished');
  bar.hidden=false;
  $('guideLabel').textContent=guide.practice?'Übung · ohne Punkte':'Zeitlupe';
  $('guidePause').hidden=false;
  $('guidePause').textContent='Pause';
  $('guideRetry').hidden=true;
}
function exitGuide(){
  const original=guide.original;
  guide=null;
  endInspection();endCam();clearBubbles();tape(false);quietCourt(.7);
  Object.assign(G,original,{phase:'feedback',replay:false,timers:[],ts:1,slowT:0,stopElapsed:null});
  $('guideBar').hidden=true;
  $('flash').classList.remove('go');
  opponentMark.visible=false;
  markFollow=null;
  $('vig').classList.remove('on');
  $('prompt').classList.remove('on');
  $('timer').classList.remove('on');
  setControls(false);
  $('feedback').classList.remove('hidden');
  // Nach der Zeitlupe direkt zur Lösung. Die Kartenfrage sperrt sonst „Weiter“ erneut.
  if(G.quiz)quizReveal();
}
function guideQuestion(){
  const sc=G.sc,helper=role(sc.helper);
  const target=sc.ans.startsWith('pass:')&&role(sc.ans.slice(5));
  const question=target&&helper&&GUARD[target.role]===helper?
    'Wen lässt die '+helper.num+' gerade frei?':sc.def?'Wo musst du jetzt hin?':
    target?'Wer ist jetzt frei?':'Was machst du jetzt?';
  $('guidePause').hidden=true;
  $('guideLabel').textContent=question;
  inspectReplay();
  const next=$('orbitControls').lastElementChild;
  next.textContent='Auflösen';
  const play=next.onclick;
  next.onclick=()=>{
    guide.revealed=true;
    $('guideLabel').textContent=choiceName(sc.ans);
    $('guideRetry').hidden=false;
    if(sc.spots||target)makeBubbles();
    drawGuide();
    next.textContent='Vormachen';
    next.onclick=play;
  };
}
function drawGuide(){
  if(!guide?.revealed||G.phase!=='decide')return;
  const sc=G.sc,helper=role(sc.helper);
  if(!sc.ans.startsWith('pass:'))return;
  const target=role(sc.ans.slice(5));
  const project=p=>{
    const v=V(p.x,1.1,p.z).project(cam);
    return [(1+v.x)*W/2,(1-v.y)*H/2];
  };
  const [x,y]=project(ball.owner||Hd),[tx,ty]=project(target);
  const ring=(x,y,color)=>`<circle cx="${x}" cy="${y}" r="22" stroke="${color}" fill="none"/>`;
  $('guidePath')?.remove();
  tagsEl.insertAdjacentHTML('afterbegin',`<svg id="guidePath" width="100%" height="100%" stroke-width="4" aria-hidden="true">
    <line x1="${x}" y1="${y}" x2="${tx}" y2="${ty}" stroke="#71ffbc" stroke-dasharray="9 6"/>
    ${ring(tx,ty,'#71ffbc')}${helper?ring(...project(helper),'#ffbd40'):''}</svg>`);
  markHint('pass:'+target.role);
}
const CP={h:4,back:6,look:6,lookY:.9,side:.9};
// Kamera im Hochformat (t = 1 in computeFit()): tiefer als früher (6,2 m plus Anhebung), näher an der Sicht des Spielers
const CAM_HI=NEU?{h:3.1,back:4.3}:{h:4.2,back:7};
// Anhebung im Hochformat, solange die Szene weniger als CAM_FILL der Höhe füllt (computeFit)
const CAM_LIFT=NEU?1:1.8,CAM_FILL=.5;
let camDir={x:0,z:1},camPos=null,fit={f:600,px:0,py:0};
function camPose(hx,hz,dx,dz){
  const angle=replayAngle+(cameraChoice==='broadcast'?1.05:0);
  if(angle){
    const c=Math.cos(angle),s=Math.sin(angle);
    [dx,dz]=[dx*c+dz*s,dz*c-dx*s];
  }
  const cs=G.sc?.camSide||1,rx=dz*cs,rz=-dx*cs;
  hz=Math.min(hz,-5.2);
  const featured=G.sc?.featured;
  // Beim Kick-out knapp neben der Schulter bleiben, damit die Hilfe nicht hinter der Spielfigur verschwindet.
  const side=featured?CP.side+.4:CP.side;
  const height=featured?CP.h-.35:CP.h;
  // Nie hinter Wänden oder in Tribünen: Beide Hallen haben ihre Seiten bei |x| = 10,4, die Stirnseite hinter
  // dem Korb bei z ≈ 5,2. Liegt die Kamera außerhalb von CAM_BOX, rückt sie auf der Linie zum Spieler heran und
  // geht dafür etwas höher (bis CAM_BOX.y), damit der Überblick bleibt (z. B. Ecke: Blick quer über das Feld).
  const ox=-dx*CP.back+rx*side,oz=-dz*CP.back+rz*side,k=camInside(hx,hz,ox,oz);
  const pose={pos:[hx+ox*k,Math.min(Math.max(height,Math.min(height+(1-k)*CP.back*.55,CAM_BOX.y)),camTop()),hz+oz*k],
    look:[hx+dx*CP.look+rx*side*.4,CP.lookY,hz+dz*CP.look+rz*side*.4]};
  // Hochformat bei breiter Aufstellung (Kick-out, Einwurf): Von hinten bestimmt die Breite des Feldes die Größe,
  // alle Spieler waren nur gut 40 px hoch. Schräg von der Seite (camHi, feste Weltposition je Spielzug, unabhängig
  // von der Lösung) liegen sie mehr hintereinander als nebeneinander und werden größer. CP.hi blendet nach Seitenverhältnis über.
  const hi=G.sc?.camHi,u=hi&&!angle&&(!cameraChoice||cameraChoice==='coach'||cameraChoice==='still')?CP.hi||0:0;
  // Die Anhebung aus computeFit (CP.h über CP.h0) gilt auch hier, höchstens bis CAM_BOX.y bzw. camTop().
  // Ohne camFix läuft die schräge Kamera mit dir mit (gleicher Winkel, gleicher Abstand); im Entscheidungsmoment steht
  // sie genau auf den Werten aus camHi. Sonst wärst du bei langen Anläufen (Schnellangriff) hinter der Kamera.
  const sc=G.sc,ride=u>0&&!sc.camFix,mz=ride?hz-Math.min(sc.he.z,-5.2):0;
  // An der hinteren Hallenwand kommt die Kamera nicht weiter zurück: dafür seitlich zu dir rücken, sonst stehst du am Rand
  const wall=u>0?Math.max(0,CAM_BOX.zMin-hi.z-mz):0,mx=ride?hx-sc.he.x+wall*.6*Math.sign(hx-hi.x):0;
  if(u>0){const P=[clamp(hi.x+mx,-CAM_BOX.x,CAM_BOX.x),Math.min(hi.y+Math.max(0,CP.h-(CP.h0??CP.h)),hi.top||CAM_BOX.y,camTop()),clamp(hi.z+mz,CAM_BOX.zMin,CAM_BOX.zMax)],L=[hi.lx+mx,CP.lookY,hi.lz+mz];
    for(let i=0;i<3;i++){pose.pos[i]=lerp(pose.pos[i],P[i],u);pose.look[i]=lerp(pose.look[i],L[i],u);}}
  return pose;
}
const CAM_BOX={x:9.6,zMin:-27.8,zMax:5,y:6.4}; // y: höchstens so hoch beim Heranrücken, das Dach der Vereinshalle liegt bei 7,6 m
// Höchste Kamera: In der Vereinshalle hängen die Leimholzbinder bis 6,74 m herunter, darüber liegt das Dach.
// Ohne Grenze stieg die Kamera im Hochformat (computeFit hebt sie um bis zu 4 m an) in die Decke.
// Die Arena hat keine geschlossene Decke über dem Feld.
const CAM_TOP_CLUB=6.4;
function camTop(){return clubHallVisible?CAM_TOP_CLUB:Infinity;}
// Größter Anteil k (0–1) des Versatzes (ox, oz) ab (hx, hz), bei dem die Kamera noch in CAM_BOX steht.
function camInside(hx,hz,ox,oz){let k=1;
  if(ox)k=Math.min(k,((ox>0?CAM_BOX.x:-CAM_BOX.x)-hx)/ox);
  if(oz)k=Math.min(k,((oz>0?CAM_BOX.zMax:CAM_BOX.zMin)-hz)/oz);
  return clamp(k,0,1);}
const tmpCam=new T3.PerspectiveCamera(50,1,.1,200);
// Hallendach über den Tribünen (Oberkante 7 m, z = 15,3): höchstens so viel der sichtbaren Höhe.
const ROOF={max:.17,sit:.1,lift:1.8},ROOF_HI={max:.27,sit:.06,lift:2,top:5.4,last:-.1};
const roofV=new T3.Vector3();
// Anteil der Höhe über der Tribünenkante in Blickrichtung, für tmpCam mit Maßstab f und Bildmitte py
function roofShare(f,py){
  tmpCam.getWorldDirection(roofV);const n=Math.hypot(roofV.x,roofV.z)||1,dx=roofV.x/n,dz=roofV.z/n,p=tmpCam.position;
  const d=Math.min(dz<-.05?(-15.3-p.z)/dz:99,Math.abs(dx)>.05?(Math.sign(dx)*20.6-p.x)/dx:99);
  roofV.set(p.x+dx*d,7,p.z+dz*d).applyMatrix4(tmpCam.matrixWorldInverse);
  return(py-f*roofV.y/-roofV.z)/VH;}
function computeFit(){
  W=innerWidth;H=cv.clientHeight||innerHeight;VH=Math.min(H,innerHeight||H);fitPR();renderer.setSize(W,H,false);fxSize();
  // Unterkante aus der sichtbaren Höhe (VH), nicht aus dem Canvas: In Safari ist der Canvas um die Leisten höher,
  // #bottom sitzt aber am unteren Rand des sichtbaren Bereichs (früher lagen DU und Zone unter den Tasten).
  // buildButtons() hat Tasten und Fragetext dieser Runde schon gesetzt. Die Taste „Stehen bleiben“ (Abwehr) kommt
  // erst im Entscheidungsmoment dazu: Platz dafür vorab freihalten, wenn eine Position auf dem eigenen Platz liegt.
  const ctrl=$('bottom'),hp=G.sc?.spots&&Hd?.path?.[Hd.path.length-1];
  const needStand=(hp&&G.sc.spots.some(sp=>Math.hypot(sp.x-hp[1],sp.z-hp[2])<.3))||(G.sc&&isStayShot(G.sc));
  // Mit Ball kommt die Wurf-Taste unten in der Mitte dazu (makeOffenseTargets), ebenfalls erst im Entscheidungsmoment.
  // Auch in der Wiederholung, wenn sie dort fehlt: So zeigt die Zeitlupe denselben Ausschnitt wie beim Spielen.
  const needShoot=G.sc&&hasBallControls(G.sc);
  // Immer gleich viel Platz, egal ob die Tasten gerade schon da sind: Sonst verschiebt sich das Bild (z. B. beim Drehen des Handys).
  const stand=needShoot?(VH<=500&&W>VH?52:62):needStand?52:0;
  const own=ctrl.offsetHeight-(standOptions.childElementCount?standOptions.offsetHeight+6:0);
  const ch=ctrl.classList.contains('hidden')?48:Math.max(own,26)+stand;
  const top=56+(G.sc&&passers().length?12:0),bot=VH-ch-10,left=6,right=W-6,rw=right-left,rh=Math.max(120,bot-top);
  const t=clamp((rh/rw-.55)/1.1,0,1);
  CP.h=lerp(2.6,CAM_HI.h,t);CP.back=lerp(4.8,CAM_HI.back,t);CP.look=lerp(7,4,t);CP.side=lerp(.85,.6,t);CP.hi=smooth(clamp((t-.15)/.35,0,1));
  const sc=G.sc;if(!sc)return;
  // Ohne feste Kamera im Querformat (camFix) gibt es keinen Zwischenstand, die normale Kamera läuft dort mit dir mit
  if(!sc.camFix)CP.hi=t>.4?1:0;
  // Beim Kick-out die Hilfe im Hochformat seitlich vom Ballführer zeigen.
  // Der Blickwinkel bleibt bei freier Bahn und bei Hilfe von beiden Seiten gleich.
  if(sc.play==='dkick'&&!stillCam&&!replayAngle&&(!cameraChoice||cameraChoice==='coach')){
    CP.side=lerp(CP.side,3.2,t);
  }
  // Die drei Spieler auf der Korbachse beim zweiten Durchbruch trennen.
  if(sc.driveRead&&!stillCam&&!replayAngle&&(!cameraChoice||cameraChoice==='coach')){
    CP.side=3.6;
    CP.h=Math.max(CP.h,5.1);
  }
  if(cameraChoice==='player')Object.assign(CP,{h:2.22,back:3.3,side:.72});
  if(cameraChoice==='broadcast'||replayAngle)Object.assign(CP,{h:5.2,back:9});
  // Genug Tiefe für Nachläufer lassen, auch auf schmalen Bildschirmen.
  if(sc.rear>1.2){
    CP.back=Math.max(CP.back,sc.rear+4.8);
    CP.h=Math.max(CP.h,Math.min(5.6,3+sc.rear*.4));
  }
  // Schräge Kamera (camHi): Der vorderste Spieler steht groß am Rand, deshalb dort den normalen seitlichen Rand behalten.
  CP.h0=CP.h;
  const v=new T3.Vector3(),zw=sc.rear>1.2||(sc.camHi&&CP.hi>.5)?1:lerp(1,1/.96,t);
  const measure=()=>{
    const pose=camPose(sc.he.x,sc.he.z,sc.dir.x,sc.dir.z);
    tmpCam.position.copy(V(...pose.pos));tmpCam.lookAt(V(...pose.look));tmpCam.updateMatrixWorld();
    let mnx=1e9,mxx=-1e9,mny=1e9,mxy=-1e9;
    sc.fitPts.forEach(p=>{v.copy(V(p[0],p[1],p[2])).applyMatrix4(tmpCam.matrixWorldInverse);const d=-v.z;if(d<1)return;const nx=v.x/d,ny=v.y/d;mnx=Math.min(mnx,nx);mxx=Math.max(mxx,nx);mny=Math.min(mny,ny);mxy=Math.max(mxy,ny);});
    // Hochformat: Die Breite bestimmt die Größe, darüber bleibt viel Hallendecke. Deshalb dort ohne seitlichen Rand
    // (zw bis 1/0,93): Die äußeren Spieler stehen knapp am Bildrand, ihre Körpermitte bleibt im Bild.
    const f=Math.min(rw*zw/(mxx-mnx),rh/(mxy-mny),H*1.5/.93)*.93;
    return{mnx,mxx,mny,mxy,f,fill:f*(mxy-mny)/rh};};
  let m=measure();
  // Hochformat: Früher hob computeFit() die Kamera hier um bis zu 4 m an (#93). Das wirkte wie eine Draufsicht
  // und reichte in der Vereinshalle in die Decke. Bestimmt die Breite die Größe, stehen alle Spieler sonst in einem
  // schmalen Streifen (Kick-out: 8 % der Höhe) unter viel Hallendecke, und wer vor dir steht, verdeckt sich mit dir.
  // Deshalb nur so weit anheben, bis die Szene gut die Hälfte der Höhe füllt (höchstens CAM_LIFT, unter camTop()).
  if(t>.25&&!replayAngle&&cameraChoice!=='player'&&cameraChoice!=='broadcast'){
    const h0=CP.h,top=Math.min(h0+CAM_LIFT*t,camTop()-.1);
    for(let h=h0+.3;m.fill<CAM_FILL&&h<=top+.001;h+=.3){CP.h=h;const n=measure();if(n.fill<m.fill+.002){CP.h=h-.3;break;}m=n;}
  }
  // Rest der Höhe, der nach dem Einpassen frei bleibt: Der Anteil sagt, wie weit die Szene nach unten rückt.
  let sit=(sc.featured||sc.driveRead)?.06:NEU?lerp(.42,.22,t):.42;
  const place=()=>{const s=rh-m.f*(m.mxy-m.mny);return top+rh/2+m.f*(m.mny+m.mxy)/2+(s>0?s*sit:0);};
  // Neuer Look: Breite Aufstellungen (Einwurf, Durchbruch vom Flügel) ließen über den Tribünen ein Drittel
  // Hallendach frei. Erst die Szene höher setzen, dann die Kamera etwas anheben (höchstens ROOF.lift), bis es passt.
  // Hochformat (ROOF_HI): Dort war es im Mittel ein gutes Drittel, bei „Drehen am Brett“ mehr als die Hälfte. Die Kamera geht
  // höchstens auf ROOF_HI.top (keine Draufsicht); reicht das nicht, rückt die Szene noch etwas höher (bis ROOF_HI.last).
  if(NEU&&!replayAngle&&cameraChoice!=='player'&&cameraChoice!=='broadcast'){
    const hi=t>=.25,lim=hi?ROOF_HI:ROOF,cap=Math.min(CP.h+(hi&&sc.roofLift||lim.lift),lim.top||9,camTop()-.1),much=()=>roofShare(m.f,place())>lim.max;
    while(sit>lim.sit&&much())sit=Math.max(lim.sit,sit-.04);
    while(CP.h+.2<=cap&&m.fill<.8&&much()){CP.h+=.2;m=measure();}
    if(hi)while(sit>lim.last&&much())sit=Math.max(lim.last,sit-.04);
  }
  const{mnx,mxx,f}=m;
  const px=left+rw/2-f*(mnx+mxx)/2,py=place();
  // Während der Wurfkamera nicht die Spielkamera-Optik setzen (perfAdapt ruft computeFit mitten im Wurf auf);
  // endCam() kommt immer zusammen mit computeFit(), das sie danach wieder anlegt.
  fit={f,px,py,k:1};
  fit.ap=approachPlan(sc,camPose(sc.he.x,sc.he.z,sc.dir.x,sc.dir.z),f,px,py,{left,right,top:56,bot});
  if(!camMode)applyFit();
}
// Anlauf mit schräger Hochformat-Kamera (camHi): Die Kamera steht fest und ist auf das Entscheidungsbild ausgerichtet.
// Du startest aber oft außerhalb davon (Flügel, Mitte hinter der Kamera), dein Verteidiger ebenso. Deshalb schaut die
// Kamera am Anfang des Anlaufs zu dir hin (Drehung um die eigene Achse, falls nötig etwas weiter) und dreht dann in
// einer weichen Bewegung zurück. Ab tb ist sie genau so ausgerichtet wie bisher, das Entscheidungsbild bleibt gleich.
// Geplant wird aus den Wegen von dir und deinem Verteidiger, nicht aus dem Helfer: Die Kamera verrät die Lösung nicht.
function approachPlan(sc,pose,f,px,py,box){
  if(!sc.camHi||!sc.camFix||!(CP.hi>0)||replayAngle||(cameraChoice&&cameraChoice!=='coach'&&cameraChoice!=='still'))return null;
  const who=[role('H'),role('dH')].filter(p=>p&&p.path);if(!who.length)return null;
  const T=sc.T,C=[pose.pos[0],pose.pos[1],-pose.pos[2]],L0=[pose.look[0]-pose.pos[0],pose.look[1]-pose.pos[1],-pose.look[2]+pose.pos[2]];
  const basis=th=>{const c=Math.cos(th),s=Math.sin(th),fx=L0[0]*c+L0[2]*s,fz=L0[2]*c-L0[0]*s,fy=L0[1],n=Math.hypot(fx,fy,fz);
    const F=[fx/n,fy/n,fz/n],rn=Math.hypot(F[2],F[0]),R=[-F[2]/rn,0,F[0]/rn],U=[R[1]*F[2]-R[2]*F[1],R[2]*F[0]-R[0]*F[2],R[0]*F[1]-R[1]*F[0]];return{F,R,U};};
  let base,baseTh=NaN; // zuletzt benutzte Blickrichtung
  // Abtastung: Fuß und Kopf je Spieler, alle 0,05 s
  const mates=players.filter(p=>p.team===HTEAM&&p.role!=='H'&&p.path);
  const S=[];for(let t=0;t<=T+1e-6;t+=.05)S.push({t,p:who.map(p=>{const[x,z]=evalPath(p.path,t,p.lin);return[[x,0,-z],[x,1.85,-z]];}),
    q:mates.map(p=>{const[x,z]=evalPath(p.path,t,p.lin);return[x,.9,-z];})});
  // Überschreitung des sichtbaren Bereichs in px (0 = ganz im Bild) bei Drehung th und Zoom k
  const over=(s,th,k,own)=>{const{F,R,U}=th===baseTh?base:(baseTh=th,base=basis(th));let o=0;
    for(const[a,b]of s.p){const q=[a,b].map(P=>{const d=[P[0]-C[0],P[1]-C[1],P[2]-C[2]],z=d[0]*F[0]+d[1]*F[1]+d[2]*F[2];
        return z<.5?null:[px+f*k*(d[0]*R[0]+d[1]*R[1]+d[2]*R[2])/z,py-f*k*(d[0]*U[0]+d[1]*U[1]+d[2]*U[2])/z];});
      if(!q[0]||!q[1]){o+=1e4;continue;}
      const hw=(q[0][1]-q[1][1])*.2+4;
      // du und dein Verteidiger zählen 20-fach: Fehlt Platz für alle, bleiben zuerst diese beiden ganz im Bild
      o+=20*(Math.max(0,box.left-(q[0][0]-hw))+Math.max(0,q[0][0]+hw-box.right)+Math.max(0,box.top-q[1][1])+Math.max(0,q[0][1]-box.bot));}
    // Mitspieler: mindestens die Körpermitte im Bild (own: nur du und dein Verteidiger)
    if(!own)for(const P of s.q){const d=[P[0]-C[0],P[1]-C[1],P[2]-C[2]],z=d[0]*F[0]+d[1]*F[1]+d[2]*F[2];if(z<.5){o+=1e4;continue;}
      const x=px+f*k*(d[0]*R[0]+d[1]*R[1]+d[2]*R[2])/z,y=py-f*k*(d[0]*U[0]+d[1]*U[1]+d[2]*U[2])/z;
      o+=Math.max(0,box.left-x)+Math.max(0,x-box.right)+Math.max(0,box.top-y)+Math.max(0,y-box.bot);}
    return o;};
  // Nur wenn du oder dein Verteidiger im Entscheidungsbild-Ausschnitt fehlen, gibt es eine Führung. Die Wege der
  // Mitspieler hängen bei manchen Spielzügen (Einwurf) von der Lösung ab, deshalb entscheiden sie nicht darüber.
  if(!S.some(s=>over(s,0,1,true)>.5))return null;
  // Ab wann reicht das Entscheidungsbild für alle? Bis dahin braucht der Anlauf die Führung.
  let tf=-1;S.forEach(s=>{if(over(s,0,1)>.5)tf=s.t;});if(tf<0)return null;
  // Anfangsbild: kleinste Drehung (und notfalls Zoom), in der beide bis tf ganz zu sehen sind
  const early=S.filter(s=>s.t<=tf+1e-6);let best=null,bad=early[0]; // bad = Zeitpunkt, an dem der letzte Winkel scheiterte: meist scheitert dort auch der nächste
  for(const k of [1,.95,.9,.85,.8,.75,.7])for(let a=0;a<=70;a++)for(const sg of a?[1,-1]:[1]){const th=sg*a*Math.PI/180,c=a+(1-k)*100;
    if(best&&c>=best.c||over(bad,th,k)>.5)continue;let o=0;for(const s of early){o+=over(s,th,k);if(o>.5){bad=s;break;}}if(o<=.5)best={th,k,c};}
  // Kein Platz für alle (z. B. Tablet hochkant): kleinste Überschreitung, du und dein Verteidiger zuerst
  if(!best){let m=1e9;for(const k of [1,.9,.8,.7])for(let a=-70;a<=70;a++){const th=a*Math.PI/180;let o=0;for(const s of early){o+=over(s,th,k);if(o>=m)break;}o+=Math.abs(a)*.01;if(o<m){m=o;best={th,k};}}}
  // Weicher Übergang von ta bis tb: möglichst lang, vor der Entscheidung mindestens 0,35 s Ruhe
  const tbMax=Math.max(tf,T-.35),plan=(ta,tb)=>({th:best.th,k:best.k,ta,tb});
  // Vor und nach dem Übergang (w = 0 oder 1) kommen immer dieselben Werte heraus, die braucht es nur einmal. Wer schon schlechter
  // ist als der beste Plan, wird nicht zu Ende gerechnet. Sonst dauerte die Suche auf dem Handy über 0,1 s, das hakte beim Rundenstart.
  const ends=[0,1].map(w=>S.map(s=>over(s,best.th*(1-w),lerp(best.k,1,w))));
  const pre=[0],post=Array(S.length+1).fill(0); // Summen vom Anfang bzw. bis zum Ende: So viel kostet ein Plan mindestens
  for(let i=0;i<S.length;i++)pre.push(pre[i]+ends[0][i]);for(let i=S.length-1;i>=0;i--)post[i]=post[i+1]+ends[1][i];
  const cost=(pl,max)=>{let a=0,b=S.length;while(a<S.length&&S[a].t<=pl.ta)a++;while(b>0&&S[b-1].t>=pl.tb)b--;if(pre[a]+post[b]>max+1e-3)return Infinity;
    let x=0;for(let i=0;i<S.length;i++){const w=approachW(pl,S[i].t);x+=w===0||w===1?ends[w][i]:over(S[i],best.th*(1-w),lerp(best.k,1,w));if(x>max)return Infinity;}return x;};
  let pick=null,pc=1e9;
  for(let tb=tbMax;tb>=Math.min(tf,tbMax)-1e-6;tb-=.05)for(let ta=0;ta<=tb-.3+1e-6;ta+=.05){if(pc<=.5&&tb-ta<=pick.tb-pick.ta+1e-6)break; // passt schon einer, zählt nur noch ein längerer
    const pl=plan(ta,tb),c=cost(pl,Math.max(.5,pc));
    // ohne Überschreitung: der längste Übergang; sonst der mit der kleinsten Überschreitung
    if(c<=.5?(pc>.5||tb-ta>pick.tb-pick.ta+1e-6):c<pc-1e-6){pick=pl;pc=c;}}
  return pick&&Object.assign(pick,{tf,over:+pc.toFixed(1)});
}
function approachW(ap,t){return smooth(clamp((t-ap.ta)/Math.max(.01,ap.tb-ap.ta),0,1));}
function applyFit(){const{px,py}=fit,f=fit.f*(fit.k||1);const Fw=2*Math.max(px,W-px),Fh=2*Math.max(py,H-py);
  cam.aspect=Fw/Fh;cam.fov=2*Math.atan(Fh/2/f)*180/Math.PI;cam.setViewOffset(Fw,Fh,Fw/2-px,Fh/2-py,W,H);cam.updateProjectionMatrix();}
// Ausschnitt so wählen, dass alle Punkte [x,y,z] ins Bild passen: Blick auf ihre Mitte, Öffnung nach dem äußersten Punkt.
const _sf=new T3.Vector3(),_rcE=new T3.Vector3(),_rcL=new T3.Vector3(),_rcF=new T3.Vector3(),_rcR=new T3.Vector3(),_rcU=new T3.Vector3(),_rcD=new T3.Vector3(),_rcUp=new T3.Vector3(0,1,0);
function shotFrame(m,pos,pts,dt){
  const at=V(...pos),yaw=[],pitch=[];
  const c=V((pts[0][0]+pts[2][0])/2,1.5,(pts[0][2]+pts[2][2])/2).sub(at),y0=Math.atan2(c.x,c.z);
  for(const p of pts){_sf.copy(V(...p)).sub(at);const a=Math.atan2(_sf.x,_sf.z)-y0;yaw.push(Math.atan2(Math.sin(a),Math.cos(a)));pitch.push(Math.atan2(_sf.y,Math.hypot(_sf.x,_sf.z)));}
  const mid=a=>(Math.min(...a)+Math.max(...a))/2,half=a=>(Math.max(...a)-Math.min(...a))/2,asp=W/H;
  const want=[y0+mid(yaw),mid(pitch),clamp(Math.max(half(pitch)+.09,Math.atan(Math.tan(half(yaw)+.1)/asp)),.36,.7)];
  if(m.snap||!m.aim){m.aim=want;m.snap=false;}
  else{const k=1-Math.exp(-dt*(m.track?14:9));want[0]=m.aim[0]+Math.atan2(Math.sin(want[0]-m.aim[0]),Math.cos(want[0]-m.aim[0]));
    const maxF=27*Math.PI/360*Math.max(dt,0),nf=lerp(m.aim[2],want[2],k);
    m.aim=[lerp(m.aim[0],want[0],k),lerp(m.aim[1],want[1],k),m.aim[2]+clamp(nf-m.aim[2],-maxF,maxF)];}
  const[y,p,f]=m.aim;
  cam.clearViewOffset();cam.aspect=asp;cam.fov=f*360/Math.PI;cam.updateProjectionMatrix();
  camPos={p:pos.slice(),l:[pos[0]+Math.sin(y)*Math.cos(p),pos[1]+Math.sin(p),pos[2]-Math.cos(y)*Math.cos(p)]};
  cam.position.copy(at);cam.lookAt(V(...camPos.l));
}
function updCam(dt,snap){
  if(!Hd||!G.sc)return;const sc=G.sc,cf=sc.camFix;
  // Feste Kamera mit Blick zurück (runCam): Läuft der eigene Spieler darunter durch, Schnitt auf eine Kamera hinter ihm.
  if(sc.runCam&&!camMode&&!stillCam&&G.phase==='outcome'&&G.choice===sc.ans&&sc.ans==='drive'&&Hd.z>-15)camMode={run:true,t:0,snap:true};
  if(camMode?.run&&(G.phase==='outcome'||G.phase==='feedback')){
    const m=camMode,p=[Hd.x*.72,3.2,Hd.z-5.4],l=[Hd.x*.62,1.35,Hd.z+3],k=m.snap?1:1-Math.exp(-dt*9);
    if(m.snap){m.snap=false;camPos={p,l};cam.clearViewOffset();cam.aspect=W/H;cam.fov=W<H?62:46;cam.updateProjectionMatrix();}
    for(let i=0;i<3;i++){camPos.p[i]=lerp(camPos.p[i],p[i],k);camPos.l[i]=lerp(camPos.l[i],l[i],k);}
    cam.position.copy(V(...camPos.p));cam.lookAt(V(...camPos.l));return;}
  if(camMode&&(G.phase==='outcome'||G.phase==='feedback')){const m=camMode;m.t+=dt;
    // Erst nach dem Treffer und der Landung vom Korb zum Werfer schneiden.
    // Ein Schwenk quer über das Halbfeld wäre im kurzen Jubel zu schnell.
    if(m.celebration&&!m.snap)return;
    if(m.celebration||(shooter?.act?.gesture&&shooter.act.t>=shooter.act.dl&&
        shooter.rig.A?.[shooter.act.gesture]&&!replayAngle&&!guide)){
      const S=shooter,range=3.15;
      // Leicht seitlich, damit Korbstütze und fallender Ball die Hände freilassen.
      // Steht dort ein Spieler im Bild (Close-out), die freiere Seite nehmen.
      const side=S.x>0?-.56:.56,near=o=>{let n=0;const ux=Math.sin(S.ang+o),uz=-Math.cos(S.ang+o);
        for(const q of players)if(q!==S){const x=q.x-S.x,z=q.z-S.z,along=x*ux+z*uz;if(along>.35&&along<range+.4)n+=Math.max(0,1.05-Math.abs(x*uz-z*ux));}return n;};
      const a=S.ang+[side,-side,side*1.9,-side*1.9].reduce((b,o)=>near(o)<near(b)-.05?o:b);
      const pos=[S.x+range*Math.sin(a),1.65,S.z-range*Math.cos(a)];
      camPos={p:pos,l:[S.x,1.37,S.z]};
      m.celebration=true;m.snap=false;
      cam.clearViewOffset();cam.aspect=W/H;
      cam.fov=2*Math.atan(Math.max(1.03,.90/cam.aspect)/range)*180/Math.PI;
      cam.updateProjectionMatrix();cam.position.copy(V(...pos));cam.lookAt(V(...camPos.l));
      return;
    }
    // Hochformat, Abwurf bzw. Korbleger: Werfer, Ball und Korb zusammen im Bild
    const sh=ball.fl?.shot?ball.fl:null;
    if(m.rel){
      if(sh?sh.t/sh.d<REL_CUT&&!sh.motion?.hits:ball.owner===m.rel.S)return shotFrame(m,m.rel.pos,[[m.rel.S.x,.25,m.rel.S.z],[m.rel.S.x,2.3,m.rel.S.z],[0,rimHeight()+.5,0],[ball.x,ball.y+.3,ball.z]],dt);
      m.rel=null;m.snap=true;m.t=0;}
    if(m.lay){const S=m.lay.S;return shotFrame(m,m.lay.pos,[[S.x,.02,S.z],[S.x,(S.jy||0)+2.05,S.z],[0,rimHeight()+.42,0],[ball.x,ball.y+.34,ball.z]],dt);}
    // Hochformat am Ring: Ring und Ball bleiben zusammen im Bild. Springt der Ball ab, richtet sich die Kamera
    // hinter der Ring-Ball-Tiefenlinie aus und zieht weich zurück, damit breite Rebounds im Hochformat-Frustum bleiben.
    if(m.track){
      m.missed=m.missed||(sh?.motion?.hits>0||ball.free?.flight?.make===false);
      const miss=m.missed,sep=Math.hypot(ball.x,ball.z),R=rimHeight();
      const kr=m.snap?1:1-Math.exp(-dt*9);
      const p0=Math.hypot(m.pos[0],m.pos[2])||1,px0=m.pos[0]/p0,pz0=m.pos[2]/p0;
      let tx=m.pos[0],tz=m.pos[2],ty=m.pos[1];
      if(miss&&sep>.25){
        // Seite der Ring-Ball-Linie einmal einrasten (bei Feld-Rebounds hinter den Ball mit Blick durch den Ball zum Ring)
        if(!m.missSgn&&sep>.4)m.missSgn=ball.z<-.5?-1:((-ball.x*px0-ball.z*pz0)>=0?1:-1);
        const sgn=m.missSgn||(ball.z<-.5?-1:((-ball.x*px0-ball.z*pz0)>=0?1:-1));
        let ux=sgn*(-ball.x/sep),uz=Math.min(-.18,sgn*(-ball.z/sep));
        const un=Math.hypot(ux,uz)||1;ux/=un;uz/=un;
        const wAlign=lerp(.6,.92,clamp((sep-1.5)/3.5,0,1));
        let dx=lerp(px0,ux,wAlign),dz=Math.min(-.22,lerp(pz0,uz,wAlign));
        const dn=Math.hypot(dx,dz)||1;dx/=dn;dz/=dn;
        const D=clamp(3.1+sep*1.55,3.1,13.5);
        tx=dx*D;tz=Math.min(-.6,dz*D);ty=Math.min(m.pos[1]+(D-p0)*.18,camTop());
      }
      m.tx=m.snap||m.tx===undefined?tx:lerp(m.tx,tx,kr);
      m.ty=m.snap||m.ty===undefined?ty:lerp(m.ty,ty,kr);
      m.tz=m.snap||m.tz===undefined?tz:lerp(m.tz,tz,kr);
      const [x,z]=inHall(m.tx,Math.min(-.6,m.tz));
      // Nach dem Treffer nicht bis zum Boden mitgehen, Netz und Ring bleiben groß
      return shotFrame(m,[x,Math.min(m.ty,camTop()),z],[[0,R-.6,0],[0,R+.55,0],[.25,R,.25],[-.25,R,-.25],[ball.x,miss?ball.y:Math.max(ball.y,R-.9),ball.z]],dt);}
    // Querformat: Ring und aktiver Ball bleiben gemeinsam im Bild (dynamischer Blick + gedämpfte FOV 46°–58°)
    const L=m.look,R=rimHeight(),released=!!sh||!!ball.free,sep=Math.hypot(ball.x,ball.z);
    const push=.10*smooth(clamp(m.t/2.4,0,1))*(1-clamp((sep-3)/5,0,1));
    const wantPb=released&&sep>5.5?clamp((sep-5.5)*.45,0,4.5):ball.free&&sep>2.2?clamp((sep-2.2)*.55,0,3.2):0;
    m.pb=m.snap?wantPb:lerp(m.pb||0,wantPb,1-Math.exp(-dt*5));
    const pm=Math.hypot(m.pos[0],m.pos[2])||1;
    const [px,pz]=inHall(m.pos[0]*(1-push)+m.pos[0]/pm*m.pb*.55,Math.min(-.6,m.pos[2]*(1-push)-m.pb*.85));
    const pos=[px,Math.min(m.pos[1]+m.pb*.08,camTop()),pz];
    const bx=released?lerp(L[0],0,.55):L[0],bz=released?lerp(L[2],0,.55):L[2];
    const wb=released?(sh?.42:.45):.22;
    let tx=lerp(bx,ball.x,wb),tz=lerp(bz,ball.z,wb);
    const td=Math.hypot(tx,tz),tMax=released?2.4:2.6;
    if(td>tMax){tx=tx/td*tMax;tz=tz/td*tMax;}
    const baseY=released?lerp(L[1],R-.15,.6):L[1];
    const ty=clamp(lerp(baseY,Math.max(ball.y,R-.8),released?.42:.18),R-1.15,R+1.25);
    const tgt=[tx,ty,tz];
    if(m.snap){camPos={p:pos.slice(),l:tgt.slice()};}
    else{const kp=1-Math.exp(-dt*5),kl=1-Math.exp(-dt*8);for(let i=0;i<3;i++){camPos.p[i]=lerp(camPos.p[i],pos[i],kp);camPos.l[i]=lerp(camPos.l[i],tgt[i],kl);}}
    const asp=W/H;
    _rcE.set(camPos.p[0],camPos.p[1],-camPos.p[2]);
    const evalFrame=(lx,ly,lz)=>{
      _rcL.set(lx,ly,-lz);
      _rcF.subVectors(_rcL,_rcE).normalize();_rcR.crossVectors(_rcF,_rcUp).normalize();_rcU.crossVectors(_rcR,_rcF);
      let nt=0;
      for(const q of checkPts){
        _rcD.set(q[0]-_rcE.x,q[1]-_rcE.y,-q[2]-_rcE.z);
        const dz=_rcD.dot(_rcF);
        if(dz>.4)nt=Math.max(nt,Math.abs(_rcD.dot(_rcU))/(dz*.86),Math.abs(_rcD.dot(_rcR))/(dz*.86*asp));
        else nt=Math.max(nt,.6);
      }
      return nt;
    };
    const checkPts=[[0,R+.3,0],[0,R-.3,0],[ball.x,ball.y+.26,ball.z],[ball.x,ball.y-.2,ball.z]];
    let needTan=evalFrame(camPos.l[0],camPos.l[1],camPos.l[2]);
    if(needTan>Math.tan(28*Math.PI/180)){
      let mx=ball.x*.5,mz=ball.z*.5;const md=Math.hypot(mx,mz),mCap=ball.free?2.8:9;
      if(md>mCap){mx=mx/md*mCap;mz=mz/md*mCap;}
      const my=clamp((R+ball.y)*.5,R-.8,R+1.6),km=m.snap?1:1-Math.exp(-dt*10);
      camPos.l[0]=lerp(camPos.l[0],mx,km);camPos.l[1]=lerp(camPos.l[1],my,km);camPos.l[2]=lerp(camPos.l[2],mz,km);
      needTan=evalFrame(camPos.l[0],camPos.l[1],camPos.l[2]);
    }
    const wantFov=clamp(2*Math.atan(needTan)*180/Math.PI,46,58);
    if(m.snap){m.fov=wantFov;m.snap=false;cam.clearViewOffset();}
    else{const nf=lerp(m.fov??46,wantFov,1-Math.exp(-dt*6)),mf=27*Math.max(dt,0);m.fov=(m.fov??46)+clamp(nf-(m.fov??46),-mf,mf);}
    // Ring-Garantie: Ring darf im Querformat nie über |ndc| > 0,84 hinausrutschen (rimOutPct = 0 %)
    const tanV=Math.tan(m.fov*Math.PI/360);
    const rimIn=(lx,ly,lz)=>{
      _rcL.set(lx,ly,-lz);_rcF.subVectors(_rcL,_rcE).normalize();_rcR.crossVectors(_rcF,_rcUp).normalize();_rcU.crossVectors(_rcR,_rcF);
      _rcD.set(-_rcE.x,R-_rcE.y,-_rcE.z);
      const rz=_rcD.dot(_rcF);
      return rz>.4&&Math.abs(_rcD.dot(_rcR))/(rz*tanV*asp)<=.84&&Math.abs(_rcD.dot(_rcU))/(rz*tanV)<=.84;
    };
    if(!rimIn(camPos.l[0],camPos.l[1],camPos.l[2])){
      let lo=0,hi=1;
      for(let i=0;i<7;i++){
        const mid=(lo+hi)*.5;
        if(rimIn(lerp(camPos.l[0],0,mid),lerp(camPos.l[1],R,mid),lerp(camPos.l[2],0,mid)))hi=mid;else lo=mid;
      }
      camPos.l[0]=lerp(camPos.l[0],0,hi);camPos.l[1]=lerp(camPos.l[1],R,hi);camPos.l[2]=lerp(camPos.l[2],0,hi);
      _rcL.set(camPos.l[0],camPos.l[1],-camPos.l[2]);
    }
    cam.aspect=asp;cam.fov=m.fov;cam.updateProjectionMatrix();
    cam.position.copy(_rcE);cam.lookAt(_rcL);return;}
  let hx=Hd.x,hz=Hd.z;const dl=Math.hypot(hx,hz)||1;let dx=-hx/dl,dz=-hz/dl;
  if(cf){hx=cf.x;hz=cf.z;dx=cf.dx;dz=cf.dz;}else if(dl<3.5){dx=sc.dir.x;dz=sc.dir.z;}
  // Bei langen Läufen die Blickachse stabil halten, während die Kamera mitfährt.
  if(stillCam){hx=sc.he.x;hz=sc.he.z;}
  if(stillCam||sc.rear>1.2||cameraChoice==='broadcast'||replayAngle){dx=sc.dir.x;dz=sc.dir.z;}
  const k=snap?1:1-Math.exp(-dt*4);camDir.x=lerp(camDir.x,dx,k);camDir.z=lerp(camDir.z,dz,k);const n=Math.hypot(camDir.x,camDir.z);camDir.x/=n;camDir.z/=n;
  const bw=G.phase==='outcome'&&!cf&&!stillCam?.25*smooth(clamp(G.t/.35,0,1)):0;
  const ref=bw>0?pt(lerp(hx,ball.x,bw),lerp(hz,ball.z,bw)):pt(hx,hz);
  const pose=camPose(ref.x,ref.z,camDir.x,camDir.z);
  if(!camPos||snap)camPos={p:pose.pos.slice(),l:pose.look.slice()};
  const kp=snap?1:1-Math.exp(-dt*(G.phase==='approach'?6:5));for(let i=0;i<3;i++){camPos.p[i]=lerp(camPos.p[i],pose.pos[i],kp);camPos.l[i]=lerp(camPos.l[i],pose.look[i],kp);}
  // Anlauf mit camHi: am Anfang zu dir hin gedreht, dann weich ins Entscheidungsbild (approachPlan). Die Drehung kommt
  // nach der Glättung dazu und folgt nur der Zeit: Ab ap.tb ist sie genau null, das Entscheidungsbild bleibt unverändert.
  const ap=G.phase==='approach'?fit.ap:null,w=ap?approachW(ap,G.t):1,zk=ap?lerp(ap.k,1,w):1,look=camPos.l.slice();
  if(ap&&w<1){const th=ap.th*(1-w),c=Math.cos(th),s=Math.sin(th),lx=look[0]-camPos.p[0],lz=-(look[2]-camPos.p[2]);
    look[0]=camPos.p[0]+lx*c+lz*s;look[2]=camPos.p[2]-(lz*c-lx*s);}
  if(Math.abs(zk-(fit.k||1))>1e-4&&!camMode){fit.k=zk;applyFit();}
  cam.position.copy(V(...camPos.p));cam.lookAt(V(...look));
  // Schnellangriff mit mitlaufender Schrägansicht: Am Anfang steht die Kamera hinter dem anderen Korb, sein Brett wäre groß im Bild
  if(farHoop)farHoop.visible=!(sc.camHi&&!cf&&CP.hi>0&&camPos.p[2]<-20);
}

// ================= Ablauf =================
// Profi: Varianten, in denen „Zum Korb“ stimmt, kommen seltener (HARD.easy in js/playlist.js)
function pickVar(vs){const H=HARD[G.level-1],w=vs.map(v=>H&&EASY_VARS.has(v)?H.easy:1);let r=Math.random()*w.reduce((a,b)=>a+b,0);
  for(let i=0;i<vs.length;i++){r-=w[i];if(r<0)return vs[i];}return vs[vs.length-1];}
function makeBag(){
  if(kickComparison)return HALL_COMPARE?[['dkick','kickL']]:[['dkick','lay'],['dkick','kickL']];
  if(window.__bag)return window.__bag.slice(); // nur für Tests
  const plays=G.plays.slice();for(let i=plays.length-1;i>0;i--){const j=(Math.random()*(i+1))|0;[plays[i],plays[j]]=[plays[j],plays[i]];}
  const bag=[],last={};
  for(let i=0;i<G.rounds;i++){const [p,fixed]=plays[i%plays.length].split(':');
    if(fixed){bag.push([p,fixed]);continue;}
    const vs=PLAYS[p].vars(G.mode,G.level);let v;do{v=pickVar(vs);}while(vs.length>1&&v===last[p]);last[p]=v;bag.push([p,v]);}
  for(let i=bag.length-1;i>0;i--){const j=(Math.random()*(i+1))|0;[bag[i],bag[j]]=[bag[j],bag[i]];}
  return bag;}
function startRound(){hush();
  G.round++;G.replay=false;
  const[p,v]=G.bag[G.round-1];G.sc=buildScenario(kickComparison?4173:(Math.random()*1e9)|0,p,v);
  // Zweite Entscheidung (js/follow.js): nur auf Mittel und Profi, und nur in einem Teil der Runden
  {const c=window.__chain??FOLLOW_P[G.level-1];G.sc.chainWanted=!kickComparison&&G.level>=2&&Math.random()<c;}
  beginApproach();showBanner(PLAYS[p].name,(G.sc.def?'Abwehr · ':'Angriff · ')+(PLAYS[p].desc||''));
}
function beginApproach(){
  if(!guide){approachSteps=[];outcomeSteps=[];}
  endInspection();
  tape(false);FX.dof=0;G.stopElapsed=null;
  clearHallShotPause();hallShotShown=false;
  G.phase='approach';G.t=0;G.timers=[];G.choice=null;endCam();warmGL();G.ts=1;G.slowT=0;shooter=null;
  players.forEach(p=>{p.act=null;p.held=null;p.recoil=null;p.recoilEnv=0;p.recoilOff=null;p.dribPos=null;p.leapPending=false;});
  buildButtons();computeFit();camDir=startDir();updCam(0,true); // erst Tasten und Fragetext, dann deren Höhe messen
  if(typeof cullView==='function')cullView();
  // Alle Figuren (auch außerhalb des initialen Frustums) sofort sauber in Grund-/Startpose bringen – keine T-Pose beim Einlaufen
  players.forEach(p=>{faceP(p,0);poseP(p,0);});
  setControls(false);$('prompt').classList.remove('on');$('timer').classList.remove('on');$('vig').classList.remove('on');clearBubbles();
  $('kickSwitch').classList.add('hidden');
  markFollow=G.sc.spots&&!G.sc.noMark&&HARD[G.level-1]?.mark?role('M'):null;
  updateHud();
}
// Profi in der Abwehr: Der Gegenspieler ist nur in der ersten Hälfte des Anlaufs markiert, danach musst du ihn im Blick behalten.
let markFollow=null;
function updMarkFollow(){const M=markFollow;if(!M)return;const on=G.phase==='approach'&&G.t<G.sc.T*.5;opponentMark.visible=on;
  if(on){opponentMark.position.copy(V(M.x,.014,M.z));opponentMark.rotation.y=Math.atan2(cam.position.x-M.x,cam.position.z+M.z);}}
function startDecide(){markFollow=null;G.stopElapsed=null;
  if(guide?.continuation){
    tape(false);
    G.choice=guide.original.choice;
    showFeedback();
    if(guide.practice)$('guideLabel').textContent='Richtig!';
    return;
  }
  if(G.sc.driveRead)readDrive(G.sc);
  if(G.sc.cutRead)readCut(G.sc);
  if(guide&&!guide.practice)setFollowAnswer(G.sc,guide.original.choice);
  G.phase='decide';quietCourt();G.dStart=performance.now();G.t=0;
  G.snap=players.map(p=>({role:p.role,team:p.team,x:p.x,z:p.z,num:p.num,sel:p.sel,ball:ball.owner===p}));
  if(guide&&!guide.practice){
    cam.updateMatrixWorld();updRing();posMe();guideQuestion();return;
  }
  if(guide)$('guidePause').hidden=true;
  setControls(true);$('prompt').classList.add('on');$('vig').classList.add('on');
  $('timer').classList.toggle('on',!G.noLimit&&!G.replay&&!guide);$('timerFill').style.transform='scaleX(1)';
  showKickSwitch();
  cam.updateMatrixWorld();updRing();posMe();makeBubbles();
  if(G.match&&!guide)matchHint();
  if(G.replay){if(orbitTest)inspectReplay();const a=G.sc.ans;markHint(a);
  }
}
// Im Hintergrund (App gewechselt, Bildschirm aus) läuft die Entscheidungszeit nicht weiter.
document.addEventListener('visibilitychange',()=>{const now=performance.now();
  if(document.hidden){G.hidAt=now;return;}
  if(!G.match&&G.hidAt!=null&&G.phase==='decide')G.dStart+=now-Math.max(G.hidAt,G.dStart);
  G.hidAt=null;});
function decisionElapsed(){
  const now=!G.match&&G.hidAt!=null?G.hidAt:performance.now();
  return Math.max(0,now-G.dStart)/1000;
}
function resolve(choice){
  if(G.phase!=='decide'||G.match?.paused)return;
  // Die Eingabe kann nach Ablauf, aber noch vor dem nächsten Frame eintreffen.
  const rt=decisionElapsed();
  if(!guide){
    const late=G.match?matchLate():!G.replay&&!G.noLimit&&rt>=G.win;
    if(late)choice=null;
  }
  if(guide){
    if(!guide.practice&&(!guide.revealed||choice!==G.sc.ans))return;
    G.replay=true; // Auch der eigene Übungsversuch bleibt ohne Wertung.
    guide.sameChoice=choice===guide.original.choice;
    guide.index=0;guide.budget=0;
    guidePlayback();
  }
  endInspection();
  const sc=G.sc;
  // Eine gleichwertige Wahl auch auf dem Taktikbrett als Lösung zeigen.
  setFollowAnswer(sc,choice);
  const ok=choice===sc.ans;
  $('kickSwitch').classList.add('hidden');
  setControls(false);$('prompt').classList.remove('on');$('timer').classList.remove('on');$('vig').classList.remove('on');clearBubbles();
  document.querySelectorAll('.hint').forEach(b=>b.classList.remove('hint'));
  if(G.match&&!guide)return matchChoice(choice,ok,rt);
  if(G.match&&guide?.sameChoice&&ok&&replayMatchAction())return;
  // Richtig, und es geht weiter: zweite Entscheidung ohne Auswertung dazwischen. Gezählt wird erst am Ende.
  const kind=ok&&!G.replay&&sc.chainWanted?followKind(sc):null;
  if(kind){vib(25);ptsPop('Richtig!');startFollow(kind,rt);return;}
  tape(false);G.stopElapsed=null;G.phase='outcome';G.t=0;G.timers=[];G.choice=choice;
  if(!G.replay){let pts=0;
    if(ok){const bonus=G.noLimit?0:Math.round(50*clamp(1-rt/G.win,0,1));pts=Math.round((100+bonus)*(1+.1*Math.min(G.streak,5)));G.score+=pts;G.streak++;G.bestStreak=Math.max(G.bestStreak,G.streak);}
    else G.streak=0;
    const off=!!sc.outcome&&!sc.onBall,lz=sc.lz||lzOf(sc.play,sc.variant,sc.ans,off),lz2=lz2Of(sc,choice,lz,off);
    G.results.push({play:sc.play,ans:sc.ans,choice,ok,rt:choice?rt:null,pts,off:off&&!sc.def,def:!!sc.def,lz,lz2,two:!!sc.chainOf});updateHud();
    if(ok){vib(25);ptsPop('+'+pts);}else vib([40,60,40]);}
  animateOutcome(choice,ok);
}
// Zweite Entscheidung starten: Die Szene läuft aus der Entscheidungsstellung weiter, ohne Schnitt und ohne Auswertung.
function startFollow(kind,rt){
  const base=G.sc;G.sc=makeFollow(base,kind,(base.seed*7+13)>>>0);G.sc.rt1=rt;
  continueApproach();showBanner('Weiter geht\'s!','Noch eine Entscheidung');}
function continueApproach(){
  if(!guide)approachSteps=[];
  tape(false);G.stopElapsed=null;G.phase='approach';G.t=0;G.timers=[];G.choice=null;G.ts=1;G.slowT=0;
  buildButtons();computeFit(); // erst Tasten und Fragetext, dann deren Höhe messen
  setControls(false);$('prompt').classList.remove('on');$('timer').classList.remove('on');$('vig').classList.remove('on');clearBubbles();
  markFollow=G.sc.spots&&!G.sc.noMark&&HARD[G.level-1]?.mark?role('M'):null;
  updateHud();}
function nearestDef(x,z,excl){let b=null,bd=1e9;players.forEach(p=>{if(p.team!=='def'||p===excl)return;const d=Math.hypot(p.x-x,p.z-z);if(d<bd){bd=d;b=p;}});return b;}
function blocker(){const sc=G.sc;if(sc.helper&&role(sc.helper))return role(sc.helper);
  let b=null,bd=1e9;players.forEach(p=>{if(p.team!=='def')return;const ax=-Hd.x,az=-Hd.z,L=Math.hypot(ax,az),t=((p.x-Hd.x)*ax+(p.z-Hd.z)*az)/(L*L);if(t<.05||t>1)return;const qx=Hd.x+ax*t,qz=Hd.z+az*t,d=Math.hypot(p.x-qx,p.z-qz);if(d<bd){bd=d;b=p;}});return b||nearestDef(Hd.x,Hd.z);}
function act(p,k,d,o){if(p)p.act=Object.assign({k,t:0,d},o||{});if(p&&k==='catch')sfx.catch(p);if(p&&k==='pass'&&!o?.soundAtRelease)sfx.pass(p);}
let shooter=null;
function madeThree(){
  return shooter&&(Math.abs(shooter.x)>TC||Math.hypot(shooter.x,shooter.z)>R3);
}
function score(after,legacy=!cordNet){
  if(G.match&&!guide)matchBasket();
  hallReaction('off');sfx.swish();if(legacy)netKick(ball.x*3,ball.z*3);G.excite=1;G.slowT=Math.max(G.slowT,.5);sfx.crowd();camFlash();
  if(G.phase==='outcome'&&!G.replay&&G.streak>=3)G.wave=gclock;
  // Den Abschluss auch nach Ende des Wurfclips kennen. Nur score() löst den Jubel aus.
  const gesture=shooter?.layupAttempt?'flex':madeThree()?
    ((G.match?.count??G.round??0)%2?'threeUp':'threeWide'):null;
  // Der Werfer landet erst (Wurf/Korbleger zu Ende spielen), sonst fällt er aus der Luft direkt in den Jubel
  players.forEach(p=>{if(p.team==='off'){const A=p.act,rest=A&&/shoot|layup/.test(A.k)?Math.max(0,A.d-A.t)*(A.k==='shoot'?SHOT_K:1):0;
      const special=p===shooter?gesture:null;
      const celebrate=dl=>react(p,'cheer',2.2,{dl,gesture:special});
      if(rest>0)later(rest,()=>{if(p.act===A||!p.act)celebrate(.05);});
      else celebrate(p===shooter?.15:.25+moodRoll(p,2)*.4);}
    else if(moodRoll(p,3)<.7)react(p,'sad',2.4);});
  if(legacy)fly({x:0,y:rimHeight()-.75,z:0},.2,0,()=>fly({x:rand(-.4,.4),y:.13,z:-.7},.35,.1,after));
}
// Erst nach der Wertung den Abschluss bestimmen, ohne den Zufallsgenerator
// des Spielzugs zu verändern. Bei gleicher Aktion auch die Abwurfpose erhalten.
function finishPlan(sc,S,ok,layup=false){
  if(guide?.sameChoice&&guide.original.sc.finishPlan)return guide.original.sc.finishPlan;
  const random=mulberry((sc.fseed??sc.seed)^(layup?0x31a62:0x7421a5));
  const make=!!ok;
  const bank=layup?random()<.72:make&&random()<.32;
  return {make,bank,layup,bounceX:random()*5-2.5,spread:(random()-.5)*.28};
}
function finishAttack(S,layup,finish){
  const plan=G.sc.finishPlan=finishPlan(G.sc,S,true,layup);
  const done=made=>{
    flash(made?(layup?'Korbleger!':'Treffer!'):'Knapp vorbei',made?'#7ff0ad':'#ffce74');
    sfx.good();finish(.7);
  };
  if(layup)layShot(S,done,plan);
  else shootFrom(S,plan.make,done,plan.bank,plan);
}
function jumpShot(ok,finish){
  const sc=G.sc;
  const plan=sc.finishPlan=finishPlan(sc,Hd,ok);
  if(!ok){
    const N=nearestDef(Hd.x*.8,Hd.z*.8),d=Math.hypot(Hd.x,Hd.z)||1;
    if(N){
      goTo(N,[[.4,Hd.x-Hd.x/d*.8,Hd.z-Hd.z/d*.8]]);
      later(.2,()=>{N.armsUp=1.2;act(N,'block',.8);});
    }
  }
  shootFrom(Hd,plan.make,made=>{
    flash(made?'Treffer!':'Daneben',made?'#7ff0ad':'#ffce74');
    if(ok)sfx.good();else sfx.bad();
    finish(.7);
  },plan.bank,plan);
}
function shootFrom(S,make,after,bank=!!cordNet&&make&&rand(0,1)<.32,plan=null){
  S.armsUp=1.3;ball.owner=S;ball.hold=true;act(S,'shoot',1.0);shooter=S;S.layupAttempt=false;
  const onEnd=(made,hits)=>{if(!made&&G.phase==='outcome'&&HTEAM==='off')hallReaction('def');after?.(made,hits);};
  if(tallCam())rimCam(S,true); // Hochformat: schon das Ausholen zeigen
  later(.24*SHOT_K,()=>{
    // Bei anderer Bildrate fällt die Freigabe auf eine andere Handpose.
    if(plan){
      plan.release??={x:ball.x,y:ball.y,z:ball.z};
      Object.assign(ball,plan.release);
    }
    const d=plan?(plan.distance??=Math.hypot(S.x,S.z)):Math.hypot(S.x,S.z);if(!camMode?.track)rimCam(S);
    if(!cordNet){
      fly({x:0,y:rimHeight(),z:make?0:-.225},.75+d*.04,1.1+d*.13,()=>{
        if(make)score(()=>onEnd(true),true);
        else{sfx.rim();rimHit();G.slowT=.35;fly({x:plan?.bounceX??rand(-2.5,2.5),y:.13,z:-2.6},.75,1.6,()=>onEnd(false));}
      },{shot:true,legacy:true});return;
    }
    fly({x:0,y:rimHeight(),z:0},.75+d*.04,1.1+d*.13,onEnd,{shot:true,make,bank,spread:plan?.spread});});
}
// Korbleger mit der äußeren Hand: von rechts (x > 0) mit rechts werfen, links abspringen; von links umgekehrt (layupM).
// dside > 0 = Ball links.
function layShot(S,after,plan=null){
  let leap=S.spd>.6?S.leap:null;S.leap=null;S.leapPending=false;S.layGather=null;
  S.dside=(leap||S).x>0?-1:1;S.armsUp=1;act(S,'layup',1.06,{leap:!!leap});shooter=S;S.layupAttempt=true;
  if(!camMode?.lay){rimCam(leap||S);if(camMode?.track)camMode.lay=layCam(S,leap||S);}
  // Aus dem Lauf: 0,16 s tiefer Stemmschritt + 0,58 s Flugphase (Landung bei LEAP_T = 0,74 s) + ruhiger Auslaufschritt
  if(leap){
    const airNow=Math.hypot(leap.x-S.x,leap.z-S.z);
    let lx=leap.x,lz=leap.z;
    if(airNow/LEAP_T>S.spd+.85){const cap=Math.min(airNow,Math.max(.50,(S.spd+.65)*LEAP_T));lx=S.x+leap.ux*cap;lz=S.z+leap.uz*cap;}
    const sx0=Math.sign(S.x)||Math.sign(lx)||1;
    if(Math.sign(lx)!==sx0||Math.abs(lx)<.42)lx=sx0*.45;
    lz=clamp(lz,-2.5,-.28);
    // Nach der Landung erst 0,18 s im beidbeinigen Landungs-Squat abfedern (kein Fußrutschen!), dann kontrolliert 0,28 m auslaufen
    let sx1=lx+leap.ux*.06,sz1=clamp(lz+leap.uz*.06,-2.5,.35);
    if(Math.sign(sx1)!==sx0||Math.abs(sx1)<.42)sx1=sx0*.45;
    let cx=lx+leap.ux*.34,cz=clamp(lz+leap.uz*.34,-2.5,.35);
    if(Math.sign(cx)!==sx0||Math.abs(cx)<.42)cx=sx0*.45;
    goTo(S,[[LEAP_T,lx,lz],[LEAP_T+.18,sx1,sz1],[LEAP_T+.46,cx,cz]],true);
  }else if(S.spd>.8){
    const ivx=S.ivx??S.vx,ivz=S.ivz??S.vz,isp=Math.hypot(ivx,ivz);
    const vx=isp>.3?ivx:S.vx,vz=isp>.3?ivz:S.vz,sp=isp>.3?isp:S.spd;
    const dist=Math.min(.42,sp*.12);
    let nx=clamp(S.x+vx/sp*dist,-6.8,6.8),nz=clamp(S.z+vz/sp*dist,-25.5,1.35);
    let actualDist=Math.hypot(nx-S.x,nz-S.z);
    if(actualDist<dist*.5){nx=clamp(S.x+(Math.sign(vx)||Math.sign(S.x)||1)*dist,-6.8,6.8);nz=clamp(S.z,-25.5,1.35);actualDist=Math.hypot(nx-S.x,nz-S.z);}
    if(actualDist>.03){const tCoast=Math.max(.08,2*actualDist/sp);setPath(S,[[0,S.x,S.z],[tCoast,nx,nz]],true);S.path.coast=true;}
  }
  const make=plan?.make??true;
  const onEnd=(made,hits)=>{if(!made&&G.phase==='outcome'&&HTEAM==='off')hallReaction('def');after?.(made,hits);};
  const release=()=>{
    if(plan){
      plan.release??={x:ball.x,y:ball.y,z:ball.z};
      Object.assign(ball,plan.release);
    }
    const end=cordNet?onEnd:()=>{
      if(make)score(()=>onEnd(true),true);
      else{
        sfx.rim();rimHit();
        fly({x:plan.bounceX,y:BALL_RADIUS,z:-1.6},.68,.54,()=>onEnd(false));
      }
    };
    const d=plan||S.rig.glb?.42:.46,h=BALLF.g*d*d/8;
    fly({x:0,y:rimHeight(),z:!cordNet&&!make?-.225:0},d,h,end,
      {shot:true,make,layup:true,bank:plan?.bank,spread:plan?.spread,legacy:!cordNet});
  };
  if(S.rig.glb&&S.rig.A.layup){ball.owner=S;ball.hold=true;later(.42,release);}
  else{ball.owner=null;release();}
}
// Zum Korb laufen und im 2-Schritt-Rhythmus (Gather → 1. langer Schritt → 2. tiefer Stemmschritt → Einbein-Absprung) abspringen:
// LEAP_T = 0,74 s umfasst den 0,16-s-Stemmschritt + 0,58-s-Flug bis zur Landung neben dem Ring.
const LEAP_T=.74,LEAP_MAX=1.28;
function runLay(S,tx,tz,shoot,min=0,v=6.3){
  const sx=Math.sign(tx)||Math.sign(S.x)||1;
  const rawD=Math.hypot(tx-S.x,tz-S.z);
  let ltx=tx,ltz=tz;
  if(rawD>1.25&&tz<-.65&&Math.abs(tx)<1.2){
    ltx=sx*Math.max(.50,Math.min(Math.abs(tx),.68));
    ltz=Math.max(tz,-.50);
  }
  const dx=ltx-S.x,dz=ltz-S.z,d=Math.hypot(dx,dz)||1,ux=dx/d,uz=dz/d;
  let air=d>1.25?Math.min(LEAP_MAX,Math.max(.84,d-.46)):0,run=d-air;
  const at=k=>[ltx-ux*k,ltz-uz*k];
  let list;
  if(!air)list=[[Math.max(.25,min,d/v),ltx,ltz]];
  else{
    const vTake=air/LEAP_T,vG=Math.max(vTake+.30,Math.min(2.95,vTake*1.18));
    const steps=[];
    if(run<=1.2){
      steps.push([run/vG,...at(air)]);
    }else{
      const gather=Math.min(.95,run*.44),rem=run-gather;
      const mid=rem>1.0?Math.min(1.3,rem*.5):0,fast=rem-mid;
      const vM=lerp(vG,Math.min(v,5.4),.55);
      let tAcc=0;
      if(fast>.15){tAcc+=Math.max(fast/v,fast/RUN_MAX+.14);steps.push([tAcc,...at(air+gather+mid)]);}
      if(mid>.15){tAcc+=Math.max(mid/vM,mid/RUN_MAX+.14);steps.push([tAcc,...at(air+gather)]);}
      tAcc+=Math.max(gather/vG,gather/RUN_MAX+.14);steps.push([tAcc,...at(air)]);
    }
    const tEnd=steps[steps.length-1][0];
    if(min>tEnd){
      if(run/min<vTake){
        const matched=d*LEAP_T/(min+LEAP_T);
        air=matched<.35?0:clamp(matched,.45,LEAP_MAX);run=d-air;
        list=[[min,...at(air)]];
      }else if(run/min<=vG)list=[[min,...at(air)]];
      else{const sc=min/tEnd;list=steps.map(([t,x,z])=>[t*sc,x,z]);}
    }else list=steps;
  }
  if(air){
    const prev=list.length>1?list[list.length-2]:[0,S.x,S.z],last=list[list.length-1];
    const segD=Math.hypot(last[1]-prev[1],last[2]-prev[2]);
    const segT=Math.max(last[0]-prev[0],segD>.05?Math.max(segD/RUN_MAX+.14,segD*4/3/RUN_MAX):0);
    const vEnd=segT>1e-4?segD/segT:0;
    if(vEnd<air/LEAP_T-.6){
      air=vEnd<1.1?0:Math.max(.45,Math.min(air,(vEnd+.5)*LEAP_T));run=d-air;
      list=[[Math.max(.25,min,last[0]),...at(air)]];
    }
  }
  const t=goTo(S,list,true);
  if(air||d>.35)S.path.rollOut=true;
  S.leapPending=true;
  // 2-Schritt-Gather vor dem Absprung (ALBA-Schrittfolge): Ball ~0,34 s vor dem Stemmschritt in die Hüft-/Brusttasche aufnehmen;
  // im Hochformat schneidet die Kamera bereits hier auf die Korbleger-Perspektive, damit Gather + Stemmschritt komplett im Bild sind.
  const gatherDur=Math.min(.34,Math.max(.18,t*.44));
  if(t>.22){
    later(t-gatherDur,()=>{
      if(ball.owner===S&&!ball.fl&&!ball.pass&&!S.act){
        ball.hold=true;
        S.dside=ltx>0?-1:1;
        S.layGather={t:0,d:gatherDur,side:S.dside};
        if(tallCam()&&!stillCam&&G.phase==='outcome'){
          const lTgt=air?{x:ltx,z:ltz}:S;
          shooter=S;S.layupAttempt=true;rimCam(lTgt);
          if(camMode?.track)camMode.lay=layCam(S,lTgt);
        }
      }
    });
  }
  later(t,()=>{S.layGather=null;S.leap=air?{x:ltx,z:ltz,ux,uz}:null;shoot();});
  return t;}
function layup(S,after){const sx=Math.sign(S.x)||1;
  runLay(S,sx*.6,-.9,()=>layShot(S,after));if(ball.owner===S)ball.hold=false;} // zum Korb dribbeln, nicht mit dem Ball in den Händen laufen
// Kamera-Moment: Schnitt auf eine tiefe Kamera neben dem Korb
let camMode=null;
let hallShotPaused=false,hallShotShown=false;
function clearHallShotPause(){
  hallShotPaused=false;
  $('hallContinue').classList.add('hidden');
  $('kickSwitch').classList.add('hidden');
}
function pauseHallShot(){
  if(!HALL_COMPARE||!kickComparison||!clubHall||G.replay||hallShotShown||!camMode)return;
  const flight=ball.fl;
  if(!flight?.motion||flight.motion.vy>=0||ball.y>rimHeight()+.28)return;
  hallShotShown=hallShotPaused=true;
  showKickSwitch();
  $('hallContinue').classList.remove('hidden');
}
const tallCam=()=>W<=H*1.1;
// Hochformat: Das Bild ist schmal, Werfer und Korb passen von der Seite nicht zusammen hinein. Deshalb zwei Einstellungen:
// schräg hinter dem Werfer (Abwurf und Bogen, Korb dahinter), ab REL_CUT der Flugzeit am Ring. Korbleger: eine Einstellung (layCam).
const REL_CUT=.74;
// Wie stark Spieler (außer S) die Sicht von c auf die Ziele verdecken (Weltkoordinaten x/z).
// late = Landepunkt des Werfers: Die anderen zählen dort, wo sie dann etwa stehen. Wer nah dran ist, läuft ihm nach.
function camBlock(c,targets,S,late){let n=0;
  const then=q=>{const e=q.path?.length?pathEnd(q):q,near=Math.hypot(q.x-S.x,q.z-S.z)<2.2&&Math.hypot(e.x-q.x,e.z-q.z)<.4;return near?{x:q.x+(late.x-S.x)*1.2,z:q.z+(late.z-S.z)*.9}:e;};
  for(const[tx,tz]of targets){const dx=tx-c[0],dz=tz-c[1],l=Math.hypot(dx,dz)||1;
    for(const q of players)if(q!==S){const e=late?then(q):q,x=e.x-c[0],z=e.z-c[1],a=(x*dx+z*dz)/l;if(a>-.4&&a<l-.2)n+=Math.max(0,.8-Math.abs(x*dz-z*dx)/l)*(a<1.5?2:1);}}
  return n;}
const inHall=(x,z)=>[clamp(x,-9.4,9.4),clamp(z,-27.6,4.8)];
function relCam(S){const d=Math.hypot(S.x,S.z)||1,ux=S.x/d,uz=S.z/d;let best=null;
  for(const[side,back]of[[.95,3.4],[-.95,3.4],[1.4,3.1],[-1.4,3.1]]){
    const c=inHall(S.x+ux*back-uz*side,S.z+uz*back+ux*side),n=camBlock(c,[[S.x,S.z]],S);
    if(!best||n<best.n-.05)best={n,c};}
  return{S,pos:[best.c[0],1.75,best.c[1]],x:S.x,z:S.z};}
function layCam(S,to){const dx=to.x-S.x,dz=to.z-S.z,a0=Math.hypot(dx,dz)>.3?Math.atan2(dx,dz):Math.atan2(-to.x,-to.z),mx=(S.x+to.x)/4,mz=(S.z+to.z)/4;let best=null;
  for(const D of[5.3,4.2])for(const o of[90,-90,70,-70,50,-50,115,-115,135,-135,155,-155]){const a=a0+o*Math.PI/180,x=mx+Math.sin(a)*D,z=mz+Math.cos(a)*D;
    if(z>-1.2)continue; // hinter oder neben dem Brett ist der Ring verdeckt
    const n=camBlock([x,z],[[S.x,S.z],[to.x,to.z],[0,0]],S)+1.5*camBlock([x,z],[[to.x,to.z],[0,0]],S,to)+Math.abs(Math.abs(o)-90)*.004+(x*to.x<0?.15:0)+(D<5?.12:0);
    if(!best||n<best.n)best={n,c:inHall(x,z)};}
  const c=best?best.c:inHall((Math.sign(to.x)||1)*3.2,-3.4);
  // Steht trotzdem jemand im Weg, etwas höher: über ihn hinweg sehen
  return{S,pos:[c[0],1.7+.9*clamp(best?best.n:0,0,1),c[1]]};}
function rimCam(S,release=false){if(stillCam||G.phase!=='outcome')return;const d=Math.hypot(S.x,S.z)||1,ux=S.x/d,uz=S.z/d;
  let px=uz,pz=-ux;if(pz>0||(Math.abs(pz)<.05&&px*(S.x||1)>0)){px=-px;pz=-pz;}
  if(!tallCam()){const qx=px-ux,qz=pz-uz,qn=Math.hypot(qx,qz)||1,Rw=clamp(6.3+Math.max(0,d-7)*.55,6.3,11.2); // Querformat: seitlich an der Grundlinie, Werfer und Korb im Bild
    const [cx,cz]=inHall(qx/qn*Rw,Math.min(-.6-Math.max(0,d-7)*.55,qz/qn*Rw));
    let lx=S.x*.38,lz=S.z*.38;const ld=Math.hypot(lx,lz);if(ld>2.4){lx=lx/ld*2.4;lz=lz/ld*2.4;}
    camMode={pos:[cx,Math.min(2.9,camTop()),cz],look:[lx,rimHeight()-1.05,lz],fov:46,t:0,snap:true};}
  // Am Ring etwas über der Ringhöhe: So liegt hinter Ball und Netz das Feld und nicht die leere Hallendecke
  else{const Rr=3.1,[cx,cz]=inHall(px*Rr+ux*.9,Math.min(-.6,pz*Rr+uz*.9));
    camMode={pos:[cx,Math.min(rimHeight()+.75,camTop()),cz],look:[ux*.25,rimHeight()-.2,uz*.25],t:0,snap:true,track:true,missed:false,missSgn:0,rel:release?relCam(S):null};}
  document.body.classList.add('cinema');}
function endCam(){camMode=null;document.body.classList.remove('cinema');}
const CATCH_SHOOT=.3; // Fang bis Wurfbeginn in Sekunden
function passOk(Wp,finish){
  if(G.sc.driveRead?.reset){
    passTo(Wp,()=>{flash('Ball gesichert!','#7ff0ad');sfx.good();finish(.8);});
    closeOut(GUARD[Wp.role],Wp,PASS_SET+.08);
    return;
  }
  if(Wp.finish==='layup'){
    const tx=(Math.sign(Wp.x)||1)*.6,tz=-.9,from=ball.owner||ball,far=Math.hypot(Wp.x-from.x,Wp.z-from.z);
    // Erst fangen, dann abspringen: Bei langer Flugzeit läuft der Empfänger ruhiger, statt am Korb zu warten.
    const catchAt=PASS_SET+Math.max(passT(far),.12+far/11)+.2;
    let caught=false,ready=false;const go=()=>{if(caught&&ready)finishAttack(Wp,true,finish);};
    runLay(Wp,tx,tz,()=>{ready=true;go();},Math.max(.5,catchAt));
    passTo(Wp,()=>later(.05,()=>{caught=true;go();}),undefined,false);
  }else{
    const gather=!oldKickPresentation();
    passTo(Wp,()=>{
      if(gather){
        if(G.sc.featured)flash(Wp.role==='K'?'Freie Ecke gefunden!':'Freien Flügel gefunden!','#7ff0ad');
        goTo(Wp,[[.1,Wp.x*.987,Wp.z*.987],[.24,Wp.x*.97,Wp.z*.97]],true);
        later(.1,()=>sfx.step(Wp,.15));later(.24,()=>sfx.step(Wp,.24));
      }
      later(gather?CATCH_SHOOT:.18,()=>finishAttack(Wp,false,finish));
    },undefined,true,gather?CATCH_SHOOT:.25);
  }
  const D=GUARD[Wp.role];
  if(!D)return;
  if(Wp.finish!=='layup')lateCloseOut(D,Wp,PASS_SET+(ball.pass||ball.fl).d+(oldKickPresentation()?.18:CATCH_SHOOT)+.24*SHOT_K);
  else{
    const end=pathEnd(Wp);
    goTo(D,[[.12,clamp(D.x+(D.ivx??D.vx)*.11,-7,7),clamp(D.z+(D.ivz??D.vz)*.11,-25.8,1.2)],[.95,end.x+Math.sign(D.x-end.x)*.65,end.z-.6]],true);
  }
}
function passBad(Wp,finish,D){
  Wp.missed=true; // bekommt den Ball nicht und spielt weiter (js/flow.js)
  const[tx,tz]=Wp.path?evalPath(Wp.path,Wp.pt+.4,Wp.lin):[Wp.x,Wp.z];
  const ix=lerp(ball.x,tx,.68),iz=lerp(ball.z,tz,.68);D=D||nearestDef(ix,iz,role('dH'))||nearestDef(ix,iz);
  const du=goTo(D,[[.38,ix,iz-.1]],true);
  passTo(D,()=>{hallReaction('def');G.slowT=.45;sfx.bad();flash('Abgefangen!',TRY_COL);ball.hold=false;goTo(D,[[1.6,ix*.4,-13]],true);finish(1.2);},Math.max(.42,du-PASS_SET),true,.4,Wp);}
function blocked(S,B,finish,msg){const mx=lerp(S.x,B.x,.6),mz=Math.min(B.z-.2,lerp(S.z,0,.4));
  ball.hold=false;goTo(S,[[.55,lerp(S.x,mx,.75),lerp(S.z,mz,.75)-.3]],true);goTo(B,[[.45,mx,mz]]);
  // Du steigst zum Korbleger hoch, er kommt an den Ball (vorher flog der Ball beim Dribbeln aus Kniehöhe weg)
  later(.27,()=>{if(ball.owner!==S)return;S.dside=S.x>0?-1:1;ball.hold=true;act(S,'layup',.85);});
  later(.33,()=>act(B,'block',.85));
  later(.54,()=>{hallReaction('def');B.armsUp=.5;G.slowT=.5;sfx.catch(B);sfx.bad();const sx=Math.sign(S.x)||1,d=.56;fly({x:sx*6.5,y:BALL_RADIUS,z:mz-2.5},d,BALLF.g*d*d/8,()=>{});flash(msg||'Geblockt!',TRY_COL);finish(1.3);});}
function animateOutcome(choice,ok){
  const sc=G.sc,finish=d=>later(d,showFeedback);
  if(choice===null&&sc.def){sfx.buzz();flash('Zu langsam!',SLOW_COL);later(.5,()=>defRun(sc.slowRes,finish));return;}
  if(choice===null){hallReaction('def');sfx.buzz();flash('Zu langsam!',SLOW_COL);
    goTo(role('dH'),[[.6,Hd.x,Math.min(Hd.z+1.4,-.5)]]);
    Object.entries(GUARD).forEach(([r,D])=>{if(!D||!role(r))return;const m=role(r),d=Math.hypot(m.x,m.z)||1;goTo(D,[[.8,m.x-m.x/d*.9,m.z-m.z/d*.9]]);});
    finish(1.5);return;}
  // Wurf-Taste und Korb gibt es mit Ball immer. Kennt der Spielzug diese Wahl nicht (keine Beschriftung, oder die
  // orange Wahl ist kein Wurf: 'throw'), läuft der allgemeine Ablauf unten.
  const generic=choice==='throw'||(sc.onBall&&((choice==='shot'&&!sc.labels.shot)||(choice==='drive'&&!sc.labels.drive)));
  if(sc.outcome&&!generic){sc.outcome(choice,ok,finish);return;}
  if(choice.startsWith('pass:')){const Wp=role(choice.slice(5));if(ok)passOk(Wp,finish);else passBad(Wp,finish);return;}
  if(choice==='drive'){
    if(ok){ball.hold=false;Hd.dside=-(Math.sign(Hd.x)||1);const sx=Math.sign(Hd.x)||1,tx=sx*.55,tz=-.95;
      const t=runLay(Hd,tx,tz,()=>finishAttack(Hd,true,finish),.45);const D=role('dH');goTo(D,[[t+.15+LEAP_T*.6,tx-sx*.7,tz-1.6]]);}
    else blocked(Hd,blocker(),finish);
    return;}
  if(choice==='shot'||choice==='throw'){goTo(Hd,[[.1,Hd.x,Hd.z]]);jumpShot(ok,finish);}
}

// ================= Feedback =================
function choiceName(c){const lb=G.sc.labels;if(c&&c.startsWith('spot:')){const sp=G.sc.spots.find(p=>'spot:'+p.id===c);return`Position ${sp.id}: ${sp.name}`;}if(c==='drive')return!lb.drive||lb.drive[1]==='Zum Korb'?'Zum Korb ziehen':lb.drive[1];if(c==='throw')return'Selbst werfen';if(c==='shot')return lb.shot?lb.shot[1]:'Selbst werfen';if(c&&c.startsWith('pass:')){const p=role(c.slice(5));return'Pass: '+(p&&p.name?p.name:'Mitspieler');}return'';}
function wrongNote(sc,c){
  if(c&&c.startsWith('spot:')){const sp=sc.spots.find(p=>'spot:'+p.id===c);return sp&&sp.note||'';}
  if(c===null&&sc.def)return'Die Zeit war um, und du standest noch an der alten Stelle. In der Verteidigung musst du dich schon bewegen, während der Ball unterwegs ist.';
  const nk=c&&c.startsWith('pass:')?'pass':c;if(c&&sc.notes&&(sc.notes[c]||sc.notes[nk]))return sc.notes[c]||sc.notes[nk];
  if(c===null&&sc.slowNote)return sc.slowNote;
  if(c===null)return'Die Zeit war um, und die Verteidigung konnte sich wieder sortieren. Schnell entscheiden ist im Spiel genauso wichtig wie richtig entscheiden!';
  if(c==='drive')return sc.driveNote||(sc.ans==='shot'?'Dein Verteidiger stand tief in der Zone und hat dort auf dich gewartet.':'Im Weg stand ein Verteidiger, da wärst du direkt hineingelaufen.');
  if(c==='throw')return sc.ans.startsWith('pass:')?'Werfen ging zwar, aber ein Mitspieler war frei. Das ist die einfachere Lösung.'
    :'Werfen ging zwar, aber es gab eine leichtere Lösung. Schau, wo dein Verteidiger stand!';
  if(c==='shot'){if(sc.shotNote)return sc.shotNote;const D=role('dH'),near=D&&Math.hypot(D.x-G.snap.find(p=>p.role==='H').x,D.z-G.snap.find(p=>p.role==='H').z)<2.3&&sc.helper==='dH';
    return near?'Dein Verteidiger stand zu nah, der Wurf wurde gestört.':sc.ans==='drive'?'Werfen ging zwar, aber ein freier Korbleger ist viel sicherer!':'Werfen ging zwar, aber ein Mitspieler war komplett frei. Das ist die einfachere Lösung.';}
  if(c.startsWith('pass:')){const p=role(c.slice(5));return`${p&&p.name?p.name:'Dieser Mitspieler'}: noch gedeckt, sein Verteidiger stand direkt bei ihm.`;}
  return'';}
function showFeedback(){
  if(guide){
    guide.paused=true;
    G.phase='feedbackDemo';quietCourt(.7);
    $('guideLabel').textContent=guide.practice?(G.choice===G.sc.ans?'Richtig!':'Versuch es noch mal'):'Jetzt du!';
    $('guidePause').hidden=true;
    $('guideRetry').hidden=false;
    $('guideBar').classList.add('finished');
    $('guideSkip').textContent='Auswertung';
    return;
  }
  if(G.match&&!G.match.review)return finishPossession();
  G.phase='feedback';quietCourt(.7);const sc=G.sc,ch=G.choice,ok=ch===sc.ans;
  const r=G.match?null:G.results[G.results.length-1],kind=ok?'ok':ch===null?'slow':'bad';
  $('fbHead').className='fbhead '+kind;$('fbIco').innerHTML=`<use href="#i-${ok?'check':ch===null?'clock':'eye'}"/>`;
  // Kindgerecht (DBB-Leitfaden: Lernen durch Ausprobieren, Fragen statt Lösungen): kein Urteil „falsch“, kein Rot,
  // sondern eine Einladung, noch mal hinzuschauen. Die eigene Wahl war ein Versuch, die Lösung heißt „Noch besser“.
  $('fbTitle').textContent=ok?'Richtig!':ch===null?'Die Zeit ist um':'Schau noch mal hin';
  if(ok&&sc.finishPlan)$('fbTitle').textContent=sc.finishPlan.make?'Gute Wahl und Treffer!':'Gute Wahl, knapp vorbei!';
  // Reaktionszeit nur bei richtiger Wahl: Nach einer falschen Wahl hilft sie nicht und verleitet eher zum schnellen Raten.
  $('fbPlay').textContent=PLAYS[sc.play].name+(sc.chainOf?' · 2. Entscheidung':'')+(G.replay?' · Wiederholung':ok&&r&&r.rt!=null?` · ${r.rt.toFixed(1).replace('.',',')} s`:'');
  const pts=!G.replay&&r&&r.pts;$('fbPts').textContent=pts?'+'+r.pts:'';$('fbPts').classList.toggle('hidden',!pts);
  // Weniger ist mehr (DBB: wenig reden, viel spielen): eine Zeile Wahl → Lösung, ein Erklärsatz, der Merksatz.
  // Alles Weitere steckt unter „Warum?“ (#fbMore), die Legende hinter „Was bedeuten die Farben?“.
  const fa=$('fbAns'),best=`<span class="best">${svgI('check')}<small>${ok?'Deine Wahl':ch?'Noch besser':'Beste Lösung'}</small><b></b></span>`;
  fa.innerHTML=(ok||!ch?'':`<span class="mine">${svgI('ball')}<b></b></span><span class="arr">→</span>`)+best;
  const bs=fa.querySelectorAll('b');if(ok||!ch)bs[0].textContent=choiceName(sc.ans);else{bs[0].textContent=choiceName(ch);bs[1].textContent=choiceName(sc.ans);}
  $('lgO').textContent=sc.def?'Angreifer':'Mitspieler';$('lgD').textContent=sc.def?'deine Mitspieler':'Verteidiger';
  // Legende in den Trikotfarben wie auf der Karte (drawMini: eigenes Team home, Gegner away)
  $('lgOc').style.background=TEAM[sc.def?'away':'home'].jersey;$('lgDc').style.background=TEAM[sc.def?'home':'away'].jersey;
  let wn=ok?'':wrongNote(sc,ch);if(!ok&&sc.fake)wn+=' Achtung: Ein Verteidiger hat nur so getan, als würde er helfen.';
  // Offen bleibt nur der Merksatz; die Erklärung zur Situation (sc.why) und was die eigene Wahl verhindert hat stehen unter „Warum?“.
  const mo=$('fbMore'),mp=$('fbMoreP');mo.open=false;mp.textContent='';
  const para=(h,t)=>{if(!t)return;const e=document.createElement('p');if(h){const b=document.createElement('b');b.textContent=h;e.append(b);}e.append(t);mp.append(e);};
  para('',sc.why);if(!ok)para(ch===null?'Warum zählt die Zeit?':`Warum nicht „${choiceName(ch)}“?`,wn);
  mo.classList.toggle('hidden',!mp.childNodes.length);
  $('fbFinish').textContent=!G.match&&ok&&sc.finishPlan&&!sc.finishPlan.make
    ?'Auch ein guter Abschluss kann daneben gehen. Deine Entscheidung zählt. ':'';
  $('fbRule').textContent=sc.rule;
  // Legende nur in den ersten Spielen offen, danach auf Antippen
  const lg=PROFILE.games<3;$('lgd').classList.toggle('hidden',!lg);$('lgBtn').classList.toggle('hidden',lg);
  $('fbQi').innerHTML='<use href="#i-help"/>';
  if(ok&&!G.replay&&!G.match)setTimeout(()=>confetti(40),150);
  $('nextBtn').innerHTML=(G.round>=G.rounds?(kickComparison?'Zum Vergleich':'Ergebnis'):'Weiter')+svgI('play','fill');
  // Fragen statt fertiger Lösungen (DBB-Leitfaden Minibasketball: Trainer helfen mit Fragen). Erst suchen lassen, dann erklären.
  const q=!G.match&&!ok&&!G.replay?quizOf(sc):null;G.quiz=q;$('fbQ').className='fbq'+(q?'':' hidden');
  $('feedback').querySelector('.card').classList.toggle('quiz',!!q);
  if(q){q.cursor=null;$('fbQt').textContent=q.t;$('fbQs').textContent='Tippe auf der Karte den passenden Kreis an.'+(MOBILE?'':' Mit Pfeiltasten auswählen, mit Enter bestätigen.');drawMini(ch,{quiz:true});
    say([ch===null?'Die Zeit ist um.':'Schau noch mal genau hin.',q.v||q.t,'Tippe auf der Karte auf den richtigen Punkt.'],.35);vRule(sc.rule);}
  else drawMini(ch);
  $('feedback').classList.remove('hidden');
}
function quizOf(sc){const has=r=>G.snap.some(p=>p.role===r);let q=sc.q;
  if(!q){if(sc.def)q={t:'Wo stand dein Gegenspieler?',r:'M'};
    else if(sc.ans.startsWith('pass:'))q=sc.helper&&sc.helper!=='dH'&&has(sc.helper)&&lzOf(sc.play,sc.variant,sc.ans,false)!=='ueberzahl'?{t:'Wer hat ausgeholfen?',r:sc.helper}:{t:'Wer war frei?',r:sc.ans.slice(5)};
    else q={t:'Wo stand dein Verteidiger?',r:'dH'};}
  return has(q.r)?q:null;}
function quizReveal(hit){const q=G.quiz;if(!q)return;G.quiz=null;
  $('fbQ').className='fbq '+(hit===true?'ok':hit===false?'no':'');if(hit===true)$('fbQi').innerHTML='<use href="#i-eye"/>';
  $('fbQt').textContent=hit===true?'Richtig erkannt!':hit===false?'Guter Versuch! Schau auf den Ring.':q.t;
  $('fbQs').textContent=hit===true?'Genau darauf kommt es an. Jetzt die ganze Lösung:':'Hier ist die Lösung:';
  $('feedback').querySelector('.card').classList.remove('quiz');drawMini(G.choice,{hl:q.r});
  if(hit===true)confetti(18);
  // Danach der Merksatz: das, was vom Spielzug hängen bleiben soll (Sprachdatei über VOICE, sonst still)
  say((hit===true?['Richtig erkannt!']:hit===false?['Guter Versuch! Schau auf den Ring.']:['Hier ist die Lösung:']).concat(G.sc.rule||[]),hit===true?.25:0);}
// Erst antworten, dann weiter: Kinder sollen die Frage nicht wegdrücken (DBB-Leitfaden: Fragen statt Lösungen).
// Weiter bleibt gesperrt, bis auf der Karte ein Spieler angetippt wurde; ein falscher Tipp zeigt auch die Lösung.
function quizNudge(t){const f=$('fbQ');t=t||'Erst die Frage beantworten: Tippe auf der Karte auf einen Spieler.';$('fbQs').textContent=t;say([t],.1);
  f.classList.remove('nudge');void f.offsetWidth;f.classList.add('nudge');}
$('mini').addEventListener('pointerdown',e=>{
  const q=G.quiz;if(!q||G.phase!=='feedback'||e.button!==0)return;
  const m=$('mini'),r=m.getBoundingClientRect(),k=Math.min(r.width/m.width,r.height/m.height);
  const x=e.clientX-r.left-(r.width-m.width*k)/2,y=e.clientY-r.top-(r.height-m.height*k)/2;
  // Auch bei kleiner Karte mindestens 24 CSS-Pixel Radius. Der nächste Kreis gewinnt.
  let best=null,dist=Math.max(24,48*k);
  for(const marker of miniMarkers(true)){
    const d=Math.hypot(marker.x*k-x,marker.y*k-y);
    if(d<=dist){dist=d;best=marker.p;}
  }
  if(!best)return quizNudge('Tippe direkt auf einen Spieler.');
  quizReveal(best.role===q.r);
});
// Langer Pass: ganzes Feld auf schmalerer Zeichenfläche (368 px), sonst nur das Halbfeld (640 px)
function miniFar(){return!!(G.snap&&G.snap.some(p=>p.z<-10.8&&(p.role==='H'||p.sel)));}
// Halbfeld: Maßstab fest (wie früher bei 12,2 m Tiefe), der Ausschnitt endet aber knapp hinter dem tiefsten Spieler.
// Die Karte wird dadurch flacher und auf dem Handy breiter, die Spieler größer. Größe setzt drawMini, miniMap liest sie.
const MINI_ZR=446/12.2;
function miniDepth(){let d=8.6;(G.snap||[]).forEach(p=>{if(p.z>-10.8)d=Math.max(d,BASE-p.z+1.5);});(G.sc&&G.sc.spots||[]).forEach(sp=>d=Math.max(d,BASE-sp.z+1.3));return Math.min(12.2,d);}
function miniMap(){const m=$('mini'),far=miniFar(),w=far?368:640,h=m.height,zr=far?(h-34)/28.4:MINI_ZR,S=far?zr*1.3:w/(G.sc&&G.sc.wideMini?17:15.6);return{sx:x=>w/2+x*S,sz:z=>26+(BASE-z)*zr,S,zr,far,w};}
// Nur für die Frage eng stehende Kreise trennen. Zeichnung und Trefferprüfung
// verwenden dieselben Mittelpunkte, die Positionen der Lösung bleiben unverändert.
function miniMarkers(quiz){
  const {sx,sz,far,w}=miniMap(),h=$('mini').height;
  const markers=G.snap.filter(p=>far||p.z>=-10.8).map(p=>({p,x:sx(p.x),y:sz(p.z)}));
  if(!quiz)return markers;
  const gap=54; // Zwei Kreise mit je 22 px Radius und 10 px Zwischenraum.
  for(let n=0;n<6;n++){
    for(let i=0;i<markers.length;i++)for(let j=0;j<i;j++){
      const a=markers[i],b=markers[j],dx=a.x-b.x,dy=a.y-b.y,d=Math.hypot(dx,dy);
      if(d>=gap)continue;
      const shift=(gap-d)/2,x=d?shift*dx/d:shift,y=d?shift*dy/d:0;
      a.x+=x;a.y+=y;b.x-=x;b.y-=y;
    }
    for(const a of markers){a.x=clamp(a.x,24,w-24);a.y=clamp(a.y,24,h-24);}
  }
  return markers;
}
// halo: heller Rand unter den Pfeilen, sonst verschwinden sie im neuen Look auf der petrolfarbenen Zone
const MINI=NEU?{halo:'#fbf7ef',wood:'#e59a66',area:'rgba(150,60,20,.14)',own:'#ffc928',pick:'#2f6fd0',best:'#1f9a5c'}:{wood:'#d29b5f',area:'rgba(150,80,25,.18)',own:'#ffd23d',pick:'#6ea8ff',best:'#16c060'};
function drawMini(choice,o){o=o||{};
  {const m=$('mini'),far=miniFar(),ww=far?368:640,hh=far?480:Math.round(34+miniDepth()*MINI_ZR);if(m.width!==ww)m.width=ww;if(m.height!==hh)m.height=hh;m.parentNode.style.setProperty('--ar',ww+'/'+hh);}
  const m=$('mini'),c=m.getContext('2d'),w=m.width,h=m.height,{S,zr,sx,sz,far}=miniMap();
  c.fillStyle=far?'#10141f':MINI.wood;c.fillRect(0,0,w,h);
  if(far){c.fillStyle=MINI.wood;c.fillRect(sx(-HW),sz(BASE),2*HW*S,sz(-26.425)-sz(BASE));c.strokeStyle='#fff';c.lineWidth=3;
    c.beginPath();c.moveTo(sx(-HW),sz(-12.425));c.lineTo(sx(HW),sz(-12.425));c.stroke();c.beginPath();c.ellipse(sx(0),sz(-12.425),1.8*S,1.8*zr,0,0,7);c.stroke();
    c.fillStyle=COURT_ZONE;c.fillRect(sx(-2.45),sz(-20.625),4.9*S,sz(-26.425)-sz(-20.625));c.strokeRect(sx(-2.45),sz(-20.625),4.9*S,sz(-26.425)-sz(-20.625));
    c.strokeStyle='#ff6a1a';c.lineWidth=3;c.beginPath();c.arc(sx(0),sz(-24.85),6,0,7);c.stroke();}
  c.fillStyle=MINI.area;c.beginPath();c.moveTo(sx(-TC),sz(BASE));for(let i=0;i<=40;i++){const a=lerp(-TA,TA,i/40);c.lineTo(sx(Math.sin(a)*R3),sz(-Math.cos(a)*R3));}c.lineTo(sx(TC),sz(BASE));c.fill();
  c.fillStyle=COURT_ZONE;c.fillRect(sx(-2.45),sz(BASE),4.9*S,sz(-4.225)-sz(BASE));
  c.strokeStyle='#fff';c.lineWidth=3;c.strokeRect(sx(-2.45),sz(BASE),4.9*S,sz(-4.225)-sz(BASE));
  c.beginPath();c.moveTo(sx(-TC),sz(BASE));for(let i=0;i<=40;i++){const a=lerp(-TA,TA,i/40);c.lineTo(sx(Math.sin(a)*R3),sz(-Math.cos(a)*R3));}c.lineTo(sx(TC),sz(BASE));c.stroke();
  c.beginPath();c.ellipse(sx(0),sz(-4.225),1.8*S,1.8*zr,0,0,Math.PI*2);c.stroke();
  c.strokeStyle='#ff6a1a';c.lineWidth=4;c.beginPath();c.arc(sx(0),sz(0),8,0,7);c.stroke();
  c.strokeStyle='#222';c.lineWidth=5;c.beginPath();c.moveTo(sx(-.9),sz(.375));c.lineTo(sx(.9),sz(.375));c.stroke();
  const snap=G.snap,me=snap.find(p=>p.role==='H');
  const off=!!G.sc.outcome&&!G.sc.def&&!G.sc.onBall;
  const markers=miniMarkers(o.quiz),spots=miniSpots(markers,o.quiz?22:18,w,h);
  const arrow=(a,col,dash)=>{if(MINI.halo)drawArrow(a,MINI.halo,false,5);drawArrow(a,col,dash,0);};
  const drawArrow=(a,col,dash,wide)=>{const head=()=>{c.closePath();c.fill();if(wide){c.lineWidth=wide;c.lineJoin='round';c.stroke();}};
    if(a==='shot'&&off&&G.sc.shotDir!=='stay'&&!G.sc.shotTo){const bo=snap.find(p=>p.ball)||me,an=Math.atan2(sz(bo.z)-sz(me.z),sx(bo.x)-sx(me.x))+(G.sc.shotDir==='away'?Math.PI:0);
      c.strokeStyle=col;c.fillStyle=col;c.lineWidth=6+wide;c.setLineDash(dash?[12,9]:[]);const x0=sx(me.x),y0=sz(me.z),ex=x0+Math.cos(an)*46,ey=y0+Math.sin(an)*46;
      c.beginPath();c.moveTo(x0+Math.cos(an)*20,y0+Math.sin(an)*20);c.lineTo(ex,ey);c.stroke();c.setLineDash([]);
      c.beginPath();c.moveTo(ex+Math.cos(an)*14,ey+Math.sin(an)*14);c.lineTo(ex+Math.cos(an+2.4)*14,ey+Math.sin(an+2.4)*14);c.lineTo(ex+Math.cos(an-2.4)*14,ey+Math.sin(an-2.4)*14);head();return;}
    if(a==='throw'||(a==='shot'&&!G.sc.shotTo)){c.strokeStyle=col;c.lineWidth=5+wide;c.setLineDash(dash?[10,8]:[]);c.beginPath();c.arc(sx(me.x),sz(me.z),28,0,7);c.stroke();c.setLineDash([]);return;}
    let tg=a==='drive'?(G.sc.driveTo||{x:0,z:-.8}):a==='shot'?G.sc.shotTo:a.startsWith('spot:')?spots.find(p=>'spot:'+p.id===a):snap.find(p=>p.role===a.slice(5));if(!tg)return;
    const px=a.startsWith('spot:'),x0=sx(me.x),y0=sz(me.z),x1=px?tg.x:sx(tg.x),y1=px?tg.y:sz(tg.z);
    if(px&&Math.hypot(x1-x0,y1-y0)<64)return; // Position direkt neben dir: Der farbige Rand reicht
    const an=Math.atan2(y1-y0,x1-x0),L=Math.hypot(x1-x0,y1-y0)-24,ex=x0+Math.cos(an)*L,ey=y0+Math.sin(an)*L;
    c.strokeStyle=col;c.fillStyle=col;c.lineWidth=6+wide;c.setLineDash(dash?[12,9]:[]);c.beginPath();c.moveTo(x0+Math.cos(an)*20,y0+Math.sin(an)*20);c.lineTo(ex,ey);c.stroke();c.setLineDash([]);
    c.beginPath();c.moveTo(ex+Math.cos(an)*14,ey+Math.sin(an)*14);c.lineTo(ex+Math.cos(an+2.4)*14,ey+Math.sin(an+2.4)*14);c.lineTo(ex+Math.cos(an-2.4)*14,ey+Math.sin(an-2.4)*14);head();};
  if(!o.quiz){if(choice&&choice!==G.sc.ans)arrow(choice,MINI.pick,true);
    arrow(G.sc.ans,MINI.best,false);}
  if(o.hl){const t=markers.find(m=>m.p.role===o.hl);if(t){c.strokeStyle=MINI.own;c.lineWidth=5;c.setLineDash([9,7]);c.beginPath();c.arc(t.x,t.y,30,0,7);c.stroke();c.setLineDash([]);}}
  c.textAlign='center';c.textBaseline='middle';
  markers.forEach(({p,x,y})=>{const isMe=p===me,C=TEAM[p.team===me.team?'home':'away'];
    const numbered=isMe||p.team==='off';
    c.fillStyle=isMe?MINI.own:C.jersey;c.beginPath();c.arc(x,y,o.quiz?22:numbered?18:14,0,7);c.fill();c.strokeStyle=!isMe&&p.team===me.team?CLUB_NAVY:'#fff';c.lineWidth=numbered?3:2;c.stroke();
    if(numbered){c.fillStyle=isMe?'#201600':C.number;c.font=o.quiz?'900 20px Nunito,Arial,sans-serif':'900 17px Nunito,Arial,sans-serif';c.fillText(isMe?'DU':p.num,x,y+1);}
    if(p.ball){c.fillStyle='#ff7a1a';c.strokeStyle='#3a1500';c.lineWidth=2;c.beginPath();c.arc(x+15,y-14,8,0,7);c.fill();c.stroke();}});
  // Positionen A/B/C wie die Schilder im Feld (weiß, lila), über den Spielern; Rand der Lösung grün, der eigenen Wahl blau
  spots.forEach(({id,x,y})=>{const a='spot:'+id,mark=!o.quiz&&(a===G.sc.ans?MINI.best:a===choice?MINI.pick:null);c.fillStyle='#fff';c.strokeStyle=mark||'#5b35d0';c.lineWidth=mark?6:4;c.beginPath();c.arc(x,y,15,0,7);c.fill();c.stroke();
    c.fillStyle='#4b2bc4';c.font='900 18px Nunito,Arial,sans-serif';c.fillText(id,x,y+1);});
}
// Steht ein Spieler auf der Position, rückt der Buchstabe auf den nächsten freien Platz daneben.
function miniSpots(markers,r,w,h){
  const {sx,sz}=miniMap(),out=[];
  (G.sc.spots||[]).forEach(sp=>{
    const x0=sx(sp.x),y0=sz(sp.z);let best=null;
    for(let k=0;k<6&&!best;k++)for(let i=0;i<(k?16:1);i++){
      const a=i*Math.PI/8,x=x0+Math.cos(a)*k*9,y=y0+Math.sin(a)*k*9;
      if(x<20||y<20||x>w-20||y>h-20)continue;
      if(markers.every(m=>Math.hypot(m.x-x,m.y-y)>=r+17)&&out.every(m=>Math.hypot(m.x-x,m.y-y)>=36)){best={id:sp.id,x,y};break;}
    }
    out.push(best||{id:sp.id,x:x0,y:y0});
  });
  return out;
}

// ================= Ergebnis =================
function showSummary(){
  G.phase='summary';$('hud').classList.add('hidden');$('bottom').classList.add('hidden');
  const n=G.results.length,ok=G.results.filter(r=>r.ok).length;
  const rts=G.results.filter(r=>r.rt!=null).map(r=>r.rt),avg=rts.length?rts.reduce((a,b)=>a+b,0)/rts.length:0;
  $('sCorrect').textContent=`${ok}/${n}`;$('sRt').textContent=avg.toFixed(1).replace('.',',')+'s';$('sScore').textContent=G.score;
  const q=ok/n,role=(GIRL?{pg:'Spielmacherin',wing:'Flügelspielerin',center:'Centerin',def:'Verteidigerin',mix:'Spielerin'}:{pg:'Spielmacher',wing:'Flügelspieler',center:'Center',def:'Verteidiger',mix:'Spieler'})[G.pos];
  $('sumTitle').textContent=q===1?`${role}-Legende!`:q>=.8?`${GIRL?'Starke':'Starker'} ${role}!`:q>=.6?'Gut gemacht!':'Dranbleiben, das wird!';
  const st=q>=.9?3:q>=.7?2:q>=.4?1:0;$('sStars').innerHTML=[0,1,2].map(i=>svgI('star','fill'+(i<st?' on':''))).join('');
  $('sumTxt').textContent=q===1?'Alles richtig gelesen. Versuch das nächste Level!':q>=.8?'Du liest die Verteidigung schon richtig gut.':q>=.6?'Schon ordentlich. Achte besonders darauf, wer hilft.':'Schau dir die Tipps nochmal an und probier es gleich wieder.';
  const cat=[['Zum Korb (mit Ball)',r=>r.ans==='drive'&&!r.off],['Pass zum freien Mitspieler',r=>r.ans.startsWith('pass:')],['Selbst werfen',r=>r.ans==='shot'&&!r.off],['Ohne Ball: zum Korb laufen',r=>r.ans==='drive'&&r.off],['Ohne Ball: Ball fordern / Platz lassen',r=>r.ans==='shot'&&r.off]];
  const rowH=(label,rs)=>{if(!rs.length)return'';const k=rs.filter(r=>r.ok).length;return`<div class="br"><span>${label}</span><span style="color:${k===rs.length?'#7ff0ad':k?'#ffc83d':'#9fc3ff'}">${k}/${rs.length}</span></div>`;};
  const played=[...new Set(G.results.map(r=>r.play))];
  $('sBreak').innerHTML='<div class="sec-t">Nach Lernziel</div>'+Object.keys(LZ).map(k=>rowH(svgI(LZ[k].i)+LZ[k].n,G.results.filter(r=>lzKeys(r).includes(k)))).join('')+
    '<div class="sec-t">Nach Situation</div>'+played.map(p=>rowH(PLAYS[p].name,G.results.filter(r=>r.play===p))).join('')+(G.results.some(r=>r.def)?'':'<div class="sec-t">Nach Entscheidung</div>'+cat.map(([l,f])=>rowH(l,G.results.filter(f))).join(''));
  const key=bestKey(),prev=+(store.get(key)||0);
  if(G.score>prev){store.set(key,G.score);$('sBest').innerHTML=svgI('star','fill')+(prev?`Neuer Rekord! (vorher ${prev})`:'Erster Rekord gesetzt!');if(st)setTimeout(()=>confetti(60),400);}
  else $('sBest').textContent=`Dein Rekord mit diesen Einstellungen: ${prev}`;
  finishHomework(ok,n);
  const res=recordGame({n,ok,stars:st,mode:G.mode,level:G.level,record:G.score>prev&&prev>0,fast:G.results.some(r=>r.ok&&r.rt!=null&&r.rt<1)}),L=lvlOf(PROFILE.xp);
  $('sXpLv').textContent=L.name;$('sXpN').textContent='+'+res.xp+' XP';$('sXpBar').style.width='0';setTimeout(()=>$('sXpBar').style.width=(L.f*100)+'%',300);
  $('cardNum').textContent=PROFILE.num;
  if(res.neu.length||res.up)setTimeout(()=>{if(G.phase==='summary')showUnlock(res);},900); // nicht über die nächste Runde legen
  const ng=nextGoal();$('sGoal').classList.toggle('hidden',!ng);
  if(ng)$('sGoal').innerHTML=`<span class="medal" style="--mc:${ng.b.c}">${svgI(ng.b.i)}</span><div><small>Nächstes Abzeichen</small><b>${ng.b.n}</b> · ${ng.pr.c} von ${ng.pr.g}${bpBar(ng.pr)}</div>`;
  G.nextLv=st===3&&G.level<3&&!G.theme?G.level+1:0;
  $('againBtn').innerHTML=G.nextLv?svgI('up')+'Weiter: '+LVN[G.nextLv-1]:svgI('replay')+'Nochmal';
  $('menuBtn').classList.toggle('ico',!!G.nextLv);$('menuBtn').innerHTML=svgI('home')+(G.nextLv?'':'Hauptmenü');
  if(G.first){G.first=false;G.rounds=10;}
  $('sSave').classList.toggle('hidden',!needSave());
  G.saved=false;$('nameIn').readOnly=false;$('nameIn').value=store.get('pgt_name')||'';$('saveBtn').disabled=false;$('saveBtn').innerHTML='Eintragen';$('nameRow').classList.remove('hidden');
  if(!autoScore())showBoardIn($('sBoard'),{pos:G.pos,mode:G.mode,level:G.level},null,null,G.task?.team||TEAMID);
  $('summary').classList.remove('hidden');
}

