'use client'
import { useState } from 'react'
import { useBeat, useClient, useOpen, usePeople, usePhone } from '../../live/useShow'
import { Btn, Face, PersonPicker } from '../../kit'
import { Ask, Locked, LookUp, Points, useNote, whyNot } from '../../phone/parts'
import s from '../../phone/phone.module.css'

const SPEECH = [{ id: 'defend', t: 'I defend myself' }, { id: 'guilty', t: 'Guilty. No regrets' }, { id: 'recount', t: 'I demand a recount' }]

export function Phone() {
  const { view, sent } = usePhone()
  const c = useClient()
  const open = useOpen()
  const who = usePeople()
  const [note, say] = useNote()
  const [busy, setBusy] = useState(false)
  const speechOpen = useBeat(1200)
  const d = view!.data as any
  if (d.step === 'vote') {
    const mine = sent.a as string | undefined
    if (mine) return <><Locked title={mine === view!.me.id ? 'You voted for yourself. Brave.' : <>You picked {who(mine)?.name}</>}>{who(mine) && <Face p={who(mine)!} size={130} teams={view!.teams} />}<p className={s.small}>Now look innocent.</p></Locked>{note}</>
    return (
      <Ask q={<>Who is most likely to {d.text}?</>}>
        <PersonPicker people={view!.people} disabled={!open} verb={n => `Vote for ${n}`} onPick={async id => { navigator.vibrate?.(15); const r = await c.send('a', id); if (r.result !== 'ok') say(whyNot(r)) }} />
        {note}
      </Ask>
    )
  }
  const crowned: string[] = d.crowned ?? []
  if (d.step === 'speech' && d.iAmCrowned) {
    return (
      <div className={s.center}>
        <Face p={view!.me} size={130} crowned teams={view!.teams} />
        {d.speech ? <div className={s.big}>{SPEECH.find(x => x.id === d.speech)?.t}!</div> : (
          <><div className={s.big}>What do you say to the family?</div>
            <div className={s.stack} style={{ width: '100%' }}>{SPEECH.map(x => <Btn key={x.id} kind="main" disabled={busy || !speechOpen} onClick={async () => { setBusy(true); await c.send('speech', x.id); setBusy(false) }}>{x.t}</Btn>)}</div></>
        )}
      </div>
    )
  }
  return (
    <LookUp>
      {d.iAmCrowned ? <><Face p={view!.me} size={130} crowned teams={view!.teams} /><div className={s.big}>{d.votesForMe} {d.votesForMe === 1 ? 'vote says' : 'votes say'} it's you</div></>
        : d.points > 0 ? <div className={s.big}>You read this family well</div>
          : !crowned.length ? <div className={s.big}>Nobody agrees on this one</div> : <div className={s.big}>{crowned.length > 1 ? 'The family picked other people' : `The family picked ${who(crowned[0])?.name ?? 'someone else'}`}</div>}
      {d.points > 0 && <Points n={d.points} />}
      {!d.iAmCrowned && crowned.length > 0 && d.votesForMe > 0 && <p className={s.small}>{d.votesForMe === 1 ? 'One person' : `${d.votesForMe} people`} picked you, by the way.</p>}
    </LookUp>
  )
}
