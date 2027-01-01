// Spielfluss: Wer gerade keinen eigenen Auftrag hat, spielt nach der Entscheidung weiter, statt stehen zu bleiben.
// Teil des Spiels: Alle Dateien in js/ sind normale Skripte (kein Build), Reihenfolge wie in index.html.
//
// Vorrang haben immer die Wege aus Builder, outcome und defRun (goTo/setPath). Erst wenn so ein Weg zu Ende ist, übernimmt
// flowPlayers: Angreifer laufen im Schnellangriff ihre Bahn weiter oder suchen eine Lücke, Verteidiger laufen zurück und
// zu ihrem Gegenspieler, beim Wurf geht es zum Rebound, nach einem Ballgewinn in die andere Richtung.
// Alles hängt nur an Positionen und Trikotnummer (kein Zufall), damit „Nochmal ansehen“ gleich abläuft.
const FLOW={acc:6.5,run:5.6,cut:3.1,lane:1.35};
// Fester Wert 0–1 je Figur für Reaktionszeit, Tempo und Schrittphase
const ownPace=(p,k=1)=>((p.num*.618+(p.team==='def'?.41:0)+players.indexOf(p)*.271)*k)%1;
// Zufall für Reaktionen (wer jubelt, wer enttäuscht ist): hängt nur an Runde und Figur, damit „Nochmal ansehen“ gleich abläuft
const moodRoll=(p,n)=>mulberry(((G.sc?.fseed??G.sc?.seed??0)^(players.indexOf(p)*7919+n))>>>0)();
// Weg zu Ende? Ein Rundungsrest am Entscheidungsmoment zählt nicht. Wer ausweichen musste und noch neben seinem Weg ist,
// darf erst ankommen (höchstens 0,4 s), sonst ginge das Ziel aus goTo verloren.
function pathDone(p){
  if(!p.path)return true;
  const e=p.path[p.path.length-1],over=p.pt-e[0];
  return over>=-.03&&(over>=.4||G.t<.1||Math.hypot(p.x-e[1],p.z-e[2])<.3);
}

// Nach dem Bau der Aufstellung: Wer im Entscheidungsmoment mitten im Lauf ist, bremst dafür nicht ab (Endpunkt und Zeit
// bleiben gleich), und Nebenfiguren laufen nicht alle im selben Takt los.
function looseApproach(info,T){
  const fixed=new Set(['H','M',info.ballAt,info.feed?.from,info.give?.from,info.give?.to,info.shotUp?.by,info.cutter]);
  for(const p of players){
    if(p===role('H')||p.role===info.shotUp?.by||!p.path||p.path.length<2)continue;
    const P=p.path,a=P[P.length-2],b=P[P.length-1];
    if(!fixed.has(p.role)&&p.role!=='dH'&&p.role!==info.helper){
      const k=.9+.2*ownPace(p),Q=P.map(w=>[warpT(w[0],T,k),w[1],w[2]]);
      // Gerade Wege brauchen einen Zwischenpunkt, sonst ändert sich nichts.
      if(P.length===2&&p.lin&&a[0]===0&&b[0]>=T-.05)Q.splice(1,0,[warpT(T*.5,T,k),lerp(a[1],b[1],.5),lerp(a[2],b[2],.5)]);
      if(pathVmax(Q,p.lin)<=Math.max(LATE_VMAX,pathVmax(P,p.lin)))p.path=Q;
    }
    if(b[0]>=T-.05&&Math.hypot(b[1]-a[1],b[2]-a[2])/(b[0]-a[0])>1.5)p.path.rollOut=true;
  }
}
// Zweite Entscheidung: Wer dort keinen neuen Weg bekommt, läuft aus, statt sofort zu stehen.
function coast(p){
  if(p===ball.owner||p.path.length>1||p.spd<1)return;
  const d=Math.min(1.1,p.spd*.3),t=2*d/p.spd;
  setPath(p,[[0,p.x,p.z],[t,p.x+p.vx/p.spd*d,p.z+p.vz/p.spd*d]],true);p.path.coast=true;
}

// Jubel und Enttäuschung spielen auf der Stelle. Wer noch läuft, läuft erst weich aus (p.mood) und reagiert dann.
const MOOD_SPD=.9;
function react(p,k,d,o){
  if(G.phase==='outcome'&&p!==shooter&&(p.spd>MOOD_SPD||!pathDone(p)))p.mood=[k,d,o];
  else{p.mood=null;act(p,k,d,o);}
}

const FLOW_FREE_M=new Set(['stopDrive','driveB','pullB','delay','smother','pickPass']);
function flowBusy(p,carrier){
  const sc=G.sc,c=G.choice;
  if(p===carrier||p===shooter||p.leapPending||p===ball.pass?.from||p.role===sc.cutter||c==='pass:'+p.role&&!p.missed)return true;
  // Dein Gegenspieler wartet nur, wenn das Ergebnis (defRun) ihn noch braucht.
  if(p.role==='M'&&!FLOW_FREE_M.has(c?sc.spots?.find(s=>'spot:'+s.id===c)?.res:sc.slowRes))return true;
  if(p.act&&!/pass|catch/.test(p.act.k))return true;
  // Du selbst läufst nur nach einem Pass weiter. Sonst ist deine Bewegung die Antwort und bleibt, wie sie ist.
  return p===Hd&&!(p.team==='off'&&c?.startsWith('pass:')&&!sc.outcome&&G.t>.45);
}
// Freie Plätze im Angriff: Ecken, Flügel, oben
const FLOW_SPOTS=[[-6.4,-.6],[6.4,-.6],[-5.7,-4.6],[5.7,-4.6],[-2.3,-7.9],[2.3,-7.9]];
function freeSpot(p,min,max){
  let best=null,cost=Infinity;
  for(const [x,z] of FLOW_SPOTS){
    const d=Math.hypot(x-p.x,z-p.z);if(d<min||d>max)continue;
    let c=d+(Math.sign(x)!==Math.sign(p.x)?5:0);
    for(const q of players)if(q!==p&&q.team===p.team){
      const goal=q.flow?.goal||q;c+=4*Math.max(0,3-Math.hypot(goal.x-x,goal.z-z));
    }
    if(c<cost){cost=c;best=pt(x,z);}
  }
  return cost<max+4?best:null;
}
function flowMode(carrier){
  if(carrier?.team==='def')return'turn';
  if(ball.fl?.shot||ball.free||shooter)return'shot';
  return'play';
}
function attackGoal(p,mode){
  const d=Math.hypot(p.x,p.z)||1;
  if(mode==='turn')return{...pt(p.x*.75,Math.max(p.z-9,-24)),v:5};
  if(mode==='shot'){
    if(p.z<-9.3)return{...pt(p.x*.8,-8.2),v:3.6};
    if(d>6.3)return{...pt(p.x*.7,-8.8),v:2.6};
    return{...pt(p.x/d*2.1,p.z/d*2.1),v:3.4};
  }
  if(p.z<-9.3){const s=freeSpot(p,0,40)||pt(p.x,-8);return{...s,v:FLOW.run};}
  if(d<3.6)return{...pt((ball.x>0?-1:1)*2.5,-1.1),v:FLOW.cut};
  const s=freeSpot(p,1,4.2)||pt(p.x,p.z);
  // Nur ein Stück in die Lücke, nicht quer durchs Feld
  const l=Math.hypot(s.x-p.x,s.z-p.z)||1,k=Math.min(1,2.4/l);
  return{...pt(lerp(p.x,s.x,k),lerp(p.z,s.z,k)),v:FLOW.cut};
}
function defendGoal(p,mode,carrier){
  if(mode==='turn')return{...pt(p.x*1.15,Math.max(p.z-9,-24)),v:5};
  const m=players.find(o=>o.team==='off'&&GUARD[o.role]===p)||(p.role[0]==='d'&&role(p.role.slice(1)));
  // Erst zurück in die Zone, dann zum Gegenspieler
  if(p.z<-9.3)return{...pt(clamp((m?m.x:p.x)*.4,-2.4,2.4),-4.6),v:FLOW.run};
  if(!m)return{...pt(p.x*.6,-3.2),v:FLOW.cut};
  const d=Math.hypot(m.x,m.z)||1,gap=Math.min(mode==='shot'?.8:1.25,d*.5);
  let x=m.x-m.x/d*gap,z=m.z-m.z/d*gap;
  if(mode==='play'&&m!==carrier){const far=clamp((Math.hypot(m.x-ball.x,m.z-ball.z)-3)/7,0,1)*.4;x=lerp(x,0,far);z=lerp(z,-2.4,far);}
  return{...pt(x,z),v:Math.hypot(x-p.x,z-p.z)>3?5:FLOW.cut};
}
// Platz für die eigentliche Aktion: Weg zwischen Ball und Korb und der Raum um den Ballführer bleiben frei.
function clearOfAction(p,g,from){
  const l=Math.hypot(from.x,from.z);
  if(l<.5)return;
  const ux=-from.x/l,uz=-from.z/l,x=g.x-from.x,z=g.z-from.z,along=x*ux+z*uz,across=x*uz-z*ux;
  if(along<-.6||along>l+.4||Math.abs(across)>=FLOW.lane)return;
  const own=(p.x-from.x)*uz-(p.z-from.z)*ux,push=(Math.sign(own)||1)*FLOW.lane-across;
  g.x+=uz*push;g.z-=ux*push;
}
// Abpraller nach einem Fehlwurf: Der nächste freie Verteidiger läuft hin und hebt den Ball auf, statt dass alle zuschauen.
function looseBall(){
  const f=ball.free;
  if(!f||f.inNet||f.flight?.make!==false)return null;
  let c=f.chaser;
  if(!c){let best=7;
    for(const p of players){
      const d=Math.hypot(p.x-ball.x,p.z-ball.z);
      if(p.team==='def'&&p!==Hd&&d<best&&pathDone(p)&&!(p.act&&!/cheer|sad/.test(p.act.k))){best=d;c=p;}
    }
    f.chaser=c;
  }
  // Erst nach der Auswertung des Wurfs (afterScore) aufheben, sonst ginge ihr Rückruf verloren
  if(c&&!f.afterScore&&ball.y<1.25&&Math.hypot(c.x-ball.x,c.z-ball.z)<.62){
    const y=ball.y;ball.owner=c;ball.hold=true;ball.free=null;act(c,'catch',.3);lowerBall(c,y,0,.35);return null;}
  return c||null;
}
// Setzt für alle ohne Auftrag die Wunschgeschwindigkeit (p.flow.vx/vz), movePlayers macht daraus die Schritte.
function flowPlayers(){
  if(G.phase!=='outcome'||!G.sc){for(const p of players)p.flow=p.mood=null;return;}
  const carrier=ball.owner||ball.pass?.receiver||ball.fl?.receiver||null,mode=flowMode(carrier),chaser=looseBall();
  const inbounds=G.sc?.play!=='inb'&&G.sc?.play!=='dinb';
  for(const p of players){
    if(p===chaser){p.mood=null;if(p.act&&/cheer|sad/.test(p.act.k))p.act=null;}
    if(!pathDone(p)||p.leapPending){p.flow=null;continue;}
    // Wer inzwischen den Ball hat oder bekommt, reagiert nicht mehr
    if(p.mood&&p===carrier)p.mood=null;
    if(p.mood&&!p.act&&p.spd<=MOOD_SPD){act(p,...p.mood);p.mood=null;}
    if(p.mood||p!==chaser&&flowBusy(p,carrier)){
      // Wartet auf seinen Einsatz oder reagiert: aus dem Lauf weich ausbremsen, danach stehen
      // (ramp mitnehmen: sonst beginnt die Bremse in jedem Bild bei null, und die Figur gleitet ungebremst weiter)
      p.flow=p!==shooter&&p.spd>.4?{x:p.flow?.x??p.ivx??p.vx,z:p.flow?.z??p.ivz??p.vz,tx:0,tz:0,acc:5,ramp:p.flow?.ramp,mode:null,at:G.t}:null;
      continue;
    }
    if(p.flow?.acc)p.flow=null;
    const moving=p.spd>1.2;
    let f=p.flow;
    if(!f)f=p.flow={x:p.ivx??p.vx,z:p.ivz??p.vz,mode:null,at:G.t+(moving?0:.08+.35*ownPace(p,3)),goal:null};
    if(f.mode!==mode){if(f.mode)f.at=G.t+.05+.25*ownPace(p,5);f.mode=mode;f.fresh=true;}
    if(G.t>=f.at){
      if(p===chaser)f.goal={...pt(ball.x+ball.free.vx*.35,ball.z+ball.free.vz*.35),v:4.4};
      else if(p.team==='def')f.goal=defendGoal(p,mode,carrier);
      else if(f.fresh)f.goal=attackGoal(p,mode);
      f.fresh=false;
    }
    let tx=0,tz=0;
    if(f.goal){
      const g={x:f.goal.x,z:f.goal.z};
      const act=carrier||shooter;if(p!==chaser&&mode!=='turn'&&act&&act.team==='off')clearOfAction(p,g,act);
      g.x=clamp(g.x,-7,7);g.z=clamp(g.z,-25.8,1.15);
      const dx=g.x-p.x,dz=g.z-p.z,d=Math.hypot(dx,dz);
      // Weich ankommen: Tempo so, dass der Bremsweg reicht
      const v=d<.12?0:Math.min(f.goal.v*(.92+.16*ownPace(p,7)),Math.sqrt(2*FLOW.acc*.45*d));
      if(d>.001){tx=dx/d*v;tz=dz/d*v;}
    }
    // Nicht in andere hineinlaufen
    for(const q of players)if(q!==p){
      const x=p.x-q.x,z=p.z-q.z,d=Math.hypot(x,z);
      if(d<1&&d>.001){const k=(1-d)*2.2;tx+=x/d*k;tz+=z/d*k;}
    }
    // Sanftes Einlenken vor Seiten- und Grundlinie, damit niemand aus dem Spielfeld driftet
    if(inbounds){
      if(Math.abs(p.x)>6.85)tx-=Math.sign(p.x)*clamp((Math.abs(p.x)-6.85)/.55,0,1)*3.5;
      if(p.z>.95)tz-=clamp((p.z-.95)/.55,0,1)*3.5;
      else if(p.z<-25.6)tz+=clamp((-25.6-p.z)/.55,0,1)*3.5;
    }
    f.tx=tx;f.tz=tz;
  }
}
function flowStep(p,h){
  const f=p.flow,dx=f.tx-f.x,dz=f.tz-f.z,d=Math.hypot(dx,dz);
  const rate=f.acc||FLOW.acc,k=d>0?Math.min(1,rate*h/d):0;
  // Weiches Anfahren ab 0 beim Übergang aus evalPath verhindert abrupte Geschwindigkeits- und Lean-Knicke
  const prev=f.ramp||0;
  f.ramp=Math.min(1,prev+h*6);
  const s=prev<.05?k*Math.min(prev,.02):k*prev;
  f.x+=dx*s;f.z+=dz*s;
  if(G.sc?.play!=='inb'&&G.sc?.play!=='dinb'){
    if(Math.abs(p.x)>7.05&&f.x*Math.sign(p.x)>0)f.x*=Math.max(0,1-clamp((Math.abs(p.x)-7.05)/.35,0,1)*12*h);
    if(p.z>1.15&&f.z>0)f.z*=Math.max(0,1-clamp((p.z-1.15)/.35,0,1)*12*h);
    else if(p.z<-25.85&&f.z<0)f.z*=Math.max(0,1-clamp((-25.85-p.z)/.35,0,1)*12*h);
  }
  p.dx=f.x*h;p.dz=f.z*h;
  if(G.sc?.play!=='inb'&&G.sc?.play!=='dinb'){
    const nx=p.x+p.dx,nz=p.z+p.dz;
    if(nx>7.40&&p.dx>0){p.dx=Math.max(0,7.40-p.x);if(f.x>0)f.x=0;}
    else if(nx<-7.40&&p.dx<0){p.dx=Math.min(0,-7.40-p.x);if(f.x<0)f.x=0;}
    if(nz>1.48&&p.dz>0){p.dz=Math.max(0,1.48-p.z);if(f.z>0)f.z=0;}
    else if(nz<-26.25&&p.dz<0){p.dz=Math.min(0,-26.25-p.z);if(f.z<0)f.z=0;}
  }
}
// Der „Weg“ einer frei laufenden Figur ist ihr aktueller Platz: Folgeaktionen (goTo, passTo) starten von dort.
function flowDone(p){p.path=[[0,p.x,p.z]];p.pt=0;p.lin=true;}
