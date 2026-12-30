'use client'
/**
 * The countdown with a pretend clock. /dev/midnight?left=75 (seconds until midnight; below zero: after it), &freeze=1 stops the clock for photos,
 * &phone=1 shows the phone, &sound=1 plays the sound (after a click), &q=1 holds the quality, &plain=1 the version for computers without a graphics card, &app=1 goes through the show's own clock, as on the night.
 */
import { useEffect, useMemo, useState } from 'react'
import { TEAMS } from '@/engine/teams'
import { Ctx } from '@/ui/live/useShow'
import { Midnight } from '@/ui/midnight/Midnight'
import { MidnightPhone } from '@/ui/midnight/MidnightPhone'
import { MidnightScene } from '@/ui/midnight/MidnightScene'
import { Stage as Phone } from '@/ui/phone/PhoneApp'
import { useStageFit, wakeUp } from '@/ui/tv/stage'
import tv from '@/ui/tv/tv.module.css'

function make() {
  const q = new URLSearchParams(location.search), left = Number(q.get('left') ?? 75) * 1000, start = Date.now(), midnightAt = start - (start % 1000) + left, t0 = performance.now(), base = midnightAt - left
  const now = q.has('freeze') ? () => base : () => base + performance.now() - t0
  const me = { id: 'p0', name: 'Karim', look: { animal: 'fox', hat: 'beanie', tint: 'cream' }, photo: null, gen: 'grownups', team: 1, host: false, secrets: [] }
  const view = { who: 'phone', code: 'SNOW', people: [me], teams: TEAMS.slice(0, 3), me, tvDelay: 0, midnight: true, midnightAt, rehearsal: false, level: 6, data: {}, mine: {}, earned: null, total: 2350, right: 17, place: 3, sealed: false, away: false, host: null, phase: { id: '1-after', n: 1, kind: 'after', startsAt: base, opensAt: base, endsAt: null, closesAt: null, accepting: false, punch: 0, say: [], pausedAt: null, pauseWhy: null, resumeAt: null, allIn: false, slow: false, practice: false } }
  const snap = { view, live: {}, link: 'ok', sent: {}, error: null }, client = { kind: 'phone', pass: '', get: () => snap, subscribe: () => () => {}, now, touch() {}, react: () => true, onReact: () => () => {}, onNext: () => () => {}, send: async () => ({ result: 'ok' }), host: async () => ({}), check: async () => {}, op: async () => ({}) }
  return { now, midnightAt, client, phone: q.has('phone'), app: q.has('app'), quiet: !q.has('sound'), quality: q.has('q') ? Number(q.get('q')) : undefined }
}
function Tv({ d }: { d: ReturnType<typeof make> }) {
  const ref = useStageFit()
  return <div className={tv.root} onClick={d.quiet ? undefined : () => void wakeUp()}><div ref={ref} className={tv.stage}>{d.app ? <Ctx.Provider value={d.client as never}><Midnight /></Ctx.Provider> : <MidnightScene now={d.now} midnightAt={d.midnightAt} quiet={d.quiet} quality={d.quality} />}</div></div>
}
export function Demo() {
  const [ok, go] = useState(false)
  useEffect(() => go(true), [])
  const d = useMemo(() => (ok ? make() : null), [ok])
  if (!d) return null
  return d.phone ? <Ctx.Provider value={d.client as never}><Phone demo={<MidnightPhone />} /></Ctx.Provider> : <Tv d={d} />
}
