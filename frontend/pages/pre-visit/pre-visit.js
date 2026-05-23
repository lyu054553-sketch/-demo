const { getNavMetrics } = require('../../utils/nav')
const { attachActivePatientToVisit } = require('../../utils/profile')
const { publishSymptomUpdate } = require('../../utils/family')

function createVisitSessionId() {
  return `visit_session_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
}

Page({
  data: {
    renderNewUi: true,
    statusBarHeight: 20,
    navHeight: 44,
    capsuleWidth: 104,
    chief_complaint: '',
    duration: '',
    symptoms: '',
    medical_history: '',
    medications: '',
    questions: '',
    chief_complaint_error: '',
    isSubmitting: false
  },
  onLoad() {
    this.syncNavMetrics()
    // Load draft if exists
    const draft = wx.getStorageSync('visit_draft')
    if (draft && draft.pre_visit) {
      const p = draft.pre_visit
      this.setData({
        chief_complaint: p.chief_complaint || '',
        duration: p.duration || '',
        symptoms: p.symptoms ? p.symptoms.join(',') : '',
        medical_history: p.medical_history ? p.medical_history.join(',') : '',
        medications: p.medications ? p.medications.join(',') : '',
        questions: p.questions ? p.questions.join('\n') : ''
      })
    }
  },
  onShow() {
    this.syncNavMetrics()
  },
  syncNavMetrics() {
    const app = getApp()
    const navMetrics = app.globalData.navMetrics || getNavMetrics()
    app.globalData.navMetrics = navMetrics
    this.setData(navMetrics)
  },
  onChiefComplaintInput(e) {
    this.setData({ chief_complaint: e.detail.value, chief_complaint_error: '' })
  },
  onDurationInput(e) {
    this.setData({ duration: e.detail.value })
  },
  onSymptomsInput(e) {
    this.setData({ symptoms: e.detail.value })
  },
  onMedicalHistoryInput(e) {
    this.setData({ medical_history: e.detail.value })
  },
  onMedicationsInput(e) {
    this.setData({ medications: e.detail.value })
  },
  onQuestionsInput(e) {
    this.setData({ questions: e.detail.value })
  },
  submitPreVisit() {
    if (!this.data.chief_complaint.trim()) {
      this.setData({ chief_complaint_error: '请填写主诉信息' })
      wx.showToast({ title: '请先填写主诉', icon: 'none' })
      wx.pageScrollTo({ scrollTop: 0, duration: 200 })
      return
    }

    this.setData({ isSubmitting: true })

    const preparedPreVisitData = {
      chief_complaint: this.data.chief_complaint.trim(),
      duration: this.data.duration.trim(),
      symptoms: this.data.symptoms.split(/[，,]/).map((item) => item.trim()).filter(Boolean),
      medical_history: this.data.medical_history.split(/[，,]/).map((item) => item.trim()).filter(Boolean),
      medications: this.data.medications.split(/[，,]/).map((item) => item.trim()).filter(Boolean),
      questions: this.data.questions.split('\n').map((item) => item.trim()).filter(Boolean)
    }

    const appInstance = getApp()
    const existingVisit = appInstance.globalData.currentVisit || wx.getStorageSync('visit_draft') || {}
    const visitSessionId = existingVisit.visit_session_id || createVisitSessionId()
    appInstance.globalData.currentVisit = attachActivePatientToVisit({
      visit_session_id: visitSessionId,
      pre_visit: preparedPreVisitData,
      in_visit: []
    })

    wx.setStorageSync('visit_draft', appInstance.globalData.currentVisit)
    publishSymptomUpdate(appInstance.globalData.currentVisit)

    setTimeout(() => {
      this.setData({ isSubmitting: false })
      wx.navigateTo({ url: '../visit-brief/visit-brief' })
    }, 250)
  },
  goBack() {
    const pages = getCurrentPages()
    if (pages.length > 1) {
      wx.navigateBack()
      return
    }
    wx.reLaunch({ url: '/pages/index/index' })
  }
})
