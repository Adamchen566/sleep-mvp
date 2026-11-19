import Capacitor
import Foundation

@objc(SleepAudioPlugin)
public class SleepAudioPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "SleepAudioPlugin"
    public let jsName = "SleepAudio"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "configure", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "switchTo", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pause", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "resume", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setGain", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setPaused", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setTimer", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "preview", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "snapshot", returnType: CAPPluginReturnPromise),
    ]
    private let control = MixController()
    public override func load() { control.onChange = { [weak self] in self?.notifyListeners("state", data: $0) } }
    // Capacitor calls plugin methods off the main thread; the controller, like its Android twin, only runs on main.
    private func run(_ call: CAPPluginCall, _ action: @escaping (MixController) throws -> Void) {
        DispatchQueue.main.async { [control] in
            do { try action(control) } catch { call.reject(error.localizedDescription) }
        }
    }
    @objc func configure(_ call: CAPPluginCall) {
        run(call) { control in
            guard let list = call.getArray("catalog", JSObject.self) else { throw AudioError("缺少声音目录。") }
            for item in list {
                guard let id = item["id"] as? String, let url = item["url"] as? String, let title = item["title"] as? String else { continue }
                // Only packaged files, and an entry that does not match is skipped rather than failing the whole call (same rule as Android).
                if id.range(of: "^[a-z0-9-]+$", options: .regularExpression) == nil || url.range(of: "^/(audio|content-test/audio)/[a-z0-9-]+\\.(wav|mp3)$", options: .regularExpression) == nil { continue }
                control.catalog[id] = MixController.Sound(id: id, title: title, url: Bundle.main.bundleURL.appendingPathComponent("public" + url), loop: item["loop"] as? Bool ?? true)
            }
            call.resolve()
        }
    }
    @objc func switchTo(_ call: CAPPluginCall) {
        run(call) { control in
            guard let raw = call.getArray("layers", JSObject.self) else { throw AudioError("缺少声音组合。") }
            let layers: [MixController.Layer] = try raw.map { row in
                guard let id = row["contentId"] as? String, let gain = row["gain"] as? NSNumber else { throw AudioError("缺少声音组合。") }
                return MixController.Layer(contentId: id, gain: gain.doubleValue, loop: row["loop"] as? Bool ?? true, paused: row["paused"] as? Bool ?? false)
            }
            let trigger = call.getString("trigger") ?? "manual"
            guard trigger == "manual" || trigger == "auto" else { throw AudioError("播放来源无效。") }
            control.select(layers, trigger: trigger, success: { call.resolve($0) }, failure: { call.reject($0) })
        }
    }
    @objc func pause(_ call: CAPPluginCall) { run(call) { $0.pause(); call.resolve() } }
    @objc func resume(_ call: CAPPluginCall) { run(call) { $0.resume(); call.resolve() } }
    @objc func stop(_ call: CAPPluginCall) { run(call) { $0.stop(); call.resolve() } }
    @objc func setGain(_ call: CAPPluginCall) { run(call) { try $0.setGain(call.getString("contentId") ?? "", gain: call.getDouble("gain") ?? -1); call.resolve() } }
    @objc func setPaused(_ call: CAPPluginCall) { run(call) { $0.setPaused(call.getString("contentId") ?? "", paused: call.getBool("paused") ?? false); call.resolve() } }
    @objc func setTimer(_ call: CAPPluginCall) { run(call) { try $0.setTimer(minutes: call.getInt("minutes") ?? 30); call.resolve() } }
    @objc func preview(_ call: CAPPluginCall) { run(call) { try $0.preview(call.getString("assetId") ?? ""); call.resolve() } }
    @objc func snapshot(_ call: CAPPluginCall) { run(call) { call.resolve($0.snapshot()) } }
}
