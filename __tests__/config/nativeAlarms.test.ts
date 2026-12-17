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

  it('the azkar vibration (start and its burst every minute) goes through an alarm-clock alarm', () => {
    const nudge = source('AzkarNudge.kt');
    const setAlarm = nudge.slice(nudge.indexOf('private fun setAlarm('), nudge.indexOf('private fun showApp('));
    expect(setAlarm).toContain('alarms.setAlarmClock(AlarmManager.AlarmClockInfo(at,');
    // The only other path is the fallback when the phone refuses exact alarms.
    expect(setAlarm).toContain('!alarms.canScheduleExactAlarms()');
    // The reminder time and the burst every minute use that one function.
    expect(nudge.match(/setAlarm\(context, /g)?.length).toBe(2);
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

describe('the azkar vibration until opened (Mohamed, 16 and 17 Dec)', () => {
  // Case: an alarm 20 minutes before Maghrib and the evening taps at the same minute. Android plays
  // one vibration at a time, so the alarm's vibration ended the taps and they never came back.
  it('a short strong burst every minute, each from its own alarm (17 Dec: the long waveform was cut short)', () => {
    const nudge = source('AzkarNudge.kt');
    expect(nudge).toContain('const val EVERY_MS = 60_000L');
    const on = nudge.slice(nudge.indexOf('fun onAlarm('), nudge.indexOf('fun dismiss('));
    // the next minute is armed before the burst plays, so a burst the system drops costs one minute only
    expect(on.indexOf('setAlarm(context, next')).toBeGreaterThan(-1);
    expect(on.indexOf('setAlarm(context, next')).toBeLessThan(on.indexOf('burst(context)'));
    // about two seconds of firm pulses, with alarm usage
    const burst = nudge.match(/val BURST = longArrayOf\(([^)]*)\)/)![1].split(',').map((x) => Number(x.trim()));
    expect(burst.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(2500);
    expect(nudge).toContain('USAGE_ALARM');
    // no long waveform any more, and the app's other vibrations no longer re-arm it
    expect(nudge).not.toContain('SEGMENT_MS');
    expect(source('Buzz.kt')).not.toContain('resumeAfter');
  });
});
