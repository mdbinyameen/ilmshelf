import SwiftUI
import WidgetKit

struct Record: TimelineEntry {
    let date: Date
    var title = "Nibras"
    var text = "Open Prayer to refresh"
}

struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> Record { Record(date: Date()) }
    func getSnapshot(in context: Context, completion: @escaping (Record) -> Void) {
        completion(current())
    }
    func current() -> Record {
        var entry = Record(date: Date())
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.dateFormat = "yyyy-MM-dd"
        if let d = UserDefaults(suiteName: "group.app.nur.daily")?.dictionary(forKey:"prayer") as? [String:String],
           d["day"] == f.string(from:entry.date) {
            entry.title = d["title"] ?? "Nibras"
            entry.text = d["text"] ?? ""
        }
        return entry
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<Record>) -> Void) {
        let midnight = Calendar.current.startOfDay(for: Calendar.current.date(byAdding:.day,value:1,to:Date())!)
        completion(Timeline(entries:[current(), Record(date:midnight)],policy:.after(midnight)))
    }
}

struct PrayerView: View {
    let entry: Record
    let green = Color(red:0.06,green:0.32,blue:0.28)
    var content: some View {
        VStack(alignment:.leading,spacing:5) {
            Text(entry.title).bold()
            Text(entry.date, style:.date).font(.caption)
            Text(entry.text).font(.subheadline).minimumScaleFactor(0.65)
        }.foregroundColor(.white).frame(maxWidth:.infinity,maxHeight:.infinity,alignment:.leading)
    }
    @ViewBuilder var body: some View {
        if #available(iOSApplicationExtension 17.0, *) {
            content.containerBackground(for:.widget) { green }
        } else { content.padding().background(green) }
    }
}

@main struct PrayerWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind:"NibrasPrayer",provider:Provider()) { PrayerView(entry:$0) }
            .configurationDisplayName("Nibras")
            .description("Today’s confirmed rakats for your active profile.")
            .supportedFamilies([.systemMedium,.systemLarge])
    }
}
