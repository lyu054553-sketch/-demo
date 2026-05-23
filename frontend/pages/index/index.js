// index.js
const { getNavMetrics } = require('../../utils/nav')
const { getActivePatient, visitBelongsToPatient } = require('../../utils/profile')
const { toTimestamp } = require('../../utils/date')

Page({
  data: {
    renderNewUi: true,
    statusBarHeight: 20,
    navHeight: 44,
    capsuleWidth: 104,
    hasDraft: false,
    latestVisit: null,
    recentVisitCard: {
      date: '',
      status: '',
      complaint: '',
      hospital: ''
    },
    quickActions: [
      { key: 'pre', label: '就诊前', icon: '📋', className: 'is-blue' },
      { key: 'visit', label: '就诊中', icon: '🎙', className: 'is-purple' },
      { key: 'post', label: '就诊后', icon: '✨', className: 'is-green' },
      { key: 'record', label: '档案', icon: '📁', className: 'is-cyan' }
    ],
    flowSteps: [
      { title: '就诊前准备', subtitle: '记录症状、病史', icon: '🧾' },
      { title: '陪诊中记录', subtitle: '语音/文字记录', icon: '🎙' },
      { title: '就诊后总结', subtitle: 'AI生成摘要', icon: '💙' },
      { title: '保存与跟踪', subtitle: '健康档案管理', icon: '🛡' }
    ],
    homeTabs: [
      { key: 'home', label: '首页', icon: '⌂', active: true },
      { key: 'visit', label: '就诊', icon: '✚', active: false },
      { key: 'record', label: '档案', icon: '▣', active: false },
      { key: 'trend', label: '趋势', icon: '◔', active: false },
      { key: 'mine', label: '我的', icon: '◯', active: false }
    ],
    dailyTodoDate: '',
    activePatientName: '本人',
    dailyTodos: []
  },
  onLoad() {
    this.syncNavMetrics()
    this.syncActivePatient()
    this.checkDraft()
    this.loadLatestVisit()
    this.loadHomeTodoList()
  },
  onShow() {
    this.syncNavMetrics()
    this.syncActivePatient()
    this.checkDraft()
    this.loadLatestVisit()
    this.loadHomeTodoList()
  },
  syncNavMetrics() {
    const app = getApp()
    const navMetrics = app.globalData.navMetrics || getNavMetrics()
    app.globalData.navMetrics = navMetrics
    this.setData(navMetrics)
  },
  checkDraft() {
    const draft = wx.getStorageSync('visit_draft')
    this.setData({ hasDraft: !!draft })
  },
  syncActivePatient() {
    const activePatient = getActivePatient()
    const app = getApp()
    app.globalData.activePatient = activePatient
    this.setData({
      activePatientName: `${activePatient.relation} · ${activePatient.name}`
    })
  },
  filterVisitsForActivePatient(visits) {
    const activePatient = getActivePatient()
    return (visits || []).filter((visit) => visitBelongsToPatient(visit, activePatient.id))
  },
  loadLatestVisit() {
    wx.cloud.callFunction({
      name: 'getRecordList',
      data: {},
      success: (res) => {
        const result = res.result || {}
        const visits = this.filterVisitsForActivePatient(result.visits || result.records || [])
        if (result.success && visits.length > 0) {
          const latestVisit = visits
            .slice()
            .sort((a, b) => toTimestamp(b.createTime || b.created_at || b.createdAt) - toTimestamp(a.createTime || a.created_at || a.createdAt))[0]

          this.setData({
            latestVisit,
            recentVisitCard: this.buildRecentVisitCard(latestVisit)
          })
          this.loadHomeTodoList(latestVisit)
          return
        }

        this.setData({
          latestVisit: null,
          recentVisitCard: this.buildRecentVisitCard()
        })
        this.loadHomeTodoList()
      },
      fail: (err) => {
        console.log('加载就诊记录失败:', err)
        this.setData({
          latestVisit: null,
          recentVisitCard: this.buildRecentVisitCard()
        })
        this.loadHomeTodoList()
      }
    })
  },
  formatDate(source) {
    const timestamp = toTimestamp(source)
    if (!timestamp) return ''
    const date = new Date(timestamp)
    const year = date.getFullYear()
    const month = `${date.getMonth() + 1}`.padStart(2, '0')
    const day = `${date.getDate()}`.padStart(2, '0')
    return `${year}-${month}-${day}`
  },
  buildRecentVisitCard(visit) {
    if (!visit) {
      return {
        date: '',
        status: '',
        complaint: '暂无就诊记录',
        hospital: ''
      }
    }

    const preVisit = visit.pre_visit || {}
    return {
      date: this.formatDate(visit.createTime || visit.created_at || visit.createdAt),
      status: visit.status || '已完成',
      complaint: preVisit.chief_complaint || '待补充主诉信息',
      hospital: visit.department
        ? `${visit.hospital || ''} · ${visit.department}`
        : (visit.hospital || '')
    }
  },
  getTodayDateText() {
    const now = new Date()
    const year = now.getFullYear()
    const month = `${now.getMonth() + 1}`.padStart(2, '0')
    const day = `${now.getDate()}`.padStart(2, '0')
    return `${year}-${month}-${day}`
  },
  getTodoStorageKey(dateText) {
    return `home_daily_todos_${dateText}`
  },
  getTodoSourceTexts(visit) {
    const sourceVisit = visit || this.data.latestVisit || {}
    const postVisit = sourceVisit.post_visit || {}
    const directTodos = postVisit.todo_list
    if (Array.isArray(directTodos) && directTodos.length > 0) {
      return directTodos.filter(Boolean)
    }

    const summary = postVisit.summary || ''
    const doctorNotes = postVisit.doctor_notes || summary
    if (typeof doctorNotes === 'string' && doctorNotes.trim()) {
      return doctorNotes
        .split(/[。；;\n]/)
        .map((item) => item.trim())
        .filter(Boolean)
        .slice(0, 3)
    }

    return [
      '请遵医嘱用药',
      '注意休息，保持充足睡眠',
      '如有不适，及时复诊'
    ]
  },
  buildTodoItems(texts, storedItems = []) {
    const storedMap = {}
    if (Array.isArray(storedItems)) {
      storedItems.forEach((item) => {
        if (item && item.text) {
          storedMap[item.text] = !!item.done
        }
      })
    }

    return (texts || []).slice(0, 5).map((text, index) => ({
      id: `${Date.now()}_${index}`,
      text,
      done: !!storedMap[text]
    }))
  },
  loadHomeTodoList(visit) {
    const today = this.getTodayDateText()
    const storageKey = this.getTodoStorageKey(today)
    const cached = wx.getStorageSync(storageKey)
    const texts = this.getTodoSourceTexts(visit)
    const dailyTodos = this.buildTodoItems(texts, cached)

    this.setData({
      dailyTodoDate: today,
      dailyTodos
    })
    wx.setStorageSync(storageKey, dailyTodos)
  },
  toggleDailyTodo(e) {
    const { index } = e.currentTarget.dataset
    const list = this.data.dailyTodos || []
    const idx = Number(index)
    if (Number.isNaN(idx) || idx < 0 || idx >= list.length) return

    const nextTodos = list.map((item, i) => {
      if (i !== idx) return item
      return { ...item, done: !item.done }
    })
    const key = this.getTodoStorageKey(this.data.dailyTodoDate || this.getTodayDateText())
    this.setData({ dailyTodos: nextTodos })
    wx.setStorageSync(key, nextTodos)
  },
  handleQuickAction(e) {
    const { key } = e.currentTarget.dataset
    if (key === 'pre') {
      this.navigateToPreVisit()
      return
    }
    if (key === 'visit') {
      this.navigateToInVisit()
      return
    }
    if (key === 'post') {
      this.navigateToPostVisit()
      return
    }
    if (key === 'record') {
      this.goToRecords()
    }
  },
  handleHomeTab(e) {
    const { key } = e.currentTarget.dataset
    if (key === 'home') return
    if (key === 'visit') {
      this.navigateToPreVisit()
      return
    }
    if (key === 'record') {
      this.goToRecords()
      return
    }
    if (key === 'mine') {
      wx.navigateTo({ url: '../mine/mine' })
      return
    }
    this.showComingSoon('功能正在完善中')
  },
  showComingSoon(title) {
    wx.showToast({ title, icon: 'none' })
  },
  navigateToPreVisit() {
    wx.navigateTo({ url: '../pre-visit/pre-visit' })
  },
  navigateToInVisit() {
    const appInstance = getApp()
    if (appInstance.globalData.currentVisit && appInstance.globalData.currentVisit.pre_visit) {
      wx.navigateTo({ url: '../in-visit/in-visit' })
    } else {
      wx.showToast({ title: '请先完成就诊前准备', icon: 'none' })
      setTimeout(() => {
        wx.navigateTo({ url: '../pre-visit/pre-visit' })
      }, 1500)
    }
  },
  navigateToPostVisit() {
    const appInstance = getApp()
    if (appInstance.globalData.currentVisit && appInstance.globalData.currentVisit.in_visit) {
      wx.navigateTo({ url: '../post-visit/post-visit' })
    } else {
      wx.showToast({ title: '请先完成就诊中记录', icon: 'none' })
    }
  },
  goToRecords() {
    wx.navigateTo({ url: '../records/records' })
  },
  continueVisit() {
    const app = getApp()
    const draft = wx.getStorageSync('visit_draft') || app.globalData.currentVisit

    if (draft && draft.post_visit && draft.post_visit.summary) {
      wx.navigateTo({ url: '../post-visit/post-visit' })
      return
    }

    if (draft && draft.in_visit && draft.in_visit.length) {
      wx.navigateTo({ url: '../in-visit/in-visit' })
      return
    }

    wx.navigateTo({ url: '../pre-visit/pre-visit' })
  }
})
