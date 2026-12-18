#!/usr/bin/env node
/**
 * Rendert das transparente 3D-UI-Overlay (marketing-pipeline/ui-overlay/index.html)
 * deterministisch Frame-für-Frame bei 1080×1920 @ 60fps und exportiert ein
 * Video mit echtem Alpha-Kanal nach marketing-pipeline/05_output/.
 *
 * Aufrufbeispiele:
 *   node marketing-pipeline/ui-overlay/render-overlay.mjs
 *   node marketing-pipeline/ui-overlay/render-overlay.mjs --format mov
 *   node marketing-pipeline/ui-overlay/render-overlay.mjs --correct 0 --pass-label "Flügel rechts"
 */

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PIPELINE_ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(PIPELINE_ROOT, '..');
const DEFAULT_OUT_DIR = path.join(PIPELINE_ROOT, '05_output');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

function parseArgs(argv) {
  const opts = {
    fps: 60,
    width: 1080,
    height: 1920,
    correct: 1,          // 0 = Zum Korb, 1 = Pass (Flügel links), 2 = Selbst werfen
    passLabel: '',       // Optional anderer Text für Button 1
    passNum: '',         // Optional andere Positionsnummer (1–5)
    hold: false,         // --hold lässt Buttons am Ende sichtbar stehen
    format: 'webm',      // 'webm' (VP9 + Alpha) oder 'mov' (ProRes 4444 + Alpha) oder 'both'
    outDir: DEFAULT_OUT_DIR,
    chrome: '',
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => argv[++i];
    if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--fps') opts.fps = Number(next());
    else if (a === '--correct') opts.correct = Number(next());
    else if (a === '--pass-label') opts.passLabel = next();
    else if (a === '--pass-num') opts.passNum = next();
    else if (a === '--hold') opts.hold = true;
    else if (a === '--format') opts.format = next();
    else if (a === '--out-dir') opts.outDir = path.resolve(next());
    else if (a === '--chrome') opts.chrome = next();
    else {
      console.error(`Unbekannter Parameter: ${a}`);
      process.exit(1);
    }
  }
  return opts;
}

function findChromiumExecutable(explicitPath) {
  const candidates = [explicitPath, process.env.CHROME, process.env.CHROME_EXECUTABLE].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  const pwBase = process.env.PLAYWRIGHT_BROWSERS_PATH || '/opt/ms-playwright';
  if (fs.existsSync(pwBase)) {
    const dirs = fs.readdirSync(pwBase).filter((d) => d.startsWith('chromium-')).sort().reverse();
    for (const d of dirs) {
      for (const rel of ['chrome-linux64/chrome', 'chrome-linux/chrome']) {
        const full = path.join(pwBase, d, rel);
        if (fs.existsSync(full)) return full;
      }
    }
  }
  return undefined;
}

function startStaticServer(rootDir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const rel = urlPath.replace(/^\/+/, '');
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
        res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
        fs.createReadStream(fullPath).pipe(res);
      });
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

function spawnFfmpegEncoder(outPath, format, fps) {
  const args = [
    '-y',
    '-loglevel', 'error',
    '-f', 'image2pipe',
    '-vcodec', 'png',
    '-framerate', String(fps),
    '-i', '-',
  ];

  if (format === 'mov') {
    args.push(
      '-c:v', 'prores_ks',
      '-profile:v', '4444',
      '-pix_fmt', 'yuva444p10le',
      '-vendor', 'apl0',
      outPath
    );
  } else {
    args.push(
      '-c:v', 'libvpx-vp9',
      '-pix_fmt', 'yuva420p',
      '-b:v', '0',
      '-crf', '22',
      '-auto-alt-ref', '0',
      '-deadline', 'good',
      '-cpu-used', '2',
      outPath
    );
  }

  const proc = spawn('ffmpeg', args, { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((resolve, reject) => {
    proc.on('error', reject);
    proc.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg fehlgeschlagen (Exit-Code ${code}) für ${outPath}`));
    });
  });
  return { proc, done };
}

function writeFrame(stream, buffer) {
  return new Promise((resolve, reject) => {
    const ok = stream.write(buffer, (err) => {
      if (err) reject(err);
    });
    if (ok) resolve();
    else stream.once('drain', resolve);
  });
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(`Verwendung: node marketing-pipeline/ui-overlay/render-overlay.mjs [--format webm|mov|both] [--fps 60] [--correct 0|1|2] [--pass-label "..."] [--pass-num 3] [--hold]`);
    return;
  }

  fs.mkdirSync(opts.outDir, { recursive: true });
  const formats = opts.format === 'both' ? ['webm', 'mov'] : [opts.format];
  const { server, port } = await startStaticServer(REPO_ROOT);

  const query = new URLSearchParams({
    manual: '1',
    correct: String(opts.correct),
  });
  if (opts.hold) query.set('hold', '1');
  if (opts.passLabel) query.set('passLabel', opts.passLabel);
  if (opts.passNum) query.set('passNum', opts.passNum);

  const pageUrl = `http://127.0.0.1:${port}/marketing-pipeline/ui-overlay/index.html?${query.toString()}`;
  const browser = await chromium.launch({
    headless: true,
    executablePath: findChromiumExecutable(opts.chrome),
    args: ['--no-sandbox'],
  });

  try {
    const context = await browser.newContext({
      viewport: { width: opts.width, height: opts.height },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    await page.goto(pageUrl, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);

    const duration = await page.evaluate(() => window.OVERLAY_DURATION || 3.6);
    const totalFrames = Math.round(duration * opts.fps);

    const encoders = formats.map((fmt) => {
      const outPath = path.join(opts.outDir, `ui_buttons_overlay.${fmt}`);
      return { fmt, outPath, ...spawnFfmpegEncoder(outPath, fmt, opts.fps) };
    });

    console.log(`Rendere ${totalFrames} transparente Frames (${opts.width}×${opts.height} @ ${opts.fps}fps, ${duration}s)...`);

    for (let i = 0; i < totalFrames; i++) {
      const t = i / opts.fps;
      await page.evaluate((sec) => window.renderAt(sec), t);
      const png = await page.screenshot({ omitBackground: true, type: 'png' });
      for (const enc of encoders) {
        await writeFrame(enc.proc.stdin, png);
      }
      if ((i + 1) % 30 === 0 || i === totalFrames - 1) {
        console.log(`  Frame ${i + 1}/${totalFrames} (${((i + 1) / totalFrames * 100).toFixed(0)}%)`);
      }
    }

    for (const enc of encoders) {
      enc.proc.stdin.end();
      await enc.done;
      console.log(`Exportiert: ${path.relative(REPO_ROOT, enc.outPath)}`);
    }
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
