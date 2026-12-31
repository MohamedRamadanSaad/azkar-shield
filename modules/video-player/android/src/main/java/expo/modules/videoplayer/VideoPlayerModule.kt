package expo.modules.videoplayer

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** A video of YouTube in YouTube's own player, inside a page of the app. See [VideoView]. */
class VideoPlayerModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("VideoPlayer")

    View(VideoView::class) {
      Events("onFull", "onGone")
      Prop("video") { view: VideoView, v: String -> view.show(v) }
      AsyncFunction("leaveFull") { view: VideoView -> view.leaveFull() }
      OnViewDestroys { view: VideoView -> view.release() }
    }
  }
}
