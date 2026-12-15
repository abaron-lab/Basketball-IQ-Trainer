"""Check the optional cameras and replay reset, including the projected pass targets."""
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
    for view in ['coach','broadcast','player','still']:
        page = setup(browser, srv.server_port, args, f'&cam={view}&orbit')
        for play,variant in [('top','sag'),('whelp','busy'),('ptrail','lay'),('rimrun','back')]:
            page.evaluate("""([play,variant])=>{
                auditStart({play,variant,level:1,mode:5,seed:116});
                G.replay=true;
                const start=cam.position.clone();
                for(let i=0;i<400&&G.phase==='approach';i++)update(1/60);
                if(G.phase!=='decide'||camMode)throw Error('Stopp');
                if(stillCam&&start.distanceTo(cam.position)>.001)throw Error('Bewegung');
                const matrix=()=>cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse);
                const before=matrix(),[range,reset,next]=$('orbitControls').children;
                for(const p of players.filter(p=>p===Hd||p.sel||p===ball.owner)){
                    const v=V(p.x,1.1,p.z).project(cam);
                    if(Math.max(Math.abs(v.x),Math.abs(v.y),Math.abs(v.z))>1||!p.rig.root.visible)
                        throw Error(play+' fehlt '+p.role+' '+v.toArray());
                }
                for(const angle of [-180,-90,45,135]){
                    range.value=angle;range.oninput();
                    if(!matrix().elements.every(Number.isFinite)||cam.position.y>6.4)throw Error('Orbit');
                }
                reset.click();
                if(!before.equals(matrix()))throw Error('Reset');
                next.click();
                if(G.phase!=='outcome'||$('orbitControls'))throw Error('Weiter');
            }""",[play,variant])
            print(view,play,flush=True)
        page.close()
    browser.close()
