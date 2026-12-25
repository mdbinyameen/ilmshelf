import SwiftUI
import WidgetKit

private struct ShortcutEntry: TimelineEntry {
    let date: Date
}

private struct ShortcutTimeline: TimelineProvider {
    func placeholder(in context: Context) -> ShortcutEntry { ShortcutEntry(date: .now) }
    func getSnapshot(in context: Context, completion: @escaping (ShortcutEntry) -> Void) {
        completion(placeholder(in: context))
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<ShortcutEntry>) -> Void) {
        completion(Timeline(entries: [placeholder(in: context)], policy: .never))
    }
}

@main struct ShortcutsWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "IlmShelfWatchShortcuts", provider: ShortcutTimeline()) { _ in
            VStack(alignment: .leading, spacing: 3) {
                Text("IlmShelf").font(.caption.bold()).widgetAccentable()
                HStack {
                    shortcut("Prayer", "moon.stars", "prayer")
                    shortcut("Tasbeeh", "circle.dotted", "tasbeeh")
                }
                HStack {
                    shortcut("Ayah", "book", "ayah")
                    shortcut("Fact", "lightbulb", "fact")
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .widgetURL(URL(string: "ilmshelf-watch://home"))
            .containerBackground(Color(red: 19/255, green: 22/255, blue: 41/255), for: .widget)
        }
        .configurationDisplayName("IlmShelf")
        .description("Open Prayer, Tasbeeh, Daily Ayah or Today’s Fact.")
        .supportedFamilies([.accessoryRectangular])
    }

    private func shortcut(_ label: String, _ symbol: String, _ route: String) -> some View {
        Link(destination: URL(string: "ilmshelf-watch://\(route)")!) {
            Label(label, systemImage: symbol).font(.caption2)
                .frame(maxWidth: .infinity, alignment: .leading)
        }
    }
}
