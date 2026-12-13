/**
 * Web Crypto API module for Locker Chrome Extension.
 * Byte-for-byte compatible with Locker iOS (CryptoKit AES-256-GCM + CommonCrypto PBKDF2-HMAC-SHA256)
 * and Locker WeChat Mini Program.
 */

export const PBKDF2_ITERATIONS = 120000;
export const AES_GCM_NONCE_LEN = 12;
export const AES_GCM_TAG_LEN = 16;

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function utf8ToBytes(str) {
  return encoder.encode(String(str));
}

export function bytesToUtf8(bytes) {
  return decoder.decode(bytes);
}

export function bytesToBase64(bytes) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < arr.length; i += chunkSize) {
    const slice = arr.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function base64ToBytes(b64) {
  const clean = String(b64).replace(/[\r\n\s]/g, '');
  if (clean.length % 4 !== 0) {
    throw new Error('无效的 Base64 数据');
  }
  let binary;
  try {
    binary = atob(clean);
  } catch (_) {
    throw new Error('无效的 Base64 字符');
  }
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function equalBytes(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export function randomBytes(length) {
  const buf = new Uint8Array(length);
  globalThis.crypto.getRandomValues(buf);
  return buf;
}

export function generateUUID() {
  if (typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID().toUpperCase();
  }
  const b = randomBytes(16);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const hex = Array.from(b, (v) => v.toString(16).padStart(2, '0'));
  return `${hex.slice(0, 4).join('')}-${hex.slice(4, 6).join('')}-${hex.slice(6, 8).join('')}-${hex.slice(8, 10).join('')}-${hex.slice(10, 16).join('')}`.toUpperCase();
}

export async function sha256(data) {
  const input = data instanceof Uint8Array ? data : new Uint8Array(data);
  const hashBuf = await globalThis.crypto.subtle.digest('SHA-256', input);
  return new Uint8Array(hashBuf);
}

export async function deriveKey(password, salt, iterations = PBKDF2_ITERATIONS) {
  const pwdBytes = utf8ToBytes(password);
  const saltBytes = salt instanceof Uint8Array ? salt : new Uint8Array(salt);
  const keyMaterial = await globalThis.crypto.subtle.importKey(
    'raw',
    pwdBytes,
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const derivedBits = await globalThis.crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return new Uint8Array(derivedBits);
}

export async function keyVerifier(key) {
  return sha256(key);
}

async function importAesKey(rawKey, usages) {
  const keyBytes = rawKey instanceof Uint8Array ? rawKey : new Uint8Array(rawKey);
  if (keyBytes.length !== 32) {
    throw new Error('AES-256 需要 32 字节密钥');
  }
  return globalThis.crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'AES-GCM' },
    false,
    usages
  );
}

/**
 * Encrypts plaintext using AES-256-GCM.
 * Returns combined bytes: [12-byte nonce][ciphertext][16-byte tag]
 * matching Apple CryptoKit AES.GCM.SealedBox.combined.
 */
export async function encryptAesGcm(plaintext, key, fixedNonce) {
  const plainBytes = plaintext instanceof Uint8Array ? plaintext : new Uint8Array(plaintext);
  const nonce = fixedNonce ? new Uint8Array(fixedNonce) : randomBytes(AES_GCM_NONCE_LEN);
  if (nonce.length !== AES_GCM_NONCE_LEN) {
    throw new Error('AES-GCM nonce 必须为 12 字节');
  }

  const cryptoKey = await importAesKey(key, ['encrypt']);
  const encryptedBuf = await globalThis.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: nonce, tagLength: 128 },
    cryptoKey,
    plainBytes
  );
  const encryptedBytes = new Uint8Array(encryptedBuf);
  const combined = new Uint8Array(AES_GCM_NONCE_LEN + encryptedBytes.length);
  combined.set(nonce, 0);
  combined.set(encryptedBytes, AES_GCM_NONCE_LEN);
  return combined;
}

/**
 * Decrypts [12-byte nonce][ciphertext][16-byte tag] using AES-256-GCM.
 */
export async function decryptAesGcm(combined, key) {
  const bytes = combined instanceof Uint8Array ? combined : new Uint8Array(combined);
  if (bytes.length < AES_GCM_NONCE_LEN + AES_GCM_TAG_LEN) {
    throw new Error('密文数据不完整');
  }
  const nonce = bytes.subarray(0, AES_GCM_NONCE_LEN);
  const cipherAndTag = bytes.subarray(AES_GCM_NONCE_LEN);

  const cryptoKey = await importAesKey(key, ['decrypt']);
  try {
    const plainBuf = await globalThis.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: nonce, tagLength: 128 },
      cryptoKey,
      cipherAndTag
    );
    return new Uint8Array(plainBuf);
  } catch (_) {
    throw new Error('密码错误或数据已损坏');
  }
}
