/** The next midnight in Lebanon, whatever time zone the computer is set to. */
export function beirutMidnight(now: number): number {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Beirut', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
  const [h, m, sec] = f.format(now).split(':').map(Number) as [number, number, number]
  return Math.floor(now / 1000) * 1000 + (86400 - (h * 3600 + m * 60 + sec)) * 1000
}
