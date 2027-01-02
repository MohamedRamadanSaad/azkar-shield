import AVFoundation
import ExpoModulesCore
import UIKit

/**
 «التسميع» on the iPhone, with the same functions as TasmeeMicModule.kt: the microphone as 16 kHz mono PCM, each
 100 ms to JS as base64 little-endian 16-bit samples with its level, only between start() and stop(). A
 recording is kept only when the reader agreed, in a folder of the app that no backup takes. Nothing is sent.
 */
public class TasmeeMicModule: Module {
  private var engine: AVAudioEngine?
  private var observers: [NSObjectProtocol] = []
  private var before: (category: AVAudioSession.Category, mode: AVAudioSession.Mode, options: AVAudioSession.CategoryOptions)?
  private let lock = NSLock()
  private var pending = Data()
  private var wav: FileHandle?
  private var wavBytes = 0
  private var exporter: Exporter?

  public func definition() -> ModuleDefinition {
    Name("TasmeeMic")
    Events("onPcm", "onMicError")

    Function("granted") { () -> Bool in
      AVAudioSession.sharedInstance().recordPermission == .granted
    }

    Function("start") { (rate: Int) -> Bool in
      self.start(Double(rate))
    }

    Function("stop") {
      self.stop()
    }

    Function("privateDir") { () -> String? in
      Self.privateDir()?.path
    }

    Function("beginFile") { (path: String) -> Bool in
      self.beginFile(path)
    }

    Function("endFile") { () -> Double in
      self.endFile()
    }

    AsyncFunction("encodeM4a") { (src: String, dst: String) -> Bool in
      Self.encodeM4a(src, dst)
    }

    AsyncFunction("decodeToPcm") { (src: String, dst: String) -> Int in
      Self.decodeToPcm(src, dst)
    }

    AsyncFunction("shareCopy") { (path: String, name: String) -> String? in
      guard let out = Self.shareDir()?.appendingPathComponent(name) else { return nil }
      do {
        try FileManager.default.copyItem(atPath: path, toPath: out.path)
        return out.path
      } catch {
        return nil
      }
    }

    AsyncFunction("zipToShare") { (paths: [String], names: [String], name: String) -> String? in
      Self.zip(paths, names, name)
    }

    Function("writeText") { (path: String, text: String) -> Bool in
      let url = URL(fileURLWithPath: path)
      try? FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
      return (try? text.write(to: url, atomically: true, encoding: .utf8)) != nil
    }

    // «حفظ في ملفات الهاتف»: the phone's own page for choosing where the file goes. Null when he backed out.
    AsyncFunction("exportAudio") { (path: String, name: String, _: String, promise: Promise) in
      guard let dir = Self.shareDir(), let top = self.appContext?.utilities?.currentViewController() else { return promise.resolve(nil) }
      let copy = dir.appendingPathComponent(name)
      do {
        try FileManager.default.copyItem(atPath: path, toPath: copy.path)
      } catch {
        return promise.resolve(nil)
      }
      let picker = UIDocumentPickerViewController(forExporting: [copy], asCopy: true)
      let exporter = Exporter { [weak self] url in
        self?.exporter = nil
        promise.resolve(url?.absoluteString)
      }
      self.exporter = exporter
      picker.delegate = exporter
      top.present(picker, animated: true)
    }.runOnQueue(.main)

    OnDestroy {
      self.stop()
      _ = self.endFile()
    }
  }

  // MARK: the microphone

  private func start(_ rate: Double) -> Bool {
    if engine != nil { return true }
    let session = AVAudioSession.sharedInstance()
    guard session.recordPermission == .granted else { return false }
    before = (session.category, session.mode, session.categoryOptions)
    do {
      // The voice as it is: «measurement» leaves the system's own corrections of the sound out.
      try session.setCategory(.playAndRecord, mode: .measurement, options: [.defaultToSpeaker, .allowBluetooth])
      try session.setActive(true)
      try open(rate)
    } catch {
      sendEvent("onMicError", ["message": error.localizedDescription])
      stop()
      return false
    }
    let center = NotificationCenter.default
    observers = [
      // A call, or another app that takes the microphone: as the microphone stopping by itself.
      center.addObserver(forName: AVAudioSession.interruptionNotification, object: session, queue: nil) { [weak self] n in
        guard (n.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt) == AVAudioSession.InterruptionType.began.rawValue else { return }
        self?.sendEvent("onMicError", ["message": "interrupted"])
      },
      // Headphones put in or taken out: the engine has stopped, and opens again on what is there now.
      center.addObserver(forName: .AVAudioEngineConfigurationChange, object: nil, queue: .main) { [weak self] n in
        guard let self, let old = self.engine, (n.object as? AVAudioEngine) === old else { return }
        old.inputNode.removeTap(onBus: 0)
        old.stop()
        do {
          try self.open(rate)
        } catch {
          self.sendEvent("onMicError", ["message": error.localizedDescription])
        }
      },
    ]
    return true
  }

  private func open(_ rate: Double) throws {
    let engine = AVAudioEngine()
    let input = engine.inputNode
    let from = input.outputFormat(forBus: 0)
    guard from.sampleRate > 0, from.channelCount > 0,
      let to = AVAudioFormat(commonFormat: .pcmFormatInt16, sampleRate: rate, channels: 1, interleaved: true),
      let converter = AVAudioConverter(from: from, to: to)
    else { throw NSError(domain: "TasmeeMic", code: 1, userInfo: [NSLocalizedDescriptionKey: "no input"]) }
    lock.lock()
    pending.removeAll()
    lock.unlock()
    input.installTap(onBus: 0, bufferSize: AVAudioFrameCount(from.sampleRate / 10), format: from) { [weak self] buffer, _ in
      self?.take(buffer, converter, to, rate)
    }
    engine.prepare()
    self.engine = engine
    try engine.start()
  }

  private func take(_ buffer: AVAudioPCMBuffer, _ converter: AVAudioConverter, _ to: AVAudioFormat, _ rate: Double) {
    let room = AVAudioFrameCount(Double(buffer.frameLength) * rate / buffer.format.sampleRate) + 64
    guard let out = AVAudioPCMBuffer(pcmFormat: to, frameCapacity: room) else { return }
    var given = false
    var failure: NSError?
    converter.convert(to: out, error: &failure) { _, status in
      if given {
        status.pointee = .noDataNow
        return nil
      }
      given = true
      status.pointee = .haveData
      return buffer
    }
    guard failure == nil, out.frameLength > 0, let samples = out.int16ChannelData?[0] else { return }
    let chunk = Int(rate / 10) * 2
    var ready: [Data] = []
    lock.lock()
    pending.append(UnsafeBufferPointer(start: samples, count: Int(out.frameLength)))
    while pending.count >= chunk {
      let piece = Data(pending.prefix(chunk))
      pending.removeFirst(chunk)
      ready.append(piece)
      if let f = wav {
        do {
          try f.write(contentsOf: piece)
          wavBytes += piece.count
        } catch {
          // A full phone: the recording ends here; the recitation goes on.
          closeWav()
        }
      }
    }
    lock.unlock()
    for piece in ready {
      let sum = piece.withUnsafeBytes { raw -> Double in
        raw.bindMemory(to: Int16.self).reduce(0.0) { $0 + pow(Double($1) / 32768.0, 2) }
      }
      let rms = (sum / Double(piece.count / 2)).squareRoot()
      sendEvent("onPcm", ["data": piece.base64EncodedString(), "rate": Int(rate), "db": rms > 0 ? 20 * log10(rms) : -120.0])
    }
  }

  private func stop() {
    observers.forEach(NotificationCenter.default.removeObserver)
    observers = []
    if let engine {
      engine.inputNode.removeTap(onBus: 0)
      engine.stop()
    }
    engine = nil
    // The session as it was, so the recitations play as loud as before.
    if let before {
      let session = AVAudioSession.sharedInstance()
      try? session.setActive(false, options: .notifyOthersOnDeactivation)
      try? session.setCategory(before.category, mode: before.mode, options: before.options)
    }
    before = nil
  }

  // MARK: the kept recording

  /** Out of every backup, as Android's no-backup folder: the policy says the voice stays on the phone. */
  private static func privateDir() -> URL? {
    guard var dir = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first?.appendingPathComponent("private", isDirectory: true) else { return nil }
    try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
    var values = URLResourceValues()
    values.isExcludedFromBackup = true
    try? dir.setResourceValues(values)
    return dir
  }

  private static func header(_ bytes: Int, _ rate: Int) -> Data {
    var h = Data()
    func word(_ v: UInt32) { withUnsafeBytes(of: v.littleEndian) { h.append(contentsOf: $0) } }
    func half(_ v: UInt16) { withUnsafeBytes(of: v.littleEndian) { h.append(contentsOf: $0) } }
    h.append(contentsOf: "RIFF".utf8); word(UInt32(36 + bytes)); h.append(contentsOf: "WAVEfmt ".utf8)
    word(16); half(1); half(1); word(UInt32(rate)); word(UInt32(rate * 2)); half(2); half(16)
    h.append(contentsOf: "data".utf8); word(UInt32(bytes))
    return h
  }

  private func beginFile(_ path: String) -> Bool {
    lock.lock()
    defer { lock.unlock() }
    closeWav()
    let url = URL(fileURLWithPath: path)
    let files = FileManager.default
    do {
      try files.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
      // The timeline beside it, as on Android.
      let side = url.deletingPathExtension().appendingPathExtension("json")
      if url.pathExtension == "wav", !files.fileExists(atPath: side.path) { try Data("[]".utf8).write(to: side) }
      try Self.header(0, 16000).write(to: url)
      let f = try FileHandle(forWritingTo: url)
      try f.seekToEnd()
      wav = f
      wavBytes = 0
      return true
    } catch {
      return false
    }
  }

  /** Called with the lock held. */
  private func closeWav() {
    guard let f = wav else { return }
    wav = nil
    try? f.seek(toOffset: 0)
    try? f.write(contentsOf: Self.header(wavBytes, 16000))
    try? f.close()
  }

  private func endFile() -> Double {
    lock.lock()
    defer { lock.unlock() }
    guard wav != nil else { return 0 }
    let ms = Double(wavBytes) * 1000 / 32000
    closeWav()
    return ms
  }

  private static func encodeM4a(_ src: String, _ dst: String) -> Bool {
    let files = FileManager.default
    let out = URL(fileURLWithPath: dst)
    // Under another name until it is whole; the ending says the kind of file.
    let part = out.deletingPathExtension().appendingPathExtension("part.m4a")
    try? files.removeItem(at: part)
    do {
      let input = try AVAudioFile(forReading: URL(fileURLWithPath: src))
      guard input.length > 0 else { return false }
      try autoreleasepool {
        let output = try AVAudioFile(forWriting: part, settings: [
          AVFormatIDKey: kAudioFormatMPEG4AAC,
          AVSampleRateKey: input.processingFormat.sampleRate,
          AVNumberOfChannelsKey: 1,
          AVEncoderBitRateKey: 32000,
        ], commonFormat: input.processingFormat.commonFormat, interleaved: input.processingFormat.isInterleaved)
        try each(input) { try output.write(from: $0) }
      }
      try? files.removeItem(at: out)
      try files.moveItem(at: part, to: out)
      return true
    } catch {
      try? files.removeItem(at: part)
      return false
    }
  }

  private static func decodeToPcm(_ src: String, _ dst: String) -> Int {
    let out = URL(fileURLWithPath: dst)
    let files = FileManager.default
    do {
      let input = try AVAudioFile(forReading: URL(fileURLWithPath: src), commonFormat: .pcmFormatFloat32, interleaved: false)
      try files.createDirectory(at: out.deletingLastPathComponent(), withIntermediateDirectories: true)
      try Data().write(to: out)
      let f = try FileHandle(forWritingTo: out)
      defer { try? f.close() }
      let channels = Int(input.processingFormat.channelCount)
      try each(input) { b in
        guard let data = b.floatChannelData else { return }
        var samples = [Int16](repeating: 0, count: Int(b.frameLength))
        for i in 0..<samples.count {
          var sum: Float = 0
          for c in 0..<channels { sum += data[c][i] }
          samples[i] = Int16(max(-32768, min(32767, sum / Float(channels) * 32768)))
        }
        try f.write(contentsOf: samples.withUnsafeBytes { Data($0) })
      }
      return Int(input.processingFormat.sampleRate)
    } catch {
      try? files.removeItem(at: out)
      return 0
    }
  }

  private static func each(_ file: AVAudioFile, _ run: (AVAudioPCMBuffer) throws -> Void) throws {
    guard let buffer = AVAudioPCMBuffer(pcmFormat: file.processingFormat, frameCapacity: 16384) else { return }
    while file.framePosition < file.length {
      try file.read(into: buffer)
      if buffer.frameLength == 0 { break }
      try run(buffer)
    }
  }

  // MARK: sharing

  /** Only the latest share is kept: what was shared before goes. */
  private static func shareDir() -> URL? {
    let files = FileManager.default
    guard let dir = files.urls(for: .cachesDirectory, in: .userDomainMask).first?.appendingPathComponent("tasmee-share", isDirectory: true) else { return nil }
    try? files.removeItem(at: dir)
    try? files.createDirectory(at: dir, withIntermediateDirectories: true)
    return dir
  }

  private static func zip(_ paths: [String], _ names: [String], _ name: String) -> String? {
    let files = FileManager.default
    guard let dir = shareDir() else { return nil }
    let folder = dir.appendingPathComponent((name as NSString).deletingPathExtension, isDirectory: true)
    try? files.createDirectory(at: folder, withIntermediateDirectories: true)
    for (i, p) in paths.enumerated() where files.fileExists(atPath: p) {
      try? files.copyItem(atPath: p, toPath: folder.appendingPathComponent(i < names.count ? names[i] : (p as NSString).lastPathComponent).path)
    }
    let out = dir.appendingPathComponent(name)
    var failure: NSError?
    var done = false
    // The system hands a folder «for uploading» as one zip.
    NSFileCoordinator().coordinate(readingItemAt: folder, options: .forUploading, error: &failure) { zipped in
      done = (try? files.copyItem(at: zipped, to: out)) != nil
    }
    try? files.removeItem(at: folder)
    return done ? out.path : nil
  }
}

private final class Exporter: NSObject, UIDocumentPickerDelegate {
  private let done: (URL?) -> Void
  init(_ done: @escaping (URL?) -> Void) { self.done = done }
  func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) { done(urls.first) }
  func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) { done(nil) }
}
