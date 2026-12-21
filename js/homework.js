// Hausaufgaben per Link oder Team-Code. Nur die Kennung kommt in die Rangliste.
const taskIdPattern=/^[a-zA-Z0-9_-]{8,24}$/;
const taskGoal=rounds=>rounds===5?4:7;
const taskDone=t=>t.best>=taskGoal(t.r);
const taskTitle=t=>THEMES.find(x=>x.id===t.theme).n;
const taskDate=day=>new Date(day+'T12:00:00').toLocaleDateString('de-DE',{weekday:'short',day:'numeric',month:'numeric'});
const modeLabel=mode=>mode===4||mode===5?mode+' gegen '+mode:'Spielform unbekannt';
function taskToday(){
  const d=new Date();
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
function validDay(day){
  if(!day)return true;
  const d=new Date(day+'T00:00:00Z');
  return /^\d{4}-\d\d-\d\d$/.test(day)&&Number.isFinite(+d)&&d.toISOString().slice(0,10)===day;
}
function taskText(txt){
  return String(txt||'').replace(/[<>"'`\\{}]/g,'').replace(/\s+/g,' ').trim().slice(0,60);
}
function parseTask(q,team=TEAMID){
  const theme=q.get('aufgabe');
  if(!THEMES.some(t=>t.id===theme))return null;
  const due=q.get('bis')||'',txt=taskText(q.get('txt'));
  const r=+q.get('r')===5?5:10,l=[1,2,3].includes(+q.get('l'))?+q.get('l'):1;
  if(!validDay(due))return null;
  const raw=q.get('s');
  let selection=null;
  if(raw!==null){
    if(raw.length>512)return null;
    const keys=raw.split(',');
    selection=themePlays(theme).filter(k=>keys.includes(k));
    if(!selection.length||selection.length!==keys.length)return null;
  }
  let id=q.get('a');
  if(id===null){
    // Alte Aufgabenlinks ohne Kennung beim erneuten Öffnen wiedererkennen.
    const data=JSON.stringify([theme,txt,r,l,due,selection]);
    let hash=0;
    for(const c of data)hash=(Math.imul(hash,31)+c.codePointAt(0))>>>0;
    id='alt_'+hash.toString(16).padStart(8,'0');
  }
  if(!taskIdPattern.test(id))return null;
  return {id,team,theme,txt,due,r,l,selection};
}

// Trainerformular. Eine unveränderte Aufgabe behält beim Kopieren, Teilen und Zeigen dieselbe ID.
const HWS={l:1,r:10,g:'',params:null,id:null};
function hwSituation(key){
  const [play,variant]=key.split(':');
  if(variant==='corner')return 'Der Aufbau zieht durch die Mitte. Wo läufst du hin, wenn dein Verteidiger aushilft?';
  if(variant==='kickK')return play==='creb'?
    'Du holst den Rebound. Der Verteidiger aus der Ecke kommt zum Korb. Wer ist frei?':
    'Du ziehst zum Korb. Der Verteidiger aus der Ecke hilft aus. Wohin passt du?';
  return PLAYS[play].desc;
}
function hwExpand(expanded){
  const more=$('hwMore'),count=$('hwPlays').childElementCount;
  $('hwPlays').classList.toggle('compact',!expanded);
  more.setAttribute('aria-expanded',String(expanded));
  more.hidden=count<=2;
  more.textContent=expanded?'Weniger anzeigen':'Alle '+count+' Situationen anzeigen und auswählen';
}
$('hwMore').onclick=()=>hwExpand($('hwMore').getAttribute('aria-expanded')!=='true');
function hwChoices(){
  $('hwGoal').textContent=THEMES.find(t=>t.id===$('hwTheme').value).d;
  const el=$('hwPlays');el.replaceChildren();
  for(const key of themePlays($('hwTheme').value)){
    const label=document.createElement('label'),box=document.createElement('input');
    box.type='checkbox';box.value=key;box.checked=true;
    const play=PLAYS[key.split(':')[0]],text=document.createElement('span'),detail=document.createElement('small');
    detail.textContent=hwSituation(key);
    text.append(POS[play.pos].short+' · '+playLabel(key),detail);
    label.append(box,text);el.append(label);
  }
  hwExpand(false);hwLink();
}
function hwLink(){
  const theme=$('hwTheme').value,txt=taskText($('hwTxt').value),due=$('hwDue').value;
  const all=themePlays(theme),keys=Array.from($('hwPlays').querySelectorAll('input:checked'),b=>b.value);
  const u10=playable(keys,4,HWS.l).length;
  $('hwPublishSettings').textContent=HWS.r+' Runden · '+LVN[HWS.l-1];
  $('hwCount').textContent=keys.length+' von '+all.length+' ausgewählt'+
    (u10<keys.length?' · Davon '+u10+' für U10':'')+
    (keys.length?' · Die App mischt die passenden Situationen für '+HWS.r+' Runden.':' · Bitte wähle mindestens eine Situation aus.');
  $('hwDue').min=taskToday();
  const error=!keys.length?'Wähle mindestens eine Situation aus.':
    !$('hwDue').validity.valid||!validDay(due)?'Wähle heute oder einen späteren Tag.':'';
  for(const id of ['hwShare','hwQR','hwCopy','hwNew'])$(id).disabled=!!error;
  $('hwCanvas').classList.add('hidden');
  $('hwCopy').innerHTML=svgI('link')+'Kopieren';
  $('hwPublished').textContent='';
  $('hwPublish').disabled=!!error;
  if(error){$('hwPublished').textContent=error;$('hwLink').value='';$('hwNote').textContent=error;return;}
  const q=new URLSearchParams();
  const team=TEAMID;
  if(team!=='team')q.set('team',team);
  q.set('aufgabe',theme);
  if(txt)q.set('txt',txt);
  q.set('l',HWS.l);q.set('r',HWS.r);
  if(HWS.g)q.set('g',HWS.g);
  if(due)q.set('bis',due);
  if(keys.length!==all.length)q.set('s',keys.join(','));
  if(HWS.params!==q.toString()){
    HWS.params=q.toString();
    HWS.id=Array.from(crypto.getRandomValues(new Uint8Array(8)),v=>v.toString(16).padStart(2,'0')).join('');
  }
  q.set('a',HWS.id);
  updatePublishButton();
  const base=/^https?:/.test(location.protocol)?location.origin+location.pathname:'index.html';
  $('hwLink').value=base+'?'+q;
  $('hwNote').textContent=!playable(keys,4,HWS.l).length?'Nur im 5 gegen 5 spielbar.':
    !onlineOn()?'Ergebnisse bleiben auf diesem Gerät.':team==='team'?
    'Für eine eigene Rangliste öffne das Spiel zuerst mit eurem Team-Link (…?team=name).':
    'Eingetragene Ergebnisse siehst du unter Team „'+boardName(team)+'“.';
}
function rememberAssignment(){
  const url=$('hwLink').value;
  if(!url)return;
  const t=parseTask(new URLSearchParams(url.split('?')[1]),TEAMID);
  const key='pgt_assignments_'+t.team;
  const list=jget(key).filter(x=>x.id!==t.id);
  store.set(key,JSON.stringify([t,...list].slice(0,100)));
}
for(const t of THEMES)$('hwTheme').add(new Option(t.n,t.id));
$('hwTheme').onchange=hwChoices;
$('hwPlays').onchange=$('hwDue').oninput=$('hwTxt').oninput=hwLink;
$('hwNew').onclick=()=>{HWS.params=null;hwLink();$('hwNote').textContent='Neuer Link erstellt. Teile ihn mit deinem Team.';};
for(const [id,key] of [['hwLvl','l'],['hwRounds','r'],['hwG','g']]){
  for(const b of $(id).querySelectorAll('.lvb'))b.onclick=()=>{
    HWS[key]=key==='g'?b.dataset[key]:+b.dataset[key];markSel(id,key,HWS[key]);hwLink();
  };
}
$('hwLink').onfocus=rememberAssignment;
$('hwCopy').onclick=async()=>{
  rememberAssignment();
  const i=$('hwLink');let ok=false;
  try{await navigator.clipboard.writeText(i.value);ok=true;}
  catch(e){try{i.select();ok=document.execCommand('copy');}catch(e2){}}
  $('hwCopy').innerHTML=svgI(ok?'check':'link')+(ok?'Kopiert':'Bitte markieren');
};
$('hwShare').onclick=async()=>{
  rememberAssignment();
  if(navigator.share){
    try{await navigator.share({title:'Basketball IQ Trainer',text:taskText($('hwTxt').value)||'Homework für dich',url:$('hwLink').value});return;}
    catch(e){if(e.name==='AbortError')return;}
  }
  $('hwCopy').click();
};
$('hwQR').onclick=async()=>{
  rememberAssignment();
  const cv=$('hwCanvas'),url=$('hwLink').value;
  try{
    await drawQR(cv,url);
    if(url!==$('hwLink').value)return;
    cv.classList.remove('hidden');cv.scrollIntoView({block:'nearest'});
  }catch(e){$('hwNote').textContent='QR-Code nicht verfügbar. Kopiere den Link oder teile ihn direkt.';}
};
// Initialisierung in coaching.js nach der Konto- und Teamverwaltung.

// Erst nach der Spielerwahl übernehmen. Beim Profilwechsel darf der Link nicht erneut importiert werden.
let incomingTask=null,taskNotice='';
const homework=jget('pgt_tasks').filter(t=>t&&typeof t.id==='string'&&taskIdPattern.test(t.id)&&typeof t.team==='string'&&/^[a-z0-9_-]{1,24}$/.test(t.team)&&
  THEMES.some(x=>x.id===t.theme)&&[5,10].includes(t.r)&&[1,2,3].includes(t.l)&&validDay(t.due)&&
  (!t.selection||Array.isArray(t.selection)&&t.selection.every(key=>themePlays(t.theme).includes(key))));
const completedTasks=()=>homework.filter(taskDone).length;
function saveHomework(){
  const data=JSON.stringify(homework);
  store.set('pgt_tasks',data);
  if(store.get('pgt_tasks')!==data)taskNotice='Speichern nicht möglich. Bewahre den Link auf.';
}
function receiveHomework(){
  const url=new URL(location.href),q=url.searchParams;
  if(q.has('aufgabe')){
    const t=parseTask(q);
    if(!t)taskNotice='Der Aufgaben-Link ist ungültig. Bitte frag deinen Trainer.';
    else if(t.due&&t.due<taskToday())taskNotice='Diese Homework ist schon abgelaufen.';
    else{
      const i=homework.findIndex(x=>!x.feed&&x.team===t.team&&x.id===t.id);
      incomingTask=i<0?t:homework.splice(i,1)[0];
      incomingTask.link=true;
      incomingTask.hidden=false;
      homework.unshift(incomingTask);
      saveHomework();
    }
    for(const key of ['aufgabe','a','bis','s','txt','l','r','g'])q.delete(key);
    try{history.replaceState(null,'',url);}catch(e){}
  }
  renderHomework();
}
function startHomework(t){
  if(homeworkUnavailable(t)){renderHomework();return;}
  if(!playable(t.selection||themePlays(t.theme),G.mode,t.l).length){
    renderHomework();return;
  }
  startTheme(t.theme,t);
}
function homeworkUnavailable(t){
  if(t.hidden||!homework.includes(t))return 'Diese Homework ist nicht mehr verfügbar.';
  if(t.due&&t.due<taskToday())return 'Diese Homework ist schon abgelaufen.';
  return '';
}
// Eine abgebrochene Wiederholung darf die Spielform des letzten Ergebnisses nicht ändern.
let taskToStart=null;
for(const button of $('hwAge').querySelectorAll('button')){
  button.onclick=()=>{
    if(!taskToStart)return;
    taskToStart.age=button.dataset.age;
    renderHomeworkStart();
  };
}
function renderHomeworkStart(){
  if(!taskToStart)return false;
  const {task:t,age}=taskToStart;
  const mode=modeForAge(age);
  const unavailable=homeworkUnavailable(t);
  const playableHere=playable(t.selection||themePlays(t.theme),mode,t.l).length>0;
  markSel('hwAge','age',age);
  for(const button of $('hwAge').querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.dataset.age===age));
  $('hwStartMode').textContent=(age==='U14'?'U13/U14':age)+' · '+modeLabel(mode);
  $('hwStartNote').textContent=unavailable||(playableHere?'Deine Auswahl gilt für dein Spielerprofil.':
    'Diese Homework braucht 5 gegen 5. Wähle U12 oder U13/U14.');
  $('hwStart').disabled=!!unavailable||!playableHere;
  return !$('hwStart').disabled;
}
function openHomeworkStart(t){
  taskToStart={task:t,age:PROFILE.age};
  $('hwStartTask').textContent=taskTitle(t)+' · '+t.r+' Runden · '+LVN[t.l-1];
  renderHomeworkStart();
  $('hwSetup').showModal();
}
$('hwSetup').onclose=()=>{if(!$('hwSetup').open)taskToStart=null;};
$('hwBack').onclick=()=>$('hwSetup').close();
$('hwStart').onclick=()=>{
  if(waitingForVenue||!renderHomeworkStart())return;
  const {task,age}=taskToStart;
  if(age!==PROFILE.age){
    PROFILE.age=age;
    saveProf();
    showAge(age);
  }
  $('hwSetup').close();
  startHomework(task);
};
function renderHomework(){
  const list=$('taskList');list.replaceChildren();
  const today=taskToday();
  for(const t of homework){
    if(t.hidden||t.due&&t.due<today)continue;
    const done=taskDone(t),b=document.createElement('button');
    b.className='taskbar'+(done?' done':'');
    b.innerHTML=svgI(done?'check':'coach')+'<span><small></small><b></b><small></small></span><em></em>';
    b.querySelector('small').textContent=taskTitle(t)+(t.due?' · bis '+taskDate(t.due):'');
    b.querySelector('b').textContent=t.txt||THEMES.find(x=>x.id===t.theme).d;
    b.querySelector('small:last-child').textContent=LVN[t.l-1]+' · Ziel '+taskGoal(t.r)+' von '+t.r+
      (t.best!=null?' · Bestwert '+t.best+'/'+t.r:'')+(t.team!=='team'?' · '+boardName(t.team):'');
    b.querySelector('em').textContent=!playable(t.selection||themePlays(t.theme),G.mode,t.l).length?
      'Nur 5 gegen 5':done?'Erledigt':t.best!=null?'Nochmal':'Los';
    b.onclick=()=>openHomeworkStart(t);list.append(b);
  }
  $('taskNotice').textContent=[taskNotice,membershipNotice].filter(Boolean).join(' ');
  $('homework').classList.toggle('hidden',!list.childElementCount&&!$('taskNotice').textContent);
}
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden&&G.phase==='menu')renderHomework();
});
function finishHomework(ok,n){
  const el=$('taskResult'),t=G.task;
  el.classList.toggle('hidden',!t||n!==t.r);
  if(!t||n!==t.r)return;
  const before=taskDone(t),previous=t.best;
  if(previous==null||ok>previous){
    t.best=ok;
    if(t.feed)t.bestPlay={score:ok,mode:G.mode};
  }
  saveHomework();
  const done=taskDone(t);
  el.classList.toggle('done',done);
  const status=done?(before?'✓ Homework schon erledigt':'✓ Homework erledigt!'):'Ziel: '+taskGoal(n)+' von '+n+' richtig';
  el.textContent='Diesmal '+ok+'/'+n+' richtig · Dein Bestwert '+t.best+'/'+n+' · '+status;
  if(done&&!before)setTimeout(()=>{if(G.phase==='summary')confetti(50);},200);
}

// Öffentliche Einzel-Links werden nach eingetragenen Spitznamen ausgewertet.
$('tmTask').onchange=renderTeam;
function teamOptions(scores,team){
  const select=$('tmTask'),current=select.value;
  select.replaceChildren(new Option('Lernziele',''));
  const seen=new Set();
  for(const t of [...jget('pgt_assignments_'+team),...homework.filter(t=>t.team===team&&!t.hidden&&!t.feed)]){
    if(seen.has(t.id)||!THEMES.some(x=>x.id===t.theme))continue;
    const label=[taskTitle(t),t.due?'bis '+taskDate(t.due):'',t.txt,t.id.slice(-6)].filter(Boolean).join(' · ');
    select.add(new Option('Homework · '+label,t.id));seen.add(t.id);
  }
  for(const {task} of scores){
    if(!task||!taskIdPattern.test(task)||seen.has(task))continue;
    select.add(new Option('Homework · '+task,task));seen.add(task);
  }
  if(seen.has(current))select.value=current;
  return select.value;
}
function renderAttempts(board,attempts,task,team){
  const names=new Map(),best=new Map();
  if(board.online===attempts.online){
    for(const e of board.list)if(e.name)names.set(e.name.toLowerCase(),e.name);
  }
  for(const e of attempts.list){
    if(e.task!==task||!e.name||![5,10].includes(e.rounds))continue;
    const key=e.name.toLowerCase(),prev=best.get(key);
    names.set(key,e.name);
    if(!prev||e.correct/e.rounds>prev.correct/prev.rounds)best.set(key,e);
  }
  const head=attempts.online?boardTitle(team):attempts.err?'Offline · Nur dieses Gerät':'Nur dieses Gerät';
  const title=$('tmTask').selectedOptions[0].textContent;
  $('tmHead').textContent=title+' · '+head+' · Bester eingetragener Versuch je Spitzname. Ohne Eintrag ist der Stand unbekannt.';
  const el=$('tmList');
  if(!names.size)el.textContent='Noch keine Einträge.';
  for(const [key,name] of [...names].sort((a,b)=>a[1].localeCompare(b[1],'de'))){
    const e=best.get(key),row=document.createElement('div'),label=document.createElement('span'),result=document.createElement('small');
    row.className='kid';label.textContent=name;
    if(!e)result.textContent='Kein Eintrag';
    else{
      const done=e.correct>=taskGoal(e.rounds);
      result.classList.toggle('done',done);
      result.textContent=(done?'✓ Erledigt':'Noch nicht')+' · '+Math.round(e.correct/e.rounds*100)+' % · '+modeLabel(+e.mode);
    }
    row.append(label,result);el.append(row);
  }
}
