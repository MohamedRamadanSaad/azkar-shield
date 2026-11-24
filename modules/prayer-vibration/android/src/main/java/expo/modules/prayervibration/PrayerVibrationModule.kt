package expo.modules.prayervibration

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * JS entry point. The app passes the epoch-millisecond times of the prayer
 * alerts; at each one, if the phone is muted, the phone vibrates like an alarm.
 */
class PrayerVibrationModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("PrayerVibration")

    Function("schedule") { times: List<Double> ->
      PrayerVibrationScheduler.schedule(context, times.map { it.toLong() })
    }

    Function("cancel") {
      PrayerVibrationScheduler.schedule(context, emptyList())
    }

    Function("isMuted") {
      PrayerVibrationScheduler.isMuted(context)
    }
  }

  private val context
    get() = requireNotNull(appContext.reactContext) { "React context is not available" }
}
