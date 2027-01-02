#!/bin/bash
# Pictures of pages on a booted simulator: shots.sh <device id> <out dir> <page>…
set -u
ID=$1; OUT=$2; shift 2
APP=com.mramadan.muslimshield
mkdir -p "$OUT"
for p in "$@"; do
  xcrun simctl terminate "$ID" $APP >/dev/null 2>&1
  xcrun simctl launch "$ID" $APP -shot "$p" >/dev/null || echo "no launch: $p"
  sleep "${WAIT:-4}"
  # These open or scroll to something after they are drawn.
  case $p in more*|settings-*|home-times*|quran-plain*|mushaf*|tasmee*|talib*|library-read*|clips*) sleep 6 ;; check-engine) sleep 120 ;; check-*) sleep 15 ;; esac
  # The first colour of a page is its opening screen, one plain colour: such a picture is small, and is taken again.
  for try in 1 2 3 4 5 6; do
    xcrun simctl io "$ID" screenshot --type=jpeg "$OUT/$p.jpg" >/dev/null 2>&1 || echo "no picture: $p"
    [ "$(stat -f %z "$OUT/$p.jpg" 2>/dev/null || echo 0)" -lt "${PLAIN:-108000}" ] || break
    sleep 3
  done
  # A page that closed the app is a fault, and its picture is the home screen's.
  xcrun simctl spawn "$ID" launchctl list | grep -q $APP || echo "CRASHED: $p" | tee -a "$OUT/crashed.txt"
done
