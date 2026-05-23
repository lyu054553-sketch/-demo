const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()

exports.main = async () => {
  const wxContext = cloud.getWXContext()

  try {
    const result = await db.collection('family_updates')
      .where({ owner_id: wxContext.OPENID })
      .orderBy('updated_at', 'desc')
      .limit(50)
      .get()

    return {
      success: true,
      updates: result.data || []
    }
  } catch (error) {
    return {
      success: false,
      updates: [],
      message: error.message
    }
  }
}
