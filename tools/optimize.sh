#!/bin/sh
# Makes pictures small for phones on busy farm Wi-Fi. Run from the project folder:
#   sh tools/optimize.sh path/to/new-bee.gif      -> assets/gif/new-bee.webp   (animated, ~30 KB)
#   sh tools/optimize.sh path/to/photo.jpg        -> assets/photos/photo.webp  (800 px, ~50 KB)
#   sh tools/optimize.sh path/to/voice.m4a        -> assets/audio/voice.mp3    (speech: mono, 16 kHz, 20 kbps, ~15 KB per 6 s)
# Needs (Mac: brew install webp imagemagick ffmpeg). Then use the new file name in content.json.
set -e
for f in "$@"; do
  name=$(basename "$f"); base="${name%.*}"; ext=$(echo "${name##*.}" | tr 'A-Z' 'a-z')
  case "$ext" in
    gif)
      tmp="/tmp/opt-$$-$base.gif"
      magick "$f" -coalesce -resize 420x420 -layers Optimize "$tmp"
      gif2webp -quiet -lossy -q 62 -m 6 -mixed "$tmp" -o "assets/gif/$base.webp"; rm -f "$tmp"
      out="assets/gif/$base.webp" ;;
    jpg|jpeg|png|heic)
      cwebp -quiet -q 68 -m 6 -resize 800 0 "$f" -o "assets/photos/$base.webp"
      out="assets/photos/$base.webp" ;;
    m4a|mp3|wav|aac|ogg)
      mkdir -p assets/audio
      ffmpeg -loglevel error -y -i "$f" -ac 1 -ar 16000 -af "highpass=f=80,loudnorm=I=-16:TP=-1.5" -c:a libmp3lame -b:a 20k "assets/audio/$base.mp3"
      out="assets/audio/$base.mp3" ;;
    *) echo "skip $f (unknown type)"; continue ;;
  esac
  echo "$out  $(( $(wc -c < "$out") / 1024 )) KB"
done
