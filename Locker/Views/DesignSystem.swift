import SwiftUI
import UIKit

// MARK: - Dieter Rams / Apple HIG 4-Tier Design Tokens
enum LockerTokens {
    // Tier 1: Canvas 背景底色 (Light: Apple 纯白画廊风 / Dark: Braun 暗黑工业风)
    static let canvas = Color(UIColor { traits in
        traits.userInterfaceStyle == .dark
            ? UIColor(red: 0.047, green: 0.051, blue: 0.059, alpha: 1.0) // #0C0D0F
            : UIColor(red: 0.957, green: 0.965, blue: 0.984, alpha: 1)
    })

    // Tier 2: Surface 卡片面色
    static let surface = Color(UIColor { traits in
        traits.userInterfaceStyle == .dark
            ? UIColor(red: 0.086, green: 0.090, blue: 0.102, alpha: 1.0) // #16171A
            : UIColor.white
    })

    static let surfaceElevated = Color(UIColor { traits in
        traits.userInterfaceStyle == .dark
            ? UIColor(red: 0.149, green: 0.153, blue: 0.180, alpha: 1)
            : UIColor(red: 0.941, green: 0.949, blue: 0.965, alpha: 1)
    })

    // Tier 3: Text & Hairline
    static let textPrimary = Color.primary
    static let textSecondary = Color(UIColor { traits in
        traits.userInterfaceStyle == .dark
            ? UIColor(red: 0.68, green: 0.70, blue: 0.74, alpha: 1)
            : UIColor(red: 0.40, green: 0.43, blue: 0.48, alpha: 1)
    })
    static let hairline = Color(UIColor { traits in
        traits.userInterfaceStyle == .dark
            ? UIColor.white.withAlphaComponent(0.10)
            : UIColor.black.withAlphaComponent(0.08)
    })

    static let brand = Color(.sRGB, red: 0x28 / 255.0, green: 0x59 / 255.0, blue: 0xDB / 255.0)
    static let accent = Color(UIColor { traits in
        traits.userInterfaceStyle == .dark
            ? UIColor(red: 0.56, green: 0.68, blue: 1, alpha: 1)
            : UIColor(brand)
    })

    static let pageInset: CGFloat = 20
}

// MARK: - 克制的物理按压按钮 (Dieter Rams Tactile CTA)
struct RamsButtonStyle: ButtonStyle {
    enum Role {
        case primaryCTA   // 使用全局唯一 Accent 色
        case neutral      // 纯粹黑白灰表面
    }

    var role: Role = .primaryCTA

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .padding(.horizontal, 16)
            .padding(.vertical, 13)
            .foregroundStyle(role == .primaryCTA ? Color.white : LockerTokens.textPrimary)
            .background(
                RoundedRectangle(cornerRadius: 12, style: .continuous)
                    .fill(role == .primaryCTA ? LockerTokens.brand : LockerTokens.surface)
            )
            .overlay(
                RoundedRectangle(cornerRadius: 12, style: .continuous)
                    .strokeBorder(
                        role == .primaryCTA ? Color.clear : LockerTokens.hairline,
                        lineWidth: 0.5
                    )
            )
            .opacity(configuration.isPressed ? 0.88 : 1.0)
            .scaleEffect(configuration.isPressed ? 0.985 : 1.0)
            .animation(.easeOut(duration: 0.14), value: configuration.isPressed)
            .onChange(of: configuration.isPressed) { _, pressed in
                if pressed {
                    UIImpactFeedbackGenerator(style: .light).impactOccurred()
                }
            }
    }
}
