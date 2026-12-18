// 与服务端 DiyTranslations 一致：中文结构为准，组件按 ID、菜单按完整 URL（含查询串）及出现顺序关联。
const labels = new Map(
  Object.entries({
    title: '标题',
    subtitle: '副标题',
    name: '名称',
    description: '描述',
    text: '文字',
    placeholder: '提示语'
  })
)
export type DiyTextRow = {
  label: string
  source: string
  value: string
  target: Record<string, unknown>
  key: string
}
type Fields = Record<string, unknown>
const object = (value: unknown): value is Fields =>
  !!value && typeof value === 'object' && !Array.isArray(value)

function identity(value: unknown) {
  if (!object(value)) {
    return ''
  }
  return value.url ? 'url:' + value.url : value.id != null ? 'id:' + value.id : ''
}

export function diyTexts(source: string, translated?: string) {
  const rows: DiyTextRow[] = []
  const document = JSON.parse(source || '{}')
  const visit = (base: unknown, foreign: unknown, path: string) => {
    if (Array.isArray(base)) {
      const pool = Array.isArray(foreign) ? [...foreign] : []
      base.forEach((entry, i) => {
        const identityKey = identity(entry)
        const match = pool.findIndex((candidate) => identity(candidate) === identityKey)
        const previous = match < 0 ? undefined : pool.splice(match, 1)[0]
        const group = object(entry) && typeof entry.id === 'string' ? entry.id : path
        visit(entry, previous, group + ' ' + (i + 1))
      })
    } else if (object(base)) {
      for (const [key, original] of Object.entries(base)) {
        const value = object(foreign) ? foreign[key] : undefined
        if (typeof original === 'string' && labels.has(key)) {
          if (original.trim() || (typeof value === 'string' && value.trim())) {
            rows.push({
              label: path + ' · ' + labels.get(key),
              source: original,
              value: typeof value === 'string' && value !== original ? value : '',
              target: base,
              key
            })
          }
        } else if (key !== 'style' && key !== '_local' && key !== 'theme') {
          visit(
            original,
            value,
            key === 'tabBar' ? '底部导航' : key === 'navigationBar' ? '顶部导航' : path
          )
        }
      }
    }
  }
  visit(document, JSON.parse(translated || '{}'), '页面')
  return { document, rows }
}

export function renderDiyTexts(draft: ReturnType<typeof diyTexts>, preview: boolean) {
  for (const row of draft.rows) {
    row.target[row.key] = row.value.trim() || (preview ? row.source : '')
  }
  return JSON.stringify(draft.document)
}
