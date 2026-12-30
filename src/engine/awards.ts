import type { Generation } from '@/content/types'
import { GAME_INFO } from './info'
import { handOut } from './matching'
import type { Rng } from './rng'
import type { GameId, Note, Player, PlayerId, Reason, RoomState, Sum } from './types'

/** Everything the awards are made of: the score book and what the games wrote down. */
export interface Night { players: Player[]; present: PlayerId[]; sums: Sum[]; state: Pick<RoomState, 'notes' | 'pace' | 'spot' | 'results' | 'attend'> }
/** Somebody this award would be true for. `why` is a plain fact, so it is right for second best too. */
export interface Hit { id: PlayerId; n: number; why: string; quote?: string; /** a drawing to show */ art?: string }
export interface Won extends Hit { award: string; title: string }
interface Def {
  id: string; title: string
  /** what it is for, on the sign while nobody knows yet who gets it. The recorded line says the same */
  line: string
  /** how good the story is, 1 to 10, and the number that makes it a great one */
  fun: number; good: number
  /** gentle teasing: goes to somebody else first when the best one is this young or this old */
  kind?: Generation[]
  /** never shown on the TV, only on somebody's own card */
  card?: true
  find(n: Night): Hit[]
}

const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`)
const people = (n: number) => (n === 1 ? 'One person' : `${n} people`)
const votes = (n: number) => (n === 1 ? 'One vote' : `${n} votes`)
/** Everybody who did this at least `min` times. */
function count(n: Night, reason: Reason, min: number, why: (x: number) => string, game?: GameId): Hit[] {
  const by = new Map<PlayerId, number>()
  for (const s of n.sums) if (s.reason === reason && (!game || s.game === game)) by.set(s.player, (by.get(s.player) ?? 0) + s.n)
  return [...by].filter(([, x]) => x >= min).map(([id, x]) => ({ id, n: x, why: why(x) }))
}
/** Everybody in notes of this kind, each with their biggest one. */
function noted(n: Night, game: GameId, kind: string, min: number, hit: (x: Note) => Omit<Hit, 'id' | 'n'>): Hit[] {
  const best = new Map<PlayerId, Hit>()
  for (const x of n.state.notes) if (x.game === game && x.kind === kind && x.n >= min) for (const id of x.players) if (x.n > (best.get(id)?.n ?? 0)) best.set(id, { id, n: x.n, ...hit(x) })
  return [...best.values()]
}
/** The picture that goes with a note, unless somebody asked to keep it to themselves. */
const art = (n: Night, x: Note) => (n.state.notes.some(o => o.kind === 'private' && o.id === x.id) ? undefined : x.id)
const drawn = (n: Night, x: Note) => (n.state.notes.some(o => o.kind === 'portrait' && o.id === x.id) ? `A portrait of ${x.text}` : x.text)
const pace = (n: Night, min: number, at: 2 | 3, why: (x: number) => string): Hit[] => Object.entries(n.state.pace).filter(([, p]) => p[at] >= min).map(([id, p]) => ({ id, n: p[at], why: why(p[at]) }))

export const AWARDS: Def[] = [
  { id: 'stone', title: 'The Best Liar', line: 'For the lie that worked far too well.', fun: 11, good: 6, find: n => noted(n, 'bluff', 'lie', 2, x => ({ why: `${people(x.n)} believed this:`, quote: x.text })) },
  { id: 'halo', title: 'Honest to a Fault', line: 'We asked for a lie. This is what we got.', fun: 10, good: 1, find: n => count(n, 'wrotetruth', 1, x => (x === 1 ? 'Was asked for a lie and wrote the truth' : `Was asked for a lie and wrote the truth, ${times(x)}`)) },
  { id: 'melted', title: 'The Biggest Disaster', line: 'For a drawing nobody will ever forget.', fun: 12, good: 6, kind: ['kids'], find: n => noted(n, 'doodle', 'disaster', 1, x => ({ why: `${votes(x.n)} for the worst drawing. It should have been:`, quote: drawn(n, x), art: art(n, x) })) },
  { id: 'modern', title: 'Modern Art', line: 'Some artists are ahead of their time.', fun: 9, good: 8, kind: ['kids'], find: n => noted(n, 'doodle', 'mystery', 3, x => ({ why: `${x.n} people guessed and nobody got it. It was:`, quote: drawn(n, x), art: art(n, x) })) },
  { id: 'fish', title: 'Hook, Line and Sinker', line: 'For somebody who believes in people.', fun: 9, good: 4, kind: ['kids'], find: n => count(n, 'bitten', 2, x => `Fell for ${x} lies. What a kind heart.`) },
  { id: 'snail', title: 'The Golden Snail', line: 'Good things take time. So did this.', fun: 9, good: 5, kind: ['kids', 'legends'], find: n => pace(n, 2, 3, x => `The last one to answer, ${times(x)}`) },
  { id: 'crown', title: 'Most Crowned', line: 'The family voted. And voted again.', fun: 9, good: 3, find: crowned },
  { id: 'bulb', title: 'The Only One Who Knew', line: 'One question. A room full of blank faces.', fun: 9, good: 1, find: n => n.state.notes.filter(x => x.kind === 'stumped' && x.players.length && x.players.length <= 2).flatMap(x => x.players.map(id => ({ id, n: 1, why: x.players.length === 1 ? 'Nobody else knew this:' : 'Only two people knew this:', quote: x.text }))) },
  { id: 'poker', title: 'The Poker Face', line: 'For a secret kept without blinking.', fun: 8, good: 8, find: n => noted(n, 'who', 'fooled', 2, x => ({ why: `${people(x.n)} never guessed whose secret this was:`, quote: x.text })) },
  { id: 'cucumber', title: 'The Cool Cucumber', line: 'For staying calm from start to finish.', fun: 8, good: 14, find: steady },
  { id: 'marshmallow', title: 'On Fire', line: 'Careful, this one is still hot.', fun: 8, good: 6, find: n => noted(n, 'clash', 'streak', 3, x => ({ why: `${x.n} right answers in a row in Generation Clash` })) },
  { id: 'palette', title: 'The Masterpiece', line: 'For a drawing that belongs in a museum.', fun: 8, good: 6, find: n => noted(n, 'doodle', 'masterpiece', 1, x => ({ why: `${votes(x.n)} for the best drawing`, quote: drawn(n, x), art: art(n, x) })) },
  { id: 'camera', title: 'The Photo Finish', line: 'For a win you could measure in snowflakes.', fun: 8, good: 1, find: close },
  { id: 'nose', title: 'The Golden Nose', line: 'For smelling a lie across a noisy room.', fun: 7, good: 4, find: truths },
  { id: 'suitcase', title: 'The Grand Entrance', line: 'Stars never come first. They arrive.', fun: 7, good: 30, find: late },
  { id: 'thumbs', title: 'The Fastest Thumbs', line: 'For answering before the question was cold.', fun: 7, good: 6, find: n => pace(n, 2, 2, x => `The first one to answer, ${times(x)}`) },
  { id: 'actor', title: 'The Best Actor', line: 'For moving hands, feet, eyebrows and hearts.', fun: 7, good: 8, find: n => noted(n, 'act', 'actor', 1, x => ({ why: x.n === 1 ? 'Got a word across in Act It Out' : `Got ${x.n} words across in Act It Out` })) },
  { id: 'whistle', title: 'The Golden Whistle', line: 'For the hardest job in this family.', fun: 7, good: 3, find: n => count(n, 'referee', 1, x => `Was the referee ${times(x)} and still has friends`) },
  { id: 'hourglass', title: 'The Time Traveller', line: 'For feeling at home in any year.', fun: 7, good: 6, find: n => count(n, 'travel', 2, x => `Knew ${x} answers that belong to another generation`) },
  { id: 'turban', title: 'The Mind Reader', line: 'This person knew we would say that.', fun: 7, good: 6, find: n => count(n, 'match', 2, x => `Knew who the family would pick, ${times(x)}`) },
  { id: 'magnifier', title: 'The Family Detective', line: 'No secret is safe near this person.', fun: 7, good: 4, find: n => count(n, 'correct', 2, x => `Found out whose secret it was, ${times(x)}`, 'who') },
  { id: 'books', title: 'The Human Encyclopaedia', line: 'Why look it up when this person is here?', fun: 6, good: 10, find: n => count(n, 'correct', 3, x => `${x} right answers in Generation Clash`, 'clash') },
  { id: 'oracle', title: 'The Fortune Teller', line: 'For seeing the future, more or less.', fun: 6, good: 2, find: n => count(n, 'bet', 1, x => `Guessed the exact score of a team ${times(x)}`) },
  { id: 'target', title: 'So Close', line: 'Almost, almost, almost.', fun: 6, good: 4, find: n => count(n, 'near', 2, x => `One step away from the right pick, ${times(x)}`) },
  { id: 'pencil', title: 'The Golden Pencil', line: 'For a drawing that needed no explaining.', fun: 6, good: 8, find: n => noted(n, 'doodle', 'drawing', 3, x => ({ why: `All ${x.n} guesses were right. It was:`, quote: drawn(n, x), art: art(n, x) })) },
  { id: 'star', title: 'The Scene Stealer', line: 'Somehow, the lights always found them.', fun: 5, good: 5, find: n => Object.entries(n.state.spot).filter(([, x]) => x >= 3).map(([id, x]) => ({ id, n: x, why: `In the spotlight ${times(x)} tonight` })) },
  { id: 'goat', title: 'The Greatest Goat', line: 'Goat: Greatest Of All Tonight.', fun: 5, good: 3, find: n => tally(n.state.results.filter(r => r.game !== 'act').flatMap(r => r.topPlayers)).filter(([, x]) => x >= 2).map(([id, x]) => ({ id, n: x, why: `Won ${x} games in one night` })) },
  { id: 'alarm', title: 'Wide Awake', line: 'For being there, question after question.', fun: 4, good: 30, find: n => Object.entries(n.state.pace).filter(([, p]) => p[0] >= 8).map(([id, p]) => ({ id, n: p[0], why: `Gave ${p[0]} answers and never nodded off` })) },
  { id: 'sport', title: 'The Good Sport', line: 'For playing along, whatever we asked.', fun: 1, good: 30, find: n => Object.entries(n.state.pace).filter(([, p]) => p[0] >= 1).map(([id, p]) => ({ id, n: p[0], why: `Played along ${times(p[0])} without one complaint` })) },
  { id: 'writer', title: 'The Storyteller', line: '', fun: 6, good: 3, card: true, find: n => count(n, 'writer', 1, x => (x === 1 ? 'Wrote a lie that somebody believed' : `Wrote ${x} lies that somebody believed`)) },
  { id: 'gallery', title: 'The Artist', line: '', fun: 5, good: 2, card: true, find: n => count(n, 'artist', 1, () => 'Drew something the family understood') },
  { id: 'team', title: 'The Team Player', line: '', fun: 3, good: 10, card: true, find: n => count(n, 'word', 3, x => `Helped the team to ${x} words in Act It Out`) },
]
export const awardOf = (id: string) => AWARDS.find(a => a.id === id)

const tally = (ids: PlayerId[]) => [...ids.reduce((m, id) => m.set(id, (m.get(id) ?? 0) + 1), new Map<PlayerId, number>())]
/** Most crowns, and the funniest reason: the one with the most votes. */
function crowned(n: Night): Hit[] {
  const best = noted(n, 'likely', 'crown', 1, x => ({ why: '', quote: `Most likely to ${x.text}` })), votes = new Map(best.map(b => [b.id, b]))
  return count(n, 'crowned', 1, x => `Crowned ${times(x)} by the family`).map(h => {
    const v = votes.get(h.id)
    return h.n === 1 && v ? { ...h, why: `${v.n} votes for:`, quote: v.quote } : { ...h, why: v ? `${h.why}. The favourite:` : h.why, quote: v?.quote }
  })
}
/** Never first, never last, and there all evening. */
function steady(n: Night): Hit[] {
  const all = Object.entries(n.state.pace), most = Math.max(0, ...all.map(([, p]) => p[0]))
  return all.filter(([, p]) => p[0] >= 6 && p[0] >= most * 0.7 && !p[2] && !p[3]).map(([id, p]) => ({ id, n: p[0], why: `${p[0]} answers. Never first, never last, never in a hurry.` }))
}
/** Won a game by a hair. The last game stays out of it: its points would say too much before the podium. */
function close(n: Night): Hit[] {
  return n.state.results.slice(0, -1).filter(r => r.game !== 'act' && r.topPlayers.length === 1).flatMap(r => {
    const id = r.topPlayers[0]!, second = Math.max(0, ...Object.keys(r.points).filter(p => p !== id).map(p => r.points[p]!)), gap = r.points[id]! - second, { title } = GAME_INFO[r.game]
    return gap > 100 || !second ? [] : [{ id, n: gap ? 50 / gap : 2, why: gap ? `Won ${title} by only ${gap} points` : `Won ${title} on equal points, thanks to more right answers` }]
  })
}
/** Found the truth by looking for it, not by writing it. */
function truths(n: Night): Hit[] {
  const wrote = new Map(count(n, 'wrotetruth', 1, () => '').map(h => [h.id, h.n]))
  return count(n, 'truth', 1, () => '').map(h => ({ ...h, n: h.n - (wrote.get(h.id) ?? 0) })).filter(h => h.n >= 2).map(h => ({ ...h, why: `Sniffed out the truth ${times(h.n)} in Bluff` }))
}
/** Missed the whole first game and still walked in like a star. */
function late(n: Night): Hit[] {
  const first = n.state.results[0]?.game, a = first && n.state.attend[first], joined = n.players.map(p => p.joinedAt).sort((x, y) => x - y), usual = joined[Math.floor(joined.length / 2)] ?? 0
  if (!a?.n) return []
  return n.players.filter(p => !a.by[p.id] && p.joinedAt - usual > 600_000).map(p => { const m = Math.round((p.joinedAt - usual) / 60_000); return { id: p.id, n: m, why: `Arrived ${m} minutes after the others, like a film star` } })
}

// ---------- who gets what ----------

export const SHOWN = 8
interface Offer extends Hit { def: Def; worth: number }
/** Everything each award could go to, best first. The best one of each is worth the most; the others only win it when that lets more people have a prize. */
function offers(n: Night, shy: Set<PlayerId>, rng: Rng, card: boolean): Offer[][] {
  const who = new Map(n.players.map(p => [p.id, p])), awake = new Set(n.present)
  return AWARDS.filter(d => card || !d.card).map(def => {
    const mild = (h: Hit) => !!def.kind?.includes(who.get(h.id)!.gen), hits = def.find(n).filter(h => who.has(h.id)).sort((a, b) => b.n - a.n)
    return hits.map(h => {
      const behind = hits.filter(o => o.n > h.n && !mild(o)).length
      const worth = 1000 + 10 * def.fun + 30 * Math.min(1, h.n / def.good) - 25 * Math.min(behind, 8) - (mild(h) ? 45 : 0) - (shy.has(h.id) ? 8 : 0) - (awake.has(h.id) ? 0 : 20) + 4 * rng()
      return { ...h, def, worth, behind }
    }).filter(o => card || o.behind <= 5)
  })
}
const strip = ({ def, id, n, why, quote, art }: Offer): Won => ({ award: def.id, title: def.title, id, n, why, ...(quote ? { quote } : {}), ...(art ? { art } : {}) })

/** The eight stories of the night, for as many different people as possible, building up to the best one. `podium`: they get their moment later anyway. */
export function pickAwards(n: Night, podium: PlayerId[], rng: Rng, k = SHOWN): Won[] {
  const all = offers(n, new Set(podium), rng, false), ids = n.players.map(p => p.id), out: Offer[] = []
  // a second prize only once everybody who can have one has one
  while (out.length < k) {
    const left = all.filter(o => o.length && !out.some(x => x.def === o[0]!.def))
    const pairs = handOut(left.map(o => ids.map(id => o.find(x => x.id === id)?.worth ?? null)), k - out.length)
    if (!pairs.length) break
    out.push(...pairs.map(p => left[p.prize]!.find(x => x.id === ids[p.person])!))
  }
  out.sort((a, b) => a.worth - b.worth)
  // open with a strong one
  if (out.length > 3) out.unshift(...out.splice(-2, 1))
  return out.map(strip)
}

const QUIET: [string, (n: number) => string][] = [
  ['The Quiet Force', n => `Gave ${n === 1 ? 'one answer' : `${n} answers`} and no trouble at all`], ['The Secret Weapon', n => `${n === 1 ? 'One answer' : `${n} answers`}, every one with style`],
  ['The Rock of the Family', n => `Answered ${times(n)}, calm as a mountain`],
]
/** A title for every single person, true for tonight. Whoever won an award keeps that one; the same title goes to as few people as possible. */
export function giveTitles(n: Night, awards: Won[], rng: Rng): Record<PlayerId, Won> {
  const out: Record<PlayerId, Won> = {}
  for (const w of [...awards].reverse()) out[w.id] = w
  const all = offers(n, new Set(), rng, true), used = new Set(awards.map(a => a.award))
  for (let round = 0; round < 6; round++) {
    const ids = n.players.map(p => p.id).filter(id => !out[id]), left = all.filter(o => round > 2 || !used.has(o[0]?.def.id ?? ''))
    const pairs = ids.length ? handOut(left.map(o => ids.map(id => o.find(x => x.id === id)?.worth ?? null)), ids.length) : []
    if (!pairs.length && round > 2) break
    for (const p of pairs) out[ids[p.person]!] = strip(left[p.prize]!.find(x => x.id === ids[p.person])!)
  }
  n.players.filter(p => !out[p.id]).forEach((p, i) => {
    const [title, why] = QUIET[i % QUIET.length]!, x = n.state.pace[p.id]?.[0] ?? 0
    out[p.id] = x ? { award: 'goat', title, id: p.id, n: x, why: why(x) } : { award: 'goat', title: 'The Guest of Honour', id: p.id, n: 0, why: 'The evening was better with you in it' }
  })
  return out
}
