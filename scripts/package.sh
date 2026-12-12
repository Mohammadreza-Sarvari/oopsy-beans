#!/usr/bin/env bash
# Zips extension/ into dist/oopsy-beans-<version>.zip for upload to the Chrome Web Store.
set -euo pipefail
cd "$(dirname "$0")/.."
VERSION="$(node -p "require('./extension/manifest.json').version")"
mkdir -p dist
OUT="dist/oopsy-beans-$VERSION.zip"
rm -f "$OUT"
(cd extension && zip -qr -X "../$OUT" . -x '.*' -x '__MACOSX/*')
echo "Built $OUT"
unzip -l "$OUT"
