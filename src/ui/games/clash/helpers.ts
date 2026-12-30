'use client'
import { useEffect, useState } from 'react'
import type { TvView } from '@/engine/show'
import { useClient } from '../../live/useShow'

/** True while the show is paused, and while it counts back in. */
export function useHeld({ pausedAt, resumeAt }: Pick<TvView['phase'], 'pausedAt' | 'resumeAt'>) {
  const c = useClient(), [, poke] = useState(0)
  useEffect(() => {
    if (pausedAt !== null || resumeAt === null) return
    const t = setTimeout(() => poke(x => x + 1), Math.max(0, resumeAt - c.now()) + 5)
    return () => clearTimeout(t)
  }, [pausedAt, resumeAt, c])
  return pausedAt !== null || (resumeAt !== null && c.now() < resumeAt)
}

/** Keeps "900-day" on one line: an invisible sign after the hyphen that forbids a line break. */
export const whole = (text: string) => text.replace(/(\w)-(\w)/g, '$1-\u2060$2')
