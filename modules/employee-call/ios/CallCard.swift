import ActivityKit
import UIKit
import UserNotifications

final class CallCard {
  static let shared = CallCard()
  struct Look: Equatable { var emp: String, name: String, since: Double, muted: Bool, held: Bool }

  private var look: Look?
  private var away = false

  private var line: Task<Void, Never>?

  private var gone: Set<String> = []

  private static let built: Bool = {
    let all = Bundle.main.builtInPlugInsURL.flatMap { try? FileManager.default.contentsOfDirectory(atPath: $0.path) } ?? []
    return all.contains { $0.hasSuffix(".appex") }
  }()

  private var up: [Activity<CallAttributes>] { Activity<CallAttributes>.activities.filter { $0.activityState == .active || $0.activityState == .stale } }

  func launch() {
    if look == nil { close() }
    let n = NotificationCenter.default
    n.addObserver(forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: .main) { [weak self] _ in self?.turned(away: true) }
    n.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main) { [weak self] _ in self?.turned(away: false) }

    n.addObserver(forName: Notification.Name("employees.card"), object: nil, queue: .main) { [weak self] n in
      self?.press(n.object as? String ?? "", n.userInfo?["done"] as? () -> Void ?? {})
    }
  }

  func show(_ new: Look?) {
    look = new
    if new == nil { close() } else { draw() }
  }

  private func turned(away: Bool) {
    self.away = away
    if look != nil { draw() } else if !away, Self.built, !up.isEmpty { close() }
  }

  private func draw() {
    guard let look else { return }
    var shown = false
    if Self.built, #available(iOS 17.0, *) {
      let now = ActivityContent(state: CallAttributes.ContentState(emp: look.emp, name: look.name, since: look.since, muted: look.muted, held: look.held), staleDate: nil)
      if let live = up.first(where: { !gone.contains($0.id) }) {
        shown = true
        run { await live.update(now) }
      } else if !away {

        do { _ = try Activity.request(attributes: CallAttributes(), content: now); shown = true } catch { Trace.log("card: \(error.localizedDescription)") }
      }
    }
    if away, !shown || look.held { note(look) } else { hideNote() }
  }

  private func close() {
    hideNote()
    guard Self.built else { return }
    drop()

    DispatchQueue.main.asyncAfter(deadline: .now() + 2) {
      guard self.up.contains(where: { self.gone.contains($0.id) }) else { return }
      Trace.log("card: still there")
      self.drop()
    }
  }

  private func drop() {
    let old = look == nil ? Activity<CallAttributes>.activities : Activity<CallAttributes>.activities.filter { gone.contains($0.id) }
    gone = Set(old.map(\.id))
    run { for a in old { await a.end(nil, dismissalPolicy: .immediate) } }
  }

  private func run(_ work: @escaping () async -> Void) {
    let before = line
    line = Task { await before?.value; await work() }
  }

  func press(_ what: String, _ done: @escaping () -> Void) {
    Trace.log("card: \(what)")
    let was = look
    if was == nil { close() } else if what == "end" { CallEngine.shared.requestEnd() } else { CallEngine.shared.requestMute(!was!.muted) }
    Task { @MainActor in
      for _ in 0..<15 where was != nil && self.look == was { try? await Task.sleep(nanoseconds: 80_000_000) }
      await self.line?.value
      done()
    }
  }

  func vanish() {
    guard Self.built, look != nil else { return }
    let gone = DispatchSemaphore(value: 0)
    Task.detached {
      for a in Activity<CallAttributes>.activities { await a.end(nil, dismissalPolicy: .immediate) }
      gone.signal()
    }
    _ = gone.wait(timeout: .now() + 1)
  }

  static let buttons: Set<UNNotificationCategory> = {
    let end = UNNotificationAction(identifier: "call.end", title: "إنهاء المكالمة", options: [.destructive], icon: UNNotificationActionIcon(systemImageName: "phone.down.fill"))
    return [
      UNNotificationCategory(identifier: "call.on", actions: [UNNotificationAction(identifier: "call.mute", title: "كتم", options: [], icon: UNNotificationActionIcon(systemImageName: "mic.slash.fill")), end], intentIdentifiers: []),
      UNNotificationCategory(identifier: "call.muted", actions: [UNNotificationAction(identifier: "call.mute", title: "فك الكتم", options: [], icon: UNNotificationActionIcon(systemImageName: "mic.fill")), end], intentIdentifiers: []),
    ]
  }()

  private func note(_ look: Look) {
    let c = UNMutableNotificationContent()
    c.title = "مكالمة مع \(look.name)"
    c.body = look.held ? "واقفة مؤقتًا. افتح التطبيق وتكمل." : look.muted ? "المايك مكتوم. ضغطة مطولة: فك الكتم أو إنهاء." : "شغالة. ضغطة مطولة: كتم أو إنهاء."
    c.categoryIdentifier = look.muted ? "call.muted" : "call.on"
    c.interruptionLevel = .passive
    UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: "call", content: c, trigger: nil))
  }

  private func hideNote() { UNUserNotificationCenter.current().removeDeliveredNotifications(withIdentifiers: ["call"]) }
}
