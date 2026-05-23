const { getNavMetrics } = require('./utils/nav')
const { ensureUserProfile, ensurePatientProfiles, getActivePatient } = require('./utils/profile')
const { ensureFamilyData } = require('./utils/family')

App({
  onLaunch() {
    console.log('安心陪诊 App launched')
    this.globalData.navMetrics = getNavMetrics()
    ensureUserProfile()
    ensurePatientProfiles()
    ensureFamilyData()
    this.globalData.activePatient = getActivePatient()

    const draftVisit = wx.getStorageSync('visit_draft')
    if (draftVisit) {
      this.globalData.currentVisit = draftVisit
    }

    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力')
      return
    }

    wx.cloud.init({
      env: 'cloud1-d5gmdjpv319e4c4eb',
      traceUser: true
    })

    console.log('云开发初始化成功')
  },
  globalData: {
    userInfo: null,
    currentVisit: null,
    navMetrics: null,
    activePatient: null
  }
})
