// Spielzustand, Lernziele (LZ), Spielerprofil und Abzeichen, Wegpunkte, Ball-Logik (Pässe, Flug, freier Ball).
// Teil des Spiels: Alle Dateien in js/ sind normale Skripte (kein Build), Reihenfolge wie in index.html.

// ================= Spielzustand =================
const G={ts:1,stopElapsed:null,slowT:0,wave:-9,phase:'menu',theme:null,task:null,pos:'pg',level:1,mode:4,noLimit:false,round:0,rounds:10,score:0,streak:0,bestStreak:0,results:[],sc:null,t:0,dStart:0,win:4,timers:[],replay:false,choice:null,snap:null,bag:[],plays:['top','break','wing','backdoor'],excite:0,saved:false};
const WIN=[4,2.5,1.8];
// Lernziele: Begriffe aus dem DBB-Leitfaden Minibasketball (Kap. 7.2), dazu „Guter Wurf“ (DBB-Spielkonzeption: Wofür spielen wir?)
// und „Mann-Mann-Verteidigung“ (Miniregeln: MMV-Pflicht). Quellen siehe Info-Seite und docs/TRAINER.md.
const LZ={luecke:{n:'Lücke erkennen',s:'Lücke',i:'up'},umspielen:{n:'Gegenspieler umspielen',s:'1 gegen 1',i:'spin'},ueberzahl:{n:'Überzahl nutzen',s:'Überzahl',i:'bolt'},
  lauf:{n:'In den Lauf passen',s:'In den Lauf',i:'cut'},zusammen:{n:'Zusammenspiel',s:'Zusammen',i:'pass'},anbieten:{n:'Anbieten und Orientieren',s:'Anbieten',i:'eye'},
  wurf:{n:'Guter Wurf',s:'Wurf',i:'ball'},vert:{n:'Mann-Mann-Verteidigung',s:'Abwehr',i:'shield'}};
// Zuordnung nach dem, was gelesen werden muss:
// - Lücke erkennen: Raum und Helfer lesen. Kommt keine Hilfe, ist der Weg frei (Lücke zum Durchschlüpfen),
//   oder ein Mitspieler steht in der Lücke zwischen zwei Verteidigern (Lücke für einen Pass, Leitfaden Kap. 3.1).
// - Gegenspieler umspielen: den eigenen Verteidiger lesen (steht neben dir statt vor dir, kommt mit Schwung angerannt).
// - Guter Wurf (Wurfauswahl): Ist Werfen richtig, zählt die Runde dazu. Wer wirft, obwohl Korbleger oder Pass besser waren,
//   bekommt zusätzlich einen Fehlversuch bei „Guter Wurf“ (lz2, siehe resolve), z. B. „lieber Korbleger als weiter Wurf“.
const LZ_OVR={'break':'ueberzahl',wbreak:'ueberzahl',two:'ueberzahl','backdoor:cut':'lauf','chigh:backdoor':'lauf','chigh:drive':'umspielen','wcatch:drive':'umspielen',
  'xpass:fly':'umspielen','give:cut':'zusammen','rimrun:run':'ueberzahl','swing:gap':'luecke','swing:drive':'umspielen',
  'plong:longL':'lauf','plong:longR':'lauf','plong:drive':'ueberzahl','clong:longL':'lauf','clong:longR':'lauf',crun:'ueberzahl',p2on1:'ueberzahl','pback:fly':'umspielen','inb:back':'lauf',p3on1:'ueberzahl',cturn:'umspielen','ptrail:lay':'ueberzahl','ptrail:hold':'luecke','wpass:cut':'zusammen'};
function lzOf(play,variant,ans,off){if(PLAYS[play]&&PLAYS[play].pos==='def')return'vert';const o=LZ_OVR[play+':'+variant]||LZ_OVR[play];if(o)return o;
  if(off)return'anbieten';if(ans.startsWith('pass:'))return'zusammen';return ans==='drive'?'luecke':'wurf';}
// Falscher Wurf (mit Ball): zählt zusätzlich als Fehlversuch bei „Guter Wurf“
// noShot: Die orange Taste ist hier kein Wurf (z. B. „Grundlinie“, „Tempo raus“)
function lz2Of(sc,choice,lz,off){if(choice==='throw')return lz!=='wurf'?'wurf':null;return choice==='shot'&&sc.ans!=='shot'&&!off&&!sc.def&&!sc.noShot&&lz!=='wurf'?'wurf':null;}
const lzKeys=r=>r.lz2?[r.lz,r.lz2]:[r.lz];
// ================= Spielerprofil =================
const PK='pgt_profile';
function jparse(v){try{return JSON.parse(v)||{}}catch(e){return{}}}
const PROFILE=Object.assign({age:store.get('pgt_mode')==='5'?'U12':'U10',num:7,skin:2,hair:0,hairC:1,games:0,rounds:0,correct:0,cat:{pass:[0,0],drive:[0,0],shot:[0,0],off:[0,0]},rtS:0,rtN:0,best:0,pos:{},xp:0,badges:{},lz:{}},jparse(store.get(PK)));
PROFILE.cat.def=PROFILE.cat.def||[0,0];PROFILE.lz=PROFILE.lz||{};
if(!PROFILE.uid){PROFILE.uid=Math.random().toString(36).slice(2,10);store.set(PK,JSON.stringify(PROFILE));}
// mt = letzte Änderung (für den Abgleich mit dem Konto, js/account.js)
function saveProf(){PROFILE.mt=Date.now();store.set(PK,JSON.stringify(PROFILE));regSync();if(typeof accDirty==='function')accDirty();}
// Mädchen oder Jungen (PROFILE.g = 'w' | 'm'; fehlt bei alten Profilen = Jungen). ?g=w im Link wählt für neue Spieler vor.
const GURL=(/[?&]g=([wm])(?![a-z])/.exec(location.search)||[])[1]||'';
setGirl(PROFILE.g==='w');
function myLook(){return{skin:PROFILE.skin,hair:PROFILE.hair,hairC:PROFILE.hairC,wrist:true};}
const LEVELS=[[0,'Rookie'],[300,'Talent'],[900,'Starter'],[2000,'Stammspieler'],[4000,'All-Star'],[7000,'Legende']];
function lvlOf(xp){let i=0;while(i<LEVELS.length-1&&xp>=LEVELS[i+1][0])i++;const a=LEVELS[i][0],b=LEVELS[i+1]?LEVELS[i+1][0]:null;return{i,name:LEVELS[i][1],a,b,f:b?(xp-a)/(b-a):1};}
const TIERS=['bronze','bronze','silver','silver','gold','diamond'],TIERN={bronze:'BRONZE',silver:'SILBER',gold:'GOLD',diamond:'DIAMANT'};
function ratings(){const P=PROFILE,acc=a=>(a[0]+1.5)/(a[1]+3),r=a=>Math.round(clamp(30+69*acc(a),30,99));
  const rt=P.rtN?P.rtS/P.rtN:2.4,tempo=Math.round(clamp(99-(rt-.7)*24,30,99));
  const it=[['LESEN',r([P.correct,P.rounds])],['TEMPO',tempo],['PASS',r(P.cat.pass)],['DRIVE',r(P.cat.drive)],['WURF',r(P.cat.shot)],['OHNE BALL',r(P.cat.off)]];
  return{ovr:Math.round(it[0][1]*.4+it[1][1]*.2+(it[2][1]+it[3][1]+it[4][1]+it[5][1])*.1),it};}
const BADGES=[
 {id:'first',n:'Erstes Spiel',d:'Spiele dein erstes Spiel.',i:'play',c:'#4a86ff',t:P=>P.games>=1},
 {id:'perfect',n:'Perfekt',d:'Alle Situationen eines Spiels richtig.',i:'star',c:'#f5b800',t:(P,g)=>g&&g.n>=5&&g.ok===g.n},
 {id:'streak5',n:'Heiße Hand',d:'5 richtige Entscheidungen hintereinander.',i:'flame',c:'#ff8a3d',t:P=>P.best>=5,p:P=>[P.best,5]},
 {id:'streak10',n:'Unaufhaltsam',d:'10 richtige Entscheidungen hintereinander.',i:'flame',c:'#ff4d4d',t:P=>P.best>=10,p:P=>[P.best,10]},
 {id:'fast',n:'Blitzschnell',d:'Richtig entschieden in unter 1 Sekunde.',i:'bolt',c:'#e8c400',t:(P,g)=>g&&g.fast},
 {id:'passer',n:'Passmeister',d:'25 richtige Pässe insgesamt.',i:'pass',c:'#a66bff',t:P=>P.cat.pass[0]>=25,p:P=>[P.cat.pass[0],25]},
 {id:'offball',n:'Ohne Ball stark',d:'10 richtige Entscheidungen ohne Ball.',i:'cut',c:'#1fb5a3',t:P=>P.cat.off[0]>=10,p:P=>[P.cat.off[0],10]},
 {id:'allpos',n:'Allrounder',d:'Spiele auf allen vier Positionen.',i:'tri',c:'#2ecc71',t:P=>['pg','wing','center','def'].every(k=>P.pos[k]),p:P=>[['pg','wing','center','def'].filter(k=>P.pos[k]).length,4]},
 {id:'pro',n:'Profi',d:'3 Sterne auf dem Level Profi.',i:'trophy',c:'#ffa000',t:(P,g)=>g&&g.level===3&&g.stars===3},
 {id:'u12',n:'Großes Feld',d:'3 Sterne im 5 gegen 5.',i:'shield',c:'#3f8cff',t:(P,g)=>g&&g.mode===5&&g.stars===3},
 {id:'games10',n:'Immer dabei',d:'10 Spiele gespielt.',i:'medal',c:'#9aa6bd',t:P=>P.games>=10,p:P=>[P.games,10]},
 {id:'record',n:'Rekordjäger',d:'Deinen eigenen Rekord verbessert.',i:'target',c:'#ff5a8a',t:(P,g)=>g&&g.record},
 {id:'homework',n:'Fleißig',d:'Erledige 5 verschiedene Homework-Aufgaben.',i:'coach',c:'#1fb5a3',t:()=>completedTasks()>=5,p:()=>[completedTasks(),5]}];
function lzRows(z){return Object.keys(LZ).map(k=>{const a=z[k]||[0,0],q=a[1]?a[0]/a[1]:0;
  return`<div class="lzr"><span class="ic">${svgI(LZ[k].i)}</span><span>${LZ[k].n}</span><small>${a[1]?Math.round(q*100)+' % · '+a[0]+'/'+a[1]:'noch nicht geübt'}</small><i><em style="width:${Math.round(q*100)}%"></em></i></div>`;}).join('');}
function bProg(b){if(!b.p)return null;const[c,g]=b.p(PROFILE);return{c:Math.min(c,g),g,f:clamp(c/g,0,1)};}
const bpBar=pr=>pr&&pr.c>0?`<i class="bp"><em style="width:${Math.round(pr.f*100)}%"></em></i>`:'';
// Nächstes Ziel: das offene Abzeichen mit Fortschritt, das am nächsten dran ist
function nextGoal(){let best=null;BADGES.forEach(b=>{if(PROFILE.badges[b.id])return;const pr=bProg(b);if(pr&&pr.c>0&&(!best||pr.f>best.pr.f))best={b,pr};});
  if(!best){const b=BADGES.find(x=>!PROFILE.badges[x.id]&&x.p);if(b)best={b,pr:bProg(b)};}return best;}
// Abzeichen: SVG-Symbol als Rückfall, darüber das Bild aus assets/badges/<id>.webp. Ob es die Bilder gibt, prüft ARTPROBE
// einmal beim Laden (sonst hagelt es 404 bei jedem Öffnen der Karte); fehlt ein einzelnes, merkt sich MEDAL_NO das.
const MEDAL_NO={};let MEDAL_ART=false;
function medalFail(img){MEDAL_NO[img.dataset.b]=1;img.remove();}
function artProbe(src,ok){const im=new Image();im.onload=ok;im.src=src;}
artProbe('assets/badges/first.webp',()=>{MEDAL_ART=true;if(typeof renderStrip==='function')renderStrip();});
// Hintergründe der Spielerkarte (assets/cards/<stufe>.webp): CSS nutzt sie nur mit html.cardart
artProbe('assets/cards/bronze.webp',()=>document.documentElement.classList.add('cardart'));
function medal(b,on,big){return`<span class="medal${on?' on':' off'}${big?' big':''}" style="--mc:${b.c}">${svgI(b.i)}${!MEDAL_ART||MEDAL_NO[b.id]?'':`<img class="medal-img" src="assets/badges/${b.id}.webp" alt="" loading="lazy" decoding="async" data-b="${b.id}" onerror="medalFail(this)">`}${on?'':`<i class="mlock">${svgI('lock')}</i>`}</span>`;}
function recordGame(g){ // nach jedem Spiel: Werte, XP und neue Abzeichen
  const P=PROFILE,before=lvlOf(P.xp).i;P.games++;P.pos[G.pos]=1;
  G.results.forEach(r=>{P.rounds++;if(r.ok)P.correct++;const k=r.def?'def':r.off?'off':r.ans.startsWith('pass:')?'pass':r.ans==='drive'?'drive':'shot';P.cat[k][1]++;if(r.ok)P.cat[k][0]++;if(r.ok&&r.rt!=null){P.rtS+=r.rt;P.rtN++;}
    lzKeys(r).forEach(k=>{const z=P.lz[k]||(P.lz[k]=[0,0]);z[1]++;if(r.ok)z[0]++;});});
  P.best=Math.max(P.best,G.bestStreak);
  const neu=BADGES.filter(b=>!P.badges[b.id]&&b.t(P,g));neu.forEach(b=>P.badges[b.id]=Date.now());
  const xp=Math.round(G.score/10)+neu.length*50;P.xp+=xp;saveProf();
  askPersist();const L=lvlOf(P.xp);return{neu,xp,up:L.i>before?L.name:null};}
function later(t,fn){G.timers.push({t:G.t+t,fn});}
let players=[],ROLE={},GUARD={},Hd=null,HTEAM='off',lookRandom=Math.random;
function role(r){return ROLE[r];}

function addP(r,team,num,o={}){
  const p={act:null,jy:0,role:r,team,num,x:0,z:0,path:null,pt:0,lin:false,spd:0,vx:0,vz:0,ph:R()*6,armsUp:0,drib:0,dside:1,ang:Math.PI,sel:o.sel!==undefined?o.sel:(team==='off'&&r!=='H'),name:o.name||'',key:0,pos:o.pos||(num===7?4:num>=1&&num<=5?num:0),finish:o.finish||'shot'};
  if(r==='H'){num=PROFILE.num;HTEAM=team;}
  else{
    const taken=new Set(players.filter(other=>other.team===team).map(other=>other.num));
    if(team===HTEAM)taken.add(PROFILE.num);
    if(taken.has(num)){num=11;while(taken.has(num))num++;}
  }
  p.num=num;
  p.rig=(GLB.ok?makeGLBRig:makeRig)(team===HTEAM?'home':'away',num,r==='H'?myLook():randLook(lookRandom));scene.add(p.rig.root);p.blobs=[blob(),blob(),blob()];players.push(p);
  if(r!=='H'&&p.rig.glb)p.rig.ph=(1+(players.length%2)*.5+((players.length*.618)%1-.5)*.36)%1; // eigener Schrittrhythmus (linker oder rechter Fuß zuerst, leicht versetzt), sonst laufen alle im Gleichschritt
  ROLE[r]=p;return p;}
function clearPlayers(){hallEvent=null;fanTime=-Infinity;players.forEach(p=>{scene.remove(p.rig.root);p.rig.skeleton?.dispose();p.blobs.forEach(b=>{scene.remove(b);b.material.dispose();});});players=[];ROLE={};GUARD={};HTEAM='off';}
function setPath(p,pts,lin){p.path=pts;p.pt=0;p.lin=!!lin;}
// Höchsttempo einer Figur in m/s (Spitze, nicht Durchschnitt). goTo streckt zu kurze Abschnitte, damit niemand schneller
// läuft (sonst wirbeln die Beine und die Figur rutscht über das Parkett). Mit Glättung (lin=false) liegt die Spitze beim
// 1,5-Fachen des Durchschnitts, bei linearen Wegen kommen Antritt und Bremsen dazu (evalPath). Rückgabe: Ankunftszeit,
// damit Folgeaktionen (Korbleger, Ergebnis) erst dann starten.
const RUN_MAX=7;
// Obergrenze in movePlayers für alles zusammen: geplanter Weg plus Aufholen nach einem Umweg.
const RUN_TOP=7.5;
function goTo(p,list,lin){let x=p.x,z=p.z,t0=0,t1=0;const pts=[[0,x,z]];
  // Aus vollem Lauf ohne neuen Antritt weiter, wenn es ungefähr in dieselbe Richtung geht
  let willRollIn=false;
  if(p.spd>1.5&&list[0]){
    const vx=p.ivx??p.vx,vz=p.ivz??p.vz,vspd=Math.hypot(vx,vz);
    const dx=list[0][1]-p.x,dz=list[0][2]-p.z,d0=Math.hypot(dx,dz);
    if(d0>.2&&vspd>.05&&(dx*vx+dz*vz)/(d0*vspd)>.6)willRollIn=true;
  }
  for(let i=0;i<list.length;i++){const[t,nx,nz]=list[i],d=Math.hypot(nx-x,nz-z);
    const need=lin?(i===0&&willRollIn?d/RUN_MAX:Math.max(d/RUN_MAX+.14,d*4/3/RUN_MAX)):d*1.5/RUN_MAX;
    t1+=Math.max(t-t0,d>.05?need:0);t0=t;x=nx;z=nz;pts.push([t1,nx,nz]);}
  if(willRollIn)pts.rollIn=true;
  setPath(p,pts,lin);return t1;}
function juncVel(P,j){
  const a=P[j-1],b=P[j],c=P[j+1],dt1=b[0]-a[0],dt2=c[0]-b[0];
  if(dt1<=1e-8||dt2<=1e-8)return[0,0];
  const dx1=b[1]-a[1],dz1=b[2]-a[2],dx2=c[1]-b[1],dz2=c[2]-b[2];
  const l1=Math.hypot(dx1,dz1),l2=Math.hypot(dx2,dz2);
  if(l1<1e-5||l2<1e-5)return[0,0];
  const u1x=dx1/l1,u1z=dz1/l1,u2x=dx2/l2,u2z=dz2/l2;
  const cosA=clamp(u1x*u2x+u1z*u2z,.35,1);
  let tx=u1x+u2x,tz=u1z+u2z;const tl=Math.hypot(tx,tz)||1;tx/=tl;tz/=tl;
  const v1=l1/dt1,v2=l2/dt2;
  const vj=Math.min(1.35*v1,1.35*v2,(v1+v2)*.5)*Math.sqrt((1+cosA)*.5);
  return[tx*vj,tz*vj];
}
function linSegVel(P,k){
  const a=P[k],b=P[k+1],dt=b[0]-a[0];
  if(dt<=1e-8)return[0,0];
  const ramp=Math.min(.14/dt,.25),r0=!(P.rollIn&&k===0)&&pathStop(P,k)?ramp:0,r1=!(P.rollOut&&k===P.length-2)&&pathStop(P,k+1)?ramp:0;
  const v=1/(1-(r0+r1)*.5);
  return[(b[1]-a[1])*v/dt,(b[2]-a[2])*v/dt];
}
function linFillet(P,j,t){
  if(j<=0||j>=P.length-1||pathStop(P,j))return null;
  const dt0=P[j][0]-P[j-1][0],dt1=P[j+1][0]-P[j][0];
  const w=Math.min(.06,dt0*.4,dt1*.4);
  if(w<=.005||Math.abs(t-P[j][0])>=w)return null;
  const [v0x,v0z]=linSegVel(P,j-1),[v1x,v1z]=linSegVel(P,j);
  const s=(t-(P[j][0]-w))/(2*w),p0x=P[j][1]-w*v0x,p0z=P[j][2]-w*v0z;
  return[p0x+2*w*(s*v0x+.5*s*s*(v1x-v0x)),p0z+2*w*(s*v0z+.5*s*s*(v1z-v0z))];
}
// Dauer für einen Lauf zu (x, z) mit durchschnittlich v m/s, mindestens min Sekunden
function evalPath(P,t,lin){const L=P[P.length-1];if(t<=P[0][0])return[P[0][1],P[0][2]];if(t>=L[0])return[L[1],L[2]];
  for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1];if(t<=b[0]){const segDt=b[0]-a[0];if(segDt<=1e-8)return[b[1],b[2]];let u=(t-a[0])/segDt;
    // Mitten im Lauf beginnen (rollIn), ohne Bremsen ankommen (rollOut), auslaufen (coast), siehe js/flow.js
    const ri=P.rollIn&&i===0,ro=P.rollOut&&i===P.length-2;
    if(P.coast){u=u*(2-u);return[lerp(a[1],b[1],u),lerp(a[2],b[2],u)];}
    if(!lin){
      let m0x=0,m0z=0,m1x=0,m1z=0;
      if(ri){m0x=b[1]-a[1];m0z=b[2]-a[2];}
      else if(i>0&&!pathStop(P,i)){const [vx,vz]=juncVel(P,i);m0x=vx*segDt;m0z=vz*segDt;}
      if(ro){m1x=b[1]-a[1];m1z=b[2]-a[2];}
      else if(i+1<P.length-1&&!pathStop(P,i+1)){const [vx,vz]=juncVel(P,i+1);m1x=vx*segDt;m1z=vz*segDt;}
      const u2=u*u,u3=u2*u,h00=2*u3-3*u2+1,h10=u3-2*u2+u,h01=-2*u3+3*u2,h11=u3-u2;
      return[h00*a[1]+h10*m0x+h01*b[1]+h11*m1x,h00*a[2]+h10*m0z+h01*b[2]+h11*m1z];
    }
    const f0=linFillet(P,i,t);if(f0)return f0;
    const f1=linFillet(P,i+1,t);if(f1)return f1;
    // Kurzer Antritt und Bremsweg, Ankunft weiterhin zur vorgegebenen Zeit. Nur am Start, am Ziel und an
    // scharfen Richtungswechseln (pathStop); an geraden Zwischenpunkten läuft der Spieler ohne Halt weiter.
    const ramp=Math.min(.14/segDt,.25),r0=!ri&&pathStop(P,i)?ramp:0,r1=!ro&&pathStop(P,i+1)?ramp:0,v=1/(1-(r0+r1)*.5);
    if(u<r0)u=v*u*u/(2*r0);
    else if(u>1-r1)u=1-v*(1-u)*(1-u)/(2*r1);
    else u=v*(u-r0*.5);
    return[lerp(a[1],b[1],u),lerp(a[2],b[2],u)];}}return[L[1],L[2]];}
// Hält der Spieler am Wegpunkt j an? Start und Ende immer, dazwischen bei Stillstand oder Wendung über ca. 70°.
function pathStop(P,j){if(j<=0||j>=P.length-1)return true;const a=P[j-1],b=P[j],c=P[j+1];
  const ux=b[1]-a[1],uz=b[2]-a[2],wx=c[1]-b[1],wz=c[2]-b[2],lu=Math.hypot(ux,uz),lw=Math.hypot(wx,wz);
  return lu<.05||lw<.05||(ux*wx+uz*wz)/(lu*lw)<.35;}
// Mindestabstand der Rumpfmitten in Metern. Enge Mannverteidigung bleibt möglich.
const BODY_GAP=.56;
function spaceStartingPositions(){
  for(let pass=0;pass<12;pass++){
    let moved=false;
    for(let i=0;i<players.length;i++)for(let j=0;j<i;j++){
      const p=players[i],q=players[j],dx=p.x-q.x,dz=p.z-q.z,d=Math.hypot(dx,dz);
      if(d>=BODY_GAP-.00001)continue;
      const push=(BODY_GAP-d)*.5,nx=d?dx/d:1,nz=d?dz/d:0;
      p.x+=nx*push;p.z+=nz*push;q.x-=nx*push;q.z-=nz*push;moved=true;
    }
    if(!moved)break;
  }
}
function steerStep(p,h){
  let dx=p.dx,dz=p.dz;
  const length=Math.hypot(dx,dz);
  if(length<1e-8)return;
  // Einen Schritt vorausschauen und die Ausweichseite beim Vorbeilaufen beibehalten.
  let blocker=null,soonest=Infinity,side=0;
  for(const q of players){
    if(p===q)continue;
    const x=q.x-p.x,z=q.z-p.z,rx=dx-q.dx,rz=dz-q.dz,rel=Math.hypot(rx,rz);
    if(rel<.0001||Math.abs(x)>1.6||Math.abs(z)>1.6)continue;
    if(x*dx+z*dz<=0)continue;
    // Nahe Deckungspositionen direkt anlaufen, sonst umkreist der Spieler sein Ziel (nicht für Flow-Spieler).
    if(!p.flow&&!q.flow){
      const end=p.path?.[p.path.length-1],otherEnd=q.path?.[q.path.length-1];
      if(end&&otherEnd&&Math.hypot(end[1]-otherEnd[1],end[2]-otherEnd[2])<1.1&&
        Math.hypot(end[1]-p.x,end[2]-p.z)<1.1)continue;
    }
    const along=(x*rx+z*rz)/rel,across=(x*rz-z*rx)/rel;
    if(along<=0||along>BODY_GAP+Math.min(.9,rel*.25/h)||Math.abs(across)>=BODY_GAP||along>=soonest)continue;
    if(p.team==='def'&&q.team==='off'&&Math.hypot(q.dx,q.dz)>length*.5)continue;
    blocker=q;soonest=along;side=p.avoid===q?p.avoidSide:(Math.sign(x*dz-z*dx)||1);
  }
  p.avoid=blocker;p.avoidSide=side;
  const turn=blocker?side*clamp((1.5-soonest)/.9,0,1)*1.05:0;
  p.steer=lerp(p.steer||0,turn,1-Math.exp(-h*11));
  if(Math.abs(p.steer)>.002){
    const c=Math.cos(p.steer),s=Math.sin(p.steer);
    dx=p.dx*c-p.dz*s;dz=p.dx*s+p.dz*c;
  }
  p.stepX=dx;p.stepZ=dz;
}
function limitContact(){
  // Nur die Annäherung entlang der Verbindungslinie begrenzen. Parallele Schritte
  // bleiben frei, ein stehender Spieler gibt keinen Weg ab.
  for(let pass=0;pass<5;pass++){
    let limited=false;
    for(let i=0;i<players.length;i++)for(let j=0;j<i;j++){
      const p=players[i],q=players[j],x=q.x-p.x,z=q.z-p.z;
      const dx=p.stepX-q.stepX,dz=p.stepZ-q.stepZ;
      if(Math.abs(x)>BODY_GAP+Math.abs(dx)||Math.abs(z)>BODY_GAP+Math.abs(dz))continue;
      const d=Math.hypot(x,z),room=Math.max(0,d*(d-BODY_GAP));
      const a=p.stepX*x+p.stepZ*z,b=-q.stepX*x-q.stepZ*z,closing=a+b;
      if(closing<=room+1e-10)continue;

      const correction=(closing-room)/(Math.max(0,a)+Math.max(0,b))/(d*d);
      if(a>0){p.stepX-=a*correction*x;p.stepZ-=a*correction*z;}
      if(b>0){q.stepX+=b*correction*x;q.stepZ+=b*correction*z;}
      limited=true;
    }
    if(!limited)break;
    if(pass===4){
      // Bei Mehrfachkontakt die restlichen Schritte nacheinander absichern.
      for(let i=0;i<players.length;i++){
        const p=players[i];let scale=1;
        for(let j=0;j<players.length;j++){
          if(j===i)continue;
          const q=players[j],x=q.x-p.x,z=q.z-p.z,closing=p.stepX*x+p.stepZ*z;
          if(closing<=0)continue;
          const d=Math.hypot(x,z),reserved=j<i?q.stepX*x+q.stepZ*z:0;
          scale=Math.min(scale,Math.max(0,(d*(d-BODY_GAP)+reserved)/closing));
        }
        p.stepX*=scale;p.stepZ*=scale;
      }
    }
  }
}
function movePlayers(dt){
  for(const p of players){p.travel=0;p.startX=p.x;p.startZ=p.z;}
  if(dt<=0)return;
  for(const p of players)if(p.path&&G.phase!=='menu')footSfx(p,dt);
  flowPlayers();
  const steps=Math.ceil(dt/.025),h=dt/steps;
  for(let step=0;step<steps;step++){
    for(const p of players){
      p.dx=p.dz=p.stepX=p.stepZ=0;
      if(p.flow){flowStep(p,h);continue;}
      if(!p.path)continue;
      const [x,z]=evalPath(p.path,p.pt,p.lin);
      p.pt+=h;
      const [tx,tz]=evalPath(p.path,p.pt,p.lin);
      // Nach einem Umweg dosiert zum geplanten Laufweg zurückkehren.
      const error=Math.hypot(x-p.x,z-p.z),gain=Math.min(1-Math.exp(-7*h),3*h/(error||1));
      p.dx=tx-x+(x-p.x)*gain;p.dz=tz-z+(z-p.z)*gain;
      const fast=Math.hypot(p.dx,p.dz)/(RUN_TOP*h);if(fast>1){p.dx/=fast;p.dz/=fast;}
    }
    for(const p of players)steerStep(p,h);
    limitContact();
    for(const p of players){p.x+=p.stepX;p.z+=p.stepZ;p.travel+=Math.hypot(p.stepX,p.stepZ);}
  }
  if(dt<=1e-4)return;
  const k=1-Math.exp(-dt*15),ka=1-Math.exp(-dt*12);
  for(const p of players){
    const vx=(p.x-p.startX)/dt,vz=(p.z-p.startZ)/dt;
    p.ivx=vx;p.ivz=vz;
    if(p.flow){
      flowDone(p);
      // Nur bei tatsächlicher Kollisions-Abweichung angleichen, sonst bleibt der Geschwindigkeitsverlauf stetig
      const deflect=Math.hypot(vx-p.flow.x,vz-p.flow.z);
      const fk=deflect>.45?.4:1-Math.exp(-dt*6);
      p.flow.x=lerp(p.flow.x,vx,fk);p.flow.z=lerp(p.flow.z,vz,fk);
    }
    const rawAx=(vx-p.vx)/Math.max(dt,1/60),rawAz=(vz-p.vz)/Math.max(dt,1/60);
    p.ax=lerp(p.ax||0,clamp(rawAx,-18,18),ka);p.az=lerp(p.az||0,clamp(rawAz,-18,18),ka);
    p.vx=lerp(p.vx,vx,k);p.vz=lerp(p.vz,vz,k);p.spd=Math.hypot(p.vx,p.vz);
    p.ph+=dt*(1.2+p.spd*1.9);p.armsUp=Math.max(0,p.armsUp-dt*.55);
  }
}
// Schuhquietschen (selten und leise: höchstens alle 0,9 s, nicht jedes Mal) an Wegpunkten mit sehr scharfem
// Richtungswechsel oder harter Bremsung bei hohem Tempo (aus der Wegpunktliste,
// nicht aus der geglätteten Geschwindigkeit). Schritte nur für den eigenen Spieler und den Ballführer, leise.
function footSfx(p,dt){const P=p.path,t0=p.pt,t1=p.pt+dt;
  if(G.phase==='approach'&&p.plantTime>t0&&p.plantTime<=t1)sfx.step(p,.38);
  for(let i=1;i<P.length;i++){const b=P[i];if(b[0]<=t0)continue;if(b[0]>t1)break;
    const a=P[i-1],c=P[i+1],da=b[0]-a[0];if(da<=.05)continue;
    const v1x=(b[1]-a[1])/da,v1z=(b[2]-a[2])/da,s1=Math.hypot(v1x,v1z);
    let s2=0,cs=1;if(c&&c[0]-b[0]>.05){const db=c[0]-b[0],v2x=(c[1]-b[1])/db,v2z=(c[2]-b[2])/db;s2=Math.hypot(v2x,v2z);if(s1>.3&&s2>.3)cs=(v1x*v2x+v1z*v2z)/(s1*s2);}
    if((Math.max(s1,s2)>3.2&&cs<.1)||(s1>4.5&&s2<.3))sfx.squeak(p);}
  if((p===ROLE.H||p===ball.owner)&&p.spd>1.3&&!(p.jy>.05)){p.stepD=(p.stepD||0)+p.spd*dt;
    if(p.stepD>.55+.13*p.spd){p.stepD=0;sfx.step(p,clamp(.08+.035*p.spd,.1,.28));}}}
function angTo(dx,dz){return Math.atan2(dx,-dz);}
function wrapA(a){while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a;}
// Ball nach einem Rebound oder hohen Fang weich vor die Brust holen (y: Höhe jetzt, wait: Pause, d: Dauer)
function lowerBall(p,y,wait=.12,d=.45){p.armsUp=0;p.bring={y,wait,d,t:0};}
function faceP(p,dt){
  const r=p.rig;
  // Blickrichtung
  let ta;
  if(ball.owner===p){p.runFace=false;ta=(p.spd>1.5&&G.phase!=='decide'&&!ball.hold)?angTo(p.vx,p.vz):angTo(-p.x,-p.z);}
  else if(p.team==='def'){
    // Im Sprint in Laufrichtung drehen (nur der Kopf schaut zum Ball), sonst Blick zum Ball
    const ivx=p.ivx??p.vx,ivz=p.ivz??p.vz,ispd=Math.hypot(ivx,ivz),vspd=Math.max(p.spd,ispd);
    const dvx=p.spd<1.5&&ispd>.05?ivx:p.vx,dvz=p.spd<1.5&&ispd>.05?ivz:p.vz,dspd=Math.hypot(dvx,dvz);
    if(G.phase==='decide'){p.sprint=false;}
    else if(dt>0){
      const bx=ball.x-p.x,bz=ball.z-p.z,bd=Math.hypot(bx,bz);
      const towardBall=bd>.05&&dspd>.05?(dvx*bx+dvz*bz)/(dspd*bd):0;
      p.sprint=(vspd>(p.sprint?2.0:2.6)&&towardBall<-.25)||(vspd>(p.sprint?2.8:3.6)&&towardBall<.65)||vspd>4.0;
    }
    ta=p.sprint&&dspd>.05?angTo(dvx,dvz):angTo(ball.x-p.x,ball.z-p.z);
  }
  else{
    p.runFace=p.spd>(p.runFace?1.6:2.3);
    ta=p.runFace?angTo(p.vx,p.vz):angTo(ball.x-p.x,ball.z-p.z);
  }
  if(p.team==='off'&&p.armsUp>0)ta=angTo(-p.x,-p.z);
  // Empfänger schauen zum Passgeber, außer Angreifer im Sprint (Körper in Laufrichtung, nur der Kopf dreht zum Ball)
  const recv=(ball.pass?.receiver===p||ball.fl?.pass?.receiver===p)&&!(p.team==='off'&&p.runFace);
  if(p.targetLook&&(p.act?.k==='pass'||recv))ta=angTo(p.targetLook.x-p.x,p.targetLook.z-p.z);
  // Beim Jubel nicht dem abprallenden Ball hinterherdrehen, beim Block nicht in der Luft umdrehen (nur der Kopf folgt dem Ball).
  if(!p.act?.gesture&&!(p.jy>.03&&(p.act?.k==='block'||p.act?.k==='layup'&&ball.fl&&!ball.fl.shot))){
    const delta=wrapA(ta-p.ang);
    const lock=!!(p.targetLook&&(p.act?.k==='pass'||recv)||p.act?.k==='catch');
    const flip=!!(p.sprint&&Math.abs(delta)>1.0);
    const maxStep=(lock?13:flip?12.5:10.5)*dt;
    const step=delta*Math.min(1,dt*(flip?12:9));
    p.ang=wrapA(p.ang+clamp(step,-maxStep,maxStep));
  }
  // Spieler können am Bildrand herauslaufen oder verdeckt werden. Ein Abstand
  // zum eigenen Spieler oder zur Kamera darf sie mitten im Bild nicht ausblenden.
  r.root.position.set(p.x,0,-p.z);r.root.rotation.y=p.ang;
}
function poseP(p,dt){
  if(p.rig.glb){QUICK.pose=true;QUICK.e++;try{poseGLB(p,dt);swayHair(p,dt);if(NEU)clothSway(p,dt);updBlobs(p);}finally{QUICK.pose=false;}return;}
  const r=p.rig,k=1-Math.exp(-dt*14),c=r.cur;

  const run=clamp(p.spd/5.5,0,1),ph=p.ph,def=p.team==='def',A=p.act;
  let jy=0;if(A){A.t+=A.k==='shoot'?dt/SHOT_K:dt;if(A.t>=A.d)p.act=null;}
  let crouch=def?(p.spd>3.5?.07:.15):(p===Hd?.06:.03);if(p.armsUp>0)crouch=0;
  const T={hipsY:.95-crouch*.85+Math.abs(Math.sin(ph))*.05*run,torsoX:run*.2+crouch*1.1};
  for(let i=0;i<2;i++){const sg=i?1:-1,sw=Math.sin(ph+(i?Math.PI:0));
    T['hx'+i]=-sw*.85*run-crouch*2.0;T['hz'+i]=sg*(def?.16:.05);T['kx'+i]=Math.max(0,Math.sin(ph+(i?Math.PI:0)+1.3))*1.2*run+crouch*3.6;
    let sx=sw*.65*run-.15,sz=sg*.14,ex=-.35-.35*run;
    if(def&&p.spd<3.5){sz=sg*1.12;sx=-.35;ex=-.8;}
    if(p.armsUp>0){sx=-2.95;sz=sg*.16;ex=-.12;}
    else if(ball.owner===p&&ball.hold){sx=-.2;sz=-sg*.3;ex=-1.35;}
    else if(ball.owner===p){const bi=p.dside>0?1:0,hb=clamp((ball.y-.15)/.85,0,1);
      if(i===bi){sx=-.35-.25*hb;sz=sg*.18;ex=-.2-.9*hb;}else{sx=-.75;sz=sg*.4;ex=-1.0;}}
    else if(p.team==='off'&&!def&&p.spd<1.2&&p!==Hd){sx=-.55;sz=sg*.2;ex=-1.2;}
    T['sx'+i]=sx;T['sz'+i]=sz;T['ex'+i]=ex;}
  if(A&&p.act){const t=A.t,u=t/A.d,sb=p.dside>0?1:0;
    if(A.k==='shoot'){if(t<.14){T.hipsY=.95-.2;T.torsoX=.12;for(let i=0;i<2;i++){T['hx'+i]=-.55;T['kx'+i]=1.1;T['sx'+i]=-1.1;T['sz'+i]=(i?1:-1)*-.2;T['ex'+i]=-1.3;}}
      else{const a=clamp((t-.14)/.48,0,1);jy=.34*4*a*(1-a);T.torsoX=-.04;
        for(let i=0;i<2;i++){const sg=i?1:-1;T['hx'+i]=a<1?-.12:-.4;T['kx'+i]=a<1?.25:.7;
          if(i===sb){T['sx'+i]=-2.95;T['sz'+i]=sg*.05;T['ex'+i]=t<.24?-1.3:-.05;}else{T['sx'+i]=t<.34?-2.6:-1.2;T['sz'+i]=-sg*.25;T['ex'+i]=t<.34?-1.1:-.6;}}}}
    else if(A.k==='layup'){const a=clamp((t-.06)/.56,0,1);jy=t<.06?0:.56*4*a*(1-a);T.torsoX=-.05;
      for(let i=0;i<2;i++){const sg=i?1:-1,up=i===sb;
        T['hx'+i]=a<1?(up?-1.35:.25):-.3;T['kx'+i]=a<1?(up?1.7:.35):.5;
        if(up){T['sx'+i]=-3.0;T['sz'+i]=sg*.08;T['ex'+i]=-.08;}else{T['sx'+i]=-.9;T['sz'+i]=sg*.5;T['ex'+i]=-.7;}}}
    else if(A.k==='block'){const a=clamp((t-.06)/.56,0,1);jy=t<.06?0:.42*4*a*(1-a);T.torsoX=-.06;
      for(let i=0;i<2;i++){const sg=i?1:-1;T['hx'+i]=-.2;T['kx'+i]=a<1?.4:.8;T['sx'+i]=-3.0;T['sz'+i]=sg*.3;T['ex'+i]=-.05;}}
    else if(A.k==='pass'){const e=clamp(u*2.2,0,1);T.torsoX=.18;
      for(let i=0;i<2;i++){const sg=i?1:-1;T['sx'+i]=-1.5;T['sz'+i]=-sg*.12;T['ex'+i]=lerp(-1.5,-.05,e);}}
    else if(A.k==='catch'){for(let i=0;i<2;i++){const sg=i?1:-1;T['sx'+i]=-1.35;T['sz'+i]=-sg*.1;T['ex'+i]=-.5;}}
    else if(A.k==='cheer'){const tt=Math.max(0,t-(A.dl||0));jy=tt>0&&tt<1.3?.26*Math.abs(Math.sin(tt*6.5)):0;
      for(let i=0;i<2;i++){const sg=i?1:-1;T['sx'+i]=-2.75+.35*Math.sin(tt*13+i*Math.PI);T['sz'+i]=sg*.42;T['ex'+i]=-.35;if(jy>.03){T['kx'+i]=.5;T['hx'+i]=-.25;}}}
    else if(A.k==='sad'){T.torsoX=.22;for(let i=0;i<2;i++){const sg=i?1:-1;T['sx'+i]=.25;T['sz'+i]=sg*.75;T['ex'+i]=-2.0;}}}
  const dipAlt=jumpDip(p,c,dt,jy);
  if(dipAlt>1e-4){T.hipsY-=dipAlt;T.torsoX+=dipAlt*1.5;for(let i=0;i<2;i++){T['hx'+i]-=dipAlt*4.2;T['kx'+i]+=dipAlt*8.4;}}
  if(p.spd<.5&&!p.act)T.torsoX+=Math.sin(clock*2.3+p.ph)*.02;
  for(const key in T){c[key]=c[key]===undefined?T[key]:lerp(c[key],T[key],k);}
  r.hips.position.y=c.hipsY;r.torso.rotation.x=c.torsoX;r.head.rotation.x=-c.torsoX*.6+(A&&A.k==='sad'&&p.act?.45:0);
  p.jy=jy;r.root.position.y=jy;
  {const want=ball.owner===p?0:clamp(wrapA(angTo(ball.x-p.x,ball.z-p.z)-p.ang),-.9,.9);c.hy=c.hy===undefined?want:lerp(c.hy,want,k*.6);r.head.rotation.y=c.hy;}
  for(let i=0;i<2;i++){r.hip[i].rotation.x=c['hx'+i];r.hip[i].rotation.z=c['hz'+i];r.kn[i].rotation.x=c['kx'+i];r.sh[i].rotation.x=c['sx'+i];r.sh[i].rotation.z=c['sz'+i];r.el[i].rotation.x=c['ex'+i];}
  swayHair(p,dt);updBlobs(p);
}

// ================= Ball-Logik =================
// Passgeschwindigkeit: kurze Pässe etwa 11 m/s, lange schneller (20 m: 16 m/s). Der Bogen folgt der Schwerkraft: Bei gleicher
// Abwurf- und Fanghöhe liegt der Scheitel g·t²/8 über der Geraden. Ein zu kleiner Bogen bei langer Flugzeit wirkt wie Schweben.
const passT=d=>.06+d/(12.5+Math.min(d,20)*.2),passH=t=>Math.max(.05,9.81*t*t/8);
const PASS_SET=.14;
// aim: gemeinter Mitspieler, wenn ein Verteidiger den Pass abfängt (receiver): Der Passgeber schaut zu ihm, die Passart folgt seiner Entfernung.
function passTo(receiver,after,flightTime,hold=true,catchTime=.25,aim=receiver){
  const from=ball.owner;
  if(!from){
    // Niemand hat den Ball (er fliegt oder springt noch): direkt vom Ball aus zum Empfänger, ohne Ausholen.
    const d=flightTime??passT(Math.hypot(receiver.x-ball.x,receiver.z-ball.z)),[x,z]=receiver.path?evalPath(receiver.path,receiver.pt+d,receiver.lin):[receiver.x,receiver.z];
    ball.pass=null;fly({x,y:1.24,z},d,passH(d),null,{pass:{from:null,receiver,d,after,hold,catchTime},receiver});return;}
  if(!aim||aim===from)aim=receiver;
  const length=Math.hypot(aim.x-from.x,aim.z-from.z);
  // Fest getaktete Zuspiele im Anlauf behalten ihre Fangzeit. Nach einem Cut
  // unter den Händen hindurch passen, am Flügel aus der äußeren Hand schieben.
  const direct=flightTime==null&&G.phase==='outcome'&&aim===receiver;
  const bounce=direct&&receiver.finish==='layup'&&length>=3&&length<=9;
  const side=direct&&!bounce&&length<=7.5&&from.rig.glb?
    Math.sign((aim.x-from.x)*Math.cos(from.ang)+(aim.z-from.z)*Math.sin(from.ang))||1:0;
  const tip=aim!==receiver&&length>3&&receiver.rig.glb&&!receiver.armsUp;
  const d=flightTime??(bounce?.12+length/11:passT(length));
  if(direct&&length>3)sfx.call(receiver);
  act(from,'pass',.4,{soundAtRelease:true,overhead:length>9,side,bounce});
  from.targetLook=aim;receiver.targetLook=from;
  ball.hold=true;
  // t: eigene Uhr (updBall), unabhängig von p.act, das ein anderes act() während des Ausholens ersetzen kann
  ball.pass={from,receiver,d,after,hold,catchTime,bounce,side,tip,t:0,x:ball.x-from.x,y:ball.y,z:ball.z-from.z};
}
// Handflächen nach Laufbewegung und IK messen, auch am Ersatzmodell.
const palmA=new T3.Vector3(),palmB=new T3.Vector3(),palmAxis=new T3.Vector3(),palmForward=new T3.Vector3();
function ballAtHands(p,side=0){
  const r=p.rig;
  if(side){
    const v=r.arms[side>0?1:0].palm.getWorldPosition(palmA);
    return v.addScaledVector(palmForward.set(Math.sin(p.ang),0,Math.cos(p.ang)),BALL_RADIUS);
  }
  for(let i=0;i<2;i++){
    const v=i?palmB:palmA;
    if(r.glb)r.arms[i].palm.getWorldPosition(v);
    else r.el[i].localToWorld(v.set(0,-.29,0));
  }
  const span=palmAxis.subVectors(palmB,palmA).length(),half=span*.5,radius=BALL_RADIUS;
  palmAxis.divideScalar(span||1);
  palmA.addScaledVector(palmAxis,half);
  // Bei weit geöffneten Armen nimmt die Ballhand den ersten Kontakt auf.
  // Beim Strecken der Finger verlässt der Ball die Hände nach vorne.
  if(half>radius)return palmA.addScaledVector(palmAxis,(p.dside>0?1:-1)*(half-radius));
  palmForward.set(Math.sin(p.ang),0,Math.cos(p.ang));
  palmForward.addScaledVector(palmAxis,-palmAxis.dot(palmForward)).normalize();
  return palmA.addScaledVector(palmForward,Math.sqrt(radius*radius-half*half));
}
// Reines Rollen ohne Schlupf in Three.js-Weltkoordinaten (X=x, Y=y, Z=-z).
function setRollAxis(vx,vz){
  const hspd=Math.hypot(vx,vz);
  if(hspd>.05)ball.spinAxis.set(-vz/hspd,0,-vx/hspd);
}
function finishBallContact(){
  const pass=ball.pass;
  if(pass){
    const p=pass.from,v=ballAtHands(p,pass.side);
    // Ball schnell in die Passhände ziehen, damit er beim Ausholen bündig in den Händen liegt
    const rawU=clamp(pass.t/PASS_SET,0,1),u=smooth(clamp(pass.t/.055,0,1));
    ball.x=lerp(p.x+pass.x,v.x,u);ball.y=lerp(pass.y,v.y,u);ball.z=lerp(p.z+pass.z,-v.z,u);
    if(rawU===1){
      const r=pass.receiver;
      const over=Math.min(pass.d*.5,Math.max(0,pass.t-PASS_SET));
      const d=Math.max(.08,pass.d-over);
      const [rx,rz]=r.path?evalPath(r.path,r.pt+d,r.lin):[r.x,r.z];
      const [rx0,rz0]=r.path?evalPath(r.path,Math.max(0,r.pt+d-.08),r.lin):[r.x,r.z];
      const mvx=rx-rx0,mvz=rz-rz0,mvLen=Math.hypot(mvx,mvz);
      const moving=mvLen/.08>1.2||r.spd>1.5;
      let tx=rx,tz=rz;
      if(moving&&mvLen>.01){
        // Sprintender Empfänger: Fanghände liegen ca. 0,35 m voraus in Laufrichtung
        tx=rx+mvx/mvLen*.35;tz=rz+mvz/mvLen*.35;
      }else{
        const toPx=p.x-rx,toPz=p.z-rz,dist=Math.hypot(toPx,toPz);
        const reach=dist>.05?Math.min(dist*.45,.35):0;
        if(dist>.05){tx=rx+toPx/dist*reach;tz=rz+toPz/dist*reach;}
      }
      ball.pass=null;sfx.pass(p);
      fly({x:tx,y:pass.bounce?1.08:1.32,z:tz},d,passH(d),null,{pass,receiver:r});
    }
  }else if(ball.fl?.receiver){
    const f=ball.fl,pass=f.pass,r=f.receiver,v=ballAtHands(r,pass?.tip?1:0);
    const start=f.floor?.time||0,u=clamp((f.t-start)/(f.d-start),0,1);
    // Gleichmäßiger Ausgleich zur Fanghand ohne Läufer-Geschwindigkeits-Injektion:
    // ex1-ex0 addiert den verbleibenden Laufweg bis zum Fang, am Fang (u=1) gilt exakt ex1===ex0.
    const blend=.5*u+.5*smooth(u);
    const [ex0,ez0]=r.path?evalPath(r.path,r.pt,r.lin):[r.x,r.z];
    const [ex1,ez1]=r.path?evalPath(r.path,r.pt+Math.max(0,f.d-f.t),r.lin):[r.x,r.z];
    const tx=v.x+(ex1-ex0),tz=-v.z+(ez1-ez0);
    ball.x+=(tx-f.b.x)*blend;ball.y+=(v.y-f.b.y)*blend;ball.z+=(tz-f.b.z)*blend;
    if(u===1){
      const ix=f.b.x-f.a.x,iz=f.b.z-f.a.z,ilen=Math.hypot(ix,iz)||1,pspd=ilen/Math.max(f.d,.08);
      ball.fl=null;
      if(pass?.tip){
        // Erst mit einer Hand ablenken, dann den natürlich (1g) hochspringenden Ball sichern.
        pass.tip=false;
        fly({x:r.x,y:1.28,z:r.z},.32,BALLF.g*.32*.32/8,null,{pass,receiver:r,tipped:true});
      }else if(pass){
        ball.owner=r;ball.hold=pass.hold;r.armsUp=0;r.drib=0;r.dribPos=null;r.lastCos=1;
        // Fang-Rückstoß proportional zur Passgeschwindigkeit (am Fang-Frame selbst exakt 0 → Kontakt bleibt < 1 mm)
        r.recoil={t:0,d:.20,dx:ix/ilen,dz:iz/ilen,mag:clamp(pspd/14,.28,1)};
        r.recoilEnv=0;
        if(ball.y>1.34)r.bring={y:ball.y,wait:.05,d:.25,t:0};
        act(r,'catch',pass.catchTime);
        if(pass.from)pass.from.targetLook=null;r.targetLook=null;
        pass.after?.();
      }else f.end?.();
    }
  }
  const o=ball.owner;
  if(o?.rig.glb&&!ball.hold&&!ball.pass&&!o.act&&!o.drop){
    // Weichere vertikale Kontaktkurve; nur mitten im Crossover (|dside| < 0,8) kein seitliches Um-Snappen
    const crossFade=smooth(clamp((Math.abs(o.dside)-.35)/.45,0,1));
    const grip=smooth(clamp((Math.abs(Math.cos(o.drib))-.58)/.38,0,1))*crossFade;
    if(grip>0){
      const palm=o.rig.arms[o.dside>0?1:0].palm.getWorldPosition(palmA);
      ball.x=lerp(ball.x,palm.x,grip);ball.y=lerp(ball.y,palm.y-BALL_RADIUS,grip);ball.z=lerp(ball.z,-palm.z,grip);
      if(o.dribPos){o.dribPos.x=lerp(o.dribPos.x,ball.x,grip*.5);o.dribPos.z=lerp(o.dribPos.z,ball.z,grip*.5);}
    }
  }
  const vis=ball.vis;ball.vis=null;
  ballMesh.position.set(ball.x+(vis?.x||0),ball.y+(vis?.y||0),-ball.z-(vis?.z||0));
  ballMesh.rotateOnWorldAxis(ball.spinAxis,ball.spin-ball.lastSpin);ball.lastSpin=ball.spin;
  ballMesh.visible=!!ball.fl?.shot||cam.position.distanceTo(ballMesh.position)>1.3;
}
// Bodenpass mit einem Stoß. Die Aufprallzeit folgt aus Abwurf- und Fanghöhe,
// Flugdauer und Rücksprungfaktor. Die horizontale Geschwindigkeit sinkt am Boden.
function passFloor(f){
  const {g,e,r,fr}=BALLF;
  let lo=0,hi=f.d;
  for(let i=0;i<16;i++){
    const a=(lo+hi)/2,b=f.d-a,up=e*((f.a.y-r)/a+g*a/2);
    if(r+up*b-g*b*b/2>f.b.y)lo=a;else hi=a;
  }
  const time=(lo+hi)/2;
  return {time,split:time/(time+fr*(f.d-time))};
}
function fly(to,d,h,end,o){
  if(o?.shot)sfx.release(ball.owner||shooter);
  // Drehachse senkrecht zur horizontalen Flugrichtung für alle Flüge (Wurf, Pass, Block, Rebound, Tip).
  const hdist=Math.hypot(to.x-ball.x,to.z-ball.z);
  if(hdist>.05){
    ball.spinAxis.set((ball.z-to.z)/hdist,0,(ball.x-to.x)/hdist);
  }else if(o?.shot||o?.pass||ball.spinAxis.lengthSq()<.0001){
    ball.spinAxis.set(-1,0,0);
  }else{
    ball.spinAxis.normalize();
  }
  ball.pass=null;ball.owner=null;ball.hold=false;ball.free=null;ball.fl=Object.assign({a:{x:ball.x,y:ball.y,z:ball.z},b:to,d,h,t:0,end},o||{});
  if(o?.pass){
    const f=ball.fl;
    if(f.pass.bounce)f.floor=passFloor(f);
    f.spinRate=clamp(Math.hypot(to.x-ball.x,to.z-ball.z)/d,6,17)*(f.tipped?.6:-1);
  }
  if(o?.shot&&cordNet&&!o.legacy){
    ball.fl.motion=o.make===undefined?shotLaunch(to,d,h):chooseShot(ball.fl,o.make,o.bank);
    ball.fl.expectedTime=ball.fl.motion.expectedTime||d;
    ball.fl.remainder=0;
    const m=ball.fl.motion,mh=Math.hypot(m.vx,m.vz);
    if(mh>.05)ball.spinAxis.set(-m.vz/mh,0,-m.vx/mh);
  }
}
// Leuchtspur hinter dem Ball bei Würfen
const trail=[];{const tt=canvasTex(64,64,(g,w)=>{const r=g.createRadialGradient(w/2,w/2,0,w/2,w/2,w/2);r.addColorStop(0,'rgba(255,220,150,1)');r.addColorStop(.4,'rgba(255,140,40,.6)');r.addColorStop(1,'rgba(255,90,0,0)');g.fillStyle=r;g.fillRect(0,0,w,w);});
  for(let i=0;i<18;i++){const sp=new T3.Sprite(new T3.SpriteMaterial({map:tt,blending:T3.AdditiveBlending,depthWrite:false,transparent:true,opacity:0,toneMapped:false}));sp.scale.setScalar(.4);sp.visible=false;scene.add(sp);trail.push({sp,a:0});}}
let trailI=0,trailAcc=0;
function updTrail(dt){if(ball.fl&&ball.fl.shot){trailAcc+=dt;if(trailAcc>.018){trailAcc=0;const t=trail[trailI++%trail.length];t.a=.75;t.sp.position.set(ball.x,ball.y,-ball.z);t.sp.visible=true;}}
  trail.forEach(t=>{if(!t.sp.visible)return;t.a-=dt*2.4;if(t.a<=0){t.sp.visible=false;return;}t.sp.material.opacity=t.a;t.sp.scale.setScalar(.12+t.a*.4);});}
// Freier Ball: Schwerkraft, Aufprall mit Energieverlust (Basketball springt aus 1,8 m etwa 1,2 m hoch), danach rollen.
// Banden hinter Grundlinie und Seitenlinien werfen ihn zurück, damit er nicht durch die Zuschauer rollt.
const BALLF={g:9.81,e:.76,fr:.82,vmax:8.3,r:BALL_RADIUS,roll:1.1,wx:9.6,wz0:-26,wz1:3.6};
function bounceBall(f,dt){const F=BALLF;
  const by=ball.y-rimHeight();
  const nearBoard=Math.abs(ball.z-.375)<.14+Math.abs(f.vz)*dt&&Math.abs(ball.x)<1.1&&by>-.35&&by<1.1;
  if(cordNet&&(nearBoard||Math.abs(by)<.16+(Math.abs(f.vy)+F.g*dt)*dt&&Math.hypot(ball.x,ball.z)<.4+Math.hypot(f.vx,f.vz)*dt)){
    const s={x:ball.x,y:by,z:ball.z,vx:f.vx,vy:f.vy,vz:f.vz,boards:0},r=rimFrame();
    let hits=0,boards=0,maxRimImp=0,maxBoardImp=0;
    for(let left=dt;left>1e-8;left-=1/240){
      const b0=s.boards,h0=moveAtRim(s,Math.min(left,1/240),F.g,r);
      if(h0){hits+=h0;maxRimImp=Math.max(maxRimImp,s.lastImpact||0);}
      if(s.boards>b0){boards+=s.boards-b0;maxBoardImp=Math.max(maxBoardImp,s.lastBoardImp||0);}
    }
    if(boards)sfx.board?.(clamp(maxBoardImp/5.5,.3,1));
    if(hits){sfx.rim(clamp((maxRimImp-.1)/4.5,.28,1));rimHit(maxRimImp);}
    ball.x=s.x;ball.z=s.z;ball.y=s.y+rimHeight();f.vx=s.vx;f.vy=s.vy;f.vz=s.vz;
    if(f.floored)setRollAxis(f.vx,f.vz);
    ball.spin+=!f.floored&&f.flight?-dt*9:dt*Math.hypot(f.vx,f.vz)/F.r;return;
  }
  ball.x+=f.vx*dt;ball.z+=f.vz*dt;
  let wallHit=false;
  if(Math.abs(ball.x)>F.wx){ball.x=Math.sign(ball.x)*F.wx;f.vx*=-.5;wallHit=true;}
  if(ball.z>F.wz1){ball.z=F.wz1;f.vz*=-.5;wallHit=true;}else if(ball.z<F.wz0){ball.z=F.wz0;f.vz*=-.5;wallHit=true;}
  if(wallHit)f.floored=true;
  if(f.vy!==0||ball.y>F.r){f.vy-=F.g*dt;ball.y+=f.vy*dt;
    if(ball.y<=F.r&&f.vy<0){ball.y=F.r;const v=Math.min(-f.vy,F.vmax);
      if(v>1)sfx.bounce(ball,Math.min(1,v/6));
      f.vy=v*F.e;f.vx*=F.fr;f.vz*=F.fr;if(f.vy<.7)f.vy=0;
      f.floored=true;}}
  else{f.floored=true;const k=Math.exp(-dt*F.roll);f.vx*=k;f.vz*=k;if(Math.hypot(f.vx,f.vz)<.04)ball.free=null;}
  if(f.floored)setRollAxis(f.vx,f.vz);
  ball.spin+=!f.floored&&f.flight?-dt*9:dt*Math.hypot(f.vx,f.vz)/F.r;}
// Der freie Ball prallt an Beinen und Hüfte ab, statt durch die Figuren zu rollen.
function bodyBounce(f){
  if(ball.y>1.05)return;
  for(const p of players){
    const x=ball.x-p.x,z=ball.z-p.z,d=Math.hypot(x,z),r=BALL_RADIUS+.17;
    if(d>=r||d<.001||p.jy>ball.y)continue;
    const nx=x/d,nz=z/d,v=f.vx*nx+f.vz*nz;
    ball.x=p.x+nx*r;ball.z=p.z+nz*r;
    if(v<0){f.vx-=1.45*v*nx;f.vz-=1.45*v*nz;f.floored=true;setRollAxis(f.vx,f.vz);}
  }
}
function finishShot(f){
  const end=f.end;f.end=null;
  end?.(f.make,f.motion.hits);
}
function releaseShot(f){
  const made=f.make===true;
  if(made){
    ball.x=0;ball.z=0;ball.y=rimHeight()-.46-BALL_RADIUS;
    if(!f.scored){f.scored=true;score();}
  }else if(Math.hypot(ball.x,ball.z)<.41){
    const angle=Math.atan2(ball.x,ball.z);
    ball.x=.41*Math.sin(angle);ball.z=.41*Math.cos(angle);
  }
  ball.fl=null;ball.free={vx:made?0:f.motion.vx,vy:-1.6,vz:made?0:f.motion.vz};
  finishShot(f);
}
function advanceShotFlight(f,dt){
  const r=rimFrame(),s=f.motion;
  const guideCutoff=Math.max(f.d+.85,(f.expectedTime||f.d)+.35);
  f.remainder+=dt;
  while(f.remainder>=1/240){
    f.remainder-=1/240;
    if(s.guided)guideShot(s,f.make);
    const hits=s.hits,boards=s.boards||0,preVx=s.vx,preVy=s.vy,preVz=s.vz;
    const result=stepShot(s,1/240,r);
    ball.x=s.x;ball.y=rimHeight()+s.y;ball.z=s.z;ball.spin-=11/240;
    f.t=Math.min(f.d,s.time);
    if((s.boards||0)>boards){
      sfx.board?.(clamp((s.lastBoardImp||Math.abs(preVz))/5.5,.3,1));
      const mh=Math.hypot(s.vx,s.vz);
      if(mh>.05)ball.spinAxis.set(-s.vz/mh,0,-s.vx/mh);
    }
    if(s.hits>hits){
      const imp=s.lastImpact||Math.max(Math.abs(preVy),Math.hypot(preVx,preVy,preVz)*.65);
      f.firstHit??=s.time;
      sfx.rim(clamp((imp-.1)/4.5,.28,1));rimHit(imp);if(G.phase==='outcome')G.slowT=Math.max(G.slowT,.35);
      // Fest terminierter Rebound im Anlauf beginnt am ersten Stahlkontakt.
      if(f.make===undefined){ball.fl=null;f.end?.();return;}
    }
    if(f.make===false&&s.hits>0&&!s.inside&&Math.hypot(s.x,s.z)>.45&&s.time>f.d+.6){
      ball.fl=null;
      ball.free={vx:s.vx,vy:s.vy,vz:s.vz,inNet:false,afterScore:()=>finishShot(f),flight:f};
      return;
    }
    const releaseCutoff=Math.max((f.firstHit??f.d)+1.5,(f.expectedTime||f.d)+.85);
    if(f.make!==undefined&&s.time>=releaseCutoff){releaseShot(f);return;}
    if(f.make!==undefined&&!s.guided&&((s.inside&&f.make===false)||
        (result==='miss'&&f.make)||s.time>guideCutoff)){
      s.guided=true;s.inside=false;continue;
    }
    if(f.make===true&&s.inside&&s.y<=0&&s.vy<0){
      ball.fl=null;
      ball.free={vx:s.vx,vy:s.vy,vz:s.vz,inNet:true,entry:f,flight:f,netDelay:Math.max(0,dt-f.remainder)};
      return;
    }
    if(result&&(!s.guided||(result==='score')===f.make&&(f.make||Math.hypot(s.x,s.z)>.405))){
      ball.fl=null;
      if(f.make===undefined){f.end?.();return;}
      const made=result==='score';
      ball.free={vx:s.vx,vy:s.vy,vz:s.vz,inNet:made&&!!cordNet,netDelay:Math.max(0,dt-f.remainder),afterScore:()=>finishShot(f),flight:f};
      if(made){f.scored=true;score();}
      return;
    }
  }
  // Die Physik rechnet in festen Schritten. Angezeigt wird der Ball um den Rest weitergeschoben,
  // sonst springt er in der Zeitlupe abwechselnd ein und zwei Schritte (bzw. steht still).
  ball.vis={x:s.vx*f.remainder,y:s.vy*f.remainder,z:s.vz*f.remainder};
}
function advancePass(f,dt){
  const floor=f.floor,t=Math.min(f.t,f.d);
  let u=t/f.d,y0=f.a.y,y1=f.b.y,d=f.d,v=u;
  if(floor){
    if(t<floor.time){
      d=floor.time;v=t/d;u=v*floor.split;y1=BALLF.r;
    }else{
      d-=floor.time;v=(t-floor.time)/d;u=lerp(floor.split,1,v);y0=BALLF.r;
    }
  }
  ball.x=lerp(f.a.x,f.b.x,u);ball.z=lerp(f.a.z,f.b.z,u);
  ball.y=lerp(y0,y1,v)+(floor?BALLF.g*d*d/8:f.h)*4*v*(1-v);
  const elapsed=t-Math.max(0,f.t-dt);
  ball.spin+=elapsed*f.spinRate;
  if(floor&&t>=floor.time){
    if(!floor.hit){floor.hit=true;sfx.bounce(ball,.8);}
    // Reibung am Boden gibt dem Ball Vorwärtsdrall.
    ball.spin-=Math.min(elapsed,t-floor.time)*f.spinRate*1.6;
  }
}
// Neuer Look: Nah am Gegner wird tiefer und dafür schneller gedribbelt, dazu ein kleiner Unterschied je Figur.
const dribTall=o=>NEU&&o.rig.glb?dribKind(o).tall*(1-.2*(o.rig.cur.guard||0)):1;
function updBall(dt){
  if(ball.pass)ball.pass.t+=dt;
  if(ball.fl?.motion){advanceShotFlight(ball.fl,dt);return;}
  if(ball.fl){const f=ball.fl;f.t+=dt;const u=clamp(f.t/f.d,0,1);
    if(f.pass)advancePass(f,dt);
    else{ball.x=lerp(f.a.x,f.b.x,u);ball.z=lerp(f.a.z,f.b.z,u);ball.y=lerp(f.a.y,f.b.y,u)+f.h*4*u*(1-u);ball.spin+=dt*14;}
    // Landet der Flug am Boden (nach dem Korb, Fehlwurf, Block), springt der Ball von dort frei weiter (bounceBall)
    if(u>=1&&!f.receiver){ball.fl=null;if(f.b.y<.3){sfx.bounce(ball);const vy=Math.max((f.b.y-f.a.y-4*f.h)/f.d,-BALLF.vmax);
      ball.free={vx:(f.b.x-f.a.x)/f.d*BALLF.fr,vy:-vy*BALLF.e,vz:(f.b.z-f.a.z)/f.d*BALLF.fr,floored:true};setRollAxis(ball.free.vx,ball.free.vz);}f.end?.();}}
  else if(ball.owner){ball.free=null;const o=ball.owner,a=o.ang,lx=Math.cos(a),lz=Math.sin(a),fx=Math.sin(a),fz=-Math.cos(a);
    if(o.spd>.35)setRollAxis(o.vx,o.vz);else ball.spinAxis.set(Math.cos(a),0,-Math.sin(a));
    // Fang-Rückstoß (Recoil/Absorption proportional zur Passgeschwindigkeit)
    let recX=0,recY=0,recZ=0;
    if(o.recoil){
      const rc=o.recoil;rc.t+=dt;
      const ru=rc.t/rc.d,A=o.act;
      const fade=A&&/shoot|layup/.test(A.k)?1-smooth(clamp(A.t/.07,0,1)):1;
      if(ru>=1||fade<.002){o.recoil=null;o.recoilEnv=0;o.recoilOff=null;}
      else{
        const peak=.28,env=(ru/peak)*Math.exp(1-ru/peak)*smooth(clamp((1-ru)/.30,0,1))*fade;
        o.recoilEnv=env*rc.mag;
        recX=rc.dx*.12*o.recoilEnv;recZ=rc.dz*.12*o.recoilEnv;recY=-.045*o.recoilEnv;
        o.recoilOff=[recX,recY,recZ];
      }
    }else{o.recoilEnv=0;o.recoilOff=null;}
    if(ball.hold||o.act?.k==='catch'){o.wasHeld=true;o.dribPos=null;o.lastCos=Math.cos(o.drib);
      if(o.layGather){
        const g=o.layGather;
        if(!g.b0){
          g.b0=[ball.x-o.x,ball.y,ball.z-o.z];
          const sb0=g.side>0?1:-1;
          const d0=Math.hypot(g.b0[0]-(lx*sb0*.21+fx*.35),g.b0[1]-1.0,g.b0[2]-(lz*sb0*.21+fz*.35));
          g.pickDur=clamp(d0/3.4,.11,.20);
        }
        g.t+=dt;
        const gu=smooth(clamp(g.t/Math.max(g.d,.05),0,1)),pick=smooth(clamp(g.t/(g.pickDur||.12),0,1)),sb=g.side>0?1:-1;
        // 2-Schritt-Gather: weich aus echter Live-Ballposition aufnehmen (0 Teleport!), tief genug vor der Brust/Hüfte (kein Kinn-Verdecken, oElb ≥ 72°)
        const lat=lerp(.21,.15,gu),fwd=lerp(.35,.33,gu),dip=o.rig?.cur?.dip||0;
        const tx=o.x+lx*sb*lat+fx*fwd+recX,tz=o.z+lz*sb*lat+fz*fwd+recZ;
        const ty=lerp(1.00,1.14,gu)-dip*.72+(o.jy||0)+recY;
        ball.x=lerp(o.x+g.b0[0],tx,pick);ball.y=lerp(g.b0[1],ty,pick);ball.z=lerp(o.z+g.b0[2],tz,pick);
        o.bring=null;
      }else{
        const sa=o.act&&o.act.k==='shoot'?o.act:null;
        ball.x=o.x+fx*(sa?.2:.33)+recX;ball.z=o.z+fz*(sa?.2:.33)+recZ;
        ball.y=(sa?lerp(1.25,2.3,clamp((sa.t-.08)/.14,0,1)):o.armsUp>0?2.25:1.18)+(o.jy||0)+recY;
        if(o.bring){const b=o.bring;b.t+=dt;const u=smooth(clamp((b.t-b.wait)/b.d,0,1));if(u===1||sa||o.act?.k==='layup')o.bring=null;else ball.y=lerp(b.y,ball.y,u);}
      }}
    else{
      const ahead=NEU?.25+.08*clamp((o.spd-2)/4,0,1):.28;
      // Weicher Handseiten-Übergang verhindert 70-cm-Sprung bei plötzlichem dside-Wechsel
      o.dsideVis=o.dsideVis===undefined?o.dside:lerp(o.dsideVis,o.dside,dt>1e-4?1-Math.exp(-dt*14):0);
      const tx=o.x+lx*o.dsideVis*.31+fx*ahead,tz=o.z+lz*o.dsideVis*.31+fz*ahead;
      // Laterale Dribble-Trägheit über kritisch gedämpfte Feder (120-Hz-Teilschritte, deterministisch)
      if(!o.dribPos||Math.hypot(o.dribPos.x-tx,o.dribPos.z-tz)>1.2){
        o.dribPos={x:tx,z:tz,vx:o.vx||0,vz:o.vz||0};
      }else if(dt>1e-4){
        const dp=o.dribPos,n=Math.max(1,Math.ceil(dt*120)),h=dt/n,wn=18;
        for(let j=0;j<n;j++){
          dp.vx+=((tx-dp.x)*wn*wn-2*wn*(dp.vx-(o.vx||0)))*h;
          dp.vz+=((tz-dp.z)*wn*wn-2*wn*(dp.vz-(o.vz||0)))*h;
          dp.x+=dp.vx*h;dp.z+=dp.vz*h;
        }
        // Weich auf realistische Armreichweite (≤ 0,16 m um die Zieltasche) begrenzen
        const ox=dp.x-tx,oz=dp.z-tz,ol=Math.hypot(ox,oz);
        if(ol>1e-4){const lim=.16*Math.tanh(ol/.16)/ol;dp.x=tx+ox*lim;dp.z=tz+oz*lim;}
      }
      ball.x=o.dribPos.x;ball.z=o.dribPos.z;
      const c=Math.cos(o.drib),phase=(o.drib/Math.PI+.5)%1;
      ball.y=BALL_RADIUS+.84*dribTall(o)*4*phase*(1-phase);ball.spin+=dt*(o.spd>.35?o.spd/BALL_RADIUS:1.5);
      if(o.wasHeld){o.wasHeld=false;o.lastCos=c;o.drop={x:BL.x-o.x,y:BL.y,z:BL.z-o.z,t:0};o.dribPos={x:BL.x,z:BL.z,vx:o.vx||0,vz:o.vz||0};}
      if(o.drop){
        const hand=o.drop;hand.t+=dt;
        const u=smooth(clamp(hand.t/.14,0,1));
        ball.x=lerp(o.x+hand.x,ball.x,u);ball.y=lerp(hand.y,ball.y,u);ball.z=lerp(o.z+hand.z,ball.z,u);
        o.dribPos.x=ball.x;o.dribPos.z=ball.z;
        o.lastCos=c;
        if(u===1)o.drop=null;
      }else{
        const lateStop=G.phase==='approach'&&G.stopElapsed!==null&&G.stopElapsed>.35*TAPE_STOP;
        if(c!==0&&Math.sign(c)!==Math.sign(o.lastCos??1)&&ball.y<.22&&!lateStop&&(G.phase==='approach'||G.phase==='outcome'))sfx.dribble(ball);
        if(c!==0)o.lastCos=c;
      }}}
  else if(ball.free&&!ball.free.inNet){
    const f=ball.free;bounceBall(f,dt);bodyBounce(f);
    if(f.flight&&f.afterScore){
      f.flight.motion.time+=dt;
      const releaseCutoff=Math.max((f.flight.firstHit??f.flight.d)+1.5,(f.flight.expectedTime||f.flight.d)+.85);
      if(f.flight.motion.time>=releaseCutoff){
        const done=f.afterScore;f.afterScore=null;done();return;
      }
    }
    if(f.afterScore&&ball.y<=BALLF.r){const after=f.afterScore;f.afterScore=null;after();}
  }
}

