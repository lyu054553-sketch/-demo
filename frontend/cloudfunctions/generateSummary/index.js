// 云函数入口文件
const cloud = require('wx-server-sdk')
const https = require('https')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()

// 阿里云百炼配置
const DASHSCOPE_API_KEY = process.env.DASHSCOPE_API_KEY || ''
const LLM_API_URL = process.env.LLM_API_URL || 'https://dashscope.aliyuncs.com/compatible-mode/v1'

const SUMMARY_PROMPT = `你是一个专业的医疗助手。请根据以下就诊记录内容，生成结构化的就诊摘要。

**重要规则**：
1. 只基于就诊记录中明确提到的内容生成摘要
2. 不要添加就诊记录中未提及的信息（如未提到的检查项目、药物、建议等）
3. 如果某项内容在就诊记录中没有提及，该字段返回空数组或空字符串
4. 不要猜测、不要推断、不要编造

就诊记录内容：
{notes}

请以JSON格式返回，包含以下字段：
- main_issue: 患者主要问题/主诉（一句话概括，必须基于记录内容）
- doctor_notes: 医生建议列表（数组，仅包含记录中提到的建议）
- tests: 检查项目列表（数组，仅包含记录中提到的检查）
- medications: 用药信息列表（数组，仅包含记录中提到的药物）
- follow_up: 复诊安排（一句话，仅当记录中明确提到复诊时间时填写）
- warnings: 注意事项列表（数组，仅包含记录中提到的注意事项）

只返回JSON，不要其他内容。如果某项内容记录中未提及，请填对应的空值。
`

// 云函数入口函数
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  
  try {
    const { visitId, notes } = event
    
    if (!visitId || !notes || notes.length === 0) {
      return {
        success: false,
        message: '缺少必要参数'
      }
    }
    
    // 调用AI生成摘要
    const summary = await generateSummary(notes)
    
    // 根据医生建议生成后续待办
    const todoList = generateTodoList(summary)
    
    return {
      success: true,
      summary: summary,
      todoList: todoList,
      message: '摘要生成成功'
    }
  } catch (error) {
    console.error('生成摘要失败:', error)
    return {
      success: false,
      message: '生成失败: ' + error.message
    }
  }
}

// 生成摘要
function generateSummary(notes) {
  return new Promise((resolve, reject) => {
    const notesText = notes.join('\n')
    const prompt = SUMMARY_PROMPT.replace('{notes}', notesText)
    
    const payload = JSON.stringify({
      model: 'qwen-plus',
      messages: [
        {
          role: 'system',
          content: '你是一个专业的医疗助手，擅长根据就诊记录生成结构化的摘要。'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      temperature: 0.3,
      max_tokens: 1000
    })
    
    const options = {
      hostname: 'dashscope.aliyuncs.com',
      path: '/compatible-mode/v1/chat/completions',
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${DASHSCOPE_API_KEY}`,
        'Content-Type': 'application/json'
      }
    }
    
    const req = https.request(options, (res) => {
      let data = ''
      res.on('data', (chunk) => data += chunk)
      res.on('end', () => {
        try {
          const result = JSON.parse(data)
          let responseText = result.choices[0].message.content.trim()
          
          // 处理可能的markdown代码块
          if (responseText.includes('```json')) {
            responseText = responseText.split('```json')[1].split('```')[0].trim()
          } else if (responseText.includes('```')) {
            responseText = responseText.split('```')[1].split('```')[0].trim()
          }
          
          const summary = JSON.parse(responseText)
          resolve(summary)
        } catch (e) {
          console.error('AI响应解析失败:', e)
          // 降级到关键词匹配方案
          resolve(fallbackSummary(notes))
        }
      })
    })
    
    req.on('error', (e) => {
      console.error('AI请求失败:', e)
      // 降级到关键词匹配方案
      resolve(fallbackSummary(notes))
    })
    
    req.write(payload)
    req.end()
  })
}

// 降级方案：关键词匹配（仅提取主诉，不生成医疗建议）
function fallbackSummary(notes) {
  const allText = notes.join(' ').toLowerCase()

  let main_issue = '就诊记录'
  if (allText.includes('头痛') || allText.includes('头疼') || allText.includes('头晕')) {
    main_issue = '患者主诉头痛'
  } else if (allText.includes('发热') || allText.includes('发烧') || allText.includes('高热')) {
    main_issue = '患者主诉发热'
  } else if (allText.includes('咳嗽') || allText.includes('咳痰')) {
    main_issue = '患者主诉咳嗽'
  } else if (allText.includes('肚子痛') || allText.includes('腹痛') || allText.includes('胃痛')) {
    main_issue = '患者主诉腹痛'
  } else if (allText.includes('胸闷') || allText.includes('胸痛') || allText.includes('心脏')) {
    main_issue = '患者主诉胸痛'
  } else if (notes.length > 0) {
    main_issue = notes[0].length > 20 ? notes[0].substr(0, 20) + '...' : notes[0]
  }

  return {
    main_issue: main_issue,
    doctor_notes: ['请遵医嘱', '注意休息'],
    tests: [],
    medications: [],
    follow_up: '待确认',
    warnings: []
  }
}

// 生成待办列表
function generateTodoList(summary) {
  const todoList = []
  
  // 添加医生建议作为待办
  if (summary.doctor_notes && summary.doctor_notes.length > 0) {
    todoList.push(...summary.doctor_notes)
  }
  
  // 如果有复诊安排，添加为待办
  if (summary.follow_up) {
    todoList.push('复诊安排：' + summary.follow_up)
  }
  
  // 如果有用药信息，添加按时服药提醒
  if (summary.medications && summary.medications.length > 0) {
    todoList.push('按时服药')
  }
  
  // 如果有注意事项，添加为待办
  if (summary.warnings && summary.warnings.length > 0) {
    todoList.push(...summary.warnings.map(w => '注意：' + w))
  }
  
  // 如果没有任何待办，给出默认提示
  if (todoList.length === 0) {
    todoList.push('请遵医嘱')
  }
  
  return todoList
}
