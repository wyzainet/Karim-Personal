'use client'
import { useCallback, useEffect, useRef } from 'react'
import { decode, encode, penMs, type Stroke } from '@/engine/games/doodle/strokes'
import { useClient, useOpen, usePhone } from '../../live/useShow'
import { sturdy } from '../../live/sturdy'

/** What somebody is drawing, kept outside React: a pause, the host going back a screen or a slip of the finger never costs a line. */
export interface Draft {
  id: string
  s: Stroke[]
  /** what was there before "start again", so Undo brings it back */
  before: Stroke[] | null
  c: number; b: number
  /** stopwatch time of the first line */
  t0: number
  /** goes up with every change; `saved` is the last version the show has */
  v: number; saved: number; phase: string | null
  busy: boolean; last: number; asked: boolean
}
const drafts = new Map<string, Draft>()
export function draftOf(id: string): Draft {
  let d = drafts.get(id)
  if (!d) { d = { id, s: [], before: null, c: 0, b: 0, t0: performance.now(), v: 0, saved: 0, phase: null, busy: false, last: 0, asked: false }; drafts.set(id, d); if (drafts.size > 8) drafts.delete(drafts.keys().next().value!) }
  return d
}
export const touched = (d: Draft) => { d.v++ }

/** At most one save every EVERY ms while drawing. */
const EVERY = 4000
/** Keeps the drawing safe while it grows. Returns `save()`, which sends the newest version now and says whether the show has it. */
export function useSaver(id: string | undefined): () => Promise<boolean> {
  const c = useClient(), { view, sent } = usePhone(), open = useOpen(), phase = view!.phase.id
  const known = useRef(false)
  known.current = sent.d !== undefined || sent.draw !== undefined
  const dirty = useCallback((d: Draft) => d.v !== d.saved || (d.phase !== phase && d.s.length > 0 && !known.current), [phase])
  const save = useCallback(async () => {
    if (!id) return true
    const d = draftOf(id)
    if (!dirty(d)) return true
    const v = d.v
    d.busy = true; d.last = performance.now()
    const r = await c.send('draw', { body: encode(d.s), n: d.s.length, ms: penMs(d.s) }).catch(() => ({ result: 'lost' as const }))
    d.busy = false
    if (r.result === 'ok') { d.saved = Math.max(d.saved, v); d.phase = phase }
    return r.result === 'ok'
  }, [c, dirty, id, phase])
  useEffect(() => {
    if (!id) return
    const d = draftOf(id)
    const t = setInterval(() => { if (!d.busy && dirty(d) && performance.now() - d.last >= EVERY) void save() }, 400)
    // the phone goes into a pocket or a call comes in: hand the drawing over on the way out
    const hide = () => {
      if (document.visibilityState !== 'hidden' || !dirty(d)) return
      const value = { body: encode(d.s), n: d.s.length, ms: penMs(d.s) }
      navigator.sendBeacon?.('/api/r', new Blob([JSON.stringify({ op: 'send', pass: c.pass, phaseId: phase, key: 'draw', value, at: Math.round(c.now()) })], { type: 'application/json' }))
    }
    document.addEventListener('visibilitychange', hide); window.addEventListener('pagehide', hide)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', hide); window.removeEventListener('pagehide', hide); if (dirty(d)) void save() }
  }, [id, save, dirty, c, phase])
  // time is up: the last lines go at once, and once more if the first try got lost
  const was = useRef(open)
  useEffect(() => {
    const over = was.current && !open
    was.current = open
    if (!over) return
    void save()
    const t = setTimeout(() => void save(), 1100)
    return () => clearTimeout(t)
  }, [open, save])
  return save
}

/** After a reload the phone fetches its own drawing back. Calls `done` if there was one. */
export async function recover(d: Draft, done: () => void) {
  if (d.asked || d.s.length) return
  d.asked = true
  for (let i = 0; i < 3; i++) {
    try {
      const r = await sturdy(`/api/media/${d.id}`, { cache: 'no-store', signal: AbortSignal.timeout(5000) })
      if (r.status === 404) return
      const old = decode(await r.text())
      if (!old.length) return
      // lines drawn while it was loading stay on top
      d.s = [...old, ...d.s]
      d.t0 = Math.min(d.t0, performance.now() - (old.at(-1)!.t + 1500))
      if (d.s.length > old.length) touched(d)
      done(); return
    } catch { await new Promise(x => setTimeout(x, 700)) }
  }
}
