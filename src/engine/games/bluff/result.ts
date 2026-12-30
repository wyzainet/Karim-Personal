import type { GameCtx, PhoneScreen, Player } from '../../types'
import { same, shout } from './answers'
import { factOf, type BluffState, type Option } from './engine'

/** "Rima's team": who to blame for a lie. */
function culprits(c: GameCtx, o: Option): string {
  if (!o.teams.length) return 'The game'
  if (o.teams.length > 1) return o.teams.length === 2 ? 'Two teams' : `${o.teams.length} teams`
  const writer = o.by.map(id => c.players.find(p => p.id === id)?.name).find(Boolean)
  return writer ? `${writer}'s team` : 'Another team'
}

/** What the phone says once the TV has shown the truth. Points are added by the shared part. */
export function resultFor(c: GameCtx, s: BluffState, me: Player): NonNullable<PhoneScreen['result']> {
  const truth = shout(factOf(s).truth), was = `The truth: ${truth}.`
  const vary = (a: string[]) => a[(s.i + c.players.indexOf(me) + a.length) % a.length]!
  const n = (o: Option) => Object.values(s.picks).filter(id => id === o.id).length
  const chosen = s.options.find(o => o.id === s.picks[me.id]), typed = s.wrote[me.id]
  const lies = s.options.filter(o => o.teams.length && n(o) > 0), best = Math.max(0, ...lies.map(n))
  const ours = lies.find(o => me.team !== null && o.teams.includes(me.team) && n(o) === best)
  if (typed !== undefined) {
    if (chosen && !chosen.truth) return { mood: 'right', title: 'You wrote the truth!', line: `Then you believed ${chosen.text}. ${was}` }
    return { mood: 'right', title: 'You wrote the truth!', line: same(typed, truth) ? `${was} Were you even trying to lie?` : `You wrote "${typed}". Close enough. ${was}` }
  }
  if (ours) {
    const people = best === 1 ? 'One person' : `${best} people`
    return { mood: 'star', title: ours.by.includes(me.id) ? vary(['Your lie won!', 'What a liar!', 'They believed you!']) : "Your team's lie won!", line: `${people} fell for ${ours.text}. ${chosen?.truth ? `And you found the truth: ${truth}.` : was}` }
  }
  // their lie caught somebody, only not the most people
  const small = lies.find(o => me.team !== null && o.teams.includes(me.team))
  if (!chosen && small) return { mood: 'close', title: 'Your lie worked!', line: `${n(small) === 1 ? 'One person' : `${n(small)} people`} fell for ${small.text}. ${was}` }
  if (!chosen) return { mood: 'wrong', title: 'Too slow this time', line: was }
  if (chosen.truth) return { mood: 'right', title: 'You found the truth', line: vary([`${truth}. Nobody fools you.`, `${truth}. Your feet stay dry.`, `${truth}. You smelled the lies.`]) }
  return { mood: 'fooled', title: vary(['You fell for it', 'Splash!', 'They got you', 'Into the cold water']), line: `${culprits(c, chosen)} made that up. ${was}` }
}
