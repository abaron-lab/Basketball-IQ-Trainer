"""Prüft Trikotnummern und vertonte Rückfragen aller erzeugten Spielzugvarianten.

python tools/scenarios_test.py --three /pfad/zu/three.min.js --chrome /usr/bin/chromium
"""
import argparse
import functools
import threading

from playwright.sync_api import sync_playwright
from smoke_test import Quiet, ROOT, Server
from browser import launch_kw  # --gpu: echte Grafikkarte statt SwiftShader


# Im selben Gültigkeitsbereich wie die Builder testen. Nur das 3D-Modell wird
# durch eine leere Gruppe ersetzt, da dieser Test viele Aufstellungen erzeugt.
CHECK = """
window.checkScenarios = () => {
    makeRig = () => ({root: new T3.Group(), cur: {}});
    // Zwei kreuzende Läufer und ein stehender Verteidiger. Auch zwischen den Bildern prüfen.
    for (const step of [1/20, 1/30, 1/60]) {
        clearPlayers();
        const runner = addP('H', 'off', 1), cutter = addP('W', 'off', 3), guard = addP('D', 'def', 5);
        runner.x = -2; cutter.z = -2; guard.x = .85;
        goTo(runner, [[1.4, 2, 0]], true);
        goTo(cutter, [[1.4, 0, 2]], true);
        for (let t = 0; t < 2.4; t += step) {
            movePlayers(step);
            for (const [a,b] of [[runner,cutter], [runner,guard], [cutter,guard]]) {
                const x = a.startX - b.startX, z = a.startZ - b.startZ;
                const dx = a.x - b.x - x, dz = a.z - b.z - z;
                const u = clamp(-(x*dx + z*dz) / (dx*dx + dz*dz || 1), 0, 1);
                if (Math.hypot(x + u*dx, z + u*dz) < BODY_GAP - .005) throw Error('Körperkontakt');
            }
        }
        if (guard.x !== .85 || guard.z !== 0) throw Error('Standverteidiger verschoben');
        if (Math.hypot(runner.x-2,runner.z) > .1 || Math.hypot(cutter.x,cutter.z-2) > .1)
            throw Error('Kreuzende Laufwege blockiert');
    }
    // Gerade Zwischenpunkte ohne Halt, scharfe Wende mit Bremsen
    const sp = (P, t) => { const a = evalPath(P, t, true), b = evalPath(P, t + .005, true); return Math.hypot(b[0]-a[0], b[1]-a[1]) / .005; };
    if (sp([[0,0,-9],[.84,0,-8.1],[2.4,0,-6]], .84) < .8) throw Error('Halt an geradem Zwischenpunkt');
    if (sp([[0,0,0],[1,2,0],[2,2,2]], .998) > .3) throw Error('Kein Bremsen an der Wende');
    // Pass, während niemand den Ball hat: kein Absturz, Ball fliegt zum Empfänger
    clearPlayers();
    { const rc = addP('W', 'off', 3); rc.x = 3; ball.owner = null; ball.pass = null; ball.fl = null;
      passTo(rc, null); if (!ball.fl || ball.fl.receiver !== rc || ball.pass) throw Error('passTo ohne Ballbesitzer'); ball.fl = null; }
    // Abgefangener Pass: Verteidiger fängt, der Passgeber schaut zum gemeinten Mitspieler (aim)
    clearPlayers();
    { const pg = addP('H', 'off', 1), wing = addP('W', 'off', 3), dw = addP('dW', 'def', 5);
      wing.x = 11; dw.x = 2; ball.owner = pg; ball.hold = false; ball.fl = null; ball.pass = null;
      passTo(dw, null, .4, true, .4, wing);
      if (pg.targetLook !== wing || ball.pass?.receiver !== dw || !pg.act?.overhead) throw Error('Abgefangener Pass: Blick/Passart');
      ball.pass = null; ball.owner = null; }
    const clips = new Set();
    let count = 0, toggles = 0;
    for (const num of [0, 1, 7, 11, 99]) {
        PROFILE.num = num;
        for (const mode of [4, 5]) for (const level of [1, 2, 3]) {
            Object.assign(G, {mode, level});
            for (const [play, spec] of Object.entries(PLAYS)) {
                for (const variant of new Set(spec.vars(mode, level))) {
                    const sc = buildScenario(1, play, variant);
                    G.sc = sc;
                    G.snap = players.map(p => ({...p, z: p.path.at(-1)[2]}));
                    const fail = reason => { throw Error([play, variant, mode, level, num, reason].join(' / ')); };
                    if (role('H').num !== num) fail('Wunschnummer');
                    for (const team of ['off', 'def']) {
                        const nums = players.filter(p => p.team === team).map(p => p.num);
                        if (new Set(nums).size !== nums.length) fail('Doppelte Nummer');
                    }
                    const q = quizOf(sc);
                    if (!q || !G.snap.some(p => p.role === q.r && (miniFar() || p.z >= -10.8))) {
                        fail('Quiz-Ziel fehlt auf der Karte');
                    }
                    if (q.v && q.v!==q.t && num===1) {
                        const speak=say;
                        let spoken;
                        say=lines=>{ spoken=lines[0]; };
                        G.phase='feedback'; G.quiz=q; voiceOn=false;
                        $('fbVoice').click();
                        say=speak;
                        if(spoken!==q.v)fail('Sprachtext beim Wiedereinschalten');
                        toggles++;
                    }
                    for (const girl of [false, true]) {
                        GIRL = girl;
                        for (const text of [q.v || q.t, sc.rule]) {
                            const id = vFile(text);
                            if (!id) fail('Keine Sprachzuordnung für ' + text);
                            clips.add(id);
                        }
                    }
                    count++;
                }
            }
        }
    }
    return {count, toggles, clips: [...clips]};
};
"""


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--three', default=ROOT/'package/build/three.min.js')
    parser.add_argument('--chrome')
    args = parser.parse_args()
    main_js = (ROOT / 'js' / 'main.js').read_text()
    hook = 'window.__G=G;'
    assert main_js.count(hook) == 1
    handler = functools.partial(Quiet, directory=str(ROOT))
    with Server(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(**launch_kw(args.chrome))
        page = browser.new_page()
        page.route('**/js/main.js', lambda r: r.fulfill(body=main_js.replace(hook, CHECK + hook), content_type='application/javascript'))
        page.route('**/three.min.js', lambda r: r.fulfill(path=args.three, content_type='application/javascript'))
        page.route('**/config.js', lambda r: r.abort())
        page.route('**/examples/jsm/**', lambda r: r.abort())
        page.goto(f'http://127.0.0.1:{server.server_port}/index.html?lite&rig=alt')
        result = page.evaluate('checkScenarios()')
        for clip in result['clips']:
            assert (ROOT / 'voice' / f'{clip}.mp3').is_file(), clip
        assert result['toggles'] > 0
        print(result['count'], 'Aufstellungen und',result['toggles'],'Sprachwechsel geprüft')
        browser.close()
        server.shutdown()


if __name__ == '__main__':
    main()
