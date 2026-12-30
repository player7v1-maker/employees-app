import Foundation

struct Ear {

  enum News { case began, ended(Data), noise }

  var manual = false
  private(set) var talking = false

  private(set) var level: Float = 0

  private static let slice = 1024
  private static let ms = 32.0
  private static func frames(_ ms: Double) -> Int { Int((ms / Self.ms).rounded(.up)) }

  private var holding = false

  private var patient = false
  private var noise: Float = 0.004, peak: Float = 0
  private var loudRun = 0, quietRun = 0, loudFrames = 0
  private var rest = Data(), clip = Data()

  private var joined = 0

  private var tape: [(pcm: Data, level: Float)] = []
  private var recent: [Float] = []

  struct Part { let pcm: Data, pause: Bool, talk: Int, n: Int, end: Int, before: String }

  private var talk = 0, parts = 0, shown = 0

  private var told = 0, paused = 0

  private var fixed = "", from = 0

  mutating func take(_ pcm: Data, over: Bool) -> [News] {
    rest.append(pcm)
    level = 0
    var news: [News] = [], at = rest.startIndex
    while rest.endIndex - at >= Self.slice {
      if let n = one(Data(rest[at..<at + Self.slice]), over) { news.append(n) }
      at += Self.slice
    }
    rest = Data(rest[at...])
    return news
  }

  private mutating func one(_ d: Data, _ over: Bool) -> News? {
    let rms = d.withUnsafeBytes { raw -> Float in
      var sum: Float = 0
      for v in raw.bindMemory(to: Int16.self) { let f = Float(v) / 32768; sum += f * f }
      return (sum / Float(Self.slice / 2)).squareRoot()
    }
    level = max(level, rms)
    let gate = max(over ? 0.03 : 0.012, min(0.06, noise * 3.5))

    guard talking else {
      let loud = rms > gate
      if !loud { noise = noise * 0.985 + rms * 0.015 }
      tape.append((d, rms))
      if tape.count > Self.frames(manual ? 30_000 : 12_000) { tape.removeFirst() }
      loudRun = loud ? loudRun + 1 : 0
      guard loudRun >= Self.frames(over ? 260 : 140) else { return nil }
      begin(from: tape.count - Self.frames(450))
      return .began
    }

    clip.append(d)
    peak = max(peak * 0.999, rms)

    let loud = rms > max(gate * 0.6, peak * 0.08)
    if loud { loudFrames += 1 }
    quietRun = loud ? 0 : quietRun + 1
    if holding { return clip.count - joined > 32_000 * 180 ? finish() : nil }

    recent.append(rms)
    if recent.count > Self.frames(1500) { recent.removeFirst() }
    if recent.count == Self.frames(1500), let low = recent.min(), let high = recent.max(), high < low * 1.9, high > gate * 0.6 {
      noise = recent.reduce(0, +) / Float(recent.count)
      let before = loudFrames - recent.count
      if manual { recent.removeAll(); return nil }
      if before >= Self.frames(250) { return finish() }
      reset()
      return .noise
    }
    if manual { return clip.count - joined > 32_000 * 180 ? finish() : nil }
    return quietRun >= Self.frames(patient ? 750 : 400) || clip.count - joined > 32_000 * 45 ? finish() : nil
  }

  mutating func part(free: Bool) -> Part? {
    guard talking, loudFrames >= Self.frames(250) else { return nil }
    let most = 32_000 * 30, pause = quietRun >= Self.frames(120) && loudFrames > paused
    guard pause || free && quietRun == 0 && loudFrames - told >= Self.frames(600) else { return nil }
    let start = pause && clip.count <= most ? 0 : from
    guard clip.count - start <= most else { return nil }
    told = loudFrames
    if pause { paused = loudFrames }
    parts += 1
    return Part(pcm: Data(clip[start...]), pause: pause, talk: talk, n: parts, end: clip.count, before: start == 0 ? "" : fixed)
  }

  mutating func said(_ p: Part, _ text: String) -> String? {
    guard talking, p.talk == talk, p.n > shown, !text.isEmpty else { return nil }
    shown = p.n
    let all = p.before.isEmpty ? text : p.before + " " + text
    if p.pause { (fixed, from) = (all, p.end) }
    return all
  }

  private mutating func fresh() {
    talk += 1
    (parts, shown, told, paused, fixed, from) = (0, 0, 0, 0, "", 0)
  }

  private mutating func begin(from: Int) {
    talking = true
    fresh()
    (loudFrames, loudRun, quietRun, peak) = (loudRun, 0, 0, tape.suffix(6).map(\.level).max() ?? 0)
    clip = tape[max(0, from)...].reduce(into: Data()) { $0.append($1.pcm) }
    tape.removeAll()
    recent.removeAll()
  }

  private mutating func finish() -> News {
    let speech = clip
    reset()
    return .ended(speech)
  }

  mutating func join(_ before: Data) {
    guard talking else { return }
    clip = before + clip
    joined += before.count
    patient = true
    fresh()
  }

  mutating func hold() {
    if !talking { begin(from: tape.count - Self.frames(300)) }
    holding = true
  }

  mutating func cut() -> Data? {
    defer { reset() }
    if talking { return loudFrames >= Self.frames(120) || clip.count > 32_000 * 2 && peak > noise * 2.5 ? clip : nil }

    let floor = max(0.0035, noise * 1.8)
    guard tape.filter({ $0.level > floor }).count >= Self.frames(190), let first = tape.firstIndex(where: { $0.level > floor }) else { return nil }
    return tape[max(0, first - Self.frames(300))...].reduce(into: Data()) { $0.append($1.pcm) }
  }

  mutating func reset() {
    (talking, holding, patient) = (false, false, false)
    (loudRun, quietRun, loudFrames, peak) = (0, 0, 0, 0)
    clip.removeAll()
    joined = 0
    tape.removeAll()
    recent.removeAll()
  }
}
