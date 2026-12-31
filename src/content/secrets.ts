import type { SecretQuestion } from './types'

/**
 * Game 4, Who Said That? People answer these on their phones when they arrive.
 * Easy to answer in one line, funny to read aloud, and different for everybody, so the family can guess who wrote it.
 */
export const SECRETS: SecretQuestion[] = [
  { id: 'ten-times', ask: 'What do you say ten times a day?', show: 'Somebody here says this ten times a day:', example: 'Who left the light on?' },
  { id: 'never-told', ask: 'What small thing did you break, hide or eat and never admit?', show: 'Somebody here has never admitted this until tonight:', example: 'The broken lamp in 2015. It was not the wind.' },
  { id: 'silly-fear', ask: 'What harmless thing are you a little bit scared of?', show: "It's harmless, but somebody here is scared of this:", example: 'Pigeons. They walk straight at you.' },
  { id: 'in-trouble', ask: 'What did you get into trouble for as a child?', show: 'As a child, somebody here got into trouble for this:', example: 'Cutting my own hair before the school photo' },
  { id: 'late-excuse', ask: "What is your favourite excuse when you're late?", show: "When they're late, somebody here says this:", example: 'I was already at the door when the phone rang' },
  { id: 'no-talent', ask: 'What is your most useless talent?', show: 'Somebody here has this completely useless talent:', example: 'I can peel an orange in one piece' },
  { id: 'strange-snack', ask: 'What do you love eating that other people find strange?', show: 'Somebody here really eats this:', example: 'Chips dipped in ice cream' },
  { id: 'million', ask: 'You win a million dollars tonight. What is the first thing you buy?', show: 'With a million dollars, somebody here would first buy this:', example: 'A bed so big that nobody can find me' },
  { id: 'secret-song', ask: 'What song do you secretly love?', show: 'Somebody here secretly loves this song:', example: 'Baby Shark. I know all the moves.' },
  { id: 'little-dream', ask: 'What did you want to be when you were little?', show: 'When they were little, somebody here wanted to be this:', example: 'A lion tamer' },
  { id: 'tiny-rage', ask: 'What tiny thing annoys you far too much?', show: 'A tiny thing that drives somebody here crazy:', example: 'People who leave three seconds on the microwave' },
  { id: 'once-wore', ask: 'What did you once wear that you now regret?', show: 'Somebody here once wore this in public:', example: 'White boots, to school, for a whole winter' },
  { id: 'one-item', ask: 'You are stuck on a desert island. What one thing do you bring?', show: 'On a desert island, somebody here would bring this:', example: 'A pillow. I would be asleep anyway.' },
  { id: 'never-throw', ask: 'What do you own that you should have thrown away years ago?', show: 'Somebody here still refuses to throw this away:', example: 'Nine old phones and a box of cables' },
  { id: 'not-for-me', ask: "What does everybody love that you just don't understand?", show: 'Everybody loves this, except one person here:', example: 'The beach. The sand follows you home.' },
  { id: 'means-home', ask: 'What smell or sound always makes you feel at home?', show: 'For one of us, this feels like home:', example: 'Fresh bread, and everybody talking at once', warm: true },
]
