import { NONSENSE, PRACTICE, WORDS } from '@/content/act'
import type { ActWord } from '@/content/types'
import { deal } from '../../pick'
import { makeRng } from '../../rng'
import type { GameCtx } from '../../types'
import type { Round } from './state'

const byId = new Map([...WORDS, ...PRACTICE].map(w => [w.id, w]))
/** The list is written by kind; mixed once and for all, rehearsals and the real night each get some of every kind, and not the same ones. */
const BOX = makeRng('act').shuffle(WORDS)
export const wordOf = (id: string) => byId.get(id)!

/** Every team gets its words in this order of difficulty, again and again. */
const MIX: ActWord['level'][] = ['easy', 'easy', 'medium', 'easy', 'medium', 'hard']

/**
 * All words of a turn at once, more than the fastest team can guess, so the next word never waits for the network.
 * Only the ones that were really played are used up. Children get children's words, and round 3 gets words a whole team can act.
 */
export function dealWords(c: GameCtx, kind: Round, kid: boolean, secs: number): string[] {
  if (c.practice) return c.rng.shuffle(PRACTICE).map(w => w.id)
  const n = Math.ceil(secs / 2.5), used = c.used('act')
  const fits = (w: ActWord) => (!kid || w.kids) && (kind !== 3 || w.group)
  const some = (level: ActWord['level'], group?: boolean) => deal(c, 'act', BOX.filter(w => w.level === level && fits(w) && (group === undefined || w.group === group)), n).filter(w => !used.has(w.id)).map(w => w.id)
  // alone on the stage, every other word is one that only works alone: round 3 needs the rest
  const from = (level: ActWord['level']) => { if (kind === 3) return some(level); const a = some(level, false), b = some(level, true); return Array.from({ length: Math.max(a.length, b.length) }, (_, i) => [a[i], b[i]]).flat().filter(id => id !== undefined) }
  const left = { easy: from('easy'), medium: from('medium'), hard: from('hard') }
  const out: string[] = []
  while (out.length < n) {
    const want = kid ? 'easy' : MIX[out.length % MIX.length]!
    const id = left[want].shift() ?? left.medium.shift() ?? left.easy.shift() ?? left.hard.shift()
    if (!id) break
    out.push(id)
  }
  // far more words than one night needs; if they ever run out, an old word is better than an empty stage
  if (out.length < 12) out.push(...c.rng.shuffle(WORDS.filter(w => fits(w) && !out.includes(w.id))).slice(0, 12 - out.length).map(w => w.id))
  return out
}

export function dealSilly(c: GameCtx): string[] {
  return [...deal(c, 'nonsense', NONSENSE.map(words => ({ id: words[0], words })), 1)[0]!.words]
}
