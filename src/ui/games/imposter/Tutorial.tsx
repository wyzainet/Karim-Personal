import type { CSSProperties, ReactNode } from 'react'
import { Critter } from '../../critter/Critter'
import type { Look, Mood } from '../../critter/looks'
import type { GameTutorial } from '../types'

const L = {
  bear: { animal: 'bear', hat: 'beanie', tint: 'sky' }, cat: { animal: 'cat', hat: 'flower', tint: 'pink' }, chick: { animal: 'chick', hat: 'propeller', tint: 'butter' }, fox: { animal: 'fox', hat: 'cone', tint: 'tomato' },
} satisfies Record<string, Look>

// everything moves by transform and opacity only; without data-play the last picture stands still
const CSS = `
.im g{transform-box:fill-box;transform-origin:50% 90%}
.im [data-m]{animation-delay:var(--w,0ms)!important}
.im [data-m=pop]{animation:im-pop .5s cubic-bezier(.34,1.56,.64,1) both}
.im [data-m=bob]{animation:im-bob 1.6s ease-in-out infinite}
.im [data-m=ring]{animation:im-ring 1.8s ease-in-out infinite}
@keyframes im-pop{from{transform:scale(0)}}
@keyframes im-bob{50%{transform:translateY(-10px)}}
@keyframes im-ring{0%,to{opacity:.35}50%{opacity:1}}
.im:not([data-play]) *{animation:none!important}
@media (prefers-reduced-motion:reduce){.im *{animation:none!important}}`
const Pic = ({ play, children }: { play: boolean; children: ReactNode }) => <svg className="im" viewBox="0 0 400 400" aria-hidden data-play={play || undefined}><style>{CSS}</style>{children}</svg>
const wait = (ms: number) => ({ '--w': `${ms}ms` }) as CSSProperties
const Who = ({ l, x, y, s, mood }: { l: Look; x: number; y: number; s: number; mood?: Mood }) => <svg x={x} y={y} width={s} height={s * 1.08} viewBox="-2 -12 124 134" overflow="visible"><Critter look={l} mood={mood} size="100%" /></svg>
const Words = ({ x, y, s, children, c = '#3a1a08' }: { x: number; y: number; s: number; children: ReactNode; c?: string }) => <text x={x} y={y} textAnchor="middle" fontFamily="var(--display)" fontSize={s} fill={c}>{children}</text>
const Card = ({ x, y, children, bad }: { x: number; y: number; children: ReactNode; bad?: boolean }) => <g><rect x={x} y={y} width="104" height="70" rx="14" fill={bad ? '#b8322a' : '#fbeccb'} stroke="#0d1636" strokeWidth="5" />{children}</g>
const Bubble = ({ x, y, w, children }: { x: number; y: number; w: number; children: ReactNode }) => <g><path d={`M${x + w / 2 - 12} ${y + 56}l12 22 12 -22Z`} fill="#fff6e6" /><rect x={x} y={y} width={w} height="60" rx="22" fill="#fff6e6" />{children}</g>

/** Three get the word, one gets a question mark. */
const Cards = ({ play }: { play: boolean }) => (
  <Pic play={play}>
    <g data-m="pop"><Who l={L.fox} x={76} y={92} s={92} mood="happy" /></g><g data-m="pop" style={wait(500)}><Card x={70} y={176}><Words x={122} y={222} s={32}>Pizza</Words></Card></g>
    <g data-m="pop" style={wait(120)}><Who l={L.cat} x={232} y={92} s={92} mood="happy" /></g><g data-m="pop" style={wait(700)}><Card x={226} y={176}><Words x={278} y={222} s={32}>Pizza</Words></Card></g>
    <g data-m="pop" style={wait(360)}><g data-m="bob" style={wait(1500)}><Who l={L.bear} x={154} y={228} s={92} mood="wow" /></g></g><g data-m="pop" style={wait(1200)}><Card x={148} y={310} bad><Words x={200} y={360} s={46} c="#fff6e6">?</Words></Card></g>
  </Pic>
)
/** One word each, in turn. */
const Say = ({ play }: { play: boolean }) => (
  <Pic play={play}>
    <g data-m="pop"><Who l={L.fox} x={52} y={216} s={104} mood="happy" /></g><g data-m="pop" style={wait(500)}><Bubble x={48} y={130} w={116}><Words x={106} y={171} s={32}>Cheese</Words></Bubble></g>
    <g data-m="pop" style={wait(120)}><Who l={L.cat} x={150} y={236} s={104} mood="wink" /></g><g data-m="pop" style={wait(1500)}><Bubble x={150} y={60} w={112}><Words x={206} y={101} s={32}>Friday</Words></Bubble></g>
    <g data-m="pop" style={wait(240)}><g data-m="bob" style={wait(2500)}><Who l={L.bear} x={248} y={216} s={104} mood="wow" /></g></g><g data-m="pop" style={wait(2500)}><Bubble x={242} y={138} w={112}><Words x={298} y={179} s={32}>Yummy</Words></Bubble></g>
  </Pic>
)
/** The family points at the bear. */
const Caught = ({ play }: { play: boolean }) => (
  <Pic play={play}>
    <g data-m="pop"><circle cx="200" cy="168" r="92" fill="#b8322a" /><circle cx="200" cy="168" r="76" fill="#17223f" /></g><g data-m="ring"><circle cx="200" cy="168" r="100" fill="none" stroke="#ffc24d" strokeWidth="9" /></g>
    <g data-m="pop" style={wait(200)}><Who l={L.bear} x={138} y={98} s={124} mood="wow" /></g>
    <g data-m="pop" style={wait(700)}><g data-m="bob" style={wait(1500)}><Who l={L.fox} x={52} y={236} s={92} mood="love" /></g></g>
    <g data-m="pop" style={wait(820)}><g data-m="bob" style={wait(1800)}><Who l={L.cat} x={256} y={236} s={92} mood="love" /></g></g>
    <g data-m="pop" style={wait(1200)}><rect x="136" y="290" width="128" height="58" rx="18" fill="#23573f" stroke="#fff6e6" strokeWidth="5" /><Words x={200} y={332} s={38} c="#ffc24d">+100</Words></g>
  </Pic>
)

export const tutorial: GameTutorial = {
  steps: [
    { text: 'Everybody gets the same secret word. The imposters are only told that they are one.', Scene: Cards },
    { text: 'The TV calls your name: say one word about it. Not too easy, the imposters are listening!', Scene: Say },
    { text: 'Vote for an imposter: 100 points. A caught imposter who guesses the word wins it all.', Scene: Caught },
  ],
}
