'use client'
import { useEffect, useMemo, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from 'react'
import type { PublicPlayer } from '@/engine/types'
import { sceneTime, useClient, usePhone, useSecondsLeft, useSnap } from '../live/useShow'
import { Face } from './Face'
import s from './kit.module.css'

export { Face } from './Face'

/** Colours for A, B, C, D. Each has its own letter too, so colour is never the only clue. */
export const CHOICE = [
  { letter: 'A', color: '#FFC93C' }, { letter: 'B', color: '#6FC3FF' }, { letter: 'C', color: '#FF86B3' }, { letter: 'D', color: '#2EE6A8' },
  { letter: 'E', color: '#FF8A45' }, { letter: 'F', color: '#B79CFF' }, { letter: 'G', color: '#E3F1FA' },
]

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { kind?: 'main' | 'answer' | 'soft' | 'danger'; on?: boolean }
export function Btn({ kind, on, className, ...p }: BtnProps) {
  return <button type="button" {...p} data-on={on || undefined} className={`${s.btn} ${kind ? s[kind] : ''} ${className ?? ''}`} />
}

/** A Beirut street sign. Font size is set by the parent, so it works on both the TV and a phone. */
export function Sign({ top, children, style, className, line }: { top?: ReactNode; children: ReactNode; style?: CSSProperties; className?: string; /** never break onto a second line */ line?: boolean }) {
  return <div className={`${s.sign} ${className ?? ''}`} style={line ? { whiteSpace: 'nowrap', maxWidth: 'none', ...style } : style}>{top && <div className={s.signTop}>{top}</div>}{children}</div>
}

/** One shrinking bar, animated by the browser alone. Follows pauses and reloads exactly. */
export function TimerBar() {
  const c = useClient()
  const { view } = useSnap()
  const p = view!.phase
  const left = useSecondsLeft()
  if (p.endsAt === null) return null
  const total = p.endsAt - p.opensAt
  const t = sceneTime(p, c.now()) - (p.opensAt - p.startsAt)
  const held = p.pausedAt !== null || (p.resumeAt !== null && c.now() < p.resumeAt)
  return (
    <div className={s.timer} data-last={left !== null && left <= 5 && t > 0} role="timer" aria-label={`${left} seconds left`}>
      <i key={`${p.id}|${p.startsAt}|${p.endsAt}|${held}`} style={{ animationDuration: `${total}ms`, animationDelay: `${-t}ms`, animationPlayState: held ? 'paused' : 'running' }} />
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
              {j.from === j.to ? j.from : `${j.from}–${j.to}`}
            </button>
          ))}
        </div>
      )}
      <div className={s.list} ref={box}>
        {sorted.map(p => (
          <button key={p.id} data-id={p.id} type="button" className={s.tile} aria-pressed={sel === p.id} disabled={disabled || not?.includes(p.id)} onClick={() => setSel(p.id)}>
            <Face p={p} size={46} teams={view!.teams} /><span>{p.id === me ? 'You' : p.name}</span>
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
