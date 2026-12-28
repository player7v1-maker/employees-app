import AppIntents

@available(iOS 16.4, *)
struct MateShortcuts: AppShortcutsProvider {
  static var appShortcuts: [AppShortcut] {
    AppShortcut(intent: CallMate(), phrases: ["اتصل على \(\.$mate) في \(.applicationName)", "كلم \(\.$mate) في \(.applicationName)", "Call \(\.$mate) in \(.applicationName)"], shortTitle: "اتصل على موظف", systemImageName: "phone.fill")
  }
}
