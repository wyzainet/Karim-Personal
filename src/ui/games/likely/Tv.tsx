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
    <div className={s.scene}><Question top={top}>{`Who is most likely to ${d.text}?`}</Question><Clock /><Look /><CrowdStrip /></div>
  )
  return d.step === 'reveal' ? <Reveal key={d.i} d={d} top={top} /> : <Speech d={d} top={top} />
}

/** While everyone votes, a spotlight wanders along the suspects. */
function Look() {
  const at = useStart()
  useCues([[0, () => sound.fx('slam')], [100, () => sound.music('sneaky')]])
  return <div className={`${s.fade} ${s.display} ${s.shade}`} style={{ ...at(900), position: 'absolute', left: 0, right: 0, top: 520, textAlign: 'center', fontSize: 64 }}>Vote on your phone</div>
}

/** Crown Drop: the runners-up climb, the light skims the wrong faces, then the crown lands. */
function Reveal({ d, top }: { d: any; top: string }) {
  const at = useStart()
  const who = usePeople()
  const { view } = useTv()
  const crowned: string[] = d.crowned
  const rest = (d.tally as { id: string; votes: number }[]).filter(t => !crowned.includes(t.id)).slice(0, 2).reverse()
  const votes = d.tally[0]?.votes ?? 0
  const tease = useMemo(() => makeRng(1, view!.phase.id).shuffle(view!.people.filter(p => !crowned.includes(p.id))).slice(0, 5), [view!.phase.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const skim = useBeat(2400), dark = useBeat(3900), hit = useBeat(4050), crown = useBeat(4450)
  useCues([
    [0, () => { sound.music(null, { fadeMs: 200 }); sound.fx('whoosh') }], [300, () => sound.fx('slideUp')], [1300, () => sound.fx('slideUp', { pitch: 3 })], [2350, () => sound.fx('drumroll')],
    ...[0, 1, 2, 3, 4].map(i => [2400 + i * 280, () => sound.fx('tick', { gain: 0.5 })] as [number, () => void]),
    [4050, () => sound.fx('slam')], [4430, () => sound.fx('boing')], [4500, () => { sound.fx('tada'); sound.fx('cheer') }], [6200, () => sound.fx('laugh')],
  ])
  const size = crowned.length === 1 ? 400 : crowned.length <= 3 ? 300 : Math.min(220, 1500 / crowned.length)
  return (
    <div className={s.scene}>
      <Question top={top} size={52}>{`Most likely to ${d.text}`}</Question>
      {!skim && <div style={{ position: 'absolute', left: 0, right: 0, bottom: 120, display: 'flex', justifyContent: 'center', gap: 120, alignItems: 'end' }}>
        {rest.map((t, i) => { const p = who(t.id); return p && <div key={t.id} className={s.up} style={{ ...at(300 + i * 1000 + (rest.length === 1 ? 700 : 0)), textAlign: 'center' }}><Face p={p} size={230} teams={view!.teams} big /><div style={{ fontWeight: 750, fontSize: 48 }}>{p.name}</div><div className={s.panel} style={{ padding: '14px 40px', borderRadius: 24, marginTop: 10, height: 90 + i * 70, display: 'grid', placeItems: 'center', fontSize: 44, fontWeight: 750 }}>{t.votes} {t.votes === 1 ? 'vote' : 'votes'}</div></div> })}
      </div>}
      {skim && !dark && <div style={{ position: 'absolute', left: 0, right: 0, top: 430, height: 420 }}>
        {tease.map((p, i) => <div key={p.id} style={{ position: 'absolute', left: 960 - 190, animation: `skim 280ms linear both`, animationDelay: `${i * 280}ms`, opacity: 0 }}><Face p={p} size={380} teams={view!.teams} big /></div>)}
        <style>{'@keyframes skim{0%{opacity:0;transform:translateX(160px)}20%,80%{opacity:1;transform:none}100%{opacity:0;transform:translateX(-160px)}}'}</style>
      </div>}
      {hit && <>
        {crown && <Confetti y={620} />}
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 210, display: 'flex', justifyContent: 'center', gap: 50 }}>
          {crowned.slice(0, 8).map(id => { const p = who(id); return p && <div key={id} className={s.slam} style={{ textAlign: 'center', ...at(4050) }}><div key={String(crown)} className={crown ? s.squash : undefined}><Face p={p} size={size} crowned={crown} teams={view!.teams} big /></div><div className={`${s.display} ${s.shade}`} style={{ fontSize: crowned.length > 3 ? 56 : 96 }}>{p.name}</div></div> })}
        </div>
        <div className={s.up} style={{ ...at(5000), position: 'absolute', left: 60, right: 60, bottom: 60, textAlign: 'center', fontSize: 50, fontWeight: 750, textShadow: '0 3px 14px var(--night)' }}>{votes} {votes === 1 ? 'vote' : 'votes'}{crowned.length > 1 ? ' each' : ''}. {d.crown}</div>
      </>}
    </div>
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
