// tabBar.theme 保存稳定标识，不随显示名称或色值的调整而变。
export const mistPine = Object.freeze({
  id: 'mistPine',
  label: '雾青',
  primary: '#286650',
  // 纸色、瓷色、鼠尾草绿和墨色按语义角色使用，不在页面中单独覆盖。
  colors: Object.freeze({
    canvas: '#f6f4ec',
    surface: '#fffdf7',
    inset: '#eaece3',
    raisedEdge: '#dfe4d8',
    strongEdge: '#d1d9cd',
    ink: '#233831',
    secondary: '#40564a',
    muted: '#51645a',
    quiet: '#5a695e',
    controlBorder: '#7a897c',
    divider: '#d5dccf',
    error: '#983e35'
  })
})
