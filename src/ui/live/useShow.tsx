'use client'
import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'
import type { PhoneView, TvView } from '@/engine/show'
import type { Phase, PublicPlayer } from '@/engine/types'
import { ShowClient, type Snapshot } from './client'

/** exported for the picture pages under /dev, which hand in a pretend client */
export const Ctx = createContext<ShowClient<any> | null>(null)

export function ShowProvider({ pass, kind, children }: { pass: string; kind: 'tv' | 'phone'; children: ReactNode }) {
  const client = useMemo(() => new ShowClient(pass, kind), [pass, kind])
  useEffect(() => { client.start(); return () => client.stop() }, [client])
  return <Ctx.Provider value={client}>{children}</Ctx.Provider>
}
export const useClient = <V extends TvView | PhoneView>() => useContext(Ctx) as ShowClient<V>
const empty: Snapshot<any> = { view: null, live: {}, link: 'joining', sent: {}, error: null }
export function useSnap<V extends TvView | PhoneView>(): Snapshot<V> {
  const c = useClient<V>()
  return useSyncExternalStore(c.subscribe, c.get, () => empty)
}
export const useTv = () => useSnap<TvView>()
export const usePhone = () => useSnap<PhoneView>()

/** ms since the current screen began; stands still while the show is paused. */
export const sceneTime = (p: Phase, now: number) => (p.pausedAt !== null ? p.pausedAt : p.resumeAt !== null && now < p.resumeAt ? p.resumeAt : now) - p.startsAt

/**
 * True once `ms` of the scene have passed. Renders only at that moment, so a scene costs nothing between beats.
 * A reload lands in the right place because everything is measured from the scene's start.
 */
export function useBeat(ms: number): boolean {
  const c = useClient()
  const { view } = useSnap()
  const p = view!.phase
  const key = `${p.id}|${p.startsAt}|${p.pausedAt}|${ms}`
  const [hit, setHit] = useState<string | null>(null)
  const already = sceneTime(p, c.now()) >= ms
  useEffect(() => {
    if (p.pausedAt !== null) return
    const left = p.startsAt + ms - c.now()
    if (left <= 0) { setHit(key); return }
    const t = setTimeout(() => setHit(key), left)
    return () => clearTimeout(t)
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return already || hit === key
}
/** How many of these beats (ms from scene start, rising) have passed. */
export function useBeats(beats: number[]): number {
  const c = useClient()
  const { view } = useSnap()
  const p = view!.phase
  const key = `${p.id}|${p.startsAt}|${p.pausedAt}|${beats.join()}`
  const [, poke] = useState(0)
  useEffect(() => {
    if (p.pausedAt !== null) return
    const ts = beats.map(b => p.startsAt + b - c.now()).filter(ms => ms > 0).map(ms => setTimeout(() => poke(x => x + 1), ms + 4))
    return () => ts.forEach(clearTimeout)
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  const t = sceneTime(p, c.now())
  return beats.filter(b => t >= b).length
}
/** Whole seconds left on the timer. Renders once a second. */
export function useSecondsLeft(): number | null {
  const c = useClient()
  const { view } = useSnap()
  const p = view!.phase
  const [, poke] = useState(0)
  const at = sceneTime(p, c.now()) + p.startsAt
  const left = p.endsAt === null ? null : Math.max(0, p.endsAt - at)
  useEffect(() => {
    if (left === null || left <= 0 || p.pausedAt !== null) return
    const t = setTimeout(() => poke(x => x + 1), (left % 1000) + 10)
    return () => clearTimeout(t)
  })
  return left === null ? null : Math.ceil(left / 1000)
}
/** True while answers are open on this device's clock. */
export function useOpen(): boolean {
  const { view } = useSnap()
  const p = view!.phase
  const open = useBeat(p.opensAt - p.startsAt)
  const over = useBeat(p.endsAt === null ? 1e12 : p.endsAt - p.startsAt)
  return p.accepting && open && !over && p.pausedAt === null
}
export function usePeople(): (id: string | null | undefined) => PublicPlayer | undefined {
  const { view } = useSnap()
  const people = view!.people
  return useMemo(() => { const m = new Map(people.map(p => [p.id, p])); return id => (id ? m.get(id) : undefined) }, [people])
}
