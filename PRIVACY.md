# Privacy Policy — LocalKey

*Last updated: December 13, 2026*

**LocalKey** is an offline-first, local encrypted password vault. Your privacy is fundamental to how LocalKey is built.

## 1. Zero Data Collection

LocalKey **does not collect, store, transmit, sell, or share** any personal data, passwords, browsing history, usage analytics, or telemetry.

- There are **no backend servers**, **no cloud accounts**, and **no third-party analytics or tracking SDKs**.
- All vault records are encrypted locally on your device using **PBKDF2-HMAC-SHA256 (120,000 iterations)** and **AES-256-GCM** via your browser's native Web Crypto API.

## 2. Local Storage & Session Memory

- Encrypted vault data (`ciphertext`, random `salt`, and key verifier) is stored strictly locally in `chrome.storage.local`.
- Your unlocked session key is held strictly in browser memory (`chrome.storage.session`) and is automatically cleared when you close the browser, manually lock the vault, or reach your configured idle auto-lock timeout.

## 3. Permissions Usage

LocalKey requests only the minimum permissions necessary to operate:

- **`storage`**: Persist your locally encrypted vault ciphertext and preferences, and hold the unlocked session key in memory.
- **`alarms`**: Automatically lock the vault and clear the in-memory session key after your chosen idle period.
- **`activeTab`**: Read the current tab's domain when you open LocalKey so matching credentials can be highlighted, and allow on-demand autofill only on the tab you are actively viewing.
- **`scripting`**: Inject a lightweight autofill helper into the active tab **only when you explicitly click "Fill"**. LocalKey never runs background content scripts on websites automatically.
- **`sidePanel`**: Allow you to optionally dock LocalKey in Chrome's Side Panel.
- **`clipboardWrite`**: Copy usernames/passwords when you click Copy, and automatically clear the clipboard after your chosen countdown.

## 4. Encrypted Backups

When you export a `.localkey` backup, the file is encrypted locally on your device with a backup password you choose. You have full control over where you store or transfer that file.

## 5. Contact

If you have any questions about this privacy policy or LocalKey's security model, please open an issue at:
https://github.com/wongjyut/localkey/issues
