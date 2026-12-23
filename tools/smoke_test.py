"""Rauchtest für den Basketball IQ Trainer (Playwright + Chromium).

Spielt automatisch einige Spielzüge im Lernmodus durch, speichert Screenshots
und trägt am Ende einen Namen in die (lokale) Rangliste ein.

Aufruf:
  python3 tools/smoke_test.py --three /pfad/zu/three.min.js [--pos pg|wing|center]
                              [--size 390x844] [--mode 4|5] [--level 1|2|3]
                              [--rounds 4] [--plays wcatch,wcut] [--out shots]
                              [--bag backdoor:gap,wcut:dribble]   (feste Spielzüge/Varianten)
                              [--rig alt]   (alte Figuren statt player.glb)

three.js 0.149.0 vorher lokal holen, z. B.:
  npm pack three@0.149.0 && tar xzf three-0.149.0.tgz package/build/three.min.js

Hinweis: Ohne GPU rendert Chromium per SwiftShader sehr langsam. Deshalb läuft der Test
im Lernmodus (ohne Zeitlimit) und mit ?lite (ohne Schatten). Für die Screenshots, die
Menschen ansehen sollen, kann --full die volle Grafik einschalten.
Die Seite wird über einen kleinen lokalen HTTP-Server geladen (Module und player.glb
lassen sich über file:// nicht laden). GLTFLoader/SkeletonUtils kommen von jsDelivr.
"""
import argparse, asyncio, os, random, pathlib, threading, functools, http.server, urllib.parse
from playwright.async_api import async_playwright
from browser import launch_kw  # --gpu: echte Grafikkarte statt SwiftShader

ROOT = pathlib.Path(__file__).resolve().parent.parent

# Bildschirm-Position des gesuchten Spielers auf der Mini-Karte (wie der pointerdown-Handler in index.html rechnet)
QUIZ_XY = '''()=>{const m=document.getElementById('mini'),r=m.getBoundingClientRect(),k=Math.min(r.width/m.width,r.height/m.height),
  t=miniMarkers(true).find(t=>t.p.role===window.__G.quiz.r);
  return [r.left+(r.width-m.width*k)/2+t.x*k, r.top+(r.height-m.height*k)/2+t.y*k];}'''

# Einen sichtbaren Schaftabschnitt auf dem Parkett antippen.
DEFENSE_XY = '''choice => {
    const rect = cv.getBoundingClientRect();
    const arrow = defenseArrows.find(a => a.choice === choice);
    const points = arrow?.shaft.map(p => projectArrowPoint(p, rect));
    // Abstand vom gemeinsamen Ursprung halten, damit Rundung keinen Nachbarpfeil trifft.
    const hits = points?.filter(({x,y}) =>
        document.elementFromPoint(x,y) === cv && defenseArrowAt(x,y,rect,0) === choice) || [];
    const hit = hits[Math.floor(hits.length/2)];
    return hit && [hit.x, hit.y];
}'''

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128  # sonst verliert macOS Verbindungen beim Laden vieler Dateien (ERR_CONNECTION_RESET)

async def run(a):
    three = open(a.three, 'rb').read()
    srv = Server(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{srv.server_address[1]}/index.html'
    w, h = map(int, a.size.split('x'))
    os.makedirs(a.out, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(**launch_kw(a.chrome))
        pg = await b.new_page(viewport={'width': w, 'height': h})
        pg.set_default_timeout(120000)  # Klicks usw.: SwiftShader rendert im Hintergrund weiter, unter Last reichen 30 s nicht
        await pg.route('**/three.min.js', lambda r: r.fulfill(body=three, content_type='application/javascript'))
        await pg.route('**/config.js', lambda r: r.fulfill(body='window.ONLINE_CONFIG=null', content_type='application/javascript'))  # Test schreibt nicht in die echte Online-Rangliste
        # Liegt neben three.min.js auch package/examples/jsm, kommen GLTFLoader usw. von dort statt von jsDelivr (wie motion_test.py)
        jsm = pathlib.Path(a.three).resolve().parent.parent / 'examples' / 'jsm'
        if jsm.exists():
            def local(r):
                f = jsm / urllib.parse.urlparse(r.request.url).path.split('/examples/jsm/', 1)[1]
                return r.fulfill(body=f.read_bytes(), content_type='application/javascript') if f.exists() else r.continue_()
            await pg.route('https://cdn.jsdelivr.net/npm/three@0.149.0/examples/jsm/**', local)
        # Kurze Ansagen können schon vor dem nächsten Screenshot beendet sein.
        await pg.add_init_script("""(() => {
            window.spokenClips = [];
            const start = AudioBufferSourceNode.prototype.start;
            AudioBufferSourceNode.prototype.start = function(...args) {
                const result = start.apply(this, args);
                const clips = window.__snd?.voice.VBUF || {};
                const buffer = this.buffer;
                for (const [id, pending] of Object.entries(clips)) {
                    if (pending) pending.then(clip => {
                        if (clip && clip === buffer) window.spokenClips.push(id);
                    });
                }
                return result;
            };
        })();""")
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
        q = [x for x in ('' if a.full else 'lite', 'rig=alt' if a.rig == 'alt' else '', 'g=w' if a.girl else '') if x]
        await pg.goto(url + ('?' + '&'.join(q) if q else ''))
        await pg.wait_for_selector('#menu:not(.hidden)', timeout=60000)
        if a.rig != 'alt':
            await pg.wait_for_function('window.__glb()', timeout=60000)
            print('Figuren: player.glb')
        if await pg.is_visible('#welcome'):  # erster Start: Willkommens-Karte überspringen
            if a.girl:
                await pg.click('#wG .lvb[data-v="w"]')
                await pg.wait_for_timeout(500)
            await pg.screenshot(path=f'{a.out}/welcome.png')
            await pg.click('#wSkip')
        # Sprachausgabe: zu jedem Text in VOICE gibt es voice/<id>.mp3 (und <id>_w.mp3, wenn fem() den Text ändert)
        miss = await pg.evaluate('''async()=>{const V=window.__snd.voice.VOICE,out=[];for(const k in V){const ids=[k];if(window.__snd.voice.fem(V[k])!==V[k])ids.push(k+'_w');
          for(const id of ids){const r=await fetch('voice/'+id+'.mp3');if(!r.ok)out.push(id);}}return out;}''')
        assert not miss, f'Sprachdateien fehlen: {miss}'
        print('Sprachdateien: vollständig')
        await pg.click(f'#pos .lvb[data-v="{a.pos}"]')
        # Spielform folgt aus der Altersklasse: 4 gegen 4 = U10, 5 gegen 5 = U12
        await pg.click(f'#age .lvb[data-age="{"U10" if a.mode == "4" else "U12"}"]')
        await pg.click(f'#lvl .lvb[data-l="{a.level}"]')
        await pg.click('#noLimit')
        if a.plays:
            want = a.plays.split(',')
            await pg.click('#playsTog')
            for c in await pg.eval_on_selector_all('#plays .chip', 'els=>els.map(e=>e.dataset.p)'):
                if c not in want:
                    await pg.click(f'.chip[data-p="{c}"]')
        await pg.wait_for_timeout(800)
        await pg.screenshot(path=f'{a.out}/menu.png')
        if a.bag:
            bag = [x.split(':') for x in a.bag.split(',')]
            a.rounds = len(bag)
            await pg.evaluate('b=>{window.__bag=b}', bag)
        await pg.evaluate(f'window.__G.rounds={a.rounds}')
        if a.chain is not None:
            await pg.evaluate(f'window.__chain={a.chain}')
        await pg.click('#startBtn')
        seen = []
        chains = []
        for i in range(a.rounds):
            if a.realtime:
                await pg.wait_for_function('window.__G.phase==="decide"', timeout=300000)
            else:  # Anlauf vorspulen: ohne Grafikkarte dauert jedes Bild ca. 0,3 s, das Spiel liefe sonst etwa 6-mal langsamer
                await pg.wait_for_function('window.__G.phase==="approach"||window.__G.phase==="decide"', timeout=60000)
                await pg.evaluate('__ffUntil(()=>__G.phase!=="approach", 30)')
                assert await pg.evaluate('window.__G.phase==="decide"'), 'Anlauf endet nicht in der Entscheidung'
            step = 0
            while True:
                await pg.wait_for_timeout(300)
                sc = await pg.evaluate('[window.__G.sc.play, window.__G.sc.variant, window.__G.sc.ans]')
                seen.append(sc)
                await pg.screenshot(path=f'{a.out}/decide{i}{"_zwei" if step else ""}_{sc[0]}_{sc[1]}.png')
                checks = await pg.evaluate("""() => {
                    const players = __players();
                    for (const team of ['off', 'def']) {
                        const nums = players.filter(p => p.team === team).map(p => p.num);
                        if (new Set(nums).size !== nums.length) return 'Doppelte Trikotnummer: ' + nums;
                    }
                    return '';
                }""")
                assert not checks, (sc, checks)
                await pg.evaluate('window.spokenClips.length = 0')
                ans = sc[2]
                # jede dritte Runde bewusst falsch; kommt eine zweite Entscheidung, erst die erste richtig, dann die zweite falsch
                chain_next = step == 0 and await pg.evaluate('!!(__G.sc.chainWanted && followKind(__G.sc))')
                if (i % 3 == 2 and not chain_next) or a.keyboard_quiz:
                    opts = await pg.evaluate(
                        '''() => __G.sc.spots?.map(p => 'spot:' + p.id) ??
                        [...new Set([...document.querySelectorAll('#bottom [data-c], #tags [data-c]')].filter(e => e.offsetParent).map(e => e.dataset.c)
                          .concat(passRings.map(r => 'pass:' + r.p.role)))]'''
                    )
                    ans = random.choice([o for o in opts if o != sc[2]] or opts)  # bewusst falsch: Frage in der Auswertung testen
                if a.keyboard_quiz:
                    keys = {'shot': 'Space', 'drive': 'ArrowUp'}
                    key = keys.get(ans)
                    if ans.startswith('pass:'):
                        key = str(await pg.evaluate('r => __players().find(p => p.role === r).key', ans[5:]))
                    if ans.startswith('spot:'):
                        key = str(await pg.evaluate('c => __G.sc.spots.findIndex(p => "spot:"+p.id === c)+1', ans))
                    await pg.keyboard.press(key)
                elif ans.startswith('spot:'):
                    stand = pg.locator(f'.standOption[data-c="{ans}"]')
                    if await stand.count():
                        await stand.click()
                    else:
                        xy = await pg.evaluate(DEFENSE_XY, ans)
                        assert xy, ('Pfeil ist nicht auswählbar', sc, ans)
                        await pg.mouse.click(*xy)
                elif ans.startswith('pass:'):  # Pass: direkt auf den Mitspieler tippen (keine Schilder mehr)
                    xy = await pg.evaluate('c => __tapXY(c)', ans)
                    assert xy, ('Mitspieler ist nicht antippbar', sc, ans)
                    await pg.mouse.click(*xy)
                    assert await pg.evaluate('c => __G.choice === c || (__G.sc.chainOf && __G.phase === "approach") || __G.phase !== "decide"', ans), ('Tippen auf den Mitspieler', sc, ans)
                else:
                    await pg.click(f'#bottom [data-c="{ans}"]:visible, #tags [data-c="{ans}"]:visible')
                if ans.startswith('spot:'):
                    assert await pg.evaluate(
                        'ans => (__G.choice === ans || (__G.sc.chainOf && __G.phase === "approach")) && defenseArrows.length === 0 && !standOptions.childElementCount', ans
                    ), ('Abwehrwahl oder Ausblenden fehlgeschlagen', sc, ans)
                if not a.realtime:  # Ergebnis-Animation (Wurf, Zeitlupe) vorspulen
                    await pg.evaluate('__ffUntil(()=>__G.phase!=="outcome", 30)')
                if await pg.evaluate('__G.phase==="approach" && !!__G.sc.chainOf'):  # zweite Entscheidung
                    print('Zweite Entscheidung:', await pg.evaluate('[__G.sc.kind, __G.sc.ans]'))
                    chains.append(sc[0])
                    if not a.realtime:
                        await pg.evaluate('__ffUntil(()=>__G.phase!=="approach", 30)')
                    else:
                        await pg.wait_for_function('window.__G.phase==="decide"', timeout=300000)
                    assert await pg.evaluate('window.__G.phase==="decide"'), 'Zweite Entscheidung endet nicht in der Entscheidung'
                    step += 1
                    continue
                break
            await pg.wait_for_function('window.__G.phase==="feedback"', timeout=300000)
            # Feld stumm? Geprüft wird, dass die Ausblendung für die Auswertung angestoßen wurde, nicht die live gemessene
            # Lautstärke: Die hängt an der Audio-Uhr des Browsers, und die läuft unter Last (SwiftShader) nicht zuverlässig weiter.
            assert await pg.evaluate('window.__snd.mixer().quietFor==="feedback"'), 'Feld wird in der Auswertung nicht stumm geschaltet'
            await pg.screenshot(path=f'{a.out}/feedback{i}.png')
            if a.keyboard_quiz:
                assert await pg.evaluate('!!window.__G.quiz'), ('Rückfrage fehlt', sc)
            if await pg.evaluate('!!window.__G.quiz'):  # falsche Wahl: erst die Frage beantworten
                vt = await pg.evaluate('(q => [q.v || q.t, window.__snd.voice.file(q.v || q.t)])(window.__G.quiz)')  # vorgelesen wird q.v, falls vorhanden
                assert vt[1], f'Keine Sprachdatei für die Frage: {vt[0]}'
                await pg.wait_for_function('id => spokenClips.includes(id)', arg=vt[1], polling=200, timeout=30000)
                print('Sprache:', vt[1], '·', vt[0])
                if a.keyboard_quiz:
                    await pg.keyboard.press('Enter')
                else:
                    await pg.click('#nextBtn')
                assert await pg.is_visible('#feedback'), 'Weiter darf vor der Antwort nicht gehen'
                await pg.wait_for_timeout(500)
                await pg.screenshot(path=f'{a.out}/feedback{i}_gesperrt.png')
                if a.keyboard_quiz:
                    for _ in range(10):
                        await pg.keyboard.press('ArrowRight')
                        if await pg.evaluate('__G.quiz.cursor === __G.quiz.r'):
                            break
                    assert await pg.evaluate('__G.quiz.cursor === __G.quiz.r')
                    await pg.keyboard.press('Enter')
                else:
                    xy = await pg.evaluate(QUIZ_XY)
                    await pg.mouse.click(xy[0], xy[1])
                assert not await pg.evaluate('!!window.__G.quiz'), 'Antippen auf der Karte hat die Frage nicht beantwortet'
                assert await pg.is_visible('#fbQ.ok'), 'Richtiger Spieler auf der Karte nicht erkannt'
                want = await pg.evaluate('g=>g?window.__snd.voice.fem(window.__G.sc.rule):window.__G.sc.rule', bool(a.girl))  # Mädchen-Version: fem() stellt um
                assert await pg.inner_text('#fbRule') == want, 'Merksatz fehlt'
                rf = await pg.evaluate('[window.__G.sc.rule, window.__snd.voice.file(window.__G.sc.rule)]')
                assert rf[1], f'Keine Sprachdatei für den Merksatz (in VOICE ergänzen): {rf[0]}'
                await pg.wait_for_function('id => spokenClips.includes(id)', arg=rf[1], polling=200, timeout=30000)
                print('Merksatz:', rf[1])
                assert await pg.evaluate('window.__snd.mixer().quietFor==="feedback"'), 'Feld muss in der Auflösung stumm sein'
                await pg.wait_for_timeout(300)
                await pg.screenshot(path=f'{a.out}/feedback{i}_antwort.png')
                # Offen bleibt nur der Merksatz, die Erklärung steckt unter „Warum?“
                await pg.click('#fbMore summary')
                await pg.wait_for_timeout(300)
                mt = await pg.evaluate('g=>[document.getElementById("fbMoreP").innerText, g?window.__snd.voice.fem(window.__G.sc.why):window.__G.sc.why]', bool(a.girl))
                assert mt[1] in mt[0] and 'Warum nicht „“' not in mt[0], f'„Warum?“ unvollständig: {mt[0]}'
                await pg.screenshot(path=f'{a.out}/feedback{i}_warum.png')
            if a.keyboard_quiz:
                await pg.keyboard.press('Enter')
            else:
                await pg.click('#nextBtn')
        await pg.wait_for_selector('#summary:not(.hidden)', timeout=30000)
        await pg.wait_for_timeout(1300)
        if await pg.is_visible('#unlock'):  # Popup mit neuen Abzeichen
            await pg.screenshot(path=f'{a.out}/unlock.png')
            await pg.click('#ulOk')
        await pg.fill('#nameIn', 'Testkind')
        await pg.click('#saveBtn')
        await pg.wait_for_timeout(600)
        await pg.screenshot(path=f'{a.out}/summary.png', full_page=True)
        board = await pg.inner_text('#sBoard')
        print('Spielzüge:', seen)
        if a.chain:
            print('Zweite Entscheidungen:', chains)
        print('Rangliste:', ' | '.join(board.split('\n')[:4]))
        print('JS-Fehler:', errs or 'keine')
        await b.close()

if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--three', required=True)
    ap.add_argument('--chrome', default=os.environ.get('CHROME', '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else ''))
    ap.add_argument('--size', default='1280x720')
    ap.add_argument('--pos', default='pg')
    ap.add_argument('--mode', default='4')
    ap.add_argument('--level', default='1')
    ap.add_argument('--rounds', type=int, default=4)
    ap.add_argument('--plays', default='')
    ap.add_argument('--bag', default='')
    ap.add_argument('--full', action='store_true')
    ap.add_argument('--out', default='shots')
    ap.add_argument('--rig', default='glb')
    ap.add_argument('--keyboard-quiz', action='store_true', help='Jede Runde per Tastatur falsch lösen und die Rückfrage beantworten')
    ap.add_argument('--chain', type=float, default=None, help='Anteil der Runden mit zweiter Entscheidung (Mittel/Profi), z. B. 1 = immer, wo es passt')
    ap.add_argument('--girl', action='store_true', help='Mädchen-Version (Texte und Figuren)')
    ap.add_argument('--realtime', action='store_true', help='Anlauf und Ergebnis nicht vorspulen, sondern Bild für Bild abspielen (langsam ohne GPU)')
    asyncio.run(run(ap.parse_args()))
