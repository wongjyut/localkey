export type VaultCategory = '邮箱' | '常用账号' | '工作' | '金融' | '其他';

export interface CategoryMeta {
  value: VaultCategory;
  label: string;
  tint: string;
}

export const VAULT_CATEGORIES: CategoryMeta[] = [
  { value: '邮箱', label: '邮箱', tint: '#2563EB' },
  { value: '常用账号', label: '常用账号', tint: '#4F46E5' },
  { value: '工作', label: '工作', tint: '#EA580C' },
  { value: '金融', label: '金融', tint: '#0FB880' },
  { value: '其他', label: '其他', tint: '#666E7A' },
];

export interface VaultItem {
  id: string;
  title: string;
  category: VaultCategory;
  username: string;
  password: string;
  secondaryContact: string;
  url: string;
  notes: string;
  isPinned: boolean;
  createdAt: string; // ISO-8601
  updatedAt: string; // ISO-8601
}

export interface AutoLockOptionMeta {
  value: number;
  title: string;
}

export const AUTO_LOCK_OPTIONS: AutoLockOptionMeta[] = [
  { value: 0, title: '切出即锁' },
  { value: 30, title: '30 秒后' },
  { value: 60, title: '1 分钟后' },
  { value: 300, title: '5 分钟后' },
];

export interface ClipboardClearOptionMeta {
  value: number;
  title: string;
}

export const CLIPBOARD_CLEAR_OPTIONS: ClipboardClearOptionMeta[] = [
  { value: 15, title: '15 秒' },
  { value: 30, title: '30 秒' },
  { value: 60, title: '60 秒' },
  { value: 0, title: '不自动清空' },
];

export interface EncryptedBackupEnvelope {
  version: number;
  exportedAt: string;
  salt: string;       // Base64 of 16-byte salt
  ciphertext: string; // Base64 of AES-256-GCM combined (nonce 12 + ciphertext + tag 16)
}

export function getCategoryTint(category: VaultCategory): string {
  const found = VAULT_CATEGORIES.find((c) => c.value === category);
  return found ? found.tint : '#666E7A';
}

export function getItemInitial(title: string): string {
  const trimmed = (title || '').trim();
  if (!trimmed) return '?';
  return trimmed.charAt(0).toUpperCase();
}

export function getPlatformBadge(title: string): string {
  const normalized = (title || '').trim().toLowerCase();
  const firstToken = normalized.split(/[\s/\-]+/)[0] || '';
  if (firstToken === 'gmail' || firstToken === 'google') return 'google';
  if (firstToken === 'icloud' || firstToken === 'apple') return 'apple';
  if (firstToken === 'notion') return 'notion';
  if (firstToken === '支付宝' || firstToken === 'alipay') return 'alipay';
  if (firstToken === 'netflix') return 'netflix';
  if (firstToken === 'figma') return 'figma';
  if (firstToken === 'github') return 'github';
  if (firstToken === '微信' || firstToken === 'wechat') return 'wechat';
  return 'default';
}
