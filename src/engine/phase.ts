import { VOICE_MS } from '@/content/voice-times'
import type { Phase, PhaseSpec, RoomState } from './types'

/** Every change is announced slightly ahead, so the TV and all phones turn over together. */
export const LEAD = 500
const GAP = 250

export const voiceMs = (ids: string[] = []) => ids.reduce((a, id) => a + (VOICE_MS[id] ? VOICE_MS[id]! + GAP : 0), 0)
/** How long a line stays up before answers open when there is no recording. */
export const readFor = (text: string) => Math.min(6000, 1400 + 170 * text.trim().split(/\s+/).length)

export function makePhase(state: Pick<RoomState, 'phase' | 'tvDelay'> | null, spec: PhaseSpec, now: number, allIn = false): Phase {
  const n = (state?.phase.n ?? 0) + 1
  const startsAt = now + (allIn ? LEAD + 700 : LEAD) + (state?.tvDelay ?? 0)
  const voice = voiceMs(spec.say)
  // a question is read out first; a screen that waits for people instead of a clock takes their taps at once
  const opensAt = spec.accept ? startsAt + Math.max(spec.readMs ?? 0, spec.secs === null ? 0 : voice) : startsAt
  const endsAt = spec.secs === null ? null : spec.accept ? opensAt + spec.secs * 1000 : startsAt + Math.max(spec.secs * 1000, voice + 400)
  return {
    id: `${n}-${spec.kind}`, n, kind: spec.kind, startsAt, opensAt, endsAt,
    closesAt: endsAt === null ? null : endsAt + (spec.accept ? spec.graceMs ?? (spec.slow ? 2500 : 1200) : 0),
    accepting: !!spec.accept, punch: spec.punch ?? 0, say: spec.say ?? [],
    pausedAt: null, pauseWhy: null, resumeAt: null, allIn, practice: false, slow: !!spec.slow,
  }
}

export function pause(p: Phase, now: number, why: Phase['pauseWhy']): Phase {
  if (p.pausedAt !== null) return p
  // paused again during the 3-2-1: keep the original stopping point
  const at = p.resumeAt !== null && now < p.resumeAt ? p.resumeAt : now
  return { ...p, pausedAt: at, pauseWhy: why, resumeAt: null }
}

export function resume(p: Phase, now: number, countIn = 3000): Phase {
  if (p.pausedAt === null) return p
  const d = now + countIn - p.pausedAt
  const mv = (t: number | null) => (t === null ? null : t + d)
  return { ...p, startsAt: p.startsAt + d, opensAt: p.opensAt + d, endsAt: mv(p.endsAt), closesAt: mv(p.closesAt), pausedAt: null, pauseWhy: null, resumeAt: now + countIn }
}

/** ms since the screen began, frozen while paused and during the 3-2-1. */
export const sceneMs = (p: Phase, now: number) =>
  (p.pausedAt !== null ? p.pausedAt : p.resumeAt !== null && now < p.resumeAt ? p.resumeAt : now) - p.startsAt

/** When each of the three tutorial steps starts, and when the last one ends (ms from the screen's start). */
export function tutorialBeats(game: string): [number, number, number, number] {
  const step = (k: number) => Math.max(VOICE_MS[`how-${game}-${k}`] ? VOICE_MS[`how-${game}-${k}`]! + GAP : 6500, 4500)
  const a = step(1), b = step(2), c = step(3)
  return [0, a, a + b, a + b + c]
}
