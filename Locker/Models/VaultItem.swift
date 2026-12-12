import Foundation
import SwiftUI

enum VaultCategory: String, Codable, CaseIterable, Identifiable {
    case email = "邮箱"
    case account = "常用账号"
    case work = "工作"
    case finance = "金融"
    case other = "其他"

    var id: String { rawValue }

    var icon: String {
        switch self {
        case .email: return "envelope.fill"
        case .account: return "person.crop.circle.fill"
        case .work: return "briefcase.fill"
        case .finance: return "creditcard.fill"
        case .other: return "square.grid.2x2.fill"
        }
    }

    var tint: Color {
        switch self {
        case .email: return .blue
        case .account: return .indigo
        case .work: return .orange
        case .finance: return .emerald
        case .other: return .secondary
        }
    }
}

private extension Color {
    static let emerald = Color(red: 0.06, green: 0.72, blue: 0.50)
}

struct VaultItem: Identifiable, Codable, Equatable {
    var id: UUID = UUID()
    var title: String
    var category: VaultCategory
    var username: String
    var password: String
    var secondaryContact: String = ""
    var url: String = ""
    var notes: String = ""
    var isPinned: Bool = false
    var createdAt: Date = Date()
    var updatedAt: Date = Date()

    var initials: String {
        let trimmed = title.trimmingCharacters(in: .whitespacesAndNewlines)
        guard let first = trimmed.first else { return "?" }
        return String(first).uppercased()
    }
}
