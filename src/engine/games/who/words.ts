import type { Look } from '@/ui/critter/looks'

/** The four suspects of the practice round. None of them was invited. */
export interface Suspect { id: string; name: string; /** in the middle of a sentence */ it: string; look?: Look }
export const SUSPECTS: Suspect[] = [
  { id: 'goat', name: 'The goat', it: 'the goat' },
  { id: 'snowman', name: 'The snowman', it: 'the snowman' },
  { id: 'cat', name: "Neighbour's cat", it: "the neighbour's cat", look: { animal: 'cat', hat: 'bow', tint: 'tomato' } },
  { id: 'slipper', name: 'The old slipper', it: 'the old slipper' },
]

/** Made-up answers, so nobody's real one is wasted. The goat plays on the night; the others are for rehearsals. */
export const PRACTICE: { author: string; q: string; text: string }[] = [
  { author: 'goat', q: 'strange-snack', text: 'Scarves. The red ones are the best.' },
  { author: 'slipper', q: 'no-talent', text: 'I can hide under any sofa for a year.' },
  { author: 'snowman', q: 'silly-fear', text: 'April.' },
  { author: 'cat', q: 'never-told', text: 'The chicken from the kitchen table. All of it.' },
]

const LINES = {
  nobody: ['The secret is safe.', 'No guesses this time.'],
  zero: ['Nobody guessed it!', 'Fooled every one of you.', 'A perfect secret.', 'And they sat right there the whole time.'],
  few: ['Almost nobody saw that coming.', 'Keep an eye on this one.', 'Such an innocent face.'],
  half: ['Half of you knew. The other half is shocked.', 'Some of you know this person very well.', 'The family is divided.'],
  most: ['Deep down, you all knew.', 'Of course it was.', 'Not much of a secret, then.'],
  all: ['Everybody knew!', 'No secrets in this family.', 'So much for the mask.'],
}
/** One funny sentence under the unmasked face, by how many people knew. */
export function revealLine(right: number, of: number, n: number): string {
  const l = !of ? LINES.nobody : !right ? LINES.zero : right === of ? LINES.all : right / of < 0.34 ? LINES.few : right / of < 0.6 ? LINES.half : LINES.most
  return l[n % l.length]!
}

/** What the phones say afterwards, a different one each time. */
export const RIGHT = ['You know this family', 'Nothing gets past you', 'You saw through the mask', 'Well spotted', 'You were right']
export const WRONG = ['Not this time', 'The mask fooled you', 'Good guess, wrong person', 'It was somebody else', 'A good secret, well kept']

/**
 * The unmasking, in ms from the start of the reveal: the stockings shake, wrong faces drop out until two are left,
 * then a drumroll and the mask flies off. With very few people there are fewer faces to drop.
 */
export function revealBeats(names: number) {
  const drops = Array.from({ length: Math.max(0, names - 2) }, (_, i) => 1500 + i * 1300)
  const roll = (drops.at(-1) ?? 300) + 1300
  return { drops, roll, punch: roll + 1500, count: roll + 2700, line: roll + 4000, end: roll + 8300 }
}
