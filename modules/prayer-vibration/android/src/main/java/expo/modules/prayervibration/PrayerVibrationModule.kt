package expo.modules.prayervibration

import android.app.Activity
import android.content.Intent
import android.media.RingtoneManager
import android.net.Uri
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * JS entry point. The app passes the epoch-millisecond times of the prayer
 * alerts; at each one, if the phone is muted, the phone vibrates like an alarm.
 * It also arms the vibrating azkar reminders (AzkarNudge).
 */
class PrayerVibrationModule : Module() {
  private var ringtonePromise: Promise? = null

  override fun definition() = ModuleDefinition {
    Name("PrayerVibration")

    // Keep why the app closed by itself, to offer it on the next launch (CrashLog).
    OnCreate {
      runCatching { (appContext.reactContext as? com.facebook.react.bridge.ReactContext)?.addExtraWindowEventListener(DarkBars) }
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

    // A contest's winner: his cup in a notification (CupNotice).
    Function("showCup") { json: String ->
      runCatching { CupNotice.show(context, json) }.getOrDefault(false)
    }

    Function("dismissCup") { id: String ->
      CupNotice.dismiss(context, id)
    }

    // A page of a library book, out of the source's PDF file (PdfPages); on a thread of their own, since a scanned page can take a second.
    AsyncFunction("pdfCount") { path: String, promise: Promise -> PdfPages.thread.execute { promise.resolve(PdfPages.count(path)) } }

    AsyncFunction("pdfPage") { path: String, page: Int, width: Int, out: String, promise: Promise ->
      PdfPages.thread.execute { promise.resolve(PdfPages.draw(path, page, width, out)) }
    }

    // This install's versionCode (the CI run number), for the forced update.
    Function("buildNumber") {
      runCatching {
        val info = context.packageManager.getPackageInfo(context.packageName, 0)
        if (android.os.Build.VERSION.SDK_INT >= 28) info.longVersionCode.toInt() else @Suppress("DEPRECATION") info.versionCode
      }.getOrDefault(0)
    }

    // The forced update: Play's own full-screen update over the app (Play In-App Updates). False when
    // Play has no newer version for this install (not from Play, or Play has not seen it yet): the app
    // then opens its store page instead.
    AsyncFunction("startUpdate") { promise: Promise ->
      val activity = appContext.currentActivity ?: run { promise.resolve(false); return@AsyncFunction }
      val manager = com.google.android.play.core.appupdate.AppUpdateManagerFactory.create(activity)
      manager.appUpdateInfo
        .addOnSuccessListener { info ->
          val availability = info.updateAvailability()
          val immediate = com.google.android.play.core.install.model.AppUpdateType.IMMEDIATE
          val ready = availability == com.google.android.play.core.install.model.UpdateAvailability.DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS ||
            (availability == com.google.android.play.core.install.model.UpdateAvailability.UPDATE_AVAILABLE && info.isUpdateTypeAllowed(immediate))
          if (!ready) {
            promise.resolve(false)
          } else {
            val started = runCatching {
              manager.startUpdateFlow(info, activity, com.google.android.play.core.appupdate.AppUpdateOptions.newBuilder(immediate).build())
            }.isSuccess
            promise.resolve(started)
          }
        }
        .addOnFailureListener { promise.resolve(false) }
    }

    // «تحديث متاح» (Mohamed, 16 Dec): the versionCode Play offers this install, or 0 when it has none
    // newer (or the app did not come from Play). Each user sees only what their track has.
    AsyncFunction("availableUpdate") { promise: Promise ->
      val manager = com.google.android.play.core.appupdate.AppUpdateManagerFactory.create(context)
      manager.appUpdateInfo
        .addOnSuccessListener { info ->
          val open = info.updateAvailability() == com.google.android.play.core.install.model.UpdateAvailability.UPDATE_AVAILABLE ||
            info.updateAvailability() == com.google.android.play.core.install.model.UpdateAvailability.DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS
          promise.resolve(if (open) info.availableVersionCode() else 0)
        }
        .addOnFailureListener { promise.resolve(0) }
    }

    // Phones that force-stop the app when it is swiped away (KeepAlive.kt).
    Function("deviceMaker") {
      KeepAlive.maker()
    }

    Function("openAutostart") {
      KeepAlive.openAutostart(context)
    }

    Function("openBatteryList") {
      KeepAlive.openBatteryList(context)
    }

    Function("stoppedAt") {
      KeepAlive.stoppedAt(context).toDouble()
    }

    Function("ackStopped") { at: Double ->
      KeepAlive.ackStopped(context, at.toLong())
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

    // A strong vibration from the app itself (the tasbih, a completed dhikr): see Buzz.
    Function("buzz") { kind: String ->
      Buzz.play(context, Buzz.named(kind), Buzz.amplitudeOf(kind))
    }

    Function("isMuted") {
      PrayerVibrationScheduler.isMuted(context)
    }

    // The vibrating azkar reminder: a light tap each second from `at` until `until`.
    // Pre-prayer alarms and custom adhan playback (AlarmSound): a JSON array of items.
    Function("scheduleAlarms") { json: String ->
      appContext.reactContext?.let { AlarmSound.schedule(it, json) }
    }

    Function("playSound") { json: String ->
      appContext.reactContext?.let { AlarmSoundService.play(it, json) }
    }

    // «صامت وقت الصلاة»: the windows the phone is silent in; empty lists turn it off (SilentTime).
    Function("scheduleSilence") { froms: List<Double>, tos: List<Double> ->
      SilentTime.schedule(context, froms.zip(tos).map { (from, to) -> from.toLong() to to.toLong() })
    }

    Function("canSilence") {
      SilentTime.allowed(context)
    }

    Function("openSilenceSettings") {
      runCatching { SilentTime.openSettings(context) }.isSuccess
    }

    // «إظهار شاشة الأذان»: alarms that bring the adhan screen up at each adhan ([] clears them).
    Function("scheduleAdhanScreens") { json: String ->
      AdhanScreen.schedule(context, json)
    }

    // The whole list of the coming two months, and «خدمة الأذان» on or off (AdhanGuard, AdhanService).
    Function("setGuard") { json: String ->
      AdhanGuard.set(context.applicationContext, json)
    }

    // The last moment an adhan is held for (epoch ms, 0 for none).
    Function("guardUntil") {
      AdhanGuard.until(context).toDouble()
    }

    // How the last adhan came (its JSON), or null.
    Function("lastAdhan") {
      AdhanGuard.last(context)
    }

    Function("serviceRunning") {
      AdhanService.running
    }

    Function("testAdhanScreen") { json: String ->
      AdhanScreen.test(context, json)
    }

    Function("canFullScreen") {
      AdhanScreen.canFullScreen(context)
    }

    Function("openFullScreenSettings") {
      try {
        AdhanScreen.openFullScreenSettings(context)
        true
      } catch (_: Exception) {
        false
      }
    }

    // While the adhan screen is up: over the lock screen, and its notification gone.
    Function("adhanScreenShown") { shown: Boolean ->
      if (shown) AdhanScreen.dismiss(context)
      val activity = appContext.currentActivity ?: return@Function false
      activity.runOnUiThread { AdhanScreen.showOverLock(activity, shown) }
      true
    }

    // The adhan screen keeps the phone awake while the adhan sounds (a store review, 16 Dec: the
    // screen went dark about 30 seconds in). Cleared as soon as it ends, is stopped or the screen closes.
    Function("keepScreenOn") { on: Boolean ->
      val activity = appContext.currentActivity ?: return@Function false
      activity.runOnUiThread {
        val flag = android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
        if (on) activity.window.addFlags(flag) else activity.window.clearFlags(flag)
      }
      true
    }

    // «وضع التركيز»: the dark goes under the phone's own bars as well (DarkBars.kt).
    Function("darkBars") {
      val activity = appContext.currentActivity ?: return@Function false
      activity.runOnUiThread { runCatching { DarkBars.dim() } }
      true
    }

    // What the alarm service is playing now (its item JSON), or null.
    Function("playingAlarm") {
      AlarmSoundService.current
    }

    Function("stopSound") {
      appContext.reactContext?.let { AlarmSoundService.stop(it) }
    }

    // The system ringtone picker; resolves to {uri, title} or null when dismissed.
    AsyncFunction("pickRingtone") { current: String?, promise: Promise ->
      val activity = appContext.currentActivity ?: run { promise.resolve(null); return@AsyncFunction }
      ringtonePromise?.resolve(null)
      ringtonePromise = promise
      val intent = Intent(RingtoneManager.ACTION_RINGTONE_PICKER)
        .putExtra(RingtoneManager.EXTRA_RINGTONE_TYPE, RingtoneManager.TYPE_ALL)
        .putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_SILENT, false)
        .putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_DEFAULT, true)
        .putExtra(RingtoneManager.EXTRA_RINGTONE_TITLE, "اختر الرنة")
      if (!current.isNullOrEmpty()) intent.putExtra(RingtoneManager.EXTRA_RINGTONE_EXISTING_URI, Uri.parse(current))
      try {
        activity.startActivityForResult(intent, RINGTONE_REQUEST)
      } catch (e: Exception) {
        ringtonePromise = null
        promise.resolve(null)
      }
    }

    OnActivityResult { _, payload ->
      if (payload.requestCode != RINGTONE_REQUEST) return@OnActivityResult
      val promise = ringtonePromise ?: return@OnActivityResult
      ringtonePromise = null
      val uri: Uri? = if (payload.resultCode == Activity.RESULT_OK) {
        @Suppress("DEPRECATION")
        payload.data?.getParcelableExtra(RingtoneManager.EXTRA_RINGTONE_PICKED_URI)
      } else null
      if (uri == null) {
        promise.resolve(null)
      } else {
        val title = try {
          appContext.reactContext?.let { RingtoneManager.getRingtone(it, uri)?.getTitle(it) }
        } catch (_: Exception) {
          null
        }
        promise.resolve(mapOf("uri" to uri.toString(), "title" to (title ?: "")))
      }
    }

    Function("scheduleNudges") { ats: List<Double>, untils: List<Double> ->
      AzkarNudge.schedule(context, ats.zip(untils).map { (at, until) -> at.toLong() to until.toLong() })
    }

    // The azkar were opened: stop, and drop every reminder that ends by `until`.
    Function("dismissNudges") { until: Double ->
      AzkarNudge.dismiss(context, until.toLong())
    }

    // The words of the vibrating reminder's own notification, in the app's language (20 Dec).
    Function("setNudgeTexts") { json: String ->
      AzkarNudge.setTexts(context, json)
    }

    // The session whose taps are under way now (its end, epoch ms), or 0: the app then opens on
    // that session's azkar from any route (Mohamed, 20 Dec).
    Function("activeNudge") {
      AzkarNudge.activeUntil(context).toDouble()
    }
  }

  private val context
    get() = requireNotNull(appContext.reactContext) { "React context is not available" }

  companion object {
    private const val RINGTONE_REQUEST = 0x5c10
  }
}
