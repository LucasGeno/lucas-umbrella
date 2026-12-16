#!/usr/bin/env bash
# Rebuild fonts/*.woff2 from the full variable TTFs (both OFL, from Google Fonts).
# Usage: ./build-fonts.sh <dir with RobotoFlex.ttf and InterTight.ttf>
# Roboto Flex keeps only what the wordmark animates (--plaque-mark-*): weight
# 100-800 at opsz 144, wdth 125. A new axis or alphabet needs a rebuild.
set -euo pipefail
src=$1
out=$(cd "$(dirname "$0")" && pwd)/fonts
mkdir -p "$out"; tmp=$(mktemp -d)
ft() { uvx --from 'fonttools[woff]==4.60.1' fonttools "$@"; }
latin='U+0020-007E,U+00A0-017F,U+2010-2015,U+2018-201F,U+2022,U+2026,U+2039,U+203A,U+20AC,U+2122,U+2190-2193,U+2212'

ft varLib.instancer "$src/RobotoFlex.ttf" -o "$tmp/RobotoFlex.ttf" \
  wght=100:800 opsz=144 wdth=125 GRAD=drop slnt=drop XOPQ=drop YOPQ=drop XTRA=drop \
  YTUC=drop YTLC=drop YTAS=drop YTDE=drop YTFI=drop
cp "$src/InterTight.ttf" "$tmp/InterTight.ttf"
for font in RobotoFlex InterTight; do
  ft subset "$tmp/$font.ttf" --unicodes="$latin" --layout-features='*' \
    --flavor=woff2 --output-file="$out/$font.woff2"
done
