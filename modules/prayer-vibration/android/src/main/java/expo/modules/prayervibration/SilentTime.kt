package expo.modules.prayervibration

import android.app.AlarmManager
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioManager
import android.os.Build
import android.provider.Settings
import android.util.Log

/**
 * «صامت وقت الصلاة» (Mohamed, 25 Dec): the phone goes silent for the prayer and comes back exactly as it
 * was, ringing or vibrating. A phone that was silent already is left alone, and so is one whose owner
 * changed it himself meanwhile. Alarms ring all the same: only the ringer is touched.
 *
 * Windows are kept as «from-to» in epoch ms. What the phone was before is kept until it is given back,
 * so a restart, an update or a new plan in the middle of the prayer never leaves it silent.
 */
object SilentTime {
  const val ACTION_START = "expo.modules.prayervibration.SILENT_START"
  const val ACTION_END = "expo.modules.prayervibration.SILENT_END"
  const val EXTRA_UNTIL = "until"
  private const val TAG = "SilentTime"
  private const val PREFS = "silent_time"
  private const val KEY_WINDOWS = "windows"
  private const val KEY_COUNT = "count"
  private const val KEY_BEFORE = "before"
  private const val KEY_UNTIL = "until"
  private const val REQUEST_BASE = 0x6000
  private const val REQUEST_END = 0x5fff
  private const val MAX = 60

  /** Android asks the user before an app may silence the phone («عدم الإزعاج»). */
  fun allowed(context: Context): Boolean =
    (context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).isNotificationPolicyAccessGranted

  fun openSettings(context: Context) {
    context.startActivity(Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
  }

  /** The coming windows in place of the old ones; an empty list is the setting turned off, and gives the phone back now. */
  fun schedule(context: Context, windows: List<Pair<Long, Long>>) {
    val now = System.currentTimeMillis()
    val next = windows.filter { it.first > now && it.second > it.first }.sortedBy { it.first }.take(MAX)
    val old = prefs(context).getInt(KEY_COUNT, 0)
    for (i in 0 until old) start(context, i, 0L, PendingIntent.FLAG_NO_CREATE)?.let { alarms(context).cancel(it); it.cancel() }
    prefs(context).edit().putString(KEY_WINDOWS, next.joinToString(",") { "${it.first}-${it.second}" }).putInt(KEY_COUNT, next.size).apply()
    next.forEachIndexed { i, (from, to) -> start(context, i, to, PendingIntent.FLAG_UPDATE_CURRENT)?.let { arm(context, from, it) } }
    val until = prefs(context).getLong(KEY_UNTIL, 0L)
    if (until == 0L) return
    if (windows.isEmpty() || until <= now) giveBack(context) else armEnd(context, until)
  }

  /** After a restart or an update the system forgets alarms. */
  fun restore(context: Context) {
    val stored = (prefs(context).getString(KEY_WINDOWS, "") ?: "").split(",").mapNotNull { w ->
      val at = w.split("-").mapNotNull { it.toLongOrNull() }
      if (at.size == 2) at[0] to at[1] else null
    }
    val until = prefs(context).getLong(KEY_UNTIL, 0L)
    if (stored.isNotEmpty()) schedule(context, stored)
    else if (until > System.currentTimeMillis()) armEnd(context, until)
    else if (until > 0L) giveBack(context)
  }

  fun onStart(context: Context, until: Long) {
    // Held back until the prayer was over: nothing to silence any more.
    if (until <= System.currentTimeMillis() || !allowed(context)) return
    val audio = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
    if (prefs(context).getLong(KEY_UNTIL, 0L) == 0L) {
      val before = audio.ringerMode
      if (before == AudioManager.RINGER_MODE_SILENT) return
      // Written before the phone is touched: whatever happens next, it can be given back.
      prefs(context).edit().putInt(KEY_BEFORE, before).putLong(KEY_UNTIL, until).commit()
      try {
        audio.ringerMode = AudioManager.RINGER_MODE_SILENT
      } catch (e: SecurityException) {
        Log.w(TAG, "not allowed", e)
        forget(context)
        return
      }
    } else {
      prefs(context).edit().putLong(KEY_UNTIL, until).commit()
    }
    armEnd(context, until)
  }

  fun giveBack(context: Context) {
    val before = prefs(context).getInt(KEY_BEFORE, -1)
    forget(context)
    if (before < 0) return
    val audio = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
    // Not silent any more: its owner changed it himself, and his word stands.
    if (audio.ringerMode != AudioManager.RINGER_MODE_SILENT) return
    try {
      audio.ringerMode = before
    } catch (e: SecurityException) {
      Log.w(TAG, "not given back", e)
    }
  }

  private fun forget(context: Context) {
    prefs(context).edit().remove(KEY_BEFORE).remove(KEY_UNTIL).commit()
    end(context, PendingIntent.FLAG_NO_CREATE)?.let { alarms(context).cancel(it); it.cancel() }
  }

  private fun armEnd(context: Context, until: Long) {
    end(context, PendingIntent.FLAG_UPDATE_CURRENT)?.let { arm(context, until, it) }
  }

  private fun arm(context: Context, at: Long, pi: PendingIntent) {
    val alarms = alarms(context)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !alarms.canScheduleExactAlarms()) {
      alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
    } else {
      // Like the adhan itself: never put off by Doze, so the phone is not left silent after the prayer.
      alarms.setAlarmClock(AlarmManager.AlarmClockInfo(at, pi), pi)
    }
  }

  private fun start(context: Context, index: Int, until: Long, flags: Int): PendingIntent? =
    PendingIntent.getBroadcast(
      context, REQUEST_BASE + index,
      Intent(context, PrayerVibrationReceiver::class.java).setAction(ACTION_START).putExtra(EXTRA_UNTIL, until),
      flags or PendingIntent.FLAG_IMMUTABLE,
    )

  private fun end(context: Context, flags: Int): PendingIntent? =
    PendingIntent.getBroadcast(context, REQUEST_END, Intent(context, PrayerVibrationReceiver::class.java).setAction(ACTION_END), flags or PendingIntent.FLAG_IMMUTABLE)

  private fun alarms(context: Context) = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager

  private fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
}
