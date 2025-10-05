// lib/tableNormalize.ts
export type HeaderPolicy = 'NONE' | 'ROW_ONLY' | 'ROW_AND_COL'

export function normalizeTables(d: Document, headerPolicy: HeaderPolicy, padRaggedRows: boolean) {
  d.querySelectorAll('table').forEach(table => {
    const rows = Array.from(table.querySelectorAll('tr'))
    let maxCols = 0
    rows.forEach(tr => {
      const count = Array.from(tr.children).length
      if (count > maxCols) maxCols = count
    })

    rows.forEach((tr, rIdx) => {
      let cells = Array.from(tr.children) as HTMLElement[]

      if (padRaggedRows && cells.length < maxCols) {
        const toAdd = maxCols - cells.length
        for (let i = 0; i < toAdd; i++) {
          const td = d.createElement('td')
          td.innerHTML = ''
          tr.appendChild(td)
        }
        cells = Array.from(tr.children) as HTMLElement[]
      }

      cells.forEach((cell, cIdx) => {
        const currentTag = cell.tagName.toLowerCase()
        let wantTag: 'td' | 'th' = 'td'
        if (headerPolicy === 'ROW_ONLY') wantTag = rIdx === 0 ? 'th' : 'td'
        else if (headerPolicy === 'ROW_AND_COL') wantTag = rIdx === 0 || cIdx === 0 ? 'th' : 'td'
        if (currentTag !== wantTag) {
          const replacement = d.createElement(wantTag)
          replacement.innerHTML = (cell as HTMLElement).innerHTML
          ;['colspan', 'rowspan', 'class', 'style', 'data-align'].forEach(a => {
            const v = cell.getAttribute(a)
            if (v) replacement.setAttribute(a, v)
          })
          cell.replaceWith(replacement)
        }
      })
    })
  })
}
