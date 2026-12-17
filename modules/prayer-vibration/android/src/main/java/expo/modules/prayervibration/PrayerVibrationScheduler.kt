package expo.modules.prayervibration

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioManager
import android.os.Build

/**
 * The vibration at a prayer, at sunrise and at a reminder. Notification vibration was too easy to
 * miss: Android drops it when the ringer is muted, Samsung lets it be weak or switched off, and a
 * channel's vibration can never change once created (a sunrise «اهتزاز» once came with no
 * vibration at all, Mohamed 13 Dec). So the notifications come without vibration, and this keeps
 * its own alarms at those moments and always vibrates, strongly and with alarm usage (Buzz.ALERT).
 */
object PrayerVibrationScheduler {
  const val ACTION = "expo.modules.prayervibration.VIBRATE"
  private const val PREFS = "prayer_vibration"
  private const val KEY_TIMES = "times"
  private const val KEY_COUNT = "count"
  private const val REQUEST_BASE = 0x5a00
  private const val MAX = 128

  fun schedule(context: Context, times: List<Long>) {
    val now = System.currentTimeMillis()
    val future = times.filter { it > now }.sorted().take(MAX)
    cancelAll(context)
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
      .putString(KEY_TIMES, future.joinToString(","))
      .putInt(KEY_COUNT, future.size)
      .apply()
    val alarms = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    future.forEachIndexed { i, at ->
      val pi = pendingIntent(context, i, PendingIntent.FLAG_UPDATE_CURRENT) ?: return@forEachIndexed
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !alarms.canScheduleExactAlarms()) {
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
      } else {
        // Like the notifications themselves: an alarm-clock alarm is never put off by Doze or a battery saver.
        alarms.setAlarmClock(AlarmManager.AlarmClockInfo(at, pi), pi)
      }
    }
  }

  /** After a reboot or an update the system forgets alarms; re-arm the stored ones. */
  fun restore(context: Context) {
    val stored = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_TIMES, "") ?: ""
    schedule(context, stored.split(",").mapNotNull { it.toLongOrNull() })
  }

  fun isMuted(context: Context): Boolean {
    val audio = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
    return audio.ringerMode == AudioManager.RINGER_MODE_SILENT
  }

  fun vibrate(context: Context) {
    Buzz.play(context, Buzz.ALERT)
    // The alert replaces the azkar taps (one vibration at a time): they come back when it ends.
    AzkarNudge.resumeAfter(context, Buzz.ALERT.sum() + 400L)
  }

  private fun cancelAll(context: Context) {
    val alarms = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val count = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getInt(KEY_COUNT, MAX)
    for (i in 0 until maxOf(count, 0)) {
      pendingIntent(context, i, PendingIntent.FLAG_NO_CREATE)?.let {
        alarms.cancel(it)
        it.cancel()
      }
    }
  }

  private fun pendingIntent(context: Context, index: Int, flags: Int): PendingIntent? {
    val intent = Intent(context, PrayerVibrationReceiver::class.java).setAction(ACTION)
    return PendingIntent.getBroadcast(context, REQUEST_BASE + index, intent, flags or PendingIntent.FLAG_IMMUTABLE)
  }
}
