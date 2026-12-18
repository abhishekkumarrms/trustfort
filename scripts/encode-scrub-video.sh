#!/usr/bin/env bash
#
# Turns a video into an image sequence for smooth scroll-linked playback (the page draws
# the frames on a canvas, so scrubbing never waits on video seeking):
#   public/video/<name>/f_0001.webp …   frames, 1152px wide, 12 per second of video
#   public/video/<name>/frames.json     { count, width, height }
#   public/video/<name>/poster.webp     first frame (shown while loading / reduced motion)
#
# Usage:
#   npm run encode:scrub -- <input> [name]      # name defaults to about-timeline
#
# Requires ffmpeg:  brew install ffmpeg

set -euo pipefail

INPUT="${1:?usage: encode-scrub-video.sh <input> [name]}"
NAME="${2:-about-timeline}"
FPS=12
WIDTH=1152
QUALITY=40
OUT="public/video/$NAME"

rm -rf "$OUT"
mkdir -p "$OUT"

ffmpeg -v error -y -i "$INPUT" -an \
  -vf "fps=$FPS,scale=$WIDTH:-2" \
  -c:v libwebp -quality "$QUALITY" \
  "$OUT/f_%04d.webp"

cp "$OUT/f_0001.webp" "$OUT/poster.webp"

COUNT=$(ls "$OUT"/f_*.webp | wc -l | tr -d ' ')
SIZE=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0:s=x "$OUT/f_0001.webp")
printf '{ "count": %s, "width": %s, "height": %s }\n' "$COUNT" "${SIZE%x*}" "${SIZE#*x}" > "$OUT/frames.json"

cat "$OUT/frames.json"
du -sh "$OUT"
