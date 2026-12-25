package expo.modules.prayervibration

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.util.Log
import org.json.JSONObject

/**
 * Keeps the app alive while the vibrating azkar reminder taps (AzkarNudge), so the user can stop it
 * the way an alarm is stopped (Mohamed, 20 Dec): a volume button, or swiping the reminder away.
 *
 * - Volume buttons: PressToStop.
 * - Swipe: the reminder notification (posted by the schedule) is given a delete intent that stops
 *   the taps (AzkarNudge.attachSwipeStop); this keeps trying for a while, since the reminder and the
 *   first taps are due at the same moment and either may come first.
 * - «إيقاف الاهتزاز» in its own quiet notification.
 *
 * Stopping this way ends that session's taps only; the azkar are not counted as read. If Android
 * refuses the foreground service, the taps go on as before (stopped by opening the azkar).
 */
class NudgeService : Service() {
  private val handler = Handler(Looper.getMainLooper())
  private var until = 0L
  private var tries = 0

  /** A volume button, up or down, stops the taps. */
  private val press by lazy { PressToStop(this, "AzkarNudge", anyVolume = true) { userStop() } }

  private val tick = object : Runnable {
    override fun run() {
      val now = System.currentTimeMillis()
      if (now >= until || AzkarNudge.activeUntil(this@NudgeService) == 0L) {
        stopSelf()
        return
      }
      AzkarNudge.attachSwipeStop(this@NudgeService, until)
      tries++
      handler.postDelayed(this, if (tries < 20) 2_000L else 15_000L)
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val next = intent?.getLongExtra(AzkarNudge.EXTRA_UNTIL, 0L) ?: 0L
    if (!startInForeground(next)) {
      stopSelf()
      return START_NOT_STICKY
    }
    if (next != until) {
      until = next
      tries = 0
      press.start()
    }
    handler.removeCallbacks(tick)
    handler.post(tick)
    return START_NOT_STICKY
  }

  override fun onDestroy() {
    handler.removeCallbacks(tick)
    press.stop()
    running = false
    super.onDestroy()
  }

  private fun userStop() {
    AzkarNudge.stopByUser(this, until)
  }

  /** Its own quiet notification, with «إيقاف الاهتزاز». False if Android refuses. */
  private fun startInForeground(until: Long): Boolean {
    return try {
      val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      val texts = AzkarNudge.texts(this)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        nm.createNotificationChannel(
          NotificationChannel(CHANNEL, texts.optString("title", DEFAULT_TITLE), NotificationManager.IMPORTANCE_LOW).apply {
            setSound(null, null)
            enableVibration(false)
          },
        )
      }
      val stop = PendingIntent.getBroadcast(
        this, REQUEST_STOP,
        Intent(this, PrayerVibrationReceiver::class.java).setAction(AzkarNudge.ACTION_STOP_USER).putExtra(AzkarNudge.EXTRA_UNTIL, until),
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )
      val open = packageManager.getLaunchIntentForPackage(packageName)?.let {
        PendingIntent.getActivity(this, REQUEST_OPEN, it, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
      }
      val icon = resources.getIdentifier("notification_icon", "drawable", packageName).takeIf { it != 0 } ?: android.R.drawable.ic_lock_idle_alarm
      val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) Notification.Builder(this, CHANNEL) else @Suppress("DEPRECATION") Notification.Builder(this)
      val n = builder
        .setSmallIcon(icon)
        .setContentTitle(texts.optString("title", DEFAULT_TITLE))
        .setContentText(texts.optString("body", DEFAULT_BODY))
        .setStyle(Notification.BigTextStyle().bigText(texts.optString("body", DEFAULT_BODY)))
        .setOngoing(true)
        .setOnlyAlertOnce(true)
        .setContentIntent(open)
        .addAction(Notification.Action.Builder(null as android.graphics.drawable.Icon?, texts.optString("stop", DEFAULT_STOP), stop).build())
        .build()
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
        // A haptic alarm of an app that holds the exact-alarm permission (USE_EXACT_ALARM).
        startForeground(NOTIFICATION_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SYSTEM_EXEMPTED)
      } else {
        startForeground(NOTIFICATION_ID, n)
      }
      running = true
      true
    } catch (e: Exception) {
      Log.w(TAG, "not started in the foreground", e)
      false
    }
  }

  companion object {
    private const val TAG = "AzkarNudge"
    private const val CHANNEL = "azkar_nudge_running"
    private const val NOTIFICATION_ID = 0x5e01
    private const val REQUEST_STOP = 0x5e02
    private const val REQUEST_OPEN = 0x5e03
    private const val DEFAULT_TITLE = "تنبيه الأذكار بالاهتزاز"
    private const val DEFAULT_BODY = "يقف حين تفتح الأذكار، أو تسحب التذكير، أو تضغط زر الصوت."
    private const val DEFAULT_STOP = "إيقاف الاهتزاز"

    @Volatile
    private var running = false

    fun start(context: Context, until: Long) {
      try {
        val intent = Intent(context, NudgeService::class.java).putExtra(AzkarNudge.EXTRA_UNTIL, until)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) context.startForegroundService(intent) else context.startService(intent)
      } catch (e: Exception) {
        // Not allowed from here (a background start): the taps go on without it.
        Log.w(TAG, "service not started", e)
      }
    }

    fun stop(context: Context) {
      if (!running) return
      try {
        context.stopService(Intent(context, NudgeService::class.java))
      } catch (_: Exception) {
      }
    }

    /** Stored words, for the notification in the app's language. */
    fun parse(json: String?): JSONObject = try {
      JSONObject(json ?: "{}")
    } catch (_: Exception) {
      JSONObject()
    }
  }
}
