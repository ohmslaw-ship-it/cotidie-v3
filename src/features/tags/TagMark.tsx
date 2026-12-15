import { createContext, useContext } from 'react'
import { Tag as Label } from 'lucide-react'
import type { Color } from './tags'
export const Tones = createContext(new Map<string, Color>())
export function TagMark({ name, large = false }: { name: string; large?: boolean }) {
  const color = useContext(Tones).get(name)
  return (
    <span aria-hidden className={large ? 'tag-mark' : 'tag-dot'} data-tone={color}>
      {large && <Label />}
    </span>
  )
}
