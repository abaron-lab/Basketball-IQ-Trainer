// Zweite Entscheidung (Issue 101): Auf Mittel und Profi folgt nach einer richtigen ersten Wahl manchmal sofort eine zweite,
// aus der Stellung heraus, in der die erste Entscheidung getroffen wurde. Erst beide richtig ergeben eine richtige Runde.
// Ist die erste Wahl nicht richtig, gibt es keine zweite. Anfänger (und damit das erste Training) haben nie eine.
// Teil des Spiels: Alle Dateien in js/ sind normale Skripte (kein Build), Reihenfolge wie in index.html.
//
// Folgen (followKind):
// - kick (Angriff, richtig war „Zum Korb“): Du ziehst weiter in die Zone. Springt ein Verteidiger in den Weg → Pass zu dem,
//   den er allein gelassen hat; sonst Korbleger. Merksätze wie „Durchbruch & Kick-out“.
// - give (Angriff, richtig war ein Pass): Nach dem Pass läuft der Verteidiger zum Fänger. Schaut dein Verteidiger zum Ball
//   → zum Korb schneiden, bleibt er zwischen dir und dem Korb → Platz machen. Merksätze wie „Pass und geh“.
// - jump (Abwehr): Der Ball wird weitergepasst. Ist dein Gegenspieler jetzt einen Pass weg → Hand in den Passweg,
//   zwei Pässe weg → Helfer in der Zone. Merksatz wie „Mitgehen beim Pass“.
const FOLLOW_P=[0,.3,.6];   // Anteil der passenden Runden mit zweiter Entscheidung (Anfänger, Mittel, Profi); Test: window.__chain
const FOLLOW_T=[0,2.0,1.7]; // Anlauf der zweiten Entscheidung in Sekunden
const FOLLOW_DEF=new Set(['dball','dpass','dhelp','dclose','djump']);
const RULE_KICK='Zieh zum Korb. Springt dir einer in den Weg, pass zu dem, den er allein gelassen hat!';
const RULE_LAY='Zieh zum Korb. Springt dir keiner in den Weg, mach den Korbleger!';
const RULE_JUMP='Bei jedem Pass mitgehen: Geht der Ball weg, ab in die Zone. Kommt er näher, zurück in den Passweg.';

// Welche zweite Entscheidung passt zur Stellung im Entscheidungsmoment? null = keine.
function followKind(sc){
  if(sc.chainOf||!Hd)return null;
  if(sc.def)return FOLLOW_DEF.has(sc.play)&&!sc.shotUp&&role('M')&&ball.owner&&players.some(p=>p.team==='off'&&p!==ball.owner&&p.role!=='M')?'jump':null;
  if(sc.outcome||ball.owner!==Hd||!role('dH'))return null;
  const d=Math.hypot(Hd.x,Hd.z);
  if(sc.ans==='drive')return d>=5&&players.some(p=>p.team==='off'&&p!==Hd&&GUARD[p.role]&&GUARD[p.role].role!=='dH')?'kick':null;
  if(sc.ans.startsWith('pass:')){const X=role(sc.ans.slice(5)),dH=role('dH');
    // „Pass und geh“ braucht deinen Verteidiger bei dir (nicht im Schnellangriff, wo er weit weg ist)
    return X&&GUARD[X.role]&&d>=4.5&&Math.hypot(X.x,X.z)>=3.5&&Math.hypot(dH.x-Hd.x,dH.z-Hd.z)<2.6?'give':null;}
  return null;}

// Baut die zweite Entscheidung aus den aktuellen Positionen (deterministisch über seed, für „Nochmal ansehen“).
function makeFollow(base,kind,seed){
  R=mulberry(seed);
  const T=FOLLOW_T[G.level-1]||FOLLOW_T[2];
  const start=players.map(p=>({
    r:p.role,x:p.x,z:p.z,ang:p.ang,vx:p.vx,vz:p.vz,spd:p.spd,ph:p.ph,drib:p.drib,
    dside:p.dside,crossBeat:p.crossBeat,avoidRole:p.avoid?.role,avoidSide:p.avoidSide
  }));
  const startOwner=ball.owner?.role,startBall={x:ball.x,y:ball.y,z:ball.z,hold:ball.hold};
  players.forEach(p=>{setPath(p,[[0,p.x,p.z]]);p.act=null;});
  const info=FOLLOW_BUILD[kind](base,T);
  Object.assign(info,{chainOf:true,kind,start,startOwner,startBall,fseed:seed,base:{seed:base.seed,play:base.play,variant:base.variant}});
  const owner=role(startOwner)||Hd;
  const sc=frameScenario(info,T,base.seed,base.play,base.variant,owner);
  return sc;}

// „Nochmal ansehen“ der zweiten Entscheidung: erste Aufstellung bauen, Spieler an die Stelle der zweiten setzen, Folge neu bauen
function replayFollow(sc){
  const base=buildScenario(sc.base.seed,sc.base.play,sc.base.variant);
  for(const {r,avoidRole,...motion} of sc.start){
    const p=role(r);
    Object.assign(p,motion,{avoid:role(avoidRole)});
    setPath(p,[[0,p.x,p.z]]);
  }
  const o=role(sc.startOwner)||Hd;ball.pass=null;ball.fl=null;ball.owner=o;Object.assign(ball,sc.startBall);
  return makeFollow(base,sc.kind,sc.fseed);}

const FOLLOW_BUILD={
  // ---- Durchbruch geht weiter: Korbleger oder Pass zu dem, den der Helfer allein lässt ----
  kick(base,T){
    const H=Hd,d=Math.hypot(H.x,H.z),ux=-H.x/d,uz=-H.z/d,E=pt(H.x+ux*(d-2.9),H.z+uz*(d-2.9));
    ball.owner=H;ball.hold=false;H.dside=-(Math.sign(H.x)||1);
    setPath(H,[[0,H.x,H.z],[T,E.x,E.z]],true);
    const dH=role('dH'),tr=pt(E.x-ux*1.2+uz*.35,E.z-uz*1.2-ux*.35);setPath(dH,[[0,dH.x,dH.z],[T,tr.x,tr.z]],true);
    const help=pt(E.x+ux*1.05,E.z+uz*1.05);
    // Wer kann rechtzeitig helfen? Er wartet so lange wie möglich (späte Information) und läuft dann höchstens ca. 4,5 m/s.
    const cand=players.filter(p=>p.team==='off'&&p!==H&&GUARD[p.role]&&GUARD[p.role].role!=='dH').map(p=>{const D=GUARD[p.role],dd=Math.hypot(D.x-help.x,D.z-help.z);return{p,D,dd,t0:T-dd/4.5};})
      .filter(c=>c.t0>=T*.25).sort((a,b)=>a.dd-b.dd);
    const kick=cand.length&&R()<.6,c=kick?cand[0]:null;
    players.forEach(p=>{if(p.team==='off'&&p!==H)p.sel=!!GUARD[p.role];});
    if(kick){const t0=Math.min(c.t0,T*(G.level===3?.62:.5));setPath(c.D,[[0,c.D.x,c.D.z],[t0,c.D.x,c.D.z],[T,help.x,help.z]],true);
      const nm=c.p.name||'Dein Mitspieler';
      return{ans:'pass:'+c.p.role,helper:c.D.role,fake:false,labels:{drive:['▲','Korbleger'],shot:null},prompt:'Du ziehst weiter zum Korb. Und jetzt?',
        lz:lzOf('dkick','kickL','pass:'+c.p.role,false),rel:[c.p.role],
        why:`Du bist weiter zum Korb gezogen, und der Verteidiger von ${nm} ist dir in den Weg gesprungen. Dadurch war ${nm} frei.`,rule:RULE_KICK,
        notes:{drive:'Im Weg stand ein Verteidiger, der dir entgegengekommen ist. Da wärst du direkt hineingelaufen.'}};}
    // Keiner hilft. Auf Profi täuscht manchmal einer kurz an und geht zurück.
    let fake=false;if(G.level===3&&cand.length&&R()<.6){fake=true;const f=cand[0],m=pt(lerp(f.D.x,help.x,.35),lerp(f.D.z,help.z,.35));
      setPath(f.D,[[0,f.D.x,f.D.z],[T*.4,m.x,m.z],[T*.9,f.D.x,f.D.z]],true);}
    return{ans:'drive',helper:null,fake,labels:{drive:['▲','Korbleger'],shot:null},prompt:'Du ziehst weiter zum Korb. Und jetzt?',
      lz:lzOf('dkick','lay','drive',false),
      why:'Du bist weiter zum Korb gezogen, und keiner ist dir in den Weg gesprungen. Alle Verteidiger sind bei ihren Gegenspielern geblieben. Der Weg war frei: Korbleger!',rule:RULE_LAY,
      notes:{pass:'Der Weg zum Korb war frei. Ein Pass gibt der Abwehr nur Zeit, und der Verteidiger stand noch bei deinem Mitspieler.'}};
  },
  // ---- Nach dem Pass: schneiden oder Platz machen ----
  give(base,T){
    const H=Hd,X=role(base.ans.slice(5)),DX=GUARD[X.role],dH=role('dH'),s=Math.sign(X.x-H.x)||1;
    players.forEach(p=>p.sel=false);
    const tf=passT(Math.hypot(X.x-H.x,X.z-H.z));
    // Sein Verteidiger läuft zu ihm zurück (Close-out): Der Fänger kann nicht sofort werfen und hält den Ball.
    const[xu0,xu1]=unitV(-X.x,-X.z),cx=pt(X.x+xu0*1.0,X.z+xu1*1.0),dc=Math.hypot(DX.x-cx.x,DX.z-cx.z);
    setPath(DX,[[0,DX.x,DX.z],[Math.max(T*.55,Math.min(T*.9,dc/4.5+.15)),cx.x,cx.z]],true);
    const[u0,u1]=unitV(-H.x,-H.z),[b0,b1]=unitV(X.x-H.x,X.z-H.z);
    const stay=pt(H.x+u0*1.15,H.z+u1*1.15),jump=pt(H.x+b0*1.5+u0*.35,H.z+b1*1.5+u1*.35),cut=R()<.5;
    const fin=cut?jump:stay,oth=cut?stay:jump;let fake=false;
    if(G.level===3&&R()<.5){fake=true;setPath(dH,[[0,dH.x,dH.z],[T*.45,oth.x,oth.z],[T*.95,fin.x,fin.z]],true);}
    else setPath(dH,[[0,dH.x,dH.z],[T*(G.level===3?.55:.4),dH.x,dH.z],[T*.95,fin.x,fin.z]],true);
    const lane=pt(u0*1.4+s*.3,-1.6),away=pt(H.x-b0*2.2,H.z-b1*2.2);
    // Kamera schräg von der Seite weg vom Ball: Sonst steht „zwischen dir und dem Korb“ genau hinter dir und ist verdeckt.
    const bp=b0*u0+b1*u1,[w0,w1]=unitV(b0-u0*bp,b1-u1*bp),[c0,c1]=unitV(u0*.77+w0*.64,u1*.77+w1*.64);
    const outcome=(choice,ok,finish)=>{
      if(choice==='drive'){H.finish='layup';goTo(H,[[.8,lane.x,lane.z]],true);
        if(ok){later(.2,()=>passOk(H,finish));later(.3,()=>goTo(dH,[[1.0,lerp(dH.x,lane.x,.6),lerp(dH.z,lane.z,.6)-.8]]));}
        else later(.25,()=>passBad(H,finish,dH));}
      else{goTo(H,[[1.0,away.x,away.z]]);goTo(dH,[[1.0,lerp(dH.x,away.x,.8),lerp(dH.z,away.z,.8)+.6]]);
        if(ok)later(.35,()=>{goTo(DX,[[.9,lerp(DX.x,0,.5),lerp(DX.z,0,.5)-1.2]]);layup(X,()=>{flash('Korbleger!','#7ff0ad');sfx.good();finish(.7);});});
        else later(.7,()=>{flash('Chance verpasst','#ff7b72');sfx.bad();finish(.8);});}};
    return{ans:cut?'drive':'shot',helper:null,fake,outcome,give:{to:X.role,t0:0,t1:Math.max(.35,tf+PASS_SET+.05)},shotDir:'away',
      labels:{drive:['↩','Zum Korb schneiden'],shot:['→','Platz machen']},prompt:'Du hast gepasst. Wohin läufst du jetzt?',rel:[X.role,DX.role],
      camFix:{x:H.x+c0*.6,z:H.z+c1*.6,dx:c0,dz:c1},
      lz:lzOf('give',cut?'cut':'stay',cut?'drive':'shot',true),
      why:cut?'Nach deinem Pass hat dein Verteidiger zum Ball geschaut und ist zur Seite gesprungen. Der Weg zum Korb war frei: Schneide, und du bekommst den Ball zurück!'
        :'Dein Verteidiger ist zwischen dir und dem Korb geblieben. Also raus und Platz machen: Dein Verteidiger geht mit, und dein Mitspieler hat Platz zum Korb.',
      rule:cut?'Pass und geh: Schaut dein Verteidiger zum Ball, schneide zum Korb!':'Pass und raus: Bleibt dein Verteidiger zwischen dir und dem Korb, mach Platz für deinen Mitspieler!',
      notes:{drive:'Dein Verteidiger stand zwischen dir und dem Korb. Der Pass zu dir wäre abgefangen worden.',shot:'Dein Verteidiger hat zum Ball geschaut. Hinter seinem Rücken war der Weg frei, und du hättest den Ball zurückbekommen.'}};
  },
  // ---- Abwehr: Der Ball wandert weiter ----
  jump(base,T){
    const Mp=role('M'),own=ball.owner,H=Hd;
    const cand=players.filter(p=>p.team==='off'&&p!==own&&p!==Mp);
    // nicht zu nah am Ballführer (sonst kein echter Pass), nicht unter dem Korb und nicht in der Ecke (Kamera, Laufwege)
    const ok=cand.filter(p=>Math.hypot(p.x-own.x,p.z-own.z)>3.5&&Math.hypot(p.x,p.z)>3.2&&Math.hypot(p.x,p.z)<6.4);const X=pick(ok.length?ok:cand);
    const m=pt(Mp.x,Mp.z),o0=pt(X.x,X.z),[t0,t1]=unitV(own.x-X.x,own.z-X.z),o=pt(o0.x+t0*.5,o0.z+t1*.5);
    setPath(X,[[0,X.x,X.z],[T*.45,o.x,o.z]],true);
    const tf=passT(Math.hypot(o.x-own.x,o.z-own.z)),tc=Math.min(T*.75,Math.max(T*.45,tf+PASS_SET+.1));
    const DX=GUARD[X.role]||players.find(p=>p.role==='d'+X.role),DO=own===Mp?H:(GUARD[own.role]||players.find(p=>p.role==='d'+own.role));
    const[ou0,ou1]=unitV(-o.x,-o.z),oHome=pt(o.x+ou0*1.1,o.z+ou1*1.1);
    if(DX&&DX!==H)setPath(DX,[[0,DX.x,DX.z],[T*.85,oHome.x,oHome.z]],true);
    if(DO&&DO!==H){const sag=pt(lerp(own.x,o.x,.25),lerp(own.z,o.z,.25)+1.4);setPath(DO,[[0,DO.x,DO.z],[T*.95,sag.x,sag.z]],true);}
    const away=Math.hypot(m.x-o.x,m.z-o.z)>7.2;
    const[u0,u1]=unitV(-m.x,-m.z),[n0,n1]=unitV(o.x-m.x,o.z-m.z),sx=Math.sign(m.x)||(R()<.5?-1:1);
    const helpS=pt(sx*rand(.9,1.2),rand(-3.0,-2.6)),deny=pt(m.x+u0*.85+n0*.95,m.z+u1*.85+n1*.95);
    let good,spots;
    if(away){good={x:helpS.x,z:helpS.z,name:'Helfer in der Zone',res:'stopDrive'};
      spots=mkSpots([good,{x:m.x+u0*.9,z:m.z+u1*.9,name:'eng bei deinem Gegenspieler',res:'driveB',note:'Der Ball war weit weg von deinem Gegenspieler. Du standest eng bei ihm, und in der Zone hat keiner geholfen.'},
        {x:o.x+ou0*1.0+(o.x<0?1:-1)*.8,z:o.z+ou1*1.0+.4,name:'beim Ballführer',res:'passShot',note:dblNote('Zu zweit auf den Ballführer gehen heißt Doppeln.')}]);}
    else{good={x:deny.x,z:deny.z,name:'Hand im Passweg',res:'steal'};
      spots=mkSpots([good,{x:helpS.x,z:helpS.z,name:'in der Zone bleiben',res:'passShot',note:'Der Ball war jetzt nur noch einen Pass entfernt. In der Zone warst du zu weit weg, und dein Gegenspieler hat in Ruhe geworfen.'},
        {x:m.x-n0*1.05+u0*.35,z:m.z-n1*1.05+u1*.35,name:'auf der falschen Seite',res:'passDrive',note:'Du standest auf der Seite weg vom Ball. Der Passweg war offen, und er ist gleich zum Korb gezogen.'}]);}
    return defRet(good,spots,{ballAt:own.role,give:{to:X.role,t0:0,t1:tc},rel:['M',X.role],slowRes:away?'driveB':'passShot',
      camFix:{x:(m.x+o.x)*.3,z:-10.4,dx:0,dz:1},q:{t:'Wohin ging der Pass?',r:X.role},prompt:'Der Ball wandert weiter. Wo stellst du dich jetzt hin?',
      why:away?'Der Ball ist weitergewandert, weg von deinem Gegenspieler. Jetzt ist er zwei Pässe vom Ball entfernt. Geh mit: ab in die Zone als Helfer.'
        :'Der Ball ist weitergewandert, zu dem Spieler neben deinem Gegenspieler. Jetzt ist er nur noch einen Pass entfernt. Zurück in den Passweg: Ball, du, Gegenspieler.',
      rule:RULE_JUMP});
  }
};
