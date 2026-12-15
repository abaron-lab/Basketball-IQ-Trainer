"""Film the same decisions before and after the pass and finish changes."""
import functools
import subprocess
import threading
from contextlib import ExitStack
from pathlib import Path
from types import SimpleNamespace
from audit_3d import ROOT, Quiet, Server, launch_kw, setup
from playwright.sync_api import sync_playwright

out = ROOT / 'shots/121'
args = SimpleNamespace(width=390, height=844, three=Path('package'))
clips = [
    ('backdoor','cut',12,'pass:W','Bodenpass zum Backdoor-Cut',104),
    ('top','helpL',12,'pass:RW','Passweg zugestellt · Ballgewinn',67),
    ('top','helpL',12,'pass:LW','Pass zum freien Flügel',60),
    ('top','drive',28,'drive','Korbleger · Brett und Ring',112),
    ('top','sag',12,'shot','Freier Wurf · gleiche Entscheidungspunkte',128),
]
with ExitStack() as stack, sync_playwright() as pw:
    browser = pw.chromium.launch(**launch_kw())
    views = []
    for path in [out/'base', ROOT]:
        srv = stack.enter_context(Server(('127.0.0.1',0),functools.partial(Quiet,directory=path)))
        threading.Thread(target=srv.serve_forever,daemon=True).start()
        views.append(setup(browser,srv.server_port,args))
    title = browser.new_page(viewport=dict(width=780,height=76))
    playlist = []
    for index,(play,variant,seed,choice,label,count) in enumerate(clips):
        print(label,flush=True)
        for side,page in enumerate(views):
            page.evaluate("""([play,variant,seed,choice])=>{
              auditStart({mode:5,level:2,seed,play,variant});
              G.noLimit=true;
              __ffUntil(()=>G.phase==='decide',10,1/60);
              window.takeFrame=i=>{
                if(i===7)resolve(choice);
                for(let j=0;j<(i<=38?2:4);j++)if(G.phase==='outcome')update(1/60);
                draw(1/20);
              };
            }""",[play,variant,seed,choice])
            movie = subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','image2pipe',
                '-framerate','20','-i','-','-pix_fmt','yuv420p','-c:v','libx264','-crf','16',
                out/f'{index}-{side}.mp4'],stdin=subprocess.PIPE)
            for i in range(count):
                page.evaluate('takeFrame',i)
                movie.stdin.write(page.screenshot(animations='disabled'))
            movie.stdin.close()
            assert movie.wait()==0
        title.set_content(f"""<style>body{{margin:0;background:#101932;color:white;text-align:center;
        font:bold 22px system-ui}}h1{{font-size:21px;margin:6px;color:#ffca50}}
        div{{float:left;width:50%}}</style><h1>{label}</h1><div>Vorher</div><div>Nachher</div>""")
        title.screenshot(path=out/'title.png')
        subprocess.run(['ffmpeg','-loglevel','error','-y','-i',out/f'{index}-0.mp4','-i',out/f'{index}-1.mp4',
            '-loop','1','-framerate','20','-i',out/'title.png','-filter_complex',
            '[0:v][1:v]hstack=shortest=1[pair];[2:v][pair]vstack=shortest=1',
            '-pix_fmt','yuv420p','-c:v','libx264','-crf','17',out/f'{index}.mp4'],check=True)
        playlist.append(f"file '{index}.mp4'")
    browser.close()
    (out/'files.txt').write_text('\n'.join(playlist))
    subprocess.run(['ffmpeg','-loglevel','error','-y','-f','concat','-i',out/'files.txt',
                    '-c','copy','-movflags','+faststart',out/'Abschluesse.mp4'],check=True)
