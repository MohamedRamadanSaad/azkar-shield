import AppIntents
import SwiftUI
import WidgetKit

/** One widget as it is at one moment: its tree laid out at the widget's size, drawn, with its presses and its countdown over it. */
struct WidgetPicture: View {
  let kind: String
  let root: WidgetTree
  let svgs: [String]
  let digits: String
  /** The size the tree was made for; another size of phone draws it to scale. */
  let made: CGSize
  /** In the widget the ground is the system's to draw (containerBackground); in the app's preview it is drawn here. */
  let ground: Bool
  let small: Bool

  var body: some View {
    GeometryReader { space in
      let k = min(space.size.width / made.width, space.size.height / made.height)
      // The same scale both ways, and the room left given to the layout.
      let size = CGSize(width: space.size.width / k, height: space.size.height / k)
      let tree = Self.laid(shown, size)
      ZStack(alignment: .topLeading) {
        Canvas(opaque: false, rendersAsynchronously: false) { c, _ in
          var c = c
          c.scaleBy(x: k, y: k)
          draw(tree, c, root: true)
        }
        .accessibilityHidden(true)
        ForEach(Array(Self.presses(tree).enumerated()), id: \.offset) { _, n in
          press(n).frame(width: n.frame.width * k, height: n.frame.height * k).offset(x: n.frame.minX * k, y: n.frame.minY * k)
        }
        ForEach(Array(Self.clocks(tree).enumerated()), id: \.offset) { _, n in
          clock(n, k).frame(width: n.frame.width * k, height: n.frame.height * k).offset(x: n.frame.minX * k, y: n.frame.minY * k)
        }
      }
      .environment(\.layoutDirection, .leftToRight)
      .accessibilityElement(children: .ignore)
      .accessibilityLabel(Self.words(tree))
      .widgetURL(small ? Self.presses(tree).compactMap { $0.props.clickActionData?.uri }.first.flatMap(URL.init) : Self.link(tree))
    }
  }

  /** «الكل في واحد»: the card it is turned to. */
  private var shown: WidgetTree {
    guard root.props.clickAction == "CARDS", !root.children.isEmpty else { return root }
    return root.children[WidgetStore.card(kind) % root.children.count]
  }

  private static func laid(_ t: WidgetTree, _ size: CGSize) -> WidgetTree {
    t.layout(size)
    return t
  }

  // MARK: the drawing

  private func draw(_ n: WidgetTree, _ context: GraphicsContext, root: Bool = false) {
    var c = context
    let r = n.frame
    if !root || ground {
      let edge = Self.edge(r, root ? nil : n.props.borderRadius)
      if let g = n.props.backgroundGradient {
        c.fill(edge, with: Self.gradient(g, r))
      } else if let v = n.props.backgroundColor, let color = Color(widget: v) {
        c.fill(edge, with: .color(color))
      }
      if !root, let b = n.props.borderWidth, b.top > 0, let v = n.props.borderColor?.top, let color = Color(widget: v) {
        c.stroke(Self.edge(r.insetBy(dx: b.top / 2, dy: b.top / 2), n.props.borderRadius), with: .color(color), lineWidth: b.top)
      }
    }
    if n.props.overflow == "hidden", n.props.borderRadius != nil, !root { c.clip(to: Self.edge(r, n.props.borderRadius)) }
    if n.isPicture {
      if let text = n.props.svg.map({ svgs[$0] }) ?? n.props.svgString { Self.picture(text)?.draw(c, in: r) }
    } else if n.isText, let color = Color(widget: n.props.color ?? "#000000") {
      for l in n.lines {
        c.fill(WidgetWords.path(l.line, at: CGPoint(x: n.x(of: l), y: n.textTop + l.y + l.ascent)), with: .color(color))
      }
    }
    for x in n.children { draw(x, c) }
  }

  private static var pictures: [String: WidgetSvg] = [:]
  private static func picture(_ text: String) -> WidgetSvg? {
    if let p = pictures[text] { return p }
    let p = WidgetSvg(text)
    pictures[text] = p
    return p
  }

  private static func edge(_ r: CGRect, _ corners: WidgetTree.Corners?) -> Path {
    guard let k = corners, max(k.topLeft, k.topRight, k.bottomLeft, k.bottomRight) > 0 else { return Path(r) }
    let most = min(r.width, r.height) / 2
    let (a, b, c, d) = (min(k.topLeft, most), min(k.topRight, most), min(k.bottomRight, most), min(k.bottomLeft, most))
    return Path { p in
      p.move(to: CGPoint(x: r.minX + a, y: r.minY))
      p.addArc(tangent1End: CGPoint(x: r.maxX, y: r.minY), tangent2End: CGPoint(x: r.maxX, y: r.maxY), radius: b)
      p.addArc(tangent1End: CGPoint(x: r.maxX, y: r.maxY), tangent2End: CGPoint(x: r.minX, y: r.maxY), radius: c)
      p.addArc(tangent1End: CGPoint(x: r.minX, y: r.maxY), tangent2End: CGPoint(x: r.minX, y: r.minY), radius: d)
      p.addArc(tangent1End: CGPoint(x: r.minX, y: r.minY), tangent2End: CGPoint(x: r.maxX, y: r.minY), radius: a)
      p.closeSubpath()
    }
  }

  private static func ends(_ o: String) -> (UnitPoint, UnitPoint) {
    switch o {
    case "TL_BR": return (.topLeading, .bottomTrailing)
    case "TR_BL": return (.topTrailing, .bottomLeading)
    case "BL_TR": return (.bottomLeading, .topTrailing)
    case "BR_TL": return (.bottomTrailing, .topLeading)
    case "LEFT_RIGHT": return (.leading, .trailing)
    case "RIGHT_LEFT": return (.trailing, .leading)
    case "BOTTOM_TOP": return (.bottom, .top)
    default: return (.top, .bottom)
    }
  }
  private static func gradient(_ g: WidgetTree.Gradient, _ r: CGRect) -> GraphicsContext.Shading {
    let (a, b) = ends(g.orientation)
    func at(_ u: UnitPoint) -> CGPoint { CGPoint(x: r.minX + u.x * r.width, y: r.minY + u.y * r.height) }
    return .linearGradient(SwiftUI.Gradient(colors: [Color(widget: g.from) ?? .clear, Color(widget: g.to) ?? .clear]), startPoint: at(a), endPoint: at(b))
  }

  /** The ground of the whole widget, for the system to draw behind it. */
  @ViewBuilder static func back(_ root: WidgetTree?, kind: String) -> some View {
    let n = root.map { $0.props.clickAction == "CARDS" && !$0.children.isEmpty ? $0.children[WidgetStore.card(kind) % $0.children.count] : $0 }
    if let g = n?.props.backgroundGradient {
      let (a, b) = ends(g.orientation)
      LinearGradient(colors: [Color(widget: g.from) ?? .clear, Color(widget: g.to) ?? .clear], startPoint: a, endPoint: b)
    } else {
      Color(widget: n?.props.backgroundColor ?? "#0F2347") ?? .clear
    }
  }

  // MARK: what is over it

  private static func all(_ n: WidgetTree, _ yes: (WidgetTree) -> Bool) -> [WidgetTree] {
    (yes(n) ? [n] : []) + n.children.flatMap { all($0, yes) }
  }
  static func presses(_ n: WidgetTree) -> [WidgetTree] {
    n.children.flatMap { all($0) { $0.props.clickActionData?.uri != nil || $0.props.clickAction == "TURN_CARD" } }
  }
  static func clocks(_ n: WidgetTree) -> [WidgetTree] { all(n) { $0.props.clickActionData?.countdownTo != nil } }
  private static func link(_ n: WidgetTree) -> URL? { n.props.clickActionData?.uri.flatMap(URL.init) }
  private static func words(_ n: WidgetTree) -> String { all(n) { $0.isText }.compactMap(\.props.text).joined(separator: "، ") }

  @ViewBuilder private func press(_ n: WidgetTree) -> some View {
    if n.props.clickAction == "TURN_CARD" {
      if #available(iOS 17.0, *), let by = n.props.clickActionData?.by, let count = n.props.clickActionData?.count {
        Button(intent: TurnCard(kind: kind, by: by, count: count)) { Color.clear.contentShape(Rectangle()) }.buttonStyle(.plain)
      }
    } else if !small, let url = n.props.clickActionData?.uri.flatMap(URL.init) {
      Link(destination: url) { Color.clear.contentShape(Rectangle()) }
    }
  }

  /** The system counts it down by itself, second by second. */
  @ViewBuilder private func clock(_ n: WidgetTree, _ k: CGFloat) -> some View {
    if let d = n.props.clickActionData, let to = d.countdownTo {
      let end = Date(timeIntervalSince1970: to / 1000)
      Text(timerInterval: min(Date(), end)...end, countsDown: true)
        .font(Font(WidgetWords.font((d.size ?? 14) * k, bold: true)).monospacedDigit())
        .foregroundStyle(Color(widget: d.color ?? "#FFFFFF") ?? .white)
        .multilineTextAlignment(.center)
        .lineLimit(1)
        .minimumScaleFactor(0.5)
        .environment(\.locale, Locale(identifier: digits))
    }
  }
}

/** The two small arrows of «الكل في واحد»: the next card, without opening the app. */
@available(iOS 17.0, *)
struct TurnCard: AppIntent {
  static var title: LocalizedStringResource = "البطاقة التالية"
  static var isDiscoverable = false
  @Parameter(title: "kind") var kind: String
  @Parameter(title: "by") var by: Int
  @Parameter(title: "count") var count: Int
  init() {}
  init(kind: String, by: Int, count: Int) {
    self.kind = kind
    self.by = by
    self.count = count
  }
  func perform() async throws -> some IntentResult {
    WidgetStore.turn(kind, by: by, of: count)
    return .result()
  }
}
