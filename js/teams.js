// Spielerbeitritt und private Ergebnisse je lokalem Profil. Team-Codes geben nur Aufgaben frei.
const teamPattern=/^[A-HJKMNP-Z2-9]{12}$/;
const formatTeamCode=c=>c.match(/.{4}/g).join('-');
const cleanTeamCode=s=>s.toUpperCase().replace(/[-\s]/g,'');
let coaching=null;
function boardName(id){
  return id==='team'?'Allgemeine Rangliste':[coaching,membership].find(t=>t?.board===id)?.name||id;
}
const boardTitle=id=>id==='team'?boardName(id):'Team „'+boardName(id)+'“';
function teamInfo(code,fields){
  const name=taskText(fields?.name?.stringValue).slice(0,24),board=fields?.board?.stringValue;
  return teamPattern.test(code)&&name&&/^hw_[a-f0-9]{16}$/.test(board)?{code,name,board}:null;
}
async function publicTeamGet(code,path=''){
  if(!teamPattern.test(code))throw Error('code');
  const r=await fetch(FS(code)+path+(path.includes('?')?'&':'?')+KEYQ());
  if(!path&&r.status===404)return null;
  if(!r.ok)throw Error('HTTP '+r.status);
  return r.json();
}
async function readTeam(code){
  const doc=await publicTeamGet(code);
  if(!doc||doc.fields?.closed?.booleanValue)return null;
  const team=teamInfo(code,doc.fields);
  if(!team)throw Error('team');
  return team;
}
async function taskDocuments(code){
  const docs=[];
  let token='';
  do{
    const res=await publicTeamGet(code,'/tasks?pageSize=100'+(token?'&pageToken='+encodeURIComponent(token):''));
    docs.push(...(res.documents||[]));
    token=res.nextPageToken;
  }while(token);
  return docs;
}
function decodeTeamTask(doc,board){
  const f=doc.fields||{},id=doc.name.split('/').pop();
  const r=+f.rounds?.integerValue,l=+f.level?.integerValue;
  if(!/^[a-f0-9]{16}$/.test(id)||![5,10].includes(r)||![1,2,3].includes(l))return null;
  const q=new URLSearchParams({a:id,aufgabe:f.theme?.stringValue,txt:f.txt?.stringValue||'',bis:f.due?.stringValue||'',r,l});
  if(f.selection?.stringValue)q.set('s',f.selection.stringValue);
  const t=parseTask(q,board);
  return t&&{...t,ts:+f.ts?.integerValue||0};
}
async function readTeamTasks(team){
  const docs=await taskDocuments(team.code);
  return docs.map(d=>decodeTeamTask(d,team.board)).filter(Boolean).sort((a,b)=>b.ts-a.ts);
}

// Beitritt ist lokal je Spieler. Der Einladungslink enthält den Code im
// Fragment, damit er beim Aufruf der Seite nicht an GitHub Pages geht.
const hasInvitation=()=>location.hash.startsWith('#beitritt=');
let membership=null,membershipNotice='',membershipStarted=false,joinRequest=0;
try{
  const m=JSON.parse(store.get('pgt_membership'));
  if(m?.uid&&m.rt&&teamInfo(m.code,{name:fsS(m.name),board:fsS(m.board)}))membership=m;
}catch(e){}
function fillTeamCode(raw){
  if(!membership){
    $('joinCode').value=raw;
    const code=cleanTeamCode(raw);
    $('acct').classList.add('invited');
    $('acT').textContent='Team beitreten';
    $('acClose').textContent='Abbrechen';
    if(teamPattern.test(code))readTeam(code).then(team=>{
      if(!membership&&team&&cleanTeamCode($('joinCode').value)===code)$('joinTitle').textContent='Einladung · '+team.name;
    }).catch(()=>{});
  }
  else if(cleanTeamCode(raw)!==membership.code)$('joinNote').textContent='Du bist schon in einem Team. Verlasse es zuerst, um das Team zu wechseln.';
  $('joinBox').scrollIntoView({block:'nearest'});
}
function showInvitation(){
  if(!hasInvitation())return false;
  const raw=location.hash.slice('#beitritt='.length);
  history.replaceState(null,'',location.pathname+location.search);
  if(!onlineOn()){taskNotice='Der Teambeitritt braucht eine Online-Verbindung zum Spiel.';renderHomework();return true;}
  openAcct('home');
  fillTeamCode(raw);
  return true;
}
addEventListener('hashchange',()=>{
  if(hasInvitation()&&G.phase==='menu'&&$('who').classList.contains('hidden')){
    if($('welcome').classList.contains('hidden'))showInvitation();
    else maybeWelcome();
  }
});
const playerTag=uid=>'#'+uid.slice(-4);
function showMembership(){
  $('joinBox').classList.toggle('hidden',!onlineOn());
  $('joinNameLabel').classList.toggle('hidden',!!membership);
  $('joinName').classList.toggle('hidden',!!membership);
  $('joinName').value=store.get('pgt_name')||'';
  $('joinForm').classList.toggle('hidden',!!membership);
  for(const id of ['joinLeave','joinRefresh'])$(id).classList.toggle('hidden',!membership);
  $('joinTitle').textContent=membership?membership.name+' · '+membership.nick+' '+playerTag(membership.uid):'Team-Code für Homework';
  $('joinNote').textContent=membership?membershipNotice||'Dein Trainerteam sieht deinen Spitznamen, deine Bestwerte und die Spielform dazu.':
    'Ohne eigenes Konto. Dein Trainerteam sieht deinen Spitznamen, deine Bestwerte bei Teamaufgaben und die Spielform dazu. Bitte nur mit Einverständnis deiner Eltern beitreten.';
}
// Einzellinks und Teamaufgaben haben getrennte Ergebnisse, selbst bei gleicher Kennung.
function mergeTeamTasks(board,tasks){
  const ids=new Set(tasks.map(t=>t.id));
  for(let i=homework.length-1;i>=0;i--){
    const t=homework[i];
    if(t.team!==board||!t.feed||ids.has(t.id))continue;
    if(t.best!=null||G.task===t)t.hidden=true;
    else homework.splice(i,1);
  }
  for(const t of tasks.slice().reverse()){
    const i=homework.findIndex(x=>x.feed&&x.team===board&&x.id===t.id);
    const prev=i<0?{}:homework.splice(i,1)[0];
    homework.unshift(Object.assign(prev,t,{feed:true,hidden:false}));
  }
  saveHomework();renderHomework();
}
// Eine eigene anonyme Firebase-Identität pro lokalem Spieler und Beitritt.
// Sie ist unabhängig von einem eventuell angemeldeten Elternkonto.
const rosterPath=m=>'teams/'+m.code+'/roster/'+m.uid;
function saveMembership(m){
  if(m!==membership)return;
  const raw=JSON.stringify(m);
  store.set('pgt_membership',raw);
  if(store.get('pgt_membership')!==raw)throw Error('storage');
}
async function enroll(team,nick){
  const login=await idt('signUp',{returnSecureToken:true});
  const m={...team,nick,uid:login.localId,it:login.idToken,rt:login.refreshToken,
    exp:Date.now()+(+login.expiresIn||3600)*1000,pending:{}};
  try{
    await fsReq('PATCH',rosterPath(m)+'?currentDocument.exists=false',
      {fields:{name:fsS(nick),best:{mapValue:{fields:{}}}}},false,m);
    return m;
  }catch(e){await idt('delete',{idToken:m.it}).catch(()=>{});throw e;}
}
async function forgetPlayer(m){
  if(!m?.uid)return;
  try{await fsReq('DELETE',rosterPath(m),null,false,m);}
  catch(e){if(e.status!==404)throw e;}
  await idt('delete',{idToken:m.it}).catch(()=>{});
}
function clearMembership(note){
  ++joinRequest;
  $('joinBtn').disabled=$('joinRefresh').disabled=false;
  const old=membership;
  membership=null;store.del('pgt_membership');$('joinCode').value='';
  membershipNotice=note;
  if(old)mergeTeamTasks(old.board,[]);
  showMembership();
  if(note)$('joinNote').textContent=note;
}
function clearPrivatePending(m,id){
  delete m.pending[id];
  if(m.pendingPlay)delete m.pendingPlay[id];
}
const privateFlushes=new WeakMap();
function flushPrivate(m){
  if(!privateFlushes.has(m)){
    const flush=sendPrivatePending(m).finally(()=>privateFlushes.delete(m));
    privateFlushes.set(m,flush);
  }
  return privateFlushes.get(m);
}
async function sendPrivatePending(m){
  while(Object.keys(m.pending).length){
    if(m!==membership)return;
    const [id,value]=Object.entries(m.pending)[0],play=m.pendingPlay?.[id];
    const scoreField=encodeURIComponent('best.`'+id+'`'),playField=encodeURIComponent('bestPlay.`'+id+'`');
    const path=rosterPath(m)+'?currentDocument.exists=true&updateMask.fieldPaths=task&updateMask.fieldPaths='+scoreField;
    const map=fields=>({mapValue:{fields}});
    const fields={task:fsS(id),best:map({[id]:fsI(value)})};
    try{
      if(play?.score===value&&[4,5].includes(play.mode)){
        try{
          await fsReq('PATCH',path+'&updateMask.fieldPaths='+playField,
            {fields:{...fields,bestPlay:map({[id]:map({score:fsI(value),mode:fsI(play.mode)})})}},false,m);
        }catch(e){
          if(e.status!==403)throw e;
          // Während des Rollouts akzeptieren bisherige Regeln nur den Bestwert.
          await fsReq('PATCH',path,{fields},false,m);
        }
      }else await fsReq('PATCH',path,{fields},false,m);
    }catch(e){
      if(e.status!==403)throw e;
      const row=await fsReq('GET',rosterPath(m),null,false,m);
      if(!(+row?.fields?.best?.mapValue?.fields?.[id]?.integerValue>=value))throw e;
    }
    if(m.pending[id]===value)clearPrivatePending(m,id);
    saveMembership(m);
  }
}
function privateScore(t){
  // Auch bei Verbindungsverlust niemals auf eine öffentliche Rangliste ausweichen.
  G.saved=true;
  $('nameRow').classList.add('hidden');
  $('scoreTitle').textContent='Teamaufgabe';
  $('sBoard').replaceChildren();
  const note=text=>{if(G.task===t)$('nameHint').firstChild.textContent=text+' ';};
  const m=membership;
  if(!m||m.board!==t.team||G.results.length!==t.r||t.hidden){
    note('Dein Ergebnis bleibt auf diesem Gerät.');return;
  }
  if(m.pending[t.id]==null||t.best>m.pending[t.id]){
    m.pending[t.id]=t.best;
    if(t.bestPlay?.score===t.best)(m.pendingPlay||={})[t.id]=t.bestPlay;
    else if(m.pendingPlay)delete m.pendingPlay[t.id];
  }
  note('Bestwert wird an dein Trainerteam gesendet …');
  try{saveMembership(m);}catch(e){note('Speichern fehlgeschlagen.');return;}
  flushPrivate(m).then(()=>note('Dein Bestwert ist nur für dich und dein Trainerteam sichtbar.'))
    .catch(()=>note('Auf diesem Gerät gespeichert. Wir versuchen es später erneut.'));
}
async function syncMembership(raw){
  const joining=raw!==undefined;
  if(!onlineOn()||(joining?!!membership||$('joinBtn').disabled:!membership))return;
  const code=joining?cleanTeamCode(raw):membership.code;
  const nick=cleanName($('joinName').value);
  if(!teamPattern.test(code)){$('joinNote').textContent='Der Team-Code hat 12 Zeichen. Schau noch einmal nach.';return;}
  if(joining&&!nick){$('joinNote').textContent='Wähle zuerst deinen Spitznamen für das Team.';$('joinName').focus();return;}
  const req=++joinRequest,slot=CUR;
  const current=()=>req===joinRequest&&slot===CUR;
  $('joinBtn').disabled=$('joinRefresh').disabled=true;
  $('joinNote').textContent='Lade Team …';
  try{
    const team=await readTeam(code);
    if(!current())return;
    if(!team){
      if(membership){idt('delete',{idToken:membership.it}).catch(()=>{});clearMembership('Dein Team wurde aufgelöst.');}
      else $('joinNote').textContent='Dieser Team-Code ist ungültig oder nicht mehr aktiv.';
      return;
    }
    const tasks=await readTeamTasks(team);
    if(!current())return;
    const m=joining?await enroll(team,nick):membership;
    if(!current()){if(joining)await forgetPlayer(m);return;}
    if(joining){
      membership=m;
      try{saveMembership(m);}catch(e){membership=null;await forgetPlayer(m);throw e;}
      if(!store.get('pgt_name')){store.set('pgt_name',nick);saveProf();}
    }else{
      const row=await fsReq('GET',rosterPath(m),null,false,m);
      if(!current())return;
      if(!row){idt('delete',{idToken:m.it}).catch(()=>{});clearMembership('Du bist nicht mehr im Team.');return;}
      const best=row.fields.best.mapValue.fields||{};
      for(const id of Object.keys(m.pending)){
        if(!tasks.some(t=>t.id===id)||+best[id]?.integerValue>=m.pending[id])clearPrivatePending(m,id);
      }
      saveMembership(m);
    }
    membershipNotice=tasks.some(t=>!t.due||t.due>=taskToday())?'':'Team „'+team.name+'“ · Noch keine aktuelle Homework.';
    mergeTeamTasks(team.board,tasks);
    showMembership();
    if(joining){$('joinCode').value='';closeAcct();}
    else if(!membershipNotice)$('joinNote').textContent='Homework aktualisiert.';
    await flushPrivate(m);
  }catch(e){
    if(!current())return;
    const note=e.message==='storage'?'Dein Gerät konnte das Team nicht speichern.':
      'Team gerade nicht erreichbar. Probiere es später erneut.';
    $('joinNote').textContent=note;
    if(membership){membershipNotice=note;renderHomework();}
  }finally{
    if(current())$('joinBtn').disabled=$('joinRefresh').disabled=false;
  }
}
$('joinLeave').onclick=async()=>{
  if(!membership||!confirm('Team verlassen? Dein Spitzname und deine Bestwerte werden aus der Teamliste gelöscht.'))return;
  const m=membership;
  $('joinLeave').disabled=true;
  try{await forgetPlayer(m);if(m===membership)clearMembership('Team verlassen.');}
  catch(e){$('joinNote').textContent='Austritt fehlgeschlagen. Bitte mit Internet erneut versuchen.';}
  finally{$('joinLeave').disabled=false;}
};
function startMembership(){
  if(membershipStarted)return;
  membershipStarted=true;
  syncMembership();
}
$('joinCode').oninput=()=>{$('joinTitle').textContent='Team-Code für Homework';};
$('joinBtn').onclick=()=>syncMembership($('joinCode').value);
$('joinCode').onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')$('joinBtn').click();};
$('joinRefresh').onclick=()=>syncMembership();

addEventListener('online',()=>{if(membershipStarted)syncMembership();});
document.addEventListener('visibilitychange',()=>{
  if(membershipStarted&&!document.hidden&&G.phase==='menu'&&membership&&$('joinRefresh').disabled===false)syncMembership();
});
