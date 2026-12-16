package expo.modules.prayervibration

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.os.Build
import android.os.VibrationAttributes
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager

/**
 * The vibrating azkar reminder: from the reminder time, a light tap every
 * second until the user opens that session's azkar (the app calls dismiss) or
 * the azkar time ends (sunrise / Maghrib).
 *
 * The taps are one long, non-repeating waveform up to the end of the azkar
 * time, so they go on after this receiver returns. A follow-up alarm every few
 * minutes starts the rest again, in case the system cut a long waveform short.
 * Alarm usage: background apps may only vibrate for alarms and calls.
 * Stopping plays a 1 ms, near-silent alarm vibration, which replaces the taps
 * even when the app process that started them is gone, then cancels it.
 */
object AzkarNudge {
  const val ACTION_START = "expo.modules.prayervibration.NUDGE"
  const val ACTION_CONTINUE = "expo.modules.prayervibration.NUDGE_CONTINUE"
  const val EXTRA_UNTIL = "until"
  private const val PREFS = "azkar_nudge"
  private const val KEY_ITEMS = "items"
  private const val KEY_COUNT = "count"
  /** The ends of the sessions whose azkar were opened (one session each, not a cutoff). */
  private const val KEY_DISMISSED = "dismissed_list"
  /** A session end is matched within this much (the same sunrise or Maghrib, worked out twice). */
  private const val MATCH_MS = 5 * 60_000L
  private const val KEY_ACTIVE = "active_until"
  private const val REQUEST_BASE = 0x5b00
  private const val REQUEST_CONTINUE = 0x5bff
  private const val REQUEST_SHOW = 0x5bfe
  private const val MAX = 32
  /** How often the rest of the taps is started again. */
  private const val SEGMENT_MS = 10 * 60_000L
  /** One light tap per second. */
  private const val TAP_MS = 80L
  /** Full strength (Mohamed, 13 Dec: every vibration strong). */
  private const val TAP_AMPLITUDE = 255

  fun schedule(context: Context, items: List<Pair<Long, Long>>) {
    val now = System.currentTimeMillis()
    val prefs = prefs(context)
    val keep = items
      .filter { (at, until) -> until > at && until > now && !isDismissed(prefs, until) }
      .sortedBy { it.first }
      .take(MAX)
    cancelAlarms(context)
    prefs.edit()
      .putString(KEY_ITEMS, keep.joinToString(",") { "${it.first}:${it.second}" })
      .putInt(KEY_COUNT, keep.size)
      .apply()
    // Switched off, or that reminder is gone: stop the taps now.
    val active = prefs.getLong(KEY_ACTIVE, 0L)
    if (active > now && keep.none { it.second == active }) stop(context)
    keep.forEachIndexed { i, (at, until) ->
      val pi = pendingIntent(context, REQUEST_BASE + i, ACTION_START, until, PendingIntent.FLAG_UPDATE_CURRENT) ?: return@forEachIndexed
      // A reminder already under way (the app was reopened elsewhere) carries on.
      setAlarm(context, maxOf(at, now + 1_000L), pi)
    }
  }

  fun restore(context: Context) {
    val stored = prefs(context).getString(KEY_ITEMS, "") ?: ""
    schedule(
      context,
      stored.split(",").mapNotNull { item ->
        val parts = item.split(":")
        val at = parts.getOrNull(0)?.toLongOrNull()
        val until = parts.getOrNull(1)?.toLongOrNull()
        if (at != null && until != null) at to until else null
      },
    )
  }

  /** At the reminder time, and again every few minutes until the end. */
  fun onAlarm(context: Context, until: Long) {
    val now = System.currentTimeMillis()
    val prefs = prefs(context)
    if (until <= now || isDismissed(prefs, until)) return
    tap(context, until - now)
    prefs.edit().putLong(KEY_ACTIVE, until).apply()
    val next = now + SEGMENT_MS
    if (next < until) {
      pendingIntent(context, REQUEST_CONTINUE, ACTION_CONTINUE, until, PendingIntent.FLAG_UPDATE_CURRENT)?.let { setAlarm(context, next, it) }
    }
  }

  /**
   * Another vibration of the app (the alarm before a prayer, a prayer, a reminder) has just cut the
   * taps short: Android plays only one vibration at a time, and the taps were one long waveform, so
   * they stayed silent until the next restart ten minutes later (Mohamed, 16 Dec: the alarm 20
   * minutes before Maghrib and the taps began together, and the taps never came). They start again
   * once it ends, by an alarm-clock alarm, so they come back even if this process is gone by then.
   */
  fun resumeAfter(context: Context, delayMs: Long) {
    val now = System.currentTimeMillis()
    val active = prefs(context).getLong(KEY_ACTIVE, 0L)
    if (active <= now + delayMs || isDismissed(prefs(context), active)) return
    pendingIntent(context, REQUEST_CONTINUE, ACTION_CONTINUE, active, PendingIntent.FLAG_UPDATE_CURRENT)?.let { setAlarm(context, now + delayMs, it) }
  }

  /**
   * The azkar of the session ending at `until` were opened: that session's reminder stops and does
   * not start again. Only that one: opening the evening list in the morning used to silence the
   * morning reminder too, because this was a single cutoff time (15 Dec).
   */
  fun dismiss(context: Context, until: Long) {
    val prefs = prefs(context)
    val now = System.currentTimeMillis()
    val list = (dismissedList(prefs).filter { it > now - 86_400_000L } + until).takeLast(8)
    prefs.edit().putString(KEY_DISMISSED, list.joinToString(",")).apply()
    val active = prefs.getLong(KEY_ACTIVE, 0L)
    if (active > now && kotlin.math.abs(active - until) <= MATCH_MS) stop(context)
    restore(context)
  }

  private fun dismissedList(prefs: android.content.SharedPreferences): List<Long> =
    (prefs.getString(KEY_DISMISSED, "") ?: "").split(",").mapNotNull { it.toLongOrNull() }

  private fun isDismissed(prefs: android.content.SharedPreferences, until: Long): Boolean =
    dismissedList(prefs).any { kotlin.math.abs(it - until) <= MATCH_MS }

  private fun stop(context: Context) {
    prefs(context).edit().putLong(KEY_ACTIVE, 0L).apply()
    pendingIntent(context, REQUEST_CONTINUE, ACTION_CONTINUE, 0L, PendingIntent.FLAG_NO_CREATE)?.let {
      alarms(context).cancel(it)
      it.cancel()
    }
    val v = vibrator(context) ?: return
    val blip = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) VibrationEffect.createOneShot(1L, 1) else null
    play(v, blip, longArrayOf(0, 1))
    v.cancel()
  }

  private fun tap(context: Context, durationMs: Long) {
    val v = vibrator(context) ?: return
    val taps = (minOf(durationMs, SEGMENT_MS + 60_000L) / 1_000L).toInt().coerceAtLeast(1)
    val timings = LongArray(taps * 2 + 1)
    val amplitudes = IntArray(taps * 2 + 1)
    for (i in 0 until taps) {
      timings[i * 2 + 1] = TAP_MS
      amplitudes[i * 2 + 1] = TAP_AMPLITUDE
      timings[i * 2 + 2] = 1_000L - TAP_MS
    }
    val effect = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      if (v.hasAmplitudeControl()) VibrationEffect.createWaveform(timings, amplitudes, -1) else VibrationEffect.createWaveform(timings, -1)
    } else null
    play(v, effect, timings)
  }

  private fun play(v: Vibrator, effect: VibrationEffect?, legacy: LongArray) {
    when {
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && effect != null ->
        v.vibrate(effect, VibrationAttributes.createForUsage(VibrationAttributes.USAGE_ALARM))
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && effect != null ->
        @Suppress("DEPRECATION")
        v.vibrate(effect, AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build())
      else ->
        @Suppress("DEPRECATION")
        v.vibrate(legacy, -1)
    }
  }

  private fun vibrator(context: Context): Vibrator? {
    val v = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      (context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager).defaultVibrator
    } else {
      @Suppress("DEPRECATION")
      context.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
    }
    return v.takeIf { it.hasVibrator() }
  }

  /**
   * An alarm-clock alarm, like the prayers and the reminder notification itself. It used to be
   * setExactAndAllowWhileIdle, which Doze and the makers' battery savers may hold back while the
   * screen is off: the reminder before Maghrib only began to vibrate once Mohamed opened the app
   * (15 Dec), because opening it re-armed the reminder for the next second.
   */
  private fun setAlarm(context: Context, at: Long, pi: PendingIntent) {
    val alarms = alarms(context)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !alarms.canScheduleExactAlarms()) {
      alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
    } else {
      alarms.setAlarmClock(AlarmManager.AlarmClockInfo(at, showApp(context)), pi)
    }
  }

  /** What tapping the alarm icon in the status bar opens: the app. */
  private fun showApp(context: Context): PendingIntent? {
    val launch = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: return null
    return PendingIntent.getActivity(context, REQUEST_SHOW, launch, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  }

  private fun cancelAlarms(context: Context) {
    val count = prefs(context).getInt(KEY_COUNT, MAX)
    for (i in 0 until maxOf(count, 0)) {
      pendingIntent(context, REQUEST_BASE + i, ACTION_START, 0L, PendingIntent.FLAG_NO_CREATE)?.let {
        alarms(context).cancel(it)
        it.cancel()
      }
    }
  }

  private fun pendingIntent(context: Context, request: Int, action: String, until: Long, flags: Int): PendingIntent? {
    val intent = Intent(context, PrayerVibrationReceiver::class.java).setAction(action).putExtra(EXTRA_UNTIL, until)
    return PendingIntent.getBroadcast(context, request, intent, flags or PendingIntent.FLAG_IMMUTABLE)
  }

  private fun alarms(context: Context) = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager

  private fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
}
