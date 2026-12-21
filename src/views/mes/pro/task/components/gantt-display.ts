import { escapeHtml } from '@/utils'

/** Gantt 以 HTML 解释数据的显示字段，进入控件前统一按普通文字转义。 */
export function toGanttDisplayText(value: unknown): string {
  if (typeof value !== 'string' && typeof value !== 'number') {
    return ''
  }
  return escapeHtml(String(value))
}

/** 颜色选择器提交十六进制色值，不把其他业务字符串放进控件的 CSS。 */
export function toGanttBarColor(value: unknown): string | undefined {
  if (
    typeof value === 'string' &&
    /^#(?:[\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})$/i.test(value)
  ) {
    return value
  }
  return undefined
}

/** 标签和悬浮提示共用模板；text/process 是进入 Gantt 前已经转义的字段。 */
export function renderGanttTaskLabel(task: {
  type?: string
  text?: string
  process?: string
  progress?: number
}): string {
  const percent = Number.isFinite(task.progress) ? Math.round((task.progress ?? 0) * 100) : 0
  const title = task.type === 'project' ? '<b>生产工单:</b> ' : '<b>生产任务:</b> '
  const process = task.type === 'project' ? '' : (task.process || '') + ' '
  return [title, process, task.text, ' <span>完成比例：', percent, '%</span>'].join('')
}
