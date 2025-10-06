import { NextResponse } from 'next/server'
import mammoth from 'mammoth'
import { JSDOM } from 'jsdom'
import createDOMPurify from 'dompurify'
import { normalizeTables, type HeaderPolicy } from '../../lib/tableNormalize'
import { makeProviders } from '../../lib/providers/Registry'
import { htmlDomToTiptapJSON } from '../../lib/htmlToTiptap'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Adjust as desired
const HEADER_POLICY: HeaderPolicy = 'NONE' // 'ROW_ONLY' | 'ROW_AND_COL'
const PAD_RAGGED_ROWS = true

export async function POST(request: Request) {
  try {
    // --- 1) read form & file -------------------------------------------------
    const form = await request.formData().catch((e) => {
      console.error('[convert] formData error:', e)
      throw new Error('Could not read multipart/form-data')
    })

    const file = form.get('file') as File | null
    if (!file) {
      return NextResponse.json({ error: 'No file provided (field "file")' }, { status: 400 })
    }

    const name = (file.name || '').toLowerCase()
    if (!name.endsWith('.docx')) {
      return NextResponse.json({ error: 'Only .docx files are supported' }, { status: 400 })
    }

    const buffer = Buffer.from(await file.arrayBuffer())

    // --- 2) docx -> html (mammoth) ------------------------------------------
let html: string
try {
const imagesAny = (mammoth as any).images

const res = await mammoth.convertToHtml(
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
    convertImage: imagesAny.inline(async (image: any) => {
      const base64 = await image.read('base64')
      return { src: `data:${image.contentType};base64,${base64}` }
    }),
  }
)
  html = res.value || ''
} catch (e) {
  console.error('[convert] mammoth.convertToHtml failed:', e)
  throw new Error('DOCX parsing failed')
}

    // --- 3) sanitize html (DOMPurify) ----------------------------------------
    let cleanHtml = ''
    try {
      const { window } = new JSDOM('', { pretendToBeVisual: true })
      const DOMPurify = createDOMPurify(window as any)
      cleanHtml = DOMPurify.sanitize(html, {
        USE_PROFILES: { html: true },
        ALLOWED_URI_REGEXP: /^(?:(?:https?|data|mailto|tel):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i,
        RETURN_TRUSTED_TYPE: false,
      }) as unknown as string
    } catch (e) {
      console.error('[convert] DOMPurify sanitize failed:', e)
      throw new Error('Sanitization failed')
    }

    // --- 4) load into DOM we control ----------------------------------------
    let d: Document
    try {
      const dom2 = new JSDOM(`<body>${cleanHtml}</body>`, { pretendToBeVisual: true })
      d = dom2.window.document
    } catch (e) {
      console.error('[convert] JSDOM load failed:', e)
      throw new Error('HTML load failed')
    }

    // --- 5) normalize tables -------------------------------------------------
    try {
      normalizeTables(d, HEADER_POLICY, PAD_RAGGED_ROWS)
    } catch (e) {
      console.error('[convert] normalizeTables failed:', e)
    }

    // --- 6) split <p> with <br> ---------------------------------------------
    try {
      splitParagraphsByBR(d)
    } catch (e) {
      console.error('[convert] splitParagraphsByBR failed:', e)
    }

    try {
      codeifyParagraphs(d)
    } catch (e) {
      console.error('[convert] codeifyParagraphs failed:', e)
    }

    // --- 8) providers: HTML -> TipTap JSON ----------------------------------
    let doc
    try {
      const providers = makeProviders()
      doc = htmlDomToTiptapJSON(d, providers)
    } catch (e) {
      console.error('[convert] provider pipeline failed:', e)
      throw new Error('Provider pipeline failed')
    }

    return NextResponse.json({ ok: true, doc })
  } catch (err: any) {
    console.error('[convert] top-level error:', err)
    return NextResponse.json(
      {
        error: 'Conversion failed',
        details: typeof err?.message === 'string' ? err.message : String(err),
      },
      { status: 500 }
    )
  }
}

function splitParagraphsByBR(d: Document) {
  Array.from(d.querySelectorAll('p')).forEach((p) => {
    if (p.querySelector('br')) {
      const parts = p.innerHTML.split(/<br\s*\/?>(?:\s*)/i)
      const newPs = parts.map((html) => {
        const np = d.createElement('p')
        np.innerHTML = html
        return np
      })
      p.replaceWith(...newPs)
    }
  })
}

/** Convert code-looking paragraphs into <pre><code> blocks */
function codeifyParagraphs(d: Document) {
  Array.from(d.querySelectorAll('p')).forEach((p) => {
    const txt = p.textContent?.trim() ?? ''
    const style = (p.getAttribute('style') || '').toLowerCase()
    const looksLikeCode =
      /^(\s*(const|let|var|function)\s+|<\/?\w+>|[A-Za-z_$][\w$]*\s*\(|console\.log\()/.test(txt)
    const hasMono = /font-family:\s*(courier|menlo|monaco|consolas|monospace)/.test(style)
    if (looksLikeCode || hasMono) {
      const pre = d.createElement('pre')
      const code = d.createElement('code')
      code.textContent = txt
      pre.appendChild(code)
      p.replaceWith(pre)
    }
  })
}
