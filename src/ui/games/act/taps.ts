import type { Hit } from '@/engine/games/act/state'

export type Tap = { key: 'ref'; word: number; hit: Hit } | { key: 'undo'; word: number }
/** The server's list with the taps on top that are still on their way. A tap the server already has changes nothing. */
export const apply = (log: Hit[], taps: Tap[]) => taps.reduce((l, t) => (t.key === 'undo' ? (t.word === l.length - 1 ? l.slice(0, -1) : l) : t.word === l.length ? [...l, t.hit] : l), log)
