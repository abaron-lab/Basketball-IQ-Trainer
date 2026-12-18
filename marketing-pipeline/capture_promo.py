#!/usr/bin/env python3
"""Render the vertical promo assets with local Three.js, Chrome and FFmpeg.

Run with a Python environment containing Playwright:
    python marketing-pipeline/capture_promo.py --three /path/to/three/package
"""

import argparse
import functools
import json
import subprocess
import threading
from contextlib import contextmanager
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright


PIPELINE = Path(__file__).resolve().parent
ROOT = PIPELINE.parent
PLAY, VARIANT, MODE, LEVEL = "top", "helpL", 4, 1
FPS = 60
SIZE = (1080, 1920)
MADE_TITLE = "Gute Wahl und Treffer!"
PROFILE = {
    "num": 7, "xp": 4500, "games": 18, "rounds": 150, "correct": 134,
    "cat": {"pass": [48, 52], "drive": [35, 40], "shot": [28, 33],
            "off": [23, 25], "def": [18, 20]},
    "badges": {badge: 1760000000000 + i for i, badge in enumerate(
        "first perfect streak5 fast passer offball allpos homework".split())},
}
STORAGE = {
    "pgt_welcome": "1", "pgt_name": "Lukas", "pgt_venue": "arena",
    "pgt_mute": "1", "pgt_voice": "0", "pgt_mode": str(MODE),
    "pgt_profile": json.dumps(PROFILE),
}
CLEAN = """
body.capture-clean :is(#gameTop,#bottom,#tags,#meTag,#vig,#flash,#guideBar,#ptsPop,#fx) {
    visibility: hidden !important;
}
#banner, #rotHint, .cb .k { display: none !important; }
"""
# Stop only the game's main loop. Layout, browser paint and other callbacks
# still use the real requestAnimationFrame.
INIT = f"""
for (const [key, value] of Object.entries({json.dumps(STORAGE)})) {{
    localStorage.setItem(key, value);
}}
const today = new Date();
localStorage.setItem('pgt_rothint',
    [today.getFullYear(), today.getMonth() + 1, today.getDate()].join('-'));
const requestFrame = window.requestAnimationFrame.bind(window);
window.requestAnimationFrame = callback =>
    callback.name === 'frame' ? 0 : requestFrame(callback);
"""
START = """
({seed, play, variant, mode, level}) => {
    if (!PLAYS[play].vars(mode, level).includes(variant)) throw Error('Invalid variant');
    $('menu').classList.add('hidden');
    $('hud').classList.remove('hidden');
    $('bottom').classList.remove('hidden');
    Object.assign(G, {
        pos: PLAYS[play].pos, mode, level, noLimit: true,
        rounds: 10, round: 1, score: 0, streak: 0, bestStreak: 0,
        results: [], win: WIN[level - 1], replay: false,
    });
    clock = gclock = 0;
    G.sc = buildScenario(seed, play, variant);
    G.sc.chainWanted = false;
    beginApproach();
    update(0, 0);
    return G.t;
}
"""
HOOK_SHOT = """
() => {
    window.captureShot = {swishes: 0, rimContacts: 0, throughNet: false};
    const swish = sfx.swish.bind(sfx);
    sfx.swish = (...args) => {
        ++captureShot.swishes;
        captureShot.three = !!madeThree();
        captureShot.throughNet = !!ball.free?.inNet;
        return swish(...args);
    };
    const rim = sfx.rim.bind(sfx);
    sfx.rim = (...args) => {
        if (!captureShot.swishes) ++captureShot.rimContacts;
        return rim(...args);
    };
}
"""
RESOLVE = """
() => {
    if (G.phase !== 'decide' || G.sc.ans !== 'pass:LW') throw Error('Expected pass:LW');
    G.dStart = performance.now() - 1400;
    resolve(G.sc.ans);
}
"""
SHOT_RESULT = """
() => ({...captureShot, title: $('fbTitle').textContent, phase: G.phase,
        bank: G.sc.finishPlan?.bank, make: G.sc.finishPlan?.make})
"""
STEP = """
dt => {
    update(dt, dt);
    if (G.phase !== 'feedback') draw(dt);
    return G.phase;
}
"""


class QuietHandler(SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt, *args):
        pass


class CaptureServer(ThreadingHTTPServer):
    request_queue_size = 128


@contextmanager
def serve_repo():
    handler = functools.partial(QuietHandler, directory=ROOT)
    with CaptureServer(("127.0.0.1", 0), handler) as server:
        thread = threading.Thread(target=server.serve_forever)
        thread.start()
        try:
            yield f"http://127.0.0.1:{server.server_port}"
        finally:
            server.shutdown()
            thread.join()


def load_game(context, base):
    page = context.new_page()
    page.add_init_script(INIT)
    page.on("pageerror", lambda error: print(f"Chrome: {error}", flush=True))
    page.on("requestfailed", lambda request: print(
        f"Chrome request failed: {request.url} ({request.failure})", flush=True))
    page.goto(f"{base}/index.html?look=stil&fx=1", wait_until="load")
    page.wait_for_function(
        "window.__glb?.() && window.__cordNet?.() && window.__fx?.on && "
        "trainingFloor.version >= 2 && !$('menu').classList.contains('hidden')",
        timeout=90000,
    )
    page.evaluate("document.fonts.ready")
    page.add_style_tag(content=CLEAN)
    gpu = page.evaluate("""() => {
        const gl = renderer.getContext();
        const debug = gl.getExtension('WEBGL_debug_renderer_info');
        return {renderer: gl.getParameter(debug.UNMASKED_RENDERER_WEBGL),
                ...window.__perf(), pmrem: !!scene.environment};
    }""")
    if not ("Metal" in gpu["renderer"] and gpu["pr"] == 2 and
            gpu["fx"] and gpu["bokeh"] and gpu["shadow"] and gpu["pmrem"]):
        raise RuntimeError(f"Expected Chrome Metal rendering at full quality: {gpu}")
    return page, gpu


def start_round(page, seed):
    if page.evaluate(START, dict(seed=seed, play=PLAY, variant=VARIANT,
                                  mode=MODE, level=LEVEL)) != 0:
        raise RuntimeError("The opening frame did not start at t=0")


def clean_make(result):
    return (result["phase"] == "feedback" and result["title"] == MADE_TITLE
            and result["make"] and not result["bank"] and result["swishes"] == 1
            and result["rimContacts"] == 0 and result["throughNet"] and result["three"])


def find_seed(context, base, first, last):
    for seed in range(first, last + 1):
        page, _ = load_game(context, base)
        try:
            start_round(page, seed)
            page.evaluate("() => __ffUntil(() => G.phase === 'decide', 8, 1/60)")
            page.evaluate(HOOK_SHOT)
            page.evaluate(RESOLVE)
            page.evaluate("() => __ffUntil(() => G.phase === 'feedback', 10, 1/60)")
            result = page.evaluate(SHOT_RESULT)
            print(f"Seed {seed}: {result}", flush=True)
            if clean_make(result):
                return seed
        finally:
            page.close()
    raise RuntimeError(f"No clean made three between seeds {first} and {last}")


@contextmanager
def encoder(ffmpeg, path, fps):
    alpha = path.suffix == ".mov"
    codec = (["-c:v", "prores_ks", "-profile:v", "4", "-pix_fmt", "yuva444p10le",
              "-alpha_bits", "16"] if alpha else
             ["-c:v", "libx264", "-preset", "fast", "-crf", "16", "-pix_fmt", "yuv420p"])
    temp = path.with_name(f".{path.stem}.partial{path.suffix}")
    args = [str(ffmpeg), "-hide_banner", "-loglevel", "error", "-y",
            "-f", "image2pipe", "-framerate", str(fps), "-c:v", "png", "-i", "pipe:0",
            "-an", *codec, "-threads", "4", "-movflags", "+faststart", str(temp)]
    with subprocess.Popen(args, stdin=subprocess.PIPE) as proc:
        try:
            yield proc.stdin.write
            proc.stdin.close()
            if proc.wait():
                raise RuntimeError(f"FFmpeg failed to encode {path.name}")
            temp.replace(path)
        finally:
            if proc.poll() is None:
                proc.kill()
                proc.wait()
            temp.unlink(missing_ok=True)


def report_frame(name, frames):
    if frames % 60 == 0:
        print(f"{name}: {frames} frames", flush=True)


def capture_game(page, out, ffmpeg, seed):
    start_round(page, seed)
    page.evaluate("""() => {
        document.body.classList.add('capture-clean');
        ring.visible = false;
        draw(0);
    }""")
    opening = page.screenshot(path=out / "03_app_3d_start.png")
    with encoder(ffmpeg, out / "clip_3d_approach.mp4", FPS) as write:
        write(opening)
        for i in range(1, FPS * 8):
            phase = page.evaluate("""i => {
                update(1/60, 1/60);
                const left = G.stopElapsed === null ? 1 : (TAPE_STOP-G.stopElapsed)/.22;
                ring.visible = G.phase === 'approach' && left > 0;
                ringIn.material.opacity = .78 * Math.min(1, i / 12, Math.max(0, left));
                draw(1/60);
                return G.phase;
            }""", i)
            if phase == "decide":
                frozen = page.screenshot(path=out / "03_app_3d_clean.png")
                write(frozen)
                break
            write(page.screenshot())
            report_frame("Approach", i + 1)
        else:
            raise RuntimeError("The approach never reached decide")
    approach_frames = i + 1

    page.evaluate("""() => {
        document.body.classList.remove('capture-clean');
        ring.visible = true;
        $('timer').classList.add('on');
        $('timerFill').style.transform = 'scaleX(.78)';
        draw(0);
        cam.updateMatrixWorld();
        posMe();
        posBubbles(true);
    }""")
    page.wait_for_timeout(500)
    page.screenshot(path=out / "03_app_3d_with_ui.png")

    page.evaluate(HOOK_SHOT)
    page.evaluate("""() => {
        document.body.classList.add('capture-clean');
        ring.visible = false;
    }""")
    page.evaluate(RESOLVE)
    with encoder(ffmpeg, out / "clip_3d_outcome.mp4", FPS) as write:
        write(frozen)
        for i in range(1, FPS * 10):
            if page.evaluate(STEP, 1 / FPS) == "feedback":
                break
            write(page.screenshot())
            report_frame("Outcome", i + 1)
        else:
            raise RuntimeError("The outcome never reached feedback")
    shot = page.evaluate(SHOT_RESULT)
    if not clean_make(shot):
        raise RuntimeError(f"The recorded outcome was not a clean made three: {shot}")

    page.evaluate("""() => {
        $('lgd').classList.remove('hidden');
        $('lgBtn').classList.add('hidden');
        drawMini(G.choice);
    }""")
    page.wait_for_timeout(550)
    page.screenshot(path=out / "04_taktikboard.png")
    return approach_frames, i, shot


def capture_menu(page, out, ffmpeg):
    fps = 30
    frames = round(3.4 * fps)
    page.wait_for_function("""() =>
        !$('menu').querySelector('.card').getAnimations().some(
            animation => animation.animationName === 'cardIn')""")
    page.evaluate("""() => {
        const box = $('menu').querySelector('.card').getBoundingClientRect();
        if (box.width !== 540 || box.height !== 960 || !$('cardBtn').classList.contains('gold'))
            throw Error('Expected a full-bleed gold-profile menu');
        update(0, 0);
        draw(0);
        window.seekCard = ms => {
            for (const animation of $('pcard').getAnimations({subtree:true})) {
                if (!['cardIn', 'shine'].includes(animation.animationName)) continue;
                animation.pause();
                animation.currentTime = animation.animationName === 'shine' ? ms + 1000 : ms;
            }
        };
    }""")
    with encoder(ffmpeg, out / "clip_menu_tour.mp4", fps) as write:
        for i in range(frames):
            if i == 33:
                page.locator("#cardBtn").click()
                page.evaluate("""() => {
                    if (!CARD.rig?.glb || !$('tcard').classList.contains('gold'))
                        throw Error('Expected the GLB character and gold card');
                    cardSize();
                    seekCard(0);
                }""")
            elif i == 66:
                page.locator('#pcTabs [data-t="badges"]').click()
                page.evaluate("""async () => {
                    const badges = [...$('bGrid').querySelectorAll('img')];
                    if (badges.length !== 13) throw Error('Expected thirteen badge images');
                    await Promise.all(badges.map(img => { img.loading = 'eager'; return img.decode(); }));
                }""")
            if 33 <= i < 66:
                page.evaluate("""elapsed => {
                    clock = .35 + elapsed;
                    seekCard(elapsed * 1000);
                    cardFrame();
                }""", (i - 33) / fps)
            write(page.screenshot())
            report_frame("Menu", i + 1)
    return fps, frames


def capture_overlay(context, base, out, ffmpeg):
    page = context.new_page()
    try:
        page.goto(f"{base}/marketing-pipeline/ui-overlay/index.html"
                  "?manual=1&correct=1&passLabel=Fl%C3%BCgel%20links&passNum=3")
        # The overlay is authored in 1080×1920 CSS pixels. Fit that design into
        # the 540×960 CSS viewport while retaining the full 2× raster resolution.
        page.add_style_tag(content="html { width: 100%; height: 100%; } body { zoom: .5; }")
        page.evaluate("document.fonts.ready")
        frames = round(page.evaluate("window.OVERLAY_DURATION") * FPS)
        with encoder(ffmpeg, out / "ui_buttons_overlay.mov", FPS) as write:
            for i in range(frames):
                page.evaluate("t => window.renderAt(t)", i / FPS)
                write(page.screenshot(omit_background=True))
                report_frame("Overlay", i + 1)
    finally:
        page.close()
    return frames


def verify(ffmpeg, out, clips):
    ffprobe = ffmpeg.with_name("ffprobe")
    for name in ("03_app_3d_start.png", "03_app_3d_clean.png",
                 "03_app_3d_with_ui.png", "04_taktikboard.png", *clips):
        result = subprocess.check_output([
            str(ffprobe), "-v", "error", "-select_streams", "v:0", "-count_frames",
            "-show_streams", "-of", "json", str(out / name),
        ])
        stream = json.loads(result)["streams"][0]
        if (stream["width"], stream["height"]) != SIZE:
            raise RuntimeError(f"{name}: unexpected output dimensions")
        if name in clips:
            fps, frames = clips[name]
            expected_codec = "prores" if name.endswith(".mov") else "h264"
            expected_pixel_format = "yuva444p" if expected_codec == "prores" else "yuv420p"
            if (stream["codec_name"] != expected_codec or
                not stream["pix_fmt"].startswith(expected_pixel_format) or
                stream["avg_frame_rate"] != f"{fps}/1" or int(stream["nb_read_frames"]) != frames
                or abs(float(stream["duration"]) - frames / fps) > 0.001):
                raise RuntimeError(f"{name}: video verification failed: {stream}")
            if expected_codec == "prores":
                matte = subprocess.check_output([
                    str(ffmpeg), "-v", "error", "-ss", "1.8", "-i", str(out / name),
                    "-frames:v", "1", "-vf", "alphaextract,format=gray",
                    "-threads", "1", "-f", "rawvideo", "pipe:1",
                ])
                if stream["profile"] != "4444" or not matte or min(matte) != 0 or max(matte) != 255:
                    raise RuntimeError(f"{name}: expected ProRes 4444 with visible foreground and transparent background")
            clips[name] = dict(fps=fps, frames=frames, duration_seconds=float(stream["duration"]),
                               width=SIZE[0], height=SIZE[1], codec=expected_codec,
                               pixel_format=stream["pix_fmt"])
        elif stream.get("nb_read_frames") != "1":
            raise RuntimeError(f"{name}: expected one decoded PNG frame")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--three", required=True, type=Path, help="Local Three.js 0.149.0 package")
    parser.add_argument("--chrome", default="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")
    parser.add_argument("--ffmpeg", type=Path, default=Path("/opt/homebrew/bin/ffmpeg"))
    parser.add_argument("--out", type=Path, default=PIPELINE / "02_captures")
    parser.add_argument("--seed", type=int, default=42, help="First game seed to try")
    parser.add_argument("--last-seed", type=int, default=60, help="Last game seed to try")
    args = parser.parse_args()
    if not (args.three / "build/three.min.js").is_file() or args.seed > args.last_seed:
        parser.error("Provide the local Three.js package and an ascending seed range.")
    args.out.mkdir(parents=True, exist_ok=True)

    with serve_repo() as base, sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=args.chrome, headless=True,
            args=["--enable-gpu", "--use-angle=metal", "--ignore-gpu-blocklist"],
        )
        try:
            context = browser.new_context(viewport={"width": 540, "height": 960},
                                          device_scale_factor=2, service_workers="block")
            context.route("**/config.js", lambda route: route.fulfill(
                content_type="application/javascript", body="window.ONLINE_CONFIG = null;"))
            three_cdn = "https://cdn.jsdelivr.net/npm/three@0.149.0/"
            context.route(three_cdn + "**", lambda route: route.fulfill(
                content_type="application/javascript",
                path=args.three / route.request.url.removeprefix(three_cdn)))
            seed = find_seed(context, base, args.seed, args.last_seed)
            page, gpu = load_game(context, base)
            approach, outcome, shot = capture_game(page, args.out, args.ffmpeg, seed)
            page.close()
            page, _ = load_game(context, base)
            menu_fps, menu = capture_menu(page, args.out, args.ffmpeg)
            page.close()
            overlay = capture_overlay(context, base, args.out, args.ffmpeg)
        finally:
            browser.close()

    clips = {"clip_3d_approach.mp4": (FPS, approach),
             "clip_3d_outcome.mp4": (FPS, outcome),
             "clip_menu_tour.mp4": (menu_fps, menu),
             "ui_buttons_overlay.mov": (FPS, overlay)}
    verify(args.ffmpeg, args.out, clips)
    meta = dict(seed=seed, play=PLAY, variant=VARIANT, mode=MODE, level=LEVEL,
                venue="arena", look="stil", answer="pass:LW",
                rendering=gpu, shot=shot, clips=clips)
    (args.out / "capture_meta.json").write_text(json.dumps(meta, indent=2) + "\n")
    print(json.dumps(meta, indent=2), flush=True)


if __name__ == "__main__":
    main()
