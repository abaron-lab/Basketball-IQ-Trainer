"""Compare every ball position through contact and rebound in the guided replay."""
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
    print(page.evaluate("""()=>{
      const check=(v,m)=>{if(!v)throw Error(m)};
      const step=advanceSimulation;
      let frames=[],flight;
      advanceSimulation=(dt,raw)=>{
        const active=G.phase==='outcome';
        step(dt,raw);
        if(!active)return;
        if(ball.fl?.shot)flight=ball.fl;
        frames.push([ball.x,ball.y,ball.z]);
      };
      const cases=[];
      for(const [play,variant,seed] of [
        ['top','drive',1],['top','drive',24],['top','drive',28],['top','drive',4],
        ['top','drive',5],['top','drive',6],['backdoor','cut',12],['top','helpL',12],
        ['top','sag',1],['top','sag',12]]){
        auditStart({mode:5,level:2,seed,play,variant});
        G.noLimit=true;
        __ffUntil(()=>G.phase==='decide',10,1/30);
        frames=[];flight=null;
        resolve(G.sc.ans);__ffUntil(()=>G.phase==='feedback',20,1/30);
        check(flight&&G.phase==='feedback'&&G.score===100&&G.results.length===1,'Abschluss');
        const original=frames,plan=G.sc.finishPlan,m=flight.motion;
        const row=[variant,seed,shooter.dside,plan.make,plan.bank,m.boards||0,m.hits,!!m.guided];
        check(plan.make===!!flight.scored,'Treffer');
        $('replayBtn').click();__ffUntil(()=>G.phase==='decide',15,1/60);
        frames=[];
        $('orbitControls').lastElementChild.click();$('orbitControls').lastElementChild.click();
        __ffUntil(()=>G.phase==='feedbackDemo',30,1/20);
        const delta=frames.map((f,i)=>Math.hypot(...f.map((n,j)=>n-(original[i]?.[j]??0))));
        row.push(original.length,frames.length,Math.max(...delta).toFixed(6),delta.findIndex(d=>d>.0001));
        check(frames.length===original.length&&Math.max(...delta)<1e-6,'Flug '+row);
        if(variant==='drive'){
          check(plan.layup&&shooter.dside===-Math.sign(shooter.x),'Wurfhand');
          if(plan.bank)check(m.boards,'Brett');
          if(!plan.make)check(m.hits,'Rebound');
        }
        cases.push(row);
        $('guideSkip').click();
      }
      check(new Set(cases.filter(r=>r[0]==='drive').map(r=>r[2]+' '+r[3])).size===4,'Beide Seiten');
      return cases;
    }"""),flush=True)
    browser.close()
