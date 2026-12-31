package expo.modules.prayervibration

import android.graphics.Color
import android.os.Build
import android.view.Window
import androidx.core.view.WindowInsetsControllerCompat
import com.facebook.react.interfaces.ExtraWindowEventListener
import java.lang.ref.WeakReference

/**
 * «وضع التركيز» covers the phone's own bars too (Mohamed, 31 Dec: «الظلام بكامل الشاشة حتى الفوتر الذي فيه الأيقونات»).
 * A page over the app is a window of its own, and the phone lays a pale sheet under its three buttons there. That
 * sheet is taken off the window on top, and the bars' icons turn dark, so in the dark they are not seen. The buttons
 * stay where they are and still answer: nothing is hidden, so the page behind does not move. The window goes with the
 * page, and its bars with it: there is nothing to put back.
 */
object DarkBars : ExtraWindowEventListener {
  private val windows = ArrayList<WeakReference<Window>>()

  override fun onExtraWindowCreate(window: Window) {
    windows.removeAll { it.get() == null || it.get() === window }
    windows.add(WeakReference(window))
  }

  override fun onExtraWindowDestroy(window: Window) {
    windows.removeAll { it.get() == null || it.get() === window }
  }

  /** On the main thread. False when there is no such window. */
  @Suppress("DEPRECATION")
  fun dim(): Boolean {
    val window = windows.lastOrNull()?.get() ?: return false
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      window.isNavigationBarContrastEnforced = false
      window.navigationBarColor = Color.TRANSPARENT
    } else {
      window.navigationBarColor = Color.BLACK
    }
    WindowInsetsControllerCompat(window, window.decorView).run {
      isAppearanceLightNavigationBars = true
      isAppearanceLightStatusBars = true
    }
    return true
  }
}
