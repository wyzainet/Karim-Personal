/** Everything a character can be made of. Shared by the server (uniqueness) and the drawing code. */
export const ANIMALS = [
  'fox', 'bear', 'cat', 'owl', 'frog', 'pig', 'rabbit', 'panda',
  'penguin', 'chick', 'tiger', 'koala', 'hedgehog', 'mouse', 'dog', 'cow',
] as const
export const HATS = ['cone', 'beanie', 'tophat', 'bow', 'flower', 'propeller', 'beret', 'star'] as const
export const TINTS = ['tomato', 'butter', 'sky', 'mint', 'pink', 'plum', 'orange', 'snow'] as const

export type Animal = (typeof ANIMALS)[number]
export type Hat = (typeof HATS)[number]
export type Tint = (typeof TINTS)[number]
export type Mood = 'happy' | 'wow' | 'sad' | 'sleepy' | 'wink' | 'love' | 'smug'

export interface Look { animal: Animal; hat: Hat; tint: Tint }

export const TINT_HEX: Record<Tint, string> = {
  tomato: '#F04A3A', butter: '#FFCB3D', sky: '#4FB3EA', mint: '#5CCB9A',
  pink: '#FF8FB8', plum: '#8D5BC9', orange: '#FF8A3C', snow: '#FFFFFF',
}

export const lookKey = (l: Look) => `${l.animal}-${l.hat}-${l.tint}`
