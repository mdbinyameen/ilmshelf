import SwiftUI
import WidgetKit

struct Record: TimelineEntry {
    let date: Date
    var title = "IlmShelf"
    var text = "No rakats logged"
    var ayah = "Open IlmShelf to refresh"
    var hadith = ""
}

struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> Record { Record(date: Date()) }
    func getSnapshot(in context: Context, completion: @escaping (Record) -> Void) {
        completion(current())
    }
    func current(_ date: Date = Date()) -> Record {
        var entry = Record(date: date)
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.dateFormat = "yyyy-MM-dd"
        if let d = UserDefaults(suiteName: "group.app.nur.daily")?.dictionary(forKey:"prayer") as? [String:String] {
            let key = f.string(from:date)
            if d["day"] == key { entry.text = d["text"] ?? entry.text }
            if let raw = d["days"]?.data(using: .utf8),
               let days = try? JSONDecoder().decode([String:[String:String]].self, from: raw),
               let today = days[key] {
                entry.title = today["hijri"] ?? entry.title
                entry.ayah = today["ayah"] ?? entry.ayah
                entry.hadith = today["hadith"] ?? ""
            }
        }
        return entry
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<Record>) -> Void) {
        let midnight = Calendar.current.startOfDay(for: Calendar.current.date(byAdding:.day,value:1,to:Date())!)
        completion(Timeline(entries:[current(), current(midnight)],policy:.after(midnight)))
    }
}

struct PrayerView: View {
    let entry: Record
    let ground = Color(red:19/255,green:22/255,blue:41/255)
    let gold = Color(red:248/255,green:196/255,blue:108/255)
    var content: some View {
        VStack(alignment:.leading,spacing:5) {
            Text(entry.title).font(.headline).foregroundColor(gold)
            Text("Ayah · " + entry.ayah).font(.caption).lineLimit(4)
            Text("Hadith summary · " + entry.hadith).font(.caption).lineLimit(4)
            Text(entry.text).font(.caption.bold()).foregroundColor(gold).layoutPriority(1)
        }.foregroundColor(.white).frame(maxWidth:.infinity,maxHeight:.infinity,alignment:.leading)
    }
    @ViewBuilder var body: some View {
        if #available(iOSApplicationExtension 17.0, *) {
            content.containerBackground(for:.widget) { ground }
        } else { content.padding().background(ground) }
    }
}

@main struct PrayerWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind:"IlmShelfPrayer",provider:Provider()) { PrayerView(entry:$0) }
            .configurationDisplayName("IlmShelf")
            .description("Daily ayah, hadith, Hijri date and prayer totals.")
            .supportedFamilies([.systemMedium,.systemLarge])
    }
}
