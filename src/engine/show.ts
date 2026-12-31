import { leftoverAnswers } from './games/who/answers'
import { GAME_INFO, GAMES } from './registry'
import { cardOf, FINALE_SECS, finale, finaleOf } from './finale'
import { makePhase, pause, resume, tutorialBeats } from './phase'
import { explain, earnedBy, rightOf, totalOf, type Earned } from './points'
import { makeRng } from './rng'
import { gameResult, recompute, standings, teamStandings } from './score'
import { dealTeams, smallestTeam, teamCount, TEAMS } from './teams'
import {
  GAME_ORDER, type Award, type GameCtx, type GameId, type GameModule, type Over, type Phase, type PhaseSpec, type PhoneScreen,
  type Player, type PlayerId, type PublicPlayer, type RoomState, type Step, type Sub, type Sum,
} from './types'

export interface Env { now: number; state: RoomState; players: Player[]; subs: Sub[]; sums: Sum[] }
export interface Change { state: RoomState; awards: Award[]; teams?: Record<PlayerId, number | null> }

export const HERE_MS = 8_000
const SLOW_HERE_MS = 20_000
export const GONE_MS = 180_000
/** in the room with the phone in a pocket: nothing heard for less than this */
const HOME_MS = 25 * 60_000

export const active = (ps: Player[]) => ps.filter(p => !p.removed)
export const isGone = (p: Player, now: number) => !p.bot && now - p.seenAt > GONE_MS
export const isHere = (p: Player, now: number, ms = HERE_MS) => p.bot || (!p.hidden && now - p.seenAt <= ms)

export function createRoom(o: { code: string; seed: number; now: number; pin: string; hostKey: string; midnightAt: number; finishBy: number; rehearsal?: boolean }): RoomState {
  const base = {
    code: o.code, seed: o.seed, createdAt: o.now, pin: o.pin, hostKey: o.hostKey, rehearsal: !!o.rehearsal,
    plan: GAME_ORDER.filter(g => GAMES[g]).map(game => ({ game, short: false, skip: false, done: false, lock: false })),
    gi: -1, game: null, frame: null, teams: [], used: {}, spot: {}, attend: {}, missed: {}, results: [], fix: {}, breakTaken: false,
    midnightAt: o.midnightAt, midnight: null, midnightOff: false, midnightDone: false, finishBy: o.finishBy, tvDelay: 0, undo: null,
    practice: false, practiceOn: true, earned: null, notes: [], pace: {},
  }
  return { ...base, phase: makePhase(null, { kind: 'lobby', secs: null }, o.now) }
}

const isGame = (kind: string) => kind.includes('.') && !kind.startsWith('finale.')
const currentGame = (s: RoomState): GameId | null => (s.gi >= 0 ? s.plan[s.gi]?.game ?? null : null)
export const moduleOf = (s: RoomState): GameModule | null => {
  if (s.phase.kind.startsWith('finale.')) return finale as GameModule
  const g = currentGame(s)
  return isGame(s.phase.kind) && g ? GAMES[g] ?? null : null
}

export function ctx(e: Env): GameCtx {
  const players = active(e.players)
  const present = players.filter(p => !isGone(p, e.now) && (e.state.missed[p.id] ?? 0) < 2)
  const here = present.filter(p => isHere(p, e.now))
  const family = players.filter(p => (p.bot || e.now - p.seenAt <= HOME_MS) && (e.state.missed[p.id] ?? 0) < 50)
  return {
    now: e.now, rng: makeRng(e.state.seed, e.state.phase.n, e.state.phase.kind), players, present, family: family.length ? family : players, here: here.length >= 3 ? here : present,
    teams: e.state.teams, short: e.state.plan[e.state.gi]?.short ?? false, practice: e.state.practice, rehearsal: e.state.rehearsal, used: k => new Set(e.state.used[k] ?? []),
    spot: e.state.spot, subs: e.subs, phase: e.state.phase,
  }
}

const fctx = (e: Env) => Object.assign(ctx(e), { sums: e.sums, state: e.state })

// ---------- when may a screen end ----------

export function waitingFor(e: Env): PlayerId[] {
  const m = moduleOf(e.state)
  if (m) return m.waitFor(ctx(e), e.state.game)
  if (e.state.phase.kind === 'tutorial') return ctx(e).present.map(p => p.id)
  return []
}

/** Everyone has answered; or everyone whose phone is awake has, and most of the time has gone. */
export function allAnswered(e: Env): boolean {
  const { phase } = e.state
  if (!phase.accepting || phase.pausedAt !== null || phase.endsAt === null || e.now < phase.opensAt) return false
  if (phase.resumeAt !== null && e.now < phase.resumeAt) return false
  const want = waitingFor(e)
  if (!want.length) return false
  const got = new Set(e.subs.filter(s => s.key === 'a').map(s => s.player))
  const left = want.filter(id => !got.has(id))
  if (!left.length) return true
  if (e.now < phase.opensAt + 0.6 * (phase.endsAt - phase.opensAt)) return false
  // writing and drawing take a while, and weak wifi loses a message or two: be patient before calling a phone asleep
  const patience = phase.slow ? SLOW_HERE_MS : HERE_MS
  return left.every(id => { const p = e.players.find(q => q.id === id); return !p || !isHere(p, e.now, patience) }) && got.size > 0
}

export function mayAdvance(e: Env): { ok: true } | { ok: false; retryInMs: number } {
  const { phase } = e.state
  if (phase.pausedAt !== null) return { ok: false, retryInMs: 3000 }
  if (phase.closesAt === null) return { ok: false, retryInMs: 3000 }
  if (e.now >= phase.closesAt || allAnswered(e)) return { ok: true }
  return { ok: false, retryInMs: Math.max(100, phase.closesAt - e.now) }
}

// ---------- moving on ----------

const addSums = (sums: Sum[], awards: Award[]): Sum[] => {
  const m = new Map(sums.map(s => [`${s.game}|${s.reason}|${s.player}`, { ...s }]))
  for (const a of awards) {
    const k = `${a.game}|${a.reason}|${a.player}`
    const s = m.get(k)
    if (s) { s.n++; s.points += a.points } else m.set(k, { game: a.game, reason: a.reason, player: a.player, n: 1, points: a.points })
  }
  return [...m.values()]
}

function go(s: RoomState, spec: PhaseSpec, now: number, patch: Partial<RoomState> = {}, allIn = false): RoomState {
  const practice = isGame(spec.kind) && (patch.practice ?? s.practice)
  return { ...s, earned: null, ...patch, practice, phase: { ...makePhase(s, spec, now, allIn), practice }, undo: patch.undo ?? null }
}

/** Leaves out the next game if it can't be played, such as Who Said That? when hardly anyone answered their questions. Decided as late as possible. */
function prune(e: Env, s: RoomState): RoomState {
  const i = nextIndex(s)
  if (i < 0 || GAMES[s.plan[i]!.game]?.able?.(ctx({ ...e, state: s })) !== false) return s
  return prune(e, { ...s, plan: s.plan.map((p, k) => (k === i ? { ...p, skip: true } : p)) })
}

const nextIndex = (s: RoomState) => s.plan.findIndex((p, i) => i > s.gi && !p.done && !p.skip)

function toTitle(e: Env, now = e.now): RoomState | null {
  const s = prune(e, e.state)
  const i = nextIndex(s)
  if (i < 0) return null
  const g = s.plan[i]!.game
  return go(s, { kind: 'title', secs: 6, say: [`title-${g}`] }, now, { gi: i, game: null, frame: null })
}

function applyStep(e: Env, r: Step<unknown> | Over<unknown>, allIn: boolean): Change {
  const s = e.state
  const earned = r.awards ? earnedBy(r.awards) : null
  // a practice round shows what it would have paid, and writes nothing down
  const awards = s.practice ? [] : r.awards ?? []
  const notes = r.notes && !s.practice ? [...s.notes, ...r.notes] : s.notes
  if (r.over) {
    if (s.phase.kind.startsWith('finale.')) return { state: afterFinale(e), awards }
    if (s.practice) return { state: go(s, { kind: 'ready', secs: 4.5, say: [`ready-${1 + (Math.max(0, s.gi) % 3)}`] }, e.now, { game: null, practice: false }, allIn), awards }
    const g = currentGame(s)!
    const sums = addSums(e.sums, awards)
    const res = gameResult(g, sums, active(e.players), s.teams.length, s.attend[g], { extra: r.extra, teamScore: r.teamScore })
    const results = [...recompute(s, sums, active(e.players)).filter(x => x.game !== g), res]
    const plan = s.plan.map((p, i) => (i === s.gi ? { ...p, done: true } : p))
    return { state: go(prune(e, { ...s, plan }), { kind: 'winners', secs: 9, say: [`won-${1 + (results.length % 3)}`] }, e.now, { results, game: null, notes, earned }, allIn), awards }
  }
  const spot = { ...s.spot }
  for (const id of s.practice ? [] : r.spot ?? []) spot[id] = (spot[id] ?? 0) + 1
  const used = { ...s.used }
  for (const k in r.used ?? {}) used[k] = [...(used[k] ?? []), ...r.used![k]!]
  const g = moduleOf(s)?.id ?? currentGame(s)
  const attend = { ...s.attend }
  if (g && !s.practice && !s.phase.kind.startsWith('finale.') && (r.counts ?? !!r.phase.accept)) {
    const a = attend[g] ?? { n: 0, by: {} }, by = { ...a.by }
    // Nobody is counted as gone during Act It Out, where a sleeping phone is normal. A phone that lies awake on a table is left out
    // of its team's average, except in Bluff, where the team's lie is paid to everybody in the team
    for (const p of active(e.players)) if (g === 'act' || (!isGone(p, e.now) && (g === 'bluff' || (s.missed[p.id] ?? 0) < 2))) by[p.id] = (by[p.id] ?? 0) + 1
    attend[g] = { n: a.n + 1, by }
  }
  return { state: go(s, r.phase, e.now, { game: r.s, spot, used, attend, notes, earned }, allIn), awards }
}

/** The games are over: the TV looks at the clock by itself and counts down to midnight. A rehearsal shows the last 75 seconds. */
function afterFinale(e: Env): RoomState {
  const s = go(e.state, { kind: 'after', secs: null, say: [] }, e.now, { game: null, frame: e.state.game })
  const midnightAt = s.rehearsal ? e.now + 75_000 : s.midnightAt
  if (s.midnightDone || s.midnightOff || e.now > midnightAt + 60_000) return s
  return midnightStart({ ...s, midnightAt }, e.now)
}

/** Who answers fast and who takes their time, for the awards at the end. Writing and drawing don't count. */
function countPace(e: Env): RoomState['pace'] {
  const { phase, pace, practice } = e.state
  const m = moduleOf(e.state)
  if (!phase.accepting || phase.slow || practice || !m || m.id === ('finale' as GameId)) return pace
  const mine = e.subs.filter(x => x.key === 'a').sort((a, b) => a.at - b.at)
  if (mine.length < 3) return pace
  const out = { ...pace }
  mine.forEach((x, i) => { const p = out[x.player] ?? [0, 0, 0, 0]; out[x.player] = [p[0] + 1, p[1] + Math.max(0, x.at - phase.opensAt), p[2] + (i === 0 ? 1 : 0), p[3] + (i === mine.length - 1 ? 1 : 0)] })
  return out
}

function countMissed(e: Env): Record<PlayerId, number> {
  if (!e.state.phase.accepting || !moduleOf(e.state)) return e.state.missed
  const got = new Set(e.subs.map(s => s.player))
  const out = { ...e.state.missed }
  // a screen that ended early never counts against anyone
  if (e.now >= (e.state.phase.endsAt ?? 0)) for (const id of waitingFor(e)) if (!got.has(id)) out[id] = (out[id] ?? 0) + 1
  for (const id of got) out[id] = 0
  return out
}

/** The next screen. From 90 seconds before midnight, the countdown takes over at the first change of screen. */
export function advance(e: Env): Change {
  const c = step(e)
  return midnightDue(c.state, e.now, 90_000) ? { ...c, state: midnightStart(c.state, e.now) } : c
}

function step(e0: Env): Change {
  const allIn = allAnswered(e0)
  const e: Env = { ...e0, state: { ...e0.state, missed: countMissed(e0), pace: countPace(e0) } }
  const s = e.state
  const m = moduleOf(s)
  if (m) return applyStep(e, m.next(m.id === ('finale' as GameId) ? fctx(e) : ctx(e), s.game), allIn)

  switch (s.phase.kind) {
    case 'lobby': {
      const ps = active(e.players)
      const n = teamCount(ps.length)
      return { state: go(fitClock(s, ps.length, e.now), { kind: 'welcome', secs: 9, say: ['welcome'] }, e.now, { teams: TEAMS.slice(0, n) }), awards: [], teams: dealTeams(ps, makeRng(s.seed, 'teams')) }
    }
    case 'welcome': return { state: go(s, { kind: 'teams', secs: 2 + 4.5 * s.teams.length, say: ['teams'] }, e.now), awards: [] }
    case 'teams': return { state: go(s, { kind: 'seats', secs: null, say: ['seats'] }, e.now), awards: [] }
    // the food took longer than planned: look at the clock again before the next game
    case 'seats': case 'break': { const f = { ...e, state: fitClock({ ...s, frame: { until: e.now } }, active(e.players).length, e.now) }; return { state: toTitle(f) ?? startFinale(f), awards: [] } }
    case 'title': {
      const g = currentGame(s)!
      return { state: go(s, { kind: 'tutorial', secs: tutorialBeats(g)[3] / 1000 + 2.5, accept: true, readMs: 0 }, e.now), awards: [] }
    }
    case 'tutorial': {
      const g = GAMES[currentGame(s)!]!, e2 = { ...e, state: { ...s, practice: s.practiceOn } }
      return applyStep(e2, g.start(ctx(e2)), allIn)
    }
    // "Now for real!"
    case 'ready': return applyStep(e, GAMES[currentGame(s)!]!.start(ctx(e)), false)
    // the board after the last game would give the podium away
    case 'winners': if (nextIndex(s) < 0) return { state: startFinale(e), awards: [] }
      // somebody is there to choose the next game: the leaderboard stays up long enough for that
      return { state: go(fitClock(s, active(e.players).length, e.now), { kind: 'board', secs: ctx(e).here.some(p => p.host && !p.bot) ? BOARD_HOST_SECS : 24, say: [`board-${1 + (s.results.length % 4)}`] }, e.now), awards: [] }
    case 'board': return { state: afterBoard(e), awards: [] }
    default: return { state: s, awards: [] }
  }
}

/** How long the leaderboard waits for the host to choose. Then the evening goes on with the next game on the list. */
export const BOARD_HOST_SECS = 90

/** After the leaderboard: the food break, the next game, or the finale. */
function afterBoard(e: Env): RoomState {
  const s = prune(e, e.state), next = s.plan[nextIndex(s)]?.game
  // one food break, before the family has to stand up for Act It Out
  if (next && !s.breakTaken && LATER.includes(next)) return go(s, { kind: 'break', secs: null, say: ['break'] }, e.now, { breakTaken: true, game: null, frame: { until: breakEnd(e, s) } })
  return toTitle(e) ?? startFinale(e)
}

function startFinale(e: Env): RoomState {
  return applyStep({ ...e, state: { ...e.state, phase: { ...e.state.phase, kind: 'finale.start' } } }, finale.start(fctx(e)), false).state
}

// ---------- the clock ----------

/** the games after the food */
const LATER: GameId[] = ['act', 'bluff', 'doodle']
const BREAK_MS = 15 * 60_000
/** title, tutorial, winners and leaderboard */
const FRAME_SECS = 6 + 24 + 9 + 22
/** one practice question and "now for real" */
const PRACTICE_SECS = 40
export const estimateGame = (g: GameId, n: number, short: boolean) => (GAMES[g]?.estimate(n, teamCount(n), short) ?? 0) + FRAME_SECS
export { FINALE_SECS }

/** When the winners are known. The food break counts as short as it will be on a late evening, or, with `whole`, as the full quarter of an hour everybody would like. */
export function etaMs(s: RoomState, n: number, now: number, whole = false): number {
  let secs = FINALE_SECS + (s.phase?.kind === 'lobby' ? 50 : 0)   // the welcome, the teams, finding a seat
  s.plan.forEach((p, i) => { if (!p.done && !p.skip) secs += (estimateGame(p.game, n, p.short) + (s.practiceOn ? PRACTICE_SECS : 0)) * (i === s.gi && isGame(s.phase.kind) ? 0.5 : 1) })
  if (!s.breakTaken && s.plan.some(p => LATER.includes(p.game) && !p.done && !p.skip)) secs += (whole ? BREAK_MS : Math.max(5 * 60_000, Math.min(BREAK_MS, s.finishBy - now - secs * 1000))) / 1000
  if (s.phase?.kind === 'break') secs += Math.max(0, (s.frame as { until: number }).until - now) / 1000
  return now + secs * 1000
}

/** A quarter of an hour, or less when the evening is late: at least five minutes, so everybody gets a plate. */
const breakEnd = (e: Env, s: RoomState) =>
  e.now + Math.max(5 * 60_000, Math.min(BREAK_MS, Math.floor((s.finishBy - etaMs({ ...s, breakTaken: true }, active(e.players).length, e.now)) / 60_000) * 60_000))

const SHORTEN: GameId[] = ['bluff', 'doodle', 'act', 'clash', 'who', 'likely', 'imposter']
/** Shorten what's left, least painful first, until the finale lands before the finish time. Never touches a choice the host made. With five or six teams Act It Out takes nearly half an hour, and two turns for each team are plenty: then it goes first. */
export function fitClock(s: RoomState, n: number, now: number): RoomState {
  // once it is the new year there is nothing left to be in time for: what was left out stays out, and nothing else goes
  const old = now < s.midnightAt && !s.midnightDone
  let out: RoomState = { ...s, plan: s.plan.map(p => (p.done || p.lock ? p : { ...p, short: false, ...(p.late && old ? { skip: false, late: false } : {}) })) }
  for (const g of teamCount(n) >= 5 ? (['act', ...SHORTEN.filter(x => x !== 'act')] as GameId[]) : SHORTEN) {
    if (etaMs(out, n, now, true) <= out.finishBy) break
    out = { ...out, plan: out.plan.map(p => (p.game === g && !p.done && !p.lock ? { ...p, short: true } : p)) }
  }
  // even the shortest evening would run past midnight: leave games out, the biggest one first, so the winners are known before the countdown
  if (old) for (const g of ['bluff', 'doodle', 'who', 'clash'] as GameId[]) {
    const i = out.plan.findIndex(p => p.game === g), p = out.plan[i]
    if (etaMs(out, n, now) <= out.midnightAt - 4 * 60_000) break
    if (p && !p.done && !p.lock && !p.skip && i > out.gi && out.plan.filter((x, k) => k > out.gi && !x.done && !x.skip).length > 1) out = { ...out, plan: out.plan.map((x, k) => (k === i ? { ...x, skip: true, late: true } : x)) }
  }
  return out
}

// ---------- the host's buttons ----------

/** The host stops a game half way: it keeps what it has counted so far, so a team game still gives its trophy to a team. */
const ending = (e: Env): Over<unknown> => moduleOf(e.state)?.end?.(ctx(e), e.state.game) ?? { over: true, s: e.state.game }

export type HostCmd =
  | { c: 'next' } | { c: 'pause' } | { c: 'resume' } | { c: 'skip' } | { c: 'undo' } | { c: 'endgame' } | { c: 'break' } | { c: 'finale' }
  | { c: 'midnight'; on: boolean } | { c: 'midnightOff'; off: boolean }
  | { c: 'plan'; game: GameId; short?: boolean; skip?: boolean } | { c: 'finishBy'; at: number } | { c: 'tvDelay'; ms: number }
  | { c: 'play'; game: GameId } | { c: 'breakMore' } | { c: 'toLobby' } | { c: 'practice'; on: boolean }

export function host(e: Env, cmd: HostCmd): Change | { error: string } {
  // whoever sends the show somewhere else also wants to see it: the countdown leaves the TV
  if (e.state.midnight && ['skip', 'endgame', 'break', 'finale', 'play'].includes(cmd.c)) e = { ...e, state: { ...e.state, midnight: null, midnightDone: e.state.midnightDone || e.now >= e.state.midnightAt } }
  const s = e.state
  const same = (state: RoomState): Change => ({ state, awards: [] })
  switch (cmd.c) {
    case 'next': {
      // nobody takes the countdown away by leaning on the space bar. The host's "Back to the show" still can
      if (s.midnight && !s.rehearsal && e.now < s.midnightAt && e.now > s.midnightAt - 90_000) return { error: 'busy' }
      if (s.midnight) return same({ ...s, midnight: null, midnightDone: s.midnightDone || e.now >= s.midnightAt, phase: back(s.phase, e.now) })
      if (s.phase.pausedAt !== null) return same({ ...s, phase: resume(s.phase, e.now) })
      if (e.now < s.phase.startsAt + 700) return { error: 'busy' }
      if (s.phase.kind === 'lobby' && active(e.players).length < 3) return { error: 'You need at least 3 people to start.' }
      const { phase } = s
      if (phase.accepting && phase.kind !== 'tutorial' && phase.endsAt !== null) {
        // still being read out: open the answers now
        if (e.now < phase.opensAt - 300) { const d = phase.opensAt - (e.now + 300); return same({ ...s, phase: { ...phase, opensAt: phase.opensAt - d, endsAt: phase.endsAt - d, closesAt: phase.closesAt! - d } }) }
        // people are mid-tap: give them three more seconds
        if (e.now < phase.endsAt - 3000) return same({ ...s, phase: { ...phase, endsAt: e.now + 3000, closesAt: e.now + 3000 + (phase.closesAt! - phase.endsAt) } })
      }
      return advance(e)
    }
    case 'pause': return same({ ...s, phase: pause(s.phase, e.now, 'host') })
    case 'resume': return s.midnight ? host(e, { c: 'next' }) : same({ ...s, phase: resume(s.phase, e.now) })
    case 'skip': {
      const m = moduleOf(s)
      const before = JSON.stringify({ ...s, undo: null })
      const r = m ? applyStep(e, m.skip(m.id === ('finale' as GameId) ? fctx(e) : ctx(e), s.game), false) : advance(e)
      // a skip that has already paid points can't be taken back
      return { ...r, state: { ...r.state, undo: r.awards.length ? null : { until: e.now + 8000, state: before } } }
    }
    case 'undo': {
      if (!s.undo || e.now > s.undo.until) return { error: 'Too late to undo that.' }
      const old = JSON.parse(s.undo.state) as RoomState
      // bring the question back with a fresh id, so late taps for the skipped screen can't land here
      const p = resume(pause({ ...old.phase, n: s.phase.n }, old.phase.accepting && !['act.turn', 'doodle.draw'].includes(old.phase.kind) ? old.phase.opensAt : Math.min(e.now, old.phase.endsAt ?? e.now), 'host'), e.now)
      return same({ ...old, fix: s.fix, fixKeys: s.fixKeys, phase: { ...p, n: s.phase.n + 1, id: `${s.phase.n + 1}-${old.phase.kind}` } })
    }
    case 'endgame': {
      if (!isGame(s.phase.kind)) return { error: 'No game is running.' }
      // stopped before it counted: the game is left out
      if (s.practice) return same(afterBoard({ ...e, state: { ...s, practice: false, game: null, plan: s.plan.map((p, i) => (i === s.gi ? { ...p, skip: true } : p)) } }))
      return applyStep(e, ending(e), false)
    }
    case 'break': {
      if (s.phase.kind === 'lobby' || s.phase.kind === 'after' || s.phase.kind.startsWith('finale.')) return { error: 'There is no game to take a break from.' }
      // a real game that has begun is counted as it stands; one that hasn't comes back after the break
      const r = isGame(s.phase.kind) && !s.practice ? applyStep(e, ending(e), false) : same(s), t = r.state
      return { state: go(t, { kind: 'break', secs: null, say: ['break'] }, e.now, { breakTaken: true, game: null, practice: false, gi: t.plan[t.gi] && !t.plan[t.gi]!.done ? t.gi - 1 : t.gi, frame: { until: breakEnd(e, t) } }), awards: r.awards }
    }
    case 'play': {
      const p = s.plan.find(x => x.game === cmd.game), kind = s.phase.kind
      if (!p || p.done) return { error: 'That game has already been played.' }
      if (kind === 'after' || kind.startsWith('finale.')) return { error: 'The games are over for tonight.' }
      if (GAMES[p.game]?.able?.(ctx(e)) === false) return { error: 'Not enough people have answered their secret questions for that game yet.' }
      if (p.game === currentGame(s) && (isGame(kind) || kind === 'title' || kind === 'tutorial' || kind === 'ready')) return { error: 'That game is on the TV right now.' }
      // before the first game: it only moves to the front
      if (['lobby', 'welcome', 'teams'].includes(kind)) return same({ ...s, plan: [{ ...p, skip: false, late: false, lock: true }, ...s.plan.filter(x => x !== p)] })
      // a real game that has begun is counted as it stands; one that hasn't comes back later
      const r = isGame(kind) && !s.practice ? applyStep(e, ending(e), false) : same(s), t = r.state
      const gi = t.plan[t.gi] && !t.plan[t.gi]!.done ? t.gi - 1 : t.gi, is = (x: { game: GameId }) => x.game === p.game
      const before = t.plan.slice(0, gi + 1).filter(x => !is(x)), after = t.plan.slice(gi + 1).filter(x => !is(x))
      const plan = [...before, { ...p, skip: false, late: false }, ...after]
      const f = fitClock({ ...t, plan, gi: before.length, frame: { until: e.now } }, active(e.players).length, e.now)
      return { state: go(f, { kind: 'title', secs: 6, say: [`title-${p.game}`] }, e.now, { gi: before.length, game: null, frame: null, practice: false }), awards: r.awards }
    }
    case 'breakMore': return s.phase.kind === 'break' ? same({ ...s, frame: { until: Math.max(e.now, (s.frame as { until: number }).until) + 5 * 60_000 } }) : { error: 'Not on a break.' }
    case 'finale': {
      const r = isGame(s.phase.kind) ? applyStep(e, ending(e), false) : same(s)
      return { state: startFinale({ ...e, state: r.state, sums: addSums(e.sums, r.awards) }), awards: r.awards }
    }
    case 'midnight': return cmd.on
      ? same({ ...s, midnight: { mode: 'host', since: e.now }, phase: pause(s.phase, e.now, 'midnight') })
      : same({ ...s, midnight: null, midnightDone: s.midnightDone || e.now >= s.midnightAt, phase: s.phase.pauseWhy === 'midnight' ? back(s.phase, e.now) : s.phase })
    case 'practice': return same({ ...s, practiceOn: cmd.on })
    case 'midnightOff': return same({ ...s, midnightOff: cmd.off })
    case 'plan': return same({ ...s, plan: s.plan.map(p => (p.game === cmd.game && !p.done ? { ...p, short: cmd.short ?? p.short, skip: cmd.skip ?? p.skip, lock: true, late: false } : p)) })
    case 'finishBy': return same(fitClock({ ...s, finishBy: cmd.at }, active(e.players).length, e.now))
    case 'tvDelay': return same({ ...s, tvDelay: Math.min(3000, Math.max(0, cmd.ms)) })
    case 'toLobby': return { error: 'Open the TV page again to start a new show.' }
  }
}

/** Back from the countdown: a game gets a 3-2-1, the lobby and the goodbye screen don't need one. */
const back = (p: Phase, now: number) => (p.kind === 'after' || p.kind === 'lobby' ? { ...resume(p, now, 0), resumeAt: null } : resume(p, now))

/** The countdown takes over by itself: between two screens from 90 seconds before midnight, and 40 seconds before it whatever is on, the lobby too. Never in a rehearsal. */
export const midnightDue = (s: RoomState, now: number, before = 40_000) => !s.rehearsal && !s.midnight && !s.midnightOff && !s.midnightDone && now >= s.midnightAt - before && now < s.midnightAt + 30 * 60_000
export const midnightStart = (s: RoomState, now: number): RoomState => ({ ...s, midnight: { mode: 'auto', since: now }, phase: pause(s.phase, now, 'midnight') })

export const lateTeam = (e: Env) => (e.state.teams.length ? smallestTeam(e.players, e.state.teams.length) : null)

// ---------- what each screen may see ----------

export const pub = (p: Player): PublicPlayer => ({ id: p.id, name: p.name, look: p.look, photo: p.photo, gen: p.gen, team: p.team })

export interface BoardRow { id: PlayerId; total: number; right: number; place: number; trophies: number; before: number; gain: number }
/** Places after the last finished game, and where everybody stood before it. */
export function boardRows(s: RoomState, players: Player[]): BoardRow[] {
  const ps = active(players)
  const old = new Map(standings(ps, s.results.slice(0, -1), s.fix).map(r => [r.id, r]))
  const last = s.results.at(-1)
  return standings(ps, s.results, s.fix).map(r => ({ ...r, before: s.results.length > 1 ? old.get(r.id)?.place ?? r.place : r.place, gain: last?.points[r.id] ?? 0 }))
}

function frameData(e: Env): Record<string, unknown> {
  const s = e.state
  const game = currentGame(s)
  switch (s.phase.kind) {
    case 'title': case 'tutorial': case 'ready': return { game, info: game && { ...GAME_INFO[game], number: gamesLeft(s) }, ready: e.subs.filter(x => x.key === 'a').map(x => x.player), short: s.plan[s.gi]?.short }
    case 'winners': {
      const r = s.results.at(-1)
      // only what this screen shows: the full result would give totals away before the podium
      return { game, info: game && GAME_INFO[game], result: r && { topPlayers: r.topPlayers, topTeams: r.topTeams, extra: r.extra }, last: nextIndex(s) < 0 }
    }
    case 'board': {
      const nx = s.plan[nextIndex(s)]?.game ?? null
      return { rows: boardRows(s, e.players), teamRows: teamStandings(s.results, s.teams.length), lastGame: s.results.at(-1)?.game, next: nx && { game: nx, ...GAME_INFO[nx] }, left: s.plan.filter(p => !p.done && !p.skip).length }
    }
    case 'break': {
      const nx = s.plan[nextIndex(s)]?.game ?? null
      // answers the family never got to see give the table something to talk about, unless the game is still to come
      const later = s.plan.some(p => p.game === 'who' && !p.done && !p.skip)
      const secrets = later ? [] : makeRng(s.seed, 'break').shuffle(leftoverAnswers(active(e.players).filter(p => !p.bot || s.rehearsal), s.used.who)).slice(0, 40).map(x => ({ q: x.show, a: x.text }))
      return { ...(s.frame as object), next: nx && { game: nx, ...GAME_INFO[nx] }, secrets }
    }
    // the goodbye: the group photo stays on the wall
    case 'after': return { photo: finaleOf(s)?.photo ?? null }
    default: return {}
  }
}

/** The countdown of the evening: how many games are still to come, the one on the TV included. The host may play them in any order. */
export const gamesLeft = (s: RoomState) => Math.max(1, s.plan.filter((p, i) => !p.done && (i === s.gi || !p.skip)).length)

export function levelOf(s: RoomState): number {
  if (s.phase.kind.startsWith('finale.') || s.phase.kind === 'after') return 0
  const g = currentGame(s)
  return g ? gamesLeft(s) : s.plan.filter(p => !p.skip).length
}

/** From the start of the last game until the winner stands on the podium, nobody sees totals or places. */
export const sealed = (s: RoomState) => !['after', 'finale.photo'].includes(s.phase.kind) && (s.phase.kind.startsWith('finale.') || (s.gi >= 0 && nextIndex(s) < 0))

export interface TvView {
  who: 'tv'; code: string; phase: Phase; level: number; data: Record<string, unknown>; people: PublicPlayer[]; teams: RoomState['teams']
  rehearsal: boolean; tvDelay: number; midnight: RoomState['midnight']; midnightAt: number; /** the countdown must not start by itself (any more) */ midnightOff: boolean; answered: PlayerId[]; waiting: number; hostJoined: boolean; hostKey: string | null
}
export interface HostPanel {
  pin: string; plan: RoomState['plan']; eta: number; finishBy: number; undoUntil: number | null; canSkip: boolean; midnightOff: boolean; midnight: boolean; midnightAt: number; tvDelay: number; practiceOn: boolean
  crew: { id: PlayerId; name: string; team: number | null; state: 'here' | 'asleep' | 'gone'; away: boolean; host: boolean; bot: boolean }[]
}
export interface PhoneView {
  who: 'phone'; code: string; phase: Phase; level: number; data: PhoneScreen; people: PublicPlayer[]; teams: RoomState['teams']
  me: PublicPlayer & { host: boolean; secrets: { q: string; a: string }[] }; tvDelay: number; midnight: RoomState['midnight']; midnightAt: number; midnightOff: boolean
  mine: Record<string, unknown>
  /** what this screen just paid me, with the reasons; null when it isn't a screen that pays. In a practice round it is only "would have been" */
  earned: Earned[] | null
  /** everything earned tonight, `earned` included; null before the first point and while the scores are secret */
  total: number | null
  /** right answers tonight; decides when two people have the same points */
  right: number
  /** place after the last finished game */
  place: number | null; sealed: boolean; away: boolean; host: HostPanel | null; rehearsal: boolean
}

export function tvView(e: Env): TvView {
  const s = e.state
  const m = moduleOf(s)
  const c = m === (finale as GameModule) ? fctx(e) : ctx(e)
  return {
    who: 'tv', code: s.code, phase: s.phase, level: levelOf(s), data: m ? m.tv(c, s.game) : frameData(e), people: active(e.players).map(pub), teams: s.teams,
    rehearsal: s.rehearsal, tvDelay: s.tvDelay, midnight: s.midnight, midnightAt: s.midnightAt, midnightOff: s.midnightOff || s.midnightDone,
    answered: [...new Set(e.subs.filter(x => x.key === 'a').map(x => x.player))], waiting: waitingFor(e).length,
    hostJoined: e.players.some(p => p.host && !p.removed), hostKey: e.players.some(p => p.host && !p.removed) ? null : s.hostKey,
  }
}

/** On a phone the leaderboard is about you: your place, how far you moved, the people around you, and who is just ahead. */
function boardPhone(rows: BoardRow[], me: Player, f: Record<string, unknown>): PhoneScreen {
  const at = rows.findIndex(r => r.id === me.id), mine = rows[at]
  const ahead = mine && rows.filter(r => r.place < mine.place).at(-1)
  const from = Math.max(0, Math.min(at - 2, rows.length - 5)), near = rows.slice(from, from + 5).map(({ id, place, total, right }) => ({ id, place, total, right }))
  return {
    next: f.next, left: f.left, mine, of: rows.length, near, ahead: ahead && { id: ahead.id, gap: ahead.total - mine!.total }, tied: mine ? rows.filter(r => r.place === mine.place).length - 1 : 0,
    people: near.map(r => r.id).concat(ahead ? [ahead.id] : []), lookUp: true,
  }
}

export function phoneView(e: Env, me: Player): PhoneView {
  const s = e.state
  const m = moduleOf(s)
  const c = m === (finale as GameModule) ? fctx(e) : ctx(e)
  let data: PhoneScreen
  const secret = sealed(s)
  const rows = s.results.length && !secret ? boardRows(s, e.players) : []
  const board = rows.find(r => r.id === me.id)
  if (m) data = m.phone(c, s.game, me)
  else {
    const f = frameData(e)
    const f2 = s.phase.kind === 'after' ? finaleOf(s) : null
    data = f2 ? { ...cardOf({ players: active(e.players), sums: e.sums, state: s }, f2, me), people: [] }
      : s.phase.kind === 'winners' ? { ...f, people: ((f.result as { topPlayers: PlayerId[] } | undefined)?.topPlayers ?? []).slice(0, 6), lookUp: true, gain: board?.gain ?? null }
      : s.phase.kind === 'board' ? boardPhone(rows, me, f)
      : s.phase.kind === 'break' ? { ...f, secrets: undefined, people: [] } : s.phase.kind === 'tutorial' ? { ...f, ready: undefined, people: [] } : s.phase.kind === 'seats' ? { people: 'all' } : { ...f, people: [] }
  }
  // somebody who came in while this result was already up hasn't missed anything
  if (data.result && me.joinedAt > s.phase.startsAt) data = { ...data, result: { mood: 'watch', title: 'Welcome!', line: "You're in from the next one." } }
  const ids = data.people === 'all' ? null : new Set([...(data.people ?? []), me.id])
  return {
    who: 'phone', code: s.code, phase: s.phase, level: levelOf(s), data: { ...data, people: undefined }, people: active(e.players).filter(p => !ids || ids.has(p.id)).map(pub), teams: s.teams,
    me: { ...pub(me), host: me.host, secrets: s.phase.kind === 'lobby' ? me.secrets : [] }, tvDelay: s.tvDelay, midnight: s.midnight, midnightAt: s.midnightAt, midnightOff: s.midnightOff || s.midnightDone,
    mine: Object.fromEntries(e.subs.filter(x => x.player === me.id).map(x => [x.key, x.value])),
    earned: s.earned && explain(s.earned[me.id]),
    total: secret || !(s.results.length || e.sums.length) ? null : totalOf(e.sums, me.id), right: secret ? 0 : rightOf(e.sums, me.id), place: board?.place ?? null, sealed: secret, away: (s.missed[me.id] ?? 0) >= 2, rehearsal: s.rehearsal,
    host: me.host ? {
      pin: s.pin, plan: s.plan, eta: etaMs(s, active(e.players).length, e.now), finishBy: s.finishBy, undoUntil: s.undo?.until ?? null, canSkip: !!m, midnightOff: s.midnightOff, midnight: !!s.midnight, midnightAt: s.midnightAt, tvDelay: s.tvDelay, practiceOn: s.practiceOn,
      crew: active(e.players).map(p => ({ id: p.id, name: p.name, team: p.team, state: isGone(p, e.now) ? 'gone' : isHere(p, e.now) ? 'here' : 'asleep', away: (s.missed[p.id] ?? 0) >= 2, host: p.host, bot: p.bot })),
    } : null,
  }
}
