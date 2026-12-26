#!/usr/bin/env bash
# The adhan on a real Android (an emulator): after a swipe, a restart, a force stop, and three weeks unopened.
# Prints a line for each; the build never fails for it, the report is read.
P=com.mramadan.muslimshield
R=${GITHUB_STEP_SUMMARY:-/dev/stdout}
say() { echo "$1" | tee -a "$R"; }
up() { adb wait-for-device; until [ "$(adb shell getprop sys.boot_completed | tr -d '\r')" = 1 ]; do sleep 2; done; sleep 45; }
service() { adb shell dumpsys activity services $P | grep -c "AdhanService" || true; }
fg() { adb shell dumpsys activity services $P | grep -A25 "AdhanService" | grep -m1 -o "isForeground=[a-z]*" || echo none; }
alarms() { adb shell dumpsys alarm | grep -c "ADHAN_GUARD" || true; }
state() { say "| $1 | $(service) | $(fg) | $(alarms) | $(adb shell pidof $P | wc -w) |"; }
notes() { adb shell dumpsys notification --noredact | grep -oE "NotificationRecord\([^)]*pkg=$P[^)]*tag=[^ ]*" | grep -oE "tag=[^ ]*" | sort -u | tr '\n' ' '; }

# Why the service is, or is not, there.
why() {
  say ""; say '```'
  say "$(adb logcat -d -s AdhanGuard | tail -8)"
  say "exact alarms: $(adb shell appops get $P SCHEDULE_EXACT_ALARM | tr '\n' ' ') | $(adb shell dumpsys package $P | grep -E "(USE|SCHEDULE)_EXACT_ALARM|SYSTEM_EXEMPTED" | tr -s ' ' | tr '\n' ' ')"
  say "$(adb logcat -d | grep -iE "$P" | grep -iE "ForegroundService|FGS|background start|Killing|ANR in|FATAL|bg anr" | tail -6 | cut -c1-240)"
  say '```'
}

say "## Android $(adb shell getprop ro.build.version.release)"
adb install -r "$1" > /dev/null
adb shell pm grant $P android.permission.POST_NOTIFICATIONS 2> /dev/null || true
adb shell appops set $P SCHEDULE_EXACT_ALARM allow 2> /dev/null || true
adb root > /dev/null 2>&1 || true
adb wait-for-device
adb shell settings put global auto_time 0
adb logcat -c || true
say "| when | service | foreground | guard alarms | processes |"
say "|---|---|---|---|---|"
state "installed, not opened"
adb shell monkey -p $P -c android.intent.category.LAUNCHER 1 > /dev/null 2>&1
sleep 40
# Past the welcome pages: «تخطٍّ» in the top corner.
S=$(adb shell wm size | grep -oE "[0-9]+x[0-9]+" | tail -1); W=${S%x*}; H=${S#*x}
adb shell input tap $((W * 17 / 100)) $((H * 82 / 1000)); sleep 40
state "opened"
adb exec-out screencap -p > opened.png || true
adb shell input keyevent KEYCODE_HOME; sleep 2
TASK=$(adb shell am stack list 2> /dev/null | grep "$P" | grep -oE "taskId=[0-9]+" | head -1 | cut -d= -f2)
[ -n "$TASK" ] && adb shell am stack remove "$TASK" > /dev/null 2>&1
sleep 12
state "swiped from the recent apps"
adb shell "kill -9 \$(pidof $P)" 2> /dev/null; sleep 20
state "process killed"

# The next adhan, from the phone's own list.
FILE=/data/data/$P/shared_prefs/adhan_guard.xml
adb shell cat $FILE > guard.xml || true
python3 - <<'PY' > times.txt
import re, html, json, time
s = open('guard.xml', encoding='utf-8').read()
m = re.search(r'<string name="items">(.*?)</string>', s, re.S)
items = json.loads(html.unescape(m.group(1))) if m else []
now = time.time() * 1000
line = [x for x in items if x.get('line')]
near = next((x for x in line if x['kept'] and x['at'] > now + 600000), None)
far = next((x for x in line if not x['kept'] and x['at'] > now + 21 * 86400000), None)
print(len(line)); print(near['id'], near['at'] // 1000) if near else print('- 0'); print(far['id'], far['at'] // 1000) if far else print('- 0')
PY
say ""
say "adhans held: $(sed -n 1p times.txt)"
at() { # name line
  set -- "$1" $(sed -n "$2p" times.txt); [ "$3" = 0 ] && { say "- $1: none"; return; }
  adb shell "date -u @$(($3 - 25))" > /dev/null; adb shell am broadcast -a android.intent.action.TIME_SET > /dev/null 2>&1
  adb logcat -c || true; adb shell input keyevent KEYCODE_SLEEP; sleep 55
  adb exec-out screencap -p > "at-${2//:/-}.png" 2> /dev/null || true
  say "- $1: $2, on the screen: $(notes | grep -c "tag=$2 "), all: $(notes | wc -w), from the guard: $(adb logcat -d -s AdhanGuard | grep -c "given from the guard: $2")"
}
at "the next adhan" 2
at "an adhan three weeks later, never opened" 3
adb reboot; up; adb root > /dev/null 2>&1; adb wait-for-device
say ""
say "| when | service | foreground | guard alarms | processes |"
say "|---|---|---|---|---|"
state "restarted, not opened"
why
adb shell am force-stop $P; sleep 25
state "force stop"
say "| stopped | $(adb shell dumpsys package $P | grep -m1 -o "stopped=[a-z]*") | | | |"
adb reboot; up; adb root > /dev/null 2>&1; adb wait-for-device
state "force stop then restarted"
say "| stopped | $(adb shell dumpsys package $P | grep -m1 -o "stopped=[a-z]*") | | | |"
adb shell monkey -p $P -c android.intent.category.LAUNCHER 1 > /dev/null 2>&1; sleep 40
state "opened again"
why
adb logcat -d | grep -E "FATAL EXCEPTION|ForegroundService.*(NotAllowed|DidNot)|AdhanGuard" | tail -15 > crash.txt
[ -s crash.txt ] && { say ""; say '```'; say "$(cat crash.txt)"; say '```'; }
adb shell cat $FILE > after.xml 2> /dev/null; adb exec-out screencap -p > again.png || true
exit 0
