import QuickLook
import UIKit
import UniformTypeIdentifiers

enum Files {
  static let most = 60_000_000, piece = 4_000_000

  private static let dir: URL = {
    var d = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("files")
    try? FileManager.default.createDirectory(at: d, withIntermediateDirectories: true)
    var v = URLResourceValues()
    v.isExcludedFromBackup = true
    try? d.setResourceValues(v)
    return d
  }()

  private static func list(_ u: URL) -> [URL] { (try? FileManager.default.contentsOfDirectory(at: u, includingPropertiesForKeys: nil)) ?? [] }

  static func file(_ id: String) throws -> URL {
    guard let u = list(dir.appendingPathComponent(id)).first else { throw Courier.Failed(errorDescription: "الملف مو محفوظ على هذا الجوال.") }
    return u
  }

  static func size(_ u: URL) -> Int { ((try? FileManager.default.attributesOfItem(atPath: u.path))?[.size] as? NSNumber)?.intValue ?? 0 }

  static func keep(_ u: URL, id: String) throws -> [String: String] {
    let n = size(u)
    guard n > 0 else { throw Courier.Failed(errorDescription: "الملف فاضي أو ما ينقرا.") }
    guard n <= most else { throw Courier.Failed(errorDescription: "الملف كبير. أكبر حجم ينرسل ٦٠ ميقا.") }
    let home = dir.appendingPathComponent(id)
    try FileManager.default.createDirectory(at: home, withIntermediateDirectories: true)
    let to = home.appendingPathComponent(u.lastPathComponent)
    do { try FileManager.default.copyItem(at: u, to: to) } catch {
      try? FileManager.default.removeItem(at: home)
      throw Courier.Failed(errorDescription: "ما قدرت أحفظ الملف، شف مساحة الجوال.")
    }
    return ["uri": to.absoluteString, "name": to.lastPathComponent]
  }

  static func forget(_ id: String) { try? FileManager.default.removeItem(at: dir.appendingPathComponent(id)) }

  static func fetch(base: String, token: String, id: String, name: String) async throws -> [String: String] {
    let lost = Courier.Failed(errorDescription: "ما وصل الملف كامل، جرب مرة ثانية.")
    let box = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString), clean = name.replacingOccurrences(of: "/", with: "-")
    try FileManager.default.createDirectory(at: box, withIntermediateDirectories: true)
    defer { try? FileManager.default.removeItem(at: box) }
    let u = box.appendingPathComponent(clean.isEmpty || clean.hasPrefix(".") ? "ملف" + clean : clean)
    try Data().write(to: u)
    let h = try FileHandle(forWritingTo: u)
    defer { try? h.close() }
    var at = 0, total = 1
    while at < total {
      var got = ""

      for go in 0..<3 where got.isEmpty {
        do { got = try await Courier.turn(base: base, token: token, emp: "album", body: Data("GIVE\n\(id) \(at)".utf8)) } catch let x { if at == 0 || go == 2 { throw x } }
        if got.isEmpty { try await Task.sleep(nanoseconds: 1_500_000_000) }
      }
      let parts = got.split(separator: " ", maxSplits: 1)
      guard parts.count == 2, let n = Int(parts[0]), n <= most, let d = Data(base64Encoded: String(parts[1])), !d.isEmpty else { throw lost }
      try h.write(contentsOf: d)
      (at, total) = (at + d.count, n)
    }
    guard at == total else { throw lost }
    forget(id)
    return try keep(u, id: id)
  }

  static func all() -> [String: String] {
    Dictionary(uniqueKeysWithValues: list(dir).compactMap { d in list(d).first.map { (d.lastPathComponent, $0.absoluteString) } })
  }

  static func wipe() { for u in list(dir) { try? FileManager.default.removeItem(at: u) } }

  static func send(base: String, token: String, emp: String, id: String) async throws {
    let u = try file(id), total = size(u), h = try FileHandle(forReadingFrom: u)
    defer { try? h.close() }
    let name = u.lastPathComponent.components(separatedBy: .newlines).joined(separator: " ")
    var at = 0
    while at < total {
      guard let d = try h.read(upToCount: piece), !d.isEmpty else { throw Courier.Failed(errorDescription: "ما قدرت أقرا الملف.") }
      _ = try await Courier.turn(base: base, token: token, emp: emp, body: Data("FILE\n\(id) \(at) \(d.count) \(total) \(name)\n".utf8) + d)
      at += d.count
    }
  }
}

@MainActor final class FileDesk: NSObject, UIDocumentPickerDelegate, QLPreviewControllerDataSource {
  static let shared = FileDesk()
  private var waiting: CheckedContinuation<[URL], Never>?, showing: URL?

  private func answer(_ u: [URL]) { waiting?.resume(returning: u); waiting = nil }

  private func ask(from top: UIViewController, many: Bool) async -> [URL] {
    answer([])
    return await withCheckedContinuation { c in
      waiting = c
      let p = UIDocumentPickerViewController(forOpeningContentTypes: [.data], asCopy: true)
      p.allowsMultipleSelection = many
      p.delegate = self
      top.present(p, animated: true, completion: nil)
    }
  }

  func pick(from top: UIViewController, most: Int) async -> [String: Any] {
    var files: [[String: String]] = [], error: String?
    let all = await ask(from: top, many: true)
    if all.count > most { error = "أكثر شي \(most) مرة وحدة، فأخذت أولها." }
    for (i, u) in all.enumerated() {
      defer { try? FileManager.default.removeItem(at: u) }
      guard i < most else { continue }
      let id = String((0..<14).map { _ in "abcdefghijklmnopqrstuvwxyz".randomElement()! })
      do { files.append(try Files.keep(u, id: id).merging(["id": id]) { a, _ in a }) } catch let x { error = "\(u.lastPathComponent): \(x.localizedDescription)" }
    }
    var out: [String: Any] = ["files": files]
    if let error { out["error"] = error }
    return out
  }

  func pick(from top: UIViewController, id: String) async throws -> [String: String]? {
    guard let u = await ask(from: top, many: false).first else { return nil }
    defer { try? FileManager.default.removeItem(at: u) }
    return try Files.keep(u, id: id)
  }

  func show(_ u: URL, from top: UIViewController) {
    showing = u
    let q = QLPreviewController()
    q.dataSource = self
    top.present(q, animated: true, completion: nil)
  }

  func share(_ u: URL, from top: UIViewController) { top.present(UIActivityViewController(activityItems: [u], applicationActivities: nil), animated: true, completion: nil) }

  func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) { answer(urls) }
  func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) { answer([]) }
  func numberOfPreviewItems(in controller: QLPreviewController) -> Int { showing == nil ? 0 : 1 }
  func previewController(_ controller: QLPreviewController, previewItemAt index: Int) -> any QLPreviewItem { (showing ?? URL(fileURLWithPath: "/")) as NSURL }
}
