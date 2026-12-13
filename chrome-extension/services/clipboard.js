/**
 * Clipboard service with live countdown and automatic clearing.
 */
class ClipboardService {
  constructor() {
    this.activeTag = null;
    this.remainingSeconds = 0;
    this._interval = null;
    this._resetTimeout = null;
    this._listeners = new Set();
  }

  subscribe(fn) {
    this._listeners.add(fn);
    return () => this._listeners.delete(fn);
  }

  _notify() {
    const snapshot = {
      activeTag: this.activeTag,
      remainingSeconds: this.remainingSeconds,
    };
    for (const fn of this._listeners) {
      try {
        fn(snapshot);
      } catch (_) {
        // ignore listener error
      }
    }
  }

  _clearTimers() {
    if (this._interval) {
      clearInterval(this._interval);
      this._interval = null;
    }
    if (this._resetTimeout) {
      clearTimeout(this._resetTimeout);
      this._resetTimeout = null;
    }
  }

  async copy(text, { tag, clearAfter = 0 } = {}) {
    if (!text) return false;
    try {
      await navigator.clipboard.writeText(text);
    } catch (_) {
      // Fallback for restricted contexts
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }

    this._clearTimers();
    this.activeTag = tag || null;
    this.remainingSeconds = clearAfter > 0 ? clearAfter : 0;
    this._notify();

    if (clearAfter > 0) {
      this._interval = setInterval(async () => {
        this.remainingSeconds = Math.max(0, this.remainingSeconds - 1);
        if (this.remainingSeconds <= 0) {
          this._clearTimers();
          this.activeTag = null;
          try {
            await navigator.clipboard.writeText('');
          } catch (_) {
            // Clipboard write requires focused document; ignore if popup closed
          }
        }
        this._notify();
      }, 1000);
    } else {
      this._resetTimeout = setTimeout(() => {
        this.activeTag = null;
        this._notify();
      }, 1600);
    }

    return true;
  }

  reset() {
    this._clearTimers();
    this.activeTag = null;
    this.remainingSeconds = 0;
    this._notify();
  }
}

export const clipboardService = new ClipboardService();
