// audio-processor.js
// 音频处理模块 - 静音检测与分段

/**
 * 音频处理器
 * 负责静音检测、音频分段等功能
 */
class AudioProcessor {
  constructor() {
    // 静音检测参数
    this.silenceThreshold = 0.05 // 静音阈值（0-1）
    this.minSilenceDuration = 1500 // 最小静音时长（毫秒）
    this.minSegmentDuration = 3000 // 最小分段时长（毫秒）
    this.maxSegmentDuration = 30000 // 最大分段时长（毫秒）
  }

  /**
   * 分析音频并创建分段方案
   * @param {string} filePath - 音频文件路径
   * @param {object} options - 检测选项
   * @returns {Promise<object>} 分析结果
   */
  async analyzeAudio(filePath, options = {}) {
    try {
      // 获取音频信息
      const audioInfo = await this.getAudioInfo(filePath)

      // 创建分段方案
      const segments = await this.createSmartSegments(audioInfo, options)

      return {
        duration: audioInfo.duration,
        fileSize: audioInfo.fileSize || 0,
        segments: segments
      }

    } catch (error) {
      console.error('音频分析失败:', error)
      throw error
    }
  }

  /**
   * 获取音频信息
   */
  async getAudioInfo(filePath) {
    return new Promise((resolve, reject) => {
      const audioContext = wx.createInnerAudioContext()

      audioContext.onCanplay(() => {
        resolve({
          duration: audioContext.duration * 1000, // 转换为毫秒
          filePath: filePath
        })
        audioContext.destroy()
      })

      audioContext.onError((error) => {
        // 即使出错也返回基本信息
        resolve({
          duration: 0,
          filePath: filePath
        })
        audioContext.destroy()
      })

      audioContext.src = filePath
    })
  }

  /**
   * 创建智能分段方案
   * 基于时长的分段策略（微信小程序无法直接访问音频原始数据）
   */
  async createSmartSegments(audioInfo, options = {}) {
    const duration = audioInfo.duration || 60000 // 默认60秒
    const segments = []

    // 如果音频时长小于最大分段时长，不分割
    if (duration <= this.maxSegmentDuration) {
      return [{
        index: 0,
        startTime: 0,
        endTime: duration,
        duration: duration,
        filePath: audioInfo.filePath
      }]
    }

    // 基于时长的分段策略
    const segmentCount = Math.ceil(duration / this.maxSegmentDuration)
    const segmentDuration = duration / segmentCount

    for (let i = 0; i < segmentCount; i++) {
      const startTime = i * segmentDuration
      const endTime = Math.min((i + 1) * segmentDuration, duration)

      segments.push({
        index: i,
        startTime: startTime,
        endTime: endTime,
        duration: endTime - startTime,
        filePath: audioInfo.filePath
      })
    }

    return segments
  }

  /**
   * 从录音帧数据检测静音
   * 这个方法需要在录音过程中实时调用
   * @param {ArrayBuffer} frameBuffer - 音频帧数据
   * @param {number} threshold - 静音阈值
   * @returns {boolean} 是否为静音
   */
  detectSilenceFromFrame(frameBuffer, threshold) {
    const thresholdValue = threshold !== undefined ? threshold : this.silenceThreshold

    // 将 ArrayBuffer 转换为 Uint8Array
    const frameData = new Uint8Array(frameBuffer)

    if (frameData.length === 0) return true

    // 计算当前帧的音量（RMS）
    let sum = 0
    for (let i = 0; i < frameData.length; i++) {
      // 将 0-255 转换为 -128 到 127
      const sample = frameData[i] - 128
      sum += sample * sample
    }
    const rms = Math.sqrt(sum / frameData.length)

    // 归一化到 0-1
    const normalizedRms = rms / 128

    // 与阈值比较
    return normalizedRms < thresholdValue
  }

  /**
   * 计算帧的音量级别
   * @param {ArrayBuffer} frameBuffer - 音频帧数据
   * @returns {number} 音量级别 (0-1)
   */
  getFrameVolume(frameBuffer) {
    const frameData = new Uint8Array(frameBuffer)

    if (frameData.length === 0) return 0

    let sum = 0
    for (let i = 0; i < frameData.length; i++) {
      const sample = frameData[i] - 128
      sum += sample * sample
    }
    const rms = Math.sqrt(sum / frameData.length)
    return rms / 128
  }

  /**
   * 更新静音检测参数
   */
  updateSilenceParams(params) {
    if (params.threshold !== undefined) this.silenceThreshold = params.threshold
    if (params.minSilenceDuration !== undefined) this.minSilenceDuration = params.minSilenceDuration
    if (params.minSegmentDuration !== undefined) this.minSegmentDuration = params.minSegmentDuration
    if (params.maxSegmentDuration !== undefined) this.maxSegmentDuration = params.maxSegmentDuration
  }
}

// 导出单例
const audioProcessor = new AudioProcessor()
module.exports = audioProcessor
