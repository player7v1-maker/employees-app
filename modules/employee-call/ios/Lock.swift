import LocalAuthentication
import UIKit

@MainActor final class Lock: NSObject {
  static let shared = Lock()
  static let grace: TimeInterval = 60
  nonisolated static var on: Bool { UserDefaults.standard.bool(forKey: "lock") }

  private var cover: UIWindow?, left: Date?, away = true, asking = false

  private(set) var shut = Lock.on
  private var waiting: [CheckedContinuation<Bool, Never>] = []

  func watch() {
    let n = NotificationCenter.default
    n.addObserver(forName: UIApplication.willResignActiveNotification, object: nil, queue: .main) { _ in MainActor.assumeIsolated { Lock.shared.hide() } }
    n.addObserver(forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: .main) { _ in MainActor.assumeIsolated { Lock.shared.leave() } }
    n.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main) { _ in MainActor.assumeIsolated { Lock.shared.back() } }

    DispatchQueue.main.async { if Lock.on, UIApplication.shared.applicationState == .background { self.show() } }
  }

  func opened() async -> Bool {
    guard Lock.on, shut || late else { return true }
    return await withCheckedContinuation { waiting.append($0) }
  }

  private var late: Bool { left.map { Date().timeIntervalSince($0) > Lock.grace } ?? false }

  private func tell(_ ok: Bool) {
    let all = waiting
    waiting = []
    all.forEach { $0.resume(returning: ok) }
  }

  private func hide() { if Lock.on, !asking { show() } }

  private func leave() {
    guard Lock.on else { return }
    away = true
    if !shut { left = Date() }
    show()
    tell(false)
  }

  private func back() {
    guard Lock.on else { return drop() }
    if away {
      away = false
      if left == nil || late { shut = true }
      left = nil
      if shut { show(); open() }
    }
    if !shut { drop(); tell(true) }
  }

  func set(_ on: Bool) async throws -> Bool {
    guard on != Lock.on else { return on }
    guard LAContext().canEvaluatePolicy(.deviceOwnerAuthentication, error: nil) else { throw Courier.Failed(errorDescription: "حط رمز لجوالك من الإعدادات أول.") }
    if await ask(on ? "شغّل قفل الموظفين" : "وقّف قفل الموظفين") { UserDefaults.standard.set(on, forKey: "lock"); (shut, away, left) = (false, false, nil) }
    return Lock.on
  }

  @objc private func open() {
    Task {

      if !LAContext().canEvaluatePolicy(.deviceOwnerAuthentication, error: nil) { UserDefaults.standard.set(false, forKey: "lock"); shut = false; drop(); return tell(true) }
      if await ask("افتح محادثات الموظفين") { shut = false; drop(); tell(true) }
    }
  }

  private func ask(_ why: String) async -> Bool {
    guard !asking else { return false }
    asking = true
    defer { asking = false }
    return (try? await LAContext().evaluatePolicy(.deviceOwnerAuthentication, localizedReason: why)) ?? false
  }

  private func drop() { cover?.isHidden = true; cover = nil }

  private func show() {
    guard cover == nil, let scene = UIApplication.shared.connectedScenes.compactMap({ $0 as? UIWindowScene }).first else { return }
    scene.windows.forEach { $0.endEditing(true) }
    let w = UIWindow(windowScene: scene), page = UIViewController(), b = UIButton(type: .system)
    page.view.backgroundColor = UIColor(red: 0.855, green: 0.851, blue: 0.831, alpha: 1)
    b.setTitle("افتح الموظفين", for: .normal)
    b.titleLabel?.font = .systemFont(ofSize: 20, weight: .semibold)
    b.tintColor = UIColor(red: 0.075, green: 0.075, blue: 0.075, alpha: 1)
    b.frame = page.view.bounds
    b.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    b.addTarget(self, action: #selector(open), for: .touchUpInside)
    page.view.addSubview(b)
    w.rootViewController = page
    w.windowLevel = .alert + 1
    w.isHidden = false
    cover = w
  }
}
