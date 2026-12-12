import Foundation
import UIKit
import Observation

@MainActor
@Observable
final class ClipboardService {
    var activeTag: String?
    var remainingSeconds: Int = 0
    var totalSeconds: Int = 30

    private var timer: Timer?
    private var expectedChangeCount: Int?

    func copy(_ text: String, tag: String, clearAfter seconds: Int) {
        UIPasteboard.general.string = text
        expectedChangeCount = UIPasteboard.general.changeCount

        let generator = UIImpactFeedbackGenerator(style: .light)
        generator.impactOccurred()

        timer?.invalidate()
        activeTag = tag

        guard seconds > 0 else {
            remainingSeconds = 0
            totalSeconds = 0
            DispatchQueue.main.asyncAfter(deadline: .now() + 1.8) { [weak self] in
                if self?.activeTag == tag {
                    self?.activeTag = nil
                }
            }
            return
        }

        totalSeconds = seconds
        remainingSeconds = seconds

        timer = Timer.scheduledTimer(withTimeInterval: 1.0, repeats: true) { [weak self] t in
            Task { @MainActor in
                guard let self else {
                    t.invalidate()
                    return
                }
                if self.remainingSeconds > 1 {
                    self.remainingSeconds -= 1
                } else {
                    t.invalidate()
                    self.clearIfUnchanged()
                    self.activeTag = nil
                    self.remainingSeconds = 0
                }
            }
        }
    }

    func clearIfUnchanged() {
        if let expected = expectedChangeCount, UIPasteboard.general.changeCount == expected {
            UIPasteboard.general.string = ""
        }
    }
}
