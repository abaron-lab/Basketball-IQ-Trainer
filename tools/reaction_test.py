"""Reactive help, recovery and grading in the second decision."""
import functools
import threading
from pathlib import Path
from types import SimpleNamespace
from audit_3d import ROOT, Quiet, Server, launch_kw, setup
from playwright.sync_api import sync_playwright

args = SimpleNamespace(width=390, height=844, three=Path('package'))
with Server(("127.0.0.1", 0), functools.partial(Quiet, directory=ROOT)) as srv, sync_playwright() as pw:
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(**launch_kw())
    page = setup(browser, srv.server_port, args)
    page.evaluate("""()=>{
      window.driveCase=(seed,mode,level,dt=.05)=>{
        auditStart({mode,level,seed,play:'top',variant:'drive'});
        G.sc.chainWanted=true;
        const stop=()=>{
          for(let i=0;i<500&&G.phase==='approach';i++)update(dt);
          if(G.phase!=='decide')throw Error('Stopp');
        };
        stop();resolve('drive');stop();
        const sc=G.sc;
        if(!sc.driveRead?.done)throw Error('Keine Reaktion');
        if(!window.__snd.voice.file(sc.rule))throw Error('Merksatz '+sc.rule);
        cam.updateMatrixWorld();
        for(const p of players.filter(p=>p===Hd||p.sel||p.role===sc.helper)){
          const v=V(p.x,1.1,p.z).project(cam);
          if(Math.abs(v.x)>1||(1-v.y)*H/2>$('bottom').getBoundingClientRect().top||!p.rig.root.visible)
            throw Error('Sicht '+[p.role,mode,level,seed,v.x,v.y]);
        }
        const ballView=ballMesh.position.clone().project(cam);
        if(Math.abs(ballView.x)>1||(1-ballView.y)*H/2>$('bottom').getBoundingClientRect().top)
          throw Error('Ball außerhalb');
        const pass=sc.ans.startsWith('pass:');
        if(pass&&GUARD[sc.ans.slice(5)]!==role(sc.helper))throw Error('Zuordnung');
        return [sc.ans,sc.fake,sc.driveRead.choices,sc.helper];
      };
    }""")
    for mode in [4,5]:
        for level in [2,3]:
            rows = page.evaluate('''([m,l])=>Array.from({length:12},(_,i)=>driveCase(i+1,m,l))''',[mode,level])
            assert all(r[0] in r[2] for r in rows)
            assert rows[0][0]=='pass:C' and rows[5][0]=='drive'
            print(mode,level,'Hilfe',sum(r[0]!='drive' for r in rows),
                  'mehrdeutig',sum(len(r[2])>1 for r in rows),flush=True)
    page.evaluate('''()=>{
      const check=(v,m)=>{if(!v)throw Error(m)};
      for(const dt of [1/30,1/60]){
        for(const [seed,answer] of [[1,'pass:C'],[6,'drive'],[12,'pass:RW']]){
          const [a,fake,options,helper]=driveCase(seed,5,2,dt);
          check(a===answer,'Abweichung '+seed+' '+a);
          const frame=()=>JSON.stringify([players.map(p=>[p.x,p.z]),G.sc.helper,G.sc.ans,ball.owner.role]);
          const original=frame();
          resolve(a);
          if(seed===12){
            const D=role(helper),X=role('RW');
            const dist=()=>Math.hypot(D.x-X.x,D.z-X.z);
            const old=dist();
            for(let i=0;i<30;i++)update(1/30);
            check(dist()<old&&dist()>.55,'Close-out');
          }
          __ffUntil(()=>G.phase==='feedback',20,1/30);
          check(G.phase==='feedback'&&G.results.length===1,'Auswertung');
          $('replayBtn').click();
          __ffUntil(()=>G.phase==='decide',10,1/30);
          check(original===frame(),'Wiederholung '+seed);
          $('guideSkip').click();
        }
      }
      for(const [seed,answer] of [[55,'drive'],[97,'pass:RW']]){
        auditStart({mode:5,level:2,seed:12,play:'top',variant:'drive'});
        __ffUntil(()=>G.phase==='decide',10,1/60);
        G.sc=makeFollow(G.sc,'kick',seed);continueApproach();
        __ffUntil(()=>G.phase==='decide',10,1/60);
        check(G.sc.ans===answer,'Hilfe.mp4 '+seed+' '+G.sc.ans);
      }
      driveCase(1,5,2);
      const c=role('C'),cover=role('dK');
      cover.x=lerp(Hd.x,c.x,.6);cover.z=lerp(Hd.z,c.z,.6);
      readDrive(G.sc);
      check(G.sc.driveRead.reset&&!G.sc.driveRead.choices.includes('pass:C'),'Sicherungspass');
      resolve(G.sc.ans);
      __ffUntil(()=>G.phase==='feedback',15);
      check(G.phase==='feedback'&&G.results[0].ok&&!G.sc.finishPlan,'Neu aufbauen');
      driveCase(4,5,3);
      check(!G.sc.driveRead.choices.includes('pass:C')&&G.sc.notes['pass:C'],'Passweg durch dC');
      for(const choice of ['drive','pass:RW','pass:C']){
        const [a,fake,options]=driveCase(12,5,3);
        check(options.includes('drive')&&options.includes('pass:RW'),'Grenzfall');
        const ok=choice!=='pass:C';
        resolve(choice);resolve(choice);
        check(G.results.length===1&&G.results[0].ok===ok&&(G.score>0)===ok,'Wertung '+choice);
        __ffUntil(()=>G.phase==='feedback',20,1/30);
        check(G.phase==='feedback'&&!!G.quiz!==ok,'Feedback '+choice);
        if(ok){
          check(G.sc.ans===choice,'Taktikbrett');
          $('replayBtn').click();__ffUntil(()=>G.phase==='decide',10,1/30);
          check(G.sc.ans===choice,'Alternative vormachen');
          $('guideSkip').click();
        }
      }
      const actions=new Set();
      for(let seed=1;seed<=12;seed++){
        auditStart({mode:5,level:3,seed,play:'top',variant:'helpL'});
        G.sc.chainWanted=true;__ffUntil(()=>G.phase==='decide');resolve(G.sc.ans);
        __ffUntil(()=>G.phase==='decide');
        const sc=G.sc;
        check(sc.cutRead.choices.includes(sc.ans),'Pass und geh');
        check(window.__snd.voice.file(sc.rule),'Merksatz '+sc.rule);
        actions.add(sc.ans);
        const D=role('dH'),[ux,uz]=unitV(-Hd.x,-Hd.z);
        D.x=Hd.x+ux;D.z=Hd.z+uz;readCut(sc);
        check(sc.ans==='shot','Verteidiger vor dir');
        D.x+=uz*1.3;D.z-=ux*1.3;readCut(sc);
        check(sc.ans==='drive','Verteidiger seitlich');
      }
      check(actions.size===2,'Beide Reaktionen auf den Pass erwartet');
      auditStart({mode:5,level:2,seed:12,play:'backdoor',variant:'cut'});
      __ffUntil(()=>G.phase==='decide');
      resolve('pass:W');
      const D=role('dW'),end=pathEnd(D),cut=pathEnd(role('W'));
      check(Math.hypot(end.x-cut.x,end.z-cut.z)<1,'Backdoor');
      __ffUntil(()=>G.phase==='feedback',20);
      check(G.phase==='feedback','Backdoor ohne Abschluss');
    }''')
    for w,h in [(844,390),(375,667)]:
        page.set_viewport_size(dict(width=w,height=h))
        page.evaluate('''()=>{
          for(const seed of [1,6,12])for(const mode of [4,5])driveCase(seed,mode,2);
        }''')
    browser.close()
