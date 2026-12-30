'use client'
import { useEffect, useRef, useState } from 'react'
import { ShowClient, api } from '@/ui/live/client'
import { sound } from '@/ui/sound'
import s from './check.module.css'

const DEFAULT = 40
const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms))
const at = (a: number[], q: number) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(q * a.length))] ?? 0
interface Found { trip: number; slow: number; late: number; sync: number; up: number; lost: number }
type Grade = 'great' | 'fine' | 'weak'

/**
 * For the afternoon before the party: this one laptop pretends to be 40 phones and a TV on the real show,
 * so whatever the home wifi does to them tonight, it does to them now.
 */
export function Check() {
  const [N, setN] = useState(DEFAULT)
  useEffect(() => { const n = Number(new URLSearchParams(location.search).get('n')); if (n >= 2 && n <= 60) setN(n) }, [])
  const [say, setSay] = useState<string | null>(null)
  const [done, setDone] = useState(0)
  const [r, setR] = useState<Found | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const stop = useRef<() => void>(() => {})
  useEffect(() => () => stop.current(), [])

  async function run() {
    setErr(null); setR(null); setDone(0.02)
    const phones: ShowClient<any>[] = []
    let tv: ShowClient<any> | null = null
    stop.current = () => { phones.forEach(p => p.stop()); tv?.stop() }
    try {
      setSay('Measuring your internet…')
      const trips: number[] = []
      const code0 = await api<any>('create', { rehearsal: true }, 15_000)
      for (let i = 0; i < 12; i++) { const t = performance.now(); await api('peek', { code: code0.view.code }, 8000); trips.push(performance.now() - t); setDone(0.02 + i * 0.012) }
      setSay(`Letting ${N} pretend phones in…`)
      let lost = 0
      tv = new ShowClient<any>(code0.pass, 'tv'); tv.start()
      await Promise.all(Array.from({ length: N }, async (_, i) => {
        await wait(i * 90)
        const ticket = `check-${i}-${Math.random().toString(36).slice(2)}`
        for (let k = 0; k < 4; k++) try {
          const j = await api<any>('join', { code: code0.view.code, name: `${i} Test`, gen: 'grownups', ticket }, 12_000)
          const c = new ShowClient<any>(j.pass, 'phone'); c.start(); phones.push(c); setDone(d => Math.min(0.5, d + 0.008)); return
        } catch { lost++; await wait(400) }
      }))
      await wait(2500)
      const up = phones.filter(p => (p as unknown as { channelUp: boolean }).channelUp).length
      setSay('Turning pages on all of them at once…')
      const late: number[] = [], spread: number[] = []
      const seen: Record<string, number[]> = {}
      for (const c of phones) { let last = c.get().view?.phase.id; c.subscribe(() => { const p = c.get().view?.phase; if (p && p.id !== last) { last = p.id; const d = Math.max(0, c.now() - p.startsAt); late.push(d); (seen[p.id] ??= []).push(d) } }) }
      for (let i = 0; i < 9; i++) {
        await tv.host({ c: 'next' }).catch(() => { lost++ })
        await wait(3600); setDone(0.5 + (i + 1) * 0.05)
      }
      for (const k in seen) if (seen[k]!.length > N * 0.8) spread.push(Math.max(...seen[k]!))
      setDone(1); setSay(null)
      setR({ trip: at(trips, 0.5), slow: at(trips, 0.9), late: at(late, 0.95), sync: spread.length ? at(spread, 0.5) : 9999, up, lost })
    } catch (e) { setErr((e as Error).message || 'The check could not reach the show.'); setSay(null) } finally { stop.current() }
  }

  const g: Grade | null = !r ? null : r.up < N * 0.9 || r.trip > 700 || r.late > 1500 || r.lost > 12 ? 'weak' : r.trip > 260 || r.late > 300 || r.lost > 3 ? 'fine' : 'great'
  return (
    <main className={s.page}>
      <h1>Home check</h1>
      <p className={s.lead}>Do this on the laptop that will drive the TV, on the wifi you will use. It takes about a minute and pretends to be {N} phones.</p>
      <div><button className={s.go} disabled={!!say} onClick={() => void run()}>{say ? 'Checking…' : r ? 'Check again' : 'Start the check'}</button></div>
      {say && <><div className={s.bar}><i style={{ transform: `scaleX(${done})` }} /></div><p>{say}</p></>}
      {err && <p className={s.bad}>{err} Check that the laptop is online, then try again.</p>}
      {r && <section className={s.card} data-g={g}>
        <h2>{g === 'great' ? 'Your internet is great for tonight.' : g === 'fine' ? 'Your internet is good enough.' : 'Your internet is weak right now.'}</h2>
        <p>{g === 'great' ? `${N} phones kept in step without a hiccup.` : g === 'fine' ? 'Phones may turn a page a blink later than the TV. Nothing gets lost.' : 'Answers still arrive, but phones will lag behind the TV. Move the laptop closer to the router, or ask half of the guests to use their mobile internet, then check again.'}</p>
        <dl>
          <dt>There and back to the show</dt><dd>{Math.round(r.trip)} ms{r.slow > r.trip * 2 ? `, sometimes ${Math.round(r.slow)} ms` : ''}</dd>
          <dt>Phones on the live line</dt><dd>{r.up} of {N}</dd>
          <dt>Phones turned the page late by</dt><dd>{r.late < 20 ? 'nothing' : `${Math.round(r.late)} ms at most, for 19 out of 20`}</dd>
          <dt>Messages sent twice</dt><dd>{r.lost}</dd>
        </dl>
      </section>}
      <section className={s.card}>
        <h2>TV and sound</h2>
        <p>Drag this window to the TV first. Press the button: you should hear a bell from the TV, not from the laptop.</p>
        <button className={s.soft} onClick={async () => { await sound.unlock(); void sound.say('/sound/fx/bell.mp3') }}>Play a sound</button>
        <p>All four corners below must be visible on the TV. If they are cut off, change the picture size on the TV to “Just scan”, “Screen fit” or “1:1”.</p>
        <button className={s.soft} onClick={() => void document.getElementById('corners')?.requestFullscreen()}>Show the corners</button>
        <div id="corners" className={s.corners}><i /><i /><i /><i /><b>Do you see four amber corners?<br />Press Esc to go back.</b></div>
      </section>
    </main>
  )
}
