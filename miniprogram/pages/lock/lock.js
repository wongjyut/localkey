const monitor = require('../../services/monitor');
const { vaultStore } = require('../../services/vault-store');

Page({
  data: {
    isSetupComplete: false,
    password: '',
    confirmPassword: '',
    showPassword: false,
    errorMessage: '',
    shaking: false,
    busy: false,
    offersBiometrics: false,
    biometricLabel: '生物识别',
    canSubmit: false,

    // Monitor overlay
    monitorOpen: false,
    monitorErrorCount: 0,
    monitorLogs: [],
    monitorEnvText: '',
  },

  unsubscribeMonitor: null,

  onLoad() {
    monitor.log('LockPage', 'onLoad');
    const env = monitor.getEnvSummary();
    this.setData({
      monitorEnvText: `${env.model} · 微信 ${env.wechatVersion} · 基础库 ${env.sdkVersion}`,
    });
    this.unsubscribeMonitor = monitor.subscribe((snap) => {
      this.setData({
        monitorErrorCount: snap.errorCount,
        monitorLogs: snap.logs.slice(0, 30),
      });
    });
  },

  onUnload() {
    if (this.unsubscribeMonitor) {
      this.unsubscribeMonitor();
      this.unsubscribeMonitor = null;
    }
  },

  async onShow() {
    monitor.log('LockPage', 'onShow');
    if (vaultStore.isUnlocked) {
      wx.reLaunch({ url: '/pages/vault/vault' });
      return;
    }

    const isSetupComplete = vaultStore.isSetupComplete;
    const cap = await vaultStore.detectBiometrics();
    const hasBioKey = isSetupComplete ? await vaultStore.hasBiometricKeyStored() : false;
    const offersBiometrics =
      isSetupComplete && vaultStore.getBiometricsEnabled() && cap.supported && hasBioKey;

    this.setData({
      isSetupComplete,
      offersBiometrics,
      biometricLabel: cap.label,
      password: '',
      confirmPassword: '',
      errorMessage: '',
      canSubmit: false,
    });

    if (offersBiometrics) {
      this.onBiometricUnlock();
    }
  },

  onPasswordInput(e) {
    const password = (e.detail && e.detail.value) || '';
    this.setData({
      password,
      errorMessage: '',
      canSubmit: password.length > 0 && (this.data.isSetupComplete || this.data.confirmPassword.length > 0),
    });
  },

  onConfirmInput(e) {
    const confirmPassword = (e.detail && e.detail.value) || '';
    this.setData({
      confirmPassword,
      errorMessage: '',
      canSubmit: this.data.password.length > 0 && confirmPassword.length > 0,
    });
  },

  onToggleShowPassword() {
    this.setData({ showPassword: !this.data.showPassword });
  },

  triggerShake(message) {
    wx.vibrateShort({ type: 'medium' });
    this.setData({ errorMessage: message, shaking: true });
    setTimeout(() => {
      this.setData({ shaking: false });
    }, 420);
  },

  onSubmit() {
    if (!this.data.canSubmit || this.data.busy) return;
    if (this.data.isSetupComplete) {
      this.handleUnlock();
    } else {
      this.handleSetup();
    }
  },

  handleSetup() {
    const { password, confirmPassword } = this.data;
    if (password.trim().length < 4) {
      this.triggerShake('主密码至少需要 4 位');
      return;
    }
    if (password !== confirmPassword) {
      this.triggerShake('两次输入的主密码不一致');
      return;
    }

    this.setData({ busy: true, errorMessage: '' });
    wx.showLoading({ title: '正在加密初始化…', mask: true });

    setTimeout(async () => {
      const res = await vaultStore.setupMasterPassword(password);
      wx.hideLoading();
      this.setData({ busy: false });
      if (res.ok) {
        this.setData({ password: '', confirmPassword: '' });
        wx.reLaunch({ url: '/pages/vault/vault' });
      } else {
        this.triggerShake(res.error || '创建失败');
      }
    }, 40);
  },

  handleUnlock() {
    const { password } = this.data;
    this.setData({ busy: true, errorMessage: '' });
    wx.showLoading({ title: '正在验证…', mask: true });

    setTimeout(async () => {
      const res = await vaultStore.unlockWithPassword(password);
      wx.hideLoading();
      this.setData({ busy: false });
      if (res.ok) {
        this.setData({ password: '' });
        wx.reLaunch({ url: '/pages/vault/vault' });
      } else {
        this.triggerShake(res.error || '主密码不正确');
      }
    }, 40);
  },

  async onBiometricUnlock() {
    if (this.data.busy) return;
    this.setData({ busy: true, errorMessage: '' });
    const res = await vaultStore.unlockWithBiometrics();
    this.setData({ busy: false });
    if (res.ok) {
      wx.reLaunch({ url: '/pages/vault/vault' });
    } else if (res.error) {
      this.setData({ errorMessage: res.error });
    }
  },

  // Monitor actions
  onToggleMonitor() {
    this.setData({ monitorOpen: !this.data.monitorOpen });
  },

  onCopyMonitorLogs() {
    wx.setClipboardData({
      data: monitor.formatReportText(),
      success: () => {
        wx.showToast({ title: '诊断日志已复制', icon: 'none' });
      },
    });
  },

  onClearMonitorLogs() {
    monitor.clear();
  },

  noop() {},
});
