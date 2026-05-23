const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()

exports.main = async () => {
  const wxContext = cloud.getWXContext()

  try {
    const result = await db.collection('warm_messages')
      .where({ to_user_id: wxContext.OPENID })
      .orderBy('created_at', 'desc')
      .limit(100)
      .get()

    return {
      success: true,
      messages: result.data || []
    }
  } catch (error) {
    return {
      success: false,
      messages: [],
      message: error.message
    }
  }
}
