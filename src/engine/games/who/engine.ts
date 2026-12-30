import { SECRETS } from '@/content/secrets'
import { readFor, voiceMs } from '../../phase'
import { decoys } from '../../pick'
import { give } from '../../points'
import type { Award, GameCtx, GameModule, PhoneScreen, Player, PlayerId, Step } from '../../types'
import { unused, usableAnswers, type Answer } from './answers'
import { PRACTICE, revealBeats, revealLine, RIGHT, SUSPECTS, WRONG } from './words'

/** Game 4. A secret from the lobby is on the TV: which of these four people wrote it? */
export interface WhoState {
  i: number
  /** how many rounds this game has */
  n: number
  step: 'ask' | 'reveal'
  /** the secret question and the answer, exactly as typed */
  q: string
  text: string
  /** kept away from every screen until the mask comes off */
  author: PlayerId
  /** the stockings, left to right */
  names: PlayerId[]
  /** a made-up round: the names are goats and snowmen, not guests */
  made: boolean
  /** after the vote: who tapped whom, the author left out */
  picks: Record<PlayerId, PlayerId>
}

const SECS = 20
const FEWEST = 4
/** After this long the author is no longer waited for: they were told to tap anyone, and may not have looked. */
const AUTHOR_MS = 9000
const rounds = (people: number, short: boolean) => (short ? 5 : Math.min(12, Math.max(8, Math.round(people / 3))))
const show = (q: string) => SECRETS.find(s => s.id === q)!.show
const times = <T extends string>(l: T[]) => l.reduce((m, k) => ({ ...m, [k]: (m[k] ?? 0) + 1 }), {} as Record<string, number>)
const distinct = <T>(l: T[]) => new Set(l).size

/** Who can be on a stocking: the people playing. When most phones lie on the table, everyone who hasn't gone home. */
const around = (c: GameCtx): Player[] => (c.present.length >= 4 ? c.present : c.players.filter(p => p.bot || c.now - p.seenAt < 180_000))

/** The next answer: nobody twice before everyone had a turn, then people who are awake, then least in the spotlight, then a question we haven't had. */
function choose(c: GameCtx): Answer | null {
  const all = usableAnswers(around(c)), used = [...c.used('who')]
  const turns = times(used.map(id => id.split(':')[0]!)), asked = times(used.map(id => id.split(':')[1]!)), wrote = times(all.map(a => a.key))
  const awake = new Set(c.here.map(p => p.id))
  // by the whole room, so a text shown under one name never comes back under another
  const left = new Set(unused(usableAnswers(c.players), used).map(a => a.id))
  return c.rng.shuffle(all.filter(a => left.has(a.id))).sort((a, b) =>
    (turns[a.player] ?? 0) - (turns[b.player] ?? 0) || Number(awake.has(b.player)) - Number(awake.has(a.player))
    || (c.spot[a.player] ?? 0) - (c.spot[b.player] ?? 0) || (asked[a.q] ?? 0) - (asked[b.q] ?? 0) || wrote[a.key]! - wrote[b.key]!)[0] ?? null
}

function open(s: WhoState): Step<WhoState> {
  const say = [`who-${s.q}`]
  // our sentence is read aloud; the answer itself they read on their own
  const readMs = Math.max(readFor(`${show(s.q)} ${s.text}`), voiceMs(say) + 2200)
  return { s, phase: { kind: 'who.ask', secs: SECS, accept: true, readMs, say }, used: s.made ? undefined : { who: [`${s.author}:${s.q}`] } }
}

function madeUp(c: GameCtx): Step<WhoState> {
  const p = c.rehearsal ? c.rng.pick(PRACTICE.slice(1)) : PRACTICE[0]!
  return open({ i: 0, n: 1, step: 'ask', q: p.q, text: p.text, author: p.author, names: c.rng.shuffle(SUSPECTS).map(x => x.id), made: true, picks: {} })
}

function ask(c: GameCtx, i: number, n: number): Step<WhoState> | null {
  const a = choose(c)
  if (!a) return null
  // somebody who wrote the same thing would be right too, so they are not on a stocking
  const twins = new Set(usableAnswers(c.players).filter(b => b.key === a.key).map(b => b.player))
  const room = around(c), author = room.find(p => p.id === a.player)!
  const names = c.rng.shuffle([author, ...decoys(author, room.filter(p => !twins.has(p.id)), c.rng)]).map(p => p.id)
  return open({ i, n, step: 'ask', q: a.q, text: a.text, author: a.player, names, made: false, picks: {} })
}

/** How it went. The author's own tap is never in here. */
function tally(s: WhoState) {
  const all = Object.values(s.picks), of = all.length, votes = times(all), right = votes[s.author] ?? 0
  return { of, right, wrong: of - right, votes, fooled: of >= 3 && (of - right) * 2 >= of }
}

export const who: GameModule<WhoState> = {
  id: 'who',
  able(c) {
    const l = usableAnswers(c.players)
    // one person's answers alone would be the same name every time
    return distinct(l.map(a => a.key)) >= FEWEST && distinct(l.map(a => a.player)) >= 2
  },
  start(c) {
    if (c.practice) return madeUp(c)
    const room = around(c), l = usableAnswers(room)
    const n = Math.min(rounds(room.length, c.short), distinct(l.map(a => a.key)), 2 * distinct(l.map(a => a.player)))
    // everyone who wrote something has just left: the goat saves the evening
    return ask(c, 0, n) ?? madeUp(c)
  },
  next(c, s) {
    if (s.step !== 'ask') return this.skip(c, s)
    const real = c.players.some(p => p.id === s.author)
    // the host took the author off the list in the middle of their own secret
    if (!real && !s.made) return this.skip(c, s)
    const st: WhoState = { ...s, step: 'reveal', picks: Object.fromEntries(c.subs.filter(x => x.key === 'a' && x.player !== s.author).map(x => [x.player, x.value as PlayerId])) }
    const t = tally(st), key = `who:${s.author}:${s.q}`, beats = revealBeats(s.names.length)
    const awards: Award[] = Object.entries(st.picks).filter(([, v]) => v === s.author).map(([id]) => give('who', `${key}:right`, id, 'correct'))
    if (real && t.fooled) awards.push(give('who', `${key}:author`, s.author, 'author'))
    return {
      s: st, phase: { kind: 'who.reveal', secs: beats.end / 1000, punch: beats.punch }, awards, spot: real ? [s.author] : [],
      notes: real && t.wrong ? [{ game: 'who', kind: 'fooled', players: [s.author], n: t.wrong, text: s.text, id: s.q }] : [],
    }
  },
  skip(c, s) {
    return (s.i + 1 < s.n && ask(c, s.i + 1, s.n)) || { over: true, s }
  },
  waitFor(c, s) {
    if (s.step !== 'ask') return []
    const got = new Set(c.subs.filter(x => x.key === 'a').map(x => x.player))
    const alone = c.now > c.phase.opensAt + AUTHOR_MS && c.present.every(p => p.id === s.author || got.has(p.id))
    return c.present.map(p => p.id).filter(id => !alone || id !== s.author)
  },
  submit(_c, s, _me, key, value) {
    if (s.step !== 'ask' || key !== 'a') return { error: 'closed' }
    if (!s.names.includes(value as string)) return { error: 'Pick one of the names.' }
    return { store: { key: 'a', value, mode: 'first' } }
  },
  tv(_c, s) {
    const base = { i: s.i, n: s.n, step: s.step, lead: show(s.q), text: s.text, names: s.names, made: s.made }
    if (s.step === 'ask') return base
    const { of, right, votes, fooled } = tally(s)
    // the least suspected drop out first, so the last two are the exciting ones
    const drops = s.names.filter(id => id !== s.author).sort((a, b) => (votes[a] ?? 0) - (votes[b] ?? 0)).slice(0, Math.max(0, s.names.length - 2))
    return { ...base, author: s.author, drops, of, right, fooled, share: Object.fromEntries(s.names.map(id => [id, of ? Math.round((100 * (votes[id] ?? 0)) / of) : 0])), line: revealLine(right, of, s.i) }
  },
  phone(c, s, me) {
    const base = { i: s.i, n: s.n, step: s.step, lead: show(s.q), text: s.text, names: s.names, made: s.made, people: s.made ? [] : s.names }
    const mine = s.author === me.id
    if (s.step === 'ask') return { ...base, you: mine }
    const t = tally(s), pick = s.picks[me.id], nth = (l: string[]) => l[(s.i + me.id.charCodeAt(0) + me.id.charCodeAt(me.id.length - 1)) % l.length]!
    const it = SUSPECTS.find(x => x.id === s.author)?.it ?? c.players.find(p => p.id === s.author)?.name ?? 'somebody else'
    const line = `It was ${it}.`
    const result: PhoneScreen['result'] = mine
      ? !t.of ? { mood: 'star', title: 'Your secret is safe', line: 'Nobody even guessed.' }
        : t.fooled ? { mood: 'star', title: 'They never knew', line: t.wrong === t.of ? 'Not one person guessed you.' : `${t.wrong} of ${t.of} guessed wrong.` }
          : t.of < 3 ? { mood: 'star', title: 'Your secret is out', line: `${t.right} of ${t.of} knew it was you.` }
            : { mood: 'star', title: 'They know you too well', line: t.right === t.of ? 'Every single one of them.' : `${t.right} of ${t.of} knew it was you.` }
      : pick === undefined ? { mood: 'wrong', title: 'Too slow this time', line }
        : pick === s.author ? { mood: 'right', title: nth(RIGHT), line } : { mood: 'wrong', title: nth(WRONG), line }
    return { ...base, author: s.author, pick, lookUp: true, result }
  },
  bot(_c, s, _me, rng) {
    // some secrets are easy and some fool nearly everyone; a few people are late or don't answer at all
    if (s.step !== 'ask' || rng() < 0.05) return []
    const knows = [0.55, 0.15, 0.85, 0.35][s.i % 4]!
    return [{ key: 'a', value: rng() < knows ? s.author : rng.pick(s.names), at: rng() < 0.04 ? 1.2 : 0.08 + 0.7 * rng() }]
  },
  estimate: (n, _t, short) => rounds(n, short) * (6 + SECS * 0.8 + revealBeats(4).end / 1000),
}
