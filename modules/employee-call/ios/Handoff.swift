import UIKit

@MainActor enum Handoff {
  static var onShare: (() -> Void)?
  private static var file: URL?, image = false, text = ""

  static func check() {
    guard let board = UIPasteboard(name: UIPasteboard.Name("__ID__.employees.share"), create: false), board.numberOfItems > 0 else { return }
    func part(_ k: String) -> Data? { board.data(forPasteboardType: "__ID__.\(k)") }
    let picture = part("image"), name = part("name").map { String(decoding: $0, as: UTF8.self) } ?? "ملف"
    drop()
    if let d = picture ?? part("file") {
      let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
      let u = dir.appendingPathComponent(picture != nil ? "photo.jpg" : name.replacingOccurrences(of: "/", with: "-"))
      try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
      if (try? d.write(to: u)) != nil { (file, image) = (u, picture != nil) }
    }
    text = part("text").map { String(decoding: $0, as: UTF8.self) } ?? ""
    board.items = []
    Trace.log("shared: \(file == nil ? "" : image ? "image " : "file ")\(text.isEmpty ? "" : "text")")
    if file != nil || !text.isEmpty { Cover.close(); onShare?() }
  }

  static func again(_ words: String) {
    drop()
    text = words
    Cover.close()
    onShare?()
  }

  private static func drop() {
    if let file { try? FileManager.default.removeItem(at: file.deletingLastPathComponent()) }
    (file, text) = (nil, "")
  }

  static func take(_ id: String) -> [String: String]? {
    guard file != nil || !text.isEmpty else { return nil }
    defer { drop() }
    var r = ["text": text]
    guard let file else { return r }
    do { r.merge(image ? ["uri": try Album.keep(file.absoluteString, id: id)] : try Files.keep(file, id: id)) { _, b in b } } catch {

      Trace.log("shared: not kept \(error.localizedDescription)")
      r["text"] = [text, "(ما قدرت أحفظ المرفق)"].filter { !$0.isEmpty }.joined(separator: "\n")
    }
    return r
  }
}

@MainActor enum Cover {
  static func close() {
    let windows = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.flatMap { $0.windows }
    for w in windows {
      var under = w.rootViewController
      while let top = under?.presentedViewController, !(top is UIAlertController) {
        guard !String(describing: type(of: top)).hasPrefix("RNS") else { under = top; continue }

        if let p = top.presentationController { p.delegate?.presentationControllerDidDismiss?(p) }
        under?.dismiss(animated: false)
        Trace.log("closed \(type(of: top))")
        break
      }
    }
  }
}
