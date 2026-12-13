const VAULT_CATEGORIES = [
  { value: '邮箱', label: '邮箱', tint: '#2563EB' },
  { value: '常用账号', label: '常用账号', tint: '#4F46E5' },
  { value: '工作', label: '工作', tint: '#EA580C' },
  { value: '金融', label: '金融', tint: '#0FB880' },
  { value: '其他', label: '其他', tint: '#666E7A' },
];

const AUTO_LOCK_OPTIONS = [
  { value: 0, title: '切出即锁' },
  { value: 30, title: '30 秒后' },
  { value: 60, title: '1 分钟后' },
  { value: 300, title: '5 分钟后' },
];

const CLIPBOARD_CLEAR_OPTIONS = [
  { value: 15, title: '15 秒' },
  { value: 30, title: '30 秒' },
  { value: 60, title: '60 秒' },
  { value: 0, title: '不自动清空' },
];

const MULTI_PART_TLDS = {
  'com.cn': true,
  'net.cn': true,
  'org.cn': true,
  'gov.cn': true,
  'edu.cn': true,
  'co.uk': true,
  'org.uk': true,
  'ac.uk': true,
  'co.jp': true,
  'ne.jp': true,
  'or.jp': true,
  'com.hk': true,
  'com.tw': true,
  'com.au': true,
  'com.sg': true,
  'co.kr': true,
};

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

const BRAND_VISUALS = {
  apple: { bg: '#FFFFFF', fg: '#2563EB', text: '☁', size: 40 },
  notion: { bg: '#FFFFFF', fg: '#111318', text: 'N', size: 38 },
  figma: { bg: '#1E1E22', fg: '#F24E1E', text: 'F', size: 38 },
  outlook: { bg: '#0078D4', fg: '#FFFFFF', text: 'O', size: 38 },
  qqmail: { bg: '#1E6FFF', fg: '#FFFFFF', text: 'QQ', size: 28 },
  foxmail: { bg: '#FF7A1A', fg: '#FFFFFF', text: 'F', size: 38 },
  netease: { bg: '#D9261C', fg: '#FFFFFF', text: '易', size: 36 },
  proton: { bg: '#6D4AFF', fg: '#FFFFFF', text: 'P', size: 38 },
  yahoo: { bg: '#6001D2', fg: '#FFFFFF', text: 'Y!', size: 34 },
  sina: { bg: '#E6162D', fg: '#FFFFFF', text: '浪', size: 36 },
  aliyun: { bg: '#FF6A00', fg: '#FFFFFF', text: '云', size: 36 },
  mail139: { bg: '#0085D0', fg: '#FFFFFF', text: '139', size: 26 },
  mail189: { bg: '#0066B3', fg: '#FFFFFF', text: '189', size: 26 },
  sohu: { bg: '#FFCC00', fg: '#18181B', text: '狐', size: 36 },
  feishu: { bg: '#00D6B9', fg: '#0B2330', text: '飞', size: 36 },
  dingtalk: { bg: '#007FFF', fg: '#FFFFFF', text: '钉', size: 36 },
  fastmail: { bg: '#2B59C3', fg: '#FFFFFF', text: 'FM', size: 28 },
  zoho: { bg: '#E42527', fg: '#FFFFFF', text: 'Z', size: 38 },
  openai: { bg: '#10A37F', fg: '#FFFFFF', text: 'AI', size: 30 },
  claude: { bg: '#D97757', fg: '#FFFFFF', text: 'C', size: 38 },
  x: { bg: '#0F1419', fg: '#FFFFFF', text: '𝕏', size: 38 },
  bilibili: { bg: '#FB7299', fg: '#FFFFFF', text: 'B', size: 38 },
  xiaohongshu: { bg: '#FF2442', fg: '#FFFFFF', text: '红', size: 34 },
};

function getCategoryTint(category) {
  const found = VAULT_CATEGORIES.find((c) => c.value === category);
  return found ? found.tint : '#666E7A';
}

function getItemInitial(title) {
  const trimmed = (title || '').trim();
  if (!trimmed) return '?';
  return trimmed.charAt(0).toUpperCase();
}

function getRootDomain(hostname) {
  if (!hostname) return '';
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname) || hostname === 'localhost') {
    return hostname;
  }
  const parts = hostname.split('.').filter(Boolean);
  if (parts.length <= 2) return parts.join('.');
  const lastTwo = parts.slice(-2).join('.');
  if (MULTI_PART_TLDS[lastTwo] && parts.length >= 3) {
    return parts.slice(-3).join('.');
  }
  return lastTwo;
}

function extractHostname(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim().toLowerCase();
  if (!trimmed) return '';
  const noScheme = trimmed.replace(/^[a-z][a-z0-9+.-]*:\/\//, '');
  const hostPort = noScheme.split(/[/?#]/)[0] || '';
  const host = hostPort.split(':')[0].replace(/^www\./, '');
  return host.indexOf('.') !== -1 ? host : '';
}

function extractEmailDomain(text) {
  if (!text || typeof text !== 'string') return '';
  const trimmed = text.trim().toLowerCase();
  const atIdx = trimmed.lastIndexOf('@');
  if (atIdx <= 0 || atIdx === trimmed.length - 1) return '';
  const domain = trimmed.slice(atIdx + 1).replace(/[>\s,;]+$/, '');
  if (domain.indexOf('.') === -1 || /\s/.test(domain)) return '';
  return domain;
}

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
  for (let i = 0; i < TITLE_KEYWORD_RULES.length; i++) {
    const badge = TITLE_KEYWORD_RULES[i][0];
    const keywords = TITLE_KEYWORD_RULES[i][1];
    for (let j = 0; j < keywords.length; j++) {
      if (firstToken === keywords[j] || normalized.indexOf(keywords[j]) !== -1) {
        return badge;
      }
    }
  }
  return null;
}

function getPlatformBadge(itemOrTitle) {
  if (typeof itemOrTitle === 'string') {
    return resolveBadgeFromTitle(itemOrTitle) || 'default';
  }
  if (!itemOrTitle || typeof itemOrTitle !== 'object') return 'default';

  const byTitle = resolveBadgeFromTitle(itemOrTitle.title);
  if (byTitle) return byTitle;

  const byUrl = resolveBadgeFromDomain(extractHostname(itemOrTitle.url));
  if (byUrl) return byUrl;

  const emailDomain =
    extractEmailDomain(itemOrTitle.username) ||
    extractEmailDomain(itemOrTitle.secondaryContact);
  const byEmail = resolveBadgeFromDomain(emailDomain);
  if (byEmail) return byEmail;

  return 'default';
}

function getBadgeVisual(badge) {
  return BRAND_VISUALS[badge] || null;
}

module.exports = {
  VAULT_CATEGORIES,
  AUTO_LOCK_OPTIONS,
  CLIPBOARD_CLEAR_OPTIONS,
  BRAND_VISUALS,
  getCategoryTint,
  getItemInitial,
  extractEmailDomain,
  getPlatformBadge,
  getBadgeVisual,
};
