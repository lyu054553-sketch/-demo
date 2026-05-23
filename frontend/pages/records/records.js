const { getNavMetrics } = require('../../utils/nav')
const { getActivePatient, visitBelongsToPatient } = require('../../utils/profile')
const {
  ORGAN_CONFIG,
  buildOrganTimeline,
  collectRecordText,
  extractVisitSummary,
  normalizeVisit
} = require('../../utils/record-adapter')

const HEALTH_RANGE_OPTIONS = [
  { value: 'all', label: '全部' },
  { value: 'recent6', label: '近 6 次' },
  { value: 'recent3', label: '近 3 次' }
]

const HEALTH_DEFAULT_STATS = {
  avgHealth: 100,
  healthyCount: ORGAN_CONFIG.length,
  attentionCount: 0,
  warningCount: 0
}

const HEALTH_CIRCLE_CENTER_X = 50
const HEALTH_CIRCLE_CENTER_Y = 50
const HEALTH_CIRCLE_RADIUS_X = 41
const HEALTH_CIRCLE_RADIUS_Y = 39
const HEALTH_CIRCLE_START_RAD = -Math.PI / 2

const HEALTH_FEATURED_ORGANS = [
  { id: 'brain', x: 50, y: 10, bg: '#F7DCEC', shadow: 'rgba(215, 101, 164, 0.22)' },
  { id: 'eye', x: 72, y: 18, bg: '#FFE9C2', shadow: 'rgba(255, 176, 47, 0.22)' },
  { id: 'liver', x: 86, y: 36, bg: '#DFF9F2', shadow: 'rgba(50, 196, 148, 0.2)' },
  { id: 'heart', x: 86, y: 58, bg: '#FDE1EC', shadow: 'rgba(240, 109, 152, 0.22)' },
  { id: 'stomach', x: 74, y: 78, bg: '#E0EDFF', shadow: 'rgba(94, 145, 255, 0.22)' },
  { id: 'kidney', x: 50, y: 88, bg: '#DDF8F0', shadow: 'rgba(55, 182, 140, 0.2)' },
  { id: 'boneMarrow', x: 26, y: 78, bg: '#ECDDFF', shadow: 'rgba(150, 97, 255, 0.2)' },
  { id: 'lung', x: 14, y: 58, bg: '#DCEAFF', shadow: 'rgba(88, 129, 248, 0.24)' },
  { id: 'intestine', x: 14, y: 36, bg: '#DDF9F2', shadow: 'rgba(58, 197, 155, 0.2)' },
  { id: 'blood', x: 28, y: 18, bg: '#DEF7EE', shadow: 'rgba(42, 186, 128, 0.2)' }
]

function clamp(num, min, max) {
  return Math.max(min, Math.min(num, max))
}

function selectVisits(visits, range) {
  const sorted = (visits || []).slice().sort((a, b) => (b._timestamp || 0) - (a._timestamp || 0))
  if (range === 'recent3') return sorted.slice(0, 3)
  if (range === 'recent6') return sorted.slice(0, 6)
  return sorted
}

function computeAutoScores(visits, range) {
  const selectedVisits = selectVisits(visits, range)
  const scores = {}

  ORGAN_CONFIG.forEach((organ) => {
    let rawRisk = 0
    let hitCount = 0
    const matched = {}

    selectedVisits.forEach((visit, index) => {
      const text = collectRecordText(visit).toLowerCase()
      const recencyWeight = Math.max(0.35, 1 - index * 0.12)

      organ.keywords.forEach((keyword) => {
        if (text.indexOf(keyword.toLowerCase()) !== -1) {
          rawRisk += 18 * recencyWeight
          hitCount += 1
          matched[keyword] = true
        }
      })
    })

    const risk = Math.round(clamp(rawRisk, 0, 100))
    scores[organ.id] = {
      risk,
      health: 100 - risk,
      hits: hitCount,
      keywords: Object.keys(matched)
    }
  })

  return scores
}

function mergeOverrides(autoScores, overrides) {
  const result = {}
  Object.keys(autoScores).forEach((id) => {
    const override = Number(overrides[id] || 0)
    result[id] = clamp(Math.round(autoScores[id].health + override), 0, 100)
  })
  return result
}

function mixRgb(a, b, ratio) {
  return [
    Math.round(a[0] * (1 - ratio) + b[0] * ratio),
    Math.round(a[1] * (1 - ratio) + b[1] * ratio),
    Math.round(a[2] * (1 - ratio) + b[2] * ratio)
  ]
}

function riskColor(risk) {
  if (risk <= 50) return mixRgb([37, 99, 235], [245, 158, 11], risk / 50)
  return mixRgb([245, 158, 11], [239, 68, 68], (risk - 50) / 50)
}

function rgb(rgbValue) {
  return `rgb(${rgbValue[0]}, ${rgbValue[1]}, ${rgbValue[2]})`
}

function rgba(rgbValue, alpha) {
  return `rgba(${rgbValue[0]}, ${rgbValue[1]}, ${rgbValue[2]}, ${alpha})`
}

function healthLevel(health) {
  if (health >= 70) {
    return {
      text: '良好',
      tagClass: 'status-good',
      message: '当前记录未提示明显异常，继续保持规律作息和日常观察。'
    }
  }
  if (health >= 40) {
    return {
      text: '需关注',
      tagClass: 'status-watch',
      message: '近期记录出现了相关线索，建议结合症状变化持续观察。'
    }
  }
  return {
    text: '预警',
    tagClass: 'status-warning',
    message: '相关风险偏高，建议尽快复诊或进一步检查。'
  }
}

function getCirclePosition(index, total) {
  const angle = HEALTH_CIRCLE_START_RAD + (index / total) * Math.PI * 2
  return {
    iconX: Number((HEALTH_CIRCLE_CENTER_X + HEALTH_CIRCLE_RADIUS_X * Math.cos(angle)).toFixed(2)),
    iconY: Number((HEALTH_CIRCLE_CENTER_Y + HEALTH_CIRCLE_RADIUS_Y * Math.sin(angle)).toFixed(2))
  }
}

function buildOrganState(organ, auto, finalHealth, overrideValue, isSelected) {
  const finalRisk = 100 - finalHealth
  const colorValue = riskColor(finalRisk)
  const level = healthLevel(finalHealth)

  return {
    ...organ,
    risk: finalRisk,
    autoHealth: auto.health,
    healthScore: finalHealth,
    hitCount: auto.hits,
    matchedKeywords: auto.keywords,
    overrideValue,
    color: rgb(colorValue),
    colorSoft: rgba(colorValue, 0.16),
    borderColor: rgba(colorValue, 0.5),
    levelText: level.text,
    tagClass: level.tagClass,
    message: level.message,
    nodeStyle: `left: ${organ.iconX}%; top: ${organ.iconY}%; background: ${rgba(colorValue, 0.16)}; border-color: ${rgba(colorValue, 0.5)}; box-shadow: 0 8rpx 20rpx ${rgba(colorValue, isSelected ? 0.34 : 0.2)};`
  }
}

function calcStats(organs) {
  if (!organs.length) return HEALTH_DEFAULT_STATS
  const total = organs.reduce((sum, item) => sum + item.healthScore, 0)
  return {
    avgHealth: Math.round(total / organs.length),
    healthyCount: organs.filter((item) => item.healthScore >= 80).length,
    attentionCount: organs.filter((item) => item.healthScore < 80 && item.healthScore >= 55).length,
    warningCount: organs.filter((item) => item.healthScore < 55).length
  }
}

function buildOrbitOrgans(organs, selectedId) {
  return HEALTH_FEATURED_ORGANS.map((layout) => {
    const organ = organs.find((item) => item.id === layout.id)
    if (!organ) return null
    const isSelected = organ.id === selectedId
    return {
      ...organ,
      nodeStyle: `left: ${layout.x}%; top: ${layout.y}%; background: ${isSelected ? '#DCE9FF' : layout.bg}; border: ${isSelected ? '4rpx solid rgba(88,129,248,0.85)' : '2rpx solid rgba(255,255,255,0.86)'}; box-shadow: 0 12rpx 24rpx ${isSelected ? 'rgba(88,129,248,0.3)' : layout.shadow};`,
      innerStyle: isSelected ? 'background: rgba(255,255,255,0.65);' : 'background: rgba(255,255,255,0.46);'
    }
  }).filter(Boolean)
}

function decorateSelectedOrgan(organ, previousScore, relatedVisitCount, updatedAtText) {
  if (!organ) return null
  const delta = previousScore === undefined ? 0 : organ.healthScore - previousScore
  return {
    ...organ,
    delta,
    deltaText: `${delta > 0 ? '↑' : delta < 0 ? '↓' : ''}${Math.abs(delta)} 分`,
    deltaClass: delta >= 0 ? 'is-positive' : 'is-negative',
    pointerLeft: clamp(organ.healthScore, 4, 96),
    relatedVisitCount,
    updatedAtText,
    summaryText:
      organ.healthScore >= 70
        ? `当前${organ.name}整体情况较稳定，可以继续结合症状和复诊建议做日常观察。`
        : organ.healthScore >= 40
          ? `当前${organ.name}已有一些需要留意的线索，建议重点关注相关症状和医生建议。`
          : `当前${organ.name}相关风险较高，建议优先查看历次记录并按医生建议处理。`
  }
}

Page({
  data: {
    statusBarHeight: 20,
    navHeight: 44,
    capsuleWidth: 104,
    visits: [],
    organs: [],
    orbitOrgans: [],
    selectedOrganId: 'lung',
    selectedOrgan: null,
    overrides: {},
    range: 'all',
    rangeOptions: HEALTH_RANGE_OPTIONS,
    stats: HEALTH_DEFAULT_STATS,
    isLoading: false,
    updatedAtText: '暂无记录',
    activePatientName: '本人',
    visitHistoryCards: [],
    overallDoctorAdvice: [],
    selectedOrganTimeline: [],
    recordTabs: [
      { key: 'overview', label: '总览', icon: '总', active: true },
      { key: 'trend', label: '趋势', icon: '势', active: false },
      { key: 'advice', label: '建议', icon: '医', active: false },
      { key: 'record', label: '记录', icon: '历', active: false }
    ]
  },

  onLoad() {
    this.syncNavMetrics()
    this.syncActivePatient()
    this.loadRecords()
  },

  onShow() {
    this.syncNavMetrics()
    this.syncActivePatient()
    this.loadRecords()
  },

  syncNavMetrics() {
    const app = getApp()
    const navMetrics = app.globalData.navMetrics || getNavMetrics()
    app.globalData.navMetrics = navMetrics
    this.setData(navMetrics)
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

  loadRecords() {
    this.setData({ isLoading: true })
    Promise.all([this.fetchVisits(), this.fetchOrganProfile()])
      .then(([visits, overrides]) => {
        const normalized = this.filterVisitsForActivePatient(visits)
          .map((visit, index) => normalizeVisit(visit, index))
          .sort((a, b) => (b._timestamp || 0) - (a._timestamp || 0))

        this.setData({
          visits: normalized,
          overrides,
          visitHistoryCards: this.buildVisitHistoryCards(normalized),
          overallDoctorAdvice: this.buildOverallDoctorAdvice(normalized)
        })
        this.rebuildOrgans()
      })
      .catch(() => {
        wx.showToast({ title: '健康档案加载失败', icon: 'none' })
        this.setData({
          visits: [],
          overrides: {},
          visitHistoryCards: [],
          overallDoctorAdvice: [],
          selectedOrganTimeline: []
        })
        this.rebuildOrgans()
      })
      .finally(() => {
        this.setData({ isLoading: false })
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

  fetchOrganProfile() {
    return new Promise((resolve) => {
      const activePatient = getActivePatient()
      wx.cloud.callFunction({
        name: 'getOrganProfile',
        data: { patientId: activePatient.id },
        success: (res) => {
          const result = res.result || {}
          resolve(result.overrides || {})
        },
        fail: () => resolve({})
      })
    })
  },

  buildVisitHistoryCards(visits) {
    return (visits || []).map((visit) => {
      const summary = extractVisitSummary(visit)
      return {
        id: summary.id,
        created_at: summary.created_at,
        status: summary.status,
        complaint: summary.chiefComplaint,
        duration: summary.duration,
        symptomsText: summary.symptomsText,
        mainIssue: summary.mainIssue,
        doctorAdvice: summary.doctorAdvice.slice(0, 2),
        recordPreview: summary.previewRecords,
        relatedOrgansText: summary.relatedOrgansText
      }
    })
  },

  buildOverallDoctorAdvice(visits) {
    const merged = []
    ;(visits || []).forEach((visit) => {
      const summary = extractVisitSummary(visit)
      summary.doctorAdvice.forEach((text) => {
        if (merged.find((item) => item.text === text)) return
        merged.push({
          text,
          visitId: summary.id,
          created_at: summary.created_at,
          relatedOrgansText: summary.relatedOrgansText
        })
      })
    })
    return merged
  },

  rebuildOrgans() {
    const autoScores = computeAutoScores(this.data.visits, this.data.range)
    const finalScores = mergeOverrides(autoScores, this.data.overrides)
    const selectedVisits = selectVisits(this.data.visits, this.data.range)
    const previousScores = mergeOverrides(computeAutoScores(selectedVisits.slice(1), 'all'), this.data.overrides)
    const total = ORGAN_CONFIG.length

    const organs = ORGAN_CONFIG.map((organ, index) => {
      const circlePos = getCirclePosition(index, total)
      const auto = autoScores[organ.id] || { risk: 0, health: 100, hits: 0, keywords: [] }
      return buildOrganState(
        { ...organ, ...circlePos },
        auto,
        finalScores[organ.id] === undefined ? 100 : finalScores[organ.id],
        Number(this.data.overrides[organ.id] || 0),
        organ.id === this.data.selectedOrganId
      )
    })

    const selectedOrgan = organs.find((item) => item.id === this.data.selectedOrganId) || organs[0] || null
    const selectedOrganId = selectedOrgan ? selectedOrgan.id : 'lung'
    const selectedOrganTimeline = selectedOrgan ? buildOrganTimeline(this.data.visits, selectedOrganId) : []

    this.setData({
      organs,
      orbitOrgans: buildOrbitOrgans(organs, selectedOrganId),
      selectedOrgan: decorateSelectedOrgan(
        selectedOrgan,
        selectedOrgan ? previousScores[selectedOrgan.id] : undefined,
        selectedOrganTimeline.length,
        selectedVisits.length ? selectedVisits[0].created_at : '暂无记录'
      ),
      selectedOrganId,
      selectedOrganTimeline,
      updatedAtText: selectedVisits.length ? selectedVisits[0].created_at : '暂无记录',
      stats: calcStats(organs)
    })
  },

  handleRangeChange(e) {
    const range = e.currentTarget.dataset.value
    if (!range || range === this.data.range) return
    this.setData({ range })
    this.rebuildOrgans()
  },

  selectOrgan(e) {
    const id = e.currentTarget.dataset.id
    if (!id) return
    this.setData({ selectedOrganId: id })
    this.rebuildOrgans()
  },

  viewVisitDetail(e) {
    const dataset = (e && e.currentTarget && e.currentTarget.dataset) || {}
    const visitId = dataset.id || ''
    if (visitId) {
      wx.navigateTo({ url: `../record-detail/index?mode=visit&id=${visitId}&from=records` })
      return
    }

    const organId = dataset.organId || this.data.selectedOrganId
    if (!organId) {
      wx.showToast({ title: '请先选择器官', icon: 'none' })
      return
    }

    wx.navigateTo({ url: `../record-detail/index?mode=organ&organId=${organId}&from=records` })
  },

  handleRecordTab(e) {
    const { key } = e.currentTarget.dataset
    if (!key) return
    this.setData({
      recordTabs: this.data.recordTabs.map((item) => ({
        ...item,
        active: item.key === key
      }))
    })

    const targetMap = {
      overview: '#record-overview-anchor',
      trend: '#record-trend-anchor',
      advice: '#record-advice-anchor',
      record: '#record-history-anchor'
    }

    wx.pageScrollTo({
      selector: targetMap[key] || '#record-overview-anchor',
      duration: 220
    })
  },

  goBack() {
    const pages = getCurrentPages()
    if (pages.length > 1) {
      wx.navigateBack()
      return
    }
    wx.reLaunch({ url: '/pages/index/index' })
  },

  startNewVisit() {
    wx.navigateTo({ url: '../pre-visit/pre-visit' })
  }
})
