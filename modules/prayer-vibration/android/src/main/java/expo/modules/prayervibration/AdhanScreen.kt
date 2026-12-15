package expo.modules.prayervibration

import android.app.Activity
import android.app.ActivityManager
import android.app.KeyguardManager
import android.app.Notification
import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import org.json.JSONArray
import org.json.JSONObject

/**
 * «إظهار شاشة الأذان» (Mohamed, 13 Dec): at each adhan the app's adhan screen comes up by itself,
 * over the lock screen too. Android lets an app do that only through a full-screen-intent
 * notification, so at each adhan time an alarm posts one, silent (the adhan's own notification
 * carries the sound), which opens muslimshield://adhan/<prayer>. The app then shows the screen
 * and lets it show over the lock screen (showOverLock) until it is closed.
 *
 * From Android 14 the user grants «full-screen notifications» per app; without it the
 * notification still shows, as a heads-up, and tapping it opens the screen.
 */
object AdhanScreen {
  const val ACTION = "expo.modules.prayervibration.ADHAN_SCREEN"
  const val EXTRA_ITEM = "item"
  private const val CHANNEL = "adhan_screen"
  private const val NOTIFICATION_ID = 0x5d7f
  private const val PREFS = "adhan_screen"
  private const val KEY_ITEMS = "items"
  private const val KEY_COUNT = "count"
  private const val REQUEST_BASE = 0x5d00
  private const val MAX = 64
  /** How long the screen's notification stays: about the length of an adhan. */
  private const val TIMEOUT_MS = 5 * 60_000L

  /** `json`: [{at, prayer, title, body}] for each adhan. An empty list clears every alarm (the setting is off). */
  fun schedule(context: Context, json: String) {
    val now = System.currentTimeMillis()
    val all = try { JSONArray(json) } catch (_: Exception) { JSONArray() }
    val future = (0 until all.length()).map { all.getJSONObject(it) }
      .filter { it.optLong("at") > now && it.optString("prayer").isNotEmpty() }
      .sortedBy { it.optLong("at") }
      .take(MAX)
    cancelAll(context)
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
      .putString(KEY_ITEMS, JSONArray(future).toString())
      .putInt(KEY_COUNT, future.size)
      .apply()
    val alarms = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    future.forEachIndexed { i, item ->
      val at = item.getLong("at")
      val pi = pendingIntent(context, i, item.toString(), PendingIntent.FLAG_UPDATE_CURRENT) ?: return@forEachIndexed
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !alarms.canScheduleExactAlarms()) {
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
      } else {
        alarms.setAlarmClock(AlarmManager.AlarmClockInfo(at, pi), pi)
      }
    }
  }

  /**
   * «فحص الأذان» → «جرّب الأذان الآن»: the same full-screen notification a few seconds from now,
   * on its own alarm, so the real ones stay as they are.
   */
  fun test(context: Context, json: String) {
    val item = try { JSONObject(json) } catch (_: Exception) { return }
    val at = item.optLong("at").takeIf { it > System.currentTimeMillis() } ?: return
    val intent = Intent(context, PrayerVibrationReceiver::class.java).setAction(ACTION).putExtra(EXTRA_ITEM, item.toString())
    val pi = PendingIntent.getBroadcast(context, REQUEST_BASE + 0xfe, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    val alarms = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !alarms.canScheduleExactAlarms()) {
      alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
    } else {
      alarms.setAlarmClock(AlarmManager.AlarmClockInfo(at, pi), pi)
    }
  }

  fun restore(context: Context) {
    schedule(context, context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_ITEMS, "[]") ?: "[]")
  }

  /** The alarm fired: post the full-screen notification that opens the adhan screen. */
  fun onAlarm(context: Context, itemJson: String?) {
    val item = try { JSONObject(itemJson ?: return) } catch (_: Exception) { return }
    val prayer = item.optString("prayer").takeIf { it.isNotEmpty() } ?: return
    val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && manager.getNotificationChannel(CHANNEL) == null) {
      val channel = NotificationChannel(CHANNEL, item.optString("channel", "Adhan screen"), NotificationManager.IMPORTANCE_HIGH)
      channel.setSound(null, null)
      channel.enableVibration(false)
      channel.setShowBadge(false)
      channel.lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      manager.createNotificationChannel(channel)
    }
    val open = Intent(Intent.ACTION_VIEW, Uri.parse("muslimshield://adhan/$prayer"))
      .setPackage(context.packageName)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    // Mohamed (15 Dec): «لقيت اتنين نوتيفيكيشن فيهم حان موعد أذان العشاء». This one is only the way to
    // bring the screen up; the adhan's own notification is the one to keep. So:
    // - the app is open: the screen comes straight up, with no notification at all;
    // - the phone is in use in another app: nothing here; Android shows the adhan's notification
    //   on top, and tapping it opens the screen (Android lets no app take over the screen then);
    // - the phone is locked or its screen off: the full-screen notification, which brings the
    //   screen up over the lock screen and is removed as soon as the screen shows.
    if (appInFront()) {
      try {
        context.startActivity(open)
        return
      } catch (_: Exception) {
      }
    }
    if (inUse(context)) return
    val screen = PendingIntent.getActivity(context, REQUEST_BASE + 0xff, open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    val icon = context.resources.getIdentifier("notification_icon", "drawable", context.packageName).takeIf { it != 0 }
      ?: context.applicationInfo.icon
    @Suppress("DEPRECATION")
    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) Notification.Builder(context, CHANNEL) else Notification.Builder(context).setPriority(Notification.PRIORITY_MAX)
    builder
      .setSmallIcon(icon)
      .setContentTitle(item.optString("title"))
      .setContentText(item.optString("body"))
      .setCategory(Notification.CATEGORY_ALARM)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setAutoCancel(true)
      .setContentIntent(screen)
      .setFullScreenIntent(screen, true)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) builder.setTimeoutAfter(TIMEOUT_MS)
    try {
      manager.notify(NOTIFICATION_ID, builder.build())
    } catch (_: SecurityException) {
      // Notifications not allowed: nothing to show.
    }
  }

  /** Whether one of the app's own screens is showing now. */
  private fun appInFront(): Boolean {
    val info = ActivityManager.RunningAppProcessInfo()
    ActivityManager.getMyMemoryState(info)
    return info.importance == ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND
  }

  /** Screen on and unlocked: the person is using the phone. */
  private fun inUse(context: Context): Boolean {
    val power = context.getSystemService(Context.POWER_SERVICE) as PowerManager
    val keyguard = context.getSystemService(Context.KEYGUARD_SERVICE) as KeyguardManager
    return power.isInteractive && !keyguard.isKeyguardLocked
  }

  /** The screen is up (or closed): its notification is no longer needed. */
  fun dismiss(context: Context) {
    (context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).cancel(NOTIFICATION_ID)
  }

  /** Whether Android lets the app open the screen over the lock screen (Android 14+ asks the user). */
  fun canFullScreen(context: Context): Boolean {
    if (Build.VERSION.SDK_INT < 34) return true
    return (context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).canUseFullScreenIntent()
  }

  /** Opens the system page where the user allows it. */
  fun openFullScreenSettings(context: Context) {
    val intent = if (Build.VERSION.SDK_INT >= 34) {
      Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:${context.packageName}"))
    } else {
      Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
    }
    context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
  }

  /** While the adhan screen is up the app shows over the lock screen and wakes it; never otherwise. */
  fun showOverLock(activity: Activity, on: Boolean) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
      activity.setShowWhenLocked(on)
      activity.setTurnScreenOn(on)
    } else {
      @Suppress("DEPRECATION")
      val flags = android.view.WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or android.view.WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
      if (on) activity.window.addFlags(flags) else activity.window.clearFlags(flags)
    }
  }

  private fun cancelAll(context: Context) {
    val alarms = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val count = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getInt(KEY_COUNT, MAX)
    for (i in 0 until maxOf(count, 0)) {
      pendingIntent(context, i, null, PendingIntent.FLAG_NO_CREATE)?.let {
        alarms.cancel(it)
        it.cancel()
      }
    }
  }

  private fun pendingIntent(context: Context, index: Int, item: String?, flags: Int): PendingIntent? {
    val intent = Intent(context, PrayerVibrationReceiver::class.java).setAction(ACTION)
    if (item != null) intent.putExtra(EXTRA_ITEM, item)
    return PendingIntent.getBroadcast(context, REQUEST_BASE + index, intent, flags or PendingIntent.FLAG_IMMUTABLE)
  }
}
