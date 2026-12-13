const AUTO_LOCK_ALARM = 'locker-auto-lock';
const SESSION_KEYS = {
  activeKeyB64: 'locker.session.active_key',
  unlockedAt: 'locker.session.unlocked_at',
};

async function clearSession() {
  if (chrome.storage.session) {
    await chrome.storage.session.remove([SESSION_KEYS.activeKeyB64, SESSION_KEYS.unlockedAt]);
  }
  await chrome.alarms.clear(AUTO_LOCK_ALARM);
}

async function scheduleAutoLock(seconds) {
  await chrome.alarms.clear(AUTO_LOCK_ALARM);
  if (typeof seconds === 'number' && seconds > 0) {
    // Chrome alarms minimum granularity is ~30s in MV3, delayInMinutes handles sub-minute safely
    const delayInMinutes = Math.max(seconds / 60, 0.5);
    await chrome.alarms.create(AUTO_LOCK_ALARM, { delayInMinutes });
  }
}

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === AUTO_LOCK_ALARM) {
    await clearSession();
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || !message.type) return;

  if (message.type === 'TOUCH_SESSION') {
    scheduleAutoLock(message.autoLockSeconds)
      .then(() => sendResponse({ ok: true }))
      .catch(() => sendResponse({ ok: false }));
    return true;
  }

  if (message.type === 'LOCK_NOW') {
    clearSession()
      .then(() => sendResponse({ ok: true }))
      .catch(() => sendResponse({ ok: false }));
    return true;
  }
});

// Ensure side panel does not override action click (action opens popup; side panel opened via button)
if (chrome.sidePanel && chrome.sidePanel.setPanelBehavior) {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: false }).catch(() => {});
}
