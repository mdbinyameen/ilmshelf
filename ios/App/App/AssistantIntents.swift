import AppIntents
import Foundation

// What Siri and Shortcuts may ask for. Everything is read on the phone.

@available(iOS 16.0, *)
enum AssistantLibrary {
    struct Problem: Error, CustomLocalizedStringResourceConvertible {
        let localizedStringResource: LocalizedStringResource
    }

    /// The app prepares 30 days each time it is opened.
    static func today(_ date: Date = Date()) throws -> [String: String] {
        let format = DateFormatter()
        format.locale = Locale(identifier: "en_US_POSIX")
        format.dateFormat = "yyyy-MM-dd"
        guard let saved = UserDefaults(suiteName: "group.app.nur.daily")?.dictionary(forKey: "prayer") as? [String: String],
              let data = saved["days"]?.data(using: .utf8),
              let days = try? JSONDecoder().decode([String: [String: String]].self, from: data),
              let day = days[format.string(from: date)] else {
            throw Problem(localizedStringResource: "Open IlmShelf once to prepare today’s reading.")
        }
        return day
    }

    static func ayah(_ surah: Int, _ ayah: Int, in bundle: Bundle = .main) throws -> (arabic: String, english: String) {
        guard let file = bundle.url(forResource: "verses", withExtension: "json", subdirectory: "public/quran"),
              let data = try? Data(contentsOf: file),
              let chapters = try? JSONDecoder().decode([[[String]]].self, from: data) else {
            throw Problem(localizedStringResource: "IlmShelf could not open the Quran text.")
        }
        guard chapters.indices.contains(surah - 1) else {
            throw Problem(localizedStringResource: "Surahs run from 1 to 114.")
        }
        let chapter = chapters[surah - 1]
        guard chapter.indices.contains(ayah - 1) else {
            throw Problem(localizedStringResource: "Surah \(surah) has ayahs 1 to \(chapter.count).")
        }
        let verse = chapter[ayah - 1]
        return (verse[0], verse[1].replacingOccurrences(of: "\\s*\\[\\d+\\]", with: "", options: .regularExpression))
    }
}

@available(iOS 16.0, *)
struct TranslateQuranIntent: AppIntent {
    static let title: LocalizedStringResource = "Translate the Quran"
    static let description = IntentDescription("Opens the live camera in IlmShelf, which finds the verse it sees and shows its translation.")
    static let openAppWhenRun = true

    @MainActor func perform() async throws -> some IntentResult {
        PrayerBridge.open("camera")
        return .result()
    }
}

@available(iOS 16.0, *)
struct GlassesViewIntent: AppIntent {
    static let title: LocalizedStringResource = "Open Glasses View"
    static let description = IntentDescription("Opens the large-text view of IlmShelf for glasses that mirror the phone.")
    static let openAppWhenRun = true

    @MainActor func perform() async throws -> some IntentResult {
        PrayerBridge.open("glasses")
        return .result()
    }
}

@available(iOS 16.0, *)
struct TodaysReadingIntent: AppIntent {
    static let title: LocalizedStringResource = "Today’s Reading"
    static let description = IntentDescription("Reads today’s ayah and hadith from IlmShelf.")

    func perform() async throws -> some IntentResult & ReturnsValue<String> & ProvidesDialog {
        let day = try AssistantLibrary.today()
        let text = [day["hijri"], day["ayah"], day["hadith"]].compactMap { $0 }.joined(separator: "\n\n")
        return .result(value: text, dialog: "\(text)")
    }
}

@available(iOS 16.0, *)
struct PrayerTimesIntent: AppIntent {
    static let title: LocalizedStringResource = "Today’s Prayer Times"
    static let description = IntentDescription("Gives today’s calculated prayer times for the location saved in IlmShelf. Follow your local mosque where they differ.")

    func perform() async throws -> some IntentResult & ReturnsValue<String> & ProvidesDialog {
        guard let times = try AssistantLibrary.today()["times"], !times.isEmpty else {
            throw AssistantLibrary.Problem(localizedStringResource: "Set a location in IlmShelf, under Prayers, first.")
        }
        return .result(value: times, dialog: "\(times)")
    }
}

@available(iOS 16.0, *)
struct ReadAyahIntent: AppIntent {
    static let title: LocalizedStringResource = "Read an Ayah"
    static let description = IntentDescription("Reads one ayah of the Quran in Arabic, with its Rowwad English meaning.")
    static var parameterSummary: some ParameterSummary { Summary("Read ayah \(\.$ayah) of surah \(\.$surah)") }

    @Parameter(title: "Surah", inclusiveRange: (1, 114)) var surah: Int
    @Parameter(title: "Ayah", inclusiveRange: (1, 286)) var ayah: Int

    func perform() async throws -> some IntentResult & ReturnsValue<String> & ProvidesDialog {
        let verse = try AssistantLibrary.ayah(surah, ayah)
        return .result(value: "Quran \(surah):\(ayah)\n\n\(verse.arabic)\n\n\(verse.english)",
                       dialog: "Quran \(surah):\(ayah). \(verse.english)")
    }
}

@available(iOS 16.0, *)
struct IlmShelfShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(intent: TranslateQuranIntent(), phrases: ["Translate the Quran with \(.applicationName)", "Translate Quran in \(.applicationName)", "Open the camera in \(.applicationName)", "Open \(.applicationName) camera"],
                    shortTitle: "Translate the Quran", systemImageName: "camera.viewfinder")
        AppShortcut(intent: GlassesViewIntent(), phrases: ["Open glasses view in \(.applicationName)", "Open \(.applicationName) on my glasses"],
                    shortTitle: "Glasses View", systemImageName: "eyeglasses")
        AppShortcut(intent: TodaysReadingIntent(), phrases: ["Today’s reading in \(.applicationName)", "Read today’s ayah from \(.applicationName)"],
                    shortTitle: "Today’s Reading", systemImageName: "book")
        AppShortcut(intent: PrayerTimesIntent(), phrases: ["Prayer times in \(.applicationName)", "When is prayer in \(.applicationName)"],
                    shortTitle: "Prayer Times", systemImageName: "clock")
        AppShortcut(intent: ReadAyahIntent(), phrases: ["Read an ayah in \(.applicationName)", "Read the Quran in \(.applicationName)"],
                    shortTitle: "Read an Ayah", systemImageName: "text.book.closed")
    }
}
