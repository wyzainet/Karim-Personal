import { createHmac, timingSafeEqual } from 'node:crypto'
import { BLUFFS } from '@/content/bluff'
import { SECRETS } from '@/content/secrets'
import { awardOf, type Won } from '@/engine/awards'
import { cabinet, finaleOf, podium, type Trophy } from '@/engine/finale'
import { teamStandings } from '@/engine/score'
import { active, pub } from '@/engine/show'
import type { GameId, PlayerId, PublicPlayer, Team } from '@/engine/types'
import type { Loaded, Media } from './store'

const mac = (secret: string, text: string) => createHmac('sha256', secret).update(text).digest('hex')
const blend = (a: Buffer, b: Buffer) => Buffer.from(a.map((x, i) => x ^ b[i]!))

/** The address of a night's keepsake page. The room code is in it, but only the server can read it, and nobody can make one up. */
export function keepToken(secret: string, code: string): string {
  const seal = mac(secret, `keepsake|${code}`).slice(0, 32), c = Buffer.from(code)
  return blend(c, Buffer.from(mac(secret, `cover|${seal}`), 'hex')).toString('hex') + seal
}
export function readKeepToken(secret: string, token: unknown): string | null {
  if (typeof token !== 'string' || !/^[0-9a-f]{34,64}$/.test(token)) return null
  const seal = token.slice(-32), c = Buffer.from(token.slice(0, -32), 'hex')
  const code = blend(c, Buffer.from(mac(secret, `cover|${seal}`), 'hex')).toString('latin1'), want = mac(secret, `keepsake|${code}`).slice(0, 32)
  return timingSafeEqual(Buffer.from(seal), Buffer.from(want)) ? code : null
}

/** One wish for each person: writing again changes it. */
export const wishId = (secret: string, code: string, who: PlayerId) => `w-${mac(secret, `wish|${code}|${who}`).slice(0, 24)}`
export const WISH_MAX = 200
/** Midnight in Beirut at the start of 31 December 2027. */
export const OPENS_AT = Date.UTC(2027, 11, 30, 22)

export interface Sketch { id: string; by: PlayerId; text: string; prize?: 'masterpiece' | 'disaster' }
export interface Keepsake {
  date: number; people: PublicPlayer[]; teams: Pick<Team, 'name' | 'color'>[]
  podium: { place: 1 | 2 | 3; ids: PlayerId[]; total: number }[]
  best: { teams: number[]; n: number } | null
  awards: Won[]; games: Trophy[]
  /** everybody who didn't win an award in front of the family, with the title from their card */
  titles: { id: PlayerId; title: string; why: string; quote?: string }[]
  lies: { before: string; lie: string; after: string; n: number; by: PlayerId[] }[]
  secrets: { ask: string; text: string; by: PlayerId; n: number }[]
  drawings: Sketch[]; photos: string[]
  capsule: { n: number; opensAt: number; wishes: { by: PlayerId; text: string }[] | null }
}

/** What the page shows, made from what the show stored. Null while the show is still running, so nobody can read the podium early. */
export async function keepsakeOf(l: Loaded, shelf: Omit<Media, 'body'>[], read: (id: string) => Promise<Media | null>): Promise<Keepsake | null> {
  const s = l.state, f = finaleOf(s)
  if (!f || !['after', 'finale.photo'].includes(s.phase.kind)) return null
  const players = active(l.players), known = new Set(players.map(p => p.id)), notes = s.notes.filter(n => n.players.every(id => known.has(id)))
  const p = podium({ players, state: s }), top = teamStandings(s.results, s.teams.length).filter(r => r.place === 1 && r.total > 0)
  const hidden = new Set(s.notes.filter(n => n.kind === 'private').map(n => n.id)), prizes = new Map(notes.filter(n => n.kind === 'masterpiece' || n.kind === 'disaster').map(n => [n.id, n.kind as 'masterpiece' | 'disaster']))
  const drawings = notes.filter(n => n.game === 'doodle' && (n.kind === 'scene' || n.kind === 'portrait') && n.id && !hidden.has(n.id))
    .map(n => ({ id: n.id!, by: n.players[0]!, text: n.kind === 'portrait' ? `A portrait of ${n.text}` : n.text ?? '', ...(prizes.has(n.id) ? { prize: prizes.get(n.id)! } : {}) })).sort((a, b) => Number(!!b.prize) - Number(!!a.prize))
  const wishes = shelf.filter(m => m.kind === 'wish'), open = l.now >= OPENS_AT
  // the strongest ones, and never the same question twice
  const best = <T extends { n: number; q: string }>(list: T[], k: number) => { const had = new Set<string>(); return list.sort((a, b) => b.n - a.n).filter(x => !had.has(x.q) && had.add(x.q)).slice(0, k).map(({ q: _, ...x }) => x) }
  const won = new Set(f.awards.map(a => a.id))
  return {
    date: s.createdAt, people: players.map(pub), teams: s.teams.map(({ name, color }) => ({ name, color })),
    podium: ([['first', 1], ['second', 2], ['third', 3]] as const).map(([k, place]) => ({ place, ids: p[k].map(r => r.id), total: p[k][0]?.total ?? 0 })).filter(r => r.ids.length),
    best: top.length ? { teams: top.map(r => r.team), n: top[0]!.total } : null,
    awards: f.awards.filter(a => known.has(a.id) && awardOf(a.award)), games: cabinet(s.results),
    titles: players.filter(q => !won.has(q.id) && f.titles[q.id]).map(q => ({ id: q.id, title: f.titles[q.id]!.title, why: f.titles[q.id]!.why, ...(f.titles[q.id]!.quote ? { quote: f.titles[q.id]!.quote! } : {}) })),
    lies: best(notes.filter(n => n.game === 'bluff' && n.kind === 'lie' && n.text).flatMap(n => { const [before, after] = BLUFFS.find(b => b.id === n.id)?.text.split(/_{2,}/) ?? []; return before === undefined ? [] : [{ q: n.id ?? '', before, lie: n.text!, after: after ?? '', n: n.n, by: n.players }] }), 6),
    secrets: best(notes.filter(n => n.game === ('who' as GameId) && n.kind === 'fooled' && n.text).map(n => ({ q: `${n.id}|${n.players[0]}`, ask: SECRETS.find(q => q.id === n.id)?.show ?? '', text: n.text!, by: n.players[0]!, n: n.n })), 6),
    drawings, photos: shelf.filter(m => m.kind === 'group').sort((a, b) => Number(b.meta.at) - Number(a.meta.at)).map(m => m.id),
    capsule: { n: wishes.length, opensAt: OPENS_AT, wishes: open ? (await Promise.all(wishes.map(w => read(w.id)))).flatMap(w => (w && known.has(w.owner) ? [{ by: w.owner, text: w.body }] : [])) : null },
  }
}
