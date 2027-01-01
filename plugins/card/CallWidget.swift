import ActivityKit
import AppIntents
import SwiftUI
import UIKit
import WidgetKit

@main
struct EmployeesCard: WidgetBundle {
  var body: some Widget {
    CallWidget()
    TeamWidget()
    if #available(iOS 18.0, *) { CallControl() }
  }
}

private let red = Color(red: 0.761, green: 0.165, blue: 0.212), soft = Color(red: 1, green: 0.612, blue: 0.635), ink = Color(red: 0.106, green: 0.094, blue: 0.122), sub = Color(red: 0.373, green: 0.349, blue: 0.400)

private func glow(_ emp: String) -> Color {
  switch emp {
  case "khazen": return Color(red: 1, green: 0.878, blue: 0.682)
  case "faisal": return Color(red: 0.737, green: 0.922, blue: 0.910)
  case "mujib": return Color(red: 0.804, green: 0.937, blue: 0.769)
  case "rased": return Color(red: 0.965, green: 0.804, blue: 0.925)
  case "basir": return Color(red: 1, green: 0.812, blue: 0.784)
  case "taqni": return Color(red: 0.773, green: 0.875, blue: 1)
  case "tabea": return Color(red: 1, green: 0.851, blue: 0.761)
  default: return Color(red: 0.851, green: 0.804, blue: 0.984)
  }
}

struct CallWidget: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: CallAttributes.self) { context in
      CardView(s: context.state, light: true)
        .activityBackgroundTint(Color(red: 0.984, green: 0.976, blue: 0.973).opacity(0.94))
        .activitySystemActionForegroundColor(ink)
    } dynamicIsland: { context in
      DynamicIsland {
        DynamicIslandExpandedRegion(.bottom) { CardView(s: context.state, light: false, face: 46, button: 48).padding(.horizontal, -12) }
      } compactLeading: {
        Face(emp: context.state.emp, size: 22)
      } compactTrailing: {
        Image(systemName: context.state.muted ? "mic.slash.fill" : "waveform").font(.system(size: 13, weight: .semibold)).foregroundStyle(context.state.muted ? soft : glow(context.state.emp))
      } minimal: {
        Face(emp: context.state.emp, size: 22)
      }
      .keylineTint(glow(context.state.emp))
    }
  }
}

struct CardView: View {
  let s: CallAttributes.ContentState

  let light: Bool
  var face: CGFloat = 56, button: CGFloat = 54

  var body: some View {
    HStack(spacing: 12) {
      Face(emp: s.emp, size: face)
      VStack(alignment: .leading, spacing: 3) {
        Text(s.name).font(.system(size: 20, weight: .bold, design: .default)).foregroundStyle(light ? ink : .white).lineLimit(1).minimumScaleFactor(0.7)
        status.font(.system(size: 15, weight: .medium)).foregroundStyle(s.muted ? (light ? red : soft) : (light ? sub : Color(white: 0.72))).lineLimit(1)
      }
      Spacer(minLength: 0)
      CardButton(intent: MuteCall(), icon: s.muted ? "mic.slash.fill" : "mic.fill", label: s.muted ? "فك الكتم" : "كتم المايك", size: button, fill: light ? (s.muted ? ink : ink.opacity(0.08)) : (s.muted ? .white : Color(white: 1, opacity: 0.17)), ink: light ? (s.muted ? .white : ink) : (s.muted ? .black : .white))
      CardButton(intent: EndCall(), icon: "phone.down.fill", label: "إنهاء المكالمة", size: button, fill: red, ink: .white)
    }
    .padding(.horizontal, 16)
    .padding(.vertical, 14)
    .environment(\.layoutDirection, .rightToLeft)
  }

  @ViewBuilder private var status: some View {
    if s.held { Text("واقفة مؤقتًا") } else {
      let from = Date(timeIntervalSince1970: s.since)
      HStack(spacing: 5) {
        if s.muted { Text("مكتوم") }

        Text(timerInterval: from...from.addingTimeInterval(8 * 3600), countsDown: false)
          .monospacedDigit().environment(\.locale, Locale(identifier: "en_US")).multilineTextAlignment(.leading).frame(maxWidth: 62, alignment: .leading)
      }
    }
  }
}

struct CardButton<I: LiveActivityIntent>: View {
  let intent: I, icon: String, label: String, size: CGFloat, fill: Color, ink: Color
  var body: some View {
    Button(intent: intent) {
      Image(systemName: icon).font(.system(size: size * 0.41, weight: .semibold)).foregroundStyle(ink).frame(width: size, height: size).background(Circle().fill(fill))
    }
    .buttonStyle(.plain)
    .accessibilityLabel(label)
  }
}

struct Face: View {
  let emp: String, size: CGFloat
  var body: some View {
    Group {
      if let image = UIImage(named: "card_\(emp).jpg") { Image(uiImage: image).resizable().scaledToFill() } else { Image(systemName: "person.crop.circle.fill").resizable() }
    }
    .frame(width: size, height: size)
    .clipShape(Circle())
    .accessibilityHidden(true)
  }
}

struct Now: TimelineEntry { let date: Date }

struct Always: TimelineProvider {
  func placeholder(in context: Context) -> Now { Now(date: .now) }
  func getSnapshot(in context: Context, completion: @escaping (Now) -> Void) { completion(Now(date: .now)) }
  func getTimeline(in context: Context, completion: @escaping (Timeline<Now>) -> Void) { completion(Timeline(entries: [Now(date: .now)], policy: .never)) }
}

struct TeamWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "team", provider: Always()) { _ in TeamView() }
      .configurationDisplayName("الموظفين")
      .description("ضغطة على الموظف تتصل عليه.")
      .supportedFamilies([.systemSmall, .systemMedium])
  }
}

struct TeamView: View {
  @Environment(\.widgetFamily) private var family
  private let team: [(String, String)] = [("wafi", "وافي"), ("khazen", "خازن"), ("faisal", "فيصل"), ("mujib", "مجيب"), ("rased", "راصد"), ("taqni", "تقني"), ("basir", "بصير"), ("tabea", "طابع")]

  var body: some View {
    Group {
      if family == .systemSmall {
        VStack(spacing: 8) {
          Face(emp: "wafi", size: 78)
          Label("اتصل على وافي", systemImage: "phone.fill").font(.system(size: 13, weight: .semibold)).foregroundStyle(ink).lineLimit(1).minimumScaleFactor(0.7)
        }
        .widgetURL(URL(string: "employees://call/wafi"))
      } else {
        LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 6), count: 4), spacing: 8) {
          ForEach(team, id: \.0) { emp, name in
            Link(destination: URL(string: "employees://call/\(emp)")!) {
              VStack(spacing: 3) {
                Face(emp: emp, size: 46)
                Text(name).font(.system(size: 12, weight: .medium)).foregroundStyle(ink).lineLimit(1)
              }
            }
          }
        }
      }
    }
    .environment(\.layoutDirection, .rightToLeft)
    .containerBackground(LinearGradient(colors: [Color(red: 0.886, green: 0.839, blue: 1), Color(red: 0.984, green: 0.976, blue: 0.973), Color(red: 1, green: 0.890, blue: 0.835)], startPoint: .topTrailing, endPoint: .bottomLeading), for: .widget)
  }
}

@available(iOS 18.0, *)
struct CallControl: ControlWidget {
  var body: some ControlWidgetConfiguration {
    StaticControlConfiguration(kind: "call.wafi") {
      ControlWidgetButton(action: CallMate(.wafi)) { Label("اتصل على وافي", systemImage: "phone.fill") }
    }
    .displayName("اتصل على وافي")
    .description("يفتح التطبيق ويتصل على طول.")
  }
}
