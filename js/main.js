// Spielschleife (update/draw), Bildeffekte, Leistungsanpassung, Start und Test-Haken.
// Teil des Spiels: Alle Dateien in js/ sind normale Skripte (kein Build), Reihenfolge wie in index.html.

// ================= Loop =================
let last=performance.now(),clock=0,gclock=0;
// Zuspiel im Anlauf: Der Ball kommt zur geplanten Zeit t1 an. Er fliegt aber nur so lange, wie ein Pass dieser Länge braucht
// (passT), der Passgeber spielt ihn also erst kurz vorher (früher dauerte jeder Pass t1−t0 ≈ 1 s, auch über 5 m).
function feedBall(sc){
  if(sc.give&&!sc.gave&&G.t>=sc.give.t0){const g=sc.give,Wp=role(g.to),[x,z]=evalPath(Wp.path,g.t1,Wp.lin),tf=passT(Math.hypot(x-ball.x,z-ball.z));
    if(G.t>=g.t1-tf-PASS_SET){sc.gave=true;
      passTo(Wp,null,Math.max(.12,g.t1-G.t-PASS_SET));}}
  if(sc.shotUp)shotUp(sc);
  // Dribbling beendet (pickUp): Der Ballführer nimmt den Ball auf und hält ihn ab jetzt
  if(sc.pickUp!=null&&!sc.picked&&G.t>=sc.pickUp&&ball.owner&&!ball.fl){sc.picked=true;ball.hold=true;act(ball.owner,'catch',.3);}
  if(!sc.feed||sc.fed||G.t<sc.feed.t0)return;
  if(sc.feed.miss){missBall(sc);return;}
  const f=sc.feed,[x,z]=evalPath(Hd.path,f.t1,Hd.lin),moving=Hd.path[Hd.path.length-1][0]>f.t1+.1,tf=passT(Math.hypot(x-ball.x,z-ball.z));
  if(G.t<f.t1-tf-PASS_SET)return;sc.fed=true;
  passTo(Hd,null,Math.max(.12,f.t1-G.t-PASS_SET),!moving);}
// Fehlwurf im Anlauf (feed.miss, Offensiv-Rebound): Der Ballführer wirft bei t0, der Ball prallt vom Ring ab und kommt bei t1
// beim eigenen Spieler an. Der springt kurz vorher hoch (Block-Bewegung, Arme oben) und holt den Ball aus der Luft.
function missBall(sc){const f=sc.feed;
  if(!f.st){f.st=1;const S=ball.owner;S.armsUp=1.3;ball.hold=true;act(S,'shoot',1.0);return;}
  if(f.st===1&&G.t>=f.t0+.24*SHOT_K){f.st=2;const S=ball.owner,d=Math.hypot(S.x,S.z),[x,z]=evalPath(Hd.path,f.t1,Hd.lin);
    const legacy=!cordNet;
    fly({x:0,y:rimHeight(),z:-.225},.75+d*.04,1.1+d*.13,()=>{if(legacy){sfx.rim();rimHit();}
      fly({x,y:2.05,z},Math.max(.3,f.t1-G.t),.8,()=>{ball.owner=Hd;ball.hold=true;sfx.catch(Hd);},{receiver:Hd});},{shot:true});}
  if(f.st===2&&G.t>=f.t1-.3){sc.fed=true;Hd.armsUp=1;act(Hd,'block',.62);}}
// Wurf im Anlauf (shotUp, Ausblocken): Der Ballführer wirft bei t0, im Entscheidungsmoment ist der Ball in der Luft.
// Am Ring setzt der Flug sc.rimDone und ruft sc.reb auf, das defRun nach der Entscheidung setzt (wer holt den Rebound).
// Bei langem Anlauf wirft er etwas später als t0, damit der Ball den Ring erst kurz nach dem Stopp erreicht und nicht dort wartet.
function shotUp(sc){const u=sc.shotUp;if(u.st===2)return;
  if(!u.st&&G.t<Math.max(u.t0,sc.T+.1-.24*SHOT_K-.75-Math.hypot(ball.owner?.x||0,ball.owner?.z||0)*.04))return;
  if(!u.st){u.st=1;u.at=G.t;const S=ball.owner;S.armsUp=1.3;ball.hold=true;act(S,'shoot',1.0);const D=u.by&&role(u.by);if(D){D.armsUp=1.4;act(D,'block',.7);}return;}
  if(G.t>=u.at+.24*SHOT_K){u.st=2;const S=ball.owner,d=Math.hypot(S.x,S.z);
    const legacy=!cordNet;
    fly({x:0,y:rimHeight(),z:-.225},.75+d*.04,1.1+d*.13,()=>{if(legacy){sfx.rim();rimHit();}sc.rimDone=true;
      // Holt noch keiner den Rebound, springt der Ball vom Ring hoch und bleibt nicht in der Luft stehen
      if(sc.reb)sc.reb();else ball.free={vx:-S.x/d*1.1,vy:4,vz:.25};},{shot:true});}}
// Die Geschwindigkeit fällt mit einer S-Kurve auf null. Die Fläche bleibt eine halbe TAPE_STOP.
function approachDt(rdt,raw){const start=G.sc.T-TAPE_STOP/2;
  if(G.stopElapsed!==null&&G.t<start-1e-4&&G.stopElapsed>=TAPE_STOP)G.stopElapsed=null;
  if(G.stopElapsed===null&&G.t+rdt<start)return rdt;
  const lead=G.stopElapsed===null?Math.max(0,start-G.t):0;
  if(G.stopElapsed===null){G.stopElapsed=0;sfx.tape(lead);tape(true,lead);}
  G.stopElapsed=Math.min(TAPE_STOP,G.stopElapsed+raw-lead);
  if(G.stopElapsed>=TAPE_STOP)return Math.max(0,start+TAPE_STOP*.5-G.t);
  const u=G.stopElapsed/TAPE_STOP;
  const d=Math.max(0,start+TAPE_STOP*u*(1-u*u*(1-u*.5))-G.t);
  return d<1e-5?0:d;
}
// Zwischenbilder der Zeitlupe: Die Wiederholung spielt die aufgezeichneten Schritte unverändert ab (sonst liefe der Wurf anders aus),
// aber mit halbem Tempo. Ohne Zwischenbilder war nur jedes zweite bis dritte Bild neu, und es ruckelte auf jedem Gerät.
// tweenSnap merkt sich nach jedem Schritt die Lage von Figuren, Ball und Kamera, draw() zeigt die Mischung der letzten zwei.
const TWEEN={a:1,nodes:null,of:null,was:null,now:null,n:0};
function tweenRead(o,b,i){const p=o.position,q=o.quaternion;b[i]=p.x;b[i+1]=p.y;b[i+2]=p.z;b[i+3]=q.x;b[i+4]=q.y;b[i+5]=q.z;b[i+6]=q.w;}
function tweenSnap(){const T=TWEEN;
  if(T.of!==players){T.of=players;T.n=0;const l=[cam,ballMesh,ring];
    for(const p of players){p.rig.root.traverse(o=>{if(!o.isSkinnedMesh)l.push(o);});if(p.blobs)for(const b of Object.values(p.blobs).flat())if(b?.isObject3D)l.push(b);}
    T.nodes=l;T.was=new Float64Array(l.length*7);T.now=new Float64Array(l.length*7);}
  [T.was,T.now]=[T.now,T.was];T.nodes.forEach((o,i)=>tweenRead(o,T.now,i*7));T.fov0=T.fov1;T.fov1=cam.fov;T.n++;
  // Schnitt der Kamera: nicht überblenden
  if(Math.hypot(T.now[0]-T.was[0],T.now[1]-T.was[1],T.now[2]-T.was[2])>.5)T.n=1;}
function tweenPose(a){const T=TWEEN,A=T.was,B=T.now;
  T.nodes.forEach((o,n)=>{const i=n*7,k=a<1&&Math.hypot(B[i]-A[i],B[i+1]-A[i+1],B[i+2]-A[i+2])<.8?a:1,j=1-k;
    const w=A[i+3]*B[i+3]+A[i+4]*B[i+4]+A[i+5]*B[i+5]+A[i+6]*B[i+6]<0?-j:j;
    o.position.set(A[i]*j+B[i]*k,A[i+1]*j+B[i+1]*k,A[i+2]*j+B[i+2]*k);
    o.quaternion.set(A[i+3]*w+B[i+3]*k,A[i+4]*w+B[i+4]*k,A[i+5]*w+B[i+5]*k,A[i+6]*w+B[i+6]*k);if(k<1)o.quaternion.normalize();});
  const f=T.fov0*(1-a)+T.fov1*a;if(Math.abs(f-cam.fov)>1e-6){cam.fov=f;cam.updateProjectionMatrix();}
  cam.updateMatrixWorld();}
function update(rdt,raw=rdt){
  if(!guide)TWEEN.n=0;
  if(guide?.paused||G.match?.paused)return;
  if(G.match&&!guide&&tickMatch(rdt))return;
  updBed(rdt);
  if(hallShotPaused)return;
  if(G.phase==='approach'){
    const steps=guide?.continuation?.approachSteps||approachSteps;
    if(guide&&steps.length){
      guide.budget+=rdt*(guide.practice?1:.5);
      while(G.phase==='approach'&&guide.index<steps.length){
        const step=approachSteps[guide.index];
        if(guide.budget<step[0])break;
        guide.budget-=step[0];guide.index++;
        advanceSimulation(...step);tweenSnap();
      }
      tweenTo(steps[guide.index]?.[0],'approach');return;
    }
    if(!guide&&!G.replay)approachSteps.push([rdt,raw]);
  }
  // Bei identischer Wahl auch nach dem Stopp die ursprünglichen Schritte
  // verwenden. Damit bleiben Abwurf, Ringkontakt und Rebound synchron.
  if(G.phase==='outcome'){
    if(guide?.sameChoice&&guide.index<outcomeSteps.length){
      guide.budget+=rdt*(guide.practice?1:.5);
      while(G.phase==='outcome'&&guide.index<outcomeSteps.length){
        const dt=outcomeSteps[guide.index];
        if(guide.budget<dt)break;
        guide.budget-=dt;guide.index++;
        advanceSimulation(dt,dt);tweenSnap();
      }
      tweenTo(outcomeSteps[guide?.index],'outcome');return;
    }
    if(!guide&&!G.replay)outcomeSteps.push(rdt);
  }
  advanceSimulation(guide&&!guide.practice?rdt*.5:rdt,raw);
}
function tweenTo(next,phase){TWEEN.a=guide&&next&&G.phase===phase&&TWEEN.n>1?clamp(guide.budget/next,0,1):1;}
// Notstufe für ältere Geräte (TRY_STEPS): Nebenfiguren nur jedes zweite Bild neu berechnen, abwechselnd. Wer gerade etwas tut, läuft
// immer voll. Zeit und Weg des ausgelassenen Bildes holt die Figur nach, sonst passt der Schritt nicht zum Boden.
const HALF={on:false,n:0};
// Wer nicht im Bild ist, wird weder gezeichnet noch berechnet (Wurfkamera: im Schnitt etwa ein Viertel der Figuren). Der Rand von 3 m
// lässt Schatten von knapp außerhalb stehen. Nach einem Kameraschnitt holt draw() die Haltung nach, bevor gezeichnet wird.
const CULL={on:false,hide:false,f:new T3.Frustum(),m:new T3.Matrix4(),s:new T3.Sphere(new T3.Vector3(),3)};
function cullView(){cam.updateMatrixWorld();CULL.f.setFromProjectionMatrix(CULL.m.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));}
function offView(p){CULL.s.center.set(p.x,1,-p.z);return !CULL.f.intersectsSphere(CULL.s);}
function posePlayer(p,i,dt){
  const h=p.held,away=CULL.on&&!guide&&offView(p),free=p.rig.glb&&G.t>.05&&p!==Hd&&p!==shooter&&p!==ball.owner&&!p.act&&p!==ball.pass?.receiver&&p!==ball.fl?.receiver&&p!==ball.fl?.pass?.receiver&&/approach|outcome/.test(G.phase);
  if(free&&(away||HALF.on&&!h&&(i+HALF.n)%2)){
    if(h){h.dt+=dt;h.travel+=p.travel||0;h.away||=away;}else p.held={away,dt,travel:p.travel||0,x:p.startX,z:p.startZ};return;}
  poseNow(p,dt);}
function poseNow(p,dt,own=p.travel||0){const h=p.held;if(!h){poseP(p,dt);return;}
  // Der nachgeholte Weg gilt nur für diese Haltung, danach steht wieder der Weg des letzten Bildes in p
  // (höchstens 0,1 s; war die Figur länger nicht im Bild, zählt der Weg nur anteilig, sonst liefe sie scheinbar viel zu schnell).
  const {travel,startX,startZ}=p,all=dt+h.dt,k=Math.min(1,.1/all);p.travel=(own+h.travel)*k;p.startX=p.x-(p.x-h.x)*k;p.startZ=p.z-(p.z-h.z)*k;p.held=null;
  poseP(p,all*k);Object.assign(p,{travel,startX,startZ});}
function cullPlayers(){cullView();for(const p of players){if(!p.rig.glb)continue;const off=CULL.hide||offView(p);p.rig.body.visible=!off;
  // Wer ins Bild läuft, wird sofort nachgeholt. Nebenfiguren der Sparstufe (HALF) warten dagegen auf ihr nächstes Bild,
  // sonst rechnet das Gerät doch wieder jede Figur in jedem Bild.
  if(!off&&p.held&&!guide&&(p.held.away||p.held.dt>.04))poseNow(p,0,0);}}
function advanceSimulation(rdt,raw){
  if(G.phase==='decide'){
    if(guide)return;
    const elapsed=decisionElapsed();
    if(G.replay){if(!orbitTest&&elapsed>=1.8)resolve(G.sc.ans);}
    else if(!G.noLimit){
      $('timerFill').style.transform=`scaleX(${clamp(1-elapsed/G.win,0,1)})`;
      if(elapsed>=G.win)resolve(null);
    }
    return;
  }
  // Zeitlupe bei Würfen, Blocks und Ballgewinnen
  let tsT=1;if(G.phase==='outcome'){if(ball.fl?.shot&&!ball.fl.motion?.hits&&ball.fl.t/ball.fl.d>.42)tsT=.3;if(G.slowT>0){G.slowT-=rdt;tsT=Math.min(tsT,.32);}}
  G.ts=lerp(G.ts,tsT,1-Math.exp(-rdt*(tsT<G.ts?18:6)));
  if(G.phase!=='approach'&&G.stopElapsed!==null)G.stopElapsed=null;
  const dt=G.phase==='approach'?approachDt(rdt,raw):rdt*G.ts;
  const sceneDt=G.phase==='approach'&&G.stopElapsed!==null?dt:rdt;
  clock+=sceneDt;gclock+=dt;G.excite=Math.max(0,G.excite-dt*.45);ledTex.offset.x+=dt*.03;
  const sc=G.sc;if(!sc)return;
  let pdt=dt;
  if(G.phase==='approach'||G.phase==='menu'){G.t+=dt;feedBall(sc);
    if(Hd.cross&&G.t>=sc.T*.5){
      // Handwechsel über genau einen freien Bodenkontakt, von Scheitel zu Scheitel.
      Hd.crossBeat??=Math.ceil(Hd.drib/Math.PI);
      Hd.dside=Hd.cross*(2*smooth(clamp(Hd.drib/Math.PI-Hd.crossBeat,0,1))-1);
    }
    if(G.phase==='menu'&&G.t>sc.T+1.4)demo();}
  else if(G.phase==='feedback'||G.phase==='summary')pdt=0;
  if(G.phase==='outcome'){G.t+=dt;const due=G.timers.filter(t=>t.t<=G.t);G.timers=G.timers.filter(t=>t.t>G.t);due.forEach(t=>t.fn());}
  if(G.phase==='approach'&&sc.driveRead)reactToDrive(sc);
  movePlayers(pdt);
  updMarkFollow();
  players.forEach(p=>faceP(p,dt));
  const ballDt=G.phase==='feedback'||G.phase==='feedbackDemo'||G.phase==='summary'?0:dt;
  if(ball.owner&&!ball.hold&&ball.owner.act?.k!=='catch')ball.owner.drib+=ballDt*7.5/Math.sqrt(dribTall(ball.owner));
  updBall(ballDt);
  HALF.n++;players.forEach((p,i)=>posePlayer(p,i,dt));
  updNet(dt,sc.finishPlan?G.t:gclock);
  finishBallContact();
  BL.x=ball.x;BL.y=ball.y;BL.z=ball.z;
  updRing();posMe();
  updFans(gclock,G.excite);fansTick(gclock,dt);updHall(dt,sceneDt);updCam(sceneDt,false);
  if(SPORT)shotRibbon.advance(dt);else updTrail(dt);
  if(G.phase==='approach'&&G.stopElapsed===TAPE_STOP)startDecide();
  else if(bubbles.length)posBubbles();
  if(G.phase==='outcome')pauseHallShot();
}
// Kameraorientierter Streifen entlang der letzten Flugpositionen (ein Zeichenaufruf).
const shotRibbon=(()=>{
  if(!SPORT||LITE)return {advance(){}};
  const count=18,points=Array.from({length:count},()=>new T3.Vector3());
  const geometry=new T3.BufferGeometry();
  const positions=new T3.BufferAttribute(new Float32Array(count*6),3).setUsage(T3.DynamicDrawUsage);
  const uv=new T3.BufferAttribute(new Float32Array(count*4),2);
  const indices=[];
  for(let i=0;i<count;i++){
    uv.setXY(2*i,i/(count-1),0);uv.setXY(2*i+1,i/(count-1),1);
    if(i>0){const j=2*i;indices.push(j-2,j-1,j,j-1,j+1,j);}
  }
  geometry.setAttribute('position',positions);geometry.setAttribute('uv',uv);geometry.setIndex(indices);
  const opacity={value:0};
  const material=new T3.ShaderMaterial({
    uniforms:{opacity},transparent:true,depthWrite:false,side:T3.DoubleSide,blending:T3.AdditiveBlending,
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform float opacity;varying vec2 vUv;
      void main(){
        float edge=1.-abs(2.*vUv.y-1.);
        float core=smoothstep(.35,.9,edge);
        vec3 glow=mix(vec3(1.,.18,.025),vec3(2.4,1.05,.27),core);
        gl_FragColor=vec4(glow,opacity*edge*(1.-vUv.x)*(1.-vUv.x));
        #include <encodings_fragment>
      }`
  });
  const mesh=new T3.Mesh(geometry,material);
  mesh.frustumCulled=false;mesh.visible=false;scene.add(mesh);
  const tangent=new T3.Vector3(),side=new T3.Vector3(),view=new T3.Vector3();
  let shot=null,head=0,length=0,sample=0,fade=0,scenario;
  const point=i=>points[(head+i)%count];
  return {advance(dt){
    if(scenario!==G.sc){scenario=G.sc;shot=null;length=0;mesh.visible=false;}
    if(dt<=0)return;
    const flight=ball.fl?.shot&&!ball.fl.motion?.hits?ball.fl:null;
    if(flight){
      if(flight!==shot){shot=flight;length=0;sample=0;}
      fade=1;sample+=dt;
      if(length<2||sample>=.015){
        sample%=.015;head=(head+count-1)%count;length=Math.min(count,length+1);
        point(0).set(ball.x,ball.y,-ball.z);
      }else point(0).set(ball.x,ball.y,-ball.z);
    }else{
      fade=Math.max(0,fade-dt*7);
      if(!fade){mesh.visible=false;return;}
    }
    mesh.visible=length>=2;
    if(!mesh.visible)return;
    opacity.value=fade*.9;
    for(let i=0;i<length;i++){
      const p=point(i);
      tangent.subVectors(point(Math.max(0,i-1)),point(Math.min(length-1,i+1)));
      view.subVectors(cam.position,p);
      side.crossVectors(tangent,view).normalize().multiplyScalar(.082*(1-i/(length-1)));
      positions.setXYZ(i*2,p.x+side.x,p.y+side.y,p.z+side.z);
      positions.setXYZ(i*2+1,p.x-side.x,p.y-side.y,p.z-side.z);
    }
    positions.needsUpdate=true;geometry.setDrawRange(0,6*(length-1));
  }};
})();
// ================= Bildeffekte =================
// Bloom: Hallenlichter, Anzeigetafel, Fotoblitze und die Leuchtspur des Balls strahlen (Fernseh-Look).
// Tiefenunschärfe (Bokeh) nur in der Wurfkamera (camMode), scharf ist der Werfer bzw. der Ball; im Entscheidungsmoment
// nie, damit nichts unruhig wird. Über EffectComposer (Module am Ende der Seite). Aus mit ?lite oder ?fx=0, ohne WebGL2
// und auf langsamen Geräten (perfCheck; ?fx=1 lässt sie dort an). Fehlt etwas, wird wie bisher direkt gerendert.
const FX={on:false,want:(!LITE||COMIC)&&!/[?&]fx=0\b/.test(location.search),force:/[?&]fx=1\b/.test(location.search),dof:0,ap:.005,mb:.009};
window.initFX=function(M){
  if(!FX.want||FX.on||!renderer.capabilities.isWebGL2)return;
  try{const ex=renderer.extensions,hf=ex.has('EXT_color_buffer_float')||ex.has('EXT_color_buffer_half_float');
    // Nur die Szene braucht MSAA. Eigenes Ziel dafür (4× MSAA, HalfFloat; stencilBuffer:true → 24-Bit-Tiefe, sonst nimmt three.js
    // nur 16 Bit: Boden und Untergrund flimmern als Streifen ineinander). Die Zwischenbilder des Composers sind einfache Puffer:
    // Hätten sie ebenfalls MSAA (EffectComposer klont sein Ziel), schreibt jeder Vollbild-Schritt (Unschärfe, Bloom) in einen
    // 4-fach-Puffer und löst ihn wieder auf. Das kostete auf Retina-Fenstern so viel, dass die Wurfkamera ruckelte.
    const ty=hf?T3.HalfFloatType:T3.UnsignedByteType;
    if(NEU){
      // Neuer Look: ein einziger Vollbild-Schritt, deshalb ohne Composer. Die Szene liegt als sRGB mit 8 Bit in einem MSAA-Ziel ohne
      // Tiefentextur (halber Speicherverkehr gegenüber HalfFloat, auf dem Handy der teuerste Teil), NEU_FX schreibt direkt auf den Bildschirm.
      const t=new T3.WebGLRenderTarget(W,H,{type:T3.UnsignedByteType,encoding:T3.sRGBEncoding,samples:4,stencilBuffer:true,generateMipmaps:false});
      const np=new M.ShaderPass(NEU_FX);np.renderToScreen=true;let pr=1;
      // three.js löst sonst auch Tiefe und Schablone auf und behält das 4-fach-Bild. Beides braucht danach niemand; auf dem Handy muss es
      // dafür jedes Mal aus dem schnellen Kachelspeicher in den Hauptspeicher.
      const gx=renderer.getContext(),own=()=>renderer.properties.get(t); // nach jeder Größenänderung neu
      FX.rt=t;FX.keep=false; // für den Leistungstest
      const drop=()=>{if(FX.keep)return;const fb=own().__webglMultisampledFramebuffer;if(!fb)return;renderer.state.bindFramebuffer(gx.READ_FRAMEBUFFER,fb);
        gx.invalidateFramebuffer(gx.READ_FRAMEBUFFER,[gx.COLOR_ATTACHMENT0,gx.DEPTH_STENCIL_ATTACHMENT]);renderer.state.bindFramebuffer(gx.READ_FRAMEBUFFER,null);};
      const C={render(){own().__ignoreDepthValues=!FX.keep;renderer.setRenderTarget(t);renderer.render(scene,cam);drop();np.render(renderer,null,t);},setPixelRatio(v){pr=v;},setSize(w,h){t.setSize(Math.floor(w*pr),Math.floor(h*pr));}};
      Object.assign(FX,{C,comic:np,on:true,bokeh:false});fxSize();
      const gl=renderer.getContext();renderer.setRenderTarget(t);const ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;renderer.setRenderTarget(null);
      if(!ok)throw new Error('Framebuffer');C.render();warmGL();return;}
    const srt=new T3.WebGLRenderTarget(W,H,{type:ty,samples:COMIC?0:4,stencilBuffer:true}); // Comic: Tuschelinien statt MSAA
    // Tiefe als Textur (wird beim Auflösen des MSAA-Bildes mitkopiert): die Tiefenunschärfe liest sie direkt,
    // statt die ganze Halle ein zweites Mal mit Tiefen-Material zu rendern
    srt.depthTexture=new T3.DepthTexture(W,H,T3.UnsignedInt248Type);srt.depthTexture.format=T3.DepthStencilFormat;
    const rt=new T3.WebGLRenderTarget(W,H,{type:ty,depthBuffer:false});
    const C=new M.EffectComposer(renderer,rt);
    const cp=new M.ShaderPass({uniforms:{tDiffuse:{value:null}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'uniform sampler2D tDiffuse;varying vec2 vUv;void main(){gl_FragColor=texture2D(tDiffuse,vUv);}'});
    C.addPass({enabled:true,needsSwap:true,clear:false,renderToScreen:false,setSize:(w,h)=>srt.setSize(w,h),dispose(){},
      render(r,wb){r.setRenderTarget(srt);r.render(scene,cam);cp.render(r,wb,srt);}});
    if(COMIC){
      // Ein einziger Vollbild-Schritt statt Bloom + Tiefenunschärfe + Gamma: Linien, Rasterpunkte, Druckversatz
      const cm=new M.ShaderPass(COMIC_FX);cm.uniforms.tDepth.value=srt.depthTexture;C.addPass(cm);
      Object.assign(FX,{C,comic:cm,on:true,bokeh:false});fxSize();
      const gl=renderer.getContext();renderer.setRenderTarget(srt);const ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;renderer.setRenderTarget(null);
      if(!ok)throw new Error('Framebuffer');C.render(0);warmGL();return;}
    const bok=new M.BokehPass(scene,cam,{focus:6,aperture:0,maxblur:.008});bok.enabled=false;bok.needsSwap=true;C.addPass(bok); // in r149 sonst nur als letzter Pass
    bok.materialBokeh.defines.DEPTH_PACKING=0;bok.materialBokeh.needsUpdate=true;bok.renderTargetDepth.dispose();bok.setSize=()=>{};
    bok.render=function(r,wb,rb){const u=this.uniforms;u.tColor.value=rb.texture;u.tDepth.value=srt.depthTexture;u.nearClip.value=cam.near;u.farClip.value=cam.far;
      r.setRenderTarget(this.renderToScreen?null:wb);this.fsQuad.render(r);};
    const bl=new M.UnrealBloomPass(new T3.Vector2(W,H),SPORT?.27:.5,.45,SPORT?.79:.9);C.addPass(bl);
    // Bloom in höchstens 1280 Pixel Breite rechnen (er ist ohnehin weich); in voller Retina-Auflösung kostete er ~24 ms pro Bild
    const blSize=bl.setSize.bind(bl);bl.setSize=(w,h)=>{const k=Math.min(1,(SPORT?460:1280)/w,(SPORT?720:Infinity)/h);blSize(Math.round(w*k),Math.round(h*k));};
    C.addPass(new M.ShaderPass(M.GammaCorrectionShader));
    Object.assign(FX,{C,bok,bl,on:true,bokeh:!MOBILE||FX.force});fxSize();
    // Prüfen, ob das Gerät in die Zwischenbilder rendern kann, sonst ohne Effekte weiter
    const gl=renderer.getContext();const ok=[srt,rt].every(t=>{renderer.setRenderTarget(t);return gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;});renderer.setRenderTarget(null);
    if(!ok)throw new Error('Framebuffer');
    // Shader schon jetzt übersetzen (Tiefenunschärfe, Fotoblitze), sonst hängt das erste Bild der Wurfkamera
    bok.enabled=true;C.render(0);bok.enabled=false;warmGL();
  }catch(e){console.warn('Bildeffekte aus',e);FX.on=false;}};
// Alle Shader vorab übersetzen, auch für Verstecktes und für Dinge außerhalb des Blickfelds (Tribüne hinter dem Korb,
// die erst die Wurfkamera zeigt). Sonst hängt das erste Bild nach dem Schnitt. Läuft bei jedem Rundenstart, weil sich nach
// perfCheck/perfAdapt (Schatten aus) die Shader ändern; ist schon alles übersetzt, kostet es kaum etwas.
// Während des Ladebildschirms nicht: Dort übersetzt bootStep am Ende alles einmal, statt nach jedem Modell neu.
function warmGL(){if(!BOOT.open&&!BOOT.warm)return;const hid=[];try{scene.traverse(o=>{if(!o.visible){o.visible=true;hid.push(o);}});renderer.compile(scene,cam);}catch(e){}hid.forEach(o=>o.visible=false);}
function fxSize(){if(!FX.on)return;FX.C.setPixelRatio(renderer.getPixelRatio());FX.C.setSize(W,H);}
// Comic-Schritt (dezent, die Entscheidung bleibt im Vordergrund): Linien aus der Tiefe (Laplace von 1/z: auf ebenen Flächen
// null, an Kanten groß) und an starken Farbkanten, in einer dunklen Fassung der Farbe darunter statt Schwarz. Stärke und Breite
// nach Bildschirmgröße einer Figur (1,6 m in Pixeln bei dieser Tiefe): kleine Figuren (Handy, weit weg) nur ein Hauch Umriss,
// sonst wirken sie fast schwarz. Feine Rasterpunkte nur in tiefen Schatten naher Figuren; Halle und Boden bleiben ruhig.
const COMIC_FX={uniforms:{tDiffuse:{value:null},tDepth:{value:null},res:{value:new T3.Vector2(1,1)},dpr:{value:1},ppm:{value:500},near:{value:.1},far:{value:200}},
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform sampler2D tDiffuse,tDepth;uniform vec2 res;uniform float dpr,near,far,ppm;varying vec2 vUv;
  float vz(vec2 uv){float z=texture2D(tDepth,uv).x*2.-1.;return 2.*near*far/(far+near-z*(far-near));}
  vec3 srgb(vec3 c){c=max(c,0.);return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
  float lu(vec2 uv){return dot(srgb(texture2D(tDiffuse,uv).rgb),vec3(.299,.587,.114));}
  void main(){vec2 px=1./res;float s=max(1.,dpr)*1.1;
    float c=vz(vUv),ic=1./c;
    float fig=1.6*ppm/c,big=smoothstep(50.,200.,fig),lw=s*(.6+.4*big),far1=smoothstep(16.,32.,c);
    vec2 dx=vec2(px.x*lw,0.),dy=vec2(0.,px.y*lw);
    float lap=abs(1./vz(vUv+dx)+1./vz(vUv-dx)+1./vz(vUv+dy)+1./vz(vUv-dy)-4.*ic)/ic;
    float edge=smoothstep(.02,.06,lap)*(1.-far1)*(.2+.55*big);
    float gx=lu(vUv+dx)-lu(vUv-dx),gy=lu(vUv+dy)-lu(vUv-dy);
    edge=max(edge,smoothstep(.32,.55,length(vec2(gx,gy)))*.4*(1.-far1)*big);
    vec3 col=srgb(texture2D(tDiffuse,vUv).rgb);
    float l=dot(col,vec3(.299,.587,.114));col=clamp(mix(vec3(l),col,1.08),0.,1.);
    vec2 p=mat2(.7071,.7071,-.7071,.7071)*gl_FragCoord.xy/(3.*s);
    float r=sqrt(clamp((.3-l)/.3,0.,1.))*.42,dots=1.-smoothstep(r-.08,r+.08,length(fract(p)-.5));
    col=mix(col,col*.62,dots*.45*big*(1.-far1));
    col=mix(col,col*vec3(.36,.34,.44),edge);
    gl_FragColor=vec4(col,1.);}`};
const _fp=new T3.Vector3();
let shadowClock=-1;
const SHADOW={every:1,n:0};
// Die gemeinsamen Schattennetze der Fernstufe (shadowBody) nur für die Schattenkarte einblenden
{const M=renderer.shadowMap,f=M.render;M.render=function(...a){const l=[];if(M.needsUpdate||M.autoUpdate)for(const p of players){const o=p.rig.caster;if(o?.userData.on){o.visible=true;l.push(o);}}
  f.apply(M,a);for(const o of l)o.visible=false;};}
function draw(rdt){
  if(!guide||guide.paused||TWEEN.a>=1||TWEEN.n<2||TWEEN.of!==players||!/approach|outcome/.test(G.phase)){render(rdt);return;}
  tweenPose(TWEEN.a);try{render(rdt);}finally{tweenPose(1);for(const p of players)p.rig.root.updateMatrixWorld(true);ballMesh.updateMatrixWorld(true);ring.updateMatrixWorld(true);}}
function render(rdt){
  if(NEU)cullPlayers();
  drawBlobs();
  if(SPORT&&G.phase==='decide')updRing();
  if(NEU)neuSun(players,sun);
  if(shadowClock!==gclock||G.phase!=='decide'){
    shadowClock=gclock;if(SHADOW.n++%SHADOW.every===0||G.phase==='decide')sun.shadow.needsUpdate=true;
  }
  if(!FX.on){renderer.render(scene,cam);return;}
  if(NEU){const pr=renderer.getPixelRatio();FX.comic.uniforms.res.value.set(W*pr,H*pr);FX.C.render(rdt);return;}
  if(FX.comic){const u=FX.comic.uniforms,pr=renderer.getPixelRatio();u.res.value.set(W*pr,H*pr);u.dpr.value=pr;u.ppm.value=cam.projectionMatrix.elements[5]*H*pr*.5;u.near.value=cam.near;u.far.value=cam.far;FX.C.render(rdt);return;}
  // Tiefenunschärfe: nur in der Wurfkamera einblenden; Fokus auf dem Werfer, solange der Ball in der Hand ist, dann auf dem Ball
  const cine=!!camMode&&(G.phase==='outcome'||G.phase==='feedback');FX.dof=lerp(FX.dof,cine?1:0,1-Math.exp(-(rdt||.016)*(cine?5:12)));
  const bk=FX.bok;bk.enabled=FX.bokeh&&cine&&FX.dof>.02;
  if(bk.enabled){const S=shooter&&(ball.owner===shooter||camMode?.celebration)?shooter:null;if(S)_fp.set(S.x,1.5+(S.jy||0),-S.z);else _fp.set(ball.x,ball.y,-ball.z);
    const d=-_fp.applyMatrix4(cam.matrixWorldInverse).z;bk.uniforms.focus.value=lerp(bk.uniforms.focus.value,d,bk.uniforms.aperture.value>0?.25:1);
    bk.uniforms.aperture.value=FX.ap*FX.dof*(SPORT?.66:1);bk.uniforms.maxblur.value=FX.mb*FX.dof;}
  // Bloom: kräftiger bei der Lichtshow nach einem Treffer
  FX.bl.strength=(SPORT?.27:.45)+(SPORT?.14:.35)*Math.min(1,showT*1.5);
  FX.C.render(rdt);}
// Schwache Geräte: nach dem Start Bildeffekte, Schatten und Auflösung automatisch reduzieren
let perfN=0,perfSum=0,perfDone=LITE;
function reduceHall(){
  if(hallDetail>0)hallDetail--;
  gloss.value=hallDetail?.045:0;
}
function perfCheck(dt){if(perfDone||NEU)return; // neuer Look: nur perfTry
  // Lange Bilder (App gewechselt, Laden von player.glb und Shadern) nicht als langsames Gerät werten
  if(dt>.25||document.hidden||GLB.want&&!GLB.ok&&clock<8)return;perfN++;if(perfN<30)return;perfSum+=dt;if(perfN>=120){perfDone=true;const a=perfSum/90;
  if(a>.03)reduceHall();
  if(a>.03&&FX.on&&!FX.force){FX.on=false;if(a>.045){sun.castShadow=false;warmGL();PR_CAP=1;computeFit();}}
  else if(a>.045){sun.castShadow=false;warmGL();PR_CAP=1;computeFit();}}}
// Laufend nachregeln: Ist das Spiel (nicht das Menü) über ~30 Bilder zu langsam, eine Stufe herunter, dann wieder messen.
// Reihenfolge: Tiefenunschärfe → Auflösung (bis 1,25) → Bildeffekte → Schatten und Auflösung 1. Nie wieder hoch (kein Flackern).
// Zusätzlich zählen verpasste Bilder (> 25 ms, bei 60 Hz ein doppeltes Bild): Ruckelt es nur jedes 3.–5. Bild, bleibt der
// Durchschnitt unter 22 ms, man sieht es aber deutlich (Wurfkamera). Ab 4 von 30 gilt das als zu langsam.
let adN=0,adS=0,adL=0;
// Auf dem Handy füllen Menü, Auswertung und Ergebnis den ganzen Bildschirm. Dahinter wird nicht gezeichnet (spart Strom, das Gerät
// bleibt kühler). Der Takt ohne Zeichnen zeigt zugleich, ob das System selbst bremst: iOS begrenzt im Stromsparmodus und bei
// warmem Gerät auf 30 Bilder. Dann hilft weniger Qualität nicht, und perfAdapt lässt die Grafik, wie sie ist.
const COVER={on:false,at:0,since:0,n:0,s:0,beat:0,capped:false,cpu:0,f:0};
function covered(now,raw){
  if(!MOBILE)return false;
  if(now-COVER.at>200){COVER.at=now;
    const on=[...document.querySelectorAll('.overlay:not(.hidden)')].some(o=>{const c=o.querySelector('.card');if(!c)return false;const r=c.getBoundingClientRect(),q=getComputedStyle(c),b=q.backgroundColor;
      return r.left<=1&&r.top<=1&&r.right>=W-1&&r.bottom>=VH-1&&getComputedStyle(o).opacity==='1'&&q.opacity==='1'&&!/^rgba\(.*, ?0?\.\d+\)$|transparent/.test(b);});
    if(on!==COVER.on){COVER.on=on;COVER.since=now;COVER.n=COVER.s=0;}}
  // Erst nach dem Einblenden aufhören
  if(!COVER.on||now-COVER.since<500)return false;
  if(raw<.25){COVER.n++;COVER.s+=raw;if(COVER.n>=40){COVER.beat=COVER.s/COVER.n;COVER.capped=COVER.beat>.028;COVER.n=COVER.s=0;}}
  return true;
}
// Neuer Look: jede Stufe erst ausprobieren. Bringt sie zu wenig (dann bremst etwas anderes, z. B. iOS im Stromsparmodus),
// kommt sie zurück: Früher sank die Auflösung bis 1, das Bild war matschig und trotzdem nicht flüssiger. Nie unter 1,5.
// Verglichen wird nur Spiel mit Spiel und Wurfkamera mit Wurfkamera.
const TRY={i:0,n:0,s:0,late:0,skip:0,key:null,base:0,undo:null,log:[]};
const TRY_STEPS=[
  ['Auflösung 1,5',()=>{const o=PR_CAP;if(renderer.getPixelRatio()<=1.5)return null;PR_CAP=1.5;computeFit();return()=>{PR_CAP=o;computeFit();};}],
  // Nicht abschalten: Dann übersetzt das Gerät alle Materialien neu und steht über eine Sekunde
  ['Schatten jedes 2. Bild',()=>{if(SHADOW.every>1)return null;SHADOW.every=2;return()=>{SHADOW.every=1;};}],
  ['Nebenfiguren jedes 2. Bild',()=>{if(HALF.on)return null;HALF.on=true;return()=>{HALF.on=false;};}]];
// Was geholfen hat, gilt eine Woche lang schon ab dem Start, sonst ruckeln die ersten Runden jedes Mal, bis alles ausprobiert ist.
function trySave(name){try{const l=tryLoad();if(!l.includes(name))l.push(name);localStorage.setItem('pgt_perf',JSON.stringify({at:Date.now(),l}));}catch(e){}}
function tryLoad(){try{const o=JSON.parse(localStorage.getItem('pgt_perf'));return o&&Date.now()-o.at<6048e5&&Array.isArray(o.l)?o.l.filter(n=>n===LOCK.name||TRY_STEPS.some(s=>s[0]===n)):[];}catch(e){return[];}}
function perfTry(raw){const T=TRY,key=!!camMode;if(T.i>=TRY_STEPS.length&&!T.undo)return;
  if(T.undo&&key!==T.key)return;
  if(key!==T.key){T.key=key;T.n=T.s=T.late=0;T.skip=10;}
  if(T.skip>0){T.skip--;return;}
  T.n++;T.s+=raw;if(raw>.025)T.late++;if(T.n<45)return;const a=T.s/T.n,late=T.late;T.n=T.s=T.late=0;
  if(T.undo){const gain=1-a/T.base,ok=gain>=(T.i>1?.04:.1); // Schatten und Nebenfiguren sieht man kaum, da reicht weniger Gewinn
    T.log.push(`${T.name}: ${ok?'hilft':'hilft nicht'}`);if(!ok)T.undo();else if(T.name==='Alle Stufen')TRY_STEPS.forEach(q=>trySave(q[0]));else trySave(T.name);T.undo=null;T.skip=20;return;}
  if(a<.021&&late<7)return;
  // Weit weg von flüssig (unter 30 Bilder): alle Stufen auf einmal. Einzeln dauerte es auf dem iPhone SE 2 über 20 Sekunden bei 21 Bildern.
  if(a>.033&&T.i===0){const u=TRY_STEPS.map(q=>q[1]());T.i=TRY_STEPS.length;if(u.some(Boolean)){Object.assign(T,{name:'Alle Stufen',undo:()=>u.forEach(f=>f&&f()),base:a,skip:20});return;}}
  while(T.i<TRY_STEPS.length){const [name,run]=TRY_STEPS[T.i++],undo=run();if(undo){Object.assign(T,{name,undo,base:a,skip:20});return;}}}
function perfAdapt(raw){if(LITE||FX.force||bedSt||COVER.capped||!/approach|decide|outcome|feedback/.test(G.phase)||raw>.25||document.hidden)return;
  if(NEU){perfTry(raw);lockWatch(raw);return;}
  adN++;adS+=raw;if(raw>.025)adL++;if(adN<30)return;const a=adS/adN,L=adL;adN=0;adS=0;adL=0;const pr=renderer.getPixelRatio();
  if(a<.022&&L<4)return;
  if(hallDetail)reduceHall();
  if(FX.on&&FX.bokeh&&camMode){FX.bokeh=false;return;}
  if(pr>1.25&&(a>.024||L>=4)){PR_CAP=Math.max(1.25,pr-.25);computeFit();return;}
  if(FX.on&&(a>.028||L>=6)){FX.on=false;return;}
  if(a>.04&&(sun.castShadow||pr>1)){sun.castShadow=false;warmGL();PR_CAP=1;computeFit();}}
// Fester Takt: Bleibt das Gerät trotz aller Stufen unter etwa 37 Bildern, schwankt es sichtbar, und das sieht unruhiger aus als
// gleichmäßige 30. Darüber nicht: Das iPhone SE 2 läuft mit rund 50 Bildern und wenig Schwankung, da wären 30 ein Rückschritt. Dann jedes zweite Bild auslassen; dafür sind Nebenfiguren und Schatten wieder in jedem Bild neu. ?takt=frei schaltet das ab.
const LOCK={on:false,n:0,s:0,name:'Fester Takt',free:/[?&]takt=frei\b/.test(location.search)};
function lockOn(){if(LOCK.free)return;LOCK.on=true;SHADOW.every=1;HALF.on=false;}
function lockWatch(raw){if(LOCK.on||LOCK.free||TRY.undo||TRY.i<TRY_STEPS.length)return;
  LOCK.n++;LOCK.s+=raw;if(LOCK.n<150)return;const slow=LOCK.s/LOCK.n>.027;LOCK.n=LOCK.s=0;
  if(slow){lockOn();TRY.log.push(LOCK.name);trySave(LOCK.name);}}
window.__perf=()=>({tried:TRY.log,hallDetail,pr:renderer.getPixelRatio(),fx:FX.on,bokeh:!!FX.bokeh,shadow:sun.castShadow});
function frame(now){
  if(!BOOT.open){
    if(!bootStep(now,first=>{try{if(first)warmGL();update(.016);draw(.016);}catch(e){console.error(e);}})){requestAnimationFrame(frame);return;}
    openMenu();last=now;
  }
  if(LOCK.on&&!COVER.on&&now-last<28){requestAnimationFrame(frame);return;}
  COVER.f++;CULL.on=NEU;const began=performance.now(),raw=(now-last)/1000,dt=Math.min(.05,raw);last=now;const hidden=covered(now,raw);
  if(G.phase!=='decide'&&!hallShotPaused&&!hidden){perfCheck(raw);perfAdapt(raw);}
  try{update(dt,raw);if(!hidden&&!COVER.skip&&(!CARD.on||W>560))draw(dt);cardFrame();
    if((COVER.on||/decide|feedback/.test(G.phase))&&!guide&&COVER.f%3===0)stockRigs(); // Figuren der nächsten Runde vorbereiten
  }catch(e){console.error(e);}
  COVER.cpu=performance.now()-began;requestAnimationFrame(frame);}
if(!LITE&&!COMIC&&!NEU){
  const pm=new T3.PMREMGenerator(renderer);
  // Ein festes Studio-Lichtfeld gilt für beide Hallen und enthält keine Spieler oder Schilder.
  const env=new T3.Scene();
  env.background=new T3.Color(0x536279);
  const frame=new T3.PlaneGeometry(5,2);
  for(const [x,y,z,color] of [[-4,5,-2,0xffe6c6],[4,5,2,0xcfebff],[0,2,-6,0xc0d9fa]]){
    const panel=new T3.Mesh(frame,new T3.MeshBasicMaterial({color,toneMapped:false,side:T3.DoubleSide}));
    panel.position.set(x,y,z);panel.lookAt(0,0,0);env.add(panel);
  }
  try{scene.environment=pm.fromScene(env,.12).texture;}
  catch(e){/* Die direkten Hallenlichter bleiben aktiv. */}
  finally{pm.dispose();frame.dispose();env.children.forEach(panel=>panel.material.dispose());}
}
if(NEU&&!LITE){const l=tryLoad();for(const n of l){TRY_STEPS.find(q=>q[0]===n)?.[1]();TRY.log.push(n+': gemerkt');}if(l.includes(LOCK.name))lockOn();}
toonify(scene);demo();drawBoard();refreshBest();computeFit();
// Menü öffnen, sobald alles bereit ist (bootStep in js/boot.js). Erst danach den Offline-Cache füllen:
// Beim ersten Besuch lädt er alle Töne und Ansagen und nähme sonst Figuren und Halle die Bandbreite weg.
function openMenu(){
  BOOT.open=true;
  $('loading').classList.add('hidden');$('menu').classList.remove('hidden');renderStrip();
  if(HALL_COMPARE||new URLSearchParams(location.search).get('kickout')==='vergleich')$('kickCompare').showModal();
  else startFlow();
  try{if('serviceWorker'in navigator&&location.protocol==='https:'&&window.top===window&&!/claude/.test(location.hostname))navigator.serviceWorker.register('sw.js').catch(()=>{});}catch(e){}
}
if(HALL_COMPARE){
  $('kickIntro').textContent='Vergleiche Arena und Vereinshalle am Entscheidungsstopp und beim Wurf.';
  $('kickBefore').firstElementChild.textContent='Arena spielen';
  $('kickAfter').firstElementChild.textContent='Vereinshalle spielen';
  $('kickAfter').disabled=true;
  $('hallStatus').hidden=false;
  $('hallStatus').textContent='Vereinshalle lädt …';
}
if(venue==='club'||HALL_COMPARE)BOOT.parts.push('hall');
BOOT.start=performance.now();bootBar();
requestAnimationFrame(frame);
// Gespeicherte Hausaufgaben können auch über die Startseite ohne Team-Link gespielt werden.
function retryPendingScores(){
  if(!onlineOn())return;
  const teams=new Set([TEAMID,...homework.map(t=>t.team)]);
  for(const team of teams)flushPending(team).catch(()=>{});
}
retryPendingScores();
addEventListener('online',retryPendingScores);
window.__snd={voice:{say,hush,fem,VOICE,VBUF,file:vFile,playing:()=>!!VQ,on:()=>voiceOn},SMP,sfx,PRE,mute:muteField,ac,mixer:()=>MIX,sqr:()=>{sqkT=-9;},use:c=>{const o=AC;AC=c;MIX=null;sqkT=-9;for(const k in PRE)delete PRE[k];if(c){mix();prerender();}return o;},bed:()=>BED&&BED.g?[BED.g.gain.value,BED.r&&BED.r.gain?BED.r.gain.value:null]:null}; // nur für Tests: geladene Geräusche
window.__ff=t=>{for(let i=0;i<Math.ceil(t/.05);i++)update(.05);draw(.05);};window.__ffUntil=(cond,max=30,step=.05)=>{let n=0;const N=Math.ceil(max/step);while(n<N&&!cond()){update(step);n++;}draw(step);return +(n*step).toFixed(3);};window.__fx=FX; // nur für Tests: Spielzeit vorspulen
window.__cam=cam;window.__G=G;window.__players=()=>players;window.__glb=()=>GLB.ok;window.__scene=scene;window.__card=CARD;window.__net=NET;window.__cordNet=()=>cordNet;window.__ball=ball;
window.__GLB=()=>GLB;window.__rig=(t,n,l,g)=>{setGirl(g);return (GLB.ok?makeGLBRig:makeRig)(t==='off'?'home':'away',n,l);};window.__setGirl=setGirl;window.__miniMap=miniMap;window.__tapXY=choiceXY; // nur für Tests (Figuren-Aufstellung, Frage auf der Mini-Karte)
