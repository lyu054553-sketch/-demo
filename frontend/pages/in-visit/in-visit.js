// in-visit.js
Page({
  data: {
    textInput: '',
    records: [],
    isRecording: false,
    recordingTime: 0,
    recorderManager: null,
    timer: null,
    isUploading: false
  },
  onLoad() {
    // 初始化录音管理器
    this.setData({ recorderManager: wx.getRecorderManager() })
    
    // 加载记录从全局数据
    const app = getApp()
    if (app.globalData.currentVisit && app.globalData.currentVisit.in_visit) {
      this.setData({ records: app.globalData.currentVisit.in_visit })
    }

    // 设置录音事件
    this.data.recorderManager.onStop((res) => {
      console.log('录音结束', res)
      this.uploadAudioRecord(res.tempFilePath)
    })
  },
  onUnload() {
    if (this.data.timer) {
      clearInterval(this.data.timer)
    }
  },
  getCurrentTime() {
    const now = new Date()
    return `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`
  },
  formatTime(seconds) {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0')
    const s = (seconds % 60).toString().padStart(2, '0')
    return `${m}:${s}`
  },
  onTextInput(e) {
    this.setData({ textInput: e.detail.value })
  },
  addTextRecord() {
    if (!this.data.textInput.trim()) {
      wx.showToast({ title: '请输入记录内容', icon: 'none' })
      return
    }

    wx.showLoading({ title: '保存中...' })

    const newRecord = {
      type: 'text',
      content: this.data.textInput,
      timestamp: this.getCurrentTime()
    }

    // 调用云函数保存文字记录
    wx.cloud.callFunction({
      name: 'addTextRecord',
      data: {
        content: this.data.textInput,
        visitId: this.getVisitId(),
        timestamp: this.getCurrentTime()
      },
      success: (res) => {
        wx.hideLoading()
        if (res.result.success) {
          const updatedRecords = [...this.data.records, newRecord]
          this.setData({ records: updatedRecords, textInput: '' })
          const app = getApp()
          app.globalData.currentVisit.in_visit = updatedRecords
          wx.showToast({ title: '记录已保存', icon: 'success' })
        } else {
          wx.showToast({ title: res.result.message || '保存失败', icon: 'none' })
        }
      },
      fail: (err) => {
        wx.hideLoading()
        console.error('保存文字记录失败', err)
        // 保存到本地作为降级方案
        const updatedRecords = [...this.data.records, newRecord]
        this.setData({ records: updatedRecords, textInput: '' })
        const app = getApp()
        app.globalData.currentVisit.in_visit = updatedRecords
        wx.showToast({ title: '网络不佳，已保存到本地', icon: 'none' })
      }
    })
  },
  startRecording() {
    wx.showModal({
      title: '录音权限',
      content: '需要获取录音权限以进行语音记录',
      success: (res) => {
        if (res.confirm) {
          this.setData({ isRecording: true, recordingTime: 0 })
          this.data.recorderManager.start({
            duration: 60000,
            sampleRate: 44100,
            numberOfChannels: 1,
            encodeBitRate: 192000,
            format: 'aac'
          })
          const timer = setInterval(() => {
            this.setData({ recordingTime: this.data.recordingTime + 1 })
          }, 1000)
          this.setData({ timer })
        }
      }
    })
  },
  stopRecording() {
    this.setData({ isRecording: false })
    if (this.data.timer) {
      clearInterval(this.data.timer)
      this.setData({ timer: null })
    }
    this.data.recorderManager.stop()
  },
  // 上传音频记录
  uploadAudioRecord(tempFilePath) {
    this.setData({ isUploading: true })
    wx.showLoading({ title: '上传音频中...' })

    // 先上传音频文件到云存储
    const cloudPath = `audio/${this.getVisitId()}_${Date.now()}.aac`
    wx.cloud.uploadFile({
      cloudPath: cloudPath,
      filePath: tempFilePath,
      success: (uploadRes) => {
        const fileID = uploadRes.fileID
        
        // 调用云函数处理语音识别和保存
        wx.cloud.callFunction({
          name: 'addVoiceRecord',
          data: {
            fileID: fileID,
            visitId: this.getVisitId(),
            timestamp: this.getCurrentTime()
          },
          success: (res) => {
            wx.hideLoading()
            this.setData({ isUploading: false })
            
            if (res.result.success) {
              const newRecord = {
                type: 'audio',
                fileID: fileID,
                transcript: res.result.transcript,
                timestamp: this.getCurrentTime()
              }
              const updatedRecords = [...this.data.records, newRecord]
              this.setData({ records: updatedRecords })
              const app = getApp()
              app.globalData.currentVisit.in_visit = updatedRecords
              wx.showToast({ title: '录音已保存', icon: 'success' })
            } else {
              wx.showToast({ title: res.result.message || '处理失败', icon: 'none' })
            }
          },
          fail: (err) => {
            wx.hideLoading()
            this.setData({ isUploading: false })
            console.error('语音识别失败', err)
            
            // 降级方案：只保存音频文件
            const newRecord = {
              type: 'audio',
              fileID: fileID,
              transcript: '语音识别暂时不可用',
              timestamp: this.getCurrentTime()
            }
            const updatedRecords = [...this.data.records, newRecord]
            this.setData({ records: updatedRecords })
            const app = getApp()
            app.globalData.currentVisit.in_visit = updatedRecords
            wx.showToast({ title: '录音已保存，识别暂时不可用', icon: 'none' })
          }
        })
      },
      fail: (err) => {
        wx.hideLoading()
        this.setData({ isUploading: false })
        console.error('上传音频失败', err)
        wx.showToast({ title: '上传失败', icon: 'none' })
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
  nextStep() {
    wx.navigateTo({ url: '../post-visit/post-visit' })
  },
  goBack() {
    wx.navigateBack()
  }
})
