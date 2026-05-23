const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()

exports.main = async (event) => {
  try {
    const record = {
      from_user_id: event.from_user_id || '',
      to_user_id: event.to_user_id || '',
      from_member_name: event.from_member_name || '家人',
      relation: event.relation || '家人',
      type: event.type || 'text',
      content: event.content || '',
      is_read: false,
      created_at: new Date()
    }

    const result = await db.collection('warm_messages').add({ data: record })
    return {
      success: true,
      messageId: result._id
    }
  } catch (error) {
    return {
      success: false,
      message: error.message
    }
  }
}
