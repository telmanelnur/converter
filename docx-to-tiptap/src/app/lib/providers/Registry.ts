import { BaseProvider } from './BaseProvider'
import { HeadingProvider } from './HeadingProvider'
import { ParagraphProvider } from './ParagraphProvider'
import { CodeBlockProvider } from './CodeBlockProvider'
import { HrProvider } from './HrProvider'
import { ImageProvider } from './ImageProvider'
import { TableProvider } from './TableProvider'
import { ListProvider } from './ListProvider'

export function makeProviders(): BaseProvider[] {
  return [
    new CodeBlockProvider(),
    new HeadingProvider(),
    new HrProvider(),
    new ImageProvider(),
    new TableProvider(),
    new ListProvider(), 
    new ParagraphProvider(), 
  ]
}
