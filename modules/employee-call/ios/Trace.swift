import Foundation

enum Trace {
  private static let queue = DispatchQueue(label: "__ID__.employees.trace")
  private static let file = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0].appendingPathComponent("trace.txt")
  private static let clock: DateFormatter = {
    let f = DateFormatter()
    f.locale = Locale(identifier: "en_US_POSIX")
    f.dateFormat = "MM-dd HH:mm:ss.SSS"
    return f
  }()
  private static var previous: (@convention(c) (NSException) -> Void)?

  static func log(_ s: String) { queue.async { write(s) } }

  static func text() -> String { queue.sync { (try? String(contentsOf: file, encoding: .utf8)) ?? "" } }

  static func catchCrashes() {
    previous = NSGetUncaughtExceptionHandler()
    NSSetUncaughtExceptionHandler { e in
      Trace.write("CRASH \(e.name.rawValue): \(e.reason ?? "") | \(e.callStackSymbols.prefix(14).joined(separator: " | "))")
      Trace.previous?(e)
    }
  }

  private static func write(_ s: String) {
    let old = (try? String(contentsOf: file, encoding: .utf8)) ?? ""
    let lines = old.split(separator: "\n").suffix(300).map(String.init) + ["\(clock.string(from: Date())) \(s)"]
    try? lines.joined(separator: "\n").write(to: file, atomically: true, encoding: .utf8)
  }
}
