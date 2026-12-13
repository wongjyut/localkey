/**
 * Lightweight runtime monitor & crash diagnostics for WeChat Mini Program.
 * Captures App.onError, unhandled rejections, lifecycle traces, and crypto timing.
 */

const MAX_LOGS = 80;
const logs = [];
const listeners = [];
let errorCount = 0;

function nowTime() {
  const d = new Date();
  const pad = (n, len = 2) => String(n).padStart(len, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)}`;
}

function formatDetail(detail) {
  if (detail === undefined || detail === null) return '';
  if (typeof detail === 'string') return detail;
  if (detail instanceof Error) {
    return `${detail.message || String(detail)}${detail.stack ? '\n' + detail.stack : ''}`;
  }
  try {
    return JSON.stringify(detail);
  } catch (_) {
    return String(detail);
  }
}

function pushEntry(level, tag, message, detail) {
  const entry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    time: nowTime(),
    level, // 'info' | 'warn' | 'error'
    tag,
    message: String(message || ''),
    detail: formatDetail(detail),
  };
  logs.unshift(entry);
  if (logs.length > MAX_LOGS) {
    logs.length = MAX_LOGS;
  }
  if (level === 'error') {
    errorCount += 1;
    try {
      console.error(`[Monitor][${tag}] ${entry.message}`, entry.detail);
    } catch (_) {}
  } else if (level === 'warn') {
    try {
      console.warn(`[Monitor][${tag}] ${entry.message}`, entry.detail);
    } catch (_) {}
  } else {
    try {
      console.log(`[Monitor][${tag}] ${entry.message}`, entry.detail);
    } catch (_) {}
  }
  notify();
  return entry;
}

function notify() {
  const snapshot = getSnapshot();
  for (let i = 0; i < listeners.length; i++) {
    try {
      listeners[i](snapshot);
    } catch (_) {}
  }
}

function getEnvSummary() {
  try {
    if (typeof wx !== 'undefined') {
      const appBase = typeof wx.getAppBaseInfo === 'function' ? wx.getAppBaseInfo() : {};
      const device = typeof wx.getDeviceInfo === 'function' ? wx.getDeviceInfo() : {};
      return {
        model: device.model || 'unknown',
        system: device.system || 'unknown',
        platform: device.platform || 'unknown',
        wechatVersion: appBase.version || 'unknown',
        sdkVersion: appBase.SDKVersion || 'unknown',
        theme: appBase.theme || 'unknown',
      };
    }
  } catch (_) {}
  return {
    model: 'unknown',
    system: 'unknown',
    platform: 'unknown',
    wechatVersion: 'unknown',
    sdkVersion: 'unknown',
    theme: 'unknown',
  };
}

function getSnapshot() {
  return {
    errorCount,
    logs: logs.slice(),
    latestError: logs.find((x) => x.level === 'error') || null,
  };
}

function subscribe(fn) {
  listeners.push(fn);
  fn(getSnapshot());
  return function () {
    const idx = listeners.indexOf(fn);
    if (idx !== -1) listeners.splice(idx, 1);
  };
}

function log(tag, message, detail) {
  return pushEntry('info', tag, message, detail);
}

function warn(tag, message, detail) {
  return pushEntry('warn', tag, message, detail);
}

function error(tag, message, detail) {
  return pushEntry('error', tag, message, detail);
}

function clear() {
  logs.length = 0;
  errorCount = 0;
  notify();
}

function formatReportText() {
  const env = getEnvSummary();
  const header = [
    '=== Locker MiniProgram Diagnostics ===',
    `Device: ${env.model} (${env.system}, ${env.platform})`,
    `WeChat: ${env.wechatVersion} | SDK: ${env.sdkVersion} | Theme: ${env.theme}`,
    `Errors: ${errorCount} | Total Logs: ${logs.length}`,
    '--------------------------------------',
  ].join('\n');

  const body = logs
    .map((x) => `[${x.time}] [${x.level.toUpperCase()}] [${x.tag}] ${x.message}${x.detail ? '\n  ' + x.detail : ''}`)
    .join('\n');

  return `${header}\n${body}`;
}

module.exports = {
  log,
  warn,
  error,
  clear,
  subscribe,
  getSnapshot,
  getEnvSummary,
  formatReportText,
};
