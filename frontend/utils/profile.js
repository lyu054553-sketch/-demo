const USER_PROFILE_KEY = 'mine_user_profile_v1'
const PATIENTS_KEY = 'mine_patient_profiles_v1'
const ACTIVE_PATIENT_KEY = 'mine_active_patient_id_v1'
const OUTGOING_SHARES_KEY = 'mine_outgoing_shares_v1'
const INCOMING_SHARES_KEY = 'mine_incoming_shares_v1'
const SETTINGS_KEY = 'mine_settings_v1'
const OCR_HISTORY_KEY = 'mine_ocr_history_v1'

function createId(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
}

function getDefaultUserProfile() {
  return {
    id: 'user_self',
    nickName: '微信用户',
    avatarUrl: '',
    phone: '',
    tagline: '认真照顾自己的你，也值得被温柔照顾。'
  }
}

function getDefaultPatients() {
  return [
    {
      id: 'patient_self',
      name: '我',
      relation: '本人',
      gender: '未设置',
      birthday: '',
      bloodType: '未知',
      allergyHistory: '',
      medicalNote: '',
      isSelf: true
    }
  ]
}

function getDefaultSettings() {
  return {
    revisitReminder: true,
    medicationReminder: true,
    localEncrypt: false
  }
}

function saveJson(key, value) {
  wx.setStorageSync(key, value)
  return value
}

function readJson(key, fallback) {
  const value = wx.getStorageSync(key)
  if (value === '' || value === null || value === undefined) return fallback
  return value
}

function ensureUserProfile() {
  const stored = readJson(USER_PROFILE_KEY, null)
  if (stored && typeof stored === 'object') return stored
  return saveJson(USER_PROFILE_KEY, getDefaultUserProfile())
}

function getUserProfile() {
  return ensureUserProfile()
}

function saveUserProfile(profile) {
  const nextProfile = {
    ...getDefaultUserProfile(),
    ...(profile || {})
  }
  return saveJson(USER_PROFILE_KEY, nextProfile)
}

function ensurePatientProfiles() {
  const stored = readJson(PATIENTS_KEY, null)
  if (Array.isArray(stored) && stored.length) return stored
  const defaults = getDefaultPatients()
  saveJson(PATIENTS_KEY, defaults)
  saveJson(ACTIVE_PATIENT_KEY, defaults[0].id)
  return defaults
}

function getPatientProfiles() {
  return ensurePatientProfiles()
}

function savePatientProfiles(list) {
  const safeList = Array.isArray(list) && list.length ? list : getDefaultPatients()
  saveJson(PATIENTS_KEY, safeList)
  const activeId = getActivePatientId()
  if (!safeList.find((item) => item.id === activeId)) {
    saveJson(ACTIVE_PATIENT_KEY, safeList[0].id)
  }
  return safeList
}

function getActivePatientId() {
  const patients = ensurePatientProfiles()
  const stored = readJson(ACTIVE_PATIENT_KEY, '')
  if (stored && patients.find((item) => item.id === stored)) return stored
  const fallbackId = patients[0].id
  saveJson(ACTIVE_PATIENT_KEY, fallbackId)
  return fallbackId
}

function setActivePatientId(id) {
  const patients = ensurePatientProfiles()
  const target = patients.find((item) => item.id === id)
  if (!target) return patients[0]
  saveJson(ACTIVE_PATIENT_KEY, target.id)
  return target
}

function getActivePatient() {
  const patients = ensurePatientProfiles()
  const activeId = getActivePatientId()
  return patients.find((item) => item.id === activeId) || patients[0]
}

function addPatientProfile(partial) {
  const patients = ensurePatientProfiles()
  const nextPatient = {
    id: createId('patient'),
    name: partial && partial.name ? partial.name : '家人',
    relation: partial && partial.relation ? partial.relation : '家人',
    gender: partial && partial.gender ? partial.gender : '未设置',
    birthday: partial && partial.birthday ? partial.birthday : '',
    bloodType: partial && partial.bloodType ? partial.bloodType : '未知',
    allergyHistory: partial && partial.allergyHistory ? partial.allergyHistory : '',
    medicalNote: partial && partial.medicalNote ? partial.medicalNote : '',
    isSelf: false
  }
  savePatientProfiles([...patients, nextPatient])
  return nextPatient
}

function getPatientCompletion(patient) {
  const fields = [
    patient && patient.name,
    patient && patient.relation,
    patient && patient.gender && patient.gender !== '未设置',
    patient && patient.birthday,
    patient && patient.bloodType && patient.bloodType !== '未知',
    patient && patient.allergyHistory,
    patient && patient.medicalNote
  ]
  const completed = fields.filter(Boolean).length
  return Math.min(100, Math.round((completed / fields.length) * 100))
}

function getOutgoingShares() {
  const stored = readJson(OUTGOING_SHARES_KEY, [])
  return Array.isArray(stored) ? stored : []
}

function saveOutgoingShares(list) {
  return saveJson(OUTGOING_SHARES_KEY, Array.isArray(list) ? list : [])
}

function addOutgoingShare(item) {
  const list = getOutgoingShares()
  const nextItem = {
    id: createId('share_out'),
    name: '家人',
    relation: '家庭成员',
    scope: '仅摘要',
    expiresText: '长期有效',
    ...item
  }
  saveOutgoingShares([nextItem, ...list])
  return nextItem
}

function removeOutgoingShare(id) {
  saveOutgoingShares(getOutgoingShares().filter((item) => item.id !== id))
}

function getIncomingShares() {
  const stored = readJson(INCOMING_SHARES_KEY, [])
  return Array.isArray(stored) ? stored : []
}

function saveIncomingShares(list) {
  return saveJson(INCOMING_SHARES_KEY, Array.isArray(list) ? list : [])
}

function getMineSettings() {
  const stored = readJson(SETTINGS_KEY, null)
  if (stored && typeof stored === 'object') return { ...getDefaultSettings(), ...stored }
  return saveJson(SETTINGS_KEY, getDefaultSettings())
}

function saveMineSettings(settings) {
  return saveJson(SETTINGS_KEY, { ...getMineSettings(), ...(settings || {}) })
}

function getOcrHistory() {
  const stored = readJson(OCR_HISTORY_KEY, [])
  return Array.isArray(stored) ? stored : []
}

function getPatientSnapshot(patient) {
  if (!patient) return null
  return {
    id: patient.id,
    name: patient.name,
    relation: patient.relation,
    gender: patient.gender,
    bloodType: patient.bloodType
  }
}

function attachActivePatientToVisit(visitData) {
  const activePatient = getActivePatient()
  return {
    ...(visitData || {}),
    patient_id: activePatient.id,
    patient_profile: getPatientSnapshot(activePatient)
  }
}

function getVisitPatientId(visit) {
  if (!visit || typeof visit !== 'object') return ''
  return (
    visit.patient_id ||
    visit.patientId ||
    visit.patient_profile_id ||
    visit.patientProfileId ||
    (visit.patient_profile && visit.patient_profile.id) ||
    (visit.patientProfile && visit.patientProfile.id) ||
    ''
  )
}

function visitBelongsToPatient(visit, patientId) {
  const targetId = patientId || getActivePatientId()
  const visitPatientId = getVisitPatientId(visit)

  if (visitPatientId) {
    return visitPatientId === targetId
  }

  return targetId === 'patient_self'
}

module.exports = {
  addOutgoingShare,
  addPatientProfile,
  attachActivePatientToVisit,
  ensurePatientProfiles,
  ensureUserProfile,
  getActivePatient,
  getActivePatientId,
  getIncomingShares,
  getMineSettings,
  getOcrHistory,
  getOutgoingShares,
  getPatientCompletion,
  getPatientProfiles,
  getPatientSnapshot,
  getUserProfile,
  getVisitPatientId,
  removeOutgoingShare,
  saveIncomingShares,
  saveMineSettings,
  saveOutgoingShares,
  savePatientProfiles,
  saveUserProfile,
  setActivePatientId,
  visitBelongsToPatient
}
