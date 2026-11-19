import AVFoundation
import MediaPlayer
import UIKit

struct AudioError: LocalizedError {
    let errorDescription: String?
    init(_ message: String) { errorDescription = message }
}

// Same behaviour as the Android MixController: keep the two in step when changing playback rules.
final class MixController: NSObject, AVAudioPlayerDelegate {
    struct Sound { let id: String; let title: String; let url: URL; let loop: Bool }
    struct Layer { let contentId: String; var gain: Double; let loop: Bool; var paused = false }
    var onChange: (([String: Any]) -> Void)?
    var catalog: [String: Sound] = [:]
    // CLOCK_MONOTONIC keeps counting while the phone sleeps, so a deadline holds behind the lock screen.
    private let timer = SleepTimer { Int64(clock_gettime_nsec_np(CLOCK_MONOTONIC) / 1_000_000) }
    private let loadQueue = DispatchQueue(label: "com.sleepmvp.app.audio-load", qos: .userInitiated)
    private let headroom = pow(10.0, -1.0 / 20.0) / 3
    private var players: [String: AVAudioPlayer] = [:]
    private var layers: [Layer] = []
    private var revision = 0
    private var status = "idle"
    private var lastError: String?
    private var resetOnResume = true
    private var previewPlayer: AVAudioPlayer?
    private var previewing = false
    private var resumeAfterInterruption = false
    private var cancelPending: (() -> Void)?
    private var nowPlayingKey = ""

    override init() {
        super.init()
        let session = AVAudioSession.sharedInstance(), center = NotificationCenter.default
        center.addObserver(self, selector: #selector(interrupted), name: AVAudioSession.interruptionNotification, object: session)
        center.addObserver(self, selector: #selector(routeChanged), name: AVAudioSession.routeChangeNotification, object: session)
        center.addObserver(self, selector: #selector(mediaServicesReset), name: AVAudioSession.mediaServicesWereResetNotification, object: session)
        center.addObserver(self, selector: #selector(becameActive), name: UIApplication.didBecomeActiveNotification, object: nil)
        let commands = MPRemoteCommandCenter.shared()
        commands.playCommand.addTarget { [weak self] _ in self?.resume(); return .success }
        commands.pauseCommand.addTarget { [weak self] _ in self?.pause(); return .success }
        commands.stopCommand.addTarget { [weak self] _ in self?.stop(); return .success }
        commands.togglePlayPauseCommand.addTarget { [weak self] _ in
            guard let self = self else { return .commandFailed }
            if self.status == "playing" { self.pause() } else { self.resume() }
            return .success
        }
        let ticker = Timer(timeInterval: 0.2, repeats: true) { [weak self] _ in self?.tick() }
        RunLoop.main.add(ticker, forMode: .common)
    }

    private func tick() {
        if timer.deadlineMs != 0 && timer.remaining() == 0 && status != "ended" {
            stop(clearDeadline: false)
        } else if status == "playing" { applyVolumes() }
        emit()
    }
    // A suspended WebView queues every event it is sent, so state only flows while the page can use it; becameActive catches it up.
    private func emit() {
        updateNowPlaying()
        if UIApplication.shared.applicationState != .background { onChange?(snapshot()) }
    }
    private func updateNowPlaying() {
        let title = layers.first.flatMap { catalog[$0.contentId]?.title } ?? ""
        let visible = !title.isEmpty && status != "ended" && status != "idle"
        let key = visible ? title + "|" + status : ""
        if key == nowPlayingKey { return }
        nowPlayingKey = key
        MPNowPlayingInfoCenter.default().nowPlayingInfo = visible ? [MPMediaItemPropertyTitle: title, MPMediaItemPropertyArtist: "眠屿", MPNowPlayingInfoPropertyPlaybackRate: status == "playing" ? 1.0 : 0.0] : nil
    }
    func snapshot() -> [String: Any] {
        [
            "status": status, "revision": revision,
            "remainingMs": timer.remaining(), "durationMs": timer.durationMs,
            "previewing": previewing, "error": lastError.map { $0 as Any } ?? NSNull(),
            "layers": layers.map { ["contentId": $0.contentId, "gain": $0.gain, "loop": $0.loop] as [String: Any] },
        ]
    }
    private func activateSession() -> Bool {
        do {
            let session = AVAudioSession.sharedInstance()
            try session.setCategory(.playback, mode: .default)
            try session.setActive(true)
            return true
        } catch { return false }
    }
    private func deactivateSession() { try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation) }
    private func makePlayer(_ sound: Sound, loop: Bool) throws -> AVAudioPlayer {
        let player = try AVAudioPlayer(contentsOf: sound.url)
        player.numberOfLoops = loop ? -1 : 0
        player.volume = 0
        return player
    }

    func select(_ next: [Layer], trigger: String, success: @escaping ([String: Any]) -> Void, failure: @escaping (String) -> Void) {
        if next.count > 12 || Set(next.map { $0.contentId }).count != next.count || next.contains(where: { !$0.gain.isFinite || $0.gain < 0 || $0.gain > 1 || catalog[$0.contentId] == nil }) {
            failure("最多12种声音，请检查声音和音量。"); return
        }
        cancelPending?(); cancelPending = nil
        cancelPreview(); revision += 1
        let id = revision
        if next.isEmpty { stop(); layers = []; success(snapshot()); return }
        let wasPlaying = status == "playing", oldStatus = status
        var completed = false
        status = "loading"; lastError = nil; emit()
        func fail(_ message: String) {
            if completed { return }
            completed = true
            if id == revision { status = wasPlaying ? "playing" : oldStatus == "idle" ? "idle" : "paused"; lastError = message; applyVolumes(); emit() }
            cancelPending = nil; failure(message)
        }
        func commit(_ loaded: [String: AVAudioPlayer]) {
            if completed || id != revision { return }
            completed = true; cancelPending = nil
            players.values.forEach { $0.stop() }
            layers = next; players = loaded
            players.values.forEach { $0.delegate = self }
            if wasPlaying {
                if trigger == "manual" { timer.start() }
                resetOnResume = false
                if activateSession() { status = "playing"; applyVolumes(); _ = playActive() }
                else { status = "paused"; lastError = "其他应用正在使用声音，稍后点播放。" }
            } else { resetOnResume = trigger == "manual" || resetOnResume; status = "paused" }
            emit(); success(snapshot())
        }
        cancelPending = { [self] in
            if !completed { completed = true; status = wasPlaying ? "playing" : oldStatus; applyVolumes(); success(snapshot()) }
        }
        let sounds = next.map { (layer: $0, sound: catalog[$0.contentId]!) }
        loadQueue.async { [self] in
            do {
                var loaded: [String: AVAudioPlayer] = [:]
                for item in sounds { loaded[item.layer.contentId] = try makePlayer(item.sound, loop: item.layer.loop) }
                let ready = loaded
                DispatchQueue.main.async { commit(ready) }
            } catch { DispatchQueue.main.async { fail("声音加载失败，原播放已保留。") } }
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 15) { [self] in
            if !completed && id == revision { fail("声音加载超时，原播放已保留。") }
        }
    }
    private func applyVolumes() {
        let fade = timer.gain()
        // Spoken files arrive at podcast loudness and skip the loop headroom; see SPOKEN_GAIN in packages/playback.
        for layer in layers { players[layer.contentId]?.volume = Float(min(max(layer.gain * (layer.loop ? headroom * 3 / Double(max(3, layers.count)) : 0.8) * fade, 0), 1)) }
    }
    func resume() {
        cancelPreview(); resumeAfterInterruption = false
        if layers.isEmpty { lastError = "先选择一种声音。"; emit(); return }
        if resetOnResume || timer.remaining() == 0 || status == "ended" {
            timer.start(); resetOnResume = false
            if status == "ended" { players.values.forEach { $0.currentTime = 0 } }
        }
        if !activateSession() { lastError = "其他应用正在使用声音，稍后点播放。"; status = "paused"; emit(); return }
        status = "playing"; lastError = nil; applyVolumes()
        if !playActive() { lastError = "声音播放中断，请重试。"; pause(); return }
        emit()
    }
    func pause(manual: Bool = true) {
        cancelPending?(); cancelPending = nil; revision += 1
        cancelPreview(); if manual { resumeAfterInterruption = false }
        players.values.forEach { $0.pause() }
        status = timer.deadlineMs != 0 && timer.remaining() == 0 ? "ended" : "paused"; emit()
    }
    func stop(clearDeadline: Bool = true) {
        cancelPending?(); cancelPending = nil; revision += 1
        cancelPreview(); resumeAfterInterruption = false
        players.values.forEach { $0.pause(); $0.currentTime = 0; $0.volume = 0 }
        if clearDeadline { timer.clear() }
        resetOnResume = true; status = "ended"; deactivateSession(); emit()
    }
    func setGain(_ id: String, gain: Double) throws {
        guard gain.isFinite, gain >= 0, gain <= 1 else { throw AudioError("音量无效。") }
        if let index = layers.firstIndex(where: { $0.contentId == id }) { layers[index].gain = gain }
        applyVolumes(); emit()
    }
    // A paused layer keeps its player and position; only the others play. False when one of them would not start.
    private func playActive() -> Bool {
        var started = true
        for layer in layers { guard let player = players[layer.contentId] else { continue }; if layer.paused { player.pause() } else if !player.play() { started = false } }
        return started
    }
    func setPaused(_ id: String, paused: Bool) {
        guard let index = layers.firstIndex(where: { $0.contentId == id }), layers[index].paused != paused else { return }
        layers[index].paused = paused
        if status == "playing", let player = players[id] { if paused { player.pause() } else { player.play() } }
        emit()
    }
    func setTimer(minutes: Int) throws {
        guard (5...240).contains(minutes) else { throw AudioError("定时只能在5到240分钟之间。") }
        timer.chosenMs = Int64(minutes) * 60_000; timer.start(); resetOnResume = false; applyVolumes(); emit()
    }
    private func cancelPreview() { previewPlayer?.stop(); previewPlayer = nil; previewing = false }
    func preview(_ id: String) throws {
        guard let sound = catalog[id] else { throw AudioError("样音不可用。") }
        let restore = status == "playing"
        pause(); previewing = true
        guard activateSession(), let player = try? makePlayer(sound, loop: false) else { previewing = false; lastError = "暂时无法试听，请稍后重试。"; emit(); return }
        previewPlayer = player
        player.volume = Float(headroom * 0.7); player.play(); emit()
        let delayMs = timer.deadlineMs == 0 ? 5000 : min(5000, timer.remaining())
        DispatchQueue.main.asyncAfter(deadline: .now() + .milliseconds(Int(delayMs))) { [weak self, weak player] in
            guard let self = self, let player = player, self.previewPlayer === player else { return }
            self.cancelPreview()
            if restore && self.timer.remaining() > 0 { self.resume() } else { self.deactivateSession(); self.emit() }
        }
    }

    func audioPlayerDecodeErrorDidOccur(_ player: AVAudioPlayer, error: Error?) {
        DispatchQueue.main.async { [self] in
            if players.values.contains(where: { $0 === player }) { lastError = "声音播放中断，请重试。"; pause() }
        }
    }
    @objc private func interrupted(_ note: Notification) {
        guard let raw = note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt, let type = AVAudioSession.InterruptionType(rawValue: raw) else { return }
        let options = AVAudioSession.InterruptionOptions(rawValue: note.userInfo?[AVAudioSessionInterruptionOptionKey] as? UInt ?? 0)
        DispatchQueue.main.async { [self] in
            switch type {
            case .began:
                if status == "playing" || previewing { pause(manual: false); resumeAfterInterruption = true }
            case .ended:
                let shouldResume = resumeAfterInterruption && options.contains(.shouldResume) && timer.remaining() > 0
                resumeAfterInterruption = false
                if shouldResume { resume() }
            @unknown default: break
            }
        }
    }
    // Unplugging headphones must not move a sleep sound onto the speaker.
    @objc private func routeChanged(_ note: Notification) {
        guard let raw = note.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt, AVAudioSession.RouteChangeReason(rawValue: raw) == .oldDeviceUnavailable else { return }
        DispatchQueue.main.async { [self] in if status == "playing" || previewing { pause() } }
    }
    // Every AVAudioPlayer is dead after a media services reset, so the current mix is rebuilt and left paused.
    @objc private func mediaServicesReset() {
        DispatchQueue.main.async { [self] in
            cancelPreview(); players = [:]
            for layer in layers {
                guard let sound = catalog[layer.contentId], let player = try? makePlayer(sound, loop: layer.loop) else { continue }
                player.delegate = self; players[layer.contentId] = player
            }
            if !layers.isEmpty { status = "paused"; lastError = "声音服务已重置，请点播放继续。" }
            emit()
        }
    }
    @objc private func becameActive() { emit() }
}
