// Probe: Die Kamera bewegt sich leicht mit, wenn man Handy oder Tablet kippt (Lagesensor, Schalter #tilt im Menü, anfangs aus).
// Teil des Spiels: Alle Dateien in js/ sind normale Skripte (kein Build), Reihenfolge wie in index.html.
// Wirkt nur im Anlauf und nach der Entscheidung. Vor dem Entscheidungsstopp geht der Versatz auf genau null, damit
// Schilder, Pfeile und Tippziele unverändert bleiben. Die Sensorwerte werden nur für das nächste Bild benutzt, nie gespeichert.

// x/y: größter Versatz der Kamera in Metern, dist: Abstand des Drehpunkts vor der Kamera (0,26 m auf 9 m ≈ 1,7°),
// full: Kippwinkel (rad) bis fast zum vollen Ausschlag, home: Sekunden, bis die aktuelle Haltung wieder die Mitte ist
const TILT={x:.26,y:.15,dist:9,full:.24,ease:7,home:2.5,fade:.6,wait:1500};
const TILT_CAN=MOBILE&&!stillCam&&typeof DeviceOrientationEvent!=='undefined';
let tiltOn=false,tiltSeen=false,tiltRef=null,tiltW=0,tiltPos=null,tiltTimer=0;
const tiltNow=new T3.Quaternion(),tiltOut={x:0,y:0},tiltE=new T3.Euler(),tiltQ=new T3.Quaternion(),tiltV=new T3.Vector3(),
  tiltBase={p:new T3.Vector3(),q:new T3.Quaternion()},tiltSet={p:new T3.Vector3(),q:new T3.Quaternion()};

function tiltEvent(e){
  if(e.beta==null||e.gamma==null)return;
  const r=Math.PI/180;
  // Als Drehung rechnen, nicht mit einzelnen Winkeln: Aufrecht gehalten springen beta und gamma, die Drehung nicht.
  tiltNow.setFromEuler(tiltE.set(e.beta*r,e.gamma*r,(e.alpha||0)*r,'ZXY'));
  if(!tiltSeen){tiltSeen=true;tiltRef=null;tiltNote('');}
}
// Kippen gegenüber der gewohnten Haltung, −1 bis 1, in Bildschirmrichtung. Die Mitte wandert langsam mit.
function tiltRead(dt){
  if(!tiltSeen)return{x:0,y:0};
  if(!tiltRef)tiltRef=tiltNow.clone();
  if(tiltRef.angleTo(tiltNow)>1)tiltRef.copy(tiltNow); // hingelegt oder gedreht: neue Mitte
  tiltRef.slerp(tiltNow,1-Math.exp(-dt/TILT.home));
  const q=tiltQ.copy(tiltRef).invert().multiply(tiltNow),s=q.w<0?-2:2,vx=q.x*s,vy=q.y*s;
  const a=(screen.orientation?.angle??window.orientation??0)*Math.PI/180,c=Math.cos(a),n=Math.sin(a);
  // Wie ein Blick durchs Fenster: rechte Kante weg vom Gesicht → man schaut von links hinein
  return{x:-Math.tanh((vx*n+vy*c)/TILT.full*1.5),y:Math.tanh((vx*c-vy*n)/TILT.full*1.5)};
}
// Anteil des Versatzes: 0 im Entscheidungsbild, in der Wiederholung und in Menüs
function tiltTarget(){
  if(!tiltOn||!tiltSeen||guide||!G.sc)return 0;
  if(G.phase==='outcome')return 1;
  return G.phase==='approach'?clamp((G.sc.T-TAPE_STOP/2-.1-G.t)/TILT.fade,0,1):0;
}
// updCam rechnet immer ohne Versatz weiter: Vorher wird er zurückgenommen, sonst würde er sich im Jubelbild aufaddieren.
function tiltUndo(){
  if(tiltPos&&cam.position.equals(tiltSet.p)&&cam.quaternion.equals(tiltSet.q)){cam.position.copy(tiltBase.p);cam.quaternion.copy(tiltBase.q);}
  tiltPos=null;
}
function tiltCam(dt){
  if(!tiltOn&&!tiltW)return;
  const t=tiltRead(dt),k=1-Math.exp(-dt*TILT.ease),to=tiltTarget();
  tiltOut.x=lerp(tiltOut.x,t.x,k);tiltOut.y=lerp(tiltOut.y,t.y,k);
  // Weich hinein und in der Auswertung weich hinaus. Vor dem Stopp führt tiltTarget, dort muss es pünktlich null sein.
  tiltW=G.phase==='feedback'&&!guide?Math.max(0,tiltW-dt/TILT.fade):Math.min(to,tiltW+dt/TILT.fade);
  const w=smooth(tiltW);if(!w)return;
  tiltBase.p.copy(cam.position);tiltBase.q.copy(cam.quaternion);
  const x=tiltOut.x*TILT.x*w,y=tiltOut.y*TILT.y*w;
  cam.position.add(tiltV.set(x,y,0).applyQuaternion(cam.quaternion));
  // In der Halle bleiben (CAM_BOX in Weltkoordinaten, z ist in three.js gespiegelt)
  const P=cam.position,B=tiltBase.p,X=Math.max(CAM_BOX.x,Math.abs(B.x)),Y=Math.max(camTop(),B.y);
  P.x=clamp(P.x,-X,X);P.y=clamp(P.y,Math.min(1,B.y),Y);P.z=clamp(P.z,Math.min(-CAM_BOX.zMax,B.z),Math.max(-CAM_BOX.zMin,B.z));
  // Zum Drehpunkt zurückschauen: Nahe Spieler verschieben sich gegen die Halle, die Bildmitte bleibt
  cam.quaternion.multiply(tiltQ.setFromEuler(tiltE.set(-Math.atan(y/TILT.dist),Math.atan(x/TILT.dist),0,'YXZ')));
  tiltSet.p.copy(cam.position);tiltSet.q.copy(cam.quaternion);tiltPos=true;
}

// ================= Schalter =================
function tiltNote(t){$('tiltNote').textContent=t;$('tiltNote').classList.toggle('hidden',!t);}
function tiltStop(note){tiltOn=false;clearTimeout(tiltTimer);removeEventListener('deviceorientation',tiltEvent);$('tilt').checked=false;tiltNote(note||'');}
// iPhone/iPad: Safari fragt nach Erlaubnis, aber nur direkt nach einem Antippen. Android fragt in der Regel nicht.
async function tiltStart(){
  tiltOn=true;tiltSeen=false;tiltNote('');$('tilt').checked=true;
  const ask=DeviceOrientationEvent.requestPermission;
  if(ask){
    let ok='denied';
    try{ok=await ask.call(DeviceOrientationEvent);}catch(e){}
    if(!tiltOn)return;
    if(ok!=='granted'){store.set('pgt_tilt','0');tiltStop('Dafür braucht das Spiel deine Erlaubnis. Schließ Safari ganz und schalte es danach noch mal ein.');return;}
  }
  addEventListener('deviceorientation',tiltEvent);
  clearTimeout(tiltTimer);
  tiltTimer=setTimeout(()=>{if(tiltOn&&!tiltSeen)tiltStop('Dein Gerät meldet gerade keine Bewegung.');},TILT.wait);
}
if(TILT_CAN){
  $('tiltRow').classList.remove('hidden');
  $('tilt').onchange=e=>{store.set('pgt_tilt',e.target.checked?'1':'0');if(e.target.checked)tiltStart();else tiltStop();};
  if(store.get('pgt_tilt')==='1'){
    $('tilt').checked=true;
    // Die Erlaubnis gilt in Safari nicht dauerhaft. Beim ersten Antippen noch einmal holen, meist ohne neue Frage.
    if(DeviceOrientationEvent.requestPermission)addEventListener('click',e=>{if(!e.target.closest?.('#tiltRow')&&!tiltOn&&store.get('pgt_tilt')==='1')tiltStart();},{once:true,capture:true});
    else tiltStart();
  }
  const turned=()=>{tiltRef=null;};
  addEventListener('orientationchange',turned);screen.orientation?.addEventListener?.('change',turned);
}
