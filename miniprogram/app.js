const { clipboardService } = require('./services/clipboard');
const monitor = require('./services/monitor');
const { vaultStore } = require('./services/vault-store');

App({
  onLaunch(options) {
    const env = monitor.getEnvSummary();
    monitor.log('App', `onLaunch (${env.model} / SDK ${env.sdkVersion})`, {
      path: options && options.path,
      scene: options && options.scene,
    });
    vaultStore.detectBiometrics();
  },

  onHide() {
    monitor.log('App', 'onHide');
    const lockedNow = vaultStore.handleBackgroundTransition();
    if (lockedNow) {
      this.redirectToLockIfNeeded();
    }
  },

  onShow() {
    monitor.log('App', 'onShow');
    clipboardService.checkPendingClear();
    const lockedNow = vaultStore.handleForegroundTransition();
    if (lockedNow) {
      this.redirectToLockIfNeeded();
    }
  },

  onUnhandledRejection(res) {
    monitor.error('App.Rejection', 'Unhandled promise rejection', res && res.reason ? res.reason : res);
  },

  onPageNotFound(res) {
    monitor.error('App.NotFound', `Page not found: ${res && res.path}`, res);
  },

  redirectToLockIfNeeded() {
    const pages = getCurrentPages();
    const top = pages[pages.length - 1];
    if (top && top.route !== 'pages/lock/lock') {
      wx.reLaunch({ url: '/pages/lock/lock' });
    }
  },
});
