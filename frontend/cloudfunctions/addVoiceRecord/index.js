// 云函数入口文件
const cloud = require('wx-server-sdk')
const https = require('https')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()

// 阿里云百炼配置（从环境变量获取）
const DASHSCOPE_API_KEY = process.env.DASHSCOPE_API_KEY || ''

// 云函数入口函数
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  
  try {
    const { fileID, visitId, timestamp } = event
    
    if (!fileID || !visitId) {
      return {
        success: false,
        message: '缺少必要参数'
      }
    }
    
    console.log('开始处理音频:', fileID)
    
    // 获取音频文件的临时URL
    const fileResult = await cloud.getTempFileURL({
      fileList: [fileID]
    })
    
    const fileUrl = fileResult.fileList[0].tempFileURL
    console.log('音频临时URL获取成功')
    
    // 调用阿里云ASR进行语音识别
    console.log('开始调用阿里云ASR...')
    const transcript = await transcribeAudioFromUrl(fileUrl)
    console.log('ASR识别完成')
    
    // 保存记录到数据库
    const result = await db.collection('records').add({
      data: {
        type: 'audio',
        fileID: fileID,
        transcript: transcript,
        visitId: visitId,
        timestamp: timestamp || new Date(),
        userId: wxContext.OPENID,
        createTime: new Date()
      }
    })
    
    return {
      success: true,
      recordId: result._id,
      transcript: transcript,
      message: '语音记录保存成功'
    }
  } catch (error) {
    console.error('保存语音记录失败:', error)
    return {
      success: false,
      message: '保存失败: ' + error.message,
      error: JSON.stringify(error)
    }
  }
}

// 语音转文字函数
function transcribeAudioFromUrl(fileUrl) {
  return new Promise((resolve, reject) => {
    // 先下载音频文件
    https.get(fileUrl, (response) => {
      const chunks = []
      response.on('data', (chunk) => chunks.push(chunk))
      response.on('end', () => {
        const audioBuffer = Buffer.concat(chunks)
        const audioBase64 = audioBuffer.toString('base64')
        
        console.log('音频大小:', audioBuffer.length, 'bytes')
        
        // 构建请求体
        const payload = JSON.stringify({
          model: 'qwen3-asr-flash',
          messages: [
            {
              role: 'user',
              content: [
                {
                  type: 'input_audio',
                  input_audio: {
                    data: `data:audio/mpeg;base64,${audioBase64}`
                  }
                }
              ]
            }
          ]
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
        
        console.log('发送ASR请求...')
        
        const req = https.request(options, (res) => {
          let data = ''
          res.on('data', (chunk) => data += chunk)
          res.on('end', () => {
            console.log('ASR响应状态码:', res.statusCode)
            
            try {
              const result = JSON.parse(data)
              
              // 检查是否有错误
              if (result.error) {
                reject(new Error('ASR错误: ' + JSON.stringify(result.error)))
                return
              }
              
              // 检查响应格式
              if (!result.choices || !result.choices[0] || !result.choices[0].message) {
                console.error('ASR响应格式异常:', JSON.stringify(result))
                // 降级处理：返回提示信息
                resolve('语音识别暂时不可用，请稍后重试')
                return
              }
              
              const transcript = result.choices[0].message.content
              resolve(transcript)
            } catch (e) {
              console.error('ASR解析异常:', e.message)
              // 降级处理：返回提示信息
              resolve('语音识别暂时不可用，请稍后重试')
            }
          })
        })
        
        req.on('error', (e) => {
          console.error('ASR请求失败:', e.message)
          reject(new Error('ASR请求失败: ' + e.message))
        })
        
        req.write(payload)
        req.end()
      })
    }).on('error', (e) => {
      console.error('下载音频失败:', e.message)
      reject(new Error('下载音频失败: ' + e.message))
    })
  })
}
