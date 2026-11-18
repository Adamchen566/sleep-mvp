import Foundation

final class SleepTimer {
    private let now: () -> Int64
    private(set) var durationMs: Int64 = 1_800_000
    private(set) var deadlineMs: Int64 = 0
    init(now: @escaping () -> Int64) { self.now = now }
    /// The length the listener last chose; every new night starts with it.
    var chosenMs: Int64 = 1_800_000
    func start(_ duration: Int64? = nil) { durationMs = duration ?? chosenMs; deadlineMs = now() + durationMs }
    func clear() { deadlineMs = 0 }
    func remaining() -> Int64 { deadlineMs == 0 ? 0 : max(deadlineMs - now(), 0) }
    func gain() -> Double { deadlineMs == 0 ? 1 : min(max(Double(remaining()) / 10_000, 0), 1) }
}
