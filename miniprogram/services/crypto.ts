/**
 * Zero-dependency pure TypeScript cryptography module.
 * Byte-for-byte compatible with Locker iOS (CryptoKit AES-256-GCM + CommonCrypto PBKDF2-HMAC-SHA256).
 */

export const PBKDF2_ITERATIONS = 120_000;
const AES_GCM_NONCE_LEN = 12;
const AES_GCM_TAG_LEN = 16;

// ============================================================================
// UTF-8 & Base64 helpers (no browser/node globals required)
// ============================================================================

export function utf8ToBytes(str: string): Uint8Array {
  const bytes: number[] = [];
  for (let i = 0; i < str.length; i++) {
    let code = str.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff && i + 1 < str.length) {
      const next = str.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        code = 0x10000 + ((code - 0xd800) << 10) + (next - 0xdc00);
        i++;
      }
    }
    if (code < 0x80) {
      bytes.push(code);
    } else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code < 0x10000) {
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    } else {
      bytes.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 0x3f),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f)
      );
    }
  }
  return new Uint8Array(bytes);
}

export function bytesToUtf8(bytes: Uint8Array): string {
  const chars: string[] = [];
  let i = 0;
  while (i < bytes.length) {
    const b0 = bytes[i++];
    if (b0 < 0x80) {
      chars.push(String.fromCharCode(b0));
    } else if ((b0 & 0xe0) === 0xc0) {
      const b1 = bytes[i++] & 0x3f;
      chars.push(String.fromCharCode(((b0 & 0x1f) << 6) | b1));
    } else if ((b0 & 0xf0) === 0xe0) {
      const b1 = bytes[i++] & 0x3f;
      const b2 = bytes[i++] & 0x3f;
      chars.push(String.fromCharCode(((b0 & 0x0f) << 12) | (b1 << 6) | b2));
    } else {
      const b1 = bytes[i++] & 0x3f;
      const b2 = bytes[i++] & 0x3f;
      const b3 = bytes[i++] & 0x3f;
      const cp = (((b0 & 0x07) << 18) | (b1 << 12) | (b2 << 6) | b3) - 0x10000;
      chars.push(String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff)));
    }
  }
  return chars.join('');
}

const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64_LOOKUP = new Uint8Array(256).fill(255);
for (let i = 0; i < B64_CHARS.length; i++) {
  B64_LOOKUP[B64_CHARS.charCodeAt(i)] = i;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const has1 = i + 1 < bytes.length;
    const has2 = i + 2 < bytes.length;
    const b1 = has1 ? bytes[i + 1] : 0;
    const b2 = has2 ? bytes[i + 2] : 0;

    out += B64_CHARS[b0 >> 2];
    out += B64_CHARS[((b0 & 3) << 4) | (b1 >> 4)];
    out += has1 ? B64_CHARS[((b1 & 15) << 2) | (b2 >> 6)] : '=';
    out += has2 ? B64_CHARS[b2 & 63] : '=';
  }
  return out;
}

export function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.replace(/[\r\n\s]/g, '');
  if (clean.length % 4 !== 0) {
    throw new Error('无效的 Base64 数据');
  }
  let pad = 0;
  if (clean.endsWith('==')) pad = 2;
  else if (clean.endsWith('=')) pad = 1;

  const outLen = (clean.length / 4) * 3 - pad;
  const out = new Uint8Array(outLen);
  let pos = 0;

  for (let i = 0; i < clean.length; i += 4) {
    const c0 = B64_LOOKUP[clean.charCodeAt(i)];
    const c1 = B64_LOOKUP[clean.charCodeAt(i + 1)];
    const c2 = clean[i + 2] === '=' ? 0 : B64_LOOKUP[clean.charCodeAt(i + 2)];
    const c3 = clean[i + 3] === '=' ? 0 : B64_LOOKUP[clean.charCodeAt(i + 3)];
    if (c0 === 255 || c1 === 255 || c2 === 255 || c3 === 255) {
      throw new Error('无效的 Base64 字符');
    }
    const triple = (c0 << 18) | (c1 << 12) | (c2 << 6) | c3;
    if (pos < outLen) out[pos++] = (triple >> 16) & 0xff;
    if (pos < outLen) out[pos++] = (triple >> 8) & 0xff;
    if (pos < outLen) out[pos++] = triple & 0xff;
  }
  return out;
}

export function equalBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

// ============================================================================
// Cryptographically Secure Random Bytes
// ============================================================================

export function randomBytes(length: number): Promise<Uint8Array> {
  return new Promise((resolve) => {
    if (typeof wx !== 'undefined' && typeof wx.getRandomValues === 'function') {
      wx.getRandomValues({
        length,
        success: (res) => resolve(new Uint8Array(res.randomValues)),
        fail: () => resolve(fallbackRandomBytes(length)),
      });
      return;
    }
    resolve(fallbackRandomBytes(length));
  });
}

function fallbackRandomBytes(length: number): Uint8Array {
  const buf = new Uint8Array(length);
  const g: any = typeof globalThis !== 'undefined' ? globalThis : {};
  if (g.crypto && typeof g.crypto.getRandomValues === 'function') {
    g.crypto.getRandomValues(buf);
    return buf;
  }
  // Last-resort entropy mix (only on very old runtimes without getRandomValues)
  const seed = utf8ToBytes(`${Date.now()}-${Math.random()}-${Math.random()}`);
  let block = sha256(seed);
  let offset = 0;
  while (offset < length) {
    const take = Math.min(block.length, length - offset);
    buf.set(block.subarray(0, take), offset);
    offset += take;
    block = sha256(block);
  }
  return buf;
}

export async function generateUUID(): Promise<string> {
  const b = await randomBytes(16);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const hex: string[] = [];
  for (let i = 0; i < 16; i++) {
    hex.push(b[i].toString(16).padStart(2, '0'));
  }
  return `${hex.slice(0, 4).join('')}-${hex.slice(4, 6).join('')}-${hex.slice(6, 8).join('')}-${hex.slice(8, 10).join('')}-${hex.slice(10, 16).join('')}`.toUpperCase();
}

// ============================================================================
// SHA-256 (FIPS 180-4) + Fast Precomputed-State HMAC / PBKDF2-SHA256
// ============================================================================

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

const SHA256_INIT = new Uint32Array([
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
  0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
]);

const SHA256_W = new Uint32Array(64);

function sha256Compress(state: Uint32Array, block: Uint8Array, offset: number): void {
  const W = SHA256_W;
  for (let i = 0; i < 16; i++) {
    const j = offset + i * 4;
    W[i] = ((block[j] << 24) | (block[j + 1] << 16) | (block[j + 2] << 8) | block[j + 3]) >>> 0;
  }
  for (let i = 16; i < 64; i++) {
    const s0 = ((W[i - 15] >>> 7) | (W[i - 15] << 25)) ^ ((W[i - 15] >>> 18) | (W[i - 15] << 14)) ^ (W[i - 15] >>> 3);
    const s1 = ((W[i - 2] >>> 17) | (W[i - 2] << 15)) ^ ((W[i - 2] >>> 19) | (W[i - 2] << 13)) ^ (W[i - 2] >>> 10);
    W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
  }

  let a = state[0];
  let b = state[1];
  let c = state[2];
  let d = state[3];
  let e = state[4];
  let f = state[5];
  let g = state[6];
  let h = state[7];

  for (let i = 0; i < 64; i++) {
    const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
    const ch = (e & f) ^ (~e & g);
    const temp1 = (h + S1 + ch + SHA256_K[i] + W[i]) >>> 0;
    const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
    const maj = (a & b) ^ (a & c) ^ (b & c);
    const temp2 = (S0 + maj) >>> 0;

    h = g;
    g = f;
    f = e;
    e = (d + temp1) >>> 0;
    d = c;
    c = b;
    b = a;
    a = (temp1 + temp2) >>> 0;
  }

  state[0] = (state[0] + a) >>> 0;
  state[1] = (state[1] + b) >>> 0;
  state[2] = (state[2] + c) >>> 0;
  state[3] = (state[3] + d) >>> 0;
  state[4] = (state[4] + e) >>> 0;
  state[5] = (state[5] + f) >>> 0;
  state[6] = (state[6] + g) >>> 0;
  state[7] = (state[7] + h) >>> 0;
}

export function sha256(data: Uint8Array): Uint8Array {
  const state = new Uint32Array(SHA256_INIT);
  const fullBlocks = Math.floor(data.length / 64) * 64;
  for (let off = 0; off < fullBlocks; off += 64) {
    sha256Compress(state, data, off);
  }

  const rem = data.length - fullBlocks;
  const padLen = rem < 56 ? 64 : 128;
  const tail = new Uint8Array(padLen);
  tail.set(data.subarray(fullBlocks), 0);
  tail[rem] = 0x80;

  const bitLenHi = Math.floor((data.length * 8) / 0x100000000);
  const bitLenLo = (data.length * 8) >>> 0;
  tail[padLen - 8] = (bitLenHi >>> 24) & 0xff;
  tail[padLen - 7] = (bitLenHi >>> 16) & 0xff;
  tail[padLen - 6] = (bitLenHi >>> 8) & 0xff;
  tail[padLen - 5] = bitLenHi & 0xff;
  tail[padLen - 4] = (bitLenLo >>> 24) & 0xff;
  tail[padLen - 3] = (bitLenLo >>> 16) & 0xff;
  tail[padLen - 2] = (bitLenLo >>> 8) & 0xff;
  tail[padLen - 1] = bitLenLo & 0xff;

  for (let off = 0; off < padLen; off += 64) {
    sha256Compress(state, tail, off);
  }

  const out = new Uint8Array(32);
  for (let i = 0; i < 8; i++) {
    out[i * 4] = (state[i] >>> 24) & 0xff;
    out[i * 4 + 1] = (state[i] >>> 16) & 0xff;
    out[i * 4 + 2] = (state[i] >>> 8) & 0xff;
    out[i * 4 + 3] = state[i] & 0xff;
  }
  return out;
}

export function deriveKey(password: string, salt: Uint8Array, iterations: number = PBKDF2_ITERATIONS): Uint8Array {
  const pwdBytes = utf8ToBytes(password);
  const keyBlock = new Uint8Array(64);
  if (pwdBytes.length > 64) {
    keyBlock.set(sha256(pwdBytes), 0);
  } else {
    keyBlock.set(pwdBytes, 0);
  }

  // Precompute SHA-256 states after absorbing ipad and opad
  const ipad = new Uint8Array(64);
  const opad = new Uint8Array(64);
  for (let i = 0; i < 64; i++) {
    ipad[i] = keyBlock[i] ^ 0x36;
    opad[i] = keyBlock[i] ^ 0x5c;
  }

  const ipadState = new Uint32Array(SHA256_INIT);
  sha256Compress(ipadState, ipad, 0);
  const opadState = new Uint32Array(SHA256_INIT);
  sha256Compress(opadState, opad, 0);

  // Reusable 64-byte padded blocks for 32-byte messages (inner/outer rounds)
  // Total message length = 64 (pad) + 32 (digest) = 96 bytes = 768 bits = 0x300
  const msgBlock = new Uint8Array(64);
  msgBlock[32] = 0x80;
  msgBlock[62] = 0x03;
  msgBlock[63] = 0x00;

  const state = new Uint32Array(8);

  // U1 = HMAC(password, salt || INT_32_BE(1))
  const saltBlockLen = salt.length + 4;
  const u1Data = new Uint8Array(saltBlockLen);
  u1Data.set(salt, 0);
  u1Data[salt.length] = 0;
  u1Data[salt.length + 1] = 0;
  u1Data[salt.length + 2] = 0;
  u1Data[salt.length + 3] = 1;

  // Inner hash of U1
  state.set(ipadState);
  const full = Math.floor(saltBlockLen / 64) * 64;
  for (let off = 0; off < full; off += 64) {
    sha256Compress(state, u1Data, off);
  }
  const rem = saltBlockLen - full;
  const padLen = rem < 56 ? 64 : 128;
  const tail = new Uint8Array(padLen);
  tail.set(u1Data.subarray(full), 0);
  tail[rem] = 0x80;
  const totalInnerBits = (64 + saltBlockLen) * 8;
  const hi = Math.floor(totalInnerBits / 0x100000000);
  const lo = totalInnerBits >>> 0;
  tail[padLen - 8] = (hi >>> 24) & 0xff;
  tail[padLen - 7] = (hi >>> 16) & 0xff;
  tail[padLen - 6] = (hi >>> 8) & 0xff;
  tail[padLen - 5] = hi & 0xff;
  tail[padLen - 4] = (lo >>> 24) & 0xff;
  tail[padLen - 3] = (lo >>> 16) & 0xff;
  tail[padLen - 2] = (lo >>> 8) & 0xff;
  tail[padLen - 1] = lo & 0xff;
  for (let off = 0; off < padLen; off += 64) {
    sha256Compress(state, tail, off);
  }

  // Outer hash of U1
  for (let i = 0; i < 8; i++) {
    msgBlock[i * 4] = (state[i] >>> 24) & 0xff;
    msgBlock[i * 4 + 1] = (state[i] >>> 16) & 0xff;
    msgBlock[i * 4 + 2] = (state[i] >>> 8) & 0xff;
    msgBlock[i * 4 + 3] = state[i] & 0xff;
  }
  state.set(opadState);
  sha256Compress(state, msgBlock, 0);

  const acc = new Uint32Array(state);

  // Iterations 2..iterations (zero allocations in hot loop)
  for (let iter = 1; iter < iterations; iter++) {
    for (let i = 0; i < 8; i++) {
      msgBlock[i * 4] = (state[i] >>> 24) & 0xff;
      msgBlock[i * 4 + 1] = (state[i] >>> 16) & 0xff;
      msgBlock[i * 4 + 2] = (state[i] >>> 8) & 0xff;
      msgBlock[i * 4 + 3] = state[i] & 0xff;
    }
    state.set(ipadState);
    sha256Compress(state, msgBlock, 0);

    for (let i = 0; i < 8; i++) {
      msgBlock[i * 4] = (state[i] >>> 24) & 0xff;
      msgBlock[i * 4 + 1] = (state[i] >>> 16) & 0xff;
      msgBlock[i * 4 + 2] = (state[i] >>> 8) & 0xff;
      msgBlock[i * 4 + 3] = state[i] & 0xff;
    }
    state.set(opadState);
    sha256Compress(state, msgBlock, 0);

    acc[0] ^= state[0];
    acc[1] ^= state[1];
    acc[2] ^= state[2];
    acc[3] ^= state[3];
    acc[4] ^= state[4];
    acc[5] ^= state[5];
    acc[6] ^= state[6];
    acc[7] ^= state[7];
  }

  const out = new Uint8Array(32);
  for (let i = 0; i < 8; i++) {
    out[i * 4] = (acc[i] >>> 24) & 0xff;
    out[i * 4 + 1] = (acc[i] >>> 16) & 0xff;
    out[i * 4 + 2] = (acc[i] >>> 8) & 0xff;
    out[i * 4 + 3] = acc[i] & 0xff;
  }
  return out;
}

export function keyVerifier(key: Uint8Array): Uint8Array {
  return sha256(key);
}

// ============================================================================
// AES-256 (FIPS 197) + GCM (NIST SP 800-38D)
// ============================================================================

const SBOX = new Uint8Array([
  0x63, 0x7c, 0x77, 0x7b, 0xf2, 0x6b, 0x6f, 0xc5, 0x30, 0x01, 0x67, 0x2b, 0xfe, 0xd7, 0xab, 0x76,
  0xca, 0x82, 0xc9, 0x7d, 0xfa, 0x59, 0x47, 0xf0, 0xad, 0xd4, 0xa2, 0xaf, 0x9c, 0xa4, 0x72, 0xc0,
  0xb7, 0xfd, 0x93, 0x26, 0x36, 0x3f, 0xf7, 0xcc, 0x34, 0xa5, 0xe5, 0xf1, 0x71, 0xd8, 0x31, 0x15,
  0x04, 0xc7, 0x23, 0xc3, 0x18, 0x96, 0x05, 0x9a, 0x07, 0x12, 0x80, 0xe2, 0xeb, 0x27, 0xb2, 0x75,
  0x09, 0x83, 0x2c, 0x1a, 0x1b, 0x6e, 0x5a, 0xa0, 0x52, 0x3b, 0xd6, 0xb3, 0x29, 0xe3, 0x2f, 0x84,
  0x53, 0xd1, 0x00, 0xed, 0x20, 0xfc, 0xb1, 0x5b, 0x6a, 0xcb, 0xbe, 0x39, 0x4a, 0x4c, 0x58, 0xcf,
  0xd0, 0xef, 0xaa, 0xfb, 0x43, 0x4d, 0x33, 0x85, 0x45, 0xf9, 0x02, 0x7f, 0x50, 0x3c, 0x9f, 0xa8,
  0x51, 0xa3, 0x40, 0x8f, 0x92, 0x9d, 0x38, 0xf5, 0xbc, 0xb6, 0xda, 0x21, 0x10, 0xff, 0xf3, 0xd2,
  0xcd, 0x0c, 0x13, 0xec, 0x5f, 0x97, 0x44, 0x17, 0xc4, 0xa7, 0x7e, 0x3d, 0x64, 0x5d, 0x19, 0x73,
  0x60, 0x81, 0x4f, 0xdc, 0x22, 0x2a, 0x90, 0x88, 0x46, 0xee, 0xb8, 0x14, 0xde, 0x5e, 0x0b, 0xdb,
  0xe0, 0x32, 0x3a, 0x0a, 0x49, 0x06, 0x24, 0x5c, 0xc2, 0xd3, 0xac, 0x62, 0x91, 0x95, 0xe4, 0x79,
  0xe7, 0xc8, 0x37, 0x6d, 0x8d, 0xd5, 0x4e, 0xa9, 0x6c, 0x56, 0xf4, 0xea, 0x65, 0x7a, 0xae, 0x08,
  0xba, 0x78, 0x25, 0x2e, 0x1c, 0xa6, 0xb4, 0xc6, 0xe8, 0xdd, 0x74, 0x1f, 0x4b, 0xbd, 0x8b, 0x8a,
  0x70, 0x3e, 0xb5, 0x66, 0x48, 0x03, 0xf6, 0x0e, 0x61, 0x35, 0x57, 0xb9, 0x86, 0xc1, 0x1d, 0x9e,
  0xe1, 0xf8, 0x98, 0x11, 0x69, 0xd9, 0x8e, 0x94, 0x9b, 0x1e, 0x87, 0xe9, 0xce, 0x55, 0x28, 0xdf,
  0x8c, 0xa1, 0x89, 0x0d, 0xbf, 0xe6, 0x42, 0x68, 0x41, 0x99, 0x2d, 0x0f, 0xb0, 0x54, 0xbb, 0x16,
]);

const RCON = new Uint8Array([0x00, 0x01, 0x02, 0x04, 0x08, 0x10, 0x20, 0x40]);

function xtime(x: number): number {
  return ((x << 1) ^ ((x & 0x80) ? 0x1b : 0)) & 0xff;
}

function aes256ExpandKey(key: Uint8Array): Uint8Array {
  if (key.length !== 32) {
    throw new Error('AES-256 需要 32 字节密钥');
  }
  const rk = new Uint8Array(240); // 15 * 16
  rk.set(key, 0);
  let rconIdx = 1;

  for (let i = 32; i < 240; i += 4) {
    let t0 = rk[i - 4];
    let t1 = rk[i - 3];
    let t2 = rk[i - 2];
    let t3 = rk[i - 1];

    if (i % 32 === 0) {
      const tmp = t0;
      t0 = SBOX[t1] ^ RCON[rconIdx++];
      t1 = SBOX[t2];
      t2 = SBOX[t3];
      t3 = SBOX[tmp];
    } else if (i % 32 === 16) {
      t0 = SBOX[t0];
      t1 = SBOX[t1];
      t2 = SBOX[t2];
      t3 = SBOX[t3];
    }

    rk[i] = rk[i - 32] ^ t0;
    rk[i + 1] = rk[i - 31] ^ t1;
    rk[i + 2] = rk[i - 30] ^ t2;
    rk[i + 3] = rk[i - 29] ^ t3;
  }
  return rk;
}

function aes256EncryptBlock(input: Uint8Array, rk: Uint8Array, out: Uint8Array): void {
  const s = new Uint8Array(16);
  for (let i = 0; i < 16; i++) s[i] = input[i] ^ rk[i];

  for (let round = 1; round <= 14; round++) {
    // SubBytes + ShiftRows
    const b0 = SBOX[s[0]];
    const b1 = SBOX[s[5]];
    const b2 = SBOX[s[10]];
    const b3 = SBOX[s[15]];

    const b4 = SBOX[s[4]];
    const b5 = SBOX[s[9]];
    const b6 = SBOX[s[14]];
    const b7 = SBOX[s[3]];

    const b8 = SBOX[s[8]];
    const b9 = SBOX[s[13]];
    const b10 = SBOX[s[2]];
    const b11 = SBOX[s[7]];

    const b12 = SBOX[s[12]];
    const b13 = SBOX[s[1]];
    const b14 = SBOX[s[6]];
    const b15 = SBOX[s[11]];

    const rOff = round * 16;
    if (round < 14) {
      // MixColumns + AddRoundKey
      const cols = [
        [b0, b1, b2, b3],
        [b4, b5, b6, b7],
        [b8, b9, b10, b11],
        [b12, b13, b14, b15],
      ];
      for (let c = 0; c < 4; c++) {
        const [a0, a1, a2, a3] = cols[c];
        const t = a0 ^ a1 ^ a2 ^ a3;
        const base = c * 4;
        s[base] = a0 ^ t ^ xtime(a0 ^ a1) ^ rk[rOff + base];
        s[base + 1] = a1 ^ t ^ xtime(a1 ^ a2) ^ rk[rOff + base + 1];
        s[base + 2] = a2 ^ t ^ xtime(a2 ^ a3) ^ rk[rOff + base + 2];
        s[base + 3] = a3 ^ t ^ xtime(a3 ^ a0) ^ rk[rOff + base + 3];
      }
    } else {
      // Final round (no MixColumns)
      const finalBytes = [b0, b1, b2, b3, b4, b5, b6, b7, b8, b9, b10, b11, b12, b13, b14, b15];
      for (let i = 0; i < 16; i++) {
        out[i] = finalBytes[i] ^ rk[rOff + i];
      }
    }
  }
}

function gfMul128(X: Uint8Array, Y: Uint8Array): Uint8Array {
  const Z = new Uint8Array(16);
  const V = new Uint8Array(Y);

  for (let i = 0; i < 128; i++) {
    const bit = (X[i >> 3] >> (7 - (i & 7))) & 1;
    if (bit) {
      for (let j = 0; j < 16; j++) Z[j] ^= V[j];
    }
    const lsb = V[15] & 1;
    for (let j = 15; j > 0; j--) {
      V[j] = (V[j] >> 1) | ((V[j - 1] & 1) << 7);
    }
    V[0] >>= 1;
    if (lsb) V[0] ^= 0xe1;
  }
  return Z;
}

function ghash(H: Uint8Array, ciphertext: Uint8Array): Uint8Array {
  let Y = new Uint8Array(16);
  const block = new Uint8Array(16);

  for (let off = 0; off < ciphertext.length; off += 16) {
    block.fill(0);
    const len = Math.min(16, ciphertext.length - off);
    for (let i = 0; i < len; i++) {
      block[i] = ciphertext[off + i];
    }
    for (let i = 0; i < 16; i++) Y[i] ^= block[i];
    Y = gfMul128(Y, H);
  }

  // Length block: len(AAD)=0 (64-bit), len(C) in bits (64-bit big-endian)
  block.fill(0);
  const bitLenHi = Math.floor((ciphertext.length * 8) / 0x100000000);
  const bitLenLo = (ciphertext.length * 8) >>> 0;
  block[8] = (bitLenHi >>> 24) & 0xff;
  block[9] = (bitLenHi >>> 16) & 0xff;
  block[10] = (bitLenHi >>> 8) & 0xff;
  block[11] = bitLenHi & 0xff;
  block[12] = (bitLenLo >>> 24) & 0xff;
  block[13] = (bitLenLo >>> 16) & 0xff;
  block[14] = (bitLenLo >>> 8) & 0xff;
  block[15] = bitLenLo & 0xff;

  for (let i = 0; i < 16; i++) Y[i] ^= block[i];
  return gfMul128(Y, H);
}

function inc32(counter: Uint8Array): void {
  for (let i = 15; i >= 12; i--) {
    counter[i] = (counter[i] + 1) & 0xff;
    if (counter[i] !== 0) break;
  }
}

export async function encryptAesGcm(plaintext: Uint8Array, key: Uint8Array, fixedNonce?: Uint8Array): Promise<Uint8Array> {
  const rk = aes256ExpandKey(key);
  const nonce = fixedNonce ? new Uint8Array(fixedNonce) : await randomBytes(AES_GCM_NONCE_LEN);
  if (nonce.length !== AES_GCM_NONCE_LEN) {
    throw new Error('AES-GCM nonce 必须为 12 字节');
  }

  const H = new Uint8Array(16);
  aes256EncryptBlock(new Uint8Array(16), rk, H);

  const j0 = new Uint8Array(16);
  j0.set(nonce, 0);
  j0[15] = 1;

  const counter = new Uint8Array(j0);
  const ciphertext = new Uint8Array(plaintext.length);
  const keystream = new Uint8Array(16);

  for (let off = 0; off < plaintext.length; off += 16) {
    inc32(counter);
    aes256EncryptBlock(counter, rk, keystream);
    const len = Math.min(16, plaintext.length - off);
    for (let i = 0; i < len; i++) {
      ciphertext[off + i] = plaintext[off + i] ^ keystream[i];
    }
  }

  const s = ghash(H, ciphertext);
  const tagMask = new Uint8Array(16);
  aes256EncryptBlock(j0, rk, tagMask);
  const tag = new Uint8Array(16);
  for (let i = 0; i < 16; i++) {
    tag[i] = s[i] ^ tagMask[i];
  }

  // Combined format matching Swift CryptoKit: nonce (12) || ciphertext || tag (16)
  const combined = new Uint8Array(AES_GCM_NONCE_LEN + ciphertext.length + AES_GCM_TAG_LEN);
  combined.set(nonce, 0);
  combined.set(ciphertext, AES_GCM_NONCE_LEN);
  combined.set(tag, AES_GCM_NONCE_LEN + ciphertext.length);
  return combined;
}

export function decryptAesGcm(combined: Uint8Array, key: Uint8Array): Uint8Array {
  if (combined.length < AES_GCM_NONCE_LEN + AES_GCM_TAG_LEN) {
    throw new Error('密文数据不完整');
  }
  const rk = aes256ExpandKey(key);
  const nonce = combined.subarray(0, AES_GCM_NONCE_LEN);
  const ciphertext = combined.subarray(AES_GCM_NONCE_LEN, combined.length - AES_GCM_TAG_LEN);
  const receivedTag = combined.subarray(combined.length - AES_GCM_TAG_LEN);

  const H = new Uint8Array(16);
  aes256EncryptBlock(new Uint8Array(16), rk, H);

  const j0 = new Uint8Array(16);
  j0.set(nonce, 0);
  j0[15] = 1;

  // Verify authentication tag BEFORE decrypting
  const s = ghash(H, ciphertext);
  const tagMask = new Uint8Array(16);
  aes256EncryptBlock(j0, rk, tagMask);
  const expectedTag = new Uint8Array(16);
  for (let i = 0; i < 16; i++) {
    expectedTag[i] = s[i] ^ tagMask[i];
  }

  if (!equalBytes(expectedTag, receivedTag)) {
    throw new Error('密码错误或数据已损坏');
  }

  const counter = new Uint8Array(j0);
  const plaintext = new Uint8Array(ciphertext.length);
  const keystream = new Uint8Array(16);

  for (let off = 0; off < ciphertext.length; off += 16) {
    inc32(counter);
    aes256EncryptBlock(counter, rk, keystream);
    const len = Math.min(16, ciphertext.length - off);
    for (let i = 0; i < len; i++) {
      plaintext[off + i] = ciphertext[off + i] ^ keystream[i];
    }
  }

  return plaintext;
}
