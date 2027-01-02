import SwiftUI
import WidgetKit

/** The twelve widgets of Android (app.json), with the same names, each in the sizes of an iPhone that suit it. */
@main
struct HomeWidgets: WidgetBundle {
  var body: some Widget {
    FirstWidgets().body
    MoreWidgets().body
  }
}

struct FirstWidgets: WidgetBundle {
  var body: some Widget {
    AzkarTimes()
    AzkarAll()
    AzkarHadith()
    AzkarAlerts()
    AzkarShield()
    AzkarBoard()
  }
}

struct MoreWidgets: WidgetBundle {
  var body: some Widget {
    AzkarWird()
    PrayerWide()
    PrayerLine()
    PrayerList()
    PrayerArc()
    PrayerTimes()
  }
}

struct Moment: TimelineEntry {
  let date: Date
  let tree: WidgetTree?
  let file: WidgetStore.File?
}

/** The moments the app wrote, and no others: nothing is worked out here. */
struct Moments: TimelineProvider {
  let kind: String

  private func name(_ c: Context) -> String {
    let n = c.family == .systemSmall ? "small" : c.family == .systemLarge ? "large" : "medium"
    // The size this phone really gives, which the app draws for from then on.
    WidgetStore.defaults?.set([c.displaySize.width, c.displaySize.height], forKey: "size.\(n)")
    return n
  }

  func placeholder(in context: Context) -> Moment { Moment(date: Date(), tree: nil, file: nil) }

  func getSnapshot(in context: Context, completion: @escaping (Moment) -> Void) {
    let file = WidgetStore.read(kind, name(context))
    let now = Date().timeIntervalSince1970 * 1000
    completion(Moment(date: Date(), tree: (file?.entries.last { $0.at <= now } ?? file?.entries.first)?.tree, file: file))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<Moment>) -> Void) {
    guard let file = WidgetStore.read(kind, name(context)), !file.entries.isEmpty else {
      return completion(Timeline(entries: [Moment(date: Date(), tree: nil, file: nil)], policy: .never))
    }
    let now = Date().timeIntervalSince1970 * 1000
    let first = file.entries.lastIndex { $0.at <= now } ?? 0
    // A part of them at a time, so the phone is never given more than it keeps; then it asks again.
    let part = file.entries[first..<min(file.entries.count, first + 24)]
    let entries = part.map { Moment(date: max(Date(), Date(timeIntervalSince1970: $0.at / 1000)), tree: $0.tree, file: file) }
    completion(Timeline(entries: entries, policy: first + 24 < file.entries.count ? .atEnd : .never))
  }
}

struct MomentView: View {
  let kind: String
  let moment: Moment
  @Environment(\.widgetFamily) private var family

  var body: some View {
    if #available(iOS 17.0, *) {
      content(ground: false).containerBackground(for: .widget) { WidgetPicture.back(moment.tree, kind: kind) }
    } else {
      content(ground: true)
    }
  }

  @ViewBuilder private func content(ground: Bool) -> some View {
    if let tree = moment.tree, let file = moment.file {
      WidgetPicture(kind: kind, root: tree, svgs: file.svgs, digits: file.digits, made: CGSize(width: file.w, height: file.h), ground: ground, small: family == .systemSmall)
    } else {
      // Before the app was ever opened.
      Text("افتح درع المسلم").font(Font(WidgetWords.font(15, bold: true))).foregroundStyle(.white).frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(ground ? Color(red: 0.06, green: 0.14, blue: 0.28) : .clear)
    }
  }
}

private func made(_ kind: String, _ name: String, _ about: String, _ families: [WidgetFamily]) -> some WidgetConfiguration {
  StaticConfiguration(kind: kind, provider: Moments(kind: kind)) { MomentView(kind: kind, moment: $0) }
    .configurationDisplayName(name)
    .description(about)
    .supportedFamilies(families)
    .contentMarginsDisabled()
}

struct AzkarTimes: Widget {
  var body: some WidgetConfiguration {
    made("AzkarTimes", "درع المسلم", "مواقيت الصلاة والعد التنازلي ودرجة الحرارة والدرع", [.systemMedium])
  }
}

struct AzkarAll: Widget {
  var body: some WidgetConfiguration {
    made("AzkarAll", "درع المسلم: الكل في واحد", "المواقيت وحديث اليوم وورد الختمة والتنبيهات في ويدجت واحد، تبدّل بينها بسهمين", [.systemMedium])
  }
}

struct AzkarHadith: Widget {
  var body: some WidgetConfiguration {
    made("AzkarHadith", "درع المسلم: حديث اليوم", "حديث اليوم كاملًا من برنامجك في «طالب العلم»", [.systemMedium, .systemLarge])
  }
}

struct AzkarAlerts: Widget {
  var body: some WidgetConfiguration {
    made("AzkarAlerts", "درع المسلم: التنبيهات", "ما ينتظرك اليوم والتنبيهات القادمة بأوقاتها", [.systemMedium])
  }
}

struct AzkarShield: Widget {
  var body: some WidgetConfiguration {
    made("AzkarShield", "درع المسلم: الدرع", "درع الأذكار ونسبته", [.systemSmall])
  }
}

struct AzkarBoard: Widget {
  var body: some WidgetConfiguration {
    made("AzkarBoard", "درع المسلم: اللوحة", "الدرع والمواقيت وأوسمة الأذكار", [.systemLarge])
  }
}

struct AzkarWird: Widget {
  var body: some WidgetConfiguration {
    made("AzkarWird", "درع المسلم: ورد الختمة", "ورد اليوم وتقدّم الختمة", [.systemMedium])
  }
}

struct PrayerWide: Widget {
  var body: some WidgetConfiguration {
    made("PrayerWide", "درع المسلم: الصلاة القادمة", "الصلاة القادمة والقوس والحرارة والصلوات الخمس والدرع", [.systemMedium])
  }
}

struct PrayerLine: Widget {
  var body: some WidgetConfiguration {
    made("PrayerLine", "درع المسلم: خط اليوم", "خط اليوم وعليه الصلوات الخمس، والشمس أو القمر يسير نحو الصلاة القادمة، والحرارة والدرع", [.systemMedium])
  }
}

struct PrayerList: Widget {
  var body: some WidgetConfiguration {
    made("PrayerList", "درع المسلم: الصلاة القادمة، قائمة", "الصلاة القادمة والعد التنازلي، والقوس فوق قائمة المواقيت، والدرع وتذكير الأذكار", [.systemLarge])
  }
}

struct PrayerArc: Widget {
  var body: some WidgetConfiguration {
    made("PrayerArc", "درع المسلم: الصلاة القادمة، القوس", "القوس بعرض الأداة والحرارة، والصلاة القادمة، وشبكة المواقيت، والدرع وتذكير الأذكار", [.systemLarge])
  }
}

struct PrayerTimes: Widget {
  var body: some WidgetConfiguration {
    made("PrayerTimes", "درع المسلم: المواقيت والقوس", "القوس والحرارة فوق قائمة المواقيت الست، والدرع", [.systemSmall])
  }
}
