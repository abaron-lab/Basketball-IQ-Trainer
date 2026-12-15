"""Record fixed-step reference scenes from #116, with the original GLB rigs."""
import argparse
import functools
import subprocess
import tempfile
import threading
from pathlib import Path
from audit_3d import ROOT, Quiet, Server, launch_kw, setup
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("out", type=Path)
parser.add_argument("--three", type=Path, default=Path("package"))
parser.add_argument("--root", type=Path, default=ROOT)
args = parser.parse_args()
args.width, args.height = 390, 844
args.out.mkdir(parents=True, exist_ok=True)
with Server(("127.0.0.1", 0), functools.partial(Quiet, directory=args.root)) as srv, sync_playwright() as pw:
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(**launch_kw())
    page = setup(browser, srv.server_port, args)
    for play, variant in [('whelp','come'),('p3on1','lay'),('ptrail','lay'),('rimrun','run'),
                          ('dpass','post'),('backdoor','cut'),('dkick','kickL'),('top','sag')]:
        print(play, flush=True)
        page.evaluate("""([play,variant])=>{
            auditStart({play,variant,mode:4,level:1,seed:116});
            window.stepScene=n=>{
                for(let i=0;i<n;i++){
                    if(G.phase==='decide'&&['dpass','backdoor','dkick','top'].includes(play))resolve(G.sc.ans);
                    if(G.phase!=='decide')update(1/60);
                }
                draw(1/60);
                return G.phase;
            };
        }""", [play,variant])
        with tempfile.TemporaryDirectory() as tmp:
            for i in range(90 if play in ('top','backdoor','dkick') else 60):
                phase = page.evaluate("stepScene", (252 if play=='dpass' else 1) if not i else (2 if play=='dpass' else 5))
                page.screenshot(path=Path(tmp)/f"{i:02}.png", animations="disabled")
                if phase=='decide' and play not in ('dpass','backdoor','dkick','top'):
                    page.screenshot(path=args.out/f"{play}.png")
                    break
            subprocess.run(['ffmpeg','-loglevel','error','-y','-framerate','15','-i',tmp+'/%02d.png',
                            '-vf','tpad=stop_mode=clone:stop_duration=1','-pix_fmt','yuv420p',
                            '-c:v','libx264','-crf','16',args.out/f'{play}.mp4'],check=True)
    browser.close()
