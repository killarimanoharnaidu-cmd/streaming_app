#!/usr/bin/env bash
# Generates the original NovaPlay demo clips used by the catalogue.
# Everything here is synthesised locally with ffmpeg: no third-party footage.
set -euo pipefail

OUT_DIR="$(dirname "$0")/../server/media/clips"
HLS_DIR="$(dirname "$0")/../server/media/hls"
mkdir -p "$OUT_DIR" "$HLS_DIR"

render() {
  local n="$1" src="$2" freq="$3"
  local out="$OUT_DIR/clip-$(printf '%02d' "$n").mp4"
  ffmpeg -y -loglevel error \
    -f lavfi -i "$src" \
    -f lavfi -i "sine=frequency=${freq}:duration=12:sample_rate=48000" \
    -t 12 -r 24 \
    -c:v libx264 -preset veryfast -crf 32 -pix_fmt yuv420p \
    -c:a aac -b:a 96k -ac 2 \
    -movflags +faststart \
    -af "volume=0.18" \
    "$out"
  echo "built $out"
}

render 1 "mandelbrot=size=1280x720:rate=24" 220
render 2 "gradients=size=1280x720:rate=24:c0=0x1b0b3b:c1=0xff2d7a:c2=0x1b6bff:speed=0.06" 330
render 3 "cellauto=size=1280x720:rate=24:rule=110" 180
render 4 "testsrc2=size=1280x720:rate=24" 440
render 5 "life=size=1280x720:rate=24:mold=10:life_color=0x00ffcc:death_color=0x220033:ratio=0.15" 520
render 6 "gradients=size=1280x720:rate=24:c0=0x02121f:c1=0x00e5ff:c2=0x0a2a43:speed=0.03" 260
render 7 "mandelbrot=size=1280x720:rate=24:inner=period:outer=iteration_count" 300
render 8 "gradients=size=1280x720:rate=24:c0=0x2b0033:c1=0x00ff9d:c2=0x140026:speed=0.09" 390
render 9 "cellauto=size=1280x720:rate=24:rule=30" 200

# Adaptive bitrate ladder (HLS) for the flagship demo title, so the player can
# genuinely switch quality and use adaptive streaming.
ffmpeg -y -loglevel error -i "$OUT_DIR/clip-01.mp4" \
  -filter_complex "[0:v]split=2[v1][v2];[v1]scale=w=640:h=360[v360];[v2]scale=w=1280:h=720[v720]" \
  -map "[v360]" -map "[v720]" -map 0:a -map 0:a \
  -c:v libx264 -preset veryfast -crf 30 -g 48 -keyint_min 48 -sc_threshold 0 \
  -c:a aac -b:a 96k \
  -f hls -hls_time 4 -hls_playlist_type vod \
  -hls_segment_filename "$HLS_DIR/stream_%v_%03d.ts" \
  -master_pl_name master.m3u8 \
  -var_stream_map "v:0,a:0,name:360p v:1,a:1,name:720p" \
  "$HLS_DIR/stream_%v.m3u8"

echo "built $HLS_DIR/master.m3u8"
