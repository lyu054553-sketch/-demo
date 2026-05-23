function getNavMetrics() {
  const systemInfo = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
  const menuButton = wx.getMenuButtonBoundingClientRect
    ? wx.getMenuButtonBoundingClientRect()
    : null

  const statusBarHeight = systemInfo.statusBarHeight || 20
  const navHeight = menuButton
    ? menuButton.height + (menuButton.top - statusBarHeight) * 2
    : 44
  const capsuleWidth = menuButton
    ? Math.max(96, Math.round(systemInfo.windowWidth - menuButton.left + 16))
    : 104

  return {
    statusBarHeight,
    navHeight,
    capsuleWidth,
    totalNavHeight: statusBarHeight + navHeight,
    windowWidth: systemInfo.windowWidth,
    windowHeight: systemInfo.windowHeight
  }
}

module.exports = {
  getNavMetrics
}
