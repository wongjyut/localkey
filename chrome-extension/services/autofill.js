/**
 * Active-tab inspector & on-demand form autofill via chrome.scripting.executeScript.
 * Uses only `activeTab` permission — zero broad host permissions required.
 */

export async function getActiveTabInfo() {
  try {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    const tab = tabs && tabs[0];
    if (!tab || !tab.url) return null;
    const u = new URL(tab.url);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    return {
      tabId: tab.id,
      url: tab.url,
      origin: u.origin,
      hostname: u.hostname.toLowerCase().replace(/^www\./, ''),
      title: (tab.title || '').trim(),
    };
  } catch (_) {
    return null;
  }
}

/**
 * Injected function executed inside the active tab's DOM context.
 * Must be completely self-contained (no closure references).
 */
function fillCredentialsInPage(username, password) {
  function isVisible(el) {
    if (!el || el.disabled || el.readOnly) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) {
      return false;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 4 && rect.height > 4;
  }

  function setNativeValue(input, value) {
    const proto = Object.getPrototypeOf(input);
    const descriptor =
      Object.getOwnPropertyDescriptor(proto, 'value') ||
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
    if (descriptor && descriptor.set) {
      descriptor.set.call(input, value);
    } else {
      input.value = value;
    }
    input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    input.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
  }

  function collectInputs(root) {
    const results = [];
    const walker = (node) => {
      if (!node) return;
      const inputs = node.querySelectorAll ? node.querySelectorAll('input') : [];
      for (const el of inputs) {
        if (isVisible(el)) results.push(el);
      }
      const all = node.querySelectorAll ? node.querySelectorAll('*') : [];
      for (const el of all) {
        if (el.shadowRoot) walker(el.shadowRoot);
      }
    };
    walker(root);
    return results;
  }

  const inputs = collectInputs(document);
  const passwordInputs = inputs.filter((el) => (el.type || '').toLowerCase() === 'password');

  const userTypeOk = new Set(['text', 'email', 'tel', '']);
  const userKeywordRe = /(user|mail|email|login|account|phone|mobile|id|name|账号|邮箱|手机|用户)/i;
  const excludeKeywordRe = /(search|query|captcha|code|otp|verify|sms|验证码|搜索)/i;

  function scoreUsernameInput(el, pwdEl) {
    const type = (el.type || '').toLowerCase();
    if (!userTypeOk.has(type)) return -100;
    const attrs = [el.name, el.id, el.autocomplete, el.placeholder, el.getAttribute('aria-label')]
      .filter(Boolean)
      .join(' ');
    if (excludeKeywordRe.test(attrs)) return -50;

    let score = 0;
    if (pwdEl && el.form && el.form === pwdEl.form) score += 30;
    if (type === 'email') score += 25;
    if ((el.autocomplete || '').toLowerCase().includes('username')) score += 30;
    if ((el.autocomplete || '').toLowerCase().includes('email')) score += 25;
    if (userKeywordRe.test(attrs)) score += 15;
    if (pwdEl) {
      const idxEl = inputs.indexOf(el);
      const idxPwd = inputs.indexOf(pwdEl);
      if (idxEl >= 0 && idxEl < idxPwd) {
        score += Math.max(0, 20 - (idxPwd - idxEl) * 4);
      }
    }
    return score;
  }

  const targetPwd = passwordInputs[0] || null;
  let targetUser = null;
  let bestScore = -1;

  for (const el of inputs) {
    if (el === targetPwd) continue;
    const s = scoreUsernameInput(el, targetPwd);
    if (s > bestScore) {
      bestScore = s;
      targetUser = el;
    }
  }

  // Fallback: if focused element is a valid text/email input and no better match
  if (!targetUser && document.activeElement && document.activeElement.tagName === 'INPUT') {
    const ae = document.activeElement;
    if (isVisible(ae) && userTypeOk.has((ae.type || '').toLowerCase())) {
      targetUser = ae;
    }
  }

  let filledUser = false;
  let filledPass = false;

  if (username && targetUser) {
    targetUser.focus();
    setNativeValue(targetUser, username);
    filledUser = true;
  }

  if (password && targetPwd) {
    targetPwd.focus();
    setNativeValue(targetPwd, password);
    filledPass = true;
  }

  return { filledUser, filledPass };
}

export async function autofillActiveTab({ username, password }) {
  const tab = await getActiveTabInfo();
  if (!tab || !tab.tabId) {
    return { ok: false, error: '当前页面不支持自动填充' };
  }

  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.tabId, allFrames: true },
      func: fillCredentialsInPage,
      args: [username || '', password || ''],
    });

    let filledUser = false;
    let filledPass = false;
    for (const r of results || []) {
      if (r && r.result) {
        if (r.result.filledUser) filledUser = true;
        if (r.result.filledPass) filledPass = true;
      }
    }

    if (!filledUser && !filledPass) {
      return { ok: false, error: '未在当前页面检测到可填充的登录输入框' };
    }

    return { ok: true, filledUser, filledPass };
  } catch (_) {
    return { ok: false, error: '无法访问当前页面（浏览器受限页面）' };
  }
}
