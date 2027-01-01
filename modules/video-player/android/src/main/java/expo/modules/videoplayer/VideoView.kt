package expo.modules.videoplayer

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.content.pm.ActivityInfo
import android.graphics.Color
import android.net.Uri
import android.view.View
import android.view.ViewGroup
import android.view.WindowInsets
import android.view.WindowManager
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView

/**
 * YouTube's own embedded player (Mohamed, 31 Dec: a video in the mail, as in مرقوم): nothing of it is hidden or changed.
 *
 * - The app names itself in the Referer, as YouTube asks of players inside apps; without it the player shows error 153.
 *   https://developers.google.com/youtube/terms/required-minimum-functionality
 * - It is made only when the reader presses play, and it stops when the app is left: no playing in the background.
 * - Only the player opens here. A link in it opens in YouTube, outside the app.
 * - Full screen covers the app's window, and turns with the phone; the back button leaves it (leaveFull).
 */
class VideoView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  // The page inside asks for its own layout, which React Native does not do for a native child.
  override val shouldUseAndroidLayout = true

  private val onFull by EventDispatcher()
  private val onGone by EventDispatcher()
  private val chrome = Chrome()
  private var web: WebView? = null
  private var video = ""
  private var full: View? = null
  private var fullDone: WebChromeClient.CustomViewCallback? = null
  private var turned = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED

  @SuppressLint("SetJavaScriptEnabled")
  fun show(id: String) {
    if (id == video || !ID.matches(id)) return
    video = id
    // Whatever the phone's WebView refuses (missing, being updated, or failing on the way): the player is let go, the page
    // shows the video's picture again, and the app goes on (Mohamed, 31 Dec: a fault here must not reach the app).
    try {
      val w = web ?: WebView(context)
      if (web == null) {
        web = w
        w.setBackgroundColor(Color.BLACK)
        w.settings.javaScriptEnabled = true
        w.settings.domStorageEnabled = true
        w.settings.mediaPlaybackRequiresUserGesture = false
        w.settings.allowFileAccess = false
        w.settings.allowContentAccess = false
        w.webViewClient = Pages()
        w.webChromeClient = chrome
        addView(w, ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
      }
      w.loadUrl("https://$HOST/embed/$id?autoplay=1&playsinline=1&rel=0", mapOf("Referer" to "https://${context.packageName}"))
    } catch (_: Exception) {
      try {
        release()
      } catch (_: Exception) {
        web = null
        video = ""
      }
      onGone(mapOf("gone" to true))
    }
  }

  /** The app left the screen, or came back to it. */
  override fun onWindowVisibilityChanged(visibility: Int) {
    super.onWindowVisibilityChanged(visibility)
    if (visibility == VISIBLE) web?.onResume() else web?.onPause()
  }

  fun leaveFull() {
    post { endFull() }
  }

  fun release() {
    endFull()
    web?.let {
      removeView(it)
      it.stopLoading()
      it.destroy()
    }
    web = null
    video = ""
  }

  private fun endFull() {
    val v = full ?: return
    full = null
    (v.parent as? ViewGroup)?.removeView(v)
    appContext.currentActivity?.let { a ->
      a.requestedOrientation = turned
      a.window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
      bars(a.window.decorView, true)
    }
    fullDone?.onCustomViewHidden()
    fullDone = null
    onFull(mapOf("on" to false))
  }

  @Suppress("DEPRECATION")
  private fun bars(decor: View, on: Boolean) {
    if (android.os.Build.VERSION.SDK_INT >= 30) {
      decor.windowInsetsController?.let { if (on) it.show(WindowInsets.Type.systemBars()) else it.hide(WindowInsets.Type.systemBars()) }
    } else {
      val hidden = View.SYSTEM_UI_FLAG_FULLSCREEN or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
      decor.systemUiVisibility = if (on) decor.systemUiVisibility and hidden.inv() else decor.systemUiVisibility or hidden
    }
  }

  private inner class Chrome : WebChromeClient() {
    override fun onShowCustomView(view: View, callback: WebChromeClient.CustomViewCallback) {
      val a = appContext.currentActivity
      if (a == null || full != null) return callback.onCustomViewHidden()
      full = view
      fullDone = callback
      turned = a.requestedOrientation
      view.setBackgroundColor(Color.BLACK)
      (a.window.decorView as FrameLayout).addView(view, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT))
      a.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_FULL_SENSOR
      a.window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
      bars(a.window.decorView, false)
      onFull(mapOf("on" to true))
    }

    override fun onHideCustomView() = endFull()
  }

  private inner class Pages : WebViewClient() {
    override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
      val to = request.url
      if (!request.isForMainFrame || (to.host == HOST && to.path?.startsWith("/embed/") == true)) return false
      if (request.hasGesture() && to.scheme == "https") {
        try {
          context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(to.toString())).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        } catch (_: Exception) {
          // Nothing on the phone opens it.
        }
      }
      return true
    }

    // The page's own process was ended by the phone: without this the whole app ends with it.
    override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
      release()
      // The page shows the video's picture again.
      onGone(mapOf("gone" to true))
      return true
    }
  }

  private companion object {
    // The address YouTube's own rules give for a player inside an app.
    const val HOST = "www.youtube.com"
    val ID = Regex("[A-Za-z0-9_-]{11}")
  }
}
