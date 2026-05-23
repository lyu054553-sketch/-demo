const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()
const _ = db.command

function clamp(num, min, max) {
  return Math.max(min, Math.min(num, max))
}

function sanitizeOverrides(rawOverrides) {
  const safe = {}
  const source = rawOverrides && typeof rawOverrides === 'object' ? rawOverrides : {}

  Object.keys(source).forEach((key) => {
    if (!key || typeof key !== 'string') return
    const value = Number(source[key])
    if (Number.isNaN(value)) return
    const normalized = clamp(Math.round(value), -40, 40)
    if (normalized !== 0) {
      safe[key] = normalized
    }
  })

  return safe
}

exports.main = async (event) => {
  const wxContext = cloud.getWXContext()

  try {
    const overrides = sanitizeOverrides(event ? event.overrides : {})
    const userId = wxContext.OPENID
    const patientId = event && (event.patientId || event.patient_id) ? (event.patientId || event.patient_id) : 'patient_self'

    const existed = await db.collection('organ_profiles')
      .where({ userId, patientId })
      .limit(1)
      .get()

    if (existed.data && existed.data.length > 0) {
      await db.collection('organ_profiles').doc(existed.data[0]._id).update({
        data: {
          patientId,
          overrides,
          updateTime: new Date(),
          version: _.inc(1)
        }
      })
    } else {
      await db.collection('organ_profiles').add({
        data: {
          userId,
          patientId,
          overrides,
          createTime: new Date(),
          updateTime: new Date(),
          version: 1
        }
      })
    }

    return {
      success: true,
      overrides
    }
  } catch (error) {
    return {
      success: false,
      message: 'save organ profile failed: ' + error.message
    }
  }
}
