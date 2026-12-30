'use client'
/** Remembers who this phone is. Kept in two places, because some in-app browsers clear one of them. */
const KEY = 'show-pass'
export function savePass(p: string) {
  try { localStorage.setItem(KEY, p) } catch { /* private mode */ }
  document.cookie = `${KEY}=${p}; max-age=172800; path=/; samesite=lax${location.protocol === 'https:' ? '; secure' : ''}`
}
export function loadPass(): string | null {
  try { const p = localStorage.getItem(KEY); if (p) return p } catch { /* private mode */ }
  return document.cookie.split('; ').find(c => c.startsWith(`${KEY}=`))?.slice(KEY.length + 1) ?? null
}
export function clearPass() {
  try { localStorage.removeItem(KEY) } catch { /* private mode */ }
  document.cookie = `${KEY}=; max-age=0; path=/`
}

/** Lets the phone sleep, for the food break. */
export function letSleep() { wanted = false; void lock?.release().catch(() => {}) }

/** Keeps the screen on while the show is open. Must first be asked for inside a tap; asked again whenever the phone comes back. */
let lock: WakeLockSentinel | null = null
let wanted = false
export async function keepAwake() {
  wanted = true
  try { if (document.visibilityState === 'visible' && !lock) { lock = await navigator.wakeLock?.request('screen') ?? null; lock?.addEventListener('release', () => { lock = null }) } } catch { /* low battery, or not supported */ }
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (wanted && document.visibilityState === 'visible') void keepAwake() })
