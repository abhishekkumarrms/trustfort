#!/usr/bin/env bash
#
# Encodes the hero background video into smooth, fast-starting web files:
#   public/video/hero-1080.webm / .mp4   full-screen hero on desktop
#   public/video/hero-720.webm  / .mp4   phones, and the small menu panel
#   public/video/hero-poster.jpg         first frame, shown until the video plays
#
# Why these settings:
#   - constant 30 fps: phone footage is often variable-rate (e.g. 29.92), which judders
#   - a keyframe every second: playback starts quickly and the loop restarts cleanly
#   - MP4 index at the front (+faststart): the browser can start playing before the whole
#     file has downloaded
#   - no audio track (the video is always muted)
#
# If you replace the video, bump the file names (e.g. hero-1080-v2) or wait for the cache
# time set in public/_headers to pass, so visitors don't keep an old copy.
#
# Usage:
#   npm run encode:hero                       # uses media-src/hero-source.mov
#   scripts/encode-hero-video.sh <input> [output-dir]
#
# Requires ffmpeg:  brew install ffmpeg

set -euo pipefail

INPUT="${1:-media-src/hero-source.mov}"
OUT_DIR="${2:-public/video}"

if ! command -v ffmpeg >/dev/null 2>&1; then
  echo "ffmpeg is not installed. Install it with: brew install ffmpeg" >&2
  exit 1
fi
if [[ ! -f "$INPUT" ]]; then
  echo "Input file not found: $INPUT" >&2
  exit 1
fi
mkdir -p "$OUT_DIR"

COMMON=(-an -vsync cfr -r 30 -g 30 -keyint_min 30 -pix_fmt yuv420p)

encode() {
  local height="$1" crf264="$2" crf9="$3" name="hero-$1"
  local vf="scale=-2:'min(${height},ih)':flags=lanczos"

  echo "-> $OUT_DIR/$name.mp4"
  ffmpeg -y -loglevel error -i "$INPUT" "${COMMON[@]}" -vf "$vf" \
    -c:v libx264 -preset slow -crf "$crf264" -profile:v high -level 4.1 \
    -x264-params "scenecut=0" -movflags +faststart \
    "$OUT_DIR/$name.mp4"

  echo "-> $OUT_DIR/$name.webm"
  ffmpeg -y -loglevel error -i "$INPUT" "${COMMON[@]}" -vf "$vf" \
    -c:v libvpx-vp9 -b:v 0 -crf "$crf9" -row-mt 1 -tile-columns 2 -deadline good -cpu-used 4 \
    -auto-alt-ref 1 -lag-in-frames 25 \
    "$OUT_DIR/$name.webm"
}

encode 1080 26 33
encode 720 25 35

echo "-> $OUT_DIR/hero-poster.jpg"
ffmpeg -y -loglevel error -i "$INPUT" -frames:v 1 -vf "scale=-2:'min(1080,ih)'" -q:v 4 "$OUT_DIR/hero-poster.jpg"

echo
echo "Done:"
ls -lh "$OUT_DIR"/hero-1080.* "$OUT_DIR"/hero-720.* "$OUT_DIR/hero-poster.jpg"
