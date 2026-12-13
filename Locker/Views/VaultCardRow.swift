import SwiftUI

struct VaultCardRow: View {
    let item: VaultItem
    let onTap: () -> Void

    @Environment(VaultStore.self) private var store
    @Environment(ClipboardService.self) private var clipboard
    @Environment(\.dynamicTypeSize) private var typeSize

    private var userTag: String { "\(item.id.uuidString)-user" }
    private var passTag: String { "\(item.id.uuidString)-pass" }

    private var isUserCopied: Bool { clipboard.activeTag == userTag }
    private var isPassCopied: Bool { clipboard.activeTag == passTag }

    var body: some View {
        let stacked = typeSize >= .xxLarge
        let layout = stacked ? AnyLayout(VStackLayout(alignment: .leading, spacing: 4)) : AnyLayout(HStackLayout(spacing: 8))
        layout {
            Button(action: onTap) {
                HStack(spacing: 12) {
                    PlatformMark(item: item)
                    VStack(alignment: .leading, spacing: 4) {
                        Text(item.title)
                            .font(.body.weight(.semibold))
                            .lineLimit(stacked ? 2 : 1)
                        Text(item.username.isEmpty ? item.category.rawValue : item.username)
                            .font(.footnote)
                            .foregroundStyle(LockerTokens.textSecondary)
                            .lineLimit(stacked ? 2 : 1)
                            .truncationMode(.middle)
                    }
                }
                .frame(maxWidth: .infinity, minHeight: 48, alignment: .leading)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityHint("查看或编辑记录")

            if !item.username.isEmpty || !item.password.isEmpty {
                HStack(spacing: stacked ? 12 : 0) {
                    if !item.username.isEmpty {
                        CopyAction(label: "账号", isCopied: isUserCopied) {
                            clipboard.copy(item.username, tag: userTag, clearAfter: 0)
                        }
                    }

                    if !item.username.isEmpty && !item.password.isEmpty {
                        Rectangle()
                            .fill(LockerTokens.hairline)
                            .frame(width: 1, height: stacked ? 22 : 14)
                    }

                    if !item.password.isEmpty {
                        CopyAction(label: "密码", isCopied: isPassCopied,
                                   remainingSeconds: isPassCopied ? clipboard.remainingSeconds : 0,
                                   primary: true) {
                            clipboard.copy(item.password, tag: passTag, clearAfter: store.clipboardClearOption.rawValue)
                        }
                    }
                }
                .fixedSize(horizontal: !stacked, vertical: true)
                .padding(.leading, stacked ? 53 : 0)
            }
        }
        .padding(.vertical, 10)
    }
}

private struct CopyAction: View {
    let label: String
    let isCopied: Bool
    var remainingSeconds = 0
    var primary = false
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Text(label)
                .font(.subheadline.weight(primary ? .semibold : .medium))
                .opacity(isCopied ? 0 : 1)
                .padding(.horizontal, 6)
                .frame(minWidth: 48, minHeight: 44)
                .overlay {
                    if isCopied {
                        HStack(spacing: 1) {
                            Image(systemName: "checkmark")
                            Text(remainingSeconds > 0 ? "\(remainingSeconds)s" : "已复制")
                                .monospacedDigit()
                        }
                        .font(.caption.weight(.semibold))
                        .lineLimit(1)
                        .minimumScaleFactor(0.7)
                    }
                }
                .foregroundStyle(primary || isCopied ? LockerTokens.accent : LockerTokens.textSecondary)
                .background(isCopied ? LockerTokens.accent.opacity(0.09) : .clear, in: RoundedRectangle(cornerRadius: 11))
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel("复制\(label)")
        .accessibilityValue(isCopied ? (remainingSeconds > 0 ? "已复制，\(remainingSeconds) 秒后清空" : "已复制") : "")
    }
}

private struct PlatformMark: View {
    let item: VaultItem

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 11, style: .continuous)
        mark
            .frame(width: 41, height: 41)
            .background(.white)
            .clipShape(shape)
            .overlay(shape.strokeBorder(.black.opacity(0.08), lineWidth: 0.5))
            .shadow(color: .black.opacity(0.07), radius: 2, y: 1)
            .accessibilityHidden(true)
    }

    @ViewBuilder
    private var mark: some View {
        switch item.resolvedBadge {
        case .google:
            Text("G")
                .font(.system(size: 29, weight: .heavy))
                .foregroundStyle(AngularGradient(
                    colors: [.blue, .blue, .green, .green, .yellow, .yellow, .red, .red, .blue],
                    center: .center, startAngle: .degrees(-35), endAngle: .degrees(325)
                ))
        case .apple:
            Image(systemName: "cloud.fill")
                .font(.system(size: 23))
                .foregroundStyle(.blue.gradient)
        case .notion:
            Text("N")
                .font(.system(size: 21, weight: .black, design: .serif))
                .foregroundStyle(.black)
                .frame(width: 23, height: 25)
                .overlay(RoundedRectangle(cornerRadius: 3).stroke(.black, lineWidth: 2))
                .rotationEffect(.degrees(-5))
        case .alipay:
            solidBadge("支", bg: Color(red: 0.09, green: 0.47, blue: 1.0), size: 24)
        case .wechat:
            solidBadge("微", bg: Color(red: 0.03, green: 0.76, blue: 0.38), size: 22)
        case .github:
            solidBadge("GH", bg: Color(red: 0.11, green: 0.12, blue: 0.14), size: 17, weight: .heavy)
        case .netflix:
            Color.black.overlay {
                Text("N")
                    .font(.system(size: 30, weight: .black))
                    .scaleEffect(x: 0.76, y: 1)
                    .foregroundStyle(.red)
            }
        case .figma:
            Color(white: 0.12).overlay {
                Grid(horizontalSpacing: 0, verticalSpacing: 0) {
                    GridRow {
                        UnevenRoundedRectangle(topLeadingRadius: 5, bottomLeadingRadius: 5).fill(.orange)
                        UnevenRoundedRectangle(bottomTrailingRadius: 5, topTrailingRadius: 5).fill(.pink)
                    }
                    GridRow {
                        UnevenRoundedRectangle(topLeadingRadius: 5, bottomLeadingRadius: 5).fill(.purple)
                        Circle().fill(.cyan)
                    }
                    GridRow {
                        UnevenRoundedRectangle(topLeadingRadius: 5, bottomLeadingRadius: 5, bottomTrailingRadius: 5).fill(.mint)
                        Color.clear
                    }
                }
                .frame(width: 18, height: 27)
            }
        case .outlook:
            solidBadge("O", bg: Color(red: 0.00, green: 0.47, blue: 0.83), size: 22, weight: .bold)
        case .qqmail:
            solidBadge("QQ", bg: Color(red: 0.12, green: 0.44, blue: 1.0), size: 16, weight: .heavy)
        case .foxmail:
            solidBadge("F", bg: Color(red: 1.0, green: 0.48, blue: 0.10), size: 22, weight: .heavy)
        case .netease:
            solidBadge("易", bg: Color(red: 0.85, green: 0.15, blue: 0.11), size: 22, weight: .bold)
        case .proton:
            solidBadge("P", bg: Color(red: 0.43, green: 0.29, blue: 1.0), size: 22, weight: .heavy)
        case .yahoo:
            solidBadge("Y!", bg: Color(red: 0.38, green: 0.00, blue: 0.82), size: 19, weight: .heavy)
        case .sina:
            solidBadge("浪", bg: Color(red: 0.90, green: 0.09, blue: 0.18), size: 22, weight: .bold)
        case .aliyun:
            solidBadge("云", bg: Color(red: 1.0, green: 0.42, blue: 0.0), size: 22, weight: .bold)
        case .mail139:
            solidBadge("139", bg: Color(red: 0.0, green: 0.52, blue: 0.82), size: 14, weight: .bold)
        case .mail189:
            solidBadge("189", bg: Color(red: 0.0, green: 0.40, blue: 0.70), size: 14, weight: .bold)
        case .sohu:
            solidBadge("狐", bg: Color(red: 1.0, green: 0.80, blue: 0.0), fg: Color(white: 0.10), size: 22, weight: .bold)
        case .feishu:
            solidBadge("飞", bg: Color(red: 0.0, green: 0.84, blue: 0.73), fg: Color(red: 0.04, green: 0.14, blue: 0.19), size: 22, weight: .bold)
        case .dingtalk:
            solidBadge("钉", bg: Color(red: 0.0, green: 0.50, blue: 1.0), size: 22, weight: .bold)
        case .fastmail:
            solidBadge("FM", bg: Color(red: 0.17, green: 0.35, blue: 0.76), size: 16, weight: .heavy)
        case .zoho:
            solidBadge("Z", bg: Color(red: 0.89, green: 0.15, blue: 0.15), size: 22, weight: .heavy)
        case .openai:
            solidBadge("AI", bg: Color(red: 0.06, green: 0.64, blue: 0.50), size: 17, weight: .bold)
        case .claude:
            solidBadge("C", bg: Color(red: 0.85, green: 0.47, blue: 0.34), size: 22, weight: .heavy)
        case .x:
            solidBadge("𝕏", bg: Color(red: 0.06, green: 0.08, blue: 0.10), size: 22, weight: .bold)
        case .bilibili:
            solidBadge("B", bg: Color(red: 0.98, green: 0.45, blue: 0.60), size: 22, weight: .heavy)
        case .xiaohongshu:
            solidBadge("红", bg: Color(red: 1.0, green: 0.14, blue: 0.26), size: 21, weight: .bold)
        case .fallback:
            LockerTokens.surfaceElevated.overlay {
                Text(item.initials)
                    .font(.headline)
                    .foregroundStyle(item.category == .other ? LockerTokens.textSecondary : item.category.tint)
                    .lineLimit(1)
                    .minimumScaleFactor(0.5)
            }
        }
    }

    private func solidBadge(
        _ text: String,
        bg: Color,
        fg: Color = .white,
        size: CGFloat,
        weight: Font.Weight = .semibold
    ) -> some View {
        bg.overlay {
            Text(text)
                .font(.system(size: size, weight: weight))
                .foregroundStyle(fg)
        }
    }
}
