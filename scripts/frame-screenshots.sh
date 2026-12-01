#!/usr/bin/env bash
# Puts the README phone screenshots into a simple device frame with rounded corners.
# Needs ImageMagick 7. Run after `npm run screenshots`.
set -euo pipefail
cd "$(dirname "$0")/../docs/images"

frame() {
  local in="$1" out="$2" bezel=14 radius=56
  local w h
  w=$(magick identify -format %w "$in"); h=$(magick identify -format %h "$in")
  magick "$in" -alpha set \
    \( -size "${w}x${h}" xc:none -fill white -draw "roundrectangle 0,0 $((w-1)),$((h-1)) $radius,$radius" \) \
    -compose DstIn -composite /tmp/fjalo-screen.png
  magick -size "$((w+2*bezel))x$((h+2*bezel))" xc:none -fill '#1E1A24' \
    -draw "roundrectangle 0,0 $((w+2*bezel-1)),$((h+2*bezel-1)) $((radius+bezel)),$((radius+bezel))" \
    /tmp/fjalo-screen.png -geometry "+${bezel}+${bezel}" -compose Over -composite \
    -resize 560x -strip "$out"
}

for f in readme-phone-*.png; do
  frame "$f" "framed-${f#readme-}"
done

# Widget preview, app icon and desktop screenshots at README sizes.
magick ../../assets/images/widget-preview.png -resize 560x -strip widget.png
magick ../../assets/images/icon.png -alpha set \
  \( -size 1024x1024 xc:none -fill white -draw "roundrectangle 0,0 1023,1023 230,230" \) \
  -compose DstIn -composite -resize 256x256 -strip icon.png
for f in readme-desktop-*.png; do
  magick "$f" -resize 1400x -strip "${f#readme-}"
done
