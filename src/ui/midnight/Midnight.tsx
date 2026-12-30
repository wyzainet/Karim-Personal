'use client'
import { useCallback } from 'react'
import { useClient, useTv } from '../live/useShow'
import { MidnightScene } from './MidnightScene'
import { FONT } from './glyphs'
import { fetchPictures } from './sky/pictures'
import { fetchCount } from './useScore'

// The TV page is opened hours before this is needed: fetch the pictures, the letters and the voice once everything else has loaded, so midnight doesn't depend on the internet.
// Again every few minutes, which costs nothing when all is there, in case the wifi was away the first time.
const ahead = () => { fetchPictures(); fetchCount(); void document.fonts.load(`40px "${FONT}"`, '0123456789:Happy New Year').catch(() => 0) }
if (typeof window !== 'undefined') { setTimeout(ahead, 12_000); setInterval(ahead, 240_000) }

/** The countdown to midnight on the TV, on the show's own clock. */
export function Midnight() {
  const { view } = useTv(), c = useClient(), now = useCallback(() => c.now(), [c])
  return <MidnightScene now={now} midnightAt={view!.midnightAt} />
}
