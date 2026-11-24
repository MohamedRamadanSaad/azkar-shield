package expo.modules.prayervibration

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class PrayerVibrationReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    when (intent.action) {
      PrayerVibrationScheduler.ACTION -> PrayerVibrationScheduler.vibrateIfMuted(context)
      Intent.ACTION_BOOT_COMPLETED, Intent.ACTION_MY_PACKAGE_REPLACED -> PrayerVibrationScheduler.restore(context)
    }
  }
}
