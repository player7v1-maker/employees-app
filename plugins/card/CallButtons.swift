import AppIntents
import Foundation

@available(iOS 17.0, *)
struct MuteCall: LiveActivityIntent {
  static var title: LocalizedStringResource = "كتم المايك"
  static var isDiscoverable = false
  static var authenticationPolicy: IntentAuthenticationPolicy = .alwaysAllowed
  func perform() async throws -> some IntentResult {
    await CardPress.send("mute")
    return .result()
  }
}

@available(iOS 17.0, *)
struct EndCall: LiveActivityIntent {
  static var title: LocalizedStringResource = "إنهاء المكالمة"
  static var isDiscoverable = false
  static var authenticationPolicy: IntentAuthenticationPolicy = .alwaysAllowed
  func perform() async throws -> some IntentResult {
    await CardPress.send("end")
    return .result()
  }
}

enum CardPress {

  static func send(_ what: String) async {
    await withCheckedContinuation { (c: CheckedContinuation<Void, Never>) in
      DispatchQueue.main.async {
        var waiting = true
        let done: () -> Void = { DispatchQueue.main.async { if waiting { waiting = false; c.resume() } } }
        NotificationCenter.default.post(name: Notification.Name("employees.card"), object: what, userInfo: ["done": done])
        DispatchQueue.main.asyncAfter(deadline: .now() + 2, execute: done)
      }
    }
  }
}

@available(iOS 16.4, *)
enum Mate: String, AppEnum {
  case wafi, khazen, faisal, mujib, rased, taqni, basir, tabea
  static var typeDisplayRepresentation: TypeDisplayRepresentation = "موظف"
  static var caseDisplayRepresentations: [Mate: DisplayRepresentation] = [
    .wafi: "وافي", .khazen: "خازن", .faisal: "فيصل", .mujib: "مجيب", .rased: "راصد", .taqni: "تقني الجوال", .basir: "بصير", .tabea: "طابع",
  ]
}

@available(iOS 16.4, *)
struct CallMate: AppIntent {
  static var title: LocalizedStringResource = "اتصل على موظف"
  static var description = IntentDescription("يفتح التطبيق ويبدأ المكالمة على طول.")
  static var openAppWhenRun = true

  @Parameter(title: "الموظف", default: .wafi) var mate: Mate
  static var parameterSummary: some ParameterSummary { Summary("اتصل على \(\.$mate)") }

  init() {}
  init(_ mate: Mate) { self.mate = mate }

  @MainActor func perform() async throws -> some IntentResult {
    NotificationCenter.default.post(name: Notification.Name("employees.open"), object: "call:\(mate.rawValue)")
    return .result()
  }
}
