import { useEffect, useState } from 'react'

/** The part of the page that is still visible while somebody types on a small phone; null when there is room for everything. */
export function useKeyboard(): { top: number; height: number } | null {
  const [box, set] = useState<{ top: number; height: number } | null>(null)
  useEffect(() => {
    const v = window.visualViewport
    const look = () => {
      const typing = document.activeElement?.tagName === 'INPUT', height = Math.round(v?.height ?? window.innerHeight), top = Math.round(v?.offsetTop ?? 0)
      const tight = typing && height < 470 && (v?.scale ?? 1) < 1.1
      set(old => (!tight ? null : old?.top === top && old.height === height ? old : { top, height }))
    }
    look()
    v?.addEventListener('resize', look); v?.addEventListener('scroll', look)
    document.addEventListener('focusin', look); document.addEventListener('focusout', look)
    return () => { v?.removeEventListener('resize', look); v?.removeEventListener('scroll', look); document.removeEventListener('focusin', look); document.removeEventListener('focusout', look) }
  }, [])
  return box
}
