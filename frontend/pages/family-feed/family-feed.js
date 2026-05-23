const { getNavMetrics } = require('../../utils/nav')
const {
  ensureFamilyData,
  getFamilyRelations,
  getFamilyUpdates,
  getUnreadWarmMessageCount,
  getWarmMessages,
  markWarmMessagesRead,
  sendWarmMessage
} = require('../../utils/family')

const QUICK_PHRASES = ['好好休息呀', '别着急，我们都在', '慢慢来，会好起来的', '记得按时吃药']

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
    updates: [],
    warmMessages: [],
    unreadWarmCount: 0,
    quickPhrases: QUICK_PHRASES,
    showComposer: false,
    composerMemberId: '',
    composerMemberName: '',
    composerText: '',
    selectedUpdateId: '',
    selectedUpdateTitle: '',
    showHugBurst: false
  },
  onLoad() {
    this.syncNavMetrics()
    this.refreshPage()
  },
  onShow() {
    this.syncNavMetrics()
    this.refreshPage()
  },
  onUnload() {
    if (this.hugTimer) clearTimeout(this.hugTimer)
  },
  syncNavMetrics() {
    const app = getApp()
    const navMetrics = app.globalData.navMetrics || getNavMetrics()
    app.globalData.navMetrics = navMetrics
    this.setData(navMetrics)
  },
  refreshPage() {
    ensureFamilyData()
    this.setData({
      familyMembers: getFamilyRelations(),
      updates: getFamilyUpdates().map((item) => ({
        ...item,
        displayTime: formatRelativeTime(item.updated_at || item.created_at)
      })),
      warmMessages: getWarmMessages().map((item) => ({
        ...item,
        displayTime: formatRelativeTime(item.created_at)
      })),
      unreadWarmCount: getUnreadWarmMessageCount()
    })
  },
  noop() {},
  goBack() {
    const pages = getCurrentPages()
    if (pages.length > 1) {
      wx.navigateBack()
      return
    }
    wx.reLaunch({ url: '/pages/family-home/index' })
  },
  markAllRead() {
    markWarmMessagesRead('all')
    this.refreshPage()
    wx.showToast({ title: '已标记为已读', icon: 'none' })
  },
  openComposer(e) {
    if (!this.data.familyMembers.length) {
      wx.showToast({ title: '请先添加家人', icon: 'none' })
      return
    }
    const { id } = e.currentTarget.dataset
    const update = this.data.updates.find((item) => item._id === id)
    const defaultMember = this.data.familyMembers[0]
    this.setData({
      showComposer: true,
      selectedUpdateId: id || '',
      selectedUpdateTitle: update ? update.title : '送温暖',
      composerMemberId: defaultMember.member_id,
      composerMemberName: defaultMember.member_name,
      composerText: ''
    })
  },
  closeComposer() {
    this.setData({ showComposer: false, composerText: '' })
  },
  chooseComposerMember() {
    const familyMembers = this.data.familyMembers || []
    if (!familyMembers.length) return
    wx.showActionSheet({
      itemList: familyMembers.map((item) => `${item.relation} · ${item.member_name}`),
      success: (res) => {
        const selected = familyMembers[res.tapIndex]
        if (!selected) return
        this.setData({
          composerMemberId: selected.member_id,
          composerMemberName: selected.member_name
        })
      }
    })
  },
  onComposerInput(e) {
    this.setData({ composerText: e.detail.value })
  },
  useQuickPhrase(e) {
    this.setData({ composerText: e.currentTarget.dataset.value || '' })
  },
  quickHug() {
    if (!this.data.familyMembers.length) {
      wx.showToast({ title: '请先添加家人', icon: 'none' })
      return
    }
    if (this.data.showComposer && this.data.composerMemberId) {
      this.sendHugFromMember(this.data.composerMemberId)
      return
    }
    if (this.data.familyMembers.length === 1) {
      this.sendHugFromMember(this.data.familyMembers[0].member_id)
      return
    }
    wx.showActionSheet({
      itemList: this.data.familyMembers.map((item) => `${item.relation} · ${item.member_name}`),
      success: (res) => {
        const selected = this.data.familyMembers[res.tapIndex]
        if (!selected) return
        this.sendHugFromMember(selected.member_id)
      }
    })
  },
  sendHugFromMember(memberId) {
    const message = sendWarmMessage({
      memberId,
      type: 'hug'
    })
    if (!message) {
      wx.showToast({ title: '发送失败', icon: 'none' })
      return
    }
    this.setData({ showComposer: false, composerText: '' })
    this.triggerHugBurst()
    this.refreshPage()
    wx.showToast({ title: '家人给你一个拥抱 ❤️', icon: 'none' })
  },
  sendTextMessage() {
    const content = (this.data.composerText || '').trim()
    if (!content) {
      wx.showToast({ title: '请写一句温暖的话', icon: 'none' })
      return
    }
    const message = sendWarmMessage({
      memberId: this.data.composerMemberId,
      type: 'text',
      content
    })
    if (!message) {
      wx.showToast({ title: '发送失败', icon: 'none' })
      return
    }
    this.setData({ showComposer: false, composerText: '' })
    this.refreshPage()
    wx.showToast({ title: '温暖已送达', icon: 'success' })
  },
  triggerHugBurst() {
    this.setData({ showHugBurst: true })
    if (this.hugTimer) clearTimeout(this.hugTimer)
    this.hugTimer = setTimeout(() => {
      this.setData({ showHugBurst: false })
    }, 1400)
  }
})
