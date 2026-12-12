import { clipboardService } from './services/clipboard';
import { vaultStore } from './services/vault-store';

App({
  onLaunch() {
    vaultStore.detectBiometrics();
  },

  onHide() {
    const lockedNow = vaultStore.handleBackgroundTransition();
    if (lockedNow) {
      this.redirectToLockIfNeeded();
    }
  },

  onShow() {
    clipboardService.checkPendingClear();
    const lockedNow = vaultStore.handleForegroundTransition();
    if (lockedNow) {
      this.redirectToLockIfNeeded();
    }
  },

  redirectToLockIfNeeded() {
    const pages = getCurrentPages();
    const top = pages[pages.length - 1];
    if (top && top.route !== 'pages/lock/lock') {
      wx.reLaunch({ url: '/pages/lock/lock' });
    }
  },
});
