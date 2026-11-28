#!/usr/bin/env bash
# Screenshots of the app's screens at many phone sizes, for layout review.
#   scripts/screens/shoot.sh [out-dir]      (default /tmp/screens)
# Needs headless Chrome. Installs the web renderer without touching package.json.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../.." && pwd)"
out="${1:-/tmp/screens}"
web="$(mktemp -d)"
cd "$root"
if [ ! -d node_modules/react-native-web ]; then
  v() { node -e "console.log(require('expo/bundledNativeModules.json')['$1'])"; }
  npm i --no-save "react-native-web@$(v react-native-web)" "react-dom@$(v react-dom)" "@expo/metro-runtime@$(v @expo/metro-runtime)" >/dev/null 2>&1
fi
cd "$here"
"$root/node_modules/.bin/expo" export --platform web --output-dir "$web" --no-minify >/dev/null
# Relative paths so the page opens from a file URL.
sed -i 's#"/_expo#"./_expo#g; s#src="/#src="./#g; s#href="/#href="./#g' "$web/index.html"
sed -i 's#"/assets/#"./assets/#g' "$web"/_expo/static/js/web/*.js
chrome="$(command -v google-chrome || command -v chromium || command -v chromium-browser)"
mkdir -p "$out"
# width x height (dp): small 4", compact, common 6.1-6.7", large; a 320 wide
# frame also stands in for a large system font on a 360 phone.
SIZES="320x568 360x640 360x780 393x852 412x915"
PAGES="${PAGES:-home azkar azkar-urgent azkar-done misbaha misbaha-list stats stats-missed qibla methods calendar settings counts methods-fr methods-de home-en azkar-light home-fr azkar-fr settings-fr misbaha-fr stats-fr calendar-fr home-de azkar-de settings-de misbaha-de stats-de calendar-de}"
# Headless Chrome will not make a window narrower than 500 px, so each screen
# runs in an iframe of the exact size (the app then sees the true width) and
# the shot is cropped to it.
for size in $SIZES; do
  w="${size%x*}"; h="${size#*x}"
  for p in $PAGES; do
    host="$web/host-$p-$size.html"
    printf '<!DOCTYPE html><html><body style="margin:0;background:#000"><iframe src="index.html#%s" style="border:0;display:block;width:%spx;height:%spx"></iframe></body></html>' "$p" "$w" "$h" > "$host"
    raw="$web/raw-$p-$size.png"
    timeout 60 "$chrome" --headless --no-sandbox --disable-gpu --hide-scrollbars --allow-file-access-from-files \
      --force-device-scale-factor=2 --window-size="$(( w > 500 ? w : 500 )),$h" --virtual-time-budget=9000 \
      --screenshot="$raw" "file://$host" >/dev/null 2>&1 || echo "failed: $p@$size"
    python3 -c "import sys;from PIL import Image;Image.open(sys.argv[1]).crop((0,0,int(sys.argv[3])*2,int(sys.argv[4])*2)).save(sys.argv[2])" "$raw" "$out/$p@$size.png" "$w" "$h"
  done
done
# Widgets: the native layout trees drawn as HTML (close to, not exactly, the launcher).
cd "$root"
WIDGET_LANGS="${WIDGET_LANGS:-ar en}" WIDGET_DUMP="$web/widget-trees.json" npx jest __tests__/tools/widgetTrees.dump.tsx --testMatch '**/*.dump.tsx' >/dev/null 2>&1
python3 "$here/render-widgets.py" "$web/widget-trees.json" "$web" >/dev/null
for f in "$web"/widgets@*.html; do
  n="$(basename "$f" .html)"
  timeout 60 "$chrome" --headless --no-sandbox --disable-gpu --hide-scrollbars --allow-file-access-from-files \
    --force-device-scale-factor=2 --window-size=412,900 --virtual-time-budget=3000 --screenshot="$out/$n.png" "file://$f" >/dev/null 2>&1 || echo "failed: $n"
done
echo "$out"
