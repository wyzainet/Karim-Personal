import { SUSPECTS } from '@/engine/games/who/words'
import { Critter } from '../../critter/Critter'
import type { Mood } from '../../critter/looks'
import f from '../../snow/face.module.css'

const INK = '#12302D'
const S = { stroke: INK, strokeWidth: 4, strokeLinejoin: 'round', strokeLinecap: 'round' } as const
const both = (d: React.ReactNode) => <>{d}<g transform="translate(120 0) scale(-1 1)">{d}</g></>
const Scarf = ({ c }: { c: string }) => <><path d="M31 99 Q60 113 89 99 L91 109 Q60 123 29 109 Z" fill={c} {...S} /><path d="M74 107 L86 105 L90 122 L77 122 Z" fill={c} {...S} /></>

/** The goat of the show, seen from the front. Its pupils lie down, as they do on every goat. */
const Goat = ({ mood }: { mood?: Mood }) => (
  <>
    <path d="M22 122 Q24 96 60 96 Q96 96 98 122 Z" fill="#F1EADC" {...S} />
    {both(<><path d="M47 34 C45 14 32 0 13 1 C25 9 31 22 32 42 Z" fill="#B08A62" {...S} /><path d="M24 7 L33 5 M31 16 L41 12 M34 26 L45 23" stroke="#7F5F3F" strokeWidth="3" strokeLinecap="round" /><path d="M30 52 C16 42 1 47 -1 57 C6 69 20 70 30 66 Z" fill="#F1EADC" {...S} /><path d="M24 55 C16 51 9 53 7 57 C12 62 19 63 25 61 Z" fill="#FFB3C7" /></>)}
    <path d="M60 27 C86 27 96 45 94 62 C92 86 80 103 60 103 C40 103 28 86 26 62 C24 45 34 27 60 27 Z" fill="#FBF7EE" {...S} />
    <path d="M44 34 Q46 21 54 27 Q59 15 66 26 Q75 21 76 34 Q70 43 60 38 Q50 43 44 34 Z" fill="#E4D9C4" {...S} strokeWidth={3} />
    {both(<><ellipse cx="42" cy="58" rx="9.5" ry={mood === 'wow' ? 11.5 : 9.5} fill="#FFC93C" {...S} strokeWidth={3.4} /><rect x="36" y="55.6" width="12" height="5" rx="2.4" fill={INK} />{mood === 'smug' && <path d="M31 53 Q42 45 53 53" fill="none" {...S} />}</>)}
    <ellipse cx="60" cy="84" rx="19" ry="14" fill="#FFDCD0" {...S} strokeWidth={3.4} />
    <path d="M53 78 q-1 3 1 4 M67 78 q1 3 -1 4" {...S} strokeWidth={3.4} fill="none" />
    {mood === 'wow' ? <ellipse cx="60" cy="91" rx="5" ry="4.5" fill="#7A1F2B" stroke={INK} strokeWidth="3" /> : <path d="M50 88 Q60 95 70 87" fill="none" {...S} strokeWidth={3.4} />}
    <Scarf c="#C23A2E" />
    <path d="M51 97 Q54 118 61 121 Q67 116 69 97 Q60 101 51 97 Z" fill="#E4D9C4" {...S} strokeWidth={3.4} />
  </>
)
const Snowman = ({ mood }: { mood?: Mood }) => (
  <>
    <path d="M14 122 Q20 94 60 94 Q100 94 106 122 Z" fill="#E6EEFB" {...S} />
    <circle cx="60" cy="64" r="39" fill="#F8FBFF" {...S} /><path d="M88 42 Q98 62 86 84" fill="none" stroke="#C9D8F0" strokeWidth="6" strokeLinecap="round" />
    <g transform="rotate(-7 60 26)"><rect x="38" y="-8" width="44" height="34" rx="4" fill="#22305F" {...S} /><rect x="38" y="13" width="44" height="10" fill="#C23A2E" stroke={INK} strokeWidth="3" /><rect x="26" y="23" width="68" height="10" rx="5" fill="#22305F" {...S} /></g>
    {[44, 74].map(x => <g key={x}><circle cx={x} cy="56" r={mood === 'wow' ? 7.6 : 6} fill={INK} /><circle cx={x + 2} cy="54" r="2" fill="#fff" /></g>)}
    {mood === 'smug' && <path d="M35 46 L50 48 M68 48 L83 46" {...S} fill="none" />}
    <path d="M57 62 L99 72 Q80 78 57 76 Q50 69 57 62 Z" fill="#FF8A3C" {...S} strokeWidth={3.4} /><path d="M70 66 l3 5 M80 69 l2 4" stroke="#C95A1C" strokeWidth="2.6" strokeLinecap="round" />
    {(mood === 'wow' ? [[60, 85], [53, 89], [67, 89], [60, 94]] : [[42, 82], [49, 88], [58, 91], [67, 89]]).map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="2.9" fill={INK} />)}
    <Scarf c="#2A6B4C" />
  </>
)
/** It has flown across three living rooms and it never missed. */
const Slipper = ({ mood }: { mood?: Mood }) => (
  <g transform="rotate(-9 60 60) translate(0 -2)">
    <path d="M30 40 C30 -4 90 -4 90 40 C90 62 82 72 83 92 C84 112 74 122 60 122 C46 122 36 112 37 92 C38 72 30 62 30 40 Z" fill="#6A3F9C" {...S} />
    <path d="M38 40 C38 8 82 8 82 40 C82 60 75 72 76 92 C76 106 70 113 60 113 C50 113 44 106 44 92 C45 72 38 60 38 40 Z" fill="#9A6BD0" />
    {[45, 75].map((x, i) => <g key={x}><ellipse cx={x} cy="36" rx="9" ry={mood === 'wow' ? 11 : 9} fill="#fff" {...S} strokeWidth={3.4} /><circle cx={x + (i ? -2 : 2)} cy="38" r="4.4" fill={INK} /></g>)}
    {mood === 'wow' ? <path d="M36 20 Q44 14 52 20 M68 20 Q76 14 84 20" fill="none" {...S} /> : <path d="M34 19 L53 28 M86 19 L67 28" fill="none" {...S} strokeWidth={5} />}
    {mood === 'wow' ? <ellipse cx="60" cy="55" rx="5" ry="6" fill="#7A1F2B" stroke={INK} strokeWidth="3" /> : <path d="M52 57 Q60 50 68 57" fill="none" {...S} />}
    <path d="M24 70 Q60 52 96 70 L94 96 Q60 80 26 96 Z" fill="#FF8FB8" {...S} />
    <g transform="translate(60 77)">{[0, 72, 144, 216, 288].map(a => <circle key={a} cx={8.6 * Math.sin((a * Math.PI) / 180)} cy={-8.6 * Math.cos((a * Math.PI) / 180)} r="6.2" fill="#fff" {...S} strokeWidth={2.8} />)}<circle r="5" fill="#FFCB3D" {...S} strokeWidth={2.8} /></g>
  </g>
)

/** One of the four who were not invited, drawn like the guests' animals. */
export function SuspectArt({ id, mood }: { id: string; mood?: Mood }) {
  const look = SUSPECTS.find(s => s.id === id)?.look
  if (look) return <Critter look={look} mood={mood} size="118%" />
  const Art = id === 'goat' ? Goat : id === 'slipper' ? Slipper : Snowman
  return <svg viewBox="-2 -12 124 134" aria-hidden><Art mood={mood} /></svg>
}
/** The same round picture in a knitted ring that guests have. `ring` is the address of the ring's picture: phones have a lighter one. */
export const SuspectFace = ({ id, size, ring, mood }: { id: string; size: number; ring: string; mood?: Mood }) => (
  <span className={f.face} style={{ width: size, ['--w' as string]: `${size}px` }}><span className={f.ph}><SuspectArt id={id} mood={mood} /></span><img className={f.ring} src={ring} alt="" draggable={false} /></span>
)
