// Wird nur im lokalen Playwright-Test nach dem Laden der Spielskripte ausgeführt.
window.auditCases=()=>{
  const cases=[];
  for(const mode of [4,5])for(const level of [1,2,3])
    for(const [play,p] of Object.entries(PLAYS))
      for(const variant of new Set(p.vars(mode,level)))
        cases.push({mode,level,play,variant,seed:116});
  return cases;
};
window.auditStart=({mode,level,play,variant,seed})=>{
  for(const id of ['welcome','menu','feedback','summary','unlock'])$(id).classList.add('hidden');
  for(const id of ['hud','bottom'])$(id).classList.remove('hidden');
  PROFILE.age=mode===4?'U10':'U12';showAge(PROFILE.age);
  Object.assign(G,{pos:PLAYS[play].pos,level,round:1,rounds:5,results:[],score:0,streak:0,
    win:WIN[level-1],noLimit:false,replay:false,quiz:null,excite:0});
  clock=gclock=0;
  Math.random=mulberry(seed+1);
  G.sc=buildScenario(seed,play,variant);
  if(!players.every(p=>p.rig.glb))throw Error('Ersatzfigur');
  G.sc.chainWanted=false;
  beginApproach();
};
window.auditRun=(spec,dt=.05,firstFrames=null)=>{
  auditStart(spec);
  const out={...spec,hall:clubHallVisible?'club':'arena',viewport:[W,H],answer:G.sc.ans,
    closest:{m:99},slide:{m:0},catchGap:{m:0},catches:0,offscreen:[],frames:0};
  const v=new T3.Vector3(),anchors=new Map();
  for(let n=0;n<(firstFrames??Math.ceil(40/dt));n++){
    if(G.phase==='decide'){
      cam.updateMatrixWorld();
      out.stop=n;
      out.camera=cam.position.toArray();
      out.lineup=players.map(p=>[p.role,p.x,p.z]);
      for(const p of players.filter(p=>p===Hd||p.sel||p===ball.owner||p.role===G.sc.helper)){
        v.set(p.x,1.1,-p.z).project(cam);
        if(!Number.isFinite(v.x+v.y+v.z))throw Error('Kamera');
        if(Math.max(Math.abs(v.x),Math.abs(v.y),Math.abs(v.z))>1)out.offscreen.push(p.role);
      }
      resolve(G.sc.ans);
    }
    const receiver=ball.fl?.receiver;
    update(dt);out.frames++;
    const tick={frame:n+1,phase:G.phase,t:G.t};
    if(receiver&&!ball.fl&&ball.owner===receiver){
      out.catches++;
      const m=Math.min(...receiver.rig.arms.map(a=>a.palm.getWorldPosition(v)
        .distanceTo(new T3.Vector3(ball.x,ball.y,-ball.z))));
      if(m>out.catchGap.m)out.catchGap={...tick,m,role:receiver.role};
    }
    for(const [i,p] of players.entries()){
      if(!Number.isFinite(p.x+p.z+ball.x+ball.y+ball.z))throw Error('Position');
      for(let j=0;j<i;j++){
        const q=players[j],m=Math.hypot(p.x-q.x,p.z-q.z);
        if(m<out.closest.m)out.closest={...tick,m,pair:[p.role,q.role]};
      }
      p.rig.cur.feet?.forEach((f,k)=>{
        const id=p.role+k;
        if(!f.m||f.st>=0||p.jy>.01){anchors.delete(id);return;}
        const leg=p.rig.legs[k];
        (f.m==='f'?leg.hand:leg.toe).getWorldPosition(v);
        const a=anchors.get(id);
        if(!a||a.mode!==f.m)anchors.set(id,{mode:f.m,x:v.x,z:v.z,frame:n+1});
        else{
          const m=Math.hypot(a.x-v.x,a.z-v.z);
          if(m>out.slide.m)out.slide={...tick,m,role:p.role,foot:leg.k,from:a.frame};
        }
      });
    }
    if(G.phase==='feedback'&&out.stop)return out;
  }
  if(firstFrames!==null)return out;
  throw Error('Zeitlimit '+JSON.stringify(spec));
};

// Kontrollmessung mit kleinen Zeitschritten. Messpunkte in Weltkoordinaten.
window.auditTrace=({spec,hz})=>{
  auditStart(spec);
  const samples=[],v=new T3.Vector3();
  for(let n=0;n<15*hz;n++){
    if(G.phase==='decide')resolve(G.sc.ans);
    update(1/hz);
    const p=role(spec.focus||'H'),r=p.rig;
    const dribble=ball.owner===p&&!ball.pass&&!ball.hold&&!p.act&&!p.drop;
    const gap=dribble?Math.min(...r.arms.map(a=>a.palm.getWorldPosition(v).distanceTo(ballMesh.position)))-BALL_RADIUS:null;
    const feet=r.legs.map((l,i)=>{
      const f=r.cur.feet[i];
      return {k:l.k,contact:f.m,step:f.st,ankle:l.hand.getWorldPosition(v).toArray(),toe:l.toe.getWorldPosition(v).toArray()};
    });
    samples.push({frame:n+1,phase:G.phase,t:G.t,x:p.x,z:p.z,action:p.act?.k,feet,gap,
      apex:dribble&&Math.abs(Math.cos(p.drib))>=.99});
    if(G.phase==='feedback')return samples;
  }
  throw Error('Zeitlimit Detailmessung');
};
