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
    const { content, visitId, timestamp } = event
    
    if (!content || !visitId) {
      return {
        success: false,
        message: '缺少必要参数'
      }
    }
    
    const result = await db.collection('records').add({
      data: {
        type: 'text',
        content: content,
        visitId: visitId,
        timestamp: timestamp || new Date(),
        userId: wxContext.OPENID,
        createTime: new Date()
      }
    })
    
    return {
      success: true,
      recordId: result._id,
      message: '文字记录保存成功'
    }
  } catch (error) {
    console.error('保存文字记录失败:', error)
    return {
      success: false,
      message: '保存失败: ' + error.message
    }
  }
}
