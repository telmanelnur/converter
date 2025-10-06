export type TiptapJSON = {
  type: 'doc'
  content: any[]
}

export type TiptapNode = {
  type: string
  attrs?: Record<string, any>
  content?: TiptapNode[] | any[]
  marks?: any[]
  text?: string
}

export interface ProviderCtx {
  document: Document
}

export abstract class BaseProvider {
  abstract tags(): string[]

  matches(el: Element): boolean {
    const t = el.tagName.toLowerCase()
    return this.tags().includes(t)
  }

  abstract toNode(el: Element, ctx: ProviderCtx): TiptapNode | TiptapNode[] | null

  protected paragraph(inline: any[]): TiptapNode {
    return { type: 'paragraph', content: inline.length ? inline : [] }
  }
}
