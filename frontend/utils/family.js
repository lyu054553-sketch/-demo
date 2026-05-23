const { getUserProfile } = require('./profile')
const { toTimestamp } = require('./date')

const FAMILY_RELATIONS_KEY = 'family_relations_v1'
const FAMILY_UPDATES_KEY = 'family_updates_v1'
const WARM_MESSAGES_KEY = 'warm_messages_v1'
const FAMILY_SETTINGS_KEY = 'family_settings_v1'

const RELATION_OPTIONS = ['父亲', '母亲', '爷爷', '奶奶', '配偶', '孩子', '兄弟姐妹', '朋友', '其他']

const PERMISSION_OPTIONS = [
  { value: 'all', label: '共享全部健康信息' },
  { value: 'only_when_unwell', label: '仅在不适时通知' },
  { value: 'none', label: '关闭共享' }
]

function createId(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
}

function readJson(key, fallback) {
  const value = wx.getStorageSync(key)
  if (value === '' || value === null || value === undefined) return fallback
  return value
}

function saveJson(key, value) {
  wx.setStorageSync(key, value)
  return value
}

function ensureArray(key) {
  const value = readJson(key, [])
  if (Array.isArray(value)) return value
  return saveJson(key, [])
}

function sortByCreatedDesc(list) {
  return (list || []).slice().sort((a, b) => {
    const left = toTimestamp(a.updated_at || a.created_at || a.createTime)
    const right = toTimestamp(b.updated_at || b.created_at || b.createTime)
    return right - left
  })
}

function getDefaultSettings() {
  return {
    enabled: true,
    allowWarmMessages: true
  }
}

function getPermissionLabel(value) {
  const target = PERMISSION_OPTIONS.find((item) => item.value === value)
  return target ? target.label : '仅在不适时通知'
}

function getSelfDisplayName() {
  const profile = getUserProfile()
  return (profile.nickName || '我').trim() || '我'
}

function getFamilySettings() {
  const stored = readJson(FAMILY_SETTINGS_KEY, null)
  if (stored && typeof stored === 'object') {
    return { ...getDefaultSettings(), ...stored }
  }
  return saveJson(FAMILY_SETTINGS_KEY, getDefaultSettings())
}

function saveFamilySettings(partial) {
  return saveJson(FAMILY_SETTINGS_KEY, { ...getFamilySettings(), ...(partial || {}) })
}

function ensureFamilyData() {
  ensureArray(FAMILY_RELATIONS_KEY)
  ensureArray(FAMILY_UPDATES_KEY)
  ensureArray(WARM_MESSAGES_KEY)
  getFamilySettings()
}

function getFamilyRelations() {
  ensureFamilyData()
  return sortByCreatedDesc(ensureArray(FAMILY_RELATIONS_KEY).filter((item) => item && item.status !== 'removed'))
}

function getFamilyMemberById(id) {
  return getFamilyRelations().find((item) => item.member_id === id || item._id === id) || null
}

function addFamilyRelation(partial) {
  const list = getFamilyRelations()
  const memberId = createId('family_member')
  const record = {
    _id: createId('relation'),
    owner_id: 'user_self',
    member_id: memberId,
    member_name: partial && partial.member_name ? partial.member_name.trim() : '家人',
    relation: partial && partial.relation ? partial.relation : '家人',
    permission: partial && partial.permission ? partial.permission : 'only_when_unwell',
    status: 'active',
    created_at: new Date().toISOString()
  }

  saveJson(FAMILY_RELATIONS_KEY, [record, ...list])
  return record
}

function updateFamilyPermission(id, permission) {
  const list = getFamilyRelations()
  const next = list.map((item) => {
    if (item.member_id !== id && item._id !== id) return item
    return {
      ...item,
      permission,
      updated_at: new Date().toISOString()
    }
  })
  saveJson(FAMILY_RELATIONS_KEY, next)
  return next.find((item) => item.member_id === id || item._id === id) || null
}

function removeFamilyRelation(id) {
  const next = getFamilyRelations().filter((item) => item.member_id !== id && item._id !== id)
  saveJson(FAMILY_RELATIONS_KEY, next)
  return next
}

function resolveRecipients(permissionScope) {
  const settings = getFamilySettings()
  if (!settings.enabled) return []

  return getFamilyRelations().filter((item) => {
    if (item.permission === 'none') return false
    if (permissionScope === 'all') return true
    return item.permission === 'all' || item.permission === 'only_when_unwell'
  })
}

function getFamilyUpdates() {
  ensureFamilyData()
  return sortByCreatedDesc(ensureArray(FAMILY_UPDATES_KEY))
}

function upsertFamilyUpdate(shareKey, partial) {
  const list = ensureArray(FAMILY_UPDATES_KEY)
  const index = list.findIndex((item) => item.share_key === shareKey)
  const previous = index >= 0 ? list[index] : null
  const nextItem = {
    _id: previous ? previous._id : createId('family_update'),
    share_key: shareKey,
    owner_id: 'user_self',
    owner_name: getSelfDisplayName(),
    created_at: previous ? previous.created_at : new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...partial
  }

  const nextList = index >= 0
    ? list.map((item, itemIndex) => (itemIndex === index ? nextItem : item))
    : [nextItem, ...list]

  saveJson(FAMILY_UPDATES_KEY, nextList)
  return nextItem
}

function buildPatientName(patientProfile) {
  if (!patientProfile || !patientProfile.name) return '我'
  return patientProfile.name
}

function buildSymptomSummary(preVisit) {
  const complaint = (preVisit.chief_complaint || '').trim()
  const duration = (preVisit.duration || '').trim()
  if (complaint && duration) return `${complaint}，已持续${duration}`
  if (complaint) return complaint
  const symptoms = Array.isArray(preVisit.symptoms) ? preVisit.symptoms.filter(Boolean) : []
  return symptoms.length ? symptoms.join('、') : '有些不舒服'
}

function publishSymptomUpdate(visit) {
  const preVisit = (visit && visit.pre_visit) || {}
  const patientProfile = (visit && visit.patient_profile) || {}
  const recipients = resolveRecipients('only_when_unwell')
  if (!recipients.length) return null

  const sessionId = (visit && visit.visit_session_id) || createId('visit_session')
  const patientName = buildPatientName(patientProfile)
  const details = []

  if (Array.isArray(preVisit.symptoms) && preVisit.symptoms.length) {
    details.push(`症状：${preVisit.symptoms.join('、')}`)
  }
  if (Array.isArray(preVisit.medications) && preVisit.medications.length) {
    details.push(`已用药：${preVisit.medications.join('、')}`)
  }
  if (Array.isArray(preVisit.questions) && preVisit.questions.length) {
    details.push(`想问医生：${preVisit.questions.slice(0, 2).join('；')}`)
  }

  return upsertFamilyUpdate(`symptom_${sessionId}`, {
    patient_id: visit.patient_id || 'patient_self',
    patient_name: patientName,
    stage: 'pre_visit',
    status: 'unwell',
    title: `${patientName}有些不舒服`,
    summary: buildSymptomSummary(preVisit),
    detail: details.join('；'),
    permission_scope: 'only_when_unwell',
    recipient_count: recipients.length,
    recipients: recipients.map((item) => ({
      member_id: item.member_id,
      member_name: item.member_name,
      relation: item.relation,
      permission: item.permission
    }))
  })
}

function publishVisitCompletedUpdate(visit, result) {
  const recipients = resolveRecipients('only_when_unwell')
  if (!recipients.length) return null

  const preVisit = (visit && visit.pre_visit) || {}
  const postVisit = (visit && visit.post_visit) || {}
  const summary = postVisit.summary || {}
  const patientProfile = (visit && visit.patient_profile) || {}
  const patientName = buildPatientName(patientProfile)
  const sessionId = (visit && visit.visit_session_id) || (result && result.visitId) || createId('visit_session')

  const followUpText = summary.follow_up
    || (Array.isArray(postVisit.todo_list) && postVisit.todo_list.length
      ? `后续待办：${postVisit.todo_list.slice(0, 2).join('、')}`
      : '')

  return upsertFamilyUpdate(`visit_completed_${sessionId}`, {
    patient_id: visit.patient_id || 'patient_self',
    patient_name: patientName,
    visit_id: result && result.visitId ? result.visitId : '',
    stage: 'post_visit',
    status: 'visit_completed',
    title: `${patientName}已完成就诊`,
    summary: summary.main_issue || buildSymptomSummary(preVisit),
    detail: followUpText,
    permission_scope: 'only_when_unwell',
    recipient_count: recipients.length,
    recipients: recipients.map((item) => ({
      member_id: item.member_id,
      member_name: item.member_name,
      relation: item.relation,
      permission: item.permission
    }))
  })
}

function getWarmMessages() {
  ensureFamilyData()
  return sortByCreatedDesc(ensureArray(WARM_MESSAGES_KEY))
}

function sendWarmMessage(payload) {
  const settings = getFamilySettings()
  if (!settings.allowWarmMessages) return null

  const member = getFamilyMemberById(payload.memberId)
  if (!member) return null

  const type = payload.type === 'hug' ? 'hug' : 'text'
  const nextItem = {
    _id: createId('warm_message'),
    from_user_id: member.member_id,
    from_member_id: member.member_id,
    from_member_name: member.member_name,
    relation: member.relation,
    to_user_id: 'user_self',
    type,
    content: type === 'hug' ? '家人给你一个拥抱 ❤️' : (payload.content || '记得好好休息，别太累了'),
    is_read: false,
    created_at: new Date().toISOString()
  }

  saveJson(WARM_MESSAGES_KEY, [nextItem, ...getWarmMessages()])
  return nextItem
}

function markWarmMessagesRead(target) {
  const list = getWarmMessages()
  const next = list.map((item) => {
    const shouldMark = target === 'all' || (Array.isArray(target) && target.includes(item._id))
    if (!shouldMark) return item
    return {
      ...item,
      is_read: true
    }
  })
  saveJson(WARM_MESSAGES_KEY, next)
  return next
}

function getUnreadWarmMessageCount() {
  return getWarmMessages().filter((item) => !item.is_read).length
}

function getLatestFamilyUpdate() {
  return getFamilyUpdates()[0] || null
}

module.exports = {
  RELATION_OPTIONS,
  PERMISSION_OPTIONS,
  addFamilyRelation,
  createId,
  ensureFamilyData,
  getFamilyMemberById,
  getFamilyRelations,
  getFamilySettings,
  getFamilyUpdates,
  getLatestFamilyUpdate,
  getPermissionLabel,
  getUnreadWarmMessageCount,
  getWarmMessages,
  markWarmMessagesRead,
  publishSymptomUpdate,
  publishVisitCompletedUpdate,
  removeFamilyRelation,
  saveFamilySettings,
  sendWarmMessage,
  updateFamilyPermission
}
