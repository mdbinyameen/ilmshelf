import SwiftUI

enum WatchStyle {
    static let ground = Color(red: 23/255, green: 35/255, blue: 36/255)
    static let surface = Color(red: 49/255, green: 68/255, blue: 64/255)
    static let olive = Color(red: 34/255, green: 50/255, blue: 49/255)
    static let accent = Color(red: 234/255, green: 193/255, blue: 147/255)
    static let ink = Color(red: 48/255, green: 36/255, blue: 26/255)
    static let cream = Color(red: 247/255, green: 239/255, blue: 223/255)
    static let muted = Color(red: 183/255, green: 199/255, blue: 195/255)
    static let rings: [Color] = [accent, Color(red: 223/255, green: 156/255, blue: 130/255),
        Color(red: 198/255, green: 222/255, blue: 207/255),
        Color(red: 196/255, green: 179/255, blue: 208/255),
        Color(red: 158/255, green: 191/255, blue: 201/255)]
    static func sans(_ size: CGFloat, relativeTo style: Font.TextStyle = .body) -> Font {
        .custom("DMSans-Regular", size: size, relativeTo: style)
    }
    static func serif(_ size: CGFloat, relativeTo style: Font.TextStyle = .title) -> Font {
        .custom("SourceSerif4-Regular", size: size, relativeTo: style)
    }
}

@main struct IlmShelf: App {
    @StateObject private var session = Session()
    @StateObject private var data = WatchData()

    private enum Route: String, Hashable { case prayer, tasbeeh, ayah, fact }
    @State private var path: [Route] = []

    var body: some Scene {
        WindowGroup {
            NavigationStack(path: $path) {
                ScrollView {
                    VStack(spacing: 7) {
                        Text("IlmShelf").font(WatchStyle.serif(20)).foregroundStyle(WatchStyle.accent)
                            .accessibilityAddTraits(.isHeader)
                        LazyVGrid(columns: [GridItem(.flexible(), spacing: 5), GridItem(.flexible())], spacing: 5) {
                            shortcut("Prayer", icon: "moon.stars", route: .prayer, primary: true)
                            shortcut("Tasbeeh", icon: "circle.dotted", route: .tasbeeh)
                            shortcut("Daily Ayah", icon: "book", route: .ayah, surface: WatchStyle.olive)
                            shortcut("Today’s Fact", icon: "lightbulb", route: .fact)
                        }
                    }.padding(.horizontal, 12).padding(.vertical, 12)
                }.scrollIndicators(.hidden).background(WatchStyle.ground)
                    .navigationDestination(for: Route.self) { route in
                        switch route {
                        case .prayer: PrayerView(session: session, data: data)
                        case .tasbeeh: TasbeehView()
                        case .ayah: WatchReadingView(data: data, label: "Ayah")
                        case .fact: WatchReadingView(data: data, label: "Fact")
                        }
                    }
            }
            .onOpenURL { url in
                guard url.scheme == "ilmshelf-watch" else { return }
                path = url.host.flatMap(Route.init(rawValue:)).map { [$0] } ?? []
            }
            .tint(WatchStyle.accent)
            .foregroundStyle(WatchStyle.cream)
            .font(WatchStyle.sans(15))
            .preferredColorScheme(.dark)
        }
    }

    private func shortcut(_ title: String, icon: String, route: Route, primary: Bool = false,
                          surface: Color = WatchStyle.surface) -> some View {
        NavigationLink(value: route) {
            VStack(spacing: 3) {
                Image(systemName: icon).foregroundStyle(primary ? WatchStyle.ink : WatchStyle.accent)
                Text(title).font(WatchStyle.sans(12, relativeTo: .caption))
            }
            .foregroundStyle(primary ? WatchStyle.ink : WatchStyle.cream)
            .frame(maxWidth: .infinity, minHeight: 46)
            .padding(.horizontal, 2)
            .background(primary ? WatchStyle.accent : surface, in: RoundedRectangle(cornerRadius: 20))
        }.buttonStyle(.plain)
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
            }.multilineTextAlignment(.center).padding(.horizontal, 8).padding(.bottom, 10)
        }.navigationTitle(title).background(label == "Ayah" ? WatchStyle.olive : WatchStyle.ground)
    }
}
