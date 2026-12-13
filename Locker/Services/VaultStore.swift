import Foundation
import CryptoKit
import LocalAuthentication
import Observation

enum AutoLockOption: Int, CaseIterable, Identifiable {
    case immediate = 0
    case thirtySeconds = 30
    case oneMinute = 60
    case fiveMinutes = 300

    var id: Int { rawValue }

    var title: String {
        switch self {
        case .immediate: return "切出即锁"
        case .thirtySeconds: return "30 秒后"
        case .oneMinute: return "1 分钟后"
        case .fiveMinutes: return "5 分钟后"
        }
    }
}

enum ClipboardClearOption: Int, CaseIterable, Identifiable {
    case fifteen = 15
    case thirty = 30
    case sixty = 60
    case never = 0

    var id: Int { rawValue }

    var title: String {
        switch self {
        case .fifteen: return "15 秒"
        case .thirty: return "30 秒"
        case .sixty: return "60 秒"
        case .never: return "不自动清空"
        }
    }
}

@MainActor
@Observable
final class VaultStore {
    private(set) var items: [VaultItem] = []
    private(set) var isUnlocked: Bool = false
    private(set) var isSetupComplete: Bool = false
    var errorMessage: String?

    var isBiometricsEnabled: Bool {
        didSet {
            UserDefaults.standard.set(isBiometricsEnabled, forKey: "locker.biometricsEnabled")
            if isBiometricsEnabled, let key = activeKey {
                let keyData = key.withUnsafeBytes { Data($0) }
                KeychainService.save(keyData, for: .biometricKey)
            } else if !isBiometricsEnabled {
                KeychainService.delete(for: .biometricKey)
            }
        }
    }

    var autoLockOption: AutoLockOption {
        didSet {
            UserDefaults.standard.set(autoLockOption.rawValue, forKey: "locker.autoLockSeconds")
        }
    }

    var clipboardClearOption: ClipboardClearOption {
        didSet {
            UserDefaults.standard.set(clipboardClearOption.rawValue, forKey: "locker.clipboardClearSeconds")
        }
    }

    private var activeKey: SymmetricKey?
    private var backgroundEnteredAt: Date?

    private var vaultFileURL: URL {
        let docs = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        return docs.appendingPathComponent("vault.enc")
    }

    var canUseBiometrics: Bool {
        let context = LAContext()
        var err: NSError?
        return context.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: &err)
    }

    var biometricLabel: String {
        let context = LAContext()
        _ = context.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: nil)
        switch context.biometryType {
        case .faceID: return "面容 ID"
        case .touchID: return "触控 ID"
        default: return "生物识别"
        }
    }

    /// 免费个人 Apple ID 的 7 天签名剩余天数估算（基于可执行文件编译时间）
    var estimatedSigningDaysRemaining: Int? {
        guard let execURL = Bundle.main.executableURL,
              let attrs = try? FileManager.default.attributesOfItem(atPath: execURL.path),
              let modDate = attrs[.modificationDate] as? Date else {
            return nil
        }
        let elapsed = Date().timeIntervalSince(modDate)
        let daysUsed = Int(elapsed / 86400)
        return max(0, 7 - daysUsed)
    }

    init() {
        self.isBiometricsEnabled = UserDefaults.standard.object(forKey: "locker.biometricsEnabled") as? Bool ?? true
        let lockRaw = UserDefaults.standard.object(forKey: "locker.autoLockSeconds") as? Int ?? 30
        self.autoLockOption = AutoLockOption(rawValue: lockRaw) ?? .thirtySeconds
        let clipRaw = UserDefaults.standard.object(forKey: "locker.clipboardClearSeconds") as? Int ?? 30
        self.clipboardClearOption = ClipboardClearOption(rawValue: clipRaw) ?? .thirty

        self.isSetupComplete = KeychainService.load(for: .masterSalt) != nil
            && KeychainService.load(for: .masterVerifier) != nil
    }

    // MARK: - Auth & Lock

    func setupMasterPassword(_ password: String) -> Bool {
        errorMessage = nil
        let trimmed = password.trimmingCharacters(in: .whitespacesAndNewlines)
        guard trimmed.count >= 4 else {
            errorMessage = "主密码至少需要 4 位"
            return false
        }

        do {
            let salt = CryptoService.randomBytes(count: 16)
            let key = try CryptoService.deriveKey(from: trimmed, salt: salt)
            let verifier = CryptoService.verifier(for: key)

            KeychainService.save(salt, for: .masterSalt)
            KeychainService.save(verifier, for: .masterVerifier)

            if isBiometricsEnabled {
                let keyData = key.withUnsafeBytes { Data($0) }
                KeychainService.save(keyData, for: .biometricKey)
            }

            self.activeKey = key
            self.items = []
            try persistVault()
            self.isSetupComplete = true
            self.isUnlocked = true
            return true
        } catch {
            errorMessage = error.localizedDescription
            return false
        }
    }

    func unlockWithPassword(_ password: String) -> Bool {
        errorMessage = nil
        guard let salt = KeychainService.load(for: .masterSalt),
              let expectedVerifier = KeychainService.load(for: .masterVerifier) else {
            errorMessage = "未找到主密钥配置"
            return false
        }

        do {
            let key = try CryptoService.deriveKey(from: password, salt: salt)
            let verifier = CryptoService.verifier(for: key)
            guard verifier == expectedVerifier else {
                errorMessage = "主密码不正确"
                return false
            }

            self.activeKey = key
            if isBiometricsEnabled {
                let keyData = key.withUnsafeBytes { Data($0) }
                KeychainService.save(keyData, for: .biometricKey)
            }

            try loadVault()
            self.isUnlocked = true
            return true
        } catch {
            errorMessage = error.localizedDescription
            return false
        }
    }

    func unlockWithBiometrics() async -> Bool {
        guard isBiometricsEnabled,
              let keyData = KeychainService.load(for: .biometricKey) else {
            return false
        }

        let context = LAContext()
        context.localizedCancelTitle = "改用主密码"

        do {
            let success = try await context.evaluatePolicy(
                .deviceOwnerAuthenticationWithBiometrics,
                localizedReason: "解锁 LocalKey 查看你的密码"
            )
            guard success else { return false }

            self.activeKey = SymmetricKey(data: keyData)
            try loadVault()
            self.isUnlocked = true
            self.errorMessage = nil
            return true
        } catch {
            return false
        }
    }

    func lock() {
        activeKey = nil
        items = []
        isUnlocked = false
        errorMessage = nil
    }

    func handleBackgroundTransition() {
        guard isUnlocked else { return }
        if autoLockOption == .immediate {
            lock()
        } else {
            backgroundEnteredAt = Date()
        }
    }

    func handleForegroundTransition() {
        guard isUnlocked, let entered = backgroundEnteredAt else { return }
        backgroundEnteredAt = nil
        if Date().timeIntervalSince(entered) >= TimeInterval(autoLockOption.rawValue) {
            lock()
        }
    }

    func changeMasterPassword(current: String, next: String) -> Bool {
        guard let salt = KeychainService.load(for: .masterSalt),
              let expectedVerifier = KeychainService.load(for: .masterVerifier) else {
            errorMessage = "主密钥不存在"
            return false
        }

        do {
            let oldKey = try CryptoService.deriveKey(from: current, salt: salt)
            guard CryptoService.verifier(for: oldKey) == expectedVerifier else {
                errorMessage = "当前主密码不正确"
                return false
            }
            guard next.count >= 4 else {
                errorMessage = "新主密码至少需要 4 位"
                return false
            }

            let newSalt = CryptoService.randomBytes(count: 16)
            let newKey = try CryptoService.deriveKey(from: next, salt: newSalt)
            let newVerifier = CryptoService.verifier(for: newKey)

            KeychainService.save(newSalt, for: .masterSalt)
            KeychainService.save(newVerifier, for: .masterVerifier)
            if isBiometricsEnabled {
                let keyData = newKey.withUnsafeBytes { Data($0) }
                KeychainService.save(keyData, for: .biometricKey)
            }

            self.activeKey = newKey
            try persistVault()
            errorMessage = nil
            return true
        } catch {
            errorMessage = error.localizedDescription
            return false
        }
    }

    // MARK: - CRUD

    func addItem(_ item: VaultItem) {
        var newItem = item
        newItem.createdAt = Date()
        newItem.updatedAt = Date()
        items.insert(newItem, at: 0)
        try? persistVault()
    }

    func updateItem(_ item: VaultItem) {
        guard let idx = items.firstIndex(where: { $0.id == item.id }) else { return }
        var updated = item
        updated.updatedAt = Date()
        items[idx] = updated
        try? persistVault()
    }

    func deleteItem(_ item: VaultItem) {
        items.removeAll { $0.id == item.id }
        try? persistVault()
    }

    func togglePin(_ item: VaultItem) {
        guard let idx = items.firstIndex(where: { $0.id == item.id }) else { return }
        items[idx].isPinned.toggle()
        items[idx].updatedAt = Date()
        try? persistVault()
    }

    // MARK: - Persistence

    private func persistVault() throws {
        guard let key = activeKey else { return }
        let encoder = JSONEncoder()
        encoder.dateEncodingStrategy = .iso8601
        let plaintext = try encoder.encode(items)
        let encrypted = try CryptoService.encrypt(plaintext, using: key)
        try encrypted.write(to: vaultFileURL, options: [.atomic, .completeFileProtection])
    }

    private func loadVault() throws {
        guard let key = activeKey else { return }
        guard FileManager.default.fileExists(atPath: vaultFileURL.path) else {
            items = []
            return
        }
        let encrypted = try Data(contentsOf: vaultFileURL)
        let plaintext = try CryptoService.decrypt(encrypted, using: key)
        let decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .iso8601
        items = try decoder.decode([VaultItem].self, from: plaintext)
    }

    // MARK: - Encrypted Backup

    func createBackupFile(password: String) throws -> URL {
        let salt = CryptoService.randomBytes(count: 16)
        let key = try CryptoService.deriveKey(from: password, salt: salt)

        let encoder = JSONEncoder()
        encoder.dateEncodingStrategy = .iso8601
        let plaintext = try encoder.encode(items)
        let ciphertext = try CryptoService.encrypt(plaintext, using: key)

        let envelope = EncryptedBackupEnvelope(
            version: 1,
            exportedAt: Date(),
            salt: salt,
            ciphertext: ciphertext
        )
        let data = try encoder.encode(envelope)

        let formatter = DateFormatter()
        formatter.dateFormat = "yyyyMMdd-HHmm"
        let filename = "LocalKey-Backup-\(formatter.string(from: Date())).localkey"
        let tempURL = FileManager.default.temporaryDirectory.appendingPathComponent(filename)
        try data.write(to: tempURL, options: .atomic)
        return tempURL
    }

    func importBackupFile(from url: URL, password: String) throws -> Int {
        let didAccess = url.startAccessingSecurityScopedResource()
        defer {
            if didAccess { url.stopAccessingSecurityScopedResource() }
        }

        let data = try Data(contentsOf: url)
        let decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .iso8601

        guard let envelope = try? decoder.decode(EncryptedBackupEnvelope.self, from: data) else {
            throw CryptoError.invalidBackupFormat
        }

        let key = try CryptoService.deriveKey(from: password, salt: envelope.salt)
        let plaintext = try CryptoService.decrypt(envelope.ciphertext, using: key)
        let importedItems = try decoder.decode([VaultItem].self, from: plaintext)

        var addedCount = 0
        for incoming in importedItems {
            if let existingIdx = items.firstIndex(where: { $0.id == incoming.id }) {
                if incoming.updatedAt > items[existingIdx].updatedAt {
                    items[existingIdx] = incoming
                }
            } else {
                items.append(incoming)
                addedCount += 1
            }
        }
        try persistVault()
        return addedCount
    }

    #if DEBUG
    static var previewUnlocked: VaultStore {
        let store = VaultStore()
        store.isSetupComplete = true
        store.isUnlocked = true
        store.items = [
            VaultItem(title: "Gmail 主邮箱", category: .email, username: "alex.chen@gmail.com", password: "K9!mP#xQ2vL8@zR", isPinned: true),
            VaultItem(title: "GitHub", category: .work, username: "jyuthuang", password: "gH_72x!pQ9mW3$nZ"),
            VaultItem(title: "iCloud / Apple ID", category: .account, username: "alex@icloud.com", password: "Ap!92mK#xQ4vL1@z"),
            VaultItem(title: "招商银行", category: .finance, username: "6214 •••• 8821", password: "884219")
        ]
        return store
    }
    #endif
}
