'use client'
/**
 * The look of the show: snow, wood and wool. Every screen on the TV is built from these parts; nobody draws their own.
 * All sizes are px on the 1920 x 1080 stage. Give x and y to place a part; leave them out and it sits where the layout puts it.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, type CSSProperties, type ReactNode } from 'react'
import type { GameId, PublicPlayer, Team } from '@/engine/types'
import type { Mood } from '../critter/looks'
import { Face } from '../kit/Face'
import { ART, ratio, url, useArt, type Art } from './art'
import { bar, knit, knitKey, mound, mug, patch, scarf, SCARF_W, sized, split, flake, type KnitSpec } from './draw'
import { calm } from './flakes'
import { Copy } from './places'
import { AMBER, CEDAR, CREAM, mix, on, RED } from './wool'
import s from './snow.module.css'

export { ART, ready, url, useArt, type Art } from './art'
export { split } from './draw'
export { calm } from './flakes'
export { Backdrop, BackdropHost, Fire, Puff, Snowfall, usePuffs, type Place } from './places'
export * from './wool'

interface Spot { x?: number; y?: number; className?: string; style?: CSSProperties }
const at = (x?: number, y?: number): CSSProperties => (x === undefined && y === undefined ? {} : { position: 'absolute', left: x ?? 0, top: y ?? 0 })
const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ')

// ---------- letters that always fit ----------
/** The largest letters between min and max that fit in w x h: measured, never cut off, measured again when the words or the fonts change. lines={1} keeps it on one line. */
export function Fit({ max: most, min = 34, w, h, lines, children, className, style }: { max: number; min?: number; w: number; h: number; lines?: number; children: ReactNode; className?: string; style?: CSSProperties }) {
  // whole pixels only: the search below would never end on a size like 32.9
  const max = Math.max(12, Math.floor(most)), ref = useRef<HTMLDivElement>(null), last = useRef('')
  const fonts = useArt()
  useLayoutEffect(() => {
    const e = ref.current!, sig = [e.textContent, max, w, h, lines, fonts].join('|')
    if (sig === last.current) return
    last.current = sig
    const ok = (px: number) => { e.style.fontSize = `${px}px`; return e.scrollWidth <= w + 1 && e.offsetHeight <= h + 1 && (!lines || lines === 1 || e.offsetHeight <= px * 1.14 * lines + 4) }
    if (ok(max)) return
    let lo = 12, hi = max
    while (hi - lo > 1) { const m = Math.floor((lo + hi) / 2); if (ok(m)) lo = m; else hi = m }
    ok(lo)
    if (lo < min && process.env.NODE_ENV !== 'production') console.warn(`[snow] "${e.textContent}" only fits at ${lo}px (wanted at least ${min})`)
  })
  return <div className={cx(s.fit, className)} style={{ width: w, height: h, ...style }}><div ref={ref} style={{ fontSize: max, ...(lines === 1 ? { whiteSpace: 'nowrap', width: 'max-content' } : { width: '100%' }) }}>{children}</div></div>
}

// ---------- wood ----------
/** picture height, snow on top, lower edge, side: the parts of each board that keep their shape */
const EDGE = { plank: [300, 86, 60, 150], panel: [1040, 120, 90, 150], tag: [210, 62, 42, 90], slab: [300, 92, 60, 140], arrow: [320, 90, 60, 330] } as const
export type BoardKind = keyof typeof EDGE
/**
 * A wooden board with snow on it and the words carved in. plank: one or two lines. panel: a big one for questions. tag: a small name plate.
 * arrow: a signpost pointing right. slab: a block of ice (tone "ink"). Words shrink to fit; `size` is the largest they may be.
 */
export function Board({ kind = 'plank', w, h, size, lines, tone = kind === 'slab' ? 'ink' : 'cream', font, pad, dim, fit = true, children, x, y, className, style }: Spot & {
  kind?: BoardKind; w: number; h: number; size?: number; lines?: number; tone?: 'cream' | 'amber' | 'ink'
  /** 'display' for names and titles (Kavoon), 'num' for numbers and capitals */ font?: 'display' | 'num'
  /** room left and right of the words */ pad?: number; /** half in the dark, for something that isn't its turn */ dim?: boolean
  /** false: put your own layout inside, nothing is measured */ fit?: boolean; children?: ReactNode
}) {
  useArt(kind)
  const [H, t, b, side] = EDGE[kind], q = ART[kind][1] / H, k = kind === 'panel' ? Math.min(0.62, h / 560) : h / H
  const T = t * k, B = b * k, L = Math.min(side * k, w * 0.42), p = pad ?? (kind === 'arrow' ? 26 : kind === 'tag' ? 20 : kind === 'panel' ? 46 : 40)
  const top = T * 0.92, low = B * (kind === 'panel' ? 0.45 : 0.6), W = w - p * 2 - (kind === 'arrow' ? h * 0.35 : 0), I = h - top - low
  const box: CSSProperties = { width: w, height: h, borderWidth: 0, borderImageSource: `url(${url(kind)})`, borderImageSlice: `${t * q} ${side * q} ${b * q} ${side * q} fill`, borderImageWidth: `${T}px ${L}px ${B}px ${L}px`, padding: `${top}px ${p}px ${low}px`, ...(kind === 'arrow' ? { paddingRight: p + h * 0.35 } : {}), ...(font ? { fontFamily: `var(--${font})`, fontWeight: 400 } : {}) }
  return (
    <div className={cx(s.board, s.cut, className)} data-tone={tone} data-dim={dim || undefined} style={{ ...box, ...at(x, y), ...style }}>
      {fit ? <Fit max={Math.round(size ?? (kind === 'panel' ? 84 : I * 0.8))} w={W} h={I} lines={lines ?? (kind === 'tag' ? 1 : undefined)}>{children}</Fit> : children}
    </div>
  )
}
/** A rope from y1 down to y2 at x: signs hang from it. Put it before the sign and give both the same entrance. */
export const Rope = ({ x, y1 = -40, y2, className, style }: { x: number; y1?: number; y2: number; className?: string; style?: CSSProperties }) => <i className={cx(s.rope, className)} style={{ left: x - 4.5, top: y1, height: y2 - y1, ...style }} />

// ---------- wool ----------
function Cloth({ k, of, w, h, x, y, className, style, label, needs = [] }: Spot & { k: string; of: () => HTMLCanvasElement; w: number; h?: number; label?: string; needs?: Art[] }) {
  const can = useArt('stitch0', 'stitch1', 'stitch2', ...needs)
  if (!can) return <span style={{ width: w, height: h, display: 'block', ...at(x, y), ...style }} />
  return <span role={label ? 'img' : undefined} aria-label={label} className={cx(s.cloth, className)} style={{ width: w, flex: 'none', ...at(x, y), ...style }}><Copy key={k} k={k} of={of} className={s.shade} style={{ display: 'block', width: '100%', height: h ?? 'auto' }} /></span>
}
export interface KnitProps extends Spot {
  text?: string; lines?: string[]
  /** full width with fringe; the height follows from the words unless you give h */ w: number; h?: number
  /** wool of the cloth, the letters and the borders */ bg?: string; fg?: string; trim?: string
  /** length of the threads at both ends, 0 for none */ fringe?: number
  /** letter height in stitches: 14 is normal, 10 is coarse, 18 is fine */ cap?: number
}
const spec = ({ text = '', lines, w, h, bg = RED, fg, trim, fringe = 0, cap }: KnitProps, more: Partial<KnitSpec> = {}): KnitSpec => ({ lines: lines ?? [text], w, h, bg, fg, trim, fringe, cap, ...more })
/** A knitted banner with the words worked into the wool. For titles and names of up to about 20 letters a line; sentences belong on a Board. */
export function Knit(p: KnitProps) { const o = spec(p); return <Cloth k={knitKey(o)} of={() => knit(o)} w={p.w} x={p.x} y={p.y} className={p.className} style={p.style} label={o.lines.join(' ')} /> }
/** The team's scarf with its name. About 0.17 as high as wide. */
export function TeamScarf({ team, w, h = Math.round(w * 0.17), ...o }: Spot & { team: Pick<Team, 'name' | 'color'>; w: number; h?: number }) {
  const c = team.color, k: KnitSpec = { lines: [team.name], w, h, bg: c, fg: on(c), trim: mix(c, on(c), 0.55), fringe: Math.round(Math.min(44, w * 0.05)), ends: true }
  return <Cloth k={knitKey(k)} of={() => knit(k)} w={w} label={team.name} {...o} />
}
/** Knits something in advance, so it is there at once when its screen comes. */
export function prepare(...list: { team?: Pick<Team, 'name' | 'color'>; knit?: KnitProps; patch?: GameId; w?: number; h?: number }[]) {
  for (const p of list) { if (p.knit) knit(spec(p.knit)); if (p.patch && p.w) patch(p.patch, p.w); if (p.team && p.w) { const c = p.team.color, w = p.w, h = p.h ?? Math.round(w * 0.17); knit({ lines: [p.team.name], w, h, bg: c, fg: on(c), trim: mix(c, on(c), 0.55), fringe: Math.round(Math.min(44, w * 0.05)), ends: true }) } }
}
/** A plain striped scarf without words, w long: a bar that shows how much. */
export const Bar = ({ color, w, h = 84, ...o }: Spot & { color: string; w: number; h?: number }) => <Cloth k={`bar|${color}|${w}|${h}`} of={() => bar(color, w, h)} w={w} h={h} {...o} />
/** The little knitted "+100", with its reason on a wooden tag underneath. */
export function Plus({ n, reason, w = 250, x, y, className, style }: Spot & { n: number; reason?: string; w?: number }) {
  const o: KnitSpec = { lines: [`+${n}`], w, bg: CEDAR, fg: CREAM, trim: AMBER, fringe: Math.round(w * 0.08), cap: 15 }
  return <div className={className} style={{ width: w, display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 'none', ...at(x, y), ...style }}><Cloth k={knitKey(o)} of={() => knit(o)} w={w} label={`plus ${n}`} />{reason && <Board kind="tag" w={Math.max(w, 260)} h={92} style={{ margin: '-6px -40px 0' }}>{reason}</Board>}</div>
}
/** The round knitted emblem of a game. */
export const Patch = ({ game, size, ...o }: Spot & { game: GameId; size: number }) => <Cloth k={`patch|${game}|${size}`} of={() => patch(game, size)} w={size} h={size} {...o} />

// ---------- pictures ----------
/** Any picture from public/snow, w wide. White wool (ring, hat, torso, arm, mitten, neck, stocking, balaclava, pom, mug_n) takes any colour with `tint`. */
export function Sprite({ n, w, tint, flip, x, y, className, style, children }: Spot & { n: Art; w: number; tint?: string; flip?: boolean; children?: ReactNode }) {
  const here = useArt(n)
  return (
    <span className={cx(s.sprite, flip && s.flip, className)} style={{ width: w, height: w * ratio(n), ...at(x, y), ...style }}>
      {here && (tint ? <Copy key={`${n}${tint}${w}`} k={`${n}${tint}${w}`} of={() => sized(n, tint, w)} /> : <img src={url(n)} alt="" draggable={false} />)}
      {children}
    </span>
  )
}
export type Pose = 'rest' | 'wave' | 'cheer' | 'out' | 'shy' | 'hug' | [number, number]
const ARMS: Record<Exclude<Pose, [number, number]>, [number, number]> = { rest: [18, 18], wave: [18, 146], cheer: [148, 148], out: [88, 88], shy: [48, 48], hug: [70, 70] }
type Who = Pick<PublicPlayer, 'look' | 'photo' | 'name'> & { team?: number | null }
/**
 * A little knitted person: jumper in the team's colour, two arms with mittens, the guest's face on top. w = width, height is 1.62 x w.
 * pose: rest, wave (one arm waves), cheer (both arms wave), out, shy, hug, or [left, right] in degrees from hanging down (180 = straight up).
 */
export function Sweater({ p, w, pose = 'rest', teams, color, hat, crowned, mood, still, x, y, className, style }: Spot & { p: Who; w: number; pose?: Pose; teams?: Team[]; color?: string; hat?: string; crowned?: boolean; mood?: Mood; /** no waving, just the pose */ still?: boolean }) {
  const col = color ?? (teams && p.team != null ? teams[p.team]?.color : undefined) ?? RED, [l, r] = typeof pose === 'string' ? ARMS[pose] : pose, aw = w * 0.3, ah = aw * ratio('arm'), t = w * 0.82
  const arm = (left: boolean) => {
    const a = left ? l : -r, waves = !still && (pose === 'cheer' || (pose === 'wave' && !left))
    return (
      <span className={s.arm} data-move={waves ? 'wave' : undefined} style={{ left: left ? w * 0.1 : w * 0.6, top: w * 0.94, width: aw, height: ah, transform: `rotate(${a}deg)`, ['--from' as string]: `${a - 13}deg`, ['--to' as string]: `${a + 13}deg` }}>
        <Sprite n="arm" w={aw} tint={col} flip={!left} /><Sprite n="mitten" w={aw * 1.12} tint={CREAM} flip={left} x={-aw * 0.06} y={ah * 0.74} style={{ transform: 'rotate(180deg)' }} />
      </span>
    )
  }
  return (
    <span className={cx(s.doll, className)} style={{ width: w, height: w * 1.62, ...at(x, y), ...style }}>
      <svg viewBox="0 0 100 50" style={{ position: 'absolute', left: w * 0.28, top: w * 1.44, width: w * 0.44, height: w * 0.22, overflow: 'visible' }} aria-hidden>{['', 'translate(100 0) scale(-1 1)'].map(m => <g key={m} transform={m || undefined}><path d="M14 -6H42V26H14Z" fill="#22305f" /><path d="M12 22H44V50H2Q0 38 12 36Z" fill="#6d3d1e" /><path d="M1 45H44V51H3Q1 50 1 45Z" fill="#2c170b" /><rect x="10" y="17" width="36" height="10" rx="5" fill="#fbe8c6" /></g>)}</svg>
      {arm(true)}{arm(false)}
      <Sprite n="torso" w={t} tint={col} x={(w - t) / 2} y={w * 0.72} />
      <span style={{ position: 'absolute', left: w * 0.06, top: w * 0.02, lineHeight: 0 }}><Face p={p} size={w * 0.88} ring={col} hat={hat} crowned={crowned} mood={mood} big={w > 140} /></span>
    </span>
  )
}
/** A mug of hot chocolate in the team's colour, full of marshmallows, with their number on it. */
export function Mug({ team, n, size, x, y, className, style }: Spot & { team: Pick<Team, 'color' | 'name'>; n?: ReactNode; size: number }) {
  const here = useArt('mug_n')
  return <div className={className} style={{ position: 'relative', width: size, height: size, flex: 'none', ...at(x, y), ...style }}>{here && <Copy k={`mug|${team.color}|${size}`} of={() => mug(team.color, size)} className={s.shade} style={{ display: 'block', width: '100%', height: '100%' }} />}{n !== undefined && <div className={s.num} style={{ position: 'absolute', left: '5.6%', top: '35%', width: '72%', textAlign: 'center', fontSize: size * 0.34, lineHeight: 1.3, color: on(team.color) }}>{n}</div>}</div>
}
/** A drift of snow, to stand things in. A different seed gives another shape. */
export function Mound({ w, h, seed = 0, x, y, className, style }: Spot & { w: number; h: number; seed?: number }) {
  const here = useArt('bank')
  return <span className={className} style={{ display: 'block', width: w, height: h, flex: 'none', ...at(x, y), ...style }}>{here && <Copy k={`mound|${w}|${h}|${seed}`} of={() => mound(w, h, seed)} style={{ display: 'block', width: w, height: h }} />}</span>
}

/**
 * A snow globe on its wooden base, w wide and 1.17 x w high. Children are drawn in the round window, over a snowy night:
 * an svg with viewBox "0 0 400 400" and a transparent background fits exactly. `on`: this one is lit, shaken once, and snowing.
 */
export function Globe({ w, on: lit = true, children, x, y, className, style }: Spot & { w: number; on?: boolean; children?: ReactNode }) {
  const snow = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null), id = useMemo(() => 'g' + Math.random().toString(36).slice(2, 8), [])
  useEffect(() => {
    const c = snow.current
    if (!lit || !c) return
    if (calm()) return
    box.current?.animate([0, -7, 6, -4, 3, -1, 0].map(r => ({ transform: `rotate(${r}deg)` })), { duration: 760 })
    const g = c.getContext('2d')!, R = 250, F = Array.from({ length: 60 }, () => { const a = Math.random() * 6.3, r = Math.sqrt(Math.random()) * R; return { a, x: Math.cos(a) * r, y: Math.sin(a) * r, v: 20 + Math.random() * 34, s: 1.6 + Math.random() * 3.2 } }), im = flake(5, false)
    let wild = 1, raf = 0, last = performance.now(); const t0 = last
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000), t = (now - t0) / 1000; last = now; wild *= Math.exp(-dt * 0.9)
      g.clearRect(0, 0, 524, 524); g.globalAlpha = 0.9
      for (const p of F) {
        p.y += (p.v * (1 - wild) + Math.sin(t * 5 + p.a * 9) * 420 * wild) * dt; p.x += (Math.sin(t * 1.2 + p.a) * 14 + Math.cos(t * 6 + p.a * 7) * 460 * wild) * dt
        const q = Math.hypot(p.x, p.y)
        if (q > R) { if (wild > 0.1) { p.x *= (R - 2) / q; p.y *= (R - 2) / q } else { p.x = (Math.random() - 0.5) * R * 1.1; p.y = -Math.sqrt((R - 4) ** 2 - p.x * p.x) } }
        g.drawImage(im, 262 + p.x - p.s, 262 + p.y - p.s, p.s * 2, p.s * 2)
      }
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [lit])
  return (
    <div ref={box} className={cx(s.globe, className)} style={{ width: w, height: w * 1.17, transformOrigin: '50% 90%', ...at(x, y), ...style }}>
      <Sprite n="globebase" w={w * 0.848} x={w * 0.076} y={w * 0.882} />
      <div className={s.ball} style={{ width: w, height: w }}>
        <svg viewBox="0 0 524 524" aria-hidden><path d="M0 330 L80 230 L140 290 L230 180 L320 300 L400 220 L524 340 V524 H0Z" fill="#8796c4" /><path d="M230 180 L262 222 L240 232 L222 214 L196 226Z M80 230 L104 254 L84 262 L62 254Z M400 220 L428 246 L402 256 L376 246Z" fill="#eaf1ff" /><ellipse cx="262" cy="500" rx="330" ry="110" fill="#dfe9fb" /><ellipse cx="262" cy="520" rx="330" ry="108" fill="#f6f9ff" /></svg>
        <div className={s.inside}>{children}</div>
        <canvas ref={snow} width={524} height={524} style={{ position: 'absolute', inset: 0, width: w, height: w }} aria-hidden />
        <div style={{ position: 'absolute', inset: 0, background: '#0a1132', opacity: lit ? 0 : 0.5, transition: 'opacity 500ms linear' }} />
      </div>
      <svg className={s.glass} style={{ width: w, height: w }} viewBox="0 0 524 524" aria-hidden><defs><radialGradient id={id}><stop offset=".78" stopColor="#fff" stopOpacity="0" /><stop offset=".93" stopColor="#cfe2ff" stopOpacity=".26" /><stop offset="1" stopColor="#fff" stopOpacity=".62" /></radialGradient></defs><circle cx="262" cy="262" r="262" fill={`url(#${id})`} /><path d="M84 180 Q112 88 208 52 Q150 104 124 196 Q112 232 92 226 Q78 214 84 180Z" fill="#fff" opacity=".4" /><ellipse cx="392" cy="424" rx="56" ry="17" transform="rotate(-42 392 424)" fill="#fff" opacity=".22" /><circle cx="262" cy="262" r="260" fill="none" stroke="#eaf3ff" strokeOpacity=".5" strokeWidth="3" /></svg>
    </div>
  )
}

/** The enormous scarf pulled across the village between two screens. It covers everything `cover` ms after it appears, then leaves. The TV frame does this by itself. */
export function Scarf({ k = 0, cover = 600, onDone }: { k?: number; cover?: number; onDone?: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const can = useArt('stitch0', 'stitch1', 'stitch2')
  useLayoutEffect(() => {
    if (!can || calm()) { onDone?.(); return }
    const total = cover + 300 + 740
    const a = ref.current!.animate([
      { transform: 'translateX(2300px) rotate(1.4deg)', easing: 'cubic-bezier(.25,.6,.25,1)' }, { transform: 'translateX(-20px) rotate(-.2deg)', offset: cover / total, easing: 'ease-in-out' },
      { transform: 'translateX(10px) rotate(0)', offset: (cover + 300) / total, easing: 'cubic-bezier(.6,0,.85,.4)' }, { transform: 'translateX(-2330px) rotate(-1.4deg)' },
    ], { duration: total, fill: 'both' })
    a.onfinish = () => onDone?.()
    return () => a.cancel()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return can && !calm() ? <div ref={ref} className={s.scarf}><Copy k={`scarf|${k % 3}`} of={() => scarf(k)} style={{ display: 'block', width: SCARF_W, height: 1110 }} /></div> : null
}
/** Knits the three big scarves ahead of time, one per call, so the first change of screen doesn't stutter. */
export const prepareScarf = (k: number) => { scarf(k) }
