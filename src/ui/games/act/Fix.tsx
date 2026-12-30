'use client'
import { useState } from 'react'
import { DONE, recapBeat, type Hit } from '@/engine/games/act/state'
import { useBeats, useClient, usePhone } from '../../live/useShow'
import { useNote, whyNot } from '../../phone/parts'
import s from '../../phone/phone.module.css'
import { WHY, words, type Data } from './words'
import css from './phone.module.css'

/** The host's list after a turn: tap a word to switch it between counted and not counted. The points come after this screen. */
export function Fix({ d }: { d: Data }) {
  const { view } = usePhone()
  const c = useClient()
  const [note, say] = useNote()
  // what was tapped shows at once; the server's list takes over when it arrives
  const [mine, set] = useState<Record<number, boolean>>({})
  const log = d.log as { word: string; hit: Hit }[], seen = useBeats(log.map((_, i) => recapBeat(i))), team = view!.teams[d.team]!.name
  const tap = async (i: number, got: boolean) => {
    set(m => ({ ...m, [i]: got })); navigator.vibrate?.(15)
    const r = await c.send('fix', { turn: d.turn, word: i, got })
    set(m => { const { [i]: _, ...rest } = m; return rest })
    if (r.result !== 'ok' && r.message !== DONE) say(whyNot(r))
  }
  const on = (i: number) => mine[i] ?? log[i]!.hit === 'got'
  return (
    <>
      <div className={s.ask}><h1 className={s.q}>{words(log.filter((_, i) => on(i)).length)} for {team}</h1><p className={s.hint}>{log.length ? 'Something wrong? Tap a word to change it.' : 'Nothing to count this time.'}</p></div>
      <div className={`${s.scroll} ${css.fixes}`}>{log.map((w, i) => i < seen && <button key={i} type="button" aria-pressed={on(i)} onClick={() => void tap(i, !on(i))}><i>{on(i) ? '✓' : '✗'}</i><span>{w.word}</span>{!on(i) && <small>{WHY[w.hit] || 'taken back'}</small>}</button>)}</div>
      {note}
    </>
  )
}
