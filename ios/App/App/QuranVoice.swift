import AVFoundation
import Capacitor
import Speech

/// Follows a recitation with Apple's speech recognition. The web page finds the ayah in what was heard.
@objc(QuranVoice)
class QuranVoice: CAPPlugin, CAPBridgedPlugin {
    let identifier = "QuranVoice"
    let jsName = "QuranVoice"
    let pluginMethods = ["support", "listen", "stopListening", "expect"].compactMap { CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise) }

    private let recognizer = SFSpeechRecognizer(locale: Locale(identifier: "ar-SA"))
    private let engine = AVAudioEngine()
    private var request: SFSpeechAudioBufferRecognitionRequest?
    private var task: SFSpeechRecognitionTask?
    private var wanted = false, failures = 0, turn = 0
    private var expected: [String] = []

    @objc func support(_ call: CAPPluginCall) {
        call.resolve(["listen": recognizer != nil, "speak": true])
    }

    /// The words that are likely next.
    @objc func expect(_ call: CAPPluginCall) {
        let words = call.getArray("words", String.self) ?? []
        DispatchQueue.main.async { self.expected = words; call.resolve() }
    }

    @objc func listen(_ call: CAPPluginCall) {
        SFSpeechRecognizer.requestAuthorization { speech in
            guard speech == .authorized else { call.reject("Allow speech recognition for IlmShelf in Settings to follow a recitation."); return }
            AVAudioSession.sharedInstance().requestRecordPermission { microphone in
                DispatchQueue.main.async {
                    guard microphone else { call.reject("Allow the microphone to listen to recitation."); return }
                    self.begin(call)
                }
            }
        }
    }

    private func begin(_ call: CAPPluginCall) {
        guard let recognizer, recognizer.isAvailable else {
            call.reject("Arabic speech recognition is not available now. Connect to the internet and try again.")
            return
        }
        end()
        do {
            let session = AVAudioSession.sharedInstance()
            // The translation plays while the reciter goes on, through earbuds when they are connected.
            try session.setCategory(.playAndRecord, mode: .default, options: [.allowBluetoothA2DP, .defaultToSpeaker])
            try session.setActive(true)
            let input = engine.inputNode, format = input.outputFormat(forBus: 0)
            guard format.sampleRate > 0, format.channelCount > 0 else { throw NSError(domain: "IlmShelf", code: 1) }
            input.installTap(onBus: 0, bufferSize: 1024, format: format) { [weak self] sound, _ in self?.request?.append(sound) }
            engine.prepare()
            try engine.start()
        } catch {
            end()
            call.reject("The microphone could not be opened.")
            return
        }
        wanted = true
        failures = 0
        next()
        call.resolve(["mic": "phone"])
    }

    /// Apple ends a request after about a minute, or when the reciter pauses. The next one starts at once.
    private func next() {
        guard wanted, let recognizer else { return }
        turn += 1
        let mine = turn
        let request = SFSpeechAudioBufferRecognitionRequest()
        request.shouldReportPartialResults = true
        request.contextualStrings = expected
        self.request = request
        task = recognizer.recognitionTask(with: request) { [weak self] result, error in
            DispatchQueue.main.async {
                guard let self, self.wanted, mine == self.turn else { return }
                if let result {
                    self.failures = 0
                    let texts = [result.bestTranscription] + result.transcriptions.filter { $0 != result.bestTranscription }
                    self.notifyListeners("heard", data: ["texts": texts.prefix(5).map(\.formattedString), "finished": result.isFinal])
                }
                guard error != nil || result?.isFinal == true else { return }
                if error != nil { self.failures += 1 }
                guard self.failures < 6 else {
                    self.end()
                    self.notifyListeners("listening", data: ["active": false, "message": "Speech recognition stopped answering. Check the internet connection and try again."])
                    return
                }
                DispatchQueue.main.asyncAfter(deadline: .now() + (error == nil ? 0 : 0.4)) {
                    if mine == self.turn { self.next() }
                }
            }
        }
    }

    private func end() {
        wanted = false
        turn += 1
        task?.cancel()
        task = nil
        request?.endAudio()
        request = nil
        if engine.isRunning { engine.stop() }
        engine.inputNode.removeTap(onBus: 0)
        try? AVAudioSession.sharedInstance().setCategory(.playback)
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }

    @objc func stopListening(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if self.wanted { self.end() }
            call.resolve()
        }
    }
}
