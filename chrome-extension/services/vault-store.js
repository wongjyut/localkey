import {
  base64ToBytes,
  bytesToBase64,
  bytesToUtf8,
  decryptAesGcm,
  deriveKey,
  encryptAesGcm,
  equalBytes,
  generateUUID,
  keyVerifier,
  randomBytes,
  utf8ToBytes,
} from './crypto.js';

export const STORAGE_KEYS = {
  masterSalt: 'locker.master_salt',
  masterVerifier: 'locker.master_verifier',
  vaultCiphertext: 'locker.vault_enc',
  autoLockSeconds: 'locker.auto_lock_seconds',
  clipboardClearSeconds: 'locker.clipboard_clear_seconds',
};

export const SESSION_KEYS = {
  activeKeyB64: 'locker.session.active_key',
  unlockedAt: 'locker.session.unlocked_at',
};

function notifyBackground(message) {
  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
    chrome.runtime.sendMessage(message).catch(() => {});
  }
}

class VaultStore {
  constructor() {
    this.items = [];
    this.activeKey = null;
    this.unlocked = false;
    this.setupComplete = false;
    this.autoLockSeconds = 300; // Default 5 min for desktop browser workflow
    this.clipboardClearSeconds = 30;
  }

  get isSetupComplete() {
    return this.setupComplete;
  }

  get isUnlocked() {
    return this.unlocked && this.activeKey !== null;
  }

  async init() {
    const localData = await chrome.storage.local.get([
      STORAGE_KEYS.masterSalt,
      STORAGE_KEYS.masterVerifier,
      STORAGE_KEYS.autoLockSeconds,
      STORAGE_KEYS.clipboardClearSeconds,
    ]);

    this.setupComplete = Boolean(
      localData[STORAGE_KEYS.masterSalt] && localData[STORAGE_KEYS.masterVerifier]
    );

    if (typeof localData[STORAGE_KEYS.autoLockSeconds] === 'number') {
      this.autoLockSeconds = localData[STORAGE_KEYS.autoLockSeconds];
    }
    if (typeof localData[STORAGE_KEYS.clipboardClearSeconds] === 'number') {
      this.clipboardClearSeconds = localData[STORAGE_KEYS.clipboardClearSeconds];
    }

    // Attempt seamless session restore if still unlocked in chrome.storage.session
    if (this.setupComplete && chrome.storage.session) {
      const sessionData = await chrome.storage.session.get([SESSION_KEYS.activeKeyB64]);
      const keyB64 = sessionData[SESSION_KEYS.activeKeyB64];
      if (typeof keyB64 === 'string' && keyB64) {
        try {
          const key = base64ToBytes(keyB64);
          const expectedVerifier = base64ToBytes(localData[STORAGE_KEYS.masterVerifier]);
          const actualVerifier = await keyVerifier(key);
          if (equalBytes(actualVerifier, expectedVerifier)) {
            this.activeKey = key;
            await this._loadVault();
            this.unlocked = true;
            notifyBackground({ type: 'TOUCH_SESSION', autoLockSeconds: this.autoLockSeconds });
            return;
          }
        } catch (_) {
          await chrome.storage.session.remove([SESSION_KEYS.activeKeyB64, SESSION_KEYS.unlockedAt]);
        }
      }
    }

    this.activeKey = null;
    this.items = [];
    this.unlocked = false;
  }

  async _persistVault() {
    if (!this.activeKey) return;
    const plaintext = utf8ToBytes(JSON.stringify(this.items));
    const encrypted = await encryptAesGcm(plaintext, this.activeKey);
    await chrome.storage.local.set({
      [STORAGE_KEYS.vaultCiphertext]: bytesToBase64(encrypted),
    });
  }

  async _loadVault() {
    if (!this.activeKey) return;
    const data = await chrome.storage.local.get([STORAGE_KEYS.vaultCiphertext]);
    const raw = data[STORAGE_KEYS.vaultCiphertext];
    if (!raw || typeof raw !== 'string') {
      this.items = [];
      return;
    }
    const encrypted = base64ToBytes(raw);
    const plaintext = await decryptAesGcm(encrypted, this.activeKey);
    const parsed = JSON.parse(bytesToUtf8(plaintext));
    this.items = Array.isArray(parsed) ? parsed : [];
  }

  async _saveSessionKey(key) {
    if (chrome.storage.session) {
      await chrome.storage.session.set({
        [SESSION_KEYS.activeKeyB64]: bytesToBase64(key),
        [SESSION_KEYS.unlockedAt]: Date.now(),
      });
    }
    notifyBackground({ type: 'TOUCH_SESSION', autoLockSeconds: this.autoLockSeconds });
  }

  getItems() {
    return this.items.slice();
  }

  getItemById(id) {
    return this.items.find((item) => item.id === id);
  }

  getAutoLockSeconds() {
    return this.autoLockSeconds;
  }

  getClipboardClearSeconds() {
    return this.clipboardClearSeconds;
  }

  async setAutoLockSeconds(seconds) {
    this.autoLockSeconds = seconds;
    await chrome.storage.local.set({ [STORAGE_KEYS.autoLockSeconds]: seconds });
    if (this.unlocked) {
      notifyBackground({ type: 'TOUCH_SESSION', autoLockSeconds: seconds });
    }
  }

  async setClipboardClearSeconds(seconds) {
    this.clipboardClearSeconds = seconds;
    await chrome.storage.local.set({ [STORAGE_KEYS.clipboardClearSeconds]: seconds });
  }

  touchSession() {
    if (this.unlocked) {
      notifyBackground({ type: 'TOUCH_SESSION', autoLockSeconds: this.autoLockSeconds });
    }
  }

  async setupMasterPassword(password) {
    const trimmed = String(password || '').trim();
    if (trimmed.length < 4) {
      return { ok: false, error: '主密码至少需要 4 位' };
    }

    try {
      const salt = randomBytes(16);
      const key = await deriveKey(trimmed, salt);
      const verifier = await keyVerifier(key);

      await chrome.storage.local.set({
        [STORAGE_KEYS.masterSalt]: bytesToBase64(salt),
        [STORAGE_KEYS.masterVerifier]: bytesToBase64(verifier),
      });

      this.setupComplete = true;
      this.activeKey = key;
      this.items = [];
      await this._persistVault();
      this.unlocked = true;
      await this._saveSessionKey(key);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: (err && err.message) || '初始化失败' };
    }
  }

  async unlockWithPassword(password) {
    const data = await chrome.storage.local.get([
      STORAGE_KEYS.masterSalt,
      STORAGE_KEYS.masterVerifier,
    ]);
    const saltB64 = data[STORAGE_KEYS.masterSalt];
    const verifierB64 = data[STORAGE_KEYS.masterVerifier];
    if (!saltB64 || !verifierB64) {
      return { ok: false, error: '未找到主密钥配置' };
    }

    try {
      const salt = base64ToBytes(saltB64);
      const expectedVerifier = base64ToBytes(verifierB64);
      const key = await deriveKey(password, salt);
      const actualVerifier = await keyVerifier(key);

      if (!equalBytes(actualVerifier, expectedVerifier)) {
        return { ok: false, error: '主密码不正确' };
      }

      this.activeKey = key;
      await this._loadVault();
      this.unlocked = true;
      await this._saveSessionKey(key);
      return { ok: true };
    } catch (err) {
      this.activeKey = null;
      return { ok: false, error: (err && err.message) || '解锁失败' };
    }
  }

  async lock() {
    this.activeKey = null;
    this.items = [];
    this.unlocked = false;
    if (chrome.storage.session) {
      await chrome.storage.session.remove([SESSION_KEYS.activeKeyB64, SESSION_KEYS.unlockedAt]);
    }
    notifyBackground({ type: 'LOCK_NOW' });
  }

  async changeMasterPassword(current, next) {
    const data = await chrome.storage.local.get([
      STORAGE_KEYS.masterSalt,
      STORAGE_KEYS.masterVerifier,
    ]);
    const saltB64 = data[STORAGE_KEYS.masterSalt];
    const verifierB64 = data[STORAGE_KEYS.masterVerifier];
    if (!saltB64 || !verifierB64) {
      return { ok: false, error: '主密钥不存在' };
    }
    if (String(next || '').trim().length < 4) {
      return { ok: false, error: '新主密码至少需要 4 位' };
    }

    try {
      const oldSalt = base64ToBytes(saltB64);
      const expectedVerifier = base64ToBytes(verifierB64);
      const oldKey = await deriveKey(current, oldSalt);
      const actualVerifier = await keyVerifier(oldKey);
      if (!equalBytes(actualVerifier, expectedVerifier)) {
        return { ok: false, error: '当前主密码不正确' };
      }

      const newSalt = randomBytes(16);
      const newKey = await deriveKey(next, newSalt);
      const newVerifier = await keyVerifier(newKey);

      await chrome.storage.local.set({
        [STORAGE_KEYS.masterSalt]: bytesToBase64(newSalt),
        [STORAGE_KEYS.masterVerifier]: bytesToBase64(newVerifier),
      });

      this.activeKey = newKey;
      await this._persistVault();
      await this._saveSessionKey(newKey);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: (err && err.message) || '修改失败' };
    }
  }

  async addItem(input) {
    const now = new Date().toISOString();
    const item = {
      id: generateUUID(),
      title: String(input.title || '').trim(),
      category: input.category || '邮箱',
      username: String(input.username || '').trim(),
      password: String(input.password || ''),
      secondaryContact: String(input.secondaryContact || '').trim(),
      url: String(input.url || '').trim(),
      notes: String(input.notes || '').trim(),
      isPinned: Boolean(input.isPinned),
      createdAt: now,
      updatedAt: now,
    };
    this.items.unshift(item);
    await this._persistVault();
    this.touchSession();
    return item;
  }

  async updateItem(updated) {
    const idx = this.items.findIndex((x) => x.id === updated.id);
    if (idx === -1) return;
    this.items[idx] = {
      ...this.items[idx],
      ...updated,
      title: String(updated.title || '').trim(),
      username: String(updated.username || '').trim(),
      secondaryContact: String(updated.secondaryContact || '').trim(),
      url: String(updated.url || '').trim(),
      notes: String(updated.notes || '').trim(),
      updatedAt: new Date().toISOString(),
    };
    await this._persistVault();
    this.touchSession();
  }

  async deleteItem(id) {
    this.items = this.items.filter((x) => x.id !== id);
    await this._persistVault();
    this.touchSession();
  }

  async togglePin(id) {
    const idx = this.items.findIndex((x) => x.id === id);
    if (idx === -1) return;
    this.items[idx] = {
      ...this.items[idx],
      isPinned: !this.items[idx].isPinned,
      updatedAt: new Date().toISOString(),
    };
    await this._persistVault();
    this.touchSession();
  }

  async exportBackupJSON(password) {
    const salt = randomBytes(16);
    const key = await deriveKey(password, salt);
    const plaintext = utf8ToBytes(JSON.stringify(this.items));
    const ciphertext = await encryptAesGcm(plaintext, key);

    const envelope = {
      version: 1,
      exportedAt: new Date().toISOString(),
      salt: bytesToBase64(salt),
      ciphertext: bytesToBase64(ciphertext),
    };

    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
    return {
      filename: `LocalKey-Backup-${stamp}.localkey`,
      content: JSON.stringify(envelope),
    };
  }

  async importBackupJSON(jsonText, password) {
    let envelope;
    try {
      envelope = JSON.parse(jsonText);
    } catch (_) {
      throw new Error('备份文件格式无效');
    }

    if (!envelope || typeof envelope.salt !== 'string' || typeof envelope.ciphertext !== 'string') {
      throw new Error('备份文件格式无效');
    }

    const salt = base64ToBytes(envelope.salt);
    const ciphertext = base64ToBytes(envelope.ciphertext);
    const key = await deriveKey(password, salt);
    const plaintext = await decryptAesGcm(ciphertext, key);
    const imported = JSON.parse(bytesToUtf8(plaintext));

    if (!Array.isArray(imported)) {
      throw new Error('备份内容解析失败');
    }

    let added = 0;
    let updated = 0;
    for (const incoming of imported) {
      const idx = this.items.findIndex((x) => x.id === incoming.id);
      if (idx >= 0) {
        if (new Date(incoming.updatedAt).getTime() > new Date(this.items[idx].updatedAt).getTime()) {
          this.items[idx] = incoming;
          updated++;
        }
      } else {
        this.items.push(incoming);
        added++;
      }
    }

    await this._persistVault();
    this.touchSession();
    return { added, updated };
  }
}

export const vaultStore = new VaultStore();
