const { randomBytes } = require('./crypto');

const LOWERCASE = 'abcdefghijklmnopqrstuvwxyz';
const UPPERCASE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const DIGITS = '0123456789';
const SYMBOLS = '!@#$%^&*()-_=+[]{};:,.?';

async function generatePassword(options) {
  const opts = options || {};
  const length = typeof opts.length === 'number' ? opts.length : 16;
  const includeUppercase = opts.includeUppercase !== undefined ? opts.includeUppercase : true;
  const includeDigits = opts.includeDigits !== undefined ? opts.includeDigits : true;
  const includeSymbols = opts.includeSymbols !== undefined ? opts.includeSymbols : true;

  let pool = LOWERCASE;
  const requiredPools = [LOWERCASE];

  if (includeUppercase) {
    pool += UPPERCASE;
    requiredPools.push(UPPERCASE);
  }
  if (includeDigits) {
    pool += DIGITS;
    requiredPools.push(DIGITS);
  }
  if (includeSymbols) {
    pool += SYMBOLS;
    requiredPools.push(SYMBOLS);
  }

  const targetLen = Math.max(length, requiredPools.length);
  const rand = await randomBytes(targetLen * 2);
  const chars = [];

  for (let i = 0; i < requiredPools.length; i++) {
    const p = requiredPools[i];
    chars.push(p[rand[i] % p.length]);
  }
  for (let i = requiredPools.length; i < targetLen; i++) {
    chars.push(pool[rand[i] % pool.length]);
  }

  for (let i = chars.length - 1; i > 0; i--) {
    const j = rand[targetLen + (i % targetLen)] % (i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  return chars.join('');
}

function evaluatePasswordStrength(password) {
  if (!password) {
    return { score: 0, label: '未输入', color: '#666E7A' };
  }

  let poolSize = 0;
  if (/[a-z]/.test(password)) poolSize += 26;
  if (/[A-Z]/.test(password)) poolSize += 26;
  if (/[0-9]/.test(password)) poolSize += 10;
  if (/[^a-zA-Z0-9]/.test(password)) poolSize += 24;

  const entropy = password.length * Math.log2(Math.max(poolSize, 1));
  const normalized = Math.round(Math.min(Math.max(entropy / 90, 0.08), 1) * 100);

  if (entropy < 36) {
    return { score: normalized, label: '偏弱', color: '#DC2626' };
  }
  if (entropy < 56) {
    return { score: normalized, label: '一般', color: '#EA580C' };
  }
  if (entropy < 76) {
    return { score: normalized, label: '较强', color: '#2563EB' };
  }
  return { score: normalized, label: '极强', color: '#0FB880' };
}

module.exports = {
  generatePassword,
  evaluatePasswordStrength,
};
