/** The shapes of everything the show can ask, say or draw. Content files export plain arrays of these. */
export const GENERATIONS = ['kids', 'twenties', 'grownups', 'legends'] as const
export type Generation = (typeof GENERATIONS)[number]

/** Game 6. `text` finishes the sentence "Most likely to …" and has no full stop. */
export interface LikelyPrompt {
  id: string
  text: string
  /** host's one-line comment for the crowned person, e.g. "The door handle knows them by name." Never names anyone. */
  crown: string
}

/** Game 5. */
export const TOPICS = ['animals', 'food', 'world', 'screen', 'science', 'things'] as const
export type Topic = (typeof TOPICS)[number]
/** `choices[0]` is always the right answer; the game shuffles them. */
export interface TriviaQuestion {
  id: string
  topic: Topic
  text: string
  choices: [string, string, string, string]
  /** 1 easy, 2 medium, 3 surprising */
  level: 1 | 2 | 3
  /** one line worth repeating, shown after the answer */
  fact: string
  /** where the answer was checked */
  source: string
}

/** Game 4. Asked on phones while people arrive. */
export interface SecretQuestion {
  id: string
  /** on the phone, to the person: "What excuse do you use when you're late?" */
  ask: string
  /** on the TV, above their answer, about them: "Someone's best excuse for being late:" */
  show: string
  /** grey example in the box; shows the length and the tone, never copied by the game */
  example: string
  /** at most one in ten */
  warm?: boolean
}

/** Game 3. */
export interface ActWord {
  id: string
  word: string
  /** the same words for the referee: the parts that must be said are in CAPITALS */
  ref: string
  level: 'easy' | 'medium' | 'hard'
  /** fine for a 6-year-old to act */
  kids: boolean
  /** works for a whole team acting together in round 3 */
  group: boolean
}
/** Three words that are funny to say while acting. */
export type NonsenseSet = [string, string, string]

/** Game 2. `text` contains one gap written as ____ . */
export interface BluffFact {
  id: string
  text: string
  truth: string
  /** other ways a player might type the truth */
  accept: string[]
  /** at least 5 believable fakes, used when there are few teams or a team writes nothing */
  fakes: string[]
  /** one line told after the truth */
  fact: string
  source: string
}

/** Game 1, round 1. */
export interface Scene {
  id: string
  /** "A cat who is late for work" */
  prompt: string
  /** three wrong choices that a bad drawing of `prompt` could really be */
  decoys: [string, string, string]
  kids?: boolean
}
