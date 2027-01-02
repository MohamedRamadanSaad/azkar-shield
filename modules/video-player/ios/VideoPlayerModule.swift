import ExpoModulesCore
import UIKit
import WebKit

/** A video of YouTube in YouTube's own player, inside a page of the app. See VideoView. */
public class VideoPlayerModule: Module {
  public func definition() -> ModuleDefinition {
    Name("VideoPlayer")

    View(VideoView.self) {
      Events("onFull", "onGone")
      Prop("video") { (view: VideoView, v: String) in view.show(v) }
      AsyncFunction("leaveFull") { (view: VideoView) in view.leaveFull() }
    }
  }
}

/**
 YouTube's own embedded player, as VideoView.kt: nothing of it is hidden or changed. The page that holds it is the
 app's, at an address made of the app's own name, which YouTube asks of players inside apps (without it: error 153).
 https://developers.google.com/youtube/terms/required-minimum-functionality
 Only the player opens here; a link in it opens outside. It is gone with the page.
 */
final class VideoView: ExpoView, WKNavigationDelegate, WKUIDelegate {
  let onFull = EventDispatcher()
  let onGone = EventDispatcher()
  private var web: WKWebView?
  private var video = ""
  private var watch: NSKeyValueObservation?
  private var full = false

  func show(_ id: String) {
    guard id != video, id.range(of: "^[A-Za-z0-9_-]{11}$", options: .regularExpression) != nil else { return }
    video = id
    let w = web ?? make()
    let home = "https://\((Bundle.main.bundleIdentifier ?? "app").lowercased())"
    w.loadHTMLString(
      """
      <!doctype html><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
      <meta name="referrer" content="strict-origin-when-cross-origin">
      <style>html,body{margin:0;height:100%;background:#000;overflow:hidden}iframe{border:0;width:100%;height:100%}</style>
      <iframe src="https://www.youtube.com/embed/\(id)?autoplay=1&playsinline=1&rel=0&origin=\(home)" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>
      """, baseURL: URL(string: home))
  }

  private func make() -> WKWebView {
    let c = WKWebViewConfiguration()
    c.allowsInlineMediaPlayback = true
    c.mediaTypesRequiringUserActionForPlayback = []
    c.preferences.isElementFullscreenEnabled = true
    let w = WKWebView(frame: bounds, configuration: c)
    w.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    w.isOpaque = false
    w.backgroundColor = .black
    w.scrollView.isScrollEnabled = false
    w.navigationDelegate = self
    w.uiDelegate = self
    addSubview(w)
    web = w
    watch = w.observe(\.fullscreenState) { [weak self] w, _ in
      let on = w.fullscreenState == .inFullscreen || w.fullscreenState == .enteringFullscreen
      guard let self, on != self.full else { return }
      self.full = on
      self.onFull(["on": on])
    }
    return w
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    web?.frame = bounds
  }

  func leaveFull() {
    web?.closeAllMediaPresentations(completionHandler: nil)
  }

  private func open(_ url: URL?) {
    guard let url, url.scheme == "https" else { return }
    UIApplication.shared.open(url)
  }

  func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
    // Frames inside the player are its own. The page itself never goes elsewhere.
    guard action.targetFrame?.isMainFrame != false, action.navigationType == .linkActivated else { return decisionHandler(.allow) }
    open(action.request.url)
    decisionHandler(.cancel)
  }

  /** «Watch on YouTube» and the like ask for a new window. */
  func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
    open(action.request.url)
    return nil
  }

  func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
    webView.removeFromSuperview()
    watch = nil
    web = nil
    video = ""
    onGone(["gone": true])
  }
}
