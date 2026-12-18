// Persist the stable id in tabBar.theme. Labels and color values may evolve independently.
export const mistPine = Object.freeze({
  id: 'mistPine',
  label: '雾青',
  primary: '#286650',
  // Paper, porcelain, sage, then ink. Use semantic roles, never per-page overrides.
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
    error: '#983e35',
  }),
});
