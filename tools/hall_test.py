"""Vergleich im Browser prüfen und aufnehmen, mit three.js 0.149.0 (build und examples/jsm)."""
import argparse
import functools
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

from browser import launch_kw
from smoke_test import Quiet, ROOT, Server


FRAME = """() => ({
    camera: [cam.position.toArray(), cam.quaternion.toArray(), cam.projectionMatrix.toArray()],
    players: players.map(p => [p.role, p.x, p.z, p.pt]),
    ball: [ball.x, ball.y, ball.z, ballMesh.position.toArray()],
    floor: floorMaterial.map.uuid,
    net: cordNet.p.map(v => v.toArray()),
    phase: G.phase,
    shotPaused: hallShotPaused,
})"""


CROWD = """() => {
    const {people,body}=clubCrowd;
    const matrix=new T3.Matrix4();
    const visible=(mesh,index)=>{
        mesh.getMatrixAt(index,matrix);
        return matrix.elements[0]===1;
    };
    return [-1,1].every(side=>[0,1,2].every(row=>
        people.filter((fan,index)=>Math.sign(fan.x)===side && fan.row===row &&
            (clubHall.visible&&visible(body,index))===clubHallVisible).length===5)) &&
        visible(arenaCrowd.body,0)===!clubHallVisible &&
        visible(arenaCrowd.body,endFanCount) &&
        visible(arenaCrowd.body,fans.length-1);
}"""

OPEN_SIDES = """() => [-1,1].every(side => {
    const ray=new T3.Raycaster(V(side*8.4,2,3.8),V(side,0,0),0,3);
    return ray.intersectObject(clubHall,true).length===0;
})"""


def pair(page, out, name):
    assert page.evaluate('arenaEnd.visible && !clubHall.visible')
    assert page.evaluate(CROWD), 'Arena-Publikum oder Seitenränge fehlen'
    frame = page.evaluate(FRAME)
    page.screenshot(path=out / f'{name}-vorher.png', animations='disabled')
    page.locator('#kickSwitch').click()
    assert page.evaluate('clubHall.visible && !arenaEnd.visible')
    assert page.evaluate(CROWD), 'Vereinshallen-Publikum oder Seitenränge fehlen'
    assert page.evaluate(OPEN_SIDES), 'Bauteile stehen vor den Seitenrängen'
    assert page.evaluate(FRAME) == frame, 'Spiel oder Kamera hat sich beim Umschalten verändert'
    page.screenshot(path=out / f'{name}-nachher.png', animations='disabled')
    page.locator('#kickSwitch').click()


def advance_to(page, condition):
    page.evaluate(f'__ffUntil(() => ({condition}), 20, 1/120)')
    page.wait_for_function(condition)


def capture(browser, url, three, out, width, height, detail=False):
    page = browser.new_page(viewport={'width': width, 'height': height}, device_scale_factor=1)
    page.add_init_script("""localStorage.setItem('pgt_profile', '{"age":"U12"}');
        localStorage.setItem('pgt_mute','1'); localStorage.setItem('pgt_voice','0');""")
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    route_assets(page, three)
    page.goto(f'{url}?halle=vergleich&fx=1')
    page.wait_for_function('__glb() && __cordNet() && FX.on && clubHall')
    assert page.evaluate("COMIC && rimHeight() === 2.6")
    page.locator('#kickBefore').click()
    advance_to(page, "G.phase==='decide'")
    assert page.evaluate("G.sc.seed===4173 && G.sc.variant==='kickL' && G.sc.ans==='pass:LW'")
    page.wait_for_function("!$('banner').classList.contains('show')")
    if detail:
        page.locator('.tag[data-r=LW]').click()
        advance_to(page, 'hallShotPaused')
        assert page.evaluate('camMode && ball.fl.motion.vy < 0 && ball.y > rimHeight()')
        pair(page, out, 'wurfkamera')
        page.locator('#hallContinue').click()
        advance_to(page, "G.phase==='feedback'")
    else:
        pair(page, out, f'{width}x{height}')
    assert not errors, errors
    page.close()


def route_assets(page, three):
    page.route('**/config.js', lambda route: route.fulfill(body='', content_type='application/javascript'))
    page.route('https://cdn.jsdelivr.net/npm/three@0.149.0/**', lambda route: route.fulfill(
        path=three / route.request.url.split('three@0.149.0/')[1], content_type='application/javascript'))


def check_entry_points(browser, url, three):
    page = browser.new_page()
    route_assets(page, three)
    page.goto(f'{url}?halle=neu&fx=0')
    page.wait_for_function('clubHallVisible && !arenaEnd.visible')
    page.goto(f'{url}?kickout=vergleich&fx=0')
    page.locator('#kickBefore').click()
    advance_to(page, "G.phase==='decide'")
    assert page.evaluate("G.sc.variant==='lay' && oldKickPresentation() && arenaEnd.visible && !clubHall")
    page.locator('#kickSwitch').click()
    advance_to(page, "G.phase==='decide'")
    assert page.evaluate("G.sc.variant==='lay' && !oldKickPresentation() && arenaEnd.visible && !clubHall")
    page.route('**/vereinshalle.glb', lambda route: route.fulfill(status=404, body=''))
    page.goto(f'{url}?halle=vergleich&fx=0')
    page.wait_for_function("$('hallStatus').textContent.includes('konnte nicht geladen werden')")
    assert page.locator('#kickAfter').is_disabled()
    page.locator('#kickBefore').click()
    advance_to(page, "G.phase==='decide'")
    assert page.evaluate("G.sc.variant==='kickL' && arenaEnd.visible && !clubHall")
    page.close()


def check_venue_settings(browser, url, three, out):
    page = browser.new_page(viewport={'width': 390, 'height': 664})
    page.add_init_script("localStorage.setItem('pgt_welcome','1')")
    route_assets(page, three)
    page.goto(f'{url}?fx=0')
    picker = page.get_by_label('Spielort')
    assert picker.input_value() == 'arena'
    page.wait_for_function('__glb()')
    assert page.evaluate('arenaEnd.visible && !clubHall')
    assert picker.is_visible()
    assert page.locator('#startBtn').evaluate('el => el.getBoundingClientRect().bottom <= innerHeight')
    assert page.evaluate("""() => {
        $('bestTxt').textContent='Dein Rekord mit diesen Einstellungen: 700 Punkte';
        const body=$('menu').querySelector('.body');
        return body.scrollHeight<=body.clientHeight;
    }""")

    # Start sofort nach der Hallenwahl. Die Runde beginnt erst nach dem Modellwechsel.
    page.evaluate("""() => {
        $('venue').value='club';
        $('venue').dispatchEvent(new Event('change'));
        $('startBtn').click();
    }""")
    page.wait_for_function("G.phase!=='menu' && clubHallVisible")
    assert page.evaluate("localStorage.getItem('pgt_venue')==='club' && !arenaEnd.visible")
    page.locator('#quitBtn').click()
    page.reload()
    page.wait_for_function("G.phase==='menu' && clubHallVisible")
    assert picker.input_value() == 'club'
    page.screenshot(path=out / 'spielort-menue.png')

    picker.select_option('arena')
    page.locator('#startBtn').click()
    assert page.evaluate("G.phase!=='menu' && !clubHallVisible && arenaEnd.visible")
    page.reload()
    assert picker.input_value() == 'arena'
    assert page.evaluate('arenaEnd.visible && !clubHall')

    page.route('**/vereinshalle.glb', lambda route: route.fulfill(status=404, body=''))
    picker.select_option('club')
    page.wait_for_function("!$('venueStatus').classList.contains('hidden') && !clubHallPending")
    assert page.locator('#venueStatus').text_content().endswith('Arena ist spielbar.')
    page.locator('#startBtn').click()
    assert page.evaluate("G.phase!=='menu' && arenaEnd.visible")
    page.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--three', type=Path, default=ROOT / 'package')
    parser.add_argument('--out', type=Path, default=ROOT / 'shots' / 'hallenprototyp')
    parser.add_argument('--chrome')
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    serve = functools.partial(Quiet, directory=str(ROOT))
    with Server(('127.0.0.1', 0), serve) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(**launch_kw(args.chrome))
        url = f'http://127.0.0.1:{server.server_port}/index.html'
        for width, height, detail in ((390, 844, False), (1280, 720, False), (720, 720, True)):
            capture(browser, url, args.three, args.out, width, height, detail)
            print(f'{width} × {height}: Vorher/Nachher geprüft', flush=True)
        check_entry_points(browser, url, args.three)
        print('Direktaufruf, Kick-out-Vergleich und GLB-Ausfall geprüft', flush=True)
        check_venue_settings(browser, url, args.three, args.out)
        print('Spielortwahl, Speicherung und Lade-Fallback geprüft', flush=True)
        browser.close()


if __name__ == '__main__':
    main()
