package expo.modules.tasmeemic

import android.Manifest
import android.content.ContentValues
import android.content.pm.PackageManager
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaFormat
import android.media.MediaMuxer
import android.media.MediaRecorder
import android.util.Base64
import android.util.Log
import androidx.core.content.ContextCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.io.RandomAccessFile
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

/** Logcat tag for failures that the module otherwise turns into a quiet false or null. */
private const val TAG = "TasmeeMic"

/**
 * «التسميع»: the microphone as raw 16 kHz mono PCM for the on-device recitation engine (Tilawa).
 * Each 100 ms chunk goes to JS as base64 little-endian 16-bit samples, with its level. Recording
 * runs only between start() and stop(); the app asks for the microphone permission itself, when
 * the reader starts.
 *
 * Keeping a recording (Mohamed, 18 Dec, design أ: «تسجيلات التسميع»), only when the reader agreed:
 * beginFile(path) writes the same samples to a WAV file in the app's private folder until endFile(),
 * across pauses (the microphone stops and starts again, the file stays open). Nothing is sent
 * anywhere. exportAudio copies a kept file to Download/<folder> through MediaStore (Android 10 and
 * later, no storage permission); on older phones it returns null and the app offers sharing.
 */
class TasmeeMicModule : Module() {
  private var record: AudioRecord? = null
  private var reader: Thread? = null
  @Volatile private var running = false
  private val fileLock = Any()
  private var wav: RandomAccessFile? = null
  private var wavBytes = 0L
  private var wavRate = 16000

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

    // The recordings' folder: the app's no-backup files, so Android's Auto Backup never copies a
    // reader's voice to his cloud account (the policy says they stay on the phone).
    Function("privateDir") {
      appContext.reactContext?.noBackupFilesDir?.absolutePath
    }

    Function("beginFile") { path: String ->
      beginFile(path)
    }

    Function("endFile") {
      endFile()
    }

    AsyncFunction("exportAudio") { path: String, name: String, folder: String ->
      exportAudio(path, name, folder)
    }

    // A kept WAV as AAC in .m4a (Mohamed, 20 Dec: «حجمه كبير شوية في التخزين»): about 0.24 MB a minute
    // instead of 1.9. The WAV stays the engine's and the recording's while the tasmee runs.
    AsyncFunction("encodeM4a") { src: String, dst: String ->
      encodeM4a(src, dst)
    }

    // A copy in the app's cache, the one folder the share sheet's file provider reaches (the recordings
    // sit in the no-backup folder, which it cannot serve: sharing failed, Mohamed, 20 Dec).
    AsyncFunction("shareCopy") { path: String, name: String ->
      shareCopy(path, name)
    }

    // A text file in the no-backup folder, where expo-file-system cannot create one (the test builds'
    // diagnostic log beside a recording, or alone when none was kept).
    Function("writeText") { path: String, text: String ->
      try {
        val f = File(path)
        f.parentFile?.mkdirs()
        f.writeText(text)
        true
      } catch (e: Exception) {
        Log.w(TAG, "writing a text file failed", e)
        false
      }
    }

    // A kept recording (.m4a or .wav) as raw 16-bit little-endian mono PCM in `dst`, for listening to it
    // again with the engine («حدِّد مواضع الملاحظات», Mohamed 20 Dec). Returns the sample rate, or 0.
    AsyncFunction("decodeToPcm") { src: String, dst: String ->
      decodeToPcm(src, dst)
    }

    // Several files in one zip in that same cache folder (the test builds' «تصدير التشخيص»).
    AsyncFunction("zipToShare") { paths: List<String>, names: List<String>, name: String ->
      zipToShare(paths, names, name)
    }

    OnDestroy {
      stopRecording()
      endFile()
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
        synchronized(fileLock) {
          val f = wav
          if (f != null) {
            try {
              f.write(bytes.array(), 0, n * 2)
              wavBytes += n * 2
            } catch (e: Exception) {
              Log.w(TAG, "writing the recording failed (disk full?)", e)
              // A full disk: the recording ends here; the recitation goes on.
              closeWav()
            }
          }
        }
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

  private fun header(f: RandomAccessFile, dataBytes: Long, rate: Int) {
    val h = ByteBuffer.allocate(44).order(ByteOrder.LITTLE_ENDIAN)
    h.put("RIFF".toByteArray()).putInt((36 + dataBytes).toInt()).put("WAVE".toByteArray())
    h.put("fmt ".toByteArray()).putInt(16).putShort(1).putShort(1).putInt(rate).putInt(rate * 2).putShort(2).putShort(16)
    h.put("data".toByteArray()).putInt(dataBytes.toInt())
    f.seek(0)
    f.write(h.array())
  }

  private fun beginFile(path: String): Boolean {
    synchronized(fileLock) {
      closeWav()
      return try {
        val file = File(path)
        file.parentFile?.mkdirs()
        // The timeline beside it, made here: expo-file-system will write into it but cannot create a
        // file in the no-backup folder (it allows creating only in the app's files and cache).
        if (path.endsWith(".wav")) {
          val side = File(path.removeSuffix(".wav") + ".json")
          if (!side.exists()) side.writeText("[]")
        }
        val f = RandomAccessFile(file, "rw")
        f.setLength(0)
        wavRate = 16000
        header(f, 0, wavRate)
        wav = f
        wavBytes = 0
        true
      } catch (e: Exception) {
        Log.w(TAG, "starting the recording file failed", e)
        false
      }
    }
  }

  private fun closeWav() {
    val f = wav ?: return
    wav = null
    try {
      header(f, wavBytes, wavRate)
    } catch (e: Exception) {
      Log.w(TAG, "writing the WAV header failed", e)
    }
    try { f.close() } catch (_: Exception) {}
  }

  /** Ends the kept recording; its length in milliseconds (0 when none). */
  private fun endFile(): Double {
    synchronized(fileLock) {
      if (wav == null) return 0.0
      val ms = wavBytes * 1000.0 / (wavRate * 2)
      closeWav()
      return ms
    }
  }

  private fun shareDir(): File? {
    val ctx = appContext.reactContext ?: return null
    val d = File(ctx.cacheDir, "tasmee-share")
    // Only the latest share is kept: what was shared before goes.
    d.listFiles()?.forEach { it.delete() }
    d.mkdirs()
    return d
  }

  private fun shareCopy(path: String, name: String): String? {
    return try {
      val src = File(path)
      if (!src.exists()) return null
      val out = File(shareDir() ?: return null, name)
      src.inputStream().use { i -> out.outputStream().use { o -> i.copyTo(o) } }
      out.absolutePath
    } catch (e: Exception) {
      Log.w(TAG, "copying the recording for sharing failed", e)
      null
    }
  }

  private fun zipToShare(paths: List<String>, names: List<String>, name: String): String? {
    return try {
      val out = File(shareDir() ?: return null, name)
      ZipOutputStream(out.outputStream()).use { zip ->
        for (i in paths.indices) {
          val f = File(paths[i])
          if (!f.exists()) continue
          zip.putNextEntry(ZipEntry(names.getOrNull(i) ?: f.name))
          f.inputStream().use { it.copyTo(zip) }
          zip.closeEntry()
        }
      }
      out.absolutePath
    } catch (e: Exception) {
      Log.w(TAG, "zipping files to share failed", e)
      null
    }
  }

  /**
   * A recording as raw 16-bit little-endian mono PCM: a WAV's samples copied after its header, an .m4a
   * decoded with the phone's AAC decoder (stereo, if ever, mixed down to mono). The sample rate, or 0 when
   * the phone cannot (the partial output is deleted).
   */
  private fun decodeToPcm(src: String, dst: String): Int {
    val input = File(src)
    val out = File(dst)
    if (!input.exists()) return 0
    out.parentFile?.mkdirs()
    if (src.endsWith(".wav")) {
      return try {
        RandomAccessFile(input, "r").use { raf ->
          if (raf.length() <= 44) return 0
          val head = ByteArray(44)
          raf.readFully(head)
          val rate = ByteBuffer.wrap(head, 24, 4).order(ByteOrder.LITTLE_ENDIAN).int.takeIf { it in 8000..48000 } ?: 16000
          out.outputStream().buffered().use { o ->
            val buf = ByteArray(65536)
            while (true) {
              val n = raf.read(buf)
              if (n <= 0) break
              o.write(buf, 0, n)
            }
          }
          rate
        }
      } catch (e: Exception) {
        Log.w(TAG, "reading the WAV failed", e)
        out.delete()
        0
      }
    }
    val extractor = android.media.MediaExtractor()
    var codec: MediaCodec? = null
    return try {
      extractor.setDataSource(input.absolutePath)
      var track = -1
      for (i in 0 until extractor.trackCount) {
        val mime = extractor.getTrackFormat(i).getString(MediaFormat.KEY_MIME) ?: continue
        if (mime.startsWith("audio/")) { track = i; break }
      }
      if (track < 0) throw IllegalStateException("no audio track")
      extractor.selectTrack(track)
      val format = extractor.getTrackFormat(track)
      var rate = format.getInteger(MediaFormat.KEY_SAMPLE_RATE)
      var channels = if (format.containsKey(MediaFormat.KEY_CHANNEL_COUNT)) format.getInteger(MediaFormat.KEY_CHANNEL_COUNT) else 1
      val c = MediaCodec.createDecoderByType(format.getString(MediaFormat.KEY_MIME)!!)
      codec = c
      c.configure(format, null, null, 0)
      c.start()
      val info = MediaCodec.BufferInfo()
      var inputDone = false
      var outputDone = false
      var idle = 0
      out.outputStream().buffered().use { o ->
        while (!outputDone) {
          if (!inputDone) {
            val i = c.dequeueInputBuffer(10000)
            if (i >= 0) {
              val ib = c.getInputBuffer(i) ?: throw IllegalStateException("input")
              val n = extractor.readSampleData(ib, 0)
              if (n < 0) {
                c.queueInputBuffer(i, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
                inputDone = true
              } else {
                c.queueInputBuffer(i, 0, n, extractor.sampleTime, 0)
                extractor.advance()
              }
            }
          }
          val oi = c.dequeueOutputBuffer(info, 10000)
          if (oi == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
            val f = c.outputFormat
            rate = f.getInteger(MediaFormat.KEY_SAMPLE_RATE)
            channels = if (f.containsKey(MediaFormat.KEY_CHANNEL_COUNT)) f.getInteger(MediaFormat.KEY_CHANNEL_COUNT) else channels
          } else if (oi >= 0) {
            val ob = c.getOutputBuffer(oi)
            if (ob != null && info.size > 0) {
              ob.position(info.offset)
              ob.limit(info.offset + info.size)
              val shorts = ob.order(ByteOrder.LITTLE_ENDIAN).asShortBuffer()
              val frames = shorts.remaining() / maxOf(1, channels)
              val bytes = ByteArray(frames * 2)
              for (k in 0 until frames) {
                var sum = 0
                for (ch in 0 until channels) sum += shorts.get(k * channels + ch).toInt()
                val v = (sum / maxOf(1, channels)).toShort().toInt()
                bytes[2 * k] = (v and 0xff).toByte()
                bytes[2 * k + 1] = ((v shr 8) and 0xff).toByte()
              }
              o.write(bytes)
            }
            c.releaseOutputBuffer(oi, false)
            if ((info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) outputDone = true
            idle = 0
          } else if (inputDone && ++idle > 500) {
            // A decoder that never says it has finished: what it gave is kept (5 s with nothing more).
            outputDone = true
          }
        }
      }
      c.stop()
      c.release()
      codec = null
      extractor.release()
      if (out.length() == 0L) throw IllegalStateException("empty")
      rate
    } catch (e: Exception) {
      Log.w(TAG, "decoding the recording failed", e)
      try { codec?.release() } catch (_: Exception) {}
      try { extractor.release() } catch (_: Exception) {}
      out.delete()
      0
    }
  }

  /** 16-bit mono WAV to AAC-LC in an MP4 (.m4a) at 32 kbit/s; false (the WAV kept) when the phone cannot. */
  private fun encodeM4a(src: String, dst: String): Boolean {
    val input = File(src)
    if (!input.exists() || input.length() <= 44) return false
    val part = File("$dst.part")
    var codec: MediaCodec? = null
    var muxer: MediaMuxer? = null
    var muxing = false
    return try {
      RandomAccessFile(input, "r").use { raf ->
        val head = ByteArray(44)
        raf.readFully(head)
        val rate = ByteBuffer.wrap(head, 24, 4).order(ByteOrder.LITTLE_ENDIAN).int.takeIf { it in 8000..48000 } ?: 16000
        val format = MediaFormat.createAudioFormat(MediaFormat.MIMETYPE_AUDIO_AAC, rate, 1).apply {
          setInteger(MediaFormat.KEY_AAC_PROFILE, MediaCodecInfo.CodecProfileLevel.AACObjectLC)
          setInteger(MediaFormat.KEY_BIT_RATE, 32000)
          setInteger(MediaFormat.KEY_MAX_INPUT_SIZE, 16384)
        }
        val c = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_AUDIO_AAC)
        codec = c
        c.configure(format, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
        c.start()
        val m = MediaMuxer(part.absolutePath, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)
        muxer = m
        var track = -1
        val info = MediaCodec.BufferInfo()
        val buf = ByteArray(8192)
        var samples = 0L
        var inputDone = false
        var outputDone = false
        while (!outputDone) {
          if (!inputDone) {
            val i = c.dequeueInputBuffer(10000)
            if (i >= 0) {
              val ib = c.getInputBuffer(i) ?: throw IllegalStateException("input")
              ib.clear()
              val want = minOf(ib.remaining(), buf.size) and 1.inv()
              val n = raf.read(buf, 0, want)
              val pts = samples * 1_000_000L / rate
              if (n <= 0) {
                c.queueInputBuffer(i, 0, 0, pts, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
                inputDone = true
              } else {
                ib.put(buf, 0, n)
                samples += n / 2
                c.queueInputBuffer(i, 0, n, pts, 0)
              }
            }
          }
          val o = c.dequeueOutputBuffer(info, 10000)
          if (o == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
            track = m.addTrack(c.outputFormat)
            m.start()
            muxing = true
          } else if (o >= 0) {
            val ob = c.getOutputBuffer(o)
            if (info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG != 0) info.size = 0
            if (ob != null && info.size > 0 && muxing) {
              ob.position(info.offset)
              ob.limit(info.offset + info.size)
              m.writeSampleData(track, ob, info)
            }
            c.releaseOutputBuffer(o, false)
            if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) outputDone = true
          }
        }
      }
      codec?.stop()
      codec?.release()
      codec = null
      if (muxing) muxer?.stop()
      muxer?.release()
      muxer = null
      if (!muxing || part.length() == 0L) throw IllegalStateException("empty")
      val out = File(dst)
      if (out.exists()) out.delete()
      part.renameTo(out)
    } catch (e: Exception) {
      Log.w(TAG, "compressing the recording failed", e)
      try { codec?.release() } catch (_: Exception) {}
      try { if (muxing) muxer?.stop() } catch (_: Exception) {}
      try { muxer?.release() } catch (_: Exception) {}
      part.delete()
      false
    }
  }

  private fun exportAudio(path: String, name: String, folder: String): String? {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return null
    val ctx = appContext.reactContext ?: return null
    val resolver = ctx.contentResolver
    // Download, not Music (Islamic review, 18 Dec): a recitation is kept as a file, never among songs.
    val values = ContentValues().apply {
      put(MediaStore.MediaColumns.DISPLAY_NAME, name)
      put(MediaStore.MediaColumns.MIME_TYPE, if (path.endsWith(".m4a")) "audio/mp4" else "audio/wav")
      put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/" + folder)
      put(MediaStore.MediaColumns.IS_PENDING, 1)
    }
    val uri = resolver.insert(MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), values) ?: return null
    return try {
      resolver.openOutputStream(uri)?.use { out -> File(path).inputStream().use { it.copyTo(out) } } ?: throw IllegalStateException("no stream")
      values.clear()
      values.put(MediaStore.MediaColumns.IS_PENDING, 0)
      resolver.update(uri, values, null, null)
      uri.toString()
    } catch (e: Exception) {
      try { resolver.delete(uri, null, null) } catch (_: Exception) {}
      null
    }
  }
}
