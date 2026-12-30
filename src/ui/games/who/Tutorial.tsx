import type { CSSProperties, ReactNode } from 'react'
import { Critter } from '../../critter/Critter'
import type { Look, Mood } from '../../critter/looks'
import type { GameTutorial } from '../types'

const INK = '#12302D', S = { stroke: INK, strokeWidth: 6, strokeLinejoin: 'round', strokeLinecap: 'round' } as const
const L = {
  cat: { animal: 'cat', hat: 'flower', tint: 'pink' }, bear: { animal: 'bear', hat: 'beanie', tint: 'sky' }, fox: { animal: 'fox', hat: 'cone', tint: 'tomato' }, chick: { animal: 'chick', hat: 'propeller', tint: 'butter' },
} satisfies Record<string, Look>

// everything moves by transform and opacity only; without data-play the last picture stands still
const CSS = `
.wh [data-m]{transform-box:fill-box;transform-origin:50% 90%}
.wh [data-m]{animation-delay:var(--w,0ms)!important}
.wh [data-m=pop]{animation:wh-pop .5s cubic-bezier(.34,1.56,.64,1) both}
.wh [data-m=note]{transform-origin:50% 0;animation:wh-note 1.2s ease-out both}
.wh [data-m=peek]{animation:wh-peek 1.1s cubic-bezier(.3,.7,.3,1) both}
.wh [data-m=eyes]{animation:wh-eyes 3.2s linear infinite}
.wh [data-m=tap]{animation:wh-tap 2.6s ease-in-out infinite}
.wh [data-m=ring]{animation:wh-ring 2.6s linear infinite}
.wh [data-m=fly]{animation:wh-fly 1.7s both}
.wh [data-m=cheer]{animation:wh-cheer .7s ease-in-out infinite}
@keyframes wh-pop{from{transform:scale(0)}}
@keyframes wh-note{0%{transform:translateY(-300px) rotate(10deg)}50%{transform:translateY(8px) rotate(-4deg)}75%{transform:rotate(2deg)}to{transform:none}}
@keyframes wh-peek{0%{transform:translateY(230px)}70%{transform:translateY(-14px)}to{transform:none}}
@keyframes wh-eyes{0%,42%{transform:translateX(-9px)}46%,92%{transform:translateX(9px)}to{transform:translateX(-9px)}}
@keyframes wh-tap{0%,to{transform:translate(46px,60px)}30%,38%{transform:none}34%{transform:scale(.92)}60%{transform:translate(20px,30px)}}
@keyframes wh-ring{0%,33%{opacity:0}35%,to{opacity:1}}
@keyframes wh-fly{0%{transform:translateY(154px)}12%{transform:translateY(154px) rotate(4deg)}24%{transform:translateY(154px) rotate(-5deg)}36%{transform:translateY(154px) rotate(6deg)}48%{transform:translateY(150px) scale(.94,1.18)}80%{transform:translate(0,-14px) rotate(12deg)}to{transform:none}}
@keyframes wh-cheer{50%{transform:translateY(-16px)}}
.wh:not([data-play]) *{animation:none!important}
@media (prefers-reduced-motion:reduce){.wh *{animation:none!important}}`

const Pic = ({ play, children }: { play: boolean; children: ReactNode }) => <svg className="wh" viewBox="0 0 400 400" aria-hidden data-play={play || undefined}><style>{CSS}</style>{children}</svg>
const wait = (ms: number) => ({ '--w': `${ms}ms` }) as CSSProperties
/** the light pictures the phones already have */
const Img = ({ n, x, y, w, h }: { n: string; x: number; y: number; w: number; h: number }) => <image href={`/snow/m/${n}.webp`} x={x} y={y} width={w} height={h} />
const Who = ({ l, x, y, s, mood }: { l: Look; x: number; y: number; s: number; mood?: Mood }) => <svg x={x} y={y} width={s} height={s * 1.08} viewBox="-2 -12 124 134" overflow="visible"><Critter look={l} mood={mood} size="100%" /></svg>
const Words = ({ x, y, s, children, c, font = 'var(--display)' }: { x: number; y: number; s: number; children: ReactNode; c: string; font?: string }) => <text x={x} y={y} textAnchor="middle" fontFamily={font} fontSize={s} fill={c}>{children}</text>

/** The balaclava, drawn like the animals. 180 wide, its middle at 0, its lower edge at 0. */
const Mask = ({ empty }: { empty?: boolean }) => (
  <>
    <circle cx="0" cy="-206" r="27" fill="#FBE8C6" {...S} />
    <path d="M-88 -4 C-100 -120 -70 -186 0 -186 C70 -186 100 -120 88 -4 Q0 22 -88 -4 Z" fill="#C23A2E" {...S} />
    <path d="M-62 -140 Q-74 -70 -68 -2 M-32 -170 Q-42 -150 -44 -136 M-36 -50 V4 M0 -180 V-144 M0 -46 V8 M32 -170 Q42 -150 44 -136 M36 -50 V4 M62 -140 Q74 -70 68 -2" fill="none" stroke="#8E241B" strokeWidth="5" strokeLinecap="round" />
    <ellipse cx="0" cy="-96" rx="60" ry="33" fill={empty ? '#5B1510' : '#1F0B10'} stroke="#E3604F" strokeWidth="9" />
    {!empty && <><circle cx="-25" cy="-96" r="19" fill="#FFFAF0" /><circle cx="25" cy="-96" r="19" fill="#FFFAF0" /><g data-m="eyes"><circle cx="-25" cy="-94" r="10" fill={INK} /><circle cx="25" cy="-94" r="10" fill={INK} /></g></>}
  </>
)

/** A secret on a note, and somebody in a balaclava who would rather not talk about it. */
const Read = ({ play }: { play: boolean }) => (
  <Pic play={play}>
    <g data-m="peek" style={wait(700)}><g transform="translate(200 392)"><Mask /></g></g>
    <g data-m="note"><path d="M66 74 L148 70 L236 75 L334 69 L331 122 L335 172 L250 176 L160 171 L68 177 L71 124 Z" fill="#F9ECCB" {...S} />
      <Words x={200} y={119} s={39} c="#3a1a0c" font="'Note Hand', var(--body)">I ate the last</Words><Words x={200} y={158} s={39} c="#3a1a0c" font="'Note Hand', var(--body)">chocolate.</Words><circle cx="200" cy="72" r="11" fill="#C23A2E" {...S} strokeWidth={4} /></g>
  </Pic>
)

const TILES: [Look, number, number, Mood][] = [[L.fox, 122, 82, 'happy'], [L.bear, 204, 82, 'happy'], [L.chick, 122, 172, 'happy'], [L.cat, 204, 172, 'smug']]
/** Four faces on the phone, and one tap on the cat. */
const Tap = ({ play }: { play: boolean }) => (
  <Pic play={play}>
    <g data-m="pop"><rect x="100" y="34" width="200" height="332" rx="34" fill="#0d1636" /><rect x="112" y="52" width="176" height="296" rx="20" fill="#23417d" />
      {TILES.map(([l, x, y, m]) => <g key={l.animal}><rect x={x} y={y} width="74" height="82" rx="14" fill="#fbeccb" /><Who l={l} x={x + 6} y={y + 11} s={62} mood={m} /></g>)}
      <path d="M126 276 H274 V324 H126 Z" fill="#F9ECCB" /><path d="M140 292 H256 M140 308 H222" stroke="#8a3a1c" strokeWidth="6" strokeLinecap="round" /></g>
    <g data-m="ring"><rect x="202" y="170" width="78" height="86" rx="16" fill="none" stroke="#ffc24d" strokeWidth="9" /></g>
    <g data-m="tap"><g transform="rotate(-24 270 300)"><Img n="mitten-red" x={220} y={221} w={106} h={124} /></g></g>
  </Pic>
)

/** The mask flies off, it was the cat, and the one who knew jumps for joy. */
const Off = ({ play }: { play: boolean }) => (
  <Pic play={play}>
    <Who l={{ ...L.cat, hat: 'bow' }} x={130} y={182} s={140} mood="wow" />
    <g data-m="fly" style={wait(300)}><g transform="translate(200 186) rotate(12) scale(.68)"><Mask empty /></g></g>
    <g data-m="pop" style={wait(1500)}><g data-m="cheer" style={wait(1700)}><Who l={L.fox} x={36} y={214} s={92} mood="love" /></g></g>
    <g data-m="pop" style={wait(1650)}><g data-m="cheer" style={wait(2050)}><Who l={L.chick} x={276} y={214} s={92} mood="love" /></g></g>
    <g data-m="pop" style={wait(2000)}><Img n="board" x={134} y={310} w={132} h={54} /><Words x={200} y={350} s={31} c="#ffc24d">+100</Words></g>
  </Pic>
)

export const tutorial: GameTutorial = {
  steps: [
    { text: 'Somebody in this room wrote this secret, and now everyone can read it.', Scene: Read },
    { text: 'Tap the person who wrote it, and if it was you, keep a straight face.', Scene: Tap },
    { text: 'When the mask comes off, a right guess wins 100 points, and so does fooling the family.', Scene: Off },
  ],
}
