import ExpoModulesCore
import UIKit

public class EmployeeCallModule: Module {
  @MainActor private func top() -> UIViewController? { appContext?.utilities?.currentViewController() }

  public func definition() -> ModuleDefinition {
    Name("EmployeeCall")
    Events("onChange", "onVoice", "onLevel", "onOpen", "onShare")

    Constant("simulator") { () -> Bool in
      #if targetEnvironment(simulator)
      return !UserDefaults.standard.bool(forKey: "realcall")
      #else
      return false
      #endif
    }

    Constant("version") { () -> String in Bundle.main.infoDictionary?["CFBundleVersion"] as? String ?? "" }

    OnCreate {
      CallEngine.shared.onChange = { [weak self] body in self?.sendEvent("onChange", body) }
      CallEngine.shared.onVoice = { [weak self] level in self?.sendEvent("onVoice", ["level": level]) }
      CallEngine.shared.onLevel = { [weak self] level in self?.sendEvent("onLevel", ["level": level]) }
      DispatchQueue.main.async {
        Handoff.onShare = { [weak self] in self?.sendEvent("onShare", [:]) }
        MessageWatch.shared.onOpen = { [weak self] emp in self?.sendEvent("onOpen", ["emp": emp]) }
        _ = Dictation.shared.stop(keep: false)
        Dictation.shared.onLevel = { [weak self] level in self?.sendEvent("onLevel", ["level": level]) }
      }
    }

    AsyncFunction("start") { (emp: String, name: String, base: String, token: String) in

      guard await Lock.shared.opened() else { throw CallError.locked }
      try await CallEngine.shared.start(emp: emp, name: name, base: base, token: token)
    }
    Function("end") { CallEngine.shared.requestEnd() }
    Function("transfer") { (emp: String) in CallEngine.shared.transfer(to: emp) }
    Function("sendNow") { CallEngine.shared.sendNow() }
    Function("hold") { (on: Bool) in CallEngine.shared.hold(on) }
    Function("hush") { CallEngine.shared.hush() }
    Function("setManual") { (on: Bool) in CallEngine.shared.setManual(on) }

    AsyncFunction("tell") { (text: String, photo: String?) in
      guard let photo else { return CallEngine.shared.tell(Data("TEXT\n\(text)".utf8)) }
      let image = try Data(contentsOf: Album.file(photo))
      CallEngine.shared.tell(Data("PICT\n\(photo) \(EmployeeCallModule.oneLine(text))\n".utf8) + image)
    }

    AsyncFunction("photo") { (uri: String, id: String) -> String in try Album.keep(uri, id: id) }
    AsyncFunction("photos") { () -> [String: String] in Album.all() }

    AsyncFunction("sendPhoto") { (base: String, token: String, emp: String, id: String) in
      let image = try Data(contentsOf: Album.file(id))
      _ = try await Courier.turn(base: base, token: token, emp: emp, body: Data("PHOTO\n\(id)\n".utf8) + image)
    }

    AsyncFunction("pickFile") { (id: String) async throws -> [String: String]? in
      guard let top = await self.top() else { return nil }
      return try await FileDesk.shared.pick(from: top, id: id)
    }
    AsyncFunction("files") { () -> [String: String] in Files.all() }
    AsyncFunction("sendFile") { (base: String, token: String, emp: String, id: String) async throws in try await Files.send(base: base, token: token, emp: emp, id: id) }
    AsyncFunction("showFile") { (id: String) async throws in
      let u = try Files.file(id)
      if let top = await self.top() { await FileDesk.shared.show(u, from: top) }
    }

    AsyncFunction("takeShared") { (id: String) async -> [String: String]? in await Handoff.take(id) }

    AsyncFunction("forget") { (id: String) in Album.forget(id); Files.forget(id) }
    AsyncFunction("pickFiles") { (most: Int) async -> [String: Any] in
      guard let top = await self.top() else { return ["files": []] }
      return await FileDesk.shared.pick(from: top, most: most)
    }
    AsyncFunction("getFile") { (base: String, token: String, id: String, name: String) async throws -> [String: String] in try await Files.fetch(base: base, token: token, id: id, name: name) }
    AsyncFunction("share") { (id: String) async throws in
      let u = FileManager.default.fileExists(atPath: Album.file(id).path) ? Album.file(id) : try Files.file(id)
      if let top = await self.top() { await FileDesk.shared.share(u, from: top) }
    }

    Function("canPaste") { () -> Bool in UIPasteboard.general.hasImages }
    AsyncFunction("paste") { (id: String) throws -> String? in
      guard let image = UIPasteboard.general.image else { return nil }
      return try Album.keep(image, id: id)
    }.runOnQueue(.main)

    Function("locked") { () -> Bool in Lock.on }
    AsyncFunction("setLock") { (on: Bool) async throws -> Bool in try await Lock.shared.set(on) }

    AsyncFunction("noteCut") { (base: String, token: String, emp: String) async throws -> String in
      guard let sound = try await Dictation.shared.cut() else { return "" }
      return try await Courier.turn(base: base, token: token, emp: emp, body: Data("NOTE\n".utf8) + sound)
    }
    AsyncFunction("remind") { (emp: String, text: String, at: Double) in MessageWatch.shared.remind(emp, text, at: at) }.runOnQueue(.main)
    AsyncFunction("noteStart") { () async throws in try await Dictation.shared.start() }

    AsyncFunction("noteStop") { (base: String, token: String, emp: String, keep: Bool) async throws -> String in
      guard let sound = await Dictation.shared.stop(keep: keep) else { return "" }
      return try await Courier.turn(base: base, token: token, emp: emp, body: Data("NOTE\n".utf8) + sound)
    }

    AsyncFunction("keep") { (text: String?) in
      if text == nil { Album.wipe(); Files.wipe() }
      try Shelf.save(text)
    }
    AsyncFunction("kept") { () -> String? in Shelf.load() }
    Function("setMuted") { (on: Bool) in CallEngine.shared.requestMute(on) }
    Function("setSpeaker") { (on: Bool) in CallEngine.shared.setSpeaker(on) }
    Function("current") { () -> [String: Any] in CallEngine.shared.snapshot() }

    AsyncFunction("allowNotifications") { () async -> Bool in await MessageWatch.shared.allow() }
    AsyncFunction("watch") { (base: String, token: String, names: [String: String]) in MessageWatch.shared.watch(base: base, token: token, names: names) }.runOnQueue(.main)
    AsyncFunction("unwatch") { MessageWatch.shared.unwatch() }.runOnQueue(.main)
    AsyncFunction("seen") { (rev: Int) in MessageWatch.shared.seen(rev) }.runOnQueue(.main)
    AsyncFunction("takeOpened") { () -> String? in MessageWatch.shared.takeOpened() }.runOnQueue(.main)
    AsyncFunction("copyTrace") { UIPasteboard.general.string = Trace.text() }.runOnQueue(.main)
    AsyncFunction("ping") { MessageWatch.shared.ping() }.runOnQueue(.main)
    AsyncFunction("banner") { (id: String, emp: String, text: String, sound: Bool) in MessageWatch.shared.banner(id, emp, text, sound: sound) }.runOnQueue(.main)
  }

  private static func oneLine(_ s: String) -> String { s.replacingOccurrences(of: "\n", with: " ") }
}

enum Shelf {
  private static var file: URL { FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("chats.json") }

  static func save(_ text: String?) throws {
    guard let text else { try? FileManager.default.removeItem(at: file); return }
    var f = file
    try FileManager.default.createDirectory(at: f.deletingLastPathComponent(), withIntermediateDirectories: true)
    try Data(text.utf8).write(to: f, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    var v = URLResourceValues()
    v.isExcludedFromBackup = true
    try f.setResourceValues(v)
  }

  static func load() -> String? { try? String(contentsOf: file, encoding: .utf8) }
}
