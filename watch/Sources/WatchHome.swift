import SwiftUI
import WatchKit

/// The dark colours and fonts of the phone app.
enum WatchStyle {
    static let ground = rgb(0x131629), surface = rgb(0x1d2139), track = rgb(0x343956)
    static let accent = rgb(0xf8c46c), ink = rgb(0x2a1c05), cream = rgb(0xf1eefc), muted = rgb(0xb3afce)
    static let rings = [accent, rgb(0xf2937b), rgb(0x8fd8b8), rgb(0xb9a5f2), rgb(0x86c5ee)]
    private static func rgb(_ hex: Int) -> Color {
        Color(red: Double(hex >> 16) / 255, green: Double(hex >> 8 & 255) / 255, blue: Double(hex & 255) / 255)
    }
    static func sans(_ size: CGFloat, relativeTo style: Font.TextStyle = .body) -> Font {
        .custom("Figtree-Regular", size: size, relativeTo: style)
    }
    static func serif(_ size: CGFloat, relativeTo style: Font.TextStyle = .title) -> Font {
        .custom("Literata-Regular", size: size, relativeTo: style)
    }
}

/// Buttons as on the phone: gold for the main action, navy for the rest.
struct WatchButton: ButtonStyle {
    var main = false
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(WatchStyle.sans(15)).multilineTextAlignment(.center)
            .foregroundStyle(main ? WatchStyle.ink : configuration.role == .destructive ? WatchStyle.rings[1] : WatchStyle.cream)
            .padding(.horizontal, 12).padding(.vertical, 6).frame(maxWidth: .infinity, minHeight: 44)
            .background(main ? WatchStyle.accent : WatchStyle.track, in: RoundedRectangle(cornerRadius: 22))
            .opacity(configuration.isPressed ? 0.7 : 1)
    }
}

/// A rounded rectangle drawn clockwise from the top centre, so a ring can follow the edge of the screen.
private struct EdgePath: Shape {
    let radius: CGFloat
    func path(in box: CGRect) -> Path {
        let r = min(radius, box.width / 2, box.height / 2)
        return Path { p in
            p.move(to: CGPoint(x: box.midX, y: box.minY))
            p.addArc(tangent1End: CGPoint(x: box.maxX, y: box.minY), tangent2End: CGPoint(x: box.maxX, y: box.maxY), radius: r)
            p.addArc(tangent1End: CGPoint(x: box.maxX, y: box.maxY), tangent2End: CGPoint(x: box.minX, y: box.maxY), radius: r)
            p.addArc(tangent1End: CGPoint(x: box.minX, y: box.maxY), tangent2End: CGPoint(x: box.minX, y: box.minY), radius: r)
            p.addArc(tangent1End: CGPoint(x: box.minX, y: box.minY), tangent2End: CGPoint(x: box.maxX, y: box.minY), radius: r)
            p.addLine(to: CGPoint(x: box.midX, y: box.minY))
        }
    }
}

/// One part for each prayer or rakat. `current` is outlined until it is done. `progress` fills the whole ring.
struct EdgeRing: View {
    let colors: [Color?]
    var current: Int?
    var progress: CGFloat = 0
    var radius: CGFloat = 26
    var width: CGFloat = 4
    var body: some View {
        let share = 1 / CGFloat(max(colors.count, 1)), gap: CGFloat = colors.count > 1 ? 0.014 : 0
        ZStack {
            ForEach(colors.indices, id: \.self) { i in
                let part = EdgePath(radius: radius).trim(from: CGFloat(i) * share + gap, to: CGFloat(i + 1) * share - gap)
                part.stroke(colors[i] ?? WatchStyle.track, style: StrokeStyle(lineWidth: width, lineCap: .round))
                if i == current, colors[i] == nil {
                    part.stroke(WatchStyle.rings[i % 5], style: StrokeStyle(lineWidth: width / 2, lineCap: .round))
                }
            }
            if progress > 0 {
                EdgePath(radius: radius).trim(from: 0, to: progress)
                    .stroke(WatchStyle.accent, style: StrokeStyle(lineWidth: width, lineCap: .round))
            }
        }.padding(width / 2).accessibilityHidden(true)
    }
}

@main struct IlmShelf: App {
    @StateObject private var session = Session()
    @StateObject private var data = WatchData()

    private enum Route: String, Hashable { case start, prayer, tasbeeh, ayah, fact, history }
    @State private var path: [Route] = []

    var body: some Scene {
        WindowGroup {
            NavigationStack(path: $path) {
                ScrollView {
                    VStack(spacing: 5) {
                        TimelineView(.everyMinute) { face(at: $0.date) }
                        row("Tasbeeh", icon: "circle.dotted", route: .tasbeeh)
                        row("Daily ayah", icon: "book", route: .ayah)
                        row("Today’s fact", icon: "lightbulb", route: .fact)
                        row("Prayer history", icon: "clock.arrow.circlepath", route: .history)
                        row("Prayer counter", icon: "moon.stars", route: .prayer)
                    }.padding(.bottom, 30)
                }.scrollIndicators(.hidden).ignoresSafeArea(edges: .bottom).background(WatchStyle.ground)
                    .navigationDestination(for: Route.self) { route in
                        switch route {
                        case .start: PrayerView(session: session, data: data, choosing: true)
                        case .prayer: PrayerView(session: session, data: data)
                        case .tasbeeh: TasbeehView()
                        case .ayah: WatchReadingView(data: data, label: "Ayah")
                        case .fact: WatchReadingView(data: data, label: "Fact")
                        case .history: PrayerHistoryView(data: data)
                        }
                    }
            }
            .onOpenURL { url in
                guard url.scheme == "ilmshelf-watch" else { return }
                path = url.host.flatMap(Route.init(rawValue:)).map { [$0] } ?? []
            }
            .buttonStyle(WatchButton())
            .tint(WatchStyle.accent)
            .foregroundStyle(WatchStyle.cream)
            .font(WatchStyle.sans(15))
            .preferredColorScheme(.dark)
        }
    }

    /// The first screen: the prayer now or next, inside a ring of the five prayers.
    private func face(at now: Date) -> some View {
        let screen = WKInterfaceDevice.current().screenBounds.size
        let current = data.current(at: now), next = data.windows.first { $0.date > now }
        let logged = data.logged(on: now), names = WatchData.prayerNames
        let clock = next.map { $0.date.formatted(date: .omitted, time: .shortened) }
        return VStack(spacing: 2) {
            Text(current != nil ? "Now" : next != nil ? "Next" : "Welcome to")
                .font(WatchStyle.sans(14)).foregroundStyle(WatchStyle.muted)
            Text(current?.name ?? next?.name ?? "IlmShelf")
                .font(WatchStyle.serif(min(36, screen.width * 0.18))).lineLimit(1).minimumScaleFactor(0.7).accessibilityAddTraits(.isHeader)
            Text(clock.map { current == nil ? $0 : "\(next?.name ?? "") \($0)" } ?? "Send times from iPhone")
                .font(WatchStyle.sans(14)).lineLimit(1).minimumScaleFactor(0.7).foregroundStyle(WatchStyle.accent)
            NavigationLink(value: Route.start) {
                Text(session.calibrated ? "Start" : "Set up").font(WatchStyle.sans(17)).foregroundStyle(WatchStyle.ink)
                    .frame(width: screen.width * 0.62, height: min(46, screen.height * 0.2))
                    .background(WatchStyle.accent, in: Capsule())
            }.buttonStyle(.plain).padding(.top, 9)
        }
        .padding(.horizontal, 14)
        .containerRelativeFrame([.horizontal, .vertical])
        .overlay {
            EdgeRing(colors: names.indices.map { logged.contains(names[$0]) ? WatchStyle.rings[$0] : nil },
                     current: current.flatMap { names.firstIndex(of: $0.name) },
                     radius: screen.width * 0.2, width: 5).padding(2)
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel("\(logged.count) of 5 prayers recorded today")
    }

    private func row(_ title: String, icon: String, route: Route) -> some View {
        NavigationLink(value: route) {
            HStack(spacing: 12) {
                Image(systemName: icon).foregroundStyle(WatchStyle.accent).frame(width: 24)
                Text(title)
                Spacer(minLength: 0)
            }
            .padding(.horizontal, 14).frame(maxWidth: .infinity, minHeight: 50)
            .background(WatchStyle.surface, in: RoundedRectangle(cornerRadius: 18))
        }.buttonStyle(.plain).padding(.horizontal, 8)
    }
}

struct WatchReadingView: View {
    @ObservedObject var data: WatchData
    let label: String
    private var title: String { label == "Ayah" ? "Daily Ayah" : label == "Fact" ? "Today’s Fact" : label }
    var body: some View {
        ScrollView {
            VStack(spacing: 8) {
                if let card = label == "From iPhone" ? data.reading : data.card(label) {
                    if let arabic = card.arabic, !arabic.isEmpty {
                        Text(arabic).font(.system(size: 22)).environment(\.layoutDirection, .rightToLeft)
                    }
                    if let text = card.body ?? card.text {
                        let body = card.arabic.flatMap { $0.isEmpty ? nil : text.replacingOccurrences(of: $0, with: "").trimmingCharacters(in: .whitespacesAndNewlines) } ?? text
                        Text(body).font(WatchStyle.serif(16, relativeTo: .body))
                    }
                    if let reference = card.source { Text(reference).font(.caption2).foregroundStyle(WatchStyle.muted) }
                } else { Text("Open IlmShelf on your iPhone to sync.").font(.footnote) }
                if label == "Ayah" {
                    NavigationLink("Daily Hadith") { WatchReadingView(data: data, label: "Hadith summary") }
                    if data.reading != nil {
                        NavigationLink("From iPhone") { WatchReadingView(data: data, label: "From iPhone") }
                    }
                }
            }.multilineTextAlignment(.center).frame(maxWidth: .infinity).padding(.horizontal, 8).padding(.bottom, 10)
        }.navigationTitle(title).background(WatchStyle.ground)
    }
}
