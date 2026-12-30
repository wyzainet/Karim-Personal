import { memo, type ReactNode } from 'react'
import { TINT_HEX, type Animal, type Hat, type Look, type Mood } from './looks'

const INK = '#12302D'
const S = { stroke: INK, strokeWidth: 4, strokeLinejoin: 'round', strokeLinecap: 'round' } as const

interface Art {
  /** main fur or feather colour */
  fur: string
  behind?: ReactNode
  face?: ReactNode
  /** nose, snout or beak */
  nose: ReactNode
  /** mouth height; null when a beak is the mouth */
  mouthY: number | null
  eyeY?: number
  eyeX?: number
  front?: ReactNode
}

const dotNose = (y: number, w = 7) => <ellipse cx="60" cy={y} rx={w} ry={w * 0.72} fill={INK} />
const roundEars = (fur: string, inner: string, r = 13, x = 29, y = 36) => (
  <>
    <circle cx={x} cy={y} r={r} fill={fur} {...S} /><circle cx={120 - x} cy={y} r={r} fill={fur} {...S} />
    <circle cx={x + 1} cy={y + 1} r={r * 0.48} fill={inner} /><circle cx={119 - x} cy={y + 1} r={r * 0.48} fill={inner} />
  </>
)
const pointEars = (fur: string, inner: string) => (
  <>
    <path d="M25 52 L22 19 L50 34 Z" fill={fur} {...S} /><path d="M95 52 L98 19 L70 34 Z" fill={fur} {...S} />
    <path d="M29 42 L28 28 L40 35 Z" fill={inner} /><path d="M91 42 L92 28 L80 35 Z" fill={inner} />
  </>
)
const beak = (y: number, c = '#FF9A2E') => <path d={`M50 ${y} Q60 ${y - 7} 70 ${y} Q60 ${y + 13} 50 ${y} Z`} fill={c} {...S} strokeWidth={3.5} />

const ART: Record<Animal, Art> = {
  fox: {
    fur: '#F2762E', behind: pointEars('#F2762E', '#5B2A18'),
    face: <path d="M27 68 Q44 62 60 78 Q76 62 93 68 Q90 98 60 98 Q30 98 27 68 Z" fill="#FFF6EA" />,
    nose: dotNose(76, 6), mouthY: 83,
  },
  bear: {
    fur: '#A8673E', behind: roundEars('#A8673E', '#E3B58C'),
    face: <ellipse cx="60" cy="79" rx="19" ry="15" fill="#EBC9A4" />, nose: dotNose(73, 8), mouthY: 83,
  },
  cat: {
    fur: '#8598AC', behind: pointEars('#8598AC', '#FFB3C7'),
    face: (
      <g fill="none" stroke={INK} strokeWidth="2.6" strokeLinecap="round">
        <path d="M22 74 L36 76 M22 84 L36 82 M98 74 L84 76 M98 84 L84 82" />
        <path d="M60 32 V42 M51 33 L53 41 M69 33 L67 41" stroke="#5B6D80" strokeWidth="4" />
      </g>
    ),
    nose: <path d="M54 73 H66 L60 79 Z" fill="#FF7FA3" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />, mouthY: 82,
  },
  owl: {
    fur: '#7A5238',
    behind: <><path d="M28 48 L22 20 L48 32 Z" fill="#7A5238" {...S} /><path d="M92 48 L98 20 L72 32 Z" fill="#7A5238" {...S} /></>,
    face: <><circle cx="43" cy="61" r="18" fill="#FFE3B0" /><circle cx="77" cy="61" r="18" fill="#FFE3B0" /></>,
    nose: beak(74), mouthY: null, eyeY: 61, eyeX: 17,
  },
  frog: {
    fur: '#69BD45',
    behind: <><circle cx="37" cy="34" r="16" fill="#69BD45" {...S} /><circle cx="83" cy="34" r="16" fill="#69BD45" {...S} /></>,
    face: <><circle cx="37" cy="35" r="10.5" fill="#fff" /><circle cx="83" cy="35" r="10.5" fill="#fff" /><ellipse cx="60" cy="88" rx="26" ry="12" fill="#C6EE9B" /></>,
    nose: <><circle cx="55" cy="63" r="2" fill={INK} /><circle cx="65" cy="63" r="2" fill={INK} /></>, mouthY: 73, eyeY: 35, eyeX: 23,
  },
  pig: {
    fur: '#FF9DB2',
    behind: <><path d="M27 48 Q14 22 46 30 Z" fill="#F47C98" {...S} /><path d="M93 48 Q106 22 74 30 Z" fill="#F47C98" {...S} /></>,
    nose: <><ellipse cx="60" cy="74" rx="14" ry="10" fill="#F47C98" {...S} strokeWidth={3.5} /><ellipse cx="55" cy="74" rx="2.4" ry="3.6" fill={INK} /><ellipse cx="65" cy="74" rx="2.4" ry="3.6" fill={INK} /></>,
    mouthY: 88,
  },
  rabbit: {
    fur: '#F3EDF7',
    behind: (
      <>
        <path d="M44 40 Q28 2 42 0 Q56 0 54 38 Z" fill="#F3EDF7" {...S} /><path d="M76 40 Q92 2 78 0 Q64 0 66 38 Z" fill="#F3EDF7" {...S} />
        <path d="M46 34 Q38 10 43 8 Q50 8 50 34 Z" fill="#FFB3C7" /><path d="M74 34 Q82 10 77 8 Q70 8 70 34 Z" fill="#FFB3C7" />
      </>
    ),
    nose: <ellipse cx="60" cy="74" rx="5" ry="4" fill="#FF7FA3" stroke={INK} strokeWidth="2.6" />, mouthY: 80,
    front: <path d="M56 88 H64 V95 H56 Z M60 88 V95" fill="#fff" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />,
  },
  panda: {
    fur: '#FBFBFF', behind: roundEars('#26323B', '#26323B', 13, 28, 34),
    face: <><ellipse cx="42" cy="62" rx="12" ry="14" fill="#26323B" transform="rotate(24 42 62)" /><ellipse cx="78" cy="62" rx="12" ry="14" fill="#26323B" transform="rotate(-24 78 62)" /></>,
    nose: dotNose(76, 6), mouthY: 83,
  },
  penguin: {
    fur: '#2C4C86',
    face: <path d="M60 50 Q48 34 34 50 Q22 72 42 92 Q60 101 78 92 Q98 72 86 50 Q72 34 60 50 Z" fill="#fff" />,
    nose: beak(73), mouthY: null,
  },
  chick: {
    fur: '#FFD02E',
    behind: <path d="M52 30 Q44 14 56 18 Q58 6 65 17 Q76 12 68 30 Z" fill="#FFD02E" {...S} />,
    nose: beak(72, '#FF7A2E'), mouthY: null,
  },
  tiger: {
    fur: '#FFA024', behind: roundEars('#FFA024', '#FFE3B0', 12, 30, 35),
    face: (
      <>
        <ellipse cx="60" cy="82" rx="21" ry="14" fill="#FFF6EA" />
        <path d="M60 31 V43 M49 33 L52 42 M71 33 L68 42 M21 60 L32 62 M21 71 L31 71 M99 60 L88 62 M99 71 L89 71" stroke={INK} strokeWidth="5" strokeLinecap="round" fill="none" />
      </>
    ),
    nose: <path d="M53 73 H67 L60 80 Z" fill="#FF7FA3" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />, mouthY: 83,
  },
  koala: {
    fur: '#9FB0C0', behind: roundEars('#9FB0C0', '#F2D7E0', 19, 23, 44),
    nose: <ellipse cx="60" cy="71" rx="8.5" ry="12" fill={INK} />, mouthY: 87,
  },
  hedgehog: {
    fur: '#7C543A',
    behind: <path d="M12 78 L6 62 L17 58 L10 42 L24 41 L22 24 L37 29 L42 13 L54 23 L63 10 L71 23 L84 15 L87 30 L101 27 L99 43 L112 46 L104 60 L115 66 L107 80 Z" fill="#7C543A" {...S} />,
    face: <path d="M26 72 Q24 46 44 46 Q54 44 60 53 Q66 44 76 46 Q96 46 94 72 Q90 98 60 99 Q30 98 26 72 Z" fill="#FFD9B0" />,
    nose: dotNose(74, 7), mouthY: 83,
  },
  mouse: {
    fur: '#C3B3D6', behind: roundEars('#C3B3D6', '#FFB3C7', 20, 25, 34),
    nose: <circle cx="60" cy="74" r="5" fill="#FF7FA3" stroke={INK} strokeWidth="2.6" />, mouthY: 82,
    face: <path d="M22 76 L38 78 M23 86 L38 84 M98 76 L82 78 M97 86 L82 84" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />,
  },
  dog: {
    fur: '#EFC07F',
    face: <><path d="M66 46 Q92 36 94 62 Q88 76 76 74 Q64 66 66 46 Z" fill="#A8673E" /><ellipse cx="60" cy="80" rx="18" ry="14" fill="#FFF6EA" /></>,
    nose: dotNose(74, 8), mouthY: 84,
    front: <><path d="M30 38 Q8 40 12 72 Q18 86 28 74 Q34 58 38 42 Z" fill="#A8673E" {...S} /><path d="M90 38 Q112 40 108 72 Q102 86 92 74 Q86 58 82 42 Z" fill="#A8673E" {...S} /></>,
  },
  cow: {
    fur: '#FBFBFF',
    behind: (
      <>
        <path d="M34 36 Q24 30 27 18 Q40 22 44 33 Z" fill="#F2D9A0" {...S} /><path d="M86 36 Q96 30 93 18 Q80 22 76 33 Z" fill="#F2D9A0" {...S} />
        <path d="M27 48 Q8 38 8 52 Q14 64 27 60 Z" fill="#FBFBFF" {...S} /><path d="M93 48 Q112 38 112 52 Q106 64 93 60 Z" fill="#4A3A38" {...S} />
      </>
    ),
    face: <path d="M66 32 Q94 32 95 62 Q90 72 78 70 Q62 60 66 32 Z" fill="#4A3A38" />,
    nose: <><ellipse cx="60" cy="80" rx="22" ry="14" fill="#FFB3C7" {...S} strokeWidth={3.5} /><ellipse cx="51" cy="77" rx="2.6" ry="3.4" fill={INK} /><ellipse cx="69" cy="77" rx="2.6" ry="3.4" fill={INK} /></>,
    mouthY: 86,
  },
}

function Eyes({ mood, x, y, light }: { mood: Mood; x: number; y: number; light: boolean }) {
  const l = 60 - x, r = 60 + x
  const line = { fill: 'none', stroke: light ? '#fff' : INK, strokeWidth: 4.4, strokeLinecap: 'round' } as const
  if (mood === 'sleepy') return <path d={`M${l - 6} ${y} Q${l} ${y + 6} ${l + 6} ${y} M${r - 6} ${y} Q${r} ${y + 6} ${r + 6} ${y}`} {...line} />
  if (mood === 'love') {
    const heart = (cx: number) => `M${cx} ${y + 7} C${cx - 13} ${y - 2} ${cx - 6} ${y - 11} ${cx} ${y - 4} C${cx + 6} ${y - 11} ${cx + 13} ${y - 2} ${cx} ${y + 7} Z`
    return <path d={`${heart(l)} ${heart(r)}`} fill="#F04A3A" stroke={INK} strokeWidth="2.4" />
  }
  const open = (cx: number, big = 0) => (
    <g key={cx}>
      <ellipse cx={cx} cy={y} rx={5.4 + big} ry={6.8 + big} fill={light ? '#fff' : INK} />
      <circle cx={cx + (light ? 0.6 : 1.8)} cy={y - (light ? -0.6 : 2.4)} r={light ? 3 : 2 + big * 0.4} fill={light ? INK : '#fff'} />
    </g>
  )
  if (mood === 'wink') return <>{open(l)}<path d={`M${r - 7} ${y + 2} Q${r} ${y - 7} ${r + 7} ${y + 2}`} {...line} /></>
  if (mood === 'wow') return <>{open(l, 2)}{open(r, 2)}</>
  if (mood === 'smug') return <>{open(l)}{open(r)}<path d={`M${l - 8} ${y - 8} H${l + 7} M${r - 7} ${y - 8} H${r + 8}`} {...line} strokeWidth={4} /></>
  if (mood === 'sad') return <>{open(l)}{open(r)}<path d={`M${l - 7} ${y - 9} L${l + 5} ${y - 14} M${r + 7} ${y - 9} L${r - 5} ${y - 14}`} {...line} strokeWidth={3.6} /></>
  return <>{open(l)}{open(r)}</>
}

function Mouth({ mood, y }: { mood: Mood; y: number }) {
  if (mood === 'wow') return <ellipse cx="60" cy={y + 5} rx="6" ry="7" fill="#7A1F2B" stroke={INK} strokeWidth="3" />
  if (mood === 'sad') return <path d={`M52 ${y + 8} Q60 ${y} 68 ${y + 8}`} fill="none" {...S} strokeWidth={3.6} />
  if (mood === 'smug') return <path d={`M53 ${y + 4} Q62 ${y + 9} 70 ${y}`} fill="none" {...S} strokeWidth={3.6} />
  if (mood === 'sleepy') return <path d={`M55 ${y + 4} H65`} fill="none" {...S} strokeWidth={3.6} />
  if (mood === 'love' || mood === 'wink') return <path d={`M50 ${y} Q60 ${y + 17} 70 ${y} Z`} fill="#7A1F2B" {...S} strokeWidth={3.4} />
  return <path d={`M50 ${y} Q55 ${y + 7} 60 ${y + 1} Q65 ${y + 7} 70 ${y}`} fill="none" {...S} strokeWidth={3.6} />
}

export function HatArt({ hat, c }: { hat: Hat; c: string }) {
  const alt = c === '#FFFFFF' ? '#F04A3A' : '#FFFFFF'
  switch (hat) {
    case 'cone': return <g transform="rotate(-9 60 34)"><path d="M43 37 L60 1 L77 37 Q60 44 43 37 Z" fill={c} {...S} /><path d="M49 25 L64 9 M46 34 L71 24" stroke={alt} strokeWidth="4" strokeLinecap="round" /><circle cx="60" cy="1" r="6" fill={alt} {...S} strokeWidth={3} /></g>
    case 'beanie': return <><path d="M30 39 Q32 12 60 12 Q88 12 90 39 Z" fill={c} {...S} /><rect x="26" y="33" width="68" height="12" rx="6" fill={alt} {...S} /><circle cx="60" cy="9" r="7.5" fill={alt} {...S} strokeWidth={3.4} /></>
    case 'tophat': return <g transform="rotate(8 60 34)"><rect x="42" y="3" width="36" height="32" rx="4" fill={c} {...S} /><rect x="42" y="23" width="36" height="8" fill={alt} stroke={INK} strokeWidth="3" /><rect x="29" y="32" width="62" height="9" rx="4.5" fill={c} {...S} /></g>
    case 'bow': return <g transform="rotate(-8 60 30)"><path d="M60 30 L36 17 Q30 30 36 43 Z M60 30 L84 17 Q90 30 84 43 Z" fill={c} {...S} /><circle cx="60" cy="30" r="7.5" fill={alt} {...S} strokeWidth={3.4} /></g>
    case 'flower': return <g transform="translate(84 32)">{[0, 72, 144, 216, 288].map(a => <circle key={a} cx={11 * Math.cos((a * Math.PI) / 180)} cy={11 * Math.sin((a * Math.PI) / 180)} r="8" fill={c} {...S} strokeWidth={3.2} />)}<circle r="6.4" fill={c === '#FFCB3D' ? '#F04A3A' : '#FFCB3D'} {...S} strokeWidth={3} /></g>
    case 'propeller': return <><path d="M32 38 Q34 17 60 17 Q86 17 88 38 Q60 46 32 38 Z" fill={c} {...S} /><path d="M60 17 Q50 27 50 41 M60 17 Q70 27 70 41" fill="none" stroke={alt} strokeWidth="4" /><path d="M60 17 V8" {...S} fill="none" /><path className="critter-spin" d="M60 8 Q44 0 38 7 Q46 14 60 8 Q74 14 82 7 Q74 0 60 8 Z" fill="#FFCB3D" {...S} strokeWidth={3} /></>
    case 'beret': return <g transform="rotate(-12 60 30)"><path d="M28 36 Q26 12 62 12 Q96 14 92 33 Q90 42 60 40 Q34 42 28 36 Z" fill={c} {...S} /><path d="M61 12 L64 4" {...S} fill="none" /></g>
    case 'star': return <><path d="M44 36 Q40 20 38 14 M76 36 Q80 20 82 14" {...S} fill="none" />{[38, 82].map(x => <path key={x} transform={`translate(${x} 11)`} d="M0 -10 L3 -3.2 L10 -3 L4.6 1.6 L6.4 8.6 L0 4.8 L-6.4 8.6 L-4.6 1.6 L-10 -3 L-3 -3.2 Z" fill={c} {...S} strokeWidth={3} />)}</>
  }
}

export const CROWN = <g><path d="M32 38 L27 9 L45 22 L60 3 L75 22 L93 9 L88 38 Q60 46 32 38 Z" fill="#FFCB3D" {...S} /><circle cx="60" cy="27" r="4.6" fill="#F04A3A" /><circle cx="42" cy="31" r="3.6" fill="#4FB3EA" /><circle cx="78" cy="31" r="3.6" fill="#4FB3EA" /></g>

export interface CritterProps {
  look: Look
  mood?: Mood
  crowned?: boolean
  /** no hat of its own: a knitted one goes on top */
  bare?: boolean
  size?: number | string
  title?: string
  className?: string
}

/** One party guest: head, scarf and hat. Drawn once and moved with transforms only. */
export const Critter = memo(function Critter({ look, mood = 'happy', crowned, bare, size = 96, title, className }: CritterProps) {
  const a = ART[look.animal]
  const tint = TINT_HEX[look.tint]
  return (
    <svg className={className} width={size} height={size} viewBox="-2 -12 124 134" role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <path d="M22 122 Q24 96 60 96 Q96 96 98 122 Z" fill={a.fur} {...S} />
      {a.behind}
      <path d="M60 27 C92 27 101 50 99 69 C97 90 82 101 60 101 C38 101 23 90 21 69 C19 50 28 27 60 27 Z" fill={a.fur} {...S} />
      {a.face}
      <ellipse cx="33" cy="78" rx="6.5" ry="4.4" fill="#FF6F86" opacity=".5" /><ellipse cx="87" cy="78" rx="6.5" ry="4.4" fill="#FF6F86" opacity=".5" />
      <Eyes mood={mood} x={a.eyeX ?? 18} y={a.eyeY ?? 61} light={look.animal === 'panda'} />
      {a.mouthY !== null && <Mouth mood={mood} y={a.mouthY} />}
      {a.nose}
      {a.front}
      <path d="M31 99 Q60 113 89 99 L91 109 Q60 123 29 109 Z" fill={tint} {...S} />
      <path d="M74 107 L86 105 L90 122 L77 122 Z" fill={tint} {...S} />
      {bare ? null : crowned ? CROWN : <HatArt hat={look.hat} c={tint} />}
    </svg>
  )
})
