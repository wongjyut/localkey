import Foundation
import SwiftUI

struct PasswordStrength {
    let score: Double // 0.0 ... 1.0
    let label: String
    let color: Color
}

enum PasswordGenerator {
    static let lowercase = Array("abcdefghijklmnopqrstuvwxyz")
    static let uppercase = Array("ABCDEFGHIJKLMNOPQRSTUVWXYZ")
    static let digits = Array("0123456789")
    static let symbols = Array("!@#$%^&*()-_=+[]{};:,.?")

    static func generate(
        length: Int = 16,
        includeUppercase: Bool = true,
        includeDigits: Bool = true,
        includeSymbols: Bool = true
    ) -> String {
        var pool = lowercase
        var required: [Character] = [randomChar(from: lowercase)]

        if includeUppercase {
            pool += uppercase
            required.append(randomChar(from: uppercase))
        }
        if includeDigits {
            pool += digits
            required.append(randomChar(from: digits))
        }
        if includeSymbols {
            pool += symbols
            required.append(randomChar(from: symbols))
        }

        let targetLength = max(length, required.count)
        var result = required
        while result.count < targetLength {
            result.append(randomChar(from: pool))
        }

        return String(result.shuffled())
    }

    static func evaluate(_ password: String) -> PasswordStrength {
        guard !password.isEmpty else {
            return PasswordStrength(score: 0, label: "未输入", color: .secondary)
        }

        var poolSize = 0
        if password.contains(where: \.isLowercase) { poolSize += 26 }
        if password.contains(where: \.isUppercase) { poolSize += 26 }
        if password.contains(where: \.isNumber) { poolSize += 10 }
        if password.contains(where: { !$0.isLetter && !$0.isNumber }) { poolSize += 24 }

        let entropy = Double(password.count) * log2(Double(max(poolSize, 1)))
        let normalized = min(max(entropy / 90.0, 0.08), 1.0)

        switch entropy {
        case ..<36:
            return PasswordStrength(score: normalized, label: "偏弱", color: .red)
        case 36..<56:
            return PasswordStrength(score: normalized, label: "一般", color: .orange)
        case 56..<76:
            return PasswordStrength(score: normalized, label: "较强", color: .blue)
        default:
            return PasswordStrength(score: normalized, label: "极强", color: Color(red: 0.06, green: 0.72, blue: 0.50))
        }
    }

    private static func randomChar(from array: [Character]) -> Character {
        var byte: UInt32 = 0
        _ = SecRandomCopyBytes(kSecRandomDefault, MemoryLayout<UInt32>.size, &byte)
        return array[Int(byte) % array.count]
    }
}
