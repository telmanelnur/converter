// app/api/convert/route.ts
import { NextResponse } from 'next/server'
import mammoth from 'mammoth'
import { JSDOM } from 'jsdom'
import createDOMPurify from 'dompurify'
import { generateJSON } from '@tiptap/html'

import StarterKit from '@tiptap/starter-kit'
import CodeBlock from '@tiptap/extension-code-block'
import Link from '@tiptap/extension-link'
import Image from '@tiptap/extension-image'
import { Table } from '@tiptap/extension-table'
import TableRow from '@tiptap/extension-table-row'
import TableCell from '@tiptap/extension-table-cell'
import TableHeader from '@tiptap/extension-table-header'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** ================== TABLE NORMALIZATION POLICY ==================
 * Choose one preset. You can change this anytime, then restart dev server.
 */
const HEADER_POLICY = 'NONE'
// 'ROW_ONLY'    -> headers only in first row
// 'ROW_AND_COL' -> headers in first row AND first column (so (0,0) also header)
// 'NONE'        -> no headers

/** Pad ragged rows to the max number of columns in the table */
const PAD_RAGGED_ROWS = true

/** TipTap / ProseMirror schema used for generateJSON (must match your frontend) */
const extensions = [
  StarterKit,
  CodeBlock,
  Link.configure({
    HTMLAttributes: { rel: 'noopener noreferrer nofollow' },
    openOnClick: false,
  }),
  Image,
  Table.configure({ resizable: false }),
  TableRow,
  TableHeader,
  TableCell,
]

export async function POST(request: Request) {
  try {
    const form = await request.formData()
    const file = form.get('file') as File | null

    if (!file) {
      return NextResponse.json({ error: 'No file provided (field "file")' }, { status: 400 })
    }

    const name = (file.name || '').toLowerCase()
    if (!name.endsWith('.docx')) {
      return NextResponse.json({ error: 'Only .docx files are supported' }, { status: 400 })
    }

    const buffer = Buffer.from(await file.arrayBuffer())

    // -------- DOCX -> HTML (Mammoth) --------
    // IMPORTANT: these style names must match what authors use in Google Docs / Word
    const { value: html } = await mammoth.convertToHtml(
      { buffer },
      {
        styleMap: [
          "p[style-name='Title']     => h1:fresh",
          "p[style-name='Heading 1'] => h1:fresh",
          "p[style-name='Heading 2'] => h2:fresh",
          "p[style-name='Heading 3'] => h3:fresh",
          // If you want Subtitle as a paragraph with class (not a heading), replace next line with:
          // "p[style-name='Subtitle']  => p.subtitle",
          "p[style-name='Subtitle']  => h3:fresh",

          // If you define a 'Code' paragraph style in Docs/Word, this maps to <pre><code>
          "p[style-name='Code']      => pre:wrap(code)",
        ],
      }
    )

    // -------- Sanitize HTML (DOMPurify) --------
    // Force a string (not TrustedHTML) so generateJSON(html, ...) accepts it
    const { window } = new JSDOM('')
    const DOMPurify = createDOMPurify(window as any)
    const cleanHtml = DOMPurify.sanitize(html, {
      USE_PROFILES: { html: true },
      ALLOWED_URI_REGEXP: /^(?:(?:https?|data|mailto|tel):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i,
      RETURN_TRUSTED_TYPE: false,
    }) as unknown as string

    // -------- Post-processing in a DOM: normalize tables, force code blocks if needed --------
    const dom2 = new JSDOM(`<body>${cleanHtml}</body>`)
    const d = dom2.window.document

    // (A) Normalize tables to a predictable shape for TipTap
    d.querySelectorAll('table').forEach(table => {
      // 1) determine row list and max column count
      const rows = Array.from(table.querySelectorAll('tr'))
      let maxCols = 0
      rows.forEach(tr => {
        const count = Array.from(tr.children).length
        if (count > maxCols) maxCols = count
      })

      rows.forEach((tr, rIdx) => {
        let cells = Array.from(tr.children) as HTMLElement[]

        // 2) (optional) pad ragged rows with empty <td> so all rows have same length
        if (PAD_RAGGED_ROWS && cells.length < maxCols) {
          const toAdd = maxCols - cells.length
          for (let i = 0; i < toAdd; i++) {
            const td = d.createElement('td')
            td.innerHTML = '' // empty cell
            tr.appendChild(td)
          }
          cells = Array.from(tr.children) as HTMLElement[]
        }

        // 3) enforce header policy:
        //    - 'ROW_ONLY'    => rIdx === 0 => 'th' else 'td'
        //    - 'ROW_AND_COL' => rIdx === 0 || cIdx === 0 => 'th' else 'td'
        //    - 'NONE'        => always 'td'
        cells.forEach((cell, cIdx) => {
          const currentTag = cell.tagName.toLowerCase()
          let wantTag: 'td' | 'th' = 'td'
          if (HEADER_POLICY === 'ROW_ONLY') {
            wantTag = rIdx === 0 ? 'th' : 'td'
          } else if (HEADER_POLICY === 'ROW_AND_COL') {
            wantTag = (rIdx === 0 || cIdx === 0) ? 'th' : 'td'
          } else {
            wantTag = 'td'
          }

          if (currentTag !== wantTag) {
            const replacement = d.createElement(wantTag)
            replacement.innerHTML = (cell as HTMLElement).innerHTML
            // copy common attrs (keep spans/align/classes)
            ;['colspan', 'rowspan', 'class', 'style', 'data-align'].forEach(a => {
              const v = cell.getAttribute(a)
              if (v) replacement.setAttribute(a, v)
            })
            cell.replaceWith(replacement)
          }
        })
      })
    })

    // (B) OPTIONAL: convert <br> inside <p> into separate <p> (instead of TipTap hardBreak)
    // Comment this out if you prefer hardBreaks.
    Array.from(d.querySelectorAll('p')).forEach(p => {
      if (p.querySelector('br')) {
        const parts = p.innerHTML.split(/<br\s*\/?>/i)
        const newPs = parts.map(html => {
          const np = d.createElement('p')
          np.innerHTML = html
          return np
        })
        p.replaceWith(...newPs)
      }
    })

    // (C) Heuristic: force code-looking paragraphs into <pre><code> so TipTap emits codeBlock
    Array.from(d.querySelectorAll('p')).forEach(p => {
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

    const normalizedHtml = d.body.innerHTML

    // -------- HTML -> TipTap JSON --------
    const doc = generateJSON(normalizedHtml, extensions)

    return NextResponse.json({ ok: true, doc })
  } catch (err: any) {
    console.error('Convert error:', err)
    return NextResponse.json(
      { error: 'Conversion failed', details: String(err?.message ?? err) },
      { status: 500 },
    )
  }
}
