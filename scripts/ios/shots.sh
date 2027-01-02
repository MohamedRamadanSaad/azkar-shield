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
  xcrun simctl io "$ID" screenshot --type=jpeg "$OUT/$p.jpg" >/dev/null 2>&1 || echo "no picture: $p"
  # A page that closed the app is a fault, and its picture is the home screen's.
  xcrun simctl spawn "$ID" launchctl list | grep -q $APP || echo "CRASHED: $p" | tee -a "$OUT/crashed.txt"
done
