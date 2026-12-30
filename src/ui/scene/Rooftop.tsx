'use client'
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { preload } from 'react-dom'
import sky0 from './art/out/sky0.webp'
import sky1 from './art/out/sky1.webp'
import sky2 from './art/out/sky2.webp'
import sky3 from './art/out/sky3.webp'
import sky4 from './art/out/sky4.webp'
import sky5 from './art/out/sky5.webp'
import sky6 from './art/out/sky6.webp'
import lightsNight from './art/out/lights-night.webp'
import lightsDusk from './art/out/lights-dusk.webp'
import wallNight from './art/out/wall-night.webp'
import wallDusk from './art/out/wall-dusk.webp'
import twinkle0 from './art/out/twinkle0.webp'
import twinkle1 from './art/out/twinkle1.webp'
import twinkle2 from './art/out/twinkle2.webp'
import grain from './art/out/grain.png'
import { BEACON, STARS, WHEEL } from './places'
import { Glints } from './Glints'
import { STAGE_H, STAGE_W, type Level } from './stage'
import css from './scene.module.css'

const SKIES = [sky0, sky1, sky2, sky3, sky4, sky5, sky6]
/** How much of the last daylight is still on the wall and the strings of lights. */
const DUSK = [0, .06, .18, .36, .58, .82, 1]
/** Shown for the moment before the painting arrives. */
const WASH = ['#0a0c2e,#1b2052 60%,#0b0b20', '#0d0e33,#222458 60%,#0c0c24', '#12113e,#2f2a68 60%,#100e2a', '#19154c,#4d3179 60%,#161034', '#291e5e,#883d7d 60%,#1d1440', '#352468,#b04069 60%,#2a1a4c', '#472a74,#de5a62 60%,#38224f']
const at = (x: number, y: number, r: number): CSSProperties => ({ left: `${(x - r) / STAGE_W * 100}%`, top: `${(y - r) / STAGE_H * 100}%`, width: `${2 * r / STAGE_W * 100}%`, height: `${2 * r / STAGE_H * 100}%` })

/**
 * The rooftop in Beirut, looking west over the city to the sea. Fills its nearest positioned parent.
 * `level` is the countdown number: 6 is just after sunset, 0 is midnight. Changing it crossfades.
 * `sky` is drawn over the sky and sea but behind the string lights and the wall; fireworks go there.
 */
export function Rooftop({ level, dim, sky, children }: { level: Level; dim?: boolean; sky?: ReactNode; children?: ReactNode }) {
  // `shown` follows `level` as soon as that painting is ready, so a fade never starts on a half-loaded picture.
  const [shown, setShown] = useState<Level>(level), [held, setHeld] = useState<number[]>([level])
  const pics = useRef<(HTMLImageElement | null)[]>([])
  preload(SKIES[level]!.src, { as: 'image', fetchPriority: 'high' })

  useEffect(() => { setHeld((h) => (h.includes(level) ? h : [...h, level])) }, [level])
  useEffect(() => {
    if (shown === level || !held.includes(level)) return
    let live = true; const go = () => { if (live) setShown(level) }
    pics.current[level]?.decode().then(go, go)
    return () => { live = false }
  }, [level, held, shown])
  useEffect(() => {   // once settled, keep only this painting and the next one down
    const t = setTimeout(() => setHeld([shown, ...(shown > 0 ? [shown - 1] : [])]), 3200)
    return () => clearTimeout(t)
  }, [shown])

  return (
    <div className={css.root} style={{ background: `linear-gradient(${WASH[level]})` }}>
      <div className={css.stage}>
        {([6, 5, 4, 3, 2, 1, 0] as const).filter((l) => held.includes(l)).map((l) => (
          <img key={l} ref={(el) => { pics.current[l] = el }} src={SKIES[l]!.src} alt="" decoding="async" draggable={false} className={`${css.sky} ${l >= shown ? css.on : ''}`} />
        ))}
        <div className={`${css.fill} ${css.fade}`} style={{ opacity: shown > 3 ? 0 : [1, .8, .6, .3][shown] }}>
          {STARS.map((s, i) => <div key={i} className={`${css.fill} ${css.star}`} style={{ backgroundImage: s, animationDuration: `${3.4 + i * 1.3}s`, animationDelay: `${-i * 1.7}s` }} />)}
          <div className={css.meteor} />
        </div>
        <div className={`${css.fill} ${css.fade}`} style={{ opacity: [1, 1, .95, .85, .7, .45, .25][shown] }}>
          <svg className={css.wheel} style={at(WHEEL.x, WHEEL.y, WHEEL.r * 1.12)} viewBox="-112 -112 224 224" aria-hidden>
            {Array.from({ length: 32 }, (_, i) => { const a = i * Math.PI / 16; return <circle key={i} cx={(100 * Math.cos(a)).toFixed(2)} cy={(100 * Math.sin(a)).toFixed(2)} r={i % 2 ? 3 : 4.6} fill={['#ffd27a', '#ff6b7d', '#ffd27a', '#7fd4ff'][(i >> 1) % 4]} /> })}
            {Array.from({ length: 16 }, (_, i) => { const a = i * Math.PI / 8; return [34, 56, 78].map((d) => <circle key={`${i}-${d}`} cx={(d * Math.cos(a)).toFixed(2)} cy={(d * Math.sin(a)).toFixed(2)} r={2} fill={i % 2 ? '#ffb85c' : '#fff0d2'} opacity={.75} />) })}
            <circle r={8} fill="#ffe2a6" />
          </svg>
          <div className={css.beam} style={{ ...at(BEACON.x, BEACON.y, 430), top: `${(BEACON.y - 10) / STAGE_H * 100}%`, height: `${20 / STAGE_H * 100}%`, background: 'radial-gradient(ellipse 50% 50% at 75% 50%, rgb(255 240 205 / .20), rgb(255 240 205 / 0) 100%), linear-gradient(90deg, transparent 50%, rgb(255 240 205 / .26) 50%, rgb(255 240 205 / 0) 92%)', clipPath: 'polygon(50% 42%, 100% 0, 100% 100%, 50% 58%)' }} />
          <div className={css.beacon} style={{ ...at(BEACON.x, BEACON.y, 34), background: 'radial-gradient(circle, rgb(255 250 232 / .95) 0, rgb(255 226 160 / .42) 14%, rgb(255 210 130 / 0) 68%)' }} />
        </div>
        <Glints level={shown} />
        <div className={css.grain} style={{ backgroundImage: `url(${grain.src})` }} />
      </div>
      {sky}
      <div className={`${css.fill} ${css.dim}`} style={{ opacity: dim ? 1 : 0 }} />
      <div className={`${css.strip} ${css.wall}`}>
        <img src={wallNight.src} alt="" draggable={false} />
        <img src={wallDusk.src} alt="" draggable={false} className={css.fade} style={{ opacity: DUSK[shown] }} />
      </div>
      <div className={`${css.strip} ${css.lights}`}>
        <img src={lightsNight.src} alt="" draggable={false} />
        <img src={lightsDusk.src} alt="" draggable={false} className={css.fade} style={{ opacity: DUSK[shown] }} />
        {[twinkle0, twinkle1, twinkle2].map((t, i) => <img key={i} src={t.src} alt="" draggable={false} className={css[`twinkle${i}`]} />)}
      </div>
      <div className={css.content}>{children}</div>
    </div>
  )
}
