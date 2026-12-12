import Foundation
import CryptoKit
import CommonCrypto

enum CryptoError: LocalizedError {
    case keyDerivationFailed
    case encryptionFailed
    case decryptionFailed
    case invalidBackupFormat

    var errorDescription: String? {
        switch self {
        case .keyDerivationFailed: return "密钥派生失败"
        case .encryptionFailed: return "数据加密失败"
        case .decryptionFailed: return "密码错误或数据已损坏"
        case .invalidBackupFormat: return "备份文件格式无效"
        }
    }
}

struct EncryptedBackupEnvelope: Codable {
    let version: Int
    let exportedAt: Date
    let salt: Data
    let ciphertext: Data
}

enum CryptoService {
    private static let pbkdf2Iterations: UInt32 = 120_000

    static func randomBytes(count: Int) -> Data {
        var bytes = [UInt8](repeating: 0, count: count)
        _ = SecRandomCopyBytes(kSecRandomDefault, count, &bytes)
        return Data(bytes)
    }

    static func deriveKey(from password: String, salt: Data) throws -> SymmetricKey {
        guard let passwordData = password.data(using: .utf8) else {
            throw CryptoError.keyDerivationFailed
        }

        var derivedBytes = [UInt8](repeating: 0, count: 32)
        let status = passwordData.withUnsafeBytes { pwdPtr in
            salt.withUnsafeBytes { saltPtr in
                CCKeyDerivationPBKDF(
                    CCPBKDFAlgorithm(kCCPBKDF2),
                    pwdPtr.bindMemory(to: Int8.self).baseAddress,
                    passwordData.count,
                    saltPtr.bindMemory(to: UInt8.self).baseAddress,
                    salt.count,
                    CCPseudoRandomAlgorithm(kCCPRFHmacAlgSHA256),
                    pbkdf2Iterations,
                    &derivedBytes,
                    32
                )
            }
        }

        guard status == kCCSuccess else {
            throw CryptoError.keyDerivationFailed
        }

        return SymmetricKey(data: Data(derivedBytes))
    }

    static func verifier(for key: SymmetricKey) -> Data {
        let keyData = key.withUnsafeBytes { Data($0) }
        return Data(SHA256.hash(data: keyData))
    }

    static func encrypt(_ data: Data, using key: SymmetricKey) throws -> Data {
        do {
            let sealedBox = try AES.GCM.seal(data, using: key)
            guard let combined = sealedBox.combined else {
                throw CryptoError.encryptionFailed
            }
            return combined
        } catch {
            throw CryptoError.encryptionFailed
        }
    }

    static func decrypt(_ data: Data, using key: SymmetricKey) throws -> Data {
        do {
            let sealedBox = try AES.GCM.SealedBox(combined: data)
            return try AES.GCM.open(sealedBox, using: key)
        } catch {
            throw CryptoError.decryptionFailed
        }
    }
}
