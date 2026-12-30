'use client'
import { useLayoutEffect, type RefObject } from 'react'
import s from './phone.module.css'

/**
 * For people who set their phone to large letters: the screen stays as large as it can be without scrolling,
 * and never gets smaller than it is for everyone else. On all other phones this does nothing.
 */
export function useFit(ref: RefObject<HTMLElement | null>, key: unknown) {
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const letters = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
    // Android zooms the whole page instead, which looks like a very narrow phone from in here
    const floor = Math.min(1, 16 / letters, window.innerWidth / 320)
    if (floor > 0.98) return
    let frame = 0
    // long lists may scroll, everything else should fit
    const over = () => [...el.querySelectorAll<HTMLElement>(`.${s.center}, .${s.boards}, .${s.scroll}:not([data-list])`)].some(x => {
      const box = x.dataset.mood ? (x.querySelector('[data-inner]') as HTMLElement | null) : null
      return box ? box.offsetHeight > x.clientHeight + 1 : x.scrollHeight > x.clientHeight + 1 || x.scrollWidth > x.clientWidth + 1
    })
    const fit = () => { for (let k = 1; ; k = Math.max(floor, k - 0.05)) { el.style.setProperty('zoom', String(k)); if (k <= floor || !over()) return } }
    const soon = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(fit) }
    fit()
    const watch = new MutationObserver(soon)
    watch.observe(el, { childList: true, subtree: true })
    window.addEventListener('resize', soon)
    void document.fonts?.ready.then(soon)
    return () => { cancelAnimationFrame(frame); watch.disconnect(); window.removeEventListener('resize', soon) }
  }, [ref, key])
}
