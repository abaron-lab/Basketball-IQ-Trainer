// App installieren: Taste im Menü und Hinweis im Browser (Android über beforeinstallprompt, iPhone/iPad mit Anleitung).
// Der Hinweis erscheint nur, solange die Seite im Browser läuft und nicht vom Home-Bildschirm gestartet wurde.
// Weggeklickt merkt sich das Gerät den Zeitpunkt in pgt_install_hint (für alle Spieler); nach HINT_PAUSE (etwa
// einmal am Tag) kommt er beim nächsten Start wieder. Bis dahin steht unten im Menü die Taste „App installieren“.
(()=>{
  const apple=/iPhone|iPad|iPod/.test(navigator.userAgent)||
    (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const android=navigator.userAgentData?.platform==='Android'||/Android/.test(navigator.userAgent);
  if(!apple&&!android)return;

  const HINT_KEY='pgt_install_hint',HINT_PAUSE=20*3600e3;
  const button=document.getElementById('installBtn');
  const help=document.getElementById('installHelp');
  const hint=document.getElementById('installHint');
  const hintGo=document.getElementById('installHintGo');
  const hintText=document.getElementById('installHintTxt');
  const displayMode=matchMedia('(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)');
  let installPrompt=null,installed=false,hintClosed=false;
  try{
    const closedAt=+localStorage.getItem(HINT_KEY);
    hintClosed=closedAt>0&&Date.now()-closedAt<HINT_PAUSE;
  }catch{}
  // Im iframe (claude.ai-Artifact) lässt sich nichts installieren.
  let framed=false;
  try{framed=window.top!==window;}catch{framed=true;}

  const inApp=()=>installed||displayMode.matches||navigator.standalone===true;
  const reflectInstalled=()=>{
    const app=inApp(),showHint=!app&&!hintClosed&&!framed;
    hint.classList.toggle('hidden',!showHint);
    // Solange der Hinweis da ist, braucht es die Taste nicht doppelt.
    button.classList.toggle('hidden',app||showHint);
    hintGo.textContent=installPrompt?'Installieren':'So geht’s';
    if(app&&help.open)help.close();
  };
  if(apple)hintText.innerHTML='<b>Als App spielen:</b> <b>Teilen</b> <svg class="i" aria-hidden="true"><use href="#i-share"/></svg> und dann <b>Zum Home-Bildschirm</b>.';
  const markInstalled=()=>{installed=true;installPrompt=null;reflectInstalled();};
  displayMode.addEventListener('change',reflectInstalled);
  window.addEventListener('appinstalled',markInstalled);
  if(android)window.addEventListener('beforeinstallprompt',event=>{
    event.preventDefault();
    installPrompt=event;
    reflectInstalled();
  });
  document.getElementById(apple?'installApple':'installAndroid').classList.remove('hidden');
  reflectInstalled();

  const install=async el=>{
    if(installPrompt){
      const prompt=installPrompt;
      installPrompt=null;
      el.disabled=true;
      try{
        await prompt.prompt();
        if((await prompt.userChoice).outcome==='accepted')markInstalled();
        else reflectInstalled();
        return;
      }catch{
        // Wenn der Browser den Dialog nicht öffnen kann, bleiben die manuellen Schritte verfügbar.
      }finally{
        el.disabled=false;
      }
    }
    if(!inApp())help.showModal();
  };
  button.addEventListener('click',()=>install(button));
  hintGo.addEventListener('click',()=>install(hintGo));
  document.getElementById('installHintX').addEventListener('click',()=>{
    hintClosed=true;
    try{localStorage.setItem(HINT_KEY,String(Date.now()));}catch{}
    reflectInstalled();
  });
})();
