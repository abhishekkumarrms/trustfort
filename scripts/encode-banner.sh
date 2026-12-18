#!/usr/bin/env bash
#
# Encodes the hero banner image into a smaller JPEG for the web.
#   src/assets/hero/banner.png  ->  src/assets/hero/banner.jpg
#
# The image is capped at 1920px on its longest side and saved at JPEG quality 80.
# Uses macOS's built-in `sips`, so no install is needed.
#
# Usage:
#   npm run encode:banner                          # uses src/assets/hero/banner.png
#   scripts/encode-banner.sh <input> [output] [quality]

set -euo pipefail

INPUT="${1:-src/assets/hero/banner.png}"
OUTPUT="${2:-src/assets/hero/banner.jpg}"
QUALITY="${3:-80}"
MAX_SIZE=1920

if ! command -v sips >/dev/null 2>&1; then
  echo "sips was not found. This script needs macOS." >&2
  exit 1
fi

if [[ ! -f "$INPUT" ]]; then
  echo "Input file not found: $INPUT" >&2
  exit 1
fi

mkdir -p "$(dirname "$OUTPUT")"

echo "Encoding $INPUT -> $OUTPUT (max ${MAX_SIZE}px, JPEG quality ${QUALITY})"
sips -Z "$MAX_SIZE" -s format jpeg -s formatOptions "$QUALITY" "$INPUT" --out "$OUTPUT" >/dev/null

echo
echo "Done. Output size:"
ls -lh "$OUTPUT"
