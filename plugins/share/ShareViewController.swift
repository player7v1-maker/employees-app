import ImageIO
import ObjectiveC
import UIKit
import UniformTypeIdentifiers

@objc(ShareViewController) final class ShareViewController: UIViewController {
  private let words = UILabel(frame: .zero)
  private var started = false

  override func viewDidLoad() {
    super.viewDidLoad()
    view.backgroundColor = UIColor(red: 0.984, green: 0.976, blue: 0.973, alpha: 1)
    words.textColor = UIColor(red: 0.106, green: 0.094, blue: 0.122, alpha: 1)
    words.font = .systemFont(ofSize: 19, weight: .semibold)
    words.textAlignment = .center
    words.numberOfLines = 0
    words.text = "لحظة…"
    words.frame = view.bounds.insetBy(dx: 32, dy: 0)
    words.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    view.addSubview(words)
  }

  override func viewDidAppear(_ animated: Bool) {
    super.viewDidAppear(animated)
    guard !started else { return }
    started = true
    Task { @MainActor in await self.go() }
  }

  @MainActor private func go() async {
    let all = (extensionContext?.inputItems ?? []).compactMap { ($0 as? NSExtensionItem)?.attachments }.flatMap { $0 }
    var item: [String: Any] = [:], text = ""
    do {
      for p in all {
        switch Kind(p) {
        case .image where item.isEmpty:

          if let d = try? await Self.file(p, UTType.image.identifier, { u in try Self.small(u) }) { item[Kind.image.rawValue] = d } else { try await attach(p, UTType.image.identifier, &item) }
        case .file where item.isEmpty: try await attach(p, UTType.data.identifier, &item)
        case .link, .text:
          let s = try await Self.words(p)
          if !s.isEmpty, !text.contains(s) { text += (text.isEmpty ? "" : "\n") + s }
        default: break
        }
      }
    } catch { return await leave(error.localizedDescription, after: 3) }
    if !text.isEmpty { item[Kind.text.rawValue] = Data(text.prefix(7000).utf8) }
    guard !item.isEmpty, let board = UIPasteboard(name: UIPasteboard.Name("__ID__.employees.share"), create: true) else { return await leave("ما لقيت شي أقدر أرسله.", after: 3) }
    board.setItems([item], options: [:])

    let opened = await open()
    if !opened { words.text = "افتح تطبيق الموظفين الحين، وبتلقاها جاهزة فيه." }
    for _ in 0..<(opened ? 40 : 120) where board.numberOfItems > 0 { try? await Task.sleep(nanoseconds: 250_000_000) }
    extensionContext?.completeRequest(returningItems: nil, completionHandler: nil)
  }

  @MainActor private func attach(_ p: NSItemProvider, _ type: String, _ item: inout [String: Any]) async throws {
    let name = p.suggestedName
    let (d, real) = try await Self.file(p, type) { u in (try Self.whole(u), u.lastPathComponent) }
    item[Kind.file.rawValue] = d
    item["__ID__.name"] = Data((real.contains(".") ? real : name ?? real).utf8)
  }

  private func leave(_ why: String, after seconds: UInt64) async {
    words.text = why
    try? await Task.sleep(nanoseconds: seconds * 1_000_000_000)
    extensionContext?.completeRequest(returningItems: nil, completionHandler: nil)
  }

  private func open() async -> Bool {
    guard let url = URL(string: "employees://share") else { return false }
    var r: UIResponder? = self
    while let x = r, !(x is UIApplication) { r = x.next }
    guard let app = r else { return false }
    let sel = NSSelectorFromString("openURL:options:completionHandler:")
    typealias F = @convention(c) (AnyObject, Selector, NSURL, NSDictionary, (@convention(block) (Bool) -> Void)?) -> Void
    guard let imp = class_getMethodImplementation(type(of: app), sel) else { return false }
    let fn = unsafeBitCast(imp, to: F.self)
    return await withCheckedContinuation { c in fn(app, sel, url as NSURL, NSDictionary()) { c.resume(returning: $0) } }
  }

  struct Failed: LocalizedError { let errorDescription: String? }

  enum Kind: String {
    case image = "__ID__.image", file = "__ID__.file", text = "__ID__.text", link, none

    init(_ p: NSItemProvider) {
      func has(_ t: UTType) -> Bool { p.hasItemConformingToTypeIdentifier(t.identifier) }
      self = has(.image) ? .image : has(.fileURL) ? .file : has(.url) ? .link : has(.text) ? .text : has(.data) ? .file : .none
    }
  }

  private nonisolated static func file<T: Sendable>(_ p: NSItemProvider, _ type: String, _ read: @escaping @Sendable (URL) throws -> T) async throws -> T {
    try await withCheckedThrowingContinuation { c in
      _ = p.loadFileRepresentation(forTypeIdentifier: type) { u, _ in
        guard let u else { return c.resume(throwing: Failed(errorDescription: "ما قدرت آخذ الملف من هذا التطبيق.")) }
        c.resume(with: Result { try read(u) })
      }
    }
  }

  private nonisolated static func whole(_ u: URL) throws -> Data {
    let n = ((try? FileManager.default.attributesOfItem(atPath: u.path))?[.size] as? NSNumber)?.intValue ?? 0
    guard n <= 25_000_000 else { throw Failed(errorDescription: "الملف كبير على المشاركة. أرسله من زر الملفات داخل المحادثة.") }
    let d = try Data(contentsOf: u)
    guard !d.isEmpty else { throw Failed(errorDescription: "الملف فاضي.") }
    return d
  }

  private nonisolated static func small(_ u: URL) throws -> Data {
    let how: [CFString: Any] = [kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceCreateThumbnailWithTransform: true, kCGImageSourceThumbnailMaxPixelSize: 1600]
    guard let s = CGImageSourceCreateWithURL(u as CFURL, nil), let i = CGImageSourceCreateThumbnailAtIndex(s, 0, how as CFDictionary), let d = UIImage(cgImage: i).jpegData(compressionQuality: 0.85) else { throw Failed(errorDescription: "ما قدرت أفتح الصورة.") }
    return d
  }

  private nonisolated static func words(_ p: NSItemProvider) async throws -> String {
    let type = p.hasItemConformingToTypeIdentifier(UTType.url.identifier) ? UTType.url.identifier : UTType.text.identifier
    return await withCheckedContinuation { c in
      p.loadItem(forTypeIdentifier: type, options: nil) { x, _ in
        let s = (x as? URL)?.absoluteString ?? (x as? String) ?? (x as? NSAttributedString)?.string ?? (x as? Data).map { String(decoding: $0, as: UTF8.self) } ?? ""
        c.resume(returning: s.trimmingCharacters(in: .whitespacesAndNewlines))
      }
    }
  }
}
