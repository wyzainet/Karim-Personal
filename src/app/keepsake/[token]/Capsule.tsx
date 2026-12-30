'use client'
import { useEffect, useState } from 'react'
import type { Keepsake } from '@/server/keepsake'
import { api } from '@/ui/live/client'
import { loadPass } from '@/ui/phone/session'
import s from './keep.module.css'

/** The sealed wishes. Before the day, the page only knows how many there are; your own you can read on the phone you wrote it on. */
export function Capsule({ capsule: c, name }: { capsule: Keepsake['capsule']; name: (id: string) => string }) {
  const [mine, set] = useState<string | null>(null)
  useEffect(() => {
    const pass = loadPass()
    if (!pass || c.wishes) return
    void (async () => {
      // this phone may have been at another show since
      const r = await api<{ path?: string | null }>('keepsake', { pass })
      if (r.path && r.path === location.pathname) set((await api<{ text: string | null }>('wish', { pass })).text)
    })().catch(() => { /* not a guest's phone, or no connection: the page is complete without it */ })
  }, [c.wishes])
  if (!c.n && !c.wishes) return null
  return (
    <section className={s.part}>
      <div className={s.capsule}>
        <h2>The time capsule</h2>
        {c.wishes
          ? <><p>Opened! This is what we wished for on the last night of 2026.</p><ul>{c.wishes.map((w, i) => <li key={i}><q>{w.text}</q><small>{name(w.by)}</small></li>)}</ul></>
          : <><div className={s.seal} aria-hidden>2027</div><p className={s.until}>Sealed until 31 December 2027</p><p>{c.n === 1 ? 'One wish is waiting inside.' : `${c.n} wishes and predictions are waiting inside.`} Come back then and read them together.</p>{mine && <div className={s.mine}><small>Only you can see this. You wrote:</small><q>{mine}</q></div>}</>}
      </div>
    </section>
  )
}
