import {
  EncryptedBackupEnvelope,
  VaultCategory,
  VaultItem,
} from '../models/vault';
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
} from './crypto';

const STORAGE_KEYS = {
  masterSalt: 'locker.master_salt',
  masterVerifier: 'locker.master_verifier',
  vaultCiphertext: 'locker.vault_enc',
  biometricKey: 'locker.biometric_vault_key',
  biometricsEnabled: 'locker.biometrics_enabled',
  autoLockSeconds: 'locker.auto_lock_seconds',
  clipboardClearSeconds: 'locker.clipboard_clear_seconds',
};

export interface BiometricCapability {
  supported: boolean;
  mode: 'facial' | 'fingerPrint' | null;
  label: string;
}

function setEncryptedStorage(key: string, value: string): Promise<void> {
  return new Promise((resolve) => {
    wx.setStorage({
      key,
      data: value,
      encrypt: true,
      success: () => resolve(),
      fail: () => {
        // Fallback when simulator/tourist mode does not support encrypt:true
        try {
          wx.setStorageSync(key, value);
        } catch (_) {
          // ignore
        }
        resolve();
      },
    });
  });
}

function getEncryptedStorage(key: string): Promise<string | null> {
  return new Promise((resolve) => {
    wx.getStorage({
      key,
      encrypt: true,
      success: (res) => resolve(typeof res.data === 'string' ? res.data : null),
      fail: () => {
        try {
          const fallback = wx.getStorageSync(key);
          resolve(typeof fallback === 'string' && fallback ? fallback : null);
        } catch (_) {
          resolve(null);
        }
      },
    });
  });
}

function removeEncryptedStorage(key: string): void {
  try {
    wx.removeStorageSync(key);
  } catch (_) {
    // ignore
  }
}

class VaultStore {
  private items: VaultItem[] = [];
  private activeKey: Uint8Array | null = null;
  private unlocked = false;
  private backgroundEnteredAt: number | null = null;

  private biometricsEnabled = true;
  private autoLockSeconds = 30;
  private clipboardClearSeconds = 30;
  private biometricCap: BiometricCapability = {
    supported: false,
    mode: null,
    label: '生物识别',
  };

  constructor() {
    this.loadPreferences();
  }

  private loadPreferences(): void {
    try {
      const bio = wx.getStorageSync(STORAGE_KEYS.biometricsEnabled);
      this.biometricsEnabled = typeof bio === 'boolean' ? bio : true;

      const lock = wx.getStorageSync(STORAGE_KEYS.autoLockSeconds);
      this.autoLockSeconds = typeof lock === 'number' ? lock : 30;

      const clip = wx.getStorageSync(STORAGE_KEYS.clipboardClearSeconds);
      this.clipboardClearSeconds = typeof clip === 'number' ? clip : 30;
    } catch (_) {
      // keep defaults
    }
  }

  get isSetupComplete(): boolean {
    try {
      const salt = wx.getStorageSync(STORAGE_KEYS.masterSalt);
      const verifier = wx.getStorageSync(STORAGE_KEYS.masterVerifier);
      return Boolean(salt && verifier);
    } catch (_) {
      return false;
    }
  }

  get isUnlocked(): boolean {
    return this.unlocked && this.activeKey !== null;
  }

  getItems(): VaultItem[] {
    return this.items.slice();
  }

  getItemById(id: string): VaultItem | undefined {
    return this.items.find((item) => item.id === id);
  }

  getBiometricsEnabled(): boolean {
    return this.biometricsEnabled;
  }

  getAutoLockSeconds(): number {
    return this.autoLockSeconds;
  }

  getClipboardClearSeconds(): number {
    return this.clipboardClearSeconds;
  }

  getBiometricCapability(): BiometricCapability {
    return this.biometricCap;
  }

  async setBiometricsEnabled(enabled: boolean): Promise<void> {
    this.biometricsEnabled = enabled;
    wx.setStorageSync(STORAGE_KEYS.biometricsEnabled, enabled);
    if (enabled && this.activeKey) {
      await setEncryptedStorage(STORAGE_KEYS.biometricKey, bytesToBase64(this.activeKey));
    } else if (!enabled) {
      removeEncryptedStorage(STORAGE_KEYS.biometricKey);
    }
  }

  setAutoLockSeconds(seconds: number): void {
    this.autoLockSeconds = seconds;
    wx.setStorageSync(STORAGE_KEYS.autoLockSeconds, seconds);
  }

  setClipboardClearSeconds(seconds: number): void {
    this.clipboardClearSeconds = seconds;
    wx.setStorageSync(STORAGE_KEYS.clipboardClearSeconds, seconds);
  }

  detectBiometrics(): Promise<BiometricCapability> {
    return new Promise((resolve) => {
      if (typeof wx.checkIsSupportSoterAuthentication !== 'function') {
        this.biometricCap = { supported: false, mode: null, label: '生物识别' };
        resolve(this.biometricCap);
        return;
      }
      wx.checkIsSupportSoterAuthentication({
        success: (res) => {
          const modes = res.supportMode || [];
          if (modes.includes('facial')) {
            this.biometricCap = { supported: true, mode: 'facial', label: '面容 ID' };
          } else if (modes.includes('fingerPrint')) {
            this.biometricCap = { supported: true, mode: 'fingerPrint', label: '指纹解锁' };
          } else {
            this.biometricCap = { supported: false, mode: null, label: '生物识别' };
          }
          resolve(this.biometricCap);
        },
        fail: () => {
          this.biometricCap = { supported: false, mode: null, label: '生物识别' };
          resolve(this.biometricCap);
        },
      });
    });
  }

  async hasBiometricKeyStored(): Promise<boolean> {
    const raw = await getEncryptedStorage(STORAGE_KEYS.biometricKey);
    return Boolean(raw);
  }

  // ==========================================================================
  // Auth & Lock
  // ==========================================================================

  async setupMasterPassword(password: string): Promise<{ ok: boolean; error?: string }> {
    const trimmed = password.trim();
    if (trimmed.length < 4) {
      return { ok: false, error: '主密码至少需要 4 位' };
    }

    try {
      const salt = await randomBytes(16);
      const key = deriveKey(trimmed, salt);
      const verifier = keyVerifier(key);

      wx.setStorageSync(STORAGE_KEYS.masterSalt, bytesToBase64(salt));
      wx.setStorageSync(STORAGE_KEYS.masterVerifier, bytesToBase64(verifier));

      if (this.biometricsEnabled) {
        await setEncryptedStorage(STORAGE_KEYS.biometricKey, bytesToBase64(key));
      }

      this.activeKey = key;
      this.items = [];
      await this.persistVault();
      this.unlocked = true;
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message || '初始化失败' };
    }
  }

  async unlockWithPassword(password: string): Promise<{ ok: boolean; error?: string }> {
    const saltB64 = wx.getStorageSync(STORAGE_KEYS.masterSalt);
    const verifierB64 = wx.getStorageSync(STORAGE_KEYS.masterVerifier);
    if (!saltB64 || !verifierB64) {
      return { ok: false, error: '未找到主密钥配置' };
    }

    try {
      const salt = base64ToBytes(saltB64);
      const expectedVerifier = base64ToBytes(verifierB64);
      const key = deriveKey(password, salt);
      const actualVerifier = keyVerifier(key);

      if (!equalBytes(actualVerifier, expectedVerifier)) {
        return { ok: false, error: '主密码不正确' };
      }

      this.activeKey = key;
      if (this.biometricsEnabled) {
        await setEncryptedStorage(STORAGE_KEYS.biometricKey, bytesToBase64(key));
      }

      this.loadVault();
      this.unlocked = true;
      return { ok: true };
    } catch (err: any) {
      this.activeKey = null;
      return { ok: false, error: err?.message || '解锁失败' };
    }
  }

  async unlockWithBiometrics(): Promise<{ ok: boolean; error?: string }> {
    if (!this.biometricsEnabled || !this.biometricCap.supported || !this.biometricCap.mode) {
      return { ok: false, error: '生物识别不可用' };
    }

    const storedKeyB64 = await getEncryptedStorage(STORAGE_KEYS.biometricKey);
    if (!storedKeyB64) {
      return { ok: false, error: '请先使用主密码解锁一次以启用生物识别' };
    }

    const challengeBytes = await randomBytes(16);
    const challenge = bytesToBase64(challengeBytes);
    const authMode = this.biometricCap.mode;

    return new Promise((resolve) => {
      wx.startSoterAuthentication({
        requestAuthModes: [authMode],
        challenge,
        authContent: '解锁 Locker 查看你的记录',
        success: () => {
          try {
            this.activeKey = base64ToBytes(storedKeyB64);
            this.loadVault();
            this.unlocked = true;
            resolve({ ok: true });
          } catch (err: any) {
            this.activeKey = null;
            resolve({ ok: false, error: err?.message || '解密失败，请改用主密码' });
          }
        },
        fail: () => {
          resolve({ ok: false });
        },
      });
    });
  }

  lock(): void {
    this.activeKey = null;
    this.items = [];
    this.unlocked = false;
    this.backgroundEnteredAt = null;
  }

  handleBackgroundTransition(): boolean {
    if (!this.unlocked) return false;
    if (this.autoLockSeconds === 0) {
      this.lock();
      return true;
    }
    this.backgroundEnteredAt = Date.now();
    return false;
  }

  handleForegroundTransition(): boolean {
    if (!this.unlocked || this.backgroundEnteredAt === null) return false;
    const elapsedSec = (Date.now() - this.backgroundEnteredAt) / 1000;
    this.backgroundEnteredAt = null;
    if (elapsedSec >= this.autoLockSeconds) {
      this.lock();
      return true;
    }
    return false;
  }

  async changeMasterPassword(current: string, next: string): Promise<{ ok: boolean; error?: string }> {
    const saltB64 = wx.getStorageSync(STORAGE_KEYS.masterSalt);
    const verifierB64 = wx.getStorageSync(STORAGE_KEYS.masterVerifier);
    if (!saltB64 || !verifierB64) {
      return { ok: false, error: '主密钥不存在' };
    }
    if (next.trim().length < 4) {
      return { ok: false, error: '新主密码至少需要 4 位' };
    }

    try {
      const oldSalt = base64ToBytes(saltB64);
      const expectedVerifier = base64ToBytes(verifierB64);
      const oldKey = deriveKey(current, oldSalt);
      if (!equalBytes(keyVerifier(oldKey), expectedVerifier)) {
        return { ok: false, error: '当前主密码不正确' };
      }

      const newSalt = await randomBytes(16);
      const newKey = deriveKey(next, newSalt);
      const newVerifier = keyVerifier(newKey);

      wx.setStorageSync(STORAGE_KEYS.masterSalt, bytesToBase64(newSalt));
      wx.setStorageSync(STORAGE_KEYS.masterVerifier, bytesToBase64(newVerifier));

      if (this.biometricsEnabled) {
        await setEncryptedStorage(STORAGE_KEYS.biometricKey, bytesToBase64(newKey));
      }

      this.activeKey = newKey;
      await this.persistVault();
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message || '修改失败' };
    }
  }

  // ==========================================================================
  // CRUD
  // ==========================================================================

  async addItem(input: {
    title: string;
    category: VaultCategory;
    username: string;
    password: string;
    secondaryContact: string;
    url: string;
    notes: string;
    isPinned: boolean;
  }): Promise<VaultItem> {
    const now = new Date().toISOString();
    const item: VaultItem = {
      id: await generateUUID(),
      title: input.title,
      category: input.category,
      username: input.username,
      password: input.password,
      secondaryContact: input.secondaryContact,
      url: input.url,
      notes: input.notes,
      isPinned: input.isPinned,
      createdAt: now,
      updatedAt: now,
    };
    this.items.unshift(item);
    await this.persistVault();
    return item;
  }

  async updateItem(updated: VaultItem): Promise<void> {
    const idx = this.items.findIndex((x) => x.id === updated.id);
    if (idx === -1) return;
    this.items[idx] = {
      ...updated,
      updatedAt: new Date().toISOString(),
    };
    await this.persistVault();
  }

  async deleteItem(id: string): Promise<void> {
    this.items = this.items.filter((x) => x.id !== id);
    await this.persistVault();
  }

  async togglePin(id: string): Promise<void> {
    const idx = this.items.findIndex((x) => x.id === id);
    if (idx === -1) return;
    this.items[idx] = {
      ...this.items[idx],
      isPinned: !this.items[idx].isPinned,
      updatedAt: new Date().toISOString(),
    };
    await this.persistVault();
  }

  // ==========================================================================
  // Local Encrypted Persistence
  // ==========================================================================

  private async persistVault(): Promise<void> {
    if (!this.activeKey) return;
    const plaintext = utf8ToBytes(JSON.stringify(this.items));
    const encrypted = await encryptAesGcm(plaintext, this.activeKey);
    wx.setStorageSync(STORAGE_KEYS.vaultCiphertext, bytesToBase64(encrypted));
  }

  private loadVault(): void {
    if (!this.activeKey) return;
    const raw = wx.getStorageSync(STORAGE_KEYS.vaultCiphertext);
    if (!raw || typeof raw !== 'string') {
      this.items = [];
      return;
    }
    const encrypted = base64ToBytes(raw);
    const plaintext = decryptAesGcm(encrypted, this.activeKey);
    const parsed = JSON.parse(bytesToUtf8(plaintext));
    this.items = Array.isArray(parsed) ? parsed : [];
  }

  // ==========================================================================
  // Encrypted .locker Backup (100% compatible with Locker iOS)
  // ==========================================================================

  async exportBackupJSON(password: string): Promise<{ filename: string; content: string }> {
    const salt = await randomBytes(16);
    const key = deriveKey(password, salt);
    const plaintext = utf8ToBytes(JSON.stringify(this.items));
    const ciphertext = await encryptAesGcm(plaintext, key);

    const envelope: EncryptedBackupEnvelope = {
      version: 1,
      exportedAt: new Date().toISOString(),
      salt: bytesToBase64(salt),
      ciphertext: bytesToBase64(ciphertext),
    };

    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
    return {
      filename: `Locker-Backup-${stamp}.locker`,
      content: JSON.stringify(envelope),
    };
  }

  async importBackupJSON(jsonText: string, password: string): Promise<{ added: number; updated: number }> {
    let envelope: EncryptedBackupEnvelope;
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
    const key = deriveKey(password, salt);
    const plaintext = decryptAesGcm(ciphertext, key);
    const imported: VaultItem[] = JSON.parse(bytesToUtf8(plaintext));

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

    await this.persistVault();
    return { added, updated };
  }
}

export const vaultStore = new VaultStore();
