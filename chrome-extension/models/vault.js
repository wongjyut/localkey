export const VAULT_CATEGORIES = [
  { value: '邮箱', label: '邮箱', tint: '#2563EB' },
  { value: '常用账号', label: '常用账号', tint: '#4F46E5' },
  { value: '工作', label: '工作', tint: '#EA580C' },
  { value: '金融', label: '金融', tint: '#0FB880' },
  { value: '其他', label: '其他', tint: '#666E7A' },
];

export const AUTO_LOCK_OPTIONS = [
  { value: 60, title: '1 分钟后' },
  { value: 300, title: '5 分钟后' },
  { value: 900, title: '15 分钟后' },
  { value: 1800, title: '30 分钟后' },
  { value: 0, title: '仅关闭浏览器或手动锁定' },
];

export const CLIPBOARD_CLEAR_OPTIONS = [
  { value: 15, title: '15 秒' },
  { value: 30, title: '30 秒' },
  { value: 60, title: '60 秒' },
  { value: 0, title: '不自动清空' },
];

export function getCategoryTint(category) {
  const found = VAULT_CATEGORIES.find((c) => c.value === category);
  return found ? found.tint : '#666E7A';
}

export function getItemInitial(title) {
  const trimmed = (title || '').trim();
  if (!trimmed) return '?';
  return trimmed.charAt(0).toUpperCase();
}

const MULTI_PART_TLDS = new Set([
  'com.cn', 'net.cn', 'org.cn', 'gov.cn', 'edu.cn',
  'co.uk', 'org.uk', 'ac.uk', 'co.jp', 'ne.jp', 'or.jp',
  'com.hk', 'com.tw', 'com.au', 'com.sg', 'co.kr',
]);

/**
 * Extract normalized hostname from a URL string (handles missing scheme).
 */
export function extractHostname(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  try {
    const withScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    const u = new URL(withScheme);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
    return u.hostname.toLowerCase().replace(/^www\./, '');
  } catch (_) {
    return '';
  }
}

/**
 * Extract registrable root domain (e.g. "accounts.google.com" -> "google.com").
 */
export function getRootDomain(hostname) {
  if (!hostname) return '';
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname) || hostname === 'localhost') {
    return hostname;
  }
  const parts = hostname.split('.').filter(Boolean);
  if (parts.length <= 2) return parts.join('.');
  const lastTwo = parts.slice(-2).join('.');
  if (MULTI_PART_TLDS.has(lastTwo) && parts.length >= 3) {
    return parts.slice(-3).join('.');
  }
  return lastTwo;
}

/**
 * Extract domain suffix from an email address (e.g. "alex@vip.163.com" -> "vip.163.com").
 */
export function extractEmailDomain(text) {
  if (!text || typeof text !== 'string') return '';
  const trimmed = text.trim().toLowerCase();
  const atIdx = trimmed.lastIndexOf('@');
  if (atIdx <= 0 || atIdx === trimmed.length - 1) return '';
  const domain = trimmed.slice(atIdx + 1).replace(/[>\s,;]+$/, '');
  if (!domain.includes('.') || /\s/.test(domain)) return '';
  return domain;
}

/**
 * Exact & root domain -> brand badge mapping.
 * Shared across Chrome Extension, WeChat Mini Program, and iOS.
 */
const DOMAIN_TO_BADGE = {
  // Email providers (International)
  'gmail.com': 'google',
  'googlemail.com': 'google',
  'google.com': 'google',
  'youtube.com': 'google',
  'icloud.com': 'apple',
  'me.com': 'apple',
  'mac.com': 'apple',
  'apple.com': 'apple',
  'outlook.com': 'outlook',
  'outlook.cn': 'outlook',
  'hotmail.com': 'outlook',
  'live.com': 'outlook',
  'live.cn': 'outlook',
  'msn.com': 'outlook',
  'microsoft.com': 'outlook',
  'proton.me': 'proton',
  'protonmail.com': 'proton',
  'pm.me': 'proton',
  'proton.ch': 'proton',
  'yahoo.com': 'yahoo',
  'yahoo.co.jp': 'yahoo',
  'ymail.com': 'yahoo',
  'rocketmail.com': 'yahoo',
  'fastmail.com': 'fastmail',
  'fastmail.fm': 'fastmail',
  'zoho.com': 'zoho',
  'zohomail.com': 'zoho',
  'zoho.com.cn': 'zoho',

  // Email providers (China)
  'qq.com': 'qqmail',
  'vip.qq.com': 'qqmail',
  'foxmail.com': 'foxmail',
  '163.com': 'netease',
  'vip.163.com': 'netease',
  '126.com': 'netease',
  'vip.126.com': 'netease',
  'yeah.net': 'netease',
  '188.com': 'netease',
  'netease.com': 'netease',
  'sina.com': 'sina',
  'sina.cn': 'sina',
  'vip.sina.com': 'sina',
  'aliyun.com': 'aliyun',
  'alibaba-inc.com': 'aliyun',
  '139.com': 'mail139',
  '189.cn': 'mail189',
  'sohu.com': 'sohu',
  'vip.sohu.com': 'sohu',
  'feishu.cn': 'feishu',
  'larksuite.com': 'feishu',
  'bytedance.com': 'feishu',
  'dingtalk.com': 'dingtalk',

  // Common products & services
  'github.com': 'github',
  'notion.so': 'notion',
  'notion.site': 'notion',
  'figma.com': 'figma',
  'alipay.com': 'alipay',
  'wechat.com': 'wechat',
  'weixin.qq.com': 'wechat',
  'netflix.com': 'netflix',
  'openai.com': 'openai',
  'chatgpt.com': 'openai',
  'claude.ai': 'claude',
  'anthropic.com': 'claude',
  'x.com': 'x',
  'twitter.com': 'x',
  'bilibili.com': 'bilibili',
  'xiaohongshu.com': 'xiaohongshu',
};

const TITLE_KEYWORD_RULES = [
  ['google', ['gmail', 'google', '谷歌']],
  ['apple', ['icloud', 'apple', '苹果']],
  ['outlook', ['outlook', 'hotmail', 'microsoft', '微软']],
  ['qqmail', ['qq邮箱', 'qq mail', 'qqmail']],
  ['foxmail', ['foxmail']],
  ['netease', ['163', '126', '网易', 'netease', 'yeah']],
  ['proton', ['proton']],
  ['yahoo', ['yahoo', '雅虎']],
  ['sina', ['sina', '新浪']],
  ['aliyun', ['aliyun', '阿里云', '阿里邮箱']],
  ['mail139', ['139']],
  ['mail189', ['189']],
  ['sohu', ['sohu', '搜狐']],
  ['feishu', ['feishu', '飞书', 'lark']],
  ['dingtalk', ['dingtalk', '钉钉']],
  ['fastmail', ['fastmail']],
  ['zoho', ['zoho']],
  ['github', ['github']],
  ['notion', ['notion']],
  ['figma', ['figma']],
  ['alipay', ['支付宝', 'alipay']],
  ['wechat', ['微信', 'wechat']],
  ['netflix', ['netflix', '奈飞']],
  ['openai', ['openai', 'chatgpt']],
  ['claude', ['claude', 'anthropic']],
  ['bilibili', ['bilibili', 'b站', '哔哩']],
  ['xiaohongshu', ['小红书', 'xiaohongshu']],
];

function resolveBadgeFromDomain(domain) {
  if (!domain) return null;
  const clean = domain.toLowerCase().replace(/^www\./, '');
  if (DOMAIN_TO_BADGE[clean]) return DOMAIN_TO_BADGE[clean];
  const root = getRootDomain(clean);
  if (DOMAIN_TO_BADGE[root]) return DOMAIN_TO_BADGE[root];
  return null;
}

function resolveBadgeFromTitle(title) {
  const normalized = (title || '').trim().toLowerCase();
  if (!normalized) return null;
  const firstToken = normalized.split(/[\s/\-_]+/)[0] || '';
  if (firstToken === 'x' || firstToken === 'twitter' || firstToken === '推特') return 'x';
  for (const [badge, keywords] of TITLE_KEYWORD_RULES) {
    for (const kw of keywords) {
      if (firstToken === kw || normalized.includes(kw)) {
        return badge;
      }
    }
  }
  return null;
}

/**
 * Resolve platform badge for a vault item (or legacy string title).
 * Priority: 1) Title brand -> 2) URL domain -> 3) Email domain suffix (username / secondaryContact) -> 'default'
 */
export function getPlatformBadge(itemOrTitle) {
  if (typeof itemOrTitle === 'string') {
    return resolveBadgeFromTitle(itemOrTitle) || 'default';
  }
  if (!itemOrTitle || typeof itemOrTitle !== 'object') return 'default';

  const byTitle = resolveBadgeFromTitle(itemOrTitle.title);
  if (byTitle) return byTitle;

  const urlHost = extractHostname(itemOrTitle.url);
  const byUrl = resolveBadgeFromDomain(urlHost);
  if (byUrl) return byUrl;

  const emailDomain =
    extractEmailDomain(itemOrTitle.username) ||
    extractEmailDomain(itemOrTitle.secondaryContact);
  const byEmail = resolveBadgeFromDomain(emailDomain);
  if (byEmail) return byEmail;

  return 'default';
}

/**
 * Brand visual metadata for rendering offline brand marks cleanly.
 */
export const BRAND_VISUALS = {
  outlook: { bg: '#0078D4', fg: '#FFFFFF', text: 'O', size: 14 },
  qqmail: { bg: '#1E6FFF', fg: '#FFFFFF', text: 'QQ', size: 10.5 },
  foxmail: { bg: '#FF7A1A', fg: '#FFFFFF', text: 'F', size: 14 },
  netease: { bg: '#D9261C', fg: '#FFFFFF', text: '易', size: 14 },
  proton: { bg: '#6D4AFF', fg: '#FFFFFF', text: 'P', size: 14 },
  yahoo: { bg: '#6001D2', fg: '#FFFFFF', text: 'Y!', size: 12.5 },
  sina: { bg: '#E6162D', fg: '#FFFFFF', text: '浪', size: 14 },
  aliyun: { bg: '#FF6A00', fg: '#FFFFFF', text: '云', size: 14 },
  mail139: { bg: '#0085D0', fg: '#FFFFFF', text: '139', size: 9.5 },
  mail189: { bg: '#0066B3', fg: '#FFFFFF', text: '189', size: 9.5 },
  sohu: { bg: '#FFCC00', fg: '#18181B', text: '狐', size: 14 },
  feishu: { bg: '#00D6B9', fg: '#0B2330', text: '飞', size: 14 },
  dingtalk: { bg: '#007FFF', fg: '#FFFFFF', text: '钉', size: 14 },
  fastmail: { bg: '#2B59C3', fg: '#FFFFFF', text: 'FM', size: 10.5 },
  zoho: { bg: '#E42527', fg: '#FFFFFF', text: 'Z', size: 14 },
  openai: { bg: '#10A37F', fg: '#FFFFFF', text: 'AI', size: 11 },
  claude: { bg: '#D97757', fg: '#FFFFFF', text: 'C', size: 14 },
  x: { bg: '#0F1419', fg: '#FFFFFF', text: '𝕏', size: 14 },
  bilibili: { bg: '#FB7299', fg: '#FFFFFF', text: 'B', size: 14 },
  xiaohongshu: { bg: '#FF2442', fg: '#FFFFFF', text: '红', size: 13.5 },
};

const PLATFORM_DOMAIN_HINTS = {
  google: ['google.com', 'gmail.com', 'youtube.com'],
  apple: ['apple.com', 'icloud.com'],
  outlook: ['outlook.com', 'live.com', 'microsoft.com'],
  qqmail: ['qq.com'],
  foxmail: ['foxmail.com'],
  netease: ['163.com', '126.com', 'yeah.net', 'netease.com'],
  proton: ['proton.me', 'protonmail.com'],
  yahoo: ['yahoo.com'],
  sina: ['sina.com', 'sina.cn'],
  aliyun: ['aliyun.com'],
  feishu: ['feishu.cn', 'larksuite.com'],
  dingtalk: ['dingtalk.com'],
  notion: ['notion.so', 'notion.site'],
  alipay: ['alipay.com'],
  netflix: ['netflix.com'],
  figma: ['figma.com'],
  github: ['github.com'],
  wechat: ['qq.com', 'wechat.com', 'weixin.qq.com'],
  openai: ['openai.com', 'chatgpt.com'],
  claude: ['claude.ai', 'anthropic.com'],
  x: ['x.com', 'twitter.com'],
  bilibili: ['bilibili.com'],
  xiaohongshu: ['xiaohongshu.com'],
};

/**
 * Check whether a vault item matches the active tab's hostname.
 * Returns match score: 2 = exact host match, 1 = root domain or platform hint match, 0 = no match.
 */
export function matchItemToHostname(item, activeHostname) {
  if (!activeHostname) return 0;
  const activeRoot = getRootDomain(activeHostname);

  const itemHost = extractHostname(item.url);
  if (itemHost) {
    if (itemHost === activeHostname) return 2;
    if (getRootDomain(itemHost) === activeRoot) return 1;
  }

  const badge = getPlatformBadge(item);
  if (badge !== 'default' && PLATFORM_DOMAIN_HINTS[badge]) {
    if (PLATFORM_DOMAIN_HINTS[badge].includes(activeRoot)) {
      return 1;
    }
  }

  const domainLabel = activeRoot.split('.')[0];
  if (domainLabel && domainLabel.length >= 4) {
    const titleLower = (item.title || '').toLowerCase();
    if (titleLower.includes(domainLabel)) {
      return 1;
    }
  }

  return 0;
}
