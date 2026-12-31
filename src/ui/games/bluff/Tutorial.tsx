import type { CSSProperties, ReactNode } from 'react'
import { Critter } from '../../critter/Critter'
import type { Look, Mood } from '../../critter/looks'
import type { GameTutorial } from '../types'

const L = {
  fox: { animal: 'fox', hat: 'beret', tint: 'tomato' }, cat: { animal: 'cat', hat: 'flower', tint: 'pink' }, chick: { animal: 'chick', hat: 'propeller', tint: 'butter' }, penguin: { animal: 'penguin', hat: 'beanie', tint: 'sky' },
} satisfies Record<string, Look>

// everything moves by transform and opacity only; without data-play the last picture stands still
const CSS = `
.bf g{transform-box:fill-box;transform-origin:50% 90%}
.bf [data-m]{animation-delay:var(--w,0ms)!important}
.bf [data-m=pop]{animation:bf-pop .5s cubic-bezier(.34,1.56,.64,1) both}
.bf [data-m=swing]{transform-origin:50% -60px;animation:bf-swing 1.4s ease-out both}
.bf [data-m=stamp]{transform-origin:50% 50%;animation:bf-stamp .5s cubic-bezier(.4,0,.4,1.4) both}
.bf [data-m=mark]{animation:bf-mark 1.7s linear both}
.bf [data-m=float]{animation:bf-float 3.4s ease-in-out infinite}
.bf [data-m=hop]{animation:bf-hop .8s both}
.bf [data-m=giggle]{animation:bf-giggle .5s ease-in-out infinite}
.bf [data-m=slide]{animation:bf-slide .7s cubic-bezier(.2,.7,.3,1) both}
.bf [data-m=crack]{animation:bf-show 1ms linear both}
.bf [data-m=left]{transform-origin:50% 50%;animation:bf-left .9s ease-in both}
.bf [data-m=right]{transform-origin:50% 50%;animation:bf-right .9s ease-in both}
.bf [data-m=fall]{animation:bf-fall .9s both}
.bf [data-m=ring]{transform-origin:50% 50%;animation:bf-ring 2.4s ease-out infinite}
@keyframes bf-pop{from{transform:scale(0)}}
@keyframes bf-show{from{opacity:0}}
@keyframes bf-swing{0%{transform:translateY(-240px)}35%{transform:rotate(5deg)}60%{transform:rotate(-3deg)}80%{transform:rotate(1.5deg)}to{transform:none}}
@keyframes bf-stamp{0%{transform:translateY(-90px) scale(1.8) rotate(-12deg);opacity:0}60%{transform:scale(.9);opacity:1}to{transform:none}}
@keyframes bf-mark{0%{opacity:0}10%,90%{opacity:1}to{opacity:0}}
@keyframes bf-float{50%{transform:translateY(5px) rotate(.6deg)}}
@keyframes bf-hop{0%{transform:translate(var(--x,0px),150px);opacity:0;animation-timing-function:cubic-bezier(.2,.7,.4,1)}12%{opacity:1}55%{transform:translate(0,-34px);animation-timing-function:cubic-bezier(.5,0,.9,.5)}78%{transform:scale(1.12,.82)}to{transform:none}}
@keyframes bf-giggle{50%{transform:translateY(-7px) rotate(4deg)}}
@keyframes bf-slide{from{transform:translateX(var(--x,-340px));opacity:0}}
@keyframes bf-left{0%{transform:none}25%{transform:translateY(-6px) rotate(3deg)}to{transform:translate(-12px,46px) rotate(-22deg);opacity:0}}
@keyframes bf-right{0%{transform:none}25%{transform:translateY(-6px) rotate(-3deg)}to{transform:translate(12px,46px) rotate(22deg);opacity:0}}
@keyframes bf-fall{0%{transform:translateY(-92px);animation-timing-function:cubic-bezier(.2,.6,.4,1)}30%{transform:translateY(-132px) rotate(-14deg);animation-timing-function:cubic-bezier(.5,0,.9,.5)}72%{transform:translateY(22px) rotate(12deg)}to{transform:none}}
@keyframes bf-ring{from{transform:scale(.3);opacity:1}to{transform:scale(1);opacity:0}}
.bf [data-only=play]{display:none}.bf[data-play] [data-only=play]{display:block}
.bf:not([data-play]) *{animation:none!important}
@media (prefers-reduced-motion:reduce){.bf *{animation:none!important}.bf [data-only=play]{display:none!important}}`

const Pic = ({ play, children }: { play: boolean; children: ReactNode }) => <svg className="bf" viewBox="0 0 400 400" aria-hidden data-play={play || undefined}><style>{CSS}</style>{children}</svg>
const wait = (ms: number, more?: Record<string, string>) => ({ '--w': `${ms}ms`, ...more }) as CSSProperties
/** the light pictures the phones already have */
const Img = ({ n, x, y, w, h }: { n: string; x: number; y: number; w: number; h: number }) => <image href={`/snow/m/${n}.webp`} x={x} y={y} width={w} height={h} preserveAspectRatio="none" />
const Who = ({ l, x, y, s, mood }: { l: Look; x: number; y: number; s: number; mood?: Mood }) => <svg x={x} y={y} width={s} height={s * 1.08} viewBox="-2 -12 124 134" overflow="visible"><Critter look={l} mood={mood} size="100%" /></svg>
const Words = ({ x, y, s, children, c = '#fbeccb', f = 'display' }: { x: number; y: number; s: number; children: ReactNode; c?: string; f?: string }) => <text x={x} y={y} textAnchor="middle" fontFamily={`var(--${f})`} fontSize={s} fill={c}>{children}</text>
const Ice = ({ y, children, x = 70, w = 260, dx = 0 }: { y: number; children?: ReactNode; x?: number; w?: number; /** moves the word away from whoever stands there */ dx?: number }) => (
  <g><path d={`M${x} ${y + 10}h${w}v44q-${w / 2} 10 -${w} 0z`} fill="#8db2de" /><path d={`M${x} ${y + 10}h${w}v12h-${w}z`} fill="#c3daf3" />
    <path d={`M${x - 6} ${y + 12}q14 -18 34 -12q22 -14 44 -2q26 -12 52 1q30 -12 56 1q30 -10 ${w - 196} 12q-60 8 -${w / 2} 3q-70 8 -${w / 2 + 8} -3z`} fill="#f4f8ff" />{children && <Words x={x + w / 2 + dx} y={y + 47} s={30} f="num" c="#17305f">{children}</Words>}</g>
)

/** The sign has a hole in it. The fox has an idea, and it isn't a good one. */
const Fill = ({ play }: { play: boolean }) => (
  <Pic play={play}>
    <g data-m="swing"><path d="M110 0V70M290 0V70" stroke="#c9a56b" strokeWidth="7" /><Img n="board" x={42} y={48} w={316} h={150} /><Words x={200} y={112} s={34}>Penguins love</Words><rect x="100" y="126" width="200" height="50" rx="12" fill="#140904" />
      <g data-m="mark" data-only="play" style={wait(500)}><Words x={200} y={165} s={38} c="#8a6a4a">?</Words></g></g>
    <g data-m="stamp" style={wait(2100)}><Words x={200} y={164} s={36} f="num" c="#ffc24d">PIZZA</Words></g>
    <g data-m="pop" style={wait(500)}><g data-m="giggle" style={wait(2500)}><Who l={L.fox} x={64} y={214} s={132} mood="smug" /></g></g>
    <g data-m="pop" style={wait(700)}><Who l={L.penguin} x={214} y={222} s={118} mood="wow" /></g>
  </Pic>
)

/** Three slabs of ice, one of them is true. The chick is clever. The cat is hungry. */
const Find = ({ play }: { play: boolean }) => (
  <Pic play={play}>
    <g data-m="slide" style={wait(100)}><g data-m="float"><Ice y={96} dx={-32}>PIZZA</Ice></g></g>
    <g data-m="slide" style={wait(260, { '--x': '340px' })}><g data-m="float" style={wait(-1100)}><Ice y={202} dx={26}>FISH</Ice></g></g>
    <g data-m="slide" style={wait(420)}><g data-m="float" style={wait(-2200)}><Ice y={308} x={90} w={220}>SOCKS</Ice></g></g>
    <g data-m="hop" style={wait(1500, { '--x': '80px' })}><Who l={L.cat} x={222} y={32} s={80} mood="happy" /></g>
    <g data-m="hop" style={wait(2100, { '--x': '-80px' })}><Who l={L.chick} x={92} y={138} s={80} mood="love" /></g>
  </Pic>
)

/** The pizza was a lie. The cat gets wet, the fox gets the points. */
const Splash = ({ play }: { play: boolean }) => (
  <Pic play={play}>
    <path d="M62 262Q92 216 200 216T338 262Q330 316 200 316T62 262Z" fill="#cfe2f7" /><path d="M80 262Q108 230 200 230T320 262Q312 302 200 302T80 262Z" fill="#0a1f4a" />
    <g data-m="ring" style={wait(1500)}><ellipse cx="200" cy="268" rx="104" ry="28" fill="none" stroke="#7fb0e0" strokeWidth="5" /></g>
    <g data-m="fall" style={wait(1100)}><Who l={L.cat} x={150} y={186} s={100} mood="wow" /></g>
    <path d="M118 278q20 -12 41 0t41 0t41 0t41 0q-20 24 -82 24t-82 -24z" fill="#143a72" />
    <g data-only="play"><g data-m="left" style={wait(1100)}><path d="M70 232h136l-14 26 16 24H70z" fill="#a9c6e8" /><path d="M66 234q60 -20 142 -4l-6 12q-70 -10 -136 2z" fill="#f4f8ff" /><Words x={142} y={272} s={30} f="num" c="#17305f">PIZ</Words></g>
      <g data-m="right" style={wait(1100)}><path d="M206 232h124v50H208l-16 -24z" fill="#a9c6e8" /><path d="M208 230q70 -12 126 4v8q-60 -12 -132 0z" fill="#f4f8ff" /><Words x={258} y={272} s={30} f="num" c="#17305f">ZA</Words></g></g>
    <g data-m="pop" style={wait(300)}><g data-m="giggle" style={wait(1700)}><Who l={L.fox} x={60} y={84} s={112} mood="love" /></g></g>
    <g data-m="pop" style={wait(2100)}><Img n="board" x={186} y={92} w={158} h={76} /><Words x={265} y={146} s={40} f="num" c="#ffc24d">+100</Words></g>
  </Pic>
)

export const tutorial: GameTutorial = {
  steps: [
    { text: 'A true story has a missing word. Write a lie that sounds real. Each team picks its best one.', Scene: Fill },
    { text: 'The true answer hides among the lies. Find it and win 100 points.', Scene: Find },
    { text: "If anyone believes your team's lie, your whole team wins 50. The best lie wins 100.", Scene: Splash },
  ],
}
