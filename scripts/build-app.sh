#!/usr/bin/env bash
set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/common.sh"

"$ROOT/scripts/build-backend.sh"
"$ROOT/scripts/build-frontend.sh"
cd "$ROOT/desktop"
bunx tsc --noEmit -p tsconfig.json
bun run build >/dev/null

ELECTRON_APP="$ROOT/desktop/node_modules/electron/dist/Electron.app"
if [ ! -d "$ELECTRON_APP" ]; then
  echo "electron is not installed, run scripts/setup.sh" >&2
  exit 1
fi
rm -rf "$APP_BUNDLE"
mkdir -p "$(dirname "$APP_BUNDLE")"
cp -R "$ELECTRON_APP" "$APP_BUNDLE"
RES="$APP_BUNDLE/Contents/Resources"
PLIST="$APP_BUNDLE/Contents/Info.plist"
rm -f "$RES/default_app.asar"
mkdir -p "$RES/app/dist"
cp "$ROOT/desktop/dist/main.js" "$ROOT/desktop/dist/preload.cjs" "$RES/app/dist/"
printf '{"name":"ports-manager","productName":"Ports Manager","version":"1.0.0","type":"module","main":"dist/main.js"}\n' > "$RES/app/package.json"
cp "$ROOT/backend/dist/ports-manager-api" "$RES/"
rm -rf "$RES/ui"
cp -R "$ROOT/ui/dist" "$RES/ui"
cp "$ROOT/desktop/boot.html" "$ROOT/assets/logo.svg" "$ROOT/assets/trayTemplate.png" "$ROOT/assets/trayTemplate@2x.png" "$RES/"
cp "$ROOT/assets/icon.icns" "$RES/electron.icns"
plutil -replace CFBundleName -string "$APP_NAME" "$PLIST"
plutil -replace CFBundleDisplayName -string "$APP_NAME" "$PLIST"
plutil -replace CFBundleIdentifier -string "io.portsmanager.app" "$PLIST"
plutil -replace CFBundleShortVersionString -string "1.0.0" "$PLIST"
plutil -replace CFBundleVersion -string "1.0.0" "$PLIST"
plutil -replace LSUIElement -bool true "$PLIST"
codesign --force --deep --sign - "$APP_BUNDLE" >/dev/null 2>&1
echo "built $APP_BUNDLE"
