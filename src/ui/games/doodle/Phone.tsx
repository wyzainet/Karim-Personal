'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { PublicPlayer } from '@/engine/types'
import { useBeat, useClient, useOpen, usePeople, usePhone } from '../../live/useShow'
import { Btn, Face, TimerBar } from '../../kit'
import { Ask, Choices, Locked, LookUp, Result, Sheet, useNote, Waiting, whyNot } from '../../phone/parts'
import f from '../../phone/phone.module.css'
import { draftOf, recover, useSaver, type Draft } from './draft'
import { Drawing } from './Drawing'
import { Pad } from './Pad'
import s from './pad.module.css'

interface Paper { id: string; kind: 'cat' | 'scene' | 'portrait'; text?: string; who?: string; idea?: string; extra?: true; late?: string }
type Card = { id: string; text?: string; who?: string }
interface Data {
  step: 'draw' | 'cats' | 'guess' | 'reveal' | 'vote' | 'crown' | 'gift'; round: 0 | 1 | 2; kind: 'scene' | 'portrait'
  paper: Paper | null
  i: number; choices?: string[]; yours?: boolean; id?: string; text?: string; who?: string
  wall: Card[]; own: string[] | string
  gift: { id: string; by: string } | null
}

export function Phone() {
  const { view } = usePhone()
  const d = view!.data as unknown as Data
  if (d.step === 'draw') return <Draw d={d} />
  if (d.step === 'guess') return d.yours ? <Mine d={d} /> : <Guess d={d} />
  if (d.step === 'vote') return <Vote d={d} />
  if (d.step === 'gift') return <Gift d={d} />
  return <Result />
}

// ---------- drawing ----------
function Draw({ d }: { d: Data }) {
  const { view, live, sent } = usePhone(), c = useClient(), who = usePeople(), open = useOpen(), p = view!.phase
  const begun = useBeat(p.opensAt - p.startsAt), over = useBeat(p.endsAt === null ? 1e12 : p.endsAt - p.startsAt)
  const save = useSaver(d.paper?.id), paper = d.paper
  const [note, say] = useNote(), [busy, setBusy] = useState(false)
  // came in while the others were drawing: ask for a sheet of paper, again if the first try got lost
  const [ask, again] = useState(0)
  useEffect(() => {
    if (paper || !open) return
    let t: ReturnType<typeof setTimeout>
    void c.send('paper', true).then(r => { if (r.result !== 'ok') t = setTimeout(() => again(x => x + 1), 1500) })
    return () => clearTimeout(t)
  }, [!paper, open, c, ask]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!paper) return over ? <Waiting text="The paper is all gone" sub="You are in for the next one. Look at the TV." /> : <Waiting text="Finding you some paper…" />
  const face = who(paper.who), what = paper.kind === 'portrait' ? face?.name ?? 'your person' : paper.text ?? 'A cat'
  if (!begun) return <Mission paper={paper} what={what} face={face} />
  const finished = sent.a === true && sent.again !== true, mine = draftOf(paper.id)
  const done = async () => {
    setBusy(true); navigator.vibrate?.(15)
    const kept = await save()
    const r = sent.a === true ? await c.send('again', false) : await c.send('a', true)
    setBusy(false)
    if (r.result !== 'ok') say(whyNot(r)); else if (!kept) say('Still saving your drawing…')
  }
  const more = async () => { const r = await c.send('again', true); if (r.result !== 'ok') say(whyNot(r)) }
  const help = live.help as PublicPlayer | null | undefined
  const take = async () => {
    setBusy(true); await save()
    const r = await c.send('paper', true)
    if (r.result === 'ok') await c.send('again', true); else say(whyNot(r))
    setBusy(false)
  }
  if (finished) return (
    <>
      <div className={f.bar}><TimerBar /></div>
      <div className={f.center}>
        <span className={s.leaf} style={{ width: help && !over ? 'min(27vw, 15vh)' : 'min(50vw, 30vh)' }}><Own d={mine} saved={sent.d !== undefined} /></span>
        {help && !over ? <>
          <div style={{ paddingTop: 4 }}><Face p={help} size={92} teams={view!.teams} mood="wow" /></div>
          <div className={f.big} style={{ fontSize: '1.6rem' }}>Nobody is drawing {help.name}!</div>
          <Btn kind="main" disabled={busy} onClick={take}>{`I'll draw ${help.name}`}</Btn>
        </> : <><div className={f.big}>{DONE[mine.s.length % DONE.length]}</div><p className={f.small}>Hide your phone. Look innocent.</p></>}
        <Btn kind="soft" disabled={busy || over} onClick={more}>Draw some more</Btn>
      </div>
      {note}
    </>
  )
  return (
    <>
      <div className={f.bar}><TimerBar /></div>
      <div className={s.job} data-face={face ? true : undefined}>
        {face && <Face p={face} size={54} teams={view!.teams} />}
        <p>{paper.extra ? 'One more! Draw ' : paper.late && !face ? 'Late, but here. Draw: ' : 'Draw '}<b>{face || paper.kind === 'cat' ? lower(what, !!face) : what}</b>{paper.idea && <small>Stuck? Try {paper.idea}.</small>}</p>
      </div>
      <Pad key={paper.id} id={paper.id} over={over} busy={busy} reloaded={sent.d !== undefined} onDone={done} />
      {note}
    </>
  )
}
/** My own drawing, straight from this phone; after a reload it comes back from the show. */
function Own({ d, saved }: { d: Draft; saved: boolean }) {
  const [, poke] = useState(0), strokes = useMemo(() => d.s.slice(), [d, d.v, d.s.length])
  useEffect(() => { if (saved) void recover(d, () => poke(x => x + 1)) }, [d, saved])
  return <Drawing strokes={strokes} label="Your drawing" />
}
const lower = (t: string, name: boolean) => (name ? t : t.charAt(0).toLowerCase() + t.slice(1))
const DONE = ['The museum will call you.', 'Teta would hang this on the fridge.', 'Beautiful. Or something like it.', 'We have never seen anything like it.']

/** The first seconds: what to draw, big, while the host is still talking. */
function Mission({ paper, what, face }: { paper: Paper; what: string; face?: PublicPlayer }) {
  const { view } = usePhone()
  return (
    <div className={f.center}>
      <p className={f.small}>{paper.kind === 'cat' ? 'Just for practice, draw' : 'Tell nobody. Draw'}</p>
      {face && <Face p={face} size={150} teams={view!.teams} />}
      <div className={f.huge} style={{ color: 'var(--amber)', fontSize: what.length > 24 ? '2.2rem' : what.length > 12 ? '2.5rem' : undefined, overflowWrap: 'anywhere' }}>{what}</div>
      <p className={f.small}>{face ? 'Have a good look. They are in this room.' : paper.kind === 'cat' ? 'You have fifteen seconds.' : 'No letters and no words on the paper.'}</p>
    </div>
  )
}

// ---------- guessing ----------
function Guess({ d }: { d: Data }) {
  const { view, sent } = usePhone(), c = useClient(), who = usePeople()
  const options = d.choices!.map((x, i) => {
    const p = d.kind === 'portrait' ? who(x) : undefined
    return { id: String(i), label: d.kind === 'portrait' ? <span style={{ display: 'flex', alignItems: 'center', gap: 12 }}>{p && <Face p={p} size={46} teams={view!.teams} />}<span>{p ? (p.id === view!.me.id ? `${p.name} (you)` : p.name) : 'Somebody'}</span></span> : x }
  })
  return <Ask q={d.kind === 'portrait' ? 'Who is this meant to be?' : 'What is this meant to be?'} hint="The drawing is on the TV."><Choices options={options} mine={sent.a === undefined ? undefined : String(sent.a)} onPick={id => c.send('a', Number(id))} locked="Locked in. Whisper nothing." /></Ask>
}
/** The artist's phone, while the family is guessing. */
function Mine({ d }: { d: Data }) {
  const who = usePeople(), p = who(d.who)
  return (
    <Locked title="It's yours. Keep a straight face.">
      <span className={s.leaf} style={{ width: 'min(46vw, 27vh)' }}><Drawing id={d.id} label="Your drawing" /></span>
      <p className={f.small}>{p ? `Only you know that this is ${p.name}.` : `Only you know: ${d.text}.`}</p>
    </Locked>
  )
}

// ---------- the vote ----------
/** Loads its drawing when it comes near the screen, so forty of them don't all rush in at once. */
function Leaf({ id, label, children }: { id: string; label: string; children?: React.ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null), [near, set] = useState(false)
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') { set(true); return }
    const o = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { set(true); o.disconnect() } }, { rootMargin: '260px' })
    o.observe(ref.current!)
    return () => o.disconnect()
  }, [])
  return <span ref={ref} className={s.leaf}>{near && <Drawing id={id} label={label} />}{children}</span>
}
function Vote({ d }: { d: Data }) {
  const { sent } = usePhone(), c = useClient(), who = usePeople(), open = useOpen()
  const [sel, setSel] = useState<string | null>(null), [seen, setSeen] = useState<Record<string, true>>({}), [note, say] = useNote()
  const words = (x: Card) => x.text ?? who(x.who)?.name ?? 'Somebody', faces = d.kind === 'portrait'
  // my own is last, so the first thing I see is something I can vote for
  const own = d.own as string[], wall = useMemo(() => [...d.wall.filter(x => !own.includes(x.id)), ...d.wall.filter(x => own.includes(x.id))], [d.wall]) // eslint-disable-line react-hooks/exhaustive-deps
  const mine = d.wall.find(x => x.id === sent.a)
  if (mine) return <Locked title="Your vote is in!"><span className={s.leaf} style={{ width: 'min(46vw, 28vh)' }}><Drawing id={mine.id} label={words(mine)} /></span><p className={f.small}>{words(mine)}</p></Locked>
  const big = d.wall.find(x => x.id === sel)
  const vote = async () => { navigator.vibrate?.([18, 40, 30]); const r = await c.send('a', big!.id); setSel(null); if (r.result !== 'ok') say(whyNot(r)) }
  return (
    <>
      <Ask q={faces ? 'Which portrait is the masterpiece?' : 'Which one is the biggest disaster?'} hint="Tap one to see it bigger.">
        <div className={s.wall} data-few={wall.length <= 4 || undefined}>
          {wall.map(x => {
            const me = own.includes(x.id)
            return <button key={x.id} type="button" disabled={me} data-seen={seen[x.id]} aria-label={me ? 'Your own drawing' : words(x)} onClick={() => { setSel(x.id); setSeen(o => ({ ...o, [x.id]: true })) }}><Leaf id={x.id} label={words(x)}>{me && <span className={s.yours}>Yours</span>}</Leaf>{faces && <span>{words(x)}</span>}</button>
          })}
        </div>
      </Ask>
      {big && <Sheet title={words(big)} onClose={() => setSel(null)} tall><div className={s.look}><span className={s.leaf}><Drawing id={big.id} label={words(big)} /></span><Btn kind="main" disabled={!open} onClick={vote}>{faces ? 'This is the masterpiece' : 'This is the disaster'}</Btn></div></Sheet>}
      {note}
    </>
  )
}

// ---------- the present ----------
function Gift({ d }: { d: Data }) {
  const { view, sent } = usePhone(), c = useClient(), who = usePeople(), [note, say] = useNote()
  const g = d.gift, by = who(g?.by), hidden = sent.private === true
  if (!g) return typeof d.own === 'string'
    ? <div className={f.center}><div className={f.big}>You were too fast to be drawn</div><span className={s.leaf} style={{ width: 'min(52vw, 32vh)' }}><Drawing id={d.own} label="Your drawing" /></span><p className={f.small}>Keep this one instead. You drew it yourself.</p></div>
    : <LookUp text="Look up!" sub="The whole family is on the wall." />
  const flip = async () => { navigator.vibrate?.(12); const r = await c.send('private', !hidden); if (r.result !== 'ok') say(whyNot(r)) }
  return (
    <>
      <div className={f.center} style={{ gap: 9 }}>
        <div className={f.big} style={{ fontSize: '1.62rem' }}>Hold it up next to your face!</div>
        <span className={s.leaf} style={{ width: 'min(74vw, 38vh)' }}><Drawing id={g.id} label="You, drawn by your family" /></span>
        <p className={f.small} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>{by && <Face p={by} size={34} teams={view!.teams} />}<span>{by ? `You, by ${by.name}` : 'This is you'}</span></p>
      </div>
      <button type="button" role="switch" aria-checked={hidden} className={s.switch} onClick={flip}><i aria-hidden /><span>Keep this one private<small>{hidden ? "It stays off tonight's page." : "It goes on tonight's page."}</small></span></button>
      {note}
    </>
  )
}
