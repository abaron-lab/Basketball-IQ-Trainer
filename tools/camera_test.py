"""Prüft, dass die Spielkamera nie hinter Wänden oder in Tribünen steht, in der Arena und in der Vereinshalle.

Für jeden Spielzug, jede Variante, beide Spielformen (4 und 5), alle drei Level, mehrere Aufstellungen
(beide Seiten) sowie Hoch- und Querformat rechnet der Test die Kameraposition so aus wie updCam():
im Entscheidungsmoment und alle 0,25 s während des Anlaufs. Geprüft wird
1. die Kamera steht in CAM_BOX (innerhalb der Seitenwände, vor der Stirnseite),
2. die Sichtlinie vom eigenen Spieler zur Kamera trifft weder Arena-Ausstattung noch Vereinshalle.

python3 tools/camera_test.py --three package   # build/ und examples/jsm aus three@0.149.0
Mit --shots ORDNER zusätzlich Bilder vom Spielzug „Ball in der Ecke“ in beiden Hallen.
"""
import argparse
import collections
import functools
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

from browser import launch_kw
from smoke_test import Quiet, ROOT, Server


CHECK = """() => {
  const bad = [], ray = new T3.Raycaster(), from = new T3.Vector3(), to = new T3.Vector3();
  const halls = [arenaDecor, clubHall];
  ray.camera = cam;  // Sprites (Lichter) brauchen eine Kamera, zählen aber nicht als Wand
  const keep = {level: G.level, mode: G.mode, CP: {...CP}};
  // Wie computeFit(): t = 0 Querformat, t = 1 Hochformat
  const formats = [0, 1].map(t => ({h: lerp(2.6, 6.2, t), back: lerp(4.8, 8.0, t), look: lerp(7, 4, t), side: lerp(.85, .6, t), label: t ? 'hoch' : 'quer'}));
  // Hochformat mit größter Anhebung aus computeFit() (+4 m, back +1 m); in der Vereinshalle rückt die Kamera unter camTop() näher heran
  formats.push({...formats[1], h: formats[1].h + 4, back: formats[1].back + 1, label: 'hoch angehoben'});
  const keepClub = clubHallVisible;
  let poses = 0;
  const check = (where, hx, hz, dx, dz, px, pz) => {
    for (const f of formats) for (const h of halls) {
      const {label, ...cp} = f;
      clubHallVisible = h === clubHall;  // camTop() hängt von der Halle ab
      // Wie computeFit(): über camTop() rücken Höhe und Abstand im selben Verhältnis heran
      if (cp.h > camTop()) { const s = camTop() / cp.h; cp.h *= s; cp.back *= s; }
      Object.assign(CP, cp);
      const {pos} = camPose(hx, hz, dx, dz);
      poses++;
      const out = Math.abs(pos[0]) > CAM_BOX.x + 1e-6 || pos[2] < CAM_BOX.zMin - 1e-6 || pos[2] > CAM_BOX.zMax + 1e-6;
      // Sichtlinie: vom eigenen Spieler (Brusthöhe) zur Kamera, plus 0,3 m darüber hinaus (Nahebene, Bildrand)
      from.copy(V(px, 1.4, pz)); to.copy(V(...pos));
      const len = from.distanceTo(to); ray.set(from, to.clone().sub(from).normalize()); ray.far = len + .3;
      const v = h.visible; h.visible = true; const r = ray.intersectObject(h, true).find(i => i.object.isMesh && !i.object.material.transparent); h.visible = v;
      const hit = r && {name: (r.object.name || r.object.parent?.name || '?') + ' in ' + (h === clubHall ? 'Vereinshalle' : 'Arena')};
      if (out || hit) bad.push(`${where} ${label} Kamera (${pos[0].toFixed(1)}, ${pos[1].toFixed(1)}, ${pos[2].toFixed(1)})${hit ? ' Sicht blockiert: ' + hit.name : ''}`);
    }
  };
  for (const play of Object.keys(PLAYS)) for (const mode of [4, 5]) for (const level of [1, 2, 3]) {
    G.mode = mode; G.level = level;
    for (const variant of PLAYS[play].vars(mode, level)) for (let seed = 1; seed <= 6; seed++) {
      const sc = G.sc = buildScenario(seed * 7919 + level, play, variant), cf = sc.camFix, H = role('H');
      const name = `${play}:${variant} M${mode} L${level} Seed ${sc.seed}`;
      const at = t => evalPath(H.path, t, H.lin);
      // updCam(): Spielerposition und Blick zum Korb, nah am Korb Blick aus sc.dir, feste Kamera aus camFix
      const pose = (t, label) => {
        const [x, z] = at(t);
        if (cf) return check(name + label, cf.x, cf.z, cf.dx, cf.dz, x, z);
        const dl = Math.hypot(x, z) || 1;
        const [dx, dz] = dl < 3.5 ? [sc.dir.x, sc.dir.z] : [-x / dl, -z / dl];
        check(name + label, x, z, dx, dz, x, z);
      };
      pose(sc.T, ' Entscheidung');
      for (let t = 0; t < sc.T; t += .25) pose(t, ` Anlauf ${t.toFixed(2)} s`);
    }
  }
  clubHallVisible = keepClub; Object.assign(CP, keep.CP); G.level = keep.level; G.mode = keep.mode; G.sc = null; clearPlayers();
  return {poses, bad};
}"""


def route_assets(page, three):
    page.route('**/config.js', lambda route: route.fulfill(body='', content_type='application/javascript'))
    page.route('https://cdn.jsdelivr.net/npm/three@0.149.0/**', lambda route: route.fulfill(
        path=three / route.request.url.split('three@0.149.0/')[1], content_type='application/javascript'))


def shots(browser, url, three, out):
    """Entscheidungsmoment „Ball in der Ecke“ (Grundlinie frei) in Arena und Vereinshalle, quer und hoch."""
    out.mkdir(parents=True, exist_ok=True)
    for w, h in [(1280, 800), (390, 844)]:
        for venue in ['arena', 'club']:
            page = browser.new_page(viewport={'width': w, 'height': h}, device_scale_factor=1)
            page.add_init_script(f"""localStorage.setItem('pgt_welcome','1'); localStorage.setItem('pgt_venue','{venue}');
                localStorage.setItem('pgt_mute','1'); localStorage.setItem('pgt_voice','0');""")
            route_assets(page, three)
            page.goto(f'{url}?lite&fx=0')
            page.wait_for_function('__glb()' + (' && clubHall' if venue == 'club' else ''), timeout=180000)
            page.click('#pos .lvb[data-v="wing"]')
            page.evaluate("window.__bag = [['wcorner','base']]; window.__G.rounds = 1")
            page.click('#noLimit')
            page.click('#startBtn')
            page.wait_for_function('__G.phase==="approach"||__G.phase==="decide"', timeout=60000)
            page.evaluate('__ffUntil(() => __G.phase!=="approach", 30)')
            page.wait_for_function('__G.phase==="decide"')
            page.wait_for_timeout(600)
            page.screenshot(path=out / f'ecke-{venue}-{w}x{h}.png')
            page.close()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--three', type=Path, default=ROOT / 'package', help='Ordner mit build/ und examples/jsm')
    parser.add_argument('--chrome')
    parser.add_argument('--shots', type=Path)
    args = parser.parse_args()
    handler = functools.partial(Quiet, directory=str(ROOT))
    with Server(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        url = f'http://127.0.0.1:{server.server_port}/index.html'
        browser = pw.chromium.launch(**launch_kw(args.chrome))
        page = browser.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        route_assets(page, args.three)
        page.goto(f'{url}?halle=vergleich&fx=0&rig=alt')
        page.wait_for_function('clubHall', timeout=180000)
        page.evaluate('makeRig = () => ({root: new T3.Group(), cur: {}})')
        result = page.evaluate(CHECK)
        print(result['poses'], 'Kamerapositionen geprüft')
        if result['bad']:
            print(collections.Counter(l.split(' ')[0] + ' ' + l.split('blockiert: ')[-1] if 'blockiert' in l else l.split(' ')[0] + ' außerhalb' for l in result['bad']))
            for line in result['bad'][:10]:
                print('  ', line)
        assert not errors, errors
        page.close()
        if args.shots:
            shots(browser, url, args.three, args.shots)
        browser.close()
        server.shutdown()
        if result['bad']:
            raise SystemExit(f"{len(result['bad'])} Kamerapositionen hinter Wand oder Tribüne")


if __name__ == '__main__':
    main()
