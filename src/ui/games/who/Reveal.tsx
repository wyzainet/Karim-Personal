'use client'
import { revealBeats } from '@/engine/games/who/words'
import { useBeat } from '../../live/useShow'
import { Backdrop, Board, Fire, Fit, Plus, Puff } from '../../snow'
import snow from '../../snow/snow.module.css'
import { sound } from '../../sound'
import { Confetti, music, useCues, useStart } from '../../tv/parts'
import { Masked, MID } from './Masked'
import { Paper, Where } from './Paper'
import { SPOT, Stockings, useName } from './Stockings'
import type { WhoTv } from './Tv'
import s from './who.module.css'

type Cue = [number, () => void]
const score = (right: number, of: number) => (!right ? 'Nobody guessed right' : right === of ? (of === 1 ? 'One guess, and it was right' : `All ${of} guessed right`) : `${right} of ${of} guessed right`)

/** The stockings shake, the wrong faces drop out, and then the mask comes off. */
export function Reveal({ d }: { d: WhoTv }) {
  const at = useStart(), name = useName()
  const b = revealBeats(d.names.length), author = d.author!, of = d.of!, right = d.right!, fooled = !!d.fooled
  const tense = useBeat(b.roll - 500), off = useBeat(b.punch), lined = useBeat(b.line), pay = b.line + 900
  const lands = b.punch + 750, floor = (id: string) => (SPOT[d.names.length] ?? SPOT[4]!)[d.names.indexOf(id)]! + 170
  useCues([
    [0, () => { music('suspense'); sound.fx('whoosh', { gain: 0.6 }) }], [120, () => sound.fx('boing', { gain: 0.35, pitch: -5 })],
    ...b.drops.flatMap((t, i): Cue[] => [[t, () => sound.fx('slideDown', { pitch: i * 2 })], [t + 900, () => sound.fx('pop', { pitch: -7, gain: 0.7 })]]),
    [b.punch - 2200, () => sound.fx('drumroll')],
    [b.punch, () => { sound.fx('whoosh'); sound.fx('tada') }], [b.punch + 120, () => sound.fx('boing', { gain: 0.6 })],
    [b.punch + 420, () => sound.fx(fooled ? 'cheer' : 'laugh')], [lands, () => sound.fx('slam')], ...(author === 'goat' ? [[b.punch + 260, () => sound.fx('goat')] as Cue] : []), [b.count, () => sound.fx('pop', { pitch: 7 })],
    [b.line, () => { music('who'); sound.fx('pop', { pitch: 12 }) }], ...(right || fooled ? [[pay, () => sound.fx('sparkle')] as Cue] : []),
  ])
  return (
    <>
      <Backdrop n="chalet" dim={tense && !off ? 0.55 : 0.06} /><Fire />
      {off && fooled && <Confetti x={MID} y={430} n={130} />}
      <Masked round={d.i} author={author} pull={b.roll} off={b.punch} mood={fooled ? 'smug' : lined ? 'happy' : 'wow'} />
      {off && <Puff at={b.punch} x={MID} y={420} power={0.9} w={300} n={60} />}
      <Paper lead={d.lead} text={d.text} still />
      <Stockings names={d.names} end={{ author, drops: d.drops!, dropAt: b.drops, punch: b.punch, count: b.count, share: of ? d.share! : null }} />
      {b.drops.map((t, k) => <Puff key={t} at={t + 900} x={floor(d.drops![k]!)} y={1070} power={0.5} w={160} n={26} />)}
      <Where d={d} />
      {off && <div className={s.name} style={{ ...at(b.punch + 250), position: 'absolute', left: 1246, top: 692 }}>
        <Board kind="panel" w={640} h={376} fit={false} style={{ paddingTop: 66 }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <Fit max={116} w={514} h={116} lines={1} style={{ fontFamily: 'var(--display)', fontWeight: 400 }}>{`${name(author)}!`}</Fit>
            <div className={snow.pop} style={{ ...at(of ? b.count : b.line), color: 'var(--amber)' }}><Fit max={46} w={520} h={54} lines={1}>{of ? score(right, of) : 'Nobody guessed'}</Fit></div>
            <div className={snow.pop} style={at(b.line)}><Fit max={42} w={520} h={96} lines={2}>{d.line}</Fit></div>
          </div>
        </Board>
      </div>}
      <Puff at={lands} x={MID} y={1062} power={0.9} w={640} lumps={8} />
      {right > 0 && <Plus n={100} w={230} reason="Right guess" className={snow.pop} style={at(pay)} x={1182} y={64} />}
      {fooled && <Plus n={100} w={230} reason="Fooled you!" className={snow.pop} style={at(pay + 500)} x={1662} y={64} />}
    </>
  )
}
