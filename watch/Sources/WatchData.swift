import Foundation
import SwiftUI
import WatchConnectivity
import UserNotifications

struct PrayerWindow: Codable, Identifiable {
    let name: String
    let at: Double
    let startsAt: Double
    let endsAt: Double
    var id: Double { startsAt }
    var date: Date { Date(timeIntervalSince1970: at / 1_000) }
}

struct ReadingCard: Codable {
    let label: String?
    let source: String?
    let arabic: String?
    let text: String?
    let body: String?
}
struct ReadingDay: Codable {
    let date: String
    let cards: [ReadingCard]
}

struct WatchPrayerReport: Codable, Identifiable {
    var id = UUID().uuidString
    let start: Double
    let seconds: Int
    let name: String
    let prayer: String?
    let rakats: Int
    let bows: Int
    let sujood: Int
    let qiyam: Int
    let sitting: Int
    let uncertainRakats: Int
    let interrupted: Bool
    let positions: [Double]
    var steps: [String]?
    var date: Date { Date(timeIntervalSince1970: start / 1_000) }
    var title: String { [prayer, name].compactMap { $0 }.joined(separator: " · ") }

    var payload: [String: Any] {
        var values: [String: Any] = ["id": id, "start": start, "seconds": seconds,
            "name": name, "rakats": rakats, "bows": bows, "sujood": sujood, "qiyam": qiyam,
            "sitting": sitting, "manual": true, "uncertainRakats": uncertainRakats,
            "interrupted": interrupted, "positions": positions]
        if let prayer { values["prayer"] = prayer }
        if let steps { values["steps"] = steps }
        return values
    }
}

final class WatchData: NSObject, ObservableObject, WCSessionDelegate {
    static let prayerNames = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"]
    static let targets = [2, 4, 4, 3, 4]
    @Published private(set) var windows: [PrayerWindow] = []
    @Published private(set) var days: [ReadingDay] = []
    @Published private(set) var reading: ReadingCard?
    @Published private(set) var reports: [WatchPrayerReport] = []
    @Published private(set) var historyError = false
    @Published private(set) var remindersEnabled = UserDefaults.standard.bool(forKey: "watchPrayerReminders")
    @Published private(set) var reminderMessage = ""
    private var reminderGeneration = 0
    private var sentIDs: Set<String>
    private let historyURL = URL.applicationSupportDirectory.appending(path: "prayer-history.json")
    private let defaults = UserDefaults.standard

    override init() {
        sentIDs = Set(UserDefaults.standard.stringArray(forKey: "sentPrayerReports") ?? [])
        super.init()
        if FileManager.default.fileExists(atPath: historyURL.path) {
            do { reports = try JSONDecoder().decode([WatchPrayerReport].self, from: Data(contentsOf: historyURL)) }
            catch { historyError = true }
        }
        receive(defaults.dictionary(forKey: "phoneWatchContext") ?? [:])
        if let saved = defaults.data(forKey: "phoneDailyReadings") {
            days = (try? JSONDecoder().decode([ReadingDay].self, from: saved)) ?? []
        }
        if WCSession.isSupported() {
            WCSession.default.delegate = self
            WCSession.default.activate()
        }
    }

    func current(at now: Date) -> PrayerWindow? {
        let time = now.timeIntervalSince1970 * 1_000
        return windows.last { $0.startsAt <= time && time < $0.endsAt }
    }

    /// The prayers counted on this day.
    func logged(on day: Date) -> Set<String> {
        Set(reports.filter {
            Calendar.current.isDate($0.date, inSameDayAs: day) && !$0.interrupted && $0.rakats > 0
        }.compactMap(\.prayer))
    }

    func card(_ label: String) -> ReadingCard? {
        let formatter = DateFormatter()
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.dateFormat = "yyyy-MM-dd"
        let localDay = formatter.string(from: .now)
        return days.first { $0.date == localDay }?
            .cards.first { $0.label == label }
    }

    func setReminders(_ enabled: Bool) {
        if !enabled {
            remindersEnabled = false
            defaults.set(false, forKey: "watchPrayerReminders")
            reminderMessage = ""
            refreshReminders()
            return
        }
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) { granted, _ in
            DispatchQueue.main.async {
                self.remindersEnabled = granted
                self.defaults.set(granted, forKey: "watchPrayerReminders")
                self.reminderMessage = granted ? "" : "Allow notifications in Settings."
                self.refreshReminders()
            }
        }
    }

    private func refreshReminders() {
        reminderGeneration += 1
        let generation = reminderGeneration
        let center = UNUserNotificationCenter.current()
        let enabled = remindersEnabled
        let upcoming = Array(windows.filter { $0.date > .now }.sorted { $0.at < $1.at }.prefix(32))
        center.getPendingNotificationRequests { requests in
            DispatchQueue.main.async {
                guard generation == self.reminderGeneration else { return }
                let pending = Set(requests.map(\.identifier).filter { $0.hasPrefix("ilmshelf-prayer-") })
                let desired = enabled ? Set(upcoming.map(Self.reminderID)) : []
                center.removePendingNotificationRequests(withIdentifiers: Array(pending.subtracting(desired)))
                guard enabled else { return }
                for prayer in upcoming where !pending.contains(Self.reminderID(prayer)) {
                    let delay = prayer.date.timeIntervalSinceNow
                    guard delay >= 1 else { continue }
                    let content = UNMutableNotificationContent()
                    content.title = prayer.name
                    content.body = "Open IlmShelf to start prayer counting."
                    content.sound = .default
                    let trigger = UNTimeIntervalNotificationTrigger(timeInterval: delay, repeats: false)
                    center.add(UNNotificationRequest(identifier: Self.reminderID(prayer),
                                                     content: content, trigger: trigger))
                }
            }
        }
    }

    private static func reminderID(_ window: PrayerWindow) -> String {
        "ilmshelf-prayer-\(Int64(window.at))"
    }

    func save(_ report: WatchPrayerReport) {
        let updated = [report] + reports
        if !historyError {
            do {
                try FileManager.default.createDirectory(at: historyURL.deletingLastPathComponent(), withIntermediateDirectories: true)
                try JSONEncoder().encode(updated).write(to: historyURL, options: .atomic)
            } catch { historyError = true }
        }
        reports = updated
        syncReports()
    }

    func sendLive(_ values: [String: Any]) {
        guard WCSession.isSupported(), WCSession.default.activationState == .activated,
              WCSession.default.isReachable else { return }
        WCSession.default.sendMessage(values, replyHandler: nil, errorHandler: nil)
    }

    private func syncReports() {
        guard WCSession.isSupported() else { return }
        let session = WCSession.default
        guard session.activationState == .activated, session.isCompanionAppInstalled else { return }
        let pending = Set(session.outstandingUserInfoTransfers.compactMap {
            ($0.userInfo["report"] as? [String: Any])?["id"] as? String
        })
        for report in reports.reversed() where !sentIDs.contains(report.id) && !pending.contains(report.id) {
            session.transferUserInfo(["report": report.payload])
        }
    }

    private func receive(_ context: [String: Any]) {
        if let value = context["plan"] as? String,
           let plan = try? JSONDecoder().decode([PrayerWindow].self, from: Data(value.utf8)) {
            windows = plan.sorted { $0.startsAt < $1.startsAt }
            if remindersEnabled { refreshReminders() }
        }
        if let value = context["reading"] as? String {
            reading = try? JSONDecoder().decode(ReadingCard.self, from: Data(value.utf8))
        }
        defaults.set(context, forKey: "phoneWatchContext")
    }

    func session(_ session: WCSession, activationDidCompleteWith state: WCSessionActivationState, error: Error?) {
        DispatchQueue.main.async {
            if state == .activated && !session.receivedApplicationContext.isEmpty {
                self.receive(session.receivedApplicationContext)
            }
            self.syncReports()
        }
    }
    func sessionReachabilityDidChange(_ session: WCSession) {
        DispatchQueue.main.async { self.syncReports() }
    }
    func session(_ session: WCSession, didReceiveApplicationContext context: [String: Any]) {
        DispatchQueue.main.async { self.receive(context) }
    }
    func session(_ session: WCSession, didReceive file: WCSessionFile) {
        guard let time = file.metadata?["dailyAt"] as? Double,
              let bytes = try? Data(contentsOf: file.fileURL),
              let readings = try? JSONDecoder().decode([ReadingDay].self, from: bytes) else { return }
        DispatchQueue.main.async {
            guard time >= self.defaults.double(forKey: "phoneDailyAt") else { return }
            self.days = readings
            self.defaults.set(bytes, forKey: "phoneDailyReadings")
            self.defaults.set(time, forKey: "phoneDailyAt")
        }
    }
    func session(_ session: WCSession, didFinish transfer: WCSessionUserInfoTransfer, error: Error?) {
        guard error == nil, let report = transfer.userInfo["report"] as? [String: Any],
              let id = report["id"] as? String else { return }
        DispatchQueue.main.async {
            self.sentIDs.insert(id)
            self.defaults.set(Array(self.sentIDs), forKey: "sentPrayerReports")
        }
    }
}
