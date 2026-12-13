# Generated video deliverable

A complete 60-second, vertical 9:16 (1080x1920) cinematic video produced with
AI-generated stills + an ffmpeg montage pipeline.

## Contents

| Path | What it is |
| --- | --- |
| `airplane-home-60s.mp4` | The final 60.0s film (H.264 + instrumental ambient audio, no vocals) |
| `img/beat01..10.jpg` | The 10 AI-generated source stills (desert plane restoration timeline) |
| `build_video.sh` | Reproducible montage script: camera push/pull/pan segments, BEFORE/AFTER finale, synthesized ambient score |
| `index.html` | Local download/preview page (serve this folder with any static file server) |

## Rebuild

```bash
bash output/build_video.sh
```

Requires `ffmpeg` on PATH (or `pip install imageio-ffmpeg` — the script falls
back to it automatically via Python). Intermediate segments are written to
`seg/`, which is gitignored and safe to delete.

## Notes

- All assets are AI-generated. The video is a cinematic stills-based montage
  with camera motion and quick cuts — not live-action footage.
- Story: an abandoned passenger airplane in the desert is discovered, gutted,
  cleaned, repaired, painted, and converted into a warm luxury home, ending
  with a BEFORE/AFTER comparison and a wide reveal.
