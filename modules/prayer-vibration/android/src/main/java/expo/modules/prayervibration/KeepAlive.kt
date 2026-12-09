package expo.modules.prayervibration

import android.app.ActivityManager
import android.app.ApplicationExitInfo
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings

/**
 * Why an adhan may never sound on some phones (Mohamed, 8 Dec: «الأذان مش بيأذن إلا لما
 * التطبيق شغال في الخلفية»). Android keeps setAlarmClock() alarms while the app is closed, but
 * a force stop clears all of them until the app is opened again, and several makers force-stop
 * an app when it is swiped away from the recent apps (Xiaomi, Oppo, Realme, Vivo, Huawei,
 * Transsion) unless it is allowed to «auto start». This finds the maker, opens that maker's own
 * page where one is known, and tells the app when it was force-stopped since it last looked.
 */
object KeepAlive {
  private const val PREFS = "keep-alive"
  private const val SEEN = "seen-stop"

  fun maker(): String = (Build.MANUFACTURER ?: "").lowercase()

  /** Each maker's «auto start» / background launch page (they move between versions: tried in order). */
  private val AUTOSTART = listOf(
    "com.miui.securitycenter" to "com.miui.permcenter.autostart.AutoStartManagementActivity",
    "com.huawei.systemmanager" to "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity",
    "com.huawei.systemmanager" to "com.huawei.systemmanager.optimize.process.ProtectActivity",
    "com.hihonor.systemmanager" to "com.hihonor.systemmanager.startupmgr.ui.StartupNormalAppListActivity",
    "com.coloros.safecenter" to "com.coloros.safecenter.permission.startup.StartupAppListActivity",
    "com.coloros.safecenter" to "com.coloros.safecenter.startupapp.StartupAppListActivity",
    "com.oplus.safecenter" to "com.oplus.safecenter.permission.startup.StartupAppListActivity",
    "com.oppo.safe" to "com.oppo.safe.permission.startup.StartupAppListActivity",
    "com.vivo.permissionmanager" to "com.vivo.permissionmanager.activity.BgStartUpManagerActivity",
    "com.iqoo.secure" to "com.iqoo.secure.ui.phoneoptimize.AddWhiteListActivity",
    "com.transsion.phonemaster" to "com.cyin.himgr.autostart.AutoStartActivity",
    "com.asus.mobilemanager" to "com.asus.mobilemanager.autostart.AutoStartActivity",
    "com.letv.android.letvsafe" to "com.letv.android.letvsafe.AutobootManageActivity",
  )

  /** Opens the maker's auto-start page; false when this phone has none we know. */
  fun openAutostart(ctx: Context): Boolean {
    for ((pkg, cls) in AUTOSTART) {
      val intent = Intent().setComponent(ComponentName(pkg, cls)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      if (runCatching { ctx.startActivity(intent) }.isSuccess) return true
    }
    return false
  }

  /**
   * The app's own page in the phone's settings, where «Battery» → «Unrestricted» is. Mohamed (9 Dec):
   * the battery optimisation list did not show the app, because most phones list only the
   * optimised or the exempt apps until «All apps» is chosen. The app's page always has it.
   */
  fun openBatteryList(ctx: Context): Boolean {
    val app = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).setData(Uri.parse("package:${ctx.packageName}")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    if (runCatching { ctx.startActivity(app) }.isSuccess) return true
    val list = Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    return runCatching { ctx.startActivity(list) }.isSuccess
  }

  /**
   * When the app was last force-stopped (by the user, or by the phone on a swipe from recents),
   * after the last time this was acknowledged; 0 when not (or before Android 11, which keeps no record).
   *
   * Android records a plain swipe from recents with the same reason as a force stop
   * (REASON_USER_REQUESTED, described «remove task»). On most phones that swipe only ends the
   * process and the alarms stay, so it is not a stop (Mohamed, 9 Dec: the warning kept coming back).
   * Android 15 says outright whether this launch came out of the force-stopped state.
   */
  fun stoppedAt(ctx: Context): Long {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return 0
    val am = ctx.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager ?: return 0
    val seen = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getLong(SEEN, 0)
    val exits = runCatching { am.getHistoricalProcessExitReasons(ctx.packageName, 0, 10) }.getOrDefault(emptyList())
    // An app update also ends the process «at the user's request» on older Android: not a stop.
    val update = Regex("update|replace|install|pkg|package", RegexOption.IGNORE_CASE)
    val swipe = Regex("remove task", RegexOption.IGNORE_CASE)
    val stops = exits.filter {
      it.timestamp > seen && it.reason == ApplicationExitInfo.REASON_USER_REQUESTED && !update.containsMatchIn(it.description ?: "")
    }
    if (Build.VERSION.SDK_INT >= 35) {
      val forced = runCatching { am.getHistoricalProcessStartReasons(1).firstOrNull()?.wasForceStopped() }.getOrNull()
      if (forced != null) return if (forced) stops.firstOrNull()?.timestamp ?: 0 else 0
    }
    return stops.firstOrNull { !swipe.containsMatchIn(it.description ?: "") }?.timestamp ?: 0
  }

  fun ackStopped(ctx: Context, at: Long) {
    ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putLong(SEEN, at).apply()
  }
}
