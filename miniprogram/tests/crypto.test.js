const assert = require('node:assert/strict');
const nodeCrypto = require('node:crypto');
const {
  base64ToBytes,
  bytesToBase64,
  bytesToUtf8,
  decryptAesGcm,
  deriveKey,
  encryptAesGcm,
  PBKDF2_ITERATIONS,
  sha256,
  utf8ToBytes,
} = require('../services/crypto');
const { evaluatePasswordStrength, generatePassword } = require('../services/password-generator');

async function main() {
  const sample = utf8ToBytes('Locker 密码库测试 🔐 1234567890');
  const ourSha = sha256(sample);
  const refSha = new Uint8Array(nodeCrypto.createHash('sha256').update(sample).digest());
  assert.deepEqual(ourSha, refSha, 'SHA-256 mismatch');
  console.log('✓ SHA-256 matches Node crypto');

  const password = 'MySuperSecret主密码!@#';
  const salt = new Uint8Array(nodeCrypto.randomBytes(16));
  const t0 = performance.now();
  const ourKey = deriveKey(password, salt, PBKDF2_ITERATIONS);
  const elapsed = (performance.now() - t0).toFixed(1);
  const refKey = new Uint8Array(
    nodeCrypto.pbkdf2Sync(Buffer.from(password, 'utf8'), salt, PBKDF2_ITERATIONS, 32, 'sha256')
  );
  assert.deepEqual(ourKey, refKey, 'PBKDF2-SHA256 mismatch');
  console.log(`✓ PBKDF2-SHA256 (${PBKDF2_ITERATIONS} iters) matches Node crypto in ${elapsed} ms`);

  const payload = JSON.stringify([
    {
      id: '11111111-2222-3333-4444-555555555555',
      title: 'Gmail 主邮箱',
      category: '邮箱',
      username: 'alex@gmail.com',
      password: 'K9!mP#xQ2vL8@zR',
      secondaryContact: '',
      url: 'https://mail.google.com',
      notes: '包含中文与 emoji 🔐',
      isPinned: true,
      createdAt: '2026-12-12T10:00:00Z',
      updatedAt: '2026-12-12T10:00:00Z',
    },
  ]);

  const ourCombined = await encryptAesGcm(utf8ToBytes(payload), ourKey);
  const nonce = ourCombined.subarray(0, 12);
  const ct = ourCombined.subarray(12, ourCombined.length - 16);
  const tag = ourCombined.subarray(ourCombined.length - 16);
  const decipher = nodeCrypto.createDecipheriv('aes-256-gcm', refKey, nonce);
  decipher.setAuthTag(tag);
  const nodeDecrypted = Buffer.concat([decipher.update(ct), decipher.final()]).toString('utf8');
  assert.equal(nodeDecrypted, payload);
  console.log('✓ Our AES-256-GCM encrypt -> Node decrypt matches');

  const iosNonce = nodeCrypto.randomBytes(12);
  const cipher = nodeCrypto.createCipheriv('aes-256-gcm', refKey, iosNonce);
  const iosCt = Buffer.concat([cipher.update(Buffer.from(payload, 'utf8')), cipher.final()]);
  const iosTag = cipher.getAuthTag();
  const iosCombined = new Uint8Array(Buffer.concat([iosNonce, iosCt, iosTag]));
  const ourDecrypted = bytesToUtf8(decryptAesGcm(base64ToBytes(bytesToBase64(iosCombined)), ourKey));
  assert.equal(ourDecrypted, payload);
  console.log('✓ Node/iOS AES-256-GCM encrypt -> Our decrypt matches');

  const tampered = new Uint8Array(iosCombined);
  tampered[15] ^= 0x01;
  assert.throws(() => decryptAesGcm(tampered, ourKey), /密码错误或数据已损坏/);
  console.log('✓ Tampered ciphertext rejected');

  const generated = await generatePassword({ length: 20 });
  assert.equal(generated.length, 20);
  const strength = evaluatePasswordStrength(generated);
  assert.equal(strength.label, '极强');
  console.log(`✓ Password generator & evaluator OK (${generated} -> ${strength.label})`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
