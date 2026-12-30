import { PORTRAIT_TWISTS, SCENES } from '@/content/doodle'
import { decoys, deal, fairOrder } from '../../pick'
import { give } from '../../points'
import { readFor } from '../../phase'
import type { Rng } from '../../rng'
import type { Award, GameCtx, GameModule, Note, Over, PhaseSpec, PhoneScreen, Player, PlayerId, Step } from '../../types'
import { pretend } from './pretend'
import { usable } from './strokes'
import { artistResult, crownLine, crownResult, guessLine, guessResult } from './words'

/** Game 1. Everyone draws on their phone; the family guesses, laughs and votes. */
export type Kind = 'scene' | 'portrait' | 'cat'
/** One sheet of paper. Its id is where the picture is kept, so it is only told to the person drawing until the paper is collected. */
export interface Paper {
  id: string; by: PlayerId; kind: Kind
  /** scene id, or the person being drawn */
  what: string
  /** portraits: an idea for people who are stuck */
  idea?: string
  n: number; ms: number
  /** when it was handed out during the round; 0 for the first ones */
  at: number
  /** a second sheet, drawn for somebody who had no portrait yet */
  extra?: true
}
export interface DoodleState {
  step: 'draw' | 'cats' | 'guess' | 'reveal' | 'vote' | 'crown' | 'gift'
  /** 0 practice, 1 silly scenes, 2 family portraits */
  round: 0 | 1 | 2
  papers: Paper[]
  /** the drawings the family guesses this round, and which one is on */
  shown: string[]
  i: number
  choices: string[]
  right: number
  guesses: Record<PlayerId, number>
  /** the drawings on the wall, in no particular order, and who voted for which */
  wall: string[]
  votes: Record<PlayerId, string>
  winners: string[]
  /** each person's own portrait */
  gifts: Record<PlayerId, string>
}

const DRAW_SECS = 75, PRACTICE_SECS = 15, GUESS_SECS = 20, REVEAL_SECS = 11, VOTE_SECS = 25, CROWN_SECS = 11, GIFT_SECS = 12, CATS_SECS = 9
/** ms into the screen when the TV shows the answer */
export const PUNCH = { reveal: 3400, crown: 4300, cats: 1500 }
const featured = (s: DoodleState, short: boolean) => (s.round === 1 && !short ? 4 : short ? 3 : 6)

// ---------- handing out paper ----------

const newId = (rng: Rng) => `d${Array.from({ length: 19 }, () => 'abcdefghijkmnpqrstuvwxyz23456789'[rng.int(32)]).join('')}`
function sheet(c: GameCtx, taken: Paper[], by: PlayerId, kind: Kind, what: string, more: Partial<Paper> = {}): Paper {
  let id = newId(c.rng)
  while (taken.some(p => p.id === id)) id = newId(c.rng)
  return { id, by, kind, what, n: 0, ms: 0, at: 0, ...more }
}
/** Everyone a different scene. Kids choose first, from the ones a child understands. */
function scenes(c: GameCtx): Paper[] {
  const people = c.rng.shuffle(c.present), kids = people.filter(p => p.gen === 'kids'), out: Paper[] = [], gone = new Set<string>()
  const hand = (who: Player[], ok: (id: string, kids?: boolean) => boolean) => deal(c, 'doodle', SCENES, who.length, x => !gone.has(x.id) && ok(x.id, x.kids)).forEach((x, i) => { gone.add(x.id); out.push(sheet(c, out, who[i]!.id, 'scene', x.id)) })
  hand(kids, (_, k) => !!k)
  hand(people.filter(p => !out.some(o => o.by === p.id)), () => true)
  return out
}
/**
 * One big circle: everyone draws the next person and is drawn by the one before.
 * People whose phone is asleep stand together, so at most one person who is here depends on somebody who may not draw.
 */
function portraits(c: GameCtx): Paper[] {
  const awake = new Set(c.here.map(p => p.id)), all = c.rng.shuffle(c.present)
  const ring = [...all.filter(p => awake.has(p.id)), ...all.filter(p => !awake.has(p.id))], out: Paper[] = []
  if (ring.length < 2) return []
  const ideas = c.rng.shuffle(PORTRAIT_TWISTS)
  ring.forEach((p, i) => out.push(sheet(c, out, p.id, 'portrait', ring[(i + 1) % ring.length]!.id, { idea: ideas[i % ideas.length] })))
  return out
}
/** The sheet somebody is drawing on: their newest. */
const mine = (s: DoodleState, id: PlayerId) => s.papers.filter(p => p.by === id).at(-1)
const inked = (c: GameCtx, p: Paper) => (c.subs.find(x => x.key === 'd' && x.player === p.by && x.at >= p.at)?.value ?? p) as { n: number; ms: number }

/** Somebody here whose portrait nobody is drawing: they came late, or the person who should do it has left or fallen asleep. */
function lonely(c: GameCtx, s: DoodleState, me: PlayerId): Player | undefined {
  if (s.round !== 2) return
  const awake = new Set(c.here.map(p => p.id))
  return c.present.find(p => p.id !== me && !s.papers.some(q => q.what === p.id && (q.by === me || q.extra || q.at > 0 || awake.has(q.by) || inked(c, q).n > 0)))
}

const lateWords = 'Late, but not too late.'

// ---------- the screens ----------

const blank: DoodleState = { step: 'draw', round: 0, papers: [], shown: [], i: 0, choices: [], right: -1, guesses: {}, wall: [], votes: {}, winners: [], gifts: {} }

function draw(c: GameCtx, round: 0 | 1 | 2): Step<DoodleState> {
  const papers = round === 0 ? c.present.reduce<Paper[]>((a, p) => [...a, sheet(c, a, p.id, 'cat', 'cat')], []) : round === 1 ? scenes(c) : portraits(c)
  const say = ['doodle-cat', 'doodle-scenes', 'doodle-portraits'][round]!
  return {
    s: { ...blank, round, papers }, counts: false, used: round === 1 ? { doodle: papers.map(p => p.what) } : undefined,
    phase: { kind: 'doodle.draw', secs: round ? DRAW_SECS : PRACTICE_SECS, accept: true, slow: true, readMs: round ? 5500 : 4000, say: [say] },
  }
}
/** The time is up: write down how much everybody drew. */
const collect = (c: GameCtx, s: DoodleState): DoodleState => ({ ...s, papers: s.papers.map(p => (mine(s, p.by) === p ? { ...p, n: inked(c, p).n, ms: inked(c, p).ms } : p)) })

/** The drawings that can be shown: really drawn, by and of people who are still in the show, one for each person portrayed. */
function good(c: GameCtx, s: DoodleState): Paper[] {
  const known = new Set(c.players.map(p => p.id)), want: Kind = s.round === 0 ? 'cat' : s.round === 1 ? 'scene' : 'portrait'
  const ok = s.papers.filter(p => p.kind === want && usable(p) && known.has(p.by) && (want !== 'portrait' || known.has(p.what)))
  return want === 'portrait' ? ok.filter((p, i) => !ok.some((q, j) => q.what === p.what && (p.extra ? !q.extra || j < i : !q.extra && j < i))) : ok
}
/** Which drawings the family guesses: different teams, and people who haven't been in the spotlight much. Never chosen by how good they are. */
function feature(c: GameCtx, papers: Paper[], k: number): string[] {
  const team = (id: PlayerId) => c.players.find(p => p.id === id)?.team ?? -1, here = new Set(c.present.map(p => p.id))
  const order = fairOrder(c.players.filter(p => papers.some(q => q.by === p.id)), {}, c.spot, c.rng).map(p => p.id)
  const left = papers.slice().sort((a, b) => Number(here.has(b.by)) - Number(here.has(a.by)) || order.indexOf(a.by) - order.indexOf(b.by))
  const out: Paper[] = [], seen: Record<number, number> = {}
  while (out.length < k && left.length) {
    // a drawing by someone who already had one tonight comes after everybody else's
    const least = Math.min(...left.map(p => seen[team(p.by)] ?? 0))
    const at = left.findIndex(p => (seen[team(p.by)] ?? 0) === least), p = left.splice(at, 1)[0]!
    seen[team(p.by)] = (seen[team(p.by)] ?? 0) + 1
    out.push(p)
  }
  return out.map(p => p.id)
}

function guess(c: GameCtx, s: DoodleState, i: number): Step<DoodleState> {
  const p = s.papers.find(q => q.id === s.shown[i])!
  let choices: string[], answer: string
  if (p.kind === 'portrait') {
    const them = c.players.find(q => q.id === p.what)!
    const near = c.present.filter(q => q.id !== p.by), pool = near.length >= 4 ? near : c.players
    choices = c.rng.shuffle([them, ...decoys(them, pool, c.rng)]).map(q => q.id); answer = them.id
  } else {
    const x = SCENES.find(q => q.id === p.what)!
    choices = c.rng.shuffle([x.prompt, ...x.decoys]); answer = x.prompt
  }
  const line = p.kind === 'portrait' ? `doodle-who-${1 + (i % 6)}` : `doodle-what-${1 + (i % 4)}`
  return {
    s: { ...s, step: 'guess', i, choices, right: choices.indexOf(answer), guesses: {} },
    phase: { kind: 'doodle.guess', secs: GUESS_SECS, accept: true, readMs: readFor(p.kind === 'portrait' ? 'Who is this meant to be?' : 'What is this meant to be?'), say: [line] },
  }
}

function reveal(c: GameCtx, s: DoodleState): Step<DoodleState> {
  const p = s.papers.find(q => q.id === s.shown[s.i])!, guesses = Object.fromEntries(c.subs.filter(x => x.key === 'a' && x.player !== p.by).map(x => [x.player, x.value as number]))
  const st: DoodleState = { ...s, step: 'reveal', guesses }, hits = Object.keys(guesses).filter(id => guesses[id] === s.right), all = Object.keys(guesses).length
  const awards: Award[] = hits.map(id => give('doodle', `doodle:${p.id}:guess`, id, 'correct'))
  if (understood(st)) awards.push(give('doodle', `doodle:${p.id}:artist`, p.by, 'artist'))
  const text = title(c, p), notes: Note[] = []
  if (all >= 3 && hits.length === all) notes.push({ game: 'doodle', kind: 'drawing', players: [p.by], n: all, id: p.id, text })
  if (all >= 3 && !hits.length) notes.push({ game: 'doodle', kind: 'mystery', players: [p.by], n: all, id: p.id, text })
  return { s: st, phase: { kind: 'doodle.reveal', secs: REVEAL_SECS, punch: PUNCH.reveal }, awards, notes, spot: [p.by] }
}
/** At least half of the family, and at least three guesses. */
const understood = (s: DoodleState) => { const g = Object.values(s.guesses), hits = g.filter(x => x === s.right).length; return g.length >= 3 && hits * 2 >= g.length }
const title = (c: GameCtx, p: Paper) => (p.kind === 'portrait' ? c.players.find(q => q.id === p.what)?.name ?? 'Somebody' : SCENES.find(x => x.id === p.what)?.prompt ?? 'A cat')

function vote(c: GameCtx, s: DoodleState): Step<DoodleState> | Over<DoodleState> {
  const wall = c.rng.shuffle(good(c, s).map(p => p.id))
  if (wall.length < 2) return nextRound(c, s)
  return { s: { ...s, step: 'vote', wall, votes: {}, winners: [] }, counts: false, phase: { kind: 'doodle.vote', secs: VOTE_SECS, accept: true, readMs: 2500, say: [s.round === 1 ? 'doodle-vote-disaster' : 'doodle-vote-masterpiece'] } }
}
function crown(c: GameCtx, s: DoodleState): Step<DoodleState> {
  const votes = Object.fromEntries(c.subs.filter(x => x.key === 'a').map(x => [x.player, x.value as string])), n = (id: string) => Object.values(votes).filter(v => v === id).length
  const top = Math.max(0, ...s.wall.map(n)), winners = top >= 2 ? s.wall.filter(id => n(id) === top) : [], papers = winners.map(id => s.papers.find(p => p.id === id)!)
  const prize = s.round === 1 ? 'disaster' : 'masterpiece'
  return {
    s: { ...s, step: 'crown', votes, winners }, awards: papers.map(p => give('doodle', `doodle:${p.id}:${prize}`, p.by, prize)), spot: papers.slice(0, 3).map(p => p.by),
    notes: papers.map(p => ({ game: 'doodle', kind: prize, players: [p.by], n: top, id: p.id, text: title(c, p) })),
    phase: { kind: 'doodle.crown', secs: winners.length ? CROWN_SECS : 6, punch: winners.length ? PUNCH.crown : 1200, say: winners.length ? [`doodle-${prize}`] : [] },
  }
}
function nextRound(c: GameCtx, s: DoodleState): Step<DoodleState> | Over<DoodleState> {
  if (s.round === 1) return draw(c, 2)
  const gifts = Object.fromEntries(good(c, s).map(p => [p.what, p.id]))
  if (s.round !== 2 || !Object.keys(gifts).length) return { over: true, s }
  return { s: { ...s, step: 'gift', gifts }, counts: false, phase: { kind: 'doodle.gift', secs: GIFT_SECS, accept: true, readMs: 1500, say: ['doodle-gift'] } }
}
/** What happens after the paper is collected: guess, or go on when there is nothing worth guessing. */
function show(c: GameCtx, s0: DoodleState): Step<DoodleState> | Over<DoodleState> {
  const s = collect(c, s0), papers = good(c, s)
  if (s.round === 0) return { s: { ...s, step: 'cats', shown: feature(c, papers, 6) }, phase: { kind: 'doodle.cats', secs: papers.length ? CATS_SECS : 5, punch: PUNCH.cats, say: ['doodle-cats'] } }
  const st = { ...s, shown: feature(c, papers, featured(s, c.short)) }
  // every real drawing is written down now, so the keepsake page knows what it was and whose face it is
  const notes: Note[] = papers.map(p => ({ game: 'doodle', kind: p.kind, players: p.kind === 'portrait' ? [p.by, p.what] : [p.by], n: p.n, id: p.id, text: title(c, p) }))
  const r = st.shown.length ? guess(c, st, 0) : vote(c, st)
  return { ...r, notes: [...notes, ...(r.notes ?? [])] }
}
const hidden = (c: GameCtx, s: DoodleState): Note[] => c.subs.filter(x => x.key === 'private' && x.value === true && s.gifts[x.player]).map(x => ({ game: 'doodle', kind: 'private', players: [x.player], n: 1, id: s.gifts[x.player]! }))

export const doodle: GameModule<DoodleState> = {
  id: 'doodle',
  start: c => draw(c, c.practice ? 0 : 1),
  next(c, s) {
    if (s.step === 'draw') return show(c, s)
    if (s.step === 'guess') return reveal(c, s)
    if (s.step === 'vote') return crown(c, s)
    return this.skip(c, s)
  },
  skip(c, s) {
    if (s.step === 'cats' || s.round === 0) return { over: true, s }
    if (s.step === 'gift') return { over: true, s, notes: hidden(c, s) }
    if (s.step === 'draw' || s.step === 'vote' || s.step === 'crown') return nextRound(c, s)
    // somebody the host has just removed is not shown any more
    const known = new Set(c.players.map(p => p.id)), i = s.shown.findIndex((id, k) => { const q = s.papers.find(p => p.id === id)!; return k > s.i && known.has(q.by) && (q.kind !== 'portrait' || known.has(q.what)) })
    return i > 0 ? guess(c, s, i) : vote(c, s)
  },
  waitFor(c, s) {
    const all = c.present.map(p => p.id)
    if (s.step === 'guess') { const by = s.papers.find(p => p.id === s.shown[s.i])!.by; return all.filter(id => id !== by) }
    if (s.step === 'vote') return all.filter(id => s.wall.some(w => s.papers.find(p => p.id === w)!.by !== id))
    if (s.step !== 'draw') return []
    // somebody went back to their drawing, or is drawing one more: let the clock run
    const again = (id: PlayerId) => { const p = mine(s, id), x = c.subs.find(q => q.player === id && q.key === 'again' && q.at >= (p?.at ?? 0)); return x ? x.value === true : !!p?.extra }
    return all.some(again) ? [] : all
  },
  submit(c, s, me, key, value) {
    const paper = mine(s, me.id)
    if (s.step === 'draw') {
      if (key === 'a' && paper) return { store: { key: 'a', value: true, mode: 'first' } }
      if (key === 'again' && paper && typeof value === 'boolean') return { store: { key: 'again', value, mode: 'last' } }
      if (key === 'paper') {
        const who = lonely(c, s, me.id)
        if (paper && (!who || paper.at > 0 || !c.subs.some(x => x.player === me.id && x.key === 'a'))) return { error: 'Everybody has an artist now. Thank you!' }
        // someone who came late helps out; if nobody needs a portrait they get a scene of their own
        const free = SCENES.filter(x => !c.used('doodle').has(x.id) && !s.papers.some(p => p.what === x.id) && (me.gen !== 'kids' || x.kids))
        const next = s.round === 0 ? sheet(c, s.papers, me.id, 'cat', 'cat', { at: c.now })
          : who ? sheet(c, s.papers, me.id, 'portrait', who.id, { at: c.now, ...(paper ? { extra: true } : {}), idea: c.rng.pick(PORTRAIT_TWISTS) })
            : sheet(c, s.papers, me.id, 'scene', c.rng.pick(free.length ? free : SCENES).id, { at: c.now })
        const kept = paper ? s.papers.map(p => (p === paper ? { ...p, n: inked(c, p).n, ms: inked(c, p).ms } : p)) : s.papers
        return { state: { ...s, papers: [...kept, next] } }
      }
    }
    if (s.step === 'guess' && key === 'a') {
      if (s.papers.find(p => p.id === s.shown[s.i])!.by === me.id) return { error: 'This one is yours.' }
      return Number.isInteger(value) && (value as number) >= 0 && (value as number) < s.choices.length ? { store: { key: 'a', value, mode: 'first' } } : { error: 'Pick one of the four.' }
    }
    if (s.step === 'vote' && key === 'a') {
      if (!s.wall.includes(value as string)) return { error: 'Pick a drawing.' }
      return s.papers.find(p => p.id === value)!.by === me.id ? { error: 'Nice try. Not your own.' } : { store: { key: 'a', value, mode: 'first' } }
    }
    if (s.step === 'gift' && key === 'private' && s.gifts[me.id] && typeof value === 'boolean') return { store: { key: 'private', value, mode: 'last' } }
    return { error: 'closed' }
  },
  canvas: (s, me) => (s.step === 'draw' ? mine(s, me)?.id ?? null : null),

  tv(c, s) {
    const base = { step: s.step, round: s.round }, p = s.papers.find(q => q.id === s.shown[s.i]), kind = s.round === 2 ? 'portrait' : 'scene'
    const card = (id: string) => { const q = s.papers.find(x => x.id === id)!; return { id, ...(q.kind === 'portrait' ? { who: q.what } : { text: title(c, q) }) } }
    if (s.step === 'draw') return { ...base, papers: new Set(s.papers.map(q => q.by)).size }
    if (s.step === 'cats') return { ...base, cats: s.shown.map(id => ({ id, by: s.papers.find(q => q.id === id)!.by })) }
    if (s.step === 'guess' || s.step === 'reveal') {
      const g = { ...base, kind, i: s.i, n: s.shown.length, id: p!.id, choices: s.choices }
      if (s.step === 'guess') return g
      const all = Object.values(s.guesses), hits = all.filter(x => x === s.right).length
      return { ...g, right: s.right, by: p!.by, picks: s.choices.map((_, k) => Object.keys(s.guesses).filter(id => s.guesses[id] === k)), hits, all: all.length, line: guessLine(s.i + s.round, hits, all.length, kind), ...card(p!.id) }
    }
    if (s.step === 'vote') return { ...base, kind, wall: s.wall.map(card) }
    if (s.step === 'crown') {
      const n = (id: string) => Object.values(s.votes).filter(v => v === id).length
      const rest = s.wall.filter(id => !s.winners.includes(id) && n(id) > 0).sort((a, b) => n(b) - n(a)).slice(0, 2)
      const out = (id: string) => ({ ...card(id), by: s.papers.find(q => q.id === id)!.by, votes: n(id) })
      return { ...base, kind, winners: s.winners.map(out), rest: rest.map(out), line: crownLine(s.round, s.winners.length) }
    }
    return { ...base, pairs: Object.entries(s.gifts).map(([who, id]) => ({ id, who, by: s.papers.find(q => q.id === id)!.by })) }
  },
  /** The TV sees how busy everyone is while they draw; a phone that is done hears if somebody still needs a portrait. */
  live(c, s, who) {
    if (s.step !== 'draw') return null
    if (who === 'tv') return { strokes: Object.fromEntries(c.subs.filter(x => x.key === 'd').map(x => [x.player, (x.value as { n: number }).n])) }
    const p = s.round === 2 && c.subs.some(x => x.player === who.id && x.key === 'a') && !mine(s, who.id)?.at ? lonely(c, s, who.id) : undefined
    return { help: p ? { id: p.id, name: p.name, look: p.look, photo: p.photo, gen: p.gen, team: p.team } : null }
  },
  phone(c, s, me) {
    const base = { step: s.step, round: s.round }, kind = s.round === 2 ? 'portrait' : 'scene'
    const card = (id: string) => { const q = s.papers.find(x => x.id === id)!; return { id, ...(q.kind === 'portrait' ? { who: q.what } : { text: title(c, q) }) } }
    if (s.step === 'draw') {
      const p = mine(s, me.id)
      return { ...base, paper: p ? { id: p.id, kind: p.kind, ...(p.kind === 'portrait' ? { who: p.what, idea: p.idea } : { text: title(c, p) }), extra: p.extra, late: p.at > 0 && !p.extra ? lateWords : undefined } : null, people: p?.kind === 'portrait' ? [p.what] : [] }
    }
    if (s.step === 'cats') {
      const mineOn = s.shown.some(id => s.papers.find(q => q.id === id)!.by === me.id)
      return { ...base, lookUp: true, people: [], result: { mood: mineOn ? 'star' : 'watch', title: mineOn ? 'Your cat is on TV' : 'So many cats', line: mineOn ? 'It will never be the same.' : 'Yours is safe with us.' } }
    }
    const p = s.papers.find(q => q.id === s.shown[s.i])!
    if (s.step === 'guess') {
      const yours = p.by === me.id
      return { ...base, kind, i: s.i, n: s.shown.length, ...(yours ? { yours, ...card(p.id) } : { choices: s.choices }), people: kind === 'portrait' ? s.choices : [] }
    }
    if (s.step === 'reveal') {
      const all = Object.values(s.guesses).length, hits = Object.values(s.guesses).filter(x => x === s.right).length, answer = title(c, p)
      const result: PhoneScreen['result'] = p.by === me.id ? artistResult(understood(s), hits, all) : guessResult(s.guesses[me.id], s.right, answer, p.kind === 'portrait', p.what === me.id, s.i)
      return { ...base, kind, lookUp: true, people: [p.by, ...(p.kind === 'portrait' ? [p.what] : [])], by: p.by, result }
    }
    if (s.step === 'vote') return { ...base, kind, wall: s.wall.map(card), own: s.wall.filter(id => s.papers.find(q => q.id === id)!.by === me.id), people: kind === 'portrait' ? s.wall.map(id => s.papers.find(q => q.id === id)!.what) : [] }
    if (s.step === 'crown') {
      const won = s.winners.map(id => s.papers.find(q => q.id === id)!), n = (id?: string) => (id ? Object.values(s.votes).filter(v => v === id).length : 0)
      const own = s.wall.find(id => s.papers.find(q => q.id === id)!.by === me.id)
      return { ...base, kind, lookUp: true, people: won.slice(0, 3).map(q => q.by), result: crownResult(s.round, won.some(q => q.by === me.id), n(own), won.length, s.winners.includes(s.votes[me.id] ?? ''), c.players.find(q => q.id === won[0]?.by)?.name) }
    }
    const gift = s.papers.find(q => q.id === s.gifts[me.id]), own = s.papers.filter(q => q.by === me.id && usable(q)).at(-1)
    return { ...base, gift: gift ? { id: gift.id, by: gift.by } : null, ...(gift || !own ? {} : { own: own.id }), people: gift ? [gift.by] : [] }
  },
  bot(c, s, me, rng) {
    if (s.step === 'draw') {
      const p = mine(s, me.id)
      if (!p) return [{ key: 'paper', value: true, at: 0.1 }]
      if (rng() < 0.04) return []
      const at = 0.3 + 0.55 * rng(), pic = pretend(p.kind, rng)
      return [{ key: 'draw', value: pic, at }, ...(rng() < 0.85 ? [{ key: 'a', value: true, at: at + 0.03 + 0.08 * rng() }] : [])]
    }
    if (s.step === 'guess') {
      if (s.papers.find(p => p.id === s.shown[s.i])!.by === me.id || rng() < 0.04) return []
      return [{ key: 'a', value: rng() < 0.25 + ((s.i * 0.31) % 0.6) ? s.right : rng.int(s.choices.length), at: 0.2 + 0.65 * rng() ** 1.5 }]
    }
    if (s.step === 'vote') {
      const ok = s.wall.filter(id => s.papers.find(p => p.id === id)!.by !== me.id)
      return ok.length && rng() > 0.05 ? [{ key: 'a', value: rng() < 0.35 ? ok[0] : rng.pick(ok), at: 0.2 + 0.6 * rng() }] : []
    }
    return s.step === 'gift' && s.gifts[me.id] && rng() < 0.1 ? [{ key: 'private', value: true, at: 0.5 }] : []
  },
  estimate(n, _t, short) {
    const one = 3.2 + GUESS_SECS * 0.85 + REVEAL_SECS, shows = Math.min(n, short ? 3 : 4) + Math.min(n, short ? 3 : 6)
    return 2 * (6 + DRAW_SECS * 0.95) + shows * one + 2 * (3 + VOTE_SECS * 0.9 + CROWN_SECS) + 3 + GIFT_SECS
  },
}
