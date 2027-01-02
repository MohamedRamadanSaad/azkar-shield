import SwiftUI

/** The small pictures of the widgets (src/art, src/widget/svg.ts): as much of SVG as those drawings use. */
final class WidgetSvg: NSObject, XMLParserDelegate {
  final class Node {
    let name: String
    let a: [String: String]
    var children: [Node] = []
    var text = ""
    init(_ name: String, _ a: [String: String]) {
      self.name = name
      self.a = a
    }
    func number(_ k: String, _ other: CGFloat = 0) -> CGFloat { a[k].flatMap { Double($0.trimmingCharacters(in: CharacterSet(charactersIn: "px"))) }.map { CGFloat($0) } ?? other }
  }

  private var root: Node?
  private var open: [Node] = []
  private var ids: [String: Node] = [:]
  private var paths: [String: Path] = [:]
  private(set) var box = CGRect(x: 0, y: 0, width: 24, height: 24)

  init?(_ text: String) {
    super.init()
    let parser = XMLParser(data: Data(text.utf8))
    parser.delegate = self
    guard parser.parse(), let root else { return nil }
    let v = Self.numbers(root.a["viewBox"] ?? "")
    box = v.count == 4 ? CGRect(x: v[0], y: v[1], width: v[2], height: v[3]) : CGRect(x: 0, y: 0, width: root.number("width", 24), height: root.number("height", 24))
  }

  func parser(_ parser: XMLParser, didStartElement name: String, namespaceURI: String?, qualifiedName: String?, attributes: [String: String]) {
    let n = Node(name, attributes)
    if let id = attributes["id"] { ids[id] = n }
    if let up = open.last { up.children.append(n) } else { root = n }
    open.append(n)
  }
  func parser(_ parser: XMLParser, didEndElement name: String, namespaceURI: String?, qualifiedName: String?) { open.removeLast() }
  func parser(_ parser: XMLParser, foundCharacters s: String) { open.last?.text += s }

  /** What is handed down from a group to what is in it. */
  private struct Style {
    var fill = "#000000", stroke = "none"
    var fillOpacity: CGFloat = 1, strokeOpacity: CGFloat = 1, width: CGFloat = 1
    var cap = CGLineCap.butt, join = CGLineJoin.miter
    var dash: [CGFloat] = []

    func with(_ n: Node) -> Style {
      var s = self
      if let v = n.a["fill"] { s.fill = v }
      if let v = n.a["stroke"] { s.stroke = v }
      s.fillOpacity = n.number("fill-opacity", s.fillOpacity)
      s.strokeOpacity = n.number("stroke-opacity", s.strokeOpacity)
      s.width = n.number("stroke-width", s.width)
      if let v = n.a["stroke-linecap"] { s.cap = v == "round" ? .round : v == "square" ? .square : .butt }
      if let v = n.a["stroke-linejoin"] { s.join = v == "round" ? .round : v == "bevel" ? .bevel : .miter }
      if let v = n.a["stroke-dasharray"] { s.dash = WidgetSvg.numbers(v) }
      return s
    }
  }

  /** Drawn whole in the middle of `rect`, as Android's picture is. */
  func draw(_ context: GraphicsContext, in rect: CGRect) {
    guard let root, box.width > 0, box.height > 0, rect.width > 0, rect.height > 0 else { return }
    var c = context
    let k = min(rect.width / box.width, rect.height / box.height)
    c.translateBy(x: rect.midX - box.width * k / 2, y: rect.midY - box.height * k / 2)
    c.scaleBy(x: k, y: k)
    c.translateBy(x: -box.minX, y: -box.minY)
    c.clip(to: Path(box))
    let style = Style().with(root)
    for n in root.children { draw(n, c, style) }
  }

  private func draw(_ n: Node, _ context: GraphicsContext, _ up: Style) {
    switch n.name {
    case "defs", "clipPath", "mask", "linearGradient", "radialGradient", "title", "desc": return
    default: break
    }
    var c = context
    if let t = n.a["transform"] { c.concatenate(Self.transform(t)) }
    if let id = Self.ref(n.a["clip-path"]), let clip = ids[id] {
      var p = Path()
      for x in clip.children { if let q = shape(x) { p.addPath(q, transform: x.a["transform"].map(Self.transform) ?? .identity) } }
      let odd = clip.children.contains { $0.a["clip-rule"] == "evenodd" }
      c.clip(to: p, style: FillStyle(eoFill: odd))
    }
    if let id = Self.ref(n.a["mask"]), let mask = ids[id] {
      // Its light parts show and its dark parts hide.
      c.clipToLayer { layer in
        layer.addFilter(.luminanceToAlpha)
        layer.drawLayer { inner in for x in mask.children { self.draw(x, inner, Style()) } }
      }
    }
    let style = up.with(n)
    let opacity = n.number("opacity", 1)
    if opacity < 1 {
      c.opacity *= opacity
      if n.name == "g" {
        c.drawLayer { layer in for x in n.children { self.draw(x, layer, style) } }
        return
      }
    }
    if n.name == "g" || n.name == "svg" {
      for x in n.children { draw(x, c, style) }
      return
    }
    guard let p = shape(n) else { return }
    if let paint = paint(style.fill, style.fillOpacity, p.boundingRect) { c.fill(p, with: paint, style: FillStyle(eoFill: n.a["fill-rule"] == "evenodd")) }
    if style.width > 0, let paint = paint(style.stroke, style.strokeOpacity, p.boundingRect) {
      c.stroke(p, with: paint, style: StrokeStyle(lineWidth: style.width, lineCap: style.cap, lineJoin: style.join, dash: style.dash))
    }
  }

  private func shape(_ n: Node) -> Path? {
    switch n.name {
    case "path":
      guard let d = n.a["d"] else { return nil }
      if let p = paths[d] { return p }
      let p = SvgPath(d).path
      paths[d] = p
      return p
    case "rect":
      let r = CGRect(x: n.number("x"), y: n.number("y"), width: n.number("width"), height: n.number("height"))
      let rx = n.number("rx", n.number("ry")), ry = n.number("ry", rx)
      return rx > 0 ? Path(roundedRect: r, cornerSize: CGSize(width: min(rx, r.width / 2), height: min(ry, r.height / 2)), style: .circular) : Path(r)
    case "circle":
      let r = n.number("r")
      return Path(ellipseIn: CGRect(x: n.number("cx") - r, y: n.number("cy") - r, width: 2 * r, height: 2 * r))
    case "ellipse":
      let rx = n.number("rx"), ry = n.number("ry")
      return Path(ellipseIn: CGRect(x: n.number("cx") - rx, y: n.number("cy") - ry, width: 2 * rx, height: 2 * ry))
    case "line":
      return Path { p in
        p.move(to: CGPoint(x: n.number("x1"), y: n.number("y1")))
        p.addLine(to: CGPoint(x: n.number("x2"), y: n.number("y2")))
      }
    case "text":
      let words = n.text.trimmingCharacters(in: .whitespacesAndNewlines)
      let font = WidgetWords.font(n.number("font-size", 16), bold: n.number("font-weight", 400) >= 600 || n.a["font-weight"] == "bold")
      let line = WidgetWords.line(words, font, rtl: WidgetWords.isRtl(words))
      let w = CGFloat(CTLineGetTypographicBounds(line, nil, nil, nil))
      let anchor = n.a["text-anchor"]
      return WidgetWords.path(line, at: CGPoint(x: n.number("x") - (anchor == "middle" ? w / 2 : anchor == "end" ? w : 0), y: n.number("y")))
    default: return nil
    }
  }

  private func paint(_ v: String, _ opacity: CGFloat, _ bounds: CGRect) -> GraphicsContext.Shading? {
    if v == "none" || v == "transparent" { return nil }
    guard let id = Self.ref(v) else { return Color(widget: v).map { .color($0.opacity(opacity)) } }
    guard let g = ids[id] else { return nil }
    let stops = g.children.filter { $0.name == "stop" }.compactMap { s -> SwiftUI.Gradient.Stop? in
      guard let c = Color(widget: s.a["stop-color"] ?? "#000000") else { return nil }
      return .init(color: c.opacity(s.number("stop-opacity", 1) * opacity), location: Self.part(s.a["offset"], 0))
    }
    let gradient = SwiftUI.Gradient(stops: stops)
    let own = g.a["gradientUnits"] == "userSpaceOnUse"
    func point(_ x: String, _ y: String, _ ox: CGFloat, _ oy: CGFloat) -> CGPoint {
      own ? CGPoint(x: g.number(x, ox), y: g.number(y, oy)) : CGPoint(x: bounds.minX + Self.part(g.a[x], ox) * bounds.width, y: bounds.minY + Self.part(g.a[y], oy) * bounds.height)
    }
    if g.name == "radialGradient" {
      let r = own ? g.number("r", 1) : Self.part(g.a["r"], 0.5) * max(bounds.width, bounds.height)
      return .radialGradient(gradient, center: point("cx", "cy", 0.5, 0.5), startRadius: 0, endRadius: r)
    }
    return .linearGradient(gradient, startPoint: point("x1", "y1", 0, 0), endPoint: point("x2", "y2", 1, 0))
  }

  private static func part(_ v: String?, _ other: CGFloat) -> CGFloat {
    guard let v else { return other }
    return v.hasSuffix("%") ? CGFloat(Double(v.dropLast()) ?? 0) / 100 : CGFloat(Double(v) ?? Double(other))
  }
  private static func ref(_ v: String?) -> String? {
    guard let v, v.hasPrefix("url(#") else { return nil }
    return String(v.dropFirst(5).dropLast())
  }
  static func numbers(_ s: String) -> [CGFloat] { s.split(whereSeparator: { $0 == " " || $0 == "," }).compactMap { Double($0).map { CGFloat($0) } } }

  static func transform(_ s: String) -> CGAffineTransform {
    var t = CGAffineTransform.identity
    for piece in s.split(separator: ")") {
      guard let cut = piece.firstIndex(of: "(") else { continue }
      let v = numbers(String(piece[piece.index(after: cut)...]))
      switch piece[..<cut].trimmingCharacters(in: CharacterSet(charactersIn: " ,")) {
      case "translate" where !v.isEmpty: t = t.translatedBy(x: v[0], y: v.count > 1 ? v[1] : 0)
      case "scale" where !v.isEmpty: t = t.scaledBy(x: v[0], y: v.count > 1 ? v[1] : v[0])
      case "rotate" where !v.isEmpty:
        let (x, y) = v.count > 2 ? (v[1], v[2]) : (0, 0)
        t = t.translatedBy(x: x, y: y).rotated(by: v[0] * .pi / 180).translatedBy(x: -x, y: -y)
      case "matrix" where v.count == 6: t = CGAffineTransform(a: v[0], b: v[1], c: v[2], d: v[3], tx: v[4], ty: v[5]).concatenating(t)
      default: continue
      }
    }
    return t
  }
}

/** The «d» of an SVG path. */
struct SvgPath {
  let path: Path

  init(_ d: String) {
    var p = Path()
    let s = Array(d.utf8)
    var i = 0
    func space() { while i < s.count, s[i] == 32 || s[i] == 44 || s[i] == 10 || s[i] == 9 || s[i] == 13 { i += 1 } }
    func number() -> CGFloat? {
      space()
      let from = i
      if i < s.count, s[i] == 45 || s[i] == 43 { i += 1 }
      var dot = false
      while i < s.count {
        if s[i] == 46, !dot { dot = true } else if s[i] == 101 || s[i] == 69 {
          i += 1
          if i < s.count, s[i] == 45 || s[i] == 43 { i += 1 }
          continue
        } else if s[i] < 48 || s[i] > 57 { break }
        i += 1
      }
      guard i > from, let v = Double(String(decoding: s[from..<i], as: UTF8.self)) else { i = from; return nil }
      return CGFloat(v)
    }
    /** An arc's flags may stand against the number after them. */
    func flag() -> Bool? {
      space()
      guard i < s.count, s[i] == 48 || s[i] == 49 else { return nil }
      i += 1
      return s[i - 1] == 49
    }
    var at = CGPoint.zero, first = CGPoint.zero, turn: CGPoint?, quad: CGPoint?
    var c: UInt8 = 0
    while true {
      space()
      guard i < s.count else { break }
      if (s[i] >= 65 && s[i] <= 90) || (s[i] >= 97 && s[i] <= 122) { c = s[i]; i += 1 }
      let rel = c >= 97
      func to(_ x: CGFloat, _ y: CGFloat) -> CGPoint { rel ? CGPoint(x: at.x + x, y: at.y + y) : CGPoint(x: x, y: y) }
      func pair() -> CGPoint? {
        guard let x = number(), let y = number() else { return nil }
        return to(x, y)
      }
      var cubic: CGPoint?, bent: CGPoint?
      var ok = true
      switch rel ? c - 32 : c {
      case 77: // M
        if let q = pair() { p.move(to: q); at = q; first = q; c = rel ? 108 : 76 } else { ok = false }
      case 76: // L
        if let q = pair() { p.addLine(to: q); at = q } else { ok = false }
      case 72: // H
        if let x = number() { at.x = rel ? at.x + x : x; p.addLine(to: at) } else { ok = false }
      case 86: // V
        if let y = number() { at.y = rel ? at.y + y : y; p.addLine(to: at) } else { ok = false }
      case 67: // C
        if let a = pair(), let b = pair(), let q = pair() { p.addCurve(to: q, control1: a, control2: b); at = q; cubic = b } else { ok = false }
      case 83: // S
        if let b = pair(), let q = pair() {
          let a = turn.map { CGPoint(x: 2 * at.x - $0.x, y: 2 * at.y - $0.y) } ?? at
          p.addCurve(to: q, control1: a, control2: b); at = q; cubic = b
        } else { ok = false }
      case 81: // Q
        if let a = pair(), let q = pair() { p.addQuadCurve(to: q, control: a); at = q; bent = a } else { ok = false }
      case 84: // T
        if let q = pair() {
          let a = quad.map { CGPoint(x: 2 * at.x - $0.x, y: 2 * at.y - $0.y) } ?? at
          p.addQuadCurve(to: q, control: a); at = q; bent = a
        } else { ok = false }
      case 65: // A
        if let rx = number(), let ry = number(), let turned = number(), let large = flag(), let sweep = flag(), let q = pair() {
          Self.arc(&p, at, q, rx, ry, turned, large, sweep); at = q
        } else { ok = false }
      case 90: // Z
        p.closeSubpath(); at = first
      default: ok = false
      }
      turn = cubic
      quad = bent
      if !ok { break }
    }
    path = p
  }

  /** https://www.w3.org/TR/SVG/implnote.html#ArcConversionEndpointToCenter */
  private static func arc(_ p: inout Path, _ a: CGPoint, _ b: CGPoint, _ rx0: CGFloat, _ ry0: CGFloat, _ degrees: CGFloat, _ large: Bool, _ sweep: Bool) {
    var rx = abs(rx0), ry = abs(ry0)
    guard rx > 0, ry > 0, a != b else { return p.addLine(to: b) }
    let f = degrees * .pi / 180, cf = cos(f), sf = sin(f)
    let dx = (a.x - b.x) / 2, dy = (a.y - b.y) / 2
    let x = cf * dx + sf * dy, y = -sf * dx + cf * dy
    let over = x * x / (rx * rx) + y * y / (ry * ry)
    if over > 1 { rx *= over.squareRoot(); ry *= over.squareRoot() }
    let under = rx * rx * y * y + ry * ry * x * x
    var k = under > 0 ? max(0, (rx * rx * ry * ry - under) / under).squareRoot() : 0
    if large == sweep { k = -k }
    let cx = k * rx * y / ry, cy = -k * ry * x / rx
    let from = atan2((y - cy) / ry, (x - cx) / rx)
    var by = atan2((-y - cy) / ry, (-x - cx) / rx) - from
    if sweep, by < 0 { by += 2 * .pi } else if !sweep, by > 0 { by -= 2 * .pi }
    let n = max(1, Int((abs(by) / (.pi / 2)).rounded(.up)))
    let step = by / CGFloat(n), h = 4 / 3 * tan(step / 4)
    let t = CGAffineTransform(a: cf * rx, b: sf * rx, c: -sf * ry, d: cf * ry, tx: cf * cx - sf * cy + (a.x + b.x) / 2, ty: sf * cx + cf * cy + (a.y + b.y) / 2)
    var w = from
    for i in 0..<n {
      let v = w + step
      let end = i == n - 1 ? b : CGPoint(x: cos(v), y: sin(v)).applying(t)
      p.addCurve(to: end, control1: CGPoint(x: cos(w) - h * sin(w), y: sin(w) + h * cos(w)).applying(t), control2: CGPoint(x: cos(v) + h * sin(v), y: sin(v) - h * cos(v)).applying(t))
      w = v
    }
  }
}

extension Color {
  /** #rgb, #rrggbb, or Android's #aarrggbb; white, black. */
  init?(widget v: String) {
    switch v {
    case "white": self = .white; return
    case "black": self = .black; return
    default: break
    }
    guard v.hasPrefix("#"), let n = UInt64(v.dropFirst(), radix: 16) else { return nil }
    let a, r, g, b: UInt64
    switch v.count {
    case 4: (a, r, g, b) = (255, (n >> 8 & 15) * 17, (n >> 4 & 15) * 17, (n & 15) * 17)
    case 7: (a, r, g, b) = (255, n >> 16 & 255, n >> 8 & 255, n & 255)
    case 9: (a, r, g, b) = (n >> 24 & 255, n >> 16 & 255, n >> 8 & 255, n & 255)
    default: return nil
    }
    self = Color(.sRGB, red: Double(r) / 255, green: Double(g) / 255, blue: Double(b) / 255, opacity: Double(a) / 255)
  }
}
