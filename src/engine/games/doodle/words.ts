import type { PhoneScreen } from '../../types'

/** Everything Doodle Disaster says after a drawing. Kind to the artist, most of the time. */
type Result = PhoneScreen['result']
const pick = (list: string[], k: number) => list[k % list.length]!

/** Under the answer on the TV. `share` = how much of the family got it. */
export function guessLine(k: number, hits: number, all: number, kind: string): string {
  if (!all) return 'Nobody dared to guess.'
  if (!hits) return pick(kind === 'portrait' ? ['Not one person saw it. Not even close.', 'Nobody. We are all a bit worried.'] : ['Nobody got it. The artist needs a hug.', 'Not one right answer. That is a talent too.'], k)
  if (hits === all) return pick(['Everybody got it. Hang it in a museum.', 'Every single person got it. Show-off.'], k)
  if (hits * 2 >= all) return pick(['Most of you saw it straight away.', 'Not bad. Not bad at all.', 'Somebody has been practising.'], k)
  if (hits === 1) return 'One person got it. One hero.'
  return pick(['A few of you have very good eyes.', 'Everyone else needs glasses.', 'It made sense in the artist\'s head.'], k)
}
export const crownLine = (round: number, winners: number) => (!winners ? 'Every drawing got one vote at most. You are all equally talented.' : round === 1 ? 'It is so bad, it is wonderful.' : 'Frame it. Hang it. Show the neighbours.')

export function artistResult(paid: boolean, hits: number, all: number): Result {
  const line = !all ? 'Nobody guessed at all.' : hits === all ? 'Every single person got it.' : !hits ? 'Nobody got it. You were ahead of your time.' : `${hits} out of ${all} got it.`
  if (paid) return { mood: 'star', title: hits === all ? 'A real artist' : 'They got it', line }
  return { mood: 'watch', title: !hits ? 'Misunderstood genius' : 'Your secret is out', line }
}
export function guessResult(mine: number | undefined, right: number, answer: string, portrait: boolean, me: boolean, k: number): Result {
  const line = portrait ? (me ? 'That was you, by the way.' : `It was ${answer}.`) : `It was "${answer}".`
  if (mine === right) return { mood: 'right', title: me ? 'You know that face' : pick(['Good eyes', 'You speak doodle', 'You saw it'], k), line }
  if (mine === undefined) return { mood: 'wrong', title: 'Too slow this time', line }
  return { mood: 'wrong', title: me ? 'You missed yourself' : pick(['Not quite', 'Fair guess', 'Blame the artist'], k), line }
}
export function crownResult(round: number, won: boolean, votes: number, winners: number, agreed: boolean, name?: string): Result {
  if (won) return { mood: 'star', title: round === 1 ? 'Biggest Disaster!' : 'Masterpiece!', line: `${votes} people voted for yours.` }
  const got = votes === 1 ? ' One person voted for yours.' : votes > 1 ? ` ${votes} people voted for yours.` : ''
  if (!winners) return { mood: 'watch', title: 'Nobody agrees', line: `No winner this time.${got}` }
  const line = `${winners > 1 ? `${winners} artists share it.` : `${name ?? 'Somebody'} drew it.`}${got}`
  return { mood: 'watch', title: agreed ? 'You picked the winner' : 'The family has spoken', line }
}
