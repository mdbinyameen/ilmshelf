import SwiftUI

struct PrayerView: View {
    @ObservedObject var session: Session
    @ObservedObject var data: WatchData
    @State var choosing = false // opened with Start, so ask for the prayer at once
    @AppStorage("kind") private var kind = "Fard"
    @State private var showPrayer = false
    @State private var showTarget = false
    @State private var selectedPrayer: String?
    @State private var showReset = false

    var body: some View {
        ScrollView {
            VStack(spacing: 8) {
                if session.calibrating {
                    Text(session.message).foregroundStyle(WatchStyle.accent)
                    Button("Stop calibration", systemImage: "stop.fill") { session.stop("Calibration stopped") }
                } else if session.active, let sequence = session.sequence {
                    counter(title: [session.prayer, session.kind].compactMap { $0 }.joined(separator: " · "),
                            count: sequence.rakats, progress: sequence.progress,
                            counts: [sequence.qiyam, sequence.bows, sequence.sujood, sequence.sitting],
                            now: sequence.now, next: sequence.cue)
                    Button("Stop session", systemImage: "stop.fill") { session.stop() }
                } else {
                    TimelineView(.periodic(from: .now, by: 30)) { clock in
                        overview(at: clock.date)
                    }
                    if let last = session.last ?? data.reports.first {
                        NavigationLink {
                            ReportDetail(report: last)
                        } label: {
                            Label("Last · \(last.title)", systemImage: "chevron.right")
                                .font(WatchStyle.sans(12, relativeTo: .caption))
                        }
                    }
                    Text(session.message).font(.caption2).foregroundStyle(WatchStyle.muted)
                    HStack {
                        Button("−") { session.count = max(0, session.count - 1) }.accessibilityLabel("Subtract rakat")
                        Text("\(session.count)").font(WatchStyle.serif(29)).monospacedDigit()
                        Button("+") { if session.count < Int.max { session.count += 1 } }.accessibilityLabel("Add rakat")
                    }.accessibilityLabel("Manual rakat counter")
                }
            }.padding(.horizontal, 5).padding(.bottom, 10)
        }
        .navigationTitle("Prayer")
        .background(WatchStyle.ground)
        .confirmationDialog("Choose prayer", isPresented: $showPrayer, titleVisibility: .visible) {
            ForEach(prayerChoices, id: \.self) { prayer in
                Button(prayer) { selectedPrayer = prayer; showTarget = true }
            }
            Button("Other prayer") { selectedPrayer = nil; showTarget = true }
        }
        .sheet(isPresented: $showTarget) {
            ScrollView {
                VStack {
                    Text("Rakat target").foregroundStyle(WatchStyle.accent)
                    ForEach(targets, id: \.self) { target in
                        Button(target == 0 ? "Open count" : "\(target) rakats") {
                            showTarget = false
                            session.begin(selectedPrayer, kind: kind, target: target, data: data)
                        }
                    }
                }.padding(.vertical, 8)
            }.background(WatchStyle.ground)
        }
        .alert("Reset manual count?", isPresented: $showReset) {
            Button("Cancel", role: .cancel) {}
            Button("Reset", role: .destructive) { session.count = 0 }
        }
        .onAppear {
            guard choosing else { return }
            choosing = false
            if !session.active, !session.calibrating {
                if session.calibrated { showPrayer = true } else { session.beginTraining() }
            }
        }
        .onDisappear { if session.active { session.stop("Paused · review", interrupted: true) } }
    }

    private var prayerChoices: [String] {
        guard let current = data.current(at: .now)?.name else { return WatchData.prayerNames }
        return [current] + WatchData.prayerNames.filter { $0 != current }
    }

    private var targets: [Int] {
        guard kind == "Fard", let selectedPrayer, let index = WatchData.prayerNames.firstIndex(of: selectedPrayer) else {
            return [1, 2, 3, 4, 0]
        }
        let target = WatchData.targets[index]
        return [target] + [1, 2, 3, 4, 0].filter { $0 != target }
    }

    private func overview(at now: Date) -> some View {
        let current = data.current(at: now)?.name
        let logged = data.logged(on: now)
        let names = WatchData.prayerNames
        return VStack(spacing: 6) {
            Text(current.map { "\($0) · now" } ?? "Prayers today")
                .font(WatchStyle.sans(14)).foregroundStyle(WatchStyle.accent)
            ZStack {
                EdgeRing(colors: names.indices.map { logged.contains(names[$0]) ? WatchStyle.rings[$0] : nil },
                         current: names.firstIndex { $0 == current })
                Text("\(names.filter(logged.contains).count)/5").font(WatchStyle.serif(20))
            }.frame(width: 112, height: 70)
                .accessibilityLabel("\(names.filter(logged.contains).count) of five prayers logged")
            HStack(spacing: 2) {
                ForEach(names.indices, id: \.self) { i in
                    let name = names[i]
                    VStack(spacing: 0) {
                        Text(name == "Maghrib" ? "Magh" : name).lineLimit(1).minimumScaleFactor(0.7)
                        Text(logged.contains(name) ? "✓" : name == current ? "•" : "–")
                    }.frame(maxWidth: .infinity)
                        .foregroundStyle(logged.contains(name) ? WatchStyle.rings[i] : WatchStyle.muted)
                        .accessibilityLabel("\(name), \(logged.contains(name) ? "logged" : "not logged")")
                }
            }.font(WatchStyle.sans(10, relativeTo: .caption2))
            Button(session.calibrated ? "Start prayer" : "Calibrate", systemImage: session.calibrated ? "play.fill" : "slider.horizontal.3") {
                if session.calibrated { showPrayer = true } else { session.beginTraining() }
            }.buttonStyle(WatchButton(main: true))
            HStack(spacing: 1) {
                NavigationLink {
                    PrayerSettings(kind: $kind, data: data, session: session)
                } label: {
                    tool("Settings", "slider.horizontal.3")
                }
                NavigationLink {
                    PrayerHistoryView(data: data)
                } label: {
                    tool("History", "clock.arrow.circlepath")
                }
                Button { showReset = true } label: { tool("Reset", "arrow.counterclockwise") }
            }.buttonStyle(.plain)
        }
    }

    private func tool(_ title: String, _ icon: String) -> some View {
        VStack(spacing: 4) {
            Image(systemName: icon).foregroundStyle(WatchStyle.accent)
            Text(title).font(WatchStyle.sans(10, relativeTo: .caption2))
        }.frame(maxWidth: .infinity, minHeight: 44)
    }

    private func counter(title: String, count: Int, progress: Int, counts: [Int], now: String, next: String) -> some View {
        let segments = session.target == 0 ? 6 : session.target
        let filled = session.target == 0 ? progress : count
        return ZStack {
            EdgeRing(colors: (0..<segments).map { $0 < filled ? WatchStyle.accent : nil }, radius: 34)
            VStack(spacing: 3) {
                Text(title).font(WatchStyle.sans(13)).foregroundStyle(WatchStyle.accent)
                Text(session.target == 0 ? "\(count)" : "\(count) / \(session.target)")
                    .font(WatchStyle.serif(33)).monospacedDigit()
                Text("Rakats").font(.caption2).foregroundStyle(WatchStyle.muted)
                PositionCounts(counts: counts, now: now)
                Text(now).font(WatchStyle.sans(13)).foregroundStyle(WatchStyle.accent)
                if next != now { Text("Next: \(next)").font(.caption2).foregroundStyle(WatchStyle.muted) }
            }.padding(.horizontal, 10)
        }.frame(height: 166)
    }
}

private struct PositionCounts: View {
    let counts: [Int]
    var now = ""
    private let labels = ["Qiyam", "Ruku", "Sujood", "Sitting"]
    private let icons = ["figure.stand", "figure.flexibility", "figure.cooldown", "figure.mind.and.body"]
    var body: some View {
        HStack(spacing: 2) {
            ForEach(labels.indices, id: \.self) { i in
                let label = labels[i]
                let active = now == label || (label == "Sujood" && now.contains("sujood")) ||
                    (label == "Sitting" && ["Jalsah", "Tashahhud"].contains(now))
                VStack(spacing: 1) {
                    Image(systemName: icons[i])
                    Text("\(counts[i])").monospacedDigit()
                    Text(label).lineLimit(1).minimumScaleFactor(0.7)
                }.font(WatchStyle.sans(9, relativeTo: .caption2))
                    .foregroundStyle(active ? WatchStyle.ink : WatchStyle.cream)
                    .frame(maxWidth: .infinity).padding(.vertical, 4)
                    .background(active ? WatchStyle.accent : WatchStyle.surface, in: RoundedRectangle(cornerRadius: 8))
                    .accessibilityLabel("\(label), \(counts[i]) detected")
            }
        }
    }
}

private struct PrayerSettings: View {
    @Binding var kind: String
    @ObservedObject var data: WatchData
    @ObservedObject var session: Session
    var body: some View {
        ScrollView {
            VStack(spacing: 8) {
                if session.calibrating {
                    Text(session.message).foregroundStyle(WatchStyle.accent)
                    Button("Stop calibration", systemImage: "stop.fill") { session.stop("Calibration stopped") }
                } else {
                    Picker("Prayer type", selection: $kind) {
                        ForEach(["Fard", "Sunnah", "Nafl", "Witr"], id: \.self) { Text($0) }
                    }.pickerStyle(.navigationLink)
                    Button(session.calibrated ? "Recalibrate" : "Calibrate", systemImage: "slider.horizontal.3") {
                        session.beginTraining()
                    }
                    Toggle("Prayer reminders", isOn: Binding(get: { data.remindersEnabled },
                                                            set: { data.setReminders($0) }))
                    if !data.reminderMessage.isEmpty {
                        Text(data.reminderMessage).font(.caption2)
                    }
                    if let next = data.windows.first(where: { $0.date > .now }) {
                        Text("\(next.name) · \(next.date.formatted(date: .omitted, time: .shortened))").font(.caption)
                    } else { Text("Send times from your iPhone.").font(.caption) }
                    Text("Start counting on the watch. Change position at each calibration tap.").font(.footnote)
                }
            }.padding(.horizontal, 6)
        }.navigationTitle("Settings").background(WatchStyle.ground)
            .onDisappear { if session.calibrating { session.stop("Calibration stopped") } }
    }
}

struct PrayerHistoryView: View {
    @ObservedObject var data: WatchData
    var body: some View {
        List {
            if data.historyError { Text("Couldn’t save or load some sessions.") }
            if data.reports.isEmpty { Text("No sessions yet").foregroundStyle(WatchStyle.muted) }
            ForEach(data.reports) { report in
                NavigationLink { ReportDetail(report: report) } label: {
                    VStack(alignment: .leading) {
                        Text(report.title)
                        Text("\(report.date.formatted(date: .abbreviated, time: .shortened)) · \(report.rakats) rakats")
                            .font(.caption2).foregroundStyle(WatchStyle.muted)
                    }
                }
            }
        }.navigationTitle("History").scrollContentBackground(.hidden).background(WatchStyle.ground)
    }
}

private struct ReportDetail: View {
    let report: WatchPrayerReport

    private func duration(_ time: Double) -> String {
        Duration.seconds(time).formatted(.units(allowed: [.minutes, .seconds],
                                               width: .abbreviated, fractionalPart: .show(length: 1)))
    }

    var body: some View {
        ScrollView {
            VStack(spacing: 8) {
                Text(report.date.formatted(date: .abbreviated, time: .shortened)).font(.caption2)
                Text("\(report.rakats) rakats").font(WatchStyle.serif(25))
                Text(duration(Double(report.seconds))).foregroundStyle(WatchStyle.muted)
                PositionCounts(counts: [report.qiyam, report.bows, report.sujood, report.sitting])
                if report.interrupted { Text("Interrupted").font(.caption2) }
                if report.uncertainRakats > 0 { Text("\(report.uncertainRakats) uncertain").font(.caption2) }
                Text("Time by position").foregroundStyle(WatchStyle.accent).accessibilityAddTraits(.isHeader)
                ForEach(WatchPrayerSequence.positions.indices, id: \.self) { i in
                    if report.positions.indices.contains(i) {
                        HStack(alignment: .firstTextBaseline) {
                            Text(WatchPrayerSequence.positions[i])
                            Spacer(minLength: 4)
                            Text(duration(report.positions[i])).monospacedDigit()
                        }.font(.caption2)
                    }
                }
            }.padding(.horizontal, 5).padding(.bottom, 10)
        }.navigationTitle(report.title).background(WatchStyle.ground)
    }
}
