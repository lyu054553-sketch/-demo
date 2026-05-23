// 云函数入口文件
const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()

// 云函数入口函数
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  
  try {
    const { patient_id, patient_profile, pre_visit, in_visit, post_visit } = event
    
    if (!pre_visit) {
      return {
        success: false,
        message: '缺少就诊前准备数据'
      }
    }
    
    // 生成就诊ID
    const visitId = 'visit_' + Date.now()
    
    // 保存就诊记录到数据库
    const result = await db.collection('visits').add({
      data: {
        visitId: visitId,
        userId: wxContext.OPENID,
        patient_id: patient_id || 'patient_self',
        patient_profile: patient_profile || null,
        pre_visit: pre_visit,
        in_visit: in_visit || [],
        post_visit: post_visit || null,
        createTime: new Date(),
        updateTime: new Date()
      }
    })
    
    return {
      success: true,
      visitId: visitId,
      recordId: result._id,
      message: '就诊记录保存成功'
    }
  } catch (error) {
    console.error('保存就诊记录失败:', error)
    return {
      success: false,
      message: '保存失败: ' + error.message
    }
  }
}
