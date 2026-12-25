package expo.modules.prayervibration

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.media.AudioManager
import android.media.VolumeProvider
import android.media.session.MediaSession
import android.media.session.PlaybackState
import android.os.Build
import android.util.Log
import android.view.KeyEvent

/**
 * Hears a button press while an alarm sounds or taps, so any of them stops it, the way a phone's own
 * alarm is stopped (Mohamed, 20 Dec for the taps, 25 Dec for the alarm's sound): volume up, volume
 * down, or a headset's button.
 *
 * - A media session with remote volume takes the presses while it is the active session, so the first
 *   press stops the alarm and leaves the phone's volume as it was.
 * - A press that still reaches the phone's own volume is caught from its broadcast.
 *
 * One press stops everything that is listening: the alarm before Maghrib and the evening azkar taps
 * may well start at the same minute. The power button is not among them: Android does not tell a
 * press from a screen that went dark by itself, and the alarm would cut itself off.
 */
class PressToStop(
  private val context: Context,
  private val name: String,
  /** Also a change of the ringer mode, and of any volume at all: fine for taps, too eager for an alarm's sound. */
  private val anyVolume: Boolean,
  private val onPress: () -> Unit,
) {
  private var session: MediaSession? = null
  private var registered = false
  private var startedAt = 0L

  private val volume = object : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
      // A volume change in the first moment may be the phone settling, not a press.
      if (System.currentTimeMillis() - startedAt <= GRACE_MS) return
      if (anyVolume || pressed(intent)) pressAll()
    }
  }

  /** Starts listening; again while listening, only the first moment starts over. */
  fun start() {
    startedAt = System.currentTimeMillis()
    if (!listening.contains(this)) listening.add(this)
    openSession()
    hearVolume()
  }

  fun stop() {
    listening.remove(this)
    if (registered) {
      try {
        context.unregisterReceiver(volume)
      } catch (_: Exception) {
      }
      registered = false
    }
    session?.let {
      try {
        it.isActive = false
        it.release()
      } catch (_: Exception) {
      }
    }
    session = null
  }

  private fun openSession() {
    if (session != null) return
    try {
      val s = MediaSession(context, name)
      s.setPlaybackToRemote(object : VolumeProvider(VolumeProvider.VOLUME_CONTROL_RELATIVE, 100, 50) {
        // 0 is the button let go, or the volume panel asking: only a step up or down is a press.
        override fun onAdjustVolume(direction: Int) {
          if (direction != 0) pressAll()
        }

        override fun onSetVolumeTo(volume: Int) = pressAll()
      })
      s.setCallback(object : MediaSession.Callback() {
        override fun onMediaButtonEvent(mediaButtonIntent: Intent): Boolean {
          @Suppress("DEPRECATION")
          val key = mediaButtonIntent.getParcelableExtra(Intent.EXTRA_KEY_EVENT) as? KeyEvent
          if (key?.action == KeyEvent.ACTION_DOWN) pressAll()
          return true
        }
      })
      s.setPlaybackState(PlaybackState.Builder().setState(PlaybackState.STATE_PLAYING, 0L, 1f).build())
      s.isActive = true
      session = s
    } catch (e: Exception) {
      Log.w(name, "no media session", e)
    }
  }

  private fun hearVolume() {
    if (registered) return
    try {
      val filter = IntentFilter().apply {
        addAction(VOLUME_CHANGED)
        if (anyVolume) addAction(AudioManager.RINGER_MODE_CHANGED_ACTION)
      }
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        context.registerReceiver(volume, filter, Context.RECEIVER_NOT_EXPORTED)
      } else {
        @Suppress("UnspecifiedRegisterReceiverFlag")
        context.registerReceiver(volume, filter)
      }
      registered = true
    } catch (e: Exception) {
      Log.w(name, "no volume receiver", e)
    }
  }

  /** The alarm's or the media's volume really moved: not the ringer's, which a night mode changes by itself. */
  private fun pressed(intent: Intent): Boolean {
    val stream = intent.getIntExtra(EXTRA_STREAM, -1)
    if (stream != AudioManager.STREAM_ALARM && stream != AudioManager.STREAM_MUSIC) return false
    return intent.getIntExtra(EXTRA_VALUE, -1) != intent.getIntExtra(EXTRA_PREVIOUS, -1)
  }

  companion object {
    private const val GRACE_MS = 1_500L
    /** Sent by the phone when a stream's volume is set (not in the public API, but sent by every Android). */
    private const val VOLUME_CHANGED = "android.media.VOLUME_CHANGED_ACTION"
    private const val EXTRA_STREAM = "android.media.EXTRA_VOLUME_STREAM_TYPE"
    private const val EXTRA_VALUE = "android.media.EXTRA_VOLUME_STREAM_VALUE"
    private const val EXTRA_PREVIOUS = "android.media.EXTRA_PREV_VOLUME_STREAM_VALUE"

    /** Everything a press stops now. Used on the main thread only. */
    private val listening = mutableListOf<PressToStop>()

    private fun pressAll() {
      for (l in listening.toList()) l.onPress()
    }
  }
}
