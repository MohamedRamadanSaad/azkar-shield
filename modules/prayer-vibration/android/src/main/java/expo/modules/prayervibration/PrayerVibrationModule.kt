package expo.modules.prayervibration

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * JS entry point. The app passes the epoch-millisecond times of the prayer
 * alerts; at each one, if the phone is muted, the phone vibrates like an alarm.
 * It also arms the vibrating azkar reminders (AzkarNudge).
 */
class PrayerVibrationModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("PrayerVibration")

    // Keep why the app closed by itself, to offer it on the next launch (CrashLog).
    OnCreate {
      appContext.reactContext?.let { CrashLog.install(it) }
    }

    Function("crashReport") {
      CrashLog.install(context)
      CrashLog.report(context)
    }

    // «فحص الأذان»: whether the battery saver may hold the app back, and the system pages
    // that fix what blocks the adhan (no special permission needed for any of them).
    Function("batteryUnrestricted") {
      val pm = context.getSystemService(android.content.Context.POWER_SERVICE) as? android.os.PowerManager
      pm?.isIgnoringBatteryOptimizations(context.packageName) ?: true
    }

    Function("openSystemPage") { page: String, channel: String? ->
      val pkg = context.packageName
      val intent = when (page) {
        "notifications" -> android.content.Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS)
          .putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, pkg)
        "channel" -> android.content.Intent(android.provider.Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS)
          .putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, pkg)
          .putExtra(android.provider.Settings.EXTRA_CHANNEL_ID, channel ?: "")
        "battery" -> android.content.Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS)
          .setData(android.net.Uri.parse("package:$pkg"))
        else -> android.content.Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS)
          .setData(android.net.Uri.parse("package:$pkg"))
      }.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK)
      runCatching { context.startActivity(intent) }.isSuccess
    }

    Function("clearCrash") {
      CrashLog.clear(context)
    }

    Function("schedule") { times: List<Double> ->
      PrayerVibrationScheduler.schedule(context, times.map { it.toLong() })
    }

    Function("cancel") {
      PrayerVibrationScheduler.schedule(context, emptyList())
    }

    Function("isMuted") {
      PrayerVibrationScheduler.isMuted(context)
    }

    // The vibrating azkar reminder: a light tap each second from `at` until `until`.
    Function("scheduleNudges") { ats: List<Double>, untils: List<Double> ->
      AzkarNudge.schedule(context, ats.zip(untils).map { (at, until) -> at.toLong() to until.toLong() })
    }

    // The azkar were opened: stop, and drop every reminder that ends by `until`.
    Function("dismissNudges") { until: Double ->
      AzkarNudge.dismiss(context, until.toLong())
    }
  }

  private val context
    get() = requireNotNull(appContext.reactContext) { "React context is not available" }
}
