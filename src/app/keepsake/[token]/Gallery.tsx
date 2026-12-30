'use client'
import { useEffect, useRef, useState } from 'react'
import type { Sketch as D } from '@/server/keepsake'
import { Drawing } from '@/ui/games/doodle/Drawing'
import s from './keep.module.css'

/** One drawing on paper. It is fetched only when it comes near the screen, and draws itself once. */
export function Sketch({ d, name }: { d: D; name?: string }) {
  const ref = useRef<HTMLElement>(null), [near, set] = useState(false)
  useEffect(() => {
    const o = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { set(true); o.disconnect() } }, { rootMargin: '120px' })
    o.observe(ref.current!)
    return () => o.disconnect()
  }, [])
  return (
    <figure ref={ref} className={s.sketch} data-prize={d.prize}>
      <div className={s.paper}>{near && <Drawing id={d.id} animateMs={1500} from={250} label={d.text} />}</div>
      {name !== undefined && <figcaption>{d.prize && <em>{d.prize === 'masterpiece' ? 'The Masterpiece' : 'The Biggest Disaster'}</em>}{d.text}<small>by {name}</small></figcaption>}
    </figure>
  )
}
/** Twelve at a time, so a long evening doesn't have to load at once. */
export function Gallery({ list, name }: { list: D[]; name: (id: string) => string }) {
  const [n, more] = useState(12)
  return <><div className={s.gallery}>{list.slice(0, n).map(d => <Sketch key={d.id} d={d} name={name(d.by)} />)}</div>{list.length > n && <button type="button" className={s.more} onClick={() => more(n + 24)}>Show {Math.min(24, list.length - n)} more</button>}</>
}
