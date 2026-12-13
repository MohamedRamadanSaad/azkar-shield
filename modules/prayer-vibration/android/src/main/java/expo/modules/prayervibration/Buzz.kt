package expo.modules.prayervibration

import android.content.Context
import android.media.AudioAttributes
import android.os.Build
import android.os.VibrationAttributes
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager

/**
 * Every vibration of the app, strong (Mohamed, 13 Dec: «الاهتزاز في كله يكون تقيل»): full amplitude,
 * and with alarm usage, which the mute switch, the notification-vibration setting and a weak
 * notification intensity do not soften.
 */
object Buzz {
  /** At a prayer, at sunrise and at a reminder: four long, firm pulses (about five seconds). */
  val ALERT = longArrayOf(0, 900, 300, 900, 300, 900, 300, 1400)
  /** In the app: one count of the tasbih, a dhikr completed, every chosen interval, a round done. */
  val TAP = longArrayOf(0, 45)
  val DONE = longArrayOf(0, 260, 110, 260)
  val INTERVAL = longArrayOf(0, 420, 150, 420)
  val ROUND = longArrayOf(0, 500, 150, 500, 150, 500)

  fun named(kind: String): LongArray = when (kind) {
    "tap" -> TAP
    "done" -> DONE
    "interval" -> INTERVAL
    "round" -> ROUND
    else -> ALERT
  }

  fun vibrator(context: Context): Vibrator? {
    val v = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      (context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager).defaultVibrator
    } else {
      @Suppress("DEPRECATION")
      context.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
    }
    return if (v.hasVibrator()) v else null
  }

  /** Plays `timings` (off, on, off, on…) with every "on" at full strength. */
  fun play(context: Context, timings: LongArray) {
    val v = vibrator(context) ?: return
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
      @Suppress("DEPRECATION")
      v.vibrate(timings, -1)
      return
    }
    val amplitudes = IntArray(timings.size) { i -> if (i % 2 == 1) 255 else 0 }
    val effect = if (v.hasAmplitudeControl()) VibrationEffect.createWaveform(timings, amplitudes, -1) else VibrationEffect.createWaveform(timings, -1)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      v.vibrate(effect, VibrationAttributes.createForUsage(VibrationAttributes.USAGE_ALARM))
    } else {
      @Suppress("DEPRECATION")
      v.vibrate(effect, AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build())
    }
  }
}
