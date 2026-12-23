// Rangliste, Trainer (Themen, Homework, Team), Spielerkarte, Menü und Bedienung, Willkommen, mehrere Spieler, Demo im Menü.
// Teil des Spiels: Alle Dateien in js/ sind normale Skripte (kein Build), Reihenfolge wie in index.html.

// ================= Rangliste =================
// Online-Rangliste (optional, z. B. für GitHub Pages): Firebase-Projekt in config.js eintragen, siehe README.
// Fehlt config.js oder bleibt projectId leer, wird nur auf diesem Gerät gespeichert.
const ONLINE=(()=>{const c=window.ONLINE_CONFIG||{};return{projectId:String(c.projectId||'').trim(),apiKey:String(c.apiKey||'').trim()};})();
const TEAMID=(()=>{const m=/[?&]team=([^&#]+)/.exec(location.search);let t='';try{t=m?decodeURIComponent(m[1]):'';}catch(e){}t=t.toLowerCase().replace(/[^a-z0-9_-]/g,'').slice(0,24);return t||'team';})();
const onlineOn=()=>!!(ONLINE.projectId&&ONLINE.apiKey);
const FS=(team)=>`https://firestore.googleapis.com/v1/projects/${encodeURIComponent(ONLINE.projectId)}/databases/(default)/documents/teams/${team}`;
const LVN=['Anfänger','Mittel','Profi'];
const INFO_HTML=`<h3>Was ist das?</h3>
<p>Der Basketball IQ Trainer ist ein Entscheidungstrainer für Kinder im Minibasketball und darüber (etwa 8 bis 14 Jahre). Geübt wird keine Technik, sondern das <b>Lesen der Verteidigung</b>: Zum Korb, passen, werfen, ohne Ball laufen oder richtig verteidigen.</p>
<h3>Lernziele</h3>
<p>Der DBB-Leitfaden Minibasketball nennt sieben taktische Grundfertigkeiten. Sechs davon übt das Spiel direkt, die siebte als Entscheidung:</p>
<ul><li><b>Lücke erkennen</b>: Raum und Helfer lesen. Kommt keine Hilfe, ist der Weg zum Korb frei, oder ein Mitspieler steht in der Lücke zwischen zwei Verteidigern (Lücke für einen Pass).</li>
<li><b>Gegenspieler umspielen</b>: den eigenen Verteidiger lesen. Steht er neben dir statt vor dir oder kommt mit Schwung angerannt, ziehst du an ihm vorbei.</li>
<li><b>Überzahl nutzen, In den Lauf passen, Zusammenspiel, Anbieten und Orientieren</b>: wie im Leitfaden.</li>
<li><b>Ins Ziel treffen</b> heißt im Spiel <b>Guter Wurf</b>. Treffen übt man in der Halle, hier geht es um die Wurfauswahl: „Wofür spielen wir? Korbnahe Abschlüsse, freie Dreier, Freiwürfe“ (DBB-Spielkonzeption). Wer wirft, obwohl ein Korbleger oder ein Pass besser war, bekommt dort einen Fehlversuch.</li>
<li><b>Mann-Mann-Verteidigung</b>: im Minibasketball Pflicht (Miniregeln). Am Ball, ein Pass weg, zwei Pässe weg, Aushelfen, Close-out (zurück zum Gegenspieler), beim Pass mitgehen, zurück in die Abwehr, Unterzahl 1 gegen 2 und 2 gegen 3.</li></ul>
<h3>Woran sich das Spiel hält</h3>
<ul><li><b>Spielform in der App</b>: Die Altersklasse im Spielerprofil bestimmt die Spielform. U10 spielt 4 gegen 4, U12 und U13/U14 spielen 5 gegen 5. Das gilt auch bei Homework.</li>
<li><b>Miniregeln 2024</b>: Keine Blöcke, keine Übergaben aus der Hand, Doppeln verboten. Deshalb gibt es im Spiel keine Screens, und bei „Ball am Brett“ hilft ein zweiter Verteidiger erst aus, wenn der Center zum Korb zieht.</li>
<li><b>Lernen durch Ausprobieren</b>: Der Leitfaden empfiehlt, den Kindern keine fertige Lösung vorzugeben, sondern Fragen zu stellen. Nach einer falschen Entscheidung fragt das Spiel deshalb zuerst, z. B. „Wer hat ausgeholfen?“, und erklärt erst danach.</li>
<li><b>Prinzipien der Nachwuchs-Nationalteams</b> (DBB-Spielkonzeption): schnelle Entscheidung Wurf, Drive oder Pass, Extra-Pass, „1 can’t guard 2“, Attackieren und Platz machen (Pass und raus), Rim Run im Schnellangriff, Offensiv-Rebound (von der anderen Seite zum Korb, von oben zurück), nach Ballverlust zurück: erst den Korb sichern, dann den Ball.</li>
<li><b>FIBA Coaching Manual Mini-Basketball</b>: spielnah lernen und Fragen stellen statt vorsagen („game-based teaching“). Aus dem 3 gegen 3 und 4 gegen 4: Backdoor-Cut, Pass und geh, Flash-Cut, Seite wechseln, Platz lassen statt zum Ball laufen, Schnellangriff mit Pass nach vorne. In der Verteidigung: ein Pass weg, zwei Pässe weg, bei jedem Pass mitgehen („jump to the ball“), im Umschalten erst Korb, dann Ball.</li>
<li><b>Mann-Mann-Kriterien</b> (DBB, U14/U16): am Ball höchstens 1,5 m Abstand zwischen Gegenspieler und Korb, einen Passweg weg höchstens 1,5 m absinken, Helfen nach einem Durchbruch und sofort zurück zum eigenen Gegenspieler. Für Minis gelten die Miniregeln, die Kriterien dienen hier als Orientierung. Aushelfen ist erlaubt, Doppeln nicht.</li></ul>
<h3>So nutzt ihr es im Verein</h3>
<ul><li>In der <b>Übersicht</b> könnt ihr ein Team anlegen, Spieler einladen oder ein Trainingsthema direkt spielen.</li>
<li>Unter <b>Homework</b> wählt ihr Thema, Situationen und Frist. Veröffentlicht die Aufgabe im Team oder teilt einen Einzel-Link. Für das Häkchen braucht ihr 4 von 5 oder 7 von 10 richtigen Entscheidungen.</li>
<li>Im Tab <b>Team</b> sieht das Trainerteam die Spielerliste und die Bestwerte der Teamaufgaben. Die separate Rangliste für Einzel-Links ist öffentlich.</li></ul>
<h3>Quellen</h3>
<ul><li><a href="https://basketball-bund.de/wp-content/uploads/sites/2/2024/07/DBB_Jugend_Miniregeln_2024.pdf" target="_blank" rel="noopener">DBB: Spielregeln Minibasketball (2024)</a></li>
<li><a href="https://basketball-bund.de/wp-content/uploads/sites/2/2022/07/DBB_Jugend_Minileitfaden.pdf" target="_blank" rel="noopener">DBB: Leitfaden Minibasketball, Maaßmann &amp; Mayer (4. Auflage 2022)</a></li>
<li><a href="https://basketball-bund.de/wp-content/uploads/sites/2/2022/12/SPIELKONZEPTION-ZUR-ENTWICKLUNG-VON-NATIONALSPIELERN-NATIONALSPIELERIN....pdf" target="_blank" rel="noopener">DBB: Spielkonzeption zur Entwicklung von Nationalspieler:innen (2022)</a></li>
<li><a href="https://www.basketball-bund.de/wp-content/uploads/sites/2/2021/08/MMV-Kriterien.pdf" target="_blank" rel="noopener">DBB: Kriterien Mann-Mann-Verteidigung U14/U16</a></li>
<li><a href="https://assets.fiba.basketball/image/upload/documents-corporate-wabc-coaching-manual-mini-basketball-eng.pdf" target="_blank" rel="noopener">FIBA/WABC: Coaching Manual Mini-Basketball</a></li>
<li><a href="https://basketball-bund.de/wp-content/uploads/sites/2/2021/10/1.10-Leitfaden-fuer-das-Training-mit-Kindern-und-Jugendlichen.pdf" target="_blank" rel="noopener">DBB: Leitfaden für das Training mit Kindern und Jugendlichen (2016)</a></li></ul>
<p><small>Inoffizielles Lernspiel, nicht vom DBB oder der FIBA herausgegeben. Inhalte sind an die genannten Unterlagen angelehnt und stark vereinfacht. Regeln können je Landesverband und Wettbewerb abweichen. Das Profil wird auf dem Gerät gespeichert. Wer es geräteübergreifend sichern möchte, kann freiwillig ein Konto mit der E-Mail-Adresse der Eltern anlegen (oben rechts unter Profil, ohne Passwort). Weitere Geräte, z. B. das Tablet der Kinder, werden danach per QR-Code verbunden. Teamaufgaben erscheinen nie in der öffentlichen Rangliste. Bei anderen Spielen erscheint dort, wer einen Vornamen oder Spitznamen einträgt; mit Konto geschieht das automatisch unter dem Spitznamen, die E-Mail-Adresse erscheint nie.</small></p>
<p><small>Geräusche (Ball, Schuhe, Korb, Publikum und Tape-Stop) und gesprochene Ansagen erstellt mit <a href="https://elevenlabs.io/" target="_blank" rel="noopener">ElevenLabs</a>.</small></p>
<p class="legal"><a href="impressum.html" target="_blank" rel="noopener">Impressum</a> · <a href="datenschutz.html" target="_blank" rel="noopener">Datenschutz</a> · <a href="lizenzen.html" target="_blank" rel="noopener">Lizenzen</a></p>`;
function cleanName(n){return String(n||'').replace(/[<>"'`\\{}]/g,'').replace(/\s+/g,' ').trim().slice(0,14);}
function jget(k){
  try{const rows=JSON.parse(store.get(k)||'[]');return Array.isArray(rows)?rows:[];}
  catch(e){return [];}
}
function localBoard(team=TEAMID){return jget('pgt_board_'+team);}
function saveLocal(e,team){
  const b=localBoard(team);
  b.push(e);b.sort((a,c)=>c.score-a.score);
  store.set('pgt_board_'+team,JSON.stringify(b.slice(0,400)));
  // Pro Aufgabe bleibt der beste Versuch je Name unabhängig von den Ranglistenpunkten erhalten.
  if(e.task){
    const key='pgt_results_'+team+':'+e.task,rows=jget(key);
    const i=rows.findIndex(x=>x.name.toLowerCase()===e.name.toLowerCase());
    if(i<0)rows.push(e);
    else if(e.correct/e.rounds>rows[i].correct/rows[i].rounds)rows[i]=e;
    store.set(key,JSON.stringify(rows));
  }
}
async function postOnline(e,team){
  const I=v=>({integerValue:String(v|0)}),S=v=>({stringValue:String(v)});
  const fields={name:S(e.name),score:I(e.score),correct:I(e.correct),rounds:I(e.rounds),pos:S(e.pos),mode:I(e.mode),level:I(e.level),learn:{booleanValue:!!e.learn},ts:I(Math.floor(e.ts/1000))};
  if(e.task)fields.task=S(e.task);
  if(e.lz)fields.lz=S(String(e.lz).slice(0,160));
  // Mit Konto (js/account.js): Eintrag gehört dem Konto (uid), damit er beim Löschen des Kontos mit verschwindet
  const tok=e.uid&&accOn()&&ACC.uid===e.uid?await accToken().catch(()=>null):null;if(tok)fields.uid=S(e.uid);
  if(e.task&&e.uid&&!tok)throw new Error('Konto offline');
  const post=f=>fetch(`${FS(team)}/scores?key=${encodeURIComponent(ONLINE.apiKey)}`,{method:'POST',headers:Object.assign({'Content-Type':'application/json'},f.uid?{Authorization:'Bearer '+tok}:{}),body:JSON.stringify({fields:f})});
  const no=r=>r.status===400||r.status===403;
  let r=await post(fields);
  if(no(r)&&!e.task&&fields.uid){delete fields.uid;r=await post(fields);} // ältere Firestore-Regeln ohne Konto
  if(no(r)&&!e.task&&fields.lz){delete fields.lz;r=await post(fields);} // ältere Firestore-Regeln ohne Lernziele
  if(!r.ok){const er=new Error('HTTP '+r.status);er.rejected=no(r);throw er;}
  if(fields.uid)accTeam(team);}
const flushing=new Map();
function flushPending(team=TEAMID){
  if(flushing.has(team))return flushing.get(team);
  const key='pgt_pending_'+team,p=jget(key);
  if(!p.length)return Promise.resolve();
  const run=async()=>{
    const rest=[];
    for(const e of p){
      try{await postOnline(e,team);}catch(err){if(!err.rejected||e.task)rest.push(e);}
    }
    store.set(key,JSON.stringify(rest.concat(jget(key).slice(p.length))));
    if(rest.length)throw new Error('offline');
  };
  flushing.set(team,run().finally(()=>flushing.delete(team)));
  return flushing.get(team);
}
async function fetchOnline(team=TEAMID,task=null){
  const query={from:[{collectionId:'scores'}]};
  if(task)query.where={fieldFilter:{field:{fieldPath:'task'},op:'EQUAL',value:{stringValue:task}}};
  else Object.assign(query,{orderBy:[{field:{fieldPath:'score'},direction:'DESCENDING'}],limit:500});
  const body={structuredQuery:query};
  const r=await fetch(`${FS(team)}:runQuery?key=${encodeURIComponent(ONLINE.apiKey)}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  if(!r.ok)throw new Error('HTTP '+r.status);
  const j=await r.json(),val=x=>!x?undefined:x.stringValue!==undefined?x.stringValue:x.integerValue!==undefined?+x.integerValue:x.booleanValue;
  return j.filter(d=>d.document).map(d=>{const f=d.document.fields||{},o={};['name','score','correct','rounds','pos','mode','level','learn','ts','lz','task'].forEach(k=>o[k]=val(f[k]));o.ts*=1000;return o;});}
async function loadBoard(team=TEAMID,task=null){
  if(onlineOn()){
    try{
      await flushPending(team).catch(()=>{});
      return {list:await fetchOnline(team,task),online:true};
    }catch(e){}
  }
  return {list:task?jget('pgt_results_'+team+':'+task):localBoard(team),online:false,err:onlineOn()};
}
function topList(list,f){const best=Object.create(null);
  list.filter(e=>e&&e.name&&e.pos===f.pos&&+e.mode===f.mode&&+e.level===f.level).forEach(e=>{const k=e.name.toLowerCase();if(!best[k]||e.score>best[k].score)best[k]=e;});
  return Object.values(best).sort((a,b)=>b.score-a.score||a.ts-b.ts).slice(0,10);}
function renderList(el,rows,me,st){el.innerHTML='';
  const s=document.createElement('div');s.className='lb-st';s.innerHTML=svgI(st[0]);s.append(st[1]);el.appendChild(s);
  if(!rows.length){const d=document.createElement('div');d.className='lb-st';d.textContent='Noch keine Einträge. Sei die oder der Erste!';el.appendChild(d);return;}
  rows.forEach((e,i)=>{const d=document.createElement('div');d.className='lb-row'+(me&&e.name.toLowerCase()===me.toLowerCase()?' me':'');
    const rk=document.createElement('div');rk.className='rk'+(i<3?' r'+(i+1):'');rk.textContent=String(i+1);
    const nm=document.createElement('div');nm.textContent=e.name;const sm=document.createElement('small');sm.textContent=`${e.correct}/${e.rounds} richtig`+(e.learn?' · Lernmodus':'');nm.appendChild(sm);
    const sc=document.createElement('div');sc.className='sc';sc.textContent=e.score;d.append(rk,nm,sc);el.appendChild(d);});}
async function showBoardIn(el,f,me,data,team=TEAMID){
  const head=`${POS[f.pos].short} · ${f.mode===5?'5:5':'4:4'} · ${LVN[f.level-1]}`;
  if(!data){el.innerHTML='<div class="lb-st">Rangliste wird geladen …</div>';data=await loadBoard(team);}
  const st=[data.online?'globe':'device',(data.online?boardTitle(team):data.err?'Offline: nur dieses Gerät':'Auf diesem Gerät')+' · '+head];
  renderList(el,topList(data.list,f),me,st);return data;}
async function saveScore(){
  if(G.saved||G.task?.feed)return;const name=cleanName($('nameIn').value);
  if(!name){$('nameIn').focus();$('nameIn').placeholder='Bitte Namen eingeben';return;}
  G.saved=true;store.set('pgt_name',name);$('saveBtn').disabled=true;$('saveBtn').textContent='…';
  const lzc={};G.results.forEach(r=>lzKeys(r).forEach(k=>{const a=lzc[k]||(lzc[k]=[0,0]);a[1]++;if(r.ok)a[0]++;}));
  const e={name,score:G.score,correct:G.results.filter(r=>r.ok).length,rounds:G.results.length,pos:G.pos,mode:G.mode,level:G.level,learn:G.noLimit,ts:Date.now(),lz:Object.entries(lzc).map(([k,a])=>`${k}:${a[0]}/${a[1]}`).join(',')};
  if(accOn())e.uid=ACC.uid;
  const team=G.task?.team||TEAMID;
  if(G.task&&G.task.r===e.rounds)e.task=G.task.id;
  saveLocal(e,team);
  let pending=false;
  if(onlineOn()){
    try{await postOnline(e,team);}
    catch(err){
      pending=true;
      if(!err.rejected||e.task){
        const key='pgt_pending_'+team,p=jget(key);p.push(e);store.set(key,JSON.stringify(p));
      }
    }
  }
  $('saveBtn').innerHTML=svgI('check')+(pending?'Nur lokal':e.uid?'Eingetragen':'Gespeichert');$('nameIn').readOnly=true;
  if(pending&&e.task)$('nameHint').firstChild.textContent='Noch nicht im Team angekommen. Wir versuchen es später erneut. ';
  showBoardIn($('sBoard'),e,name,null,team);}
$('saveBtn').onclick=saveScore;
const NHINT=$('nameHint').firstChild.textContent;
if(!onlineOn())$('nameHint').firstChild.textContent='Dein Name wird nur auf diesem Gerät gespeichert. ';
// Mit Konto: nach jedem Spiel automatisch unter dem Spitznamen eintragen (Einwilligung bei der Anmeldung)
function autoScore(){
  if(G.task?.feed){privateScore(G.task);return true;}
  $('scoreTitle').textContent='Rangliste';
  if(!onlineOn())return;
  const on=accOn();
  $('nameHint').firstChild.textContent=on?'Mit deinem Konto wirst du automatisch mit deinem Spitznamen eingetragen. ':NHINT;
  if(G.task)$('nameHint').firstChild.textContent=on&&store.get('pgt_name')?
    'Dein Ergebnis wird automatisch in die öffentliche Rangliste eingetragen. ':
    'Tippe mit deinem Spitznamen auf „Eintragen“, um dein Ergebnis öffentlich zu teilen. ';
  if(on&&store.get('pgt_name')){saveScore();return true;}return false;}
$('nameIn').addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter'){e.preventDefault();saveScore();$('nameIn').blur();}});
// Ranglisten-Fenster
const bF={pos:'pg',mode:4,level:1};let bData=null;
function bChips(id,items,key){const el=$(id);el.innerHTML='';items.forEach(([v,l])=>{const b=document.createElement('button');b.className='chip'+(bF[key]===v?' sel':'');b.innerHTML=l;
  b.onclick=()=>{bF[key]=v;bRender();};el.appendChild(b);});}
function bRender(){bChips('bPos',Object.keys(POS).map(k=>[k,posBadge(k)+POS[k].short]),'pos');bChips('bMode',[[4,'4 gegen 4'],[5,'5 gegen 5']],'mode');bChips('bLvl',[[1,'<i class="dot l1"></i>Anfänger'],[2,'<i class="dot l2"></i>Mittel'],[3,'<i class="dot l3"></i>Profi']],'level');
  showBoardIn($('bList'),bF,store.get('pgt_name'),bData).then(d=>bData=d);}
$('boardBtn').onclick=()=>{Object.assign(bF,{pos:G.pos,mode:G.mode,level:G.level});bData=null;$('board').classList.remove('hidden');bRender();};
$('boardClose').onclick=$('boardX').onclick=()=>$('board').classList.add('hidden');

// ================= Trainer: Themen, Homework, Team =================
function startTheme(id,task=null){
  const t=THEMES.find(x=>x.id===id);
  if(!t||waitingForVenue)return;
  const level=task?.l||G.level;
  const keys=playable(task?.selection||themePlays(id),G.mode,level);
  if(!keys.length)return;
  G.theme=id;G.task=task;G.plays=keys;
  const ps=new Set(keys.map(k=>PLAYS[k.split(':')[0]].pos));
  G.pos=ps.size===1?[...ps][0]:'mix';
  G.rounds=task?.r||10;G.level=level;markSel('lvl','l',level);
  $('coach').classList.add('hidden');newGame();showBanner(t.n,task?'Homework':'Trainingsthema');
}
function coachTab(t){document.querySelectorAll('#coachTabs .lvb').forEach(x=>x.classList.toggle('sel',x.dataset.t===t));document.querySelectorAll('.cpane').forEach(p=>p.classList.toggle('on',p.dataset.t===t));
  const pane=document.querySelector('#coach .cpane.on');
  if(pane)pane.scrollTop=0;
  if(t==='tm')renderTeam();if(t==='hw')hwLink();}
function renderThemes(){const el=$('thList');el.innerHTML='';THEMES.forEach(t=>{const b=document.createElement('button');b.className='thm';
  b.innerHTML=`<span class="ic">${svgI(t.i)}</span><div><b></b><small></small></div><span class="go">Spielen</span>`;b.querySelector('b').textContent=t.n;
  b.querySelector('small').textContent=t.d+' · '+playable(themePlays(t.id),G.mode,G.level).map(playLabel).join(', ');b.onclick=()=>startTheme(t.id);el.appendChild(b);});
}
let tmData=null,tmSel='all',teamRequest=0;
async function renderTeam(){
  const req=++teamRequest;
  $('tmHead').textContent='Lade Ergebnisse …';
  $('tmList').replaceChildren();$('tmLz').replaceChildren();
  const team=TEAMID;
  if(coaching&&$('tmBoard').value===coaching.board){renderRoster(coaching);return;}
  const d=tmData||await loadBoard(team);
  if(req!==teamRequest)return;
  tmData=d;
  const task=teamOptions(d.list,team);
  if(task){
    const attempts=await loadBoard(team,task);
    if(req===teamRequest)renderAttempts(d,attempts,task,team);
    return;
  }
  $('tmHead').textContent=(d.online?boardTitle(team):'Nur dieses Gerät')+' · Gezählt werden Spiele, die mit Namen eingetragen wurden.';
  const ch=$('tmLz');ch.innerHTML='';[['all','Alle'],...Object.keys(LZ).map(k=>[k,LZ[k].s])].forEach(([k,l])=>{const b=document.createElement('button');b.className='chip'+(tmSel===k?' sel':'');b.textContent=l;b.onclick=()=>{tmSel=k;renderTeam();};ch.appendChild(b);});
  const by=Object.create(null);d.list.forEach(e=>{if(!e||!e.name)return;const k=e.name.toLowerCase(),o=by[k]||(by[k]={name:e.name,games:0,ok:0,n:0,lz:{}});o.games++;o.ok+=+e.correct||0;o.n+=+e.rounds||0;
    String(e.lz||'').split(',').forEach(t=>{const m=/^(\w+):(\d+)\/(\d+)$/.exec(t);if(m&&LZ[m[1]]){const a=o.lz[m[1]]||(o.lz[m[1]]=[0,0]);a[0]+=+m[2];a[1]+=+m[3];}});});
  const rows=Object.values(by).map(o=>{const a=tmSel==='all'?[o.ok,o.n]:(o.lz[tmSel]||[0,0]);return{o,a,q:a[1]?a[0]/a[1]:-1};}).sort((x,y)=>y.q-x.q||y.a[1]-x.a[1]);
  const el=$('tmList');el.innerHTML='';if(!rows.length){el.innerHTML='<div class="lb-st">Noch keine Einträge.</div>';return;}
  rows.forEach(({o,a,q})=>{const d=document.createElement('div');d.className='kid'+(a[1]?'':' none');const pc=Math.round(Math.max(0,q)*100),col=q>=.8?'#2ecc71':q>=.5?'#ffc83d':'#9fc3ff';
    d.innerHTML=`<span></span><small>${a[1]?pc+' % · '+a[0]+'/'+a[1]:'noch nicht geübt'}</small><i><em style="width:${pc}%;background:${col}"></em></i>`;d.querySelector('span').textContent=o.name+' ('+o.games+' Spiele)';el.appendChild(d);});}
$('coachBtn').onclick=()=>{tmData=null;loadCoachTeam();renderThemes();$('infoPane').innerHTML=INFO_HTML;$('coach').classList.remove('hidden');coachTab('home');};
$('coachClose').onclick=$('coachX').onclick=()=>$('coach').classList.add('hidden');
document.querySelectorAll('#coachTabs .lvb').forEach(b=>b.onclick=()=>coachTab(b.dataset.t));

// ================= Spielerkarte =================
const CARD={r:null,on:false};
function cardInit(){if(CARD.r)return true;if(CARD.fail)return false;
  try{const c=document.createElement('canvas'),r=new T3.WebGLRenderer({canvas:c,antialias:true,alpha:true});
    r.setPixelRatio(Math.min(2,devicePixelRatio||1));r.outputEncoding=T3.sRGBEncoding;r.toneMapping=NEU?T3.NoToneMapping:T3.ACESFilmicToneMapping;r.toneMappingExposure=1.15;
    const sc=new T3.Scene();sc.add(new T3.HemisphereLight(0xe6eeff,0x4a3520,.95));
    const k=new T3.DirectionalLight(0xfff2dd,1.5);k.position.set(1.6,3,3.2);sc.add(k);const rl=new T3.DirectionalLight(0x9cc0ff,1.3);rl.position.set(-2.2,2.2,-2.6);sc.add(rl);if(NEU){k.color.setHex(0xffffff);k.intensity=1;k.position.set(-2.4,2.6,2.2);rl.visible=false;}
    const cm=new T3.PerspectiveCamera(24,1,.1,30),b=new T3.Mesh(ballMesh.geometry,ballMesh.material);
    Object.assign(CARD,{r,scene:sc,cam:cm,ball:b});return true;}catch(e){CARD.fail=true;return false;}}
function cardRig(){if(!cardInit())return;if(CARD.rig){CARD.scene.remove(CARD.rig.root);CARD.rig.skeleton?.dispose();}const rg=(GLB.ok?makeGLBRig:makeRig)('home',PROFILE.num,{...myLook(),card:true});CARD.rig=rg;CARD.scene.add(rg.root);
  // ball.glb ist eine Einheitskugel und wird über scale auf BALL_RADIUS gebracht; Geometrie, Material und Größe jedes Mal übernehmen
  CARD.ball.geometry=ballMesh.geometry;CARD.ball.material=ballMesh.material;CARD.ball.scale.copy(ballMesh.scale);
  CARD.ball.position.set(0,rg.glb?1.03*NEU_BIG:1.19,rg.glb?.30*NEU_BIG:.34);rg.root.add(CARD.ball);if(rg.glb){rg.A.idle.setEffectiveWeight(1);return;}
  rg.torso.rotation.x=.03;rg.hips.position.y=.94;
  for(let i=0;i<2;i++){const sg=i?1:-1;rg.sh[i].rotation.x=-.2;rg.sh[i].rotation.z=-sg*.3;rg.el[i].rotation.x=-1.35;rg.hip[i].rotation.z=sg*.07;rg.hip[i].rotation.x=-.05;rg.kn[i].rotation.x=.1;}
  CARD.ball.position.set(0,1.19,.34);rg.root.add(CARD.ball);}
function cardMount(host){CARD.host=host;if(!cardInit()){host.innerHTML='';return;}host.appendChild(CARD.r.domElement);cardSize();}
function cardSize(){const h=CARD.host;if(!h||!CARD.r)return;const w=Math.max(60,h.clientWidth),hh=Math.max(80,h.clientHeight);CARD.r.setSize(w,hh,false);
  const c=CARD.cam,t=Math.tan(c.fov*Math.PI/360);c.aspect=w/hh;const glb=CARD.rig?.glb,B=glb?NEU_BIG:1,d=Math.max((glb?(NEU?.97:.91)*B:1.12)/t,(glb?.53*B:.62)/(t*c.aspect)),y=glb?(NEU?.87:.82)*B:1.0;c.position.set(0,y+.02,d);c.lookAt(0,y,0);c.updateProjectionMatrix();}
function cardFrame(){if(!CARD.on||!CARD.r||!CARD.rig)return;const rg=CARD.rig,ry=Math.sin(clock*.8)*.6;rg.root.rotation.y=ry;
  if(rg.glb){rg.A.idle.time=clock%rg.A.idle.getClip().duration;rg.mx.update(0);rg.root.updateMatrixWorld(true);const b=CARD.ball.getWorldPosition(new T3.Vector3());
    for(const ar of rg.arms){const lat=new T3.Vector3(Math.cos(ry),0,-Math.sin(ry)).multiplyScalar(ar.s);ik2(ar,b.clone().addScaledVector(lat,NEU?.19:.16),b.clone().addScaledVector(lat,.7).add(new T3.Vector3(0,-.6,0)),1);}if(NEU)cardFace(rg,CARD.cam);}
  else rg.torso.rotation.x=.03+Math.sin(clock*2.2)*.015;
  CARD.r.render(CARD.scene,CARD.cam);}
function renderCard(){const P=PROFILE,R=ratings(),L=lvlOf(P.xp),tier=TIERS[L.i];
  $('tcard').className='tcard '+tier;$('tcOvr').textContent=R.ovr;$('tcPos').textContent=POS[G.pos].short.toUpperCase();$('tcTier').textContent=TIERN[tier];
  $('tcNum').textContent=P.num;$('tcName').textContent=(store.get('pgt_name')||'Dein Name').toUpperCase();
  $('tcStats').innerHTML=R.it.map(([k,v])=>`<div><b>${v}</b><span>${k}</span></div>`).join('');
  $('tcLv').textContent=L.name;$('tcXp').style.width=(L.f*100)+'%';$('tcXpT').textContent=L.b?`${P.xp} / ${L.b} XP`:`${P.xp} XP`;
  const got=BADGES.filter(b=>P.badges[b.id]).sort((a,b)=>P.badges[b.id]-P.badges[a.id]);$('tcBadges').innerHTML=got.slice(0,4).map(b=>medal(b,true)).join('');

  $('lzList').innerHTML=lzRows(P.lz);
  // Seitenleiste neben der Karte (nur Handy quer): Level, nächstes Abzeichen, Zahlen
  const ng=nextGoal(),pct=P.rounds?Math.round(P.correct/P.rounds*100):0;
  $('pcSide').innerHTML=`<div class="psb"><small>Level</small><b>${L.name}</b><i class="pxp"><em style="width:${Math.round(L.f*100)}%"></em></i><span>${L.b?`noch ${L.b-P.xp} XP bis ${LEVELS[L.i+1][1]}`:`${P.xp} XP`}</span></div>`
    +(ng?`<button class="psb psg" id="pcsGoal">${medal(ng.b,false)}<div><small>Nächstes Abzeichen</small><b>${ng.b.n}</b><span><em class="pd">${ng.b.d} </em>${ng.pr?`${ng.pr.c} von ${ng.pr.g}`:''}</span>${bpBar(ng.pr)}</div></button>`:'')
    +`<div class="psv">${R.it.map(([k,v])=>`<div><b>${v}</b><span>${k}</span></div>`).join('')}</div>`
    +`<div class="psn"><div><b>${P.games}</b><span>Spiele</span></div><div><b>${pct} %</b><span>richtig</span></div><div><b>${got.length}/${BADGES.length}</b><span>Abzeichen</span></div></div>`;
  if(ng)$('pcsGoal').onclick=()=>{pcTab('badges');const c=$('bGrid').querySelector(`.bcell[data-i="${BADGES.indexOf(ng.b)}"]`);if(c)c.click();};
  $('bGrid').innerHTML=BADGES.map((b,i)=>{const on=!!P.badges[b.id];return`<button class="bcell${on?' on':''}" data-i="${i}">${medal(b,on)}<span>${b.n}</span>${on?'':bpBar(bProg(b))}</button>`;}).join('');
  $('bGrid').querySelectorAll('.bcell').forEach(c=>c.onclick=()=>{const b=BADGES[+c.dataset.i],on=!!P.badges[b.id];$('bGrid').querySelectorAll('.bcell').forEach(x=>x.classList.toggle('sel',x===c));
    const pr=on?null:bProg(b);$('bDesc').innerHTML=medal(b,on)+`<div><b>${b.n}</b><br>${b.d}${on?' <span style="color:#7ff0ad">Geschafft!</span>':pr?` <span style="color:#8fa0c6">${pr.c} von ${pr.g}</span>${bpBar(pr)}`:' <span style="color:#8fa0c6">(noch offen)</span>'}</div>`;});
  $('bDesc').innerHTML=`<div><b>${got.length} von ${BADGES.length}</b> gesammelt. Tippe auf ein Abzeichen, um zu sehen, wie du es bekommst.</div>`;
  $('cardNum').textContent=P.num;$('numV').textContent=P.num;$('pName').value=store.get('pgt_name')||'';
  const sw=(id,cols,key)=>{const el=$(id);el.innerHTML='';cols.forEach((c,i)=>{const b=document.createElement('button');b.style.background='#'+c.toString(16).padStart(6,'0');b.className=P[key]===i?'sel':'';b.setAttribute('aria-label',key+' '+(i+1));
    b.onclick=()=>{P[key]=i;saveProf();renderCard();cardRig();};el.appendChild(b);});};
  sw('swSkin',SKINC,'skin');sw('swHair',HAIRC,'hairC');markSel('pG','v',PROFILE.g||'m');
  const hs=$('hairSel');hs.innerHTML='';HAIRS.forEach((n,i)=>{const b=document.createElement('button');b.className='chip'+(P.hair===i?' sel':'');b.textContent=n;b.onclick=()=>{P.hair=i;saveProf();renderCard();cardRig();};hs.appendChild(b);});}
function pcTab(t){document.querySelectorAll('#pcTabs .lvb').forEach(x=>x.classList.toggle('sel',x.dataset.t===t));document.querySelectorAll('.pcp').forEach(p=>p.classList.toggle('on',p.dataset.t===t));
  if(t==='card')cardMount($('tcAv'));else if(t==='edit')cardMount($('pvHost'));}
function openCard(t){renderCard();cardRig();$('pcard').classList.remove('hidden');CARD.on=true;pcTab(t||'card');requestAnimationFrame(cardSize);}
function closeCard(){$('pcard').classList.add('hidden');CARD.on=false;renderStrip();}
// Menü: Spielerkarten-Leiste mit Level, XP und Abzeichen
function renderStrip(){regSync();const P=PROFILE,L=lvlOf(P.xp),nm=store.get('pgt_name'),got=BADGES.filter(b=>P.badges[b.id]).length;
  $('cardBtn').className='pstrip '+TIERS[L.i];$('cardNum').textContent=P.num;
  const n=$('psName');n.textContent=nm||'Dein Name';n.classList.toggle('empty',!nm);
  $('psLv').textContent=L.b?`${L.name} · noch ${L.b-P.xp} XP bis ${LEVELS[L.i+1][1]}`:`${L.name} · ${P.xp} XP`;
  requestAnimationFrame(()=>$('psBar').style.width=(L.f*100)+'%');
  const top=BADGES.filter(b=>P.badges[b.id]).sort((a,b)=>P.badges[b.id]-P.badges[a.id])[0];
  $('psBd').innerHTML=(top?medal(top,true):medal(BADGES[0],false))+`<span>${got}/${BADGES.length}</span>`;}
$('cardBtn').onclick=()=>openCard();$('pcClose').onclick=$('pcX').onclick=closeCard;
document.querySelectorAll('#pcTabs .lvb').forEach(b=>b.onclick=()=>pcTab(b.dataset.t));
$('numM').onclick=()=>{PROFILE.num=(PROFILE.num+99)%100;saveProf();renderCard();cardRig();};
document.querySelectorAll('#pG .lvb').forEach(b=>b.onclick=()=>{PROFILE.g=b.dataset.v;saveProf();setGirl(PROFILE.g==='w');renderCard();cardRig();if(G.phase==='menu')demo();});
$('numP').onclick=()=>{PROFILE.num=(PROFILE.num+1)%100;saveProf();renderCard();cardRig();};
$('pName').addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter')$('pName').blur();});
$('pName').addEventListener('change',()=>{const n=cleanName($('pName').value);if(n){store.set('pgt_name',n);saveProf();}renderCard();});
$('cardNum').textContent=PROFILE.num;
function showUnlock(res){const nb=res.neu;
  $('ulT').textContent=nb.length>1?'Neue Abzeichen!':nb.length?'Neues Abzeichen!':'Level up!';
  $('ulList').innerHTML=nb.map((b,i)=>`<div class="ul-it" style="animation-delay:${.15+i*.15}s">${medal(b,true,true)}<b>${b.n}</b><small>${b.d}</small></div>`).join('')+
    (!nb.length&&res.up?`<div class="ul-it">${svgI('star','fill')}</div>`:'');
  $('ulXp').innerHTML=`<b>+${res.xp} XP</b>`+(res.up?` · Neues Level: <b>${res.up}</b>`:'');
  $('unlock').classList.remove('hidden');sfx.good();confetti(50);}
$('ulOk').onclick=()=>$('unlock').classList.add('hidden');
$('ulCard').onclick=()=>{$('unlock').classList.add('hidden');openCard('badges');};

// ================= UI =================
const tagsEl=$('tags');let bubbles=[];
const defenseArrowMaterial=new T3.MeshStandardMaterial({color:0x6953c4,roughness:.43,metalness:.06});
const driveArrowMaterial=new T3.MeshStandardMaterial({color:0x3b7bff,roughness:.36,metalness:.08});
const shotArrowMaterial=new T3.MeshStandardMaterial({color:0xf57c20,roughness:.36,metalness:.08});
const hintArrowMaterial=new T3.MeshStandardMaterial({color:0x22c55e,roughness:.35,metalness:.08});
// Neuer Look: etwas eigenes Leuchten, sonst sind die Pfeilkanten in der Arena schwarz
if(NEU){[[defenseArrowMaterial,0x7a4fe0],[driveArrowMaterial,0x2457c5],[shotArrowMaterial,0xff6f14],[hintArrowMaterial,0x23a560]].forEach(([m,c])=>{m.color.setHex(c);m.emissive.setHex(c);m.emissiveIntensity=.3;});}
// Neuer Look: heller Rand um die Laufpfeile, damit sie auf Parkett und Zone zu sehen sind
const arrowHaloMaterial=new T3.MeshBasicMaterial({color:0xfbf7ef,toneMapped:false}),ARROW_HALO=.055;
const defenseArrows=[];
const ARROW_BEVEL=.022, ARROW_DEPTH=.055, ARROW_BASE=.005+ARROW_BEVEL;
const ARROW_Y=ARROW_BASE+ARROW_DEPTH, ARROW_START=ringIn.geometry.parameters.outerRadius;
const ARROW_WIDTH=.25, ARROW_HEAD=.43, STAND_DISTANCE=.12, MIN_OUTWARD_RUN=.28;
const standOptions=document.createElement('div');
standOptions.className='standOptions';
$('bottom').insertBefore(standOptions,$('timer'));
const angleDelta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));

function makeArrowShadow(outline){
  const bounds=new T3.Box2().setFromPoints(outline).expandByScalar(.24);
  const size=bounds.getSize(new T3.Vector2()),center=bounds.getCenter(new T3.Vector2());
  const scale=64;
  const texture=canvasTex(Math.ceil(size.x*scale),Math.ceil(size.y*scale),(g,w,h)=>{
    // Die Form liegt links außerhalb des Bildes, nur ihr Schatten (shadowBlur) fällt hinein.
    // ctx.filter wäre einfacher, kennt Safari aber erst ab Version 18.
    g.beginPath();
    outline.forEach((p,i)=>{
      const x=(p.x-bounds.min.x)*w/size.x-w*2;
      const y=(bounds.max.y-p.y)*h/size.y;
      if(i)g.lineTo(x,y);else g.moveTo(x,y);
    });
    g.closePath();
    g.fillStyle='#000';
    g.shadowOffsetX=w*2;
    for(const [blur,alpha] of [[8,.30],[3.2,.35]]){
      g.shadowBlur=blur;
      g.shadowColor=`rgba(25,17,35,${alpha})`;
      g.fill();
    }
  });
  const material=new T3.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false});
  const shadow=new T3.Mesh(new T3.PlaneGeometry(size.x,size.y).rotateX(-Math.PI/2),material);
  shadow.position.copy(V(center.x+.064,.003,center.y+.037));
  shadow.renderOrder=1;
  return shadow;
}

function addFloorArrow(origin,tip,heading,short,choice,material){
  const direction=new T3.Vector2(Math.cos(heading),Math.sin(heading));
  const start=origin.clone().addScaledVector(direction,ARROW_START);
  const length=origin.distanceTo(tip);
  const lead=short?-Math.min(.26,start.distanceTo(tip)*.45):Math.min(3.1,(length-ARROW_START)*.57);
  const control=start.clone().addScaledVector(direction,lead);
  const curve=new T3.QuadraticBezierCurve(start,control,tip);
  const curveLength=curve.getLength();
  const end=1-Math.min(ARROW_HEAD/curveLength,.58);
  const left=[],right=[],shaft=[];
  for(let j=0;j<=12;j++){
    const u=end*j/12, p=curve.getPointAt(u);
    const t=j===0?direction.clone().multiplyScalar(Math.sign(lead)):curve.getTangentAt(u);
    const n=new T3.Vector2(-t.y,t.x);
    shaft.push(p);
    left.push(p.clone().addScaledVector(n,ARROW_WIDTH/2));
    right.push(p.clone().addScaledVector(n,-ARROW_WIDTH/2));
  }
  const base=shaft.at(-1), tangent=curve.getTangentAt(end);
  const normal=new T3.Vector2(-tangent.y,tangent.x);
  const outline=[...left,base.clone().addScaledVector(normal,.28),tip,
    base.clone().addScaledVector(normal,-.28),...right.reverse()];
  const shape=new T3.Shape(outline);
  const geometry=new T3.ExtrudeGeometry(shape,{
    depth:ARROW_DEPTH,bevelThickness:ARROW_BEVEL,bevelSize:ARROW_BEVEL,
    // Die breiteste Kante folgt der Kontur bis exakt zum Zielpunkt.
    bevelOffset:-ARROW_BEVEL,bevelSegments:3
  }).rotateX(-Math.PI/2);
  const mesh=new T3.Mesh(geometry,material);
  mesh.position.y=ARROW_BASE;
  mesh.receiveShadow=true;
  mesh.userData.choice=choice;
  if(NEU&&material!==defenseArrowMaterial){
    const grow=(p,n,k)=>p.clone().addScaledVector(n,k),side=k=>shaft.map((p,j)=>grow(p,left[j].clone().sub(p).normalize(),k));
    const w=ARROW_WIDTH/2+ARROW_HALO,back=direction.clone().multiplyScalar(-Math.sign(lead)*ARROW_HALO),L=side(w),Q=side(-w);
    L[0].add(back);Q[0].add(back);
    const foot=grow(base,tangent,-ARROW_HALO);
    const halo=new T3.Mesh(new T3.ShapeGeometry(new T3.Shape([...L.slice(0,-1),grow(foot,normal,w),grow(foot,normal,.28+ARROW_HALO*1.6),
      grow(tip,tangent,ARROW_HALO*1.7),grow(foot,normal,-.28-ARROW_HALO*1.6),grow(foot,normal,-w),...Q.slice(0,-1).reverse()])).rotateX(-Math.PI/2),arrowHaloMaterial);
    halo.position.y=.016-ARROW_BASE;
    mesh.add(halo);
  }
  const shadow=makeArrowShadow(outline);
  scene.add(mesh,shadow);
  mesh.updateMatrixWorld();
  defenseArrows.push({mesh,shadow,choice,outline,shaft:[...shaft,tip]});
}

function makeDefenseArrows(){
  const origin=new T3.Vector2(Hd.x,Hd.z);
  const routes=G.sc.spots.map(sp=>{
    const tip=new T3.Vector2(sp.x,sp.z);
    const delta=tip.clone().sub(origin);
    return {sp,tip,length:delta.length(),angle:delta.angle(),fan:0};
  });
  const runs=routes.filter(r=>r.length>=ARROW_START+MIN_OUTWARD_RUN);
  // Eng benachbarte Laufrichtungen am Ring auseinanderziehen, ohne die Ziele zu verschieben.
  runs.sort((a,b)=>a.angle-b.angle||a.length-b.length);
  const minAngle=.85;
  runs.forEach((a,i)=>runs.slice(i+1).forEach(b=>{
    const gap=angleDelta(b.angle,a.angle);
    const spread=Math.max(0,minAngle-Math.abs(gap))/2;
    const sign=Math.sign(gap)||1;
    a.fan-=spread*sign;
    b.fan+=spread*sign;
  }));
  const back=Math.atan2(-cam.position.z-Hd.z,cam.position.x-Hd.x);
  const occupied=runs.map(r=>r.angle+r.fan);
  routes.forEach(({sp,tip,length,angle,fan},i)=>{
    const choice='spot:'+sp.id;
    if(G.replay&&choice!==G.sc.ans)return;
    if(length<=STAND_DISTANCE){
      const button=document.createElement('button');
      button.type='button';
      button.className='standOption';
      button.innerHTML=`<span class="no">${sp.id}</span>Stehen bleiben`;
      button.dataset.c=choice;
      button.setAttribute('aria-keyshortcuts',String(i+1));
      button.disabled=G.replay;
      button.addEventListener('click',()=>resolve(choice));
      standOptions.appendChild(button);
      return;
    }
    const short=length<ARROW_START+MIN_OUTWARD_RUN;
    let heading=angle+fan;
    if(short){
      // Ziele nahe am Ring von einem freien Ringabschnitt aus markieren.
      const options=[back,back+.8,back-.8,back+1.6,back-1.6,back+Math.PI];
      heading=options.find(a=>occupied.every(b=>Math.abs(angleDelta(a,b))>=minAngle)&&
        origin.clone().add(new T3.Vector2(Math.cos(a),Math.sin(a)).multiplyScalar(ARROW_START)).distanceTo(tip)>=.65)
        ?? angle+Math.PI;
      occupied.push(heading);
    }
    addFloorArrow(origin,tip,heading,short,choice,G.replay?hintArrowMaterial:defenseArrowMaterial);
    // Buchstabe an der Pfeilspitze: dieselben Namen A/B/C wie in der Auswertung, auch antippbar.
    const tag=document.createElement('button');
    tag.className='tag spotL'+(G.replay?' off hint':'');
    tag.dataset.c=choice;
    tag.setAttribute('aria-label','Position '+sp.id);
    tag.setAttribute('aria-keyshortcuts',String(i+1)+' '+sp.id);
    tag.innerHTML=`<span class="in"><span class="no">${sp.id}</span></span>`;
    addDecisionTag(tag);
    bubbles.push({el:tag,p:{x:sp.x,z:sp.z,y:.25},w:0,spot:true});
  });
}

// Angriff im Entscheidungsmoment (ohne Pillen über den Spielern):
// - Pass: direkt auf den Mitspieler tippen (lila Leuchtkranz am Boden zeigt, wer anspielbar ist, setPassRings in js/rig.js).
// - Korb antippen = immer „Zum Korb“ (drive), auch wenn es die falsche Wahl ist. Ohne Ball nur, wenn der Weg zum Korb führt.
// - Mit Ball gibt es immer die Wurf-Taste unten in der Mitte (#shootBtn), auch wenn Werfen die falsche Wahl wäre.
//   Ist die orange Wahl des Spielzugs kein Wurf (noShot: „Grundlinie“, „Tempo raus“), heißt der Wurf 'throw'.
// - Ohne Ball bleiben die Laufwege als Pfeile am Boden bzw. die Taste „Stehen bleiben“.
const offBall=sc=>!!sc&&!!sc.outcome&&!sc.onBall;
function hasBallControls(sc){return !!sc&&!sc.spots&&!sc.def&&!offBall(sc)&&!sc.passOnly;}
function shotChoice(sc){return sc.noShot?'throw':'shot';}
function hoopDrive(sc){
  if(!sc||sc.spots||sc.def)return false;
  if(hasBallControls(sc))return true;
  if(!offBall(sc)||!sc.labels?.drive)return false;
  return !sc.driveTo||Math.hypot(sc.driveTo.x,sc.driveTo.z)<2.2;
}
function driveLabel(sc){return sc.labels?.drive||['▲','Zum Korb'];}
function isRoutePlay(sc){
  if(!sc||sc.spots||sc.def)return false;
  return hoopDrive(sc)||hasBallControls(sc)||!!sc.labels?.drive||!!sc.labels?.shot;
}
function routeTarget(sc,choice){
  const origin=new T3.Vector2(Hd.x,Hd.z),onBall=!sc.outcome||sc.onBall;
  const MAX_LEN=onBall&&!sc.driveTo&&!sc.shotTo?2.5:4.3;
  let target=null;
  if(choice==='drive'){
    const t=sc.driveTo||{x:0,z:-.8};
    target=new T3.Vector2(t.x,t.z);
  }else if(choice==='shot'){
    if(sc.shotTo)target=new T3.Vector2(sc.shotTo.x,sc.shotTo.z);
    else if(sc.outcome&&!sc.onBall&&sc.shotDir!=='stay'){
      const bo=ball.owner&&ball.owner!==Hd?ball.owner:role(sc.ballAt||'PG');
      if(bo&&bo!==Hd){
        const d=new T3.Vector2(bo.x-Hd.x,bo.z-Hd.z);
        if(d.length()>.2){
          d.normalize();
          if(sc.shotDir==='away')d.multiplyScalar(-2.4);
          else d.multiplyScalar(Math.min(2.1,Math.hypot(bo.x-Hd.x,bo.z-Hd.z)*.45));
          target=origin.clone().add(d);
          target.x=clamp(target.x,-HW+.7,HW-.7);
          target.y=clamp(target.y,-13.5,BASE-.7);
        }
      }
    }
  }
  if(!target)return null;
  const delta=target.clone().sub(origin),len=delta.length();
  if(len<ARROW_START+MIN_OUTWARD_RUN)return null;
  if(len>MAX_LEN)target=origin.clone().add(delta.normalize().multiplyScalar(MAX_LEN));
  return target;
}
// Orange Wahl als eigene Taste „Stehen bleiben“/„Tempo raus“ (statt Pfeil). Mit Ball nur, wenn sie kein Wurf ist.
function isStayShot(sc){
  if(!sc||sc.spots||sc.def||!sc.labels?.shot)return false;
  if(hasBallControls(sc)&&!sc.noShot)return false;
  return sc.shotDir==='stay'||(!sc.shotTo&&sc.labels.shot[0]==='✋'&&!routeTarget(sc,'shot'));
}
function onChoose(el,c){const go=e=>{e.preventDefault();if(G.phase==="decide"&&!G.replay)resolve(c);};el.addEventListener("pointerdown",go);el.addEventListener("click",go);}
function makeOffenseTargets(){
  const sc=G.sc,origin=new T3.Vector2(Hd.x,Hd.z),routes=[];
  const show=c=>!G.replay||c===sc.ans;
  // Korb-Ziel: Ring um den Korb, darunter die Beschriftung der blauen Wahl.
  if(hoopDrive(sc)&&show('drive')){
    const l=driveLabel(sc),tag=document.createElement('button');
    tag.type='button';
    tag.className='tag hoopT'+(G.replay?' off hint':'');
    tag.dataset.c='drive';
    tag.setAttribute('aria-label',l[1]);
    tag.innerHTML=`<span class="hring"></span><span class="hlb"><span class="rar">${icoSvg(l[0])}</span><span class="nm"></span></span>`;
    tag.querySelector('.nm').textContent=l[1];
    addDecisionTag(tag);
    bubbles.push({el:tag,p:{x:0,z:0,y:rimHeight()},w:0,center:true});
  }else if(sc.labels?.drive&&show('drive')){
    const tip=routeTarget(sc,'drive');
    if(tip){const d=tip.clone().sub(origin);routes.push({choice:'drive',tip,length:d.length(),angle:d.angle(),fan:0,label:sc.labels.drive});}
  }
  const ballCtl=hasBallControls(sc);
  // Orange Wahl des Spielzugs, wenn sie kein Wurf ist (ohne Ball immer, mit Ball bei noShot)
  if(sc.labels?.shot&&(!ballCtl||sc.noShot)&&show('shot')){
    if(isStayShot(sc)){
      const l=sc.labels.shot,button=document.createElement('button');
      button.type='button';
      button.className='standOption stayBtn'+(G.replay?' hint':'');
      button.innerHTML=`<span class="rar">${icoSvg(l[0])}</span><span></span>`;
      button.lastChild.textContent=l[1];
      button.dataset.c='shot';
      button.disabled=G.replay;
      onChoose(button,'shot');
      standOptions.appendChild(button);
    }else{
      const tip=routeTarget(sc,'shot');
      if(tip){const d=tip.clone().sub(origin);routes.push({choice:'shot',tip,length:d.length(),angle:d.angle(),fan:0,label:sc.labels.shot});}
    }
  }
  // Wurf-Taste: mit Ball immer da, unten in der Mitte
  const sh=ballCtl?shotChoice(sc):null;
  if(sh&&show(sh)){
    const b=document.createElement('button');
    b.type='button';b.id='shootBtn';
    b.className='shootBtn'+(G.replay?' hint':'');
    b.dataset.c=sh;b.disabled=G.replay;
    b.innerHTML=`<span class="rar">${icoSvg('🏀')}</span><span>Werfen</span>`;
    onChoose(b,sh);
    standOptions.appendChild(b);
  }
  standOptions.classList.toggle('withShot',!!standOptions.querySelector('.shootBtn'));
  if(!routes.length)return;
  routes.sort((a,b)=>a.angle-b.angle||a.length-b.length);
  const minAngle=.78;
  routes.forEach((a,i)=>routes.slice(i+1).forEach(b=>{
    const gap=angleDelta(b.angle,a.angle);
    const spread=Math.max(0,minAngle-Math.abs(gap))/2;
    const sign=Math.sign(gap)||1;
    a.fan-=spread*sign;
    b.fan+=spread*sign;
  }));
  routes.forEach(({choice,tip,angle,fan,label})=>{
    const mat=G.replay?hintArrowMaterial:choice==='drive'?driveArrowMaterial:shotArrowMaterial;
    addFloorArrow(origin,tip,angle+fan,false,choice,mat);
    const tag=document.createElement('button');
    tag.className=`tag routeTag ${choice==='drive'?'routeDrive':'routeShot'}`+(G.replay?' off hint':'');
    tag.dataset.c=choice;
    tag.setAttribute('aria-label',label[1]);
    tag.innerHTML=`<span class="in"><span class="rar">${icoSvg(label[0])}</span><span class="tx"><span class="nm"></span></span></span>`;
    tag.querySelector('.nm').textContent=label[1];
    addDecisionTag(tag);
    bubbles.push({el:tag,p:{x:tip.x,z:tip.y,y:.15},w:0,route:true});
  });
}
// Lösung markieren (Wiederholung, Training im Match, Vormachen): Taste/Schild grün, beim Pass der Leuchtkranz.
function markHint(c){
  if(!c)return;
  document.querySelectorAll(`#tags [data-c="${c}"], #bottom [data-c="${c}"]`).forEach(el=>el.classList.add('hint'));
  if(c.startsWith('pass:'))hintPassRing(c.slice(5));
}

function arrowSegmentDistance(x,y,a,b){
  const dx=b.x-a.x,dy=b.y-a.y;
  const u=clamp(((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);
  return Math.hypot(x-a.x-u*dx,y-a.y-u*dy);
}

const arrowProjection=new T3.Vector3();
function projectArrowPoint(p,rect){
  const v=arrowProjection.set(p.x,ARROW_Y,-p.y).project(cam);
  return {x:rect.left+(v.x+1)*rect.width/2,y:rect.top+(1-v.y)*rect.height/2};
}

const arrowRay=new T3.Raycaster(), arrowPointer=new T3.Vector2();
function defenseArrowAt(x,y,rect,padding){
  arrowPointer.set(2*(x-rect.left)/rect.width-1,1-2*(y-rect.top)/rect.height);
  arrowRay.setFromCamera(arrowPointer,cam);
  const hits=[...new Set(arrowRay.intersectObjects(defenseArrows.map(a=>a.mesh),false).map(h=>h.object.userData.choice))];
  const project=p=>projectArrowPoint(p,rect);
  const centerDist=arrow=>{const shaft=arrow.shaft.map(project);return Math.min(...shaft.slice(1).map((b,i)=>arrowSegmentDistance(x,y,shaft[i],b)));};
  if(hits.length===1)return hits[0];
  // Liegen zwei Pfeile übereinander (z. B. dpick:wing), entscheidet die nächste Mittellinie statt des ersten Treffers.
  if(hits.length>1){let best=null,bd=Infinity;
    for(const arrow of defenseArrows)if(hits.includes(arrow.choice)){const d=centerDist(arrow);if(d<bd){bd=d;best=arrow.choice;}}
    return best;}

  let choice=null, bestEdge=Infinity, bestShaft=Infinity;
  for(const arrow of defenseArrows){
    const outline=arrow.outline.map(project);
    let inside=false, edge=Infinity;
    outline.forEach((a,i)=>{
      const b=outline[(i+1)%outline.length];
      if((a.y>y)!==(b.y>y)&&x<a.x+(b.x-a.x)*(y-a.y)/(b.y-a.y))inside=!inside;
      edge=Math.min(edge,arrowSegmentDistance(x,y,a,b));
    });
    if(inside)edge=0;
    if(edge>padding||edge>bestEdge)continue;
    const center=centerDist(arrow);
    // Sichtbare Pfeilfläche zuerst, bei Überlappung entscheidet die nächste Mittellinie.
    if(edge<bestEdge||center<bestShaft){
      choice=arrow.choice;
      bestEdge=edge;
      bestShaft=center;
    }
  }
  return choice;
}

// Mitspieler als Strecke Füße–Kopf treffen (keine Pass-Schilder mehr), Toleranz wächst mit der Bildgröße der Figur.
const tapV=new T3.Vector3();
function tapScreen(x,y,z,rect){const v=tapV.set(x,y,-z).project(cam);return {x:rect.left+(v.x+1)*rect.width/2,y:rect.top+(1-v.y)*rect.height/2,z:v.z};}
function headY(p){if(p.rig?.crown){p.rig.crown.getWorldPosition(tapV);return tapV.y;}return 1.9;}
// Bildschirmpunkt einer Wahl (Mitte der Figur bzw. Ring), für Tests
function choiceXY(c){const rect=cv.getBoundingClientRect();let q=null;
  if(c==='drive'&&hoopDrive(G.sc))q=tapScreen(0,rimHeight(),0,rect);
  else if(c.startsWith('pass:')){const r=passRings.find(o=>'pass:'+o.p.role===c);if(r)q=tapScreen(r.p.x,headY(r.p)*.5,r.p.z,rect);}
  return q?[Math.round(q.x),Math.round(q.y)]:null;}
// Nur beim Tippen nahe der Standposition prüfen, ob der eigene Körper
// tatsächlich vor dem Pfeil liegt. Ein freier Schaft bleibt so antippbar.
function hitsOwnTorso(x,y,rect){
  const v=arrowProjection.set(Hd.x,.9,-Hd.z).applyMatrix4(cam.matrixWorldInverse);
  // 40 cm um die Rumpfmitte, bei Nahaufnahmen auf 24 CSS-Pixel begrenzt.
  const radius=Math.min(24,.4*rect.height*cam.projectionMatrix.elements[5]/(-2*v.z));
  v.applyMatrix4(cam.projectionMatrix);
  if(Math.hypot(x-rect.left-(1+v.x)*rect.width/2,y-rect.top-(1-v.y)*rect.height/2)>radius)return false;

  const meshes=[];
  const add=root=>root.traverseVisible(o=>{
    if(o.isMesh&&o.material.visible&&o.material.opacity!==0)meshes.push(o);
  });
  for(const p of players)add(p.rig.root);
  for(const a of defenseArrows)add(a.mesh);
  add(ballMesh);
  arrowPointer.set(2*(x-rect.left)/rect.width-1,1-2*(y-rect.top)/rect.height);
  arrowRay.setFromCamera(arrowPointer,cam);
  const hit=arrowRay.intersectObjects(meshes,false)[0];
  for(let o=hit?.object;o;o=o.parent)if(o===Hd.rig.root)return true;
  return false;
}

function courtChoiceAt(e,precise){
  const rect=cv.getBoundingClientRect(),touch=e.pointerType==='touch';
  const stayBtn=standOptions.querySelector('.standOption[data-c]');
  if(defenseArrows.length){
    if(stayBtn&&Hd&&hitsOwnTorso(e.clientX,e.clientY,rect))return stayBtn.dataset.c;
    const arrow=defenseArrowAt(e.clientX,e.clientY,rect,precise?0:touch?22:8);
    if(arrow)return arrow;
  }
  // Überlappende Tippflächen: nächstes sichtbares Ziel, im selben Pixel das vordere.
  let choice=null,distance=Infinity,depth=Infinity;
  const consider=(action,x,y,z,radius,meters)=>{
    const v=arrowProjection.set(x,y,-z).applyMatrix4(cam.matrixWorldInverse);
    // Am Schildrand nur die projizierte Körpermitte bzw. den Ring berücksichtigen,
    // nicht die große Tipptoleranz des freien Spielfelds.
    if(precise)radius=Math.min(radius,meters*rect.height*cam.projectionMatrix.elements[5]/(-2*v.z));
    v.applyMatrix4(cam.projectionMatrix);
    if(Math.max(Math.abs(v.x),Math.abs(v.y),Math.abs(v.z))>1)return;
    const d=Math.hypot(e.clientX-rect.left-(v.x+1)*rect.width/2,e.clientY-rect.top-(1-v.y)*rect.height/2);
    if(d>radius)return;
    if(d<distance-1||(Math.abs(d-distance)<=1&&v.z<depth)){
      choice=action;distance=d;depth=v.z;
    }
  };
  // Korb = immer „Zum Korb“; Mitspieler mit Leuchtkranz über die ganze Figur
  if(hoopDrive(G.sc)&&(!G.replay||G.sc.ans==='drive'))consider('drive',0,rimHeight(),0,touch?62:48,.23);
  for(const {p} of passRings)if(p.rig.root.visible){
    const f=tapScreen(p.x,.05,p.z,rect),t=tapScreen(p.x,headY(p),p.z,rect),len=Math.hypot(t.x-f.x,t.y-f.y);
    if(Math.max(Math.abs(f.z),Math.abs(t.z))>1)continue;
    let tol=Math.max(touch?30:20,len*.32);if(precise)tol=Math.min(tol,Math.max(10,len*.2));
    const d=arrowSegmentDistance(e.clientX,e.clientY,f,t);
    if(d<=tol&&(d<distance-1||(Math.abs(d-distance)<=1&&f.z<depth))){choice='pass:'+p.role;distance=d;depth=f.z;}
  }
  if(stayBtn&&Hd)consider(stayBtn.dataset.c,Hd.x,.9,Hd.z,touch?48:36,.25);
  return choice;
}

function pressCourtTarget(e){
  if(e.button!==0||G.phase!=='decide'||G.replay)return;
  const tag=e.currentTarget===cv?null:e.currentTarget;
  // Chrome kann den Touch dem nahen Button zuweisen, auch jenseits seines
  // unsichtbaren CSS-Rands. Nur im sichtbaren, abgerundeten Schild hat es Vorrang.
  if(tag){
    const r=tag.getBoundingClientRect(),radius=r.height/2;
    const x=clamp(e.clientX,r.left+radius,r.right-radius);
    if(Math.hypot(e.clientX-x,e.clientY-r.top-radius)<=radius){
      e.preventDefault();resolve(tag.dataset.c);return;
    }
  }
  const choice=courtChoiceAt(e,!!tag)||tag?.dataset.c;
  if(choice){e.preventDefault();resolve(choice);}
}
cv.addEventListener('pointerdown',pressCourtTarget);

function addDecisionTag(tag){
  tag.addEventListener('pointerdown',pressCourtTarget);
  // Leertaste am fokussierten Button gehört ihm, nicht dem globalen Wurfkürzel.
  tag.addEventListener('keydown',e=>{if(e.key===' ')e.stopPropagation();});
  tag.addEventListener('click',e=>{
    if(e.detail===0&&G.phase==='decide'&&!G.replay)resolve(tag.dataset.c);
  });
  tagsEl.appendChild(tag);
}

function clearBubbles(){
  tagsEl.innerHTML='';
  standOptions.replaceChildren();standOptions.classList.remove('withShot');
  setPassRings([]);
  opponentMark.visible=false;
  bubbles=[];
  defenseArrows.forEach(({mesh,shadow})=>{
    scene.remove(mesh,shadow);
    mesh.geometry.dispose();
    shadow.geometry.dispose();
    shadow.material.map.dispose();
    shadow.material.dispose();
  });
  defenseArrows.length=0;
}
function passers(){return players.filter(p=>p.sel).sort((a,b)=>a.key-b.key);}
function makeBubbles(){clearBubbles();
  if(G.sc.spots){
    makeDefenseArrows();
    const opponent=!G.sc.noMark&&role('M');
    if(opponent){
      // Profi: keine Markierung im Entscheidungsmoment (nur am Anfang des Anlaufs, updMarkFollow). Den Fragetext setzt buildButtons().
      if(!(HARD[G.level-1]?.mark&&!G.replay)){
        opponentMark.position.copy(V(opponent.x,.014,opponent.z));
        opponentMark.rotation.y=Math.atan2(cam.position.x-opponent.x,cam.position.z+opponent.z);
        opponentMark.visible=true;
      }
    }
    posBubbles(true);return;}
  // Keine Pillen mehr: Mitspieler direkt antippen. Der Leuchtkranz zeigt alle anspielbaren Mitspieler gleich (verrät nichts).
  setPassRings(guide?.revealed?passers().filter(p=>'pass:'+p.role===G.sc.ans):passers());
  if(isRoutePlay(G.sc))makeOffenseTargets();
  posBubbles(true);}
const pv=new T3.Vector3();
function projectPlayerTag(p,oldHeight){
  if(p.rig?.crown){p.rig.crown.getWorldPosition(pv);pv.y+=.045;}
  else pv.set(p.x,p.y??(oldHeight+(p.jy||0)),-p.z);
  return pv.project(cam);
}
// Schilder auf dem Spielfeld dürfen nicht verdecken, wonach gefragt wird (Kick-out: „Zum Korb“ lag auf dem Helfer,
// „DU“ auf seinem Kopf). Hindernisse sind die Körper aller Spieler (wichtige zählen dreifach: du, Ballführer, Helfer,
// dein Verteidiger bzw. Gegenspieler, die Verteidiger der Anspielstationen) und der Ball.
const TAG_TH=30,TAG_GAP=5;
function tagScr(x,y,z){pv.set(x,y,-z).project(cam);return pv.z>1?null:{x:(pv.x+1)/2*W,y:(1-pv.y)/2*H};}
function tagObstacles(skip){const sc=G.sc,out=[];if(!sc||!Hd)return out;
  const key=new Set([Hd,ball.owner,sc.helper&&role(sc.helper),role('dH'),role('M'),role('B'),sc.ballAt&&role(sc.ballAt)]);
  for(const p of passers()){
    key.add(p);
    key.add(GUARD[p.role]);
  }
  players.forEach(p=>{if(p===skip||!p.rig?.root.visible)return;const f=tagScr(p.x,0,p.z),t=tagScr(p.x,1.75*(p.rig.root.scale?.y||1),p.z);if(!f||!t)return;
    const h=f.y-t.y,w=Math.max(10,h*.4);out.push({p,x:f.x-w/2,y:t.y,w,h,k:key.has(p)?3:1});});
  const b=tagScr(ball.x,ball.y,ball.z);if(b)out.push({x:b.x-9,y:b.y-9,w:18,h:18,k:3});
  // Gelber Ring unter dir bleibt sichtbar (Schilder lagen bei Platzmangel darauf, z. B. „Backdoor-Cut“ auf 320 px)
  {const l=tagScr(Hd.x-.7,0,Hd.z),rr=tagScr(Hd.x+.7,0,Hd.z),n=tagScr(Hd.x,0,Hd.z-.7),f=tagScr(Hd.x,0,Hd.z+.7);
    if(l&&rr&&n&&f){const x0=Math.min(l.x,rr.x),y0=Math.min(n.y,f.y);out.push({ring:true,x:x0,y:y0,w:Math.max(l.x,rr.x)-x0,h:Math.max(n.y,f.y)-y0,k:2});}}
  if(sc.play==='dkick'){
    const rim=tagScr(0,rimHeight(),0);
    if(rim)out.push({x:rim.x-14,y:rim.y-8,w:28,h:16,k:2});
  }
  // Laufweg-Pfeile auf dem Boden sollen sichtbar bleiben
  defenseArrows.forEach(a=>a.shaft.forEach((q,i)=>{if(i%3)return;const s=tagScr(q.x,ARROW_Y,q.y);if(s)out.push({x:s.x-8,y:s.y-6,w:16,h:12,k:.5});}));
  return out;}
const rectHit=(a,b)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
// Kosten einer Schildposition: Überlappung mit anderen Schildern (hart), verdeckter Anteil der Körper, Abstand zum Anker
function tagCost(r,obs,placed,ax,ay,near=.06){
  let cost=Math.hypot(r.x+r.w/2-ax,r.y+r.h/2-ay)*near;
  for(const q of placed){
    const padded={x:q.x-TAG_GAP,y:q.y-TAG_GAP,w:q.w+2*TAG_GAP,h:q.h+2*TAG_GAP};
    if(rectHit(r,padded))cost+=1000;
  }
  for(const obstacle of obs){
    const overlap=rectHit(r,obstacle);
    if(overlap)cost+=obstacle.k*60*overlap/Math.max(1,obstacle.w*obstacle.h);
  }
  return cost;
}
// Mitte der Beschriftung: am Rand ins Bild geschoben; liegt der Ball dahinter (Wurf in der Luft), rückt sie daneben.
function hoopLabelX(c,l,ringY){
  const fit=x=>clamp(x,6+l,W-6-l),x=fit(c),b=tagScr(ball.x,ball.y,ball.z);
  if(!b||Math.abs(b.y-(ringY-44))>25||Math.abs(b.x-x)>l+12)return x;
  return[fit(b.x-l-14),fit(b.x+l+14)].filter(v=>Math.abs(b.x-v)>l+10).sort((m,n)=>Math.abs(m-x)-Math.abs(n-x))[0]??x;
}
// Platz des Korb-Ziels (Ring und Beschriftung darüber, .tag.hoopT): Hier darf kein anderes Schild liegen, auch nicht „DU“.
// Die Breite der Beschriftung ist geschätzt, damit „DU“ schon vor dem Einsetzen des Schilds richtig steht und nicht springt.
function hoopRects(){
  const sc=G.sc,q=hoopDrive(sc)&&(!G.replay||sc.ans==='drive')&&tagScr(0,rimHeight(),0);
  if(!q)return[];
  const w=38+driveLabel(sc)[1].length*7.4,x=clamp(q.x,34,W-34);
  return[{x:x-28,y:q.y-28,w:56,h:56},{x:hoopLabelX(x,w/2,q.y)-w/2,y:q.y-57,w,h:26}];
}
function layBubbles(mini){const th=TAG_TH,gap=TAG_GAP,bt=VH-($('bottom').offsetHeight||36)-4,placed=[...(ME.on?[{x:ME.x,y:ME.y,w:ME.w,h:ME.h||30}]:[]),...hoopRects()];let bad=0;
  const obs=tagObstacles(),fitIn=r=>({x:clamp(r.x,6,W-6-r.w),y:clamp(r.y,56,bt-th),w:r.w,h:th});
  // Schaftmitten bleiben als Tippziele frei, auch bei kompakten Abwehrschildern.
  const mids=defenseArrows.map(a=>{
    const q=a.shaft[Math.floor(a.shaft.length/2)];
    return {choice:a.choice,m:q&&tagScr(q.x,ARROW_Y,q.y)};
  });
  const blocksArrow=(o,r)=>mids.some(({choice,m})=>m&&choice!==o.b.el.dataset.c&&
    m.x>r.x-4&&m.x<r.x+r.w+4&&m.y>r.y-4&&m.y<r.y+th+4);
  const items=bubbles.map(b=>{const{p}=b;projectPlayerTag(p,2.15);const mw=b.center?36:30;return{b,ax:(pv.x+1)/2*W,ay:(1-pv.y)/2*H,w:mini&&!b.el.classList.contains('hoopT')?mw:b.w};});
  const best=(o,candidates)=>{
    // Laufweg- und Positionsschilder gehören an ihre Pfeilspitze: Abstand dorthin zählt stärker.
    const near=(o.b.route||o.b.spot) ? .32 : .06;
    let cost=Infinity,rect;
    for(const [dx,y,penalty] of candidates){
      const r=fitIn({x:o.ax-o.w/2+dx,y,w:o.w});
      const candidateCost=tagCost(r,obs,placed,o.ax,o.ay,near)+penalty+
        ((mini||o.b.spot)&&blocksArrow(o,r)?120:0);
      if(candidateCost<cost){
        cost=candidateCost;
        rect=r;
      }
    }
    return {r:rect,c:cost};
  };
  const order=o=>o.b.center?0:o.b.route||o.b.spot?1:2;
  items.sort((a,c)=>order(a)-order(c)||c.ay-a.ay).forEach(o=>{const w=o.w,cands=[];let pin=false;
    if(o.b.el.classList.contains('hoopT')){
      // Korb-Ring sitzt immer genau auf dem Ring (die Figur dahinter bleibt über den Ring hinweg antippbar)
      Object.assign(o,fitIn({x:clamp(o.ax,34,W-34)-w/2,y:o.ay-th/2,w}),{pin});placed.push(o);return;
    }else if(o.b.center){
      // Korb-Ziel: am Ring, sonst auf dem Brett darüber oder daneben (nicht auf dem Center unter dem Korb)
      for(const [dx,dy] of [[0,0],[0,-th-6],[0,-2*th],[-w*.75,-th*.5],[w*.75,-th*.5]])cands.push([dx,o.ay-th/2+dy,Math.abs(dy)*.3]);
    }else if(o.b.route||o.b.spot){
      // Ziel eines Laufwegs: auf der Spitze, sonst daneben, dahinter oder am Schaft. Pfeil und Schild haben dieselbe Farbe.
      const a=defenseArrows.find(q=>q.choice===o.b.el.dataset.c),sh=a?a.shaft.map(q=>tagScr(q.x,ARROW_Y,q.y)).filter(Boolean):[];
      const tip=sh.at(-1)||{x:o.ax,y:o.ay},prev=sh.at(-3)||sh[0]||tip,dl=Math.hypot(tip.x-prev.x,tip.y-prev.y)||1,ux=(tip.x-prev.x)/dl,uy=(tip.y-prev.y)/dl;
      // Zuerst hinter der Spitze in Pfeilrichtung (Pfeil bleibt ganz sichtbar), dann seitlich, zuletzt auf der Spitze
      const ex=w*.5+6,ey=th*.5+6,base=[];
      // Bei einem sehr kurzen Pfeil endet der Weg noch im eigenen Ring.
      // Seitlich ausweichen, auch wenn am unteren Bildschirmrand kein Platz ist.
      const ring=obs.find(q=>q.ring);
      if(ring&&tip.x>=ring.x&&tip.x<=ring.x+ring.w&&tip.y>=ring.y&&tip.y<=ring.y+ring.h){
        for(const x of [ring.x-ex,ring.x+ring.w+ex])base.push([x-tip.x,-th/2,0]);
      }
      for(const k of [1,1.5])base.push([ux*ex*k,uy*ey*k-th/2,0],[-uy*(ex+8)*k,ux*(ey+4)*k-th/2,4],[uy*(ex+8)*k,-ux*(ey+4)*k-th/2,4]);
      base.push([0,-th/2,12],[0,-th-8,8],[0,-2*th-14,12],[-w*.3,-2*th-14,14],[w*.3,-2*th-14,14],[0,-3*th-20,16]);
      // Ausweichplätze unterhalb (Richtung Kamera, dort ist meist freier Boden), falls um die Spitze alles belegt ist
      for(const k of [1,2,3])base.push([0,k*(th+gap)-th/2+6,6*k],[-(w*.5+20),k*(th+gap)*.8-th/2,6*k+4],[w*.5+20,k*(th+gap)*.8-th/2,6*k+4]);
      base.forEach(([dx,dy,pen])=>cands.push([tip.x-o.ax+dx,tip.y+dy,pen]));
      [.55,.35].forEach(u=>{const q=sh[Math.round(u*(sh.length-1))];if(q)for(const sd of [-1,1])cands.push([q.x-o.ax+sd*(w*.5+16),q.y-th/2,10]);});
      Object.assign(o,{tx:tip.x,ty:tip.y});pin=true;
    }else{
      // Pass-Schild: über dem Kopf, sonst höher oder etwas seitlich (die Spitze zeigt weiter auf den Kopf)
      for(const k of [0,1,2,3,4])for(const dx of [0,-w*.32,w*.32,-w*.6,w*.6]){
        cands.push([dx,o.ay-th-9-k*(th+gap),k*(mini?7:4)+Math.abs(dx)*.05+(Math.abs(dx)>w*.5?10:0)]);
      }
      // Daneben (Kopf- bzw. Brusthöhe): Bei Kurzschildern zeigt eine kurze Linie zum Kopf, das ist näher als zwei Zeilen darüber.
      const ft=tagScr(o.b.p.x,0,o.b.p.z),bodyH=ft?Math.max(20,ft.y-o.ay):60;
      for(const sd of [-1,1]){cands.push([sd*(w*.5+(mini?14:22)),o.ay-th*.5,mini?12:40]);
        if(mini)cands.push([sd*(w*.5+12),o.ay+bodyH*.3-th*.5,16]);}
    }
    const{r,c}=best(o,cands);
    Object.assign(o,r,{pin});
    placed.push(o);
    // Bei breiten Schildern erst die kompakte Darstellung versuchen.
    if(!mini&&blocksArrow(o,r))bad++;
    // Steht ein Pass-Schild mehr als eine Zeile über dem Kopf, ist es zu eng: dann erst die Kurzschilder (nur Nummer)
    // probieren, statt große Schilder über der Tribüne zu stapeln (320 px: bis 146 px über dem Empfänger).
    const lift=!pin&&!o.b.center?o.ay-(o.y+th):0;
    if(c>=1000||(!pin&&Math.abs(o.x+w/2-o.ax)>w/2+20)||(!mini&&lift>th+gap+14))bad++;});
  return{placed:placed.filter(o=>o.b),bad};}
// Schild „DU“ über dem eigenen Spieler (Bildschirmgröße fest, damit es auch auf dem Handy gut lesbar ist).
// Die Pass-Schilder weichen ihm aus (layBubbles).
const meEl=$('meTag'),ME={on:false,x:0,y:0,w:0,h:34,lx:-1,ly:-1,key:''};
function roleInfo(){
  const sc=G.sc;
  if(sc?.def)return{cls:'def',short:'ABWEHR',chip:'Abwehr · Du verteidigst',me:'DU · ABWEHR',icon:'shield'};
  const offBall=!!sc?.outcome&&!sc.onBall;
  return{cls:offBall?'offball':'off',short:'ANGRIFF',chip:offBall?'Angriff · Du bist ohne Ball':'Angriff · Du hast den Ball',me:'DU',icon:'ball'};
}
function updateRoleUi(){
  const r=roleInfo();
  const hr=$('hRole');
  if(hr){hr.className='pill rolePill '+r.cls;hr.innerHTML=`${svgI(r.icon)}<span>${r.short}</span>`;}
  const pr=$('promptRole');
  if(pr){pr.className='roleChip '+r.cls;pr.innerHTML=`${svgI(r.icon)}<span>${r.chip}</span>`;}
  const key=r.cls+'|'+r.me;
  if(ME.key!==key){
    ME.key=key;
    meEl.classList.toggle('def',r.cls==='def');
    meEl.classList.toggle('off',r.cls!=='def');
    meEl.innerHTML=`<span>${svgI(r.icon)}<b>${r.me}</b></span>`;
    ME.w=meEl.offsetWidth||52;ME.lx=-1;
  }
}
function posMe(){const ph=G.phase;let on=!!Hd&&!camMode&&(ph==='approach'||ph==='decide'||ph==='outcome')&&Hd.rig.root.visible;
  if(on){projectPlayerTag(Hd,1.8);if(pv.z>1)on=false;}
  if(on!==ME.on){ME.on=on;meEl.classList.toggle('hidden',!on);if(on){ME.w=meEl.offsetWidth||52;ME.lx=-1;}}
  meEl.classList.toggle('dec',ph==='decide');if(!on)return;
  const bEl=$('bottom'),maxY=!bEl.classList.contains('hidden')&&bEl.offsetHeight?Math.min(VH-40,VH-bEl.offsetHeight-38):VH-40;
  const ax=(pv.x+1)/2*W,ay=(1-pv.y)/2*H,fit=(dx,dy)=>({x:clamp(ax-ME.w/2+dx,6,W-6-ME.w),y:clamp(ay-41+dy,62,Math.max(62,maxY)),w:ME.w,h:ME.h});
  let r=fit(0,0),below=false;
  // Im Entscheidungsbild steht alles still: Verdeckt „DU“ dort einen anderen Spieler (z. B. den Helfer direkt vor dir),
  // rückt es etwas höher oder zur Seite, notfalls unter deine Füße (Spitze zeigt dann nach oben).
  if(ph==='decide'&&!G.replay){const obs=tagObstacles(Hd),hoop=hoopRects(),cost=q=>tagCost(q,obs,hoop,ax,ay-41+ME.h/2);let bc=cost(r);
    // Unter den Füßen erst unterhalb des gelben Rings (Radius ca. 0,7 m), sonst lag „DU“ auf ihm.
    if(bc>8){const rb=[[0,0],[.7,0],[-.7,0],[0,.7],[0,-.7]].map(([dx,dz])=>tagScr(Hd.x+dx,0,Hd.z+dz)?.y).filter(y=>y!==undefined),fy=rb.length?Math.max(...rb)-ay+45:60;
      // Direkt unter dem Korb weist ein seitliches Schild oft auf den Verfolger.
      const kick=G.sc.play==='dkick',sidePenalty=kick?7:4;
      const alternatives=[
        [0,-14,2],[0,fy,kick?0:10,true],
        [-ME.w*.7,-6,sidePenalty],[ME.w*.7,-6,sidePenalty],
        [-ME.w*.7,-24,sidePenalty+2],[ME.w*.7,-24,sidePenalty+2]
      ];
      // Korb-Ziel direkt über dir: ganz neben den Ring
      if(hoop.length)for(const sd of [-1,1])for(const dy of [0,14,28])alternatives.push([hoop[0].x+28+sd*(ME.w/2+36)-ax,dy,sidePenalty+3]);
      for(const [dx,dy,pen,lo] of alternatives){
        const q=fit(dx,dy),c=cost(q)+pen;if(c<bc){bc=c;r=q;below=!!lo;}}}}
  meEl.classList.toggle('below',below);
  const x=Math.round(r.x),y=Math.round(r.y);ME.x=x;ME.y=y;
  if(x!==ME.lx||y!==ME.ly){ME.lx=x;ME.ly=y;meEl.style.transform=`translate(${x}px,${y}px)`;}}
// Pass-Schilder über den Mitspielern: Spitze zeigt auf den Kopf, Schilder weichen sich aus.
// Wird es zu eng (z. B. Handy quer), zeigen alle Schilder nur die Nummer.
function posBubbles(re){if(re||G.tagMini===undefined){bubbles.forEach(b=>{b.el.classList.remove('mini');b.w=b.el.offsetWidth||110;b.lx=undefined;});G.tagMini=layBubbles(false).bad>0;bubbles.forEach(b=>b.el.classList.toggle('mini',G.tagMini));}
  layBubbles(G.tagMini).placed.forEach(({b,x,y,w,ax,ay,pin,tx,ty})=>{if(b.lx!==undefined&&Math.abs(b.lx-x)<2&&Math.abs(b.ly-y)<2)return;b.lx=x=Math.round(x);b.ly=y=Math.round(y);
    b.el.style.transform=`translate(${x}px,${y}px)`;b.el.style.setProperty('--ax',Math.round(clamp(ax-x,12,w-12))+'px');
    // Korb nah am Bildrand (z. B. „Backdoor-Cut“ im Hochformat): Beschriftung ins Bild schieben, der Ring bleibt am Korb
    const lb=b.el.querySelector('.hlb');if(lb){const c=x+w/2,l=lb.offsetWidth/2;lb.style.setProperty('--dx',Math.round(hoopLabelX(c,l,y+TAG_TH/2)-c)+'px');}
    // Laufweg-Schilder neben der Pfeilspitze brauchen keine Spitze (gleiche Farbe wie der Pfeil)
    // Pass-Schild neben dem Kopf: Spitze aus, die Linie zeigt die Zuordnung.
    b.el.classList.toggle('loose',pin?!(ay>=y+TAG_TH+2&&ay<=y+TAG_TH+22&&ax>=x+10&&ax<=x+w-10):!b.center&&(ay<y+TAG_TH||ax<x+4||ax>x+w-4));
    tagLead(b,x,y,w,pin,ax,ay,tx,ty);});}
// Steht ein Schild bei Platzmangel weiter weg, zeigt eine dünne Linie, wohin es gehört:
// Pass-Schild von der Spitze zum Kopf, Laufweg-/Positionsschild vom Rand zur Pfeilspitze.
function tagLead(b,x,y,w,pin,ax,ay,tx,ty){
  let x0,y0,x1,y1,side=false;
  if(b.center){if(b.lead)b.lead.hidden=true;return;}
  if(pin){if(tx===undefined)return;x1=tx;y1=ty;x0=clamp(tx,x+8,x+w-8);y0=clamp(ty,y+4,y+TAG_TH-4);}
  else if(ax<x+4||ax>x+w-4){side=true;x0=ax<x?x:x+w;y0=clamp(ay,y+6,y+TAG_TH-6);x1=ax+(ax<x?6:-6);y1=ay+6;}
  else{x0=x+clamp(ax-x,12,w-12);y0=y+TAG_TH+7;x1=ax;y1=ay-3;}
  const dx=x1-x0,dy=y1-y0,len=Math.hypot(dx,dy),far=len>(pin?26:side?4:14); // neben dem Kopf ohne Spitze: immer eine kurze Linie
  if(!far){if(b.lead)b.lead.hidden=true;return;}
  if(!b.lead){b.lead=document.createElement('i');b.lead.className='tagLead';b.lead.setAttribute('aria-hidden','true');b.el.appendChild(b.lead);}
  // Die Linie endet kurz vor dem Ziel, damit Kopf bzw. Pfeilspitze frei bleiben.
  const l=Math.max(0,len-(pin?6:2));
  b.lead.hidden=false;b.lead.style.cssText=`left:${x0-x-2}px;top:${y0-y-2}px;width:${l}px;transform:rotate(${Math.atan2(dy,dx)}rad)`;
}
function pressBtn(e){e.preventDefault();const b=e.currentTarget;if(!b.disabled&&G.phase==='decide'&&!G.replay)resolve(b.dataset.c);}
const svgI=(n,c)=>`<svg class="i${c?' '+c:''}"><use href="#i-${n}"/></svg>`;
const ICO={
'▲':'<path d="M12 20V5M6 11l6-6 6 6"/>',
'🏀':'<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5v17M6 5.8c2.6 2.4 2.6 10 0 12.4M18 5.8c-2.6 2.4-2.6 10 0 12.4"/>',
'↩':'<path d="M18 19V10a5 5 0 0 0-10 0v4"/><path d="M4.5 11 8 14.5 11.5 11"/>',
'✋':'<path d="M8 13V6.5a1.5 1.5 0 0 1 3 0V12M11 11V5a1.5 1.5 0 0 1 3 0v6M14 11V6.5a1.5 1.5 0 0 1 3 0V14a6 6 0 0 1-6 6h-.5a6 6 0 0 1-4.6-2.2L4 15.2a1.5 1.5 0 0 1 2.3-1.9L8 15"/>',
'↻':'<path d="M19 12a7 7 0 1 1-2.1-5"/><path d="M19 4v4h-4"/>',
'⤓':'<path d="M12 4v12M7 11l5 5 5-5M6 20h12"/>',
'→':'<path d="M4 12h14M13 6l6 6-6 6"/>',
'↗':'<path d="M6 18 18 6M9 6h9v9"/>',
'↘':'<path d="M6 6 18 18M18 9v9H9"/>'};
const icoSvg=c=>`<svg viewBox="0 0 24 24">${ICO[c]||ICO['▲']}</svg>`;
function buildButtons(){const sc=G.sc;
  updateRoleUi();
  const pr=$('prompt');
  pr.querySelector('.a').textContent='';
  const lb=sc.labels;document.querySelectorAll('#actRow .cb').forEach(b=>{const l=lb[b.dataset.c];b.classList.toggle('hidden',!l);if(l){b.querySelector('.ar').innerHTML=icoSvg(l[0]);b.querySelector('.lb').textContent=l[1];}});
  const defMark=!!(sc.spots&&role('M')&&!sc.noMark&&!(HARD[G.level-1]?.mark&&!G.replay));
  const training=G.match?.format==='training';
  pr.classList.toggle('showHint',defMark||training);
  $('promptB').innerHTML=defMark?'<i class="cydot"></i>Gegenspieler':'';}
function setControls(on){const cont=$('controls');cont.classList.toggle('live',on&&!G.replay);cont.querySelectorAll('.cb').forEach(b=>{b.disabled=!on||G.replay;b.classList.remove('hint');});}
function updateHud(){updateRoleUi();if(G.match)return matchHud();$('hRound').innerHTML=`${posBadge(G.pos)}${G.mode===5?'5:5':'4:4'} · ${Math.min(G.round,G.rounds)}/${G.rounds}`;$('hScore').textContent=G.score;$('hStreak').innerHTML=svgI('flame','fill')+' '+G.streak;drawBoard();}
let bannerT=null;
function showBanner(t,s){$('bnT').textContent=t;$('bnS').textContent=s||'';$('bnS').classList.toggle('hidden',!s);const b=$('banner');b.classList.add('show');clearTimeout(bannerT);bannerT=setTimeout(()=>b.classList.remove('show'),1500);}
function flash(t,col){const f=$('flash');f.textContent=t;f.style.color=col;f.classList.remove('go');void f.offsetWidth;f.classList.add('go');}
function bestKey(){return'pgt4_best_'+G.pos+'_'+G.mode+'_'+G.level+'_'+G.plays.slice().sort().join('')+(G.noLimit?'_l':'');}
function refreshBest(){const v=+(store.get(bestKey())||0);$('bestTxt').textContent=v?`Dein Rekord mit diesen Einstellungen: ${v} Punkte`:'';}
function selGroup(id,attr,cb){document.querySelectorAll(`#${id} .lvb`).forEach(b=>b.onclick=()=>{document.querySelectorAll(`#${id} .lvb`).forEach(x=>x.classList.remove('sel'));b.classList.add('sel');cb(b.dataset[attr]);refreshBest();});}
function markSel(id,attr,v){document.querySelectorAll(`#${id} .lvb`).forEach(x=>x.classList.toggle('sel',x.dataset[attr]===String(v)));}
function renderPlayChips(){const el=$('plays');el.innerHTML='';G.plays=playsOf(G.pos);
  G.plays.forEach(k=>{const b=document.createElement('button');b.className='chip sel';b.dataset.p=k;b.innerHTML='<span class="ck"></span>';b.append(SHORT[k]||PLAYS[k].name);b.title=PLAYS[k].name;
    b.onclick=()=>{const on=b.classList.contains('sel');if(on&&el.querySelectorAll('.chip.sel').length===1)return;b.classList.toggle('sel');G.plays=[...el.querySelectorAll('.chip.sel')].map(x=>x.dataset.p);refreshBest();playsSum();};el.appendChild(b);});playsSum();}
function playsSum(){const all=playsOf(G.pos).length,n=G.plays.length;$('playsSum').textContent=n>=all?`· alle ${all}`:`· ${n} von ${all}`;}
$('playsTog').onclick=()=>{const t=$('playsTog'),open=t.getAttribute('aria-expanded')!=='true';t.setAttribute('aria-expanded',open);$('plays').classList.toggle('hidden',!open);};
document.querySelectorAll('.pico').forEach(e=>e.innerHTML=posIcon(e.dataset.pos));
selGroup('lvl','l',v=>G.level=+v);
function modeForAge(age){return age==='U10'?4:5;}
function showAge(age){
  basketMount.position.y=(age==='U14'?3.05:2.60)-rimG.position.y;
  // Pfosten steht fest (Fuß bei 0,9 m) und endet knapp über dem Arm, der mit dem Korb hoch- und runterfährt
  const top=3.65+basketMount.position.y,h=top-.9;basketPost.scale.y=h/3.4;basketPost.position.y=.9+h/2;syncFarHoop();
  // Altersklasse bestimmt die Spielform: U10 4 gegen 4, ab U12 5 gegen 5
  G.mode=modeForAge(age);store.set('pgt_mode',String(G.mode));
  for(const id of ['age','wAge']){
    markSel(id,'age',age);
    for(const button of $(id).querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.dataset.age===age));
  }
}
for(const id of ['age','wAge'])selGroup(id,'age',age=>{
  PROFILE.age=age;saveProf();showAge(age);
  if(G.phase==='menu'){renderHomework();computeFit();demo();}
});
selGroup('pos','v',v=>{G.pos=v;store.set('pgt_pos',v);renderPlayChips();demo();});
{showAge(PROFILE.age);
 const p=store.get('pgt_pos');if(p&&POS[p])G.pos=p;markSel('pos','v',G.pos);renderPlayChips();}
const venueSelect=$('venue');
// Spielort: sichtbar sind zwei Tasten (#venueSeg), das Auswahlfeld #venue bleibt die Quelle (Tests setzen value + change)
function venueSeg(){document.querySelectorAll('#venueSeg .vbtn').forEach(b=>{const on=b.dataset.venue===venueSelect.value;b.classList.toggle('sel',on);b.setAttribute('aria-pressed',String(on));});}
document.querySelectorAll('#venueSeg .vbtn').forEach(b=>b.onclick=()=>{if(venueSelect.value===b.dataset.venue)return;venueSelect.value=b.dataset.venue;venueSelect.dispatchEvent(new Event('change'));});
venueSelect.value=venue;venueSeg();
if(venue==='club')loadClubHall();
venueSelect.onchange=()=>{
  venueSeg();
  venue=venueSelect.value;
  store.set('pgt_venue',venue);
  venueStatus('');
  setClubHall(venue==='club');
  if(venue==='club'&&!clubHall)loadClubHall();
};
$('noLimit').onchange=e=>{G.noLimit=e.target.checked;refreshBest();};
$('tipsBtn').onclick=()=>$('tips').classList.remove('hidden');$('tipsInfo').onclick=()=>{$('tips').classList.add('hidden');$('coachBtn').click();coachTab('in');};$('tipsClose').onclick=$('tipsX').onclick=()=>$('tips').classList.add('hidden');
document.querySelectorAll('#tipTabs .lvb').forEach(b=>b.onclick=()=>{document.querySelectorAll('#tipTabs .lvb').forEach(x=>x.classList.toggle('sel',x===b));document.querySelectorAll('.tpane').forEach(p=>p.classList.toggle('on',p.dataset.t===b.dataset.t));});
function confetti(n){const fx=$('fx'),cols=['#ffc83d','#2ecc71','#4a86ff','#ff8a3d','#ff5a8a','#fff'];
  for(let i=0;i<n;i++){const d=document.createElement('i');d.className='cf';const a=Math.random()*Math.PI*2,v=120+Math.random()*260;
    d.style.cssText=`left:${50+(Math.random()-.5)*20}%;top:30%;background:${cols[i%cols.length]};--dx:${Math.cos(a)*v}px;--dy:${Math.sin(a)*v*.7+260}px;--r:${(Math.random()-.5)*900}deg;animation-delay:${Math.random()*.12}s`;
    fx.appendChild(d);setTimeout(()=>d.remove(),1600);}}
function vib(p){try{navigator.vibrate&&navigator.vibrate(p);}catch(e){}}
function ptsPop(t){const e=$('ptsPop');e.textContent=t;e.classList.remove('go');void e.offsetWidth;e.classList.add('go');}
let waitingForVenue=false;
// Querformat-Hinweis: höchstens einmal am Tag (pro Gerät) beim Spielstart im Hochformat. Nicht blockierend,
// blendet sich nach ein paar Sekunden aus und sofort, sobald das Handy gedreht wird oder es zurück ins Menü geht.
const ROT_KEY='pgt_rothint',rotMQ=(()=>{try{return matchMedia('(orientation:portrait)');}catch(e){return null;}})();
let rotTimer=0;
function rotHide(){const el=$('rotHint');clearTimeout(rotTimer);if(el.classList.contains('hidden'))return;
  el.classList.remove('show');rotTimer=setTimeout(()=>el.classList.add('hidden'),500);}
function rotHint(){
  if(!rotMQ||!rotMQ.matches||(!MOBILE&&innerWidth>600))return;
  const d=new Date(),day=d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate();
  if(store.get(ROT_KEY)===day)return;
  store.set(ROT_KEY,day);
  const el=$('rotHint');clearTimeout(rotTimer);el.classList.remove('hidden');
  requestAnimationFrame(()=>requestAnimationFrame(()=>el.classList.add('show')));
  rotTimer=setTimeout(rotHide,5500);}
if(rotMQ){const f=()=>{if(!rotMQ.matches)rotHide();};rotMQ.addEventListener?rotMQ.addEventListener('change',f):rotMQ.addListener&&rotMQ.addListener(f);}
async function newGame(format=null){
  if(waitingForVenue)return;
  ac();
  if(venue==='club'&&!kickComparison&&!clubHall&&clubHallPending){
    // Die Halle lädt noch: Taste zeigt das an, nach höchstens 8 s geht es in der Arena los.
    waitingForVenue=true;
    const btn=$('startBtn'),label=btn.innerHTML;
    btn.disabled=true;btn.textContent='Halle lädt …';
    await Promise.race([clubHallPending,new Promise(r=>setTimeout(r,8000))]);
    btn.disabled=false;btn.innerHTML=label;
    waitingForVenue=false;
    if(!clubHall)venueStatus('Die Vereinshalle lädt noch. Diese Runde spielst du in der Arena.');
  }
  if(!kickComparison)setClubHall(venue==='club');
  if(typeof format==='string')return startMatch(format);
  G.round=0;G.score=0;G.streak=0;G.bestStreak=0;G.results=[];G.win=WIN[G.level-1];G.bag=makeBag();
  $('menu').classList.add('hidden');$('summary').classList.add('hidden');$('hud').classList.remove('hidden');$('bottom').classList.remove('hidden');setControls(false);startRound();rotHint();}
function showKickSwitch(){
  if(!kickComparison||G.replay||(HALL_COMPARE&&!clubHall))return;
  const before=kickComparison.version==='before',button=$('kickSwitch');
  button.textContent=HALL_COMPARE?(before?'Vereinshalle zeigen':'Arena zeigen'):(before?'Nachher ansehen':'Vorher ansehen');
  button.classList.remove('hidden');
}
$('kickSwitch').onclick=()=>{
  if(!kickComparison||G.replay||(G.phase!=='decide'&&!hallShotPaused))return;
  const {seed,play,variant}=G.sc;
  kickComparison.version=kickComparison.version==='before'?'after':'before';
  if(HALL_COMPARE){
    setClubHall(kickComparison.version==='after');
    showKickSwitch();
  }else{
    G.sc=buildScenario(seed,play,variant);
    beginApproach();
  }
};
$('hallContinue').onclick=()=>{clearHallShotPause();$('quitBtn').focus();};
function startKickComparison(version){
  const saved={};
  for(const key of ['level','mode','rounds','pos','noLimit'])saved[key]=G[key];
  kickComparison={version,saved};
  if(HALL_COMPARE)setClubHall(version==='after');
  $('hud').classList.add('comparing');
  Object.assign(G,{level:1,mode:4,rounds:HALL_COMPARE?1:2,pos:'pg',noLimit:true});
  $('kickCompare').close();newGame();
}
$('kickBefore').onclick=()=>startKickComparison('before');
$('kickAfter').onclick=()=>startKickComparison('after');
$('startBtn').onclick=newGame;$('againBtn').onclick=()=>{if(G.task){openHomeworkStart(G.task);return;}if(G.nextLv){G.level=G.nextLv;G.nextLv=0;markSel('lvl','l',G.level);refreshBest();}newGame();};$('menuBtn').onclick=toMenu;$('quitBtn').onclick=toMenu;$('fbMenu').onclick=toMenu;$('lgBtn').onclick=()=>{$('lgd').classList.remove('hidden');$('lgBtn').classList.add('hidden');};
function toMenu(){if(guide)exitGuide();if(G.match)leaveMatch();endInspection();hush();rotHide();
  if(kickComparison){
    Object.assign(G,kickComparison.saved);kickComparison=null;
    clearHallShotPause();
    $('hud').classList.remove('comparing');$('kickCompare').showModal();
  }
  setClubHall(venue==='club');
  if(G.theme){G.task=null;renderHomework();G.theme=null;G.rounds=10;const sp=store.get('pgt_pos');G.pos=sp&&POS[sp]&&sp!=='mix'?sp:'pg';markSel('pos','v',G.pos);renderPlayChips();}
  if(G.first){G.first=false;G.rounds=10;}
  tape(false);G.phase='menu';G.timers=[];renderStrip();endCam();G.ts=1;G.slowT=0;['summary','feedback','hud','bottom'].forEach(i=>$(i).classList.add('hidden'));$('menu').classList.remove('hidden');clearBubbles();$('vig').classList.remove('on');refreshBest();demo();drawBoard();}
$('nextBtn').onclick=()=>{if(G.match)return nextPossession();if(G.quiz)return quizNudge();$('feedback').classList.add('hidden');if(G.round<G.rounds)startRound();else if(kickComparison)toMenu();else showSummary();};
$('replayBtn').onclick=()=>playGuide();
$('guideSkip').onclick=exitGuide;
$('guideRetry').onclick=()=>playGuide(true);
$('guidePause').onclick=()=>{
  guide.paused=!guide.paused;
  $('guidePause').textContent=guide.paused?'Fortsetzen':'Pause';
};
const mb=$('muteBtn'),mbI=()=>mb.innerHTML=svgI(muted?'mute':'sound');mbI();mb.onclick=()=>{muteField(!muted);store.set('pgt_mute',muted?'1':'0');mbI();ac();};
// Sprache an/aus: in der Kopfzeile und im Fragekasten der Auswertung (auf dem Handy verdeckt die Auswertung die Kopfzeile)
const vbs=[$('voiceBtn'),$('fbVoice')],vbI=()=>vbs.forEach(b=>{b.innerHTML=svgI(voiceOn?'voice':'voiceoff');b.classList.toggle('off',!voiceOn);});vbI();
vbs.forEach(b=>b.onclick=()=>{voiceOn=!voiceOn;store.set('pgt_voice',voiceOn?'1':'0');vbI();hush();ac();
  if(voiceOn&&G.phase==='feedback'&&G.quiz)say([G.quiz.v||G.quiz.t,'Tippe auf der Karte auf den richtigen Punkt.'],.1);});
document.querySelectorAll('#actRow .cb').forEach(b=>b.addEventListener('pointerdown',pressBtn));
addEventListener('keydown',e=>{
  if(G.match?.paused||e.target?.closest('#matchSteps,#matchEnd'))return;
  if(e.target&&e.target.tagName==='INPUT')return;
  if(G.phase==='feedback'&&e.key==='Enter'&&e.repeat){e.preventDefault();return;}
  if(G.phase==='feedback'&&G.quiz){
    const q=G.quiz;
    if(['ArrowLeft','ArrowUp','ArrowRight','ArrowDown'].includes(e.key)){
      e.preventDefault();
      const far=miniFar(),visible=G.snap.filter(p=>far||p.z>=-10.8).sort((a,b)=>a.x-b.x||a.z-b.z);
      const step=e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:1;
      const i=visible.findIndex(p=>p.role===q.cursor);
      const next=i<0?(step>0?0:visible.length-1):(i+step+visible.length)%visible.length;
      const selected=visible[next];
      q.cursor=selected.role;
      const team=selected.team===Hd.team?'Dein Team':'Gegnerisches Team';
      $('fbQs').textContent=team+' · Nr. '+selected.num+' · Mit Enter bestätigen.';
      drawMini(G.choice,{quiz:true,hl:q.cursor});return;
    }
    if(e.key==='Enter'&&q.cursor){e.preventDefault();quizReveal(q.cursor===q.r);return;}
  }
  if(G.phase==='decide'&&!G.replay){let c=null;const lb=G.sc.labels,bc=hasBallControls(G.sc);if(e.key==='ArrowUp'&&(lb.drive||hoopDrive(G.sc)))c='drive';else if(e.key===' '&&bc)c=shotChoice(G.sc);else if((e.key===' '||e.key==='ArrowDown')&&lb.shot)c='shot';else if(e.key==='ArrowDown'&&bc)c=shotChoice(G.sc);else if(G.sc.spots&&/^[abc]$/i.test(e.key)){const sp=G.sc.spots.find(p=>p.id===e.key.toUpperCase());if(sp)c='spot:'+sp.id;}else if(/^[1-5]$/.test(e.key)){if(G.sc.spots){const sp=G.sc.spots[+e.key-1];if(sp)c='spot:'+sp.id;}else{const p=players.find(q=>q.sel&&q.key===+e.key);if(p)c='pass:'+p.role;}}
    if(c){e.preventDefault();resolve(c);}}
  else if(G.phase==='feedback'&&(e.key==='Enter'||e.key===' ')){e.preventDefault();$('nextBtn').click();}});
addEventListener('resize',()=>{computeFit();if(camMode)camMode.snap=true;if(CARD.on)cardSize();if(bubbles.length){posMe();posBubbles(true);}drawGuide();});

// ================= Willkommen (erster Start) =================
const WEL={pos:'pg',g:'',autoHair:false};
function maybeWelcome(){receiveHomework();startMembership();
  if(store.get('pgt_welcome')||PROFILE.games){showInvitation();return;}
  $('wCoach').classList.toggle('hidden',!!incomingTask||hasInvitation());
  if(hasInvitation()){
    $('wGo').lastChild.textContent='ZUM TEAM';
    $('welcome').querySelector('.wl-form .note').textContent='Wähle deinen Spitznamen. Danach kannst du dem Team ohne Konto beitreten.';
  }
  if(incomingTask){
    $('wGo').lastChild.textContent='HAUSAUFGABE';
    $('welcome').querySelector('.wl-form .note').textContent=taskTitle(incomingTask)+' · '+incomingTask.r+' Runden · '+LVN[incomingTask.l-1];
  }
  $('wName').value=store.get('pgt_name')||'';WEL.pos=G.pos==='mix'?'pg':G.pos;markSel('wPos','v',WEL.pos);welJersey();
  const g=PROFILE.g||GURL;markSel('wG','v',g);if(g&&g!==PROFILE.g)welG(g);$('welcome').classList.remove('hidden');}
// Mädchen/Jungen: sofort umstellen (Texte, Figuren im Hintergrund); Mädchen bekommen als Start-Frisur einen Zopf
function welG(g){WEL.g=g;markSel('wG','v',g);
  if(g==='w'&&PROFILE.hair===0){PROFILE.hair=2;WEL.autoHair=true;}else if(g==='m'&&WEL.autoHair&&PROFILE.hair===2){PROFILE.hair=0;WEL.autoHair=false;}
  PROFILE.g=g;setGirl(g==='w');if(G.phase==='menu')demo();}
document.querySelectorAll('#wG .lvb').forEach(b=>b.onclick=()=>welG(b.dataset.v));
function welJersey(){$('wjName').textContent=cleanName($('wName').value).toUpperCase();$('wjNum').textContent=PROFILE.num;$('wNum').textContent=PROFILE.num;}
$('wName').addEventListener('input',welJersey);
$('wName').addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter')$('wName').blur();});
$('wNumM').onclick=()=>{PROFILE.num=(PROFILE.num+99)%100;welJersey();};
$('wNumP').onclick=()=>{PROFILE.num=(PROFILE.num+1)%100;welJersey();};
document.querySelectorAll('#wPos .lvb').forEach(b=>b.onclick=()=>{WEL.pos=b.dataset.v;markSel('wPos','v',WEL.pos);});
function welDone(){const n=cleanName($('wName').value);if(n)store.set('pgt_name',n);saveProf();store.set('pgt_welcome','1');$('welcome').classList.add('hidden');
  G.pos=WEL.pos;store.set('pgt_pos',G.pos);markSel('pos','v',G.pos);renderPlayChips();renderStrip();refreshBest();}
$('wSkip').onclick=()=>{welDone();showInvitation();demo();};
$('wGo').onclick=()=>{welDone();if(showInvitation())return;if(incomingTask){openHomeworkStart(incomingTask);return;}
  G.level=1;markSel('lvl','l',1);G.noLimit=true;$('noLimit').checked=true;G.rounds=5;G.first=true;newGame();};


// ================= Spieler: mehrere pro Gerät =================
// Verzeichnis der Spieler auf diesem Gerät (nur Anzeige): [{id,uid,name,num,xp,g}]
function regList(){let l=[];try{l=JSON.parse(store.get('pgt_players')||'[]')||[]}catch(e){}return Array.isArray(l)?l:[];}
function regSave(l){store.set('pgt_players',JSON.stringify(l));}
function regSync(){const l=regList(),P=PROFILE,e={id:CUR,uid:P.uid,name:store.get('pgt_name')||'',num:P.num,xp:P.xp,g:P.games};
  const i=l.findIndex(x=>x.id===CUR);if(i<0){if(!e.name&&!e.g&&l.length)return;l.push(e);}else l[i]=e;regSave(l);}
const isEmptyMe=()=>!PROFILE.games&&!store.get('pgt_name')&&!store.get('pgt_membership')&&!homework.length;
function useSlot(id){CUR=id;try{localStorage.setItem('pgt_cur',id)}catch(e){}}
function reloadAs(id){useSlot(id);sess.set('pgt_picked','1');try{history.replaceState(null,'',location.pathname+location.search+(hasInvitation()?location.hash:''))}catch(e){}location.reload();}
function newSlotId(){const used=new Set(regList().map(x=>x.id));let id;do{id=Math.random().toString(36).slice(2,8)}while(used.has(id));return id;}
function slotKeys(id){const suf=id?'@'+id:'';return store.keys().filter(k=>{const m=/^(.*?)(@[a-z0-9]+)?$/.exec(k);return PER.test(m[1])&&(m[2]||'')===suf;});}
function newPlayer(){if(isEmptyMe()){store.del('pgt_welcome');reloadAs(CUR);return;}reloadAs(newSlotId());}
// Spieler wählen
function lvlName(xp){return lvlOf(xp||0).name;}
function jerseyHTML(num){return`<span class="ps-num"><svg viewBox="0 0 24 24"><path d="M8.5 3c.4 1.9 1.7 3 3.5 3s3.1-1.1 3.5-3H18c0 3 .8 5 2 6v12H4V9c1.2-1 2-3 2-6z"/></svg><b>${num}</b></span>`;}
// Liste der Spieler (beim Start in „Wer spielt?“ und im Profil): Antippen wechselt per Neuladen
function whoRows(el,cur,swipe){regSync();el.innerHTML='';
  regList().forEach(e=>{const b=document.createElement('button');b.className='wp'+(e.id===CUR?' sel':'');
    b.innerHTML=jerseyHTML(e.num)+`<span><b class="nm"></b><small>${lvlName(e.xp)} · ${e.g===1?'1 Spiel':(e.g||0)+' Spiele'}</small></span>`+(e.id===CUR?'<em class="wpme">Spielt gerade</em>':'');b.querySelector('.nm').textContent=e.name||'Ohne Namen';
    b.onclick=()=>{if(b.dataset.sw){delete b.dataset.sw;return;}if(e.id===CUR){cur();return;}reloadAs(e.id);};
    if(swipe)el.appendChild(wpSwipe(b,e,()=>whoRows(el,cur,swipe)));else el.appendChild(b);});}
// Profil: Spieler nach links wischen → „Entfernen“, dann „Sicher?“ (zweites Tippen) → vom Gerät und aus dem Konto
const WP_W=112;let WP_OPEN=null;
function wpSwipe(b,e,redraw){const w=document.createElement('div');w.className='wpw';
  const d=document.createElement('button');d.className='wpdel';d.type='button';d.tabIndex=-1;
  const lab=t=>{d.innerHTML=`<svg class="i"><use href="#i-trash"/></svg><span>${t}</span>`;};lab('Entfernen');
  w.append(d,b);let x0=0,y0=0,dx=0,on=false,drag=false,open=false,arm=0;
  const set=(x,anim)=>{b.style.transition=anim?'transform .2s ease':'none';b.style.transform=x?`translateX(${x}px)`:'';};
  const shut=()=>{open=false;arm=0;lab('Entfernen');d.classList.remove('arm');set(0,true);if(WP_OPEN===shut)WP_OPEN=null;};
  b.addEventListener('pointerdown',ev=>{if(ev.button)return;x0=ev.clientX;y0=ev.clientY;dx=0;on=true;drag=false;});
  b.addEventListener('pointermove',ev=>{if(!on)return;const mx=ev.clientX-x0,my=ev.clientY-y0;
    if(!drag){if(Math.abs(mx)<10||Math.abs(mx)<Math.abs(my)*1.3){if(Math.abs(my)>10)on=false;return;}
      drag=true;if(WP_OPEN&&WP_OPEN!==shut)WP_OPEN();try{b.setPointerCapture(ev.pointerId)}catch(_){}}
    dx=clamp((open?-WP_W:0)+mx,-WP_W-30,0);set(dx);});
  const up=()=>{if(!on)return;on=false;if(!drag)return;b.dataset.sw='1';setTimeout(()=>delete b.dataset.sw,350);
    if(dx<-WP_W/2){open=true;set(-WP_W,true);WP_OPEN=shut;}else shut();};
  b.addEventListener('pointerup',up);b.addEventListener('pointercancel',up);
  b.addEventListener('click',ev=>{if(open&&!b.dataset.sw){ev.stopImmediatePropagation();shut();}},true);
  d.onclick=async()=>{if(!open)return;
    if(Date.now()-arm>4000){arm=Date.now();d.classList.add('arm');lab('Sicher?');return;}
    d.disabled=true;lab('…');const r=await delPlayer(e.id);
    if(r!==true){d.disabled=false;arm=0;d.classList.remove('arm');lab('Entfernen');if(typeof accSay==='function')accSay(r);return;}
    if(typeof accSay==='function')accSay(`${e.name||'Der Spieler'} ist entfernt.`,true);WP_OPEN=null;redraw();if(typeof accHome==='function'&&ACC_P==='home')accHome();};
  return w;}
function openWho(first){whoRows($('whoList'),closeWho);$('whoX').classList.toggle('hidden',!!first);$('who').classList.remove('hidden');}
function closeWho(){$('who').classList.add('hidden');sess.set('pgt_picked','1');maybeWelcome();}
$('whoX').onclick=closeWho;$('whoNew').onclick=newPlayer;
// Spielerdaten kompakt (für das Konto, siehe js/account.js)
const POSK=['pg','wing','center','def','mix'],CATK=['pass','drive','shot','off','def'];
// packObj: Spielerdaten kompakt (auch für das Konto, siehe js/account.js); P/n/p/m = Profil, Name, Position, Spielform
function packObj(P=PROFILE,n=store.get('pgt_name')||'',p=store.get('pgt_pos')||'pg',m=+(store.get('pgt_mode')||4)){
  return{v:1,u:P.uid,n,p,m,
    d:[P.num,P.skin,P.hair,P.hairC,P.games,P.rounds,P.correct,Math.round(P.rtS*10),P.rtN,P.best,P.xp,P.saved||0],
    c:CATK.map(k=>P.cat[k]||[0,0]),o:POSK.filter(k=>P.pos[k]).map(k=>POSK.indexOf(k)).join(''),
    b:BADGES.reduce((a,b,i)=>P.badges[b.id]?a+2**i:a,0),z:P.lz,g:P.g||'',age:P.age,t:P.mt||0};}
function unpackObj(o){try{
  if(!o||o.v!==1||!Array.isArray(o.d)||o.d.length<11)return null;
  const n=(i,max)=>clamp(Math.round(+o.d[i]||0),0,max),pr=a=>Array.isArray(a)?[clamp(+a[0]|0,0,1e6),clamp(+a[1]|0,0,1e6)]:[0,0];
  const P={num:n(0,99),skin:n(1,SKINC.length-1),hair:n(2,HAIRS.length-1),hairC:n(3,HAIRC.length-1),games:n(4,1e6),rounds:n(5,1e7),correct:n(6,1e7),
    rtS:n(7,1e8)/10,rtN:n(8,1e7),best:n(9,1e4),xp:n(10,1e8),saved:n(11,1e6),cat:{},pos:{},badges:{},lz:{},uid:String(o.u||'').replace(/[^a-z0-9]/g,'').slice(0,12)||Math.random().toString(36).slice(2,10)};
  CATK.forEach((k,i)=>P.cat[k]=pr(o.c&&o.c[i]));String(o.o||'').split('').forEach(i=>{if(POSK[+i])P.pos[POSK[+i]]=1;});
  const bm=+o.b||0;BADGES.forEach((b,i)=>{if(Math.floor(bm/2**i)%2)P.badges[b.id]=Date.now()-i;});
  if(o.z&&typeof o.z==='object')Object.keys(LZ).forEach(k=>{if(o.z[k])P.lz[k]=pr(o.z[k]);});
  if(o.g==='w'||o.g==='m')P.g=o.g;
  if(['U10','U12','U14'].includes(o.age))P.age=o.age;
  P.mt=clamp(+o.t||0,0,4e12);
  return{P,name:cleanName(o.n),pos:POS[o.p]&&o.p!=='mix'?o.p:'pg',mode:o.m===5?5:4};}catch(e){return null;}}
// QR-Code (Gerät hinzufügen, js/account.js): Bibliothek erst bei Bedarf von jsDelivr
function loadQR(){return window.qrcode?Promise.resolve():new Promise((ok,no)=>{const sc=document.createElement('script');sc.src='https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js';sc.onload=ok;sc.onerror=no;document.head.appendChild(sc);});}
function drawQR(cv,url){const g=cv.getContext('2d');
  return loadQR().then(()=>{const q=window.qrcode(0,'M');q.addData(url);q.make();const n=q.getModuleCount(),m=4,sz=cv.width,c=sz/(n+2*m);
    g.fillStyle='#fff';g.fillRect(0,0,sz,sz);g.fillStyle='#0c1222';for(let r=0;r<n;r++)for(let k=0;k<n;k++)if(q.isDark(r,k))g.fillRect(Math.floor((k+m)*c),Math.floor((r+m)*c),Math.ceil(c),Math.ceil(c));});}
$('pcWho').onclick=()=>{closeCard();openAcct();};
$('sSave').onclick=()=>{PROFILE.saved=PROFILE.games;saveProf();openAcct();};
$('wHave').onclick=()=>{$('welcome').classList.add('hidden');if(onlineOn())openAcct();else openWho(false);};
// Spieler entfernen: aus dem Konto (dann auch auf allen anderen Geräten) und von diesem Gerät.
// true = erledigt, sonst Text für die Meldung. Beim aktuellen Spieler wird neu geladen.
async function delPlayer(id){
  try{await forgetPlayer(JSON.parse(lsGet('pgt_membership',id)||'null'));}
  catch(e){return 'Bitte mit Internet erneut versuchen.';}
  if(accOn()){if(id===CUR){clearTimeout(ACC_T);ACC_T=0;ACC_BUSY=true;} // kein verspätetes Hochladen mehr
    const uid=slotProf(id).uid;
    try{await fsReq('DELETE',`accounts/${ACC.uid}/players/${uid}`);const k=accKnown();delete k[uid];accKnownSet(k);}
    catch(e){if(id===CUR)ACC_BUSY=false;return 'Ohne Internet geht das gerade nicht. Probier es später noch mal.';}}
  removeSlot(id);
  if(id===CUR){const l=regList();reloadAs(l.length?l[0].id:newSlotId());}
  return true;}
let delArm=0;$('pcDel').onclick=async()=>{if(Date.now()-delArm>3000){delArm=Date.now();$('pcDel').textContent=accOn()?'Wirklich entfernen, auch aus dem Konto? Nochmal tippen':'Wirklich entfernen? Nochmal tippen';return;}
  $('pcDel').textContent='Wird entfernt …';const r=await delPlayer(CUR);
  if(r!==true){delArm=0;$('pcDel').textContent='Ohne Internet geht das gerade nicht. Später noch mal tippen';}};
// Browser bitten, die Daten nicht automatisch zu löschen (einmal pro Gerät, nach dem ersten Spiel)
function askPersist(){try{if(navigator.storage&&navigator.storage.persist&&!store.get('pgt_persist')){store.set('pgt_persist','1');navigator.storage.persisted().then(p=>p||navigator.storage.persist()).catch(()=>{});}}catch(e){}}
// Erinnerung in der Auswertung: Spieler sichern
function needSave(){const P=PROFILE;if(!onlineOn()||accOn())return false;return P.saved?P.games-P.saved>=5:P.games>=2;}
function startFlow(){if(accLanding()){accLabel();return;}accStart();
  if(assistantLanding()||pairLanding())return;
  // alte Spieler-Links (#s=…) gibt es nicht mehr
  if(location.hash.includes('s='))try{history.replaceState(null,'',location.pathname+location.search)}catch(e){}
  if(regList().length>1&&!sess.get('pgt_picked')){openWho(true);return;}
  maybeWelcome();}

// ================= Demo im Menü =================
function demo(){let ps=playsOf(G.pos);if(!ps.length)ps=playsOf('pg');const p=pick(ps);const v=pick(PLAYS[p].vars(G.mode,1));G.sc=buildScenario((Math.random()*1e9)|0,p,v);G.t=0;
  players.forEach(p=>{if(p.path)p.path.rollOut=false;}); // im Menü geht es nach dem Anlauf nicht weiter: normal abbremsen
  computeFit();camDir=startDir();updCam(0,true);}
function startDir(){const sc=G.sc;if(sc.camFix)return{x:sc.camFix.dx,z:sc.camFix.dz};const d0=Math.hypot(Hd.x,Hd.z);return d0<3.5?{x:sc.dir.x,z:sc.dir.z}:{x:-Hd.x/d0,z:-Hd.z/d0};}


// Verdeckte Menüs dürfen beim Tabben und im Screenreader nicht erreichbar sein.
{
  const layers=[...document.querySelectorAll('.overlay')];
  const syncDialogs=()=>{
    const active=layers.filter(el=>!el.classList.contains('hidden'));
    const top=active.includes($('unlock'))?$('unlock'):active.at(-1);
    for(const el of layers)el.inert=el!==top&&active.includes(el);
  };
  const observer=new MutationObserver(syncDialogs);
  for(const el of layers)observer.observe(el,{attributes:true,attributeFilter:['class']});
  syncDialogs();
}
