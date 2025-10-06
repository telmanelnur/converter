import StarterKit from '@tiptap/starter-kit'
import CodeBlock from '@tiptap/extension-code-block'
import Link from '@tiptap/extension-link'
import Image from '@tiptap/extension-image'
import { Table } from '@tiptap/extension-table'
import TableRow from '@tiptap/extension-table-row'
import TableCell from '@tiptap/extension-table-cell'
import TableHeader from '@tiptap/extension-table-header'

export function makeExtensions(opts?: { openLinksOnClick?: boolean }) {
  const openLinksOnClick = opts?.openLinksOnClick ?? false
  return [
    StarterKit.configure({
      codeBlock: false, 
      link: false,   
    }),
    CodeBlock,
    Link.configure({ HTMLAttributes: { rel: 'noopener noreferrer nofollow' }, openOnClick: openLinksOnClick }),
    Image,
    Table.configure({ resizable: false }),
    TableRow,
    TableHeader,
    TableCell,
  ]
}
