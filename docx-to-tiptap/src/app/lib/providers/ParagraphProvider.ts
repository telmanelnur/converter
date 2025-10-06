import { BaseProvider, ProviderCtx, TiptapNode } from './BaseProvider'
import { parseInline } from '../inline'

export class ParagraphProvider extends BaseProvider {
  tags() { return ['p'] }

  toNode(el: Element, _ctx: ProviderCtx): TiptapNode | null {
    const content = parseInline(el)
    return { type: 'paragraph', content }
  }
}
