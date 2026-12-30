'use client'
import type { ReactNode } from 'react'
import { useBeat, useTv } from '../../live/useShow'
import snow from '../../snow/snow.module.css'

/** Clears the stage in the half second between two screens of the finale, so nothing just disappears. A beat, not a delay: a paused show must not empty itself. */
export function Leave({ children }: { children: ReactNode }) {
  const p = useTv().view!.phase, going = useBeat(p.endsAt === null ? 1e9 : p.endsAt - p.startsAt + 40) && p.endsAt !== null
  return <div className={going ? snow.out : undefined} style={{ position: 'absolute', inset: 0 }}>{children}</div>
}
