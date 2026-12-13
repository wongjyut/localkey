const { VAULT_CATEGORIES } = require('../../models/vault');
const { clipboardService } = require('../../services/clipboard');
const { evaluatePasswordStrength, generatePassword } = require('../../services/password-generator');
const { vaultStore } = require('../../services/vault-store');

Page({
  data: {
    isEditing: false,
    editingId: '',
    title: '',
    category: '邮箱',
    categories: VAULT_CATEGORIES,
    username: '',
    password: '',
    secondaryContact: '',
    url: '',
    notes: '',
    isPinned: false,

    revealPassword: false,
    strengthScore: 0,
    strengthLabel: '未输入',
    strengthColor: '#666E7A',

    showGenerator: false,
    genLength: 16,
    genUppercase: true,
    genDigits: true,
    genSymbols: true,

    canSave: false,
  },

  existingItem: null,

  onLoad(query) {
    if (!vaultStore.isUnlocked) {
      wx.reLaunch({ url: '/pages/lock/lock' });
      return;
    }

    const q = query || {};
    const id = q.id ? decodeURIComponent(q.id) : '';
    if (id) {
      const item = vaultStore.getItemById(id);
      if (item) {
        this.existingItem = item;
        const strength = evaluatePasswordStrength(item.password);
        wx.setNavigationBarTitle({ title: '编辑记录' });
        this.setData({
          isEditing: true,
          editingId: item.id,
          title: item.title,
          category: item.category,
          username: item.username,
          password: item.password,
          secondaryContact: item.secondaryContact,
          url: item.url,
          notes: item.notes,
          isPinned: item.isPinned,
          strengthScore: strength.score,
          strengthLabel: strength.label,
          strengthColor: strength.color,
          canSave: item.title.trim().length > 0,
        });
        return;
      }
    }

    const initialCat = q.category ? decodeURIComponent(q.category) : '邮箱';
    const validCat = VAULT_CATEGORIES.some((c) => c.value === initialCat) ? initialCat : '邮箱';
    wx.setNavigationBarTitle({ title: '添加记录' });
    this.setData({ category: validCat });
  },

  onTitleInput(e) {
    const title = (e.detail && e.detail.value) || '';
    this.setData({ title, canSave: title.trim().length > 0 });
  },

  onUsernameInput(e) {
    this.setData({ username: (e.detail && e.detail.value) || '' });
  },

  onPasswordInput(e) {
    const password = (e.detail && e.detail.value) || '';
    const strength = evaluatePasswordStrength(password);
    this.setData({
      password,
      strengthScore: strength.score,
      strengthLabel: strength.label,
      strengthColor: strength.color,
    });
  },

  onSecondaryInput(e) {
    this.setData({ secondaryContact: (e.detail && e.detail.value) || '' });
  },

  onUrlInput(e) {
    this.setData({ url: (e.detail && e.detail.value) || '' });
  },

  onNotesInput(e) {
    this.setData({ notes: (e.detail && e.detail.value) || '' });
  },

  onToggleReveal() {
    this.setData({ revealPassword: !this.data.revealPassword });
  },

  onCopyUsername() {
    if (!this.data.username) return;
    clipboardService.copy(this.data.username, 'detail-user', 0);
    wx.showToast({ title: '已复制账号', icon: 'none' });
  },

  onCopyPassword() {
    if (!this.data.password) return;
    const clearSec = vaultStore.getClipboardClearSeconds();
    clipboardService.copy(this.data.password, 'detail-pass', clearSec);
    wx.showToast({
      title: clearSec > 0 ? `已复制，${clearSec}s 后自动清空` : '已复制密码',
      icon: 'none',
    });
  },

  onToggleGenerator() {
    this.setData({ showGenerator: !this.data.showGenerator });
  },

  onGenLengthChange(e) {
    this.setData({ genLength: Number(e.detail.value) || 16 });
  },

  onGenUpperChange(e) {
    this.setData({ genUppercase: Boolean(e.detail.value) });
  },

  onGenDigitsChange(e) {
    this.setData({ genDigits: Boolean(e.detail.value) });
  },

  onGenSymbolsChange(e) {
    this.setData({ genSymbols: Boolean(e.detail.value) });
  },

  async onGeneratePassword() {
    const generated = await generatePassword({
      length: this.data.genLength,
      includeUppercase: this.data.genUppercase,
      includeDigits: this.data.genDigits,
      includeSymbols: this.data.genSymbols,
    });
    const strength = evaluatePasswordStrength(generated);
    wx.vibrateShort({ type: 'light' });
    this.setData({
      password: generated,
      revealPassword: true,
      strengthScore: strength.score,
      strengthLabel: strength.label,
      strengthColor: strength.color,
    });
  },

  onSelectCategory(e) {
    const category = e.currentTarget.dataset.category;
    if (category) {
      this.setData({ category });
    }
  },

  onPinChange(e) {
    this.setData({ isPinned: Boolean(e.detail.value) });
  },

  async onSave() {
    const trimmedTitle = this.data.title.trim();
    if (!trimmedTitle) {
      wx.showToast({ title: '请填写名称', icon: 'none' });
      return;
    }

    if (this.data.isEditing && this.existingItem) {
      await vaultStore.updateItem(Object.assign({}, this.existingItem, {
        title: trimmedTitle,
        category: this.data.category,
        username: this.data.username.trim(),
        password: this.data.password,
        secondaryContact: this.data.secondaryContact.trim(),
        url: this.data.url.trim(),
        notes: this.data.notes.trim(),
        isPinned: this.data.isPinned,
      }));
    } else {
      await vaultStore.addItem({
        title: trimmedTitle,
        category: this.data.category,
        username: this.data.username.trim(),
        password: this.data.password,
        secondaryContact: this.data.secondaryContact.trim(),
        url: this.data.url.trim(),
        notes: this.data.notes.trim(),
        isPinned: this.data.isPinned,
      });
    }

    wx.vibrateShort({ type: 'light' });
    wx.navigateBack();
  },

  onDelete() {
    if (!this.existingItem) return;
    const target = this.existingItem;
    wx.showModal({
      title: `删除「${target.title}」？`,
      content: '此操作无法撤销。',
      confirmText: '删除',
      confirmColor: '#DC2626',
      success: async (res) => {
        if (res.confirm) {
          await vaultStore.deleteItem(target.id);
          wx.navigateBack();
        }
      },
    });
  },
});
