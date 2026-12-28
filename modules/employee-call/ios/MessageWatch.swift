import AudioToolbox
import AVFoundation
import BackgroundTasks
import Security
import UIKit
import UserNotifications

final class MessageWatch: NSObject, UNUserNotificationCenterDelegate {
  static let shared = MessageWatch()
  static let taskID = "__ID__.employees.refresh"

  var onOpen: ((String) -> Void)?
  private var opened: String?

  private var base: URL?, token = "", names: [String: String] = [:], demo = false
  private var silence: AVAudioPlayer?

  private let player = DispatchQueue(label: "employees.silence")

  private var starting: Int?, starts = 0
  private var loop: Task<Void, Never>?
  private var away = false
  private var beat = Date.distantPast
  private var unread: Set<String> = []
  private var tone: SystemSoundID = 0
  private let http: URLSession = {
    let c = URLSessionConfiguration.ephemeral
    c.timeoutIntervalForRequest = 45
    c.waitsForConnectivity = false
    return URLSession(configuration: c)
  }()
  private var ready: Bool { demo || base != nil }

  private var rev: Int {
    get { UserDefaults.standard.object(forKey: "watch.rev") as? Int ?? -1 }
    set { UserDefaults.standard.set(newValue, forKey: "watch.rev") }
  }

  func launch() {
    Trace.catchCrashes()
    Trace.log("open: \(Bundle.main.infoDictionary?["CFBundleVersion"] ?? ""), iOS \(UIDevice.current.systemVersion), \(UserDefaults.standard.bool(forKey: "trace.front") ? "LAST RUN DIED ON SCREEN" : "ok")")
    UserDefaults.standard.set(UIApplication.shared.applicationState != .background, forKey: "trace.front")
    UNUserNotificationCenter.current().delegate = self

    let call = UNNotificationAction(identifier: "call", title: "اتصل", options: [.foreground], icon: UNNotificationActionIcon(systemImageName: "phone.fill"))
    UNUserNotificationCenter.current().setNotificationCategories(CallCard.buttons.union([
      UNNotificationCategory(identifier: "message", actions: [
        UNTextInputNotificationAction(identifier: "reply", title: "رد", options: [.authenticationRequired], icon: UNNotificationActionIcon(systemImageName: "arrowshape.turn.up.right"), textInputButtonTitle: "إرسال", textInputPlaceholder: "اكتب ردك"),
        call,
      ], intentIdentifiers: []),

      UNNotificationCategory(identifier: "card", actions: [
        UNNotificationAction(identifier: "yes", title: "موافق", options: [.authenticationRequired], icon: UNNotificationActionIcon(systemImageName: "checkmark")),
        UNNotificationAction(identifier: "no", title: "لا", options: [.authenticationRequired], icon: UNNotificationActionIcon(systemImageName: "xmark")),
        call,
      ], intentIdentifiers: []),
    ]))
    CallCard.shared.launch()
    DispatchQueue.global(qos: .utility).async { Self.sweep() }

    if let (url, key) = Link.load() { (base, token) = (url, key) }
    names = UserDefaults.standard.dictionary(forKey: "names") as? [String: String] ?? [:]
    CallEngine.shared.know(names)
    BGTaskScheduler.shared.register(forTaskWithIdentifier: Self.taskID, using: .main) { [weak self] task in self?.refresh(task) }
    let n = NotificationCenter.default
    n.addObserver(self, selector: #selector(left), name: UIApplication.didEnterBackgroundNotification, object: nil)
    n.addObserver(self, selector: #selector(back), name: UIApplication.willEnterForegroundNotification, object: nil)
    n.addObserver(self, selector: #selector(interrupted), name: AVAudioSession.interruptionNotification, object: nil)
    n.addObserver(self, selector: #selector(audioReset), name: AVAudioSession.mediaServicesWereResetNotification, object: nil)
    n.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main) { _ in UserDefaults.standard.set(true, forKey: "trace.front") }
  }

  private static func sweep() {
    let f = FileManager.default, photos = f.urls(for: .cachesDirectory, in: .userDomainMask)[0].appendingPathComponent("ImagePicker")
    for u in [f.temporaryDirectory, photos].flatMap({ (try? f.contentsOfDirectory(at: $0, includingPropertiesForKeys: nil)) ?? [] }) {
      guard let at = (try? f.attributesOfItem(atPath: u.path))?[.modificationDate] as? Date, Date().timeIntervalSince(at) > 86_400 else { continue }
      try? f.removeItem(at: u)
    }
  }

  func allow() async -> Bool {
    (try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge])) ?? false
  }

  func watch(base: String, token: String, names: [String: String]) {
    demo = base == "demo"
    self.base = demo ? nil : URL(string: base)
    (self.token, self.names) = (token, names)
    UserDefaults.standard.set(names, forKey: "names")
    CallEngine.shared.know(names)
    Link.save(self.base, token)
    revive()
  }

  private func revive() {
    guard UIApplication.shared.applicationState == .background else { return }
    away = true
    begin()
  }

  func unwatch() {
    (base, token, demo) = (nil, "", false)
    Link.save(nil, "")
    rev = -1
    UserDefaults.standard.removeObject(forKey: "watch.s")
    stop()

    let center = UNUserNotificationCenter.current()
    center.removeAllDeliveredNotifications()
    center.removeAllPendingNotificationRequests()
    unread.removeAll()
    center.setBadgeCount(0)
  }

  func seen(_ r: Int) { if !away { rev = r } }

  func open(_ what: String) {
    opened = what
    Task { @MainActor in Cover.close() }
    onOpen?(what)
  }

  func takeOpened() -> String? { defer { opened = nil }; return opened }

  func ping() {
    if tone == 0, let u = Bundle.main.url(forResource: "ping", withExtension: "caf") { AudioServicesCreateSystemSoundID(u as CFURL, &tone) }
    if tone != 0 { AudioServicesPlaySystemSound(tone) }
  }

  @objc private func left() {
    Trace.log("away: on")
    UserDefaults.standard.set(false, forKey: "trace.front")
    away = true
    begin()
    schedule()
  }

  @objc private func back() {
    Trace.log("away: off")
    UserDefaults.standard.set(true, forKey: "trace.front")
    away = false
    stop()
    beat = .distantPast
    unread.removeAll()
    let center = UNUserNotificationCenter.current()
    center.removeAllDeliveredNotifications()
    center.removePendingNotificationRequests(withIdentifiers: ["stopped"])
    center.setBadgeCount(0)
  }

  private func begin() {
    guard ready, away else { return }
    keepAlive()
    guard loop == nil else { return }
    loop = Task { @MainActor [weak self] in
      if self?.demo == true { await self?.demoLoop(); return }
      var fails = 0
      while !Task.isCancelled {
        guard let self else { return }
        self.heartbeat()
        do {
          try await self.poll(quick: false)
          fails = 0
          if self.rev <= 0 { try await Task.sleep(nanoseconds: 10_000_000_000) }
        } catch {
          if Task.isCancelled || (error as? URLError)?.code == .userAuthenticationRequired { return }
          fails += 1
          if fails == 1 { Trace.log("watch: \(error.localizedDescription)") }
          try? await Task.sleep(nanoseconds: UInt64(min(60, 3 << min(fails, 5))) * 1_000_000_000)
        }
      }
    }
  }

  func online() {
    guard ready, away else { return }
    loop?.cancel()
    loop = nil
    begin()
  }

  private func heartbeat() {
    guard Date().timeIntervalSince(beat) > 300 else { return }
    beat = Date()
    UNUserNotificationCenter.current().removeDeliveredNotifications(withIdentifiers: ["stopped"])
    stopped(after: 45 * 60)
  }

  private func stopped(after seconds: Double, then: (() -> Void)? = nil) {
    let c = UNMutableNotificationContent()
    c.title = "الموظفين"
    c.body = "التنبيهات وقفت لأن التطبيق انقفل. افتحه وترجع."
    UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: "stopped", content: c, trigger: UNTimeIntervalNotificationTrigger(timeInterval: seconds, repeats: false))) { _ in then?() }
  }

  private func stop() {
    loop?.cancel()
    loop = nil
    drop()
  }

  private func drop() {
    starting = nil
    guard let p = silence else { return }
    silence = nil
    player.async { p.stop() }
  }

  @MainActor func callStarts() async {
    drop()
    await withCheckedContinuation { (c: CheckedContinuation<Void, Never>) in
      var waiting = true
      let go: () -> Void = { if waiting { waiting = false; c.resume() } }
      player.async { DispatchQueue.main.async(execute: go) }
      DispatchQueue.main.asyncAfter(deadline: .now() + 1, execute: go)
    }
  }

  func callEnded() {
    guard away else { return }

    let time = UIApplication.shared.beginBackgroundTask()
    DispatchQueue.main.asyncAfter(deadline: .now() + 1.2) {
      if self.away { self.begin() }
      UIApplication.shared.endBackgroundTask(time)
    }
  }

  private func keepAlive() {

    guard starting == nil, silence?.isPlaying != true, !CallEngine.shared.busy, !MainActor.assumeIsolated({ Dictation.shared.on }) else { return }
    starts += 1
    let mine = starts
    starting = mine

    var time = UIBackgroundTaskIdentifier.invalid
    let rest = { if time != .invalid { UIApplication.shared.endBackgroundTask(time); time = .invalid } }
    time = UIApplication.shared.beginBackgroundTask(expirationHandler: rest)
    player.async {
      var p: AVAudioPlayer?
      do {
        if CallEngine.shared.busy { throw CallError.busy }
        let s = AVAudioSession.sharedInstance()
        try s.setCategory(.playback, mode: .default, options: [.mixWithOthers])
        try s.setActive(true)
        p = try AVAudioPlayer(data: CallEngine.wav(Data(count: 32_000)))
        p?.numberOfLoops = -1
        p?.volume = 0
        Trace.log("keep alive: \(p?.play() == true)")
      } catch { Trace.log("keep alive: failed \(error)") }
      DispatchQueue.main.async {
        if self.starting == mine { self.starting = nil; self.silence = p } else if let p { self.player.async { p.stop() } }
        rest()
      }
    }
  }

  @objc private func interrupted(_ n: Notification) {
    let ended = (n.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt) == AVAudioSession.InterruptionType.ended.rawValue
    DispatchQueue.main.async { if ended, self.away { self.drop(); self.begin() } }
  }

  @objc private func audioReset() { DispatchQueue.main.async { self.drop(); if self.away { self.begin() } } }

  @MainActor private func poll(quick: Bool) async throws {
    guard let base, var c = URLComponents(url: base.appendingPathComponent("api/sync"), resolvingAgainstBaseURL: false) else { return }
    let from = rev
    c.queryItems = [URLQueryItem(name: "rev", value: String(max(0, from)))] + (quick ? [URLQueryItem(name: "now", value: "1")] : [])
      + [URLQueryItem(name: "s", value: String(UserDefaults.standard.integer(forKey: "watch.s"))), URLQueryItem(name: "only", value: "seen")]
    guard let url = c.url else { return }
    var r = URLRequest(url: url)
    r.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
    let (d, res) = try await http.data(for: r)
    let code = (res as? HTTPURLResponse)?.statusCode ?? 0
    if code == 401 { throw URLError(.userAuthenticationRequired) }
    guard code == 200, let j = try JSONSerialization.jsonObject(with: d) as? [String: Any], let next = j["rev"] as? Int else { throw URLError(.badServerResponse) }

    guard !Task.isCancelled, away, rev == from else { return }
    rev = next
    if let s = j["s"] as? Int { UserDefaults.standard.set(s, forKey: "watch.s") }
    for (key, at) in j["state"] as? [String: Any] ?? [:] where key.hasPrefix("seen:") { if let at = at as? Double { read(String(key.dropFirst(5)), at) } }
    let hush = j["hush"] as? Bool == true
    guard from >= 0, let list = j["messages"] as? [[String: Any]] else { return }
    let new = list.filter { $0["from"] as? String == "emp" && $0["call"] == nil }
    var last: [String: String] = [:]
    for m in new { if let emp = m["emp"] as? String { last[emp] = m["id"] as? String } }

    for m in new { if let id = m["id"] as? String, let emp = m["emp"] as? String, let text = m["text"] as? String { notify(id, emp, text, ring: !hush && last[emp] == id, at: m["at"] as? Double ?? 0) } }
  }

  private func read(_ emp: String, _ upTo: Double) {
    Task { @MainActor in
      let center = UNUserNotificationCenter.current(), all = await center.deliveredNotifications()
      let old = all.filter { let u = $0.request.content.userInfo; return u["emp"] as? String == emp && (u["at"] as? Double).map { $0 <= upTo } == true }
      guard !old.isEmpty else { return }
      let gone = Set(old.map(\.request.identifier))
      center.removeDeliveredNotifications(withIdentifiers: Array(gone))
      if !all.contains(where: { $0.request.content.userInfo["emp"] as? String == emp && !gone.contains($0.request.identifier) }) { self.unread.remove(emp) }
      try? await center.setBadgeCount(self.unread.count)
    }
  }

  private func notify(_ id: String, _ emp: String, _ text: String, ring: Bool = true, at: Double = 0) {
    Trace.log("notify: \(emp)")
    unread.insert(emp)
    let c = content(emp, text)
    c.badge = NSNumber(value: unread.count)
    c.userInfo["at"] = at
    if !ring { c.sound = nil }
    UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: id, content: c, trigger: nil))
    if let photo = Self.photo(text) { Task { @MainActor in await self.picture(id, photo, c) } }
  }

  private static func photo(_ text: String) -> String? {
    guard text.contains("📷") else { return nil }
    let id = String(text.unicodeScalars.prefix { (0xE0061...0xE007A).contains($0.value) }.map { Character(Unicode.Scalar($0.value - 0xE0000)!) })
    return id.count >= 12 ? id : nil
  }

  @MainActor private func picture(_ id: String, _ photo: String, _ c: UNMutableNotificationContent) async {
    guard let base, (try? await Album.fetch(base: base.absoluteString, token: token, id: photo)) != nil else { return }
    let copy = FileManager.default.temporaryDirectory.appendingPathComponent("\(UUID().uuidString).jpg"), center = UNUserNotificationCenter.current()
    guard (try? FileManager.default.copyItem(at: Album.file(photo), to: copy)) != nil, let a = try? UNNotificationAttachment(identifier: photo, url: copy),
          await center.deliveredNotifications().contains(where: { $0.request.identifier == id }) else { return }
    (c.attachments, c.sound, c.interruptionLevel) = ([a], nil, .passive)
    try? await center.add(UNNotificationRequest(identifier: id, content: c, trigger: nil))
  }

  func banner(_ id: String, _ emp: String, _ text: String, sound: Bool) {
    let c = content(emp, text)
    c.userInfo["inside"] = true
    if !sound { c.sound = nil }
    UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: "in-\(id)", content: c, trigger: nil))
  }

  func remind(_ emp: String, _ text: String, at: Double) {
    let id = "remind-\(emp)", center = UNUserNotificationCenter.current()
    center.removePendingNotificationRequests(withIdentifiers: [id])
    guard at > 0 else { return }
    let c = content(emp, text)
    c.body = "⏰ تذكير: \(c.body)"
    c.userInfo["inside"] = true
    center.add(UNNotificationRequest(identifier: id, content: c, trigger: UNTimeIntervalNotificationTrigger(timeInterval: max(1, at - Date().timeIntervalSince1970), repeats: false)))
  }

  func tell(_ title: String, _ text: String) {
    guard away else { return }
    let c = UNMutableNotificationContent()
    (c.title, c.body) = (title, text)
    UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: "app-\(title)", content: c, trigger: nil))
  }

  private static func plain(_ s: String) -> String {
    s.replacingOccurrences(of: #"\n+(🔘|☑️|↩️) [^\n]*"#, with: "", options: .regularExpression)
      .replacingOccurrences(of: #"(📈|📊|🔢|📝) ([^|\n]+?) \|[^\n]*"#, with: "$1 $2", options: .regularExpression)
      .replacingOccurrences(of: #"\[([^\]\n]+)\]\(https?://[^)\s]+\)"#, with: "$1", options: .regularExpression)
      .replacingOccurrences(of: #"https?://(www\.)?([^/\s]+)\S*"#, with: "$2", options: .regularExpression)
      .replacingOccurrences(of: "**", with: "")
  }

  private static let hint = "رد بـ«موافق» أو «لا».", letters = Unicode.Scalar(0xE0024 as UInt32)!

  private static func card(_ text: String) -> (ask: String, body: String)? {
    let t = text.trimmingCharacters(in: .whitespacesAndNewlines), hidden = t.unicodeScalars.filter { (0xE0000...0xE007F).contains($0.value) }
    let ask = String(String.UnicodeScalarView(hidden.filter { (0xE0030...0xE0039).contains($0.value) }))
    guard !ask.isEmpty, t.hasSuffix(hint), !hidden.contains(letters) else { return nil }
    let shown = String(String.UnicodeScalarView(t.unicodeScalars.filter { !(0xE0000...0xE007F).contains($0.value) })).dropLast(hint.count)
    let body = shown.trimmingCharacters(in: .whitespacesAndNewlines)
    return body.count <= 400 && body.components(separatedBy: "\n").count <= 9 ? (ask, body) : nil
  }

  private func content(_ emp: String, _ text: String) -> UNMutableNotificationContent {
    let c = UNMutableNotificationContent()
    c.title = names[emp] ?? "الموظفين"
    c.body = Self.plain(text)
    c.sound = UNNotificationSound(named: UNNotificationSoundName("ping.caf"))
    c.threadIdentifier = emp
    c.categoryIdentifier = "message"
    c.userInfo = ["emp": emp]
    if let card = Self.card(text) {

      (c.body, c.categoryIdentifier) = (card.body, "card")
      c.userInfo["ask"] = card.ask
    }

    if let face = Bundle.main.url(forResource: "face_\(emp)", withExtension: "jpg") {
      let copy = FileManager.default.temporaryDirectory.appendingPathComponent("\(UUID().uuidString).jpg")
      if (try? FileManager.default.copyItem(at: face, to: copy)) != nil, let a = try? UNNotificationAttachment(identifier: emp, url: copy) { c.attachments = [a] }
    }
    return c
  }

  @MainActor private func demoLoop() async {
    for (wait, emp, text) in [(20.0, "faisal", "تجربة: هذا شكل تنبيهي وجوالك مقفول."), (1780.0, "wafi", "تجربة: مرت نص ساعة وأنا شغال بالخلفية.")] {
      try? await Task.sleep(nanoseconds: UInt64(wait * 1_000_000_000))
      if Task.isCancelled { return }
      notify("demo-\(emp)", emp, text)
    }
  }

  private func schedule() {
    guard ready, !demo else { return }
    let r = BGAppRefreshTaskRequest(identifier: Self.taskID)
    r.earliestBeginDate = Date().addingTimeInterval(15 * 60)
    try? BGTaskScheduler.shared.submit(r)
  }

  private func refresh(_ task: BGTask) {
    let done = Once(task)
    let work = Task { @MainActor in

      for _ in 0..<20 where !self.ready { try? await Task.sleep(nanoseconds: 500_000_000) }
      self.schedule()
      guard self.base != nil else { return done.end(false) }
      if UIApplication.shared.applicationState == .background { self.away = true }
      try? await self.poll(quick: true)
      self.begin()
      done.end(true)
    }
    task.expirationHandler = { DispatchQueue.main.async { work.cancel(); done.end(false) } }
  }

  private final class Once: @unchecked Sendable {
    private var task: BGTask?
    init(_ t: BGTask) { task = t }
    func end(_ ok: Bool) { task?.setTaskCompleted(success: ok); task = nil }
  }

  func terminating() {
    Trace.log("closed by swipe")
    UserDefaults.standard.set(false, forKey: "trace.front")
    let calling = CallEngine.shared.busy
    CallEngine.shared.requestEnd()
    CallCard.shared.vanish()
    if calling { Thread.sleep(forTimeInterval: 0.8) }
    guard ready, !demo else { return }
    let sent = DispatchSemaphore(value: 0)
    stopped(after: 1) { sent.signal() }
    _ = sent.wait(timeout: .now() + 1.5)
  }

  func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification, withCompletionHandler done: @escaping (UNNotificationPresentationOptions) -> Void) {
    done(notification.request.content.userInfo["inside"] == nil ? [] : [.banner, .sound])
  }

  func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse, withCompletionHandler done: @escaping () -> Void) {
    if response.actionIdentifier.hasPrefix("call.") { return DispatchQueue.main.async { CallCard.shared.press(String(response.actionIdentifier.dropFirst(5)), done) } }
    let info = response.notification.request.content.userInfo
    guard let emp = info["emp"] as? String else { return done() }
    if let words = info["words"] as? String {
      if response.actionIdentifier == UNNotificationDefaultActionIdentifier { DispatchQueue.main.async { MainActor.assumeIsolated { Handoff.again(words) } } }
      return done()
    }
    if let r = response as? UNTextInputNotificationResponse {
      let text = r.userText
      return DispatchQueue.main.async { self.reply(emp, text, done) }
    }
    if response.actionIdentifier == UNNotificationDismissActionIdentifier { return done() }
    if let word = ["yes": "✅ موافق", "no": "❌ لا"][response.actionIdentifier] {

      guard let ask = info["ask"] as? String else { return done() }
      return DispatchQueue.main.async { self.reply(emp, ask + word, card: true, done) }
    }
    DispatchQueue.main.async { self.open(response.actionIdentifier == "call" ? "call:\(emp)" : emp) }
    done()
  }

  private func reply(_ emp: String, _ text: String, card: Bool = false, _ done: @escaping () -> Void) {
    let words = String(text.trimmingCharacters(in: .whitespacesAndNewlines).prefix(8000))
    guard !words.isEmpty else { return done() }
    let id = UUID().uuidString.lowercased().replacingOccurrences(of: "-", with: "")
    let center = UNUserNotificationCenter.current()
    Task { @MainActor in
      var sent = false

      for _ in 0..<16 where !self.ready { try? await Task.sleep(nanoseconds: 500_000_000) }
      if let base = self.base {
        var r = URLRequest(url: base.appendingPathComponent("api/send"))
        r.httpMethod = "POST"
        r.timeoutInterval = 7
        r.setValue("Bearer \(self.token)", forHTTPHeaderField: "Authorization")
        r.httpBody = try? JSONSerialization.data(withJSONObject: ["id": id, "emp": emp, "text": words])

        for pause in [0, 1.5, 4] where !sent {
          try? await Task.sleep(nanoseconds: UInt64(pause * 1_000_000_000))
          sent = ((try? await self.http.data(for: r))?.1 as? HTTPURLResponse)?.statusCode == 200
        }
      }
      Trace.log("reply from notification: \(sent)")
      if sent {
        self.unread.remove(emp)
        try? await center.setBadgeCount(self.unread.count)

        if let r = await center.pendingNotificationRequests().first(where: { $0.identifier == "remind-\(emp)" }), card || r.content.categoryIdentifier != "card" { self.remind(emp, "", at: 0) }
      } else {
        let c = UNMutableNotificationContent()
        c.title = "ردك ما وصل \(self.names[emp] ?? "")"
        c.body = words
        c.userInfo = card ? ["emp": emp] : ["emp": emp, "words": words]
        try? await UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: "unsent-\(id)", content: c, trigger: nil))
      }
      self.revive()
      done()
    }
  }
}

private enum Link {
  private static let place: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: "employees.watch", kSecAttrAccount as String: "link"]

  static func save(_ base: URL?, _ token: String) {
    if let base, let (url, key) = load(), url == base, key == token { return }
    SecItemDelete(place as CFDictionary)
    guard let base else { return }
    let item = place.merging([kSecValueData as String: Data("\(base.absoluteString)\n\(token)".utf8), kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly]) { a, _ in a }
    let code = SecItemAdd(item as CFDictionary, nil)
    if code != errSecSuccess { Trace.log("link: not saved \(code)") }
  }

  static func load() -> (URL, String)? {
    var found: CFTypeRef?
    guard SecItemCopyMatching(place.merging([kSecReturnData as String: true]) { a, _ in a } as CFDictionary, &found) == errSecSuccess, let d = found as? Data else { return nil }
    let lines = String(decoding: d, as: UTF8.self).split(separator: "\n", maxSplits: 1).map(String.init)
    guard lines.count == 2, let url = URL(string: lines[0]) else { return nil }
    return (url, lines[1])
  }
}
