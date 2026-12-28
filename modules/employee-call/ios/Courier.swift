import AVFoundation
import UIKit

enum Courier {
  struct Failed: LocalizedError { let errorDescription: String? }

  static func turn(base: String, token: String, emp: String, body: Data) async throws -> String {
    let lost = Failed(errorDescription: "ما وصل بسبب الشبكة، جرب مرة ثانية.")
    func json(_ path: String, _ query: [String: String], _ body: Data?) async throws -> [String: Any] {
      guard let u = URL(string: base), var c = URLComponents(url: u.appendingPathComponent(path), resolvingAgainstBaseURL: false) else { throw lost }
      c.queryItems = query.map { URLQueryItem(name: $0.key, value: $0.value) }
      var r = URLRequest(url: c.url!)
      r.timeoutInterval = 45
      r.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
      if let body { r.httpMethod = "POST"; r.httpBody = body; r.setValue("application/octet-stream", forHTTPHeaderField: "Content-Type") }
      guard let (d, res) = try? await URLSession.shared.data(for: r), (res as? HTTPURLResponse)?.statusCode == 200,
            let j = try? JSONSerialization.jsonObject(with: d) as? [String: Any] else { throw lost }
      return j
    }

    var sent: String?
    for pause in [0.6, 1.5, 0] where sent == nil {
      sent = try? await json("api/turn", ["emp": emp, "hello": "0"], body)["id"] as? String
      if sent == nil, pause > 0 { try await Task.sleep(nanoseconds: UInt64(pause * 1_000_000_000)) }
    }
    guard let id = sent else { throw lost }
    var after = 0, heard = "", fails = 0
    while fails < 6 {
      guard let events = (try? await json("api/events", ["id": id, "after": String(after)], nil))?["events"] as? [[String: Any]] else {
        fails += 1
        try await Task.sleep(nanoseconds: 700_000_000)
        continue
      }
      if events.isEmpty { fails += 1 }
      after += events.count
      for e in events {
        switch e["type"] as? String {
        case "heard": heard = e["text"] as? String ?? ""
        case "error": throw Failed(errorDescription: e["text"] as? String)
        case "done": return heard.isEmpty ? e["text"] as? String ?? "" : heard
        default: break
        }
      }
    }
    throw lost
  }
}

enum Album {
  private static let dir: URL = {
    var d = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("photos")
    try? FileManager.default.createDirectory(at: d, withIntermediateDirectories: true)
    var v = URLResourceValues()
    v.isExcludedFromBackup = true
    try? d.setResourceValues(v)
    return d
  }()

  static func file(_ id: String) -> URL { dir.appendingPathComponent("\(id).jpg") }

  static func keep(_ uri: String, id: String) throws -> String {

    let d = uri.hasPrefix("data:") ? uri.firstIndex(of: ",").flatMap { Data(base64Encoded: String(uri[uri.index(after: $0)...])) } : URL(string: uri).flatMap { try? Data(contentsOf: $0) }
    guard let d, let image = UIImage(data: d) else { throw Courier.Failed(errorDescription: "ما قدرت أفتح الصورة.") }
    return try keep(image, id: id)
  }

  static func keep(_ image: UIImage, id: String) throws -> String {
    let k = min(1, 1600 / max(image.size.width * image.scale, image.size.height * image.scale))
    let size = CGSize(width: (image.size.width * image.scale * k).rounded(), height: (image.size.height * image.scale * k).rounded())
    let f = UIGraphicsImageRendererFormat()
    (f.scale, f.opaque) = (1, true)
    let small = UIGraphicsImageRenderer(size: size, format: f).jpegData(withCompressionQuality: 0.72) { _ in image.draw(in: CGRect(origin: .zero, size: size)) }
    try small.write(to: file(id), options: .atomic)
    return file(id).absoluteString
  }

  static func fetch(base: String, token: String, id: String) async throws -> String {
    try keep(try await Courier.turn(base: base, token: token, emp: "album", body: Data("GIVE\n\(id)".utf8)), id: id)
  }

  static func forget(_ id: String) { try? FileManager.default.removeItem(at: file(id)) }

  static func all() -> [String: String] {
    let names = (try? FileManager.default.contentsOfDirectory(atPath: dir.path)) ?? []
    return Dictionary(uniqueKeysWithValues: names.filter { $0.hasSuffix(".jpg") }.map { (String($0.dropLast(4)), dir.appendingPathComponent($0).absoluteString) })
  }

  static func wipe() { for (_, u) in all() { if let u = URL(string: u) { try? FileManager.default.removeItem(at: u) } } }
}

@MainActor final class Dictation {
  static let shared = Dictation()
  var onLevel: ((Double) -> Void)?

  private static let longest: TimeInterval = 600
  private var recorder: AVAudioRecorder?, timer: Timer?, paused = false
  var on: Bool { recorder != nil }

  private init() {

    NotificationCenter.default.addObserver(forName: AVAudioSession.interruptionNotification, object: nil, queue: .main) { n in
      let ended = (n.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt) == AVAudioSession.InterruptionType.ended.rawValue
      MainActor.assumeIsolated { if ended { Dictation.shared.goOn() } else { Dictation.shared.paused = Dictation.shared.on } }
    }
    NotificationCenter.default.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main) { _ in MainActor.assumeIsolated { Dictation.shared.goOn() } }
  }

  private func goOn() {
    guard let r = recorder, paused, !r.isRecording, !CallEngine.shared.busy else { return }
    try? AVAudioSession.sharedInstance().setActive(true)
    paused = !r.record(forDuration: Self.longest)
    Trace.log("dictation: resumed \(!paused)")
  }

  func start() async throws {
    let allowed = await withCheckedContinuation { c in AVAudioSession.sharedInstance().requestRecordPermission { c.resume(returning: $0) } }
    guard allowed else { throw CallError.noMicrophone }
    if let r = recorder, !r.isRecording, !paused { _ = stop(keep: false) }
    guard !CallEngine.shared.busy, recorder == nil else { throw CallError.busy }
    let s = AVAudioSession.sharedInstance()
    do {
      try s.setCategory(.playAndRecord, mode: .default, options: [.allowBluetoothHFP, .defaultToSpeaker])
      try s.setActive(true)
      recorder = try open()
    } catch {
      try? s.setActive(false, options: .notifyOthersOnDeactivation)
      throw error
    }
    paused = false
    let t = Timer(timeInterval: 0.08, repeats: true) { [weak self] _ in
      MainActor.assumeIsolated {
        guard let self, let r = self.recorder else { return }
        r.updateMeters()
        self.onLevel?(Double(min(1, pow(10, r.averagePower(forChannel: 0) / 20) * 6)))
      }
    }
    timer = t
    RunLoop.main.add(t, forMode: .common)
  }

  private func open() throws -> AVAudioRecorder {
    let u = FileManager.default.temporaryDirectory.appendingPathComponent("\(UUID().uuidString).m4a")
    let r = try AVAudioRecorder(url: u, settings: [AVFormatIDKey: kAudioFormatMPEG4AAC, AVSampleRateKey: 16_000, AVNumberOfChannelsKey: 1, AVEncoderBitRateKey: 32_000])
    r.isMeteringEnabled = true
    guard r.record(forDuration: Self.longest) else { try? FileManager.default.removeItem(at: u); throw CallError.noAudio }
    return r
  }

  func cut() throws -> Data? {
    guard let old = recorder else { throw CallError.noAudio }
    let new = try open(), long = old.currentTime > 0.4 || !old.isRecording
    recorder = new
    old.stop()
    defer { try? FileManager.default.removeItem(at: old.url) }
    return long ? try? Data(contentsOf: old.url) : nil
  }

  func stop(keep: Bool) -> Data? {
    timer?.invalidate()
    timer = nil
    guard let r = recorder else { return nil }
    (recorder, paused) = (nil, false)
    let long = r.currentTime > 0.4 || !r.isRecording
    r.stop()
    defer { try? FileManager.default.removeItem(at: r.url) }
    try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    if !CallEngine.shared.busy { MessageWatch.shared.callEnded() }
    return keep && long ? try? Data(contentsOf: r.url) : nil
  }
}
