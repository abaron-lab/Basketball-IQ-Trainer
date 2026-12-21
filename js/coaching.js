// Private Teamverwaltung. Ein Team je Dokument, keine öffentliche Teamliste.
const coachPath=(uid,code)=>'accounts/'+uid+'/coaching'+(code?'/'+code:'');
const invitePath=(code,token)=>'teams/'+code+'/invites/'+token;
const documentName=path=>FSB().split('/v1/')[1]+'/'+path;
const docId=d=>d.name.split('/').pop();
const addDoc=(path,fields)=>({update:{name:documentName(path),fields},currentDocument:{exists:false}});
const dropDoc=path=>({delete:documentName(path)});
const commitDocs=writes=>fsReq('POST',':commit',{writes});
const randomHex=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),v=>v.toString(16).padStart(2,'0')).join('');

async function coachDocs(path){
  const docs=[];
  let token='';
  do{
    const page=await fsReq('GET',path+'?pageSize=100'+(token?'&pageToken='+encodeURIComponent(token):''));
    docs.push(...(page?.documents||[]));
    token=page?.nextPageToken;
  }while(token);
  return docs;
}
async function createCoachTeam(name){
  const code=pairGen()+pairGen().slice(0,4);
  await commitDocs([
    addDoc(coachPath(ACC.uid,code),{role:fsS('head')}),
    addDoc('teams/'+code,{name:fsS(name),board:fsS('hw_'+randomHex(8))})
  ]);
  return code;
}
async function removeInvite(code,token,uid){
  const writes=[dropDoc(invitePath(code,token))];
  if(uid)writes.push(dropDoc(coachPath(uid,code)));
  await commitDocs(writes);
}
async function deleteCoachTeam(uid,code){
  const path='teams/'+code;
  for(const d of await coachDocs(path+'/invites'))await removeInvite(code,docId(d),d.fields.uid.stringValue);
  const docs=[...await taskDocuments(code),...await coachDocs(path+'/roster')];
  const writes=docs.map(d=>({delete:d.name}));
  while(writes.length>400)await commitDocs(writes.splice(0,400));
  writes.push({update:{name:documentName(path),fields:{closed:{booleanValue:true}}}},dropDoc(coachPath(uid,code)));
  await commitDocs(writes);
  if(membership?.code===code)clearMembership('Dein Team wurde aufgelöst.');
}
async function deleteCoachRoles(uid){
  for(const d of await coachDocs(coachPath(uid))){
    if(d.fields.role.stringValue==='head')await deleteCoachTeam(uid,docId(d));
    else await removeInvite(docId(d),d.fields.token.stringValue,uid);
  }
  resetCoachTeam();
}

// Der Einladungslink enthält nur Code und Zufallswert. Die E-Mail muss zur
// Anmeldung passen. Der private Verweis und die Annahme entstehen gemeinsam.
const invitePattern=/^([A-HJKMNP-Z2-9]{12})\.([a-f0-9]{32})$/;
const assistantURL=(code,token)=>location.origin+location.pathname+'#assist='+code+'.'+token;
function assistantLanding(){
  if(!location.hash.startsWith('#assist='))return false;
  const raw=location.hash.slice(8);
  history.replaceState(null,'',location.pathname+location.search);
  if(invitePattern.test(raw))store.set('pgt_assist',raw);
  $('welcome').classList.add('hidden');
  $('coachBtn').click();
  if(!invitePattern.test(raw))coachNote('Ungültiger Einladungslink.');
  return true;
}
addEventListener('hashchange',()=>{if(G.phase==='menu')assistantLanding();});
function pendingAssistant(){
  const m=invitePattern.exec(store.get('pgt_assist')||'');
  return m&&{code:m[1],token:m[2]};
}
async function showAssistantInvite(req){
  const invite=pendingAssistant();
  if(!invite)return;
  visible('assistAccept',true);
  visible('coachStart',false);
  visible('coachCreate',false);
  const ready=accOn()&&!accDevice();
  $('assistIntro').textContent=ready?'Einladung wird geprüft …':'Melde dich mit der eingeladenen E-Mail-Adresse an. Öffnest du die E-Mail auf einem anderen Gerät, öffne dort danach auch den Einladungslink.';
  visible('assistJoin',!ready&&!accDevice()&&onlineOn());
  $('assistJoin').textContent='Mit E-Mail anmelden';
  if(!ready)return;
  try{
    const d=await fsReq('GET',invitePath(invite.code,invite.token));
    if(!d||d.fields.uid.stringValue)throw Error('invite');
    const team=await readTeam(invite.code);
    if(req!==coachRequest)return;
    $('assistIntro').textContent='Bei „'+team.name+'“ kannst du Aufgaben verwalten, Spieler einladen und die private Auswertung sehen. Der Head Coach sieht deine E-Mail-Adresse.';
    $('assistJoin').textContent='Einladung annehmen';
    visible('assistJoin',true);
  }catch(e){
    if(req===coachRequest)$('assistIntro').textContent='Einladung nicht verfügbar. Prüfe deine Anmeldung und die Verbindung. Der Link gilt 48 Stunden und nur für die eingeladene Adresse.';
  }
}
$('assistJoin').onclick=()=>{
  if(!accOn()){trainerLogin();return;}
  const invite=pendingAssistant();
  if(!invite||accDevice())return;
  coachAction(async()=>{
    const {code,token}=invite;
    await commitDocs([addDoc(coachPath(ACC.uid,code),{role:fsS('assistant'),token:fsS(token)}),
      {update:{name:documentName(invitePath(code,token)),fields:{uid:fsS(ACC.uid)}},updateMask:{fieldPaths:['uid']},currentDocument:{exists:true}}]);
    store.del('pgt_assist');
    await loadCoachTeam(code);
  });
};
$('assistDismiss').onclick=()=>{store.del('pgt_assist');loadCoachTeam();};
$('assistLeave').onclick=()=>{
  const t=coaching;
  if(t?.role!=='assistant'||!confirm('Trainerteam „'+t.name+'“ verlassen?'))return;
  coachAction(async()=>{await removeInvite(t.code,t.token,ACC.uid);await loadCoachTeam();});
};
function shareAssistant(team,token){
  $('assistUrl').value=assistantURL(team.code,token);
  visible('assistShare',true);
  $('assistShare').scrollIntoView({block:'nearest'});
}
$('assistAdd').onclick=()=>{
  const t=coaching,email=$('assistEmail').value.trim().toLowerCase();
  if(t?.role!=='head')return;
  if(!MAILRE.test(email)||email===ACC.email.toLowerCase()){coachNote('Gib die E-Mail-Adresse eines anderen Trainers ein.');return;}
  if(t.invites.some(i=>i.email===email&&(i.uid||i.exp>Date.now()))){coachNote('Diese Adresse ist bereits eingeladen oder im Team.');return;}
  coachAction(async()=>{
    const token=randomHex(16),exp=Date.now()+48*3600000;
    await fsReq('PATCH',invitePath(t.code,token)+'?currentDocument.exists=false',{fields:{email:fsS(email),exp:fsI(exp),uid:fsS('')}});
    if(t!==coaching)return;
    t.invites.push({token,email,exp,uid:''});
    $('assistEmail').value='';
    renderStaff(t);shareAssistant(t,token);
  });
};
function renderStaff(t){
  const el=$('assistList');el.replaceChildren();
  for(const i of t.invites){
    const active=i.exp>Date.now();
    const row=coachLine(i.email+' · '+(i.uid?'Assistant Coach':active?'Eingeladen':'Abgelaufen'));
    if(!i.uid&&active)row.append(coachButton('Link',()=>shareAssistant(t,i.token)));
    row.append(coachButton(i.uid?'Entfernen':'Widerrufen',()=>{
      if(!confirm(i.uid?'Trainerzugriff für '+i.email+' entfernen?':'Einladung für '+i.email+' widerrufen?'))return;
      coachAction(async()=>{
        await removeInvite(t.code,i.token,i.uid);
        if(t!==coaching)return;
        t.invites=t.invites.filter(x=>x!==i);
        $('assistUrl').value='';visible('assistShare',false);renderStaff(t);
      });
    },true));
    el.append(row);
  }
}

// Übersicht und private Auswertung
const visible=(id,on)=>$(id).classList.toggle('hidden',!on);
const coachNote=msg=>$('coachNote').textContent=msg;
let coachRequest=0,coachBusy=false;
function coachLine(text){
  const row=document.createElement('div'),label=document.createElement('span');
  label.textContent=text;row.className='coachLine';row.append(label);
  return row;
}
function coachButton(text,action,del=false){
  const b=document.createElement('button');
  b.className=del?'lnk del':'lnk';b.textContent=text;b.onclick=action;return b;
}
function resetHomeworkDraft(){
  $('hwTxt').value=$('hwDue').value='';
  $('hwTheme').selectedIndex=0;
  Object.assign(HWS,{params:null,id:null,l:1,r:10,g:''});
  markSel('hwLvl','l',1);markSel('hwRounds','r',10);markSel('hwG','g','');
  hwChoices();
}
function resetCoachTeam(keepDraft=false){
  if(!keepDraft)resetHomeworkDraft();
  ++coachRequest;++teamRequest;tmData=null;coaching=null;
  for(const id of ['coachDash','coachSwitch','coachManage','coachCreate','coachDelete','assistAccept','assistShare','assistLeave','coachCanvas','tmBoard','coachStart'])visible(id,false);
  for(const id of ['coachTeams','tmBoard','tmTask','tmHead','tmList','coachTasks','assistList','coachCode','coachRole','dashTitle','dashText','assistIntro'])$(id).replaceChildren();
  for(const id of ['assistEmail','assistUrl','coachUrl'])$(id).value='';
  $('coachCanvas').width=640;
  $('coachPublished').open=$('assistBox').open=$('coachTeam').open=false;
  coachNote('');setHomeworkMode();
}
function setHomeworkMode(){
  $('singleBox').open=!coaching;
  $('hwIntro').textContent=coaching?'Für „'+coaching.name+'“ · Ergebnisse nur für das Trainerteam.':
    'Einzelaufgabe ohne Konto. Teile den Link oder QR-Code mit den Eltern. Bitte keine Namen in den Text schreiben.';
  $('hwNew').textContent=coaching?'Weitere Homework mit diesen Einstellungen':'Neuer Link mit diesen Einstellungen';
  $('coachTry').textContent=accOn()?'Einzel-Link erstellen':'Homework ohne Konto erstellen';
  visible('coachTry',!coaching);
  hwLink();
}
function showCreate(){
  coachTab('home');visible('coachDash',false);visible('coachCreate',true);visible('coachCancel',!!coaching);
  $('coachName').value='';$('coachName').focus();
}
async function loadCoachTeam(preferred){
  const previous=coaching?.code;
  resetCoachTeam(!preferred||previous===preferred);
  const req=coachRequest;
  if(!accOn()||accDevice()){
    visible('coachStart',onlineOn()&&!accDevice());
    if(accDevice())coachNote('Auf einem gekoppelten Gerät sind keine Trainerrechte verfügbar. Melde dich auf deinem eigenen Gerät per E-Mail an.');
    await showAssistantInvite(req);return;
  }
  const uid=ACC.uid;
  coachNote('Lade Teams …');
  try{
    const roles=await coachDocs(coachPath(uid));
    const teams=(await Promise.all(roles.map(async d=>{
      const team=await readTeam(docId(d));
      return team&&{...team,role:d.fields.role.stringValue,token:d.fields.token?.stringValue};
    }))).filter(Boolean).sort((a,b)=>a.name.localeCompare(b.name,'de'));
    if(req!==coachRequest)return;
    const t=teams.find(x=>x.code===(preferred||sess.get('coach_'+uid)))||teams[0];
    if(previous!==t?.code&&!preferred)resetHomeworkDraft();
    if(t){
      const base='teams/'+t.code;
      const [tasks,roster,invites]=await Promise.all([readTeamTasks(t),coachDocs(base+'/roster'),
        t.role==='head'?coachDocs(base+'/invites'):[]]);
      if(req!==coachRequest)return;
      t.tasks=tasks;
      t.players=roster.map(d=>({id:docId(d),name:d.fields.name.stringValue,best:d.fields.best.mapValue.fields||{},
        bestPlay:d.fields.bestPlay?.mapValue?.fields||{}}))
        .sort((a,b)=>a.name.localeCompare(b.name,'de'));
      t.invites=invites.map(d=>({token:docId(d),email:d.fields.email.stringValue,exp:+d.fields.exp.integerValue,uid:d.fields.uid.stringValue}));
      coaching=t;sess.set('coach_'+uid,t.code);
      for(const x of teams)$('coachTeams').add(new Option(x.name,x.code));
      $('coachTeams').value=t.code;
      $('tmBoard').replaceChildren(new Option('Privat · '+t.name,t.board),new Option('Öffentliche Einzel-Links · '+boardName(TEAMID),'public'));
      renderCoachTeam();setHomeworkMode();
    }else if(!pendingAssistant())showCreate();
    coachNote('');
    await showAssistantInvite(req);
  }catch(e){
    if(req!==coachRequest)return;
    if(previous)resetHomeworkDraft();
    coachNote('Teams nicht erreichbar. Prüfe die Verbindung und öffne den Trainerbereich erneut.');
  }
}
function renderCoachTeam(){
  const t=coaching,head=t.role==='head';
  for(const id of ['coachSwitch','coachDash','coachManage','tmBoard'])visible(id,true);
  for(const id of ['coachDelete','assistBox','dashAssistant'])visible(id,head);
  visible('assistLeave',!head);
  $('coachRole').textContent=(head?'Head Coach':'Assistant Coach')+' · '+t.players.length+' Spieler';
  $('coachCode').textContent=formatTeamCode(t.code);
  $('coachUrl').value=location.origin+location.pathname+'#beitritt='+t.code;
  $('coachTeamTitle').textContent=t.tasks.length?'Spieler einladen':'2 von 3 · Spieler einladen';
  visible('coachFirst',!t.tasks.length);
  $('dashHw').textContent=t.tasks.length?'Neue Homework erstellen':'Erste Homework erstellen';
  const task=t.tasks.find(x=>!x.due||x.due>=taskToday());
  const count=task?t.players.filter(p=>+p.best[task.id]?.integerValue>=taskGoal(task.r)).length:0;
  $('dashTitle').textContent=task?taskTitle(task):'Keine aktuelle Homework';
  $('dashText').textContent=task?[task.txt,task.due?'Bis '+taskDate(task.due):'',count+' von '+t.players.length+' erledigt'].filter(Boolean).join(' · '):
    'Wähle ein Thema und veröffentliche eine Aufgabe für dein Team.';
  visible('dashReport',!!task);visible('dashBar',!!task&&!!t.players.length);
  $('dashBar').max=t.players.length||1;$('dashBar').value=count;
  $('dashReport').onclick=()=>openReport(task.id);
  $('coachTaskCount').textContent='Homework verwalten ('+t.tasks.length+')';
  $('coachTasks').replaceChildren();
  if(!t.tasks.length)$('coachTasks').textContent='Noch keine Homework.';
  for(const x of t.tasks){
    const row=coachLine(['Nr. '+(t.tasks.length-t.tasks.indexOf(x)),taskTitle(x),x.txt,x.due?'bis '+taskDate(x.due):'',x.r+' Runden',LVN[x.l-1]].filter(Boolean).join(' · '));
    row.append(coachButton('Entfernen',()=>{
      if(!confirm('„'+taskTitle(x)+'“ für alle Spieler entfernen?'))return;
      coachAction(async()=>{
        await fsReq('DELETE','teams/'+t.code+'/tasks/'+x.id);
        if(t!==coaching)return;
        t.tasks=t.tasks.filter(a=>a!==x);renderCoachTeam();updatePublishButton();
        if(membership?.code===t.code)syncMembership();
      });
    },true));
    $('coachTasks').append(row);
  }
  renderStaff(t);
  if($('tmBoard').closest('.cpane').classList.contains('on'))renderTeam();
}
function renderRoster(t){
  const list=$('tmTask'),value=list.value;
  list.replaceChildren(new Option('Spielerliste',''));
  t.tasks.forEach((x,i)=>list.add(new Option([taskTitle(x),x.txt,x.due?taskDate(x.due):'','Nr. '+(t.tasks.length-i)].filter(Boolean).join(' · '),x.id)));
  const task=t.tasks.find(x=>x.id===value);
  if(task)list.value=value;
  $('tmHead').textContent=task?'Privat · Bestwert pro Spieler · Ziel '+taskGoal(task.r)+' von '+task.r:
    'Nur für das Trainerteam · '+t.players.length+' Spieler. Jedes beigetretene Profil zählt einzeln.';
  if(!t.players.length)$('tmList').textContent='Noch niemand beigetreten.';
  const names=new Set(),duplicates=new Set();
  for(const p of t.players){
    const key=p.name.toLowerCase();
    if(names.has(key))duplicates.add(key);
    names.add(key);
  }
  for(const p of t.players){
    const label=duplicates.has(p.name.toLowerCase())?p.name+' '+playerTag(p.id):p.name;
    const row=coachLine(label);
    if(task){
      const n=p.best[task.id]?.integerValue,done=+n>=taskGoal(task.r),result=document.createElement('small');
      const play=p.bestPlay[task.id]?.mapValue?.fields;
      const mode=play?.score&&+play.score.integerValue===+n?+play.mode?.integerValue:undefined;
      result.textContent=n==null?'Noch kein Ergebnis':(done?'✓ Erledigt':'In Arbeit')+' · '+n+'/'+task.r+' · '+Math.round(+n/task.r*100)+' % · '+modeLabel(mode);
      if(done)result.className='done';row.append(result);
    }else if(t.role==='head')row.append(coachButton('Entfernen',()=>{
      if(!confirm(label+' aus der Liste entfernen und alle Bestwerte löschen?'))return;
      coachAction(async()=>{
        await fsReq('DELETE','teams/'+t.code+'/roster/'+p.id);
        if(t!==coaching)return;
        t.players=t.players.filter(a=>a!==p);renderCoachTeam();
      });
    },true));
    $('tmList').append(row);
  }
}

// Auch eine bereits geöffnete Auswertung beim Zurückkehren neu autorisieren.
async function verifyCoachAccess(){
  const team=coaching;
  if(!team||!accOn()||document.hidden||$('coach').classList.contains('hidden'))return;
  try{
    const role=await fsReq('GET',coachPath(ACC.uid,team.code));
    if(role?.fields.role.stringValue===team.role&&role.fields.token?.stringValue===team.token)return;
  }catch(e){
    if(team!==coaching)return;
    coachTab('home');resetCoachTeam();
    coachNote('Zugriff nicht prüfbar. Prüfe die Verbindung und öffne den Trainerbereich erneut.');
    return;
  }
  if(team===coaching){coachTab('home');await loadCoachTeam();}
}
document.addEventListener('visibilitychange',verifyCoachAccess);
async function coachAction(action,out='coachNote'){
  if(coachBusy||!accOn()||accDevice()||ACC_BUSY)return;
  coachBusy=true;
  const acc=ACC;
  const ids=['coachAdd','coachDelete','coachTeams','coachNew','hwPublish','assistAdd','assistJoin','coachRefresh'];
  for(const id of ids)$(id).disabled=true;
  $(out).textContent='Wird gespeichert …';
  try{
    await action();
    if($(out).textContent==='Wird gespeichert …')$(out).textContent='';
  }catch(e){
    if(acc===ACC&&e.status===403)await verifyCoachAccess();
    if(acc===ACC)$(out).textContent='Speichern fehlgeschlagen. Prüfe Verbindung und Zugriffsrechte und öffne den Trainerbereich erneut.';
  }finally{
    coachBusy=false;
    for(const id of ids)$(id).disabled=false;
    updatePublishButton();
  }
}
function trainerLogin(){
  $('coachClose').click();coachLogin=true;openAcct('mail');
}
$('wCoach').onclick=()=>{$('welcome').classList.add('hidden');$('coachBtn').click();};
$('coachSignIn').onclick=$('coachLogin').onclick=trainerLogin;
$('coachThemes').onclick=()=>coachTab('th');
$('coachTry').onclick=()=>coachTab('hw');
$('coachRefresh').onclick=()=>loadCoachTeam();
$('coachTeams').onchange=()=>{coachTab('home');loadCoachTeam($('coachTeams').value);};
$('coachNew').onclick=showCreate;
$('coachCancel').onclick=()=>{visible('coachCreate',false);visible('coachDash',true);};
$('coachAdd').onclick=()=>{
  const name=taskText($('coachName').value).slice(0,24);
  if(!name){coachNote('Gib einen Teamnamen ein.');return;}
  coachAction(async()=>{
    const code=await createCoachTeam(name);
    await loadCoachTeam(code);
    if(coaching?.code===code)$('dashInvite').click();
  });
};
$('coachDelete').onclick=()=>{
  const t=coaching;
  if(t?.role!=='head'||!confirm('„'+t.name+'“ mit Aufgaben, Spielerliste, Bestwerten und Trainerzugängen dauerhaft löschen?'))return;
  coachAction(async()=>{
    await deleteCoachTeam(ACC.uid,t.code);
    coachTab('home');await loadCoachTeam();
  });
};
$('tmBoard').onchange=()=>{tmData=null;$('tmTask').replaceChildren();renderTeam();};
function openReport(task){
  $('tmBoard').value=coaching.board;
  $('coachPublished').open=$('coachTeam').open=$('assistBox').open=false;
  coachTab('tm');
  $('tmTask').value=task||'';renderTeam();
  if(task)$('tmTask').scrollIntoView({block:'start'});
}
$('dashTeam').onclick=()=>openReport();
$('dashInvite').onclick=()=>{openReport();$('coachTeam').open=true;};
$('dashAssistant').onclick=()=>{openReport();$('assistBox').open=true;$('assistEmail').focus();};
$('coachFirst').onclick=$('dashHw').onclick=()=>{
  coachNote('');
  HWS.params=null;coachTab('hw');
  if(!coaching.tasks.length)$('hwIntro').textContent='3 von 3 · Erste Homework für „'+coaching.name+'“';
};
async function copyCoachUrl(id){
  try{await navigator.clipboard.writeText($(id).value);coachNote('Einladungslink kopiert.');}
  catch(e){$(id).select();coachNote('Kopiere den markierten Link.');}
}
$('coachCopy').onclick=()=>copyCoachUrl('coachUrl');
$('assistCopy').onclick=()=>copyCoachUrl('assistUrl');
$('coachQR').onclick=async()=>{
  const team=coaching,cv=$('coachCanvas');
  try{
    await drawQR(cv,$('coachUrl').value);
    if(team!==coaching)return;
    visible('coachCanvas',true);cv.scrollIntoView({block:'nearest'});
  }catch(e){coachNote('QR-Code nicht verfügbar. Teile den Team-Code oder den Link.');}
};
function updatePublishButton(){
  const b=$('hwPublish');
  visible('hwPublish',!!coaching);
  const sent=coaching?.tasks.some(t=>t.id===HWS.id);
  b.disabled=coachBusy||!coaching||!!sent||$('hwCopy').disabled;
  b.textContent=sent?'✓ Im Team veröffentlicht':coaching?'Für „'+coaching.name+'“ veröffentlichen':'Veröffentlichen';
}
$('hwPublish').onclick=()=>{
  if(!coaching||!$('hwLink').value)return;
  const team=coaching,t=parseTask(new URL($('hwLink').value,location.href).searchParams,team.board);
  if(!t||t.due&&t.due<taskToday()){hwLink();return;}
  t.ts=Date.now();
  coachAction(async()=>{
    const fields={theme:fsS(t.theme),txt:fsS(t.txt),due:fsS(t.due),selection:fsS(t.selection?.join(',')||''),
      level:fsI(t.l),rounds:fsI(t.r),ts:fsI(t.ts)};
    await fsReq('PATCH','teams/'+team.code+'/tasks/'+t.id+'?currentDocument.exists=false',{fields});
    if(team!==coaching)return;
    team.tasks.unshift(t);
    renderCoachTeam();
    $('hwPublished').textContent='„'+taskTitle(t)+'“ · '+t.r+' Runden · '+LVN[t.l-1]+' · Erscheint beim nächsten Start im Team.';
    $('hwIntro').textContent='Für „'+team.name+'“ · Ergebnisse nur für das Trainerteam.';
    if(membership?.code===team.code)syncMembership();
  },'hwPublished');
};
hwChoices();
