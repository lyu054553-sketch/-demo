// retry-manager.js
// 后台重试管理模块

const audioCacheManager = require('./audio-cache.js')
const uploadQueueManager = require('./upload-queue.js')

/**
 * 后台重试管理器
 * 定期检查并重试失败的上传任务
 */
class RetryManager {
  constructor() {
    this.checkInterval = null
    this.checkIntervalMs = 60000 // 每分钟检查一次
    this.isRunning = false
    this.networkListener = null
  }

  /**
   * 启动后台重试服务
   */
  start() {
    if (this.isRunning) {
      return
    }

    this.isRunning = true
    console.log('后台重试服务已启动')

    // 首次立即执行
    this.checkAndRetry()

    // 定期执行
    this.checkInterval = setInterval(() => {
      this.checkAndRetry()
    }, this.checkIntervalMs)

    // 监听网络状态变化
    this.networkListener = (res) => {
      if (res.isConnected) {
        console.log('网络已恢复，检查待上传任务')
        this.checkAndRetry()
      }
    }
    wx.onNetworkStatusChange(this.networkListener)
  }

  /**
   * 停止后台重试服务
   */
  stop() {
    if (this.checkInterval) {
      clearInterval(this.checkInterval)
      this.checkInterval = null
    }

    // 移除网络监听器
    if (this.networkListener) {
      wx.offNetworkStatusChange(this.networkListener)
      this.networkListener = null
    }

    this.isRunning = false
    console.log('后台重试服务已停止')
  }

  /**
   * 检查并重试失败的任务
   */
  async checkAndRetry() {
    try {
      // 检查网络状态
      const networkStatus = await this.getNetworkStatus()
      if (!networkStatus.isConnected) {
        console.log('无网络连接，跳过重试检查')
        return
      }

      // 获取缓存统计
      const stats = await audioCacheManager.getCacheStats()
      console.log('缓存统计:', stats)

      // 如果有待处理或失败的任务，恢复上传
      if (stats.pendingCount > 0 || stats.failedCount > 0) {
        console.log(`发现 ${stats.pendingCount + stats.failedCount} 个待重试任务`)
        await uploadQueueManager.resumePendingUploads()
      }

      // 清理过期缓存
      await audioCacheManager.cleanExpiredCache()

    } catch (error) {
      console.error('重试检查失败:', error)
    }
  }

  /**
   * 获取网络状态
   */
  getNetworkStatus() {
    return new Promise((resolve) => {
      wx.getNetworkType({
        success: (res) => {
          resolve({
            isConnected: res.networkType !== 'none',
            networkType: res.networkType
          })
        },
        fail: () => {
          resolve({ isConnected: false, networkType: 'none' })
        }
      })
    })
  }

  /**
   * 手动触发重试所有失败任务
   */
  async retryAllFailed() {
    await this.checkAndRetry()
  }
}

// 导出单例
const retryManager = new RetryManager()
module.exports = retryManager
