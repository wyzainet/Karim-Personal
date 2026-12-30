'use client'
import { useEffect, useState } from 'react'
import { preload } from 'react-dom'
import n0 from './art/out/0-off.webp'
import n1 from './art/out/1-off.webp'
import n2 from './art/out/2-off.webp'
import n3 from './art/out/3-off.webp'
import n4 from './art/out/4-off.webp'
import n5 from './art/out/5-off.webp'
import n6 from './art/out/6-off.webp'
import n7 from './art/out/7-off.webp'
import n8 from './art/out/8-off.webp'
import n9 from './art/out/9-off.webp'
import nc from './art/out/colon-off.webp'
import l0 from './art/out/0-on.webp'
import l1 from './art/out/1-on.webp'
import l2 from './art/out/2-on.webp'
import l3 from './art/out/3-on.webp'
import l4 from './art/out/4-on.webp'
import l5 from './art/out/5-on.webp'
import l6 from './art/out/6-on.webp'
import l7 from './art/out/7-on.webp'
import l8 from './art/out/8-on.webp'
import l9 from './art/out/9-on.webp'
import lc from './art/out/colon-on.webp'
import css from './scene.module.css'

const OFF: Record<string, string> = { 0: n0.src, 1: n1.src, 2: n2.src, 3: n3.src, 4: n4.src, 5: n5.src, 6: n6.src, 7: n7.src, 8: n8.src, 9: n9.src, ':': nc.src }
const ON: Record<string, string> = { 0: l0.src, 1: l1.src, 2: l2.src, 3: l3.src, 4: l4.src, 5: l5.src, 6: l6.src, 7: l7.src, 8: l8.src, 9: l9.src, ':': lc.src }
const BANDS = 11, STEP = 36

/** Call before a countdown starts, so no digit has to load during it. */
export function preloadBulbNumbers(digits = '0123456789:') { for (const d of digits) { preload(OFF[d]!, { as: 'image' }); preload(ON[d]!, { as: 'image' }) } }

/** A rooftop cinema sign. `size` is the height of the digit in pixels; the glow spills a little outside it. */
export function BulbNumber({ value, size, lit = true }: { value: string; size: number; lit?: boolean }) {
  const [was, setWas] = useState(lit), [sweeping, setSweeping] = useState(false)
  if (was !== lit) { setWas(lit); setSweeping(lit) }   // bulbs only sweep on when the switch is thrown, not when the digit changes
  useEffect(() => { if (!sweeping) return; const t = setTimeout(() => setSweeping(false), BANDS * STEP + 260); return () => clearTimeout(t) }, [sweeping])
  const u = size / 1.6   // the art is drawn on a digit 1 wide and 1.6 high, with a margin of 0.4 for the glow
  return (
    <span role="img" aria-label={value} className={css.sign} style={{ height: size }}>
      {[...value].filter((c) => OFF[c]).map((c, i) => {
        const w = c === ':' ? .5 : 1
        return (
          <span key={i} className={css.digit} style={{ width: u * w, height: size }}>
            <span className={css.face} style={{ left: -.4 * u, top: -.4 * u, width: (w + .8) * u, height: 2.4 * u }}>
              <img src={OFF[c]} alt="" draggable={false} />
              {lit && !sweeping && <img key={`on${c}`} src={ON[c]} alt="" draggable={false} className={css.hum} />}
              {lit && sweeping && Array.from({ length: BANDS }, (_, b) => {
                const from = b === BANDS - 1 ? 0 : 100 - (100 / BANDS) * (b + 1), to = b === 0 ? 100 : 100 - (100 / BANDS) * b + .2, tilt = 5
                return <img key={b} src={ON[c]} alt="" draggable={false} className={css.band} style={{ clipPath: `polygon(0 ${from + (b === BANDS - 1 ? 0 : tilt)}%, 100% ${from - (b === BANDS - 1 ? 0 : tilt)}%, 100% ${to - (b === 0 ? 0 : tilt)}%, 0 ${to + (b === 0 ? 0 : tilt)}%)`, animationDelay: `${b * STEP + i * 60}ms` }} />
              })}
            </span>
          </span>
        )
      })}
    </span>
  )
}
