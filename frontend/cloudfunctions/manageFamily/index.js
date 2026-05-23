const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()

async function readSettings(openid) {
  const result = await db.collection('family_settings').where({ owner_id: openid }).limit(1).get()
  if (result.data && result.data.length) return result.data[0]

  const defaults = {
    owner_id: openid,
    enabled: true,
    allowWarmMessages: true,
    created_at: new Date()
  }
  await db.collection('family_settings').add({ data: defaults })
  return defaults
}

exports.main = async (event) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  const action = event && event.action ? event.action : 'list'

  try {
    if (action === 'list') {
      const [relations, settings] = await Promise.all([
        db.collection('family_relations').where({ owner_id: openid, status: 'active' }).get(),
        readSettings(openid)
      ])
      return {
        success: true,
        relations: relations.data || [],
        settings
      }
    }

    if (action === 'add') {
      const record = {
        owner_id: openid,
        member_id: event.member_id || `family_member_${Date.now()}`,
        member_name: event.member_name || '家人',
        relation: event.relation || '家人',
        permission: event.permission || 'only_when_unwell',
        status: 'active',
        created_at: new Date()
      }
      const result = await db.collection('family_relations').add({ data: record })
      return { success: true, relationId: result._id }
    }

    if (action === 'update_permission') {
      await db.collection('family_relations')
        .where({ owner_id: openid, member_id: event.member_id })
        .update({
          data: {
            permission: event.permission || 'only_when_unwell',
            updated_at: new Date()
          }
        })
      return { success: true }
    }

    if (action === 'remove') {
      await db.collection('family_relations')
        .where({ owner_id: openid, member_id: event.member_id })
        .update({
          data: {
            status: 'removed',
            updated_at: new Date()
          }
        })
      return { success: true }
    }

    if (action === 'update_settings') {
      const settings = await readSettings(openid)
      await db.collection('family_settings').doc(settings._id).update({
        data: {
          enabled: event.enabled === undefined ? settings.enabled : !!event.enabled,
          allowWarmMessages: event.allowWarmMessages === undefined ? settings.allowWarmMessages : !!event.allowWarmMessages,
          updated_at: new Date()
        }
      })
      return { success: true }
    }

    return { success: false, message: '不支持的操作' }
  } catch (error) {
    return {
      success: false,
      message: error.message
    }
  }
}
