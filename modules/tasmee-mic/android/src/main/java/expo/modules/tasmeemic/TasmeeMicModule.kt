package expo.modules.tasmeemic

import android.Manifest
import android.content.pm.PackageManager
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.util.Base64
import androidx.core.content.ContextCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.nio.ByteBuffer
import java.nio.ByteOrder

/**
 * «التسميع»: the microphone as raw 16 kHz mono PCM for the on-device recitation engine (Tilawa).
 * Nothing is saved or sent: each 100 ms chunk goes to JS as base64 little-endian 16-bit samples,
 * with its level, and is dropped. Recording runs only between start() and stop(); the app asks
 * for the microphone permission itself, when the reader starts.
 */
class TasmeeMicModule : Module() {
  private var record: AudioRecord? = null
  private var reader: Thread? = null
  @Volatile private var running = false

  override fun definition() = ModuleDefinition {
    Name("TasmeeMic")
    Events("onPcm", "onMicError")

    Function("granted") {
      val ctx = appContext.reactContext ?: return@Function false
      ContextCompat.checkSelfPermission(ctx, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
    }

    Function("start") { sampleRate: Int ->
      startRecording(sampleRate)
    }

    Function("stop") {
      stopRecording()
    }

    OnDestroy {
      stopRecording()
    }
  }

  private fun startRecording(rate: Int): Boolean {
    if (running) return true
    val ctx = appContext.reactContext ?: return false
    if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) return false
    val min = AudioRecord.getMinBufferSize(rate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT)
    if (min <= 0) return false
    val chunk = rate / 10 // 100 ms
    val rec = try {
      @Suppress("MissingPermission")
      AudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION, rate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, maxOf(min, chunk * 2 * 4))
    } catch (e: Exception) {
      sendEvent("onMicError", mapOf("message" to (e.message ?: "AudioRecord")))
      return false
    }
    if (rec.state != AudioRecord.STATE_INITIALIZED) {
      rec.release()
      return false
    }
    record = rec
    running = true
    rec.startRecording()
    reader = Thread {
      val buf = ShortArray(chunk)
      val bytes = ByteBuffer.allocate(chunk * 2).order(ByteOrder.LITTLE_ENDIAN)
      while (running) {
        val n = rec.read(buf, 0, chunk)
        if (n <= 0) {
          if (n < 0) {
            sendEvent("onMicError", mapOf("message" to "read $n"))
            break
          }
          continue
        }
        bytes.clear()
        var sum = 0.0
        for (i in 0 until n) {
          bytes.putShort(buf[i])
          val v = buf[i] / 32768.0
          sum += v * v
        }
        val rms = Math.sqrt(sum / n)
        val db = if (rms > 0) 20 * Math.log10(rms) else -120.0
        sendEvent("onPcm", mapOf("data" to Base64.encodeToString(bytes.array(), 0, n * 2, Base64.NO_WRAP), "rate" to rate, "db" to db))
      }
    }.apply { name = "TasmeeMic"; start() }
    return true
  }

  private fun stopRecording() {
    running = false
    reader?.join(500)
    reader = null
    record?.let {
      try { it.stop() } catch (_: Exception) {}
      it.release()
    }
    record = null
  }
}
