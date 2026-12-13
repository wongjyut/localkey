const {
  getBadgeVisual,
  getCategoryTint,
  getItemInitial,
  getPlatformBadge,
  VAULT_CATEGORIES,
} = require('../../models/vault');
const { clipboardService } = require('../../services/clipboard');
const monitor = require('../../services/monitor');
const { vaultStore } = require('../../services/vault-store');

Page({
  data: {
    searchText: '',
    selectedCategory: '',
    categories: VAULT_CATEGORIES,
    totalCount: 0,
    pinnedItems: [],
    otherItems: [],
    isEmptyResult: true,
    activeTag: null,
    remainingSeconds: 0,
  },

  unsubscribeClipboard: null,

  onLoad() {
    monitor.log('VaultPage', 'onLoad');
    this.unsubscribeClipboard = clipboardService.subscribe((state) => {
      this.setData({
        activeTag: state.activeTag,
        remainingSeconds: state.remainingSeconds,
      });
    });
  },

  onUnload() {
    if (this.unsubscribeClipboard) {
      this.unsubscribeClipboard();
      this.unsubscribeClipboard = null;
    }
  },

  onShow() {
    if (!vaultStore.isUnlocked) {
      wx.reLaunch({ url: '/pages/lock/lock' });
      return;
    }
    this.refreshList();
  },

  refreshList() {
    const all = vaultStore.getItems();
    const query = this.data.searchText.trim().toLowerCase();
    const cat = this.data.selectedCategory;

    const filtered = all
      .filter((item) => {
        if (cat && item.category !== cat) return false;
        if (!query) return true;
        return (
          item.title.toLowerCase().includes(query) ||
          item.username.toLowerCase().includes(query) ||
          item.secondaryContact.toLowerCase().includes(query) ||
          item.notes.toLowerCase().includes(query)
        );
      })
      .sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      })
      .map((item) => {
        const badge = getPlatformBadge(item);
        return Object.assign({}, item, {
          initial: getItemInitial(item.title),
          tint: getCategoryTint(item.category),
          badge: badge,
          badgeVisual: getBadgeVisual(badge),
          subtitle: item.username || item.category,
          userTag: `${item.id}-user`,
          passTag: `${item.id}-pass`,
        });
      });

    const pinnedItems = filtered.filter((x) => x.isPinned);
    const otherItems = filtered.filter((x) => !x.isPinned);

    this.setData({
      totalCount: all.length,
      pinnedItems,
      otherItems,
      isEmptyResult: filtered.length === 0,
    });
  },

  onSearchInput(e) {
    this.setData({ searchText: (e.detail && e.detail.value) || '' }, () => {
      this.refreshList();
    });
  },

  onClearSearch() {
    this.setData({ searchText: '' }, () => {
      this.refreshList();
    });
  },

  onSelectCategory(e) {
    const cat = e.currentTarget.dataset.category || '';
    const next = this.data.selectedCategory === cat ? '' : cat;
    this.setData({ selectedCategory: next }, () => {
      this.refreshList();
    });
  },

  onOpenItem(e) {
    const id = e.currentTarget.dataset.id;
    if (!id) return;
    wx.navigateTo({ url: `/pages/detail/detail?id=${encodeURIComponent(id)}` });
  },

  onAddItem() {
    const cat = this.data.selectedCategory;
    const query = cat ? `?category=${encodeURIComponent(cat)}` : '';
    wx.navigateTo({ url: `/pages/detail/detail${query}` });
  },

  onCopyUsername(e) {
    const id = e.currentTarget.dataset.id;
    const item = vaultStore.getItemById(id);
    if (!item || !item.username) return;
    clipboardService.copy(item.username, `${item.id}-user`, 0);
  },

  onCopyPassword(e) {
    const id = e.currentTarget.dataset.id;
    const item = vaultStore.getItemById(id);
    if (!item || !item.password) return;
    clipboardService.copy(item.password, `${item.id}-pass`, vaultStore.getClipboardClearSeconds());
  },

  onLongPressItem(e) {
    const id = e.currentTarget.dataset.id;
    const item = vaultStore.getItemById(id);
    if (!item) return;

    wx.vibrateShort({ type: 'medium' });
    wx.showActionSheet({
      itemList: [item.isPinned ? '取消置顶' : '置顶记录', '编辑记录', '删除记录'],
      success: async (res) => {
        if (res.tapIndex === 0) {
          await vaultStore.togglePin(item.id);
          this.refreshList();
        } else if (res.tapIndex === 1) {
          wx.navigateTo({ url: `/pages/detail/detail?id=${encodeURIComponent(item.id)}` });
        } else if (res.tapIndex === 2) {
          this.confirmDelete(item);
        }
      },
    });
  },

  confirmDelete(item) {
    wx.showModal({
      title: `删除「${item.title}」？`,
      content: '此操作无法撤销。',
      confirmText: '删除',
      confirmColor: '#DC2626',
      success: async (res) => {
        if (res.confirm) {
          await vaultStore.deleteItem(item.id);
          this.refreshList();
        }
      },
    });
  },

  onLockNow() {
    wx.vibrateShort({ type: 'light' });
    vaultStore.lock();
    wx.reLaunch({ url: '/pages/lock/lock' });
  },

  onOpenSettings() {
    wx.navigateTo({ url: '/pages/settings/settings' });
  },
});
