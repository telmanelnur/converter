import { BaseProvider, ProviderCtx, TiptapNode } from './BaseProvider'

export class TableProvider extends BaseProvider {
  tags() { return ['table'] }

  toNode(el: Element, _ctx: ProviderCtx): TiptapNode | null {
    const rows = Array.from(el.querySelectorAll(':scope > tbody > tr, :scope > tr'))
    const rowNodes = rows.map((tr) => {
      const cells = Array.from(tr.children) as HTMLElement[]
      const cellNodes = cells.map((cell) => {
        const paragraphs = this.extractParagraphs(cell)
        return {
          type: 'tableCell',
          attrs: { colspan: 1, rowspan: 1, colwidth: null },
          content: paragraphs.length ? paragraphs : [{ type: 'paragraph' }],
        }
      })
      return { type: 'tableRow', content: cellNodes }
    })
    return { type: 'table', content: rowNodes }
  }

  private extractParagraphs(cell: HTMLElement) {
    const paras = Array.from(cell.querySelectorAll(':scope > p'))
    if (paras.length === 0) {
      const text = (cell.textContent ?? '').trim()
      if (text) return [{ type: 'paragraph', content: [{ type: 'text', text }] }]
      return []
    }
    return paras.map((p) => ({
      type: 'paragraph',
      content: p.textContent ? [{ type: 'text', text: p.textContent }] : [],
    }))
  }
}
