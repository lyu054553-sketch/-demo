const { getNavMetrics } = require('../../utils/nav')

function ensureSentence(text) {
  if (!text) return ''
  const trimmed = String(text).trim()
  if (!trimmed) return ''
  return /[。！？]$/.test(trimmed) ? trimmed : `${trimmed}。`
}

function joinList(list) {
  return (Array.isArray(list) ? list : []).filter(Boolean).join('、')
}

function buildPatientLabel(patient) {
  if (!patient || !patient.name) return '患者'
  if (patient.name === '我') return '我'
  return patient.name
}

Page({
  data: {
    statusBarHeight: 20,
    navHeight: 44,
    capsuleWidth: 104,
    scriptText: '',
    summaryCards: [],
    patientLabel: '患者'
  },
  onLoad() {
    this.syncNavMetrics()
    this.loadBriefing()
  },
  onShow() {
    this.syncNavMetrics()
    this.loadBriefing()
  },
  syncNavMetrics() {
    const app = getApp()
    const navMetrics = app.globalData.navMetrics || getNavMetrics()
    app.globalData.navMetrics = navMetrics
    this.setData(navMetrics)
  },
  loadBriefing() {
    const app = getApp()
    const currentVisit = app.globalData.currentVisit || wx.getStorageSync('visit_draft') || {}
    const preVisit = currentVisit.pre_visit || {}
    const patient = currentVisit.patient_profile || app.globalData.activePatient || {}

    const briefing = this.buildBriefing(preVisit, patient)

    currentVisit.pre_visit = {
      ...preVisit,
      doctor_talk_track: briefing.scriptText
    }
    app.globalData.currentVisit = currentVisit
    wx.setStorageSync('visit_draft', currentVisit)

    this.setData(briefing)
  },
  buildBriefing(preVisit, patient) {
    const patientLabel = buildPatientLabel(patient)
    const chiefComplaint = (preVisit.chief_complaint || '').trim()
    const duration = (preVisit.duration || '').trim()
    const symptoms = Array.isArray(preVisit.symptoms) ? preVisit.symptoms.filter(Boolean) : []
    const medications = Array.isArray(preVisit.medications) ? preVisit.medications.filter(Boolean) : []
    const medicalHistory = Array.isArray(preVisit.medical_history) ? preVisit.medical_history.filter(Boolean) : []
    const questions = Array.isArray(preVisit.questions) ? preVisit.questions.filter(Boolean) : []

    const introParts = []
    introParts.push(patientLabel === '我' ? '医生您好，我这次来主要是因为' : `医生您好，${patientLabel}这次来主要是因为`)
    introParts.push(chiefComplaint || '身体不适')

    if (duration) {
      introParts.push(`，大概已经持续${duration}`)
    }

    const symptomSentence = symptoms.length
      ? `目前还有${joinList(symptoms)}这些表现。`
      : '目前想先把主要不适情况跟您说明一下。'

    const medicationSentence = medications.length
      ? `${patientLabel === '我' ? '我' : patientLabel}现在有在用${joinList(medications)}。`
      : ''

    const historySentence = medicalHistory.length
      ? `既往情况方面，${patientLabel === '我' ? '我' : patientLabel}有${joinList(medicalHistory)}。`
      : ''

    const helpSentence = questions.length
      ? `我这次也想重点请您帮我判断：${questions.join('；')}。`
      : '也想请您帮我判断目前大概是什么情况，是否需要检查或进一步处理。'

    const scriptText = [
      ensureSentence(introParts.join('')),
      symptomSentence,
      medicationSentence,
      historySentence,
      helpSentence
    ].filter(Boolean).join('')

    const summaryCards = [
      {
        title: '开场一句',
        content: ensureSentence(`${patientLabel === '我' ? '医生您好，我这次来主要是因为' : `医生您好，${patientLabel}这次来主要是因为`}${chiefComplaint || '身体不适'}${duration ? `，已经持续${duration}` : ''}`)
      },
      {
        title: '重点补充',
        content: symptoms.length
          ? `按先主后次描述：${joinList(symptoms)}。`
          : '优先补充最明显、最影响生活的症状表现。'
      },
      {
        title: '医生最关心',
        content: [
          medications.length ? `目前用药：${joinList(medications)}` : '',
          medicalHistory.length ? `既往病史：${joinList(medicalHistory)}` : '',
          questions.length ? `想重点咨询：${questions.join('；')}` : '可补一句“想确认是否需要检查或进一步治疗”'
        ].filter(Boolean).join('；')
      }
    ]

    return {
      patientLabel,
      scriptText,
      summaryCards
    }
  },
  copyScript() {
    if (!this.data.scriptText) return
    wx.setClipboardData({
      data: this.data.scriptText,
      success: () => {
        wx.showToast({ title: '话术已复制', icon: 'success' })
      }
    })
  },
  nextStep() {
    wx.navigateTo({ url: '../in-visit/in-visit' })
  },
  goBack() {
    const pages = getCurrentPages()
    if (pages.length > 1) {
      wx.navigateBack()
      return
    }
    wx.reLaunch({ url: '/pages/pre-visit/pre-visit' })
  }
})
