const { getNavMetrics } = require('../../utils/nav')
const { publishVisitCompletedUpdate } = require('../../utils/family')

Page({
  data: {
    renderNewUi: true,
    statusBarHeight: 20,
    navHeight: 44,
    capsuleWidth: 104,
    summary: null,
    todoList: null,
    isGenerating: false,
    summaryParagraphs: []
  },
  onLoad() {
    this.syncNavMetrics()
    this.restoreCurrentVisit()
  },
  onShow() {
    this.syncNavMetrics()
    if (!this.data.summary && !this.data.isGenerating) {
      this.generateSummary()
    }
  },
  syncNavMetrics() {
    const app = getApp()
    const navMetrics = app.globalData.navMetrics || getNavMetrics()
    app.globalData.navMetrics = navMetrics
    this.setData(navMetrics)
  },
  restoreCurrentVisit() {
    const app = getApp()
    const draft = app.globalData.currentVisit || wx.getStorageSync('visit_draft')
    if (!draft) return

    app.globalData.currentVisit = draft
    if (draft.post_visit && draft.post_visit.summary) {
      this.applySummaryData(
        draft.post_visit.summary,
        draft.post_visit.todo_list || draft.post_visit.todoList || []
      )
    }
  },
  generateSummary() {
    if (this.data.isGenerating) return

    const appInstance = getApp()
    const draftVisit = appInstance.globalData.currentVisit || wx.getStorageSync('visit_draft') || {}
    appInstance.globalData.currentVisit = draftVisit

    this.setData({ isGenerating: true })

    const summaryNotes = this.collectSummaryNotes(draftVisit)
    wx.cloud.callFunction({
      name: 'generateSummary',
      data: {
        visitId: this.getVisitId(),
        notes: summaryNotes
      },
      success: (res) => {
        const result = res.result || {}
        if (result.success && result.summary) {
          const todoList = result.todoList || result.todo_list || []
          this.applySummaryData(result.summary, todoList)
          draftVisit.post_visit = {
            summary: result.summary,
            todo_list: todoList
          }
          appInstance.globalData.currentVisit = draftVisit
          wx.setStorageSync('visit_draft', draftVisit)
          wx.showToast({ title: '摘要已生成', icon: 'success' })
          return
        }

        const fallback = this.generateFallbackSummary(summaryNotes)
        this.applySummaryData(fallback.summary, fallback.todo_list)
        draftVisit.post_visit = fallback
        appInstance.globalData.currentVisit = draftVisit
        wx.setStorageSync('visit_draft', draftVisit)
        wx.showToast({ title: '已生成本地摘要', icon: 'none' })
      },
      fail: () => {
        const fallback = this.generateFallbackSummary(summaryNotes)
        this.applySummaryData(fallback.summary, fallback.todo_list)
        draftVisit.post_visit = fallback
        appInstance.globalData.currentVisit = draftVisit
        wx.setStorageSync('visit_draft', draftVisit)
        wx.showToast({ title: '已生成本地摘要', icon: 'none' })
      },
      complete: () => {
        this.setData({ isGenerating: false })
      }
    })
  },
  // 本地降级摘要生成
  generateFallbackSummary(notes) {
    const allText = notes.join(' ').toLowerCase()
    
    let main_issue = '就诊记录'
    if (allText.includes('头痛') || allText.includes('头疼')) {
      main_issue = '患者主诉头痛'
    } else if (allText.includes('发热') || allText.includes('发烧')) {
      main_issue = '患者主诉发热'
    } else if (allText.includes('咳嗽')) {
      main_issue = '患者主诉咳嗽'
    }
    
    let doctor_notes = ['请遵医嘱', '注意休息']
    if (allText.includes('头痛')) {
      doctor_notes = ['建议多休息', '避免长时间使用电子设备']
    }
    
    return {
      summary: {
        main_issue: main_issue,
        doctor_notes: doctor_notes,
        tests: [],
        medications: [],
        follow_up: '待确认',
        warnings: []
      },
      todo_list: ['请遵医嘱']
    }
  },
  toggleTodo(e) {
    const todoIndex = e.currentTarget.dataset.index
    const nextTodoList = (this.data.todoList || []).map((item) => ({ ...item }))
    nextTodoList[todoIndex].completed = !nextTodoList[todoIndex].completed
    this.setData({ todoList: nextTodoList })

    const appInstance = getApp()
    const draftVisit = appInstance.globalData.currentVisit || wx.getStorageSync('visit_draft') || {}
    if (draftVisit.post_visit) {
      draftVisit.post_visit.todo_list = nextTodoList.map((item) => item.text)
      appInstance.globalData.currentVisit = draftVisit
      wx.setStorageSync('visit_draft', draftVisit)
    }
  },
  collectSummaryNotes(currentVisit) {
    const notes = []
    const preVisit = currentVisit.pre_visit || {}

    if (preVisit.chief_complaint) {
      notes.push(preVisit.chief_complaint)
    }
    if (preVisit.duration) {
      notes.push(`症状持续时间：${preVisit.duration}`)
    }
    if (Array.isArray(preVisit.symptoms) && preVisit.symptoms.length) {
      notes.push(`现有症状：${preVisit.symptoms.join('、')}`)
    }
    if (Array.isArray(preVisit.medications) && preVisit.medications.length) {
      notes.push(`正在使用的药物：${preVisit.medications.join('、')}`)
    }

    const inVisit = currentVisit.in_visit || []
    inVisit.forEach((item) => {
      const text = item.content || item.transcript
      if (text) notes.push(text)
    })

    return notes
  },
  applySummaryData(summary, todoList) {
    const formattedTodos = (todoList || []).map((item) => {
      if (typeof item === 'string') {
        return { text: item, completed: false }
      }

      return {
        text: item.text,
        completed: !!item.completed
      }
    })

    this.setData({
      summary,
      todoList: formattedTodos,
      summaryParagraphs: this.buildSummaryParagraphs(summary)
    })
  },
  buildSummaryParagraphs(summary) {
    const paragraphs = []
    if (!summary) return paragraphs

    if (summary.main_issue) {
      paragraphs.push(summary.main_issue.endsWith('。') ? summary.main_issue : `${summary.main_issue}。`)
    }

    if (Array.isArray(summary.doctor_notes) && summary.doctor_notes.length) {
      paragraphs.push(`医生建议${summary.doctor_notes.join('、')}。`)
    } else if (summary.follow_up) {
      paragraphs.push(summary.follow_up.endsWith('。') ? summary.follow_up : `${summary.follow_up}。`)
    }

    return paragraphs.slice(0, 2)
  },
  saveVisit() {
    if (!this.data.summary) {
      wx.showToast({ title: '请先生成就诊摘要', icon: 'none' })
      return
    }

    wx.showLoading({ title: '保存记录中...' })
    const appInstance = getApp()
    const draftVisit = appInstance.globalData.currentVisit || wx.getStorageSync('visit_draft') || {}

    wx.cloud.callFunction({
      name: 'saveVisit',
      data: {
        patient_id: draftVisit.patient_id,
        patient_profile: draftVisit.patient_profile,
        pre_visit: draftVisit.pre_visit,
        in_visit: draftVisit.in_visit,
        post_visit: draftVisit.post_visit
      },
      success: (res) => {
        wx.hideLoading()
        const result = res.result || {}
        if (result.success) {
          publishVisitCompletedUpdate(draftVisit, result)
          wx.showToast({ title: '保存成功', icon: 'success' })
          wx.removeStorageSync('visit_draft')
          appInstance.globalData.currentVisit = null
          setTimeout(() => {
            wx.redirectTo({ url: '../records/records' })
          }, 600)
          return
        }
        wx.showToast({ title: result.message || '保存失败', icon: 'none' })
      },
      fail: () => {
        wx.hideLoading()
        wx.showToast({ title: '保存失败，请稍后再试', icon: 'none' })
      }
    })
  },
  // 获取就诊ID
  getVisitId() {
    const app = getApp()
    if (app.globalData.currentVisit && app.globalData.currentVisit.visitId) {
      return app.globalData.currentVisit.visitId
    }
    return 'temp_visit_' + Date.now()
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
