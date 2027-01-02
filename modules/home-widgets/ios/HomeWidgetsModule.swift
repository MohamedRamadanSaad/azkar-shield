import ExpoModulesCore
import SwiftUI
import WidgetKit

/** The app's side of the home-screen widgets: it writes their pictures ahead, and shows one in the settings as it will be. */
public class HomeWidgetsModule: Module {
  public func definition() -> ModuleDefinition {
    Name("HomeWidgets")

    /** The sizes this phone gives: what the widgets themselves saw, once one was shown. */
    Function("sizes") { () -> [String: [Double]] in
      var out: [String: [Double]] = [:]
      for f in ["small", "medium", "large"] { if let v = WidgetStore.defaults?.array(forKey: "size.\(f)") as? [Double], v.count == 2, v[0] > 0 { out[f] = v } }
      return out
    }

    /** Which widgets are on the home screen: «AzkarTimes-medium». */
    AsyncFunction("placed") { (promise: Promise) in
      WidgetCenter.shared.getCurrentConfigurations { r in
        let all = (try? r.get()) ?? []
        promise.resolve(Array(Set(all.map { "\($0.kind)-\($0.family == .systemSmall ? "small" : $0.family == .systemLarge ? "large" : "medium")" })))
      }
    }

    AsyncFunction("write") { (name: String, json: String) -> Bool in
      guard let url = WidgetStore.folder?.appendingPathComponent("\(name).json") else { return false }
      return (try? Data(json.utf8).write(to: url, options: .atomic)) != nil
    }

    Function("reload") {
      WidgetCenter.shared.reloadAllTimelines()
    }

    View(WidgetPreviewView.self) {
      Prop("json") { (view: WidgetPreviewView, json: String) in view.show(json) }
    }
  }
}

/** A widget inside the app, drawn by the very code the home screen draws it with. */
final class WidgetPreviewView: ExpoView {
  private var host: UIHostingController<AnyView>?

  func show(_ json: String) {
    guard let file = try? JSONDecoder().decode(WidgetStore.File.self, from: Data(json.utf8)), let first = file.entries.first else { return }
    let view = AnyView(
      WidgetPicture(kind: "preview", root: first.tree, svgs: file.svgs, digits: file.digits, made: CGSize(width: file.w, height: file.h), ground: true, small: file.w < 200)
        .clipShape(RoundedRectangle(cornerRadius: 22, style: .continuous)).allowsHitTesting(false))
    if let host { host.rootView = view } else {
      let h = UIHostingController(rootView: view)
      h.view.backgroundColor = .clear
      h.view.frame = bounds
      h.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
      addSubview(h.view)
      host = h
    }
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    host?.view.frame = bounds
  }
}
