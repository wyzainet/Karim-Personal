'use client'
import { useMemo } from 'react'
import { makeRng } from '@/engine/rng'
import { useBeat, usePeople, useTv } from '../../live/useShow'
import { Face } from '../../kit'
import { sound } from '../../sound/sound'
import { Clock, Confetti, CrowdStrip, Question, useCues, useStart } from '../../tv/parts'
import s from '../../tv/tv.module.css'

const SPEECH: Record<string, string> = { defend: 'I can explain!', guilty: 'Guilty. No regrets.', recount: 'I demand a recount!' }

export function Tv() {
  const { view } = useTv()
  const d = view!.data as any
  const top = `Question ${d.i + 1} of ${d.n}`
  if (d.step === 'vote') return (
    <div className={s.scene}><div style={{ flex: 1, display: 'grid', placeItems: 'center', padding: '110px 0 250px' }}><Question top={top} size={d.text.length > 60 ? 84 : 100}>{`Who is most likely to ${d.text}?`}</Question></div><Clock /><Look /><CrowdStrip /></div>
  )
  return d.step === 'reveal' ? <Reveal key={d.i} d={d} top={top} /> : <Speech d={d} top={top} />
}

function Look() {
  const at = useStart()
  useCues([[0, () => sound.fx('slam')], [100, () => sound.music('sneaky')]])
  return <div className={`${s.fade} ${s.display} ${s.shade}`} style={{ ...at(900), position: 'absolute', left: 60, top: 88, fontSize: 56 }}>Vote on your phone</div>
}

type Place = { votes: number; ids: string[]; pays: number }

/** Crown Drop: third and second place climb, the light skims the wrong faces, then the crown lands. */
function Reveal({ d, top }: { d: any; top: string }) {
  const places = d.places as Place[]
  return (
    <div className={s.scene}>
      <Question top={top} size={52}>{`Most likely to ${d.text}`}</Question>
      {places.length ? <Drop d={d} places={places} /> : <Nobody />}
    </div>
  )
}

/** Every vote went to a different person. */
function Nobody() {
  const at = useStart()
  useCues([[0, () => { sound.music(null, { fadeMs: 200 }); sound.fx('drumroll') }], [900, () => { sound.fx('slam'); sound.fx('wahwah') }]])
  return (
    <div className={s.center} style={{ display: 'flex', flex: 1, flexDirection: 'column', gap: 24 }}>
      <div className={`${s.display} ${s.shade} ${s.slam}`} style={{ ...at(900), fontSize: 170 }}>Nobody agrees!</div>
      <div className={s.up} style={{ ...at(1500), fontSize: 50, fontWeight: 750, textShadow: '0 3px 14px var(--night)' }}>Not one person got two votes, so no points this time.</div>
    </div>
  )
}

const VotesLabel = ({ p }: { p: Place }) => <>{p.votes} votes{p.ids.length > 1 ? ' each' : ''}</>

/** Up to three faces share a place on screen; the rest become "+4". */
function Faces({ p, size, font }: { p: Place; size: number; font: number }) {
  const who = usePeople()
  const { view } = useTv()
  const more = p.ids.length - 3
  return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'end', gap: 18 }}>
      {p.ids.slice(0, 3).map(id => { const g = who(id); return g && <div key={id} style={{ textAlign: 'center' }}><Face p={g} size={size} teams={view!.teams} big /><div style={{ fontWeight: 750, fontSize: font, whiteSpace: 'nowrap' }}>{g.name}</div></div> })}
      {more > 0 && <div className={s.display} style={{ fontSize: font * 1.4, paddingBottom: size / 2 }}>+{more}</div>}
    </div>
  )
}

function Drop({ d, places }: { d: any; places: Place[] }) {
  const at = useStart()
  const who = usePeople()
  const { view } = useTv()
  const first = places[0]!, rest = places.slice(1).reverse()
  const crowned = first.ids
  const tease = useMemo(() => makeRng(1, view!.phase.id).shuffle(view!.people.filter(p => !crowned.includes(p.id))).slice(0, 5), [view!.phase.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const skim = useBeat(2400), dark = useBeat(3900), hit = useBeat(4050), crown = useBeat(4450)
  useCues([
    [0, () => { sound.music(null, { fadeMs: 200 }); sound.fx('whoosh') }], ...rest.map((_, i) => [300 + i * 1000, () => sound.fx('slideUp', { pitch: i * 3 })] as [number, () => void]), [2350, () => sound.fx('drumroll')],
    ...tease.map((_, i) => [2400 + i * 280, () => sound.fx('tick', { gain: 0.5 })] as [number, () => void]),
    [4050, () => sound.fx('slam')], [4430, () => sound.fx('boing')], [4500, () => { sound.fx('tada'); sound.fx('cheer') }], [6200, () => sound.fx('laugh')],
  ])
  const shown = crowned.slice(0, 3)
  const size = shown.length === 1 ? 380 : shown.length === 2 ? 290 : 230
  return (
    <>
      {!skim && <div style={{ position: 'absolute', left: 0, right: 0, bottom: 110, display: 'flex', justifyContent: 'center', gap: 110, alignItems: 'end' }}>
        {rest.map((p, i) => <div key={p.pays} className={s.up} style={{ ...at(300 + i * 1000), textAlign: 'center' }}><Faces p={p} size={p.ids.length > 1 ? 170 : 230} font={44} /><div className={s.panel} style={{ padding: '14px 44px', borderRadius: 24, marginTop: 12, height: 90 + i * 70, display: 'grid', placeItems: 'center', fontSize: 44, fontWeight: 750 }}><VotesLabel p={p} /></div></div>)}
      </div>}
      {skim && !dark && <div style={{ position: 'absolute', left: 0, right: 0, top: 430, height: 420 }}>
        {tease.map((p, i) => <div key={p.id} style={{ position: 'absolute', left: 960 - 190, animation: 'skim 280ms linear both', animationDelay: at(2400 + i * 280)['--d' as keyof object], opacity: 0 }}><Face p={p} size={380} teams={view!.teams} big /></div>)}
        <style>{'@keyframes skim{0%{opacity:0;transform:translateX(160px)}20%,80%{opacity:1;transform:none}100%{opacity:0;transform:translateX(-160px)}}'}</style>
      </div>}
      {hit && <>
        {crown && <Confetti y={620} />}
        {/* second place on the left, third on the right, the crown in the middle */}
        {rest.map(p => <div key={p.pays} className={s.up} style={{ ...at(5400), position: 'absolute', bottom: 210, width: 470, [p === places[1] ? 'left' : 'right']: 40, textAlign: 'center' }}><Faces p={p} size={p.ids.length > 1 ? 112 : 170} font={32} /><div style={{ fontSize: 36, fontWeight: 750, marginTop: 6, textShadow: '0 2px 10px var(--night)' }}><VotesLabel p={p} />, <span style={{ color: 'var(--accent)' }}>+{p.pays}</span></div></div>)}
        <div style={{ position: 'absolute', left: 480, right: 480, bottom: 210, display: 'flex', justifyContent: 'center', alignItems: 'end', gap: 30 }}>
          {shown.map(id => { const p = who(id); return p && <div key={id} className={s.slam} style={{ textAlign: 'center', ...at(4050) }}><div key={String(crown)} className={crown ? s.squash : undefined}><Face p={p} size={size} crowned={crown} teams={view!.teams} big /></div><div className={`${s.display} ${s.shade}`} style={{ fontSize: shown.length === 1 ? 96 : 56, whiteSpace: 'nowrap' }}>{p.name}</div></div> })}
          {crowned.length > 3 && <div className={`${s.display} ${s.shade}`} style={{ fontSize: 80, paddingBottom: 130 }}>+{crowned.length - 3}</div>}
        </div>
        <div className={s.up} style={{ ...at(5000), position: 'absolute', left: 60, right: 60, bottom: 50, textAlign: 'center', fontSize: 50, fontWeight: 750, textShadow: '0 3px 14px var(--night)' }}><VotesLabel p={first} />, <span style={{ color: 'var(--accent)' }}>+{first.pays} for everyone who guessed it</span><br />{d.crown}</div>
      </>}
    </>
  )
}

function Speech({ d, top }: { d: any; top: string }) {
  const who = usePeople()
  const { view } = useTv()
  const ps = (d.crowned as string[]).map(id => who(id)).filter(p => !!p)
  useCues([[0, () => sound.music('sneaky')]])
  useCues(d.speech ? [[0, () => {}]] : [], d.speech ?? '')
  return (
    <div className={s.scene}>
      <Question top={top} size={52}>{`Most likely to ${d.text}`}</Question>
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 70 }}>
        {ps.map(p => <div key={p.id} style={{ textAlign: 'center' }}><div className={s.bob}><Face p={p} size={ps.length > 1 ? 280 : 420} crowned teams={view!.teams} mood="smug" big /></div><div className={`${s.display} ${s.shade}`} style={{ fontSize: 84 }}>{p.name}</div></div>)}
        <div key={d.speech ?? 'wait'} className={s.pop} style={{ background: '#fff', color: 'var(--ink)', borderRadius: 50, padding: '46px 60px', fontFamily: 'var(--display)', fontSize: d.speech ? 92 : 64, maxWidth: 760, lineHeight: 1.05 }}>{d.speech ? SPEECH[d.speech] : ps.length > 1 ? 'Any last words, you lot?' : 'What do you have to say for yourself?'}</div>
      </div>
      <CrowdStrip label={false} />
    </div>
  )
}
