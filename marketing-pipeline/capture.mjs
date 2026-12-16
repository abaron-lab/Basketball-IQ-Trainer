#!/usr/bin/env node
/**
 * 9:16 Instagram-Reels Capture-Skript für den Basketball IQ Trainer.
 *
 * Startet die App lokal über einen eigenen HTTP-Server (ohne Produktiv-Code zu ändern),
 * friert den gewünschten Spielzug exakt im Entscheidungsmoment ein und speichert:
 *   - 02_captures/03_app_3d_clean.png    (3D-Szene eingefroren, ohne HUD/UI/Bodenring)
 *   - 02_captures/03_app_3d_with_ui.png  (exakt derselbe Moment mit Entscheidungs-UI)
 *   - 02_captures/04_taktikboard.png     (Taktikboard / Auswertung mit Lösungspfeil)
 *
 * Aufrufbeispiele:
 *   node marketing-pipeline/capture.mjs
 *   node marketing-pipeline/capture.mjs --play top:helpL --seed 42
 *   node marketing-pipeline/capture.mjs --play dkick:kickL --mode 5 --halle arena
 *   node marketing-pipeline/capture.mjs --play wing:helpTop --halle neu --look comic
 */

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(__dirname, '02_captures');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.glb': 'model/gltf-binary',
  '.mp3': 'audio/mpeg',
};

function parseArgs(argv) {
  const opts = {
    play: 'top:helpL',   // Spielzug:Variante aus PLAYS (js/playlist.js), z.B. top:helpL, top:drive, top:sag, dkick:kickL
    seed: 42,            // Deterministischer Seed für reproduzierbare Aufstellung
    mode: 4,             // 4 (4 gegen 4 / U10) oder 5 (5 gegen 5 / U12/U14)
    level: 1,            // 1 = Anfänger, 2 = Mittel, 3 = Profi
    halle: 'arena',      // 'arena' (Standard) oder 'neu' (Vereinshalle)
    look: 'comic',       // 'comic' (Standard), 'stil' oder 'klassisch'
    cam: '',             // '' (Standard Third-Person von hinten), 'player', 'broadcast', 'still'
    girl: false,         // true => Mädchen-Version (?g=w)
    width: 540,          // CSS-Viewport-Breite (540 * scale 2 = 1080px, aktiviert Mobile-Hochformat)
    height: 960,         // CSS-Viewport-Höhe   (960 * scale 2 = 1920px)
    scale: 2,            // deviceScaleFactor (Standard 2 => 1080x1920 px)
    gpu: false,          // --gpu für Hardware-Rendering (z.B. Mac/Desktop)
    chrome: '',          // Optionaler Pfad zu Chromium/Chrome
    out: OUT_DIR,        // Ausgabeverzeichnis
    keepRing: false,     // --keep-ring lässt den gelben Bodenring auch im Clean-Shot sichtbar
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => argv[++i];
    if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--play') opts.play = next();
    else if (a === '--seed') opts.seed = Number(next());
    else if (a === '--mode') opts.mode = Number(next());
    else if (a === '--level') opts.level = Number(next());
    else if (a === '--halle') opts.halle = next();
    else if (a === '--look') opts.look = next();
    else if (a === '--cam') opts.cam = next();
    else if (a === '--girl') opts.girl = true;
    else if (a === '--width') opts.width = Number(next());
    else if (a === '--height') opts.height = Number(next());
    else if (a === '--scale') opts.scale = Number(next());
    else if (a === '--gpu') opts.gpu = true;
    else if (a === '--chrome') opts.chrome = next();
    else if (a === '--out') opts.out = path.resolve(next());
    else if (a === '--keep-ring') opts.keepRing = true;
    else {
      console.error(`Unbekannter Parameter: ${a}`);
      process.exit(1);
    }
  }
  return opts;
}

function printHelp() {
  console.log(`Basketball IQ Trainer – 9:16 Reels Capture

Verwendung:
  node marketing-pipeline/capture.mjs [Optionen]

Optionen:
  --play <id[:var]>   Spielzug & optional Variante (Standard: top:helpL)
                      Beispiele: top:helpL, top:drive, top:sag, dkick:kickL,
                      wing:helpTop, break:stopL, wcatch:shot, dball:wing
  --seed <zahl>       Deterministischer Seed für Aufstellung (Standard: 42)
  --mode <4|5>        Spielform 4:4 oder 5:5 (Standard: 4)
  --level <1|2|3>     Schwierigkeit 1=Anfänger, 2=Mittel, 3=Profi (Standard: 1)
  --halle <arena|neu> Spielort: arena (Standard) oder neu (Vereinshalle)
  --look <stil>       comic (Standard), stil oder klassisch
  --cam <modus>       Standard leer (Third-Person), player, broadcast oder still
  --girl              Mädchen-Version (?g=w)
  --width <px>        Viewport-Breite in CSS-px (Standard: 540 => 1080px bei 2x)
  --height <px>       Viewport-Höhe in CSS-px (Standard: 960 => 1920px bei 2x)
  --scale <faktor>    deviceScaleFactor (Standard: 2)
  --keep-ring         Gelben Bodenring auch in 03_app_3d_clean.png behalten
  --gpu               Hardware-GPU statt SwiftShader verwenden
  --chrome <pfad>     Eigener Pfad zur Chromium-/Chrome-Binary
  --out <ordner>      Ausgabeordner (Standard: marketing-pipeline/02_captures)
`);
}

function findChromiumExecutable(explicitPath) {
  const candidates = [
    explicitPath,
    process.env.CHROME,
    process.env.CHROME_EXECUTABLE,
  ].filter(Boolean);

  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }

  const pwBase = process.env.PLAYWRIGHT_BROWSERS_PATH || '/opt/ms-playwright';
  if (fs.existsSync(pwBase)) {
    const dirs = fs.readdirSync(pwBase)
      .filter((d) => d.startsWith('chromium-'))
      .sort()
      .reverse();
    for (const d of dirs) {
      for (const rel of ['chrome-linux64/chrome', 'chrome-linux/chrome']) {
        const full = path.join(pwBase, d, rel);
        if (fs.existsSync(full)) return full;
      }
    }
  }
  return undefined;
}

function findLocalThreeRoot() {
  for (const rel of ['package', 'node_modules/three']) {
    const dir = path.join(REPO_ROOT, rel);
    if (fs.existsSync(path.join(dir, 'build/three.min.js'))) return dir;
  }
  return null;
}

function startStaticServer(rootDir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
      const fullPath = path.resolve(rootDir, rel);
      if (!fullPath.startsWith(rootDir)) {
        res.writeHead(403).end('Forbidden');
        return;
      }
      fs.stat(fullPath, (err, stat) => {
        if (err || !stat.isFile()) {
          res.writeHead(404).end('Not Found');
          return;
        }
        const ext = path.extname(fullPath).toLowerCase();
        res.writeHead(200, {
          'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
          'Cache-Control': 'no-cache',
        });
        fs.createReadStream(fullPath).pipe(res);
      });
    });
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, port: server.address().port });
    });
  });
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    return;
  }

  fs.mkdirSync(opts.out, { recursive: true });
  const threeRoot = findLocalThreeRoot();
  const { server, port } = await startStaticServer(REPO_ROOT);

  const query = new URLSearchParams();
  query.set('fx', '1');
  if (opts.look && opts.look !== 'comic') query.set('look', opts.look);
  if (opts.halle === 'neu') query.set('halle', 'neu');
  if (opts.cam) query.set('cam', opts.cam);
  if (opts.girl) query.set('g', 'w');

  const appUrl = `http://127.0.0.1:${port}/index.html?${query.toString()}`;
  const executablePath = findChromiumExecutable(opts.chrome);

  const launchArgs = opts.gpu
    ? ['--no-sandbox', '--enable-gpu', '--ignore-gpu-blocklist']
    : ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

  console.log(`Starte Capture (${opts.width * opts.scale}×${opts.height * opts.scale}px, Spielzug: ${opts.play}, Seed: ${opts.seed}, Halle: ${opts.halle})`);

  const browser = await chromium.launch({
    headless: true,
    executablePath,
    args: launchArgs,
  });

  try {
    const context = await browser.newContext({
      viewport: { width: opts.width, height: opts.height },
      deviceScaleFactor: opts.scale,
    });
    const page = await context.newPage();
    page.setDefaultTimeout(120_000);

    // Kein Schreibzugriff auf produktives Firebase
    await page.route('**/config.js', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/javascript; charset=utf-8',
        body: 'window.ONLINE_CONFIG = null;',
      })
    );

    // Three.js lokal aus package/ oder node_modules/three/ ausliefern (kein CDN nötig)
    if (threeRoot) {
      await page.route('https://cdn.jsdelivr.net/npm/three@0.149.0/**', (route) => {
        const reqUrl = new URL(route.request().url());
        const marker = '/three@0.149.0/';
        const idx = reqUrl.pathname.indexOf(marker);
        if (idx === -1) return route.continue();
        const relFile = reqUrl.pathname.slice(idx + marker.length);
        const localFile = path.join(threeRoot, relFile);
        if (fs.existsSync(localFile) && fs.statSync(localFile).isFile()) {
          return route.fulfill({
            status: 200,
            contentType: 'application/javascript; charset=utf-8',
            body: fs.readFileSync(localFile),
          });
        }
        return route.continue();
      });
    }

    // Willkommens-Modal und Spielort sauber vorbelegen, bevor die App bootet
    await page.addInitScript(({ halle }) => {
      try {
        localStorage.setItem('pgt_welcome', '1');
        localStorage.setItem('pgt_venue', halle === 'neu' ? 'club' : 'arena');
      } catch {}
    }, { halle: opts.halle });

    await page.goto(appUrl, { waitUntil: 'domcontentloaded' });

    // Warten bis Schriften, GLB-Spielerfiguren, Korbanlage (und ggf. Vereinshalle) geladen sind
    await page.waitForFunction(() => {
      const glbOk = typeof window.__glb === 'function' && window.__glb();
      const menuReady = !document.getElementById('menu')?.classList.contains('hidden');
      return glbOk && menuReady;
    }, { timeout: 90_000 });

    if (opts.halle === 'neu') {
      await page.waitForFunction(() => typeof clubHallVisible !== 'undefined' && clubHallVisible, {
        timeout: 60_000,
      }).catch(() => {});
    }

    await page.evaluate(() => document.fonts.ready);

    // Sauberes Capture-Styling injizieren (keine Desktop-Tastaturhinweise, kein Querformat-Banner)
    await page.addStyleTag({
      content: `
        #rotHint { display: none !important; }
        .cb .k { display: none !important; }
      `,
    });

    // Spielzug deterministisch starten und exakt bis zum Entscheidungs-Freeze vorspulen
    const [playId, variantArg] = opts.play.split(':');
    const scenarioMeta = await page.evaluate(({ playId, variantArg, seed, mode, level }) => {
      const playDef = PLAYS[playId];
      if (!playDef) {
        throw new Error(`Unbekannter Spielzug "${playId}". Verfügbar: ${Object.keys(PLAYS).join(', ')}`);
      }
      const validVars = playDef.vars(mode, level);
      const variant = variantArg || validVars[0];
      if (!validVars.includes(variant)) {
        throw new Error(`Ungültige Variante "${variant}" für "${playId}" (mode=${mode}, level=${level}). Verfügbar: ${validVars.join(', ')}`);
      }

      // Spielzustand sauber setzen
      $('welcome')?.classList.add('hidden');
      $('menu')?.classList.add('hidden');
      $('hud')?.classList.remove('hidden');
      $('bottom')?.classList.remove('hidden');

      G.pos = playDef.pos;
      G.mode = mode;
      G.level = level;
      G.noLimit = true; // Kein Zeitablauf während des Freeze-Captures
      G.rounds = 10;
      G.round = 1;
      G.score = 0;
      G.streak = 0;
      G.bestStreak = 0;
      G.results = [];
      G.win = WIN[level - 1];
      G.replay = false;
      G.bag = [[playId, variant]];
      window.__bag = [[playId, variant]];
      window.__chain = 0;

      // Szenario mit festem Seed erzeugen und Anlauf starten
      G.sc = buildScenario(seed, playId, variant);
      G.sc.chainWanted = false;
      beginApproach();

      // Deterministisch bis exakt in den Freeze-Moment ('decide') vorspulen
      const elapsed = window.__ffUntil(() => window.__G.phase === 'decide', 30, 0.025);
      if (G.phase !== 'decide') {
        throw new Error(`Freeze-Zustand "decide" nicht erreicht (phase=${G.phase})`);
      }

      // Banner ausblenden, Timer-Balken voll und sichtbar für das UI-Capture
      $('banner')?.classList.remove('show');
      $('timer')?.classList.add('on');
      $('timerFill').style.transform = 'scaleX(0.78)';

      // Einmal frisch zeichnen und Schilder exakt positionieren
      cam.updateMatrixWorld();
      updRing();
      posMe();
      posBubbles(true);
      draw(0);

      return {
        play: playId,
        playName: playDef.name,
        variant,
        ans: G.sc.ans,
        rule: G.sc.rule,
        elapsed,
        playerPos: { x: +Hd.x.toFixed(2), z: +Hd.z.toFixed(2) },
      };
    }, { playId, variantArg, seed: opts.seed, mode: opts.mode, level: opts.level });

    // Warten bis CSS-Transitions (#prompt, #vig) fertig sind
    await page.waitForTimeout(350);
    await page.evaluate(() => {
      posMe();
      posBubbles(true);
      draw(0);
    });

    // 1) Freeze-Moment MIT Entscheidungs-Buttons & HUD
    const withUiPath = path.join(opts.out, '03_app_3d_with_ui.png');
    await page.screenshot({ path: withUiPath });
    console.log(`Gespeichert: ${path.relative(REPO_ROOT, withUiPath)}`);

    // 2) Exakt derselbe Freeze-Moment OHNE UI-Buttons, HUD, Vignette & (optional) Bodenring
    const cleanStyle = await page.addStyleTag({
      content: `
        #gameTop, #bottom, #tags, #meTag, #vig, #banner, #flash, #guideBar {
          display: none !important;
          opacity: 0 !important;
        }
      `,
    });
    if (!opts.keepRing) {
      await page.evaluate(() => {
        ring.visible = false;
        draw(0);
      });
    } else {
      await page.evaluate(() => draw(0));
    }
    await page.waitForTimeout(100);

    const cleanPath = path.join(opts.out, '03_app_3d_clean.png');
    await page.screenshot({ path: cleanPath });
    console.log(`Gespeichert: ${path.relative(REPO_ROOT, cleanPath)}`);

    // UI-Visibility wiederherstellen für Taktikboard-Auswertung
    await cleanStyle.evaluate((el) => el.remove());
    await page.evaluate(() => {
      ring.visible = true;
      // Realistische Reaktionszeit (1,4 s) statt SwiftShader-Renderzeit anzeigen
      G.noLimit = false;
      G.dStart = performance.now() - 1400;
      // Für eine saubere positive Überschrift („RICHTIG!“) einen fseed suchen, bei dem der Wurf sitzt
      const targetRole = G.sc.ans.startsWith('pass:') ? G.sc.ans.slice(5) : 'H';
      const shooterP = role(targetRole) || Hd;
      const isLayup = G.sc.ans === 'drive' || shooterP.finish === 'layup';
      for (let s = 0; s < 30; s++) {
        G.sc.fseed = (G.sc.seed + s * 997) >>> 0;
        if (finishPlan(G.sc, shooterP, isLayup).make) break;
      }
      // Richtige Antwort auslösen und deterministisch bis zum Taktikboard (#feedback) vorspulen
      resolve(G.sc.ans);
      window.__ffUntil(() => window.__G.phase === 'feedback', 30, 0.05);
      if (G.phase !== 'feedback') {
        showFeedback();
      }
      // Legende sichtbar und „Warum?“-Erklärung aufgeklappt für ausgewogenes 9:16-Layout
      $('lgd')?.classList.remove('hidden');
      $('lgBtn')?.classList.add('hidden');
      const more = $('fbMore');
      if (more) more.open = true;
      drawMini(G.choice);
    });

    // Warten bis Karten-Animation (cardIn / pop) komplett abgeschlossen ist
    await page.waitForTimeout(700);

    // 3) Taktikboard-Ansicht im 9:16-Format
    const taktikPath = path.join(opts.out, '04_taktikboard.png');
    await page.screenshot({ path: taktikPath });
    console.log(`Gespeichert: ${path.relative(REPO_ROOT, taktikPath)}`);

    console.log('Szenario-Details:', JSON.stringify(scenarioMeta));
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
