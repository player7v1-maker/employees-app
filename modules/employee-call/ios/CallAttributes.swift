import ActivityKit
import Foundation

struct CallAttributes: ActivityAttributes {
  struct ContentState: Codable, Hashable {
    var emp: String
    var name: String

    var since: Double
    var muted: Bool
    var held: Bool
  }
}
