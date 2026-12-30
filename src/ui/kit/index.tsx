'use client'
import { useEffect, useMemo, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from 'react'
import type { PublicPlayer } from '@/engine/types'
import { sceneTime, useClient, usePhone, useSecondsLeft, useSnap } from '../live/useShow'
import { PhoneFace } from '../phone/PhoneFace'
import { Face as TvFace, type FaceProps } from './Face'
import s from './kit.module.css'

/** A guest's face. Phones get the same picture with much lighter wool, because many are on slow connections. */
export function Face(p: FaceProps) {
  return useClient()?.kind === 'phone' ? <PhoneFace {...p} /> : <TvFace {...p} />
}

/** Paint for A, B, C, D and on. Each has its own letter too, so colour is never the only clue. */
export const CHOICE = [
  { letter: 'A', color: '#b8322a' }, { letter: 'B', color: '#23508c' }, { letter: 'C', color: '#23694a' }, { letter: 'D', color: '#965a10' },
  { letter: 'E', color: '#6d3f7f' }, { letter: 'F', color: '#1d6a73' }, { letter: 'G', color: '#565d78' },
]

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { kind?: 'main' | 'answer' | 'soft' | 'danger'; on?: boolean }
export function Btn({ kind, on, className, ...p }: BtnProps) {
  return <button type="button" {...p} data-on={on || undefined} className={`${s.btn} ${kind ? s[kind] : ''} ${className ?? ''}`} />
}

/** A wooden board with snow on top. Font size is set by the parent, so it works on both the TV and a phone. */
export function Sign({ top, children, style, className, line }: { top?: ReactNode; children: ReactNode; style?: CSSProperties; className?: string; /** never break onto a second line */ line?: boolean }) {
  return <div className={`${s.sign} ${className ?? ''}`} style={line ? { whiteSpace: 'nowrap', maxWidth: 'none', ...style } : style}>{top && <div className={s.signTop}>{top}</div>}{children}</div>
}

/** A strand of wool pulled away by the browser alone, and the seconds. Follows pauses and reloads exactly. */
export function TimerBar() {
  const c = useClient()
  const { view } = useSnap()
  const p = view!.phase
  const left = useSecondsLeft()
  const from = useRef({ key: '', t: 0 })
  if (p.endsAt === null) return null
  const total = p.endsAt - p.opensAt
  const t = sceneTime(p, c.now()) - (p.opensAt - p.startsAt)
  // while the question is being read out the whole time is still there
  const secs = Math.min(left ?? 0, Math.round(total / 1000))
  const held = p.pausedAt !== null || (p.resumeAt !== null && c.now() < p.resumeAt)
  // set once per strand: a delay that changes on every tick would make a running animation go twice as fast
  const key = `${p.id}|${p.startsAt}|${p.endsAt}|${held}`
  if (from.current.key !== key) from.current = { key, t }
  return (
    <div className={s.timer} data-last={secs <= 5 && t > 0} role="timer" aria-label={`${secs} seconds left`}>
      <span className={s.strand}><i key={key} style={{ animationDuration: `${total}ms`, animationDelay: `${-from.current.t}ms`, animationPlayState: held ? 'paused' : 'running' }} /></span>
      <b className={s.secs}><span key={secs}>{secs}</span></b>
    </div>
  )
}

const letterOf = (n: string) => (n.normalize('NFD')[0] ?? '#').toUpperCase()

/** Pick one person: a grid from A to Z that never reorders, then confirm. */
export function PersonPicker({ people, onPick, verb, disabled, not }: { people: PublicPlayer[]; onPick: (id: string) => void; verb: (name: string) => string; disabled?: boolean; not?: string[] }) {
  const { view } = usePhone()
  const me = view!.me.id
  const [sel, setSel] = useState<string | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const sorted = useMemo(() => people.slice().sort((a, b) => a.name.localeCompare(b.name)), [people])
  const jumps = useMemo(() => {
    if (sorted.length <= 15) return []
    const groups = Math.min(6, Math.ceil(sorted.length / 10)), out: { from: string; to: string; id: string }[] = []
    let i = 0
    for (let g = 0; g < groups && i < sorted.length; g++) {
      let j = Math.max(i + 1, Math.round(((g + 1) * sorted.length) / groups))
      while (j < sorted.length && letterOf(sorted[j]!.name) === letterOf(sorted[j - 1]!.name)) j++
      out.push({ from: letterOf(sorted[i]!.name), to: letterOf(sorted[j - 1]!.name), id: sorted[i]!.id })
      i = j
    }
    return out
  }, [sorted])
  const name = people.find(p => p.id === sel)?.name
  return (
    <div className={s.pick}>
      {jumps.length > 1 && (
        <div className={s.jumps}>
          {jumps.map(j => (
            <button key={j.id} type="button" onClick={() => { const el = box.current?.querySelector<HTMLElement>(`[data-id="${j.id}"]`); if (el && box.current) box.current.scrollTo({ top: el.offsetTop - box.current.offsetTop, behavior: 'smooth' }) }}>
              {j.from === j.to ? j.from : `${j.from} to ${j.to}`}
            </button>
          ))}
        </div>
      )}
      <div className={s.list} ref={box}>
        {sorted.map(p => (
          <button key={p.id} data-id={p.id} type="button" className={s.tile} aria-pressed={sel === p.id} disabled={disabled || not?.includes(p.id)} onClick={() => setSel(p.id)}>
            <Face p={p} size={54} teams={view!.teams} /><span>{p.id === me ? 'You' : p.name}</span>
          </button>
        ))}
      </div>
      {sel && !disabled && <div className={s.confirm}><Btn kind="main" onClick={() => onPick(sel)}>{verb(sel === me ? 'yourself' : name ?? '')}</Btn></div>}
    </div>
  )
}

/** Counts up to a number once, without re-rendering anything else. */
export function CountUp({ to, from = 0, ms = 900, delay = 0 }: { to: number; from?: number; ms?: number; delay?: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = to.toLocaleString('en'); return }
    let raf = 0
    const t0 = performance.now() + delay
    const f = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - t0) / ms))
      el.textContent = Math.round(from + (to - from) * (1 - (1 - k) ** 3)).toLocaleString('en')
      if (k < 1) raf = requestAnimationFrame(f)
    }
    raf = requestAnimationFrame(f)
    return () => cancelAnimationFrame(raf)
  }, [to, from, ms, delay])
  return <span ref={ref} style={{ fontVariantNumeric: 'tabular-nums' }}>{from.toLocaleString('en')}</span>
}
