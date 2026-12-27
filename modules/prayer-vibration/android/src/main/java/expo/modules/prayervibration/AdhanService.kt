package expo.modules.prayervibration

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.util.Log

/**
 * «خدمة الأذان» (Mohamed, 26 Dec: «لازم تكون سيرفيس»): keeps the app awake with a quiet notification that
 * says the next prayer, its time and how long is left to it, or to the iqama after an adhan (27 Dec); it starts by itself when the phone does, and comes back when the phone closes it.
 * An app awake this way is not closed by the makers' battery savers, which take its alarms with it.
 *
 * It does not replace the alarms, it stands beside them: the processor sleeps with the screen, and only
 * an alarm wakes it at the minute. The service arms them again (AdhanGuard) and, while the phone is
 * awake, looks each minute that nothing was missed.
 *
 * Android 14 allows this kind of service to an app the user gave «المنبّهات والتذكيرات»
 * (SCHEDULE_EXACT_ALARM); without it only the alarms work.
 */
class AdhanService : Service() {
  private var shown: AdhanGuard.Next? = null
  private val clock = object : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
      AdhanGuard.onTime(context, null)
      if (AdhanGuard.next(context) != shown) show()
    }
  }
  private var listening = false

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (!show() || !AdhanGuard.serviceOn(this)) {
      stopSelf()
      return START_NOT_STICKY
    }
    if (!listening) {
      listening = true
      registerReceiver(clock, IntentFilter().apply {
        addAction(Intent.ACTION_TIME_TICK)
        addAction(Intent.ACTION_SCREEN_ON)
      })
    }
    if (!running) Log.i(TAG, "service awake")
    running = true
    AdhanGuard.arm(this)
    return START_STICKY
  }

  /** Swiped away from the recent apps: some makers close the service with it. */
  override fun onTaskRemoved(rootIntent: Intent?) {
    if (AdhanGuard.serviceOn(this)) AdhanGuard.wakeSoon(this)
    super.onTaskRemoved(rootIntent)
  }

  override fun onDestroy() {
    if (listening) runCatching { unregisterReceiver(clock) }
    listening = false
    running = false
    Log.i(TAG, "service closed")
    if (AdhanGuard.serviceOn(this)) AdhanGuard.wakeSoon(this)
    super.onDestroy()
  }

  private fun show(): Boolean = try {
    val next = AdhanGuard.next(this)
    shown = next
    val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    val title = AdhanGuard.title(this).ifEmpty { "خدمة الأذان" }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      nm.createNotificationChannel(
        NotificationChannel(CHANNEL, title, NotificationManager.IMPORTANCE_LOW).apply {
          setSound(null, null)
          enableVibration(false)
          setShowBadge(false)
        },
      )
    }
    val open = packageManager.getLaunchIntentForPackage(packageName)?.let {
      PendingIntent.getActivity(this, REQUEST_OPEN, it, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }
    val icon = resources.getIdentifier("notification_icon", "drawable", packageName).takeIf { it != 0 } ?: android.R.drawable.ic_lock_idle_alarm
    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) Notification.Builder(this, CHANNEL) else @Suppress("DEPRECATION") Notification.Builder(this)
    val n = builder
      .setSmallIcon(icon)
      .setContentTitle(next.title.ifEmpty { title })
      .setContentText(next.text)
      // A group of its own: the phone would fold it under the prayers' alerts, where the countdown is not seen.
      .setGroup("next_prayer")
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      // The seconds run by themselves beside the app's name; the words under the title follow each minute.
      .setShowWhen(next.at > 0L)
      .setWhen(if (next.at > 0L) next.at else System.currentTimeMillis())
      .setUsesChronometer(next.at > 0L)
      .setChronometerCountDown(next.at > 0L)
      .setContentIntent(open)
      .build()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) startForeground(NOTIFICATION_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SYSTEM_EXEMPTED)
    else startForeground(NOTIFICATION_ID, n)
    true
  } catch (e: Exception) {
    Log.w(TAG, "not in the foreground", e)
    false
  }

  companion object {
    private const val TAG = "AdhanGuard"
    private const val CHANNEL = "adhan_service"
    private const val NOTIFICATION_ID = 0x6201
    private const val REQUEST_OPEN = 0x6202

    @Volatile
    var running = false
      private set

    /** Android 14 refuses this kind of service without the exact-alarm permission, and a refusal ends the app. */
    private fun allowed(context: Context): Boolean =
      Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE || (context.getSystemService(Context.ALARM_SERVICE) as AlarmManager).canScheduleExactAlarms()

    /** On or off, as the settings say; starting one that runs only refreshes its words. */
    fun sync(context: Context) {
      val intent = Intent(context, AdhanService::class.java)
      try {
        if (!AdhanGuard.serviceOn(context)) {
          context.stopService(intent)
        } else if (allowed(context)) {
          if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) context.startForegroundService(intent) else context.startService(intent)
        } else {
          Log.i(TAG, "service waits for the exact-alarm permission")
        }
      } catch (e: Exception) {
        // Not allowed from here: the next alarm, or opening the app, starts it.
        Log.w(TAG, "service not started", e)
      }
    }
  }
}
