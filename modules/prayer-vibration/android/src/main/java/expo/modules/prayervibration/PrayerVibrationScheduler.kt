package expo.modules.prayervibration

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.AudioManager
import android.os.Build
import android.os.VibrationAttributes
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager

/**
 * Notification vibration is switched off by Android when the ringer is muted,
 * so prayer alerts would pass unnoticed. This keeps its own exact alarms at the
 * prayer times and, only when the ringer is muted, vibrates with alarm usage,
 * which the mute switch does not silence. With the ringer on or on vibrate, the
 * notification channel already vibrates, so nothing extra happens.
 */
object PrayerVibrationScheduler {
  const val ACTION = "expo.modules.prayervibration.VIBRATE"
  private const val PREFS = "prayer_vibration"
  private const val KEY_TIMES = "times"
  private const val KEY_COUNT = "count"
  private const val REQUEST_BASE = 0x5a00
  private const val MAX = 64

  /** Three firm pulses, like a gentle alarm. */
  private val PATTERN = longArrayOf(0, 600, 350, 600, 350, 900)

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
        alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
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

  fun vibrateIfMuted(context: Context) {
    if (!isMuted(context)) return
    val vibrator = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      (context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager).defaultVibrator
    } else {
      @Suppress("DEPRECATION")
      context.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
    }
    if (!vibrator.hasVibrator()) return
    when {
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU ->
        vibrator.vibrate(
          VibrationEffect.createWaveform(PATTERN, -1),
          VibrationAttributes.createForUsage(VibrationAttributes.USAGE_ALARM),
        )
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.O ->
        @Suppress("DEPRECATION")
        vibrator.vibrate(
          VibrationEffect.createWaveform(PATTERN, -1),
          AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build(),
        )
      else ->
        @Suppress("DEPRECATION")
        vibrator.vibrate(PATTERN, -1)
    }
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
