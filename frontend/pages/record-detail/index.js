const { getNavMetrics } = require('../../utils/nav')
const { getActivePatient, visitBelongsToPatient } = require('../../utils/profile')
const {
  buildOrganTimeline,
  extractVisitSummary,
  getOrganById,
  normalizeVisit
} = require('../../utils/record-adapter')

function buildEmptyVisitDetail() {
  return {
    id: '',
    created_at: '暂无记录',
    status: '未找到记录',
    patientName: '本人',
    relation: '本人',
    chiefComplaint: '未找到本次就诊记录',
    duration: '',
    symptomsText: '',
    medicalHistoryText: '',
    currentMedicationsText: '',
    questionsText: '',
    mainIssue: '',
    doctorAdvice: [],
    followUp: '',
    inVisitRecords: [],
    supplementalItems: [],
    relatedOrgans: []
  }
}

function buildEmptyOrganDetail(organId) {
  const organ = getOrganById(organId) || {
    id: organId || '',
    name: '器官',
    titleEn: 'Organ',
    image: '../../images/cellmarker/eye.png'
  }

  return {
    ...organ,
    visitCount: 0,
    latestDate: '暂无记录',
    adviceList: [],
    visitCards: []
  }
}

Page({
  data: {
    statusBarHeight: 20,
    navHeight: 44,
    capsuleWidth: 104,
    mode: 'organ',
    pageTitle: '详情',
    activePatientName: '本人',
    isLoading: false,
    organDetail: null,
    visitDetail: null
  },

  onLoad(options) {
    this.options = options || {}
    this.syncNavMetrics()
    this.syncActivePatient()
    this.loadDetail()
  },

  onShow() {
    this.syncNavMetrics()
    this.syncActivePatient()
  },

  syncNavMetrics() {
    const app = getApp()
    const navMetrics = app.globalData.navMetrics || getNavMetrics()
    app.globalData.navMetrics = navMetrics
    this.setData(navMetrics)
  },

  syncActivePatient() {
    const activePatient = getActivePatient()
    this.setData({
      activePatientName: `${activePatient.relation} · ${activePatient.name}`
    })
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

  loadDetail() {
    this.setData({ isLoading: true })
    this.fetchVisits()
      .then((visits) => {
        const activePatient = getActivePatient()
        const normalized = (visits || [])
          .filter((visit) => visitBelongsToPatient(visit, activePatient.id))
          .map((visit, index) => normalizeVisit(visit, index))
          .sort((a, b) => (b._timestamp || 0) - (a._timestamp || 0))

        if (this.options.mode === 'visit') {
          this.applyVisitDetail(normalized)
          return
        }
        this.applyOrganDetail(normalized)
      })
      .finally(() => {
        this.setData({ isLoading: false })
      })
  },

  applyOrganDetail(visits) {
    const organ = getOrganById(this.options.organId)
    if (!organ) {
      wx.showToast({ title: '未找到器官信息', icon: 'none' })
      this.setData({
        mode: 'organ',
        pageTitle: '器官详情',
        organDetail: buildEmptyOrganDetail(this.options.organId),
        visitDetail: null
      })
      return
    }

    const visitCards = buildOrganTimeline(visits, organ.id)
    const adviceList = []
    visitCards.forEach((visit) => {
      visit.doctorAdvice.forEach((text) => {
        if (adviceList.find((item) => item.text === text)) return
        adviceList.push({ text, created_at: visit.created_at, visitId: visit.id })
      })
    })

    this.setData({
      mode: 'organ',
      pageTitle: `${organ.name}详情`,
      organDetail: {
        ...organ,
        visitCount: visitCards.length,
        latestDate: visitCards.length ? visitCards[0].created_at : '暂无记录',
        adviceList,
        visitCards
      },
      visitDetail: null
    })
  },

  applyVisitDetail(visits) {
    const visitId = this.options.id || ''
    const visit = visits.find((item) => item.id === visitId || item.visitId === visitId || item._id === visitId)
    if (!visit) {
      wx.showToast({ title: '未找到本次记录', icon: 'none' })
      this.setData({
        mode: 'visit',
        pageTitle: '就诊详情',
        organDetail: null,
        visitDetail: buildEmptyVisitDetail()
      })
      return
    }

    const summary = extractVisitSummary(visit)
    const supplementalItems = [
      { label: '检查项目', text: summary.testsText },
      { label: '用药信息', text: summary.medicationsText },
      { label: '注意事项', text: summary.warningsText }
    ].filter((item) => item.text)

    this.setData({
      mode: 'visit',
      pageTitle: '就诊详情',
      organDetail: null,
      visitDetail: {
        id: summary.id,
        created_at: summary.created_at,
        status: summary.status,
        patientName: summary.patientName,
        relation: summary.relation,
        chiefComplaint: summary.chiefComplaint,
        duration: summary.duration,
        symptomsText: summary.symptomsText,
        medicalHistoryText: summary.medicalHistoryText,
        currentMedicationsText: summary.currentMedicationsText,
        questionsText: summary.questionsText,
        mainIssue: summary.mainIssue,
        doctorAdvice: summary.doctorAdvice,
        followUp: summary.followUp,
        inVisitRecords: summary.inVisitRecords,
        supplementalItems,
        relatedOrgans: summary.relatedOrgans
      }
    })
  },

  openVisitDetail(e) {
    const id = e.currentTarget.dataset.id
    if (!id) return
    const organId = (this.data.organDetail && this.data.organDetail.id) || this.options.organId || ''
    wx.navigateTo({ url: `../record-detail/index?mode=visit&id=${id}&from=organ&organId=${organId}` })
  },

  openOrganDetail(e) {
    const organId = e.currentTarget.dataset.organId
    if (!organId) return
    const visitId = (this.data.visitDetail && this.data.visitDetail.id) || this.options.id || ''
    wx.navigateTo({ url: `../record-detail/index?mode=organ&organId=${organId}&from=visit&visitId=${visitId}` })
  },

  goBack() {
    const pages = getCurrentPages()
    if (pages.length > 1) {
      wx.navigateBack()
      return
    }

    if (this.data.mode === 'visit' && this.options.from === 'organ' && this.options.organId) {
      wx.redirectTo({ url: `../record-detail/index?mode=organ&organId=${this.options.organId}&from=records` })
      return
    }

    if (this.data.mode === 'organ' && this.options.from === 'visit' && this.options.visitId) {
      wx.redirectTo({ url: `../record-detail/index?mode=visit&id=${this.options.visitId}&from=records` })
      return
    }

    wx.reLaunch({ url: '/pages/records/records' })
  }
})
