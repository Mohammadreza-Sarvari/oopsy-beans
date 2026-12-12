#!/usr/bin/env bash
# Renders the extension icons and Chrome Web Store images with headless Chrome.
set -euo pipefail
cd "$(dirname "$0")/.."
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

shot() { # url width height out
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --allow-file-access-from-files \
    --default-background-color=00000000 --window-size="$2,$3" --virtual-time-budget=1500 \
    --screenshot="$4" "$1" >/dev/null 2>&1
  echo "  $4 ($2x$3)"
}

echo "Icons:"
for n in 16 32 48 128; do
  printf '<!DOCTYPE html><body style="margin:0"><img src="file://%s/store-src/icon.svg" width="%s" height="%s" style="display:block">' "$PWD" "$n" "$n" > "$TMP/icon$n.html"
  shot "file://$TMP/icon$n.html" "$n" "$n" "extension/icons/icon$n.png"
done

echo "Store images:"
shot "file://$PWD/store-src/scene.html?v=shot1"   1280 800 store/screenshot-1.png
shot "file://$PWD/store-src/scene.html?v=shot2"   1280 800 store/screenshot-2.png
shot "file://$PWD/store-src/scene.html?v=shot3"   1280 800 store/screenshot-3.png
shot "file://$PWD/store-src/scene.html?v=shot4"   1280 800 store/screenshot-4.png
shot "file://$PWD/store-src/scene.html?v=tile"    440  280 store/promo-small-440x280.png
shot "file://$PWD/store-src/scene.html?v=marquee" 1400 560 store/promo-marquee-1400x560.png
