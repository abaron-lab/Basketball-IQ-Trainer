"""Bewegungstest: spielt jeden Spielzug jeder Variante einmal richtig und einmal falsch und prüft die Laufwege.

Gemeldet wird
- Tempo: eine Figur läuft schneller als --vmax m/s (Standard 8; goTo begrenzt die Spitze auf RUN_MAX = 7,
  Ausweichen und Rückkehr zum Weg dürfen etwas darüber liegen). Zu schnelle Wege sehen aus, als würde die Figur rennen
  wie im Zeitraffer.
- Ball in den Händen: eine Figur läuft länger als --hold s schneller als 2,5 m/s und hält dabei den Ball
  (ball.hold, ohne Fangen, Pass, Wurf oder Korbleger). Wer mit dem Ball läuft, muss dribbeln.

Aufruf:
  python3 tools/motion_test.py --three package/build/three.min.js [--pos pg,wing,center,def] [--level 1,2,3] [--plays wreb,wfill] [--gpu]

Liegt neben three.min.js auch package/examples/jsm (tar xzf three-0.149.0.tgz package/build package/examples/jsm),
kommen GLTFLoader und SkeletonUtils von dort statt von jsDelivr.
Ohne GPU dauert eine Position ca. 3–6 Minuten (Spielzeit wird ohne Rendern vorgespult).
"""
import argparse, asyncio, json, pathlib, threading, functools, http.server, sys, urllib.parse
from playwright.async_api import async_playwright
from browser import launch_kw

ROOT = pathlib.Path(__file__).resolve().parent.parent

# Misst pro Runde und Figur das höchste Tempo und die Zeit, in der sie mit gehaltenem Ball läuft.
PROBE = '''(()=>{window.__MT={cur:null};const op=window.poseP;
window.poseP=function(p,dt){op(p,dt);const S=window.__MT.cur;if(!S||dt<=0||__G.phase==='decide')return;
  const st=S[p.role]||(S[p.role]={max:0,maxAt:'',run:0,runMax:0});const v=(p.travel||0)/dt;
  if(v<15&&v>st.max){st.max=v;st.maxAt=__G.phase+' '+__G.t.toFixed(2)+' s';}
  const held=ball.owner===p&&ball.hold&&!ball.pass&&!(p.act&&/catch|shoot|layup|pass/.test(p.act.k));
  if(held&&v>2.5){st.run+=dt;st.runMax=Math.max(st.runMax,v);}};})()'''

# Wählt die richtige oder eine falsche Antwort und löst sie aus
CHOOSE = '''w=>{const sc=__G.sc,o=sc.spots?sc.spots.map(s=>'spot:'+s.id):
    ['drive','shot'].filter(k=>sc.labels[k]).concat(__players().filter(p=>p.sel).map(p=>'pass:'+p.role));
  const c=w==='richtig'?sc.ans:o.find(x=>x!==sc.ans)||sc.ans;resolve(c);return c;}'''

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

async def run(a):
    three = pathlib.Path(a.three)
    jsm = three.parent.parent / 'examples' / 'jsm'
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    bad = []
    async with async_playwright() as p:
        b = await p.chromium.launch(**launch_kw(a.chrome))
        for pos, lv in [(x, l) for l in a.level.split(',') for x in a.pos.split(',')]:
            pg = await b.new_page(viewport={'width': 390, 'height': 844})
            pg.set_default_timeout(240000)
            # Eigene Schleife anhalten: Die Runden laufen nur über __ffUntil, sonst mischen echte Bilder mit
            await pg.add_init_script('(()=>{window.__rafOff=false;const r=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>window.__rafOff?0:r(f);})()')
            await pg.route('**/three.min.js', lambda r: r.fulfill(body=three.read_bytes(), content_type='application/javascript'))
            await pg.route('**/config.js', lambda r: r.abort())
            if jsm.exists():
                def local(r):
                    f = jsm / urllib.parse.urlparse(r.request.url).path.split('/examples/jsm/', 1)[1]
                    return r.fulfill(body=f.read_bytes(), content_type='application/javascript') if f.exists() else r.continue_()
                await pg.route('https://cdn.jsdelivr.net/npm/three@0.149.0/examples/jsm/**', local)
            errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/index.html?lite')
            await pg.wait_for_selector('#menu:not(.hidden)', timeout=120000)
            await pg.wait_for_function('window.__glb()', timeout=120000)
            if await pg.is_visible('#welcome'):
                await pg.click('#wSkip')
            await pg.evaluate('window.__rafOff=true')
            await pg.wait_for_timeout(300)
            await pg.evaluate(PROBE)
            await pg.click(f'#pos .lvb[data-v="{pos}"]')
            await pg.click('#noLimit')
            await pg.click('#age .lvb[data-age="U12"]')
            await pg.click(f'#lvl .lvb[data-l="{lv}"]')
            await pg.evaluate('window.__chain=1')  # zweite Entscheidung immer, wo sie passt (nur Mittel/Profi)
            items = await pg.evaluate('''p=>{const o=[];playsOf(p).forEach(k=>{const vs=new Set();
              [4,5].forEach(m=>[1,2,3].forEach(l=>PLAYS[k].vars(m,l).forEach(v=>vs.add(v))));
              vs.forEach(v=>{o.push([k,v,'richtig']);o.push([k,v,'falsch']);o.push([k,v,'zweite']);});});return o;}''', pos)
            if lv == '1':
                items = [x for x in items if x[2] != 'zweite']
            if a.plays:
                items = [x for x in items if x[0] in a.plays.split(',')]
            if not items:
                await pg.close()
                continue
            await pg.evaluate('b=>{window.__bag=b.map(x=>[x[0],x[1]])}', items)
            await pg.evaluate(f'window.__G.rounds={len(items)}')
            await pg.click('#startBtn')
            for play, var, how in items:
                await pg.wait_for_function('__G.phase==="approach"||__G.phase==="decide"', polling=100)
                await pg.evaluate('__MT.cur={}')
                await pg.evaluate('__ffUntil(()=>__G.phase!=="approach",30)')
                pick = await pg.evaluate(CHOOSE, 'richtig' if how == 'zweite' else how)
                # Zweite Entscheidung (Mittel/Profi, mit __chain=1 immer, wo sie passt): ebenso richtig bzw. falsch wählen
                while await pg.evaluate('__G.phase==="approach" && !!__G.sc.chainOf'):
                    await pg.evaluate('__ffUntil(()=>__G.phase!=="approach",30)')
                    pick += ' → ' + await pg.evaluate(CHOOSE, 'falsch' if how == 'zweite' else how)
                await pg.evaluate('__ffUntil(()=>__G.phase!=="outcome",30)')
                res = await pg.evaluate('__MT.cur')
                for role, s in res.items():
                    if s['max'] > a.vmax:
                        bad.append(f'L{lv} {play}:{var} {how} ({pick}): {role} läuft {s["max"]:.1f} m/s ({s["maxAt"]})')
                    if s['run'] > a.hold:
                        bad.append(f'L{lv} {play}:{var} {how} ({pick}): {role} läuft {s["run"]:.2f} s mit dem Ball in den Händen (bis {s["runMax"]:.1f} m/s)')
                await pg.evaluate('()=>{G.quiz=null;document.querySelector("#nextBtn").click();}')
            print(f'{pos} Level {lv}: {len(items)} Runden', flush=True)
            if errs:
                bad += [f'{pos} L{lv}: JS-Fehler {e}' for e in errs]
            await pg.close()
        await b.close()
    srv.shutdown()
    for m in bad:
        print('  ' + m)
    print('Bewegung: ' + ('in Ordnung' if not bad else f'{len(bad)} Auffälligkeiten'))
    sys.exit(1 if bad else 0)

if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--three', required=True)
    ap.add_argument('--pos', default='pg,wing,center,def')
    ap.add_argument('--level', default='1,2,3', help='Stufen, z. B. 3 oder 1,2,3')
    ap.add_argument('--plays', help='nur diese Spielzüge, z. B. wreb,wfill')
    ap.add_argument('--vmax', type=float, default=8.0)
    ap.add_argument('--hold', type=float, default=.5)
    ap.add_argument('--chrome')
    asyncio.run(run(ap.parse_args()))
