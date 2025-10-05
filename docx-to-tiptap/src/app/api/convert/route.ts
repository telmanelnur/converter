import { NextResponse } from 'next/server'
import mammoth from 'mammoth'
import { JSDOM } from 'jsdom'
import createDOMPurify from 'dompurify'
import { generateJSON } from '@tiptap/html'
import { makeExtensions } from '../../lib/tiptapExtensions'
import { normalizeTables, type HeaderPolicy } from '../../lib/tableNormalize'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const HEADER_POLICY: HeaderPolicy = 'NONE'
const PAD_RAGGED_ROWS = true
const serverExtensions = makeExtensions({ openLinksOnClick: false })

export async function POST(request: Request) {
  try {
    const form = await request.formData()
    const file = form.get('file') as File | null
    if (!file) return NextResponse.json({ error: 'No file provided (field "file")' }, { status: 400 })
    const name = (file.name || '').toLowerCase()
    if (!name.endsWith('.docx')) return NextResponse.json({ error: 'Only .docx files are supported' }, { status: 400 })

    const buffer = Buffer.from(await file.arrayBuffer())

    const { value: html } = await mammoth.convertToHtml(
      { buffer },
      {
        styleMap: [
          "p[style-name='Title']     => h1:fresh",
          "p[style-name='Heading 1'] => h1:fresh",
          "p[style-name='Heading 2'] => h2:fresh",
          "p[style-name='Heading 3'] => h3:fresh",
          "p[style-name='Subtitle']  => h3:fresh",
          "p[style-name='Code']      => pre:wrap(code)",
        ],
      }
    )

    const { window } = new JSDOM('')
    const DOMPurify = createDOMPurify(window as any)
    const cleanHtml = DOMPurify.sanitize(html, {
      USE_PROFILES: { html: true },
      ALLOWED_URI_REGEXP: /^(?:(?:https?|data|mailto|tel):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i,
      RETURN_TRUSTED_TYPE: false,
    }) as unknown as string

    const dom2 = new JSDOM(`<body>${cleanHtml}</body>`)
    const d = dom2.window.document

    normalizeTables(d, HEADER_POLICY, PAD_RAGGED_ROWS)

    Array.from(d.querySelectorAll('p')).forEach(p => {
      if (p.querySelector('br')) {
        const parts = p.innerHTML.split(/<br\s*\/?>(?:\s*)/i)
        const newPs = parts.map(html => {
          const np = d.createElement('p')
          np.innerHTML = html
          return np
        })
        p.replaceWith(...newPs)
      }
    })

    Array.from(d.querySelectorAll('p')).forEach(p => {
      const txt = p.textContent?.trim() ?? ''
      const style = (p.getAttribute('style') || '').toLowerCase()
      const looksLikeCode = /^(\s*(const|let|var|function)\s+|<\/?\w+>|[A-Za-z_$][\w$]*\s*\(|console\.log\()/.test(txt)
      const hasMono = /font-family:\s*(courier|menlo|monaco|consolas|monospace)/.test(style)
      if (looksLikeCode || hasMono) {
        const pre = d.createElement('pre')
        const code = d.createElement('code')
        code.textContent = txt
        pre.appendChild(code)
        p.replaceWith(pre)
      }
    })

    const normalizedHtml = d.body.innerHTML
    const doc = generateJSON(normalizedHtml, serverExtensions)

    return NextResponse.json({ ok: true, doc })
  } catch (err: any) {
    return NextResponse.json({ error: 'Conversion failed', details: String(err?.message ?? err) }, { status: 500 })
  }
}
