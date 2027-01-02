package expo.modules.prayervibration

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.util.Log
import org.json.JSONArray
import org.json.JSONObject

/**
 * No adhan is missed (Mohamed, 26 Dec: «أحيانا الأذان بيأذن وأحيانا لا»). The schedule the app gives the
 * phone holds about a week, and is written one notification at a time: whoever did not open the app
 * for longer, or closed it while it was writing, had no adhan until he opened it again.
 *
 * Here is the whole list for the next two months, written at once. Only the nearest few have an
 * alarm; each one that rings arms the next, and so do a restart of the phone, an update, a change of
 * the clock or the time zone, and the service (AdhanService).
 *
 * At its time an alert that the schedule holds too is only watched: seen, there is nothing to do; not
 * seen within a few seconds, it is given from here, under the same name so it can never show twice.
 * One that is past the schedule is given from here at once.
 *
 * An item: id, at (epoch ms), kept (the schedule holds it), channel ('' for a sound alone), title,
 * body, link, buzz, sound (an AlarmSound item), screen (an AdhanScreen item), line («العصر، ٣:١٢»).
 */
object AdhanGuard {
  const val ACTION = "expo.modules.prayervibration.ADHAN_GUARD"
  private const val TAG = "AdhanGuard"
  private const val PREFS = "adhan_guard"
  private const val KEY_ITEMS = "items"
  private const val KEY_DONE = "done"
  private const val KEY_LAST = "last"
  // Not «service», the old key: it was on for everyone, with a notification that stayed (27 Dec).
  private const val KEY_AWAKE = "awake"
  private const val KEY_NOTE = "note"
  private const val KEY_NOTED = "noted"
  private const val KEY_TITLE = "title"
  private const val KEY_WORDS = "words"
  private const val KEY_PRAYERS = "prayers"
  private const val REQUEST_BASE = 0x6000
  private const val REQUEST_WAKE = 0x60ff
  private const val REQUEST_NOTE = 0x60fe
  private const val REQUEST_NOTE_OPEN = 0x60fd
  private const val NOTE = "next_prayer"
  /** Later than this after the middle, it is left to the next one. */
  private const val NOTE_LATE_MS = 30 * 60_000L
  private const val REQUEST_OPEN = 0x6100
  /** How many of the coming alerts have an alarm at once. */
  private const val AHEAD = 8
  /** An alert this late is over: an adhan long after its time would only mislead. */
  private const val LATE_MS = 3 * 60_000L
  private const val WATCH_MS = 8_000L
  private const val LOOK_MS = 400L
  /** The phone holds so many notifications of one app (50, 25 on some) and drops the next without a word. */
  private const val ROOM = 20

  @Volatile
  private var cached: List<JSONObject>? = null
  @Volatile
  private var prayers: List<JSONObject>? = null
  @Volatile
  private var words: JSONObject? = null
  private val watching = HashSet<String>()
  private val handler = Handler(Looper.getMainLooper())

  private fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  /** `json`: {items: [...], service: boolean, note: boolean, title: string, words: {...}, prayers: [...]}. */
  @Synchronized
  fun set(context: Context, json: String) {
    val all = try { JSONObject(json) } catch (_: Exception) { return }
    val items = all.optJSONArray("items") ?: JSONArray()
    // One write: closing the app now leaves either the whole old list or the whole new one.
    prefs(context).edit()
      .putString(KEY_ITEMS, items.toString())
      .putBoolean(KEY_AWAKE, all.optBoolean("service"))
      .putBoolean(KEY_NOTE, all.optBoolean("note"))
      .putString(KEY_TITLE, all.optString("title"))
      .putString(KEY_WORDS, (all.optJSONObject("words") ?: JSONObject()).toString())
      .putString(KEY_PRAYERS, (all.optJSONArray("prayers") ?: JSONArray()).toString())
      .commit()
    cached = parse(items.toString())
    prayers = null
    words = null
    if (!noteOn(context)) runCatching { manager(context).cancel(NOTE, 0) }
    cached?.map { it.optString("channel") }?.distinct()?.forEach { channel(context, it) }
    arm(context)
    AdhanService.sync(context)
    // The channel of the notification that stayed (up to 27 Dec) leaves the phone's settings.
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) runCatching { manager(context).deleteNotificationChannel("adhan_service") }
  }

  /** After a restart, an update, a change of the clock, or whenever the app is awake. */
  fun restore(context: Context) {
    onTime(context, null)
    AdhanService.sync(context)
  }

  fun serviceOn(context: Context) = prefs(context).getBoolean(KEY_AWAKE, false) && items(context).isNotEmpty()
  private fun noteOn(context: Context) = prefs(context).getBoolean(KEY_NOTE, true)
  fun title(context: Context): String = prefs(context).getString(KEY_TITLE, "") ?: ""

  /** A moment midway between two prayers, and the prayer it says. */
  private class Middle(val at: Long, val prayer: JSONObject)

  private fun middles(context: Context): List<Middle> {
    val list = prayers ?: parse(prefs(context).getString(KEY_PRAYERS, "[]") ?: "[]").also { prayers = it }
    return list.zipWithNext { a, b -> Middle((a.optLong("at") + b.optLong("at")) / 2, b) }
  }

  /**
   * «الصلاة القادمة: العصر، عند ٣:١٢ م» (Mohamed, 27 Dec: «يظهر مرة في نص الصلاتين وخلاص»): once, midway between two
   * prayers, without a sound. Swept away it does not come back, and at the prayer it goes by itself.
   */
  private fun note(context: Context, now: Long) {
    if (!noteOn(context)) return
    val m = middles(context).lastOrNull { it.at <= now + 500 } ?: return
    val until = m.prayer.optLong("at")
    if (now - m.at > NOTE_LATE_MS || until - now < 60_000L || prefs(context).getLong(KEY_NOTED, 0L) >= m.at) return
    // Written first: it is never shown twice.
    prefs(context).edit().putLong(KEY_NOTED, m.at).commit()
    try {
      val w = words ?: read(prefs(context).getString(KEY_WORDS, "{}")).also { words = it }
      if (w.optString("next").isEmpty()) return
      val nm = manager(context)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        nm.createNotificationChannel(
          NotificationChannel(NOTE, w.optString("channel").ifEmpty { title(context) }, NotificationManager.IMPORTANCE_LOW).apply {
            setSound(null, null)
            enableVibration(false)
            setShowBadge(false)
          },
        )
      }
      val tap = context.packageManager.getLaunchIntentForPackage(context.packageName)?.let {
        PendingIntent.getActivity(context, REQUEST_NOTE_OPEN, it, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
      }
      val icon = context.resources.getIdentifier("notification_icon", "drawable", context.packageName).takeIf { it != 0 } ?: context.applicationInfo.icon
      val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) Notification.Builder(context, NOTE).setTimeoutAfter(until - now) else @Suppress("DEPRECATION") Notification.Builder(context)
      val n = builder
        .setSmallIcon(icon)
        .setContentTitle(w.optString("next").replace("{name}", m.prayer.optString("name")))
        .setContentText(w.optString("at").replace("{time}", m.prayer.optString("clock")))
        // A group of its own: the phone would fold it under the prayers' alerts.
        .setGroup(NOTE)
        .setOnlyAlertOnce(true)
        .setAutoCancel(true)
        // The time left runs by itself beside the app's name.
        .setShowWhen(true)
        .setWhen(until)
        .setUsesChronometer(true)
        .setChronometerCountDown(true)
        .setContentIntent(tap)
        .build()
      nm.notify(NOTE, 0, n)
      Log.i(TAG, "the next prayer said: ${m.prayer.optString("name")}")
    } catch (e: Exception) {
      Log.w(TAG, "the next prayer not said", e)
    }
  }

  private fun read(json: String?): JSONObject = try { JSONObject(json ?: "{}") } catch (_: Exception) { JSONObject() }

  /**
   * An adhan's channel, with its own sound, if the phone has none by this name yet: without it Android gives the alert with a
   * short ring of its own, and the adhan is not heard (Mohamed, 2 Jan 2027: the new Fajr adhan). The app makes them all too, one
   * by one after it opens; these are made with the list itself. One that exists is left as it is.
   */
  private fun channel(context: Context, id: String) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || !id.startsWith("adhan_")) return
    try {
      val nm = manager(context)
      if (nm.getNotificationChannel(id) != null) return
      val sound = id.removeSuffix("_still")
      if (context.resources.getIdentifier(sound, "raw", context.packageName) == 0) return
      nm.createNotificationChannel(
        NotificationChannel(id, "الأذان — $sound", NotificationManager.IMPORTANCE_MAX).apply {
          setSound(Uri.parse("android.resource://${context.packageName}/raw/$sound"), Notification.AUDIO_ATTRIBUTES_DEFAULT)
          enableVibration(!id.endsWith("_still"))
        },
      )
    } catch (e: Exception) {
      Log.w(TAG, "no channel", e)
    }
  }

  /** How the last adhan came, for «أدوات التجربة»: its channel and sound, and how the phone was at that moment. */
  fun last(context: Context): String? = prefs(context).getString(KEY_LAST, null)

  private fun noteAdhan(context: Context, item: JSONObject, given: Boolean) {
    if (item.optString("line").isEmpty()) return
    try {
      val nm = manager(context)
      val audio = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
      val o = JSONObject().put("line", item.optString("line")).put("at", item.optLong("at")).put("seen", System.currentTimeMillis()).put("given", given)
        .put("channel", item.optString("channel")).put("ringer", audio.ringerMode).put("quiet", nm.currentInterruptionFilter)
        .put("volume", audio.getStreamVolume(AudioManager.STREAM_NOTIFICATION)).put("most", audio.getStreamMaxVolume(AudioManager.STREAM_NOTIFICATION))
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        val c = nm.getNotificationChannel(item.optString("channel"))
        o.put("sound", item.optJSONObject("sound")?.optString("source") ?: c?.sound?.lastPathSegment ?: "").put("importance", c?.importance ?: -1)
      }
      prefs(context).edit().putString(KEY_LAST, o.toString()).commit()
    } catch (e: Exception) {
      Log.w(TAG, "not noted", e)
    }
  }

  /** The last moment the phone holds an adhan for, or 0. */
  fun until(context: Context): Long = items(context).lastOrNull { it.optString("line").isNotEmpty() }?.optLong("at") ?: 0L

  /** An alarm rang, or a minute passed with the service awake. */
  fun onTime(context: Context, pending: BroadcastReceiver.PendingResult?) {
    val now = System.currentTimeMillis()
    tidy(context)
    note(context, now)
    val done = done(context)
    val due = items(context).filter { it.optLong("at") in (now - LATE_MS)..(now + 500) && it.optString("id") !in done }
    // The prayer itself is called: the word that it is coming is over.
    if (due.any { it.optString("line").isNotEmpty() }) runCatching { manager(context).cancel(NOTE, 0) }
    val waits = due.filter { it.optBoolean("kept") && now - it.optLong("at") < WATCH_MS && !came(context, it) }
    for (item in due) {
      if (item in waits) continue
      // Late for a look: seen on the screen, or its sound was heard, it came by itself.
      if (item.optBoolean("kept") && came(context, item)) finish(context, item) else give(context, item)
    }
    arm(context)
    if (waits.isEmpty()) {
      pending?.finish()
      return
    }
    var left = waits.size
    for (item in waits) watch(context, item) { if (--left == 0) pending?.finish() }
  }

  private fun watch(context: Context, item: JSONObject, end: () -> Unit) {
    val id = item.optString("id")
    if (!watching.add(id)) return end()
    val until = System.currentTimeMillis() + WATCH_MS
    handler.post(object : Runnable {
      override fun run() {
        val here = came(context, item)
        if (!here && System.currentTimeMillis() < until) {
          handler.postDelayed(this, LOOK_MS)
          return
        }
        if (here) finish(context, item) else give(context, item)
        watching.remove(id)
        end()
      }
    })
  }

  private fun manager(context: Context) = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

  /** Old alerts nobody swept away are taken down, oldest first, so the coming adhan always has room. */
  private fun tidy(context: Context) {
    try {
      val nm = manager(context)
      nm.activeNotifications.filter { it.isClearable }.sortedByDescending { it.postTime }.drop(ROOM).forEach { nm.cancel(it.tag, it.id) }
    } catch (e: Exception) {
      Log.w(TAG, "not tidied", e)
    }
  }

  private fun shown(context: Context, item: JSONObject): Boolean = try {
    val id = item.optString("id")
    manager(context).activeNotifications.any { it.tag == id }
  } catch (_: Exception) {
    false
  }

  /** Its notification is up, and a sound the app plays itself began. */
  private fun came(context: Context, item: JSONObject): Boolean =
    (item.optString("channel").isEmpty() || shown(context, item)) && (!item.has("sound") || AlarmSoundService.lastId == item.optString("id"))

  private fun give(context: Context, item: JSONObject) {
    // Written first: whatever happens next, it is never given twice.
    finish(context, item, true)
    Log.i(TAG, "given from the guard: ${item.optString("id")}")
    try {
      val sound = item.optJSONObject("sound")
      val heard = sound == null || AlarmSoundService.lastId == item.optString("id") || AlarmSoundService.play(context, sound.toString())
      if (item.optString("channel").isEmpty()) return
      val up = shown(context, item)
      if (sound != null && !heard && sound.optString("source").startsWith("adhan_")) {
        // The app may not play from here: its notification sounds it, as a new one (the quiet one would only be changed, mute).
        if (up) manager(context).cancel(item.optString("id"), 0)
        post(context, item, sound.optString("source") + "_still")
      } else if (!up) {
        post(context, item, item.optString("channel"))
      }
      if (up) return
      if (item.optBoolean("buzz")) Buzz.play(context, Buzz.ALERT)
      item.optJSONObject("screen")?.let { AdhanScreen.onAlarm(context, it.toString()) }
    } catch (e: Exception) {
      Log.w(TAG, "not given", e)
    }
  }

  /** The schedule's own notification, as it would have shown it: its name, channel and words. */
  private fun post(context: Context, item: JSONObject, on: String) {
    channel(context, on)
    val link = item.optString("link")
    val open = if (link.isNotEmpty()) {
      Intent(Intent.ACTION_VIEW, Uri.parse(link)).setPackage(context.packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    } else {
      context.packageManager.getLaunchIntentForPackage(context.packageName)
    }
    val tap = open?.let { PendingIntent.getActivity(context, REQUEST_OPEN + (item.optString("id").hashCode() and 0xff), it, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE) }
    val icon = context.resources.getIdentifier("notification_icon", "drawable", context.packageName).takeIf { it != 0 } ?: context.applicationInfo.icon
    @Suppress("DEPRECATION")
    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) Notification.Builder(context, on) else Notification.Builder(context).setPriority(Notification.PRIORITY_MAX)
    val n = builder
      .setSmallIcon(icon)
      .setContentTitle(item.optString("title"))
      .setContentText(item.optString("body"))
      .setWhen(item.optLong("at"))
      .setShowWhen(true)
      .setOnlyAlertOnce(true)
      .setAutoCancel(true)
      .setContentIntent(tap)
      .build()
    manager(context).notify(item.optString("id"), 0, n)
  }

  /** The nearest alerts each get an alarm clock: the one alarm no battery saver puts off. */
  @Synchronized
  fun arm(context: Context) {
    val now = System.currentTimeMillis()
    val alarms = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val next = items(context).filter { it.optLong("at") > now }.map { it.optLong("at") }.distinct().take(AHEAD)
    for (i in 0 until AHEAD) {
      val pi = pendingIntent(context, REQUEST_BASE + i)
      if (i < next.size) at(alarms, next[i], pi) else alarms.cancel(pi)
    }
    // The middle of two prayers: a few minutes late do no harm, and an alarm clock would show as the phone's next alarm.
    val pi = pendingIntent(context, REQUEST_NOTE)
    val middle = if (noteOn(context)) middles(context).firstOrNull { it.at > now } else null
    if (middle == null) alarms.cancel(pi) else runCatching { alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, middle.at, pi) }
  }

  private fun at(alarms: AlarmManager, time: Long, pi: PendingIntent) {
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !alarms.canScheduleExactAlarms()) alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, time, pi)
      else alarms.setAlarmClock(AlarmManager.AlarmClockInfo(time, pi), pi)
    } catch (e: Exception) {
      Log.w(TAG, "alarm not set", e)
    }
  }

  /** The phone closed the service (a swipe from the recent apps on some makers): back in a few seconds. */
  fun wakeSoon(context: Context) {
    val alarms = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    at(alarms, System.currentTimeMillis() + 3_000L, pendingIntent(context, REQUEST_WAKE))
  }

  private fun pendingIntent(context: Context, request: Int): PendingIntent =
    PendingIntent.getBroadcast(context, request, Intent(context, PrayerVibrationReceiver::class.java).setAction(ACTION), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)

  private fun items(context: Context): List<JSONObject> =
    cached ?: parse(prefs(context).getString(KEY_ITEMS, "[]") ?: "[]").also { cached = it }

  private fun parse(json: String): List<JSONObject> = try {
    val a = JSONArray(json)
    (0 until a.length()).mapNotNull { a.optJSONObject(it) }.sortedBy { it.optLong("at") }
  } catch (_: Exception) {
    emptyList()
  }

  private fun done(context: Context): List<String> = (prefs(context).getString(KEY_DONE, "") ?: "").split("\n")

  @Synchronized
  private fun finish(context: Context, item: JSONObject, given: Boolean = false) {
    noteAdhan(context, item, given)
    val list = (listOf(item.optString("id")) + done(context)).distinct().take(24)
    prefs(context).edit().putString(KEY_DONE, list.joinToString("\n")).commit()
  }
}
