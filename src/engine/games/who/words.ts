import type { Look } from '@/ui/critter/looks'

/** The four suspects of the practice round. None of them was invited. */
export interface Suspect { id: string; name: string; /** in the middle of a sentence */ it: string; look?: Look }
export const SUSPECTS: Suspect[] = [
  { id: 'goat', name: 'The goat', it: 'the goat' },
  { id: 'snowman', name: 'The snowman', it: 'the snowman' },
  { id: 'cat', name: "Neighbour's cat", it: "the neighbour's cat", look: { animal: 'cat', hat: 'bow', tint: 'tomato' } },
  { id: 'slipper', name: "Teta's slipper", it: "teta's slipper" },
]

/** Made-up answers, so nobody's real one is wasted. The goat plays on the night; the others are for rehearsals. */
export const PRACTICE: { author: string; q: string; text: string }[] = [
  { author: 'goat', q: 'strange-snack', text: 'Scarves. The red ones are spicy.' },
  { author: 'slipper', q: 'only-me', text: 'Flying. I never miss.' },
  { author: 'snowman', q: 'silly-fear', text: 'April.' },
  { author: 'cat', q: 'guests-leave', text: 'Eat the chicken. It was never for the guests.' },
]

const LINES = {
  nobody: ['The secret walks free.', 'Not even a small guess? Okay.', 'Fine. Keep your secrets.'],
  zero: ['Not one of you. Do you even know each other?', 'The perfect crime. Not a single witness.', 'Zero. What else are they hiding?', 'And they were sitting right there the whole time.'],
  few: ['Almost nobody saw that coming.', "Keep an eye on this one.", 'All these years together, and look at you.', 'Such an innocent face. Such a lie.'],
  half: ['Some of you are shocked. The others always knew.', 'Some of you know far too much.', 'Look at the person next to you. Are you sure about them?', 'The family is divided. Again.'],
  most: ['Deep down, you all knew.', 'Of course it was.', 'The mask was a waste of good wool.', 'That face hides nothing.'],
  all: ['Everyone knew. Every single one of you.', 'Even the goat knew.', 'So much for the mask.', 'No secrets in this family. None.'],
}
/** One funny sentence under the unmasked face, by how many people knew. */
export function revealLine(right: number, of: number, n: number): string {
  const l = !of ? LINES.nobody : !right ? LINES.zero : right === of ? LINES.all : right / of < 0.34 ? LINES.few : right / of < 0.6 ? LINES.half : LINES.most
  return l[n % l.length]!
}

/** What the phones say afterwards, a different one each time. */
export const RIGHT = ['You know this family', 'Nothing gets past you', 'You saw through the mask', 'Good nose, detective', 'You had a feeling, and you were right']
export const WRONG = ['Not this time', 'The mask fooled you', 'So sure, and so wrong', 'Good guess, wrong person', 'You looked at the wrong stocking']

/**
 * The unmasking, in ms from the start of the reveal: the stockings shake, wrong faces drop out until two are left,
 * then a drumroll and the mask flies off. With very few people there are fewer faces to drop.
 */
export function revealBeats(names: number) {
  const drops = Array.from({ length: Math.max(0, names - 2) }, (_, i) => 1500 + i * 1300)
  const roll = (drops.at(-1) ?? 300) + 1300
  return { drops, roll, punch: roll + 1500, count: roll + 2700, line: roll + 4000, end: roll + 8300 }
}
