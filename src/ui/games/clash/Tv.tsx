'use client'
import { BEATS } from '@/engine/games/clash/beats'
import { useBeat, useTv } from '../../live/useShow'
import { sound } from '../../sound'
import { Backdrop, Board, Fit, Puff, Sprite, type Art } from '../../snow'
import snow from '../../snow/snow.module.css'
import { Clock, CrowdStrip, music, Question, useCues, useStart } from '../../tv/parts'
import { Boards } from './Boards'
import { Cup, type CupRow } from './Cup'
import { useHeld, whole } from './helpers'
import { Race, type Runner } from './Race'
import css from './clash.module.css'

const QUICK = 7000

interface Data {
  i: number; n: number; step: 'ask' | 'reveal'; text: string; world: string; sled: number; choices: string[]
  right: number; picked: string[][]; fact: string; knew: number; here: number; race: Runner[]; hero: string | null; remark: string
  cup: { rows: CupRow[]; text: string } | null
}

export function Tv() {
  const { view } = useTv()
  const held = useHeld(view!.phase)
  const d = view!.data as unknown as Data
  const top = view!.phase.practice ? undefined : `Question ${d.i + 1} of ${d.n}`
  // drawn anew when the show stops and when it goes on, so that every movement is worked out again from the right moment
  return <div key={`${view!.phase.startsAt}|${held}`} className={held ? css.hold : undefined} style={{ display: 'contents' }}>{d.step === 'ask' ? <AskTv d={d} top={top} /> : <Reveal d={d} top={top} />}</div>
}

function AskTv({ d, top }: { d: Data; top?: string }) {
  const { view } = useTv()
  const p = view!.phase, opens = p.opensAt - p.startsAt
  useCues([[0, () => music('clash')], [560, () => sound.fx('slam', { gain: 0.6 })], ...d.choices.map((_, i) => [opens - 330 + i * 150, () => sound.fx('pop', { pitch: [0, 4, 7, 12][i]! })] as [number, () => void])])
  return (
    <>
      <Backdrop n="slope" dim={0.3} />
      <Question top={top ?? ''}>{whole(d.text)}</Question>
      <World d={d} />
      <Boards choices={d.choices} from={opens - 550} />
      <Clock melt={QUICK} />
      <Todo at={opens} />
      <CrowdStrip />
    </>
  )
}

/** What to do, until the first answers come in and the count takes its place. */
function Todo({ at: ms }: { at: number }) {
  const { view, live } = useTv()
  const at = useStart()
  return ((live.answered as string[] | undefined) ?? view!.answered).length ? null : <Board kind="tag" className={snow.pop} style={at(ms)} x={1500} y={730} w={380} h={148} size={42} pad={30} lines={2} tone="amber">Tap your answer on your phone</Board>
}

/** Whose world this question comes from, so everybody knows who should be able to answer it. */
function World({ d, still }: { d: Data; still?: boolean }) {
  const { view } = useTv()
  const at = useStart()
  const p = view!.phase, room = useBeat(p.opensAt - p.startsAt - 900)
  return (
    <div className={css.world} data-big={(!still && !room) || undefined}>
      <div className={still ? undefined : snow.slideL} style={{ ...at(500), display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <div className={css.ride} style={{ height: 206, marginTop: 10, marginBottom: -14 }}><Sprite n={`sled${d.sled}` as Art} w={268} /></div>
        <Board kind="plank" w={410} h={140} size={48} pad={24} lines={2}>From the{d.world.length > 12 ? ' ' : <br />}{d.world}&apos; world</Board>
      </div>
    </div>
  )
}

function Reveal({ d, top }: { d: Data; top?: string }) {
  const piste = useBeat(BEATS.piste), gone = useBeat(BEATS.piste + 900), cup = useBeat(BEATS.cup) && !!d.cup
  const at = useStart()
  const nobody = d.knew === 0, all = d.knew === d.here && d.here > 2
  useCues([
    [0, () => music('suspense')], [BEATS.faces, () => sound.fx('pop')], [BEATS.faces + 200, () => sound.fx('pop', { pitch: 5 })], [BEATS.drop[2]! - 2200, () => sound.fx('drumroll', { gain: 0.5 })],
    ...BEATS.drop.flatMap((ms, k) => [[ms + 120, () => sound.fx('whoosh', { gain: 0.5 })], [ms + 580, () => { sound.fx('snowball'); sound.fx('slam', { gain: 0.5, pitch: k * 2 }) }]] as [number, () => void][]),
    [BEATS.right, () => { sound.fx('correct'); if (nobody) sound.fx('aww', { at: 700 }); else if (all) sound.fx('cheer', { at: 300 }); else if (d.hero) sound.fx('gasp', { at: 500 }) }],
    [BEATS.right + 1500, () => music('clash')],
    [BEATS.piste + 100, () => sound.fx('whoosh')], [BEATS.piste + 550 + 440, () => sound.fx('stamp', { gain: 0.6 })],
  ])
  return (
    <>
      <Backdrop n="slope" dim={piste ? 0.04 : 0.3} />
      {!gone && (
        <div className={css.away} style={at(BEATS.piste)}>
          {/* its own clock: what hangs here was there before, and does not wait for the boards to leave */}
          <div style={{ ...at(-1000), display: 'contents' }}><Question top={top ?? ''} still>{whole(d.text)}</Question></div>
          <World d={d} still />
          <Boards choices={d.choices} picked={d.picked} right={d.right} />
          <div className={snow.drop} style={{ ...at(BEATS.right + 500), position: 'absolute', left: 1475, top: 96 }}><Knew d={d} /></div>
          <div className={snow.up} style={{ ...at(BEATS.fact), position: 'absolute', left: 60, top: 890 }}><Board kind="plank" w={1800} h={170} size={58}>{whole(d.fact)}</Board></div>
          <Puff at={BEATS.right + 500 + 440} x={1680} y={300} w={400} power={0.7} />
        </div>
      )}
      {piste && !cup && (
        <>
          <div className={snow.swing} style={{ ...at(BEATS.piste + 350), position: 'absolute', left: 40, top: 14 }}>
            <Board kind="panel" w={1410} h={282} fit={false}>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                <Fit max={66} w={1300} h={84} lines={1} style={{ color: 'var(--amber)' }}>{d.choices[d.right]}</Fit>
                <Fit max={46} w={1300} h={112}>{whole(d.fact)}</Fit>
              </div>
            </Board>
          </div>
          <div className={snow.drop} style={{ ...at(BEATS.piste + 550), position: 'absolute', left: 1475, top: 96 }}><Knew d={d} /></div>
          <Race runners={d.race} remark={d.remark} hero={d.hero} goat={nobody || d.i % 3 === 0} />
        </>
      )}
      {cup && <Cup rows={d.cup!.rows} text={d.cup!.text} />}
    </>
  )
}

const Knew = ({ d }: { d: Data }) => (
  <Board kind="plank" w={410} h={190} size={56} lines={2} pad={26} tone={d.knew === 0 || (d.knew === d.here && d.here > 2) ? 'amber' : 'cream'}>
    {d.knew === 0 ? 'Nobody' : d.knew === d.here && d.here > 2 ? 'Everybody' : `${d.knew} of ${d.here}`}<br />knew it
  </Board>
)
