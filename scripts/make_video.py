#!/usr/bin/env python3
import argparse, os, subprocess, math, shutil

def run(cmd):
    print("+", " ".join(cmd[:12]), ("..." if len(cmd)>12 else ""))
    r = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    if r.returncode != 0:
        print(r.stdout[-6000:])
        raise SystemExit(r.returncode)
    return r.stdout

def get_duration(ffmpeg, path):
    # fallback: use ffmpeg -i
    r = subprocess.run([ffmpeg, "-i", path], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    import re
    m = re.search(r"Duration: (\d+):(\d+):(\d+\.\d+)", r.stdout)
    if m:
        return int(m.group(1))*3600 + int(m.group(2))*60 + float(m.group(3))
    return 0.0

def make_ken_burns(ffmpeg, img, out, duration, fps, W, H, motion):
    frames = int(duration * fps)
    # Slightly different motion expressions
    if motion == "zoomin":
        z = "min(zoom+0.0010,1.18)"; x = "iw/2-(iw/zoom/2)"; y = "ih/2-(ih/zoom/2)"
    elif motion == "zoomout":
        z = "if(eq(on,1),1.18,max(zoom-0.0010,1.0))"; x = "iw/2-(iw/zoom/2)"; y = "ih/2-(ih/zoom/2)"
    elif motion == "panleft":
        z = "1.12"; x = "max((iw-iw/zoom) - on*2.5,0)"; y = "(ih-ih/zoom)/2"
    elif motion == "panright":
        z = "1.12"; x = "min(on*2.5,iw-iw/zoom)"; y = "(ih-ih/zoom)/2"
    elif motion == "panup":
        z = "1.12"; x = "(iw-iw/zoom)/2"; y = "max((ih-ih/zoom)-on*1.8,0)"
    elif motion == "pandown":
        z = "1.12"; x = "(iw-iw/zoom)/2"; y = "min(on*1.8,ih-ih/zoom)"
    else:
        z = "min(zoom+0.0008,1.12)"; x = "iw/2-(iw/zoom/2)"; y = "ih/2-(ih/zoom/2)"

    vf = (
        f"scale=8000:-2,"
        f"zoompan=z='{z}':x='{x}':y='{y}':d={frames}:s={W}x{H}:fps={fps},"
        f"format=yuv420p"
    )
    cmd = [
        ffmpeg, "-y", "-loop", "1", "-i", img,
        "-vf", vf,
        "-t", f"{duration:.3f}",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
        "-pix_fmt", "yuv420p", "-r", str(fps),
        out
    ]
    run(cmd)

def xfade_concat(ffmpeg, clips, durations, tdur, out, W, H, fps):
    # durations = duration of each clip (all same length expected)
    n = len(clips)
    if n == 1:
        shutil.copy(clips[0], out)
        return
    inputs = []
    for c in clips:
        inputs += ["-i", c]

    transitions = ["fade","smoothleft","smoothright","smoothup","smoothdown","fadeblack","circleopen","squeezeh","squeezev","slideright","slideleft"]
    fc = []
    for i in range(n):
        fc.append(f"[{i}:v]fps={fps},scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},setsar=1,format=yuv420p[v{i}]")

    # offsets
    # offset_k = sum(durations[0]..durations[k]) - tdur*(k+1)  for transition between k and k+1
    cum = 0.0
    cur = "v0"
    for i in range(1, n):
        cum += durations[i-1]
        offset = cum - tdur * i
        if offset < 0:
            offset = 0
        outlabel = "vout" if i == n-1 else f"x{i}"
        trans = transitions[(i-1) % len(transitions)]
        fc.append(f"[{cur}][v{i}]xfade=transition={trans}:duration={tdur}:offset={offset:.3f}[{outlabel}]")
        cur = outlabel

    filter_complex = ";".join(fc)
    cmd = [ffmpeg, "-y"] + inputs + [
        "-filter_complex", filter_complex,
        "-map", "[vout]",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
        "-pix_fmt", "yuv420p", "-movflags", "+faststart",
        out
    ]
    run(cmd)

def make_audio(ffmpeg, out, duration, kind):
    # Layered synthetic ambient bed
    d = duration
    if kind == "mansion":
        fc = (
            f"anoisesrc=color=brown:sample_rate=48000:amplitude=0.02[base];"
            f"anoisesrc=color=pink:sample_rate=48000:amplitude=0.03[water];"
            f"[water]highpass=f=600,lowpass=f=2500,volume=0.35[waterf];"
            f"sine=frequency=55:sample_rate=48000:duration={d},volume=0.008[hum];"
            f"[base][waterf]amix=inputs=2:duration=first:normalize=0[m1];"
            f"[m1][hum]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.9,afade=t=in:st=0:d=1,afade=t=out:st={max(0,d-1.5)}:d=1.5[mix]"
        )
    elif kind == "pool":
        fc = (
            f"anoisesrc=color=pink:sample_rate=48000:amplitude=0.05[water];"
            f"[water]lowpass=f=2200,highpass=f=120,volume=0.6[waterf];"
            f"anoisesrc=color=brown:sample_rate=48000:amplitude=0.015[rumble];"
            f"sine=frequency=110:sample_rate=48000:duration={d},volume=0.006[tone];"
            f"[waterf][rumble]amix=inputs=2:duration=first:normalize=0[m1];"
            f"[m1][tone]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.9,afade=t=in:st=0:d=1,afade=t=out:st={max(0,d-1.5)}:d=1.5[mix]"
        )
    elif kind == "construction":
        fc = (
            f"anoisesrc=color=brown:sample_rate=48000:amplitude=0.06[rumble];"
            f"[rumble]lowpass=f=350,volume=0.8[low];"
            f"anoisesrc=color=white:sample_rate=48000:amplitude=0.02[hits];"
            f"[hits]highpass=f=1800,lowpass=f=7000,volume=0.12[hitsf];"
            f"sine=frequency=50:sample_rate=48000:duration={d},volume=0.015[hum];"
            f"[low][hitsf]amix=inputs=2:duration=first:normalize=0[m1];"
            f"[m1][hum]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.9,afade=t=in:st=0:d=0.5,afade=t=out:st={max(0,d-1.5)}:d=1.5[mix]"
        )
    elif kind == "forest":
        fc = (
            f"anoisesrc=color=pink:sample_rate=48000:amplitude=0.025[wind];"
            f"[wind]highpass=f=250,lowpass=f=4500,volume=0.45[windf];"
            f"anoisesrc=color=brown:sample_rate=48000:amplitude=0.012[base];"
            f"sine=frequency=220:sample_rate=48000:duration={d},volume=0.004[tone1];"
            f"sine=frequency=330:sample_rate=48000:duration={d},volume=0.003[tone2];"
            f"[windf][base]amix=inputs=2:duration=first:normalize=0[m1];"
            f"[tone1][tone2]amix=inputs=2:duration=first:normalize=0,highpass=f=200,lowpass=f=2000,volume=0.5[m2];"
            f"[m1][m2]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.9,afade=t=in:st=0:d=2,afade=t=out:st={max(0,d-2)}:d=2[mix]"
        )
    elif kind == "desert":
        fc = (
            f"anoisesrc=color=brown:sample_rate=48000:amplitude=0.06[wind];"
            f"[wind]lowpass=f=700,volume=0.8[windf];"
            f"anoisesrc=color=pink:sample_rate=48000:amplitude=0.02[wind2];"
            f"[wind2]highpass=f=1200,lowpass=f=5000,volume=0.18[wind2f];"
            f"sine=frequency=45:sample_rate=48000:duration={d},volume=0.025[drone];"
            f"sine=frequency=67.5:sample_rate=48000:duration={d},volume=0.018[drone2];"
            f"[windf][wind2f]amix=inputs=2:duration=first:normalize=0[m1];"
            f"[drone][drone2]amix=inputs=2:duration=first:normalize=0,lowpass=f=300[m2];"
            f"[m1][m2]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.9,afade=t=in:st=0:d=2,afade=t=out:st={max(0,d-2.5)}:d=2.5[mix]"
        )
    else:
        fc = f"anoisesrc=color=pink:sample_rate=48000:amplitude=0.02,volume=0.4,alimiter=limit=0.9,afade=t=in:st=0:d=1,afade=t=out:st={max(0,d-1)}:d=1[mix]"

    cmd = [ffmpeg, "-y", "-filter_complex", fc, "-map", "[mix]",
           "-t", f"{d:.3f}", "-c:a", "aac", "-b:a", "192k", out]
    run(cmd)

def mux(ffmpeg, video, audio, out):
    dur = get_duration(ffmpeg, video)
    cmd = [ffmpeg, "-y", "-i", video, "-i", audio,
           "-c:v", "copy", "-c:a", "aac", "-b:a", "192k",
           "-t", f"{dur:.3f}",
           "-movflags", "+faststart", out]
    run(cmd)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ffmpeg", required=True)
    ap.add_argument("--images", nargs="+", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--kind", default="mansion")
    ap.add_argument("--scene-duration", type=float, default=5.5)
    ap.add_argument("--tdur", type=float, default=0.6)
    ap.add_argument("--fps", type=int, default=30)
    args = ap.parse_args()

    W,H = 1080,1920
    fps = args.fps
    n = len(args.images)
    tdur = args.tdur
    scene_dur = args.scene_duration
    # each clip must be scene_dur + tdur to allow overlap on both ends
    clip_dur = scene_dur + tdur

    motions = ["zoomin","panright","zoomout","panleft","pandown","panup","zoomin","panright","zoomout","panleft","zoomin","panup"]
    tmpdir = os.path.join(os.path.dirname(args.out), "_tmp_" + os.path.basename(args.out).replace(".mp4",""))
    os.makedirs(tmpdir, exist_ok=True)

    clips = []
    durations = []
    for i, img in enumerate(args.images):
        clip = os.path.join(tmpdir, f"clip_{i:02d}.mp4")
        make_ken_burns(args.ffmpeg, img, clip, clip_dur, fps, W, H, motions[i % len(motions)])
        clips.append(clip)
        durations.append(clip_dur)

    video_no_audio = os.path.join(tmpdir, "video_no_audio.mp4")
    xfade_concat(args.ffmpeg, clips, durations, tdur, video_no_audio, W, H, fps)

    total = get_duration(args.ffmpeg, video_no_audio)
    print(f"Video duration: {total:.2f}s")

    audio = os.path.join(tmpdir, "audio.m4a")
    make_audio(args.ffmpeg, audio, total + 1, args.kind)

    mux(args.ffmpeg, video_no_audio, audio, args.out)
    print("DONE", args.out)
    # cleanup clips to save space
    # shutil.rmtree(tmpdir)

if __name__ == "__main__":
    main()
