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
        let name = item.title.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        let platform = name.split(whereSeparator: { $0.isWhitespace || $0 == "/" || $0 == "-" }).first
        switch platform {
        case "gmail", "google":
            Text("G")
                .font(.system(size: 29, weight: .heavy))
                .foregroundStyle(AngularGradient(
                    colors: [.blue, .blue, .green, .green, .yellow, .yellow, .red, .red, .blue],
                    center: .center, startAngle: .degrees(-35), endAngle: .degrees(325)
                ))
        case "icloud", "apple":
            Image(systemName: "cloud.fill")
                .font(.system(size: 23))
                .foregroundStyle(.blue.gradient)
        case "notion":
            Text("N")
                .font(.system(size: 21, weight: .black, design: .serif))
                .foregroundStyle(.black)
                .frame(width: 23, height: 25)
                .overlay(RoundedRectangle(cornerRadius: 3).stroke(.black, lineWidth: 2))
                .rotationEffect(.degrees(-5))
        case "支付宝", "alipay":
            Color.blue.overlay {
                Text("支").font(.system(size: 26, weight: .semibold)).foregroundStyle(.white)
            }
        case "netflix":
            Color.black.overlay {
                Text("N")
                    .font(.system(size: 30, weight: .black))
                    .scaleEffect(x: 0.76, y: 1)
                    .foregroundStyle(.red)
            }
        case "figma":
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
        default:
            LockerTokens.surfaceElevated.overlay {
                Text(item.initials)
                    .font(.headline)
                    .foregroundStyle(item.category == .other ? LockerTokens.textSecondary : item.category.tint)
                    .lineLimit(1)
                    .minimumScaleFactor(0.5)
            }
        }
    }
}
