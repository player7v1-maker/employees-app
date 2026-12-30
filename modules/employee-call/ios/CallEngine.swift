import AVFoundation
import Network
import UIKit

enum CallError: LocalizedError {
  case noMicrophone, busy, badServer, noAudio, locked
  var errorDescription: String? {
    switch self {
    case .noMicrophone: return "اسمح للتطبيق يستخدم المايك من إعدادات الآيفون."
    case .busy: return "فيه مكالمة شغالة."
    case .badServer: return "العنوان غلط."
    case .noAudio: return "الصوت مشغول بمكالمة ثانية. خلصها واتصل من جديد."
    case .locked: return "افتح القفل بوجهك، واتصل من جديد."
    }
  }
}

final class CallEngine: NSObject {
  static let shared = CallEngine()

  var onChange: (([String: Any]) -> Void)?

  var onVoice: ((Double) -> Void)?

  var onLevel: ((Double) -> Void)?

  private var names: [String: String] = [:]

  private var legAt: Double = 0

  private var dialedAt: Double = 0

  private let queue = DispatchQueue(label: "__ID__.employees.call")
  private var engine = AVAudioEngine()
  private var player = AVAudioPlayerNode(), bell = AVAudioPlayerNode()
  private let voice = AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: 24_000, channels: 1, interleaved: false)!
  private let micFormat = AVAudioFormat(commonFormat: .pcmFormatInt16, sampleRate: 16_000, channels: 1, interleaved: true)!
  private let http: URLSession = {
    let c = URLSessionConfiguration.ephemeral
    c.timeoutIntervalForRequest = 40
    c.timeoutIntervalForResource = 60
    c.waitsForConnectivity = true
    return URLSession(configuration: c)
  }()
  private let net = NWPathMonitor()
  private var offline = false

  private var callID: UUID?
  private var emp = "", name = "", base: URL?, token = ""
  private var state = "idle", heard = "", saying = "", failure = ""

  private var doing = ""
  private var startedAt: Double = 0
  private var muted = false, speaker = false, audioOn = false, built = false, held = false

  private var front = true

  private var loud = true

  private var plain = false
  private var build = 0, tries = 0, changes = 0, lastChange = Date.distantPast
  private var card: CallCard.Look?

  private var ear = Ear()
  private var measured = Date.distantPast

  private var deaf = Date.distantPast

  private var still = 0.0

  private var unanswered: Data?

  private var unsent: Data?

  private var later: Data?

  private var pauses = 0

  private var turn = 0
  private var turnID: String?
  private var turnTask: Task<Void, Never>?

  private var posting: Task<String, Error>?
  private var turnDone = true

  private var drafts: [Task<Void, Never>] = [], writing = 0

  private var line: [AVAudioPCMBuffer] = []

  private override init() {
    super.init()
    ear.manual = UserDefaults.standard.bool(forKey: "call.manual")
    let n = NotificationCenter.default
    n.addObserver(self, selector: #selector(audioChanged), name: .AVAudioEngineConfigurationChange, object: nil)
    n.addObserver(self, selector: #selector(routeChanged), name: AVAudioSession.routeChangeNotification, object: nil)
    n.addObserver(self, selector: #selector(interrupted), name: AVAudioSession.interruptionNotification, object: nil)
    n.addObserver(self, selector: #selector(audioReset), name: AVAudioSession.mediaServicesWereResetNotification, object: nil)
    n.addObserver(self, selector: #selector(wentAway), name: UIApplication.didEnterBackgroundNotification, object: nil)
    n.addObserver(self, selector: #selector(cameBack), name: UIApplication.didBecomeActiveNotification, object: nil)
    if #available(iOS 17.0, *) { n.addObserver(self, selector: #selector(podsMuted), name: AVAudioApplication.inputMuteStateChangeNotification, object: nil) }
    net.pathUpdateHandler = { [weak self] path in
      guard let self, self.offline != (path.status == .unsatisfied) else { return }
      self.offline.toggle()
      Trace.log("net: \(self.offline ? "off" : "on")")
      if !self.offline { DispatchQueue.main.async { MessageWatch.shared.online() } }
      if self.callID != nil { self.set() }
    }
    net.start(queue: queue)
  }

  func start(emp: String, name: String, base: String, token: String) async throws {
    guard let url = URL(string: base) else { throw CallError.badServer }
    let allowed = await withCheckedContinuation { c in
      AVAudioSession.sharedInstance().requestRecordPermission { c.resume(returning: $0) }
    }
    guard allowed else { throw CallError.noMicrophone }
    let free: Bool = queue.sync {
      guard callID == nil else { return false }
      callID = UUID()
      (self.emp, self.name, self.base, self.token) = (emp, name, url, token)
      (heard, saying, failure, doing) = ("", "", "", "")
      (muted, speaker, held, loud, plain) = (false, false, false, true, false)
      (tries, changes, startedAt, legAt, dialedAt, still) = (0, 0, 0, 0, Date().timeIntervalSince1970, 0)
      ear.reset()

      ask(nil)
      return true
    }
    guard free else { throw CallError.busy }
    Trace.log("call: start")
    await MainActor.run {
      _ = Dictation.shared.stop(keep: false)
      UIApplication.shared.isIdleTimerDisabled = true
    }
    await MessageWatch.shared.callStarts()
    guard queue.sync(execute: { callID == nil || openSession(first: true) }) else {
      queue.sync { finish() }
      throw CallError.noAudio
    }
  }

  func requestEnd() { queue.async { self.finish() } }

  func requestMute(_ on: Bool) { queue.async { self.mute(on) } }

  func setSpeaker(_ on: Bool) {
    queue.async {
      guard self.callID != nil else { return }
      self.loud = on
      try? AVAudioSession.sharedInstance().overrideOutputAudioPort(on ? .speaker : .none)
    }
  }

  func setManual(_ on: Bool) {
    UserDefaults.standard.set(on, forKey: "call.manual")
    queue.async { self.ear.manual = on; self.set() }
  }

  func sendNow() {
    queue.async {
      guard self.callID != nil, !self.held else { return }
      let mine = self.turn

      self.queue.asyncAfter(deadline: .now() + 0.15) {
        guard self.callID != nil, mine == self.turn else { return }
        self.deaf = Date().addingTimeInterval(0.35)

        if let again = self.unsent, !self.ear.talking { self.ear.reset(); self.ask(nil, body: again) } else if let speech = self.ear.cut() { self.ask(speech, now: true) } else { self.set() }
      }
    }
  }

  func hold(_ on: Bool) {
    guard on else { return sendNow() }
    queue.async {
      guard self.callID != nil, !self.held, self.state != "connecting" else { return }
      if self.muted { self.mute(false) }
      self.deaf = .distantPast
      let before = self.state == "thinking" || self.unsent != nil ? self.unanswered : nil
      if self.state != "listening" { self.cancelTurn(tellServer: true) }
      self.ear.hold()
      if let before { self.ear.join(before) }
      self.set("listening")
    }
  }

  func hush() {
    queue.async {
      guard self.callID != nil, self.state == "speaking" || self.state == "thinking" else { return }
      self.deaf = Date().addingTimeInterval(0.35)
      self.ear.reset()
      self.cancelTurn(tellServer: true)
      self.set("listening")
    }
  }

  func tell(_ body: Data) {
    queue.async {
      guard self.callID != nil else { return }
      if self.held || self.state == "connecting" {
        let text = Data("TEXT\n".utf8)
        if let l = self.later, l.starts(with: text), body.starts(with: text) { self.later = l + Data("\n".utf8) + body.dropFirst(text.count) } else { self.later = body }
        return
      }
      self.ear.reset()
      self.ask(nil, body: body)
    }
  }

  private func catchUp() -> Bool {
    guard let body = later else { return false }
    later = nil
    ask(nil, body: body)
    return true
  }

  func snapshot() -> [String: Any] { queue.sync { body() } }

  var busy: Bool { queue.sync { callID != nil } }

  private func body() -> [String: Any] {
    ["state": state, "emp": emp, "startedAt": startedAt, "muted": muted, "speaker": speaker, "heard": heard, "saying": saying,
     "error": failure.isEmpty && offline && callID != nil ? "ما فيه إنترنت. أول ما يرجع أكمل." : failure,
     "doing": doing, "hearing": ear.talking, "manual": ear.manual, "unsent": unsent != nil]
  }

  private func set(_ s: String? = nil) {
    if let s { state = s }
    onChange?(body())
    let look = callID == nil ? nil : CallCard.Look(emp: emp, name: name, since: startedAt > 0 ? startedAt : dialedAt, muted: muted, held: held)
    if look != card { card = look; DispatchQueue.main.async { CallCard.shared.show(look) } }
  }

  private func mute(_ on: Bool, pods: Bool = false) {
    guard callID != nil, on != muted else { return }
    (muted, still) = (on, 0)

    if !pods, #available(iOS 17.0, *), AVAudioApplication.shared.isInputMuted != on, !on || AVAudioSession.sharedInstance().currentRoute.outputs.contains(where: { $0.portType == .bluetoothHFP }) {
      try? AVAudioApplication.shared.setInputMuted(on)
    }
    cue(on ? [523, 392] : [392, 523])

    if on, !ear.manual, ear.talking, let speech = ear.cut(), speech.count > 22_400 { return ask(speech) }
    if on, !ear.manual { ear.reset() }
    set()
  }

  func know(_ list: [String: String]) { queue.async { self.names = list } }

  func transfer(to: String) {
    queue.async {
      guard self.callID != nil, !self.held, self.names[to] != nil else { return }
      self.ear.reset()
      self.cancelTurn(tellServer: true, ended: true)
      self.hand(to)
      self.ask(nil)
    }
  }

  private func hand(_ to: String) {
    guard to != emp, let new = names[to] else { return }
    Trace.log("call: \(emp) to \(to)")
    logLeg()
    (emp, name, legAt) = (to, new, Date().timeIntervalSince1970)
  }

  private func logLeg() {
    let seconds = legAt > 0 ? Int(Date().timeIntervalSince1970 - legAt) : 0
    guard seconds > 0, base?.absoluteString != "demo", let r = request("api/call", ["emp": emp, "seconds": String(seconds)], method: "POST") else { return }
    Task { [http] in _ = try? await http.data(for: r) }
  }

  private static func speaker(_ text: String) -> String? {
    let s = String(text.unicodeScalars.prefix(16).compactMap { (0xE0061...0xE007A).contains($0.value) ? UnicodeScalar($0.value - 0xE0000).map(Character.init) : nil })
    return s.isEmpty ? nil : s
  }

  private func finish() {
    guard callID != nil else { return }
    Trace.log("call: end")
    logLeg()
    cancelTurn(tellServer: true, ended: true)
    callID = nil
    (startedAt, legAt, doing, unanswered, unsent, later, state) = (0, 0, "", nil, nil, nil, "idle")
    if #available(iOS 17.0, *), AVAudioApplication.shared.isInputMuted { try? AVAudioApplication.shared.setInputMuted(false) }
    ear.reset()
    onChange?(body())
    stopAudio()
    (engine, player, bell) = (AVAudioEngine(), AVAudioPlayerNode(), AVAudioPlayerNode())
    (audioOn, held) = (false, false)

    let s = AVAudioSession.sharedInstance()
    try? s.setPrefersNoInterruptionsFromSystemAlerts(false)
    do { try s.setActive(false, options: .notifyOthersOnDeactivation) } catch { Trace.log("call: audio still busy \(error)") }
    set()
    DispatchQueue.main.async {
      UIApplication.shared.isIdleTimerDisabled = false
      UIDevice.current.isProximityMonitoringEnabled = false
      MessageWatch.shared.callEnded()
    }
  }

  @objc private func wentAway() { queue.async { (self.front, self.still) = (false, 0) } }

  @objc private func cameBack() {
    queue.async {
      self.front = true
      if self.held { self.resume() }
    }
  }

  @objc private func interrupted(_ n: Notification) {
    let began = (n.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt) == AVAudioSession.InterruptionType.began.rawValue
    queue.async {
      guard self.callID != nil else { return }
      if began { self.pause() } else { self.resume() }
    }
  }

  private func pause() {
    guard !held else { return }
    Trace.log("call: paused")
    (held, audioOn, failure) = (true, false, "")
    cancelTurn(tellServer: true, ended: true)
    stopAudio()
    ear.reset()
    set("held")
    pauses += 1
    let (mine, this) = (callID, pauses)
    queue.asyncAfter(deadline: .now() + 20 * 60) { if mine == self.callID, this == self.pauses, self.held { self.finish() } }
  }

  private func resume(_ again: Int = 0) {
    guard callID != nil, held else { return }
    held = false
    if openSession() {
      Trace.log("call: resumed")
      if startedAt == 0 { return ask(nil) }
      set("listening")
      return catchUp() ? () : cue([392, 523])
    }
    held = true
    let mine = callID
    if again < 4 { queue.asyncAfter(deadline: .now() + Double(1 + again * 2)) { if mine == self.callID { self.resume(again + 1) } } }
  }

  @objc private func audioReset() {
    queue.async {
      guard self.callID != nil, !self.held else { return }
      Trace.log("audio: iOS reset")
      self.built = false
      if !self.openSession() {
        self.pause()
        self.queue.asyncAfter(deadline: .now() + 1) { self.resume() }
      }
    }
  }

  @available(iOS 17.0, *)
  @objc private func podsMuted(_ n: Notification) {
    guard let on = n.userInfo?[AVAudioApplication.muteStateKey] as? Bool else { return }
    queue.async { self.mute(on, pods: true) }
  }

  private func openSession(first: Bool = false) -> Bool {
    let s = AVAudioSession.sharedInstance()
    do {
      if first {

        try s.setCategory(.playAndRecord, mode: .voiceChat, options: [.allowBluetoothHFP])
        try s.setActive(true)
      }
      try s.setCategory(.playAndRecord, mode: .voiceChat, options: [.allowBluetoothHFP, .mixWithOthers])
      try s.setActive(true)
    } catch {
      Trace.log("call: no audio \(error)")
      return false
    }
    audioOn = true

    try? s.setPrefersNoInterruptionsFromSystemAlerts(true)
    try? s.setAllowHapticsAndSystemSoundsDuringRecording(true)
    big()
    startAudio()
    return true
  }

  private func big() {
    let s = AVAudioSession.sharedInstance()
    if loud, s.currentRoute.outputs.contains(where: { $0.portType == .builtInReceiver }) { try? s.overrideOutputAudioPort(.speaker) }
  }

  private func startAudio(again: Bool = false) {
    guard audioOn, callID != nil, !held else { return }
    stopAudio()
    build += 1
    if !again {
      engine = AVAudioEngine()
      (player, bell) = (AVAudioPlayerNode(), AVAudioPlayerNode())
      engine.attach(player)
      engine.attach(bell)
    }
    built = true
    do {

      if !plain, !engine.inputNode.isVoiceProcessingEnabled { try engine.inputNode.setVoiceProcessingEnabled(true) }
      engine.connect(player, to: engine.mainMixerNode, format: voice)
      engine.connect(bell, to: engine.mainMixerNode, format: voice)
      let input = engine.inputNode.outputFormat(forBus: 0)

      guard input.sampleRate > 0,
            let mono = AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: input.sampleRate, channels: 1, interleaved: false),
            let converter = AVAudioConverter(from: mono, to: micFormat) else { throw CallError.noMicrophone }
      engine.inputNode.installTap(onBus: 0, bufferSize: AVAudioFrameCount(input.sampleRate * 0.03), format: input) { [weak self] buffer, _ in
        guard let self, let data = Self.convert(buffer, mono, converter, self.micFormat) else { return }
        self.queue.async { self.listen(data) }
      }
      engine.mainMixerNode.installTap(onBus: 0, bufferSize: 2048, format: nil) { [weak self] buffer, _ in
        guard let self, let p = buffer.floatChannelData, buffer.frameLength > 0 else { return }
        var sum: Float = 0
        for i in stride(from: 0, to: Int(buffer.frameLength), by: 4) { sum += p[0][i] * p[0][i] }
        let level = Double(min(1, (sum / Float(buffer.frameLength / 4 + 1)).squareRoot() * 4.5))
        self.queue.async { if self.state == "speaking" { self.onVoice?(level) } }
      }
      engine.prepare()
      try engine.start()
      player.play()
      Trace.log("audio: on, mic \(Int(input.sampleRate))Hz x\(input.channelCount), echo cancel \(!plain), out \(AVAudioSession.sharedInstance().currentRoute.outputs.map(\.portType.rawValue))")
      tries = 0
    } catch {
      Trace.log("audio: failed, try \(tries): \(error)")
      stopAudio()
      tries += 1
      if tries == 2 { plain = true }
      if tries < 4 {
        let id = callID
        queue.asyncAfter(deadline: .now() + 0.4) { if id == self.callID, !self.built { self.startAudio() } }
      } else {
        line.removeAll()
        failure = "ما قدرت أشغل المايك. أنهِ المكالمة واتصل من جديد."
        audioOn = false
        set()
      }
      return
    }

    line.forEach(schedule)
    if !line.isEmpty { set("speaking") } else if state == "connecting", turnDone, !catchUp() { set("listening") }
  }

  private func stopAudio() {
    guard built else { return }
    built = false
    engine.inputNode.removeTap(onBus: 0)
    engine.mainMixerNode.removeTap(onBus: 0)
    if player.engine != nil { player.stop(); bell.stop() }
    engine.stop()
  }

  private static func convert(_ b: AVAudioPCMBuffer, _ mono: AVAudioFormat, _ converter: AVAudioConverter, _ out: AVAudioFormat) -> Data? {
    guard let source = b.floatChannelData, b.frameLength > 0,
          let one = AVAudioPCMBuffer(pcmFormat: mono, frameCapacity: b.frameLength),
          let result = AVAudioPCMBuffer(pcmFormat: out, frameCapacity: AVAudioFrameCount(Double(b.frameLength) * out.sampleRate / mono.sampleRate) + 32) else { return nil }
    one.frameLength = b.frameLength
    one.floatChannelData![0].update(from: source[0], count: Int(b.frameLength))
    var given = false
    var error: NSError?
    converter.convert(to: result, error: &error) { _, status in
      if given { status.pointee = .noDataNow; return nil }
      given = true
      status.pointee = .haveData
      return one
    }
    guard error == nil, result.frameLength > 0, let p = result.int16ChannelData else { return nil }
    return Data(bytes: p[0], count: Int(result.frameLength) * 2)
  }

  private func listen(_ data: Data) {
    guard callID != nil, !held, state != "connecting" else { return }

    still = state == "listening" && !ear.talking ? still + Double(data.count) / 32 : 0
    let limit = front ? 40.0 : muted ? 25 : 12
    if still > limit * 60_000 {
      Trace.log("call: forgotten")
      let who = name
      DispatchQueue.main.async { MessageWatch.shared.tell("قفلت مكالمة \(who)", "مرت \(Int(limit)) دقيقة بدون كلام.") }
      return finish()
    }
    if muted { return }
    if (plain && state == "speaking") || Date() < deaf { return ear.reset() }
    for n in ear.take(data, over: state == "speaking") {
      switch n {
      case .began:

        if state == "thinking" || unsent != nil, let before = unanswered { ear.join(before) }
        if state != "listening" { cancelTurn(tellServer: true) }
        set("listening")

      case .ended(let speech): ask(speech)
      case .noise: set()
      }
    }

    if base?.absoluteString != "demo", let p = ear.part(free: front && writing == 0) { write(p) }
    if front, Date().timeIntervalSince(measured) > 0.06 {
      measured = Date()
      onLevel?(Double(min(1, ear.level * 7)))
    }
  }

  private func write(_ p: Ear.Part) {
    guard var r = request("api/turn", ["emp": emp, "hello": "0"], method: "POST") else { return }
    r.setValue("application/octet-stream", forHTTPHeaderField: "Content-Type")
    r.timeoutInterval = 6
    let post = r, mine = callID, now = turn
    writing += 1
    drafts.append(Task { [weak self, http] in
      var text = ""
      if let self, !Task.isCancelled {
        var post = post
        post.httpBody = Data((p.pause ? "APP\nLIVE!\n" : "APP\nLIVE\n").utf8) + (self.small(p.pcm) ?? Self.wav(p.pcm))
        if let (d, _) = try? await http.data(for: post), let id = (try? JSONSerialization.jsonObject(with: d) as? [String: Any])?["id"] as? String,
           var ask = self.queue.sync(execute: { self.request("api/events", ["id": id, "after": "0"]) }) {
          ask.timeoutInterval = 8
          if let (d, _) = try? await http.data(for: ask), let all = (try? JSONSerialization.jsonObject(with: d) as? [String: Any])?["events"] as? [[String: Any]] {
            text = all.first { $0["type"] as? String == "done" }?["text"] as? String ?? ""
          }
        }
      }
      if Task.isCancelled { return }
      let got = text
      self?.queue.async {
        guard let self, mine == self.callID, now == self.turn else { return }
        self.writing -= 1
        if let all = self.ear.said(p, got), all != self.heard { self.heard = all; self.set() }
      }
    })
  }

  private func cue(_ notes: [Double], volume: Float = 0.09) {
    guard !front, built, engine.isRunning, bell.engine != nil else { return }
    let each = 2_600, n = each * notes.count
    guard let b = AVAudioPCMBuffer(pcmFormat: voice, frameCapacity: AVAudioFrameCount(n)) else { return }
    b.frameLength = AVAudioFrameCount(n)
    let out = b.floatChannelData![0]
    for (k, hz) in notes.enumerated() {
      for i in 0..<each {
        let t = Double(i) / 24_000
        out[k * each + i] = Float(sin(2 * .pi * hz * t) * min(1, t * 250) * exp(-t * 32)) * volume
      }
    }
    bell.scheduleBuffer(b, completionHandler: nil)
    if !bell.isPlaying { bell.play() }
  }

  private func pulse(_ mine: Int) {
    queue.asyncAfter(deadline: .now() + 4) {
      guard mine == self.turn, !self.turnDone else { return }
      if self.state == "thinking" { self.cue([392], volume: 0.05) }
      self.pulse(mine)
    }
  }

  private func cancelTurn(tellServer: Bool, ended: Bool = false) {
    turn += 1
    drafts.forEach { $0.cancel() }
    (drafts, writing) = ([], 0)

    if ended, turnID == nil, !turnDone, let posting {
      Task { [weak self, http] in
        guard let id = try? await posting.value, let self, let r = self.queue.sync(execute: { self.request("api/stop", ["id": id, "ended": "1"], method: "POST") }) else { return }
        _ = try? await http.data(for: r)
      }
    } else { posting?.cancel() }
    posting = nil
    turnTask?.cancel()
    turnTask = nil
    line.removeAll()
    turnDone = true
    if built, engine.isRunning { player.stop(); player.play() }
    if tellServer, let id = turnID, let r = request("api/stop", ["id": id, "ended": ended ? "1" : "0"], method: "POST") {
      Task { [http] in _ = try? await http.data(for: r) }
    }
    turnID = nil
  }

  private func request(_ path: String, _ query: [String: String], method: String = "GET") -> URLRequest? {
    guard let base, var c = URLComponents(url: base.appendingPathComponent(path), resolvingAgainstBaseURL: false) else { return nil }
    c.queryItems = query.map { URLQueryItem(name: $0.key, value: $0.value) }
    guard let url = c.url else { return nil }
    var r = URLRequest(url: url)
    r.httpMethod = method
    r.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
    return r
  }

  private func ask(_ speech: Data?, now: Bool = false, body: Data? = nil) {
    cancelTurn(tellServer: true)
    let mine = turn, hello = speech == nil && body == nil, speech = speech ?? (body != nil && body == unsent ? unanswered : nil)
    turnDone = false
    (heard, saying, failure, doing, unanswered, unsent, still) = ("", "", "", "", speech, nil, 0)
    set(hello ? "connecting" : "thinking")
    if base?.absoluteString == "demo" { return demoTurn(hello: hello, mine) }
    if !hello { cue([880]); pulse(mine) }
    guard var r = request("api/turn", ["emp": emp, "hello": hello ? "1" : "0"], method: "POST") else { return }
    r.setValue("application/octet-stream", forHTTPHeaderField: "Content-Type")
    let words = body ?? (now ? Data("NOW\n".utf8) : Data()) + (speech.flatMap(small) ?? Self.wav(speech ?? Data()))
    r.httpBody = words
    r.timeoutInterval = 15
    let post = r, sending = Task { [weak self] () async throws -> String in
      guard let self else { throw CancellationError() }
      return try await self.send(post)
    }
    if !hello { posting = sending }

    queue.asyncAfter(deadline: .now() + 5) {
      guard mine == self.turn, self.callID != nil, self.turnID == nil, !self.turnDone else { return }
      self.failure = "الشبكة ضعيفة، أحاول أوصل كلامك."
      self.set()
    }
    turnTask = Task { [weak self] in
      guard let self else { return }
      do {
        let id = try await withTaskCancellationHandler { try await sending.value } onCancel: { if hello { sending.cancel() } }
        let ok: Bool = self.queue.sync {
          guard mine == self.turn else { return false }
          self.turnID = id
          if !self.failure.isEmpty { self.failure = ""; self.set() }
          return true
        }
        guard ok else { return }
        var after = 0, done = false, fails = 0
        while !done && !Task.isCancelled {
          guard let g = self.queue.sync(execute: { self.request("api/events", ["id": id, "after": String(after)]) }) else { return }
          do {
            let (d, res) = try await self.http.data(for: g)
            let code = (res as? HTTPURLResponse)?.statusCode ?? 0
            if code == 404 { throw URLError(.resourceUnavailable) }
            guard code == 200, let events = (try JSONSerialization.jsonObject(with: d) as? [String: Any])?["events"] as? [[String: Any]] else { throw URLError(.badServerResponse) }
            fails = 0
            after += events.count
            for e in events {
              let kind = e["type"] as? String
              if kind == "done" || kind == "error" { done = true }
              self.queue.async { self.receive(e, mine) }
            }
          } catch {
            fails += 1
            if Task.isCancelled || fails > 8 || (error as? URLError)?.code == .resourceUnavailable { throw error }
            try await Task.sleep(nanoseconds: UInt64(min(3, 0.5 * Double(fails)) * 1_000_000_000))
          }
        }
      } catch {
        if Task.isCancelled { return }
        Trace.log("turn: lost \(error.localizedDescription)")
        self.queue.async {
          guard mine == self.turn, self.callID != nil else { return }

          let lost = !hello && self.saying.isEmpty
          self.receive(["type": "error", "text": lost ? "كلامك ما وصل بسبب الشبكة. اضغط «أرسل» وأعيده." : "انقطع الاتصال، عيد كلامك."], mine)
          if lost { self.unsent = words; self.set() }
        }
      }
    }
  }

  private func send(_ post: URLRequest) async throws -> String {
    var last: Error = URLError(.badServerResponse)
    for pause in [0.4, 0.8, 1.5, 3, 5, 0] {
      do {
        let (d, res) = try await http.data(for: post)
        let code = (res as? HTTPURLResponse)?.statusCode ?? 0
        if code == 200, let id = (try JSONSerialization.jsonObject(with: d) as? [String: Any])?["id"] as? String { return id }
        last = URLError(.badServerResponse)
        if (400..<500).contains(code), code != 408, code != 429 { throw URLError(.userAuthenticationRequired) }
      } catch {
        if Task.isCancelled || (error as? URLError)?.code == .userAuthenticationRequired { throw error }
        last = error
      }
      if pause > 0 { try await Task.sleep(nanoseconds: UInt64(pause * 1_000_000_000)) }
    }
    throw last
  }

  private func demoTurn(hello: Bool, _ mine: Int) {
    let file = "voice_\(emp)_\(hello ? 1 : 2)"
    let text = hello ? "هلا __OWNER__، معك \(name). آمرني." : "سمعتك زين. هذي تجربة للصوت بس، وقريب أرد عليك بالصح."
    queue.asyncAfter(deadline: .now() + 0.7) {
      guard mine == self.turn, self.callID != nil else { return }
      let sound = Bundle.main.url(forResource: file, withExtension: "caf").flatMap { self.read($0) }
      if !hello { self.receive(["type": "heard", "text": "(كلامك يطلع هنا)"], mine) }
      self.receive(["type": "say", "text": text], mine, sound: sound)
      self.receive(["type": "done"], mine)
    }
  }

  private func receive(_ e: [String: Any], _ mine: Int, sound: AVAudioPCMBuffer? = nil) {
    guard mine == turn, callID != nil else { return }
    let text = e["text"] as? String ?? ""
    switch e["type"] as? String {
    case "heard":

      if let what = e["doing"] as? String { doing = what }
      if !text.isEmpty { heard = text }
      set()
    case "say":
      if startedAt == 0 { connected() }
      if let who = Self.speaker(text) { hand(who) }
      (saying, doing, unanswered) = (text, "", nil)
      if let buffer = sound ?? (e["audio"] as? String).flatMap({ Data(base64Encoded: $0) }).flatMap({ self.buffer($0) }) {
        line.append(buffer)
        if built, engine.isRunning { schedule(buffer) }
      } else { Trace.log("audio: bad sentence") }

      set(built || state != "connecting" ? "speaking" : nil)
    case "error": failure = text; turnDone = true; if startedAt == 0 { connected() }; settle()
    case "done": turnDone = true; if startedAt == 0 { connected() }; settle()
    default: break
    }
  }

  private func schedule(_ b: AVAudioPCMBuffer) {
    let (thisBuild, thisTurn) = (build, turn)
    if !player.isPlaying { player.play() }
    player.scheduleBuffer(b, completionCallbackType: .dataPlayedBack) { [weak self] _ in
      self?.queue.async {
        guard let self, thisBuild == self.build, thisTurn == self.turn, !self.line.isEmpty else { return }
        self.line.removeFirst()
        self.settle()
      }
    }
  }

  private func connected() {
    startedAt = Date().timeIntervalSince1970
    legAt = startedAt
  }

  private func settle() {
    guard line.isEmpty, !held else { return }
    if turnDone { turnID = nil; doing = ""; if ear.talking || catchUp() { return }; return set("listening") }

    let mine = turn
    queue.asyncAfter(deadline: .now() + 0.6) {
      if mine == self.turn, !self.turnDone, self.line.isEmpty, self.state == "speaking" { self.set("thinking") }
    }
  }

  private func small(_ pcm: Data) -> Data? {
    let n = pcm.count / 2
    let u = FileManager.default.temporaryDirectory.appendingPathComponent("\(UUID().uuidString).m4a")
    defer { try? FileManager.default.removeItem(at: u) }
    guard n > 0, let b = AVAudioPCMBuffer(pcmFormat: micFormat, frameCapacity: AVAudioFrameCount(n)) else { return nil }
    b.frameLength = AVAudioFrameCount(n)
    pcm.withUnsafeBytes { raw in b.int16ChannelData![0].update(from: raw.bindMemory(to: Int16.self).baseAddress!, count: n) }
    let how: [String: Any] = [AVFormatIDKey: kAudioFormatMPEG4AAC, AVSampleRateKey: 16_000, AVNumberOfChannelsKey: 1, AVEncoderBitRateKey: 32_000]
    do {

      try autoreleasepool {
        let f = try AVAudioFile(forWriting: u, settings: how, commonFormat: .pcmFormatInt16, interleaved: true)
        try f.write(from: b)
      }
      return try Data(contentsOf: u)
    } catch { Trace.log("audio: m4a failed \(error)"); return nil }
  }

  static func wav(_ pcm: Data) -> Data {
    var d = Data()
    func u32(_ v: Int) { withUnsafeBytes(of: UInt32(v).littleEndian) { d.append(contentsOf: $0) } }
    func u16(_ v: Int) { withUnsafeBytes(of: UInt16(v).littleEndian) { d.append(contentsOf: $0) } }
    d.append(contentsOf: Array("RIFF".utf8)); u32(36 + pcm.count); d.append(contentsOf: Array("WAVEfmt ".utf8))
    u32(16); u16(1); u16(1); u32(16_000); u32(32_000); u16(2); u16(16)
    d.append(contentsOf: Array("data".utf8)); u32(pcm.count); d.append(pcm)
    return d
  }

  private func read(_ url: URL) -> AVAudioPCMBuffer? {
    guard let f = try? AVAudioFile(forReading: url), f.processingFormat.sampleRate == 24_000, f.processingFormat.channelCount == 1, f.length > 0,
          let b = AVAudioPCMBuffer(pcmFormat: f.processingFormat, frameCapacity: AVAudioFrameCount(f.length)), (try? f.read(into: b)) != nil else { return nil }
    return b
  }

  private func buffer(_ data: Data) -> AVAudioPCMBuffer? {
    if !data.starts(with: Data("RIFF".utf8)) {
      let u = FileManager.default.temporaryDirectory.appendingPathComponent("\(UUID().uuidString).m4a")
      defer { try? FileManager.default.removeItem(at: u) }
      return (try? data.write(to: u)) == nil ? nil : read(u)
    }
    guard let mark = data.range(of: Data("data".utf8)), data.count > mark.upperBound + 4 else { return nil }
    let pcm = data.subdata(in: (mark.upperBound + 4)..<data.count)
    let n = pcm.count / 2
    guard n > 0, let b = AVAudioPCMBuffer(pcmFormat: voice, frameCapacity: AVAudioFrameCount(n)) else { return nil }
    b.frameLength = AVAudioFrameCount(n)
    let out = b.floatChannelData![0]
    pcm.withUnsafeBytes { raw in
      for i in 0..<n { out[i] = Float(Int16(littleEndian: raw.loadUnaligned(fromByteOffset: i * 2, as: Int16.self))) / 32768 }
    }
    return b
  }

  @objc private func audioChanged(_ n: Notification) {
    queue.async {
      guard (n.object as? AVAudioEngine) === self.engine, self.audioOn, self.callID != nil else { return }

      guard !self.engine.isRunning else { return Trace.log("audio: changed, still running") }
      self.changes = Date().timeIntervalSince(self.lastChange) < 3 ? self.changes + 1 : 0
      self.lastChange = Date()
      if self.changes > 5 { self.plain = true }
      Trace.log("audio: changed, restart \(self.changes)")
      let (build, again) = (self.build, self.changes < 3)
      self.queue.asyncAfter(deadline: .now() + (again ? 0.05 : 0.4)) { if build == self.build { self.startAudio(again: again) } }
    }
  }

  @objc private func routeChanged() {
    queue.async {
      guard self.callID != nil else { return }
      let outs = AVAudioSession.sharedInstance().currentRoute.outputs.map(\.portType)

      if self.loud, outs.contains(.builtInReceiver) { return self.big() }
      let on = outs.contains(.builtInSpeaker), ear = outs.contains(.builtInReceiver)

      DispatchQueue.main.async { UIDevice.current.isProximityMonitoringEnabled = ear }
      if on != self.speaker { self.speaker = on; self.set() }
    }
  }
}
