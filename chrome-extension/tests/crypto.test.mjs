import assert from 'node:assert/strict';
import nodeCrypto from 'node:crypto';
import { createRequire } from 'node:module';
import {
  PBKDF2_ITERATIONS,
  base64ToBytes,
  bytesToBase64,
  bytesToUtf8,
  decryptAesGcm,
  deriveKey,
  encryptAesGcm,
  sha256,
  utf8ToBytes,
} from '../services/crypto.js';
import { evaluatePasswordStrength, generatePassword } from '../services/password-generator.js';
import {
  extractEmailDomain,
  extractHostname,
  getPlatformBadge,
  getRootDomain,
  matchItemToHostname,
} from '../models/vault.js';

const require = createRequire(import.meta.url);
const miniCrypto = require('../../miniprogram/services/crypto.js');
const miniVault = require('../../miniprogram/models/vault.js');

async function main() {
  // 1. SHA-256 parity
  const sample = utf8ToBytes('Locker Chrome 扩展加密测试 🔐 1234567890');
  const extSha = await sha256(sample);
  const miniSha = miniCrypto.sha256(sample);
  const nodeSha = new Uint8Array(nodeCrypto.createHash('sha256').update(sample).digest());
  assert.deepEqual(extSha, nodeSha, 'Web Crypto SHA-256 vs Node mismatch');
  assert.deepEqual(extSha, miniSha, 'Web Crypto SHA-256 vs MiniProgram mismatch');
  console.log('✓ SHA-256 matches Node & MiniProgram');

  // 2. PBKDF2-HMAC-SHA256 (120,000 iters) parity
  const password = 'MySuperSecret主密码!@#';
  const salt = new Uint8Array(nodeCrypto.randomBytes(16));
  const t0 = performance.now();
  const extKey = await deriveKey(password, salt, PBKDF2_ITERATIONS);
  const elapsed = (performance.now() - t0).toFixed(1);
  const miniKey = miniCrypto.deriveKey(password, salt, PBKDF2_ITERATIONS);
  const nodeKey = new Uint8Array(
    nodeCrypto.pbkdf2Sync(Buffer.from(password, 'utf8'), salt, PBKDF2_ITERATIONS, 32, 'sha256')
  );
  assert.deepEqual(extKey, nodeKey, 'PBKDF2 vs Node mismatch');
  assert.deepEqual(extKey, miniKey, 'PBKDF2 vs MiniProgram mismatch');
  console.log(`✓ PBKDF2-SHA256 (${PBKDF2_ITERATIONS} iters) matches Node & MiniProgram in ${elapsed} ms`);

  // 3. Cross-platform AES-256-GCM .locker round-trip
  const payload = JSON.stringify([
    {
      id: '11111111-2222-3333-4444-555555555555',
      title: 'GitHub',
      category: '工作',
      username: 'alex@example.com',
      password: 'K9!mP#xQ2vL8@zR',
      secondaryContact: '',
      url: 'https://github.com/login',
      notes: '包含中文与 emoji 🔐',
      isPinned: true,
      createdAt: '2026-12-13T10:00:00Z',
      updatedAt: '2026-12-13T10:00:00Z',
    },
  ]);

  // Chrome Extension encrypt -> MiniProgram & Node decrypt
  const extCombined = await encryptAesGcm(utf8ToBytes(payload), extKey);
  const miniDecrypted = miniCrypto.bytesToUtf8(miniCrypto.decryptAesGcm(extCombined, miniKey));
  assert.equal(miniDecrypted, payload, 'Extension -> MiniProgram decrypt mismatch');

  const nonce = extCombined.subarray(0, 12);
  const ct = extCombined.subarray(12, extCombined.length - 16);
  const tag = extCombined.subarray(extCombined.length - 16);
  const decipher = nodeCrypto.createDecipheriv('aes-256-gcm', nodeKey, nonce);
  decipher.setAuthTag(tag);
  const nodeDecrypted = Buffer.concat([decipher.update(ct), decipher.final()]).toString('utf8');
  assert.equal(nodeDecrypted, payload, 'Extension -> Node/iOS decrypt mismatch');
  console.log('✓ Extension AES-256-GCM encrypt -> MiniProgram & iOS/Node decrypt matches');

  // MiniProgram encrypt -> Chrome Extension decrypt
  const miniCombined = await miniCrypto.encryptAesGcm(miniCrypto.utf8ToBytes(payload), miniKey);
  const extDecrypted = bytesToUtf8(await decryptAesGcm(base64ToBytes(bytesToBase64(miniCombined)), extKey));
  assert.equal(extDecrypted, payload, 'MiniProgram -> Extension decrypt mismatch');
  console.log('✓ MiniProgram/iOS AES-256-GCM encrypt -> Extension decrypt matches');

  // 4. Tampered ciphertext rejected
  const tampered = new Uint8Array(extCombined);
  tampered[15] ^= 0x01;
  await assert.rejects(() => decryptAesGcm(tampered, extKey), /密码错误或数据已损坏/);
  console.log('✓ Tampered ciphertext rejected');

  // 5. Password generator & strength evaluator
  const generated = generatePassword({ length: 20 });
  assert.equal(generated.length, 20);
  const strength = evaluatePasswordStrength(generated);
  assert.equal(strength.label, '极强');
  console.log(`✓ Password generator & evaluator OK (${generated} -> ${strength.label})`);

  // 6. Domain matching for current tab
  assert.equal(extractHostname('https://www.GitHub.com/login'), 'github.com');
  assert.equal(getRootDomain('mail.google.com'), 'google.com');
  assert.equal(getRootDomain('sub.example.com.cn'), 'example.com.cn');
  assert.equal(
    matchItemToHostname({ title: 'GitHub', url: 'https://github.com/login' }, 'github.com'),
    2
  );
  assert.equal(
    matchItemToHostname({ title: 'Gmail 主邮箱', url: '' }, 'accounts.google.com'),
    1
  );
  assert.equal(
    matchItemToHostname({ title: 'Netflix', url: 'https://netflix.com' }, 'github.com'),
    0
  );
  console.log('✓ Active-tab domain matching OK');

  // 7. Email-suffix & brand icon auto-recognition parity (Chrome Extension & MiniProgram)
  const badgeCases = [
    [{ title: '个人主邮箱', username: 'alex@163.com', url: '', secondaryContact: '' }, 'netease'],
    [{ title: '网易备用', username: 'alex@vip.126.com', url: '', secondaryContact: '' }, 'netease'],
    [{ title: '工作邮箱', username: 'alex@feishu.cn', url: '', secondaryContact: '' }, 'feishu'],
    [{ title: '常用邮箱', username: '123456@qq.com', url: '', secondaryContact: '' }, 'qqmail'],
    [{ title: '商务联系', username: 'alex@foxmail.com', url: '', secondaryContact: '' }, 'foxmail'],
    [{ title: '海外注册', username: 'alex@outlook.com', url: '', secondaryContact: '' }, 'outlook'],
    [{ title: '私密邮箱', username: 'alex@proton.me', url: '', secondaryContact: '' }, 'proton'],
    [{ title: '云盘账号', username: 'alex@icloud.com', url: '', secondaryContact: '' }, 'apple'],
    [{ title: '开发账号', username: 'alex@gmail.com', url: '', secondaryContact: '' }, 'google'],
    [{ title: 'GitHub', username: 'alex@gmail.com', url: '', secondaryContact: '' }, 'github'],
    [{ title: '代码仓库', username: 'alex@qq.com', url: 'https://github.com/alex', secondaryContact: '' }, 'github'],
    [{ title: '未命名', username: '13800138000', url: '', secondaryContact: 'alex@aliyun.com' }, 'aliyun'],
    [{ title: '自建服务', username: 'admin@myhomelab.local', url: '', secondaryContact: '' }, 'default'],
  ];

  assert.equal(extractEmailDomain('Alex@VIP.163.com '), 'vip.163.com');
  for (const [item, expected] of badgeCases) {
    assert.equal(getPlatformBadge(item), expected, `Extension badge mismatch for ${JSON.stringify(item)}`);
    assert.equal(miniVault.getPlatformBadge(item), expected, `MiniProgram badge mismatch for ${JSON.stringify(item)}`);
  }
  console.log(`✓ Email-suffix & brand icon matching OK (${badgeCases.length} cases matched across Extension & MiniProgram)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
