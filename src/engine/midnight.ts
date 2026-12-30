/** The next midnight in Lebanon, whatever time zone the computer is set to. */
export function beirutMidnight(now: number): number {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Beirut', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
  const [h, m, sec] = f.format(now).split(':').map(Number) as [number, number, number]
  return Math.floor(now / 1000) * 1000 + (86400 - (h * 3600 + m * 60 + sec)) * 1000
}

/** The midnight a show counts down to: New Year's, also when the show is opened the evening before. On any other day of the year simply the next one. */
export function partyMidnight(now: number): number {
  const next = beirutMidnight(now), day = (t: number) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Beirut', day: 'numeric', month: 'numeric' }).format(t)
  for (const k of [0, 1, 2]) if (day(next + k * 86400_000) === '1/1' || day(next + k * 86400_000) === '01/01') return next + k * 86400_000
  return next
}
