function toTimestamp(source) {
  if (!source) return 0
  if (typeof source === 'number') return source
  if (source instanceof Date) return source.getTime()
  if (typeof source === 'string') {
    const parsed = Date.parse(source)
    return Number.isNaN(parsed) ? 0 : parsed
  }
  if (typeof source === 'object') {
    if (typeof source.seconds === 'number') return source.seconds * 1000
    if (typeof source._seconds === 'number') return source._seconds * 1000
    if (typeof source.$date === 'number') return source.$date
  }
  return 0
}

module.exports = { toTimestamp }
