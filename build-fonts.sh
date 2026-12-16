#!/usr/bin/env bash
# Rebuild fonts/*.woff2 from the full variable TTFs (both OFL, from Google Fonts).
# Usage: ./build-fonts.sh <dir with RobotoFlex.ttf and InterTight.ttf>
# The TTFs used are in git history: git show 5ee219c:fonts/RobotoFlex.ttf
#
# Roboto Flex keeps the axes its two users need: the wordmark (--plaque-mark-*:
# opsz 144, wdth 125, weight 100-800) and the name in the shared identity
# popover (lucas-platform identity-chip.css: 18px, wdth 115, weight 800).
# A new width, weight or alphabet needs a rebuild.
set -euo pipefail
src=$1
out=$(cd "$(dirname "$0")" && pwd)/fonts
tmp=$(mktemp -d)
trap 'rm -r "$tmp"' EXIT
mkdir -p "$out"
ft() { uvx --from 'fonttools[woff]==4.60.1' fonttools "$@"; }
# Latin with Romanian and combining accents (display names), punctuation, arrows.
latin='U+0020-007E,U+00A0-017F,U+0218-021B,U+0300-0304,U+0306-030C,U+0326-0328,U+2010-2015,U+2018-201F,U+2022,U+2026,U+2039,U+203A,U+20AC,U+2122,U+2190-2193,U+2212'

ft varLib.instancer "$src/RobotoFlex.ttf" -o "$tmp/RobotoFlex.ttf" --no-recalc-timestamp \
  wght=100:800 opsz=18:144 wdth=115:125 GRAD=drop slnt=drop XOPQ=drop YOPQ=drop XTRA=drop \
  YTUC=drop YTLC=drop YTAS=drop YTDE=drop YTFI=drop
cp "$src/InterTight.ttf" "$tmp/InterTight.ttf"
for font in RobotoFlex InterTight; do
  # Name IDs 13 and 14 carry the OFL text and link, which must travel with the font.
  ft subset "$tmp/$font.ttf" --unicodes="$latin" --layout-features='*' \
    --name-IDs='0,1,2,3,4,5,6,13,14,16,17,25' --no-recalc-timestamp \
    --flavor=woff2 --output-file="$out/$font.woff2"
done
