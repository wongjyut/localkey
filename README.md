<div align="center">

<img src="chrome-extension/icons/icon-128.png" width="72" height="72" alt="LocalKey Icon" />

# LocalKey

**A minimalist, offline-first encrypted password vault across iOS, WeChat Mini Program, and Chrome.**

English | [简体中文](./README.zh-CN.md)

</div>

---

## Highlights

- **100% Offline & Local-First** — Zero servers, zero telemetry, zero cloud lock-in. Every credential stays encrypted on your own device.
- **Byte-for-Byte Cross-Platform Crypto** — All three platforms share identical cryptographic primitives (`PBKDF2-HMAC-SHA256`, 120,000 iterations + `AES-256-GCM` with 12-byte nonce & 16-byte tag), so `.localkey` encrypted backups (backward-compatible with legacy `.locker` files) export and merge seamlessly between iOS, WeChat Mini Program, and Chrome.
- **Smart Brand & Email-Suffix Recognition** — Automatically populates offline brand icons across all three platforms by inspecting title, URL domain, and email suffixes (supporting 28+ major international & Chinese providers such as Gmail, iCloud, Outlook, Proton, QQ Mail, NetEase 163/126, Foxmail, Feishu, DingTalk, GitHub, Notion, Figma, Alipay, etc.).
- **Zero-Dependency Web & Mini Program Builds** — Both the Chrome Extension (Manifest V3) and WeChat Mini Program require zero `npm install` and zero build steps.

---

## Platforms

| Platform | Directory | Stack | Key Capabilities |
| --- | --- | --- | --- |
| **iOS** | [`Locker/`](./Locker) | SwiftUI · CryptoKit · CommonCrypto · Keychain | Face ID / Touch ID unlock, auto-lock, clipboard auto-clear, password generator, `.localkey` backup |
| **WeChat Mini Program** | [`miniprogram/`](./miniprogram) | Native JS · Pure-JS AES-256-GCM & PBKDF2 | SOTER biometric unlock, zero external dependencies, import/export `.localkey` via WeChat chat |
| **Chrome Extension** | [`chrome-extension/`](./chrome-extension) | Manifest V3 · Web Crypto API | Command Palette UI (`↑↓`, `Enter`, `⌘C`, `⌘1–9`), Popup + Side Panel, active-tab domain matching & on-demand autofill (`activeTab` only) |

---

## Quick Start

### Chrome Extension

1. Open `chrome://extensions/` in Chrome (or `edge://extensions/` in Edge).
2. Enable **Developer mode** in the top-right corner.
3. Click **Load unpacked** and select the `chrome-extension/` folder.
4. Pin LocalKey to your toolbar or press `⌘ + Shift + L` (Windows: `Alt + Shift + L`) to open.

### iOS App

1. Open `Locker.xcodeproj` in Xcode (or regenerate via `xcodegen` using `project.yml`).
2. Select your Apple Developer Team in Signing & Capabilities.
3. Build and run on your iPhone or Simulator.

### WeChat Mini Program

1. Open **WeChat DevTools** and import the `miniprogram/` directory with your Mini Program AppID (or tourist mode for local preview).
2. No `npm install` or build step required — preview or upload directly.
3. See [`miniprogram/README.md`](./miniprogram/README.md) for personal trial deployment tips.

---

## Cross-Platform `.localkey` Backup & Merge

All platforms export and import the same encrypted `.localkey` JSON envelope (legacy `.locker` files remain 100% compatible):

```json
{
  "version": 1,
  "exportedAt": "2026-12-13T10:00:00.000Z",
  "salt": "<base64-16-bytes>",
  "ciphertext": "<base64-nonce(12)+ciphertext+tag(16)>"
}
```

- **Export**: Go to **Settings & Backup → Export Encrypted Backup**, set a backup password (≥ 4 characters), and save the `.localkey` file.
- **Import & Merge**: Go to **Settings & Backup → Import & Merge**, choose the `.localkey` (or `.locker`) file, and enter the backup password. New entries are added automatically and newer timestamps win without overwriting more recent local edits.

---

## Security Architecture

- **Key Derivation**: `PBKDF2-HMAC-SHA256` with 120,000 iterations and a 16-byte cryptographically secure random salt.
- **Authenticated Encryption**: `AES-256-GCM` with a fresh 12-byte random nonce per write and 128-bit authentication tag.
- **Session Isolation (Chrome)**: Decrypted vault keys live strictly in memory (`chrome.storage.session`) and are wiped on browser exit or idle auto-lock via `chrome.alarms`.
- **Minimal Permissions (Chrome)**: Uses `activeTab` + on-demand `scripting` injection only when you click **Fill** — never requests broad `<all_urls>` host access.

---

## Verification Tests

Run the cross-platform cryptography and brand-matching interoperability tests (Node.js ≥ 18):

```bash
node chrome-extension/tests/crypto.test.mjs
node miniprogram/tests/crypto.test.js
```
