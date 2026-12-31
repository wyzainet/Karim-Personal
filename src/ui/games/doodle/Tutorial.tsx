import type { CSSProperties, ReactNode } from 'react'
import { Critter } from '../../critter/Critter'
import type { Look, Mood } from '../../critter/looks'
import type { GameTutorial } from '../types'

const L = {
  fox: { animal: 'fox', hat: 'cone', tint: 'tomato' }, bear: { animal: 'bear', hat: 'beanie', tint: 'sky' }, chick: { animal: 'chick', hat: 'propeller', tint: 'butter' }, cat: { animal: 'cat', hat: 'flower', tint: 'pink' },
} satisfies Record<string, Look>

// everything moves by transform and opacity only; without data-play the last picture stands still
const CSS = `
/* only what moves: this would shift the parts that are placed with a transform attribute */
.dd [data-m]{transform-box:fill-box;transform-origin:50% 90%}
.dd [data-m]{animation-delay:var(--w,0ms)!important}
.dd [data-m=pop]{animation:dd-pop .5s cubic-bezier(.34,1.56,.64,1) both}
.dd [data-m=ink]{animation:dd-ink .2s linear both}
.dd [data-m=hand]{animation:dd-hand 4s ease-in-out both}
.dd [data-m=tilt]{animation:dd-tilt 2.2s ease-in-out infinite}
.dd [data-m=cheer]{animation:dd-cheer .7s ease-in-out infinite}
.dd [data-m=hat]{animation:dd-hat .8s both}
.dd [data-m=ball]{animation:dd-ball .6s ease-in both}
@keyframes dd-pop{from{transform:scale(0)}}
@keyframes dd-ink{from{opacity:0}}
@keyframes dd-hand{0%{transform:translate(120px,130px)}10%{transform:translate(-70px,-10px)}22%{transform:translate(30px,-46px)}34%{transform:translate(-60px,-86px)}44%{transform:translate(20px,-90px)}56%{transform:translate(-44px,-22px)}66%{transform:translate(6px,-22px)}78%{transform:translate(-26px,14px)}88%{transform:translate(40px,4px)}to{transform:none}}
@keyframes dd-tilt{0%,to{transform:rotate(-7deg)}50%{transform:rotate(7deg)}}
@keyframes dd-cheer{50%{transform:translateY(-15px)}}
@keyframes dd-hat{0%{transform:translateY(-320px) rotate(18deg);animation-timing-function:cubic-bezier(.5,0,.9,.5)}55%{transform:scale(1.1,.84)}75%{transform:translateY(-10px)}to{transform:none}}
@keyframes dd-ball{from{transform:translate(var(--x,0px),190px) scale(1.6);opacity:0}30%{opacity:1}}
.dd:not([data-play]) *{animation:none!important}
@media (prefers-reduced-motion:reduce){.dd *{animation:none!important}}`

const Pic = ({ play, children }: { play: boolean; children: ReactNode }) => <svg className="dd" viewBox="0 0 400 400" aria-hidden data-play={play || undefined}><style>{CSS}</style>{children}</svg>
const wait = (ms: number, more?: Record<string, string>) => ({ '--w': `${ms}ms`, ...more }) as CSSProperties
const Img = ({ n, x, y, w, h }: { n: string; x: number; y: number; w: number; h: number }) => <image href={`/snow/m/${n}.webp`} x={x} y={y} width={w} height={h} />
const Who = ({ l, x, y, s, mood }: { l: Look; x: number; y: number; s: number; mood?: Mood }) => <svg x={x} y={y} width={s} height={s * 1.08} viewBox="-2 -12 124 134" overflow="visible"><Critter look={l} mood={mood} size="100%" /></svg>
const Words = ({ x, y, s, children, c = '#fbeccb' }: { x: number; y: number; s: number; children: ReactNode; c?: string }) => <text x={x} y={y} textAnchor="middle" fontFamily="var(--display)" fontSize={s} fill={c}>{children}</text>

/** A window with a sheet of frost in it; the drawing is 100 x 125. */
const Pane = ({ x, y, w, children }: { x: number; y: number; w: number; children?: ReactNode }) => (
  <g transform={`translate(${x} ${y}) scale(${w / 124})`}><rect x="-12" y="-12" width="124" height="149" rx="5" fill="#5a3820" /><rect x="-12" y="-12" width="124" height="9" rx="4" fill="#f4f8ff" /><rect width="100" height="125" fill="#eef5fd" /><path d="M0 0H100V125H0Z" fill="none" stroke="#b9d0ea" strokeWidth="6" />{children}<rect x="-18" y="131" width="136" height="13" rx="6" fill="#f4f8ff" /></g>
)
const pen = (c: string, w = 4) => ({ fill: 'none', stroke: c, strokeWidth: w, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const })
const CAT: [string, string, number?][] = [
  ['M50 34C27 32 19 48 21 64C23 82 38 88 52 87C70 86 81 76 80 60C79 44 68 34 50 34Z', '#1d1d1f'], ['M26 45L21 20L41 34', '#1d1d1f'], ['M60 34L79 17L77 45', '#1d1d1f'], ['M38 54L38 56M63 52L63 54', '#1d1d1f', 8],
  ['M46 65L55 65L50 70Z', '#f07fae', 5], ['M39 76C44 80 49 78 50 72C52 79 58 80 63 75', '#1d1d1f'], ['M18 64L2 60M18 72L3 76M82 60L98 55M82 69L97 73', '#1d1d1f', 3], ['M30 100L38 92L46 102L54 92L62 102L70 92', '#d2382b', 7],
]
const Lines = ({ of, from, step }: { of: [string, string, number?][]; from?: number; step?: number }) => <>{of.map(([d, c, w], i) => <path key={i} d={d} {...pen(c, w)} data-m={from === undefined ? undefined : 'ink'} style={from === undefined ? undefined : wait(from + i * step!)} />)}</>

/** A mitten draws a cat, line by line. */
const DrawIt = ({ play }: { play: boolean }) => (
  <Pic play={play}>
    <g data-m="pop"><rect x="90" y="26" width="220" height="348" rx="34" fill="#0d1636" /><rect x="102" y="44" width="196" height="312" rx="20" fill="#23417d" /><Words x={200} y={84} s={31}>Draw a cat</Words>
      <rect x="116" y="100" width="168" height="210" rx="8" fill="#f3f8fe" />{['#1d1d1f', '#d2382b', '#f4b41c', '#2a8f58', '#2467c9'].map((c, i) => <circle key={c} cx={132 + i * 34} cy="333" r="13" fill={c} stroke="#fffaf0" strokeWidth="3" />)}</g>
    <g transform="translate(118 100) scale(1.64)"><Lines of={CAT} from={500} step={400} /></g>
    <g data-m="hand"><g transform="rotate(-22 260 270)"><Img n="mitten-red" x={218} y={236} w={110} h={129} /></g></g>
  </Pic>
)

/** The drawing hangs in the window. One sees a cow, one sees grandma, one gets it. */
const GuessIt = ({ play }: { play: boolean }) => (
  <Pic play={play}>
    <g data-m="pop"><Pane x={128} y={42} w={178}><Lines of={CAT} /></Pane></g>
    <g data-m="pop" style={wait(400)}><g data-m="tilt"><Who l={L.bear} x={38} y={206} s={96} mood="wow" /></g></g>
    <g data-m="pop" style={wait(500)}><g data-m="tilt" style={wait(-1100)}><Who l={L.fox} x={266} y={206} s={96} mood="wow" /></g></g>
    <g data-m="pop" style={wait(1000)}><Img n="board" x={20} y={146} w={112} h={56} /><Words x={76} y={186} s={27}>A cow?</Words></g>
    <g data-m="pop" style={wait(1500)}><Img n="board" x={270} y={146} w={112} h={56} /><Words x={326} y={186} s={27}>Mum?</Words></g>
    <g data-m="pop" style={wait(600)}><g data-m="cheer" style={wait(2500)}><Who l={L.chick} x={148} y={266} s={104} mood="love" /></g></g>
    <g data-m="pop" style={wait(2100)}><Img n="board" x={104} y={238} w={192} h={62} /><Words x={200} y={282} s={33}>A cat! <tspan fill="#ffc24d">+100</tspan></Words></g>
  </Pic>
)

const HORSE: [string, string, number?][] = [['M20 60L74 56L78 78L22 82Z', '#7d4a28'], ['M28 82L26 108M42 82L42 109M62 80L64 108M74 79L78 106', '#7d4a28'], ['M72 57L82 26L94 30L88 42L82 44', '#7d4a28'], ['M20 62L6 84', '#1d1d1f', 5]]
const FACE: [string, string, number?][] = [['M50 22C24 22 18 48 21 68C24 92 40 102 52 101C70 99 82 84 80 62C78 36 70 22 50 22Z', '#1d1d1f'], ['M38 54L38 55M62 50L62 51', '#1d1d1f', 11], ['M50 56L45 72L54 72', '#1d1d1f'], ['M34 84C44 92 58 91 66 82', '#d2382b', 6], ['M22 34C30 8 44 26 50 10C58 26 70 8 80 34', '#7d4a28', 8]]
/** Three windows, a hail of votes, and a crown for the worst one. */
const VoteIt = ({ play }: { play: boolean }) => (
  <Pic play={play}>
    <g data-m="pop"><Pane x={52} y={134} w={88}><Lines of={HORSE} /></Pane></g>
    <g data-m="pop" style={wait(240)}><Pane x={278} y={134} w={88}><Lines of={FACE} /></Pane></g>
    <g data-m="pop" style={wait(120)}><Pane x={148} y={104} w={130}><Lines of={CAT} /></Pane></g>
    {([[74, 198, 60], [302, 196, -60], [160, 226, 40], [206, 238, -30], [184, 208, 10], [230, 218, -70]] as const).map(([x, y, dx], i) => <g key={i} data-m="ball" style={wait(900 + i * 190, { '--x': `${dx}px` })}><Img n="ball" x={x - 4} y={y} w={38} h={38} /></g>)}
    <g data-m="hat" style={wait(2200)}><Img n="hat-yellow" x={148} y={12} w={104} h={111} /></g>
    <g data-m="pop" style={wait(500)}><g data-m="cheer" style={wait(2700)}><Who l={L.cat} x={146} y={276} s={108} mood="love" /></g></g>
  </Pic>
)

export const tutorial: GameTutorial = {
  steps: [
    { text: 'Draw what your phone tells you, with one finger.', Scene: DrawIt },
    { text: 'Everyone guesses. Right is 100 points. If at least half get it, the artist wins 100 too.', Scene: GuessIt },
    { text: 'Then we vote for the biggest disaster and the best portrait. Each wins 100 points.', Scene: VoteIt },
  ],
}
