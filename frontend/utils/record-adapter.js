const { toTimestamp } = require('./date')

const CELL_IMAGE_BASE = '../../images/cellmarker/'
const SEP = '\u3001'
const EMPTY_TEXT = '\u6682\u65E0\u8BB0\u5F55'
const DEFAULT_STATUS = '\u5DF2\u5B8C\u6210'
const DEFAULT_SELF = '\u672C\u4EBA'
const DEFAULT_COMPLAINT = '\u5F85\u8865\u5145\u4E3B\u8BC9'

const ORGAN_CONFIG = [
  { id: 'eye', name: '\u773C\u775B', titleEn: 'Eye', image: `${CELL_IMAGE_BASE}eye.png`, keywords: ['\u773C', '\u89C6\u529B', '\u773C\u75DB', '\u7ED3\u819C'] },
  { id: 'esophagus', name: '\u98DF\u7BA1', titleEn: 'Esophagus', image: `${CELL_IMAGE_BASE}1656059913.png`, keywords: ['\u541E\u54BD', '\u53CD\u9178', '\u70E7\u5FC3', '\u98DF\u7BA1'] },
  { id: 'breast', name: '\u4E73\u817A', titleEn: 'Breast', image: `${CELL_IMAGE_BASE}1656064425.png`, keywords: ['\u4E73\u817A', '\u4E73\u623F', '\u7ED3\u8282'] },
  { id: 'stomach', name: '\u80C3', titleEn: 'Stomach', image: `${CELL_IMAGE_BASE}1656062054.png`, keywords: ['\u80C3', '\u80C3\u75DB', '\u80C3\u80C0', '\u6076\u5FC3', '\u5455\u5410'] },
  { id: 'adipose', name: '\u8102\u80AA', titleEn: 'Adipose', image: `${CELL_IMAGE_BASE}1656066885.png`, keywords: ['\u80A5\u80D6', '\u8102\u80AA', '\u8D85\u91CD', '\u4EE3\u8C22'] },
  { id: 'pancreas', name: '\u80F0\u817A', titleEn: 'Pancreas', image: `${CELL_IMAGE_BASE}1656058137.png`, keywords: ['\u80F0\u817A', '\u80F0\u5C9B', '\u8840\u7CD6', '\u7CD6\u5C3F\u75C5'] },
  { id: 'spleen', name: '\u813E\u810F', titleEn: 'Spleen', image: `${CELL_IMAGE_BASE}1656170804.png`, keywords: ['\u813E', '\u813E\u5927', '\u5DE6\u4E0A\u8179'] },
  { id: 'embryo', name: '\u80DA\u80CE', titleEn: 'Embryo', image: `${CELL_IMAGE_BASE}1656172638.png`, keywords: ['\u598A\u5A20', '\u6000\u5B55', '\u80DA\u80CE', '\u4EA7\u68C0'] },
  { id: 'ovary', name: '\u5375\u5DE2', titleEn: 'Ovary', image: `${CELL_IMAGE_BASE}1656065159.png`, keywords: ['\u5375\u5DE2', '\u6708\u7ECF', '\u75DB\u7ECF', '\u5987\u79D1'] },
  { id: 'skin', name: '\u76AE\u80A4', titleEn: 'Skin', image: `${CELL_IMAGE_BASE}1656166246.png`, keywords: ['\u76AE\u80A4', '\u7EA2\u6591', '\u6E7F\u75B9', '\u8FC7\u654F'] },
  { id: 'brain', name: '\u5927\u8111', titleEn: 'Brain', image: `${CELL_IMAGE_BASE}1655350929.png`, keywords: ['\u5934\u75DB', '\u5934\u6655', '\u5931\u7720', '\u795E\u7ECF'] },
  { id: 'lung', name: '\u80BA', titleEn: 'Lung', image: `${CELL_IMAGE_BASE}1656058061.png`, keywords: ['\u54B3\u55FD', '\u6C14\u77ED', '\u80F8\u95F7', '\u547C\u5438\u56F0\u96BE', '\u80BA\u708E', '\u54EE\u5598'] },
  { id: 'heart', name: '\u5FC3\u810F', titleEn: 'Heart', image: `${CELL_IMAGE_BASE}1656060391.png`, keywords: ['\u5FC3\u614C', '\u80F8\u75DB', '\u5FC3\u7387', '\u8840\u538B', '\u5FC3\u7535'] },
  { id: 'kidney', name: '\u80BE\u810F', titleEn: 'Kidney', image: `${CELL_IMAGE_BASE}1656066624.png`, keywords: ['\u80BE', '\u5C3F\u86CB\u767D', '\u8170\u75DB', '\u6C34\u80BF', '\u5C3F\u9891'] },
  { id: 'liver', name: '\u809D\u810F', titleEn: 'Liver', image: `${CELL_IMAGE_BASE}1656059342.png`, keywords: ['\u809D', '\u8F6C\u6C28\u9176', '\u9EC4\u75B8', '\u4E59\u809D', '\u8102\u80AA\u809D'] },
  { id: 'blood', name: '\u8840\u6DB2', titleEn: 'Blood', image: `${CELL_IMAGE_BASE}1656059915.png`, keywords: ['\u8D2B\u8840', '\u767D\u7EC6\u80DE', '\u8840\u5C0F\u677F', '\u51DD\u8840'] },
  { id: 'intestine', name: '\u80A0\u9053', titleEn: 'Intestine', image: `${CELL_IMAGE_BASE}1656060447.png`, keywords: ['\u8179\u6CFB', '\u4FBF\u79D8', '\u8179\u75DB', '\u5927\u4FBF', '\u80A0\u708E'] },
  { id: 'boneMarrow', name: '\u9AA8\u9AD3', titleEn: 'Bone Marrow', image: `${CELL_IMAGE_BASE}1656062344.png`, keywords: ['\u9AA8\u9AD3', '\u9AA8\u75DB', '\u9AA8\u5BC6\u5EA6', '\u9AA8\u6298'] },
  { id: 'testis', name: '\u777E\u4E38', titleEn: 'Testis', image: `${CELL_IMAGE_BASE}1656167492.png`, keywords: ['\u777E\u4E38', '\u5C3F\u8DEF', '\u751F\u6B96', '\u9634\u56CA'] },
  { id: 'prostate', name: '\u524D\u5217\u817A', titleEn: 'Prostate', image: `${CELL_IMAGE_BASE}1656063565.png`, keywords: ['\u524D\u5217\u817A', '\u5C3F\u6025', '\u5C3F\u9891', '\u6392\u5C3F', '\u5C3F\u75DB'] }
]

function formatDate(source) {
  const timestamp = toTimestamp(source)
  if (!timestamp) return EMPTY_TEXT
  const date = new Date(timestamp)
  const y = date.getFullYear()
  const m = `${date.getMonth() + 1}`.padStart(2, '0')
  const d = `${date.getDate()}`.padStart(2, '0')
  return `${y}-${m}-${d}`
}

function collectText(source) {
  if (source === null || source === undefined) return ''
  const type = typeof source
  if (type === 'string' || type === 'number' || type === 'boolean') return String(source)
  if (Array.isArray(source)) return source.map((item) => collectText(item)).filter(Boolean).join(' ')
  if (type === 'object') {
    return Object.keys(source)
      .map((key) => collectText(source[key]))
      .filter(Boolean)
      .join(' ')
  }
  return ''
}

function toDisplayText(source) {
  return collectText(source).trim()
}

function dedupeStrings(list) {
  const next = []
  ;(list || []).forEach((item) => {
    const text = toDisplayText(item)
    if (!text || next.includes(text)) return
    next.push(text)
  })
  return next
}

function normalizeVisit(visit, index) {
  const source = visit || {}
  const created = source.createTime || source.created_at || source.createdAt || source.updateTime
  return {
    ...source,
    id: source._id || source.id || source.visitId || `visit_${index || 0}`,
    created_at: source.created_at || formatDate(created),
    _timestamp: toTimestamp(created)
  }
}

function getVisitTodoList(visit) {
  if (!visit || typeof visit !== 'object') return []
  const postVisit = visit.post_visit || {}
  const todoList = postVisit.todo_list || postVisit.todoList || visit.todo_list || visit.todoList || []
  return Array.isArray(todoList) ? dedupeStrings(todoList) : []
}

function collectRecordText(visit) {
  return collectText({
    pre_visit: visit && visit.pre_visit,
    in_visit: visit && visit.in_visit,
    post_visit: visit && visit.post_visit,
    summary: visit && visit.summary,
    todo_list: visit && (visit.todo_list || (visit.post_visit && visit.post_visit.todo_list)),
    patient_profile: visit && visit.patient_profile
  })
}

function getMatchedOrgans(visit) {
  const text = collectRecordText(visit).toLowerCase()
  return ORGAN_CONFIG.filter((organ) => organ.keywords.some((keyword) => text.indexOf(keyword.toLowerCase()) !== -1))
}

function getOrganById(organId) {
  return ORGAN_CONFIG.find((item) => item.id === organId) || null
}

function extractVisitDoctorAdvice(visit) {
  const normalized = normalizeVisit(visit)
  const summary = (normalized.post_visit && normalized.post_visit.summary) || normalized.summary || {}
  const advice = []

  if (Array.isArray(summary.doctor_notes)) {
    advice.push(...summary.doctor_notes)
  } else if (summary.doctor_notes) {
    advice.push(summary.doctor_notes)
  }
  if (summary.follow_up) {
    advice.push(summary.follow_up)
  }
  advice.push(...getVisitTodoList(normalized))

  return dedupeStrings(advice)
}

function extractVisitSummary(visit) {
  const normalized = normalizeVisit(visit)
  const preVisit = normalized.pre_visit || {}
  const postVisit = normalized.post_visit || {}
  const summary = postVisit.summary || normalized.summary || {}
  const patientProfile = normalized.patient_profile || {}
  const symptoms = Array.isArray(preVisit.symptoms) ? dedupeStrings(preVisit.symptoms) : []
  const medicalHistory = Array.isArray(preVisit.medical_history) ? dedupeStrings(preVisit.medical_history) : []
  const currentMedications = Array.isArray(preVisit.medications) ? dedupeStrings(preVisit.medications) : []
  const questions = Array.isArray(preVisit.questions) ? dedupeStrings(preVisit.questions) : []
  const tests = Array.isArray(summary.tests) ? dedupeStrings(summary.tests) : []
  const medications = Array.isArray(summary.medications) ? dedupeStrings(summary.medications) : []
  const warnings = Array.isArray(summary.warnings) ? dedupeStrings(summary.warnings) : []
  const inVisitRecords = (Array.isArray(normalized.in_visit) ? normalized.in_visit : [])
    .map((item) => toDisplayText(item && (item.content || item.transcript || item.note || item)))
    .filter(Boolean)
  const relatedOrgans = getMatchedOrgans(normalized)

  return {
    id: normalized.id,
    created_at: normalized.created_at,
    timestamp: normalized._timestamp || 0,
    status: toDisplayText(normalized.status) || DEFAULT_STATUS,
    patientName: toDisplayText(patientProfile.name) || DEFAULT_SELF,
    relation: toDisplayText(patientProfile.relation) || DEFAULT_SELF,
    chiefComplaint: toDisplayText(preVisit.chief_complaint) || DEFAULT_COMPLAINT,
    duration: toDisplayText(preVisit.duration),
    symptoms,
    symptomsText: symptoms.join(SEP),
    medicalHistory,
    medicalHistoryText: medicalHistory.join(SEP),
    currentMedications,
    currentMedicationsText: currentMedications.join(SEP),
    questions,
    questionsText: questions.join(SEP),
    mainIssue: toDisplayText(summary.main_issue),
    followUp: toDisplayText(summary.follow_up),
    doctorAdvice: extractVisitDoctorAdvice(normalized),
    todoList: getVisitTodoList(normalized),
    inVisitRecords,
    previewRecords: inVisitRecords.slice(0, 2),
    tests,
    testsText: tests.join(SEP),
    medications,
    medicationsText: medications.join(SEP),
    warnings,
    warningsText: warnings.join(SEP),
    relatedOrgans,
    relatedOrgansText: relatedOrgans.map((item) => item.name).join(SEP),
    raw: normalized
  }
}

function matchVisitToOrgan(visit, organId) {
  const organ = typeof organId === 'string' ? getOrganById(organId) : organId
  if (!organ) return false
  const text = collectRecordText(visit).toLowerCase()
  return organ.keywords.some((keyword) => text.indexOf(keyword.toLowerCase()) !== -1)
}

function buildOrganTimeline(visits, organId) {
  return (visits || [])
    .map((visit, index) => normalizeVisit(visit, index))
    .filter((visit) => matchVisitToOrgan(visit, organId))
    .sort((a, b) => (b._timestamp || 0) - (a._timestamp || 0))
    .map((visit) => {
      const summary = extractVisitSummary(visit)
      return {
        id: summary.id,
        created_at: summary.created_at,
        status: summary.status,
        complaint: summary.chiefComplaint,
        duration: summary.duration,
        symptomsText: summary.symptomsText,
        mainIssue: summary.mainIssue,
        doctorAdvice: summary.doctorAdvice.slice(0, 3),
        doctorAdviceText: summary.doctorAdvice[0] || '',
        recordPreview: summary.previewRecords,
        relatedOrgansText: summary.relatedOrgansText
      }
    })
}

module.exports = {
  ORGAN_CONFIG,
  buildOrganTimeline,
  collectRecordText,
  extractVisitDoctorAdvice,
  extractVisitSummary,
  formatDate,
  getMatchedOrgans,
  getOrganById,
  matchVisitToOrgan,
  normalizeVisit,
  toTimestamp,
  toDisplayText
}
