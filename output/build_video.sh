#!/usr/bin/env bash
# Assemble the 60s vertical (9:16) restoration film from the generated stills.
set -euo pipefail
cd "$(dirname "$0")"

FF="$(python3 -c "import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())")"
FONT="/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
mkdir -p seg

# make_seg <out> <img> <mode> <frames>   mode: push | pull | drift-push | drift-pull | tight
make_seg() {
  local out="$1" img="$2" mode="$3" frames="$4"
  local z x y
  case "$mode" in
    push)       z="min(1.0+0.0010*on\,1.15)" ;;
    pull)       z="max(1.15-0.0010*on\,1.0)" ;;
    drift-push) z="min(1.0+0.0010*on\,1.15)" ;;
    drift-pull) z="max(1.15-0.0010*on\,1.0)" ;;
    tight)      z="min(1.30+0.0015*on\,1.52)" ;;
  esac
  x="iw/2-(iw/zoom/2)"
  y="ih/2-(ih/zoom/2)"
  case "$mode" in
    drift-push|drift-pull) x="iw/2-(iw/zoom/2)+55*sin(on/${frames}*PI)" ;;
  esac
  "$FF" -y -loglevel error -i "$img" -filter_complex \
    "[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,zoompan=z='${z}':x='${x}':y='${y}':d=${frames}:s=1080x1920:fps=30,setsar=1,format=yuv420p[v]" \
    -map "[v]" -c:v libx264 -preset medium -crf 20 -r 30 -video_track_timescale 30000 "$out"
  echo "  built $out"
}

echo "== segments (5s each) =="
make_seg seg/seg01.mp4 img/beat01.jpg push       150   # 00-05 aerial approach
make_seg seg/seg02.mp4 img/beat02.jpg pull       150   # 06-10 rusty door opens
make_seg seg/seg03.mp4 img/beat03.jpg drift-push 150   # 11-15 clearing rubbish (behind)
make_seg seg/seg04.mp4 img/beat04.jpg drift-pull 150   # 11-15 carrying seats out
make_seg seg/seg05.mp4 img/beat05.jpg push       150   # 16-20 scrubbing macro
make_seg seg/seg06.mp4 img/beat06.jpg pull       150   # 16-20 vacuuming
make_seg seg/seg07.mp4 img/beat07.jpg drift-push 150   # 21-25 washing windows/walls
make_seg seg/seg08.mp4 img/beat08.jpg drift-pull 150   # 26-30 sanding/repair
make_seg seg/seg09.mp4 img/beat09.jpg push       150   # 31-35 painting + floor
make_seg seg/seg10.mp4 img/beat10.jpg pull       150   # 36-45 furniture/bed
make_seg seg/seg11.mp4 img/beat10.jpg tight      150   # 46-55 beauty detail close-up

echo "== finale: before/after split + reveal =="
"$FF" -y -loglevel error -i img/beat01.jpg -i img/beat10.jpg -filter_complex \
"[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,scale=1080:958[b];\
[1:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,scale=1080:958[a];\
[b][a]vstack=inputs=2,drawbox=x=0:y=956:w=1080:h=8:color=white@0.9:t=fill,\
drawtext=fontfile=${FONT}:text='BEFORE':fontcolor=white:fontsize=44:x=(w-text_w)/2:y=48:box=1:boxcolor=black@0.45:boxborderw=14,\
drawtext=fontfile=${FONT}:text='AFTER':fontcolor=white:fontsize=44:x=(w-text_w)/2:y=1010:box=1:boxcolor=black@0.45:boxborderw=14,\
zoompan=z='min(1.0+0.0012*on\,1.08)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=75:s=1080x1920:fps=30,\
setsar=1,format=yuv420p[v]" -map "[v]" -c:v libx264 -preset medium -crf 20 -r 30 -video_track_timescale 30000 seg/seg12a.mp4
echo "  built seg/seg12a.mp4"

"$FF" -y -loglevel error -i img/beat10.jpg -filter_complex \
"[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,zoompan=z='max(1.22-0.0027*on\,1.0)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=75:s=1080x1920:fps=30,setsar=1,format=yuv420p[v]" \
-map "[v]" -c:v libx264 -preset medium -crf 20 -r 30 -video_track_timescale 30000 seg/seg12b.mp4
echo "  built seg/seg12b.mp4"

echo "== ambient score (instrumental pad + desert air, no vocals) =="
"$FF" -y -loglevel error \
 -f lavfi -i "aevalsrc=exprs='0.085*(0.8+0.2*sin(2*PI*0.08*t))*(sin(2*PI*110*t)+0.7*sin(2*PI*164.81*t)+0.55*sin(2*PI*220*t)+0.45*sin(2*PI*246.94*t)+0.3*sin(2*PI*329.63*t))':s=44100:d=34" \
 -f lavfi -i "aevalsrc=exprs='0.085*(0.8+0.2*sin(2*PI*0.065*t))*(sin(2*PI*87.31*t)+0.7*sin(2*PI*130.81*t)+0.55*sin(2*PI*174.61*t)+0.45*sin(2*PI*220*t)+0.3*sin(2*PI*261.63*t))':s=44100:d=34" \
 -f lavfi -i "anoisesrc=color=brown:amplitude=0.055:r=44100:d=60" \
 -filter_complex "[0:a][1:a]acrossfade=d=2[pad];[2:a]lowpass=f=420,volume=0.7[wind];[pad][wind]amix=inputs=2:duration=shortest:normalize=0,afade=t=in:st=0:d=2,afade=t=out:st=56.5:d=3.5,atrim=0:60,asetpts=N/SR/TB[a]" \
 -map "[a]" -ar 44100 seg/audio.wav
echo "  built seg/audio.wav"

echo "== final montage =="
cat > seg/list.txt <<'EOF'
file 'seg01.mp4'
file 'seg02.mp4'
file 'seg03.mp4'
file 'seg04.mp4'
file 'seg05.mp4'
file 'seg06.mp4'
file 'seg07.mp4'
file 'seg08.mp4'
file 'seg09.mp4'
file 'seg10.mp4'
file 'seg11.mp4'
file 'seg12a.mp4'
file 'seg12b.mp4'
EOF

"$FF" -y -loglevel error -f concat -safe 0 -i seg/list.txt -i seg/audio.wav \
 -map 0:v -map 1:a -c:v libx264 -preset medium -crf 21 -pix_fmt yuv420p \
 -c:a aac -b:a 160k -movflags +faststart -shortest airplane-home-60s.mp4

echo "== done =="
"$FF" -i airplane-home-60s.mp4 2>&1 | grep -E 'Duration|Stream' || true
ls -la airplane-home-60s.mp4
