// audio-cache.js
// 音频本地缓存管理模块

const CACHE_INDEX_KEY = 'audio_cache_index'

/**
 * 音频缓存管理器
 * 负责音频文件的本地存储、检索和清理
 */
class AudioCacheManager {
  constructor() {
    this.maxCacheSize = 200 * 1024 * 1024 // 200MB 最大缓存
    this.maxCacheAge = 7 * 24 * 60 * 60 * 1000 // 7天过期
  }

  /**
   * 保存音频到本地缓存
   * @param {string} tempFilePath - 临时文件路径
   * @param {object} metadata - 音频元数据
   * @returns {Promise<object>} 缓存信息
   */
  async saveAudio(tempFilePath, metadata = {}) {
    try {
      // 保存到本地持久化存储
      const savedFile = await new Promise((resolve, reject) => {
        wx.saveFile({
          tempFilePath: tempFilePath,
          success: resolve,
          fail: reject
        })
      })

      // 生成唯一缓存ID
      const cacheId = `audio_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

      // 获取文件信息
      const fileInfo = await new Promise((resolve, reject) => {
        wx.getFileInfo({
          filePath: savedFile.savedFilePath,
          success: resolve,
          fail: reject
        })
      })

      // 构建缓存记录
      const cacheRecord = {
        cacheId: cacheId,
        filePath: savedFile.savedFilePath,
        fileSize: fileInfo.size,
        duration: metadata.duration || 0,
        createdAt: Date.now(),
        visitId: metadata.visitId || '',
        status: 'pending', // pending, uploading, success, failed
        retryCount: 0,
        lastRetryAt: null,
        segments: metadata.segments || [],
        metadata: metadata
      }

      // 保存到缓存索引
      await this.updateCacheIndex(cacheRecord)

      console.log('音频缓存保存成功:', cacheId)
      return cacheRecord

    } catch (error) {
      console.error('保存音频缓存失败:', error)
      throw error
    }
  }

  /**
   * 更新缓存索引
   */
  async updateCacheIndex(cacheRecord) {
    try {
      let index = await this.getCacheIndex()
      index.records.push(cacheRecord)
      await this.setStorage(CACHE_INDEX_KEY, index)
    } catch (error) {
      console.error('更新缓存索引失败:', error)
      throw error
    }
  }

  /**
   * 获取缓存索引
   */
  async getCacheIndex() {
    try {
      const index = await this.getStorage(CACHE_INDEX_KEY)
      return index || { records: [], totalSize: 0 }
    } catch (error) {
      return { records: [], totalSize: 0 }
    }
  }

  /**
   * 获取待上传的缓存记录
   */
  async getPendingCacheRecords() {
    const index = await this.getCacheIndex()
    return index.records.filter(r => r.status === 'pending' || r.status === 'failed')
  }

  /**
   * 更新缓存记录状态
   */
  async updateCacheRecordStatus(cacheId, status, additionalData = {}) {
    try {
      let index = await this.getCacheIndex()
      const recordIndex = index.records.findIndex(r => r.cacheId === cacheId)

      if (recordIndex !== -1) {
        index.records[recordIndex] = {
          ...index.records[recordIndex],
          status: status,
          ...additionalData
        }

        if (status === 'failed') {
          index.records[recordIndex].retryCount += 1
          index.records[recordIndex].lastRetryAt = Date.now()
        }

        await this.setStorage(CACHE_INDEX_KEY, index)
      }
    } catch (error) {
      console.error('更新缓存记录状态失败:', error)
    }
  }

  /**
   * 删除缓存记录和文件
   */
  async deleteCache(cacheId) {
    try {
      let index = await this.getCacheIndex()
      const recordIndex = index.records.findIndex(r => r.cacheId === cacheId)

      if (recordIndex !== -1) {
        const record = index.records[recordIndex]

        // 删除文件
        try {
          await new Promise((resolve, reject) => {
            wx.removeSavedFile({
              filePath: record.filePath,
              success: resolve,
              fail: reject
            })
          })
        } catch (e) {
          console.warn('删除文件失败:', e)
        }

        // 从索引中移除
        index.records.splice(recordIndex, 1)
        await this.setStorage(CACHE_INDEX_KEY, index)

        console.log('缓存删除成功:', cacheId)
      }
    } catch (error) {
      console.error('删除缓存失败:', error)
    }
  }

  /**
   * 清理过期和失败的缓存
   */
  async cleanExpiredCache() {
    try {
      const index = await this.getCacheIndex()
      const now = Date.now()

      for (const record of index.records) {
        // 删除过期或成功上传超过24小时的记录
        if (now - record.createdAt > this.maxCacheAge ||
            (record.status === 'success' && now - record.createdAt > 24 * 60 * 60 * 1000)) {
          await this.deleteCache(record.cacheId)
        }
      }
    } catch (error) {
      console.error('清理过期缓存失败:', error)
    }
  }

  /**
   * 获取缓存统计信息
   */
  async getCacheStats() {
    const index = await this.getCacheIndex()
    let totalSize = 0
    let pendingCount = 0
    let failedCount = 0
    let successCount = 0

    for (const record of index.records) {
      totalSize += record.fileSize || 0
      if (record.status === 'pending') pendingCount++
      else if (record.status === 'failed') failedCount++
      else if (record.status === 'success') successCount++
    }

    return {
      totalSize,
      totalRecords: index.records.length,
      pendingCount,
      failedCount,
      successCount
    }
  }

  /**
   * 封装 wx.getStorage 为 Promise
   */
  getStorage(key) {
    return new Promise((resolve, reject) => {
      wx.getStorage({
        key: key,
        success: (res) => resolve(res.data),
        fail: reject
      })
    })
  }

  /**
   * 封装 wx.setStorage 为 Promise
   */
  setStorage(key, data) {
    return new Promise((resolve, reject) => {
      wx.setStorage({
        key: key,
        data: data,
        success: resolve,
        fail: reject
      })
    })
  }
}

// 导出单例
const audioCacheManager = new AudioCacheManager()
module.exports = audioCacheManager
