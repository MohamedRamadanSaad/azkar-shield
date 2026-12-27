#!/usr/bin/env bash
# A film of the adhan's sound service on a real Android, for Google Play's «foreground service» declaration:
# the adhan tried from its own page, then the adhan at the prayer's time with the app closed; each stopped from its notification.
P=com.mramadan.muslimshield
adb install -r "$1" > /dev/null
adb shell pm grant $P android.permission.POST_NOTIFICATIONS 2> /dev/null || true
adb shell pm grant $P android.permission.ACCESS_COARSE_LOCATION 2> /dev/null || true
adb shell appops set $P SCHEDULE_EXACT_ALARM allow 2> /dev/null || true
adb root > /dev/null 2>&1 || true; adb wait-for-device
adb shell settings put global auto_time 0
adb shell settings put global hide_error_dialogs 1
adb shell settings put system screen_off_timeout 1800000
adb shell settings put system show_touches 1
# A sharper picture than the emulator's own 320x640.
adb shell wm size 720x1440; adb shell wm density 320; sleep 3
see() { adb shell uiautomator dump /sdcard/u.xml > /dev/null 2>&1; adb shell cat /sdcard/u.xml > "ui-$1.xml"; }
# Taps the first thing whose id, text or description matches.
tap() { # name pattern
  for i in 1 2 3; do see "$1"
    XY=$(python3 - "ui-$1.xml" "$2" <<'PY'
import re, sys
s = open(sys.argv[1], encoding='utf-8', errors='ignore').read()
for n in re.findall(r'<node [^>]*>', s):
    a = dict(re.findall(r'([\w-]+)="([^"]*)"', n))
    if re.search(sys.argv[2], ' '.join('%s=%s' % (k, a.get(k, '')) for k in ('resource-id', 'text', 'content-desc'))):
        x0, y0, x1, y1 = map(int, re.findall(r'\d+', a['bounds']))
        if x1 > x0 and y1 > y0: print((x0 + x1) // 2, (y0 + y1) // 2); break
PY
)
    [ -n "$XY" ] && { echo "tap $1: $XY"; adb shell input tap $XY; return 0; }
    sleep 3
  done
  echo "tap $1: not found"; return 1
}
clip() { adb shell "screenrecord --bit-rate 8000000 --time-limit $2 /sdcard/$1.mp4" & CLIP=$!; sleep 2; }
adb shell monkey -p $P -c android.intent.category.LAUNCHER 1 > /dev/null 2>&1; sleep 45
S=$(adb shell wm size | grep -oE "[0-9]+x[0-9]+" | tail -1); W=${S%x*}; H=${S#*x}
# The app counts the seconds, so its page is never still enough for uiautomator to read: places, not names.
at() { adb shell input tap $((W * $1 / 1000)) $((H * $2 / 1000)); }
playing() { adb shell dumpsys audio | grep -c "state:started" || true; }
at 170 78; sleep 40
adb exec-out screencap -p > film-home.png
# The filled button nearest the bottom of the picture (x y), found by its colour: one dark colour across a third of the width.
button() { python3 - "$1" <<'PY'
import sys
from collections import Counter
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGB'); W, H = im.size; rows = []
for y in range(H - 1, H // 3, -2):
    c, n = Counter(im.getpixel((x, y)) for x in range(0, W, 4)).most_common(1)[0]
    ok = n * 4 > W * 0.33 and sum(c) < 330 and max(c) - min(c) > 25
    if ok and (not rows or rows[-1][1] == c): rows.append((y, c))
    elif len(rows) * 2 > H * 0.03: break
    else: rows = []
if len(rows) * 2 > H * 0.03:
    y = (rows[0][0] + rows[-1][0]) // 2; c = rows[0][1]
    xs = [x for x in range(W) if im.getpixel((x, rows[-1][0] - 0)) == c or im.getpixel((x, y)) == c]
    print((min(xs) + max(xs)) // 2, y)
PY
}
shot() { adb exec-out screencap -p > "film-$1.png"; }
sound() { echo "$1: playing $(playing) | $(adb shell dumpsys activity services $P | grep -oE "ServiceRecord\{[^}]*|isForeground=true[^,]*types=[0-9A-Fa-fx]*" | tr '\n' ' ')"; }
down() { for i in 1 2 3 4 5; do adb shell input swipe $((W / 2)) $((H * 80 / 100)) $((W / 2)) $((H * 25 / 100)) 450; sleep 1; done; sleep 1; }
pip3 install -q pillow > /dev/null 2>&1 || pip3 install -q --break-system-packages pillow > /dev/null 2>&1 || true
# 1. The recitation: chosen by the user, heard with the app left, paused from its notification.
at 606 938; sleep 25; shot quran0
clip quran 100
at 197 80; sleep 5; shot listen; down; shot listen-end
XY=$(button film-listen-end.png); echo "start button: $XY"; [ -n "$XY" ] && adb shell input tap $XY; sleep 14
shot reciting; sound "reciting"
adb shell input keyevent KEYCODE_HOME; sleep 5; sound "the app left"
adb shell cmd statusbar expand-notifications; sleep 7; shot recite-note; see recite; sound "the shade open"
tap pause 'content-desc=[^=]*(Pause|pause|إيقاف)|text=(Pause|إيقاف)'; sleep 5; shot recite-paused; sound "paused"
adb shell cmd statusbar collapse; sleep 1
wait $CLIP; adb pull /sdcard/quran.mp4 film-quran.mp4 > /dev/null
# 2. The alarm before a prayer, tried by the user, and stopped from its notification.
adb shell monkey -p $P -c android.intent.category.LAUNCHER 1 > /dev/null 2>&1; sleep 8
adb shell input keyevent KEYCODE_BACK; sleep 3; at 925 938; sleep 6; shot home2
clip alarm 90
at 500 620; sleep 6; shot sheet; at 105 860; sleep 6; shot alarm; down; shot alarm-end
XY=$(button film-alarm-end.png); echo "save button: $XY"; set -- $XY
[ -n "$1" ] && adb shell input tap $((W - $1)) $2; sleep 5; shot alarm-on; sound "alarm"
adb shell input keyevent KEYCODE_HOME; sleep 4; adb shell cmd statusbar expand-notifications; sleep 6; shot alarm-note; see alarm; sound "alarm, the app left"
tap stop 'text=(Stop|STOP|إيقاف)'; sleep 5; shot alarm-stopped; sound "alarm stopped"
adb shell cmd statusbar collapse; sleep 1
wait $CLIP; adb pull /sdcard/alarm.mp4 film-alarm.mp4 > /dev/null
exit 0
