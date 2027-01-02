import AlarmKit
import CryptoKit
import Foundation
import SwiftUI

/**
 «الأذان كمنبّه»: the coming adhans as the system's own alarms (AlarmKit, iOS 26), which sound in silent mode and through a
 Focus, with the same clip a notification plays. Only when the reader turned it on and allowed it.
 https://developer.apple.com/documentation/alarmkit
 */
@available(iOS 26.0, *)
enum AdhanAlarms {
  nonisolated struct Nothing: AlarmMetadata {}

  private struct Item: Decodable {
    let id: String
    let at: Double
    let title: String
    let stop: String
    let sound: String
  }

  static var state: String {
    switch AlarmManager.shared.authorizationState {
    case .authorized: return "on"
    case .denied: return "off"
    default: return "ask"
    }
  }

  static func ask() async -> Bool {
    (try? await AlarmManager.shared.requestAuthorization()) == .authorized
  }

  /** These and no others; the ones already right are left alone. Returns the moment they reach, in epoch ms. */
  static func set(_ json: String) async -> Double {
    let manager = AlarmManager.shared
    let items = ((try? JSONDecoder().decode([Item].self, from: Data(json.utf8))) ?? []).sorted { $0.at < $1.at }
    let wanted = Dictionary(items.map { (key($0), $0) }, uniquingKeysWith: { a, _ in a })
    let held = (try? manager.alarms) ?? []
    for alarm in held where wanted[alarm.id] == nil && alarm.state != .alerting { try? manager.cancel(id: alarm.id) }
    guard !items.isEmpty, manager.authorizationState == .authorized else { return 0 }
    let there = Set(held.map(\.id))
    var until = 0.0
    for item in items {
      let id = key(item)
      if !there.contains(id) {
        let stop = AlarmButton(text: LocalizedStringResource(stringLiteral: item.stop), textColor: .white, systemImageName: "stop.fill")
        let alert = AlarmPresentation.Alert(title: LocalizedStringResource(stringLiteral: item.title), stopButton: stop)
        let attributes = AlarmAttributes<Nothing>(presentation: AlarmPresentation(alert: alert), metadata: Nothing(), tintColor: Color(red: 0.12, green: 0.54, blue: 0.35))
        do {
          _ = try await manager.schedule(id: id, configuration: .alarm(schedule: .fixed(Date(timeIntervalSince1970: item.at / 1000)), attributes: attributes, sound: .named(item.sound)))
        } catch {
          // The phone holds no more: what is set is kept, and from here on the notifications sound.
          break
        }
      }
      until = item.at
    }
    return until
  }

  /** The same adhan at the same minute with the same voice is the same alarm. */
  private static func key(_ item: Item) -> UUID {
    var b = Array(SHA256.hash(data: Data("\(item.id)|\(Int(item.at))|\(item.sound)|\(item.title)".utf8)).prefix(16))
    b[6] = b[6] & 0x0F | 0x50
    b[8] = b[8] & 0x3F | 0x80
    return UUID(uuid: (b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7], b[8], b[9], b[10], b[11], b[12], b[13], b[14], b[15]))
  }
}
