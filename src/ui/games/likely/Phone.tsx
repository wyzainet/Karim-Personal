'use client'
import { useState } from 'react'
import type { PublicPlayer } from '@/engine/types'
import { useBeat, useClient, useOpen, usePeople, usePhone } from '../../live/useShow'
import { Btn, Face, PersonPicker } from '../../kit'
import { Ask, Locked, LookUp, Result, useNote, whyNot } from '../../phone/parts'
import s from '../../phone/phone.module.css'

interface Data {
  step: 'vote' | 'reveal' | 'speech'; i: number; text: string
  crowned?: string[]; iAmCrowned?: boolean
  /** three things to say for yourself, and the one you said */
  replies?: string[]; said?: string | null
  also?: string
}

/** Said after voting. A different one every round. */
const QUIET = ['Now look innocent.', "Don't look at them now.", 'They will never know. Unless you laugh.', 'Keep a straight face.', 'Whistle. Look at the ceiling.', 'If they ask, it was somebody else.', 'The snowman keeps secrets.', 'No smiling. They can tell.']
const MYSELF = ['Honest. We like that.', 'Brave. Very brave.', 'You know yourself well.', 'Somebody had to say it.']

export function Phone() {
  const { view } = usePhone()
  const d = view!.data as unknown as Data
  if (d.step === 'vote') return <Vote d={d} />
  if (d.step === 'speech') return d.iAmCrowned ? <Speak d={d} /> : <Listen d={d} />
  return <Result>{d.also && <p className={s.small}>{d.also}</p>}</Result>
}

function Vote({ d }: { d: Data }) {
  const { view, sent } = usePhone()
  const c = useClient(), open = useOpen(), who = usePeople()
  const [note, say] = useNote()
  const mine = who(sent.a as string | undefined)
  if (mine) {
    const self = mine.id === view!.me.id
    return (
      <Locked title={self ? 'You picked yourself.' : `You picked ${mine.name}.`}>
        <Face p={mine} size={150} teams={view!.teams} mood={self ? 'smug' : 'happy'} />
        <p className={s.small}>{(self ? MYSELF : QUIET)[d.i % (self ? MYSELF : QUIET).length]}</p>
      </Locked>
    )
  }
  const vote = async (id: string) => {
    navigator.vibrate?.([18, 40, 30])
    const r = await c.send('a', id)
    if (r.result !== 'ok') say(whyNot(r))
  }
  return <Ask q={`Who is most likely to ${d.text}?`}><PersonPicker people={view!.people} disabled={!open} verb={n => `Vote for ${n}`} onPick={vote} />{note}</Ask>
}

/** For the one with the hat: three things to say, and the TV says it for them. */
function Speak({ d }: { d: Data }) {
  const { view } = usePhone()
  const c = useClient()
  const [busy, setBusy] = useState(false)
  const [note, tell] = useNote()
  // the buttons wait a moment, so a tap meant for the screen before doesn't choose for you
  const open = useBeat(700)
  const speak = async (i: number) => {
    setBusy(true); navigator.vibrate?.([20, 40, 60])
    const r = await c.send('speech', i)
    if (r.result !== 'ok') { tell(whyNot(r)); setBusy(false) }
  }
  return (
    <div className={s.center}>
      <Hatted p={view!.me} size={d.said ? 140 : 88} />
      {d.said ? <><div className={s.big}>{d.said}</div><p className={s.small}>Look up! The whole family heard that.</p></> : (
        <>
          <div className={s.big}>What do you say to the family?</div>
          <div className={s.stack} style={{ width: '100%' }}>{d.replies?.map((t, i) => <Btn key={t} kind={(['main', 'soft', undefined] as const)[i]} disabled={busy || !open} onClick={() => speak(i)}>{t}</Btn>)}</div>
        </>
      )}
      {note}
    </div>
  )
}

function Listen({ d }: { d: Data }) {
  const who = usePeople()
  const ps = (d.crowned ?? []).map(who).filter((p): p is PublicPlayer => !!p)
  return (
    <LookUp>
      <div style={{ display: 'flex', justifyContent: 'center', gap: 14 }}>{ps.map(p => <Hatted key={p.id} p={p} size={ps.length > 1 ? 84 : 128} />)}</div>
      <div className={s.big}>{ps.length === 1 ? <>{ps[0]!.name}<br />has something to say</> : 'They have something to say'}</div>
      <p className={s.small}>Look up!</p>
    </LookUp>
  )
}

/** The hat sticks out above the face, so it gets its own room. */
function Hatted({ p, size }: { p: PublicPlayer; size: number }) {
  const { view } = usePhone()
  return <div style={{ paddingTop: size * 0.58, lineHeight: 0 }}><Face p={p} size={size} teams={view!.teams} crowned mood="smug" /></div>
}
