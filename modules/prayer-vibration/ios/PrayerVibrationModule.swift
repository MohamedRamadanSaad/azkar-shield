import AVFoundation
import AudioToolbox
import ExpoModulesCore
import ImageIO
import UIKit

/**
 The part of PrayerVibrationModule.kt an iPhone allows: a sound played inside the app, the screen kept awake, and
 the pages of a PDF. The alarms, the service and the settings pages of Android have nothing here: the adhan and the
 reminders are the system's own notifications (src/services/notifications.ts), so those calls do nothing.
 */
public class PrayerVibrationModule: Module {
  private let pages = DispatchQueue(label: "org.sabil.pdf")
  private var player: AVAudioPlayer?
  private var playing: String?
  private var starting = false
  private var end: DispatchWorkItem?

  public func definition() -> ModuleDefinition {
    Name("PrayerVibration")

    Function("schedule") { (_: [Double]) in }
    Function("cancel") {}
    Function("scheduleNudges") { (_: [Double], _: [Double]) in }
    Function("scheduleAlarms") { (_: String) in }
    Function("dismissNudges") { (_: Double) in }
    Function("isMuted") { () -> Bool in false }

    Function("playSound") { (json: String) in
      // Said to be playing from now, so the adhan screen that asks at once does not think it silent.
      self.playing = json
      self.starting = true
      DispatchQueue.main.async { self.play(json) }
    }
    Function("stopSound") {
      DispatchQueue.main.async { self.stop() }
    }
    Function("playingAlarm") { () -> String? in
      self.starting || self.player?.isPlaying == true ? self.playing : nil
    }

    Function("keepScreenOn") { (on: Bool) -> Bool in
      DispatchQueue.main.async { UIApplication.shared.isIdleTimerDisabled = on }
      return true
    }

    AsyncFunction("makeClip") { (uri: String, whole: Bool) -> String? in
      Clips.make(uri, whole: whole)
    }.runOnQueue(pages)

    Function("alarmsState") { () -> String in
      if #available(iOS 26.0, *) { return AdhanAlarms.state }
      return "none"
    }
    AsyncFunction("askAlarms") { () async -> Bool in
      if #available(iOS 26.0, *) { return await AdhanAlarms.ask() }
      return false
    }
    AsyncFunction("setAlarms") { (json: String) async -> Double in
      if #available(iOS 26.0, *) { return await AdhanAlarms.set(json) }
      return 0
    }

    AsyncFunction("pdfCount") { (path: String) -> Int in
      CGPDFDocument(URL(fileURLWithPath: path) as CFURL)?.numberOfPages ?? 0
    }.runOnQueue(pages)

    AsyncFunction("pdfPage") { (path: String, page: Int, width: Int, out: String) -> Bool in
      Self.draw(path, page, width, out)
    }.runOnQueue(pages)
  }

  /** One sound: {kind: raw|uri, source, seconds, quiet?, fallback?}, as AlarmSoundService.kt plays it. */
  private func play(_ json: String) {
    stop()
    defer { starting = false }
    guard let item = (try? JSONSerialization.jsonObject(with: Data(json.utf8))) as? [String: Any] else { return }
    let source = item["source"] as? String ?? ""
    let url = item["kind"] as? String == "uri" ? URL(string: source).map(Clips.resolved) : Self.shipped(source)
    guard let at = url ?? (item["fallback"] as? String).flatMap(Self.shipped) else {
      // The iqama with no sound of its own: its vibration.
      if item["quiet"] as? String == "buzz" { AudioServicesPlaySystemSound(kSystemSoundID_Vibrate) }
      return
    }
    let session = AVAudioSession.sharedInstance()
    try? session.setCategory(.playback, mode: .default)
    try? session.setActive(true)
    guard let p = try? AVAudioPlayer(contentsOf: at), p.play() else { return }
    player = p
    playing = json
    let seconds = (item["seconds"] as? NSNumber)?.doubleValue ?? 0
    if seconds > 0 {
      let work = DispatchWorkItem { [weak self] in self?.stop() }
      end = work
      DispatchQueue.main.asyncAfter(deadline: .now() + seconds, execute: work)
    }
  }

  private func stop() {
    end?.cancel()
    end = nil
    player?.stop()
    player = nil
    playing = nil
  }

  /** A sound shipped with the app, by its name with no ending, as in Android's res/raw. */
  private static func shipped(_ name: String) -> URL? {
    name.isEmpty ? nil : Bundle.main.url(forResource: name, withExtension: "mp3")
  }

  /** Page [n] (from 1) of the file, [width] pixels wide, as a JPEG at [out]: the same picture PdfPages.kt makes. */
  private static func draw(_ path: String, _ n: Int, _ width: Int, _ out: String) -> Bool {
    guard let doc = CGPDFDocument(URL(fileURLWithPath: path) as CFURL), let page = doc.page(at: n) else { return false }
    let box = page.getBoxRect(.cropBox)
    let turned = abs(page.rotationAngle % 180) == 90
    let size = turned ? CGSize(width: box.height, height: box.width) : box.size
    guard size.width > 0, size.height > 0 else { return false }
    let w = max(200, min(2400, width))
    let h = max(1, min(5000, Int(CGFloat(w) * size.height / size.width)))
    guard let ctx = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else { return false }
    let whole = CGRect(x: 0, y: 0, width: w, height: h)
    ctx.setFillColor(CGColor(red: 1, green: 1, blue: 1, alpha: 1))
    ctx.fill(whole)
    // getDrawingTransform never enlarges a page, so the scale is given first.
    let scale = CGFloat(w) / size.width
    ctx.scaleBy(x: scale, y: scale)
    ctx.concatenate(page.getDrawingTransform(.cropBox, rect: CGRect(origin: .zero, size: size), rotate: 0, preserveAspectRatio: true))
    ctx.drawPDFPage(page)
    guard let image = ctx.makeImage() else { return false }
    let to = URL(fileURLWithPath: out)
    let part = URL(fileURLWithPath: out + ".part")
    let files = FileManager.default
    try? files.createDirectory(at: to.deletingLastPathComponent(), withIntermediateDirectories: true)
    guard let file = CGImageDestinationCreateWithURL(part as CFURL, "public.jpeg" as CFString, 1, nil) else { return false }
    CGImageDestinationAddImage(file, image, [kCGImageDestinationLossyCompressionQuality: 0.88] as CFDictionary)
    guard CGImageDestinationFinalize(file) else { return false }
    try? files.removeItem(at: to)
    return (try? files.moveItem(at: part, to: to)) != nil
  }
}
