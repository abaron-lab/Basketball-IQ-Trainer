"""Combine the two compare_3d runs as labelled side-by-side videos."""
from pathlib import Path
import subprocess
from playwright.sync_api import sync_playwright

root = Path("shots")
groups = {
    'Kamera': [('whelp','Mitspieler in Not'),('p3on1','Drei gegen einen'),
               ('ptrail','Nachläufer'),('rimrun','Rim Run')],
    'Bewegung': [('dpass','Ballgewinn · halbes Tempo'),('backdoor','Backdoor-Cut'),
                 ('dkick','Durchbruch und Pass'),('top','Handwechsel und Wurf')],
}
with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(viewport=dict(width=780,height=76))
    for group, clips in groups.items():
        lines = []
        for play,title in clips:
            page.set_content(f"""<style>body{{margin:0;background:#101932;color:#fff;text-align:center;
                font: bold 22px system-ui}}h1{{font-size:21px;margin:6px;color:#ffca50}}
                div{{float:left;width:50%}}</style><h1>{title}</h1><div>Vorher</div><div>Nachher</div>""")
            label = root/f'{play}-title.png'
            page.screenshot(path=label)
            target = root/f'{play}-vergleich.mp4'
            subprocess.run(['ffmpeg','-loglevel','error','-y','-i',root/'vorher'/f'{play}.mp4',
                '-i',root/'nachher'/f'{play}.mp4','-loop','1','-framerate','15','-i',label,
                '-filter_complex','[0:v][1:v]hstack=shortest=1[pair];[2:v][pair]vstack=shortest=1',
                '-pix_fmt','yuv420p','-c:v','libx264','-crf','17',target],check=True)
            lines.append(f"file '{target.name}'")
        playlist = root/f'{group}.txt'
        playlist.write_text('\n'.join(lines))
        subprocess.run(['ffmpeg','-loglevel','error','-y','-f','concat','-i',playlist,
                        '-c','copy','-movflags','+faststart',root/f'{group}.mp4'],check=True)
    browser.close()
