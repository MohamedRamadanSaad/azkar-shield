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
 */
class AlarmSoundService : Service() {
  private var player: MediaPlayer? = null
  private val handler = Handler(Looper.getMainLooper())
  private val stopper = Runnable { stopSelf() }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (intent?.action == ACTION_STOP) {
      stopSelf()
      return START_NOT_STICKY
    }
    val item = try {
      JSONObject(intent?.getStringExtra(EXTRA_ITEM) ?: "{}")
    } catch (_: Exception) {
      JSONObject()
    }
    startInForeground(item.optString("title", "درع المسلم"), item.optString("body", ""))
    release()
    val mp = MediaPlayer()
    try {
      mp.setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build())
      val source = item.optString("source")
      if (item.optString("kind") == "raw") {
        val id = resources.getIdentifier(source, "raw", packageName)
        if (id == 0) throw IllegalArgumentException("no raw sound $source")
        resources.openRawResourceFd(id).use { fd -> mp.setDataSource(fd.fileDescriptor, fd.startOffset, fd.length) }
      } else {
        mp.setDataSource(this, Uri.parse(source))
      }
      mp.setOnCompletionListener { stopSelf() }
      mp.setOnErrorListener { _, _, _ -> stopSelf(); true }
      mp.prepare()
      mp.start()
      player = mp
      current = item.toString()
      val seconds = item.optInt("seconds", 0)
      handler.removeCallbacks(stopper)
      if (seconds > 0) handler.postDelayed(stopper, seconds * 1000L)
    } catch (_: Exception) {
      mp.release()
      stopSelf()
    }
    return START_NOT_STICKY
  }

  override fun onDestroy() {
    current = null
    handler.removeCallbacks(stopper)
    release()
    super.onDestroy()
  }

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
      .setOngoing(true)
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
    const val EXTRA_ITEM = "item"
    private const val CHANNEL = "alarm_sound"
    private const val NOTIFICATION_ID = 0x5c01

    fun play(context: Context, item: String) {
      val intent = Intent(context, AlarmSoundService::class.java).putExtra(EXTRA_ITEM, item)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) context.startForegroundService(intent) else context.startService(intent)
    }

    fun stop(context: Context) {
      // stopService has no background-start restriction, unlike startService.
      try {
        context.stopService(Intent(context, AlarmSoundService::class.java))
      } catch (_: Exception) {
      }
    }
  }
}
