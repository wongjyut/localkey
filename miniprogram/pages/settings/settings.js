const { AUTO_LOCK_OPTIONS, CLIPBOARD_CLEAR_OPTIONS } = require('../../models/vault');
const monitor = require('../../services/monitor');
const { vaultStore } = require('../../services/vault-store');

Page({
  data: {
    biometricsSupported: false,
    biometricLabel: '生物识别',
    biometricsEnabled: true,

    autoLockOptions: AUTO_LOCK_OPTIONS,
    autoLockIndex: 1,
    autoLockTitle: '30 秒后',

    clipboardOptions: CLIPBOARD_CLEAR_OPTIONS,
    clipboardIndex: 1,
    clipboardTitle: '30 秒',

    itemCount: 0,
    monitorErrorCount: 0,
    monitorLogCount: 0,

    // Modals
    modalType: '',
    currentPwd: '',
    nextPwd: '',
    confirmNextPwd: '',
    backupPwd: '',
    pendingImportText: '',
    pendingImportName: '',
    modalError: '',
    monitorLogs: [],
    monitorEnvText: '',
  },

  async onShow() {
    if (!vaultStore.isUnlocked) {
      wx.reLaunch({ url: '/pages/lock/lock' });
      return;
    }

    const cap = await vaultStore.detectBiometrics();
    const autoLockSec = vaultStore.getAutoLockSeconds();
    const autoLockIdx = Math.max(0, AUTO_LOCK_OPTIONS.findIndex((o) => o.value === autoLockSec));

    const clipSec = vaultStore.getClipboardClearSeconds();
    const clipIdx = Math.max(0, CLIPBOARD_CLEAR_OPTIONS.findIndex((o) => o.value === clipSec));

    const snap = monitor.getSnapshot();
    const env = monitor.getEnvSummary();

    this.setData({
      biometricsSupported: cap.supported,
      biometricLabel: cap.label,
      biometricsEnabled: vaultStore.getBiometricsEnabled(),
      autoLockIndex: autoLockIdx,
      autoLockTitle: AUTO_LOCK_OPTIONS[autoLockIdx].title,
      clipboardIndex: clipIdx,
      clipboardTitle: CLIPBOARD_CLEAR_OPTIONS[clipIdx].title,
      itemCount: vaultStore.getItems().length,
      monitorErrorCount: snap.errorCount,
      monitorLogCount: snap.logs.length,
      monitorLogs: snap.logs.slice(0, 30),
      monitorEnvText: `${env.model} · 微信 ${env.wechatVersion} · 基础库 ${env.sdkVersion}`,
    });
  },

  async onBiometricsChange(e) {
    const enabled = Boolean(e.detail.value);
    await vaultStore.setBiometricsEnabled(enabled);
    this.setData({ biometricsEnabled: enabled });
  },

  onAutoLockChange(e) {
    const idx = Number(e.detail.value) || 0;
    const opt = AUTO_LOCK_OPTIONS[idx];
    if (!opt) return;
    vaultStore.setAutoLockSeconds(opt.value);
    this.setData({
      autoLockIndex: idx,
      autoLockTitle: opt.title,
    });
  },

  onClipboardChange(e) {
    const idx = Number(e.detail.value) || 0;
    const opt = CLIPBOARD_CLEAR_OPTIONS[idx];
    if (!opt) return;
    vaultStore.setClipboardClearSeconds(opt.value);
    this.setData({
      clipboardIndex: idx,
      clipboardTitle: opt.title,
    });
  },

  onOpenChangePwd() {
    this.setData({
      modalType: 'changePwd',
      currentPwd: '',
      nextPwd: '',
      confirmNextPwd: '',
      modalError: '',
    });
  },

  onOpenExport() {
    this.setData({
      modalType: 'export',
      backupPwd: '',
      modalError: '',
    });
  },

  onOpenMonitor() {
    const snap = monitor.getSnapshot();
    this.setData({
      modalType: 'monitor',
      monitorLogs: snap.logs.slice(0, 30),
      monitorErrorCount: snap.errorCount,
      monitorLogCount: snap.logs.length,
    });
  },

  onCopyMonitorLogs() {
    wx.setClipboardData({
      data: monitor.formatReportText(),
      success: () => {
        wx.showToast({ title: '诊断日志已复制', icon: 'none' });
      },
    });
  },

  onStartImport() {
    wx.chooseMessageFile({
      count: 1,
      type: 'file',
      success: (res) => {
        const file = res.tempFiles && res.tempFiles[0];
        if (!file) return;
        try {
          const fs = wx.getFileSystemManager();
          const content = fs.readFileSync(file.path, 'utf8');
          this.setData({
            modalType: 'import',
            pendingImportText: content,
            pendingImportName: file.name,
            backupPwd: '',
            modalError: '',
          });
        } catch (err) {
          monitor.error('Backup', 'readFileSync failed', err);
          wx.showToast({ title: '读取文件失败', icon: 'none' });
        }
      },
    });
  },

  noop() {},

  onCloseModal() {
    this.setData({
      modalType: '',
      currentPwd: '',
      nextPwd: '',
      confirmNextPwd: '',
      backupPwd: '',
      pendingImportText: '',
      pendingImportName: '',
      modalError: '',
    });
  },

  onInputField(e) {
    const field = e.currentTarget.dataset.field;
    if (!field) return;
    this.setData({
      [field]: (e.detail && e.detail.value) || '',
      modalError: '',
    });
  },

  onConfirmChangePwd() {
    const { currentPwd, nextPwd, confirmNextPwd } = this.data;
    if (!currentPwd) {
      this.setData({ modalError: '请输入当前主密码' });
      return;
    }
    if (nextPwd.trim().length < 4) {
      this.setData({ modalError: '新主密码至少需要 4 位' });
      return;
    }
    if (nextPwd !== confirmNextPwd) {
      this.setData({ modalError: '两次输入的新主密码不一致' });
      return;
    }

    wx.showLoading({ title: '正在重新加密…', mask: true });
    setTimeout(async () => {
      const res = await vaultStore.changeMasterPassword(currentPwd, nextPwd);
      wx.hideLoading();
      if (res.ok) {
        this.onCloseModal();
        wx.showToast({ title: '主密码已更新', icon: 'success' });
      } else {
        this.setData({ modalError: res.error || '修改失败' });
      }
    }, 40);
  },

  onConfirmExport() {
    const pwd = this.data.backupPwd;
    if (pwd.trim().length < 4) {
      this.setData({ modalError: '备份密码至少需要 4 位' });
      return;
    }

    wx.showLoading({ title: '正在生成加密备份…', mask: true });
    setTimeout(async () => {
      try {
        const { filename, content } = await vaultStore.exportBackupJSON(pwd);
        const filePath = `${wx.env.USER_DATA_PATH}/${filename}`;
        const fs = wx.getFileSystemManager();
        fs.writeFileSync(filePath, content, 'utf8');
        wx.hideLoading();
        this.onCloseModal();

        wx.shareFileMessage({
          filePath,
          fileName: filename,
          success: () => {
            wx.showToast({ title: '备份已发送', icon: 'success' });
          },
          fail: (err) => {
            monitor.warn('Backup', 'shareFileMessage failed', err);
            wx.showModal({
              title: '备份文件已生成',
              content: `文件名：${filename}。请在真机预览/体验版中使用导出转发给文件传输助手。`,
              showCancel: false,
            });
          },
        });
      } catch (err) {
        wx.hideLoading();
        monitor.error('Backup', 'export failed', err);
        this.setData({ modalError: (err && err.message) || '导出失败' });
      }
    }, 40);
  },

  onConfirmImport() {
    const { pendingImportText, backupPwd } = this.data;
    if (!backupPwd) {
      this.setData({ modalError: '请输入备份密码' });
      return;
    }

    wx.showLoading({ title: '正在解密并合并…', mask: true });
    setTimeout(async () => {
      try {
        const { added, updated } = await vaultStore.importBackupJSON(pendingImportText, backupPwd);
        wx.hideLoading();
        this.onCloseModal();
        this.setData({ itemCount: vaultStore.getItems().length });
        wx.showModal({
          title: '导入完成',
          content: `新增 ${added} 条记录，更新 ${updated} 条记录。`,
          showCancel: false,
        });
      } catch (err) {
        wx.hideLoading();
        monitor.error('Backup', 'import failed', err);
        this.setData({ modalError: (err && err.message) || '密码错误或文件损坏' });
      }
    }, 40);
  },
});
