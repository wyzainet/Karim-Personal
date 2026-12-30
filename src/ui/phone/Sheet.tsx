'use client'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { usePhone } from '../live/useShow'
import { Btn } from '../kit'
import s from './phone.module.css'

/** Slides up from the bottom over the game. Closes with its button, a tap above it, or Escape. */
export function Sheet({ title, onClose, children, tall }: { title: ReactNode; onClose: () => void; children: ReactNode; /** nearly the whole screen */ tall?: boolean }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    box.current?.focus()
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', f)
    return () => { window.removeEventListener('keydown', f); before?.focus?.() }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={s.veil} onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div ref={box} className={s.sheet} data-tall={tall || undefined} role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined} tabIndex={-1}>
        <div className={s.sheetHead}><h2>{title}</h2><Btn kind="soft" className={s.close} onClick={onClose}>Close</Btn></div>
        <div className={s.sheetBody}>{children}</div>
      </div>
    </div>
  )
}

export interface FieldProps {
  /** one word that names this box on this screen; the draft is kept under it */
  name: string
  max: number
  label?: ReactNode
  placeholder?: string
  /** called while typing, and once at the start if a draft was found */
  onChange: (text: string) => void
  onEnter?: () => void
  disabled?: boolean
  /** two or three lines instead of one */
  lines?: number
  start?: string
  autoFocus?: boolean
}
/** A text box that counts its letters and keeps what was typed when the phone reloads. */
export function Field({ name, max, label, placeholder, onChange, onEnter, disabled, lines, start = '', autoFocus }: FieldProps) {
  const { view } = usePhone()
  const key = `draft|${view?.phase.id}|${name}`
  const [text, setText] = useState(() => { try { return sessionStorage.getItem(key) ?? start } catch { return start } })
  useEffect(() => { if (text) onChange(text) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const type = (v: string) => { const t = v.replace(/\n/g, ' ').slice(0, max); setText(t); onChange(t); try { sessionStorage.setItem(key, t) } catch { /* private mode: it just won't survive a reload */ } }
  const left = max - text.length
  const shared = { className: s.field, value: text, maxLength: max, placeholder, disabled, autoFocus, autoComplete: 'off', enterKeyHint: 'send' as const, 'aria-label': label ? undefined : placeholder ?? name, onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); onEnter?.() } } }
  return (
    <label className={s.fieldBox}>
      {label && <span className={s.label}>{label}</span>}
      {lines && lines > 1 ? <textarea {...shared} rows={lines} onChange={e => type(e.target.value)} /> : <input {...shared} onChange={e => type(e.target.value)} />}
      <span className={s.count} data-low={left <= 5 || undefined}>{left} left</span>
    </label>
  )
}
