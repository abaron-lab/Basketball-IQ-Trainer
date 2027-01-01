// Liste der Spielzüge (PLAYS), Positions-Symbole, Kurznamen (SHORT) und Szenario-Aufbau.
// Teil des Spiels: Alle Dateien in js/ sind normale Skripte (kein Build), Reihenfolge wie in index.html.

// Positions-Symbol wie auf der Taktiktafel: Halbfeld mit markierter Position und Nummer
function posIcon(k){const P=POS[k],[x,y]=P.at;return`<svg viewBox="0 0 60 48" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">
<rect x="2" y="2" width="56" height="44" rx="3"/><path d="M6 2v8a24 24 0 0 0 48 0V2"/><rect x="22" y="2" width="16" height="17"/><path d="M22 19a8 8 0 0 0 16 0"/>
<path d="M25.5 5.5h9"/><circle cx="30" cy="8.6" r="2.2"/>
<circle cx="${x}" cy="${y}" r="8.4" fill="${P.red?'#ff6b5e':'#ffc83d'}" stroke="#0d1322" stroke-width="1.5"/><text x="${x}" y="${y+4.2}" text-anchor="middle" fill="#1a1300" stroke="none" font-family="Nunito,Arial,sans-serif" font-weight="900" font-size="12.5">${P.num}</text></svg>`;}
const posBadge=k=>`<i class="posb">${POS[k].num}</i>`;
const PLAYS={
  top:{th:['hilfe','wurf'],pos:'pg',name:'Aufbau über die Mitte',desc:'Ball nach vorne bringen und die Verteidigung lesen',T:[3.6,3.0,2.6],vars:(M)=>M===5?['drive','helpL','helpR','sag','helpC','helpK']:['drive','helpL','helpR','sag','helpC'],build:buildTop},
  break:{th:['schnell','umschalten'],pos:'pg',name:'Schnellangriff',desc:'Ballgewinn! 3 gegen 2 nach vorne',T:[3.3,2.9,2.5],vars:()=>['drive','stopL','stopR'],build:buildBreak},
  wing:{th:['hilfe'],pos:'pg',name:'Angriff über den Flügel',desc:'Von der Seite zum Korb ziehen',T:[3.4,3.0,2.6],vars:(M)=>M===5?['drive','helpTop','helpC','helpK','sag']:['drive','helpTop','helpC','sag'],build:buildWing},
  give:{th:['ohneball','ballbewegen','platz'],pos:'pg',name:'Pass und geh',desc:'Nach dem Pass: schneiden oder Platz machen?',T:[3.6,3.1,2.7],vars:()=>['cut','stay'],build:buildGive},
  backdoor:{th:['ohneball','backdoor'],pos:'pg',name:'Backdoor-Cut',desc:'Der Verteidiger stellt den Passweg zu …',T:[3.6,3.0,2.6],vars:(M,L)=>L>=2?['cut','cut','helpC','gap']:['cut','gap'],build:buildBackdoor},
  wcatch:{th:['hilfe','einseins','wurf'],pos:'wing',name:'Pass auf den Flügel',desc:'Fang den Ball und lies deinen Verteidiger',T:[3.6,3.1,2.7],vars:(M)=>M===5?['shot','drive','helpC','helpK']:['shot','drive','helpC'],build:buildWCatch},
  wcut:{th:['ohneball','backdoor'],pos:'wing',name:'Ohne Ball: Backdoor?',desc:'Wo steht dein Verteidiger?',T:[3.4,3.0,2.6],vars:()=>['deny','sag','dribble'],build:buildWCut},
  wbreak:{th:['schnell'],pos:'wing',name:'Schnellangriff als Läufer',desc:'Lauf die Seitenlinie entlang nach vorne',T:[3.4,3.0,2.6],vars:()=>['drive','stopPG','stopOR'],build:buildWBreak},
  xpass:{th:['ballbewegen','wurf'],pos:'wing',name:'Extra-Pass',desc:'Der Aufbau zieht und passt zu dir',T:[3.6,3.1,2.7],vars:()=>['open','close','fly'],build:buildXPass},
  two:{th:['schnell'],pos:'wing',name:'2 gegen 1 vom Flügel',desc:'Ein Verteidiger für zwei Angreifer',T:[3.4,3.0,2.6],vars:()=>['toYou','stayK','middle'],build:buildTwo},
  cpost:{th:['hilfe'],pos:'center',name:'Ball am Brett',desc:'Dreh dich zur Mitte und lies die Hilfe',T:[3.6,3.2,2.8],vars:(M)=>M===5?['drive','helpW','helpT','helpK']:['drive','helpW','helpT'],build:buildCPost},
  chigh:{th:['einseins','wurf','backdoor'],pos:'center',name:'Ball an der Freiwurflinie',desc:'Komm hoch und fordere den Ball',T:[3.4,3.0,2.6],vars:()=>['shot','drive','backdoor'],build:buildCHigh},
  cdive:{th:['ohneball','platz'],pos:'center',name:'Aufbau zieht zum Korb',desc:'Du hast keinen Ball. Was machst du?',T:[3.4,3.0,2.6],vars:()=>['help','stay','helpW'],build:buildCDive},
  dball:{th:['einseins','abwehr'],pos:'def',name:'Gegenspieler mit Ball',desc:'Dein Gegenspieler bekommt den Ball',T:[3.2,2.8,2.4],vars:()=>['wing','top','corner'],build:buildDBall},
  dpass:{th:['abwehr'],pos:'def',name:'Ein Pass entfernt',desc:'Der Ball ist beim Nachbarn',T:[3.2,2.8,2.4],vars:()=>['wing','top','post'],build:buildDPass},
  dhelp:{th:['abwehr'],pos:'def',name:'Zwei Pässe entfernt',desc:'Der Ball ist auf der anderen Seite',T:[3.2,2.8,2.4],vars:()=>['wing','corner','top'],build:buildDHelp},
  drot:{th:['abwehr'],pos:'def',name:'Aushelfen',desc:'Der Ballführer ist an seinem Verteidiger vorbei',T:[3.2,2.8,2.4],vars:()=>['top','mid','base'],build:buildDRot},
  dclose:{th:['abwehr'],pos:'def',name:'Close-out',desc:'Der Ball kommt zu deinem Gegenspieler: hinlaufen und abstoppen',T:[3.4,3.0,2.6],vars:()=>['wing','corner','top'],build:buildDClose},
  djump:{th:['abwehr'],pos:'def',name:'Mitgehen beim Pass',desc:'Der Ball wandert. Wo stehst du jetzt?',T:[3.4,3.0,2.6],vars:()=>['away','toward'],build:buildDJump},
  dback:{th:['umschalten','abwehr'],pos:'def',name:'Zurück in die Abwehr',desc:'Ballverlust! Sprint zurück. Wohin?',T:[3.4,3.0,2.6],vars:()=>['first','ball','man'],build:buildDBack},
  p2on1:{th:['schnell'],pos:'pg',name:'2 gegen 1',desc:'Schnellangriff mit einem Läufer gegen einen Verteidiger',T:[3.3,2.9,2.5],vars:()=>['lay','pass'],build:buildP2on1},
  pback:{th:['einseins','wurf'],pos:'pg',name:'Center passt zurück',desc:'Der Center passt zurück. Werfen oder vorbeiziehen?',T:[3.6,3.1,2.7],vars:()=>['fly','shot'],build:buildPBack},
  wspace:{th:['ohneball','platz'],variants:{corner:['ecke']},pos:'wing',name:'Mitspieler zieht zum Korb',desc:'Ohne Ball: in die Ecke oder in die Lücke?',T:[3.4,3.0,2.6],vars:()=>['corner','gap'],build:buildWSpace},
  wcorner:{th:['wurf','ecke'],pos:'wing',name:'Ball in der Ecke',desc:'Pass ans Brett, Grundlinie oder Wurf?',T:[3.6,3.1,2.7],vars:()=>['post','base','shot'],build:buildWCorner},
  dcut:{th:['backdoor','abwehr'],pos:'def',name:'Backdoor verteidigen',desc:'Dein Gegenspieler schneidet hinter deinem Rücken',T:[3.4,3.0,2.6],vars:()=>['cut','fake'],build:buildDCut},
  dtwo:{th:['umschalten','abwehr'],pos:'def',name:'Unterzahl 1 gegen 2',desc:'Schnellangriff gegen dich allein',T:[3.4,3.0,2.6],vars:()=>['early','late'],build:buildDTwo},
  rimrun:{th:['schnell','umschalten'],pos:'center',name:'Rim Run',desc:'Schnellangriff: Sprint zum Korb oder hinten bleiben?',T:[3.6,3.1,2.7],vars:()=>['run','back'],build:buildRimRun},
  dkick:{th:['hilfe'],variants:{kickK:['ecke']},pos:'pg',name:'Durchbruch & Kick-out',desc:'Zieh in die Zone. Wer springt dir in den Weg?',T:[3.4,3.0,2.6],vars:(M)=>M===5?['lay','kickL','kickR','dump','kickK']:['lay','kickL','kickR','dump'],build:(v,T,L,M)=>buildDKick(v,T,L,M,'top')},
  plong:{th:['schnell','umschalten'],pos:'pg',name:'Ballgewinn: langer Pass?',desc:'Schau sofort nach vorne!',T:[3.2,2.8,2.4],vars:()=>['longL','longR','drive'],build:(v,T,L,M)=>buildLong(v,T,L,M,'pg')},
  wdrive:{th:['hilfe'],variants:{kickK:['ecke']},pos:'wing',name:'Durchbruch vom Flügel',desc:'Zieh zum Korb und lies die Hilfe',T:[3.4,3.0,2.6],vars:(M)=>M===5?['lay','kickTop','kickOW','dump','kickK']:['lay','kickTop','dump','kickOW'],build:(v,T,L,M)=>buildDKick(v,T,L,M,'wing')},
  clong:{th:['schnell','umschalten'],pos:'center',name:'Rebound & langer Pass',desc:'Du hast den Rebound. Wer ist vorne frei?',T:[3.2,2.8,2.4],vars:()=>['longL','longR','outlet'],build:(v,T,L,M)=>buildLong(v,T,L,M,'center')},
  swing:{th:['ballbewegen'],pos:'pg',name:'Seite wechseln',desc:'Die Abwehr steht auf einer Seite. Wohin mit dem Ball?',T:[3.6,3.1,2.7],vars:()=>['swing','gap','drive'],build:buildSwing},
  cflash:{th:['ohneball','ballbewegen'],pos:'center',name:'Flash-Cut',desc:'Dein Flügel braucht Hilfe. Zum Ball laufen oder unten bleiben?',T:[3.4,3.0,2.6],vars:()=>['flash','busy'],build:buildCFlash},
  creb:{th:['hilfe','wurf'],variants:{kickK:['ecke']},pos:'center',name:'Offensiv-Rebound',desc:'Dein Flügel wirft daneben. Du holst den Ball. Und jetzt?',T:[3.6,3.1,2.7],vars:(M)=>M===5?['put','kickO','kickP','kickK']:['put','kickO','kickP'],build:buildCReb},
  crun:{th:['schnell'],pos:'center',name:'Rim Run mit Ball',desc:'Du sprintest zum Korb und bekommst den Ball im Lauf',T:[3.6,3.1,2.7],vars:()=>['lay','helpW','helpO'],build:buildCRun},
  inb:{th:['ballbewegen'],pos:'pg',name:'Einwurf',desc:'Du wirfst an der Seitenlinie ein. Wer bietet sich an?',T:[3.6,3.1,2.7],vars:()=>['come','back','post','safe'],build:buildInbound},
  dbox:{th:['abwehr'],pos:'def',name:'Ausblocken',desc:'Der Gegner wirft. Wo stellst du dich hin?',T:[3.4,3.0,2.6],vars:()=>['wing','post','top'],build:buildDBox},
  wpost:{th:['ballbewegen'],pos:'wing',name:'Pass zum Center',desc:'Dein Center steht am Brett. Kannst du ihn anspielen?',T:[3.6,3.1,2.7],vars:()=>['behind','front','sag'],build:buildWPost},
  dpick:{th:['einseins','abwehr'],pos:'def',name:'Dribbling beendet',desc:'Dein Gegenspieler nimmt den Ball auf. Wie nah gehst du ran?',T:[3.4,3.0,2.6],vars:()=>['wing','top','live'],build:buildDPick},
  whelp:{th:['ohneball','platz'],pos:'wing',name:'Mitspieler in Not',desc:'Ohne Ball: Dein Aufbau kann nicht mehr dribbeln. Hilfst du?',T:[3.6,3.1,2.7],vars:()=>['come','busy'],build:buildWHelp},
  p3on1:{th:['schnell'],pos:'pg',name:'3 gegen 1',desc:'Schnellangriff zu dritt gegen einen Verteidiger',T:[3.6,3.2,2.8],vars:()=>['passL','passR','lay'],build:buildP3on1},
  cturn:{th:['einseins'],pos:'center',name:'Drehen am Brett',desc:'Rücken zum Korb: Wo steht dein Verteidiger?',T:[3.6,3.1,2.7],vars:()=>['mid','base'],build:buildCTurn},
  wrun:{th:['ohneball','umschalten'],pos:'wing',name:'Ballgewinn: Lauf los!',desc:'Ohne Ball: Dein Center hat den Rebound. Sprinten oder entgegenkommen?',T:[3.4,3.0,2.6],vars:()=>['run','outlet'],build:buildWRun},
  ptrail:{th:['schnell','umschalten'],pos:'pg',name:'Kein Vorteil vorne',desc:'Schnellangriff, aber die Abwehr ist zurück. Was jetzt?',T:[3.6,3.1,2.7],vars:()=>['trail','lay','hold'],build:buildPTrail},
  dflash:{th:['abwehr'],pos:'def',name:'Gegenspieler läuft zum Ball',desc:'Du bist Helfer, und dein Gegenspieler läuft los. Wohin?',T:[3.4,3.0,2.6],vars:()=>['high','mid'],build:buildDFlash},
  dinb:{th:['backdoor','abwehr'],pos:'def',name:'Einwurf verteidigen',desc:'Die anderen werfen ein. Wo stellst du dich hin?',T:[3.4,3.0,2.6],vars:()=>['come','cut'],build:buildDInb},
  wreb:{th:['ohneball','umschalten'],pos:'wing',name:'Wurf! Rebound oder zurück?',desc:'Ohne Ball: Dein Mitspieler wirft. Zum Korb oder zurück?',T:[3.6,3.1,2.7],vars:(M,L)=>L>=2?['crash','back','boxed']:['crash','back'],build:buildWReb},
  dthree:{th:['umschalten','abwehr'],pos:'def',name:'Unterzahl 2 gegen 3',desc:'Schnellangriff gegen euch zwei. Wer macht was?',T:[3.4,3.0,2.6],vars:()=>['top','back'],build:buildDThree},
  wpass:{th:['ohneball','ballbewegen'],pos:'wing',name:'Pass zum Center, und dann?',desc:'Ohne Ball: Schneiden oder in die Lücke?',T:[3.6,3.1,2.7],vars:()=>['cut','away'],build:buildWPass},
  wfill:{th:['ohneball','platz','ballbewegen'],pos:'wing',name:'Platz auffüllen',desc:'Ohne Ball: Ein Mitspieler schneidet zum Korb. Und du?',T:[3.6,3.1,2.7],vars:()=>['top','wing','filled'],build:buildWFill}
};
const THEMES=[
 {id:'hilfe',n:'Wer hilft, lässt jemanden frei',d:'Hilfe erkennen, freien Mitspieler finden',i:'pass'},
 {id:'ecke',n:'Ecke besetzen',d:'Mach das Feld breit und finde den freien Mitspieler in der Ecke.',i:'pass'},
 {id:'platz',n:'Platz machen',d:'Ein Mitspieler zieht zum Korb. Wo kannst du ihm Platz machen?',i:'cut'},
 {id:'einseins',n:'Eins gegen eins',d:'Lies deinen Verteidiger: Wo ist er nicht?',i:'spin'},
 {id:'ohneball',n:'Ohne Ball',d:'Backdoor, Flash-Cut, Pass und geh, Platz machen, auffüllen, entgegenkommen, Rebound',i:'cut'},
 {id:'ballbewegen',n:'Ball bewegen',d:'Den Ball dorthin spielen, wo die Abwehr nicht ist',i:'pass'},
 {id:'schnell',n:'Schnellangriff',d:'Überzahl nutzen, langer Pass, Rim Run',i:'bolt'},
 {id:'umschalten',n:'Umschalten',d:'Nach Ballgewinn nach vorne, nach Ballverlust zurück',i:'bolt'},
 {id:'wurf',n:'Guter Wurf',d:'Wann werfen, wann ziehen, wann passen?',i:'ball'},
 {id:'backdoor',n:'Backdoor',d:'Steht der Verteidiger im Passweg: hinten rum!',i:'cut'},
 {id:'abwehr',n:'Mann-Mann-Verteidigung',d:'Am Ball, Dribbling beendet, ein Pass weg, aushelfen, Close-out, mitgehen, zurück, Unterzahl, ausblocken, Einwurf',i:'shield'}];

// th gilt für den ganzen Spielzug. variants ergänzt Themen für einzelne Entscheidungen.
function themePlays(id){
  const list=[];
  for(const [key,p] of Object.entries(PLAYS)){
    if(p.th?.includes(id))list.push(key);
    else for(const [variant,topics] of Object.entries(p.variants||{})){
      if(topics.includes(id))list.push(key+':'+variant);
    }
  }
  return list;
}
function playable(keys,mode,level){
  return keys.filter(key=>{
    const [p,v]=key.split(':');
    return !v||PLAYS[p].vars(mode,level).includes(v);
  });
}
function playLabel(key){
  const [p,v]=key.split(':');
  return PLAYS[p].name+(v==='kickK'?' · Pass in die Ecke (5 gegen 5)':v==='corner'?' · In die Ecke':'');
}
const playsOf=pos=>Object.keys(PLAYS).filter(k=>PLAYS[k].pos===pos);
// Kurznamen für die Auswahl im Menü (passt auf kleinen Handys in zwei Zeilen)
const SHORT={top:'Über die Mitte',wing:'Über den Flügel',wcatch:'Fangen & lesen',wcut:'Backdoor?',wbreak:'Läufer',cpost:'Ball am Brett',chigh:'Freiwurflinie',cdive:'Ohne Ball',dball:'Am Ball',dpass:'Ein Pass weg',dhelp:'Zwei Pässe weg',drot:'Aushelfen',dclose:'Close-out',dkick:'Durchbruch',plong:'Langer Pass',wdrive:'Durchbruch',clong:'Rebound',swing:'Seitenwechsel',cflash:'Flash-Cut',djump:'Mitgehen',dback:'Zurück',p2on1:'2 gegen 1',pback:'Rückpass',wspace:'Platz machen',wcorner:'Ecke',dcut:'Backdoor',dtwo:'1 gegen 2',creb:'Rebound vorne',crun:'Rim Run mit Ball',inb:'Einwurf',dbox:'Ausblocken',wpost:'Zum Center',dpick:'Dribbling aus',whelp:'In Not',p3on1:'3 gegen 1',cturn:'Drehen',wrun:'Lauf los',ptrail:'Nachläufer',dflash:'Zum Ball',dinb:'Einwurf',wreb:'Rebound oder zurück',dthree:'2 gegen 3',wpass:'Nach dem Pass',wfill:'Auffüllen'};

// ================= Schwierigkeit: Mittel und Profi =================
// Die Stufen unterscheiden sich nicht nur in der Zeit. Ab Mittel werden die Situationen selbst schwerer zu lesen
// (Issue 95). Anfänger und das erste Training (G.first, immer Anfänger) bleiben unverändert.
// - late: Späte Information. Wer die Situation entscheidet (Verteidiger im Angriff, dein Gegenspieler in der Abwehr),
//   bewegt sich später: Zeitpunkte t vor T werden zu T·(t/T)^late. Im Entscheidungsmoment steht alles wie vorher.
// - half: Ein zweiter Mitspieler sieht halb frei aus. Sein Verteidiger rückt in den Passweg zum Ballführer
//   (weg vom Mitspieler, aber zwischen ihm und dem Ball). halfP = Anteil der Runden.
// - mark: Abwehr, nur Profi: Der Gegenspieler ist nur am Anfang des Anlaufs türkis markiert.
// - easy: Auf Profi kommen Varianten, in denen „Zum Korb“ stimmt, nur halb so oft (makeBag).
const HARD=[null,{late:.8,half:.6,halfP:.5,mark:false,easy:1},{late:.6,half:1.0,halfP:1,mark:true,easy:.5}];
// Höchstes geschätztes Tempo nach dem Verschieben (Spitze, m/s). Ausweichen und Rückkehr zum Weg kommen im Spiel noch dazu.
const LATE_VMAX=5.6;
const EASY_VARS=new Set(['drive','lay','put']);
const pathEnd=p=>{const l=p.path[p.path.length-1];return pt(l[1],l[2]);};
// Höchstes Tempo eines Weges (Mittel je Abschnitt, bei weichen Wegen liegt die Spitze ca. 1,5-mal darüber)
function pathVmax(P,lin){let m=0;for(let i=0;i<P.length-1;i++){const dt=P[i+1][0]-P[i][0];if(dt>1e-6)m=Math.max(m,Math.hypot(P[i+1][1]-P[i][1],P[i+1][2]-P[i][2])/dt*(lin?1.2:1.5));}return m;}
// Späte Information: Bewegung vor T später beginnen lassen, aber nie schneller als RUN_MAX (bzw. das bisherige Tempo).
// Alle Wege einer Gruppe bekommen denselben Exponenten k, damit sie zueinander passen. Ergebnis: k (1 = unverändert).
const warpT=(t,T,k)=>t>0&&t<T?T*Math.pow(t/T,k):t;
function movesBefore(p,T){const P=p.path;if(!P||!P.some(w=>w[0]>0&&w[0]<T))return false;const[x0,z0]=evalPath(P,0,p.lin);
  for(let i=1;i<=8;i++){const[x,z]=evalPath(P,T*i/8,p.lin);if(Math.hypot(x-x0,z-z0)>=.4)return true;}return false;}
function lateGroup(grp,T,e){grp=grp.filter(p=>movesBefore(p,T));if(!grp.length)return 1;
  for(let k=e;k<.97;k+=.05){const Q=grp.map(p=>p.path.map(w=>[warpT(w[0],T,k),w[1],w[2]]));
    if(grp.every((p,i)=>pathVmax(Q[i],p.lin)<=Math.max(LATE_VMAX,pathVmax(p.path,p.lin)))){grp.forEach((p,i)=>p.path=Q[i]);return k;}}
  return 1;}
// Halb frei: Verteidiger D rückt um d Meter Richtung Ballführer o (ab T/2 eingeblendet, danach voll)
function halfOpen(D,recv,o,d,T){const r=pathEnd(recv),dEnd=pathEnd(D);let ux=o.x-r.x,uz=o.z-r.z;const l=Math.hypot(ux,uz);if(l<3)return false;ux/=l;uz/=l;
  d=Math.min(d,Math.hypot(o.x-dEnd.x,o.z-dEnd.z)-1.8);if(d<.35)return false;
  const P=D.path.slice();if(!P.some(w=>Math.abs(w[0]-T*.5)<.02)&&P[0][0]<T*.5){const[x,z]=evalPath(P,T*.5,D.lin);P.push([T*.5,x,z]);P.sort((a,b)=>a[0]-b[0]);}
  const Q=P.map(([t,x,z])=>{const w=clamp((t-T*.5)/(T*.4),0,1)*d;return[t,x+ux*w,z+uz*w];});
  if(pathVmax(Q,D.lin)>Math.max(LATE_VMAX,pathVmax(P,D.lin)))return false;D.path=Q;return true;}
function harden(info,T,L){
  const H=HARD[L-1],done={late:[],half:null};if(!H)return done;
  const by=r=>r&&role(r),skip=new Set(['H',info.ballAt,info.feed&&info.feed.from,info.give&&info.give.from,info.give&&info.give.to,info.shotUp&&info.shotUp.by,info.cutter].filter(Boolean));
  // 1) Späte Information
  // Abwehr: Der ganze Anlauf läuft später ab (alle Wege, Zuspiel und Aufnehmen des Balls mit demselben k). Mit Wurf im Anlauf
  // (shotUp, Ausblocken) hängt der Ball an festen Zeiten, dann nur dein Gegenspieler.
  if(info.def&&!info.shotUp){const grp=players.filter(p=>movesBefore(p,T)),k=lateGroup(grp,T,H.late);
    if(k<1){done.late=grp.map(p=>p.role);if(info.give)info.give=Object.assign({},info.give,{t0:warpT(info.give.t0,T,k),t1:warpT(info.give.t1,T,k)});
      if(info.pickUp!=null)info.pickUp=warpT(info.pickUp,T,k);}}
  else{const movers=info.def?[by('M')].filter(p=>p&&!skip.has(p.role)):players.filter(p=>p.team==='def'&&p.role!=='H'&&!skip.has(p.role));
    movers.forEach(p=>{if(lateGroup([p],T,H.late)<1)done.late.push(p.role);});}
  // 2) Halb freier Mitspieler (nur Angriff mit Ball, ohne eigene Ergebnis-Animation)
  if(!info.def&&!info.outcome&&R()<H.halfP){
    const own=by(info.ballAt)||role('H'),ansR=info.ans&&info.ans.startsWith('pass:')?info.ans.slice(5):null,ansP=ansR&&role(ansR),o=pathEnd(own);
    const count=new Map();Object.values(GUARD).forEach(D=>D&&count.set(D,(count.get(D)||0)+1));
    const cand=players.filter(p=>{const D=GUARD[p.role];if(!p.sel||p.role===ansR||!D||D.role==='dH'||D.role===info.helper||count.get(D)>1)return false;
      // nicht direkt neben dem freien Mitspieler, sonst wird aus „halb frei“ ein zweiter freier Mitspieler
      if(ansP){const a=pathEnd(ansP),e=pathEnd(p);if(Math.hypot(a.x-e.x,a.z-e.z)<2.5)return false;}return true;});
    if(cand.length){const p=pick(cand),D=GUARD[p.role];
      if(halfOpen(D,p,o,H.half,T)){done.half=p.role;const nm=p.name||'Dieser Mitspieler',k='pass:'+p.role;info.notes=Object.assign({},info.notes);
        if(!info.notes[k])info.notes[k]=(nm+': sah halb frei aus, aber sein Verteidiger stand genau im Passweg und hätte den Pass abgefangen. '+(info.notes.pass||'')).trim();}}}
  return done;}

// Hochformat: feste, schräge Kamera für breite Aufstellungen (camHi in camPose, js/game.js). Gerade von hinten bestimmt die
// Feldbreite die Größe, die Figuren waren dort nur 35 bis 50 px hoch. Werte [x, Höhe, z, Blick x, Blick z] für camSide 1,
// bei -1 gespiegelt. Ohne camFix läuft die Kamera im Anlauf mit (camPose). Nur Spielzüge, die dadurch deutlich größer werden:
// Stehen Mitspieler in beiden Ecken (top, wing, wcatch, wpost, xpass, cpost, chigh),
// hilft auch die Schräge nicht. Je Spielzug eine Kamera für alle Varianten, sonst verrät der Blickwinkel die Lösung.
const TALL_VIEW={
  give:[-1.2,3,-11.3,1.6,-2.7],
  backdoor:[-9,5.4,-14,-4.5,-6.2],
  swing:[-9,4,-14.9,-4.8,-7],
  wcorner:[4.8,4.2,-11.9,2,-3.3],
  two:[0.9,4.6,-15.5,-0.7,-6.6],
  cflash:[-9,4.4,-8,-2.1,-2.2],
  creb:[9,5.4,-15.5,4.2,-7.9],
  djump:[9,3.2,-12.2,3.2,-5.3]};
// Bei „Bewegung reduzieren“ (stillCam) nicht: Dort steht die Kamera fest und muss auch den Start des Anlaufs zeigen.
function tallView(play,side){const v=!stillCam&&TALL_VIEW[play];return v?{x:v[0]*side,y:v[1],z:v[2],lx:v[3]*side,lz:v[4],top:5.4}:null;}

function buildScenario(seed,play,variant){
  R=mulberry(seed);lookRandom=mulberry(seed^0x73a91);clearPlayers();
  const P=PLAYS[play],T=P.T[G.level-1];
  const info=P.build(variant,T,G.level,G.mode);
  info.hard=harden(info,T,G.level);
  // Kürzere Zeiten (Mittel, Profi) machen manche weichen Wege zu schnell: Jeder Abschnitt bremst dort bis zum Stand ab (Spitze ca. 1,5-mal
  // das Mittel). Solche Wege laufen linear weiter (nur an Start, Ziel und Wendungen kurze Rampen, Spitze ca. 1,2-mal das Mittel).
  players.forEach(p=>{if(p.path&&!p.lin&&pathVmax(p.path,false)>RUN_MAX)p.lin=true;});
  looseApproach(info,T);
  info.camHi??=tallView(play,info.camSide||1);
  const original=oldKickPresentation();
  if(original&&!comparisonFloor)comparisonFloor=courtTexture();
  floorMaterial.map=original?comparisonFloor:trainingFloor;
  Hd=role('H');
  // Tasten für Pässe
  players.forEach(p=>{p.x=p.path[0][1];p.z=p.path[0][2];p.pt=0;p.ang=angTo(-p.x,-p.z);p.rig.cur={};});
  spaceStartingPositions();
  const owner=info.feed?role(info.feed.from):info.ballAt?role(info.ballAt):Hd;
  ball.pass=null;ball.owner=owner;ball.hold=!!info.hold;ball.fl=null;owner.drib=0;
  // Bereits im ersten Bild zum neuen Ballführer schauen. Sonst drehen
  // sich Verteidiger mit fest aufgesetzten Füßen vom Korb zum Ball.
  ball.x=owner.x;ball.z=owner.z;ball.y=1.18;
  for(const p of players)if(p!==owner){
    p.ang=angTo(owner.x-p.x,owner.z-p.z);
    if(p.team==='def'&&p.path?.length>=2&&p.path[0][0]<=.01){
      const dt0=p.path[1][0]-p.path[0][0];
      if(dt0>.05){
        const dx=p.path[1][1]-p.path[0][1],dz=p.path[1][2]-p.path[0][2],d=Math.hypot(dx,dz);
        const bx=owner.x-p.x,bz=owner.z-p.z,bd=Math.hypot(bx,bz);
        const toward=d>.05&&bd>.05?(dx*bx+dz*bz)/(d*bd):0;
        if(d/dt0>3.8&&toward<.2){p.ang=angTo(dx,dz);p.sprint=true;}
      }
    }
  }
  return frameScenario(info,T,seed,play,variant,owner);
}
// Kamera-Rahmen und Pass-Tasten für den Entscheidungsmoment (auch für die zweite Entscheidung, js/follow.js)
function frameScenario(info,T,seed,play,variant,owner){
  // Kamera-Rahmen für den Entscheidungsmoment
  const end=p=>{const l=p.path[p.path.length-1];return pt(l[1],l[2]);};
  let he=end(Hd),dl=Math.hypot(he.x,he.z),dir;
  if(info.camFix){he=pt(info.camFix.x,info.camFix.z);dir=pt(info.camFix.dx,info.camFix.dz);}
  else{if(dl<3.5){const s0=pt(Hd.path[0][1],Hd.path[0][2]),d0=Math.hypot(s0.x,s0.z);dir=pt(-s0.x/d0,-s0.z/d0);}else dir=pt(-he.x/dl,-he.z/dl);}
  const ref=pt(he.x,Math.min(he.z,-5.2));
  const fitPts=[[0,rimHeight()+.95,.4],[-.9,rimHeight()+.85,.4],[.9,rimHeight()+.85,.4],[0,0,1.2]];
  // Nur wichtige Spieler einrahmen: du, dein Verteidiger, Helfer, Ballführer, anspielbare Mitspieler und ihre Verteidiger
  const rel=new Set([Hd,role('dH'),info.helper&&role(info.helper),owner,info.give&&role(info.give.to)]);(info.rel||[]).forEach(r=>rel.add(role(r)));
  players.forEach(p=>{if(p.sel){rel.add(p);rel.add(GUARD[p.role]);}});
  if(owner!==Hd)players.forEach(p=>{if(p.team==='def'&&Math.hypot(p.path[p.path.length-1][1]-owner.path[owner.path.length-1][1],p.path[p.path.length-1][2]-owner.path[owner.path.length-1][2])<2)rel.add(p);});
  // Auch hinter DU müssen Ball, Anspielstationen und explizite Lesepunkte sichtbar sein.
  let rear=0;
  players.forEach(p=>{
    const e=end(p),behind=(ref.x-e.x)*dir.x+(ref.z-e.z)*dir.z;
    const required=p===Hd||p===owner||p.sel||info.rel?.includes(p.role)||p.role===info.helper;
    if(!rel.has(p)||(!required&&(p.trail||behind>1.2)))return;
    if(stillCam){
      // Bei unbewegter Kamera auch den Start des Schnellangriffs einrahmen.
      for(const [,x,z] of p.path){
        rear=Math.max(rear,(ref.x-x)*dir.x+(ref.z-z)*dir.z);
        fitPts.push([x,0,z],[x,2.1,z]);
      }
    }
    rear=Math.max(rear,behind);
    fitPts.push([e.x,0,e.z],[e.x,2.1,e.z]);
    if(p===owner&&behind>1.2){
      for(const side of [-.65,.65])fitPts.push([e.x+side*dir.z,1,e.z-side*dir.x]);
    }
  });
  {const e=end(Hd),rx=dir.z,rz=-dir.x;
    fitPts.push([e.x-dir.x*.6,0,e.z-dir.z*.6],[e.x+rx*.95,0,e.z+rz*.95],[e.x-rx*.95,0,e.z-rz*.95]);}
  if(info.driveTo)fitPts.push([info.driveTo.x,0,info.driveTo.z],[info.driveTo.x,.9,info.driveTo.z]);
  if(info.shotTo)fitPts.push([info.shotTo.x,0,info.shotTo.z],[info.shotTo.x,.9,info.shotTo.z]);
  // Orange Laufweg ohne Ball (routeTarget in js/ui.js: zum Ball hin oder mit shotDir 'away' vom Ball weg) mit ins Bild nehmen.
  // Bei „Pass und raus“ (give:stay) lag der Pfeil sonst links außerhalb des Bildes.
  else if(info.outcome&&!info.onBall&&info.labels?.shot&&info.shotDir!=='stay'){
    const bo=role(info.give?.to||info.ballAt||'PG');
    if(bo&&bo!==Hd){const h=end(Hd),b=end(bo),d=Math.hypot(b.x-h.x,b.z-h.z);
      if(d>.2){const k=info.shotDir==='away'?-2.4:Math.min(2.1,d*.45),x=clamp(h.x+(b.x-h.x)/d*k,-HW+.7,HW-.7),z=clamp(h.z+(b.z-h.z)/d*k,-13.5,BASE-.7);
        fitPts.push([x,0,z],[x,.9,z]);}}}
  if(info.spots){
    info.spots.forEach(p=>fitPts.push([p.x,0,p.z],[p.x,1.2,p.z]));
    const opponent=role('M');
    if(opponent){
      const [x,z]=evalPath(opponent.path,T,opponent.lin),r=OPPONENT_MARK_RADIUS+.12;
      for(let i=0;i<8;i++){
        const angle=i*Math.PI/4;
        fitPts.push([x+r*Math.cos(angle),0,z+r*Math.sin(angle)]);
      }
    }
  }
  // Pass-Tasten: Positionsnummer, wenn jede nur einmal vorkommt; sonst von links nach rechts, so wie die Mitspieler im Bild stehen
  {const cs=info.camSide||1,cx=ref.x-dir.x*5+dir.z*cs*.8,cz=ref.z-dir.z*5-dir.x*cs*.8,scr=p=>{const e=end(p),dx=e.x-cx,dz=e.z-cz;return Math.atan2(dx*dir.z-dz*dir.x,dx*dir.x+dz*dir.z);};
   const sel=players.filter(p=>p.sel).sort((a,b)=>scr(a)-scr(b));
   // Schild und Taste zeigen die Positionsnummer (1 Aufbau … 5 Center), sonst die Reihenfolge im Bild
   if(sel.every(p=>p.pos)&&new Set(sel.map(p=>p.pos)).size===sel.length)sel.forEach(p=>p.key=p.pos);else{let k=1;sel.forEach(p=>p.key=k++);}}
  R=Math.random;
  return Object.assign({seed,play,variant,T,he,dir,fitPts,rear,camSide:1,labels:LBL_DEF,notes:{}},info);
}

