import { Critter } from '../../critter/Critter'
import type { GameTutorial } from '../types'
import type { Look } from '../../critter/looks'

const L: Record<string, Look> = {
  teta: { animal: 'cat', hat: 'flower', tint: 'pink' }, uncle: { animal: 'bear', hat: 'tophat', tint: 'sky' }, kid: { animal: 'chick', hat: 'propeller', tint: 'butter' }, cousin: { animal: 'fox', hat: 'cone', tint: 'tomato' },
}
/** Places a character inside the 400 x 300 picture. */
const At = ({ x, y, s = 90, l, mood, crowned, c, d = 0 }: { x: number; y: number; s?: number; l: Look; mood?: any; crowned?: boolean; c?: string; d?: number }) => (
  <g className={c} style={{ animationDelay: `${d}ms`, transformBox: 'fill-box', transformOrigin: '50% 90%' }}><svg x={x} y={y} width={s} height={s * 1.08} viewBox="-2 -12 124 134"><Critter look={l} mood={mood} crowned={crowned} size="100%" /></svg></g>
)
const CSS = `
.lk-pop{animation:lkpop .5s cubic-bezier(.34,1.56,.64,1) both}
.lk-tap{animation:lktap 1.6s ease-in-out .5s infinite both}
.lk-drop{animation:lkdrop .6s cubic-bezier(.34,1.56,.64,1) .9s both}
.lk-fly{animation:lkfly .7s cubic-bezier(.22,1,.36,1) both}
@keyframes lkpop{from{transform:scale(0)}}
@keyframes lktap{0%,60%,100%{transform:translate(0,0)}30%{transform:translate(-8px,-12px) scale(.94)}}
@keyframes lkdrop{from{transform:translateY(-260px)}}
@keyframes lkfly{from{transform:translateY(120px);opacity:0}}
[data-still] *{animation:none!important}`
const Pic = ({ play, bg, children }: { play: boolean; bg: string; children: React.ReactNode }) => (
  <svg viewBox="0 0 400 300" aria-hidden data-still={play ? undefined : true}><style>{CSS}</style><rect width="400" height="300" fill={bg} />{children}</svg>
)

const Read = ({ play }: { play: boolean }) => (
  <Pic play={play} bg="#FFE7A8">
    <g className="lk-pop" style={{ transformBox: 'fill-box', transformOrigin: 'center' }}>
      <rect x="34" y="30" width="332" height="122" rx="18" fill="#1B3FC4" /><rect x="42" y="38" width="316" height="106" rx="12" fill="none" stroke="#fff" strokeWidth="4" />
      <text x="200" y="84" textAnchor="middle" fontFamily="var(--display)" fontSize="27" fill="#fff">Who is most likely to</text><text x="200" y="118" textAnchor="middle" fontFamily="var(--display)" fontSize="27" fill="#fff">fall asleep first?</text>
    </g>
    <At x={40} y={186} l={L.cousin!} mood="wow" c="lk-pop" d={300} /><At x={155} y={186} l={L.teta!} mood="wink" c="lk-pop" d={420} /><At x={270} y={186} l={L.kid!} mood="wow" c="lk-pop" d={540} />
  </Pic>
)
const Vote = ({ play }: { play: boolean }) => (
  <Pic play={play} bg="#BFE3FF">
    <rect x="112" y="16" width="176" height="300" rx="26" fill="#1B1033" /><rect x="124" y="34" width="152" height="280" rx="12" fill="#2A1560" />
    {[['cousin', 132, 44], ['kid', 206, 44], ['teta', 132, 132], ['uncle', 206, 132]].map(([k, x, y]) => <g key={k as string}><rect x={x as number} y={y as number} width="64" height="78" rx="12" fill={k === 'uncle' ? '#FFC93C' : 'rgba(255,255,255,.16)'} /><At x={(x as number) + 4} y={(y as number) + 10} s={56} l={L[k as string]!} mood={k === 'uncle' ? 'sleepy' : 'happy'} /></g>)}
    <rect x="134" y="226" width="132" height="40" rx="13" fill="#FFC93C" /><text x="200" y="252" textAnchor="middle" fontFamily="var(--display)" fontSize="19" fill="#1B1033">Vote for Ziad</text>
    <path className="lk-tap" d="M236 246c-7-2-12 5-7 11l24 32c4 6 10 10 18 10h28c14 0 22-10 22-24v-22c0-11-15-13-17-4-1-10-16-11-17-1-2-9-16-9-17 1l-7-26c-4-12-21-8-18 5l8 30z" fill="#FFD9B8" stroke="#1B1033" strokeWidth="5" strokeLinejoin="round" transform="translate(-20 0)" />
  </Pic>
)
const Crown = ({ play }: { play: boolean }) => (
  <Pic play={play} bg="#FFB9D2">
    <path d="M200 -20 L70 300 H330 Z" fill="#fff" opacity=".5" />
    <At x={18} y={178} s={86} l={L.teta!} mood="love" c="lk-fly" d={200} /><At x={296} y={178} s={86} l={L.kid!} mood="wow" c="lk-fly" d={300} />
    <At x={122} y={112} s={156} l={{ ...L.uncle! }} mood="sleepy" crowned={!play} />
    {play && <g className="lk-drop"><svg x={122} y={112} width={156} height={168} viewBox="-2 -12 124 134"><path d="M32 38 L27 9 L45 22 L60 3 L75 22 L93 9 L88 38 Q60 46 32 38 Z" fill="#FFCB3D" stroke="#1B1033" strokeWidth="4.5" strokeLinejoin="round" /><circle cx="60" cy="27" r="4.6" fill="#F04A3A" /></svg></g>}
    <g className="lk-pop" style={{ animationDelay: '1500ms', transformBox: 'fill-box', transformOrigin: 'center' }}><rect x="22" y="26" width="112" height="54" rx="27" fill="#1B1033" /><text x="78" y="62" textAnchor="middle" fontFamily="var(--display)" fontSize="29" fill="#FFC93C">+100</text></g>
  </Pic>
)

export const tutorial: GameTutorial = {
  steps: [
    { text: 'Read the question. Somebody here is guilty.', Scene: Read },
    { text: 'Vote for the person it fits best. Yes, you can pick yourself.', Scene: Vote },
    { text: 'The top pick gets the crown. You get points if you voted with the family.', Scene: Crown },
  ],
}
