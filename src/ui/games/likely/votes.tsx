'use client'
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { useTv } from '../../live/useShow'
import { calm, usePuffs } from '../../snow'
import { sound } from '../../sound'
import s from './likely.module.css'

const FLIGHT = 560
/** where the snowballs land, from the bottom ball up */
const TARGET = [780, 570, 370]

/** Turns every new vote into a snowball that flies from that person to the snowman. `share` says how much of it is built. */
export function useSnowballs(): { box: RefObject<HTMLDivElement | null>; share: number; balls: ReactNode } {
  const { view, live } = useTv()
  const voted = (live.answered as string[] | undefined) ?? view!.answered, all = Math.max(1, view!.people.length)
  const box = useRef<HTMLDivElement>(null)
  // whoever had voted before this screen was drawn is already part of the snowman
  const known = useRef(new Set(voted))
  const [landed, land] = useState(voted.length)
  const [list, set] = useState<{ id: string; x: number; y: number; dx: number; dy: number }[]>([])
  const [layer, puff] = usePuffs()
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  useEffect(() => {
    const seats = box.current?.querySelectorAll<HTMLElement>('[data-in]')
    voted.filter(id => !known.current.has(id)).forEach((id, i) => {
      known.current.add(id)
      const seat = seats?.[view!.people.findIndex(p => p.id === id)]
      if (!seat || calm()) { land(n => n + 1); return }
      const n = known.current.size / all, x = seat.offsetLeft + seat.offsetWidth / 2, y = 840 + seat.offsetTop + 10
      const tx = 1550 + ((known.current.size * 47) % 130) - 65, ty = TARGET[n < 0.42 ? 0 : n < 0.74 ? 1 : 2]!
      timers.current.push(setTimeout(() => {
        set(l => [...l, { id, x, y, dx: tx - x, dy: ty - y }])
        timers.current.push(setTimeout(() => { set(l => l.filter(b => b.id !== id)); land(v => v + 1); sound.fx('snowball', { gain: 0.4, pitch: (known.current.size % 5) - 2 }); puff(tx, ty, 0.34, { n: 14, w: 50 }) }, FLIGHT))
      }, 120 + i * 60))
    })
  }, [voted.length]) // eslint-disable-line react-hooks/exhaustive-deps
  const balls = <>{list.map(b => <span key={b.id} className={s.fly} style={{ left: b.x, top: b.y, ['--x' as string]: `${b.dx}px`, ['--y' as string]: `${b.dy}px` }}><i /></span>)}{layer}</>
  return { box, share: Math.min(1, landed / all), balls }
}
