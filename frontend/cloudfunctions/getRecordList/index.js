// 云函数入口文件
const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()
const _ = db.command

// 云函数入口函数
function toMillis(value) {
  if (!value) return 0
  if (typeof value === 'number') return value
  if (value instanceof Date) return value.getTime()
  if (typeof value === 'string') {
    const parsed = Date.parse(value)
    return Number.isNaN(parsed) ? 0 : parsed
  }
  if (typeof value === 'object') {
    if (typeof value.seconds === 'number') return value.seconds * 1000
    if (typeof value._seconds === 'number') return value._seconds * 1000
  }
  return 0
}

function getVisitPatientId(item) {
  if (!item || typeof item !== 'object') return ''
  return (
    item.patient_id ||
    item.patientId ||
    item.patient_profile_id ||
    item.patientProfileId ||
    (item.patient_profile && item.patient_profile.id) ||
    (item.patientProfile && item.patientProfile.id) ||
    ''
  )
}

async function readCollection(collectionName, whereCondition) {
  try {
    const result = await db.collection(collectionName)
      .where(whereCondition)
      .orderBy('createTime', 'desc')
      .get()
    return result.data || []
  } catch (error) {
    return []
  }
}

// Override with compatible implementation for both `visits` and legacy `records`
exports.main = async (event) => {
  const wxContext = cloud.getWXContext()

  try {
    const { visitId, patientId, patient_id } = event || {}
    const targetPatientId = patientId || patient_id || ''
    const whereCondition = { userId: wxContext.OPENID }

    if (visitId) {
      whereCondition.visitId = visitId
    }

    const [fromVisits, fromRecords] = await Promise.all([
      readCollection('visits', whereCondition),
      readCollection('records', whereCondition)
    ])

    const seen = {}
    const merged = [...fromVisits, ...fromRecords].filter((item) => {
      const key = item._id || item.visitId
      if (!key) return true
      if (seen[key]) return false
      seen[key] = true
      return true
    })

    merged.sort((a, b) => {
      const ta = toMillis(a.createTime || a.created_at || a.createdAt || a.updateTime)
      const tb = toMillis(b.createTime || b.created_at || b.createdAt || b.updateTime)
      return tb - ta
    })

    const filtered = targetPatientId
      ? merged.filter((item) => {
          const currentPatientId = getVisitPatientId(item)
          if (currentPatientId) return currentPatientId === targetPatientId
          return targetPatientId === 'patient_self'
        })
      : merged

    return {
      success: true,
      visits: filtered,
      records: filtered,
      message: '获取记录成功'
    }
  } catch (error) {
    return {
      success: false,
      visits: [],
      records: [],
      message: '获取失败: ' + error.message
    }
  }
}
