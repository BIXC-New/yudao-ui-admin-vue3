export type DraftNode =
  | { kind: 'text'; text: string }
  | { kind: 'break' }
  | { kind: 'block'; children: DraftNode[] }
  | { kind: 'mention'; text: string; id: string }

const MAX_DEPTH = 32
const MAX_NODES = 4096

const isMentionId = (id: unknown, atAllId: string): id is string =>
  typeof id === 'string' && (id === atAllId || /^[1-9]\d{0,18}$/.test(id))

/** 仅保存输入框需要的文本、换行、普通块与 @ 节点，不持久化 HTML。 */
export function captureDraftNodes(root: HTMLElement, atAllId: string): DraftNode[] | undefined {
  let remaining = MAX_NODES
  let tooLarge = false
  function walk(node: Node, depth: number): DraftNode[] {
    if (depth > MAX_DEPTH || remaining-- <= 0) {
      tooLarge = true
      return []
    }
    if (node.nodeType === node.TEXT_NODE) {
      return [{ kind: 'text', text: node.textContent || '' }]
    }
    if (node.nodeType !== node.ELEMENT_NODE) {
      return []
    }
    const element = node as HTMLElement
    if (element.tagName === 'BR') {
      return [{ kind: 'break' }]
    }
    if (element.tagName === 'SPAN' && element.classList.contains('mention-token')) {
      const id = element.dataset.id
      if (isMentionId(id, atAllId)) {
        return [{ kind: 'mention', text: element.textContent || '', id }]
      }
    }
    const children = Array.from(element.childNodes).flatMap((child) => walk(child, depth + 1))
    return element.tagName === 'DIV' ? [{ kind: 'block', children }] : children
  }
  const result = Array.from(root.childNodes).flatMap((node) => walk(node, 0))
  return tooLarge ? undefined : result
}

/** 将新草稿恢复为真实文本节点。老版本草稿只取同期保存的纯文本，不解析原 HTML。 */
export function restoreDraftNodes(
  root: HTMLElement,
  nodes: unknown,
  plain: unknown,
  atAllId: string
) {
  const doc = root.ownerDocument
  const result = doc.createDocumentFragment()
  let remaining = MAX_NODES
  function append(parent: Node, list: unknown, depth: number): boolean {
    if (!Array.isArray(list) || depth > MAX_DEPTH || list.length > remaining) {
      return false
    }
    for (const part of list) {
      if (remaining-- <= 0 || !part || typeof part !== 'object') {
        return false
      }
      if (part.kind === 'text' && typeof part.text === 'string') {
        parent.appendChild(doc.createTextNode(part.text))
      } else if (part.kind === 'break') {
        parent.appendChild(doc.createElement('br'))
      } else if (part.kind === 'block') {
        const block = doc.createElement('div')
        if (!append(block, part.children, depth + 1)) {
          return false
        }
        parent.appendChild(block)
      } else if (
        part.kind === 'mention' &&
        typeof part.text === 'string' &&
        isMentionId(part.id, atAllId)
      ) {
        const span = doc.createElement('span')
        span.className = 'mention-token'
        span.contentEditable = 'false'
        span.dataset.id = part.id
        span.textContent = part.text
        parent.appendChild(span)
      } else {
        return false
      }
    }
    return true
  }
  if (append(result, nodes, 0)) {
    root.replaceChildren(result)
  } else {
    root.textContent = typeof plain === 'string' ? plain : ''
  }
}
