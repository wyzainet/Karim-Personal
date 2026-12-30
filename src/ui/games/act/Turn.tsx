'use client'
import { useEffect, useRef, useState } from 'react'
import type { Hit } from '@/engine/games/act/state'
import { useBeat, useBeats, usePeople, useSecondsLeft, useTv } from '../../live/useShow'
import { sound, tone } from '../../sound'
import { Backdrop, Board, TeamScarf, usePuffs } from '../../snow'
import snow from '../../snow/snow.module.css'
import { Clock, music, useCues, useStart } from '../../tv/parts'
import { Count, Dancer, Pile, Signpost, Troupe, Where } from './Stage'
import type { Base } from './words'
import css from './act.module.css'

interface Data extends Base { got: number; late: boolean; secret: string | null; log: { hit: Hit; word: string | null }[] }

/** Ding and a snowball for a word, wahwah for a foul, a whoosh for a skip. Returns what to shout about, for a moment. */
function useHits(log: Data['log'], onGot: () => void): { text: string; k: number } | null {
  const seen = useRef(log.length), [shout, set] = useState<{ text: string; k: number } | null>(null), n = useRef(0)
  useEffect(() => {
    const before = seen.current
    seen.current = log.length
    if (log.length < before) { sound.fx('slideDown', { gain: 0.5 }); return }
    log.slice(before).forEach((l, i) => {
      const at = i * 180
      if (l.hit === 'got') { sound.fx('ding', { at, pitch: tone(log.slice(0, before + i + 1).filter(x => x.hit === 'got').length - 1) }); sound.fx('snowball', { at: at + 440 }); setTimeout(onGot, at + 440) }
      else { sound.fx(l.hit === 'foul' ? 'wahwah' : 'whoosh', { at }); set({ text: l.hit === 'foul' ? 'Foul! That one is gone.' : 'Skipped!', k: ++n.current }) }
    })
  }, [log.length]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!shout) return; const t = setTimeout(() => set(null), shout.text === 'Skipped!' ? 1100 : 2000); return () => clearTimeout(t) }, [shout])
  return shout
}

export function TurnTv() {
  const { view } = useTv()
  const d = view!.data as unknown as Data, p = view!.phase
  const at = useStart(), who = usePeople(), [layer, puff] = usePuffs()
  const opens = p.opensAt - p.startsAt, ends = p.endsAt! - p.startsAt
  const open = useBeat(opens), over = useBeat(ends), left = useSecondsLeft(), tense = open && !over && left !== null && left <= 10
  const group = d.kind === 3, pileX = 34, pileY = 1040
  const shout = useHits(d.log, () => puff(pileX + 180, pileY - 100, 0.5, { w: 200, n: 14 }))
  // hands up for a second after every word
  const [happy, cheer] = useState(false)
  useEffect(() => { if (!d.got) return; cheer(true); const t = setTimeout(() => cheer(false), 1100); return () => clearTimeout(t) }, [d.got])
  useCues([[0, () => music('act')], ...[3, 2, 1].map((n): [number, () => void] => [opens - n * 1000 + 150, () => sound.fx('count')]), [opens, () => sound.fx('gong', { gain: 0.5 })], [ends, () => { sound.fx('buzzer'); sound.fx('applause', { at: 500 }) }]], String(ends))
  const actor = who(d.actor), team = view!.teams[d.team]!, mates = view!.people.filter(q => q.team === d.team && q.id !== d.actor), said = d.log.filter(l => l.hit === 'got').map(l => l.word!)
  const next = d.deck && who(d.deck.actor)
  return (
    <>
      <Backdrop n="stage" dim={tense ? 0.4 : 0.1} />
      <div className={css.spot} />
      {tense && <div className={css.alarm} />}
      <Where d={d} />
      <TeamScarf team={team} w={540} h={128} x={30} y={122} />
      {group ? (
        <>
          <div style={{ position: 'absolute', left: 555, top: 338 }}><Secret word={over ? null : open ? d.secret : null} idle={over ? 'Time!' : 'Ready?'} /></div>
          {actor && <Board kind="tag" x={655} y={696} w={560} h={92} size={46} lines={1}>{`${actor.name} guesses`}</Board>}
          <Troupe people={mates} x={570} y={1052} w={680} max={176} happy={happy} fast={tense} />
          <Clock x={795} y={6} size={330} />
        </>
      ) : (
        <>
          {actor && <Dancer p={actor} teams={view!.teams} w={d.silly ? 336 : 392} x={d.silly ? 792 : 764} y={d.silly ? 274 : 290} happy={happy} fast={tense} />}
          <Clock x={825} y={4} size={270} />
          {actor && <Board kind="tag" x={730} y={d.silly ? 762 : 918} w={460} h={132} font="display" size={64}>{actor.name}</Board>}
          {d.silly && <div style={{ position: 'absolute', left: 600, top: 902, display: 'flex', gap: 12 }}>{d.silly.map(x => <Board key={x} kind="slab" w={424} h={152} font="num" size={78} lines={1} pad={42}>{x}</Board>)}</div>}
        </>
      )}
      <Count n={d.got} x={40} y={272} size={group ? 210 : 220} />
      <Pile n={Math.min(d.got, 21)} x={pileX} y={pileY} />
      <Signpost words={said} x={1310} y={d.silly ? 80 : 90} w={570} h={136} room={d.silly ? 4 : 5} />
      {next && <div className={snow.up} style={{ ...at(1200), position: 'absolute', left: 1260, top: d.silly ? 760 : 932 }}><Board kind="plank" w={640} h={126} size={42} lines={2} pad={58}>{`Next: ${next.name}, ${view!.teams[d.deck!.team]!.name}`}</Board></div>}
      {layer}
      {!open && <CountIn opens={opens} />}
      {shout && !over && <div key={shout.k} className={snow.slam} style={{ position: 'absolute', left: 460, top: 560 }}><Board kind="plank" w={1000} h={190} font="display" tone="amber" lines={1}>{shout.text}</Board></div>}
      {over && <div className={snow.slam} style={{ ...at(ends), position: 'absolute', left: 600, top: 420 }}><Board kind="slab" w={700} h={270} font="num" size={180} lines={1}>Time!</Board></div>}
    </>
  )
}

/** Round 3: the word, for a whole team to read while they jump. The guesser has their back to it. */
function Secret({ word, idle }: { word: string | null; idle: string }) {
  return <div key={word ?? idle} className={word ? snow.pop : undefined}><Board kind="panel" w={760} h={346} pad={56} font="display" size={130} tone={word ? 'amber' : 'cream'}>{word ?? idle}</Board></div>
}

function CountIn({ opens }: { opens: number }) {
  const n = 4 - useBeats([opens - 3000, opens - 2000, opens - 1000])
  return n > 3 ? null : <div key={n} className={snow.slam} style={{ position: 'absolute', left: 700, top: 300 }}><Board kind="slab" w={520} h={480} font="num" size={360}>{n}</Board></div>
}
