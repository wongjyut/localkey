import {
  AUTO_LOCK_OPTIONS,
  BRAND_VISUALS,
  CLIPBOARD_CLEAR_OPTIONS,
  VAULT_CATEGORIES,
  getCategoryTint,
  getItemInitial,
  getPlatformBadge,
  matchItemToHostname,
} from './models/vault.js';
import { analytics } from './services/analytics.js';
import { autofillActiveTab, getActiveTabInfo } from './services/autofill.js';
import { clipboardService } from './services/clipboard.js';
import { evaluatePasswordStrength, generatePassword } from './services/password-generator.js';
import { vaultStore } from './services/vault-store.js';

const appEl = document.getElementById('app');
const modalRoot = document.getElementById('modal-root');
const toastEl = document.getElementById('toast');
const importFileInput = document.getElementById('import-file-input');

const params = new URLSearchParams(window.location.search);
const isSidePanelMode = params.get('mode') === 'sidepanel';
if (isSidePanelMode) {
  document.documentElement.classList.add('mode-sidepanel');
}

const ICONS = {
  lock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>`,
  shield: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
  sliders: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="17" x2="20" y2="17"/><circle cx="9" cy="7" r="2" fill="currentColor"/><circle cx="15" cy="17" r="2" fill="currentColor"/></svg>`,
  sidepanel: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><line x1="15" y1="4" x2="15" y2="20"/></svg>`,
  search: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="11" cy="11" r="7.5"/><path d="M20 20l-3.5-3.5"/></svg>`,
  plus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>`,
  eye: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`,
  eyeOff: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`,
  user: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>`,
  key: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="7.5" cy="15.5" r="4.5"/><path d="M11 12l9-9M17 6l3 3"/></svg>`,
  copy: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
  upload: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>`,
  download: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
  cloud: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M19.35 10.04A7.49 7.49 0 0 0 12 4C9.11 4 6.6 5.64 5.35 8.04A5.994 5.994 0 0 0 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96z"/></svg>`,
  external: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>`,
};

const state = {
  view: 'lock', // 'lock' | 'vault' | 'detail' | 'settings'
  activeTab: null,
  lockShowPassword: false,
  lockError: '',
  lockBusy: false,
  searchText: '',
  selectedCategory: '',
  selectedIndex: 0,
  flatVisibleItems: [], // [{ item, isMatched }]
  activeTag: null,
  remainingSeconds: 0,
  detailMode: 'add',
  detailDraft: null,
  detailRevealPassword: false,
  detailShowGenerator: false,
  genLength: 16,
  genUppercase: true,
  genDigits: true,
  genSymbols: true,
};

let toastTimer = null;
function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.remove('show');
  }, 1800);
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderAvatar(item) {
  const badge = getPlatformBadge(item);
  if (badge === 'google') return `<div class="avatar badge-google"><span class="badge-text-google">G</span></div>`;
  if (badge === 'apple') return `<div class="avatar badge-apple">${ICONS.cloud}</div>`;
  if (badge === 'notion') return `<div class="avatar badge-notion"><span class="badge-text-notion">N</span></div>`;
  if (badge === 'alipay') return `<div class="avatar badge-alipay">支</div>`;
  if (badge === 'netflix') return `<div class="avatar badge-netflix">N</div>`;
  if (badge === 'github') return `<div class="avatar badge-github">GH</div>`;
  if (badge === 'wechat') return `<div class="avatar badge-wechat">微</div>`;
  if (badge === 'figma') return `<div class="avatar badge-figma"><div class="figma-grid"><span></span><span></span><span></span><span></span><span></span></div></div>`;
  const visual = BRAND_VISUALS[badge];
  if (visual) {
    return `<div class="avatar" style="background:${visual.bg};color:${visual.fg};border-color:transparent;font-size:${visual.size}px;">${escapeHtml(visual.text)}</div>`;
  }
  const tint = getCategoryTint(item.category);
  const initial = escapeHtml(getItemInitial(item.title));
  return `<div class="avatar" style="color:${tint}">${initial}</div>`;
}

// ============================================================================
// Modal Helpers
// ============================================================================

function closeModal() {
  modalRoot.classList.add('hidden');
  modalRoot.setAttribute('aria-hidden', 'true');
  modalRoot.innerHTML = '';
}

function openModal({ title, desc, bodyHtml = '', confirmText = '确定', confirmClass = 'btn-primary', onConfirm }) {
  modalRoot.innerHTML = `
    <div class="modal-card" role="dialog" aria-modal="true">
      <h3 class="modal-title">${escapeHtml(title)}</h3>
      ${desc ? `<p class="modal-desc">${escapeHtml(desc)}</p>` : ''}
      ${bodyHtml}
      <div id="modal-error" class="field-error" style="display:none"></div>
      <div class="modal-actions">
        <button type="button" class="btn-neutral" data-modal-cancel>取消</button>
        <button type="button" class="${confirmClass}" data-modal-confirm>${escapeHtml(confirmText)}</button>
      </div>
    </div>
  `;
  modalRoot.classList.remove('hidden');
  modalRoot.setAttribute('aria-hidden', 'false');

  const firstInput = modalRoot.querySelector('input');
  if (firstInput) setTimeout(() => firstInput.focus(), 20);

  const errEl = modalRoot.querySelector('#modal-error');
  const setErr = (msg) => {
    errEl.textContent = msg;
    errEl.style.display = msg ? 'block' : 'none';
  };

  const handleConfirm = async () => {
    const confirmBtn = modalRoot.querySelector('[data-modal-confirm]');
    if (confirmBtn) confirmBtn.disabled = true;
    try {
      const shouldClose = await onConfirm(modalRoot, setErr);
      if (shouldClose !== false) closeModal();
    } finally {
      if (confirmBtn) confirmBtn.disabled = false;
    }
  };

  modalRoot.querySelector('[data-modal-cancel]').addEventListener('click', closeModal);
  modalRoot.querySelector('[data-modal-confirm]').addEventListener('click', handleConfirm);
  modalRoot.addEventListener(
    'click',
    (e) => {
      if (e.target === modalRoot) closeModal();
    },
    { once: true }
  );
  modalRoot.querySelectorAll('input').forEach((inp) => {
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleConfirm();
      }
    });
  });
}

// ============================================================================
// Actions
// ============================================================================

async function doAutofill(item) {
  if (!item) return;
  vaultStore.touchSession();
  const res = await autofillActiveTab({ username: item.username, password: item.password });
  analytics.track('autofill_result', {
    ok: Boolean(res.ok),
    filledUser: Boolean(res.filledUser),
    filledPass: Boolean(res.filledPass),
  });
  if (res.ok) {
    const parts = [];
    if (res.filledUser) parts.push('账号');
    if (res.filledPass) parts.push('密码');
    showToast(`已填充 ${item.title} ${parts.join('与')}`);
  } else {
    showToast(res.error || '填充失败');
  }
}

async function doCopyUsername(item) {
  if (!item || !item.username) return;
  vaultStore.touchSession();
  await clipboardService.copy(item.username, { tag: `${item.id}-user`, clearAfter: 0 });
  analytics.track('copy_action', { field: 'user' });
  showToast('已复制账号');
}

async function doCopyPassword(item) {
  if (!item || !item.password) return;
  vaultStore.touchSession();
  const clearAfter = vaultStore.getClipboardClearSeconds();
  await clipboardService.copy(item.password, { tag: `${item.id}-pass`, clearAfter });
  analytics.track('copy_action', { field: 'pass' });
  showToast(clearAfter > 0 ? `已复制密码 · ${clearAfter}s 后清空` : '已复制密码');
}

// ============================================================================
// Renderers
// ============================================================================

function render() {
  if (state.view === 'lock') {
    renderLockScreen();
  } else if (state.view === 'vault') {
    renderVaultView();
  } else if (state.view === 'detail') {
    renderDetailView();
  } else if (state.view === 'settings') {
    renderSettingsView();
  }
}

function renderLockScreen() {
  const isSetup = !vaultStore.isSetupComplete;
  appEl.innerHTML = `
    <div class="lock-screen">
      <div class="lock-inner">
        <div class="lock-emblem">${ICONS.lock}</div>
        <h1 class="lock-title">${isSetup ? '创建 LocalKey 密码库' : '解锁 LocalKey'}</h1>
        <p class="lock-subtitle">
          ${isSetup
            ? '记录仅在本机加密保存，与 iOS / 小程序完全互通。请设置至少 4 位主密码并牢记。'
            : '输入主密码，解锁保存在本机的加密记录。'}
        </p>
        <form id="lock-form">
          <div class="lock-fields" id="lock-fields">
            <div class="input-box">
              <input
                id="lock-password"
                class="mono"
                type="${state.lockShowPassword ? 'text' : 'password'}"
                placeholder="${isSetup ? '设置主密码（至少 4 位）' : '主密码'}"
                autocomplete="${isSetup ? 'new-password' : 'current-password'}"
                required
              />
              <button type="button" class="icon-act" id="toggle-lock-pwd" title="${state.lockShowPassword ? '隐藏' : '显示'}">
                ${state.lockShowPassword ? ICONS.eyeOff : ICONS.eye}
              </button>
            </div>
            ${isSetup ? `
              <div class="input-box">
                <input
                  id="lock-confirm"
                  class="mono"
                  type="${state.lockShowPassword ? 'text' : 'password'}"
                  placeholder="再次确认主密码"
                  autocomplete="new-password"
                  required
                />
              </div>
            ` : ''}
            ${state.lockError ? `<div class="field-error">${escapeHtml(state.lockError)}</div>` : ''}
          </div>
          <button type="submit" class="btn-primary btn-full" id="lock-submit" ${state.lockBusy ? 'disabled' : ''}>
            ${state.lockBusy ? '验证中…' : (isSetup ? '创建密码库' : '解锁')}
          </button>
        </form>
        <div class="lock-footer">
          ${ICONS.shield}
          <span>PBKDF2-SHA256 · AES-256-GCM 本地加密</span>
        </div>
      </div>
    </div>
  `;

  const pwdInput = document.getElementById('lock-password');
  const confirmInput = document.getElementById('lock-confirm');
  setTimeout(() => pwdInput && pwdInput.focus(), 20);

  document.getElementById('toggle-lock-pwd').addEventListener('click', () => {
    const val = pwdInput.value;
    const cval = confirmInput ? confirmInput.value : '';
    state.lockShowPassword = !state.lockShowPassword;
    renderLockScreen();
    const newPwd = document.getElementById('lock-password');
    const newConfirm = document.getElementById('lock-confirm');
    if (newPwd) {
      newPwd.value = val;
      newPwd.focus();
    }
    if (newConfirm) newConfirm.value = cval;
  });

  document.getElementById('lock-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.lockBusy) return;
    const password = pwdInput.value;
    if (isSetup) {
      const confirm = confirmInput.value;
      if (password.trim().length < 4) {
        triggerLockError('主密码至少需要 4 位');
        return;
      }
      if (password !== confirm) {
        triggerLockError('两次输入的主密码不一致');
        return;
      }
    }

    state.lockBusy = true;
    state.lockError = '';
    const btn = document.getElementById('lock-submit');
    if (btn) {
      btn.disabled = true;
      btn.textContent = isSetup ? '创建中…' : '解锁中…';
    }

    const res = isSetup
      ? await vaultStore.setupMasterPassword(password)
      : await vaultStore.unlockWithPassword(password);

    state.lockBusy = false;
    if (!res.ok) {
      triggerLockError(res.error || '操作失败');
      return;
    }

    analytics.track(isSetup ? 'vault_setup' : 'vault_unlock');
    state.activeTab = await getActiveTabInfo();
    state.selectedIndex = 0;
    state.view = 'vault';
    render();
  });
}

function triggerLockError(msg) {
  state.lockError = msg;
  renderLockScreen();
  const fields = document.getElementById('lock-fields');
  if (fields) {
    fields.classList.add('shake');
    setTimeout(() => fields.classList.remove('shake'), 300);
  }
}

// ============================================================================
// Vault Command Palette
// ============================================================================

function getFilteredAndGroupedItems() {
  const all = vaultStore.getItems();
  const query = state.searchText.trim().toLowerCase();
  const activeHost = state.activeTab ? state.activeTab.hostname : '';

  const filtered = all
    .filter((item) => {
      if (state.selectedCategory && item.category !== state.selectedCategory) {
        return false;
      }
      if (!query) return true;
      return (
        (item.title || '').toLowerCase().includes(query) ||
        (item.username || '').toLowerCase().includes(query) ||
        (item.secondaryContact || '').toLowerCase().includes(query) ||
        (item.url || '').toLowerCase().includes(query) ||
        (item.notes || '').toLowerCase().includes(query)
      );
    })
    .sort((a, b) => {
      if (Boolean(a.isPinned) !== Boolean(b.isPinned)) {
        return a.isPinned ? -1 : 1;
      }
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });

  let matched = [];
  if (activeHost && !query && !state.selectedCategory) {
    matched = filtered
      .map((item) => ({ item, score: matchItemToHostname(item, activeHost) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((x) => x.item);
  }

  const matchedIds = new Set(matched.map((x) => x.id));
  const rest = filtered.filter((x) => !matchedIds.has(x.id));
  const pinned = rest.filter((x) => x.isPinned);
  const other = rest.filter((x) => !x.isPinned);

  return { totalCount: all.length, filteredCount: filtered.length, matched, pinned, other };
}

function renderCmdRow(item, flatIndex, { isMatched = false } = {}) {
  const userTag = `${item.id}-user`;
  const passTag = `${item.id}-pass`;
  const userCopied = state.activeTag === userTag;
  const passCopied = state.activeTag === passTag;
  const hasCopied = userCopied || passCopied;
  const isSelected = flatIndex === state.selectedIndex;
  const subtitle = item.username || item.category || '其他';
  const shortcutNum = flatIndex < 9 ? `⌘${flatIndex + 1}` : '';

  const copiedHtml = passCopied
    ? `<span class="copied-badge">${state.remainingSeconds > 0 ? `✓ ${state.remainingSeconds}s` : '✓ 已复制'}</span>`
    : userCopied
      ? `<span class="copied-badge">✓ 已复制</span>`
      : '';

  return `
    <div class="cmd-row ${isSelected ? 'selected' : ''} ${isMatched ? 'matched' : ''} ${hasCopied ? 'has-copied' : ''}" data-flat-idx="${flatIndex}" data-item-id="${escapeHtml(item.id)}">
      <button type="button" class="cmd-row-main" data-open-item="${escapeHtml(item.id)}">
        ${renderAvatar(item)}
        <div class="row-text">
          <div class="row-title">${escapeHtml(item.title)}</div>
          <div class="row-sub">${escapeHtml(subtitle)}</div>
        </div>
      </button>
      ${shortcutNum ? `<span class="row-idle-meta">${shortcutNum}</span>` : ''}
      <div class="row-hover-actions">
        ${copiedHtml || `
          ${isMatched && (item.username || item.password) ? `
            <button type="button" class="fill-pill" data-fill-item="${escapeHtml(item.id)}" title="一键填充到当前网页 (Enter)">
              <span>填充</span><span class="fill-pill-kbd">↵</span>
            </button>
          ` : ''}
          ${item.username ? `
            <button type="button" class="icon-act" data-copy-user="${escapeHtml(item.id)}" title="复制账号">${ICONS.user}</button>
          ` : ''}
          ${item.password ? `
            <button type="button" class="icon-act" data-copy-pass="${escapeHtml(item.id)}" title="复制密码 (⌘C)">${ICONS.key}</button>
          ` : ''}
        `}
      </div>
    </div>
  `;
}

function renderVaultListContent() {
  const listContainer = document.getElementById('cmd-list-area');
  if (!listContainer) return;

  const { totalCount, filteredCount, matched, pinned, other } = getFilteredAndGroupedItems();

  const filterStrip = document.getElementById('filter-strip');
  if (filterStrip) {
    filterStrip.style.display = totalCount > 0 ? 'flex' : 'none';
  }

  // Build flat list for keyboard navigation
  const flat = [];
  matched.forEach((item) => flat.push({ item, isMatched: true }));
  pinned.forEach((item) => flat.push({ item, isMatched: false }));
  other.forEach((item) => flat.push({ item, isMatched: false }));
  state.flatVisibleItems = flat;

  if (state.selectedIndex >= flat.length) {
    state.selectedIndex = Math.max(0, flat.length - 1);
  }

  if (filteredCount === 0) {
    const isCompletelyEmpty = totalCount === 0 && !state.searchText;
    const title = totalCount === 0
      ? '密码库尚无记录'
      : state.searchText
        ? '没有匹配的记录'
        : `「${state.selectedCategory}」暂无记录`;
    const desc = totalCount === 0
      ? '记录在本地 AES-256-GCM 加密保存，与 LocalKey iOS / 小程序无缝互通。'
      : state.searchText
        ? '试试其他关键词或按 Esc 清除搜索。'
        : '点击右上角 + 或下方按钮添加记录。';

    listContainer.innerHTML = `
      <div class="empty-state">
        <div class="empty-emblem">${totalCount === 0 ? ICONS.lock : ICONS.search}</div>
        <h2 class="empty-title">${escapeHtml(title)}</h2>
        <p class="empty-desc">${escapeHtml(desc)}</p>
        ${!state.searchText ? `
          <div class="empty-actions">
            <button type="button" class="btn-primary" data-add-item>
              ${ICONS.plus}<span>新建记录</span>
            </button>
            ${isCompletelyEmpty ? `
              <button type="button" class="btn-neutral" data-import-backup>
                <span>导入备份</span>
              </button>
            ` : ''}
          </div>
        ` : ''}
      </div>
    `;
    bindVaultListEvents(listContainer);
    return;
  }

  let idx = 0;
  let html = '';

  if (matched.length > 0) {
    html += `
      <div class="cmd-group-label">
        <span class="live-dot"></span>
        <span>当前标签页 · ${escapeHtml(state.activeTab.hostname)}</span>
      </div>
      ${matched.map((item) => renderCmdRow(item, idx++, { isMatched: true })).join('')}
    `;
  }

  if (pinned.length > 0) {
    html += `
      <div class="cmd-group-label"><span>置顶</span></div>
      ${pinned.map((item) => renderCmdRow(item, idx++)).join('')}
    `;
  }

  if (other.length > 0) {
    html += `
      <div class="cmd-group-label"><span>${matched.length > 0 || pinned.length > 0 ? '所有记录' : `全部 · ${other.length}`}</span></div>
      ${other.map((item) => renderCmdRow(item, idx++)).join('')}
    `;
  }

  listContainer.innerHTML = `<div class="cmd-list">${html}</div>`;
  bindVaultListEvents(listContainer);
}

function bindVaultListEvents(container) {
  container.querySelectorAll('.cmd-row').forEach((row) => {
    row.addEventListener('mouseenter', () => {
      const idx = Number(row.dataset.flatIdx);
      if (!Number.isNaN(idx) && idx !== state.selectedIndex) {
        state.selectedIndex = idx;
        container.querySelectorAll('.cmd-row.selected').forEach((el) => el.classList.remove('selected'));
        row.classList.add('selected');
      }
    });
  });

  container.querySelectorAll('[data-open-item]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = vaultStore.getItemById(btn.dataset.openItem);
      if (item) openDetailEdit(item);
    });
  });

  container.querySelectorAll('[data-fill-item]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const item = vaultStore.getItemById(btn.dataset.fillItem);
      if (item) doAutofill(item);
    });
  });

  container.querySelectorAll('[data-copy-user]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const item = vaultStore.getItemById(btn.dataset.copyUser);
      if (item) doCopyUsername(item);
    });
  });

  container.querySelectorAll('[data-copy-pass]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const item = vaultStore.getItemById(btn.dataset.copyPass);
      if (item) doCopyPassword(item);
    });
  });

  container.querySelectorAll('[data-add-item]').forEach((btn) => {
    btn.addEventListener('click', openDetailAdd);
  });

  container.querySelectorAll('[data-import-backup]').forEach((btn) => {
    btn.addEventListener('click', () => {
      importFileInput.value = '';
      importFileInput.click();
    });
  });
}

function renderVaultView() {
  const totalCount = vaultStore.getItems().length;
  const showSidePanelBtn = !isSidePanelMode && Boolean(chrome.sidePanel && chrome.sidePanel.open);

  appEl.innerHTML = `
    <div class="cmd-view">
      <div class="cmd-bar">
        <span class="cmd-search-icon">${ICONS.search}</span>
        <input
          id="vault-search"
          class="cmd-input"
          type="text"
          placeholder="搜索密码库、账号或网址…"
          value="${escapeHtml(state.searchText)}"
        />
        <button
          type="button"
          id="search-clear"
          class="cmd-clear"
          style="display:${state.searchText ? 'inline-flex' : 'none'}"
          title="清除搜索 (Esc)"
        >×</button>
        <div class="cmd-bar-actions">
          <button type="button" class="icon-act" id="btn-header-add" title="新建记录 (⌘N)">${ICONS.plus}</button>
          ${showSidePanelBtn ? `
            <button type="button" class="icon-act" id="btn-sidepanel" title="在侧边栏打开">${ICONS.sidepanel}</button>
          ` : ''}
          <button type="button" class="icon-act" id="btn-lock-now" title="立即锁定">${ICONS.lock}</button>
          <button type="button" class="icon-act" id="btn-settings" title="设置与备份">${ICONS.sliders}</button>
        </div>
      </div>

      <div id="filter-strip" class="filter-strip" style="display:${totalCount > 0 ? 'flex' : 'none'}">
        <button type="button" class="filter-chip ${state.selectedCategory === '' ? 'active' : ''}" data-cat="">全部</button>
        ${VAULT_CATEGORIES.map(
          (c) => `<button type="button" class="filter-chip ${state.selectedCategory === c.value ? 'active' : ''}" data-cat="${escapeHtml(c.value)}">${escapeHtml(c.label)}</button>`
        ).join('')}
      </div>

      <div id="cmd-list-area" style="flex:1;display:flex;flex-direction:column;min-height:0;"></div>

      <footer class="cmd-footer">
        <span class="cmd-footer-left">
          ${ICONS.shield}
          <span>LocalKey</span>
        </span>
        <span class="cmd-footer-hints">
          <span class="cmd-hint-item"><kbd class="kbd">↵</kbd> 填充 / 打开</span>
          <span class="cmd-hint-item"><kbd class="kbd">⌘C</kbd> 密码</span>
        </span>
      </footer>
    </div>
  `;

  renderVaultListContent();

  const searchInput = document.getElementById('vault-search');
  const clearBtn = document.getElementById('search-clear');
  setTimeout(() => searchInput && searchInput.focus(), 10);

  searchInput.addEventListener('input', () => {
    state.searchText = searchInput.value;
    state.selectedIndex = 0;
    clearBtn.style.display = state.searchText ? 'inline-flex' : 'none';
    renderVaultListContent();
  });

  clearBtn.addEventListener('click', () => {
    state.searchText = '';
    state.selectedIndex = 0;
    searchInput.value = '';
    clearBtn.style.display = 'none';
    searchInput.focus();
    renderVaultListContent();
  });

  document.querySelectorAll('#filter-strip .filter-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cat = btn.dataset.cat;
      state.selectedCategory = state.selectedCategory === cat ? '' : cat;
      state.selectedIndex = 0;
      document.querySelectorAll('#filter-strip .filter-chip').forEach((el) => {
        el.classList.toggle('active', el.dataset.cat === state.selectedCategory);
      });
      renderVaultListContent();
    });
  });

  document.getElementById('btn-header-add').addEventListener('click', openDetailAdd);

  document.getElementById('btn-lock-now').addEventListener('click', async () => {
    clipboardService.reset();
    analytics.track('vault_lock');
    await vaultStore.lock();
    state.lockError = '';
    state.view = 'lock';
    render();
  });

  document.getElementById('btn-settings').addEventListener('click', () => {
    state.view = 'settings';
    render();
  });

  const spBtn = document.getElementById('btn-sidepanel');
  if (spBtn) {
    spBtn.addEventListener('click', async () => {
      try {
        const win = await chrome.windows.getCurrent();
        await chrome.sidePanel.open({ windowId: win.id });
        window.close();
      } catch (_) {
        showToast('无法打开侧边栏');
      }
    });
  }
}

// ============================================================================
// Detail (Add / Edit) View
// ============================================================================

function openDetailAdd() {
  const tab = state.activeTab;
  const guessedTitle = tab ? tab.hostname.split('.')[0].replace(/^./, (c) => c.toUpperCase()) : '';
  state.detailMode = 'add';
  state.detailDraft = {
    id: null,
    title: guessedTitle,
    category: state.selectedCategory || '常用账号',
    username: '',
    password: '',
    secondaryContact: '',
    url: tab ? tab.origin : '',
    notes: '',
    isPinned: false,
  };
  state.detailRevealPassword = false;
  state.detailShowGenerator = false;
  state.view = 'detail';
  render();
}

function openDetailEdit(item) {
  state.detailMode = 'edit';
  state.detailDraft = { ...item };
  state.detailRevealPassword = false;
  state.detailShowGenerator = false;
  state.view = 'detail';
  render();
}

function renderDetailView() {
  const d = state.detailDraft;
  const isEdit = state.detailMode === 'edit';
  const strength = evaluatePasswordStrength(d.password);
  const canFill = Boolean(state.activeTab && (d.username || d.password));

  appEl.innerHTML = `
    <div class="subpage">
      <header class="subpage-header">
        <button type="button" class="nav-btn" id="detail-cancel">返回</button>
        <span class="subpage-title">${isEdit ? '编辑记录' : '新建记录'}</span>
        <button type="button" class="nav-btn save" id="detail-save" ${!d.title.trim() ? 'disabled' : ''}>保存</button>
      </header>

      <div class="subpage-body">
        ${isEdit && canFill ? `
          <button type="button" class="btn-primary btn-full" id="detail-autofill">
            一键填充到 ${escapeHtml(state.activeTab.hostname)}
          </button>
        ` : ''}

        <div class="form-group">
          <div class="form-label">名称（必填）</div>
          <div class="hairline-card">
            <div class="field-row">
              <input id="f-title" class="field-input" type="text" placeholder="平台或服务名称，如 GitHub" value="${escapeHtml(d.title)}" />
            </div>
          </div>
        </div>

        <div class="form-group">
          <div class="form-label">账号与密码</div>
          <div class="hairline-card">
            <div class="field-row">
              <input id="f-username" class="field-input" type="text" placeholder="邮箱或用户名" value="${escapeHtml(d.username)}" />
              ${d.username ? `<button type="button" class="icon-act" id="detail-copy-user" title="复制账号">${ICONS.copy}</button>` : ''}
            </div>

            <div class="field-row">
              <input id="f-password" class="field-input mono" type="${state.detailRevealPassword ? 'text' : 'password'}" placeholder="密码" value="${escapeHtml(d.password)}" />
              <button type="button" class="icon-act" id="detail-toggle-pwd" title="${state.detailRevealPassword ? '隐藏' : '显示'}">
                ${state.detailRevealPassword ? ICONS.eyeOff : ICONS.eye}
              </button>
              ${d.password ? `<button type="button" class="icon-act" id="detail-copy-pass" title="复制密码">${ICONS.copy}</button>` : ''}
            </div>

            <div id="strength-container" class="field-row-col" style="display:${d.password ? 'flex' : 'none'}">
              <div class="strength-top">
                <span style="color:var(--sub)">密码强度</span>
                <span id="strength-label" style="font-weight:600;color:${strength.color}">${escapeHtml(strength.label)}</span>
              </div>
              <div class="strength-track">
                <div id="strength-bar" class="strength-bar" style="width:${strength.score}%;background:${strength.color}"></div>
              </div>
            </div>

            <div class="field-row-col">
              <button type="button" class="gen-toggle" id="toggle-generator">
                <span>强密码生成器</span>
                <span style="color:var(--sub);font-weight:500;">${state.detailShowGenerator ? '收起' : '展开'}</span>
              </button>
              <div id="generator-panel" class="gen-panel" style="display:${state.detailShowGenerator ? 'flex' : 'none'}">
                <div class="slider-row">
                  <span>长度 <strong id="gen-len-val" class="mono" style="color:var(--ink)">${state.genLength}</strong></span>
                  <input id="gen-len" type="range" min="8" max="32" step="1" value="${state.genLength}" />
                </div>
                <div class="check-grid">
                  <label class="check-chip"><input id="gen-upper" type="checkbox" ${state.genUppercase ? 'checked' : ''} /> A-Z</label>
                  <label class="check-chip"><input id="gen-digits" type="checkbox" ${state.genDigits ? 'checked' : ''} /> 0-9</label>
                  <label class="check-chip"><input id="gen-symbols" type="checkbox" ${state.genSymbols ? 'checked' : ''} /> !@#</label>
                </div>
                <button type="button" class="btn-primary btn-full" id="btn-generate">
                  ${d.password ? '生成并替换当前密码' : '生成并填入'}
                </button>
              </div>
            </div>
          </div>
        </div>

        <div class="form-group">
          <div class="form-label">整理</div>
          <div class="hairline-card">
            <div class="field-row-col">
              <div class="cat-pills" id="detail-cats">
                ${VAULT_CATEGORIES.map(
                  (c) => `<button type="button" class="cat-pill ${d.category === c.value ? 'active' : ''}" data-cat="${escapeHtml(c.value)}">${escapeHtml(c.label)}</button>`
                ).join('')}
              </div>
            </div>
            <div class="field-row">
              <span class="row-label">置顶显示</span>
              <label class="switch">
                <input id="f-pinned" type="checkbox" ${d.isPinned ? 'checked' : ''} />
                <span class="switch-slider"></span>
              </label>
            </div>
          </div>
        </div>

        <div class="form-group">
          <div class="form-label">附加信息（可选）</div>
          <div class="hairline-card">
            <div class="field-row">
              <input id="f-secondary" class="field-input mono" type="text" placeholder="绑定手机 / 辅助邮箱" value="${escapeHtml(d.secondaryContact)}" />
            </div>
            <div class="field-row">
              <input id="f-url" class="field-input" type="text" placeholder="网址（如 https://...）" value="${escapeHtml(d.url)}" />
              ${state.activeTab && !d.url ? `<button type="button" class="mini-btn" id="btn-use-current-url">当前网址</button>` : ''}
              ${d.url ? `<button type="button" class="icon-act" id="btn-open-url" title="打开网址">${ICONS.external}</button>` : ''}
            </div>
            <div class="field-row">
              <textarea id="f-notes" class="field-textarea" placeholder="备注">${escapeHtml(d.notes)}</textarea>
            </div>
          </div>
        </div>

        ${isEdit ? `
          <button type="button" class="btn-danger btn-full" id="detail-delete">删除此记录</button>
        ` : ''}
      </div>
    </div>
  `;

  const syncDraftFromInputs = () => {
    d.title = document.getElementById('f-title').value;
    d.username = document.getElementById('f-username').value;
    d.password = document.getElementById('f-password').value;
    d.secondaryContact = document.getElementById('f-secondary').value;
    d.url = document.getElementById('f-url').value;
    d.notes = document.getElementById('f-notes').value;
    d.isPinned = document.getElementById('f-pinned').checked;
  };

  const titleEl = document.getElementById('f-title');
  const saveBtn = document.getElementById('detail-save');
  titleEl.addEventListener('input', () => {
    d.title = titleEl.value;
    saveBtn.disabled = !d.title.trim();
  });

  const pwdEl = document.getElementById('f-password');
  pwdEl.addEventListener('input', () => {
    d.password = pwdEl.value;
    const st = evaluatePasswordStrength(d.password);
    const sc = document.getElementById('strength-container');
    const sl = document.getElementById('strength-label');
    const sb = document.getElementById('strength-bar');
    if (sc) sc.style.display = d.password ? 'flex' : 'none';
    if (sl) {
      sl.textContent = st.label;
      sl.style.color = st.color;
    }
    if (sb) {
      sb.style.width = `${st.score}%`;
      sb.style.background = st.color;
    }
  });

  document.getElementById('detail-toggle-pwd').addEventListener('click', () => {
    syncDraftFromInputs();
    state.detailRevealPassword = !state.detailRevealPassword;
    renderDetailView();
  });

  const copyUserBtn = document.getElementById('detail-copy-user');
  if (copyUserBtn) {
    copyUserBtn.addEventListener('click', async () => {
      syncDraftFromInputs();
      await clipboardService.copy(d.username, { tag: 'detail-user', clearAfter: 0 });
      showToast('已复制账号');
    });
  }

  const copyPassBtn = document.getElementById('detail-copy-pass');
  if (copyPassBtn) {
    copyPassBtn.addEventListener('click', async () => {
      syncDraftFromInputs();
      const clearAfter = vaultStore.getClipboardClearSeconds();
      await clipboardService.copy(d.password, { tag: 'detail-pass', clearAfter });
      showToast(clearAfter > 0 ? `已复制密码 · ${clearAfter}s 后清空` : '已复制密码');
    });
  }

  document.getElementById('toggle-generator').addEventListener('click', () => {
    syncDraftFromInputs();
    state.detailShowGenerator = !state.detailShowGenerator;
    renderDetailView();
  });

  const genLen = document.getElementById('gen-len');
  genLen.addEventListener('input', () => {
    state.genLength = Number(genLen.value);
    document.getElementById('gen-len-val').textContent = String(state.genLength);
  });

  document.getElementById('gen-upper').addEventListener('change', (e) => { state.genUppercase = e.target.checked; });
  document.getElementById('gen-digits').addEventListener('change', (e) => { state.genDigits = e.target.checked; });
  document.getElementById('gen-symbols').addEventListener('change', (e) => { state.genSymbols = e.target.checked; });

  document.getElementById('btn-generate').addEventListener('click', () => {
    syncDraftFromInputs();
    d.password = generatePassword({
      length: state.genLength,
      includeUppercase: state.genUppercase,
      includeDigits: state.genDigits,
      includeSymbols: state.genSymbols,
    });
    state.detailRevealPassword = true;
    analytics.track('password_generated', { length: state.genLength });
    renderDetailView();
    showToast('已生成强密码');
  });

  document.querySelectorAll('#detail-cats .cat-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      d.category = btn.dataset.cat;
      document.querySelectorAll('#detail-cats .cat-pill').forEach((el) => {
        el.classList.toggle('active', el.dataset.cat === d.category);
      });
    });
  });

  const useUrlBtn = document.getElementById('btn-use-current-url');
  if (useUrlBtn) {
    useUrlBtn.addEventListener('click', () => {
      syncDraftFromInputs();
      d.url = state.activeTab.origin;
      renderDetailView();
    });
  }

  const openUrlBtn = document.getElementById('btn-open-url');
  if (openUrlBtn) {
    openUrlBtn.addEventListener('click', () => {
      syncDraftFromInputs();
      const raw = d.url.trim();
      if (!raw) return;
      const target = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(raw) ? raw : `https://${raw}`;
      chrome.tabs.create({ url: target });
    });
  }

  const fillBtn = document.getElementById('detail-autofill');
  if (fillBtn) {
    fillBtn.addEventListener('click', async () => {
      syncDraftFromInputs();
      await doAutofill(d);
    });
  }

  document.getElementById('detail-cancel').addEventListener('click', () => {
    state.view = 'vault';
    render();
  });

  saveBtn.addEventListener('click', async () => {
    syncDraftFromInputs();
    if (!d.title.trim()) return;
    if (isEdit) {
      await vaultStore.updateItem(d);
      showToast('已保存修改');
    } else {
      await vaultStore.addItem(d);
      analytics.track('item_created');
      state.searchText = '';
      if (state.selectedCategory) state.selectedCategory = d.category;
      showToast('已添加记录');
    }
    state.view = 'vault';
    render();
  });

  const deleteBtn = document.getElementById('detail-delete');
  if (deleteBtn) {
    deleteBtn.addEventListener('click', () => {
      openModal({
        title: `删除「${d.title}」？`,
        desc: '此操作无法撤销。',
        confirmText: '删除',
        confirmClass: 'btn-danger',
        onConfirm: async () => {
          await vaultStore.deleteItem(d.id);
          state.view = 'vault';
          render();
          showToast('已删除记录');
        },
      });
    });
  }
}

// ============================================================================
// Settings & Backup View
// ============================================================================

async function renderSettingsView() {
  const autoLock = vaultStore.getAutoLockSeconds();
  const clipClear = vaultStore.getClipboardClearSeconds();
  const stats = await analytics.getStatsSummary();
  const fillRateText = stats.autofillTotal > 0 ? `${stats.autofillRate}%` : '—';

  appEl.innerHTML = `
    <div class="subpage">
      <header class="subpage-header">
        <button type="button" class="nav-btn" id="settings-back">返回</button>
        <span class="subpage-title">设置与备份</span>
        <span style="width:44px"></span>
      </header>

      <div class="subpage-body">
        <div class="form-group">
          <div class="form-label">安全与锁定</div>
          <div class="hairline-card">
            <div class="field-row">
              <span class="row-label">闲置自动锁定</span>
              <select id="s-autolock" class="field-select">
                ${AUTO_LOCK_OPTIONS.map(
                  (opt) => `<option value="${opt.value}" ${opt.value === autoLock ? 'selected' : ''}>${escapeHtml(opt.title)}</option>`
                ).join('')}
              </select>
            </div>
            <div class="field-row">
              <span class="row-label">复制密码后清空</span>
              <select id="s-clipclear" class="field-select">
                ${CLIPBOARD_CLEAR_OPTIONS.map(
                  (opt) => `<option value="${opt.value}" ${opt.value === clipClear ? 'selected' : ''}>${escapeHtml(opt.title)}</option>`
                ).join('')}
              </select>
            </div>
            <button type="button" class="action-row" id="s-change-pwd">
              <span class="action-row-left">${ICONS.key}<span>修改主密码</span></span>
              <span class="chevron">›</span>
            </button>
          </div>
          <div class="form-note">解锁密钥仅保存在浏览器内存会话中，关闭浏览器或超时后自动清除。</div>
        </div>

        <div class="form-group">
          <div class="form-label">数据备份与多端互通</div>
          <div class="hairline-card">
            <button type="button" class="action-row" id="s-export">
              <span class="action-row-left">${ICONS.upload}<span>导出加密备份 (.localkey)</span></span>
              <span class="chevron">›</span>
            </button>
            <button type="button" class="action-row" id="s-import">
              <span class="action-row-left">${ICONS.download}<span>导入并合并记录</span></span>
              <span class="chevron">›</span>
            </button>
          </div>
          <div class="form-note">
            采用与 LocalKey iOS / 微信小程序完全一致的加密格式（PBKDF2-HMAC-SHA256 120,000 次 + AES-256-GCM），可直接互导 .localkey / .locker 备份文件。
          </div>
        </div>

        <div class="form-group">
          <div class="form-label">匿名使用统计</div>
          <div class="hairline-card">
            <div class="field-row">
              <span class="row-label">记录匿名功能使用统计</span>
              <label class="switch">
                <input id="s-analytics" type="checkbox" ${stats.enabled ? 'checked' : ''} />
                <span class="switch-slider"></span>
              </label>
            </div>
            <div class="stats-grid">
              <div class="stat-cell">
                <span class="stat-val">${stats.unlocks}</span>
                <span class="stat-lbl">解锁次数</span>
              </div>
              <div class="stat-cell">
                <span class="stat-val">${fillRateText}</span>
                <span class="stat-lbl">填充成功率 (${stats.autofillTotal})</span>
              </div>
              <div class="stat-cell">
                <span class="stat-val">${stats.copies}</span>
                <span class="stat-lbl">复制账号/密码</span>
              </div>
              <div class="stat-cell">
                <span class="stat-val">${stats.passwordsGenerated}</span>
                <span class="stat-lbl">生成强密码</span>
              </div>
            </div>
            <button type="button" class="action-row" id="s-export-stats">
              <span class="action-row-left">${ICONS.download}<span>导出匿名统计 JSON</span></span>
              <span class="chevron">›</span>
            </button>
          </div>
          <div class="form-note">
            仅记录匿名功能计数，绝不采集任何网址、域名、账号、密码或标题。
          </div>
        </div>
      </div>
    </div>
  `;

  document.getElementById('s-analytics').addEventListener('change', async (e) => {
    await analytics.setEnabled(e.target.checked);
    showToast(e.target.checked ? '已开启匿名使用统计' : '已关闭匿名使用统计');
  });

  document.getElementById('s-export-stats').addEventListener('click', async () => {
    const summary = await analytics.getStatsSummary();
    const blob = new Blob([JSON.stringify(summary, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `localkey-usage-stats-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('已导出匿名统计 JSON');
  });

  document.getElementById('settings-back').addEventListener('click', () => {
    state.view = 'vault';
    render();
  });

  document.getElementById('s-autolock').addEventListener('change', async (e) => {
    await vaultStore.setAutoLockSeconds(Number(e.target.value));
    showToast('已更新自动锁定时间');
  });

  document.getElementById('s-clipclear').addEventListener('change', async (e) => {
    await vaultStore.setClipboardClearSeconds(Number(e.target.value));
    showToast('已更新剪贴板清空时间');
  });

  document.getElementById('s-change-pwd').addEventListener('click', () => {
    openModal({
      title: '修改主密码',
      bodyHtml: `
        <div class="input-box"><input id="m-cur" class="mono" type="password" placeholder="当前主密码" /></div>
        <div class="input-box"><input id="m-next" class="mono" type="password" placeholder="新主密码（至少 4 位）" /></div>
        <div class="input-box"><input id="m-conf" class="mono" type="password" placeholder="确认新主密码" /></div>
      `,
      confirmText: '保存',
      onConfirm: async (root, setErr) => {
        const cur = root.querySelector('#m-cur').value;
        const next = root.querySelector('#m-next').value;
        const conf = root.querySelector('#m-conf').value;
        if (next.trim().length < 4) {
          setErr('新主密码至少需要 4 位');
          return false;
        }
        if (next !== conf) {
          setErr('两次输入的新密码不一致');
          return false;
        }
        const res = await vaultStore.changeMasterPassword(cur, next);
        if (!res.ok) {
          setErr(res.error || '修改失败');
          return false;
        }
        showToast('主密码已更新');
        return true;
      },
    });
  });

  document.getElementById('s-export').addEventListener('click', () => {
    openModal({
      title: '设置备份加密密码',
      desc: '导入此 .localkey 文件到 iOS、小程序或其他浏览器时需要输入该密码。',
      bodyHtml: `<div class="input-box"><input id="m-exp-pwd" class="mono" type="password" placeholder="至少 4 位备份密码" /></div>`,
      confirmText: '导出',
      onConfirm: async (root, setErr) => {
        const pwd = root.querySelector('#m-exp-pwd').value;
        if (pwd.length < 4) {
          setErr('备份密码至少需要 4 位');
          return false;
        }
        const { filename, content } = await vaultStore.exportBackupJSON(pwd);
        const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        analytics.track('backup_export');
        showToast(`已导出 ${filename}`);
        return true;
      },
    });
  });

  document.getElementById('s-import').addEventListener('click', () => {
    importFileInput.value = '';
    importFileInput.click();
  });
}

importFileInput.addEventListener('change', async () => {
  const file = importFileInput.files && importFileInput.files[0];
  if (!file) return;
  const text = await file.text();

  openModal({
    title: '输入备份密码',
    desc: `正在导入 ${file.name}。将自动合并新记录，不会覆盖较新的本地条目。`,
    bodyHtml: `<div class="input-box"><input id="m-imp-pwd" class="mono" type="password" placeholder="备份密码" /></div>`,
    confirmText: '导入',
    onConfirm: async (root, setErr) => {
      const pwd = root.querySelector('#m-imp-pwd').value;
      if (!pwd) {
        setErr('请输入备份密码');
        return false;
      }
      try {
        const { added, updated } = await vaultStore.importBackupJSON(text, pwd);
        analytics.track('backup_import', { added, updated });
        showToast(`导入成功：新增 ${added} 条，更新 ${updated} 条`);
        if (state.view === 'vault') render();
        return true;
      } catch (err) {
        setErr((err && err.message) || '导入失败');
        return false;
      }
    },
  });
});

// ============================================================================
// Keyboard-First Command Palette Navigation
// ============================================================================

function moveSelection(delta) {
  const len = state.flatVisibleItems.length;
  if (len === 0) return;
  state.selectedIndex = (state.selectedIndex + delta + len) % len;
  const container = document.getElementById('cmd-list-area');
  if (!container) return;
  container.querySelectorAll('.cmd-row.selected').forEach((el) => el.classList.remove('selected'));
  const target = container.querySelector(`.cmd-row[data-flat-idx="${state.selectedIndex}"]`);
  if (target) {
    target.classList.add('selected');
    target.scrollIntoView({ block: 'nearest' });
  }
}

document.addEventListener('keydown', (e) => {
  if (!modalRoot.classList.contains('hidden')) {
    if (e.key === 'Escape') closeModal();
    return;
  }

  const mod = e.metaKey || e.ctrlKey;

  if (state.view === 'vault') {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      moveSelection(1);
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      moveSelection(-1);
      return;
    }
    if (e.key === 'Enter') {
      const entry = state.flatVisibleItems[state.selectedIndex];
      if (entry) {
        e.preventDefault();
        if (entry.isMatched) {
          doAutofill(entry.item);
        } else {
          openDetailEdit(entry.item);
        }
      }
      return;
    }
    if (mod && e.key.toLowerCase() === 'n') {
      e.preventDefault();
      openDetailAdd();
      return;
    }
    if (mod && e.key.toLowerCase() === 'c') {
      const sel = window.getSelection();
      const hasSelectedText = sel && sel.toString().length > 0;
      const inp = document.getElementById('vault-search');
      const inputHasSelection = inp && document.activeElement === inp && inp.selectionStart !== inp.selectionEnd;
      if (!hasSelectedText && !inputHasSelection) {
        const entry = state.flatVisibleItems[state.selectedIndex];
        if (entry && entry.item.password) {
          e.preventDefault();
          doCopyPassword(entry.item);
        }
      }
      return;
    }
    if (mod && e.key >= '1' && e.key <= '9') {
      const idx = Number(e.key) - 1;
      const entry = state.flatVisibleItems[idx];
      if (entry) {
        e.preventDefault();
        if (entry.isMatched) {
          doAutofill(entry.item);
        } else {
          doCopyPassword(entry.item);
        }
      }
      return;
    }
    if (e.key === 'Escape' && state.searchText) {
      state.searchText = '';
      state.selectedIndex = 0;
      const s = document.getElementById('vault-search');
      const clearBtn = document.getElementById('search-clear');
      if (s) s.value = '';
      if (clearBtn) clearBtn.style.display = 'none';
      renderVaultListContent();
    }
  } else if ((state.view === 'settings' || state.view === 'detail') && e.key === 'Escape') {
    state.view = 'vault';
    render();
  }
});

clipboardService.subscribe((snap) => {
  state.activeTag = snap.activeTag;
  state.remainingSeconds = snap.remainingSeconds;
  if (state.view === 'vault') {
    renderVaultListContent();
  }
});

// Refresh active tab context when user switches tabs in Side Panel mode
if (isSidePanelMode && chrome.tabs && chrome.tabs.onActivated && chrome.tabs.onUpdated) {
  const refreshActiveTab = async () => {
    state.activeTab = await getActiveTabInfo();
    if (state.view === 'vault') {
      renderVaultListContent();
    }
  };
  chrome.tabs.onActivated.addListener(refreshActiveTab);
  chrome.tabs.onUpdated.addListener((_tabId, changeInfo) => {
    if (changeInfo.url || changeInfo.status === 'complete') {
      refreshActiveTab();
    }
  });
}

// ============================================================================
// Bootstrap
// ============================================================================

async function boot() {
  await analytics.init();
  analytics.track('extension_open', { mode: isSidePanelMode ? 'sidepanel' : 'popup' });
  await vaultStore.init();
  state.activeTab = await getActiveTabInfo();
  state.view = vaultStore.isUnlocked ? 'vault' : 'lock';
  render();
}

boot();
