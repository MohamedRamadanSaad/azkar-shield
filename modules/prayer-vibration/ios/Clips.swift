import AVFoundation
import CryptoKit

/**
 A sound of the phone's (the reader's own adhan, a clip he kept) as a notification can play it: linear PCM in a .caf of
 less than 30 seconds, in the app's Library/Sounds. Made once for each file.
 https://developer.apple.com/documentation/usernotifications/unnotificationsound
 */
enum Clips {
  private static let most = 29.5
  private static let fade = 1.5

  /** Its name; nil when it cannot be read, or when `whole` and it is longer than a notification allows. */
  static func make(_ uri: String, whole: Bool) -> String? {
    guard let src = URL(string: uri), let library = FileManager.default.urls(for: .libraryDirectory, in: .userDomainMask).first else { return nil }
    let files = FileManager.default
    let dir = library.appendingPathComponent("Sounds", isDirectory: true)
    // The app's folder has another path after each update: the file's own name is what stays.
    let name = "clip_" + SHA256.hash(data: Data(src.lastPathComponent.utf8)).prefix(8).map { String(format: "%02x", $0) }.joined() + ".caf"
    let out = dir.appendingPathComponent(name)
    do {
      let input = try AVAudioFile(forReading: resolved(src), commonFormat: .pcmFormatFloat32, interleaved: false)
      let rate = input.processingFormat.sampleRate
      let length = Double(input.length) / rate
      if whole && length > most { return nil }
      if files.fileExists(atPath: out.path) { return name }
      try files.createDirectory(at: dir, withIntermediateDirectories: true)
      let frames = AVAudioFrameCount(min(length, most) * rate)
      guard let buffer = AVAudioPCMBuffer(pcmFormat: input.processingFormat, frameCapacity: frames) else { return nil }
      try input.read(into: buffer, frameCount: frames)
      if length > most, let data = buffer.floatChannelData {
        // It is cut: it goes down softly rather than stopping.
        let tail = Int(fade * rate), from = Int(buffer.frameLength) - tail
        for c in 0..<Int(buffer.format.channelCount) where from > 0 {
          for i in 0..<tail { data[c][from + i] *= 1 - Float(i) / Float(tail) }
        }
      }
      let output = try AVAudioFile(forWriting: out, settings: [
        AVFormatIDKey: kAudioFormatLinearPCM, AVSampleRateKey: rate, AVNumberOfChannelsKey: buffer.format.channelCount,
        AVLinearPCMBitDepthKey: 16, AVLinearPCMIsFloatKey: false, AVLinearPCMIsBigEndianKey: false,
      ], commonFormat: .pcmFormatFloat32, interleaved: false)
      try output.write(from: buffer)
      return name
    } catch {
      try? files.removeItem(at: out)
      return nil
    }
  }

  /** A file kept in the app's documents before an update is looked for where they are now. */
  static func resolved(_ url: URL) -> URL {
    guard url.isFileURL, !FileManager.default.fileExists(atPath: url.path),
      let cut = url.path.range(of: "/Documents/"),
      let now = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first
    else { return url }
    return now.appendingPathComponent(String(url.path[cut.upperBound...]))
  }
}
