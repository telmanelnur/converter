import { BaseProvider, ProviderCtx, TiptapNode } from './BaseProvider'
import { parseInline } from '../inline'

export class HeadingProvider extends BaseProvider {
  tags() { return ['h1', 'h2', 'h3'] }

  toNode(el: Element, _ctx: ProviderCtx): TiptapNode | null {
    const level = Number(el.tagName.substring(1))
    const content = parseInline(el)
    return { type: 'heading', attrs: { level }, content }
  }
}
