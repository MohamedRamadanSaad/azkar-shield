package expo.modules.prayervibration

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import org.json.JSONArray
import org.json.JSONObject

/**
 * Sounds the app plays itself at a moment: the pre-prayer alarm (Mohamed, 4 Dec), and the
 * adhan when it comes from the user's own file or must stop after some minutes. A
 * notification channel cannot do either (its sound is fixed, plays whole, and is a raw
 * resource), so these are exact alarms that start AlarmSoundService.
 *
 * An item is JSON: id, at (epoch ms), kind ("raw" = a sound in res/raw by name, "uri" = a
 * content or file uri), source, seconds (0 = play whole), title, body.
 */
object AlarmSound {
  const val ACTION = "expo.modules.prayervibration.ALARM_SOUND"
  const val EXTRA_ITEM = "item"
  private const val PREFS = "alarm_sound"
  private const val KEY_ITEMS = "items"
  private const val KEY_COUNT = "count"
  private const val REQUEST_BASE = 0x5c00
  private const val MAX = 64

  fun schedule(context: Context, json: String) {
    val now = System.currentTimeMillis()
    val items = parse(json).filter { it.optLong("at") > now }.sortedBy { it.optLong("at") }.take(MAX)
    cancelAll(context)
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
      .putString(KEY_ITEMS, JSONArray(items).toString())
      .putInt(KEY_COUNT, items.size)
      .apply()
    val alarms = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    items.forEachIndexed { i, item ->
      val pi = pendingIntent(context, i, item.toString(), PendingIntent.FLAG_UPDATE_CURRENT) ?: return@forEachIndexed
      val at = item.optLong("at")
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !alarms.canScheduleExactAlarms()) {
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
      } else {
        // An alarm clock: never deferred by Doze or battery savers, and allowed to start the
        // playback service from the background.
        alarms.setAlarmClock(AlarmManager.AlarmClockInfo(at, pi), pi)
      }
    }
  }

  fun restore(context: Context) {
    val stored = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_ITEMS, "[]") ?: "[]"
    schedule(context, stored)
  }

  fun onAlarm(context: Context, item: String?) {
    if (item.isNullOrEmpty()) return
    AlarmSoundService.play(context, item)
  }

  private fun parse(json: String): List<JSONObject> = try {
    val arr = JSONArray(json)
    (0 until arr.length()).mapNotNull { arr.optJSONObject(it) }
  } catch (_: Exception) {
    emptyList()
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
