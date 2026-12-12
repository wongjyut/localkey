import { randomBytes } from './crypto';

export interface PasswordStrength {
  score: number; // 0 .. 100 (percent for progress bar)
  label: string;
  color: string;
}

const LOWERCASE = 'abcdefghijklmnopqrstuvwxyz';
const UPPERCASE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const DIGITS = '0123456789';
const SYMBOLS = '!@#$%^&*()-_=+[]{};:,.?';

export async function generatePassword(options: {
  length?: number;
  includeUppercase?: boolean;
  includeDigits?: boolean;
  includeSymbols?: boolean;
} = {}): Promise<string> {
  const length = options.length ?? 16;
  const includeUppercase = options.includeUppercase ?? true;
  const includeDigits = options.includeDigits ?? true;
  const includeSymbols = options.includeSymbols ?? true;

  let pool = LOWERCASE;
  const requiredPools: string[] = [LOWERCASE];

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
  const chars: string[] = [];

  for (let i = 0; i < requiredPools.length; i++) {
    const p = requiredPools[i];
    chars.push(p[rand[i] % p.length]);
  }
  for (let i = requiredPools.length; i < targetLen; i++) {
    chars.push(pool[rand[i] % pool.length]);
  }

  // Fisher-Yates shuffle using remaining random bytes
  for (let i = chars.length - 1; i > 0; i--) {
    const j = rand[targetLen + (i % targetLen)] % (i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  return chars.join('');
}

export function evaluatePasswordStrength(password: string): PasswordStrength {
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
