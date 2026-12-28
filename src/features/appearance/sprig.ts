// Port of references/phase-12/animations/cotidie-wild-plum.html.
// Build once off-document. Only transforms and stroke reveals change during bloom.
export const clamp = (x: number) => Math.min(1, Math.max(x, 0))
export const ease = (x: number) => x * x * (3 - 2 * x)
function node<K extends keyof SVGElementTagNameMap>(
  parent: SVGElement,
  tag: K,
  attrs: Record<string, number | string>,
) {
  const n = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [key, value] of Object.entries(attrs)) n.setAttribute(key, String(value))
  parent.append(n)
  return n
}
const g = (p: SVGElement, transform = '') => node(p, 'g', { transform })
const path = (p: SVGElement, d: string, fill = 'none', stroke = 'none', w = 0) =>
  node(p, 'path', { d, fill, stroke, 'stroke-width': w, 'stroke-linecap': 'round' })
function paintPath(p: SVGElement, d: string, fill: string, opacity: number) {
  path(p, d, fill).setAttribute('opacity', String(opacity))
}

// Natural (variant 2) in references/phase-12/animations/cotidie-breeze-studio.html.
function hill(u: number, start: number, peak: number, end: number) {
  if (u < start || u > end) return 0
  return u < peak ? ease((u - start) / (peak - start)) : 1 - ease((u - peak) / (end - peak))
}

function wave(u: number) {
  return hill(u, 0, 0.29, 0.54) - 0.4 * hill(u, 0.47, 0.61, 0.79) + 0.14 * hill(u, 0.7, 0.81, 1)
}

// Twig coordinates and attached tips share the same displacement from rest.
function anchor(x: number, y: number) {
  const r = Math.min(1, Math.hypot(x + 6, 179 - y) / 220)
  const weight = r ** 1.24
  const horizontal = 1.1 + (179 - y) * 0.023
  return {
    r,
    position(t: number, power: number, rounded = false) {
      const u = clamp((t - 0.13 * r) / 0.86)
      const q = wave(u) * power * weight
      const dx = q * horizontal
      const dy = q * (x + 6) * 0.021
      return rounded ? (x + dx).toFixed(3) + ' ' + (y + dy).toFixed(3) : x + dx + ' ' + (y + dy)
    },
  }
}

export function createSprig(host: SVGGElement, id: string) {
  const root = document.createElementNS('http://www.w3.org/2000/svg', 'g')
  const paint = (name: string) => 'url(#' + id + '-' + name + ')'
  const bends: ((t: number, power: number) => void)[] = []
  const actions: ((progress: number) => void)[] = []
  const petals: ((progress: number, openness: number) => void)[] = []
  function tween(start: number, duration: number, fn: (k: number) => void) {
    let last: number | undefined
    actions.push((x) => {
      const k = ease(clamp((x - start) / duration))
      if (k !== last) fn(k)
      last = k
    })
  }
  function place(
    x: number,
    y: number,
    angle: number,
    t: number,
    d: number,
    s: number,
    kind: 'leaf' | 'bud' | 'flower',
    arc = 12,
  ) {
    const a = g(root, 'translate(' + x + ' ' + y + ') rotate(' + angle + ')'),
      b = g(a)
    const rest = a.getAttribute('transform')!
    const { r, position } = anchor(x, y)
    const lag = kind === 'flower' ? 0.05 : 0.015
    const variation = 0.017 * Math.sin(x)
    const amplitude = kind === 'leaf' ? 6.2 : kind === 'flower' ? 3.2 : 3.8
    const flutterStrength = kind === 'leaf' ? 0.26 : 0.07
    bends.push((time, power) => {
      if (!power) return a.setAttribute('transform', rest)
      const u = clamp((time - 0.19 * r - lag - variation) / 0.73)
      const flutter = Math.sin(Math.PI * u) ** 2 * Math.sin(6 * Math.PI * u + 0.47 * x)
      const tilt = power * r * amplitude * (wave(u) + flutterStrength * flutter)
      a.setAttribute(
        'transform',
        'translate(' + position(time, power) + ') rotate(' + (angle + tilt) + ')',
      )
    })
    tween(t, d, (k) => {
      const f = s * k * (1 + 0.11 * Math.sin(k * Math.PI))
      b.setAttribute(
        'transform',
        'rotate(' + (arc * (1 - k) - 3 * Math.sin(k * Math.PI)) + ') scale(' + f + ')',
      )
    })
    return b
  }
  function twig(d: string, t: number, end: number, w: number) {
    const n = path(root, d, 'none', paint('wood'), w),
      l = n.getTotalLength()
    const m = path(root, d, 'none', '#ffe1a3', w * 0.18)
    m.setAttribute('transform', 'translate(0 ' + -w * 0.35 + ')')
    // Compile the fixed absolute coordinate pairs once, preserving path commands.
    const parts = d.split(/(-?\d+ -?\d+)/).map((part, i) => {
      if (i % 2 === 0) return () => part
      const [x, y] = part.split(' ').map(Number)
      return anchor(x!, y!).position
    })
    bends.push((time, power) => {
      const shape = power ? parts.map((point) => point(time, power, true)).join('') : d
      n.setAttribute('d', shape)
      m.setAttribute('d', shape)
    })
    for (const el of [n, m]) {
      el.setAttribute('stroke-dasharray', l + ' ' + (l + 4))
      tween(t, end - t, (k) => {
        el.setAttribute('stroke-dashoffset', String((1 - k) * (l + w)))
        el.style.opacity = String(clamp(k * 8))
      })
    }
  }
  twig('M-6 179 Q17 161 29 143 Q36 131 31 113', -1, 0, 2.2)
  twig('M10 165 C48 126 74 140 111 123 S189 81 218 94', 0, 0.5, 2.65)
  twig('M24 153 C57 128 41 90 70 67 Q90 53 92 29', 0.075, 0.38, 1.8)
  twig('M50 105 C57 83 24 82 30 46', 0.22, 0.41, 1.15)
  twig('M59 80 Q52 54 62 33 L60 15', 0.255, 0.445, 1)
  twig('M79 134 Q94 121 100 91 Q103 72 133 66', 0.205, 0.42, 1.55)
  twig('M96 109 Q95 87 84 87', 0.31, 0.405, 0.85)
  twig('M133 112 Q163 89 161 62 Q162 49 174 41', 0.3, 0.49, 1.45)
  twig('M156 84 Q161 81 187 70', 0.375, 0.51, 0.8)
  twig('M183 95 Q209 87 224 68', 0.4, 0.565, 0.97)
  twig('M91 131 C128 123 148 160 192 134 L211 123', 0.26, 0.54, 1.4)
  twig('M144 142 Q165 157 192 155', 0.395, 0.567, 0.8)
  twig('M94 114 Q102 116 106 110', 0.29, 0.34, 0.93)
  twig('M150 104 Q159 98 163 91', 0.38, 0.43, 1)
  function leaf(x: number, y: number, a: number, s: number, t: number, flip: number) {
    const b = place(x, y, a, t, 0.23, s, 'leaf', flip * 33),
      l = g(b, 'scale(' + flip + ' 1)')
    path(
      l,
      'M0 0 C-8 -7 -8 -15 -3 -23 Q1 -29 1 -39 C4 -32 10 -27 9 -19 Q8 -9 0 0',
      paint('leaf'),
      '#eed5a4',
      0.21,
    )
    paintPath(l, 'M0 0 Q4 -19 1 -39 C6 -26 18 -21 0 0', '#091d36', 0.28)
    path(
      l,
      'M0 1 Q4 -20 1 -38 M1 -7 Q-3 -11 -4 -16 M2 -13 Q7 -18 7 -22 M2 -19 Q-1 -21 -2 -25',
      'none',
      '#edcc9f',
      0.39,
    )
    path(l, 'M-5 -14 C-5 -23 2 -26 1 -38', 'none', '#fff2d3', 0.48)
  }
  leaf(16, 158, -29, 0.65, -1, -1)
  leaf(23, 150, 72, 0.69, 0.1, 1)
  leaf(42, 127, -48, 0.86, 0.2, -1)
  leaf(45, 143, 103, 0.92, 0.19, 1)
  leaf(50, 102, -2, 0.7, 0.25, -1)
  leaf(30, 69, -39, 0.56, 0.36, 1)
  leaf(57, 72, -27, 0.8, 0.355, -1)
  leaf(61, 42, 26, 0.52, 0.402, 1)
  leaf(84, 55, 47, 0.66, 0.365, -1)
  leaf(87, 128, -45, 0.83, 0.28, 1)
  leaf(67, 137, 138, 0.96, 0.26, -1)
  leaf(89, 131, 112, 0.91, 0.3, 1)
  leaf(103, 84, -12, 0.42, 0.4, -1)
  leaf(126, 116, 36, 0.7, 0.37, 1)
  leaf(149, 93, -17, 0.88, 0.39, -1)
  leaf(161, 65, 35, 0.53, 0.45, 1)
  leaf(165, 100, 112, 0.72, 0.42, -1)
  leaf(183, 94, 4, 0.85, 0.47, 1)
  leaf(195, 91, 61, 0.64, 0.51, -1)
  leaf(211, 92, 105, 0.5, 0.53, 1)
  leaf(126, 136, 146, 0.84, 0.41, -1)
  leaf(165, 143, 65, 0.78, 0.49, 1)
  leaf(185, 138, 103, 0.72, 0.53, -1)
  leaf(177, 155, 129, 0.5, 0.56, 1)
  function bud(x: number, y: number, a: number, s: number, t: number) {
    const b = place(x, y, a, t, 0.18, s, 'bud')
    path(b, 'M0 0 C-9 -9 -4 -18 0 -18 C6 -15 8 -8 0 0', paint('silk'), '#ffe3c2', 0.32)
    path(b, 'M-1 -1 Q-6 -10 3 -15 Q0 -11 -1 -1', paint('blue'))
    path(b, 'M0 2 Q-5 -1 -6 -9 L0 -4 L5 -11 Q5 0 0 2', paint('leaf'), '#edcb91', 0.32)
  }
  bud(31, 113, -14, 0.87, -1)
  bud(60, 15, -23, 0.65, 0.44)
  bud(92, 29, 11, 0.73, 0.38)
  bud(174, 41, 37, 0.54, 0.48)
  bud(187, 70, 63, 0.65, 0.5)
  bud(224, 68, 34, 0.65, 0.56)
  bud(218, 94, 97, 0.52, 0.5)
  bud(192, 155, 83, 0.55, 0.56)
  bud(211, 123, 44, 0.75, 0.54)
  bud(84, 87, -46, 0.56, 0.405)
  function blossom(
    x: number,
    y: number,
    a: number,
    s: number,
    t: number,
    tilt: number,
    phase: number,
  ) {
    const head = place(x, y, a, t, 0.18, s, 'flower', 14),
      b = g(head),
      center = g(b),
      gold = g(center)
    const order = []
    for (let i = 0; i < 6; i++) {
      const angle = (i * Math.PI) / 3 + phase,
        depth = Math.cos(angle)
      order.push({ i, angle, depth })
    }
    order.sort((a, b) => b.depth - a.depth)
    for (const { i, angle } of order) {
      const petal = g(b)
      const shape =
        'M0 1 C-4 -4 -15 -8 -12 -17 C-11 -21 -8 -23 -4 -23 Q-1 -23 0 -21 Q4 -25 8 -23 C18 -20 13 -8 0 1Z'
      path(petal, shape, paint(i % 3 === 1 ? 'blue' : 'silk'), '#ffe6c8', 0.32)
      paintPath(petal, 'M-1 -1 C-9 -7 -15 -17 -7 -21 Q-11 -14 -1 -1', '#fff4e4', 0.4)
      paintPath(petal, 'M0 1 Q0 -13 8 -22 Q1 -10 0 1', '#fff8e6', 0.34)
      path(
        petal,
        'M-1 -1 Q-2 -8 -6 -16 M1 -1 Q2 -7 9 -15 M0 -2 Q-2 -8 0 -17 M-1 -4 Q-7 -9 -9 -12',
        'none',
        '#7b395449',
        0.37,
      )
      path(petal, 'M-11 -19 Q-6 -26 0 -21 Q6 -26 10 -21', 'none', '#fff3dc', 0.55)
      const theta = angle + 0.07 * Math.sin(i * 32),
        u = Math.sin(theta),
        z = Math.cos(theta)
      let last: number | undefined
      petals.push((v, openness) => {
        const f = ease(clamp((v - t - 0.055 - 0.018 * ((i * 5) % 6)) / 0.27))
        const k = openness * f
        if (k === last) return
        last = k
        const spread = 0.14 + 0.89 * k + 0.025 * Math.sin(i * 18),
          lift = (1 - k) * 0.74
        const width = (0.29 + 0.69 * k) * (0.9 + 0.11 * Math.cos(i * 12.3))
        const dx = u * spread,
          dy = -lift - z * tilt * spread
        const r = Math.atan2(dx, -dy),
          length = Math.hypot(dx, dy)
        petal.setAttribute(
          'transform',
          'rotate(' + (r * 180) / Math.PI + ') scale(' + width + ' ' + length + ')',
        )
      })
    }
    b.append(center)
    node(gold, 'circle', { r: 5.2, fill: paint('core') })
    for (let i = 0; i < 21; i++) {
      const q = g(gold, 'rotate(' + i * 137.51 + ')'),
        h = 4.4 + (3.4 * (i % 5)) / 4
      path(q, 'M0 0 Q1 -4 0 -' + h, 'none', '#ffcf76', 0.49)
      node(q, 'ellipse', {
        cy: -h,
        rx: 0.65,
        ry: 0.95,
        fill: i % 2 ? '#fff0b1' : '#ffb942',
        stroke: '#935620',
        'stroke-width': 0.14,
      })
    }
    tween(t + 0.135, 0.25, (k) =>
      gold.setAttribute('transform', 'scale(' + k + ' ' + k * tilt + ')'),
    )
  }
  blossom(49, 113, -24, 0.76, 0.195, 0.79, 0.38)
  blossom(30, 47, -22, 0.52, 0.423, 0.62, 0)
  blossom(71, 65, 16, 0.81, 0.325, 0.86, 0.35)
  blossom(106, 110, 9, 1.08, 0.295, 0.92, 0.18)
  blossom(134, 66, 43, 0.61, 0.46, 0.52, 0.52)
  blossom(163, 91, -18, 0.84, 0.43, 0.79, 0.2)
  blossom(160, 142, 26, 0.68, 0.55, 0.71, 0.48)

  host.replaceChildren(root)
  function draw(progress: number, openness: number) {
    for (const action of actions) action(progress)
    for (const petal of petals) petal(progress, openness)
  }
  draw.bend = (phase: number, power: number) => {
    const strength = phase === 0 || phase === 1 ? 0 : power
    for (const bend of bends) bend(phase, strength)
  }
  return draw
}
