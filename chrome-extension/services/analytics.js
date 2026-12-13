import { generateUUID } from './crypto.js';

/**
 * Privacy-first, zero-dependency analytics module for LocalKey.
 *
 * Strict privacy guarantees:
 * - NEVER collects URLs, domains, item titles, usernames, passwords, notes, or PII.
 * - Uses only a random anonymous install ID (UUID v4).
 * - Aggregates counts locally in chrome.storage.local so you can inspect/export
 *   usage insights immediately without any backend.
 * - Optional remote collector: set ANALYTICS_ENDPOINT to your own HTTPS endpoint
 *   (e.g. Cloudflare Worker / PostHog / Umami) to receive anonymized event JSONs.
 */

// Optional: paste your HTTPS collector URL here when ready to aggregate across users
// e.g. 'https://localkey-analytics.your-subdomain.workers.dev/event'
export const ANALYTICS_ENDPOINT = '';

const KEYS = {
  enabled: 'localkey.analytics.enabled',
  installId: 'localkey.analytics.install_id',
  stats: 'localkey.analytics.stats',
  recent: 'localkey.analytics.recent',
};

const MAX_RECENT_EVENTS = 100;

const ALLOWED_EVENTS = new Set([
  'extension_open',
  'vault_setup',
  'vault_unlock',
  'vault_lock',
  'item_created',
  'autofill_result',
  'copy_action',
  'password_generated',
  'backup_export',
  'backup_import',
]);

const ALLOWED_PROP_KEYS = new Set([
  'mode',      // 'popup' | 'sidepanel'
  'ok',        // boolean
  'filledUser',// boolean
  'filledPass',// boolean
  'field',     // 'user' | 'pass'
  'length',    // number (generated password length)
  'added',     // number (backup import added count)
  'updated',   // number (backup import updated count)
]);

function sanitizeProps(rawProps) {
  if (!rawProps || typeof rawProps !== 'object') return {};
  const clean = {};
  for (const [k, v] of Object.entries(rawProps)) {
    if (!ALLOWED_PROP_KEYS.has(k)) continue;
    if (typeof v === 'boolean' || typeof v === 'number' || typeof v === 'string') {
      clean[k] = v;
    }
  }
  return clean;
}

function getTodayKey() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function defaultStats() {
  return {
    firstSeenAt: new Date().toISOString(),
    totals: {},
    autofill: { success: 0, fail: 0 },
    copy: { user: 0, pass: 0 },
    openMode: { popup: 0, sidepanel: 0 },
    daily: {},
  };
}

class AnalyticsService {
  constructor() {
    this.enabled = true;
    this.installId = null;
    this.initialized = false;
  }

  async init() {
    if (this.initialized) return;
    this.initialized = true;
    try {
      const data = await chrome.storage.local.get([KEYS.enabled, KEYS.installId]);
      this.enabled = typeof data[KEYS.enabled] === 'boolean' ? data[KEYS.enabled] : true;
      if (typeof data[KEYS.installId] === 'string' && data[KEYS.installId]) {
        this.installId = data[KEYS.installId];
      } else {
        this.installId = generateUUID();
        await chrome.storage.local.set({ [KEYS.installId]: this.installId });
      }
    } catch (_) {
      // Non-fatal in restricted environments
    }
  }

  isEnabled() {
    return this.enabled;
  }

  async setEnabled(next) {
    this.enabled = Boolean(next);
    try {
      await chrome.storage.local.set({ [KEYS.enabled]: this.enabled });
    } catch (_) {
      // ignore
    }
  }

  async track(event, rawProps = {}) {
    if (!ALLOWED_EVENTS.has(event)) return;
    await this.init();
    if (!this.enabled) return;

    const props = sanitizeProps(rawProps);
    const ts = new Date().toISOString();
    const today = getTodayKey();

    try {
      const data = await chrome.storage.local.get([KEYS.stats, KEYS.recent]);
      const stats = data[KEYS.stats] && typeof data[KEYS.stats] === 'object'
        ? data[KEYS.stats]
        : defaultStats();

      stats.totals = stats.totals || {};
      stats.totals[event] = (stats.totals[event] || 0) + 1;

      stats.daily = stats.daily || {};
      stats.daily[today] = (stats.daily[today] || 0) + 1;
      // Keep only last 30 days
      const days = Object.keys(stats.daily).sort();
      if (days.length > 30) {
        for (const oldDay of days.slice(0, days.length - 30)) {
          delete stats.daily[oldDay];
        }
      }

      if (event === 'autofill_result') {
        stats.autofill = stats.autofill || { success: 0, fail: 0 };
        if (props.ok) stats.autofill.success += 1;
        else stats.autofill.fail += 1;
      } else if (event === 'copy_action') {
        stats.copy = stats.copy || { user: 0, pass: 0 };
        if (props.field === 'user') stats.copy.user += 1;
        if (props.field === 'pass') stats.copy.pass += 1;
      } else if (event === 'extension_open') {
        stats.openMode = stats.openMode || { popup: 0, sidepanel: 0 };
        if (props.mode === 'sidepanel') stats.openMode.sidepanel += 1;
        else stats.openMode.popup += 1;
      }

      const recent = Array.isArray(data[KEYS.recent]) ? data[KEYS.recent] : [];
      recent.push({ event, props, ts });
      if (recent.length > MAX_RECENT_EVENTS) {
        recent.splice(0, recent.length - MAX_RECENT_EVENTS);
      }

      await chrome.storage.local.set({
        [KEYS.stats]: stats,
        [KEYS.recent]: recent,
      });
    } catch (_) {
      // Never block user interactions on analytics storage errors
    }

    // Optional remote push (only if ANALYTICS_ENDPOINT is explicitly configured)
    if (ANALYTICS_ENDPOINT) {
      const version = chrome.runtime && chrome.runtime.getManifest
        ? chrome.runtime.getManifest().version
        : '1.0.0';
      const payload = {
        event,
        props,
        installId: this.installId,
        version,
        ts,
      };
      fetch(ANALYTICS_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        keepalive: true,
      }).catch(() => {});
    }
  }

  async getStatsSummary() {
    await this.init();
    try {
      const data = await chrome.storage.local.get([KEYS.stats, KEYS.recent]);
      const stats = data[KEYS.stats] || defaultStats();
      const recent = Array.isArray(data[KEYS.recent]) ? data[KEYS.recent] : [];
      const afSuccess = (stats.autofill && stats.autofill.success) || 0;
      const afFail = (stats.autofill && stats.autofill.fail) || 0;
      const afTotal = afSuccess + afFail;
      const autofillRate = afTotal > 0 ? Math.round((afSuccess / afTotal) * 100) : null;

      return {
        installId: this.installId,
        enabled: this.enabled,
        remoteConfigured: Boolean(ANALYTICS_ENDPOINT),
        firstSeenAt: stats.firstSeenAt,
        unlocks: (stats.totals && stats.totals.vault_unlock) || 0,
        autofillTotal: afTotal,
        autofillSuccess: afSuccess,
        autofillRate,
        copies: ((stats.copy && stats.copy.user) || 0) + ((stats.copy && stats.copy.pass) || 0),
        passwordsGenerated: (stats.totals && stats.totals.password_generated) || 0,
        backups: ((stats.totals && stats.totals.backup_export) || 0) + ((stats.totals && stats.totals.backup_import) || 0),
        openMode: stats.openMode || { popup: 0, sidepanel: 0 },
        daily: stats.daily || {},
        totals: stats.totals || {},
        recent,
      };
    } catch (_) {
      return {
        installId: this.installId,
        enabled: this.enabled,
        remoteConfigured: Boolean(ANALYTICS_ENDPOINT),
        unlocks: 0,
        autofillTotal: 0,
        autofillSuccess: 0,
        autofillRate: null,
        copies: 0,
        passwordsGenerated: 0,
        backups: 0,
        openMode: { popup: 0, sidepanel: 0 },
        daily: {},
        totals: {},
        recent: [],
      };
    }
  }

  async clearStats() {
    try {
      await chrome.storage.local.remove([KEYS.stats, KEYS.recent]);
    } catch (_) {
      // ignore
    }
  }
}

export const analytics = new AnalyticsService();
