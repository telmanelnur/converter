import { BaseProvider, ProviderCtx, TiptapJSON, TiptapNode } from './providers/BaseProvider'

export function htmlDomToTiptapJSON(document: Document, providers: BaseProvider[]): TiptapJSON {
  const ctx: ProviderCtx = { document }

  const win = document.defaultView as (Window & { Node?: any }) | null
  const ELEMENT_NODE: number = win?.Node?.ELEMENT_NODE ?? 1

  const content: TiptapNode[] = []
  const body = document.body
  if (!body) return { type: 'doc', content } 

  const bodyChildren = Array.from(body.childNodes)

  for (const n of bodyChildren) {
    if ((n as any).nodeType !== ELEMENT_NODE) continue
    const el = n as Element

    const provider = providers.find((p) => p.matches(el))
    if (!provider) continue

    const node = provider.toNode(el, ctx)
    if (Array.isArray(node)) {
      content.push(...node)
    } else if (node) {
      content.push(node)
    }
  }

  return { type: 'doc', content }
}
