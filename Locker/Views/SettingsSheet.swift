import SwiftUI
import UniformTypeIdentifiers

struct SettingsSheet: View {
    @Environment(VaultStore.self) private var store
    @Environment(\.dismiss) private var dismiss

    @State private var showingChangePassword: Bool = false
    @State private var currentPwd: String = ""
    @State private var nextPwd: String = ""
    @State private var confirmNextPwd: String = ""
    @State private var pwdMessage: String?

    @State private var showingExportPrompt: Bool = false
    @State private var exportPassword: String = ""
    @State private var exportedURL: URL?
    @State private var showingShareSheet: Bool = false

    @State private var showingFileImporter: Bool = false
    @State private var pendingImportURL: URL?
    @State private var showingImportPrompt: Bool = false
    @State private var importPassword: String = ""

    @State private var alertMessage: String?

    var body: some View {
        @Bindable var bindableStore = store

        NavigationStack {
            Form {
                Section("安全与锁定") {
                    if store.canUseBiometrics {
                        Toggle("使用\(store.biometricLabel)解锁", isOn: $bindableStore.isBiometricsEnabled)
                    }

                    Picker("切到后台后锁定", selection: $bindableStore.autoLockOption) {
                        ForEach(AutoLockOption.allCases) { opt in
                            Text(opt.title).tag(opt)
                        }
                    }

                    Picker("复制密码后清空", selection: $bindableStore.clipboardClearOption) {
                        ForEach(ClipboardClearOption.allCases) { opt in
                            Text(opt.title).tag(opt)
                        }
                    }

                    Button("修改主密码") {
                        currentPwd = ""
                        nextPwd = ""
                        confirmNextPwd = ""
                        pwdMessage = nil
                        showingChangePassword = true
                    }
                }

                Section {
                    Button {
                        exportPassword = ""
                        showingExportPrompt = true
                    } label: {
                        Label("导出加密备份", systemImage: "square.and.arrow.up")
                    }

                    Button {
                        showingFileImporter = true
                    } label: {
                        Label("导入并合并记录", systemImage: "square.and.arrow.down")
                    }
                } header: {
                    Text("数据备份与迁移")
                } footer: {
                    Text("建议定期将 .localkey 备份文件保存到「文件」或电脑（兼容旧版 .locker 备份）。导入时需要输入导出时设置的备份密码。")
                }

                if let days = store.estimatedSigningDaysRemaining {
                    Section {
                        HStack {
                            Label("免费个人签名剩余约", systemImage: "signature")
                            Spacer()
                            Text("\(days) 天")
                                .font(.body.monospacedDigit().weight(.semibold))
                                .foregroundStyle(days <= 2 ? .orange : .secondary)
                        }
                    } header: {
                        Text("开发者自签状态")
                    } footer: {
                        Text("使用免费 Apple ID 安装时有效期为 7 天。到期后连接电脑用 Xcode 重新运行即可续签，本机密码数据不会丢失。")
                    }
                }
            }
            .navigationTitle("设置与备份")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("完成") { dismiss() }
                }
            }
            .sheet(isPresented: $showingChangePassword) {
                changePasswordSheet
            }
            .sheet(isPresented: $showingShareSheet) {
                if let url = exportedURL {
                    ShareSheet(activityItems: [url])
                }
            }
            .alert("设置备份加密密码", isPresented: $showingExportPrompt) {
                SecureField("至少 4 位密码", text: $exportPassword)
                Button("取消", role: .cancel) {}
                Button("导出") {
                    performExport()
                }
            } message: {
                Text("导入此备份文件时需要输入该密码。")
            }
            .fileImporter(
                isPresented: $showingFileImporter,
                allowedContentTypes: [.data, .json],
                allowsMultipleSelection: false
            ) { result in
                if case .success(let urls) = result, let first = urls.first {
                    pendingImportURL = first
                    importPassword = ""
                    showingImportPrompt = true
                }
            }
            .alert("输入备份密码", isPresented: $showingImportPrompt) {
                SecureField("备份密码", text: $importPassword)
                Button("取消", role: .cancel) {}
                Button("导入") {
                    performImport()
                }
            } message: {
                Text("将自动合并新记录，不会覆盖较新的本地条目。")
            }
            .alert("提示", isPresented: Binding(
                get: { alertMessage != nil },
                set: { if !$0 { alertMessage = nil } }
            )) {
                Button("好", role: .cancel) {}
            } message: {
                Text(alertMessage ?? "")
            }
        }
    }

    private var changePasswordSheet: some View {
        NavigationStack {
            Form {
                Section {
                    SecureField("当前主密码", text: $currentPwd)
                    SecureField("新主密码（至少 4 位）", text: $nextPwd)
                    SecureField("确认新主密码", text: $confirmNextPwd)
                }

                if let msg = pwdMessage {
                    Section {
                        Text(msg)
                            .foregroundStyle(.red)
                            .font(.footnote)
                    }
                }
            }
            .navigationTitle("修改主密码")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("取消") { showingChangePassword = false }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("保存") {
                        guard nextPwd == confirmNextPwd else {
                            pwdMessage = "两次输入的新密码不一致"
                            return
                        }
                        if store.changeMasterPassword(current: currentPwd, next: nextPwd) {
                            showingChangePassword = false
                            alertMessage = "主密码已更新"
                        } else {
                            pwdMessage = store.errorMessage ?? "修改失败"
                        }
                    }
                }
            }
        }
    }

    private func performExport() {
        guard exportPassword.count >= 4 else {
            alertMessage = "备份密码至少需要 4 位"
            return
        }
        do {
            exportedURL = try store.createBackupFile(password: exportPassword)
            showingShareSheet = true
        } catch {
            alertMessage = error.localizedDescription
        }
    }

    private func performImport() {
        guard let url = pendingImportURL else { return }
        do {
            let added = try store.importBackupFile(from: url, password: importPassword)
            alertMessage = "导入成功，新增了 \(added) 条记录。"
        } catch {
            alertMessage = "导入失败：\(error.localizedDescription)"
        }
    }
}

private struct ShareSheet: UIViewControllerRepresentable {
    let activityItems: [Any]

    func makeUIViewController(context: Context) -> UIActivityViewController {
        UIActivityViewController(activityItems: activityItems, applicationActivities: nil)
    }

    func updateUIViewController(_ uiViewController: UIActivityViewController, context: Context) {}
}
