import type { Generation } from '@/content/types'
import type { Look } from '@/ui/critter/looks'
import type { Rng } from './rng'

export type PlayerId = string
export type GameId = 'likely' | 'imposter' | 'clash' | 'who' | 'act' | 'bluff' | 'doodle'
/** Games in playing order, unless the host chooses another one. They count down to the last game. */
export const GAME_ORDER: GameId[] = ['likely', 'imposter', 'clash', 'who', 'act', 'bluff', 'doodle']

export interface Player {
  id: PlayerId
  name: string
  look: Look
  /** media id of the selfie, or null when they use a character */
  photo: string | null
  gen: Generation
  team: number | null
  secrets: { q: string; a: string }[]
  host: boolean
  bot: boolean
  removed: boolean
  joinedAt: number
  /** last sign of life, server ms */
  seenAt: number
  /** the phone told us its screen went dark or the tab was left */
  hidden: boolean
}

export interface Team { color: string; ink: string; colorName: string; name: string; mascot: Look }

/**
 * One screen. All times are server milliseconds.
 * startsAt: TV and phones show it. opensAt: answers open (the question has been read). endsAt: timer hits zero.
 * closesAt: last moment an answer is accepted. endsAt null = waits for the host.
 */
export interface Phase {
  id: string
  n: number
  /** "likely.vote", "title", "board" … game screens are prefixed with the game id */
  kind: string
  startsAt: number
  opensAt: number
  endsAt: number | null
  closesAt: number | null
  accepting: boolean
  /** ms after startsAt when phones may show results, so they never spoil the TV */
  punch: number
  /** recorded lines the TV plays from startsAt, in order */
  say: string[]
  pausedAt: number | null
  pauseWhy: 'host' | 'tv' | 'midnight' | null
  /** after a pause: the 3-2-1 runs until this moment */
  resumeAt: number | null
  /** the previous screen ended because everyone had answered */
  allIn: boolean
  /** part of a practice round: it looks the same, but nothing is written in the score book */
  practice: boolean
  /** typing or drawing screen */
  slow: boolean
}

export interface PhaseSpec {
  kind: string
  /** seconds on the timer; null waits for the host */
  secs: number | null
  accept?: boolean
  /** typing or drawing gets a longer grace period */
  slow?: boolean
  /** ms after the timer in which answers are still taken, if the usual 1.2 s (2.5 s when slow) doesn't fit */
  graceMs?: number
  /** ms the question is shown before answers open; default is worked out from `say` */
  readMs?: number
  punch?: number
  say?: string[]
}

/** One line in the score book. (key, player) is unique, so nobody can be paid twice for the same thing. */
export interface Award { game: GameId | 'fix'; key: string; player: PlayerId; points: number; reason: Reason }
export type Reason =
  | 'match' | 'near' | 'correct' | 'quick' | 'author' | 'word' | 'actor' | 'referee' | 'bet'
  | 'truth' | 'bestlie' | 'lie' | 'writer' | 'artist' | 'masterpiece' | 'disaster'
  | 'spotted' | 'hidden' | 'guessed' | 'side'
  | 'crowned' | 'fooled' | 'bitten' | 'wrotetruth' | 'fix'
/** The score book added up by game, reason and player. */
export interface Sum { game: GameId | 'fix'; reason: Reason; player: PlayerId; n: number; points: number }

/** Something a player sent for the current screen. */
export interface Sub { player: PlayerId; key: string; value: unknown; at: number }

export interface GameResult {
  game: GameId
  /** what each person earned in this game, and how many right answers they gave */
  points: Record<PlayerId, number>
  right: Record<PlayerId, number>
  topPlayers: PlayerId[]
  /** only used to rank the teams; never shown */
  teamAvg: number[]
  /** marshmallows: with six teams the best earns 6, the next 5 … */
  teamPts: number[]
  topTeams: number[]
  /** extra trophy text, e.g. the Trivia Cup */
  extra?: { title: string; text: string }
  /** a team game ranks its teams by this (words guessed), and the whole winning team takes the trophy */
  teamScore?: number[]
}

/** Something worth remembering at the finale: the lie that fooled eleven people, the best turn of Act It Out … */
export interface Note { game: GameId; kind: string; players: PlayerId[]; n: number; text?: string; id?: string }

/** lock: the host chose the length, so the app won't change it to fit the clock */
export interface PlanItem {
  game: GameId; short: boolean; skip: boolean; done: boolean
  /** the host chose this, the clock may not change it */ lock: boolean
  /** left out by the clock, to reach the winners before midnight; comes back when there is time after all */ late?: boolean
}

export interface RoomState {
  code: string
  seed: number
  createdAt: number
  pin: string
  hostKey: string
  rehearsal: boolean
  phase: Phase
  plan: PlanItem[]
  /** index in plan of the game being played, or the last one played; -1 before the first */
  gi: number
  /** private data of the running game */
  game: unknown
  /** private data of the current in-between screen */
  frame: unknown
  teams: Team[]
  /** content ids already used tonight, by kind */
  used: Record<string, string[]>
  /** how often each person has been put in the spotlight */
  spot: Record<PlayerId, number>
  /** per game: questions asked so far, and how many each person was here for */
  attend: Partial<Record<GameId, { n: number; by: Record<PlayerId, number> }>>
  /** screens in a row each person has not answered */
  missed: Record<PlayerId, number>
  results: GameResult[]
  /** the next game screen belongs to a practice round; and whether practice rounds are wanted at all */
  practice: boolean
  practiceOn: boolean
  /** what the last screen paid, by person; null when it was not a screen that pays */
  earned: Record<PlayerId, [Reason, number][]> | null
  notes: Note[]
  /** answering speed: answers given, ms taken in all, times first, times last */
  pace: Record<PlayerId, [n: number, ms: number, first: number, last: number]>
  /** points added or taken away by the host */
  fix: Record<PlayerId, number>
  /** the last corrections by the key their tap made up, so none counts twice */
  fixKeys?: string[]
  breakTaken: boolean
  midnightAt: number
  midnight: { mode: 'auto' | 'host'; since: number } | null
  midnightOff: boolean
  midnightDone: boolean
  finishBy: number
  tvDelay: number
  /** state to go back to if the host undoes a skip */
  undo: { until: number; state: string } | null
}

export interface GameCtx {
  now: number
  rng: Rng
  /** everyone who hasn't been removed */
  players: Player[]
  /** connected and answering: the only people who are waited for or picked */
  present: Player[]
  /** everybody who is around tonight, also with the phone in a pocket: for Act It Out, where the TV calls people by name */
  family: Player[]
  /** the part of `present` whose phone is awake right now; choose actors, referees and authors from these */
  here: Player[]
  teams: Team[]
  short: boolean
  /** a practice round: start() returns one short round, which pays nothing */
  practice: boolean
  /** rehearsals use different questions, so the host isn't spoiled */
  rehearsal: boolean
  /** ids already used tonight for this kind of content */
  used: (kind: string) => Set<string>
  spot: Record<PlayerId, number>
  /** what players sent for the current screen */
  subs: Sub[]
  phase: Phase
}

export interface Step<S> {
  over?: false
  s: S
  phase: PhaseSpec
  /** this screen opens a new question or turn, for team averages; by default every screen that takes answers does */
  counts?: boolean
  awards?: Award[]
  /** people who were just put in the spotlight */
  spot?: PlayerId[]
  used?: Record<string, string[]>
  notes?: Note[]
}
export interface Over<S> extends Pick<GameResult, 'extra' | 'teamScore'> { over: true; s: S; awards?: Award[]; notes?: Note[] }

export type SubmitResult<S> =
  | { error: string }
  /** store it. 'first' keeps the first value for this key, 'last' keeps the newest */
  | { store: { key: string; value: unknown; mode: 'first' | 'last' } }
  /** change the game itself, seen by everyone at once (referee buttons, "I'm in") */
  | { state: S; spec?: Partial<Pick<Phase, 'endsAt' | 'closesAt'>>; next?: boolean }

export interface GameModule<S = any> {
  id: GameId
  start(c: GameCtx): Step<S>
  /** the current screen is finished: what comes next, and who earned what */
  next(c: GameCtx, s: S): Step<S> | Over<S>
  /** the host skipped before the reveal: move on, nobody scores */
  skip(c: GameCtx, s: S): Step<S> | Over<S>
  /** the host ends the game early: the score so far, if the game keeps one of its own (team words, a cup) */
  end?(c: GameCtx, s: S): Over<S>
  /** who must answer with key "a" before the screen may end early; [] if nobody */
  waitFor(c: GameCtx, s: S): PlayerId[]
  submit(c: GameCtx, s: S, player: Player, key: string, value: unknown): SubmitResult<S>
  /** what the TV needs to draw the current screen. No secrets the room shouldn't see yet, except answers used at the punchline. */
  tv(c: GameCtx, s: S): Record<string, unknown>
  /** what this phone needs. Never anything this person shouldn't know. */
  phone(c: GameCtx, s: S, me: Player): PhoneScreen
  /** small updates while a screen is open: teammates' ideas, or the TV's counters */
  live?(c: GameCtx, s: S, who: Player | 'tv'): Record<string, unknown> | null
  /** what a pretend player does on this screen; delay as a share of the answering time */
  bot(c: GameCtx, s: S, me: Player, rng: Rng): { key: string; value: unknown; at: number }[]
  /** seconds the rest of this game will take, for the finish-time estimate */
  estimate(n: number, teams: number, short: boolean): number
  /** false when there isn't enough to play with (too few secret answers); the game is then left out */
  able?(c: GameCtx): boolean
  /** the media id this person may draw on right now, or null */
  canvas?(s: S, me: PlayerId): string | null
}

export interface PhoneScreen {
  /** which people this phone may need to show: everyone, or just these */
  people?: 'all' | PlayerId[]
  /** true when the person should watch the TV; the phone goes dark and quiet */
  lookUp?: boolean | string
  /** how this screen went for this person, shown with the points after the TV's punchline */
  result?: { mood: 'right' | 'close' | 'wrong' | 'fooled' | 'star' | 'watch'; title: string; line?: string }
  [k: string]: unknown
}

export interface PublicPlayer { id: PlayerId; name: string; look: Look; photo: string | null; gen: Generation; team: number | null }
