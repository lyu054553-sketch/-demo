const { getNavMetrics } = require('../../utils/nav')
const {
  RELATION_OPTIONS,
  PERMISSION_OPTIONS,
  addFamilyRelation,
  ensureFamilyData,
  getFamilyRelations,
  getFamilySettings,
  getLatestFamilyUpdate,
  getPermissionLabel,
  getUnreadWarmMessageCount,
  getWarmMessages,
  removeFamilyRelation,
  saveFamilySettings,
  updateFamilyPermission
} = require('../../utils/family')

function formatRelativeTime(source) {
  const timestamp = Date.parse(source)
  if (Number.isNaN(timestamp)) return '刚刚'
  const diff = Date.now() - timestamp
  if (diff < 60 * 1000) return '刚刚'
  if (diff < 60 * 60 * 1000) return `${Math.max(1, Math.floor(diff / (60 * 1000)))} 分钟前`
  if (diff < 24 * 60 * 60 * 1000) return `${Math.max(1, Math.floor(diff / (60 * 60 * 1000)))} 小时前`
  return `${Math.max(1, Math.floor(diff / (24 * 60 * 60 * 1000)))} 天前`
}

Page({
  data: {
    statusBarHeight: 20,
    navHeight: 44,
    capsuleWidth: 104,
    familyMembers: [],
    warmPreview: [],
    unreadWarmCount: 0,
    familySettings: {
      enabled: true,
      allowWarmMessages: true
    },
    latestUpdate: null,
    showAddModal: false,
    showMemberModal: false,
    addName: '',
    addRelation: '父亲',
    addPermission: 'only_when_unwell',
    editingMemberId: '',
    editingMemberName: '',
    editingPermission: 'only_when_unwell',
    relationOptions: RELATION_OPTIONS,
    permissionOptions: PERMISSION_OPTIONS
  },
  onLoad() {
    this.syncNavMetrics()
    this.refreshPage()
  },
  onShow() {
    this.syncNavMetrics()
    this.refreshPage()
  },
  syncNavMetrics() {
    const app = getApp()
    const navMetrics = app.globalData.navMetrics || getNavMetrics()
    app.globalData.navMetrics = navMetrics
    this.setData(navMetrics)
  },
  refreshPage() {
    ensureFamilyData()
    const warmPreview = getWarmMessages().slice(0, 3).map((item) => ({
      ...item,
      displayTime: formatRelativeTime(item.created_at)
    }))
    const latestUpdate = getLatestFamilyUpdate()

    this.setData({
      familyMembers: getFamilyRelations().map((item) => ({
        ...item,
        avatarText: (item.member_name || '家').slice(0, 1),
        permissionLabel: getPermissionLabel(item.permission)
      })),
      warmPreview,
      unreadWarmCount: getUnreadWarmMessageCount(),
      familySettings: getFamilySettings(),
      latestUpdate: latestUpdate
        ? {
            ...latestUpdate,
            displayTime: formatRelativeTime(latestUpdate.updated_at || latestUpdate.created_at)
          }
        : null
    })
  },
  noop() {},
  goBack() {
    const pages = getCurrentPages()
    if (pages.length > 1) {
      wx.navigateBack()
      return
    }
    wx.reLaunch({ url: '/pages/mine/mine' })
  },
  goToFeed() {
    wx.navigateTo({ url: '../family-feed/family-feed' })
  },
  toggleFamilySharing(e) {
    const familySettings = saveFamilySettings({ enabled: !!e.detail.value })
    this.setData({ familySettings })
    wx.showToast({
      title: familySettings.enabled ? '已开启家庭共享' : '已关闭家庭共享',
      icon: 'none'
    })
  },
  openAddModal() {
    this.setData({
      showAddModal: true,
      addName: '',
      addRelation: '父亲',
      addPermission: 'only_when_unwell'
    })
  },
  closeAddModal() {
    this.setData({ showAddModal: false })
  },
  onAddNameInput(e) {
    this.setData({ addName: e.detail.value })
  },
  pickAddRelation(e) {
    this.setData({ addRelation: e.currentTarget.dataset.value })
  },
  pickAddPermission(e) {
    this.setData({ addPermission: e.currentTarget.dataset.value })
  },
  submitAddMember() {
    const name = (this.data.addName || '').trim()
    if (!name) {
      wx.showToast({ title: '请填写家人姓名', icon: 'none' })
      return
    }

    addFamilyRelation({
      member_name: name,
      relation: this.data.addRelation,
      permission: this.data.addPermission
    })

    this.setData({ showAddModal: false })
    this.refreshPage()
    wx.showToast({ title: '家人已添加', icon: 'success' })
  },
  openMemberModal(e) {
    const { id } = e.currentTarget.dataset
    const member = getFamilyRelations().find((item) => item.member_id === id || item._id === id)
    if (!member) return
    this.setData({
      showMemberModal: true,
      editingMemberId: member.member_id,
      editingMemberName: member.member_name,
      editingPermission: member.permission
    })
  },
  closeMemberModal() {
    this.setData({ showMemberModal: false })
  },
  pickEditingPermission(e) {
    this.setData({ editingPermission: e.currentTarget.dataset.value })
  },
  saveMemberPermission() {
    if (!this.data.editingMemberId) return
    updateFamilyPermission(this.data.editingMemberId, this.data.editingPermission)
    this.setData({ showMemberModal: false })
    this.refreshPage()
    wx.showToast({ title: '权限已更新', icon: 'success' })
  },
  removeMember() {
    if (!this.data.editingMemberId) return
    wx.showModal({
      title: '移除家人',
      content: `确认移除${this.data.editingMemberName}吗？`,
      success: (res) => {
        if (!res.confirm) return
        removeFamilyRelation(this.data.editingMemberId)
        this.setData({ showMemberModal: false })
        this.refreshPage()
        wx.showToast({ title: '已移除家人', icon: 'none' })
      }
    })
  }
})
