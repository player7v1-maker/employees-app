import ExpoModulesCore
import UIKit

public class EmployeeAppDelegate: ExpoAppDelegateSubscriber {

  public func application(_ application: UIApplication, willFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
    UserDefaults.standard.set(true, forKey: "RCTI18nUtil_allowRTL")
    UserDefaults.standard.set(true, forKey: "RCTI18nUtil_forceRTL")
    return true
  }

  public func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
    MessageWatch.shared.launch()
    MainActor.assumeIsolated { Lock.shared.watch() }

    application.shortcutItems = [("wafi", "وافي"), ("khazen", "خازن"), ("faisal", "فيصل"), ("mujib", "مجيب")].map { emp, name in
      UIApplicationShortcutItem(type: "call:\(emp)", localizedTitle: "اتصل على \(name)", localizedSubtitle: nil, icon: UIApplicationShortcutIcon(systemImageName: "phone.fill"))
    }

    NotificationCenter.default.addObserver(forName: Notification.Name("employees.open"), object: nil, queue: .main) { n in
      if let what = n.object as? String { MessageWatch.shared.open(what) }
    }
    NotificationCenter.default.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main) { _ in MainActor.assumeIsolated { Handoff.check() } }
    return true
  }

  public func application(_ app: UIApplication, open url: URL, options: [UIApplication.OpenURLOptionsKey: Any] = [:]) -> Bool {
    Trace.log("link: \(url.host ?? "")")
    MainActor.assumeIsolated { Cover.close() }
    return false
  }

  public func application(_ application: UIApplication, performActionFor item: UIApplicationShortcutItem, completionHandler: @escaping (Bool) -> Void) {
    MessageWatch.shared.open(item.type)
    completionHandler(true)
  }

  public func applicationWillTerminate(_ application: UIApplication) { MessageWatch.shared.terminating() }
}
