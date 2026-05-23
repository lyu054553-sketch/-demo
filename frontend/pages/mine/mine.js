const { getNavMetrics } = require('../../utils/nav')
const {
  addOutgoingShare,
  addPatientProfile,
  ensurePatientProfiles,
  ensureUserProfile,
  getActivePatient,
  getIncomingShares,
  getMineSettings,
  getOcrHistory,
  getOutgoingShares,
  getPatientCompletion,
  getPatientProfiles,
  removeOutgoingShare,
  saveMineSettings,
  saveUserProfile,
  setActivePatientId,
  visitBelongsToPatient
} = require('../../utils/profile')
const {
  ensureFamilyData,
  getFamilyRelations,
  getFamilySettings,
  getLatestFamilyUpdate,
  getUnreadWarmMessageCount
} = require('../../utils/family')

function countAudioRecords(visits) {
  return (visits || []).reduce((sum, visit) => {
    const items = Array.isArray(visit.in_visit) ? visit.in_visit : []
    return sum + items.filter((item) => item && item.type === 'audio').length
  }, 0)
}

function toDisplayName(userProfile) {
  return (userProfile.nickName || '微信用户').trim()
}

function toAvatarText(userProfile) {
  const name = toDisplayName(userProfile)
  return name.slice(0, 1) || '我'
}

Page({
  data: {
    statusBarHeight: 20,
    navHeight: 44,
    capsuleWidth: 104,
    userProfile: null,
    avatarText: '我',
    activePatientName: '本人',
    visitCount: 0,
    profileCompletion: 0,
    audioCount: 0,
    ocrCount: 0,
    familyMemberCount: 0,
    unreadWarmCount: 0,
    familySharingEnabled: true,
    latestFamilyStatus: '还没有家庭动态',
    outgoingShares: [],
    incomingShares: [],
    patientProfiles: [],
    settings: {
      revisitReminder: true,
      medicationReminder: true,
      localEncrypt: false
    },
    mineTabs: [
      { key: 'home', label: '首页', icon: '⌂', active: false },
      { key: 'visit', label: '就诊', icon: '✚', active: false },
      { key: 'record', label: '档案', icon: '▣', active: false },
      { key: 'trend', label: '趋势', icon: '◔', active: false },
      { key: 'mine', label: '我的', icon: '◯', active: true }
    ]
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
  fetchVisits() {
    return new Promise((resolve) => {
      wx.cloud.callFunction({
        name: 'getRecordList',
        data: {},
        success: (res) => {
          const result = res.result || {}
          resolve(result.visits || result.records || [])
        },
        fail: () => resolve([])
      })
    })
  },
  buildPatientCards(patients, visits) {
    const activePatient = getActivePatient()
    return patients.map((patient) => {
      const patientVisits = (visits || []).filter((visit) => visitBelongsToPatient(visit, patient.id))
      return {
        ...patient,
        active: patient.id === activePatient.id,
        visitCount: patientVisits.length,
        completion: getPatientCompletion(patient)
      }
    })
  },
  refreshPage() {
    ensureUserProfile()
    ensurePatientProfiles()
    ensureFamilyData()

    const userProfile = ensureUserProfile()
    const settings = getMineSettings()
    const outgoingShares = getOutgoingShares()
    const incomingShares = getIncomingShares()
    const ocrHistory = getOcrHistory()
    const activePatient = getActivePatient()
    const familySettings = getFamilySettings()
    const latestFamilyUpdate = getLatestFamilyUpdate()

    this.fetchVisits().then((visits) => {
      const filteredVisits = visits.filter((visit) => visitBelongsToPatient(visit, activePatient.id))
      const patientProfiles = this.buildPatientCards(getPatientProfiles(), visits)
      const profileCompletion = getPatientCompletion(activePatient)

      this.setData({
        userProfile,
        avatarText: toAvatarText(userProfile),
        activePatientName: `${activePatient.relation} · ${activePatient.name}`,
        visitCount: filteredVisits.length,
        profileCompletion,
        audioCount: countAudioRecords(filteredVisits),
        ocrCount: ocrHistory.filter((item) => !item.patientId || item.patientId === activePatient.id).length,
        familyMemberCount: getFamilyRelations().length,
        unreadWarmCount: getUnreadWarmMessageCount(),
        familySharingEnabled: familySettings.enabled,
        latestFamilyStatus: latestFamilyUpdate
          ? `${latestFamilyUpdate.title} · ${latestFamilyUpdate.summary}`
          : '还没有家庭动态',
        outgoingShares,
        incomingShares,
        patientProfiles,
        settings
      })
    })
  },
  syncWechatProfile() {
    if (!wx.getUserProfile) {
      wx.showToast({ title: '当前环境暂不支持', icon: 'none' })
      return
    }

    wx.getUserProfile({
      desc: '用于展示头像昵称',
      success: (res) => {
        const info = res.userInfo || {}
        const nextProfile = saveUserProfile({
          ...this.data.userProfile,
          nickName: info.nickName || '微信用户',
          avatarUrl: info.avatarUrl || ''
        })
        this.setData({
          userProfile: nextProfile,
          avatarText: toAvatarText(nextProfile)
        })
      }
    })
  },
  addPatient() {
    wx.showActionSheet({
      itemList: ['添加妈妈', '添加爸爸', '添加孩子', '添加配偶'],
      success: (res) => {
        const presets = [
          { name: '妈妈', relation: '母亲', gender: '女' },
          { name: '爸爸', relation: '父亲', gender: '男' },
          { name: '孩子', relation: '孩子', gender: '未设置' },
          { name: '配偶', relation: '配偶', gender: '未设置' }
        ]
        const preset = presets[res.tapIndex]
        if (!preset) return
        addPatientProfile(preset)
        this.refreshPage()
        wx.showToast({ title: `已添加${preset.name}`, icon: 'none' })
      }
    })
  },
  selectPatient(e) {
    const { id } = e.currentTarget.dataset
    if (!id) return
    const patient = setActivePatientId(id)
    const app = getApp()
    app.globalData.activePatient = patient
    this.refreshPage()
    wx.showToast({ title: `已切换到${patient.name}`, icon: 'none' })
  },
  createShare() {
    wx.showActionSheet({
      itemList: ['共享全部档案', '仅共享某次就诊', '仅共享摘要'],
      success: (res) => {
        const scopes = ['全部档案', '仅某次就诊', '仅摘要']
        const scope = scopes[res.tapIndex]
        if (!scope) return
        addOutgoingShare({
          name: '家人',
          relation: this.data.activePatientName,
          scope,
          expiresText: '手动关闭或到期失效'
        })
        this.refreshPage()
      }
    })
  },
  revokeShare(e) {
    const { id } = e.currentTarget.dataset
    if (!id) return
    removeOutgoingShare(id)
    this.refreshPage()
    wx.showToast({ title: '已取消授权', icon: 'none' })
  },
  handleDataAction(e) {
    const { key } = e.currentTarget.dataset
    if (key === 'export') {
      wx.showActionSheet({
        itemList: ['导出就诊长图', '导出 PDF（开发中）'],
        success: (res) => {
          const title = res.tapIndex === 0 ? '长图导出能力预留中' : 'PDF 导出即将支持'
          wx.showToast({ title, icon: 'none' })
        }
      })
      return
    }
    if (key === 'audio') {
      wx.showModal({
        title: '语音记录管理',
        content: `当前就诊人共有 ${this.data.audioCount} 条语音记录，后续会补上播放和删除入口。`,
        showCancel: false
      })
      return
    }
    if (key === 'ocr') {
      wx.showModal({
        title: 'OCR 识别历史',
        content: `当前就诊人共有 ${this.data.ocrCount} 条识别归档，后续会补上按报告查看。`,
        showCancel: false
      })
    }
  },
  onRevisitReminderChange(e) {
    this.updateSettings({ revisitReminder: !!e.detail.value })
  },
  onMedicationReminderChange(e) {
    this.updateSettings({ medicationReminder: !!e.detail.value })
  },
  onLocalEncryptChange(e) {
    this.updateSettings({ localEncrypt: !!e.detail.value })
  },
  updateSettings(partial) {
    const settings = saveMineSettings(partial)
    this.setData({ settings })
  },
  clearCache() {
    wx.showModal({
      title: '清除缓存',
      content: '只会清理临时草稿与页面缓存，不会删除已保存的就诊记录。',
      success: (res) => {
        if (!res.confirm) return
        wx.removeStorageSync('visit_draft')
        wx.showToast({ title: '已清理临时缓存', icon: 'none' })
      }
    })
  },
  showGuide() {
    wx.showModal({
      title: '使用指南',
      content: '先选择就诊人，再开始就诊记录；就诊完成后可在健康档案中查看对应人的记录。',
      showCancel: false
    })
  },
  showFaq() {
    wx.showModal({
      title: 'FAQ',
      content: 'Q: 切换就诊人后为什么旧记录没变化？\nA: 旧历史记录还没有绑定就诊人，新生成的记录会开始按人归档。',
      showCancel: false
    })
  },
  showFeedback() {
    wx.showToast({ title: '反馈入口预留中', icon: 'none' })
  },
  showAbout() {
    wx.showModal({
      title: '关于我们 / 免责声明',
      content: '安心陪诊用于记录与整理就诊过程，不提供诊断建议，也不能替代医生面诊。',
      showCancel: false
    })
  },
  openFamily() {
    wx.navigateTo({ url: '../family-home/index' })
  },
  openFamilyFeed() {
    wx.navigateTo({ url: '../family-feed/family-feed' })
  },
  goBack() {
    const pages = getCurrentPages()
    if (pages.length > 1) {
      wx.navigateBack({ delta: 1 })
      return
    }
    wx.redirectTo({ url: '../index/index' })
  },
  handleTab(e) {
    const { key } = e.currentTarget.dataset
    if (key === 'mine') return
    if (key === 'home') {
      wx.redirectTo({ url: '../index/index' })
      return
    }
    if (key === 'visit') {
      wx.navigateTo({ url: '../pre-visit/pre-visit' })
      return
    }
    if (key === 'record') {
      wx.navigateTo({ url: '../records/records' })
      return
    }
    wx.showToast({ title: '功能正在完善中', icon: 'none' })
  }
})
