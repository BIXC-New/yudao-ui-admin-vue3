// 商城与装修预览使用同一个公开主题标识，保存到 tabBar.theme。
export const porcelainWhite = Object.freeze({
  id: 'porcelainWhite',
  label: '白瓷',
  primary: '#77445e',
  // 纯白画布、近白瓷面、炭色文字和低饱和浆果色点缀。
  colors: Object.freeze({
    canvas: '#ffffff',
    surface: '#fcfafb',
    inset: '#f3eff2',
    raisedEdge: '#ece7eb',
    strongEdge: '#e3dce1',
    ink: '#262329',
    secondary: '#4c414b',
    muted: '#615661',
    quiet: '#685c65',
    controlBorder: '#8b7d86',
    divider: '#e7e0e4',
    error: '#9e3b46'
  })
})
