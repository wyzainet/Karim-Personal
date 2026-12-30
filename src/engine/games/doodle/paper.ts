import { PORTRAIT_TWISTS, SCENES } from '@/content/doodle'
import { deal } from '../../pick'
import type { Rng } from '../../rng'
import type { GameCtx, Player, PlayerId } from '../../types'

/** Who draws what: handing out the sheets of paper, and finding somebody whose portrait nobody is drawing. */
export type Kind = 'scene' | 'portrait' | 'cat'
/** One sheet of paper. Its id is where the picture is kept, so it is only told to the person drawing until the paper is collected. */
export interface Paper {
  id: string; by: PlayerId; kind: Kind
  /** scene id, or the person being drawn */
  what: string
  /** portraits: an idea for people who are stuck */
  idea?: string
  n: number; ms: number
  /** when it was handed out during the round; 0 for the first ones */
  at: number
  /** a second sheet, drawn for somebody who had no portrait yet */
  extra?: true
}
export interface DoodleState {
  step: 'draw' | 'cats' | 'guess' | 'reveal' | 'vote' | 'crown' | 'gift'
  /** 0 practice, 1 silly scenes, 2 family portraits */
  round: 0 | 1 | 2
  papers: Paper[]
  /** the drawings the family guesses this round, and which one is on */
  shown: string[]
  i: number
  choices: string[]
  right: number
  guesses: Record<PlayerId, number>
  /** the drawings on the wall, in no particular order, and who voted for which */
  wall: string[]
  votes: Record<PlayerId, string>
  winners: string[]
  /** each person's own portrait */
  gifts: Record<PlayerId, string>
}

const newId = (rng: Rng) => `d${Array.from({ length: 19 }, () => 'abcdefghijkmnpqrstuvwxyz23456789'[rng.int(32)]).join('')}`
export function sheet(c: GameCtx, taken: Paper[], by: PlayerId, kind: Kind, what: string, more: Partial<Paper> = {}): Paper {
  let id = newId(c.rng)
  while (taken.some(p => p.id === id)) id = newId(c.rng)
  return { id, by, kind, what, n: 0, ms: 0, at: 0, ...more }
}
/** Everyone a different scene, also people whose phone is in a pocket: it lies ready when they come back. Kids choose first, from the ones a child understands. */
export function scenes(c: GameCtx): Paper[] {
  const people = c.rng.shuffle(c.family), kids = people.filter(p => p.gen === 'kids'), out: Paper[] = [], gone = new Set<string>()
  const hand = (who: Player[], ok: (id: string, kids?: boolean) => boolean) => deal(c, 'doodle', SCENES, who.length, x => !gone.has(x.id) && ok(x.id, x.kids)).forEach((x, i) => { gone.add(x.id); out.push(sheet(c, out, who[i]!.id, 'scene', x.id)) })
  hand(kids, (_, k) => !!k)
  hand(people.filter(p => !out.some(o => o.by === p.id)), () => true)
  return out
}
/**
 * One big circle: everyone draws the next person and is drawn by the one before.
 * Everybody who is around tonight gets a portrait, also somebody who has stopped answering. The people least likely to draw
 * stand together at the end, so at most one person who is here depends on them.
 */
export function portraits(c: GameCtx): Paper[] {
  const awake = new Set(c.here.map(p => p.id)), around = new Set(c.present.map(p => p.id)), all = c.rng.shuffle(c.family), far = (p: Player) => (awake.has(p.id) ? 0 : around.has(p.id) ? 1 : 2)
  const ring = all.slice().sort((a, b) => far(a) - far(b)), out: Paper[] = []
  if (ring.length < 2) return []
  const ideas = c.rng.shuffle(PORTRAIT_TWISTS)
  ring.forEach((p, i) => out.push(sheet(c, out, p.id, 'portrait', ring[(i + 1) % ring.length]!.id, { idea: ideas[i % ideas.length] })))
  return out
}
/** The sheet somebody is drawing on: their newest. */
export const mine = (s: DoodleState, id: PlayerId) => s.papers.filter(p => p.by === id).at(-1)
export const inked = (c: GameCtx, p: Paper) => (c.subs.find(x => x.key === 'd' && x.player === p.by && x.at >= p.at)?.value ?? p) as { n: number; ms: number }

/** Somebody here whose portrait nobody is drawing: they came late, or the person who should do it has left or fallen asleep. */
export function lonely(c: GameCtx, s: DoodleState, me: PlayerId): Player | undefined {
  if (s.round !== 2) return
  const awake = new Set(c.here.map(p => p.id)), ok = new Set(c.present.map(p => p.id))
  return c.family.slice().sort((a, b) => Number(ok.has(b.id)) - Number(ok.has(a.id))).find(p => p.id !== me && !s.papers.some(q => q.what === p.id && (q.by === me || q.extra || q.at > 0 || awake.has(q.by) || inked(c, q).n > 0)))
}
