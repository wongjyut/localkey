const {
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
} = require('./crypto');
const monitor = require('./monitor');

const STORAGE_KEYS = {
  masterSalt: 'locker.master_salt',
  masterVerifier: 'locker.master_verifier',
  vaultCiphertext: 'locker.vault_enc',
  biometricKey: 'locker.biometric_vault_key',
  biometricsEnabled: 'locker.biometrics_enabled',
  autoLockSeconds: 'locker.auto_lock_seconds',
  clipboardClearSeconds: 'locker.clipboard_clear_seconds',
};

let items = [];
let activeKey = null;
let unlocked = false;
let backgroundEnteredAt = null;
let prefsLoaded = false;

let biometricsEnabled = true;
let autoLockSeconds = 30;
let clipboardClearSeconds = 30;
let biometricCap = {
  supported: false,
  mode: null,
  label: '生物识别',
};

function setStoredString(key, value) {
  try {
    wx.setStorageSync(key, value);
  } catch (err) {
    monitor.error('Storage', 'setStorageSync(' + key + ') failed', err);
  }
}

function getStoredString(key) {
  try {
    const val = wx.getStorageSync(key);
    return typeof val === 'string' && val ? val : null;
  } catch (err) {
    monitor.error('Storage', 'getStorageSync(' + key + ') failed', err);
    return null;
  }
}

function removeStoredKey(key) {
  try {
    wx.removeStorageSync(key);
  } catch (err) {
    monitor.warn('Storage', 'removeStorageSync(' + key + ') failed', err);
  }
}

function ensurePreferencesLoaded() {
  if (prefsLoaded) return;
  prefsLoaded = true;
  try {
    const bio = wx.getStorageSync(STORAGE_KEYS.biometricsEnabled);
    biometricsEnabled = typeof bio === 'boolean' ? bio : true;

    const lock = wx.getStorageSync(STORAGE_KEYS.autoLockSeconds);
    autoLockSeconds = typeof lock === 'number' ? lock : 30;

    const clip = wx.getStorageSync(STORAGE_KEYS.clipboardClearSeconds);
    clipboardClearSeconds = typeof clip === 'number' ? clip : 30;
  } catch (err) {
    monitor.warn('VaultStore', 'loadPreferences fallback to defaults', err);
  }
}

async function persistVault() {
  if (!activeKey) return;
  const plaintext = utf8ToBytes(JSON.stringify(items));
  const encrypted = await encryptAesGcm(plaintext, activeKey);
  wx.setStorageSync(STORAGE_KEYS.vaultCiphertext, bytesToBase64(encrypted));
}

function loadVault() {
  if (!activeKey) return;
  const raw = getStoredString(STORAGE_KEYS.vaultCiphertext);
  if (!raw) {
    items = [];
    return;
  }
  const encrypted = base64ToBytes(raw);
  const plaintext = decryptAesGcm(encrypted, activeKey);
  const parsed = JSON.parse(bytesToUtf8(plaintext));
  items = Array.isArray(parsed) ? parsed : [];
}

const vaultStore = {
  get isSetupComplete() {
    try {
      const salt = wx.getStorageSync(STORAGE_KEYS.masterSalt);
      const verifier = wx.getStorageSync(STORAGE_KEYS.masterVerifier);
      return Boolean(salt && verifier);
    } catch (err) {
      monitor.error('VaultStore', 'isSetupComplete check failed', err);
      return false;
    }
  },

  get isUnlocked() {
    return unlocked && activeKey !== null;
  },

  getItems() {
    return items.slice();
  },

  getItemById(id) {
    return items.find((item) => item.id === id);
  },

  getBiometricsEnabled() {
    ensurePreferencesLoaded();
    return biometricsEnabled;
  },

  getAutoLockSeconds() {
    ensurePreferencesLoaded();
    return autoLockSeconds;
  },

  getClipboardClearSeconds() {
    ensurePreferencesLoaded();
    return clipboardClearSeconds;
  },

  getBiometricCapability() {
    return biometricCap;
  },

  async setBiometricsEnabled(enabled) {
    ensurePreferencesLoaded();
    biometricsEnabled = enabled;
    wx.setStorageSync(STORAGE_KEYS.biometricsEnabled, enabled);
    if (enabled && activeKey) {
      setStoredString(STORAGE_KEYS.biometricKey, bytesToBase64(activeKey));
    } else if (!enabled) {
      removeStoredKey(STORAGE_KEYS.biometricKey);
    }
  },

  setAutoLockSeconds(seconds) {
    ensurePreferencesLoaded();
    autoLockSeconds = seconds;
    wx.setStorageSync(STORAGE_KEYS.autoLockSeconds, seconds);
  },

  setClipboardClearSeconds(seconds) {
    ensurePreferencesLoaded();
    clipboardClearSeconds = seconds;
    wx.setStorageSync(STORAGE_KEYS.clipboardClearSeconds, seconds);
  },

  detectBiometrics() {
    return new Promise((resolve) => {
      if (typeof wx.checkIsSupportSoterAuthentication !== 'function') {
        biometricCap = { supported: false, mode: null, label: '生物识别' };
        resolve(biometricCap);
        return;
      }
      wx.checkIsSupportSoterAuthentication({
        success(res) {
          const modes = (res && res.supportMode) || [];
          if (modes.indexOf('facial') !== -1) {
            biometricCap = { supported: true, mode: 'facial', label: '面容 ID' };
          } else if (modes.indexOf('fingerPrint') !== -1) {
            biometricCap = { supported: true, mode: 'fingerPrint', label: '指纹解锁' };
          } else {
            biometricCap = { supported: false, mode: null, label: '生物识别' };
          }
          monitor.log('SOTER', 'detected: ' + (biometricCap.mode || 'none'));
          resolve(biometricCap);
        },
        fail(err) {
          monitor.warn('SOTER', 'checkIsSupportSoterAuthentication failed', err);
          biometricCap = { supported: false, mode: null, label: '生物识别' };
          resolve(biometricCap);
        },
      });
    });
  },

  async hasBiometricKeyStored() {
    return Boolean(getStoredString(STORAGE_KEYS.biometricKey));
  },

  async setupMasterPassword(password) {
    ensurePreferencesLoaded();
    const trimmed = String(password || '').trim();
    if (trimmed.length < 4) {
      return { ok: false, error: '主密码至少需要 4 位' };
    }

    try {
      const t0 = Date.now();
      const salt = await randomBytes(16);
      const key = deriveKey(trimmed, salt);
      const verifier = keyVerifier(key);
      monitor.log('Crypto', 'setupMasterPassword derived in ' + (Date.now() - t0) + 'ms');

      wx.setStorageSync(STORAGE_KEYS.masterSalt, bytesToBase64(salt));
      wx.setStorageSync(STORAGE_KEYS.masterVerifier, bytesToBase64(verifier));

      if (biometricsEnabled) {
        setStoredString(STORAGE_KEYS.biometricKey, bytesToBase64(key));
      }

      activeKey = key;
      items = [];
      await persistVault();
      unlocked = true;
      return { ok: true };
    } catch (err) {
      monitor.error('VaultStore', 'setupMasterPassword failed', err);
      return { ok: false, error: (err && err.message) || '初始化失败' };
    }
  },

  async unlockWithPassword(password) {
    ensurePreferencesLoaded();
    const saltB64 = getStoredString(STORAGE_KEYS.masterSalt);
    const verifierB64 = getStoredString(STORAGE_KEYS.masterVerifier);
    if (!saltB64 || !verifierB64) {
      return { ok: false, error: '未找到主密钥配置' };
    }

    try {
      const t0 = Date.now();
      const salt = base64ToBytes(saltB64);
      const expectedVerifier = base64ToBytes(verifierB64);
      const key = deriveKey(password, salt);
      const actualVerifier = keyVerifier(key);
      monitor.log('Crypto', 'unlockWithPassword derived in ' + (Date.now() - t0) + 'ms');

      if (!equalBytes(actualVerifier, expectedVerifier)) {
        return { ok: false, error: '主密码不正确' };
      }

      activeKey = key;
      if (biometricsEnabled) {
        setStoredString(STORAGE_KEYS.biometricKey, bytesToBase64(key));
      }

      loadVault();
      unlocked = true;
      return { ok: true };
    } catch (err) {
      activeKey = null;
      monitor.error('VaultStore', 'unlockWithPassword failed', err);
      return { ok: false, error: (err && err.message) || '解锁失败' };
    }
  },

  async unlockWithBiometrics() {
    ensurePreferencesLoaded();
    if (!biometricsEnabled || !biometricCap.supported || !biometricCap.mode) {
      return { ok: false, error: '生物识别不可用' };
    }

    const storedKeyB64 = getStoredString(STORAGE_KEYS.biometricKey);
    if (!storedKeyB64) {
      return { ok: false, error: '请先使用主密码解锁一次以启用生物识别' };
    }

    const challengeBytes = await randomBytes(16);
    const challenge = bytesToBase64(challengeBytes);
    const authMode = biometricCap.mode;

    return new Promise((resolve) => {
      wx.startSoterAuthentication({
        requestAuthModes: [authMode],
        challenge: challenge,
        authContent: '解锁 LocalKey 查看你的记录',
        success() {
          try {
            activeKey = base64ToBytes(storedKeyB64);
            loadVault();
            unlocked = true;
            monitor.log('SOTER', 'biometric unlock succeeded');
            resolve({ ok: true });
          } catch (err) {
            activeKey = null;
            monitor.error('SOTER', 'decrypt after biometric failed', err);
            resolve({ ok: false, error: (err && err.message) || '解密失败，请改用主密码' });
          }
        },
        fail(err) {
          monitor.warn('SOTER', 'biometric unlock cancelled or failed', err);
          resolve({ ok: false });
        },
      });
    });
  },

  lock() {
    activeKey = null;
    items = [];
    unlocked = false;
    backgroundEnteredAt = null;
    monitor.log('VaultStore', 'vault locked');
  },

  handleBackgroundTransition() {
    if (!unlocked) return false;
    ensurePreferencesLoaded();
    if (autoLockSeconds === 0) {
      vaultStore.lock();
      return true;
    }
    backgroundEnteredAt = Date.now();
    return false;
  },

  handleForegroundTransition() {
    if (!unlocked || backgroundEnteredAt === null) return false;
    ensurePreferencesLoaded();
    const elapsedSec = (Date.now() - backgroundEnteredAt) / 1000;
    backgroundEnteredAt = null;
    if (elapsedSec >= autoLockSeconds) {
      vaultStore.lock();
      return true;
    }
    return false;
  },

  async changeMasterPassword(current, next) {
    ensurePreferencesLoaded();
    const saltB64 = getStoredString(STORAGE_KEYS.masterSalt);
    const verifierB64 = getStoredString(STORAGE_KEYS.masterVerifier);
    if (!saltB64 || !verifierB64) {
      return { ok: false, error: '主密钥不存在' };
    }
    if (String(next || '').trim().length < 4) {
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

      if (biometricsEnabled) {
        setStoredString(STORAGE_KEYS.biometricKey, bytesToBase64(newKey));
      }

      activeKey = newKey;
      await persistVault();
      monitor.log('VaultStore', 'master password updated');
      return { ok: true };
    } catch (err) {
      monitor.error('VaultStore', 'changeMasterPassword failed', err);
      return { ok: false, error: (err && err.message) || '修改失败' };
    }
  },

  async addItem(input) {
    const now = new Date().toISOString();
    const item = {
      id: await generateUUID(),
      title: input.title,
      category: input.category,
      username: input.username,
      password: input.password,
      secondaryContact: input.secondaryContact,
      url: input.url,
      notes: input.notes,
      isPinned: Boolean(input.isPinned),
      createdAt: now,
      updatedAt: now,
    };
    items.unshift(item);
    await persistVault();
    return item;
  },

  async updateItem(updated) {
    const idx = items.findIndex((x) => x.id === updated.id);
    if (idx === -1) return;
    items[idx] = Object.assign({}, updated, {
      updatedAt: new Date().toISOString(),
    });
    await persistVault();
  },

  async deleteItem(id) {
    items = items.filter((x) => x.id !== id);
    await persistVault();
  },

  async togglePin(id) {
    const idx = items.findIndex((x) => x.id === id);
    if (idx === -1) return;
    items[idx] = Object.assign({}, items[idx], {
      isPinned: !items[idx].isPinned,
      updatedAt: new Date().toISOString(),
    });
    await persistVault();
  },

  async exportBackupJSON(password) {
    const salt = await randomBytes(16);
    const key = deriveKey(password, salt);
    const plaintext = utf8ToBytes(JSON.stringify(items));
    const ciphertext = await encryptAesGcm(plaintext, key);

    const envelope = {
      version: 1,
      exportedAt: new Date().toISOString(),
      salt: bytesToBase64(salt),
      ciphertext: bytesToBase64(ciphertext),
    };

    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const stamp =
      '' +
      now.getFullYear() +
      pad(now.getMonth() + 1) +
      pad(now.getDate()) +
      '-' +
      pad(now.getHours()) +
      pad(now.getMinutes());
    return {
      filename: 'LocalKey-Backup-' + stamp + '.localkey',
      content: JSON.stringify(envelope),
    };
  },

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
    const key = deriveKey(password, salt);
    const plaintext = decryptAesGcm(ciphertext, key);
    const imported = JSON.parse(bytesToUtf8(plaintext));

    if (!Array.isArray(imported)) {
      throw new Error('备份内容解析失败');
    }

    let added = 0;
    let updated = 0;
    for (let i = 0; i < imported.length; i++) {
      const incoming = imported[i];
      const idx = items.findIndex((x) => x.id === incoming.id);
      if (idx >= 0) {
        if (new Date(incoming.updatedAt).getTime() > new Date(items[idx].updatedAt).getTime()) {
          items[idx] = incoming;
          updated++;
        }
      } else {
        items.push(incoming);
        added++;
      }
    }

    await persistVault();
    return { added: added, updated: updated };
  },
};

module.exports = {
  vaultStore: vaultStore,
};
