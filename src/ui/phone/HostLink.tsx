'use client'
import { useEffect, useState } from 'react'
import { api, ApiError } from '../live/client'
import { Join } from './Join'
import { Shell } from './PhoneApp'
import { savePass } from './session'
import s from './phone.module.css'

/**
 * The host's private link, /?host=<word>. It finds the show that is on the TV right now and lets this phone in as the host.
 * Opened before the TV: it waits and goes in by itself. Opened again later: same seat, still the host.
 */
export function HostLink({ word, pass, onIn, onBad }: { word: string; pass: string | null; onIn: (pass: string) => void; onBad: (why: string) => void }) {
  const [room, setRoom] = useState<{ code: string; hostKey: string } | null>(null)
  const [waiting, setWaiting] = useState<'tv' | 'net' | null>(null)
  useEffect(() => {
    let off = false, t: ReturnType<typeof setTimeout>
    const ask = async () => {
      try {
        const r = await api<{ wait?: boolean; code?: string; hostKey?: string; pass?: string }>('crown', { word, pass: pass ?? undefined })
        if (off) return
        if (r.pass) { savePass(r.pass); history.replaceState(null, '', '/'); onIn(r.pass); return }
        if (r.code && r.hostKey) { setRoom({ code: r.code, hostKey: r.hostKey }); return }
        setWaiting('tv')
      } catch (e) {
        if (off) return
        if (e instanceof ApiError && e.status < 500) { onBad(e.message); return }
        setWaiting('net')
      }
      t = setTimeout(() => void ask(), 2500)
    }
    void ask()
    return () => { off = true; clearTimeout(t) }
  }, [word]) // eslint-disable-line react-hooks/exhaustive-deps
  if (room) return <Join host={room} onIn={onIn} />
  return (
    <Shell>
      <div className={s.center} aria-live="polite">
        <div className={s.huge}>You're the host</div>
        {waiting === 'tv' ? <><div className={s.big}>Now open the TV page</div><p>On the laptop, go to <b>{location.host}/tv</b></p><p className={s.small}>Keep this page open. You come in by yourself.</p></>
          : <p className={s.small}>{waiting === 'net' ? 'No connection. Trying again…' : 'Looking for your show…'}</p>}
      </div>
    </Shell>
  )
}
