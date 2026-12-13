let activeTag = null;
let remainingSeconds = 0;
let clearAtTimestamp = 0;
let lastCopiedText = '';
let timer = null;
const listeners = [];

function getState() {
  return {
    activeTag: activeTag,
    remainingSeconds: remainingSeconds,
  };
}

function notify() {
  const snapshot = getState();
  for (let i = 0; i < listeners.length; i++) {
    try {
      listeners[i](snapshot);
    } catch (_) {}
  }
}

function clearTimer() {
  if (timer !== null) {
    clearInterval(timer);
    clearTimeout(timer);
    timer = null;
  }
}

function performClearIfUnchanged() {
  clearTimer();
  const expected = lastCopiedText;
  activeTag = null;
  remainingSeconds = 0;
  clearAtTimestamp = 0;
  lastCopiedText = '';
  notify();

  if (!expected) return;
  wx.getClipboardData({
    success: function (res) {
      if (res && res.data === expected) {
        wx.setClipboardData({ data: ' ' });
      }
    },
  });
}

function subscribe(listener) {
  listeners.push(listener);
  listener(getState());
  return function () {
    const idx = listeners.indexOf(listener);
    if (idx !== -1) listeners.splice(idx, 1);
  };
}

function copy(text, tag, clearAfterSeconds) {
  clearTimer();
  lastCopiedText = text;
  activeTag = tag;

  wx.setClipboardData({
    data: text,
    success: function () {
      wx.vibrateShort({ type: 'light' });
    },
  });

  if (clearAfterSeconds <= 0) {
    remainingSeconds = 0;
    clearAtTimestamp = 0;
    notify();
    timer = setTimeout(function () {
      if (activeTag === tag) {
        activeTag = null;
        notify();
      }
    }, 1800);
    return;
  }

  remainingSeconds = clearAfterSeconds;
  clearAtTimestamp = Date.now() + clearAfterSeconds * 1000;
  notify();

  timer = setInterval(function () {
    const left = Math.ceil((clearAtTimestamp - Date.now()) / 1000);
    if (left > 0) {
      remainingSeconds = left;
      notify();
    } else {
      performClearIfUnchanged();
    }
  }, 1000);
}

function checkPendingClear() {
  if (clearAtTimestamp > 0 && Date.now() >= clearAtTimestamp) {
    performClearIfUnchanged();
  }
}

module.exports = {
  clipboardService: {
    subscribe: subscribe,
    getState: getState,
    copy: copy,
    checkPendingClear: checkPendingClear,
  },
};
