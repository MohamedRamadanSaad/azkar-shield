/**
 * Every timed alarm in the native module must be an alarm-clock alarm (setAlarmClock): the only
 * kind Doze and the makers' battery savers never hold back. The azkar vibration once used
 * setExactAndAllowWhileIdle, and the reminder before Maghrib only began to vibrate when Mohamed
 * opened the app (15 Dec). The inexact fallback is allowed only where exact alarms are refused.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = join(__dirname, '../../modules/prayer-vibration/android/src/main/java/expo/modules/prayervibration');
const files = readdirSync(dir).filter((f) => f.endsWith('.kt'));
const source = (f: string) => readFileSync(join(dir, f), 'utf8');

describe('native alarms', () => {
  it('never schedules with setExact / setExactAndAllowWhileIdle, which Doze may defer', () => {
    for (const f of files) {
      expect([f, /\.setExact(AndAllowWhileIdle)?\(/.test(source(f))]).toEqual([f, false]);
    }
  });

  it('the azkar vibration (start and its 10-minute restarts) goes through an alarm-clock alarm', () => {
    const nudge = source('AzkarNudge.kt');
    const setAlarm = nudge.slice(nudge.indexOf('private fun setAlarm('), nudge.indexOf('private fun showApp('));
    expect(setAlarm).toContain('alarms.setAlarmClock(AlarmManager.AlarmClockInfo(at,');
    // The only other path is the fallback when the phone refuses exact alarms.
    expect(setAlarm).toContain('!alarms.canScheduleExactAlarms()');
    // The reminder time, the restarts and the restart after another vibration use that one function.
    expect(nudge.match(/setAlarm\(context, /g)?.length).toBe(3);
  });

  it('inexact alarms appear only as the fallback when exact alarms are refused', () => {
    for (const f of files) {
      const s = source(f);
      const inexact = s.split('\n').filter((l) => /\.set(AndAllowWhileIdle)?\(AlarmManager\./.test(l)).length;
      const guards = (s.match(/!alarms\.canScheduleExactAlarms\(\)/g) ?? []).length;
      expect([f, inexact <= guards]).toEqual([f, true]);
    }
  });

  it('the alarm before a prayer leaves a quiet copy of its notification when its sound ends (15 Dec)', () => {
    const svc = source('AlarmSoundService.kt');
    // Not when the user tapped «إيقاف» or the app stopped it, and not for an adhan (it has its own notification).
    expect(svc).toContain('if (!stoppedByUser && leaveCopyAfter && shownTitle.isNotEmpty()) leaveCopy()');
    expect(svc).toContain('leaveCopyAfter = item.optString("open") != "adhan"');
    expect(svc.match(/stoppedByUser = true/g)?.length).toBe(2);
    // The copy can be swiped away and makes no sound.
    const copy = svc.slice(svc.indexOf('private fun leaveCopy('), svc.indexOf('private fun release('));
    expect(copy).toContain('.setAutoCancel(true)');
    expect(copy).not.toContain('setOngoing(true)');
    expect(copy).toContain('setSound(null, null)');
  });

  it('the adhan screen adds no second adhan notification while the phone is in use (15 Dec)', () => {
    const a = source('AdhanScreen.kt');
    const onAlarm = a.slice(a.indexOf('fun onAlarm('), a.indexOf('private fun appInFront('));
    // In the app: straight up, no notification. In use elsewhere: none (the adhan's own shows).
    expect(onAlarm.indexOf('if (appInFront())')).toBeGreaterThan(-1);
    expect(onAlarm.indexOf('if (inUse(context)) return')).toBeGreaterThan(onAlarm.indexOf('if (appInFront())'));
    expect(onAlarm.indexOf('if (inUse(context)) return')).toBeLessThan(onAlarm.indexOf('manager.notify('));
    expect(a).toContain('power.isInteractive && !keyguard.isKeyguardLocked');
  });
});

describe('the azkar taps and the app\'s other vibrations (Mohamed, 16 Dec)', () => {
  // Case: an alarm 20 minutes before Maghrib and the evening taps at the same minute. Android plays
  // one vibration at a time, so the alarm's vibration ended the taps and they never came back.
  it('starts the taps again after any other vibration of the app', () => {
    const buzz = source('Buzz.kt');
    const play = buzz.slice(buzz.indexOf('fun play(context: Context, timings: LongArray'));
    expect(play).toMatch(/AzkarNudge\.resumeAfter\(context, timings\.sum\(\) \+ \d+L\)/);
    const nudge = source('AzkarNudge.kt');
    const resume = nudge.slice(nudge.indexOf('fun resumeAfter('), nudge.indexOf('fun dismiss('));
    // only while a reminder is under way and not opened, and by an alarm-clock alarm (setAlarm)
    expect(resume).toContain('getLong(KEY_ACTIVE, 0L)');
    expect(resume).toContain('isDismissed(');
    expect(resume).toContain('setAlarm(context, now + delayMs');
  });
});
