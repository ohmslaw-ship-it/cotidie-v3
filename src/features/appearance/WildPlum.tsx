import { memo, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { appearance } from './engine'
import { plumBreeze } from './plumBreeze'
import { plumMotion } from './plumMotion'
import { plumPalettes } from './plumPalettes'
import { createSprig } from './sprig'

type Props = {
  collapsed: boolean
  narrow: boolean
  mode?: 'animated' | 'static' | 'off'
}

export const WildPlum = memo(function WildPlum({ collapsed, narrow, mode = 'animated' }: Props) {
  const { active, prefs, reduced } = useSyncExternalStore(appearance.subscribe, appearance.snapshot)
  const { wood, leaf, silk, blue, openness } = plumPalettes[active]
  const animated = mode === 'animated' && !reduced
  const smooth = animated && prefs.smooth
  const id = useId()
  const slot = useRef<HTMLDivElement>(null)
  const host = useRef<SVGGElement>(null)
  const motion = useRef<ReturnType<typeof plumMotion> | null>(null)
  const [room, setRoom] = useState<boolean>()

  useLayoutEffect(() => {
    if (!slot.current || typeof ResizeObserver === 'undefined') return
    let available: boolean | undefined
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return
      const next = entry.contentRect.height >= 80
      if (next !== available) {
        available = next
        setRoom(next)
      }
    })
    observer.observe(slot.current)
    return () => {
      observer.disconnect()
      motion.current?.stop()
      motion.current = null
    }
  }, [])

  useLayoutEffect(() => {
    if (room === undefined) return
    if (!motion.current && host.current) {
      const group = host.current
      let draw: ReturnType<typeof createSprig> | undefined
      motion.current = plumMotion(
        (progress, amount) => {
          draw ??= createSprig(group, id)
          draw(progress, amount)
        },
        plumBreeze((phase, power) => draw?.bend(phase, power)),
      )
    }
    motion.current?.update({
      theme: active,
      collapsed,
      narrow,
      room: room && mode !== 'off',
      animated,
      smooth,
      openness,
    })
  }, [active, collapsed, narrow, room, mode, animated, smooth, openness, id])

  const visible = room && !collapsed && mode !== 'off'
  return (
    <div
      className="wild-plum"
      ref={slot}
      aria-hidden="true"
      data-visible={visible || undefined}
      data-animated={animated || undefined}
      data-smooth={(visible && smooth) || undefined}
    >
      <svg viewBox="0 0 246 184" preserveAspectRatio="xMinYMax meet" focusable="false">
        <defs>
          <linearGradient id={id + '-wood'} x2="0.2" y2="1">
            <stop stopColor={wood[0]} />
            <stop offset=".38" stopColor={wood[1]} />
            <stop offset="1" stopColor={wood[2]} />
          </linearGradient>
          <linearGradient id={id + '-leaf'} x2="1" y2=".4">
            <stop stopColor={leaf[0]} />
            <stop offset=".28" stopColor={leaf[1]} />
            <stop offset=".65" stopColor={leaf[2]} />
            <stop offset="1" stopColor={leaf[3]} />
          </linearGradient>
          <linearGradient id={id + '-silk'} x1=".15" y1="0" x2=".65" y2="1">
            <stop stopColor={silk[0]} />
            <stop offset=".27" stopColor={silk[1]} />
            <stop offset=".65" stopColor={silk[2]} />
            <stop offset="1" stopColor={silk[3]} />
          </linearGradient>
          <linearGradient id={id + '-blue'} x1="0" y1="0" x2=".6" y2="1">
            <stop stopColor={blue[0]} />
            <stop offset=".37" stopColor={blue[1]} />
            <stop offset="1" stopColor={blue[2]} />
          </linearGradient>
          <radialGradient id={id + '-core'}>
            <stop stopColor="#fff2b1" />
            <stop offset=".52" stopColor="#f6b264" />
            <stop offset="1" stopColor="#8b4e50" />
          </radialGradient>
        </defs>
        <g ref={host} />
      </svg>
    </div>
  )
})
