"""Vergleicht zwei Git-Stände mit demselben Spielzug im Chromium-Fenster."""
import argparse
import contextlib
import functools
import http.server
import json
import statistics
import sys
import subprocess
import tempfile
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser import launch_kw
from smoke_test import Server

ROOT=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser()
parser.add_argument('--base',default='7a5e1b8d7c1e41930461b29b40baab030af5a2b0')
parser.add_argument('--three',type=Path,required=True,help='Entpacktes Paket three@0.149.0')
parser.add_argument('--chrome')
parser.add_argument('--runs',type=int,default=3)
parser.add_argument('--possession',action='store_true',help='Zusätzlich vollständige Angriffe im neuen Stand messen')
args=parser.parse_args()

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass

@contextlib.contextmanager
def serve(path):
    with Server(('127.0.0.1',0),functools.partial(Quiet,directory=str(path))) as server:
        t=threading.Thread(target=server.serve_forever,daemon=True);t.start()
        try:
            yield f'http://127.0.0.1:{server.server_port}'
        finally:
            server.shutdown();t.join()

def measure(browser,url,possession=False):
    with browser.new_context(viewport=dict(width=390,height=844),device_scale_factor=2,service_workers='block') as ctx:
        page=ctx.new_page()
        page.on('pageerror',lambda e: print(e,flush=True,file=sys.stderr))
        page.route('**/config.js',lambda route:route.abort())
        def local_three(r):
            path=args.three/r.request.url.split('three@0.149.0/')[1]
            r.fulfill(path=path,content_type='application/javascript')
        page.route('https://cdn.jsdelivr.net/npm/three@0.149.0/**',local_three)
        page.add_init_script("""let seed=4173;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
            window.framesByPhase={approach:[],cinema:[]};let prev=0,previous='';
            function tick(now){let p=document.body?.classList.contains('cinema')?'cinema':window.__G?.phase;
              if(p===previous&&framesByPhase[p])framesByPhase[p].push(now-prev);
              if(window.__glb?.()&&!window.readyMs)window.readyMs=now;
              prev=now;previous=p;requestAnimationFrame(tick);}requestAnimationFrame(tick);""")
        page.goto(url)
        page.wait_for_function('window.readyMs>0')
        gpu=page.evaluate("""()=>{const gl=renderer.getContext(),e=gl.getExtension('WEBGL_debug_renderer_info');
            return e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):''}""")
        if not gpu or any(s in gpu.lower() for s in ('swiftshader','llvmpipe','software')):
            raise RuntimeError(f'Hardware-GPU nicht nachweisbar ({gpu})')
        if page.locator('#welcome').is_visible():page.click('#wSkip')
        page.click('#age .lvb[data-age="U12"]')
        if possession:
            page.evaluate("G.level=2;G.mode=5;startMatch('training');G.match.seed=12;G.match.count=0;beginPossession()")
            for _ in range(3):
                page.wait_for_function("__G.phase==='decide'")
                page.evaluate('resolve(G.sc.ans)')
        else:
            page.evaluate("window.__bag=[['top','sag']];G.noLimit=true;G.rounds=1")
            page.click('#startBtn')
            page.wait_for_function("__G.phase==='decide'")
            page.click('#tags [data-c="shot"], #bottom [data-c="shot"]')
        page.wait_for_function("__G.phase==='feedback'",timeout=90000)
        data=page.evaluate("""()=>({gpuRatio:renderer.getPixelRatio(),loadMs:readyMs,
          heapBytes:performance.memory?.usedJSHeapSize,webgl:{...renderer.info.memory},frames:framesByPhase})""")
        data['gpu']=gpu
        for phase,times in data.pop('frames').items():
            if not times:raise RuntimeError('Keine Bilder in '+phase)
            times.sort()
            data[phase]=dict(frames=len(times),meanMs=statistics.mean(times),medianMs=statistics.median(times),
                             p95Ms=times[int(.95*(len(times)-1))],over25=sum(t>25 for t in times))
        return data

with tempfile.TemporaryDirectory() as tmp:
    # Entire matching baseline, including its compatible js/rig.js.
    archive=subprocess.check_output(['git','archive',args.base],cwd=ROOT)
    subprocess.run(['tar','-x','-C',tmp],input=archive,check=True)
    with serve(tmp) as old,serve(ROOT) as new,sync_playwright() as pw:
        kw=launch_kw(args.chrome)
        kw['headless']=False;kw['args'].append('--enable-precise-memory-info')
        with pw.chromium.launch(**kw) as browser:
            results={'vorher':[],'nachher':[]}
            for run in range(args.runs):
                order=[('vorher',old),('nachher',new)]
                for label,url in (order if run%2==0 else reversed(order)):
                    results[label].append(measure(browser,url))
            if args.possession:
                results['ballbesitz']=[measure(browser,new,True) for _ in range(args.runs)]
            print(json.dumps(results,indent=2))
            for phase in ('approach','cinema'):
                def median(label):
                    return statistics.median(r[phase]['meanMs'] for r in results[label])
                assert median('nachher')<=1.2*median('vorher'),phase+' über 120 %'
