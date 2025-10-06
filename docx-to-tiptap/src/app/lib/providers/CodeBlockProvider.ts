import { BaseProvider, ProviderCtx, TiptapNode } from './BaseProvider'

export class CodeBlockProvider extends BaseProvider {
  tags() { return ['pre'] }

  matches(el: Element): boolean {
    const t = el.tagName.toLowerCase()
    if (t !== 'pre') return false
    const hasCodeChild = !!el.querySelector('code')
    return hasCodeChild || true 
  }

  toNode(el: Element, _ctx: ProviderCtx): TiptapNode | null {
    const codeEl = el.querySelector('code')
    const text = (codeEl?.textContent ?? el.textContent ?? '').replace(/\s+$/,'')
    return { type: 'codeBlock', content: [{ type: 'text', text }] }
  }
}
