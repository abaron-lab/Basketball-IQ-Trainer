#!/usr/bin/env python3
"""Assemble the final 9:16 (1080x1920, 60fps) Basketball IQ Trainer promo video with sfx/ sound design."""
import json
import pathlib
import subprocess
import sys

FFMPEG = "/opt/homebrew/bin/ffmpeg"
FFPROBE = "/opt/homebrew/bin/ffprobe"

ROOT = pathlib.Path(__file__).resolve().parent.parent
MP = ROOT / "marketing-pipeline"
CAP = MP / "02_captures"
KEY = MP / "03_keyframes"
CLIPS = MP / "04_clips"
OUT = MP / "05_output"
SFX = ROOT / "sfx"

OUT.mkdir(parents=True, exist_ok=True)


def run(cmd):
    print("RUN:", " ".join(str(x) for x in cmd), flush=True)
    subprocess.run(cmd, check=True)


def probe_duration(path):
    res = subprocess.run(
        [FFPROBE, "-v", "error", "-show_entries", "format=duration", "-of", "json", str(path)],
        capture_output=True, text=True, check=True
    )
    return float(json.loads(res.stdout)["format"]["duration"])


def main():
    veo_clip = CLIPS / "01_veo_real_to_3d.mp4"
    if not veo_clip.exists():
        print(f"ERROR: Missing Veo intro clip at {veo_clip}", file=sys.stderr)
        sys.exit(1)

    tmp = OUT / "_tmp"
    tmp.mkdir(exist_ok=True)

    veo_dur = probe_duration(veo_clip)
    print(f"Veo Real-to-3D clip duration: {veo_dur:.3f}s")

    # Segment 1: Veo Real-to-3D Match-Cut Intro -> normalized to 1080x1920 @ 60fps (exact full 4.0s)
    seg1 = tmp / "seg1_veo.mp4"
    run([
        FFMPEG, "-y", "-i", str(veo_clip),
        "-vf", "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=60,setsar=1,format=yuv420p",
        "-an", "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-pix_fmt", "yuv420p", str(seg1)
    ])

    # Segment 2: 3D Approach from exact handoff frame t=1.80s -> end (4.05s) => 2.25s @ 60fps
    seg2 = tmp / "seg2_3d_approach.mp4"
    run([
        FFMPEG, "-y", "-ss", "1.80", "-i", str(CAP / "clip_3d_approach.mp4"),
        "-vf", "scale=1080:1920,fps=60,setsar=1,format=yuv420p",
        "-an", "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-pix_fmt", "yuv420p", str(seg2)
    ])

    # Segment 3: Decision Freeze (3.60s @ 60fps)
    # Base = pure 03_app_3d_clean.png (subtly darkened for contrast) + transparent 3D floating decision buttons overlay!
    seg3 = tmp / "seg3_freeze_buttons.mp4"
    run([
        FFMPEG, "-y",
        "-loop", "1", "-t", "3.60", "-i", str(CAP / "03_app_3d_clean.png"),
        "-i", str(CAP / "ui_buttons_overlay.mov"),
        "-filter_complex",
        "[0:v]scale=1080:1920,fps=60,setsar=1,eq=brightness=-0.06:contrast=1.06,format=rgba[bg];"
        "[1:v]scale=1080:1920,fps=60,setsar=1,format=rgba[ov];"
        "[bg][ov]overlay=0:0:shortest=1,format=yuv420p[v]",
        "-map", "[v]", "-t", "3.60",
        "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-pix_fmt", "yuv420p", str(seg3)
    ])

    # Segment 4: 3D Resolution (Pass -> 3pt Shot -> Slow-mo Shot Cam -> Zero-Rim Swish @3.9s -> 3pt Celebration @5.0s)
    seg4 = tmp / "seg4_3d_outcome.mp4"
    run([
        FFMPEG, "-y", "-i", str(CAP / "clip_3d_outcome.mp4"),
        "-vf", "scale=1080:1920,fps=60,setsar=1,format=yuv420p",
        "-an", "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-pix_fmt", "yuv420p", str(seg4)
    ])

    # Segment 5: Taktikboard Reveal (2.30s @ 60fps with subtle gentle 1.0 -> 1.03 zoom)
    seg5 = tmp / "seg5_taktikboard.mp4"
    run([
        FFMPEG, "-y", "-loop", "1", "-t", "2.30", "-i", str(CAP / "04_taktikboard.png"),
        "-vf", "scale=2160:3840,zoompan=z='1+0.00022*on':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=138:s=1080x1920:fps=60,setsar=1,format=yuv420p",
        "-t", "2.30", "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-pix_fmt", "yuv420p", str(seg5)
    ])

    # Segment 6: Modern Menu -> Gold Player Card -> 13 Badges Tour (3.40s -> 60fps)
    seg6 = tmp / "seg6_menu_tour.mp4"
    run([
        FFMPEG, "-y", "-i", str(CAP / "clip_menu_tour.mp4"),
        "-vf", "scale=1080:1920,fps=60,setsar=1,format=yuv420p",
        "-an", "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-pix_fmt", "yuv420p", str(seg6)
    ])

    # Segment 7: Branded End-Card (2.40s @ 60fps with crisp fade-out)
    seg7 = tmp / "seg7_endcard.mp4"
    run([
        FFMPEG, "-y", "-loop", "1", "-t", "2.40", "-i", str(KEY / "05_endcard.png"),
        "-vf", "scale=2160:3840,zoompan=z='1.03-0.0002*on':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=144:s=1080x1920:fps=60,fade=t=out:st=2.05:d=0.35,setsar=1,format=yuv420p",
        "-t", "2.40", "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-pix_fmt", "yuv420p", str(seg7)
    ])

    d1 = probe_duration(seg1)
    d2 = probe_duration(seg2)
    d3 = probe_duration(seg3)
    d4 = probe_duration(seg4)
    d5 = probe_duration(seg5)
    d6 = probe_duration(seg6)
    d7 = probe_duration(seg7)
    print(f"Segment durations: d1={d1:.2f} d2={d2:.2f} d3={d3:.2f} d4={d4:.2f} d5={d5:.2f} d6={d6:.2f} d7={d7:.2f}")

    # Combine video tracks:
    # seg1 -> seg2: HARD MATCH-CUT (frame-exact handoff at 1.80s!)
    # seg2 -> seg3: crisp 0.12s dissolve into freeze + floating 3D buttons
    # seg3 -> seg4: crisp 0.10s cut right after green checkmark flash
    # seg4 -> seg5: 0.25s smooth fade into Taktikboard
    # seg5 -> seg6: 0.22s smooth slideleft into modern Menu tour
    # seg6 -> seg7: 0.28s smooth fade into End-Card
    video_only = tmp / "promo_video_only.mp4"
    o1 = d1                      # hard concat seg1 + seg2
    t12 = d1 + d2
    x23 = t12 - 0.10
    x34 = x23 + d3 - 0.10
    x45 = x34 + d4 - 0.22
    x56 = x45 + d5 - 0.20
    x67 = x56 + d6 - 0.26
    total_dur = x67 + d7
    print(f"Timeline offsets: freeze@{x23:.2f}s, outcome@{x34:.2f}s, taktik@{x45:.2f}s, menu@{x56:.2f}s, endcard@{x67:.2f}s, total={total_dur:.2f}s")

    run([
        FFMPEG, "-y",
        "-i", str(seg1), "-i", str(seg2), "-i", str(seg3),
        "-i", str(seg4), "-i", str(seg5), "-i", str(seg6), "-i", str(seg7),
        "-filter_complex",
        f"[0:v]settb=AVTB,fps=60[s0];"
        f"[1:v]settb=AVTB,fps=60[s1];"
        f"[2:v]settb=AVTB,fps=60[s2];"
        f"[3:v]settb=AVTB,fps=60[s3];"
        f"[4:v]settb=AVTB,fps=60[s4];"
        f"[5:v]settb=AVTB,fps=60[s5];"
        f"[6:v]settb=AVTB,fps=60[s6];"
        f"[s0][s1]concat=n=2:v=1:a=0,settb=AVTB,fps=60[v01];"
        f"[v01][s2]xfade=transition=fade:duration=0.10:offset={x23:.3f}[v02];"
        f"[v02][s3]xfade=transition=fade:duration=0.10:offset={x34:.3f}[v03];"
        f"[v03][s4]xfade=transition=fade:duration=0.22:offset={x45:.3f}[v04];"
        f"[v04][s5]xfade=transition=slideleft:duration=0.20:offset={x56:.3f}[v05];"
        f"[v05][s6]xfade=transition=fade:duration=0.26:offset={x67:.3f},format=yuv420p[vout]",
        "-map", "[vout]",
        "-c:v", "libx264", "-preset", "slow", "-crf", "17", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
        str(video_only)
    ])

    # Build layered SFX audio track using real project sfx/ files!
    # Timings aligned to exact visual beats:
    # - Dribbles during real+3D approach (0.4s, 1.15s, 1.95s, 2.75s, 3.60s, 4.45s, 5.15s)
    # - Sneaker squeaks (1.5s, 3.2s, 4.85s)
    # - Tape-stop brake into Decision Freeze (x23 - 0.80s)
    # - Button click / confirmation pop (x23 + 2.15s)
    # - Pass release (x34 + 0.15s), Catch (x34 + 0.65s), 3pt Shot release (x34 + 1.05s)
    # - Clean SWISH through net (x34 + 2.55s) + Crowd CHEER swell (x34 + 2.65s)
    # - Subtle cheer tail fading smoothly under Taktikboard & End-Card
    audio_events = [
        (SFX / "dribble2.mp3", 4.45, 0.90),
        (SFX / "squeak3.mp3",  4.95, 0.65),
        (SFX / "dribble1.mp3", 5.25, 0.90),
        (SFX / "tape1.mp3",    max(0.0, x23 - 0.78), 1.05),
        (SFX / "catch1.mp3",   x23 + 2.18, 0.75),   # crisp tactile button click at 2.18s of overlay!
        (SFX / "release1.mp3", x34 + 0.20, 0.95),
        (SFX / "catch2.mp3",   x34 + 0.85, 0.90),
        (SFX / "release2.mp3", x34 + 1.45, 0.95),
        (SFX / "swish1.mp3",   x34 + 3.85, 1.30),
        (SFX / "cheer1.mp3",   x34 + 3.95, 0.90),
        (SFX / "cheer2.mp3",   x45 + 0.10, 0.50),
    ]

    cmd = [FFMPEG, "-y", "-i", str(video_only)]
    filter_parts = []
    mix_labels = []

    # Keep Veo's native live-action basketball audio during the real-film intro (0 -> 4.0s), smoothly faded out at match-cut!
    cmd += ["-i", str(veo_clip)]
    filter_parts.append(
        "[1:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=0.88,"
        "afade=t=in:st=0:d=0.15,afade=t=out:st=3.45:d=0.55[aveo]"
    )
    mix_labels.append("[aveo]")

    for idx, (path, t_sec, vol) in enumerate(audio_events, start=2):
        cmd += ["-i", str(path)]
        ms = int(round(t_sec * 1000))
        filter_parts.append(f"[{idx}:a]aformat=sample_rates=48000:channel_layouts=stereo,volume={vol},adelay={ms}|{ms}[a{idx}]")
        mix_labels.append(f"[a{idx}]")

    # Add a subtle synthetic arena crowd murmur bed after Veo intro (ducked cleanly during freeze)
    bed_idx = len(audio_events) + 2
    cmd += ["-f", "lavfi", "-t", f"{total_dur:.2f}", "-i", "anoisesrc=color=pink:sample_rate=48000:amplitude=0.016"]
    filter_parts.append(
        f"[{bed_idx}:a]lowpass=f=650,highpass=f=120,aformat=sample_rates=48000:channel_layouts=stereo,"
        f"volume='if(lt(t,3.6),0.0,if(between(t,{x23:.2f},{x34:.2f}),0.16,0.72))':eval=frame,"
        f"afade=t=out:st={total_dur-0.8:.2f}:d=0.8[abed]"
    )
    mix_labels.append("[abed]")

    final_out = OUT / "promo_final.mp4"
    filter_parts.append(
        f"{''.join(mix_labels)}amix=inputs={len(mix_labels)}:duration=longest:dropout_transition=0:normalize=0,"
        f"alimiter=limit=0.92,afade=t=out:st={total_dur-0.5:.2f}:d=0.5[aout]"
    )
    cmd += [
        "-filter_complex", ";".join(filter_parts),
        "-map", "0:v", "-map", "[aout]",
        "-t", f"{total_dur:.3f}",
        "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
        "-movflags", "+faststart",
        str(final_out)
    ]
    run(cmd)
    print(f"SUCCESS: {final_out} ({final_out.stat().st_size} bytes, {probe_duration(final_out):.2f}s)")


if __name__ == "__main__":
    main()
