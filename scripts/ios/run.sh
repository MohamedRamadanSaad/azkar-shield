#!/bin/bash
# One set of pictures (scripts/ios/shots.json) on a fresh simulator: the app as it opens for the first
# time, then the gallery's pages. Runs on the Mac of .github/workflows/ios.yml, from the repository.
set -eu
SET=$1
field() { node -e 'const s=JSON.parse(process.argv[1]); process.stdout.write(String(s[process.argv[2]] ?? ""))' "$SET" "$1"; }
DEVICE=$(field device); PAGES=$(field pages)
APP=com.mramadan.muslimshield
mkdir -p shots work
tar xzf js.tgz -C work
tar xzf native.tgz -C work
for kind in app gallery; do
  cp -R work/MuslimShield.app "work/$kind.app"
  cp -R "work/$kind/." "work/$kind.app/"
  # Its contents changed, so it is sealed again, with the same entitlements.
  codesign --force --sign - --preserve-metadata=entitlements "work/$kind.app"
done
xcrun simctl list runtimes | tail -5
xcrun simctl list devicetypes | grep iPhone | tail -30
# The gallery's day is Riyadh's.
sudo systemsetup -settimezone Asia/Riyadh >/dev/null 2>&1 || sudo ln -sf /var/db/timezone/zoneinfo/Asia/Riyadh /etc/localtime
# The newest system does not run on every phone: the set's other phone is taken then.
for d in "$DEVICE" "$(field other)" "iPhone 17"; do
  TYPE=$(xcrun simctl list devicetypes | grep -F "$d (com" | head -1 | sed -E 's/.*\((com\.apple[^)]*)\).*/\1/')
  [ -n "$d" ] && [ -n "$TYPE" ] && xcrun simctl create shots "$TYPE" > work/id 2>/dev/null && break
done
echo "$d"
ID=$(cat work/id)
xcrun simctl boot "$ID"
xcrun simctl bootstatus "$ID" -b >/dev/null
xcrun simctl status_bar "$ID" override --time 9:41 --batteryState charged --batteryLevel 100 || true
SIZE=$(field size); [ -z "$SIZE" ] || xcrun simctl ui "$ID" content_size "$SIZE"

xcrun simctl install "$ID" work/app.app
xcrun simctl launch --stdout="$PWD/shots/app.log" --stderr="$PWD/shots/app.log" "$ID" $APP
for s in 2 5 10; do sleep $s; xcrun simctl io "$ID" screenshot --type=jpeg "shots/app-$s.jpg"; done
xcrun simctl spawn "$ID" launchctl list | grep $APP || { echo "the app closed"; xcrun simctl spawn "$ID" log show --last 1m --predicate 'processImagePath CONTAINS "MuslimShield" OR eventMessage CONTAINS "muslimshield"' | tail -80; }
xcrun simctl uninstall "$ID" $APP
xcrun simctl install "$ID" work/gallery.app
scripts/ios/shots.sh "$ID" shots $PAGES
cp -R ~/Library/Logs/DiagnosticReports shots/reports 2>/dev/null || true
ls shots | head -50
[ ! -s shots/crashed.txt ] || { echo "Pages that closed the app:"; cat shots/crashed.txt; exit 1; }
