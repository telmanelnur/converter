import { BaseProvider, ProviderCtx, TiptapNode } from './BaseProvider'

export class ImageProvider extends BaseProvider {
  tags() { return ['img'] }

  toNode(el: Element, _ctx: ProviderCtx): TiptapNode | null {
    const src = el.getAttribute('src') || ''
    const alt = el.getAttribute('alt') || ''
    if (!src) return null
    return { type: 'image', attrs: { src, alt } }
  }
}
