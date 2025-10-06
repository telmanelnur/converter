type PMText = { type: 'text'; text: string; marks?: any[] }
type PMMark = { type: string; attrs?: Record<string, any> }
type PMInline = PMText | { type: 'image'; attrs: { src: string; alt?: string } } | { type: 'hardBreak' }

export function parseInline(node: Node): PMInline[] {
  const winNode =
    (node as any)?.ownerDocument?.defaultView?.Node as
      | { TEXT_NODE: number; ELEMENT_NODE: number }
      | undefined
  const TEXT_NODE = winNode?.TEXT_NODE ?? 3
  const ELEMENT_NODE = winNode?.ELEMENT_NODE ?? 1

  const out: PMInline[] = []

  for (const child of Array.from(node.childNodes)) {
    out.push(...parseInlineNode(child, TEXT_NODE, ELEMENT_NODE))
  }

  return out
}

function parseInlineNode(
  n: Node,
  TEXT_NODE: number,
  ELEMENT_NODE: number,
  inheritedMarks: PMMark[] = []
): PMInline[] {
  if ((n as any).nodeType === TEXT_NODE) {
    const text = (n.textContent ?? '').replace(/\s+/g, ' ')
    return text ? [{ type: 'text', text, marks: inheritedMarks.length ? [...inheritedMarks] : undefined }] : []
  }

  if ((n as any).nodeType !== ELEMENT_NODE) return []

  const el = n as Element
  const tag = el.tagName?.toLowerCase?.() ?? ''

  if (tag === 'br') {
    return [{ type: 'hardBreak' }]
  }

  if (tag === 'img') {
    const src = el.getAttribute('src') || ''
    if (!src) return []
    const alt = el.getAttribute('alt') || ''
    return [{ type: 'image', attrs: { src, alt } }]
  }

  let marks = inheritedMarks

  if (tag === 'strong' || tag === 'b') {
    marks = [...marks, { type: 'bold' }]
  } else if (tag === 'em' || tag === 'i') {
    marks = [...marks, { type: 'italic' }]
  } else if (tag === 'code') {
    marks = [...marks, { type: 'code' }]
  } else if (tag === 'a') {
    const href = el.getAttribute('href') || ''
    marks = [...marks, { type: 'link', attrs: { href } }]
  }

  const result: PMInline[] = []
  for (const c of Array.from(el.childNodes)) {
    result.push(...parseInlineNode(c, TEXT_NODE, ELEMENT_NODE, marks))
  }
  return result
}
