'use client'
/** The first page on the laptop: what to check before the party, and the button that opens the show. */
import { useEffect, useState } from 'react'
import { api } from '../live/client'
import { BackdropHost, Backdrop, Board, Knit, ready, Rope, useArt } from '../snow'
import w from '../snow/snow.module.css'
import { sound } from '../sound'
import { partyMidnight, useStageFit, wakeUp } from './stage'
import s from './gate.module.css'

const LIST = [
  ['cable', 'Connect the laptop to the TV with a cable'],
  ['power', 'Plug the laptop into the wall'],
  ['sleep', 'Tell the laptop never to sleep tonight'],
  ['loud', 'Turn the TV up, then try the sound'],
  ['wifi', 'Check that the internet works in the living room'],
] as const
const KEY = 'show-checklist'

export function Gate({ onOpen }: { onOpen: (pass: string) => void }) {
  const ref = useStageFit()
  const [busy, setBusy] = useState<'show' | 'rehearsal' | null>(null), [err, setErr] = useState<string | null>(null), [left, setLeft] = useState(''), on = useArt('wide', 'plank', 'panel', 'arrow', 'stitch0', 'stitch1', 'stitch2')
  const [done, setDone] = useState<string[]>([])
  const [again, setAgain] = useState(false), [code, setCode] = useState(''), [pin, setPin] = useState(''), [no, setNo] = useState<string | null>(null)
  useEffect(() => { void ready(); try { const k = JSON.parse(localStorage.getItem(KEY) ?? '{}'); if (Date.now() - k.at < 20 * 3600_000) setDone(k.done) } catch { /* start with an empty list */ } }, [])
  useEffect(() => { const f = () => { const m = Math.round((partyMidnight(Date.now()) - Date.now()) / 60_000); setLeft(m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`) }; f(); const t = setInterval(f, 20_000); return () => clearInterval(t) }, [])
  const tick = (k: string, set?: boolean) => setDone(d => { const n = set || !d.includes(k) ? [...new Set([...d, k])] : d.filter(x => x !== k); try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), done: n })) } catch { /* private window */ } return n })
  const open = async (rehearsal: boolean) => {
    setBusy(rehearsal ? 'rehearsal' : 'show'); setErr(null)
    void wakeUp()
    try { const r = await api('create', { rehearsal }, 10_000); onOpen(r.pass) } catch (e) { setErr((e as Error).message); setBusy(null) }
  }
  /** another laptop takes over a show that is already running */
  const carryOn = async () => {
    setNo(null); void wakeUp()
    try { const r = await api('tv', { code, pin }, 10_000); onOpen(r.pass) } catch (e) { setNo((e as Error).message) }
  }
  const ring = async () => { await sound.unlock(); void sound.say('/sound/fx/tada.mp3'); tick('loud', true) }
  return (
    <main className={s.gate}>
      <div ref={ref} className={s.stage} data-on={on}>
        <BackdropHost fallback="wide">
          <Backdrop n="wide" dim={0.12} />
          <div className={w.swing} style={{ position: 'absolute', left: 60, top: 0, width: 860, height: 380, transformOrigin: '50% -160px' }}>
            <Rope x={140} y2={90} /><Rope x={720} y2={90} /><Knit lines={['The Countdown', 'Show']} w={860} h={290} fringe={38} trim="#ffc24d" x={0} y={62} />
          </div>
          <button type="button" className={s.go} style={{ left: 60, top: 410 }} disabled={!!busy} onClick={() => void open(false)}><Board kind="arrow" w={860} h={210} font="display" size={84} tone="amber" lines={1}>{busy === 'show' ? 'Opening…' : "Start tonight's show"}</Board></button>
          <button type="button" className={s.go} style={{ left: 60, top: 640 }} disabled={!!busy} onClick={() => void open(true)}><Board kind="arrow" w={860} h={160} size={56} lines={1}>{busy === 'rehearsal' ? 'Opening…' : 'Rehearse with pretend guests'}</Board></button>
          <Board kind="plank" x={60} y={860} w={860} h={150} size={52} lines={2}>{err ?? <>The New Year starts in <span style={{ color: 'var(--amber)' }}>{left}</span></>}</Board>
          <button type="button" className={s.link} onClick={() => setAgain(a => !a)}>{again ? 'Back to the list' : 'Continue a show from another laptop'}</button>
          <Board kind="panel" className={w.up} x={990} y={44} w={870} h={1000} fit={false}>
            {again ? <form className={s.list} onSubmit={e => { e.preventDefault(); void carryOn() }}>
              <h1>Continue a show</h1>
              <p>Points, teams and answers are all safe. On the host's phone press Host, then Evening, and look for "If the laptop dies".</p>
              <div className={s.fields}>
                <label>Four letters<input autoFocus autoComplete="off" spellCheck={false} maxLength={4} value={code} onChange={e => setCode(e.target.value.replace(/[^a-z]/gi, '').toUpperCase())} /></label>
                <label>Four numbers<input inputMode="numeric" autoComplete="off" maxLength={4} value={pin} onChange={e => setPin(e.target.value.replace(/\D/g, ''))} /></label>
              </div>
              <button type="submit" disabled={code.length < 4 || pin.length < 4} style={{ marginLeft: 0 }}>Carry on here</button>
              {no && <p role="alert" style={{ color: '#ffb3a0' }}>{no}</p>}
            </form> : <div className={s.list}>
              <h1>Before the party</h1>
              {LIST.map(([k, t]) => <label key={k}><input type="checkbox" checked={done.includes(k)} onChange={() => tick(k)} /><i aria-hidden><svg viewBox="0 0 24 24"><path d="M5 12.5l5 5 9-11" /></svg></i><span>{t}</span></label>)}
              <button type="button" onClick={() => void ring()}>Try the sound</button>
              <p>This page belongs on the TV. The phones join by scanning the code that comes next.</p>
            </div>}
          </Board>
        </BackdropHost>
      </div>
    </main>
  )
}
