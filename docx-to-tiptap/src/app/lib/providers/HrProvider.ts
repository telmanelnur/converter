import { BaseProvider, ProviderCtx, TiptapNode } from './BaseProvider'

export class HrProvider extends BaseProvider {
  tags() { return ['hr'] }
  toNode(_el: Element, _ctx: ProviderCtx): TiptapNode | null {
    return { type: 'horizontalRule' } as any
  }
}
