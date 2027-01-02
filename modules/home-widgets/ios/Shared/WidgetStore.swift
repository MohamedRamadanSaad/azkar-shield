import Foundation

/**
 What the app hands its widgets: for each of them a file with its picture at every moment it changes in the coming days
 (src/services/iphoneWidgets.ts). The widgets run apart from the app and never start it; they only read.
 */
public enum WidgetStore {
  public static let group = "group.com.mramadan.muslimshield"

  struct File: Decodable {
    let w, h: CGFloat
    /** The pictures, each once. */
    let svgs: [String]
    /** The digits of the app's language, for the countdown. */
    let digits: String
    let entries: [Entry]
  }
  struct Entry: Decodable {
    let at: Double
    let tree: WidgetTree
  }

  public static var folder: URL? {
    let files = FileManager.default
    // On a simulator build with no signature there is no group: the app's own folder serves its previews.
    let base = files.containerURL(forSecurityApplicationGroupIdentifier: group) ?? files.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
    guard let dir = base?.appendingPathComponent("widgets", isDirectory: true) else { return nil }
    try? files.createDirectory(at: dir, withIntermediateDirectories: true)
    return dir
  }

  public static var defaults: UserDefaults? { UserDefaults(suiteName: group) }

  static func read(_ kind: String, _ family: String) -> File? {
    guard let url = folder?.appendingPathComponent("\(kind)-\(family).json"), let data = try? Data(contentsOf: url) else { return nil }
    return try? JSONDecoder().decode(File.self, from: data)
  }

  /** The card a widget of several cards shows, and the next one. */
  static func card(_ kind: String) -> Int { defaults?.integer(forKey: "card.\(kind)") ?? 0 }
  static func turn(_ kind: String, by: Int, of count: Int) {
    guard count > 0 else { return }
    defaults?.set(((card(kind) + by) % count + count) % count, forKey: "card.\(kind)")
  }
}
