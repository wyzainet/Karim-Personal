import type { BluffFact } from '@/content/types'
import type { Rng } from '../../rng'

/** Silly enough for any gap. Pretend guests mix these with the fact's own fakes. */
const FUNNY = [
  'a very angry goat', "teta's slippers", 'leftover tabbouleh', 'one single sock', 'cold french fries', "the neighbour's cat", 'expired yoghurt', 'uncles who snore',
  'WhatsApp voice notes', 'tiny umbrellas', 'a dancing donkey', 'grumpy penguins', 'homework', 'too much garlic bread', 'parking tickets', 'invisible cheese', 'a plastic chair', 'free wifi',
  'the last piece of kibbeh', 'secret biscuits', 'wet socks', 'a broken remote control', 'very old jokes', 'burnt toast',
]
/** What a pretend guest types: usually believable, often silly, now and then the truth, and sometimes nothing at all. */
export function botLie(f: BluffFact, rng: Rng): string | null {
  const r = rng()
  return r < 0.07 ? null : r < 0.12 ? f.truth : r < 0.52 ? rng.pick(f.fakes) : rng.pick(FUNNY)
}
