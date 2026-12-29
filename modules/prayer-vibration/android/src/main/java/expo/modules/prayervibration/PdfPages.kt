package expo.modules.prayervibration

import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.pdf.PdfRenderer
import android.os.ParcelFileDescriptor
import java.io.File
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors

/**
 * The pages of a book of the library, drawn from the source's own PDF file with Android's PdfRenderer (29 Dec 2026).
 * One file is open at a time, and one page is drawn at a time: the renderer allows no more.
 */
object PdfPages {
  val thread: ExecutorService = Executors.newSingleThreadExecutor()
  private var path: String? = null
  private var file: ParcelFileDescriptor? = null
  private var renderer: PdfRenderer? = null

  private fun close() {
    runCatching { renderer?.close() }
    runCatching { file?.close() }
    renderer = null
    file = null
    path = null
  }

  private fun open(at: String): PdfRenderer {
    renderer?.let { if (path == at) return it }
    close()
    val f = ParcelFileDescriptor.open(File(at), ParcelFileDescriptor.MODE_READ_ONLY)
    try {
      return PdfRenderer(f).also {
        file = f
        renderer = it
        path = at
      }
    } catch (e: Throwable) {
      runCatching { f.close() }
      throw e
    }
  }

  /** How many pages the file has; 0 when it cannot be read. */
  @Synchronized
  fun count(at: String): Int = runCatching { open(at).pageCount }.getOrDefault(0)

  /** Draws page [n] (from 1), [width] pixels wide, into [out]. False when it cannot be drawn. */
  @Synchronized
  fun draw(at: String, n: Int, width: Int, out: String): Boolean = try {
    val r = open(at)
    if (n < 1 || n > r.pageCount) false else {
      val page = r.openPage(n - 1)
      val bitmap = try {
        val w = width.coerceIn(200, 2400)
        val h = (w.toLong() * page.height / page.width).toInt().coerceIn(1, 5000)
        // Android's renderer leaves what the page does not paint see-through: the paper is white.
        Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888).also { b ->
          b.eraseColor(Color.WHITE)
          val m = Matrix().apply { setScale(w.toFloat() / page.width, h.toFloat() / page.height) }
          page.render(b, null, m, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
        }
      } finally {
        page.close()
      }
      // Under another name until it is whole.
      val part = File("$out.part")
      part.parentFile?.mkdirs()
      val written = part.outputStream().use { bitmap.compress(Bitmap.CompressFormat.JPEG, 88, it) }
      bitmap.recycle()
      written && part.renameTo(File(out))
    }
  } catch (e: Throwable) {
    // A damaged file, one with a password, or no memory left for the picture.
    close()
    false
  }
}
