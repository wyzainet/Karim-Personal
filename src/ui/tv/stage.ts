import { useLayoutEffect, useRef } from 'react'
import { sound } from '../sound'

/** Scales the 1920 x 1080 stage to whatever screen it is on. */
export function useStageFit() {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const fit = () => { if (ref.current) ref.current.style.transform = `scale(${Math.min(innerWidth / 1920, innerHeight / 1080)})` }
    fit(); addEventListener('resize', fit)
    return () => removeEventListener('resize', fit)
  }, [])
  return ref
}
/** Sound and full screen are only allowed inside a click. */
export async function wakeUp() {
  void sound.unlock()
  try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }) } catch { /* not allowed: fine */ }
}
export { beirutMidnight } from '@/engine/midnight'
