#!/usr/bin/env bash
# Downloads the Figma assets used by the Home, Work and Services pages into src/assets/figma/.
# Source: Figma file "web-design" (fZEmXv7GbsBeHsaXIpZE0k), frames 35:22, 48:25, 48:135.
# The links are temporary Figma MCP export URLs and expire around 16 Nov 2026.
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=src/assets/figma
mkdir -p "$OUT"
H=https://www.figma.com/api/mcp/asset/0b3cc52c-a6d7-4f30-a11a-fa37aa55ddcc
W=https://www.figma.com/api/mcp/asset/bb8741ce-4eb7-459c-a5ff-e996f3e085ae
S=https://www.figma.com/api/mcp/asset/96c6fef0-0140-4c64-b08f-ec5bc1777452
fetch() { curl -fsSL --retry 2 -o "$OUT/$2" "$1/$2" && echo "  ok  $2" || { echo "  FAILED  $2"; FAILED=1; }; }
FAILED=0
echo "Home (35:22)"
for f in cbec1.png 256da.png 8f153.png bd5e2.png 82c8e.png 0821a.png eff85.png be112.png 53c57.png d7e32.png 8823f.png \
         67048.svg bbcd9.svg 98aed.svg 87081.svg 90808.svg de4e6.svg d1ea3.svg 51808.svg df00b.svg f83b7.svg 04cb4.svg \
         e6172.svg f8d1a.svg b9375.svg 69a39.svg; do fetch "$H" "$f"; done
echo "Work (48:25)"
for f in 1e898.png d5be0.png 8be2e.png c6ad7.png 10a85.svg 71caf.svg 7651d.svg 6a69d.svg e5ed9.svg 16e62.svg de252.svg \
         cec04.svg e17c7.svg 4f7cd.svg 5c8e8.svg 13fdc.svg adada.svg; do fetch "$W" "$f"; done
echo "Services (48:135)"
for f in f625c.svg 848e6.svg bc615.svg; do fetch "$S" "$f"; done
[ "$FAILED" = 0 ] && echo "All assets downloaded to $OUT" || { echo "Some downloads failed"; exit 1; }
