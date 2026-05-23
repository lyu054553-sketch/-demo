const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()

exports.main = async (event) => {
  const wxContext = cloud.getWXContext()
  const patientId = event && (event.patientId || event.patient_id) ? (event.patientId || event.patient_id) : 'patient_self'

  try {
    const result = await db.collection('organ_profiles')
      .where({ userId: wxContext.OPENID, patientId })
      .limit(1)
      .get()

    if (!result.data || result.data.length === 0) {
      return {
        success: true,
        overrides: {},
        message: 'profile not found'
      }
    }

    const profile = result.data[0]
    return {
      success: true,
      overrides: profile.overrides || {},
      updatedAt: profile.updateTime || null
    }
  } catch (error) {
    return {
      success: false,
      overrides: {},
      message: 'get organ profile failed: ' + error.message
    }
  }
}
