"""Kamera-Ausschnitt im Entscheidungsmoment prüfen (Hochformat, Safari-Leisten).

Spielt je Größe die angegebenen Spielzüge bis zum Entscheidungsmoment, macht Screenshots und misst:
- Anteil der Höhe zwischen Kopfzeile und Steuerung, den die relevanten Spieler (fitPts) einnehmen,
- ob ein Spieler, ein Pass-Schild oder das „DU“-Schild unter der Steuerung (#bottom) liegt,
- edge: kleinster Abstand eines relevanten Spielers (fitPts) zum linken oder rechten Bildrand in px (unter 0 = abgeschnitten).

Safari zeigt im Hochformat oben und unten Leisten. Der Canvas ist 100lvh hoch und reicht darunter,
innerHeight ist nur der sichtbare Teil. Nachgestellt mit --bar: Fenster = sichtbarer Teil, Canvas um
so viele Pixel höher (z. B. 390x664 mit --bar 100).

  python3 tools/fit_test.py --three package/build/three.min.js --size 390x664:100,390x844,375x667,844x390 \
      --bag top:open,break:help --mode 4 --out shots/fit
"""
import argparse, asyncio, os, pathlib, threading, functools, http.server, json
from playwright.async_api import async_playwright
from browser import launch_kw
from smoke_test import Server

ROOT = pathlib.Path(__file__).resolve().parent.parent

MEASURE = '''() => {
  const sc=__G.sc,cam=__cam,cv=document.getElementById('c'),vh=innerHeight,W=innerWidth;
  const b=document.getElementById('bottom').getBoundingClientRect(),top=56;
  let mny=1e9,mxy=-1e9;const v=new THREE.Vector3();cam.updateMatrixWorld();
  const scr=(x,y,z)=>{v.set(x,y,-z).project(cam);return [(v.x+1)/2*W,(1-v.y)/2*cv.clientHeight];};
  const under=[];
  __players().forEach(p=>{if(!p.rig.root.visible)return;const[sx,sy]=scr(p.x,0,p.z);if(sy>b.top+2&&sy<vh&&sx>0&&sx<W)under.push(p.role);});
  let edge=1e9;sc.fitPts.forEach(p=>{const[sx,sy]=scr(...p);mny=Math.min(mny,sy);mxy=Math.max(mxy,sy);edge=Math.min(edge,sx,W-sx);});
  const tags=[...document.querySelectorAll('#tags .tag, #meTag')].filter(e=>e.offsetParent!==null&&!e.classList.contains('hidden')).map(e=>{const r=e.getBoundingClientRect();return {t:e.textContent.trim().slice(0,14),bottom:Math.round(r.bottom),over:r.bottom>b.top+1};});
  const pr=document.getElementById('prompt').getBoundingClientRect();
  return {vh,canvas:cv.clientHeight,bottomTop:Math.round(b.top),promptTop:Math.round(pr.top),
    fill:+((Math.min(mxy,b.top)-Math.max(mny,top))/(b.top-top)).toFixed(2),fitTop:Math.round(mny),fitBottom:Math.round(mxy),
    playersUnderControls:under,tagsUnderControls:tags.filter(t=>t.over).map(t=>t.t),camH:+cam.position.y.toFixed(2),edge:Math.round(edge)};
}'''

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

async def one(b, url, three, size, a):
    dims, _, bar = size.partition(':')
    w, h = map(int, dims.split('x'))
    bar = int(bar or 0)
    pg = await b.new_page(viewport={'width': w, 'height': h}, has_touch=w < h, is_mobile=w < h)
    pg.set_default_timeout(120000)
    await pg.route('**/three.min.js', lambda r: r.fulfill(body=three, content_type='application/javascript'))
    jsm = pathlib.Path(a.three).resolve().parent.parent / 'examples' / 'jsm'
    if jsm.is_dir():  # GLTFLoader usw. lokal, falls jsDelivr nicht erreichbar ist
        await pg.route('https://cdn.jsdelivr.net/npm/three@0.149.0/examples/jsm/**', lambda r: r.fulfill(
            path=jsm / r.request.url.split('examples/jsm/')[1], content_type='application/javascript'))
    await pg.route('**/config.js', lambda r: r.abort())
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(url + '?lite')
    if bar:
        await pg.add_style_tag(content=f'canvas#c{{height:{h + bar}px!important}}')
    await pg.wait_for_selector('#menu:not(.hidden)', timeout=60000)
    await pg.wait_for_function('window.__glb()', timeout=60000)
    if await pg.is_visible('#welcome'):
        await pg.click('#wSkip')
    await pg.click(f'#pos .lvb[data-v="{a.pos}"]')
    await pg.click(f'#age .lvb[data-age="{"U10" if a.mode == "4" else "U12"}"]')
    await pg.click('#noLimit')
    bag = [x.split(':') for x in a.bag.split(',')]
    await pg.evaluate('b=>{window.__bag=b;window.__G.rounds=b.length}', bag)
    await pg.evaluate('dispatchEvent(new Event("resize"))')
    await pg.click('#startBtn')
    out = []
    for i, (play, var) in enumerate(bag):
        await pg.wait_for_function('__G.phase==="approach"||__G.phase==="decide"', timeout=60000)
        await pg.evaluate('__ffUntil(()=>__G.phase!=="approach", 30)')
        await pg.wait_for_timeout(1700)  # Spielzug-Banner (1,5 s echte Zeit) abwarten
        m = await pg.evaluate(MEASURE)
        name = f'{a.out}/{dims}{"_bar" + str(bar) if bar else ""}_{a.mode}v{a.mode}_{play}_{var}.png'
        await pg.screenshot(path=name)
        m['shot'] = name
        print(json.dumps(m, ensure_ascii=False), flush=True)
        out.append(m)
        if i + 1 < len(bag):
            await pg.evaluate('resolve(__G.sc.ans)')
            await pg.evaluate('__ffUntil(()=>__G.phase!=="outcome", 30)')
            await pg.wait_for_function('__G.phase==="feedback"')
            await pg.evaluate('__G.quiz=null;document.getElementById("nextBtn").click()')
    assert not errs, errs
    await pg.close()
    return out

async def run(a):
    three = open(a.three, 'rb').read()
    srv = Server(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{srv.server_address[1]}/index.html'
    os.makedirs(a.out, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(**launch_kw(a.chrome))
        for size in a.size.split(','):
            await one(b, url, three, size, a)
        await b.close()

if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--three', required=True)
    ap.add_argument('--chrome')
    ap.add_argument('--size', default='390x664:100,390x844')
    ap.add_argument('--pos', default='pg')
    ap.add_argument('--mode', default='4')
    ap.add_argument('--bag', default='top:open')
    ap.add_argument('--out', default='shots/fit')
    asyncio.run(run(ap.parse_args()))
