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

  it('the azkar vibration (start, every minute, and after an alert) goes through an alarm-clock alarm', () => {
    const nudge = source('AzkarNudge.kt');
    const setAlarm = nudge.slice(nudge.indexOf('private fun setAlarm('), nudge.indexOf('private fun showApp('));
    expect(setAlarm).toContain('alarms.setAlarmClock(AlarmManager.AlarmClockInfo(at,');
    // The only other path is the fallback when the phone refuses exact alarms.
    expect(setAlarm).toContain('!alarms.canScheduleExactAlarms()');
    // The reminder time, every minute and the restart after an alert use that one function.
    expect(nudge.match(/setAlarm\(context, /g)?.length).toBe(3);
  });

  it('inexact alarms appear only as the fallback when exact alarms are refused', () => {
    for (const f of files) {
      const s = source(f);
      const inexact = s.split('\n').filter((l) => /\.set(AndAllowWhileIdle)?\(AlarmManager\./.test(l))
        // The silent word of the next prayer, midway between two (27 Dec): minutes late do no harm.
        .filter((l) => !l.includes('middle.at, pi)')).length;
      const guards = (s.match(/!alarms\.canScheduleExactAlarms\(\)/g) ?? []).length;
      expect([f, inexact <= guards]).toEqual([f, true]);
    }
  });

  it('the alarm before a prayer leaves a quiet copy of its notification when its sound ends (15 Dec)', () => {
    const svc = source('AlarmSoundService.kt');
    // Not when the user tapped «إيقاف» or the app stopped it, and not for an adhan (it has its own notification).
    expect(svc).toContain('if (!stoppedByUser && leaveCopyAfter && shownTitle.isNotEmpty()) leaveCopy()');
    expect(svc).toContain('leaveCopyAfter = item.optString("open").isEmpty()');
    expect(svc.match(/stoppedByUser = true/g)?.length).toBe(2);
    // The copy can be swiped away and makes no sound.
    expect(svc).toContain('private fun leaveCopy() = note(this, shownTitle, shownBody, shownId)');
    const copy = svc.slice(svc.indexOf('private fun note('), svc.indexOf('private fun quiet('));
    expect(copy).toContain('.setAutoCancel(true)');
    expect(copy).not.toContain('setOngoing(true)');
    expect(copy).toContain('setSound(null, null)');
  });

  it('the iqama vibrates strongly instead of sounding where the phone is silent, vibrating or not to be disturbed (27 Dec)', () => {
    const svc = source('AlarmSoundService.kt');
    expect(svc).toContain('if (buzzInstead(context, item)) return');
    expect(svc).toContain('audio.ringerMode != AudioManager.RINGER_MODE_NORMAL || nm.currentInterruptionFilter > NotificationManager.INTERRUPTION_FILTER_ALL');
    expect(svc).toContain('Buzz.play(context, Buzz.ALERT)');
  });

  it('the next prayer is said once, midway between two, without a sound, and goes at the prayer (27 Dec)', () => {
    const guard = source('AdhanGuard.kt');
    expect(guard).toContain('Middle((a.optLong("at") + b.optLong("at")) / 2, b)');
    const note = guard.slice(guard.indexOf('private fun note('), guard.indexOf('private fun read('));
    // Written down before it is shown, and never shown again for the same two prayers.
    expect(note).toContain('prefs(context).getLong(KEY_NOTED, 0L) >= m.at) return');
    expect(note.indexOf('putLong(KEY_NOTED, m.at)')).toBeLessThan(note.indexOf('nm.notify('));
    expect(note).toContain('setSound(null, null)');
    expect(note).toContain('enableVibration(false)');
    expect(note).toContain('.setTimeoutAfter(until - now)');
    expect(note).not.toContain('setOngoing');
  });

  it('the service is off unless chosen, and its own notification is the quietest and written once (27 Dec)', () => {
    const svc = source('AdhanService.kt');
    expect(source('AdhanGuard.kt')).toContain('prefs(context).getBoolean(KEY_AWAKE, false)');
    expect(svc).toContain('NotificationManager.IMPORTANCE_MIN');
    expect(svc.match(/show\(\)/g)).toHaveLength(2);
    expect(svc).not.toContain('Chronometer');
  });

  it('any volume or headset button stops the alarm, and swiping its notification away does too (25 Dec)', () => {
    const svc = source('AlarmSoundService.kt');
    const press = source('PressToStop.kt');
    // The buttons: a remote media session takes them; one that reaches the phone's own volume is caught too.
    expect(press).toContain('setPlaybackToRemote(');
    expect(press).toMatch(/override fun onAdjustVolume\(direction: Int\) \{\s+if \(direction != 0\) pressAll\(\)/);
    expect(press).toContain('override fun onMediaButtonEvent(');
    expect(press).toContain('android.media.VOLUME_CHANGED_ACTION');
    // One press stops the alarm and the azkar taps that began at the same minute.
    expect(press).toContain('for (l in listening.toList()) l.onPress()');
    // A night mode turning the ringer down must not cut an alarm: only the taps listen to that.
    expect(press).toContain('if (anyVolume) addAction(AudioManager.RINGER_MODE_CHANGED_ACTION)');
    expect(svc).toContain('PressToStop(this, "AlarmSound", anyVolume = false) { stop(this) }');
    // A sound played from the settings leaves the volume buttons to the volume.
    expect(svc).toContain('if (shownId == PREVIEW) press.stop() else press.start()');
    // Swiping: the notification is not pinned while it sounds, and its removal stops the sound.
    const front = svc.slice(svc.indexOf('private fun startInForeground('), svc.indexOf('companion object'));
    expect(front).toContain('.setOngoing(false)');
    expect(front).toContain('.setDeleteIntent(stop)');
    // The other notification, from the schedule (an adhan, an azkar reminder): seen first, then gone.
    expect(svc).toContain('if (ownSeen && !shown)');
    // Whatever ended the sound, nothing goes on listening.
    const end = svc.slice(svc.indexOf('override fun onDestroy()'), svc.indexOf('/** A plain, silent notification'));
    expect(end).toContain('press.stop()');
    expect(end).toContain('handler.removeCallbacks(watchOwn)');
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
  it('a tap every second, each minute from its own alarm (17 Dec, design أ)', () => {
    const nudge = source('AzkarNudge.kt');
    expect(nudge).toContain('const val EVERY_MS = 60_000L');
    const on = nudge.slice(nudge.indexOf('fun onAlarm('), nudge.indexOf('fun resumeAfter('));
    // the next minute is armed before the taps play, so a cut costs one minute at most
    expect(on.indexOf('setAlarm(context, next')).toBeGreaterThan(-1);
    expect(on.indexOf('setAlarm(context, next')).toBeLessThan(on.indexOf('taps(context'));
    // that minute's taps only (plus a little overlap), never ten minutes in one waveform
    expect(on).toContain('minOf(until - now, EVERY_MS + 2_000L)');
    const taps = nudge.slice(nudge.indexOf('private fun taps('));
    expect(taps).toContain('1_000L - TAP_MS');
    expect(nudge).toContain('USAGE_ALARM');
    expect(nudge).not.toContain('SEGMENT_MS');
  });

  it('only the prayer and reminder alerts restart the taps, not the tasbih counts', () => {
    expect(source('Buzz.kt')).not.toContain('resumeAfter');
    const sched = source('PrayerVibrationScheduler.kt');
    expect(sched).toMatch(/AzkarNudge\.resumeAfter\(context, Buzz\.ALERT\.sum\(\) \+ \d+L\)/);
    const nudge = source('AzkarNudge.kt');
    const resume = nudge.slice(nudge.indexOf('fun resumeAfter('), nudge.indexOf('fun dismiss('));
    expect(resume).toContain('getLong(KEY_ACTIVE, 0L)');
    expect(resume).toContain('isDismissed(');
    expect(resume).toContain('setAlarm(context, now + delayMs');
  });

  it('the vibrating reminder stops when its notification is swiped away or a volume button is pressed (20 Dec)', () => {
    const nudge = source('AzkarNudge.kt');
    const svc = source('NudgeService.kt');
    const receiver = source('PrayerVibrationReceiver.kt');
    // Swipe: the reminder is posted again with a delete intent that stops the taps, its own passed on.
    const attach = nudge.slice(nudge.indexOf('fun attachSwipeStop('), nudge.indexOf('private fun dismissedList('));
    expect(attach).toContain('.setDeleteIntent(pi)');
    expect(attach).toContain('.setOnlyAlertOnce(true)');
    expect(attach).toContain('putExtra(EXTRA_CHAIN, it)');
    expect(receiver).toContain('AzkarNudge.ACTION_STOP_USER -> {');
    expect(receiver).toContain('AzkarNudge.stopByUser(context');
    // Volume: a remote media session and the volume and ringer broadcasts, while the taps run.
    expect(svc).toContain('PressToStop(this, "AzkarNudge", anyVolume = true) { userStop() }');
    expect(svc).toContain('press.start()');
    expect(svc).toContain('press.stop()');
    expect(nudge).toContain('NudgeService.start(context, until)');
    // Stopping by the user ends that session's taps without counting its azkar as read: no restore, only the stop.
    const byUser = nudge.slice(nudge.indexOf('fun stopByUser('), nudge.indexOf('fun setTexts('));
    expect(byUser).toContain('stop(context)');
    expect(byUser).not.toContain('restore(context)');
    // The service ends with the taps, whatever stopped them.
    const stop = nudge.slice(nudge.indexOf('private fun stop('), nudge.indexOf('private fun taps('));
    expect(stop).toContain('NudgeService.stop(context)');
  });
});
