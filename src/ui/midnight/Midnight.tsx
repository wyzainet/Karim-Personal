'use client'
import { useCallback } from 'react'
import { useClient, useTv } from '../live/useShow'
import { MidnightScene } from './MidnightScene'
import { fetchPictures } from './sky/pictures'

// The TV page is opened hours before this is needed: fetch the pictures once everything else has loaded, so midnight doesn't depend on the internet.
if (typeof window !== 'undefined') setTimeout(fetchPictures, 12_000)

/** The countdown to midnight on the TV, on the show's own clock. */
export function Midnight() {
  const { view } = useTv(), c = useClient(), now = useCallback(() => c.now(), [c])
  return <MidnightScene now={now} midnightAt={view!.midnightAt} />
}
