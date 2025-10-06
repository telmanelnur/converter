'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import { makeExtensions } from '../lib/tiptapExtensions'

type TipTapDoc = Record<string, any>

export default function DocxPreviewer() {
  const [json, setJson] = useState<TipTapDoc | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showJson, setShowJson] = useState(false)
  const inputRef = useRef<HTMLInputElement | null>(null)

  const extensions = useMemo(() => makeExtensions({ openLinksOnClick: true }), [])

  const editor = useEditor({
    extensions,
    editable: false,
    content: null,
    immediatelyRender: false, 
  })

  useEffect(() => {
    if (!editor) return
    if (json && typeof json === 'object' && json.type === 'doc') {
      editor.commands.setContent(json)
    } else {
      editor.commands.clearContent()
    }
  }, [editor, json])

  const submitFile = async (file: File) => {
    setLoading(true)
    setError(null)
    setJson(null)
    try {
      const fd = new FormData()
      fd.append('file', file)

      const res = await fetch('/api/convert', { method: 'POST', body: fd })
      const text = await res.text()

      let data: any
      try {
        data = JSON.parse(text)
      } catch {
        throw new Error(text || 'Server returned non-JSON')
      }

      if (!res.ok) {
        const msg = data?.details || data?.error || 'Server error'
        throw new Error(msg)
      }

      if (!data?.doc || data?.doc?.type !== 'doc') {
        throw new Error('Unexpected response: missing TipTap doc')
      }

      setJson(data.doc)
    } catch (e: any) {
      setError(e?.message || 'Failed to convert')
    } finally {
      setLoading(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (f) submitFile(f)
  }

  const downloadJson = () => {
    if (!json) return
    const blob = new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'tiptap-doc.json'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <main style={{ maxWidth: 900, margin: '40px auto', padding: 16, fontFamily: 'ui-sans-serif, system-ui' }}>
      <h1 style={{ fontSize: 28, fontWeight: 700, marginBottom: 8 }}>DOCX → TipTap JSON → Preview</h1>
      <p style={{ marginBottom: 16, opacity: 0.8 }}>
        Upload a <code>.docx</code>. The server converts it to TipTap JSON. The preview renders below.
      </p>

      <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 16 }}>
        <input ref={inputRef} type="file" accept=".docx" onChange={onFileChange} />
        <button
          onClick={() => inputRef.current?.click()}
          style={{
            padding: '10px 14px',
            borderRadius: 8,
            border: '1px solid #e5e7eb',
            background: '#111827',
            color: 'white',
            cursor: 'pointer',
          }}
        >
          Choose .docx
        </button>

        <button
          onClick={downloadJson}
          disabled={!json}
          style={{
            padding: '10px 14px',
            borderRadius: 8,
            border: '1px solid #e5e7eb',
            background: json ? 'white' : '#f3f4f6',
            cursor: json ? 'pointer' : 'not-allowed',
          }}
        >
          Download JSON
        </button>

        <button
          onClick={() => setShowJson((s) => !s)}
          disabled={!json}
          style={{
            padding: '10px 14px',
            borderRadius: 8,
            border: '1px solid #e5e7eb',
            background: json ? 'white' : '#f3f4f6',
            cursor: json ? 'pointer' : 'not-allowed',
          }}
        >
          {showJson ? 'Hide JSON' : 'Show JSON'}
        </button>
      </div>

      {loading && <p>Конвертация…</p>}
      {error && (
        <p style={{ color: '#b91c1c', whiteSpace: 'pre-wrap' }}>
          Error: {error}
        </p>
      )}

      <section
        style={{
          border: '1px solid #e5e7eb',
          borderRadius: 12,
          padding: 16,
          background: 'white',
          minHeight: 200,
        }}
      >
        <style>{`
          .preview :where(h1,h2,h3){ margin: 1.2em 0 .5em; line-height: 1.25; }
          .preview h1{ font-size: 1.875rem; font-weight:700; }
          .preview h2{ font-size: 1.5rem; font-weight:600; }
          .preview h3{ font-size: 1.25rem; font-weight:600; }
          .preview p{ margin: .5em 0; }
          .preview pre{ background:#0b1020; color:#e5e7eb; padding:12px; border-radius:8px; overflow:auto; }
          .preview code{ font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace; }
          .preview hr{ border:none; border-top:1px solid #e5e7eb; margin: 16px 0; }
          .preview table{ border-collapse: collapse; width: 100%; margin: 12px 0; }
          .preview th, .preview td{ border:1px solid #e5e7eb; padding:8px; vertical-align: top; }
          .preview th{ background:#f9fafb; font-weight:600; text-align:left; }
          .preview img{ max-width:100%; height:auto; }
          .preview a{ color:#2563eb; text-decoration:underline; }
        `}</style>

        <div className="preview">
          {editor ? <EditorContent editor={editor} /> : <p style={{ opacity: 0.6 }}>Нет данных</p>}
        </div>
      </section>

      {showJson && json && (
        <pre
          style={{
            background: '#0b1020',
            color: '#e5e7eb',
            padding: 16,
            borderRadius: 12,
            overflow: 'auto',
            maxHeight: 500,
            fontSize: 13,
            marginTop: 16,
          }}
        >
          {JSON.stringify(json, null, 2)}
        </pre>
      )}
    </main>
  )
}
