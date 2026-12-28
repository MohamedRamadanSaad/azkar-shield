package expo.modules.prayervibration

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.MediaPlayer
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import org.json.JSONObject

/**
 * Plays one alarm sound in the foreground: a raw resource (an adhan or a takbir shipped
 * with the app), or a uri (a ringtone of the phone, or a file the user chose). Stops
 * after `seconds` when given, when the sound ends, or when the user taps «إيقاف» in the
 * notification. Alarm usage, so it is heard on silent like an alarm clock.
 *
 * The notification belongs to the service, so it used to vanish with the sound (a takbir
 * lasts seconds; Mohamed, 15 Dec: «النوتيفيكيشن لما بتظهر بتختفي بسرعة»). When the sound
 * ends by itself, a quiet copy of it stays in the notification shade until swiped away.
 * Tapping «إيقاف» (or the app stopping it) leaves nothing behind: the user has seen it.
 *
 * Any volume or headset button stops it too, and so does swiping its notification away (Mohamed,
 * 25 Dec: «لو ضغطت على أي زر… يقفل الصوت علطول… وكذلك لو حذفت النوتيفيكشن»). An adhan or an
 * azkar reminder has a second notification, the schedule's own: swiping that one away stops it as well. A preview in the
 * settings leaves the volume buttons to the volume.
 */
class AlarmSoundService : Service() {
  private var player: MediaPlayer? = null
  private val handler = Handler(Looper.getMainLooper())
  private val stopper = Runnable { stopSelf() }
  /** What the notification said, to leave a copy of it when the sound ends by itself. */
  private var shownTitle = ""
  private var shownBody = ""
  private var shownId = ""
  /** Only the alarm before a prayer: an adhan and an azkar reminder have their own notification from the schedule. */
  private var leaveCopyAfter = false
  private val press by lazy { PressToStop(this, "AlarmSound", anyVolume = false) { stop(this) } }

  /** The schedule's notification of what is playing now: once seen, its going means it was swiped away. */
  private var ownTag = ""
  private var ownSeen = false
  private val watchOwn = object : Runnable {
    override fun run() {
      val shown = ownShown()
      if (ownSeen && !shown) {
        stop(this@AlarmSoundService)
        return
      }
      ownSeen = ownSeen || shown
      handler.postDelayed(this, WATCH_MS)
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (intent?.action == ACTION_STOP) {
      stoppedByUser = true
      stopSelf()
      return START_NOT_STICKY
    }
    val item = try {
      JSONObject(intent?.getStringExtra(EXTRA_ITEM) ?: "{}")
    } catch (_: Exception) {
      JSONObject()
    }
    stoppedByUser = false
    shownTitle = item.optString("title", "درع المسلم")
    shownBody = item.optString("body", "")
    shownId = item.optString("id", shownTitle)
    leaveCopyAfter = item.optString("open").isEmpty()
    startInForeground(shownTitle, shownBody)
    release()
    try {
      val mp = try {
        prepared(item.optString("kind") == "raw", item.optString("source"))
      } catch (e: Exception) {
        // The file is gone (a clip kept on another phone): the takbir sounds, not silence.
        val fallback = item.optString("fallback")
        if (fallback.isEmpty()) throw e
        prepared(true, fallback)
      }
      mp.setOnCompletionListener { stopSelf() }
      mp.setOnErrorListener { _, _, _ -> stopSelf(); true }
      mp.start()
      player = mp
      current = item.toString()
      lastId = shownId
      val seconds = item.optInt("seconds", 0)
      handler.removeCallbacks(stopper)
      if (seconds > 0) handler.postDelayed(stopper, seconds * 1000L)
      listen(item)
    } catch (_: Exception) {
      stopSelf()
    }
    return START_NOT_STICKY
  }

  /** The player with its sound ready; it throws when the sound cannot be opened. */
  private fun prepared(raw: Boolean, source: String): MediaPlayer {
    val mp = MediaPlayer()
    try {
      mp.setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build())
      if (raw) {
        val id = resources.getIdentifier(source, "raw", packageName)
        if (id == 0) throw IllegalArgumentException("no raw sound $source")
        resources.openRawResourceFd(id).use { fd -> mp.setDataSource(fd.fileDescriptor, fd.startOffset, fd.length) }
      } else {
        mp.setDataSource(this, Uri.parse(source))
      }
      mp.prepare()
      return mp
    } catch (e: Exception) {
      mp.release()
      throw e
    }
  }

  /** From now a press, or its own notification swiped away, stops the sound. */
  private fun listen(item: JSONObject) {
    if (shownId == PREVIEW) press.stop() else press.start()
    handler.removeCallbacks(watchOwn)
    ownTag = if (item.optString("open").isEmpty()) "" else shownId
    ownSeen = false
    if (ownTag.isNotEmpty()) handler.postDelayed(watchOwn, WATCH_MS)
  }

  private fun ownShown(): Boolean = try {
    (getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).activeNotifications.any { it.tag == ownTag }
  } catch (_: Exception) {
    // Not known: as it was, so the sound is never cut by a failed look.
    ownSeen
  }

  override fun onDestroy() {
    current = null
    press.stop()
    handler.removeCallbacks(stopper)
    handler.removeCallbacks(watchOwn)
    release()
    if (!stoppedByUser && leaveCopyAfter && shownTitle.isNotEmpty()) leaveCopy()
    stoppedByUser = false
    super.onDestroy()
  }

  private fun leaveCopy() = note(this, shownTitle, shownBody, shownId)

  private fun release() {
    player?.let {
      try {
        if (it.isPlaying) it.stop()
      } catch (_: Exception) {
      }
      it.release()
    }
    player = null
  }

  private fun startInForeground(title: String, body: String) {
    val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      nm.createNotificationChannel(
        NotificationChannel(CHANNEL, "منبّه الصلاة", NotificationManager.IMPORTANCE_HIGH).apply {
          setSound(null, null)
          enableVibration(false)
          description = "منبّه قبل الصلاة وصوت الأذان المختار"
        },
      )
    }
    val stop = PendingIntent.getService(
      this, 1, Intent(this, AlarmSoundService::class.java).setAction(ACTION_STOP),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
    val open = packageManager.getLaunchIntentForPackage(packageName)?.let {
      PendingIntent.getActivity(this, 2, it, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }
    val icon = resources.getIdentifier("notification_icon", "drawable", packageName).takeIf { it != 0 } ?: android.R.drawable.ic_lock_idle_alarm
    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) Notification.Builder(this, CHANNEL) else @Suppress("DEPRECATION") Notification.Builder(this)
    val notification = builder
      .setSmallIcon(icon)
      .setContentTitle(title)
      .setContentText(body)
      .setCategory(Notification.CATEGORY_ALARM)
      // Not ongoing: swiping it away stops the sound (Android 13 and later let a service's notification be swiped).
      .setOngoing(false)
      .setDeleteIntent(stop)
      .setContentIntent(open)
      .addAction(Notification.Action.Builder(null as android.graphics.drawable.Icon?, "إيقاف", stop).build())
      .build()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK)
    } else {
      startForeground(NOTIFICATION_ID, notification)
    }
  }

  companion object {
    const val ACTION_STOP = "expo.modules.prayervibration.ALARM_SOUND_STOP"

    /** The item being played now (its JSON), or null: the app shows the adhan screen while it is an adhan. */
    @Volatile
    var current: String? = null

    /** The item whose sound began last: the guard then knows it was heard (AdhanGuard). */
    @Volatile
    var lastId = ""
      private set
    const val EXTRA_ITEM = "item"
    private const val CHANNEL = "alarm_sound"
    private const val CHANNEL_DONE = "alarm_sound_done"
    private const val NOTIFICATION_ID = 0x5c01
    private const val NOTIFICATION_DONE_BASE = 0x5d000
    /** The id the app gives a sound played from the settings (PrayerVibration.playSound). */
    private const val PREVIEW = "preview"
    private const val WATCH_MS = 1_000L
    /** Stopped by «إيقاف» or by the app: no copy is left behind. */
    @Volatile
    private var stoppedByUser = false

    /** A plain, silent notification with the same words, that the user can swipe away. */
    private fun note(context: Context, title: String, body: String, id: String) {
      try {
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
          nm.createNotificationChannel(
            NotificationChannel(CHANNEL_DONE, "تنبيهات الصلاة السابقة", NotificationManager.IMPORTANCE_DEFAULT).apply {
              setSound(null, null)
              enableVibration(false)
              description = "نص المنبّه بعد انتهاء صوته"
            },
          )
        }
        val open = context.packageManager.getLaunchIntentForPackage(context.packageName)?.let {
          PendingIntent.getActivity(context, 3, it, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        }
        val icon = context.resources.getIdentifier("notification_icon", "drawable", context.packageName).takeIf { it != 0 } ?: android.R.drawable.ic_lock_idle_alarm
        val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) Notification.Builder(context, CHANNEL_DONE) else @Suppress("DEPRECATION") Notification.Builder(context)
        val n = builder
          .setSmallIcon(icon)
          .setContentTitle(title)
          .setContentText(body)
          .setWhen(System.currentTimeMillis())
          .setShowWhen(true)
          .setAutoCancel(true)
          .setContentIntent(open)
          .build()
        nm.notify(NOTIFICATION_DONE_BASE + (id.hashCode() and 0xfff), n)
      } catch (_: Exception) {
      }
    }

    /**
     * The iqama: the strong vibration and its words, on every phone. Its recording left the app before the
     * public release (Mohamed, 27 Dec): whose it is was not certain. A list written before that is given the same way.
     */
    private fun buzzInstead(context: Context, item: String): Boolean {
      val x = try { JSONObject(item) } catch (_: Exception) { return false }
      if (x.optString("quiet") != "buzz") return false
      lastId = x.optString("id")
      Buzz.play(context, Buzz.ALERT)
      note(context, x.optString("title"), x.optString("body"), lastId)
      return true
    }

    fun play(context: Context, item: String) {
      if (buzzInstead(context, item)) return
      val intent = Intent(context, AlarmSoundService::class.java).putExtra(EXTRA_ITEM, item)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) context.startForegroundService(intent) else context.startService(intent)
    }

    fun stop(context: Context) {
      stoppedByUser = true
      // stopService has no background-start restriction, unlike startService.
      try {
        context.stopService(Intent(context, AlarmSoundService::class.java))
      } catch (_: Exception) {
      }
    }
  }
}
