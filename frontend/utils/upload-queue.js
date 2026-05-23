// upload-queue.js
// 上传队列管理模块

const audioCacheManager = require('./audio-cache.js')

/**
 * 上传队列管理器
 * 负责管理音频上传任务队列和重试逻辑
 */
class UploadQueueManager {
  constructor() {
    this.queue = []
    this.isProcessing = false
    this.maxConcurrentUploads = 2
    this.maxRetryCount = 5
    this.retryDelays = [1000, 3000, 5000, 10000, 30000] // 重试延迟（毫秒）
    this.currentUploads = 0
    this.uploadCallbacks = {} // 上传结果回调
  }

  /**
   * 添加上传任务到队列
   * @param {object} cacheRecord - 缓存记录
   * @param {number} segmentIndex - 分段索引
   * @returns {object} 任务对象
   */
  async addUploadTask(cacheRecord, segmentIndex) {
    const segIndex = segmentIndex !== undefined ? segmentIndex : null
    const task = {
      cacheId: cacheRecord.cacheId,
      filePath: cacheRecord.filePath,
      segmentIndex: segIndex,
      metadata: cacheRecord.metadata || {},
      priority: cacheRecord.retryCount || 0,
      addedAt: Date.now()
    }

    this.queue.push(task)
    this.sortQueue()

    // 开始处理队列
    if (!this.isProcessing) {
      this.processQueue()
    }

    return task
  }

  /**
   * 按优先级排序队列
   */
  sortQueue() {
    this.queue.sort((a, b) => a.priority - b.priority)
  }

  /**
   * 处理上传队列
   */
  async processQueue() {
    if (this.isProcessing || this.queue.length === 0) {
      return
    }

    this.isProcessing = true

    while (this.queue.length > 0 && this.currentUploads < this.maxConcurrentUploads) {
      const task = this.queue.shift()
      this.currentUploads++

      // 异步执行上传
      this.executeUpload(task)
        .then(() => {
          this.currentUploads--
          this.processQueue()
        })
        .catch(error => {
          this.currentUploads--
          console.error('上传任务执行失败:', error)
          this.processQueue()
        })
    }

    this.isProcessing = false
  }

  /**
   * 执行上传任务
   */
  async executeUpload(task) {
    try {
      // 更新状态为上传中
      await audioCacheManager.updateCacheRecordStatus(task.cacheId, 'uploading')

      // 执行上传
      const result = await this.uploadSegment(task)

      // 上传成功，更新状态
      await audioCacheManager.updateCacheRecordStatus(
        task.cacheId,
        'success',
        { uploadResult: result }
      )

      console.log('上传成功:', task.cacheId)

      // 触发回调
      this.triggerCallback(task.cacheId, 'success', result)

      // 上传成功后延迟删除缓存（24小时）
      setTimeout(() => {
        audioCacheManager.deleteCache(task.cacheId)
      }, 24 * 60 * 60 * 1000)

      return result

    } catch (error) {
      console.error('上传失败:', error)

      // 获取当前缓存记录
      const pendingRecords = await audioCacheManager.getPendingCacheRecords()
      const record = pendingRecords.find(r => r.cacheId === task.cacheId)

      if (record && record.retryCount < this.maxRetryCount) {
        // 重新加入队列等待重试
        const delay = this.retryDelays[Math.min(record.retryCount, this.retryDelays.length - 1)]

        setTimeout(() => {
          this.addUploadTask(record, task.segmentIndex)
        }, delay)

        console.log(`将在 ${delay}ms 后重试上传:`, task.cacheId)

      } else {
        // 达到最大重试次数，标记为永久失败
        await audioCacheManager.updateCacheRecordStatus(
          task.cacheId,
          'failed',
          { error: error.message || '上传失败' }
        )

        // 触发回调
        this.triggerCallback(task.cacheId, 'failed', { error: error.message })

        // 通知用户
        wx.showToast({
          title: '音频上传失败，已保存到本地',
          icon: 'none',
          duration: 3000
        })
      }

      throw error
    }
  }

  /**
   * 上传音频片段
   */
  uploadSegment(task) {
    return new Promise((resolve, reject) => {
      const app = getApp()

      wx.uploadFile({
        url: app.globalData.apiBaseUrl + '/audio/upload-segment',
        filePath: task.filePath,
        name: 'file',
        formData: {
          cacheId: task.cacheId,
          segmentIndex: task.segmentIndex !== null ? task.segmentIndex : 0,
          visitId: task.metadata.visitId || '',
          duration: task.metadata.duration || 0
        },
        timeout: 60000,
        success: (res) => {
          if (res.statusCode === 200) {
            try {
              const data = JSON.parse(res.data)
              resolve(data)
            } catch (e) {
              reject(new Error('解析响应失败'))
            }
          } else {
            reject(new Error(`上传失败: ${res.statusCode}`))
          }
        },
        fail: (error) => {
          reject(error)
        }
      })
    })
  }

  /**
   * 恢复未完成的上传任务
   */
  async resumePendingUploads() {
    try {
      const pendingRecords = await audioCacheManager.getPendingCacheRecords()

      for (const record of pendingRecords) {
        if (record.status === 'pending' || record.status === 'failed') {
          await this.addUploadTask(record)
        }
      }

      console.log(`已恢复 ${pendingRecords.length} 个待上传任务`)

    } catch (error) {
      console.error('恢复上传任务失败:', error)
    }
  }

  /**
   * 注册上传结果回调
   * @param {string} cacheId - 缓存ID
   * @param {function} callback - 回调函数 (status, result)
   */
  onUploadComplete(cacheId, callback) {
    this.uploadCallbacks[cacheId] = callback
  }

  /**
   * 触发回调
   */
  triggerCallback(cacheId, status, result) {
    if (this.uploadCallbacks[cacheId]) {
      this.uploadCallbacks[cacheId](status, result)
      delete this.uploadCallbacks[cacheId]
    }
  }

  /**
   * 获取队列状态
   */
  getQueueStatus() {
    return {
      queueLength: this.queue.length,
      isProcessing: this.isProcessing,
      currentUploads: this.currentUploads
    }
  }
}

// 导出单例
const uploadQueueManager = new UploadQueueManager()
module.exports = uploadQueueManager
