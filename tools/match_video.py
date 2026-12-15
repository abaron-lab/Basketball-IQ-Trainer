"""Gleicher Auftakt vor und nach #123, im Hochformat auf der lokalen GPU."""
import functools
import subprocess
import threading
from contextlib import ExitStack
from pathlib import Path
from types import SimpleNamespace
from audit_3d import ROOT, Quiet, Server, launch_kw, setup
from playwright.sync_api import sync_playwright

out = ROOT / 'shots/123'
args = SimpleNamespace(width=390, height=844, three=Path('package'))
ff = ['ffmpeg','-loglevel','error','-y']
with ExitStack() as stack, sync_playwright() as pw:
    browser = pw.chromium.launch(**launch_kw())
    for side,path in enumerate([out/'base', ROOT]):
        srv = stack.enter_context(Server(('127.0.0.1',0),functools.partial(Quiet,directory=path)))
        threading.Thread(target=srv.serve_forever,daemon=True).start()
        page=setup(browser,srv.server_port,args,lite=False)
        page.evaluate("""side=>{
          auditStart({mode:5,level:2,seed:12,play:'top',variant:'helpL'});
          if(side){
            startMatch('training');
            G.match.seed=12;G.match.count=0;beginPossession();
          }else{G.noLimit=true;G.sc.chainWanted=true;}
          $('banner').classList.remove('show');
          let wait=0;
          window.takeFrame=()=>{
            if(G.phase==='decide'&&++wait>=19){resolve(G.sc.ans);wait=0;}
            for(let j=0;j<3;j++)if(G.phase!=='feedback')update(1/60);
            draw(.05);
            return G.phase;
          };
        }""",side)
        movie = subprocess.Popen(ff+['-f','image2pipe','-framerate','20','-i','-',
            '-pix_fmt','yuv420p','-c:v','libx264','-crf','16',out/f'{side}.mp4'],stdin=subprocess.PIPE)
        for i in range(440):
            phase=page.evaluate('takeFrame()')
            movie.stdin.write(page.screenshot(animations='disabled'))
            if phase=='feedback':break
        movie.stdin.close()
        assert movie.wait()==0 and phase=='feedback'
        print(side,i,flush=True)
        page.close()
    title=browser.new_page(viewport=dict(width=780,height=56))
    title.set_content("""<style>body{margin:0;background:#101932;color:#ffca50;text-align:center;
        font:bold 20px/56px system-ui}div{float:left;width:50%}</style>
        <div>Vorher · Kurzübung</div><div>Nachher · Ballbesitz</div>""")
    title.screenshot(path=out/'title.png')
    subprocess.run(ff+['-i',out/'0.mp4','-i',out/'1.mp4','-loop','1','-framerate','20','-i',out/'title.png',
        '-filter_complex','[0:v]tpad=stop_mode=clone:stop_duration=2[a];[1:v]tpad=stop_mode=clone:stop_duration=2[b];[a][b]hstack[pair];[2:v][pair]vstack=shortest=1',
        '-pix_fmt','yuv420p','-c:v','libx264','-crf','18','-movflags','+faststart',out/'Ballbesitz.mp4'],check=True)
    browser.close()
