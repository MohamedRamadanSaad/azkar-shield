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
tap skip 'resource-id=[^ ]*(skip|welcome-skip)|text=(Skip|تخطٍّ)' || adb shell input tap $((W * 83 / 100)) $((H * 82 / 1000))
sleep 40; see home; adb exec-out screencap -p > film-home.png
clip try 100
adb shell input swipe $((W / 2)) $((H * 75 / 100)) $((W / 2)) $((H * 45 / 100)) 700; sleep 3
tap bell 'resource-id=[^ ]*(prayer-)?(bell|alert|alarm)-(dhuhr|asr|maghrib|isha|fajr)'; sleep 5
adb exec-out screencap -p > film-sheet.png; see sheet
tap adhan 'resource-id=[^ ]*prayer-adhan-(tobar|mulla|qassas)'; sleep 3
tap test 'resource-id=[^ ]*prayer-adhan-test'; sleep 6
adb shell input keyevent KEYCODE_HOME; sleep 4
adb shell cmd statusbar expand-notifications; sleep 6
adb exec-out screencap -p > film-note.png; see note
adb shell dumpsys activity services $P > film-services.txt
tap stop 'text=(Stop|STOP|إيقاف)'; sleep 5
adb exec-out screencap -p > film-stopped.png
adb shell cmd statusbar collapse; sleep 2
wait $CLIP; adb pull /sdcard/try.mp4 film-try.mp4 > /dev/null
# The adhan at its time, the app closed.
adb shell cat /data/data/$P/shared_prefs/adhan_guard.xml > guard.xml || true
AT=$(python3 - <<'PY'
import re, html, json, time
s = open('guard.xml', encoding='utf-8').read(); m = re.search(r'<string name="items">(.*?)</string>', s, re.S)
items = json.loads(html.unescape(m.group(1))) if m else []
print(next((x['at'] // 1000 for x in items if x.get('line') and x['at'] > time.time() * 1000 + 900000), 0))
PY
)
echo "next adhan $AT"
adb shell "date -u @$((AT - 28))" > /dev/null; adb shell am broadcast -a android.intent.action.TIME_SET > /dev/null 2>&1; sleep 3
clip time 70; sleep 38
adb exec-out screencap -p > film-time.png; adb shell dumpsys activity services $P >> film-services.txt
adb shell cmd statusbar expand-notifications; sleep 6; see time; adb exec-out screencap -p > film-time-note.png
tap stop2 'text=(Stop|STOP|إيقاف)'; sleep 5; adb shell cmd statusbar collapse
wait $CLIP; adb pull /sdcard/time.mp4 film-time.mp4 > /dev/null
exit 0
