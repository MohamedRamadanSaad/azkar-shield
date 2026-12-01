package expo.modules.prayervibration

import android.app.ActivityManager
import android.app.ApplicationExitInfo
import android.content.Context
import android.os.Build
import android.util.Log
import androidx.annotation.RequiresApi
import java.io.File

/**
 * When the app closes by itself, keeps why, so the next launch can offer to send it.
 *
 * Two sources:
 * - every uncaught exception on any thread (Java and Kotlin crashes, and JavaScript errors,
 *   which React Native rethrows as native exceptions), written to a file before the app dies;
 * - Android's own record of the last exits (Android 11+), for native crashes, ANRs and the
 *   system killing the app, with the native trace when Android keeps one.
 * Each report is offered once.
 */
object CrashLog {
  private const val FILE = "last-crash.txt"
  private const val PREFS = "crash-log"
  private const val SEEN = "seen-exit"
  private const val MAX = 12000

  fun install(ctx: Context) {
    val app = ctx.applicationContext
    val prev = Thread.getDefaultUncaughtExceptionHandler()
    if (prev is Handler) return
    Thread.setDefaultUncaughtExceptionHandler(Handler(File(app.filesDir, FILE), prev))
  }

  private class Handler(val file: File, val prev: Thread.UncaughtExceptionHandler?) : Thread.UncaughtExceptionHandler {
    override fun uncaughtException(t: Thread, e: Throwable) {
      try {
        file.writeText("time ${System.currentTimeMillis()}\nthread ${t.name}\n${Log.getStackTraceString(e).take(MAX)}")
      } catch (_: Throwable) {
        // nothing more can be done while crashing
      }
      prev?.uncaughtException(t, e)
    }
  }

  /** The report of the last crash not offered yet, or null. */
  fun report(ctx: Context): String? {
    val parts = mutableListOf<String>()
    File(ctx.filesDir, FILE).takeIf { it.exists() }?.let { f ->
      runCatching { f.readText() }.getOrNull()?.let { parts.add(it) }
    }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) exit(ctx)?.let { parts.add(it) }
    if (parts.isEmpty()) return null
    val version = runCatching { ctx.packageManager.getPackageInfo(ctx.packageName, 0).versionName }.getOrNull()
    return "app $version, Android ${Build.VERSION.RELEASE} (SDK ${Build.VERSION.SDK_INT}), ${Build.MANUFACTURER} ${Build.MODEL}\n\n" +
      parts.joinToString("\n\n---\n\n")
  }

  /** The report was offered: do not offer it again. */
  fun clear(ctx: Context) {
    runCatching { File(ctx.filesDir, FILE).delete() }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      val last = exits(ctx).firstOrNull()?.timestamp ?: return
      ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putLong(SEEN, last).apply()
    }
  }

  @RequiresApi(Build.VERSION_CODES.R)
  private fun exits(ctx: Context): List<ApplicationExitInfo> {
    val am = ctx.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager ?: return emptyList()
    return runCatching { am.getHistoricalProcessExitReasons(ctx.packageName, 0, 5) }.getOrDefault(emptyList())
  }

  @RequiresApi(Build.VERSION_CODES.R)
  private fun exit(ctx: Context): String? {
    val seen = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getLong(SEEN, 0)
    val e = exits(ctx).firstOrNull { it.timestamp > seen && it.reason in BAD } ?: return null
    val trace = if (e.reason == ApplicationExitInfo.REASON_CRASH_NATIVE || e.reason == ApplicationExitInfo.REASON_ANR) {
      runCatching { e.traceInputStream?.bufferedReader()?.use { it.readText().take(MAX) } }.getOrNull()
    } else null
    return "exit ${name(e.reason)} at ${e.timestamp}, importance ${e.importance}, pss ${e.pss} kB\n${e.description ?: ""}" +
      (trace?.let { "\n$it" } ?: "")
  }

  private val BAD = setOf(
    ApplicationExitInfo.REASON_CRASH,
    ApplicationExitInfo.REASON_CRASH_NATIVE,
    ApplicationExitInfo.REASON_ANR,
    ApplicationExitInfo.REASON_LOW_MEMORY,
    ApplicationExitInfo.REASON_EXCESSIVE_RESOURCE_USAGE,
    ApplicationExitInfo.REASON_INITIALIZATION_FAILURE,
  )

  private fun name(r: Int) = when (r) {
    ApplicationExitInfo.REASON_CRASH -> "crash"
    ApplicationExitInfo.REASON_CRASH_NATIVE -> "native-crash"
    ApplicationExitInfo.REASON_ANR -> "anr"
    ApplicationExitInfo.REASON_LOW_MEMORY -> "low-memory"
    ApplicationExitInfo.REASON_EXCESSIVE_RESOURCE_USAGE -> "excessive-resources"
    ApplicationExitInfo.REASON_INITIALIZATION_FAILURE -> "init-failure"
    else -> "reason-$r"
  }
}
