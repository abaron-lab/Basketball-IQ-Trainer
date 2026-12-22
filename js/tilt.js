// Probe: Die Kamera schwenkt leicht nach links oder rechts, wenn man Handy oder Tablet kippt (Lagesensor, Schalter #tilt im Menü, anfangs aus).
// Teil des Spiels: Alle Dateien in js/ sind normale Skripte (kein Build), Reihenfolge wie in index.html.
// Wirkt nur im Anlauf und nach der Entscheidung. Vor dem Entscheidungsstopp geht der Versatz auf genau null, damit
// Schilder, Pfeile und Tippziele unverändert bleiben. Die Sensorwerte werden nur für das nächste Bild benutzt, nie gespeichert.

// x: größter Versatz zur Seite in Metern, pan: größter Schwenk zur selben Seite (rad, rund 2°). Beides zusammen zeigt dort
// etwas mehr Spielfeld. Waagerecht um die Senkrechte, damit das Bild nicht kippt; vor und zurück kippen bewirkt nichts.
// full: Kippwinkel (rad) bis fast zum vollen Ausschlag, home: Sekunden, bis die aktuelle Haltung wieder die Mitte ist
const TILT={x:.25,pan:.035,full:.24,ease:7,home:2.5,fade:.6,wait:1500};
const TILT_CAN=MOBILE&&!stillCam&&typeof DeviceOrientationEvent!=='undefined';
let tiltOn=false,tiltSeen=false,tiltRef=null,tiltW=0,tiltPos=null,tiltTimer=0;
const tiltNow=new T3.Quaternion(),tiltOut={x:0},tiltUp=new T3.Vector3(0,1,0),tiltE=new T3.Euler(),tiltQ=new T3.Quaternion(),tiltV=new T3.Vector3(),
  tiltBase={p:new T3.Vector3(),q:new T3.Quaternion()},tiltSet={p:new T3.Vector3(),q:new T3.Quaternion()};

function tiltEvent(e){
  if(e.beta==null||e.gamma==null)return;
  const r=Math.PI/180;
  // Als Drehung rechnen, nicht mit einzelnen Winkeln: Aufrecht gehalten springen beta und gamma, die Drehung nicht.
  tiltNow.setFromEuler(tiltE.set(e.beta*r,e.gamma*r,(e.alpha||0)*r,'ZXY'));
  if(!tiltSeen){tiltSeen=true;tiltRef=null;tiltNote('');}
}
// Seitliches Kippen gegenüber der gewohnten Haltung, −1 (links) bis 1 (rechts), in Bildschirmrichtung. Die Mitte wandert langsam mit.
function tiltRead(dt){
  if(!tiltSeen)return 0;
  if(!tiltRef)tiltRef=tiltNow.clone();
  if(tiltRef.angleTo(tiltNow)>1)tiltRef.copy(tiltNow); // hingelegt oder gedreht: neue Mitte
  tiltRef.slerp(tiltNow,1-Math.exp(-dt/TILT.home));
  const q=tiltQ.copy(tiltRef).invert().multiply(tiltNow),s=q.w<0?-2:2,vx=q.x*s,vy=q.y*s;
  const a=(screen.orientation?.angle??window.orientation??0)*Math.PI/180,c=Math.cos(a),n=Math.sin(a);
  // Nach rechts gekippt (rechte Kante weg vom Gesicht) → rechts mehr sehen
  return Math.tanh((vx*n+vy*c)/TILT.full*1.5);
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
  tiltOut.x=lerp(tiltOut.x,t,k);
  // Weich hinein und in der Auswertung weich hinaus. Vor dem Stopp führt tiltTarget, dort muss es pünktlich null sein.
  tiltW=G.phase==='feedback'&&!guide?Math.max(0,tiltW-dt/TILT.fade):Math.min(to,tiltW+dt/TILT.fade);
  const w=smooth(tiltW);if(!w)return;
  tiltBase.p.copy(cam.position);tiltBase.q.copy(cam.quaternion);
  const x=tiltOut.x*w;
  cam.position.add(tiltV.set(x*TILT.x,0,0).applyQuaternion(cam.quaternion));
  // In der Halle bleiben (CAM_BOX in Weltkoordinaten, z ist in three.js gespiegelt)
  const P=cam.position,B=tiltBase.p,X=Math.max(CAM_BOX.x,Math.abs(B.x)),Y=Math.max(camTop(),B.y);
  P.x=clamp(P.x,-X,X);P.y=clamp(P.y,Math.min(1,B.y),Y);P.z=clamp(P.z,Math.min(-CAM_BOX.zMax,B.z),Math.max(-CAM_BOX.zMin,B.z));
  cam.quaternion.premultiply(tiltQ.setFromAxisAngle(tiltUp,-x*TILT.pan));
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
