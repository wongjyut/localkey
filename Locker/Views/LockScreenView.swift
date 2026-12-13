import SwiftUI

struct LockScreenView: View {
    @Environment(VaultStore.self) private var store

    @State private var password: String = ""
    @State private var confirmPassword: String = ""
    @State private var showPassword: Bool = false
    @State private var shakeTrigger: Int = 0
    @State private var isAttemptingBiometrics: Bool = false
    @FocusState private var focusedField: Field?

    enum Field {
        case password, confirm
    }

    private var canSubmit: Bool {
        !password.isEmpty && (store.isSetupComplete || !confirmPassword.isEmpty)
    }

    private var offersBiometrics: Bool {
        store.isSetupComplete && store.isBiometricsEnabled && store.canUseBiometrics
    }

    var body: some View {
        GeometryReader { bounds in
            ScrollView {
                VStack(alignment: .leading, spacing: 24) {
                    VStack(alignment: .leading, spacing: 10) {
                        Label("LocalKey", systemImage: "lock.shield.fill")
                            .font(.headline)
                            .foregroundStyle(LockerTokens.accent)
                            .padding(.bottom, 8)
                        Text(store.isSetupComplete ? "解锁密码库" : "创建密码库")
                            .font(.largeTitle.bold())
                        Text(store.isSetupComplete ? "输入主密码，查看保存在本机的记录。" : "记录仅在本机加密保存。请设置至少 4 位的主密码，并牢记它。")
                            .font(.subheadline)
                            .foregroundStyle(.secondary)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                    fields
                    actions
                }
                .frame(maxWidth: 440)
                .padding(24)
                .frame(maxWidth: .infinity, minHeight: bounds.size.height)
            }
            .scrollBounceBehavior(.basedOnSize)
            .scrollDismissesKeyboard(.interactively)
        }
        .background(LockerTokens.canvas.ignoresSafeArea())
        .sensoryFeedback(.error, trigger: shakeTrigger)
        .task {
            if offersBiometrics { triggerBiometrics() }
        }
    }

    private var fields: some View {
        VStack(spacing: 12) {
            HStack(spacing: 10) {
                Group {
                    if showPassword {
                        TextField(store.isSetupComplete ? "主密码" : "设置主密码", text: $password)
                    } else {
                        SecureField(store.isSetupComplete ? "主密码" : "设置主密码", text: $password)
                    }
                }
                .font(.system(.body, design: .monospaced))
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .focused($focusedField, equals: .password)
                .submitLabel(store.isSetupComplete ? .go : .next)
                .onSubmit {
                    if store.isSetupComplete {
                        handleUnlock()
                    } else {
                        focusedField = .confirm
                    }
                }

                Button {
                    showPassword.toggle()
                } label: {
                    Image(systemName: showPassword ? "eye.slash" : "eye")
                        .font(.subheadline)
                        .foregroundStyle(LockerTokens.textSecondary)
                        .frame(width: 44, height: 44)
                }
                .buttonStyle(.plain)
                .accessibilityLabel(showPassword ? "隐藏主密码" : "显示主密码")
            }
            .padding(.horizontal, 14)
            .frame(minHeight: 54)
            .background(LockerTokens.surface)
            .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: 12, style: .continuous)
                    .strokeBorder(focusedField == .password ? LockerTokens.accent : LockerTokens.hairline, lineWidth: 1)
            )

            if !store.isSetupComplete {
                SecureField("再次确认主密码", text: $confirmPassword)
                    .font(.system(.body, design: .monospaced))
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    .focused($focusedField, equals: .confirm)
                    .submitLabel(.done)
                    .onSubmit(handleSetup)
                    .padding(.horizontal, 14)
                    .frame(minHeight: 54)
                    .background(LockerTokens.surface)
                    .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                    .overlay(
                        RoundedRectangle(cornerRadius: 12, style: .continuous)
                            .strokeBorder(focusedField == .confirm ? LockerTokens.accent : LockerTokens.hairline, lineWidth: 1)
                    )
            }

            if let error = store.errorMessage {
                Text(error)
                    .font(.caption)
                    .foregroundStyle(LockerTokens.accent)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.horizontal, 2)
            }
        }

        .modifier(ShakeEffect(animatableData: CGFloat(shakeTrigger)))
    }

    private var actions: some View {
        VStack(spacing: 10) {
            Button {
                if store.isSetupComplete {
                    handleUnlock()
                } else {
                    handleSetup()
                }
            } label: {
                Text(store.isSetupComplete ? "解锁" : "创建密码库")
                    .font(.body.weight(.semibold))
                    .frame(maxWidth: .infinity)
            }
            .buttonStyle(RamsButtonStyle(role: .primaryCTA))
            .disabled(!canSubmit)
            .opacity(!canSubmit ? 0.45 : 1.0)

            if offersBiometrics {
                Button {
                    triggerBiometrics()
                } label: {
                    Label("使用\(store.biometricLabel)", systemImage: store.biometricLabel == "触控 ID" ? "touchid" : "faceid")
                        .font(.subheadline.weight(.medium))
                        .frame(maxWidth: .infinity)
                }
                .buttonStyle(RamsButtonStyle(role: .neutral))
                .disabled(isAttemptingBiometrics)
            }
        }
    }

    private func handleSetup() {
        guard password == confirmPassword else {
            store.errorMessage = "两次输入的主密码不一致"
            withAnimation(.default) { shakeTrigger += 1 }
            return
        }
        if !store.setupMasterPassword(password) {
            withAnimation(.default) { shakeTrigger += 1 }
        } else {
            password = ""
            confirmPassword = ""
        }
    }

    private func handleUnlock() {
        if !store.unlockWithPassword(password) {
            withAnimation(.default) { shakeTrigger += 1 }
        } else {
            password = ""
        }
    }

    private func triggerBiometrics() {
        guard !isAttemptingBiometrics else { return }
        isAttemptingBiometrics = true
        Task {
            _ = await store.unlockWithBiometrics()
            isAttemptingBiometrics = false
        }
    }
}

private struct ShakeEffect: GeometryEffect {
    var animatableData: CGFloat
    func effectValue(size: CGSize) -> ProjectionTransform {
        let offset = sin(animatableData * .pi * 4) * 6
        return ProjectionTransform(CGAffineTransform(translationX: offset, y: 0))
    }
}

#Preview {
    LockScreenView()
        .environment(VaultStore())
}
