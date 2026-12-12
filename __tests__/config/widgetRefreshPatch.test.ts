import { readFileSync } from 'fs';
import { join } from 'path';

// The widget's countdown is a native Chronometer that keeps counting below zero until the widget is
// redrawn. The redraw at the prayer time must be exact, or the widget shows «الفجر -00:18».
const patch = readFileSync(join(__dirname, '../../patches/react-native-android-widget+0.26.0.patch'), 'utf8');
const added = patch.split('\n').filter((l) => l.startsWith('+')).join('\n');

describe('widget refresh patch', () => {
  it('schedules the redraw at the countdown target exactly when allowed', () => {
    expect(added).toContain('alarmManager.canScheduleExactAlarms()');
    expect(added).toContain('alarmManager.setExact(AlarmManager.RTC, atMillis, pendingIntent)');
  });

  it('keeps a non-waking fallback when exact alarms are not allowed', () => {
    expect(added).toContain('alarmManager.setWindow(AlarmManager.RTC, atMillis, 60_000L, pendingIntent)');
    expect(added).not.toContain('RTC_WAKEUP');
  });
});
