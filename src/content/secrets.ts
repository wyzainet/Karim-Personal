import type { SecretQuestion } from './types'

/**
 * Game 4. Answered privately on arrival, shown on the TV later. Strongest first.
 * Wording steers away from rude or hurtful answers, and nothing here can spoil Santa for the small children.
 */
export const SECRETS: SecretQuestion[] = [
  {
    id: 'ten-times',
    ask: 'Which sentence do you say ten times a day?',
    show: 'Somebody here says this ten times a day:',
    example: 'Who left the bathroom light on?',
  },
  {
    id: 'kitchen-crime',
    ask: 'What small kitchen crime have you never confessed?',
    show: 'A kitchen crime, never confessed until tonight:',
    example: 'My famous kibbeh? From the shop.',
  },
  {
    id: 'silly-fear',
    ask: 'What harmless thing are you a little bit scared of?',
    show: "It's harmless, but somebody here is scared of:",
    example: 'Pigeons. They know something.',
  },
  {
    id: 'little-dream',
    ask: 'When you were little, what strange thing did you want to be?',
    show: 'When they were little, somebody here wanted to be:',
    example: 'A bus. Not the driver. The bus.',
  },
  {
    id: 'guilty-song',
    ask: 'What song are you embarrassed to know by heart?',
    show: 'Somebody here is embarrassed to know this by heart:',
    example: 'A shampoo ad from 1994. With the dance.',
  },
  {
    id: 'white-lie',
    ask: 'What harmless little lie do you keep telling this family?',
    show: "A little lie we've all heard from this person:",
    example: 'No, no, I already ate.',
  },
  {
    id: 'tiny-rage',
    ask: 'What tiny thing makes you far too angry?',
    show: 'A tiny thing that makes somebody here furious:',
    example: 'Spoons in the fork drawer',
  },
  {
    id: 'means-home',
    ask: "What sound or smell means you're home?",
    show: 'For one of us, this means home:',
    example: 'Onions frying and three people shouting',
    warm: true,
  },
  {
    id: 'once-cool',
    ask: 'What did you once wear that you thought was very cool?',
    show: 'Somebody here once wore this and felt amazing:',
    example: 'A cape. To school. For a year.',
  },
  {
    id: 'only-me',
    ask: 'What small thing do you do better than anyone in this family?',
    show: 'Somebody is sure they do this better than all of you:',
    example: "Folding towels. I've seen yours.",
  },
  {
    id: 'guests-leave',
    ask: 'What do you do the second the guests leave?',
    show: 'The second the guests leave, somebody here does this:',
    example: 'Eat the good chocolates we were hiding',
  },
  {
    id: 'never-throw',
    ask: 'What useless thing do you keep because "we might need it one day"?',
    show: 'Somebody here keeps this because "we might need it one day":',
    example: 'Nine remote controls. The TVs are long gone.',
  },
  {
    id: 'strange-snack',
    ask: 'What do you love eating that everyone else finds strange?',
    show: 'Somebody here eats this. On purpose:',
    example: 'Cornflakes with orange juice. Try it.',
  },
  {
    id: 'not-for-me',
    ask: "What does everybody love that you just don't understand?",
    show: 'Everybody loves this, except one person here:',
    example: "The beach. It's just hot dust.",
  },
]
