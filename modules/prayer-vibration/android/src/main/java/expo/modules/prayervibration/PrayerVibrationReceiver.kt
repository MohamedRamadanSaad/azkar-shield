package expo.modules.prayervibration

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class PrayerVibrationReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    when (intent.action) {
      PrayerVibrationScheduler.ACTION -> PrayerVibrationScheduler.vibrate(context)
      AzkarNudge.ACTION_START, AzkarNudge.ACTION_CONTINUE -> AzkarNudge.onAlarm(context, intent.getLongExtra(AzkarNudge.EXTRA_UNTIL, 0L))
      AzkarNudge.ACTION_STOP_USER -> {
        AzkarNudge.stopByUser(context, intent.getLongExtra(AzkarNudge.EXTRA_UNTIL, 0L))
        // The reminder's own delete intent, if it had one (expo-notifications' bookkeeping).
        try {
          @Suppress("DEPRECATION")
          (intent.getParcelableExtra(AzkarNudge.EXTRA_CHAIN) as? android.app.PendingIntent)?.send()
        } catch (_: Exception) {
        }
      }
      AlarmSound.ACTION -> AlarmSound.onAlarm(context, intent.getStringExtra(AlarmSound.EXTRA_ITEM))
      // The guard may watch for some seconds: the system is told when it ends.
      AdhanGuard.ACTION -> {
        AdhanService.sync(context)
        AdhanGuard.onTime(context.applicationContext, goAsync())
      }
      AdhanScreen.ACTION -> AdhanScreen.onAlarm(context, intent.getStringExtra(AdhanScreen.EXTRA_ITEM))
      SilentTime.ACTION_START -> SilentTime.onStart(context, intent.getLongExtra(SilentTime.EXTRA_UNTIL, 0L))
      SilentTime.ACTION_END -> SilentTime.giveBack(context)
      Intent.ACTION_TIME_CHANGED, Intent.ACTION_TIMEZONE_CHANGED -> AdhanGuard.restore(context.applicationContext)
      Intent.ACTION_BOOT_COMPLETED, Intent.ACTION_MY_PACKAGE_REPLACED, QUICKBOOT, HTC_QUICKBOOT, EXACT_CHANGED -> {
        // First: whatever the others meet, the adhan is armed.
        AdhanGuard.restore(context.applicationContext)
        PrayerVibrationScheduler.restore(context)
        AzkarNudge.restore(context)
        AlarmSound.restore(context)
        AdhanScreen.restore(context)
        SilentTime.restore(context)
      }
    }
  }

  private companion object {
    const val QUICKBOOT = "android.intent.action.QUICKBOOT_POWERON"
    const val HTC_QUICKBOOT = "com.htc.intent.action.QUICKBOOT_POWERON"
    const val EXACT_CHANGED = "android.app.action.SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED"
  }
}
