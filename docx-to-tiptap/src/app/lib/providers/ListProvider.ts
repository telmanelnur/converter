import { BaseProvider, ProviderCtx, TiptapNode } from './BaseProvider'
import { parseInline } from '../inline'

export class ListProvider extends BaseProvider {
  tags() { return ['ul', 'ol'] }

  toNode(el: Element, ctx: ProviderCtx): TiptapNode | null {
    const tag = el.tagName.toLowerCase()
    const isBullet = tag === 'ul'
    const type = isBullet ? 'bulletList' : 'orderedList'

    const items = Array.from(el.children).filter((c) => c.tagName?.toLowerCase() === 'li') as HTMLElement[]
    const content = items.map((li) => this.liToNode(li, ctx))

    return { type, content }
  }

  private liToNode(li: HTMLElement, ctx: ProviderCtx): TiptapNode {
    const liClone = li.cloneNode(true) as HTMLElement
    liClone.querySelectorAll('ul,ol').forEach((e) => e.remove())

    const inline = parseInline(liClone)
    const blocks: TiptapNode[] = [ this.paragraph(inline) ]

    const nestedLists = Array.from(li.querySelectorAll(':scope > ul, :scope > ol')) as Element[]
    for (const n of nestedLists) {
      const nested = this.toNode(n, ctx) 
      if (nested) blocks.push(nested)
    }

    return { type: 'listItem', content: blocks }
  }
}
