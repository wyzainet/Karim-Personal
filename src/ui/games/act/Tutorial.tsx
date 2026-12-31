import type { ReactNode } from 'react'
import { Critter } from '../../critter/Critter'
import type { Look, Mood } from '../../critter/looks'
import type { GameTutorial } from '../types'

/** The three steps are the one sentence that explains this game. Nobody ever hears a longer version. */
const INK = '#12302D', S = { stroke: INK, strokeWidth: 5, strokeLinejoin: 'round', strokeLinecap: 'round' } as const
const ACTOR: Look = { animal: 'bear', hat: 'bow', tint: 'tomato' }, BIRD: Look = { animal: 'penguin', hat: 'cone', tint: 'sky' }
const TEAM: Look[] = [{ animal: 'cat', hat: 'beanie', tint: 'mint' }, { animal: 'pig', hat: 'flower', tint: 'butter' }, { animal: 'fox', hat: 'tophat', tint: 'plum' }]
const WOOL = ['#2f8a62', '#e0a02c', '#6d3f7f']

const CSS = `
.ga *{transform-box:fill-box}
.ga-waddle{animation:gawaddle 1.1s ease-in-out infinite;transform-origin:50% 100%}
.ga-flapL{animation:gaflapL .55s ease-in-out infinite alternate;transform-origin:100% 0}
.ga-flapR{animation:gaflapR .55s ease-in-out infinite alternate;transform-origin:0 0}
.ga-think{animation:gathink 2.6s ease-in-out infinite;transform-origin:50% 100%}
.ga-yell{animation:gayell .7s ease-in-out infinite;transform-origin:50% 100%}
.ga-b1{animation:gab1 5s linear infinite;transform-origin:50% 100%}
.ga-b2{animation:gab2 5s linear infinite;transform-origin:50% 100%}
.ga-b3{animation:gab3 5s linear infinite;transform-origin:50% 100%}
.ga-jump{animation:gajump .8s cubic-bezier(.3,.6,.5,1) infinite;transform-origin:50% 100%}
.ga-plus{animation:gaplus 2.4s cubic-bezier(.3,1.4,.6,1) infinite;transform-origin:50% 100%}
.ga-ball{animation:gaball 2.4s cubic-bezier(.5,0,.8,.6) infinite}
@keyframes gawaddle{0%,100%{transform:rotate(-7deg)}50%{transform:rotate(7deg)}}
@keyframes gaflapL{from{transform:rotate(-8deg)}to{transform:rotate(34deg)}}
@keyframes gaflapR{from{transform:rotate(8deg)}to{transform:rotate(-34deg)}}
@keyframes gathink{0%,100%{transform:none}50%{transform:translateY(-7px) scale(1.03)}}
@keyframes gayell{0%,100%{transform:none}50%{transform:translateY(-8px) scale(1.04,.98)}}
@keyframes gab1{0%,4%{transform:scale(0);opacity:1}10%,30%{transform:none;opacity:1}36%,100%{transform:translateY(-20px);opacity:0}}
@keyframes gab2{0%,30%{transform:scale(0);opacity:1}37%,56%{transform:none;opacity:1}62%,100%{transform:translateY(-20px);opacity:0}}
@keyframes gab3{0%,56%{transform:scale(0)}64%{transform:scale(1.14)}70%,96%{transform:none;opacity:1}100%{transform:none;opacity:0}}
@keyframes gajump{0%,100%{transform:none}45%{transform:translateY(-20px)}}
@keyframes gaplus{0%{transform:translateY(50px) scale(.2);opacity:0}22%{transform:translateY(-6px) scale(1.12);opacity:1}32%,84%{transform:none;opacity:1}100%{transform:translateY(-30px);opacity:0}}
@keyframes gaball{0%{transform:translateY(-150px)}30%,100%{transform:none}}
.ga[data-still] *{animation:none!important}
@media (prefers-reduced-motion:reduce){.ga *{animation:none!important}}`

const Pic = ({ play, children }: { play: boolean; children: ReactNode }) => <svg viewBox="0 0 400 400" className="ga" aria-hidden data-still={play ? undefined : true}><style>{CSS}</style>{children}</svg>
const At = ({ x, y, s, l, mood }: { x: number; y: number; s: number; l: Look; mood?: Mood }) => <svg x={x} y={y} width={s} height={s * 1.08} viewBox="-2 -12 124 134"><Critter look={l} mood={mood} size="100%" /></svg>
/** An arm is a thick strand of wool with a mitten at the end. */
const Arm = ({ d, x, y, c, k, still }: { d: string; x: number; y: number; c: string; k?: string; still?: string }) => <g className={k} style={{ transform: still }}><path d={d} fill="none" stroke={INK} strokeWidth="29" strokeLinecap="round" /><path d={d} fill="none" stroke={c} strokeWidth="19" strokeLinecap="round" /><circle cx={x} cy={y} r="14" fill="#fff6e4" {...S} /></g>
/** Snow, a wooden stage and its red curtains. */
const Theatre = ({ low = 330 }: { low?: number }) => (
  <>
    <path d={`M20 ${low} V120 Q200 -30 380 120 V${low}Z`} fill="#1b2a5a" {...S} />
    <path d={`M20 ${low} V120 Q60 78 104 58 Q112 190 62 ${low}Z M380 ${low} V120 Q340 78 296 58 Q288 190 338 ${low}Z`} fill="#c23a2e" {...S} />
    <path d={`M44 ${low - 6} Q76 210 72 90 M356 ${low - 6} Q324 210 328 90`} fill="none" stroke="#8a231b" strokeWidth="6" strokeLinecap="round" />
    <path d={`M0 ${low - 6} H400 V400 H0Z`} fill="#7b4a2a" /><path d={`M0 ${low - 6} H400 M0 ${low + 26} H400`} stroke={INK} strokeWidth="5" />
    <path d={`M0 ${low - 4} q26 -16 52 0 q30 16 58 0 M290 ${low - 4} q28 -16 56 0 q28 14 54 0`} fill="#f3f7ff" stroke="#b9caec" strokeWidth="4" />
  </>
)
/** The bear, being a penguin with all its heart. */
const Penguining = ({ x, y, k = 1 }: { x: number; y: number; k?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${k})`}><g className="ga-waddle">
    <Arm k="ga-flapL" d="M-40 -58 L-84 -30" x={-92} y={-25} c="#c23a2e" still="rotate(14deg)" /><Arm k="ga-flapR" d="M40 -58 L84 -30" x={92} y={-25} c="#c23a2e" still="rotate(-14deg)" />
    <path d="M-22 -8 L-34 10 H-6 Z M22 -8 L34 10 H6 Z" fill="#ffc24d" {...S} />
    <path d="M-48 0 Q-58 -84 0 -84 Q58 -84 48 0 Q0 12 -48 0Z" fill="#c23a2e" {...S} /><path d="M-26 -2 Q-30 -58 0 -58 Q30 -58 26 -2 Q0 5 -26 -2Z" fill="#fff6e4" />
    <At x={-59} y={-186} s={118} l={ACTOR} mood="smug" />
  </g></g>
)

/** Somebody has a penguin in mind, and shows it without a word. */
const Acts = ({ play }: { play: boolean }) => (
  <Pic play={play}>
    <Theatre />
    <g className="ga-think"><path d="M252 150 q-34 4 -36 -28 q-24 -26 8 -46 q4 -36 44 -28 q30 -22 54 6 q36 2 32 38 q20 32 -16 46 q-14 26 -44 12 q-22 16 -42 0Z" fill="#fffdf6" {...S} /><circle cx="226" cy="166" r="9" fill="#fffdf6" {...S} strokeWidth={4} /><circle cx="208" cy="184" r="6" fill="#fffdf6" {...S} strokeWidth={4} /><At x={246} y={50} s={82} l={BIRD} /></g>
    <Penguining x={164} y={334} k={1.02} />
  </Pic>
)

const Says = ({ k, x, y, r = false, children }: { k: string; x: number; y: number; r?: boolean; children: ReactNode }) => <g transform={`translate(${x} ${y})`}><g className={k}><path d="M-44 -78 Q-46 -90 -32 -90 H32 Q46 -90 44 -78 V-24 Q46 -12 32 -12 H12 L0 6 L-8 -12 H-32 Q-46 -12 -44 -24Z" fill={r ? '#ffc24d' : '#fffdf6'} {...S} />{children}</g></g>
/** First wrong, then wrong, then a penguin. */
const Shouts = ({ play }: { play: boolean }) => (
  <Pic play={play}>
    <Theatre low={250} />
    <Penguining x={200} y={250} k={0.7} />
    <path d="M0 330 Q100 296 200 318 T400 304 V400 H0Z" fill="#f3f7ff" /><path d="M0 330 Q100 296 200 318 T400 304" fill="none" stroke="#b9caec" strokeWidth="5" />
    {TEAM.map((l, i) => <g key={i} className="ga-yell" style={{ animationDelay: `${-i * 0.23}s` }}><At x={62 + i * 94} y={262 + (i % 2) * 14} s={94} l={l} mood="wow" /></g>)}
    <Says k="ga-b1" x={98} y={256}><At x={-34} y={-88} s={66} l={{ animal: 'chick', hat: 'cone', tint: 'orange' }} /></Says>
    <Says k="ga-b2" x={204} y={262}><At x={-34} y={-88} s={66} l={{ animal: 'owl', hat: 'cone', tint: 'orange' }} /></Says>
    <Says k="ga-b3" x={306} y={256} r><At x={-34} y={-88} s={66} l={BIRD} /></Says>
  </Pic>
)

const SPOT = [[74, 212], [153, 188], [232, 212]] as const
/** One word, and the whole team gets it. */
const Pays = ({ play }: { play: boolean }) => (
  <Pic play={play}>
    <path d="M0 316 Q100 280 205 306 T400 296 V400 H0Z" fill="#f3f7ff" /><path d="M0 316 Q100 280 205 306 T400 296" fill="none" stroke="#b9caec" strokeWidth="5" />
    {TEAM.map((l, i) => {
      const [x, y] = SPOT[i]!
      return (
        <g key={i}>
          <g className="ga-jump" style={{ animationDelay: `${-i * 0.17}s` }}>
            <Arm d={`M${x + 24} ${y + 92} L${x - 4} ${y + 52}`} x={x - 8} y={y + 44} c={WOOL[i]!} /><Arm d={`M${x + 70} ${y + 92} L${x + 98} ${y + 52}`} x={x + 102} y={y + 44} c={WOOL[i]!} />
            <path d={`M${x + 14} ${y + 150} Q${x + 6} ${y + 84} ${x + 47} ${y + 84} Q${x + 88} ${y + 84} ${x + 80} ${y + 150}Z`} fill={WOOL[i]} {...S} /><At x={x} y={y} s={94} l={l} mood="love" />
          </g>
          <g className="ga-plus" style={{ animationDelay: `${i * 0.16}s` }}><rect x={x + 2} y={y - 68} width="92" height="54" rx="14" fill="#8f2f24" {...S} /><path d={`M${x + 12} ${y - 58} h72 M${x + 12} ${y - 24} h72`} stroke="#ffc24d" strokeWidth="4" strokeDasharray="6 5" /><text x={x + 48} y={y - 30} textAnchor="middle" fontFamily="var(--num)" fontSize="29" fill="#fffaf0">+50</text></g>
        </g>
      )
    })}
    <path d="M20 372 Q120 340 210 360 T390 350 V400 H20Z" fill="#fff" />
    <rect x="122" y="318" width="156" height="46" rx="15" fill="#2f8a62" {...S} /><text x="200" y="350" textAnchor="middle" fontFamily="var(--display)" fontSize="28" fill="#fffaf0">Got it</text>
  </Pic>
)

export const tutorial: GameTutorial = {
  steps: [
    { text: 'One person sees a secret word on their phone and acts it out.', Scene: Acts },
    { text: 'Their team shouts as many guesses as they like. Wrong guesses cost nothing.', Scene: Shouts },
    { text: 'Only the secret word counts! The referee taps "Got it", and everyone in the team wins 50.', Scene: Pays },
  ],
}
