import { awardOf, giveTitles, pickAwards, type Night, type Won } from './awards'
import { GAME_INFO } from './info'
import { voiceMs } from './phase'
import { rightOf } from './points'
import { standings, teamStandings, type Standing } from './score'
import type { GameCtx, GameId, GameModule, GameResult, PhaseSpec, Player, PlayerId, RoomState, Step, Sum } from './types'

/** Extra facts the finale gets: the whole score book and the night so far. */
export type FinaleCtx = GameCtx & { sums: Sum[]; state: RoomState }

/** The order of the evening's last minutes. A part with nothing to show is left out: no third place when two people share the second. */
export const PARTS = ['open', 'award', 'cabinet', 'team', 'third', 'second', 'first', 'photo'] as const
export type Part = (typeof PARTS)[number]
export interface FinaleState {
  part: Part
  /** which award is on */
  k: number
  /** chosen once, at the start, so a late correction can't change a prize that was already given */
  awards: Won[]
  /** what it says on each person's card */
  titles: Record<PlayerId, Won>
  /** media id of the group photo, once the host has taken it */
  photo: string | null
  /** the host's camera is open: the screen waits, once */
  held: boolean
}

/** Seconds each part stays, without the awards, whose set-up line is waited for. */
const SECS = { open: 7, cabinet: 18, team: 12, third: 11, second: 12, first: 17, photo: 30 }
/** ms into an award when the name is out, and how long there is to enjoy it. */
const DRUMS = 3700, ENJOY = 5300
const awardPunch = (id: string) => Math.max(DRUMS, voiceMs([`award-${id}`]) + 300)
/** ms into a podium screen when the person lands on their step. */
export const LANDS = { third: 3800, second: 4200, first: 5600 }
/** The longest it can take, for the finish-time estimate: eight awards with a five-second line each, and the half second between two screens. */
export const FINALE_SECS = Math.round(Object.values(SECS).reduce((a, b) => a + b) + 8 * (5.3 + ENJOY / 1000) + 15 * 0.55)
const HOLD_MS = 45_000, PHOTO_MS = 11_000

const PLACE = { first: 1, second: 2, third: 3 } as const
type Steps = keyof typeof PLACE
/** Who stands on which step. People without a single point stay on the ground. */
export function podium(c: Pick<FinaleCtx, 'players' | 'state'>): Record<Steps, Standing[]> {
  const rows = standings(c.players, c.state.results, c.state.fix).filter(r => r.total > 0), on = (p: number) => rows.filter(r => r.place === p)
  return { first: on(1), second: on(2), third: on(3) }
}
const night = (c: FinaleCtx): Night => ({ players: c.players, present: c.present.map(p => p.id), sums: c.sums, state: c.state })

const has = (c: FinaleCtx, s: FinaleState, part: Part) =>
  part === 'award' ? s.awards.length > 0 : part === 'cabinet' ? c.state.results.some(r => r.topPlayers.length > 0) : part === 'team' ? topTeams(c).length > 0 : part in PLACE ? podium(c)[part as Steps].length > 0 : true
const topTeams = (c: FinaleCtx) => { const rows = teamStandings(c.state.results, c.state.teams.length); return rows.filter(r => r.place === 1 && r.total > 0).map(r => r.team) }

const SAY: Record<Part, string> = { open: 'finale-open', award: '', cabinet: 'cabinet', team: 'team-night', third: 'third', second: 'second', first: 'first', photo: 'group-photo' }
function screen(s: FinaleState): Step<FinaleState> {
  const { part } = s, say = [part === 'award' ? `award-${s.awards[s.k]!.award}` : SAY[part]]
  const punch = part === 'award' ? awardPunch(s.awards[s.k]!.award) : part in LANDS ? Math.max(LANDS[part as Steps], voiceMs(say) + 300) : 0
  const phase: PhaseSpec = { kind: `finale.${part}`, secs: part === 'award' ? (punch + ENJOY) / 1000 : SECS[part] + (part in LANDS ? (punch - LANDS[part as Steps]) / 1000 : 0), punch, say }
  return { s, phase }
}

export const finale: GameModule<FinaleState> = {
  id: 'finale' as GameId,
  start(c0) {
    const c = c0 as FinaleCtx, n = night(c), p = podium(c)
    const awards = pickAwards(n, [...p.first, ...p.second, ...p.third].map(r => r.id), c.rng)
    return screen({ part: 'open', k: 0, awards, titles: giveTitles(n, awards, c.rng), photo: null, held: false })
  },
  next(c, s) {
    if (s.part === 'award' && s.k + 1 < s.awards.length) return screen({ ...s, k: s.k + 1 })
    const part = PARTS.slice(PARTS.indexOf(s.part) + 1).find(p => has(c as FinaleCtx, s, p))
    return part ? screen({ ...s, part }) : { over: true, s }
  },
  skip(c, s) { return this.next(c, s) },
  waitFor: () => [],
  submit(c, s, me, key) {
    // the photo screen waits while the host is holding the camera
    if (key !== 'hold' || s.part !== 'photo' || !me.host || s.held) return { error: 'closed' }
    const until = Math.max(c.phase.endsAt ?? 0, c.now + HOLD_MS)
    return { state: { ...s, held: true }, spec: { endsAt: until, closesAt: until } }
  },
  /** Nothing here gives the podium away: names appear one step at a time, and no points before the winner stands there. */
  tv(c0, s) {
    const c = c0 as FinaleCtx, { part } = s, ids = (r: Standing[]) => r.map(x => x.id)
    if (part === 'open') return { part, trophies: s.awards.map(a => a.award) }
    if (part === 'award') return { part, i: s.k, n: s.awards.length, award: s.awards[s.k]!, line: awardOf(s.awards[s.k]!.award)?.line ?? '', trophies: s.awards.slice(s.k + 1).map(a => a.award) }
    if (part === 'cabinet') return { part, games: cabinet(c.state.results) }
    if (part === 'team') return { part, mugs: teamStandings(c.state.results, c.state.teams.length).map(r => ({ team: r.team, n: r.total })).sort((a, b) => a.team - b.team), top: topTeams(c) }
    if (part === 'photo') return { part, photo: s.photo, held: s.held }
    const p = podium(c), title = part !== 'first' && p[part as Steps].length === 1 ? s.titles[p[part as Steps][0]!.id]?.title : undefined
    // a title that several people share is no nickname
    const alone = title && Object.values(s.titles).filter(t => t.title === title).length === 1 ? title : undefined
    return {
      part, ...(alone ? { aka: alone } : {}), third: ids(p.third), ...(part === 'third' ? {} : { second: ids(p.second) }),
      ...(part === 'first' ? { first: ids(p.first), points: Object.fromEntries((['first', 'second', 'third'] as const).map(k => [k, p[k][0]?.total ?? 0])), gap: gapLine(p) } : {}),
    }
  },
  phone(c0, s, me) {
    const c = c0 as FinaleCtx, mine = s.part === 'award' ? s.awards[s.k]! : null
    if (s.part === 'photo') return { ...cardOf(c, s, me), people: [] }
    if (s.part === 'first' && podium(c).first.some(r => r.id === me.id)) return { part: 'first', won: true, result: { mood: 'star', title: 'You won the night!' }, lookUp: true, people: [] }
    return { part: s.part, lookUp: true, people: [], ...(mine?.id === me.id ? { award: mine, result: { mood: 'star', title: mine.title } } : {}) }
  },
  bot: () => [],
  estimate: () => FINALE_SECS,
}

export interface Trophy { game: GameId; players: PlayerId[]; teams: number[]; extra?: GameResult['extra'] }
/** One shelf for every game that was played, with whoever won it. */
export const cabinet = (results: GameResult[]): Trophy[] => results.map(r => ({ game: r.game, players: r.game === 'act' ? [] : r.topPlayers, teams: r.game === 'act' ? r.topTeams : [], ...(r.extra ? { extra: r.extra } : {}) }))

function gapLine(p: Record<Steps, Standing[]>): string {
  const [a] = p.first, b = p.second[0]
  if (!a) return ''
  if (p.first.length > 1) return p.first.length === 2 ? 'Same points, same right answers. They share it!' : `${p.first.length} people, exactly the same. They share it!`
  if (!b) return ''
  const gap = a.total - b.total
  return gap === 0 ? 'The same points. More right answers decided it!' : gap <= 200 ? `By only ${gap} points!` : gap >= 1500 ? 'And it was not even close.' : ''
}

// ---------- everybody's own card ----------

export interface Card { title: string; why: string; quote?: string; award: string; /** won it in front of everybody */ onTv: boolean; place: number; of: number; total: number; right: number; best: string | null }
/** What stays on a phone after the show: a title, the place, the points, the best game. */
export function cardOf(c: { players: Player[]; sums: Sum[]; state: RoomState }, s: FinaleState, me: Player): { part: 'card'; card: Card; photo: string | null } {
  const rows = standings(c.players, c.state.results, c.state.fix), row = rows.find(r => r.id === me.id)
  // a guest who came in after the awards were chosen still gets a title
  const t = s.titles[me.id] ?? { award: 'suitcase', title: 'The Grand Finale', why: 'Arrived for the very best part', quote: undefined }
  const best = c.state.results.map(r => [r.points[me.id] ?? 0, r.game] as const).filter(([n]) => n > 0).sort((a, b) => b[0] - a[0])[0]
  return { part: 'card', photo: s.photo, card: { title: t.title, why: t.why, ...(t.quote ? { quote: t.quote } : {}), award: t.award, onTv: s.awards.some(a => a.id === me.id), place: row?.place ?? rows.length, of: rows.length, total: row?.total ?? 0, right: row?.right ?? rightOf(c.sums, me.id), best: best ? GAME_INFO[best[1]].title : null } }
}

/** The finale, while it runs and after it is over. */
export const finaleOf = (s: RoomState): FinaleState | null => {
  const f = (s.phase.kind.startsWith('finale.') ? s.game : s.phase.kind === 'after' ? s.frame : null) as FinaleState | null
  return f?.awards ? f : null
}
/** The host's picture has arrived: it goes on the TV, and there is time to laugh at it. */
export function withPhoto(s: RoomState, id: string, now: number): RoomState {
  const f = finaleOf(s)
  if (!f) return s
  if (s.phase.kind === 'after') return { ...s, frame: { ...f, photo: id } }
  const more = s.phase.kind === 'finale.photo' && s.phase.endsAt !== null ? Math.max(s.phase.endsAt, now + PHOTO_MS) : s.phase.endsAt
  return { ...s, game: { ...f, photo: id }, phase: { ...s.phase, endsAt: more, closesAt: more } }
}
