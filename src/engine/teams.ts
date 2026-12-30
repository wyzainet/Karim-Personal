import { GENERATIONS } from '@/content/types'
import type { Player, Team } from './types'
import type { Rng } from './rng'

/** Colours stay apart for colour-blind guests; dark ink is readable on every one. */
export const TEAMS: Team[] = [
  { color: '#FF5D4D', ink: '#1B1033', colorName: 'Red', name: 'Fashionably Late', mascot: { animal: 'cat', hat: 'beret', tint: 'tomato' } },
  { color: '#7D92FF', ink: '#1B1033', colorName: 'Blue', name: 'Five More Minutes', mascot: { animal: 'penguin', hat: 'tophat', tint: 'sky' } },
  { color: '#FFE23B', ink: '#1B1033', colorName: 'Yellow', name: 'On Our Way', mascot: { animal: 'chick', hat: 'propeller', tint: 'butter' } },
  { color: '#E3F1FA', ink: '#1B1033', colorName: 'White', name: 'Professional Nappers', mascot: { animal: 'koala', hat: 'beanie', tint: 'snow' } },
  { color: '#2EE6A8', ink: '#1B1033', colorName: 'Green', name: 'Here for the Food', mascot: { animal: 'frog', hat: 'flower', tint: 'mint' } },
  { color: '#F08CC0', ink: '#1B1033', colorName: 'Pink', name: 'Main Characters', mascot: { animal: 'pig', hat: 'bow', tint: 'pink' } },
]

export const teamCount = (n: number) => Math.min(6, Math.max(2, Math.round(n / 6)))

/** Deal each generation round the teams in turn, so ages mix and sizes never differ by more than one. */
export function dealTeams(players: Player[], rng: Rng): Record<string, number> {
  const t = teamCount(players.length)
  const out: Record<string, number> = {}
  let k = rng.int(t)
  for (const g of GENERATIONS) for (const p of rng.shuffle(players.filter(p => p.gen === g))) out[p.id] = k++ % t
  return out
}

export function smallestTeam(players: Player[], teams: number): number {
  const size = Array.from({ length: teams }, (_, i) => players.filter(p => !p.removed && p.team === i).length)
  return size.indexOf(Math.min(...size))
}
