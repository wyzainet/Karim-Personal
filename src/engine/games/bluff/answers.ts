import type { BluffFact } from '@/content/types'
import { cleanText } from '@/server/text'

/** Longest lie, and longest truth, on a slab of ice. */
export const MAX = 30

const EMOJI = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}\uFE0F\u20E3]/gu
/** Quotes, full stops and emoji would show at once which answer was typed by a guest, so they go. */
export function tidy(t: unknown): string {
  const s = cleanText(String(t ?? '').slice(0, 200).replace(EMOJI, ' '), 200).replace(/_{2,}/g, ' ').replace(/^[\s"'([.,;:!?…*_-]+/, '').replace(/[\s".,;:!?…*_-]+$/, '')
  // a bracket that lost its other half
  return (/[)\]]$/.test(s) && !/[([]/.test(s) ? s.slice(0, -1) : s).replace(/\s+/g, ' ').slice(0, MAX).trim()
}
/** How every option is written on the ice, the truth included. */
export const shout = (t: unknown) => tidy(t).toUpperCase().slice(0, MAX).trim()

const ARTICLES = ['a', 'an', 'the']
/** "their garlic" next to "garlic" would be the same answer twice */
const OPENERS = [...ARTICLES, 'some', 'my', 'your', 'his', 'her', 'its', 'our', 'their']
interface Word { stem: string; len: number }
function words(t: string): Word[] {
  const all = t.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/&/g, ' and ').replace(/['’`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').filter(Boolean)
  while (all.length > 1 && OPENERS.includes(all[0]!)) all.shift()
  return all.filter(w => !ARTICLES.includes(w)).map(w => ({ stem: w.length > 2 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w, len: w.length }))
}

/** One letter wrong, missing, extra, or two neighbours swapped. */
function oneOff(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  let x = a.length, y = b.length
  while (x > i && y > i && a[x - 1] === b[y - 1]) { x--; y-- }
  return (x - i <= 1 && y - i <= 1) || (x - i === 2 && y - i === 2 && a[i] === b[i + 1] && a[i + 1] === b[i])
}
const near = (a: Word, b: Word) => a.stem === b.stem || (Math.max(a.len, b.len) >= 7 && a.stem[0] === b.stem[0] && oneOff(a.stem, b.stem))

/** Nothing left once the small words are gone: not an answer. */
export const isBlank = (t: string) => words(t).length === 0

/** The same answer, whatever the capitals, punctuation, articles, plural s, or one slip in a long word. */
export function same(a: string, b: string): boolean {
  const x = words(a), y = words(b)
  if (!x.length || !y.length) return false
  // "tooth brush" is "toothbrush"
  if (x.map(w => w.stem).join('') === y.map(w => w.stem).join('')) return true
  return x.length === y.length && x.every((w, i) => near(w, y[i]!))
}

export const isTruth = (f: Pick<BluffFact, 'truth' | 'accept'>, t: string) => [f.truth, ...f.accept].some(a => same(a, t))
