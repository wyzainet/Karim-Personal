import type { Award, Player, Sub, Sum } from '@/engine/types'
import type { Loaded, Media, Store } from './store'

interface Room { state: string; v: number; players: Map<string, Player>; subs: Map<string, Sub & { phaseId: string }>; awards: Map<string, Award>; tvSeen: number; accepting: boolean }

/** Keeps the night in memory. Everything is copied in and out, so a bug can't hide behind a shared object. */
export class MemoryStore implements Store {
  rooms = new Map<string, Room>()
  media = new Map<string, Media & { room: string; rev: number }>()
  constructor(public clock: () => number = Date.now) {}
  async now() { return this.clock() }

  async create(state: Loaded['state']) {
    if (this.rooms.has(state.code)) return false
    this.rooms.set(state.code, { state: JSON.stringify(state), v: 1, players: new Map(), subs: new Map(), awards: new Map(), tvSeen: this.clock(), accepting: state.phase.accepting })
    return true
  }
  sums(r: Room): Sum[] {
    const m = new Map<string, Sum>()
    for (const a of r.awards.values()) {
      const k = `${a.game}|${a.reason}|${a.player}`
      const s = m.get(k) ?? { game: a.game, reason: a.reason, player: a.player, n: 0, points: 0 }
      s.n++; s.points += a.points; m.set(k, s)
    }
    return [...m.values()]
  }
  read(r: Room): Loaded {
    const state = JSON.parse(r.state) as Loaded['state']
    return {
      state, v: r.v, players: [...r.players.values()].map(p => structuredClone(p)).sort((a, b) => a.joinedAt - b.joinedAt || (a.id < b.id ? -1 : 1)),
      subs: [...r.subs.values()].filter(s => s.phaseId === state.phase.id).map(({ phaseId: _, ...s }) => structuredClone(s)).sort((a, b) => a.at - b.at), sums: this.sums(r), now: this.clock(), tvSeen: r.tvSeen,
    }
  }
  async onTv(ms: number) {
    const guests = (r: Room) => [...r.players.values()].filter(p => !p.removed && !p.bot).length
    return [...this.rooms].reverse().filter(([, r]) => r.tvSeen > this.clock() - ms).sort((a, b) => guests(b[1]) - guests(a[1])).map(([code]) => code)
  }
  async load(code: string) { const r = this.rooms.get(code); return r ? this.read(r) : null }
  async close(code: string, phaseId: string) {
    const r = this.rooms.get(code)
    if (!r || JSON.parse(r.state).phase.id !== phaseId) return null
    r.accepting = false
    return this.read(r)
  }
  async commit(code: string, v: number, c: Parameters<Store['commit']>[2]) {
    const r = this.rooms.get(code)
    if (!r || r.v !== v) return false
    r.state = JSON.stringify(c.state); r.v++; r.accepting = c.state.phase.accepting
    for (const a of c.awards ?? []) { const k = `${a.key}|${a.player}`; if (!r.awards.has(k)) r.awards.set(k, structuredClone(a)) }
    for (const id in c.teams ?? {}) { const p = r.players.get(id); if (p) p.team = c.teams![id]! }
    return true
  }
  async submit(code: string, s: Parameters<Store['submit']>[1]) {
    const r = this.rooms.get(code)
    if (!r) return 'moved' as const
    const { phase } = JSON.parse(r.state) as Loaded['state']
    if (phase.id !== s.phaseId) return 'moved' as const
    if (phase.pausedAt !== null) return 'paused' as const
    if (!r.accepting || (phase.closesAt !== null && this.clock() > phase.closesAt)) return 'closed' as const
    const k = `${s.phaseId}|${s.player}|${s.key}`
    if (s.mode === 'last' || !r.subs.has(k)) r.subs.set(k, structuredClone({ phaseId: s.phaseId, player: s.player, key: s.key, value: s.value, at: s.at }))
    return 'ok' as const
  }
  taken(r: Room, name: string, not?: string) { return [...r.players.values()].some(p => !p.removed && p.id !== not && p.name.toLowerCase() === name.toLowerCase()) }
  async addPlayer(code: string, p: Player) {
    const r = this.rooms.get(code)!
    if (this.taken(r, p.name)) return 'name' as const
    r.players.set(p.id, structuredClone(p))
    return 'ok' as const
  }
  async patchPlayer(code: string, id: string, patch: Partial<Player>) {
    const r = this.rooms.get(code)!
    const p = r.players.get(id)
    if (!p) return 'ok' as const
    if (patch.name && this.taken(r, patch.name, id)) return 'name' as const
    Object.assign(p, structuredClone(patch))
    return 'ok' as const
  }
  async seen(code: string, who: string, hidden: boolean) {
    const r = this.rooms.get(code)
    if (!r) return null
    if (who === 'tv') r.tvSeen = this.clock()
    else { const p = r.players.get(who); if (p) { p.seenAt = this.clock(); p.hidden = hidden } }
    return { now: this.clock(), v: r.v }
  }
  async putMedia(code: string, m: Media, rev = 0) {
    const old = this.media.get(m.id)
    if (old && old.rev > rev) return
    this.media.set(m.id, { ...m, room: code, rev })
  }
  async getMedia(id: string) { return this.media.get(id) ?? null }
  async listMedia(code: string, kinds: string[]) { return [...this.media.values()].filter(m => m.room === code && kinds.includes(m.kind)).map(({ id, kind, owner, meta }) => ({ id, kind, owner, meta })) }
  async dropMedia(code: string, kinds: string[]) { for (const [k, m] of this.media) if (m.room === code && kinds.includes(m.kind)) this.media.delete(k) }
}
