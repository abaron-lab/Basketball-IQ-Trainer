"""Vergleich im Querformat. Der Ton folgt der unteren Aufnahme in Spielzeit."""
import base64
import functools
import subprocess
import threading
from contextlib import ExitStack
from pathlib import Path
from types import SimpleNamespace
from audit_3d import ROOT, Quiet, Server, launch_kw, setup
from playwright.sync_api import sync_playwright

out = ROOT / 'shots/122'
args = SimpleNamespace(width=844, height=390, three=Path('package'))
clips = [('pass:LW', 'Freier Flügel', 145), ('pass:RW', 'Abgefangen', 54)]
# OfflineAudioContext mit der gleichen Uhr wie das Bild weiterlaufen lassen.
sound = """async frames=>{
  muted=false;voiceOn=true;mbI();vbI();
  const a=new OfflineAudioContext(2,frames*2400,48000);
  AC=a;MIX=null;smpOn=true;vPre=true;
  await Promise.all(Object.entries(SMP_N).map(async ([name,n])=>{
    SMP[name]=await Promise.all(Array.from({length:n},async (_,i)=>{
      const b=await a.decodeAudioData(await (await fetch('sfx/'+name+(i+1)+'.mp3')).arrayBuffer());
      b.ng=name==='cheer'?1:normG(b);return b;
    }));
  }));
  mix();
  const first=a.suspend(0);
  window.rendered=a.startRendering();await first;
}"""
wav = """async ()=>{
  AC.resume();
  const b=await rendered,lr=[b.getChannelData(0),b.getChannelData(1)];
  const data=new Int16Array(b.length*2);
  for(let i=0;i<data.length;i++)data[i]=32767*clamp(lr[i%2][i>>1],-1,1);
  const bytes=new Uint8Array(data.buffer);let s='';
  for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));
  AC=null;MIX=null;muted=true;voiceOn=false;
  return btoa(s);
}"""
with ExitStack() as stack, sync_playwright() as pw:
    browser = pw.chromium.launch(**launch_kw())
    views = []
    for path in [out/'base', ROOT]:
        srv = stack.enter_context(Server(('127.0.0.1',0),functools.partial(Quiet,directory=path)))
        threading.Thread(target=srv.serve_forever,daemon=True).start()
        views.append(setup(browser,srv.server_port,args,lite=False))
    playlist = []
    ff = ['ffmpeg','-loglevel','error','-y']
    for index,(choice,label,count) in enumerate(clips):
        for side,page in enumerate(views):
            print(label,side,flush=True)
            page.evaluate("""([choice,label])=>{
              auditStart({mode:5,level:2,seed:2,play:'top',variant:'helpL'});
              G.noLimit=true;
              __ffUntil(()=>G.phase==='decide',10,1/60);
              let caption=document.getElementById('caption')||document.createElement('span');
              caption.id='caption';document.body.appendChild(caption);caption.textContent=label;
              caption.style='position:fixed;bottom:6px;left:8px;z-index:9999;background:#101932ed;color:#fff;padding:6px 12px;border-radius:8px;font:bold 15px system-ui';
              window.takeFrame=async i=>{
                if(i&&AC){const next=AC.suspend(i/20);AC.resume();await next}
                if(i===8)resolve(choice);
                for(let j=0;j<3;j++)if(G.phase==='outcome')update(1/60);
                draw(.05);
              };
            }""",[choice,('Nachher · ' if side else 'Vorher · ')+label])
            if side:
                page.evaluate(sound,count)
            movie = subprocess.Popen(ff+['-f','image2pipe','-framerate','20','-i','-',
                '-pix_fmt','yuv420p','-c:v','libx264','-crf','16',out/f'{index}-{side}.mp4'],stdin=subprocess.PIPE)
            for i in range(count):
                page.evaluate('takeFrame',i)
                movie.stdin.write(page.screenshot(animations='disabled'))
            movie.stdin.close()
            assert movie.wait()==0
            if side:
                print(page.evaluate('[hallEvent,G.phase,G.sc.finishPlan?.make]'),flush=True)
                (out/'track.raw').write_bytes(base64.b64decode(page.evaluate(wav)))
        subprocess.run(ff+['-i',out/f'{index}-0.mp4','-i',out/f'{index}-1.mp4',
            '-f','s16le','-ar','48000','-ac','2','-i',out/'track.raw','-filter_complex',
            '[0:v][1:v]vstack=shortest=1','-pix_fmt','yuv420p','-c:v','libx264','-crf','17',
            '-c:a','aac','-b:a','160k',out/f'{index}.mp4'],check=True)
        playlist.append(f"file '{index}.mp4'")
    browser.close()
    (out/'files.txt').write_text('\n'.join(playlist))
    subprocess.run(ff+['-f','concat','-i',out/'files.txt','-c','copy','-movflags','+faststart',
                       out/'Halle.mp4'],check=True)
