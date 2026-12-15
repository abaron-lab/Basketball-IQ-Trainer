// Ein Ballbesitz nutzt die normalen Stopps, hat aber eine eigene Uhr und
// Wertung. Kurzübungen, XP und Hausaufgaben lesen nur G.results.
const MATCH_NAMES={training:'Training',challenge:'Challenge',match:'Match',clutch:'Clutch Time'};
$('matchOpen').onclick=()=>{
  $('startDefense').checked=G.pos==='def';
  $('matchSetup').showModal();
};
$('matchBack').onclick=()=>$('matchSetup').close();
$('matchSetup').querySelectorAll('[data-format]').forEach(b=>b.onclick=()=>{
  if(waitingForVenue)return;
  $('matchSetup').close();
  newGame(b.dataset.format);
});

function startMatch(format){
  const clutch=format==='clutch',def=!clutch&&$('startDefense').checked;
  const saved=G.match?.saved||{noLimit:G.noLimit,win:G.win,pos:G.pos};
  G.match={format,saved,def,us:0,them:clutch?2:0,seconds:clutch?12:format==='match'?60:null,
    seed:clutch?12:Math.floor(Math.random()*1e9),count:0,right:0,total:0};
  G.noLimit=format==='training';
  G.win=WIN[G.level-1];
  $('menu').classList.add('hidden');
  $('hud').classList.add('match');
  for(const id of ['hud','bottom','matchPause'])$(id).classList.remove('hidden');
  beginPossession();
}
function leaveMatch(){
  Object.assign(G,G.match.saved);
  G.match=null;
  $('hud').classList.remove('match');
  for(const id of ['matchPause','matchReview'])$(id).classList.add('hidden');
  $('matchBreak').close();
  markFollow=null;opponentMark.visible=false;
}
function beginPossession(){
  const m=G.match,seed=(m.seed+7919*m.count++)>>>0;
  Object.assign(m,{steps:[],review:false,basket:0,released:false,expired:false,paused:false});
  $('feedback').classList.add('hidden');
  G.quiz=null;G.replay=false;G.pos=m.def?'def':'pg';
  // Die Startzahl legt auch den Auftakt fest. Clutch (12) beginnt
  // weiterhin mit demselben Angriff durch die Mitte.
  const [play,variant]=m.def?['dpass','wing']:[
    ['top',seed%2?'helpR':'helpL'],['wing','helpTop'],['swing','swing']
  ][seed%3];
  G.sc=buildScenario(seed,play,variant);
  beginApproach();
  showBanner(MATCH_NAMES[m.format],m.def?'Abwehr · Bleib bei deinem Gegenspieler':'Angriff · '+PLAYS[play].name);
}
function matchScore(){return G.match.us+' : '+G.match.them;}
function matchStatus(){
  const m=G.match;
  return (m.def?'Abwehr':'Angriff')+' · '+(m.seconds===null?MATCH_NAMES[m.format]:Math.ceil(m.seconds)+' s');
}
function matchHud(){
  const text=matchScore()+'\n'+matchStatus();
  if($('hRound').textContent===text)return;
  $('hRound').textContent=text;drawBoard();
}
function matchHint(){
  const m=G.match;
  m.atStop=m.seconds;
  if(m.format!=='training')return;
  document.querySelectorAll('.cb,.tag').forEach(el=>{
    if(el.dataset.c===G.sc.ans)el.classList.add('hint');
  });
  $('prompt').querySelector('.a').textContent='Tipp · '+(G.sc.spots?'Position '+G.sc.ans.slice(5):choiceName(G.sc.ans));
}

// Entscheidungen in Echtzeit, Bewegungen in Spielzeit. Bei einem rechtzeitig
// losgelassenen Wurf bleibt der Ball bis zum Ergebnis im Spiel.
function matchLate(){
  const m=G.match,elapsed=(performance.now()-G.dStart)/1000;
  if(m.seconds!==null){
    m.seconds=Math.max(0,m.atStop-elapsed);
    matchHud();
  }
  return !G.noLimit&&(elapsed>=G.win||m.seconds===0);
}
function tickMatch(dt){
  const m=G.match;
  if(m.review)return false;
  if(G.phase==='decide'){
    if(matchLate()){resolve(null);return true;}
    return false;
  }
  if(m.seconds===null||m.expired||m.basket)return false;
  if(ball.fl?.shot)m.released=true;
  m.seconds=Math.max(0,m.seconds-dt*(G.phase==='outcome'?G.ts:1));
  matchHud();
  if(m.seconds>0||m.released)return false;
  m.expired=true;
  sfx.buzz();tape(false);G.timers=[];clearBubbles();
  finishPossession();
  return true;
}
function pauseMatch(){
  const m=G.match;
  if(!m||m.paused||guide||m.review)return;
  if(G.phase==='decide'&&matchLate()){resolve(null);return;}
  m.paused=true;m.pauseAt=performance.now();hush();quietCourt();
  $('matchBreak').showModal();
}
$('matchPause').onclick=pauseMatch;
$('matchBreak').oncancel=e=>{e.preventDefault();$('matchResume').click();};
$('matchResume').onclick=()=>{
  if(!G.match?.paused)return;
  if(G.phase==='decide')G.dStart+=performance.now()-G.match.pauseAt;
  G.match.paused=false;
  $('matchBreak').close();
};
$('matchRestart').onclick=()=>{
  $('matchBreak').close();startMatch(G.match.format);
};
$('matchQuit').onclick=()=>toMenu();
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseMatch();});

// Nach dem Abspiel zum Korb schneiden oder auf die freie Seite ausweichen.
// Der Rückpass erreicht den laufenden Spieler vor der letzten Hilfe.
FOLLOW_BUILD.returnPass=(base,T)=>{
  const X=ball.owner,D=role('dH'),side=-Math.sign(X.x),cut=base.route==='drive';
  const info=FOLLOW_BUILD.kick(base,T);
  ball.owner=X;ball.hold=true;
  const x=side*(cut?.7:2.9),z=cut?-2.9:-3.6;
  // Am Flügel außen Platz schaffen oder diagonal hinter dH schneiden.
  // Beim Seitenwechsel den Ball erst auf die Gegenseite bringen.
  const via=base.play==='wing'?[side*(cut?3.4:5.7),cut?-4.1:-4.8]:
    [cut?Hd.x:side*2.7,cut?-5.5:-7];
  goTo(Hd,[[T*.38,...via],[T,x,z]],true);
  goTo(D,[[T*.45,D.x,D.z],[T,x-side*.9,z-1.1]],true);
  info.feed={from:X.role,t0:0,t1:T*.49};
  info.prompt='Du bekommst den Ball zurück. Wer hat den Weg zum Korb frei?';
  return info;
};

function matchChoice(choice,ok,rt){
  const m=G.match,sc=G.sc;
  m.steps.push({sc,snap:G.snap,choice,ok,rt,approachSteps,outcomeSteps});
  m.total++;if(ok)m.right++;
  let kind=null;
  if(ok&&m.steps.length<3){
    if(sc.def){
      sc.route=sc.spots.find(s=>'spot:'+s.id===choice);
      kind='jump';
    }else if(sc.kind==='give'){
      sc.route=choice;
      kind='returnPass';
    }else kind=followKind(sc);
  }
  if(kind){
    G.sc=makeFollow(sc,kind,(sc.seed*7+13*m.steps.length)>>>0);
    outcomeSteps=[];
    continueApproach();
    return;
  }
  tape(false);G.phase='outcome';G.t=0;G.timers=[];G.choice=choice;
  if(m.seconds===0){m.expired=true;sfx.buzz();finishPossession();return;}
  animateOutcome(choice,ok);
}
// Bei „Vormachen“ läuft die tatsächliche Anschlussbewegung bis zum
// nächsten Stopp. Der normale Einzelabschluss würde hier zu früh werfen.
function replayMatchAction(){
  const steps=G.match.steps,index=steps.findIndex(s=>s.sc===guide.original.sc);
  const next=steps[index+1];
  if(index<0||!next)return false;
  guide.continuation=next;
  G.sc.route=guide.original.sc.route;
  G.sc=makeFollow(G.sc,next.sc.kind,next.sc.fseed);
  continueApproach();
  return true;
}
function matchBasket(){
  const m=G.match;
  if(m.basket||m.review||m.expired)return;
  const outside=shooter&&(Math.abs(shooter.x)>TC||Math.hypot(shooter.x,shooter.z)>R3);
  m.basket=outside?3:2;
  if(m.def)m.them+=m.basket;else m.us+=m.basket;
  matchHud();
}

function finishPossession(){
  const m=G.match;
  if(m.review)return;
  m.review=true;G.timers=[];G.phase='feedback';quietCourt();
  const last=m.steps.at(-1);
  let keep=false;
  if(m.expired)m.result='Zeit abgelaufen';
  else if(m.basket)m.result=(m.def?'Gegner':'Dein Team')+' +'+m.basket;
  else if(shooter){
    const dist=p=>Math.hypot(p.x-ball.x,p.z-ball.z);
    const rebound=players.reduce((a,b)=>dist(a)<dist(b)?a:b);
    keep=rebound.team==='off';
    m.result=keep?'Offensivrebound':'Defensivrebound';
  }else if(last.sc.driveRead?.reset&&last.ok){
    keep=true;m.result='Ball gesichert';
  }else m.result=m.def?'Ball gewonnen':'Ballverlust';
  m.nextDef=keep?m.def:!m.def;
  m.done=m.seconds===null||m.seconds===0;
  $('matchReview').classList.remove('hidden');
  const box=$('matchSteps');box.replaceChildren();
  m.steps.forEach((s,i)=>{
    const b=document.createElement('button');
    b.textContent=(i+1)+(s.ok?' ✓':s.choice?' ↗':' ⏱');
    b.setAttribute('aria-label','Entscheidung '+(i+1)+(s.ok?' richtig':' ansehen'));
    b.onclick=()=>reviewDecision(i);
    box.append(b);
  });
  if(!last){
    endCam();markFollow=null;opponentMark.visible=false;
    G.phase='summary';
    $('matchEndText').textContent=matchSummary();
    $('matchEnd').showModal();
    return;
  }
  reviewDecision(m.steps.length-1);
}
function matchSummary(){
  const m=G.match;
  const title=m.done&&m.seconds!==null?(m.us>m.them?'Gewonnen':m.us<m.them?'Verloren':'Unentschieden'):m.result;
  const time=m.done?'':' · '+Math.ceil(m.seconds)+' s';
  return title+' · '+matchScore()+time+' · '+m.right+'/'+m.total+' richtig';
}
function reviewDecision(index){
  const m=G.match,s=m.steps[index];
  hush();
  G.sc=s.sc;G.snap=s.snap;G.choice=s.choice;
  approachSteps=s.approachSteps;outcomeSteps=s.outcomeSteps;
  showFeedback();
  $('matchResult').textContent=matchSummary();
  [...$('matchSteps').children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
  $('fbPlay').textContent='Entscheidung '+(index+1)+' von '+m.steps.length+(s.choice?' · '+s.rt.toFixed(1).replace('.',',')+' s':'');
  $('nextBtn').textContent=m.done?'Neu starten':m.nextDef?'Abwehr':'Angriff';
}
function nextPossession(){
  const m=G.match;
  if(!m.review||guide)return;
  $('matchEnd').close();
  if(m.done)return startMatch(m.format);
  m.def=m.nextDef;beginPossession();
}
$('matchAgain').onclick=nextPossession;
$('matchExit').onclick=()=>toMenu();
$('matchEnd').oncancel=e=>{e.preventDefault();toMenu();};
