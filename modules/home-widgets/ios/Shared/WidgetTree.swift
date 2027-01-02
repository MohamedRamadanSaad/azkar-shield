import CoreText
import SwiftUI
import UIKit

/**
 The widgets are drawn once for both phones: the files of src/widget make a tree of boxes, words and small pictures, and Android
 lays it out with its LinearLayout. Here is that same layout for the iPhone, so each widget is the same on both.
 The props are react-native-android-widget's own (width, weight, gravity, padding…), in points.
 */
public final class WidgetTree: Decodable {
  let type: String
  let props: Props
  let children: [WidgetTree]

  /** Where it is, from the widget's top left corner. */
  var frame = CGRect.zero
  var lines: [TextLine] = []
  fileprivate var size = CGSize.zero

  enum Keys: String, CodingKey { case type, props, children }

  public init(from decoder: Decoder) throws {
    let c = try decoder.container(keyedBy: Keys.self)
    type = try c.decode(String.self, forKey: .type)
    props = try c.decode(Props.self, forKey: .props)
    children = try c.decodeIfPresent([WidgetTree].self, forKey: .children) ?? []
  }

  struct Edges: Decodable {
    var top: CGFloat = 0, right: CGFloat = 0, bottom: CGFloat = 0, left: CGFloat = 0
  }
  struct Colors: Decodable { let top, right, bottom, left: String }
  struct Corners: Decodable { let topLeft, topRight, bottomLeft, bottomRight: CGFloat }
  struct Gradient: Decodable { let from, to, orientation: String }
  struct Separator: Decodable { let size: CGFloat; let color: String }

  enum Side: Decodable {
    case points(CGFloat), wrap, match
    init(from decoder: Decoder) throws {
      let c = try decoder.singleValueContainer()
      if let n = try? c.decode(CGFloat.self) { self = .points(n) } else { self = try c.decode(String.self) == "wrap_content" ? .wrap : .match }
    }
  }
  enum Flag: Decodable {
    case on(Bool), word(String)
    init(from decoder: Decoder) throws {
      let c = try decoder.singleValueContainer()
      if let b = try? c.decode(Bool.self) { self = .on(b) } else { self = .word(try c.decode(String.self)) }
    }
  }
  struct Click: Decodable {
    let uri: String?
    let countdownTo: Double?
    let size: CGFloat?
    let color: String?
    let by: Int?
    let count: Int?
    let pulse: Flag?
  }
  struct Props: Decodable {
    let width, height: Side?
    let weight: CGFloat?
    let gravity: Int?
    let orientation: String?
    let padding, margin, borderWidth: Edges?
    let borderColor: Colors?
    let borderRadius: Corners?
    let backgroundColor: String?
    let backgroundGradient: Gradient?
    let separator: Separator?
    let overflow: String?
    let clickAction: String?
    let clickActionData: Click?
    let text: String?
    let fontSize: CGFloat?
    let fontWeight: String?
    let color: String?
    let textAlign: String?
    let maxLines: Int?
    let truncate: String?
    let adjustsFontSizeToFit: Bool?
    let letterSpacing: CGFloat?
    let lineHeight: CGFloat?
    let svgString: String?
    /** The picture's place in the file's list, where each is kept once. */
    let svg: Int?
  }

  var isText: Bool { type == "TextWidget" }
  var isOverlap: Bool { type == "FrameLayoutWidget" || type == "OverlapWidget" }
  var isPicture: Bool { type == "SvgWidget" }
  var bold: Bool { props.fontWeight == "bold" || (Int(props.fontWeight ?? "") ?? 400) >= 600 }

  // MARK: the layout (Android's measure and layout)

  /** How much room a side has, and whether it must be filled. */
  enum Room {
    case exactly(CGFloat), atMost(CGFloat), free
    var value: CGFloat {
      switch self {
      case .exactly(let v), .atMost(let v): return v
      case .free: return .greatestFiniteMagnitude
      }
    }
    var exact: Bool { if case .exactly = self { return true } else { return false } }
  }

  /** ViewGroup.getChildMeasureSpec. */
  private static func room(_ of: Room, less: CGFloat, for side: Side?) -> Room {
    if case .points(let n)? = side { return .exactly(n) }
    let left = max(0, of.value - less)
    switch of {
    case .exactly: if case .match? = side { return .exactly(left) } else { return .atMost(left) }
    case .atMost: return .atMost(left)
    case .free: return .free
    }
  }

  public func layout(_ size: CGSize) {
    measure(.exactly(size.width), .exactly(size.height))
    place(CGPoint.zero)
  }

  private var pad: Edges {
    let p = props.padding ?? Edges(), b = props.borderWidth ?? Edges()
    return Edges(top: p.top + b.top, right: p.right + b.right, bottom: p.bottom + b.bottom, left: p.left + b.left)
  }
  private var margin: Edges { props.margin ?? Edges() }
  private var across: CGFloat { margin.left + margin.right }
  private var down: CGFloat { margin.top + margin.bottom }

  private func settle(_ w: Room, _ h: Room, _ content: CGSize) {
    func side(_ r: Room, _ c: CGFloat) -> CGFloat {
      switch r {
      case .exactly(let v): return v
      case .atMost(let v): return min(v, c)
      case .free: return c
      }
    }
    size = CGSize(width: side(w, content.width), height: side(h, content.height))
  }

  private func measure(_ w: Room, _ h: Room) {
    if isText { return measureText(w, h) }
    if isPicture { return settle(w, h, .zero) }
    if isOverlap { return measureOverlap(w, h) }
    measureLinear(w, h)
  }

  private func measureOverlap(_ w: Room, _ h: Room) {
    let p = pad
    var most = CGSize.zero
    for c in children {
      c.measure(Self.room(w, less: p.left + p.right + c.across, for: c.props.width), Self.room(h, less: p.top + p.bottom + c.down, for: c.props.height))
      most.width = max(most.width, c.size.width + c.across)
      most.height = max(most.height, c.size.height + c.down)
    }
    settle(w, h, CGSize(width: most.width + p.left + p.right, height: most.height + p.top + p.bottom))
    for c in children {
      var again = false
      var cw = Room.exactly(c.size.width), ch = Room.exactly(c.size.height)
      if case .match? = c.props.width, !w.exact { cw = .exactly(max(0, size.width - p.left - p.right - c.across)); again = true }
      if case .match? = c.props.height, !h.exact { ch = .exactly(max(0, size.height - p.top - p.bottom - c.down)); again = true }
      if again { c.measure(cw, ch) }
    }
  }

  /** LinearLayout: each child's own size, then what is left over (or lacking) shared by weight. */
  private func measureLinear(_ w: Room, _ h: Room) {
    let row = props.orientation == "HORIZONTAL"
    let p = pad
    let along = row ? w : h, cross = row ? h : w
    let padAlong = row ? p.left + p.right : p.top + p.bottom, padCross = row ? p.top + p.bottom : p.left + p.right
    let gap = (props.separator?.size ?? 0) * CGFloat(max(0, children.count - 1))
    func main(_ c: WidgetTree) -> CGFloat { row ? c.size.width : c.size.height }
    func outer(_ c: WidgetTree) -> CGFloat { row ? c.across : c.down }
    func side(_ c: WidgetTree) -> Side? { row ? c.props.width : c.props.height }
    func give(_ c: WidgetTree, _ m: Room) {
      let x = Self.room(cross, less: padCross + (row ? c.down : c.across), for: row ? c.props.height : c.props.width)
      if row { c.measure(m, x) } else { c.measure(x, m) }
    }
    var used = gap
    var weights: CGFloat = 0
    for c in children {
      let weight = c.props.weight ?? 0
      weights += weight
      if weight > 0, along.exact, case .points(0)? = side(c) {
        c.size = .zero
        used += outer(c)
        continue
      }
      // With a weight before it, a child is measured as if nothing were taken yet.
      give(c, Self.room(along, less: padAlong + outer(c) + (weights == 0 ? used : 0), for: side(c)))
      used += main(c) + outer(c)
    }
    let whole: CGFloat
    switch along {
    case .exactly(let v): whole = v
    case .atMost(let v): whole = min(v, used + padAlong)
    case .free: whole = used + padAlong
    }
    var left = whole - used - padAlong
    if weights > 0, left != 0 {
      var still = weights
      for c in children {
        let weight = c.props.weight ?? 0
        guard weight > 0 else { continue }
        let share = left * weight / still
        left -= share
        still -= weight
        var mine = main(c) + share
        if case .points(0)? = side(c) { mine = along.exact ? share : mine }
        give(c, .exactly(max(0, mine)))
      }
    }
    let most = children.map { row ? $0.size.height + $0.down : $0.size.width + $0.across }.max() ?? 0
    let content = row ? CGSize(width: whole, height: most + padCross) : CGSize(width: most + padCross, height: whole)
    settle(w, h, content)
    if row { size.width = whole } else { size.height = whole }
    if !cross.exact {
      // A child as wide as its parent, once the parent knows how wide it is.
      let full = (row ? size.height : size.width) - padCross
      for c in children {
        guard case .match? = row ? c.props.height : c.props.width else { continue }
        let x = Room.exactly(max(0, full - (row ? c.down : c.across)))
        if row { c.measure(.exactly(c.size.width), x) } else { c.measure(x, .exactly(c.size.height)) }
      }
    }
  }

  private func place(_ at: CGPoint) {
    frame = CGRect(origin: at, size: size)
    guard !children.isEmpty else { return }
    let p = pad
    if isOverlap {
      for c in children { c.place(CGPoint(x: at.x + p.left + c.margin.left, y: at.y + p.top + c.margin.top)) }
      return
    }
    let g = props.gravity ?? 0x800033
    // START and END are left and right: the trees are laid from the left already.
    let h = g & 7, v = g & 0x70
    let row = props.orientation == "HORIZONTAL"
    let gap = props.separator?.size ?? 0
    let total = children.reduce(gap * CGFloat(children.count - 1)) { $0 + (row ? $1.size.width + $1.across : $1.size.height + $1.down) }
    let roomW = size.width - p.left - p.right, roomH = size.height - p.top - p.bottom
    var x = at.x + p.left, y = at.y + p.top
    if row {
      if h == 1 { x += (roomW - total) / 2 } else if h == 5 { x += roomW - total }
      // Android sets a row's words on one line where the row is not centred.
      let base = v == 0x10 || v == 0x50 ? 0 : children.compactMap(\.baseline).max() ?? 0
      for c in children {
        x += c.margin.left
        var cy = y + c.margin.top
        if v == 0x10 { cy = y + (roomH - c.size.height) / 2 + c.margin.top - c.margin.bottom } else if v == 0x50 { cy = y + roomH - c.size.height - c.margin.bottom } else if let b = c.baseline { cy = y + base - b + c.margin.top }
        c.place(CGPoint(x: x, y: cy))
        x += c.size.width + c.margin.right + gap
      }
    } else {
      if v == 0x10 { y += (roomH - total) / 2 } else if v == 0x50 { y += roomH - total }
      for c in children {
        y += c.margin.top
        var cx = x + c.margin.left
        if h == 1 { cx = x + (roomW - c.size.width) / 2 + c.margin.left - c.margin.right } else if h == 5 { cx = x + roomW - c.size.width - c.margin.right }
        c.place(CGPoint(x: cx, y: y))
        y += c.size.height + c.margin.bottom + gap
      }
    }
  }

  /** From the top of the margin to the line its words stand on; nil for what has none. */
  private var baseline: CGFloat? {
    guard isText, let first = lines.first else { return nil }
    return margin.top + first.y + first.ascent
  }

  // MARK: the words

  struct TextLine {
    let line: CTLine
    let width: CGFloat
    /** Of its top, in its box. */
    let y: CGFloat
    let ascent: CGFloat
    let height: CGFloat
  }

  private func measureText(_ w: Room, _ h: Room) {
    let p = pad
    let wide = w.value == .greatestFiniteMagnitude ? w.value : max(0, w.value - p.left - p.right)
    let tall = h.value == .greatestFiniteMagnitude ? h.value : max(0, h.value - p.top - p.bottom)
    var points = props.fontSize ?? 12
    lines = WidgetWords.lines(self, size: points, width: wide)
    if props.adjustsFontSizeToFit == true {
      while points > 1, lines.contains(where: { $0.width > wide + 0.5 }) || WidgetWords.height(lines) > tall + 0.5 {
        points -= 0.5
        lines = WidgetWords.lines(self, size: points, width: wide)
      }
    }
    settle(w, h, CGSize(width: (lines.map(\.width).max() ?? 0).rounded(.up) + p.left + p.right, height: WidgetWords.height(lines).rounded(.up) + p.top + p.bottom))
  }

  /** The left edge of a line in its box. */
  func x(of line: TextLine) -> CGFloat {
    let p = pad
    let room = frame.width - p.left - p.right - line.width
    switch props.textAlign {
    case "left": return frame.minX + p.left
    case "right": return frame.minX + p.left + room
    case nil: return frame.minX + p.left + (WidgetWords.isRtl(props.text ?? "") ? room : 0)
    default: return frame.minX + p.left + room / 2
    }
  }
  var textTop: CGFloat { frame.minY + pad.top }
}

/** The app's own letters (assets/fonts), and how a word of them is broken into lines. */
enum WidgetWords {
  private static let files: [Bool: CGFont] = {
    var out: [Bool: CGFont] = [:]
    for (bold, name) in [(false, "IBMPlexSansArabic"), (true, "IBMPlexSansArabicBold")] {
      guard let url = find(name), let data = CGDataProvider(url: url as CFURL), let font = CGFont(data) else { continue }
      out[bold] = font
    }
    return out
  }()

  /** They are in the widgets' own part of the app; the app looks for them there. */
  private static func find(_ name: String) -> URL? {
    if let own = Bundle.main.url(forResource: name, withExtension: "ttf") { return own }
    guard let plugins = Bundle.main.builtInPlugInsURL else { return nil }
    return (try? FileManager.default.contentsOfDirectory(at: plugins, includingPropertiesForKeys: nil))?
      .map { $0.appendingPathComponent(name + ".ttf") }.first { FileManager.default.fileExists(atPath: $0.path) }
  }

  static func font(_ size: CGFloat, bold: Bool) -> CTFont {
    if let f = files[bold] { return CTFontCreateWithGraphicsFont(f, size, nil, nil) }
    return UIFont.systemFont(ofSize: size, weight: bold ? .bold : .regular) as CTFont
  }

  static func isRtl(_ s: String) -> Bool {
    for u in s.unicodeScalars {
      switch u.value {
      case 0x0590...0x08FF, 0xFB1D...0xFDFF, 0xFE70...0xFEFF: return !(0x0660...0x0669).contains(u.value) && !(0x06F0...0x06F9).contains(u.value)
      case 0x41...0x5A, 0x61...0x7A, 0xC0...0x24F: return false
      default: continue
      }
    }
    return false
  }

  static func height(_ lines: [WidgetTree.TextLine]) -> CGFloat { lines.last.map { $0.y + $0.height } ?? 0 }

  static func line(_ text: String, _ font: CTFont, rtl: Bool, spacing: CGFloat = 0) -> CTLine {
    var direction: CTWritingDirection = rtl ? .rightToLeft : .leftToRight
    let style = withUnsafeMutablePointer(to: &direction) { p in
      CTParagraphStyleCreate([CTParagraphStyleSetting(spec: .baseWritingDirection, valueSize: MemoryLayout<CTWritingDirection>.size, value: p)], 1)
    }
    var a: [NSAttributedString.Key: Any] = [.init(kCTFontAttributeName as String): font, .init(kCTParagraphStyleAttributeName as String): style]
    if spacing != 0 { a[.init(kCTKernAttributeName as String)] = spacing }
    return CTLineCreateWithAttributedString(NSAttributedString(string: text, attributes: a))
  }

  static func lines(_ node: WidgetTree, size: CGFloat, width: CGFloat) -> [WidgetTree.TextLine] {
    let text = node.props.text ?? ""
    let f = font(size, bold: node.bold)
    let ascent = CTFontGetAscent(f), descent = CTFontGetDescent(f)
    let tall = max(node.props.lineHeight ?? 0, ascent + descent)
    let most = node.props.maxLines ?? Int.max
    var out: [WidgetTree.TextLine] = []
    func add(_ l: CTLine) {
      out.append(.init(line: l, width: CGFloat(CTLineGetTypographicBounds(l, nil, nil, nil)), y: CGFloat(out.count) * tall, ascent: ascent + (tall - ascent - descent) / 2, height: tall))
    }
    for paragraph in text.components(separatedBy: "\n") {
      if out.count >= most { break }
      let rtl = isRtl(paragraph)
      let whole = line(paragraph, f, rtl: rtl, spacing: node.props.letterSpacing ?? 0)
      if width == .greatestFiniteMagnitude || CTLineGetTypographicBounds(whole, nil, nil, nil) <= Double(width) + 0.5 {
        add(whole)
        continue
      }
      let ns = paragraph as NSString
      let typesetter = CTTypesetterCreateWithAttributedString(NSAttributedString(string: paragraph, attributes: [.init(kCTFontAttributeName as String): f]))
      var at = 0
      while at < ns.length, out.count < most {
        let last = out.count == most - 1
        var n = CTTypesetterSuggestLineBreak(typesetter, at, Double(width))
        if last, at + n < ns.length {
          // The last line there is room for: what remains, cut with «…».
          var keep = CTTypesetterSuggestClusterBreak(typesetter, at, Double(width))
          var cut = line(ns.substring(with: NSRange(location: at, length: keep)).trimmingCharacters(in: .whitespaces) + "…", f, rtl: rtl)
          while keep > 1, CTLineGetTypographicBounds(cut, nil, nil, nil) > Double(width) {
            keep -= 1
            cut = line(ns.substring(with: NSRange(location: at, length: keep)).trimmingCharacters(in: .whitespaces) + "…", f, rtl: rtl)
          }
          add(cut)
          break
        }
        if n <= 0 { n = 1 }
        add(line(ns.substring(with: NSRange(location: at, length: n)).trimmingCharacters(in: .whitespaces), f, rtl: rtl))
        at += n
      }
    }
    return out
  }

  /** The line's letters as one shape, standing on `at` (its left edge, its baseline), with y going down. */
  static func path(_ line: CTLine, at: CGPoint) -> Path {
    let out = CGMutablePath()
    for run in CTLineGetGlyphRuns(line) as! [CTRun] {
      let n = CTRunGetGlyphCount(run)
      var glyphs = [CGGlyph](repeating: 0, count: n), places = [CGPoint](repeating: .zero, count: n)
      CTRunGetGlyphs(run, CFRange(), &glyphs)
      CTRunGetPositions(run, CFRange(), &places)
      let attributes = CTRunGetAttributes(run) as NSDictionary
      let font = attributes[kCTFontAttributeName] as! CTFont
      for i in 0..<n {
        guard let g = CTFontCreatePathForGlyph(font, glyphs[i], nil) else { continue }
        out.addPath(g, transform: CGAffineTransform(a: 1, b: 0, c: 0, d: -1, tx: at.x + places[i].x, ty: at.y - places[i].y))
      }
    }
    return Path(out)
  }
}
