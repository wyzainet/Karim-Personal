import type { ReactNode } from 'react'
import { Critter } from '../../critter/Critter'
import type { Look, Mood } from '../../critter/looks'
import type { GameTutorial } from '../types'

const INK = '#12302D', S = { stroke: INK, strokeWidth: 5, strokeLinejoin: 'round', strokeLinecap: 'round' } as const
const WHO: Record<'teta' | 'kid' | 'cousin' | 'uncle', Look> = { teta: { animal: 'cat', hat: 'flower', tint: 'pink' }, kid: { animal: 'chick', hat: 'propeller', tint: 'sky' }, cousin: { animal: 'fox', hat: 'beanie', tint: 'mint' }, uncle: { animal: 'bear', hat: 'tophat', tint: 'plum' } }

const CSS = `
.gc *{transform-box:fill-box}
.gc-ring{animation:gcring 1.5s ease-in-out infinite;transform-origin:50% 100%}
.gc-pop{animation:gcpop .5s cubic-bezier(.34,1.56,.64,1) both;transform-origin:50% 100%}
.gc-nod{animation:gcnod 1.5s ease-in-out infinite;transform-origin:50% 100%}
.gc-what{animation:gcwhat 1.5s ease-in-out infinite;transform-origin:50% 100%}
.gc-melt{animation:gcmelt 4s linear infinite;transform-origin:50% 100%}
.gc-drop{animation:gcdrip 1.3s ease-in infinite}
.gc-tap{animation:gctap 4s ease-in-out infinite}
.gc-push{animation:gcpush 4s ease-in-out infinite;transform-origin:50% 100%}
.gc-far{animation:gcfar 2s .4s cubic-bezier(.2,.75,.3,1) both}
.gc-mid{animation:gcmid 1.5s .4s cubic-bezier(.2,.75,.3,1) both}
.gc-low{animation:gclow 1s .4s cubic-bezier(.2,.75,.3,1) both}
.gc-star{animation:gcstar .7s 2.4s cubic-bezier(.34,1.56,.64,1) both;transform-origin:50% 50%}
.gc-hop{animation:gcnod .6s 2.5s ease-in-out infinite;transform-origin:50% 100%}
@keyframes gcring{0%,46%,100%{transform:none}6%,22%,38%{transform:rotate(-7deg) translateY(-7px)}14%,30%{transform:rotate(7deg) translateY(-7px)}}
@keyframes gcpop{from{transform:scale(0)}}
@keyframes gcnod{0%,100%{transform:none}50%{transform:translateY(-9px) rotate(-3deg)}}
@keyframes gcwhat{0%,100%{transform:rotate(-9deg)}50%{transform:rotate(9deg) scale(1.1)}}
@keyframes gcmelt{0%,6%{transform:none;opacity:1}78%{transform:scale(.7,.3);opacity:1}90%,96%{transform:scale(.5,.04);opacity:0}100%{transform:none;opacity:1}}
@keyframes gcdrip{0%{transform:none;opacity:0}20%{opacity:1}100%{transform:translateY(62px);opacity:0}}
@keyframes gctap{0%,100%{transform:translate(70px,60px)}24%,36%{transform:none}30%{transform:translateY(12px)}60%{transform:translate(70px,60px)}}
@keyframes gcpush{0%,27%,40%,100%{transform:none}30%{transform:translateY(9px) scale(.98,.92)}}
@keyframes gcfar{from{transform:translateX(-215px)}}
@keyframes gcmid{from{transform:translateX(-120px)}}
@keyframes gclow{from{transform:translateX(-45px)}}
@keyframes gcstar{from{transform:translateY(-200px) rotate(-200deg)}}
.gc[data-still] *{animation:none!important}
@media (prefers-reduced-motion:reduce){.gc *{animation:none!important}}`

const Pic = ({ play, children }: { play: boolean; children: ReactNode }) => (
  <svg viewBox="0 0 400 400" className="gc" aria-hidden data-still={play ? undefined : true}><style>{CSS}</style>{children}</svg>
)
const At = ({ x, y, s, l, mood, c }: { x: number; y: number; s: number; l: Look; mood?: Mood; c?: string }) => <g className={c}><svg x={x} y={y} width={s} height={s * 1.08} viewBox="-2 -12 124 134"><Critter look={l} mood={mood} size="100%" /></svg></g>
const Snow = ({ y, c = '#f3f7ff', d = 0 }: { y: number; c?: string; d?: number }) => <><path d={`M0 ${y} Q100 ${y - 34 + d} 205 ${y - 8} T400 ${y - 12 - d} V400 H0Z`} fill={c} /><path d={`M0 ${y} Q100 ${y - 34 + d} 205 ${y - 8} T400 ${y - 12 - d}`} fill="none" stroke="#b9caec" strokeWidth="5" /></>

/** The old telephone rings. Teta knows it well; the little one has never seen such a thing. */
const World = ({ play }: { play: boolean }) => (
  <Pic play={play}>
    <Snow y={300} />
    <g className="gc-ring">
      <path d="M150 262 Q152 206 200 206 Q248 206 250 262 Z" fill="#c23a2e" {...S} /><rect x="140" y="256" width="120" height="20" rx="9" fill="#9c2b22" {...S} />
      <circle cx="200" cy="240" r="25" fill="#fff6e4" {...S} />{Array.from({ length: 9 }, (_, i) => <circle key={i} cx={200 + 16 * Math.cos(i * 0.58 - 2.4)} cy={240 + 16 * Math.sin(i * 0.58 - 2.4)} r="3.4" fill={INK} />)}
      <path d="M134 206 Q130 176 158 176 L162 188 H238 L242 176 Q270 176 266 206 Q252 214 238 204 Q200 194 162 204 Q148 214 134 206Z" fill="#d8493b" {...S} />
      <path d="M116 150 L102 134 M146 138 L140 118 M254 138 L260 118 M284 150 L298 134" fill="none" stroke="#ffc24d" strokeWidth="8" strokeLinecap="round" />
    </g>
    <At x={46} y={190} s={118} l={WHO.teta} mood="smug" c="gc-nod" />
    <At x={248} y={214} s={102} l={WHO.kid} mood="wow" />
    <g className="gc-what"><text x="310" y="204" textAnchor="middle" fontFamily="var(--display)" fontSize="84" fill="#ffc24d" stroke={INK} strokeWidth="9" paintOrder="stroke" strokeLinejoin="round">?</text></g>
    <path d="M0 320 Q90 296 190 310 T400 302 V400 H0Z" fill="#fff" />
  </Pic>
)

const FLAKE = 'M0 -46V46M-40 -23L40 23M-40 23L40 -23M-12 -38L0 -27L12 -38M-12 38L0 27L12 38M-39 -8L-24 -14L-27 -30M39 8L24 14L27 30M-39 8L-24 14L-27 30M39 -8L24 -14L27 -30'
const Boardlet = ({ y, c, l }: { y: number; c: string; l: string }) => <g><rect x="78" y={y} width="196" height="62" rx="15" fill={c} {...S} /><circle cx="110" cy={y + 31} r="19" fill="#fffaf0" /><text x="110" y={y + 41} textAnchor="middle" fontFamily="var(--num)" fontSize="27" fill={c}>{l}</text><path d={`M144 ${y + 31} h${l === 'A' ? 98 : 74}`} stroke="#fffaf0" strokeWidth="11" strokeLinecap="round" opacity=".85" /></g>
/** The snowflake drips away while the paw is already there. */
const Quick = ({ play }: { play: boolean }) => (
  <Pic play={play}>
    <Snow y={330} />
    <g className="gc-drop"><path d="M126 158 Q114 176 126 180 Q138 176 126 158Z" fill="#bfe0ff" {...S} strokeWidth={3} /></g><g className="gc-drop" style={{ animationDelay: '-.6s' }}><path d="M160 154 Q148 172 160 176 Q172 172 160 154Z" fill="#bfe0ff" {...S} strokeWidth={3} /></g>
    <At x={190} y={86} s={108} l={WHO.cousin} mood="wink" />
    <g transform="translate(130 104)"><g className="gc-melt"><path d={FLAKE} fill="none" stroke={INK} strokeWidth="23" strokeLinecap="round" strokeLinejoin="round" transform="scale(1.24)" /><path d={FLAKE} fill="none" stroke="#fff" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" transform="scale(1.24)" /></g></g>
    <g className="gc-push"><Boardlet y={190} c="#b8322a" l="A" /></g><Boardlet y={266} c="#23508c" l="B" />
    <g className="gc-tap"><g transform="translate(-12 -6)"><path d="M236 246c-7-2-12 5-7 11l24 32c4 6 10 10 18 10h28c14 0 22-10 22-24v-22c0-11-15-13-17-4-1-10-16-11-17-1-2-9-16-9-17 1l-7-26c-4-12-21-8-18 5l8 30z" fill="#ffc24d" {...S} strokeWidth={5} /><path d="M255 296 h58 l5 30 h-66z" fill="#2f8a62" {...S} /></g></g>
  </Pic>
)

const Sled = ({ x, y, l, c, mood, k }: { x: number; y: number; l: Look; c: string; mood?: Mood; k: string }) => (
  <g className={k}>
    <path d={`M${x} ${y - 10} h92 q20 0 18 -20`} fill="none" stroke={INK} strokeWidth="14" strokeLinecap="round" /><path d={`M${x} ${y - 10} h92 q20 0 18 -20`} fill="none" stroke={c} strokeWidth="6" strokeLinecap="round" />
    <path d={`M${x + 22} ${y - 14} v-12 M${x + 72} ${y - 14} v-12`} stroke={INK} strokeWidth="7" />
    <At x={x + 10} y={y - 108} s={76} l={l} mood={mood} c={k === 'gc-far' ? 'gc-hop' : undefined} />
    <rect x={x + 2} y={y - 36} width="92" height="14" rx="6" fill="#a8703c" {...S} strokeWidth={4} />
  </g>
)
/** Three sledges, three distances, one star. */
const Race = ({ play }: { play: boolean }) => (
  <Pic play={play}>
    <Snow y={168} c="#dfe9fc" d={16} />
    <g><path d="M318 96 V348" stroke={INK} strokeWidth="16" strokeLinecap="round" /><path d="M318 96 V348" stroke="#fff3da" strokeWidth="8" strokeLinecap="round" /><path d="M318 96 V348" stroke="#c23a2e" strokeWidth="8" strokeDasharray="22 22" /><path d="M318 98 h40 l-11 15 l11 15 h-40z" fill="#c23a2e" {...S} /></g>
    {[196, 268, 344].map(y => <path key={y} d={`M20 ${y} H380`} stroke="#b9caec" strokeWidth="7" strokeLinecap="round" />)}
    <Sled x={74} y={200} l={WHO.uncle} c="#23508c" mood="sad" k="gc-low" />
    <Sled x={196} y={272} l={WHO.teta} c="#c23a2e" mood="love" k="gc-far" />
    <Sled x={122} y={348} l={WHO.kid} c="#2f8a62" mood="happy" k="gc-mid" />
    <g className="gc-star"><path transform="translate(190 64) scale(1.08)" d="M50 7 L62.5 34 L92 37.5 L70 57.5 L76 87 L50 72 L24 87 L30 57.5 L8 37.5 L37.5 34Z" fill="#ffc24d" {...S} strokeWidth={6} /></g>
  </Pic>
)

export const tutorial: GameTutorial = {
  steps: [
    { text: "Every question comes from one generation's world. Know one that isn't yours? Bonus!", Scene: World },
    { text: 'Tap the right answer before the snowflake melts for another bonus.', Scene: Quick },
    { text: "Right answers push your generation's sledge. The one that gets furthest wins a star.", Scene: Race },
  ],
}
