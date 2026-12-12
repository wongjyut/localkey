export interface ClipboardState {
  activeTag: string | null;
  remainingSeconds: number;
}

type Listener = (state: ClipboardState) => void;

class ClipboardService {
  private activeTag: string | null = null;
  private remainingSeconds = 0;
  private clearAtTimestamp = 0;
  private lastCopiedText = '';
  private timer: number | null = null;
  private listeners = new Set<Listener>();

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  getState(): ClipboardState {
    return {
      activeTag: this.activeTag,
      remainingSeconds: this.remainingSeconds,
    };
  }

  copy(text: string, tag: string, clearAfterSeconds: number): void {
    this.clearTimer();
    this.lastCopiedText = text;
    this.activeTag = tag;

    wx.setClipboardData({
      data: text,
      success: () => {
        wx.vibrateShort({ type: 'light' });
      },
    });

    if (clearAfterSeconds <= 0) {
      this.remainingSeconds = 0;
      this.clearAtTimestamp = 0;
      this.notify();
      this.timer = setTimeout(() => {
        if (this.activeTag === tag) {
          this.activeTag = null;
          this.notify();
        }
      }, 1800) as unknown as number;
      return;
    }

    this.remainingSeconds = clearAfterSeconds;
    this.clearAtTimestamp = Date.now() + clearAfterSeconds * 1000;
    this.notify();

    this.timer = setInterval(() => {
      const left = Math.ceil((this.clearAtTimestamp - Date.now()) / 1000);
      if (left > 0) {
        this.remainingSeconds = left;
        this.notify();
      } else {
        this.performClearIfUnchanged();
      }
    }, 1000) as unknown as number;
  }

  checkPendingClear(): void {
    if (this.clearAtTimestamp > 0 && Date.now() >= this.clearAtTimestamp) {
      this.performClearIfUnchanged();
    }
  }

  private performClearIfUnchanged(): void {
    this.clearTimer();
    const expected = this.lastCopiedText;
    this.activeTag = null;
    this.remainingSeconds = 0;
    this.clearAtTimestamp = 0;
    this.lastCopiedText = '';
    this.notify();

    if (!expected) return;
    wx.getClipboardData({
      success: (res) => {
        if (res.data === expected) {
          wx.setClipboardData({ data: ' ' });
        }
      },
    });
  }

  private clearTimer(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  private notify(): void {
    const snapshot = this.getState();
    this.listeners.forEach((fn) => fn(snapshot));
  }
}

export const clipboardService = new ClipboardService();
