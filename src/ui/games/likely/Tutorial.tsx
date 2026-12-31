import type { CSSProperties, ReactNode } from 'react'
import { Critter } from '../../critter/Critter'
import type { Look, Mood } from '../../critter/looks'
import type { GameTutorial } from '../types'

const L = {
  bear: { animal: 'bear', hat: 'beanie', tint: 'sky' }, cat: { animal: 'cat', hat: 'flower', tint: 'pink' }, chick: { animal: 'chick', hat: 'propeller', tint: 'butter' }, fox: { animal: 'fox', hat: 'cone', tint: 'tomato' },
} satisfies Record<string, Look>

// everything moves by transform only; without data-play the last picture stands still
const CSS = `
.lk g{transform-box:fill-box;transform-origin:50% 90%}
.lk [data-m]{animation-delay:var(--w,0ms)!important}
.lk [data-m=pop]{animation:lk-pop .5s cubic-bezier(.34,1.56,.64,1) both}
.lk [data-m=swing]{transform-origin:50% -60px;animation:lk-swing 1.4s ease-out both}
.lk [data-m=look]{animation:lk-look 2.4s ease-in-out infinite}
.lk [data-m=snore]{animation:lk-snore 2.4s ease-in-out infinite}
.lk [data-m=z]{animation:lk-z 2.4s ease-out infinite}
.lk [data-m=tap]{animation:lk-tap 2.6s ease-in-out infinite}
.lk [data-m=ring]{animation:lk-ring 2.6s linear infinite}
.lk [data-m=throw]{animation:lk-throw 2.6s ease-in infinite}
.lk [data-m=hat]{animation:lk-hat .8s both}
.lk [data-m=cheer]{animation:lk-cheer .7s ease-in-out infinite}
@keyframes lk-pop{from{transform:scale(0)}}
@keyframes lk-swing{0%{transform:translateY(-240px)}35%{transform:rotate(5deg)}60%{transform:rotate(-3deg)}80%{transform:rotate(1.5deg)}to{transform:none}}
@keyframes lk-look{0%,to{transform:none}30%,70%{transform:rotate(var(--r,9deg))}}
@keyframes lk-snore{50%{transform:scale(1.05,.95)}}
@keyframes lk-z{0%{transform:translate(-14px,26px) scale(.4);opacity:0}30%{opacity:1}80%{opacity:1}to{transform:translate(10px,-22px);opacity:0}}
@keyframes lk-tap{0%,to{transform:translate(46px,60px)}30%,38%{transform:none}34%{transform:scale(.92)}60%{transform:translate(20px,30px)}}
@keyframes lk-ring{0%,33%{opacity:0}35%,to{opacity:1}}
@keyframes lk-throw{0%,40%{transform:translate(-70px,190px) scale(.3);opacity:0}42%{opacity:1}70%,to{transform:none;opacity:1}}
@keyframes lk-hat{0%{transform:translateY(-330px) rotate(18deg);animation-timing-function:cubic-bezier(.5,0,.9,.5)}55%{transform:scale(1.1,.84)}75%{transform:translateY(-10px)}to{transform:none}}
@keyframes lk-cheer{50%{transform:translateY(-16px)}}
.lk:not([data-play]) *{animation:none!important}
@media (prefers-reduced-motion:reduce){.lk *{animation:none!important}}`

const Pic = ({ play, children }: { play: boolean; children: ReactNode }) => <svg className="lk" viewBox="0 0 400 400" aria-hidden data-play={play || undefined}><style>{CSS}</style>{children}</svg>
const wait = (ms: number, more?: Record<string, string>) => ({ '--w': `${ms}ms`, ...more }) as CSSProperties
/** the light pictures the phones already have */
const Img = ({ n, x, y, w, h }: { n: string; x: number; y: number; w: number; h: number }) => <image href={`/snow/m/${n}.webp`} x={x} y={y} width={w} height={h} preserveAspectRatio="none" />
const Who = ({ l, x, y, s, mood, bare }: { l: Look; x: number; y: number; s: number; mood?: Mood; bare?: boolean }) => <svg x={x} y={y} width={s} height={s * 1.08} viewBox="-2 -12 124 134" overflow="visible"><Critter look={l} mood={mood} bare={bare} size="100%" /></svg>
const Words = ({ x, y, s, children, c = '#fbeccb' }: { x: number; y: number; s: number; children: ReactNode; c?: string }) => <text x={x} y={y} textAnchor="middle" fontFamily="var(--display)" fontSize={s} fill={c}>{children}</text>

/** The sign asks who falls asleep first. Two look at the bear. The bear is asleep. */
const Think = ({ play }: { play: boolean }) => (
  <Pic play={play}>
    <g data-m="swing"><path d="M118 0V70M282 0V70" stroke="#c9a56b" strokeWidth="7" /><Img n="board" x={52} y={36} w={296} h={138} /><Words x={200} y={102} s={36}>Who falls</Words><Words x={200} y={144} s={36}>asleep first?</Words></g>
    <g data-m="pop" style={wait(500)}><g data-m="look" style={wait(1000, { '--r': '10deg' })}><Who l={L.fox} x={42} y={222} s={104} mood="smug" /></g></g>
    <g data-m="pop" style={wait(620)}><g data-m="look" style={wait(1000, { '--r': '-10deg' })}><Who l={L.cat} x={256} y={222} s={104} mood="wink" /></g></g>
    <g data-m="pop" style={wait(740)}><g data-m="snore" style={wait(0)}><Who l={L.bear} x={136} y={218} s={130} mood="sleepy" /></g></g>
    <g data-m="z" style={wait(1300)}><Words x={250} y={234} s={38} c="#fff">z</Words></g><g data-m="z" style={wait(1700)}><Words x={280} y={212} s={48} c="#fff">Z</Words></g>
  </Pic>
)

const TILES: [Look, number, number, Mood][] = [[L.fox, 122, 82, 'happy'], [L.cat, 204, 82, 'happy'], [L.chick, 122, 172, 'happy'], [L.bear, 204, 172, 'sleepy']]
/** One tap on the bear, and the vote flies off as a snowball. */
const Tap = ({ play }: { play: boolean }) => (
  <Pic play={play}>
    <g data-m="pop"><rect x="100" y="34" width="200" height="332" rx="34" fill="#0d1636" /><rect x="112" y="52" width="176" height="296" rx="20" fill="#23417d" />
      {TILES.map(([l, x, y, m]) => <g key={l.animal}><rect x={x} y={y} width="74" height="82" rx="14" fill="#fbeccb" /><Who l={l} x={x + 6} y={y + 11} s={62} mood={m} /></g>)}
      <rect x="126" y="276" width="148" height="50" rx="16" fill="#c23a2e" /><Words x={200} y={311} s={31}>Vote</Words></g>
    <g data-m="ring"><rect x="202" y="170" width="78" height="86" rx="16" fill="none" stroke="#ffc24d" strokeWidth="9" /></g>
    <g data-m="throw"><Img n="ball" x={286} y={52} w={82} h={82} /></g>
    <g data-m="tap"><g style={{ rotate: '-24deg' }}><Img n="mitten-red" x={232} y={222} w={106} h={124} /></g></g>
  </Pic>
)

/** The hat lands on the bear, the ones who picked it cheer, and their points pop up. */
const Win = ({ play }: { play: boolean }) => (
  <Pic play={play}>
    <Img n="ball" x={100} y={226} w={200} h={200} />
    <g data-m="pop"><Who l={L.bear} x={120} y={128} s={160} mood="wow" bare /></g>
    <g data-m="hat" style={wait(700)}><Img n="hat-yellow" x={137} y={82} w={126} h={135} /></g>
    <g data-m="pop" style={wait(1300)}><g data-m="cheer" style={wait(1500)}><Who l={L.fox} x={34} y={218} s={90} mood="love" /></g></g>
    <g data-m="pop" style={wait(1400)}><g data-m="cheer" style={wait(1850)}><Who l={L.chick} x={278} y={218} s={90} mood="love" /></g></g>
    <g data-m="pop" style={wait(1700)}><Img n="board" x={120} y={294} w={160} h={64} /><Words x={200} y={342} s={36} c="#ffc24d">+100</Words></g>
  </Pic>
)

export const tutorial: GameTutorial = {
  steps: [
    { text: 'Read the question and think: who in this room would do that?', Scene: Think },
    { text: 'Vote for that person on your phone, and yes, you can pick yourself.', Scene: Tap },
    { text: 'If your person gets the most votes, you win 100 points. Second place is worth 50.', Scene: Win },
  ],
}
