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
# «الصلاة القادمة» once, midway between two prayers, and an iqama (Mohamed, 27 Dec):
# its sound, and on a silent phone the strong vibration instead. The iqama is written into the phone's own list.
words() { adb shell dumpsys notification --noredact | python3 -c "
import re, sys
s = sys.stdin.read()
for r in re.split(r'(?=NotificationRecord\\()', s):
    if 'pkg=$P' in r[:200]:
        t = re.search(r'android.title=\\w+ \\((.*?)\\)\\n', r); x = re.search(r'android.text=\\w+ \\((.*?)\\)\\n', r); c = re.search(r'channel=(\\S+)', r)
        print('  -', (c[1] if c else ''), '|', t[1] if t else '', '|', x[1] if x else '')
" | sort -u; }
shade() { adb shell input keyevent KEYCODE_WAKEUP; adb shell wm dismiss-keyguard; adb shell cmd statusbar expand-notifications; sleep 4; adb exec-out screencap -p > "$1.png" 2> /dev/null || true; adb shell cmd statusbar collapse; }
clock() { adb shell "date -u @$1" > /dev/null; adb shell am broadcast -a android.intent.action.TIME_SET > /dev/null 2>&1; }
adb shell cat $FILE > guard2.xml
adb shell date +%s | tr -d '\r' > now.txt
python3 - <<'PY3' > middle.txt
import html, json, re
s = open('guard2.xml', encoding='utf-8').read()
now = int(open('now.txt').read() or 0) * 1000
p = [x['at'] for x in json.loads(html.unescape(re.search(r'<string name="prayers">(.*?)</string>', s, re.S).group(1)))]
a, b = next((a, b) for a, b in zip(p, p[1:]) if (a + b) / 2 > now + 600000)
print(int((a + b) / 2000)); print(b // 1000)
PY3
M=$(sed -n 1p middle.txt); B=$(sed -n 2p middle.txt)
clock $((M - 120)); sleep 8; say ""; say "before the middle:"; say "$(words)"
# The phone may put this alarm off a little: ten minutes of the clock, by hand.
clock $((M + 20)); sleep 25; say "at the middle:"; say "$(words)"; shade middle
adb shell cmd statusbar expand-notifications; sleep 3
X=$(adb shell uiautomator dump /dev/tty 2> /dev/null | grep -oE 'text="الصلاة القادمة[^>]*bounds="\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]"' | head -1 | grep -oE '\[[0-9]+,[0-9]+\]' | tail -1 | tr -d '[]')
Y=${X#*,}; [ -n "$Y" ] && adb shell input swipe $((W * 25 / 100)) $((Y - 5)) $((W * 98 / 100)) $((Y - 5)) 150; sleep 3
adb shell cmd statusbar collapse; say "swept away: $(words | grep -c next_prayer)"
clock $((M + 300)); sleep 15; say "five minutes later: $(words | grep -c next_prayer)"
adb shell date +%s | tr -d '\r' > now.txt
adb shell cat $FILE > guard2.xml
python3 - <<'PY2' > iqama.txt
import html, json, re
s = open('guard2.xml', encoding='utf-8').read()
get = lambda k: json.loads(html.unescape(re.search(r'<string name="%s">(.*?)</string>' % k, s, re.S).group(1)))
items, prayers = get('items'), get('prayers')
last = max([x['at'] for x in items if x['at'] <= int(open('now.txt').read() or 0) * 1000] or [0])
coming = [p for p in prayers if p['at'] > last + 3600000][:2]
for p in coming:
    p['iqama'] = p['at'] + 600000; p['iqamaClock'] = 'IQ'
    i = 'x%d:iqama' % p['at']
    items.append({'id': i, 'at': p['iqama'], 'kept': False, 'channel': '', 'title': 'iqama', 'body': 'qad qamat', 'link': '', 'buzz': False,
                  'sound': {'id': i, 'at': p['iqama'], 'kind': 'raw', 'source': 'iqama_makkah', 'seconds': 0, 'title': 'إقامة ' + p['name'], 'body': 'قد قامت الصلاة', 'quiet': 'buzz'}})
items.sort(key=lambda x: x['at'])
put = lambda k, v: re.sub(r'(<string name="%s">).*?(</string>)' % k, lambda m: m[1] + html.escape(json.dumps(v, ensure_ascii=False), quote=True) + m[2], s, flags=re.S)
s = put('items', items); s = put('prayers', prayers)
open('guard3.xml', 'w', encoding='utf-8').write(s)
for p in coming: print(p['at'] // 1000)
PY2
adb shell "kill -9 \$(pidof $P)" 2> /dev/null
adb push guard3.xml /data/local/tmp/g.xml > /dev/null; adb shell "cat /data/local/tmp/g.xml > $FILE"
iqama() { # name line silent
  A=$(sed -n "$2p" iqama.txt); [ -z "$A" ] && { say "- iqama $1: none"; return; }
  clock $((A + 30)); sleep 20
  say ""; say "after the adhan ($1):"; say "$(words)"; shade "after-adhan-$1"
  adb logcat -c || true
  clock $((A + 580)); sleep 24
  say "at the iqama ($1): sound service $(adb shell dumpsys activity services $P | grep -c "AlarmSoundService"), vibrations of the app $(adb shell dumpsys vibrator_manager 2> /dev/null | grep -c "$P"), given $(adb logcat -d -s AdhanGuard | grep -c "iqama")"
  say "$(words)"; shade "iqama-$1"; sleep 20
}
iqama loud 1
adb shell cmd notification set_dnd on; sleep 2
iqama silent 2
adb shell cmd notification set_dnd off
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
