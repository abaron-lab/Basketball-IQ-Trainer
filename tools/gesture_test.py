"""Prüft Wurfhand und Jubelauswahl im geladenen Spielermodell."""
import functools
import threading
from types import SimpleNamespace

from audit_3d import ROOT, Quiet, Server, launch_kw, setup
from playwright.sync_api import sync_playwright

args = SimpleNamespace(width=390, height=844, three=ROOT/'package')
with Server(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT)) as srv, sync_playwright() as pw:
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(**launch_kw())
    page = setup(browser, srv.server_port, args)
    for hz in (30, 60, 120):
        result = page.evaluate("""hz=>{
          auditStart({mode:4,level:1,seed:116,play:'top',variant:'sag'});
          while(G.phase!=='decide')update(1/hz);
          resolve(G.sc.ans);
          const arm=Hd.rig.arms[0],pos=b=>b.getWorldPosition(new T3.Vector3());
          let contact=[],follow=[],release;
          for(let i=0;i<Math.ceil(.5*hz);i++){
            update(1/hz);
            const palm=pos(arm.palm),dir=palm.clone().sub(pos(arm.hand)).normalize();
            const t=Hd.act.t;
            if(t>=.165&&ball.owner===Hd){
              contact.push(palm.distanceTo(new T3.Vector3(ball.x,ball.y,-ball.z)));
              release=dir.y;
            }
            if(t>=.34&&t<.49)follow.push(dir.y);
          }
          return {contact,release,follow};
        }""", hz)
        print(hz, result)
        assert result['contact'] and all(.10 < x < .16 for x in result['contact'])
        assert result['release'] > .85 and max(result['follow']) < -.25
    gestures = page.evaluate("""()=>{
      auditStart({mode:5,level:2,seed:116,play:'top',variant:'sag'});
      const rows=[];
      for(let i=1;i<=5;i++){
        G.round=i;
        rows.push(players.filter(p=>p.team==='off').map(p=>{
          act(p,'cheer',2.2,{dl:.1});
          for(let j=0;j<20;j++)poseP(p,1/60);
          const c=p.rig.cur;
          if(!(c['w_'+c.ck]>.8))throw Error('Jubel nicht eingeblendet');
          return c.ck;
        }));
      }
      return rows;
    }""")
    print(gestures)
    for group in [*gestures, *zip(*gestures)]:
        assert len(set(group)) == 5
    for width,height in [(390,844),(844,390)]:
        page.set_viewport_size(dict(width=width,height=height))
        results = page.evaluate("""()=>{
          const rows=[];
          // Richtige Wahl trifft immer, ein Fehlwurf (kein Jubel) kommt nur nach falscher Wahl.
          for(const [variant,seed,round,wrong] of [
            ['drive',1,1],['drive',4,1],['sag',1,1],['sag',1,2],['drive',24,1,'shot'],['helpL',12,1,'shot']
          ]){
            auditStart({mode:5,level:2,seed,play:'top',variant});
            G.round=round;G.noLimit=true;
            __ffUntil(()=>G.phase==='decide',10,1/30);
            resolve(wrong||G.sc.ans);
            __ffUntil(()=>shooter?.rig.cur.dt2>.4||G.phase==='feedback',15,1/30);
            const c=shooter.rig.cur;
            if(players.some(p=>p!==shooter&&p.act?.gesture))throw Error('Mitspieler');
            if(G.sc.finishPlan.make!==!wrong)throw Error('Treffer');
            if(G.sc.finishPlan.make){
              if(!camMode?.celebration||!shooter.rig.root.visible||shooter.jy>0)
                throw Error('Jubel nicht sichtbar oder vor der Landung');
              cam.updateMatrixWorld();
              for(const arm of shooter.rig.arms){
                const v=arm.palm.getWorldPosition(new T3.Vector3()).project(cam);
                if(Math.max(Math.abs(v.x),Math.abs(v.y))>.94)throw Error('Hand am Bildrand');
              }
            }else if(camMode?.celebration||shooter.act?.gesture)throw Error('Jubel nach Fehlwurf');
            rows.push(c.ck||null);
          }
          shooter={x:TC+.01,z:0};
          if(!madeThree())throw Error('Eckendreier');
          shooter={x:0,z:-R3};
          if(madeThree())throw Error('Wurf auf der Linie');
          shooter=null;
          return rows;
        }""")
        print(width, height, results)
        assert results == ['flex','flex','threeUp','threeWide',None,None]
    browser.close()
