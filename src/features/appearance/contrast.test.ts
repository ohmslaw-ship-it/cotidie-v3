import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { order } from './model'

const css = readFileSync('src/styles/base.css', 'utf8')
function luminance(hex: string) {
  const [r, g, b] = hex.match(/../g)!.map((channel) => {
    const c = parseInt(channel, 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}
it.each(order)('%s has readable text, accent controls and chart marks', (id) => {
  const block = css.split(id)[1]!.split('}')[0]!
  const tokens = Object.fromEntries(
    [...block.matchAll(/--color-([\w-]+):\s*#([\da-f]{6})/gi)].map(([, name, value]) => [
      name,
      luminance(value!) + 0.05,
    ]),
  )
  function check(a: string, b: string, min = 4.5) {
    const ratio = tokens[a]! / tokens[b]!
    expect(Math.max(ratio, 1 / ratio), a + ' on ' + b).toBeGreaterThanOrEqual(min)
  }
  for (const bg of ['canvas', 'sidebar', 'surface', 'neutral', 'selected']) {
    for (const fg of ['ink', 'secondary', 'muted', 'deep', 'accent', 'accent-secondary'])
      check(fg, bg)
  }
  check('light', 'accent')
  check('light', 'deep')
  check('bar', 'surface', 3)
})
