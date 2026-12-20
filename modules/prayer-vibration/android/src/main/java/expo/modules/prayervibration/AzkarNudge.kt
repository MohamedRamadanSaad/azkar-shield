package expo.modules.prayervibration

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.os.Build
import android.os.Bundle
import android.os.VibrationAttributes
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import org.json.JSONObject

/**
 * The vibrating azkar reminder: from the reminder time, a firm tap every second until the user
 * opens that session's azkar (the app calls dismiss) or the azkar time ends (sunrise / Maghrib).
 *
 * Every minute is its own alarm-clock alarm, which arms the next minute first and then plays that
 * minute's taps as one waveform. It used to be one waveform for ten minutes: on Mohamed's phone the
 * system cut it short and nothing came for the rest of the ten minutes (17 Dec). Now a cut costs
 * the rest of one minute at most (17 Dec, design أ: «كل ثانية هزة»). A prayer or reminder alert that
 * cuts the taps short starts them again once it ends (resumeAfter).
 * Alarm usage: background apps may only vibrate for alarms and calls.
 */
object AzkarNudge {
  const val ACTION_START = "expo.modules.prayervibration.NUDGE"
  const val ACTION_CONTINUE = "expo.modules.prayervibration.NUDGE_CONTINUE"
  const val EXTRA_UNTIL = "until"
  /** The user stopped the taps: the reminder swiped away, a volume button, «إيقاف الاهتزاز» (20 Dec). */
  const val ACTION_STOP_USER = "expo.modules.prayervibration.NUDGE_STOP_USER"
  /** The reminder's own delete intent (from the schedule), passed on after ours. */
  const val EXTRA_CHAIN = "chain"
  /** Marks a reminder notification that already stops the taps when swiped away. */
  private const val EXTRA_MARK = "azkar_nudge_swipe_stops"
  private const val KEY_TEXTS = "texts"
  private const val REQUEST_SWIPE_BASE = 0x5e40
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
  /** Each minute is armed on its own (Mohamed, 17 Dec). */
  const val EVERY_MS = 60_000L
  /** One tap a second, at full strength (13 Dec: every vibration strong). */
  const val TAP_MS = 80L
  const val TAP_AMPLITUDE = 255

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

  /** At the reminder time, and again every minute until the end. */
  fun onAlarm(context: Context, until: Long) {
    val now = System.currentTimeMillis()
    val prefs = prefs(context)
    if (until <= now || isDismissed(prefs, until)) return
    prefs.edit().putLong(KEY_ACTIVE, until).apply()
    val next = now + EVERY_MS
    if (next < until) {
      pendingIntent(context, REQUEST_CONTINUE, ACTION_CONTINUE, until, PendingIntent.FLAG_UPDATE_CURRENT)?.let { setAlarm(context, next, it) }
    }
    taps(context, minOf(until - now, EVERY_MS + 2_000L))
    // Kept alive while it taps, to hear a volume button and to make the reminder stop it when swiped.
    NudgeService.start(context, until)
  }

  /**
   * The user stopped the taps (Mohamed, 20 Dec: swiping the reminder away or a volume button stops
   * it, as an alarm does). That session's taps end and do not come back; its azkar are not counted
   * as read, and the app opens as usual afterwards.
   */
  fun stopByUser(context: Context, until: Long) {
    val prefs = prefs(context)
    val now = System.currentTimeMillis()
    val target = until.takeIf { it > 0L } ?: prefs.getLong(KEY_ACTIVE, 0L)
    if (target > 0L) {
      val list = (dismissedList(prefs).filter { it > now - 86_400_000L } + target).takeLast(8)
      prefs.edit().putString(KEY_DISMISSED, list.joinToString(",")).apply()
    }
    stop(context)
  }

  /** The words of the service's notification, in the app's language (set by the app). */
  fun setTexts(context: Context, json: String) {
    prefs(context).edit().putString(KEY_TEXTS, json).apply()
  }

  fun texts(context: Context): JSONObject = NudgeService.parse(prefs(context).getString(KEY_TEXTS, null))

  /**
   * The azkar reminder notification is posted by the schedule (expo-notifications, tagged with its
   * plan id: «…:azkar-m», «…:azkar-e», or «test-azkar»). It is posted again, unchanged and silent,
   * with a delete intent that stops the taps when it is swiped away; its own delete intent is passed on.
   */
  fun attachSwipeStop(context: Context, until: Long) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N) return
    val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    val shown = try {
      nm.activeNotifications
    } catch (_: Exception) {
      return
    }
    for (sbn in shown) {
      val tag = sbn.tag ?: continue
      if (!(tag.endsWith(":azkar-m") || tag.endsWith(":azkar-e") || tag == "test-azkar")) continue
      val n = sbn.notification
      if (n.extras?.getBoolean(EXTRA_MARK, false) == true) continue
      try {
        val stopIntent = Intent(context, PrayerVibrationReceiver::class.java).setAction(ACTION_STOP_USER).putExtra(EXTRA_UNTIL, until)
        n.deleteIntent?.let { stopIntent.putExtra(EXTRA_CHAIN, it) }
        val pi = PendingIntent.getBroadcast(context, REQUEST_SWIPE_BASE + (tag.hashCode() and 0x1f), stopIntent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val again = Notification.Builder.recoverBuilder(context, n)
          .setDeleteIntent(pi)
          .setOnlyAlertOnce(true)
          .addExtras(Bundle().apply { putBoolean(EXTRA_MARK, true) })
          .build()
        nm.notify(tag, sbn.id, again)
      } catch (e: Exception) {
        android.util.Log.w("AzkarNudge", "reminder not marked", e)
      }
    }
  }

  /**
   * A prayer or reminder alert (Buzz.ALERT) has just cut the taps short, since Android plays one
   * vibration at a time: they start again when it ends rather than at the next minute. Only the
   * alerts call this: the tasbih's counts used to re-arm it at every count.
   */
  fun resumeAfter(context: Context, delayMs: Long) {
    val now = System.currentTimeMillis()
    val prefs = prefs(context)
    val active = prefs.getLong(KEY_ACTIVE, 0L)
    if (active <= now + delayMs || isDismissed(prefs, active)) return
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

  /**
   * The end of the session whose taps are under way (epoch ms), or 0: none started, its time over,
   * or its azkar already opened. While it is non-zero the app opens on that session's azkar, from the
   * launcher, a widget, a notification or the recent apps (Mohamed, 20 Dec).
   */
  fun activeUntil(context: Context): Long {
    val prefs = prefs(context)
    val active = prefs.getLong(KEY_ACTIVE, 0L)
    return if (active > System.currentTimeMillis() && !isDismissed(prefs, active)) active else 0L
  }

  private fun dismissedList(prefs: android.content.SharedPreferences): List<Long> =
    (prefs.getString(KEY_DISMISSED, "") ?: "").split(",").mapNotNull { it.toLongOrNull() }

  private fun isDismissed(prefs: android.content.SharedPreferences, until: Long): Boolean =
    dismissedList(prefs).any { kotlin.math.abs(it - until) <= MATCH_MS }

  /**
   * The next minute is not armed, and the taps under way stop: a 1 ms, near-silent alarm vibration
   * replaces them even when the process that started them is gone, then is cancelled.
   */
  private fun stop(context: Context) {
    prefs(context).edit().putLong(KEY_ACTIVE, 0L).apply()
    NudgeService.stop(context)
    pendingIntent(context, REQUEST_CONTINUE, ACTION_CONTINUE, 0L, PendingIntent.FLAG_NO_CREATE)?.let {
      alarms(context).cancel(it)
      it.cancel()
    }
    val v = vibrator(context) ?: return
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      v.vibrate(VibrationEffect.createOneShot(1L, 1), VibrationAttributes.createForUsage(VibrationAttributes.USAGE_ALARM))
    } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      @Suppress("DEPRECATION")
      v.vibrate(VibrationEffect.createOneShot(1L, 1), AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build())
    }
    v.cancel()
  }

  /** A firm tap at the start of every second for `durationMs`. */
  private fun taps(context: Context, durationMs: Long) {
    val v = vibrator(context) ?: return
    val count = (durationMs / 1_000L).toInt().coerceAtLeast(1)
    val timings = LongArray(count * 2 + 1)
    val amplitudes = IntArray(count * 2 + 1)
    for (i in 0 until count) {
      timings[i * 2 + 1] = TAP_MS
      amplitudes[i * 2 + 1] = TAP_AMPLITUDE
      timings[i * 2 + 2] = 1_000L - TAP_MS
    }
    val effect = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      if (v.hasAmplitudeControl()) VibrationEffect.createWaveform(timings, amplitudes, -1) else VibrationEffect.createWaveform(timings, -1)
    } else null
    when {
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && effect != null ->
        v.vibrate(effect, VibrationAttributes.createForUsage(VibrationAttributes.USAGE_ALARM))
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && effect != null ->
        @Suppress("DEPRECATION")
        v.vibrate(effect, AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build())
      else ->
        @Suppress("DEPRECATION")
        v.vibrate(timings, -1)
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
