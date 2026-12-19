import { fold } from './query'
export type Range = [number, number]
// Keep source offsets in UTF-16. Only walk to the last requested match.
export function ranges(text: string, words: string[], limit = 1000): Range[] {
  if (!words.length || !text) return []
  const normalized = fold(text)
  const hits: Range[] = []
  const next = [...new Set(words.filter(Boolean))].map((word) => ({
    word,
    pos: normalized.indexOf(word),
  }))
  while (hits.length < limit) {
    let best: (typeof next)[number] | undefined
    for (const item of next)
      if (
        item.pos >= 0 &&
        (!best ||
          item.pos < best.pos ||
          (item.pos === best.pos && item.word.length > best.word.length))
      )
        best = item
    if (!best) break
    const end = best.pos + best.word.length
    hits.push([best.pos, end])
    for (const item of next)
      if (item.pos >= 0 && item.pos < end) item.pos = normalized.indexOf(item.word, end)
  }
  if (!hits.length || /^\p{ASCII}*$/u.test(text)) return hits
  const mapped: Range[] = []
  let i = 0,
    pos = 0
  for (const [start, end] of hits) {
    let left = i
    while (i < text.length && pos < end) {
      const c = String.fromCodePoint(text.codePointAt(i)!)
      if (pos <= start) left = i
      pos += c.charCodeAt(0) < 128 ? 1 : fold(c).length
      i += c.length
    }
    while (i < text.length && /\p{M}/u.test(String.fromCodePoint(text.codePointAt(i)!)))
      i += text.codePointAt(i)! > 65535 ? 2 : 1
    if (left < i) mapped.push([left, i])
  }
  return mapped
}
export function windowAround(text: string, hits: Range[], current: number, length: number) {
  const at = hits[current]?.[0] ?? 0
  let start = Math.max(0, Math.min(text.length - length, at - Math.floor(length / 3)))
  let end = Math.min(text.length, Math.max(start + length, hits[current]?.[1] ?? 0))
  if (/[\udc00-\udfff]/.test(text.charAt(start))) start--
  if (/[\udc00-\udfff]/.test(text.charAt(end))) end++
  return { start, end }
}
