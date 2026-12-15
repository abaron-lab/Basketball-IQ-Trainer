"""Pass contacts and transitions with real GLB hands."""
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
    for dt in [1/60,1/20]:
        print(page.evaluate("""dt=>{
          const check=(v,m)=>{if(!v)throw Error(m)};
          const palm=(p,i)=>p.rig.arms[i].palm.getWorldPosition(new T3.Vector3()).distanceTo(ballMesh.position);
          const cases=[];
          for(const [play,variant,choice,type] of [
              ['top','helpL','pass:LW','push'],['top','helpR','pass:RW','push'],
              ['backdoor','cut','pass:W','bounce'],['top','helpL','pass:RW','tip']]){
            auditStart({mode:5,level:2,seed:12,play,variant});
            __ffUntil(()=>G.phase==='decide',10,dt);
            resolve(choice);
            const pass=ball.pass;
            check(pass&&!!pass.side===(type==='push')&&!!pass.tip===(type==='tip')&&
              !!pass.bounce===(type==='bounce'),type+' '+[pass?.side,pass?.tip,pass?.bounce]);
            __ffUntil(()=>!!ball.fl,2,dt);
            const f=ball.fl,side=pass.side>0?1:0;
            if(pass.side){
              check(Math.abs(palm(pass.from,side)-BALL_RADIUS)<.001,'Abwurf');
              check(palm(pass.from,1-side)>.24,'Zweite Hand');
            }
            const speed=Math.hypot(f.b.x-f.a.x,f.b.z-f.a.z)/f.d;
            check(speed>3&&speed<16,'Tempo '+speed);
            check(Math.abs(ball.spinAxis.length()-1)<1e-6,'Rotation');
            let tips=0,low=10;
            const spin=ball.spin;
            for(let i=0;i<120&&ball.fl;i++){
              const before=ball.fl;
              update(dt);
              low=Math.min(low,ball.y);
              if(before!==ball.fl&&ball.fl?.tipped){
                tips++;check(Math.abs(palm(pass.receiver,1)-BALL_RADIUS)<.001,'Ablenkung '+[palm(pass.receiver,1),BALL_RADIUS,ball.x,ballMesh.position.x,before.t,before.d]);
              }
            }
            check(tips===+(type==='tip')&&ball.owner===pass.receiver,'Fang');
            check(Math.abs(ball.spin-spin)>.1,'Drall');
            check(Math.abs(Math.min(palm(ball.owner,0),palm(ball.owner,1))-BALL_RADIUS)<.001,'Fanghand');
            if(type==='bounce'){
              check(f.floor.hit&&low>=BALL_RADIUS-.001&&low<.32,'Boden '+low);
              const t=f.floor.time;
              advancePass({...f,t},0);check(Math.abs(ball.y-BALL_RADIUS)<1e-8,'Kontakt');
            }
            __ffUntil(()=>G.phase==='feedback',20,dt);
            check(G.phase==='feedback'&&G.results.length===1&&G.results[0].ok===(type!=='tip'),'Wertung');
            cases.push([type,pass.side,speed.toFixed(2),low.toFixed(2)]);
          }
          return cases;
        }""", dt),flush=True)
    browser.close()
